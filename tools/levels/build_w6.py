"""Builds World 6, FROST MOUNTAINS (src/levels/world6/6-1 .. 6-4).

Mechanics: slippery ice ('k': Rishi speeds up and stops slowly, and skids),
wind (level "wind": {speed, period, duty} - gusts push him, with calm gaps
announced by snow flurries) and falling ice (icicles that drop when he walks
underneath). 6-4 ends with FROSTFANG, the ice wolf.

Run:  python3 tools/levels/build_w6.py   then  npm run validate:levels -- world6
"""
from levelkit import Level, default_out, boss_arena


def meta(n, name, music='snow', **extra):
    m = {"id": f"6-{n}", "world": 6, "level": n, "name": name, "theme": "snow", "music": music, "legend": {}}
    m.update(extra)
    return m


def ice(L, x0, x1, y):
    L.hline(x0, x1, y, 'k')


# ===================================================================== 6-1
def level_1():
    W, H, GT = 230, 20, 16
    L = Level(W, H)
    E = L.E
    L.ground(0, W - 1, GT)
    E(type='spawn', x=3, y=15)
    E(type='sign', x=6, y=15, text='FROST MOUNTAINS. ICE IS SLIPPERY: SLOW DOWN EARLY!')
    E(type='deco', kind='pine', x=1, y=15)
    L.put(10, 12, '?'); L.put(11, 12, 'B'); L.put(12, 12, 'G'); L.put(13, 12, 'B')
    ice(L, 16, 34, GT)
    E(type='enemy', kind='grumbug', x=24, y=15)
    L.coins([(18, 13), (20, 13), (22, 13), (26, 13), (28, 13), (30, 13)])
    E(type='deco', kind='snowbush', x=37, y=15)

    # 38-56 an icy gap: the take-off is slippery
    L.fill(40, 45, GT, H - 1, '.')
    ice(L, 36, 39, GT)
    L.coins([(41, 12), (42, 11), (43, 11), (44, 12)])
    x = L.hill(48, GT, 3, 6)                         # snowy hill 48..59
    ice(L, 51, 56, GT - 3)
    E(type='enemy', kind='pricklet', x=54, y=12)
    L.coins([(51, 11), (53, 11), (55, 11)])

    # 60-90 an overhang with icicles
    L.fill(64, 84, 3, 9, '#')
    for x in (67, 71, 75, 79):
        E(type='enemy', kind='stalactite', x=x, y=10)
    L.coins([(69, 14), (73, 14), (77, 14), (81, 14)])
    E(type='enemy', kind='shellback', x=88, y=15)
    E(type='checkpoint', id='mid', x=92, y=15)

    # 95-130 ice steps and a frozen pond
    L.fill(98, 101, 13, 15, '#'); ice(L, 98, 101, 13)
    L.fill(102, 105, 10, 15, '#'); ice(L, 102, 105, 10)
    L.fill(106, 109, 13, 15, '#'); ice(L, 106, 109, 13)
    L.put(103, 6, 'M')
    L.coins([(99, 11), (100, 11), (103, 8), (104, 8), (107, 11), (108, 11)])
    ice(L, 112, 130, GT)
    E(type='enemy', kind='boingo', x=118, y=15)
    E(type='enemy', kind='grumbug', x=126, y=15)
    # secret: a snow drift that is not solid
    L.fill(132, 138, 12, 15, '#')
    L.fill(132, 133, 13, 15, 'w')
    L.fill(134, 137, 13, 15, '.')
    L.put(135, 12, 'L')
    L.coins([(134, 15), (136, 15), (137, 15), (133, 10), (135, 10), (137, 10)])

    # 140-170 a slippery bridge with icicles over it
    L.fill(142, 166, GT, H - 1, '.')
    ice(L, 144, 164, 13)
    L.fill(144, 164, 3, 5, '#')
    for x in (148, 154, 160):
        E(type='enemy', kind='stalactite', x=x, y=6)
    L.coins([(146, 11), (150, 11), (152, 11), (156, 11), (158, 11), (162, 11)])
    L.hline(142, 143, 13, '=')
    L.hline(165, 166, 13, '=')
    E(type='checkpoint', id='late', x=172, y=15)

    # 175-215 the last hill and the lodge
    x = L.hill(178, GT, 2, 8)
    E(type='enemy', kind='nutling', x=186, y=13)
    L.put(190, 10, 'B'); L.put(191, 10, 'H'); L.put(192, 10, 'B')
    ice(L, 194, 205, GT)
    E(type='enemy', kind='pricklet', x=200, y=15)
    E(type='goal', x=214, y=15)
    E(type='deco', kind='pine', x=220, y=15)
    # Phase 5 balancing: extra pressure (see tools/difficulty.mjs)
    E(type='enemy', kind='grumbug', x=34, y=15)
    E(type='enemy', kind='boingo', x=204, y=15)
    E(type='enemy', kind='pricklet', x=114, y=15)
    E(type='enemy', kind='buzzwing', x=176, y=11)
    L.save(meta(1, 'Snowy Slopes'), default_out('6-1.json'))


