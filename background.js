import { saveToDB, loadFromDB } from "./storage.js";
import { initDebugLog, isDebugEnabled, setDebugEnabled, debugLog, flushDebugLog, clearDebugLog } from "./logger.js";

let loading = true; // True until the status is loaded: the listeners can be called before that.
let tabsHistory = null; // Array with previous visited tab indexes.
let dbHistoryKey = "tabsHistory";
let freezeHistory = false; // True if we are handling tab history (ex. while going back).
let freezeTargetId = null; // Debug only: tab that freezeHistory was set for.
let pendingActivations = new Set(); // Activation events awaiting asynchronous checks.
let currentTabIndex = 0;
let maxHistoryLength = 20;
let crossWindowEnabled = true; // True if navigation can switch between windows.

/**
 * Add the listeners, then load history data from db.
 * The service worker can be frozen or killed by Chrome to save resources, must load the history again every time.
 * The listeners are added before the first await: Chrome delivers the event that wakes up the service worker
 * only to listeners registered synchronously. The handlers wait for the history with waitReadiness().
 */
const startListeners = async function () {
  chrome.tabs.onActivated.addListener(activeInfo => { onTabActivated(activeInfo); });
  chrome.commands.onCommand.addListener((command) => { onCommand(command); });
  chrome.tabs.onRemoved.addListener((tabId) => { onRemoved(tabId); });
  chrome.storage.onChanged.addListener((changes, area) => { onSettingsChanged(changes, area); });
  //
  await loadStatus();
  logSnapshot("status-loaded");
}

/**
 * Keep in-memory settings in sync when they change (e.g. from the popup).
 * @param {*} changes
 * @param {string} area
 */
const onSettingsChanged = function (changes, area) {
  if (area !== "local" || !changes.settings)
    return;
  //
  let newSettings = changes.settings.newValue || {};
  if (newSettings.maxHistoryLength)
    maxHistoryLength = newSettings.maxHistoryLength;
  if (typeof newSettings.crossWindowEnabled === "boolean")
    crossWindowEnabled = newSettings.crossWindowEnabled;
}

/**
 * Reset History and database.
 */
const resetHistory = async function () {
  tabsHistory = [];
  await saveStatus();
}

/**
 * Check if a window is a normal browser window (not an app/popup/PWA).
 * @param {number} windowId
 * @returns {Promise<boolean>}
 */
const isNormalWindow = async function (windowId) {
  try {
    let win = await chrome.windows.get(windowId);
    return win.type === "normal";
  }
  catch (ex) {
    return false;
  }
}

/**
 * Purge missing tabs from history.
 */
const purgeMissingTabs = async function () {
  let openedTabs = await chrome.tabs.query({});
  //
  // Filtro via i tab di finestre non-normal (app PWA, popup, devtools).
  let windows = await chrome.windows.getAll();
  let normalWindowIds = new Set(windows.filter((w) => { return w.type === "normal"; }).map((w) => { return w.id; }));
  openedTabs = openedTabs.filter((t) => { return normalWindowIds.has(t.windowId); });
  let toRemove = [];
  for (let i = 0; i < tabsHistory.length; i++) {
    if (openedTabs.filter((ot) => { return ot.id === tabsHistory[i]}).length === 0) {
      toRemove.push(tabsHistory[i]);
    }
  }
  toRemove.forEach((id) => {
    onRemoved(id);
  });
  //
  debugLog("purge", { removed: toRemove, openedTabCount: openedTabs.length });
  return toRemove.length > 0;
}

/**
 * Load current status.
 */
const loadStatus = async function () {
  setLoading(true);
  //
  // Carica settings.
  let settingsResult = await loadFromDB("settings");
  if (settingsResult) {
    if (settingsResult.maxHistoryLength)
      maxHistoryLength = settingsResult.maxHistoryLength;
    if (typeof settingsResult.crossWindowEnabled === "boolean")
      crossWindowEnabled = settingsResult.crossWindowEnabled;
  }
  //
  let status = await loadFromDB(dbHistoryKey) || {};
  tabsHistory = status.tabsHistory || [];
  currentTabIndex = status.currentTabIndex || 0;
  debugLog("history-loaded", { history: tabsHistory, currentTabIndex: currentTabIndex });
  //
  // Purge possibile missing tabs, re-save if needed
  let purged = await purgeMissingTabs();
  //
  if (purged)
    await saveStatus();
  //
  setLoading(false);
}

