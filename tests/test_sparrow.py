"""The WebAssembly module as `optimize` calls it."""

import subprocess
import sys

import pytest

from platenest.sparrow import strip

BOX = [(0, 0), (40, 0), (40, 40), (0, 40)]
GIVEN = dict(height=100, width=100, spacing=2, rotations=(0, 90), seconds=5, seed=1)


def test_copies_come_back_as_placements():
    placed = strip([(BOX, 4)], **GIVEN)
    assert [(p.part, p.plate) for p in placed] == [(0, 0)] * 4
    assert {p.angle for p in placed} <= {0, 90}


def test_nothing_fits():
    assert strip([(BOX, 7)], **GIVEN | {"seconds": 0.2}) == ()


def test_no_width_and_any_angle():
    assert len(strip([(BOX, 2)], **GIVEN | {"width": None, "rotations": None, "seconds": 0.5})) == 2


def test_a_refused_request_is_a_value_error_with_the_reason():
    with pytest.raises(ValueError, match="spacing"):
        strip([(BOX, 1)], **GIVEN | {"spacing": -1})


def test_the_package_does_not_load_the_runtime():
    code = "import sys, platenest; assert 'wasmtime' not in sys.modules and 'shapely' not in sys.modules"
    subprocess.run([sys.executable, "-c", code], check=True)
