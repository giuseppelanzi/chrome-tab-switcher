// Elementi DOM.
const shortcutList = document.getElementById("shortcut-list");
const customizeBtn = document.getElementById("customize-btn");
const historySlider = document.getElementById("history-length");
const historyValue = document.getElementById("history-value");
const crossWindowToggle = document.getElementById("cross-window");
const debugToggle = document.getElementById("debug-enabled");
const debugMarker = document.getElementById("debug-marker");
const debugNote = document.getElementById("debug-note");
const debugMarkerBtn = document.getElementById("debug-marker-btn");
const debugLogTools = document.getElementById("debug-log-tools");
const debugCount = document.getElementById("debug-count");
const debugDownloadBtn = document.getElementById("debug-download-btn");
const debugClearBtn = document.getElementById("debug-clear-btn");
//
// Costanti.
const DEBUG_LOG_KEY = "debugLog";
//
// Carica shortcut da Chrome.
async function loadShortcuts() {
  const commands = await chrome.commands.getAll();
  shortcutList.innerHTML = "";
  commands.forEach(cmd => {
    if (cmd.name === "_execute_action") return;
    const div = document.createElement("div");
    div.className = "shortcut-item";
    div.innerHTML = `
      <span class="shortcut-name">${cmd.description}</span>
      <kbd class="shortcut-key">${cmd.shortcut || "Not set"}</kbd>
    `;
    shortcutList.appendChild(div);
  });
}
//
// Carica impostazioni.
async function loadSettings() {
  const result = await chrome.storage.local.get(["settings"]);
  const settings = result.settings || { maxHistoryLength: 20, crossWindowEnabled: true, debugEnabled: false };
  historySlider.value = settings.maxHistoryLength;
  historyValue.textContent = settings.maxHistoryLength;
  crossWindowToggle.checked = settings.crossWindowEnabled;
  debugToggle.checked = settings.debugEnabled === true;
  refreshDebugTools();
}
//
// Salva impostazioni.
async function saveSettings() {
  const settings = {
    maxHistoryLength: parseInt(historySlider.value, 10),
    crossWindowEnabled: crossWindowToggle.checked,
    debugEnabled: debugToggle.checked
  };
  await chrome.storage.local.set({ settings });
}
//
// Aggiorna contatore e visibilità degli strumenti di debug.
async function refreshDebugTools() {
  const result = await chrome.storage.local.get([DEBUG_LOG_KEY]);
  const count = (result[DEBUG_LOG_KEY] || []).length;
  debugCount.textContent = count;
  debugMarker.hidden = !debugToggle.checked;
  debugLogTools.hidden = !debugToggle.checked && count === 0;
}
//
// Chiede al service worker di aggiungere un marker al log.
async function addDebugMarker() {
  if (debugMarkerBtn.disabled)
    return;
  debugMarkerBtn.disabled = true;
  try {
    await chrome.runtime.sendMessage({ type: "debug-marker", note: debugNote.value.trim() });
    debugNote.value = "";
    debugMarkerBtn.textContent = "Marker added";
  }
  catch (ex) {
    console.warn(`Debug marker failed: ${ex}`);
    debugMarkerBtn.textContent = "Failed, retry";
  }
  //
  setTimeout(() => {
    debugMarkerBtn.textContent = "Add marker";
    debugMarkerBtn.disabled = false;
  }, 1500);
}
//
// Scarica il log di debug come file di testo.
async function downloadDebugLog() {
  const result = await chrome.storage.local.get([DEBUG_LOG_KEY, "settings"]);
  const entries = result[DEBUG_LOG_KEY] || [];
  const header = [
    `# Easy Tab Switcher ${chrome.runtime.getManifest().version} debug log.`,
    `# Exported at ${new Date().toISOString()}.`,
    `# User agent: ${navigator.userAgent}`,
    `# Settings: ${JSON.stringify(result.settings || {})}`,
    "# History tabs format: tabId@windowId:position (position is 1-based)."
  ];
  const lines = entries.map((entry) => { return `${entry.t} ${entry.e} ${JSON.stringify(entry.d)}`; });
  const blob = new Blob([header.concat(lines).join("\n") + "\n"], { type: "text/plain" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `easy-tab-switcher-debug-${new Date().toISOString().replace(/[:.]/g, "-")}.log`;
  link.click();
  setTimeout(() => { URL.revokeObjectURL(url); }, 10000);
}
//
// Svuota il log passando dal service worker, per non sovrapporsi alle sue scritture.
async function clearDebugLog() {
  try {
    await chrome.runtime.sendMessage({ type: "debug-clear" });
  }
  catch (ex) {
    console.warn(`Debug log clear failed: ${ex}`);
  }
}
//
// Event listeners.
customizeBtn.addEventListener("click", () => {
  chrome.tabs.create({ url: "chrome://extensions/shortcuts" });
});
//
historySlider.addEventListener("input", () => {
  historyValue.textContent = historySlider.value;
  saveSettings();
});
//
crossWindowToggle.addEventListener("change", saveSettings);
//
debugToggle.addEventListener("change", async () => {
  await saveSettings();
  refreshDebugTools();
});
debugMarkerBtn.addEventListener("click", addDebugMarker);
debugNote.addEventListener("keydown", (event) => {
  if (event.key === "Enter")
    addDebugMarker();
});
debugDownloadBtn.addEventListener("click", downloadDebugLog);
debugClearBtn.addEventListener("click", clearDebugLog);
//
// Aggiorna il contatore quando il service worker scrive nel log.
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && changes[DEBUG_LOG_KEY])
    refreshDebugTools();
});
//
// Init.
loadShortcuts();
loadSettings();
