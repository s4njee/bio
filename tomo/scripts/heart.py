"""A beating heart in 3D, from slices that were taken in three directions.

    python -I heart.py volumes <zip of the scans> <working folder>
    python -I heart.py segment <working folder>
    python -I heart.py motion <working folder>
    python -I heart.py build <zip of the scans> <working folder> <folder for the pictures>
    node pack.ts <working folder> <folder of the scan in public>

Each slice is 10 mm thick and 1.25 mm fine, and shows 20 moments of a beat. Where slices of different
directions cross, the fine side of one fills the gaps of the others.
"""
import os
import sys
import time
import zipfile
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor

import numpy as np
from scipy import ndimage as nd
from scipy import sparse
from scipy.sparse.linalg import cg

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from dicom import read  # noqa: E402

PERSON = 'SCD0004501'
STACKS = ['CINESAX_1100', 'CINELAX_1103', 'CINELAX_1105', 'CINELAX_1108']
MOMENTS = 20
MM = 1.5
THICK = 10.0
# How far the box goes from the middle: to the left, back and down, and to the right, front and up.
REACH = np.array([[85, 85, 80], [85, 80, 100]])
start = time.time()


def say(*what):
    print(f'{time.time() - start:5.1f} s', *what, flush=True)


class Slice:
    """One place, at all moments. Places are in mm: to the right, to the front, up."""

    def __init__(self, stack, pictures):
        first = pictures[0]
        self.stack = stack
        # In the file, mm count to the left, back and up.
        flip = np.array([-1, -1, 1.0])
        self.corner = np.array(first['corner']) * flip
        self.along = np.array(first['ways'][:3]) * flip * first['mm'][1]
        self.down = np.array(first['ways'][3:]) * flip * first['mm'][0]
        self.out = np.cross(self.along, self.down)
        self.out /= np.linalg.norm(self.out)
        self.pictures = np.stack([p['picture'] for p in pictures]).astype(np.float32)
        self.shift = np.zeros(3)
        self.beat = float(first['beat'])

    def points(self, step=1):
        rows, columns = np.mgrid[: self.pictures.shape[1] : step, : self.pictures.shape[2] : step]
        return self.corner + self.shift + columns[..., None] * self.along + rows[..., None] * self.down


def slices_of(path):
    out = []
    with zipfile.ZipFile(path) as file:
        for stack in STACKS:
            places = defaultdict(list)
            for name in file.namelist():
                if name.startswith(f'{PERSON}/{stack}/') and name.endswith('.dcm'):
                    one = read(file.read(name))
                    places[tuple(np.round(one['corner'], 1))].append(one)
            for pictures in places.values():
                pictures.sort(key=lambda one: float(one['trigger']))
                assert len(pictures) == MOMENTS, (stack, len(pictures))
                out.append(Slice(stack, pictures))
    return out


class Grid:
    def __init__(self, low, high, mm):
        self.low, self.mm = np.array(low, float), mm
        self.shape = tuple(np.ceil((np.array(high) - low) / mm).astype(int))

    def points(self):
        return np.stack(np.meshgrid(*[self.low[k] + self.mm * np.arange(self.shape[k]) for k in range(3)], indexing='ij'), -1)


def share(one, at, pictures, reach):
    """What one slice says about the points close to it, and how much that counts."""
    off = at - one.corner - one.shift
    far = off @ one.out
    near = np.flatnonzero(np.abs(far) < 2.2 * reach)
    c = off[near] @ one.along / (one.along @ one.along)
    r = off[near] @ one.down / (one.down @ one.down)
    ok = (c >= 0) & (r >= 0) & (c <= one.pictures.shape[2] - 1) & (r <= one.pictures.shape[1] - 1)
    near, w = near[ok], np.exp(-((far[near[ok]] / reach) ** 2) / 2).astype(np.float32)
    places = np.stack([r[ok], c[ok]])
    return near, w, np.stack([w * nd.map_coordinates(p, places, order=1) for p in pictures])


def rough(slices, grid, values, reach=3.5):
    """Each point as the mean of what slices close to it show. `values` gives the pictures."""
    at = grid.points().reshape(-1, 3)
    total, weight = np.zeros((len(values(slices[0])), len(at)), np.float32), np.full(len(at), 1e-4, np.float32)
    with ThreadPoolExecutor(8) as pool:
        for near, w, seen in pool.map(lambda one: share(one, at, values(one), reach), slices):
            total[:, near] += seen
            weight[near] += w
    return (total / weight).reshape(-1, *grid.shape), weight.reshape(grid.shape)


