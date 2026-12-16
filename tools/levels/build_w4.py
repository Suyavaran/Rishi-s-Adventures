"""Builds World 4, OCEAN KINGDOM (src/levels/world4/4-1 .. 4-4).

Mechanics: swimming (JUMP strokes up, DOWN dives, leap out at the surface),
currents (water rects with a flow: left/right push Rishi along, up lifts him
like a geyser, down drags him), underwater enemies (finfish swim back and
forth, jellybells bob and sting). Beaches, an underwater grotto and coral
reefs. 4-4 ends with PINCHWELL, the giant crab, on a beach arena.

Water is a separate layer: level["water"] = [{x, y, w, h, flow?}], where y is
the surface row. Later rectangles override earlier ones (used for currents).

Run:  python3 tools/levels/build_w4.py   then  npm run validate:levels -- world4
"""
from levelkit import Level, default_out, boss_arena


def meta(n, name, music='ocean', **extra):
    m = {"id": f"4-{n}", "world": 4, "level": n, "name": name, "theme": "ocean", "music": music, "legend": {}}
    m.update(extra)
    return m


def lagoon(L, x0, x1, top, bottom, flow=None):
    """Dig a pool into the ground (rows top..bottom) and fill it with water."""
    L.fill(x0, x1, top, bottom, '.')
    L.water(x0, top, x1 - x0 + 1, bottom - top + 1, flow)


# ===================================================================== 4-1
def level_1():
    W, H, GT = 230, 22, 16
    L = Level(W, H)
    E = L.E
    L.ground(0, W - 1, GT)
    E(type='spawn', x=3, y=15)
    E(type='sign', x=6, y=15, text='OCEAN KINGDOM! IN WATER, TAP JUMP TO SWIM UP. LEAP OUT AT THE SURFACE.')
    E(type='deco', kind='palm', x=1, y=15)
    L.put(10, 12, '?'); L.put(11, 12, 'B'); L.put(12, 12, 'G'); L.put(13, 12, 'B')
    E(type='enemy', kind='shellback', x=18, y=15)

    # 22-34 first lagoon (4 deep) with fish and a coin ring
    lagoon(L, 22, 34, GT, 19)
    E(type='enemy', kind='finfish', x=26, y=18)
    L.coins([(24, 18), (25, 19), (27, 19), (28, 18), (31, 19), (32, 18)])
    E(type='deco', kind='seaweed', x=29, y=19)
    E(type='deco', kind='palm', x=38, y=15)
    E(type='enemy', kind='boingo', x=42, y=15)

    # 46-70 the pier over the bay
    lagoon(L, 46, 70, GT, 20)
    L.hline(48, 56, 13, '=')
    L.hline(60, 68, 13, '=')
    E(type='enemy', kind='grumbug', x=52, y=12)
    E(type='enemy', kind='jellybell', x=58, y=15)
    E(type='enemy', kind='finfish', x=64, y=19)
    L.coins([(49, 11), (51, 11), (53, 11), (55, 11), (61, 11), (63, 11), (65, 11), (67, 11)])
    # under the bay: a sunken chest of coins and a hidden blue gem
    L.coins([(50, 20), (51, 20), (52, 20), (62, 20), (63, 20)])
    L.put(57, 17, 'H')
    E(type='deco', kind='coral', x=55, y=20)
    E(type='checkpoint', id='mid', x=76, y=15)

    # 80-110 dunes, crabs-of-a-kind and a beach hut of bricks
    x = L.hill(82, GT, 2, 4)
    E(type='enemy', kind='pricklet', x=95, y=15)
    L.hline(98, 102, 12, 'B'); L.put(100, 12, 'M'); L.put(99, 8, 'i')
    E(type='enemy', kind='buzzwing', x=106, y=10)

    # 112-150 lagoon with a secret grotto behind a fake rock
    lagoon(L, 112, 150, GT, 20)
    L.fill(124, 126, 14, 20, '#')                    # rock islands
    L.fill(136, 138, 14, 20, '#')
    E(type='enemy', kind='finfish', x=118, y=18)
    E(type='enemy', kind='finfish', x=144, y=19)
    E(type='enemy', kind='jellybell', x=131, y=17)
    L.coins([(125, 12), (137, 12), (130, 18), (131, 19), (132, 18)])
    # secret: the lagoon's right wall is fake low down, a 1UP is behind it
    L.fill(151, 152, 18, 20, 'w')
    L.fill(153, 158, 18, 20, '.')
    L.water(151, 18, 8, 3)
    L.put(156, 17, 'L')
    L.coins([(154, 20), (155, 20), (157, 20)])
    E(type='checkpoint', id='late', x=164, y=15)

    # 168-215 the last beach
    lagoon(L, 170, 176, GT, 18)
    E(type='enemy', kind='finfish', x=172, y=17)
    E(type='enemy', kind='shellback', x=184, y=15)
    L.put(188, 12, 'B'); L.put(189, 12, 'H'); L.put(190, 12, 'B')
    E(type='enemy', kind='boingo', x=196, y=15)
    L.coins([(200, 13), (201, 12), (202, 12), (203, 13)])
    E(type='goal', x=212, y=15)
    E(type='deco', kind='palm', x=218, y=15)
    # Phase 5 balancing: extra pressure (see tools/difficulty.mjs)
    E(type='enemy', kind='finfish', x=48, y=19)
    E(type='enemy', kind='buzzwing', x=88, y=9)
    E(type='enemy', kind='jellybell', x=141, y=17)
    E(type='enemy', kind='shellback', x=181, y=15)
    L.save(meta(1, 'Coral Beach'), default_out('4-1.json'))


