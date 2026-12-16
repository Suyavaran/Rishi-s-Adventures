"""Builds World 2, CRYSTAL CAVERNS (src/levels/world2/2-1 .. 2-4).

Mechanics introduced here: moving platforms over chasms, hidden tunnels
(fake walls 'w' that Rishi walks through), falling rocks (stalactites that
drop when he walks under them), swooping crystal bats and crystal pillars.
Difficulty rises from 2-1 to 2-3; 2-4 ends with GEODON, the crystal golem.

Run:  python3 tools/levels/build_w2.py   then  npm run validate:levels -- world2
"""
from levelkit import Level, default_out, boss_arena

H = 20
GT = 16            # ground top row; Rishi stands in row 15


def cave_roof(L, x0, x1, bottom=2):
    L.ceiling(x0, x1, bottom)


def dip(L, x0, x1, bottom):
    """Lower the cave ceiling over x0..x1 down to row `bottom`."""
    L.ceiling(x0, x1, bottom)


def meta(n, name, music='cave', **extra):
    m = {"id": f"2-{n}", "world": 2, "level": n, "name": name, "theme": "cave", "music": music, "legend": {}}
    m.update(extra)
    return m


# ===================================================================== 2-1
def level_1():
    W = 210
    L = Level(W, H)
    E = L.E
    cave_roof(L, 0, W - 1, 4)

    # 0-26 entrance hall
    L.ground(0, 26, GT)
    E(type='spawn', x=3, y=15)
    E(type='sign', x=6, y=15, text='CRYSTAL CAVERNS. WATCH THE CEILING FOR FALLING ROCKS!')
    E(type='deco', kind='crystals', x=1, y=15)
    L.put(10, 12, '?'); L.put(11, 12, 'B'); L.put(12, 12, 'G'); L.put(13, 12, 'B')
    dip(L, 17, 19, 6)
    E(type='enemy', kind='stalactite', x=18, y=7)
    L.coins([(16, 14), (20, 14), (21, 14)])
    E(type='enemy', kind='grumbug', x=24, y=15)

    # 27-31 first chasm with a sliding platform
    E(type='platform', path='h', x=27, y=14, w=2, range=3, period=3.0)
    L.coins([(28, 11), (29, 11), (30, 11)])

    # 32-70 crystal hall
    L.ground(32, 70, GT)
    L.vline(38, 14, 15, 'K')
    L.vline(39, 14, 15, 'K')
    E(type='deco', kind='stalagmite', x=35, y=15)
    dip(L, 42, 50, 7)
    E(type='enemy', kind='crystalbat', x=46, y=8)
    L.coins([(43, 13), (44, 13), (45, 13), (47, 13), (48, 13), (49, 13)])
    L.vline(54, 13, 15, 'K')
    L.vline(55, 13, 15, 'K')
    L.hline(57, 60, 12, 'B'); L.put(58, 12, '?'); L.put(59, 12, 'M')
    E(type='enemy', kind='grumbug', x=62, y=15)
    E(type='deco', kind='crystals', x=66, y=15)

    # 71-75 chasm (vertical platform)
    E(type='platform', path='v', x=72, y=11, w=2, range=4, period=3.2)
    L.coins([(72, 9), (73, 9)])

    # 76-120 secret wall + checkpoint
    L.ground(76, 120, GT)
    E(type='checkpoint', id='mid', x=79, y=15)
    E(type='sign', x=82, y=15, text='THAT CRYSTAL WALL LOOKS CRACKED...')
    # a crystal wall (top row 11) with a hidden pocket behind its fake front
    L.fill(86, 94, 11, 15, 'K')
    L.fill(86, 89, 13, 15, 'w')        # walk through ...
    L.fill(90, 94, 13, 15, '.')        # ... into a hidden pocket
    L.put(92, 12, 'L')                 # 1UP in the pocket's roof
    L.coins([(90, 15), (91, 15), (93, 15), (94, 15)])
    L.vline(95, 13, 15, 'K')           # pocket back wall
    # the normal way: over the wall
    L.hline(83, 85, 12, '=')
    L.coins([(87, 9), (89, 9), (91, 9), (93, 9)])
    L.hline(96, 98, 12, '=')
    dip(L, 100, 104, 6)
    E(type='enemy', kind='stalactite', x=101, y=7)
    E(type='enemy', kind='stalactite', x=103, y=7)
    E(type='enemy', kind='shellback', x=110, y=15)
    E(type='enemy', kind='buzzwing', x=116, y=11)

    # 121-140 a long chasm crossed on moving platforms
    E(type='platform', path='h', x=121, y=13, w=2, range=4, period=3.4)
    E(type='platform', path='h', x=129, y=12, w=2, range=4, period=3.0)
    L.coins([(124, 10), (125, 10), (132, 9), (133, 9)])

    # 137-196 final hall
    L.ground(137, 196, GT)
    L.vline(146, 14, 15, 'K')
    dip(L, 150, 160, 7)
    E(type='enemy', kind='crystalbat', x=153, y=8)
    E(type='enemy', kind='crystalbat', x=158, y=8)
    L.put(164, 12, 'B'); L.put(165, 12, 'H'); L.put(166, 12, 'B')
    E(type='enemy', kind='pricklet', x=170, y=15)
    L.coins([(175, 13), (176, 12), (177, 12), (178, 13)])
    dip(L, 180, 182, 6)
    E(type='enemy', kind='stalactite', x=181, y=7)
    E(type='checkpoint', id='late', x=172, y=15)
    E(type='goal', x=190, y=15)
    E(type='deco', kind='crystals', x=194, y=15)
    L.ground(197, W - 1, GT)
    L.ceiling(205, W - 1, 15, 'S')

    L.save(meta(1, 'Glimmer Grotto'), default_out('2-1.json'))


