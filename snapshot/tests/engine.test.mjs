import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { RhythmEngine, perfectEvents, simulateReplay } from '../reference/src/engine.js';
import { judgeDelta, rankFor } from '../reference/src/constants.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const mini = (notes, extra = {}) => ({
  id: 'mini', title: 'Mini', bpm: 120, difficulty: '入门', level: 1,
  durationMs: 4000, notes, ...extra,
});
const tap = (id, timeMs, lane) => ({ id, timeMs, lane, type: 'tap' });
const hold = (id, timeMs, lane, durationMs) => ({ id, timeMs, lane, type: 'hold', durationMs });

test('1) 单 tap 全 PERFECT：score 1000 / accuracy 100 / S / allPerfect', () => {
  const e = new RhythmEngine(mini([tap(1, 1000, 0)]));
  const hit = e.press(0, 1000);
  assert.equal(hit.judgement, 'PERFECT');
  e.advance(3000);
  const r = e.getResult();
  assert.equal(r.perfect, 1);
  assert.equal(r.score, 1000);
  assert.equal(r.accuracy, 100);
  assert.equal(r.rank, 'S');
  assert.equal(r.maxCombo, 1);
  assert.equal(r.fullCombo, true);
  assert.equal(r.allPerfect, true);
  assert.equal(r.completed, true);
});

test('2) 判定窗口边界：-45 PERFECT、+70 GREAT、+125 GOOD、700/400 分', () => {
  const e = new RhythmEngine(mini([tap(1, 1000, 0), tap(2, 2000, 1), tap(3, 3000, 2)]));
  assert.equal(e.press(0, 955).judgement, 'PERFECT');
  assert.equal(e.press(1, 2070).judgement, 'GREAT');
  assert.equal(e.press(2, 3125).judgement, 'GOOD');
  assert.equal(judgeDelta(45), 'PERFECT');
  assert.equal(judgeDelta(46), 'GREAT');
  assert.equal(judgeDelta(90), 'GREAT');
  assert.equal(judgeDelta(91), 'GOOD');
  assert.equal(judgeDelta(135), 'GOOD');
  assert.equal(judgeDelta(136), null);
  const r = e.getResult();
  assert.equal(r.perfect, 1);
  assert.equal(r.great, 1);
  assert.equal(r.good, 1);
  assert.equal(r.score, 2100);
  assert.equal(r.accuracy, 70);
  assert.equal(r.rank, 'C');
});

test('3) GOOD 窗口外的空拍返回 null，不消耗音符、不断连击；打完后的空拍也被忽略', () => {
  const e = new RhythmEngine(mini([tap(1, 1000, 0), tap(2, 2000, 0)]));
  assert.equal(e.press(0, 800), null); // 早于窗口
  assert.equal(e.press(0, 1000).judgement, 'PERFECT');
  assert.equal(e.press(0, 1500), null); // 两颗之间的空拍
  assert.equal(e.press(0, 2000).judgement, 'PERFECT');
  assert.equal(e.press(0, 2500), null);
  const r = e.getResult();
  assert.equal(r.perfect, 2);
  assert.equal(r.maxCombo, 2);
  assert.equal(r.miss, 0);
  assert.equal(r.accuracy, 100);
});

test('4) 超过 GOOD 窗口自动记 MISS；恰好 +135ms 时还未 MISS', () => {
  const e = new RhythmEngine(mini([tap(1, 1000, 0), tap(2, 3000, 0)]));
  e.press(0, 1000);
  e.advance(3135);
  assert.equal(e.counts.MISS, 0, '恰好在窗口边界应仍可判定');
  assert.equal(e.judged, 1);
  e.advance(3136);
  assert.equal(e.counts.MISS, 1);
  assert.equal(e.combo, 0);
  const r = e.getResult();
  assert.equal(r.score, 1000);
  assert.equal(r.accuracy, 50);
  assert.equal(r.maxCombo, 1);
  assert.equal(r.completed, true);
  assert.equal(r.rank, 'D');
});

test('5) 长按提前松手 → MISS（early-release）', () => {
  const e = new RhythmEngine(mini([hold(1, 1000, 1, 500)]));
  const head = e.press(1, 1000);
  assert.equal(head.hold, true);
  assert.equal(head.judgement, 'PERFECT');
  assert.equal(e.counts.PERFECT, 0, '起手不立即计分');
  const miss = e.release(1, 1200);
  assert.equal(miss.judgement, 'MISS');
  assert.equal(miss.reason, 'early-release');
  const r = e.getResult();
  assert.equal(r.miss, 1);
  assert.equal(r.score, 0);
  assert.equal(r.accuracy, 0);
});

