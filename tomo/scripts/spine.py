"""Turns the MRI of one person's lower back into shapes and pictures.

    python spine.py <folder of the scan> <working folder> <folder for pictures>
    python prepare.py surfaces <working folder>

The scan: SPIDER (Zenodo 10159290), CC BY 4.0, patient 5, the finer series 5_t2_SPACE.mha. Its
masks.zip holds the outlines of whole vertebrae, the discs and the canal. The vertebra at the top edge is
cut off by the scan and left out, with the disc below it.

Made here: which piece of a vertebra is its body, its arch and each of its projections. That is worked
out from its shape, along its own axis: from the disc below to the disc above. And in the canal, what
is darker than the liquid is the cord and the nerve roots.

All is brought onto one grid with points 0.6 mm apart: to the person's right, to the front, up.
"""
import json
import os
import sys
import zipfile

import numpy as np
from scipy import ndimage as nd

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from brain import largest, near, say  # noqa: E402
from mha import load  # noqa: E402
from prepare import ACROSS, DOWN, draw  # noqa: E402

MM = 0.6
SIZE = (180, 266, 440)
NAMES = {1: 'L5', 2: 'L4', 3: 'L3', 4: 'L2', 5: 'L1', 6: 'T12'}
# The slice, from below, at which the cord ends.
CORD_ENDS = 335
# How bright the inside of a vertebra is made.
BONE = 100


