import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadReplay } from '../tools/replay.mjs';
import { simulateReplay } from '../reference/src/engine.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const replayPath = (name) => path.join(ROOT, 'tests/replays', name);

test('1) all-perfect 样例：simulateReplay → accuracy 100 / maxCombo 128 / rank S', () => {
  const { replay, chart } = loadReplay(replayPath('all-perfect.json'));
  const r = simulateReplay(chart, replay.events);
  assert.equal(r.accuracy, 100);
  assert.equal(r.maxCombo, 128);
  assert.equal(r.rank, 'S');
  assert.equal(r.perfect, 128);
  assert.equal(r.miss, 0);
  assert.equal(r.fullCombo, true);
});

test('2) one-miss 样例：缺第一颗 tap → 127 PERFECT / 1 MISS / accuracy 99.22 / rank S', () => {
  const { replay, chart } = loadReplay(replayPath('one-miss.json'));
  const r = simulateReplay(chart, replay.events);
  assert.equal(r.miss, 1);
  assert.equal(r.perfect, 127);
  assert.equal(r.accuracy, 99.22);
  assert.equal(r.maxCombo, 127);
  assert.equal(r.rank, 'S');
  assert.equal(r.fullCombo, false);
  assert.equal(r.completed, true);
});

test('3) 空事件重放 → 全部 MISS，0 分 / accuracy 0 / rank D', () => {
  const { replay, chart } = loadReplay(replayPath('all-miss.json'));
  assert.deepEqual(replay.events, []);
  const r = simulateReplay(chart, replay.events);
  assert.equal(r.miss, chart.notes.length);
  assert.equal(r.score, 0);
  assert.equal(r.accuracy, 0);
  assert.equal(r.maxCombo, 0);
  assert.equal(r.rank, 'D');
  assert.equal(r.allPerfect, false);
  assert.equal(r.completed, true);
});

test('4) 重放是确定性的：两次结果 deepEqual，且不修改 chart/events 入参', () => {
  const { replay, chart } = loadReplay(replayPath('all-perfect.json'));
  const chartBefore = JSON.stringify(chart);
  const eventsBefore = JSON.stringify(replay.events);
  const r1 = simulateReplay(chart, replay.events);
  const r2 = simulateReplay(chart, replay.events);
  assert.deepEqual(r1, r2);
  assert.equal(JSON.stringify(chart), chartBefore);
  assert.equal(JSON.stringify(replay.events), eventsBefore);
});
