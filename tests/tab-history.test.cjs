const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const source = readFileSync(path.join(__dirname, "../background.js"), "utf8")
  .split("//\n// Debug only: registered synchronously")[0]
  .replace(/^import .*;\r?\n/gm, "")
  .replace(/\/\*\*\s*\* Debug only: log the outcome of a back\/forward navigation[\s\S]*$/, "");

function worker(history = [1, 2, 3], index = history.length - 1) {
  const writes = [];
  const events = [];
  let resolveWindow;
  const windowCheck = new Promise(resolve => { resolveWindow = resolve; });
  const chrome = {
    windows: { get: () => windowCheck, update: async () => {} },
    tabs: { get: async id => ({ id, windowId: 1 }), update: async () => {} }
  };
  const context = vm.createContext({ chrome, console: { warn() {} }, setTimeout,
    debugLog: (event, data) => events.push({ event, data }),
    saveToDB: async (key, value) => writes.push(JSON.parse(JSON.stringify(value))) });
  vm.runInContext(source, context);
  vm.runInContext("loading = false; tabsHistory = " + JSON.stringify(history) + "; currentTabIndex = " + index + ";", context);
  const run = code => vm.runInContext(code, context);
  const state = () => JSON.parse(run("JSON.stringify({ tabsHistory, currentTabIndex, freezeHistory, freezeTargetId })"));
  return { chrome, run, state, writes, events, resolveWindow };
}

test("closing a tab during a pending window check cannot resurrect it", async () => {
  const w = worker();
  const activation = w.run("onTabActivated({ tabId: 4, windowId: 1 })");
  await Promise.resolve();
  await w.run("onRemoved(4)");
  w.resolveWindow({ type: "normal" });
  await activation;
  assert.deepEqual(w.state().tabsHistory, [1, 2, 3]);
  assert.equal(w.events.some(e => e.event === "activated-recorded"), false);
});

test("multiple pending activations of the same closed tab are discarded", async () => {
  const w = worker();
  const a = w.run("onTabActivated({ tabId: 4, windowId: 1 })");
  const b = w.run("onTabActivated({ tabId: 4, windowId: 1 })");
  await w.run("onRemoved(4)");
  w.resolveWindow({ type: "normal" });
  await Promise.all([a, b]);
  assert.deepEqual(w.state().tabsHistory, [1, 2, 3]);
});

test("unrelated tab closure does not cancel a valid activation", async () => {
  const w = worker();
  const activation = w.run("onTabActivated({ tabId: 4, windowId: 1 })");
  await w.run("onRemoved(2)");
  w.resolveWindow({ type: "normal" });
  await activation;
  assert.deepEqual(w.state().tabsHistory, [1, 3, 4]);
});

test("failed navigation removes all occurrences of target, not the latest tab", async () => {
  const w = worker([1, 2, 3, 2, 4], 3);
  w.chrome.tabs.get = async () => { throw Error("missing tab"); };
  await w.run("goToTab(2)");
  assert.deepEqual(w.state(), { tabsHistory: [1, 3, 4], currentTabIndex: 2, freezeHistory: false, freezeTargetId: null });
  assert.deepEqual(w.writes.at(-1), { tabsHistory: [1, 3, 4], currentTabIndex: 2 });
});

test("tab disappearing during update is handled and leaves cursor in range", async () => {
  const w = worker([5], 0);
  w.chrome.tabs.update = async () => { throw Error("missing tab"); };
  await w.run("goToTab(5)");
  assert.deepEqual(w.state(), { tabsHistory: [], currentTabIndex: -1, freezeHistory: false, freezeTargetId: null });
  assert.deepEqual(w.writes.at(-1), { tabsHistory: [], currentTabIndex: -1 });
});

test("successful navigation leaves history untouched", async () => {
  const w = worker();
  await w.run("goToTab(2)");
  assert.deepEqual(w.state().tabsHistory, [1, 2, 3]);
});

test("removing the navigation target clears its freeze state", async () => {
  const w = worker();
  await w.run("goToTab(2)");
  await w.run("onRemoved(2)");
  assert.equal(w.state().freezeHistory, false);
  assert.equal(w.state().freezeTargetId, null);
  const activation = w.run("onTabActivated({ tabId: 4, windowId: 1 })");
  w.resolveWindow({ type: "normal" });
  await activation;
  assert.deepEqual(w.state().tabsHistory, [1, 3, 4]);
});
