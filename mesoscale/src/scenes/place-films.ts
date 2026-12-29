import type { Film } from './index';
import type { Tag } from './tags';

/** The same words in every step. */
const always = (text: string, steps = 1): Tag['says'] =>
  Object.fromEntries(Array.from({ length: steps }, (_, i) => [i, text]));

const ring = (molecule: string, part: number, says: string): Tag => ({
  point: 'ring',
  molecule,
  part,
  name: 'Ring and shaft',
  says: always(says),
});

/**
 * One loop of what goes on in each place. The places themselves say where things are, and
 * src/scenes/motion.ts moves them.
 */
export const FILMS: Readonly<Record<string, Film>> = {
  envelope: {
    seconds: 15,
    poster: 0,
    steps: [
      [
        0,
        'The motor turns.',
        'Protons flow in through the inner membrane and push the ring round.',
      ],
    ],
    tags: [
      ring('synthase', 6, 'Turned by protons that flow into the cell'),
      {
        point: 'head',
        molecule: 'synthase',
        name: 'Head of ATP synthase',
        says: always('Stays still, and makes ATP from the turning'),
      },
      {
        point: 'porin',
        molecule: 'ompf',
        name: 'Porin OmpF',
        says: always('Lets sugar and salt fall through'),
      },
      {
        point: 'wall',
        molecule: 'wall',
        name: 'Cell wall',
        says: always('Holds against the pressure inside'),
      },
      {
        point: 'importer',
        molecule: 'maltose',
        name: 'Maltose importer',
        says: always('Pulls malt sugar in, and pays with ATP'),
      },
    ],
  },
  gene: {
    seconds: 20,
    poster: 0.8,
    steps: [
      [0, 'Copying.', 'Two orange machines run along the DNA, and each writes a red copy.'],
      [0.35, 'Reading along.', 'Ribosomes take hold of the copies before these are finished.'],
      [0.87, 'All at once.', 'One gene, two copies and many ribosomes, each with its own protein.'],
    ],
    tags: [
      {
        point: 'copier',
        molecule: 'copying',
        name: 'RNA polymerase',
        says: {
          0: 'Runs along the DNA and copies it',
          1: 'Goes on writing',
          2: 'Has a whole queue behind it',
        },
      },
      {
        point: 'dna',
        molecule: 'dna',
        name: 'DNA',
        says: { 0: 'Holds the gene that is copied' },
      },
      {
        point: 'message',
        molecule: 'mrna',
        name: 'Messenger RNA',
        says: { 0: 'The copy. This end was made first', 1: 'This end was made first' },
      },
      {
        point: 'ribosome',
        molecule: 'polysome',
        name: 'Ribosome',
        says: { 1: 'Reads the copy, and builds a protein', 2: 'One of many on the same copy' },
      },
      {
        point: 'chain',
        molecule: 'nascent',
        name: 'New protein',
        says: { 1: 'Grows out of its ribosome', 2: 'Is longer, the farther its ribosome has read' },
      },
    ],
  },
  ribosomes: {
    seconds: 24,
    poster: 0.9,
    steps: [
      [0, 'Copying.', 'The orange machine copies the gene into a red strand.'],
      [0.2, 'The first one.', 'A ribosome joins near the loose end and starts to read.'],
      [0.434, 'The second one.', 'It reads the same strand, behind the first.'],
      [0.667, 'The third one.', 'All three move towards the machine that is still writing.'],
      [0.867, 'Three at work.', 'The first has read farthest, so its chain is the longest.'],
    ],
    tags: [
      {
        point: 'copier',
        molecule: 'copying',
        name: 'RNA polymerase',
        says: {
          0: 'Copies the gene, letter by letter',
          1: 'Goes on writing meanwhile',
          3: 'Goes on writing meanwhile',
        },
      },
      {
        point: 'dna',
        molecule: 'dna',
        name: 'DNA',
        says: { 0: 'Holds the gene that is copied' },
      },
      {
        point: 'message',
        molecule: 'mrna',
        name: 'Messenger RNA',
        says: { 0: 'The copy. This end was made first', 1: 'Is read while it is still growing' },
      },
      {
        point: 'first',
        molecule: 'polysome',
        name: 'First ribosome',
        says: {
          1: 'Has joined, and starts to read',
          2: 'Reads on, and builds as it goes',
          3: 'Reads on, and builds as it goes',
          4: 'Has read farthest',
        },
      },
      {
        point: 'second',
        molecule: 'polysome',
        name: 'Second ribosome',
        says: { 2: 'Reads the same strand', 3: 'Follows the first', 4: 'Follows the first' },
      },
      {
        point: 'third',
        molecule: 'polysome',
        name: 'Third ribosome',
        says: { 3: 'Has just joined', 4: 'Joined last' },
      },
      {
        point: 'chain',
        molecule: 'nascent',
        name: 'New protein',
        says: {
          1: 'Comes out of the back of the ribosome',
          2: 'Gets longer with every step',
          3: 'Gets longer with every step',
          4: 'The longest of the three',
        },
      },
    ],
  },
  mitochondrion: {
    seconds: 15,
    poster: 0,
    steps: [
      [
        0,
        'Fifty motors turn.',
        'Protons flow back through the folds and push the gold rings round.',
      ],
    ],
    tags: [
      ring('synthasePair', 6, 'Turned by protons that flow back in'),
      {
        point: 'head',
        molecule: 'synthasePair',
        name: 'Head of ATP synthase',
        says: always('Stays still, and makes ATP from the turning'),
      },
      {
        point: 'pump',
        molecule: 'complex1',
        name: 'Complex I',
        says: always('Pumps protons out, with energy from food'),
      },
      {
        point: 'skin',
        molecule: 'lipid',
        name: 'Folded inner membrane',
        says: always('Keeps the protons on one side'),
      },
      {
        point: 'porin',
        molecule: 'porin',
        name: 'Porin',
        says: always('Lets new ATP out through the outer skin'),
      },
    ],
  },
  crista: {
    seconds: 15,
    poster: 0,
    steps: [
      [
        0,
        'Pairs of motors turn.',
        'Pumps push protons into the fold. They flow back through the motors and turn them.',
      ],
    ],
    tags: [
      ring('synthasePair', 6, 'Turned by protons that flow out of the fold'),
      {
        point: 'head',
        molecule: 'synthasePair',
        name: 'Head of ATP synthase',
        says: always('Stays still, and makes ATP from the turning'),
      },
      {
        point: 'complex1',
        molecule: 'complex1',
        name: 'Complex I',
        says: always('Takes electrons from food, and pumps protons'),
      },
      {
        point: 'complex3',
        molecule: 'complex3',
        name: 'Complex III',
        says: always('Hands the electrons on, and pumps too'),
      },
      {
        point: 'complex4',
        molecule: 'complex4',
        name: 'Complex IV',
        says: always('Gives them to the oxygen that you breathe'),
      },
    ],
  },
  chloroplast: {
    seconds: 15,
    poster: 0,
    steps: [
      [
        0,
        'Light turns the motors.',
        'Light drives protons into the sacs. They flow out through the motors and turn them.',
      ],
    ],
    tags: [
      ring('synthaseLeaf', 6, 'Turned by protons that flow out of the sac'),
      {
        point: 'head',
        molecule: 'synthaseLeaf',
        name: 'Head of ATP synthase',
        says: always('Stays still, and makes ATP from the turning'),
      },
      {
        point: 'splitter',
        molecule: 'photosystem2',
        name: 'Photosystem II',
        says: always('Catches light, and splits water with it'),
      },
      {
        point: 'pump',
        molecule: 'cytochromeB6f',
        name: 'Cytochrome b6f',
        says: always('Passes electrons on, and pumps protons'),
      },
      {
        point: 'second',
        molecule: 'photosystem1',
        name: 'Photosystem I',
        says: always('Gives the electrons a second push'),
      },
    ],
  },
  tracks: {
    seconds: 14,
    poster: 0.42,
    steps: [
      [0, 'Both feet down.', 'Two motors hold a parcel above the track.'],
      [0.14, 'Step by step.', 'One foot swings past the other, 16 nm at a time.'],
      [0.82, 'Six steps on.', 'The parcel has come 48 nm. In a nerve this goes on for days.'],
    ],
    tags: [
      {
        point: 'parcel',
        molecule: 'vesicle',
        name: 'Vesicle',
        says: {
          0: 'A parcel, wrapped in membrane',
          1: 'Is pulled along',
          2: 'Has come 48 nm',
        },
      },
      {
        point: 'stalk',
        molecule: 'kinesin',
        part: 1,
        name: 'Kinesin',
        says: { 0: 'A motor with two feet', 1: 'Burns one ATP for each step', 2: 'Rests its feet' },
      },
      {
        point: 'leftFoot',
        molecule: 'kinesin',
        name: 'One foot',
        says: { 1: 'Lets go, swings forward and lands' },
      },
      {
        point: 'rightFoot',
        molecule: 'kinesin',
        name: 'The other foot',
        says: { 1: 'Holds on meanwhile, and goes next' },
      },
      {
        point: 'track',
        molecule: 'tubulin',
        name: 'Microtubule',
        says: always('The track. It shows the motors which way to go', 3),
      },
    ],
  },
  crawl: {
    seconds: 26,
    poster: 0.3,
    steps: [
      [
        0,
        'It pushes.',
        'Red filaments grow at the skin and press it forward, one actin at a time.',
      ],
      [
        0.2,
        'It branches.',
        'Just behind the skin a new filament sprouts from the side of an old one.',
      ],
      [0.42, 'It is stopped.', 'A yellow lid ends the growth. Younger filaments take over.'],
      [
        0.62,
        'It comes apart.',
        'Farther back, violet cofilin breaks the old net, so its actin can be used again.',
      ],
    ],
    tags: [
      {
        point: 'tip',
        molecule: 'actin',
        name: 'Actin filament',
        says: { 0: 'Grows here, and pushes the skin', 1: 'Keeps growing beyond its branch' },
      },
      {
        point: 'skin',
        molecule: 'lipid',
        name: 'Skin of the cell',
        says: { 0: 'Is pushed forward. We ride along with it' },
      },
      {
        point: 'wave',
        molecule: 'wave',
        name: 'WAVE complex',
        says: {
          0: 'Waits under the skin',
          1: 'Says where a branch may grow',
          2: 'Calls for more branches',
        },
      },
      {
        point: 'branch',
        molecule: 'arp',
        name: 'Arp2/3 complex',
        says: {
          1: 'Starts a branch, at about 70°',
          2: 'Holds both filaments together',
          3: 'Lets go in the end',
        },
      },
      {
        point: 'young',
        molecule: 'actin',
        name: 'New filament',
        says: { 2: 'Pushes now, and will branch too' },
      },
      {
        point: 'cap',
        molecule: 'capper',
        name: 'Capping protein',
        says: { 2: 'Sits on the end like a lid', 3: 'Still on its filament' },
      },
      {
        point: 'studs',
        molecule: 'cofilin',
        name: 'Cofilin',
        says: { 3: 'Makes old actin brittle, so that it breaks' },
      },
    ],
  },
  pull: {
    seconds: 28,
    poster: 0.66,
    steps: [
      [
        0,
        'Held from both sides.',
        'Tubes pull on both copies of a chromosome. Green rings hold them together.',
      ],
      [
        0.2,
        'The rings are cut.',
        'When all chromosomes are ready, red scissors open one ring after another.',
      ],
      [
        0.45,
        'Apart.',
        'The tubes fall to pieces at their ends, and the arms are dragged along with them.',
      ],
      [
        0.86,
        'One for each.',
        'Each new cell gets one copy of every chromosome. Then the film begins again.',
      ],
    ],
    tags: [
      {
        point: 'tube',
        molecule: 'tubulin',
        name: 'Microtubule',
        says: { 0: 'Comes from one end of the cell', 3: 'Has become shorter' },
      },
      {
        point: 'ring',
        molecule: 'cohesin',
        name: 'Cohesin ring',
        says: { 0: 'Holds both copies together', 1: 'Is cut, and falls open' },
      },
      {
        point: 'cutter',
        molecule: 'separase',
        name: 'Separase',
        says: { 1: 'Was kept shut until now' },
      },
      {
        point: 'arm',
        molecule: 'arm',
        name: 'Arm',
        says: {
          0: 'Holds on to the tube',
          1: 'Is under strain',
          2: 'Slides along as the tube gets shorter',
        },
      },
      {
        point: 'curl',
        molecule: 'tubulin',
        name: 'End of the tube',
        says: { 2: 'Its strands curl outwards and fall off' },
      },
      {
        point: 'seat',
        molecule: 'centromere',
        name: 'Seat of the arms',
        says: { 2: 'Pulls the DNA along' },
      },
      {
        point: 'spool',
        molecule: 'nucleosome',
        name: 'One copy of the DNA',
        says: {
          0: 'The other is on the left',
          2: 'Goes to the right',
          3: 'For the new cell on the right',
        },
      },
    ],
  },
  factory: {
    seconds: 30,
    poster: 0.4,
    steps: [
      [
        0,
        'One gene, many readers.',
        'They follow one another. The farther they are, the longer the RNA behind them.',
      ],
      [
        0.26,
        'Folded at once.',
        'The end that was made first is already packed into the small half of a ribosome.',
      ],
      [
        0.5,
        'Cut.',
        'The small half comes off and goes its own way. The RNA behind it goes on growing.',
      ],
      [
        0.76,
        'The large half.',
        'The rest is folded into the large half, and is let go at the end of the gene.',
      ],
    ],
    tags: [
      {
        point: 'gene',
        molecule: 'dna',
        name: 'One gene',
        says: { 0: 'You have some hundreds of copies of it' },
      },
      {
        point: 'machine',
        molecule: 'polymerase1',
        name: 'RNA polymerase I',
        says: { 0: 'Copies the gene into RNA', 1: 'About to reach the next bend' },
      },
      {
        point: 'thread',
        molecule: 'preRna',
        name: 'Ribosome RNA',
        says: { 0: 'Long, as most of the gene is copied', 3: 'Still grows at this end' },
      },
      {
        point: 'small',
        molecule: 'processome',
        name: 'Folder of the small half',
        says: { 1: 'Holds the RNA in shape', 2: 'Is cut off with its piece' },
      },
      {
        point: 'marker',
        molecule: 'marker',
        name: 'Marker',
        says: { 1: 'Changes one letter of the RNA', 2: 'A guide shows it the place' },
      },
      {
        point: 'large',
        molecule: 'preLarge',
        name: 'Large half',
        says: { 2: 'Comes later on the same RNA', 3: 'Will leave the nucleus with its helpers' },
      },
    ],
  },
  motor: {
    seconds: 32,
    poster: 0.1,
    steps: [
      [
        0,
        'It swims.',
        'Protons flow in through the green pushers. They turn the ring, and the ring turns the tail.',
      ],
      [
        0.21,
        'The food gets less.',
        'It leaves the receptors. Their lower ends put red marks on messengers.',
      ],
      [
        0.52,
        'It turns round.',
        'Marked messengers sit on the ring, and it turns backwards. The cell tumbles.',
      ],
      [
        0.8,
        'Off again.',
        'The marks are wiped off. The cell swims on in a new direction, by chance towards more food.',
      ],
    ],
    tags: [
      {
        point: 'tail',
        molecule: 'tailPiece',
        name: 'Tail',
        says: { 0: 'A corkscrew, turned at its foot', 2: 'Turns the other way' },
      },
      {
        point: 'pusher',
        molecule: 'pusher',
        name: 'Pusher',
        says: { 0: 'A small wheel, turned by protons', 2: 'Grips the ring on its other side' },
      },
      {
        point: 'ring',
        molecule: 'rotorRing',
        name: 'Ring of the motor',
        says: { 0: 'Turns with the shaft and the tail', 3: 'Turns forwards again' },
      },
      {
        point: 'nose',
        molecule: 'nose',
        name: 'Receptors',
        says: { 1: 'Feel that the food is gone' },
      },
      {
        point: 'food',
        molecule: 'food',
        name: 'Food',
        says: { 0: 'As long as it sits here, all is well', 3: 'There is more of it here' },
      },
      {
        point: 'plate',
        molecule: 'nose',
        name: 'Enzyme at the lower end',
        says: { 1: 'Marks messengers with phosphate' },
      },
      {
        point: 'word',
        molecule: 'messengerY',
        name: 'Messenger',
        says: { 1: 'Swims over to the motor', 2: 'Tells the ring to turn round' },
      },
    ],
  },
  fork: {
    seconds: 30,
    poster: 0.55,
    steps: [
      [
        0,
        'One becomes two.',
        'The DNA runs in from the right. The machine splits it, and each half gets a new partner, in pink.',
      ],
      [
        0.26,
        'Above without a break.',
        'The new strand can only grow in one direction. On the upper thread that is the way the machine goes.',
      ],
      [
        0.5,
        'Below in pieces.',
        'Here it must grow away from the machine. So it is made piece by piece, each from a yellow start.',
      ],
      [
        0.76,
        'Wound up again.',
        'Old spools are handed on to both new threads. New ones, in a lighter colour, fill the gaps.',
      ],
    ],
    tags: [
      {
        point: 'machine',
        molecule: 'replisome',
        name: 'Copying machine',
        says: { 0: 'Splits the double thread', 1: 'Copies the upper half at once' },
      },
      {
        point: 'old',
        molecule: 'spool',
        name: 'Old spool',
        says: { 0: 'Has to come off before the machine' },
      },
      {
        point: 'smooth',
        molecule: 'newDna',
        name: 'New strand',
        says: { 1: 'Grows without a break' },
      },
      {
        point: 'starter',
        molecule: 'starter',
        name: 'Starter',
        says: { 2: 'Puts down the first letters of each piece' },
      },
      {
        point: 'cover',
        molecule: 'coverSingle',
        name: 'Cover (RPA)',
        says: { 2: 'Protects the single strand' },
      },
      {
        point: 'maker',
        molecule: 'pieceMaker',
        name: 'Maker of the pieces',
        says: { 2: 'Runs to the piece before' },
      },
      {
        point: 'primer',
        molecule: 'primer',
        name: 'Primer',
        says: { 2: 'Here a new piece began' },
      },
      {
        point: 'handed',
        molecule: 'spool',
        name: 'Old spool',
        says: { 1: 'Is off, and handed on', 3: 'Goes to the lower thread' },
      },
      {
        point: 'fresh',
        molecule: 'newSpool',
        name: 'New spool',
        says: { 3: 'Goes to the upper thread' },
      },
    ],
  },
  killer: {
    seconds: 34,
    poster: 0.62,
    steps: [
      [
        0,
        'Found.',
        'The killer cell above has felt a piece of a virus. It holds on, and opens a bag towards the other cell.',
      ],
      [
        0.24,
        'A ring.',
        'Perforin, in pink, settles on the skin below. One joins the other until the ring is closed.',
      ],
      [
        0.47,
        'A hole.',
        'All parts of the ring push down through the skin at once. Now there is a way in.',
      ],
      [
        0.7,
        'The order to die.',
        'Green granzyme goes in and wakes the white caspases. They turn yellow and end the cell from inside.',
      ],
    ],
    tags: [
      {
        point: 'feels',
        molecule: 'tReceptor',
        name: 'T cell receptor',
        says: { 0: 'Has found a piece of a virus' },
      },
      {
        point: 'grip',
        molecule: 'grip',
        name: 'Grip',
        says: { 0: 'Keeps both cells together', 1: 'Keeps the poison in' },
      },
      {
        point: 'bag',
        molecule: 'granzyme',
        name: 'Open bag',
        says: { 0: 'Full of perforin and granzyme' },
      },
      {
        point: 'part',
        molecule: 'perforin',
        name: 'Perforin',
        says: { 1: 'Finds its place in the ring' },
      },
      {
        point: 'hole',
        molecule: 'perforin',
        name: 'Hole',
        says: {
          2: '22 parts around 14 nm of nothing',
          3: 'The cell mends it within about a minute',
        },
      },
      {
        point: 'runner',
        molecule: 'granzyme',
        name: 'Granzyme',
        says: {
          1: 'Waits for a way in',
          2: 'Goes through the hole',
          3: 'Cuts one bond, and that is enough',
        },
      },
      {
        point: 'awake',
        molecule: 'caspase',
        name: 'Caspase',
        says: { 3: 'Was asleep, and is awake now' },
      },
    ],
  },
  synapse: {
    seconds: 16,
    poster: 0.55,
    steps: [
      [0, 'Ready.', 'One bubble has joined the skin of the nerve cell above.'],
      [0.16, 'Released.', 'The message pours out of it, into the gap.'],
      [0.46, 'Across the gap.', 'It spreads, and reaches the receptors of the cell below.'],
      [0.78, 'Cleared away.', 'It is taken up again, so that the next message can be heard.'],
    ],
    tags: [
      {
        point: 'signal',
        molecule: 'calcium',
        name: 'Calcium gate',
        says: { 0: 'Lets calcium in: the signal to open', 1: 'Has given the signal' },
      },
      {
        point: 'bubble',
        molecule: 'vesicle',
        name: 'Vesicle',
        says: { 0: 'Is full of the message', 1: 'Has joined the skin, and empties' },
      },
      {
        point: 'rope',
        molecule: 'snare',
        name: 'SNARE bundle',
        says: { 0: 'Pulls a bubble to the skin', 1: 'Keeps the next bubble close' },
      },
      {
        point: 'drops',
        molecule: 'messenger',
        name: 'Glutamate',
        says: {
          1: 'The message, on its way',
          2: 'Spreads across the gap',
          3: 'Fades from the gap',
        },
      },
      {
        point: 'catcher',
        molecule: 'ampa',
        name: 'Receptor',
        says: {
          1: 'Waits for the message',
          2: 'Opens when it catches some',
          3: 'Closes again',
        },
      },
    ],
  },
  nucleus: {
    seconds: 18,
    poster: 0.42,
    steps: [
      [0, 'At the gate.', 'A carrier brings a protein that belongs in the nucleus.'],
      [0.28, 'Through the gate.', 'The loose chains let the carrier pass, and its cargo with it.'],
      [0.73, 'Inside.', 'The carrier lets go of its cargo in the nucleus.'],
    ],
    tags: [
      {
        point: 'cargo',
        molecule: 'importCargo',
        name: 'Cargo',
        says: {
          0: 'A protein that is needed inside',
          1: 'Could not get through alone',
          2: 'Is set free in the nucleus',
        },
      },
      {
        point: 'carrier',
        molecule: 'importin',
        name: 'Importin β',
        says: {
          0: 'Carries the cargo to the gate',
          1: 'Slips through the loose chains',
          2: 'Lets go, and will be used again',
        },
      },
      {
        point: 'chains',
        molecule: 'fg',
        name: 'Loose chains',
        says: { 0: 'Hold large things back', 1: 'Let carriers through' },
      },
      {
        point: 'gate',
        molecule: 'pore',
        name: 'Nuclear pore',
        says: { 0: 'The gate: a ring of about a thousand proteins' },
      },
      {
        point: 'spools',
        molecule: 'nucleosome',
        name: 'Nucleosomes',
        says: { 2: 'Your DNA, wound on spools' },
      },
    ],
  },
  muscle: {
    seconds: 12,
    poster: 0.35,
    steps: [
      [0, 'Reach.', 'The pulling heads take hold of the thin threads.'],
      [0.156, 'Pull.', 'They bend, and drag the thin threads along.'],
      [0.448, 'Let go.', 'ATP makes them let go, and the threads slide back.'],
    ],
    tags: [
      {
        point: 'puller',
        molecule: 'pulling',
        name: 'Myosin head',
        says: { 0: 'Reaches for a thin thread', 1: 'Pulls it along', 2: 'Lets go, with ATP' },
      },
      {
        point: 'thin',
        molecule: 'thinThread',
        name: 'Thin thread (actin)',
        says: { 0: 'Is about to be pulled', 1: 'Slides, but gets no shorter', 2: 'Slides back' },
      },
      {
        point: 'thick',
        molecule: 'thickThread',
        name: 'Thick thread',
        says: always('A bundle of myosin tails. It stays where it is', 3),
      },
      {
        point: 'idle',
        molecule: 'resting',
        name: 'Resting heads',
        says: always('Are folded away, in reserve', 3),
      },
    ],
  },
  cilium: {
    seconds: 7,
    poster: 0.25,
    steps: [
      [0, 'One way.', 'The motors push neighbouring tubes past each other, and the hair bends.'],
      [0.5, 'And back.', 'Then those on the other side push.'],
    ],
    tags: [
      {
        point: 'outer',
        molecule: 'outerArm',
        name: 'Outer motors (dynein)',
        says: always('Push the next tube, and give the stroke its strength', 2),
      },
      {
        point: 'inner',
        molecule: 'innerArm',
        name: 'Inner motors (dynein)',
        says: always('Shape the stroke', 2),
      },
      {
        point: 'tube',
        molecule: 'doublet',
        part: 1,
        name: 'Double tube',
        says: always('One of nine that bend together', 2),
      },
      {
        point: 'spoke',
        molecule: 'spoke',
        name: 'Spoke',
        says: always('Tells the motors when to push', 2),
      },
      {
        point: 'pair',
        molecule: 'centralPair',
        name: 'Pair in the middle',
        says: always('Sets the direction of the beat', 2),
      },
    ],
  },
  phage: {
    seconds: 18,
    poster: 0.86,
    steps: [
      [
        0,
        'Pierced.',
        'On the right, the spring has snapped and driven the needle through the skin.',
      ],
      [
        0.16,
        'Down the needle.',
        'The DNA in the head is under pressure, and shoots down the tail.',
      ],
      [0.47, 'Into the cell.', 'The bacterium will now read it, and build new viruses.'],
    ],
    tags: [
      {
        point: 'genes',
        molecule: 'phageDna',
        name: 'DNA of the phage',
        says: { 1: 'Is on its way down', 2: 'Enters the bacterium' },
      },
      {
        point: 'head',
        molecule: 'phageHead',
        name: 'Head',
        says: { 0: 'Is packed full of DNA', 1: 'Empties', 2: 'Empties' },
      },
      {
        point: 'spring',
        molecule: 'sheath',
        name: 'Sheath',
        says: always('The spring. It has snapped short and thick', 3),
      },
      {
        point: 'pins',
        molecule: 'shortFibre',
        name: 'Short pins',
        says: { 0: 'Grip the skin for good' },
      },
      {
        point: 'waiting',
        molecule: 'sheath',
        name: 'Sheath of the other one',
        says: always('Is still stretched, and about to snap', 3),
      },
    ],
  },
  rod: {
    seconds: 18,
    poster: 0.3,
    steps: [
      [0, 'Light.', 'One rhodopsin, in yellow, has just caught light.'],
      [0.12, 'The message runs.', 'Half of the transducin goes along the disc to an enzyme.'],
      [
        0.53,
        'The gates close.',
        'The enzyme destroys what keeps them open. The flow of ions stops, and that is the signal.',
      ],
    ],
    tags: [
      {
        point: 'lit',
        molecule: 'litRhodopsin',
        name: 'Rhodopsin, lit',
        says: { 0: 'Has caught a single bit of light', 1: 'Wakes the next transducin' },
      },
      {
        point: 'runner',
        molecule: 'transducin',
        part: 2,
        name: 'Transducin',
        says: {
          0: 'Has found the lit rhodopsin',
          1: 'Carries the message along the disc',
          2: 'Keeps the enzyme awake',
        },
      },
      {
        point: 'enzyme',
        molecule: 'pde6',
        name: 'PDE6',
        says: { 1: 'An enzyme that waits to be woken', 2: 'Destroys what keeps the gates open' },
      },
      {
        point: 'gate',
        molecule: 'rodChannel',
        name: 'Gate for ions',
        says: { 0: 'Is open, and ions stream in', 1: 'Is still open', 2: 'Closes' },
      },
    ],
  },
  bud: {
    seconds: 18,
    poster: 0.4,
    steps: [
      [0, 'The squeeze.', 'In the middle, a spiral of dynamin tightens around the neck.'],
      [
        0.467,
        'Free.',
        'On the right, a finished bubble moves off into the cell, still in its cage.',
      ],
    ],
    tags: [
      {
        point: 'ring',
        molecule: 'dynamin',
        name: 'Dynamin',
        says: { 0: 'Tightens, until the neck snaps', 1: 'Holds the neck tight' },
      },
      {
        point: 'cage',
        molecule: 'oneClathrin',
        name: 'One clathrin',
        says: { 0: 'One of sixty that make this cage', 1: 'Travels with its bubble' },
      },
      {
        point: 'receptor',
        molecule: 'ironReceptor',
        name: 'Iron receptor',
        says: always('Has caught iron from the blood', 2),
      },
      {
        point: 'adaptor',
        molecule: 'ap2',
        name: 'Adaptor (AP2)',
        says: always('Joins cargo and cage', 2),
      },
    ],
  },
  redcell: {
    seconds: 10,
    poster: 0,
    steps: [
      [0, 'Pushed.', 'The skin stretches one way and narrows the other, as in a tight vessel.'],
      [0.467, 'Back into shape.', 'The springs of the net pull it back.'],
    ],
    tags: [
      {
        point: 'spring',
        molecule: 'spectrin',
        name: 'Spectrin',
        says: { 0: 'A spring that stretches', 1: 'Pulls the skin back' },
      },
      {
        point: 'knot',
        molecule: 'knot',
        name: 'Knot of the net',
        says: always('Ties six springs together', 2),
      },
      {
        point: 'anchor',
        molecule: 'ankyrinComplex',
        name: 'Anchor (ankyrin)',
        says: always('Ties the net to the skin', 2),
      },
      {
        point: 'band3',
        molecule: 'band3',
        name: 'Band 3',
        says: always('Swaps ions, and lets the net hold on', 2),
      },
    ],
  },
};
