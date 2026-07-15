import { saveToDB, loadFromDB } from "./storage.js";

let loading = false;
let tabsHistory = null; // Array with previous visited tab indexes.
let dbHistoryKey = "tabsHistory";
let freezeHistory = false; // True if we are handling tab history (ex. while going back).
let currentTabIndex = 0;
let maxHistoryLength = 20;
let crossWindowEnabled = true; // True if navigation can switch between windows.

/**
 * Load history data from db and adds the listeners.
 * The service worker can he freezed or killed by chrome to save resources, must load the history again every time.
 */
const startListeners = async function () {
  await loadStatus();
  //
  // Init all the listeners.
  chrome.tabs.onActivated.addListener(activeInfo => { onTabActivated(activeInfo); });
  chrome.commands.onCommand.addListener((command) => { onCommand(command); });
  chrome.tabs.onRemoved.addListener((tabId) => { onRemoved(tabId); });
  chrome.storage.onChanged.addListener((changes, area) => { onSettingsChanged(changes, area); });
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
  console.log("openedTabs", openedTabs);
  let toRemove = [];
  for (let i = 0; i < tabsHistory.length; i++) {
    if (openedTabs.filter((ot) => { return ot.id === tabsHistory[i]}).length === 0) {
      console.log("> to remove", tabsHistory[i], openedTabs.filter((ot) => { return ot.id === tabsHistory[i]}));
      toRemove.push(tabsHistory[i]);
    }
  }
  toRemove.forEach((id) => {
    onRemoved(id);
  });
  //
  console.log("purged", toRemove);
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
  console.log("loaded", tabsHistory);
  currentTabIndex = status.currentTabIndex || 0;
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
  console.log(`Saving history: last tab id ${tabsHistory[tabsHistory.length - 1]}. Current index: ${currentTabIndex}.`);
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
  await waitReadiness();
  //
  // While handling tabs myself, I want to skip handling the history.
  if (freezeHistory) {
    freezeHistory = false;
    return;
  }
  //
  // Ignoro i tab delle finestre app/popup (es. PWA come YouTube Music).
  if (!(await isNormalWindow(activeInfo.windowId)))
    return;
  //
  // If the last aactivated tab is different from the last one saved, I add it to the history.
  if (activeInfo.tabId !== tabsHistory[tabsHistory.length -1]) {
    console.log("test", tabsHistory, tabsHistory.slice(0,1));
    tabsHistory = tabsHistory.length < (currentTabIndex + 1) ? tabsHistory : tabsHistory.slice(0, currentTabIndex + 1);
    tabsHistory.push(activeInfo.tabId);
    //
    // Remove the old history (See maxHistoryLength global variable).
    while (tabsHistory.length > maxHistoryLength)
      tabsHistory.shift();
    //
    currentTabIndex = tabsHistory.length - 1;
    await saveStatus();

  }
  else 
    console.log("activeInfo.tabId !== tabsHistory[tabsHistory.length -1]", activeInfo.tabId);
}

/**
 * On new command receiced.
 * @param {*} command - String containing the command received by the browser. See manifest.json for the list.
 */
const onCommand = async function (command) {
  await waitReadiness();
  //
  console.log(command, tabsHistory);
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
  await waitReadiness();
  //
  console.log(`Tab closed ${tabId}. Previous tag ids ${tabsHistory}.`);
  tabsHistory = tabsHistory.filter((val) => { return val !== tabId });
  currentTabIndex = tabsHistory.length - 1;
  console.log(`New tag ids ${tabsHistory}.`);
  await saveStatus();
}

const goToTab = async function (tabId) {
  try {
    freezeHistory = true;
    // Ottengo le info del tab per conoscere la finestra.
    let tab = await chrome.tabs.get(tabId);
    // Porto la finestra in primo piano.
    await chrome.windows.update(tab.windowId, { focused: true });
    // Attivo il tab.
    chrome.tabs.update(tabId, { active: true });
  }
  catch (ex) {
    console.warn(`Error while going to ${tabsHistory.pop()}: ${ex}`);
  }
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
  if (tabsHistory.length <= 0)
    return;
  //
  // Tab attivo nella finestra corrente.
  let currentTabId = (await chrome.tabs.query({ active: true, currentWindow: true }))[0].id;
  //
  // Se cross-window è disattivo, mi limito ai tab della finestra corrente.
  let allowed = await getAllowedTabIds();
  //
  // Cerco all'indietro il primo tab valido diverso da quello attivo.
  let index = currentTabIndex;
  while (index > 0) {
    index--;
    let candidateId = tabsHistory[index];
    if (candidateId === currentTabId)
      continue;
    if (allowed && !allowed.has(candidateId))
      continue;
    currentTabIndex = index;
    goToTab(tabsHistory[currentTabIndex]);
    return;
  }
}

/**
 * Go to next tab in tab history.
 * @returns
 */
const goToNextTab = async function () {
  // No more history to use, nothing to do.
  if (tabsHistory.length <= currentTabIndex + 1)
    return;
  //
  // Tab attivo nella finestra corrente.
  let currentTabId = (await chrome.tabs.query({ active: true, currentWindow: true }))[0].id;
  //
  // Se cross-window è disattivo, mi limito ai tab della finestra corrente.
  let allowed = await getAllowedTabIds();
  //
  // Cerco in avanti il primo tab valido diverso da quello attivo.
  let index = currentTabIndex;
  while (index < tabsHistory.length - 1) {
    index++;
    let candidateId = tabsHistory[index];
    if (candidateId === currentTabId)
      continue;
    if (allowed && !allowed.has(candidateId))
      continue;
    currentTabIndex = index;
    goToTab(tabsHistory[currentTabIndex]);
    return;
  }
}

startListeners();