/** The long texts of each place. They come with the panel, so that the first page stays small. */
export interface SceneText {
  /** What you are looking at. [[Words]] explain themselves. */
  readonly intro: readonly string[];
  /** Things to look for. The molecule gets picked out. */
  readonly look: readonly (readonly [molecule: string, text: string])[];
  /** Medicines, and which of the two walls in the scene each gets past. */
  readonly medicines?: readonly Medicine[];
  /** Ways in which bacteria get round medicines. */
  readonly ways?: readonly Way[];
  /** What was made up, simplified or guessed. */
  readonly honest: string;
}

/** Whether a medicine works on a sort of bacterium: on most, on some, or as good as never. */
export type Reach = 'yes' | 'some' | 'no';

export interface Medicine {
  readonly name: string;
  /** The molecule that shows it, if it is drawn. */
  readonly drawn?: string;
  readonly negative: Reach;
  readonly positive: Reach;
  readonly why: string;
}

export interface Way {
  readonly name: string;
  readonly how: string;
  /** What doctors can do about it. */
  readonly answer: string;
}

const TEXTS: Readonly<Record<string, SceneText>> = {
  bacterium: {
    intro: [
      'This is a block from the inside of E. coli, a bacterium that lives in your gut. It is 170 nm wide: about a tenth of the cell, and a five-hundredth of a hair.',
      'Every shape is a real [[molecule]], at its real size. The large violet ones are [[ribosome|ribosomes]], which make [[protein|proteins]]. Between them are the proteins that keep the cell alive. Water, salt and other small things are left out, or you would see nothing else.',
      'Nothing here swims on purpose. Molecules get pushed about by the water around them, and find each other by chance.',
    ],
    look: [
      [
        'ribosome70',
        'The factories. About a quarter of all that a bacterium is made of, apart from water, is in them.',
      ],
      ['trna', 'The small golden ones bring them building blocks.'],
      ['groel', 'A barrel in which proteins can fold in peace.'],
      ['eftu', 'Among the commonest proteins there are in this cell.'],
    ],
    honest:
      'A real cell has about 4,000 kinds of protein. Four common ones stand in for most of them here. Long strands of DNA would run through this block too; see “From gene to protein”.',
  },
  slice: {
    intro: [
      'A whole [[cell]] — one E. coli — cut straight across and seen face on. It is about 880 nm wide, a ninetieth of the width of a hair. Everything drawn is in a slice 24 nm thick: about one [[ribosome]].',
      'Drag to move about, scroll to zoom in, and rest the pointer on anything to be told what it is. Stop time at the bottom to hold the whole thing still.',
      'The ring is the [[cell-wall|wall]] and the two [[membrane|membranes]] around the cell. The thread filling the middle is the [[dna|chromosome]], folded into the [[nucleoid]], which takes about half the room. The large violet balls are [[ribosome|ribosomes]]: they crowd around the fold more than in it.',
    ],
    look: [
      [
        'ribosome70',
        'The largest balls. They crowd around the folded DNA rather than in it: in a living cell about one in eight is inside the fold.',
      ],
      ['dna', 'One molecule, 1.6 mm long. About 25 µm of it falls in this slice.'],
      [
        'wall',
        'The net between the two membranes. It holds the cell against a pressure like that in a car tyre.',
      ],
      ['ompf', 'Gates through the outer membrane. Zoom in on the ring to find them.'],
      ['hu', 'The small proteins that bend the DNA and hold the fold together.'],
    ],
    honest:
      'The cut is real in the sense that everything is at its own size and in the numbers a growing cell has; it is not a photograph. A real E. coli is a rod, so a cut across it is a circle only near the middle. One lipid is drawn for four, and four common proteins stand in for the four thousand kinds a cell makes. Everything jostles here as it does in the small blocks, although a whole cell is 27,000 moving molecules at once: the graphics card works out every step of it. The chromosome is drawn as a smooth thread, and its fold is made up: how it really lies is still argued about.',
  },
  cells: {
    intro: [
      'Four blocks of the same size, 108 nm wide and 26 nm thick — about one [[ribosome]] — so that how much you see through each is how full it is. They stand in order, from the emptiest to the fullest.',
      'First, a cell like one of yours, 10 to 20 µm across: about a seventh of the room taken, with water in between. Then a bacterium — E. coli, about 2 µm long — a quarter full, with [[ribosome|ribosomes]] as the biggest things in it. Then a red blood cell, 8 µm across and 2 µm thick, a third of it one molecule: haemoglobin. Last, the inside of a [[mitochondrion]], a power plant in a cell like the one in the first block: about 500 g of protein in a litre, nearly two fifths of the room, and the thickest crowd of these four.',
      'Drag to move about, scroll to zoom in, and rest the pointer on anything to be told what it is. Crowding, in the panel on the right, thins or fills all four at once.',
    ],
    look: [
      [
        'ribosome80',
        'First block: ours are the largest ribosomes here, and the thinnest on the ground. Count them against the bacterium’s next door.',
      ],
      ['ribosome70', 'Second: the bacterium’s factories, and there are many.'],
      ['haemoglobin', 'Third: almost the whole block. Each one carries four oxygens.'],
      [
        'pdhCore',
        'Fourth: the core of pyruvate dehydrogenase, the one large machine in the matrix. There is about one of them in this block. Biochem shows the whole thing at work.',
      ],
      [
        'citrate',
        'Fourth: citrate synthase, where the circle that burns your food begins. In the matrix it is among the commonest proteins there are.',
      ],
      [
        'carbonicAnhydrase',
        'Third: among the fastest enzymes there are. It turns the carbon dioxide you make into something blood can carry.',
      ],
    ],
    honest:
      'Four blocks of the same size, each filled as its own place is filled: a seventh, a quarter, a third and nearly two fifths of the room — the last a shade under what 500 g in a litre works out to, since these molecules are scattered at random and a random scatter jams at that density. Those are the figures the blocks are built to; the bar at the bottom gives the first one, since the app shows a scene a single number. The gaps are not membranes, and in life these blocks never meet. A few common proteins stand in for the thousands of kinds in each, and no kind is in two blocks, so that a measurement is never a mixture: that is why transfer RNA is drawn in the bacterium alone, and citrate synthase in the matrix alone, although both are in more than one of these places. Under Crowding you can watch one kind in one block; since the kinds are not the same size, neither their speeds nor how far each is held back is a fair race between the blocks. The first block is cytoplasm only — a real cell of ours has filaments, membranes and whole organelles running through it, which would take much of that room. The two mitochondrion places draw their matrix thinner than this one, at a fifth, or the machines in the folds could not be seen.',
  },
  envelope: {
    intro: [
      'The bacterium is below, and the world outside is above. Between them lie two [[membrane|membranes]], each only 4 nm thick, and a gap of about 20 nm with a net in it.',
      'The net is the [[cell-wall|cell wall]]. It is thin, but it holds against a pressure like that in a car tyre. Penicillin attacks it.',
      'Whatever goes in or out needs a gate: barrels in the outer membrane that let small things through, and machines in the inner one that pick what they carry.',
    ],
    look: [
      ['ompf', 'Barrels in threes: small molecules just fall through.'],
      ['wall', 'The net between the membranes is one single molecule.'],
      ['synthase', 'Watch the ring and shaft turn below the inner membrane.'],
      ['maltose', 'It pulls malt sugar in, and pays for it.'],
      ['sugar', 'A coat of sugar chains keeps out soap and many medicines.'],
    ],
    honest:
      'How many of each machine there are is a rough guess, and many other kinds are left out. One lipid is drawn for two or three.',
  },
  walls: {
    intro: [
      'Nearly all bacteria that doctors deal with have one of these two walls. On the left is a [[gram|Gram-negative]] one, such as E. coli or Salmonella; on the right a Gram-positive one, such as Staphylococcus or Streptococcus. The inside of each cell is at the bottom, and the world outside is at the top.',
      'Both have a [[membrane]], and above it a net of sugar strands, the [[cell-wall|cell wall]]. On the left the net is a few nanometres thin, and a second membrane covers it. On the right the net is about 33 nm thick, with nothing over it.',
      'The names come from a stain. Both kinds soak up a violet dye. Then alcohol strips the outer membrane from the left one, and the dye washes out of it. The thick wall on the right keeps its dye and stays violet.',
      'The three bright small molecules are [[antibiotic|antibiotics]]. Vancomycin wanders right through the thick wall, because the net has holes, but it is too large for the gates of the outer membrane. Ampicillin is small enough for both. Colistin sticks to the outer membrane, and so it has nothing to hold on to on the right.',
    ],
    look: [
      [
        'vancomycin',
        'On the right it is all through the wall, down to the membrane. On the left it stays outside.',
      ],
      [
        'ampicillin',
        'On both sides it reaches the enzymes that build the wall. Some have caught one.',
      ],
      ['colistin', 'On the left it sits among the sugar chains of the outer membrane.'],
      ['wallBuilder', 'The enzymes that penicillins jam. Both kinds of bacteria need them.'],
      ['wall', 'The same kind of net twice: one sheet on the left, many on the right.'],
      ['ompf', 'The gates of the outer membrane, only on the left. They set the size limit.'],
      ['teichoic', 'Threads that only the thick wall has. Some are held by the membrane below.'],
    ],
    medicines: [
      {
        name: 'Vancomycin',
        drawn: 'vancomycin',
        negative: 'no',
        positive: 'yes',
        why: 'Grips the building blocks of the wall. At about 1,450 daltons it is more than twice as heavy as what fits through a porin.',
      },
      {
        name: 'Daptomycin',
        negative: 'no',
        positive: 'yes',
        why: 'Makes the cell’s own membrane leak. In Gram-negative bacteria another membrane is in front of that one.',
      },
      {
        name: 'Linezolid',
        negative: 'no',
        positive: 'yes',
        why: 'Jams the ribosome, which both have. But Gram-negative bacteria keep it out, and pump out what does get in.',
      },
      {
        name: 'Penicillin G',
        negative: 'some',
        positive: 'yes',
        why: 'Jams the enzymes that build the wall. Among Gram-negative bacteria it works mainly on round ones, such as those that cause meningitis.',
      },
      {
        name: 'Erythromycin, azithromycin',
        negative: 'some',
        positive: 'yes',
        why: 'Jam the ribosome. The outer membrane holds up most of it. Azithromycin gets through better.',
      },
      {
        name: 'Ampicillin, amoxicillin',
        drawn: 'ampicillin',
        negative: 'some',
        positive: 'yes',
        why: 'Penicillins that slip through porins well. Many bacteria now make an enzyme that destroys them.',
      },
      {
        name: 'Levofloxacin, doxycycline',
        negative: 'yes',
        positive: 'yes',
        why: 'Two families that act inside of the cell, on DNA and on the ribosome. They are small, and get in through porins or straight through the lipids.',
      },
      {
        name: 'Gentamicin',
        negative: 'yes',
        positive: 'some',
        why: 'Jams the ribosome, and loosens the outer membrane on its way in. Against some Gram-positive bacteria it is given together with a drug that weakens the wall.',
      },
      {
        name: 'Aztreonam',
        negative: 'yes',
        positive: 'no',
        why: 'A relative of penicillin that fits the wall-building enzyme of Gram-negative bacteria, and hardly those of the others.',
      },
      {
        name: 'Colistin, polymyxin B',
        drawn: 'colistin',
        negative: 'yes',
        positive: 'no',
        why: 'Stick to lipids that only an outer membrane has, and break it open. They are hard on the kidneys, so they are kept for when little else works.',
      },
    ],
    honest:
      'The two bacteria never stand side by side like this, and their walls are flat here only because so little of each is drawn. The space of 22 nm and the wall of 33 nm on the right were measured in Bacillus subtilis; other bacteria differ. The thin net on the left was measured at about 6 nm, and is drawn as a single sheet. How the strands of a thick wall lie is only partly known, so the net on the right is one possible one. The inside of the right cell is filled with molecules of E. coli, and the wall builder on both sides is the one of E. coli. The antibiotics are drawn far more often than they are in a patient’s blood, where a picture this size would hold only a handful. Ampicillin is already on both sides of the outer membrane: a porin lets about one through every few thousandths of a second, which is far too rare to see here. And colistin would go on to tear the membrane open, which isn’t shown.',
  },
  resistance: {
    intro: [
      'Both halves show the wall of E. coli, a [[gram|Gram-negative]] bacterium, with the cell at the bottom and the world outside at the top. The one on the left dies of these two [[antibiotic|antibiotics]]. The one on the right has become [[resistance|resistant]].',
      'The pink drug is ampicillin. It comes in through a gate in the outer [[membrane]]. On the left it jams an enzyme that builds the [[cell-wall|cell wall]]. On the right another enzyme finds it first and cuts it open, and then it fits nothing any more.',
      'The yellow drug is minocycline. On the left it gets into the cell and jams a [[ribosome]]. On the right a pump grips it between the two membranes, and pushes it out through a pipe that reaches right through both.',
      'Nobody taught the bacterium this. Now and then one has such a gene by chance, and the drug kills the others. Many of these genes also sit on small rings of [[dna|DNA]] that bacteria hand on to each other. In 2021 about 1.1 million people died because an antibiotic no longer worked.',
    ],
    look: [
      [
        'lactamase',
        'Loose between the membranes, only on the right. One of them cuts thousands of drugs.',
      ],
      ['effluxPump', 'The pump. The one in front is cut open, to show the way through.'],
      ['cutAmpicillin', 'What is left of the drug: nearly the same shape, and harmless.'],
      ['ompf', 'The gates. The resistant one has only one of them, where the other has four.'],
      ['wallBuilder', 'The same on both sides. Only on the left does the drug get to it.'],
    ],
    ways: [
      {
        name: 'Cut the drug up',
        how: 'Shown here. Enzymes called beta-lactamases open the ring that every penicillin needs to work. There are hundreds of kinds, and some cut nearly all drugs of that family.',
        answer:
          'Give a second drug that jams the enzyme, such as clavulanic acid together with amoxicillin.',
      },
      {
        name: 'Pump it out',
        how: 'Shown here. One pump throws out many sorts of drugs, so a bacterium that makes more pumps withstands several at once. Every E. coli has some of them.',
        answer: 'Use drugs that the pumps grip badly. No drug that blocks the pumps is in use yet.',
      },
      {
        name: 'Close the gates',
        how: 'Shown here. With fewer porins, less gets in. Alone that helps a little, and together with enzymes and pumps it helps a lot.',
        answer: 'Use drugs that get in by another way.',
      },
      {
        name: 'Change the target',
        how: 'MRSA, a resistant Staphylococcus, makes a wall builder that most penicillins don’t fit. Some gut bacteria change the end of the building blocks that vancomycin grips.',
        answer:
          'Vancomycin or ceftaroline for MRSA, and linezolid or daptomycin where vancomycin fails.',
      },
      {
        name: 'Change the coat',
        how: 'Colistin sticks to the negative charges of the outer membrane. Some bacteria cover these up. In 2015 a gene for it was found that bacteria can hand on to each other.',
        answer: 'Keep colistin for the few cases in which nothing else works.',
      },
    ],
    honest:
      'The two drugs that the film follows are drawn nearly twice as large as they are, and their ways are made up between the places where they were caught in structures. Where minocycline sits on the ribosome is only roughly right. In life the pump changes its shape as it works, and here it stands still. The film shows one meeting of each kind, while in life every drug tries again and again: the resistant bacterium wins because drugs are cut and thrown out faster than they come in, and a high enough dose may still kill it. No minocycline is drawn inside the right cell, although a little gets in. The two membranes stand as far apart as the pump is long, about 29 nm from middle to middle, which is more than in “Two kinds of wall”. How many pumps, gates and enzymes there are is a rough guess, and there are far more drugs than in a patient. The film and the drifting do not run on one clock.',
  },
  gene: {
    intro: [
      'The blue thread at the top is [[dna|DNA]]. Two copying machines run along the same [[gene]], from left to right. Each trails the copy that it is making, a red strand of [[rna|RNA]].',
      'The [[ribosome|ribosomes]] don’t wait. They get onto the strand while it is still growing, one behind the other, and each makes a [[protein]] from it: the pale chains.',
      'In bacteria these two steps can overlap. Our cells copy genes inside the [[nucleus]] and make proteins outside of it.',
    ],
    look: [
      ['copying', 'The machine that copies. The right one started earlier.'],
      ['polysome', 'Ribosomes in a queue on one strand.'],
      ['nascent', 'New proteins. Those that started first are longest.'],
      ['dna', 'Only 2 nm wide, and the longest molecule in the cell.'],
    ],
    honest:
      'The strand paths and the timing of transcription and translation are schematic. The crowd jostles on a separate clock.',
  },
  ribosomes: {
    intro: [
      'Watch the orange RNA polymerase move along the blue [[dna|DNA]]. It transcribes a [[gene]], adding letters to the end of the red messenger [[rna|RNA]] strand held inside the machine.',
      'The purple [[ribosome|ribosomes]] join the message near its free end and read toward the growing end. In translation, [[trna|transfer RNA]] brings the [[amino-acid|amino acids]] that the ribosomes join into pale chains.',
      'As each ribosome reads farther along the message, its [[protein]] chain grows. Compare the three chains just before the loop starts again.',
    ],
    look: [
      ['copying', 'The orange machine adding letters to the red strand.'],
      ['mrna', 'One continuous message shared by all three ribosomes.'],
      ['polysome', 'Three machines reading the same message at once.'],
      ['nascent', 'Compare the lengths of the three new chains.'],
      ['trna', 'Small golden molecules that carry amino acids.'],
    ],
    honest:
      'The loop shows part of a gene being expressed. The path of the RNA and the timing are schematic. The crowd behind the machines jostles on the simulation’s separate clock.',
  },
  mitochondrion: {
    intro: [
      'You are looking into a [[mitochondrion]], one of the power plants of your cells. The front half is cut away.',
      'It has two skins. The outer one is smooth. The inner one is folded into deep pockets, and that is where the work is done: the more folds, the more room for machines.',
      'Along the rim of every fold runs a red row of motors. They make [[atp|ATP]], the fuel that you move, think and stay warm with.',
    ],
    look: [
      ['synthasePair', 'Paired motors bend the fold. Watch the gold shafts turn.'],
      ['complex1', 'Pumps on the flat sides, which burn what is left of your food.'],
      ['outerSkin', 'The outer skin, with holes and gates in it.'],
      ['cytc', 'Carriers between the two skins, and in the folds.'],
    ],
    honest:
      'This one is small, 210 nm wide. Most are two to five times as wide, with many more folds. Where the folds and the machines are is made up. The cell around it is left out.',
  },
  crista: {
    intro: [
      '[[mitochondrion|Mitochondria]] are the power plants of your cells. Their inner [[membrane]] is folded many times. This is the edge of one fold, cut across.',
      'On its flat sides, large machines burn what is left of your food. That pumps [[proton|protons]] into the narrow space within the fold. They flow back through the motors on the edge, and these make [[atp|ATP]], the fuel of the cell.',
      'The motors come in pairs that stand apart like a V. A row of them is what bends the membrane so sharply.',
    ],
    look: [
      ['synthasePair', 'Seven pairs along the edge. The gold rotors turn inside them.'],
      ['complex1', 'The largest pump, with an arm that reaches out.'],
      ['complex4', 'Here the oxygen that you breathe is used up.'],
      ['cytc', 'Small carriers inside the fold bring electrons from one machine to the next.'],
    ],
    honest:
      'The machines come from yeast, sheep, cow and horse, whichever were known best. In real mitochondria many of them hold on to each other.',
  },
  chloroplast: {
    intro: [
      'This is the inside of a [[chloroplast]], the part of a leaf that is green. Flat sacs lie on top of each other like coins, and sheets lead from them to the next stack. The front half is cut away.',
      'The green machines catch light. Those in the stack split water with it, and the oxygen they let go is what you breathe. They fill the inside of the sacs with [[proton|protons]], and these flow out through the red motors, which make [[atp|ATP]].',
      'All around is rubisco. It takes carbon dioxide out of the air and makes sugar of it.',
    ],
    look: [
      ['photosystem2', 'They split water. The yellow part is where it happens.'],
      ['photosystem1', 'They catch light too, but are too tall for the gaps in the stack.'],
      ['synthaseLeaf', 'Motors stand where there is room for their heads. The gold part turns.'],
      ['rubisco', 'There is more of it than of any other protein in a leaf.'],
      ['plastoglobule', 'A drop of oil.'],
    ],
    honest:
      'Real stacks are two to three times as wide, and often taller. The width of the sacs and of the gaps, and how closely the machines in the stack lie, were measured in spinach. Where each one lies is made up.',
  },
  tracks: {
    intro: [
      'Large cells can’t leave everything to chance. They have tracks: hollow tubes called [[microtubule|microtubules]]. Along this one, two [[kinesin|kinesins]] pull a parcel, a bubble of [[membrane]] with goods inside.',
      'Each motor has two feet, and one of them always holds on. In a nerve that runs to your toes, parcels like this travel for days.',
      'The thin fibre on top is [[actin]]. It gives the cell its shape.',
    ],
    look: [
      ['kinesin', 'Watch each motor lift one foot at a time and step past the other.'],
      ['tubulin', '13 strands side by side make the tube.'],
      ['vesicle', 'The parcel. Cut away the front to look inside.'],
      ['actin', 'Two strands of beads, wound about each other.'],
      ['ribosome80', 'Our ribosomes are larger than those of bacteria.'],
    ],
    honest:
      'The loop shows six steps, with the two motors slightly out of phase. The parcel’s coat proteins are left out.',
  },
  engines: {
    intro: [
      'Four motors from cells like yours, all at the same scale and all slowed down by the same amount. So you can compare them: how large they are, how far they step and how fast they get on.',
      '[[kinesin|Kinesin]] and [[dynein]] share a kind of track, the [[microtubule]], and go opposite ways on it. Myosin V takes the thin [[actin]] instead. All three carry the same parcel here, a bubble of [[membrane]].',
      'The fourth walks nowhere. ATP synthase sits in the skin of a [[mitochondrion]] and turns. It makes the [[atp|ATP]] that the others burn as they walk.',
    ],
    look: [
      ['kinesin', 'About one step in a second here. In life, about a hundred.'],
      ['dynein', 'Four feet, uneven steps, and sometimes one back.'],
      ['dynactin', 'Turn the picture to see how it lies along the tube.'],
      ['myosinV', 'It rests for long, then the leg behind swings to the front.'],
      [
        'humanSynthase',
        'The one in front has no membrane before it, so that its ring can be seen. One of the eight parts of the ring is pale, to show how it turns.',
      ],
    ],
    honest:
      'The film is about a hundred times slower than life, for all four alike. The speeds were measured outside of cells for kinesin and dynein, and inside for myosin V: 0.9, 1.35 and 0.6 thousandths of a millimetre in a second. For ATP synthase 100 ATP in a second were taken: yeast reached 120 in a test tube, and one estimate for cow hearts is 440. Dynein, dynactin, the feet of kinesin and myosin and the synthase have measured shapes; the threads to the parcels are drawn. When dynein really moves which foot is not known, so its steps here are made up, 8 to 33 nm long. Here every motor walks from one end to the other, but in life they let go sooner or later. Most parcels are larger. The tracks stand in a gap, and the crowd was moved behind them; around the synthase it is thinner than in life. The protons are drawn many times too large.',
  },
  centriole: {
    intro: [
      'Near the middle of most of your cells stand two small barrels, each called a [[centriole]]. You look into the end of one. Its wall is made of nine blades, set at a slant like the blades of a turbine, and each blade is three tubes side by side.',
      'A cloud of proteins gathers around it. In the cloud sit rings that are just as wide as a [[microtubule]]. A tube has a hard time starting by itself, but on such a ring it starts easily. [[tubulin|Pairs of tubulin]] join on, and the tubes of the cell grow out from here, and motors find their way along them.',
      'Before a cell divides, each old centriole gets one new one, at its side and at a right angle. It begins with a wheel that has nine spokes. A tube starts at the tip of each spoke, and that is why there are nine blades again. In our cells the wheel is taken away later, when the cell divides.',
      'A centriole can also move to the skin of a cell. There its nine blades grow on into a hair, with nine double tubes. You can see one in “A beating hair, cut across”.',
    ],
    look: [
      [
        'tripleTube',
        'Three tubes in three colours: a whole one inside, and two that share a wall.',
      ],
      [
        'cartwheel',
        'It is only in the new one, on the right. Turn the picture to look along it, and count its nine spokes.',
      ],
      ['seedRing', 'One at the foot of every tube.'],
      ['tubulin', 'In the second step, watch single pairs join the tube at the upper left.'],
      ['bladeTie', 'Each blade is tied to the next.'],
    ],
    honest:
      'No structure of a whole blade was found. The first two tubes come from a hair of the airway, and the third was laid on the second in the same way as the second lies on the first. The ties, the outer half of the spokes and the cloud were drawn by hand. The barrel is really about three times as long as the piece shown, and has a lining inside and arms at its far end, which are left out. The cloud is a dense web of many proteins; here it is thin, so that you can see the rings. How many tubes grow is a rough choice. The wheel is built from the parts of a single-celled creature that lives in termites. Three blades of the new centriole are left out in front, so that you can look at the wheel. The order of the steps is real, but the ways that the pieces take were made up, and what takes half a minute here takes hours in a cell. The crowd is thinner than in life.',
  },
  crawl: {
    intro: [
      'Many of your cells can crawl. White blood cells crawl after bacteria, and skin cells crawl to close a wound. They push out a thin, flat sheet in front. You look down on the edge of such a sheet, with its upper skin taken away. Forward is up.',
      'The sheet is filled with a net of [[actin]]. Actin comes as single pieces that join on to threads, always at the end that faces the skin. Each new piece presses the [[membrane]] a little farther out. No motor is needed: the growing itself pushes.',
      'New threads sprout from the sides of old ones, at about 70°. So the net leans both ways, like the braces of a crane, and doesn’t bend back.',
      'The picture rides along with the edge. In truth the net stays nearly where it is and holds on to the ground, while the edge moves away from it. At the back the net is taken apart, and its pieces go to the front again.',
    ],
    look: [
      ['actin', 'Follow one thread: it is born at the skin, slides back, and falls apart.'],
      ['arp', 'One sits at each fork.'],
      ['capper', 'A lid on each thread that has stopped growing.'],
      ['cofilin', 'Only on old threads, near the bottom.'],
      ['wave', 'They stay at the skin and don’t slide back with the net.'],
    ],
    honest:
      'The threads, forks and their angle are drawn from structures, but where each thread runs was made up, and the net repeats itself: what leaves at the bottom comes in again at the top. Here every thread still growing touches the skin; in life, heat makes both tremble, and a new piece slips in when a gap opens. The net is packed about as tightly as the pictures of real ones show, and falls apart much nearer to the edge than in most cells, so that you can see it happen. Left out are the proteins that hold the net to the ground, others that speed up growth, and most of what else swims there. What swims is not pushed aside by the net, though it should be.',
  },
  pull: {
    intro: [
      'Before a cell divides it copies all of its [[dna|DNA]]. Each chromosome is then two equal copies, side by side. Each new cell must get one of each, never two and never none. You look at the one place on a chromosome where that is decided.',
      'The two columns in the middle are the copies: DNA on its [[nucleosome|spools]], packed tightly. From both ends of the cell come [[microtubule|tubes]]. Where they end, long arms hold on to them.',
      'Green rings keep the copies together, so the tubes pull against each other, and nothing moves. That tension is the sign that both sides are held. Only when the last chromosome in the cell gives this sign are the scissors let loose.',
      'Then the pull wins. The strange thing is that no rope is hauled in. The tubes fall apart at the very end that is held, and the arms slide along with the end as it goes.',
    ],
    look: [
      [
        'tubulin',
        'The strands of a tube curl outwards at its end, most of all while it gets shorter.',
      ],
      ['arm', 'Several for each tube, all around it.'],
      ['cohesin', 'Each goes around one thread of the left copy and one of the right.'],
      ['separase', 'Comes in from the front when the rings are to be cut.'],
      ['nucleosome', 'All of this is DNA on its spools, with hardly any room left.'],
    ],
    honest:
      'Only a slice is shown: in one of our chromosomes some ten to twenty tubes end on each side. The arms, their seats, the lock of the rings and the scissors are drawn from structures, but where each stands was made up, and so was the packing of the DNA. The two copies are nearer to each other here than their seats are in life, where they are about a micrometre apart. How exactly cohesin holds two threads is still argued about: the single ring is the simplest idea. Left out are the proteins that feel the tension, those that help the arms to hold on to a shrinking tube, and a layer of others that also hold and pull. The tubes would go on getting shorter for some micrometres; here they do so by 34 nanometres.',
  },
  factory: {
    intro: [
      'In the [[nucleus]] of nearly every cell there is a dark spot, the nucleolus. It is a factory for one product: [[ribosome|ribosomes]], the machines that build all [[protein|proteins]]. A growing cell makes thousands of them each minute.',
      'The blue thread that winds through the picture is one [[gene]]. Dozens of machines read it at once, one behind the other. Each trails a yellow thread of [[rna|RNA]], and the farther it has come, the longer the thread. In an electron microscope that looks like a feather, or a fir tree.',
      'The RNA doesn’t wait to be finished. The end that comes out first is folded by the orange helpers into the small half of a ribosome, and cut off. What follows becomes the large half.',
      'Behind the gene swim halves that are nearly done. They leave through the [[nucleus|gates of the nucleus]], and meet only outside.',
    ],
    look: [
      ['polymerase1', 'Follow one: it moves on along the gene, and its thread gets longer.'],
      ['processome', 'At the ends of the RNA in the upper row.'],
      ['preLarge', 'On the RNA in the lower row, and many free ones behind.'],
      ['preSmall', 'Only free ones, as they are finished elsewhere.'],
      ['marker', 'Small and green, on the RNA.'],
    ],
    honest:
      'The gene is drawn at less than a third of its length, and its RNA is far too short and thin: stretched out it would be several micrometres long. How the thread lies was made up. The machines and both halves are drawn from structures, but the folders really come together piece by piece, and here they just grow. Which half is cut off when differs from cell to cell: in ours the cut often comes only after the whole RNA is made. Left out are the proteins that keep the gene open, and hundreds of kinds of helpers. The bends of the gene were put in so that all of it fits into the picture.',
  },
  motor: {
    intro: [
      'Many bacteria can swim, and they do it with a real motor. A ring turns in the inner [[membrane]], a shaft goes out through bearings, and a bent joint leads to a long stiff tail. It turns some hundreds of times each second.',
      'It runs on [[proton|protons]]. The cell pumps them out, and they flow back in through the green wheels around the ring. Each wheel turns the ring as one gear turns another.',
      'On the right is the nose of the bacterium: a honeycomb of receptors that taste what is in the water. The cell is too small to tell where there is more. So it swims and compares now with a moment ago.',
      'If things get better, it goes straight on. If they get worse, a small messenger swims over to the motor and turns it round. The cell tumbles, points somewhere else by chance, and tries again. That is enough to find food.',
    ],
    look: [
      ['rotorRing', 'Watch it turn, stop, and turn the other way.'],
      ['pusher', 'Eleven around the ring. Each turns about its own pin.'],
      ['hookPiece', 'It is bent, and yet it turns.'],
      ['nose', 'From above you see the honeycomb.'],
      ['messengerY', 'With a red mark they go to the ring, without one they come back.'],
    ],
    honest:
      'The front of both membranes was left out, or you could not see the motor. It turns about a thousand times slower here than in life. In an E. coli the nose sits at the end of the cell, and most motors farther away; here they were put side by side. The ring keeps its shape when it turns round, but the real one changes it, so that the pushers grip it on the other side. The parts come from three kinds of bacteria. Food, protons and red marks are drawn too large. Left out are the protein that wipes off the marks, the parts that let the cell get used to a taste, and the outer half of the rods of the tail, whose real shape is a corkscrew with turns two micrometres long.',
  },
  fork: {
    intro: [
      'Before a cell divides, it must copy all of its [[dna|DNA]]: two metres in each of your cells, in about eight hours. Tens of thousands of machines like this one share the work.',
      'The DNA runs in from the right. The machine splits it into its two strands, and each gets a new partner, drawn in pink. So each of the two new threads is half old and half new.',
      'The two strands point opposite ways, but an [[enzyme]] can build in only one direction. Above that is no problem. Below, the DNA is copied backwards, piece by piece, and the pieces are joined later.',
      'And there is another problem. The DNA comes wound on [[nucleosome|spools]]. Each spool must come off before the machine and be handed on behind it, to one thread or the other. Twice as much DNA needs twice as many spools, so new ones are brought.',
    ],
    look: [
      ['replisome', 'The ring in the middle is what splits the DNA.'],
      ['newDna', 'Pink. On the lower thread it is missing for a while.'],
      ['pieceMaker', 'Follow one: it starts at a yellow primer and runs away from the machine.'],
      ['spool', 'They come off on the right, and one goes up, the next one down.'],
      ['newSpool', 'In a lighter colour, brought from outside.'],
    ],
    honest:
      'The machine is drawn from a structure, but the DNA was laid through the picture so that you can follow it. In truth it is far more tangled, and the lower thread may be bent back to the machine. That spools go up and down in turns is made up: which thread gets the next one is chance. A spool often comes off in two halves, and here it stays whole. The DNA is wound on spools by a rule and not by forces. Left out are the protein that puts the clamps on, the one that joins the pieces, those that untwist the DNA ahead, and the ones that look for mistakes. The new DNA is not marked in life; the pink was put there for you.',
  },
  apoptosome: {
    intro: [
      'Cells that are damaged, or no longer needed, take themselves apart. It is called [[apoptosis]], and it happens in you all the time. This is the machine that gives the order.',
      'At the bottom is the edge of a [[mitochondrion]]. A small red [[protein]] works there, cytochrome c. It carries electrons, as in “The fold of a mitochondrion”. As long as it stays inside, all is well.',
      'When the outer skin gets holes, it leaks out. In the rest of the cell folded arms are waiting for just this. Each catches one red protein, unfolds, and joins with six others into a wheel.',
      'The wheel cuts nothing itself. It holds the starters close to each other, and that is what makes them work. They wake the executioners, the same ones that a killer cell wakes from outside in “A killer cell at work”.',
    ],
    look: [
      ['cytc', 'Red. Many are still between the two skins, and one sits at the end of each arm.'],
      ['apaf', 'Blue. Two finished wheels are behind, and one of them shows its other face.'],
      ['caspase9', 'Orange, on the hub. The bright pair is awake.'],
      ['caspase', 'White while asleep, and yellow when awake.'],
    ],
    honest:
      'The arms are measured, both folded and in the wheel. The way from one to the other is not: three stiff pieces are turned about their joints here. That the arms join one by one, in this order, is made up, and so is the timing: a real cell takes about five minutes to let out its cytochrome c. The folded arm is that of a mouse. The holes are far too small: the rings of the proteins that make them, Bax and Bak, are often some 400 nm wide, and they are left out here. So is the energy carrier that each arm needs. Where the working halves of the starters are is a guess, since they hang on loose threads and hardly show up in the measurements. Three are drawn; a wheel holds three to five. Everything has been moved close together, and three wheels in so small a place would be rare.',
  },
  carboxysome: {
    intro: [
      'This box is a carboxysome. It has twenty flat faces and twelve corners, and nothing in it is a [[membrane]]: the wall is made of [[protein]] only. A piece is cut out at the front, so that you can look in.',
      'It is there because of rubisco, the [[enzyme]] that takes carbon dioxide out of the air. Rubisco is slow, and it often takes oxygen by mistake. So the bacterium packs hundreds of them into a box, and fills the box with carbon dioxide.',
      'The gas itself would leak out of the cell. So it is brought in as bicarbonate, which can’t pass a membrane by itself, and is only turned back into gas inside of the box. There rubisco is waiting on all sides.',
      'The bacterium shown here lives on sulphur and needs no light. Cyanobacteria, which live on light in lakes and oceans, use the same trick. They do about a tenth of all photosynthesis on Earth.',
    ],
    look: [
      ['boxPlate', 'Blue. A whole box of this size has 990 of them, all alike.'],
      ['boxCorner', 'Gold, and only at the corners. They have five sides instead of six.'],
      ['boxRubisco', 'Pink. In the middle they stand in rows that wind around each other.'],
      ['boxAnhydrase', 'Green, on the inside of the wall.'],
      ['ribosome70', 'Outside. The box is about six times as wide.'],
    ],
    honest:
      'The plates, the corners, rubisco and the green machines are measured structures of this species. How the plates tile was measured in small boxes and carried over to a large one. Real boxes differ in size, and few are as regular. Rubiscos were counted in real ones: 274 on average, but anything from 200 to 350 is common, and in most the rows are shorter or missing. One green machine in the middle of each face is a guess that fits their number and where they seem to bind. The threads that hold rubisco at the wall have no fixed shape, so theirs is made up. Small molecules are drawn about ten times too large, and could never fit through the holes like this. That they go through these holes was worked out on computers and not seen, and in one such study the gas got through nearly as easily as bicarbonate. How the box keeps it in is still discussed. The crowd outside is that of another bacterium, E. coli.',
  },
  killer: {
    intro: [
      'Some of your white blood cells kill. They go from cell to cell and feel what each one holds out: small pieces of the [[protein|proteins]] it is making. If a piece comes from a [[virus]], the cell can’t be saved, and must die before the virus gets out.',
      'You look at the place where a killer, above, holds on to such a cell, below. On the left it feels for the right piece. Around that a ring of grips presses both skins together.',
      'In the middle a bag has opened into the gap. Out of it comes perforin. It settles on the skin of the other cell, lines up in a ring, and punches a hole.',
      'What goes in is not a poison that destroys. It is an order: granzyme makes a single kind of cut, and wakes the machines that every cell carries for its own death. The killer lets go and moves on to the next one.',
    ],
    look: [
      ['holderOne', 'The red dot in the middle is the piece of the virus.'],
      ['grip', 'On both sides, with a yellow handle below.'],
      ['perforin', 'The ring in front is cut, so that you can look through it.'],
      ['granzyme', 'Bright green. Some go through the hole.'],
      ['caspase', 'White while asleep, and yellow when awake.'],
    ],
    honest:
      'The place is drawn much too narrow. In truth the ring of grips is some ten micrometres around, the bags are three to ten times as wide, and only a few of them open. The order is the real one, but the times are not: the cell mends each hole within about a minute, and takes hours to die. The parts were put where they fit into the picture. The holes are drawn as complete rings of 22; many real ones are larger, smaller or only an arc. Left out are the second hand of the killer that holds the holder, the sugar-coated web that packs the poison, the motors that bring the bags, and what keeps the killer itself from harm. It was long thought that the granzyme goes in by another way, through bubbles; now most think it is through these holes.',
  },
  punch: {
    intro: [
      'Your blood is full of [[protein|proteins]] that do nothing until they meet a germ. Some thirty of them work together. They are called complement, and here you see how they end: with holes in the skin of a bacterium.',
      'It begins with a mark. [[antibody|Antibodies]] hold on to the bacterium, and where several sit side by side, a protein called C1 lands on their feet. That sets off [[enzyme|enzymes]], and those cover the place with white tags.',
      'At the tags, a ring begins. Its first parts reach into the outer [[membrane]]. Then C9 joins, eighteen times. Each one drifts in from the blood, unfolds, and goes straight down. There is no ring that waits on top.',
      'The killer cell does it the other way round: there, a whole ring forms first and then goes down at once. The two proteins are relatives. Both make a hole, one from your blood and the other from your cells.',
    ],
    look: [
      ['c9', 'The ring in front is cut in half. Another one is still an arc.'],
      ['c5b6', 'Its tall part stands up at one side of every ring.'],
      ['c3b', 'White, all over the skin. White blood cells also feel for these tags.'],
      ['c1', 'Like a bunch of six flowers, upside down.'],
      ['mbp', 'Orange, between the two skins, until there is a hole.'],
      ['wall', 'The net below the outer skin. It stays whole.'],
    ],
    honest:
      'The hole goes through the outer skin only, and it does not kill by itself. In one study, bacteria with tens to hundreds of rings on each square micrometre were still alive. They died after tens of minutes, when the outer skin tore and the cell swelled. The film stops long before that. It is also much too fast: on a test membrane it took about fifteen minutes until a first C9 went in, and about two more for the other seventeen. A space as small as this holds only one or two C9 at a time, and all that are needed were put here together. Many bacteria wear long sugar chains that keep the ring from closing. This one is a laboratory strain without them. Left out are the enzymes that make the tags and cut the first part of the ring, the small pieces that call for help, and the guard called CD59, which stops these rings on your own cells. No structure of the whole C1 was used: its heads are real, and the rest was drawn by hand, as was the way in which six antibodies stand together. C7 is drawn in the shape it has in the ring from the start. Free C9 is that of a mouse. How each part unfolds has not been seen, so it changes at once. Where everything sits was made up, and the skin has far fewer porins than a real one.',
  },
  synapse: {
    intro: [
      'This is a [[synapse]]. The cell above sends a message, and the one below receives it. They never touch.',
      'The sending cell is full of bubbles, each loaded with a few thousand molecules of a [[messenger]]. One bubble has just joined the skin of the cell, and its golden load pours into the gap.',
      'On the other side, blue receptors catch it. All of this takes about a thousandth of a second, and it happens in your brain while you read this.',
    ],
    look: [
      ['messenger', 'The message: a cloud of small molecules.'],
      ['vesicle', 'Bubbles that wait for their turn. Two are cut open.'],
      ['ampa', 'Receptors reach into the gap.'],
      ['snare', 'Ropes that pull a bubble to the skin.'],
      ['vatpase', 'Each bubble has one pump that fills it.'],
      ['scaffold', 'A mesh that keeps the receptors in place.'],
    ],
    honest:
      'The gold dots are an enlarged sample of the messenger. Their spread is drawn on a separate clock so it is slow enough to see. Many proteins on the bubbles and between the cells are left out.',
  },
  nucleus: {
    intro: [
      'The [[nucleus]] holds your [[gene|genes]]. It is wrapped in two [[membrane|membranes]], and the only way through is a gate like this one, 120 nm wide. The front half is cut away. The nucleus is below.',
      'The hole is full of loose chains. Small things slip through. Large ones only get in with a carrier that the chains let pass.',
      'Below, [[dna|DNA]] is wound on spools, the [[nucleosome|nucleosomes]]. Above, [[ribosome|ribosomes]] work: in our cells they are kept out of the nucleus.',
    ],
    look: [
      ['pore', 'About a thousand proteins, eight times the same around the hole.'],
      ['fg', 'Loose chains keep out what doesn’t belong.'],
      ['importin', 'Carriers that may pass, with their cargo.'],
      ['importCargo', 'Follow this gold protein through the centre of the pore.'],
      ['nucleosome', 'DNA wound on spools.'],
    ],
    honest:
      'The cargo and its path through the gate are schematic. The loose chains have no fixed shape, and how they keep things out is still debated. Fine threads on both sides of the gate are left out.',
  },
  virus: {
    intro: [
      'This is a whole coronavirus, cut in half. It is about 90 nm from side to side: small enough that a thousand of them could lie inside one of the bacteria in these pictures.',
      'The red spikes take hold of a cell. Inside there is almost nothing — bundles of the [[genome]] and the [[protein]] that packs it away. A [[virus]] brings no machines, no way to make [[atp|energy]] and no way to copy itself. It borrows all of that from the cell it gets into.',
      'The skin is borrowed too: it is a piece of the [[membrane]] of the last cell this virus left. Soap takes such a skin apart, which is why washing your hands works.',
    ],
    look: [
      ['spike', 'They lean on bendy stalks. The orange part grips a cell.'],
      ['rnp', 'The genome, packed into bundles that lie against the skin.'],
      ['mProtein', 'The most common protein here. It builds the virus.'],
      ['antibody', 'A few hold on to spikes. This is what a vaccine leaves behind.'],
      ['albumin', 'Outside the virus the fluid is nearly empty. Compare that with a cell.'],
    ],
    honest:
      'The width of the virus, the number of spikes and the number of bundles were measured; where each one lies is made up. The bundles are drawn from their measured size and round shape, not from a structure. The stalks under the spikes are too bendy to be seen, and are drawn as rods. Airway fluid also holds long sugary threads, which are left out.',
  },
  vaccine: {
    intro: [
      'On the left is a cell in an arm that has just had a vaccine, with the inside of the cell at the bottom. The vaccine is drops of fat, far too small to see. Each holds a few strands of [[messenger|messenger RNA]]: the instructions for one [[protein]], the spike of a coronavirus.',
      'The cell takes a drop in, and some of the strands get out of their bubble. [[ribosome|Ribosomes]] read them as they read the cell’s own messages. The new spikes travel to the skin of the cell and stand there, on show. There is no [[virus]] anywhere on this side: a spike alone can’t infect anyone.',
      'Cells of your defence find the spikes and learn their shape. In the weeks after, some of them make [[antibody|antibodies]] that fit it, and others remember it for longer. The next place, “How your defence learns”, shows how.',
      'On the right is a cell in an airway, some weeks later. A real coronavirus floats above it. To get in, its spikes must take hold of the receptors on the cell. Antibodies get to the spikes first.',
      'The message itself does not last: cells take RNA apart. It doesn’t go into the nucleus, where your [[dna|DNA]] is. In the first year, vaccines against this virus are thought to have saved between 14 and 20 million lives.',
    ],
    look: [
      ['drop', 'One has landed on the cell. Another is already inside, in a bubble.'],
      ['message', 'It slides out of the drop, and through both ribosomes.'],
      [
        'vaccineSpike',
        'Made in a folded sac, carried up in a small bubble, and shown on the skin.',
      ],
      ['receptor', 'What the virus wants to hold on to.'],
      ['antibody', 'In the last step they take hold of the spikes, one after another.'],
      ['rnp', 'The virus brings a whole genome. The vaccine brings the message for one part.'],
    ],
    honest:
      'Both halves and all steps are in one picture, though days and weeks lie between them. How a message gets out of its bubble is not well known: in one study of similar drops only one or two strands in a hundred made it. The hole is made up. The message is drawn as a short thread; stretched out, a real one would be more than a micrometre long. New spikes go through more stations on their way to the skin than are drawn, and the small bubble is drawn smaller than such bubbles are. The spikes have sugars on them that are left out. How the antibodies come and where exactly they hold on is made up, and they are far more crowded here than in an airway. The defence cells that learn the shape are too large to be in the picture, and they do more than make antibodies. A vaccine makes it harder for the virus to infect you, and much less likely that you get very ill. It doesn’t stop every infection.',
  },
  defence: {
    intro: [
      'This goes on where the vaccine left off, in a lymph node near the arm. Parts of four cells are here. Below, from left to right: a [[dendritic|dendritic cell]], a [[b-cell|B cell]], and a plasma cell. The one above is a helper [[t-cell|T cell]].',
      'The dendritic cell takes in what it finds and cuts it to pieces. It holds up the pieces on its skin, in holders called MHC. A T cell can’t see a whole spike. It feels along the holders for the one piece that its own receptor fits. When it finds it, it wakes up and multiplies.',
      'A B cell works the other way round: its receptors grip the whole spike. It takes the spike in, cuts it up too, and holds up the same pieces. So the T cell can recognise it, and gives it the go-ahead. That makes sure that two cells agree before anything is attacked.',
      'With the go-ahead the B cell multiplies. Its offspring try small changes to their receptors, and those that grip best go on. Some turn into plasma cells, which pour out thousands of [[antibody|antibodies]] a second. An antibody is the receptor of that B cell without its feet, so it fits the same spike.',
      'Other offspring stay behind as memory cells, for years. When the real [[virus]] comes, they are quicker.',
    ],
    look: [
      ['cathepsin', 'Scissors. They cut the spike up in a bubble of the dendritic cell.'],
      ['holder', 'Each holds one piece, in red. They carry it to the skin.'],
      ['tReceptor', 'Glides along the skin of the T cell until it fits a holder with its piece.'],
      ['bReceptor', 'It looks like an antibody on feet, and that is what it is.'],
      ['goAhead', 'The word of the T cell, and the ear of the B cell.'],
      ['antibody', 'Made in the sac on the right, and let out through the skin.'],
    ],
    honest:
      'The steps take days to weeks, and the four cells are never side by side like this. The T cell first meets the dendritic cell, and it or its offspring meets the B cell later. Each cell is some 10,000 nm wide, so only a scrap of each is here. The holder was measured with a piece of another protein in it, and the T cell’s receptor comes from two structures that were laid on each other. How the spike falls apart is made up, and so are the ways of all bubbles. Usually a spike reaches a B cell on the skin of another cell rather than loose. A T cell also needs a second signal from the dendritic cell to wake up, and there are killer T cells too; both are left out. The receptor of the B cell is of the kind called IgM, and the antibodies are IgG: cells switch from one to the other on the way.',
  },
  muscle: {
    intro: [
      'This is the inside of a heart muscle, seen along its threads. Thick ones and thin ones lie in a pattern so regular that muscle looks like a crystal.',
      'The orange heads are [[myosin]]. Each one grips a thin thread, bends, and lets go again. Together they drag the thin threads past the thick ones. That is all a muscle does: nothing in it shrinks, the threads slide.',
      'The red heads are resting, folded onto their own thread. A heart keeps many in reserve, for when you run up the stairs.',
    ],
    look: [
      ['pulling', 'Heads that hold on to a thin thread, two by two.'],
      ['resting', 'Heads that are folded away and save energy.'],
      ['thinThread', 'Each thin thread slides past the thick ones without getting shorter.'],
      ['troponin', 'The switch. Calcium turns it on at every beat.'],
      ['titin', 'The largest protein in your body runs along each thick thread.'],
    ],
    honest:
      'The threads and heads are measured structures. The pulling heads are from mouse muscle, and the others are from human hearts. The loop shows the direction of the slide and simplifies the timing of the heads. The layers are cut back so each is visible.',
  },
  cilium: {
    intro: [
      'Your airways are lined with tiny hairs that sweep dust and germs up and out, about ten times in every second. This is one of them, cut across. It is a quarter of a thousandth of a millimetre wide: 300 would fit side by side across a hair of your head.',
      'Nine double tubes stand in a ring around two single ones. The orange [[dynein|motors]] sit on one double tube and push along the next. All of the tubes are tied together, so instead of sliding apart they bend.',
      'Nearly the same pattern moves the tails of sperm, and single cells in a pond. It is more than a billion years old.',
    ],
    look: [
      ['outerArm', 'The strong motors, on the outside of the ring.'],
      ['innerArm', 'Seven kinds of finer motors, on the inside.'],
      ['spoke', 'As in a wheel, they reach for the pair in the middle.'],
      ['centralPair', 'Two single tubes that tell the hair which way to beat.'],
      ['filling', 'Look into a tube: it is lined from within.'],
    ],
    honest:
      'The double tubes come from a human airway and the central pair from mouse sperm. The animation shows how the section bends. The motor structures stay in one pose, while in life those on one side push and the others rest. The width of the ring was chosen so that each motor touches the next tube.',
  },
  phage: {
    intro: [
      'This is a [[phage]]: a [[virus]] that attacks bacteria and nothing else. It looks like a machine, and it is one. There are more of them on Earth than of anything that lives.',
      'The one behind has just landed. Its legs have found the skin of E. coli, and its tail is still a stretched spring.',
      'The one in front is cut open. Its spring has snapped, and has driven a hollow needle through the outer skin. Now its [[dna|DNA]] runs down through the needle. In half an hour the bacterium will burst, and let out more than a hundred new ones.',
    ],
    look: [
      ['sheath', 'The same 138 proteins, stretched behind and squeezed in front.'],
      ['phageDna', 'The DNA in the head, and one thread of it going into the cell.'],
      ['tailTube', 'The needle, through the outer skin.'],
      ['plate', 'A dome behind, a flat star in front.'],
      ['longFibre', 'Legs with knees. They choose the victim.'],
    ],
    honest:
      'Head, neck, tail and plate are measured structures of phage T4. The legs and pins are drawn as rods, and where they stand is made up. How the DNA is wound in the head is still debated; here it lies in simple layers. How far the needle reaches, and how the inner skin rises to meet it, follows pictures of real infections, but the heights are rough. The two would seldom land so close together.',
  },
  rod: {
    intro: [
      'You are at the back of the eye, inside a rod: a [[cell]] that sees in the dark. It is filled with a stack of about a thousand flat discs. Here are the edges of seven, cut back like stairs.',
      'Each disc is a sac of [[membrane]], packed with purple rhodopsin. Light that misses the first disc can still hit the next, or the hundredth.',
      'The yellow one has just caught light. A teal subunit carries the signal to an orange enzyme. The enzyme lowers the level of cGMP, which keeps the gates in the skin open. Watch the pale ions stop flowing in.',
    ],
    look: [
      ['litRhodopsin', 'The one that has caught light, with a transducin on it.'],
      ['transducin', 'The bright teal subunit heads for PDE6.'],
      ['rhodopsin', 'Half of the face of every disc is made of it.'],
      ['rimPair', 'Three rows of them bend the edge.'],
      ['pde6', 'The amplifier. It just fits between two discs.'],
      ['rodChannel', 'Gates in the skin that close in the light.'],
      ['rodIon', 'The enlarged pale dots show the inward flow slowing.'],
    ],
    honest:
      'The proteins are measured structures, from cows and people. Their places follow pictures of the eye of a mouse: the gap between the discs, the three rows in the rim, and how many bridges there are. In life every disc runs on for more than a thousand nanometres; the stairs are ours. That the bridges are PDE6 is likely, but not proven, and the rows in which rhodopsin stands are looser or tighter in one eye than in another. Much more swims between the discs than is shown.',
  },
  bud: {
    intro: [
      'Outside is above, and the cell is below. Cells cannot open a door for things that are too large for their gates. So they pull in a piece of their own skin, with the cargo in it.',
      'On the left it starts: [[protein|proteins]] with three legs hook together under the skin and bend it into a pit. In the middle, the bubble hangs on by a neck, and a golden spiral tightens around it.',
      'On the right a freed bubble moves inward, still inside its football-shaped cage. The cargo is iron, on its way from your blood into a cell.',
    ],
    look: [
      ['oneClathrin', 'One of the sixty that make up the cage, in another colour.'],
      ['dynamin', 'The spiral that cuts the neck.'],
      ['ironReceptor', 'It holds on to its red cargo, inside of the bubble too.'],
      ['ap2', 'Between the skin and the cage. It picks what goes in.'],
    ],
    honest:
      'A clathrin cage has only been solved in detail as a smaller barrel. Its legs were bent here to fit the edges of a football, which are as long. Real cages come in many sizes, and few are this regular. The bubble is as large as the cage leaves room for, and sits in the middle, while real ones often lie to one side. How many adaptors and receptors there are is a rough choice, the feet of the receptors are drawn by hand, and dozens of helpers are left out. The cell has been thinned out so that you can see the cages.',
  },
  redcell: {
    intro: [
      'You are inside a red blood cell, just above its skin. The front is left open so that you can see the floor.',
      'All of that red is haemoglobin, which carries oxygen. No other cell of yours is packed so tightly with one single [[protein]].',
      'Under it lies a net of springs. A red blood cell is wider than your thinnest vessels. It squeezes through them more than a thousand times a day, for four months, and the net pulls it back into shape every time.',
    ],
    look: [
      ['haemoglobin', 'This is why blood is red.'],
      ['spectrin', 'Watch the springs flex with the skin and pull it back.'],
      ['knot', 'Where six springs meet, on a very short thread.'],
      ['ankyrinComplex', 'Anchors that hold the net to the skin.'],
    ],
    honest:
      'The knot, one link of a spring, the anchors and the gates are measured structures. The path of each spring follows a model of spectrin at rest. Real nets are less even: some knots have five springs or seven, and springs often run side by side. How high the net lies above the skin is a rough choice. The skin has about a hundred kinds of protein, and four are shown.',
  },
  misfolded: {
    intro: [
      'A [[protein]] is a chain that usually folds into one shape, or stays loose. In some illnesses one kind of protein stacks up into long fibres instead. Here are four of them side by side, all at the same scale.',
      'In Alzheimer’s, Parkinson’s and prion disease the chain is pressed flat. Each [[molecule]] lies on the one before, like a sheet of paper on a pile, and the end of the pile is a mould for the next. The tau, amyloid-β and α-synuclein fibres shown here were taken from the brains of people who had died with these illnesses.',
      'Sickle cell disease is different. One [[amino-acid|amino acid]] in haemoglobin is changed, and this makes a sticky spot. Without oxygen, the haemoglobins hang together in ropes that bend [[cell|cells]] out of shape. When oxygen comes back, the ropes fall apart.',
      'Knowing these shapes helps in the search for medicines, and for ways to see such fibres in a living brain.',
    ],
    look: [
      ['tau', 'Orange, inside the nerve cell. The pale ones are still loose.'],
      ['amyloidBeta', 'Lime, outside the cell. A much shorter chain.'],
      ['synuclein', 'Turquoise. Its fibre is a single stack.'],
      ['prion', 'Pink. Watch the blue, healthy form being laid into it.'],
      ['sickleHaemoglobin', 'Red. The fibre is a rope of fourteen strands.'],
      ['oxygen', 'Comes in at the end, and undoes the red rope.'],
    ],
    honest:
      'In Alzheimer’s and Parkinson’s disease it is not settled how far the fibres cause the illness, and how far they follow from it. Real fibres are far longer. Only the part that is folded in them was measured: tau and α-synuclein are longer chains, and their loose ends, which stand out like fur, are left out, also on the loose molecules. How a molecule finds its place and is laid down was made up, and so was the end at which the fibres grow. In a brain this takes a very long time: the amount of clumped tau there doubles in about five years. Most fibres of α-synuclein that were seen were not twisted; the twisted ones are those that could be measured. The prion fibre and the healthy form are from mice. The sugars on them, and the anchor that holds the healthy form to the cell, are left out. No structure shows a whole fibre of haemoglobin. This one was put together from the pair of strands in a crystal, after a drawing of where the strands lie. How high the strands stand against each other, and which of them point down, was worked out or guessed here. Oxygen is drawn several times too large and is much too rare. There are fewer other molecules around the fibres than in a cell, and the space outside the cells, which is left empty here, is in truth full of sugars and proteins.',
  },
  pdh: {
    intro: [
      'This is pyruvate dehydrogenase, inside a [[mitochondrion]]. It links the two halves of your sugar burning: what is left of sugar goes in, and fuel for the citric acid cycle comes out.',
      'It takes three [[enzyme|enzymes]], one after another. The load never swims off in between. It hangs on the end of a long arm that swings from one enzyme to the next.',
      'One arm is picked out here, and shown slowly. In life they all do this at the same time, over and over.',
    ],
    look: [
      ['heroArm', 'Follow this arm. It does one whole round.'],
      ['pdhE1', 'E1 cuts pyruvate and loads the arm.'],
      [
        'pdhCore',
        'E2, sixty copies in a hollow ball. It passes the load on. Every arm grows out of it.',
      ],
      ['pdhE3', 'E3 makes the empty arm ready for the next load.'],
      ['citrate', 'Citrate synthase, the next enzyme. It takes up what is made here.'],
    ],
    honest:
      'The way of the arm between its stops, and how long each stop takes, were made up so that you can follow it. The film and the drifting around it do not run on one clock. In life the arms swing about at random until they hit the right place. Pyruvate, carbon dioxide, coenzyme A and NADH are drawn about five times too large, and only for the red arm. Where E1 and E3 sit is a guess, though their number and distance were measured. The core has only one kind of piece here, but in life about one in five is a close relative of E2. The crowd of the mitochondrion has been thinned out a lot.',
  },
  fat: {
    intro: [
      'When you eat more sugar than you need, your cells turn it into fat. This is the machine that does it: fatty acid synthase.',
      'It has two halves that work side by side. In the front one you can watch a fat grow. Each yellow ball stands for two carbons, and the orange one is the newest.',
      'A red shuttle carries the fat from stop to stop, one full round for every two carbons. After seven rounds the fat has 16 carbons, and is cut loose.',
    ],
    look: [
      ['shuttle', 'The shuttle. It is part of the machine, on a cord.'],
      ['fat', 'The fat, two carbons longer after each round.'],
      ['synthaseFat', 'Each colour does another job. All of them are in one single chain.'],
      ['cutter', 'The knob that lets the fat go at 16 carbons.'],
    ],
    honest:
      'The shuttle was caught at three of its stops, where it joins, at the water step and at the last change. At the other three it was laid on by hand, and its ways in between were made up. In life the fat is tucked deep into each part, and here it hangs in front so that you can count it. Each ball stands for two carbons and is far too large, and so are water, carbon dioxide and the two NADPH, which are drawn for the first round only. The knob that cuts the fat off is not seen in most structures, so its place is a guess. Both halves work in life, and the second one stands still here. The film and the drifting do not run on one clock, and the crowd has been thinned out.',
  },
  shredder: {
    intro: [
      'Old and broken [[protein|proteins]] can’t stay in a [[cell]]. This machine takes them apart: the proteasome. Its front has been cut away, so that you can see inside.',
      'It has blades, but only on the inside, where nothing gets by chance. To get in, a protein needs a tag of small yellow knobs, called ubiquitin.',
      'Then a motor pulls it in by its loose end. It comes undone like knitting, and leaves at the bottom in short pieces. Most are cut further into [[amino-acid|amino acids]], and used again.',
    ],
    look: [
      ['victim', 'The protein that is taken apart.'],
      ['tag', 'The tag. It is taken off first and used again.'],
      ['shredder', 'The proteasome. The motor is orange, the barrel blue.'],
      ['blade', 'The blades. Six of them, of three kinds.'],
    ],
    honest:
      'The way through the machine was measured with a protein caught inside, but how the green one comes undone, and how the pieces find their way out, was made up. The machine changes its shape while it works, and here it stands still. In life the pieces are 3 to 25 amino acids long, and here all have nine. The tail of the protein was added, the tags after the first are placed by hand, and nobody knows for sure through which gate most pieces leave. The film and the drifting do not run on one clock, and the crowd has been thinned out.',
  },
  clot: {
    intro: [
      'Your blood is always ready to turn solid. It carries long thin rods called fibrinogen, and nothing happens as long as their sticky knobs are covered.',
      'When you cut yourself, thrombin wakes up, in red. It cuts the covers off. Now the knobs in the middle of one rod fit the holes at the ends of two others, so the rods lock together by halves.',
      'Pairs of strands grow, lie side by side, and become fibres. The fibres make a net that holds back the blood until the skin has healed.',
    ],
    look: [
      ['fibrin', 'The rods. Gold in the middle, green at the ends.'],
      ['thrombin', 'Cuts off the covers. The clotting starts with it.'],
      ['cover', 'The covers. They keep the blood liquid.'],
      ['tier', 'Ties the ends together for good.'],
    ],
    honest:
      'In life this takes seconds to minutes, and thousands of rods. Here each one goes straight to its place, on a way that was made up. The rods are stiff here, while real ones bend. The steps along a strand and the 13 nanometres between pairs were measured, but how the pairs are turned was not. Covers, knobs and ties are drawn by hand and larger than they are, and only two of the four covers are shown. Fibres in real clots are mostly thicker, and blood cells and platelets, which start most clots, are left out.',
  },
  ldl: {
    intro: [
      'Fat and water don’t mix, so your blood carries cholesterol in little balls. They are called LDL. Each is about as wide as a [[ribosome]] and holds some 1,600 molecules of cholesterol, with a single enormous [[protein]] around it like a belt.',
      'Every cell needs some cholesterol for its [[membrane|membranes]]. The liver takes most of the balls out of the blood. On the skin of its cells stand receptors, drawn here as hands. One hand makes the round trip in about ten minutes, and does so hundreds of times in its life of about a day.',
      'What ends that life early is a small protein called PCSK9. A hand that carries it is not sent back up but broken down. People who are born with a PCSK9 that works too well have fewer hands, and far too much cholesterol in their blood.',
      'This is where some medicines step in: [[antibody|antibodies]] that catch PCSK9. In studies they lowered LDL by half or a little more.',
    ],
    look: [
      [
        'ldlBelt',
        'Orange. It is one of the largest proteins you have: one chain of 4,536 amino acids.',
      ],
      ['ldlFat', 'Yellow. The ball at the front left is cut in half, to show the oil inside.'],
      [
        'ldlHand',
        'Turquoise. Watch one of them fold up in the bubble, and the other stay stretched.',
      ],
      ['pcsk9', 'Pink, and small. There are only three here, and one is enough to end a hand.'],
      ['clathrin', 'Blue. A cage that builds itself, and falls apart once the bubble is free.'],
    ],
    honest:
      'The belt, the hand and PCSK9 are measured structures, and so is how they hold on to each other. The fat was in none of them, so it is made to fit into the belt. The stalk of the hand, and a piece in its middle, are drawn by hand. In the measurement two hands held two balls together, and that one hand uses both places on the same ball is a guess. The outer fingers of the hand with PCSK9 were missing, and are lent from the other. How the hand gets from stretched to folded is not known, so it simply changes. The way in, the letting go and the breaking down happen in different places in a real cell, and take minutes to hours. Here they share one bubble and forty seconds. How bubbles split and join is only hinted at, and what pinches the neck is left out. A real bubble carries many kinds of cargo, and hands stand much farther apart. The antibody is a common one from a mouse, put where a real one was seen to hold PCSK9. This is not advice about health: ask a doctor about that.',
  },
  crispr: {
    intro: [
      'Bacteria catch viruses too, and some of them keep a memory of it. They cut a short piece out of the [[dna|DNA]] of a [[phage|virus]] and store it among their own [[gene|genes]]. This store is called CRISPR.',
      'From each stored piece the [[cell]] makes a copy in [[rna|RNA]], the guide. A [[protein]] called Cas9 takes it and searches with it. DNA with the same twenty letters must come from a virus that was here before.',
      'It does not read all of the DNA. It feels for three letters, a kind of password, and only beside those does it open the [[double-helix|double helix]] and compare. If all fits, it cuts both strands.',
      'In 2012 it was shown that a guide can be written by hand. Since then people have used Cas9 to cut DNA at a place of their choice, also in plants, animals and human cells. The cell mends the cut, and in doing so a gene can be switched off or changed.',
    ],
    look: [
      ['cas9', 'The one in front finds its place. Three more are still searching.'],
      ['guideRna', 'Red. Its first twenty letters do the comparing, and the rest is a handle.'],
      ['virusDna', 'Yellow, with the passwords that are tried in green.'],
      ['memoryMaker', 'Cuts pieces out of new viruses and stores them.'],
      ['dna', 'The bacterium’s own DNA, behind.'],
    ],
    honest:
      'One Cas9 needs about six hours to find a single place in the DNA of a bacterium, and holds on to each wrong one for less than a thirtieth of a second. This was measured with one that can’t cut. Here it takes seconds and three tries. A few balls of the Cas9 in front were left out, so that you can look in at the guide. The six shapes of Cas9 are separate structures, frozen in place. It changes from one to the next at once, because nobody has filmed the ways in between. While it is not on DNA it is probably more open than drawn: that shape is known only in part. The course of the DNA outside of Cas9, the loop of the pushed-aside strand, the loose half of the guide, the wrong places and the way in which it all ends were made up. Passwords are much more common than shown: there is one about every nine letters. Cas9 and its guide come from Streptococcus, the memory keeper and the crowd from E. coli. In life the guide is made of two pieces of RNA; this is the joined one from the laboratory. The enzymes that eat the cut DNA are left out, and the crowd has been thinned out.',
  },
};

export function textOf(id: string): SceneText {
  const text = TEXTS[id];
  if (!text) throw new Error(`There is no text for ${id}`);
  return text;
}
