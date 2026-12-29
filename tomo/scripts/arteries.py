"""Turns three scans of one man's head into the tree of arteries of his brain.

    python arteries.py align | brain | trace <folder of the person> <working folder>
    python arteries.py tubes | lines | join | tree <working folder>
    python arteries.py shapes | flow <working folder> <folder of the scan in public>

The scans: OpenNeuro ds003563, CC0, one healthy man, a magnet of 7 tesla. Used here:

  ses-3568_ToF   blood that flows in is bright; points 0.25 mm apart, a block 78 mm high
  ses-3943_ToF   the same, 0.15 mm apart, a block 47 mm high
  ses-4496_T1w   his whole head, 0.7 mm apart. HIS FACE IS IN IT: only what lies in the brain may leave this script
  ses-4284 mask  what is brain, and two small files that say how the blocks lie to it

All is counted in mm to his right, to the front, up, in the frame of the mask.
"""
import glob
import gzip
import json
import os
import struct
import sys

import numpy as np
from scipy import ndimage as nd
from scipy.io import loadmat
from scipy.optimize import minimize

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from brain import say  # noqa: E402

KINDS = {2: 'u1', 4: '<i2', 16: '<f4', 512: '<u2'}


def scan(source, name):
    data = gzip.open(glob.glob(f'{source}/*{name}*.nii.gz')[0]).read()
    size = struct.unpack('<8h', data[40:56])[1:4]
    where = np.eye(4)
    where[:3] = np.array(struct.unpack('<12f', data[280:328])).reshape(3, 4)
    start = int(struct.unpack('<f', data[108:112])[0])
    return np.frombuffer(data, KINDS[struct.unpack('<h', data[70:72])[0]], int(np.prod(size)), start).reshape(size, order='F'), where


def lies(source, name):
    """From the frame of the mask to the frame of a block, as ANTs wrote it down: left, back, up."""
    held = loadmat(glob.glob(f'{source}/*{name}*.mat')[0])
    numbers, centre = held['AffineTransform_double_3_3'].ravel(), held['fixed'].ravel()
    turn = numbers[:9].reshape(3, 3)
    out = np.eye(4)
    out[:3, :3], out[:3, 3] = turn, numbers[9:] + centre - turn @ centre
    flip = np.diag([-1, -1, 1, 1])
    return flip @ out @ flip


def sampled(volume, where, low, mm, size, order=1):
    """A volume on a grid. `where` goes from its points to the frame of the mask."""
    back = np.linalg.inv(where)
    turn, shift = back[:3, :3], back[:3, 3]
    return nd.affine_transform(volume, turn * mm, turn @ (np.asarray(low) + mm / 2) + shift, output_shape=size, order=order)


def turned(x):
    a, b, c = x[:3]
    one = np.array([[1, 0, 0], [0, np.cos(a), -np.sin(a)], [0, np.sin(a), np.cos(a)]])
    two = np.array([[np.cos(b), 0, np.sin(b)], [0, 1, 0], [-np.sin(b), 0, np.cos(b)]])
    three = np.array([[np.cos(c), -np.sin(c), 0], [np.sin(c), np.cos(c), 0], [0, 0, 1]])
    return one @ two @ three


def alike(a, b):
    """How much one brightness tells about the other."""
    both = np.histogram2d(a, b, 40)[0] / len(a)
    alone = np.outer(both.sum(1), both.sum(0))
    some = both > 0
    return (both[some] * np.log(both[some] / alone[some])).sum()


def align(source, work):
    os.makedirs(work, exist_ok=True)
    mask, mask_at = scan(source, 'brainmask')
    wide, wide_at = scan(source, '3568_ToF')
    wide_at = np.linalg.inv(lies(source, '3568')) @ wide_at
    fine_at = np.linalg.inv(lies(source, '3943')) @ scan(source, '3943_ToF')[1]
    head, head_at = scan(source, '4496')
    head_at = head_at.copy()
    spots = np.array(np.nonzero(mask > 127)).T @ mask_at[:3, :3].T + mask_at[:3, 3]
    low, high = spots.min(0), spots.max(0)
    say('the brain reaches from', low.round(1), 'to', high.round(1), 'and holds', round(len(spots) * 0.8**3 / 1000), 'ml')

    # The brain scan came without a place. First its brain is laid on the mask, then the brightness decides.
    small = nd.gaussian_filter(head.astype(np.float32), 1.2)
    block = nd.gaussian_filter(np.minimum(wide, 420).astype(np.float32), 3)
    rng = np.random.default_rng(1)
    # Bone and air around the brain help to find the place.
    points = rng.uniform(low - 14, high + 14, (90000, 3))
    def value(volume, where, p, order=1):
        back = np.linalg.inv(where)
        return nd.map_coordinates(volume, (p @ back[:3, :3].T + back[:3, 3]).T, order=order, cval=np.nan)
    there = value(block, wide_at, points)
    inside = np.isfinite(there)
    points, there = points[inside], there[inside]
    centre = points.mean(0)

    def placed(x):
        out = np.eye(4)
        out[:3, :3] = turned(x[:3])
        out[:3, 3] = centre + x[3:6] - out[:3, :3] @ centre
        return out @ head_at
    # The middle of the brain in the brain scan, by eye.
    middle = head_at[:3, :3] @ np.array([176, 224, 112])
    best = None
    for up in (-12, 0, 12):
        for front in (-12, 0, 12):
            x = np.r_[np.zeros(3), (low + high) / 2 - middle + [0, front, up]]
            def cost(x, p=points[::6], t=there[::6]):
                mine = value(small, placed(x), p)
                ok = np.isfinite(mine)
                return -alike(mine[ok], t[ok]) if ok.mean() > 0.6 else 1
            first = np.vstack([x, x + np.diag([0.1, 0.1, 0.1, 8, 8, 8])])
            got = minimize(cost, x, method='Nelder-Mead', options={'initial_simplex': first, 'maxfev': 350})
            if best is None or got.fun < best.fun:
                best = got
    x = best.x
    for step in (0.04, 0.01):
        def cost(x):
            mine = value(small, placed(x), points)
            ok = np.isfinite(mine)
            return -alike(mine[ok], there[ok])
        first = np.vstack([x, x + np.diag([step] * 3 + [step * 60] * 3)])
        x = minimize(cost, x, method='Nelder-Mead', options={'initial_simplex': first, 'maxfev': 400}).x
    say('the brain scan lies with a likeness of', round(-cost(x), 3), 'turned by', np.degrees(x[:3]).round(1), 'moved by', x[3:].round(1))
    np.savez(f'{work}/places.npz', wide=wide_at, fine=fine_at, head=placed(x), mask=mask_at, low=low, high=high)


