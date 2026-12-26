console.log("🚀 AETHRA Unified Service Worker Active");

const API_BASE = "https://aethra-backend-kyga.onrender.com";
const lastChecked = new Map();
const tabVerdicts = new Map();
const countedPages = new Set();
const tabSnippets = new Map();
const tabStudyTexts = new Map();

let relevantCount = 0;
let unrelatedCount = 0;
let quizLockedTabId = null;
let quizLockEnforcer = null;

chrome.storage.local.get("aethra_quiz_lock_tab_id", (res) => {
  if (res.aethra_quiz_lock_tab_id) {
    startQuizFocusGuard(res.aethra_quiz_lock_tab_id);
  }
});

async function getLockedQuizTabId() {
  if (quizLockedTabId !== null) return quizLockedTabId;
  const res = await chrome.storage.local.get("aethra_quiz_lock_tab_id");
  quizLockedTabId = res.aethra_quiz_lock_tab_id || null;
  return quizLockedTabId;
}

async function enforceQuizFocus() {
  const lockedId = await getLockedQuizTabId();
  if (!lockedId) {
    stopQuizFocusGuard();
    return;
  }

  const quizTab = await chrome.tabs.get(lockedId).catch(() => null);
  if (!quizTab) {
    stopQuizFocusGuard();
    return;
  }

  const [activeInWindow] = await chrome.tabs.query({ active: true, windowId: quizTab.windowId }).catch(() => []);
  if (!activeInWindow || activeInWindow.id !== lockedId) {
    chrome.tabs.update(lockedId, { active: true }).catch(() => {});
    if (quizTab.windowId && chrome.windows?.update) {
      chrome.windows.update(quizTab.windowId, { focused: true }).catch(() => {});
    }
    chrome.tabs.sendMessage(lockedId, { action: "QUIZ_TAB_BLOCKED" }).catch(() => {});
  }
}

function startQuizFocusGuard(tabId) {
  quizLockedTabId = tabId;
  chrome.storage.local.set({ aethra_quiz_lock_tab_id: tabId });
  if (quizLockEnforcer) clearInterval(quizLockEnforcer);
  quizLockEnforcer = setInterval(enforceQuizFocus, 300);
}

function stopQuizFocusGuard() {
  quizLockedTabId = null;
  chrome.storage.local.set({ aethra_quiz_lock_tab_id: null });
  if (quizLockEnforcer) {
    clearInterval(quizLockEnforcer);
    quizLockEnforcer = null;
  }
}

