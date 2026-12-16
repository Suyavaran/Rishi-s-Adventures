"""Small helpers shared by the level builders (Phase 3 onwards).

A builder creates a Level, paints tiles and adds entities, then calls save().
The JSON written is the file the game loads; run `npm run validate:levels`
afterwards to check it with the real physics.

Measured with the game's physics (tools: scratch script, PLAYER_PHYSICS):
  standing full jump  ~3.6 tiles high
  walking  full jump  ~4.2 tiles high, ~4.9 tiles across
  running  full jump  ~4.6 tiles high, ~8.2 tiles across
"""
import json
import os


class Level:
    def __init__(self, w, h):
        self.w = w
        self.h = h
        self.g = [['.'] * w for _ in range(h)]
        self.ents = []
        self.water_rects = []   # Phase 4: [{x, y, w, h, flow?}]

    # ------------------------------------------------------------- tiles
    def put(self, x, y, ch):
        self.g[y][x] = ch

    def get(self, x, y):
        return self.g[y][x]

    def ground(self, x0, x1, top, bottom=None, ch='#'):
        bottom = self.h - 1 if bottom is None else bottom
        for x in range(x0, x1 + 1):
            for y in range(top, bottom + 1):
                self.g[y][x] = ch

    def hline(self, x0, x1, y, ch):
        for x in range(x0, x1 + 1):
            self.g[y][x] = ch

    def vline(self, x, y0, y1, ch):
        for y in range(y0, y1 + 1):
            self.g[y][x] = ch

    def slope(self, x, y, ch):
        """Slope tile with ground filled underneath it."""
        self.g[y][x] = ch
        for yy in range(y + 1, self.h):
            self.g[yy][x] = '#'

    def coins(self, points):
        for x, y in points:
            self.g[y][x] = 'o'

    def trunk(self, x, y0, y1=None):
        """Tree trunk scenery (2 tiles wide) from y0 down to y1 (default: map bottom).
        Only fills empty cells, so canopies and ground stay on top."""
        y1 = self.h - 1 if y1 is None else y1
        for xx in (x, x + 1):
            for y in range(y0, y1 + 1):
                if self.g[y][xx] == '.':
                    self.g[y][xx] = 't'

    def fill(self, x0, x1, y0, y1, ch):
        """Rectangle of one tile char (inclusive bounds)."""
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                self.g[y][x] = ch

    def ceiling(self, x0, x1, bottom, ch='#'):
        """Solid rock from the top of the map down to row `bottom`."""
        self.fill(x0, x1, 0, bottom, ch)

    def water(self, x, y, w, h, flow=None):
        """Water layer rectangle (tiles stay as painted; '.' cells are open water)."""
        r = {'x': x, 'y': y, 'w': w, 'h': h}
        if flow:
            r['flow'] = flow
        self.water_rects.append(r)

    def arch(self, x0, x1, y, ch='~'):
        self.hline(x0, x1, y, ch)

    def hill(self, x0, top, h, flat, fill='#'):
        """A dune/hill on ground whose top row is `top`: h rows of '/' up,
        `flat` tiles of plateau, h rows of '\\' down. Returns the next free x."""
        x = x0
        for i in range(h):
            self.g[top - 1 - i][x] = '/'
            for yy in range(top - i, self.h):
                self.g[yy][x] = fill
            x += 1
        self.ground(x, x + flat - 1, top - h, ch=fill)
        x += flat
        for i in range(h):
            self.g[top - h + i][x] = '\\'
            for yy in range(top - h + i + 1, self.h):
                self.g[yy][x] = fill
            x += 1
        return x

    # ---------------------------------------------------------- entities
    def E(self, **k):
        self.ents.append(k)

    # -------------------------------------------------------------- save
    def save(self, meta, out):
        level = dict(meta)
        if self.water_rects:
            level['water'] = self.water_rects
        level['rows'] = [''.join(r) for r in self.g]
        level['entities'] = self.ents
        os.makedirs(os.path.dirname(os.path.abspath(out)), exist_ok=True)
        with open(out, 'w') as f:
            f.write('{\n')
            keys = list(level.keys())
            for i, k in enumerate(keys):
                v = level[k]
                sep = ',' if i < len(keys) - 1 else ''
                if k == 'water':
                    f.write('  "water": [\n' + ',\n'.join('    ' + json.dumps(r) for r in v) + '\n  ]' + sep + '\n')
                elif k == 'rows':
                    f.write('  "rows": [\n' + ',\n'.join('    ' + json.dumps(r) for r in v) + '\n  ]' + sep + '\n')
                elif k == 'entities':
                    f.write('  "entities": [\n' + ',\n'.join('    ' + json.dumps(e) for e in v) + '\n  ]' + sep + '\n')
                else:
                    f.write(f'  {json.dumps(k)}: {json.dumps(v)}{sep}\n')
            f.write('}\n')


def default_out(name):
    """src/levels/worldN/<name>, N taken from the level id in the name ("2-3.json" -> world2)."""
    world = name.split('-')[0]
    return os.path.join(os.path.dirname(__file__), '..', '..', 'src', 'levels', 'world' + world, name)


def boss_arena(L, a0, gt, kind, boss_x=26, ceiling=None, ledges=(), aw=36, pillar_ch='S'):
    """Standard boss arena from column a0: entrance gate '!' and exit gate '|'
    (4 tiles tall, standing on the floor whose top row is gt), optional rock
    ceiling rows 0..ceiling, ledges [(x_offset0, x_offset1, y, ch)].
    Returns the level's "arena" metadata."""
    a1 = a0 + aw - 1
    for x in (a0, a1):
        L.vline(x, 0, gt - 5, pillar_ch)
    L.vline(a0, gt - 4, gt - 1, '!')
    L.vline(a1, gt - 4, gt - 1, '|')
    if ceiling is not None:
        L.ceiling(a0, a1, ceiling, pillar_ch)
    for x0, x1, y, ch in ledges:
        L.hline(a0 + x0, a0 + x1, y, ch)
    L.E(type='boss', kind=kind, x=a0 + boss_x, y=gt - 1)
    return {'x': a0, 'w': aw, 'trigger': a0 + 6}
