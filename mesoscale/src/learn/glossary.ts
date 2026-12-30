export interface Entry {
  readonly id: string;
  readonly word: string;
  /** One plain sentence, for the note. */
  readonly short: string;
  /** For those who want to know more. Other words in it are written as [[id|text]]. */
  readonly more: string;
}

export const GLOSSARY: readonly Entry[] = [
  {
    id: 'nanometre',
    word: 'Nanometre (nm)',
    short: 'A millionth of a millimetre. A hair is about 80,000 of them wide.',
    more: 'An atom is a few tenths of a nanometre wide, a small [[protein]] about 4, a [[ribosome]] about 25, and a bacterium about 1,000 to 2,000. All pictures here have a bar that shows the scale.',
  },
  {
    id: 'molecule',
    word: 'Molecule',
    short: 'Atoms that hold together and act as one thing.',
    more: 'Water has three atoms in each molecule. The [[protein|proteins]] in these pictures have thousands, and a [[ribosome]] about 150,000 without its hydrogens. Single atoms are too small to be seen here, so each ball stands for about a hundred of them.',
  },
  {
    id: 'cell',
    word: 'Cell',
    short: 'The smallest thing that lives. You are made of some thirty trillion of them.',
    more: 'A bacterium is one small cell without inner rooms. Cells of animals and plants are ten to twenty times as wide, and have rooms with walls of their own, such as the [[nucleus]] and [[mitochondrion|mitochondria]].',
  },
  {
    id: 'cytoplasm',
    word: 'Cytoplasm',
    short:
      'Everything inside a cell but its [[nucleus]]: water, salt and a great crowd of molecules.',
    more: 'It is not a soup. A quarter to a third of a bacterium’s [[cell|cytoplasm]] is large molecules, packed closely enough that each is almost always touching another. Cells like ours hold rather less, and thread the room with filaments and [[membrane|membranes]].',
  },
  {
    id: 'protein',
    word: 'Protein',
    short: 'A chain of amino acids, folded into a shape that does a job.',
    more: 'Proteins do most of the work in a [[cell]]: they build, carry, cut, copy and pull. The shape decides what each can do. The order of its [[amino-acid|amino acids]] is written in a [[gene]].',
  },
  {
    id: 'amino-acid',
    word: 'Amino acid',
    short: 'The building block of proteins. There are twenty kinds.',
    more: 'A [[ribosome]] links them into a chain, about 15 to 20 each second in a bacterium. A typical [[protein]] has a few hundred.',
  },
  {
    id: 'enzyme',
    word: 'Enzyme',
    short: 'A protein that makes a chemical reaction go faster.',
    more: 'Without enzymes most reactions of life would take years. The molecules that an enzyme works on have to bump into it first, which is why it matters how fast things get about in the crowd.',
  },
  {
    id: 'dna',
    word: 'DNA',
    short: 'A very long molecule in which the cell’s instructions are written.',
    more: 'It has two strands, wound into a [[double-helix|double helix]]. The order of its four letters is what a [[gene]] says. The bacterium E. coli has 4.6 million pairs of letters, and you have 6 billion in nearly every cell.',
  },
  {
    id: 'double-helix',
    word: 'Double helix',
    short: 'The shape of DNA: two strands that wind around each other like a spiral staircase.',
    more: 'It is 2 nm wide and makes a full turn every ten to eleven pairs, or 3.6 nm. To copy a [[gene]], the two strands have to be opened for a moment.',
  },
  {
    id: 'gene',
    word: 'Gene',
    short: 'A piece of DNA that says how to make one thing, usually a protein.',
    more: 'To use a gene, a machine copies it into [[rna|RNA]], and [[ribosome|ribosomes]] read the copy. E. coli has about 4,300 genes for proteins, and you have about 20,000.',
  },
  {
    id: 'rna',
    word: 'RNA',
    short: 'A close relative of DNA. It carries messages and also builds machines.',
    more: 'The copy of a [[gene]] is messenger RNA. [[trna|Transfer RNA]] brings [[amino-acid|amino acids]], and most of a [[ribosome]] is RNA as well.',
  },
  {
    id: 'trna',
    word: 'Transfer RNA',
    short: 'A small RNA that brings an amino acid to the ribosome.',
    more: 'Its one end fits three letters of the message, and its other end holds the [[amino-acid|amino acid]] that these three letters stand for. That is how the letters of a [[gene]] become a [[protein]].',
  },
  {
    id: 'ribosome',
    word: 'Ribosome',
    short: 'The machine that builds proteins, in every living thing.',
    more: 'It reads messenger [[rna|RNA]] three letters at a time. Bacteria have ribosomes of 2.5 million daltons, and those of animals are nearly twice as heavy.',
  },
  {
    id: 'polysome',
    word: 'Polysome',
    short: 'Several ribosomes that read the same strand, one behind the other.',
    more: 'It is how one copy of a [[gene]] makes many proteins at the same time.',
  },
  {
    id: 'membrane',
    word: 'Membrane',
    short: 'A thin skin of fat-like molecules around a cell, or around a room in it.',
    more: 'It is a double layer of [[lipid|lipids]], about 4 nm thick. Water and salt can’t get through it well, so there are [[protein|proteins]] in it that act as gates and pumps.',
  },
  {
    id: 'lipid',
    word: 'Lipid',
    short: 'A fat-like molecule with a head that likes water and tails that don’t.',
    more: 'In water, lipids line up by themselves into a [[membrane]], with the tails hidden inside. Within their layer they drift about freely, like people in a crowd.',
  },
  {
    id: 'cell-wall',
    word: 'Cell wall',
    short: 'A net around a bacterium that keeps it from bursting.',
    more: 'It is made of sugar strands that are tied together by short pieces of [[protein]]. Animals have nothing like it. That is why medicines against it, such as penicillin, harm bacteria and not us.',
  },
  {
    id: 'gram',
    word: 'Gram-negative and Gram-positive',
    short: 'Two sorts of bacteria, told apart by a stain that shows which wall they have.',
    more: 'Hans Christian Gram found the stain in the 1880s. Gram-positive bacteria have a thick [[cell-wall|cell wall]] and turn violet. Gram-negative ones have a thin wall under a second [[membrane]] and turn pink. A few, such as the one that causes tuberculosis, fit neither sort well.',
  },
  {
    id: 'antibiotic',
    word: 'Antibiotic',
    short: 'A medicine that kills bacteria or stops them from growing.',
    more: 'It has to hit something that bacteria have and we don’t, such as the [[cell-wall|cell wall]], and it has to get there. Which one helps depends on the bacterium. Viruses have none of these targets, so antibiotics do nothing against a cold.',
  },
  {
    id: 'resistance',
    word: 'Resistance',
    short: 'When a medicine no longer works on a bacterium that it used to kill.',
    more: 'It is the bacterium that becomes resistant, and not the person. Each time an [[antibiotic]] is used, the few that withstand it are left over and multiply. That is why doctors don’t give one against a cold, where it couldn’t help anyway.',
  },
  {
    id: 'dendritic',
    word: 'Dendritic cell',
    short: 'A cell that collects samples of what is in the body, and shows them to T cells.',
    more: 'It has long arms, and its name means “like a tree”. When it has found something that looks like trouble, it travels to a lymph node and shows pieces of it there.',
  },
  {
    id: 't-cell',
    word: 'T cell',
    short: 'A cell of the defence that recognises pieces of proteins on other cells.',
    more: 'Helper T cells tell others what to do, such as [[b-cell|B cells]]. Killer T cells kill cells that have a virus inside. Each has its own receptor, so only very few fit a given piece. Those few multiply when they find it.',
  },
  {
    id: 'b-cell',
    word: 'B cell',
    short: 'A cell of the defence whose offspring make antibodies.',
    more: 'Each has its own receptor. When it grips something, and a helper [[t-cell|T cell]] agrees, the cell multiplies. Some of its offspring turn into plasma cells and pour out [[antibody|antibodies]]. Others stay as memory cells.',
  },
  {
    id: 'atp',
    word: 'ATP',
    short: 'The small molecule that carries energy to wherever a cell needs it.',
    more: 'You use up about your own weight in ATP every day, though you hold less than 100 grams at any time: each one is recharged hundreds of times. ATP is too small to be drawn here.',
  },
  {
    id: 'proton',
    word: 'Proton',
    short: 'The nucleus of a hydrogen atom. Cells use them like water behind a dam.',
    more: 'Pumps push them across a [[membrane]], and on their way back they turn the motor that makes [[atp|ATP]].',
  },
  {
    id: 'respiratory-chain',
    word: 'Respiratory chain',
    short: 'Machines that burn what is left of food, step by step, with the oxygen we breathe.',
    more: 'Electrons are handed from one machine to the next. Each step frees a little energy, which pumps [[proton|protons]] across the [[membrane]].',
  },
  {
    id: 'mitochondrion',
    word: 'Mitochondrion',
    short: 'A room in our cells where most of the ATP is made. Several are called mitochondria.',
    more: 'It was once a free bacterium, and still has a little [[dna|DNA]] of its own. Its inner [[membrane]] is folded, which makes room for more machines.',
  },
  {
    id: 'chloroplast',
    word: 'Chloroplast',
    short: 'The room in the cells of plants where light is turned into food.',
    more: 'Like the [[mitochondrion]], it was once a free bacterium. A cell in a leaf has dozens. Inside are stacks of green sacs, the [[thylakoid|thylakoids]].',
  },
  {
    id: 'thylakoid',
    word: 'Thylakoid',
    short: 'A flat green sac in a chloroplast. Its skin catches light.',
    more: 'They lie on top of each other in stacks, and sheets lead from one stack to the next. All of them together are one single [[membrane]], folded over and over.',
  },
  {
    id: 'chlorophyll',
    word: 'Chlorophyll',
    short: 'The green dye of plants. It catches light.',
    more: 'It takes in red and blue light and leaves the green, which is why leaves look the way they do. Each photosystem holds a hundred or more of them.',
  },
  {
    id: 'electron',
    word: 'Electron',
    short: 'A tiny charged part of an atom. Moving electrons are electricity.',
    more: 'Cells hand them from one [[protein]] to the next. With each step they lose some energy, and that is what drives the pumps for [[proton|protons]].',
  },
  {
    id: 'synapse',
    word: 'Synapse',
    short: 'The place where one nerve cell passes a message to the next.',
    more: 'You have over a hundred trillion of them. The message crosses a narrow gap as a cloud of [[messenger]] molecules.',
  },
  {
    id: 'messenger',
    word: 'Messenger',
    short: 'A small molecule that carries a signal from one nerve cell to another.',
    more: 'There are dozens of kinds. Glutamate excites the next cell, others calm it down. Many medicines and drugs act on them.',
  },
  {
    id: 'nucleoid',
    word: 'Nucleoid',
    short: 'The folded chromosome of a bacterium, with no wall around it.',
    more: 'A bacterium keeps its [[dna|DNA]] in a loose fold in the middle of the cell, held by small proteins. Nothing separates it from the rest: [[ribosome|ribosomes]] sit right against it, and read a [[gene]] while it is still being copied. Our own cells keep their DNA in a [[nucleus]] instead.',
  },
  {
    id: 'nucleus',
    word: 'Nucleus',
    short: 'The room in our cells that holds the DNA.',
    more: 'It has a double [[membrane]] with thousands of gates in it. Copies of [[gene|genes]] go out through them, and [[protein|proteins]] that handle DNA come in. Bacteria have no nucleus.',
  },
  {
    id: 'nucleosome',
    word: 'Nucleosome',
    short: 'Eight small proteins with DNA wound around them, like thread on a spool.',
    more: 'About 147 pairs of [[dna|DNA]] go nearly twice around each. You have some 30 million in every cell.',
  },
  {
    id: 'microtubule',
    word: 'Microtubule',
    short: 'A hollow tube, 25 nm wide, that serves as a beam and as a track.',
    more: 'It grows and shrinks at its ends within seconds. When a cell divides, tubes like this pull the [[dna|DNA]] apart.',
  },
  {
    id: 'tubulin',
    word: 'Tubulin',
    short: 'The protein that microtubules are made of. It comes in pairs.',
    more: 'Pairs join on to the end of a [[microtubule]] and fall off again. Two kinds, alpha and beta, make up each pair. A third kind, gamma, sits in the rings from which tubes grow.',
  },
  {
    id: 'centriole',
    word: 'Centriole',
    short: 'A small barrel of nine blades, about 230 nm wide.',
    more: 'Most of your cells have two. With the cloud of proteins around them they are the place that most [[microtubule|microtubules]] of many cells grow from. Each gets one new one at its side before the cell divides.',
  },
  {
    id: 'actin',
    word: 'Actin',
    short: 'A protein that forms thin fibres. They give a cell its shape and its pull.',
    more: 'It is one of the commonest [[protein|proteins]] in animals. In muscle, motors pull on actin fibres, and that is what moves you.',
  },
  {
    id: 'kinesin',
    word: 'Kinesin',
    short: 'A motor protein with two feet that walks along microtubules.',
    more: 'It takes steps of 8 nm and burns one [[atp|ATP]] for each. Most kinds walk away from the middle of the cell.',
  },
  {
    id: 'nanosecond',
    word: 'Nanosecond (ns)',
    short: 'A billionth of a second.',
    more: 'Light gets 30 centimetres far in it. A small [[protein]] in water gets about a nanometre far. What you see in one second here takes some tens of nanoseconds in a cell.',
  },
  {
    id: 'diffusion',
    word: 'Diffusion',
    short: 'How things spread because water keeps knocking them about at random.',
    more: 'It costs no energy and has no aim, yet over short distances it is fast: a small [[protein]] would cross a bacterium in a few hundredths of a second. For ten times the distance it needs a hundred times as long, and that is why large [[cell|cells]] need motors and tracks.',
  },
  {
    id: 'coefficient',
    word: 'Diffusion coefficient (D)',
    short: 'How fast something spreads. Twice the number: twice the area in the same time.',
    more: 'It is given in square micrometres per second. In water it follows from size alone (Stokes and Einstein found out how): a ball that is twice as wide spreads half as fast. A small [[protein]] has about 100 µm²/s in water.',
  },
  {
    id: 'msd',
    word: 'Mean squared distance',
    short: 'How far molecules got, squared, and then averaged over all of them.',
    more: 'On average, molecules that move at random stay where they were: as many go left as right. Squaring the distance first makes left and right count the same. In free [[diffusion]], this number grows in step with time.',
  },
  {
    id: 'alpha',
    word: 'Exponent α',
    short: 'Whether spreading keeps its pace. 1 is free; below 1, something holds it back.',
    more: 'The [[msd|mean squared distance]] grows like time to the power of α. In open water α is 1. In a crowd, a molecule moves freely until it meets its neighbours, so for a while α is lower. Once it has met many of them, α comes back to 1, only that everything is slower.',
  },
  {
    id: 'crowding',
    word: 'Crowding',
    short: 'How much of the space is filled by large molecules. In cells, a fifth to a third.',
    more: 'It slows molecules down, but it also pushes them together: what sticks to each other does so more easily in a crowd. Test tubes are usually a hundred times emptier than a [[cell]].',
  },
  {
    id: 'pdb',
    word: 'Protein Data Bank',
    short: 'A public library with the measured shapes of more than 200,000 molecules.',
    more: 'Each shape has a code of four characters, such as 4YBB. The shapes here come from it. They were rounded off, because single atoms would be too small to see.',
  },
  {
    id: 'virus',
    word: 'Virus',
    short: 'Instructions in a coat. It cannot do anything until it is inside a cell.',
    more: 'A [[virus]] is not a [[cell]]. It has no way to grow, to make [[atp|energy]] or to copy itself. What it does have is a [[genome]] and a few [[protein|proteins]], wrapped in a coat. When it gets into a cell, the cell reads those instructions and builds new viruses instead of what it meant to build.',
  },
  {
    id: 'genome',
    word: 'Genome',
    short: 'All of the instructions for making and running a living thing, or a virus.',
    more: 'Yours is [[dna]], about three billion letters long, in every [[cell]]. A coronavirus carries 30,000 letters of [[rna]] instead, which is enough for about thirty [[protein|proteins]]. Every [[gene]] is one piece of a genome.',
  },
  {
    id: 'antibody',
    word: 'Antibody',
    short: 'A protein your body makes that holds on to one shape and no other.',
    more: 'Your body keeps making new ones at random and then grows the few that fit something foreign well. That is what a vaccine does: it shows your body a shape, such as the spike of a [[virus]], so the right [[antibody|antibodies]] are ready before you meet it.',
  },
  {
    id: 'myosin',
    word: 'Myosin',
    short: 'The motor of muscle: a long tail with two heads that grip and pull.',
    more: 'Its tail is bundled with hundreds of others into a thick thread. Its heads pull on threads of [[actin]], and each pull uses up one [[atp|ATP]]. Other kinds of myosin carry loads inside of a [[cell]].',
  },
  {
    id: 'dynein',
    word: 'Dynein',
    short: 'A motor that walks along microtubules.',
    more: 'Some dyneins carry loads through the [[cell]], the other way from [[kinesin]]. Others are fixed in rows inside of hairs and the tails of sperm, and make them beat. Every step uses up [[atp|ATP]].',
  },
  {
    id: 'phage',
    word: 'Phage',
    short: 'A virus that attacks bacteria.',
    more: 'In full it is called a bacteriophage, an eater of bacteria. Each kind is choosy about its victim, which is why doctors try phages against bacteria that no medicine can kill. Like any [[virus]] it needs the machines of a [[cell]] to copy itself.',
  },
  {
    id: 'apoptosis',
    word: 'Apoptosis',
    short: 'The orderly death of a [[cell]] that takes itself apart.',
    more: 'It happens in you all the time, to cells that are damaged, old or no longer needed. The cell cuts up its own [[protein|proteins]] and [[dna|DNA]] and packs itself into small parcels, which its neighbours eat. Nothing spills out. Cells that no longer can do this may grow into cancer.',
  },
];

const BY_ID = new Map(GLOSSARY.map((entry) => [entry.id, entry]));

export const lookUp = (id: string): Entry | null => BY_ID.get(id) ?? null;

export type Piece = string | { readonly id: string; readonly text: string };

/** Text with [[id]] or [[id|words]] in it, in pieces. */
export function readText(text: string): Piece[] {
  return text
    .split(/(\[\[[^\]]+\]\])/)
    .filter(Boolean)
    .map((part) => {
      const found = /^\[\[([^\]|]+)(?:\|([^\]]+))?\]\]$/.exec(part);
      if (!found) return part;
      const id = found[1]!;
      return { id, text: found[2] ?? id.replaceAll('-', ' ') };
    });
}