test('6) 长按坚持到 endMs 由 advance 自动按起手等级结算（不必强制 release）', () => {
  const e = new RhythmEngine(mini([hold(1, 1000, 2, 500)]));
  const head = e.press(2, 1020);
  assert.equal(head.judgement, 'PERFECT');
  assert.equal(head.hold, true);
  e.advance(1499);
  assert.equal(e.judged, 0);
  e.advance(1500);
  assert.equal(e.history.length, 1);
  assert.equal(e.history[0].judgement, 'PERFECT');
  assert.equal(e.history[0].reason, 'hold-complete');
  const r = e.getResult();
  assert.equal(r.perfect, 1);
  assert.equal(r.score, 1000);
  assert.equal(r.allPerfect, true);
});

test('7) 在 endMs-135 之后松手：以起手 holdGrade（这里 GREAT）结算', () => {
  const e = new RhythmEngine(mini([hold(1, 1000, 1, 500)]));
  e.press(1, 1060); // delta 60 → GREAT
  const done = e.release(1, 1400); // 1400 >= 1500-135
  assert.equal(done.judgement, 'GREAT');
  assert.equal(done.reason, 'hold-release');
  const r = e.getResult();
  assert.equal(r.great, 1);
  assert.equal(r.perfect, 0);
  assert.equal(r.accuracy, 70);
});

test('8) holding 期间同轨再次 press 被忽略，长按结束后的下一颗仍能 PERFECT', () => {
  const e = new RhythmEngine(mini([hold(1, 1000, 0, 500), tap(2, 1700, 0)]));
  e.press(0, 1000);
  assert.equal(e.press(0, 1100), null);
  e.release(0, 1500); // advance(1500) 会在 release 前自动完成长按
  assert.equal(e.press(0, 1700).judgement, 'PERFECT');
  const r = e.getResult();
  assert.equal(r.perfect, 2);
  assert.equal(r.miss, 0);
  assert.equal(r.score, 2000);
  assert.equal(r.accuracy, 100);
});

test('9) 同时刻双押（两个轨道）各自判定，连击累计', () => {
  const e = new RhythmEngine(mini([tap(1, 1000, 0), tap(2, 1000, 1)]));
  assert.equal(e.press(0, 1000).judgement, 'PERFECT');
  assert.equal(e.press(1, 1000).judgement, 'PERFECT');
  const r = e.getResult();
  assert.equal(r.perfect, 2);
  assert.equal(r.maxCombo, 2);
  assert.equal(r.accuracy, 100);
});

test('10) 混合判定：score、accuracy 两位小数、rank、maxCombo、fullCombo 正确', () => {
  const e = new RhythmEngine(mini([tap(1, 1000, 0), tap(2, 2000, 1), tap(3, 3000, 2)]));
  e.press(0, 1000);
  e.press(1, 2070);
  e.advance(4000);
  const r = e.getResult();
  assert.equal(r.perfect, 1);
  assert.equal(r.great, 1);
  assert.equal(r.miss, 1);
  assert.equal(r.score, 1700);
  assert.equal(r.accuracy, 56.67);
  assert.equal(r.rank, 'D');
  assert.equal(r.maxCombo, 2);
  assert.equal(r.fullCombo, false);
  assert.equal(r.allPerfect, false);
});

test('11) rankFor 阈值：95 S / 90 A / 80 B / 70 C / 0 D', () => {
  const cases = [[100, 'S'], [95, 'S'], [94.99, 'A'], [90, 'A'], [89.99, 'B'], [80, 'B'],
    [79.99, 'C'], [70, 'C'], [69.99, 'D'], [0, 'D']];
  for (const [acc, rank] of cases) assert.equal(rankFor(acc), rank, `accuracy=${acc}`);
});

test('12) opening-hard：perfectEvents + simulateReplay → 128 PERFECT / 100 / S', () => {
  const chart = JSON.parse(fs.readFileSync(path.join(ROOT, 'charts/opening/hard.json'), 'utf8'));
  const events = perfectEvents(chart);
  assert.equal(events.length, 128 + chart.notes.filter((n) => n.type === 'hold').length);
  const r = simulateReplay(chart, events);
  assert.equal(r.accuracy, 100);
  assert.equal(r.maxCombo, 128);
  assert.equal(r.rank, 'S');
  assert.equal(r.perfect, 128);
  assert.equal(r.miss, 0);
  assert.equal(r.allPerfect, true);
  assert.equal(r.completed, true);
});
