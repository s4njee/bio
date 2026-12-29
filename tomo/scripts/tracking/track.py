"""Follows the fibre directions from seed to seed, to make streamlines."""
import sys, time, numpy as np, nibabel as nib
from dipy.data import get_sphere
from dipy.io.stateful_tractogram import Space, StatefulTractogram
from dipy.io.streamline import save_trk
from dipy.tracking.stopping_criterion import ThresholdStoppingCriterion
from dipy.tracking.tracker import probabilistic_tracking
from dipy.tracking import utils


def main(d, out, per_voxel):
    img = nib.load(f'{d}/fa.nii.gz') if False else nib.load(f'{out}/fa.nii.gz')
    fa = np.asarray(img.dataobj)
    affine = img.affine
    wm = np.asarray(nib.load(f'{d}/WM_mask.nii.gz').dataobj) > 0
    sh = np.load(f'{out}/sh.npy')
    print('seeds from', int(wm.sum()), 'white matter voxels,', per_voxel, 'each', flush=True)
    seeds = utils.seeds_from_mask(wm, affine, density=per_voxel)
    print('  ->', len(seeds), 'seeds', flush=True)

    t0 = time.time()
    lines = probabilistic_tracking(
        seeds, ThresholdStoppingCriterion(fa, 0.12), affine, sh=sh,
        sphere=get_sphere(name='repulsion724'), step_size=0.5, max_angle=30,
        min_len=20, max_len=300, nbr_threads=8, random_seed=7)
    lines = [s for s in lines]
    print(f'tracked {len(lines)} streamlines in {(time.time() - t0) / 60:.1f} min', flush=True)
    lengths = np.array([len(s) for s in lines]) * 0.5
    print('  length mm: median %.0f, 5th %.0f, 95th %.0f' % (
        np.median(lengths), np.percentile(lengths, 5), np.percentile(lengths, 95)), flush=True)
    save_trk(StatefulTractogram(lines, img, Space.RASMM), f'{out}/whole.trk')
    print('saved', flush=True)


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2], int(sys.argv[3]))