/** 
 * Save current status.
 */
const saveStatus = async function () {
  setLoading(true);
  //
  tabsHistory = tabsHistory || [];
  saveToDB(dbHistoryKey, { "currentTabIndex" : currentTabIndex, "tabsHistory" : tabsHistory });
  //
  setLoading(false);
}

const waitReadiness = function () {
  return new Promise((resolve, reject) => {
    const start = Date.now();
    const checkLoading = () => {
      if (!loading)
        return resolve();
      if (Date.now() - start >= 3000) {
        return reject(new Error("Loading timeout!"));
      }
      setTimeout(checkLoading, 200);
    };
    //
    checkLoading();
  });
}

const setLoading = function (newValue) {
  loading = newValue;
}

/**
 * On browser tab activated.
 * @param {*} activeInfo 
 */
const onTabActivated = async function (activeInfo) {
  let activation = { tabId: activeInfo.tabId, removed: false };
  pendingActivations.add(activation);
  try {
    await waitReadiness();
    if (activation.removed)
      return;
    //
    // While handling tabs myself, I want to skip handling the history.
    if (freezeHistory) {
      debugLog("activated-skip-freeze", { tabId: activeInfo.tabId, windowId: activeInfo.windowId, freezeTargetId: freezeTargetId });
      freezeHistory = false;
      freezeTargetId = null;
      return;
    }
    //
    // Ignoro i tab delle finestre app/popup (es. PWA come YouTube Music).
    if (!(await isNormalWindow(activeInfo.windowId))) {
      debugLog("activated-skip-window", { tabId: activeInfo.tabId, windowId: activeInfo.windowId });
      return;
    }
    if (activation.removed)
      return;
  }
  finally {
    pendingActivations.delete(activation);
  }
  //
  // If the last aactivated tab is different from the last one saved, I add it to the history.
  if (activeInfo.tabId !== tabsHistory[tabsHistory.length -1]) {
    let historyBefore = tabsHistory.slice();
    let indexBefore = currentTabIndex;
    tabsHistory = tabsHistory.length < (currentTabIndex + 1) ? tabsHistory : tabsHistory.slice(0, currentTabIndex + 1);
    tabsHistory.push(activeInfo.tabId);
    //
    // Remove the old history (See maxHistoryLength global variable).
    while (tabsHistory.length > maxHistoryLength)
      tabsHistory.shift();
    //
    currentTabIndex = tabsHistory.length - 1;
    debugLog("activated-recorded", { tabId: activeInfo.tabId, windowId: activeInfo.windowId, historyBefore: historyBefore, indexBefore: indexBefore, history: tabsHistory, currentTabIndex: currentTabIndex });
    await saveStatus();

  }
  else
    debugLog("activated-skip-duplicate", { tabId: activeInfo.tabId, windowId: activeInfo.windowId, currentTabIndex: currentTabIndex });
}

/**
 * On new command receiced.
 * @param {*} command - String containing the command received by the browser. See manifest.json for the list.
 */
const onCommand = async function (command) {
  await waitReadiness();
  //
  debugLog("command", { command: command, history: tabsHistory, currentTabIndex: currentTabIndex, freezeHistory: freezeHistory, freezeTargetId: freezeTargetId });
  switch(command) {
    case "previous-tab" : 
      goToPreviousTab();
      break;
    //
    case "next-tab" : 
      goToNextTab();
      break;
  }
}

/**
 * On browser tab removed.
 * @param {*} tabId - Integer containing the removed tab index.
 */
