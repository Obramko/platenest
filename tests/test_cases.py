"""The cases every implementation shares (``cases/README.md``), run on this one."""

from dataclasses import asdict

import pytest
from check import load, problems, request

from platenest import Options, Part, Zone, pack


def answer(given: dict) -> dict:
    try:
        r = pack([Part(**p) for p in given["parts"]], Zone(**given["zone"]), Options(**given["options"]))
    except ValueError as error:
        return {"error": str(error)}
    # not part of the shared answer: this library also counts the copies of its fill parts
    fills = [i for i, p in enumerate(given["parts"]) if p["fill"] and i not in {x.part for x in r.rejected}]
    assert r.fill_counts == {i: sum(p.part == i for p in r.placements) for i in fills}
    return {
        "plate_count": r.plate_count,
        "placements": [asdict(p) for p in r.placements],
        "rejected": [asdict(x) for x in r.rejected],
        "fill_limited": sorted(r.fill_limited),
    }


@pytest.mark.parametrize("case", load(), ids=lambda case: case["id"])
def test_case(case):
    assert problems(case, answer(request(case))) == []
