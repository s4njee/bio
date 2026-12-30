/**
 * What the card of a molecule says. Only the panel reads it, which loads later: the first page has no
 * room for so much text.
 */
export interface MoleculeText {
  /** What it is and does. [[Words]] explain themselves. */
  readonly text: string;
  /** Where the shape comes from, or how it was made. */
  readonly shape: string;
  /** Where the number of them comes from. */
  readonly number?: string;
}

const ROUGH = 'A rough number: no source was read for it.';
const STANDS =
  'Thousands of rarer proteins fill a real cell. This one is common, but here it also stands in for others of its size.';

/** By the id of the molecule. */
export const MOLECULE_TEXTS: Readonly<Record<string, MoleculeText>> = {
  ribosome70: {
    text: 'The machine that builds [[protein|proteins]]. It reads a strand of [[rna|RNA]] and links [[amino-acid|amino acids]] in the order that the strand says. It has a large and a small half, and is itself mostly RNA. A bacterium that grows fast has tens of thousands.',
    shape: 'PDB 4YBB, from E. coli',
    number: 'Estimated from RNA being a fifth of the dry mass, most of it in ribosomes.',
  },
  ribosome80: {
    text: 'Animals, plants and fungi have a larger [[ribosome]] than bacteria. The difference is why some antibiotics can stop the ribosomes of bacteria and leave ours alone.',
    shape: 'PDB 4V6X, from human cells',
    number: ROUGH,
  },
  trna: {
    text: 'A small piece of [[rna|RNA]], folded into the shape of an L. One end holds an [[amino-acid|amino acid]], and the other end reads three letters of the message. There are about ten for every [[ribosome]].',
    shape: 'PDB 1EHZ, from yeast',
    number: 'Estimated from RNA being a fifth of the dry mass, about 15 % of it transfer RNA.',
  },
  eftu: {
    text: 'It takes hold of a loaded [[trna|transfer RNA]] and brings it to a [[ribosome]]. It is one of the commonest proteins in a bacterium, because every amino acid of every protein needs a delivery.',
    shape: 'PDB 1EFC, from E. coli',
    number: 'BioNumbers: 60,000 to 90,000 for each cell.',
  },
  polymerase: {
    text: 'It holds [[dna|DNA]] like a claw, opens the [[double-helix|double helix]], and builds a strand of [[rna|RNA]] that says the same.',
    shape: 'PDB 4YG2, from E. coli',
    number: ROUGH,
  },
  groel: {
    text: 'A barrel of two rings with a lid. A [[protein]] that failed to fold goes in and gets a quiet place to try again, away from the crowd. Then the lid comes off.',
    shape: 'PDB 1AON, from E. coli',
    number: ROUGH,
  },
  adk: {
    text: `A small [[enzyme]] that keeps the cell’s energy carriers in balance. It closes over what it holds like a hand. ${STANDS}`,
    shape: 'PDB 4AKE, from E. coli',
    number: 'Chosen so that all proteins together fill as much as in a real cell.',
  },
  malate: {
    text: `An [[enzyme]] of two equal halves, for one of the steps in which cells take apart what is left of sugar. ${STANDS}`,
    shape: 'PDB 1MLD, from pig',
    number: 'Chosen so that all proteins together fill as much as in a real cell.',
  },
  citrate: {
    text: `The [[enzyme]] that starts the cycle in which cells burn what is left of sugar and fat. ${STANDS}`,
    shape: 'PDB 1CTS, from pig',
    number: 'Chosen so that all proteins together fill as much as in a real cell.',
  },
  pfk: {
    text: `The gate in the pathway that takes sugar apart: it slows down when the cell has energy enough. Four equal parts. ${STANDS}`,
    shape: 'PDB 1PFK, from E. coli',
    number: 'Chosen so that all proteins together fill as much as in a real cell.',
  },
  pyk: {
    text: `The last step in taking sugar apart, and one that gains the cell energy. Four equal parts. ${STANDS}`,
    shape: 'PDB 1PKY, from E. coli',
    number: 'Chosen so that all proteins together fill as much as in a real cell.',
  },
  lipid: {
    text: 'Small molecules with a head that likes water and two tails that don’t. In water they line up in two layers with the tails inside: a [[membrane]]. It is only about 4 nm thick, and yet it holds a cell together.',
    shape:
      'Drawn from the thickness of a membrane, about 4 nm. One is drawn for every two or three.',
  },
  sugar: {
    text: 'The outer layer of the outer [[membrane]] is made of lipids that carry long sugar chains. The chains keep out detergents and many antibiotics.',
    shape: 'Drawn as loose chains. Their length differs from strain to strain.',
  },
  wall: {
    text: 'One single molecule around the whole cell: sugar strands, tied together by short pieces of [[protein]]. It holds against the pressure from inside. Penicillin stops its repair, and the cell bursts.',
    shape: 'Drawn as a net from published distances: strands with a peptide about every nanometre.',
  },
  teichoic: {
    text: 'Long chains with a negative charge that only [[gram|Gram-positive]] bacteria have. Most are tied to the [[cell-wall|cell wall]], and some to a [[lipid]] in the [[membrane]] below. They help the cell to keep its shape and to divide.',
    shape: 'Drawn as loose chains. No structure shows how they lie.',
    number: ROUGH,
  },
  wallBuilder: {
    text: 'It strings sugars together to a strand and ties the strand to the [[cell-wall|cell wall]]. Penicillins fit into the place where it does the tying and never come out again. Without repair the wall gives way, and the cell bursts. That is why it is called a penicillin-binding protein.',
    shape:
      'PDB 5HL9, from E. coli, with ampicillin caught in it. The piece inside the cell is missing',
    number: ROUGH,
  },
  ampicillin: {
    text: 'A penicillin of about 350 daltons. It slips through the porins of an outer [[membrane]], so that it reaches the wall builders of [[gram|Gram-negative]] bacteria too. Many bacteria now make an enzyme that destroys it.',
    shape: 'PDB 5HL9, as it is when it is caught in the wall builder. Drawn from its atoms',
    number: 'Far more than in a patient, so that there is something to see.',
  },
  vancomycin: {
    text: 'It grips the building blocks of the [[cell-wall|cell wall]], so that they can’t be tied in. It weighs about 1,450 daltons, and the porins of an outer [[membrane]] let through about 600. So it does nothing to most [[gram|Gram-negative]] bacteria.',
    shape: 'PDB 1SHO. Drawn from its atoms',
    number: 'Far more than in a patient, so that there is something to see.',
  },
  colistin: {
    text: 'Also called polymyxin E. It sticks to the [[lipid|lipids]] that carry the sugar coat, pushes in between them, and then breaks the inner [[membrane]] as well. [[gram|Gram-positive]] bacteria have no such lipids, so it does as good as nothing to them.',
    shape:
      'PDB 5L3G, where it was caught on another protein and could hardly be seen, so its bends are a guess. Drawn from its atoms',
    number: 'Far more than in a patient, so that there is something to see.',
  },
  lactamase: {
    text: 'It grips a penicillin, opens the ring that the drug needs, and lets it go again. Then it takes the next. Its gene sits on small rings of [[dna|DNA]] that bacteria hand on to each other, and more than 170 variants of it are known.',
    shape: 'PDB 1FQG, from E. coli, caught with a penicillin in it',
    number: ROUGH,
  },
  cutAmpicillin: {
    text: 'One bond in the small ring has been cut. The drug worked because that ring snaps open inside of the wall builder and sticks to it. Now it has nothing left to stick with.',
    shape: 'PDB 5HL9. Drawn just like the whole one: at this size the cut can’t be seen',
    number: 'As many as there are whole ones on the other side.',
  },
  effluxPump: {
    text: 'Three kinds of [[protein]] make one pipe through both [[membrane|membranes]]. The motor at the bottom sits in the inner one. Its three alike parts take turns: one lets a drug in from the side, the next grips it, and the third pushes it up into the pipe. It runs on protons that flow back into the cell. It takes many sorts of drugs, and bile from your gut as well.',
    shape: 'PDB 5O66, from E. coli',
    number: ROUGH,
  },
  minocycline: {
    text: 'One of the tetracyclines, about 460 daltons. It sits on the small half of a bacterium’s [[ribosome]], where the next [[amino-acid|amino acid]] should come in. The usual tetracyclines are easy prey for pumps.',
    shape: 'PDB 4DX5, as it was caught inside of the pump. Drawn from its atoms',
    number: 'Far more than in a patient, so that there is something to see.',
  },
  ompf: {
    text: 'Three barrels side by side in the outer [[membrane]]. Sugar and salt fit through each, while larger molecules have to stay out.',
    shape: 'PDB 2OMF, from E. coli',
    number: ROUGH,
  },
  synthase: {
    text: 'A motor. Protons flow through the [[membrane]] and turn a ring in it. The ring turns a shaft, and the shaft makes the head on top press out [[atp|ATP]], the fuel of the cell.',
    shape: 'PDB 5T4O, from E. coli',
    number: ROUGH,
  },
  maltose: {
    text: 'It pulls malt sugar through the inner [[membrane]] and pays with [[atp|ATP]]. On top sits the protein that catches the sugar outside.',
    shape: 'PDB 2R6G, from E. coli',
    number: ROUGH,
  },
  mbp: {
    text: 'It drifts in the space between both [[membrane|membranes]], closes around malt sugar, and hands it to the importer. Here it also stands in for the many other proteins of that space.',
    shape: 'PDB 1ANF, from E. coli',
    number: ROUGH,
  },
  dna: {
    text: 'Two strands wound around each other, with the [[gene|genes]] written along them. It is only 2 nm wide. All of the DNA of this bacterium would be 1.6 mm long, about 800 times the cell.',
    shape: 'Built from the dimensions of the usual form: 0.34 nm and about 34° for each pair.',
  },
  copying: {
    text: 'It holds the [[dna|DNA]], opens about ten pairs of it, and builds [[rna|RNA]] along one strand: about 50 letters each second.',
    shape: 'PDB 6ALF, from E. coli',
  },
  mrna: {
    text: 'The copy of a [[gene]] that [[ribosome|ribosomes]] read. In bacteria they begin while it is still being written. After a few minutes it is taken apart again.',
    shape: 'Drawn as a loose chain of the right length. Its path is made up.',
  },
  polysome: {
    text: 'Many [[ribosome|ribosomes]] read the same strand of [[rna|RNA]], one behind the other. Those farther along have made more of their protein. A strand full of ribosomes is called a polysome.',
    shape: 'PDB 4YBB, from E. coli',
  },
  nascent: {
    text: 'The new [[protein]] comes out of the back of the [[ribosome]] as a loose chain, and begins to fold on the way.',
    shape: 'Drawn as a loose chain. Its path is made up.',
  },
  hu: {
    text: 'A small [[protein]] that sits on [[dna|DNA]] and bends it. Many of them help to pack the DNA into the cell.',
    shape: 'PDB 1HUE, from a relative of E. coli’s',
    number: ROUGH,
  },
  synthasePair: {
    text: 'In [[mitochondrion|mitochondria]], this motor comes in pairs whose heads point apart. Rows of pairs bend the [[membrane]] and make the sharp edge of the fold.',
    shape: 'PDB 6B8H, from yeast',
  },
  complex1: {
    text: 'The largest machine of the [[respiratory-chain|respiratory chain]], in the shape of an L. Electrons from food run down its arm, and that drives pumps in the [[membrane]].',
    shape: 'PDB 5LNK, from sheep',
    number: ROUGH,
  },
  complex3: {
    text: 'The middle of the [[respiratory-chain|respiratory chain]]. It hands electrons on to cytochrome c, one at a time.',
    shape: 'PDB 1BGY, from cow',
    number: ROUGH,
  },
  complex4: {
    text: 'The end of the [[respiratory-chain|respiratory chain]]. Here the oxygen that you breathe takes up electrons and becomes water. Cyanide blocks it.',
    shape: 'PDB 1OCC, from cow',
    number: ROUGH,
  },
  cytc: {
    text: 'A small [[protein]] with iron in it. It carries one electron at a time from complex III to complex IV.',
    shape: 'PDB 1HRC, from horse',
    number: ROUGH,
  },
  tubulin: {
    text: 'A tube, 25 nm wide, made of thousands of tubulin pairs in 13 strands. Cells use it as a beam, and as a track for motors. It has a direction, which the motors can feel.',
    shape: 'PDB 3JAL: one pair, repeated as in that structure',
  },
  actin: {
    text: 'Two strands of actin wound about each other, 7 nm wide. Fibres like this give a cell its shape and let it crawl. In muscles they are what the motors pull on.',
    shape: 'PDB 3J8I: one actin, repeated as in that structure',
  },
  arp: {
    text: 'Seven [[protein|proteins]] that sit on the side of an [[actin]] filament. Two of them, in the paler colour, look so much like actin that a new filament grows out of them, always at about 70° to the old one.',
    shape: 'PDB 7TPT: a branch of actin, from cattle',
  },
  capper: {
    text: 'It sits down on the growing end of an [[actin]] filament like a lid. So filaments stay short and stiff, and what is left of the loose actin goes to those that still push.',
    shape: 'PDB 1IZN, from chicken muscle. Which way round it sits is not drawn exactly.',
    number: ROUGH,
  },
  cofilin: {
    text: 'It takes hold of old [[actin]], twists it, and makes it brittle. Filaments break where a covered stretch ends. The pieces fall apart, and their actin is used again at the front.',
    shape: 'PDB 3J0S, where it sits on the filament',
  },
  looseActin: {
    text: 'One [[actin]], held by a small [[protein]] called profilin. That keeps it from joining other loose ones, but lets it join the growing end of a filament.',
    shape: 'PDB 2BTF, from cattle',
    number: ROUGH,
  },
  wave: {
    text: 'It sits under the skin of the cell and waits for a signal from outside. Then it wakes up the Arp2/3 complexes nearby. That is why branches grow at the front edge and not everywhere.',
    shape: 'PDB 3P8C, a human one. How it lies under the membrane is simplified.',
    number: ROUGH,
  },
  kinesin: {
    text: 'A motor with two feet and a long stalk. It walks along the tube in steps of 8 nm, and burns one [[atp|ATP]] for each. A step takes about a hundredth of a second. At the pace of this picture you would wait nearly four days for it.',
    shape: 'Feet: PDB 3J8Y, where they sit on the tube. The stalk is drawn from its length.',
  },
  dynein: {
    text: 'A motor that walks along a [[microtubule]] towards the middle of the cell. It is ten times as heavy as [[kinesin]]. Each one has two rings, and each ring stands on a long thin stalk with a small foot. Its steps are uneven, and now and then it steps back.',
    shape:
      'PDB 7Z8F, from human cells: two dyneins on one dynactin, as they were seen on a microtubule. The tube is not in the entry. Its place was worked out from the feet, with PDB 6RZB.',
  },
  dynactin: {
    text: 'Dynein hardly walks alone. This large helper holds two of them side by side. The yellow rod along it, an adaptor, ties them to what is carried.',
    shape: 'PDB 7Z8F: from the pig, with the adaptor BICDR1 of the mouse',
  },
  myosinV: {
    text: 'A motor that walks on [[actin]], for the last part of the way, near the skin of the cell. Its two legs are long and stiff, so it takes steps of 36 nm: four times as long as those of [[kinesin]].',
    shape:
      'Feet from PDB 7PLU, seen holding on to actin. Legs from PDB 2DFS, a folded myosin V: they fit on the feet within 0.13 nm. How the legs meet, and the thread to the parcel, are drawn.',
  },
  humanSynthase: {
    text: 'A motor that turns instead of walking. [[proton|Protons]] flow through its ring and turn it, and the shaft presses [[atp|ATP]] together in the head: one for each third of a turn. The three walkers burn that ATP.',
    shape: 'PDB 8H9S, from human mitochondria, without the protein that had stopped it',
  },
  vesicle: {
    text: 'A bubble of [[membrane]] in which cells send things from place to place. This one is 50 nm wide, about as small as they get. What it carries isn’t drawn. Cut away the front to look inside.',
    shape: 'Drawn as a double layer of lipids. The proteins in its skin are left out.',
  },
  aldolase: {
    text: `Splits a sugar in the middle. Four equal parts. ${STANDS}`,
    shape: 'PDB 1ALD, from human muscle',
    number: ROUGH,
  },
  hsp90: {
    text: 'A clamp of two halves that holds on to other [[protein|proteins]] while they take their final shape. It is among the commonest proteins of animal cells.',
    shape: 'PDB 2CG9, from yeast',
    number: ROUGH,
  },
  proteasome: {
    text: 'A barrel with blades inside. [[protein|Proteins]] that are marked as worn out are threaded in and cut to pieces.',
    shape: 'PDB 1RYP, from yeast',
    number: ROUGH,
  },
  pore: {
    text: 'One of the largest machines of our cells: about a thousand [[protein|proteins]] of some thirty kinds, eight times the same around a hole. A nucleus has thousands of them.',
    shape: 'PDB 7R5K, from human cells',
  },
  fg: {
    text: 'Chains of [[protein]] that never fold. They fill the hole like seaweed. Small molecules slip through. Large ones are held back, unless a carrier that the chains like takes them along.',
    shape: 'Drawn as loose chains: real ones have no fixed shape.',
  },
  importin: {
    text: 'A carrier shaped like a spring. It takes hold of a [[protein]] that belongs into the [[nucleus]] and passes through the chains in the gate with it.',
    shape: 'PDB 1QGK, from human cells',
    number: ROUGH,
  },
  importCargo: {
    text: 'A folded [[protein]] can enter the [[nucleus]] with help from a carrier such as importin.',
    shape: 'A schematic folded protein.',
  },
  ran: {
    text: 'A small switch. Inside the [[nucleus]] it is on, and outside it is off. That is how a carrier knows on which side to let go.',
    shape: 'PDB 1QG4, from dog',
    number: ROUGH,
  },
  nucleosome: {
    text: '[[dna|DNA]], wound nearly twice around eight small [[protein|proteins]]. Spools like this pack two metres of DNA into each of your cells.',
    shape: 'PDB 1AOI',
  },
  arm: {
    text: 'Long arms with a small double hand at the end. The hands hold on to the [[microtubule|tube]] near its end. A single one lets go easily, but each tube has many, so the chromosome stays on even while the tube falls apart under them.',
    shape:
      'PDB 8PPR for the foot and 2VE7 for the hands, both human. Between them the arm is too long to be in one entry, and drawn as a rod of about the right length.',
    number: ROUGH,
  },
  centromere: {
    text: 'Sixteen [[protein|proteins]] on a spool of a special kind. Only here can the arms sit down, so a chromosome is pulled at one place and not all along. If it had two such places it could be torn.',
    shape: 'PDB 7YWX, a human one with its spool',
    number: ROUGH,
  },
  cohesin: {
    text: 'A ring of [[protein|proteins]], wide enough for two threads of [[dna|DNA]]. It is closed around both copies when the DNA is copied, and keeps them together until every chromosome is held from both sides.',
    shape:
      'PDB 6WG3 for the lock and 2WD5 for the hinge. The two long arms between them are drawn from their length.',
    number: ROUGH,
  },
  separase: {
    text: 'Scissors for one single job. Another [[protein]] keeps them shut until the last chromosome is held from both sides. Then it is destroyed, and within minutes all rings are cut.',
    shape: 'PDB 7NJ1, a human one',
    number: ROUGH,
  },
  polymerase1: {
    text: 'Copies a [[gene]] into [[rna|RNA]]. This kind reads only one gene, the one for the RNA of [[ribosome|ribosomes]]. A cell that grows needs so many of them that this one gene keeps more than half of all copying busy.',
    shape: 'PDB 7OB9, a human one at work',
    number: ROUGH,
  },
  preRna: {
    text: 'One long [[rna|RNA]] with the parts for both halves of a [[ribosome]]. What is not needed is cut out later. It is folded and marked while its other end is still being made.',
    shape:
      'A crumpled thread, not from a structure. In truth it is many times longer and folded far more tightly.',
    number: ROUGH,
  },
  processome: {
    text: 'More than fifty [[protein|proteins]] that hold the first part of the [[rna|RNA]] in shape until it has folded, much like a scaffold around a new house. Its full name is small subunit processome. Then the RNA is cut, and the small half goes its own way.',
    shape: 'PDB 7MQ8, a human one',
    number: ROUGH,
  },
  preLarge: {
    text: 'The larger half of a [[ribosome]], with helpers still on it. It leaves for the gates of the [[nucleus]] and is finished only outside.',
    shape: 'PDB 6LSS, a human one',
    number: ROUGH,
  },
  preSmall: {
    text: 'The smaller half of a [[ribosome]]. A few helpers stay on it until it is outside of the [[nucleus]], so that it can’t start to work too early.',
    shape: 'PDB 6G18, a human one',
    number: ROUGH,
  },
  marker: {
    text: 'Carries a short [[rna|RNA]] of its own as a guide. Where the guide fits, one letter gets a small mark. The RNA of a human [[ribosome]] gets about two hundred such marks, and each kind of guide knows only one or two places.',
    shape: 'PDB 5GIN, from an archaeon. Ours are built alike.',
    number: ROUGH,
  },
  rotorRing: {
    text: 'A ring 45 nanometres wide, built from three kinds of [[protein]]. The pushers around it grip its upper rim. Its lower part listens: when enough messengers sit on it, the whole ring changes its shape, and the same push turns it the other way.',
    shape: 'PDB 8UOX, from Salmonella, in the shape for swimming',
    number: ROUGH,
  },
  shaft: {
    text: 'It carries the turning from the ring to the outside. At its lower end is a gate: all the parts of the tail were pushed out through it, one by one, through the hollow middle.',
    shape: 'PDB 7CGO, from Salmonella',
    number: ROUGH,
  },
  bearing: {
    text: 'Two rings that stay still while the shaft turns in them. One sits in the outer [[membrane]], the other in the [[cell-wall|wall]]. Hardly any space is left between ring and shaft, and yet the shaft turns with almost no friction.',
    shape: 'PDB 7CGO, from Salmonella',
    number: ROUGH,
  },
  hookPiece: {
    text: 'A bent tube of about 130 copies of one [[protein]]. It turns about its own bent middle, like the bendy part of a drinking straw rolled between two fingers. So the tail can point anywhere, whichever way the motor points.',
    shape: 'PDB 7CGO, from Salmonella. How it bends here was chosen.',
    number: ROUGH,
  },
  tailPiece: {
    text: 'A tube of one [[protein]], up to twenty thousand copies long. It is not a whip. It is a stiff corkscrew that is turned by its foot and screws the cell through the water. It grows at its far end.',
    shape: 'PDB 1UCU, from Salmonella, of a kind with a straight tail',
    number: ROUGH,
  },
  pusher: {
    text: 'Small wheels of five parts that turn about a pin. The pin is held by the [[cell-wall|wall]]. When [[proton|protons]] flow through into the cell, the wheel turns, and turns the ring as one gear turns another. When the tail is hard to turn, more of them join in.',
    shape:
      'PDB 8UCS, from Clostridium. The threads from the pin to the wall are not in it and were drawn.',
    number: ROUGH,
  },
  nose: {
    text: 'Long pins through the inner [[membrane]]. The upper end catches food between the two membranes. The lower end is 25 nanometres deeper, and there orange [[enzyme|enzymes]] wait for the sign. Thousands of them stand in a honeycomb, so that each feels what its neighbours feel. That makes the cell very sensitive.',
    shape:
      'PDB 6S1K for the lower end and 2D4U for the upper one, both from E. coli. The long rods between them were drawn.',
    number: ROUGH,
  },
  food: {
    text: 'Here an [[amino-acid]] such as serine. The bacterium doesn’t measure where there is more of it. It only compares now with a few seconds ago.',
    shape: 'Not from a structure, and drawn larger than it is, so that you can see it',
    number: ROUGH,
  },
  messengerY: {
    text: 'A small [[protein]] that swims about freely. While there is a red mark on it, it sticks to the ring of a motor. Another protein keeps wiping the marks off, so that the news is never more than a second old.',
    shape: 'PDB 3CHY, from E. coli',
    number: ROUGH,
  },
  phosphate: {
    text: 'One phosphorus atom with some oxygen, taken from [[atp|ATP]]. Cells of every kind use it as a switch on their [[protein|proteins]].',
    shape: 'One ball, larger than it is',
    number: ROUGH,
  },
  proton: {
    text: 'The bare core of a hydrogen atom. The cell pumps [[proton|protons]] out all the time, and they press to come back in. That is what the motor runs on, without any [[atp|ATP]].',
    shape: 'One ball, many times larger than it is',
    number: ROUGH,
  },
  replisome: {
    text: 'A ring runs along one strand of the [[dna|DNA]] and pushes the other one aside, so the double thread comes apart. Right behind it, in orange, sits the [[enzyme]] that builds a new partner for the strand in the ring. In your cells it copies some thirty pairs each second.',
    shape: 'PDB 7PFO, a human one. Its largest parts are only seen in part.',
    number: ROUGH,
  },
  newDna: {
    text: 'Each old strand gets a new partner. So both new threads are half old and half new. A strand can only be made in one direction, and the two old ones point opposite ways. That is why one is copied without a break and the other in short pieces.',
    shape: 'Drawn as a double helix with the measures of real DNA',
    number: ROUGH,
  },
  primer: {
    text: 'The makers of [[dna|DNA]] can’t begin. They can only go on from something. So another [[enzyme]] puts down a few letters of [[rna|RNA]] first. They are cut out later and replaced.',
    shape: 'Drawn like the DNA, a little thicker than it is',
    number: ROUGH,
  },
  starter: {
    text: 'It puts down the first letters of each piece on the lower strand, and then hands over to a faster [[enzyme]]. In one of your cells it does that some ten million times before the cell can divide.',
    shape: 'PDB 5EXR, a human one',
    number: ROUGH,
  },
  pieceMaker: {
    text: 'It runs away from the fork until it meets the piece before. Then it lets go, and a new one begins nearer to the fork. Each piece is about 200 letters long, just what goes on one spool.',
    shape: 'PDB 6TNY, a human one',
    number: ROUGH,
  },
  clampRing: {
    text: 'A ring that slides along the [[dna|DNA]] and holds the maker on to it. Without the ring the maker would fall off after a few letters. The ring also calls those that bring new spools.',
    shape: 'PDB 6TNY, a human one',
    number: ROUGH,
  },
  coverSingle: {
    text: 'A single strand of [[dna|DNA]] sticks to itself and is easily cut. So it is covered at once, and set free again just before it is copied.',
    shape: 'PDB 4GOP, from a fungus',
    number: ROUGH,
  },
  spool: {
    text: 'Eight [[protein|proteins]] on which the [[dna|DNA]] is wound almost twice. The machine can’t get by, so each spool comes off before it and is handed on to one of the new threads. Spools carry small marks that say which genes are in use. That is how such notes reach both new cells.',
    shape: 'PDB 1AOI, without its DNA',
    number: ROUGH,
  },
  newSpool: {
    text: 'After copying there is twice as much [[dna|DNA]], so half of all spools must be new. The cell makes them while it copies, and stops when it is done.',
    shape: 'PDB 1AOI, without its DNA',
    number: ROUGH,
  },
  spoolBringer: {
    text: 'Spools stick to any [[dna|DNA]] they meet, and to each other. So they never swim alone: this [[protein]] brings them to where a clamp shows that the DNA is new.',
    shape: 'PDB 7Y5U, a human one',
    number: ROUGH,
  },
  holderOne: {
    text: 'Nearly every cell of your body holds these out. In the groove lies, in red, a short piece of a [[protein]] that the cell has just made. If a [[virus]] is at work inside, some of the pieces are from the virus. So the cell can’t hide it.',
    shape:
      'PDB 1AO7, with a piece of a virus. The piece is drawn thicker than it is, and the foot as a rod',
    number: ROUGH,
  },
  grip: {
    text: 'It is folded up on a resting [[t-cell|T cell]]. When the cell has found something, it straightens and holds on. Many of them make a ring, and the ring keeps the poison in: next to it, other cells stay unharmed.',
    shape: 'PDB 5E6S for the head. The two legs were drawn.',
    number: ROUGH,
  },
  gripHeld: {
    text: 'Five beads on a string, in the skin of the other cell. When something is wrong, for example a [[virus]], cells put out many more of them.',
    shape:
      'PDB 1P53 for the lower three beads and 1IC1 for the upper two, set on top of each other',
    number: ROUGH,
  },
  perforin: {
    text: 'Kept in bags, where it does no harm. When it is let out it settles on the [[membrane]] of the other cell. About twenty-two of them line up in a ring, and then each pushes a hairpin down through the membrane. What is left is a hole fourteen nanometres wide, wide enough for a [[protein]].',
    shape: 'PDB 3NSJ, from a mouse, before, and 7PAG in the ring',
    number: ROUGH,
  },
  granzyme: {
    text: 'An [[enzyme]] that cuts [[protein|proteins]], but only at a few places in a few of them. It doesn’t tear the cell to pieces. It wakes the cell’s own machines for a tidy death.',
    shape: 'PDB 1IAU, a human one',
    number: ROUGH,
  },
  caspase: {
    text: 'Every one of your cells carries it, asleep. One cut wakes it, shown here in yellow. Then it cuts hundreds of kinds of [[protein|proteins]], and wakes more of its own kind. The cell packs itself into small parcels, which others eat, and the [[virus]] in it is gone.',
    shape: 'PDB 1I3O, the human one, awake. Asleep it looks a little different.',
    number: ROUGH,
  },
  apaf: {
    text: 'An arm that waits folded up in every one of your cells. Two blades at its end close on one cytochrome c. Then it unfolds and takes its place in a wheel of seven. The small cyan heads catch the starters.',
    shape:
      'PDB 5JUY, the human one in the wheel. Folded up as in 3SFZ, from mouse, with the head from 1Z6T.',
    number: ROUGH,
  },
  caspase9: {
    text: 'It has a small head and a working half, tied together by a loose thread. The head sits down on the wheel. Two working halves then find each other and begin to cut. They wake caspase-3, which does the rest. Away from the wheel it hardly works.',
    shape:
      'PDB 5JUY for the head and 1JXQ for the working half, both human. The thread is drawn by hand.',
    number: ROUGH,
  },
  thylakoid: {
    text: 'The [[membrane]] of a [[thylakoid]]. The green of a leaf is not in it: the [[chlorophyll]] sits in the machines that it holds. It is tight, so that [[proton|protons]] pumped to the inside can only leave through the motors.',
    shape: 'Drawn as a double layer of lipids. One stands for about seven.',
  },
  photosystem2: {
    text: 'It catches light and uses it to tear water apart. The oxygen that is left over is what you breathe. The pale green parts around it are antennas full of [[chlorophyll]], and the yellow ones, inside the sac, are where the water is split.',
    shape: 'PDB 5XNL, from pea',
    number:
      'As many for the area as in spinach, or nearly: 1,415 in a square micrometre (Wietrzynski and others 2025).',
  },
  photosystem1: {
    text: 'The second machine that catches light. It gives [[electron|electrons]] another push, enough to make sugar with later. It sticks out too far to fit between sacs that are pressed together, so it is only found where they are open.',
    shape: 'PDB 4XK8, from pea',
    number: ROUGH,
  },
  cytochromeB6f: {
    text: 'It stands between both machines that catch light. It passes [[electron|electrons]] on from one to the other, and uses what they lose on the way to pump [[proton|protons]] into the sac.',
    shape: 'PDB 6RQF, from spinach',
    number:
      'In the stack, as many for the area as in spinach: 446 in a square micrometre (Wietrzynski and others 2025). Elsewhere a rough number.',
  },
  synthaseLeaf: {
    text: 'The same motor as in your [[mitochondrion|mitochondria]], turned by [[proton|protons]] that flow out of the sac. Its head is too tall for the gaps in the stack.',
    shape: 'PDB 6FKF, from spinach',
    number: ROUGH,
  },
  plastocyanin: {
    text: 'A small [[protein]] with an atom of copper that makes it blue. It carries [[electron|electrons]] through the inside of the sac, one at a time.',
    shape: 'PDB 1AG6, from spinach',
    number: ROUGH,
  },
  rubisco: {
    text: 'It takes carbon dioxide out of the air and ties it to a sugar. Nearly everything that you eat has been through it. It is slow, only a few times a second, so leaves are packed with it.',
    shape: 'PDB 8RUC, from spinach',
    number:
      'About 0.5 mM, from 4 mM of working places in spinach (BioNumbers 105122) and eight in each.',
  },
  plastoglobule: {
    text: 'A drop of oil with a single layer of [[lipid|lipids]] around it, a plastoglobule. It stores fats and vitamins, among them vitamin E. They sit against the green sacs.',
    shape: 'Drawn as a ball of lipids. The proteins on it are left out.',
  },
  outerSkin: {
    text: 'The outer [[membrane]] of a [[mitochondrion]]. It is full of small holes, so whatever is smaller than a [[protein]] goes through it freely. The inner one is tight.',
    shape: 'Drawn as a double layer of lipids. One stands for about ten.',
  },
  porin: {
    text: 'A barrel, open at both ends, in the outer skin of the [[mitochondrion]]. New [[atp|ATP]] leaves through it, and used ATP comes back.',
    shape: 'PDB 2JK4, from human cells',
    number: ROUGH,
  },
  tom: {
    text: 'Nearly all [[protein|proteins]] of a [[mitochondrion]] are made outside of it. They are threaded in through this gate, as chains that have not folded yet.',
    shape: 'PDB 7CK6, from human cells',
    number: ROUGH,
  },
  vatpase: {
    text: 'It burns [[atp|ATP]] to pump [[proton|protons]] into the bubble. When they flow back out, they pull the [[messenger]] in. One is enough for each bubble.',
    shape: 'PDB 6WM2, from human cells',
    number: 'One on each bubble (Takamori and others 2006, BioNumbers 102774).',
  },
  hooks: {
    text: 'Short loose chains, called synaptobrevin. When a bubble comes near the skin of the cell, they wind up with their partners there and pull both together.',
    shape: 'Drawn as loose chains: they only take a shape when they meet their partners.',
    number: ROUGH,
  },
  snare: {
    text: 'Four chains wound into a rope. One belongs to the bubble and three to the skin of the cell. As they wind up, they pull both together until they become one. Botox works by cutting these chains.',
    shape: 'PDB 1SFC, from rat',
    number: 'Six for each bubble that waits at the skin. How many it takes is still debated.',
  },
  calcium: {
    text: 'It opens when the electric pulse of the nerve arrives, and lets calcium into the cell. That is the signal for the bubbles to open, less than a thousandth of a second later.',
    shape: 'PDB 5GJV, from rabbit muscle. Nerves have close relatives of it.',
    number: ROUGH,
  },
  ampa: {
    text: 'It reaches far into the gap. When it catches the [[messenger]], a hole through its middle opens for a few thousandths of a second. Salt streams in, and that is the start of a new electric pulse.',
    shape: 'PDB 3KG2, from rat',
    number: ROUGH,
  },
  messenger: {
    text: 'The small [[messenger]] molecule that most nerve cells of your brain use. It is the same as what makes soup taste savoury. A bubble holds a few thousand.',
    shape: 'Drawn as balls, twice as wide as it is, and fewer than there are.',
  },
  scaffold: {
    text: 'A dense mesh of [[protein|proteins]] under the skin of the receiving cell. It keeps the receptors right across from where the bubbles open. When you learn something, it grows.',
    shape: 'Drawn as loose chains: how it is built is not known well.',
  },
  spike: {
    text: 'Three copies of one [[protein]], standing out of the skin of the [[virus]]. The orange part reaches out and holds on to a protein on the skin of a cell. The rest then folds up and pulls both [[membrane|membranes]] together, so that the [[genome]] can go in. This is the part that most [[antibody|antibodies]] are made against.',
    shape:
      'PDB 6VXX, the shut form of the outer part. It leans on a stalk that is too bendy to be seen, drawn here as a rod.',
    number:
      'Counts from pictures of real ones run from about 20 to 50 on a virion. 36 are here, half of them cut away in view.',
  },
  stalk: {
    text: 'The stalk that a spike stands on. It bends in three places, so that the head above it sways and can meet a cell at any angle. No structure holds it still enough to be seen, so it is drawn as a plain rod.',
    shape: 'Made up: a rod as long as the gap between the membrane and the part that is known.',
  },
  mProtein: {
    text: 'The most common protein of the [[virus]]. Two of them sit together and bend the [[membrane]], and they pull the other parts into place as a new virus buds out of a cell. Most of each one lies under the skin, on the inside.',
    shape:
      'PDB 7VGR, the long form of the pair. The entry also holds a piece of an antibody, which is left out.',
    number: 'A rough number: about a thousand on a whole virion.',
  },
  eProtein: {
    text: 'Five small [[protein|proteins]] side by side, with a hole down the middle that lets [[proton|protons]] through. There are only a few on each [[virus]], but without them it buds badly.',
    shape: 'PDB 7K3G: only the part that crosses the membrane is known.',
    number: 'A rough number: about twenty on a whole virion.',
  },
  rnp: {
    text: 'The [[genome]], wound around the [[protein]] that packs it away. About 38 bundles fill a virus, each about 14 nm across, lying against the inside of the skin. Together they hold one strand 30,000 letters long.',
    shape:
      'Made up: ten lobes in two rings, with the strand wound around them. Only its size and round shape are measured.',
    number: '38 bundles on a virion, give or take 10.',
  },
  genome: {
    text: 'One strand, about 30,000 letters long: everything the [[virus]] carries. A cell reads it as it would read its own [[messenger|messages]], and builds the parts of new viruses from it. Here it runs from bundle to bundle.',
    shape:
      'Made up: the lengths between the bundles are drawn as a thread. Where they run is not known.',
  },
  coat: {
    text: 'The skin of the [[virus]] is a [[membrane]], and it is stolen: the virus buds out of a cell wrapped in a piece of that cell. This is why soap works on it. Soap takes a membrane apart, and the virus falls to pieces.',
    shape: 'Drawn as a double layer of lipids. One stands for about seven.',
  },
  drop: {
    text: 'A few kinds of fat, with strands of [[messenger|messenger RNA]] wound up inside. Bare RNA would be cut to pieces before it got to a cell, and it couldn’t get through the [[membrane]]. Cells take in the drop as they take in other fats. The short threads on the outside keep drops from sticking together.',
    shape:
      'Drawn, 60 nm wide, cut through its middle. Measured ones are mostly 50 to 100 nm wide. The windings are made up',
    number:
      'In one study most drops that held any strands held two, as drawn here. Many are empty.',
  },
  message: {
    text: 'About 4,300 letters, which spell the spike and nothing else of the [[virus]]. One of the four letters has been changed a little, so that the cell doesn’t take the strand for an attack. It is used for a while and then taken apart, like every [[messenger|message]] in a cell.',
    shape: 'Drawn as a short loose chain. Its path is made up',
  },
  vaccineSpike: {
    text: 'The same [[protein]] as on the virus, with two of its building blocks swapped so that it stays in the shape it has before it grips a cell. That is the shape that good [[antibody|antibodies]] fit. One of its three orange parts reaches up here.',
    shape:
      'PDB 7L7K, made from the message of a real vaccine (BNT162b2). It stands on a stalk that is too bendy to be seen, drawn here as a rod',
    number: ROUGH,
  },
  parcel: {
    text: 'A bubble of [[membrane]]. When it runs into the skin of the cell, its own skin becomes a part of it, and what was inside is outside. So the spike, which hung inwards, now stands outwards.',
    shape: 'Drawn as a double layer of lipids, cut through its middle',
  },
  receptor: {
    text: 'It stands on many cells of the nose, lungs and gut, where it cuts a small hormone that raises blood pressure. The [[virus]] has a spike that happens to fit it. An [[antibody]] on the spike gets in the way.',
    shape: 'PDB 6M17, a pair of them from human cells, without the protein that sits between them',
    number: ROUGH,
  },
  cathepsin: {
    text: 'One of several [[enzyme|enzymes]] that work in the bubbles of a cell where things are taken apart. They cut whatever [[protein]] comes in, from a virus or from the body itself. Most of it is cut on until nothing is left. Pieces that sit in a holder are safe.',
    shape: 'PDB 1GLO, from human cells',
    number: ROUGH,
  },
  holder: {
    text: 'A hand with a groove, and in the groove, in red, a piece of [[protein]] about fifteen building blocks long. It shows [[t-cell|T cells]] what a cell has taken in. People differ in these holders more than in almost any other protein, so each of us shows other pieces. That is one reason why some transplants are rejected.',
    shape:
      'PDB 3T0E, with a piece of a human nerve protein instead of the spike. The piece is drawn a little thicker than it is. The feet are too bendy to be seen, and drawn as rods',
    number: ROUGH,
  },
  tReceptor: {
    text: 'Every [[t-cell|T cell]] has its own, put together by chance, and nearly all of the copies on one cell are alike. It fits only a few pieces, and only in a holder. The pale parts pass the news on into the cell.',
    shape: 'PDB 6JXR, the whole receptor from a human T cell',
    number: ROUGH,
  },
  secondHand: {
    text: 'It holds on to the side of the same holder, away from the piece. Only helper [[t-cell|T cells]] and a few others have it. HIV uses it to get into these cells, which is why it harms the defence so much.',
    shape: 'PDB 3T0E, caught together with the holder and the receptor. Its foot is drawn as a rod',
    number: ROUGH,
  },
  bReceptor: {
    text: 'Every [[b-cell|B cell]] has its own, put together by chance. It grips a whole [[protein]] by its shape, without any holder. The yellow parts pass the news on into the cell. Later the offspring of the cell make the same thing without feet, and let it go: an [[antibody]].',
    shape:
      'PDB 7XQ8, a whole one of the kind IgM, from human cells. It was made to fit something else',
    number: ROUGH,
  },
  goAhead: {
    text: 'The yellow part, CD40L, appears on a helper [[t-cell|T cell]] that has recognised its piece. The orange part, CD40, is what the [[b-cell|B cell]] hears it with. People who are born without it make hardly any good [[antibody|antibodies]].',
    shape: 'PDB 3QD6, the outer parts of both. The rest is drawn as rods',
    number: ROUGH,
  },
  antibody: {
    text: 'Your body makes these after an illness or a vaccine. Each has two arms that fit one shape and no other. When they hold a spike, the [[virus]] can no longer take hold of a cell, and what they mark is cleared away.',
    shape: 'PDB 1IGT, a whole one from a mouse.',
    number: 'A rough number. Blood holds far more of them than the fluid of an airway does.',
  },
  lysozyme: {
    text: 'A small [[enzyme]] in tears, in spit and in the fluid of an airway. It cuts the sugar net that holds a bacterium together, and the bacterium bursts. Against a [[virus]] it can do nothing: there is no net to cut.',
    shape: 'PDB 1REX, from a person.',
    number: 'A rough number: it is one of the most common proteins in the fluid of an airway.',
  },
  albumin: {
    text: 'The most common [[protein]] in blood, and it leaks into the fluid that lines an airway. It carries fats, salts and medicines about, and it holds water where the body needs it.',
    shape: 'PDB 1AO6, from a person.',
    number:
      'A rough number, in blood too. The fluid of an airway holds only a small part of what blood does.',
  },
  pulling: {
    text: 'Each [[myosin]] has two heads. A head grips a thin thread, bends, and drags it along by about ten nanometres; then a molecule of [[atp|ATP]] makes it let go. Billions of them together lift your arm, or squeeze your heart.',
    shape: 'PDB 7NEP, seen inside muscle of a mouse. The necks are drawn as threads.',
    number:
      'Counted in pairs. In life only some heads pull at any time; how many are drawn is a rough choice.',
  },
  resting: {
    text: 'The same heads, folded back on their own thread. Like this they use hardly any [[atp|energy]]. A heart keeps many of them in reserve, for when it has to beat harder.',
    shape: 'PDB 8G4L, from a human heart',
    number:
      'Counted in pairs: nine for every 43 nm of thread, as in the structure, less those that pull.',
  },
  neck: {
    text: 'A thin, bendy stretch between the heads of a [[myosin]] and its tail. It lets the heads swing out to a thin thread.',
    shape: 'Drawn as a thread: it is too loose to be seen in a structure.',
  },
  thickThread: {
    text: 'The long tails of hundreds of [[myosin]] molecules, bundled into a cable. The heads stick out of it on all sides.',
    shape: 'PDB 8G4L, from a human heart. A stretch of 43 nm, repeated.',
  },
  titin: {
    text: 'One chain of titin is about a thousandth of a millimetre long. It runs along the thick thread as a ruler, and beyond the end of it as a spring that pulls a stretched muscle back.',
    shape: 'PDB 8G4L, from a human heart. Only the stretch along the thick thread.',
    number: 'Six chains along each thread, as in the structure.',
  },
  bindingC: {
    text: 'It lies across the resting heads and keeps them down until they are needed. Faults in its [[gene]] are among the commonest causes of a heart muscle that grows too thick.',
    shape: 'PDB 8G4L, from a human heart. Its other end is too loose to be seen.',
  },
  thinThread: {
    text: 'Two strings of [[protein|actin]], wound around each other. The heads drag these threads inwards between the thick ones, and that is all that a muscle does: the threads slide, and neither gets shorter.',
    shape: 'PDB 7UTI, from a human heart. A stretch of 38 nm, repeated.',
  },
  tropomyosin: {
    text: 'A thin rope along the thin thread. At rest it lies over the places that the heads would grip. When it rolls aside, they can take hold.',
    shape: 'PDB 7UTI, from a human heart',
  },
  troponin: {
    text: 'It feels calcium. With every heartbeat calcium floods in, troponin moves the rope aside, and the heads pull. After a heart attack troponin leaks into the blood, which is how doctors know.',
    shape: 'PDB 7UTI, from a human heart',
    number: 'Two for every 38 nm of thread.',
  },
  myoglobin: {
    text: 'It holds a little store of oxygen, and makes meat red.',
    shape: 'PDB 3RGK, from a person',
    number: ROUGH,
  },
  creatineKinase: {
    text: 'An [[enzyme]] that makes used [[atp|ATP]] new again within a thousandth of a second, from a store called creatine phosphate. It is why some people who train take creatine.',
    shape: 'PDB 1I0E, from human muscle',
    number: ROUGH,
  },
  doublet: {
    text: 'Two [[microtubule|microtubules]] that share a wall: a whole one, blue, and another one built onto its side, green. Nine of these stand in a ring. They run the whole length of the hair.',
    shape: 'PDB 8J07, from the airway of a person. A stretch of 96 nm, repeated.',
  },
  tripleTube: {
    text: 'Three [[microtubule|tubes]] side by side: a whole one of 13 strands, blue, and two that share a wall with it, of 10 strands each. Nine blades make a [[centriole]]. Unlike other tubes in the cell, these hardly ever fall apart.',
    shape:
      'The first two tubes: PDB 8J07, from the airway of a person. The third is a copy of the second, laid on it in the same way',
  },
  bladeTie: {
    text: 'It runs from the third tube of one blade to the first tube of the next. Which proteins it is made of is not fully known.',
    shape: 'Drawn by hand. Only its ends are in the right places.',
  },
  seedRing: {
    text: 'Fourteen copies of gamma-tubulin on a ring of helpers. The ring has the width of a [[microtubule]], so [[tubulin]] can join it at once and doesn’t have to make a start by itself. It stays at the foot of the tube.',
    shape: 'PDB 6V6S, from human cells',
    number: ROUGH,
  },
  cartwheel: {
    text: 'A stack of rings with nine spokes, made of a protein called SAS-6. Two rings share each spoke. A new [[centriole]] is built around it, which is why there are nine blades and not eight or ten. Our cells take the wheel away once the blades hold by themselves.',
    shape:
      'The rings: PDB 9ZMK, from Trichonympha, which lives in termites. The outer part of the spokes is drawn, with its two knots where they were measured in algae',
  },
  cloud: {
    text: 'Scientists call it the pericentriolar material. It is a dense web of many long [[protein|proteins]] that holds the seeds in place. It grows before the cell divides, when more tubes are needed.',
    shape: 'Drawn by hand as loose threads, and much thinner than it is.',
  },
  filling: {
    text: 'More than thirty kinds of [[protein]] line the double tubes from within. The hair bends about ten times in every second, for years; without them the tubes would crack.',
    shape: 'PDB 8J07, from the airway of a person',
  },
  outerArm: {
    text: 'Each motor stands on one double tube and pushes against the next. Because all of the tubes are tied together, they cannot slide apart, so the hair bends. These outer ones give the stroke its strength.',
    shape: 'PDB 8J07, from the airway of a person',
    number:
      'Four for every 96 nm of a double tube, as in the structure. They are drawn as one piece.',
  },
  innerArm: {
    text: 'Seven different motors on the inner side. They decide how the hair bends: a stiff, quick stroke forward, and a soft, curled one back.',
    shape: 'PDB 8J07, from the airway of a person',
    number:
      'Seven for every 96 nm of a double tube, as in the structure. They are drawn as one piece.',
  },
  spoke: {
    text: 'They reach from each double tube to the pair in the middle, as in a wheel. It is thought that the pair pushes on them to tell the motors when it is their turn.',
    shape: 'PDB 8J07, from the airway of a person',
    number: 'Three for every 96 nm of a double tube.',
  },
  tie: {
    text: 'Springy ties between neighbours turn sliding into bending. Others are rulers: they measure out 96 nm and tell each motor where to sit.',
    shape: 'PDB 8J07, from the airway of a person',
  },
  centralPair: {
    text: 'Two ordinary [[microtubule|microtubules]]. They set the direction in which the hair beats. Hairs that lack them do not sweep well, or do not move at all.',
    shape: 'PDB 9IJJ, from the sperm of a mouse. A stretch of 32 nm, repeated.',
  },
  pairArms: {
    text: 'About forty kinds of [[protein]] stick out of the pair in the middle, to a different length on each side. That is how the spokes can tell one side from the other.',
    shape: 'PDB 9IJJ, from the sperm of a mouse',
  },
  hairSkin: {
    text: 'The hair is a part of its cell, so the skin of the cell covers it too. It is a [[membrane]] like any other.',
    shape:
      'Drawn from its known thickness, with larger lipids than in life. How far it is from the tubes is a rough choice.',
  },
  phageHead: {
    text: 'A shell of 930 copies of one [[protein]], closed at the corners by another. It is packed so tightly with [[dna|DNA]] that the pressure inside is many times that in a car tyre.',
    shape: 'PDB 7VS5, the head of phage T4',
  },
  phageDna: {
    text: 'About 170,000 letters of [[dna|DNA]]: 57 micrometres, wound up in a head 0.1 micrometres long. Once the way is open it shoots into the cell in less than a minute.',
    shape: 'Drawn as a thread 2 nm wide, wound in layers. How it really winds is still debated.',
  },
  phageNeck: {
    text: 'A stack of rings with a gate in it. It keeps the [[dna|DNA]] in until the tail has done its work.',
    shape:
      'PDB 9MKB, the neck and tail of phage T4. The pale parts are where its whiskers begin. The rest of them, too loose to be seen, is left out.',
  },
  sheath: {
    text: 'A sleeve of 138 copies of one [[protein]], built like a stretched spring. When the plate below it opens, the sleeve snaps to less than half its length and gets thicker, and drives the tube inside it through the skin of the cell.',
    shape: 'PDB 9MKB when it is stretched, and 9X3P when it has snapped',
  },
  tailTube: {
    text: 'A stiff, hollow needle. The [[dna|DNA]] passes through it, one double helix at a time.',
    shape: 'PDB 9MKB, the neck and tail of phage T4',
  },
  plate: {
    text: 'A machine of more than a hundred proteins at the end of the tail. When the legs have found the right cell, it opens from a dome into a flat star. That is the trigger.',
    shape: 'PDB 9MKB as a dome, and 5IV7 as a star',
  },
  longFibre: {
    text: 'Six thin legs with a knee, each 145 nm long. Their tips hold on only to certain molecules on the skin of certain bacteria. This is why a phage that kills one kind leaves all others alone, and us too.',
    shape: 'Drawn as rods from their measured length and width, 145 nm by 4 nm.',
    number: 'Six on each phage.',
  },
  shortFibre: {
    text: 'Once a few legs hold on, six short pins fold out from under the plate and grip the skin for good.',
    shape: 'Drawn as rods. How they stand is a rough choice.',
    number: 'Six on each phage.',
  },
  rhodopsin: {
    text: 'A [[protein]] with a small molecule made from vitamin A inside of it. When light hits that molecule, it changes from bent to straight, and the protein around it changes too. That is the first step of seeing. It gives the back of the eye a purple tint, and bleaches in bright light.',
    shape: 'PDB 6OFJ, a pair of them from the rods of a cow',
    number:
      'Nearly 30,000 in each square micrometre of a disc: a rough number, no source was read for it.',
  },
  litRhodopsin: {
    text: 'This one has caught a single bit of light, and has opened on the outside of the disc. Within a second it sets off dozens of transducins, one after another.',
    shape: 'PDB 6OYA, with transducin on it',
  },
  transducin: {
    text: 'It waits on the face of the disc until it finds a rhodopsin that has caught light. Then it splits in two, and one part goes on to wake the enzyme that ends the signal of the dark.',
    shape: 'PDB 6OYA, held by a rhodopsin. The free ones are drawn in the same pose.',
    number: 'About one for every ten rhodopsins: a rough number, no source was read for it.',
  },
  pde6: {
    text: 'An [[enzyme]] that destroys the messenger that keeps the gates of the cell open. Once awake, it destroys more than a thousand in a second. It is just long enough to bridge the gap between two discs, and may hold them apart too.',
    shape: 'PDB 8UGB, from the rods of a cow',
    number:
      'As many as there are bridges between discs in pictures of the eye of a mouse: 920 in a square micrometre. That they are PDE6 is likely, but not proven.',
  },
  rimPair: {
    text: 'A [[membrane]] does not like to bend this sharply. Three rows of these pairs run around every disc and force it to. Where they fail, discs fall apart, and people slowly go blind.',
    shape: 'PDB 7ZW1, from people. Their order in the rim follows pictures of the eye of a mouse.',
  },
  rimTie: {
    text: 'Pictures of real rods show short threads that tie the edge of each disc to the next one. What they are made of is not known for certain: probably a protein called GARP2.',
    shape: 'Drawn as rods of the length of the gap. How many there are is rough.',
  },
  rodIon: {
    text: 'Sodium and calcium ions enter through open channels. As light closes the channels, the inward current falls.',
    shape: 'Enlarged dots show the direction of flow.',
  },
  rodChannel: {
    text: 'In the dark it is open, and charged atoms of sodium and calcium stream into the cell. Light makes it close. So your eye sends its signal by going quiet.',
    shape: 'PDB 7RHH, from the rods of people',
    number: ROUGH,
  },
  arrestin: {
    text: 'It holds on to a rhodopsin that has caught light, so that it stops shouting. Without it, a flash would never seem to end.',
    shape: 'PDB 1CF1, from the rods of a cow',
    number: ROUGH,
  },
  clathrin: {
    text: 'A [[protein]] with three bent legs. Sixty of them hook their legs together and make a football: twelve pentagons, and hexagons between them. No plan is needed. The shape of the legs does it. Seconds after the bubble is free, the cage is taken apart, and its pieces are used again.',
    shape:
      'PDB 3IYV, a smaller barrel of 36 from a cow. Its legs were bent here to fit the edges of a football.',
  },
  oneClathrin: {
    text: 'The same as all of the others, in another colour so that you can follow its three legs. Each leg runs along two edges of the cage, and then turns in towards the bubble.',
    shape: 'PDB 3IYV, with its legs bent to fit a football',
  },
  ap2: {
    text: 'With one side it holds on to the [[membrane]] and to the tails of receptors, and with the other to the cage. So only what has been picked gets into the bubble.',
    shape: 'PDB 2XA7, from rats, mice and people, lying open on a membrane',
    number: 'As many as fit side by side: a rough choice.',
  },
  dynamin: {
    text: 'It winds around the neck as a spiral. Then it burns [[atp|a fuel like ATP]] and tightens, until the neck snaps and the bubble is free. A fruit fly in which dynamin stops when it is warm drops to the floor at once: its nerves run out of bubbles.',
    shape: 'PDB 6DLU, from people, in the spiral that it makes around a tube of membrane',
  },
  ldlBelt: {
    text: 'A single [[protein]] of 4,536 amino acids, among the largest in your body. It winds once around the ball and never leaves it, from the day it is made in the liver to the day the ball is taken in. It also carries the places that the hand holds on to.',
    shape: 'PDB 9E9R, from human blood. About four fifths of it could be seen.',
    number: 'One on each ball. How many balls are here is a rough choice.',
  },
  ldlFat: {
    text: 'A drop of oil in a thin skin. The oil is mostly cholesterol with a tail of fat tied to it. LDL is short for low-density lipoprotein. Cells need what is in it. When there is too much in the blood for years, it builds up in the walls of blood vessels.',
    shape:
      'Drawn to fit into the belt. In one study they were 16 to 22 nm wide, and this one is about 20.',
    number:
      'About 1,600 molecules of cholesterol with a tail, 600 without and 700 other lipids in each (Gao and Liu 2017).',
  },
  ldlHand: {
    text: 'A receptor on a stalk. With its fingers and its palm it holds on to the belt of an LDL ball. In a sour bubble it holds on to itself instead, and the ball falls off. Then it goes back up. Many people are born with a flaw in it, and have high cholesterol from childhood on.',
    shape:
      'PDB 9BDE and 9BD8, holding on to LDL; 1N7D, folded up; 3P5C, with PCSK9 on. The stalk was drawn by hand.',
    number: 'A rough choice. They stand much farther apart on a real cell, and gather in the pits.',
  },
  pcsk9: {
    text: 'A small [[protein]] that the liver itself lets out into the blood. It clings to the hand and keeps it stretched, and in a sour bubble it clings even tighter. Such a hand is broken down instead of being used again. In this way the body limits how much cholesterol its cells take in.',
    shape: 'PDB 3P5C, human, as it sits on the hand',
    number: 'Three, as many as the film needs. In blood they are far rarer than LDL.',
  },
  cholesterol: {
    text: 'A flat, stiff, greasy molecule. It slips in between the lipids of a [[membrane]] and makes it firmer. The body also turns it into bile and into hormones. The white end is the only part of it that likes water.',
    shape: 'Drawn by hand, about five times as large as it is.',
    number: 'As many as the film needs. There are over two thousand in one ball.',
  },
  sourBubble: {
    text: 'A piece of the skin that has closed around the catch. Its inside was outside of the cell a moment ago. Pumps make it sour, and that is the sign for the hand to let go. It turns yellow here when it is sour, so that you can see it.',
    shape: 'Drawn as a double layer of lipids, cut in half.',
    number: 'One. The small one that brings the hand back is not counted.',
  },
  sourPump: {
    text: 'It burns [[atp|ATP]] to pump [[proton|protons]] into the bubble. Protons are what makes things sour.',
    shape: 'PDB 6WM2, from human cells',
    number: 'One is drawn.',
  },
  ironReceptor: {
    text: 'It stands on the skin and catches transferrin, the red [[protein]] that carries iron in the blood. In a bubble both go into the cell. There the iron falls off, and the two go back up to be used again, a hundred times or more.',
    shape: 'PDB 1SUV, with its cargo on. The thin foot was drawn by hand.',
    number: 'A rough choice. A real bubble carries many kinds of receptor.',
  },
  transferrin: {
    text: 'Free iron is poison, so the blood keeps it wrapped up. Each of these carries two atoms of it.',
    shape: 'PDB 1SUV, from people',
    number: ROUGH,
  },
  haemoglobin: {
    text: 'Each one carries four molecules of oxygen, held by iron. That is what makes blood red. A red blood cell has thrown out its nucleus and nearly all else to make room for about 270 million of them.',
    shape: 'PDB 2DN2, from people, without oxygen',
    number:
      'From 330 grams in a litre of cell, as every blood test measures it: a rough number, no source was read for it.',
  },
  spectrin: {
    text: 'Two pairs of chains, wound around each other into a hollow spring. At rest it is about 60 nm long, and it can be pulled to three times that. Each time the cell squeezes through a vessel narrower than itself, these stretch, and pull it back into shape.',
    shape:
      'One link of PDB 1U4Q, from a chicken, repeated 74 times along a spring as in the model of Brown and others.',
  },
  knot: {
    text: 'A very short thread of [[actin]], with springs held to both of its sides. The same protein makes the long threads in your muscles. Here it is kept to one length, about 37 nm.',
    shape: 'PDB 8IAH, from the blood of a pig',
  },
  ankyrinComplex: {
    text: 'Ankyrin, in violet, holds on to a spring with one side and to a group of gates in the [[membrane]] with the other. Where it is faulty, the skin comes loose in small pieces, and the cells turn into little balls that burst early.',
    shape: 'PDB 8CSL, a rough picture from real red blood cells of people',
    number: 'One near the middle of each spring: a simplification.',
  },
  band3: {
    text: 'The commonest [[protein]] in this skin. It lets the waste gas of your body travel in the blood, by swapping one charged particle for another. The sugar chains that make blood group A, B or O sit on its outside.',
    shape:
      'PDB 7UZ3, from people, with glycophorin on it. The part that hangs into the cell is not in it.',
    number: ROUGH,
  },
  glut1: {
    text: 'It opens to the outside, takes one molecule of sugar, closes, and opens to the inside. Sugar is the only fuel of this cell: it has no [[mitochondrion|mitochondria]].',
    shape: 'PDB 4PYP, from people',
    number: ROUGH,
  },
  carbonicAnhydrase: {
    text: 'One of the fastest [[enzyme|enzymes]] there are. It turns carbon dioxide into a form that dissolves in blood, up to a million times in a second, and back again in the lungs.',
    shape: 'PDB 2CA2, from people',
    number: ROUGH,
  },
  peroxiredoxin: {
    text: 'Iron and oxygen together make things that burn holes into a cell. This ring of ten mops them up. It is among the most common proteins in here.',
    shape: 'PDB 1QMV, from red blood cells of people',
    number: ROUGH,
  },
  pdhCore: {
    text: 'Sixty copies in a hollow ball with twelve openings. Each takes two carbons from an arm and puts them on coenzyme A. That makes acetyl-CoA, where sugar and fat both end up on their way to being burnt. The arms are part of it.',
    shape:
      'PDB 6CT0, from people. In life about 12 of the 60 are E3-binding protein, a close relative, which is not told apart here.',
  },
  pdhE1: {
    text: 'Takes pyruvate, which has three carbons, cuts one off as carbon dioxide and hangs the other two on an arm. Some of the carbon dioxide that you breathe out was made here. It needs vitamin B1, and it is the slowest of the three steps.',
    shape: 'PDB 3EXE, from people',
    number: 'About 21 around each ball, as counted in the hearts of pigs by electron tomography.',
  },
  pdhE3: {
    text: 'After an arm has given its load away, it carries two hydrogens. This [[enzyme]] takes them off and makes NADH, which later drives the making of [[atp|ATP]].',
    shape: 'PDB 1ZY8, from people, with the knob that holds it',
    number:
      'About 4 around each ball, and 12 at most, as counted in the hearts of pigs. The one in front has 6.',
  },
  lipoyl: {
    text: 'A small [[protein]] knob on a loose cord. At its tip sits lipoic acid, a hook with two sulphurs that can hold a load. Most arms have two such ends.',
    shape: 'PDB 1FYC, from people',
  },
  heroArm: {
    text: 'It is like all the green ones, and only coloured so that you can follow it. Lipoic acid at its tip picks up two carbons at E1, gives them away at the core, and is made ready again at E3.',
    shape: 'PDB 1FYC, laid against each [[enzyme]]. Its path in between was drawn by hand.',
  },
  heroCord: {
    text: 'Loose chain that ties the arm to the core.',
    shape: 'Drawn by hand. Too loose to be seen in any structure.',
  },
  pyruvate: {
    text: 'Three carbons. The grey one will leave as carbon dioxide, and the two yellow ones go on.',
    shape: 'Drawn by hand, one ball for each carbon, about five times as large as it is.',
  },
  co2: {
    text: 'One carbon with two oxygens. It leaves the cell, travels in your blood and goes out through your lungs.',
    shape: 'Drawn by hand, about five times as large as it is.',
  },
  coa: {
    text: 'A handle for small pieces. With two carbons on it, it is called acetyl-CoA. It is made from vitamin B5.',
    shape: 'Drawn by hand, about three times as large as it is.',
  },
  nadh: {
    text: 'It takes two electrons to the inner skin of the [[mitochondrion]], where they drive the making of [[atp|ATP]].',
    shape: 'Drawn by hand, about three times as large as it is.',
  },
  pdhLinker: {
    text: 'Loose chain, rich in the [[amino-acid|amino acids]] alanine and proline, which keep it stretched. The knobs hold on to E1 and E3.',
    shape: 'Drawn by hand. Too loose to be seen in any structure.',
  },
  acetyl: {
    text: 'All that is left of half a sugar at this stage. Fats are broken down into the same pieces.',
    shape: 'Drawn about five times as large as it is, so that you can find it.',
  },
  synthaseFat: {
    text: 'Two long chains, crossed like an X. Blue joins on two carbons. Teal, orange and violet then change them, one after another, until the new piece is like the rest of the fat. Green fetches the next two carbons.',
    shape: 'PDB 8VLE, from people',
  },
  shuttle: {
    text: 'A small knob on two cords, and part of the same chain. The fat hangs from it on a thin arm, made from vitamin B5.',
    shape:
      'PDB 8VG4, 8VF7 and 9MJ9 caught it at three of its stops. At the others it was laid on by hand, and so were its ways in between.',
  },
  fat: {
    text: 'New pieces are added at the end that the shuttle holds, not at the far tip. With 16 carbons it is palmitic acid, the most common fat that your body makes for itself.',
    shape:
      'Drawn by hand, about five times as large as it is. In life most of it is tucked into the proteins.',
  },
  newPiece: {
    text: 'It comes in with three carbons, as malonyl-CoA. One of them leaves as carbon dioxide while the other two are joined on, which is what drives the step.',
    shape: 'Drawn by hand, one ball for two carbons.',
  },
  nadph: {
    text: 'The cell keeps this one for building things, and its near twin NADH for burning them. Two are used up in every round, 14 for a whole fat.',
    shape: 'Drawn by hand, larger than it is.',
  },
  water: {
    text: 'One molecule leaves in every round. All the other water in the cell is left out of the picture.',
    shape: 'Drawn by hand, about five times as large as it is.',
  },
  cutter: {
    text: 'The last knob of the chain. Long fats fit into its groove and short ones hardly do, so it cuts at 16 carbons and rarely before.',
    shape: 'PDB 1XKT, from people. Where it hangs is a guess.',
  },
  fatCord: {
    text: 'Loose stretches of the same chain. They let the shuttle reach every stop.',
    shape: 'Drawn by hand. Too loose to be seen in any structure.',
  },
  shredder: {
    text: 'A barrel with a cap. The cap finds tagged proteins, takes off the tag in its pink part, and has a ring of six motors, in orange. Inside the blue barrel are the blades. Many cells have a million of these. Some cancer drugs work by blocking the blades.',
    shape:
      'PDB 6MSE, from people, caught with a protein halfway in. The one in front has been cut open.',
  },
  blade: {
    text: 'One [[amino-acid|amino acid]] on the inside wall, a threonine, does the cutting. There are six, of three kinds, and each kind prefers another place in the chain.',
    shape: 'Marked with a ball at the right place in PDB 6MSE.',
  },
  victim: {
    text: 'Here it is the green glowing protein of a jellyfish, which is often used in the lab to watch this happen. Its chain is 230 [[amino-acid|amino acids]] long.',
    shape:
      'PDB 1EMA, with a loose tail added. One ball for three amino acids. How it comes undone was drawn by hand.',
  },
  tag: {
    text: 'A small [[protein]] that is hung on others, often four or more in a row. It is nearly the same in all plants, animals and yeast.',
    shape:
      'PDB 6MSE. The first one sits as it was caught there, and the others were added by hand.',
  },
  tagCord: {
    text: 'Each ubiquitin holds on to the next by its tail.',
    shape: 'Drawn by hand, longer than they are.',
  },
  fibrin: {
    text: 'It is called fibrinogen while its knobs are covered, and fibrin once they are bare. Each rod is 45 nanometres long, and is made of six chains that wind about each other. The liver makes it.',
    shape:
      'PDB 3GHG, from people. Some loose parts are missing, among them the covers and a long tail.',
  },
  thrombin: {
    text: 'It cuts the covers off fibrinogen, and also makes more of itself, so that a clot grows fast. Many blood thinners work by holding it back.',
    shape: 'PDB 2A45, caught on the middle of a rod of fibrin. It is shown in just that place.',
  },
  cover: {
    text: 'A short loose piece at the end of a chain. Each rod has four, of two kinds, and two of them are drawn. Doctors can measure them in the blood to see whether a clot is forming.',
    shape: 'Drawn by hand, larger than it is.',
  },
  knob: {
    text: 'It comes to light when thrombin has cut the cover off, and fits a hole at the end of another rod.',
    shape: 'Marked by hand with two balls, larger than it is.',
  },
  tier: {
    text: 'It joins the rods with strong bonds in place of loose ones. Without it a clot forms, but soon falls apart.',
    shape: 'PDB 4KTY, from people, in its active form.',
  },
  fibrinTie: {
    text: 'A strong bond between the ends of two rods. A blood test for clots, the D-dimer test, looks for pieces that are still tied in this way.',
    shape: 'Drawn by hand, larger than it is.',
  },
  boxPlate: {
    text: 'Six copies of one small [[protein]] in a ring. The plates lie side by side like the tiles of a floor, and make a wall that is only one protein thick. In the middle of each is a hole, a few tenths of a [[nanometre]] wide. A box of this size has 990 plates; those in the piece that was cut out are missing here.',
    shape: 'PDB 8YVI, from Halothiobacillus neapolitanus',
    number:
      'Worked out from the size of a plate, 6.6 nm, and ten plates along each edge. About 975 were found in real ones (Sun and others 2022).',
  },
  boxCorner: {
    text: 'Five proteins in a ring instead of six. Tiles with six sides make a flat floor that never closes. With one that has five sides, the floor bends. It takes twelve of them to close a box, as a football has twelve patches with five sides.',
    shape: 'PDB 8YVI, from Halothiobacillus neapolitanus',
    number: 'One for each corner. About 11 were found in real boxes (Sun and others 2022).',
  },
  boxRubisco: {
    text: 'It takes carbon dioxide and ties it to a sugar with five carbons. This is how nearly all the carbon in living things got there. It is slow, about ten times in a second at best, and sometimes takes oxygen by mistake, which costs the cell work. Where carbon dioxide is plentiful, the mistakes get rare. It turns yellow here while it works.',
    shape: 'PDB 7ZBT, from Halothiobacillus neapolitanus, measured inside its boxes',
    number:
      '274 in a whole box, the average of those counted by Ni and others 2022. Those in the piece that was cut out are missing here.',
  },
  boxAnhydrase: {
    text: 'It turns bicarbonate into carbon dioxide and water. The one in your red blood cells does the same work, but the two are not related. It is important that it sits only inside of the box: if it were loose in the cell, the gas would be made in the wrong place and leak away.',
    shape: 'PDB 9G4T, from Halothiobacillus neapolitanus',
    number:
      'One for each of the twenty faces. About 58 pairs were found in real boxes, which makes 19 groups of six (Sun and others 2022).',
  },
  boxLinker: {
    text: 'A long loose thread of [[protein]]. One end holds on to the inside of the wall, and the other to rubisco. Without it the [[cell]] can’t build the box at all.',
    shape: 'Made up: it has no fixed shape. Only a short part of the real length is drawn.',
    number: '440 in a whole box (Sun and others 2022). An older count found 330.',
  },
  bicarbonate: {
    text: 'Carbon dioxide that has joined with water: one carbon with three oxygens. It is charged, so it can’t slip through a [[membrane]], and stays in the cell once it has been pumped in.',
    shape: 'Drawn by hand, about ten times as large as it is.',
    number: 'As many as the film needs. In truth there are thousands at this size.',
  },
  boxGas: {
    text: 'One carbon with two oxygens. As a gas it slips through a [[membrane]] with ease, so a [[cell]] can’t keep it. That is why it is only made here, in the middle of all the rubisco.',
    shape: 'Drawn by hand, about ten times as large as it is.',
    number: 'As many as the film needs.',
  },
  openSugar: {
    text: 'Ribulose bisphosphate: five carbons in a row, with a phosphate at each end. Rubisco adds a sixth carbon, and it breaks into two halves. The cell makes most of these halves into new ones of this kind, so that the work can go on, and keeps the rest.',
    shape: 'Drawn by hand, about ten times as large as it is.',
    number: 'As many as the film needs.',
  },
  halfSugar: {
    text: 'Phosphoglycerate. Two of them come out of rubisco each time. From these the cell builds sugar, fat, [[protein]] and everything else it is made of.',
    shape: 'Drawn by hand, about ten times as large as it is.',
    number: 'As many as the film needs: two for each carbon dioxide.',
  },
  cas9: {
    text: 'A [[protein]] with two blades and a groove between two halves. In the groove lies a guide of [[rna|RNA]]. Where twenty letters of [[dna|DNA]] fit the guide, one blade, in pink, cuts one strand, and the other, in the body, cuts the second.',
    shape:
      'PDB 4ZT0 without DNA, then 7S36, 7S38, 7Z4K, 7Z4L and 7Z4J, all from Streptococcus pyogenes. They were laid on each other by the part that stays the same.',
    number:
      'As many as fit the picture. In the test that measured the search, a cell had about five.',
  },
  guideRna: {
    text: 'About a hundred letters of [[rna|RNA]]. Twenty of them are a copy of a piece of an old [[virus]]. The rest is folded into a handle that Cas9 holds. In a laboratory the twenty can be chosen freely.',
    shape:
      'PDB 7Z4J. The twenty letters are drawn as one ball each. Half of them are too loose to be seen before they find DNA, and were drawn by hand.',
  },
  virusDna: {
    text: 'A [[phage]] sends its [[dna|DNA]] into a bacterium, and the bacterium would then build new viruses from it. Each ball is one letter on one strand. The green ones are passwords, where Cas9 stops to look closer.',
    shape:
      'In Cas9 from the same entries as the protein. Outside of it, built from the dimensions of the usual form. It is shown far too short: a real one has thousands of letters or more.',
  },
  memoryMaker: {
    text: 'Six [[protein|proteins]] that hold a short piece of [[dna|DNA]] from a [[virus]], and put it into the store among the bacterium’s own [[gene|genes]]. The store is passed on when the cell divides, so the memory is too.',
    shape: 'PDB 5DS4, from E. coli, with a piece of DNA in it',
    number: 'A rough choice.',
  },
  c1: {
    text: 'Six heads on six threads that meet in one stalk. Each head holds a foot of an [[antibody]], but weakly. Only where several antibodies stand close together does it stay, and then the [[enzyme|enzymes]] between its threads wake up.',
    shape: 'The heads are PDB 6FCZ, with the threads, the stalk and the enzymes drawn by hand.',
    number: 'As many as fit the picture.',
  },
  c3b: {
    text: 'When its [[protein]] is cut, a hidden hook comes out that ties it to the nearest surface within moments. More [[enzyme|enzymes]] gather at each tag and make more tags, and white blood cells eat what is covered with them.',
    shape: 'PDB 5FO7, a human one. Down is where its hook is.',
    number: 'A rough choice. A litre of blood holds more than a gram of what it is made from.',
  },
  c5b6: {
    text: 'Two [[protein|proteins]] that find each other as soon as the first of them has been cut. The cut one, darker, never goes into the skin. It stands on the ring as a kind of handle.',
    shape: 'PDB 4A5W on its own, and 6H04 in the ring, both human',
    number: 'One for each ring.',
  },
  c7: {
    text: 'When it joins the first two, a greasy side comes out that holds on to the [[membrane]]. From then on the seed can’t drift away.',
    shape: 'PDB 6H04, as it is in the ring',
    number: 'One for each ring.',
  },
  c8: {
    text: 'Three chains. Two of them unfold and push the first hairpins into the [[membrane]]. The small third one sits inside the ring.',
    shape: 'PDB 3OJY on its own, and 6H04 in the ring, both human',
    number: 'One for each ring that has got so far.',
  },
  c9: {
    text: 'Drifts in blood as a small bent [[protein]]. At a ring it opens up, and two bundles become long hairpins that go through the [[membrane]]. Eighteen of them stand side by side like the staves of a barrel.',
    shape: 'PDB 6CXO on its own, from a mouse, and 6H04 in the ring, from people',
    number: 'Eighteen for a whole ring. In truth, a space of this size holds one or two at a time.',
  },
  tau: {
    text: 'In healthy nerve cells tau sits on [[microtubule|microtubules]]. It is a long, loose chain. In Alzheimer’s disease it is found in fibres inside the cells: two stacks side by side, wound around each other to the left.',
    shape:
      'PDB 5O3L, from the brain of a person with Alzheimer’s disease. Only 73 of its up to 441 amino acids are folded in the fibre, and only those are drawn, also on the loose ones.',
    number: 'A rough choice.',
  },
  amyloidBeta: {
    text: 'A short piece that is cut from a larger [[protein]] in the [[membrane]] of nerve cells. Between the cells it can gather into fibres, and many fibres make up a plaque. These clumps are one of the signs by which Alzheimer’s disease is recognised.',
    shape:
      'PDB 7Q4B, from the brain of a person with Alzheimer’s disease. Of its 42 amino acids the first eight are too loose to be seen.',
    number: 'A rough choice.',
  },
  synuclein: {
    text: 'A small [[protein]] that is common where nerve cells pass on their signals. Loose, it has no fixed shape. In Parkinson’s disease it is found in fibres inside nerve cells, in clumps that are called Lewy bodies.',
    shape:
      'PDB 8A9L, from the brain of a person with a Lewy body illness. Amino acids 31 to 100 of 140 are drawn. Two small unknown pieces in the entry are left out.',
    number: 'A rough choice.',
  },
  prion: {
    text: 'The same [[protein]] as the healthy form, in another shape. A fibre of it makes healthy ones take on its shape too, and so it can grow and spread. Prion diseases are very rare in people.',
    shape:
      'PDB 7QIG, from the brains of mice with a prion disease. Its sugars and its anchor are left out.',
    number: 'A rough choice.',
  },
  prionHealthy: {
    text: 'Every one of us has this [[protein]]. It stands on the outside of nerve cells, on an anchor in the [[membrane]]. What it does there is not well known. One half is folded, and the other is loose.',
    shape: 'PDB 1XYX, from mouse. The beginning, in pale blue, is loose and was drawn by hand.',
    number: 'A rough choice.',
  },
  sickleHaemoglobin: {
    text: 'Haemoglobin in which one [[amino-acid|amino acid]] on two of its four chains is changed. Without oxygen the changed spot fits into a pocket on the next haemoglobin. Fourteen strands of them twist into a stiff rope, which bends red blood cells into the shape of a sickle.',
    shape: 'PDB 2HBS, human, from a crystal that holds the same pairs of strands as the fibre',
    number: 'About 160 g in a litre are loose, which is what stays dissolved beside the fibres.',
  },
  oxygen: {
    text: 'Two atoms of oxygen. When it binds to haemoglobin, haemoglobin changes its shape a little, and then no longer fits into the fibre.',
    shape: 'Drawn by hand, about four times as large as it is.',
    number: 'A rough choice. In truth there are fewer.',
  },
};

export function moleculeText(id: string): MoleculeText {
  const found = MOLECULE_TEXTS[id];
  if (!found) throw new Error(`Nothing is written about the molecule ${id}.`);
  return found;
}
