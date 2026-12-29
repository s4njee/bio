import { ARTERY_FAMILIES, arteryNameOf } from './arteries.ts';
import { AIRWAY_FAMILIES, airwayNameOf } from './airways.ts';
import { BRAIN_FAMILIES, BRAIN_PARTS } from './brain.ts';
import { HEART_FAMILIES } from './heart.ts';
import { PERSON_FAMILIES } from './person.ts';
import { ROOT_FAMILIES } from './roots.ts';
import { SPINE_FAMILIES, spineNameOf } from './spine.ts';

/** What there is in her, in families: all ribs are one, and so is each stretch of the spine. */

export type Layer = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;

export interface Group {
  readonly id: string;
  readonly name: string;
}

export const GROUPS: readonly Group[] = [
  { id: 'muscles', name: 'Muscles' },
  { id: 'bones', name: 'Bones' },
  { id: 'chest', name: 'Heart and lungs' },
  { id: 'belly', name: 'Belly and glands' },
  { id: 'vessels', name: 'Blood vessels' },
  { id: 'nerves', name: 'Brain and cord' },
];

export interface Family {
  readonly id: string;
  readonly name: string;
  readonly group: string;
  /** With which step of peeling it goes. The last ones stay. */
  readonly layer: Layer;
  readonly color: string;
  /** What it is for, in a line. */
  readonly line: string;
  readonly text: readonly string[];
  /** Which parts of the scan belong to it. */
  readonly parts: RegExp;
  /** A bundle of nerve fibres. These are shown and hidden apart from the peeling. */
  readonly isFibre?: true;
  /** From this step on it is seen through, until it goes. */
  readonly glassAt?: number;
  /** Where it goes when all is pulled apart: left, up and to the front. Else straight outwards. */
  readonly apart?: readonly [number, number, number];
}

/** What is gone at a step of peeling, and what one sees then. */
export interface Step {
  readonly name: string;
  readonly text: string;
}

export const STEPS: readonly Step[] = [
  { name: 'Everything', text: 'All parts that were found in the scan.' },
  { name: 'Muscles off', text: 'The rib cage, with the bowel below it and the bones of the arms.' },
  { name: 'Ribs and arms off', text: 'The lungs fill nearly all of the chest.' },
  { name: 'Lungs off', text: 'The heart sits between them, a little to her left.' },
  { name: 'Bowel and stomach off', text: 'The liver lies under her right ribs.' },
  { name: 'Liver and spleen off', text: 'The kidneys lie at the back, beside the spine.' },
  { name: 'Heart and vessels off', text: 'What is left of the organs hangs along the spine.' },
  {
    name: 'Kidneys and glands off',
    text: 'The skull, the spine and the hips hold up all the rest.',
  },
  { name: 'Bones off', text: 'The brain and its long cord, which ran inside the bones.' },
];

const BONE = '#e6d9bd';

