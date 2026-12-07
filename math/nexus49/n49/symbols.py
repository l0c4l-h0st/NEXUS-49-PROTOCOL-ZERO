"""Symbol catalogue and board token encoding."""

LOW = ("L1", "L2", "L3", "L4", "L5")
HIGH = ("H1", "H2", "H3", "H4", "H5")
PAYING = LOW + HIGH

# Rank used for deterministic tie-breaks: higher rank = more valuable symbol.
RANK = {sym: i + 1 for i, sym in enumerate(PAYING)}

WILD_CLASSIC = "W"
WILD_MULT = "MW"
WILD_EXPAND = "EW"
WILD_STICKY = "SW"
WILD_MOBILE = "DW"
WILDS = frozenset({WILD_CLASSIC, WILD_MULT, WILD_EXPAND, WILD_STICKY, WILD_MOBILE})

SCATTER = "SC"
ENERGY_CORE = "EC"
MULT_CORE = "MC"
CRATE = "CR"
SPECIALS = frozenset({SCATTER, ENERGY_CORE, MULT_CORE, CRATE})

# Cells that keep their position through tumbles and are never removed by a win.
FIXED = frozenset({WILD_STICKY, WILD_MOBILE})

# Symbols that carry an integer value in the token ("MW:3" = x3, "SW:2" = 2 turns left).
VALUED = frozenset({WILD_MULT, MULT_CORE, WILD_STICKY})

ALL_SYMBOLS = PAYING + tuple(sorted(WILDS)) + tuple(sorted(SPECIALS))


class Cell:
    """One board cell. `v` is the multiplier (MW, MC) or remaining turns (SW)."""

    __slots__ = ("s", "v")

    def __init__(self, s: str, v: int = 0):
        self.s = s
        self.v = v

    @property
    def is_wild(self) -> bool:
        return self.s in WILDS

    @property
    def is_fixed(self) -> bool:
        return self.s in FIXED

    @property
    def is_paying(self) -> bool:
        return self.s in RANK

    def token(self) -> str:
        return f"{self.s}:{self.v}" if self.s in VALUED else self.s

    def copy(self) -> "Cell":
        return Cell(self.s, self.v)

    def __repr__(self) -> str:  # pragma: no cover - debug helper
        return self.token()

    def __eq__(self, other) -> bool:
        return isinstance(other, Cell) and self.s == other.s and self.v == other.v


def parse_token(token: str) -> Cell:
    if ":" in token:
        s, v = token.split(":", 1)
        return Cell(s, int(v))
    return Cell(token)
