'use strict';

(() => {
  const Engine = globalThis.MonoDropEngine;
  const AudioFx = globalThis.MonoDropAudio;
  const el = id => document.getElementById(id);

  const STORAGE = {
    lang: 'mono-drop.language',
    theme: 'mono-drop.theme',
    muted: 'mono-drop.muted',
    bestPrefix: 'mono-drop.best.',
    recent: 'mono-drop.recent'
  };

  const language = el('language');
  const dialog = document.querySelector('dialog');
  const toast = el('toast');
  let toastTimer = 0;

  function showToast(message, durationMs = 1800) {
    if (!toast) return;
    clearTimeout(toastTimer);
    toast.textContent = String(message ?? '');
    if (typeof toast.showPopover === 'function') {
      try { if (toast.matches(':popover-open')) toast.hidePopover(); } catch {}
      try { toast.showPopover(); } catch {}
    }
    toast.classList.add('show');
    toastTimer = setTimeout(() => {
      toast.classList.remove('show');
      if (typeof toast.hidePopover === 'function') {
        try { if (toast.matches(':popover-open')) toast.hidePopover(); } catch {}
      }
    }, durationMs);
  }

  let choice = matchLanguage(new URLSearchParams(location.search).get('lang'));
  try { choice ||= matchLanguage(localStorage.getItem(STORAGE.lang)); } catch {}
  el('version').textContent = RELEASE;
  language.add(new Option('', 'auto'));
  for (const [code, text] of Object.entries(messages)) {
    language.add(new Option(text.name, code));
  }

  function currentT() {
    const code = choice || detectLanguage(navigator.languages, navigator.language);
    return { code, t: messages[code] || messages.en };
  }
  function readStore(key, fallback = '') {
    try { const v = localStorage.getItem(key); return v === null ? fallback : v; } catch { return fallback; }
  }
  function writeStore(key, val) { try { localStorage.setItem(key, String(val)); } catch {} }

  let theme = readStore(STORAGE.theme, 'geo') === 'lcd' ? 'lcd' : 'geo';
  let muted = readStore(STORAGE.muted, '0') === '1';
  AudioFx.setMuted(muted);

  function bestKey(mode, seed) { return STORAGE.bestPrefix + (mode === 'daily' ? 'daily.' + seed : mode); }
  function getBest(mode, seed) { return Math.max(0, parseInt(readStore(bestKey(mode, seed), '0'), 10) || 0); }
  function saveBest(mode, seed, score) {
    if (score > getBest(mode, seed)) { writeStore(bestKey(mode, seed), score); return true; }
    return false;
  }
  function getRecentRuns() {
    try { const arr = JSON.parse(readStore(STORAGE.recent, '[]')); return Array.isArray(arr) ? arr.slice(0, 5) : []; } catch { return []; }
  }
  function logRun(entry) {
    const list = getRecentRuns();
    list.unshift(entry);
    try { localStorage.setItem(STORAGE.recent, JSON.stringify(list.slice(0, 5))); } catch {}
  }

  const urlParams = new URLSearchParams(location.search);
  const paramMode = ['zen', 'arcade', 'daily'].includes(urlParams.get('mode')) ? urlParams.get('mode') : 'arcade';
  const paramSeed = urlParams.get('seed') || '';
  const paramTarget = Math.max(0, parseInt(urlParams.get('target') || '0', 10) || 0);

  let state = Engine.createGame({
    mode: paramSeed ? 'daily' : paramMode,
    seed: paramSeed || undefined,
    targetScore: paramTarget
  });
  let isNewBest = false;

  globalThis.webAppCanReload = () => state.pieces === 0 || state.status === 'gameover';

  function applyTheme() {
    document.body.dataset.theme = theme;
    el('themeToggle').textContent = theme === 'lcd' ? 'LCD' : 'GEO';
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute('content', theme === 'lcd' ? '#d9dfc9' : '#f5f3ec');
  }
  function applyMuteUI() {
    el('muteBtn').setAttribute('aria-pressed', String(muted));
    el('iconSoundOn').hidden = muted;
    el('iconSoundOff').hidden = !muted;
  }

  function renderRecentRuns() {
    const { t } = currentT();
    const listEl = el('recentList');
    const emptyEl = el('recentEmpty');
    const runs = getRecentRuns();
    listEl.textContent = '';
    emptyEl.hidden = runs.length > 0;
    for (const r of runs) {
      const li = document.createElement('li');
      const left = document.createElement('span');
      left.className = 'recent-tag';
      left.textContent = t[r.mode] || r.mode;
      const right = document.createElement('strong');
      right.className = 'num';
      right.dir = 'ltr';
      right.textContent = `${r.score} · L${r.lines}`;
      li.append(left, right);
      listEl.append(li);
    }
  }

  function getColors() {
    if (theme === 'lcd') {
      return {
        bg: '#b4c096', grid: 'rgba(30,39,27,0.10)', ghost: 'rgba(30,39,27,0.24)',
        fills: ['#1e271b', '#1e271b', '#1e271b', '#1e271b', '#1e271b', '#1e271b', '#1e271b', '#1e271b'],
        inner: '#b4c096'
      };
    }
    return {
      bg: '#1c2023', grid: 'rgba(245,243,236,0.08)', ghost: 'rgba(245,243,236,0.20)',
      fills: ['#e8e6dc', '#49a078', '#5c7fa3', '#d99b26', '#c96b59', '#8b6e99', '#d9534f', '#68c39f'],
      inner: '#1c2023'
    };
  }

  function drawMiniShape(canvasEl, shapeIdx) {
    if (!canvasEl) return;
    const c = canvasEl.getContext('2d');
    const pal = getColors();
    c.fillStyle = pal.bg;
    c.fillRect(0, 0, canvasEl.width, canvasEl.height);
    if (shapeIdx < 0 || !Engine.SHAPES[shapeIdx]) return;
    const shape = Engine.SHAPES[shapeIdx];
    const xs = shape.cells.map(p => p[0]);
    const ys = shape.cells.map(p => p[1]);
    const minX = Math.min(...xs), maxX = Math.max(...xs);
    const minY = Math.min(...ys), maxY = Math.max(...ys);
    const cols = maxX - minX + 1;
    const rows = maxY - minY + 1;
    const sz = Math.min(Math.floor((canvasEl.width - 8) / cols), Math.floor((canvasEl.height - 6) / rows), 14);
    const ox = Math.floor((canvasEl.width - cols * sz) / 2);
    const oy = Math.floor((canvasEl.height - rows * sz) / 2);
    c.fillStyle = pal.fills[(shape.id - 1) % pal.fills.length];
    for (const [x, y] of shape.cells) {
      c.fillRect(ox + (x - minX) * sz + 1, oy + (y - minY) * sz + 1, sz - 2, sz - 2);
    }
  }

  const canvas = el('board');
  const ctx = canvas.getContext('2d');

  function drawCell(c, col, row, sz, id, pal, isGhost = false) {
    const x = col * sz + 2;
    const y = row * sz + 2;
    const s = sz - 4;
    if (isGhost) {
      c.strokeStyle = pal.ghost;
      c.lineWidth = 2;
      c.strokeRect(x + 1, y + 1, s - 2, s - 2);
      return;
    }
    c.fillStyle = pal.fills[(id - 1) % pal.fills.length];
    c.fillRect(x, y, s, s);
    c.strokeStyle = pal.inner;
    c.lineWidth = 1.5;
    c.strokeRect(x + 3, y + 3, s - 6, s - 6);
  }

  function renderBoard() {
    const w = canvas.width;
    const h = canvas.height;
    const sz = w / Engine.COLS;
    const pal = getColors();

    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = pal.grid;
    ctx.lineWidth = 1;
    for (let col = 1; col < Engine.COLS; col++) {
      ctx.beginPath(); ctx.moveTo(col * sz, 0); ctx.lineTo(col * sz, h); ctx.stroke();
    }
    for (let row = 1; row < Engine.ROWS; row++) {
      ctx.beginPath(); ctx.moveTo(0, row * sz); ctx.lineTo(w, row * sz); ctx.stroke();
    }

    for (let r = 0; r < Engine.ROWS; r++) {
      for (let c = 0; c < Engine.COLS; c++) {
        const id = state.grid[r * Engine.COLS + c];
        if (id > 0) drawCell(ctx, c, r, sz, id, pal);
      }
    }

    if (state.active) {
      for (const g of Engine.getGhostCells(state)) {
        if (g.r >= 0) drawCell(ctx, g.c, g.r, sz, g.id, pal, true);
      }
      for (const a of Engine.getPieceCells(state.active)) {
        if (a.r >= 0) drawCell(ctx, a.c, a.r, sz, a.id, pal);
      }
    }

    drawMiniShape(el('nextCanvas'), state.nextShapeIdx);
    drawMiniShape(el('mNextCanvas'), state.nextShapeIdx);
    drawMiniShape(el('holdCanvas'), state.holdShapeIdx);
    drawMiniShape(el('mHoldCanvas'), state.holdShapeIdx);
  }

  function syncUI() {
    const { t } = currentT();
    const best = Math.max(state.score, getBest(state.mode, state.seed));

    el('scoreVal').textContent = String(state.score);
    el('bestVal').textContent = String(best);
    el('linesVal').textContent = String(state.lines);
    el('levelBadge').textContent = `LV ${state.level}`;

    el('mScoreVal').textContent = String(state.score);
    el('mLinesVal').textContent = String(state.lines);

    for (const [id, m] of [['modeArcade', 'arcade'], ['modeZen', 'zen'], ['modeDaily', 'daily']]) {
      const active = state.mode === m;
      el(id).classList.toggle('active', active);
      el(id).setAttribute('aria-pressed', String(active));
    }
    el('seedTag').textContent = state.seed;

    const banner = el('challengeBanner');
    if (state.targetScore > 0) {
      banner.hidden = false;
      el('challengeTargetVal').textContent = String(state.targetScore);
    } else {
      banner.hidden = true;
    }

    const pauseDisabled = state.mode === 'zen' || state.status === 'gameover';
    el('pauseBtn').disabled = pauseDisabled;
    el('pauseBtn').textContent = state.status === 'paused' ? t.resume : t.pause;
    el('mPauseBtn').disabled = pauseDisabled;
    el('btnHold').disabled = state.holdUsed || state.status !== 'playing';

    el('stageOverlay').hidden = state.status === 'playing';
    el('panelPaused').hidden = state.status !== 'paused';
    el('panelGameOver').hidden = state.status !== 'gameover';

    if (state.status === 'gameover') {
      el('newBestBadge').hidden = !isNewBest;
      el('finalScoreVal').textContent = String(state.score);
      el('finalLinesVal').textContent = String(state.lines);
      el('finalComboVal').textContent = `×${Math.max(1, state.maxCombo)}`;
      el('finalLevelVal').textContent = String(state.level);
      const out = el('targetOutcome');
      if (state.targetScore > 0) {
        out.hidden = false;
        out.textContent = state.score >= state.targetScore ? (t.targetBeaten || 'Target beaten!') : (t.targetMissed || 'Below target — try again');
      } else {
        out.hidden = true;
      }
    }
    renderBoard();
  }

  function translate() {
    const { code, t } = currentT();
    document.documentElement.lang = code;
    document.documentElement.dir = code === 'ar' ? 'rtl' : 'ltr';
    document.title = t.appTitle || 'Mono Drop';
    language.options[0].textContent = t.auto;
    language.value = choice || 'auto';
    for (const id of ['language', 'help', 'close']) {
      if (el(id) && t[id]) el(id).setAttribute('aria-label', t[id]);
    }
    for (const node of document.querySelectorAll('[data-text]')) {
      const key = node.dataset.text;
      if (t[key] !== undefined) node.textContent = t[key];
    }
    const moreApps = el('moreApps');
    if (moreApps) moreApps.setAttribute('aria-label', t.moreAppsAria);
    const fb = el('feedback');
    if (fb) {
      const ver = typeof RELEASE === 'string' ? RELEASE : '';
      const params = new URLSearchParams({ app: 'mono-drop', v: ver, lang: code });
      fb.setAttribute('href', 'https://peterkuo.github.io/webApps/feedback/?' + params.toString());
    }
    renderRecentRuns();
    syncUI();
  }

  language.onchange = () => {
    choice = matchLanguage(language.value);
    try {
      if (choice) localStorage.setItem(STORAGE.lang, choice);
      else localStorage.removeItem(STORAGE.lang);
    } catch {}
    if (location.protocol !== 'file:') {
      const url = new URL(location.href);
      url.searchParams.delete('lang');
      history.replaceState(null, '', url);
    }
    translate();
  };
  window.addEventListener('languagechange', () => { if (!choice) translate(); });

  function onLocked(res) {
    if (!res || !res.locked) return;
    if (res.cleared > 0) AudioFx.clear(res.cleared);
    else AudioFx.drop();
    if (state.score > getBest(state.mode, state.seed)) {
      isNewBest = saveBest(state.mode, state.seed, state.score) || isNewBest;
    }
    if (res.gameOver) {
      AudioFx.gameOver();
      logRun({ mode: state.mode, score: state.score, lines: state.lines, seed: state.seed });
      renderRecentRuns();
    }
    syncUI();
  }

  function handleRestart(modeOverride = null) {
    const mode = modeOverride || state.mode;
    const seed = mode === 'daily' ? (paramSeed || Engine.todaySeed()) : undefined;
    isNewBest = false;
    state = Engine.createGame({ mode, seed, targetScore: mode === 'daily' ? paramTarget : 0 });
    syncUI();
  }

  function handlePauseToggle() {
    if (state.mode === 'zen' || state.status === 'gameover') return;
    state.status = state.status === 'paused' ? 'playing' : 'paused';
    syncUI();
  }

  async function handleShare() {
    const { t } = currentT();
    const displayScore = state.score > 0 ? state.score : getBest(state.mode, state.seed);
    let url = '';
    if (/^https?:$/.test(location.protocol)) {
      const u = new URL(location.origin + location.pathname);
      u.searchParams.set('mode', state.mode);
      u.searchParams.set('seed', state.seed);
      if (displayScore > 0) u.searchParams.set('target', String(displayScore));
      url = u.toString();
    }
    const title = t.appTitle || 'Mono Drop';
    const text = displayScore > 0
      ? `${title} (${t[state.mode] || state.mode}) — ${t.score}: ${displayScore} · ${t.lines}: ${state.lines}`
      : `${title} — 8×16 Polyomino`;
    const summary = url ? `${text}\n${url}` : text;
    if (typeof navigator.share === 'function') {
      try { await navigator.share(url ? { title, text, url } : { title, text }); return; } catch (err) { if (err?.name === 'AbortError') return; }
    }
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      try { await navigator.clipboard.writeText(summary); showToast(t.shareCopied); return; } catch {}
    }
    try {
      const area = document.createElement('textarea');
      area.value = summary;
      area.setAttribute('readonly', '');
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.append(area);
      area.select();
      const ok = document.execCommand('copy');
      area.remove();
      showToast(ok ? t.shareCopied : t.shareFailed);
    } catch { showToast(t.shareFailed); }
  }

  el('help').onclick = () => { if (state.mode !== 'zen' && state.status === 'playing') { state.status = 'paused'; syncUI(); } dialog.showModal(); };
  el('themeToggle').onclick = () => { theme = theme === 'geo' ? 'lcd' : 'geo'; writeStore(STORAGE.theme, theme); applyTheme(); renderBoard(); };
  el('muteBtn').onclick = () => { muted = !muted; AudioFx.setMuted(muted); writeStore(STORAGE.muted, muted ? '1' : '0'); applyMuteUI(); };
  el('modeArcade').onclick = () => handleRestart('arcade');
  el('modeZen').onclick = () => handleRestart('zen');
  el('modeDaily').onclick = () => handleRestart('daily');
  el('pauseBtn').onclick = () => handlePauseToggle();
  el('mPauseBtn').onclick = () => handlePauseToggle();
  el('resumeBtn').onclick = () => handlePauseToggle();
  el('restartBtn').onclick = () => handleRestart();
  el('overlayRestartBtn').onclick = () => handleRestart();
  el('retryBtn').onclick = () => handleRestart();
  el('share').onclick = () => handleShare();
  el('overlayShareBtn').onclick = () => handleShare();

  function handleHoldAction() {
    if (!Engine.hold(state)) return;
    if (state.status === 'gameover') {
      isNewBest = saveBest(state.mode, state.seed, state.score) || isNewBest;
      AudioFx.gameOver();
      logRun({ mode: state.mode, score: state.score, lines: state.lines, seed: state.seed });
      renderRecentRuns();
    } else {
      AudioFx.rotate();
    }
    syncUI();
  }

  el('btnLeft').onclick = () => { if (Engine.moveHorizontal(state, -1)) { AudioFx.move(); renderBoard(); } };
  el('btnRight').onclick = () => { if (Engine.moveHorizontal(state, 1)) { AudioFx.move(); renderBoard(); } };
  el('btnRotate').onclick = () => { if (Engine.rotate(state, 1)) { AudioFx.rotate(); renderBoard(); } };
  el('btnHold').onclick = () => handleHoldAction();
  el('btnDrop').onclick = () => { onLocked(Engine.hardDrop(state)); };

  window.addEventListener('keydown', e => {
    if (dialog.open) return;
    if (e.target && ['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target.tagName)) return;
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') { e.preventDefault(); if (Engine.moveHorizontal(state, -1)) { AudioFx.move(); renderBoard(); } }
    else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') { e.preventDefault(); if (Engine.moveHorizontal(state, 1)) { AudioFx.move(); renderBoard(); } }
    else if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W' || e.key === 'x' || e.key === 'X') { e.preventDefault(); if (Engine.rotate(state, 1)) { AudioFx.rotate(); renderBoard(); } }
    else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') { e.preventDefault(); const r = Engine.softDrop(state); if (r.locked) onLocked(r); else if (r.moved) renderBoard(); }
    else if (e.key === 'c' || e.key === 'C' || e.key === 'Shift') { e.preventDefault(); handleHoldAction(); }
    else if (e.key === ' ') { e.preventDefault(); if (state.status === 'gameover') handleRestart(); else onLocked(Engine.hardDrop(state)); }
    else if (e.key === 'p' || e.key === 'P' || e.key === 'Escape') { e.preventDefault(); handlePauseToggle(); }
    else if (e.key === 'm' || e.key === 'M') { el('muteBtn').click(); }
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && state.mode !== 'zen' && state.status === 'playing') { state.status = 'paused'; syncUI(); }
  });

  let lastTs = performance.now();
  function tick(now) {
    const dt = Math.min(0.1, Math.max(0, (now - lastTs) / 1000));
    lastTs = now;
    const res = Engine.stepGravity(state, dt);
    if (res.locked) onLocked(res);
    else if (res.moved) renderBoard();
    requestAnimationFrame(tick);
  }

  applyTheme();
  applyMuteUI();
  translate();
  requestAnimationFrame(tick);
})();

