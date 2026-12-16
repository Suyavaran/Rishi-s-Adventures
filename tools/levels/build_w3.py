"""Builds World 3, GOLDEN DESERT (src/levels/world3/3-1 .. 3-4).

Mechanics: quicksand ('q': Rishi slows and sinks, keep jumping to get out;
sinking over his head costs a life), moving hazards (spiked-ball spinners
around ruin blocks, crushers in the temple) and vertical exploration (3-2
climbs a tall temple, 3-3 goes up and over pyramids). 3-4 ends with KHEPRAX,
the burrowing scarab.

Run:  python3 tools/levels/build_w3.py   then  npm run validate:levels -- world3
"""
from levelkit import Level, default_out, boss_arena

GT = 16


def meta(n, name, music='desert', **extra):
    m = {"id": f"3-{n}", "world": 3, "level": n, "name": name, "theme": "desert", "music": music, "legend": {}}
    m.update(extra)
    return m


def sand_pit(L, x0, x1, top, depth=2):
    """Quicksand from row `top` down `depth` rows, with sandstone under it
    (depth reaching the map bottom makes it bottomless)."""
    L.fill(x0, x1, top, min(L.h - 1, top + depth - 1), 'q')


# ===================================================================== 3-1
def level_1():
    W, H = 220, 20
    L = Level(W, H)
    E = L.E

    L.ground(0, W - 1, GT)
    E(type='spawn', x=3, y=15)
    E(type='sign', x=6, y=15, text='QUICKSAND! IT SLOWS YOU DOWN. JUMP OUT BEFORE YOU SINK.')
    E(type='deco', kind='cactus', x=1, y=15)
    L.put(10, 12, '?'); L.put(11, 12, 'B'); L.put(12, 12, 'G'); L.put(13, 12, 'B')
    E(type='enemy', kind='grumbug', x=17, y=15)

    x = L.hill(20, GT, 2, 4)                       # small dune 20..27
    L.coins([(22, 12), (23, 11), (24, 11), (25, 12)])
    sand_pit(L, 29, 32, GT)                        # first, shallow pit
    L.coins([(30, 13), (31, 13)])
    E(type='deco', kind='cactus', x=36, y=15)
    E(type='enemy', kind='pricklet', x=40, y=15)

    # 44-58 a ruined wall with a nut thrower on top
    L.fill(46, 49, 13, 15, 'S')
    L.fill(50, 53, 11, 15, 'S')
    E(type='enemy', kind='nutling', x=52, y=10)
    L.coins([(47, 12), (48, 12), (50, 10), (51, 10)])
    E(type='deco', kind='ruin', x=56, y=15)
    x = L.hill(60, GT, 3, 5)                       # big dune 60..70
    E(type='enemy', kind='boingo', x=65, y=12)
    sand_pit(L, 72, 76, GT, 4)                     # a deeper pit
    L.coins([(73, 12), (74, 11), (75, 12)])
    E(type='checkpoint', id='mid', x=82, y=15)

    # 86-112 ruins with spinners
    L.fill(90, 91, 13, 15, 'S')
    E(type='trap', kind='spinner', x=90, y=13, length=3, speed=1.6)
    L.hline(96, 98, 12, 'B'); L.put(97, 12, 'M')
    L.fill(100, 101, 13, 15, 'S')
    E(type='trap', kind='spinner', x=101, y=13, length=3, speed=-1.8)
    # secret: a sandstone tomb; its right wall is cracked (walk through it)
    L.fill(105, 105, 14, 15, 'S')
    L.fill(106, 114, 12, 15, 'S')
    L.fill(113, 114, 13, 15, 'w')
    L.fill(107, 112, 13, 15, '.')
    L.put(110, 12, 'L')
    L.coins([(107, 15), (108, 15), (109, 15), (111, 15), (112, 15)])
    L.coins([(108, 10), (110, 10), (112, 10)])
    E(type='deco', kind='ruin', x=117, y=15)

    # 118-150 rolling dunes with sand dips
    x = L.hill(120, GT, 2, 3)
    sand_pit(L, 128, 131, GT)
    x = L.hill(133, GT, 3, 3)
    E(type='enemy', kind='boingo', x=136, y=12)
    sand_pit(L, 143, 147, GT, 4)
    E(type='platform', path='h', x=143, y=12, w=2, range=3, period=2.8)
    L.coins([(144, 10), (145, 10), (146, 10)])
    E(type='enemy', kind='pricklet', x=152, y=15)
    E(type='checkpoint', id='late', x=156, y=15)

    # 160-205 the oasis gate
    L.put(162, 12, 'B'); L.put(163, 12, 'H'); L.put(164, 12, 'B')
    L.fill(168, 169, 13, 15, 'S')
    E(type='trap', kind='spinner', x=168, y=13, length=4, speed=1.4)
    E(type='enemy', kind='nutling', x=176, y=15)
    sand_pit(L, 180, 183, GT)
    E(type='enemy', kind='moundmole', x=188, y=15)
    L.coins([(190, 13), (191, 13), (192, 13), (193, 13)])
    E(type='deco', kind='palm', x=197, y=15)
    E(type='goal', x=204, y=15)
    E(type='deco', kind='palm', x=210, y=15)

    # Phase 5 balancing: extra pressure (see tools/difficulty.mjs)
    E(type='enemy', kind='nutling', x=94, y=15)
    E(type='enemy', kind='buzzwing', x=112, y=8)
    E(type='enemy', kind='grumbug', x=196, y=15)
    L.save(meta(1, 'Dune Sea'), default_out('3-1.json'))


