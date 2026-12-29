import type { Family, Group, Step } from './families.ts';

/** What there is in the beating heart. Red is blood that has been to the lungs, blue is on its way there. */
export const HEART_GROUPS: readonly Group[] = [
  { id: 'wall', name: 'Muscle' },
  { id: 'pumps', name: 'Pumping rooms' },
  { id: 'entries', name: 'Collecting rooms' },
  { id: 'great', name: 'Great arteries' },
];

export const HEART_STEPS: readonly Step[] = [
  {
    name: 'Everything',
    text: 'The left muscle, and the blood in the four rooms and two arteries.',
  },
  { name: 'Muscle of glass', text: 'You see how the muscle squeezes the room inside it.' },
  { name: 'Muscle off', text: 'Only the blood is left, in the shape of the rooms.' },
  { name: 'Arteries off', text: 'The four rooms, two on each side.' },
  { name: 'Collecting rooms off', text: 'Only the two pumps are left.' },
];

export const HEART_FAMILIES: readonly Family[] = [
  {
    id: 'heart-wall',
    name: 'Left muscle',
    group: 'wall',
    layer: 2,
    glassAt: 1,
    color: '#8c2d27',
    line: 'The thick wall around the left pumping room',
    text: [
      'It pushes blood through the whole body, so it is much thicker than the wall on the right, which only has to reach the lungs.',
      'It squeezes from all sides at once, and also pulls the base of the heart towards its tip. As the room gets smaller the wall gets thicker, because muscle can change its shape but hardly how much room it takes up.',
      'The slices are too coarse to show all of the wall. Where it had gaps it was closed, at least 5 mm thick. The thin walls of the other rooms can’t be made out at all, so they are missing.',
    ],
    parts: /^beat_muscle$/,
    apart: [1.9, 0.1, 0.9],
  },
  {
    id: 'heart-left-pump',
    name: 'Left pumping room',
    group: 'pumps',
    layer: 9,
    color: '#cf2c28',
    line: 'It sends blood through the whole body',
    text: [
      'Doctors call it the left [[ventricle]]. It fills from the collecting room behind it and empties into the [[aorta]], about 100,000 times a day.',
      'It never empties fully. In healthy adults a little more than half of the blood leaves with each beat. In this scan it is about half. The outlines are too rough to conclude anything about this person from that.',
    ],
    parts: /^beat_lv$/,
    apart: [0.75, -0.75, 0.1],
  },
  {
    id: 'heart-right-pump',
    name: 'Right pumping room',
    group: 'pumps',
    layer: 9,
    color: '#2c5fb8',
    line: 'It sends blood to the lungs',
    text: [
      'The right [[ventricle]] lies in front and wraps around the left one. It works with far less pressure, because the way through the lungs is short and wide.',
      'It pumps as much as the left one with each beat, or blood would pile up on one side. Here it seems to pump less. That is an error of these outlines: the slices don’t show well where this room ends at the top.',
    ],
    parts: /^beat_rv$/,
    apart: [-1.5, -0.55, 0.9],
  },
  {
    id: 'heart-left-entry',
    name: 'Left collecting room',
    group: 'entries',
    layer: 4,
    color: '#df6a44',
    line: 'It gathers blood that comes from the lungs',
    text: [
      'The left [[atrium]] lies at the very back of the heart. It swells while the pump below it squeezes, and then lets its blood down.',
      'Watch the curve: it fills when the pumping room empties. At the end it squeezes too, and pushes in the last part. In most people that is a fifth to a third of the filling.',
    ],
    parts: /^beat_la$/,
    apart: [1, 0.5, -1.7],
  },
  {
    id: 'heart-right-entry',
    name: 'Right collecting room',
    group: 'entries',
    layer: 4,
    color: '#5a90d8',
    line: 'It gathers blood that comes back from the body',
    text: [
      'Two large [[vein|veins]] end in the right [[atrium]], one from above and one from below. The blood here has given its oxygen to the body.',
      'Only the middle of this room could be told apart from what lies around it. In life it is larger than shown.',
    ],
    parts: /^beat_ra$/,
    apart: [-1.9, 0.35, -0.9],
  },
  {
    id: 'heart-aorta',
    name: 'Start of the aorta',
    group: 'great',
    layer: 3,
    color: '#d23f38',
    line: 'The main artery, with fresh blood for the whole body',
    text: [
      'All blood from the left pump leaves through here. Its very first branches turn back and feed the muscle of the heart itself. They are too thin for this scan.',
      'It goes on upwards in life. Here it was cut off.',
    ],
    parts: /^beat_aorta$/,
    apart: [-0.45, 1.7, 0.1],
  },
  {
    id: 'heart-lung-artery',
    name: 'Artery to the lungs',
    group: 'great',
    layer: 3,
    color: '#4348aa',
    line: 'It carries used blood to the lungs',
    text: [
      'It is an [[artery]], because it leads away from the heart. But unlike all others it carries blood that is low in oxygen. So it is drawn in blue.',
      'It crosses in front of the aorta and then splits, one branch for each lung. Here it was cut off before that.',
    ],
    parts: /^beat_pulmonary$/,
    apart: [0.9, 1.5, 1.1],
  },
];
