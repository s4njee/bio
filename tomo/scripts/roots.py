"""Turns the scans of one volunteer's lower spinal canal into shapes and pictures.

    python roots.py <folder of the person> <working folder> <folder for pictures>

The person: sub-04 of the lumbosacral nerve root set from Fudan University (Figshare collection
7372564), CC BY 4.0. Used here:

  sub-04_CISS.nii.gz       fine slices across, 0.35 mm wide and 1.8 mm apart, over 13 cm
  sub-04_T2TSE.nii.gz      slices from the side, 0.63 mm wide and 3.3 mm apart, over the whole back
  sub-04_Cord.stl, markers.zip   what the makers outlined and marked

The makers followed one root on each side from L1 to S2 through the fine slices. Below them they
marked only the knot at which each root ends. The cord and the outline of the upper sac are theirs too.
Made here: the lower sac, from the side slices; the way of each root between the fine slices and its
knot, which nobody followed; and all threads that the fine slices show, by how dark they are.

All is counted in mm to the person's right, to the front, up. Other than for the other scans there is
no need for `prepare.py surfaces`, because most shapes came as shapes.
"""
import json
import os
import struct
import sys
import zipfile

import gzip
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
from skimage import measure

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from brain import largest, say  # noqa: E402
from prepare import ACROSS, DOWN, draw, taubin  # noqa: E402

MM = 0.4
SIZE = (200, 196, 800)
LOW = np.array([-30.0, -95, -714])
LEVELS = ('L1', 'L2', 'L3', 'L4', 'L5', 'S1', 'S2')
# Between these heights the fine slices are good, and the makers followed the roots.
FINE = (-519.0, -409.0)


def scan(path):
    data = gzip.open(path).read()
    size = struct.unpack('<8h', data[40:56])[1:4]
    where = np.eye(4)
    where[:3] = np.array(struct.unpack('<12f', data[280:328])).reshape(3, 4)
    start = int(struct.unpack('<f', data[108:112])[0])
    return np.frombuffer(data, '<i2', int(np.prod(size)), start).reshape(size, order='F').astype(np.float32), where


def onto(volume, where, order=1):
    back = np.linalg.inv(where)
    turn, shift = back[:3, :3], back[:3, 3]
    return nd.affine_transform(volume, turn * MM, turn @ (LOW + MM / 2) + shift, output_shape=SIZE, order=order)


def shape(path):
    """The corners and triangles of an STL file, with its own left and back turned to right and front."""
    data = open(path, 'rb').read()
    count = struct.unpack('<I', data[80:84])[0]
    every = np.frombuffer(data, np.dtype([('n', '<3f4'), ('p', '<9f4'), ('a', '<u2')]), count, 84)['p'].reshape(-1, 3)
    corners, which = np.unique(every.round(4), axis=0, return_inverse=True)
    return corners * [-1, -1, 1], which.reshape(-1, 3)


def marks(path):
    """All points the makers set for this person, by the name of the file."""
    pack = zipfile.ZipFile(path)
    out = {}
    for name in pack.namelist():
        if '/sub-04/' in name and name.endswith('.json'):
            one = json.loads(pack.read(name))['markups'][0]['controlPoints']
            out[name.split('sub-04_')[-1][:-5]] = np.array([p['position'] for p in one]) * [-1, -1, 1]
    return out


def ball(middle, wide):
    grid = np.mgrid[-12:13, -12:13, -12:13] / 10
    places, faces, _, _ = measure.marching_cubes(1.2 - np.linalg.norm(grid, axis=0), 0.2)
    places = (places - 12) / 10
    a, b, c = (places[faces[:, k]] for k in range(3))
    is_out = np.einsum('ij,ij->i', a, np.cross(b, c)).sum() > 0
    return places * wide + middle, faces if is_out else faces[:, ::-1]


