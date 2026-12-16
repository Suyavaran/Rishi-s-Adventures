"""Builds World 8, VOLCANIC FORTRESS (src/levels/world8/8-1 .. 8-4).

Advanced platforming: lava ('v': instantly fatal), lava bubbles that leap out
of it, flame jets that fire on a rhythm (they flicker first), crushers that
slam down, spiked spinners, armoured ember knights (stomp once to knock the
armour off) and fire wisps that sparks cannot hurt. 8-4 is the final battle
with KING MAGMAW.

Run:  python3 tools/levels/build_w8.py   then  npm run validate:levels -- world8
"""
from levelkit import Level, default_out, boss_arena


def meta(n, name, music='castle', **extra):
    m = {"id": f"8-{n}", "world": 8, "level": n, "name": name, "theme": "castle", "music": music, "legend": {}}
    m.update(extra)
    return m


def lava_pit(L, x0, x1, top, bubbles=(), height=4, every=2.4):
    """Clear a pit from row `top` down and fill its bottom rows with lava."""
    L.fill(x0, x1, top, L.h - 1, '.')
    L.fill(x0, x1, L.h - 3, L.h - 1, 'v')
    for i, bx in enumerate(bubbles):
        L.E(type='trap', kind='lavabubble', x=bx, y=L.h - 3, height=height, every=every, phase=i * 0.8)


def jet(L, x, y, dir='up', length=3, on=1.1, off=1.7, phase=0.0, nozzle='S'):
    L.put(x, y, nozzle)
    L.E(type='trap', kind='flamejet', x=x, y=y, dir=dir, length=length, on=on, off=off, phase=phase)


# ===================================================================== 8-1
def level_1():
    W, H, GT = 230, 20, 16
    L = Level(W, H)
    E = L.E
    L.ground(0, W - 1, GT)
    E(type='spawn', x=3, y=15)
    E(type='sign', x=6, y=15, text='VOLCANIC FORTRESS. LAVA IS DEADLY, EVEN WITH HEARTS LEFT!')
    E(type='deco', kind='torch', x=1, y=15)
    L.put(10, 12, '?'); L.put(11, 12, 'B'); L.put(12, 12, 'G'); L.put(13, 12, 'B')
    E(type='enemy', kind='grumbug', x=18, y=15)

    lava_pit(L, 22, 25, GT, bubbles=(23,))
    L.coins([(22, 12), (23, 11), (24, 11), (25, 12)])
    E(type='enemy', kind='pricklet', x=30, y=15)
    jet(L, 34, GT, length=3, phase=0.0)
    jet(L, 38, GT, length=3, phase=0.9)
    L.coins([(36, 14), (40, 14)])
    E(type='sign', x=31, y=15, text='FLAME JETS FLICKER BEFORE THEY FIRE. WAIT, THEN RUN!')

    # 44-70 stepping stones over a lava lake
    lava_pit(L, 44, 70, GT, bubbles=(48, 57, 66), height=5)
    for x0, top in ((46, 14), (51, 13), (56, 14), (61, 13), (66, 14)):
        L.fill(x0, x0 + 2, top, H - 4, 'S')
        L.coins([(x0, top - 2), (x0 + 2, top - 2)])
    E(type='enemy', kind='flamewisp', x=59, y=9)
    L.put(56, 9, 'F')
    E(type='enemy', kind='emberknight', x=78, y=15)
    E(type='checkpoint', id='mid', x=84, y=15)
    E(type='sign', x=87, y=15, text='EMBER KNIGHTS: STOMP OFF THE ARMOUR, THEN STOMP AGAIN!')

    # 90-130 volcano slope with crushers and a secret cave
    x = L.hill(92, GT, 3, 10)
    E(type='trap', kind='crusher', x=97, y=6, w=2, h=2)
    E(type='trap', kind='crusher', x=102, y=6, w=2, h=2)
    L.coins([(96, 11), (99, 11), (101, 11), (104, 11)])
    # secret: a hollow rock; walk into its cracked right side
    L.fill(108, 109, 14, 15, '#')
    L.fill(110, 117, 12, 15, '#')
    L.fill(116, 117, 13, 15, 'w')
    L.fill(111, 115, 13, 15, '.')
    L.put(113, 12, 'L')
    L.coins([(111, 15), (112, 15), (114, 15), (115, 15), (111, 10), (113, 10), (115, 10)])
    E(type='enemy', kind='emberknight', x=120, y=15)
    lava_pit(L, 124, 128, GT, bubbles=(126,))
    L.coins([(125, 12), (126, 11), (127, 12)])

    # 130-170 flame-jet corridor and wisps
    # (Phase 5 balancing: four jets, not six, in the first castle level)
    for i, x0 in enumerate(range(134, 162, 7)):
        jet(L, x0, GT, length=4, on=1.0, off=1.4, phase=i * 0.45)
    L.coins([(138, 14), (145, 14), (152, 14), (159, 14), (162, 14)])
    E(type='enemy', kind='flamewisp', x=148, y=10)
    L.put(149, 8, 'B'); L.put(150, 8, 'H'); L.put(151, 8, 'B')
    E(type='checkpoint', id='late', x=166, y=15)

    # 170-215 last lava pits and the fortress gate
    lava_pit(L, 172, 176, GT, bubbles=(174,))
    E(type='platform', path='h', x=180, y=13, w=2, range=4, period=2.8)
    lava_pit(L, 179, 187, GT, bubbles=(183,), height=3)
    E(type='enemy', kind='emberknight', x=194, y=15)
    E(type='enemy', kind='grumbug', x=200, y=15)
    E(type='deco', kind='banner', x=208, y=15)
    E(type='goal', x=214, y=15)
    E(type='deco', kind='torch', x=220, y=15)
    L.save(meta(1, 'Ember Road', music='castle'), default_out('8-1.json'))