const onRemoved = async function (tabId) {
  for (let activation of pendingActivations) {
    if (activation.tabId === tabId)
      activation.removed = true;
  }
  if (freezeTargetId === tabId) {
    freezeHistory = false;
    freezeTargetId = null;
  }
  await waitReadiness();
  //
  let historyBefore = tabsHistory;
  let indexBefore = currentTabIndex;
  tabsHistory = tabsHistory.filter((val) => { return val !== tabId });
  currentTabIndex = tabsHistory.length - 1;
  debugLog("tab-removed", { tabId: tabId, historyBefore: historyBefore, indexBefore: indexBefore, history: tabsHistory, currentTabIndex: currentTabIndex });
  await saveStatus();
}

const goToTab = async function (tabId) {
  try {
    freezeHistory = true;
    freezeTargetId = tabId;
    // Ottengo le info del tab per conoscere la finestra.
    let tab = await chrome.tabs.get(tabId);
    // If the tab is already active, onActivated will not fire and freezeHistory stays set.
    debugLog("go-to-tab", { tabId: tabId, windowId: tab.windowId, alreadyActive: tab.active });
    // Porto la finestra in primo piano.
    await chrome.windows.update(tab.windowId, { focused: true });
    // Attivo il tab.
    await chrome.tabs.update(tabId, { active: true });
  }
  catch (ex) {
    if (freezeTargetId === tabId) {
      freezeHistory = false;
      freezeTargetId = null;
    }
    // Remove only the failed target, keeping the cursor on a valid history entry.
    let removedBefore = tabsHistory.slice(0, currentTabIndex).filter((id) => { return id === tabId; }).length;
    tabsHistory = tabsHistory.filter((id) => { return id !== tabId; });
    currentTabIndex = Math.min(Math.max(0, currentTabIndex - removedBefore), tabsHistory.length - 1);
    console.warn(`Error while going to ${tabId}: ${ex}`);
    debugLog("go-to-tab-error", { tabId: tabId, error: `${ex}` });
    await saveStatus();
  }
}

/**
 * Debug only: log the outcome of a back/forward navigation, before currentTabIndex changes.
 * @param {string} direction - "previous" or "next".
 * @param {string} result - "target", "no-candidate", "empty-history" or "end-of-history".
 * @param {object} details
 */
const logNavigation = function (direction, result, details = {}) {
  let expectedTabId = tabsHistory[currentTabIndex];
  let data = { direction: direction, result: result, fromIndex: currentTabIndex, expectedTabId: expectedTabId, crossWindow: crossWindowEnabled, history: tabsHistory, ...details };
  if (details.currentTabId !== undefined)
    data.inSync = details.currentTabId === expectedTabId;
  debugLog("navigate", data);
}

/**
 * Get the set of tab ids belonging to a window.
 * @param {number} windowId
 * @returns {Promise<Set<number>>}
 */
const getWindowTabIds = async function (windowId) {
  let tabs = await chrome.tabs.query({ windowId: windowId });
  return new Set(tabs.map((t) => { return t.id; }));
}

/**
 * Get the tab ids allowed for navigation given the cross-window setting.
 * Returns null when navigation is unrestricted (cross-window enabled).
 * @returns {Promise<Set<number>|null>}
 */
const getAllowedTabIds = async function () {
  if (crossWindowEnabled)
    return null;
  //
  let currentWindow = await chrome.windows.getCurrent();
  return await getWindowTabIds(currentWindow.id);
}

/**
 * Go to previuos tab in tab history.
 * @returns
 */
