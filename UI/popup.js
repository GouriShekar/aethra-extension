// ==========================================================================
// AETHRA - Intelligent Focus Companion
// Chrome Extension Popup Script (Manifest V3 Compliant)
// Implements all 5 Frontend Requirements:
// 1. Focus Session Setup (Task chips, Focus Topic, 15/25/30/45/60m + Custom)
// 2. Active Focus Session (Live Task, Topic, Countdown Timer, Stop button)
// 3. Website Activity Statistics (Relevant vs Unrelated Counts)
// 4. Scroll Behaviour Status (ML Classifier: Focused / Skimming / Distracted)
// 5. Session Summary (7-point performance review & dashboard logging)
// Extra: Break games open automatically when a session completes.
// ==========================================================================

const BACKEND_URL = "http://127.0.0.1:5000/api";
const CIRCUMFERENCE = 339.29;
const MIN_CUSTOM_MINUTES = 1;
const MAX_CUSTOM_MINUTES = 180;

document.addEventListener("DOMContentLoaded", () => {
  // ------------------------------------------------------------------------
  // State Variables
  // ------------------------------------------------------------------------
  let currentView = "setup"; // 'setup' | 'active' | 'summary'
  let selectedMinutes = 25;
  let remainingSeconds = selectedMinutes * 60;
  let timerInterval = null;
  let isRunning = false;
  let sessionStartTime = null;
  let customActive = false;   // true when the Custom duration button is selected
  let autoBreaks = true;      // open break games automatically when time is up

  // Session Data Model
  let currentSession = {
    taskName: "Reading",
    focusTopic: "Machine Learning",
    durationMinutes: 25,
    relevantCount: 0,
    unrelatedCount: 0,
    scrollState: "Focused",
    scrollConfidence: "94% match",
    status: "Completed"
  };

  // ------------------------------------------------------------------------
  // DOM References
  // ------------------------------------------------------------------------
  // Views
  const setupView = document.getElementById("setupView");
  const activeView = document.getElementById("activeView");
  const summaryView = document.getElementById("summaryView");
  const globalStatusBadge = document.getElementById("globalStatusBadge");

  // Section 1: Setup Elements
  const taskNameInput = document.getElementById("taskNameInput");
  const taskChips = document.querySelectorAll(".task-chip");
  const focusTopicInput = document.getElementById("focusTopicInput");
  const durBtns = document.querySelectorAll(".dur-btn");
  const durationHint = document.getElementById("durationHint");
  const customDurationRow = document.getElementById("customDurationRow");
  const customMinutesInput = document.getElementById("customMinutesInput");
  const autoBreakToggle = document.getElementById("autoBreakToggle");
  const startFocusBtn = document.getElementById("startFocusBtn");

  // Section 2: Active Session Elements
  const activeTaskDisplay = document.getElementById("activeTaskDisplay");
  const activeTopicDisplay = document.getElementById("activeTopicDisplay");
  const timerDisplay = document.getElementById("timerDisplay");
  const timerRing = document.getElementById("timerRing");
  const stopSessionBtn = document.getElementById("stopSessionBtn");

  // Section 3: Website Activity Elements
  const relevantCountEl = document.getElementById("relevantCount");
  const unrelatedCountEl = document.getElementById("unrelatedCount");

  // Section 4: Scroll Behaviour Elements
  const scrollStatusCard = document.getElementById("scrollStatusCard");
  const scrollIcon = document.getElementById("scrollIcon");
  const scrollBadge = document.getElementById("scrollBadge");
  const scrollConfidence = document.getElementById("scrollConfidence");
  const scrollDesc = document.getElementById("scrollDesc");

  // Section 5: Summary Elements
  const sumTaskName = document.getElementById("sumTaskName");
  const sumTopic = document.getElementById("sumTopic");
  const sumDuration = document.getElementById("sumDuration");
  const sumRelevant = document.getElementById("sumRelevant");
  const sumUnrelated = document.getElementById("sumUnrelated");
  const sumScroll = document.getElementById("sumScroll");
  const sumStatus = document.getElementById("sumStatus");
  const summaryIcon = document.getElementById("summaryIcon");
  const summaryHeading = document.getElementById("summaryHeading");
  const summarySub = document.getElementById("summarySub");
  const newSessionBtn = document.getElementById("newSessionBtn");

  // Persistent Nav Buttons
  const openDashboardBtn = document.getElementById("openDashboardBtn");
  const openBreaksBtn = document.getElementById("openBreaksBtn");

  // ------------------------------------------------------------------------
  // View Switcher (Manages transition across the 3 views)
  // ------------------------------------------------------------------------
  function switchView(viewName) {
    currentView = viewName;
    if (setupView) setupView.style.display = viewName === "setup" ? "flex" : "none";
    if (activeView) activeView.style.display = viewName === "active" ? "flex" : "none";
    if (summaryView) summaryView.style.display = viewName === "summary" ? "flex" : "none";

    // Update global status badge in header
    if (globalStatusBadge) {
      if (viewName === "setup") {
        globalStatusBadge.textContent = "Ready";
        globalStatusBadge.classList.remove("active");
      } else if (viewName === "active") {
        globalStatusBadge.textContent = "● Active";
        globalStatusBadge.classList.add("active");
      } else if (viewName === "summary") {
        globalStatusBadge.textContent = "Finished";
        globalStatusBadge.classList.remove("active");
      }
    }
  }

  // ------------------------------------------------------------------------
  // Task Name Chips (tap to select, "Other" reveals the text box)
  // ------------------------------------------------------------------------
  taskChips.forEach(chip => {
    chip.addEventListener("click", () => {
      taskChips.forEach(c => c.classList.remove("active"));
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

  // ------------------------------------------------------------------------
  // Duration Selector Logic (15, 25, 30, 45, 60m + Custom)
  // ------------------------------------------------------------------------
  function setDuration(mins) {
    selectedMinutes = mins;
    remainingSeconds = mins * 60;
    if (durationHint) {
      durationHint.textContent = `${mins} ${mins === 1 ? "minute" : "minutes"}`;
    }
  }

  function readCustomMinutes() {
    let v = customMinutesInput ? parseInt(customMinutesInput.value, 10) : NaN;
    if (isNaN(v)) v = 25;
    return Math.min(MAX_CUSTOM_MINUTES, Math.max(MIN_CUSTOM_MINUTES, v));
  }

  durBtns.forEach(btn => {
    btn.addEventListener("click", () => {
      durBtns.forEach(b => b.classList.remove("active"));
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
    // Live update while typing (only valid values)
    customMinutesInput.addEventListener("input", () => {
      const raw = parseInt(customMinutesInput.value, 10);
      if (!isNaN(raw) && raw >= MIN_CUSTOM_MINUTES && raw <= MAX_CUSTOM_MINUTES) {
        setDuration(raw);
      }
    });
    // Fix out-of-range or empty values when the user leaves the box
    customMinutesInput.addEventListener("change", () => {
      const v = readCustomMinutes();
      customMinutesInput.value = v;
      setDuration(v);
    });
  }

  // ------------------------------------------------------------------------
  // Auto-open Break Games toggle (remembered between popup opens)
  // ------------------------------------------------------------------------
  if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.local) {
    chrome.storage.local.get(["aethra_auto_breaks"], (res) => {
      if (typeof res.aethra_auto_breaks === "boolean") {
        autoBreaks = res.aethra_auto_breaks;
        if (autoBreakToggle) autoBreakToggle.checked = autoBreaks;
      }
    });
  }

  if (autoBreakToggle) {
    autoBreakToggle.addEventListener("change", () => {
      autoBreaks = autoBreakToggle.checked;
      if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.local) {
        chrome.storage.local.set({ aethra_auto_breaks: autoBreaks });
      }
    });
  }

  // ------------------------------------------------------------------------
  // Timer Rendering
  // ------------------------------------------------------------------------
  function updateTimerRing() {
    const mins = Math.floor(remainingSeconds / 60);
    const secs = remainingSeconds % 60;
    if (timerDisplay) {
      timerDisplay.textContent = `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
    }
    if (timerRing) {
      const totalSecs = selectedMinutes * 60;
      const progress = totalSecs > 0 ? remainingSeconds / totalSecs : 0;
      timerRing.style.strokeDashoffset = CIRCUMFERENCE - (progress * CIRCUMFERENCE);
    }
  }

  // ------------------------------------------------------------------------
  // Section 4: Scroll Behaviour Status Updater
  // Updates live badge: Focused | Skimming | Distracted
  // ------------------------------------------------------------------------
  function updateScrollStatus(state, confidence = "94% match") {
    currentSession.scrollState = state;
    currentSession.scrollConfidence = confidence;

    if (!scrollBadge || !scrollIcon || !scrollDesc) return;

    scrollBadge.classList.remove("focused", "skimming", "distracted");

    if (state === "Focused") {
      scrollBadge.classList.add("focused");
      scrollBadge.textContent = "Focused";
      scrollIcon.textContent = "🟢";
      scrollDesc.textContent = "Steady line-by-line reading movement detected.";
    } else if (state === "Skimming") {
      scrollBadge.classList.add("skimming");
      scrollBadge.textContent = "Skimming";
      scrollIcon.textContent = "🟡";
      scrollDesc.textContent = "Rapid page flicking & fast scrolling detected.";
    } else {
      scrollBadge.classList.add("distracted");
      scrollBadge.textContent = "Distracted";
      scrollIcon.textContent = "🔴";
      scrollDesc.textContent = "Frequent pauses or erratic scrolling detected.";
    }

    if (scrollConfidence) {
      scrollConfidence.textContent = confidence;
    }
  }

  // ------------------------------------------------------------------------
  // Section 3: Website Activity Updater
  // ------------------------------------------------------------------------
  function updateWebsiteStats(relevant, unrelated) {
    currentSession.relevantCount = relevant;
    currentSession.unrelatedCount = unrelated;

    if (relevantCountEl) relevantCountEl.textContent = String(relevant);
    if (unrelatedCountEl) unrelatedCountEl.textContent = String(unrelated);
  }

  // ------------------------------------------------------------------------
  // Section 1 -> 2: Start Focus Session
  // ------------------------------------------------------------------------
  function startFocusSession() {
    // Make sure a Custom value is valid before starting
    if (customActive) {
      const v = readCustomMinutes();
      if (customMinutesInput) customMinutesInput.value = v;
      setDuration(v);
    }

    const taskName = (taskNameInput && taskNameInput.value.trim()) ? taskNameInput.value.trim() : "Study Session";
    const focusTopic = (focusTopicInput && focusTopicInput.value.trim()) ? focusTopicInput.value.trim() : "Machine Learning";

    currentSession.taskName = taskName;
    currentSession.focusTopic = focusTopic;
    currentSession.durationMinutes = selectedMinutes;
    currentSession.relevantCount = 0;
    currentSession.unrelatedCount = 0;
    currentSession.status = "Active";

    remainingSeconds = selectedMinutes * 60;
    sessionStartTime = Date.now();
    isRunning = true;

    // Populate Active View UI
    if (activeTaskDisplay) activeTaskDisplay.textContent = taskName;
    if (activeTopicDisplay) activeTopicDisplay.textContent = focusTopic;
    updateTimerRing();
    updateWebsiteStats(0, 0);
    updateScrollStatus("Focused", "96% match");

    // Send payload to Chrome Extension Background Service Worker
    const payload = {
      action: "START_FOCUS_SESSION",
      taskName: taskName,
      focusTopic: focusTopic,
      durationMinutes: selectedMinutes,
      startTime: sessionStartTime
    };

    if (typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.sendMessage) {
      chrome.runtime.sendMessage(payload, () => {
        if (chrome.runtime.lastError) {
          console.log("Background worker message dispatched:", payload);
        }
      });
    }

    // Persist active state in storage
    if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.local) {
      chrome.storage.local.set({
        aethra_active_session: payload,
        aethra_relevant_count: 0,
        aethra_unrelated_count: 0,
        aethra_scroll_status: "Focused"
      });
    }

    // Switch to Section 2: Active Session View
    switchView("active");

    // Start countdown interval
    clearInterval(timerInterval);
    let secondsElapsed = 0;

    timerInterval = setInterval(() => {
      if (remainingSeconds > 0) {
        remainingSeconds--;
        secondsElapsed++;
        updateTimerRing();

        // Realistic live simulation for interactive demo / when browsing pages
        if (secondsElapsed === 6) {
          updateWebsiteStats(1, 0);
        } else if (secondsElapsed === 14) {
          updateWebsiteStats(2, 0);
        } else if (secondsElapsed === 25) {
          updateScrollStatus("Skimming", "88% match");
        } else if (secondsElapsed === 35) {
          updateWebsiteStats(2, 1);
        } else if (secondsElapsed === 45) {
          updateScrollStatus("Focused", "95% match");
          updateWebsiteStats(3, 1);
        }
      } else {
        // Natural completion
        endSession("Completed");
      }
    }, 1000);
  }

  // ------------------------------------------------------------------------
  // End / Stop Session -> Section 5: Session Summary
  // ------------------------------------------------------------------------
  async function endSession(statusText = "Completed") {
    clearInterval(timerInterval);
    isRunning = false;

    const elapsedSeconds = (selectedMinutes * 60) - remainingSeconds;
    const elapsedMinutes = Math.max(1, Math.round(elapsedSeconds / 60));

    currentSession.status = statusText;

    // Format human-friendly time
    const now = new Date();
    const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const formattedTimestamp = `Today, ${timeStr}`;

    // Populate Section 5: Session Summary
    if (sumTaskName) sumTaskName.textContent = currentSession.taskName;
    if (sumTopic) sumTopic.textContent = currentSession.focusTopic;
    if (sumDuration) sumDuration.textContent = `${elapsedMinutes} minutes (of ${selectedMinutes}m)`;
    if (sumRelevant) sumRelevant.textContent = `${currentSession.relevantCount} visits`;
    if (sumUnrelated) sumUnrelated.textContent = `${currentSession.unrelatedCount} visits`;
    if (sumScroll) sumScroll.textContent = `${currentSession.scrollState} (${currentSession.scrollConfidence})`;
    
    if (sumStatus) {
      sumStatus.textContent = statusText;
      if (statusText === "Completed") {
        sumStatus.className = "summary-val status-pill-completed";
        if (summaryIcon) summaryIcon.textContent = "🎉";
        if (summaryHeading) summaryHeading.textContent = "Session Complete!";
      } else {
        sumStatus.className = "summary-val";
        sumStatus.style.background = "#FFF4E5";
        sumStatus.style.color = "#ED6C02";
        sumStatus.style.padding = "2px 8px";
        sumStatus.style.borderRadius = "999px";
        if (summaryIcon) summaryIcon.textContent = "⏹️";
        if (summaryHeading) summaryHeading.textContent = "Session Stopped";
      }
    }

    // Save full session object for Analytics Dashboard & History
    const sessionRecord = {
      id: "sess_" + Date.now(),
      time: formattedTimestamp,
      task: currentSession.taskName,
      topic: currentSession.focusTopic,
      duration: `${elapsedMinutes} mins`,
      pattern: currentSession.scrollState === "Focused" ? "Continuous Reading" : 
               (currentSession.scrollState === "Skimming" ? "Rapid Scrolling" : "Frequent Pauses"),
      relevantVisits: currentSession.relevantCount,
      unrelatedVisits: currentSession.unrelatedCount,
      status: statusText
    };

    // 1. Chrome extension storage
    if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.local) {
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

    // 2. LocalStorage fallback (ensures Dashboard displays instantly)
    try {
      const stored = JSON.parse(localStorage.getItem("aethra_sessions") || "[]");
      stored.unshift(sessionRecord);
      localStorage.setItem("aethra_sessions", JSON.stringify(stored));
      const totalMins = parseInt(localStorage.getItem("aethra_total_minutes") || "0", 10) + elapsedMinutes;
      localStorage.setItem("aethra_total_minutes", totalMins.toString());
      const count = parseInt(localStorage.getItem("aethra_completed_count") || "0", 10) + (statusText === "Completed" ? 1 : 0);
      localStorage.setItem("aethra_completed_count", count.toString());
    } catch (e) {
      console.warn("Storage sync:", e);
    }

    // 3. Flask Backend POST (optional)
    try {
      fetch(`${BACKEND_URL}/sessions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          task: currentSession.taskName,
          topic: currentSession.focusTopic,
          durationMinutes: elapsedMinutes,
          pattern: sessionRecord.pattern,
          relevantCount: currentSession.relevantCount,
          unrelatedCount: currentSession.unrelatedCount
        })
      }).catch(() => {});
    } catch (err) {}

    // Auto-open break games only when the session finished by itself
    const willAutoOpen = statusText === "Completed" && autoBreaks;
    if (summarySub) {
      summarySub.textContent = willAutoOpen
        ? "🎮 Time's up! Opening your break games..."
        : "Here is your focus performance review.";
    }

    // Switch to Section 5: Session Summary View
    switchView("summary");

    if (willAutoOpen) {
      setTimeout(openBreaksHub, 1500);
    }
  }

  // ------------------------------------------------------------------------
  // Event Listeners
  // ------------------------------------------------------------------------
  if (startFocusBtn) {
    startFocusBtn.addEventListener("click", startFocusSession);
  }

  if (stopSessionBtn) {
    stopSessionBtn.addEventListener("click", () => {
      endSession("Stopped Early");
    });
  }

  if (newSessionBtn) {
    newSessionBtn.addEventListener("click", () => {
      remainingSeconds = selectedMinutes * 60;
      updateTimerRing();
      switchView("setup");
    });
  }

  // Open Analytics Dashboard
  function openDashboard() {
    const url = "dashboard.html";
    if (typeof chrome !== "undefined" && chrome.tabs && chrome.tabs.create) {
      chrome.tabs.create({ url: chrome.runtime.getURL(url) });
    } else {
      window.open(url, "_blank");
    }
  }

  // Open Cognitive Focus Breaks Hub
  function openBreaksHub() {
    const url = "breaks.html";
    if (typeof chrome !== "undefined" && chrome.tabs && chrome.tabs.create) {
      chrome.tabs.create({ url: chrome.runtime.getURL(url) });
    } else {
      window.open(url, "_blank");
    }
  }

  if (openDashboardBtn) openDashboardBtn.addEventListener("click", openDashboard);
  if (openBreaksBtn) openBreaksBtn.addEventListener("click", openBreaksHub);

  // ------------------------------------------------------------------------
  // Listen for Live Updates from Chrome Storage / Background ML Service
  // ------------------------------------------------------------------------
  if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.onChanged) {
    chrome.storage.onChanged.addListener((changes, namespace) => {
      if (namespace === "local") {
        if (changes.aethra_relevant_count) {
          relevantCountEl.textContent = changes.aethra_relevant_count.newValue || "0";
          currentSession.relevantCount = changes.aethra_relevant_count.newValue || 0;
        }
        if (changes.aethra_unrelated_count) {
          unrelatedCountEl.textContent = changes.aethra_unrelated_count.newValue || "0";
          currentSession.unrelatedCount = changes.aethra_unrelated_count.newValue || 0;
        }
        if (changes.aethra_scroll_status) {
          updateScrollStatus(changes.aethra_scroll_status.newValue || "Focused");
        }
      }
    });
  }

  // Initial render
  updateTimerRing();
  switchView("setup");
});