# ===================================================================== 8-2
def level_2():
    """Fortress Gate: inside the walls - crushers, spinners and jets from the roof."""
    W, H, GT = 240, 20, 16
    L = Level(W, H)
    E = L.E
    L.ceiling(0, W - 1, 3, 'S')
    L.ground(0, W - 1, GT, ch='S')
    E(type='spawn', x=3, y=15)
    E(type='sign', x=6, y=15, text='THE FORTRESS GATE. EVERY HALL HAS A TRAP.')
    E(type='deco', kind='torch', x=9, y=15)
    L.put(12, 12, 'B'); L.put(13, 12, 'G'); L.put(14, 12, 'B')

    # 18-48 crusher hall
    for i, x0 in enumerate((20, 26, 32, 38)):
        E(type='trap', kind='crusher', x=x0, y=4, w=2, h=2)
        L.coins([(x0, 14), (x0 + 1, 14)])
    E(type='enemy', kind='emberknight', x=44, y=15)
    E(type='deco', kind='banner', x=47, y=15)

    # 50-80 a lava moat with spinners on its pillars
    lava_pit(L, 50, 76, GT, bubbles=(55, 70), height=5)
    for x0, top in ((52, 13), (57, 12), (62, 13), (67, 12), (72, 13)):
        L.fill(x0, x0 + 2, top, H - 4, 'S')
    E(type='trap', kind='spinner', x=58, y=12, length=3, speed=1.5)
    E(type='trap', kind='spinner', x=68, y=12, length=3, speed=-1.5)
    L.coins([(52, 11), (53, 11), (62, 11), (63, 11), (73, 11), (74, 11)])
    E(type='checkpoint', id='mid', x=84, y=15)

    # 88-130 roof jets and fire wisps; a raised walkway
    for i, x0 in enumerate(range(90, 126, 6)):
        jet(L, x0, 3, dir='down', length=6, on=1.0, off=1.8, phase=i * 0.5)
    L.hline(96, 118, 11, '=')
    E(type='enemy', kind='flamewisp', x=104, y=8)
    E(type='enemy', kind='emberknight', x=110, y=15)
    L.coins([(98, 9), (101, 9), (107, 9), (113, 9), (116, 9)])
    # a wall across the hall: crawl through the gap near the top, or find
    # the cracked bricks at its foot (an old storeroom with a 1UP)
    L.fill(130, 140, 4, 15, 'S')
    L.fill(130, 140, 9, 10, '.')                      # the crawl gap
    L.hline(124, 125, 13, '=')
    L.hline(126, 129, 11, '=')
    L.coins([(131, 10), (133, 10), (135, 10), (137, 10), (139, 10)])
    L.fill(130, 131, 13, 15, 'w')
    L.fill(132, 139, 13, 15, '.')
    L.put(135, 12, 'L')
    L.coins([(132, 15), (133, 15), (134, 15), (136, 15), (137, 15), (138, 15)])
    E(type='checkpoint', id='late', x=154, y=15)

    # 158-200 spinners and knights in the throne approach
    L.fill(162, 163, 11, 12, 'S')
    E(type='trap', kind='spinner', x=162, y=11, length=4, speed=1.3)
    E(type='enemy', kind='emberknight', x=170, y=15)
    L.fill(176, 177, 11, 12, 'S')
    E(type='trap', kind='spinner', x=177, y=11, length=4, speed=-1.3)
    E(type='enemy', kind='flamewisp', x=184, y=9)
    L.put(188, 12, 'B'); L.put(189, 12, 'H'); L.put(190, 12, 'B')
    lava_pit(L, 194, 198, GT, bubbles=(196,))
    E(type='enemy', kind='emberknight', x=206, y=15)
    E(type='deco', kind='banner', x=214, y=15)
    E(type='goal', x=222, y=15)
    E(type='deco', kind='torch', x=226, y=15)
    L.save(meta(2, 'Fortress Gate'), default_out('8-2.json'))


