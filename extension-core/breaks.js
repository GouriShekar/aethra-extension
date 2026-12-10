/* AETHRA Cognitive Breaks - full replacement for breaks.js
   Updated: Mini Maze (4 levels, stars, keys, doors), Falling Shapes (replaces Go/No-Go),
   Connect Dots (cartoon animals), Flow Art (loop restarts every time it opens),
   and Back to Previous Tab / Active Task navigation. */
(() => {
  const $ = id => document.getElementById(id);
  const rnd = (a, b) => Math.random() * (b - a) + a;
  const ri = (a, b) => Math.floor(rnd(a, b + 1));
  const pick = a => a[ri(0, a.length - 1)];
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = ri(0, i); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const notice = (id, ms) => { const n = $(id); n.style.display = 'block'; setTimeout(() => n.style.display = 'none', ms); };

  /* Extra styles */
  const css = document.createElement('style');
  css.textContent = `
    .mem-card.flipped{transform:none}
    .fall-wrap{display:inline-block;border:2px dashed var(--sage-accent);border-radius:14px;overflow:hidden;background:#FAFCFA;margin-bottom:10px}
    #fallCanvas{display:block;cursor:pointer;touch-action:none}
    .m-cell{font-size:14px}
  `;
  document.head.appendChild(css);

  /* ---------- Game 4 panel + card are replaced (Falling Shapes) ---------- */
  $('game4').innerHTML = `
    <div class="score-bar">
      <span>Score: <strong id="fScore">0</strong></span>
      <span>Time: <strong id="fTime">60s</strong></span>
      <span>Mistakes: <strong id="fMiss">0</strong></span>
    </div>
    <p style="font-size:11px;color:#5F7D71;margin-bottom:8px;">Click ONLY the <b>green circle</b> 🟢. Ignore every other shape. Clicking a <b>red</b> shape costs 1 point!</p>
    <div class="fall-wrap"><canvas id="fallCanvas" width="460" height="300"></canvas></div>
    <div id="fMsg" style="font-size:12px;font-weight:700;margin-bottom:8px;min-height:16px;">Click Start to Begin</div>
    <button class="btn-action" id="fBtn">▶ Start Challenge</button>`;
  const gCard = $('launchGNG').closest('.game-hub-card');
  gCard.querySelector('.game-icon-box').textContent = '🔵';
  gCard.querySelector('h3').textContent = 'Falling Shapes';
  gCard.querySelector('p').textContent = 'Shapes rain down. Tap only the green circle and ignore the rest to train impulse control.';
  $('launchGNG').textContent = '▶ Play Shapes';

  /* ---------- Navigation ---------- */
  const timers = {};
  let cur = 0;
  const GAMES = {
    1: { panel: 'game1', title: '🎨 Stroop Challenge', init: () => sInit() },
    2: { panel: 'game2', title: '🧭 Mini Maze', init: () => mzRestart() },
    3: { panel: 'game3', title: '🔢 Sequence Memory', init: () => qInit() },
    4: { panel: 'game4', title: '🔵 Falling Shapes', init: () => fInit() },
    5: { panel: 'game5', title: '❌⭕ Tic-Tac-Toe', init: () => tttResetAll() },
    6: { panel: 'game6', title: '🃏 Memory Match', init: () => memRestart() },
    7: { panel: 'game7', title: '🐾 Connect the Dots', init: () => dLoad(0) },
    8: { panel: 'game8', title: '✨ Flow Art', init: () => flowStart() }
  };
  const launchers = { launchStroop: 1, launchMaze: 2, launchSeq: 3, launchGNG: 4, launchTTT: 5, launchMemory: 6, launchDots: 7, launchFlow: 8 };

  function stopAll() {
    Object.values(timers).forEach(clearTimeout);
    F.run = false; cancelAnimationFrame(F.raf);
    cancelAnimationFrame(FL.raf); FL.raf = 0;
    Q.run++; M.locked = true;
  }
  function openGame(n) {
    stopAll(); cur = n;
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

  /* ======================= 1. STROOP ======================= */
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
      b.onclick = () => {
        if (o === ink) { S.score += 10; S.streak++; } else S.streak = 0;
        S.round++; sNew();
      };
      $('sButtons').appendChild(b);
    });
  }
  $('sRestartBtn').addEventListener('click', sInit);

  /* ======================= 2. MINI MAZE (4 levels) ======================= */
  const SIZES = [9, 11, 13, 15];
  const M = { lvl: 0, g: [], p: [1, 1], goal: [], door: null, key: null, hasKey: false, stars: new Set(), got: 0, total: 0, moves: 0, locked: true };
  function genMaze(n) {
    const g = Array.from({ length: n }, () => Array(n).fill(1));
    const st = [[1, 1]]; g[1][1] = 0;
    while (st.length) {
      const [x, y] = st[st.length - 1];
      const nb = [[2, 0], [-2, 0], [0, 2], [0, -2]].map(([dx, dy]) => [x + dx, y + dy, dx / 2, dy / 2])
        .filter(([a, b]) => a > 0 && b > 0 && a < n - 1 && b < n - 1 && g[b][a] === 1);
      if (!nb.length) { st.pop(); continue; }
      const [a, b, hx, hy] = pick(nb);
      g[y + hy][x + hx] = 0; g[b][a] = 0; st.push([a, b]);
    }
    return g;
  }
  function bfs(g, s, block) {
    const prev = {}, seen = new Set([s.join()]), q = [s];
    while (q.length) {
      const c = q.shift();
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const x = c[0] + dx, y = c[1] + dy, k = x + ',' + y;
        if (g[y] && g[y][x] === 0 && !seen.has(k) && !(block && block[0] === x && block[1] === y)) { seen.add(k); prev[k] = c; q.push([x, y]); }
      }
    }
    return { seen, prev };
  }
  function mzRestart() { M.lvl = 0; M.total = 0; mzLoad(); }
  function mzLoad() {
    const n = SIZES[M.lvl];
    M.g = genMaze(n); M.p = [1, 1]; M.goal = [n - 2, n - 2]; M.moves = 0; M.got = 0;
    M.door = null; M.key = null; M.hasKey = false; M.locked = false;
    const { prev } = bfs(M.g, [1, 1]);
    const path = []; let c = M.goal;
    while (c) { path.unshift(c); c = prev[c.join()]; }
    if (M.lvl >= 2 && path.length > 8) {
      M.door = path[path.length - 4];
      const { seen } = bfs(M.g, [1, 1], M.door);
      const cand = [...seen].map(k => k.split(',').map(Number)).filter(p => Math.abs(p[0] - 1) + Math.abs(p[1] - 1) > n / 2);
      M.key = pick(cand.length ? cand : [...seen].map(k => k.split(',').map(Number)).filter(p => p[0] + p[1] > 2));
    }
    const free = [];
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const same = (p) => p && p[0] === x && p[1] === y;
      if (M.g[y][x] === 0 && !same([1, 1]) && !same(M.goal) && !same(M.key) && !same(M.door)) free.push([x, y]);
    }
    M.stars = new Set(shuffle(free).slice(0, 3).map(p => p.join()));
    mzUI(M.door ? '🔑 Find the key to open the 🔒 door!' : 'Collect ⭐ and reach 🎯');
    mzDraw();
  }
  function mzUI(msg) {
    $('mMoves').textContent = M.moves;
    $('mLevel').textContent = (M.lvl + 1) + ' / 4';
    $('mStatus').textContent = msg + '  ⭐ ' + M.got + '/3';
  }
  function mzDraw() {
    const n = M.g.length, b = $('mBoard');
    b.style.gridTemplateColumns = `repeat(${n},26px)`; b.style.gridTemplateRows = `repeat(${n},26px)`;
    let h = '';
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      let cl = 'm-cell ' + (M.g[y][x] ? 'm-wall' : 'm-path'), t = '';
      if (x === M.p[0] && y === M.p[1]) cl += ' m-player';
      else if (x === M.goal[0] && y === M.goal[1]) cl += ' m-goal';
      else if (M.door && M.door[0] === x && M.door[1] === y) t = '🔒';
      else if (M.key && !M.hasKey && M.key[0] === x && M.key[1] === y) t = '🔑';
      else if (M.stars.has(x + ',' + y)) t = '⭐';
      h += `<div class="${cl}">${t}</div>`;
    }
    b.innerHTML = h;
  }
  function mzMove(dx, dy) {
    if (M.locked || cur !== 2) return;
    const x = M.p[0] + dx, y = M.p[1] + dy;
    if (!M.g[y] || M.g[y][x] !== 0) return;
    if (M.door && M.door[0] === x && M.door[1] === y) {
      if (!M.hasKey) { mzUI('🔒 Locked! Find the 🔑 first'); return; }
      M.door = null;
    }
    M.p = [x, y]; M.moves++;
    let msg = M.door ? '🔑 Find the key to open the 🔒 door!' : 'Keep going!';
    if (M.stars.delete(x + ',' + y)) { M.got++; M.total++; msg = '⭐ Star collected!'; }
    if (M.key && !M.hasKey && M.key[0] === x && M.key[1] === y) { M.hasKey = true; msg = '🔑 Got the key! Head for the 🔒'; }
    if (x === M.goal[0] && y === M.goal[1]) {
      M.locked = true; mzUI(M.lvl === 3 ? '🏆 All mazes done! Total ⭐ ' + M.total : '🎉 Level cleared!'); mzDraw();
      if (M.lvl < 3) timers.mz = setTimeout(() => { M.lvl++; mzLoad(); }, 1200);
      return;
    }
    mzUI(msg); mzDraw();
  }
  $('mUp').onclick = () => mzMove(0, -1); $('mDown').onclick = () => mzMove(0, 1);
  $('mLeft').onclick = () => mzMove(-1, 0); $('mRight').onclick = () => mzMove(1, 0);
  $('mRestartBtn').onclick = () => { clearTimeout(timers.mz); mzRestart(); };
  document.addEventListener('keydown', e => {
    if (cur !== 2) return;
    const m = { ArrowUp: [0, -1], w: [0, -1], ArrowDown: [0, 1], s: [0, 1], ArrowLeft: [-1, 0], a: [-1, 0], ArrowRight: [1, 0], d: [1, 0] }[e.key];
    if (m) { e.preventDefault(); mzMove(...m); }
  });

  /* ======================= 3. SEQUENCE MEMORY ======================= */
  const Q = { seq: [], pos: 0, ok: false, score: 0, run: 0 };
  const tiles = [...document.querySelectorAll('#qGrid .seq-box')];
  async function qFlash(i, ms) { tiles[i].classList.add('lit'); await sleep(ms); tiles[i].classList.remove('lit'); await sleep(160); }
  function qInit() { Q.run++; Q.seq = []; Q.score = 0; Q.ok = false; $('qScore').textContent = 0; $('qLen').textContent = 1; $('qStatus').textContent = 'Click Start'; $('qBtn').textContent = '▶ Start Sequence'; }
  async function qNext() {
    const id = ++Q.run; Q.ok = false; Q.seq.push(ri(0, 8));
    $('qLen').textContent = Q.seq.length; $('qStatus').textContent = 'Watch...';
    await sleep(600);
    for (const i of Q.seq) { if (id !== Q.run) return; await qFlash(i, 450); }
    if (id !== Q.run) return;
    Q.ok = true; Q.pos = 0; $('qStatus').textContent = 'Your turn!';
  }
  $('qBtn').onclick = () => { Q.seq = []; Q.score = 0; $('qScore').textContent = 0; $('qBtn').textContent = '🔄 Restart'; qNext(); };
  tiles.forEach((t, i) => t.addEventListener('click', async () => {
    if (!Q.ok) return;
    t.classList.add('lit'); setTimeout(() => t.classList.remove('lit'), 200);
    if (i === Q.seq[Q.pos]) {
      Q.pos++;
      if (Q.pos === Q.seq.length) { Q.ok = false; Q.score++; $('qScore').textContent = Q.score; $('qStatus').textContent = 'Nice! ✅'; timers.q = setTimeout(qNext, 800); }
    } else { Q.ok = false; $('qStatus').textContent = '❌ Wrong! Final length ' + Q.seq.length; $('qBtn').textContent = '▶ Try Again'; }
  }));

  /* ======================= 4. FALLING SHAPES ======================= */
  const FC = { green: '#2E9E5B', red: '#E0454F', blue: '#3D7BE0', yellow: '#F2C230', purple: '#8E5BD0', orange: '#F08A2C' };
  const KINDS = ['circle', 'square', 'triangle', 'star'];
  const F = { run: false, shapes: [], score: 0, miss: 0, t: 60, last: 0, spawn: 0, raf: 0 };
  const fcv = $('fallCanvas'), fx = fcv.getContext('2d');
  function drawShape(s) {
    fx.fillStyle = FC[s.color]; fx.strokeStyle = 'rgba(0,0,0,.18)'; fx.lineWidth = 2; fx.beginPath();
    const { x, y, r } = s;
    if (s.kind === 'circle') fx.arc(x, y, r, 0, 7);
    else if (s.kind === 'square') fx.rect(x - r, y - r, 2 * r, 2 * r);
    else if (s.kind === 'triangle') { fx.moveTo(x, y - r); fx.lineTo(x + r, y + r * .8); fx.lineTo(x - r, y + r * .8); fx.closePath(); }
    else for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * .45 : r * 1.1; fx[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
    if (s.kind === 'star') fx.closePath();
    fx.fill(); fx.stroke();
  }
  function fUI() { $('fScore').textContent = F.score; $('fTime').textContent = Math.max(0, Math.ceil(F.t)) + 's'; $('fMiss').textContent = F.miss; }
  function fBg() { fx.fillStyle = '#FAFCFA'; fx.fillRect(0, 0, 460, 300); }
  function fInit() { F.run = false; cancelAnimationFrame(F.raf); F.shapes = []; F.score = 0; F.miss = 0; F.t = 60; fUI(); fBg(); $('fMsg').textContent = 'Click Start to Begin'; $('fBtn').textContent = '▶ Start Challenge'; }
  function fStart() {
    fInit(); F.run = true; F.last = performance.now(); F.spawn = 0;
    $('fMsg').textContent = 'Click the 🟢 green circle only!'; $('fBtn').textContent = '🔄 Restart';
    F.raf = requestAnimationFrame(fLoop);
  }
  function fLoop(ts) {
    if (!F.run) return;
    const dt = Math.min(.05, (ts - F.last) / 1000); F.last = ts; F.t -= dt; F.spawn -= dt;
    const lvl = 1 + Math.floor(Math.max(0, F.score) / 5), speed = 70 + lvl * 18;
    if (F.spawn <= 0) {
      F.spawn = Math.max(.35, .9 - lvl * .05);
      const good = Math.random() < .28, r = ri(18, 26);
      F.shapes.push(good ? { kind: 'circle', color: 'green', x: rnd(r, 460 - r), y: -r, r, v: speed * rnd(.9, 1.2) }
        : (() => { let k, c; do { k = pick(KINDS); c = pick(Object.keys(FC)); } while (k === 'circle' && c === 'green'); return { kind: k, color: c, x: rnd(r, 460 - r), y: -r, r, v: speed * rnd(.8, 1.2) }; })());
    }
    fBg();
    F.shapes.forEach(s => { s.y += s.v * dt; });
    F.shapes = F.shapes.filter(s => s.y - s.r < 300);
    F.shapes.forEach(drawShape);
    fUI();
    if (F.t <= 0) { F.run = false; $('fMsg').textContent = `⏰ Time up! Score: ${F.score}, Mistakes: ${F.miss}`; $('fBtn').textContent = '▶ Play Again'; return; }
    F.raf = requestAnimationFrame(fLoop);
  }
  function fClick(e) {
    if (!F.run) return;
    const rc = fcv.getBoundingClientRect(), x = (e.clientX - rc.left) * 460 / rc.width, y = (e.clientY - rc.top) * 300 / rc.height;
    for (let i = F.shapes.length - 1; i >= 0; i--) {
      const s = F.shapes[i];
      if (Math.hypot(s.x - x, s.y - y) <= s.r * 1.1) {
        if (s.kind === 'circle' && s.color === 'green') { F.score++; $('fMsg').textContent = '✅ +1'; }
        else if (s.color === 'red') { F.score--; F.miss++; $('fMsg').textContent = '🔴 Red! -1 point'; }
        else { F.miss++; $('fMsg').textContent = '❌ Only the green circle!'; }
        F.shapes.splice(i, 1); fUI(); return;
      }
    }
  }
  fcv.addEventListener('pointerdown', fClick);
  $('fBtn').onclick = fStart;

  /* ======================= 5. TIC-TAC-TOE ======================= */
  const WL = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
  const cells = [...document.querySelectorAll('#tttBoard .ttt-cell')];
  let T = { b: Array(9).fill(null), over: false, busy: false, round: 1, u: 0, a: 0, d: 0 };
  const winLine = b => WL.find(([x, y, z]) => b[x] && b[x] === b[y] && b[x] === b[z]);
  function findMove(b, p) {
    for (const l of WL) { const v = l.map(i => b[i]); if (v.filter(x => x === p).length === 2 && v.includes(null)) return l[v.indexOf(null)]; }
    return -1;
  }
  function tttUI() {
    $('tttRound').textContent = T.round; $('tttUserScore').textContent = T.u; $('tttAiScore').textContent = T.a; $('tttDrawScore').textContent = T.d;
    cells.forEach((c, i) => { c.textContent = T.b[i] || ''; c.className = 'ttt-cell' + (T.b[i] ? ' taken ' + (T.b[i] === 'X' ? 'x-cell' : 'o-cell') : ''); });
  }
  function tttNew() {
    clearTimeout(timers.ttt); T.b = Array(9).fill(null); T.over = false; T.busy = false;
    $('tttStatus').innerHTML = 'Your turn! Place an <b>X</b>.'; tttUI();
  }
  function tttResetAll() { T.round = 1; T.u = T.a = T.d = 0; tttNew(); }
  function tttEnd() {
    const l = winLine(T.b);
    if (l) { T.over = true; if (T.b[l[0]] === 'X') { T.u++; $('tttStatus').innerHTML = '🎉 You win!'; } else { T.a++; $('tttStatus').innerHTML = '🤖 AI wins!'; } tttUI(); l.forEach(i => cells[i].classList.add('win-cell')); }
    else if (!T.b.includes(null)) { T.over = true; T.d++; $('tttStatus').innerHTML = "🤝 It's a draw!"; tttUI(); }
    else return false;
    $('tttRound').textContent = T.round; notice('tttAutoNotice', 1500);
    timers.ttt = setTimeout(() => { T.round++; tttNew(); }, 1500);
    return true;
  }
  function aiMove() {
    const b = T.b, empty = b.map((v, i) => v ? -1 : i).filter(i => i >= 0);
    let m = findMove(b, 'O'); if (m < 0) m = findMove(b, 'X');
    if (m < 0 && Math.random() < .25) m = pick(empty);
    if (m < 0 && !b[4]) m = 4;
    if (m < 0) { const co = [0, 2, 6, 8].filter(i => !b[i]); if (co.length) m = pick(co); }
    if (m < 0) m = pick(empty);
    b[m] = 'O'; T.busy = false; tttUI();
    if (!tttEnd()) $('tttStatus').innerHTML = 'Your turn! Place an <b>X</b>.';
  }
  cells.forEach((c, i) => c.addEventListener('click', () => {
    if (T.over || T.busy || T.b[i]) return;
    T.b[i] = 'X'; tttUI();
    if (tttEnd()) return;
    T.busy = true; $('tttStatus').textContent = 'AI is thinking...';
    timers.ai = setTimeout(aiMove, 450);
  }));
  $('tttRestartBtn').onclick = () => { if (T.over) T.round++; clearTimeout(timers.ai); tttNew(); };
  $('tttResetMatchBtn').onclick = tttResetAll;

  /* ======================= 6. MEMORY MATCH ======================= */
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
        else { memUI('🏆 All levels complete!'); timers.mem = setTimeout(memRestart, 3000); }
      }
    } else {
      MM.lock = true; memUI('Not a match');
      timers.mem = setTimeout(() => { [a, c].forEach(x => { x.classList.remove('flipped'); x.textContent = ''; }); MM.lock = false; }, 800);
    }
  }
  $('memRestartBtn').onclick = memRestart;

  /* ======================= 7. CONNECT THE DOTS (ANIMALS) ======================= */
  const E = (c, x, y, r, col = '#222') => { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
  const EL = (c, x, y, rx, ry, rot, col) => { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, 7); c.fill(); };
  const P = (c, pts, col) => { c.fillStyle = col; c.beginPath(); pts.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x, y)); c.closePath(); c.fill(); };
  const L = (c, pts, w = 2.5, col = '#333') => { c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath(); pts.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x, y)); c.stroke(); };
  const eyes = (c, list, r = 9) => list.forEach(([x, y]) => { E(c, x, y, r, '#fff'); E(c, x + 1, y + 1, r * .55); E(c, x - 1, y - 1, r * .2, '#fff'); });

  const ANIMALS = [
    { name: '🐱 Cat', fill: '#F4A261', pts: [[90, 70], [125, 105], [215, 105], [250, 70], [262, 130], [270, 180], [245, 225], [200, 248], [140, 248], [95, 225], [70, 180], [78, 130]],
      face: c => { P(c, [[98, 85], [120, 102], [105, 108]], '#F8B8C4'); P(c, [[242, 85], [220, 102], [235, 108]], '#F8B8C4'); eyes(c, [[135, 160], [205, 160]]); P(c, [[160, 183], [180, 183], [170, 195]], '#E87A90'); L(c, [[170, 195], [170, 203], [155, 211]]); L(c, [[170, 203], [185, 211]]); L(c, [[110, 190], [60, 180]], 2, '#555'); L(c, [[110, 200], [60, 205]], 2, '#555'); L(c, [[230, 190], [280, 180]], 2, '#555'); L(c, [[230, 200], [280, 205]], 2, '#555'); } },
    { name: '🐶 Dog', fill: '#D9B88F', pts: [[130, 60], [210, 60], [232, 90], [275, 100], [292, 170], [258, 180], [245, 225], [205, 252], [135, 252], [95, 225], [82, 180], [48, 170], [65, 100], [108, 90]],
      face: c => { P(c, [[65, 100], [108, 90], [95, 170], [48, 170]], '#8B5E3C'); P(c, [[232, 90], [275, 100], [292, 170], [245, 170]], '#8B5E3C'); E(c, 170, 200, 34, '#F6E7CF'); eyes(c, [[140, 135], [200, 135]]); EL(c, 170, 182, 13, 9, 0, '#222'); L(c, [[170, 190], [170, 208]]); L(c, [[170, 208], [155, 214]]); L(c, [[170, 208], [185, 214]]); EL(c, 170, 222, 8, 9, 0, '#F28BA0'); } },
    { name: '🐘 Elephant', fill: '#A9B7C6', pts: [[150, 50], [190, 50], [225, 72], [280, 55], [308, 115], [292, 180], [245, 172], [225, 205], [214, 236], [220, 268], [184, 268], [176, 234], [135, 205], [95, 172], [48, 180], [32, 115], [60, 55], [112, 72]],
      face: c => { P(c, [[52, 165], [44, 118], [66, 80], [92, 110], [88, 160]], '#E7B8C4'); P(c, [[288, 165], [296, 118], [274, 80], [248, 110], [252, 160]], '#E7B8C4'); eyes(c, [[140, 125], [200, 125]], 8); L(c, [[180, 195], [216, 195]], 2, '#7C8B9B'); L(c, [[180, 215], [216, 215]], 2, '#7C8B9B'); L(c, [[182, 240], [214, 240]], 2, '#7C8B9B'); E(c, 125, 160, 10, 'rgba(255,140,160,.4)'); E(c, 215, 160, 10, 'rgba(255,140,160,.4)'); } },
    { name: '🐰 Bunny', fill: '#EFE6EA', pts: [[120, 25], [148, 30], [158, 95], [182, 95], [192, 30], [220, 25], [235, 105], [262, 160], [252, 220], [210, 255], [130, 255], [88, 220], [78, 160], [105, 105]],
      face: c => { P(c, [[128, 40], [146, 42], [152, 88], [134, 90]], '#F8B8C4'); P(c, [[194, 42], [212, 40], [224, 90], [190, 88]], '#F8B8C4'); eyes(c, [[140, 165], [200, 165]]); E(c, 110, 195, 12, 'rgba(255,140,160,.4)'); E(c, 230, 195, 12, 'rgba(255,140,160,.4)'); E(c, 170, 195, 6, '#E87A90'); L(c, [[170, 201], [170, 210]]); L(c, [[170, 210], [160, 216]]); L(c, [[170, 210], [180, 216]]); c.fillStyle = '#fff'; c.fillRect(163, 213, 14, 16); c.strokeStyle = '#999'; c.lineWidth = 1.5; c.strokeRect(163, 213, 14, 16); L(c, [[170, 213], [170, 229]], 1.5, '#999'); } },
    { name: '🐟 Fish', fill: '#FF9F4A', pts: [[40, 140], [85, 100], [140, 75], [200, 85], [245, 120], [290, 80], [272, 140], [290, 200], [245, 162], [200, 195], [140, 205], [85, 180]],
      face: c => { P(c, [[165, 80], [190, 84], [195, 195], [170, 200]], 'rgba(255,255,255,.55)'); eyes(c, [[90, 130]]); L(c, [[125, 108], [138, 140], [125, 172]], 2.5, '#C96F1F'); L(c, [[40, 140], [64, 144]]); L(c, [[215, 130], [225, 140], [215, 150]], 2, '#C96F1F'); L(c, [[235, 150], [245, 160]], 2, '#C96F1F'); } },
    { name: '🦆 Duck', fill: '#FFD54A', pts: [[100, 60], [140, 50], [168, 80], [170, 120], [210, 135], [265, 115], [280, 175], [255, 220], [190, 245], [125, 235], [92, 200], [112, 162], [98, 125], [45, 112], [84, 92]],
      face: c => { P(c, [[98, 123], [45, 112], [84, 92]], '#FF8A3D'); EL(c, 200, 185, 50, 30, -.3, '#F2B600'); eyes(c, [[112, 80]], 7); E(c, 130, 108, 8, 'rgba(255,140,160,.45)'); L(c, [[185, 190], [225, 175]], 2, '#C58A00'); } },
    { name: '🦉 Owl', fill: '#A67C52', pts: [[95, 40], [128, 68], [170, 78], [212, 68], [245, 40], [270, 110], [275, 190], [250, 245], [170, 262], [90, 245], [65, 190], [70, 110]],
      face: c => { EL(c, 170, 210, 52, 48, 0, '#E7CFA6'); [[150, 200], [170, 200], [190, 200], [160, 220], [180, 220]].forEach(([x, y]) => L(c, [[x - 7, y - 5], [x, y + 3], [x + 7, y - 5]], 2, '#A67C52')); E(c, 130, 125, 30, '#D9B382'); E(c, 210, 125, 30, '#D9B382'); E(c, 130, 125, 24, '#fff'); E(c, 210, 125, 24, '#fff'); E(c, 130, 125, 12); E(c, 210, 125, 12); E(c, 126, 120, 4, '#fff'); E(c, 206, 120, 4, '#fff'); P(c, [[160, 150], [180, 150], [170, 172]], '#FF8A3D'); } }
  ];
  const dc = $('dotsCanvas'), dx = dc.getContext('2d');
  let D = { i: 0, next: 0, done: false };
  function dLoad(i) {
    clearTimeout(timers.dots);
    D = { i: (i + ANIMALS.length) % ANIMALS.length, next: 0, done: false };
    const a = ANIMALS[D.i];
    $('dotsPicNum').textContent = (D.i + 1) + '/' + ANIMALS.length; $('dotsShapeTitle').textContent = a.name; $('dotsTotalNum').textContent = a.pts.length;
    dUI('Click dot 1 to start'); dRender();
  }
  function dUI(s) { const a = ANIMALS[D.i]; $('dotsNextNum').textContent = Math.min(D.next + 1, a.pts.length); $('dotsStatus').textContent = s; }
  function dRender() {
    const a = ANIMALS[D.i], c = dx; c.clearRect(0, 0, 340, 280);
    if (D.done) {
      c.beginPath(); a.pts.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x, y)); c.closePath();
      c.fillStyle = a.fill; c.fill(); c.strokeStyle = '#3F5E52'; c.lineWidth = 4; c.lineJoin = 'round'; c.stroke();
      a.face(c); return;
    }
    if (D.next > 1) L(c, a.pts.slice(0, D.next), 3, '#87A99C');
    a.pts.forEach(([x, y], i) => {
      const done = i < D.next, nxt = i === D.next;
      c.beginPath(); c.arc(x, y, nxt ? 12 : 10, 0, 7);
      c.fillStyle = done ? '#87A99C' : nxt ? '#3F5E52' : '#fff'; c.fill();
      c.lineWidth = 2; c.strokeStyle = nxt ? '#2C423A' : '#87A99C'; c.stroke();
      c.fillStyle = done || nxt ? '#fff' : '#3F5E52'; c.font = 'bold 10px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(i + 1, x, y + .5);
    });
  }
  dc.addEventListener('pointerdown', e => {
    if (D.done) return;
    const rc = dc.getBoundingClientRect(), x = (e.clientX - rc.left) * 340 / rc.width, y = (e.clientY - rc.top) * 280 / rc.height;
    const a = ANIMALS[D.i], [px, py] = a.pts[D.next];
    if (Math.hypot(px - x, py - y) <= 16) {
      D.next++;
      if (D.next === a.pts.length) {
        D.done = true; dUI('Yay! 🎉'); dRender(); notice('dotsAutoNotice', 2400);
        timers.dots = setTimeout(() => dLoad(D.i + 1), 2500);
      } else { dUI('Great! Dot ' + (D.next + 1) + ' next'); dRender(); }
    } else dUI('Find dot ' + (D.next + 1));
  });
  $('dotsPrevPicBtn').onclick = () => dLoad(D.i - 1);
  $('dotsNextPicBtn').onclick = () => dLoad(D.i + 1);
  $('dotsRestartBtn').onclick = () => dLoad(D.i);

  /* ======================= 8. FLOW ART ======================= */
  const fc = $('flowCanvas'), fl = fc.getContext('2d');
  const FL = { parts: [], theme: 'rainbow', hue: 0, raf: 0, last: null, moved: 0 };
  const THEMES = {
    rainbow: { n: '🌈 Rainbow Prism', c: () => `hsl(${(FL.hue += 4) % 360},95%,60%)` },
    neon: { n: '🌌 Neon Glow', c: () => pick(['#00F5FF', '#FF2BD6', '#7CFF4D', '#FFE600']) },
    aurora: { n: '❄️ Aurora Borealis', c: () => `hsl(${ri(130, 280)},85%,65%)` },
    sunset: { n: '🌅 Sunset Flame', c: () => `hsl(${ri(0, 50)},100%,${ri(50, 65)}%)` },
    sage: { n: '🌿 Sage Zen', c: () => pick(['#B8D0C5', '#87A99C', '#DDEBE3', '#6F9A89']) }
  };
  function flowClear() { fl.globalCompositeOperation = 'source-over'; fl.fillStyle = '#111A16'; fl.fillRect(0, 0, 460, 280); FL.parts = []; }
  function spawn(x, y, n = 3, burst = false) {
    for (let i = 0; i < n && FL.parts.length < 900; i++) {
      const a = rnd(0, 6.28), v = burst ? rnd(1, 4) : rnd(.1, .9);
      FL.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: rnd(2, 5), life: 1, decay: rnd(.008, .018), col: THEMES[FL.theme].c() });
    }
  }
  function flowLoop() {
    fl.globalCompositeOperation = 'source-over'; fl.fillStyle = 'rgba(17,26,22,0.18)'; fl.fillRect(0, 0, 460, 280);
    fl.globalCompositeOperation = 'lighter';
    FL.parts.forEach(p => { p.x += p.vx; p.y += p.vy; p.vx *= .985; p.vy *= .985; p.life -= p.decay; fl.globalAlpha = Math.max(0, p.life); fl.fillStyle = p.col; fl.beginPath(); fl.arc(p.x, p.y, p.r * p.life + .5, 0, 7); fl.fill(); });
    fl.globalAlpha = 1;
    FL.parts = FL.parts.filter(p => p.life > 0);
    $('flowParticleCount').textContent = FL.parts.length;
    $('flowMoveStatus').textContent = Date.now() - FL.moved < 300 ? 'Painting ✨' : 'Move mouse to paint';
    FL.raf = requestAnimationFrame(flowLoop);
  }
  function flowStart() { cancelAnimationFrame(FL.raf); flowClear(); FL.last = null; FL.raf = requestAnimationFrame(flowLoop); }
  function flowPos(e) { const r = fc.getBoundingClientRect(); return [(e.clientX - r.left) * 460 / r.width, (e.clientY - r.top) * 280 / r.height]; }
  fc.addEventListener('pointermove', e => {
    const [x, y] = flowPos(e); FL.moved = Date.now();
    if (FL.last) {
      const d = Math.hypot(x - FL.last[0], y - FL.last[1]), steps = Math.max(1, Math.floor(d / 6));
      for (let i = 1; i <= steps; i++) spawn(FL.last[0] + (x - FL.last[0]) * i / steps, FL.last[1] + (y - FL.last[1]) * i / steps, 2);
    } else spawn(x, y, 3);
    FL.last = [x, y];
  });
  fc.addEventListener('pointerdown', e => { const [x, y] = flowPos(e); spawn(x, y, 25, true); FL.moved = Date.now(); });
  fc.addEventListener('pointerleave', () => { FL.last = null; });
  document.querySelectorAll('.btn-palette').forEach(b => b.addEventListener('click', () => {
    document.querySelectorAll('.btn-palette').forEach(x => x.classList.remove('active')); b.classList.add('active');
    FL.theme = b.dataset.theme; $('flowThemeName').textContent = THEMES[FL.theme].n;
  }));
  $('flowClearBtn').onclick = flowClear;
  $('flowBurstBtn').onclick = () => spawn(230, 140, 120, true);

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