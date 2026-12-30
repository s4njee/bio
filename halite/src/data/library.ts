import { buildCrystal, type Crystal, type Indices, readCif } from '../crystal';
import type { ObjectView, Source } from '../model/types';
import { closest } from '../util/closest';

export type Shelf = 'everyday' | 'elements' | 'one-to-one' | 'one-to-two' | 'more';

export interface LibraryEntry {
  /** What it is called in commands and links. */
  readonly id: string;
  readonly name: string;
  /** As text with plain digits. */
  readonly formula: string;
  /** Which everyday thing the start screen shows it as. */
  readonly thing?: string;
  readonly shelf: Shelf;
  /** The structure type that textbooks name, if it has one. */
  readonly type?: string;
  /** Where people meet it, in a sentence or two without any chemistry. */
  readonly everyday: string;
  /** What is worth noticing about the structure. */
  readonly notice: string;
  /** Other words that find it. */
  readonly words: readonly string[];
  /** By element. None for metals and molecules. */
  readonly charges?: Readonly<Record<string, number>>;
  /** Where the usual rule for neighbours differs from what textbooks count. */
  readonly limits?: Readonly<Record<string, number>>;
  /** The planes that good crystals of it have as faces. Symmetry makes the others. */
  readonly faces?: readonly Indices[];
  readonly view?: Partial<ObjectView>;
  /** Not a crystal: a box of atoms without order, that only repeats because a computer needs an end. */
  readonly glass?: boolean;
  /** The number of neighbours that books give, by site label, and the density in g/cm³. */
  readonly known: {
    readonly neighbours: Readonly<Record<string, number>>;
    readonly density: number;
    readonly z: number;
  };
}

export class LibraryError extends Error {
  override readonly name = 'LibraryError';
}