# ===================================================================== 4-2
def level_2():
    """The Sunken Grotto: almost all of it underwater."""
    W, H = 210, 28
    SURF = 9               # water surface row
    FLOOR = 25             # seabed top row
    L = Level(W, H)
    E = L.E
    L.ceiling(0, W - 1, 3)
    L.ground(0, W - 1, FLOOR)
    # dry start and end ledges
    L.ground(0, 12, 8)
    L.ground(W - 14, W - 1, 8)
    E(type='spawn', x=3, y=7)
    E(type='sign', x=7, y=7, text='THE SUNKEN GROTTO. HOLD DOWN TO DIVE, TAP JUMP TO SWIM UP.')
    L.water(13, SURF, W - 27, FLOOR - SURF)

    # 13-40 the drop-in: kelp forest
    for x in (16, 21, 27, 33):
        E(type='deco', kind='seaweed', x=x, y=24)
    E(type='enemy', kind='finfish', x=20, y=14)
    E(type='enemy', kind='finfish', x=30, y=20)
    L.coins([(18, 12), (19, 13), (20, 14), (24, 20), (25, 21), (26, 22), (35, 16), (36, 16)])
    L.put(28, 17, '?'); L.put(29, 17, 'G')

    # 40-70 rock arch with a current tunnel under it (pushes right)
    L.fill(42, 66, 10, 19, '#')
    L.water(42, 20, 25, 5, 'right')
    E(type='enemy', kind='jellybell', x=50, y=22)
    L.coins([(45, 22), (48, 22), (53, 22), (56, 22), (60, 22), (63, 22)])
    E(type='deco', kind='coral', x=58, y=24)
    # over the arch, along the surface
    L.coins([(50, 9), (52, 9), (54, 9), (56, 9), (58, 9)])

    # 70-100 jelly garden
    for x, y in ((74, 13), (80, 18), (86, 12), (92, 19)):
        E(type='enemy', kind='jellybell', x=x, y=y)
    L.coins([(77, 15), (83, 15), (89, 15), (95, 15)])
    L.ground(96, 104, 20)
    E(type='checkpoint', id='mid', x=100, y=19)
    E(type='deco', kind='coral', x=97, y=19)

    # 105-130 the geyser shaft: an up-current carries Rishi to a high ledge
    L.fill(108, 112, 4, 21, '#')
    L.fill(118, 124, 4, 21, '#')
    L.water(113, 10, 5, 15, 'up')
    L.fill(113, 117, 4, 8, '.')
    L.coins([(114, 18), (115, 15), (116, 12), (115, 6), (116, 6)])
    # secret: the shaft's right wall is fake in one spot
    L.fill(118, 119, 12, 16, 'w')
    L.fill(120, 123, 12, 16, '.')
    L.put(121, 11, 'L')
    L.coins([(120, 15), (122, 15), (123, 14)])
    # the other way: under the rocks along the seabed
    E(type='enemy', kind='finfish', x=126, y=22)

    # 125-160 a long reef, a left-pushing current to swim against
    L.water(126, 17, 30, 4, 'left')
    L.fill(126, 155, 15, 16, '#')
    L.coins([(130, 19), (135, 19), (140, 19), (145, 19), (150, 19)])
    L.coins([(130, 12), (134, 12), (138, 12), (142, 12), (146, 12), (150, 12)])
    E(type='enemy', kind='finfish', x=134, y=12)
    E(type='enemy', kind='finfish', x=146, y=12)
    E(type='deco', kind='coral', x=140, y=24)
    E(type='checkpoint', id='late', x=166, y=24)

    # 160-196 the way up to the exit ledge
    E(type='enemy', kind='jellybell', x=172, y=16)
    E(type='enemy', kind='jellybell', x=182, y=13)
    L.coins([(176, 11), (177, 11), (186, 11), (187, 11)])
    L.ground(188, 195, 17)
    E(type='deco', kind='seaweed', x=190, y=16)
    E(type='goal', x=W - 8, y=7)
    # Phase 5 balancing: extra pressure (see tools/difficulty.mjs)
    E(type='enemy', kind='jellybell', x=75, y=14)
    E(type='enemy', kind='finfish', x=85, y=22)
    L.save(meta(2, 'Sunken Grotto', music='underwater', background='underwater'), default_out('4-2.json'))


