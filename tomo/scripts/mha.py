"""Reads a MetaImage file (.mha), as far as the scans of the spine need it."""
import zlib

import numpy as np

KINDS = {'MET_UCHAR': 'u1', 'MET_CHAR': 'i1', 'MET_SHORT': '<i2', 'MET_USHORT': '<u2', 'MET_INT': '<i4', 'MET_UINT': '<u4', 'MET_FLOAT': '<f4', 'MET_DOUBLE': '<f8'}


def load(data):
    """The points, and the matrix that turns the number of a point into mm: left, back, up."""
    head, at = {}, 0
    while 'ElementDataFile' not in head:
        end = data.index(b'\n', at)
        key, _, value = data[at:end].decode('latin1').partition('=')
        head[key.strip()] = value.strip()
        at = end + 1
    raw = data[at:]
    if head.get('CompressedData', 'False') == 'True':
        raw = zlib.decompress(raw)
    size = [int(n) for n in head['DimSize'].split()]
    points = np.frombuffer(raw, KINDS[head['ElementType']], int(np.prod(size))).reshape(size, order='F')
    numbers = lambda key: np.array([float(n) for n in head[key].split()])
    where = np.eye(4)
    where[:3, :3] = numbers('TransformMatrix').reshape(3, 3).T * numbers('ElementSpacing')
    where[:3, 3] = numbers('Offset')
    return points, where