MM = 0.25


def brain(source, work):
    """What is brain, from the ordinary scan. Everything that leaves this script is cut to it."""
    at = np.load(f'{work}/places.npz')
    low, size = at['low'] - 9, np.ceil((at['high'] - at['low'] + 18) / 0.7).astype(int)
    head = sampled(scan(source, '4496')[0].astype(np.float32), at['head'], low, 0.7, size)
    rough = sampled(scan(source, 'brainmask')[0].astype(np.float32), at['mask'], low, 0.7, size) > 127
    room = nd.distance_transform_edt(~rough) * 0.7 < 7.5
    # The coil sees the back of the head brighter than the front. White matter should be alike everywhere.
    deep = nd.binary_erosion(rough, iterations=4)
    field = np.full(size, np.percentile(head[deep], 60), np.float32)
    for _ in range(8):
        sure = deep & (np.abs(head / field - 1.05) < 0.22)
        field = (nd.gaussian_filter(np.where(sure, head, 0), 14) + 1e-3 * field.mean()) / (nd.gaussian_filter(sure.astype(np.float32), 14) + 1e-3)
    head = head / field * 100
    white = 100.0
    # Bright, thin things are arteries and fat, not brain.
    calm = nd.grey_opening(head, size=(3, 3, 3))
    tissue = (calm > 0.36 * white) & (calm < 1.45 * white) & room
    ball = nd.iterate_structure(nd.generate_binary_structure(3, 1), 3)
    core = nd.binary_opening(tissue, ball)
    lumps, _ = nd.label(core)
    core = lumps == 1 + np.argmax(np.bincount(lumps.ravel())[1:])
    tissue = nd.binary_dilation(core, iterations=2) & tissue
    # Grooves and the rooms inside belong to it as well.
    full = nd.binary_closing(np.pad(tissue, 12), ball, iterations=3)[12:-12, 12:-12, 12:-12]
    full = nd.binary_fill_holes(full)
    say('white matter is', white, '; tissue', round(tissue.sum() * 0.343 / 1000), 'ml, with its grooves', round(full.sum() * 0.343 / 1000), 'ml')
    say('brightness inside', np.percentile(head[full], [2, 10, 30, 50, 70, 90, 98]).round())
    np.savez_compressed(f'{work}/brain.npz', head=np.where(nd.binary_dilation(full, iterations=5), head, 0), full=full, tissue=tissue, low=low, white=white)


def trace(source, work):
    """How much brighter than the tissue around it each place is, from both blocks together."""
    at, held = np.load(f'{work}/places.npz'), np.load(f'{work}/brain.npz')
    low, size = at['low'] - 6, np.ceil((at['high'] - at['low'] + 12) / MM).astype(int)
    full = held['full']
    total, weight = np.zeros(size, np.float32), np.zeros(size, np.float32)
    for name, part, much in (('3568_ToF', 'wide', 0.4), ('3943_ToF', 'fine', 0.6)):
        volume, _ = scan(source, name)
        volume = volume.astype(np.float32)
        if part == 'fine':
            volume = nd.gaussian_filter(volume, 0.5)
        there = np.zeros(volume.shape, np.float32)
        there[4:-4, 4:-4, 6:-6] = 1
        there = sampled(there, at[part], low, MM, size) > 0.99
        light = sampled(volume, at[part], low, MM, size)
        # The tissue around: the usual brightness within 4 mm, without what sticks out.
        coarse = light[::4, ::4, ::4]
        real = there[::4, ::4, ::4] & (coarse > 25)
        for _ in range(3):
            around = (nd.gaussian_filter(np.where(real, coarse, 0), 4) + 0.1) / (nd.gaussian_filter(real.astype(np.float32), 4) + 1e-3)
            real &= coarse < 1.35 * around
        around = nd.zoom(around, [a / b for a, b in zip(size, around.shape)], order=1, grid_mode=True, mode='nearest')
        rise = light / np.maximum(around, 40) - 1
        total += np.where(there, much * rise, 0)
        weight += there * np.float32(much)
        say(part, 'usual brightness', np.percentile(around[there], [5, 50, 95]).round())
    rise = np.where(weight > 0, total / np.maximum(weight, 0.1), 0).astype(np.float32)
    np.save(f'{work}/rise.npy', rise.astype(np.float16))
    np.save(f'{work}/where.npy', weight.astype(np.float16))
    json.dump({'low': low.tolist(), 'size': size.tolist()}, open(f'{work}/grid.json', 'w'))