# ===================================================================== 2-2
def level_2():
    """Hidden tunnels: the main route dips under the cave floor twice."""
    W = 230
    L = Level(W, H)
    E = L.E
    cave_roof(L, 0, W - 1, 4)

    L.ground(0, 30, GT)
    E(type='spawn', x=3, y=15)
    E(type='sign', x=6, y=15, text='SOME WALLS DOWN HERE ARE NOT REALLY WALLS.')
    L.put(11, 12, 'B'); L.put(12, 12, 'G'); L.put(13, 12, 'B')
    E(type='enemy', kind='grumbug', x=20, y=15)
    E(type='enemy', kind='grumbug', x=24, y=15)
    L.coins([(16, 13), (17, 13), (18, 13)])

    # 31-60 a raised crystal ridge with a stalactite gallery under a low roof
    L.ground(31, 60, 13)
    dip(L, 36, 56, 6)
    for x in (39, 43, 47, 51):
        E(type='enemy', kind='stalactite', x=x, y=7)
    L.coins([(38, 11), (42, 11), (46, 11), (50, 11), (54, 11)])

    # 61-66 drop back down; under the ridge's far side is a fake wall
    L.ground(61, 95, GT)
    E(type='enemy', kind='moundmole', x=68, y=15)
    L.hline(72, 76, 12, 'B'); L.put(74, 12, '?')
    L.put(73, 8, 'i')                                 # hidden coin block
    E(type='enemy', kind='crystalbat', x=82, y=5)
    E(type='checkpoint', id='mid', x=90, y=15)

    # 96-140: a chasm; the obvious route is circle platforms, the secret
    # route is a tunnel through the cliff below
    E(type='platform', path='circle', x=100, y=11, w=2, range=2, period=4.0)
    E(type='platform', path='circle', x=108, y=11, w=2, range=2, period=4.0)
    E(type='platform', path='h', x=114, y=12, w=2, range=4, period=3.0)
    L.coins([(100, 8), (101, 8), (108, 8), (109, 8)])
    L.ground(122, 160, GT)
    # the far cliff (top row 12) hides a tunnel, entered from its right side
    L.fill(122, 133, 12, 15, '#')
    L.fill(124, 131, 14, 15, '.')
    L.fill(132, 133, 14, 15, 'w')
    L.coins([(124, 15), (125, 15), (126, 15), (127, 15), (128, 15), (129, 15)])
    L.put(130, 13, 'L')
    E(type='enemy', kind='shellback', x=140, y=15)
    E(type='enemy', kind='buzzwing', x=146, y=11)
    dip(L, 150, 156, 7)
    E(type='enemy', kind='stalactite', x=152, y=8)
    E(type='enemy', kind='stalactite', x=154, y=8)

    # 161-180 shaft with vertical lifts
    E(type='platform', path='v', x=163, y=10, w=2, range=5, period=3.4)
    E(type='platform', path='v', x=169, y=8, w=2, range=5, period=3.0)
    L.coins([(163, 8), (164, 8), (169, 6), (170, 6)])
    L.ground(175, W - 1, GT)
    E(type='checkpoint', id='late', x=178, y=15)
    L.vline(184, 14, 15, 'K'); L.vline(185, 13, 15, 'K')
    E(type='enemy', kind='pricklet', x=190, y=15)
    dip(L, 194, 204, 7)
    E(type='enemy', kind='crystalbat', x=196, y=8)
    E(type='enemy', kind='crystalbat', x=202, y=8)
    L.put(207, 12, 'B'); L.put(208, 12, 'F'); L.put(209, 12, 'B')
    E(type='goal', x=218, y=15)
    E(type='deco', kind='crystals', x=222, y=15)
    L.ceiling(226, W - 1, 15, 'S')

    L.save(meta(2, 'Hollow Halls'), default_out('2-2.json'))


