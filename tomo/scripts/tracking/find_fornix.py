"""Finds the fornix by its shape: a thin body hugging the ventricle, front to back near the middle."""
import sys, time, numpy as np, nibabel as nib
from scipy import ndimage
from dipy.io.streamline import load_trk, save_trk
from dipy.io.stateful_tractogram import StatefulTractogram, Space
from dipy.tracking.streamline import Streamlines


def main(d, out, *files):
    ref = nib.load(f'{out}/fa.nii.gz')
    vent = np.asarray(nib.load(f'{d}/ventricles_mask.nii.gz').dataobj) > 0
    cc = np.asarray(nib.load(f'{d}/CC_mask.nii.gz').dataobj) > 0
    mid = float(nib.affines.apply_affine(ref.affine, np.array(np.nonzero(cc)).T)[:, 0].mean())
    away = ndimage.distance_transform_edt(~vent, sampling=ref.header.get_zooms()[:3])
    inv = np.linalg.inv(ref.affine)
    shape = np.array(ref.shape) - 1

    body_only, whole_arch, seen = [], [], 0
    t0 = time.time()
    for f in files:
        trk = load_trk(f, 'same', bbox_valid_check=False)
        trk.to_rasmm()
        for s in trk.streamlines:
            seen += 1
            p = np.asarray(s, np.float32)
            x, y, z = p[:, 0] - mid, p[:, 1], p[:, 2]
            body = (np.abs(x) < 10) & (z > 12) & (y > -34) & (y < 16)
            if body.sum() < 8 or np.ptp(y[body]) < 15 or np.ptp(y[body]) < 2.5 * np.ptp(x[body]):
                continue
            ijk = np.clip(np.round(nib.affines.apply_affine(inv, p[body])).astype(int), 0, shape)
            if np.mean(away[tuple(ijk.T)] < 4) < 0.75:
                continue
            body_only.append(s)
            # Both ends as well: out at the hippocampus behind, down near the middle in front.
            a, b = (0, -1) if abs(x[0]) > abs(x[-1]) else (-1, 0)
            if (abs(x[a]) > 12 and z[a] < 18 and -48 < y[a] < 20
                    and abs(x[b]) < 12 and z[b] < 22 and 8 < y[b] < 44
                    and y.min() > -50 and np.abs(x).max() < 40 and z.max() < 40):
                whole_arch.append(s)
    print(f'looked at {seen} streamlines in {time.time()-t0:.0f}s', flush=True)
    print(f'  follow the arch along the ventricle: {len(body_only)}', flush=True)
    print(f'  and reach both ends:                 {len(whole_arch)}', flush=True)
    if body_only:
        sides = sum(np.median(np.asarray(s)[:, 0]) < mid for s in body_only)
        print(f'  of the arch-followers, {sides} on the left, {len(body_only)-sides} on the right',
              flush=True)
        save_trk(StatefulTractogram(Streamlines(body_only), ref, Space.RASMM),
                 f'{out}/fornix_arch.trk')


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2], *sys.argv[3:])
