"""Tracks again, seeding hard in the places the two thinnest bundles run through."""
import sys, time, numpy as np, nibabel as nib
from dipy.data import get_sphere
from dipy.io.stateful_tractogram import Space, StatefulTractogram
from dipy.io.streamline import save_trk
from dipy.tracking.stopping_criterion import ThresholdStoppingCriterion
from dipy.tracking.tracker import probabilistic_tracking
from dipy.tracking import utils


def main(d, out, density):
    img = nib.load(f'{out}/fa.nii.gz')
    fa = np.asarray(img.dataobj)
    wm = np.asarray(nib.load(f'{d}/WM_mask.nii.gz').dataobj) > 0
    cc = np.asarray(nib.load(f'{d}/CC_mask.nii.gz').dataobj) > 0
    mid = float(nib.affines.apply_affine(img.affine, np.array(np.nonzero(cc)).T)[:, 0].mean())
    ijk = np.array(np.nonzero(wm)).T
    mm = nib.affines.apply_affine(img.affine, ijk)
    u, y, z = np.abs(mm[:, 0] - mid), mm[:, 1], mm[:, 2]
    # The arch under the corpus callosum, and the low lateral run from temple to occiput.
    want = (((u < 40) & (y > -45) & (y < 20) & (z > -16) & (z < 34))
            | ((u > 12) & (u < 55) & (y > -70) & (y < 35) & (z > -30) & (z < 28)))
    seed_mask = np.zeros(wm.shape, bool)
    seed_mask[tuple(ijk[want].T)] = True
    print('seeding', int(seed_mask.sum()), 'voxels at density', density, flush=True)
    seeds = utils.seeds_from_mask(seed_mask, img.affine, density=density)
    print(' ->', len(seeds), 'seeds', flush=True)

    t0 = time.time()
    lines = [s for s in probabilistic_tracking(
        seeds, ThresholdStoppingCriterion(fa, 0.12), img.affine, sh=np.load(f'{out}/sh.npy'),
        sphere=get_sphere(name='repulsion724'), step_size=0.5, max_angle=30,
        min_len=20, max_len=300, nbr_threads=8, random_seed=11)]
    print(f'tracked {len(lines)} streamlines in {(time.time() - t0) / 60:.1f} min', flush=True)
    save_trk(StatefulTractogram(lines, img, Space.RASMM), f'{out}/extra.trk')


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2], int(sys.argv[3]))
