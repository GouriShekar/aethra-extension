function applyStyles(s) {
  let style = document.getElementById("reading-customiser-style");

  // OFF: remove our CSS so the page goes back to its original look
  if (s.enabled === false) {
    if (style) style.remove();
    return;
  }

  if (!style) {
    style = document.createElement("style");
    style.id = "reading-customiser-style";
    document.head.appendChild(style);
  }
  // ...the style.textContent = `...` part stays exactly as it is
  style.textContent = `
    body { background: ${s.bgColor} !important; }
    p, li, td, blockquote, span, h1, h2, h3, h4 {
      font-size: ${s.fontSize}px !important;
      line-height: ${s.lineHeight} !important;
      letter-spacing: ${s.letterSpacing}px !important;
      color: ${s.textColor} !important;
      background-color: transparent !important;
    }
  `;
}

// Listen for messages from the popup
chrome.runtime.onMessage.addListener((msg) => {
  if (msg.type === "APPLY_STYLES") applyStyles(msg.settings);
});

// Re-apply saved settings when a page loads
chrome.storage.local.get("settings", ({ settings }) => {
  if (settings) applyStyles(settings);
});