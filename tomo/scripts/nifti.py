"""Reads a gzipped NIfTI file, as far as this scan needs it."""
import gzip
import struct

import numpy as np

KINDS = {2: 'u1', 4: '<i2', 8: '<i4', 16: '<f4', 64: '<f8', 256: 'i1', 512: '<u2'}


def load(path):
    data = gzip.open(path).read()
    size = struct.unpack('<8h', data[40:56])[1:4]
    kind = KINDS[struct.unpack('<h', data[70:72])[0]]
    start = int(struct.unpack('<f', data[108:112])[0])
    slope, more = struct.unpack('<2f', data[112:120])
    out = np.frombuffer(data, kind, int(np.prod(size)), start).reshape(size, order='F')
    return out * (slope or 1) + more if slope not in (0, 1) or more else out
