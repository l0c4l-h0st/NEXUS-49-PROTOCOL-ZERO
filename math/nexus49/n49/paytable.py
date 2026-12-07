"""Cluster pay table, in book units (100 = 1x base bet).

Every value is a multiple of 10 (0.1x) so that all wins, which are products of
these values with integer multipliers, satisfy the RGS rule that payout
multipliers are integer hundredths in increments of 10.
"""

from .symbols import PAYING

# Cluster-size tiers. The last tier ("15+") covers every cluster larger than 14.
TIERS = (5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15)
TIER_LABELS = ("5", "6", "7", "8", "9", "10", "11", "12", "13", "14", "15+")
MIN_CLUSTER = TIERS[0]

PAYTABLE = {
    "L1": (10, 10, 20, 20, 30, 40, 50, 70, 100, 150, 250),
    "L2": (10, 20, 20, 30, 40, 50, 70, 100, 150, 200, 300),
    "L3": (20, 20, 30, 40, 50, 70, 100, 150, 200, 300, 400),
    "L4": (20, 30, 40, 50, 70, 100, 150, 200, 300, 400, 500),
    "L5": (30, 40, 50, 70, 100, 150, 200, 300, 400, 500, 750),
    "H1": (40, 50, 70, 100, 150, 200, 300, 400, 600, 800, 1000),
    "H2": (50, 70, 100, 150, 200, 300, 400, 600, 800, 1000, 1500),
    "H3": (70, 100, 150, 200, 300, 400, 600, 800, 1000, 1500, 2000),
    "H4": (100, 150, 200, 300, 400, 600, 800, 1000, 1500, 2000, 3000),
    "H5": (150, 200, 300, 400, 600, 800, 1000, 1500, 2000, 3000, 5000),
}


def tier_index(size: int) -> int:
    if size < MIN_CLUSTER:
        raise ValueError(f"cluster of {size} does not pay")
    return min(size, TIERS[-1]) - MIN_CLUSTER


def pay(symbol: str, size: int) -> int:
    """Base pay of a cluster before any multiplier. 0 if below the minimum size."""
    if size < MIN_CLUSTER:
        return 0
    return PAYTABLE[symbol][tier_index(size)]


def validate() -> None:
    assert set(PAYTABLE) == set(PAYING)
    for sym, row in PAYTABLE.items():
        assert len(row) == len(TIERS), sym
        assert all(v > 0 and v % 10 == 0 for v in row), sym
        assert all(a <= b for a, b in zip(row, row[1:])), f"{sym} pays must not decrease with size"


def sdk_paytable(max_cells: int = 100) -> dict:
    """Paytable in the SDK format {(kind, symbol): payout_in_x}."""
    table = {}
    for sym, row in PAYTABLE.items():
        for size in range(MIN_CLUSTER, max_cells + 1):
            table[(size, sym)] = row[tier_index(size)] / 100
    return table


validate()
