"""Run against an installed wheel with the ``optimize`` extra, outside the checkout: the module is there and works."""

from platenest.sparrow import strip

square = [(0, 0), (40, 0), (40, 40), (0, 40)]
placed = strip([(square, 4)], height=100, width=100, spacing=2, rotations=(0, 90), seconds=10, seed=1)
assert len(placed) == 4, placed
print("ok:", len(placed), "copies")