const goToPreviousTab = async function () {
  // No history, nothing to do.
  if (tabsHistory.length <= 0) {
    logNavigation("previous", "empty-history");
    return;
  }
  //
  // Tab attivo nella finestra corrente.
  let currentTabId = (await chrome.tabs.query({ active: true, currentWindow: true }))[0].id;
  //
  // Se cross-window è disattivo, mi limito ai tab della finestra corrente.
  let allowed = await getAllowedTabIds();
  //
  // Cerco all'indietro il primo tab valido diverso da quello attivo.
  let index = currentTabIndex;
  let skipped = []; // Debug only: discarded candidates, with the reason.
  while (index > 0) {
    index--;
    let candidateId = tabsHistory[index];
    if (candidateId === currentTabId) {
      skipped.push({ index: index, tabId: candidateId, reason: "current" });
      continue;
    }
    if (allowed && !allowed.has(candidateId)) {
      skipped.push({ index: index, tabId: candidateId, reason: "other-window" });
      continue;
    }
    logNavigation("previous", "target", { currentTabId: currentTabId, toIndex: index, targetId: candidateId, skipped: skipped });
    currentTabIndex = index;
    goToTab(tabsHistory[currentTabIndex]);
    return;
  }
  logNavigation("previous", "no-candidate", { currentTabId: currentTabId, skipped: skipped });
}

/**
 * Go to next tab in tab history.
 * @returns
 */
const goToNextTab = async function () {
  // No more history to use, nothing to do.
  if (tabsHistory.length <= currentTabIndex + 1) {
    logNavigation("next", "end-of-history");
    return;
  }
  //
  // Tab attivo nella finestra corrente.
  let currentTabId = (await chrome.tabs.query({ active: true, currentWindow: true }))[0].id;
  //
  // Se cross-window è disattivo, mi limito ai tab della finestra corrente.
  let allowed = await getAllowedTabIds();
  //
  // Cerco in avanti il primo tab valido diverso da quello attivo.
  let index = currentTabIndex;
  let skipped = []; // Debug only: discarded candidates, with the reason.
  while (index < tabsHistory.length - 1) {
    index++;
    let candidateId = tabsHistory[index];
    if (candidateId === currentTabId) {
      skipped.push({ index: index, tabId: candidateId, reason: "current" });
      continue;
    }
    if (allowed && !allowed.has(candidateId)) {
      skipped.push({ index: index, tabId: candidateId, reason: "other-window" });
      continue;
    }
    logNavigation("next", "target", { currentTabId: currentTabId, toIndex: index, targetId: candidateId, skipped: skipped });
    currentTabIndex = index;
    goToTab(tabsHistory[currentTabIndex]);
    return;
  }
  logNavigation("next", "no-candidate", { currentTabId: currentTabId, skipped: skipped });
}

/**
 * Debug only: wait until the status is loaded, logging a timeout instead of failing.
 */
const waitDebugReadiness = async function () {
  try {
    await waitReadiness();
  }
  catch (ex) {
    debugLog("debug-wait-error", { error: `${ex}` });
  }
}

/**
 * Debug only: log the navigation state together with the real windows and active tabs.
 * History tabs are shown as "tabId@windowId:position" (position is 1-based in the tab strip).
 * @param {string} event
 * @param {object} extra
 */
const logSnapshot = async function (event, extra = {}) {
  if (!(await isDebugEnabled()))
    return;
  await waitDebugReadiness();
  //
  // Windows first, then the state read synchronously and copied, so both describe the same moment.
  let windows = null;
  let windowsError = null;
  try {
    windows = await chrome.windows.getAll({ populate: true, windowTypes: ["normal", "popup", "panel", "app", "devtools"] });
  }
  catch (ex) {
    windowsError = `${ex}`;
  }
  let history = (tabsHistory || []).slice();
  let snapshot = { ...extra, history: history, currentTabIndex: currentTabIndex, expectedTabId: history[currentTabIndex], freezeHistory: freezeHistory, freezeTargetId: freezeTargetId, crossWindowEnabled: crossWindowEnabled, maxHistoryLength: maxHistoryLength };
  if (!windows) {
    snapshot.snapshotError = windowsError;
    debugLog(event, snapshot);
    return;
  }
  //
  let tabsById = new Map();
  windows.forEach((w) => { w.tabs.forEach((t) => { tabsById.set(t.id, t); }); });
  snapshot.windows = windows.map((w) => {
    let activeTab = w.tabs.find((t) => { return t.active; });
    return { id: w.id, type: w.type, focused: w.focused, activeTabId: activeTab ? activeTab.id : null, tabCount: w.tabs.length };
  });
  snapshot.historyTabs = history.map((id) => {
    let tab = tabsById.get(id);
    return tab ? `${id}@${tab.windowId}:${tab.index + 1}` : `${id}@missing`;
  });
  debugLog(event, snapshot);
}

