import type { Family, Group, Step } from './families.ts';

/** The arteries of one man's brain, by the blood that runs in them. */
export const ARTERY_GROUPS: readonly Group[] = [
  { id: 'inlets', name: 'Where blood comes in' },
  { id: 'trees', name: 'The three great pairs' },
  { id: 'smaller', name: 'Smaller ones' },
  { id: 'glass', name: 'Around them' },
  { id: 'flow', name: 'The way of the blood' },
];

export const ARTERY_STEPS: readonly Step[] = [
  { name: 'Everything', text: 'The arteries, in a brain made of glass.' },
  { name: 'Brain off', text: 'Only the arteries. The brain they feed is gone.' },
  {
    name: 'Middle pair off',
    text: 'The front pair and the rear pair, in the gap between the halves.',
  },
];

const pair = (name: string) => new RegExp(`^arteries_${name}_(left|right)$`);

export const ARTERY_FAMILIES: readonly Family[] = [
  {
    id: 'art-carotid',
    name: 'Carotids',
    group: 'inlets',
    layer: 9,
    color: '#ff9d4d',
    line: 'The two large arteries at the front of the neck',
    text: [
      'You can feel them beat beside your windpipe. They carry most of the blood that the brain gets. Shown here is only their last bit, inside the skull.',
      'Just before they branch they bend like an S. Nobody knows for sure what the bend is good for. It may soften the beat of the heart.',
    ],
    parts: pair('carotid'),
    apart: [0.3, -1.4, 0.5],
  },
  {
    id: 'art-base',
    name: 'Basilar artery',
    group: 'inlets',
    layer: 9,
    color: '#45d6c4',
    line: 'One artery from the back of the neck',
    text: [
      'Two arteries climb up inside the bones of the neck and join to this one. It runs up along the front of the brain stem and splits into the rear pair.',
      'The two that join to it lie below the end of the scan.',
    ],
    parts: /^arteries_base$/,
    apart: [0, -1.4, -0.5],
  },
  {
    id: 'art-front',
    name: 'Front pair',
    group: 'trees',
    layer: 9,
    color: '#ffd45e',
    line: 'Between the two halves of the brain',
    text: [
      'They run forwards, bend around the bridge between the halves, and go back above it. They feed the inner sides, where the movement of the legs is steered.',
      'Left and right run so close together that they are one part here. A short link joins them near their start.',
    ],
    parts: /^arteries_front$/,
    apart: [0, 0.8, 1.5],
  },
  {
    id: 'art-middle',
    name: 'Middle pair',
    group: 'trees',
    layer: 2,
    color: '#ff5a4c',
    line: 'The largest pair, out to both sides',
    text: [
      'Each runs outwards into a deep groove, splits there, climbs over the hidden folds in it and spreads over the outer side of the brain.',
      'They feed the places that steer the face and the arm, and in most people speech at the left. When a clot blocks an artery of the brain, it is most often this one. A face that hangs, a weak arm and slurred speech are the signs to know.',
    ],
    parts: pair('middle'),
    apart: [1.7, 0.2, 0],
  },
  {
    id: 'art-rear',
    name: 'Rear pair',
    group: 'trees',
    layer: 9,
    color: '#a78bff',
    line: 'Around the brain stem to the back',
    text: [
      'They bend around the brain stem and run to the back of the brain, to where seeing is worked out. If one is blocked, a person can lose half of what they see, with both eyes in order.',
    ],
    parts: pair('rear'),
    apart: [0.5, 0, -1.5],
  },
  {
    id: 'art-small',
    name: 'Upper pair of the cerebellum',
    group: 'smaller',
    layer: 9,
    color: '#7fdc6a',
    line: 'To the top of the small brain at the back',
    text: [
      'They leave the basilar artery just below its end. Only their first three centimetres could be followed. The rest lies too low or is too thin for this scan.',
    ],
    parts: pair('small'),
    apart: [0.6, -0.9, -0.8],
  },
  {
    id: 'art-deep',
    name: 'Piercing arteries',
    group: 'smaller',
    layer: 2,
    color: '#ff9ddf',
    line: 'Very thin, straight up into the middle of the brain',
    text: [
      'They leave the large arteries at a right angle and feed the parts deep inside that help to steer movement. There are many more than one sees here. Most are too thin even for this scanner.',
      'High blood pressure often harms these first. Many strokes begin in them.',
    ],
    parts: pair('deep'),
    apart: [0.7, 1, 0.3],
  },
  {
    id: 'art-brain',
    name: 'Brain',
    group: 'glass',
    layer: 1,
    glassAt: 0,
    color: '#8fb8e8',
    line: 'His own, from another scan',
    text: [
      'It takes about a fifth of all the oxygen that a resting body uses, though it is only a fiftieth of the weight. It can hardly store any. That is why there are so many arteries.',
      'Its outline comes from a second scan of the same man. His face is not shown.',
    ],
    parts: /^arteries_brain$/,
    apart: [0, 0, 0],
  },
  {
    id: 'flow-front',
    name: 'Blood from the front',
    group: 'flow',
    layer: 9,
    isFibre: true,
    color: '#ff7a45',
    line: 'What comes in through the two carotids',
    text: [
      'It feeds the front and the sides of the brain. Each line leads from the neck side to the tip of one branch.',
    ],
    parts: /^flow_(carotid|middle|front|deep)/,
  },
  {
    id: 'flow-rear',
    name: 'Blood from the back',
    group: 'flow',
    layer: 9,
    isFibre: true,
    color: '#5aa8ff',
    line: 'What comes in through the basilar artery',
    text: [
      'It feeds the brain stem, the cerebellum and the back of the brain. Blue doesn’t mean used blood here. It only tells the two ways apart.',
    ],
    parts: /^flow_(base|rear|small)/,
  },
];

const NAMES: Readonly<Record<string, string>> = {
  carotid: 'Carotid',
  middle: 'Middle artery',
  front: 'Front pair',
  deep: 'Piercing arteries',
  base: 'Basilar artery',
  rear: 'Rear artery',
  small: 'Upper artery of the cerebellum',
};

/** What a single one is called. */
export function arteryNameOf(id: string): string | undefined {
  const [, kind, what, side] = /^(arteries|flow)_([a-z]+?)(?:_(left|right))?$/.exec(id) ?? [];
  const name = what && NAMES[what];
  if (!name) return undefined;
  return `${kind === 'flow' ? 'Blood in: ' : ''}${name}${side ? `, ${side}` : ''}`;
}
