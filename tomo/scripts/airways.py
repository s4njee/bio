"""Turns two people's chest CTs into airways, lungs, vessels and cloudy patches, side by side.

    python -I airways.py <folder with the files> <working folder> <folder for pictures> <clearer person> <ill person>

The scans: AeroPath, https://zenodo.org/records/10069289, CC BY 4.0, by Stoverud and others, St. Olavs
hospital, Trondheim. Theirs are the CTs and the outlines of the airways and of the lungs. Made here:
the names of the branches, by where they go; the vessels, by their shape; and the cloudy patches, by
how bright they are. All places are counted in mm to the person's right, front and up. Both people are
lined up where the windpipe forks, and keep their size.
"""
import gzip
import json
import os
import struct
import sys
from concurrent.futures import ProcessPoolExecutor, ThreadPoolExecutor

import numpy as np
from scipy import ndimage as nd
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import dijkstra
from scipy.spatial import cKDTree
from skimage import measure
from skimage.morphology import skeletonize

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from brain import say  # noqa: E402
from nifti import load  # noqa: E402
from prepare import ACROSS, DOWN, draw, shades, taubin  # noqa: E402

FINE = 0.5  # mm between the points from which the airways are made
MM = 1.0  # and between those of the slices
VESSEL = 0.8
GAP = 24  # mm between the two people
AROUND = np.ones((3, 3, 3))
LOBES = ('upper_right', 'middle_right', 'lower_right', 'upper_left', 'lower_left')


def scan(path):
    """A file with its axes to the right, front and up, and how far its points are apart."""
    head = gzip.open(path).read(348)
    mm = np.array(struct.unpack('<8f', head[76:108])[1:4])
    way = np.array(struct.unpack('<12f', head[280:328])).reshape(3, 4)[:, :3]
    if not struct.unpack('<h', head[254:256])[0]:
        # The other way to say it: as a turn. Only a half turn about the long axis is needed here.
        turn = np.abs(np.round(struct.unpack('<3f', head[256:268]), 3)).tolist()
        assert turn == [0, 0, 1], turn
        way = np.diag([-1, -1, struct.unpack('<f', head[76:80])[0] or 1])
    assert (np.abs(way).argmax(0) == [0, 1, 2]).all()
    return np.ascontiguousarray(load(path)[tuple(slice(None, None, -1 if way[k, k] < 0 else 1) for k in range(3))]), mm


def biggest(mask, least=0):
    """The largest piece, or all that have at least so many points."""
    lumps, _ = nd.label(mask, AROUND)
    sizes = np.bincount(lumps.ravel())
    sizes[0] = 0
    return (sizes >= (least or sizes.max()))[lumps]


def onto(volume, mm, low, size, step, order=1):
    """What lies on a grid that begins at `low`. 0.5 of a point is the middle of the first one."""
    at = [((low[k] + (np.arange(size[k]) + 0.5) * step) / mm[k] - 0.5) for k in range(3)]
    return nd.affine_transform(volume, np.full(3, step) / mm, [a[0] for a in at], tuple(size), order=order, mode='nearest')


