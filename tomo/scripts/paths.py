"""The nerve fibres measured in one person, made small enough for a page.

    python paths.py <folder with the .trk files> <working folder of person.py> <folder for the page>

Writes fibres.bin, in the same form as fibres.py. The paths themselves were computed with DIPY: a
walk through the measured directions, half a millimetre at a step, from every spot of white matter.
The paths of the fornix are cut to the stretch along the ventricles (tracking/trim_fornix.py).
"""
import gzip
import json
import os
import struct
import sys

import numpy as np
from scipy import ndimage as nd
from scipy.spatial import cKDTree

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from brain import say  # noqa: E402
from fibres import along  # noqa: E402
from grid import LOW, MIDDLE, MM  # noqa: E402

# What the file is called, what it is called here, and how many strands of each side are kept.
BUNDLES = {
    'corpus_callosum': ('bridge', 1100),
    'corticospinal_tract': ('motor', 420),
    'long_bundle_over_the_insula': ('over', 420),
    'front-to-back_bundle_below_the_insula': ('under', 220),
    'uncinate_fasciculus': ('hook', 200),
    'optic_radiation': ('sight', 260),
    'temporal-to-occipital_bundle': ('lower', 160),
    'cingulum': ('belt', 220),
    'fornix': ('fornix', 160),
    'anterior_commissure': ('small', 160),
}
# Of all paths together, without regard to a bundle.
REST = 3600


def paths(name, wanted=None, seed=5):
    """The lines of a TrackVis file, in mm of the scanner: right, front, up. All, or some by lot."""
    raw = np.memmap(name, np.uint8, 'r')
    head = bytes(raw[:1000])
    size = np.frombuffer(head, '<f4', 3, 12)
    more, extra = struct.unpack('<h', head[36:38])[0], struct.unpack('<h', head[238:240])[0]
    assert more == 0 and extra == 0
    where = np.frombuffer(head, '<f4', 16, 440).reshape(4, 4)
    count = struct.unpack('<i', head[988:992])[0]
    whole = raw[1000:].view('<i4')
    starts, at = np.empty(count, np.int64), 0
    for i in range(count):
        starts[i] = at
        at += 1 + 3 * int(whole[at])
    assert at == len(whole)
    if wanted and wanted < count:
        starts = starts[np.random.default_rng(seed).choice(count, wanted, replace=False)]
    out = []
    for a in starts:
        line = whole[a + 1:a + 1 + 3 * int(whole[a])].view('<f4').reshape(-1, 3)
        out.append((line / size - 0.5) @ where[:3, :3].T + where[:3, 3])
    return out, count


def main(source, work, target):
    owner = np.load(f'{work}/look.npz')['owner']
    order = json.load(open(f'{work}/facts.json'))['order']
    white = np.isin(owner, [i for i, n in enumerate(order, 1) if 'white' in n or 'stem' in n])
    inside = nd.distance_transform_edt(owner == 0) * MM <= 0.9
    head, chunks, written = [], [], 0

    def within(line):
        """The longest piece of it that stays in the brain. The scan of directions is coarser than its shape."""
        spots = np.clip(((line - LOW) / MM).astype(int), 0, np.array(owner.shape) - 1)
        ok = np.r_[0, inside[tuple(spots.T)], 0]
        first, last = np.flatnonzero(np.diff(ok) == 1), np.flatnonzero(np.diff(ok) == -1)
        if not len(first):
            return line[:2]
        best = np.argmax(last - first)
        return line[first[best]:max(last[best], first[best] + 2)]

    def put(name, lines, wanted, many):
        nonlocal written
        lines = [within(one) for one in lines]
        if name in ('bridge', 'small'):
            # Some turn back in the middle.
            lines = [one for one in lines if (one[0, 0] - MIDDLE[0]) * (one[-1, 0] - MIDDLE[0]) < 0]
        long = np.array([np.linalg.norm(np.diff(one, axis=0), axis=1).sum() for one in lines])
        lines = [one for one, far in zip(lines, long) if far > 30]
        few = np.concatenate([along(one[None], 8) for one in lines])
        # All of a bundle begin at the same end.
        ends = few[:, -1] - few[:, 0]
        axis = int(np.argmax(np.median(np.abs(ends), 0)))
        turn = (ends[:, axis] > 0) == name.startswith('motor')
        few[turn] = few[turn][:, ::-1]
        lines = [one[::-1] if back else one for one, back in zip(lines, turn)]
        if name != 'rest' and len(lines) > 40:
            # Loose strands far from all others are mostly mistakes of the method.
            flat = few.reshape(len(few), -1)
            lonely = cKDTree(flat).query(flat, k=min(9, len(flat)))[0][:, -1]
            lines = [one for one, far in zip(lines, lonely) if far <= np.quantile(lonely, 0.85)]
        lines = lines[:wanted]
        # The walk trembles a little at every step.
        lines = [nd.gaussian_filter1d(one, 3, axis=0, mode='nearest') for one in lines]
        spots = np.floor((np.concatenate(lines) - LOW) / MM).astype(int)
        ok = ((spots >= 0) & (spots < owner.shape)).all(1)
        fits = [np.mean(ok & np.where(ok, mask[tuple(np.clip(spots, 0, np.array(owner.shape) - 1).T)], False)) for mask in (inside, white)]
        long = np.array([np.linalg.norm(np.diff(one, axis=0), axis=1).sum() for one in lines])
        count = int(np.clip(round(np.median(long) / (1.7 if name.startswith('fornix') else 3.5)), 14, 80 if name.startswith('fornix') else 44))
        x, y, z = np.moveaxis(np.concatenate([along(one[None], count) for one in lines]) - MIDDLE, 2, 0)
        steps = np.round(np.stack([-x, z, y], 2) * 20).astype(np.int32)
        raw = np.diff(steps, axis=1, prepend=0).astype('<i2').transpose(2, 1, 0).tobytes()
        raw = raw[::2] + raw[1::2]
        head.append({'id': f'measured_{name}', 'strands': len(lines), 'points': count, 'mm': round(float(long.mean())), 'known': False, 'all': many, 'from': written})
        chunks.append(raw)
        written += len(raw)
        say(f'{name:14s} {len(lines):5d} of {many:6d}, {count} points, {long.mean():4.0f} mm, {fits[0]:.0%} in the brain, {fits[1]:.0%} in white matter')

    for label, (name, wanted) in BUNDLES.items():
        lines, many = paths(f'{source}/{label}.trk', 6 * wanted)
        middles = np.array([one[:, 0].mean() for one in lines]) - MIDDLE[0]
        if name in ('bridge', 'small'):
            put(name, lines, wanted, many)
            continue
        for side, those in (('left', middles < 0), ('right', middles >= 0)):
            put(f'{name}_{side}', [one for one, yes in zip(lines, those) if yes], wanted, round(many * those.mean()))
    lines, many = paths(f'{source}/whole.trk', 3 * REST)
    put('rest', lines, REST, many)
    text = json.dumps(head, separators=(',', ':')).encode()
    text += b' ' * (-len(text) % 4)
    data = gzip.compress(struct.pack('<I', len(text)) + text + b''.join(chunks), 9, mtime=0)
    open(f'{target}/fibres.bin', 'wb').write(data)
    say(sum(h['strands'] for h in head), 'strands,', sum(h['strands'] * h['points'] for h in head), 'points,', len(data) // 1000, 'kB')


if __name__ == '__main__':
    main(*sys.argv[1:])
