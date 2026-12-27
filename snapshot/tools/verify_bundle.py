#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""verify_bundle.py — 《灯影节拍》题包的一键结构自检（仅 Python 标准库）。

用法（在 lantern-beat 根目录或任意目录）：
    python tools/verify_bundle.py

检查：必需文件齐全、12 张谱面合法（复刻 validateChart 的约束）、索引与清单一致、
运行时文件无外链、Node/浏览器测试原始输出已记录、file-manifest.sha256 逐文件哈希。
退出码 0 = 全部 PASS；1 = 有 FAIL。
"""
from __future__ import annotations

import hashlib
import json
import re
import sys
from pathlib import Path

try:  # Windows 管道默认用本地编码（cp936）会乱码；统一用 UTF-8 输出
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
except Exception:
    pass

ROOT = Path(__file__).resolve().parents[1]
MANIFEST = "docs/file-manifest.sha256"
DIFFICULTIES = ("入门", "中等", "困难", "专家")
EXPECTED_FILES = (
    "README.md", "LICENSE.md", "package.json", "tests.html",
    "docs/task.md", "docs/acceptance-matrix.md", "docs/playtest-rubric.md",
    "docs/design-changelog.md", "docs/ai-dev-trace.md", "docs/playtest-feedback.md",
    "docs/verification.md", "docs/SOURCES.md", "docs/file-manifest.sha256",
    "docs/raw/node_tests_output.txt", "docs/raw/replay_results.txt",
    "docs/raw/browser_tests_dom.html", "docs/raw/versions.txt",
    "charts/index.json", "reference/index.html", "reference/styles.css",
    "reference/src/constants.js", "reference/src/chart.js", "reference/src/engine.js",
    "reference/src/render.js", "reference/src/audio.js", "reference/src/input.js",
    "reference/src/storage.js", "reference/src/main.js",
    "starter/README.md", "starter/index.html", "starter/styles.css",
    "starter/src/constants.js", "starter/src/chart.js", "starter/src/engine.js",
    "starter/src/render.js", "starter/src/audio.js", "starter/src/input.js",
    "starter/src/storage.js", "starter/src/main.js",
    "tests/chart.test.mjs", "tests/engine.test.mjs", "tests/replay.test.mjs",
    "tools/build_charts.py", "tools/capture.mjs", "tools/make_replays.mjs",
    "tools/replay.mjs", "tools/verify_bundle.py",
    "screenshots/title.png", "screenshots/play.png", "screenshots/pause.png",
    "screenshots/result.png",
)
RUNTIME_GLOBS = ("reference/**/*.js", "reference/index.html", "reference/styles.css",
                 "starter/**/*.js", "starter/index.html", "starter/styles.css",
                 "tests.html")

failures = []
checks = 0


def ok(cond, label):
    """记录一条断言；只在失败时打印，最后汇总。"""
    global checks
    checks += 1
    if not cond:
        failures.append(label)
        print("  [FAIL] " + label)
    return bool(cond)


def section(title):
    print("\n== " + title + " ==")


def sha256(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


# ---------------------------------------------------------------------------
# 1. 必需文件
# ---------------------------------------------------------------------------
def check_required():
    section("1. 目录与必需文件")
    missing = [p for p in EXPECTED_FILES if not (ROOT / p).is_file()]
    empty = [p for p in EXPECTED_FILES if (ROOT / p).is_file() and (ROOT / p).stat().st_size == 0]
    ok(not missing, "必需文件齐全（%d 项）" % len(EXPECTED_FILES))
    ok(not empty, "必需文件均非空")
    if missing:
        print("  缺少:", ", ".join(missing))
    ok(not (ROOT / "node_modules").exists(), "无 node_modules（零依赖）")
    pkg = json.loads((ROOT / "package.json").read_text(encoding="utf-8"))
    ok("dependencies" not in pkg and "devDependencies" not in pkg, "package.json 无第三方依赖")
    print("  %d 个必需文件 · %d 字节(仅 docs/raw 之外)" % (
        len(EXPECTED_FILES), sum((ROOT / p).stat().st_size for p in EXPECTED_FILES if (ROOT / p).is_file())))


# ---------------------------------------------------------------------------
# 2. 谱面（等价复刻 reference/src/chart.js 的 validateChart）
# ---------------------------------------------------------------------------
def validate_chart(chart, meta, song):
    errs = []
    is_int = lambda v: isinstance(v, int) and not isinstance(v, bool)
    if not isinstance(chart, dict):
        return ["not object"]
    if not isinstance(chart.get("id"), str) or not chart["id"].strip():
        errs.append("CHART_ID")
    if chart.get("title") != song["title"]:
        errs.append("title != index")
    if chart.get("bpm") != song["bpm"]:
        errs.append("bpm != index")
    if chart.get("difficulty") != meta["difficulty"] or chart.get("difficulty") not in DIFFICULTIES:
        errs.append("difficulty")
    if chart.get("level") != meta["level"] or not is_int(chart.get("level")) or not 1 <= chart["level"] <= 15:
        errs.append("level")
    if not is_int(chart.get("durationMs")) or chart["durationMs"] < 1000:
        errs.append("durationMs")
    if chart.get("durationMs") != meta["durationMs"]:
        errs.append("durationMs != index")
    notes = chart.get("notes")
    if not isinstance(notes, list) or not notes:
        return errs + ["notes empty"]
    ids = set()
    last_end = [-10**9] * 4
    prev = None
    for i, n in enumerate(notes):
        tag = "notes[%d]" % i
        if not isinstance(n, dict):
            errs.append(tag + " NOTE_NOT_OBJECT")
            continue
        nid = n.get("id")
        if not is_int(nid) or nid <= 0 or nid in ids:
            errs.append(tag + " NOTE_ID")
        else:
            ids.add(nid)
        t = n.get("timeMs")
        lane = n.get("lane")
        if not is_int(t) or t < 0:
            errs.append(tag + " NOTE_TIME")
        if not is_int(lane) or not 0 <= lane < 4:
            errs.append(tag + " NOTE_LANE")
            lane = None
        typ = n.get("type")
        end = t
        if typ not in ("tap", "hold"):
            errs.append(tag + " NOTE_TYPE")
        if typ == "hold":
            d = n.get("durationMs")
            if not is_int(d) or d < 135:
                errs.append(tag + " NOTE_HOLD_DURATION")
            else:
                end = t + d
        elif typ == "tap" and "durationMs" in n:
            errs.append(tag + " tap has durationMs")
        if is_int(t) and is_int(chart.get("durationMs")) and is_int(end) and end > chart["durationMs"]:
            errs.append(tag + " NOTE_OUT_OF_RANGE")
        if prev is not None and is_int(t) and is_int(prev.get("timeMs")):
            before = t < prev["timeMs"] or (t == prev["timeMs"] and is_int(lane) and is_int(prev.get("lane")) and lane < prev["lane"])
            if before:
                errs.append(tag + " NOTE_ORDER")
        if is_int(t) and lane is not None and is_int(end):
            if t - last_end[lane] < 200:
                errs.append(tag + " NOTE_OVERLAP")
            last_end[lane] = max(last_end[lane], end)
        prev = n
    if len(notes) != meta["noteCount"]:
        errs.append("noteCount != index (%d vs %d)" % (len(notes), meta["noteCount"]))
    return errs


def check_charts():
    section("2. 谱面文件与索引")
    index = json.loads((ROOT / "charts/index.json").read_text(encoding="utf-8"))
    songs = index.get("songs", [])
    ok(len(songs) == 3, "3 首歌")
    total = 0
    holds_total = 0
    files = []
    for song in songs:
        ok(len(song.get("charts", [])) == 4, "%s 有 4 档难度" % song.get("key"))
        for meta in song.get("charts", []):
            f = ROOT / meta["file"]
            files.append(meta["file"])
            if not f.is_file():
                ok(False, "谱面存在: " + meta["file"])
                continue
            chart = json.loads(f.read_text(encoding="utf-8"))
            errs = validate_chart(chart, meta, song)
            ok(not errs, "%s 合法%s" % (meta["file"], (" [" + ",".join(errs[:4]) + "]") if errs else ""))
            total += len(chart.get("notes", []))
            holds_total += sum(1 for n in chart.get("notes", []) if n.get("type") == "hold")
    ok(len(set(files)) == 12 and len(files) == 12, "索引恰好指向 12 个互不重复的谱面")
    ok(total == 1846, "音符总数 = 1846（实测 %d）" % total)
    ok(holds_total > 0, "含 hold 音符（%d 个）" % holds_total)
    # 每个难度都随 BPM/等级递增
    for song in songs:
        levels = [m["level"] for m in song["charts"]]
        ok(levels == sorted(levels) and len(set(levels)) == 4, "%s 四档等级递增" % song["key"])
    print("  12 张谱面 · %d 音符 · %d hold" % (total, holds_total))


# ---------------------------------------------------------------------------
# 3. 运行时外链扫描 & starter 未泄题
# ---------------------------------------------------------------------------
def check_hygiene():
    section("3. 外链扫描 / 零依赖 / starter 不泄题")
    srcs = []
    for pat in RUNTIME_GLOBS:
        srcs.extend(ROOT.glob(pat))
    urls = []
    for p in sorted(set(srcs)):
        text = p.read_text(encoding="utf-8", errors="replace")
        for m in re.finditer(r"https?://[^\s\"'<>)\\]+", text):
            urls.append((p.relative_to(ROOT).as_posix(), m.group(0)))
    external = [(p, u) for p, u in urls if "localhost" not in u and "127.0.0.1" not in u]
    ok(not external, "运行时文件中无外部 http(s) 链接（仅剩 localhost 说明，%d 处）" % (len(urls) - len(external)))
    if external:
        print("  ", external[:10])
    # 不允许外部资源引用标签
    bad_tags = []
    for p in sorted(set(srcs)):
        text = p.read_text(encoding="utf-8", errors="replace")
        for m in re.finditer(r"<(?:script|link|img|audio|video|iframe)[^>]+(?:src|href)=[\"'](?!(?:\.|#|/))[^\"']+", text):
            bad_tags.append((p.name, m.group(0)[:100]))
    ok(not bad_tags, "无指向非本地的 script/link/img/audio/iframe 引用")
    ok(not list(ROOT.glob("**/node_modules")), "无 node_modules")

    # starter 的 6 个 src 必须是轻量 stub：存在 TODO，字节数远小于 reference
    starter_src = sorted((ROOT / "starter/src").glob("*.js"))
    for p in starter_src:
        if p.name == "constants.js":
            continue  # 数值常量是题面给定，不属于要填的实现
        t = p.read_text(encoding="utf-8")
        ok(("TODO" in t) or ("STARTER" in t), "starter stub 标记: " + p.name)
    ref_engine = (ROOT / "reference/src/engine.js").stat().st_size
    start_engine = (ROOT / "starter/src/engine.js").stat().st_size
    ok(start_engine < ref_engine * 0.4, "starter/engine.js 是骨架（%d B vs 参考 %d B）" % (start_engine, ref_engine))
    ok("class RhythmEngine" in (ROOT / "starter/src/engine.js").read_text(encoding="utf-8"),
       "starter 仍声明 RhythmEngine 接口（可被学生/Agent 填空）")
    print("  扫描 %d 个运行时文件；外部 host = 0" % len(set(srcs)))


# ---------------------------------------------------------------------------
# 4. 测试输出记录（raw files）
# ---------------------------------------------------------------------------
def check_raw_outputs():
    section("4. 真实命令输出记录")
    raw = ROOT / "docs/raw"
    tests_txt = (raw / "node_tests_output.txt").read_text(encoding="utf-8", errors="replace")
    ok("# tests 24" in tests_txt and "# pass 24" in tests_txt and "# fail 0" in tests_txt,
       "node tests 原始输出: 24 pass / 0 fail")
    rep = (raw / "replay_results.txt").read_text(encoding="utf-8")
    ok('all-perfect' in rep and '"accuracy":100' in rep and '"maxCombo":128' in rep, "回放输出 all-perfect 100/S")
    ok('one-miss' in rep and '"accuracy":99.22' in rep, "回放输出 one-miss 99.22")
    ok('all-miss' in rep and '"accuracy":0' in rep, "回放输出 all-miss 0/D")
    dom = (raw / "browser_tests_dom.html").read_text(encoding="utf-8", errors="replace")
    ok("PASS 12/12" in dom, "浏览器 tests.html DOM 快照包含 PASS 12/12")
    ok(dom.count('<li class="ok">') == 12, "浏览器快照 12 条 ok")
    print("  node 24/24 · replay 3 条 · browser 12/12")


# ---------------------------------------------------------------------------
# 5. manifest 校验
# ---------------------------------------------------------------------------
def check_manifest():
    section("5. SHA-256 清单（docs/file-manifest.sha256）")
    path = ROOT / MANIFEST
    if not path.is_file():
        ok(False, "manifest 存在")
        return
    entries = {}
    bad_lines = 0
    for line in path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#"):
            continue
        m = re.match(r"^([0-9a-f]{64})\s+\*?(.+)$", line)
        if m:
            entries[m.group(2).strip().replace("\\", "/")] = m.group(1)
        else:
            bad_lines += 1
    ok(bad_lines == 0, "manifest 每行格式合法（sha256␠␠相对路径）")
    missing = [rel for rel in entries if not (ROOT / rel).is_file()]
    ok(not missing, "manifest 列出的文件都存在（%d 条）" % len(entries))
    if missing:
        print("  缺:", missing[:10])
    bad = []
    for rel, digest in entries.items():
        p = ROOT / rel
        if p.is_file() and sha256(p) != digest:
            bad.append(rel)
    ok(not bad, "全部 SHA-256 匹配（%d 个文件）" % len(entries))
    if bad:
        print("  不一致:", bad[:12])
    # 清单必须覆盖所有交付文件（除 manifest 自身 / dot capture 目录）
    all_files = []
    for p in ROOT.rglob("*"):
        if not p.is_file():
            continue
        rel = p.relative_to(ROOT).as_posix()
        if rel == MANIFEST or any(part.startswith(".capture-profile") for part in p.relative_to(ROOT).parts):
            continue
        all_files.append(rel)
    not_listed = sorted(set(all_files) - set(entries))
    ok(not not_listed, "manifest 覆盖全部交付文件（无遗漏）")
    if not_listed:
        print("  未列:", not_listed[:15])
    extra = sorted(set(entries) - set(all_files))
    ok(not extra, "manifest 无多余/幽灵条目")
    print("  %d 个文件哈希一致，覆盖全部交付文件" % len(entries))


def main():
    print("灯影节拍 · verify_bundle.py")
    print("root:", ROOT)
    print("python:", sys.version.split()[0])
    check_required()
    check_charts()
    check_hygiene()
    check_raw_outputs()
    check_manifest()
    print("\n" + "=" * 60)
    if failures:
        print("RESULT: FAIL — %d / %d checks failed" % (len(failures), checks))
        for f in failures[:20]:
            print("  -", f)
        return 1
    print("RESULT: PASS — all %d checks passed" % checks)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