export const FAMILIES: readonly Family[] = [
  // ── Muscles ──────────────────────────────────────────────────────────────
  {
    id: 'muscles',
    name: 'Other muscles',
    group: 'muscles',
    layer: 1,
    color: '#a8423c',
    line: 'Those of the shoulders, chest, arms, neck and the wall of the belly',
    text: [
      'The people who outlined this scan named only some of the muscles. These are the others, found here by how bright they are, so they come as one piece.',
      'With her arms raised, the big muscles between chest and arms are stretched. That is why they reach up so far.',
    ],
    parts: /^muscles$/,
    apart: [0, 0, -3.6],
  },
  {
    id: 'back',
    name: 'Deep back muscles',
    group: 'muscles',
    layer: 1,
    color: '#b94f45',
    line: 'Two long ropes beside the spine that hold you upright',
    text: [
      'They run from the hips to the head, in many short and long strands. They straighten the back and keep it from falling forwards, so they work whenever you sit or stand.',
    ],
    parts: /^autochthon_/,
    apart: [0.35, 0, -2.2],
  },
  {
    id: 'gluteus',
    name: 'Buttock muscles',
    group: 'muscles',
    layer: 1,
    color: '#b3463f',
    line: 'Three on each side, one over the other',
    text: [
      'The large outer one straightens the hip, as when you climb stairs or stand up. The two below it keep the hips level each time you stand on one leg, so with every step.',
    ],
    parts: /^gluteus_/,
    apart: [1.1, -0.8, -1.5],
  },
  {
    id: 'iliopsoas',
    name: 'Hip flexors',
    group: 'muscles',
    layer: 1,
    color: '#c0584c',
    line: 'They lift the thigh',
    text: [
      'They come from the lower spine and the inside of the hip bones, and run down to the thighs. They swing the leg forwards when you walk.',
    ],
    parts: /^iliopsoas_/,
    apart: [1.2, -0.7, 0.7],
  },
  // ── Bones ────────────────────────────────────────────────────────────────
  {
    id: 'skull',
    name: 'Skull',
    group: 'bones',
    layer: 8,
    color: BONE,
    line: 'A case for the brain, with the lower jaw',
    text: [
      'The upper part is made of flat bones that have grown together along seams. The lower jaw is a bone of its own, but it was outlined together with the rest.',
    ],
    parts: /^skull$/,
    apart: [0, 1.5, 0],
  },
  {
    id: 'neck',
    name: 'Spine of the neck',
    group: 'bones',
    layer: 8,
    color: '#eadcc0',
    line: 'Seven bones, C1 to C7',
    text: [
      'The top two are special. The head nods on the first, and turns together with it around a peg of the second.',
      'Nearly all mammals have seven bones in the neck, even giraffes.',
    ],
    parts: /^vertebrae_C\d$/,
    apart: [0, 0.75, -0.25],
  },
  {
    id: 'chestspine',
    name: 'Spine of the chest',
    group: 'bones',
    layer: 8,
    color: '#e2d2ae',
    line: 'Twelve bones, T1 to T12, one for each pair of ribs',
    text: [
      'Each carries a pair of ribs. That makes this stretch of the spine stiffer than the neck and the lower back, and protects the heart and lungs.',
    ],
    parts: /^vertebrae_T\d+$/,
    apart: [0, 0, -0.6],
  },
  {
    id: 'lowerspine',
    name: 'Spine of the lower back',
    group: 'bones',
    layer: 8,
    color: '#dac79e',
    line: 'Five bones, L1 to L5, the thickest of all',
    text: [
      'They carry the weight of everything above. Discs of tough, springy tissue lie between them. On the scan the discs are the darker gaps between the bright bones.',
    ],
    parts: /^vertebrae_L\d$/,
    apart: [0, -0.35, -0.6],
  },
  {
    id: 'sacrum',
    name: 'Sacrum',
    group: 'bones',
    layer: 8,
    color: '#d3bd90',
    line: 'Five bones of the spine that have grown into one',
    text: [
      'It sits between the hip bones like a wedge and passes the weight of the upper body on to them. The people who outlined the scan gave its topmost bone, S1, a number of its own.',
    ],
    parts: /^(sacrum|vertebrae_S1)$/,
    apart: [0, -0.9, -0.8],
  },
  {
    id: 'hips',
    name: 'Hip bones',
    group: 'bones',
    layer: 8,
    color: '#dccba6',
    line: 'With the sockets of the hip joints',
    text: [
      'With the sacrum they make a ring, the pelvis. It carries the belly from below, and the legs hang from it. The scan ends here, so their lowest part is missing.',
    ],
    parts: /^hip_/,
    apart: [1, -0.9, 0],
  },
  {
    id: 'femur',
    name: 'Tops of the thigh bones',
    group: 'bones',
    layer: 8,
    color: '#e8dcc2',
    line: 'The balls of the hip joints',
    text: [
      'A thigh bone is the longest bone of the body. Of hers only the top is in the scan, with the ball that turns in the socket of the hip.',
    ],
    parts: /^femur_/,
    apart: [1.7, -1.2, 0],
  },
  {
    id: 'ribs',
    name: 'Ribs',
    group: 'bones',
    layer: 2,
    color: '#eadfc8',
    line: 'Twelve pairs. They protect, and they help you breathe',
    text: [
      'When you breathe in, muscles lift the ribs and the chest gets wider. Air then flows in by itself.',
      'The upper seven pairs reach the breastbone by cartilage of their own. The next three share theirs, and the last two pairs end free.',
    ],
    parts: /^rib_/,
    apart: [3, 0, 0],
  },
  {
    id: 'cartilage',
    name: 'Rib cartilage',
    group: 'bones',
    layer: 2,
    color: '#a9c3c4',
    line: 'Bendy ends that join the ribs to the breastbone',
    text: [
      'Cartilage is softer than bone, so the rib cage can move with each breath. With age, lime often settles in it. On a scan it then shows bright spots.',
    ],
    parts: /^costal_cartilages$/,
    apart: [0, 0, 2.1],
  },
  {
    id: 'sternum',
    name: 'Breastbone',
    group: 'bones',
    layer: 2,
    color: '#e0d0aa',
    line: 'The flat bone in front of the heart',
    text: [
      'It closes the rib cage in front. People who are given heart massage are pressed right here, so that the heart is squeezed between this bone and the spine.',
    ],
    parts: /^sternum$/,
    apart: [0, 0, 2.6],
  },
  {
    id: 'collar',
    name: 'Collarbones',
    group: 'bones',
    layer: 2,
    color: '#e6d6b2',
    line: 'Struts that hold the shoulders out to the sides',
    text: [
      'They are the only bones that join the arms to the rest of the skeleton. Everything else about the shoulder is held by muscles.',
    ],
    parts: /^clavicula_/,
    apart: [0.7, 0.8, 1.3],
  },
  {
    id: 'shoulder',
    name: 'Shoulder blades',
    group: 'bones',
    layer: 2,
    color: '#dfcea6',
    line: 'Flat bones that glide over the ribs',
    text: [
      'When an arm goes up, its shoulder blade turns with it. Without that nobody could reach straight up. Here you see them in that position.',
    ],
    parts: /^scapula_/,
    apart: [1.5, 0.3, -1.1],
  },
  {
    id: 'arms',
    name: 'Bones of the arms',
    group: 'bones',
    layer: 2,
    color: '#ebe0c8',
    line: 'Raised above the head, as people lie in a CT',
    text: [
      'She holds her arms up so that they don’t lie beside the chest. Bone swallows many X-rays, and arms beside the body would leave dark streaks across the picture.',
      'The scan ends just above the elbows. The pieces of the forearms weren’t outlined there and were found by their brightness.',
    ],
    parts: /^(humerus_|forearms$)/,
    apart: [1.6, 0.9, 0],
  },
  // ── Heart and lungs ──────────────────────────────────────────────────────
  {
    id: 'lungs',
    name: 'Lungs',
    group: 'chest',
    layer: 3,
    color: '#d99a9c',
    line: 'Five lobes: three on her right, two on her left',
    text: [
      'The left lung is the smaller one, because the heart takes some of its room.',
      'Lungs are mostly air, so X-rays go through them almost unhindered. That is why they are nearly black on the scan, and why everything solid in them shows so well.',
    ],
    parts: /^lung_(upper|middle|lower)_/,
    apart: [1.7, 0.2, 0.2],
  },
  {
    id: 'lungvessels',
    name: 'Vessels in the lungs',
    group: 'chest',
    layer: 3,
    color: '#5f86c9',
    line: 'They bring blood to the air, and take it back',
    text: [
      'All of your blood passes through the lungs about once a minute when you rest. It gives off carbon dioxide there and takes up oxygen.',
      'These were found by their brightness against the dark air. The finest ones are thinner than a point of the scan and can’t be seen.',
    ],
    parts: /^lung_vessels$/,
    apart: [3.3, -2.1, 0.5],
  },
  {
    id: 'trachea',
    name: 'Windpipe',
    group: 'chest',
    layer: 3,
    color: '#9fc7d6',
    line: 'The way of the air, down to where it forks',
    text: [
      'Rings of cartilage keep it open. Each ring is open at the back, where the gullet lies, so that a large bite can get past.',
    ],
    parts: /^trachea$/,
    apart: [0, 1.1, 1.2],
  },
  {
    id: 'heart',
    name: 'Heart',
    group: 'chest',
    layer: 6,
    color: '#bf3f45',
    line: 'Two pumps side by side',
    text: [
      'The right half pumps blood through the lungs, the left half through all the rest of the body. It beats more than 100,000 times a day.',
      'It moves while it is being scanned, so its edges are a little blurred. The chambers can’t be told apart, because blood and heart muscle are about equally bright. For that, people get a dye into a vein.',
    ],
    parts: /^(heart|atrial_appendage_left)$/,
    apart: [0.25, 0.1, 2.1],
  },
  // ── Belly and glands ─────────────────────────────────────────────────────
  {
    id: 'liver',
    name: 'Liver',
    group: 'belly',
    layer: 5,
    color: '#8c4a35',
    line: 'The chemist of the body, and its largest organ inside',
    text: [
      'It takes in what the bowel has absorbed, stores sugar, makes proteins for the blood and breaks down poisons such as alcohol. It also makes bile, which helps to digest fat.',
      'If a part of it is removed, the rest grows back to nearly the old size.',
    ],
    parts: /^liver$/,
    apart: [-1.5, -0.1, 1.2],
  },
  {
    id: 'stomach',
    name: 'Stomach',
    group: 'belly',
    layer: 4,
    color: '#d08a6d',
    line: 'Holds a meal and churns it in acid',
    text: [
      'When empty it is small and folded, and it stretches with a meal. Here it holds little.',
      'Its acid would digest the stomach itself, if a layer of slime didn’t protect it.',
    ],
    parts: /^stomach$/,
    apart: [0.9, 0.2, 2.3],
  },
  {
    id: 'duodenum',
    name: 'Duodenum',
    group: 'belly',
    layer: 5,
    color: '#d8a05e',
    line: 'The first bend of the bowel after the stomach',
    text: [
      'Bile from the liver and juice from the pancreas flow in here. Its name means twelve: it is about as long as twelve fingers are wide.',
    ],
    parts: /^duodenum$/,
    apart: [-0.7, -0.4, 2.1],
  },
  {
    id: 'smallbowel',
    name: 'Small bowel',
    group: 'belly',
    layer: 4,
    color: '#dfa287',
    line: 'Where nearly all food is taken up',
    text: [
      'It is about three metres long, folded into loops that keep moving. Its inner side is covered with tiny fingers, which make the surface many times larger.',
      'The loops touch each other, so they are hard to tell apart on a scan. This is one of the parts where the outlines are the least sure.',
    ],
    parts: /^small_bowel$/,
    apart: [0, -0.7, 2.5],
  },
  {
    id: 'colon',
    name: 'Large bowel',
    group: 'belly',
    layer: 4,
    color: '#b8785f',
    line: 'Takes back water, and houses trillions of bacteria',
    text: [
      'It frames the small bowel: up on her right, across, and down on her left. The bacteria in it live on what we can’t digest, and make some vitamins.',
      'Look at it on a slice. The black bubbles are gas.',
    ],
    parts: /^colon$/,
    apart: [0, -0.5, 3.6],
  },
  {
    id: 'spleen',
    name: 'Spleen',
    group: 'belly',
    layer: 5,
    color: '#7d3a55',
    line: 'Sorts out old blood cells',
    text: [
      'It filters the blood, takes out worn red cells and looks for germs. One can live without it, but then gets certain infections more easily.',
    ],
    parts: /^spleen$/,
    apart: [1.9, -0.1, -0.1],
  },
  {
    id: 'pancreas',
    name: 'Pancreas',
    group: 'belly',
    layer: 5,
    color: '#e0b45f',
    line: 'Makes juice for digestion, and insulin',
    text: [
      'Most of it makes a juice that flows into the bowel and takes food apart. Small islands in it make insulin, which lets sugar from the blood into the cells.',
      'It lies deep behind the stomach. That is why it is hard to examine from outside.',
    ],
    parts: /^pancreas$/,
    apart: [0.4, -0.2, 1.6],
  },
  {
    id: 'kidneys',
    name: 'Kidneys',
    group: 'belly',
    layer: 7,
    color: '#a4524a',
    line: 'They clean the blood and make urine',
    text: [
      'They filter about 150 litres of fluid out of a woman’s blood each day, and 180 out of a man’s. They take back nearly all of it. One or two litres are left as urine.',
    ],
    parts: /^kidney_(left|right)$/,
    apart: [1.2, -0.2, -0.3],
  },
  {
    id: 'adrenals',
    name: 'Adrenal glands',
    group: 'belly',
    layer: 7,
    color: '#ecc05c',
    line: 'Small glands on top of the kidneys. They make adrenaline',
    text: [
      'They also make cortisol, which the body needs in stress, and a substance that tells the kidneys how much salt to keep.',
    ],
    parts: /^adrenal_gland_/,
    apart: [0.9, 0.35, 0.3],
  },
  {
    id: 'bladder',
    name: 'Bladder',
    group: 'belly',
    layer: 7,
    color: '#d6c077',
    line: 'Collects urine',
    text: [
      'A bag of muscle that stretches as it fills. The scan ends within it, so this is only its upper part.',
    ],
    parts: /^urinary_bladder$/,
    apart: [0, -0.9, 1.1],
  },
  {
    id: 'gullet',
    name: 'Gullet',
    group: 'belly',
    layer: 7,
    color: '#cf8f7b',
    line: 'Moves food from the throat to the stomach',
    text: [
      'It doesn’t just let food fall. A wave of muscle pushes each bite along, so swallowing works even upside down.',
    ],
    parts: /^esophagus$/,
    apart: [0, 0.3, 0.9],
  },
  {
    id: 'thyroid',
    name: 'Thyroid',
    group: 'belly',
    layer: 7,
    color: '#c96f5b',
    line: 'Sets the pace at which the body burns',
    text: [
      'A gland in front of the windpipe. Its hormones contain iodine, which swallows X-rays well. So it looks brighter than the tissue around it, even without a dye.',
    ],
    parts: /^thyroid_gland$/,
    apart: [0, 1, 1.7],
  },
  // ── Blood vessels ────────────────────────────────────────────────────────
  {
    id: 'aorta',
    name: 'Aorta',
    group: 'vessels',
    layer: 6,
    color: '#cf4a45',
    line: 'The main artery, with all the blood from the left heart',
    text: [
      'It leaves the heart upwards, bends back like the handle of a stick and runs down along the spine. All other arteries of the body branch off it.',
    ],
    parts: /^aorta$/,
    apart: [0.5, 0.1, 0.9],
  },
  {
    id: 'arteries',
    name: 'Arteries to head, arms and legs',
    group: 'vessels',
    layer: 6,
    color: '#dc5f52',
    line: 'Branches of the aorta',
    text: [
      'At the top they go to the head and the arms, and at the bottom to the legs. Arteries have thick walls, because the blood in them is under pressure.',
    ],
    parts: /^(brachiocephalic_trunk|common_carotid_artery_|subclavian_artery_|iliac_artery_)/,
    apart: [0.6, 0.5, 0.9],
  },
  {
    id: 'cava',
    name: 'Main veins',
    group: 'vessels',
    layer: 6,
    color: '#4f6fb5',
    line: 'They bring the blood back to the right heart',
    text: [
      'One comes from above and one from below. Blood in the veins has given off much of its oxygen and is dark red. It is only drawn blue by custom.',
    ],
    parts: /^(superior|inferior)_vena_cava$/,
    apart: [-0.7, 0, 0.6],
  },
  {
    id: 'veins',
    name: 'Veins from arms, head and legs',
    group: 'vessels',
    layer: 6,
    color: '#6683c6',
    line: 'Branches of the main veins',
    text: [
      'The pressure in them is low. In the legs, valves keep the blood from falling back, and the muscles around the veins push it up with each step.',
    ],
    parts: /^(brachiocephalic_vein_|iliac_vena_)/,
    apart: [0.5, 0, 0.6],
  },
  {
    id: 'lungveins',
    name: 'Lung veins',
    group: 'vessels',
    layer: 6,
    color: '#e07a66',
    line: 'Fresh blood on its way from the lungs to the left heart',
    text: ['They are the veins with the most oxygen in the body. Only their last stretch is here.'],
    parts: /^pulmonary_vein$/,
    apart: [0, 0.3, 1.2],
  },
  {
    id: 'portal',
    name: 'Portal vein',
    group: 'vessels',
    layer: 6,
    color: '#7a72c4',
    line: 'Brings blood from the bowel to the liver',
    text: [
      'Blood from the bowel is full of food, and of whatever else was swallowed. So it goes through the liver first, before the rest of the body gets it.',
    ],
    parts: /^portal_vein_and_splenic_vein$/,
    apart: [0, -0.2, 1.3],
  },
  // ── Brain and cord ───────────────────────────────────────────────────────
  {
    id: 'brain',
    name: 'Brain',
    group: 'nerves',
    layer: 9,
    color: '#d8b3a6',
    line: 'About 86 billion nerve cells',
    text: [
      'Its folds hardly show here. The grey and the white matter are almost equally bright in X-rays, so a CT that is made for the whole body sees little within the brain. An MRI shows much more.',
    ],
    parts: /^brain$/,
    apart: [0, 3.3, 0],
  },
  {
    id: 'cord',
    name: 'Spinal cord',
    group: 'nerves',
    layer: 9,
    color: '#ecd08a',
    line: 'The cable between the brain and the body',
    text: [
      'It runs through a channel in the bones of the spine. The cord itself ends at about the waist. What goes on below it is a bundle of nerves, which was outlined together with it.',
    ],
    parts: /^spinal_cord$/,
    apart: [0, 0, -1.6],
  },
];

