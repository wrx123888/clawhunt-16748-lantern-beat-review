#!/usr/bin/env node
/**
 * make_replays.mjs — 生成 tests/replays/ 下的可复现重放样例。
 *   all-perfect.json : 128 个音符全 PERFECT（由 perfectEvents 生成）
 *   one-miss.json    : 去掉第一颗 tap 的按键，其余照打 → 1 MISS
 * 无外部依赖；重复运行结果逐字节一致。
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { perfectEvents } from '../reference/src/engine.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const chartRel = 'charts/opening/hard.json';
const chart = JSON.parse(fs.readFileSync(path.join(ROOT, chartRel), 'utf8'));
const events = perfectEvents(chart);

fs.mkdirSync(path.join(ROOT, 'tests/replays'), { recursive: true });

const allPerfect = {
  description: 'opening-hard (128 notes) 全 PERFECT：每个 notes[i].timeMs 按 press，hold 于 endMs 松手。',
  chart: chartRel,
  events,
};
fs.writeFileSync(path.join(ROOT, 'tests/replays/all-perfect.json'), JSON.stringify(allPerfect, null, 1) + '\n');

// 第一颗音符是 2156ms lane 3 的 tap（见 charts/opening/hard.json）。
const first = chart.notes[0];
if (first.type !== 'tap') throw new Error('make_replays expects the first note to be a tap');
const oneMiss = {
  description: `opening-hard：故意不打第一颗 tap（id ${first.id}, ${first.timeMs}ms lane ${first.lane}），其余全部按 perfectEvents 重放。`,
  chart: chartRel,
  events: events.filter((e) => !(e.type === 'press' && e.timeMs === first.timeMs && e.lane === first.lane)),
};
fs.writeFileSync(path.join(ROOT, 'tests/replays/one-miss.json'), JSON.stringify(oneMiss, null, 1) + '\n');

const allMiss = {
  description: 'opening-hard：不发送任何按键 → 全部 MISS。',
  chart: chartRel,
  events: [],
};
fs.writeFileSync(path.join(ROOT, 'tests/replays/all-miss.json'), JSON.stringify(allMiss, null, 1) + '\n');

console.log('wrote', events.length, 'all-perfect events;', oneMiss.events.length, 'one-miss events');