;(function () {
  const fsBtn = document.getElementById('fullscreenBtn');
  const fsExitBtn = document.getElementById('fsExitBtn');
  const fsTarget = document.querySelector('.play-col, .stage-col, main');
  if (!fsBtn || !fsTarget) return;
  if (!document.fullscreenEnabled) {
    fsBtn.hidden = true;
    return;
  }
  function toggleFs() {
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(function () {});
    } else {
      fsTarget.requestFullscreen().catch(function () {});
    }
  }
  function syncFs() {
    const isFs = !!document.fullscreenElement;
    if (fsExitBtn) fsExitBtn.hidden = !isFs;
  }
  fsBtn.addEventListener('click', toggleFs);
  if (fsExitBtn) fsExitBtn.addEventListener('click', toggleFs);
  document.addEventListener('fullscreenchange', syncFs);
  document.addEventListener('keydown', function (e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    if (document.querySelector('dialog[open]')) return;
    if (e.key && e.key.toLowerCase() === 'f') {
      e.preventDefault();
      toggleFs();
    }
  });
})();

;(() => {
  const b = typeof document !== 'undefined' && document.getElementById('helpShareApp');
  if (!b || b.dataset.boundShareApp) return;
  b.dataset.boundShareApp = '1';
  b.addEventListener('click', async () => {
    const u = (location.protocol === 'http:' || location.protocol === 'https:') ? (location.origin + location.pathname) : location.href;
    const title = document.title || '';
    try {
      if (navigator.share) { await navigator.share({ title, url: u }); return; }
    } catch (e) { if (e && e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(u); } catch { const ta = document.createElement('textarea'); ta.value = u; ta.setAttribute('readonly',''); ta.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); } catch {} document.body.removeChild(ta); }
  });
})();