/** No two scans have a part or a family with the same name. */
const ALL: readonly Family[] = [
  ...FAMILIES,
  ...BRAIN_FAMILIES,
  ...HEART_FAMILIES,
  ...PERSON_FAMILIES,
  ...SPINE_FAMILIES,
  ...ROOT_FAMILIES,
  ...AIRWAY_FAMILIES,
  ...ARTERY_FAMILIES,
];
const known = new Map<string, Family | undefined>();
export function familyOf(id: string): Family | undefined {
  if (!known.has(id))
    known.set(
      id,
      ALL.find(({ parts }) => parts.test(id)),
    );
  return known.get(id);
}
export const familyNamed = (id: string | null): Family | undefined =>
  ALL.find((one) => one.id === id);

const ORDER = [
  'first',
  'second',
  'third',
  'fourth',
  'fifth',
  'sixth',
  'seventh',
  'eighth',
  'ninth',
  'tenth',
  'eleventh',
  'twelfth',
] as const;

const NAMES: Readonly<Record<string, string>> = {
  muscles: 'Other muscles',
  autochthon: 'Deep back muscle',
  gluteus_maximus: 'Large buttock muscle',
  gluteus_medius: 'Middle buttock muscle',
  gluteus_minimus: 'Small buttock muscle',
  iliopsoas: 'Hip flexor',
  clavicula: 'Collarbone',
  scapula: 'Shoulder blade',
  humerus: 'Bone of the upper arm',
  forearms: 'Bones of the forearms',
  hip: 'Hip bone',
  femur: 'Top of the thigh bone',
  costal_cartilages: 'Rib cartilage',
  sternum: 'Breastbone',
  vertebrae_S1: 'Top of the sacrum, S1',
  atrial_appendage_left: 'Small pouch of the left heart',
  lung_vessels: 'Vessels in the lungs',
  kidney: 'Kidney',
  adrenal_gland: 'Adrenal gland',
  brachiocephalic_trunk: 'Artery to right arm and head',
  common_carotid_artery: 'Neck artery',
  subclavian_artery: 'Artery to the arm',
  iliac_artery: 'Artery to the leg',
  brachiocephalic_vein: 'Vein from arm and head',
  iliac_vena: 'Vein from the leg',
  superior_vena_cava: 'Upper main vein',
  inferior_vena_cava: 'Lower main vein',
};