# ===================================================================== 6-2
def level_2():
    """Windy Ridge: gusts blow against Rishi along a high mountain ridge."""
    W, H, GT = 240, 22, 16
    L = Level(W, H)
    E = L.E
    L.ground(0, 26, GT)
    E(type='spawn', x=3, y=15)
    E(type='sign', x=6, y=15, text='WINDY RIDGE. WHEN THE SNOW FLURRIES START, A GUST IS COMING!')
    L.put(10, 12, 'B'); L.put(11, 12, 'G'); L.put(12, 12, 'B')
    E(type='deco', kind='pine', x=18, y=15)
    E(type='enemy', kind='grumbug', x=22, y=15)

    # 27-70 ridge pillars over a bottomless valley
    tops = [(28, 15), (33, 14), (38, 13), (44, 13), (50, 14), (56, 13), (62, 12)]
    for x0, top in tops:
        L.fill(x0, x0 + 2, top, H - 1, '#')
        L.coins([(x0 + 1, top - 3)])
    E(type='enemy', kind='buzzwing', x=47, y=9)
    L.ground(66, 100, 12)
    E(type='enemy', kind='pricklet', x=74, y=11)
    ice(L, 78, 88, 12)
    L.coins([(79, 9), (81, 9), (83, 9), (85, 9), (87, 9)])
    E(type='checkpoint', id='mid', x=96, y=11)

    # 101-140 moving platforms across a windy gorge
    E(type='platform', path='h', x=102, y=12, w=3, range=4, period=3.4)
    E(type='platform', path='v', x=112, y=8, w=2, range=5, period=3.0)
    E(type='platform', path='h', x=117, y=11, w=3, range=5, period=3.8)
    L.coins([(103, 10), (104, 10), (112, 6), (113, 6), (119, 9), (120, 9)])
    L.ground(127, 160, 13)
    E(type='enemy', kind='boingo', x=134, y=12)
    # secret: a snow cave under the ledge, through a soft patch of snow
    L.fill(142, 143, 13, 15, 'w')
    L.fill(144, 152, 14, 15, '.')
    L.coins([(144, 15), (145, 15), (146, 15), (148, 15), (149, 15), (150, 15)])
    L.put(147, 13, 'L')
    E(type='enemy', kind='nutling', x=156, y=12)
    E(type='checkpoint', id='late', x=158, y=12)

    # 161-200 icy steps down the far side
    for i, x0 in enumerate(range(162, 192, 6)):
        L.fill(x0, x0 + 3, 14 + i % 2, H - 1, '#')
        ice(L, x0, x0 + 3, 14 + i % 2)
        L.coins([(x0 + 1, 11 + i % 2), (x0 + 2, 11 + i % 2)])
    E(type='enemy', kind='buzzwing', x=176, y=10)
    L.ground(192, W - 1, GT)
    L.put(200, 12, 'B'); L.put(201, 12, 'H'); L.put(202, 12, 'B')
    E(type='enemy', kind='shellback', x=208, y=15)
    E(type='goal', x=224, y=15)
    E(type='deco', kind='pine', x=230, y=15)
    L.save(meta(2, 'Windy Ridge', wind={"speed": -55, "period": 5.5, "duty": 0.4}), default_out('6-2.json'))


