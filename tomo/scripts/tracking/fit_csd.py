"""Deconvolves each voxel into a distribution of fibre directions, which can hold more than one."""
import sys, time, numpy as np, nibabel as nib
from dipy.io.gradients import read_bvals_bvecs
from dipy.core.gradients import gradient_table
from dipy.reconst.csdeconv import ConstrainedSphericalDeconvModel
from dipy.direction import peaks_from_model
from dipy.data import get_sphere


def main(d, out, procs):
    bvals, bvecs = read_bvals_bvecs(f'{d}/bvals', f'{d}/bvecs')
    bvals = np.round(bvals / 5) * 5
    # The strongest weighting separates crossing bundles best; the unweighted volumes come too.
    keep = (bvals < 50) | (np.abs(bvals - 3000) < 60)
    gtab = gradient_table(bvals[keep], bvecs=bvecs[keep])
    print('using', int(keep.sum()), 'volumes:', int((bvals[keep] < 50).sum()), 'at b=0 and',
          int((bvals[keep] > 50).sum()), 'at b=3000', flush=True)

    img = nib.load(f'{d}/dwi.nii.gz')
    data = np.asarray(img.dataobj, dtype=np.float32)[..., keep]
    mask = np.asarray(nib.load(f'{d}/nodif_brain_mask.nii.gz').dataobj) > 0
    resp = np.load(f'{out}/response.npz')['wm']
    evals, s0 = resp[0][:3], float(resp[0][3])
    print('response', np.round(evals, 6), 'S0', round(s0), flush=True)

    t0 = time.time()
    model = ConstrainedSphericalDeconvModel(gtab, (evals, s0), sh_order_max=8)
    peaks = peaks_from_model(
        model, data, get_sphere(name='repulsion724'), relative_peak_threshold=0.3,
        min_separation_angle=25, mask=mask, return_sh=True, npeaks=3,
        parallel=True, num_processes=procs)
    print(f'deconvolved in {(time.time() - t0) / 60:.1f} min', flush=True)

    np.save(f'{out}/sh.npy', peaks.shm_coeff.astype(np.float32))
    np.save(f'{out}/peak_dirs.npy', peaks.peak_dirs.astype(np.float32))
    np.save(f'{out}/peak_values.npy', peaks.peak_values.astype(np.float32))
    nib.save(nib.Nifti1Image(peaks.gfa.astype(np.float32), img.affine), f'{out}/gfa.nii.gz')

    wm = np.asarray(nib.load(f'{d}/WM_mask.nii.gz').dataobj) > 0
    pv = peaks.peak_values
    many = (pv > 0.3 * np.maximum(pv[..., :1], 1e-9)).sum(-1) * (pv[..., 0] > 0)
    for n in (1, 2, 3):
        print(f'  white matter voxels with {n} direction(s): {int((many[wm] == n).sum()):7d}'
              f'  ({100 * (many[wm] == n).mean():.0f} %)', flush=True)


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2], int(sys.argv[3]))