# ===================================================================== 3-2
def level_2():
    """The Sunken Temple: climb a tall temple floor by floor."""
    W, H = 150, 44
    B = 40                          # ground top row outside; Rishi stands in 39
    L = Level(W, H)
    E = L.E
    L.ground(0, W - 1, B)
    E(type='spawn', x=3, y=39)
    E(type='sign', x=6, y=39, text='THE SUNKEN TEMPLE. THE WAY OUT IS AT THE TOP!')
    E(type='deco', kind='cactus', x=1, y=39)
    L.put(10, 36, 'B'); L.put(11, 36, 'G'); L.put(12, 36, 'B')
    E(type='enemy', kind='grumbug', x=16, y=39)

    # temple shell 20..84, floors every 5 rows, alternating gaps
    X0, X1 = 20, 84
    L.fill(X0, X0, 6, 35, 'S')                   # left wall, door at the bottom
    L.fill(X1, X1, 10, 39, 'S')                  # right wall, door at the top
    L.fill(X0, X1, 5, 5, 'S')                    # roof
    floors = [35, 30, 25, 20, 15, 10]
    for i, fy in enumerate(floors):
        gap_right = i % 2 == 0
        if gap_right:
            L.hline(X0 + 1, X1 - 6, fy, 'S')
            L.vline(X1 - 3, fy + 3, fy + 4, 'S')       # step in the gap
        else:
            L.hline(X0 + 6, X1 - 1, fy, 'S')
            L.vline(X0 + 3, fy + 3, fy + 4, 'S')
    # ground floor (36..39): quicksand and a crusher
    sand_pit(L, 35, 37, B, 2)
    E(type='trap', kind='crusher', x=50, y=36, w=2, h=2)
    L.coins([(35, 38), (36, 37), (37, 38)])
    E(type='enemy', kind='pricklet', x=60, y=39)
    # floor 1 (31..34)
    E(type='enemy', kind='grumbug', x=50, y=34)
    L.coins([(40 + 3 * i, 33) for i in range(8)])
    # floor 2 (26..29): spinner corridor
    L.put(50, 28, 'S')
    E(type='trap', kind='spinner', x=50, y=28, length=2, speed=2.0)
    L.put(66, 28, 'S')
    E(type='trap', kind='spinner', x=66, y=28, length=2, speed=-2.0)
    L.coins([(44, 29), (58, 29), (72, 29)])
    E(type='checkpoint', id='mid', x=76, y=29)
    # floor 3 (21..24): quicksand trench
    sand_pit(L, 45, 47, 24, 1)
    sand_pit(L, 61, 63, 24, 1)
    E(type='enemy', kind='nutling', x=72, y=24)
    L.coins([(45, 23), (47, 23), (61, 23), (63, 23)])
    # floor 4 (16..19): crushers
    E(type='trap', kind='crusher', x=40, y=16, w=2, h=1)
    E(type='trap', kind='crusher', x=56, y=16, w=2, h=1)
    L.coins([(41, 19), (57, 19), (66, 19), (67, 19)])
    L.put(70, 16, '?')
    # floor 5 (11..14): treasure room; secret fake wall to a 1UP
    E(type='enemy', kind='boingo', x=50, y=14)
    L.hline(34, 38, 11, 'B'); L.put(36, 11, 'M')
    L.coins([(60, 13), (61, 13), (62, 13), (63, 13)])
    # top (6..9): walk out of the right side onto the temple roof
    L.fill(X1, X1, 6, 9, '.')
    E(type='checkpoint', id='late', x=78, y=9)

    # 85..150 outside: a hidden alcove in the temple's outer wall, then descend
    L.fill(X1 + 1, X1 + 6, 10, 39, 'S')
    L.fill(X1 + 5, X1 + 6, 36, 39, 'w')          # secret door low on the outer wall
    L.fill(X1 + 2, X1 + 4, 36, 39, '.')
    L.put(X1 + 3, 35, 'L')
    L.coins([(X1 + 2, 39), (X1 + 3, 39), (X1 + 4, 39)])
    L.hline(X1 + 7, X1 + 10, 10, 'S')
    E(type='platform', path='v', x=X1 + 12, y=11, w=2, range=8, period=4.0)
    L.ground(X1 + 16, X1 + 22, 22)
    E(type='enemy', kind='pricklet', x=X1 + 19, y=21)
    L.ground(X1 + 26, X1 + 32, 30)
    L.coins([(X1 + 8, 8), (X1 + 9, 8), (X1 + 24, 25), (X1 + 25, 26)])
    E(type='enemy', kind='moundmole', x=X1 + 40, y=39)
    E(type='deco', kind='palm', x=X1 + 46, y=39)
    E(type='goal', x=X1 + 52, y=39)
    E(type='deco', kind='ruin', x=X1 + 58, y=39)

    L.save(meta(2, 'Sunken Temple'), default_out('3-2.json'))


