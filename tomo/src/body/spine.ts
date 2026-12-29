import type { Family, Group, Step } from './families.ts';

/** The lower back of one man: six vertebrae, each with its arch and its projections. */
export const SPINE_GROUPS: readonly Group[] = [
  { id: 'processes', name: 'Projections' },
  { id: 'vertebrae', name: 'Bodies, arches, discs' },
  { id: 'canal', name: 'In the canal' },
];

export const SPINE_STEPS: readonly Step[] = [
  { name: 'Everything', text: 'Six vertebrae with all their projections, and the discs.' },
  { name: 'Projections off', text: 'The arches are left. One above the other they form a canal.' },
  { name: 'Arches off', text: 'The canal holds liquid. The spinal cord hangs in it.' },
  { name: 'Liquid off', text: 'Below the cord only its nerve roots go on.' },
  { name: 'Bones off', text: 'The end of the cord, and the roots that leave it.' },
];

/** From the top down. The scan cuts through T11, so it is left out. */
export const VERTEBRAE = ['T12', 'L1', 'L2', 'L3', 'L4', 'L5'] as const;

/** Between which vertebrae or at which one a part lies. */
export const levelOf = (id: string): string | null =>
  /^spine_[a-z]+_([TL]\d+)(_|$)/.exec(id)?.[1] ?? null;

/** Whether a part belongs to one vertebra. The discs lie between two. */
export const isOfVertebra = (id: string, which: string): boolean =>
  new RegExp(`^spine_(body|arch|spinous|transverse|upper|lower)_${which}(_|$)`).test(id);

const NAMES: Readonly<Record<string, string>> = {
  body: 'Body of',
  arch: 'Arch of',
  spinous: 'Rear projection of',
  transverse: 'Side projection of',
  upper: 'Upper joint projection of',
  lower: 'Lower joint projection of',
  disc: 'Disc below',
};
export function spineNameOf(id: string): string | null {
  const found = /^spine_([a-z]+)_([TL]\d+)(?:_(left|right))?$/.exec(id);
  if (!found) return null;
  const [, what, which, side] = found;
  return `${NAMES[what!]} ${which}${side ? `, ${side}` : ''}`;
}

export const SPINE_FAMILIES: readonly Family[] = [
  {
    id: 'spine-rear',
    name: 'Rear projections',
    group: 'processes',
    layer: 1,
    color: '#d9654a',
    line: 'The bumps you can feel along your back',
    text: [
      'Doctors call them spinous processes. Each [[vertebra]] has one, and it points straight back. Muscles and ligaments pull on it as on a lever, and so straighten the back.',
      'In the lower back they are broad and flat like a small axe. Higher up, in the chest, they are longer and slant down.',
    ],
    parts: /^spine_spinous_/,
    apart: [0, 0, -0.8],
  },
  {
    id: 'spine-side',
    name: 'Side projections',
    group: 'processes',
    layer: 1,
    color: '#4f9bc9',
    line: 'One to the left and one to the right, for the muscles',
    text: [
      'Doctors call them transverse processes. Deep muscles of the back hold on to them, and so does the muscle that lifts the thigh.',
      'Those of L5 are short and stout. Strong ligaments tie them to the hip bones.',
      'T12 has only small bumps there, because it still carries a rib. The outlines don’t show them well, so they are part of its arch here.',
    ],
    parts: /^spine_transverse_/,
    apart: [0.65, 0, -0.15],
  },
  {
    id: 'spine-upper',
    name: 'Upper joint projections',
    group: 'processes',
    layer: 1,
    color: '#7db35f',
    line: 'They reach up to the vertebra above',
    text: [
      'Doctors call them superior articular processes. Each forms a small joint with a lower projection of the [[vertebra]] above, called a [[facet-joint]].',
      'In the lower back these joints stand nearly upright and front to back. So you can bend forwards and backwards there, but hardly twist.',
    ],
    parts: /^spine_upper_/,
    apart: [0.3, 0.32, -0.42],
  },
  {
    id: 'spine-lower',
    name: 'Lower joint projections',
    group: 'processes',
    layer: 1,
    color: '#b07fcb',
    line: 'They reach down to the vertebra below',
    text: [
      'Doctors call them inferior articular processes. They slide between the upper projections of the [[vertebra]] below and keep it from slipping.',
      'They are small in this scan, and L5 shows only one of them. Where bone meets bone an MRI is dark on both sides, so their ends are hard to outline.',
    ],
    parts: /^spine_lower_/,
    apart: [0.3, -0.32, -0.5],
  },
  {
    id: 'spine-arch',
    name: 'Arches',
    group: 'vertebrae',
    layer: 2,
    color: '#c79a63',
    line: 'The bony ring that guards the cord',
    text: [
      'Two short pillars go back from the body, and two plates close the ring behind the canal. All seven projections grow out of this arch.',
      'Between the pillars of two neighbours a gap is left on each side. The nerves go out there.',
    ],
    parts: /^spine_arch_/,
    apart: [0, 0, -0.3],
  },
  {
    id: 'spine-bodies',
    name: 'Bodies',
    group: 'vertebrae',
    layer: 4,
    color: '#e6d9bd',
    line: 'The thick front parts, which carry the weight',
    text: [
      'They get larger from top to bottom, because each carries all that is above it. Inside they are spongy, and blood cells are made there.',
      'In this kind of MRI bone is grey, not white as on an X-ray picture. What one sees is the marrow in it.',
    ],
    parts: /^spine_body_/,
    apart: [0, 0, 0.3],
  },
  {
    id: 'spine-discs',
    name: 'Discs',
    group: 'vertebrae',
    layer: 4,
    color: '#5f93a8',
    line: 'The cushions between the bodies',
    text: [
      'Each has a tough ring outside and a soft, watery core. Together they let the spine bend.',
      'The core loses water during the day and draws it back at night. That is why people are a little taller in the morning.',
      'The makers of the collection graded all discs from 1, like new, to 5, worn out. All seven they outlined in this man got a 2.',
    ],
    parts: /^spine_disc_/,
    apart: [0, 0, 0.3],
  },
  {
    id: 'spine-liquid',
    name: 'Liquid in the canal',
    group: 'canal',
    layer: 3,
    glassAt: 2,
    color: '#6fb1e6',
    line: 'The same clear liquid that the brain lies in',
    text: [
      'It cushions the cord and the nerves. In this kind of MRI water is by far the brightest, so it shines on the slices.',
      'The shape shown is that of the whole sac that holds the liquid.',
    ],
    parts: /^spine_liquid$/,
    apart: [-1.7, 0, 0],
  },
  {
    id: 'spine-cord',
    name: 'End of the spinal cord',
    group: 'canal',
    layer: 9,
    color: '#f0cf62',
    line: 'The cord is shorter than the spine',
    text: [
      'It ends in a cone, in this man beside the lower half of L1. In a child the spine grows faster than the cord, so the end of the cord moves up.',
      'Where the cone turns into loose roots was chosen for this page, slice by slice, by eye.',
    ],
    parts: /^spine_cord$/,
  },
  {
    id: 'spine-roots',
    name: 'Nerve roots',
    group: 'canal',
    layer: 9,
    color: '#ef9440',
    line: 'The nerves for the legs, on their way down',
    text: [
      'They leave the cord high up and run down in the liquid until each reaches its own gap. Doctors call them the cauda equina, which is Latin for a horse’s tail.',
      'Each root is only about a millimetre thick, and here they lie against each other. So this shape is all that is darker than the liquid, not one root after the other. The place *Roots* shows them one by one, in another person.',
    ],
    parts: /^spine_roots$/,
  },
];
