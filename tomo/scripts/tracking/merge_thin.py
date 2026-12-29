"""Adds the densely seeded run to the two thinnest bundles only."""
import sys, numpy as np, nibabel as nib
from dipy.io.streamline import load_trk, save_trk
from dipy.io.stateful_tractogram import StatefulTractogram, Space
from dipy.tracking.streamline import Streamlines
sys.path.insert(0, sys.argv[0].rsplit('/', 1)[0])
from bundles import sort_one

WANT = ['fornix', 'temporal-to-occipital bundle']


def main(d, out):
    img = nib.load(f'{out}/fa.nii.gz')
    cc = np.asarray(nib.load(f'{d}/CC_mask.nii.gz').dataobj) > 0
    wm = np.asarray(nib.load(f'{d}/WM_mask.nii.gz').dataobj) > 0
    mid = float(nib.affines.apply_affine(img.affine, np.array(np.nonzero(cc)).T)[:, 0].mean())
    zw = nib.affines.apply_affine(img.affine, np.array(np.nonzero(wm)).T)[:, 2]
    lo, hi = np.percentile(zw, [2, 98])
    stem_top, crown_floor = lo + 0.22 * (hi - lo), lo + 0.78 * (hi - lo)

    trk = load_trk(f'{out}/extra.trk', 'same', bbox_valid_check=False)
    trk.to_rasmm()
    got = {n: [] for n in WANT}
    for s in trk.streamlines:
        name = sort_one(np.asarray(s, np.float32), mid, stem_top, crown_floor)
        if name in got:
            got[name].append(s)
    for name in WANT:
        file = f"{out}/{name.replace(' ', '_')}.trk"
        old = load_trk(file, 'same', bbox_valid_check=False)
        old.to_rasmm()
        both = Streamlines(list(old.streamlines) + got[name])
        print(f'{name:32s} {len(old.streamlines):6d} + {len(got[name]):6d} = {len(both):6d}')
        save_trk(StatefulTractogram(both, img, Space.RASMM), file)


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
