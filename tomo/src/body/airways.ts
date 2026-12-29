import type { Family, Group, Step } from './families.ts';

/** Two people's lungs side by side: one with clearer lungs, one with ill lungs. */
export const AIRWAY_GROUPS: readonly Group[] = [
  { id: 'air-large', name: 'The large tubes' },
  { id: 'air-lobes', name: 'Branches, by where they go' },
  { id: 'air-around', name: 'Around them' },
];

export const AIRWAY_STEPS: readonly Step[] = [
  {
    name: 'Everything',
    text: 'Both pairs of lungs are made of glass, so that one sees into them.',
  },
  {
    name: 'Lungs off',
    text: 'Vessels, airways and cloudy patches. Nearly all patches are in the ill lungs.',
  },
  { name: 'Vessels off', text: 'The patches lie around the airways, and cover some of them.' },
  {
    name: 'Patches off',
    text: 'Only the airways, each colour on its way to another part of the lung.',
  },
];

/** The two people, as the names of their parts end. */
export const PEOPLE = [
  { id: 'clear', name: 'Clearer lungs' },
  { id: 'ill', name: 'Ill lungs' },
] as const;

const both = (name: string) => new RegExp(`^air_${name}_(clear|ill)$`);
const large = { group: 'air-large', layer: 9 } as const;
const lobe = { group: 'air-lobes', layer: 9 } as const;

export const AIRWAY_FAMILIES: readonly Family[] = [
  {
    ...large,
    id: 'air-windpipe',
    name: 'Windpipe',
    color: '#f0e6d6',
    line: 'The one way in and out for all the air you breathe',
    text: [
      'About as wide as a thumb. Stiff arches of [[cartilage]] in its wall keep it open. They can’t be seen here, because this is the shape of the air inside, not of the wall.',
      'Both people are lined up at the place where it forks.',
    ],
    parts: both('windpipe'),
    apart: [0, 0.7, 0],
  },
  {
    ...large,
    id: 'air-main',
    name: 'Main branches',
    color: '#c9bfae',
    line: 'One for each lung',
    text: [
      'The right one is usually wider and steeper. So when somebody breathes in a peanut, it ends up in the right lung more often.',
      'The stretch on the right below the first branch, which leads to the middle and the lower lobe, is counted with it here.',
    ],
    parts: /^air_main_(right|left)_(clear|ill)$/,
    apart: [0.12, 0.35, 0],
  },
  {
    ...lobe,
    id: 'air-upper-right',
    name: 'Right, upper lobe',
    color: '#ff6a5e',
    line: 'The first to leave on the right',
    text: [
      'It turns up and outwards soon after the fork, and splits for the top, the back and the front of the lobe.',
    ],
    parts: both('upper_right'),
    apart: [0.5, 0.35, 0],
  },
  {
    ...lobe,
    id: 'air-middle-right',
    name: 'Right, middle lobe',
    color: '#ffd24d',
    line: 'It runs forward, to the smallest lobe',
    text: [
      'Only the right lung has a middle lobe. On the left the heart takes that room, and the upper lobe reaches down beside it.',
    ],
    parts: both('middle_right'),
    apart: [0.55, 0, 0.5],
  },
  {
    ...lobe,
    id: 'air-lower-right',
    name: 'Right, lower lobe',
    color: '#6fdc7f',
    line: 'Down and to the back',
    text: [
      'The lower lobes lie mostly at the back. That is why doctors listen to them from behind.',
    ],
    parts: both('lower_right'),
    apart: [0.35, -0.35, -0.2],
  },
  {
    ...lobe,
    id: 'air-upper-left',
    name: 'Left, upper lobe',
    color: '#58aeff',
    line: 'Up, and down beside the heart',
    text: [
      'Its lower branches run forward beside the heart. They feed the part that takes the place of a middle lobe.',
    ],
    parts: both('upper_left'),
    apart: [0.5, 0.35, 0],
  },
  {
    ...lobe,
    id: 'air-lower-left',
    name: 'Left, lower lobe',
    color: '#c08bff',
    line: 'Down behind the heart',
    text: [
      'The left main branch has to pass the heart first. So the lower lobe on this side begins further out.',
    ],
    parts: both('lower_left'),
    apart: [0.35, -0.35, -0.2],
  },
  {
    id: 'air-vessels',
    name: 'Vessels',
    group: 'air-around',
    layer: 2,
    color: '#c2455c',
    line: 'They bring blood to the air, and take it back',
    text: [
      'An [[artery]] runs beside nearly every airway and branches with it. The [[vein|veins]] go their own way between them. Here they all have one colour, because the scan doesn’t say which is which.',
      'A computer found them for this page as bright, thin tubes in the dark lung. The thick ones close to the heart are missing. In the ill lungs some of what it took for a vessel can be a streak of something else.',
    ],
    parts: /^air_vessels_(right|left)_(clear|ill)$/,
    apart: [0.9, 0, 0],
  },
  {
    id: 'air-cloud',
    name: 'Cloudy patches',
    group: 'air-around',
    layer: 3,
    color: '#d9c58c',
    line: 'Places in the lung with much less air than usual',
    text: [
      'The tiny bubbles of a lung hold air, which is black on a scan. Where something fills them, or where they have fallen shut, the lung turns grey or white. That can be water, pus, blood or a growth. The scan alone doesn’t tell, and neither do its makers.',
      'The same rule marked them in both people: at least 5 mm thick, and brighter than −560 [[hounsfield|HU]] over a few millimetres. In the clearer lungs that left one spot beside the heart, of about 1 ml.',
    ],
    parts: both('cloud'),
    apart: [0, 0, 0.9],
  },
  {
    id: 'air-lungs',
    name: 'Lungs',
    group: 'air-around',
    layer: 1,
    glassAt: 0,
    color: '#8fb6d8',
    line: 'A right and a left one in each person',
    text: [
      'What you see is where the air reached. In the ill lungs the back looks cut off, because liquid lies between the lung and the ribs there. The scan shows it as an even grey.',
      'How large a lung is on a scan also depends on how deeply somebody breathed in. So don’t read much into the difference in size.',
    ],
    parts: /^air_lung_(right|left)_(clear|ill)$/,
    apart: [1.3, 0, 0],
  },
];

const SIDED: Readonly<Record<string, string>> = {
  main: 'main branch',
  vessels: 'vessels',
  lung: 'lung',
};

/** What a single part is called: which, and whose. */
export function airwayNameOf(id: string): string | null {
  const [, what, who] = /^air_(.*)_(clear|ill)$/.exec(id) ?? [];
  if (!what) return null;
  const whose = PEOPLE.find((one) => one.id === who)!.name.toLowerCase();
  const [, kind, side] = /^(main|vessels|lung)_(right|left)$/.exec(what) ?? [];
  const name = kind
    ? `${side === 'right' ? 'Right' : 'Left'} ${SIDED[kind]}`
    : AIRWAY_FAMILIES.find(({ parts }) => parts.test(id))!.name;
  return `${name} (${whose})`;
}

/** What this page must not be taken for. Shown wherever the ill lungs are described. */
export const NOT_A_DIAGNOSIS =
  'This is not a diagnosis. The scans are real, but this page was made by AI: it chose which lungs to call clearer and which ill, named the branches, and marked the vessels and patches. No doctor has checked any of that.';
