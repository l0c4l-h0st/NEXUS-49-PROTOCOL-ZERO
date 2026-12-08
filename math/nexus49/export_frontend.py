"""Export what the front end needs from the math.

  shared/game-data.json                  rules data: paytable, modes (cost, RTP, max
                                         win, trigger frequencies), levels, values
  frontend/demo-public/demo/books_*.gz   local-demo book packs: real published books,
                                         drawn from each lookup table in proportion
                                         to their weights (with replacement)

Usage (from math/nexus49, after run.py):  python export_frontend.py [--draws N]
"""

import argparse
import csv
import gzip
import io
import json
import os
import random
import sys
from bisect import bisect_right

import zstandard

GAME_DIR = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, GAME_DIR)

from n49 import engine as n49_engine  # noqa: E402
from n49.clusters import CLUSTER_MULT_CAP  # noqa: E402
from n49.config import WINCAP_X, build_game  # noqa: E402
from n49.paytable import MIN_CLUSTER, PAYTABLE, TIERS  # noqa: E402

ROOT = os.path.abspath(os.path.join(GAME_DIR, "..", ".."))
LIB = os.path.join(GAME_DIR, "library")
PUBLISH = os.path.join(LIB, "publish_files")
GAME = build_game()


def support(table) -> list:
    return sorted(table.as_dict().keys())


def level_data(lvl) -> dict:
    d = {
        "cols": lvl.cols,
        "rows": lvl.rows,
        "spins": lvl.spins,
        "maxSpins": lvl.max_spins,
        "cascade": lvl.cascade,
        "ladder": list(lvl.ladder) if lvl.cascade == "ladder" else None,
        "persistentStep": lvl.persistent_step if lvl.cascade == "persistent" else None,
        "persistentCap": lvl.persistent_cap if lvl.cascade == "persistent" else None,
        "retrigger": {str(k): v for k, v in lvl.retrigger.items()},
        "levelUpOn": lvl.level_up_on,
        "nextLevel": lvl.next_level,
        "levelUpSpins": lvl.level_up_spins,
        "maxSticky": lvl.max_sticky,
        "stickyTurns": lvl.values["sticky_turns"],
        "mobileWilds": lvl.mobile_wilds,
        "energyEvery": lvl.energy_every,
        "energyReward": list(lvl.energy_reward),
        "phases": [{"fromSpin": s, "name": n, "globalMult": m} for s, n, m in lvl.phases],
        "symbols": [s for s in support(lvl.fill) if s != "SC"] + ["SC"],
        "mcValues": support(lvl.values["mc"]),
        "mwValues": support(lvl.values["mw"]),
        "crates": None,
        "rewrite": None,
        "events": None,
    }
    if lvl.crates:
        d["crates"] = {
            "choices": lvl.crates["choices"],
            "prizes": support(lvl.crates["types"]),
            "multValues": support(lvl.crates["mult"]),
            "spinValues": support(lvl.crates["spins"]),
            "wildCounts": support(lvl.crates["wilds"]),
        }
    if lvl.events:
        d["events"] = {
            "names": [e for e in support(lvl.events["table"]) if e != "NONE"],
            "zone": lvl.events["zone"],
            "overrideCounts": support(lvl.events["override_count"]),
        }
    if lvl.rewrite:
        d["rewrite"] = {
            "sequences": [s for s in support(lvl.rewrite["sequences"]) if s != "NONE"],
            "zone": lvl.rewrite["zone"],
            "surge": lvl.rewrite["surge"],
            "lockSizes": support(lvl.rewrite["lock_size"]),
        }
    return d


def game_data(balance: dict) -> dict:
    modes = []
    for m in GAME.modes:
        b = balance.get(m.name, {})
        crit = b.get("criteria", {})
        entry = {
            "name": m.name,
            "cost": b.get("cost", m.cost),
            "profile": m.profile,
            "buyLevel": m.buy_level,
            "boost": m.boost,
            "featureSpin": None,
            "rtp": b.get("rtp"),
            "maxWinX": WINCAP_X,
            "maxWinOneIn": b.get("maxwin_one_in"),
        }
        if m.feature_spin:
            o = m.override
            values = o["values"] or GAME.profiles[m.profile].values["mc"]
            entry["featureSpin"] = {
                "zone": 3,
                "zoneSymbols": support(o["zone_symbols"]),
                "cores": o["count"],
                "coreValues": support(values),
            }
        if not m.buy_level and crit and "k3" in crit:
            p6 = crit["k6"]["probability"] + crit["wincap"]["probability"]
            p = {
                "breach": crit["k3"]["probability"],
                "overclock": crit["k4"]["probability"],
                "collapse": crit["k5"]["probability"],
                "protocol": p6,
            }
            entry["triggerOneIn"] = {k: round(1 / v) for k, v in p.items()}
            entry["bonusOneIn"] = round(1 / sum(p.values()), 1)
        modes.append(entry)
    prof = GAME.profiles["dynamic"]
    return {
        "version": 1,
        "maxWinX": WINCAP_X,
        "minCluster": MIN_CLUSTER,
        "tiers": [str(t) for t in TIERS[:-1]] + [f"{TIERS[-1]}+"],
        "paytable": PAYTABLE,
        "caps": {
            "clusterMult": CLUSTER_MULT_CAP,
            "coreMult": n49_engine.MC_SUM_CAP,
            "globalMult": n49_engine.GLOBAL_CAP,
            "maxCascades": n49_engine.MAX_CASCADES,
        },
        "base": {
            "cols": prof.cols,
            "rows": prof.rows,
            "symbols": support(prof.fill) + ["SC"],
            "mcValues": support(prof.values["mc"]),
            "mwValues": support(prof.values["mw"]),
        },
        "triggers": {str(k): v for k, v in GAME.trigger_levels.items()},
        "levels": {k: level_data(v) for k, v in prof.levels.items()},
        "modes": modes,
    }


