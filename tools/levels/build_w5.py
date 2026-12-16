"""Builds World 5, ENCHANTED FOREST (src/levels/world5/5-1 .. 5-4).

Mechanics: bouncy mushrooms ('m': landing launches Rishi; hold JUMP for a
big bounce), climbing vines ('V': jump at a vine or press UP to grab it,
hold JUMP/UP to climb, DOWN to slide, JUMP + a direction to leap off),
giant trees (trunks 't' are scenery, canopies '~' are one-way platforms)
and secret routes high in the treetops. 5-4 ends with HOOTSHADE, the owl.

Run:  python3 tools/levels/build_w5.py   then  npm run validate:levels -- world5
"""
from levelkit import Level, default_out, boss_arena


def meta(n, name, music='forest', **extra):
    m = {"id": f"5-{n}", "world": 5, "level": n, "name": name, "theme": "forest", "music": music, "legend": {}}
    m.update(extra)
    return m


def mushroom(L, x, cap_y, w=2, stalk_to=None):
    """A bouncy mushroom cap (w tiles) with a scenery stalk under it."""
    L.hline(x, x + w - 1, cap_y, 'm')
    if stalk_to is not None:
        L.trunk(x + (w - 2) // 2, cap_y + 1, stalk_to)


def vine(L, x, y0, y1):
    L.vline(x, y0, y1, 'V')


# ===================================================================== 5-1
def level_1():
    W, H, GT = 230, 22, 17
    L = Level(W, H)
    E = L.E
    L.ground(0, 25, GT)
    E(type='spawn', x=3, y=16)
    E(type='sign', x=6, y=16, text='BOUNCY MUSHROOMS! HOLD JUMP WHEN YOU LAND ON ONE TO FLY HIGH.')
    E(type='deco', kind='fern', x=1, y=16)
    L.put(9, 13, '?'); L.put(10, 13, 'G')
    mushroom(L, 14, 16)
    L.hline(13, 20, 8, '~')                          # a canopy above, reached by bouncing
    L.coins([(14, 6), (15, 6), (16, 6), (17, 6), (18, 6), (19, 6)])
    L.put(17, 4, 'i')
    E(type='enemy', kind='grumbug', x=22, y=16)

    # 26-37 a chasm with a mushroom stalk in the middle
    mushroom(L, 30, 18, stalk_to=H - 1)
    L.coins([(30, 13), (31, 12), (32, 13)])
    L.ground(36, 60, GT)
    E(type='deco', kind='glowshroom', x=38, y=16)
    E(type='enemy', kind='nutling', x=46, y=16)

    # 40-60 a giant tree: climb its vine to the canopy
    L.trunk(52, 8)
    L.hline(47, 60, 7, '~')
    vine(L, 50, 8, 15)
    L.coins([(48, 5), (50, 5), (52, 5), (54, 5), (56, 5), (58, 5)])
    L.put(54, 3, 'B'); L.put(55, 3, 'M'); L.put(56, 3, 'B')
    E(type='sign', x=42, y=16, text='JUMP AT A VINE TO GRAB IT. HOLD JUMP OR UP TO CLIMB.')

    # 61-80 vine swing over a bottomless gap
    L.hline(61, 79, 5, '~')
    for x in (64, 68, 72, 76):
        vine(L, x, 6, 13)
    L.coins([(64, 15), (68, 15), (72, 15), (76, 15)])
    L.ground(80, 120, GT)
    E(type='checkpoint', id='mid', x=84, y=16)

    # 86-120 mushroom meadow with buzzing bugs
    mushroom(L, 92, 16)
    mushroom(L, 100, 15, 2)
    L.fill(100, 101, 16, 16, '#')
    mushroom(L, 108, 16)
    E(type='enemy', kind='buzzwing', x=96, y=11)
    E(type='enemy', kind='buzzwing', x=104, y=9)
    L.coins([(92, 10), (93, 9), (100, 7), (101, 6), (108, 10), (109, 9)])
    E(type='enemy', kind='boingo', x=114, y=16)
    # secret: a hollow tree stump
    L.fill(116, 121, 12, 16, '#')
    L.fill(116, 117, 14, 16, 'w')
    L.fill(118, 120, 14, 16, '.')
    L.put(119, 13, 'L')
    L.coins([(118, 16), (120, 16)])
    L.ground(121, 160, GT)

    # 122-160 trees and canopies
    L.trunk(128, 10)
    L.hline(124, 134, 9, '~')
    vine(L, 126, 10, 15)
    E(type='enemy', kind='nutling', x=130, y=8)
    L.trunk(144, 8)
    L.hline(140, 150, 7, '~')
    E(type='enemy', kind='grumbug', x=146, y=6)
    mushroom(L, 137, 16)
    L.coins([(125, 8), (127, 8), (133, 8), (141, 6), (143, 6), (149, 6)])
    E(type='enemy', kind='pricklet', x=154, y=16)
    E(type='checkpoint', id='late', x=158, y=16)

    # 161-180 bounce over thorny brambles
    L.ground(161, 200, GT)
    L.hline(164, 176, GT, 'x')
    mushroom(L, 166, 16)
    mushroom(L, 172, 16)
    L.coins([(166, 12), (167, 11), (172, 12), (173, 11), (169, 9), (170, 9)])
    L.put(184, 13, 'B'); L.put(185, 13, 'H'); L.put(186, 13, 'B')
    E(type='enemy', kind='moundmole', x=190, y=16)
    L.ground(200, W - 1, GT)
    E(type='goal', x=212, y=16)
    E(type='deco', kind='glowshroom', x=216, y=16)
    # Phase 5 balancing: extra pressure (see tools/difficulty.mjs)
    E(type='enemy', kind='nutling', x=110, y=16)
    E(type='enemy', kind='buzzwing', x=172, y=12)
    E(type='enemy', kind='pricklet', x=200, y=16)
    E(type='enemy', kind='grumbug', x=40, y=16)
    E(type='enemy', kind='boingo', x=206, y=16)
    L.save(meta(1, 'Mossy Hollow'), default_out('5-1.json'))


# ===================================================================== 5-2
def level_2():
    """The Great Oak: climb a giant tree from its roots to the crown."""
    W, H = 150, 46
    B = 42
    L = Level(W, H)
    E = L.E
    L.ground(0, W - 1, B)
    E(type='spawn', x=3, y=41)
    E(type='sign', x=6, y=41, text='THE GREAT OAK. CLIMB TO THE CROWN, THEN DOWN THE FAR SIDE!')
    L.put(10, 38, 'B'); L.put(11, 38, 'G'); L.put(12, 38, 'B')

    # the trunk (scenery); branches are canopies (one-way), each with a
    # vine hanging from it down to the branch below
    for x in range(40, 60, 2):
        L.trunk(x, 6, B - 1)
    mushroom(L, 20, 41)
    climb = [  # (x0, x1, y, vine_x)
        (24, 34, 37, None), (38, 48, 33, 39), (26, 36, 29, 35), (40, 52, 25, 41),
        (28, 38, 21, 37), (44, 56, 17, 45), (30, 40, 13, 39), (46, 60, 9, 47),
    ]
    for x0, x1, y, vx in climb:
        L.hline(x0, x1, y, '~')
        L.coins([(x, y - 2) for x in range(x0 + 1, x1, 3) if not 40 <= x < 60])  # not over the trunk
        if vx is not None:
            vine(L, vx, y + 1, min(B - 1, y + 7))
    E(type='enemy', kind='nutling', x=30, y=28)
    E(type='enemy', kind='grumbug', x=50, y=24)
    E(type='enemy', kind='buzzwing', x=42, y=19)
    E(type='enemy', kind='nutling', x=54, y=16)
    E(type='enemy', kind='buzzwing', x=36, y=10)
    E(type='checkpoint', id='mid', x=47, y=24)
    # the crown, with a 1UP hidden in the leaves above it
    L.hline(56, 96, 6, '~')
    L.coins([(62, 4), (66, 4), (70, 4), (78, 4), (82, 4), (86, 4)])
    L.put(74, 2, 'L')
    E(type='enemy', kind='boingo', x=80, y=5)
    E(type='checkpoint', id='late', x=92, y=5)
    # down the far side: branches, vines and a mushroom at the bottom
    for x0, x1, y in ((90, 100, 12), (96, 106, 18), (100, 110, 24), (104, 114, 30)):
        L.hline(x0, x1, y, '~')
        L.coins([(x0 + 3, y - 2), (x0 + 6, y - 2)])
    vine(L, 108, 31, 38)
    E(type='enemy', kind='buzzwing', x=104, y=15)
    E(type='enemy', kind='nutling', x=108, y=23)
    mushroom(L, 120, 41)
    L.coins([(120, 36), (121, 35), (122, 36)])
    E(type='enemy', kind='moundmole', x=126, y=41)
    E(type='deco', kind='fern', x=124, y=41)
    E(type='goal', x=134, y=41)
    E(type='deco', kind='glowshroom', x=140, y=41)
    L.save(meta(2, 'The Great Oak'), default_out('5-2.json'))


# ===================================================================== 5-3
def level_3():
    """Glowshroom Glade: long bounce chains, vine swings and a hidden canopy road."""
    W, H, GT = 250, 22, 17
    L = Level(W, H)
    E = L.E
    L.ground(0, 22, GT)
    E(type='spawn', x=3, y=16)
    E(type='sign', x=6, y=16, text='GLOWSHROOM GLADE. SOME TREETOPS HIDE A ROAD...')
    L.put(9, 13, 'B'); L.put(10, 13, 'G'); L.put(11, 13, 'B')
    E(type='enemy', kind='boingo', x=16, y=16)

    # 23-60 a bounce chain over a bottomless gap
    for i, x in enumerate((25, 31, 37, 43, 49)):
        mushroom(L, x, 16 - (i % 2), stalk_to=H - 1)
        L.coins([(x, 10 - (i % 2)), (x + 1, 10 - (i % 2))])
    E(type='enemy', kind='buzzwing', x=40, y=9)
    L.ground(54, 90, GT)
    E(type='enemy', kind='nutling', x=62, y=16)
    E(type='deco', kind='glowshroom', x=58, y=16)

    # 64-90 two trees; their crowns join a hidden road (the high route)
    L.trunk(68, 9)
    L.hline(64, 74, 8, '~')
    vine(L, 66, 9, 15)
    L.trunk(84, 9)
    L.hline(80, 90, 8, '~')
    E(type='enemy', kind='grumbug', x=72, y=16)
    E(type='enemy', kind='pricklet', x=78, y=16)
    E(type='checkpoint', id='mid', x=88, y=16)

    # the high road: canopies from 90 to 150 (optional, full of coins)
    for x0 in (93, 104, 115, 126, 137):
        L.hline(x0, x0 + 7, 8, '~')
        L.coins([(x0 + 2, 6), (x0 + 4, 6), (x0 + 6, 6)])
    L.put(120, 4, 'L')
    E(type='enemy', kind='buzzwing', x=110, y=5)
    # the low road: thorny thicket, mushrooms and vines
    L.ground(91, 150, GT)
    L.hline(96, 100, GT, 'x')
    mushroom(L, 98, 13, stalk_to=16)
    L.fill(98, 99, 16, 16, 't')
    L.hline(108, 112, GT, 'x')
    vine(L, 110, 9, 13)
    L.hline(120, 125, GT, 'x')
    mushroom(L, 122, 13, stalk_to=16)
    E(type='enemy', kind='moundmole', x=132, y=16)
    L.hline(138, 142, GT, 'x')
    vine(L, 140, 9, 13)
    L.coins([(103, 15), (104, 15), (115, 15), (116, 15), (129, 15), (130, 15), (146, 15)])

    # 151-190 a hollow log (fake bark) and a vine bridge
    L.ground(151, 168, GT)
    L.fill(156, 166, 13, 16, '#')
    L.fill(156, 157, 14, 16, 'w')
    L.fill(158, 165, 14, 16, '.')
    L.coins([(158, 16), (159, 16), (160, 16), (161, 16), (162, 16), (163, 16)])
    L.put(161, 13, 'L')
    E(type='checkpoint', id='late', x=152, y=16)
    L.hline(169, 191, 5, '~')
    for x in (171, 175, 179, 183, 187):
        vine(L, x, 6, 12)
    E(type='enemy', kind='buzzwing', x=181, y=14)
    L.coins([(173, 10), (177, 10), (181, 10), (185, 10)])

    # 192-240 the last stretch
    L.ground(192, W - 1, GT)
    mushroom(L, 198, 16)
    L.hline(200, 206, 8, '~')
    L.coins([(201, 6), (203, 6), (205, 6)])
    E(type='enemy', kind='nutling', x=212, y=16)
    L.put(216, 13, 'B'); L.put(217, 13, 'H'); L.put(218, 13, 'B')
    E(type='enemy', kind='boingo', x=224, y=16)
    E(type='goal', x=234, y=16)
    E(type='deco', kind='glowshroom', x=240, y=16)
    # Phase 5 balancing: extra pressure (see tools/difficulty.mjs)
    E(type='enemy', kind='grumbug', x=58, y=16)
    E(type='enemy', kind='pricklet', x=162, y=12)
    E(type='enemy', kind='moundmole', x=194, y=16)
    E(type='enemy', kind='buzzwing', x=60, y=12)
    E(type='enemy', kind='nutling', x=228, y=16)
    L.save(meta(3, 'Glowshroom Glade'), default_out('5-3.json'))


# ===================================================================== 5-4
def level_4():
    A0, AW = 96, 38
    W, H = A0 + AW + 16, 20
    gt = 16
    L = Level(W, H)
    E = L.E
    L.ground(0, W - 1, gt)
    E(type='spawn', x=3, y=15)
    E(type='sign', x=6, y=15, text="HOOTSHADE'S ROOST. THE OWL DROPS ACORNS FROM ABOVE!")
    L.put(10, 12, 'B'); L.put(11, 12, 'G'); L.put(12, 12, 'B')
    mushroom(L, 18, 15)
    L.hline(17, 24, 7, '~')
    L.coins([(18, 5), (20, 5), (22, 5), (24, 5)])
    E(type='enemy', kind='grumbug', x=27, y=15)
    L.fill(32, 39, gt, H - 1, '.')                   # a bottomless gap ...
    L.hline(30, 41, 6, '~')
    for x in (33, 36, 39):
        vine(L, x, 7, 12)                            # ... crossed on vines
    L.coins([(33, 14), (36, 14), (39, 14)])
    E(type='enemy', kind='nutling', x=46, y=15)
    L.trunk(52, 10)
    L.hline(49, 58, 9, '~')
    vine(L, 50, 10, 14)
    L.coins([(51, 7), (53, 7), (55, 7), (57, 7)])
    # secret: a hollow stump
    L.fill(62, 67, 12, 15, '#')
    L.fill(66, 67, 13, 15, 'w')
    L.fill(63, 65, 13, 15, '.')
    L.put(64, 12, 'L')
    L.coins([(63, 15), (65, 15)])
    E(type='enemy', kind='boingo', x=72, y=15)
    mushroom(L, 76, 15)
    L.coins([(76, 10), (77, 9), (78, 10)])
    L.put(80, 12, 'B'); L.put(81, 12, 'F'); L.put(82, 12, 'H'); L.put(83, 12, 'B')
    E(type='enemy', kind='buzzwing', x=86, y=10)
    E(type='enemy', kind='pricklet', x=58, y=15)
    E(type='enemy', kind='grumbug', x=69, y=15)
    L.coins([(44, 13), (45, 13), (70, 13), (71, 13), (86, 13), (87, 13)])
    E(type='checkpoint', id='roost', x=89, y=15)
    E(type='sign', x=92, y=15, text='WHEN HOOTSHADE LANDS TO REST, JUMP ON IT!')
    arena = boss_arena(L, A0, gt, 'hootshade', boss_x=27, aw=AW,
                       ledges=[(5, 9, 12, '~'), (AW - 10, AW - 6, 12, '~'), (14, 23, 9, '~')])
    A1 = A0 + AW - 1
    L.coins([(A1 + 3, 13), (A1 + 4, 12), (A1 + 5, 13)])
    E(type='goal', x=A1 + 8, y=15)
    E(type='deco', kind='glowshroom', x=A1 + 12, y=15)
    L.save(meta(4, "Hootshade's Roost", arena=arena), default_out('5-4.json'))


if __name__ == '__main__':
    level_1()
    level_2()
    level_3()
    level_4()