class Tree:
    """The middle line of the airways, cut at each fork."""

    def __init__(self, solid, low):
        wide = nd.distance_transform_edt(solid) * 2 * FINE
        spots = np.argwhere(skeletonize(solid))
        number = np.full(solid.shape, -1)
        number[tuple(spots.T)] = np.arange(len(spots))
        rows, columns, far = [], [], []
        for step in np.argwhere(AROUND) - 1:
            if step.any():
                there = spots + step
                ok = ((there >= 0) & (there < solid.shape)).all(1)
                other = np.where(ok, number[tuple(np.where(ok[:, None], there, 0).T)], -1)
                rows.append(np.flatnonzero(other >= 0))
                columns.append(other[other >= 0])
                far.append(np.full((other >= 0).sum(), np.linalg.norm(step) * FINE))
        net = coo_matrix((np.concatenate(far), (np.concatenate(rows), np.concatenate(columns))), (len(spots),) * 2).tocsr()
        top = spots[:, 2].argmax()
        far, before = dijkstra(net, indices=top, return_predecessors=True)
        kids = [[] for _ in spots]
        reach = np.zeros(len(spots))
        for i in np.argsort(-far):
            if before[i] >= 0:
                kids[before[i]].append(i)
                reach[before[i]] = max(reach[before[i]], reach[i] + far[i] - far[before[i]])
        width = wide[tuple(spots.T)]
        # A real branch sticks out further than the tube that it leaves is wide.
        for i, own in enumerate(kids):
            own.sort(key=lambda k: -reach[k] - far[k])
            kids[i] = own[:1] + [k for k in own[1:] if reach[k] + far[k] - far[i] > max(3, 0.75 * width[i])]
        self.at = low + (spots + 0.5) * FINE
        self.width = width
        self.lines, self.up, self.deep = [], [], []
        todo = [(top, -1, 0)]
        while todo:
            i, up, deep = todo.pop()
            line = [i]
            while len(kids[line[-1]]) == 1:
                line.append(kids[line[-1]][0])
            todo += [(k, len(self.lines), deep + 1) for k in kids[line[-1]]]
            self.lines.append(line)
            self.up.append(up)
            self.deep.append(deep)
        self.under = [[] for _ in self.lines]
        for i, up in enumerate(self.up):
            if up >= 0:
                self.under[up].append(i)

    def long(self, i):
        return float(np.linalg.norm(np.diff(self.at[self.lines[i]], axis=0), axis=1).sum())

    def all_under(self, i):
        out, todo = [], [i]
        while todo:
            out.append(todo.pop())
            todo += self.under[out[-1]]
        return out

    def named(self):
        """Which piece of tube goes where. Small twigs of a main branch are passed by."""
        much = lambda i: sum(self.long(k) for k in self.all_under(i))
        spots = lambda i: np.concatenate([self.at[self.lines[k]] for k in self.all_under(i)])
        name = {}

        def down(i, what):
            """Along one tube until it really forks."""
            while True:
                name[i] = what
                large = [k for k in self.under[i] if much(k) > 90]
                for k in self.under[i]:
                    if len(large) < 2 and k not in large:
                        for one in self.all_under(k):
                            name[one] = what
                if len(large) != 1:
                    return i, self.under[i]
                i = large[0]

        def give(tops, what):
            for top in tops:
                for one in self.all_under(top):
                    name[one] = what

        fork, sides = down(0, 'windpipe')
        sides = sorted(sides, key=much)[-2:]
        right, left = sorted(sides, key=lambda i: -spots(i)[:, 0].mean())
        # Right: the branch to the upper lobe leaves first. The rest goes on down, and splits in a front and a back part.
        end, tops = down(right, 'main_right')
        on = max(tops, key=lambda i: (spots(i)[:, 2] < self.at[self.lines[end][-1]][2] - 25).sum())
        give([k for k in tops if k != on], 'upper_right')
        end, tops = down(on, 'main_right')
        front = max((k for k in tops if much(k) > 90), key=lambda i: spots(i)[:, 1].mean())
        give(tops, 'lower_right')
        give([front], 'middle_right')
        end, tops = down(left, 'main_left')
        high = max((k for k in tops if much(k) > 90), key=lambda i: spots(i)[:, 2].mean())
        give(tops, 'lower_left')
        give([high], 'upper_left')
        self.fork = self.at[self.lines[fork][-1]]
        return [name.get(i, 'windpipe') for i in range(len(self.lines))]


def tubes(light, inside):
    """How much each spot in the lungs looks like a bright tube, for tubes of three widths."""
    best = np.zeros(light.shape, np.float32)
    for wide in (0.9, 1.7, 3.0):
        with ThreadPoolExecutor(3) as pool:
            ways = [(2, 0, 0), (0, 2, 0), (0, 0, 2), (1, 1, 0), (1, 0, 1), (0, 1, 1)]
            xx, yy, zz, xy, xz, yz = pool.map(lambda way: nd.gaussian_filter(light, wide, order=way)[inside] * wide**2, ways)
        bends = np.linalg.eigvalsh(np.stack([np.stack([xx, xy, xz], -1), np.stack([xy, yy, yz], -1), np.stack([xz, yz, zz], -1)], -2))
        # Across a tube it gets darker in two directions, across a sheet in only one.
        best[inside] = np.maximum(best[inside], -bends[:, 1] - np.maximum(0, bends[:, 2]))
    return best


