"""Fits the simple one-direction model everywhere, and finds the response of a single fibre."""
import sys, time, numpy as np, nibabel as nib
from dipy.io.gradients import read_bvals_bvecs
from dipy.core.gradients import gradient_table
import dipy.reconst.dti as dti
from dipy.reconst.mcsd import mask_for_response_msmt, response_from_mask_msmt

d, out = sys.argv[1], sys.argv[2]
t0 = time.time()
bvals, bvecs = read_bvals_bvecs(f'{d}/bvals', f'{d}/bvecs')
gtab = gradient_table(np.round(bvals / 5) * 5, bvecs=bvecs)
img = nib.load(f'{d}/dwi.nii.gz')
data = np.asarray(img.dataobj, dtype=np.float32)
mask = np.asarray(nib.load(f'{d}/nodif_brain_mask.nii.gz').dataobj) > 0
print(f'loaded {data.shape} in {time.time() - t0:.0f}s', flush=True)

t0 = time.time()
fit = dti.TensorModel(gtab).fit(data, mask=mask)
fa = np.clip(np.nan_to_num(fit.fa), 0, 1).astype(np.float32)
md = np.nan_to_num(fit.md).astype(np.float32)
v1 = np.nan_to_num(fit.evecs[..., 0]).astype(np.float32)
print(f'tensor fitted in {time.time() - t0:.0f}s; FA in white matter:', flush=True)
wm = np.asarray(nib.load(f'{d}/WM_mask.nii.gz').dataobj) > 0
print('  median', round(float(np.median(fa[wm])), 3), 'and', int((fa[wm] > 0.7).sum()), 'voxels over 0.7', flush=True)
for name, arr in [('fa', fa), ('md', md), ('v1', v1)]:
    nib.save(nib.Nifti1Image(arr, img.affine), f'{out}/{name}.nii.gz')

# What one fibre, one lump of grey matter and one of water look like, for the deconvolution.
t0 = time.time()
wm_m, gm_m, csf_m = mask_for_response_msmt(
    gtab, data, roi_radii=12, wm_fa_thr=0.7, gm_fa_thr=0.2, csf_fa_thr=0.1,
    gm_md_thr=0.0008, csf_md_thr=0.002)
print('response voxels: wm', int(wm_m.sum()), 'gm', int(gm_m.sum()), 'csf', int(csf_m.sum()), flush=True)
resp = response_from_mask_msmt(gtab, data, wm_m, gm_m, csf_m)
np.savez(f'{out}/response.npz', wm=resp[0], gm=resp[1], csf=resp[2])
print('responses in %.0fs' % (time.time() - t0), flush=True)
print('wm response (first shell):', np.round(resp[0][0], 6), flush=True)
