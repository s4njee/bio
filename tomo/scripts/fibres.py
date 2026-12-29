"""Bundles of nerve fibres for the brain, from the atlas of Chauvel and others, placed into her scan.

    python fibres.py <folder with the atlas> <folder with the brain's files> <working folder of brain.py> <folder for the page>

Writes fibres.bin: its head as JSON, and then for every bundle its points, strand by strand, as
steps of 1/20 mm to her left, up and to the front. Low bytes come first, then high ones.
"""
import ast
import gzip
import json
import os
import struct
import sys
import time

import numpy as np
from scipy import ndimage as nd
from scipy.spatial import cKDTree

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from nifti import load  # noqa: E402

NAME = 'Ginkgo_Chauvel_deep_wm_human_atlas.bundles'
POINTS = 100
start = time.time()


def say(*what):
    print(f'{time.time() - start:5.1f} s', *what, flush=True)


def read(folder):
    """What the atlas holds: a name for each bundle, and its fibres in mm."""
    head = ast.literal_eval(open(f'{folder}/{NAME}').read().split('=', 1)[1].strip())
    assert head['byte_order'] == 'DCBA' and head['space_dimension'] == 3
    raw = np.memmap(f'{folder}/{NAME}data', '<i4', 'r').reshape(head['curves_count'], 1 + 3 * POINTS)
    assert (raw[:, 0] == POINTS).all()
    out, at = {}, 0
    for name, count in zip(head['labels'], head['curve3d_counts']):
        out[name] = raw[at:at + count, 1:].view('<f4').reshape(count, POINTS, 3)
        at += count
    return out


def corner(source, shape):
    """Where the scan that brain.py cropped begins, in mm of the standard brain."""
    names = load(f'{source}/parts.nii.gz')
    shift = np.array([-98.2, -134.2, -72.2]) - np.array([-96.0, -132.0, -78.0])
    first = np.array([s.start for s in nd.find_objects((names > 0).astype(np.uint8))[0]])
    low = np.maximum(0, (first - shift) / 0.5 - 12).astype(int)
    return np.array([-98.2, -134.2, -72.2]) + low * 0.5


# The atlas counts from a corner, to her right, back and down. These are mm of the standard brain.
TOP = np.array([96.0, 96.0, 114.0])
# What it is called here, how many strands are kept, and where a strand begins, if it is known which
# way the signals run: an axis, and whether from its high end.
BOTH = None
BUNDLES = {
    'Cortico-spinal': ('motor', 380, (2, True)),
    'Arcuate': ('speech', 300, BOTH),
    'FrontalAslants': ('aslant', 200, BOTH),
    'CingulumDorsal': ('belt_upper', 200, BOTH),
    'CingulumVentral': ('belt_lower', 130, BOTH),
    'Fornix': ('fornix', 150, BOTH),
    'IFOF': ('long', 240, BOTH),
    'InferiorLongitudinal': ('lower', 170, BOTH),
    'VentralVisualStream': ('stream', 120, BOTH),
    'MiddleLongitudinal': ('middle', 160, BOTH),
    'Opticradiations': ('sight', 220, (1, True)),
    'ThalamicradiationsAnt': ('relay_front', 170, BOTH),
    'ThalamicradiationsSup': ('relay_upper', 170, BOTH),
    'Uncinate': ('hook', 170, BOTH),
    'CPC': ('pons', 200, (2, True)),
    'anterior_commissure': ('small', 180, BOTH),
    **{roman: (f'bridge_{i}', 330, BOTH) for i, roman in enumerate(('I', 'II', 'III', 'IV', 'V', 'VI', 'VII'), 1)},
}


def along(lines, count):
    """The same number of points on each line, evenly spaced."""
    far = np.concatenate([np.zeros((len(lines), 1)), np.cumsum(np.linalg.norm(np.diff(lines, axis=1), axis=2), 1)], 1)
    out = np.empty((len(lines), count, 3))
    for i, (line, way) in enumerate(zip(lines, far)):
        for k in range(3):
            out[i, :, k] = np.interp(np.linspace(0, way[-1], count), way, line[:, k])
    return out


