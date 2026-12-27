#!/usr/bin/env node
/**
 * One-command reproduction wrapper for order 16748 (Lantern Beat review).
 *
 *   node tools/repro_playtest.mjs
 *   node tools/repro_playtest.mjs --out review/reproduced
 *   node tools/repro_playtest.mjs --out review/reproduced --only S1,S2,S3
 *
 * Requires: Python 3.12, playwright (Python package) + installed real Chrome.
 * The Python runner opens the frozen snapshot through a local 127.0.0.1 test
 * server, drives real keyboard events in Chrome, and writes raw evidence to
 * the requested output directory. This wrapper only launches it and checks
 * the exit code and recorded check results; it does not modify the snapshot.
 */
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DEFAULT_OUT = path.join(ROOT, "review", "reproduced");
const USAGE = "usage: node tools/repro_playtest.mjs [--out DIR] [--only S1,S2,S3]";
let out = DEFAULT_OUT;
let only = null;
let help = false;

for (let i = 2; i < process.argv.length; i++) {
  const a = process.argv[i];
  if (a === "--help" || a === "-h") help = true;
  else if (a === "--out" && i + 1 < process.argv.length) out = process.argv[++i];
  else if (a === "--only" && i + 1 < process.argv.length) only = process.argv[++i];
  else { console.error(`Unknown or incomplete argument: ${a}\n${USAGE}`); process.exit(2); }
}
if (help) { console.log(USAGE); process.exit(0); }

const outDir = path.resolve(ROOT, out);
if (outDir === path.join(ROOT, "review", "sessions")) {
  console.error("[repro] refusing to overwrite published evidence in review/sessions; choose another --out (default: review/reproduced)");
  process.exit(2);
}

// The default Windows TEMP directory on this account rejects Node's mkdtemp
// with EPERM (PowerShell/Python still accept it). Use a fresh per-run temp
// folder in the workspace for Playwright's driver, then remove it.
const tempRoot = path.join(outDir, ".tmp-playwright");
mkdirSync(tempRoot, { recursive: true });

let res;
try {
  const py = process.env.PYTHON || (process.platform === "win32" ? "python" : "python3");
  const pyArgs = ["-X", "utf8", path.join(ROOT, "tools", "review_playtest.py"), "--out", outDir];
  if (only) pyArgs.push("--only", only);
  console.log(`[repro] ${py} ${pyArgs.join(" ")}`);
  console.log(`[repro] cwd ${ROOT}`);
  res = spawnSync(py, pyArgs, {
    cwd: ROOT,
    stdio: "inherit",
    env: {
      ...process.env,
      PYTHONIOENCODING: "utf-8",
      PYTHONUTF8: "1",
      TEMP: tempRoot,
      TMP: tempRoot,
      TEMPDIR: tempRoot,
    },
  });
} finally {
  try { rmSync(tempRoot, { recursive: true, force: true, maxRetries: 3 }); } catch { /* best effort */ }
}
if (res.error) { console.error(`[repro] could not start Python: ${res.error.message}`); process.exit(1); }
if (res.status !== 0) { console.error(`[repro] review runner exited with ${res.status}`); process.exit(res.status ?? 1); }

const wanted = only ? only.split(",").map((x) => x.trim()).filter(Boolean) : ["S1", "S2", "S3"];
const prefixes = { S1: "S1-", S2: "S2-", S3: "S3-" };
let summaries = 0;
let totalChecks = 0;
let failures = 0;
if (existsSync(outDir)) {
  for (const name of readdirSync(outDir)) {
    if (!wanted.some((c) => name.startsWith(prefixes[c]))) continue;
    const f = path.join(outDir, name, "run.json");
    if (!existsSync(f)) continue;
    const run = JSON.parse(readFileSync(f, "utf8"));
    const checks = run.checks || [];
    const bad = checks.filter((c) => c.pass !== true).length;
    totalChecks += checks.length;
    failures += bad;
    summaries++;
    console.log(`[repro] ${name}: checks=${checks.length} failures=${bad} result=${JSON.stringify(run.lastResult ?? null)}`);
  }
}
if (summaries !== wanted.length || failures) {
  console.error(`[repro] FAIL: found ${summaries}/${wanted.length} scenario summaries, ${failures} failed checks`);
  process.exit(1);
}
console.log(`[repro] PASS: ${summaries} scenario summaries, ${totalChecks} checks, 0 failures. Raw output: ${outDir}`);
