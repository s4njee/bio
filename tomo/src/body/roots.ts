import type { Family, Group, Step } from './families.ts';

/** The end of one volunteer's spinal cord, and the nerve roots that leave it. */
export const ROOT_GROUPS: readonly Group[] = [
  { id: 'named', name: 'Roots with a name' },
  { id: 'inside', name: 'In the sac' },
  { id: 'around', name: 'Around them' },
];

export const ROOT_STEPS: readonly Step[] = [
  { name: 'Everything', text: 'The sac is made of glass, so that one sees what hangs in it.' },
  { name: 'Sac off', text: 'The cord, all its threads, and seven pairs with a name.' },
  { name: 'Other threads off', text: 'The roots that were followed by hand.' },
  { name: 'Cord off', text: 'Seven roots on each side, each on its way to its own exit.' },
];

const named = { group: 'named', layer: 9 } as const;
const both = (name: string) => new RegExp(`^roots_${name}_(left|right)$`);

export const ROOT_FAMILIES: readonly Family[] = [
  {
    ...named,
    id: 'root-l1',
    name: 'L1',
    color: '#ff6a5e',
    line: 'The groin',
    text: [
      'It feels the skin around the groin and helps the muscles of the lower belly.',
      'It leaves the spine first, so nearly all of its way was followed on the scan.',
    ],
    parts: both('L1'),
    apart: [1.5, 0.25, 0],
  },
  {
    ...named,
    id: 'root-l2',
    name: 'L2',
    color: '#ff9f45',
    line: 'The front of the thigh',
    text: ['It feels the upper front of the thigh, and helps to lift the leg at the hip.'],
    parts: both('L2'),
    apart: [1.25, 0.15, 0],
  },
  {
    ...named,
    id: 'root-l3',
    name: 'L3',
    color: '#ffd94d',
    line: 'The knee',
    text: [
      'It feels the front of the thigh down to the knee. Together with L4 it straightens the knee, as when you stand up or kick a ball.',
    ],
    parts: both('L3'),
    apart: [1, 0.05, 0],
  },
  {
    ...named,
    id: 'root-l4',
    name: 'L4',
    color: '#7fdc6a',
    line: 'The inner side of the lower leg',
    text: [
      'When a doctor taps below your kneecap and the leg kicks, the message runs mostly through this [[root]] and L3, and back again. The brain isn’t asked.',
    ],
    parts: both('L4'),
    apart: [0.8, -0.05, 0],
  },
  {
    ...named,
    id: 'root-l5',
    name: 'L5',
    color: '#45cfe8',
    line: 'The top of the foot and the big toe',
    text: [
      'It feels the outer side of the lower leg and the top of the foot, and lifts the big toe.',
      'It is one of the two roots that a slipped disc presses on most often. Then the pain runs down the leg. People call that sciatica.',
    ],
    parts: both('L5'),
    apart: [0.6, -0.15, 0],
  },
  {
    ...named,
    id: 'root-s1',
    name: 'S1',
    color: '#7d8dff',
    line: 'The sole and the outer edge of the foot',
    text: [
      'It lets you stand on your toes. When a doctor taps the tendon above your heel, this [[root]] carries the message.',
      'With L5 it is the other one that a slipped disc often presses on.',
    ],
    parts: both('S1'),
    apart: [0.4, -0.25, 0],
  },
  {
    ...named,
    id: 'root-s2',
    name: 'S2',
    color: '#e07bff',
    line: 'The back of the thigh, and the bladder',
    text: [
      'It feels the back of the thigh. With the roots below it, it also controls the bladder and the bowel.',
      'That is why sudden trouble with passing water, together with back pain and numb skin between the legs, is an emergency.',
    ],
    parts: both('S2'),
    apart: [0.2, -0.35, 0],
  },
  {
    id: 'roots-cord',
    name: 'End of the cord',
    group: 'inside',
    layer: 3,
    color: '#f2dfa6',
    line: 'The spinal cord narrows to a cone and stops',
    text: [
      'It is about as thick as a little finger just above the cone. The part that serves the legs is packed into its last few centimetres, so that is where all these roots begin.',
      'Its outline was drawn by hand on 54 slices.',
    ],
    parts: /^roots_cord$/,
    apart: [0, 0.9, 0],
  },
  {
    id: 'roots-threads',
    name: 'All other threads',
    group: 'inside',
    layer: 2,
    color: '#e58a4e',
    line: 'Everything that is dark in the liquid of the fine slices',
    text: [
      'Each [[root]] begins as several fine threads. On a slice they are dark dots, about a millimetre wide. A computer joined the dots from one slice to the next, 1.8 mm further down.',
      'Where threads touch each other they melt into one here. Those with a name are among them, too.',
      'They end at the edge of the fine slices. In life they go on.',
    ],
    parts: /^roots_threads$/,
    apart: [0, 0, 0],
  },
  {
    id: 'roots-sac',
    name: 'Sac',
    group: 'around',
    layer: 1,
    glassAt: 0,
    color: '#6fb1e6',
    line: 'A tough skin that holds the liquid',
    text: [
      'Doctors call it the dura. It begins at the skull and ends here, in the sacrum. The liquid in it is the same as around the brain.',
      'The upper part was outlined by hand. The lower part was added for this page by its brightness on coarser slices, so its sides are rough.',
    ],
    parts: /^roots_sac$/,
    apart: [0, 0, 1.6],
  },
];
