"""Game, profile, level and mode configuration.

All weights are integers. Probabilities are weight / total weight of the table.
Numbers marked PROVISIONAL are calibrated by simulation and are not final until
the math report for the release candidate validates them.
"""

from dataclasses import dataclass, field
from typing import Optional

from .tables import WeightTable

WINCAP_X = 100_000  # maximum win in multiples of the base bet
WINCAP = WINCAP_X * 100  # in book units
BIGWIN_MIN_X = 10_000  # lower bound of the "bigwin" simulation criteria (x base bet)

TRIGGER_LEVELS = {3: "breach", 4: "overclock", 5: "collapse", 6: "protocol"}
LEVEL_NAMES = {
    "base": "BASE GAME",
    "breach": "BREACH",
    "overclock": "OVERCLOCK",
    "collapse": "SYSTEM COLLAPSE",
    "protocol": "PROTOCOL ZERO",
}
BUYABLE_LEVELS = ("breach", "overclock", "collapse")  # PROTOCOL ZERO is never purchasable

SCATTER_TOTAL = 10_000_000
BIAS_STRENGTH = 2.5  # max-win book generation only (see make_bias)

# Prices (x base bet) of the purchasable modes: round numbers chosen by design.
# The bonus content is tuned so that its mean payout sits just below
# price x target RTP; balance.py then solves the max-win probability so that the
# RTP is exactly on target (and fails if the content pays too much).
BUY_COSTS = {"breach": 100.0, "overclock": 300.0, "collapse": 1000.0}
SPIN_COSTS = {"override": 50.0, "surge": 500.0}


def W(**weights) -> WeightTable:
    return WeightTable(weights)


def V(mapping: dict) -> WeightTable:
    return WeightTable(mapping)


# Feature spins: the reveal always gets a DATA CORRUPTION (a 3x3 zone becomes one
# symbol drawn from `zone_symbols`), then a SIGNAL OVERRIDE of `count` MULTIPLIER
# CORES outside that zone, valued from `values` (None: the profile's own table).
OVERRIDE_SPINS = {
    "override": {"zone_symbols": None, "count": 3, "values": None},
    "surge": {"zone_symbols": None, "count": 5, "values": V({10: 64, 25: 26, 50: 6, 100: 4})},
}


def scatter_table(p3: int, p4: int, p5: int, p6: int, p2: int = 600_000, p1: int = 2_400_000) -> WeightTable:
    """Weights out of SCATTER_TOTAL for the number of scatters on a base reveal."""
    p0 = SCATTER_TOTAL - (p1 + p2 + p3 + p4 + p5 + p6)
    assert p0 > 0
    return WeightTable({0: p0, 1: p1, 2: p2, 3: p3, 4: p4, 5: p5, 6: p6})


@dataclass
class Level:
    key: str
    cols: int
    rows: int
    spins: int
    fill: WeightTable
    refill: WeightTable
    scatter_table: WeightTable
    values: dict
    retrigger: dict
    cascade: str = "none"  # "none" | "ladder" | "persistent"
    ladder: tuple = (1,)
    persistent_step: int = 1
    persistent_cap: int = 100
    level_up_on: Optional[int] = None
    next_level: Optional[str] = None
    level_up_spins: int = 0
    max_sticky: int = 8
    mobile_wilds: int = 0
    energy_every: int = 5
    energy_reward: tuple = ("spins", 1)
    phases: tuple = ()
    crates: Optional[dict] = None
    rewrite: Optional[dict] = None
    # SYSTEM EVENTS on the free spin reveal (DATA CORRUPTION / SIGNAL OVERRIDE)
    events: Optional[dict] = None
    max_spins: int = 60
    # Tables used only to generate max-win books (criteria "wincap"): they are
    # re-weighted copies of the tables above with exactly the same possible
    # values, so a biased book is always a legal outcome of the same rules.
    bias_values: Optional[dict] = None
    bias_scatter: Optional[WeightTable] = None
    bias_fill: Optional[WeightTable] = None
    bias_refill: Optional[WeightTable] = None


@dataclass
class Profile:
    """Base game of a volatility profile: clusters, wilds and multipliers only.

    Energy, system events and crates belong to the bonus levels."""

    key: str
    cols: int
    rows: int
    fill: WeightTable
    refill: WeightTable
    scatter_table: WeightTable
    values: dict
    levels: dict = field(default_factory=dict)


