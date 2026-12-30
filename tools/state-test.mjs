import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const Engine = require('../engine.js');

test('daily bag sequence is deterministic', () => {
  const a = Engine.createGame({ mode: 'daily', seed: '2026-12-30' });
  const b = Engine.createGame({ mode: 'daily', seed: '2026-12-30' });
  assert.equal(a.active.shapeIdx, b.active.shapeIdx);
  assert.equal(a.nextShapeIdx, b.nextShapeIdx);
});

test('hold swaps piece once per drop and resets after lock', () => {
  const s = Engine.createGame({ mode: 'zen', seed: 'hold-test' });
  const firstIdx = s.active.shapeIdx;
  const secondIdx = s.nextShapeIdx;
  assert.equal(Engine.hold(s), true);
  assert.equal(s.holdShapeIdx, firstIdx);
  assert.equal(s.active.shapeIdx, secondIdx);
  assert.equal(Engine.hold(s), false, 'Cannot hold twice before locking');
  Engine.hardDrop(s);
  assert.equal(s.holdUsed, false);
});

test('completing bottom row clears line and awards All Clear bonus', () => {
  const s = Engine.createGame({ mode: 'zen', seed: 'clear-test' });
  const R = Engine.ROWS;
  const C = Engine.COLS;
  // Fill 7 of 8 cells on bottom row, leave col 3 empty
  for (let c = 0; c < C; c++) {
    if (c !== 3) s.grid[(R - 1) * C + c] = 2;
  }
  // Drop single-cell dot (shapeIdx 0) into col 3
  s.active = { shapeIdx: 0, c: 3, r: 1, rot: 0 };
  const res = Engine.hardDrop(s);
  assert.equal(res.cleared, 1);
  assert.equal(res.allClear, true);
  assert.equal(s.lines, 1);
  assert.ok(s.score >= 1300);
});
