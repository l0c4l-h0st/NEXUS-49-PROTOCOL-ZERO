"""Math SDK game state: runs one NEXUS 49 round per simulation with the n49 engine.

The SDK provides the simulation orchestration (criteria quotas, multiprocessing,
reproducible seeds, books, lookup tables, force files and configuration files);
the n49 engine provides the complete event list and the payout of the round.
"""

import os
import random
import sys

GAME_DIR = os.path.dirname(os.path.abspath(__file__))
if GAME_DIR not in sys.path:
    sys.path.insert(0, GAME_DIR)

from src.state.state import GeneralGameState  # noqa: E402

from game_config import GAME  # noqa: E402
from n49.config import WINCAP  # noqa: E402
from n49.engine import Engine  # noqa: E402
from n49.tables import WeightTable  # noqa: E402

TRACKED_FEATURES = {
    "systemEvent": "name",
    "energyFeature": "name",
    "rewrite": "sequence",
}


def below_trigger_table(scatter_table: WeightTable) -> WeightTable:
    """Natural distribution of 0/1/2 scatters, conditioned on no bonus trigger."""
    return WeightTable({k: w for k, w in scatter_table.as_dict().items() if k < 3})


class GameState(GeneralGameState):
    """Simulation state for one bet mode."""

    def assign_special_sym_function(self):
        self.special_symbol_functions = {}

    def run_freespin(self):
        """Free spins are part of the n49 round engine (see run_spin)."""

    def round_force(self, mode, conditions: dict, rng) -> dict:
        force = {"bias": bool(conditions.get("bias", False))}
        scatters = conditions.get("scatters")
        if scatters == "below_trigger":
            table = below_trigger_table(mode.scatter_table or GAME.profiles[mode.profile].scatter_table)
            force["scatters"] = table.draw(rng)
        elif scatters is not None:
            force["scatters"] = int(scatters)
        return force

    def run_spin(self, sim, simulation_seed=None):
        self.reset_seed(sim)
        mode = GAME.mode(self.betmode)
        conditions = self.get_current_distribution_conditions()
        seed = sim if simulation_seed is None else simulation_seed
        # One independent, reproducible random stream per (mode, criteria, seed).
        rng = random.Random(f"nexus49|{self.betmode}|{self.criteria}|{seed}")
        engine = Engine(rng, GAME, WINCAP)

        self.repeat = True
        while self.repeat:
            self.reset_book()
            force = self.round_force(mode, conditions, rng)
            res = engine.play(mode, force)

            self.book.events = res.events
            self.win_manager.running_bet_win = res.payout / 100
            self.win_manager.basegame_wins = res.base_win / 100
            self.win_manager.freegame_wins = res.free_win / 100
            self.triggered_freegame = bool(res.levels)
            self.wincap_triggered = res.capped
            self.update_final_win()
            self.check_repeat()
            if not self.repeat:
                self.last_result = res

        self.record_round(self.last_result)
        self.imprint_wins()

    def check_repeat(self) -> None:
        """SDK checks, plus the optional payout range of a criteria (x base bet, [lo, hi))."""
        super().check_repeat()
        if not self.repeat:
            win_range = self.get_current_distribution_conditions().get("win_range")
            if win_range is not None and not (win_range[0] <= self.final_win < win_range[1]):
                self.repeat = True

    def record_round(self, res) -> None:
        """Force-file records: lets the front end and QA find books by feature."""
        reveal = res.events[0]
        if reveal.get("type") == "reveal" and reveal.get("gameType") == "basegame":
            count = sum(row.count("SC") for row in reveal["board"])
            self.record({"kind": count, "symbol": "scatter", "gametype": self.config.basegame_type})
        for lvl in sorted(set(res.levels)):
            self.record({"level": lvl})
        if res.capped:
            self.record({"wincap": "true"})
        seen = set()
        for ev in res.events:
            key = TRACKED_FEATURES.get(ev["type"])
            if key and ev.get(key) not in seen:
                seen.add(ev.get(key))
                self.record({"feature": ev[key]})
            elif ev["type"] == "crateOpen" and "crate" not in seen:
                seen.add("crate")
                self.record({"feature": "ENCRYPTED_CRATE"})
