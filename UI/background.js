// ==========================================================================
// AETHRA - Chrome Extension Background Service Worker (Manifest V3)
// Handles:
// 1. Session lifecycle (START_FOCUS_SESSION, STOP_FOCUS_SESSION)
// 2. Real-time URL relevance classification against current Focus Topic
// 3. Storage sync for Popup UI & Dashboard
// ==========================================================================

let activeSession = null;
let relevantCount = 0;
let unrelatedCount = 0;

// Listen for messages from popup.js or content scripts
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === "START_FOCUS_SESSION") {
    activeSession = {
      taskName: message.taskName,
      focusTopic: message.focusTopic.toLowerCase(),
      durationMinutes: message.durationMinutes,
      startTime: message.startTime || Date.now()
    };
    relevantCount = 0;
    unrelatedCount = 0;

    chrome.storage.local.set({
      aethra_active_session: activeSession,
      aethra_relevant_count: 0,
      aethra_unrelated_count: 0,
      aethra_scroll_status: "Focused"
    });

    sendResponse({ status: "SESSION_STARTED", session: activeSession });
    return true;
  }

  if (message.action === "UPDATE_SCROLL_STATUS") {
    chrome.storage.local.set({
      aethra_scroll_status: message.status || "Focused"
    });
    sendResponse({ status: "SCROLL_STATUS_UPDATED" });
    return true;
  }
});

// Real-time URL and Title semantic topic check when user browses
chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (changeInfo.status === "complete" && tab.url && activeSession) {
    if (tab.url.startsWith("chrome://") || tab.url.startsWith("edge://") || tab.url.startsWith("about:")) {
      return;
    }

    const topicWords = activeSession.focusTopic.split(/\s+/).filter(w => w.length > 2);
    const pageText = `${tab.title || ""} ${tab.url || ""}`.toLowerCase();

    // Check if page contains topic keywords or academic domains
    const isTopicMatch = topicWords.some(word => pageText.includes(word));
    const isAcademic = /arxiv|github|medium|wikipedia|docs|sciencedirect|ieee|coursera|edx|edu/.test(pageText);

    if (isTopicMatch || isAcademic) {
      relevantCount++;
      chrome.storage.local.set({ aethra_relevant_count: relevantCount });
    } else {
      unrelatedCount++;
      chrome.storage.local.set({ aethra_unrelated_count: unrelatedCount });
    }
  }
});