# ===================================================================== 2-3
def level_3():
    """A deep mine: lots of platforms over bottomless shafts, rock showers."""
    W = 240
    L = Level(W, H)
    E = L.E
    cave_roof(L, 0, W - 1, 4)

    L.ground(0, 22, GT)
    E(type='spawn', x=3, y=15)
    E(type='sign', x=6, y=15, text='THE DEEP MINE. MIND THE GAPS!')
    L.put(10, 12, 'B'); L.put(11, 12, 'G'); L.put(12, 12, 'B')
    L.vline(17, 14, 15, 'K')
    E(type='enemy', kind='boingo', x=20, y=15)

    # 23-48: four little islands with stalactites above them
    for i, x in enumerate((24, 31, 38, 45)):
        L.ground(x, x + 2, GT)
        dip(L, x, x + 2, 6)
        if i % 2 == 0:
            E(type='enemy', kind='stalactite', x=x + 1, y=7)
        L.coins([(x + 1, 12)])
    L.coins([(28, 12), (35, 12), (42, 12)])

    # 49-80 mine floor with cart-track planks and a moundmole patch
    L.ground(49, 80, GT)
    L.hline(54, 60, 13, '=')
    L.hline(64, 70, 11, '=')
    L.coins([(55, 12), (57, 12), (59, 12), (65, 10), (67, 10), (69, 10)])
    E(type='enemy', kind='moundmole', x=58, y=15)
    E(type='enemy', kind='moundmole', x=72, y=15)
    L.put(66, 6, 'Z')                 # speed shoes high up
    E(type='checkpoint', id='mid', x=77, y=15)

    # 81-120: a long shaft crossed on alternating lifts
    E(type='platform', path='h', x=82, y=13, w=2, range=5, period=3.2)
    E(type='platform', path='v', x=91, y=9, w=2, range=5, period=2.8)
    E(type='platform', path='h', x=96, y=12, w=2, range=6, period=3.6)
    E(type='platform', path='fall', x=105, y=12, w=2)
    E(type='platform', path='fall', x=110, y=11, w=2)
    E(type='platform', path='fall', x=115, y=12, w=2)
    L.coins([(84, 10), (85, 10), (91, 7), (92, 7), (99, 9), (100, 9), (105, 10), (110, 9), (115, 10)])
    dip(L, 100, 116, 5)
    E(type='enemy', kind='crystalbat', x=104, y=6)

    # 119-160 crystal maze: high road and low road
    L.ground(119, 160, GT)
    L.fill(126, 150, 11, 11, 'K')                     # a crystal shelf
    L.fill(126, 127, 12, 13, 'K')
    L.fill(149, 150, 12, 13, 'K')
    L.fill(126, 127, 14, 15, 'w')                     # hidden door into the low road
    L.fill(149, 150, 14, 15, 'w')
    L.coins([(130 + 2 * i, 15) for i in range(9)])
    L.put(138, 12, 'L')
    E(type='enemy', kind='grumbug', x=135, y=10)
    E(type='enemy', kind='pricklet', x=143, y=10)
    L.hline(121, 124, 12, '=')
    L.coins([(130, 9), (134, 9), (138, 8), (142, 9), (146, 9)])
    E(type='enemy', kind='shellback', x=155, y=15)
    E(type='checkpoint', id='late', x=158, y=15)

    # 161-200: rockfall corridor under a low roof
    L.ground(161, 200, GT)
    dip(L, 164, 196, 7)
    for x in (167, 170, 175, 179, 183, 188, 192):
        E(type='enemy', kind='stalactite', x=x, y=8)
    L.coins([(166, 14), (173, 14), (181, 14), (186, 14), (194, 14)])
    L.put(177, 12, 'H')

    # 201-208 the last gap and the exit
    E(type='platform', path='h', x=201, y=13, w=2, range=3, period=2.6)
    L.ground(208, W - 1, GT)
    E(type='enemy', kind='crystalbat', x=214, y=5)
    E(type='goal', x=226, y=15)
    E(type='deco', kind='crystals', x=230, y=15)
    L.ceiling(236, W - 1, 15, 'S')

    L.save(meta(3, 'Deep Mine Shafts'), default_out('2-3.json'))