/**
 * Debug only: follow the debug toggle of the popup.
 * Registered synchronously, so the change that wakes up the service worker is not lost.
 * @param {*} changes
 * @param {string} area
 */
const onDebugSettingsChanged = function (changes, area) {
  if (area !== "local" || !changes.settings)
    return;
  //
  let newSettings = changes.settings.newValue || {};
  let debugWasEnabled = (changes.settings.oldValue || {}).debugEnabled === true;
  let debugNowEnabled = newSettings.debugEnabled === true;
  if (debugWasEnabled && !debugNowEnabled)
    debugLog("debug-disabled", { settings: newSettings });
  if (debugWasEnabled !== debugNowEnabled)
    setDebugEnabled(debugNowEnabled);
  //
  // One entry per change: the snapshot already carries the settings when debug is switched on.
  if (!debugWasEnabled && debugNowEnabled)
    logSnapshot("debug-enabled", { version: chrome.runtime.getManifest().version, settings: newSettings });
  else if (debugNowEnabled)
    debugLog("settings-changed", newSettings);
}

/**
 * Debug only: log window focus changes, which do not fire tabs.onActivated.
 * @param {number} windowId - chrome.windows.WINDOW_ID_NONE when Chrome loses the focus.
 */
const onWindowFocusChanged = async function (windowId) {
  if (!(await isDebugEnabled()))
    return;
  await waitDebugReadiness();
  //
  let activeTabId = null;
  if (windowId !== chrome.windows.WINDOW_ID_NONE) {
    try {
      let activeTabs = await chrome.tabs.query({ active: true, windowId: windowId });
      activeTabId = activeTabs.length > 0 ? activeTabs[0].id : null;
    }
    catch (ex) {
      activeTabId = `error: ${ex}`;
    }
  }
  debugLog("window-focus", { windowId: windowId, activeTabId: activeTabId, expectedTabId: tabsHistory ? tabsHistory[currentTabIndex] : null });
}

/**
 * Debug only: add a user marker to the log, with a full snapshot, and write it right away.
 * @param {string} note - What the user expected, typed in the popup.
 */
const onDebugMarker = async function (note) {
  await logSnapshot("marker", { note: `${note || ""}`.slice(0, 200) });
  await flushDebugLog();
}

/**
 * Debug only: empty the log once the status is loaded, so the startup entries already queued are cleared too.
 */
const onDebugClear = async function () {
  await waitDebugReadiness();
  await clearDebugLog();
}

/**
 * Debug only: handle the requests sent by the popup.
 * @param {*} message
 * @param {Function} sendResponse
 * @returns {boolean} True when the response is sent asynchronously.
 */
const onDebugMessage = function (message, sendResponse) {
  let task = null;
  if (message && message.type === "debug-marker")
    task = onDebugMarker(message.note);
  else if (message && message.type === "debug-clear")
    task = onDebugClear();
  if (!task)
    return false;
  //
  task.then(() => { sendResponse({ ok: true }); }, (ex) => { sendResponse({ ok: false, error: `${ex}` }); });
  return true;
}

//
// Debug only: registered synchronously, so the events that wake up the service worker reach them.
debugLog("sw-start", { version: chrome.runtime.getManifest().version });
initDebugLog();
self.addEventListener("error", (event) => { debugLog("error", { message: `${event.message}` }); });
self.addEventListener("unhandledrejection", (event) => { debugLog("unhandled-rejection", { reason: `${event.reason}` }); });
chrome.windows.onFocusChanged.addListener((windowId) => { onWindowFocusChanged(windowId); });
chrome.storage.onChanged.addListener((changes, area) => { onDebugSettingsChanged(changes, area); });
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => { return onDebugMessage(message, sendResponse); });
//
startListeners();