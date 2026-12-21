// AETHRA Content Script: Scroll Telemetry + Pippo + Reading Customiser + Quiz Page Lock + Rich Extractor
(function () {
  if (!document.body || document.getElementById("pippo-wrapper")) return;

  let pippoEnabled = true;
  let config = {
    warningTime: 10,
    rageTime: 22,
    strikeTime: 30,
    mercifulMode: false
  };

  let isPageIrrelevant = false;
  let activeTopic = "your work";
  let timeOnBadPage = 0;
  let currentState = "normal";
  let strikeFired = false;

  // 1. INJECT CUTE PIPPO
  const pippoDiv = document.createElement("div");
  pippoDiv.id = "pippo-wrapper";
  pippoDiv.innerHTML = `
    <div id="pippo-dialogue">Good job! Let's stay focused. ✨</div>
    <div id="pippo-avatar" class="pippo-normal">
      <svg viewBox="0 0 100 100" width="85" height="85">
        <path d="M 50 25 Q 52 10 58 8" stroke="#F59E0B" stroke-width="3" fill="none" stroke-linecap="round"/>
        <polygon points="58,3 60,7 64,8 61,11 62,15 58,13 54,15 55,11 52,8 56,7" fill="#FCD34D"/>
        <ellipse id="pippo-torso" cx="50" cy="55" rx="35" ry="32" fill="#FDE047" stroke="#D97706" stroke-width="2.5"/>
        <circle cx="30" cy="58" r="5" fill="#FCA5A5" opacity="0.6"/>
        <circle cx="70" cy="58" r="5" fill="#FCA5A5" opacity="0.6"/>
        <ellipse cx="16" cy="55" rx="6" ry="10" fill="#FACC15" stroke="#D97706" stroke-width="2"/>
        <ellipse cx="84" cy="55" rx="6" ry="10" fill="#FACC15" stroke="#D97706" stroke-width="2"/>
        <ellipse cx="38" cy="85" rx="8" ry="4" fill="#F97316"/>
        <ellipse cx="62" cy="85" rx="8" ry="4" fill="#F97316"/>
        <ellipse cx="37" cy="48" rx="4.5" ry="6.5" fill="#1E293B"/>
        <ellipse cx="63" cy="48" rx="4.5" ry="6.5" fill="#1E293B"/>
        <circle cx="36" cy="46" r="2" fill="#FFFFFF"/>
        <circle cx="62" cy="46" r="2" fill="#FFFFFF"/>
        <path d="M 44 54 Q 50 61 56 54 Z" fill="#F97316" stroke="#C2410C" stroke-width="1.5"/>
        <path id="pippo-vein" d="M 68 32 Q 74 32 74 38 M 74 38 Q 80 38 80 44 M 68 44 Q 74 44 74 38"
              stroke="#B91C1C" stroke-width="2.5" fill="none" style="display:none;" />
      </svg>
    </div>
  `;
  document.body.appendChild(pippoDiv);

  const dialogue = document.getElementById("pippo-dialogue");
  const avatar = document.getElementById("pippo-avatar");
  const torso = document.getElementById("pippo-torso");
  const vein = document.getElementById("pippo-vein");

  // 2. QUIZ LOCK OVERLAY (pauses YouTube videos & blocks browsing other tabs during quiz!)
  function applyQuizLockOverlay(lockedTabId) {
    let overlay = document.getElementById("aethra-quiz-lock-overlay");
    if (!lockedTabId) {
      if (overlay) overlay.remove();
      return;
    }

    // Pause any playing video/audio (e.g. YouTube)
    document.querySelectorAll("video, audio").forEach((m) => {
      try { m.pause(); } catch (e) {}
    });

    if (!overlay) {
      overlay = document.createElement("div");
      overlay.id = "aethra-quiz-lock-overlay";
      overlay.style.cssText = [
        "position:fixed", "inset:0", "z-index:2147483647",
        "background:rgba(238,244,240,0.97)", "backdrop-filter:blur(8px)",
        "display:flex", "flex-direction:column", "align-items:center", "justify-content:center",
        "text-align:center", "padding:24px", "color:#2F4B40",
        "font-family:'Segoe UI',sans-serif"
      ].join(";");
      overlay.innerHTML = `
        <div style="background:#FFF; border:2px solid #C3D8CE; border-radius:20px; padding:32px; max-width:440px; box-shadow:0 12px 32px rgba(47,75,64,0.14);">
          <div style="font-size:44px; margin-bottom:10px;">🔒</div>
          <h2 style="font-size:22px; font-weight:800; margin-bottom:8px;">Quiz Focus Lock Active</h2>
          <p style="font-size:14px; color:#5E7B6F; line-height:1.5; margin-bottom:20px;">
            You are currently taking a Topic Recall Quiz. Finish and submit your quiz to unlock videos and browsing!
          </p>
          <button id="aethraReturnQuizBtn" style="background:linear-gradient(135deg,#6E9887,#2F4B40); color:#FFF; border:none; border-radius:10px; padding:12px 22px; font-size:14px; font-weight:700; cursor:pointer;">
            ↩ Return to Quiz
          </button>
        </div>
      `;
      document.body.appendChild(overlay);
      document.getElementById("aethraReturnQuizBtn").addEventListener("click", () => {
        safeSendMessage({ action: "FOCUS_QUIZ_TAB" });
      });
    }
  }

  function applyPippoVisibility(enabled) {
    pippoEnabled = enabled;
    pippoDiv.style.display = enabled ? "flex" : "none";
    if (!enabled) {
      isPageIrrelevant = false;
      timeOnBadPage = 0;
    }
  }

  function applyReadingStyles(s) {
    let style = document.getElementById("reading-customiser-style");
    if (!s || s.enabled === false) {
      if (style) style.remove();
      return;
    }
    if (!style) {
      style = document.createElement("style");
      style.id = "reading-customiser-style";
      (document.head || document.documentElement).appendChild(style);
    }
    style.textContent = `
      html, body {
        background: ${s.bgColor} !important;
        background-color: ${s.bgColor} !important;
      }
      body *:not(#pippo-wrapper):not(#pippo-wrapper *):not(#aethra-quiz-lock-overlay):not(#aethra-quiz-lock-overlay *) {
        background-color: transparent !important;
        color: ${s.textColor} !important;
      }
      p:not(#pippo-wrapper *):not(#aethra-quiz-lock-overlay *),
      li:not(#pippo-wrapper *):not(#aethra-quiz-lock-overlay *),
      td:not(#pippo-wrapper *):not(#aethra-quiz-lock-overlay *),
      blockquote:not(#pippo-wrapper *):not(#aethra-quiz-lock-overlay *),
      span:not(#pippo-wrapper *):not(#aethra-quiz-lock-overlay *),
      a:not(#pippo-wrapper *):not(#aethra-quiz-lock-overlay *),
      div:not(#pippo-wrapper):not(#pippo-wrapper *):not(#aethra-quiz-lock-overlay):not(#aethra-quiz-lock-overlay *),
      h1:not(#pippo-wrapper *), h2:not(#pippo-wrapper *),
      h3:not(#pippo-wrapper *), h4:not(#pippo-wrapper *) {
        font-size: ${s.fontSize}px !important;
        line-height: ${s.lineHeight} !important;
        letter-spacing: ${s.letterSpacing}px !important;
      }
    `;
  }

  if (chrome.storage?.local) {
    chrome.storage.local.get(
      ["warningTime", "rageTime", "strikeTime", "mercifulMode", "aethra_pippo_enabled", "settings", "aethra_quiz_lock_tab_id"],
      (res) => {
        if (res.warningTime) config.warningTime = res.warningTime;
        if (res.rageTime) config.rageTime = res.rageTime;
        if (res.strikeTime) config.strikeTime = res.strikeTime;
        if (res.mercifulMode !== undefined) config.mercifulMode = res.mercifulMode;
        if (typeof res.aethra_pippo_enabled === "boolean") applyPippoVisibility(res.aethra_pippo_enabled);
        if (res.settings) applyReadingStyles(res.settings);
        if (res.aethra_quiz_lock_tab_id) applyQuizLockOverlay(res.aethra_quiz_lock_tab_id);
      }
    );

    chrome.storage.onChanged.addListener((changes) => {
      if (changes.warningTime) config.warningTime = changes.warningTime.newValue;
      if (changes.rageTime) config.rageTime = changes.rageTime.newValue;
      if (changes.strikeTime) config.strikeTime = changes.strikeTime.newValue;
      if (changes.mercifulMode !== undefined) config.mercifulMode = changes.mercifulMode.newValue;
      if (changes.aethra_pippo_enabled !== undefined) applyPippoVisibility(changes.aethra_pippo_enabled.newValue);
      if (changes.settings) applyReadingStyles(changes.settings.newValue);
      if (changes.aethra_quiz_lock_tab_id !== undefined) {
        applyQuizLockOverlay(changes.aethra_quiz_lock_tab_id.newValue);
      }
    });
  }

  function speak(text, borderColor) {
    dialogue.textContent = text;
    if (borderColor) dialogue.style.borderColor = borderColor;
  }

  function safeSendMessage(payload) {
    if (chrome.runtime?.id) chrome.runtime.sendMessage(payload).catch(() => {});
  }

  avatar.addEventListener("click", () => {
    avatar.classList.add("pippo-squish");
    setTimeout(() => avatar.classList.remove("pippo-squish"), 300);
    if (currentState === "enraged") {
      speak("DON'T TOUCH ME! GET BACK TO WORK! 💢", "#EF4444");
    } else {
      const petQuotes = [
        "Hey! Don't squish me like a pancake! >_<",
        "Fine... just one head pat.",
        "Hmph! That won't distract me from watching you!"
      ];
      speak(petQuotes[Math.floor(Math.random() * petQuotes.length)]);
    }
  });

  function getPageSnippet() {
    const h1 = document.querySelector("h1")?.innerText || "";
    const meta = document.querySelector('meta[name="description"]')?.content || "";
    const body = (document.body?.innerText || "").replace(/\s+/g, " ").slice(0, 450);
    return `${h1} ${meta} ${body}`.trim();
  }

  function cleanYouTubeLines(rawText) {
    return rawText
      .split(/\n+/)
      .filter((line) => {
        const l = line.toLowerCase();
        return !/(http|www\.|subscribe|sponsor|promo|coupon|use code|download|app |instagram|twitter|discord|telegram|patreon|merch|@)/.test(l);
      })
      .join(" ");
  }

  function getStudyText() {
    if (window.location.hostname.includes("youtube.com")) {
      const ytTitle = document.querySelector("h1.ytd-watch-metadata, #title h1")?.innerText || document.title;
      const ytDesc = document.querySelector("#attributed-snippet-text, #description-inline-expander, #snippet")?.innerText || "";
      const ytTranscript = Array.from(document.querySelectorAll("ytd-transcript-segment-renderer .segment-text"))
        .slice(0, 80)
        .map((el) => el.innerText.trim())
        .join(" ");
      let embeddedDesc = "";
      try {
        const match = document.documentElement.innerHTML.match(/"shortDescription":"((?:[^"\\]|\\.)*)"/);
        if (match && match[1]) embeddedDesc = JSON.parse(`"${match[1]}"`);
      } catch (e) {}
      const cleanDesc = cleanYouTubeLines(`${ytDesc}\n${embeddedDesc}`);
      return `${ytTitle}. ${cleanDesc} ${ytTranscript}`.replace(/\s+/g, " ").trim().slice(0, 6000);
    }

    const root = document.querySelector("article, main, #mw-content-text, .post-content, body") || document.body;
    const paragraphs = Array.from(root.querySelectorAll("p, li"))
      .map((el) => el.innerText.trim())
      .filter((t) => t.length > 35)
      .slice(0, 45)
      .join(" ");
    return paragraphs.replace(/\s+/g, " ").trim().slice(0, 6000);
  }

  if (chrome.runtime?.onMessage) {
    chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
      if (msg.type === "APPLY_STYLES") {
        applyReadingStyles(msg.settings);
        return;
      }

      if (msg.action === "EXTRACT_STUDY_TEXT") {
        sendResponse({
          title: document.title,
          url: window.location.href,
          text: getStudyText() || getPageSnippet()
        });
        return true;
      }

      if (!pippoEnabled) return;

      if (msg.action === "PAGE_IRRELEVANT") {
        activeTopic = msg.topic || "your topic";
        if (!isPageIrrelevant) {
          isPageIrrelevant = true;
          timeOnBadPage = 0;
          strikeFired = false;
          speak(`Hmm... is this ${activeTopic}? I'm timing you! 👀`, "#F59E0B");
        }
      } else if (msg.action === "PAGE_RELEVANT") {
        isPageIrrelevant = false;
        timeOnBadPage = 0;
        strikeFired = false;
        currentState = "normal";
        avatar.className = "pippo-normal";
        torso.setAttribute("fill", "#FDE047");
        vein.style.display = "none";
        speak(msg.msg || `Great job focusing on ${msg.topic || "your work"}! ✨`, "#10B981");
      } else if (msg.action === "SCROLL_STATE" && !isPageIrrelevant) {
        if (msg.state === "Distracted") {
          currentState = "warning";
          avatar.className = "pippo-warn";
          speak("Hey! Erratic scrolling detected! Slow down and read! 🤨", "#F59E0B");
        } else if (msg.state === "Skimming") {
          currentState = "warning";
          avatar.className = "pippo-warn";
          speak("Whoa, you're skimming super fast! Actually read it! 👀", "#F59E0B");
        } else if (msg.state === "Focused") {
          currentState = "normal";
          avatar.className = "pippo-normal";
          torso.setAttribute("fill", "#FDE047");
          vein.style.display = "none";
          speak("Nice reading pace! Keep focusing! ✨", "#10B981");
        }
      }
    });
  }

  function notifyPageReady() {
    safeSendMessage({
      action: "PAGE_READY",
      url: window.location.href,
      title: document.title,
      snippet: getPageSnippet(),
      studyText: getStudyText()
    });
  }

  notifyPageReady();

  let lastUrl = window.location.href;
  setInterval(() => {
    if (window.location.href !== lastUrl) {
      lastUrl = window.location.href;
      setTimeout(notifyPageReady, 1800);
    }
  }, 1500);

  setInterval(() => {
    if (!pippoEnabled || !isPageIrrelevant || strikeFired) return;
    timeOnBadPage++;

    if (timeOnBadPage === config.warningTime) {
      currentState = "warning";
      avatar.className = "pippo-warn";
      torso.setAttribute("fill", "#FDE047");
      speak(`What is this tab? Shouldn't you be studying ${activeTopic}? 🤨`, "#F59E0B");
    } else if (timeOnBadPage === config.rageTime) {
      currentState = "enraged";
      avatar.className = "pippo-rage";
      torso.setAttribute("fill", "#EF4444");
      vein.style.display = "block";
      speak("THAT'S IT! I WARNED YOU! 💢", "#EF4444");
    } else if (timeOnBadPage >= config.strikeTime) {
      strikeFired = true;
      if (config.mercifulMode) {
        speak("I would close this tab, but Merciful Mode is ON! Close it yourself! 😤", "#EF4444");
      } else {
        speak("STRIKE! CLOSING TAB! 💥", "#EF4444");
        avatar.className = "pippo-strike";
        setTimeout(() => safeSendMessage({ action: "CLOSE_ACTIVE_TAB" }), 700);
      }
    }
  }, 1000);

  let idleTimer;
  function resetIdle() {
    clearTimeout(idleTimer);
    if (pippoDiv.classList.contains("pippo-lurker")) {
      pippoDiv.classList.remove("pippo-lurker");
      speak("Oh! You're back! Don't leave me alone! 👀");
    }
    idleTimer = setTimeout(() => {
      if (!pippoEnabled) return;
      pippoDiv.classList.add("pippo-lurker");
      speak("Hellooo? Are you still here? 👀");
    }, 120000);
  }
  window.addEventListener("mousemove", resetIdle);
  window.addEventListener("keydown", resetIdle);
  resetIdle();

  let speeds = [], pauses = 0, longestPause = 0, dirChanges = 0, maxPercent = 0;
  let lastY = window.scrollY, lastTime = Date.now(), lastDir = null, startTime = Date.now();

  window.addEventListener("scroll", () => {
    const now = Date.now();
    const deltaY = window.scrollY - lastY;
    const deltaTime = (now - lastTime) / 1000;

    if (deltaTime > 0) {
      speeds.push(Math.abs(deltaY) / deltaTime);
      const dir = deltaY > 0 ? "down" : "up";
      if (lastDir && dir !== lastDir) dirChanges++;
      lastDir = dir;

      const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
      if (maxScroll > 0) {
        const pct = Math.min(100, Math.round((window.scrollY / maxScroll) * 100));
        if (pct > maxPercent) maxPercent = pct;
      }
    }

    if (deltaTime > 1.5) {
      pauses++;
      if (deltaTime > longestPause) longestPause = deltaTime;
    }

    lastY = window.scrollY;
    lastTime = now;
  }, { passive: true });

  setInterval(() => {
    const avg = speeds.length > 0 ? speeds.reduce((a, b) => a + b, 0) / speeds.length : 0;
    safeSendMessage({
      action: "SCROLL_TELEMETRY",
      avg_speed: Math.round(avg),
      pauses,
      longest_pause: Math.round(longestPause * 10) / 10,
      direction_changes: dirChanges,
      percent_scrolled: maxPercent,
      time_on_page: Math.round((Date.now() - startTime) / 1000)
    });
    speeds = []; pauses = 0; longestPause = 0; dirChanges = 0; startTime = Date.now();
  }, 20000);
})();