def pipe(way, wide, around=14):
    """A thin tube along a way, closed at both ends."""
    along = np.gradient(way, axis=0)
    along /= np.linalg.norm(along, axis=1, keepdims=True) + 1e-9
    one = np.cross(along, [0, 1.0, 0])
    one /= np.linalg.norm(one, axis=1, keepdims=True)
    two = np.cross(along, one)
    turn = np.arange(around) / around * 2 * np.pi
    rings = way[:, None] + wide * (np.cos(turn)[None, :, None] * one[:, None] + np.sin(turn)[None, :, None] * two[:, None])
    n = len(way)
    i, j = np.meshgrid(np.arange(n - 1), np.arange(around), indexing='ij')
    a, b, c, d = i * around + j, i * around + (j + 1) % around, (i + 1) * around + j, (i + 1) * around + (j + 1) % around
    faces = np.concatenate([np.stack([a, b, c], -1).reshape(-1, 3), np.stack([b, d, c], -1).reshape(-1, 3)])
    j = np.arange(around)
    caps = [np.stack([np.full(around, n * around), (j + 1) % around, j], -1), np.stack([np.full(around, n * around + 1), (n - 1) * around + j, (n - 1) * around + (j + 1) % around], -1)]
    places = np.vstack([rings.reshape(-1, 3), way[0], way[-1]])
    faces = np.concatenate([faces, *caps])
    a, b, c = (places[faces[:, k]] - places.mean(0) for k in range(3))
    is_out = np.einsum('ij,ij->i', a, np.cross(b, c)).sum() > 0
    return places, faces if is_out else faces[:, ::-1]


def write(work, name, places, faces, solid, dark=1.1):
    """One part, with how much light gets to each corner."""
    a, b, c = (places[faces[:, k]] for k in range(3))
    ways = np.cross(b - a, c - a)
    # Corners that share a place share a direction, too.
    out = np.zeros_like(places)
    for k in range(3):
        for axis in range(3):
            out[:, axis] += np.bincount(faces[:, k], ways[:, axis], len(places))
    out /= np.linalg.norm(out, axis=1, keepdims=True) + 1e-9
    volume = np.einsum('ij,ij->i', a, np.cross(b, c)).sum()
    if volume < 0:
        out, faces = -out, faces[:, ::-1]
    hollow = np.zeros(len(places), np.float32)
    for wide, reach in solid:
        hollow += nd.map_coordinates(wide, ((places + reach * out - LOW) / MM - 0.5).T, order=1, mode='nearest')
    np.savez(f'{work}/{name}.npz', places=(places - LOW).astype('f4'), normals=out.astype('f4'),
             light=(1 - np.clip(hollow * dark, 0, 0.78)).astype('f4'), faces=faces.astype('u4'))
    return abs(volume) / 6000


