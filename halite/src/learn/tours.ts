export interface TourQuestion {
  readonly text: string;
  readonly choices: readonly string[];
  readonly right: string;
  readonly because: string;
}

export interface Step {
  readonly title: string;
  /** Words in [[ ]] are explained in the glossary. */
  readonly text: string;
  /** Commands that make what the step is about, from nothing. */
  readonly show: string;
  readonly question?: TourQuestion;
}

export interface Tour {
  readonly id: string;
  readonly title: string;
  readonly about: string;
  readonly minutes: number;
  readonly steps: readonly Step[];
  /** Where the simple story stops being the whole story. */
  readonly beyond: string;
}

export const TOURS: readonly Tour[] = [
  {
    id: 'start',
    title: 'What is a crystal?',
    about: 'Begin here. Nothing has to be known before.',
    minutes: 5,
    steps: [
      {
        title: 'A grain of salt',
        show: 'open salt; grain on',
        text: 'Look at table salt through a magnifying glass, and you see small cubes with flat sides. Nobody cut them. They grew like that. Why cubes? The answer is inside. Turn the grain by dragging, then go on.',
      },
      {
        title: 'Closer, to the atoms',
        show: 'open salt; repeat 3 3 3; style space-filling; cell off',
        text: 'This is a tiny corner of the grain, enlarged about fifty million times. Everything is made of [[atom|atoms]], and salt has two kinds: sodium and chlorine. The legend at the top tells which is which. The balls touch, and so there is hardly any room between them.',
      },
      {
        title: 'A pattern',
        show: 'open salt; repeat 3 3 3; cell off; look c',
        text: 'Here the balls are smaller, so that you can look in. Sodium, chlorine, sodium, chlorine: they take turns in every direction, like the squares of a chessboard, but in three dimensions. It goes on like this without a mistake through millions of atoms. A solid with a pattern that repeats is a [[crystal]].',
      },
      {
        title: 'The box that repeats',
        show: 'open salt; repeat 1 1 1; cell on',
        text: 'To describe the whole crystal, one small box is enough. Copies of it, put side by side, make the grain. It is called the [[unit-cell|unit cell]]. Pull the Grow slider under the picture, and see the crystal come out of the box.',
      },
      {
        title: 'One for one',
        show: 'open salt; repeat 1 1 1; trim on; style space-filling',
        text: 'Atoms at the sides of the box also belong to the boxes next to it, so here they are cut off where the box ends. Now count: the pieces of sodium make four whole atoms, and those of chlorine four as well. As many of one as of the other. That is what the [[formula]] NaCl says.',
        question: {
          text: 'How many boxes share an atom that sits at a corner?',
          choices: ['Two', 'Four', 'Eight'],
          right: 'Eight',
          because: 'Eight boxes meet at each corner, so an eighth of the atom is in each.',
        },
      },
      {
        title: 'Who holds on to whom',
        show: 'open salt; repeat 2 2 2; cell off; isolate 0@1:1:1',
        text: 'Sodium has given away an [[electron]] and is positive. Chlorine has taken it and is negative. Opposites attract, so each sodium surrounds itself with chlorine: left, right, front, back, above and below. Those are its six [[neighbours|nearest neighbours]]. Chlorine does the same with sodium.',
      },
      {
        title: 'So that is why',
        show: 'open salt; repeat 4 4 4; cell off; style space-filling; look 5 2 1',
        text: 'A layer of atoms is finished most easily when it is flat, because a new atom sticks best in a corner, where it has the most neighbours. So grains grow with flat sides, along the layers of the pattern. The box is a cube, and the grain becomes one as well.',
      },
      {
        title: 'From here to the grain',
        show: 'open salt; grain on',
        text: 'A grain half a millimetre wide has almost 900,000 boxes along each edge. All of its shape comes from one box you can count on your fingers. Other materials have other boxes, and grow other shapes.',
        question: {
          text: 'What makes a solid a crystal?',
          choices: [
            'It is clear and shiny',
            'Its atoms are in a pattern that repeats',
            'It has flat sides',
          ],
          right: 'Its atoms are in a pattern that repeats',
          because:
            'A piece of iron is dull and has no flat sides, but it is made of crystals. Cut glass is clear and has flat sides, and isn’t one.',
        },
      },
    ],
    beyond:
      'Real grains have mistakes in the pattern: places without an atom, layers that end, other elements that got in. Most of what makes steel hard and a ruby red comes from these mistakes.',
  },
  {
    id: 'salt',
    title: 'Salt',
    about: 'Why one-to-one, why six neighbours, and why the grains are cubes.',
    minutes: 6,
    steps: [
      {
        title: 'Two kinds of ions',
        show: 'open salt; style space-filling',
        text: 'Sodium gives one [[electron]] to chlorine. Both are now [[ion|ions]]: Na⁺ and Cl⁻. Chloride is the large one. It has an electron more than the atom, and sodium one less.',
      },
      {
        title: 'Chloride alone',
        show: 'open salt; hide Na; style space-filling; layers on',
        text: 'Leave out sodium for a moment. The chloride ions are at the corners of the cube and in the middle of its faces. Seen along the diagonal, they lie in layers A, B, C: it is [[ccp|cubic close packing]], a little spread out.',
      },
      {
        title: 'Sodium in the holes',
        show: 'open salt; polyhedra Na',
        text: 'Between six chloride ions there is an [[octahedral-hole|octahedral hole]]. There are as many of these holes as chloride ions, and sodium is in all of them. So there must be as many sodium as chloride ions: one-to-one.',
      },
      {
        title: 'Six each',
        show: 'open salt; repeat 2 2 2; cell off; isolate 4@0:0:0',
        text: 'Now start from a chloride ion. It also has six neighbours, at the corners of an [[octahedron]]. You could swap the two kinds and the crystal would look the same.',
        question: {
          text: 'Each sodium has six chlorides. If there were two chlorides for each sodium, how many sodiums would each chloride have?',
          choices: ['Three', 'Six', 'Twelve'],
          right: 'Three',
          because:
            'Every contact has two ends. Six from each sodium, shared among two chlorides, is three each. That is what rutile does.',
        },
      },
      {
        title: 'Where it splits',
        show: 'open salt; repeat 2 2 2; plane 1 0 0 family',
        text: 'Hit a crystal of salt, and it splits along these [[plane|planes]]. Each has as many positive as negative ions, so it is neutral, and it holds on to the next one less than along other cuts.',
      },
      {
        title: 'And so, cubes',
        show: 'open salt; grain on',
        text: 'The six faces of a grain of salt are the planes (1 0 0), (0 1 0) and (0 0 1), each from two sides.',
      },
    ],
    beyond:
      'Balls with a whole charge explain a lot, but the electrons aren’t handed over completely. And cubes aren’t certain: salt that grows in water with a little urea makes octahedra.',
  },
  {
    id: 'metals',
    title: 'Three ways to stack metal atoms',
    about: 'Copper, magnesium and iron, and why metals bend.',
    minutes: 7,
    steps: [
      {
        title: 'One layer of balls',
        show: 'stack A',
        text: 'All atoms of a metal are alike, and they attract each other from all sides. So they pack like oranges in a box. In a single layer each ball touches six others.',
      },
      {
        title: 'The second layer',
        show: 'stack AB',
        text: 'The next layer lies in the dips of the first. There are two sets of dips, but only room for one of them: B or C. So far it makes no difference which.',
      },
      {
        title: 'The third layer decides',
        show: 'stack ABA',
        text: 'Now it does. Put the third layer right over the first, ABA, and go on like this. The result is [[hcp|hexagonal close packing]]: magnesium, zinc, titanium.',
      },
      {
        title: 'Or like this',
        show: 'stack ABC',
        text: 'Or use the dips that are still free: ABC. The result is [[ccp|cubic close packing]]: copper, silver, gold, aluminium. In both, each atom touches twelve others, and 74 % of the space is filled.',
      },
      {
        title: 'The cube in it',
        show: 'open copper; layers on; repeat 2 2 2; style space-filling; plane 1 1 1',
        text: 'Where is the cube in ABC? It stands on a corner. The layers are across its diagonal, as the plane shows.',
      },
      {
        title: 'Iron is different',
        show: 'open iron; repeat 2 2 2; style space-filling',
        text: 'Iron isn’t close-packed at room temperature. There are atoms at the corners of a cube and one in the middle: [[bcc|body-centred cubic]]. Each atom touches eight others, and only 68 % of the space is filled.',
        question: {
          text: 'Which of these has the least empty space?',
          choices: ['Iron', 'Copper', 'They are the same'],
          right: 'Copper',
          because: 'Copper is close-packed: 74 % is filled, and only 68 % in iron.',
        },
      },
      {
        title: 'Why metals bend',
        show: 'open copper; repeat 3 3 3; layers on; look 1 -1 0',
        text: 'Seen from the side, the layers are smooth. A push can slide one over the next, and it lands in a place just like the one before. The [[metallic-bond|shared electrons]] don’t mind. In copper there are such layers in four directions, in magnesium only in one. So copper bends easily, and magnesium cracks.',
      },
    ],
    beyond:
      'Whole layers don’t slide at once. A small fault, a dislocation, runs through the crystal, as a wrinkle moves through a carpet. And the packing of balls doesn’t tell why iron chooses its structure: that is down to its electrons and its magnetism. Above 912 °C iron is close-packed as well.',
  },
  {
    id: 'carbon',
    title: 'Diamond and graphite',
    about: 'The same atoms make the hardest material, and pencil lead.',
    minutes: 5,
    steps: [
      {
        title: 'Only carbon',
        show: 'open diamond',
        text: 'A diamond is nothing but carbon, the element that also makes soot and coal. What is special is how the atoms hold on to each other.',
      },
      {
        title: 'Four strong arms',
        show: 'open diamond; repeat 2 2 2; isolate 0@1:1:1',
        text: 'Each carbon has four neighbours, at the corners of a [[tetrahedron]]. It shares electrons with each: these are [[covalent-bond|covalent bonds]], among the strongest there are.',
      },
      {
        title: 'No weak direction',
        show: 'open diamond; repeat 2 2 2; cell off',
        text: 'The net goes on in all directions. To scratch it, many strong bonds have to break at once. The crystal is one single huge molecule.',
      },
      {
        title: 'Now in sheets',
        show: 'open graphite; repeat 3 3 1; cell off',
        text: 'In [[graphite]], each carbon has only three neighbours, in a flat sheet of six-sided rings. Within the sheet the bonds are even stronger than in diamond.',
      },
      {
        title: 'What a pencil does',
        show: 'open graphite; repeat 3 3 1; look a',
        text: 'Seen from the side, the sheets are 3.35 Å apart, more than twice as far as neighbours in a sheet. Only a [[van-der-waals|weak attraction]] holds them together. A pencil leaves thin stacks of sheets on the paper.',
        question: {
          text: 'Which of the two conducts electricity?',
          choices: ['Diamond', 'Graphite', 'Neither'],
          right: 'Graphite',
          because:
            'Three bonds need only three of carbon’s four outer electrons. The fourth is shared by the whole sheet, and can move.',
        },
      },
      {
        title: 'Side by side',
        show: 'open graphite; open diamond; beside graphite',
        text: 'Turn them together. The same atoms, arranged differently: these are [[polymorph|polymorphs]]. Graphite is the more stable of the two. Diamond turns into it, but at room temperature that takes longer than the world has existed.',
      },
    ],
    beyond:
      'Graphite isn’t slippery by itself: it needs a little water or air between the sheets. In space it is a poor lubricant.',
  },
  {
    id: 'ice',
    title: 'Ice',
    about: 'An open net, and why ice floats.',
    minutes: 4,
    steps: [
      {
        title: 'Molecules in a crystal',
        show: 'open ice',
        text: 'Here whole water molecules are the pattern: one oxygen, and two hydrogens held tightly.',
      },
      {
        title: 'Four neighbours',
        show: 'open ice; repeat 2 2 1; cell off; bonds O H 1.85',
        text: 'Each molecule has four others around it. It points its two hydrogens at two of them, and the other two point one at it. These longer links are [[hydrogen-bond|hydrogen bonds]].',
      },
      {
        title: 'Rings of six',
        show: 'open ice; repeat 2 2 1; cell off; bonds O H 1.85; look c',
        text: 'From above you see rings of six, and an empty channel in the middle of each. The six arms of a snowflake come from here.',
      },
      {
        title: 'Mostly holes',
        show: 'open ice; repeat 2 2 1; cell off; style space-filling; radii vdw; look c',
        text: 'Even with the molecules at their full size, the channels stay open. When ice melts, the net breaks down, and molecules slip into the gaps. Water takes up less space than the ice it came from.',
        question: {
          text: 'What would happen to lakes in winter if ice were denser than water?',
          choices: ['They would freeze from the bottom', 'Nothing much', 'They would never freeze'],
          right: 'They would freeze from the bottom',
          because:
            'New ice would sink. As it is, it floats on top and keeps the water below from freezing.',
        },
      },
    ],
    beyond:
      'In real ice, which way each molecule points is random, within the rule that one hydrogen is on every link. This model has a regular order, so that it can be drawn. There are about twenty other kinds of ice, most of them only at high pressure.',
  },
  {
    id: 'holes',
    title: 'From packing to compounds',
    about: 'Fill the gaps between balls, and get salt, zinc blende and more.',
    minutes: 6,
    steps: [
      {
        title: 'What is between the balls',
        show: 'open copper; holes both',
        text: 'Even in close packing, a quarter of the space is empty. The gaps are of two kinds. Each is a [[hole]] that a smaller atom could sit in.',
      },
      {
        title: 'Among six',
        show: 'open copper; holes octahedral',
        text: 'An [[octahedral-hole|octahedral hole]] is among six balls. There is one for every ball.',
      },
      {
        title: 'Among four',
        show: 'open copper; holes tetrahedral',
        text: 'A [[tetrahedral-hole|tetrahedral hole]] is among four. It is smaller, and there are two for every ball.',
      },
      {
        title: 'Fill all the large ones',
        show: 'stack ABC octahedral; style ball-and-stick; bonds on; repeat 2 2 1',
        text: 'Put a small atom in every octahedral hole of an ABC packing, and you have made the structure of salt.',
      },
      {
        title: 'Fill half of the small ones',
        show: 'stack ABC tetrahedral-half; style ball-and-stick; bonds on; repeat 2 2 1',
        text: 'With every second tetrahedral hole filled you get zinc blende. If all are filled, there are two small atoms for each large one: that is lithium oxide.',
        question: {
          text: 'Large atoms X are close-packed, and small atoms M fill half of the octahedral holes. What is the formula?',
          choices: ['MX', 'MX₂', 'M₂X'],
          right: 'MX₂',
          because:
            'There is one octahedral hole for each X, and half of them are filled: half an M for each X.',
        },
      },
      {
        title: 'The same with AB',
        show: 'stack AB octahedral; style ball-and-stick; bonds on; repeat 3 3 1',
        text: 'Start from AB instead, and the same recipe gives nickel arsenide and wurtzite. A handful of rules makes most of the structures in a textbook. In the Packing tab you can try them all.',
      },
    ],
    beyond:
      'In most of these compounds the large ions don’t touch: the small ones push them apart. “Close-packed” then tells how they are arranged, and not how near they are.',
  },
  {
    id: 'caesium',
    title: 'Caesium chloride',
    about: 'Eight neighbours, and why it is not “body-centred”.',
    minutes: 4,
    steps: [
      {
        title: 'A larger ion',
        show: 'open caesium-chloride; style space-filling',
        text: 'Caesium is in the same column as sodium, but it is much larger. More chloride ions fit around it.',
      },
      {
        title: 'Eight, in a cube',
        show: 'open caesium-chloride; repeat 2 2 2; polyhedra Cs',
        text: 'Each caesium has eight chlorides, at the corners of a cube. In salt, sodium has only six.',
      },
      {
        title: 'And eight the other way',
        show: 'open caesium-chloride; repeat 2 2 2; polyhedra Cl',
        text: 'Chloride has eight caesiums as well. One to one again.',
      },
      {
        title: 'A trap',
        show: 'open iron; open caesium-chloride; beside iron',
        text: 'It looks like iron: corners, and one in the middle. But iron has the same atom in both places. In caesium chloride the middle is another kind, so it isn’t a [[lattice-point|lattice point]]. The lattice has points only at the corners: it is primitive cubic.',
        question: {
          text: 'How many lattice points does one cell of caesium chloride have?',
          choices: ['One', 'Two', 'Eight'],
          right: 'One',
          because:
            'Eight corners with an eighth each. Around each lattice point is one caesium and one chloride: the basis.',
        },
      },
      {
        title: 'X-rays agree',
        show: 'open iron; open caesium-chloride; pattern compare iron',
        text: 'With X-rays one can see the difference. A body-centred crystal has no peak for (1 0 0), because the atoms in the middle cancel it. Caesium chloride has one.',
      },
    ],
    beyond:
      'The size of the ions is a guide and not a law. By the rule of thumb, some compounds with the structure of salt should have eight neighbours. Caesium chloride itself changes to the salt structure when it is heated above about 470 °C.',
  },
  {
    id: 'zinc',
    title: 'Zinc blende and wurtzite',
    about: 'One compound, two ways to stack it.',
    minutes: 4,
    steps: [
      {
        title: 'Zinc blende',
        show: 'open zinc-blende',
        text: 'Zinc sulfide is what most zinc is made from. Each zinc has four sulfurs around it, and each sulfur four zincs, always as a [[tetrahedron]].',
      },
      {
        title: 'Diamond with two atoms',
        show: 'open diamond; open zinc-blende; beside diamond',
        text: 'Next to diamond you see that the net is the same. Here, two elements take turns. Gallium arsenide, for lasers and radio chips, is built like this too.',
      },
      {
        title: 'Its layers',
        show: 'open zinc-blende; repeat 2 2 2; layers on; look 1 -1 0',
        text: 'The sulfurs lie in [[layers-abc|layers A, B, C]].',
      },
      {
        title: 'Wurtzite',
        show: 'open wurtzite; repeat 3 3 2; layers on; look 1 0 0',
        text: 'In wurtzite, the third layer is over the first again: A, B, A, B.',
      },
      {
        title: 'Almost the same',
        show: 'open wurtzite; open zinc-blende; beside wurtzite',
        text: 'Around each atom nothing has changed: the same four neighbours at the same distance. Only the ones after them differ. So the two have nearly the same energy, and both are found in nature.',
        question: {
          text: 'How do the two differ in density?',
          choices: ['Wurtzite is much denser', 'Zinc blende is much denser', 'Hardly at all'],
          right: 'Hardly at all',
          because: 'Both kinds of close packing fill the same part of the space.',
        },
      },
    ],
    beyond:
      'There are also crystals of zinc sulfide with long mixed stackings, such as ABCACB. More than 150 have been described.',
  },
  {
    id: 'two-to-one',
    title: 'Fluorite and rutile',
    about: 'When there are two of one ion for each of the other.',
    minutes: 5,
    steps: [
      {
        title: 'Two fluorides for each calcium',
        show: 'open fluorite',
        text: 'Calcium has two charges to give and fluorine takes one, so there have to be two fluorides for every calcium: CaF₂.',
      },
      {
        title: 'Eight and four',
        show: 'open fluorite; repeat 2 2 1; polyhedra Ca',
        text: 'Each calcium has eight fluorides around it, in a cube. But each fluoride has only four calciums. Eight is to four as two to one: the numbers of [[neighbours]] always follow the formula.',
      },
      {
        title: 'The other way round',
        show: 'open fluorite; polyhedra F',
        text: 'Seen from fluorine: every fluoride is in a [[tetrahedron]] of calciums. The calciums are close-packed, and fluoride fills all of the [[tetrahedral-hole|small holes]].',
      },
      {
        title: 'A smaller ion',
        show: 'open rutile; repeat 2 2 2; polyhedra Ti',
        text: 'Titanium in rutile is small, and only six oxygens fit around it. Its octahedra make long chains.',
      },
      {
        title: 'Six and three',
        show: 'open rutile; repeat 2 2 2; isolate 2@1:1:1',
        text: 'So each oxygen can have only three titaniums, in a flat triangle.',
        question: {
          text: 'In quartz, SiO₂, each silicon has four oxygens. How many silicons has each oxygen?',
          choices: ['One', 'Two', 'Four'],
          right: 'Two',
          because: 'Four contacts from each silicon, for two oxygens: two each.',
        },
      },
      {
        title: 'White paint',
        show: 'open rutile; open anatase; beside rutile',
        text: 'Rutile and anatase are both TiO₂, with octahedra joined in different ways. The white of most paint is one of them: they bend light more than nearly anything else, and so scatter all of it.',
      },
    ],
    beyond:
      'The bond between titanium and oxygen is partly covalent. Calling it Ti⁴⁺ is good for counting, but the real charge is far less than four.',
  },
  {
    id: 'perovskite',
    title: 'Perovskite',
    about: 'Octahedra joined at the corners, tilting, and solar cells.',
    minutes: 5,
    steps: [
      {
        title: 'A frame',
        show: 'open rhenium-trioxide; repeat 2 2 2; polyhedra Re',
        text: 'Start with rhenium trioxide: [[octahedron|octahedra]] that share all their corners. In the middle of eight of them is an empty room.',
      },
      {
        title: 'Someone moves in',
        show: 'open perovskite; repeat 2 2 2; polyhedra Ti',
        text: 'Put a large ion in the room and you have a [[perovskite]]. Here it is strontium, with titanium in the octahedra.',
      },
      {
        title: 'Twelve neighbours',
        show: 'open perovskite; repeat 2 2 2; isolate 0@1:1:1',
        text: 'Strontium touches twelve oxygens, four times three around the middle of the room.',
      },
      {
        title: 'Too small for the room',
        show: 'open calcium-titanate; repeat 2 2 1; polyhedra Ti',
        text: 'Calcium is smaller than strontium. It can’t fill the room, and so the octahedra tilt until it fits. The cell isn’t a cube any more.',
      },
      {
        title: 'Compare',
        show: 'open perovskite; repeat 2 2 2; polyhedra Ti; open calcium-titanate; repeat 2 2 1; polyhedra Ti; beside perovskite',
        text: 'Small tilts and shifts like these decide what a perovskite can do. In barium titanate, titanium sits a little off the middle, and the crystal becomes electric when it is squeezed. Gas lighters use a relative of it.',
        question: {
          text: 'What do all perovskites have in common?',
          choices: ['They have titanium in them', 'Octahedra that share corners', 'They are cubic'],
          right: 'Octahedra that share corners',
          because: 'The elements can be changed almost at will, and many perovskites are tilted.',
        },
      },
    ],
    beyond:
      'In the perovskites of new solar cells, the large ion is a small molecule, and the frame is of lead and iodine. They turn sunlight into current as well as silicon does, but water destroys them. That is why they aren’t on every roof yet.',
  },
  {
    id: 'spinel',
    title: 'Spinel and magnetite',
    about: 'Two kinds of holes filled at once, and a natural magnet.',
    minutes: 4,
    steps: [
      {
        title: 'A gem',
        show: 'open spinel',
        text: 'Spinel, MgAl₂O₄, looks crowded. But the oxygens are simply [[close-packing|close-packed]], and the metals are in the holes between them.',
      },
      {
        title: 'Small holes',
        show: 'open spinel; polyhedra Mg',
        text: 'Magnesium is in one eighth of the [[tetrahedral-hole|tetrahedral holes]].',
      },
      {
        title: 'Large holes',
        show: 'open spinel; polyhedra Al',
        text: 'Aluminium is in half of the [[octahedral-hole|octahedral holes]].',
      },
      {
        title: 'Magnetite',
        show: 'open magnetite; color by site; polyhedra Fe',
        text: 'Magnetite has the same structure with iron in both kinds of holes. Some iron has a charge of two and some of three.',
      },
      {
        title: 'Why it is a magnet',
        show: 'open magnetite; color by site',
        text: 'Every iron atom is a tiny magnet. Those in the small holes point one way, and those in the large holes the other. There are twice as many of the second kind, and so some magnetism is left over.',
        question: {
          text: 'What if there were as many of one kind as of the other, equally strong?',
          choices: ['A stronger magnet', 'No magnet at all', 'No difference'],
          right: 'No magnet at all',
          because:
            'The two would cancel. Such materials are called antiferromagnets. Rust red, Fe₂O₃, is very nearly one.',
        },
      },
    ],
    beyond:
      'In the large holes, electrons hop between iron atoms so quickly that none is really Fe²⁺ or Fe³⁺ for long. That is why magnetite is black and conducts.',
  },
  {
    id: 'battery',
    title: 'A battery cathode',
    about: 'Layers that lithium moves in and out of.',
    minutes: 4,
    steps: [
      {
        title: 'Inside a phone',
        show: 'open battery',
        text: 'Lithium cobalt oxide was the material that made small rechargeable batteries possible. It is still in many phones.',
      },
      {
        title: 'Shelves',
        show: 'open battery; repeat 3 3 1; look 1 1 0; polyhedra Co',
        text: 'Cobalt and oxygen make flat sheets of octahedra. Between the sheets lies lithium, like books on shelves.',
      },
      {
        title: 'Charging',
        show: 'open battery; repeat 3 3 1; look 1 1 0; polyhedra Co; hide Li',
        text: 'Charging pulls lithium ions out, through the liquid, and into graphite on the other side. Here all of it is gone. In a real battery about half has to stay, or the sheets fall apart.',
      },
      {
        title: 'Using it',
        show: 'open battery; repeat 3 3 1; look 1 1 0; polyhedra Co',
        text: 'When the phone is used, lithium returns to its shelves, and electrons take the way through the phone. That is the current.',
        question: {
          text: 'Why is lithium good for this?',
          choices: ['It is small and light', 'It is magnetic', 'It is cheap'],
          right: 'It is small and light',
          because:
            'Small ions move easily between the sheets. A light battery stores more for its weight.',
        },
      },
      {
        title: 'The other side',
        show: 'open graphite; repeat 3 3 1; look a',
        text: 'At the other end of the battery the lithium sits between the sheets of [[graphite]]: another structure with shelves.',
      },
    ],
    beyond:
      'Cobalt is expensive, and often mined under terrible conditions. Newer batteries replace most of it by nickel and manganese in the same structure, or use iron phosphate, with another one.',
  },
  {
    id: 'teeth',
    title: 'Tooth enamel',
    about: 'What your teeth are made of, and what fluoride changes.',
    minutes: 4,
    steps: [
      {
        title: 'A mineral you grew',
        show: 'open enamel',
        text: 'Enamel is the hardest thing in your body. Almost all of it is this mineral, hydroxyapatite: calcium, phosphate and a little OH.',
      },
      {
        title: 'Phosphate',
        show: 'open enamel; polyhedra P',
        text: 'Phosphorus always has four oxygens around it, in a [[tetrahedron]]. These groups stay together. Calcium lies between them.',
      },
      {
        title: 'A channel',
        show: 'open enamel; repeat 2 2 1; polyhedra P; look c',
        text: 'Look along the c axis. At the corners of the cell are channels, ringed by calcium. The OH groups are in there, one behind the other.',
      },
      {
        title: 'Fluoride',
        show: 'open enamel; repeat 1 1 3; polyhedra P; look a',
        text: 'Bacteria on teeth make acid from sugar. The acid takes away OH, and the crystal dissolves. Fluoride from toothpaste can take the place of OH. It fits better, and acid attacks it less.',
        question: {
          text: 'Why is a small change in the channel enough to protect a tooth?',
          choices: [
            'Fluoride makes teeth harder than diamond',
            'Acid starts at the OH groups',
            'Fluoride kills all bacteria',
          ],
          right: 'Acid starts at the OH groups',
          because: 'With fluoride in their place, there is less for the acid to react with.',
        },
      },
    ],
    beyond:
      'Only the outermost layers of a tooth take up much fluoride. Most of its effect is that it helps lost mineral to grow back. In the picture, the channels hold their atoms in two places at half occupancy, because each OH can point up or down.',
  },
  {
    id: 'powder',
    title: 'Reading a powder pattern',
    about: 'From planes to peaks, with salt and potassium chloride.',
    minutes: 7,
    steps: [
      {
        title: 'How do we know all this?',
        show: 'open salt; repeat 2 2 2',
        text: 'Nobody has seen these atoms with ordinary light. Its waves are thousands of times longer than an atom. [[x-rays|X-rays]] are short enough.',
      },
      {
        title: 'Planes as mirrors',
        show: 'open salt; repeat 2 2 2; plane 2 0 0 family',
        text: 'Think of the crystal as stacks of parallel [[plane|planes]]. Each plane reflects a little of the beam. Waves from neighbouring planes add up only if one travels a whole number of [[wavelength|wavelengths]] further. That happens at certain angles: [[bragg|Bragg’s law]].',
      },
      {
        title: 'The pattern of salt',
        show: 'open salt; repeat 2 2 2; peaks',
        text: 'A powder has small crystals lying every way, so each set of planes gives a peak. Click on a peak in the panel, and its planes show up in the crystal.',
      },
      {
        title: 'The strongest peak',
        show: 'open salt; repeat 2 2 2; plane 2 0 0 family; peaks',
        text: 'It belongs to (2 0 0). Every one of these planes has sodium and chlorine on it. All atoms scatter together.',
      },
      {
        title: 'A weak one',
        show: 'open salt; repeat 2 2 2; plane 1 1 1 family; peaks',
        text: 'On the planes (1 1 1) there is only one kind of atom, and just halfway between them the other. Its waves are half a wavelength behind, and take away from the first. Chlorine has more electrons, so something is left.',
        question: {
          text: 'What would happen to this peak if both kinds had the same number of electrons?',
          choices: ['It would vanish', 'It would double', 'It would move'],
          right: 'It would vanish',
          because:
            'The two sets of waves would be equally strong and opposite. Now look at potassium chloride.',
        },
      },
      {
        title: 'Potassium chloride',
        show: 'open salt; open sylvite; pattern compare salt',
        text: 'It has the same arrangement as salt. But K⁺ and Cl⁻ have 18 electrons each, and to X-rays they are twins. The peaks (1 1 1) and (3 1 1) are gone. This puzzle led Lawrence Bragg to the structure of salt in 1913.',
      },
      {
        title: 'A fingerprint',
        show: 'open copper; open iron; pattern compare copper',
        text: 'Every material has its own pattern: here iron and copper. Laboratories use it to find out what is in a rock, a pill or a flake of paint.',
      },
    ],
    beyond:
      'Halite works these patterns out for a perfect powder with atoms that shake a little, all equally. A measured one also has a background, and peaks that are too strong when flat crystals lie on their side.',
  },
  {
    id: 'mistakes',
    title: 'Useful mistakes',
    about: 'One wrong atom in a million: computer chips, rubies, yellow salt and steel.',
    minutes: 6,
    steps: [
      {
        title: 'Perfect silicon',
        show: 'open silicon; repeat 2 2 2',
        text: 'Every silicon atom has four neighbours, and shares one [[electron]] pair with each. All electrons are busy holding the crystal together. Hardly any are free to move, and so pure silicon is a poor conductor.',
      },
      {
        title: 'One different atom',
        show: 'open silicon; repeat 2 2 2; defect swap 3@1:0:1 P',
        text: 'Now one atom is phosphorus. It fits in the place of silicon, but has five outer electrons and not four. Four of them make bonds. The fifth has nothing to do, and wanders off through the crystal.',
        question: {
          text: 'Boron has three outer electrons. What happens when it takes the place of silicon?',
          choices: ['One bond is short of an electron', 'Nothing', 'The crystal falls apart'],
          right: 'One bond is short of an electron',
          because:
            'The gap is called a hole. A neighbouring electron can jump into it, which leaves a new hole there, and so the hole moves. It acts like a positive charge.',
        },
      },
      {
        title: 'How little is enough',
        show: 'open silicon; repeat 4 4 4; defect swap 3@2:0:2 P',
        text: 'This block has about 500 atoms, and one of them is phosphorus. In a chip it can be one in a million. That is enough to make silicon conduct more than a million times better. Adding so little on purpose is called [[doping]], and where doped parts meet, you can build switches.',
      },
      {
        title: 'Ruby',
        show: 'open corundum; polyhedra Al; defect swap 9@0:0:0 Cr',
        text: 'Pure aluminium oxide is clear. Here one aluminium is replaced by chromium, with the same charge and nearly the same size. The oxygens around it change which light its electrons take up: mostly green and violet. What is left looks red. This is a ruby. With iron and titanium instead, it would be a blue sapphire.',
      },
      {
        title: 'Yellow salt',
        show: 'open salt; repeat 2 2 2; defect remove 5@1:0:1',
        text: 'A chloride ion is missing here. If an electron is caught in the gap, it keeps the charge balanced, and it takes up blue light. Salt heated in sodium vapour becomes yellow in this way. Such a gap is called a colour centre.',
      },
      {
        title: 'Steel',
        show: 'open iron; repeat 2 2 2; defect add C 1/2 0 3/2',
        text: 'Carbon atoms are small enough to sit between iron atoms, though they have to push them apart. The picture leaves the iron where it was. In a bent metal, layers slide over each other, and every such carbon atom is in the way. So steel is much harder than iron.',
      },
      {
        title: 'No crystal is perfect',
        show: 'open copper; repeat 3 3 3; defect remove 0@1:0:2',
        text: 'Even the purest metal has gaps. They come from heat: atoms shake, and now and then one leaves its place. Close to its melting point, a few in ten thousand atoms of copper are missing. These gaps let atoms wander through a solid.',
        question: {
          text: 'When does a crystal have the most gaps?',
          choices: ['When it is cold', 'When it is hot', 'Always the same number'],
          right: 'When it is hot',
          because: 'A gap costs energy. The hotter it is, the more atoms have enough of it.',
        },
      },
    ],
    beyond:
      'Halite puts one wrong atom in a crystal that is otherwise perfect. In a real one, the atoms around it shift by a few hundredths of an ångström or more. Mistakes can also be larger: half a layer that ends inside of the crystal is a dislocation, and it is what moves when metal bends.',
  },
  {
    id: 'glass',
    title: 'What a crystal is not',
    about: 'Quartz and glass are the same atoms. One has a pattern and the other doesn’t.',
    minutes: 5,
    steps: [
      {
        title: 'Two clear solids',
        show: 'open quartz; repeat 3 3 3; polyhedra Si; cell off; beside glass',
        text: 'On the left is quartz, on the right silica glass. Both are hard and clear, and both are silicon and oxygen, one to two. You couldn’t tell a polished piece of one from the other by looking. Turn them both by dragging.',
      },
      {
        title: 'The same pieces',
        show: 'open quartz; repeat 2 2 2; polyhedra Si; cell off',
        text: 'This is quartz. Every silicon sits among four oxygens, which make a [[polyhedron|tetrahedron]], and every oxygen joins two of them. The pieces are linked at their corners, always at the same angle.',
      },
      {
        title: 'Joined at random',
        show: 'open glass',
        text: 'And this is glass, with the very same tetrahedra, again linked at each corner. Only the angles between them differ from one to the next, by ten or twenty degrees. That is all it takes. A few steps on, nothing is where you would expect it.',
        question: {
          text: 'What do glass and quartz have in common?',
          choices: ['The neighbours of each atom', 'The unit cell', 'The planes'],
          right: 'The neighbours of each atom',
          because:
            'Four oxygens around each silicon, two silicons at each oxygen. A glass has no unit cell and no planes.',
        },
      },
      {
        title: 'Look along it',
        show: 'open quartz; repeat 3 3 3; polyhedra Si; cell off; look c',
        text: 'Look along the right direction through quartz, and the atoms line up behind each other, with six-sided channels between them. However you turn a glass, this never happens. Such order over a long distance is what makes a [[crystal]].',
      },
      {
        title: 'What X-rays say',
        show: 'open quartz; repeat 3 3 3; polyhedra Si; cell off; beside glass; pattern compare glass',
        text: 'Below is what a powder of each does to X-rays. Quartz gives sharp [[peak|peaks]], as its many planes all agree. Glass gives one broad hump, because only the distances to near neighbours are the same everywhere. This is how to tell the two apart for certain.',
        question: {
          text: 'You find a peak and a broad hump in one pattern. What could the sample be?',
          choices: ['A crystal in a glass', 'A perfect crystal', 'A mistake'],
          right: 'A crystal in a glass',
          because:
            'Many things are both, such as glass-ceramic cooker tops, bones and plastic bottles.',
        },
      },
      {
        title: 'Why it happens',
        show: 'open glass; style ball-and-stick; polyhedra off',
        text: 'Molten silica is thick like honey, because its atoms are tied into a net. When it cools, they have no time to find the places they would have in quartz, and stay where they are. Salt never has this problem: its ions are free to move, and always make a crystal in the end.',
      },
    ],
    beyond:
      'Nobody can measure where each atom of a glass is. The piece here is a computer model of 192 atoms that has the density, bond lengths and angles of silica. Whether a glass is a solid that has run out of time or a state of its own is still debated. That old window panes are thicker at the bottom isn’t due to glass that flows: they were made uneven.',
  },
];

/** A tour by its id, or by the start of its title. */
export function findTour(word: string): Tour | null {
  const wanted = word.trim().toLowerCase();
  return (
    TOURS.find(({ id }) => id === wanted) ??
    TOURS.find(({ title }) => title.toLowerCase().startsWith(wanted)) ??
    null
  );
}

export const commandsOf = (step: Step): string[] => step.show.split(';').map((part) => part.trim());