# ===================================================================== 2-4
def level_4():
    A0 = 96
    AW = 38
    W, Hh = A0 + AW + 16, 18
    gt = 14
    L = Level(W, Hh)
    E = L.E
    L.ceiling(0, W - 1, 1)

    L.ground(0, 24, gt)
    E(type='spawn', x=3, y=13)
    E(type='sign', x=6, y=13, text="GEODON'S GEODE. IT GUARDS THE WAY OUT!")
    L.put(10, 10, 'B'); L.put(11, 10, 'G'); L.put(12, 10, 'B')
    L.ceiling(16, 20, 5)
    E(type='enemy', kind='stalactite', x=18, y=6)
    E(type='enemy', kind='grumbug', x=22, y=13)
    E(type='platform', path='h', x=25, y=12, w=2, range=3, period=2.8)
    L.ground(31, 60, gt)
    L.vline(36, 12, 13, 'K')
    L.ceiling(40, 52, 5)
    E(type='enemy', kind='crystalbat', x=43, y=6)
    E(type='enemy', kind='crystalbat', x=49, y=6)
    # a crystal block (top row 9) with a hidden pocket and a 1UP
    L.hline(52, 54, 11, '=')
    L.fill(56, 60, 9, 13, 'K')
    L.fill(56, 57, 12, 13, 'w')
    L.fill(58, 59, 12, 13, '.')
    L.put(58, 11, 'L')
    L.coins([(52, 9), (53, 9), (57, 7), (58, 7), (59, 7)])
    E(type='platform', path='v', x=62, y=8, w=2, range=5, period=3.0)
    L.ground(66, W - 1, gt)
    L.put(72, 10, 'B'); L.put(73, 10, 'F'); L.put(74, 10, 'H'); L.put(75, 10, 'B')
    E(type='enemy', kind='shellback', x=80, y=13)
    E(type='enemy', kind='moundmole', x=70, y=13)
    L.coins([(14, 12), (15, 12), (26, 9), (27, 9), (28, 9), (33, 11), (34, 11), (44, 12), (45, 12), (46, 12), (47, 12),
             (62, 6), (63, 6), (77, 11), (78, 11), (79, 11), (83, 12), (84, 12)])
    E(type='checkpoint', id='geode', x=88, y=13)
    E(type='sign', x=91, y=13, text='GEODON CURLS UP WHEN IT ATTACKS. STOMP IT WHEN IT IS TIRED!')

    arena = boss_arena(L, A0, gt, 'geodon', boss_x=27, aw=AW,
                       ledges=[(6, 10, 10, '='), (AW - 11, AW - 7, 10, '='), (15, 22, 7, '=')], pillar_ch='K')
    A1 = A0 + AW - 1
    L.coins([(A1 + 3, 11), (A1 + 4, 10), (A1 + 5, 11)])
    E(type='goal', x=A1 + 8, y=13)
    E(type='deco', kind='crystals', x=A1 + 12, y=13)
    L.save(meta(4, "Geodon's Geode", arena=arena), default_out('2-4.json'))


if __name__ == '__main__':
    level_1()
    level_2()
    level_3()
    level_4()
