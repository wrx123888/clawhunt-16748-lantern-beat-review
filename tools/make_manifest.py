#!/usr/bin/env python3
"""Regenerate MANIFEST.sha256 for the 16748 review delivery.

Usage: python tools/make_manifest.py
The manifest covers every regular file under this delivery root except itself
and .git/, with paths relative to the package root.
"""
from __future__ import annotations

import hashlib
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
MANIFEST = ROOT / "MANIFEST.sha256"


def sha256(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as fh:
        for chunk in iter(lambda: fh.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()


def main() -> int:
    files = []
    for p in ROOT.rglob("*"):
        if not p.is_file() or ".git" in p.parts or p == MANIFEST:
            continue
        files.append(p)
    files.sort(key=lambda p: p.relative_to(ROOT).as_posix())
    lines = [f"{sha256(p)}  {p.relative_to(ROOT).as_posix()}" for p in files]
    MANIFEST.write_text("\n".join(lines) + "\n", encoding="utf-8", newline="\n")
    print(f"WROTE {MANIFEST.name}: {len(lines)} entries")
    return 0


if __name__ == "__main__":
    sys.exit(main())
