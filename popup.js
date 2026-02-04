// Elementi DOM.
const shortcutList = document.getElementById("shortcut-list");
const customizeBtn = document.getElementById("customize-btn");
const historySlider = document.getElementById("history-length");
const historyValue = document.getElementById("history-value");
const crossWindowToggle = document.getElementById("cross-window");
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
  const settings = result.settings || { maxHistoryLength: 20, crossWindowEnabled: true };
  historySlider.value = settings.maxHistoryLength;
  historyValue.textContent = settings.maxHistoryLength;
  crossWindowToggle.checked = settings.crossWindowEnabled;
}
//
// Salva impostazioni.
async function saveSettings() {
  const settings = {
    maxHistoryLength: parseInt(historySlider.value, 10),
    crossWindowEnabled: crossWindowToggle.checked
  };
  await chrome.storage.local.set({ settings });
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
// Init.
loadShortcuts();
loadSettings();
