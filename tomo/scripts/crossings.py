"""For one slice through the white matter: what two models say about the directions in each spot.

    python crossings.py <folder of the person> <folder with dwi.nii.gz, bvals, bvecs and sh.npy> <folder for the page>

Needs dipy, unlike all other scripts here. The first model is the tensor: one ellipsoid for each spot,
fitted to how water moves. The second is constrained spherical deconvolution: how much of the fibres
runs in each direction. Its result, sh.npy, is made by fit_csd.py.

Writes crossings.bin: a head as JSON, then the directions of a sphere, its triangles, and for every
spot one number from 0 to 255 for each direction.
"""
import gzip
import json
import os
import struct
import sys

import nibabel as nib
import numpy as np
from dipy.core.gradients import gradient_table
from dipy.io.gradients import read_bvals_bvecs
from dipy.reconst.dti import TensorModel
from dipy.reconst.shm import real_sh_descoteaux_from_index, sph_harm_ind_list
from scipy import ndimage as nd

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from grid import MIDDLE  # noqa: E402

# The slice: how far to the front, and what of it is shown, in mm of the scanner. To the person's
# left, from the bridge between the halves out to where three large bundles meet.
FRONT = -17.0
RIGHT, UP = (-41.0, 2.0), (17.0, 55.0)
STEP = 1.5


def ball(times):
    """A sphere of nearly equal triangles."""
    t = (1 + 5**0.5) / 2
    at = [np.array(v, float) / np.hypot(1, t) for v in ((-1, t, 0), (1, t, 0), (-1, -t, 0), (1, -t, 0), (0, -1, t), (0, 1, t), (0, -1, -t), (0, 1, -t), (t, 0, -1), (t, 0, 1), (-t, 0, -1), (-t, 0, 1))]
    faces = [(0, 11, 5), (0, 5, 1), (0, 1, 7), (0, 7, 10), (0, 10, 11), (1, 5, 9), (5, 11, 4), (11, 10, 2), (10, 7, 6), (7, 1, 8), (3, 9, 4), (3, 4, 2), (3, 2, 6), (3, 6, 8), (3, 8, 9), (4, 9, 5), (2, 4, 11), (6, 2, 10), (8, 6, 7), (9, 8, 1)]
    for _ in range(times):
        middles, more = {}, []

        def between(a, b):
            key = (min(a, b), max(a, b))
            if key not in middles:
                new = at[a] + at[b]
                middles[key] = len(at)
                at.append(new / np.linalg.norm(new))
            return middles[key]

        for a, b, c in faces:
            ab, bc, ca = between(a, b), between(b, c), between(c, a)
            more += [(a, ab, ca), (b, bc, ab), (c, ca, bc), (ab, bc, ca)]
        faces = more
    return np.array(at), np.array(faces, np.uint16)


