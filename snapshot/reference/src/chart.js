/**
 * chart.js — 谱面校验器（纯函数，可在浏览器与 Node 中运行）。
 * validateChart(raw) 返回 { ok, errors, chart }；errors 的 code 是稳定契约，测试直接断言 code。
 */
import { LANES, DIFFICULTIES, WINDOW, MIN_SAME_LANE_GAP_MS } from './constants.js';

const isPlain = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isInt = Number.isInteger;
const isNum = (v) => typeof v === 'number' && Number.isFinite(v);

export function validateChart(raw) {
  const errors = [];
  const add = (code, detail = '') => errors.push({ code, detail });

  if (!isPlain(raw)) {
    add('CHART_NOT_OBJECT', 'chart must be an object');
    return { ok: false, errors, chart: null };
  }

  if (typeof raw.id !== 'string' || !raw.id.trim()) add('CHART_ID', 'id must be a non-empty string');
  if (typeof raw.title !== 'string' || !raw.title.trim()) add('CHART_TITLE', 'title must be a non-empty string');
  if (!isNum(raw.bpm) || raw.bpm < 40 || raw.bpm > 240) add('CHART_BPM', 'bpm must be a number in [40, 240]');
  if (!DIFFICULTIES.includes(raw.difficulty)) add('CHART_DIFFICULTY', 'difficulty must be one of ' + DIFFICULTIES.join('/'));
  if (!isInt(raw.level) || raw.level < 1 || raw.level > 15) add('CHART_LEVEL', 'level must be an integer in [1,15]');
  if (!isInt(raw.durationMs) || raw.durationMs < 1000) add('CHART_DURATION', 'durationMs must be an integer >= 1000');
  if (!Array.isArray(raw.notes) || raw.notes.length === 0) add('CHART_NOTES_EMPTY', 'notes must be a non-empty array');

  if (Array.isArray(raw.notes)) {
    const ids = new Set();
    const lastEnd = new Array(LANES).fill(-Infinity);
    let prev = null;

    raw.notes.forEach((n, i) => {
      const tag = `notes[${i}]`;
      if (!isPlain(n)) {
        add('NOTE_NOT_OBJECT', tag);
        return;
      }

      if (!isInt(n.id) || n.id <= 0) add('NOTE_ID', tag + ': id must be a positive integer');
      else if (ids.has(n.id)) add('NOTE_ID', tag + ': duplicate id ' + n.id);
      else ids.add(n.id);

      if (!isInt(n.timeMs) || n.timeMs < 0) add('NOTE_TIME', tag + ': timeMs must be an integer >= 0');
      if (!isInt(n.lane) || n.lane < 0 || n.lane >= LANES) add('NOTE_LANE', tag + ': lane must be an integer 0..3');

      let end = n.timeMs;
      if (n.type !== 'tap' && n.type !== 'hold') add('NOTE_TYPE', tag + ": type must be 'tap' or 'hold'");
      if (n.type === 'hold') {
        if (!isInt(n.durationMs) || n.durationMs < WINDOW.GOOD) add('NOTE_HOLD_DURATION', tag + ': hold durationMs must be an integer >= 135');
        else end = n.timeMs + n.durationMs;
      }

      if (isInt(n.timeMs) && isInt(raw.durationMs) && end > raw.durationMs) add('NOTE_OUT_OF_RANGE', tag + ': note ends after chart.durationMs');

      if (prev && isInt(n.timeMs) && isInt(prev.timeMs)) {
        const before = n.timeMs < prev.timeMs || (n.timeMs === prev.timeMs && isInt(n.lane) && isInt(prev.lane) && n.lane < prev.lane);
        if (before) add('NOTE_ORDER', tag + ': notes must be sorted by (timeMs, lane)');
      }
      if (isInt(n.timeMs) && isInt(n.lane) && n.lane >= 0 && n.lane < LANES) {
        if (n.timeMs - lastEnd[n.lane] < MIN_SAME_LANE_GAP_MS) {
          add('NOTE_OVERLAP', tag + ': same-lane gap must be >= ' + MIN_SAME_LANE_GAP_MS + 'ms after the previous note ends');
        }
        lastEnd[n.lane] = Math.max(lastEnd[n.lane], end);
      }
      prev = n;
    });
  }

  if (errors.length) return { ok: false, errors, chart: null };
  return { ok: true, errors: [], chart: raw };
}

/** 谱面概要统计（给文档、选曲页与测试使用）。 */
export function chartStats(chart) {
  const notes = chart.notes;
  let taps = 0;
  let holds = 0;
  for (const n of notes) {
    if (n.type === 'hold') holds++;
    else taps++;
  }
  let maxDensity = 0;
  let left = 0;
  for (let right = 0; right < notes.length; right++) {
    while (notes[right].timeMs - notes[left].timeMs > 1000) left++;
    maxDensity = Math.max(maxDensity, right - left + 1);
  }
  return {
    total: notes.length,
    taps,
    holds,
    maxDensity,
    durationMs: chart.durationMs,
    bpm: chart.bpm,
    firstNoteMs: notes.length ? notes[0].timeMs : null,
    lastNoteMs: notes.length ? notes[notes.length - 1].timeMs : null,
  };
}