def tubes(work):
    """Where the bright places have the shape of a tube."""
    from concurrent.futures import ThreadPoolExecutor
    grid = json.load(open(f'{work}/grid.json'))
    low, size = np.array(grid['low']), tuple(grid['size'])
    held = np.load(f'{work}/brain.npz')
    rise = np.load(f'{work}/rise.npy').astype(np.float32)
    there = np.load(f'{work}/where.npy') > 0
    far = nd.distance_transform_edt(~held['full']) * 0.7
    far = nd.affine_transform(far.astype(np.float32), np.eye(3) * MM / 0.7, (low + MM / 2 - held['low']) / 0.7 - 0.5, output_shape=size, order=1, mode='nearest')
    np.save(f'{work}/far.npy', far.astype(np.float16))
    # A little blood goes a long way: very bright places would drown their neighbours.
    calm = np.minimum(rise, 3)
    spots = np.nonzero((calm > 0.3) & there & (far < 14))
    say(len(spots[0]), 'places are brighter than what is around them')
    best = np.zeros(len(spots[0]), np.float32)
    ways = [(2, 0, 0), (0, 2, 0), (0, 0, 2), (1, 1, 0), (1, 0, 1), (0, 1, 1)]
    for scale in (0.9, 1.6, 3.0, 5.0):
        # What is wide has to be bright as well: then it is an artery and not a fold of the brain.
        mine = np.nonzero(calm[spots] > (1.1 if scale > 2 else 0.3))[0]
        those = tuple(axis[mine] for axis in spots)
        with ThreadPoolExecutor(6) as pool:
            parts = list(pool.map(lambda way: nd.gaussian_filter(calm, scale, order=way, truncate=3)[those] * scale**2, ways))
        tensor = np.empty((len(mine), 3, 3), np.float32)
        for (i, j), part in zip(((0, 0), (1, 1), (2, 2), (0, 1), (0, 2), (1, 2)), parts):
            tensor[:, i, j] = tensor[:, j, i] = part
        values = np.sort(np.linalg.eigvalsh(tensor), axis=1)
        # Darker to two sides, and alike along the third.
        two = np.sqrt(np.clip(-values[:, 0], 0, None) * np.clip(-values[:, 1], 0, None))
        is_round = values[:, 1] < 0.33 * values[:, 0]
        best[mine] = np.maximum(best[mine], np.where(is_round, two - 0.5 * np.abs(values[:, 2]), 0))
        say('scale', scale)
    out = np.zeros(size, np.float32)
    out[spots] = best
    np.save(f'{work}/tubes.npy', out.astype(np.float16))
    say('tubeness', np.percentile(best, [50, 80, 90, 95, 99]).round(3))


def lines(work):
    """The arteries as one mask, and the lines in their middle."""
    from skimage.morphology import skeletonize
    rise = np.load(f'{work}/rise.npy').astype(np.float32)
    tube = np.load(f'{work}/tubes.npy').astype(np.float32)
    far = np.load(f'{work}/far.npy')
    every = np.ones((3, 3, 3))
    # Inside the brain faint ones count. Outside only what is as bright as the large arteries at its base.
    grid = json.load(open(f'{work}/grid.json'))
    x, y, z = (grid['low'][k] + (np.arange(grid['size'][k]) + 0.5) * MM for k in range(3))
    # The place below the brain where the carotids come up, to the right, front and up of the middle.
    base = (np.abs(x - 1) < 27)[:, None, None] & ((y > -20) & (y < 45))[None, :, None] & (z < 4)[None, None, :]
    room = (far < 0.5) | (base & (far < 14) & (rise > 1.6))
    low = room & (((tube > 0.15) & (rise > 0.33)) | ((rise > 1.5) & (tube > 0.05)))
    high = low & (tube > 0.32) & (rise > 0.6)
    lumps, count = nd.label(low, every)
    sizes = np.bincount(lumps.ravel())
    good = np.zeros(count + 1, bool)
    good[np.unique(lumps[high])] = True
    good &= sizes > 70
    good[0] = False
    # Thin and long is an artery. What is broad and faint is the skin of the brain, or a vein.
    dense = np.bincount(lumps.ravel(), tube.ravel()) / np.maximum(sizes, 1)
    boxes = nd.find_objects(lumps)
    for i in np.nonzero(good)[0]:
        if sizes[i] < 40000:
            reach = np.linalg.norm([(one.stop - one.start) * MM for one in boxes[i - 1]])
            good[i] = reach > 5 and sizes[i] * MM**3 / reach < 1.6 and dense[i] > 0.24
    mask = good[lumps]
    # Its middle must not be hollow, and one missing point must not cut an artery.
    mask = nd.binary_closing(mask, every)
    mask = nd.binary_fill_holes(mask)
    say('arteries:', int(mask.sum()), 'points,', round(mask.sum() * MM**3 / 1000, 1), 'ml, in', int(good.sum()), 'pieces')
    line = skeletonize(mask)
    say('lines:', int(line.sum()), 'points')
    np.savez_compressed(f'{work}/lines.npz', mask=np.packbits(mask), line=np.array(np.nonzero(line)).T.astype(np.int16))


