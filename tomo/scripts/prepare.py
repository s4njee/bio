"""Turns one person's CT and the outlines of her parts into surfaces and pictures.

    python prepare.py <folder with ct.nii.gz and the outlines> <working folder> <folder for pictures>
    python prepare.py surfaces <working folder>

The first finds the parts and makes the slices, the second makes the surfaces.

The scan: person s1369 of the TotalSegmentator dataset 2.0.1, University Hospital Basel,
https://zenodo.org/records/10047263, CC BY 4.0. Points are 1.5 mm apart. Along the first axis
it goes to her right, along the second to her front, along the third to her head.

Not outlined there, and found here by how bright they are: the muscles without a name, the
vessels within the lungs, and the bones of the forearms. She is a real person, so neither her
skin nor the muscles of her face are made into shapes.
"""
import json
import os
import sys
from concurrent.futures import ProcessPoolExecutor, ThreadPoolExecutor

import numpy as np
from PIL import Image
from scipy import ndimage as nd
from skimage import measure

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from nifti import load  # noqa: E402

MM = 1.5
# Left out: empty in her, or so small that it says nothing.
LEFT_OUT = {'kidney_cyst_left', 'kidney_cyst_right', 'prostate', 'gallbladder'}
# These hang together in one piece. Anything else that has their number is a slip.
MANY = {'colon', 'small_bowel', 'costal_cartilages', 'duodenum', 'lung_vessels', 'muscles'}


def tidy(mask, name):
    """Without stray bits."""
    box = nd.find_objects(mask.astype(np.uint8))[0]
    out = np.zeros_like(mask)
    out[box] = lumps_of(mask[box], name)
    return out


def lumps_of(mask, name):
    lumps, count = nd.label(mask, np.ones((3, 3, 3)))
    if count < 2:
        return mask
    sizes = np.bincount(lumps.ravel())[1:]
    least = 0.03 * sizes.max() if name in MANY else 0.25 * sizes.max()
    return np.isin(lumps, np.flatnonzero(sizes >= least) + 1)


def surface(job):
    """A smooth skin around one part, in mm, with how hollow each place is."""
    name, mask, corner, target, mm, around, given = job
    pad = np.pad(mask, 3).astype(np.float32)
    # Thin things would melt away.
    fine = name == 'lung_vessels' or mm < 1
    soft = nd.gaussian_filter(pad, 0.65 if mask.sum() < 9000 or fine else 0.9) if given is None else given / 255
    places, faces, normals, _ = measure.marching_cubes(soft, 0.45, method='lewiner')
    places = taubin(places, faces, 6 if fine else 14)
    a, b, c = (places[faces[:, k]] for k in range(3))
    ways = np.cross(b - a, c - a)
    out = np.zeros_like(places)
    for k in range(3):
        for axis in range(3):
            out[:, axis] += np.bincount(faces[:, k], ways[:, axis], len(places))
    out /= np.linalg.norm(out, axis=1, keepdims=True) + 1e-9
    # Faces look outwards.
    wide = nd.gaussian_filter(pad, 1.5)
    ahead = nd.map_coordinates(wide, (places + 2 * out).T, order=1)
    behind = nd.map_coordinates(wide, (places - 2 * out).T, order=1)
    if ahead.mean() > behind.mean():
        out, faces = -out, faces[:, ::-1]
    # In a hollow more of the part itself lies ahead.
    hollow = np.zeros(len(places), np.float32)
    for reach in (2.5, 5.0) if mm > 1 else (4.0, 9.0):
        wide = nd.gaussian_filter(pad, reach / 1.6)
        hollow += nd.map_coordinates(wide, (places + reach * out).T, order=1, mode='nearest')
    light = 1 - np.clip(hollow * 1.1, 0, 0.75)
    if around is not None:
        # What lies beside it casts a shade too.
        hollow = sum(nd.map_coordinates(np.pad(one, 3, mode='edge').astype(np.float32) / 255, (places + far * out).T + 8, order=1, mode='nearest') for one, far in zip(around, (2.5, 6.0)))
        light = np.clip(1.18 - 0.98 * hollow, 0.02, 1)
    np.savez(f'{target}/{name}.npz', places=((places - 3 + corner) * mm).astype('f4'),
             normals=out.astype('f4'), light=light.astype('f4'),
             faces=faces.astype('u4'))
    return name, len(faces)


def taubin(places, faces, times):
    from scipy.sparse import coo_matrix, diags
    edges = np.concatenate([faces[:, [0, 1]], faces[:, [1, 2]], faces[:, [2, 0]]])
    n = len(places)
    near = coo_matrix((np.ones(2 * len(edges)), (np.r_[edges[:, 0], edges[:, 1]], np.r_[edges[:, 1], edges[:, 0]])), (n, n)).tocsr()
    near.data[:] = 1
    near = diags(1 / np.maximum(1, near.sum(1).A1)) @ near
    for _ in range(times):
        for much in (0.5, -0.52):
            places = places + much * (near @ places - places)
    return places