export const LIBRARY: readonly LibraryEntry[] = [
  // ── Things you know ──────────────────────────────────────────────────────
  {
    id: 'salt',
    name: 'Salt',
    formula: 'NaCl',
    thing: 'Table salt',
    shelf: 'everyday',
    type: 'Rock salt',
    everyday:
      'What is in the salt shaker, and in the sea. Its mineral is called halite, which is where this app has its name from.',
    notice:
      'Sodium and chlorine take turns in all three directions. Each has six of the other around it.',
    words: ['sodium chloride', 'halite', 'rock salt', 'table salt', 'sea'],
    charges: { Na: 1, Cl: -1 },
    faces: [[1, 0, 0]],
    known: { neighbours: { Na: 6, Cl: 6 }, density: 2.17, z: 4 },
  },
  {
    id: 'diamond',
    name: 'Diamond',
    formula: 'C',
    thing: 'A diamond ring',
    shelf: 'everyday',
    type: 'Diamond',
    everyday: 'The hardest natural material: in jewellery, and on the edges of saws and drills.',
    notice:
      'Every carbon holds on to four others with strong bonds, in all directions. There is no weak spot.',
    words: ['carbon', 'gem', 'ring', 'jewel'],
    faces: [[1, 1, 1]],
    known: { neighbours: { C: 4 }, density: 3.51, z: 8 },
  },
  {
    id: 'graphite',
    name: 'Graphite',
    formula: 'C',
    thing: 'Pencil lead',
    shelf: 'everyday',
    type: 'Graphite',
    everyday:
      'The “lead” in a pencil. It is also used to grease locks, and in most rechargeable batteries.',
    notice:
      'The same atoms as diamond, but in flat sheets that hardly hold on to each other. Writing rubs the sheets off.',
    words: ['carbon', 'pencil', 'lead', 'graphene', 'battery', 'anode'],
    view: { repeat: [2, 2, 1] },
    known: { neighbours: { C1: 3, C2: 3 }, density: 2.26, z: 4 },
  },
  {
    id: 'ice',
    name: 'Ice',
    formula: 'H2O',
    thing: 'An ice cube',
    shelf: 'everyday',
    type: 'Ice Ih',
    everyday:
      'Ice cubes, snow and glaciers. Snowflakes have six arms because of the six-sided rings in here.',
    notice:
      'There is a lot of empty space between the molecules. Liquid water packs more closely, and so ice floats.',
    words: ['water', 'snow', 'frozen', 'snowflake'],
    faces: [
      [1, 0, 0],
      [0, 0, 1],
    ],
    known: { neighbours: { O1: 2, O2: 2 }, density: 0.92, z: 12 },
  },
  {
    id: 'quartz',
    name: 'Quartz',
    formula: 'SiO2',
    thing: 'Beach sand',
    shelf: 'everyday',
    type: 'α-Quartz',
    everyday:
      'Most sand is made of it, and so is rock crystal. A sliver of quartz keeps time in a watch.',
    notice:
      'Each silicon sits among four oxygens, and every oxygen joins two silicons. The chains wind like a spiral staircase.',
    words: ['sand', 'silica', 'silicon dioxide', 'rock crystal', 'watch', 'beach'],
    charges: { Si: 4, O: -2 },
    known: { neighbours: { Si: 4, O: 2 }, density: 2.65, z: 3 },
  },
  {
    id: 'glass',
    name: 'Silica glass',
    formula: 'SiO2',
    shelf: 'everyday',
    glass: true,
    everyday:
      'The clearest glass there is, for optical fibres and lamps that get hot. Window glass is mostly the same, with sodium and calcium in the gaps so that it melts more easily.',
    notice:
      'Each silicon sits among four oxygens, just as in quartz. But the pieces are joined at random, and nothing repeats. So this is a solid, and not a crystal.',
    words: ['glass', 'window', 'fused silica', 'amorphous', 'silicon dioxide', 'optical fibre'],
    charges: { Si: 4, O: -2 },
    view: { cell: false, polyhedra: ['Si'] },
    known: { neighbours: { Si1: 4, Si64: 4, O1: 2, O128: 2 }, density: 2.2, z: 64 },
  },
  {
    id: 'iron',
    name: 'Iron',
    formula: 'Fe',
    thing: 'An iron nail',
    shelf: 'everyday',
    type: 'Body-centred cubic',
    everyday:
      'Nails, bridges, cars and the middle of the Earth. Steel is iron with a little carbon in its gaps.',
    notice:
      'Each atom touches eight others, and not twelve as in copper. Six more are only a little further away.',
    words: ['steel', 'nail', 'metal', 'bcc', 'body-centred cubic', 'magnet'],
    known: { neighbours: { Fe: 8 }, density: 7.87, z: 2 },
  },
  {
    id: 'gold',
    name: 'Gold',
    formula: 'Au',
    thing: 'A gold ring',
    shelf: 'everyday',
    type: 'Cubic close packing',
    everyday:
      'Rings, coins, and the contacts inside of phones. One gram can be beaten into a sheet as large as a door.',
    notice:
      'The atoms are packed as closely as balls can be. Whole layers can slide, which is why gold is so easy to shape.',
    words: ['ring', 'coin', 'metal', 'jewellery', 'fcc', 'ccp'],
    known: { neighbours: { Au: 12 }, density: 19.3, z: 4 },
  },
  {
    id: 'silicon',
    name: 'Silicon',
    formula: 'Si',
    thing: 'A computer chip',
    shelf: 'everyday',
    type: 'Diamond',
    everyday:
      'Computer chips and solar cells are cut from single crystals of silicon as tall as a person.',
    notice:
      'The same arrangement as diamond, but with longer and weaker bonds that let go of electrons now and then.',
    words: ['chip', 'computer', 'semiconductor', 'solar cell', 'phone'],
    known: { neighbours: { Si: 4 }, density: 2.33, z: 8 },
  },
  {
    id: 'dry-ice',
    name: 'Dry ice',
    formula: 'CO2',
    thing: 'Stage fog',
    shelf: 'everyday',
    type: 'Dry ice',
    everyday:
      'Frozen carbon dioxide. It keeps parcels cold and makes fog on stage, and turns to gas without ever melting.',
    notice:
      'You can see separate molecules here: a carbon with an oxygen on each side. Little holds one to the next.',
    words: ['carbon dioxide', 'fog', 'stage', 'frozen'],
    known: { neighbours: { C: 2, O: 1 }, density: 1.6, z: 4 },
  },
  {
    id: 'sugar',
    name: 'Sugar',
    formula: 'C12H22O11',
    thing: 'A sugar cube',
    shelf: 'everyday',
    type: 'Molecular crystal',
    everyday:
      'Household sugar, from cane or beet. The sparkle of sugar comes from the flat faces of its crystals.',
    notice:
      'A crystal of whole molecules, each of 45 atoms. They hold on to each other by many weak hydrogen bonds.',
    words: ['sucrose', 'sweet', 'cane', 'candy', 'molecule'],
    known: { neighbours: {}, density: 1.59, z: 2 },
  },
  {
    id: 'chalk',
    name: 'Chalk',
    formula: 'CaCO3',
    thing: 'Chalk and shells',
    shelf: 'everyday',
    type: 'Calcite',
    everyday:
      'Chalk, limestone, marble and sea shells are all calcite. It also makes the scale in a kettle.',
    notice:
      'Flat groups of one carbon and three oxygens stay together as one piece, all of them lying level.',
    words: ['calcite', 'calcium carbonate', 'limestone', 'marble', 'shell', 'kettle', 'limescale'],
    charges: { Ca: 2, C: 4, O: -2 },
    faces: [[1, 0, 4]],
    known: { neighbours: { Ca: 6, C: 3 }, density: 2.71, z: 6 },
  },
  {
    id: 'pyrite',
    name: 'Fool’s gold',
    formula: 'FeS2',
    thing: 'Fool’s gold',
    shelf: 'everyday',
    type: 'Pyrite',
    everyday:
      'A shiny yellow mineral that has let down many gold diggers. It grows as perfect cubes, and gives sparks when struck.',
    notice:
      'The sulfurs come in pairs. Think of salt, with iron in place of sodium and a pair of sulfurs in place of chlorine.',
    words: ['pyrite', 'fools gold', 'iron sulfide', 'mineral', 'sulfur'],
    charges: { Fe: 2, S: -1 },
    faces: [[1, 0, 0]],
    known: { neighbours: { Fe: 6, S: 4 }, density: 5.01, z: 4 },
  },
  {
    id: 'enamel',
    name: 'Tooth enamel',
    formula: 'Ca5(PO4)3OH',
    thing: 'Your teeth',
    shelf: 'everyday',
    type: 'Apatite',
    everyday:
      'The hard white cover of teeth, and the mineral in bones. Fluoride from toothpaste makes it stronger.',
    notice:
      'Look along c: a row of small groups runs through a channel. Fluoride takes their place there, and fits better.',
    words: ['hydroxyapatite', 'apatite', 'tooth', 'teeth', 'bone', 'calcium phosphate', 'fluoride'],
    charges: { Ca: 2, P: 5, O: -2, H: 1 },
    faces: [
      [1, 0, 0],
      [0, 0, 1],
    ],
    known: { neighbours: { P: 4 }, density: 3.16, z: 2 },
  },
  {
    id: 'battery',
    name: 'Battery cathode',
    formula: 'LiCoO2',
    thing: 'A phone battery',
    shelf: 'everyday',
    type: 'Layered oxide',
    everyday:
      'The plus side of many phone batteries. Charging pulls lithium out of it, and using the phone lets it back in.',
    notice:
      'Lithium lies in flat layers between sheets of cobalt and oxygen. It can move along them like cards in a deck.',
    words: ['lithium cobalt oxide', 'phone', 'lithium', 'cobalt', 'cathode', 'charge'],
    charges: { Li: 1, Co: 3, O: -2 },
    view: { polyhedra: ['Co'] },
    known: { neighbours: { Li: 6, Co: 6 }, density: 5.05, z: 3 },
  },
  {
    id: 'sunscreen',
    name: 'Zinc oxide',
    formula: 'ZnO',
    thing: 'Sunscreen',
    shelf: 'everyday',
    type: 'Wurtzite',
    everyday:
      'The white in sunscreen and in baby cream. It lets visible light through and stops ultraviolet light.',
    notice:
      'Every zinc has four oxygens around it, and every oxygen four zincs: the same arrangement as in wurtzite.',
    words: ['zinc oxide', 'zincite', 'cream', 'white', 'ultraviolet'],
    charges: { Zn: 2, O: -2 },
    known: { neighbours: { Zn: 4, O: 4 }, density: 5.61, z: 2 },
  },
  {
    id: 'zeolite',
    name: 'Zeolite A',
    formula: 'SiO2',
    thing: 'Washing powder',
    shelf: 'everyday',
    type: 'Zeolite A (LTA)',
    everyday:
      'A zeolite: a mineral full of tiny holes. In washing powder it traps the calcium that makes water hard.',
    notice:
      'Only the frame is drawn. The cage in the middle is about 11 Å wide; in washing powder it holds sodium and water. Half of the silicon places have aluminium in them.',
    words: [
      'zeolite',
      'water softener',
      'detergent',
      'laundry',
      'cage',
      'sodalite',
      'sieve',
      'lta',
    ],
    charges: { Si: 4, O: -2 },
    view: { polyhedra: ['Si'] },
    known: { neighbours: { Si: 4 }, density: 1.41, z: 24 },
  },
  {
    id: 'rust',
    name: 'Rust red',
    formula: 'Fe2O3',
    thing: 'Rust and red paint',
    shelf: 'everyday',
    type: 'Corundum',
    everyday:
      'The red in rust, in red soil and in the paint of old barns. Mars is red because of it.',
    notice: 'Oxygens are packed in layers, and iron fills two of every three gaps between them.',
    words: ['hematite', 'haematite', 'iron oxide', 'rust', 'mars', 'red'],
    charges: { Fe: 3, O: -2 },
    known: { neighbours: { Fe: 6, O: 4 }, density: 5.26, z: 6 },
  },
  {
    id: 'magnetite',
    name: 'Magnetite',
    formula: 'Fe3O4',
    thing: 'A natural magnet',
    shelf: 'everyday',
    type: 'Inverse spinel',
    everyday:
      'The first magnets were stones of it, found lying around. Pigeons and some bacteria carry grains of it as a compass.',
    notice:
      'Iron sits in two kinds of places, with four oxygens around it and with six. Their magnetism points in opposite ways, but not equally strongly.',
    words: ['magnet', 'lodestone', 'iron oxide', 'compass'],
    charges: { Fe: 8 / 3, O: -2 },
    faces: [[1, 1, 1]],
    known: { neighbours: { Fe1: 4, Fe2: 6, O: 4 }, density: 5.2, z: 8 },
  },
  // ── Elements ─────────────────────────────────────────────────────────────
  {
    id: 'copper',
    name: 'Copper',
    formula: 'Cu',
    shelf: 'elements',
    type: 'Cubic close packing',
    everyday: 'Wires, water pipes and pans, because it carries electricity and heat so well.',
    notice:
      'Close-packed layers in the order ABC. Each atom touches twelve others, the most that is possible.',
    words: ['metal', 'wire', 'fcc', 'ccp', 'face-centred cubic', 'close packing'],
    known: { neighbours: { Cu: 12 }, density: 8.93, z: 4 },
  },
  {
    id: 'magnesium',
    name: 'Magnesium',
    formula: 'Mg',
    shelf: 'elements',
    type: 'Hexagonal close packing',
    everyday: 'A light metal in laptop cases and car wheels, and the bright white of fireworks.',
    notice:
      'Close-packed layers in the order AB. As closely packed as copper, but with fewer ways for layers to slide.',
    words: ['metal', 'hcp', 'hexagonal close packing', 'fireworks'],
    view: { repeat: [2, 2, 1] },
    known: { neighbours: { Mg: 12 }, density: 1.74, z: 2 },
  },
  {
    id: 'polonium',
    name: 'Polonium',
    formula: 'Po',
    shelf: 'elements',
    type: 'Simple cubic',
    everyday: 'A rare and radioactive metal, found by Marie Curie and named after Poland.',
    notice:
      'The only element with one atom at each corner of a cube and nothing else. Almost half of the space is empty.',
    words: ['metal', 'simple cubic', 'primitive', 'curie', 'radioactive'],
    known: { neighbours: { Po: 6 }, density: 9.27, z: 1 },
  },
  // ── One of each ──────────────────────────────────────────────────────────
  {
    id: 'sylvite',
    name: 'Potassium chloride',
    formula: 'KCl',
    shelf: 'one-to-one',
    type: 'Rock salt',
    everyday: 'In salt with less sodium, and by the ton as fertilizer.',
    notice:
      'The same arrangement as salt. Potassium and chloride have equally many electrons, so X-rays can’t tell them apart.',
    words: ['sylvite', 'fertilizer', 'potash', 'low-sodium salt'],
    charges: { K: 1, Cl: -1 },
    faces: [[1, 0, 0]],
    known: { neighbours: { K: 6, Cl: 6 }, density: 1.99, z: 4 },
  },
  {
    id: 'magnesia',
    name: 'Magnesium oxide',
    formula: 'MgO',
    shelf: 'one-to-one',
    type: 'Rock salt',
    everyday: 'The lining of ovens that melt steel. Climbers use a relative of it on their hands.',
    notice:
      'Arranged like salt, but the charges are twice as large. That holds it together until 2,850 °C.',
    words: ['periclase', 'magnesia', 'oven'],
    charges: { Mg: 2, O: -2 },
    faces: [[1, 0, 0]],
    known: { neighbours: { Mg: 6, O: 6 }, density: 3.58, z: 4 },
  },
  {
    id: 'caesium-chloride',
    name: 'Caesium chloride',
    formula: 'CsCl',
    shelf: 'one-to-one',
    type: 'Caesium chloride',
    everyday: 'Used in laboratories to sort DNA by its weight.',
    notice:
      'Caesium is large enough to touch eight chlorides. It isn’t body-centred: the atom in the middle is a different one.',
    words: ['cesium chloride', 'cscl'],
    charges: { Cs: 1, Cl: -1 },
    known: { neighbours: { Cs: 8, Cl: 8 }, density: 3.99, z: 1 },
  },
  {
    id: 'zinc-blende',
    name: 'Zinc blende',
    formula: 'ZnS',
    shelf: 'one-to-one',
    type: 'Zinc blende',
    everyday: 'The most important ore of zinc, which keeps steel from rusting.',
    notice:
      'Diamond with two kinds of atoms in turn. The sulfurs are close-packed, with zinc in half of the small gaps.',
    words: ['sphalerite', 'zinc sulfide', 'ore'],
    charges: { Zn: 2, S: -2 },
    known: { neighbours: { Zn: 4, S: 4 }, density: 4.09, z: 4 },
  },
  {
    id: 'wurtzite',
    name: 'Wurtzite',
    formula: 'ZnS',
    shelf: 'one-to-one',
    type: 'Wurtzite',
    everyday:
      'The rarer brother of zinc blende. It glows in the dark when a little copper is added.',
    notice:
      'The same atoms and the same neighbours as zinc blende. Only the order of the layers differs: AB and not ABC.',
    words: ['zinc sulfide', 'glow'],
    charges: { Zn: 2, S: -2 },
    view: { repeat: [2, 2, 1] },
    known: { neighbours: { Zn: 4, S: 4 }, density: 4.09, z: 2 },
  },
  {
    id: 'nickeline',
    name: 'Nickel arsenide',
    formula: 'NiAs',
    shelf: 'one-to-one',
    type: 'Nickel arsenide',
    everyday:
      'A copper-coloured ore. Miners who found no copper in it blamed a goblin, the “Nickel”.',
    notice:
      'Arsenic in AB layers with nickel in all the larger gaps. The nickels are stacked close, almost touching.',
    words: ['nickel arsenide', 'nias', 'ore'],
    charges: { Ni: 3, As: -3 },
    view: { repeat: [2, 2, 1] },
    known: { neighbours: { Ni: 6, As: 6 }, density: 7.8, z: 2 },
  },
  {
    id: 'gallium-arsenide',
    name: 'Gallium arsenide',
    formula: 'GaAs',
    shelf: 'one-to-one',
    type: 'Zinc blende',
    everyday:
      'In the laser of a CD player, in the radio chips of phones, and in the solar cells of satellites.',
    notice:
      'Arranged like silicon, with gallium and arsenic taking turns. It makes light where silicon only makes heat.',
    words: ['semiconductor', 'laser', 'led', 'satellite'],
    charges: { Ga: 3, As: -3 },
    known: { neighbours: { Ga: 4, As: 4 }, density: 5.32, z: 4 },
  },
  {
    id: 'boron-nitride',
    name: 'Boron nitride',
    formula: 'BN',
    shelf: 'one-to-one',
    type: 'Hexagonal boron nitride',
    everyday: 'A slippery white powder in lipstick and other make-up.',
    notice:
      'Sheets like those of graphite, but with boron right over nitrogen. It doesn’t conduct electricity.',
    words: ['white graphite', 'make-up', 'lipstick', 'lubricant'],
    view: { repeat: [2, 2, 1] },
    known: { neighbours: { B: 3, N: 3 }, density: 2.28, z: 2 },
  },
  // ── Two of one ───────────────────────────────────────────────────────────
  {
    id: 'fluorite',
    name: 'Fluorite',
    formula: 'CaF2',
    shelf: 'one-to-two',
    type: 'Fluorite',
    everyday:
      'A colourful mineral that gave fluorescence its name. Good camera lenses are made from clear crystals.',
    notice:
      'Each calcium sits in a cube of eight fluorines, and each fluorine among four calciums.',
    words: ['calcium fluoride', 'fluorspar', 'lens', 'camera'],
    charges: { Ca: 2, F: -1 },
    faces: [[1, 0, 0]],
    known: { neighbours: { Ca: 8, F: 4 }, density: 3.18, z: 4 },
  },
  {
    id: 'lithium-oxide',
    name: 'Lithium oxide',
    formula: 'Li2O',
    shelf: 'one-to-two',
    type: 'Antifluorite',
    everyday: 'Added to glass and glazes, so that dishes can go from the oven into cold water.',
    notice:
      'Fluorite with the two kinds of places swapped: oxygens are close-packed, and lithium fills all of the small gaps.',
    words: ['antifluorite', 'glaze', 'ceramic', 'lithia'],
    charges: { Li: 1, O: -2 },
    known: { neighbours: { Li: 4, O: 8 }, density: 2.01, z: 4 },
  },
  {
    id: 'rutile',
    name: 'Rutile',
    formula: 'TiO2',
    shelf: 'one-to-two',
    type: 'Rutile',
    everyday: 'The white in paint, paper, and toothpaste.',
    notice:
      'Titanium with six oxygens, oxygen with three titaniums. The octahedra make chains by sharing edges.',
    words: ['titanium dioxide', 'titania', 'paint', 'white', 'pigment', 'toothpaste'],
    charges: { Ti: 4, O: -2 },
    known: { neighbours: { Ti: 6, O: 3 }, density: 4.25, z: 2 },
  },
  {
    id: 'anatase',
    name: 'Anatase',
    formula: 'TiO2',
    shelf: 'one-to-two',
    type: 'Anatase',
    everyday: 'In window glass that cleans itself: sunlight on it breaks down dirt.',
    notice:
      'The same formula as rutile, with the octahedra joined in another way. Each shares four edges and not two.',
    words: ['titanium dioxide', 'titania', 'window', 'self-cleaning'],
    charges: { Ti: 4, O: -2 },
    known: { neighbours: { Ti: 6, O: 3 }, density: 3.89, z: 4 },
  },
  {
    id: 'cadmium-iodide',
    name: 'Cadmium iodide',
    formula: 'CdI2',
    shelf: 'one-to-two',
    type: 'Cadmium iodide',
    everyday:
      'Once used in photography. It is known best for its structure, which many minerals share.',
    notice:
      'Cadmium fills every second layer of gaps. The layers in between are empty, so the crystal splits there.',
    words: ['cdi2', 'layers', 'photography'],
    charges: { Cd: 2, I: -1 },
    view: { repeat: [2, 2, 1] },
    known: { neighbours: { Cd: 6, I: 3 }, density: 5.67, z: 1 },
  },
  // ── More ─────────────────────────────────────────────────────────────────
  {
    id: 'corundum',
    name: 'Corundum',
    formula: 'Al2O3',
    shelf: 'more',
    type: 'Corundum',
    everyday:
      'Ruby and sapphire are corundum with a trace of other metals. Without colour it makes sandpaper and watch glass.',
    notice: 'Oxygens in AB layers, with aluminium in two of every three larger gaps.',
    words: ['alumina', 'aluminium oxide', 'aluminum oxide', 'ruby', 'sapphire', 'sandpaper', 'gem'],
    charges: { Al: 3, O: -2 },
    faces: [
      [1, 1, 0],
      [0, 0, 1],
    ],
    known: { neighbours: { Al: 6, O: 4 }, density: 3.99, z: 6 },
  },
  {
    id: 'rhenium-trioxide',
    name: 'Rhenium trioxide',
    formula: 'ReO3',
    shelf: 'more',
    type: 'Rhenium trioxide',
    everyday: 'A red oxide that shines and conducts electricity like a metal.',
    notice:
      'Octahedra joined only at their corners, with an empty room in the middle. Put an atom there and it is a perovskite.',
    words: ['reo3'],
    charges: { Re: 6, O: -2 },
    view: { polyhedra: ['Re'] },
    known: { neighbours: { Re: 6, O: 2 }, density: 7.37, z: 1 },
  },
  {
    id: 'perovskite',
    name: 'Strontium titanate',
    formula: 'SrTiO3',
    shelf: 'more',
    type: 'Perovskite',
    everyday:
      'Sparkles more than diamond, but scratches easily. Relatives of it are in new solar cells and in gas lighters.',
    notice:
      'Titanium in octahedra that share corners, and a large strontium with twelve oxygens in the middle.',
    words: ['strontium titanate', 'abo3', 'solar cell', 'lighter'],
    charges: { Sr: 2, Ti: 4, O: -2 },
    view: { polyhedra: ['Ti'] },
    known: { neighbours: { Sr: 12, Ti: 6 }, density: 5.12, z: 1 },
  },
  {
    id: 'calcium-titanate',
    name: 'Calcium titanate',
    formula: 'CaTiO3',
    shelf: 'more',
    type: 'Tilted perovskite',
    everyday: 'The mineral that perovskites are named after, found in the Ural mountains in 1839.',
    notice:
      'Calcium is too small for its room, so the octahedra tilt towards it. Compare it with strontium titanate.',
    words: ['perovskite', 'tilt', 'calcium titanium oxide'],
    limits: { 'Ca-O': 2.8 },
    charges: { Ca: 2, Ti: 4, O: -2 },
    view: { polyhedra: ['Ti'] },
    known: { neighbours: { Ti: 6, Ca: 8 }, density: 4.04, z: 4 },
  },
  {
    id: 'spinel',
    name: 'Spinel',
    formula: 'MgAl2O4',
    shelf: 'more',
    type: 'Spinel',
    everyday:
      'A gem that was long taken for ruby. The “Black Prince’s Ruby” in the British crown is one.',
    notice:
      'Close-packed oxygens with metal in both kinds of gaps: magnesium in small ones, aluminium in large ones.',
    words: ['gem', 'magnesium aluminate', 'crown'],
    charges: { Mg: 2, Al: 3, O: -2 },
    faces: [[1, 1, 1]],
    known: { neighbours: { Mg: 4, Al: 6, O: 4 }, density: 3.58, z: 8 },
  },
  {
    id: 'cuprite',
    name: 'Cuprite',
    formula: 'Cu2O',
    shelf: 'more',
    type: 'Cuprite',
    everyday:
      'The red layer under the green on old copper roofs, and one of the first materials for solar cells.',
    notice:
      'Copper with only two neighbours, in a straight line. Two nets go through each other without touching.',
    words: ['copper oxide', 'roof', 'cuprous oxide'],
    charges: { Cu: 1, O: -2 },
    faces: [[1, 1, 1]],
    known: { neighbours: { Cu: 2, O: 4 }, density: 6.1, z: 2 },
  },
  {
    id: 'superconductor',
    name: 'Superconductor',
    formula: 'YBa2Cu3O7',
    shelf: 'more',
    type: 'Layered perovskite',
    everyday: 'Below −181 °C it carries electricity without any loss, and floats over a magnet.',
    notice:
      'A stack of three perovskite cells with some oxygens missing. The current runs in the flat sheets of copper and oxygen.',
    words: ['ybco', 'yttrium barium copper oxide', 'levitate', 'magnet'],
    charges: { Y: 3, Ba: 2, Cu: 7 / 3, O: -2 },
    view: { polyhedra: ['Cu'] },
    known: { neighbours: { Cu1: 4, Cu2: 5, Y: 8 }, density: 6.38, z: 1 },
  },
];

