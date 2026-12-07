"""NEXUS 49 - PROTOCOL ZERO: pure game-logic engine.

This package has no dependency on the Stake Engine Math SDK so that every rule
can be unit-tested in isolation. The SDK adapter (../gamestate.py) wraps it to
produce the official publication files.

All monetary amounts are integers in "book units": 100 = 1x the base bet, which
is the unit of `payoutMultiplier` in the official math file format.
"""

__all__ = ["symbols", "paytable", "tables", "grid", "clusters", "config", "engine"]
