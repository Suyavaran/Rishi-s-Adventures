"""Builds src/levels/world1/1-2.json ("Rolling Ridge") - the Phase 2 showcase:
slopes, moving / falling platforms, springs, every power-up, the advanced
enemies (shellback, nutling, moundmole), a secret passage with a Star Gate
portal into a bonus room, and a second gate back out.

The JSON file is the source of truth the game loads; this script is how it was
laid out. Run:  python3 tools/levels/build_1_2.py   then  npm run validate:levels
"""
import json, os, sys

MAIN_W = 252           # main course: columns 0..251
ROOM_X, ROOM_W = 254, 36  # bonus room: columns 254..289 (36 wide = wider than any view)
W, H = ROOM_X + ROOM_W, 18
GROUND = 14            # top row of the normal ground (rows 14..17)

g = [['.'] * W for _ in range(H)]
ents = []


def E(**k):
    ents.append(k)


def put(x, y, ch):
    g[y][x] = ch


def ground(x0, x1, top=GROUND, bottom=H - 1):
    for x in range(x0, x1 + 1):
        for y in range(top, bottom + 1):
            g[y][x] = '#'


def hline(x0, x1, y, ch):
    for x in range(x0, x1 + 1):
        g[y][x] = ch


def slope(x, y, ch):
    """Slope tile with solid ground filled underneath it."""
    g[y][x] = ch
    for yy in range(y + 1, H):
        g[yy][x] = '#'


def coins(points):
    for x, y in points:
        put(x, y, 'o')


# ---------------------------------------------------------------- 0-24 start
ground(0, 63)
E(type='spawn', x=3, y=13)
E(type='deco', kind='bush', x=1, y=13)
E(type='sign', x=6, y=13, text='NEW POWERS HIDE IN GEM BLOCKS!')
hline(10, 12, 10, 'B')
put(11, 10, 'G')  # Growth Sprout
coins([(15, 10), (16, 9), (17, 10)])
E(type='deco', kind='flowers', x=18, y=13)
E(type='sign', x=22, y=13, text='STOMP A SHELLBACK, THEN KICK ITS SHELL!')

# ----------------------------------------------- 25-60 gentle + steep hills
# gentle climb: a b (row 13) a b (row 12) -> plateau 30..34 at row 12
slope(26, 13, 'a'); slope(27, 13, 'b')
slope(28, 12, 'a'); slope(29, 12, 'b')
ground(30, 34, top=12)
slope(35, 12, '\\'); slope(36, 13, '\\')
coins([(27, 11), (29, 10), (31, 9), (32, 9), (33, 9)])
E(type='enemy', kind='shellback', x=32, y=11)
E(type='enemy', kind='grumbug', x=41, y=13)
E(type='enemy', kind='grumbug', x=44, y=13)
# steep hill
slope(46, 13, '/'); slope(47, 12, '/'); slope(48, 11, '/')
ground(49, 52, top=11)
slope(53, 11, '\\'); slope(54, 12, '\\'); slope(55, 13, '\\')
coins([(49, 8), (50, 7), (51, 7), (52, 8)])
E(type='enemy', kind='shellback', x=51, y=10)
E(type='deco', kind='tree', x=57, y=13)
put(60, 13, 'B')  # a kicked shell breaks this
put(60, 9, 'M')
E(type='deco', kind='rock', x=62, y=13)

# ----------------------------------------- 64-83 pit with moving platforms
E(type='platform', x=65, y=11, w=3, path='h', range=6, period=4)
E(type='platform', x=76, y=10, w=3, path='h', range=4, period=3.5, phase=0.5)
coins([(68, 8), (70, 8), (72, 8), (78, 7), (80, 7)])
ground(84, 180)
E(type='enemy', kind='nutling', x=89, y=13)

# ------------------------------------- 90-115 checkpoint, spark, moundmoles
E(type='checkpoint', id='mid', x=95, y=13)
E(type='sign', x=97, y=13, text='SPARK FLOWER: PRESS RUN TO THROW!')
hline(99, 101, 10, 'B')
put(100, 10, 'F')  # Spark Flower
E(type='enemy', kind='moundmole', x=106, y=13)
E(type='enemy', kind='moundmole', x=111, y=13)
E(type='deco', kind='mushrooms', x=103, y=13)
coins([(105, 11), (106, 11), (107, 11)])

# ------------------------------- 116-127 spring up the cliff, cape on top
E(type='sign', x=114, y=13, text='SPRINGS: HOLD JUMP TO BOUNCE HIGH!')
E(type='spring', x=117, y=13)
ground(120, 127, top=7)
coins([(117, 9), (117, 7), (118, 5)])
put(124, 3, 'C')  # Golden Leaf (cape)
E(type='sign', x=126, y=6, text='CAPE: HOLD JUMP TO GLIDE, SPIN TO FLAP!')
E(type='enemy', kind='pricklet', x=122, y=6)