HELD = [0.0004, 0.005]


def held(one, shift):
    """What a shift costs. Across its thickness a slice says little about where it lies, so that costs more."""
    across = float(shift @ one.out)
    return HELD[0] * (float(shift @ shift) - across ** 2) + HELD[1] * across ** 2


def settle(slices, grid, middle):
    """People breathe in a little differently each time, so slices don't quite meet. This moves them."""
    chosen = [0, 3, 6, 9, 13, 17]
    soft = {id(one): np.stack([nd.gaussian_filter(np.sqrt(one.pictures[t]), 0.9) for t in chosen]) for one in slices}
    tries = np.array([[x, y, z] for x in (-1, 0, 1) for y in (-1, 0, 1) for z in (-1, 0, 1)], float)
    at = grid.points().reshape(-1, 3)

    def better(one, total, weight, own, size):
        near, w, seen = own
        total, weight = total.copy(), weight.copy()
        total[:, near] -= seen
        weight[near] -= w
        volume = (total / weight.clip(1e-4)).reshape(-1, *grid.shape)
        weight = weight.reshape(grid.shape)
        points = one.points(2)
        close = np.linalg.norm(points - middle, axis=-1) < 72
        points, seen = points[close], soft[id(one)][:, ::2, ::2][:, close]
        best = (-9, np.zeros(3))
        for by in tries * size:
            here = ((points + by - grid.low) / grid.mm).T
            ok = nd.map_coordinates(weight, here, order=1, cval=0) > 0.3
            if ok.sum() < 500:
                continue
            a = np.concatenate([nd.map_coordinates(v, here[:, ok], order=1) for v in volume])
            score = np.corrcoef(a, seen[:, ok].ravel())[0, 1] - held(one, one.shift + by)
            if score > best[0]:
                best = (score, by)
        return best

    with ThreadPoolExecutor(8) as pool:
        for size in (4, 3, 2, 2, 1, 1, 0.5):
            own = list(pool.map(lambda one: share(one, at, soft[id(one)], 3.0), slices))
            total, weight = np.zeros((len(chosen), len(at)), np.float32), np.zeros(len(at), np.float32)
            for near, w, seen in own:
                total[:, near] += seen
                weight[near] += w
            best = list(pool.map(lambda pair: better(pair[0], total, weight, pair[1], size), zip(slices, own)))
            for one, (_, by) in zip(slices, best):
                one.shift = one.shift + 0.7 * by
            mean = np.mean([one.shift for one in slices], 0)
            for one in slices:
                one.shift = one.shift - mean
            say(f'moved by up to {size} mm: agreement {np.mean([b[0] for b in best if b[0] > -9]):.3f}')


def sharp(slices, grid, first, stiff):
    """The volume that would give just these slices, if one cut it as thick as the scanner did."""
    n = int(np.prod(grid.shape))
    rows, cols, vals, data, count = [], [], [], [], 0
    across = np.linspace(-0.4, 0.4, 5) * THICK
    share = np.exp(-((across / (0.42 * THICK)) ** 2) * 1.4)
    share /= share.sum()
    for one in slices:
        points = one.points().reshape(-1, 3)
        at0 = (points - grid.low) / grid.mm
        ok = np.flatnonzero(((at0 > 1) & (at0 < np.array(grid.shape) - 2)).all(1))
        for off, part in zip(across, share):
            at = at0[ok] + off * one.out / grid.mm
            at = np.clip(at, 0, np.array(grid.shape) - 1.001)
            low = at.astype(int)
            f = at - low
            for corner in np.ndindex(2, 2, 2):
                w = np.prod(np.where(corner, f, 1 - f), 1) * part
                rows.append(count + np.arange(len(ok)))
                cols.append(np.ravel_multi_index((low + corner).T, grid.shape))
                vals.append(w.astype(np.float32))
        data.append(one.pictures.reshape(MOMENTS, -1)[:, ok])
        count += len(ok)
    a = sparse.csr_matrix((np.concatenate(vals), (np.concatenate(rows), np.concatenate(cols))), (count, n))
    b = np.concatenate(data, 1)
    ata = (a.T @ a).tocsr()
    say('equations', a.shape, ata.nnz)
    def smooth(v):
        v = v.reshape(grid.shape)
        out = np.zeros_like(v)
        for k in range(3):
            d = np.diff(v, axis=k)
            pad = [(0, 0)] * 3
            pad[k] = (1, 1)
            out -= np.diff(np.pad(d, pad), axis=k)
        return out.ravel()
    op = sparse.linalg.LinearOperator((n, n), matvec=lambda v: ata @ v + stiff * smooth(v), dtype=np.float32)
    with ThreadPoolExecutor(8) as pool:
        solved = list(pool.map(lambda t: cg(op, a.T @ b[t], first[t].ravel(), maxiter=22, rtol=1e-3)[0], range(MOMENTS)))
    return np.stack(solved).reshape(MOMENTS, *grid.shape).astype(np.float32)


