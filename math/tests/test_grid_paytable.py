from n49 import paytable
from n49.grid import Grid
from n49.symbols import Cell, parse_token


def test_paytable_values_are_valid_rgs_amounts():
    paytable.validate()
    for row in paytable.PAYTABLE.values():
        assert all(v % 10 == 0 for v in row)
    assert paytable.pay("H5", 40) == paytable.PAYTABLE["H5"][-1]  # 15+ category
    assert paytable.pay("H5", 4) == 0


def test_tumble_gravity_keeps_fixed_cells_in_place():
    # one column, top -> bottom: A, SW, B, C(removed), D
    g = Grid.from_tokens([["H1", "SW:2", "H2", "H3", "H4"]])
    fresh = iter([Cell("L1")])
    new = g.tumble({(0, 3)}, lambda: next(fresh))
    assert new == [["L1"]]
    assert [c.token() for c in g.cells[0]] == ["L1", "SW:2", "H1", "H2", "H4"]


def test_tumble_never_removes_fixed_cells():
    g = Grid.from_tokens([["DW", "H2", "H3"]])
    fresh = iter([Cell("L5")])
    g.tumble({(0, 0), (0, 1)}, lambda: next(fresh))
    assert [c.token() for c in g.cells[0]] == ["DW", "L5", "H3"]


def test_token_round_trip():
    for tok in ["H1", "MW:5", "MC:100", "SW:3", "SC", "DW"]:
        assert parse_token(tok).token() == tok
