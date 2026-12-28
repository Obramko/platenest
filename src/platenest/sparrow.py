"""One attempt of the Sparrow solver, as the WebAssembly module of ``rust/`` runs it.

Needs the ``optimize`` extra. The contract of the module is in ``rust/README.md``.
"""

from __future__ import annotations

import functools
import json
import tempfile
from collections.abc import Sequence
from pathlib import Path

from platenest.types import Placement

_HERE = Path(__file__).parent
# the wheel has the module next to this file, a checkout has it where it is built
_PLACES = (_HERE / "sparrow.wasm", _HERE.parents[1] / "rust" / "sparrow.wasm")


class SolverCrash(RuntimeError):
    """The module stopped without an answer. Every attempt has a memory of its own, so the next one is not affected."""


@functools.cache
def _module():
    from wasmtime import Engine, Module

    engine = Engine()
    return engine, Module.from_file(engine, str(next(p for p in _PLACES if p.exists())))


def strip(
    items: Sequence[tuple[Sequence[tuple[float, float]], int]],
    *,
    height: float,
    width: float | None,
    spacing: float,
    rotations: Sequence[float] | None,
    seconds: float,
    seed: int,
) -> tuple[Placement, ...]:
    """Lay ``(outline, count)`` pairs on a bed of ``width`` x ``height``; ``part`` of a placement is the pair's index.

    With a ``width`` the attempt ends at the first layout that fits, without one it looks for the narrowest strip until
    ``seconds`` are up. Empty when the attempt found nothing. ``ValueError`` when the solver refuses the request,
    ``SolverCrash`` when it panics.
    """
    from wasmtime import Linker, Store, Trap, WasiConfig, WasmtimeError

    engine, module = _module()
    request = {
        "items": [{"outline": [[float(x), float(y)] for x, y in outline], "count": int(n)} for outline, n in items],
        "height": height,
        "width": width,
        "spacing": spacing,
        "rotations": None if rotations is None else [float(a) for a in rotations],
        "seconds": seconds,
        "seed": seed,
    }
    with tempfile.TemporaryDirectory() as folder:
        source, target, log = Path(folder, "request.json"), Path(folder, "answer.json"), Path(folder, "log.txt")
        source.write_text(json.dumps(request), "utf-8")
        wasi = WasiConfig()
        wasi.stdin_file, wasi.stdout_file, wasi.stderr_file = str(source), str(target), str(log)
        crash = None
        with Store(engine) as store:  # closing it closes the files, which Windows needs before it deletes them
            store.set_wasi(wasi)
            linker = Linker(engine)
            linker.define_wasi()
            try:
                linker.instantiate(store, module).exports(store)["_start"](store)
            except (Trap, WasmtimeError) as error:
                crash = error
        if crash is not None:
            raise SolverCrash(log.read_text("utf-8", "replace").strip() or str(crash)) from crash
        answer = json.loads(target.read_text("utf-8"))
    if "error" in answer:
        raise ValueError(answer["error"])
    return tuple(Placement(p["item"], 0, p["x"], p["y"], p["angle"]) for p in answer["placements"])
