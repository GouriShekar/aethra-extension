const ids = ["fontSize", "lineHeight", "letterSpacing", "bgColor", "textColor"];

function getSettings() {
  const s = {};
  ids.forEach(id => s[id] = document.getElementById(id).value);
  s.enabled = document.getElementById("enabled").checked;   // NEW
  return s;
}

function updateLabels() {
  ["fontSize", "lineHeight", "letterSpacing"].forEach(id => {
    document.getElementById(id + "Val").textContent =
      document.getElementById(id).value;
  });
}

// NEW: grey out the sliders when the toggle is off
function setControlsDisabled(off) {
  ids.forEach(id => document.getElementById(id).disabled = off);
}

async function applyToTab() {
  const settings = getSettings();
  updateLabels();
  setControlsDisabled(!settings.enabled);                    // NEW
  chrome.storage.local.set({ settings });
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  try {                                                      // NEW: avoids errors on chrome:// pages
    await chrome.tabs.sendMessage(tab.id, { type: "APPLY_STYLES", settings });
  } catch (e) {}
}

chrome.storage.local.get("settings", ({ settings }) => {
  if (settings) {
    ids.forEach(id => document.getElementById(id).value = settings[id]);
    document.getElementById("enabled").checked = settings.enabled !== false;  // NEW
  }
  updateLabels();
  setControlsDisabled(!document.getElementById("enabled").checked);           // NEW
});

ids.forEach(id =>
  document.getElementById(id).addEventListener("input", applyToTab)
);

// NEW: checkboxes fire "change", not "input"
document.getElementById("enabled").addEventListener("change", applyToTab);

const DEFAULTS = {
  fontSize: "18",
  lineHeight: "1.6",
  letterSpacing: "0",
  bgColor: "#ffffff",
  textColor: "#000000"
};

document.getElementById("reset").addEventListener("click", () => {
  ids.forEach(id => document.getElementById(id).value = DEFAULTS[id]);
  document.getElementById("enabled").checked = true;
  applyToTab();
});