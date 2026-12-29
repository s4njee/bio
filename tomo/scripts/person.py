"""Turns the MRI of one living person into shapes and pictures, around the nerve fibres measured in them.

    python person.py <folder of the person> <folder with the brain's parts.nii.gz> <working folder> <folder for pictures>
    python prepare.py surfaces <working folder>

The scan: OpenNeuro ds004666 (EDDEN), sub-01, session 1p5mm, CC0. t1.nii.gz is the ordinary MRI with
points 0.8 mm apart. Its publishers had taken away the skull and the face. fa.nii.gz and v1.nii.gz
say for points 1.5 mm apart how orderly water moves and in which direction most, and were worked out
from the diffusion pictures of the same session.

All is brought onto one grid with points 0.8 mm apart: to the person's right, to the front, up.
The map of a standard brain only says which piece is the cerebellum, the stem and a ventricle. It is
stretched and turned to fit, but not bent.
"""
import gzip
import json
import os
import struct
import sys

import numpy as np
from scipy import ndimage as nd
from scipy.optimize import minimize
from skimage.segmentation import watershed

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from brain import BALL, largest, near, opened, rounded, say  # noqa: E402
from grid import LOW, MM, SIZE  # noqa: E402
from nifti import load  # noqa: E402
from prepare import ACROSS, DOWN, draw  # noqa: E402

# How bright white matter is made. Grey matter then lies at about 115.
WHITE = 160


def affine(path):
    """Where the points of a file lie, in mm."""
    head = gzip.open(path).read(352)
    out = np.eye(4)
    out[:3] = np.array(struct.unpack('<12f', head[280:328])).reshape(3, 4)
    return out


def onto(volume, where, order=1):
    """A volume on the grid. `where` says where its points lie."""
    back = np.linalg.inv(where)
    turn, shift = back[:3, :3], back[:3, 3]
    return nd.affine_transform(volume, turn * MM, turn @ (LOW + MM / 2) + shift, output_shape=SIZE, order=order)


def fitted(names, light, tissue):
    """The map of the standard brain, stretched and turned until its white and grey lie on this one's."""
    looks = np.full(int(names.max()) + 1, 0.55, np.float32)
    looks[0] = 0
    for label in (2, 41, 16, 251, 252, 253, 254, 255, 7, 46, 28, 60, 13, 52, 10, 49):
        looks[label] = 1
    for label in (4, 5, 14, 15, 24, 43, 44, 31, 63):
        looks[label] = 0.15
    model = nd.gaussian_filter(looks[names], 1.5)
    mine = nd.gaussian_filter(np.clip(light / WHITE, 0, 1.1), 1.5 / MM)
    rng = np.random.default_rng(3)
    spots = np.array(np.nonzero(nd.binary_dilation(tissue, iterations=6))).T
    spots = spots[rng.choice(len(spots), 24000, replace=False)]
    want = mine[tuple(spots.T)]
    at = LOW + (spots + 0.5) * MM
    centre = at[tissue[tuple(spots.T)]].mean(0)
    there = np.array(np.nonzero(names > 0)).T.mean(0)

    def seen(x):
        turn = np.eye(3) + x[:9].reshape(3, 3)
        return (at - centre) @ turn.T + there + x[9:] * 20

    def cost(x):
        return -np.corrcoef(want, nd.map_coordinates(model, seen(x).T, order=1))[0, 1]

    x = np.zeros(12)
    for size in (0.12, 0.05, 0.02):
        first = np.vstack([x, x + np.eye(12) * size])
        x = minimize(cost, x, method='Nelder-Mead', options={'initial_simplex': first, 'maxfev': 2200, 'adaptive': True}).x
    say('the map fits with a likeness of', round(-cost(x), 3), 'stretched by', np.linalg.svd(np.eye(3) + x[:9].reshape(3, 3))[1].round(2))
    turn = np.eye(3) + x[:9].reshape(3, 3)
    shift = turn @ (LOW + MM / 2 - centre) + there + x[9:] * 20
    return nd.affine_transform(names, turn * MM, shift, output_shape=SIZE, order=0)


