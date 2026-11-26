// ==========================================================================
// AETHRA - Cognitive Focus Breaks Games Engine
// Front Page Hub Navigation + 4 Interactive Games
// Clean Single Bottom Return Button
// ==========================================================================

document.addEventListener("DOMContentLoaded", () => {
  const homeView = document.getElementById("homeView");
  const gameView = document.getElementById("gameView");
  const currentGameTitle = document.getElementById("currentGameTitle");
  const backToHubBtn = document.getElementById("backToHubBtn");

  const GAME_TITLES = [
    "🎨 Stroop Challenge",
    "🧭 Mini Maze Challenge",
    "🔢 Sequence Memory Game",
    "⚡ Go / No-Go Challenge"
  ];

  // Show Selected Game Screen from Front Page
  function showGame(gameNum) {
    if (homeView) homeView.classList.remove("active");
    if (gameView) gameView.classList.add("active");

    for (let i = 1; i <= 4; i++) {
      const panel = document.getElementById("game" + i);
      if (panel) panel.classList.toggle("active", i === gameNum);
    }

    if (currentGameTitle) currentGameTitle.textContent = GAME_TITLES[gameNum - 1];

    if (gameNum === 1) renderStroop();
    if (gameNum === 2) buildMaze();
  }

  // Return to Front Page Hub
  function showHome() {
    if (gameView) gameView.classList.remove("active");
    if (homeView) homeView.classList.add("active");
  }

  if (backToHubBtn) backToHubBtn.addEventListener("click", showHome);

  // Front Page "Play" Buttons
  const launchStroop = document.getElementById("launchStroop");
  const launchMaze = document.getElementById("launchMaze");
  const launchSeq = document.getElementById("launchSeq");
  const launchGNG = document.getElementById("launchGNG");

  if (launchStroop) launchStroop.addEventListener("click", () => showGame(1));
  if (launchMaze) launchMaze.addEventListener("click", () => showGame(2));
  if (launchSeq) launchSeq.addEventListener("click", () => showGame(3));
  if (launchGNG) launchGNG.addEventListener("click", () => showGame(4));

  // ==========================================================================
  // GAME 1: STROOP COLOR CHALLENGE
  // ==========================================================================
  const S_COLORS = [
    { name: "Green", hex: "#2E7D32" },
    { name: "Blue", hex: "#1565C0" },
    { name: "Red", hex: "#C62828" },
    { name: "Orange", hex: "#EF6C00" },
    { name: "Purple", hex: "#6A1B9A" }
  ];
  let sScore = 0;
  let sRound = 1;
  let sStreak = 0;
  let sTargetInk = null;

  const sText = document.getElementById("sText");
  const sButtons = document.getElementById("sButtons");
  const sScoreEl = document.getElementById("sScore");
  const sRoundEl = document.getElementById("sRound");
  const sStreakEl = document.getElementById("sStreak");
  const sRestartBtn = document.getElementById("sRestartBtn");

  function renderStroop() {
    if (!sText || !sButtons) return;

    if (sRound > 15) {
      sText.textContent = "WIN! 🌟";
      sText.style.color = "#3F5E52";
      sButtons.innerHTML = `<div style="grid-column: span 2; font-weight:bold; color:#3F5E52; padding:15px; background:#EBF1ED; border-radius:10px;">🎉 Finished! Final Score: ${sScore} / 15!</div>`;
      return;
    }

    if (sRoundEl) sRoundEl.textContent = `${sRound} / 15`;

    const wordObj = S_COLORS[Math.floor(Math.random() * S_COLORS.length)];
    sTargetInk = S_COLORS[Math.floor(Math.random() * S_COLORS.length)];

    sText.textContent = wordObj.name;
    sText.style.color = sTargetInk.hex;

    let choices = [sTargetInk];
    while (choices.length < 4) {
      const c = S_COLORS[Math.floor(Math.random() * S_COLORS.length)];
      if (!choices.find(x => x.name === c.name)) choices.push(c);
    }
    choices.sort(() => Math.random() - 0.5);

    sButtons.innerHTML = "";
    choices.forEach(opt => {
      const btn = document.createElement("button");
      btn.className = "color-choice";
      btn.textContent = opt.name;
      btn.addEventListener("click", () => {
        if (opt.name === sTargetInk.name) {
          btn.style.background = "#87A99C";
          btn.style.color = "white";
          btn.style.borderColor = "#3F5E52";
          sScore++;
          sStreak++;
        } else {
          btn.style.background = "#E58B88";
          btn.style.color = "white";
          btn.style.borderColor = "#C62828";
          sStreak = 0;
        }

        if (sScoreEl) sScoreEl.textContent = sScore;
        if (sStreakEl) sStreakEl.textContent = `${sStreak} 🔥`;

        sButtons.querySelectorAll("button").forEach(b => b.disabled = true);
        setTimeout(() => {
          sRound++;
          renderStroop();
        }, 400);
      });
      sButtons.appendChild(btn);
    });
  }

  function resetStroop() {
    sScore = 0;
    sRound = 1;
    sStreak = 0;
    if (sScoreEl) sScoreEl.textContent = "0";
    if (sStreakEl) sStreakEl.textContent = "0 🔥";
    renderStroop();
  }

  if (sRestartBtn) sRestartBtn.addEventListener("click", resetStroop);

  // ==========================================================================
  // GAME 2: MINI MAZE
  // ==========================================================================
  const MAZES = [
    [
      [1,1,1,1,1,1,1,1,1],
      [1,0,0,0,1,0,0,0,1],
      [1,0,1,0,1,0,1,0,1],
      [1,0,1,0,0,0,1,0,1],
      [1,0,1,1,1,0,1,0,1],
      [1,0,0,0,1,0,0,0,1],
      [1,1,1,0,1,1,1,0,1],
      [1,0,0,0,0,0,0,0,1],
      [1,1,1,1,1,1,1,1,1]
    ],
    [
      [1,1,1,1,1,1,1,1,1],
      [1,0,1,0,0,0,1,0,1],
      [1,0,1,0,1,0,1,0,1],
      [1,0,0,0,1,0,0,0,1],
      [1,1,1,0,1,1,1,0,1],
      [1,0,0,0,0,0,1,0,1],
      [1,0,1,1,1,0,1,0,1],
      [1,0,0,0,1,0,0,0,1],
      [1,1,1,1,1,1,1,1,1]
    ]
  ];

  let mLevel = 0, pX = 1, pY = 1, gX = 7, gY = 7, mMoves = 0, mOver = false;

  const mBoard = document.getElementById("mBoard");
  const mMovesEl = document.getElementById("mMoves");
  const mLevelEl = document.getElementById("mLevel");
  const mStatusEl = document.getElementById("mStatus");
  const mRestartBtn = document.getElementById("mRestartBtn");

  function buildMaze() {
    if (!mBoard) return;
    mBoard.innerHTML = "";
    const map = MAZES[mLevel];
    for (let y = 0; y < 9; y++) {
      for (let x = 0; x < 9; x++) {
        const cell = document.createElement("div");
        cell.className = "m-cell " + (map[y][x] === 1 ? "m-wall" : "m-path");
        if (x === pX && y === pY) cell.classList.add("m-player");
        else if (x === gX && y === gY) cell.classList.add("m-goal");
        mBoard.appendChild(cell);
      }
    }
  }

  function stepMaze(dx, dy) {
    if (mOver) return;
    const nx = pX + dx, ny = pY + dy, map = MAZES[mLevel];
    if (map[ny] && map[ny][nx] === 0) {
      pX = nx;
      pY = ny;
      mMoves++;
      if (mMovesEl) mMovesEl.textContent = mMoves;
      buildMaze();

      if (pX === gX && pY === gY) {
        mOver = true;
        if (mStatusEl) mStatusEl.textContent = "Goal Cleared! 🎯";
        setTimeout(() => {
          if (mLevel + 1 < MAZES.length) {
            mLevel++;
            pX = 1; pY = 1;
            mMoves = 0;
            mOver = false;
            if (mLevelEl) mLevelEl.textContent = "2 / 2";
            if (mMovesEl) mMovesEl.textContent = "0";
            if (mStatusEl) mStatusEl.textContent = "Level 2!";
            buildMaze();
          } else {
            alert("🏆 Brilliant! You navigated all mazes!");
          }
        }, 350);
      }
    }
  }

  function resetMaze() {
    mLevel = 0; pX = 1; pY = 1; mMoves = 0; mOver = false;
    if (mMovesEl) mMovesEl.textContent = "0";
    if (mLevelEl) mLevelEl.textContent = "1 / 2";
    if (mStatusEl) mStatusEl.textContent = "Use Arrows";
    buildMaze();
  }

  const mUp = document.getElementById("mUp");
  const mDown = document.getElementById("mDown");
  const mLeft = document.getElementById("mLeft");
  const mRight = document.getElementById("mRight");

  if (mUp) mUp.addEventListener("click", () => stepMaze(0, -1));
  if (mDown) mDown.addEventListener("click", () => stepMaze(0, 1));
  if (mLeft) mLeft.addEventListener("click", () => stepMaze(-1, 0));
  if (mRight) mRight.addEventListener("click", () => stepMaze(1, 0));
  if (mRestartBtn) mRestartBtn.addEventListener("click", resetMaze);

  window.addEventListener("keydown", (e) => {
    const g2 = document.getElementById("game2");
    if (g2 && g2.classList.contains("active")) {
      if (e.key === "ArrowUp") { stepMaze(0, -1); e.preventDefault(); }
      else if (e.key === "ArrowDown") { stepMaze(0, 1); e.preventDefault(); }
      else if (e.key === "ArrowLeft") { stepMaze(-1, 0); e.preventDefault(); }
      else if (e.key === "ArrowRight") { stepMaze(1, 0); e.preventDefault(); }
    }
  });

  // ==========================================================================
  // GAME 3: SEQUENCE MEMORY
  // ==========================================================================
  let qSeq = [], qStep = 0, qBusy = false, qScore = 0;
  const qBoxes = document.querySelectorAll(".seq-box");
  const qScoreEl = document.getElementById("qScore");
  const qLenEl = document.getElementById("qLen");
  const qStatusEl = document.getElementById("qStatus");
  const qBtn = document.getElementById("qBtn");

  function startSeq() {
    qSeq = [];
    qScore = 0;
    if (qScoreEl) qScoreEl.textContent = "0";
    if (qBtn) qBtn.textContent = "🔄 Restart Sequence";
    nextSeqStep();
  }

  function nextSeqStep() {
    qBusy = true;
    qStep = 0;
    qSeq.push(Math.floor(Math.random() * 9));
    if (qLenEl) qLenEl.textContent = qSeq.length;
    if (qStatusEl) qStatusEl.textContent = "Watch carefully...";
    playSeqFlow();
  }

  async function playSeqFlow() {
    await new Promise(r => setTimeout(r, 500));
    for (let idx of qSeq) {
      if (qBoxes[idx]) {
        qBoxes[idx].classList.add("lit");
        await new Promise(r => setTimeout(r, 400));
        qBoxes[idx].classList.remove("lit");
        await new Promise(r => setTimeout(r, 200));
      }
    }
    qBusy = false;
    if (qStatusEl) qStatusEl.textContent = "Your turn! Repeat.";
  }

  qBoxes.forEach(box => {
    box.addEventListener("click", () => {
      if (qBusy || qSeq.length === 0) return;
      const id = parseInt(box.dataset.id, 10);
      box.classList.add("lit");
      setTimeout(() => box.classList.remove("lit"), 250);

      if (id === qSeq[qStep]) {
        qStep++;
        if (qStep === qSeq.length) {
          qBusy = true;
          qScore++;
          if (qScoreEl) qScoreEl.textContent = qScore;
          if (qStatusEl) qStatusEl.textContent = "🌟 Level Up!";
          setTimeout(nextSeqStep, 800);
        }
      } else {
        qBusy = true;
        if (qStatusEl) qStatusEl.textContent = "❌ Missed! Click Restart.";
      }
    });
  });

  if (qBtn) qBtn.addEventListener("click", startSeq);

  // ==========================================================================
  // GAME 4: GO / NO-GO CHALLENGE
  // ==========================================================================
  let gRunning = false, gTrial = 0, gScore = 0, gTimes = [], gStimTime = 0, gType = null, gResponded = false;

  const gScoreEl = document.getElementById("gScore");
  const gTrialEl = document.getElementById("gTrial");
  const gSpeedEl = document.getElementById("gSpeed");
  const gIcon = document.getElementById("gIcon");
  const gMsg = document.getElementById("gMsg");
  const gArena = document.getElementById("gArena");
  const gBtn = document.getElementById("gBtn");

  function startGNG() {
    gRunning = true;
    gTrial = 0;
    gScore = 0;
    gTimes = [];
    if (gScoreEl) gScoreEl.textContent = "0";
    if (gSpeedEl) gSpeedEl.textContent = "- ms";
    if (gBtn) gBtn.textContent = "🔄 Restart Challenge";
    nextGNGTrial();
  }

  function nextGNGTrial() {
    if (gTrial >= 15) {
      gRunning = false;
      alert(`🎉 Go/No-Go Completed!\nFinal Score: ${gScore} pts\nAvg Speed: ${gSpeedEl ? gSpeedEl.textContent : ''}`);
      return;
    }
    gTrial++;
    if (gTrialEl) gTrialEl.textContent = `${gTrial} / 15`;
    gResponded = false;
    gType = null;

    if (gIcon) gIcon.textContent = "⏳";
    if (gMsg) {
      gMsg.textContent = "Get Ready...";
      gMsg.style.color = "#5F7D71";
    }

    setTimeout(() => {
      if (!gRunning) return;
      gType = Math.random() < 0.7 ? "GO" : "NOGO";
      gStimTime = Date.now();

      if (gType === "GO") {
        if (gIcon) gIcon.textContent = "🟢";
        if (gMsg) { gMsg.textContent = "TAP NOW!"; gMsg.style.color = "#2E7D32"; }
      } else {
        if (gIcon) gIcon.textContent = "🛑";
        if (gMsg) { gMsg.textContent = "STOP / DO NOT TAP!"; gMsg.style.color = "#C62828"; }
      }

      setTimeout(() => {
        if (!gRunning) return;
        if (!gResponded && gType === "NOGO") {
          gScore += 10;
          if (gScoreEl) gScoreEl.textContent = gScore;
        }
        nextGNGTrial();
      }, 1100);
    }, Math.floor(Math.random() * 800) + 700);
  }

  function tapArena() {
    if (!gRunning || gResponded || !gType) return;
    gResponded = true;
    const rt = Date.now() - gStimTime;

    if (gType === "GO") {
      gTimes.push(rt);
      gScore += 10;
      if (gMsg) { gMsg.textContent = `✓ Hit! ${rt}ms`; gMsg.style.color = "#2E7D32"; }
      if (gSpeedEl) gSpeedEl.textContent = Math.round(gTimes.reduce((a, b) => a + b, 0) / gTimes.length) + " ms";
    } else {
      gScore = Math.max(0, gScore - 10);
      if (gMsg) { gMsg.textContent = "✗ False Alarm! Tapped on Stop!"; gMsg.style.color = "#C62828"; }
    }
    if (gScoreEl) gScoreEl.textContent = gScore;
  }

  if (gArena) gArena.addEventListener("click", tapArena);
  if (gBtn) gBtn.addEventListener("click", startGNG);

  window.addEventListener("keydown", (e) => {
    const g4 = document.getElementById("game4");
    if (e.code === "Space" && gRunning && g4 && g4.classList.contains("active")) {
      tapArena();
      e.preventDefault();
    }
  });
});