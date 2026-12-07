"""Independent verification of a round from its events alone.

Rebuilds the board exactly as a front end must (reveal, transformations,
tumbles), re-runs cluster evaluation on every step and re-checks every
multiplier and running total. Used by the test-suite and by tools/verify_books.py
on the generated publication files.
"""

from .clusters import evaluate, winning_clusters
from .grid import Grid
from .symbols import MULT_CORE, WILD_CLASSIC, WILD_STICKY, Cell, parse_token


class BookError(AssertionError):
    pass


def _check(cond, msg):
    if not cond:
        raise BookError(msg)


def apply_tumble(board: Grid, removed: list, new_symbols: list) -> None:
    flat = [parse_token(t) for col in new_symbols for t in col]
    it = iter(flat)
    board.tumble({tuple(p) for p in removed}, lambda: next(it))
    _check(next(it, None) is None, "unused new symbols in tumble")


def apply_event(board, ev: dict):
    """Apply the board changes of one event (reference for every front end)."""
    t = ev["type"]
    if t == "reveal":
        return Grid.from_tokens(ev["board"])
    if t in ("systemEvent", "energyFeature", "crateOpen"):
        for ch in ev.get("changes", []):
            board.set(*ch["pos"], parse_token(ch["to"]))
        if "cells" in ev and "symbol" in ev:
            for p in ev["cells"]:
                board.set(*p, Cell(ev["symbol"]))
    elif t == "crateReveal":
        for p in ev["positions"]:
            board.set(*p, Cell(ev["symbol"]))
    elif t == "wildExpand":
        for p in ev["cells"]:
            board.set(*p, Cell(WILD_CLASSIC))
    elif t == "rewrite":
        seq = ev["sequence"]
        if seq == "LOCKDOWN":
            for p in ev["cells"]:
                board.set(*p, Cell(WILD_STICKY, 1))
        elif seq == "ROW_SHIFT":
            for p, tok in zip(ev["cells"], ev["tokens"]):
                board.set(*p, parse_token(tok))
        elif seq == "ZONE_TRANSFORM":
            for p in ev["cells"]:
                board.set(*p, Cell(ev["symbol"]))
    elif t == "tumble":
        apply_tumble(board, ev["removed"], ev["newSymbols"])
    return board


def boards_after_events(events: list) -> list:
    board, out = None, []
    for ev in events:
        board = apply_event(board, ev)
        out.append(board.tokens() if board is not None else None)
    return out


def verify_events(events: list, wincap: int, payout: int = None) -> dict:
    board = None
    spent = set()
    total = 0
    spin_base = 0
    spin_open = False
    capped = False
    summary = {"spins": 0, "steps": 0, "levels": [], "max_cascade_mult": 1}
    for i, ev in enumerate(events):
        t = ev["type"]
        _check(ev.get("index") == i, f"event index mismatch at {i}")
        if t == "reveal":
            if board is not None and spin_open:
                _check(not winning_clusters(board, spent), "spin ended with a paying cluster on the board")
            board = Grid.from_tokens(ev["board"])
            _check(board.cols == ev["cols"] and board.rows == ev["rows"], "reveal dimensions")
            spent = set()
            spin_base = 0
            spin_open = True
            summary["spins"] += 1
        elif t in ("systemEvent", "energyFeature", "crateOpen", "crateReveal", "wildExpand", "rewrite"):
            board = apply_event(board, ev)
        elif t == "winInfo":
            clusters = winning_clusters(board, spent)
            wins, step_win = evaluate(board, clusters, ev["cascadeMult"])
            _check(wins == ev["wins"], f"event {i}: wins differ from re-evaluation")
            _check(step_win == ev["stepWin"], f"event {i}: step win")
            _check(all(w["win"] % 10 == 0 for w in wins), "win not in 0.1x increments")
            spin_base += step_win
            _check(spin_base == ev["spinWin"], f"event {i}: running spin win")
            summary["steps"] += 1
            summary["max_cascade_mult"] = max(summary["max_cascade_mult"], ev["cascadeMult"])
        elif t == "wildDischarge":
            for p in ev["positions"]:
                _check(board.get(*p).is_fixed, "discharged cell is not a fixed wild")
                spent.add(tuple(p))
        elif t == "tumble":
            board = apply_event(board, ev)
        elif t == "spinWin":
            _check(ev["baseWin"] == spin_base, f"event {i}: spin base win")
            mc = sum(board.get(*p).v for p in board.positions() if board.get(*p).s == MULT_CORE)
            _check(ev["coreMult"] == max(1, min(mc, 1000)), f"event {i}: core multiplier")
            _check(ev["spinWin"] == ev["baseWin"] * ev["coreMult"] * ev["globalMult"], f"event {i}: spin win")
            _check(not winning_clusters(board, spent), f"event {i}: paying cluster left on board")
            total += ev["spinWin"]
            _check(ev["totalWin"] == total, f"event {i}: total win")
            spin_open = False
        elif t in ("bonusEnter", "levelUp"):
            summary["levels"].append(ev.get("level") or ev.get("to"))
        elif t == "wincap":
            capped = True
            _check(ev["amount"] == wincap, "wincap amount")
        elif t == "finalWin":
            expected = wincap if capped else total
            _check(ev["amount"] == expected, f"final win {ev['amount']} != {expected}")
            _check(i == len(events) - 1, "finalWin must be the last event")
            if payout is not None:
                _check(payout == ev["amount"], "payoutMultiplier != finalWin")
            if not capped:
                _check(total < wincap, "uncapped total reached the cap")
    summary["total"] = wincap if capped else total
    summary["capped"] = capped
    return summary