# ===================================================================== 4-3
def level_3():
    """Current Cove: islands, strong currents and a geyser climb."""
    W, H = 240, 24
    SEA = 15          # sea surface row
    TOP = 13          # island tops (Rishi stands in row 12)
    L = Level(W, H)
    E = L.E

    def island(x0, x1, top=TOP):
        L.fill(x0, x1, top, 21, '#')

    L.ground(0, 20, TOP)
    E(type='spawn', x=3, y=12)
    E(type='sign', x=7, y=12, text='CURRENT COVE. THE STREAKS IN THE WATER SHOW WHERE IT PULLS.')
    L.put(10, 9, 'B'); L.put(11, 9, 'G'); L.put(12, 9, 'B')
    L.ground(21, W - 1, 22)                          # the cove floor
    L.water(21, SEA, W - 22, 7)

    # 21-57 islands over a right-pushing current
    L.water(21, 17, 37, 5, 'right')
    for x0 in (26, 36, 46):
        island(x0, x0 + 3)
        L.coins([(x0 + 1, 10), (x0 + 2, 10)])
    E(type='enemy', kind='grumbug', x=37, y=12)
    E(type='enemy', kind='finfish', x=32, y=19)
    E(type='enemy', kind='finfish', x=52, y=20)
    L.coins([(30, 20), (31, 20), (41, 20), (42, 20)])
    island(58, 75)                                   # big island
    E(type='checkpoint', id='mid', x=62, y=12)
    L.hline(66, 70, 9, 'B'); L.put(68, 9, 'M')
    E(type='enemy', kind='shellback', x=73, y=12)

    # 76-109 a left current guards a deep channel; piers above
    L.water(76, 16, 34, 6, 'left')
    L.hline(80, 86, 12, '=')
    L.hline(92, 98, 11, '=')
    L.hline(103, 108, 12, '=')
    E(type='enemy', kind='jellybell', x=89, y=13)
    E(type='enemy', kind='jellybell', x=100, y=14)
    L.coins([(82, 10), (84, 10), (94, 9), (96, 9), (105, 10), (107, 10)])
    L.coins([(84, 20), (90, 20), (96, 20), (102, 20)])
    island(110, 118)
    E(type='enemy', kind='boingo', x=114, y=12)

    # 119-131 the geyser: a spout of rising water lifts Rishi up high
    L.fill(124, 131, 9, 21, '#')                     # tall rock
    L.water(120, 7, 4, 15, 'up')
    L.coins([(121, 18), (122, 14), (121, 10)])
    L.fill(132, 140, 6, 7, '#')                      # sky island
    L.coins([(134, 4), (136, 4), (138, 4)])
    L.put(136, 1, 'L')                               # a 1UP way up high
    L.hline(141, 144, 9, '=')
    island(145, 160)
    E(type='checkpoint', id='late', x=150, y=12)
    E(type='enemy', kind='pricklet', x=156, y=12)

    # 161-189 the last swim, pushed along by a current
    L.water(161, 16, 29, 6, 'right')
    E(type='enemy', kind='finfish', x=170, y=19)
    E(type='enemy', kind='finfish', x=182, y=18)
    E(type='enemy', kind='jellybell', x=176, y=14)
    L.coins([(166, 17), (170, 17), (174, 17), (178, 17), (182, 17)])
    # the far shore hides a sea cave at its foot (fake rock underwater)
    island(190, W - 1)
    L.fill(190, 191, 18, 20, 'w')
    L.fill(192, 197, 18, 20, '.')
    L.water(190, 18, 8, 3)
    L.put(195, 17, 'L')
    L.coins([(192, 20), (193, 20), (196, 20), (197, 20)])
    L.put(206, 9, 'B'); L.put(207, 9, 'H'); L.put(208, 9, 'B')
    E(type='enemy', kind='shellback', x=214, y=12)
    E(type='goal', x=226, y=12)
    E(type='deco', kind='palm', x=232, y=12)
    # Phase 5 balancing: extra pressure (see tools/difficulty.mjs)
    E(type='enemy', kind='jellybell', x=45, y=18)
    E(type='enemy', kind='finfish', x=96, y=19)
    E(type='enemy', kind='shellback', x=197, y=12)
    E(type='enemy', kind='pricklet', x=219, y=12)
    L.save(meta(3, 'Current Cove'), default_out('4-3.json'))