# ===================================================================== 8-3
def level_3():
    """Molten Keep: the hardest run - falling bridges over lava, a fiery climb."""
    W, H, GT = 250, 24, 20
    L = Level(W, H)
    E = L.E
    L.ceiling(0, W - 1, 2, 'S')
    L.ground(0, W - 1, GT, ch='S')
    E(type='spawn', x=3, y=19)
    E(type='sign', x=6, y=19, text='THE MOLTEN KEEP. ONLY THE BRAVE GET THROUGH!')
    L.put(10, 16, 'B'); L.put(11, 16, 'G'); L.put(12, 16, 'B')
    E(type='enemy', kind='emberknight', x=17, y=19)

    # 20-60 falling bridges over a lava lake
    lava_pit(L, 21, 60, GT, bubbles=(26, 38, 50), height=6)
    for x0, y in ((22, 17), (27, 16), (32, 17), (37, 16), (42, 17), (47, 16), (52, 17)):
        E(type='platform', path='fall', x=x0, y=y, w=2)
        L.coins([(x0, y - 2), (x0 + 1, y - 2)])
    E(type='enemy', kind='flamewisp', x=40, y=11)
    L.fill(57, 60, 17, H - 4, 'S')
    E(type='enemy', kind='grumbug', x=66, y=19)

    # 62-100 the fiery climb: ledges up the keep wall with jets and spinners
    ledges = [(70, 75, 17), (64, 69, 14), (71, 77, 11), (80, 86, 14), (88, 93, 11), (82, 87, 8)]
    for x0, x1, y in ledges:
        L.hline(x0, x1, y, 'S')
        L.coins([(x0 + 1, y - 2), (x1 - 1, y - 2)])
    jet(L, 73, 11, length=3, phase=0.3)
    jet(L, 92, 11, length=3, phase=1.1)
    L.put(66, 9, 'S')
    E(type='trap', kind='spinner', x=66, y=9, length=3, speed=1.6)
    E(type='enemy', kind='emberknight', x=83, y=13)
    L.hline(95, 100, 8, 'S')
    E(type='checkpoint', id='mid', x=98, y=7)
    E(type='enemy', kind='flamewisp', x=98, y=5)

    # 100-140 a crusher gallery on the battlements
    L.fill(101, 140, 9, GT - 1, 'S')
    for x0 in (106, 113, 120, 127):
        E(type='trap', kind='crusher', x=x0, y=3, w=2, h=2)
    L.coins([(108, 7), (110, 7), (115, 7), (117, 7), (122, 7), (124, 7), (129, 7)])
    E(type='enemy', kind='emberknight', x=134, y=8)
    # secret: a hidden armoury in the foot of the battlements (from the right)
    L.fill(135, 138, 17, 19, '.')
    L.fill(139, 140, 17, 19, 'w')
    L.put(137, 16, 'L')
    L.coins([(135, 19), (136, 19), (138, 19)])
    L.hline(143, 148, 15, 'S')
    L.coins([(144, 13), (147, 13)])

    # 150-190 moving platforms over lava with bubbles
    lava_pit(L, 152, 190, GT, bubbles=(158, 168, 178, 186), height=6, every=2.0)
    E(type='platform', path='h', x=153, y=16, w=3, range=6, period=3.4)
    E(type='platform', path='circle', x=168, y=14, w=2, range=3, period=4.2)
    E(type='platform', path='h', x=176, y=16, w=3, range=8, period=3.8)
    L.coins([(155, 14), (156, 14), (168, 9), (169, 9), (179, 14), (182, 14)])
    E(type='enemy', kind='flamewisp', x=172, y=9)
    E(type='checkpoint', id='late', x=196, y=19)

    # 196-240 the last hall
    jet(L, 202, GT, length=4, on=1.0, off=1.4, phase=0.0)
    jet(L, 206, GT, length=4, on=1.0, off=1.4, phase=0.7)
    L.put(212, 16, 'B'); L.put(213, 16, 'H'); L.put(214, 16, 'B')
    E(type='enemy', kind='emberknight', x=220, y=19)
    E(type='enemy', kind='emberknight', x=226, y=19)
    E(type='deco', kind='banner', x=230, y=19)
    E(type='goal', x=236, y=19)
    E(type='deco', kind='torch', x=242, y=19)
    L.save(meta(3, 'Molten Keep'), default_out('8-3.json'))


