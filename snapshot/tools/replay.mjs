#!/usr/bin/env node
/**
 * replay.mjs — 命令行重放：对给定 chart 以固定 120Hz 逻辑步长、按事件时间喂入 press/release。
 * 用法: node tools/replay.mjs tests/replays/all-perfect.json [--full]
 * 默认输出一行可机读 JSON: {"accuracy":100,"maxCombo":128,"rank":"S"}
 * --full 输出完整结果对象（含各判定计数）。
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { simulateReplay } from '../reference/src/engine.js';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export function loadReplay(replayPath) {
  const abs = path.isAbsolute(replayPath) ? replayPath : path.resolve(process.cwd(), replayPath);
  const replay = JSON.parse(fs.readFileSync(abs, 'utf8'));
  if (!replay || typeof replay.chart !== 'string' || !Array.isArray(replay.events)) {
    throw new Error('replay must have {chart: "charts/....json", events: [...]}');
  }
  const chart = JSON.parse(fs.readFileSync(path.join(ROOT, replay.chart), 'utf8'));
  return { replay, chart };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const arg = process.argv.find((a, i) => i > 1 && !a.startsWith('--'));
  if (!arg) {
    console.error('usage: node tools/replay.mjs <tests/replays/xxx.json> [--full]');
    process.exit(2);
  }
  try {
    const { replay, chart } = loadReplay(arg);
    const result = simulateReplay(chart, replay.events);
    if (process.argv.includes('--full')) {
      console.log(JSON.stringify(result, null, 2));
    } else {
      console.log(JSON.stringify({ accuracy: result.accuracy, maxCombo: result.maxCombo, rank: result.rank }));
    }
  } catch (err) {
    console.error('replay failed:', err.message);
    process.exit(1);
  }
}
