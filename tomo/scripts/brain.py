"""Turns an MRI of one brain into parts, surfaces and pictures.

    python brain.py <folder with mri.nii.gz, parts.nii.gz and stem.nii.gz> <working folder> <folder for pictures>
    python prepare.py surfaces <working folder>

The scan: a donated brain at 7 tesla, OpenNeuro ds002179 (CC0), by Edlow and others, 2019, in the
version of half a millimetre that was brought to the shape of the standard brain (MNI; the dataset does not say which version).
The map of names: FreeSurfer's labels of the standard brain MNI 2009c, from TemplateFlow.

All shapes come from the scan. The map only says which name belongs where, because the folds of
this brain aren't those of the standard one. Along the first axis it goes to her right, along the
second to her front, along the third up.
"""
import json
import os
import sys
import time
from concurrent.futures import ThreadPoolExecutor

import numpy as np
from PIL import Image
from scipy import ndimage as nd
from skimage.segmentation import watershed

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from nifti import load  # noqa: E402
from prepare import ACROSS, DOWN, draw  # noqa: E402

MM = 0.5
# Up to here it counts as white matter, which itself lies at about 1.07. Grey lies at about 1.35.
WHITE = 1.22
CORTEX = {
    1: 'bankssts', 2: 'caudalanteriorcingulate', 3: 'caudalmiddlefrontal', 5: 'cuneus', 6: 'entorhinal',
    7: 'fusiform', 8: 'inferiorparietal', 9: 'inferiortemporal', 10: 'isthmuscingulate', 11: 'lateraloccipital',
    12: 'lateralorbitofrontal', 13: 'lingual', 14: 'medialorbitofrontal', 15: 'middletemporal',
    16: 'parahippocampal', 17: 'paracentral', 18: 'parsopercularis', 19: 'parsorbitalis',
    20: 'parstriangularis', 21: 'pericalcarine', 22: 'postcentral', 23: 'posteriorcingulate',
    24: 'precentral', 25: 'precuneus', 26: 'rostralanteriorcingulate', 27: 'rostralmiddlefrontal',
    28: 'superiorfrontal', 29: 'superiorparietal', 30: 'superiortemporal', 31: 'supramarginal',
    32: 'frontalpole', 33: 'temporalpole', 34: 'transversetemporal', 35: 'insula',
}
# Left number, right number.
DEEP = {
    'thalamus': (10, 49), 'caudate': (11, 50), 'putamen': (12, 51), 'pallidum': (13, 52),
    'hippocampus': (17, 53), 'amygdala': (18, 54), 'accumbens': (26, 58), 'ventraldc': (28, 60),
}
BALL = nd.generate_binary_structure(3, 1)
start = time.time()


def say(*what):
    print(f'{time.time() - start:5.0f} s', *what, flush=True)


def boxed(work):
    """Lets a step look only at the box around what is there."""
    def quick(mask, *rest, room=2, **more):
        found = nd.find_objects(mask.astype(np.uint8))
        if not found:
            return mask
        box = tuple(slice(max(0, s.start - room), s.stop + room) for s in found[0])
        out = np.zeros(mask.shape, bool)
        out[box] = work(mask[box], *rest, **more)
        return out
    return quick


@boxed
def largest(mask, share=0.02):
    """Without what floats around loose."""
    lumps, count = nd.label(mask)
    if count < 2:
        return mask
    sizes = np.bincount(lumps.ravel())
    sizes[0] = 0
    return (sizes >= share * sizes.max())[lumps]


def near(mask, far):
    return near_(mask, far, room=int(far) + 2)


near_ = boxed(lambda mask, far: nd.distance_transform_edt(~mask) <= far)
opened = boxed(lambda mask: nd.binary_opening(mask, BALL))
rounded = boxed(lambda mask, wide: nd.gaussian_filter(mask.astype(np.float32), wide) > 0.5)


def spread(labels, wanted, wide):
    """Carries names on to where the map has none, with smooth borders. All on the map's own grid."""
    known = np.isin(labels, wanted)
    index = nd.distance_transform_edt(~known, return_distances=False, return_indices=True)
    full = labels[tuple(index)]
    best = np.zeros(labels.shape, np.float32)
    out = np.zeros(labels.shape, np.int16)
    for one in wanted:
        much = nd.gaussian_filter((full == one).astype(np.float32), wide)
        more = much > best
        best[more] = much[more]
        out[more] = one
    return out