# ===================================================================== 3-3
def level_3():
    """Pyramid Peaks: up and over three pyramids under a blazing sun."""
    W, H = 250, 30
    B = 26
    L = Level(W, H)
    E = L.E
    L.ground(0, W - 1, B)
    E(type='spawn', x=3, y=25)
    E(type='sign', x=6, y=25, text='PYRAMID PEAKS. CLIMB HIGH, AND MIND THE SPINNERS!')
    L.put(10, 22, 'B'); L.put(11, 22, 'G'); L.put(12, 22, 'B')
    sand_pit(L, 16, 19, B, 4)
    E(type='enemy', kind='boingo', x=23, y=25)

    def pyramid(x0, levels, step_w=3):
        """Stepped pyramid: each step is 2 rows tall and step_w wide."""
        top = B
        for i in range(levels):
            L.ground(x0 + i * step_w, x0 + (2 * levels - i) * step_w - 1, top - 2 * (i + 1), top - 1, 'S')
        return x0 + 2 * levels * step_w

    # pyramid 1 (28..63): spinners on its flanks
    end = pyramid(28, 6)
    E(type='trap', kind='spinner', x=36, y=20, length=3, speed=1.5)
    E(type='trap', kind='spinner', x=55, y=20, length=3, speed=-1.5)
    L.coins([(44, 12), (45, 12), (46, 12), (47, 12)])
    L.put(45, 9, '?'); L.put(46, 9, 'Z')
    E(type='enemy', kind='pricklet', x=45, y=13)
    sand_pit(L, end + 1, end + 5, B, 4)
    E(type='platform', path='h', x=end + 1, y=22, w=2, range=3, period=2.6)
    E(type='checkpoint', id='mid', x=end + 10, y=25)

    # 76..112 tall ruins with high and low routes
    for i, (tx, top) in enumerate(((78, 23), (82, 20), (86, 17), (90, 14))):
        L.fill(tx, tx + 1, top, 25, 'S')
        L.coins([(tx, top - 2)])
    L.hline(94, 103, 13, '=')
    E(type='enemy', kind='nutling', x=100, y=12)
    L.coins([(96, 11), (98, 11), (102, 11)])
    E(type='trap', kind='crusher', x=98, y=18, w=2, h=2)
    E(type='trap', kind='crusher', x=104, y=18, w=2, h=2)
    L.coins([(96, 25), (100, 25), (103, 25), (107, 25)])

    # pyramid 2 (112..159) with a secret tomb in its heart
    end = pyramid(112, 8)
    L.hline(112, 159, 23, 'S')                    # a tall plinth ...
    L.fill(112, 113, 24, 25, 'w')                 # ... with a cracked door
    L.fill(114, 146, 24, 25, '.')
    L.coins([(116 + 2 * i, 25) for i in range(15)])
    L.put(138, 23, 'L')
    E(type='trap', kind='spinner', x=131, y=13, length=3, speed=1.7)
    E(type='enemy', kind='boingo', x=136, y=9)
    L.coins([(134, 8), (135, 7), (136, 7), (137, 8)])
    sand_pit(L, end + 1, end + 4, B, 4)
    E(type='checkpoint', id='late', x=end + 9, y=25)

    # 170..235 the last climb: crushers, a nut thrower and the exit
    E(type='enemy', kind='moundmole', x=175, y=25)
    end = pyramid(182, 5)
    E(type='trap', kind='spinner', x=195, y=17, length=4, speed=-1.4)
    L.put(193, 12, 'B'); L.put(194, 12, 'H'); L.put(195, 12, 'B')
    E(type='enemy', kind='nutling', x=212, y=25)
    sand_pit(L, 216, 219, B, 2)
    L.coins([(217, 23), (218, 23)])
    E(type='goal', x=232, y=25)
    E(type='deco', kind='palm', x=238, y=25)

    # Phase 5 balancing: extra pressure (see tools/difficulty.mjs)
    E(type='enemy', kind='grumbug', x=24, y=25)
    E(type='enemy', kind='pricklet', x=122, y=17)
    E(type='enemy', kind='buzzwing', x=226, y=20)
    L.save(meta(3, 'Pyramid Peaks'), default_out('3-3.json'))


