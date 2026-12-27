# Usage: python3 scripts/build-roads.py export.geojson  (data © OpenStreetMap contributors, ODbL)
import json, math, sys, collections
LAT, LON = 26.4715, 80.3545  # Bada Chauraha = (0,0). East is -x, north is +z.
K = 111320 * math.cos(math.radians(LAT))
ways, names = [], ['']
for f in json.load(open(sys.argv[1]))['features']:
    if f['geometry']['type'] != 'LineString': continue
    t = f['properties']; kind = t['highway'].split('_')[0]
    if kind not in ('motorway', 'trunk', 'primary', 'secondary', 'tertiary'): continue  # main roads only
    p = [(round(-(a - LON) * K), round((b - LAT) * 110574)) for a, b in f['geometry']['coordinates']]
    name = t.get('name:en') or t.get('name') or ''
    if name not in names: names.append(name)
    o = t.get('oneway') in ('yes', '-1') or t.get('junction') == 'roundabout'
    if t.get('oneway') == '-1': p = p[::-1]
    ways.append(((1 if kind in ('secondary', 'tertiary') else 2, names.index(name), int(o)), p))
use = collections.Counter(q for _, p in ways for q in p)
def simplify(p):
    if len(p) < 3: return p
    (ax, az), (bx, bz) = p[0], p[-1]; L = math.hypot(bx - ax, bz - az)
    d = [abs((bx - ax) * (az - z) - (ax - x) * (bz - az)) / L if L else math.hypot(x - ax, z - az) for x, z in p[1:-1]]
    i = max(range(len(d)), key=d.__getitem__) + 1
    return [p[0], p[-1]] if d[i - 1] < 3 else simplify(p[:i + 1])[:-1] + simplify(p[i:])
segs = []
for c, p in ways:
    s = 0
    for i in range(1, len(p)):
        if i == len(p) - 1 or use[p[i]] > 1:
            q = simplify(p[s:i + 1]); segs += [(c, a, b) for a, b in zip(q, q[1:]) if a != b]; s = i
par = {}
def find(a):
    while par.setdefault(a, a) != a: par[a] = par[par[a]]; a = par[a]
    return a
for _, a, b in segs: par[find(a)] = find(b)
main = collections.Counter(find(a) for _, a, b in segs).most_common(1)[0][0]
ids, n, e = {}, [], []
def nid(q):
    if q not in ids: ids[q] = len(ids); n.extend(q)
    return ids[q]
for c, a, b in segs:
    if find(a) == main: e += [nid(a), nid(b), *c]
json.dump({'n': n, 'e': e, 'names': names}, open('src/shared/roads.json', 'w'), separators=(',', ':'))
print(len(n) // 2, 'nodes', len(e) // 5, 'segments, dropped', sum(find(a) != main for _, a, b in segs))