@dataclass
class Mode:
    name: str
    cost: float
    profile: str
    buy_level: Optional[str] = None
    scatter_table: Optional[WeightTable] = None
    boost: bool = False
    # Feature spin: one base game spin whose reveal always gets a SIGNAL OVERRIDE
    # of `count` MULTIPLIER CORES drawn from `values` (or the profile's table).
    override: Optional[dict] = None

    @property
    def feature_spin(self) -> bool:
        return self.override is not None


@dataclass
class Game:
    profiles: dict
    modes: list
    trigger_levels: dict

    def mode(self, name: str) -> Mode:
        for m in self.modes:
            if m.name == name:
                return m
        raise KeyError(name)


# ----------------------------------------------------------------------------
LOWS = dict(L1=200, L2=185, L3=170, L4=150, L5=130)
HIGHS = dict(H1=95, H2=80, H3=65, H4=55, H5=45)
SYMBOL_PICK = V({"L1": 10, "L2": 10, "L3": 9, "L4": 8, "L5": 7, "H1": 6, "H2": 5, "H3": 4, "H4": 3, "H5": 2})
HIGH_PICK = V({"H1": 30, "H2": 25, "H3": 20, "H4": 15, "H5": 10})
BONUS_LOWS = dict(L3=200, L4=185, L5=170)
COLLAPSE_LOWS = dict(L2=200, L3=185, L4=170, L5=150)
LOW_PICK = V({"L1": 30, "L2": 25, "L3": 20, "L4": 15, "L5": 10})


def base_values(intensity: int) -> dict:
    mc = {
        1: {2: 500, 3: 280, 5: 140, 10: 60, 25: 15, 50: 4, 100: 1},
        2: {2: 450, 3: 270, 5: 150, 10: 80, 25: 30, 50: 12, 100: 4},
        3: {2: 380, 3: 250, 5: 170, 10: 100, 25: 50, 50: 25, 100: 10},
    }[intensity]
    mw = {1: {2: 70, 3: 25, 5: 5}, 2: {2: 60, 3: 30, 5: 10}, 3: {2: 50, 3: 32, 5: 18}}[intensity]
    return {"mc": V(mc), "mw": V(mw), "sticky_turns": 3}


def bonus_values(intensity: int, top: bool = False, sticky_turns: int = 3) -> dict:
    mc = {
        1: {2: 420, 3: 280, 5: 170, 10: 90, 25: 30, 50: 8, 100: 2},
        2: {2: 380, 3: 270, 5: 180, 10: 110, 25: 45, 50: 15, 100: 5},
        3: {2: 330, 3: 250, 5: 190, 10: 130, 25: 65, 50: 25, 100: 10},
    }[intensity]
    if top:
        mc = dict(mc)
        mc.update({250: 2 * intensity, 500: intensity})
    mw = {1: {2: 60, 3: 30, 5: 10}, 2: {2: 55, 3: 30, 5: 15}, 3: {2: 45, 3: 35, 5: 20}}[intensity]
    return {"mc": V(mc), "mw": V(mw), "sticky_turns": sticky_turns}


def tilt(table: WeightTable, factors: dict) -> WeightTable:
    """Same support as `table`, weights multiplied by `factors` (key -> factor)."""
    src = table.as_dict()
    out = {k: max(1, round(w * factors.get(k, 1))) for k, w in src.items()}
    return WeightTable(out)


def make_bias(level, strength: float = 1.0) -> None:
    """Derive the max-win generation tables of a level from its own tables.

    `strength` scales how far the weights are pushed toward wilds, high
    multiplier values and extra scatters. Only weights change: the set of
    possible symbols and values, and every rule, stay identical.
    """
    v = level.values
    s = strength
    level.bias_values = {
        "mc": tilt(v["mc"], {k: 6 * s for k in v["mc"].as_dict() if k >= 25}),
        "mw": tilt(v["mw"], {3: 2 * s, 5: 4 * s}),
        "sticky_turns": v["sticky_turns"],  # a rule, never biased
    }
    boost = {"W": 1 + 0.6 * s, "MW": 1 + s, "SW": 1 + 0.5 * s, "EW": 1 + 0.5 * s, "MC": 1 + 0.5 * s}
    level.bias_fill = tilt(level.fill, boost)
    level.bias_refill = tilt(level.refill, boost)
    sc = level.scatter_table
    level.bias_scatter = tilt(sc, {k: (12 * s if k >= 2 else 1) for k in sc.as_dict()})
    if level.crates:
        level.crates["bias_mult"] = tilt(level.crates["mult"], {2: 3 * s, 3: 8 * s})


