"""Cuts each fornix path down to the part that actually runs along the ventricle."""
import sys, numpy as np, nibabel as nib
from scipy import ndimage
from dipy.io.streamline import load_trk, save_trk
from dipy.io.stateful_tractogram import StatefulTractogram, Space
from dipy.tracking.streamline import Streamlines


def longest_run(ok):
    best = (0, 0, 0)
    i = 0
    while i < len(ok):
        if ok[i]:
            j = i
            while j < len(ok) and ok[j]:
                j += 1
            if j - i > best[0]:
                best = (j - i, i, j)
            i = j
        else:
            i += 1
    return best[1], best[2]


def main(d, out):
    ref = nib.load(f'{out}/fa.nii.gz')
    vent = np.asarray(nib.load(f'{d}/ventricles_mask.nii.gz').dataobj) > 0
    away = ndimage.distance_transform_edt(~vent, sampling=ref.header.get_zooms()[:3])
    inv = np.linalg.inv(ref.affine)
    shape = np.array(ref.shape) - 1
    trk = load_trk(f'{out}/fornix_arch.trk', 'same', bbox_valid_check=False)
    trk.to_rasmm()
    before = np.array([len(s) for s in trk.streamlines]) * 0.5
    cut = []
    for s in trk.streamlines:
        p = np.asarray(s, np.float32)
        ijk = np.clip(np.round(nib.affines.apply_affine(inv, p)).astype(int), 0, shape)
        a, b = longest_run(away[tuple(ijk.T)] < 6)
        if b - a >= 20:                       # at least 10 mm of it
            cut.append(p[a:b])
    after = np.array([len(s) for s in cut]) * 0.5
    print(f'{len(trk.streamlines)} paths in, {len(cut)} kept', flush=True)
    print(f'  length before: median {np.median(before):.0f} mm, 95th {np.percentile(before,95):.0f}',
          flush=True)
    print(f'  length after:  median {np.median(after):.0f} mm, 95th {np.percentile(after,95):.0f}',
          flush=True)
    save_trk(StatefulTractogram(Streamlines(cut), ref, Space.RASMM), f'{out}/fornix.trk')


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
