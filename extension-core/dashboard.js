// AETHRA - Real-Time Analytics Dashboard + Topic Quiz History

function drawBarChart(canvas, labels, values) {
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const w = canvas.width, h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  const maxVal = Math.max(...values, 1);
  const paddingBottom = 28, paddingTop = 24, paddingLeft = 36, paddingRight = 16;
  const chartW = w - paddingLeft - paddingRight, chartH = h - paddingTop - paddingBottom;
  const barWidth = Math.floor(chartW / values.length) - 16;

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
    const stepVal = ((maxVal / 4) * (4 - i)).toFixed(1);
    ctx.fillText(`${stepVal}h`, paddingLeft - 6, y + 3);
  }

  values.forEach((val, i) => {
    const barH = (val / maxVal) * chartH;
    const x = paddingLeft + i * (chartW / values.length) + 8;
    const y = paddingTop + chartH - barH;

    ctx.fillStyle = val > 0 ? "#87A99C" : "#EBF1ED";
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(x, y, barWidth, Math.max(barH, 2), [6, 6, 0, 0]) : ctx.rect(x, y, barWidth, Math.max(barH, 2));
    ctx.fill();

    ctx.fillStyle = "#3F5E52";
    ctx.font = "bold 10px sans-serif";
    ctx.textAlign = "center";
    if (val > 0) ctx.fillText(`${val.toFixed(1)}h`, x + barWidth / 2, y - 6);

    ctx.fillStyle = "#5F7D71";
    ctx.font = "11px sans-serif";
    ctx.fillText(labels[i], x + barWidth / 2, h - 8);
  });
}

