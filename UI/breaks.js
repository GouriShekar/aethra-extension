/* ==========================================================================
   AETHRA Cognitive Breaks - 6 Attention Reset Games Engine (Manifest V3 CSP Safe)
   Kept: 1. Stroop Challenge, 2. Memory Match
   Added: 3. Spot the Difference, 4. Sequence Recall, 5. Number Hunt, 6. Shape Builder
   Plus: Back to Previous Tab / Active Task Navigation
   ========================================================================== */
(() => {
  const $ = id => document.getElementById(id);
  const rnd = (a, b) => Math.random() * (b - a) + a;
  const ri = (a, b) => Math.floor(rnd(a, b + 1));
  const pick = a => a[ri(0, a.length - 1)];
  const shuffle = a => {
    for (let i = a.length - 1; i > 0; i--) {
      const j = ri(0, i);
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const notice = (id, ms) => {
    const n = $(id);
    if (!n) return;
    n.style.display = 'block';
    setTimeout(() => { n.style.display = 'none'; }, ms);
  };

  /* ---------- Web Audio Feedback (100% offline & CSP safe) ---------- */
  let actx = null;
  function tone(freq, dur = 0.12, type = 'sine', vol = 0.1) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!actx) actx = new AC();
      if (actx.state === 'suspended') actx.resume();
      const now = actx.currentTime;
      const osc = actx.createOscillator();
      const gain = actx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(vol, now);
      gain.gain.linearRampToValueAtTime(0.001, now + dur);
      osc.connect(gain);
      gain.connect(actx.destination);
      osc.start(now);
      osc.stop(now + dur);
    } catch (e) {}
  }

  function winChime() {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      setTimeout(() => tone(f, 0.14, 'triangle', 0.11), i * 85);
    });
  }

  /* ---------- Navigation ---------- */
  const timers = {};
  let cur = 0;

  const GAMES = {
    1: { panel: 'game1', title: '🎨 Stroop Challenge', init: () => sInit() },
    2: { panel: 'game2', title: '🃏 Memory Match', init: () => memRestart() },
    3: { panel: 'game3', title: '🔍 Spot the Difference', init: () => spotRestartAll() },
    4: { panel: 'game4', title: '💡 Sequence Recall', init: () => qInit() },
    5: { panel: 'game5', title: '🔢 Number Hunt', init: () => huntRestartAll() },
    6: { panel: 'game6', title: '🧩 Shape Builder', init: () => shapeRestartAll() }
  };

  const launchers = {
    launchStroop: 1,
    launchMemory: 2,
    launchSpot: 3,
    launchSeq: 4,
    launchHunt: 5,
    launchShape: 6
  };

  function stopAll() {
    Object.values(timers).forEach(clearTimeout);
    clearInterval(H.clock);
    Q.run++;
  }

  function openGame(n) {
    stopAll();
    cur = n;
    $('homeView').classList.remove('active');
    $('gameView').classList.add('active');
    document.querySelectorAll('.game-panel').forEach(p => p.classList.remove('active'));
    $(GAMES[n].panel).classList.add('active');
    $('currentGameTitle').textContent = GAMES[n].title;
    GAMES[n].init();
  }

  Object.entries(launchers).forEach(([id, n]) => {
    const el = $(id);
    if (el) el.addEventListener('click', () => openGame(n));
  });

  $('backToHubBtn').addEventListener('click', () => {
    stopAll();
    cur = 0;
    $('gameView').classList.remove('active');
    $('homeView').classList.add('active');
  });

  /* ======================= 1. STROOP CHALLENGE ======================= */
  const SC = [
    ['Red', '#E0454F'], ['Blue', '#3D7BE0'], ['Green', '#2E9E5B'],
    ['Orange', '#F08A2C'], ['Purple', '#8E5BD0'], ['Yellow', '#D9A400']
  ];
  let S = { score: 0, round: 1, streak: 0 };

  function sUI() {
    $('sScore').textContent = S.score;
    $('sRound').textContent = Math.min(S.round, 15) + ' / 15';
    $('sStreak').textContent = S.streak + ' 🔥';
  }

  function sInit() {
    S = { score: 0, round: 1, streak: 0 };
    sNew();
  }

  function sNew() {
    sUI();
    if (S.round > 15) {
      $('sText').textContent = '🎉 Done!';
      $('sText').style.color = '#3F5E52';
      $('sButtons').innerHTML = `<div style="grid-column:1/-1;font-weight:700;padding-top:20px">Final score: ${S.score} / 150</div>`;
      winChime();
      return;
    }
    const word = pick(SC), ink = pick(SC.filter(c => c !== word));
    $('sText').textContent = word[0];
    $('sText').style.color = ink[1];
    const opts = shuffle([ink, ...shuffle(SC.filter(c => c !== ink)).slice(0, 3)]);
    $('sButtons').innerHTML = '';
    opts.forEach(o => {
      const b = document.createElement('button');
      b.className = 'color-choice';
      b.textContent = o[0];
      b.onclick = () => {
        if (o === ink) { S.score += 10; S.streak++; tone(660, 0.08); }
        else { S.streak = 0; tone(220, 0.1); }
        S.round++;
        sNew();
      };
      $('sButtons').appendChild(b);
    });
  }
  $('sRestartBtn').addEventListener('click', sInit);

  /* ======================= 2. MEMORY MATCH ======================= */
  const EMO = ['🐶', '🐱', '🐼', '🦊', '🐸', '🐵', '🦁', '🐯', '🐰', '🐨', '🐷', '🐮'];
  const LV = [6, 8, 10];
  let MM = { lvl: 0, first: null, lock: false, pairs: 0, turns: 0, total: 6 };

  function memRestart() {
    clearTimeout(timers.mem);
    MM.lvl = 0;
    memLoad();
  }

  function memLoad() {
    MM.total = LV[MM.lvl];
    MM.pairs = 0;
    MM.turns = 0;
    MM.first = null;
    MM.lock = false;
    const deck = shuffle([...EMO.slice(0, MM.total), ...EMO.slice(0, MM.total)]);
    const g = $('memGrid');
    g.innerHTML = '';
    g.style.gridTemplateColumns = `repeat(${MM.total === 10 ? 5 : 4}, 68px)`;
    deck.forEach(e => {
      const c = document.createElement('div');
      c.className = 'mem-card';
      c.dataset.e = e;
      c.onclick = () => memFlip(c);
      g.appendChild(c);
    });
    memUI('Find matching cards');
  }

  function memUI(s) {
    $('memLevel').textContent = (MM.lvl + 1) + ' / 3';
    $('memPairs').textContent = MM.pairs + ' / ' + MM.total;
    $('memTurns').textContent = MM.turns;
    $('memStatus').textContent = s;
  }

  function memFlip(c) {
    if (MM.lock || c.classList.contains('flipped') || c.classList.contains('matched')) return;
    c.classList.add('flipped');
    c.textContent = c.dataset.e;
    tone(480, 0.05);
    if (!MM.first) { MM.first = c; return; }
    MM.turns++;
    const a = MM.first;
    MM.first = null;
    if (a.dataset.e === c.dataset.e) {
      [a, c].forEach(x => { x.classList.remove('flipped'); x.classList.add('matched'); });
      MM.pairs++;
      tone(740, 0.12, 'triangle');
      memUI('Match! ✅');
      if (MM.pairs === MM.total) {
        winChime();
        if (MM.lvl < 2) {
          notice('memAutoNotice', 1500);
          timers.mem = setTimeout(() => { MM.lvl++; memLoad(); }, 1500);
        } else {
          memUI('🏆 All levels complete!');
          timers.mem = setTimeout(memRestart, 3000);
        }
      }
    } else {
      MM.lock = true;
      memUI('Not a match');
      timers.mem = setTimeout(() => {
        [a, c].forEach(x => { x.classList.remove('flipped'); x.textContent = ''; });
        MM.lock = false;
      }, 750);
    }
  }
  $('memRestartBtn').onclick = memRestart;

  /* ======================= 3. SPOT THE DIFFERENCE ======================= */
  const spotA = $('spotCanvasA'), spotB = $('spotCanvasB');
  const ctxA = spotA.getContext('2d'), ctxB = spotB.getContext('2d');

  const SPOT_LEVELS = [
    {
      title: '🏡 Sunny Garden (Easy)',
      diffs: [
        { x: 40, y: 38, r: 22 },
        { x: 185, y: 35, r: 24 },
        { x: 120, y: 158, r: 18 },
        { x: 52, y: 185, r: 18 }
      ],
      draw(c, mod) {
        c.fillStyle = '#D7EFFA'; c.fillRect(0, 0, 240, 155);
        c.fillStyle = '#A8D5A2'; c.fillRect(0, 155, 240, 55);
        c.fillStyle = '#FFD54F'; c.beginPath(); c.arc(40, 38, 18, 0, 7); c.fill();
        if (!mod) {
          c.strokeStyle = '#FFB300'; c.lineWidth = 3;
          [[40, 10, 40, 17], [40, 59, 40, 66], [12, 38, 19, 38], [61, 38, 68, 38]].forEach(([x1, y1, x2, y2]) => {
            c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
          });
        }
        c.fillStyle = '#FFFFFF';
        [[130, 38, 14], [146, 34, 16], [160, 40, 12]].forEach(([x, y, r]) => { c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); });
        if (!mod) {
          [[178, 36, 11], [192, 33, 13], [204, 38, 10]].forEach(([x, y, r]) => { c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); });
        }
        c.fillStyle = '#FFF3E0'; c.fillRect(85, 105, 70, 65);
        c.fillStyle = '#E07A5F'; c.beginPath(); c.moveTo(76, 105); c.lineTo(120, 66); c.lineTo(164, 105); c.closePath(); c.fill();
        c.fillStyle = mod ? '#4A7C59' : '#8D6E63'; c.fillRect(110, 132, 20, 38);
        c.fillStyle = '#FFD54F'; c.beginPath(); c.arc(mod ? 114 : 126, 152, 2.5, 0, 7); c.fill();
        c.fillStyle = '#90CAF9'; c.fillRect(92, 118, 14, 14); c.fillRect(134, 118, 14, 14);
        [[52, 185, mod ? '#AB47BC' : '#EF5350'], [190, 182, '#FFCA28'], [212, 190, '#42A5F5']].forEach(([fx, fy, col]) => {
          c.strokeStyle = '#2E7D32'; c.lineWidth = 2; c.beginPath(); c.moveTo(fx, fy); c.lineTo(fx, fy + 16); c.stroke();
          c.fillStyle = col; c.beginPath(); c.arc(fx, fy, 7, 0, 7); c.fill();
        });
      }
    },
    {
      title: '⛵ Ocean Sailboat (Medium)',
      diffs: [
        { x: 122, y: 42, r: 16 },
        { x: 136, y: 92, r: 20 },
        { x: 54, y: 44, r: 18 },
        { x: 188, y: 175, r: 18 },
        { x: 96, y: 145, r: 16 }
      ],
      draw(c, mod) {
        c.fillStyle = '#CBE7F5'; c.fillRect(0, 0, 240, 148);
        c.fillStyle = '#4FA3D1'; c.fillRect(0, 148, 240, 62);
        c.strokeStyle = '#CBE7F5'; c.lineWidth = 2;
        [30, 95, 160].forEach(wx => { c.beginPath(); c.arc(wx, 164, 12, 0, Math.PI); c.stroke(); });
        if (!mod) {
          c.strokeStyle = '#37474F'; c.lineWidth = 2;
          c.beginPath(); c.moveTo(42, 46); c.quadraticCurveTo(49, 38, 54, 46); c.quadraticCurveTo(60, 38, 66, 46); c.stroke();
        }
        c.fillStyle = '#795548'; c.beginPath(); c.moveTo(64, 134); c.lineTo(178, 134); c.lineTo(160, 158); c.lineTo(82, 158); c.closePath(); c.fill();
        c.fillStyle = '#FFF59D';
        [96, 122, 148].forEach((px, idx) => {
          if (mod && idx === 0) return;
          c.beginPath(); c.arc(px, 145, 5, 0, 7); c.fill();
        });
        c.fillStyle = '#4E342E'; c.fillRect(118, 42, 4, 92);
        c.fillStyle = '#FFFFFF'; c.beginPath(); c.moveTo(122, 48); c.lineTo(168, 124); c.lineTo(122, 124); c.closePath(); c.fill();
        c.fillStyle = mod ? '#F08A2C' : '#EF5350';
        c.fillRect(122, 88, 25, 8);
        c.fillStyle = '#EBF1ED'; c.beginPath(); c.moveTo(118, 54); c.lineTo(80, 120); c.lineTo(118, 120); c.closePath(); c.fill();
        c.fillStyle = mod ? '#2E9E5B' : '#EF5350';
        c.beginPath(); c.moveTo(122, 42); c.lineTo(142, 48); c.lineTo(122, 54); c.closePath(); c.fill();
        if (!mod) {
          c.fillStyle = '#FF9F4A'; c.beginPath(); c.ellipse(188, 176, 10, 6, -0.3, 0, 7); c.fill();
          c.beginPath(); c.moveTo(197, 174); c.lineTo(205, 169); c.lineTo(204, 180); c.closePath(); c.fill();
        }
      }
    },
    {
      title: '📚 Cozy Study Desk (Subtle)',
      diffs: [
        { x: 54, y: 76, r: 15 },
        { x: 185, y: 52, r: 18 },
        { x: 118, y: 144, r: 15 },
        { x: 175, y: 118, r: 15 },
        { x: 76, y: 112, r: 15 }
      ],
      draw(c, mod) {
        c.fillStyle = '#F5F7F4'; c.fillRect(0, 0, 240, 155);
        c.fillStyle = '#BC8A5F'; c.fillRect(0, 155, 240, 55);
        c.fillStyle = '#FFFFFF'; c.strokeStyle = '#3F5E52'; c.lineWidth = 3;
        c.beginPath(); c.arc(185, 52, 22, 0, 7); c.fill(); c.stroke();
        c.beginPath(); c.moveTo(185, 52); c.lineTo(185, 39); c.stroke();
        c.beginPath(); c.moveTo(185, 52); c.lineTo(mod ? 173 : 198, 52); c.stroke();
        c.fillStyle = '#3F5E52'; c.fillRect(36, 146, 36, 9);
        c.strokeStyle = '#3F5E52'; c.lineWidth = 4;
        c.beginPath(); c.moveTo(54, 146); c.lineTo(38, 100); c.lineTo(54, 68); c.stroke();
        c.fillStyle = '#87A99C'; c.beginPath(); c.moveTo(36, 74); c.lineTo(72, 74); c.lineTo(64, 52); c.lineTo(44, 52); c.closePath(); c.fill();
        c.fillStyle = mod ? '#FFD54F' : '#FFFFFF'; c.beginPath(); c.arc(54, 76, 5, 0, 7); c.fill();
        c.fillStyle = '#3F5E52'; c.fillRect(92, 130, 54, 24);
        c.fillStyle = '#FFFFFF'; c.fillRect(95, 132, 23, 19); c.fillRect(120, 132, 23, 19);
        if (!mod) { c.fillStyle = '#EF5350'; c.fillRect(117, 132, 3, 25); }
        c.fillStyle = '#87A99C'; c.fillRect(70, 128, 16, 27);
        c.fillStyle = '#FFCA28'; c.fillRect(74, 114, 5, 14);
        c.fillStyle = mod ? '#42A5F5' : '#EF5350'; c.fillRect(74, 110, 5, 4);
        c.fillStyle = '#E07A5F'; c.fillRect(164, 129, 22, 26);
        c.strokeStyle = '#E07A5F'; c.lineWidth = 3; c.beginPath(); c.arc(188, 142, 6, -1.5, 1.5); c.stroke();
        if (!mod) {
          c.strokeStyle = '#90A4AE'; c.lineWidth = 2;
          c.beginPath(); c.moveTo(175, 124); c.quadraticCurveTo(170, 118, 176, 112); c.stroke();
        }
      }
    },
    {
      title: '🦉 Starry Night Owl (Expert)',
      diffs: [
        { x: 46, y: 42, r: 15 },
        { x: 196, y: 34, r: 15 },
        { x: 120, y: 120, r: 15 },
        { x: 108, y: 90, r: 14 },
        { x: 204, y: 146, r: 16 },
        { x: 64, y: 185, r: 15 }
      ],
      draw(c, mod) {
        c.fillStyle = '#1E2D3B'; c.fillRect(0, 0, 240, 170);
        c.fillStyle = '#2B4236'; c.fillRect(0, 170, 240, 40);
        c.fillStyle = '#FFF59D'; c.beginPath(); c.arc(46, 42, 18, 0, 7); c.fill();
        if (!mod) { c.fillStyle = '#E6D88C'; c.beginPath(); c.arc(51, 39, 4, 0, 7); c.fill(); }
        c.fillStyle = '#FFFFFF';
        [[110, 28], [150, 48], [214, 60], [82, 55]].forEach(([sx, sy]) => {
          c.beginPath(); c.arc(sx, sy, 2.2, 0, 7); c.fill();
        });
        if (!mod) { c.beginPath(); c.arc(196, 34, 2.5, 0, 7); c.fill(); }
        c.strokeStyle = '#5D4037'; c.lineWidth = 7; c.lineCap = 'round';
        c.beginPath(); c.moveTo(20, 152); c.lineTo(222, 148); c.stroke();
        c.fillStyle = '#66BB6A';
        c.beginPath(); c.ellipse(185, 140, 9, 4, -0.4, 0, 7); c.fill();
        if (!mod) { c.beginPath(); c.ellipse(204, 146, 8, 4, 0.4, 0, 7); c.fill(); }
        c.fillStyle = '#8D6E63'; c.beginPath(); c.ellipse(120, 114, 24, 30, 0, 0, 7); c.fill();
        c.fillStyle = '#D7CCC8'; c.beginPath(); c.ellipse(120, 122, 14, 18, 0, 0, 7); c.fill();
        if (!mod) { c.fillStyle = '#8D6E63'; c.beginPath(); c.arc(120, 120, 2.5, 0, 7); c.fill(); }
        c.fillStyle = '#FFFFFF';
        c.beginPath(); c.arc(110, 92, 8, 0, 7); c.arc(130, 92, 8, 0, 7); c.fill();
        c.fillStyle = '#111';
        c.beginPath(); c.arc(110, 92, 4, 0, 7); c.arc(130, 92, 4, 0, 7); c.fill();
        c.fillStyle = '#FFFFFF';
        c.beginPath(); c.arc(mod ? 112 : 108, 90, 1.5, 0, 7); c.arc(128, 90, 1.5, 0, 7); c.fill();
        c.fillStyle = '#FF9800'; c.beginPath(); c.moveTo(116, 98); c.lineTo(124, 98); c.lineTo(120, 106); c.closePath(); c.fill();
        c.fillStyle = '#EFEBE9'; c.fillRect(61, 188, 6, 12);
        c.fillStyle = '#EF5350'; c.beginPath(); c.arc(64, 188, 10, Math.PI, 0); c.fill();
        if (!mod) { c.fillStyle = '#FFFFFF'; c.beginPath(); c.arc(64, 183, 2, 0, 7); c.fill(); }
      }
    }
  ];

  let SP = { lvl: 0, found: new Set(), miss: 0, done: false };

  function spotRestartAll() {
    clearTimeout(timers.spot);
    SP.lvl = 0;
    spotLoad();
  }

  function spotLoad() {
    clearTimeout(timers.spot);
    const L = SPOT_LEVELS[SP.lvl];
    SP.found = new Set();
    SP.miss = 0;
    SP.done = false;
    $('spotLevel').textContent = `${SP.lvl + 1} / ${SPOT_LEVELS.length}`;
    $('spotTitle').textContent = L.title;
    $('spotFound').textContent = `0 / ${L.diffs.length}`;
    $('spotMiss').textContent = '0';
    $('spotMsg').innerHTML = `Click the <b>${L.diffs.length}</b> differences on either picture!`;
    spotDraw();
  }

  function spotDraw() {
    const L = SPOT_LEVELS[SP.lvl];
    ctxA.clearRect(0, 0, 240, 210);
    ctxB.clearRect(0, 0, 240, 210);
    L.draw(ctxA, false);
    L.draw(ctxB, true);

    SP.found.forEach(idx => {
      const d = L.diffs[idx];
      [ctxA, ctxB].forEach(c => {
        c.strokeStyle = '#2E9E5B';
        c.lineWidth = 3;
        c.beginPath();
        c.arc(d.x, d.y, Math.max(14, d.r - 2), 0, 7);
        c.stroke();
      });
    });
  }

  function spotClick(cv, e) {
    if (SP.done) return;
    const rc = cv.getBoundingClientRect();
    const x = (e.clientX - rc.left) * 240 / rc.width;
    const y = (e.clientY - rc.top) * 210 / rc.height;
    const L = SPOT_LEVELS[SP.lvl];

    let hitIdx = -1;
    L.diffs.forEach((d, idx) => {
      if (!SP.found.has(idx) && Math.hypot(x - d.x, y - d.y) <= Math.max(20, d.r + 4)) {
        hitIdx = idx;
      }
    });

    if (hitIdx !== -1) {
      SP.found.add(hitIdx);
      tone(680, 0.1, 'triangle');
      $('spotFound').textContent = `${SP.found.size} / ${L.diffs.length}`;
      spotDraw();

      if (SP.found.size === L.diffs.length) {
        SP.done = true;
        winChime();
        $('spotMsg').innerHTML = `🎉 <b>Level ${SP.lvl + 1} Complete!</b>`;
        notice('spotAutoNotice', 1700);
        timers.spot = setTimeout(() => {
          SP.lvl = (SP.lvl + 1) % SPOT_LEVELS.length;
          spotLoad();
        }, 1800);
      } else {
        $('spotMsg').textContent = `Nice find! ${L.diffs.length - SP.found.size} left.`;
      }
    } else {
      SP.miss++;
      tone(200, 0.08);
      $('spotMiss').textContent = SP.miss;
      $('spotMsg').textContent = 'No difference there — look closely!';
    }
  }

  spotA.addEventListener('pointerdown', e => spotClick(spotA, e));
  spotB.addEventListener('pointerdown', e => spotClick(spotB, e));
  $('spotRestartBtn').onclick = () => spotLoad();
  $('spotNextBtn').onclick = () => {
    SP.lvl = (SP.lvl + 1) % SPOT_LEVELS.length;
    spotLoad();
  };

  /* ======================= 4. SEQUENCE RECALL ======================= */
  const PAD_NOTES = [261.63, 329.63, 392.00, 440.00, 523.25, 587.33];
  const Q = { seq: [], pos: 0, ok: false, score: 0, best: 0, run: 0 };
  const pads = [...document.querySelectorAll('#qGrid .recall-pad')];

  async function qFlash(i, ms) {
    if (!pads[i]) return;
    pads[i].classList.add('lit');
    tone(PAD_NOTES[i], ms / 1000, 'sine', 0.12);
    await sleep(ms);
    pads[i].classList.remove('lit');
    await sleep(150);
  }

  function qInit() {
    Q.run++;
    Q.seq = [];
    Q.score = 0;
    Q.ok = false;
    $('qScore').textContent = 0;
    $('qLen').textContent = 1;
    $('qBest').textContent = Q.best;
    $('qStatus').textContent = 'Click Start';
    $('qBtn').textContent = '▶ Start Sequence';
  }

  async function qNext() {
    const id = ++Q.run;
    Q.ok = false;
    Q.seq.push(ri(0, pads.length - 1));
    $('qLen').textContent = Q.seq.length;
    $('qStatus').textContent = 'Watch carefully...';
    await sleep(500);
    const speed = Math.max(250, 460 - Q.seq.length * 18);
    for (const i of Q.seq) {
      if (id !== Q.run) return;
      await qFlash(i, speed);
    }
    if (id !== Q.run) return;
    Q.ok = true;
    Q.pos = 0;
    $('qStatus').textContent = 'Your turn! Repeat.';
  }

  $('qBtn').onclick = () => {
    Q.seq = [];
    Q.score = 0;
    $('qScore').textContent = 0;
    $('qBtn').textContent = '🔄 Restart';
    qNext();
  };

  pads.forEach((pad, i) => pad.addEventListener('click', () => {
    if (!Q.ok) return;
    pad.classList.add('lit');
    tone(PAD_NOTES[i], 0.14, 'sine', 0.12);
    setTimeout(() => pad.classList.remove('lit'), 200);

    if (i === Q.seq[Q.pos]) {
      Q.pos++;
      if (Q.pos === Q.seq.length) {
        Q.ok = false;
        Q.score++;
        if (Q.score > Q.best) Q.best = Q.score;
        $('qScore').textContent = Q.score;
        $('qBest').textContent = Q.best;
        $('qStatus').textContent = 'Great! Next level ✅';
        timers.q = setTimeout(qNext, 750);
      }
    } else {
      Q.ok = false;
      tone(175, 0.22, 'sawtooth', 0.08);
      $('qStatus').textContent = '❌ Wrong order! Length reached: ' + Q.seq.length;
      $('qBtn').textContent = '▶ Try Again';
    }
  }));

  /* ======================= 5. NUMBER HUNT ======================= */
  const HUNT_SIZES = [4, 5, 6];
  const H = { lvl: 0, next: 1, total: 16, miss: 0, start: 0, clock: null, running: false, done: false };

  function huntRestartAll() {
    clearTimeout(timers.hunt);
    clearInterval(H.clock);
    H.lvl = 0;
    huntLoad();
  }

  function huntLoad() {
    clearTimeout(timers.hunt);
    clearInterval(H.clock);
    const side = HUNT_SIZES[H.lvl];
    H.total = side * side;
    H.next = 1;
    H.miss = 0;
    H.running = false;
    H.done = false;

    $('huntLevel').textContent = `${H.lvl + 1} / ${HUNT_SIZES.length}`;
    $('huntNext').textContent = '1';
    $('huntTotal').textContent = H.total;
    $('huntTime').textContent = '0.0s';
    $('huntMiss').textContent = '0';
    $('huntMsg').innerHTML = `Click numbers in ascending order (<b>1 → ${H.total}</b>). Click <b>1</b> to start!`;

    const nums = shuffle(Array.from({ length: H.total }, (_, i) => i + 1));
    const grid = $('huntGrid');
    grid.innerHTML = '';
    grid.style.gridTemplateColumns = `repeat(${side}, minmax(40px, 52px))`;

    nums.forEach(num => {
      const cell = document.createElement('div');
      cell.className = 'hunt-cell';
      cell.textContent = num;
      cell.addEventListener('click', () => huntClick(cell, num));
      grid.appendChild(cell);
    });
  }

  function huntClick(cell, num) {
    if (H.done || cell.classList.contains('found')) return;
    if (num === H.next) {
      if (!H.running) {
        H.running = true;
        H.start = performance.now();
        H.clock = setInterval(() => {
          $('huntTime').textContent = ((performance.now() - H.start) / 1000).toFixed(1) + 's';
        }, 100);
      }
      cell.classList.add('found');
      tone(420 + (num % 10) * 35, 0.06);
      H.next++;

      if (H.next > H.total) {
        H.done = true;
        clearInterval(H.clock);
        const finalTime = ((performance.now() - H.start) / 1000).toFixed(1);
        $('huntTime').textContent = finalTime + 's';
        $('huntNext').textContent = 'Done!';
        $('huntMsg').innerHTML = `🎉 <b>Grid Cleared in ${finalTime}s!</b>`;
        winChime();
        notice('huntAutoNotice', 1700);
        timers.hunt = setTimeout(() => {
          H.lvl = (H.lvl + 1) % HUNT_SIZES.length;
          huntLoad();
        }, 1800);
      } else {
        $('huntNext').textContent = H.next;
        $('huntMsg').innerHTML = `Find number <b>${H.next}</b>`;
      }
    } else {
      H.miss++;
      tone(190, 0.09);
      $('huntMiss').textContent = H.miss;
      cell.classList.add('wrong');
      setTimeout(() => cell.classList.remove('wrong'), 250);
    }
  }
  $('huntRestartBtn').onclick = () => huntLoad();

  /* ======================= 6. SHAPE BUILDER ======================= */
  function shapeSVG(kind, color, size = 26) {
    if (kind === 'circle') {
      return `<svg width="${size}" height="${size}" viewBox="0 0 32 32"><circle cx="16" cy="16" r="11" fill="${color}"/></svg>`;
    }
    if (kind === 'square') {
      return `<svg width="${size}" height="${size}" viewBox="0 0 32 32"><rect x="6" y="6" width="20" height="20" rx="3" fill="${color}"/></svg>`;
    }
    if (kind === 'triangle') {
      return `<svg width="${size}" height="${size}" viewBox="0 0 32 32"><polygon points="16,4 28,27 4,27" fill="${color}"/></svg>`;
    }
    if (kind === 'diamond') {
      return `<svg width="${size}" height="${size}" viewBox="0 0 32 32"><polygon points="16,3 28,16 16,29 4,16" fill="${color}"/></svg>`;
    }
    return `<svg width="${size}" height="${size}" viewBox="0 0 32 32"><polygon points="16,3 20,11 29,12 22,18 24,27 16,23 8,27 10,18 3,12 12,11" fill="${color}"/></svg>`;
  }

  const BUILD_LEVELS = [
    {
      name: 'Garden Cross (3×3)',
      size: 3,
      target: [
        null, { k: 'triangle', c: '#2E9E5B' }, null,
        { k: 'circle', c: '#3D7BE0' }, { k: 'star', c: '#F08A2C' }, { k: 'circle', c: '#3D7BE0' },
        null, { k: 'triangle', c: '#2E9E5B' }, null
      ],
      decoys: []
    },
    {
      name: 'Rocket Tower (3×3)',
      size: 3,
      target: [
        null, { k: 'triangle', c: '#E0454F' }, null,
        { k: 'square', c: '#3D7BE0' }, { k: 'circle', c: '#FFCA28' }, { k: 'square', c: '#3D7BE0' },
        { k: 'diamond', c: '#8E5BD0' }, null, { k: 'diamond', c: '#8E5BD0' }
      ],
      decoys: [{ k: 'circle', c: '#2E9E5B' }]
    },
    {
      name: 'Symmetric Crown (4×4)',
      size: 4,
      target: [
        { k: 'star', c: '#F08A2C' }, null, null, { k: 'star', c: '#F08A2C' },
        { k: 'square', c: '#3D7BE0' }, { k: 'triangle', c: '#2E9E5B' }, { k: 'triangle', c: '#2E9E5B' }, { k: 'square', c: '#3D7BE0' },
        null, { k: 'diamond', c: '#8E5BD0' }, { k: 'diamond', c: '#8E5BD0' }, null,
        null, null, null, null
      ],
      decoys: [{ k: 'circle', c: '#E0454F' }, { k: 'square', c: '#2E9E5B' }]
    },
    {
      name: 'Focus Mandala (4×4)',
      size: 4,
      target: [
        null, { k: 'diamond', c: '#8E5BD0' }, { k: 'diamond', c: '#8E5BD0' }, null,
        { k: 'circle', c: '#2E9E5B' }, { k: 'star', c: '#F08A2C' }, { k: 'star', c: '#F08A2C' }, { k: 'circle', c: '#2E9E5B' },
        { k: 'triangle', c: '#E0454F' }, null, null, { k: 'triangle', c: '#E0454F' },
        null, { k: 'square', c: '#3D7BE0' }, { k: 'square', c: '#3D7BE0' }, null
      ],
      decoys: [{ k: 'circle', c: '#E0454F' }, { k: 'star', c: '#3D7BE0' }]
    }
  ];

  const SB = { lvl: 0, board: [], tray: [], selectedId: null, moves: 0, done: false };

  function shapeRestartAll() {
    clearTimeout(timers.shape);
    SB.lvl = 0;
    shapeLoad();
  }

  function shapeLoad() {
    clearTimeout(timers.shape);
    const L = BUILD_LEVELS[SB.lvl];
    SB.board = Array(L.size * L.size).fill(null);
    SB.moves = 0;
    SB.done = false;
    SB.selectedId = null;

    const pieces = [];
    L.target.forEach(item => { if (item) pieces.push({ ...item }); });
    L.decoys.forEach(item => { pieces.push({ ...item }); });
    SB.tray = shuffle(pieces.map((p, idx) => ({ id: idx + '_' + p.k, k: p.k, c: p.c })));

    $('shapeLevel').textContent = `${SB.lvl + 1} / ${BUILD_LEVELS.length}`;
    $('shapeName').textContent = L.name;
    $('shapeMoves').textContent = '0';
    $('shapeMsg').innerHTML = 'Select a scattered shape below (or drag it) onto <b>Your Board</b> to match the Target Pattern!';
    shapeRender();
  }

  function samePiece(a, b) {
    return a && b && a.k === b.k && a.c === b.c;
  }

  function shapeRender() {
    const L = BUILD_LEVELS[SB.lvl];
    const tGrid = $('shapeTargetGrid');
    const uGrid = $('shapeUserGrid');
    const trayEl = $('shapeTray');
    tGrid.style.gridTemplateColumns = `repeat(${L.size}, 44px)`;
    uGrid.style.gridTemplateColumns = `repeat(${L.size}, 44px)`;

    tGrid.innerHTML = '';
    let needed = 0, matched = 0;
    L.target.forEach((cell, idx) => {
      if (cell) needed++;
      if (cell && samePiece(cell, SB.board[idx])) matched++;
      const slot = document.createElement('div');
      slot.className = 'shape-slot' + (cell ? ' filled' : '');
      if (cell) slot.innerHTML = shapeSVG(cell.k, cell.c);
      tGrid.appendChild(slot);
    });

    uGrid.innerHTML = '';
    SB.board.forEach((piece, idx) => {
      const slot = document.createElement('div');
      const isMatch = L.target[idx] && samePiece(L.target[idx], piece);
      slot.className = 'shape-slot interactive' + (piece ? ' filled' : '') + (isMatch ? ' correct-slot' : '');
      if (piece) slot.innerHTML = shapeSVG(piece.k, piece.c);

      slot.addEventListener('click', () => shapeCellClick(idx));
      slot.addEventListener('dragover', e => e.preventDefault());
      slot.addEventListener('drop', e => {
        e.preventDefault();
        const pid = e.dataTransfer.getData('text/plain');
        if (pid) {
          SB.selectedId = pid;
          shapeCellClick(idx);
        }
      });
      uGrid.appendChild(slot);
    });

    trayEl.innerHTML = '';
    SB.tray.forEach(p => {
      const el = document.createElement('div');
      el.className = 'tray-piece' + (SB.selectedId === p.id ? ' selected' : '');
      el.draggable = true;
      el.innerHTML = shapeSVG(p.k, p.c);
      el.addEventListener('click', () => {
        if (SB.done) return;
        SB.selectedId = SB.selectedId === p.id ? null : p.id;
        tone(440, 0.04);
        shapeRender();
      });
      el.addEventListener('dragstart', e => {
        SB.selectedId = p.id;
        e.dataTransfer.setData('text/plain', p.id);
      });
      trayEl.appendChild(el);
    });

    $('shapeMatch').textContent = `${matched} / ${needed}`;
    $('shapeMoves').textContent = SB.moves;

    const exactMatch = L.target.every((t, idx) => {
      if (!t && !SB.board[idx]) return true;
      return samePiece(t, SB.board[idx]);
    });

    if (exactMatch && !SB.done) {
      SB.done = true;
      winChime();
      $('shapeMsg').innerHTML = `🎉 <b>Pattern Built in ${SB.moves} moves!</b>`;
      notice('shapeAutoNotice', 1700);
      timers.shape = setTimeout(() => {
        SB.lvl = (SB.lvl + 1) % BUILD_LEVELS.length;
        shapeLoad();
      }, 1800);
    }
  }

  function shapeCellClick(idx) {
    if (SB.done) return;
    const existing = SB.board[idx];

    if (SB.selectedId) {
      const tIdx = SB.tray.findIndex(p => p.id === SB.selectedId);
      if (tIdx !== -1) {
        const chosen = SB.tray.splice(tIdx, 1)[0];
        if (existing) SB.tray.push(existing);
        SB.board[idx] = chosen;
        SB.selectedId = null;
        SB.moves++;
        tone(560, 0.06);
        shapeRender();
      }
    } else if (existing) {
      SB.board[idx] = null;
      SB.tray.push(existing);
      SB.moves++;
      tone(340, 0.05);
      shapeRender();
    }
  }

  $('shapeRestartBtn').onclick = () => shapeLoad();
  $('shapeNextBtn').onclick = () => {
    SB.lvl = (SB.lvl + 1) % BUILD_LEVELS.length;
    shapeLoad();
  };

  /* ---------- Back to Previous Tab / Active Task ---------- */
  const prevTabBtns = [$('backToPrevTabBtn'), $('backToPrevTabBtnGame')].filter(Boolean);
  if (prevTabBtns.length) {
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
      chrome.storage.local.get(['aethra_last_task'], res => {
        const task = res && res.aethra_last_task ? String(res.aethra_last_task).trim() : '';
        const label = task ? `← Back to ${task} (Previous Tab)` : '← Back to Previous Tab';
        prevTabBtns.forEach(btn => { btn.textContent = label; });
      });
    }

    const goToPreviousTab = () => {
      stopAll();
      if (typeof chrome !== 'undefined' && chrome.tabs && chrome.storage && chrome.storage.local) {
        chrome.storage.local.get(['aethra_return_tab_id'], res => {
          const targetId = res && res.aethra_return_tab_id;
          chrome.tabs.getCurrent(curTab => {
            const closeSelf = () => {
              if (curTab && curTab.id) chrome.tabs.remove(curTab.id);
              else window.close();
            };

            const fallbackToAdjacent = () => {
              chrome.tabs.query({ currentWindow: true }, tabs => {
                const others = (tabs || []).filter(t => !curTab || t.id !== curTab.id);
                const prev = curTab && others.length
                  ? (others.find(t => t.index === curTab.index - 1) || others[others.length - 1])
                  : others[0];
                if (prev && prev.id) chrome.tabs.update(prev.id, { active: true }, closeSelf);
                else closeSelf();
              });
            };

            if (targetId && (!curTab || targetId !== curTab.id)) {
              chrome.tabs.get(targetId, tab => {
                if (chrome.runtime.lastError || !tab) { fallbackToAdjacent(); return; }
                chrome.tabs.update(targetId, { active: true }, () => {
                  if (tab.windowId && chrome.windows && chrome.windows.update) {
                    chrome.windows.update(tab.windowId, { focused: true }, closeSelf);
                  } else {
                    closeSelf();
                  }
                });
              });
            } else {
              fallbackToAdjacent();
            }
          });
        });
      } else if (window.history.length > 1) {
        window.history.back();
      } else {
        window.close();
      }
    };

    prevTabBtns.forEach(btn => btn.addEventListener('click', goToPreviousTab));
  }
})();