def skin(soft, level, low, step, smooth):
    """A closed surface, in mm."""
    places, faces, _, _ = measure.marching_cubes(np.pad(soft, 2), level)
    return low + (taubin(places, faces, smooth) - 2 + 0.5) * step, faces


def person(job):
    """Everything of one person, counted from the fork of the windpipe."""
    source, who = job
    of = lambda what: f'{source}/{what.format(who)}'
    ct, mm = scan(of('{}_CT_HR.nii.gz'))
    air, _ = scan(of('outlines/{}_CT_HR_label_airways.nii.gz'))
    lung, _ = scan(of('{}_CT_HR_label_lungs.nii.gz'))
    ct, air, lung = ct.astype(np.float32), biggest(air > 0), lung > 0
    box = nd.find_objects(air)[0]
    low = np.array([s.start for s in box]) * mm - 2
    size = np.ceil((np.array([s.stop for s in box]) * mm + 2 - low) / FINE).astype(int)
    soft = onto(air.astype(np.float32), mm, low, size, FINE)
    solid = biggest(soft > 0.5)
    tree = Tree(solid, low)
    names = tree.named()
    order = ['windpipe', 'main_right', 'main_left', *LOBES]
    points = np.concatenate([tree.at[line] for line in tree.lines])
    owner = np.concatenate([np.full(len(line), order.index(name)) for line, name in zip(tree.lines, names)])
    near_solid = nd.binary_dilation(solid, iterations=4)
    spots = np.argwhere(near_solid)
    _, near = cKDTree(points).query(low + (spots + 0.5) * FINE, workers=3)
    whose = np.full(solid.shape, 255, np.uint8)
    whose[tuple(spots.T)] = owner[near]
    soft = nd.gaussian_filter(np.where(near_solid, soft, 0), 0.8)
    parts, facts = {}, {}
    for i, name in enumerate(order):
        # Closed where it was cut from its neighbour.
        mine = nd.gaussian_filter((whose == i).astype(np.float32), 0.7)
        parts[name] = skin(np.minimum(soft, mine), 0.38, low, FINE, 5)
        lines = [k for k, one in enumerate(names) if one == name]
        facts[name] = {'mm': round(sum(tree.long(k) for k in lines)), 'ends': sum(not tree.under[k] for k in lines)}
    facts['all'] = {'mm': round(sum(tree.long(k) for k in range(len(names)))), 'ends': sum(not k for k in tree.under), 'forks': max(tree.deep), 'thinnest': float(np.percentile(tree.width, 5))}

    # The lungs, with what is in them.
    box = nd.find_objects(lung)[0]
    low_ = np.array([s.start for s in box]) * mm - 4
    size_ = np.ceil((np.array([s.stop for s in box]) * mm + 4 - low_) / VESSEL).astype(int)
    light = onto(ct, mm, low_, size_, VESSEL)
    inside = onto(lung.astype(np.float32), mm, low_, size_, VESSEL) > 0.5
    walls = nd.binary_dilation(onto(air.astype(np.float32), mm, low_, size_, VESSEL) > 0.3, iterations=2)
    vessels = biggest((tubes(light, inside & ~walls) > 60) & (light > -780), 160)
    # Cloudy: over a few mm there is much less air than in the rest, and it isn't a vessel.
    cloud = nd.gaussian_filter(np.where(inside, light, -850), 1.6) > -560
    ball = np.linalg.norm(np.indices((7, 7, 7)) - 3, axis=0) <= 3.2
    cloud = nd.binary_opening(cloud & inside & ~walls, ball)
    cloud = biggest(cloud, round(400 / VESSEL**3)) if cloud.any() else cloud
    vessels &= ~cloud
    x = low_[0] + (np.arange(size_[0]) + 0.5) * VESSEL
    lumps, count = nd.label(nd.binary_erosion(inside, iterations=2))
    heads = [i + 1 for i in np.argsort(-np.bincount(lumps.ravel())[1:])[:2]]
    if np.bincount(lumps.ravel())[heads[1]] < 0.2 * np.bincount(lumps.ravel())[heads[0]]:
        raise SystemExit('the two lungs hang together')
    far = [nd.distance_transform_edt(lumps != i) for i in heads]
    centre = [x[np.argwhere(lumps == i)[:, 0]].mean() for i in heads]
    right = far[0] < far[1] if centre[0] > centre[1] else far[1] <= far[0]
    volume = {}
    for side, half in (('right', right), ('left', ~right)):
        one = biggest(inside & half)
        parts[f'lung_{side}'] = skin(nd.gaussian_filter(one.astype(np.float32), 1.6), 0.5, low_, VESSEL, 12)
        volume[f'lung_{side}'] = one
        parts[f'vessels_{side}'] = skin(nd.gaussian_filter((vessels & half).astype(np.float32), 0.6), 0.36, low_, VESSEL, 4)
        volume[f'vessels_{side}'] = vessels & half
    if cloud.any():
        parts['cloud'] = skin(nd.gaussian_filter(cloud.astype(np.float32), 1.1), 0.45, low_, VESSEL, 8)
        volume['cloud'] = cloud
    ml = lambda mask: float(mask.sum()) * VESSEL**3 / 1000
    facts['all'] |= {'lungs': round(ml(inside)), 'cloudy': round(ml(cloud)), 'hu': round(float(light[inside].mean()))}
    say(who, facts, {k: round(ml(v)) for k, v in volume.items()})

    # Slices of the lungs and a little around them.
    begin = np.floor((low_ - 8 - tree.fork) / MM).astype(int)
    size = np.ceil((np.array(size_) * VESSEL + 16) / MM).astype(int) + 1
    corner = tree.fork + begin * MM
    grey = shades(onto(nd.gaussian_filter(ct, 0.35 / mm), mm, corner, size, MM))
    known = np.zeros(size, np.uint8)
    out = {}
    for name in ('lung_right', 'lung_left', 'cloud', 'vessels_right', 'vessels_left'):
        if name in volume:
            out[name] = nd.affine_transform(volume[name].astype(np.float32), np.full(3, MM / VESSEL), (corner - low_ + MM / 2) / VESSEL - 0.5, tuple(size), order=1) > 0.45
    tight = nd.affine_transform(soft, np.full(3, MM / FINE), (corner - low + MM / 2) / FINE - 0.5, tuple(size), order=1) > 0.3
    which = nd.affine_transform(whose, np.full(3, MM / FINE), (corner - low + MM / 2) / FINE - 0.5, tuple(size), order=0, cval=255)
    for i, name in enumerate(order):
        out[name] = tight & (which == i)
    slots = list(out)
    for i, name in enumerate(slots, 1):
        known[out[name]] = i
    return {'parts': {k: (p - tree.fork, f) for k, (p, f) in parts.items()}, 'facts': facts, 'begin': begin, 'grey': np.clip(grey, 5, 255).astype(np.uint8), 'known': known, 'slots': slots}


