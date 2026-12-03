import { saveToDB, loadFromDB } from "./storage.js";
//
// Costanti.
const DEBUG_LOG_KEY = "debugLog";
const MAX_LOG_ENTRIES = 3000;
const FLUSH_DELAY_MS = 500;
//
let debugEnabled = null; // Null until the setting has been read from storage.
let initPromise = null;
let pendingEntries = [];
let flushTimer = null;
let flushChain = Promise.resolve();

/**
 * Read the debug flag from the settings, once per service worker run.
 * Entries logged before the flag is known stay in memory and are dropped if debug is off.
 * A value already set by the popup toggle wins over the one read here.
 * @returns {Promise<void>}
 */
const initDebugLog = function () {
  if (!initPromise) {
    initPromise = loadFromDB("settings")
      .then((settings) => {
        if (debugEnabled === null)
          setDebugEnabled((settings || {}).debugEnabled === true);
      })
      .catch(() => {
        if (debugEnabled === null)
          setDebugEnabled(false);
      });
  }
  return initPromise;
}

/**
 * Tell if debug logging is enabled, waiting for the setting to be loaded.
 * @returns {Promise<boolean>}
 */
const isDebugEnabled = async function () {
  await initDebugLog();
  return debugEnabled === true;
}

/**
 * Enable or disable debug logging. Pending entries are written before disabling.
 * @param {boolean} value
 */
const setDebugEnabled = function (value) {
  if (!value)
    flushDebugLog();
  //
  // Entries queued before the flag was known have not been printed yet.
  if (value && debugEnabled === null)
    pendingEntries.forEach((entry) => { console.log(`[ETS] ${entry.e}`, entry.d); });
  debugEnabled = value;
  //
  if (debugEnabled)
    scheduleFlush();
  else
    pendingEntries = [];
}

/**
 * Record an event in the service worker console and in the persistent debug log.
 * The data is copied right away, so later changes to the same objects do not alter the entry.
 * @param {string} event - Short event name.
 * @param {*} data - JSON-serializable details.
 */
const debugLog = function (event, data = {}) {
  if (debugEnabled === false)
    return;
  //
  let entry = { t: new Date().toISOString(), e: event, d: JSON.parse(JSON.stringify(data)) };
  pendingEntries.push(entry);
  if (!debugEnabled)
    return;
  //
  console.log(`[ETS] ${event}`, entry.d);
  scheduleFlush();
}

/**
 * Schedule a write of the pending entries.
 */
const scheduleFlush = function () {
  if (flushTimer)
    return;
  flushTimer = setTimeout(flushDebugLog, FLUSH_DELAY_MS);
}

/**
 * Append the pending entries to the stored log, keeping only the newest MAX_LOG_ENTRIES.
 * Writes are chained, so two flushes never overlap.
 * @returns {Promise<void>}
 */
const flushDebugLog = function () {
  clearTimeout(flushTimer);
  flushTimer = null;
  if (!debugEnabled || pendingEntries.length === 0)
    return flushChain;
  //
  let batch = pendingEntries;
  pendingEntries = [];
  flushChain = flushChain
    .then(async () => {
      let entries = await loadFromDB(DEBUG_LOG_KEY) || [];
      await saveToDB(DEBUG_LOG_KEY, entries.concat(batch).slice(-MAX_LOG_ENTRIES));
    })
    .catch((ex) => { console.warn(`Debug log write failed: ${ex}`); });
  return flushChain;
}

/**
 * Empty the stored debug log, after any write already in progress.
 * @returns {Promise<void>}
 */
const clearDebugLog = function () {
  clearTimeout(flushTimer);
  flushTimer = null;
  pendingEntries = [];
  flushChain = flushChain
    .then(() => { return saveToDB(DEBUG_LOG_KEY, []); })
    .catch((ex) => { console.warn(`Debug log clear failed: ${ex}`); });
  return flushChain;
}
//
export { initDebugLog, isDebugEnabled, setDebugEnabled, debugLog, flushDebugLog, clearDebugLog };
