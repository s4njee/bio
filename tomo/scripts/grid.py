"""The grid on which everything of the person with the measured fibres lies. See person.py."""
import numpy as np

MM = 0.8
# Its corner in mm of the scanner, and how many points it has.
LOW = np.array([-75.0, -88.0, -54.0])
SIZE = (189, 246, 177)
MIDDLE = LOW + np.array(SIZE) * MM / 2
