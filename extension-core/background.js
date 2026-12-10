console.log("🚀 AETHRA Unified Service Worker Active");

const API_BASE = "http://127.0.0.1:5000";
const lastChecked = new Map();
const countedPages = new Set();
const tabSnippets = new Map();

let relevantCount = 0;
let unrelatedCount = 0;

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === "START_FOCUS_SESSION") {
    (async () => {
      const topic = (message.focusTopic || message.topic || "").trim();
      const task = (message.taskName || message.task || "Study").trim();
      const duration = Number(message.durationMinutes || message.duration || 25);
      const breakInterval = Math.max(1, Number(message.breakIntervalMinutes || 5));
      const startTime = message.startTime || Date.now();
      const autoBreaks = message.autoBreaks !== undefined ? message.autoBreaks : true;
      const pippoEnabled = message.pippoEnabled !== undefined ? message.pippoEnabled : true;
      const nextBreakTime = autoBreaks ? startTime + breakInterval * 60 * 1000 : null;

      if (!topic) {
        sendResponse({ success: false, error: "Focus topic is required." });
        return;
      }

      relevantCount = 0;
      unrelatedCount = 0;
      lastChecked.clear();
      countedPages.clear();

      const coreSession = {
        status: "active",
        topic,
        task,
        duration,
        startTime,
        scrollStatus: "Focused",
        lastRelevance: "Checking..."
      };

      const uiSession = {
        taskName: task,
        focusTopic: topic,
        durationMinutes: duration,
        breakIntervalMinutes: breakInterval,
        nextBreakTime,
        startTime,
        autoBreaks
      };

      await chrome.storage.local.set({
        focusSession: coreSession,
        aethra_active_session: uiSession,
        aethra_last_task: task,
        aethra_relevant_count: 0,
        aethra_unrelated_count: 0,
        aethra_scroll_status: "Focused",
        aethra_scroll_confidence: "Analyzing...",
        aethra_auto_breaks: autoBreaks,
        aethra_break_interval: breakInterval,
        aethra_pippo_enabled: pippoEnabled
      });

      await chrome.alarms.clearAll();
      chrome.alarms.create("focusTimer", { delayInMinutes: duration });

      // Periodic cognitive break games timer during the session
      if (autoBreaks && breakInterval < duration) {
        chrome.alarms.create("breakIntervalTimer", {
          delayInMinutes: breakInterval,
          periodInMinutes: breakInterval
        });
      }

      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (tab && tab.id && tab.url && tab.url.startsWith("http")) {
        evaluateRelevance(tab.id, tab.url, tab.title, topic, true, tabSnippets.get(tab.id) || "");
      }

      sendResponse({ status: "SESSION_STARTED", success: true, session: coreSession });
    })();
    return true;
  }

  if (message.action === "STOP_FOCUS_SESSION") {
    (async () => {
      await chrome.storage.local.set({
        focusSession: { status: "stopped" },
        aethra_active_session: null
      });
      await chrome.alarms.clearAll();
      lastChecked.clear();
      countedPages.clear();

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

  if (message.action === "SET_AUTO_BREAKS") {
    const enabled = !!message.autoBreaks;
    chrome.storage.local.set({ aethra_auto_breaks: enabled });
    if (!enabled) {
      chrome.alarms.clear("breakIntervalTimer");
    }
    sendResponse({ success: true });
    return false;
  }

  if (message.action === "PAGE_READY" && sender.tab && sender.tab.id) {
    (async () => {
      if (message.snippet) tabSnippets.set(sender.tab.id, message.snippet);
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

  if (message.action === "CLOSE_ACTIVE_TAB" && sender.tab?.id) {
    (async () => {
      const store = await chrome.storage.local.get("aethra_pippo_enabled");
      if (store.aethra_pippo_enabled === false) return;
      chrome.tabs.remove(sender.tab.id).catch(() => {});
      lastChecked.delete(sender.tab.id);
      tabSnippets.delete(sender.tab.id);
    })();
    return false;
  }

  if (message.action === "SCROLL_TELEMETRY") {
    (async () => {
      const store = await chrome.storage.local.get(["focusSession", "aethra_ml_counts", "aethra_pippo_enabled"]);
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
          const rawConf = ml.confidence ?? 0.92;
          const pct = rawConf <= 1 ? Math.round(rawConf * 100) : Math.round(rawConf);
          const confText = `${pct}% match`;

          const counts = store.aethra_ml_counts || { Focused: 0, Skimming: 0, Distracted: 0 };
          counts[state] = (counts[state] || 0) + 1;

          store.focusSession.scrollStatus = state;
          await chrome.storage.local.set({
            focusSession: store.focusSession,
            aethra_scroll_status: state,
            aethra_scroll_confidence: confText,
            aethra_ml_counts: counts
          });

          if (sender.tab && sender.tab.id && store.aethra_pippo_enabled !== false) {
            chrome.tabs.sendMessage(sender.tab.id, { action: "SCROLL_STATE", state }).catch(() => {});
          }
        }
      } catch (err) {
        console.log("Scroll Telemetry skipped:", err.message);
      }
    })();
    return true;
  }
});

// Alarms: Periodic Mid-Session Break Games + Full Session Completion
chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name === "breakIntervalTimer") {
    const store = await chrome.storage.local.get(["focusSession", "aethra_active_session", "aethra_auto_breaks"]);
    if (!store.focusSession || store.focusSession.status !== "active") {
      await chrome.alarms.clear("breakIntervalTimer");
      return;
    }
    if (store.aethra_auto_breaks === false) return;

    const intervalMins = store.aethra_active_session?.breakIntervalMinutes || 5;
    if (store.aethra_active_session) {
      store.aethra_active_session.nextBreakTime = Date.now() + intervalMins * 60 * 1000;
      await chrome.storage.local.set({ aethra_active_session: store.aethra_active_session });
    }

    // Save active study tab ID so "Back to Previous Tab" inside breaks.html works
    const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (activeTab && activeTab.id && !(activeTab.url || "").includes("breaks.html")) {
      await chrome.storage.local.set({ aethra_return_tab_id: activeTab.id });
    }

    // Open breaks.html (or focus it if already open)
    const breakUrl = chrome.runtime.getURL("breaks.html");
    const existing = await chrome.tabs.query({ url: breakUrl });
    if (existing.length > 0) {
      chrome.tabs.update(existing[0].id, { active: true });
    } else {
      chrome.tabs.create({ url: breakUrl });
    }
    return;
  }

  if (alarm.name === "focusTimer") {
    await chrome.alarms.clearAll();
    const store = await chrome.storage.local.get(["focusSession"]);
    if (!store.focusSession || store.focusSession.status !== "active") return;

    await chrome.storage.local.set({
      focusSession: { ...store.focusSession, status: "completed" },
      aethra_active_session: null
    });
  }
});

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

      const store = await chrome.storage.local.get(["focusSession", "aethra_pippo_enabled"]);
      if (!store.focusSession || store.focusSession.status !== "active") return;

      const countKey = `${tabId}|${url.split("#")[0]}`;

      if (isRelevant === false) {
        if (!countedPages.has(countKey)) {
          countedPages.add(countKey);
          unrelatedCount++;
        }
        store.focusSession.lastRelevance = "Irrelevant ⚠️";
        await chrome.storage.local.set({
          focusSession: store.focusSession,
          aethra_unrelated_count: unrelatedCount
        });

        if (store.aethra_pippo_enabled !== false) {
          chrome.tabs.sendMessage(tabId, { action: "PAGE_IRRELEVANT", topic }).catch(() => {});
        }
      } else if (isRelevant === true) {
        if (!countedPages.has(countKey)) {
          countedPages.add(countKey);
          relevantCount++;
        }
        store.focusSession.lastRelevance = "Relevant ✅";
        await chrome.storage.local.set({
          focusSession: store.focusSession,
          aethra_relevant_count: relevantCount
        });

        if (store.aethra_pippo_enabled !== false) {
          chrome.tabs.sendMessage(tabId, { action: "PAGE_RELEVANT", topic }).catch(() => {});
        }
      }
    }
  } catch (err) {
    console.log("Relevance check skipped:", err.message);
  }
}