# Where each artery begins, picked by hand on the lines: in mm to his right, to the front, up.
SEEDS = {
    'arteries_carotid_right': [(12, 5, -33), (11, 1, -14.5)],
    'arteries_carotid_left': [(-9, 0, -30), (-11, 1, -15.5)],
    'arteries_middle_right': [(15.5, 2, -11)],
    'arteries_middle_left': [(-15.5, -1.5, -8), (-15.5, 0, -12)],
    'arteries_front': [(8, 1, -10), (-9.5, 5, -10)],
    'arteries_base': [(5, -13, -32), (2.5, -11, -20)],
    'arteries_rear_right': [(4.8, -8, -16)],
    'arteries_rear_left': [(-1.5, -10.7, -15.5)],
    'arteries_small_right': [(6.8, -10, -19.8)],
    'arteries_small_left': [(-3, -11, -20)],
}
# The front arteries touch here. The scan shows the short link between them, but the lines missed it.
LINK = [(-5, 10, -14), (-3, 11, -14.6), (-1, 10.6, -13.6), (1, 10, -12)]


def unpacked(work, name):
    size = tuple(json.load(open(f'{work}/grid.json'))['size'])
    return np.unpackbits(np.load(f'{work}/lines.npz')[name], count=int(np.prod(size))).reshape(size).astype(bool)


