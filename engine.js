'use strict';

(function (root) {
  const COLS = 8;
  const ROWS = 16;

  // Original 8-piece mixed polyomino set (1-cell to 5-cell, distinct from standard 7 tetrominoes)
  const SHAPES = [
    { id: 1, name: 'dot', cells: [[0, 0]] },
    { id: 2, name: 'domino', cells: [[0, 0], [1, 0]] },
    { id: 3, name: 'triBar', cells: [[-1, 0], [0, 0], [1, 0]] },
    { id: 4, name: 'triCorner', cells: [[0, 0], [1, 0], [0, 1]] },
    { id: 5, name: 'square', cells: [[0, 0], [1, 0], [0, 1], [1, 1]] },
    { id: 6, name: 'stair', cells: [[-1, 0], [0, 0], [0, 1], [1, 1]] },
    { id: 7, name: 'uCup', cells: [[-1, 0], [-1, 1], [0, 1], [1, 1], [1, 0]] },
    { id: 8, name: 'plus', cells: [[0, -1], [-1, 0], [0, 0], [1, 0], [0, 1]] }
  ];

  function hashSeed(str) {
    let h = 2166136261 >>> 0;
    const s = String(str ?? 'mono-drop');
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return h || 1;
  }

  function nextRand(rngState) {
    let a = ((rngState >>> 0) + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return { nextState: a, value: ((t ^ (t >>> 14)) >>> 0) / 4294967296 };
  }

  function todaySeed(date = new Date()) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function refillBag(rngState) {
    const bag = SHAPES.map((_, idx) => idx);
    let rState = rngState;
    for (let i = bag.length - 1; i > 0; i--) {
      const r = nextRand(rState);
      rState = r.nextState;
      const j = Math.floor(r.value * (i + 1));
      const tmp = bag[i];
      bag[i] = bag[j];
      bag[j] = tmp;
    }
    return { bag, rngState: rState };
  }

  function rotateCells(cells, rot) {
    let cur = cells;
    for (let i = 0; i < (rot % 4 + 4) % 4; i++) {
      cur = cur.map(([x, y]) => [-y, x]);
    }
    return cur;
  }

  function getPieceCells(piece) {
    const shape = SHAPES[piece.shapeIdx];
    return rotateCells(shape.cells, piece.rot).map(([dx, dy]) => ({
      c: piece.c + dx,
      r: piece.r + dy,
      id: shape.id
    }));
  }

  function fits(grid, piece) {
    for (const cell of getPieceCells(piece)) {
      if (cell.c < 0 || cell.c >= COLS || cell.r >= ROWS) return false;
      if (cell.r >= 0 && grid[cell.r * COLS + cell.c] !== 0) return false;
    }
    return true;
  }

  function drawFromBag(state) {
    if (!state.bag.length) {
      const next = refillBag(state.rngState);
      state.bag = next.bag;
      state.rngState = next.rngState;
    }
    return state.bag.pop();
  }

  function spawnPiece(shapeIdx) {
    return { shapeIdx, c: Math.floor(COLS / 2) - 1, r: 1, rot: 0 };
  }

  function createGame(options = {}) {
    const mode = ['zen', 'arcade', 'daily'].includes(options.mode) ? options.mode : 'arcade';
    const seed = options.seed
      ? String(options.seed)
      : (mode === 'daily' ? todaySeed() : `M${Math.floor(Math.random() * 1e9).toString(36)}`);
    const state = {
      mode,
      seed,
      targetScore: Number(options.targetScore) > 0 ? Math.floor(Number(options.targetScore)) : 0,
      cols: COLS,
      rows: ROWS,
      grid: new Array(COLS * ROWS).fill(0),
      rngState: hashSeed(seed),
      bag: [],
      active: null,
      nextShapeIdx: 0,
      holdShapeIdx: -1,
      holdUsed: false,
      score: 0,
      lines: 0,
      level: 1,
      combo: 0,
      maxCombo: 0,
      pieces: 0,
      dropTimer: 0,
      status: 'playing'
    };
    state.active = spawnPiece(drawFromBag(state));
    state.nextShapeIdx = drawFromBag(state);
    return state;
  }

  function moveHorizontal(state, dc) {
    if (state.status !== 'playing' || !state.active) return false;
    const cand = { ...state.active, c: state.active.c + dc };
    if (!fits(state.grid, cand)) return false;
    state.active = cand;
    return true;
  }

  function rotate(state, dir = 1) {
    if (state.status !== 'playing' || !state.active) return false;
    const shape = SHAPES[state.active.shapeIdx];
    if (shape.name === 'dot' || shape.name === 'square' || shape.name === 'plus') return true;
    const nextRot = (state.active.rot + dir + 4) % 4;
    const kicks = [[0, 0], [-1, 0], [1, 0], [-2, 0], [2, 0], [0, -1]];
    for (const [dc, dr] of kicks) {
      const cand = { ...state.active, c: state.active.c + dc, r: state.active.r + dr, rot: nextRot };
      if (fits(state.grid, cand)) {
        state.active = cand;
        return true;
      }
    }
    return false;
  }

  function hold(state) {
    if (state.status !== 'playing' || !state.active || state.holdUsed) return false;
    const curIdx = state.active.shapeIdx;
    if (state.holdShapeIdx < 0) {
      state.holdShapeIdx = curIdx;
      state.active = spawnPiece(state.nextShapeIdx);
      state.nextShapeIdx = drawFromBag(state);
    } else {
      const swap = state.holdShapeIdx;
      state.holdShapeIdx = curIdx;
      state.active = spawnPiece(swap);
    }
    state.holdUsed = true;
    if (!fits(state.grid, state.active)) {
      state.status = 'gameover';
      state.active = null;
    }
    return true;
  }

  function getGhostCells(state) {
    if (!state.active) return [];
    let ghost = { ...state.active };
    while (fits(state.grid, { ...ghost, r: ghost.r + 1 })) {
      ghost.r += 1;
    }
    return getPieceCells(ghost);
  }

  function lockPiece(state) {
    for (const cell of getPieceCells(state.active)) {
      if (cell.r >= 0 && cell.r < ROWS) {
        state.grid[cell.r * COLS + cell.c] = cell.id;
      }
    }

    // Clear completed rows
    let cleared = 0;
    for (let r = ROWS - 1; r >= 0; r--) {
      let full = true;
      for (let c = 0; c < COLS; c++) {
        if (state.grid[r * COLS + c] === 0) { full = false; break; }
      }
      if (full) {
        cleared++;
        for (let rr = r; rr > 0; rr--) {
          for (let c = 0; c < COLS; c++) {
            state.grid[rr * COLS + c] = state.grid[(rr - 1) * COLS + c];
          }
        }
        for (let c = 0; c < COLS; c++) state.grid[c] = 0;
        r++; // re-check shifted row
      }
    }

    let allClear = false;
    let scoreGain = 10;
    if (cleared > 0) {
      state.combo += 1;
      if (state.combo > state.maxCombo) state.maxCombo = state.combo;
      const base = [0, 100, 260, 480, 800, 1200][Math.min(5, cleared)];
      scoreGain += base * state.level + (state.combo - 1) * 60;
      if (state.grid.every(v => v === 0)) {
        allClear = true;
        scoreGain += 1200;
      }
    } else {
      state.combo = 0;
    }

    state.pieces += 1;
    state.lines += cleared;
    state.score += scoreGain;
    state.level = Math.min(12, 1 + Math.floor(state.lines / 10));
    state.holdUsed = false;
    state.dropTimer = 0;

    const next = spawnPiece(state.nextShapeIdx);
    state.nextShapeIdx = drawFromBag(state);
    if (!fits(state.grid, next)) {
      state.active = null;
      state.status = 'gameover';
    } else {
      state.active = next;
    }
    return { locked: true, cleared, allClear, scoreGain, gameOver: state.status === 'gameover' };
  }

  function softDrop(state) {
    if (state.status !== 'playing' || !state.active) return { locked: false };
    const cand = { ...state.active, r: state.active.r + 1 };
    if (fits(state.grid, cand)) {
      state.active = cand;
      return { locked: false, moved: true };
    }
    return lockPiece(state);
  }

  function hardDrop(state) {
    if (state.status !== 'playing' || !state.active) return { locked: false };
    while (fits(state.grid, { ...state.active, r: state.active.r + 1 })) {
      state.active = { ...state.active, r: state.active.r + 1 };
    }
    return lockPiece(state);
  }

  function stepGravity(state, dt) {
    if (state.status !== 'playing' || state.mode === 'zen') return { locked: false };
    const interval = Math.max(0.18, 0.85 - (state.level - 1) * 0.06);
    state.dropTimer += dt;
    if (state.dropTimer >= interval) {
      state.dropTimer -= interval;
      return softDrop(state);
    }
    return { locked: false };
  }

  const api = {
    COLS,
    ROWS,
    SHAPES,
    hashSeed,
    todaySeed,
    getPieceCells,
    getGhostCells,
    createGame,
    moveHorizontal,
    rotate,
    hold,
    softDrop,
    hardDrop,
    stepGravity
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  root.MonoDropEngine = api;
})(typeof globalThis !== 'undefined' ? globalThis : window);