def main(source, brain, work, pictures):
    os.makedirs(work, exist_ok=True)
    os.makedirs(pictures, exist_ok=True)
    mri = onto(np.asarray(load(f'{source}/t1.nii.gz'), np.float32), affine(f'{source}/t1.nii.gz'))
    coarse = affine(f'{source}/fa.nii.gz')
    white_map = onto((load(f'{source}/WM_mask.nii.gz') > 0).astype(np.float32), coarse) > 0.5
    smooth = nd.gaussian_filter(mri, 0.5)
    # The coil sees some places brighter than others. White matter should be alike everywhere.
    sure = nd.binary_erosion(white_map, iterations=2) & (smooth > 1200)
    small, solid = smooth[::2, ::2, ::2], sure[::2, ::2, ::2].astype(np.float32)
    field = np.full(small.shape, np.median(smooth[sure]), np.float32)
    for _ in range(6):
        weigh = solid * (np.abs(small / field - 1) < 0.18)
        usual = field.mean()
        field = (nd.gaussian_filter(weigh * small, 9) + 1e-3 * usual) / (nd.gaussian_filter(weigh, 9) + 1e-3)
    field = nd.zoom(field, [a / b for a, b in zip(SIZE, field.shape)], order=1)
    light = mri / field * WHITE
    even = smooth / field
    say('evened out; white', np.median(even[sure]).round(2))
    seen, at = np.histogram(even[even > 0.05], np.arange(0.05, 1.3, 0.05))
    say(dict(zip(at.round(2).tolist(), (seen * 100 / seen.sum()).round(1).tolist())))

    tissue = largest(nd.binary_opening(even > 0.5, BALL, iterations=2), 0.01)
    # Grooves that are closed show as a thin dark line.
    inwards = nd.distance_transform_edt(near(tissue, 6)) - 6
    line = nd.grey_closing(even, size=(3, 3, 3)) - even
    groove = (line > 0.07) & (even < 0.68) & (inwards < 9) & tissue
    marks, _ = nd.label(groove, np.ones((3, 3, 3)))
    count = np.bincount(marks.ravel())
    long = count > 120
    long[0] = False
    say('grooves', int(long.sum()), 'of', len(count) - 1, 'opened')
    tissue = largest(tissue & ~long[marks], 0.01)

    names = fitted(load(f'{brain}/parts.nii.gz').astype(np.int16), light, tissue)
    depth = np.minimum(nd.distance_transform_edt(tissue), 5)
    groups = {
        1: np.isin(names, (2, 10, 11, 12, 13, 17, 18, 26)) | ((names >= 1000) & (names < 2000)),
        2: np.isin(names, (41, 49, 50, 51, 52, 53, 54, 58)) | (names >= 2000),
        3: np.isin(names, (7, 8, 46, 47)),
        4: names == 16,
    }
    markers = np.zeros(SIZE, np.int8)
    for number, mask in groups.items():
        markers[nd.binary_erosion(mask, iterations=4) & tissue & (depth > 1.5)] = number
    side = watershed(-depth, markers, mask=tissue)
    say('split into', {n: int((side == n).sum() * MM**3 / 1000) for n in groups}, 'ml')

    # What lies in the white matter counts as part of it here: the deep grey parts look nearly alike.
    great = (side == 1) | (side == 2)
    deep = np.isin(names, (10, 11, 12, 13, 26, 28, 49, 50, 51, 52, 58, 60, 251, 252, 253, 254, 255))
    inner = ((even > 0.86) & (depth > 1.5)) | (deep & (depth > 3))
    white = largest(nd.binary_opening(inner & great, BALL), 0.05)
    white = nd.gaussian_filter(nd.binary_closing(white, BALL).astype(np.float32), 0.6) > 0.5
    liquid = (even < 0.55) & near(tissue, 3)
    rooms = np.zeros(SIZE, bool)
    for labels, far in (((4, 5, 31), 6), ((43, 44, 63), 6), ((14,), 2), ((15,), 2)):
        rooms |= largest(opened(near(np.isin(names, labels), far) & liquid), 0.2)
    parts = {'person_rooms': rounded(rooms, 0.6)}
    free = tissue & ~parts['person_rooms']
    for k, which in enumerate(('left', 'right'), 1):
        parts[f'person_white_{which}'] = largest(white & (side == k) & free, 0.05)
        parts[f'person_outer_{which}'] = largest((side == k) & free & ~white, 0.02)
    parts['person_cerebellum'] = largest((side == 3) & free, 0.1)
    parts['person_stem'] = largest((side == 4) & free, 0.2)
    order = list(parts)
    say({n: round(float(m.sum()) * MM**3 / 1000, 1) for n, m in parts.items()}, 'ml')
    owner = np.zeros(SIZE, np.uint8)
    for i, name in enumerate(order, 1):
        owner[parts[name]] = i

    hull = near(tissue, 7)
    hull = (nd.distance_transform_edt(np.pad(hull, 9)) > 7)[9:-9, 9:-9, 9:-9] | nd.binary_dilation(tissue)
    facts = {}
    for name in order:
        place = nd.find_objects(parts[name].astype(np.uint8))[0]
        mine = parts[name][place]
        low = np.array([s.start for s in place])
        facts[name] = {
            'cm3': round(float(mine.sum()) * MM**3 / 1000, 1),
            'hu': int(round(float(np.median(light[place][mine])) / WHITE * 100)),
            'low': (low * MM).round(1).tolist(),
            'high': [round(s.stop * MM, 1) for s in place],
            'middle': [round(float(v), 1) for v in (np.array(nd.center_of_mass(mine)) + low) * MM],
            'cut': name == 'person_stem',
        }
    boxes = {name: nd.find_objects(parts[name].astype(np.uint8))[0] for name in order}
    np.savez_compressed(f'{work}/masks.npz', **{n: np.packbits(parts[n][b]) for n, b in boxes.items()})
    json.dump({n: [[s.stop - s.start for s in b], [s.start for s in b]] for n, b in boxes.items()}, open(f'{work}/boxes.json', 'w'))
    sheets = draw(np.where(hull, np.clip(light, 8, 255), 0).astype(np.uint8), pictures, 'mri')
    owner.transpose(2, 1, 0).tofile(f'{work}/owner.raw')

    # In which direction water moves most, as a colour: red across, green to the front, blue up.
    much = np.clip(load(f'{source}/fa.nii.gz'), 0, 1)
    ways = load_ways(f'{source}/v1.nii.gz') @ (coarse[:3, :3] / np.linalg.norm(coarse[:3, :3], axis=0)).T
    # The same three colours as on the page, which are in src/body/ways.ts.
    parts_of = np.stack([onto((ways[..., k] ** 2 * much).astype(np.float32), coarse) for k in range(3)], -1)
    light_of = np.array([[1, 0.1, 0.07], [0.1, 0.85, 0.16], [0.1, 0.28, 1]])
    colours = np.clip(parts_of @ light_of * 1.2, 0, 1) ** (1 / 2.2) * 255
    colours = np.where(hull[..., None], np.maximum(colours, 9), 0).astype(np.uint8)
    draw_colours(colours, pictures)
    kept = sum(os.path.getsize(f'{pictures}/{kind}-{i}.webp') for i in range(sheets) for kind in ('mri', 'ways'))
    json.dump({'facts': facts, 'order': order, 'slices': {'size': list(SIZE), 'low': [0, 0, 0], 'across': ACROSS, 'down': DOWN, 'sheets': sheets}, 'size': list(SIZE), 'mm': MM}, open(f'{work}/facts.json', 'w'))
    every, under = (np.pad(m, 8).astype(np.float32) for m in (tissue, np.isin(owner, [i for i, n in enumerate(order, 1) if 'outer' not in n])))
    np.savez(f'{work}/full.npz', **{n: np.stack([(nd.gaussian_filter(m, w) * 255).astype(np.uint8) for w in (1.6, 4)]) for n, m in (('every', every), ('under', under))})
    json.dump({n: 'under' if 'white' in n else 'every' for n in order if 'rooms' not in n}, open(f'{work}/around.json', 'w'))
    np.savez_compressed(f'{work}/look.npz', owner=owner, light=np.clip(light, 0, 255).astype(np.uint8), names=names)
    say(sheets, 'sheets of each kind,', kept // 1000, 'kB')


def load_ways(path):
    """Three numbers for each point."""
    data = gzip.open(path).read()
    size = struct.unpack('<8h', data[40:56])[1:5]
    start = int(struct.unpack('<f', data[108:112])[0])
    return np.frombuffer(data, '<f4', int(np.prod(size)), start).reshape(size, order='F')


def draw_colours(colours, pictures):
    from PIL import Image
    w, h, d, _ = colours.shape
    for sheet, first in enumerate(range(0, d, ACROSS * DOWN)):
        out = np.zeros((DOWN * h, ACROSS * w, 3), np.uint8)
        for i, z in enumerate(range(first, min(d, first + ACROSS * DOWN))):
            y, x = divmod(i, ACROSS)
            out[y * h:(y + 1) * h, x * w:(x + 1) * w] = colours[::-1, ::-1, z].transpose(1, 0, 2)
        Image.fromarray(out).save(f'{pictures}/ways-{sheet}.webp', quality=70, method=6)


if __name__ == '__main__':
    main(*sys.argv[1:])