def volumes(path, work):
    slices = slices_of(path)
    say(len(slices), 'slices')
    # The three stacks were all aimed at the heart, so it lies where their middles meet.
    outs, fars = [], []
    for stack in STACKS[:3]:
        some = [one for one in slices if one.stack == stack]
        outs.append(some[0].out)
        fars.append(np.mean([one.corner @ some[0].out for one in some]))
    middle = np.linalg.solve(np.array(outs), fars)
    say('middle', middle.round())
    low, high = middle - REACH[0], middle + REACH[1]
    settle(slices, Grid(low, high, 3.0), middle)
    say('shifts in mm', [round(float(np.linalg.norm(one.shift)), 1) for one in slices])
    grid = Grid(low, high, MM)
    first, weight = rough(slices, grid, lambda one: one.pictures)
    out = sharp(slices, grid, first, 0.25)
    say('volumes', out.shape)
    sax = slices[0]
    np.savez(f'{work}/volumes.npz', volumes=out.clip(0).astype(np.float16), rough=first.astype(np.float16), weight=weight, low=grid.low, mm=MM, middle=middle, axes=np.stack([sax.along / 1.25, sax.down / 1.25, sax.out]), beat=np.mean([one.beat for one in slices]), shifts=np.stack([one.shift for one in slices]))
    say('done')


# What was seen by eye when the heart is full: balls in mm from the middle of the box, along the axes of
# the heart: across, down and from its tip to its base. The last number is how large the ball is.
SEEN = {
    'lv': [(20, 9, -50, 5), (21, 13, -42, 9.5), (22, 15, -30, 12.5), (24, 17, -18, 15.5), (26, 18, -6, 16.5), (26, 18, 2, 16.5), (24, 19, 7, 13), (8, 12, 7, 5)],
    'rv': [(-16, 16, -42, 5), (-20, 14, -36, 7), (-25, 12, -30, 9), (-24, 10, -24, 11), (-22, 8, -18, 13), (-22, 6, -12, 14),
           (-26, 12, -6, 13), (-27, 16, 0, 11), (-10, -14, -9, 8), (-3, -22, -6, 8), (1, -24, -1, 9)],
    'la': [(22, 18, 20, 7), (14, 21, 25, 7), (12, 18, 31, 8), (12, 17, 37, 9), (12, 17, 43, 11), (6, 17, 50, 10), (-6, 14, 53, 7), (6, 14, 56, 8), (18, 14, 55, 7)],
    'ra': [(-33, 24, 17, 7), (-33, 27, 24, 9), (-29, 22, 30, 10), (-31, 18, 36, 8), (-28, 8, 41, 6), (-27, 0, 48, 5)],
    'aorta': [(-12, 2, 13, 6), (-14, -8, 19, 8), (-14, -17, 25, 8), (-17, -24, 31, 9), (-14, -36, 37, 9), (-11, -48, 43, 8)],
    'pulmonary': [(8, -27, 8, 8), (8, -28, 13, 9), (10, -30, 19, 10), (14, -30, 25, 10), (17, -30, 31, 10), (23, -30, 37, 9), (30, -22, 43, 7), (42, -16, 48, 6)],
}
NAMES = ['lv', 'rv', 'la', 'ra', 'aorta', 'pulmonary', 'muscle', 'other']