async function setStudyTabWaiting(isHttpTab) {
  if (isHttpTab) {
    await chrome.storage.local.set({
      aethra_scroll_status: "Monitoring",
      aethra_scroll_confidence: "Scroll to analyze"
    });
  } else {
    await chrome.storage.local.set({
      aethra_scroll_status: "Waiting",
      aethra_scroll_confidence: "No study tab active"
    });
  }
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === "QUIZ_STARTED" && sender.tab?.id) {
    startQuizFocusGuard(sender.tab.id);
    sendResponse({ locked: true });
    return false;
  }

  if (message.action === "QUIZ_ENDED") {
    stopQuizFocusGuard();
    sendResponse({ locked: false });
    return false;
  }

  if (message.action === "FOCUS_QUIZ_TAB") {
    enforceQuizFocus();
    return false;
  }

  if (message.action === "START_FOCUS_SESSION") {
    (async () => {
      const topic = (message.focusTopic || message.topic || "").trim();
      const task = (message.taskName || message.task || "Study").trim();
      const duration = Number(message.durationMinutes || message.duration || 25);
      const breakInterval = Math.max(1, Number(message.breakIntervalMinutes || 5));
      const startTime = message.startTime || Date.now();
      const autoBreaks = message.autoBreaks !== undefined ? message.autoBreaks : true;
      const pippoEnabled = message.pippoEnabled !== undefined ? message.pippoEnabled : true;
      const quizEnabled = message.quizEnabled !== undefined ? message.quizEnabled : true;
      const nextBreakTime = autoBreaks ? startTime + breakInterval * 60 * 1000 : null;

      if (!topic) {
        sendResponse({ success: false, error: "Focus topic is required." });
        return;
      }

      fetch(`${API_BASE}/`).catch(() => {});

      relevantCount = 0;
      unrelatedCount = 0;
      lastChecked.clear();
      tabVerdicts.clear();
      countedPages.clear();

      const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
      const hasStudyTab = Boolean(tab && tab.url && tab.url.startsWith("http"));

      const coreSession = {
        status: "active",
        topic,
        task,
        duration,
        startTime,
        scrollStatus: hasStudyTab ? "Monitoring" : "Waiting",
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
        aethra_last_topic: topic,
        aethra_covered_content: [],
        aethra_relevant_count: 0,
        aethra_unrelated_count: 0,
        aethra_scroll_status: hasStudyTab ? "Monitoring" : "Waiting",
        aethra_scroll_confidence: hasStudyTab ? "Scroll to analyze" : "No study tab active",
        aethra_auto_breaks: autoBreaks,
        aethra_break_interval: breakInterval,
        aethra_pippo_enabled: pippoEnabled,
        aethra_quiz_enabled: quizEnabled
      });

      await chrome.alarms.clearAll();
      chrome.alarms.create("focusTimer", { delayInMinutes: duration });

      if (autoBreaks && breakInterval < duration) {
        chrome.alarms.create("breakIntervalTimer", {
          delayInMinutes: breakInterval,
          periodInMinutes: breakInterval
        });
      }

      if (hasStudyTab && tab.id) {
        evaluateRelevance(
          tab.id,
          tab.url,
          tab.title,
          topic,
          true,
          tabSnippets.get(tab.id) || "",
          tabStudyTexts.get(tab.id) || ""
        );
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
      tabVerdicts.clear();
      countedPages.clear();

      const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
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
    if (!enabled) chrome.alarms.clear("breakIntervalTimer");
    sendResponse({ success: true });
    return false;
  }

  if (message.action === "PAGE_READY" && sender.tab && sender.tab.id) {
    (async () => {
      if (message.snippet) tabSnippets.set(sender.tab.id, message.snippet);
      if (message.studyText) tabStudyTexts.set(sender.tab.id, message.studyText);

      const url = sender.tab.url || message.url || "";
      if (!url.startsWith("http") || !sender.tab.active) return;

      const store = await chrome.storage.local.get(["focusSession", "aethra_scroll_confidence"]);
      if (!store.focusSession || store.focusSession.status !== "active") return;

      if (store.aethra_scroll_confidence === "No study tab active") {
        await setStudyTabWaiting(true);
      }

      evaluateRelevance(
        sender.tab.id,
        url,
        sender.tab.title || message.title,
        store.focusSession.topic,
        true,
        message.snippet || "",
        message.studyText || ""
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
      tabVerdicts.delete(sender.tab.id);
      tabSnippets.delete(sender.tab.id);
      tabStudyTexts.delete(sender.tab.id);
    })();
    return false;
  }

  if (message.action === "SCROLL_TELEMETRY") {
    (async () => {
      if (!sender.tab || !sender.tab.id || !sender.tab.active) return;
      if (!sender.tab.url || !sender.tab.url.startsWith("http")) return;

      const win = await chrome.windows.get(sender.tab.windowId).catch(() => null);
      if (win && win.state === "minimized") return;

      const store = await chrome.storage.local.get(["focusSession", "aethra_ml_counts", "aethra_pippo_enabled"]);
      if (!store.focusSession || store.focusSession.status !== "active") return;

      const t = message.telemetry || message;
      const payload = {
        avg_speed: t.avg_speed ?? 0,
        pauses: t.pauses ?? 0,
        longest_pause: t.longest_pause ?? 0,
        direction_changes: t.direction_changes ?? t.dir_changes ?? 0,
        percent_scrolled: t.percent_scrolled ?? t.percent ?? 0,
        time_on_page: t.time_on_page ?? t.time_spent ?? 8
      };

      // Ignore idle all-zero payloads so non-scrolling tabs don't log fake "Focused (45% match)"
      if (payload.avg_speed === 0 && payload.pauses === 0 && payload.direction_changes === 0) {
        return;
      }

      try {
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

          if (store.aethra_pippo_enabled !== false) {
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

// BLOCK NEW TABS & ALL EXISTING TAB SWITCHES DURING QUIZ
chrome.tabs.onCreated.addListener(async (newTab) => {
  const lockedId = await getLockedQuizTabId();
  if (!lockedId || newTab.id === lockedId) return;

  try {
    await chrome.tabs.remove(newTab.id);
  } catch (e) {
    setTimeout(() => chrome.tabs.remove(newTab.id).catch(() => {}), 100);
  }
  setTimeout(enforceQuizFocus, 50);
});

chrome.tabs.onActivated.addListener(async (activeInfo) => {
  const lockedId = await getLockedQuizTabId();
  if (lockedId && activeInfo.tabId !== lockedId) {
    enforceQuizFocus();
    setTimeout(enforceQuizFocus, 80);
    setTimeout(enforceQuizFocus, 220);
    return;
  }

  const tab = await chrome.tabs.get(activeInfo.tabId).catch(() => null);
  const store = await chrome.storage.local.get("focusSession");
  if (store.focusSession?.status !== "active") return;

  const isHttpTab = Boolean(tab && tab.url && tab.url.startsWith("http"));
  await setStudyTabWaiting(isHttpTab);
  if (isHttpTab) {
    handleTabCheck(tab.id, tab.url, tab.title);
  }
});

if (chrome.windows?.onFocusChanged) {
  chrome.windows.onFocusChanged.addListener(async (windowId) => {
    if (windowId === chrome.windows.WINDOW_ID_NONE) return;
    const lockedId = await getLockedQuizTabId();
    if (!lockedId) return;
    enforceQuizFocus();
  });
}

chrome.tabs.onRemoved.addListener((tabId) => {
  if (tabId === quizLockedTabId) {
    stopQuizFocusGuard();
  }
});

chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name === "breakIntervalTimer") {
    const lockedId = await getLockedQuizTabId();
    if (lockedId) return;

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

    const [activeTab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
    if (activeTab && activeTab.id && !(activeTab.url || "").includes("breaks.html")) {
      await chrome.storage.local.set({ aethra_return_tab_id: activeTab.id });
    }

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

chrome.tabs.onUpdated.addListener(async (tabId, changeInfo, tab) => {
  if (!tab.active || !tab.url) return;

  const store = await chrome.storage.local.get(["focusSession", "aethra_scroll_confidence"]);
  if (store.focusSession?.status !== "active") return;

  if (!tab.url.startsWith("http")) {
    if (changeInfo.url) await setStudyTabWaiting(false);
    return;
  }

  if (changeInfo.url || store.aethra_scroll_confidence === "No study tab active") {
    await setStudyTabWaiting(true);
  }

  if (changeInfo.status === "complete" || changeInfo.title) {
    handleTabCheck(tabId, tab.url, tab.title);
  }
});

async function handleTabCheck(tabId, url, title) {
  const store = await chrome.storage.local.get("focusSession");
  if (!store.focusSession || store.focusSession.status !== "active") return;
  evaluateRelevance(
    tabId,
    url,
    title,
    store.focusSession.topic,
    false,
    tabSnippets.get(tabId) || "",
    tabStudyTexts.get(tabId) || ""
  );
}

async function evaluateRelevance(tabId, url, title, topic, force, snippet = "", studyText = "") {
  const pageSignature = `${topic}|${url}|${title || ""}`;
  if (!force && lastChecked.get(tabId) === pageSignature) {
    const cached = tabVerdicts.get(tabId);
    if (cached && cached.signature === pageSignature) {
      const s = await chrome.storage.local.get(["focusSession", "aethra_pippo_enabled"]);
      if (s.focusSession?.status === "active" && s.aethra_pippo_enabled !== false) {
        chrome.tabs.sendMessage(tabId, {
          action: cached.isRelevant ? "PAGE_RELEVANT" : "PAGE_IRRELEVANT",
          topic
        }).catch(() => {});
      }
    }
    return;
  }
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

      const store = await chrome.storage.local.get([
        "focusSession",
        "aethra_pippo_enabled",
        "aethra_covered_content"
      ]);
      if (!store.focusSession || store.focusSession.status !== "active") return;

      const countKey = `${tabId}|${url.split("#")[0]}`;
      tabVerdicts.set(tabId, { signature: pageSignature, isRelevant: Boolean(isRelevant) });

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

        const covered = store.aethra_covered_content || [];
        const cleanUrl = url.split("#")[0];
        const richText = studyText || snippet || title || "";
        const existingIdx = covered.findIndex((p) => p.url === cleanUrl);
        if (existingIdx >= 0) {
          if (richText.length > (covered[existingIdx].text || "").length) {
            covered[existingIdx] = { title: title || cleanUrl, url: cleanUrl, text: richText };
          }
        } else {
          covered.unshift({ title: title || cleanUrl, url: cleanUrl, text: richText });
        }

        store.focusSession.lastRelevance = "Relevant ✅";
        await chrome.storage.local.set({
          focusSession: store.focusSession,
          aethra_relevant_count: relevantCount,
          aethra_covered_content: covered.slice(0, 10)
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