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

    # ---------------------------------------------------------- entities
    def E(self, **k):
        self.ents.append(k)

    # -------------------------------------------------------------- save
    def save(self, meta, out):
        level = dict(meta)
        level['rows'] = [''.join(r) for r in self.g]
        level['entities'] = self.ents
        os.makedirs(os.path.dirname(os.path.abspath(out)), exist_ok=True)
        with open(out, 'w') as f:
            f.write('{\n')
            keys = list(level.keys())
            for i, k in enumerate(keys):
                v = level[k]
                sep = ',' if i < len(keys) - 1 else ''
                if k == 'rows':
                    f.write('  "rows": [\n' + ',\n'.join('    ' + json.dumps(r) for r in v) + '\n  ]' + sep + '\n')
                elif k == 'entities':
                    f.write('  "entities": [\n' + ',\n'.join('    ' + json.dumps(e) for e in v) + '\n  ]' + sep + '\n')
                else:
                    f.write(f'  {json.dumps(k)}: {json.dumps(v)}{sep}\n')
            f.write('}\n')


def default_out(name):
    return os.path.join(os.path.dirname(__file__), '..', '..', 'src', 'levels', 'world1', name)
