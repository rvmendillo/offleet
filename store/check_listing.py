#!/usr/bin/env python3
"""Checks the Google Play listing texts in store/play-listing.md against Play's length limits."""
import os
import re
import sys

LIMITS = {"App name": 30, "Short description": 80, "Full description": 4000}
here = os.path.dirname(os.path.abspath(__file__))
text = open(os.path.join(here, "play-listing.md"), encoding="utf-8").read()
ok = True
for label, limit in LIMITS.items():
    m = re.search(r"\*\*" + re.escape(label) + r"\*\*[^\n]*\n\n```\n(.*?)\n```", text, re.S)
    if not m:
        print(f"{label}: not found")
        ok = False
        continue
    n = len(m.group(1))
    print(f"{label}: {n}/{limit}")
    ok &= n <= limit
sys.exit(0 if ok else 1)
