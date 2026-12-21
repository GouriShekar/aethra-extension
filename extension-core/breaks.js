// AETHRA Cognitive Breaks: Stroop, Spot the Difference, Memory Match, Sequence Recall, Number Hunt, Shape Builder
(() => {
  const $ = id => document.getElementById(id);
  const ri = (a, b) => Math.floor(Math.random() * (b - a + 1)) + a;
  const pick = a => a[ri(0, a.length - 1)];
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = ri(0, i); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const notice = (id, ms) => { const n = $(id); n.style.display = 'block'; setTimeout(() => n.style.display = 'none', ms); };

  const timers = {};
  let cur = 0;

  const GAMES = {
    1: { panel: 'game1', title: '🎨 Stroop Challenge', init: () => sInit() },
    2: { panel: 'game2', title: '🔍 Spot the Difference', init: () => spotRestart() },
    3: { panel: 'game3', title: '🃏 Memory Match', init: () => memRestart() },
    4: { panel: 'game4', title: '💡 Sequence Recall', init: () => qInit() },
    5: { panel: 'game5', title: '🔢 Number Hunt', init: () => nhRestart() },
    6: { panel: 'game6', title: '🧩 Shape Builder', init: () => sbRestart() }
  };

  const launchers = {
    launchStroop: 1,
    launchSpot: 2,
    launchMemory: 3,
    launchSeq: 4,
    launchHunt: 5,
    launchBuilder: 6
  };

  function stopAll() {
    Object.values(timers).forEach(t => { clearTimeout(t); clearInterval(t); });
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

  Object.entries(launchers).forEach(([id, n]) => $(id).addEventListener('click', () => openGame(n)));
  $('backToHubBtn').addEventListener('click', () => {
    stopAll(); cur = 0;
    $('gameView').classList.remove('active');
    $('homeView').classList.add('active');
  });

  /* ======================= 1. STROOP CHALLENGE ======================= */
  const SC = [['Red', '#E0454F'], ['Blue', '#3D7BE0'], ['Green', '#2E9E5B'], ['Orange', '#F08A2C'], ['Purple', '#8E5BD0'], ['Yellow', '#D9A400']];
  let S = { score: 0, round: 1, streak: 0 };
  function sUI() {
    $('sScore').textContent = S.score;
    $('sRound').textContent = Math.min(S.round, 15) + ' / 15';
    $('sStreak').textContent = S.streak + ' 🔥';
  }
  function sInit() { S = { score: 0, round: 1, streak: 0 }; sNew(); }
  function sNew() {
    sUI();
    if (S.round > 15) {
      $('sText').textContent = '🎉 Done!'; $('sText').style.color = '#3F5E52';
      $('sButtons').innerHTML = `<div style="grid-column:1/-1;font-weight:700;padding-top:20px">Final score: ${S.score} / 150</div>`;
      return;
    }
    const word = pick(SC), ink = pick(SC.filter(c => c !== word));
    $('sText').textContent = word[0]; $('sText').style.color = ink[1];
    const opts = shuffle([ink, ...shuffle(SC.filter(c => c !== ink)).slice(0, 3)]);
    $('sButtons').innerHTML = '';
    opts.forEach(o => {
      const b = document.createElement('button');
      b.className = 'color-choice'; b.textContent = o[0];
      b.onclick = () => { if (o === ink) { S.score += 10; S.streak++; } else S.streak = 0; S.round++; sNew(); };
      $('sButtons').appendChild(b);
    });
  }
  $('sRestartBtn').addEventListener('click', sInit);

  /* ======================= 2. SPOT THE DIFFERENCE ======================= */
  const cvA = $('spotCanvasA'), ctxA = cvA.getContext('2d');
  const cvB = $('spotCanvasB'), ctxB = cvB.getContext('2d');
  let SP = { lvl: 0, found: new Set(), miss: 0, locked: false };

  const SPOT_LEVELS = [
    {
      name: 'Study Desk (Easy)',
      diffs: [
        { x: 58, y: 80, r: 22 },   // Sun/lamp color
        { x: 185, y: 158, r: 22 }, // Mug handle
        { x: 122, y: 162, r: 22 }, // Extra bookmark
        { x: 215, y: 78, r: 22 }   // Clock hand
      ],
      draw(ctx, diff) {
        ctx.fillStyle = '#EEF5F1'; ctx.fillRect(0, 0, 260, 230);
        ctx.fillStyle = '#C7D9CF'; ctx.fillRect(0, 175, 260, 55); // Desk
        // Lamp
        ctx.fillStyle = '#3F5E52'; ctx.fillRect(52, 95, 10, 80); ctx.fillRect(38, 170, 38, 8);
        ctx.fillStyle = diff ? '#F59E0B' : '#87A99C';
        ctx.beginPath(); ctx.moveTo(35, 95); ctx.lineTo(80, 95); ctx.lineTo(68, 66); ctx.lineTo(47, 66); ctx.closePath(); ctx.fill();
        // Book stack
        ctx.fillStyle = '#5F7D71'; ctx.fillRect(96, 152, 58, 22);
        ctx.fillStyle = '#B8D0C5'; ctx.fillRect(102, 134, 46, 18);
        if (!diff) { ctx.fillStyle = '#E0454F'; ctx.fillRect(120, 152, 6, 28); } // Bookmark missing in diff
        // Mug
        ctx.fillStyle = '#FFFFFF'; ctx.fillRect(172, 145, 24, 29);
        ctx.strokeStyle = '#3F5E52'; ctx.lineWidth = 3; ctx.strokeRect(172, 145, 24, 29);
        if (!diff) { ctx.beginPath(); ctx.arc(198, 160, 7, -1.5, 1.5); ctx.stroke(); } // Handle missing
        // Wall Clock
        ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.arc(215, 78, 22, 0, 7); ctx.fill();
        ctx.strokeStyle = '#3F5E52'; ctx.lineWidth = 3; ctx.stroke();
        ctx.beginPath(); ctx.moveTo(215, 78); ctx.lineTo(215, 62); ctx.moveTo(215, 78);
        ctx.lineTo(diff ? 202 : 228, 78); ctx.stroke(); // Clock hand flipped
      }
    },
    {
      name: 'Sage Garden (Medium)',
      diffs: [
        { x: 48, y: 45, r: 20 },
        { x: 140, y: 120, r: 22 },
        { x: 210, y: 175, r: 20 },
        { x: 82, y: 185, r: 20 },
        { x: 205, y: 55, r: 20 }
      ],
      draw(ctx, diff) {
        ctx.fillStyle = '#E3F2FD'; ctx.fillRect(0, 0, 260, 150);
        ctx.fillStyle = '#D5E8DC'; ctx.fillRect(0, 150, 260, 80);
        // Sun & rays
        ctx.fillStyle = '#FCD34D'; ctx.beginPath(); ctx.arc(48, 45, diff ? 13 : 18, 0, 7); ctx.fill();
        // Cloud
        ctx.fillStyle = '#FFFFFF';
        [185, 205, 225].forEach((cx, i) => {
          if (diff && i === 1) return; // Missing middle puff
          ctx.beginPath(); ctx.arc(cx, 55, 14, 0, 7); ctx.fill();
        });
        // House
        ctx.fillStyle = '#FFFDF7'; ctx.fillRect(105, 95, 70, 55);
        ctx.fillStyle = diff ? '#6D9283' : '#3F5E52';
        ctx.beginPath(); ctx.moveTo(95, 95); ctx.lineTo(140, 62); ctx.lineTo(185, 95); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#87A99C'; ctx.fillRect(130, 120, 20, 30);
        ctx.fillStyle = '#B8D0C5'; ctx.fillRect(112, 106, 14, 14);
        if (!diff) ctx.fillRect(154, 106, 14, 14); // Second window missing
        // Pond & Stones
        ctx.fillStyle = '#93C5FD'; ctx.beginPath(); ctx.ellipse(82, 185, 42, 18, 0, 0, 7); ctx.fill();
        ctx.fillStyle = '#2E9E5B'; ctx.beginPath(); ctx.arc(diff ? 96 : 72, 184, 8, 0, 7); ctx.fill(); // Lilypad moved
        // Flower
        ctx.fillStyle = '#2E9E5B'; ctx.fillRect(208, 168, 4, 24);
        ctx.fillStyle = diff ? '#F59E0B' : '#EC4899';
        ctx.beginPath(); ctx.arc(210, 166, 9, 0, 7); ctx.fill();
      }
    },
    {
      name: 'Night Observatory (Subtle)',
      diffs: [
        { x: 45, y: 42, r: 18 },
        { x: 132, y: 48, r: 18 },
        { x: 222, y: 88, r: 18 },
        { x: 96, y: 175, r: 18 },
        { x: 185, y: 172, r: 18 }
      ],
      draw(ctx, diff) {
        ctx.fillStyle = '#1E293B'; ctx.fillRect(0, 0, 260, 230);
        // Moon
        ctx.fillStyle = '#FDE047'; ctx.beginPath(); ctx.arc(45, 42, 16, 0, 7); ctx.fill();
        ctx.fillStyle = '#1E293B'; ctx.beginPath(); ctx.arc(diff ? 54 : 50, 39, 13, 0, 7); ctx.fill();
        // Stars
        ctx.fillStyle = '#FFFFFF';
        [[95, 32], [132, 48], [175, 28], [222, 88], [32, 105]].forEach(([sx, sy], idx) => {
          if (diff && idx === 1) return; // Subtle missing star
          ctx.beginPath(); ctx.arc(sx, sy, idx === 3 && diff ? 5 : 2.5, 0, 7); ctx.fill();
        });
        // Mountains & Cabin
        ctx.fillStyle = '#334155';
        ctx.beginPath(); ctx.moveTo(0, 230); ctx.lineTo(75, 110); ctx.lineTo(155, 230); ctx.fill();
        ctx.beginPath(); ctx.moveTo(115, 230); ctx.lineTo(195, 120); ctx.lineTo(260, 230); ctx.fill();
        ctx.fillStyle = '#475569'; ctx.fillRect(72, 160, 48, 45);
        ctx.fillStyle = diff ? '#F59E0B' : '#FDE047'; ctx.fillRect(88, 174, 14, 14);
        // Pine tree
        ctx.fillStyle = '#2E7D32';
        ctx.beginPath(); ctx.moveTo(185, 135); ctx.lineTo(205, 185); ctx.lineTo(165, 185); ctx.closePath(); ctx.fill();
        if (!diff) { ctx.fillStyle = '#EF4444'; ctx.beginPath(); ctx.arc(185, 170, 3.5, 0, 7); ctx.fill(); }
      }
    },
    {
      name: 'Botanical Grid (Expert)',
      diffs: [
        { x: 52, y: 58, r: 16 },
        { x: 130, y: 58, r: 16 },
        { x: 208, y: 58, r: 16 },
        { x: 52, y: 165, r: 16 },
        { x: 130, y: 165, r: 16 },
        { x: 208, y: 165, r: 16 }
      ],
      draw(ctx, diff) {
        ctx.fillStyle = '#F7FAF8'; ctx.fillRect(0, 0, 260, 230);
        const xs = [52, 130, 208], ys = [58, 165];
        ys.forEach((cy, r) => xs.forEach((cx, c) => {
          ctx.strokeStyle = '#B8D0C5'; ctx.lineWidth = 2;
          ctx.strokeRect(cx - 32, cy - 38, 64, 76);
          // Leaf shape
          ctx.fillStyle = (diff && r === 0 && c === 1) ? '#5F7D71' : '#87A99C';
          const angle = (diff && r === 0 && c === 0) ? 0.35 : -0.2;
          ctx.save(); ctx.translate(cx, cy); ctx.rotate(angle);
          ctx.beginPath(); ctx.ellipse(0, 0, 14, 24, 0, 0, 7); ctx.fill();
          if (!(diff && r === 1 && c === 2)) {
            ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 2;
            ctx.beginPath(); ctx.moveTo(0, -18); ctx.lineTo(0, 18); ctx.stroke();
          }
          ctx.restore();
          // Tiny subtle dot / berry differences
          if (!(diff && r === 0 && c === 2)) {
            ctx.fillStyle = (diff && r === 1 && c === 0) ? '#E0454F' : '#3F5E52';
            ctx.beginPath(); ctx.arc(cx + (diff && r === 1 && c === 1 ? -18 : 18), cy - 22, 3.5, 0, 7); ctx.fill();
          }
        }));
      }
    }
  ];

  function spotRender() {
    const lvl = SPOT_LEVELS[SP.lvl];
    lvl.draw(ctxA, false);
    lvl.draw(ctxB, true);
    SP.found.forEach(idx => {
      const d = lvl.diffs[idx];
      [ctxA, ctxB].forEach(ctx => {
        ctx.strokeStyle = '#2E7D32'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(d.x, d.y, 16, 0, 7); ctx.stroke();
      });
    });
    $('spLevel').textContent = `${SP.lvl + 1} / ${SPOT_LEVELS.length}`;
    $('spFound').textContent = `${SP.found.size} / ${lvl.diffs.length}`;
    $('spMiss').textContent = SP.miss;
  }

  function spotRestart() {
    clearTimeout(timers.spot);
    SP = { lvl: 0, found: new Set(), miss: 0, locked: false };
    $('spStatus').textContent = `${SPOT_LEVELS[0].name}: Spot all ${SPOT_LEVELS[0].diffs.length} differences!`;
    spotRender();
  }

  function handleSpotClick(cv, e) {
    if (SP.locked) return;
    const rc = cv.getBoundingClientRect();
    const x = (e.clientX - rc.left) * 260 / rc.width;
    const y = (e.clientY - rc.top) * 230 / rc.height;
    const lvl = SPOT_LEVELS[SP.lvl];

    let hit = -1;
    lvl.diffs.forEach((d, i) => {
      if (!SP.found.has(i) && Math.hypot(d.x - x, d.y - y) <= d.r) hit = i;
    });

    if (hit >= 0) {
      SP.found.add(hit);
      spotRender();
      if (SP.found.size === lvl.diffs.length) {
        SP.locked = true;
        if (SP.lvl < SPOT_LEVELS.length - 1) {
          notice('spAutoNotice', 1600);
          timers.spot = setTimeout(() => {
            SP.lvl++; SP.found.clear(); SP.locked = false;
            $('spStatus').textContent = `${SPOT_LEVELS[SP.lvl].name}: Spot ${SPOT_LEVELS[SP.lvl].diffs.length} subtle differences!`;
            spotRender();
          }, 1600);
        } else {
          $('spStatus').textContent = '🏆 All Spot-the-Difference levels mastered!';
        }
      }
    } else {
      SP.miss++;
      $('spMiss').textContent = SP.miss;
    }
  }
  cvA.addEventListener('pointerdown', e => handleSpotClick(cvA, e));
  cvB.addEventListener('pointerdown', e => handleSpotClick(cvB, e));
  $('spRestartBtn').addEventListener('click', spotRestart);

  /* ======================= 3. MEMORY MATCH ======================= */
  const EMO = ['🐶', '🐱', '🐼', '🦊', '🐸', '🐵', '🦁', '🐯', '🐰', '🐨', '🐷', '🐮'];
  const LV = [6, 8, 10];
  let MM = { lvl: 0, first: null, lock: false, pairs: 0, turns: 0, total: 6 };
  function memRestart() { clearTimeout(timers.mem); MM.lvl = 0; memLoad(); }
  function memLoad() {
    MM.total = LV[MM.lvl]; MM.pairs = 0; MM.turns = 0; MM.first = null; MM.lock = false;
    const deck = shuffle([...EMO.slice(0, MM.total), ...EMO.slice(0, MM.total)]);
    const g = $('memGrid'); g.innerHTML = ''; g.style.gridTemplateColumns = `repeat(${MM.total === 10 ? 5 : 4},68px)`;
    deck.forEach(e => {
      const c = document.createElement('div'); c.className = 'mem-card'; c.dataset.e = e;
      c.onclick = () => memFlip(c); g.appendChild(c);
    });
    memUI('Find matching cards');
  }
  function memUI(s) { $('memLevel').textContent = (MM.lvl + 1) + ' / 3'; $('memPairs').textContent = MM.pairs + ' / ' + MM.total; $('memTurns').textContent = MM.turns; $('memStatus').textContent = s; }
  function memFlip(c) {
    if (MM.lock || c.classList.contains('flipped') || c.classList.contains('matched')) return;
    c.classList.add('flipped'); c.textContent = c.dataset.e;
    if (!MM.first) { MM.first = c; return; }
    MM.turns++; const a = MM.first; MM.first = null;
    if (a.dataset.e === c.dataset.e) {
      [a, c].forEach(x => { x.classList.remove('flipped'); x.classList.add('matched'); });
      MM.pairs++; memUI('Match! ✅');
      if (MM.pairs === MM.total) {
        if (MM.lvl < 2) { notice('memAutoNotice', 1500); timers.mem = setTimeout(() => { MM.lvl++; memLoad(); }, 1500); }
        else { memUI('🏆 All levels complete!'); timers.mem = setTimeout(memRestart, 2500); }
      }
    } else {
      MM.lock = true; memUI('Not a match');
      timers.mem = setTimeout(() => { [a, c].forEach(x => { x.classList.remove('flipped'); x.textContent = ''; }); MM.lock = false; }, 750);
    }
  }
  $('memRestartBtn').onclick = memRestart;

  /* ======================= 4. SEQUENCE RECALL (LIGHTS & COLOURS) ======================= */
  const LIGHT_COLORS = ['#EF4444', '#3B82F6', '#10B981', '#F59E0B', '#8B5CF6', '#EC4899', '#14B8A6', '#F97316', '#6366F1'];
  const Q = { seq: [], pos: 0, ok: false, score: 0, run: 0 };
  const qGrid = $('qGrid');
  qGrid.innerHTML = '';
  const tiles = LIGHT_COLORS.map((col, idx) => {
    const d = document.createElement('div');
    d.className = 'seq-box';
    d.style.background = col;
    d.style.color = col;
    d.dataset.id = idx;
    qGrid.appendChild(d);
    return d;
  });

  async function qFlash(i, ms) { tiles[i].classList.add('lit'); await sleep(ms); tiles[i].classList.remove('lit'); await sleep(160); }
  function qInit() { Q.run++; Q.seq = []; Q.score = 0; Q.ok = false; $('qScore').textContent = 0; $('qLen').textContent = 1; $('qStatus').textContent = 'Click Start'; $('qBtn').textContent = '▶ Start Sequence'; }
  async function qNext() {
    const id = ++Q.run; Q.ok = false; Q.seq.push(ri(0, 8));
    $('qLen').textContent = Q.seq.length; $('qStatus').textContent = 'Watch the colours...';
    await sleep(550);
    for (const i of Q.seq) { if (id !== Q.run) return; await qFlash(i, 450); }
    if (id !== Q.run) return;
    Q.ok = true; Q.pos = 0; $('qStatus').textContent = 'Repeat the sequence!';
  }
  $('qBtn').onclick = () => { Q.seq = []; Q.score = 0; $('qScore').textContent = 0; $('qBtn').textContent = '🔄 Restart'; qNext(); };
  tiles.forEach((t, i) => t.addEventListener('click', () => {
    if (!Q.ok) return;
    t.classList.add('lit'); setTimeout(() => t.classList.remove('lit'), 220);
    if (i === Q.seq[Q.pos]) {
      Q.pos++;
      if (Q.pos === Q.seq.length) { Q.ok = false; Q.score++; $('qScore').textContent = Q.score; $('qStatus').textContent = 'Nice! ✅'; timers.q = setTimeout(qNext, 800); }
    } else { Q.ok = false; $('qStatus').textContent = '❌ Wrong! Final length ' + Q.seq.length; $('qBtn').textContent = '▶ Try Again'; }
  }));

  /* ======================= 5. NUMBER HUNT ======================= */
  const NH_SIZES = [4, 5, 6]; // 4x4 (1..16), 5x5 (1..25), 6x6 (1..36)
  let NH = { lvl: 0, next: 1, miss: 0, secs: 0, max: 16, done: false };

  function nhRestart() { clearInterval(timers.nh); clearTimeout(timers.nhNext); NH.lvl = 0; NH.miss = 0; nhLoad(); }
  function nhLoad() {
    clearInterval(timers.nh);
    const n = NH_SIZES[NH.lvl];
    NH.max = n * n; NH.next = 1; NH.secs = 0; NH.done = false;
    $('nhLevel').textContent = `${NH.lvl + 1} / ${NH_SIZES.length}`;
    $('nhNext').textContent = '1';
    $('nhTime').textContent = '0s';
    $('nhMiss').textContent = NH.miss;
    $('nhStatus').textContent = `Find numbers 1 to ${NH.max} in ascending order!`;

    const grid = $('nhGrid');
    grid.innerHTML = '';
    grid.style.gridTemplateColumns = `repeat(${n}, ${n === 6 ? 44 : 52}px)`;

    const nums = shuffle(Array.from({ length: NH.max }, (_, i) => i + 1));
    nums.forEach(num => {
      const cell = document.createElement('div');
      cell.className = 'num-cell';
      if (n === 6) { cell.style.width = '44px'; cell.style.height = '44px'; cell.style.fontSize = '14px'; }
      cell.textContent = num;
      cell.onclick = () => {
        if (NH.done || cell.classList.contains('found')) return;
        if (num === NH.next) {
          cell.classList.add('found');
          NH.next++;
          $('nhNext').textContent = NH.next <= NH.max ? NH.next : 'Done!';
          if (NH.next > NH.max) {
            NH.done = true; clearInterval(timers.nh);
            if (NH.lvl < NH_SIZES.length - 1) {
              notice('nhAutoNotice', 1600);
              timers.nhNext = setTimeout(() => { NH.lvl++; nhLoad(); }, 1600);
            } else {
              $('nhStatus').textContent = `🏆 All Number Hunts complete in ${NH.secs}s!`;
            }
          }
        } else {
          NH.miss++; $('nhMiss').textContent = NH.miss;
          cell.classList.add('wrong');
          setTimeout(() => cell.classList.remove('wrong'), 350);
        }
      };
      grid.appendChild(cell);
    });

    timers.nh = setInterval(() => {
      if (!NH.done) { NH.secs++; $('nhTime').textContent = NH.secs + 's'; }
    }, 1000);
  }
  $('nhRestartBtn').onclick = nhRestart;

  /* ======================= 6. SHAPE BUILDER ======================= */
  const SB_PATTERNS = [
    { size: 3, target: ['🔴', null, '🟦', null, '⭐', null, '🔺', null, '🟢'] },
    { size: 3, target: ['⭐', '🟢', '⭐', '🟦', null, '🟦', '🔺', '🔴', '🔺'] },
    { size: 4, target: ['🔴', null, null, '🔴', null, '⭐', '🟦', null, null, '🟦', '⭐', null, '🟢', null, null, '🟢'] },
    { size: 4, target: ['🔺', '🟦', null, '⭐', '🟦', '🔴', '🟢', null, null, '🟢', '🔴', '🟦', '⭐', null, '🟦', '🔺'] }
  ];
  let SB = { lvl: 0, board: [], tray: [], selectedPieceIdx: null, done: false };

  function sbRestart() { clearTimeout(timers.sb); SB.lvl = 0; sbLoad(); }
  function sbLoad() {
    const p = SB_PATTERNS[SB.lvl];
    SB.board = Array(p.size * p.size).fill(null);
    SB.tray = shuffle(p.target.filter(Boolean));
    SB.selectedPieceIdx = null;
    SB.done = false;
    sbRender();
  }

  function sbRender() {
    const p = SB_PATTERNS[SB.lvl];
    const needCount = p.target.filter(Boolean).length;
    const placedCount = SB.board.filter(Boolean).length;

    $('sbLevel').textContent = `${SB.lvl + 1} / ${SB_PATTERNS.length}`;
    $('sbPlaced').textContent = `${placedCount} / ${needCount}`;
    $('sbStatus').textContent = SB.done ? '🎉 Pattern Matched!' : 'Match the Target Pattern!';

    const tGrid = $('sbTargetGrid');
    const uGrid = $('sbUserGrid');
    const cellSz = p.size === 4 ? 42 : 50;
    [tGrid, uGrid].forEach(g => {
      g.innerHTML = '';
      g.style.gridTemplateColumns = `repeat(${p.size}, ${cellSz}px)`;
    });

    p.target.forEach(sym => {
      const c = document.createElement('div');
      c.className = 'sb-cell target';
      c.style.width = c.style.height = cellSz + 'px';
      c.textContent = sym || '';
      tGrid.appendChild(c);
    });

    SB.board.forEach((sym, idx) => {
      const c = document.createElement('div');
      c.className = 'sb-cell';
      c.style.width = c.style.height = cellSz + 'px';
      c.textContent = sym || '';

      c.ondragover = e => e.preventDefault();
      c.ondrop = e => {
        e.preventDefault();
        const pieceIdx = parseInt(e.dataTransfer.getData('text/plain'), 10);
        if (!isNaN(pieceIdx)) sbPlace(idx, pieceIdx);
      };

      c.onclick = () => {
        if (SB.done) return;
        if (SB.selectedPieceIdx !== null) {
          sbPlace(idx, SB.selectedPieceIdx);
        } else if (SB.board[idx]) {
          SB.tray.push(SB.board[idx]);
          SB.board[idx] = null;
          sbRender();
        }
      };
      uGrid.appendChild(c);
    });

    const trayEl = $('sbTray');
    trayEl.innerHTML = '';
    SB.tray.forEach((sym, idx) => {
      const piece = document.createElement('div');
      piece.className = 'sb-piece' + (SB.selectedPieceIdx === idx ? ' active-piece' : '');
      piece.textContent = sym;
      piece.draggable = true;
      piece.ondragstart = e => { SB.selectedPieceIdx = idx; e.dataTransfer.setData('text/plain', String(idx)); };
      piece.onclick = () => {
        SB.selectedPieceIdx = SB.selectedPieceIdx === idx ? null : idx;
        sbRender();
      };
      trayEl.appendChild(piece);
    });
  }

  function sbPlace(cellIdx, pieceIdx) {
    if (SB.done || pieceIdx < 0 || pieceIdx >= SB.tray.length) return;
    const sym = SB.tray.splice(pieceIdx, 1)[0];
    if (SB.board[cellIdx]) SB.tray.push(SB.board[cellIdx]); // Swap back to tray if occupied
    SB.board[cellIdx] = sym;
    SB.selectedPieceIdx = null;

    const p = SB_PATTERNS[SB.lvl];
    const match = p.target.every((val, i) => val === SB.board[i]);
    if (match) {
      SB.done = true;
      sbRender();
      if (SB.lvl < SB_PATTERNS.length - 1) {
        notice('sbAutoNotice', 1600);
        timers.sb = setTimeout(() => { SB.lvl++; sbLoad(); }, 1600);
      } else {
        $('sbStatus').textContent = '🏆 All Shape Builder puzzles solved!';
      }
      return;
    }
    sbRender();
  }
  $('sbRestartBtn').onclick = sbLoad;

  /* ---------- Back to Previous Tab ---------- */
  const prevTabBtns = [$('backToPrevTabBtn'), $('backToPrevTabBtnGame')].filter(Boolean);
  if (prevTabBtns.length) {
    if (chrome?.storage?.local) {
      chrome.storage.local.get(['aethra_last_task'], res => {
        const task = res?.aethra_last_task ? String(res.aethra_last_task).trim() : '';
        const label = task ? `← Back to ${task} (Previous Tab)` : '← Back to Previous Tab';
        prevTabBtns.forEach(btn => { btn.textContent = label; });
      });
    }
    const goToPreviousTab = () => {
      stopAll();
      if (chrome?.tabs && chrome?.storage?.local) {
        chrome.storage.local.get(['aethra_return_tab_id'], res => {
          const targetId = res?.aethra_return_tab_id;
          chrome.tabs.getCurrent(curTab => {
            const closeSelf = () => curTab?.id ? chrome.tabs.remove(curTab.id) : window.close();
            if (targetId && (!curTab || targetId !== curTab.id)) {
              chrome.tabs.get(targetId, tab => {
                if (chrome.runtime.lastError || !tab) return closeSelf();
                chrome.tabs.update(targetId, { active: true }, () => {
                  if (tab.windowId && chrome.windows?.update) {
                    chrome.windows.update(tab.windowId, { focused: true }, closeSelf);
                  } else closeSelf();
                });
              });
            } else closeSelf();
          });
        });
      } else window.close();
    };
    prevTabBtns.forEach(btn => btn.addEventListener('click', goToPreviousTab));
  }
})();