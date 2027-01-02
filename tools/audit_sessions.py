"""Offline evidence audit. No server, browser, audio playback or third-party dependencies."""
from collections import Counter
from hashlib import sha256
import json
from pathlib import Path
from sys import argv
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[1]
REVIEW = ROOT / "review"
TARGET = "397921009b050c4b4baeb53ed27f777c8893f979"
BANDS = ((95, "S"), (90, "A"), (80, "B"), (70, "C"), (0, "D"))


def require(ok, message):
    if not ok:
        raise ValueError(message)


def load(path):
    return json.loads(path.read_text(encoding="utf-8"))


def result(game, inputs, notes):
    label = game.get("run_name", "single")
    rows = game["history_summary"]["deltas"]
    require(sorted(x["noteId"] for x in rows) == sorted(notes), f"{label}: chart coverage")
    selected = [e for e in inputs if label == "single" or e["label"].startswith(label + ":")]
    downs = Counter(e["note_id"] for e in selected if e["label"].endswith(":down") and e["note_id"] is not None)
    counts = Counter()
    combo = peak = score = 0
    for x in rows:
        i, delta = x["noteId"], x["deltaMs"]
        note = notes[i]
        if x["reason"] == "miss":
            require(delta is None and downs[i] == 0 and x["timeMs"] > note["timeMs"] + 135, f"{label}: missing {i}")
            grade, points = "MISS", 0
        else:
            require(downs[i] == 1 and abs(delta) <= 135, f"{label}: down/window {i}")
            if note["type"] == "hold":
                require(x["reason"] in {"hold-release", "hold-complete"}, f"{label}: hold {i}")
            else:
                require(x["reason"] == "press", f"{label}: tap {i}")
            grade, points = (("PERFECT", 1000) if abs(delta) <= 45 else
                             ("GREAT", 700) if abs(delta) <= 90 else ("GOOD", 400))
        require(x["judgement"] == grade, f"{label}: judgement {i}")
        counts[grade] += 1
        score += points
        combo = combo + 1 if points else 0
        peak = max(combo, peak)
    n = len(notes)
    acc = (score * 10000 + n * 500) // (n * 1000) / 100
    rank = next(b for lo, b in BANDS if acc >= lo)
    got = dict(totalNotes=n, judged=n, perfect=counts["PERFECT"], great=counts["GREAT"],
               good=counts["GOOD"], miss=counts["MISS"], score=score, maxCombo=peak,
               accuracy=acc, rank=rank, fullCombo=counts["MISS"] == 0,
               allPerfect=counts["PERFECT"] == n, completed=True)
    require(got == game["lastResult"], f"{label}: result {got} differs from recorded result")
    require(all(game["history_summary"][k] == counts[k] for k in ("PERFECT", "GREAT", "GOOD", "MISS"))
            and game["history_summary"]["maxCombo"] == peak, f"{label}: history")
    return {"game": label, "input_rows": len(selected), **got}


def pause_evidence(run):
    pause = run["pause"]
    t = pause["time_after_pause_ack"]
    require(all(pause[k] == t for k in ["time_after_wait_1200", "time_before_resume"])
            and 0 <= pause["time_just_after_resume"] - t <= 45
            and pause["history_count_before_ignored_key"] == pause["history_count_after_ignored_key"]
            and pause["pauseOverlayVisibleWhilePaused"] and pause["wall_paused_seconds"] >= 1.2,
            "pause freeze, overlay or ignored input")
    log = run["audio_log"]
    times = [x["perf_ms"] for x in log]
    edges = [i for i in range(1, len(log)) if times[i] - times[i - 1] > 1000]
    require(len(edges) == 1, "ambiguous pause boundary")
    edge = edges[0]
    # In this snapshot every fourth step emits a two-oscillator percussion marker.
    # Use markers to distinguish backing-track starts from intervening hit effects.
    def marker(i):
        return log[i+1]["freq"] == 90 and log[i+2]["freq"] == 50 and times[i+2] - times[i] < 5
    markers = [i for i in range(edge - 2) if marker(i)]
    last = markers[-1]
    require(markers[0] == 0 and marker(edge) and 0 < edge - last <= 6, "unexpected percussion boundary")
    require(all(log[k]["freq"] == log[edge+k]["freq"] for k in range(13)), "opening signature differs")
    require(times[edge] - times[last] > 1000 and times[last+1] - times[last] < 5, "boundary clocks")
    return dict(clock_ms=t, resumed_ms=pause["time_just_after_resume"], wall_pause_s=pause["wall_paused_seconds"], previous_bgm_index=last,
                previous_any_index=edge-1, resume_index=edge, matching_prefix_events=13,
                marked_bgm_gap_ms=round(times[edge]-times[last], 1),
                any_event_gap_ms=round(times[edge]-times[edge-1], 1))


