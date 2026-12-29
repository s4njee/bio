"""Reads plain DICOM files: the few facts that are needed here, and the picture."""
import struct

import numpy as np

LONG = {b'OB', b'OW', b'OF', b'SQ', b'UT', b'UN', b'OD', b'OL', b'UC', b'UR'}
WANTED = {
    (0x0008, 0x0060): 'kind', (0x0008, 0x103E): 'series', (0x0010, 0x0020): 'person',
    (0x0010, 0x0040): 'sex', (0x0010, 0x1010): 'age', (0x0008, 0x0070): 'maker', (0x0018, 0x0087): 'tesla',
    (0x0018, 0x0050): 'thick', (0x0018, 0x0088): 'gap', (0x0018, 0x1060): 'trigger', (0x0018, 0x1062): 'beat',
    (0x0018, 0x1090): 'moments', (0x0018, 0x1088): 'rate', (0x0020, 0x000E): 'uid', (0x0020, 0x0011): 'number',
    (0x0020, 0x0013): 'instance', (0x0020, 0x0032): 'corner', (0x0020, 0x0037): 'ways', (0x0020, 0x1041): 'where',
    (0x0028, 0x0010): 'rows', (0x0028, 0x0011): 'columns', (0x0028, 0x0030): 'mm', (0x0028, 0x0100): 'bits',
    (0x0028, 0x0103): 'signed', (0x0018, 0x0081): 'echo', (0x0008, 0x0032): 'time',
}


def read(raw, picture=True):
    """Everything wanted, as text or numbers, and `picture` as an array."""
    assert raw[128:132] == b'DICM', 'not a DICOM file'
    out, at, syntax, plain = {}, 132, '1.2.840.10008.1.2.1', False
    while at + 8 <= len(raw):
        group, item = struct.unpack_from('<HH', raw, at)
        if group != 2:
            plain = syntax == '1.2.840.10008.1.2'
        if group == 0xFFFE:  # The begin or end of something nested. What is in it is read over.
            at += 8
            continue
        if plain and group != 2:
            size, at = struct.unpack_from('<I', raw, at + 4)[0], at + 8
            kind = b''
        else:
            kind = raw[at + 4:at + 6]
            if kind in LONG:
                size, at = struct.unpack_from('<I', raw, at + 8)[0], at + 12
            else:
                size, at = struct.unpack_from('<H', raw, at + 6)[0], at + 8
        if (group, item) == (0x7FE0, 0x0010):
            if size == 0xFFFFFFFF:
                raise ValueError(f'squeezed picture, {syntax}')
            if picture:
                kind = '<i2' if out.get('signed') else '<u2'
                out['picture'] = np.frombuffer(raw, kind, out['rows'] * out['columns'], at).reshape(out['rows'], out['columns'])
            break
        if size == 0xFFFFFFFF:
            continue
        value = raw[at:at + size]
        at += size
        if (group, item) == (2, 0x0010):
            syntax = value.decode('latin1').strip('\0 ')
        name = WANTED.get((group, item))
        if name and name not in out:
            if group == 0x28 and name != 'mm':
                out[name] = struct.unpack('<H', value[:2])[0]
            else:
                text = value.decode('latin1').strip('\0 ')
                out[name] = [float(v) for v in text.split('\\')] if name in ('corner', 'ways', 'mm') and text else text
    out['syntax'] = syntax
    return out