def shades(ct):
    """Brightness from 1 to 255, with most steps where soft parts differ. 0 is outside her."""
    return np.interp(ct, [-1024, -200, 300, 2000], [1, 60, 212, 255])


ACROSS, DOWN = 8, 9


def draw(grey, pictures, kind='ct'):
    """The slices on a few large pictures."""
    w, h, d = grey.shape
    sheets = 0
    for first in range(0, d, ACROSS * DOWN):
        sheet = np.zeros((DOWN * h, ACROSS * w), np.uint8)
        for i, z in enumerate(range(first, min(d, first + ACROSS * DOWN))):
            # As a radiologist looks: from her feet, with her right at the left.
            y, x = divmod(i, ACROSS)
            sheet[y * h:(y + 1) * h, x * w:(x + 1) * w] = grey[::-1, ::-1, z].T
        Image.fromarray(sheet).save(f'{pictures}/{kind}-{sheets}.webp', quality=72, method=6)
        sheets += 1
    return sheets


def face(skull):
    """All that lies in front of the skull. She is a real person, so her face isn't shown."""
    w, h, d = skull.shape
    front = np.where(skull.any(1), h - 1 - np.argmax(skull[:, ::-1], 1), 0)
    out = np.zeros_like(skull)
    xs, zs = np.where(front)
    left, right, low, high = xs.min() - 6, xs.max() + 7, zs.min() - 10, zs.max() + 1
    part = front[left:right, low:high]
    # Where there is no bone, as at the eyes and beside the jaw, the nearest bone counts.
    near = nd.distance_transform_edt(part == 0, return_distances=False, return_indices=True)
    limit = nd.gaussian_filter(nd.maximum_filter(part[tuple(near)], 15).astype(float), 2)
    out[left:right, :, low:high] = np.arange(h)[None, :, None] > limit[:, None, :] + 2
    return out & ~skull


