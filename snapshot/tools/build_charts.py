#!/usr/bin/env python3
"""build_charts.py — 生成《灯影节拍》3 首曲目 × 4 档难度 = 12 张原创谱面。

确定性（固定随机种子）；每次运行都会逐字节复现同一份 charts/ 目录。
规则：
  * 16 分音符网格对齐；入门只在整拍落键，中等在半拍，困难/专家可用网格内的任意点。
  * 同轨相邻音符合法间隔 >= 200ms（含长按结束之后），与 validateChart 的约束一致。
  * 困难/专家会随机出现双押（同一时刻两个不同轨道）。
  * 长按的 durationMs 至少 135ms；生成时取 1 或 2 拍。
"""
import json
import random
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CHARTS = ROOT / "charts"

SONGS = [
    {
        "key": "opening",
        "title": "灯市初上",
        "subtitle": "Lanterns Rising",
        "bpm": 96,
        "artist": "灯影节拍 · 原创曲目",
        "blurb": "上元初更，灯市开张。四轨慢板入门，适合熟悉判定。",
        "counts": {"入门": 64, "中等": 96, "困难": 128, "专家": 176},
        "levels": {"入门": 2, "中等": 5, "困难": 8, "专家": 11},
        "seed": 1101,
    },
    {
        "key": "rain",
        "title": "雨打青瓦",
        "subtitle": "Rain on Tiles",
        "bpm": 128,
        "artist": "灯影节拍 · 原创曲目",
        "blurb": "雨点沿檐角落下，节奏渐密。八分音符与长按交替。",
        "counts": {"入门": 80, "中等": 112, "困难": 180, "专家": 240},
        "levels": {"入门": 3, "中等": 6, "困难": 9, "专家": 12},
        "seed": 2202,
    },
    {
        "key": "longstreet",
        "title": "长街灯火",
        "subtitle": "Long Street Lights",
        "bpm": 150,
        "artist": "灯影节拍 · 原创曲目",
        "blurb": "长街彻夜通明。高速连打、双押与长按的终章。",
        "counts": {"入门": 96, "中等": 150, "困难": 224, "专家": 300},
        "levels": {"入门": 4, "中等": 7, "困难": 10, "专家": 13},
        "seed": 3303,
    },
]
DIFFS = ["入门", "中等", "困难", "专家"]
HOLD_PROB = {"入门": 0.05, "中等": 0.06, "困难": 0.08, "专家": 0.09}
CHORD_PROB = {"入门": 0.0, "中等": 0.0, "困难": 0.06, "专家": 0.10}
FIRST_MS = 2000
TAIL_MS = 2500
MIN_GAP = 200


def candidate_slots(bpm, last_ms, diff):
    step = 60000.0 / bpm / 4.0  # 16 分音符
    n = int((last_ms - FIRST_MS) / step) + 1
    if diff == "入门":
        return [s for s in range(n) if s % 4 == 0], step
    if diff == "中等":
        return [s for s in range(n) if s % 2 == 0], step
    return list(range(n)), step


def try_generate(song, diff, attempt):
    target = song["counts"][diff]
    rng = random.Random(song["seed"] * 1000 + DIFFS.index(diff) * 97 + attempt)
    beat = 60000.0 / song["bpm"]
    last_ms = 96000.0 if song["bpm"] != 150 else 98000.0
    slots, step = candidate_slots(song["bpm"], last_ms, diff)
    rng.shuffle(slots)
    # 双押会额外占一个名额，粗估需要的时刻数
    n_times = max(1, int(target / (1.0 + CHORD_PROB[diff] * 0.5)))
    times = sorted(FIRST_MS + s * step for s in slots[:n_times])

    notes = []
    last_end = [-10**9] * 4
    nid = 1
    for tfloat in times:
        t = int(round(tfloat))
        if len(notes) >= target:
            break
        valid = [l for l in range(4) if t - last_end[l] >= MIN_GAP]
        if not valid:
            return None
        chord = (
            diff in ("困难", "专家")
            and len(valid) >= 2
            and len(notes) + 2 <= target
            and rng.random() < CHORD_PROB[diff]
        )
        lanes = rng.sample(valid, 2 if chord else 1)
        for lane in lanes:
            hold = rng.random() < HOLD_PROB[diff]
            if hold:
                beats = 1 if rng.random() < 0.75 else 2
                dur = int(round(beat * beats))
                if t + dur + 500 > last_ms + 1200:
                    hold = False
            if hold:
                notes.append({"id": nid, "timeMs": t, "lane": lane, "type": "hold", "durationMs": dur})
                last_end[lane] = t + dur
            else:
                notes.append({"id": nid, "timeMs": t, "lane": lane, "type": "tap"})
                last_end[lane] = t
            nid += 1

    if len(notes) != target:
        return None

    # 双押内的两条 note 按 (timeMs, lane) 排序；id 也随后按此顺序重排，保证输出稳定。
    notes.sort(key=lambda n: (n["timeMs"], n["lane"]))
    for i, n in enumerate(notes, 1):
        n["id"] = i

    duration = int((max(n["timeMs"] + n.get("durationMs", 0) for n in notes) + TAIL_MS + 999) // 1000 * 1000)
    chart = {
        "id": f"{song['key']}-{['easy', 'normal', 'hard', 'expert'][DIFFS.index(diff)]}",
        "title": song["title"],
        "subtitle": song["subtitle"],
        "artist": song["artist"],
        "bpm": song["bpm"],
        "difficulty": diff,
        "level": song["levels"][diff],
        "durationMs": duration,
        "notes": notes,
    }
    return chart


def main():
    CHARTS.mkdir(exist_ok=True)
    index = {"version": 1, "note": "《灯影节拍》原创谱面 — 生成脚本 tools/build_charts.py（确定性）", "songs": []}
    summary = []
    for song in SONGS:
        sdir = CHARTS / song["key"]
        sdir.mkdir(exist_ok=True)
        entry = {
            "key": song["key"], "title": song["title"], "subtitle": song["subtitle"],
            "bpm": song["bpm"], "blurb": song["blurb"], "charts": [],
        }
        for diff in DIFFS:
            chart = None
            for attempt in range(60):
                chart = try_generate(song, diff, attempt)
                if chart is not None:
                    break
            if chart is None:
                raise SystemExit(f"cannot generate {song['key']} {diff}")
            fname = {"入门": "easy", "中等": "normal", "困难": "hard", "专家": "expert"}[diff] + ".json"
            (sdir / fname).write_text(json.dumps(chart, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
            entry["charts"].append({
                "difficulty": diff, "level": chart["level"], "file": f"charts/{song['key']}/{fname}",
                "noteCount": len(chart["notes"]), "durationMs": chart["durationMs"],
            })
            summary.append((chart["id"], len(chart["notes"]),
                            sum(1 for n in chart["notes"] if n["type"] == "hold"),
                            chart["durationMs"], sum(1 for n in chart["notes"] if n["type"] == "hold")))
            print(f"{chart['id']:<16} notes={len(chart['notes']):>3} "
                  f"holds={sum(1 for n in chart['notes'] if n['type'] == 'hold'):>2} "
                  f"duration={chart['durationMs']}ms level={chart['level']}")
        index["songs"].append(entry)
    (CHARTS / "index.json").write_text(json.dumps(index, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print("written", CHARTS / "index.json")


if __name__ == "__main__":
    main()
