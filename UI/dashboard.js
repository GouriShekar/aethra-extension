// ==========================================================================
// AETHRA - Analytics Dashboard Logic (Canvas Charts + Storage Sync)
// Clean 2x2 Legend Grid - Zero Overlap Layout
// ==========================================================================

const BACKEND_URL = "http://127.0.0.1:5000/api";

const BASE_METRICS = {
  totalMinutes: 265,
  completedSessions: 7,
  avgReadingSpeedWPM: 245,
  checkinEngagement: 94
};

const BASE_DAILY_HOURS = {
  labels: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
  hours: [2.5, 3.2, 4.0, 1.8, 4.5, 3.0, 2.8]
};

const BASE_ML_PATTERNS = {
  labels: ["Continuous", "Frequent Pauses", "Rapid Scrolling", "Repeated Move"],
  percentages: [52, 20, 16, 12],
  colors: ["#3F5E52", "#87A99C", "#B8D0C5", "#D8E5DF"]
};

const BASE_READING_TREND = {
  sessions: ["Sess 1", "Sess 2", "Sess 3", "Sess 4", "Sess 5", "Sess 6", "Sess 7"],
  wpm: [190, 210, 205, 230, 240, 248, 255]
};

const BASE_SESSIONS = [
  { time: "Today, 11:30 AM", task: "Machine Learning Chapter 4 - Neural Nets", mode: "Deep Focus", duration: "45 mins", pattern: "Continuous Reading", status: "Completed" },
  { time: "Today, 10:00 AM", task: "IEEE Paper Review - Attention Deficits", mode: "Guided Reading", duration: "25 mins", pattern: "Frequent Pauses", status: "Completed" },
  { time: "Today, 08:45 AM", task: "Literature Survey on Web Accessibility", mode: "Research", duration: "30 mins", pattern: "Rapid Scrolling", status: "Completed" },
  { time: "Yesterday, 04:15 PM", task: "Flask Backend Documentation", mode: "Deep Focus", duration: "50 mins", pattern: "Continuous Reading", status: "Completed" },
  { time: "Yesterday, 02:00 PM", task: "Data Preprocessing Scripts Testing", mode: "Research", duration: "25 mins", pattern: "Repeated Movement", status: "Completed" }
];

// --- CHART 1: BAR CHART ---
function drawBarChart(canvas, labels, values) {
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const w = canvas.width, h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  const maxVal = Math.max(...values, 5);
  const paddingBottom = 28, paddingTop = 24, paddingLeft = 36, paddingRight = 16;
  const chartW = w - paddingLeft - paddingRight, chartH = h - paddingTop - paddingBottom;
  const barWidth = Math.floor(chartW / values.length) - 16;

  ctx.strokeStyle = "#EBF1ED";
  ctx.lineWidth = 1;
  for (let i = 0; i <= 5; i++) {
    const y = paddingTop + (chartH / 5) * i;
    ctx.beginPath();
    ctx.moveTo(paddingLeft, y);
    ctx.lineTo(w - paddingRight, y);
    ctx.stroke();

    ctx.fillStyle = "#5F7D71";
    ctx.font = "10px sans-serif";
    ctx.textAlign = "right";
    const valText = `${5 - i}h`;
    ctx.fillText(valText, paddingLeft - 6, y + 3);
  }

  values.forEach((val, i) => {
    const barH = (val / maxVal) * chartH;
    const x = paddingLeft + i * (chartW / values.length) + 8;
    const y = paddingTop + chartH - barH;

    ctx.fillStyle = "#87A99C";
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(x, y, barWidth, barH, [6, 6, 0, 0]) : ctx.rect(x, y, barWidth, barH);
    ctx.fill();

    ctx.fillStyle = "#3F5E52";
    ctx.font = "bold 10px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(`${val}h`, x + barWidth / 2, y - 6);

    ctx.fillStyle = "#5F7D71";
    ctx.font = "11px sans-serif";
    ctx.fillText(labels[i], x + barWidth / 2, h - 8);
  });
}

