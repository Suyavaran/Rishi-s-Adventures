"""Builds World 7, SKY ISLANDS (src/levels/world7/7-1 .. 7-4).

Mechanics: floating islands over a bottomless sky, cloud platforms ('n',
one-way), moving and falling platforms, springs, gliding (golden cape gems
'C': hold JUMP in the air to float down slowly - always optional, every
level can be finished without it) and vertical exploration (7-2 climbs into
the clouds). 7-3 adds storm gusts. 7-4 ends with STORMBEAK, the thunderbird.

Run:  python3 tools/levels/build_w7.py   then  npm run validate:levels -- world7
"""
from levelkit import Level, default_out, boss_arena


def meta(n, name, music='sky', **extra):
    m = {"id": f"7-{n}", "world": 7, "level": n, "name": name, "theme": "sky", "music": music, "legend": {}}
    m.update(extra)
    return m


def isle(L, x0, x1, top, depth=3):
    """A floating island: grassy top row `top`, `depth` rows thick."""
    L.fill(x0, x1, top, min(L.h - 1, top + depth - 1), '#')


def cloud(L, x0, x1, y):
    L.hline(x0, x1, y, 'n')


# ===================================================================== 7-1
def level_1():
    W, H = 240, 22
    L = Level(W, H)
    E = L.E
    isle(L, 0, 22, 15, 5)
    E(type='spawn', x=3, y=14)
    E(type='sign', x=6, y=14, text='SKY ISLANDS! THE CAPE LETS YOU GLIDE: HOLD JUMP WHILE FALLING.')
    E(type='deco', kind='cloudpuff', x=1, y=14)
    L.put(10, 11, '?'); L.put(11, 11, 'C'); L.put(12, 11, '?')
    E(type='enemy', kind='grumbug', x=19, y=14)

    # 23-60 cloud steps and a first gap
    cloud(L, 25, 28, 14)
    cloud(L, 31, 34, 12)
    cloud(L, 37, 40, 14)
    L.coins([(26, 12), (27, 12), (32, 10), (33, 10), (38, 12), (39, 12)])
    isle(L, 43, 58, 15)
    E(type='enemy', kind='boingo', x=50, y=14)
    E(type='spring', x=56, y=14)
    cloud(L, 52, 60, 5)                              # high clouds (spring)
    L.coins([(53, 3), (55, 3), (57, 3), (59, 3)])
    L.put(56, 1, 'L')

    # 61-90 moving platforms
    E(type='platform', path='h', x=61, y=14, w=3, range=5, period=3.4)
    E(type='platform', path='circle', x=75, y=11, w=2, range=3, period=4.4)
    L.coins([(63, 12), (64, 12), (74, 6), (75, 6)])
    isle(L, 82, 104, 14)
    E(type='checkpoint', id='mid', x=86, y=13)
    E(type='enemy', kind='buzzwing', x=94, y=9)
    L.hline(92, 96, 10, 'B'); L.put(94, 10, 'M')
    E(type='enemy', kind='shellback', x=100, y=13)

    # 105-140 a big gap with small clouds and buzzing bugs
    for i, (x0, y) in enumerate(((107, 13), (113, 11), (119, 13), (125, 11), (131, 13))):
        cloud(L, x0, x0 + 2, y)
        L.coins([(x0 + 1, y - 2)])
    E(type='enemy', kind='buzzwing', x=116, y=7)
    E(type='enemy', kind='buzzwing', x=128, y=7)
    isle(L, 136, 160, 14)
    # secret: a cloud bank that is not solid on its left side
    L.fill(146, 152, 10, 13, '#')
    L.fill(146, 147, 11, 13, 'w')
    L.fill(148, 151, 11, 13, '.')
    L.put(150, 10, 'L')
    L.coins([(148, 13), (149, 13), (151, 13)])
    L.coins([(147, 8), (149, 8), (151, 8)])
    E(type='enemy', kind='pricklet', x=156, y=13)
    E(type='checkpoint', id='late', x=159, y=13)

    # 161-200 falling platforms and the last islands
    for x0, y in ((163, 13), (168, 12), (173, 13), (178, 12)):
        E(type='platform', path='fall', x=x0, y=y, w=2)
        L.coins([(x0, y - 2), (x0 + 1, y - 2)])
    isle(L, 183, 196, 13)
    E(type='enemy', kind='boingo', x=190, y=12)
    L.put(188, 9, 'B'); L.put(189, 9, 'H'); L.put(190, 9, 'B')
    cloud(L, 198, 202, 13)
    isle(L, 205, W - 1, 14, 8)
    E(type='goal', x=222, y=13)
    E(type='deco', kind='cloudpuff', x=228, y=13)
    L.save(meta(1, 'Cloud Hop'), default_out('7-1.json'))