# ===================================================================== 6-3
def level_3():
    """Frozen Caverns: icicles, ice floors and frosty bats underground."""
    W, H, GT = 250, 20, 16
    L = Level(W, H)
    E = L.E
    L.ceiling(0, W - 1, 4)
    L.ground(0, W - 1, GT)
    E(type='spawn', x=3, y=15)
    E(type='sign', x=6, y=15, text='FROZEN CAVERNS. LOOK UP FOR ICICLES, LOOK DOWN FOR ICE.')
    L.put(10, 12, 'B'); L.put(11, 12, 'G'); L.put(12, 12, 'B')
    L.ceiling(16, 30, 7)
    for x in (18, 22, 26):
        E(type='enemy', kind='stalactite', x=x, y=8)
    ice(L, 16, 30, GT)
    L.coins([(20, 14), (24, 14), (28, 14)])

    # 32-60 an ice slide down into a pit-studded hall
    L.fill(34, 37, GT, H - 1, '.')
    L.fill(43, 46, GT, H - 1, '.')
    ice(L, 38, 42, GT)
    E(type='enemy', kind='crystalbat', x=40, y=5)
    L.coins([(35, 12), (36, 12), (44, 12), (45, 12)])
    L.fill(50, 54, 13, 15, 'K')
    L.coins([(51, 11), (52, 11), (53, 11)])
    E(type='enemy', kind='grumbug', x=58, y=15)

    # 62-100 a frozen lake under a low roof, icicles over the ice
    L.ceiling(62, 96, 8)
    ice(L, 62, 96, GT)
    for x in (66, 72, 78, 84, 90):
        E(type='enemy', kind='stalactite', x=x, y=9)
    E(type='enemy', kind='shellback', x=82, y=15)
    L.coins([(64 + 3 * i, 15) for i in range(11)])
    E(type='checkpoint', id='mid', x=100, y=15)

    # 104-150 crystal climb with bats; secret frozen chamber
    L.fill(106, 108, 13, 15, 'K')
    L.fill(110, 112, 10, 15, 'K')
    L.hline(114, 120, 10, '=')
    L.fill(122, 124, 10, 15, 'K')
    E(type='enemy', kind='crystalbat', x=117, y=5)
    E(type='enemy', kind='crystalbat', x=128, y=5)
    L.coins([(107, 11), (111, 8), (115, 8), (117, 8), (119, 8), (123, 8)])
    L.fill(127, 128, 13, 15, 'K')                    # a step up onto the block
    L.fill(130, 142, 11, 15, 'K')
    L.fill(130, 131, 13, 15, 'w')
    L.fill(132, 141, 13, 15, '.')
    L.put(136, 12, 'L')
    L.coins([(132, 15), (133, 15), (134, 15), (135, 15), (137, 15), (138, 15), (139, 15), (140, 15)])
    L.coins([(132, 9), (135, 9), (138, 9), (141, 9)])
    E(type='enemy', kind='pricklet', x=146, y=15)

    # 150-200 moving ice floes over freezing water... er, a deep chasm
    L.fill(152, 182, GT, H - 1, '.')
    E(type='platform', path='h', x=153, y=13, w=3, range=5, period=3.2)
    E(type='platform', path='v', x=163, y=9, w=2, range=5, period=2.8)
    E(type='platform', path='h', x=168, y=13, w=3, range=9, period=4.2)
    E(type='enemy', kind='stalactite', x=168, y=5)
    E(type='enemy', kind='stalactite', x=178, y=5)
    L.coins([(154, 11), (155, 11), (163, 7), (164, 7), (170, 11), (171, 11), (176, 11)])
    E(type='checkpoint', id='late', x=190, y=15)

    # 192-240 out into the light
    ice(L, 194, 210, GT)
    E(type='enemy', kind='grumbug', x=200, y=15)
    E(type='enemy', kind='grumbug', x=206, y=15)
    L.put(214, 12, 'B'); L.put(215, 12, 'H'); L.put(216, 12, 'B')
    E(type='goal', x=232, y=15)
    E(type='deco', kind='pine', x=238, y=15)
    # Phase 5 balancing: extra pressure (see tools/difficulty.mjs)
    E(type='enemy', kind='grumbug', x=94, y=15)
    E(type='enemy', kind='pricklet', x=220, y=15)
    E(type='enemy', kind='pricklet', x=70, y=15)
    E(type='enemy', kind='boingo', x=212, y=15)
    L.save(meta(3, 'Frozen Caverns'), default_out('6-3.json'))


