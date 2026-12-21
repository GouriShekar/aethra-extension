const API_BASE = "https://aethra-backend-kyga.onrender.com";

document.addEventListener("DOMContentLoaded", async () => {
  const quizTopicBadge = document.getElementById("quizTopicBadge");
  const sourcesBox = document.getElementById("sourcesBox");
  const quizSetupView = document.getElementById("quizSetupView");
  const quizArenaView = document.getElementById("quizArenaView");
  const typeCards = document.querySelectorAll(".type-card");
  const quizCountSelect = document.getElementById("quizCountSelect");
  const startQuizBtn = document.getElementById("startQuizBtn");

  const scoreBanner = document.getElementById("scoreBanner");
  const quizBody = document.getElementById("quizBody");
  const submitQuizBtn = document.getElementById("submitQuizBtn");
  const changeTypeBtn = document.getElementById("changeTypeBtn");
  const openDashBtn = document.getElementById("openDashBtn");
  const backTabBtn = document.getElementById("backTabBtn");
  const openDashBtnSetup = document.getElementById("openDashBtnSetup");
  const backTabBtnSetup = document.getElementById("backTabBtnSetup");

  let selectedType = "mcq";
  let activeTopic = "";
  let coveredPages = [];
  let currentQuiz = null;
  let mcqAnswers = {};
  let matchUserPairs = {};
  let selectedLeftIdx = null;
  let shuffledRight = [];
  let submitted = false;

  const PAIR_COLORS = ["#D1FAE5", "#DBEAFE", "#FEF3C7", "#FCE7F3", "#E0E7FF", "#FFE4E6"];

  function shuffle(arr) {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function setQuizLock(locked) {
    if (locked) {
      chrome.runtime.sendMessage({ action: "QUIZ_STARTED" }).catch(() => {});
      changeTypeBtn.style.display = "none";
      openDashBtn.style.display = "none";
      backTabBtn.style.display = "none";
    } else {
      chrome.runtime.sendMessage({ action: "QUIZ_ENDED" }).catch(() => {});
      changeTypeBtn.style.display = "inline-block";
      openDashBtn.style.display = "inline-block";
      backTabBtn.style.display = "inline-block";
    }
  }

  chrome.runtime.onMessage.addListener((msg) => {
    if (msg.action === "QUIZ_TAB_BLOCKED" && !submitted) {
      sourcesBox.textContent = "ðŸ”’ Quiz Focus Lock Active: New tabs & tab switching are blocked until you submit!";
      sourcesBox.style.background = "#FFF4E5";
      sourcesBox.style.color = "#C96A09";
    }
  });

  window.addEventListener("beforeunload", () => {
    chrome.runtime.sendMessage({ action: "QUIZ_ENDED" }).catch(() => {});
  });

  typeCards.forEach((card) => {
    card.addEventListener("click", () => {
      typeCards.forEach((c) => c.classList.remove("selected"));
      card.classList.add("selected");
      selectedType = card.dataset.type;
    });
  });

  // Pull live text from the user's open study tab so we never miss content!
  async function loadStudyContext() {
    const store = await chrome.storage.local.get([
      "aethra_quiz_enabled",
      "aethra_active_session",
      "aethra_last_topic",
      "aethra_covered_content",
      "aethra_return_tab_id"
    ]);

    if (store.aethra_quiz_enabled === false) {
      quizTopicBadge.textContent = "Quiz Disabled";
      sourcesBox.textContent = "Topic Quiz is switched OFF in the AETHRA popup. Turn it ON to take a quiz.";
      quizSetupView.style.display = "none";
      return;
    }

    activeTopic = store.aethra_active_session?.focusTopic || store.aethra_last_topic || "";
    coveredPages = store.aethra_covered_content || [];

    // Also try grabbing live text straight from the study tab
    if (store.aethra_return_tab_id) {
      try {
        const livePage = await chrome.tabs.sendMessage(store.aethra_return_tab_id, { action: "EXTRACT_STUDY_TEXT" });
        if (livePage && livePage.text && livePage.text.length > 60) {
          const cleanUrl = (livePage.url || "").split("#")[0];
          const idx = coveredPages.findIndex((p) => p.url === cleanUrl);
          if (idx >= 0) {
            if (livePage.text.length > (coveredPages[idx].text || "").length) {
              coveredPages[idx] = { title: livePage.title, url: cleanUrl, text: livePage.text };
            }
          } else {
            coveredPages.unshift({ title: livePage.title, url: cleanUrl, text: livePage.text });
          }
          await chrome.storage.local.set({ aethra_covered_content: coveredPages.slice(0, 10) });
        }
      } catch (e) {}
    }

    if (!activeTopic) {
      quizTopicBadge.textContent = "No Session";
      sourcesBox.textContent = "Start a focus session and open an article or YouTube video first!";
      startQuizBtn.disabled = true;
      return;
    }

    quizTopicBadge.textContent = `Topic: ${activeTopic}`;
    sourcesBox.textContent = coveredPages.length > 0
      ? `Covered ${coveredPages.length} study source(s): ${coveredPages.map((p) => p.title).slice(0, 3).join(" â€¢ ")}`
      : `Topic: ${activeTopic} (Tip: open an article or YouTube video so questions come directly from it!)`;
  }

  async function startSelectedQuiz() {
    submitted = false;
    mcqAnswers = {};
    matchUserPairs = {};
    selectedLeftIdx = null;
    scoreBanner.style.display = "none";

    const count = parseInt(quizCountSelect.value, 10) || 5;
    sourcesBox.textContent = "â³ Generating fresh questions from what you covered...";
    sourcesBox.style.background = "#F6FAF8";
    sourcesBox.style.color = "#5E7B6F";

    try {
      const res = await fetch(`${API_BASE}/api/quiz/generate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          focus_topic: activeTopic,
          pages: coveredPages,
          quiz_type: selectedType,
          count
        })
      });

      if (!res.ok) throw new Error("Backend HTTP " + res.status);
      const apiResult = await res.json();
      currentQuiz = apiResult.data || apiResult;

      if (currentQuiz.error) {
        sourcesBox.textContent = currentQuiz.error;
        setQuizLock(false);
        return;
      }

      quizSetupView.style.display = "none";
      quizArenaView.style.display = "block";
      submitQuizBtn.style.display = "inline-block";
      renderQuiz(currentQuiz);
      setQuizLock(true);
      sourcesBox.textContent = `ðŸ”’ Quiz Focus Lock ON â€¢ Topic: ${activeTopic} (New tabs blocked until submit)`;
    } catch (err) {
      setQuizLock(false);
      sourcesBox.textContent = "Could not reach Python backend (https://aethra-backend-kyga.onrender.com). AI server is waking up (~30s on first run) — click Retry in a moment!";
    }
  }

  function renderQuiz(quiz) {
    quizBody.innerHTML = "";

    if (quiz.mcq && quiz.mcq.length > 0) {
      const sec = document.createElement("div");
      sec.className = "section-card";
      sec.innerHTML = `<h2>â˜‘ï¸ Multiple Choice (${quiz.mcq.length})</h2>`;
      quiz.mcq.forEach((q, idx) => {
        const item = document.createElement("div");
        item.className = "q-item";
        item.innerHTML = `
          <div class="q-src">Source: ${q.source}</div>
          <div class="q-text">${idx + 1}. ${q.question}</div>
          <div class="mcq-options" id="mcqOpts_${idx}"></div>
          <div class="feedback-line" id="mcqFb_${idx}"></div>
        `;
        sec.appendChild(item);

        const optsWrap = item.querySelector(`#mcqOpts_${idx}`);
        q.options.forEach((opt) => {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "mcq-btn";
          btn.textContent = opt;
          btn.onclick = () => {
            if (submitted) return;
            mcqAnswers[idx] = opt;
            optsWrap.querySelectorAll(".mcq-btn").forEach((b) => b.classList.remove("selected"));
            btn.classList.add("selected");
          };
          optsWrap.appendChild(btn);
        });
      });
      quizBody.appendChild(sec);
    }

    if (quiz.fill && quiz.fill.length > 0) {
      const sec = document.createElement("div");
      sec.className = "section-card";
      sec.innerHTML = `<h2>âœï¸ Fill in the Blanks (${quiz.fill.length})</h2>`;
      quiz.fill.forEach((q, idx) => {
        const item = document.createElement("div");
        item.className = "q-item";
        item.innerHTML = `
          <div class="q-src">Source: ${q.source}</div>
          <div class="q-text">${idx + 1}. ${q.question}</div>
          <input type="text" class="fill-input" id="fillInput_${idx}" placeholder="Type the missing term...">
          <div class="hint-text">ðŸ’¡ Hint: ${q.hint}</div>
          <div class="feedback-line" id="fillFb_${idx}"></div>
        `;
        sec.appendChild(item);
      });
      quizBody.appendChild(sec);
    }

    if (quiz.match && quiz.match.length > 0) {
      shuffledRight = shuffle(quiz.match.map((pair, idx) => ({ origIdx: idx, clue: pair.clue })));
      const sec = document.createElement("div");
      sec.className = "section-card";
      sec.innerHTML = `
        <h2>ðŸ§© Match the Box (${quiz.match.length} Pairs)</h2>
        <p style="font-size:12px; color:#5E7B6F; margin-bottom:10px;">Click a term on the left, then click its matching statement on the right.</p>
        <div class="match-grid">
          <div class="match-col" id="matchLeftCol"></div>
          <div class="match-col" id="matchRightCol"></div>
        </div>
        <div class="feedback-line" id="matchFb"></div>
      `;
      quizBody.appendChild(sec);
      renderMatchCols();
    }
  }

  function renderMatchCols() {
    if (!currentQuiz || !currentQuiz.match) return;
    const leftCol = document.getElementById("matchLeftCol");
    const rightCol = document.getElementById("matchRightCol");
    if (!leftCol || !rightCol) return;

    leftCol.innerHTML = "";
    rightCol.innerHTML = "";

    currentQuiz.match.forEach((pair, lIdx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "match-box" + (selectedLeftIdx === lIdx ? " active-left" : "");
      btn.textContent = pair.term;

      if (matchUserPairs[lIdx] !== undefined) {
        btn.style.background = PAIR_COLORS[lIdx % PAIR_COLORS.length];
        btn.style.borderColor = "#3F5E52";
      }

      btn.onclick = () => {
        if (submitted) return;
        selectedLeftIdx = selectedLeftIdx === lIdx ? null : lIdx;
        renderMatchCols();
      };
      leftCol.appendChild(btn);
    });

    shuffledRight.forEach((rItem, rPos) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "match-box";
      btn.textContent = rItem.clue;

      const pairedLeft = Object.keys(matchUserPairs).find((k) => matchUserPairs[k] === rPos);
      if (pairedLeft !== undefined) {
        btn.style.background = PAIR_COLORS[Number(pairedLeft) % PAIR_COLORS.length];
        btn.style.borderColor = "#3F5E52";
      }

      btn.onclick = () => {
        if (submitted) return;
        if (selectedLeftIdx !== null) {
          Object.keys(matchUserPairs).forEach((k) => {
            if (matchUserPairs[k] === rPos) delete matchUserPairs[k];
          });
          matchUserPairs[selectedLeftIdx] = rPos;
          selectedLeftIdx = null;
          renderMatchCols();
        }
      };
      rightCol.appendChild(btn);
    });
  }

  submitQuizBtn.onclick = async () => {
    if (!currentQuiz || submitted) return;
    submitted = true;
    setQuizLock(false);
    submitQuizBtn.style.display = "none";

    let score = 0;
    let total = 0;

    (currentQuiz.mcq || []).forEach((q, idx) => {
      total++;
      const chosen = mcqAnswers[idx];
      const optsWrap = document.getElementById(`mcqOpts_${idx}`);
      const fb = document.getElementById(`mcqFb_${idx}`);
      optsWrap.querySelectorAll(".mcq-btn").forEach((b) => {
        if (b.textContent.toLowerCase() === q.answer.toLowerCase()) b.classList.add("correct");
        else if (b.textContent === chosen) b.classList.add("wrong");
      });
      if (chosen && chosen.toLowerCase() === q.answer.toLowerCase()) {
        score++;
        fb.textContent = "âœ… Correct!";
        fb.style.color = "#257A46";
      } else {
        fb.textContent = `âŒ Answer: ${q.answer}`;
        fb.style.color = "#C62828";
      }
    });

    (currentQuiz.fill || []).forEach((q, idx) => {
      total++;
      const input = document.getElementById(`fillInput_${idx}`);
      const fb = document.getElementById(`fillFb_${idx}`);
      const userVal = (input?.value || "").trim().toLowerCase();
      const target = q.answer.trim().toLowerCase();
      if (userVal && (userVal === target || (userVal.length >= 4 && target.startsWith(userVal)))) {
        score++;
        fb.textContent = `âœ… Correct! (${q.answer})`;
        fb.style.color = "#257A46";
      } else {
        fb.textContent = `âŒ Answer: ${q.answer}`;
        fb.style.color = "#C62828";
      }
    });

    let matchCorrect = 0;
    (currentQuiz.match || []).forEach((pair, lIdx) => {
      total++;
      const rPos = matchUserPairs[lIdx];
      if (rPos !== undefined && shuffledRight[rPos].origIdx === lIdx) {
        score++;
        matchCorrect++;
      }
    });
    const matchFb = document.getElementById("matchFb");
    if (matchFb) {
      matchFb.textContent = `Matched ${matchCorrect} / ${currentQuiz.match.length} pairs correctly!`;
      matchFb.style.color = matchCorrect === currentQuiz.match.length ? "#257A46" : "#C96A09";
    }

    const percentage = total > 0 ? Math.round((score / total) * 100) : 0;
    sourcesBox.style.background = "#F6FAF8";
    sourcesBox.style.color = "#5E7B6F";
    sourcesBox.textContent = "ðŸ”“ Quiz submitted! New tabs & navigation unlocked.";
    scoreBanner.style.display = "block";
    scoreBanner.innerHTML = `
      <h2 style="font-size:20px; margin-bottom:4px;">ðŸŽ‰ Quiz Score: ${score} / ${total} (${percentage}%)</h2>
      <p style="font-size:12.5px;">Saved to your Analytics Dashboard!</p>
    `;

    const now = new Date();
    const record = {
      id: "quiz_" + Date.now(),
      timestamp: Date.now(),
      time: `Today, ${now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`,
      topic: currentQuiz.focus_topic,
      sourcesCount: currentQuiz.sources_count || 0,
      score,
      total,
      percentage
    };

    const existing = await chrome.storage.local.get("aethra_quiz_results");
    const list = existing.aethra_quiz_results || [];
    list.unshift(record);
    await chrome.storage.local.set({ aethra_quiz_results: list });
  };

  startQuizBtn.onclick = startSelectedQuiz;
  changeTypeBtn.onclick = () => {
    setQuizLock(false);
    quizArenaView.style.display = "none";
    quizSetupView.style.display = "block";
    loadStudyContext();
  };

  const openDash = () => chrome.tabs.create({ url: chrome.runtime.getURL("dashboard.html") });
  const goBack = () => {
    chrome.storage.local.get(["aethra_return_tab_id"], (res) => {
      const targetId = res?.aethra_return_tab_id;
      chrome.tabs.getCurrent((curTab) => {
        const closeSelf = () => (curTab?.id ? chrome.tabs.remove(curTab.id) : window.close());
        if (targetId && (!curTab || targetId !== curTab.id)) {
          chrome.tabs.update(targetId, { active: true }, closeSelf);
        } else closeSelf();
      });
    });
  };

  openDashBtn.onclick = openDash;
  openDashBtnSetup.onclick = openDash;
  backTabBtn.onclick = goBack;
  backTabBtnSetup.onclick = goBack;

  await loadStudyContext();
});