# ===================================================================== 7-2
def level_2():
    """Skyward Climb: up through the clouds to the sky garden."""
    W, H = 150, 50
    L = Level(W, H)
    E = L.E
    isle(L, 0, 26, 45, 5)
    E(type='spawn', x=3, y=44)
    E(type='sign', x=6, y=44, text='SKYWARD CLIMB. UP, UP AND AWAY!')
    L.put(10, 41, 'B'); L.put(11, 41, 'G'); L.put(12, 41, 'B')
    E(type='enemy', kind='grumbug', x=20, y=44)
    # a zig-zag of clouds, platforms and small islands, rising to the right
    steps = [
        ('n', 26, 30, 42), ('n', 20, 24, 39), ('n', 27, 31, 36), ('isle', 34, 42, 34),
        ('n', 45, 49, 31), ('n', 39, 43, 28), ('isle', 46, 56, 25),
        ('n', 59, 63, 22), ('n', 53, 57, 19), ('n', 60, 64, 16), ('isle', 66, 78, 14),
    ]
    for kind, x0, x1, y in steps:
        if kind == 'n':
            cloud(L, x0, x1, y)
        else:
            isle(L, x0, x1, y, 2)
        L.coins([(x0 + 1, y - 2), (x1 - 1, y - 2)])
    E(type='enemy', kind='boingo', x=38, y=33)
    E(type='enemy', kind='buzzwing', x=36, y=26)
    E(type='checkpoint', id='mid', x=51, y=24)
    E(type='enemy', kind='nutling', x=54, y=24)
    E(type='enemy', kind='buzzwing', x=58, y=12)
    E(type='spring', x=76, y=13)
    cloud(L, 70, 80, 4)
    L.coins([(71, 2), (73, 2), (75, 2), (77, 2), (79, 2)])
    L.put(74, 0, 'L')
    # a vertical lift and the sky garden
    E(type='platform', path='v', x=83, y=9, w=3, range=6, period=3.6)
    isle(L, 86, 112, 10, 6)
    E(type='checkpoint', id='late', x=90, y=9)
    E(type='enemy', kind='shellback', x=98, y=9)
    L.put(102, 6, 'B'); L.put(103, 6, 'H'); L.put(104, 6, 'B')
    # secret: ride the lift to the bottom and walk into the garden's side
    L.fill(86, 87, 13, 14, 'w')
    L.fill(88, 92, 13, 14, '.')
    L.put(90, 12, 'L')
    L.coins([(88, 14), (89, 14), (91, 14), (92, 14)])
    E(type='platform', path='h', x=114, y=10, w=3, range=5, period=3.2)
    L.coins([(115, 8), (116, 8), (117, 8)])
    isle(L, 123, W - 1, 10, 4)
    E(type='enemy', kind='buzzwing', x=128, y=6)
    E(type='goal', x=140, y=9)
    E(type='deco', kind='cloudpuff', x=145, y=9)
    # Phase 5 balancing: extra pressure (see tools/difficulty.mjs)
    E(type='enemy', kind='buzzwing', x=48, y=30)
    E(type='enemy', kind='buzzwing', x=68, y=20)
    E(type='enemy', kind='boingo', x=108, y=9)
    L.save(meta(2, 'Skyward Climb'), default_out('7-2.json'))


