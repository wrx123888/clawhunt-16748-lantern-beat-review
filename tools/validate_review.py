#!/usr/bin/env python3
"""Validate the 16748 Lantern Beat review delivery using only Python stdlib.

Checks the four JSON Schemas in schema/ (a small validator for the schema subset
used here), cross-file consistency, evidence references and hashes, required
files, and the complete MANIFEST.sha256.

Usage: python tools/validate_review.py
Exit: 0 on PASS, 1 on FAIL.
"""
from __future__ import annotations

import csv
import hashlib
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SCHEMA_DIR = ROOT / "schema"
REVIEW_DIR = ROOT / "review"
EV = REVIEW_DIR / "evidence-index.json"
SESSIONS = REVIEW_DIR / "sessions"
BASELINE = "397921009b050c4b4baeb53ed27f777c8893f979"
SCENARIOS = {
    "S1-opening-hard": 17,
    "S2-rain-normal-pause-restart": 19,
    "S3-longstreet-expert-persistence": 4,
}
REQUIRED = [
    "README.md", "MANIFEST.sha256", "SOURCES.md", "LICENSE.md",
    "review/report.md", "review/scores.json", "review/issues.jsonl",
    "review/summary.csv", "review/coverage.md", "review/retest.md",
    "review/rubric.md", "review/evidence-index.json",
    "schema/review.schema.json", "schema/issue.schema.json",
    "schema/evidence-index.schema.json", "schema/scenario.schema.json",
    "tools/validate_review.py", "tools/repro_playtest.mjs",
    "review/evidence/browser-tests-summary.json",
    "review/evidence/node-tests.txt", "review/evidence/replay-results.txt",
    "review/evidence/verify-bundle.txt",
    "review/evidence/pointer-path.json", "review/evidence/keyboard-confirm.json",
    "review/evidence/contrast-and-a11y-static.json",
]

errors: list[str] = []
checks = 0


def ok(cond: bool, message: str) -> bool:
    global checks
    checks += 1
    if not cond:
        errors.append(message)
        print("FAIL:", message)
    return bool(cond)