# ===================================================================== 3-4
def level_4():
    A0, AW = 92, 38
    W, H = A0 + AW + 16, 18
    gt = 14
    L = Level(W, H)
    E = L.E
    L.ground(0, W - 1, gt)
    E(type='spawn', x=3, y=13)
    E(type='sign', x=6, y=13, text="KHEPRAX'S TOMB. IT HIDES UNDER THE SAND!")
    L.put(10, 10, 'B'); L.put(11, 10, 'G'); L.put(12, 10, 'B')
    sand_pit(L, 16, 19, gt, 4)
    L.coins([(16, 11), (17, 10), (18, 10), (19, 11)])
    E(type='enemy', kind='pricklet', x=24, y=13)
    L.fill(28, 29, 11, 13, 'S')
    E(type='trap', kind='spinner', x=28, y=11, length=3, speed=1.6)
    E(type='enemy', kind='boingo', x=34, y=13)
    sand_pit(L, 38, 42, gt, 4)
    E(type='platform', path='h', x=38, y=11, w=2, range=3, period=2.6)
    L.coins([(39, 9), (40, 9), (41, 9)])
    # secret: hollow statue at 48..53
    L.fill(48, 53, 11, 13, 'S')
    L.fill(52, 53, 12, 13, 'w')
    L.fill(49, 51, 12, 13, '.')
    L.put(50, 11, 'L')
    L.coins([(49, 13), (51, 13), (49, 9), (50, 9), (51, 9), (52, 9)])
    E(type='enemy', kind='nutling', x=60, y=13)
    E(type='enemy', kind='moundmole', x=66, y=13)
    L.coins([(63, 11), (64, 11), (65, 11), (70, 11), (71, 11), (72, 11)])
    L.put(74, 10, 'B'); L.put(75, 10, 'F'); L.put(76, 10, 'H'); L.put(77, 10, 'B')
    E(type='enemy', kind='grumbug', x=80, y=13)
    E(type='enemy', kind='buzzwing', x=44, y=8)
    E(type='checkpoint', id='tomb', x=84, y=13)
    E(type='sign', x=87, y=13, text='KHEPRAX DIGS DOWN AND BURSTS OUT. STOMP IT WHEN IT IS DIZZY!')
    arena = boss_arena(L, A0, gt, 'kheprax', boss_x=27, aw=AW,
                       ledges=[(5, 9, 10, '='), (AW - 10, AW - 6, 10, '='), (14, 23, 7, '=')])
    A1 = A0 + AW - 1
    L.coins([(A1 + 3, 11), (A1 + 4, 10), (A1 + 5, 11)])
    E(type='goal', x=A1 + 8, y=13)
    E(type='deco', kind='palm', x=A1 + 12, y=13)
    L.save(meta(4, "Kheprax's Tomb", arena=arena), default_out('3-4.json'))


if __name__ == '__main__':
    level_1()
    level_2()
    level_3()
    level_4()