def main(source, work, pictures):
    os.makedirs(work, exist_ok=True)
    os.makedirs(pictures, exist_ok=True)
    ct = load(f'{source}/ct.nii.gz')
    names = sorted(f[:-7] for f in os.listdir(source) if f.endswith('.nii.gz') and not f.startswith('ct'))
    names = [n for n in names if n not in LEFT_OUT]
    with ThreadPoolExecutor(6) as pool:
        parts = dict(zip(names, pool.map(lambda n: tidy(load(f'{source}/{n}.nii.gz') > 0, n), names)))
    smooth = nd.gaussian_filter(ct.astype(np.float32), 0.7)
    # Herself, without the table she lies on.
    body = nd.binary_opening(smooth > -300, iterations=2)
    lumps, _ = nd.label(body)
    sizes = np.bincount(lumps.ravel())[1:]
    body = np.isin(lumps, np.flatnonzero(sizes > 0.004 * sizes.max()) + 1)
    lumps, _ = nd.label(body)
    for i, box in enumerate(nd.find_objects(lumps), 1):
        # The table is a thin sheet at her back.
        if box[1].stop < 50:
            body[lumps == i] = False
    body = np.stack([nd.binary_fill_holes(body[:, :, z]) for z in range(body.shape[2])], 2)
    owner = np.zeros(ct.shape, np.uint8)
    order = sorted(parts, key=lambda n: -parts[n].sum())
    for i, name in enumerate(order, 1):
        owner[parts[name]] = i
    taken = owner > 0
    lungs = np.isin(owner, [order.index(n) + 1 for n in order if n.startswith('lung_')])
    inner = nd.binary_erosion(lungs, iterations=3)
    parts['lung_vessels'] = tidy(nd.binary_opening(inner & (ct > -560), np.ones((2, 2, 2))) | (inner & (smooth > -480)), 'lung_vessels')
    # What holds the organs isn't muscle, though it is as bright.
    organs = [n for n in order if any(k in n for k in ('lung_', 'heart', 'liver', 'spleen', 'stomach', 'colon', 'bowel', 'kidney', 'pancreas', 'duodenum', 'bladder', 'aorta', 'cava', 'iliac', 'brain', 'trachea', 'esophagus', 'adrenal'))]
    room = np.isin(owner, [order.index(n) + 1 for n in organs])
    half = nd.zoom(room.astype(np.uint8), 0.5, order=0) > 0
    half = np.pad(half, 10, mode='edge')
    half = nd.distance_transform_edt(~half) <= 9
    half = (nd.distance_transform_edt(half) > 9.5)[10:-10, 10:-10, 10:-10]
    cavity = nd.zoom(half.astype(np.uint8), [a / b for a, b in zip(ct.shape, half.shape)], order=0) > 0
    deep = nd.distance_transform_edt(np.pad(body, ((1, 1), (1, 1), (0, 0))))[1:-1, 1:-1]
    flesh = (smooth > 5) & (smooth < 130) & (deep > 4.5) & ~nd.binary_dilation(taken) & ~cavity
    flesh[82:198, :, 384:] = False
    flesh = nd.binary_opening(flesh, iterations=2)
    parts['muscles'] = tidy(nd.binary_dilation(flesh) & ~taken & body, 'muscles')
    bone = nd.binary_opening((smooth > 220) & ~nd.binary_dilation(taken, iterations=2) & body, iterations=1)
    lumps, _ = nd.label(bone)
    sizes = np.bincount(lumps.ravel())[1:]
    for i in np.argsort(-sizes)[:8]:
        print('  bone without a name', int(sizes[i]), [int(v) for v in nd.center_of_mass(lumps == i + 1)])
    arms = np.zeros_like(bone)
    arms[:, :, 480:] = bone[:, :, 480:]
    if arms.sum() > 500:
        parts['forearms'] = tidy(arms, 'colon')
    jobs, facts = [], {}
    for name, mask in parts.items():
        box = nd.find_objects(mask.astype(np.uint8))[0]
        inside = mask[box]
        core = nd.binary_erosion(inside, iterations=1) if inside.sum() > 3000 else inside
        core = core if core.any() else inside
        facts[name] = {
            'cm3': round(float(inside.sum()) * MM**3 / 1000, 1),
            'hu': int(round(float(np.mean(ct[box][core])))),
            'low': [round(s.start * MM, 1) for s in box],
            'high': [round(s.stop * MM, 1) for s in box],
            'middle': [round(float(v), 1) for v in (np.array(nd.center_of_mass(inside)) + [s.start for s in box]) * MM],
            # Cut off where the scan ends.
            'cut': bool(box[2].start == 0 or box[2].stop == ct.shape[2]),
        }
        jobs.append((name, inside, np.array([s.start for s in box]), work))
    np.savez_compressed(f'{work}/masks.npz', **{name: np.packbits(inside) for name, inside, _, _ in jobs})
    json.dump({name: [list(inside.shape), [int(v) for v in corner]] for name, inside, corner, _ in jobs}, open(f'{work}/boxes.json', 'w'))
    for more in ('lung_vessels', 'muscles', 'forearms'):
        if more in parts:
            order.append(more)
            owner[parts[more] & ((owner == 0) | (more == 'lung_vessels'))] = len(order)
    near = nd.binary_dilation(body, iterations=2)
    low = [max(0, int(v.start)) for v in nd.find_objects(near.astype(np.uint8))[0]]
    high = [int(v.stop) for v in nd.find_objects(near.astype(np.uint8))[0]]
    box = tuple(slice(a, b) for a, b in zip(low, high))
    owner = owner[box]
    hidden = face(parts['skull']) & ~nd.binary_dilation(parts['brain'], iterations=3)
    sheets = draw(np.where(near & ~hidden, shades(ct), 0).astype(np.uint8)[box], pictures)
    owner.transpose(2, 1, 0).astype(np.uint8).tofile(f'{work}/owner.raw')
    json.dump({'facts': facts, 'order': order, 'slices': {'size': list(owner.shape), 'low': low, 'across': ACROSS, 'down': DOWN, 'sheets': sheets}, 'size': list(ct.shape), 'mm': MM}, open(f'{work}/facts.json', 'w'))
    print(len(parts), 'parts; slices', owner.shape, sheets, 'sheets',
          sum(os.path.getsize(f'{pictures}/ct-{i}.webp') for i in range(sheets)) // 1000, 'kB')


def near_by(full, which, corner, size):
    """How full it is around a part, 8 points further out on all sides."""
    if not which:
        return None
    return full[which][(slice(None), *(slice(c, c + s + 16) for c, s in zip(corner, size)))]


def surfaces(work):
    boxes = json.load(open(f'{work}/boxes.json'))
    masks = np.load(f'{work}/masks.npz')
    mm = json.load(open(f'{work}/facts.json'))['mm']
    jobs = []
    # Only the brain knows what lies around each part.
    whom = json.load(open(f'{work}/around.json')) if os.path.exists(f'{work}/around.json') else {}
    full = np.load(f'{work}/full.npz') if whom else {}
    full = {k: full[k] for k in ('every', 'under')} if whom else {}
    # The pieces of a vertebra come with edges that are soft already.
    given = dict(np.load(f'{work}/soft.npz')) if os.path.exists(f'{work}/soft.npz') else {}
    for name, (size, corner) in boxes.items():
        inside = np.unpackbits(masks[name])[:int(np.prod(size))].reshape(size).astype(bool)
        jobs.append((name, inside, np.array(corner), work, mm, near_by(full, whom.get(name), corner, size), given.get(name)))
    with ProcessPoolExecutor(8) as pool:
        made = dict(pool.map(surface, sorted(jobs, key=lambda j: -j[1].size)))
    print(len(made), 'surfaces', sum(made.values()), 'triangles')


if __name__ == '__main__':
    if sys.argv[1] == 'surfaces':
        surfaces(sys.argv[2])
    else:
        main(*sys.argv[1:])