# ===================================================================== 7-3
def level_3():
    """Stormy Heights: gusts, circling and falling platforms."""
    W, H = 250, 22
    L = Level(W, H)
    E = L.E
    isle(L, 0, 20, 14, 6)
    E(type='spawn', x=3, y=13)
    E(type='sign', x=6, y=13, text='STORMY HEIGHTS. HOLD STILL WHEN THE GUSTS BLOW!')
    L.put(9, 10, 'B'); L.put(10, 10, 'C'); L.put(11, 10, 'B')
    E(type='enemy', kind='boingo', x=16, y=13)
    E(type='platform', path='circle', x=25, y=11, w=2, range=3, period=4.0)
    E(type='platform', path='circle', x=34, y=11, w=2, range=3, period=4.0)
    L.coins([(25, 6), (26, 6), (34, 6), (35, 6)])
    isle(L, 39, 56, 13)
    E(type='enemy', kind='nutling', x=50, y=12)
    L.coins([(41, 11), (43, 11), (45, 11)])
    for x0, y in ((59, 13), (64, 12), (69, 13), (74, 12)):
        E(type='platform', path='fall', x=x0, y=y, w=2)
        L.coins([(x0, y - 2)])
    isle(L, 79, 100, 13)
    E(type='enemy', kind='buzzwing', x=88, y=8)
    E(type='checkpoint', id='mid', x=82, y=12)
    E(type='enemy', kind='shellback', x=94, y=12)
    # cloud stairway and a spring to a high secret island
    cloud(L, 102, 105, 11)
    cloud(L, 108, 111, 9)
    cloud(L, 114, 117, 11)
    E(type='enemy', kind='buzzwing', x=110, y=5)
    isle(L, 120, 140, 13)
    E(type='spring', x=124, y=12)
    isle(L, 126, 134, 3, 2)
    L.coins([(127, 1), (129, 1), (131, 1), (133, 1)])
    L.put(136, 9, 'L')
    E(type='enemy', kind='grumbug', x=137, y=12)
    E(type='platform', path='h', x=142, y=12, w=3, range=6, period=3.4)
    E(type='platform', path='v', x=154, y=8, w=2, range=5, period=3.0)
    L.coins([(143, 10), (144, 10), (154, 6), (155, 6)])
    isle(L, 158, 180, 13)
    E(type='checkpoint', id='late', x=162, y=12)
    E(type='enemy', kind='nutling', x=172, y=12)
    L.put(166, 9, 'B'); L.put(167, 9, 'H'); L.put(168, 9, 'B')
    for i, (x0, y) in enumerate(((183, 12), (188, 10), (193, 12), (198, 10), (203, 12))):
        cloud(L, x0, x0 + 2, y)
        L.coins([(x0 + 1, y - 2)])
    E(type='enemy', kind='buzzwing', x=196, y=6)
    isle(L, 208, W - 1, 13, 9)
    E(type='enemy', kind='boingo', x=216, y=12)
    E(type='goal', x=234, y=12)
    E(type='deco', kind='cloudpuff', x=240, y=12)
    L.save(meta(3, 'Stormy Heights', wind={"speed": -45, "period": 6.0, "duty": 0.35}), default_out('7-3.json'))


# ===================================================================== 7-4
def level_4():
    A0, AW = 96, 38
    W, H = A0 + AW + 16, 20
    gt = 15
    L = Level(W, H)
    E = L.E
    isle(L, 0, 24, gt, 5)
    E(type='spawn', x=3, y=14)
    E(type='sign', x=6, y=14, text="STORMBEAK'S NEST. LIGHTNING STRIKES WHERE IT HOVERS!")
    L.put(10, 11, 'B'); L.put(11, 11, 'G'); L.put(12, 11, 'C'); L.put(13, 11, 'B')
    E(type='enemy', kind='grumbug', x=20, y=14)
    cloud(L, 27, 30, 13)
    cloud(L, 33, 36, 11)
    L.coins([(28, 11), (29, 11), (34, 9), (35, 9)])
    isle(L, 39, 54, gt, 5)
    E(type='enemy', kind='boingo', x=46, y=14)
    E(type='enemy', kind='buzzwing', x=32, y=7)
    E(type='spring', x=52, y=14)
    cloud(L, 48, 56, 5)
    L.coins([(49, 3), (51, 3), (53, 3), (55, 3)])
    L.put(52, 1, 'L')
    E(type='platform', path='h', x=56, y=14, w=3, range=5, period=3.2)
    L.coins([(58, 12), (59, 12), (60, 12)])
    isle(L, 65, W - 1, gt, 5)
    E(type='enemy', kind='buzzwing', x=72, y=10)
    E(type='enemy', kind='shellback', x=78, y=14)
    E(type='enemy', kind='nutling', x=84, y=14)
    L.put(80, 11, 'B'); L.put(81, 11, 'F'); L.put(82, 11, 'H'); L.put(83, 11, 'B')
    L.coins([(68, 12), (69, 12), (70, 12), (74, 12), (75, 12), (86, 12), (87, 12), (88, 12)])
    E(type='checkpoint', id='nest', x=89, y=14)
    E(type='sign', x=92, y=14, text='STORMBEAK RESTS AFTER SWOOPING. THAT IS YOUR CHANCE!')
    arena = boss_arena(L, A0, gt, 'stormbeak', boss_x=27, aw=AW,
                       ledges=[(5, 9, 11, 'n'), (AW - 10, AW - 6, 11, 'n'), (14, 23, 8, 'n')])
    A1 = A0 + AW - 1
    L.coins([(A1 + 3, 12), (A1 + 4, 11), (A1 + 5, 12)])
    E(type='goal', x=A1 + 8, y=14)
    E(type='deco', kind='cloudpuff', x=A1 + 12, y=14)
    L.save(meta(4, "Stormbeak's Nest", arena=arena), default_out('7-4.json'))


if __name__ == '__main__':
    level_1()
    level_2()
    level_3()
    level_4()
