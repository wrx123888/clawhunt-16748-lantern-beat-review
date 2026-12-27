import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateChart, chartStats } from '../reference/src/chart.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8'));
const index = read('charts/index.json');
const codesOf = (v) => new Set(v.errors.map((e) => e.code));

const makeValid = () => ({
  id: 'unit-valid',
  title: '单元测试曲',
  bpm: 120,
  difficulty: '入门',
  level: 1,
  durationMs: 5000,
  notes: [
    { id: 1, timeMs: 1000, lane: 0, type: 'tap' },
    { id: 2, timeMs: 1500, lane: 1, type: 'hold', durationMs: 135 },
    { id: 3, timeMs: 1850, lane: 1, type: 'tap' },
  ],
});

test('1) 全部 12 张生成谱面通过 validateChart，数量与 index.json 一致', () => {
  assert.equal(index.songs.length, 3);
  let count = 0;
  for (const song of index.songs) {
    assert.equal(song.charts.length, 4);
    for (const meta of song.charts) {
      const raw = read(meta.file);
      const verdict = validateChart(raw);
      assert.equal(verdict.ok, true, `${meta.file}: ${JSON.stringify(verdict.errors.slice(0, 2))}`);
      assert.equal(raw.notes.length, meta.noteCount);
      assert.equal(raw.level, meta.level);
      assert.equal(raw.durationMs, meta.durationMs);
      count++;
    }
  }
  assert.equal(count, 12);
});

test('2) 手写合法谱面通过校验；chartStats 给出 total/taps/holds/maxDensity', () => {
  const chart = makeValid();
  const verdict = validateChart(chart);
  assert.deepEqual(verdict.errors, []);
  assert.equal(verdict.ok, true);
  assert.deepEqual(chartStats(chart), {
    total: 3,
    taps: 2,
    holds: 1,
    maxDensity: 3,
    durationMs: 5000,
    bpm: 120,
    firstNoteMs: 1000,
    lastNoteMs: 1850,
  });
});

test('3) BPM 必须在 [40,240] 内（边界 40/240 合法）', () => {
  for (const bpm of [39, 241, 0]) {
    const v = validateChart({ ...makeValid(), bpm });
    assert.equal(v.ok, false);
    assert.ok(codesOf(v).has('CHART_BPM'));
  }
  for (const bpm of [40, 240]) assert.equal(validateChart({ ...makeValid(), bpm }).ok, true);
});

test('4) 缺 title / 非法 difficulty / 非法 level 均被拒绝并返回稳定错误码', () => {
  assert.ok(codesOf(validateChart({ ...makeValid(), title: '   ' })).has('CHART_TITLE'));
  assert.ok(codesOf(validateChart({ ...makeValid(), difficulty: '地狱' })).has('CHART_DIFFICULTY'));
  assert.ok(codesOf(validateChart({ ...makeValid(), level: 1.5 })).has('CHART_LEVEL'));
  assert.ok(codesOf(validateChart({ ...makeValid(), level: 16 })).has('CHART_LEVEL'));
});

test('5) 乱序音符触发 NOTE_ORDER；重复 note id 触发 NOTE_ID', () => {
  const unsorted = makeValid();
  unsorted.notes = [unsorted.notes[1], unsorted.notes[0], unsorted.notes[2]];
  assert.ok(codesOf(validateChart(unsorted)).has('NOTE_ORDER'));

  const dup = makeValid();
  dup.notes = [
    { id: 1, timeMs: 1000, lane: 0, type: 'tap' },
    { id: 1, timeMs: 2000, lane: 1, type: 'tap' },
  ];
  assert.ok(codesOf(validateChart(dup)).has('NOTE_ID'));
});

test('6) 同轨重叠（含长按尾巴）触发 NOTE_OVERLAP', () => {
  const twoTaps = makeValid();
  twoTaps.notes = [
    { id: 1, timeMs: 1000, lane: 0, type: 'tap' },
    { id: 2, timeMs: 1100, lane: 0, type: 'tap' },
  ];
  assert.ok(codesOf(validateChart(twoTaps)).has('NOTE_OVERLAP'));

  const afterHold = makeValid();
  afterHold.notes = [
    { id: 1, timeMs: 1000, lane: 1, type: 'hold', durationMs: 500 },
    { id: 2, timeMs: 1400, lane: 1, type: 'tap' },
  ];
  assert.ok(codesOf(validateChart(afterHold)).has('NOTE_OVERLAP'));
});

test('7) 过短长按 → NOTE_HOLD_DURATION；音符超出 durationMs → NOTE_OUT_OF_RANGE', () => {
  const shortHold = makeValid();
  shortHold.notes = [{ id: 1, timeMs: 1000, lane: 0, type: 'hold', durationMs: 100 }];
  assert.ok(codesOf(validateChart(shortHold)).has('NOTE_HOLD_DURATION'));

  const outOfRange = makeValid();
  outOfRange.notes = [{ id: 1, timeMs: 5001, lane: 0, type: 'tap' }];
  assert.ok(codesOf(validateChart(outOfRange)).has('NOTE_OUT_OF_RANGE'));
});

test('8) 所有谱面 chartStats 与 index 元数据一致，且 maxDensity ≤ total', () => {
  for (const song of index.songs) {
    for (const meta of song.charts) {
      const raw = read(meta.file);
      const stats = chartStats(raw);
      assert.equal(stats.total, meta.noteCount);
      assert.equal(stats.durationMs, meta.durationMs);
      assert.equal(stats.bpm, song.bpm);
      assert.ok(stats.maxDensity >= 1 && stats.maxDensity <= stats.total);
      assert.ok(stats.holds > 0, `${meta.file} 应包含至少一个长按`);
    }
  }
});