const FILES = import.meta.glob<string>('../../library/*.cif', { query: '?raw', import: 'default' });

/** A structure of the library by its name, its formula or another word for it. */
export function findEntry(word: string): LibraryEntry | null {
  const wanted = plain(word);
  return (
    LIBRARY.find(({ id }) => plain(id) === wanted) ??
    LIBRARY.find(({ name }) => plain(name) === wanted) ??
    LIBRARY.find(({ formula }) => formula.toLowerCase() === word.trim().toLowerCase()) ??
    LIBRARY.find(({ words }) => words.some((one) => plain(one) === wanted)) ??
    null
  );
}

const plain = (text: string) => text.toLowerCase().replace(/[^a-z0-9]/g, '');

export function suggestEntry(word: string): LibraryEntry | null {
  const names = LIBRARY.flatMap((entry) => [entry.id, entry.name.toLowerCase(), ...entry.words]);
  const guess = closest(word.toLowerCase(), names);
  return guess ? findEntry(guess) : (searchLibrary(word)[0] ?? null);
}

/** Entries that have to do with some words, the best first. */
export function searchLibrary(text: string): LibraryEntry[] {
  const wanted = text.toLowerCase().trim().split(/\s+/).filter(Boolean);
  if (wanted.length === 0) return [...LIBRARY];
  const score = (entry: LibraryEntry): number => {
    let sum = 0;
    for (const word of wanted) {
      const names = [entry.id, entry.name, entry.thing ?? '', ...entry.words]
        .join(' ')
        .toLowerCase();
      if (names.split(/[^a-z0-9]+/).some((one) => one === word)) sum += 6;
      else if (entry.formula.toLowerCase().includes(word)) sum += 5;
      else if (names.includes(word)) sum += 4;
      else if (entry.type?.toLowerCase().includes(word)) sum += 3;
      else if (`${entry.everyday} ${entry.notice}`.toLowerCase().includes(word)) sum += 1;
      else return 0;
    }
    return sum;
  };
  return LIBRARY.map((entry) => ({ entry, points: score(entry) }))
    .filter(({ points }) => points > 0)
    .sort((p, q) => q.points - p.points)
    .map(({ entry }) => entry);
}