def level_events(table: WeightTable) -> dict:
    """SYSTEM EVENTS of a bonus level, drawn on every free spin reveal."""
    return {
        "table": table,
        "corruption_symbols": SYMBOL_PICK,  # DATA CORRUPTION: 3x3 zone becomes one symbol
        "override_count": V({1: 60, 2: 30, 3: 10}),  # SIGNAL OVERRIDE: cores created
        "zone": 3,
    }


def make_levels(intensity: int) -> dict:
    breach = Level(
        key="breach", cols=7, rows=7, spins=12,
        fill=W(**BONUS_LOWS, **HIGHS, W=30, SW=16, EC=28, MC=14),
        refill=W(**BONUS_LOWS, **HIGHS, W=26, SW=10, EC=28, MC=10),
        scatter_table=V({0: 9_280, 1: 0, 2: 600, 3: 120}),
        values=bonus_values(intensity, sticky_turns=3),
        retrigger={2: 2, 3: 4},
        cascade="ladder", ladder=(1, 2, 3, 5, 10, 25),
        level_up_on=3, next_level="overclock",
        max_sticky=8, energy_every=4, energy_reward=("spins", 1),
        events=level_events(V({"NONE": 950, "DATA_CORRUPTION": 25, "SIGNAL_OVERRIDE": 25})),
    )
    overclock = Level(
        key="overclock", cols=8, rows=8, spins=16,
        fill=W(**LOWS, **HIGHS, W=18, MW=5, EW=4, EC=28, MC=7),
        refill=W(**LOWS, **HIGHS, W=18, MW=4, EW=3, EC=28, MC=5),
        scatter_table=V({0: 9_300, 2: 600, 3: 100}),
        values=bonus_values(intensity),
        retrigger={2: 2, 3: 4},
        cascade="persistent", persistent_step=1, persistent_cap=30,
        level_up_on=3, next_level="collapse", level_up_spins=5,
        energy_every=5, energy_reward=("persistent", 1),
    )
    breach.level_up_spins = 0
    collapse = Level(
        key="collapse", cols=9, rows=9, spins=22,
        fill=W(**COLLAPSE_LOWS, **HIGHS, W=18, SW=6, MW=5, EC=24, MC=11, CR=5),
        refill=W(**COLLAPSE_LOWS, **HIGHS, W=18, SW=4, MW=4, EC=24, MC=9, CR=3),
        scatter_table=V({0: 9_400, 2: 500, 3: 100}),
        values=bonus_values(intensity, sticky_turns=3),
        retrigger={2: 2, 3: 4},
        cascade="none",
        level_up_spins=5,
        max_sticky=6, mobile_wilds=1,
        energy_every=6, energy_reward=("spins", 1),
        phases=((1, "NETWORK FAILURE", 1), (8, "CORE DESTRUCTION", 2), (15, "TOTAL SHUTDOWN", 3)),
        crates={
            "choices": 3,
            "types": V({"mult": 40, "spins": 25, "wilds": 25, "transform": 10}),
            "mult": V({1: 70, 2: 25, 3: 5}),
            "spins": V({1: 60, 2: 30, 3: 10}),
            "wilds": V({2: 50, 3: 35, 5: 15}),
            "transform_from": LOW_PICK,
            "transform_to": HIGH_PICK,
        },
    )
    protocol = Level(
        key="protocol", cols=10, rows=10, spins=10,
        fill=W(**LOWS, **HIGHS, W=16, SW=4, MW=5, EW=3, EC=24, MC=8, CR=4),
        refill=W(**LOWS, **HIGHS, W=16, SW=3, MW=4, EW=2, EC=24, MC=6, CR=3),
        scatter_table=V({0: 9_400, 2: 500, 3: 100}),
        values=bonus_values(intensity, top=True, sticky_turns=2),
        retrigger={2: 2, 3: 3},
        cascade="persistent", persistent_step=1, persistent_cap=50,
        max_sticky=8, mobile_wilds=2,
        energy_every=4, energy_reward=("persistent", 1),
        crates={
            "choices": 3,
            "types": V({"mult": 40, "spins": 20, "wilds": 25, "transform": 15}),
            "mult": V({1: 50, 2: 35, 3: 15}),
            "spins": V({1: 60, 2: 30, 3: 10}),
            "wilds": V({3: 50, 5: 35, 8: 15}),
            "transform_from": LOW_PICK,
            "transform_to": HIGH_PICK,
        },
        rewrite={
            "sequences": V({"NONE": 40, "LOCKDOWN": 15, "ROW_SHIFT": 20, "ZONE_TRANSFORM": 15, "ZERO_SURGE": 10}),
            "lock_size": V({2: 60, 3: 40}),
            "zone": 3,
            "symbols": SYMBOL_PICK,
            "surge": 2,
        },
    )
    levels = {"breach": breach, "overclock": overclock, "collapse": collapse, "protocol": protocol}
    for key, lvl in levels.items():
        make_bias(lvl, 1.0 if key == "protocol" else BIAS_STRENGTH)
    return levels