# ------------------------------- 128-150 falling platforms across a chasm
for x0 in range(128, 151):
    for y in range(H):
        g[y][x0] = '.'
E(type='platform', x=131, y=9, w=2, path='fall')
E(type='platform', x=136, y=8, w=2, path='fall')
E(type='platform', x=141, y=9, w=2, path='fall')
E(type='platform', x=146, y=8, w=2, path='fall')
coins([(129, 6), (134, 6), (139, 5), (144, 6), (149, 6)])
E(type='enemy', kind='buzzwing', x=139, y=5)
ground(151, 188)

# ----------------------------------- 151-180 the hollow hill (secret gate)
E(type='sign', x=154, y=13, text='SOME WALLS ARE NOT WHAT THEY SEEM...')
ground(160, 166, top=11)
for x in range(160, 165):
    for y in (12, 13):
        put(x, y, 'w')  # fake wall: a hollow you can walk into
E(type='portal', id='hill', to='room-in', x=163, y=13)
coins([(157, 13), (158, 13), (159, 13)])  # a trail that leads into the hill
E(type='enemy', kind='moundmole', x=171, y=13)
E(type='enemy', kind='nutling', x=176, y=13)
E(type='checkpoint', id='late', x=181, y=13)

# -------------------------------- 189-200 vertical + circling platforms
E(type='platform', x=190, y=9, w=3, path='v', range=4, period=3)
E(type='platform', x=197, y=9, w=2, path='circle', range=2, period=4)
coins([(191, 6), (198, 5)])
ground(201, 251)
E(type='portal', id='exit', to='room-out', x=205, y=13)

# ------------------------------------- 207-231 star, big hill, speed shoes
hline(207, 209, 10, 'B')
put(208, 10, '*')  # Shine Star
E(type='enemy', kind='grumbug', x=211, y=13)
slope(212, 13, '/'); slope(213, 12, '/'); slope(214, 11, '/'); slope(215, 10, '/')
ground(216, 222, top=10)
put(218, 6, 'Z')  # Zoom Shoes
E(type='enemy', kind='shellback', x=220, y=9)
for i, (x, y) in enumerate([(223, 10), (224, 10), (225, 11), (226, 11), (227, 12), (228, 12), (229, 13), (230, 13)]):
    slope(x, y, 'c' if i % 2 == 0 else 'd')
coins([(224, 8), (226, 9), (228, 10), (230, 11)])
E(type='enemy', kind='pricklet', x=233, y=13)

# ---------------------------------------------------------- 232-251 goal
E(type='deco', kind='bigbush', x=236, y=13)
E(type='goal', x=243, y=13)
E(type='deco', kind='tree', x=248, y=13)
for y in range(H):  # end wall between the course and the bonus room
    put(MAIN_W, y, 'S')
    put(MAIN_W + 1, y, 'S')

# -------------------------------------------------- 254-289 bonus room
R0, R1 = ROOM_X, ROOM_X + ROOM_W - 1
for y in range(H):
    put(R0, y, 'S')
    put(R1, y, 'S')
for x in range(R0, R1 + 1):
    for y in (0, 1, 2):
        put(x, y, 'S')
ground(R0 + 1, R1 - 1)
E(type='portal', id='room-in', to='hill', x=R0 + 3, y=13)
E(type='portal', id='room-out', to='exit', x=R1 - 3, y=13)
for x in range(R0 + 7, R1 - 6, 2):
    put(x, 12, 'o')
hline(R0 + 9, R0 + 15, 10, '=')
hline(R0 + 19, R0 + 25, 10, '=')
for x in range(R0 + 10, R0 + 15):
    put(x, 8, 'o')
for x in range(R0 + 20, R0 + 25):
    put(x, 8, 'o')
put(R0 + 17, 6, 'M')

level = {
    "id": "1-2",
    "world": 1,
    "level": 2,
    "name": "Rolling Ridge",
    "theme": "meadow",
    "music": "ridge",
    "legend": {},
    "rooms": [{"id": "bonus", "x": ROOM_X, "w": ROOM_W, "bg": "cave"}],
    "rows": [''.join(r) for r in g],
    "entities": ents,
}

out = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(__file__), '..', '..', 'src', 'levels', 'world1', '1-2.json')
with open(out, 'w') as f:
    f.write('{\n')
    keys = list(level.keys())
    for i, k in enumerate(keys):
        v = level[k]
        sep = ',' if i < len(keys) - 1 else ''
        if k == 'rows':
            f.write('  "rows": [\n' + ',\n'.join('    ' + json.dumps(r) for r in v) + '\n  ]' + sep + '\n')
        elif k == 'entities':
            f.write('  "entities": [\n' + ',\n'.join('    ' + json.dumps(e) for e in v) + '\n  ]' + sep + '\n')
        else:
            f.write(f'  {json.dumps(k)}: {json.dumps(v)}{sep}\n')
    f.write('}\n')