# ===================================================================== 4-4
def level_4():
    A0, AW = 96, 38
    W, H = A0 + AW + 16, 20
    gt = 14
    L = Level(W, H)
    E = L.E
    L.ground(0, W - 1, gt)
    E(type='spawn', x=3, y=13)
    E(type='sign', x=6, y=13, text="PINCHWELL'S REEF. ITS SHELL IS HARD WHILE IT SHOOTS BUBBLES!")
    L.put(10, 10, 'B'); L.put(11, 10, 'G'); L.put(12, 10, 'B')
    lagoon(L, 18, 30, gt, 18)
    E(type='enemy', kind='finfish', x=22, y=16)
    E(type='enemy', kind='jellybell', x=27, y=15)
    L.coins([(20, 17), (21, 18), (23, 18), (24, 17), (28, 18), (29, 18)])
    E(type='enemy', kind='shellback', x=36, y=13)
    L.hline(40, 44, 10, '=')
    L.coins([(41, 8), (42, 8), (43, 8)])
    lagoon(L, 48, 62, gt, 18, None)
    L.water(48, 16, 15, 3, 'right')
    L.hline(51, 54, 11, '='); L.hline(57, 60, 11, '=')
    E(type='enemy', kind='finfish', x=55, y=17)
    L.coins([(52, 9), (53, 9), (58, 9), (59, 9)])
    # secret: a hollow rock on the beach
    L.fill(66, 71, 11, 13, '#')
    L.fill(70, 71, 12, 13, 'w')
    L.fill(67, 69, 12, 13, '.')
    L.put(68, 11, 'L')
    L.coins([(67, 13), (69, 13), (67, 9), (68, 9), (69, 9), (70, 9)])
    E(type='enemy', kind='boingo', x=76, y=13)
    L.put(80, 10, 'B'); L.put(81, 10, 'F'); L.put(82, 10, 'H'); L.put(83, 10, 'B')
    E(type='enemy', kind='grumbug', x=86, y=13)
    E(type='checkpoint', id='reef', x=89, y=13)
    E(type='sign', x=92, y=13, text='WAIT UNTIL PINCHWELL SLAMS THE SAND AND GETS STUCK, THEN STOMP!')
    arena = boss_arena(L, A0, gt, 'pinchwell', boss_x=27, aw=AW,
                       ledges=[(5, 9, 10, '='), (AW - 10, AW - 6, 10, '='), (14, 23, 7, '=')])
    A1 = A0 + AW - 1
    L.coins([(A1 + 3, 11), (A1 + 4, 10), (A1 + 5, 11)])
    E(type='goal', x=A1 + 8, y=13)
    E(type='deco', kind='palm', x=A1 + 12, y=13)
    L.save(meta(4, "Pinchwell's Reef", arena=arena), default_out('4-4.json'))


if __name__ == '__main__':
    level_1()
    level_2()
    level_3()
    level_4()
