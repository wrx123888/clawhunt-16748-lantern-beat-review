/**
 * main.js — 《灯影节拍》参考成品入口：选曲 → 3 秒倒计时 → 游玩 → 结算 → 最高分存档。
 * 逻辑时钟固定 120Hz（TICK_MS），画面刷新用 requestAnimationFrame；音频只做程序化合成。
 */
import { validateChart } from './chart.js';
import { RhythmEngine, perfectEvents } from './engine.js';
import { Renderer, laneCenter, LAYOUT } from './render.js';
import { AudioBus } from './audio.js';
import { InputController } from './input.js';
import { BestStore } from './storage.js';

const $ = (id) => document.getElementById(id);
const LEAD_IN_MS = 3000;
const SONG_ACCENTS = ['#ffd166', '#5ab8ff', '#ff79d1'];
const RANK_COLORS = { S: '#ffd166', A: '#4be3a1', B: '#5ab8ff', C: '#d5deee', D: '#ff79d1' };

const els = {
  app: $('app'), canvas: $('game'),
  menu: $('menu'), songList: $('songList'), playUI: $('playUI'), btnPause: $('btnPause'),
  laneButtons: $('laneButtons'), pauseOverlay: $('pauseOverlay'),
  btnResume: $('btnResume'), btnRestart: $('btnRestart'), btnQuit: $('btnQuit'),
  result: $('result'), resRank: $('resRank'), resSong: $('resSong'), resBadge: $('resBadge'),
  resScore: $('resScore'), resAcc: $('resAcc'), resCombo: $('resCombo'),
  resPerfect: $('resPerfect'), resGreat: $('resGreat'), resGood: $('resGood'), resMiss: $('resMiss'),
  resBest: $('resBest'), btnRetry: $('btnRetry'), btnMenu: $('btnMenu'),
  loading: $('loading'), fatal: $('fatal'),
};

const state = {
  screen: 'loading',      // loading | menu | play | result | fatal
  index: null,
  chartRoot: null,
  game: null,
  lastChartFile: null,
  lastResult: null,
  autoPlay: false,
  loadSeq: 0,
};

const chartCache = new Map();
const store = new BestStore();
let renderer = null;
let audio = null;

/* ------------------------------------------------------------------ loading */

async function fetchJson(url) {
  const res = await fetch(url, { cache: 'no-store' });
  if (!res.ok) throw new Error(`HTTP ${res.status} ${url}`);
  return res.json();
}

async function loadIndex() {
  const candidates = ['../charts/index.json', './charts/index.json', '/charts/index.json'];
  let lastErr = null;
  for (const candidate of candidates) {
    const url = new URL(candidate, location.href).href;
    try {
      const data = await fetchJson(url);
      if (data && Array.isArray(data.songs)) return { data, url };
    } catch (err) { lastErr = err; }
  }
  throw new Error('找不到 charts/index.json。请在 lantern-beat 根目录运行 python -m http.server 8000，然后打开 http://localhost:8000/reference/ 。' + (lastErr ? '（' + lastErr.message + '）' : ''));
}