def main(source, data, target):
    img = nib.load(f'{source}/fa.nii.gz')
    where = img.affine
    fa = np.asarray(img.dataobj)
    white = np.asarray(nib.load(f'{source}/WM_mask.nii.gz').dataobj) > 0
    x = np.arange(RIGHT[1], RIGHT[0], -STEP)
    z = np.arange(UP[0], UP[1], STEP)
    X, Z = (v.ravel() for v in np.meshgrid(x, z))
    mm = np.stack([X, np.full_like(X, FRONT), Z], 1)
    at = nib.affines.apply_affine(np.linalg.inv(where), mm).T

    def there(volume):
        return nd.map_coordinates(volume, at, order=1)

    inside = there(white.astype(np.float32)) > 0.5
    mm, at = mm[inside], at[:, inside]
    print(len(mm), 'spots')

    # The tensor, for the box around the slice.
    low, high = np.floor(at.min(1)).astype(int) - 1, np.ceil(at.max(1)).astype(int) + 2
    bvals, bvecs = read_bvals_bvecs(f'{data}/bvals', f'{data}/bvecs')
    dwi = np.asarray(nib.load(f'{data}/dwi.nii.gz').dataobj[tuple(slice(a, b) for a, b in zip(low, high))], np.float32)
    fit = TensorModel(gradient_table(np.round(bvals / 5) * 5, bvecs=bvecs)).fit(dwi)
    shape = fit.quadratic_form
    at_box = at - low[:, None]
    tensor = np.stack([nd.map_coordinates(shape[..., i, j], at_box, order=1) for i, j in ((0, 0), (0, 1), (0, 2), (1, 1), (1, 2), (2, 2))], 1)
    whole = np.zeros((len(mm), 3, 3))
    for k, (i, j) in enumerate(((0, 0), (0, 1), (0, 2), (1, 1), (1, 2), (2, 2))):
        whole[:, i, j] = whole[:, j, i] = tensor[:, k]
    values, axes = np.linalg.eigh(whole)
    orderly = np.sqrt(1.5 * ((values - values.mean(1, keepdims=True)) ** 2).sum(1) / (values**2).sum(1))
    turn = where[:3, :3] / np.linalg.norm(where[:3, :3], axis=0)
    # From the scan's own axes to the person's right, front and up.
    axes = np.einsum('ij,njk->nik', turn, axes)

    ways, faces = ball(3)
    inner = ways @ turn
    theta, phi = np.arccos(np.clip(inner[:, 2], -1, 1)), np.arctan2(inner[:, 1], inner[:, 0])
    m, l = sph_harm_ind_list(8)
    basis = real_sh_descoteaux_from_index(m, l, theta[:, None], phi[:, None], legacy=True)
    sh = np.load(f'{data}/sh.npy', mmap_mode='r')[tuple(slice(a, b) for a, b in zip(low, high))]
    sh = np.stack([nd.map_coordinates(sh[..., k], at_box, order=1) for k in range(sh.shape[-1])], 1)
    much = np.clip(sh @ basis.T, 0, None)
    much /= much.max(1, keepdims=True)

    # How many peaks there are: higher than all around, a third as high as the highest, 25° apart.
    counts, peaks = [], []
    alike = np.abs(ways @ ways.T)
    around = alike > np.cos(np.radians(14))
    for one in much:
        tops = np.flatnonzero((one >= np.where(around, one[None], 0).max(1) - 1e-9) & (one > 0.33))
        kept = []
        for t in tops[np.argsort(-one[tops])]:
            if all(alike[t, k] < np.cos(np.radians(25)) for k in kept):
                kept.append(t)
        counts.append(len(kept))
        peaks.append(ways[kept[:3]])
    counts = np.array(counts)
    for n in range(1, 5):
        if (counts == n).any():
            print(n, 'directions:', int((counts == n).sum()), 'spots, orderly', np.median(orderly[counts == n]).round(2))
    best = np.argsort(orderly + (counts != 3))[:5]
    print('least orderly with three:', [(mm[i].tolist(), orderly[i].round(2), peaks[i].round(2).tolist()) for i in best])

    # To the left, up and to the front, from the middle of the scan.
    seen = lambda v: np.stack([-v[..., 0], v[..., 2], v[..., 1]], -1)
    spots = [{'at': seen(mm[i] - MIDDLE).round(2).tolist(), 'fa': round(float(orderly[i]), 2), 'ways': int(counts[i]),
              'long': np.round(values[i] / values[i].max(), 3).tolist(), 'axes': seen(axes[i].T).round(3).tolist()} for i in range(len(mm))]
    head = json.dumps({'step': STEP, 'front': round(float(FRONT - MIDDLE[1]), 2), 'ball': len(ways), 'faces': len(faces), 'spots': spots}, separators=(',', ':')).encode()
    head += b' ' * (-len(head) % 4)
    body = (seen(ways) * 32767).round().astype('<i2').tobytes()
    body += faces.astype('<u2').tobytes()
    body += (much * 255).round().astype(np.uint8).tobytes()
    out = gzip.compress(struct.pack('<I', len(head)) + head + body, 9, mtime=0)
    open(f'{target}/crossings.bin', 'wb').write(out)
    print(len(out) // 1000, 'kB')


if __name__ == '__main__':
    main(*sys.argv[1:])