def sha256(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()


def load_json(path: Path):
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except Exception as exc:  # noqa: BLE001
        ok(False, f"{path.relative_to(ROOT)}: invalid JSON: {exc}")
        return None


def validate_schema(instance, schema, where="$") -> list[str]:
    """Validate the subset of JSON Schema used by schema/*.schema.json."""
    errs: list[str] = []
    if "const" in schema and instance != schema["const"]:
        errs.append(f"{where}: not const {schema['const']!r}")
    if "enum" in schema and instance not in schema["enum"]:
        errs.append(f"{where}: not in enum")
    typ = schema.get("type")
    if typ is not None:
        types = typ if isinstance(typ, list) else [typ]

        def fits(t: str) -> bool:
            if t == "object": return isinstance(instance, dict)
            if t == "array": return isinstance(instance, list)
            if t == "string": return isinstance(instance, str)
            if t == "integer": return isinstance(instance, int) and not isinstance(instance, bool)
            if t == "number": return isinstance(instance, (int, float)) and not isinstance(instance, bool)
            if t == "boolean": return isinstance(instance, bool)
            if t == "null": return instance is None
            return True

        if not any(fits(t) for t in types):
            errs.append(f"{where}: wrong type (got {type(instance).__name__}, expected {types})")
            return errs
    if isinstance(instance, str):
        if "minLength" in schema and len(instance) < schema["minLength"]:
            errs.append(f"{where}: shorter than minLength")
        if "pattern" in schema and re.search(schema["pattern"], instance) is None:
            errs.append(f"{where}: does not match pattern")
    if isinstance(instance, (int, float)) and not isinstance(instance, bool):
        if "minimum" in schema and instance < schema["minimum"]:
            errs.append(f"{where}: below minimum")
        if "maximum" in schema and instance > schema["maximum"]:
            errs.append(f"{where}: above maximum")
    if isinstance(instance, list):
        if "minItems" in schema and len(instance) < schema["minItems"]: errs.append(f"{where}: too few items")
        if "maxItems" in schema and len(instance) > schema["maxItems"]: errs.append(f"{where}: too many items")
        if isinstance(schema.get("items"), dict):
            for i, item in enumerate(instance):
                errs.extend(validate_schema(item, schema["items"], f"{where}[{i}]"))
    if isinstance(instance, dict):
        for key in schema.get("required", []):
            if key not in instance: errs.append(f"{where}: missing required {key}")
        for key, sub in schema.get("properties", {}).items():
            if key in instance: errs.extend(validate_schema(instance[key], sub, f"{where}.{key}"))
        for branch in schema.get("allOf", []):
            if "if" in branch and not validate_schema(instance, branch["if"], where):
                errs.extend(validate_schema(instance, branch.get("then", {}), where))
    return errs


def schema_ok(instance, schema_file: str, where: str) -> None:
    schema = load_json(SCHEMA_DIR / schema_file)
    ok(isinstance(schema, dict) and "$schema" in schema, f"{schema_file}: schema missing")
    if isinstance(schema, dict):
        errs = validate_schema(instance, schema, where)
        ok(not errs, f"{where} schema validation: {errs[:4]}")


def main() -> int:
    ok(ROOT.is_dir(), "delivery root missing")
    ok(BASELINE == "397921009b050c4b4baeb53ed27f777c8893f979", "baseline typo")
    for f in REQUIRED:
        ok((ROOT / f).is_file(), f"required file missing: {f}")

    # --- 10 scores / redlines ---
    sc = load_json(REVIEW_DIR / "scores.json") or {}
    schema_ok(sc, "review.schema.json", "scores.json")
    dims = sc.get("dimensions", [])
    ids = [d.get("id") for d in dims]
    ok(len(dims) == 10 and ids == [f"D{i:02d}" for i in range(1, 11)], "scores: must be D01..D10 in order")
    ok(all(d.get("max_score") == 10 for d in dims), "scores: max_score must be 10")
    ok(all(isinstance(d.get("score"), int) and 0 <= d["score"] <= 10 for d in dims), "scores: out of 0..10")
    total = sum(d.get("score", 0) for d in dims)
    ok(total == sc.get("total_score") == 94, f"scores: total {total} / declared {sc.get('total_score')} != 94")
    ok(abs(sc.get("mean_score", 0) - round(total / 10, 2)) < 1e-9, "scores: mean mismatch")
    ok(sc.get("version_commit") == BASELINE, "scores: wrong baseline commit")
    ok(sc.get("order_id") == 16748 and sc.get("review_id") == "16748-lantern-beat-review", "scores: wrong review/order id")
    rl = sc.get("redline_checks", [])
    ok([x.get("id") for x in rl] == ["R-1", "R-2", "R-3", "R-4"], "scores: redline ids missing")
    ok(all(x.get("triggered") is False for x in rl), "scores: a redline is triggered")
    tc = sc.get("threshold_check", {})
    expected_verdict = "PASS" if total >= 80 and not any(x["triggered"] for x in rl) else "FAIL"
    ok(tc.get("score_ge_80") == (total >= 80), "scores: score_ge_80 wrong")
    ok(tc.get("no_redlines") == (not any(x["triggered"] for x in rl)), "scores: no_redlines wrong")
    ok(tc.get("verdict") == expected_verdict, "scores: verdict wrong")
    ok(isinstance(sc.get("strengths"), list) and len(sc["strengths"]) >= 4, "scores: strengths")
    ok(isinstance(sc.get("limitations"), list) and len(sc["limitations"]) >= 4, "scores: limitations")

    # --- evidence index and all references ---
    evi = load_json(EV) or {}
    schema_ok(evi, "evidence-index.schema.json", "evidence-index.json")
    items = evi.get("items", [])
    ev_ids = [x.get("id") for x in items]
    ok(len(ev_ids) == len(set(ev_ids)) >= 15, "evidence-index: duplicate or too few EV ids")
    evset = set(ev_ids)
    for it in items:
        p = (ROOT / it.get("path", "")).resolve()
        try:
            p.relative_to(ROOT)
            inside = True
        except ValueError:
            inside = False
        ok(inside and p.is_file(), f"evidence-index: missing/outside path {it.get('path')}")
    refs = set()
    for d in dims:
        ok(bool(d.get("evidence_ids")), f"scores: {d.get('id')} no evidence_ids")
        refs.update(d.get("evidence_ids", []))
    for x in rl:
        refs.update(x.get("evidence_ids", []))
    ok(refs <= evset, f"scores: unknown evidence ids {sorted(refs - evset)[:5]}")
    # every evidence listed must actually be referenced somewhere
    ok(evset == refs, f"evidence-index: unreferenced EV ids {sorted(evset - refs)[:8]}")

    # --- three run.json: schema, raw assertions, real chart hash ---
    listed = sorted(p.name for p in SESSIONS.iterdir() if p.is_dir())
    ok(listed == sorted(SCENARIOS), f"sessions: unexpected directory set {listed}")
    runs: dict[str, dict] = {}
    chart_shas: set[str] = set()
    for sid, expected_checks in SCENARIOS.items():
        d = SESSIONS / sid
        run = load_json(d / "run.json") or {}
        runs[sid] = run
        schema_ok(run, "scenario.schema.json", f"run.json[{sid}]")
        ok(run.get("scenario_id") == sid, f"{sid}: scenario_id mismatch")
        ok(run.get("version_commit") == BASELINE, f"{sid}: wrong version_commit")
        # raw chart hash computed from the frozen snapshot, not just declared
        cf = run.get("chart_file", "")
        cp = (ROOT / "snapshot" / cf).resolve()
        try:
            cp.relative_to(ROOT)
            inside = True
        except ValueError:
            inside = False
        ok(inside and cp.is_file() and sha256(cp) == run.get("chart_sha256"), f"{sid}: chart sha mismatch")
        chart_shas.add(run.get("chart_sha256", ""))
        chk = run.get("checks", [])
        ok(len(chk) == expected_checks, f"{sid}: checks count {len(chk)} != {expected_checks}")
        ok(all(c.get("pass") is True for c in chk), f"{sid}: not all checks pass")
        ok(run.get("page_errors") == [], f"{sid}: page_errors not empty")
        ce = run.get("console", [])
        ok(len(ce) == 2, f"{sid}: expected 2 recorded favicon console errors (got {len(ce)})")
        ok(all("favicon.ico" in c.get("url", "") and c.get("type") == "error" for c in ce), f"{sid}: console not favicon 404")
        ok((ROOT / "snapshot/reference").is_dir() and (ROOT / "snapshot/tests").is_dir(), "snapshot missing")
        ok((d / "events.jsonl").is_file() and (d / "console.log").is_file(), f"{sid}: events/console missing")
        pngs = list(d.glob("*.png"))
        need_png = {"S1-opening-hard": 4, "S2-rain-normal-pause-restart": 8, "S3-longstreet-expert-persistence": 7}[sid]
        ok(len(pngs) == need_png, f"{sid}: png count {len(pngs)} != {need_png}")
    ok(len(chart_shas) == 3, "three scenarios need three distinct charts")

    # scenario-specific values from the actual runs
    s1 = runs.get("S1-opening-hard", {})
    r1 = s1.get("lastResult", {})
    ok((r1.get("perfect"), r1.get("great"), r1.get("good"), r1.get("miss")) == (125, 1, 1, 1), "S1 counts unexpected")
    ok((r1.get("score"), r1.get("accuracy"), r1.get("rank"), r1.get("maxCombo")) == (126100, 98.52, "S", 120), "S1 score unexpected")
    s2 = runs.get("S2-rain-normal-pause-restart", {})
    r2 = s2.get("lastResult", {})
    ok(r2.get("perfect") == 112 and r2.get("score") == 112000 and r2.get("accuracy") == 100 and r2.get("rank") == "S", "S2 result unexpected")
    p = s2.get("pause", {})
    ok(p.get("time_before_pause") == 44006 and p.get("time_after_pause_ack") == 44026, "S2 pause values unexpected")
    ok(p.get("time_after_wait_1200") == p.get("time_before_resume") == p.get("time_just_after_resume") == 44026, "S2 time not frozen/resumed")
    ok(p.get("ignored_key_had_no_effect") is True and p.get("pauseOverlayVisibleWhilePaused") is True, "S2 pause checks")
    ok(p.get("wall_paused_seconds", 0) >= 1.2, "S2 wall pause too short")
    ok(len(s2.get("audio_log", [])) >= 1000, "S2 audio_log missing")
    s3 = runs.get("S3-longstreet-expert-persistence", {})
    rr = s3.get("runs", [])
    ok([x.get("run_name") for x in rr] == ["all-perfect", "one-miss", "all-miss"], "S3 run names")
    exp = [(300, 0, 300000, 100.0, 300, "S"), (299, 1, 299000, 99.67, 298, "S"), (0, 300, 0, 0, 0, "D")]
    for row, e in zip(rr, exp):
        lr = row.get("lastResult", {})
        got = (lr.get("perfect"), lr.get("miss"), lr.get("score"), lr.get("accuracy"), lr.get("maxCombo"), lr.get("rank"))
        ok(got == e, f"S3 {row.get('run_name')} unexpected result {got}")
    ok("300000" in s3.get("best_after_reload", ""), "S3 best after reload not 300000")

    # --- issues.jsonl: schema, references, mandatory narrative fields ---
    issue_file = REVIEW_DIR / "issues.jsonl"
    issue_lines = [x for x in issue_file.read_text(encoding="utf-8").splitlines() if x.strip()]
    ok(len(issue_lines) == 2, f"issues.jsonl: expected 2, got {len(issue_lines)}")
    issue_ids = []
    issue_schema = load_json(SCHEMA_DIR / "issue.schema.json") or {}
    for i, line in enumerate(issue_lines):
        try:
            it = json.loads(line)
        except Exception as exc:  # noqa: BLE001
            ok(False, f"issues[{i}]: invalid JSON: {exc}")
            continue
        errs = validate_schema(it, issue_schema, f"issues[{i}]")
        ok(not errs, f"issues[{i}] schema: {errs[:3]}")
        issue_ids.append(it.get("id"))
        ok(it.get("version_commit") == BASELINE, f"issue {it.get('id')}: wrong version_commit")
        sid = it.get("scenario_id")
        ok(sid in runs, f"issue {it.get('id')}: unknown scenario")
        if sid in runs:
            ok(it.get("chart_sha256") == runs[sid].get("chart_sha256"), f"issue {it.get('id')}: chart sha mismatch")
        ok(isinstance(it.get("timecode_ms"), (int, float)), f"issue {it.get('id')}: timecode missing")
        ok(len(it.get("repro_steps", [])) >= 1 and bool(it.get("expected")) and bool(it.get("actual")), f"issue {it.get('id')}: narrative missing")
        ok(bool(it.get("evidence_paths")), f"issue {it.get('id')}: no evidence")
        for ep in it.get("evidence_paths", []):
            p = (ROOT / ep).resolve()
            try: p.relative_to(ROOT); inside = True
            except ValueError: inside = False
            ok(inside and p.is_file(), f"issue {it.get('id')}: missing evidence {ep}")
        ok(isinstance(it.get("retest"), dict) and bool(it["retest"].get("status")), f"issue {it.get('id')}: retest missing")
    ok(issue_ids == ["LB-001", "LB-002"], f"issues ids {issue_ids}")

    # --- summary.csv == scores dimensions ---
    with (REVIEW_DIR / "summary.csv").open(encoding="utf-8", newline="") as f:
        rows = list(csv.DictReader(f))
    ok(len(rows) == 10, "summary.csv: not 10 rows")
    ok([r["dimension_id"] for r in rows] == ids, "summary.csv: ids differ from scores")
    for row, d in zip(rows, dims):
        ok(row["dimension"] == d["dimension"] and int(row["score"]) == d["score"] and int(row["max_score"]) == d["max_score"], f"summary.csv: {d['id']} mismatch")
        expect_flag = "met" if d["threshold_check"].get("met") else "partial"
        ok(row["quality_band_threshold_8_met"] == expect_flag, f"summary.csv: {d['id']} flag mismatch ({row['quality_band_threshold_8_met']} != {expect_flag})")
        ok(row["evidence_ids"].split(";") == d["evidence_ids"], f"summary.csv: {d['id']} evidence mismatch")

    # --- required prose + issue references ---
    report = (REVIEW_DIR / "report.md").read_text(encoding="utf-8") if (REVIEW_DIR / "report.md").exists() else ""
    ok("94 / 100" in report and "LB-001" in report and "LB-002" in report and "未验证" in report, "report.md missing headline/issue/boundary text")
    for d in dims:
        ok(d["id"] in report and d["dimension"] in report, f"report.md missing {d['id']} or its dimension")
    ok("未验证" in (REVIEW_DIR / "coverage.md").read_text(encoding="utf-8") if (REVIEW_DIR / "coverage.md").exists() else False, "coverage.md unverified section")
    ok("LB-001" in (REVIEW_DIR / "retest.md").read_text(encoding="utf-8") if (REVIEW_DIR / "retest.md").exists() else False, "retest.md issue reference")
    ok("playtest-rubric.md" in (REVIEW_DIR / "rubric.md").read_text(encoding="utf-8")[:500] if (REVIEW_DIR / "rubric.md").exists() else False, "rubric provenance")
    ok("MANIFEST.sha256" in (ROOT / "README.md").read_text(encoding="utf-8") if (ROOT / "README.md").exists() else False, "README manifest reference")

    # Independent recomputation over both published batches. No bytecode in package.
    import subprocess
    check = subprocess.run([sys.executable, "-B", str(ROOT/"tools/audit_sessions.py")],
                           capture_output=True, text=True, encoding="utf-8", errors="replace")
    ok(check.returncode == 0, "offline audit: " + (check.stderr or check.stdout)[-350:])
    # --- complete manifest sha256 (excludes itself and .git) ---
    mf = ROOT / "MANIFEST.sha256"
    if mf.is_file():
        entries: dict[str, str] = {}
        for n, line in enumerate(mf.read_text(encoding="utf-8").splitlines(), 1):
            if not line.strip(): continue
            m = re.match(r"^([0-9a-f]{64})\s{2}(.+)$", line)
            if not m:
                ok(False, f"MANIFEST line {n} malformed")
                continue
            digest, rel = m.groups()
            ok(rel not in entries, f"MANIFEST duplicate {rel}")
            entries[rel] = digest
        actual = {}
        for p in ROOT.rglob("*"):
            if not p.is_file() or ".git" in p.parts or p == mf: continue
            actual[p.relative_to(ROOT).as_posix()] = p
        ok(set(entries) == set(actual), f"MANIFEST coverage mismatch: missing={sorted(set(actual)-set(entries))[:5]} extra={sorted(set(entries)-set(actual))[:5]}")
        bad = []
        for rel, digest in entries.items():
            if rel in actual and sha256(actual[rel]) != digest: bad.append(rel)
            elif (ROOT / rel).is_file() and sha256(ROOT / rel) != digest: bad.append(rel)
        ok(not bad, f"MANIFEST sha mismatch: {bad[:5]}")
        ok(len(entries) >= 100, f"MANIFEST only {len(entries)} entries")
    else:
        ok(False, "MANIFEST.sha256 missing")

    print(f"validation checks run: {checks}; failures: {len(errors)}")
    if errors:
        print("RESULT: FAIL")
        return 1
    print(f"RESULT: PASS — all {checks} checks passed")
    return 0


if __name__ == "__main__":
    sys.exit(main())
