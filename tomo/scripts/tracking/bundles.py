"""Picks out ten named bundles by rules anyone can read, not by an atlas.

The scan's own frame: x to the right of the midline, y towards the face, z upwards,
all in millimetres. Lateral bundles are taken on both sides at once, by folding the
left side onto the right. Each streamline joins at most one bundle: the first rule
that fits it claims it, so the rules run from the most particular to the least, and
every rule says what its bundle must not reach as well as what it must.
"""
import sys, time, numpy as np, nibabel as nib
from dipy.io.streamline import load_trk, save_trk
from dipy.io.stateful_tractogram import StatefulTractogram, Space
from dipy.tracking.streamline import Streamlines


def through(u, y, z, ub, yb, zb):
    """Does the line pass through this block?"""
    return np.any((u >= ub[0]) & (u <= ub[1]) & (y >= yb[0]) & (y <= yb[1])
                  & (z >= zb[0]) & (z <= zb[1]))


# How long each bundle can plausibly be, end to end along its own course, in millimetres.
# The brain is 181 mm front to back, so a line much longer than its bundle has doubled
# back on itself somewhere: a known way for this kind of tracking to go wrong.
LIMIT = {'corpus callosum': 220, 'anterior commissure': 170, 'corticospinal tract': 220,
         'cingulum': 180, 'uncinate fasciculus': 140, 'optic radiation': 160,
         'temporal-to-occipital bundle': 180,
         'front-to-back bundle below the insula': 260, 'long bundle over the insula': 200}

NAMES = ['corpus callosum', 'anterior commissure', 'corticospinal tract', 'cingulum',
         'uncinate fasciculus', 'optic radiation',
         'temporal-to-occipital bundle', 'front-to-back bundle below the insula',
         'long bundle over the insula']


def sort_one(p, mid, stem_top, crown_floor):
    name = _sort(p, mid, stem_top, crown_floor)
    return name if name and len(p) * 0.5 <= LIMIT[name] else None


def _sort(p, mid, stem_top, crown_floor):
    x, y, z = p[:, 0] - mid, p[:, 1], p[:, 2]
    span = len(p) * 0.5
    if span < 30:
        return None
    crossing = np.any(np.diff(np.sign(x)) != 0)
    u = x if crossing else np.abs(x)          # one side: fold onto the right
    a = np.abs(x)

    if crossing:
        at = int(np.argmin(a))                # where it passes the midline
        # Over the midline through the arch, never down into the stem.
        if z.min() > 0 and 10 < z[at] < 50 and a.max() > 20 and span >= 40:
            return 'corpus callosum'
        # Over the midline low down and towards the front, running crosswise there.
        step = p[min(at + 2, len(p) - 1)] - p[max(at - 2, 0)]
        crosswise = abs(step[0]) > max(abs(step[1]), abs(step[2]))
        if (through(a, y, z, (0, 6), (-6, 22), (-14, 6)) and crosswise
                and a.max() > 25 and z.max() < 20 and z.min() > -30
                and y.max() < 40 and y.min() > -45):
            return 'anterior commissure'
        return None

    # From the stem to the crown, on one side.
    if span > 60 and z.min() < stem_top and z.max() > crown_floor and u[z < stem_top].max() < 18:
        return 'corticospinal tract'
    # Hugging the top of the corpus callosum, front to back, close to the middle.
    if (span > 40 and 1 < u.min() and u.max() < 20 and z.min() > 14 and z.max() < 56
            and (y.max() - y.min()) > 40):
        return 'cingulum'
    # The fornix is not here: blocks cannot tell it from anything else crossing this region.
    # find_fornix.py picks it out by its shape instead, hugging the ventricle.
    # A hook from behind the eyes down into the tip of the temporal lobe, going no further back.
    if (span > 40 and y.max() > 28 and y.min() > -30 and z.min() < -12 and z.max() < 36
            and through(u, y, z, (18, 42), (0, 22), (-18, 2))):
        return 'uncinate fasciculus'
    # From beside the thalamus back to the far end, never reaching the front.
    if (span > 50 and y.min() < -55 and y.max() < 25 and z.max() < 46 and u.min() > 8
            and through(u, y, z, (14, 36), (-38, -14), (0, 24))):
        return 'optic radiation'
    # Tip of the temporal lobe to the far end, low and out at the side, not reaching the front.
    if (span > 50 and y.min() < -50 and 0 < y.max() < 35 and z.max() < 26
            and z.min() < -8 and u.min() > 15):
        return 'temporal-to-occipital bundle'
    # Front to back through the waist below the insula.
    if (span > 70 and y.max() > 45 and y.min() < -50 and z.max() < 40
            and through(u, y, z, (24, 42), (-10, 12), (-10, 14))):
        return 'front-to-back bundle below the insula'
    # Front to back, high up and out at the side: over the insula.
    if (span > 60 and z.min() > 0 and 15 < u.min() and u.max() < 50
            and (y.max() - y.min()) > 55):
        return 'long bundle over the insula'
    return None


def main(d, out):
    trk = load_trk(f'{out}/whole.trk', 'same', bbox_valid_check=False)
    trk.to_rasmm()
    lines = trk.streamlines
    img = nib.load(f'{out}/fa.nii.gz')
    cc = np.asarray(nib.load(f'{d}/CC_mask.nii.gz').dataobj) > 0
    wm = np.asarray(nib.load(f'{d}/WM_mask.nii.gz').dataobj) > 0
    mid = float(nib.affines.apply_affine(img.affine, np.array(np.nonzero(cc)).T)[:, 0].mean())
    zw = nib.affines.apply_affine(img.affine, np.array(np.nonzero(wm)).T)[:, 2]
    lo, hi = np.percentile(zw, [2, 98])
    stem_top, crown_floor = lo + 0.22 * (hi - lo), lo + 0.78 * (hi - lo)
    print(f'midline x = {mid:.1f}; white matter z {lo:.0f} to {hi:.0f}', flush=True)

    found = {n: [] for n in NAMES}
    t0 = time.time()
    for s in lines:
        name = sort_one(np.asarray(s, dtype=np.float32), mid, stem_top, crown_floor)
        if name:
            found[name].append(s)
    claimed = sum(len(v) for v in found.values())
    print(f'sorted {len(lines)} streamlines in {time.time() - t0:.0f}s; '
          f'{claimed} joined a bundle ({100 * claimed / len(lines):.0f} %)\n', flush=True)
    for name in NAMES:
        s = found[name]
        print(f'  {name:38s} {len(s):7d}', flush=True)
        if s:
            save_trk(StatefulTractogram(Streamlines(s), img, Space.RASMM),
                     f"{out}/{name.replace(' ', '_')}.trk")


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
