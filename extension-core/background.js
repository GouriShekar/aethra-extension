console.log("🚀 AETHRA Service Worker Active");

const API_BASE = "http://127.0.0.1:5000";
const lastChecked = new Map();
const tabSnippets = new Map();

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  // Start Focus Session
  if (message.action === "START_FOCUS_SESSION") {
    (async () => {
      const { topic, task, duration } = message;
      const session = {
        status: "active",
        topic,
        task,
        duration,
        startTime: Date.now(),
        scrollStatus: "Focused",
        lastRelevance: "Checking..."
      };

      await chrome.storage.local.set({ focusSession: session });
      chrome.alarms.create("focusTimer", { delayInMinutes: duration });
      lastChecked.clear();

      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (tab && tab.id && tab.url && tab.url.startsWith("http")) {
        evaluateRelevance(
          tab.id,
          tab.url,
          tab.title,
          topic,
          true,
          tabSnippets.get(tab.id) || ""
        );
      }

      sendResponse({ success: true, session });
    })();
    return true;
  }

  // Stop Focus Session
  if (message.action === "STOP_FOCUS_SESSION") {
    (async () => {
      await chrome.storage.local.set({ focusSession: { status: "stopped" } });
      chrome.alarms.clear("focusTimer");
      lastChecked.clear();

      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (tab && tab.id) {
        chrome.tabs.sendMessage(tab.id, {
          action: "PAGE_RELEVANT",
          msg: "Session complete! Great work. 🌟"
        }).catch(() => {});
      }

      sendResponse({ success: true });
    })();
    return true;
  }

  // Content script finished loading and sends page snippet
  if (message.action === "PAGE_READY" && sender.tab && sender.tab.id) {
    (async () => {
      if (message.snippet) {
        tabSnippets.set(sender.tab.id, message.snippet);
      }

      const store = await chrome.storage.local.get("focusSession");
      if (!store.focusSession || store.focusSession.status !== "active") return;

      evaluateRelevance(
        sender.tab.id,
        sender.tab.url || message.url,
        sender.tab.title || message.title,
        store.focusSession.topic,
        true,
        message.snippet || ""
      );
    })();
    return true;
  }

  // Pippo requests tab close on Strike
  if (message.action === "CLOSE_ACTIVE_TAB" && sender.tab?.id) {
    chrome.tabs.remove(sender.tab.id).catch(() => {});
    lastChecked.delete(sender.tab.id);
    tabSnippets.delete(sender.tab.id);
    console.log(`[Pippo] Terminated distracting tab: ${sender.tab.id}`);
    return false;
  }

  // 20-second Scroll Telemetry -> Flask ML
  if (message.action === "SCROLL_TELEMETRY") {
    (async () => {
      const store = await chrome.storage.local.get("focusSession");
      if (!store.focusSession || store.focusSession.status !== "active") return;

      try {
        const t = message.telemetry || message;
        const payload = {
          avg_speed: t.avg_speed ?? 0,
          pauses: t.pauses ?? 0,
          longest_pause: t.longest_pause ?? 0,
          direction_changes: t.direction_changes ?? t.dir_changes ?? 0,
          percent_scrolled: t.percent_scrolled ?? t.percent ?? 0,
          time_on_page: t.time_on_page ?? t.time_spent ?? 20
        };

        const res = await fetch(`${API_BASE}/api/telemetry/scroll`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload)
        });

        if (res.ok) {
          const apiResult = await res.json();
          const ml = apiResult.data || apiResult;
          const state = ml.state || ml.status || "Focused";

          store.focusSession.scrollStatus = state;
          await chrome.storage.local.set({ focusSession: store.focusSession });

          if (sender.tab && sender.tab.id) {
            chrome.tabs.sendMessage(sender.tab.id, {
              action: "SCROLL_STATE",
              state
            }).catch(() => {});
          }
        }
      } catch (err) {
        console.warn("Scroll Telemetry skipped (backend offline?):", err.message);
      }
    })();
    return true;
  }
});

// Tab navigation & title updates
chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (!tab.active || !tab.url || !tab.url.startsWith("http")) return;
  if (changeInfo.status === "complete" || changeInfo.title) {
    handleTabCheck(tabId, tab.url, tab.title);
  }
});

chrome.tabs.onActivated.addListener(async (activeInfo) => {
  const tab = await chrome.tabs.get(activeInfo.tabId).catch(() => null);
  if (tab && tab.url && tab.url.startsWith("http")) {
    handleTabCheck(tab.id, tab.url, tab.title);
  }
});

async function handleTabCheck(tabId, url, title) {
  const store = await chrome.storage.local.get("focusSession");
  if (!store.focusSession || store.focusSession.status !== "active") return;
  evaluateRelevance(tabId, url, title, store.focusSession.topic, false, tabSnippets.get(tabId) || "");
}

async function evaluateRelevance(tabId, url, title, topic, force, snippet = "") {
  const pageSignature = `${topic}|${url}|${title || ""}`;
  if (!force && lastChecked.get(tabId) === pageSignature) return;
  lastChecked.set(tabId, pageSignature);

  try {
    const res = await fetch(`${API_BASE}/api/relevance/check`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        focus_topic: topic,
        page_title: title || url,
        page_url: url,
        page_snippet: snippet
      })
    });

    if (res.ok) {
      const apiResult = await res.json();
      const data = apiResult.data || apiResult;
      const isRelevant = data.is_relevant;

      const store = await chrome.storage.local.get("focusSession");
      if (!store.focusSession || store.focusSession.status !== "active") return;

      if (isRelevant === false) {
        store.focusSession.lastRelevance = "Irrelevant ⚠️";
        await chrome.storage.local.set({ focusSession: store.focusSession });

        chrome.tabs.sendMessage(tabId, {
          action: "PAGE_IRRELEVANT",
          topic
        }).catch(() => {});
      } else if (isRelevant === true) {
        store.focusSession.lastRelevance = "Relevant ✅";
        await chrome.storage.local.set({ focusSession: store.focusSession });

        chrome.tabs.sendMessage(tabId, {
          action: "PAGE_RELEVANT",
          topic
        }).catch(() => {});
      }
    }
  } catch (err) {
    console.warn("Relevance check skipped (backend offline?):", err.message);
  }
}