function chartIdOf(meta) {
  const m = /^charts\/([^/]+)\/([^/]+)\.json$/.exec(meta.file);
  return m ? `${m[1]}-${m[2]}` : meta.file.replace(/^.*\//, '').replace(/\.json$/, '');
}

function findMeta(file) {
  const songs = state.index.songs;
  for (let si = 0; si < songs.length; si++) {
    for (const meta of songs[si].charts) {
      if (meta.file === file) return { meta, song: songs[si], si };
    }
  }
  return null;
}

async function getChart(meta) {
  if (chartCache.has(meta.file)) return chartCache.get(meta.file);
  const raw = await fetchJson(new URL(meta.file, state.chartRoot).href);
  const checked = validateChart(raw);
  if (!checked.ok) {
    throw new Error('谱面校验失败：' + meta.file + ' — ' + checked.errors.map((e) => e.code).join(', '));
  }
  chartCache.set(meta.file, checked.chart);
  return checked.chart;
}

/* ------------------------------------------------------------------ menu */

function bestLineForCharts(charts) {
  let best = null;
  for (const c of charts) {
    const rec = store.get(chartIdOf(c));
    if (rec && (!best || rec.score > best.score)) best = rec;
  }
  return best;
}

function renderMenu() {
  const songs = state.index.songs || [];
  els.songList.innerHTML = songs.map((song, si) => {
    const accent = SONG_ACCENTS[si % SONG_ACCENTS.length];
    const best = bestLineForCharts(song.charts);
    const bestText = best
      ? `最佳 ${best.rank} · ${best.accuracy.toFixed(2)}% · 最高连击 ${best.maxCombo}`
      : '尚未挑战 · 选一档难度开始';
    const buttons = song.charts.map((c) => `
        <button type="button" class="diff-btn" data-chart="${c.file}" aria-label="${song.title} ${c.difficulty} Lv.${c.level} 开始">
          <span class="diff-name">${c.difficulty}</span>
          <span class="diff-meta"><span class="lv">Lv.${c.level}</span> · ${c.noteCount} 音符</span>
        </button>`).join('');
    return `
      <article class="song-card" style="--accent:${accent}">
        <div class="song-top">
          <span class="song-key">SONG ${String(si + 1).padStart(2, '0')}</span>
          <span class="song-bpm">${song.bpm} BPM</span>
        </div>
        <h2 class="song-name">${song.title}<span class="song-sub-en">${song.subtitle}</span></h2>
        <p class="song-blurb">${song.blurb}</p>
        <div class="song-best ${best ? '' : 'empty'}">${bestText}</div>
        <div class="diff-grid">${buttons}</div>
      </article>`;
  }).join('');
}

/* ------------------------------------------------------------------ game flow */

function showMenu() {
  if (!state.index) return;
  state.loadSeq += 1;
  state.screen = 'menu';
  state.game = null;
  audio.stopMusic();
  els.result.classList.add('hidden');
  els.playUI.classList.add('hidden');
  els.laneButtons.classList.add('hidden');
  els.pauseOverlay.classList.add('hidden');
  els.loading.classList.add('hidden');
  els.fatal.classList.add('hidden');
  els.menu.classList.remove('hidden');
  renderMenu();
  document.title = '灯影节拍 · Lantern Beat';
}

async function startChart(file) {
  if (!state.index) return false;
  const found = findMeta(file);
  if (!found) { showFatal(new Error('未知谱面：' + file)); return false; }
  const seq = ++state.loadSeq;
  audio.stopMusic();
  els.result.classList.add('hidden');
  els.menu.classList.add('hidden');
  els.playUI.classList.add('hidden');
  els.laneButtons.classList.add('hidden');
  els.pauseOverlay.classList.add('hidden');
  els.fatal.classList.add('hidden');
  els.loading.classList.remove('hidden');
  els.loading.textContent = '灯影加载中…';
  state.screen = 'loading';
  state.game = null;

  try {
    const chart = await getChart(found.meta);
    if (seq !== state.loadSeq) return false;
    state.lastChartFile = file;
    state.game = {
      meta: found.meta,
      song: found.song,
      chart,
      engine: new RhythmEngine(chart),
      startPerf: performance.now() + LEAD_IN_MS,
      timeMs: -1,
      paused: false,
      pausedAt: 0,
      ended: false,
      seen: 0,
      auto: state.autoPlay,
      autoCursor: 0,
      seed: found.si + 1,
    };
    state.screen = 'play';
    els.loading.classList.add('hidden');
    els.playUI.classList.remove('hidden');
    els.laneButtons.classList.remove('hidden');
    audio.ensure();
    audio.startMusic(chart.bpm, found.si + 1);
    document.title = `${chart.title} · ${chart.difficulty} Lv.${chart.level} — 灯影节拍`;
    return true;
  } catch (err) {
    if (seq === state.loadSeq) showFatal(err);
    return false;
  }
}

function togglePause() {
  const g = state.game;
  if (state.screen !== 'play' || !g || g.ended) return;
  if (!g.paused) {
    if (performance.now() < g.startPerf) return;
    g.paused = true;
    g.pausedAt = performance.now();
    audio.stopMusic();
    els.pauseOverlay.classList.remove('hidden');
  } else {
    const gap = performance.now() - g.pausedAt;
    g.startPerf += gap;
    g.paused = false;
    els.pauseOverlay.classList.add('hidden');
    audio.startMusic(g.chart.bpm, g.seed);
  }
}

function restartKey() {
  const file = (state.game && state.game.meta.file) || state.lastChartFile;
  if (!file) return;
  state.autoPlay = false;
  startChart(file);
}

/* ------------------------------------------------------------------ scoring */

function flushAudio(g) {
  while (g.seen < g.engine.history.length) {
    const entry = g.engine.history[g.seen++];
    audio.playHit(entry.judgement);
  }
}

function finishGame() {
  const g = state.game;
  if (!g || g.ended) return;
  g.ended = true;
  state.screen = 'result';
  audio.stopMusic();

  const result = g.engine.getResult();
  state.lastResult = result;
  const { record, isNewBest } = store.update(g.chart.id, result);

  els.playUI.classList.add('hidden');
  els.laneButtons.classList.add('hidden');
  els.pauseOverlay.classList.add('hidden');

  els.resRank.textContent = result.rank;
  els.resRank.style.color = RANK_COLORS[result.rank] || RANK_COLORS.S;
  els.resSong.textContent = `${g.chart.title} · ${g.chart.difficulty} Lv.${g.chart.level}`;
  els.resBadge.textContent = result.allPerfect ? 'ALL PERFECT' : (result.fullCombo ? 'FULL COMBO' : '');
  els.resScore.textContent = result.score.toLocaleString('en-US');
  els.resAcc.textContent = result.accuracy.toFixed(2) + '%';
  els.resCombo.textContent = String(result.maxCombo);
  els.resPerfect.textContent = String(result.perfect);
  els.resGreat.textContent = String(result.great);
  els.resGood.textContent = String(result.good);
  els.resMiss.textContent = String(result.miss);
  const recText = `最佳 ${record.rank} · ${record.accuracy.toFixed(2)}% · 最高连击 ${record.maxCombo}`;
  els.resBest.innerHTML = isNewBest
    ? `<span class="new">✦ 新纪录</span> · ${recText}`
    : `历史最佳 · ${recText}`;

  els.result.classList.remove('hidden');
  document.title = `结算 · ${g.chart.title} — 灯影节拍`;
}

function currentTime(g) {
  const raw = performance.now() - g.startPerf;
  if (raw < 0) return null;
  return Math.max(g.engine.timeMs, Math.min(Math.round(raw), g.chart.durationMs));
}

function handlePress(lane) {
  const g = state.game;
  if (state.screen !== 'play' || !g || g.paused || g.ended) return;
  const t = currentTime(g);
  if (t === null) return;
  g.timeMs = t;
  g.engine.press(lane, t);
  flushAudio(g);
  if (g.engine.done) finishGame();
}

function handleRelease(lane) {
  const g = state.game;
  if (state.screen !== 'play' || !g || g.paused || g.ended) return;
  const t = currentTime(g);
  if (t === null) return;
  g.timeMs = t;
  g.engine.release(lane, t);
  flushAudio(g);
  if (g.engine.done) finishGame();
}

function handleAction(action) {
  if (action === 'pause') {
    if (state.screen === 'play') togglePause();
  } else if (action === 'restart') {
    if (state.screen === 'play' || state.screen === 'result') restartKey();
  } else if (action === 'escape') {
    if (state.screen === 'play' || state.screen === 'result') showMenu();
  } else if (action === 'confirm') {
    if (state.screen === 'menu' && state.index) {
      state.autoPlay = false;
      startChart(state.index.songs[0].charts[0].file);
    } else if (state.screen === 'result' && state.lastChartFile) {
      state.autoPlay = false;
      startChart(state.lastChartFile);
    }
  }
}

/* ------------------------------------------------------------------ rAF loop */

function autoPlayStep(g, t) {
  while (g.autoCursor < g.chart.notes.length && g.chart.notes[g.autoCursor].timeMs <= t) {
    const i = g.autoCursor++;
    if (g.engine.states[i].status === 'pending') g.engine.press(g.chart.notes[i].lane, t);
  }
}

function frame(now) {
  requestAnimationFrame(frame);
  if (state.screen === 'menu') { renderer.drawAmbient(now); return; }
  if (state.screen !== 'play') return;
  const g = state.game;
  if (!g) return;
  if (g.paused) { renderer.drawPlay(g, now); renderer.drawDim(0.55); return; }
  const raw = now - g.startPerf;
  if (raw < 0) {
    renderer.drawPlay(g, now);
    renderer.drawCountdown(Math.max(1, Math.ceil(-raw / 1000)), g.chart);
    return;
  }
  const t = Math.max(g.engine.timeMs, Math.min(Math.round(raw), g.chart.durationMs));
  g.timeMs = t;
  g.engine.advance(t);
  if (g.auto) autoPlayStep(g, t);
  flushAudio(g);
  if (!g.ended && (g.engine.done || t >= g.chart.durationMs)) { finishGame(); return; }
  renderer.drawPlay(g, now);
}

/* ------------------------------------------------------------------ UI wiring */

function setupLaneButtons() {
  const buttons = Array.from(els.laneButtons.querySelectorAll('button[data-lane]'));
  const pointerLanes = new Map();
  buttons.forEach((btn, i) => {
    btn.style.left = `${((laneCenter(i) - LAYOUT.laneW / 2) / LAYOUT.W) * 100}%`;
    btn.style.top = `${(LAYOUT.fieldTop / LAYOUT.H) * 100}%`;
    btn.style.width = `${(LAYOUT.laneW / LAYOUT.W) * 100}%`;
    btn.style.height = `${((LAYOUT.keyY + 34 - LAYOUT.fieldTop) / LAYOUT.H) * 100}%`;
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (state.screen !== 'play' || !state.game || state.game.paused) return;
      pointerLanes.set(e.pointerId, i);
      try { btn.setPointerCapture(e.pointerId); } catch { /* ignore */ }
      handlePress(i);
    });
    const end = (e) => {
      if (!pointerLanes.has(e.pointerId)) return;
      pointerLanes.delete(e.pointerId);
      handleRelease(i);
    };
    btn.addEventListener('pointerup', end);
    btn.addEventListener('pointercancel', end);
    btn.addEventListener('lostpointercapture', end);
  });
}

