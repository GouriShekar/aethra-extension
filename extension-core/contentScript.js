// AETHRA Content Script: Scroll Telemetry + Pippo + Reading Customiser + Quiz Lock + Rich Extractor
(function () {
  if (!document.body || document.getElementById("pippo-wrapper")) return;

  const STYLE_ID = "reading-customiser-style";
  const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

  let pippoEnabled = true;
  let isSessionActive = false;
  let hasReceivedVerdict = false;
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
  let scrollWarned = false;
  let lastErraticAt = 0;
  let recentDirChanges = 0;
  let lastCalmResetAt = 0;
  const lastPicked = new Map();

  const DIALOGUES = {
    idle: [
      "Chilling! Start a focus session when you're ready. 🐥",
      "Just hanging out! Click AETHRA whenever it's study time. ☕",
      "Resting my wings! Open AETHRA to start a session. ✨",
      "No timer running yet — enjoy your break or start studying! 🌿",
      "Ready when you are! Pick a topic in AETHRA to begin. 📚"
    ],
    relevant: [
      "Right on track with {topic}! Keep it up! ✨",
      "Ooh, {topic} material — great choice! 📚",
      "Locked in on {topic}! You're doing awesome. 🎯",
      "Nice! Staying focused on {topic} pays off! 🌟",
      "Good rhythm! {topic} is coming together nicely. 🐥",
      "Brain power activated for {topic}! 💡",
      "Love the focus on {topic}! Keep going! 💚"
    ],
    irrelevantStart: [
      "Hmm... is this {topic}? I'm timing you! 👀",
      "Wait a second — does this help with {topic}? 🤨",
      "Careful! You're drifting away from {topic}... ⏳",
      "Hey! This doesn't look like {topic} to me! 👀"
    ],
    warning: [
      "What is this tab? Shouldn't you be studying {topic}? 🤨",
      "Tick-tock! {topic} is waiting for you! ⏰",
      "Hello?! Back to {topic} before I get grumpy! 😠"
    ],
    rage: [
      "THAT'S IT! I WARNED YOU! 💢",
      "NO MORE DISTRACTIONS! BACK TO WORK! 🔥",
      "MY FEATHERS ARE BOILING! CLOSE THIS TAB! 💢"
    ],
    distractedScroll: [
      "Whoa, erratic scrolling! Slow down and actually read! 🤨",
      "Jumping up and down won't help it stick — steady pace! 📜",
      "Easy on the scroll wheel! Take a breath and read calmly. 🐥",
      "Looks like restless scrolling! Let's slow down a bit. 👀"
    ],
    skimmingScroll: [
      "Super fast skimming detected! Slow down and absorb it! 👀",
      "Zooming past the lines! Try reading a little slower. ✨",
      "Speed-running this page? Slow down so your brain catches it! 📖",
      "Hold on, speedy! Read carefully — there might be a quiz! 📝"
    ],
    focusedScroll: [
      "Nice reading pace! Keep focusing! ✨",
      "Steady and focused — love to see it! 📖",
      "Great reading rhythm! You're in the zone. 🎯",
      "Smooth reading! Your focus looks solid. 💚",
      "Awesome pace — soaking up every concept! 🌟"
    ],
    recovered: [
      "Much better! Love that calm reading pace! ✨",
      "Back in the groove! Nice recovery! 💚",
      "Smooth reading again — keep it going! 📖",
      "Whew, that's better! Right back on track! 🐥"
    ],
    petNormal: [
      "Hey! Don't squish me like a pancake! >_<",
      "Fine... just one head pat. 🐥",
      "Hehe, that tickles! Now back to reading!",
      "Hmph! Squishing me won't pause the timer! ✨"
    ],
    petRage: [
      "DON'T TOUCH ME! GET BACK TO WORK! 💢",
      "NO HEAD PATS UNTIL YOU LEAVE THIS TAB! 🔥"
    ]
  };

  function pickLine(list, vars = {}) {
    if (!list || list.length === 0) return "";
    const key = list[0];
    let idx = Math.floor(Math.random() * list.length);
    if (list.length > 1 && lastPicked.get(key) === idx) {
      idx = (idx + 1) % list.length;
    }
    lastPicked.set(key, idx);
    let line = list[idx];
    Object.keys(vars).forEach((k) => {
      line = line.replaceAll(`{${k}}`, vars[k]);
    });
    return line;
  }

  // 1. INJECT PIPPO
  const pippoDiv = document.createElement("div");
  pippoDiv.id = "pippo-wrapper";
  pippoDiv.innerHTML = `
    <div id="pippo-dialogue">${pickLine(DIALOGUES.idle)}</div>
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

  function speak(text, borderColor) {
    dialogue.textContent = text;
    if (borderColor) dialogue.style.borderColor = borderColor;
  }

  function resetPippoCalm(message, borderColor = "#10B981") {
    isPageIrrelevant = false;
    timeOnBadPage = 0;
    strikeFired = false;
    scrollWarned = false;
    currentState = "normal";
    avatar.className = "pippo-normal";
    torso.setAttribute("fill", "#FDE047");
    vein.style.display = "none";
    if (message) speak(message, borderColor);
  }

  // 2. QUIZ LOCK OVERLAY
  function applyQuizLockOverlay(lockedTabId) {
    let overlay = document.getElementById("aethra-quiz-lock-overlay");
    if (!lockedTabId) {
      if (overlay) overlay.remove();
      return;
    }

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
    if (!enabled) resetPippoCalm();
  }

  // 3. READING CUSTOMISER (proportional headings + full site wrapper support + theme preservation)
  function clampNumber(value, min, max, fallback) {
    const num = Number(value);
    if (!Number.isFinite(num)) return fallback;
    return Math.min(max, Math.max(min, num));
  }

  function safeColor(value, fallback) {
    return typeof value === "string" && HEX_COLOR_RE.test(value) ? value : fallback;
  }

  function removeStyles() {
    const existing = document.getElementById(STYLE_ID);
    if (existing) existing.remove();
  }

  function buildCss(raw) {
    const fontSize = clampNumber(raw.fontSize, 12, 32, 16);
    const lineHeight = clampNumber(raw.lineHeight, 1, 2.5, 1.5);
    const letterSpacing = clampNumber(raw.letterSpacing, 0, 5, 0);
    const overrideColors = raw.overrideColors === true || raw.applyColors === true;

    const h1Size = Math.round(fontSize * 1.75);
    const h2Size = Math.round(fontSize * 1.45);
    const h3Size = Math.round(fontSize * 1.25);
    const h4Size = Math.round(fontSize * 1.1);
    const ex = ":not(#pippo-wrapper):not(#pippo-wrapper *):not(#aethra-quiz-lock-overlay):not(#aethra-quiz-lock-overlay *)";

    const rules = [
      `p${ex}, li${ex}, td${ex}, th${ex}, dd${ex}, dt${ex}, blockquote${ex}, span${ex}, a${ex}, article${ex}, main p${ex}, div${ex} {
        font-size: ${fontSize}px !important;
        line-height: ${lineHeight} !important;
        letter-spacing: ${letterSpacing}px !important;
      }`,
      `h1${ex} { font-size: ${h1Size}px !important; line-height: ${Math.max(1.15, lineHeight - 0.25).toFixed(2)} !important; letter-spacing: ${letterSpacing}px !important; }`,
      `h2${ex} { font-size: ${h2Size}px !important; line-height: ${Math.max(1.2, lineHeight - 0.2).toFixed(2)} !important; letter-spacing: ${letterSpacing}px !important; }`,
      `h3${ex} { font-size: ${h3Size}px !important; line-height: ${Math.max(1.25, lineHeight - 0.15).toFixed(2)} !important; letter-spacing: ${letterSpacing}px !important; }`,
      `h4${ex} { font-size: ${h4Size}px !important; line-height: ${Math.max(1.25, lineHeight - 0.1).toFixed(2)} !important; letter-spacing: ${letterSpacing}px !important; }`
    ];

    if (overrideColors) {
      const bgColor = safeColor(raw.bgColor, "#ffffff");
      const textColor = safeColor(raw.textColor, "#1a1a1a");

      rules.push(
        `html, body {
          background: ${bgColor} !important;
          background-color: ${bgColor} !important;
          color: ${textColor} !important;
        }`,
        `body *${ex}:not(img):not(video):not(canvas):not(svg):not(svg *):not(button):not(input):not(select) {
          background-color: transparent !important;
          background-image: none !important;
          color: ${textColor} !important;
        }`,
        `a${ex} {
          color: ${textColor} !important;
          text-decoration-color: currentColor !important;
        }`
      );
    }

    return rules.join("\n");
  }

  function applyReadingStyles(settings) {
    if (!settings || settings.enabled !== true) {
      removeStyles();
      return;
    }

    let style = document.getElementById(STYLE_ID);
    if (!style) {
      style = document.createElement("style");
      style.id = STYLE_ID;
      (document.head || document.documentElement).appendChild(style);
    }

    style.textContent = buildCss(settings);
  }

  function syncSessionState(session) {
    const wasActive = isSessionActive;
    isSessionActive = Boolean(session && session.status === "active");
    if (session?.topic) activeTopic = session.topic;

    if (!isSessionActive) {
      hasReceivedVerdict = false;
      resetPippoCalm(
        wasActive ? "Session complete! Great work. 🌟" : pickLine(DIALOGUES.idle),
        wasActive ? "#10B981" : "#87A99C"
      );
    } else if (!wasActive && !hasReceivedVerdict) {
      speak(`Checking this page for ${activeTopic}... 🔍`, "#87A99C");
    }
  }

  if (chrome.storage?.local) {
    chrome.storage.local.get(
      ["warningTime", "rageTime", "strikeTime", "mercifulMode", "aethra_pippo_enabled", "settings", "aethra_quiz_lock_tab_id", "focusSession"],
      (res) => {
        if (res.warningTime) config.warningTime = res.warningTime;
        if (res.rageTime) config.rageTime = res.rageTime;
        if (res.strikeTime) config.strikeTime = res.strikeTime;
        if (res.mercifulMode !== undefined) config.mercifulMode = res.mercifulMode;
        if (typeof res.aethra_pippo_enabled === "boolean") applyPippoVisibility(res.aethra_pippo_enabled);
        applyReadingStyles(res.settings);
        if (res.aethra_quiz_lock_tab_id) applyQuizLockOverlay(res.aethra_quiz_lock_tab_id);
        syncSessionState(res.focusSession);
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
      if (changes.focusSession) {
        syncSessionState(changes.focusSession.newValue);
      }
    });
  }

  function safeSendMessage(payload) {
    if (chrome.runtime?.id) chrome.runtime.sendMessage(payload).catch(() => {});
  }

  avatar.addEventListener("click", () => {
    avatar.classList.add("pippo-squish");
    setTimeout(() => avatar.classList.remove("pippo-squish"), 300);
    if (currentState === "enraged") {
      speak(pickLine(DIALOGUES.petRage), "#EF4444");
    } else if (!isSessionActive) {
      speak(pickLine(DIALOGUES.idle), "#87A99C");
    } else {
      speak(pickLine(DIALOGUES.petNormal));
    }
  });

  function getPageSnippet() {
    const h1 = document.querySelector("h1")?.innerText || "";
    const meta = document.querySelector('meta[name="description"]')?.content || "";
    const body = (document.body?.innerText || "").replace(/\s+/g, " ").slice(0, 450);
    return `${h1} ${meta} ${body}`.trim();
  }

  function getStudyText() {
    if (window.location.hostname.includes("youtube.com")) {
      if (window.location.pathname !== "/watch") return "";
      const ytTitle = document.querySelector("h1.ytd-watch-metadata, #title h1")?.innerText || document.title;
      const ytTranscript = Array.from(document.querySelectorAll("ytd-transcript-segment-renderer .segment-text"))
        .slice(0, 80)
        .map((el) => el.innerText.trim())
        .join(" ");
      return `${ytTitle}. ${ytTranscript}`.replace(/\s+/g, " ").trim().slice(0, 6000);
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
        sendResponse({ ok: true });
        return false;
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
        isSessionActive = true;
        hasReceivedVerdict = true;
        activeTopic = msg.topic || "your topic";
        if (!isPageIrrelevant) {
          isPageIrrelevant = true;
          scrollWarned = false;
          timeOnBadPage = 0;
          strikeFired = false;
          speak(pickLine(DIALOGUES.irrelevantStart, { topic: activeTopic }), "#F59E0B");
        }
      } else if (msg.action === "PAGE_RELEVANT") {
        isSessionActive = true;
        hasReceivedVerdict = true;
        activeTopic = msg.topic || activeTopic;
        const cleanMsg = msg.msg && msg.msg.includes("Session complete")
          ? "Session complete! Great work. 🌟"
          : msg.msg;
        resetPippoCalm(
          cleanMsg || pickLine(DIALOGUES.relevant, { topic: activeTopic }),
          "#10B981"
        );
      } else if (msg.action === "SCROLL_STATE" && isSessionActive && !isPageIrrelevant) {
        if (msg.state === "Distracted") {
          scrollWarned = true;
          lastErraticAt = Date.now();
          currentState = "warning";
          avatar.className = "pippo-warn";
          speak(pickLine(DIALOGUES.distractedScroll), "#F59E0B");
        } else if (msg.state === "Skimming") {
          scrollWarned = true;
          lastErraticAt = Date.now();
          currentState = "warning";
          avatar.className = "pippo-warn";
          speak(pickLine(DIALOGUES.skimmingScroll), "#F59E0B");
        } else if (msg.state === "Focused") {
          const wasWarned = scrollWarned;
          resetPippoCalm(
            pickLine(wasWarned ? DIALOGUES.recovered : DIALOGUES.focusedScroll, { topic: activeTopic }),
            "#10B981"
          );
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

  let pageStartTime = Date.now();
  let lastUrl = window.location.href;
  setInterval(() => {
    if (window.location.href !== lastUrl) {
      lastUrl = window.location.href;
      hasReceivedVerdict = false;
      pageStartTime = Date.now();
      maxPercent = 0;
      setTimeout(notifyPageReady, 700);
    }
  }, 800);

  // 1-second timer: handles distraction escalation AND fast 4s calm recovery
  setInterval(() => {
    if (!pippoEnabled || !isSessionActive) return;

    if (!isPageIrrelevant && scrollWarned && Date.now() - lastErraticAt >= 4000) {
      resetPippoCalm(pickLine(DIALOGUES.recovered, { topic: activeTopic }), "#10B981");
      return;
    }

    if (!isPageIrrelevant || strikeFired) return;
    timeOnBadPage++;

    if (timeOnBadPage === config.warningTime) {
      currentState = "warning";
      avatar.className = "pippo-warn";
      torso.setAttribute("fill", "#FDE047");
      speak(pickLine(DIALOGUES.warning, { topic: activeTopic }), "#F59E0B");
    } else if (timeOnBadPage === config.rageTime) {
      currentState = "enraged";
      avatar.className = "pippo-rage";
      torso.setAttribute("fill", "#EF4444");
      vein.style.display = "block";
      speak(pickLine(DIALOGUES.rage, { topic: activeTopic }), "#EF4444");
    } else if (timeOnBadPage >= config.strikeTime) {
      strikeFired = true;
      if (config.mercifulMode) {
        speak("Merciful Mode is ON — please close this distracting tab yourself! 😤", "#EF4444");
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
      speak(isSessionActive ? "Oh! You're back! Let's keep going! 👀" : pickLine(DIALOGUES.idle));
    }
    idleTimer = setTimeout(() => {
      if (!pippoEnabled || !isSessionActive) return;
      pippoDiv.classList.add("pippo-lurker");
      speak("Hellooo? Are you still here? 👀");
    }, 120000);
  }
  window.addEventListener("mousemove", resetIdle);
  window.addEventListener("keydown", resetIdle);
  resetIdle();

  // Instant Scroll Telemetry Tracker (flushes 800ms after scroll or every 2.5s while visible)
  let speeds = [], pauses = 0, longestPause = 0, dirChanges = 0, maxPercent = 0;
  let lastY = window.scrollY, lastTime = Date.now(), lastDir = null;
  let lastTelemetrySentAt = 0;
  let scrollFlushTimer = null;

  function sendScrollTelemetryNow() {
    if (!isSessionActive || document.hidden) {
      speeds = []; pauses = 0; longestPause = 0; dirChanges = 0;
      return;
    }
    if (speeds.length < 1) return;

    const now = Date.now();
    if (now - lastTelemetrySentAt < 2000) return;

    const avg = speeds.reduce((a, b) => a + b, 0) / speeds.length;
    if (Math.round(avg) === 0 && pauses === 0 && dirChanges === 0) {
      speeds = [];
      return;
    }

    lastTelemetrySentAt = now;
    safeSendMessage({
      action: "SCROLL_TELEMETRY",
      avg_speed: Math.round(avg),
      pauses,
      longest_pause: Math.round(longestPause * 10) / 10,
      direction_changes: dirChanges,
      percent_scrolled: maxPercent,
      time_on_page: Math.max(8, Math.round((now - pageStartTime) / 1000))
    });
    speeds = []; pauses = 0; longestPause = 0; dirChanges = 0;
  }

  window.addEventListener("scroll", () => {
    if (document.hidden || !isSessionActive) return;
    const now = Date.now();
    const deltaY = window.scrollY - lastY;
    const deltaTime = (now - lastTime) / 1000;

    if (deltaTime > 0 && Math.abs(deltaY) > 0) {
      const instSpeed = Math.abs(deltaY) / deltaTime;
      speeds.push(instSpeed);

      if (instSpeed > 550) {
        lastErraticAt = now;
      }

      const dir = deltaY > 0 ? "down" : "up";
      if (lastDir && dir !== lastDir) {
        dirChanges++;
        recentDirChanges++;
        if (recentDirChanges >= 2) lastErraticAt = now;
      }
      if (now - lastCalmResetAt > 3000) {
        recentDirChanges = 0;
        lastCalmResetAt = now;
      }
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

    clearTimeout(scrollFlushTimer);
    scrollFlushTimer = setTimeout(sendScrollTelemetryNow, 800);
  }, { passive: true });

  setInterval(sendScrollTelemetryNow, 2500);
})();