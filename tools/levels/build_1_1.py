"""Builds src/levels/world1/1-1.json ("Hello Hills").

The JSON file is the source of truth the game loads; this script is how it was
laid out. Run:  python3 tools/levels/build_1_1.py   then  npm run validate:levels
"""
import json, sys
W, H = 240, 18
g = [['.'] * W for _ in range(H)]
def put(x, y, ch):
    g[y][x] = ch
def ground(x0, x1, top=14, bottom=17):
    for x in range(x0, x1 + 1):
        for y in range(top, bottom + 1):
            g[y][x] = '#'
def hline(x0, x1, y, ch):
    for x in range(x0, x1 + 1):
        g[y][x] = ch
def col(x, top, ch='S', bottom=13):
    for y in range(top, bottom + 1):
        g[y][x] = ch
ents = []
def E(**k): ents.append(k)

# --- 0-29 start meadow
ground(0, 29)
E(type='spawn', x=3, y=13)
E(type='deco', kind='bush', x=1, y=13)
E(type='sign', x=6, y=13, text='HOLD JUMP TO JUMP HIGHER!')
E(type='deco', kind='flowers', x=9, y=13)
E(type='deco', kind='tree', x=12, y=13)
for x, y in [(9, 11), (10, 10), (11, 10), (12, 11)]: put(x, y, 'o')
hline(16, 19, 10, 'B'); put(17, 10, 'G'); put(19, 10, '?')  # Phase 2: Growth Sprout
put(18, 6, 'H')
E(type='enemy', kind='grumbug', x=24, y=13)
E(type='sign', x=27, y=13, text='HOLD RUN TO SPRINT!')

# --- 30-49 mesa + first pit
ground(30, 41)
ground(33, 40, top=12)
ground(35, 38, top=10)
hline(35, 38, 9, 'o')
E(type='deco', kind='flowers', x=31, y=13)
for x in (42, 43, 44): put(x, 11, 'o')
ground(45, 100)
E(type='enemy', kind='grumbug', x=48, y=13)

# --- 50-75 semi-solid platforms
E(type='deco', kind='fence', x=46, y=13)
hline(52, 57, 11, '=')
hline(56, 61, 8, '=')
hline(57, 60, 7, 'o')
put(59, 4, 'M')
E(type='deco', kind='bigbush', x=63, y=13)
E(type='enemy', kind='boingo', x=66, y=13)
E(type='enemy', kind='grumbug', x=71, y=13)
for x in (68, 69, 70): put(x, 10, 'o')

# --- 76-100 stone columns
col(79, 12); col(80, 12)
col(85, 11); col(86, 11)
col(91, 10); col(92, 10)
for x in (79, 80): put(x, 10, 'o')
for x in (85, 86): put(x, 9, 'o')
for x in (91, 92): put(x, 8, 'o')
E(type='enemy', kind='grumbug', x=83, y=13)
E(type='enemy', kind='grumbug', x=89, y=13)
E(type='deco', kind='rock', x=94, y=13)
put(97, 10, 'I')  # secret extra life
E(type='deco', kind='mushrooms', x=99, y=13)

# --- 101-120 checkpoint
ground(101, 120)
E(type='checkpoint', id='mid', x=108, y=13)
E(type='deco', kind='tree', x=104, y=13)
E(type='deco', kind='tulips', x=111, y=13)
hline(113, 117, 10, 'B'); put(115, 10, 'F'); put(113, 10, '?')  # Phase 2: Spark Flower
for x in (114, 115, 116): put(x, 6, 'o')
E(type='enemy', kind='boingo', x=119, y=13)

# --- 121-149 floating islands
ground(123, 127, top=12, bottom=13)
ground(131, 134, top=10, bottom=11)
ground(138, 141, top=12, bottom=13)
ground(145, 148, top=11, bottom=12)
for x, y in [(121, 11), (122, 10), (129, 8), (130, 7), (135, 8), (136, 9), (142, 9), (143, 9)]: put(x, y, 'o')
E(type='enemy', kind='buzzwing', x=129, y=9)
E(type='enemy', kind='buzzwing', x=143, y=8)

# --- 150-185 pricklets + upper route
ground(150, 239)
E(type='sign', x=151, y=13, text='SPIN JUMP BEATS SPIKY PRICKLETS!')
hline(155, 159, 11, '=')
hline(160, 170, 8, '=')
hline(161, 169, 7, 'o')
hline(172, 176, 11, '=')
put(165, 4, 'L')
E(type='enemy', kind='pricklet', x=163, y=13)
E(type='enemy', kind='grumbug', x=168, y=13)
E(type='enemy', kind='pricklet', x=178, y=13)
E(type='deco', kind='bush', x=181, y=13)

# --- 186-215 staircase
E(type='enemy', kind='boingo', x=190, y=13)
for i in range(7):
    col(196 + i, 13 - i)
col(203, 7)
for i in range(6):
    put(196 + i, 11 - i, 'o')
E(type='enemy', kind='grumbug', x=208, y=13)
E(type='deco', kind='flowers', x=212, y=13)

# --- 216-239 goal
E(type='deco', kind='bigbush', x=219, y=13)
E(type='goal', x=226, y=13)
E(type='deco', kind='tree', x=232, y=13)
E(type='deco', kind='tulips', x=236, y=13)

level = {
    "id": "1-1",
    "world": 1,
    "level": 1,
    "name": "Hello Hills",
    "theme": "meadow",
    "music": "meadow",
    "legend": {},
    "rows": [''.join(r) for r in g],
    "entities": ents,
}
import os
out = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(__file__), '..', '..', 'src', 'levels', 'world1', '1-1.json')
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

