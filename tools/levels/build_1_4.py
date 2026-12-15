"""Builds src/levels/world1/1-4.json ("Thornhorn's Keep") - the World 1 boss.

A short, tougher approach (thorns, a gap, falling platforms, a secret tunnel
with a 1UP), a checkpoint with power-ups right before the keep, then the
arena: walking past the trigger wakes THORNHORN, the entrance gate ("!")
slams shut and the camera locks to the arena. Beating the boss opens the
exit gate ("|") to the goal.

Arena rules (checked by the validator): at least 36 tiles wide (wider than
any screen), the boss starts right of the trigger, the goal is beyond the
exit gate.

Run:  python3 tools/levels/build_1_4.py   then  npm run validate:levels
"""
import sys
from levelkit import Level, default_out

A0 = 106                # entrance gate column
AW = 36                 # arena width: A0 .. A0+35 (exit gate)
A1 = A0 + AW - 1
W, H = A1 + 16, 18
GT = 14                 # top row of the ground; Rishi stands in row 13
L = Level(W, H)
E = L.E

# ------------------------------------------------------------ 0-20 start
L.ground(0, 20, GT)
E(type='spawn', x=3, y=13)
E(type='deco', kind='fence', x=1, y=13)
E(type='sign', x=6, y=13, text="THORNHORN'S KEEP IS AHEAD. BE READY!")
L.put(9, 10, 'B'); L.put(10, 10, 'G'); L.put(11, 10, 'B')       # growth sprout
L.hline(14, 15, GT, 'x')
L.coins([(13, 11), (14, 10), (15, 10), (16, 11)])
E(type='enemy', kind='grumbug', x=18, y=13)

# ----------------------------------------------- 21-23 gap, 24-44 stairs
L.coins([(22, 10)])
L.ground(24, 44, GT)
L.put(30, 13, 'S')
L.put(31, 12, 'S'); L.put(31, 13, 'S')
L.vline(32, 11, 13, 'S')
L.vline(33, 11, 13, 'S')
L.coins([(31, 10), (32, 9), (33, 9)])
E(type='enemy', kind='shellback', x=37, y=13)
E(type='enemy', kind='buzzwing', x=41, y=9)
L.hline(42, 43, GT, 'x')

# -------------------------------- 45-60 falling platforms over a chasm
for x0, y in ((46, 11), (51, 10), (56, 11)):
    E(type='platform', path='fall', x=x0, y=y, w=2)
L.coins([(46, 9), (47, 9), (51, 8), (52, 8), (56, 9), (57, 9)])

# ---------------------------- 61-104 the mound with a secret tunnel
L.ground(61, 104, GT)
E(type='sign', x=63, y=13, text='A HOLLOW MOUND? LOOK CLOSELY...')
L.vline(68, 12, 13, 'S')                       # step (stand row 11)
L.ground(70, 78, 10, GT - 1)                   # the mound (stand row 9)
for x in range(70, 79):                        # tunnel at its base
    L.put(x, 12, 'w')
    L.put(x, 13, 'w')
L.put(74, 11, 'L')                             # 1UP gem in the tunnel roof
L.coins([(72, 13), (73, 13), (75, 13), (76, 13)])
L.coins([(71, 8), (72, 7), (73, 7), (74, 7), (75, 7), (76, 8)])
E(type='enemy', kind='nutling', x=77, y=9)
E(type='enemy', kind='moundmole', x=84, y=13)
E(type='enemy', kind='pricklet', x=90, y=13)
L.put(94, 10, 'B'); L.put(95, 10, 'F'); L.put(96, 10, 'H'); L.put(97, 10, 'B')  # spark + heart
E(type='checkpoint', id='keep', x=100, y=13)
E(type='sign', x=103, y=13, text='STOMP THORNHORN WHILE IT IS DIZZY. JUMP THE SHOCKWAVES!')

# ------------------------------------------------- the arena (A0..A1)
L.ground(105, W - 1, GT)
for x in (A0, A1):
    L.vline(x, 0, 9, 'S')                      # stone pillars...
L.vline(A0, 10, 13, '!')                       # ...entrance gate (open)
L.vline(A1, 10, 13, '|')                       # ...exit gate (shut)
L.hline(A0 + 5, A0 + 9, 10, '=')               # side ledges to dodge charges
L.hline(A1 - 9, A1 - 5, 10, '=')
L.hline(A0 + 13, A0 + 22, 7, '=')              # high middle ledge (out of the boss's reach)
E(type='boss', kind='thornhorn', x=A0 + 26, y=13)

# ---------------------------------------------------- beyond the gate
L.coins([(A1 + 3, 11), (A1 + 4, 10), (A1 + 5, 11)])
E(type='deco', kind='flowers', x=A1 + 2, y=13)
E(type='goal', x=A1 + 8, y=13)
E(type='deco', kind='tree', x=A1 + 13, y=13)

L.save(
    {
        "id": "1-4",
        "world": 1,
        "level": 4,
        "name": "Thornhorn's Keep",
        "theme": "meadow",
        "music": "meadow",
        "legend": {},
        "arena": {"x": A0, "w": AW, "trigger": A0 + 6},
    },
    sys.argv[1] if len(sys.argv) > 1 else default_out('1-4.json'),
)
