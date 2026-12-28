"""Builds data/roads.json (highways and main roads) and data/streets.json (smaller roads near the resorts).

Roads come from Overture Maps. The map loads the first file at the start and the second when you zoom in.
Needs: pip install pyarrow shapely
Run from the repository's top folder: python tools/build-roads.py
"""
import json, math, re
from collections import defaultdict
import pyarrow.compute as pc
import pyarrow.dataset as ds
import pyarrow.fs as fs
from shapely import from_wkb
from shapely.geometry import LineString, MultiLineString, box
from shapely.ops import linemerge, substring, unary_union

RELEASE = '2026-12-16.0'
RESORTS = [(-81.865, 36.127), (-81.879, 36.190), (-81.6626, 36.1742), (-83.0906, 35.5595), (-82.5086, 35.9506), (-81.8237, 36.1438), (-81.1193, 37.5959), (-79.994, 38.425)]
around = lambda dx, dy: unary_union([box(x - dx, y - dy, x + dx, y + dy) for x, y in RESORTS])
NEARBY = around(0.3, 0.25)

# Overture's road classes, what the map calls them, and how far out each is kept.
KINDS = {
    'motorway': ('highway', box(-87, 33, -76, 41)),       # everywhere the map can go
    'trunk': ('trunk', around(1.0, 0.8)),                  # about 90 km from a resort
    'primary': ('main', around(1.0, 0.8)),
    'secondary': ('minor', around(0.55, 0.45)),           # about 50 km
    'tertiary': ('local', around(0.24, 0.19)),            # about 20 km
    'unclassified': ('street', around(0.1, 0.08)),        # about 9 km
    'residential': ('street', around(0.1, 0.08)),
    'living_street': ('street', around(0.1, 0.08)),
}
FILES = {'highway': 'roads', 'trunk': 'roads', 'main': 'roads', 'minor': 'roads', 'local': 'streets', 'street': 'streets'}
# How much each line is simplified, in degrees (0.0001 is about 10 m). Far from the resorts it is three times that.
DETAIL = {'highway': 0.0001, 'trunk': 0.0001, 'main': 0.0001, 'minor': 0.0001, 'local': 0.00005, 'street': 0.00004}
PARKWAY = 'Blue Ridge Parkway'


def fetch(classes, area):
    s3 = fs.S3FileSystem(anonymous=True, region='us-west-2')
    data = ds.dataset(f'overturemaps-us-west-2/release/{RELEASE}/theme=transportation/type=segment', filesystem=s3, format='parquet')
    side = lambda k: pc.field('bbox', k)
    where = None
    for part in getattr(area, 'geoms', [area]):
        x0, y0, x1, y1 = part.bounds
        inside = (side('xmin') < x1) & (side('xmax') > x0) & (side('ymin') < y1) & (side('ymax') > y0)
        where = inside if where is None else where | inside
    where = where & (pc.field('subtype') == 'road') & pc.field('class').isin(classes)
    return data.to_table(filter=where, columns=['class', 'names', 'routes', 'road_flags', 'geometry']).to_pylist()


def shields(routes):
    """The route numbers to sign, most important first, such as ['US 221', 'NC 105']. Truck and business routes are left out."""
    found = set()
    for r in routes or []:
        system, ref = r['network'] or '', r['ref']
        m = re.fullmatch(r'US:(I|US|[A-Z]{2})(:primary|:secondary)?', system)
        if m and ref and re.fullmatch(r'\d+[A-Z]?', ref):
            found.add((['I', 'US'].index(m[1]) if m[1] in ('I', 'US') else 2, int(re.match(r'\d+', ref)[0]), f'{m[1]} {ref}'))
    return [s for *_, s in sorted(found)][:2]


def tunnels(row, line):
    """Splits a highway into (is it a tunnel, line) pieces. Elsewhere tunnels are too short to matter."""
    spans = [s['between'] or [0, 1] for s in row['road_flags'] or [] if 'is_tunnel' in s['values']]
    if not spans or row['class'] not in ('motorway', 'trunk', 'primary'):
        return [(False, line)]
    cuts = sorted({0, 1, *(v for s in spans for v in s)})
    pieces = [(any(a >= s[0] and b <= s[1] for s in spans), substring(line, a, b, normalized=True)) for a, b in zip(cuts, cuts[1:])]
    return [p for p in pieces if p[1].geom_type == 'LineString']


def build():
    groups = defaultdict(list)
    for area in {a.wkt: a for _, a in KINDS.values()}.values():
        for row in fetch([c for c, (_, a) in KINDS.items() if a.equals(area)], area):
            flags = {v for f in row['road_flags'] or [] for v in f['values']}
            if flags & {'is_under_construction', 'is_abandoned'} or (row['class'] == 'motorway' and 'is_link' in flags):
                continue
            kind = KINDS[row['class']][0]
            name = (row['names'] or {}).get('primary') or ''
            if any(r['name'] == PARKWAY for r in row['routes'] or []) or name == PARKWAY:
                kind, name = 'parkway', PARKWAY
            signs = shields(row['routes'])
            # Highways and main roads go by number. So does a name that only repeats it, such as "NC Highway 105 South".
            if kind == 'highway' or signs and (kind in ('trunk', 'main') or re.search(r'\b(US|NC|TN|VA|WV|Highway|Route|Interstate)\b.*\d', name)):
                name = ''
            # Only interstates show from far out. Other freeways come and go, so alone they look like loose ends.
            if kind == 'highway' and not any(x.startswith('I ') for x in signs):
                kind = 'trunk'
            line = from_wkb(row['geometry'])
            if line.geom_type != 'LineString':
                continue
            # Far from the mountains, only numbered roads: this leaves out city streets.
            if kind in ('trunk', 'main') and not signs and not line.intersects(NEARBY):
                continue
            for under, piece in tunnels(row, line):
                groups[kind, name, ';'.join(signs), under].append(piece)

    out = {'roads': [], 'streets': []}
    for (kind, name, signs, under), lines in sorted(groups.items()):
        # Joining the pieces end to end gives labels a long enough line to sit on.
        joined = linemerge(lines) if len(lines) > 1 else lines[0]
        props = {'kind': kind}
        if name: props['name'] = name
        if signs: props['signs'] = signs
        if under: props['tunnel'] = True
        for line in getattr(joined, 'geoms', [joined]):
            line = line.simplify(DETAIL.get(kind, 0.0001) * (1 if line.intersects(NEARBY) else 3))
            digits = 5 if line.intersects(NEARBY) else 4
            points = [[round(x, digits), round(y, digits)] for x, y, *_ in line.coords]
            out[FILES.get(kind, 'roads')].append({'type': 'Feature', 'properties': props, 'geometry': {'type': 'LineString', 'coordinates': points}})
    for file, features in out.items():
        with open(f'data/{file}.json', 'w') as f:
            json.dump({'type': 'FeatureCollection', 'features': features}, f, separators=(',', ':'), ensure_ascii=False)
        print(file, len(features), 'lines')


build()