def main(source, work, pictures):
    os.makedirs(work, exist_ok=True)
    os.makedirs(pictures, exist_ok=True)
    mri, where = load(open(f'{source}/5_t2_SPACE.mha', 'rb').read())
    marks, there = load(zipfile.ZipFile(f'{source}/masks.zip').read('masks/5_t2_SPACE.mha'))
    assert np.allclose(where, there)
    # The file counts to the left and to the back.
    where = np.diag([-1.0, -1, 1, 1]) @ where
    corners = np.array([where @ [i, j, k, 1] for i in (0, 511) for j in (0, 639) for k in (0, 119)])[:, :3]
    least, most = corners.min(0), corners.max(0)
    low = np.array([(least[0] + most[0]) / 2 - SIZE[0] * MM / 2, least[1] + 7, most[2] - 1 - SIZE[2] * MM])
    back = np.linalg.inv(where)

    def onto(volume, order=1):
        turn, shift = back[:3, :3], back[:3, 3]
        return nd.affine_transform(volume, turn * MM, turn @ (low + MM / 2) + shift, output_shape=SIZE, order=order)

    # The same grid again and again while the rules are tuned, so it is kept.
    if os.path.exists(f'{work}/grid.npz'):
        light, owner_ = (np.load(f'{work}/grid.npz')[k] for k in ('light', 'owner'))
    else:
        light = onto(mri.astype(np.float32))
        owner_, best = np.zeros(SIZE, np.uint8), np.full(SIZE, 0.45, np.float32)
        for label in [*NAMES, 100, *(200 + v for v in NAMES)]:
            sharp = onto((marks == label).astype(np.float32))
            mine = nd.gaussian_filter(sharp, 0.7)
            if nd.label(mine > 0.45)[1] > 1:
                # Smoothing broke a thin bridge of bone. It is put back where the outline has it.
                pieces, _ = nd.label(mine > 0.45)
                count = np.bincount(pieces.ravel())
                one, two = np.argsort(count[1:])[::-1][:2] + 1
                bridge = (sharp > 0.4) & (mine <= 0.45) & near(pieces == one, 7) & near(pieces == two, 7)
                mine = np.maximum(mine, 0.8 * nd.binary_dilation(bridge))
                say(label, 'was in pieces of', np.sort(count[1:])[::-1][:3], 'and is in', nd.label(mine > 0.45)[1], 'now')
            owner_[mine > best] = label
            best = np.maximum(best, mine)
        np.savez(f'{work}/grid.npz', light=light, owner=owner_)
    say('on the grid', {label: int((owner_ == label).sum()) for label in np.unique(owner_)})

    # The coil hears its middle better than its ends, so the inside of all vertebrae is made alike.
    at, bright = [], []
    for v in NAMES:
        inner = nd.binary_erosion(owner_ == v, iterations=4)
        at.append(np.array(np.nonzero(inner))[2].mean())
        bright.append(np.median(light[inner]))
    say('inside the vertebrae', np.round(bright, 1).tolist())
    even = np.interp(np.arange(SIZE[2]), at, nd.gaussian_filter1d(bright, 0.6))
    light = light / even * BONE

    parts = {}
    spots = np.stack(np.meshgrid(*(np.arange(n) * MM for n in SIZE), indexing='ij'), -1).astype(np.float32)
    middle_of = lambda label: spots[owner_ == label].mean(0)
    for v, name in NAMES.items():
        mask = largest(owner_ == v, 0.02)
        box = tuple(slice(max(0, s.start - 2), s.stop + 2) for s in nd.find_objects(mask.astype(np.uint8))[0])
        mask = mask[box]
        up = middle_of(200 + v + 1) - middle_of(200 + v) if v + 1 in NAMES else middle_of(v) - middle_of(200 + v)
        up /= np.linalg.norm(up)
        right = np.array([1.0, 0, 0]) - up[0] * up
        right /= np.linalg.norm(right)
        front = np.cross(up, right)
        canal = spots[owner_ == 100]
        heart = middle_of(200 + v) / 2 + middle_of(200 + v + 1) / 2 if v + 1 in NAMES else middle_of(200 + v) + up * 16
        centre = canal[np.abs((canal - heart) @ up) < 5].mean(0)
        r, f, u = ((spots[box] - centre) @ way for way in (right, front, up))

        # The back wall of the body: in the middle, the bone in front ends and the canal begins.
        strip = mask & (np.abs(r) < 4) & (np.abs(u) < 9) & (f > 0)
        wall = np.percentile(f[strip], 1.5)
        body = largest(mask & (f > wall + 0.3), 0.3)
        arch = mask & ~body

        # The spinous process: all in the middle behind the canal, where the two halves of the arch have met.
        meets = arch & (np.abs(r) < 2.5)
        start = np.percentile(f[meets], 97) - 4.5
        spinous = arch & (f < start) & (np.abs(r) < 5.2)
        spinous = largest(spinous, 0.3)
        rest = arch & ~spinous
        # Where the pedicles join the body, seen from the side.
        joint = rest & (f > wall - 1.2)
        low_u, high_u = np.percentile(u[joint], (4, 96))
        pieces = {'spinous': spinous}
        for side, sign in (('right', 1), ('left', -1)):
            half = rest & (r * sign > 0)
            # A transverse process begins where the arch, counted slice by slice outwards, gets thin at once.
            far = r * sign
            wide = np.arange(8, far[half].max() + 0.5, 1.0)
            area = nd.gaussian_filter1d(np.histogram(far[half], np.append(wide, wide[-1] + 1))[0].astype(float), 1.2)
            top = int(area.argmax())
            first = wide[top + int(np.argmax(area[top:] < 0.35 * area.max()))]
            # At the lowest vertebra it also springs from the side of the body.
            aside = body & (far > max(first, np.percentile(far[body & (f > wall + 12)], 99) + 1))
            pieces_, _ = nd.label((half & (far > first)) | aside)
            tip = pieces_[np.unravel_index(np.where(half, far, -99).argmax(), half.shape)]
            cross = pieces_ == tip
            # The last vertebra of the chest has only small bumps there.
            if name != 'T12':
                pieces[f'transverse_{side}'] = cross
                body &= ~cross
            else:
                cross &= False
            half &= ~cross
            pieces[f'transverse_{side}'] = cross
            upper = half & (u > high_u - 2.5) & (far > 4) & (f < wall - 2)
            lower = half & (u < low_u - 5) & (far > 5)
            pieces[f'upper_{side}'] = largest(upper, 0.3)
            pieces[f'lower_{side}'] = largest(lower, 0.3)
            say(name, side, 'transverse from', round(float(first), 1), 'to', round(float(wide[-1]), 1), 'mm')
        pieces['body'] = largest(body, 0.3)
        pieces = {piece: one for piece, one in pieces.items() if one.sum() * MM**3 > 80}
        taken = np.any(list(pieces.values()), 0)
        pieces['arch'] = mask & ~taken
        for piece, one in pieces.items():
            whole = np.zeros(SIZE, bool)
            whole[box] = one
            parts[f'{piece.split("_")[0]}_{name}' + (f'_{piece.split("_")[1]}' if '_' in piece else '')] = whole
        # Bits that hang on nothing go to what they touch.
        loose = parts[f'arch_{name}'] & ~largest(parts[f'arch_{name}'], 0.12)
        if loose.any():
            parts[f'arch_{name}'] &= ~loose
            mine = [k for k in parts if f'_{name}' in k]
            far = np.stack([nd.distance_transform_edt(~parts[k][box]) for k in mine])
            nearest = far.argmin(0)
            for i, k in enumerate(mine):
                parts[k][box] |= loose[box] & (nearest == i)
    for v, name in NAMES.items():
        parts[f'disc_{name}'] = largest(owner_ == 200 + v, 0.05)

    # In the canal the liquid is bright. The cord and the roots are darker than the liquid beside them.
    canal = largest(owner_ == 100, 0.05)
    inner = nd.distance_transform_edt(canal)
    fine = nd.gaussian_filter(light, 0.35)
    usual = np.array([np.percentile(fine[..., z][canal[..., z]], 88) if canal[..., z].sum() > 30 else np.nan for z in range(SIZE[2])])
    known = np.isfinite(usual)
    usual = nd.gaussian_filter1d(np.interp(np.arange(SIZE[2]), np.nonzero(known)[0], usual[known]), 6)
    dark = canal & (fine < 0.6 * usual) & (inner > 1.2)
    # Beside the cord there is hardly any liquid between dark spots, so it is one thick strand. Lower down
    # the roots lie side by side. Where one turns into the other was chosen by eye, slice by slice.
    solid = nd.binary_closing(dark | (canal & (fine < 0.7 * usual) & (inner > 2)), iterations=1)
    cord = solid & (np.arange(SIZE[2]) >= CORD_ENDS)
    cord = largest(nd.binary_opening(cord, nd.generate_binary_structure(3, 1), iterations=3), 0.3)
    tall = np.nonzero(cord.any((0, 1)))[0]
    say('the cord goes from', tall.min(), 'to', tall.max(), 'of', SIZE[2], '; L1 is at', round(float(middle_of(5)[2] / MM)), 'L2 at', round(float(middle_of(4)[2] / MM)))
    roots = largest(dark & ~nd.binary_dilation(cord), 0.01)
    parts['cord'] = cord
    parts['roots'] = roots
    parts['liquid'] = canal & ~cord & ~roots
    parts = {f'spine_{name}': mask for name, mask in parts.items()}
    order = list(parts)
    owner = np.zeros(SIZE, np.uint8)
    for i, name in enumerate(order, 1):
        owner[parts[name]] = i
    # The surface of the liquid is that of the whole canal, or it would be full of holes.
    shapes = {**parts, 'spine_liquid': canal}
    facts = {}
    boxes = {}
    for name in order:
        boxes[name] = place = nd.find_objects(shapes[name].astype(np.uint8))[0]
        mine = parts[name][place]
        corner = np.array([s.start for s in place])
        facts[name] = {
            'cm3': round(float(mine.sum()) * MM**3 / 1000, 1),
            'hu': int(round(float(np.median(light[place][mine])))),
            'low': (corner * MM).round(1).tolist(),
            'high': [round(s.stop * MM, 1) for s in place],
            'middle': [round(float(x), 1) for x in (np.array(nd.center_of_mass(mine)) + corner) * MM],
            'cut': name in ('spine_cord', 'spine_liquid'),
        }
        say(name, facts[name]['cm3'], facts[name]['hu'], (np.array(facts[name]['high']) - facts[name]['low']).round().tolist())
    # The rules cut with slanted planes, which the grid turns into stairs. So where two pieces of a
    # vertebra meet the edge is made even. Their outside stays as it was outlined.
    soft = {}
    for v, vertebra in NAMES.items():
        mine = [n for n in order if f'_{vertebra}' in n and 'disc' not in n]
        around = nd.find_objects(np.any([parts[n] for n in mine], 0).astype(np.uint8))[0]
        wide = tuple(slice(max(0, s.start - 9), s.stop + 9) for s in around)
        whole = np.any([parts[n][wide] for n in mine], 0).astype(np.float32)
        outside, much = nd.gaussian_filter(whole, 0.65), nd.gaussian_filter(whole, 1.8) + 1e-6
        for n in mine:
            field = np.minimum(outside, nd.gaussian_filter(parts[n][wide].astype(np.float32), 1.8) / much - 0.05)
            field[~near(parts[n][wide], 3)] = 0
            full = np.zeros([s + 6 for s in (b.stop - b.start for b in boxes[n])], np.uint8)
            begins = [w.start - (b.start - 3) for w, b in zip(wide, boxes[n])]
            here = tuple(slice(max(0, l), min(f, l + s)) for l, f, s in zip(begins, full.shape, field.shape))
            there = tuple(slice(h.start - l, h.stop - l) for h, l in zip(here, begins))
            full[here] = np.clip(field[there] * 255, 0, 255)
            soft[n] = full
    np.savez_compressed(f'{work}/soft.npz', **soft)
    np.savez_compressed(f'{work}/masks.npz', **{n: np.packbits(shapes[n][b]) for n, b in boxes.items()})
    json.dump({n: [[s.stop - s.start for s in b], [s.start for s in b]] for n, b in boxes.items()}, open(f'{work}/boxes.json', 'w'))
    seen = onto(np.ones(mri.shape, np.float32)) > 0.5
    # Liquid is five times as bright as bone, so bright shades are kept in larger steps.
    kept = np.interp(light, [0, 200, 600], [12, 180, 255])
    sheets = draw(np.where(seen, kept, 0).astype(np.uint8), pictures, 'mri')
    owner.transpose(2, 1, 0).tofile(f'{work}/owner.raw')
    json.dump({'facts': facts, 'order': order, 'slices': {'size': list(SIZE), 'low': [0, 0, 0], 'across': ACROSS, 'down': DOWN, 'sheets': sheets}, 'size': list(SIZE), 'mm': MM}, open(f'{work}/facts.json', 'w'))
    np.savez_compressed(f'{work}/look.npz', owner=owner)
    say(sheets, 'sheets,', sum(os.path.getsize(f'{pictures}/mri-{i}.webp') for i in range(sheets)) // 1000, 'kB')


if __name__ == '__main__':
    main(*sys.argv[1:])
