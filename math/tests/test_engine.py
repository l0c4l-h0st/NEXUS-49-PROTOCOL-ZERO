"""Round-level properties: determinism, accounting, cap, triggers, PROTOCOL ZERO access."""

import random

import pytest

from n49.config import BUYABLE_LEVELS, WINCAP, build_game
from n49.engine import Engine
from n49.replay import verify_events

GAME = build_game()


def play(mode_name, seed, force=None, wincap=WINCAP):
    eng = Engine(random.Random(seed), GAME, wincap)
    return eng.play(GAME.mode(mode_name), force)


def test_same_seed_same_round():
    a = play("dynamic", 42, {"scatters": 3})
    b = play("dynamic", 42, {"scatters": 3})
    assert a.events == b.events and a.payout == b.payout


@pytest.mark.parametrize("mode", [m.name for m in GAME.modes])
def test_every_book_reverifies_from_its_events(mode):
    for seed in range(40 if not GAME.mode(mode).buy_level else 6):
        res = play(mode, seed)
        summary = verify_events(res.events, WINCAP, res.payout)
        assert summary["total"] == res.payout
        assert res.payout % 10 == 0
        assert res.base_win + res.free_win == res.payout


@pytest.mark.parametrize("k,level", [(3, "breach"), (4, "overclock"), (5, "collapse"), (6, "protocol")])
def test_scatter_count_selects_bonus_level(k, level):
    res = play("dynamic", 7, {"scatters": k})
    assert res.trigger == level
    assert res.levels[0] == level
    trig = [e for e in res.events if e["type"] == "scatterTrigger"][0]
    assert trig["count"] == k and len(trig["positions"]) == k
    verify_events(res.events, WINCAP, res.payout)


def test_no_trigger_below_three_scatters():
    for k in (0, 1, 2):
        res = play("chaos", 11, {"scatters": k})
        assert res.trigger is None and not any(e["type"] == "bonusEnter" for e in res.events)


def test_win_cap_ends_round_immediately():
    cap = 5_000  # 50x, low cap to make it reachable in a unit test
    seen = False
    for seed in range(60):
        res = play("overclock", seed, wincap=cap)
        assert res.payout <= cap
        if res.capped:
            seen = True
            types = [e["type"] for e in res.events]
            assert types[-2:] == ["wincap", "finalWin"]
            assert res.payout == cap
            verify_events(res.events, cap, res.payout)
    assert seen


def test_protocol_zero_is_never_purchasable():
    assert "protocol" not in BUYABLE_LEVELS
    for m in GAME.modes:
        assert m.buy_level != "protocol"
    for buy in BUYABLE_LEVELS:
        for seed in range(15):
            res = play(buy, seed)
            assert "protocol" not in res.levels


def test_boost_never_raises_protocol_zero_probability():
    for m in GAME.modes:
        if m.boost:
            base = GAME.profiles[m.profile].scatter_table
            assert m.scatter_table.prob(6) <= base.prob(6)
            assert m.scatter_table.prob(3) > base.prob(3)


def test_events_are_json_serialisable_and_compact():
    import json

    res = play("dynamic", 3, {"scatters": 6})
    line = json.dumps({"id": 1, "events": res.events, "payoutMultiplier": res.payout})
    assert len(line) < 1024 * 1024  # 1 MiB per round limit of the official format


def test_max_win_generation_bias_never_changes_the_rules():
    """Bias tables (used only to generate 'wincap' books) keep the exact same
    possible values and the same sticky-wild lifetime as the real tables."""
    for prof in GAME.profiles.values():
        for lvl in prof.levels.values():
            assert set(lvl.bias_fill.keys) == set(lvl.fill.keys)
            assert set(lvl.bias_refill.keys) == set(lvl.refill.keys)
            assert set(lvl.bias_scatter.keys) == set(lvl.scatter_table.keys)
            for key in ("mc", "mw"):
                assert set(lvl.bias_values[key].keys) == set(lvl.values[key].keys)
            assert lvl.bias_values["sticky_turns"] == lvl.values["sticky_turns"]


def test_biased_books_are_valid_rounds():
    for seed in range(4):
        res = play("dynamic", seed, {"scatters": 5, "bias": True})
        verify_events(res.events, WINCAP, res.payout)
