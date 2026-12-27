"""Check the low-level geometry and discrete optimizer using 3-D ray casts."""
import json
import math
import subprocess
import sys
from copy import deepcopy
from pathlib import Path
from random import Random

SEED = 903719
ROOT = Path(__file__).resolve().parents[1]
EPS_MM = 2e-9


def require(ok, reason):
    if not ok:
        raise AssertionError(reason)


def ray(sun, wall, depth):
    """East, north, up. Cast a ray from the pin tip to the plane through its foot."""
    a = math.radians(sun['az'])
    h = math.radians(sun['alt'])
    w = math.radians(wall)
    light = math.cos(h) * math.sin(a), math.cos(h) * math.cos(a), math.sin(h)
    normal = math.sin(w), math.cos(w), 0
    right = -normal[1], normal[0], 0

    def dot(u, v):
        return sum(i * j for i, j in zip(u, v))

    incidence = dot(normal, light)
    if incidence < .1:
        return None
    tip = [depth * x for x in normal]
    distance = dot(tip, normal) / incidence
    point = [x - distance * y for x, y in zip(tip, light)]
    require(abs(dot(point, normal)) < 1e-9, 'plane')
    return dot(point, right), -point[2]


def sweep(c, sun):
    if sun['alt'] < 5:
        return []
    mid, radius = c['bearing'], c['tolerance']
    angles = {mid + j * radius / 8 for j in range(-8, 9)}
    # Dot product extrema occur at aligned or opposed normals. In the
    # visible arc, x is monotone and y is extremal at the aligned normal.
    for turn in range(-3, 4):
        pole = sun['az'] + 180 * turn
        if mid - radius <= pole <= mid + radius:
            angles.add(pole)
    points = [ray(sun, w, c['depth']) for w in [mid, *sorted(angles)]]
    return [] if None in points else points


def envelope(points):
    if not points:
        return None
    xs, ys = zip(*points)
    return dict(left=min(xs), right=max(xs), top=min(ys), bottom=max(ys),
                dx=xs[0], dy=ys[0])


def brute(c, suns):
    paths = [sweep(c, sun) for sun in suns]
    w, h, m = c['width'], c['height'], c['margin']
    best = None
    # Check each installation by replaying the rays at that pin.
    # No offset rounding, rectangle conversion or accumulation grid.
    active = [points for points in paths if points]
    for y in range(m, h - m + 1):
        for x in range(m, w - m + 1):
            count = sum(all(m <= x + u <= w - m and m <= y + v <= h - m
                            for u, v in points) for points in active)
            key = -count, (2*x - w)**2 + (2*y - h)**2, y, x
            if best is None or key < best:
                best = key
    neg, _, y, x = best
    return dict(x=x, y=y, count=-neg, projected=list(map(envelope, paths)))


def fixture(bearing, tolerance, pairs):
    c = dict(width=33, height=25, margin=2, depth=7, bearing=bearing, tolerance=tolerance)
    return c, [dict(az=a, alt=h) for a, h in pairs]


def cases():
    yield fixture(359, 8, [(2, 28), (321, 13), (179, 21), (6, 4.9999)])
    yield fixture(2, 9, [(358, 45), (270, 50), (71, 5), (57, 76)])
    yield fixture(270, 0, [])
    yield fixture(170, 3, [(350, 20), (171, -4), (167, 89)])
    yield fixture(0, 0, [(64, 12), (296, 12)])
    yield fixture(0, 8, [(74, 35), (76, 35), (77, 35), (78, 35)])
    # Zero inset needs a valid prefix at the first grid row.
    yield dict(width=33, height=24, margin=0, depth=4, bearing=0, tolerance=0), [dict(az=0, alt=40)]
    rng = Random(SEED)
    for i in range(320):
        mid = rng.uniform(0, 360)
        tol = rng.choice([0, 1, 3, 5, 10])
        c = dict(width=rng.randint(12, 43), height=rng.randint(12, 35),
                 margin=rng.randint(1, 4), depth=rng.randint(2, 16),
                 bearing=mid, tolerance=tol)
        suns = [dict(az=(mid + rng.uniform(-100, 100)) % 360, alt=rng.uniform(-8, 88))
                for _ in range(5 + i % 14)]
        yield c, suns


def compare(expected, actual):
    for key in ('count', 'x', 'y'):
        require(expected[key] == actual[key], key)
    require(len(expected['projected']) == len(actual['projected']), 'length')
    for a, b in zip(expected['projected'], actual['projected']):
        require((a is None) == (b is None), 'visibility')
        if a is not None:
            for key, value in a.items():
                require(abs(value - b[key]) <= EPS_MM, key)


def corruptions(ref):
    edits = [('count', lambda b: b.update(count=b['count'] + 1)),
             ('x', lambda b: b.update(x=b['x'] + 1)),
             ('y', lambda b: b.update(y=b['y'] - 1)),
             ('length', lambda b: b['projected'].pop()),
             ('visibility', lambda b: b['projected'].__setitem__(0, None)),
             ('dx', lambda b: b['projected'][0].update(dx=-b['projected'][0]['dx'])),
             ('top', lambda b: b['projected'][0].update(top=b['projected'][0]['dy']))]
    for reason, edit in edits:
        bad = deepcopy(ref)
        edit(bad)
        try:
            compare(ref, bad)
        except AssertionError as e:
            require(str(e) == reason, 'wrong failed check')
        else:
            raise AssertionError('missed ' + reason)
    return len(edits)


def main():
    inputs = list(cases())
    program = """
    import {place,project} from './engine.mjs'
    import {readFileSync} from 'node:fs'
    const results = JSON.parse(readFileSync(0,'utf8')).map(([c,suns])=>{
      const {x,y,count} = place(c,suns)
      return {x,y,count,projected:suns.map(s=>project(c,s))}
    })
    console.log(JSON.stringify(results))
    """
    outputs = json.loads(subprocess.check_output(
        ['node', '--input-type=module', '-e', program], cwd=ROOT,
        input=json.dumps(inputs), text=True, timeout=60))
    require(len(outputs) == len(inputs), 'missing cases')
    tally = dict(seed=SEED, cases=len(inputs), suns=0, visible=0, gridPoints=0,
                 empty=0, negative=corruptions(brute(*inputs[0])), toleranceMM=EPS_MM)
    for i, ((c, suns), output) in enumerate(zip(inputs, outputs)):
        ref = brute(c, suns)
        try:
            compare(ref, output)
        except AssertionError:
            print(json.dumps(dict(index=i, config=c, suns=suns, expected=ref,
                                  actual=output)), file=sys.stderr)
            raise
        tally['suns'] += len(suns)
        tally['visible'] += sum(v is not None for v in ref['projected'])
        tally['empty'] += ref['count'] == 0
        tally['gridPoints'] += (c['width'] - 2*c['margin'] + 1) * (c['height'] - 2*c['margin'] + 1)
    print(json.dumps(tally))


if __name__ == '__main__':
    main()
