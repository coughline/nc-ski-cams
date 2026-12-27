"""Builds data/slopes.json (ski runs and lifts) and prints each resort's heights and view.

Runs and lifts come from Overture Maps. Heights come from the same elevation tiles the map draws.
Needs: pip install pyarrow shapely numpy pillow
Run from the repository's top folder: python tools/build-slopes.py
"""
import io, json, math, urllib.request
from functools import lru_cache
import numpy as np
import pyarrow.compute as pc
import pyarrow.dataset as ds
import pyarrow.fs as fs
from PIL import Image
from shapely import from_wkb
from shapely.geometry import mapping

RELEASE = '2026-12-16.0'
# A point in the middle of each resort. A run or lift belongs to the nearest one within REACH degrees.
RESORTS = {
    'sugar': (-81.865, 36.127), 'beech': (-81.879, 36.190), 'app': (-81.6626, 36.1742),
    'cataloochee': (-83.0906, 35.5595), 'hatley': (-82.5086, 35.9506), 'hawksnest': (-81.8237, 36.1438),
    'winterplace': (-81.1193, 37.5959), 'snowshoe': (-79.994, 38.425),
}
REACH = 0.035
LIFTS = ['chair_lift', 'magic_carpet', 'rope_tow', 'drag_lift', 'gondola']
RUNS = ['downhill', 'sled', 'snow_park']


def fetch(kind, wanted):
    s3 = fs.S3FileSystem(anonymous=True, region='us-west-2')
    data = ds.dataset(f'overturemaps-us-west-2/release/{RELEASE}/theme=base/type={kind}', filesystem=s3, format='parquet')
    box = lambda k: pc.field('bbox', k)
    where = (box('xmin') < -79.8) & (box('xmax') > -83.4) & (box('ymin') < 38.6) & (box('ymax') > 35.3) & pc.field('class').isin(wanted)
    return data.to_table(filter=where, columns=['class', 'names', 'geometry', 'source_tags']).to_pylist()


@lru_cache(None)
def tile(x, y, z=14):
    url = f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'
    a = np.asarray(Image.open(io.BytesIO(urllib.request.urlopen(url).read())).convert('RGB')).astype(float)
    return a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768


def height(lon, lat, z=14):
    n = 2 ** z * 256
    px = (lon + 180) / 360 * n
    py = (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n
    return tile(int(px // 256), int(py // 256))[int(py % 256), int(px % 256)]


features = []
ends = {k: [] for k in RESORTS}
for kind, wanted in (('land_use', RUNS), ('infrastructure', LIFTS)):
    for row in fetch(kind, wanted):
        shape = from_wkb(row['geometry'])
        if shape.geom_type == 'Point':
            continue
        c = shape.centroid
        near = min(RESORTS, key=lambda k: math.dist(RESORTS[k], (c.x, c.y)))
        if math.dist(RESORTS[near], (c.x, c.y)) > REACH:
            continue
        name = (row['names'] or {}).get('primary')
        level = dict(row['source_tags'] or []).get('piste:difficulty')
        lift = kind == 'infrastructure'
        if lift or shape.geom_type == 'LineString':
            a, b = shape.coords[0], shape.coords[-1]
            ha, hb = height(*a[:2]), height(*b[:2])
            low, high = ((a, ha), (b, hb)) if ha < hb else ((b, hb), (a, ha))
            ends[near].append((low, high))
        geom = mapping(shape.simplify(0.00002))
        round_all = lambda v: round(v, 5) if isinstance(v, float) else [round_all(i) for i in v]
        props = {'resort': near, 'kind': 'lift' if lift else row['class']}
        if name: props['name'] = name
        if level: props['level'] = level
        features.append({'type': 'Feature', 'properties': props, 'geometry': {'type': geom['type'], 'coordinates': round_all(geom['coordinates'])}})

with open('data/slopes.json', 'w') as f:
    json.dump({'type': 'FeatureCollection', 'features': features}, f, separators=(',', ':'), ensure_ascii=False)

for k, pairs in ends.items():
    if not pairs:
        print(k, 'no lines'); continue
    pts = [p for pair in pairs for p in pair]
    top, base = max(h for _, h in pts), min(h for _, h in pts)
    # Uphill direction, longer slopes counting for more.
    east = sum((b[0][0] - a[0][0]) * math.cos(math.radians(a[0][1])) for a, b in pairs)
    north = sum(b[0][1] - a[0][1] for a, b in pairs)
    xs, ys = [p[0][0] for p in pts], [p[0][1] for p in pts]
    peak = max(pts, key=lambda p: p[1])[0]
    print(f"{k}: peak [{peak[0]:.4f}, {peak[1]:.4f}], top {top * 3.28084:.0f} ft, base {base * 3.28084:.0f} ft, center [{(min(xs)+max(xs))/2:.4f}, {(min(ys)+max(ys))/2:.4f}], "
          f"span {max(max(xs)-min(xs), max(ys)-min(ys)):.3f}, uphill {math.degrees(math.atan2(east, north)):.0f}, lines {len(pairs)}")
