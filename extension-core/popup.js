document.addEventListener("DOMContentLoaded", async () => {
  const topicInput = document.getElementById("topic");
  const taskInput = document.getElementById("task");
  const durationInput = document.getElementById("duration");
  const strikeTimeInput = document.getElementById("strikeTime");
  const mercifulCheckbox = document.getElementById("mercifulMode");
  const startBtn = document.getElementById("startBtn");
  const stopBtn = document.getElementById("stopBtn");
  const stateBadge = document.getElementById("stateBadge");
  const dashboard = document.getElementById("dashboard");
  const sessionForm = document.getElementById("sessionForm");
  const dispTopic = document.getElementById("dispTopic");
  const dispRelevance = document.getElementById("dispRelevance");
  const dispScroll = document.getElementById("dispScroll");

  const data = await chrome.storage.local.get(["focusSession", "strikeTime", "mercifulMode"]);
  if (data.strikeTime) strikeTimeInput.value = data.strikeTime;
  if (data.mercifulMode !== undefined) mercifulCheckbox.checked = data.mercifulMode;
  if (data.focusSession && data.focusSession.status === "active") {
    renderActive(data.focusSession);
  }

  function savePippoSettings() {
    const strikeVal = Math.max(parseInt(strikeTimeInput.value, 10) || 30, 10);
    const warnVal = Math.max(Math.round(strikeVal * 0.35), 3);
    const rageVal = Math.max(Math.round(strikeVal * 0.75), 6);
    chrome.storage.local.set({
      strikeTime: strikeVal,
      warningTime: warnVal,
      rageTime: rageVal,
      mercifulMode: mercifulCheckbox.checked
    });
  }

  strikeTimeInput.addEventListener("change", savePippoSettings);
  mercifulCheckbox.addEventListener("change", savePippoSettings);

  chrome.storage.onChanged.addListener((changes) => {
    if (changes.focusSession && changes.focusSession.newValue) {
      if (changes.focusSession.newValue.status === "active") {
        renderActive(changes.focusSession.newValue);
      } else {
        renderIdle();
      }
    }
  });

  startBtn.addEventListener("click", () => {
    savePippoSettings();
    const topic = topicInput.value.trim();
    const task = taskInput.value.trim();
    const duration = parseInt(durationInput.value, 10);
    if (!topic || !task || isNaN(duration)) return;

    chrome.runtime.sendMessage({ action: "START_FOCUS_SESSION", topic, task, duration }, (res) => {
      if (res && res.success) renderActive(res.session);
    });
  });

  stopBtn.addEventListener("click", () => {
    chrome.runtime.sendMessage({ action: "STOP_FOCUS_SESSION" }, (res) => {
      if (res && res.success) renderIdle();
    });
  });

  function renderActive(session) {
    sessionForm.style.display = "none";
    startBtn.style.display = "none";
    stopBtn.style.display = "block";
    dashboard.style.display = "block";
    stateBadge.textContent = "Focusing 🎯";
    stateBadge.style.background = "#D1FAE5";
    stateBadge.style.color = "#065F46";
    dispTopic.textContent = session.topic || "-";
    dispRelevance.textContent = session.lastRelevance || "Checking...";
    dispScroll.textContent = session.scrollStatus || "Focused";
  }

  function renderIdle() {
    sessionForm.style.display = "block";
    startBtn.style.display = "block";
    stopBtn.style.display = "none";
    dashboard.style.display = "none";
    stateBadge.textContent = "Idle";
    stateBadge.style.background = "#E5E7EB";
    stateBadge.style.color = "#4B5563";
  }
});