"""Checks on the published math files (skipped until run.py has generated them)."""

import csv
import json
import os
from fractions import Fraction

import pytest

from n49.config import BUY_COSTS, SPIN_COSTS, WINCAP

GAME_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "nexus49"))
PUBLISH = os.path.join(GAME_DIR, "library", "publish_files")
SUMMARY = os.path.join(GAME_DIR, "balance_summary.json")

pytestmark = pytest.mark.skipif(
    not os.path.exists(os.path.join(PUBLISH, "index.json")), reason="math files not generated (run math/nexus49/run.py)"
)


def index():
    with open(os.path.join(PUBLISH, "index.json"), encoding="UTF-8") as f:
        return json.load(f)["modes"]


def lut(name):
    with open(os.path.join(PUBLISH, f"lookUpTable_{name}_0.csv"), encoding="UTF-8") as f:
        return [(int(a), int(b), int(c)) for a, b, c in csv.reader(f)]


def test_modes_and_names():
    modes = index()
    assert 1 <= len(modes) <= 20
    names = [m["name"] for m in modes]
    assert min(m["cost"] for m in modes) == 1.0
    for n in names:
        assert n == n.lower() and n.replace("_", "").isalnum()
        for word in ("buy", "bet", "pay", "purchase", "wager", "stake"):
            assert word not in n
    assert "protocol" not in " ".join(names), "PROTOCOL ZERO must never be purchasable"


@pytest.mark.parametrize("mode", [m["name"] for m in (index() if os.path.exists(os.path.join(PUBLISH, "index.json")) else [])])
def test_lookup_table(mode):
    cost = next(m["cost"] for m in index() if m["name"] == mode)
    rows = lut(mode)
    ids = [r[0] for r in rows]
    assert ids == list(range(len(rows))), "ids must be 0..n-1 in order"
    total = sum(w for _, w, _ in rows)
    assert all(w > 0 for _, w, _ in rows)
    assert total < 2**64
    assert all(p % 10 == 0 and 0 <= p <= WINCAP for _, _, p in rows)
    rtp = Fraction(sum(w * p for _, w, p in rows), total * 100) / Fraction(cost).limit_denominator()
    assert Fraction(960, 1000) <= rtp <= Fraction(967, 1000), float(rtp)
    assert any(p == WINCAP for _, _, p in rows), "the maximum win must be obtainable"


def test_feature_costs_match_config():
    costs = {m["name"]: m["cost"] for m in index()}
    for name, cost in {**BUY_COSTS, **SPIN_COSTS}.items():
        assert costs[name] == cost


def test_boost_never_increases_protocol_zero():
    with open(SUMMARY, encoding="UTF-8") as f:
        s = json.load(f)
    for profile in ("stable", "dynamic", "chaos"):
        assert s[f"{profile}_boost"]["protocol_probability"] <= s[profile]["protocol_probability"]
    for feature in [*BUY_COSTS, *SPIN_COSTS]:
        assert s[feature]["protocol_probability"] == 0