def join(work):
    """Loose pieces go to the tree along the brightest way between them, if there is a trace of one."""
    from skimage.graph import MCP_Geometric
    grid = json.load(open(f'{work}/grid.json'))
    low = np.array(grid['low'])
    mask = unpacked(work, 'mask')
    rise = np.load(f'{work}/rise.npy').astype(np.float32)
    far = np.load(f'{work}/far.npy')
    there = np.load(f'{work}/where.npy') > 0
    line = np.load(f'{work}/lines.npz')['line'].astype(int)
    lumps, count = nd.label(mask, np.ones((3, 3, 3)))
    # Half as fine is enough to find a way. The brightest of eight points stands for them.
    w, h, d = (n // 2 * 2 for n in mask.shape)
    def halved(a):
        return a[:w, :h, :d].reshape(w // 2, 2, h // 2, 2, d // 2, 2).max((1, 3, 5))
    small, ours = halved(rise), halved(lumps)
    room = halved(there) & (halved(-far) > -1)
    cost = np.where(ours > 0, 0.02, np.where(room, 1 / np.clip(small, 0.04, 1), -1)).astype(np.float32)
    of = lumps[tuple(line.T)]
    at = low + (line + 0.5) * MM
    starts = [line[np.argmin(np.linalg.norm(at - p, axis=1))] // 2 for one in SEEDS.values() for p in one]
    roots = {int(ours[tuple(p)]) for p in starts}
    find = MCP_Geometric(cost, sampling=(0.5,) * 3)
    reach, _ = find.find_costs([tuple(p) for p in starts])
    say('found the ways; the tree begins in', len(roots), 'pieces')
    bridges, keep, gaps = [], np.zeros(count + 1, bool), []
    keep[list(roots)] = True
    order = []
    for k in range(1, count + 1):
        mine = line[of == k]
        if k in roots or len(mine) < 8:
            continue
        values = reach[tuple((np.minimum(mine // 2, np.array(reach.shape) - 1)).T)]
        order.append((values.min(), k, mine[np.argmin(values)] // 2))
    for value, k, first in sorted(order, key=lambda o: o[0]):
        if not np.isfinite(value):
            continue
        way = np.array(find.traceback(tuple(first)))[::-1]
        on = ours[tuple(way.T)]
        leaves = np.argmax(on != k)
        rest = np.nonzero(on[leaves:] > 0)[0]
        if not len(rest):
            continue
        gap = way[max(leaves - 1, 0):leaves + rest[0] + 1]
        to = on[leaves + rest[0]]
        long = np.linalg.norm(np.diff(gap, axis=0), axis=1).sum() * 0.5
        shine = small[tuple(gap[1:-1].T)].mean() if len(gap) > 2 else 1
        good = keep[to] and (long < 2.5 or (long < 14 and shine > 0.22))
        gaps.append((k, int((of == k).sum()), round(long, 1), round(float(shine), 2), bool(good)))
        if good:
            keep[k] = True
            bridges.append(gap * 2 + 0.5)
    say(sum(g[-1] for g in gaps), 'of', len(gaps), 'pieces joined;', round(sum(g[2] for g in gaps if g[-1])), 'mm filled in. Left out (points, gap, trace):', [g[1:4] for g in gaps if not g[-1]][:30])
    np.savez_compressed(f'{work}/joined.npz', keep=keep, of=of, bridges=np.concatenate(bridges), ends=np.cumsum([len(b) for b in bridges]), filled=sum(g[2] for g in gaps if g[-1]))


def tree(work):
    """Which artery each point belongs to, where it gets its blood from, and how thick it is."""
    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import dijkstra
    from scipy.spatial import cKDTree
    grid = json.load(open(f'{work}/grid.json'))
    low = np.array(grid['low'])
    held, joined = np.load(f'{work}/lines.npz'), np.load(f'{work}/joined.npz')
    mask = unpacked(work, 'mask')
    line = held['line'].astype(float)
    line = line[joined['keep'][joined['of']]]
    thick = nd.distance_transform_edt(mask)
    n = len(line)
    spots = np.vstack([line, joined['bridges']])
    pairs = [cKDTree(line).query_pairs(1.75, output_type='ndarray')]
    near = cKDTree(line)
    first = n
    for last in n + joined['ends']:
        chain = np.arange(first, last)
        pairs.append(np.stack([chain[:-1], chain[1:]], 1))
        pairs.append(np.stack([chain[[0, -1]], near.query(spots[chain[[0, -1]]])[1]], 1))
        first = last
    link = (np.array(LINK) - low) / MM - 0.5
    link = np.stack([np.interp(np.linspace(0, 3, 24), range(4), link[:, k]) for k in range(3)], -1)
    chain = len(spots) + np.arange(len(link))
    pairs.append(np.stack([chain[:-1], chain[1:]], 1))
    pairs.append(np.stack([chain[[0, -1]], near.query(link[[0, -1]])[1]], 1))
    spots = np.vstack([spots, link])
    pairs = np.concatenate(pairs)
    is_gap = np.arange(len(spots)) >= n
    at = low + (spots + 0.5) * MM
    wide = np.where(is_gap, 0.25, nd.map_coordinates(thick, spots.T, order=1) * MM)
    steps = np.maximum(np.linalg.norm(at[pairs[:, 0]] - at[pairs[:, 1]], axis=1), 0.05)
    cost = steps / np.clip((wide[pairs[:, 0]] + wide[pairs[:, 1]]) / 2, 0.25, 2)
    net = coo_matrix((np.r_[cost, cost], (np.r_[pairs[:, 0], pairs[:, 1]], np.r_[pairs[:, 1], pairs[:, 0]])), (len(at), len(at))).tocsr()
    names, seeds = list(SEEDS), []
    family_of = {}
    for i, one in enumerate(SEEDS.values()):
        for p in one:
            away = np.linalg.norm(at - p, axis=1) + 2 * (wide < 0.45)
            seeds.append(int(np.argmin(away)))
            family_of[seeds[-1]] = i
            if away.min() > 1.5:
                say('a start lies far from any artery:', names[i], p, round(float(away.min()), 1))
    far, before, source = dijkstra(net, directed=False, indices=seeds, return_predecessors=True, min_only=True)
    family = np.array([family_of.get(int(k), -1) for k in source])
    say('without a way to the tree:', int((family < 0).sum()), 'points')
    # An artery with two starting points has to be whole between them. Then: from the lower one only.
    lower = [seeds[sum(len(o) for o in list(SEEDS.values())[:i])] for i, name in enumerate(names) if name in ('arteries_carotid_right', 'arteries_carotid_left', 'arteries_base')]
    whole = []
    for k in lower:
        i = family_of[k]
        upper = [q for q in seeds if family_of[q] == i and q != k][0]
        _, back = dijkstra(net, directed=False, indices=k, return_predecessors=True)
        way = [upper]
        while way[-1] != k:
            way.append(back[way[-1]])
        whole.append(np.array(way))
        for a, b in zip(way[:-1], way[1:]):
            before[a], family[a] = b, i
    # Where each artery leaves the one before it, so that the blood can be followed all the way.
    comes = {'middle_right': 'carotid_right', 'middle_left': 'carotid_left', 'rear_right': 'base', 'rear_left': 'base', 'small_right': 'base', 'small_left': 'base'}
    links = []
    for k in seeds:
        name = names[family_of[k]].replace('arteries_', '')
        parent = comes.get(name) or (('carotid_right' if at[k, 0] > 0 else 'carotid_left') if name == 'front' else None)
        if parent:
            i = names.index('arteries_' + parent)
            upper = [q for q in seeds if family_of[q] == i][1]
            _, back = dijkstra(net, directed=False, indices=upper, return_predecessors=True)
            way = [k]
            while way[-1] != upper:
                way.append(back[way[-1]])
            links.append(way)
    # Branches: from each end up to the first place that was taken by a longer one.
    is_parent = np.zeros(len(at), bool)
    is_parent[before[before >= 0]] = True
    ways = []
    for i in np.nonzero(np.isfinite(far) & ~is_parent)[0]:
        way = [i]
        while before[way[-1]] >= 0:
            way.append(before[way[-1]])
        ways.append(np.array(way))
    def length(way):
        return np.linalg.norm(np.diff(at[way], axis=0), axis=1).sum()
    ways.sort(key=length, reverse=True)
    ways = whole + ways
    taken, out = np.zeros(len(at), bool), []
    for way in ways:
        stop = np.nonzero(taken[way])[0]
        own = way[: stop[0] + 1] if len(stop) else way
        # The bends of the carotids are so thick that the lines in them have false stubs.
        least = 8 if 'carotid' in names[max(family[own[0]], 0)] else max(1.8, 2.4 * wide[own[-1]])
        if len(own) < 3 or length(own) < least:
            continue
        taken[own] = True
        out.append(own[::-1])
    # How thick: the points of the mask around each stretch, shared out over its length.
    used = np.nonzero(taken & ~is_gap)[0]
    inside = np.array(np.nonzero(mask)).T
    away, whose = cKDTree(spots[used]).query(inside, distance_upper_bound=12)
    bulk = np.zeros(len(at))
    np.add.at(bulk, used[whose[np.isfinite(away)]], MM**3)
    places, sizes, starts, families = [], [], [0], []
    for way in out:
        p = at[way]
        long = np.gradient(np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]) if len(way) > 1 else np.ones(1)
        real = ~is_gap[way]
        amount = nd.gaussian_filter1d(np.where(real, bulk[way], 0), 6, mode='nearest')
        along = nd.gaussian_filter1d(np.where(real, long, 0), 6, mode='nearest')
        r = np.sqrt(amount / np.maximum(along, 1e-6) / np.pi)
        r = np.where(along > 1e-4, r, 0.25)
        r = np.clip(r, 0.2, 1.4 * nd.gaussian_filter1d(wide[way], 4, mode='nearest') + 0.05)
        smooth = nd.gaussian_filter1d(p, 2.2, axis=0, mode='nearest')
        smooth[0], smooth[-1] = p[0], p[-1]
        places.append(smooth)
        sizes.append(r)
        families.append(np.bincount(family[way][family[way] >= 0]).argmax())
        starts.append(starts[-1] + len(way))
    # Hair-thin ones that leave the trunks near the ring and climb into the middle of the brain.
    deep = np.zeros(len(at), bool)
    names += ['arteries_deep_right', 'arteries_deep_left']
    for k, way in enumerate(out):
        p, begin = places[k], at[way[0]]
        name = names[families[k]]
        climbs = 'small' not in name and 'base' not in name and 'rear' not in name and 6 < abs(begin[0]) < 31 and begin[2] < 0 and -12 < begin[1] < 16
        climbs = climbs and 1 < p[:, 2].max() < 30 and 1 < np.abs(p[:, 0]).min() and np.abs(p[:, 0]).max() < 33 and np.abs(p[:, 1]).max() < 18 and np.median(sizes[k]) < 0.33
        if climbs or deep[way[0]]:
            deep[way[1:]] = True
            families[k] = len(names) - (2 if begin[0] > 0 else 1)
    say(len(out), 'branches,', round(sum(length(w) for w in out) / 1000, 2), 'm in all')
    for i, name in enumerate(names):
        mine = [k for k, f in enumerate(families) if f == i]
        if mine:
            r = np.concatenate([sizes[k] for k in mine])
            say(name, len(mine), 'branches,', round(sum(length(out[k]) for k in mine)), 'mm, across', np.percentile(2 * r, [2, 50, 98]).round(2))
    np.savez_compressed(f'{work}/tree.npz', places=np.concatenate(places), sizes=np.concatenate(sizes), starts=starts, families=families, names=names, links=np.concatenate(links), link_ends=np.cumsum([len(w) for w in links]), nodes=np.concatenate(out), before=before, at=at, family=family, gap=is_gap)


def written(work, name, places, faces, solid, dark, low):
    """One part, with how much light gets to each corner."""
    a, b, c = (places[faces[:, k]] for k in range(3))
    ways = np.cross(b - a, c - a)
    area = np.linalg.norm(ways, axis=1).sum() / 2
    out = np.stack([sum(np.bincount(faces[:, k], ways[:, axis], len(places)) for k in range(3)) for axis in range(3)], -1)
    out /= np.linalg.norm(out, axis=1, keepdims=True) + 1e-9
    volume = np.einsum('ij,ij->i', a, np.cross(b, c)).sum()
    if volume < 0:
        out, faces = -out, faces[:, ::-1]
    hollow = np.zeros(len(places), np.float32)
    for wide, reach in solid:
        hollow += nd.map_coordinates(wide, ((places + reach * out - low) / 0.5 - 0.5).T, order=1, mode='nearest')
    np.savez(f'{work}/{name}.npz', places=(places - low).astype('f4'), normals=out.astype('f4'),
             light=(1 - np.clip(hollow * dark, 0, 0.75)).astype('f4'), faces=faces.astype('u4'))
    return abs(volume) / 6000, area


def shapes(work, pictures):
    """The surfaces, and the slices."""
    from concurrent.futures import ThreadPoolExecutor
    from scipy.spatial import cKDTree
    from skimage import measure
    from prepare import ACROSS, DOWN, draw, taubin
    os.makedirs(pictures, exist_ok=True)
    grid = json.load(open(f'{work}/grid.json'))
    low, size = np.array(grid['low']), np.array(grid['size'])
    t = np.load(f'{work}/tree.npz')
    places, sizes, starts, families, names = (t[k] for k in ('places', 'sizes', 'starts', 'families', 'names'))
    of = np.repeat(families, np.diff(starts))
    mask = unpacked(work, 'mask')
    half = tuple(size // 2)
    occupied = np.zeros(half, np.float32)
    owner = np.zeros(half, np.uint8)

    def surface(i):
        """Smooth tubes as thick as measured. The carotids are too bent for that, so they keep the shape in the scan."""
        # Points close enough to each other that the tubes come out smooth.
        rows = []
        for k in np.nonzero(families == i)[0]:
            p, r = places[starts[k]:starts[k + 1]], sizes[starts[k]:starts[k + 1]]
            far = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]
            s = np.arange(0, far[-1] + 0.05, 0.1)
            rows.append(np.column_stack([np.interp(s, far, p[:, a]) for a in range(3)] + [np.interp(s, far, r)]))
        rows = np.concatenate(rows)
        first = np.floor((rows[:, :3].min(0) - low) / MM).astype(int) - 14
        last = np.ceil((rows[:, :3].max(0) - low) / MM).astype(int) + 15
        field = np.full(last - first, 1.0, np.float32)
        for x, y, z, r in rows:
            at = (np.array([x, y, z]) - low) / MM - 0.5 - first
            n = int(np.ceil((r + 0.6) / MM))
            a = np.round(at).astype(int)
            box = tuple(slice(max(c - n, 0), c + n + 1) for c in a)
            axes = [((np.arange(b.start, min(b.stop, m)) - c) * MM) ** 2 for b, c, m in zip(box, at, field.shape)]
            d = np.sqrt(axes[0][:, None, None] + axes[1][None, :, None] + axes[2][None, None]) - r
            np.minimum(field[box], d, out=field[box])
        if 'carotid' in names[i]:
            box = tuple(slice(max(a, 0), min(b, m)) for a, b, m in zip(first, last, size))
            mine = mask[box]
            spots = np.array(np.nonzero(mine)).T
            away, near = cKDTree(places).query(low + (spots + [b.start for b in box] + np.array(0.5)) * MM)
            mine = np.zeros_like(mine)
            thick = sizes[near] > 0.8
            mine[tuple(spots[(of[near] == i) & thick].T)] = True
            soft = 1.6 * (0.46 - nd.gaussian_filter(np.pad(mine, 2).astype(np.float32), 1.1)[2:-2, 2:-2, 2:-2])
            inner = tuple(slice(b.start - a, b.stop - a) for b, a in zip(box, first))
            field[inner] = np.minimum(np.where(field[inner] < 0.0, field[inner] + 0.15, field[inner]), soft)
        field = nd.gaussian_filter(field, 0.55)
        corners, faces, _, _ = measure.marching_cubes(field, 0)
        # Crumbs that the smoothing left.
        corners = low + (corners + first + 0.5) * MM
        return corners, faces, field < 0, first

    with ThreadPoolExecutor(5) as pool:
        made = list(pool.map(surface, range(len(names))))
    say('made the tubes')
    for i, (_, _, full, first) in enumerate(made):
        spots = (np.array(np.nonzero(full)).T + first) // 2
        spots = spots[((spots >= 0) & (spots < half)).all(1)]
        np.add.at(occupied, tuple(spots.T), 0.125)
        owner[tuple(spots.T)] = i + 1
    solid = [(nd.gaussian_filter(occupied, 0.7 / 0.5), 1.1), (nd.gaussian_filter(occupied, 2 / 0.5), 3)]

    # The brain, from the ordinary scan. Nothing outside it is used, so his face is not in here.
    held = np.load(f'{work}/brain.npz')
    head = np.clip(held['head'], 0, 112) * nd.binary_dilation(held['tissue'], iterations=1) * held['full']
    head = nd.gaussian_filter(head.astype(np.float32), 0.75)
    lumps, _ = nd.label(head > 50)
    head = np.where(nd.binary_dilation(lumps == 1 + np.argmax(np.bincount(lumps.ravel())[1:]), iterations=2), head, 0)
    corners, faces, _, _ = measure.marching_cubes(np.pad(head, 1), 50)
    corners = held['low'] + (taubin(corners, faces, 6) - 1 + 0.5) * 0.7
    # Rooms inside would only cloud the glass.
    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import connected_components
    _, piece = connected_components(coo_matrix((np.ones(3 * len(faces)), (faces.ravel(), np.roll(faces, 1, 1).ravel())), (len(corners),) * 2), False)
    faces = faces[piece[faces[:, 0]] == np.argmax(np.bincount(piece))]
    used = np.unique(faces)
    corners, faces = corners[used], np.searchsorted(used, faces)
    body = nd.affine_transform(held['full'].astype(np.float32), np.eye(3) * 0.5 / 0.7, (low + 0.25 - held['low']) / 0.7 - 0.5, output_shape=half, order=1)
    tissue = nd.affine_transform(held['tissue'].astype(np.float32), np.eye(3) * 0.5 / 0.7, (low + 0.25 - held['low']) / 0.7 - 0.5, output_shape=half, order=1)
    order = [*names, 'arteries_brain']
    owner[(owner == 0) & (tissue > 0.5)] = len(order)
    hull = [(nd.gaussian_filter(tissue, 2), 1.5), (nd.gaussian_filter(tissue, 6), 4)]

    # The slices: how bright each place is, next to the tissue around it, which is 100.
    rise = np.load(f'{work}/rise.npy').astype(np.float32)
    there = np.load(f'{work}/where.npy') > 0
    cut = tuple(slice(0, 2 * n) for n in half)
    def halved(a):
        return a[cut].reshape(half[0], 2, half[1], 2, half[2], 2).mean((1, 3, 5))
    value = 100 * (1 + halved(rise))
    seen = (halved(there.astype(np.float32)) > 0.99) & ((nd.distance_transform_edt(body < 0.5) * 0.5 < 0.8) | (nd.distance_transform_edt((owner == 0) | (owner == len(order))) * 0.5 < 2.5))
    owner[(owner == len(order)) & ~seen] = 0
    kept = np.where(seen, np.clip(12 + value * 0.55, 12, 255), 0).astype(np.uint8)
    facts = {}
    parts = {name: made[i][:2] for i, name in enumerate(names)}
    parts['arteries_brain'] = (corners, faces)
    long = np.array([np.linalg.norm(np.diff(places[a:b], axis=0), axis=1).sum() for a, b in zip(starts, starts[1:])])
    for i, name in enumerate(order):
        is_brain = name == 'arteries_brain'
        cm3, area = written(work, name, *parts[name], hull if is_brain else solid, 0.42 if is_brain else 0.75, low)
        at = np.load(f'{work}/{name}.npz')['places']
        mine = families == i
        facts[name] = {
            'cm3': round(float(cm3), 2 if cm3 < 10 else 0),
            'hu': int(round(float(np.median(value[(owner == i + 1) & seen])))),
            'low': at.min(0).round(1).tolist(),
            'high': at.max(0).round(1).tolist(),
            'middle': ((at.min(0) + at.max(0)) / 2).round(1).tolist(),
            'cut': False,
            **({} if is_brain else {'tubes': {'mm': round(float(long[mine].sum())), 'ends': int(mine.sum())}, 'wide': [round(float(w), 1) for w in 2 * np.percentile(sizes[np.isin(of, i)], [2, 98])]}),
        }
        say(name, facts[name], len(parts[name][1]), 'triangles', round(area / 100), 'cm2')
    sheets = draw(kept, pictures, 'mri')
    owner.transpose(2, 1, 0).tofile(f'{work}/owner.raw')
    json.dump({'facts': facts, 'order': order, 'slices': {'size': [int(n) for n in half], 'low': [0, 0, 0], 'across': ACROSS, 'down': DOWN, 'sheets': sheets}, 'size': [int(n) for n in half], 'mm': 0.5}, open(f'{work}/facts.json', 'w'))
    say(half, sheets, 'sheets,', sum(os.path.getsize(f'{pictures}/mri-{i}.webp') for i in range(sheets)) // 1000, 'kB')


def flow(work, target):
    """Lines along which the blood runs, from where it comes in to each end, spread over the width."""
    t = np.load(f'{work}/tree.npz')
    grid = json.load(open(f'{work}/grid.json'))
    low, size = np.array(grid['low']), np.array(grid['size']) // 2 * 0.5
    places, sizes, starts, families, names, nodes, before = (t[k] for k in ('places', 'sizes', 'starts', 'families', 'names', 'nodes', 'before'))
    # Each point as smoothed on its own branch.
    smooth, wide = {}, {}
    for a, b in zip(starts, starts[1:]):
        for i in range(a, b):
            if nodes[i] not in smooth or i > a:
                smooth[nodes[i]], wide[nodes[i]] = places[i], sizes[i]
    on = {int(way[0]): way for way in np.split(t['links'], t['link_ends'][:-1])}
    at = t['at']
    rng = np.random.default_rng(3)
    head, chunks, written_ = [], [], 0
    for i, name in enumerate(names):
        lines, longs = [], []
        for k in np.nonzero(families == i)[0]:
            node, way, r = nodes[starts[k + 1] - 1], [], []
            while node >= 0:
                way.append(smooth.get(node, at[node]))
                r.append(wide.get(node, r[-1] if r else 0.3))
                if node in on:
                    for q in on[node][1:-1]:
                        way.append(smooth.get(q, at[q]))
                        r.append(wide.get(q, r[-1]))
                    node = on[node][-1]
                else:
                    node = before[node]
            way, r = np.array(way[::-1]), np.array(r[::-1])
            if len(way) < 6:
                continue
            way, r = nd.gaussian_filter1d(way, 2, axis=0, mode='nearest'), nd.gaussian_filter1d(r, 4, mode='nearest')
            far = np.r_[0, np.cumsum(np.linalg.norm(np.diff(way, axis=0), axis=1))]
            lines.append((way, r, far))
            longs.append(far[-1])
        count = int(np.clip(round(np.percentile(longs, 90) / 1.6), 12, 110))
        points = []
        for way, r, far in lines:
            s = np.linspace(0, far[-1], count)
            p = np.stack([np.interp(s, far, way[:, a]) for a in range(3)], -1)
            # A place within the artery that the line keeps all along.
            off = rng.normal(size=3)
            off *= 0.75 * rng.random() ** 0.5 / np.linalg.norm(off)
            points.append(p + off * np.interp(s, far, r)[:, None])
        x, y, z = np.moveaxis(np.array(points) - low - size / 2, 2, 0)
        steps = np.round(np.stack([-x, z, y], 2) * 20).astype(np.int32)
        steps = np.diff(steps, axis=1, prepend=0).astype('<i2').transpose(2, 1, 0)
        raw = steps.tobytes()
        raw = raw[::2] + raw[1::2]
        head.append({'id': name.replace('arteries_', 'flow_'), 'strands': len(points), 'points': count, 'mm': round(float(np.mean(longs))), 'known': True, 'all': len(points), 'from': written_})
        chunks.append(raw)
        written_ += len(raw)
    text = json.dumps(head, separators=(',', ':')).encode()
    text += b' ' * (-len(text) % 4)
    data = gzip.compress(struct.pack('<I', len(text)) + text + b''.join(chunks), 9, mtime=0)
    open(f'{target}/fibres.bin', 'wb').write(data)
    say(sum(h['strands'] for h in head), 'lines,', len(data) // 1000, 'kB', [(h['id'], h['strands'], h['points'], h['mm']) for h in head])


if __name__ == '__main__':
    STAGES = {'align': align, 'brain': brain, 'trace': trace, 'tubes': tubes, 'lines': lines, 'join': join, 'tree': tree, 'shapes': shapes, 'flow': flow}
    STAGES[sys.argv[1]](*sys.argv[2:])
