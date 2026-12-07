"""Round engine: produces the complete, predetermined event list of one round.

Multiplier order (applied exactly once each, all integer arithmetic):
  1. cluster multiplier  = sum of MW values owned by the cluster (min 1, cap 50)
  2. cascade multiplier  = per-step value of the active level
                           (BREACH ladder, OVERCLOCK / PROTOCOL ZERO persistent value)
  3. spin multipliers    = sum of Multiplier Core values on the final board (min 1)
                           x global multiplier (POWER SURGE, COLLAPSE phases/crates)
  4. round cap           = total round win is capped at `wincap` (book units)
"""

from .clusters import evaluate, winning_clusters
from .grid import Grid
from .symbols import (
    CRATE,
    ENERGY_CORE,
    LOW,
    MULT_CORE,
    PAYING,
    SCATTER,
    WILD_CLASSIC,
    WILD_EXPAND,
    WILD_MOBILE,
    WILD_MULT,
    WILD_STICKY,
    Cell,
)
from .tables import WeightTable, sample_without_replacement

MAX_CASCADES = 100  # documented rule: a spin ends after 100 cascade steps
MC_SUM_CAP = 1000
GLOBAL_CAP = 50


class WinCap(Exception):
    """Raised internally when the round reaches the maximum win."""


class SpinContext:
    """Per-spin view of the multiplier rules of the active level."""

    def __init__(self, kind: str, ladder=(1,), persistent=None, global_mult: int = 1):
        self.kind = kind  # "none" | "ladder" | "persistent"
        self.ladder = ladder
        self.persistent = persistent  # BonusState for persistent multipliers
        self.global_mult = global_mult

    def cascade_mult(self, step: int) -> int:
        if self.kind == "ladder":
            return self.ladder[min(step, len(self.ladder) - 1)]
        if self.kind == "persistent":
            return self.persistent.persistent_mult
        return 1


class BonusState:
    def __init__(self, level, purchased: bool, bias: bool):
        self.level = level
        self.purchased = purchased
        self.bias = bias
        self.spins_total = level.spins
        self.spin = 0
        self.spins_in_level = 0
        self.persistent_mult = 1
        self.global_add = 0
        self.phase = 0
        self.energy = 0
        self.fixed = {}  # (c, r) -> Cell for sticky / mobile wilds
        self.win = 0


class RoundResult:
    __slots__ = ("events", "payout", "base_win", "free_win", "trigger", "levels", "capped", "stats")

    def __init__(self):
        self.events = []
        self.payout = 0
        self.base_win = 0
        self.free_win = 0
        self.trigger = None
        self.levels = []
        self.capped = False
        self.stats = {}