function bindUI() {
  els.songList.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-chart]');
    if (!btn) return;
    state.autoPlay = false;
    audio.ensure();
    startChart(btn.dataset.chart);
  });
  els.btnPause.addEventListener('click', () => togglePause());
  els.btnResume.addEventListener('click', () => { if (state.game && state.game.paused) togglePause(); });
  els.btnRestart.addEventListener('click', () => restartKey());
  els.btnQuit.addEventListener('click', () => showMenu());
  els.btnRetry.addEventListener('click', () => { state.autoPlay = false; if (state.lastChartFile) startChart(state.lastChartFile); });
  els.btnMenu.addEventListener('click', () => showMenu());
}

/* ------------------------------------------------------------------ debug / automation API */

function debugAutoComplete() {
  const g = state.game;
  if (!g || state.screen !== 'play') return null;
  g.engine = new RhythmEngine(g.chart);
  g.seen = 0;
  for (const e of perfectEvents(g.chart)) {
    if (e.type === 'press') g.engine.press(e.lane, e.timeMs);
    else g.engine.release(e.lane, e.timeMs);
  }
  g.engine.advance(g.chart.durationMs);
  g.timeMs = g.chart.durationMs;
  finishGame();
  return state.lastResult;
}

function exposeDebug() {
  window.__lanternBeat = {
    get state() { return state.screen; },
    get game() { return state.game; },
    get index() { return state.index; },
    get lastResult() { return state.lastResult; },
    get timeMs() { return state.game ? state.game.timeMs : -1; },
    startChart(file) { state.autoPlay = false; return startChart(file); },
    startAuto(file) { state.autoPlay = true; return startChart(file); },
    setAuto(value) { state.autoPlay = !!value; if (state.game) state.game.auto = !!value; return state.autoPlay; },
    showMenu,
    togglePause,
    handlePress,
    handleRelease,
    autoComplete: debugAutoComplete,
  };
}

/* ------------------------------------------------------------------ boot */

function showFatal(err) {
  if (typeof console !== 'undefined') console.error(err);
  state.screen = 'fatal';
  els.loading.classList.add('hidden');
  els.menu.classList.add('hidden');
  els.playUI.classList.add('hidden');
  els.laneButtons.classList.add('hidden');
  els.pauseOverlay.classList.add('hidden');
  els.result.classList.add('hidden');
  els.fatal.classList.remove('hidden');
  els.fatal.textContent = '启动失败：' + (err && err.message ? err.message : String(err));
}

async function boot() {
  try {
    renderer = new Renderer(els.canvas);
    audio = new AudioBus();
    bindUI();
    setupLaneButtons();
    const found = await loadIndex();
    state.index = found.data;
    state.chartRoot = new URL('../', found.url).href;
    state.screen = 'menu';
    renderMenu();
    els.loading.classList.add('hidden');
    els.menu.classList.remove('hidden');
    new InputController({ onPress: handlePress, onRelease: handleRelease, onKey: handleAction }).attach(window);
    exposeDebug();
    requestAnimationFrame(frame);
  } catch (err) {
    showFatal(err);
  }
}

boot();