def balls(name, frame, more=0.0):
    """How far each point lies outside the chain of balls."""
    chain = np.array(SEEN[name], float)
    out = np.full(frame.shape[:-1], 1e9)
    for (a, b) in zip(chain[:-1], chain[1:]):
        for t in np.linspace(0, 1, 4):
            m = a + (b - a) * t
            out = np.minimum(out, np.linalg.norm(frame - m[:3], axis=-1) - m[3])
    return out - more


def flat(volume, blood):
    """Close to the chest everything is brighter. This makes blood 1 everywhere."""
    n = np.stack(np.meshgrid(*[np.linspace(-1, 1, k) for k in volume.shape], indexing='ij'), -1).reshape(-1, 3)
    terms = np.concatenate([np.ones((len(n), 1)), n, n ** 2, n[:, :1] * n[:, 1:2], n[:, 1:2] * n[:, 2:], n[:, :1] * n[:, 2:]], 1)
    use = blood.ravel()
    fit = np.linalg.lstsq(terms[use], np.log(volume.ravel()[use].clip(1)), rcond=None)[0]
    return np.exp((terms @ fit).clip(np.log(80), np.log(1500))).reshape(volume.shape).astype(np.float32)


def opened(work):
    z = np.load(f'{work}/volumes.npz')
    both = 0.5 * (z['volumes'].astype(np.float32) + z['rough'].astype(np.float32))
    grid = Grid(z['low'], z['low'] + np.array(both.shape[1:]) * float(z['mm']) - 1e-6, float(z['mm']))
    frame = (grid.points() - z['middle']) @ z['axes'].T
    return z, both, grid, frame


def segment(work):
    from skimage.segmentation import random_walker
    z, both, grid, frame = opened(work)
    # The last moment comes just before the first one, so both help against noise.
    volume = nd.gaussian_filter(both[0], 0.6)
    far = {name: balls(name, frame) for name in SEEN}
    blood = np.min(np.stack(list(far.values())), 0) < -2
    shade = flat(volume, blood)
    light = volume / shade
    say('blood', np.percentile(light[blood], [5, 50, 95]).round(2))
    marks = np.zeros(volume.shape, np.int32)
    nearest = np.min(np.stack(list(far.values())), 0)
    marks[nearest > 17] = 8
    marks[(nearest > 5) & (light < 0.3) & ((far['lv'] > 11) | (frame[..., 2] > 8))] = 8
    # Muscle: the darker ring around the left chamber.
    ring = (far['lv'] > 4) & (far['lv'] < 9) & (light < 0.64) & (frame[..., 2] < 6) & (far['rv'] > 2)
    ring = nd.binary_opening(ring)
    marks[ring] = 7
    for i, name in enumerate(NAMES[:6], 1):
        marks[(far[name] < 0) & (light > 0.6)] = i
    data = light.clip(0, 1.5)
    chances = random_walker(data, marks, beta=260, mode='cg_j', tol=2e-3, return_full_prob=True)
    chances = np.stack([nd.gaussian_filter(c, 0.7) for c in chances])
    label = chances.argmax(0) + 1
    # The scan is too coarse for the wall to come out whole, so it is closed: at least 5 mm thick, and
    # at most 12 mm.
    room = nd.binary_opening(label == 1, iterations=1)
    away = nd.distance_transform_edt(~room) * MM
    pump = frame[..., 2] < 4 + 0.12 * (frame[..., 0] - 20)
    wall = pump & ~room & ((away < 5) | ((label == 7) & (away < 12)))
    wall = nd.binary_closing(wall | room, iterations=2) & ~room & pump
    label = np.where(wall, 7, np.where(label == 7, 8, np.where((label == 1) & ~room, 8, label)))
    for i in range(1, 8):
        lumps, n = nd.label(label == i)
        if n > 1:
            label[(lumps > 0) & (lumps != np.bincount(lumps.ravel())[1:].argmax() + 1)] = 8
    ml = float(z['mm']) ** 3 / 1000
    for i, name in enumerate(NAMES[:7], 1):
        say(name, round((label == i).sum() * ml, 1), 'ml')
    np.savez(f'{work}/label.npz', label=label.astype(np.uint8), chances=chances.astype(np.float16), light=light.astype(np.float16), shade=shade)


def gradient(v):
    return np.stack([nd.correlate1d(v, [-0.5, 0, 0.5], axis=k, mode='nearest') for k in range(3)])


