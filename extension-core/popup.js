const CIRCUMFERENCE = 339.29;
const MIN_CUSTOM_MINUTES = 1;
const MAX_CUSTOM_MINUTES = 180;

document.addEventListener("DOMContentLoaded", () => {
  let currentView = "setup";
  let lastMainView = "setup";
  let selectedMinutes = 25;
  let remainingSeconds = selectedMinutes * 60;
  let breakIntervalMinutes = 5;
  let nextBreakTime = null;
  let timerInterval = null;
  let customActive = false;
  let autoBreaks = true;
  let pippoEnabled = true;
  let quizEnabled = true;

  let currentSession = {
    taskName: "Reading",
    focusTopic: "",
    durationMinutes: 25,
    relevantCount: 0,
    unrelatedCount: 0,
    scrollState: "No Study Tab",
    scrollConfidence: "No study tab active",
    status: "Completed"
  };

  const setupView = document.getElementById("setupView");
  const activeView = document.getElementById("activeView");
  const summaryView = document.getElementById("summaryView");
  const customiserView = document.getElementById("customiserView");
  const globalStatusBadge = document.getElementById("globalStatusBadge");

  const taskNameInput = document.getElementById("taskNameInput");
  const taskChips = document.querySelectorAll(".task-chip");
  const focusTopicInput = document.getElementById("focusTopicInput");
  const setupError = document.getElementById("setupError");
  const durBtns = document.querySelectorAll(".dur-btn");
  const durationHint = document.getElementById("durationHint");
  const customDurationRow = document.getElementById("customDurationRow");
  const customMinutesInput = document.getElementById("customMinutesInput");
  const autoBreakToggle = document.getElementById("autoBreakToggle");
  const breakIntervalRow = document.getElementById("breakIntervalRow");
  const breakIntervalInput = document.getElementById("breakIntervalInput");
  const pippoToggle = document.getElementById("pippoToggle");
  const pippoActiveToggle = document.getElementById("pippoActiveToggle");
  const quizToggle = document.getElementById("quizToggle");
  const startFocusBtn = document.getElementById("startFocusBtn");

  const activeTaskDisplay = document.getElementById("activeTaskDisplay");
  const activeTopicDisplay = document.getElementById("activeTopicDisplay");
  const timerDisplay = document.getElementById("timerDisplay");
  const timerRing = document.getElementById("timerRing");
  const nextBreakDisplay = document.getElementById("nextBreakDisplay");
  const activeActionsGrid = document.getElementById("activeActionsGrid");
  const takeQuizActiveBtn = document.getElementById("takeQuizActiveBtn");
  const stopSessionBtn = document.getElementById("stopSessionBtn");

  const relevantCountEl = document.getElementById("relevantCount");
  const unrelatedCountEl = document.getElementById("unrelatedCount");

  const scrollIcon = document.getElementById("scrollIcon");
  const scrollBadge = document.getElementById("scrollBadge");
  const scrollConfidence = document.getElementById("scrollConfidence");
  const scrollDesc = document.getElementById("scrollDesc");

  const sumTaskName = document.getElementById("sumTaskName");
  const sumTopic = document.getElementById("sumTopic");
  const sumDuration = document.getElementById("sumDuration");
  const sumRelevant = document.getElementById("sumRelevant");
  const sumUnrelated = document.getElementById("sumUnrelated");
  const sumScroll = document.getElementById("sumScroll");
  const sumStatus = document.getElementById("sumStatus");
  const summaryIcon = document.getElementById("summaryIcon");
  const summaryHeading = document.getElementById("summaryHeading");
  const takeQuizSummaryBtn = document.getElementById("takeQuizSummaryBtn");
  const newSessionBtn = document.getElementById("newSessionBtn");
  const resetStatsBtn = document.getElementById("resetStatsBtn");

  const openDashboardBtn = document.getElementById("openDashboardBtn");
  const openCustomiserBtn = document.getElementById("openCustomiserBtn");
  const closeCustomiserBtn = document.getElementById("closeCustomiserBtn");

  function switchView(viewName) {
    if (currentView !== "customiser") lastMainView = currentView;
    currentView = viewName;

    if (setupView) setupView.style.display = viewName === "setup" ? "flex" : "none";
    if (activeView) activeView.style.display = viewName === "active" ? "flex" : "none";
    if (summaryView) summaryView.style.display = viewName === "summary" ? "flex" : "none";
    if (customiserView) customiserView.style.display = viewName === "customiser" ? "flex" : "none";

    if (globalStatusBadge) {
      if (viewName === "setup") {
        globalStatusBadge.textContent = "Ready";
        globalStatusBadge.classList.remove("active");
      } else if (viewName === "active") {
        globalStatusBadge.textContent = "● Active";
        globalStatusBadge.classList.add("active");
      } else if (viewName === "summary") {
        globalStatusBadge.textContent = "Ended";
        globalStatusBadge.classList.remove("active");
      } else if (viewName === "customiser") {
        globalStatusBadge.textContent = "Customise";
        globalStatusBadge.classList.remove("active");
      }
    }
  }

  function applyQuizVisibility(enabled) {
    quizEnabled = enabled;
    if (quizToggle) quizToggle.checked = enabled;
    if (takeQuizActiveBtn) takeQuizActiveBtn.style.display = enabled ? "inline-flex" : "none";
    if (activeActionsGrid) activeActionsGrid.style.gridTemplateColumns = enabled ? "1fr 1fr" : "1fr";
    if (takeQuizSummaryBtn) takeQuizSummaryBtn.style.display = enabled ? "inline-flex" : "none";
    if (chrome.storage?.local) chrome.storage.local.set({ aethra_quiz_enabled: enabled });
  }

  if (quizToggle) {
    quizToggle.addEventListener("change", () => applyQuizVisibility(quizToggle.checked));
  }

  // Reading Customiser (preserves each user's native dark/light Chrome page theme!)
  const styleIds = ["fontSize", "lineHeight", "letterSpacing", "bgColor", "textColor"];
  const styleDefaults = {
    fontSize: "18",
    lineHeight: "1.6",
    letterSpacing: "0",
    bgColor: "#ffffff",
    textColor: "#000000",
    enabled: false,
    applyColors: false
  };

  const customiserEnabledEl = document.getElementById("customiserEnabled");
  const customColorsEnabledEl = document.getElementById("customColorsEnabled");

  function getStyleSettings() {
    const s = {};
    styleIds.forEach((id) => {
      const el = document.getElementById(id);
      if (el) s[id] = el.value;
    });
    s.enabled = customiserEnabledEl ? customiserEnabledEl.checked : false;
    s.applyColors = customColorsEnabledEl ? customColorsEnabledEl.checked : false;
    return s;
  }

  function updateStyleLabels() {
    ["fontSize", "lineHeight", "letterSpacing"].forEach((id) => {
      const el = document.getElementById(id);
      const valEl = document.getElementById(id + "Val");
      if (el && valEl) valEl.textContent = el.value;
    });
  }

  async function applyStylesToActiveTab() {
    const settings = getStyleSettings();
    updateStyleLabels();
    if (chrome.storage?.local) chrome.storage.local.set({ settings });

    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (tab && tab.id) {
        await chrome.tabs.sendMessage(tab.id, { type: "APPLY_STYLES", settings });
      }
    } catch (e) {}
  }

  if (chrome.storage?.local) {
    chrome.storage.local.get("settings", ({ settings }) => {
      const s = settings || styleDefaults;
      styleIds.forEach((id) => {
        const el = document.getElementById(id);
        if (el && s[id] !== undefined) el.value = s[id];
      });
      if (customiserEnabledEl) customiserEnabledEl.checked = Boolean(s.enabled);
      if (customColorsEnabledEl) customColorsEnabledEl.checked = Boolean(s.applyColors);
      updateStyleLabels();
    });
  }

  ["fontSize", "lineHeight", "letterSpacing"].forEach((id) => {
    const el = document.getElementById(id);
    if (el) {
      el.addEventListener("input", () => {
        if (customiserEnabledEl && !customiserEnabledEl.checked) customiserEnabledEl.checked = true;
        applyStylesToActiveTab();
      });
    }
  });

  ["bgColor", "textColor"].forEach((id) => {
    const el = document.getElementById(id);
    if (el) {
      el.addEventListener("input", () => {
        if (customiserEnabledEl) customiserEnabledEl.checked = true;
        if (customColorsEnabledEl) customColorsEnabledEl.checked = true;
        applyStylesToActiveTab();
      });
    }
  });

  if (customiserEnabledEl) customiserEnabledEl.addEventListener("change", applyStylesToActiveTab);
  if (customColorsEnabledEl) customColorsEnabledEl.addEventListener("change", applyStylesToActiveTab);

  const resetCustomiserBtn = document.getElementById("resetCustomiserBtn");
  if (resetCustomiserBtn) {
    resetCustomiserBtn.addEventListener("click", () => {
      styleIds.forEach((id) => {
        const el = document.getElementById(id);
        if (el) el.value = styleDefaults[id];
      });
      if (customiserEnabledEl) customiserEnabledEl.checked = false;
      if (customColorsEnabledEl) customColorsEnabledEl.checked = false;
      applyStylesToActiveTab();
    });
  }

  if (openCustomiserBtn) {
    openCustomiserBtn.addEventListener("click", () => {
      switchView(currentView === "customiser" ? lastMainView : "customiser");
    });
  }
  if (closeCustomiserBtn) {
    closeCustomiserBtn.addEventListener("click", () => switchView(lastMainView));
  }

  // Session Setup
  taskChips.forEach((chip) => {
    chip.addEventListener("click", () => {
      taskChips.forEach((c) => c.classList.remove("active"));
      chip.classList.add("active");
      if (chip.dataset.task === "__other") {
        taskNameInput.style.display = "block";
        taskNameInput.value = "";
        taskNameInput.focus();
      } else {
        taskNameInput.style.display = "none";
        taskNameInput.value = chip.dataset.task;
      }
    });
  });

  function setDuration(mins) {
    selectedMinutes = mins;
    remainingSeconds = mins * 60;
    if (durationHint) durationHint.textContent = `${mins} ${mins === 1 ? "minute" : "minutes"}`;
  }

  function readCustomMinutes() {
    let v = customMinutesInput ? parseInt(customMinutesInput.value, 10) : NaN;
    if (isNaN(v)) v = 25;
    return Math.min(MAX_CUSTOM_MINUTES, Math.max(MIN_CUSTOM_MINUTES, v));
  }

  function readBreakInterval() {
    let v = breakIntervalInput ? parseInt(breakIntervalInput.value, 10) : NaN;
    if (isNaN(v)) v = 5;
    return Math.min(120, Math.max(1, v));
  }

  durBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      durBtns.forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      if (btn.dataset.time === "custom") {
        customActive = true;
        if (customDurationRow) customDurationRow.style.display = "flex";
        setDuration(readCustomMinutes());
        if (customMinutesInput) {
          customMinutesInput.focus();
          customMinutesInput.select();
        }
      } else {
        customActive = false;
        if (customDurationRow) customDurationRow.style.display = "none";
        setDuration(parseInt(btn.dataset.time, 10));
      }
    });
  });

  if (customMinutesInput) {
    customMinutesInput.addEventListener("input", () => {
      const raw = parseInt(customMinutesInput.value, 10);
      if (!isNaN(raw) && raw >= MIN_CUSTOM_MINUTES && raw <= MAX_CUSTOM_MINUTES) setDuration(raw);
    });
    customMinutesInput.addEventListener("change", () => {
      const v = readCustomMinutes();
      customMinutesInput.value = v;
      setDuration(v);
    });
  }

  if (breakIntervalInput) {
    breakIntervalInput.addEventListener("change", () => {
      breakIntervalMinutes = readBreakInterval();
      breakIntervalInput.value = breakIntervalMinutes;
      if (chrome.storage?.local) chrome.storage.local.set({ aethra_break_interval: breakIntervalMinutes });
    });
  }

  function syncPippoToggle(enabled) {
    pippoEnabled = enabled;
    if (pippoToggle) pippoToggle.checked = enabled;
    if (pippoActiveToggle) pippoActiveToggle.checked = enabled;
    if (chrome.storage?.local) chrome.storage.local.set({ aethra_pippo_enabled: enabled });
  }

  if (pippoToggle) pippoToggle.addEventListener("change", () => syncPippoToggle(pippoToggle.checked));
  if (pippoActiveToggle) pippoActiveToggle.addEventListener("change", () => syncPippoToggle(pippoActiveToggle.checked));

  if (autoBreakToggle) {
    autoBreakToggle.addEventListener("change", () => {
      autoBreaks = autoBreakToggle.checked;
      if (breakIntervalRow) breakIntervalRow.style.display = autoBreaks ? "flex" : "none";
      if (chrome.storage?.local) chrome.storage.local.set({ aethra_auto_breaks: autoBreaks });
      if (chrome.runtime?.sendMessage) {
        chrome.runtime.sendMessage({ action: "SET_AUTO_BREAKS", autoBreaks }, () => {
          if (chrome.runtime.lastError) {}
        });
      }
    });
  }

  function updateTimerRing() {
    const mins = Math.floor(remainingSeconds / 60);
    const secs = remainingSeconds % 60;
    if (timerDisplay) timerDisplay.textContent = `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
    if (timerRing) {
      const totalSecs = selectedMinutes * 60;
      const progress = totalSecs > 0 ? remainingSeconds / totalSecs : 0;
      timerRing.style.strokeDashoffset = CIRCUMFERENCE - progress * CIRCUMFERENCE;
    }

    if (nextBreakDisplay) {
      if (!autoBreaks || !nextBreakTime) {
        nextBreakDisplay.textContent = "🎮 Auto-breaks off";
      } else {
        let secsToBreak = Math.max(0, Math.ceil((nextBreakTime - Date.now()) / 1000));
        if (secsToBreak === 0) {
          nextBreakTime = Date.now() + breakIntervalMinutes * 60 * 1000;
          secsToBreak = breakIntervalMinutes * 60;
        }
        const bm = Math.floor(secsToBreak / 60);
        const bs = secsToBreak % 60;
        nextBreakDisplay.textContent = `🎮 Next break in ${String(bm).padStart(2, "0")}:${String(bs).padStart(2, "0")}`;
      }
    }
  }

  function updateScrollStatus(state, confidence) {
    currentSession.scrollState = (!state || state === "Waiting" || state === "Monitoring") ? "No Study Tab" : state;
    if (confidence) currentSession.scrollConfidence = confidence;
    if (!scrollBadge || !scrollIcon || !scrollDesc) return;

    scrollBadge.classList.remove("focused", "skimming", "distracted");
    if (state === "Focused") {
      scrollBadge.classList.add("focused");
      scrollBadge.textContent = "Focused";
      scrollIcon.textContent = "🟢";
      scrollDesc.textContent = "Steady reading movement detected.";
    } else if (state === "Skimming") {
      scrollBadge.classList.add("skimming");
      scrollBadge.textContent = "Skimming";
      scrollIcon.textContent = "🟡";
      scrollDesc.textContent = "Fast scrolling detected.";
    } else if (state === "Distracted") {
      scrollBadge.classList.add("distracted");
      scrollBadge.textContent = "Distracted";
      scrollIcon.textContent = "🔴";
      scrollDesc.textContent = "Erratic scrolling or frequent pauses.";
    } else if (state === "Monitoring") {
      scrollBadge.textContent = "Monitoring";
      scrollIcon.textContent = "👀";
      scrollDesc.textContent = "Study page open — scroll to run ML check.";
    } else {
      scrollBadge.textContent = "Waiting";
      scrollIcon.textContent = "⏳";
      scrollDesc.textContent = "Open a study webpage to track scrolling.";
    }
    if (scrollConfidence) scrollConfidence.textContent = currentSession.scrollConfidence;
  }

  function updateWebsiteStats(relevant, unrelated) {
    currentSession.relevantCount = relevant;
    currentSession.unrelatedCount = unrelated;
    if (relevantCountEl) relevantCountEl.textContent = String(relevant);
    if (unrelatedCountEl) unrelatedCountEl.textContent = String(unrelated);
  }

  function runCountdownInterval() {
    clearInterval(timerInterval);
    timerInterval = setInterval(() => {
      if (remainingSeconds > 0) {
        remainingSeconds--;
        updateTimerRing();
      } else {
        endSession("Completed");
      }
    }, 1000);
  }

  function startFocusSession() {
    const focusTopic = focusTopicInput ? focusTopicInput.value.trim() : "";
    if (!focusTopic) {
      if (setupError) {
        setupError.textContent = "Please enter a focus topic first.";
        setupError.style.display = "block";
      }
      if (focusTopicInput) focusTopicInput.focus();
      return;
    }
    if (setupError) setupError.style.display = "none";

    if (customActive) {
      const v = readCustomMinutes();
      if (customMinutesInput) customMinutesInput.value = v;
      setDuration(v);
    }

    breakIntervalMinutes = readBreakInterval();
    if (breakIntervalInput) breakIntervalInput.value = breakIntervalMinutes;

    const taskName = taskNameInput && taskNameInput.value.trim() ? taskNameInput.value.trim() : "Study";
    const now = Date.now();
    nextBreakTime = autoBreaks ? now + breakIntervalMinutes * 60 * 1000 : null;

    currentSession.taskName = taskName;
    currentSession.focusTopic = focusTopic;
    currentSession.durationMinutes = selectedMinutes;
    currentSession.relevantCount = 0;
    currentSession.unrelatedCount = 0;
    currentSession.scrollState = "No Study Tab";
    currentSession.status = "Active";

    remainingSeconds = selectedMinutes * 60;
    if (activeTaskDisplay) activeTaskDisplay.textContent = taskName;
    if (activeTopicDisplay) activeTopicDisplay.textContent = focusTopic;
    updateTimerRing();
    updateWebsiteStats(0, 0);
    updateScrollStatus("Waiting", "No study tab active");

    if (chrome.tabs?.query) {
      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        const t = tabs && tabs[0];
        const onStudy = Boolean(t && t.url && t.url.startsWith("http"));
        updateScrollStatus(onStudy ? "Monitoring" : "Waiting", onStudy ? "Scroll to analyze" : "No study tab active");
      });
    }

    const payload = {
      action: "START_FOCUS_SESSION",
      taskName,
      focusTopic,
      durationMinutes: selectedMinutes,
      breakIntervalMinutes,
      nextBreakTime,
      startTime: now,
      autoBreaks,
      pippoEnabled,
      quizEnabled
    };

    if (chrome.runtime?.sendMessage) {
      chrome.runtime.sendMessage(payload, () => {
        if (chrome.runtime.lastError) {}
      });
    }

    if (chrome.tabs?.query && chrome.storage?.local) {
      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        const tab = tabs && tabs[0];
        if (tab && tab.id && !(tab.url || "").includes("breaks.html")) {
          chrome.storage.local.set({ aethra_return_tab_id: tab.id });
        }
      });
    }

    applyQuizVisibility(quizEnabled);
    switchView("active");
    runCountdownInterval();
  }

  async function endSession(statusText = "Completed") {
    clearInterval(timerInterval);
    nextBreakTime = null;

    const elapsedSeconds = selectedMinutes * 60 - remainingSeconds;
    const elapsedMinutes = Math.max(1, Math.round(elapsedSeconds / 60));
    currentSession.status = statusText;

    if (chrome.runtime?.sendMessage) {
      chrome.runtime.sendMessage({ action: "STOP_FOCUS_SESSION" }, () => {
        if (chrome.runtime.lastError) {}
      });
    }

    const now = new Date();
    const formattedTimestamp = `Today, ${now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`;

    if (sumTaskName) sumTaskName.textContent = currentSession.taskName;
    if (sumTopic) sumTopic.textContent = currentSession.focusTopic;
    if (sumDuration) sumDuration.textContent = `${elapsedMinutes} min (of ${selectedMinutes}m)`;
    if (sumRelevant) sumRelevant.textContent = `${currentSession.relevantCount}`;
    if (sumUnrelated) sumUnrelated.textContent = `${currentSession.unrelatedCount}`;
    if (sumScroll) sumScroll.textContent = `${currentSession.scrollState}`;

    if (sumStatus) {
      sumStatus.textContent = statusText;
      if (statusText === "Completed") {
        sumStatus.className = "summary-val status-pill-completed";
        if (summaryIcon) summaryIcon.textContent = "🎉";
        if (summaryHeading) summaryHeading.textContent = "Session Complete!";
      } else {
        sumStatus.className = "summary-val";
        sumStatus.style.background = "#FFF4E5";
        sumStatus.style.color = "#C96A09";
        sumStatus.style.padding = "3px 10px";
        sumStatus.style.borderRadius = "999px";
        if (summaryIcon) summaryIcon.textContent = "⏹️";
        if (summaryHeading) summaryHeading.textContent = "Session Stopped";
      }
    }

    const sessionRecord = {
      id: "sess_" + Date.now(),
      timestamp: Date.now(),
      time: formattedTimestamp,
      task: `${currentSession.taskName} — ${currentSession.focusTopic}`,
      topic: currentSession.focusTopic,
      mode: currentSession.taskName,
      durationMinutes: elapsedMinutes,
      duration: `${elapsedMinutes} mins`,
      pattern: currentSession.scrollState,
      relevantVisits: currentSession.relevantCount,
      unrelatedVisits: currentSession.unrelatedCount,
      status: statusText
    };

    if (chrome.storage?.local) {
      chrome.storage.local.get(["aethra_sessions", "aethra_total_minutes", "aethra_completed_count"], (res) => {
        const list = res.aethra_sessions || [];
        list.unshift(sessionRecord);
        const totalMins = (res.aethra_total_minutes || 0) + elapsedMinutes;
        const count = (res.aethra_completed_count || 0) + (statusText === "Completed" ? 1 : 0);

        chrome.storage.local.set({
          aethra_sessions: list,
          aethra_total_minutes: totalMins,
          aethra_completed_count: count,
          aethra_active_session: null
        });
      });
    }

    applyQuizVisibility(quizEnabled);
    switchView("summary");
  }

  function resetAllAndReturnSetup() {
    clearInterval(timerInterval);
    nextBreakTime = null;
    if (chrome.storage?.local) {
      chrome.storage.local.set({
        aethra_sessions: [],
        aethra_total_minutes: 0,
        aethra_completed_count: 0,
        aethra_ml_counts: { Focused: 0, Skimming: 0, Distracted: 0 },
        aethra_quiz_results: [],
        aethra_covered_content: [],
        aethra_relevant_count: 0,
        aethra_unrelated_count: 0,
        aethra_active_session: null,
        aethra_last_task: ""
      });
    }
    try { localStorage.clear(); } catch (e) {}
    if (focusTopicInput) focusTopicInput.value = "";
    remainingSeconds = selectedMinutes * 60;
    updateTimerRing();
    switchView("setup");
  }

  function openDashboard() {
    if (chrome.tabs?.create) chrome.tabs.create({ url: chrome.runtime.getURL("dashboard.html") });
    else window.open("dashboard.html", "_blank");
  }

  function openQuizPage() {
    if (chrome.tabs?.create) {
      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        const tab = tabs && tabs[0];
        const launch = () => chrome.tabs.create({ url: chrome.runtime.getURL("quiz.html") });
        if (tab && tab.id && !(tab.url || "").includes("quiz.html") && chrome.storage?.local) {
          chrome.storage.local.set({ aethra_return_tab_id: tab.id }, launch);
        } else launch();
      });
    } else window.open("quiz.html", "_blank");
  }

  if (startFocusBtn) startFocusBtn.addEventListener("click", startFocusSession);
  if (stopSessionBtn) stopSessionBtn.addEventListener("click", () => endSession("Stopped Early"));
  if (resetStatsBtn) resetStatsBtn.addEventListener("click", resetAllAndReturnSetup);
  if (takeQuizActiveBtn) takeQuizActiveBtn.addEventListener("click", openQuizPage);
  if (takeQuizSummaryBtn) takeQuizSummaryBtn.addEventListener("click", openQuizPage);

  if (newSessionBtn) {
    newSessionBtn.addEventListener("click", () => {
      if (chrome.storage?.local) chrome.storage.local.set({ aethra_last_task: "" });
      remainingSeconds = selectedMinutes * 60;
      updateTimerRing();
      switchView("setup");
    });
  }
  if (openDashboardBtn) openDashboardBtn.addEventListener("click", openDashboard);

  if (chrome.storage?.onChanged) {
    chrome.storage.onChanged.addListener((changes, namespace) => {
      if (namespace !== "local") return;
      if (changes.aethra_relevant_count && relevantCountEl) {
        const v = changes.aethra_relevant_count.newValue || 0;
        relevantCountEl.textContent = String(v);
        currentSession.relevantCount = v;
      }
      if (changes.aethra_unrelated_count && unrelatedCountEl) {
        const v = changes.aethra_unrelated_count.newValue || 0;
        unrelatedCountEl.textContent = String(v);
        currentSession.unrelatedCount = v;
      }
      if (changes.aethra_scroll_status) {
        updateScrollStatus(changes.aethra_scroll_status.newValue || "Waiting", currentSession.scrollConfidence);
      }
      if (changes.aethra_scroll_confidence) {
        currentSession.scrollConfidence = changes.aethra_scroll_confidence.newValue || "-";
        if (scrollConfidence) scrollConfidence.textContent = currentSession.scrollConfidence;
      }
      if (changes.aethra_active_session?.newValue?.nextBreakTime) {
        nextBreakTime = changes.aethra_active_session.newValue.nextBreakTime;
      }
    });
  }

  if (chrome.storage?.local) {
    chrome.storage.local.get(
      [
        "aethra_auto_breaks",
        "aethra_break_interval",
        "aethra_pippo_enabled",
        "aethra_quiz_enabled",
        "aethra_active_session",
        "aethra_relevant_count",
        "aethra_unrelated_count",
        "aethra_scroll_status",
        "aethra_scroll_confidence"
      ],
      (res) => {
        if (typeof res.aethra_auto_breaks === "boolean") {
          autoBreaks = res.aethra_auto_breaks;
          if (autoBreakToggle) autoBreakToggle.checked = autoBreaks;
          if (breakIntervalRow) breakIntervalRow.style.display = autoBreaks ? "flex" : "none";
        }
        if (res.aethra_break_interval) {
          breakIntervalMinutes = res.aethra_break_interval;
          if (breakIntervalInput) breakIntervalInput.value = breakIntervalMinutes;
        }
        if (typeof res.aethra_pippo_enabled === "boolean") syncPippoToggle(res.aethra_pippo_enabled);
        applyQuizVisibility(res.aethra_quiz_enabled !== false);

        const s = res.aethra_active_session;
        if (s && s.startTime && s.durationMinutes) {
          const endTime = s.startTime + s.durationMinutes * 60 * 1000;
          const secsLeft = Math.floor((endTime - Date.now()) / 1000);
          if (secsLeft > 0) {
            selectedMinutes = s.durationMinutes;
            remainingSeconds = secsLeft;
            breakIntervalMinutes = s.breakIntervalMinutes || breakIntervalMinutes;
            nextBreakTime = s.nextBreakTime || null;
            currentSession.taskName = s.taskName;
            currentSession.focusTopic = s.focusTopic;
            currentSession.durationMinutes = s.durationMinutes;

            if (activeTaskDisplay) activeTaskDisplay.textContent = s.taskName;
            if (activeTopicDisplay) activeTopicDisplay.textContent = s.focusTopic;
            updateWebsiteStats(res.aethra_relevant_count || 0, res.aethra_unrelated_count || 0);
            updateScrollStatus(res.aethra_scroll_status || "Waiting", res.aethra_scroll_confidence || "No study tab active");
            updateTimerRing();
            switchView("active");
            runCountdownInterval();
            return;
          }
        }
        updateTimerRing();
        switchView("setup");
      }
    );
  } else {
    updateTimerRing();
    switchView("setup");
  }
});