class Engine:
    def __init__(self, rng, game, wincap: int):
        self.rng = rng
        self.game = game
        self.wincap = wincap

    # ----------------------------------------------------------------- helpers
    def emit(self, type_: str, **fields) -> dict:
        ev = {"index": len(self.res.events), "type": type_}
        ev.update(fields)
        self.res.events.append(ev)
        return ev

    def make(self, sym: str, values) -> Cell:
        if sym == WILD_MULT:
            return Cell(sym, values["mw"].draw(self.rng))
        if sym == MULT_CORE:
            return Cell(sym, values["mc"].draw(self.rng))
        if sym == WILD_STICKY:
            return Cell(sym, values["sticky_turns"])
        return Cell(sym)

    def drawer(self, table: WeightTable, values, bonus: BonusState = None):
        def draw() -> Cell:
            sym = table.draw(self.rng)
            if sym == WILD_STICKY and bonus is not None:
                n_sticky = sum(1 for c in bonus.fixed.values() if c.s == WILD_STICKY)
                if n_sticky + self._pending_sticky >= bonus.level.max_sticky:
                    sym = WILD_CLASSIC
                else:
                    self._pending_sticky += 1
            return self.make(sym, values)

        return draw

    def check_cap(self, provisional: int) -> None:
        if provisional >= self.wincap:
            raise WinCap()

    # ----------------------------------------------------------------- round
    def play(self, mode, force: dict = None) -> RoundResult:
        force = force or {}
        self.res = RoundResult()
        self.total = 0
        self._pending_sticky = 0
        profile = self.game.profiles[mode.profile]
        self.profile = profile
        self.in_bonus = False
        try:
            if mode.buy_level:
                self.run_bonus(profile, mode.buy_level, purchased=True, bias=force.get("bias", False))
            else:
                self.run_base(profile, mode, force)
        except WinCap:
            self.res.capped = True
            if not self.in_bonus:
                self.res.base_win = self.wincap
            self.total = self.wincap
            self.emit("wincap", amount=self.wincap)
        self.res.payout = min(self.total, self.wincap)
        if mode.buy_level:
            self.res.base_win = 0
        self.res.free_win = self.res.payout - self.res.base_win
        self.emit("finalWin", amount=self.res.payout)
        return self.res

    # ----------------------------------------------------------------- base game
    def run_base(self, profile, mode, force) -> None:
        scatter_table = mode.scatter_table or profile.scatter_table
        k = force["scatters"] if "scatters" in force else scatter_table.draw(self.rng)
        values = profile.values
        g = Grid(profile.cols, profile.rows)
        positions = list(g.positions())
        sc_pos = set(sample_without_replacement(self.rng, positions, k))
        draw = self.drawer(profile.fill, values)
        for p in positions:
            g.set(*p, Cell(SCATTER) if p in sc_pos else draw())
        self.emit("reveal", gameType="basegame", level="base", cols=g.cols, rows=g.rows, board=g.tokens())
        self.landing(g, [p for p in positions if p not in sc_pos], profile, None)
        self.system_event(g, profile)

        meter = {"value": 0, "surge": 1, "fired": set()}

        def on_energy(gained: int):
            before = meter["value"]
            meter["value"] += gained
            for threshold, feature in sorted(profile.energy_thresholds.items()):
                if before < threshold <= meter["value"] and threshold not in meter["fired"]:
                    meter["fired"].add(threshold)
                    self.energy_feature(g, profile, feature, meter)

        ctx = SpinContext("none")
        spin_base = self.cascade(g, ctx, profile.refill, values, None, on_energy, base_total=0)
        spin_win = self.finish_spin(g, spin_base, meter["surge"], ctx_total=0)
        self.total = spin_win
        self.res.base_win = min(spin_win, self.wincap)
        self.check_cap(self.total)

        if k >= 3:
            level_key = self.game.trigger_levels[min(k, max(self.game.trigger_levels))]
            self.res.trigger = level_key
            self.emit(
                "scatterTrigger",
                count=k,
                positions=[list(p) for p in sorted(sc_pos)],
                level=level_key,
            )
            self.run_bonus(profile, level_key, purchased=False, bias=force.get("bias", False))

    def system_event(self, g: Grid, profile) -> None:
        name = profile.system_events.draw(self.rng)
        if name == "NONE":
            return
        if name == "DATA_CORRUPTION":
            cells, symbol = self.zone_transform(g, profile.corruption_symbols, 3)
            if cells:
                self.emit("systemEvent", name=name, cells=cells, symbol=symbol)
        elif name == "SIGNAL_OVERRIDE":
            n = profile.override_count.draw(self.rng)
            free = [p for p in g.positions() if g.get(*p).is_paying]
            picks = sorted(sample_without_replacement(self.rng, free, n))
            changes = []
            for p in picks:
                cell = self.make(MULT_CORE, profile.values)
                g.set(*p, cell)
                changes.append({"pos": list(p), "to": cell.token()})
            if changes:
                self.emit("systemEvent", name=name, changes=changes)

    def zone_transform(self, g: Grid, symbol_table: WeightTable, size: int):
        c0 = self.rng.randrange(g.cols - size + 1)
        r0 = self.rng.randrange(g.rows - size + 1)
        symbol = symbol_table.draw(self.rng)
        cells = []
        for c in range(c0, c0 + size):
            for r in range(r0, r0 + size):
                cell = g.get(c, r)
                if cell.is_paying:
                    g.set(c, r, Cell(symbol))
                    cells.append([c, r])
        return cells, symbol

    def energy_feature(self, g: Grid, profile, feature: str, meter: dict) -> None:
        if feature == "SYSTEM_GLITCH":
            lows = [p for p in g.positions() if g.get(*p).s in LOW]
            picks = sorted(sample_without_replacement(self.rng, lows, profile.glitch_count))
            for p in picks:
                g.set(*p, Cell(WILD_CLASSIC))
            self.emit("energyFeature", name=feature, meter=meter["value"],
                      changes=[{"pos": list(p), "to": WILD_CLASSIC} for p in picks])
        elif feature == "DRONE_INTERVENTION":
            cands = [p for p in g.positions() if g.get(*p).is_paying]
            picks = sorted(sample_without_replacement(self.rng, cands, profile.drone_count))
            changes = []
            for p in picks:
                cell = self.make(WILD_MULT, profile.values)
                g.set(*p, cell)
                changes.append({"pos": list(p), "to": cell.token()})
            self.emit("energyFeature", name=feature, meter=meter["value"], changes=changes)
        elif feature == "POWER_SURGE":
            meter["surge"] = profile.surge_mult
            self.emit("energyFeature", name=feature, meter=meter["value"], globalMult=profile.surge_mult)

    # ----------------------------------------------------------------- cascades
    def cascade(self, g, ctx, refill, values, bonus, on_energy, base_total) -> int:
        """Evaluate, remove and refill until no cluster pays. Returns the spin base win."""
        spin_base = 0
        step = 0
        spent = set()  # discharged fixed wilds (see clusters.py)
        draw = self.drawer(refill, values, bonus)
        while step < MAX_CASCADES:
            clusters = winning_clusters(g, spent)
            if not clusters:
                break
            mult = ctx.cascade_mult(step)
            wins, step_win = evaluate(g, clusters, mult)
            spin_base += step_win
            win_cells = set()
            for cl in clusters:
                win_cells.update(cl.cells)
            cores = sorted(
                p for p in g.find(lambda cell: cell.s == ENERGY_CORE)
                if any(nb in win_cells for nb in g.neighbours(*p))
            )
            self.emit(
                "winInfo",
                step=step,
                cascadeMult=mult,
                wins=wins,
                stepWin=step_win,
                spinWin=spin_base,
                totalWin=base_total + spin_base * ctx.global_mult,
            )
            self.check_cap(base_total + spin_base * ctx.global_mult)
            removed = {p for p in win_cells if not g.get(*p).is_fixed} | set(cores)
            discharged = sorted(p for p in win_cells if g.get(*p).is_fixed and p not in spent)
            spent.update(discharged)
            if discharged:
                self.emit("wildDischarge", positions=[list(p) for p in discharged])
            self._pending_sticky = 0
            new_tokens = g.tumble(removed, draw)
            if bonus is not None:
                self.register_fixed(g, bonus)
            self.emit("tumble", removed=[list(p) for p in sorted(removed)], newSymbols=new_tokens)
            new_positions = []
            for c, col_new in enumerate(new_tokens):
                slots = [r for r in range(g.rows) if not g.get(c, r).is_fixed]
                new_positions.extend((c, r) for r in slots[: len(col_new)])
            if cores:
                self.emit("energy", collected=[list(p) for p in cores], gained=len(cores))
                on_energy(len(cores))
            self.landing(g, new_positions, None, bonus, values)
            step += 1
        if step >= MAX_CASCADES:
            self.res.stats["cascade_limit"] = self.res.stats.get("cascade_limit", 0) + 1
        return spin_base

    def finish_spin(self, g, spin_base: int, global_mult: int, ctx_total: int) -> int:
        cores = [(p, g.get(*p).v) for p in g.find(lambda cell: cell.s == MULT_CORE)]
        mc_sum = min(sum(v for _, v in cores), MC_SUM_CAP)
        mc_mult = max(1, mc_sum) if spin_base > 0 else 1
        spin_win = spin_base * mc_mult * global_mult
        if spin_base > 0:
            self.emit(
                "spinWin",
                baseWin=spin_base,
                multCores=[{"pos": list(p), "value": v} for p, v in cores],
                coreMult=mc_mult,
                globalMult=global_mult,
                spinWin=spin_win,
                totalWin=ctx_total + spin_win,
            )
        return spin_win

    def register_fixed(self, g: Grid, bonus: BonusState) -> None:
        for p in g.positions():
            cell = g.get(*p)
            if cell.s == WILD_STICKY and p not in bonus.fixed:
                bonus.fixed[p] = cell

    # ----------------------------------------------------------------- landing effects
    def landing(self, g: Grid, positions: list, profile, bonus: BonusState, values=None) -> None:
        """Effects of symbols that just appeared: crates open, expanding wilds expand."""
        crates = [p for p in positions if g.get(*p).s == CRATE]
        if crates:
            if bonus is not None and bonus.level.crates is not None:
                for p in sorted(crates):
                    self.encrypted_crate(g, p, bonus)
            else:
                table = self.profile.mystery
                symbol = table.draw(self.rng)
                for p in crates:
                    g.set(*p, Cell(symbol))
                self.emit("crateReveal", positions=[list(p) for p in sorted(crates)], symbol=symbol)
        for p in sorted(positions):
            if g.get(*p).s == WILD_EXPAND:
                cells = []
                for nb in g.neighbours(*p):
                    cell = g.get(*nb)
                    if cell.is_paying or cell.s == WILD_CLASSIC:
                        g.set(*nb, Cell(WILD_CLASSIC))
                        cells.append(list(nb))
                self.emit("wildExpand", origin=list(p), cells=cells)

    def encrypted_crate(self, g: Grid, pos, bonus: BonusState) -> None:
        lvl = bonus.level
        prize_type = lvl.crates["types"].draw(self.rng)
        prize = {"type": prize_type}
        changes = []
        if prize_type == "mult":
            table = lvl.crates["bias_mult"] if bonus.bias and "bias_mult" in lvl.crates else lvl.crates["mult"]
            value = table.draw(self.rng)
            prize["value"] = value
            if lvl.cascade == "persistent":
                bonus.persistent_mult = min(bonus.persistent_mult + value, lvl.persistent_cap)
                prize["target"] = "persistent"
            else:
                bonus.global_add += value
                prize["target"] = "global"
        elif prize_type == "spins":
            value = lvl.crates["spins"].draw(self.rng)
            before = bonus.spins_total
            bonus.spins_total = min(bonus.spins_total + value, lvl.max_spins)
            prize["value"] = bonus.spins_total - before  # what is really added (max spins rule)
        elif prize_type == "wilds":
            n = lvl.crates["wilds"].draw(self.rng)
            cands = [p for p in g.positions() if g.get(*p).is_paying]
            for p in sorted(sample_without_replacement(self.rng, cands, n)):
                g.set(*p, Cell(WILD_CLASSIC))
                changes.append({"pos": list(p), "to": WILD_CLASSIC})
            prize["value"] = len(changes)
        elif prize_type == "transform":
            src = lvl.crates["transform_from"].draw(self.rng)
            dst = lvl.crates["transform_to"].draw(self.rng)
            for p in g.positions():
                if g.get(*p).s == src:
                    g.set(*p, Cell(dst))
                    changes.append({"pos": list(p), "to": dst})
            prize.update({"from": src, "to": dst})
        g.set(*pos, Cell(WILD_CLASSIC))
        changes.insert(0, {"pos": list(pos), "to": WILD_CLASSIC})
        self.emit("crateOpen", position=list(pos), choices=lvl.crates["choices"], prize=prize, changes=changes)

    # ----------------------------------------------------------------- bonus
    def run_bonus(self, profile, level_key: str, purchased: bool, bias: bool) -> None:
        lvl = profile.levels[level_key]
        self.in_bonus = True
        st = BonusState(lvl, purchased, bias)
        self.res.levels.append(level_key)
        self.emit("bonusEnter", level=level_key, cols=lvl.cols, rows=lvl.rows, spins=lvl.spins, purchased=purchased)
        self.enter_level(st, lvl)
        bonus_start_total = self.total
        while st.spin < st.spins_total:
            self.free_spin(profile, st)
        st.win = self.total - bonus_start_total
        self.emit("bonusEnd", level=st.level.key, levels=list(self.res.levels), bonusWin=st.win, totalWin=self.total)

    def enter_level(self, st: BonusState, lvl) -> None:
        st.level = lvl
        st.spins_in_level = 0
        st.phase = 0
        if lvl.phases:
            self.update_phase(st)

    def update_phase(self, st: BonusState) -> None:
        lvl = st.level
        phase = 0
        for i, (start, _name, _mult) in enumerate(lvl.phases):
            if st.spins_in_level + 1 >= start:
                phase = i
        if phase != st.phase or st.spins_in_level == 0:
            st.phase = phase
            _start, name, mult = lvl.phases[phase]
            self.emit("phaseChange", phase=phase + 1, name=name, globalMult=self.global_mult(st))

    def global_mult(self, st: BonusState) -> int:
        base = st.level.phases[st.phase][2] if st.level.phases else 1
        return min(base + st.global_add, GLOBAL_CAP)

    def free_spin(self, profile, st: BonusState) -> None:
        lvl = st.level
        values = lvl.bias_values if (st.bias and lvl.bias_values) else lvl.values
        st.spin += 1
        if lvl.phases and st.spins_in_level > 0:
            self.update_phase(st)
        self.emit("freeSpin", spin=st.spin, total=st.spins_total, level=lvl.key)
        g = Grid(lvl.cols, lvl.rows)
        self.move_mobile_wilds(g, st)
        for p, cell in st.fixed.items():
            g.set(*p, cell)
        free = [p for p in g.positions() if p not in st.fixed]
        scatter_table = lvl.bias_scatter if (st.bias and lvl.bias_scatter) else lvl.scatter_table
        k = scatter_table.draw(self.rng)
        sc_pos = set(sample_without_replacement(self.rng, free, k))
        self._pending_sticky = 0
        biased = st.bias and lvl.bias_fill is not None
        draw = self.drawer(lvl.bias_fill if biased else lvl.fill, values, st)
        for p in free:
            g.set(*p, Cell(SCATTER) if p in sc_pos else draw())
        self.register_fixed(g, st)
        self.emit("reveal", gameType="freegame", level=lvl.key, cols=g.cols, rows=g.rows, board=g.tokens())
        self.landing(g, [p for p in free if p not in sc_pos], None, st, values)
        if lvl.rewrite is not None:
            self.reality_rewrite(g, st, values)

        def on_energy(gained: int):
            before = st.energy
            st.energy += gained
            every = lvl.energy_every
            crossings = st.energy // every - before // every
            for _ in range(crossings):
                self.energy_reward(st)

        if lvl.cascade == "ladder":
            ctx = SpinContext("ladder", ladder=lvl.ladder, global_mult=self.global_mult(st))
        elif lvl.cascade == "persistent":
            ctx = SpinContext("persistent", persistent=st, global_mult=self.global_mult(st))
        else:
            ctx = SpinContext("none", global_mult=self.global_mult(st))
        refill = lvl.bias_refill if biased else lvl.refill
        spin_base = self.cascade(g, ctx, refill, values, st, on_energy, base_total=self.total)
        spin_win = self.finish_spin(g, spin_base, self.global_mult(st), ctx_total=self.total)
        self.total += spin_win
        self.check_cap(self.total)
        st.spins_in_level += 1
        if lvl.cascade == "persistent" and spin_base > 0 and st.persistent_mult < lvl.persistent_cap:
            st.persistent_mult = min(st.persistent_mult + lvl.persistent_step, lvl.persistent_cap)
            self.emit("multiplierUp", target="persistent", value=st.persistent_mult)

        # retrigger / level-up, evaluated on this spin's reveal only
        if k >= 2:
            nxt = lvl.next_level
            if lvl.level_up_on is not None and k >= lvl.level_up_on and nxt is not None:
                new_lvl = profile.levels[nxt]
                added = new_lvl.level_up_spins
                st.spins_total = min(st.spins_total + added, new_lvl.max_spins)
                self.res.levels.append(nxt)
                self.emit(
                    "levelUp", **{"from": lvl.key}, to=nxt, cols=new_lvl.cols, rows=new_lvl.rows,
                    addedSpins=added, total=st.spins_total,
                )
                self.enter_level(st, new_lvl)
            else:
                added = lvl.retrigger.get(min(k, max(lvl.retrigger)), 0)
                if added:
                    before = st.spins_total
                    st.spins_total = min(st.spins_total + added, lvl.max_spins)
                    if st.spins_total > before:
                        self.emit("retrigger", count=k, addedSpins=st.spins_total - before, total=st.spins_total)
        self.expire_sticky(st)

    def move_mobile_wilds(self, g: Grid, st: BonusState) -> None:
        lvl = st.level
        mobiles = sorted(p for p, c in st.fixed.items() if c.s == WILD_MOBILE)
        for p in mobiles:
            del st.fixed[p]
        while len(mobiles) < lvl.mobile_wilds:
            mobiles.append(None)
        if not mobiles:
            return
        occupied = set(st.fixed)
        cands = [p for p in g.positions() if p not in occupied]
        targets = sample_without_replacement(self.rng, cands, len(mobiles))
        moves = []
        for src, dst in zip(mobiles, targets):
            st.fixed[dst] = Cell(WILD_MOBILE)
            moves.append({"from": list(src) if src else None, "to": list(dst)})
        self.emit("wildMove", moves=moves)

    def expire_sticky(self, st: BonusState) -> None:
        sticky = sorted(p for p, c in st.fixed.items() if c.s == WILD_STICKY)
        if not sticky:
            return
        expired, remaining = [], []
        for p in sticky:
            cell = st.fixed[p]
            cell.v -= 1
            if cell.v <= 0:
                del st.fixed[p]
                expired.append(list(p))
            else:
                remaining.append({"pos": list(p), "turns": cell.v})
        self.emit("stickyUpdate", remaining=remaining, expired=expired)

    def energy_reward(self, st: BonusState) -> None:
        lvl = st.level
        reward, amount = lvl.energy_reward
        if reward == "spins":
            before = st.spins_total
            st.spins_total = min(st.spins_total + amount, lvl.max_spins)
            amount = st.spins_total - before
        elif reward == "persistent":
            st.persistent_mult = min(st.persistent_mult + amount, lvl.persistent_cap)
        elif reward == "global":
            st.global_add += amount
        self.emit("energyReward", reward=reward, amount=amount, meter=st.energy, total=st.spins_total,
                  persistentMult=st.persistent_mult, globalMult=self.global_mult(st))

    def reality_rewrite(self, g: Grid, st: BonusState, values) -> None:
        lvl = st.level
        seq = lvl.rewrite["sequences"].draw(self.rng)
        if seq == "NONE":
            return
        if seq == "LOCKDOWN":
            w = lvl.rewrite["lock_size"].draw(self.rng)
            c0 = self.rng.randrange(g.cols - w + 1)
            r0 = self.rng.randrange(g.rows - w + 1)
            cells = []
            for c in range(c0, c0 + w):
                for r in range(r0, r0 + w):
                    cell = g.get(c, r)
                    if cell.is_paying or cell.s == WILD_CLASSIC:
                        locked = Cell(WILD_STICKY, 1)
                        g.set(c, r, locked)
                        st.fixed[(c, r)] = locked
                        cells.append([c, r])
            self.emit("rewrite", sequence=seq, cells=cells)
        elif seq == "ROW_SHIFT":
            r = self.rng.randrange(g.rows)
            slots = [c for c in range(g.cols) if not g.get(c, r).is_fixed]
            shift = 1 + self.rng.randrange(max(1, len(slots) - 1))
            row = [g.get(c, r) for c in slots]
            row = row[-shift:] + row[:-shift]
            for c, cell in zip(slots, row):
                g.set(c, r, cell)
            self.emit("rewrite", sequence=seq, row=r, shift=shift, cells=[[c, r] for c in slots],
                      tokens=[cell.token() for cell in row])
        elif seq == "ZONE_TRANSFORM":
            cells, symbol = self.zone_transform(g, lvl.rewrite["symbols"], lvl.rewrite["zone"])
            self.emit("rewrite", sequence=seq, cells=cells, symbol=symbol)
        elif seq == "ZERO_SURGE":
            add = lvl.rewrite["surge"]
            st.persistent_mult = min(st.persistent_mult + add, lvl.persistent_cap)
            self.emit("rewrite", sequence=seq, persistentMult=st.persistent_mult)