def main(source, work, pictures):
    os.makedirs(work, exist_ok=True)
    os.makedirs(pictures, exist_ok=True)
    fine, fine_at = scan(f'{source}/sub-04_CISS.nii.gz')
    side, side_at = scan(f'{source}/sub-04_T2TSE.nii.gz')
    known = marks(f'{source}/markers.zip')
    height = LOW[2] + (np.arange(SIZE[2]) + 0.5) * MM

    # Outlines of the sac and the cord, drawn on the fine slices.
    back = np.linalg.inv(fine_at)
    spot = lambda points: points @ back[:3, :3].T + back[:3, 3]
    sac, cord = np.zeros(fine.shape, bool), np.zeros(fine.shape, bool)
    for name, points in known.items():
        if name.startswith(('dura', 'cord')):
            at = spot(points)
            page = Image.new('1', (fine.shape[0] * 4, fine.shape[1] * 4))
            ImageDraw.Draw(page).polygon([(4 * x + 2, 4 * y + 2) for x, y, _ in at], fill=1)
            inside = np.array(page).T.reshape(fine.shape[0], 4, fine.shape[1], 4).mean((1, 3)) > 0.5
            (sac if name.startswith('dura') else cord)[..., int(round(at[:, 2].mean()))] |= inside
    say('slices with a sac', int(sac.any((0, 1)).sum()), 'with a cord', int(cord.any((0, 1)).sum()), 'of', fine.shape[2])
    box = nd.find_objects(nd.binary_dilation(sac.any(2), iterations=8).astype(np.uint8))[0]
    small, sac_, cord_ = fine[box], sac[box], cord[box]

    # How bright the liquid is, slice by slice. What is darker in it is a root.
    usual = np.array([np.percentile(small[..., k][sac_[..., k]], 90) if sac_[..., k].any() else np.nan for k in range(fine.shape[2])])
    good = np.isfinite(usual)
    usual = nd.gaussian_filter1d(np.interp(np.arange(len(usual)), np.nonzero(good)[0], usual[good]), 1)
    dark = 1 - small / usual
    inner = np.stack([nd.distance_transform_edt(sac_[..., k]) for k in range(sac_.shape[2])], -1) * 0.35
    away = np.stack([nd.distance_transform_edt(~cord_[..., k]) if cord_[..., k].any() else np.full(sac_.shape[:2], 99.0) for k in range(sac_.shape[2])], -1) * 0.35
    dark = np.where((inner > 0.5) & (away > 0.55), dark, 0)
    # Five steps between two slices: a root hardly moves sideways from one to the next.
    many = nd.zoom(dark, (2, 2, 6), order=3, mode='nearest', grid_mode=True)
    at = lambda p: ((p + 0.5) / [2, 2, 6] - 0.5 + [box[0].start, box[1].start, 0]) @ fine_at[:3, :3].T + fine_at[:3, 3]
    levels_ = at(np.stack([np.full(many.shape[2], many.shape[0] / 2), np.full(many.shape[2], many.shape[1] / 2), np.arange(many.shape[2])], -1))[:, 2]
    many[..., (levels_ < FINE[0]) | (levels_ > FINE[1])] = 0
    many = nd.gaussian_filter(many, (0.7, 0.7, 2.4))
    lumps, count = nd.label(many > 0.4)
    places_ = nd.find_objects(lumps)
    long = np.array([False] + [(s[2].stop - s[2].start) * 0.3 > 9 for s in places_])
    say('threads', int(long.sum()), 'of', count, 'pieces are longer than 9 mm')
    many = np.where(nd.binary_dilation(long[lumps]), many, 0)
    threads, thread_faces, _, _ = measure.marching_cubes(many, 0.4)
    threads = at(taubin(threads, thread_faces, 4))

    # The sac below the fine slices, from the side slices: bright, and joined to what is above.
    light_side = onto(side, side_at)
    ours = np.zeros(SIZE, bool)
    sac_grid = onto(nd.gaussian_filter(sac.astype(np.float32), (1, 1, 0.5)), fine_at) > 0.5
    cord_grid = onto(nd.gaussian_filter(cord.astype(np.float32), (1, 1, 0.5)), fine_at) > 0.5
    ends = np.nonzero(sac_grid.any((0, 1)))[0].min() + 3
    bright = np.median(light_side[sac_grid & (np.arange(SIZE[2]) < ends + 40)])
    x, y = np.indices(SIZE[:2])
    middle = np.array(nd.center_of_mass(sac_grid[..., ends]))
    soft = nd.gaussian_filter(light_side, 1)
    strong, areas = {}, {}
    for k in range(ends - 1, -1, -1):
        near = (np.hypot((x - middle[0]) * 0.8, y - middle[1]) * MM < 11)
        here = near & (soft[..., k] > 0.8 * bright)
        pieces, n = nd.label(here)
        if not n:
            break
        here = pieces == 1 + np.argmax(np.bincount(pieces.ravel())[1:])
        if here.sum() * MM**2 < 12:
            break
        # At its end the sac gives way to fat, which is less bright.
        strong[k] = np.percentile(light_side[..., k][here], 80) / bright
        if strong[k] < 1.08:
            break
        ours[..., k] = here
        areas[k] = here.sum() * MM**2
        middle = 0.4 * middle + 0.6 * np.array(nd.center_of_mass(here))
    say('how bright and wide the sac is, from below', {int(height[k_]): (round(float(strong[k_]), 2), round(float(areas[k_]))) for k_ in sorted(strong) if k_ % 12 == 0})
    say('the sac ends at', height[k], 'after', ends - k, 'slices; the fine part at', height[ends])
    # At the back the roots lie so close that the liquid between them looks grey. The sac reaches as far
    # back as that grey does, up to the dark skin behind it. Further down there are fewer roots.
    for _ in range(14):
        behind = np.roll(ours, -1, axis=1) & ~ours & (soft > 0.36 * bright)
        behind[..., height < -648] = False
        ours |= behind
    # The side slices are 3.3 mm apart, so from left to right the edge has to be evened out more.
    lower = nd.gaussian_filter(ours.astype(np.float32), (4, 2, 5))
    whole = largest(np.maximum(lower, nd.gaussian_filter((ours | sac_grid).astype(np.float32), 2) * (height > height[ends] - 1)) > 0.5, 0.1)
    sac_places, sac_faces, _, _ = measure.marching_cubes(nd.gaussian_filter(np.pad(whole, 2).astype(np.float32), 1.3), 0.5)
    sac_places = LOW + (taubin(sac_places, sac_faces, 10) - 2 + 0.5) * MM

    # The named roots: along the points the makers set by hand, down to the knot they marked. Between
    # the two nobody followed them. The published shapes join them with one smooth curve, which leaves
    # the sac backwards at S1 and S2. Here each root keeps its place in the sac until shortly before its knot.
    middles, halves = np.full((SIZE[2], 2), np.nan), np.full((SIZE[2], 2), np.nan)
    for k in np.nonzero(whole.any((0, 1)))[0]:
        spots = np.array(np.nonzero(whole[..., k])).T * MM + LOW[:2] + MM / 2
        middles[k], halves[k] = spots.mean(0), np.maximum(2 * spots.std(0), 1)
    fine_ = np.isfinite(middles[:, 0])
    middles[fine_], halves[fine_] = nd.gaussian_filter1d(middles[fine_], 6, axis=0), nd.gaussian_filter1d(halves[fine_], 8, axis=0)
    named, ways = {}, {}
    for level in LEVELS:
        for letter, side_, sign in (('L', 'left', -1), ('R', 'right', 1)):
            traced = known[f'nerveroots_{level}_{letter}']
            traced = traced[np.argsort(-traced[:, 2])]
            knot = known[f'ganglions_{level}_{letter}'][0]
            row = lambda z: int(np.clip((z - LOW[2]) / MM, 0, SIZE[2] - 1))
            last = traced[-4:].mean(0)
            place = (last[:2] - middles[row(last[2])]) / halves[row(last[2])]
            leaves = max(knot[2] + 13, height[fine_][0] + 4)
            way = []
            if leaves < last[2] - 6:
                steps = np.arange(last[2] - 5, leaves, -2.5)
                for t, z in zip(np.linspace(0, 1, len(steps)), steps):
                    to = np.array([(0.5 if level[0] == 'S' else 0.72) * sign, 0.1])
                    way.append([*(middles[row(z)] + halves[row(z)] * (place + (to - place) * t**1.6)), z])
            path = np.vstack([traced, np.array(way).reshape(-1, 3), knot])
            far = np.r_[0, np.cumsum(np.linalg.norm(np.diff(path, axis=0), axis=1))]
            dense = np.stack([np.interp(np.arange(0, far[-1], 0.8), far, path[:, i]) for i in range(3)], -1)
            loose = nd.gaussian_filter1d(dense, 4, axis=0, mode='nearest')
            name = f'roots_{level}_{side_}'
            inside_ = [whole[tuple(np.floor((q - LOW) / MM).astype(int))] for q in loose if q[2] > leaves + 3]
            long = np.linalg.norm(np.diff(loose, axis=0), axis=1)
            traced_ = loose[1:, 2] >= last[2]
            ways[name] = [round(float(long[traced_].sum())), round(float(long[~traced_].sum()))]
            say(name, 'lies in the sac at', round(100 * float(np.mean(inside_))), '% of its way there; followed and filled in, in mm:', ways[name])
            tube, tube_faces = pipe(np.vstack([loose, knot]), 0.62)
            knob, knob_faces = ball(knot, 2.1)
            named[name] = (np.vstack([tube, knob]), np.vstack([tube_faces, knob_faces + len(tube)]))
    cords, cord_faces = shape(f'{source}/sub-04_Cord.stl')

    # What lies where, on the grid.
    def filled(places, wide=0):
        out = np.zeros(SIZE, bool)
        spots = np.floor((places - LOW) / MM).astype(int)
        spots = spots[((spots >= 0) & (spots < SIZE)).all(1)]
        out[tuple(spots.T)] = True
        return nd.binary_closing(out, iterations=2) if wide else out
    masks = {'roots_sac': whole, 'roots_cord': cord_grid}
    masks['roots_threads'] = filled(threads, 1) & ~cord_grid
    for name in sorted(named, key=lambda n: (LEVELS.index(n.split('_')[1]), n)):
        masks[name] = filled(named[name][0], 1)
    order = list(masks)
    owner = np.zeros(SIZE, np.uint8)
    for i, name in enumerate(order, 1):
        owner[masks[name]] = i
    inside = np.any([masks[n] for n in order if n != 'roots_sac'], 0).astype(np.float32)
    solid = [(nd.gaussian_filter(inside, wide / MM), reach) for wide, reach in ((0.8, 1.2), (1.8, 2.8))]
    hull = [(nd.gaussian_filter(whole.astype(np.float32), 4), 3.0)]
    volume = {
        'roots_sac': write(work, 'roots_sac', sac_places, sac_faces, hull),
        'roots_cord': write(work, 'roots_cord', cords, cord_faces, solid, 0.9),
        'roots_threads': write(work, 'roots_threads', threads, thread_faces, solid, 0.8),
        **{n: write(work, n, *named[n][:2], solid, 0.8) for n in named},
    }

    # The slices: fine ones where there are any, and side slices around them.
    light_fine = onto(fine / usual[None, None], fine_at)
    there = onto(np.ones(fine.shape, np.float32), fine_at) > 0.99
    there &= (height > FINE[0] - 3) & (height < FINE[1] + 5)
    light = np.where(there, light_fine, light_side / bright) * 100
    seen = there | (onto(np.ones(side.shape, np.float32), side_at) > 0.5)
    kept = np.where(seen, np.clip(12 + light * 1.75, 12, 255), 0).astype(np.uint8)
    facts = {}
    for name in order:
        corners_ = np.load(f'{work}/{name}.npz')['places']
        mine = masks[name] & (owner == order.index(name) + 1)
        facts[name] = {
            'cm3': round(float(volume[name]), 2 if volume[name] < 1 else 1),
            'hu': int(round(float(np.median(light[mine])))),
            'low': corners_.min(0).round(1).tolist(),
            'high': corners_.max(0).round(1).tolist(),
            'middle': ((corners_.min(0) + corners_.max(0)) / 2).round(1).tolist(),
            'cut': name == 'roots_cord',
            **({'way': ways[name]} if name in ways else {}),
        }
        say(name, facts[name])
    np.savez_compressed(f'{work}/look.npz', kept=kept, owner=owner)
    sheets = draw(kept, pictures, 'mri')
    owner.transpose(2, 1, 0).tofile(f'{work}/owner.raw')
    json.dump({'facts': facts, 'order': order, 'slices': {'size': list(SIZE), 'low': [0, 0, 0], 'across': ACROSS, 'down': DOWN, 'sheets': sheets}, 'size': list(SIZE), 'mm': MM}, open(f'{work}/facts.json', 'w'))
    say(sheets, 'sheets,', sum(os.path.getsize(f'{pictures}/mri-{i}.webp') for i in range(sheets)) // 1000, 'kB')


if __name__ == '__main__':
    main(*sys.argv[1:])
