import type { Family, Group, Step } from './families.ts';

/** One living person: their brain, and the nerve fibres that were measured in it. */
export const PERSON_GROUPS: readonly Group[] = [
  { id: 'fibres', name: 'Nerve fibres' },
  { id: 'outer', name: 'Outer layer' },
  { id: 'wiring', name: 'Wiring' },
  { id: 'below', name: 'Below and behind' },
  { id: 'rooms', name: 'Rooms' },
];

export const PERSON_STEPS: readonly Step[] = [
  { name: 'Everything', text: 'The folded outer layer, the cerebellum and the stem.' },
  { name: 'Outer layer off', text: 'The white matter, which is made of nerve fibres.' },
  { name: 'White matter off', text: 'The rooms filled with liquid lay in the middle of it.' },
  { name: 'Cerebellum off', text: 'Only the stem and the rooms are left.' },
];

const fibre = { group: 'fibres', layer: 9, isFibre: true } as const;
const both = (name: string) => new RegExp(`^measured_${name}(_left|_right)?$`);

export const PERSON_FAMILIES: readonly Family[] = [
  {
    ...fibre,
    id: 'own-bridge',
    name: 'Bridge fibres',
    color: '#4d9dff',
    line: 'Join the left half with the right one',
    text: [
      'In the middle they lie side by side and nearly all run straight across. So the scanner sees them better than any others. Further out they fan out and meet other bundles, and there it gets hard.',
      'Two in three thread ends found here lie within three centimetres of the middle. The bridge also reaches the sides of the brain, but those fibres have to pass through two other bundles, and many get lost there.',
    ],
    parts: both('bridge'),
  },
  {
    ...fibre,
    id: 'own-motor',
    name: 'Movement path',
    color: '#ff6b3d',
    line: 'From the top of the brain down into the stem',
    text: [
      'Commands to the muscles go down here. The rule for this bundle was simple: a thread had to join the stem with the top of the brain. So it also holds some fibres with other jobs, which take the same way.',
      'The fibres for the face and many of those for the hand are missing. They come in from the side, across two other bundles.',
    ],
    parts: both('motor'),
  },
  {
    ...fibre,
    id: 'own-over',
    name: 'Long way at the side',
    color: '#3fe08f',
    line: 'From back to front, above the insula',
    text: [
      'It joins the rear of the brain with the frontal lobe. On the left it has much to do with speech in most people, on the right more with where things are.',
      'Several bundles run here side by side. The rule used for this page doesn’t tell them apart.',
    ],
    parts: both('over'),
  },
  {
    ...fibre,
    id: 'own-under',
    name: 'Long way below',
    color: '#ff7fc4',
    line: 'From the very back to the front, below the insula',
    text: [
      'These are among the longest threads within one half. They squeeze through a narrow spot below the insula, where the hook passes too.',
    ],
    parts: both('under'),
  },
  {
    ...fibre,
    id: 'own-hook',
    name: 'Hook of the temporal lobe',
    color: '#ff5c7c',
    line: 'Joins the tip of the temporal lobe with the lower frontal lobe',
    text: ['It makes a sharp turn, so it is a good test of whether a computer can follow a bend.'],
    parts: both('hook'),
  },
  {
    ...fibre,
    id: 'own-sight',
    name: 'Path for seeing',
    color: '#3fe3ff',
    line: 'From beside the thalamus to the very back',
    text: [
      'What the eyes see gets its last stretch here. In life some of these fibres first swing forward into the temporal lobe. That bend is so sharp that computed threads often miss it.',
      'These threads were sorted by where they begin and end. Some of their neighbours have slipped in, so the bundle looks wider than it is.',
    ],
    parts: both('sight'),
  },
  {
    ...fibre,
    id: 'own-lower',
    name: 'Path along the temporal lobe',
    color: '#b8ee45',
    line: 'From the back into the temporal lobe',
    text: [
      'It helps to turn a shape into something you know. The computer found few of these threads at first, so it was made to look for them more closely.',
      'It runs right beside the path for seeing, and the two are hard to tell apart here.',
    ],
    parts: both('lower'),
  },
  {
    ...fibre,
    id: 'own-belt',
    name: 'Belt around the bridge',
    color: '#c07bff',
    line: 'Runs on top of the bridge from front to back',
    text: [
      'It lies right on the bridge, but at a right angle to it. In the colours for direction it is green on red.',
    ],
    parts: both('belt'),
  },
  {
    ...fibre,
    id: 'own-fornix',
    name: 'Arch',
    color: '#ffd23f',
    line: 'Part of the way from the hippocampus up and over to the front',
    text: [
      'Doctors call it the fornix. There is one on each side, and in the middle they run close together. It is only a few millimetres thick and lies in liquid, so a spot of this scan often holds more liquid than fibres.',
      'Of about 800,000 computed paths, 1,365 follow it, and most of them stray before they reach both ends. So only the stretch along the liquid is drawn. The ends are missing.',
    ],
    parts: both('fornix'),
  },
  {
    ...fibre,
    id: 'own-small',
    name: 'Small bridge below',
    color: '#f3ecff',
    line: 'Joins the two temporal lobes',
    text: [
      'It crosses in front of the thalamus and is only a few millimetres thick. The place where it crosses the middle is the surest. The loose threads around it are probably other fibres that the computer strayed into.',
    ],
    parts: both('small'),
  },
  {
    ...fibre,
    id: 'own-rest',
    name: 'All other paths',
    color: '#8f8a92',
    line: 'Threads from all over the brain, picked by lot',
    text: [
      'The computer set out from every spot of white matter and followed the directions both ways. That gave 197,450 threads. These are 3,600 of them, drawn by lot, whether or not they belong to a bundle with a name.',
      'So this is about what the computer found before anybody sorted it.',
    ],
    parts: both('rest'),
  },
  {
    id: 'own-outer',
    name: 'Folded layer',
    group: 'outer',
    layer: 1,
    color: '#c98f86',
    line: 'The grey matter, where most of the thinking happens',
    text: [
      'It is two to four millimetres thick. The nerve fibres begin and end in it.',
      'Its folds are this person’s own. Compare them with the donated brain on this page: the large grooves are the same, the small ones aren’t.',
    ],
    parts: /^person_outer_(left|right)$/,
    apart: [2.5, 0.2, 0],
  },
  {
    id: 'own-white',
    name: 'White matter',
    group: 'wiring',
    layer: 2,
    color: '#e6d6bd',
    line: 'The wiring between all parts of the brain',
    text: [
      'It is made of nerve fibres in a fatty coat. A spot of this scan is 1.5 millimetres wide, and hundreds of thousands of fibres run through it.',
      'The deep grey parts, such as the thalamus, are included here. In this scan they look nearly the same.',
    ],
    parts: /^person_white_(left|right)$/,
    apart: [0.75, 0.9, 0.2],
  },
  {
    id: 'own-cerebellum',
    name: 'Little brain',
    group: 'below',
    layer: 3,
    color: '#c78d6c',
    line: 'The cerebellum, which makes movements smooth',
    text: ['Its folds are much finer than those above. This scan is too coarse to show them all.'],
    parts: /^person_cerebellum$/,
    apart: [0, -1.3, -1.9],
  },
  {
    id: 'own-stem',
    name: 'Stem',
    group: 'below',
    layer: 9,
    color: '#d8bd98',
    line: 'Joins the brain with the spinal cord',
    text: [
      'All commands to the body and nearly all reports from it pass through here, in a stalk about as thick as a thumb.',
      'The bulge in front is the pons, where fibres cross over to the cerebellum. In the colours for direction it shows as red.',
    ],
    parts: /^person_stem$/,
    apart: [0, -2, 0.4],
  },
  {
    id: 'own-rooms',
    name: 'Rooms with liquid',
    group: 'rooms',
    layer: 9,
    color: '#5fa8d6',
    line: 'The ventricles, deep in the middle',
    text: [
      'The brain makes a clear liquid in here and lies in it. Water in these rooms can move in all directions alike. So in the pictures of directions they are dark.',
    ],
    parts: /^person_rooms$/,
    apart: [0, 0.4, 0.2],
  },
];