def read_lut(mode):
    ids, weights, pays = [], [], []
    with open(os.path.join(PUBLISH, f"lookUpTable_{mode}_0.csv"), encoding="UTF-8") as f:
        for row in csv.reader(f):
            ids.append(int(row[0]))
            weights.append(int(row[1]))
            pays.append(int(row[2]))
    return ids, weights, pays


def read_criteria(mode):
    out = {}
    with open(os.path.join(LIB, "lookup_tables", f"lookUpTableSegmented_{mode}.csv"), encoding="UTF-8") as f:
        for row in csv.reader(f):
            out.setdefault(row[1], []).append(int(row[0]))
    return out


def export_pack(mode, draws: int, showcase_n: int, out_dir: str, rng: random.Random) -> dict:
    ids, weights, _ = read_lut(mode.name)
    cum, acc = [], 0
    for w in weights:
        acc += w
        cum.append(acc)
    drawn = [ids[bisect_right(cum, rng.randrange(acc))] for _ in range(draws)]
    by_crit = read_criteria(mode.name)
    showcase = {}
    for crit, lst in sorted(by_crit.items()):
        showcase[crit] = rng.sample(lst, min(showcase_n, len(lst)))
    wanted = set(drawn) | {i for lst in showcase.values() for i in lst}
    books = {}
    path = os.path.join(PUBLISH, f"books_{mode.name}.jsonl.zst")
    with open(path, "rb") as f:
        reader = io.TextIOWrapper(zstandard.ZstdDecompressor().stream_reader(f), encoding="UTF-8")
        for line in reader:
            if not line.strip():
                continue
            # cheap id peek before a full parse
            head = line[:40]
            bid = int(head.split('"id":', 1)[1].split(",", 1)[0])
            if bid in wanted:
                b = json.loads(line)
                books[bid] = {k: b[k] for k in ("id", "criteria", "payoutMultiplier", "events")}
            if len(books) == len(wanted):
                break
    order = sorted(books)
    index = {bid: i for i, bid in enumerate(order)}
    pack = {
        "mode": mode.name,
        "cost": mode.cost,
        "sample": {
            "draws": draws,
            "publishedBooks": len(ids),
            "method": "weighted draw with replacement from the published lookup table",
        },
        "books": [books[b] for b in order],
        "draw": [index[b] for b in drawn],
        "showcase": {c: [index[b] for b in lst] for c, lst in showcase.items()},
    }
    raw = json.dumps(pack, separators=(",", ":")).encode()
    target = os.path.join(out_dir, f"books_{mode.name}.json.gz")
    # mtime=0 and no file name in the header: the same books always give the same bytes
    with open(target, "wb") as out, gzip.GzipFile(filename="", mode="wb", fileobj=out, compresslevel=9, mtime=0) as f:
        f.write(raw)
    return {"books": len(order), "raw_kb": len(raw) // 1024, "gz_kb": os.path.getsize(target) // 1024}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--draws", type=int, default=1500)
    ap.add_argument("--feature-draws", type=int, default=60)
    ap.add_argument("--showcase", type=int, default=2)
    ap.add_argument("--no-packs", action="store_true")
    args = ap.parse_args()

    with open(os.path.join(GAME_DIR, "balance_summary.json"), encoding="UTF-8") as f:
        balance = json.load(f)
    data = game_data(balance)
    # the published costs are the balanced ones
    cost_of = {m["name"]: m["cost"] for m in data["modes"]}
    shared = os.path.join(ROOT, "shared")
    os.makedirs(shared, exist_ok=True)
    with open(os.path.join(shared, "game-data.json"), "w", encoding="UTF-8") as f:
        json.dump(data, f, indent=1)
    print("wrote shared/game-data.json")
    if args.no_packs:
        return
    out_dir = os.path.join(ROOT, "frontend", "demo-public", "demo")
    os.makedirs(out_dir, exist_ok=True)
    rng = random.Random("nexus49-demo-packs-v1")
    for m in GAME.modes:
        m.cost = cost_of[m.name]
        n = args.feature_draws if m.buy_level else args.draws  # feature spins are quick: full sample
        info = export_pack(m, n, args.showcase, out_dir, rng)
        print(f"[pack] {m.name:14s} {info}")


if __name__ == "__main__":
    main()
