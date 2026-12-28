from shapes import box, frame, min_gap, ring, u_shape

from platenest import Options, Part, Zone, pack

OPT = Options(resolution=0.5, centre=False)


def test_is_deterministic():
    parts = [
        Part(*frame(130, 110, 6, 6)),
        Part(*u_shape(100, 80, 8, 6), quantity=2),
        Part(*box(15, 15, 6), quantity=12),
    ]
    assert pack(parts, Zone(256, 256), OPT) == pack(parts, Zone(256, 256), OPT)


def test_real_gap_is_never_below_the_request():
    parts = [Part(*ring(110, 80, 6)), Part(*u_shape(100, 80, 8, 6)), Part(*box(20, 12, 6), quantity=10)]
    r = pack(parts, Zone(256, 256), Options(spacing=2.0, resolution=0.5, centre=False))
    assert r.rejected == () and min_gap(r, parts) >= 2.0