def write(work, name, places, faces, solid, corner, dark):
    """One part, with how much light gets to each corner."""
    a, b, c = (places[faces[:, k]] for k in range(3))
    ways = np.cross(b - a, c - a)
    out = np.stack([sum(np.bincount(faces[:, k], ways[:, axis], len(places)) for k in range(3)) for axis in range(3)], -1)
    out /= np.linalg.norm(out, axis=1, keepdims=True) + 1e-9
    volume = np.einsum('ij,ij->i', a, np.cross(b, c)).sum()
    if volume < 0:
        out, faces = -out, faces[:, ::-1]
    hollow = sum(nd.map_coordinates(wide, ((places + reach * out - corner) / MM - 0.5).T, order=1, mode='nearest') for wide, reach in solid)
    np.savez(f'{work}/{name}.npz', places=(places - corner).astype('f4'), normals=out.astype('f4'),
             light=(1 - np.clip(hollow * dark, 0, 0.78)).astype('f4'), faces=faces.astype('u4'))
    return abs(volume) / 6000


def main(source, work, pictures, clear, ill):
    os.makedirs(work, exist_ok=True)
    os.makedirs(pictures, exist_ok=True)
    with ProcessPoolExecutor(2) as pool:
        both = dict(zip(('ill', 'clear'), pool.map(person, [(source, ill), (source, clear)])))
    # The one that is further to the right is at the left when one looks at them from the front.
    ends = {k: v['begin'] + v['grey'].shape for k, v in both.items()}
    low = np.minimum(both['ill']['begin'], both['clear']['begin'])
    high = np.maximum(ends['ill'], ends['clear'])
    first = both['ill']['grey'].shape[0]
    size = np.array([first + GAP + both['clear']['grey'].shape[0], high[1] - low[1], high[2] - low[2]])
    grey, owner = np.zeros(size, np.uint8), np.zeros(size, np.uint8)
    order, facts, moved = [], {}, {}
    for who, start in (('ill', 0), ('clear', first + GAP)):
        one = both[who]
        at = np.array([start, *(one['begin'] - low)[1:]])
        box = tuple(slice(a, a + n) for a, n in zip(at, one['grey'].shape))
        grey[box] = one['grey']
        owner[box] = np.where(one['known'], one['known'] + len(order), 0)
        order += [f'air_{name}_{who}' for name in one['slots']]
        moved[who] = (at - one['begin']) * MM
    say('slices', size, {k: v.round() for k, v in moved.items()}, 'is where the fork lies')
    tight = {i + 1 for i, name in enumerate(order) if 'lung_' not in name and 'cloud' not in name}
    inner = np.isin(owner, list(tight)).astype(np.float32)
    whole = (owner > 0).astype(np.float32)
    solid = [(nd.gaussian_filter(inner, wide), reach) for wide, reach in ((1.2, 1.8), (3, 4.5))]
    hull = [(nd.gaussian_filter(whole, 5), 5.0)]
    for who in both:
        for name, (places, faces) in both[who]['parts'].items():
            id_ = f'air_{name}_{who}'
            thick = 'lung_' in name or name == 'cloud'
            ml = write(work, id_, places + moved[who], faces, hull if thick else solid, np.zeros(3), 1.1 if thick else 0.95)
            mine = owner == order.index(id_) + 1
            corners = np.load(f'{work}/{id_}.npz')['places']
            facts[id_] = {
                'cm3': round(float(ml), 2 if ml < 1 else 1),
                'hu': int(round(float(np.interp(grey[mine], [1, 60, 212, 255], [-1024, -200, 300, 2000]).mean()))) if mine.any() else -1000,
                'low': corners.min(0).round(1).tolist(),
                'high': corners.max(0).round(1).tolist(),
                'middle': ((corners.min(0) + corners.max(0)) / 2).round(1).tolist(),
                'cut': False,
                **({'tubes': both[who]['facts'][name]} if name in both[who]['facts'] else {}),
            }
            say(id_, {k: v for k, v in facts[id_].items() if k in ('cm3', 'hu', 'tubes')}, len(faces), 'triangles')
    sheets = draw(grey, pictures, 'ct')
    owner.transpose(2, 1, 0).tofile(f'{work}/owner.raw')
    json.dump({'facts': facts, 'order': order, 'slices': {'size': size.tolist(), 'low': [0, 0, 0], 'across': ACROSS, 'down': DOWN, 'sheets': sheets}, 'size': size.tolist(), 'mm': MM}, open(f'{work}/facts.json', 'w'))
    json.dump({who: both[who]['facts']['all'] for who in both}, open(f'{work}/people.json', 'w'))
    say(sheets, 'sheets,', sum(os.path.getsize(f'{pictures}/ct-{i}.webp') for i in range(sheets)) // 1000, 'kB')


if __name__ == '__main__':
    main(*sys.argv[1:])