LEVELS = ((4, 50, 1.0), (2, 60, 1.0), (1, 25, 1.3))


def follow(still, moving, levels=LEVELS):
    """Where each point of the first picture has gone in the second one, in points (Thirion's demons)."""
    field = np.zeros((3, *still.shape), np.float32)
    shape = still.shape
    for coarse, rounds, stiff in levels:
        size = tuple(-(-n // coarse) for n in shape)
        def small(v):
            return nd.zoom(nd.gaussian_filter(v, 0.5 * coarse) if coarse > 1 else v, [a / b for a, b in zip(size, v.shape)], order=1)
        a, b = small(still), small(moving)
        ratio = [n / m for n, m in zip(size, field.shape[1:])]
        field = np.stack([nd.zoom(f, ratio, order=1) * k for f, k in zip(field, ratio)])
        at = np.stack(np.meshgrid(*[np.arange(n, dtype=np.float32) for n in size], indexing='ij'))
        slope = gradient(a)
        for _ in range(rounds):
            seen = nd.map_coordinates(b, at + field, order=1, mode='nearest')
            off = a - seen
            both = 0.5 * (slope + gradient(seen))
            step = both * off / ((both ** 2).sum(0) + off ** 2 * 0.5 + 1e-3)
            field = np.stack([nd.gaussian_filter(f + nd.gaussian_filter(s, 0.8), stiff) for f, s in zip(field, step)])
    ratio = [n / m for n, m in zip(shape, field.shape[1:])]
    return np.stack([nd.zoom(f, ratio, order=1) * k for f, k in zip(field, ratio)]).astype(np.float32)


def one_moment(job):
    work, t = job
    z, both, grid, _ = opened(work)
    shade = np.load(f'{work}/label.npz')['shade']
    def ready(v):
        return nd.gaussian_filter(v / shade, 0.6).clip(0, 1.4)
    return follow(ready(both[0]), ready(both[t]))


def motion(work):
    from multiprocessing import Pool
    with Pool(8) as pool:
        fields = [None] + pool.map(one_moment, [(work, t) for t in range(1, MOMENTS)], chunksize=1)
    fields[0] = np.zeros_like(fields[1])
    fields = np.stack(fields)
    # A beat goes round, so what is left after a few overtones is mostly noise.
    waves = np.fft.rfft(fields, axis=0)
    waves[7:] = 0
    fields = np.fft.irfft(waves, MOMENTS, axis=0).astype(np.float32)
    fields -= fields[:1]
    say('fields', fields.shape)
    np.save(f'{work}/fields.npy', fields.astype(np.float16))
    chances = np.load(f'{work}/label.npz')['label']
    # How much each part swells and shrinks, from how the field stretches.
    ml = MM ** 3 / 1000
    for i, name in enumerate(NAMES[:7], 1):
        sizes = []
        inside = chances == i
        for f in fields.astype(np.float32):
            d = np.stack([gradient(f[k]) for k in range(3)])
            j = np.moveaxis(d, (0, 1), (-2, -1)) + np.eye(3)
            sizes.append(np.linalg.det(j[inside]).sum() * ml)
        say(f'{name:9s}', ' '.join(f'{v:4.0f}' for v in sizes))


# Which slices are shown for each way of cutting, and how large a piece of them.
FILM = {'top': ['CINESAX_1100'], 'front': ['CINELAX_1105', 'CINELAX_1108'], 'side': ['CINELAX_1103']}
TILE, TILES_ACROSS, MODES = 144, 8, 8


def skin(label, i):
    """A smooth surface around one part, in points of the grid, finer than the grid itself."""
    from skimage import measure
    from prepare import taubin
    mask = label == i
    soft = lambda one: nd.gaussian_filter(np.pad(one, 4).astype(np.float32), 1.9)
    pad = soft(mask)
    if NAMES[i - 1] == 'muscle':
        # Outside and inside are smoothed one by one, or the wall would melt away.
        whole = nd.binary_closing(mask | (label == 1), iterations=3)
        reach = nd.binary_dilation(mask, iterations=5)
        pad = np.minimum(soft(whole & reach | mask), 1 - soft(label == 1))
    fine = nd.zoom(pad, 2, order=3, grid_mode=False)
    scale = (np.array(pad.shape) - 1) / (np.array(fine.shape) - 1)
    places, faces, _, _ = measure.marching_cubes(fine, 0.46, method='lewiner')
    places = taubin(places, faces, 24)
    a, b, c = (places[faces[:, k]] for k in range(3))
    each = np.cross(b - a, c - a)
    out = np.stack([sum(np.bincount(faces[:, k], each[:, x], len(places)) for k in range(3)) for x in range(3)], 1)
    out /= np.linalg.norm(out, axis=1, keepdims=True) + 1e-9
    if np.einsum('ij,ij->', a, np.cross(b, c)) < 0:
        out, faces = -out, faces[:, ::-1]
    wide = [nd.gaussian_filter(np.pad(mask, 4).astype(np.float32), r / 1.6) for r in (3, 6)]
    places = places * scale
    hollow = sum(nd.map_coordinates(w, (places + r * out).T, order=1, mode='nearest') for w, r in zip(wide, (3, 6)))
    return places - 4, out, faces, 1 - np.clip(hollow * 1.1, 0, 0.75)


def back(field):
    """The other way round: where each point of a later moment was when the heart was full."""
    at = np.stack(np.meshgrid(*[np.arange(n, dtype=np.float32) for n in field.shape[1:]], indexing='ij'))
    inverse = -field
    for _ in range(14):
        inverse = -np.stack([nd.map_coordinates(one, at + inverse, order=1, mode='nearest') for one in field])
    return at + inverse


def build(path, work, pictures):
    import json
    from PIL import Image
    os.makedirs(pictures, exist_ok=True)
    z = np.load(f'{work}/volumes.npz')
    label = np.load(f'{work}/label.npz')['label']
    fields = np.load(f'{work}/fields.npy').astype(np.float32)
    low, axes, size = z['low'], z['axes'], np.array(label.shape)
    # Other scans have an aorta too, so these get names of their own.
    names = [f'beat_{name}' for name in NAMES[:7]]
    # The page turns everything around the middle of the box, so the heart is put there.
    of_heart = np.isin(label, range(1, 8))
    centre = low + MM * np.array([(a.min() + a.max()) / 2 for a in np.nonzero(of_heart)])
    offset = size * MM / 2 - centre
    with ThreadPoolExecutor(8) as pool:
        parts = dict(zip(names, pool.map(lambda i: skin(label, i), range(1, 8))))
        soft = list(pool.map(lambda one: [nd.gaussian_filter(f, 0.8) for f in one], fields))
        moves = list(pool.map(lambda name: np.stack([[nd.map_coordinates(f, parts[name][0].T, order=1, mode='nearest') for f in one] for one in soft]), names))
    say('surfaces', {name: len(one[0]) for name, one in parts.items()})
    # A few patterns of movement, mixed in changing amounts, are enough for the whole beat.
    every = np.concatenate(moves, 2) * MM
    u, s, v = np.linalg.svd(every.reshape(MOMENTS, -1), full_matrices=False)
    kept = (u[:, :MODES] * s[:MODES]) @ v[:MODES]
    off = np.linalg.norm((kept - every.reshape(MOMENTS, -1)).reshape(MOMENTS, 3, -1), axis=1)
    say(f'{MODES} patterns: off by {off.mean():.2f} mm on average, {np.percentile(off, 99.9):.2f} at most; moves up to {np.linalg.norm(every, axis=1).max():.1f} mm')
    most = np.abs(v[:MODES]).max(1)
    amounts = u[:, :MODES] * s[:MODES] * most / 127
    patterns = (v[:MODES] / most[:, None] * 127).reshape(MODES, 3, -1)
    facts, first = {}, 0
    ml = MM ** 3 / 1000
    slopes = [np.moveaxis(np.stack([gradient(one) for one in f]), (0, 1), (-2, -1)) + np.eye(3) for f in fields]
    light = np.load(f'{work}/label.npz')['light']
    for i, name in enumerate(names, 1):
        at, out, faces, lit = parts[name]
        inside = label == i
        beat = [round(float(np.linalg.det(j[inside]).sum() * ml), 1) for j in slopes]
        where = np.argwhere(inside)
        mm = lambda v: [round(float(x), 1) for x in np.asarray(v) * MM + low + offset]
        facts[name] = {'cm3': beat[0], 'hu': int(round(100 * float(np.median(light[inside])))), 'low': mm(where.min(0)), 'high': mm(where.max(0)), 'middle': mm(where.mean(0)), 'cut': name in ('beat_aorta', 'beat_pulmonary'), 'beat': beat}
        np.savez(f'{work}/{name}.npz', places=(at * MM + low + offset).astype('f4'), normals=out.astype('f4'), light=lit.astype('f4'), faces=faces.astype('u4'),
                 moves=np.moveaxis(patterns[:, :, first:first + len(at)], 2, 0).astype('f4'))
        first += len(at)
    say({name: (min(f['beat']), max(f['beat'])) for name, f in facts.items()})

    # The slices as they were taken.
    slices = slices_of(path)
    for one, shift in zip(slices, z['shifts']):
        one.shift = shift
    heart = centre
    chosen, ways = [], {}
    page = lambda v: [round(float(x), 2) for x in (-v[0], v[2], v[1])]
    for way, stacks in FILM.items():
        some = []
        for stack in stacks:
            for one in slices:
                # The second stack only adds what the first one doesn't reach.
                far = (one.corner + one.shift - heart) @ one.out
                if one.stack == stack and all(abs(far - other) > 6 for other, _ in some):
                    some.append((far, one))
        some.sort(key=lambda pair: pair[0])
        ways[way] = {'first': len(chosen), 'planes': []}
        for _, one in some:
            r0, c0 = (int(round(float((heart - one.corner) @ d / (d @ d)))) - TILE // 2 for d in (one.down, one.along))
            r0, c0 = max(0, min(256 - TILE, r0)), max(0, min(256 - TILE, c0))
            corner = one.corner + one.shift + (c0 - 0.5) * one.along + (r0 - 0.5) * one.down - heart
            ways[way]['planes'].append({'corner': page(corner), 'along': page(one.along * TILE), 'down': page(one.down * TILE)})
            chosen.append((one, r0, c0))
    say('film', {way: len(w['planes']) for way, w in ways.items()})
    white = np.median([np.percentile(one.pictures[:, r:r + TILE, c:c + TILE], 90) for one, r, c in chosen])
    down = -(-len(chosen) // TILES_ACROSS)
    owner = np.zeros((MOMENTS, len(chosen), TILE, TILE), np.uint8)

    def picture(t):
        before = back(fields[t])
        sheet = np.zeros((down * TILE, TILES_ACROSS * TILE), np.uint8)
        for i, (one, r, c) in enumerate(chosen):
            y, x = divmod(i, TILES_ACROSS)
            grey = (one.pictures[t, r:r + TILE, c:c + TILE] / white).clip(0, 1.45) / 1.45
            sheet[y * TILE:(y + 1) * TILE, x * TILE:(x + 1) * TILE] = (255 * grey ** 0.8).round().clip(6, 255)
            at = ((one.points()[r:r + TILE, c:c + TILE] - low) / MM).reshape(-1, 3).T
            then = np.stack([nd.map_coordinates(b, at, order=1, cval=-9) for b in before])
            who = nd.map_coordinates(label, then, order=0, cval=0).reshape(TILE, TILE)
            owner[t, i] = np.where(who < 8, nd.median_filter(who, 3), 0) * (who < 8)
        Image.fromarray(sheet).save(f'{pictures}/film-{t}.webp', quality=80, method=6)

    with ThreadPoolExecutor(8) as pool:
        list(pool.map(picture, range(MOMENTS)))
    owner.tofile(f'{work}/owner.raw')
    json.dump({'facts': facts, 'order': names, 'slices': {'size': size.tolist(), 'low': [0, 0, 0], 'across': TILES_ACROSS, 'down': down, 'sheets': MOMENTS},
               'film': {'tile': TILE, 'count': len(chosen), 'ways': ways},
               'beat': {'moments': MOMENTS, 'ms': round(float(z['beat'])), 'amounts': np.round(amounts, 5).tolist()},
               'size': size.tolist(), 'mm': MM}, open(f'{work}/facts.json', 'w'))
    say('pictures', sum(os.path.getsize(f'{pictures}/film-{t}.webp') for t in range(MOMENTS)) // 1000, 'kB')


if __name__ == '__main__':
    {'volumes': volumes, 'segment': segment, 'motion': motion, 'build': build}[sys.argv[1]](*sys.argv[2:])