const loaded = new Map<string, Promise<Crystal>>();

export function loadEntry(entry: LibraryEntry): Promise<Crystal> {
  let crystal = loaded.get(entry.id);
  if (!crystal) {
    const read = FILES[`../../library/${entry.id}.cif`];
    if (!read) return Promise.reject(new LibraryError(`The file of ${entry.name} is missing.`));
    crystal = read().then((text) =>
      buildCrystal(readCif(text, entry.name), {
        name: entry.name,
        formula: entry.formula,
        charges: entry.charges ?? NONE,
      }),
    );
    loaded.set(entry.id, crystal);
    crystal.catch(() => loaded.delete(entry.id));
  }
  return crystal;
}

/** Metals and molecules have no ions; without this their charges would be guessed. */
const NONE = {};

export const codAddress = (number: string): string =>
  `https://www.crystallography.net/cod/${number}.cif`;

const fetched = new Map<string, Crystal>();

/** An entry of the Crystallography Open Database, straight from its site. */
export async function openCod(number: string): Promise<Crystal> {
  const known = fetched.get(number);
  if (known) return known;
  let answer: Response;
  try {
    answer = await fetch(codAddress(number), { signal: AbortSignal.timeout(20_000) });
  } catch (error) {
    if (!navigator.onLine)
      throw new LibraryError('You are offline. The structures in the library still work.');
    if (error instanceof DOMException && error.name === 'TimeoutError') {
      throw new LibraryError('The Crystallography Open Database didn’t answer. Try again later.');
    }
    // The database doesn't let other sites read its answers, which looks just like no connection.
    throw new LibraryError(
      `The browser wasn’t allowed to read entry ${number}. Save ${codAddress(number)} on your computer, and drop the file on this window.`,
    );
  }
  if (answer.status === 404)
    throw new LibraryError(`The Crystallography Open Database has no entry ${number}.`);
  if (!answer.ok)
    throw new LibraryError(
      `The Crystallography Open Database answered with an error (${answer.status}).`,
    );
  const crystal = buildCrystal(readCif(await answer.text(), `COD ${number}`));
  fetched.set(number, crystal);
  return crystal;
}

/** Whether a structure has no order that goes on, so that planes and symmetry mean nothing for it. */
export const isGlass = ({ source }: { readonly source: Source }): boolean =>
  source.kind === 'library' && Boolean(findEntry(source.id)?.glass);
