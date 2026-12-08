"""Independent verification of the published books.

For every book (or a deterministic sample) of every mode:
  * re-plays the event list from the board reveals alone and re-evaluates every
    cluster, multiplier and running total (n49.replay.verify_events);
  * checks payoutMultiplier == finalWin == lookup-table payout, and the 0.1x grid;
  * checks the criteria contract (scatter count -> bonus level, purchased level,
    PROTOCOL ZERO never reached from a purchase, wincap books really capped);
  * checks the board size of every reveal against its level.

Usage (from math/nexus49):  python verify_books.py [--sample N] [--modes a,b] [--jobs J]
"""

import argparse
import csv
import io
import json
import os
import sys
from multiprocessing import Pool

import zstandard

GAME_DIR = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, GAME_DIR)

from n49.config import BIGWIN_MIN_X, WINCAP, build_game  # noqa: E402
from n49.replay import verify_events  # noqa: E402

GAME = build_game()
SIZES = {"base": 7, "breach": 7, "overclock": 8, "collapse": 9, "protocol": 10}
PUBLISH = os.path.join(GAME_DIR, "library", "publish_files")
LOOKUPS = os.path.join(GAME_DIR, "library", "lookup_tables")


def check_book(args):
    mode_name, line, lut_payout = args
    book = json.loads(line)
    mode = GAME.mode(mode_name)
    events = book["events"]
    pay = book["payoutMultiplier"]
    crit = book.get("criteria")
    assert pay == lut_payout, f"book {book['id']}: LUT payout {lut_payout} != {pay}"
    assert pay % 10 == 0 and 0 <= pay <= WINCAP
    summary = verify_events(events, WINCAP, pay)
    for ev in events:
        if ev["type"] == "reveal":
            n = SIZES[ev["level"]]
            assert ev["cols"] == n and ev["rows"] == n and len(ev["board"]) == n, f"book {book['id']}: board size"
    levels = summary["levels"]
    if mode.buy_level:
        enter = next(e for e in events if e["type"] == "bonusEnter")
        assert events[0]["type"] == "bonusEnter" and enter["purchased"] and enter["level"] == mode.buy_level
        assert "protocol" not in levels, "PROTOCOL ZERO reached from a purchase"
    elif mode.feature_spin:
        sc = sum(col.count("SC") for col in events[0]["board"])
        feats = [e for e in events[1:3] if e["type"] == "systemEvent"]
        assert [e["name"] for e in feats][-1:] == ["SIGNAL_OVERRIDE"], f"book {book['id']}: no SIGNAL OVERRIDE"
        assert sc <= 5 and "protocol" not in levels, "PROTOCOL ZERO reached from a purchase"
        if crit == "wincap":
            assert sc == 5 and levels[0] == "collapse"
    else:
        sc = sum(col.count("SC") for col in events[0]["board"])
        if crit == "k0":
            assert sc < 3 and not levels
        elif crit in ("k3", "k4", "k5", "k6"):
            assert sc == int(crit[1]) and levels[0] == GAME.trigger_levels[sc]
        elif crit == "wincap":
            assert sc == 6 and levels[0] == "protocol"
    if crit == "wincap":
        assert summary["capped"] and pay == WINCAP
    if crit == "bigwin":
        assert BIGWIN_MIN_X * 100 <= pay < WINCAP and not summary["capped"]
    return crit, pay, summary["capped"], len(line)


def iter_books(mode_name):
    path = os.path.join(PUBLISH, f"books_{mode_name}.jsonl.zst")
    with open(path, "rb") as f:
        reader = io.TextIOWrapper(zstandard.ZstdDecompressor().stream_reader(f), encoding="UTF-8")
        for line in reader:
            if line.strip():
                yield line


def lut_payouts(mode_name):
    with open(os.path.join(PUBLISH, f"lookUpTable_{mode_name}_0.csv"), encoding="UTF-8") as f:
        return [int(row[2]) for row in csv.reader(f)]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--sample", type=int, default=0, help="verify every Nth book (0 = all)")
    ap.add_argument("--modes", default="")
    ap.add_argument("--jobs", type=int, default=os.cpu_count() or 2)
    args = ap.parse_args()
    modes = [m for m in args.modes.split(",") if m] or [m.name for m in GAME.modes]
    report_path = os.path.join(GAME_DIR, "library", "verify_report.json")
    report = {}
    if os.path.exists(report_path):  # keep the results of modes not verified in this run
        with open(report_path, encoding="UTF-8") as f:
            report = json.load(f)
    with Pool(args.jobs) as pool:
        for mode_name in modes:
            pays = lut_payouts(mode_name)
            step = max(1, args.sample)
            work = (
                (mode_name, line, pays[i]) for i, line in enumerate(iter_books(mode_name)) if i % step == 0
            )
            n = capped = 0
            biggest = 0
            for crit, pay, was_capped, size in pool.imap_unordered(check_book, work, chunksize=64):
                n += 1
                capped += was_capped
                biggest = max(biggest, size)
            report[mode_name] = {"verified": n, "books": len(pays), "capped": capped, "largest_book_bytes": biggest}
            print(f"[verify] {mode_name:14s} {n:>7} books re-evaluated OK (capped {capped}, largest {biggest/1024:.0f} KiB)")
    with open(report_path, "w", encoding="UTF-8") as f:
        json.dump(report, f, indent=2)


if __name__ == "__main__":
    main()