def audit():
    report = {"version": TARGET, "batches": {}}
    for batch in ["sessions", "reproduced"]:
        summary = {}
        for sid, n in [("S1", 17), ("S2", 19), ("S3", 4)]:
            folder, = (REVIEW/batch).glob(sid+"-*")
            a = load(folder/"run.json")
            chart = ROOT/"snapshot"/a["chart_file"]
            require(a["scenario_id"] == folder.name and a["version_commit"] == TARGET
                    and sha256(chart.read_bytes()).hexdigest() == a["chart_sha256"], f"{sid}: identity")
            notes = {x["id"]:x for x in load(chart)["notes"]}
            require(len(a["checks"]) == n and all(x["pass"] is True for x in a["checks"]), f"{sid}: checks")
            errors = a["console"]
            require(not a["page_errors"] and errors and all(
                x["type"] == "error" and urlsplit(x["url"]).path == "/favicon.ico"
                and "404" in x["text"] for x in errors), f"{sid}: console attribution")
            events = list(map(json.loads, (folder/"events.jsonl").read_text(encoding="utf-8").splitlines()))
            inputs = [x for x in events if x["kind"] == "input"]
            for e in inputs:
                i = e["note_id"]
                require((i in notes and e["lane"] == notes[i]["lane"]) or
                        (i is None and e["label"].startswith("extra:empty-press:")), f"{sid}: lane {i}")
                require(e["key"] == "dfjk"[e["lane"]] and e["perf_before_ms"] <= e["perf_after_ms"],
                        f"{sid}: input {i}")
            games = [result(g, inputs, notes) for g in a.get("runs", [a])]
            require(sum(g["input_rows"] for g in games) == len(inputs), f"{sid}: unmatched input rows")
            item = {"path": (folder/"run.json").relative_to(ROOT).as_posix(),
                    "chart_sha256": a["chart_sha256"], "checks": n, "games": games,
                    "input_rows": len(inputs), "favicon_404_utc": [x["wall"] for x in errors]}
            if sid == "S2":
                item["pause"] = pause_evidence(a)
                require(a["pause"] in events, "pause not found in event stream")
            if sid == "S3":
                best = json.loads(a["best_after_reload"])[a["chart_id"]]
                require([x["run"] for x in events if x["kind"] == "R_restart"] ==
                        [g["game"] for g in games[1:]] and
                        best["score"] == max(g["score"] for g in games), "restart/best after reload")
                item["best_after_reload"] = best["score"]
            summary[sid] = item
        report["batches"][batch] = summary
    for sid, row in report["batches"]["sessions"].items():
        require(row["games"] == report["batches"]["reproduced"][sid]["games"], f"{sid}: cross-batch results")
    return report


if __name__ == "__main__":
    got = audit()
    if "--json" in argv:
        print(json.dumps(got, ensure_ascii=False, indent=2))
    else:
        require(got == load(REVIEW/"audit.json"), "published audit differs")
        for name, block in got["batches"].items():
            games = [g for item in block.values() for g in item["games"]]
            print(name, len(games), "games,", sum(g["judged"] for g in games), "judgements,",
                  sum(g["input_rows"] for g in games), "input rows,", block["S2"]["pause"])
        print("PASS: both archived batches agree on all results")