function drawDoughnutChart(canvas, labels, percentages, colors) {
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const w = canvas.width, h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  const cx = w / 2, cy = h / 2;
  const outerR = Math.min(cx, cy) - 4, innerR = outerR * 0.65;
  const total = percentages.reduce((a, b) => a + b, 0);

  if (total === 0) {
    ctx.fillStyle = "#EBF1ED";
    ctx.beginPath();
    ctx.arc(cx, cy, outerR, 0, 2 * Math.PI);
    ctx.arc(cx, cy, innerR, 2 * Math.PI, 0, true);
    ctx.fill();
  } else {
    let startAngle = -0.5 * Math.PI;
    percentages.forEach((pct, i) => {
      if (pct <= 0) return;
      const sliceAngle = (pct / total) * 2 * Math.PI;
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
  }

  ctx.fillStyle = "#3F5E52";
  ctx.font = "bold 11px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("ML Model", cx, cy - 2);
  ctx.font = "9px sans-serif";
  ctx.fillStyle = "#5F7D71";
  ctx.fillText(total === 0 ? "No Data" : "Live", cx, cy + 10);

  const legendBox = document.getElementById("mlLegend");
  if (legendBox) {
    legendBox.innerHTML = "";
    labels.forEach((lbl, i) => {
      const pct = total > 0 ? Math.round((percentages[i] / total) * 100) : 0;
      const chip = document.createElement("div");
      chip.className = "legend-chip";
      chip.innerHTML = `
        <span class="legend-chip-left">
          <span class="legend-color-box" style="background:${colors[i]}; border:1px solid #3F5E52;"></span>
          ${lbl}
        </span>
        <strong class="legend-pct">${pct}%</strong>
      `;
      legendBox.appendChild(chip);
    });
  }
}

function drawLineChart(canvas, labels, values) {
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const w = canvas.width, h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  if (values.length === 0) {
    ctx.fillStyle = "#5F7D71";
    ctx.font = "12px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("Complete a session to plot focus trend", w / 2, h / 2);
    return;
  }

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
    ctx.fillText(`${100 - i * 25}%`, paddingLeft - 6, y + 3);
  }

  const points = values.map((val, i) => {
    const x = values.length === 1 ? paddingLeft + chartW / 2 : paddingLeft + (i / (values.length - 1)) * chartW;
    const y = paddingTop + chartH - (val / 100) * chartH;
    return { x, y, val };
  });

  if (points.length > 1) {
    ctx.beginPath();
    points.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.strokeStyle = "#3F5E52";
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }

  points.forEach((p, i) => {
    ctx.fillStyle = "#87A99C";
    ctx.beginPath();
    ctx.arc(p.x, p.y, 4.5, 0, 2 * Math.PI);
    ctx.fill();
    ctx.strokeStyle = "#FFFFFF";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = "#3F5E52";
    ctx.font = "bold 9px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(`${p.val}%`, p.x, p.y - 8);

    ctx.fillStyle = "#5F7D71";
    ctx.font = "10px sans-serif";
    ctx.fillText(labels[i], p.x, h - 8);
  });
}

function renderTable(sessions) {
  const tbody = document.getElementById("sessionTableBody");
  if (!tbody) return;
  tbody.innerHTML = "";

  if (sessions.length === 0) {
    tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; padding:20px; color:#5F7D71;">No sessions recorded yet. Start a focus session to see live analytics!</td></tr>`;
    return;
  }

  sessions.forEach((item) => {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${item.time}</td>
      <td><strong>${item.task}</strong></td>
      <td><span style="background:#EBF1ED; padding:2px 8px; border-radius:4px; font-weight:600; font-size:11px; color:#3F5E52;">${item.mode || "Focus"}</span></td>
      <td>${item.duration}</td>
      <td><span style="color:#3F5E52; font-weight:bold; background:#E2EDE7; padding:3px 8px; border-radius:12px; font-size:10px;">${item.pattern}</span></td>
      <td><span style="background:${item.status === "Completed" ? "#EBF1ED" : "#FCECEB"}; color:#3F5E52; padding:2px 6px; border-radius:4px; font-size:10px; font-weight:bold;">${item.status}</span></td>
    `;
    tbody.appendChild(tr);
  });
}

function renderQuizTable(quizzes, quizEnabled) {
  const tbody = document.getElementById("quizTableBody");
  const avgPill = document.getElementById("quizAvgPill");
  const takeBtn = document.getElementById("dashTakeQuizBtn");
  if (!tbody) return;

  if (takeBtn) {
    takeBtn.style.display = quizEnabled === false ? "none" : "inline-block";
  }

  if (avgPill) {
    if (quizEnabled === false) {
      avgPill.textContent = "Quiz Mode: OFF";
    } else if (quizzes.length > 0) {
      const avg = Math.round(quizzes.reduce((sum, q) => sum + (q.percentage || 0), 0) / quizzes.length);
      avgPill.textContent = `Avg: ${avg}%`;
    } else {
      avgPill.textContent = "Avg: --";
    }
  }

  tbody.innerHTML = "";
  if (quizzes.length === 0) {
    tbody.innerHTML = `<tr><td colspan="5" style="text-align:center; padding:18px; color:#5F7D71;">No topic quizzes taken yet. Read an article or watch a YouTube video during a session and click Take Quiz!</td></tr>`;
    return;
  }

  quizzes.forEach((q) => {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${q.time}</td>
      <td><strong>${q.topic}</strong></td>
      <td>${q.sourcesCount || 0} covered</td>
      <td>${q.score} / ${q.total}</td>
      <td><span style="background:#E7F6EC; color:#257A46; padding:3px 9px; border-radius:999px; font-weight:700; font-size:11px;">${q.percentage}%</span></td>
    `;
    tbody.appendChild(tr);
  });
}

function formatMinutes(totalMins) {
  const h = Math.floor(totalMins / 60);
  const m = totalMins % 60;
  return `${h}h ${m}m`;
}

function loadDataAndRender() {
  if (!chrome.storage?.local) return;

  chrome.storage.local.get(
    [
      "aethra_sessions",
      "aethra_total_minutes",
      "aethra_completed_count",
      "aethra_ml_counts",
      "aethra_quiz_results",
      "aethra_quiz_enabled"
    ],
    (res) => {
      const sessions = res.aethra_sessions || [];
      const totalMinutes = res.aethra_total_minutes || 0;
      const completedCount = res.aethra_completed_count || 0;
      const mlCounts = res.aethra_ml_counts || { Focused: 0, Skimming: 0, Distracted: 0 };
      const quizzes = res.aethra_quiz_results || [];
      const quizEnabled = res.aethra_quiz_enabled !== false;

      renderTable(sessions);
      renderQuizTable(quizzes, quizEnabled);

      let totalRelevant = 0;
      let totalUnrelated = 0;
      sessions.forEach((s) => {
        totalRelevant += s.relevantVisits || 0;
        totalUnrelated += s.unrelatedVisits || 0;
      });
      const totalVisits = totalRelevant + totalUnrelated;
      const focusAccuracy = totalVisits > 0 ? `${Math.round((totalRelevant / totalVisits) * 100)}%` : "--";

      const m1 = document.querySelector(".metric-card:nth-child(1) .metric-value");
      const m2 = document.querySelector(".metric-card:nth-child(2) .metric-value");
      const m3 = document.querySelector(".metric-card:nth-child(3) .metric-value");
      const m3Lbl = document.querySelector(".metric-card:nth-child(3) .metric-label");
      const m4 = document.querySelector(".metric-card:nth-child(4) .metric-value");
      const m4Lbl = document.querySelector(".metric-card:nth-child(4) .metric-label");

      if (m1) m1.textContent = formatMinutes(totalMinutes);
      if (m2) m2.textContent = String(completedCount);
      if (m3) m3.textContent = String(totalRelevant);
      if (m3Lbl) m3Lbl.textContent = "Relevant Sites Visited";
      if (m4) m4.textContent = focusAccuracy;
      if (m4Lbl) m4Lbl.textContent = "Topic Focus Score";

      const storageStatusP = document.querySelector(".storage-card p");
      if (storageStatusP) {
        storageStatusP.textContent = `${sessions.length} Live Session${sessions.length === 1 ? "" : "s"}`;
        storageStatusP.style.color = "#2E7D32";
        storageStatusP.style.fontWeight = "bold";
      }

      const dayLabels = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
      const dayHours = [0, 0, 0, 0, 0, 0, 0];
      sessions.forEach((s) => {
        const d = s.timestamp ? new Date(s.timestamp) : new Date();
        const jsDay = d.getDay();
        const idx = jsDay === 0 ? 6 : jsDay - 1;
        dayHours[idx] += (s.durationMinutes || 0) / 60;
      });
      drawBarChart(document.getElementById("focusHoursChart"), dayLabels, dayHours);

      drawDoughnutChart(
        document.getElementById("mlBehaviorChart"),
        ["Focused", "Skimming", "Distracted"],
        [mlCounts.Focused || 0, mlCounts.Skimming || 0, mlCounts.Distracted || 0],
        ["#3F5E52", "#87A99C", "#D32F2F"]
      );

      const recent = sessions.slice(0, 7).reverse();
      const trendLabels = recent.map((_, i) => `Sess ${i + 1}`);
      const trendValues = recent.map((s) => {
        const r = s.relevantVisits || 0;
        const u = s.unrelatedVisits || 0;
        return r + u > 0 ? Math.round((r / (r + u)) * 100) : 0;
      });
      drawLineChart(document.getElementById("readingSpeedChart"), trendLabels, trendValues);
    }
  );
}

document.addEventListener("DOMContentLoaded", () => {
  loadDataAndRender();

  if (chrome.storage?.onChanged) {
    chrome.storage.onChanged.addListener((_, ns) => {
      if (ns === "local") loadDataAndRender();
    });
  }

  const dashTakeQuizBtn = document.getElementById("dashTakeQuizBtn");
  if (dashTakeQuizBtn) {
    dashTakeQuizBtn.addEventListener("click", () => {
      chrome.tabs.create({ url: chrome.runtime.getURL("quiz.html") });
    });
  }

  const refreshBtn = document.getElementById("refreshBtn");
  if (refreshBtn) {
    refreshBtn.addEventListener("click", () => {
      refreshBtn.textContent = "Updating...";
      loadDataAndRender();
      setTimeout(() => { refreshBtn.textContent = "↻ Refresh Data"; }, 400);
    });

    const resetBtn = document.createElement("button");
    resetBtn.textContent = "🗑️ Reset Data";
    resetBtn.style.cssText = "background:#FFFFFF; color:#C62828; border:1.5px solid #F3C6C6; border-radius:10px; padding:9px 15px; font-weight:700; font-size:12.5px; cursor:pointer;";
    resetBtn.addEventListener("click", () => {
      if (chrome.storage?.local) {
        chrome.storage.local.set({
          aethra_sessions: [],
          aethra_total_minutes: 0,
          aethra_completed_count: 0,
          aethra_ml_counts: { Focused: 0, Skimming: 0, Distracted: 0 },
          aethra_quiz_results: [],
          aethra_covered_content: []
        }, loadDataAndRender);
      }
    });
    refreshBtn.parentNode.appendChild(resetBtn);
  }
});