// --- CHART 2: COMPACT DOUGHNUT WITH 2x2 GRID ---
function drawDoughnutChart(canvas, labels, percentages, colors) {
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const w = canvas.width, h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  const cx = w / 2, cy = h / 2;
  const outerR = Math.min(cx, cy) - 4, innerR = outerR * 0.65;
  let startAngle = -0.5 * Math.PI;

  percentages.forEach((pct, i) => {
    const sliceAngle = (pct / 100) * 2 * Math.PI;
    const endAngle = startAngle + sliceAngle;

    ctx.fillStyle = colors[i];
    ctx.beginPath();
    ctx.arc(cx, cy, outerR, startAngle, endAngle);
    ctx.arc(cx, cy, innerR, endAngle, startAngle, true);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = "#FFFFFF";
    ctx.lineWidth = 2;
    ctx.stroke();
    startAngle = endAngle;
  });

  // Center text
  ctx.fillStyle = "#3F5E52";
  ctx.font = "bold 11px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("ML Model", cx, cy - 2);
  ctx.font = "9px sans-serif";
  ctx.fillStyle = "#5F7D71";
  ctx.fillText("Patterns", cx, cy + 10);

  // Render 2x2 grid chips (Compact, Zero Overlap)
  const legendBox = document.getElementById("mlLegend");
  if (legendBox) {
    legendBox.innerHTML = "";
    labels.forEach((lbl, i) => {
      const chip = document.createElement("div");
      chip.className = "legend-chip";
      chip.innerHTML = `
        <span class="legend-chip-left">
          <span class="legend-color-box" style="background:${colors[i]}; border:1px solid #3F5E52;"></span>
          ${lbl}
        </span>
        <strong class="legend-pct">${percentages[i]}%</strong>
      `;
      legendBox.appendChild(chip);
    });
  }
}

