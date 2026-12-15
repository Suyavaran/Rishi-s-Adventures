"""Builds src/levels/world1/1-3.json ("Treetop Trail").

World 1, level 3: harder than 1-2 and more vertical. New here: bramble thorns
(they hurt), leafy treetop canopies you can jump up through, trees with
several canopy layers to climb, canopy islands over a deep gap, a
bramble pit crossed on falling platforms, and a secret tunnel hidden in a
cliff (the coins inside show through the wall as a hint).

Run:  python3 tools/levels/build_1_3.py   then  npm run validate:levels
"""
import sys
from levelkit import Level, default_out

W, H = 280, 20
GT = 16            # top row of normal ground; Rishi stands in row 15
L = Level(W, H)
E = L.E

# ------------------------------------------------------------ 0-27 start
L.ground(0, 27, GT)
E(type='spawn', x=3, y=15)
E(type='deco', kind='bush', x=1, y=15)
E(type='sign', x=6, y=15, text='THORNS HURT! JUMP OVER THE BRAMBLES.')
L.put(10, 12, '?'); L.put(11, 12, 'B'); L.put(12, 12, '?')
L.hline(16, 17, GT, 'x')                      # first bramble patch
L.coins([(15, 13), (16, 12), (17, 12), (18, 13)])
E(type='enemy', kind='grumbug', x=22, y=15)
E(type='deco', kind='tulips', x=25, y=15)

# ---------------------------------------------- 28-62 the first big tree
L.ground(28, 62, GT)
E(type='sign', x=29, y=15, text='JUMP UP THROUGH THE LEAVES!')
L.hline(31, 42, 13, '~')                      # canopy layer 1 (stand row 12)
L.hline(33, 40, 10, '~')                      # layer 2 (stand row 9)
L.hline(34, 39, 7, '~')                       # layer 3 (stand row 6)
L.trunk(36, 8, 15)
L.coins([(32, 12), (41, 12), (34, 9), (39, 9)])
L.coins([(35, 6), (36, 6), (37, 6), (38, 6)])
L.put(37, 3, 'M')                             # multi-coin gem at the treetop
E(type='enemy', kind='nutling', x=35, y=9)
L.hline(48, 50, GT, 'x')
L.coins([(48, 13), (49, 12), (50, 13)])
E(type='enemy', kind='grumbug', x=46, y=15)
E(type='enemy', kind='pricklet', x=55, y=15)
E(type='deco', kind='tree', x=59, y=15)

# ------------------------------- 63-92 canopy islands over a deep gap
for x0, y in ((65, 13), (72, 12), (79, 13), (86, 11)):
    L.hline(x0, x0 + 3, y, '~')
    L.trunk(x0 + 1, y + 1)
L.coins([(66, 11), (67, 11), (73, 10), (74, 10), (80, 11), (81, 11), (87, 9), (88, 9)])
L.coins([(70, 10), (77, 9), (84, 9)])
E(type='enemy', kind='buzzwing', x=76, y=9)
E(type='enemy', kind='buzzwing', x=90, y=8)

# ----------------------------- 93-125 checkpoint and the bramble field
L.ground(93, 125, GT)
E(type='checkpoint', id='mid', x=96, y=15)
L.put(99, 12, 'B'); L.put(100, 12, 'F'); L.put(101, 12, 'B')   # spark flower
L.hline(105, 107, GT, 'x')
L.coins([(105, 13), (106, 12), (107, 13)])
L.put(109, 12, 'i')                                           # hidden coin
E(type='enemy', kind='boingo', x=110, y=15)
L.hline(113, 116, GT, 'x')
L.hline(112, 117, 13, '=')                                    # bridge over thorns
L.coins([(113, 12), (114, 12), (115, 12), (116, 12)])
E(type='enemy', kind='boingo', x=119, y=15)
L.hline(121, 122, GT, 'x')
L.coins([(121, 13), (122, 13)])

# ---------------------------- 126-160 the cliff with a secret tunnel
L.ground(126, 160, GT)
E(type='sign', x=128, y=15, text='SOME WALLS ARE NOT WHAT THEY SEEM...')
L.ground(136, 137, 13)                         # step up (stand row 12)
L.ground(140, 156, 11)                         # the cliff (stand row 10)
for x in range(140, 157):                      # tunnel through its base
    L.put(x, 14, 'w')
    L.put(x, 15, 'w')
L.coins([(x, 15) for x in range(143, 154)])   # hint: coins show through
L.coins([(142, 9), (143, 8), (144, 8), (145, 9)])
E(type='enemy', kind='nutling', x=148, y=10)
E(type='enemy', kind='shellback', x=153, y=10)
E(type='deco', kind='mushrooms', x=158, y=15)

# ------------------------------- 161-200 the second tree and a lift
L.ground(161, 200, GT)
E(type='platform', path='v', x=168, y=6, w=2, range=5, period=3.2)  # lift: layer 1 -> layer 3
L.hline(170, 176, 13, '~')                     # layer 1 (stand row 12)
L.hline(178, 186, 10, '~')                     # layer 2 (stand row 9)
L.hline(172, 178, 7, '~')                      # layer 3 (stand row 6)
L.hline(180, 186, 4, '~')                      # layer 4 (stand row 3)
L.trunk(178, 11, 15)
L.trunk(174, 8, 12)
L.trunk(182, 5, 9)
L.put(183, 1, '*')                             # shine star at the very top
L.coins([(171, 12), (176, 12), (180, 9), (184, 9), (173, 6), (177, 6), (181, 3), (185, 3)])
E(type='enemy', kind='shellback', x=183, y=9)
E(type='enemy', kind='grumbug', x=190, y=15)
E(type='checkpoint', id='late', x=196, y=15)

# -------------------------- 201-232 bramble pit and falling platforms
L.ground(201, 212, GT)
L.ground(213, 232, 18)                         # pit floor...
L.hline(213, 232, 17, 'x')                     # ...covered in thorns
for x0, y in ((215, 13), (220, 12), (225, 13), (229, 12)):
    E(type='platform', path='fall', x=x0, y=y, w=2)
L.coins([(215, 11), (216, 11), (220, 10), (221, 10), (225, 11), (226, 11), (229, 10), (230, 10)])
E(type='enemy', kind='buzzwing', x=223, y=8)
E(type='sign', x=209, y=15, text='RED PLATFORMS FALL! KEEP MOVING.')

# -------------------------------------------------- 233-279 finale
L.ground(233, 279, GT)
E(type='enemy', kind='moundmole', x=240, y=15)
E(type='enemy', kind='moundmole', x=246, y=15)
L.hline(250, 254, 12, '=')
E(type='enemy', kind='nutling', x=252, y=11)
L.coins([(250, 11), (254, 11)])
L.put(258, 12, '?'); L.put(259, 12, 'H'); L.put(260, 12, '?')
L.coins([(262, 12), (263, 11), (264, 12)])
E(type='enemy', kind='pricklet', x=263, y=15)
E(type='deco', kind='flowers', x=266, y=15)
E(type='goal', x=270, y=15)
E(type='deco', kind='bigbush', x=275, y=15)

L.save(
    {
        "id": "1-3",
        "world": 1,
        "level": 3,
        "name": "Treetop Trail",
        "theme": "meadow",
        "music": "grove",
        "legend": {},
    },
    sys.argv[1] if len(sys.argv) > 1 else default_out('1-3.json'),
)