/** What a single part is called. Left and right are hers. */
export function nameOf(id: string): string {
  const rib = /^rib_(left|right)_(\d+)$/.exec(id);
  if (rib) return `${capital(ORDER[Number(rib[2]) - 1]!)} rib, ${rib[1]}`;
  const lobe = /^lung_(upper|middle|lower)_lobe_(left|right)$/.exec(id);
  if (lobe) return `${capital(lobe[1]!)} lobe of the ${lobe[2]} lung`;
  if (id === 'vertebrae_C1') return 'Atlas, C1';
  if (id === 'vertebrae_C2') return 'Axis, C2';
  const bone = /^vertebrae_([CTL]\d+)$/.exec(id);
  if (bone) return `Vertebra ${bone[1]}`;
  const back = spineNameOf(id) ?? airwayNameOf(id) ?? arteryNameOf(id);
  if (back) return back;
  if (NAMES[id]) return NAMES[id];
  if (BRAIN_PARTS[id]) return BRAIN_PARTS[id][0];
  const [, what = id, side] = /^(.*)_(left|right)$/.exec(id) ?? [];
  const name = NAMES[what] ?? BRAIN_PARTS[what]?.[0];
  if (name && side) return `${name}, ${side}`;
  const family = familyOf(id)?.name ?? id;
  return side && /^(person|measured|roots)_/.test(id) ? `${family}, ${side}` : family;
}

/** What one single part is known for, where it isn’t the same as for its family. */
export const noteOf = (id: string): string | undefined =>
  (BRAIN_PARTS[id] ?? BRAIN_PARTS[id.replace(/_(left|right)$/, '')])?.[1];

const capital = (text: string) => text[0]!.toUpperCase() + text.slice(1);