def make_profile(key: str, intensity: int, fill_w: int, mc_w: int, sc: WeightTable) -> Profile:
    """Base game: paying symbols, wilds, MULTIPLIER WILDS and MULTIPLIER CORES.

    MULTIPLIER CORES are the signature of the game: they land on about 4 base
    spins in 10 and multiply the whole spin win when it pays."""
    return Profile(
        key=key, cols=7, rows=7,
        fill=W(**LOWS, **HIGHS, W=fill_w, MW=8, MC=mc_w),
        refill=W(**LOWS, **HIGHS, W=fill_w, MW=6, MC=max(1, mc_w - 2)),
        scatter_table=sc,
        values=base_values(intensity),
        levels=make_levels(intensity),
    )


def boosted(sc: WeightTable, factor: float) -> WeightTable:
    """Boost table: 3-5 scatter weights x factor; the 6-scatter (PROTOCOL ZERO)
    weight is unchanged, so Boost never increases the chance of PROTOCOL ZERO."""
    w = sc.as_dict()
    return scatter_table(round(w[3] * factor), round(w[4] * factor), round(w[5] * factor), w[6], p2=w[2], p1=w[1])


def without_protocol(sc: WeightTable) -> WeightTable:
    """Scatter table of a feature spin: 6 scatters (PROTOCOL ZERO) cannot occur;
    its weight goes to 0 scatters. 3, 4 and 5 scatters keep their natural odds."""
    w = sc.as_dict()
    out = {k: v for k, v in w.items() if k != 6}
    out[0] += w.get(6, 0)
    return WeightTable(out)


def build_game() -> Game:
    # Derived with n49/calibrate.py (solve()): target 96.8% before final weighting.
    stable_sc = scatter_table(p3=52_710, p4=8_785, p5=1_318, p6=50)
    dynamic_sc = scatter_table(p3=39_142, p4=6_524, p5=979, p6=67)
    chaos_sc = scatter_table(p3=36_006, p4=6_001, p5=900, p6=100)
    spins = {k: dict(v) for k, v in OVERRIDE_SPINS.items()}
    spins["override"]["zone_symbols"] = SYMBOL_PICK
    spins["surge"]["zone_symbols"] = HIGH_PICK
    profiles = {
        "stable": make_profile("stable", 1, 26, 16, stable_sc),
        "dynamic": make_profile("dynamic", 2, 22, 13, dynamic_sc),
        "chaos": make_profile("chaos", 3, 12, 9, chaos_sc),
    }
    modes = [
        Mode("stable", 1.0, "stable"),
        Mode("dynamic", 1.0, "dynamic"),
        Mode("chaos", 1.0, "chaos"),
        Mode("stable_boost", 3.0, "stable", scatter_table=boosted(stable_sc, 4.43), boost=True),
        Mode("dynamic_boost", 3.0, "dynamic", scatter_table=boosted(dynamic_sc, 4.74), boost=True),
        Mode("chaos_boost", 3.0, "chaos", scatter_table=boosted(chaos_sc, 4.36), boost=True),
        # Purchased bonuses: fixed round prices; the bonus content is tuned so that
        # the RTP lands on target (balance.py solves the max-win probability).
        Mode("breach", BUY_COSTS["breach"], "dynamic", buy_level="breach"),
        Mode("overclock", BUY_COSTS["overclock"], "dynamic", buy_level="overclock"),
        Mode("collapse", BUY_COSTS["collapse"], "dynamic", buy_level="collapse"),
        # Feature spins: one base spin with a guaranteed SIGNAL OVERRIDE. Bonuses can
        # trigger naturally (3-5 scatters), PROTOCOL ZERO never.
        Mode("override", SPIN_COSTS["override"], "dynamic", scatter_table=without_protocol(dynamic_sc),
             override=spins["override"]),
        Mode("surge", SPIN_COSTS["surge"], "dynamic", scatter_table=without_protocol(dynamic_sc),
             override=spins["surge"]),
    ]
    for m in modes:
        assert m.buy_level in (None,) + BUYABLE_LEVELS, "PROTOCOL ZERO must never be purchasable"
        if m.feature_spin:
            assert m.scatter_table.prob(6) == 0, "a feature spin must never reach PROTOCOL ZERO"
    return Game(profiles=profiles, modes=modes, trigger_levels=TRIGGER_LEVELS)
