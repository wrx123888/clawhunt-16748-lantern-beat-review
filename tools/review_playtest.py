#!/usr/bin/env python3
"""Independent, real-browser playtest for ClawHunt order #16748.

Drives the frozen v1.0 Lantern Beat snapshot through three review scenarios
with real keyboard events from Playwright's CDP connection to Chrome.  It
records the game's own judgement history, the result screen, console/network
errors, pause timing, persistence and screenshots.

Run from the delivery root:
    python tools/review_playtest.py
    python tools/review_playtest.py --only S1,S2
"""
from __future__ import annotations

import argparse
import asyncio
import hashlib
import json
import os
import platform
import sys
import threading
import time
from datetime import datetime, timezone
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any

import tempfile


ROOT = Path(__file__).resolve().parent.parent
SNAPSHOT = ROOT / "snapshot"
SESSIONS: Path  # assigned only after safe-output checks
VERSION_COMMIT = "397921009b050c4b4baeb53ed27f777c8893f979"
CHROME = Path(
    os.environ.get(
        "CHROME_PATH",
        r"C:\Program Files\Google\Chrome\Application\chrome.exe",
    )
)
BASE_PATH = "/reference/"
WINDOW_PERFECT = 45
WINDOW_GREAT = 90
WINDOW_GOOD = 135
KEY = {0: "d", 1: "f", 2: "j", 3: "k"}
CHARTS = {
    "S1": "charts/opening/hard.json",
    "S2": "charts/rain/normal.json",
    "S3": "charts/longstreet/expert.json",
}
SCENARIO_IDS = {
    "S1": "S1-opening-hard",
    "S2": "S2-rain-normal-pause-restart",
    "S3": "S3-longstreet-expert-persistence",
}


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="milliseconds").replace("+00:00", "Z")


def read_json(rel: str) -> Any:
    return json.loads((SNAPSHOT / rel).read_text(encoding="utf-8"))


