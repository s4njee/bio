import type { Settings } from '../state/record';

export interface Step {
  readonly title: string;
  /** What to see. [[Words]] explain themselves. */
  readonly text: readonly string[];
  readonly show: Partial<Settings> & { readonly scene: string };
  readonly running?: boolean;
  /** A question to think about, and its answer. */
  readonly question?: { readonly ask: string; readonly answer: string };
}

/** The way through all of it, for someone who has never thought about cells. */
export const TOUR: readonly Step[] = [
  {
    title: 'Inside a bacterium',
    text: [
      'You are inside a living thing. This block is 170 nm wide. Five hundred of them side by side would be as wide as a hair.',
      'Every shape is one [[molecule]]. Turn it with the mouse or a finger, and zoom in.',
    ],
    show: { scene: 'bacterium' },
  },
  {
    title: 'Full',
    text: [
      'About a quarter of the space is taken. The gaps hold water, which isn’t drawn.',
      'A quarter may not sound like much, but no large molecule can go straight for more than a few nanometres.',
    ],
    show: { scene: 'bacterium' },
    question: {
      ask: 'What would you see if there were five times fewer?',
      answer: 'About what is in a thick soup in a test tube. The next step shows it.',
    },
  },
  {
    title: 'Not full',
    text: [
      'The same block with a fifth of the molecules. Many experiments are done with even less than this.',
      'Press play at the bottom. Everything jostles. Nothing swims on purpose: the water around each molecule knocks it about. That is [[diffusion]].',
    ],
    show: { scene: 'bacterium', crowding: 0.2 },
    running: true,
  },
  {
    title: 'The factories',
    text: [
      'These are the [[ribosome|ribosomes]]. Each one builds [[protein|proteins]], link by link, from a copy of a [[gene]].',
      'A bacterium that grows fast has tens of thousands of them. It needs a second set of everything before it can divide.',
    ],
    show: { scene: 'bacterium', focus: 'ribosome70' },
  },
  {
    title: 'How they are told what to build',
    text: [
      'The blue thread is [[dna|DNA]]. Two machines copy a gene from it into red strands of [[rna|RNA]].',
      'The ribosomes sit on the strands in a queue. The pale chains are new proteins. What swims in front was left out, so that you can see it.',
    ],
    show: { scene: 'gene' },
  },
  {
    title: 'One message, three ribosomes',
    text: [
      'Watch the orange machine copy [[dna|DNA]] into a red [[rna|RNA]] strand. The [[ribosome|ribosomes]] join near the loose end and read toward the copying machine.',
      'Each one joins the [[amino-acid|amino acids]] brought by [[trna|transfer RNA]]. Watch the pale chains lengthen as the ribosomes move along the strand.',
    ],
    show: { scene: 'ribosomes' },
    question: {
      ask: 'Which ribosome has made the longest chain by the end of the loop?',
      answer:
        'The one nearest the copying machine. It has travelled farthest from the start of the message, so it has made the longest chain.',
    },
  },
  {
    title: 'The whole cell at once',
    text: [
      'Step back far enough to see all of it: one bacterium, cut straight across. The block you began with would be a speck in here.',
      'Here you move about and zoom instead of turning: drag it like a map. Rest the pointer on anything, and it is named, down to the single proteins between the ribosomes.',
      'The thread filling the middle is the [[dna|chromosome]], folded into the [[nucleoid]]. Notice where the [[ribosome|ribosomes]] are, and where they are not.',
    ],
    show: { scene: 'slice' },
    question: {
      ask: 'Why do the ribosomes keep out of the middle?',
      answer:
        'The folded DNA is a mesh of a thread that is being copied and read all the time. Ribosomes are large, and are pushed out of it; they crowd around it instead, where the copies come out.',
    },
  },
  {
    title: 'Four crowds, side by side',
    text: [
      'The same block of room, taken from four places and set in order, from the emptiest to the fullest. The bacterium you have been in is the second.',
      'First is a cell like one of yours, ten to twenty times as wide as the bacterium and only half as full: there is water to swim in between the molecules. Third is a red blood cell, which threw out almost everything else to carry oxygen. Last is the inside of a [[mitochondrion]], where nearly two fifths of the room is protein.',
    ],
    show: { scene: 'cells' },
    running: true,
    question: {
      ask: 'The first block looks the emptiest. Is a cell like yours really less full?',
      answer:
        'Less full of the kind of thing drawn here. A cell of ours is also threaded with filaments and whole rooms of its own — mitochondria, the nucleus — which take up much of the space and are not in this block. A bacterium has none of those.',
    },
  },
  {
    title: 'The skin',
    text: [
      'A bacterium has two [[membrane|membranes]] with a net between them. Each is two molecules thick.',
      'Nothing large gets through by itself. The coloured machines in them are the gates.',
    ],
    show: { scene: 'envelope' },
  },
  {
    title: 'Two kinds of wall',
    text: [
      'Not all bacteria have two skins. The one on the right has a single [[membrane]] and a [[cell-wall|wall]] many times as thick. A stain tells the two apart: they are called [[gram|Gram-negative and Gram-positive]].',
      'The yellow molecules are vancomycin, an [[antibiotic]]. On the right they get all the way through the wall. On the left the outer membrane keeps them out.',
    ],
    show: { scene: 'walls' },
    running: true,
    question: {
      ask: 'The wall on the right is far thicker. Why does it not keep vancomycin out?',
      answer:
        'Because it is a net, with holes that are wider than the drug. The outer membrane on the left is only 4 nm thick, but it is closed: whatever wants through has to fit its gates.',
    },
  },
  {
    title: 'A motor that swims',
    text: [
      'Bacteria had motors long before we did. [[proton|Protons]] flow in through the green wheels, and they turn the ring and the long tail.',
      'On the right is the nose. If things get worse, it sends a messenger that turns the motor round, and the bacterium tries another way.',
    ],
    show: { scene: 'motor', focus: 'rotorRing' },
  },
  {
    title: 'How bacteria resist',
    text: [
      'The same bacterium twice, and the same two drugs. On the left they work. On the right an enzyme cuts one of them, and a pump throws the other out.',
      'This is what [[resistance]] looks like up close.',
    ],
    show: { scene: 'resistance' },
    question: {
      ask: 'Does the drug make the bacterium resistant?',
      answer:
        'Not by itself. A few already have the enzyme or more pumps, by chance or from another bacterium. The drug kills the rest, and those few have all the room to themselves.',
    },
  },
  {
    title: 'Your own cells',
    text: [
      'Your cells are far larger, and chance alone would be too slow. So they have tracks.',
      'Watch two motors pull a parcel along the tube. Each lifts one foot while the other holds on.',
    ],
    show: { scene: 'tracks' },
  },
  {
    title: 'Where the tracks begin',
    text: [
      'The tracks of many cells start near a small barrel, the [[centriole]]. Its wall is nine blades of three tubes each. The pink rings around it are seeds, and a tube grows out of each.',
      'On the right a new barrel is being born. First comes a wheel with nine spokes, then a blade at the tip of each. So nine makes nine.',
    ],
    show: { scene: 'centriole' },
  },
  {
    title: 'Four motors',
    text: [
      'Three motors walk along tracks: [[kinesin]] outwards, [[dynein]] inwards, and a [[myosin]] on thin [[actin]]. The fourth turns, and makes the fuel for the others.',
      'All four have the same scale here, and are slowed down by the same amount.',
    ],
    show: { scene: 'engines' },
  },

  {
    title: 'A cell that crawls',
    text: [
      'This is the front edge of a cell on its way somewhere, seen from above. Single pieces of [[actin]] join on to the threads and push the skin forward.',
      'Nothing pulls it. It grows in front and falls apart behind.',
    ],
    show: { scene: 'crawl', focus: 'actin' },
  },
  {
    title: 'A power plant, whole',
    text: [
      'This is a whole [[mitochondrion]], cut open. It has an outer skin and an inner one that is folded into deep pockets.',
      'The folds are what makes it work: the more of them, the more room for machines. Muscle that is used hard has mitochondria that are nearly all folds.',
    ],
    show: { scene: 'mitochondrion' },
    question: {
      ask: 'Why fold the inner skin at all?',
      answer:
        'Everything that makes ATP sits in that skin. Folding packs far more of it into the same room.',
    },
  },
  {
    title: 'Where breath becomes fuel',
    text: [
      'This is a fold in a [[mitochondrion]]. The oxygen you breathe ends at the green machines on its sides.',
      'The red motors on the edge make [[atp|ATP]]. Watch the gold rings and shafts turn inside them.',
    ],
    show: { scene: 'crista' },
  },
  {
    title: 'The green ones',
    text: [
      'Plants have a second kind of power plant, the [[chloroplast]]. Flat sacs lie in stacks inside it, and their skins are packed with machines that catch light.',
      'The large pink ones all around are rubisco. They take carbon dioxide out of the air. Nearly every bite you eat has been through one of them.',
    ],
    show: { scene: 'chloroplast' },
  },
  {
    title: 'A thought, crossing',
    text: [
      'Two nerve cells, with a gap of 24 nm between them. A bubble has just opened into it, and the golden cloud is its message.',
      'The blue receptors on the other side catch it. Your brain does this a few hundred trillion times a second.',
    ],
    show: { scene: 'synapse', focus: 'messenger' },
  },
  {
    title: 'The gate',
    text: [
      'Your genes are kept in the [[nucleus]], below. This gate is the only way in or out. It is made of about a thousand proteins, and it is cut open here.',
      'Loose chains fill the hole. Follow the gold cargo as its purple carrier takes it through.',
    ],
    show: { scene: 'nucleus' },
  },
  {
    title: 'Two from one',
    text: [
      'Before a cell divides it copies its [[dna|DNA]]. One thread goes in at the right, and two leave to the left. What is new is pink.',
      'The DNA must come off its [[nucleosome|spools]] to be read, and be wound up again right behind.',
    ],
    show: { scene: 'fork' },
  },
  {
    title: 'One each',
    text: [
      'Now the two copies of a chromosome must go to two cells. [[microtubule|Tubes]] pull from both sides, and green rings hold against them.',
      'When all chromosomes are ready, the rings are cut.',
    ],
    show: { scene: 'pull' },
  },
  {
    title: 'Where ribosomes come from',
    text: [
      'One [[gene]], with many machines reading it at once. The farther one has come, the longer its thread of [[rna|RNA]].',
      'The thread is folded while it is still being made. Each becomes a [[ribosome]].',
    ],
    show: { scene: 'factory' },
  },
  {
    title: 'Not alive',
    text: [
      'A coronavirus, cut in half. Red spikes outside, and inside almost nothing: its [[genome]] in bundles, and little else.',
      'It carries no way to copy itself. Everything you have seen so far, it has to borrow from a cell.',
    ],
    show: { scene: 'virus', focus: 'spike' },
  },
  {
    title: 'How an mRNA vaccine works',
    text: [
      'On the left, one of your own cells reads a message and makes a spike from it. That is all a vaccine like this brings: the message for one part, in a drop of fat.',
      'On the right, weeks later, [[antibody|antibodies]] hold the spikes of a real virus.',
    ],
    show: { scene: 'vaccine' },
    question: {
      ask: 'Could you catch the virus from this vaccine?',
      answer:
        'No. It brings the message for the spike alone. The rest of the virus is missing, so nothing can put one together.',
    },
  },
  {
    title: 'How your defence learns',
    text: [
      'A dendritic cell cuts the spike up and shows the pieces to a [[t-cell|T cell]]. A [[b-cell|B cell]] grips the whole spike. Only when both agree are [[antibody|antibodies]] made.',
      'On the right they pour out of a plasma cell, thousands a second.',
    ],
    show: { scene: 'defence' },
    question: {
      ask: 'Why does it need two cells to agree?',
      answer:
        'Because receptors are put together by chance, some fit parts of your own body. If one cell alone could start an attack, such mistakes would happen far more often.',
    },
  },
  {
    title: 'When a cell can’t be saved',
    text: [
      'A killer cell, above, has found a cell with a [[virus]] in it. It opens a bag, and pink perforin makes holes in the other skin.',
      'What goes through is an order. The cell’s own machines, white at first, wake up and end it tidily.',
    ],
    show: { scene: 'killer' },
  },
  {
    title: 'Holes made by blood',
    text: [
      'Your blood can kill a bacterium without any [[cell]]. Its [[protein|proteins]] mark the skin and build red rings in it, piece by piece.',
      'The ring in front is cut in half, so that you can look through the hole. It ends just below the outer skin, and the inner one is still whole.',
    ],
    show: { scene: 'punch' },
  },
  {
    title: 'The order to die',
    text: [
      'A cell that is damaged can end itself. Red cytochrome c leaks out of a [[mitochondrion]], and folded arms catch it.',
      'Seven of them join into a wheel. It wakes the same white machines that the killer cell woke, from inside this time.',
    ],
    show: { scene: 'apoptosome' },
  },
  {
    title: 'Only for bacteria',
    text: [
      'This [[virus]] leaves you alone. The one behind has just landed on a bacterium. The spring in its tail is still stretched.',
      'In front, the spring has snapped. It has driven a hollow needle through the skin, and the [[dna|DNA]] runs in.',
    ],
    show: { scene: 'phage', focus: 'phageDna' },
  },
  {
    title: 'What sweeps them out',
    text: [
      'Your airways clean themselves with tiny hairs. This is one of them, cut across: nine double tubes around two single ones.',
      'Orange motors on each tube push along the next one. The tubes are tied together, so the hair bends, about ten times in every second.',
    ],
    show: { scene: 'cilium', focus: 'outerArm' },
  },
  {
    title: 'A heartbeat',
    text: [
      'A heart is moved by a crowd of small hands. The orange heads of [[myosin]] grip the thin threads and pull them along.',
      'Nothing gets shorter. The threads slide past each other, about a hundred thousand times a day.',
    ],
    show: { scene: 'muscle', focus: 'pulling' },
  },
  {
    title: 'Red, all the way',
    text: [
      'What a heart pumps around: the inside of a red blood cell. Nearly all of it is haemoglobin, which carries oxygen.',
      'Under it lies a net of springs. It pulls the cell back into shape each time it has squeezed through a narrow vessel.',
    ],
    show: { scene: 'redcell', focus: 'spectrin' },
  },
  {
    title: 'When proteins stack up',
    text: [
      'Four illnesses side by side. In each, one kind of [[protein]] gathers into long fibres.',
      'The first three are pressed flat and stay so. The red one on the right is haemoglobin from sickle cell disease, and its fibre falls apart when oxygen comes back.',
    ],
    show: { scene: 'misfolded' },
  },
  {
    title: 'Dropped off',
    text: [
      'Blood brings iron too. A cell takes it in with a piece of its own skin: a pit, then a neck, then a bubble in a cage.',
      'Watch the gold spiral tighten in the middle, then follow the cage as it moves away on the right.',
    ],
    show: { scene: 'bud' },
  },
  {
    title: 'Caught by hand',
    text: [
      'Blood carries cholesterol in balls of fat, each with one huge orange protein around it. Turquoise hands on a liver cell catch them, and bubbles bring them in.',
      'Watch the bubble. One hand folds up and goes back to work. The other has a small pink protein on it, and never comes back.',
    ],
    show: { scene: 'ldl', focus: 'ldlHand' },
  },
  {
    title: 'You are reading this',
    text: [
      'These purple discs are in your eyes. Each is packed with rhodopsin, which changes its shape when light hits it.',
      'Follow the signal from the yellow rhodopsin to the orange enzyme. The pale dots show the ion flow stopping when the gates close.',
    ],
    show: { scene: 'rod' },
  },
  {
    title: 'A box in a cell',
    text: [
      'Some bacteria catch carbon dioxide too, and build a box of protein for it. A piece is cut out, so that you can look in.',
      'Look for the pink rubisco that fills the box, and for the gold corners. Twelve corners with five sides are what closes the wall.',
    ],
    show: { scene: 'carboxysome' },
  },
  {
    title: 'Your turn',
    text: [
      'That was a tour through all thirty-six places. Go back to any of them, click whatever you like, and thin out the crowd under Crowding. At the end of the list, under Biochem, you can watch five reactions step by step.',
      'Everything you saw happens in you right now, thirty million times faster than here.',
    ],
    show: { scene: 'bacterium' },
    running: true,
  },
];