def main(atlas, source, work, target):
    bundles = read(atlas)
    owner = np.load(f'{work}/look.npz')['owner']
    size = np.array(owner.shape) * 0.5
    low = corner(source, owner.shape)
    # Up to 2 mm outside her brain a line may go on, because two brains are never quite alike.
    inside = nd.binary_closing(np.pad(owner > 0, 8), iterations=4)[8:-8, 8:-8, 8:-8]
    inside = nd.distance_transform_edt(~inside) <= 4
    rng = np.random.default_rng(7)
    head, chunks, written = [], [], 0
    for label, lines in bundles.items():
        side = '_left' if label.endswith('_left') else '_right' if label.endswith('_right') else ''
        known = BUNDLES.get(label.removesuffix(side) if side else label)
        if not known:
            say('left out:', label)
            continue
        name, wanted, begin = known
        some = lines[rng.choice(len(lines), min(len(lines), 6 * wanted), replace=False)].astype(np.float64)
        some = TOP - some
        # Loose strands far from all others are mostly mistakes of the method.
        few = along(some, 8)
        ends = few[:, -1] - few[:, 0]
        axis = begin[0] if begin else int(np.argmax(np.abs(np.median(np.abs(ends), 0))))
        turn = (ends[:, axis] > 0) == (begin[1] if begin else False)
        some[turn], few[turn] = some[turn][:, ::-1], few[turn][:, ::-1]
        flat = few.reshape(len(few), -1)
        lonely = cKDTree(flat).query(flat, k=min(9, len(flat)))[0][:, -1]
        some = some[lonely <= np.quantile(lonely, 0.88)]
        some = nd.gaussian_filter1d(some, 1.6, axis=1, mode='nearest')
        # Only the longest stretch inside her brain is kept.
        kept = []
        for line in some:
            at = np.round((line - low) / 0.5).astype(int)
            ok = ((at >= 0) & (at < owner.shape)).all(1)
            ok[ok] = inside[tuple(at[ok].T)]
            edges = np.flatnonzero(np.diff(np.r_[0, ok, 0]))
            a, b = max(zip(edges[::2], edges[1::2]), key=lambda e: e[1] - e[0], default=(0, 0))
            if b - a >= 60:
                kept.append(line[a:b])
            if len(kept) == wanted:
                break
        long = np.array([np.linalg.norm(np.diff(line, axis=0), axis=1).sum() for line in kept])
        count = int(np.clip(round(np.median(long) / 4), 16, 44))
        points = np.concatenate([along(line[None], count) for line in kept])
        # To her left, up and to the front, from the middle of the scan.
        x, y, z = np.moveaxis(points - low - size / 2, 2, 0)
        steps = np.round(np.stack([-x, z, y], 2) * 20).astype(np.int32)
        steps = np.diff(steps, axis=1, prepend=0).astype('<i2').transpose(2, 1, 0)
        raw = steps.tobytes()
        raw = raw[::2] + raw[1::2]
        head.append({'id': f'tract_{name}{side}', 'strands': len(kept), 'points': count, 'mm': round(float(long.mean())), 'known': begin is not None, 'all': len(lines), 'from': written})
        chunks.append(raw)
        written += len(raw)
        say(f"{head[-1]['id']:26s} {len(kept):4d} strands of {len(lines):5d}, {count} points, {long.mean():.0f} mm")
    text = json.dumps(head, separators=(',', ':')).encode()
    text += b' ' * (-len(text) % 4)
    data = gzip.compress(struct.pack('<I', len(text)) + text + b''.join(chunks), 9, mtime=0)
    open(f'{target}/fibres.bin', 'wb').write(data)
    say(sum(h['strands'] for h in head), 'strands,', sum(h['strands'] * h['points'] for h in head), 'points,', len(data) // 1000, 'kB')


if __name__ == '__main__':
    main(*sys.argv[1:])