def write_json(path: Path, value: Any) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(value, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n")


class QuietHandler(SimpleHTTPRequestHandler):
    """Serve the frozen snapshot exactly as a plain static server would."""

    def log_message(self, fmt: str, *args: Any) -> None:  # noqa: D401
        return


INIT_JS = r"""
(() => {
  if (window.__reviewInstalled) return;
  window.__reviewInstalled = true;
  window.__review = { events: [], audio: [] };
  for (const typ of ['keydown', 'keyup']) {
    window.addEventListener(typ, e => {
      window.__review.events.push({
        kind: typ, code: e.code, key: e.key, isTrusted: e.isTrusted, repeat: e.repeat,
        perf_ms: performance.now(), state: window.__lanternBeat ? window.__lanternBeat.state : null,
        chart: window.__lanternBeat && window.__lanternBeat.game ? window.__lanternBeat.game.chart.id : null
      });
    }, true);
  }
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC && !AC.prototype.__reviewAudioPatched) {
      AC.prototype.__reviewAudioPatched = true;
      const orig = AC.prototype.createOscillator;
      AC.prototype.createOscillator = function () {
        const osc = orig.call(this);
        let plannedFreq = null;
        const origSetValue = osc.frequency.setValueAtTime.bind(osc.frequency);
        osc.frequency.setValueAtTime = function (value, when) {
          plannedFreq = value;
          return origSetValue(value, when);
        };
        const os = osc.start.bind(osc);
        osc.start = function (when) {
          try {
            window.__review.audio.push({
              freq: plannedFreq === null ? osc.frequency.value : plannedFreq,
              when: when,
              ctx_time: osc.context.currentTime,
              perf_ms: performance.now(),
              screen: window.__lanternBeat ? window.__lanternBeat.state : null,
              paused: !!(window.__lanternBeat && window.__lanternBeat.game && window.__lanternBeat.game.paused)
            });
          } catch (e) {}
          return os(when);
        };
        return osc;
      };
    }
  } catch (e) {}
})();
"""

CLOCK_JS = r"""
() => {
  const b = window.__lanternBeat;
  if (!b) return {state: 'no-app', timeMs: -1, paused: false, ended: false, chart: null};
  const g = b.game;
  if (!g) return {state: b.state, timeMs: -1, paused: false, ended: false, chart: null};
  return {
    state: b.state, timeMs: g.timeMs, paused: !!g.paused, ended: !!g.ended,
    chart: g.chart && g.chart.id, perf_now: performance.now(),
    startPerf: g.startPerf, pausedAt: g.pausedAt
  };
}
"""

FULL_RESULT_JS = r"""
() => {
  const b = window.__lanternBeat, g = b.game;
  const txt = id => document.getElementById(id) ? document.getElementById(id).textContent : null;
  const hist = g && g.engine && Array.isArray(g.engine.history) ? g.engine.history : [];
  const best = localStorage.getItem('lanternBeat.best.v1');
  return {
    state: b.state, timeMs: b.timeMs, chartId: g ? g.chart.id : null,
    chartTitle: g ? g.chart.title : null, difficulty: g ? g.chart.difficulty : null,
    level: g ? g.chart.level : null, paused: g ? !!g.paused : null, ended: g ? !!g.ended : null,
    lastResult: b.lastResult,
    history: hist,
    resultDom: {
      rank: txt('resRank'), score: txt('resScore'), accuracy: txt('resAcc'), combo: txt('resCombo'),
      perfect: txt('resPerfect'), great: txt('resGreat'), good: txt('resGood'), miss: txt('resMiss'),
      badge: txt('resBadge'), best: txt('resBest'),
      title: document.title,
      resultVisible: !document.getElementById('result').classList.contains('hidden')
    },
    best: best,
    reviewEvents: window.__review ? window.__review.events.length : null,
    audioLog: window.__review ? window.__review.audio : []
  };
}
"""


class BrowserSession:
    def __init__(self, context: Any, page: Any, port: int, browser_version: str):
        self.context = context
        self.page = page
        self.port = port
        self.browser_version = browser_version
        self.console: list[dict[str, Any]] = []
        self.page_errors: list[dict[str, Any]] = []
        self.http_errors: list[dict[str, Any]] = []
        self.failed_requests: list[dict[str, Any]] = []

        def on_console(msg: Any) -> None:
            loc = getattr(msg, "location", {}) or {}
            self.console.append({
                "type": msg.type,
                "text": msg.text,
                "url": loc.get("url"),
                "line": loc.get("lineNumber"),
                "column": loc.get("columnNumber"),
                "wall": now_iso(),
            })

        def on_pageerror(err: Any) -> None:
            self.page_errors.append({"message": str(err), "stack": getattr(err, "stack", None), "wall": now_iso()})

        def on_response(resp: Any) -> None:
            if resp.status >= 400:
                self.http_errors.append({"status": resp.status, "url": resp.url, "method": resp.request.method})

        def on_requestfailed(req: Any) -> None:
            self.failed_requests.append({"url": req.url, "method": req.method, "failure": req.failure})

        page.on("console", on_console)
        page.on("pageerror", on_pageerror)
        page.on("response", on_response)
        page.on("requestfailed", on_requestfailed)

    def url(self) -> str:
        return f"http://127.0.0.1:{self.port}{BASE_PATH}"

    async def boot(self) -> None:
        await self.context.add_init_script(INIT_JS)
        await self.page.goto(self.url(), wait_until="domcontentloaded", timeout=30000)
        await self.page.wait_for_function(
            "() => window.__lanternBeat && window.__lanternBeat.state === 'menu'", timeout=30000
        )
        await self.page.wait_for_timeout(500)

    async def screenshot(self, directory: Path, name: str) -> str:
        p = directory / name
        await self.page.screenshot(path=str(p), full_page=False)
        return str(name)

    async def clock(self) -> dict[str, Any]:
        return await self.page.evaluate(CLOCK_JS)

    async def full(self) -> dict[str, Any]:
        return await self.page.evaluate(FULL_RESULT_JS)

    async def menu_snapshot(self, directory: Path) -> dict[str, Any]:
        data = await self.page.evaluate(
            """() => {
              const cards = [...document.querySelectorAll('.song-card')].map(card => ({
                title: card.querySelector('.song-name')?.childNodes[0]?.textContent?.trim(),
                best: card.querySelector('.song-best')?.textContent?.trim(),
                buttons: [...card.querySelectorAll('button.diff-btn')].map(b => ({
                  aria: b.getAttribute('aria-label'), chart: b.getAttribute('data-chart'),
                  text: b.innerText.trim()
                }))
              }));
              const b = window.__lanternBeat;
              return {screen: b ? b.state : null, title: document.title,
                      cards, buttonCount: cards.reduce((n,c) => n + c.buttons.length, 0),
                      best: localStorage.getItem('lanternBeat.best.v1')};
            }"""
        )
        await self.screenshot(directory, "01-menu.png")
        return data

    async def enter_chart(self, chart: str, directory: Path) -> dict[str, Any]:
        # Click the actual accessible difficulty button, as a user would.
        selector = f'button.diff-btn[data-chart="{chart}"]'
        await self.page.locator(selector).click()
        await self.page.wait_for_function(
            "() => window.__lanternBeat && window.__lanternBeat.state === 'play' && window.__lanternBeat.game && window.__lanternBeat.game.chart.id",
            timeout=20000,
        )
        # The previous wait can return while chart metadata loads. Wait on the actual id.
        await self.page.wait_for_function(
            "(id) => window.__lanternBeat?.state === 'play' && window.__lanternBeat.game?.chart?.id === id",
            arg=read_json(chart)["id"],
            timeout=20000,
        )
        await self.screenshot(directory, "02-countdown.png")
        await self.page.wait_for_function(
            "() => window.__lanternBeat.state === 'play' && window.__lanternBeat.timeMs >= 0", timeout=15000
        )
        await self.screenshot(directory, "03-play-start.png")
        return await self.clock()


def plan_actions(chart: dict[str, Any], *, delays: dict[int, int] | None = None, skip: set[int] | None = None) -> list[dict[str, Any]]:
    """Translate chart notes into real key down/up actions at chart-time positions."""
    delays = delays or {}
    skip = skip or set()
    actions: list[dict[str, Any]] = []
    for n in chart["notes"]:
        nid = int(n["id"])
        if nid in skip:
            continue
        d = int(delays.get(nid, 0))
        at = int(n["timeMs"]) + d
        key = KEY[int(n["lane"])]
        actions.append({"at": at, "kind": "down", "key": key, "lane": n["lane"], "note_id": nid, "label": f"note:{nid}:down"})
        if n["type"] == "tap":
            up = at + 25
        else:
            up = at + int(n["durationMs"]) - 10
        actions.append({"at": up, "kind": "up", "key": key, "lane": n["lane"], "note_id": nid, "label": f"note:{nid}:up"})
    return sorted(actions, key=lambda a: (a["at"], 0 if a["kind"] == "up" else 1, a["lane"]))


async def send_action(page: Any, action: dict[str, Any]) -> None:
    if action["kind"] == "down":
        await page.keyboard.down(action["key"])
    else:
        await page.keyboard.up(action["key"])


async def read_short(page: Any) -> dict[str, Any]:
    return await page.evaluate(CLOCK_JS)


async def schedule_play(
    sess: BrowserSession,
    actions: list[dict[str, Any]],
    events: list[dict[str, Any]],
    *,
    pause_at: int | None = None,
    log_prefix: str = "",
    early_ms: int = 6,
) -> dict[str, Any]:
    """Drive actions in chart time. Time is read from the game's clock, not a sleep-only schedule."""
    page = sess.page
    actions = list(actions)
    ai = 0
    pause_done = pause_at is None
    pause_record: dict[str, Any] = {}
    deadline = time.monotonic() + 160.0
    last_clock: dict[str, Any] = {}
    while True:
        c = await read_short(page)
        last_clock = c
        if c["state"] == "result":
            break
        if time.monotonic() > deadline:
            raise RuntimeError(f"timeout at action {ai}/{len(actions)} clock={c}")
        if c["state"] != "play":
            await asyncio.sleep(0.005)
            continue

        now = c["timeMs"]
        if not pause_done and pause_at is not None and now >= pause_at:
            # Enter pause via the real P key (InputController -> handleAction -> togglePause).
            before = await sess.full()
            wall_before = time.monotonic()
            await page.keyboard.press("p")
            await page.wait_for_function("() => window.__lanternBeat.game && window.__lanternBeat.game.paused === true", timeout=3000)
            after_p = await sess.full()
            overlay_visible_while_paused = await page.evaluate("!document.getElementById('pauseOverlay').classList.contains('hidden')")
            await sess.screenshot(Path(events[0]["session_dir"]), "04-paused.png")
            await page.wait_for_timeout(1200)
            after_wait = await sess.full()
            hist_before_ignored = len(after_wait["history"])
            # Real keypress while paused: must be ignored, no history change.
            await page.keyboard.down("d")
            await page.keyboard.up("d")
            after_ignored = await sess.full()
            hist_after_ignored = len(after_ignored["history"])
            await page.wait_for_timeout(300)
            before_resume = await sess.full()
            wall_paused = time.monotonic() - wall_before
            await page.keyboard.press("p")
            await page.wait_for_function("() => window.__lanternBeat.game && window.__lanternBeat.game.paused === false", timeout=3000)
            resumed = await sess.full()
            pause_record = {
                "pause_triggered_at_chart_ms": before["timeMs"],
                "time_before_pause": before["timeMs"],
                "time_after_pause_ack": after_p["timeMs"],
                "time_after_wait_1200": after_wait["timeMs"],
                "time_before_resume": before_resume["timeMs"],
                "time_just_after_resume": resumed["timeMs"],
                "wall_paused_seconds": round(wall_paused, 4),
                "history_count_before_ignored_key": hist_before_ignored,
                "history_count_after_ignored_key": hist_after_ignored,
                "ignored_key_had_no_effect": hist_before_ignored == hist_after_ignored,
                "paused": after_wait["paused"],
                "pauseOverlayVisibleWhilePaused": overlay_visible_while_paused,
            }
            events.append({"kind": "pause-test", "wall": now_iso(), **pause_record})
            await sess.screenshot(Path(events[0]["session_dir"]), "05-resumed.png")
            pause_done = True
            continue

        # Emit all actions whose chart time has arrived.
        sent_any = False
        while ai < len(actions) and now >= actions[ai]["at"] - early_ms:
            a = actions[ai]
            wall_perf_before = await page.evaluate("() => performance.now()")
            await send_action(page, a)
            wall_perf_after = await page.evaluate("() => performance.now()")
            ev = {
                "kind": "input",
                "label": log_prefix + a["label"],
                "key": a["key"],
                "lane": a["lane"],
                "note_id": a["note_id"],
                "due_chart_ms": a["at"],
                "clock_before_ms": now,
                "perf_before_ms": wall_perf_before,
                "perf_after_ms": wall_perf_after,
                "wall": now_iso(),
            }
            events.append(ev)
            ai += 1
            sent_any = True
            # update local clock cheaply only after sending bursts; use known due for burst gating
            if ai < len(actions) and now + 2 < actions[ai]["at"] - early_ms:
                break
        if sent_any:
            continue
        await asyncio.sleep(0.0008)
    # finishGame() runs synchronously on the last tap, before the matching keyup
    # would have been sent. Release every lane key so a following R restart does
    # not inherit a stale InputController.down entry from the previous run.
    for k in ("d", "f", "j", "k"):
        await page.keyboard.up(k)
    return {"last_clock": last_clock, "actions_sent": ai, "pause": pause_record}


def summarize_history(history: list[dict[str, Any]]) -> dict[str, Any]:
    from collections import Counter
    cnt = Counter(h.get("judgement") for h in history)
    scored = [h for h in history if h.get("judgement") == "PERFECT" or h.get("judgement") in ("GREAT", "GOOD")]
    combos = []
    c = 0
    for h in history:
        if h.get("judgement") in ("PERFECT", "GREAT", "GOOD"):
            c += 1
        else:
            c = 0
        combos.append(c)
    return {
        "judged": len(history),
        "PERFECT": cnt.get("PERFECT", 0),
        "GREAT": cnt.get("GREAT", 0),
        "GOOD": cnt.get("GOOD", 0),
        "MISS": cnt.get("MISS", 0),
        "maxCombo": max(combos) if combos else 0,
        "deltas": [
            {"noteId": h.get("noteId"), "judgement": h.get("judgement"), "deltaMs": h.get("deltaMs"), "reason": h.get("reason"), "timeMs": h.get("timeMs")}
            for h in history
        ],
    }


def result_checks(r: dict[str, Any], expected: dict[str, Any], hist: dict[str, Any]) -> list[dict[str, Any]]:
    out = []
    for k in ("totalNotes", "perfect", "great", "good", "miss", "score", "accuracy", "maxCombo", "rank"):
        if k in expected:
            got = r.get(k)
            out.append({"check": f"result.{k}", "expected": expected[k], "actual": got, "pass": got == expected[k]})
    out.append({"check": "history.perfect", "expected": expected.get("perfect"), "actual": hist["PERFECT"], "pass": hist["PERFECT"] == expected.get("perfect")})
    out.append({"check": "history.great", "expected": expected.get("great"), "actual": hist["GREAT"], "pass": hist["GREAT"] == expected.get("great")})
    out.append({"check": "history.good", "expected": expected.get("good"), "actual": hist["GOOD"], "pass": hist["GOOD"] == expected.get("good")})
    out.append({"check": "history.miss", "expected": expected.get("miss"), "actual": hist["MISS"], "pass": hist["MISS"] == expected.get("miss")})
    out.append({"check": "history.maxCombo", "expected": expected.get("maxCombo"), "actual": hist["maxCombo"], "pass": hist["maxCombo"] == expected.get("maxCombo")})
    return out


async def new_context(browser: Any) -> tuple[Any, Any]:
    context = await browser.new_context(viewport={"width": 1280, "height": 800}, device_scale_factor=1)
    page = await context.new_page()
    return context, page


def base_meta(browser_version: str, port: int) -> dict[str, Any]:
    return {
        "schema_version": "1.0",
        "version_commit": VERSION_COMMIT,
        "environment": {
            "os": platform.platform(),
            "python": platform.python_version(),
            "node": "v22.24.0",
            "browser": f"Google Chrome {browser_version} (headless via Playwright CDP)",
            "viewport": "1280x800",
            "server": f"http://127.0.0.1:{port} (temporary local static server for the experiment only)",
            "audio_audibility": "not physically auditioned; AudioContext oscillator scheduling was instrumented",
        },
        "started_at": now_iso(),
    }


async def run_s1(browser: Any, port: int, bver: str) -> dict[str, Any]:
    sid = SCENARIO_IDS["S1"]
    directory = SESSIONS / sid
    directory.mkdir(parents=True, exist_ok=True)
    context, page = await new_context(browser)
    sess = BrowserSession(context, page, port, bver)
    await sess.boot()
    menu = await sess.menu_snapshot(directory)
    chart = read_json(CHARTS["S1"])
    meta = base_meta(bver, port)
    meta.update({"scenario_id": sid, "chart_file": CHARTS["S1"], "chart_id": chart["id"],
                 "chart_sha256": hashlib.sha256((SNAPSHOT / CHARTS["S1"]).read_bytes()).hexdigest()})
    events: list[dict[str, Any]] = []
    # Every stateful action below is a real Playwright keyboard event (isTrusted=true).
    actions = plan_actions(chart, delays={3: 68, 5: 108}, skip={8})
    actions.append({"at": 8000, "kind": "down", "key": "d", "lane": 0, "note_id": None, "label": "extra:empty-press:down"})
    actions.append({"at": 8025, "kind": "up", "key": "d", "lane": 0, "note_id": None, "label": "extra:empty-press:up"})
    actions.sort(key=lambda a: (a["at"], 0 if a["kind"] == "up" else 1, a["lane"]))
    events.append({"kind": "session_meta", "session_dir": str(directory), "scenario_id": sid})
    events.append({"kind": "menu", "snapshot": menu})
    started = await sess.enter_chart(CHARTS["S1"], directory)
    events.append({"kind": "play_started", "clock": started, "wall": now_iso()})
    await schedule_play(sess, actions, events)
    final = await sess.full()
    await sess.screenshot(directory, "04-result.png")
    hist = summarize_history(final["history"])
    expected = {"totalNotes": 128, "perfect": 125, "great": 1, "good": 1, "miss": 1,
                "score": 126100, "accuracy": 98.52, "maxCombo": 120, "rank": "S"}
    checks = result_checks(final["lastResult"], expected, hist)
    # add timing checks for intentionally graded notes
    for nid, want in ((3, "GREAT"), (5, "GOOD"), (8, "MISS")):
        h = [x for x in final["history"] if x.get("noteId") == nid]
        checks.append({"check": f"history.note{nid}", "expected": want, "actual": h[0].get("judgement") if h else None, "pass": bool(h and h[0].get("judgement") == want)})
    summary = {
        **meta, "ended_at": now_iso(), "menu": menu, "started_clock": started,
        "plan": {"delays_ms": {"3": 68, "5": 108}, "skip_note_ids": [8], "extra_empty_press_at_ms": 8000},
        "final_state": final["state"], "lastResult": final["lastResult"], "history_summary": hist,
        "result_dom": final["resultDom"], "best": final["best"], "expected": expected, "checks": checks,
        "console": sess.console, "page_errors": sess.page_errors, "http_errors": sess.http_errors,
        "failed_requests": sess.failed_requests,
        "review_event_count": len(await page.evaluate("() => window.__review.events")),
    }
    write_json(directory / "run.json", summary)
    with (directory / "events.jsonl").open("w", encoding="utf-8", newline="\n") as f:
        for e in events:
            e2 = {k: v for k, v in e.items() if k != "session_dir"}
            f.write(json.dumps(e2, ensure_ascii=False) + "\n")
    (directory / "console.log").write_text("\n".join(f"[{c['type']}] {c['text']}" for c in sess.console) + "\n", encoding="utf-8")
    await context.close()
    return summary


async def run_s2(browser: Any, port: int, bver: str) -> dict[str, Any]:
    sid = SCENARIO_IDS["S2"]
    directory = SESSIONS / sid
    directory.mkdir(parents=True, exist_ok=True)
    context, page = await new_context(browser)
    sess = BrowserSession(context, page, port, bver)
    await sess.boot()
    menu = await sess.menu_snapshot(directory)
    chart = read_json(CHARTS["S2"])
    meta = base_meta(bver, port)
    meta.update({"scenario_id": sid, "chart_file": CHARTS["S2"], "chart_id": chart["id"],
                 "chart_sha256": hashlib.sha256((SNAPSHOT / CHARTS["S2"]).read_bytes()).hexdigest()})
    events: list[dict[str, Any]] = [{"kind": "session_meta", "session_dir": str(directory), "scenario_id": sid},
                                    {"kind": "menu", "snapshot": menu}]
    started = await sess.enter_chart(CHARTS["S2"], directory)
    events.append({"kind": "play_started", "clock": started, "wall": now_iso()})
    actions = plan_actions(chart)
    await schedule_play(sess, actions, events, pause_at=44000)
    final = await sess.full()
    await sess.screenshot(directory, "06-result.png")
    hist = summarize_history(final["history"])
    expected = {"totalNotes": 112, "perfect": 112, "great": 0, "good": 0, "miss": 0,
                "score": 112000, "accuracy": 100.0, "maxCombo": 112, "rank": "S"}
    checks = result_checks(final["lastResult"], expected, hist)
    pause = next((e for e in events if e["kind"] == "pause-test"), {})
    checks += [
        {"check": "pause.status", "expected": "paused for >=1.2s wall", "actual": pause.get("paused"), "pass": pause.get("paused") is True},
        {"check": "pause.clock_frozen_after_pause_ack", "expected": 0, "actual": pause.get("time_after_wait_1200", 0) - pause.get("time_after_pause_ack", 0), "pass": pause.get("time_after_wait_1200") == pause.get("time_after_pause_ack") and pause.get("time_before_resume") == pause.get("time_after_pause_ack")},
        {"check": "pause.ignored_key", "expected": True, "actual": pause.get("ignored_key_had_no_effect"), "pass": pause.get("ignored_key_had_no_effect") is True},
        {"check": "pause.overlay_visible", "expected": True, "actual": pause.get("pauseOverlayVisibleWhilePaused"), "pass": pause.get("pauseOverlayVisibleWhilePaused") is True},
    ]
    # Restart from result using R, then confirm it is the same chart and state reset.
    await page.keyboard.press("r")
    await page.wait_for_function("() => window.__lanternBeat.state === 'play' && window.__lanternBeat.game && window.__lanternBeat.game.chart.id === 'rain-normal'", timeout=8000)
    restart_clock = await sess.clock()
    await sess.screenshot(directory, "07-after-R-restart.png")
    await page.keyboard.press("Escape")
    await page.wait_for_function("() => window.__lanternBeat.state === 'menu'", timeout=5000)
    menu_after = await sess.menu_snapshot(directory)
    await sess.screenshot(directory, "08-menu-best-after-result.png")
    checks.append({"check": "R_restart_same_chart", "expected": "rain-normal in play", "actual": restart_clock["chart"], "pass": restart_clock["chart"] == "rain-normal" and restart_clock["state"] == "play"})
    summary = {
        **meta, "ended_at": now_iso(), "menu": menu, "started_clock": started,
        "plan": {"all_notes_default_perfect": True, "pause_at_chart_ms": 44000, "attempted_ignored_key_while_paused": "d", "restart_with": "R"},
        "pause": pause, "final_state": final["state"], "lastResult": final["lastResult"],
        "history_summary": hist, "result_dom": final["resultDom"], "best": final["best"],
        "restart_clock": restart_clock, "menu_after_result": menu_after, "expected": expected,
        "checks": checks, "console": sess.console, "page_errors": sess.page_errors,
        "http_errors": sess.http_errors, "failed_requests": sess.failed_requests,
        "audio_log": final.get("audioLog", []),
    }
    write_json(directory / "run.json", summary)
    with (directory / "events.jsonl").open("w", encoding="utf-8", newline="\n") as f:
        for e in events:
            e2 = {k: v for k, v in e.items() if k != "session_dir"}
            f.write(json.dumps(e2, ensure_ascii=False) + "\n")
    (directory / "console.log").write_text("\n".join(f"[{c['type']}] {c['text']}" for c in sess.console) + "\n", encoding="utf-8")
    await context.close()
    return summary


async def run_s3(browser: Any, port: int, bver: str) -> dict[str, Any]:
    sid = SCENARIO_IDS["S3"]
    directory = SESSIONS / sid
    directory.mkdir(parents=True, exist_ok=True)
    context, page = await new_context(browser)
    sess = BrowserSession(context, page, port, bver)
    await sess.boot()
    menu0 = await sess.menu_snapshot(directory)
    chart = read_json(CHARTS["S3"])
    meta = base_meta(bver, port)
    meta.update({"scenario_id": sid, "chart_file": CHARTS["S3"], "chart_id": chart["id"],
                 "chart_sha256": hashlib.sha256((SNAPSHOT / CHARTS["S3"]).read_bytes()).hexdigest()})
    events: list[dict[str, Any]] = [{"kind": "session_meta", "session_dir": str(directory), "scenario_id": sid},
                                    {"kind": "menu", "snapshot": menu0}]
    runs: list[dict[str, Any]] = []

    async def wait_menu_and_click(tag: str) -> dict[str, Any]:
        if (await sess.clock())["state"] != "menu":
            await page.keyboard.press("Escape")
            await page.wait_for_function("() => window.__lanternBeat.state === 'menu'", timeout=5000)
            await page.wait_for_timeout(250)
        return await sess.enter_chart(CHARTS["S3"], directory)

    async def finish_run(run_name: str, expected: dict[str, Any]) -> dict[str, Any]:
        final = await sess.full()
        await sess.screenshot(directory, f"{run_name}-result.png")
        hist = summarize_history(final["history"])
        checks = result_checks(final["lastResult"], expected, hist)
        rr = {"run_name": run_name, "lastResult": final["lastResult"], "history_summary": hist,
              "result_dom": final["resultDom"], "best": final["best"], "expected": expected,
              "checks": checks, "final_state": final["state"], "captured_at": now_iso()}
        runs.append(rr)
        return rr

    # ---- Run 1: clean all-PERFECT 300-note play ----
    st = await wait_menu_and_click("all-perfect")
    events.append({"kind": "play_started", "run": "all-perfect", "clock": st, "wall": now_iso()})
    await schedule_play(sess, plan_actions(chart), events, log_prefix="all-perfect:")
    exp1 = {"totalNotes": 300, "perfect": 300, "great": 0, "good": 0, "miss": 0,
            "score": 300000, "accuracy": 100.0, "maxCombo": 300, "rank": "S"}
    r1 = await finish_run("all-perfect", exp1)

    # ---- Run 2: R from result; omit the first hold (note id 2) -> one MISS, 299 PERFECT ----
    await page.keyboard.press("r")
    await page.wait_for_function("() => window.__lanternBeat.state === 'play' && window.__lanternBeat.game && window.__lanternBeat.game.chart.id === 'longstreet-expert'", timeout=8000)
    clk = await sess.clock()
    events.append({"kind": "R_restart", "run": "one-miss", "clock": clk})
    await page.wait_for_function("() => window.__lanternBeat.timeMs >= 0", timeout=15000)
    await schedule_play(sess, plan_actions(chart, skip={2}), events, log_prefix="one-miss:")
    exp2 = {"totalNotes": 300, "perfect": 299, "great": 0, "good": 0, "miss": 1,
            "score": 299000, "accuracy": 99.67, "maxCombo": 298, "rank": "S"}
    r2 = await finish_run("one-miss", exp2)

    # ---- Run 3: R from result; send no lane keys -> all 300 MISS / accuracy 0 / D ----
    await page.keyboard.press("r")
    await page.wait_for_function("() => window.__lanternBeat.state === 'play' && window.__lanternBeat.game && window.__lanternBeat.game.chart.id === 'longstreet-expert'", timeout=8000)
    clk = await sess.clock()
    events.append({"kind": "R_restart", "run": "all-miss", "clock": clk})
    await page.wait_for_function("() => window.__lanternBeat.state === 'result'", timeout=130000)
    exp3 = {"totalNotes": 300, "perfect": 0, "great": 0, "good": 0, "miss": 300,
            "score": 0, "accuracy": 0.0, "maxCombo": 0, "rank": "D"}
    r3 = await finish_run("all-miss", exp3)

    # ---- Reload persistence after all-miss: the 300,000 all-PERFECT best must remain ----
    await page.reload(wait_until="domcontentloaded")
    await page.wait_for_function("() => window.__lanternBeat && window.__lanternBeat.state === 'menu'", timeout=30000)
    await page.wait_for_timeout(400)
    menu_after_reload = await sess.menu_snapshot(directory)
    await sess.screenshot(directory, "09-menu-best-after-reload.png")
    stored = await page.evaluate("() => localStorage.getItem('lanternBeat.best.v1')")
    checks = [
        {"check": "all-perfect", "expected": "300/300 S 300000", "actual": f"{r1['lastResult']['perfect']}/{r1['lastResult']['totalNotes']} {r1['lastResult']['rank']} {r1['lastResult']['score']}", "pass": all(c["pass"] for c in r1["checks"])},
        {"check": "one-miss", "expected": "299 PERFECT / 1 MISS / 99.67 / S", "actual": f"{r2['lastResult']['perfect']}/{r2['lastResult']['totalNotes']} {r2['lastResult']['miss']} {r2['lastResult']['accuracy']} {r2['lastResult']['rank']}", "pass": all(c["pass"] for c in r2["checks"])},
        {"check": "all-miss", "expected": "300 MISS / 0 / D", "actual": f"{r3['lastResult']['miss']} {r3['lastResult']['score']} {r3['lastResult']['rank']}", "pass": all(c["pass"] for c in r3["checks"])},
        {"check": "reload_best_persisted", "expected": "300000 score record", "actual": stored, "pass": bool(stored and "300000" in stored)},
    ]
    summary = {
        **meta, "ended_at": now_iso(), "menu_initial": menu0, "runs": runs,
        "menu_after_reload": menu_after_reload, "best_after_reload": stored, "checks": checks,
        "console": sess.console, "page_errors": sess.page_errors, "http_errors": sess.http_errors,
        "failed_requests": sess.failed_requests,
    }
    write_json(directory / "run.json", summary)
    with (directory / "events.jsonl").open("w", encoding="utf-8", newline="\n") as f:
        for e in events:
            e2 = {k: v for k, v in e.items() if k != "session_dir"}
            f.write(json.dumps(e2, ensure_ascii=False) + "\n")
    (directory / "console.log").write_text("\n".join(f"[{c['type']}] {c['text']}" for c in sess.console) + "\n", encoding="utf-8")
    await context.close()
    return summary


async def main_async(only: set[str]) -> None:
    SESSIONS.mkdir(parents=True, exist_ok=True)
    handler = partial(QuietHandler, directory=str(SNAPSHOT))
    srv = ThreadingHTTPServer(("127.0.0.1", 0), handler)
    port = srv.server_address[1]
    th = threading.Thread(target=srv.serve_forever, daemon=True)
    th.start()
    started_wall = time.monotonic()
    from playwright.async_api import async_playwright
    async with async_playwright() as pw:
        browser = await pw.chromium.launch(
            headless=True,
            executable_path=str(CHROME),
            args=["--autoplay-policy=no-user-gesture-required", "--mute-audio", "--no-sandbox", "--disable-dev-shm-usage"],
        )
        bver = browser.version
        print("BROWSER", bver, "PORT", port, "COMMIT", VERSION_COMMIT, flush=True)
        for code, func in (("S1", run_s1), ("S2", run_s2), ("S3", run_s3)):
            if code not in only:
                continue
            print(f"START {code} at +{time.monotonic()-started_wall:.1f}s", flush=True)
            s = await func(browser, port, bver)
            fails = [c for c in s.get("checks", []) if not c.get("pass")]
            print(f"END {code}: state={s.get('final_state', 'multiple')} checks={len(s.get('checks', []))} fails={len(fails)} console={len(s.get('console', []))} page_errors={len(s.get('page_errors', []))} t={time.monotonic()-started_wall:.1f}s", flush=True)
            if fails:
                print("FAILED_CHECKS", json.dumps(fails, ensure_ascii=False)[:4000], flush=True)
        await browser.close()
    srv.shutdown()
    print("DONE", round(time.monotonic() - started_wall, 1), "s", flush=True)


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--only", default="S1,S2,S3", help="comma separated scenarios")
    ap.add_argument("--out", help="new directory outside the package, relative to root or absolute")
    args = ap.parse_args()
    only = {x.strip() for x in args.only.split(",") if x.strip()}
    if not only or not only <= {"S1", "S2", "S3"}:
        ap.error("choose S1, S2 or S3")
    out = Path(args.out) if args.out else ROOT.parent / ("lantern-retest-" + datetime.now(timezone.utc).strftime("%Y%m%d-%H%M%S-%f"))
    SESSIONS = (ROOT / out).resolve()
    if SESSIONS.is_relative_to(ROOT.resolve()) or SESSIONS.exists():
        ap.error("choose a NEW output directory OUTSIDE the delivery; refusing to overwrite evidence")
    SESSIONS.mkdir(parents=True, exist_ok=False)
    print("Evidence:", SESSIONS)
    with tempfile.TemporaryDirectory(dir=SESSIONS, prefix=".runner-") as temp:
        os.environ.update(TEMP=temp, TMP=temp, TEMPDIR=temp)
        asyncio.run(main_async(only))
