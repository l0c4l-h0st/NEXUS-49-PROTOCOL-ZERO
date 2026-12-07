"""Generate, weight and verify all NEXUS 49 publication files with the Math SDK.

Run from the SDK root (scripts/run_math.sh does it):
    python games/nexus49/run.py [--sims N] [--feature-sims N] [--threads T] [--modes a,b]
"""

import argparse
import json
import os
import sys

GAME_DIR = os.path.dirname(os.path.abspath(__file__))
if GAME_DIR not in sys.path:
    sys.path.insert(0, GAME_DIR)

from src.state.run_sims import create_books  # noqa: E402
from src.write_data.write_configs import generate_configs  # noqa: E402
from utils.rgs_verification import execute_all_tests  # noqa: E402

from balance import balance_all  # noqa: E402
from game_config import GAME, GameConfig  # noqa: E402
from gamestate import GameState  # noqa: E402
from n49.config import BUY_COSTS  # noqa: E402

if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--sims", type=int, default=100_000, help="books per base mode")
    ap.add_argument("--feature-sims", type=int, default=100_000, help="books per feature mode")
    ap.add_argument("--threads", type=int, default=os.cpu_count() or 4)
    ap.add_argument("--batch", type=int, default=5_000)
    ap.add_argument("--modes", default="", help="comma-separated subset (default: all)")
    ap.add_argument("--skip-sims", action="store_true", help="re-weight and verify existing books only")
    args = ap.parse_args()

    config = GameConfig()
    gamestate = GameState(config)
    selected = [m for m in args.modes.split(",") if m] or [m.name for m in GAME.modes]

    if not args.skip_sims:
        num_sim_args = {
            m.name: (args.feature_sims if m.buy_level else args.sims) for m in GAME.modes if m.name in selected
        }
        create_books(gamestate, config, num_sim_args, args.batch, args.threads, True, False)

    results = balance_all(config, selected)
    for bm in config.bet_modes:
        r = results.get(bm.get_name())
        if r is None:
            continue
        bm._cost = r["cost"]
        bm.set_rtp(round(r["rtp"], 6))
        mode = GAME.mode(bm.get_name())
        if mode.buy_level and BUY_COSTS[mode.buy_level] != r["cost"]:
            print(f"[warning] {mode.name}: config BUY_COSTS {BUY_COSTS[mode.buy_level]} != balanced cost {r['cost']}")

    summary_path = os.path.join(GAME_DIR, "balance_summary.json")
    previous = {}
    if os.path.exists(summary_path):
        with open(summary_path, encoding="UTF-8") as f:
            previous = json.load(f)
    previous.update(results)
    with open(summary_path, "w", encoding="UTF-8") as f:
        json.dump(previous, f, indent=2)

    if len(selected) == len(GAME.modes):
        generate_configs(gamestate)
        execute_all_tests(config)
