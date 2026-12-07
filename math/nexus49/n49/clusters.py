"""Deterministic cluster detection and evaluation.

Rules (see documentation/03_SPECIFICATION_MATHEMATIQUE.md):
  * A cluster is a set of orthogonally connected cells holding the same paying
    symbol, where any wild may stand in for that symbol. Diagonals never connect.
  * A cluster pays when it holds at least MIN_CLUSTER cells and at least one
    paying (non-wild) symbol - guaranteed because every search starts from a
    paying symbol.
  * Two groups of the same symbol joined through a wild form ONE cluster: a cell
    is never counted twice inside one payment.
  * A wild may belong to clusters of different symbols at the same time; it is
    counted once in each of them.
  * The value of a multiplier wild (MW) is applied to exactly one cluster: the
    winning cluster containing it with the highest base pay, ties broken by the
    higher symbol rank. Other clusters containing it treat it as a plain wild.
  * A persistent or mobile wild (SW, DW) that already took part in a win during
    the current spin is "discharged": until the next spin it neither substitutes
    nor connects (passed in `inactive`). This keeps every cascade sequence finite.
"""

from collections import deque
from .grid import Grid
from .paytable import MIN_CLUSTER, pay
from .symbols import RANK, WILD_MULT

CLUSTER_MULT_CAP = 50


class Cluster:
    __slots__ = ("symbol", "cells", "wilds")

    def __init__(self, symbol: str, cells: list, wilds: list):
        self.symbol = symbol
        self.cells = cells  # sorted list of (c, r)
        self.wilds = wilds  # sorted list of wild positions inside the cluster

    @property
    def size(self) -> int:
        return len(self.cells)


def find_clusters(grid: Grid, min_size: int = 1, inactive=frozenset()) -> list:
    """All clusters (size >= min_size) in deterministic discovery order."""
    visited = set()  # paying cells already assigned to a cluster
    found = []
    for start in grid.positions():
        if start in visited:
            continue
        cell = grid.get(*start)
        if not cell.is_paying:
            continue
        symbol = cell.s
        members = {start}
        queue = deque([start])
        while queue:
            c, r = queue.popleft()
            for nb in grid.neighbours(c, r):
                if nb in members:
                    continue
                other = grid.get(*nb)
                if other.s == symbol or (other.is_wild and nb not in inactive):
                    members.add(nb)
                    queue.append(nb)
        for pos in members:
            if grid.get(*pos).s == symbol:
                visited.add(pos)
        if len(members) >= min_size:
            cells = sorted(members)
            wilds = [p for p in cells if grid.get(*p).is_wild]
            found.append(Cluster(symbol, cells, wilds))
    return found


def winning_clusters(grid: Grid, inactive=frozenset()) -> list:
    return find_clusters(grid, MIN_CLUSTER, inactive)


def evaluate(grid: Grid, clusters: list, cascade_mult: int = 1) -> tuple:
    """Return (wins, step_win). Each win is an event-ready dict."""
    base = [pay(cl.symbol, cl.size) for cl in clusters]
    mw_bonus = [0] * len(clusters)
    owners = {}
    for i, cl in enumerate(clusters):
        for pos in cl.wilds:
            if grid.get(*pos).s == WILD_MULT:
                owners.setdefault(pos, []).append(i)
    mw_owner = {}
    for pos in sorted(owners):
        best = max(owners[pos], key=lambda i: (base[i], RANK[clusters[i].symbol]))
        mw_owner[pos] = best
        mw_bonus[best] += grid.get(*pos).v

    wins = []
    step_win = 0
    for i, cl in enumerate(clusters):
        cluster_mult = min(max(1, mw_bonus[i]), CLUSTER_MULT_CAP)
        win = base[i] * cluster_mult * cascade_mult
        step_win += win
        wins.append(
            {
                "symbol": cl.symbol,
                "size": cl.size,
                "positions": [list(p) for p in cl.cells],
                "basePay": base[i],
                "clusterMult": cluster_mult,
                "multWilds": [list(p) for p, o in sorted(mw_owner.items()) if o == i],
                "cascadeMult": cascade_mult,
                "win": win,
            }
        )
    return wins, step_win