/* Retro Encyclopedia Fullscreen Max-Fill Fit v2 */
;(function () {
  function fitFsCanvas() {
    const fsEl = document.fullscreenElement;
    const all = document.querySelectorAll('canvas:not(#contactSheet)');
    if (!fsEl) {
      all.forEach(function (cv) {
        cv.style.removeProperty('width');
        cv.style.removeProperty('height');
      });
      return;
    }
    const cv = fsEl.querySelector('canvas:not(#contactSheet)');
    if (!cv) return;
    const wrap = cv.parentElement || fsEl;
    const availW = Math.max(100, wrap.clientWidth);
    const availH = Math.max(100, wrap.clientHeight);
    const cw = cv.width || 480;
    const ch = cv.height || 320;
    const scale = Math.min(availW / cw, availH / ch);
    cv.style.setProperty('width', Math.floor(cw * scale) + 'px', 'important');
    cv.style.setProperty('height', Math.floor(ch * scale) + 'px', 'important');
  }
  function scheduleFit() {
    fitFsCanvas();
    requestAnimationFrame(fitFsCanvas);
    setTimeout(fitFsCanvas, 120);
  }
  document.addEventListener('fullscreenchange', scheduleFit);
  window.addEventListener('resize', function () {
    if (document.fullscreenElement) fitFsCanvas();
  });
})();