def main(source, work, pictures):
    os.makedirs(work, exist_ok=True)
    os.makedirs(pictures, exist_ok=True)
    mri = np.asarray(load(f'{source}/mri.nii.gz'), dtype=np.float32)
    names = load(f'{source}/parts.nii.gz').astype(np.int16)
    stems = load(f'{source}/stem.nii.gz').astype(np.int16)
    # From a point of the scan to one of the map, which has points 1 mm apart. In mm from the
    # middle of the standard brain the scan begins at -98.2, -134.2, -72.2, the map at -96, -132, -78.
    shift = np.array([-98.2, -134.2, -72.2]) - np.array([-96.0, -132.0, -78.0])
    low = np.maximum(0, (np.array([s.start for s in nd.find_objects((names > 0).astype(np.uint8))[0]]) - shift) / MM - 12).astype(int)
    high = np.minimum(mri.shape, (np.array([s.stop for s in nd.find_objects((names > 0).astype(np.uint8))[0]]) - shift) / MM + 12).astype(int)
    mri = mri[tuple(slice(a, b) for a, b in zip(low, high))]
    offset = shift + low * MM

    def onto(labels):
        return nd.affine_transform(labels, np.eye(3) * MM, offset, output_shape=mri.shape, order=0)

    say('cropped to', mri.shape)
    with ThreadPoolExecutor(6) as pool:
        left = [1000 + n for n in CORTEX]
        right = [2000 + n for n in CORTEX]
        jobs = [
            pool.submit(lambda: onto(spread(names, left, 1.6))),
            pool.submit(lambda: onto(spread(names, right, 1.6))),
            pool.submit(lambda: onto(spread(stems, [173, 174, 175], 1.2))),
            pool.submit(lambda: onto(names)),
            pool.submit(lambda: nd.gaussian_filter(mri, 0.6)),
        ]
        folds_left, folds_right, folds_stem, names, smooth = (job.result() for job in jobs)
    say('names carried over')

    # The liquid lies at 8.3, and the darkest white matter, at the very back, at 11.
    # What she is made of, without skins, vessels and the liquid that the brain lies in.
    tissue = largest(nd.binary_opening(smooth > 10.3, BALL, iterations=2), 0.01)
    # Many grooves are closed so tightly that they only show as a thin dark line. Near the surface
    # they are opened along it. White matter lies deeper, so it can't be mistaken for one.
    half = nd.zoom(tissue.astype(np.uint8), 0.5, order=0) > 0
    half = nd.distance_transform_edt(np.pad(~half, 12, constant_values=True)) <= 6
    half = nd.distance_transform_edt(half)[12:-12, 12:-12, 12:-12] - 6
    inwards = nd.zoom(half.astype(np.float32), [a / b for a, b in zip(mri.shape, half.shape)], order=1) * 2
    line = nd.grey_closing(smooth, size=(5, 5, 5)) - smooth
    groove = (line > 0.13 * smooth) & (inwards < 7) & tissue
    # Short ones are small vessels, not grooves.
    marks, _ = nd.label(groove, np.ones((3, 3, 3)))
    count = np.bincount(marks.ravel())
    long = count > 900
    long[0] = False
    say('grooves', int(long.sum()), 'of', len(count) - 1, 'opened,', int(count[1:].sum()), 'points, longest', np.sort(count[1:])[-6:].tolist())
    tissue &= ~long[marks]
    tissue = largest(tissue, 0.01)
    # Pits that a vessel left in the surface.
    air = ~tissue
    tissue |= nd.binary_closing(np.pad(tissue, 3), BALL, iterations=1)[3:-3, 3:-3, 3:-3] & ~nd.binary_dilation(long[marks]) & air
    # The coil sees some places brighter than others. White matter should be alike everywhere.
    white_map = nd.binary_erosion(np.isin(names, (2, 41, 251, 252, 253, 254, 255)), iterations=2) & tissue
    great_map = np.isin(names, (2, 41)) | (names >= 1000)
    small, solid, there = smooth[::4, ::4, ::4], tissue[::4, ::4, ::4], names[::4, ::4, ::4]
    deep_in = nd.distance_transform_edt(solid) > 1.6
    # White matter is the darkest there is in the depth of the brain, but for the pallidum and the
    # pons. So the field settles on the lower brightness of each neighbourhood.
    may = solid & deep_in & ~nd.binary_dilation(np.isin(there, (12, 13, 51, 52, 28, 60, 16, 4, 43, 5, 44, 31, 63, 14, 15)), iterations=1)
    usual = np.median(small[may & np.isin(there, (2, 41))])
    field = np.full(small.shape, usual, np.float32)
    for _ in range(25):
        even = small / field
        weigh = may * np.where(even < 0.5, 0, np.where(even < 1.05, 1, 0.012)).astype(np.float32)
        field = (nd.gaussian_filter(weigh * small, 3.6, truncate=6) + 2e-3 * usual) / (nd.gaussian_filter(weigh, 3.6, truncate=6) + 2e-3)
    field = nd.zoom(field, [a / b for a, b in zip(mri.shape, field.shape)], order=1)
    even = smooth / field
    seen, at = np.histogram(even[great_map & tissue], np.arange(0.7, 1.7, 0.05))
    print(dict(zip(at.round(2).tolist(), (seen * 100 / seen.sum()).round(1).tolist())))
    say('evened out; white', np.median(even[white_map]).round(2), 'cortex', np.median(even[(names >= 1000) & tissue]).round(2))

    # Halves, cerebellum and stem, split where the tissue is thinnest.
    depth = np.minimum(nd.distance_transform_edt(tissue), 7)
    groups = {
        1: np.isin(names, (2, 10, 11, 12, 13, 17, 18, 26)) | ((names >= 1000) & (names < 2000)),
        2: np.isin(names, (41, 49, 50, 51, 52, 53, 54, 58)) | (names >= 2000),
        3: np.isin(names, (7, 8)),
        4: np.isin(names, (46, 47)),
        5: names == 16,
    }
    markers = np.zeros(mri.shape, np.int8)
    for number, mask in groups.items():
        markers[nd.binary_erosion(mask, iterations=5) & tissue & (depth > 2)] = number
    # Her stem runs further back than the map's, so its lower end needs a mark of its own.
    centre = int(-(offset[0] - 96) / MM)
    markers[centre - 6:centre + 6, 75:140, :26][tissue[centre - 6:centre + 6, 75:140, :26]] = 5
    side = watershed(-depth, markers, mask=tissue)
    say('split into', {n: int((side == n).sum() / 8000) for n in groups}, 'ml')

    parts = {}
    # Grey is brighter than white. At the edge to the liquid all gets darker, and that isn't white matter.
    great = (side == 1) | (side == 2)
    dark = (even < WHITE) & great
    # The cortex is 2 mm thick or more, so white matter never comes nearer to the surface.
    white = largest(nd.binary_opening(dark & (depth > 4.5), BALL), 0.05)
    white = largest(nd.binary_dilation(white, BALL, 2, mask=dark & (depth > 4)), 0.05)
    white = nd.gaussian_filter(white.astype(np.float32), 0.8) > 0.5

    # The deep parts: where the map says, up to the nearest change of brightness.
    deep = np.zeros(mri.shape, np.int16)
    numbers = {}
    for i, (name, pair) in enumerate(DEEP.items()):
        for k, which in enumerate(('left', 'right')):
            numbers[f'{name}_{which}'] = (2 * i + k + 1, pair[k])
    inside = np.zeros(mri.shape, bool)
    seeds = np.zeros(mri.shape, np.int16)
    for number, label in numbers.values():
        mask = names == label
        inside |= mask
        seeds[nd.binary_erosion(mask, iterations=2 if mask.sum() > 20000 else 1) & tissue] = number
    band = near(inside, 2.5)
    seeds[~band & tissue] = 99
    edge = nd.gaussian_gradient_magnitude(even, 1.0)
    box = nd.find_objects(near(inside, 6).astype(np.uint8))[0]
    deep[box] = watershed(edge[box], seeds[box], mask=tissue[box])
    deep[deep == 99] = 0
    for name, (number, _) in numbers.items():
        mask = rounded(deep == number, 1.0, room=5)
        parts[name] = largest(mask, 0.3)
    say('deep parts', {n: round(float(m.sum()) / 8000, 1) for n, m in parts.items()})

    # The rooms with liquid, in and around the map's.
    liquid = ~nd.binary_closing(tissue, BALL) | (smooth < 10.3)
    rooms = {
        'ventricle_left': ((4, 5, 31), 7), 'ventricle_right': ((43, 44, 63), 7),
        'ventricle_third': ((14,), 2), 'ventricle_fourth': ((15,), 2),
    }
    taken = np.zeros(mri.shape, bool)
    for name, (labels, far) in rooms.items():
        mask = near(np.isin(names, labels), far) & liquid & ~taken
        mask = largest(opened(mask), 0.12)
        parts[name] = rounded(mask, 0.7, room=4)
        taken |= parts[name]

    deep_all = np.any([parts[n] for n in numbers], 0)
    bridge = near(np.isin(names, (251, 252, 253, 254, 255)), 2) & tissue & great & (even < 1.15)
    bridge &= np.abs(np.arange(mri.shape[0])[:, None, None] - (0 - (-96 + offset[0])) / MM) < 7
    parts['callosum'] = largest(nd.binary_opening(bridge, BALL), 0.3) & ~deep_all
    for k, which in enumerate(('left', 'right')):
        parts[f'white_{which}'] = largest(white & (side == k + 1) & ~deep_all & ~parts['callosum'] & ~taken, 0.05)
    rest = tissue & great & ~white & ~deep_all & ~parts['callosum'] & ~taken
    # Grey bits deep inside are blurred edges, not cortex.
    outer = nd.distance_transform_edt(names < 1000) <= 9
    white |= rest & ~outer
    rest &= outer
    for k, which in enumerate(('left', 'right')):
        parts[f'white_{which}'] |= white & (side == k + 1) & ~deep_all & ~parts['callosum'] & ~taken
    folds = np.where(side == 1, folds_left, np.where(side == 2, folds_right, 0)) * rest
    boxes = nd.find_objects(folds)

    def fold(label):
        out = np.zeros(mri.shape, bool)
        if len(boxes) >= label and boxes[label - 1]:
            box = boxes[label - 1]
            out[box] = largest(opened(folds[box] == label), 0.07)
        return out

    wanted = {f'{name}_{which}': 1000 * (k + 1) + n for k, which in enumerate(('left', 'right')) for n, name in CORTEX.items()}
    with ThreadPoolExecutor(6) as pool:
        parts.update(zip(wanted, pool.map(fold, wanted.values())))
    say('cortex', round(sum(float(parts[f'{n}_{w}'].sum()) for n in CORTEX.values() for w in ('left', 'right')) / 8000), 'ml, white', round(float(parts['white_left'].sum() + parts['white_right'].sum()) / 8000), 'ml')
    small = {3: 'left', 4: 'right'}
    for number, which in small.items():
        mine = side == number
        core = largest(nd.binary_opening((even < 1.15) & mine & (depth > 3), BALL), 0.1)
        parts[f'cerebellum_white_{which}'] = core
        parts[f'cerebellum_{which}'] = largest(mine & ~core)
    for number, name in ((173, 'midbrain'), (174, 'pons'), (175, 'medulla')):
        parts[name] = largest((side == 5) & (folds_stem == number) & ~deep_all & ~taken, 0.2)
    say('all', len(parts), 'parts')

    say('sorting')
    order = sorted(parts, key=lambda n: -np.count_nonzero(parts[n]))
    owner = np.zeros(mri.shape, np.uint8)
    for i, name in enumerate(order, 1):
        owner[parts[name]] = i
    # What is left over between them goes to whoever is nearest.
    loose = great & tissue & (owner == 0)
    inner = [order.index(n) + 1 for n in order if n.startswith('white')]
    for those, free in ((loose & (depth <= 4), (owner == 0) | np.isin(owner, inner)), (loose & (depth > 4), owner == 0)):
        far, index = nd.distance_transform_edt(free, return_indices=True)
        those &= far <= 5
        owner[those] = owner[tuple(i[those] for i in index)]
    rooms = [order.index(n) + 1 for n in order if n.startswith('ventricle')]
    owner[loose & np.isin(owner, rooms)] = 0

    def again(i):
        box = nd.find_objects((owner == i).astype(np.uint8))[0]
        out = np.zeros(mri.shape, bool)
        out[box] = largest(owner[box] == i, 0.05)
        return out

    with ThreadPoolExecutor(6) as pool:
        parts = dict(zip(order, pool.map(again, range(1, len(order) + 1))))
    owner[:] = 0
    for i, name in enumerate(order, 1):
        owner[parts[name]] = i
    # For the slices: all within a skin drawn tightly around her.
    half = nd.zoom(tissue.astype(np.uint8), 0.5, order=0) > 0
    half = np.pad(half, 12)
    half = nd.distance_transform_edt(~half) <= 9
    half = (nd.distance_transform_edt(half) > 9)[12:-12, 12:-12, 12:-12]
    hull = nd.zoom(half.astype(np.uint8), [a / b for a, b in zip(mri.shape, half.shape)], order=0) > 0
    hull |= nd.binary_dilation(tissue)
    # 100 is the white matter. Kept in steps from 1 to 255, up to 255.
    shades = np.clip(mri / field * 100, 1, 255)
    typical = float(np.median(shades[parts['white_left'] | parts['white_right']]))
    shades = np.clip(shades * 100 / typical, 1, 255)
    box = nd.find_objects(hull.astype(np.uint8))[0]
    jobs, facts = [], {}
    with ThreadPoolExecutor(6) as pool:
        places = dict(zip(order, pool.map(lambda n: nd.find_objects(parts[n].astype(np.uint8))[0], order)))
    for name in order:
        mask, place = parts[name], places[name]
        mine = mask[place]
        corner = np.array([s.start for s in place])
        facts[name] = {
            'cm3': round(float(mine.sum()) * MM**3 / 1000, 2),
            'hu': int(round(float(np.median(shades[place][mine])))),
            'low': [round(s.start * MM, 1) for s in place],
            'high': [round(s.stop * MM, 1) for s in place],
            'middle': [round(float(v), 1) for v in (np.array(nd.center_of_mass(mine)) + corner) * MM],
            'cut': False,
        }
        jobs.append((name, mine, corner))
    say('facts')
    np.savez_compressed(f'{work}/masks.npz', **{name: np.packbits(mine) for name, mine, _ in jobs})
    json.dump({name: [list(mine.shape), [int(v) for v in corner]] for name, mine, corner in jobs}, open(f'{work}/boxes.json', 'w'))
    sheets = draw(np.where(hull, np.maximum(shades, 8), 0).astype(np.uint8)[box], pictures, 'mri')
    owner[box].transpose(2, 1, 0).tofile(f'{work}/owner.raw')
    json.dump({'facts': facts, 'order': order, 'slices': {'size': [s.stop - s.start for s in box], 'low': [s.start for s in box], 'across': ACROSS, 'down': DOWN, 'sheets': sheets}, 'size': list(mri.shape), 'mm': MM}, open(f'{work}/facts.json', 'w'))
    say('slices', [s.stop - s.start for s in box], sheets, 'sheets', sum(os.path.getsize(f'{pictures}/mri-{i}.webp') for i in range(sheets)) // 1000, 'kB')
    # How full the neighbourhood is, for the shade in the grooves: of all, and of what is under the cortex.
    every = np.pad(owner > 0, 8)
    under = np.pad(np.isin(owner, [order.index(n) + 1 for n in order if n.split('_')[0] not in CORTEX.values()]), 8)
    with ThreadPoolExecutor(4) as pool:
        full = [pool.submit(nd.gaussian_filter, m.astype(np.float32), w) for m in (every, under) for w in (2.2, 5.5)]
        full = [(f.result() * 255).astype(np.uint8) for f in full]
    np.savez(f'{work}/full.npz', every=np.stack(full[:2]), under=np.stack(full[2:]))
    json.dump({n: 'every' if n.split('_')[0] in CORTEX.values() or n in ('cerebellum_left', 'cerebellum_right') else 'under' for n in order if n.startswith(('white', 'cerebellum_l', 'cerebellum_r')) or n.split('_')[0] in CORTEX.values()}, open(f'{work}/around.json', 'w'))
    np.savez(f'{work}/look.npz', owner=owner, shades=shades.astype(np.uint8))


if __name__ == '__main__':
    main(*sys.argv[1:])
