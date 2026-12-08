"""Stake Engine Math SDK configuration for NEXUS 49 - PROTOCOL ZERO.

The game rules live in the `n49` package (pure Python, no SDK dependency) so that
they can be unit-tested and replayed independently. This file declares, in the
SDK's own format, the bet modes and the simulation criteria used to generate the
publication files (books + lookup tables + index.json).

Criteria ("buckets") and their meaning
--------------------------------------
Base modes (stable, dynamic, chaos and their *_boost versions):
  k0      no bonus trigger: 0, 1 or 2 scatters on the reveal, drawn in their natural
          proportions
  k3..k6  exactly 3 / 4 / 5 / 6 scatters on the reveal -> BREACH / OVERCLOCK /
          SYSTEM COLLAPSE / PROTOCOL ZERO
  wincap  6 scatters, bonus generated with re-weighted (never rule-changing) tables
          and kept only if the round reaches the maximum win
Purchased bonuses (breach, overclock, collapse):
  bonus   the purchased bonus, natural tables
  wincap  as above, kept only if the round reaches the maximum win
  bigwin  (breach only) re-weighted tables as for wincap, kept only if the round
          pays at least BIGWIN_MIN_X but less than the maximum win
Feature spins (override, surge):
  spin    the purchased spin, natural tables (3-5 scatters can trigger a bonus)
  wincap  5 scatters (SYSTEM COLLAPSE), re-weighted tables, kept only if the round
          reaches the maximum win

`quota` only decides how many books of each criteria are simulated. The weight of
each book in the published lookup table is set afterwards by balance.py from the
probability of its criteria (importance weighting, documented in
documentation/04_RAPPORT_MATHEMATIQUE.md).
"""

import os
import sys

GAME_DIR = os.path.dirname(os.path.abspath(__file__))
if GAME_DIR not in sys.path:
    sys.path.insert(0, GAME_DIR)

from src.config.betmode import BetMode  # noqa: E402
from src.config.config import Config  # noqa: E402
from src.config.distributions import Distribution  # noqa: E402

from n49 import paytable as n49_paytable  # noqa: E402
from n49.config import BIGWIN_MIN_X, WINCAP_X, build_game  # noqa: E402
from n49.symbols import (  # noqa: E402
    CRATE,
    ENERGY_CORE,
    MULT_CORE,
    SCATTER,
    WILD_CLASSIC,
    WILD_EXPAND,
    WILD_MOBILE,
    WILD_MULT,
    WILD_STICKY,
)

GAME = build_game()
TARGET_RTP = 0.967  # published RTP must stay <= this (Stake Engine band 96.0%-96.7%)

BASE_QUOTAS = {"wincap": 0.005, "k6": 0.035, "k5": 0.06, "k4": 0.10, "k3": 0.20, "k0": 0.60}
FEATURE_QUOTAS = {"wincap": 0.004, "bonus": 0.996}
# Feature modes whose natural books leave a gap between ~10,000x and the max win:
# an extra criteria of rounds in [BIGWIN_MIN_X, max win), generated like the
# max-win books (re-weighted tables, same rules), fills that range.
FEATURE_BIGWIN_QUOTA = {"breach": 0.02}


def _dist(criteria: str, quota: float, conditions: dict, win_criteria=None) -> Distribution:
    return Distribution(
        criteria=criteria,
        quota=quota,
        win_criteria=win_criteria,
        conditions=conditions,
        required_distribution_conditions=[],
    )


def base_distributions() -> list:
    return [
        _dist("wincap", BASE_QUOTAS["wincap"], {"scatters": 6, "bias": True, "force_freegame": True}, float(WINCAP_X)),
        _dist("k6", BASE_QUOTAS["k6"], {"scatters": 6, "force_freegame": True}),
        _dist("k5", BASE_QUOTAS["k5"], {"scatters": 5, "force_freegame": True}),
        _dist("k4", BASE_QUOTAS["k4"], {"scatters": 4, "force_freegame": True}),
        _dist("k3", BASE_QUOTAS["k3"], {"scatters": 3, "force_freegame": True}),
        _dist("k0", BASE_QUOTAS["k0"], {"scatters": "below_trigger"}),
    ]


def spin_distributions() -> list:
    return [
        _dist("wincap", FEATURE_QUOTAS["wincap"], {"scatters": 5, "bias": True, "force_freegame": True}, float(WINCAP_X)),
        _dist("spin", FEATURE_QUOTAS["bonus"], {}),
    ]


def feature_distributions(mode_name: str) -> list:
    dists = [_dist("wincap", FEATURE_QUOTAS["wincap"], {"bias": True, "force_freegame": True}, float(WINCAP_X))]
    big = FEATURE_BIGWIN_QUOTA.get(mode_name, 0.0)
    if big:
        conditions = {"bias": True, "force_freegame": True, "win_range": (BIGWIN_MIN_X, WINCAP_X)}
        dists.append(_dist("bigwin", big, conditions))
    dists.append(_dist("bonus", FEATURE_QUOTAS["bonus"] - big, {"force_freegame": True}))
    return dists


class GameConfig(Config):
    """Singleton game configuration."""

    _instance = None

    def __new__(cls):
        if cls._instance is None:
            cls._instance = super().__new__(cls)
        return cls._instance

    def __init__(self):
        super().__init__()
        self.game_id = "nexus49"
        self.provider_number = 0
        self.provider_name = "nexus49_prototype"
        self.game_name = "nexus49"
        self.working_name = "NEXUS 49 - PROTOCOL ZERO"
        self.wincap = float(WINCAP_X)
        self.win_type = "cluster"
        self.rtp = TARGET_RTP
        self.output_regular_json = False
        self.construct_paths()

        # Base board. Bonus boards grow to 8x8 (OVERCLOCK), 9x9 (SYSTEM COLLAPSE)
        # and 10x10 (PROTOCOL ZERO); the size is carried by every reveal event.
        self.num_reels = 7
        self.num_rows = [7] * self.num_reels

        self.paytable = n49_paytable.sdk_paytable(max_cells=100)
        self.special_symbols = {
            "wild": [WILD_CLASSIC, WILD_MULT, WILD_EXPAND, WILD_STICKY, WILD_MOBILE],
            "multiplier": [WILD_MULT, MULT_CORE],
            "scatter": [SCATTER],
            "energy": [ENERGY_CORE],
            "crate": [CRATE],
        }
        self.include_padding = False
        self.padding_reels = {}
        self.freespin_triggers = {self.basegame_type: {3: 10, 4: 15, 5: 20, 6: 10}}

        self.bet_modes = []
        for mode in GAME.modes:
            self.bet_modes.append(
                BetMode(
                    name=mode.name,
                    cost=float(mode.cost),
                    rtp=self.rtp,
                    max_win=float(WINCAP_X),
                    auto_close_disabled=False,
                    is_feature=not (mode.buy_level or mode.feature_spin),
                    is_buybonus=bool(mode.buy_level or mode.feature_spin),
                    distributions=(
                        feature_distributions(mode.name) if mode.buy_level
                        else spin_distributions() if mode.feature_spin
                        else base_distributions()
                    ),
                )
            )
