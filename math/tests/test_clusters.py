"""Cluster detection, wild rules and multiplier ownership."""

from n49.clusters import evaluate, find_clusters, winning_clusters
from n49.grid import Grid
from n49.paytable import pay

X = "L1"  # filler that never forms clusters in these hand-built boards


def board(rows: list) -> Grid:
    """Build a grid from row strings (easier to read): rows[r][c] tokens."""
    rows = [r.split() for r in rows]
    cols = [[rows[r][c] for r in range(len(rows))] for c in range(len(rows[0]))]
    return Grid.from_tokens(cols)


def filler(rows):
    # Distinct fillers in a checkerboard so they never connect.
    out = []
    for r, line in enumerate(rows):
        toks = []
        for c, tok in enumerate(line.split()):
            toks.append(tok if tok != "." else ("L2" if (r + c) % 2 else "L3"))
        out.append(" ".join(toks))
    return out


def test_horizontal_five_pays_and_diagonals_do_not_connect():
    g = board(filler([
        "H1 H1 H1 H1 H1 . .",
        ". . . . . H2 .",
        ". . . . H2 . .",
        ". . . H2 . . .",
        ". . H2 . . . .",
        ". H2 . . . . .",
        ". . . . . . .",
    ]))
    wins = winning_clusters(g)
    assert [(w.symbol, w.size) for w in wins] == [("H1", 5)]


def test_four_does_not_pay():
    g = board(filler([
        "H1 H1 H1 H1 . . .",
        ". . . . . . .", ". . . . . . .", ". . . . . . .",
        ". . . . . . .", ". . . . . . .", ". . . . . . .",
    ]))
    assert winning_clusters(g) == []


def test_wild_joins_two_groups_of_same_symbol_into_one_cluster():
    g = board(filler([
        "H3 H3 H3 W H3 H3 H3",
        ". . . . . . .", ". . . . . . .", ". . . . . . .",
        ". . . . . . .", ". . . . . . .", ". . . . . . .",
    ]))
    wins = winning_clusters(g)
    assert len(wins) == 1 and wins[0].size == 7 and wins[0].wilds == [(3, 0)]


def test_wild_shared_by_two_different_symbols_counts_once_in_each():
    g = board(filler([
        "H1 H1 W H2 H2 . .",
        ". . H1 H2 H2 . .",
        ". . H1 . . . .",
        ". . . . . . .", ". . . . . . .", ". . . . . . .", ". . . . . . .",
    ]))
    wins = {w.symbol: w for w in winning_clusters(g)}
    assert wins["H1"].size == 5 and (2, 0) in wins["H1"].cells
    assert wins["H2"].size == 5 and (2, 0) in wins["H2"].cells


def test_wilds_only_never_pay():
    g = board(filler([
        "W W W W W W .",
        ". . . . . . .", ". . . . . . .", ". . . . . . .",
        ". . . . . . .", ". . . . . . .", ". . . . . . .",
    ]))
    # Every cluster found starts from a paying symbol; the wild row only joins them.
    for cl in winning_clusters(g):
        assert any(g.get(*p).is_paying for p in cl.cells)


def test_multiplier_wild_is_applied_to_exactly_one_cluster():
    g = board(filler([
        "H1 H1 MW:3 L5 L5 . .",
        ". . H1 L5 L5 . .",
        ". . H1 . . . .",
        ". . . . . . .", ". . . . . . .", ". . . . . . .", ". . . . . . .",
    ]))
    clusters = winning_clusters(g)
    wins, step = evaluate(g, clusters, cascade_mult=1)
    by = {w["symbol"]: w for w in wins}
    # H1 (5) pays more than L5 (5): the x3 goes to H1 only.
    assert by["H1"]["clusterMult"] == 3 and by["H1"]["multWilds"] == [[2, 0]]
    assert by["L5"]["clusterMult"] == 1 and by["L5"]["multWilds"] == []
    assert step == pay("H1", 5) * 3 + pay("L5", 5)


def test_multiplier_values_inside_one_cluster_add_up():
    g = board(filler([
        "H2 MW:2 H2 MW:5 H2 . .",
        ". . . . . . .", ". . . . . . .", ". . . . . . .",
        ". . . . . . .", ". . . . . . .", ". . . . . . .",
    ]))
    wins, step = evaluate(g, winning_clusters(g), cascade_mult=2)
    assert wins[0]["clusterMult"] == 7 and wins[0]["cascadeMult"] == 2
    assert step == pay("H2", 5) * 7 * 2


def test_discharged_fixed_wild_neither_substitutes_nor_connects():
    g = board(filler([
        "H4 H4 SW:2 H4 H4 . .",
        ". . . . . . .", ". . . . . . .", ". . . . . . .",
        ". . . . . . .", ". . . . . . .", ". . . . . . .",
    ]))
    assert winning_clusters(g)[0].size == 5
    assert winning_clusters(g, inactive={(2, 0)}) == []


def test_discovery_order_is_deterministic():
    g = board(filler([
        "H1 H1 H1 H1 H1 . .",
        ". . . . . . .",
        "H5 H5 H5 H5 H5 . .",
        ". . . . . . .", ". . . . . . .", ". . . . . . .", ". . . . . . .",
    ]))
    a = [(c.symbol, c.cells) for c in find_clusters(g, 5)]
    b = [(c.symbol, c.cells) for c in find_clusters(g.copy(), 5)]
    assert a == b and a[0][0] == "H1"