# ===================================================================== 6-4
def level_4():
    A0, AW = 96, 38
    W, H = A0 + AW + 16, 18
    gt = 14
    L = Level(W, H)
    E = L.E
    L.ground(0, W - 1, gt)
    E(type='spawn', x=3, y=13)
    E(type='sign', x=6, y=13, text="FROSTFANG'S PEAK. THE ICE WOLF CHARGES ACROSS THE ICE!")
    L.put(10, 10, 'B'); L.put(11, 10, 'G'); L.put(12, 10, 'B')
    ice(L, 16, 28, gt)
    E(type='enemy', kind='grumbug', x=24, y=13)
    L.fill(31, 35, gt, H - 1, '.')
    L.coins([(32, 10), (33, 9), (34, 10)])
    L.fill(38, 46, 2, 7, '#')
    for x in (40, 44):
        E(type='enemy', kind='stalactite', x=x, y=8)
    L.coins([(39, 12), (41, 12), (43, 12), (45, 12)])
    x = L.hill(50, gt, 2, 5)
    E(type='enemy', kind='pricklet', x=54, y=11)
    L.coins([(52, 10), (54, 9), (56, 10)])
    # secret: a hollow snowman-sized drift
    L.fill(62, 67, 11, 13, '#')
    L.fill(66, 67, 12, 13, 'w')
    L.fill(63, 65, 12, 13, '.')
    L.put(64, 11, 'L')
    L.coins([(63, 13), (65, 13), (63, 9), (64, 9), (65, 9), (66, 9)])
    ice(L, 70, 80, gt)
    E(type='enemy', kind='shellback', x=74, y=13)
    E(type='enemy', kind='boingo', x=79, y=13)
    L.put(82, 10, 'B'); L.put(83, 10, 'F'); L.put(84, 10, 'H'); L.put(85, 10, 'B')
    L.coins([(72, 11), (73, 11), (76, 11), (77, 11)])
    E(type='checkpoint', id='peak', x=89, y=13)
    E(type='sign', x=92, y=13, text='FROSTFANG CANNOT STOP ON ICE. DODGE, AND IT HITS THE WALL!')
    arena = boss_arena(L, A0, gt, 'frostfang', boss_x=27, aw=AW,
                       ledges=[(5, 9, 10, '='), (AW - 10, AW - 6, 10, '='), (14, 23, 7, '=')])
    ice(L, A0 + 10, A0 + AW - 11, gt)
    A1 = A0 + AW - 1
    L.coins([(A1 + 3, 11), (A1 + 4, 10), (A1 + 5, 11)])
    E(type='goal', x=A1 + 8, y=13)
    E(type='deco', kind='pine', x=A1 + 12, y=13)
    L.save(meta(4, "Frostfang's Peak", arena=arena), default_out('6-4.json'))


if __name__ == '__main__':
    level_1()
    level_2()
    level_3()
    level_4()