// --- CHART 3: LINE CHART ---
function drawLineChart(canvas, labels, values) {
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const w = canvas.width, h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  const minVal = 150, maxVal = 280;
  const paddingTop = 20, paddingBottom = 28, paddingLeft = 36, paddingRight = 16;
  const chartW = w - paddingLeft - paddingRight, chartH = h - paddingTop - paddingBottom;

  ctx.strokeStyle = "#EBF1ED";
  ctx.lineWidth = 1;
  for (let i = 0; i <= 4; i++) {
    const y = paddingTop + (chartH / 4) * i;
    ctx.beginPath();
    ctx.moveTo(paddingLeft, y);
    ctx.lineTo(w - paddingRight, y);
    ctx.stroke();

    ctx.fillStyle = "#5F7D71";
    ctx.font = "10px sans-serif";
    ctx.textAlign = "right";
    const v = maxVal - Math.round(((maxVal - minVal) / 4) * i);
    ctx.fillText(`${v}`, paddingLeft - 6, y + 3);
  }

  const points = values.map((val, i) => {
    const x = paddingLeft + (i / (values.length - 1)) * chartW;
    const y = paddingTop + chartH - ((val - minVal) / (maxVal - minVal)) * chartH;
    return { x, y, val };
  });

  ctx.beginPath();
  ctx.moveTo(points[0].x, paddingTop + chartH);
  points.forEach(p => ctx.lineTo(p.x, p.y));
  ctx.lineTo(points[points.length - 1].x, paddingTop + chartH);
  ctx.closePath();
  ctx.fillStyle = "rgba(135, 169, 156, 0.25)";
  ctx.fill();

  ctx.beginPath();
  points.forEach((p, idx) => {
    if (idx === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  });
  ctx.strokeStyle = "#3F5E52";
  ctx.lineWidth = 2.5;
  ctx.stroke();

  points.forEach((p, i) => {
    ctx.fillStyle = "#87A99C";
    ctx.beginPath();
    ctx.arc(p.x, p.y, 4, 0, 2 * Math.PI);
    ctx.fill();
    ctx.strokeStyle = "#FFFFFF";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = "#3F5E52";
    ctx.font = "bold 9px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(`${p.val}`, p.x, p.y - 8);

    ctx.fillStyle = "#5F7D71";
    ctx.font = "10px sans-serif";
    ctx.fillText(labels[i], p.x, h - 8);
  });
}

// --- RENDER TABLE ---
function renderTable(sessions) {
  const tbody = document.getElementById("sessionTableBody");
  if (!tbody) return;
  tbody.innerHTML = "";
  sessions.forEach(item => {
    const isNew = item.id && (item.id.startsWith("sess_") || item.id.startsWith("SES-10"));
    const tr = document.createElement("tr");
    if (isNew) tr.style.backgroundColor = "#F4F8F5";
    tr.innerHTML = `
      <td>${item.time} ${isNew ? '<span style="background:#87A99C; color:white; font-size:9px; padding:1px 5px; border-radius:4px; margin-left:4px;">NEW</span>' : ''}</td>
      <td><strong>${item.task}</strong></td>
      <td><span style="background:#EBF1ED; padding:2px 8px; border-radius:4px; font-weight:600; font-size:11px; color:#3F5E52;">${item.mode}</span></td>
      <td>${item.duration}</td>
      <td><span style="color:#3F5E52; font-weight:bold; background:#E2EDE7; padding:3px 8px; border-radius:12px; font-size:10px;">${item.pattern}</span></td>
      <td><span style="background:${item.status === 'Completed' ? '#EBF1ED' : '#FCECEB'}; color:#3F5E52; padding:2px 6px; border-radius:4px; font-size:10px; font-weight:bold;">${item.status}</span></td>
    `;
    tbody.appendChild(tr);
  });
}

function formatMinutes(totalMins) {
  const h = Math.floor(totalMins / 60);
  const m = totalMins % 60;
  return `${h}h ${m}m`;
}

// --- LOAD DATA ---
async function loadDataAndRender() {
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 1200);
    const resp = await fetch(`${BACKEND_URL}/dashboard`, { signal: controller.signal });
    clearTimeout(timeoutId);

    if (resp.ok) {
      const dbData = await resp.json();
      renderTable(dbData.sessions || BASE_SESSIONS);

      const totalFocusEl = document.querySelector(".metric-card:nth-child(1) .metric-value");
      if (totalFocusEl) totalFocusEl.textContent = dbData.metrics.totalFocusTimeDisplay || formatMinutes(dbData.metrics.totalFocusMinutes);

      const sessionsEl = document.querySelector(".metric-card:nth-child(2) .metric-value");
      if (sessionsEl) sessionsEl.textContent = dbData.metrics.completedSessions;

      const storageStatusP = document.querySelector(".storage-card p");
      if (storageStatusP) {
        storageStatusP.textContent = "Flask Backend (Online)";
        storageStatusP.style.color = "#2E7D32";
        storageStatusP.style.fontWeight = "bold";
      }

      const barCanvas = document.getElementById("focusHoursChart");
      if (barCanvas) drawBarChart(barCanvas, dbData.dailyFocusHours.labels, dbData.dailyFocusHours.hours);

      const doughnutCanvas = document.getElementById("mlBehaviorChart");
      if (doughnutCanvas) drawDoughnutChart(doughnutCanvas, dbData.mlPatterns.labels, dbData.mlPatterns.percentages, dbData.mlPatterns.colors);

      const lineCanvas = document.getElementById("readingSpeedChart");
      if (lineCanvas) drawLineChart(lineCanvas, dbData.readingSpeedTrend.sessions, dbData.readingSpeedTrend.wpm);

      return;
    }
  } catch (backendErr) {
    console.log("Flask backend offline, using Chrome Storage fallback.");
  }

  function applyStorageData(storedSessions, extraMins, extraCount) {
    const combinedSessions = [...storedSessions, ...BASE_SESSIONS];
    renderTable(combinedSessions);

    const totalMinutes = BASE_METRICS.totalMinutes + extraMins;
    const totalSessions = BASE_METRICS.completedSessions + extraCount;

    const totalFocusEl = document.querySelector(".metric-card:nth-child(1) .metric-value");
    if (totalFocusEl) totalFocusEl.textContent = formatMinutes(totalMinutes);

    const sessionsEl = document.querySelector(".metric-card:nth-child(2) .metric-value");
    if (sessionsEl) sessionsEl.textContent = totalSessions;

    const storageStatusP = document.querySelector(".storage-card p");
    if (storageStatusP) {
      storageStatusP.textContent = storedSessions.length > 0 ? `Chrome Storage (${storedSessions.length} Live)` : "Chrome Storage (Ready)";
      storageStatusP.style.color = "#2E7D32";
      storageStatusP.style.fontWeight = "bold";
    }

    const barCanvas = document.getElementById("focusHoursChart");
    if (barCanvas) drawBarChart(barCanvas, BASE_DAILY_HOURS.labels, BASE_DAILY_HOURS.hours);

    const doughnutCanvas = document.getElementById("mlBehaviorChart");
    if (doughnutCanvas) drawDoughnutChart(doughnutCanvas, BASE_ML_PATTERNS.labels, BASE_ML_PATTERNS.percentages, BASE_ML_PATTERNS.colors);

    const lineCanvas = document.getElementById("readingSpeedChart");
    if (lineCanvas) drawLineChart(lineCanvas, BASE_READING_TREND.sessions, BASE_READING_TREND.wpm);
  }

  if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.local) {
    chrome.storage.local.get(["aethra_sessions", "aethra_total_minutes", "aethra_completed_count"], (res) => {
      const userSessions = res.aethra_sessions || [];
      const addedMinutes = res.aethra_total_minutes || 0;
      const addedCount = res.aethra_completed_count || userSessions.length;
      applyStorageData(userSessions, addedMinutes, addedCount);
    });
  } else {
    let userSessions = [], addedMinutes = 0, addedCount = 0;
    try {
      userSessions = JSON.parse(localStorage.getItem("aethra_sessions") || "[]");
      addedMinutes = parseInt(localStorage.getItem("aethra_total_minutes") || "0", 10);
      addedCount = parseInt(localStorage.getItem("aethra_completed_count") || "0", 10);
    } catch (e) {}
    applyStorageData(userSessions, addedMinutes, addedCount);
  }
}

document.addEventListener("DOMContentLoaded", () => {
  loadDataAndRender();

  const refreshBtn = document.getElementById("refreshBtn");
  if (refreshBtn) {
    refreshBtn.addEventListener("click", () => {
      refreshBtn.textContent = "Updating...";
      loadDataAndRender();
      setTimeout(() => { refreshBtn.textContent = "↻ Refresh Data"; }, 400);
    });
  }
});