# ===================================================================== 8-4
def level_4():
    A0, AW = 100, 40
    W, H = A0 + AW + 18, 20
    gt = 16
    L = Level(W, H)
    E = L.E
    L.ceiling(0, W - 1, 1, 'S')
    L.ground(0, W - 1, gt, ch='S')
    E(type='spawn', x=3, y=15)
    E(type='sign', x=6, y=15, text="KING MAGMAW'S THRONE. THIS IS IT, RISHI!")
    L.put(10, 12, 'B'); L.put(11, 12, 'G'); L.put(12, 12, 'B')
    E(type='enemy', kind='emberknight', x=18, y=15)
    lava_pit(L, 22, 27, gt, bubbles=(24,))
    E(type='platform', path='h', x=22, y=14, w=2, range=3, period=2.6)
    L.coins([(23, 12), (24, 12), (25, 12)])
    for i, x0 in enumerate((32, 37, 42)):
        jet(L, x0, gt, length=3, phase=i * 0.5)
    L.coins([(34, 14), (39, 14), (44, 14)])
    E(type='trap', kind='crusher', x=48, y=2, w=2, h=2)
    E(type='trap', kind='crusher', x=53, y=2, w=2, h=2)
    E(type='enemy', kind='flamewisp', x=58, y=9)
    # secret: a royal vault behind the tapestry
    L.fill(62, 70, 2, 15, 'S')
    L.fill(62, 63, 13, 15, 'w')
    L.fill(64, 69, 13, 15, '.')
    L.put(67, 12, 'L')
    L.coins([(64, 15), (65, 15), (66, 15), (68, 15), (69, 15)])
    L.fill(62, 70, 9, 10, '.')                       # crawl over the vault
    L.hline(56, 58, 13, '=')
    L.hline(59, 61, 11, '=')
    L.coins([(63, 9), (65, 9), (67, 9), (69, 9)])
    E(type='enemy', kind='emberknight', x=76, y=15)
    lava_pit(L, 80, 84, gt, bubbles=(82,))
    L.put(88, 12, 'B'); L.put(89, 12, 'F'); L.put(90, 12, 'H'); L.put(91, 12, 'B')
    L.coins([(80, 12), (81, 11), (82, 11), (83, 11), (84, 12), (74, 13), (75, 13)])
    E(type='enemy', kind='grumbug', x=30, y=15)
    E(type='enemy', kind='flamewisp', x=40, y=9)
    E(type='enemy', kind='emberknight', x=86, y=15)
    E(type='checkpoint', id='throne', x=94, y=15)
    E(type='sign', x=97, y=15, text='KING MAGMAW: FIVE HITS. STOMP HIM WHEN HE IS DIZZY OR TIRED!')
    arena = boss_arena(L, A0, gt, 'magmaw', boss_x=29, aw=AW,
                       ledges=[(5, 10, 12, '='), (AW - 11, AW - 6, 12, '='), (15, 24, 8, '=')])
    A1 = A0 + AW - 1
    L.coins([(A1 + 3, 13), (A1 + 4, 12), (A1 + 5, 13)])
    E(type='deco', kind='banner', x=A1 + 2, y=15)
    E(type='goal', x=A1 + 9, y=15)
    E(type='deco', kind='torch', x=A1 + 14, y=15)
    L.save(meta(4, "King Magmaw's Throne", music='fortress', arena=arena), default_out('8-4.json'))


if __name__ == '__main__':
    level_1()
    level_2()
    level_3()
    level_4()
