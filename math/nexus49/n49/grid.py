"""Variable-size board with gravity that respects fixed cells.

Coordinates are (col, row): col 0 is the leftmost column, row 0 the top row.
Events serialise the board as a list of columns, each listed top to bottom,
which is the same layout as the Math SDK's board[reel][row].
"""

from typing import Callable, Iterable
from .symbols import Cell


class Grid:
    __slots__ = ("cols", "rows", "cells")

    def __init__(self, cols: int, rows: int):
        self.cols = cols
        self.rows = rows
        self.cells = [[None] * rows for _ in range(cols)]

    # -- access -----------------------------------------------------------------
    def get(self, c: int, r: int) -> Cell:
        return self.cells[c][r]

    def set(self, c: int, r: int, cell: Cell) -> None:
        self.cells[c][r] = cell

    def positions(self) -> Iterable[tuple]:
        """Deterministic scan order: column by column, top to bottom."""
        for c in range(self.cols):
            for r in range(self.rows):
                yield (c, r)

    def neighbours(self, c: int, r: int) -> list:
        """Orthogonal neighbours in fixed order: up, right, down, left."""
        out = []
        if r > 0:
            out.append((c, r - 1))
        if c < self.cols - 1:
            out.append((c + 1, r))
        if r < self.rows - 1:
            out.append((c, r + 1))
        if c > 0:
            out.append((c - 1, r))
        return out

    def find(self, predicate: Callable[[Cell], bool]) -> list:
        return [(c, r) for (c, r) in self.positions() if predicate(self.cells[c][r])]

    def count(self, symbol: str) -> int:
        return sum(1 for col in self.cells for cell in col if cell.s == symbol)

    def tokens(self) -> list:
        return [[cell.token() for cell in col] for col in self.cells]

    def copy(self) -> "Grid":
        g = Grid(self.cols, self.rows)
        g.cells = [[cell.copy() for cell in col] for col in self.cells]
        return g

    @classmethod
    def from_tokens(cls, columns: list) -> "Grid":
        from .symbols import parse_token

        g = cls(len(columns), len(columns[0]))
        for c, col in enumerate(columns):
            assert len(col) == g.rows, "all columns must have the same height"
            for r, tok in enumerate(col):
                g.cells[c][r] = parse_token(tok)
        return g

    # -- tumble -----------------------------------------------------------------
    def tumble(self, removed: set, draw: Callable[[], Cell]) -> list:
        """Remove `removed` cells, apply gravity and refill from the top.

        Fixed cells (sticky / mobile wilds) never move and are never removed.
        In each column the surviving movable cells keep their top-to-bottom order
        and are packed into the lowest movable slots; new cells fill the
        remaining movable slots at the top. Returns, per column, the list of new
        tokens from top to bottom (the frontend rebuilds the same board from it).
        """
        new_tokens = []
        for c in range(self.cols):
            col = self.cells[c]
            slots = [r for r in range(self.rows) if not col[r].is_fixed]
            survivors = [col[r] for r in slots if (c, r) not in removed]
            n_new = len(slots) - len(survivors)
            fresh = [draw() for _ in range(n_new)]
            stack = fresh + survivors
            for r, cell in zip(slots, stack):
                col[r] = cell
            new_tokens.append([cell.token() for cell in fresh])
        return new_tokens
