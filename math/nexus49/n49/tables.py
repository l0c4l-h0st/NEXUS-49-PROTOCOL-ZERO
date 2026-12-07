"""Integer weight tables and deterministic weighted draws.

`rng` is any object exposing `random()` and `randrange()` - in production the
Python `random` module, which the Math SDK seeds with the simulation number so
that every book is reproducible.
"""

from bisect import bisect_right


class WeightTable:
    __slots__ = ("keys", "weights", "cum", "total")

    def __init__(self, weights: dict):
        items = [(k, int(w)) for k, w in weights.items() if int(w) > 0]
        if not items:
            raise ValueError("empty weight table")
        self.keys = [k for k, _ in items]
        self.weights = [w for _, w in items]
        self.cum = []
        acc = 0
        for w in self.weights:
            acc += w
            self.cum.append(acc)
        self.total = acc

    def draw(self, rng):
        return self.keys[bisect_right(self.cum, rng.randrange(self.total))]

    def prob(self, key) -> float:
        try:
            return self.weights[self.keys.index(key)] / self.total
        except ValueError:
            return 0.0

    def as_dict(self) -> dict:
        return dict(zip(self.keys, self.weights))


def sample_without_replacement(rng, population: list, k: int) -> list:
    """Deterministic partial Fisher-Yates; returns k distinct items in draw order."""
    pool = list(population)
    k = min(k, len(pool))
    for i in range(k):
        j = i + rng.randrange(len(pool) - i)
        pool[i], pool[j] = pool[j], pool[i]
    return pool[:k]
