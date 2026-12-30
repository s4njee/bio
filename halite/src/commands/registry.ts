import { readPattern, wavelengthOf } from '../model/pattern';
import {
  ABSENCES,
  add,
  Cell,
  type Chance,
  CHANCES,
  dot,
  elementOf,
  ELEMENTS,
  family,
  formatIndices,
  holesOf,
  type Indices,
  kindsIn,
  mainPacking,
  normalOf,
  normalize,
  packingEfficiency,
  pairOf,
  planeThrough,
  powderPattern,
  readStructure,
  recognizeStack,
  scale,
  shakingOf,
  simplest,
  spacing,
  stackCrystal,
  type Filling,
  STRUCTURE_FILE,
  StackError,
  stackMistake,
  summarize,
  SYMMETRY_KINDS,
  symmetryElements,
  type Vec3,
  WAVELENGTHS,
} from '../crystal';
import { findEntry, isGlass, LIBRARY, loadEntry, openCod, suggestEntry } from '../data/library';
import { FILLINGS, fillingFrom } from '../model/stacks';
import { neighbourhoodOf, type Place, placeFromKey, placesOf, radiusOf } from '../model/atoms';
import { describeFormula, elementName } from '../model/describe';
import { latticeCrystal } from '../model/lattice';
import { calmestShape, grainFaces, sidesFrom } from '../model/grain';
import { measure } from '../model/scene';
import { select } from '../model/selection';
import {
  activeObject,
  COLOR_SCHEMES,
  type CrystalObject,
  DEFAULT_VIEW,
  type Defects,
  type Drawing,
  type GrainSide,
  LABELS,
  type Model,
  NO_DEFECTS,
  type ObjectView,
  RADII,
  type ReciprocalView,
  type SavedScene,
  type Source,
  STYLES,
} from '../model/types';
import { NAMED } from '../ui/theme/element-colors';
import { count } from '../util/text';
import { readWords } from './parser';
import {
  type CameraMove,
  type CommandContext,
  CommandError,
  type CommandSpec,
  type Outcome,
} from './types';
import { parseChoice, parseNumber, parseSwitch } from './values';

const SWITCH = ['on', 'off'] as const;
const SETTINGS = [
  'perspective',
  'fade',
  'outlines',
  'shadows',
  'lamp',
  'daylight',
  'lens',
  'stereo',
] as const;

/** The structure that commands are about. */
/** The box of our model of glass repeats, but glass doesn't. */
function notInGlass(object: CrystalObject): void {
  if (isGlass(object))
    throw new CommandError('A glass has no planes that repeat, so there is nothing to show.');
}

function current(model: Model): CrystalObject {
  const object = activeObject(model);
  if (!object) throw new CommandError('Nothing is open yet. Try: open salt');
  return object;
}

function withView(model: Model, change: Partial<ObjectView>, name = model.active): Model {
  return {
    ...model,
    objects: model.objects.map((object) =>
      object.name === name
        ? // Whatever is done to the atoms brings them back.
          { ...object, view: { ...object.view, reciprocal: null, ...change } }
        : object,
    ),
  };
}

const change =
  (
    make: (view: ObjectView, args: readonly string[], object: CrystalObject) => Partial<ObjectView>,
  ) =>
  ({ model }: CommandContext, args: readonly string[]): Outcome => {
    const object = current(model);
    return { model: withView(model, make(object.view, args, object)) };
  };

/** On, off, or the other of the two when nothing is said. */
const toggled = (word: string | undefined, now: boolean) => (word ? parseSwitch(word) : !now);

function parseElement(word: string | undefined, object: CrystalObject): string {
  if (!word) throw new CommandError('Say which element, such as O or oxygen.');
  const found =
    [...ELEMENTS.values()].find(
      ({ symbol, name }) => symbol === word || name.toLowerCase() === word.toLowerCase(),
    ) ?? [...ELEMENTS.values()].find(({ symbol }) => symbol.toLowerCase() === word.toLowerCase());
  const here = [
    ...new Set(
      object.crystal.sites.flatMap(({ occupants }) => occupants.map(({ element }) => element)),
    ),
  ];
  if (found && here.includes(found.symbol)) return found.symbol;
  throw new CommandError(
    found
      ? `There is no ${found.name.toLowerCase()} in this structure. It has ${here.join(', ')}.`
      : `There is no element “${word}”. This structure has ${here.join(', ')}.`,
  );
}

const without = (all: Readonly<Record<string, string>>, key: string) =>
  Object.fromEntries(Object.entries(all).filter(([one]) => one !== key));

/** An element by its symbol or name, whether or not it is in the structure. */
function anyElement(word: string): string {
  const wanted = word.toLowerCase();
  const all = [...ELEMENTS.values()];
  const found =
    all.find(({ symbol }) => symbol.toLowerCase() === wanted) ??
    all.find(({ name }) => name.toLowerCase() === wanted);
  if (!found) throw new CommandError(`There is no element “${word}”.`);
  return found.symbol;
}

/** `0.5` or `1/2` */
function parseFraction(word: string): number {
  const [n, d = '1'] = word.split('/');
  const value = parseNumber(n!, 'A place') / parseNumber(d, 'A place');
  if (!Number.isFinite(value) || Math.abs(value) > 40)
    throw new CommandError(`“${word}” isn’t a place in the crystal.`);
  return value;
}

/** Reads `1 0 0 at 1 1 1 1 at 1.3`, where the distances can be left out. */
function parseSides(args: readonly string[]): GrainSide[] {
  const sides: GrainSide[] = [];
  let left = args;
  while (left.length > 0) {
    const { hkl, rest } = parseIndices(left);
    if (/^at$/i.test(rest[0] ?? '')) {
      const far = parseNumber(rest[1] ?? '', 'The distance');
      if (far < 0.1 || far > 10) throw new CommandError('Distances can be from 0.1 to 10.');
      sides.push({ hkl, far });
      left = rest.slice(2);
    } else {
      sides.push({ hkl, far: sidesFrom([hkl, hkl])[Math.min(1, sides.length)]!.far });
      left = rest;
    }
  }
  return sides;
}

/** The spheres, what is in their holes, and how far apart the spheres are: as in the compounds that this makes. */
const IN_STACKS: Readonly<Record<Filling, readonly [string, string, number]>> = {
  none: ['Cu', 'Na', 2.556],
  octahedral: ['Cl', 'Na', 3.988],
  'octahedral-half': ['I', 'Cd', 4.244],
  tetrahedral: ['O', 'Li', 3.26],
  'tetrahedral-half': ['S', 'Zn', 3.825],
};

/** Three whole numbers, as `1 1 0`, `110`, `(1 1 0)` or `1-10`. Returns the words left over too. */
export function parseIndices(
  args: readonly string[],
  what = 'A plane',
): { hkl: Indices; rest: readonly string[] } {
  const first = args[0]?.trim() ?? '';
  const inside = first.split(/[\s,]+/).filter(Boolean);
  let numbers: number[] = [];
  let used = 1;
  if (inside.length >= 3) numbers = inside.map(Number);
  else if (/^(-?\d){3,4}$/.test(first))
    numbers = [...first.matchAll(/-?\d/g)].map(([n]) => Number(n));
  else if (args.length >= 3) {
    numbers = args.slice(0, 3).map(Number);
    used = 3;
    // Hexagonal crystals have a fourth number, which follows from the others.
    if (
      args.length >= 4 &&
      /^-?\d+$/.test(args[3]!) &&
      numbers[0]! + numbers[1]! + numbers[2]! === 0
    ) {
      numbers.push(Number(args[3]));
      used = 4;
    }
  }
  if (numbers.length === 4) {
    if (numbers[0]! + numbers[1]! + numbers[2]! !== 0) {
      throw new CommandError('In four numbers h k i l, the third is −(h + k).');
    }
    numbers = [numbers[0]!, numbers[1]!, numbers[3]!];
  }
  if (numbers.length !== 3 || !numbers.every(Number.isInteger)) {
    throw new CommandError(`${what} has three whole numbers, such as 1 1 1.`);
  }
  if (numbers.every((n) => n === 0)) throw new CommandError(`${what} can’t be 0 0 0.`);
  if (numbers.some((n) => Math.abs(n) > 20)) throw new CommandError('Numbers up to 20 are enough.');
  return { hkl: numbers.map((n) => n || 0) as unknown as Indices, rest: args.slice(used) };
}

export function parseColor(word: string | undefined): number {
  if (!word) throw new CommandError('Say which colour, such as teal or #57c99a.');
  const name = word.toLowerCase();
  if (Object.hasOwn(NAMED, name)) return NAMED[name]!;
  if (/^#?[0-9a-f]{6}$/i.test(word)) return parseInt(word.replace('#', ''), 16);
  throw new CommandError(
    `There is no colour “${word}”. Use ${Object.keys(NAMED).slice(0, 8).join(', ')} or a code such as #57c99a.`,
  );
}

/** The atoms that a selection means right now. */
export function atomsOf(model: Model, text: string): Place[] {
  const object = current(model);
  const places = placesOf(object);
  const keys = select(text, object, places, model.names);
  return places.filter(({ key }) => keys.has(key));
}

function singleAtoms(model: Model, words: readonly string[]): string[] {
  const { crystal } = current(model);
  return words.map((word) => {
    if (placeFromKey(crystal, word)) return word;
    const [only, ...others] = atomsOf(model, word);
    if (!only) throw new CommandError(`Halite finds no atom for “${word}”.`);
    if (others.length > 0) {
      throw new CommandError(
        `“${word}” is ${others.length + 1} atoms. Click on the ones you mean, or write one as ${only.key}.`,
      );
    }
    return only.key;
  });
}

const uniqueName = (model: Model, wanted: string): string => {
  const taken = new Set(model.objects.map(({ name }) => name));
  if (!taken.has(wanted)) return wanted;
  for (let i = 2; ; i++) if (!taken.has(`${wanted}-${i}`)) return `${wanted}-${i}`;
};

function opened(
  model: Model,
  name: string,
  source: Source,
  crystal: CrystalObject['crystal'],
  view: Partial<ObjectView> = {},
): Model {
  const object: CrystalObject = {
    name: uniqueName(model, name),
    source,
    crystal,
    view: { ...DEFAULT_VIEW, ...view },
  };
  // The same structure again is the same object, as it was at first.
  const same = model.objects.findIndex(
    (one) => JSON.stringify(one.source) === JSON.stringify(source),
  );
  const objects =
    same < 0
      ? [...model.objects, object]
      : model.objects.map((one, i) => (i === same ? { ...object, name: one.name } : one));
  const active = same < 0 ? object.name : model.objects[same]!.name;
  return { ...model, objects, active, beside: null };
}

function findObject(model: Model, word: string): CrystalObject {
  const found = model.objects.find(({ name }) => name.toLowerCase() === word.toLowerCase());
  if (found) return found;
  throw new CommandError(
    model.objects.length === 0
      ? 'Nothing is open yet. Try: open salt'
      : `“${word}” isn’t open. Open are ${model.objects.map(({ name }) => name).join(', ')}.`,
  );
}

/** Which way is up when looking along something: c, or b when c is in the way. */
function lookAt(towards: Vec3, cell: Cell): CameraMove {
  const [a, b, c] = cell.vectors;
  const along = (v: Vec3) =>
    Math.abs(dot(v, towards)) / (Math.hypot(...v) * Math.hypot(...towards));
  const up = along(c) < 0.95 ? c : along(b) < 0.95 ? b : a;
  return { kind: 'along', towards, up };
}

const TRIM = /\s+/g;

export const COMMANDS: Readonly<Record<string, CommandSpec>> = {
  // ── Structures ───────────────────────────────────────────────────────────
  open: {
    group: 'Structures',
    summary:
      'Open a structure from the library, or one of the Crystallography Open Database by its number',
    params: [{ name: 'structure', kind: 'structure' }],
    example: 'open salt',
    rest: true,
    async run({ model, file, progress }, [name]) {
      if (!name) throw new CommandError('Say what to open, such as: open salt');
      const entry = findEntry(name);
      if (entry) {
        const crystal = await loadEntry(entry);
        const view: Partial<ObjectView> = { ...entry.view, limits: entry.limits ?? {} };
        return {
          model: opened(model, entry.id, { kind: 'library', id: entry.id }, crystal, view),
          say: `${entry.name}: ${describeFormula(crystal)}`,
          camera: { kind: 'fit', start: true },
        };
      }
      const text = file(name);
      if (text !== undefined) {
        const plain = name.replace(/\.\w+$/, '');
        const crystal = readStructure(text, name);
        return {
          model: opened(model, plain.replace(TRIM, '-'), { kind: 'file', name }, crystal),
          say: `${crystal.name}: ${describeFormula(crystal)}, ${count(crystal.atoms.length, 'atom')} in the cell`,
          camera: { kind: 'fit', start: true },
        };
      }
      const number = /^(?:cod[\s:]*)?(\d{7})$/i.exec(name.trim())?.[1];
      if (number) {
        progress(`Asking the Crystallography Open Database for ${number}…`);
        const crystal = await openCod(number);
        return {
          model: opened(model, number, { kind: 'cod', number }, crystal),
          say: `${crystal.name}: ${describeFormula(crystal)}`,
          camera: { kind: 'fit', start: true },
        };
      }
      if (STRUCTURE_FILE.test(name)) {
        throw new CommandError(
          `${name} isn’t here. Files stay on the computer they are from: drop it on the window to open it.`,
        );
      }
      const guess = suggestEntry(name);
      throw new CommandError(
        `Halite has no structure “${name}”.${guess ? ` Did you mean “${guess.id}”?` : ''}`,
      );
    },
  },
  close: {
    group: 'Structures',
    summary: 'Close a structure, or all of them',
    params: [{ name: 'name', kind: 'object', optional: true }],
    example: 'close salt',
    run({ model }, [name]) {
      if (name?.toLowerCase() === 'all')
        return { model: { ...model, objects: [], active: null, beside: null } };
      const gone = name ? findObject(model, name) : current(model);
      const objects = model.objects.filter((object) => object !== gone);
      const active = model.active === gone.name ? (objects.at(-1)?.name ?? null) : model.active;
      return {
        model: {
          ...model,
          objects,
          active,
          beside: model.beside === gone.name || model.beside === active ? null : model.beside,
        },
        ...(active && active !== model.active ? { camera: { kind: 'fit' } } : {}),
      };
    },
  },
  show: {
    group: 'Structures',
    summary: 'Show another structure that is open, or show hidden atoms again',
    params: [{ name: 'what', kind: 'object' }],
    example: 'show salt',
    run({ model }, [what]) {
      if (!what)
        throw new CommandError('Say what to show: an open structure, or atoms that are hidden.');
      const object = model.objects.find(({ name }) => name.toLowerCase() === what.toLowerCase());
      if (object) {
        return {
          model: {
            ...model,
            active: object.name,
            beside: model.beside === object.name ? null : model.beside,
          },
          camera: { kind: 'fit' },
        };
      }
      const now = current(model);
      if (what.toLowerCase() === 'all') return { model: withView(model, { hidden: [] }) };
      const name = partName(what, now);
      return { model: withView(model, { hidden: now.view.hidden.filter((one) => one !== name) }) };
    },
  },
  hide: {
    group: 'Structures',
    summary: 'Hide an element or a site',
    params: [{ name: 'what', kind: 'element' }],
    example: 'hide Na',
    run({ model }, [what]) {
      const now = current(model);
      if (!what) throw new CommandError('Say what to hide, such as Na.');
      const name = partName(what, now);
      return { model: withView(model, { hidden: [...new Set([...now.view.hidden, name])] }) };
    },
  },
  beside: {
    group: 'Structures',
    summary: 'Show two structures side by side, turning together',
    params: [{ name: 'other', kind: 'object' }],
    example: 'beside graphite',
    async run(context, [other]) {
      const { model } = context;
      const now = current(model);
      if (!other || other.toLowerCase() === 'off')
        return { model: { ...model, beside: null }, camera: { kind: 'fit' } };
      let next = model;
      if (!model.objects.some(({ name }) => name.toLowerCase() === other.toLowerCase())) {
        const outcome = await COMMANDS['open']!.run(context, [other]);
        next = { ...outcome.model!, active: now.name };
      }
      const found = findObject(
        next,
        next.objects.at(-1)!.name === now.name
          ? other
          : (next.objects.find(({ name }) => name.toLowerCase() === other.toLowerCase())?.name ??
              next.objects.at(-1)!.name),
      );
      if (found.name === now.name)
        throw new CommandError('A structure can’t be beside itself. Name another one.');
      return { model: { ...next, active: now.name, beside: found.name }, camera: { kind: 'fit' } };
    },
  },

  // ── From one cell to a crystal ───────────────────────────────────────────
  repeat: {
    group: 'The crystal',
    summary: 'Repeat the cell along a, b and c',
    params: [{ name: 'a' }, { name: 'b', optional: true }, { name: 'c', optional: true }],
    example: 'repeat 3 3 3',
    run({ model }, args) {
      const object = current(model);
      const numbers = args
        .flatMap((arg) => arg.split(/[×x\s]+/))
        .map((arg) => parseNumber(arg, 'The number of cells'));
      if (numbers.length !== 1 && numbers.length !== 3)
        throw new CommandError('Say how many cells along a, b and c, such as: repeat 3 3 3');
      const [a, b = a, c = a] = numbers;
      const repeat = [a!, b!, c!] as const;
      if (repeat.some((n) => !Number.isInteger(n) || n < 1 || n > 40))
        throw new CommandError('From 1 to 40 cells fit along each edge.');
      const total = object.crystal.atoms.length * a! * b! * c!;
      if (total > 60_000)
        throw new CommandError(
          `That would be ${total.toLocaleString('en-US')} atoms. Halite draws up to 60,000.`,
        );
      const { cut } = object.view;
      return {
        model: withView(model, {
          repeat,
          unique: false,
          grain: null,
          cut: cut?.kind === 'sphere' ? null : cut,
        }),
        camera: { kind: 'fit' },
      };
    },
  },
  boundary: {
    group: 'The crystal',
    summary: 'Show atoms on the sides of the block at every equivalent place, as in textbooks',
    params: [{ name: 'on', kind: SWITCH, optional: true }],
    example: 'boundary off',
    run: change((view, [on]) => ({ boundary: toggled(on, view.boundary) })),
  },
  complete: {
    group: 'The crystal',
    summary: 'Finish molecules and polyhedra that stick out of the block',
    params: [{ name: 'on', kind: SWITCH, optional: true }],
    example: 'complete off',
    run: change((view, [on]) => ({ complete: toggled(on, view.complete) })),
  },
  trim: {
    group: 'The crystal',
    summary: 'Cut atoms off at the sides of the cell, so that only what belongs to it is left',
    params: [{ name: 'on', kind: SWITCH, optional: true }],
    example: 'trim on',
    run: change((view, [on]) => ({ trim: toggled(on, view.trim) })),
  },
  cell: {
    group: 'The crystal',
    summary: 'Draw the unit cell',
    params: [{ name: 'on', kind: SWITCH, optional: true }],
    example: 'cell off',
    run: change((view, [on]) => ({ cell: toggled(on, view.cell) })),
  },
  primitive: {
    group: 'The crystal',
    summary: 'Draw the smallest cell that repeats to the same crystal',
    params: [{ name: 'on', kind: SWITCH, optional: true }],
    example: 'primitive on',
    run({ model }, [on]) {
      const object = current(model);
      const primitive = toggled(on, object.view.primitive);
      return {
        model: withView(model, { primitive }),
        ...(primitive && object.crystal.centring === 'P'
          ? {
              say: 'This cell is already the smallest one: its lattice has points only at the corners.',
            }
          : {}),
      };
    },
  },
  unique: {
    group: 'The crystal',
    summary:
      'Show only the atoms that the file lists, before symmetry makes the others out of them',
    params: [{ name: 'on', kind: SWITCH, optional: true }],
    example: 'unique on',
    run({ model }, [on]) {
      const { crystal, view } = current(model);
      const unique = toggled(on, view.unique);
      const say = `${count(crystal.sites.length, 'atom')} and ${count(crystal.operations.length, 'symmetry operation')} make ${count(crystal.atoms.length, 'atom')} in the cell`;
      return { model: withView(model, { unique, grain: null }), say };
    },
  },
  grain: {
    group: 'The crystal',
    summary:
      'Show the shape of a whole crystal, from its faces and how far each is from the middle, or the shape that breaks the fewest bonds',
    params: [{ name: 'on, off, bonds, or planes', kind: ['on', 'off', 'bonds'], optional: true }],
    example: 'grain 1 0 0 at 1 1 1 1 at 1.3',
    async run({ model }, args) {
      const object = current(model);
      const word = (args[0] ?? 'on').toLowerCase();
      if (word === 'off')
        return { model: withView(model, { grain: null }), camera: { kind: 'fit' } };
      notInGlass(object);
      let sides: readonly GrainSide[] | null;
      if (word === 'bonds') {
        sides = calmestShape(object.crystal);
        if (!sides)
          throw new CommandError(
            'Molecules hold on to each other without bonds, so counting bonds doesn’t give a shape here.',
          );
      } else if (word === 'on') {
        const id = object.source.kind === 'library' ? object.source.id : null;
        const planes = LIBRARY.find((entry) => entry.id === id)?.faces;
        sides = planes ? sidesFrom(planes) : calmestShape(object.crystal);
        if (!sides)
          throw new CommandError(
            'Halite doesn’t know which faces this crystal grows. Name one, such as: grain 1 0 0',
          );
      } else sides = parseSides(args);
      if (sides.length > 8) throw new CommandError('Eight kinds of faces are enough.');
      if (grainFaces(object.crystal, sides).length < 4) {
        throw new CommandError(
          'These planes don’t close to a solid. Name another one as well, such as: grain 1 0 0 0 0 1',
        );
      }
      return { model: withView(model, { grain: sides }), camera: { kind: 'fit' } };
    },
  },
  symmetry: {
    group: 'The crystal',
    summary: 'Draw the axes that the crystal can be turned about, its mirrors and its centres',
    params: [{ name: 'kinds, or off', kind: [...SYMMETRY_KINDS, 'all', 'off'] }],
    example: 'symmetry 4 mirrors',
    run({ model }, args) {
      if (args.length === 0 || /^off$/i.test(args[0]!))
        return { model: withView(model, { symmetry: [] }) };
      const here = kindsIn(symmetryElements(current(model).crystal));
      if (/^all$/i.test(args[0]!)) return { model: withView(model, { symmetry: here }) };
      const symmetry = args.map((arg) => parseChoice(arg, SYMMETRY_KINDS, 'kind of symmetry'));
      const none = symmetry.find((kind) => !here.includes(kind));
      if (none)
        throw new CommandError(
          here.length === 0
            ? 'This crystal has no turns, mirrors or centres. It only repeats.'
            : `This crystal has none of these: ${none}. It has ${here.join(', ')}.`,
        );
      return { model: withView(model, { symmetry, grain: null }) };
    },
  },
  defect: {
    group: 'The crystal',
    summary:
      'Break the pattern: take an atom out, swap it for another element, or add one in between',
    params: [
      { name: 'what', kind: ['remove', 'swap', 'add', 'off'] },
      { name: 'atom, or element and place', kind: 'selection', optional: true },
      { name: 'element', kind: 'element', optional: true },
    ],
    example: 'defect swap 0@0:0:0 K',
    run({ model }, [what = '', ...args]) {
      const object = current(model);
      const { defects } = object.view;
      const set = (next: Defects) => ({
        model: withView(model, { defects: next, grain: null, unique: false }),
      });
      switch (parseChoice(what, ['remove', 'swap', 'add', 'off'], 'kind of defect')) {
        case 'off':
          return set(NO_DEFECTS);
        case 'remove': {
          if (args.length !== 1) throw new CommandError('Name one atom to take out.');
          const [key] = singleAtoms(model, args);
          const swapped = without(defects.swapped, key!);
          return {
            model: withView(model, {
              defects: { ...defects, swapped, missing: [...defects.missing, key!] },
              grain: null,
              unique: false,
              selection: '',
              isolated: '',
            }),
          };
        }
        case 'swap': {
          if (args.length !== 2)
            throw new CommandError('Name an atom and an element, such as: defect swap 0@0:0:0 P');
          const [key] = singleAtoms(model, args.slice(0, 1));
          const element = anyElement(args[1]!);
          const rest = without(defects.swapped, key!);
          const isOwn = placeFromKey(object.crystal, key!)?.atom.site.element === element;
          return set({
            ...defects,
            missing: defects.missing.filter((one) => one !== key),
            swapped: isOwn ? rest : { ...rest, [key!]: element },
          });
        }
        case 'add': {
          const [word, ...place] = args;
          const fraction = place.map((x) => parseFraction(x));
          if (!word || fraction.length !== 3)
            throw new CommandError(
              'Name an element and its place in cells, such as: defect add C 1/2 1/2 0',
            );
          return set({
            ...defects,
            added: [
              ...defects.added,
              { element: anyElement(word), fraction: fraction as unknown as Vec3 },
            ],
          });
        }
      }
    },
  },
  cut: {
    group: 'The crystal',
    summary: 'Show only what is around an atom, or between two planes',
    params: [
      { name: 'shape', kind: ['sphere', 'slab', 'off'] },
      { name: 'atom or plane', optional: true },
      { name: 'size', optional: true },
    ],
    example: 'cut sphere Na 6',
    run({ model }, [shape = '', ...args]) {
      const kind = parseChoice(shape, ['sphere', 'slab', 'off'], 'way to cut');
      if (kind === 'off') return { model: withView(model, { cut: null }), camera: { kind: 'fit' } };
      if (kind === 'sphere') {
        const object = current(model);
        const last = args.at(-1);
        const radius = last && /^\d*\.?\d+$/.test(last) ? Number(last) : 6;
        const text = (last && /^\d*\.?\d+$/.test(last) ? args.slice(0, -1) : args).join(' ');
        const atom = placeFromKey(object.crystal, text)
          ? text
          : (text ? atomsOf(model, text) : placesOf(object))[0]?.key;
        if (!atom) throw new CommandError('Say which atom is in the middle.');
        if (radius < 1 || radius > 40) throw new CommandError('The radius can be from 1 to 40 Å.');
        return { model: withView(model, { cut: { kind, atom, radius } }), camera: { kind: 'fit' } };
      }
      const { hkl, rest } = parseIndices(args);
      const [from = 0, to = 1] = rest.map((word) => parseNumber(word, 'Where the slab ends'));
      return {
        model: withView(model, {
          cut: { kind, hkl, from: Math.min(from, to), to: Math.max(from, to) },
        }),
        camera: { kind: 'fit' },
      };
    },
  },

  // ── Drawing ──────────────────────────────────────────────────────────────
  style: {
    group: 'Drawing',
    summary:
      'Draw atoms as balls and sticks, at full size, as a frame of wires, or as ellipsoids that show how they shake',
    params: [
      { name: 'style', kind: STYLES },
      { name: 'percent, for ellipsoids', kind: Object.keys(CHANCES), optional: true },
    ],
    example: 'style space-filling',
    run: change((view, [word = '', percent], { crystal }) => {
      const style = parseChoice(
        { balls: 'ball-and-stick', space: 'space-filling', wire: 'wireframe' }[
          word.toLowerCase()
        ] ?? word,
        STYLES,
        'style',
      );
      if (style !== 'ellipsoids') return { style };
      if (!crystal.atoms.some((atom) => shakingOf(crystal, atom)))
        throw new CommandError(
          'The file of this structure doesn’t say how its atoms shake. Quartz, dry ice and sugar have it.',
        );
      if (percent && !Object.hasOwn(CHANCES, percent))
        throw new CommandError('Ellipsoids can hold an atom 50, 90 or 99 percent of the time.');
      return { style, chance: percent ? (Number(percent) as Chance) : view.chance };
    }),
  },
  radii: {
    group: 'Drawing',
    summary: 'Choose which sizes atoms have: as ions, as neutral atoms, or by van der Waals',
    params: [{ name: 'radii', kind: RADII }],
    example: 'radii atomic',
    run: change((_, [radii = '']) => ({ radii: parseChoice(radii, RADII, 'kind of radius') })),
  },
  color: {
    group: 'Drawing',
    summary: 'Give an element or a site a colour, or colour all atoms by something',
    params: [
      { name: 'what', kind: 'element' },
      { name: 'color', kind: 'color' },
    ],
    example: 'color Na teal',
    run({ model }, [what, color, ...more]) {
      const object = current(model);
      if (!what) throw new CommandError('Say what to colour and how, such as: color Na teal');
      if (what.toLowerCase() === 'by') {
        const scheme = parseChoice(color ?? '', COLOR_SCHEMES, 'way to colour');
        if (scheme === 'layer' && !mainPacking(object.crystal)) {
          throw new CommandError('This structure has no close-packed layers to colour.');
        }
        return { model: withView(model, { scheme }) };
      }
      if (what.toLowerCase() === 'reset')
        return { model: withView(model, { colors: {}, scheme: 'element' }) };
      const name = partName(what, object);
      if (color?.toLowerCase() === 'reset') {
        return {
          model: withView(model, {
            colors: Object.fromEntries(
              Object.entries(object.view.colors).filter(([key]) => key !== name),
            ),
          }),
        };
      }
      const colors = {
        ...object.view.colors,
        [name]: parseColor([color, ...more].filter(Boolean).join(' ')),
      };
      return {
        model: withView(model, {
          colors,
          scheme: object.view.scheme === 'site' ? 'site' : 'element',
        }),
      };
    },
  },
  transparency: {
    group: 'Drawing',
    summary: 'Make an element clear, from 0 (solid) to 1 (gone)',
    params: [{ name: 'element', kind: 'element' }, { name: 'amount' }],
    example: 'transparency Cl 0.6',
    run: change((view, [element, amount = ''], object) => {
      const by = parseNumber(amount, 'The transparency');
      if (by < 0 || by > 1) throw new CommandError('Transparency goes from 0 to 1.');
      return { opacity: { ...view.opacity, [parseElement(element, object)]: 1 - by } };
    }),
  },
  label: {
    group: 'Drawing',
    summary: 'Write on each atom what it is, or which part of it belongs to the cell',
    params: [{ name: 'what', kind: LABELS }],
    example: 'label element',
    run: change((_, [what = '']) => ({ labels: parseChoice(what, LABELS, 'label') })),
  },
  bonds: {
    group: 'Drawing',
    summary: 'Draw bonds or not, or say how long a bond between two elements may be, in ångströms',
    params: [
      { name: 'on, or element', kind: 'element', optional: true },
      { name: 'element', kind: 'element', optional: true },
      { name: 'length', optional: true },
    ],
    example: 'bonds Ti O 2.2',
    run: change((view, [first, second, limit], object) => {
      if (!first || SWITCH.includes(first.toLowerCase() as 'on'))
        return { bonds: toggled(first, view.bonds) };
      if (first.toLowerCase() === 'reset') return { limits: {} };
      const pair = pairOf(parseElement(first, object), parseElement(second, object));
      if (limit === undefined || limit.toLowerCase() === 'reset') {
        return {
          limits: Object.fromEntries(Object.entries(view.limits).filter(([key]) => key !== pair)),
        };
      }
      const length = parseNumber(limit, 'The length');
      if (length < 0 || length > 6) throw new CommandError('A bond can be up to 6 Å long.');
      return { bonds: true, limits: { ...view.limits, [pair]: length } };
    }),
  },
  polyhedra: {
    group: 'Drawing',
    summary: 'Draw the solid that the neighbours of an element make',
    params: [{ name: 'element, cations, anions or off', kind: 'element' }],
    example: 'polyhedra Ti',
    run({ model }, args) {
      const object = current(model);
      const [first = 'cations'] = args;
      const word = first.toLowerCase();
      if (word === 'off') return { model: withView(model, { polyhedra: [] }) };
      const ions = (sign: number) => [
        ...new Set(
          object.crystal.sites
            .filter(({ charge }) => (charge ?? 0) * sign > 0)
            .map(({ element }) => element),
        ),
      ];
      let elements =
        word === 'cations'
          ? ions(1)
          : word === 'anions'
            ? ions(-1)
            : args.map((arg) => parseElement(arg, object));
      const hood = neighbourhoodOf(object.crystal, object.view.limits);
      if (word === 'cations' || word === 'anions') {
        if (elements.length === 0)
          elements = [...new Set(object.crystal.sites.map(({ element }) => element))];
        // Many neighbours make a ball and not a shape; leave those out if others are left.
        const most = (element: string) =>
          Math.max(
            ...object.crystal.sites
              .filter((site) => site.element === element)
              .map((site) => hood.ofSite(site).length),
          );
        const few = elements.filter((element) => most(element) >= 4 && most(element) <= 8);
        elements = few.length > 0 ? few : elements;
      }
      const possible = elements.filter((element) =>
        object.crystal.sites.some(
          (site) => site.element === element && hood.ofSite(site).length >= 4,
        ),
      );
      if (possible.length === 0)
        throw new CommandError(
          'A solid needs at least four neighbours, and these atoms have fewer.',
        );
      return { model: withView(model, { polyhedra: possible }) };
    },
  },
  set: {
    group: 'Drawing',
    summary: 'Change how everything is drawn',
    params: [
      { name: 'setting', kind: [...SETTINGS] },
      { name: 'value', kind: [...SWITCH, 'parallel', 'crossed'] },
    ],
    example: 'set perspective on',
    run({ model }, [setting = '', value = '']) {
      const name = parseChoice(setting, SETTINGS, 'setting');
      let drawing: Drawing;
      if (name === 'stereo') {
        const stereo = /^on$/i.test(value)
          ? 'crossed'
          : parseChoice(value, ['off', 'parallel', 'crossed'], 'way to look at it');
        const drawn = { ...model, drawing: { ...model.drawing, stereo } };
        return { model: drawn, camera: { kind: 'fit' } };
      }
      if (name === 'fade') {
        const fade = parseNumber(value, 'How much far atoms fade');
        if (fade < 0 || fade > 1) throw new CommandError('Fade goes from 0 to 1.');
        drawing = { ...model.drawing, fade };
      } else if (name === 'daylight') {
        const daylight = parseNumber(value, 'The colour of the lamp');
        if (daylight < 0 || daylight > 1)
          throw new CommandError('The lamp goes from 0, candlelight, to 1, daylight.');
        drawing = { ...model.drawing, lamp: true, daylight };
      } else
        drawing = { ...model.drawing, [name]: toggled(value || undefined, model.drawing[name]) };
      return { model: { ...model, drawing } };
    },
  },

  // ── The view ─────────────────────────────────────────────────────────────
  look: {
    group: 'The view',
    summary: 'Look along a, b or c, along a direction [1 1 0], or straight at a plane (1 1 1)',
    params: [{ name: 'along', kind: ['a', 'b', 'c'] }],
    example: 'look c',
    rest: true,
    run({ model }, [text = '']) {
      const { cell } = current(model).crystal;
      const word = text.trim().toLowerCase();
      const axis = ['a', 'b', 'c'].indexOf(word.replace(/^along\s+/, ''));
      if (axis >= 0) return { camera: lookAt(scale(cell.vectors[axis]!, -1), cell) };
      const isPlane = word.startsWith('(') || word.startsWith('at') || word.startsWith('plane');
      const { hkl } = parseIndices(
        readWords(word.replace(/^(at|along|plane|direction)\s+/, '')),
        isPlane ? 'A plane' : 'A direction',
      );
      return {
        camera: lookAt(scale(isPlane ? normalOf(cell, hkl) : cell.toCartesian(hkl), -1), cell),
      };
    },
  },
  fit: {
    group: 'The view',
    summary: 'Show everything again, or go to an atom',
    params: [{ name: 'atom', kind: 'selection', optional: true }],
    example: 'fit',
    rest: true,
    run({ model }, [text]) {
      if (!text) return { camera: { kind: 'fit' } };
      const [first] = atomsOf(model, text);
      if (!first) throw new CommandError(`Halite finds no atom for “${text}”.`);
      return { camera: { kind: 'atom', key: first.key } };
    },
  },
  rock: {
    group: 'The view',
    summary: 'Turn slowly to and fro, which makes depth easier to see',
    params: [{ name: 'on', kind: SWITCH }],
    example: 'rock on',
    once: true,
    run: (_, [on = 'on']) => ({ camera: { kind: 'rock', on: parseSwitch(on) } }),
  },

  // ── Neighbours ───────────────────────────────────────────────────────────
  select: {
    group: 'Atoms',
    summary: 'Select atoms: by element, site, layer or what they are near',
    params: [{ name: 'atoms', kind: 'selection' }],
    example: 'select O near Ti 2.2',
    rest: true,
    run({ model }, [text = '']) {
      if (!text || /^(none|off)$/i.test(text)) return { model: withView(model, { selection: '' }) };
      const named = /^(\w+)\s*=\s*(.+)$/.exec(text);
      const atoms = atomsOf(model, named ? named[2]! : text);
      if (atoms.length === 0) throw new CommandError(`Halite finds no atoms for “${text}”.`);
      const next = withView(model, { selection: named ? named[2]! : text });
      const say = `Selected ${count(atoms.length, 'atom')}`;
      return named
        ? { model: { ...next, names: { ...model.names, [named[1]!]: named[2]! } }, say }
        : { model: next, say };
    },
  },
  isolate: {
    group: 'Atoms',
    summary: 'Show some atoms, or one with its neighbours, and fade the rest',
    params: [{ name: 'atoms', kind: 'selection' }],
    example: 'isolate Ti',
    rest: true,
    run({ model }, [text = 'selected']) {
      if (/^off$/i.test(text)) return { model: withView(model, { isolated: '' }) };
      const object = current(model);
      const atoms = atomsOf(model, text);
      if (atoms.length === 0) throw new CommandError(`Halite finds no atoms for “${text}”.`);
      const keys = new Set(atoms.map(({ key }) => key));
      if (atoms.length === 1) {
        const [{ atom, shift }] = atoms as [Place];
        for (const one of neighbourhoodOf(object.crystal, object.view.limits).of(atom)) {
          keys.add(`${one.atom.index}@${add(one.shift, shift).join(':')}`);
        }
        return { model: withView(model, { isolated: [...keys].join(', ') }) };
      }
      return { model: withView(model, { isolated: text }) };
    },
  },
  neighbours: {
    group: 'Atoms',
    summary: 'List the nearest neighbours of each site, or of one',
    params: [{ name: 'site', kind: 'element', optional: true }],
    example: 'neighbours Na',
    once: true,
    run({ model, show }, [what]) {
      const { crystal, view } = current(model);
      const hood = neighbourhoodOf(crystal, view.limits);
      const name = what && partName(what, current(model));
      const sites = crystal.sites.filter(
        (site) => !name || site.label === name || site.element === name,
      );
      show('atoms');
      return {
        say: sites
          .map((site) => {
            const near = summarize(hood.ofSite(site)).map(
              ({ element, count: n, nearest, farthest }) =>
                `${n} ${element} at ${nearest.toFixed(2)}${farthest - nearest > 0.005 ? `–${farthest.toFixed(2)}` : ''} Å`,
            );
            return `${site.label}: ${near.join(', ') || 'none'}`;
          })
          .join('\n'),
      };
    },
  },
  measure: {
    group: 'Atoms',
    summary: 'Measure the distance between two atoms, or the angle at the middle one of three',
    params: [
      { name: 'atom', kind: 'selection' },
      { name: 'atom', kind: 'selection' },
      { name: 'atom', kind: 'selection', optional: true },
    ],
    example: 'measure 0@0:0:0 4@0:0:0',
    run({ model }, args) {
      const object = current(model);
      if (/^(off|clear)$/i.test(args[0] ?? ''))
        return { model: withView(model, { measurements: [] }) };
      if (args.length < 2 || args.length > 3)
        throw new CommandError('Name two atoms for a distance, or three for an angle.');
      const keys = singleAtoms(model, args);
      if (new Set(keys).size !== keys.length)
        throw new CommandError('These have to be different atoms.');
      const { text } = measure(keys.map((key) => placeFromKey(object.crystal, key)!.position));
      return {
        model: withView(model, { measurements: [...object.view.measurements, keys] }),
        say: `${keys.map((key) => placeFromKey(object.crystal, key)!.atom.site.label).join('–')}: ${text}`,
      };
    },
  },

  // ── Packing ──────────────────────────────────────────────────────────────
  layers: {
    group: 'Packing',
    summary: 'Colour close-packed layers A, B and C',
    params: [{ name: 'on', kind: SWITCH, optional: true }],
    example: 'layers on',
    run({ model }, [on]) {
      const object = current(model);
      if (!toggled(on, object.view.scheme === 'layer'))
        return { model: withView(model, { scheme: 'element' }) };
      const packing = mainPacking(object.crystal);
      if (!packing)
        throw new CommandError('No element in this structure is packed in close layers.');
      const name = elementName(packing.element);
      return {
        model: withView(model, { scheme: 'layer' }),
        say: `The ${name} atoms lie in close-packed layers ${packing.sequence}…: ${{ cubic: 'cubic close packing', hexagonal: 'hexagonal close packing', mixed: 'a mixed stacking' }[packing.kind]}`,
      };
    },
  },
  holes: {
    group: 'Packing',
    summary: 'Mark the gaps between close-packed atoms',
    params: [{ name: 'kind', kind: ['tetrahedral', 'octahedral', 'both', 'off'] }],
    example: 'holes octahedral',
    run({ model }, [kind = 'both']) {
      const object = current(model);
      const which = parseChoice(kind, ['tetrahedral', 'octahedral', 'both', 'off'], 'kind of hole');
      if (which === 'off') return { model: withView(model, { holes: [] }) };
      const packing = mainPacking(object.crystal);
      if (!packing)
        throw new CommandError(
          'No element in this structure is close-packed, so it has no such holes.',
        );
      const wanted =
        which === 'both' ? (['tetrahedral', 'octahedral'] as const) : ([which] as const);
      const all = holesOf(object.crystal, packing.element);
      const spheres = object.crystal.atoms.filter(
        ({ site }) => site.element === packing.element,
      ).length;
      const say = wanted.map((one) => {
        const holes = all.filter((hole) => hole.kind === one);
        const filled = holes.filter(({ filledBy }) => filledBy).length;
        return `${holes.length} ${one} holes for ${spheres} ${packing.element} atoms, ${filled} of them filled`;
      });
      return { model: withView(model, { holes: [...wanted] }), say: say.join('\n') };
    },
  },
  stack: {
    group: 'Packing',
    summary: 'Stack layers of spheres, such as ABC, and fill the holes between them',
    params: [{ name: 'layers' }, { name: 'holes', kind: FILLINGS, optional: true }],
    example: 'stack ABC octahedral',
    run({ model }, [layers = '', filling]) {
      const stack = { layers: layers.toUpperCase(), filling: fillingFrom(filling) };
      const mistake = stackMistake(stack.layers);
      if (mistake) throw new CommandError(mistake);
      try {
        const crystal = stackCrystal(stack, ...IN_STACKS[stack.filling]);
        const others = model.objects.filter(({ source }) => source.kind !== 'stack');
        const before = model.objects.find(({ source }) => source.kind === 'stack');
        const base: ObjectView = before?.view ?? {
          ...DEFAULT_VIEW,
          repeat: [4, 4, 1],
          boundary: false,
          style: 'space-filling',
          radii: 'atomic',
          scheme: 'layer',
          cell: false,
          bonds: false,
        };
        const view: ObjectView = { ...base, radii: stack.filling === 'none' ? 'atomic' : 'ionic' };
        const known = recognizeStack(stack);
        return {
          model: {
            ...model,
            objects: [
              ...others,
              { name: 'stack', source: { kind: 'stack', stack }, crystal, view },
            ],
            active: 'stack',
            beside: model.beside === 'stack' ? null : model.beside,
          },
          ...(known ? { say: `This is ${known.name}.` } : {}),
          ...(before &&
          model.active === 'stack' &&
          before.source.kind === 'stack' &&
          before.source.stack.layers.length === stack.layers.length
            ? {}
            : { camera: { kind: 'fit', start: before === undefined || model.active !== 'stack' } }),
        };
      } catch (error) {
        if (error instanceof StackError) throw new CommandError(error.message);
        throw error;
      }
    },
  },
  packing: {
    group: 'Packing',
    summary: 'Work out how much of the space the atoms fill',
    params: [],
    example: 'packing',
    once: true,
    run({ model, show }) {
      const object = current(model);
      const filled = packingEfficiency(object.crystal, ({ site }) =>
        radiusOf(object, site, object.view.radii === 'vdw' ? 'atomic' : object.view.radii),
      );
      show('packing');
      return { say: `The atoms fill ${(100 * filled).toFixed(0)} % of the space.` };
    },
  },
  lattice: {
    group: 'Packing',
    summary: 'Make a crystal of your own from a lattice, a cell and the atoms at each point',
    params: [{ name: 'lattice, cell and atoms' }],
    example: 'lattice cubic F 5.64 / Na 0 0 0 / Cl 0.5 0 0',
    rest: true,
    run({ model }, [text = '']) {
      const crystal = latticeCrystal(text);
      const others = model.objects.filter(({ source }) => source.kind !== 'lattice');
      const before = model.objects.find(({ source }) => source.kind === 'lattice');
      return {
        model: {
          ...model,
          objects: [
            ...others,
            {
              name: 'lattice',
              source: { kind: 'lattice', text },
              crystal,
              view: before?.view ?? DEFAULT_VIEW,
            },
          ],
          active: 'lattice',
          beside: model.beside === 'lattice' ? null : model.beside,
        },
        ...(before && model.active === 'lattice' ? {} : { camera: { kind: 'fit' } }),
      };
    },
  },

  // ── Planes ───────────────────────────────────────────────────────────────
  plane: {
    group: 'Planes and directions',
    summary: 'Show a plane by its Miller indices, or all that are parallel to it',
    params: [
      { name: 'h k l', kind: 'indices' },
      { name: 'family, or which one', kind: ['family'], optional: true },
    ],
    example: 'plane 1 1 1 family',
    run({ model }, args) {
      if (/^(off|clear)$/i.test(args[0] ?? '')) return { model: withView(model, { planes: [] }) };
      const object = current(model);
      notInGlass(object);
      const { crystal, view } = object;
      const isFamily = args.some((arg) => /^family$/i.test(arg));
      const { hkl, rest } = parseIndices(args.filter((arg) => !/^family$/i.test(arg)));
      const step = rest[0] ? parseNumber(rest[0], 'Which plane') : 1;
      const planes = [
        ...view.planes.filter((one) => one.hkl.join() !== hkl.join()),
        { hkl, step, family: isFamily },
      ].slice(-4);
      const { system } = crystal;
      const four = system === 'hexagonal' || system === 'trigonal';
      return {
        model: withView(model, { planes }),
        say: `${formatIndices(hkl, '()', four)}: planes ${spacing(crystal.cell, hkl).toFixed(3)} Å apart`,
        camera: { kind: 'facing', normal: normalize(normalOf(crystal.cell, hkl)) },
      };
    },
  },
  equivalent: {
    group: 'Planes and directions',
    summary: 'List the planes that symmetry makes out of one',
    params: [{ name: 'h k l', kind: 'indices' }],
    example: 'equivalent 1 0 0',
    once: true,
    run({ model }, args) {
      const { hkl } = parseIndices(args);
      const all = family(hkl, current(model).crystal.operations);
      return {
        say: `${formatIndices(hkl, '{}')} stands for ${count(all.length, 'plane')}: ${all.map((one) => formatIndices(one)).join(' ')}`,
      };
    },
  },
  through: {
    group: 'Planes and directions',
    summary: 'Show the plane through three atoms',
    params: [
      { name: 'atom', kind: 'selection' },
      { name: 'atom', kind: 'selection' },
      { name: 'atom', kind: 'selection' },
    ],
    example: 'through 0@1:0:0 0@0:1:0 0@0:0:1',
    run({ model }, args) {
      if (args.length !== 3) throw new CommandError('Name three atoms.');
      const { crystal, view } = current(model);
      const [p, q, r] = singleAtoms(model, args).map((key) => placeFromKey(crystal, key)!.fraction);
      const found = planeThrough(p!, q!, r!);
      if (!found)
        throw new CommandError(
          'These atoms are on one line, or no plane with small numbers goes through them.',
        );
      return {
        model: withView(model, { planes: [...view.planes, { ...found, family: false }].slice(-4) }),
        say: `The plane through them is ${formatIndices(found.hkl)}, one of a set ${spacing(crystal.cell, found.hkl).toFixed(3)} Å apart.`,
      };
    },
  },
  direction: {
    group: 'Planes and directions',
    summary: 'Draw a direction [u v w] as an arrow',
    params: [{ name: 'u v w', kind: 'indices' }],
    example: 'direction 1 1 0',
    run({ model }, args) {
      if (/^(off|clear)$/i.test(args[0] ?? ''))
        return { model: withView(model, { directions: [] }) };
      const { view } = current(model);
      const { hkl } = parseIndices(args, 'A direction');
      const uvw = simplest(hkl);
      return {
        model: withView(model, {
          directions: [...view.directions.filter((one) => one.join() !== uvw.join()), uvw].slice(
            -6,
          ),
        }),
      };
    },
  },
  slice: {
    group: 'Planes and directions',
    summary: 'Keep only the atoms on a plane, and look at it straight on',
    params: [
      { name: 'h k l', kind: 'indices' },
      { name: 'which one', optional: true },
    ],
    example: 'slice 1 1 0 1',
    run({ model }, args) {
      if (/^(off|clear)$/i.test(args[0] ?? ''))
        return { model: withView(model, { cut: null }), camera: { kind: 'fit' } };
      const object = current(model);
      const { hkl, rest } = parseIndices(args);
      const step = rest[0] ? parseNumber(rest[0], 'Which plane') : 1;
      const next = withView(model, { cut: { kind: 'slice', hkl, step } });
      if (placesOf(current(next)).length === 0)
        throw new CommandError(
          `No atoms are on that plane. Try another number after ${hkl.join(' ')}, such as 0 or 0.5.`,
        );
      const { cell } = object.crystal;
      return { model: next, camera: lookAt(scale(normalOf(cell, hkl), -1), cell) };
    },
  },

  // ── Diffraction ──────────────────────────────────────────────────────────
  pattern: {
    group: 'Diffraction',
    summary:
      'Choose the X-rays, the size of the crystals, and another structure or a measured pattern to compare with',
    params: [
      { name: 'setting', kind: ['xray', 'size', 'compare', 'corners', 'measured'] },
      { name: 'value', kind: [...Object.keys(WAVELENGTHS), 'on', 'off'] },
    ],
    example: 'pattern xray Mo',
    async run(context, [setting = '', value = '']) {
      const { model, show, file } = context;
      show('diffraction');
      const what = parseChoice(
        setting,
        ['xray', 'size', 'compare', 'corners', 'measured'],
        'setting',
      );
      const { pattern } = model;
      switch (what) {
        case 'xray': {
          const tube = Object.keys(WAVELENGTHS).find(
            (one) => one.toLowerCase() === value.toLowerCase(),
          );
          if (!tube) {
            const wavelength = parseNumber(value, 'The wavelength');
            if (wavelength < 0.2 || wavelength > 4)
              throw new CommandError('Wavelengths from 0.2 to 4 Å make sense here.');
          }
          const next = { ...pattern, source: tube ?? value };
          const wavelength = wavelengthOf(next);
          return {
            model: {
              ...model,
              pattern: next,
              objects: model.objects.map((object) => {
                const { reciprocal } = object.view;
                return reciprocal
                  ? {
                      ...object,
                      view: { ...object.view, reciprocal: { ...reciprocal, wavelength } },
                    }
                  : object;
              }),
            },
          };
        }
        case 'size': {
          const size = parseNumber(value, 'The size');
          if (size < 2 || size > 1000)
            throw new CommandError('Crystals can be from 2 to 1000 nm large here.');
          return { model: { ...model, pattern: { ...pattern, size } } };
        }
        case 'corners':
          return {
            model: {
              ...model,
              pattern: { ...pattern, corners: toggled(value || undefined, pattern.corners) },
            },
          };
        case 'measured': {
          if (!value || value.toLowerCase() === 'off')
            return { model: { ...model, pattern: { ...pattern, measured: null } } };
          const text = file(value);
          if (text === undefined)
            throw new CommandError(
              `${value} isn’t here. Files stay on the computer they are from: drop it on the window to open it.`,
            );
          const points = readPattern(text);
          if (!points)
            throw new CommandError(
              `${value} isn’t a measured pattern. It should have two columns of numbers: the angle 2θ and the counts.`,
            );
          return {
            model: { ...model, pattern: { ...pattern, measured: { name: value, points } } },
            say: `${count(points.length, 'point')} from ${points[0]![0]}° to ${points.at(-1)![0]}°`,
          };
        }
        case 'compare': {
          if (!value || value.toLowerCase() === 'off')
            return { model: { ...model, pattern: { ...pattern, compare: null } } };
          let next = model;
          if (!model.objects.some(({ name }) => name.toLowerCase() === value.toLowerCase())) {
            next = {
              ...(await COMMANDS['open']!.run(context, [value])).model!,
              active: model.active,
              beside: model.beside,
            };
          }
          const compare =
            next.objects.find(({ name }) => name.toLowerCase() === value.toLowerCase()) ??
            next.objects.at(-1)!;
          return { model: { ...next, pattern: { ...pattern, compare: compare.name } } };
        }
      }
    },
  },
  reciprocal: {
    group: 'Diffraction',
    summary:
      'Show one point for each set of planes, all or a layer of them, and the sphere that says which scatter',
    params: [
      { name: 'what', kind: ['on', 'off', 'sphere', 'turn', 'layer'], optional: true },
      { name: 'on or off, degrees, or a direction', optional: true },
    ],
    example: 'reciprocal turn 20',
    run({ model, show }, [word = 'on', ...args]) {
      const object = current(model);
      const what = parseChoice(word, ['on', 'off', 'sphere', 'turn', 'layer'], 'setting');
      const { view, crystal } = object;
      if (what === 'off')
        return { model: withView(model, { reciprocal: null }), camera: { kind: 'fit' } };
      notInGlass(object);
      const wavelength = wavelengthOf(model.pattern);
      const now = view.reciprocal ?? { zone: null, sphere: false, wavelength, turn: 0 };
      const set = (change: Partial<ReciprocalView>): Model =>
        withView(model, { reciprocal: { ...now, ...change } });
      show('diffraction');
      const fit = view.reciprocal?.sphere ? {} : { camera: { kind: 'fit', start: true } as const };
      switch (what) {
        case 'on':
          return { model: set({ zone: null }), camera: { kind: 'fit', start: true } };
        case 'sphere':
          return {
            model: set({ sphere: toggled(args[0], now.sphere), zone: null }),
            camera: { kind: 'fit', start: true },
          };
        case 'turn': {
          const turn = parseNumber(args[0] ?? '', 'The angle');
          if (Math.abs(turn) > 360) throw new CommandError('A full turn is 360 degrees.');
          return { model: set({ sphere: true, zone: null, turn }), ...fit };
        }
        case 'layer': {
          if (/^(off|all)$/i.test(args[0] ?? '')) return { model: set({ zone: null }) };
          const axis = ['a', 'b', 'c'].indexOf((args[0] ?? '').toLowerCase());
          const zone =
            axis < 0
              ? parseIndices(args, 'A direction').hkl
              : ([0, 1, 2].map((i) => (i === axis ? 1 : 0)) as unknown as Indices);
          const { cell } = crystal;
          return {
            model: set({ zone, sphere: false, turn: 0 }),
            camera: lookAt(scale(cell.toCartesian(zone), -1), cell),
          };
        }
      }
    },
  },
  peaks: {
    group: 'Diffraction',
    summary: 'List the peaks of the powder pattern',
    params: [],
    example: 'peaks',
    once: true,
    run({ model, show }) {
      const object = current(model);
      const { crystal } = object;
      const wavelength = wavelengthOf(model.pattern);
      show('diffraction');
      if (isGlass(object))
        return {
          say: 'A glass has no sharp peaks, only a broad hump at about 21° for copper’s X-rays.',
        };
      const rows = powderPattern(crystal, { wavelength })
        .filter(({ intensity }) => intensity >= 1)
        .slice(0, 24);
      return {
        say: [
          ...rows.map(
            ({ hkl, angle, spacing: d, intensity }) =>
              `${formatIndices(hkl)}  2θ ${angle.toFixed(2)}°  d ${d.toFixed(3)} Å  ${intensity.toFixed(0)} %`,
          ),
          ABSENCES[crystal.centring],
        ].join('\n'),
      };
    },
  },

  // ── Scenes and pictures ──────────────────────────────────────────────────
  scene: {
    group: 'Scenes and pictures',
    summary: 'Keep how everything looks under a name, go back to it, or remove it',
    params: [
      { name: 'what', kind: ['keep', 'go', 'remove', 'note'] },
      { name: 'name', kind: 'scene' },
      { name: 'note', optional: true },
    ],
    example: 'scene keep overview',
    run({ model, camera }, [what = '', name, ...words]) {
      const action = parseChoice(
        what,
        ['keep', 'go', 'remove', 'note'],
        'thing to do with a scene',
      );
      const title = name ?? (action === 'keep' ? `scene-${model.scenes.length + 1}` : '');
      if (!title) throw new CommandError('Say which scene.');
      const index = model.scenes.findIndex((one) => one.name.toLowerCase() === title.toLowerCase());
      if (action === 'keep') {
        const object = current(model);
        const scene: SavedScene = {
          name: title,
          note: index >= 0 ? model.scenes[index]!.note : '',
          active: object.name,
          beside: model.beside,
          views: Object.fromEntries(model.objects.map((one) => [one.name, one.view])),
          drawing: model.drawing,
          camera: camera(),
        };
        return {
          model: {
            ...model,
            scenes:
              index < 0
                ? [...model.scenes, scene]
                : model.scenes.map((one, i) => (i === index ? scene : one)),
          },
        };
      }
      const scene = model.scenes[index];
      if (!scene) throw new CommandError(`There is no scene “${title}”.`);
      if (action === 'remove')
        return { model: { ...model, scenes: model.scenes.filter((one) => one !== scene) } };
      if (action === 'note') {
        return {
          model: {
            ...model,
            scenes: model.scenes.map((one) =>
              one === scene ? { ...one, note: words.join(' ') } : one,
            ),
          },
        };
      }
      if (!model.objects.some((one) => one.name === scene.active))
        throw new CommandError(
          `The structure ${scene.active} of this scene was closed. Open it again first.`,
        );
      return {
        model: {
          ...model,
          active: scene.active,
          beside: model.objects.some((one) => one.name === scene.beside) ? scene.beside : null,
          drawing: scene.drawing,
          objects: model.objects.map((one) => ({
            ...one,
            view: scene.views[one.name] ?? one.view,
          })),
        },
        camera: { kind: 'to', camera: scene.camera },
      };
    },
  },
  lesson: {
    group: 'Scenes and pictures',
    summary: 'Give your scenes a title and an introduction, to make a lesson of them',
    params: [{ name: 'title or text', kind: ['title', 'text'] }, { name: 'words' }],
    example: 'lesson title "Why salt is a cube"',
    run({ model }, [what = '', ...words]) {
      const part = parseChoice(what, ['title', 'text'], 'part of a lesson');
      return { model: { ...model, lesson: { ...model.lesson, [part]: words.join(' ') } } };
    },
  },
  question: {
    group: 'Scenes and pictures',
    summary: 'Add a question to the lesson, with an answer that Halite can check, or remove one',
    params: [{ name: 'question, or remove' }, { name: 'answer', optional: true }],
    example: 'question "How many neighbours has sodium?" 6',
    run({ model }, [text = '', answer = '']) {
      const { questions } = model.lesson;
      if (text.toLowerCase() === 'remove') {
        const index = parseNumber(answer, 'Which question') - 1;
        if (!questions[index]) throw new CommandError(`There is no question ${answer}.`);
        return {
          model: {
            ...model,
            lesson: { ...model.lesson, questions: questions.filter((_, i) => i !== index) },
          },
        };
      }
      if (!text) throw new CommandError('Write the question in quotes.');
      return {
        model: {
          ...model,
          lesson: { ...model.lesson, questions: [...questions, { text, answer }] },
        },
      };
    },
  },
  picture: {
    group: 'Scenes and pictures',
    summary: 'Save a picture as PNG, in pixels',
    params: [
      { name: 'width', optional: true },
      { name: 'height', optional: true },
      { name: 'background', kind: ['white', 'black', 'clear'], optional: true },
    ],
    example: 'picture 1600 1200 white',
    once: true,
    async run({ model, picture }, args) {
      current(model);
      const word = args.find((arg) => !/^\d+$/.test(arg)) ?? 'white';
      const [width = 1600, height = Math.round((width * 3) / 4)] = args
        .filter((arg) => /^\d+$/.test(arg))
        .map(Number);
      if (width < 64 || height < 64 || width > 8192 || height > 8192)
        throw new CommandError('Pictures can be from 64 to 8192 pixels wide and high.');
      const background = { white: 0xffffff, black: 0x000000, clear: null }[
        parseChoice(word, ['white', 'black', 'clear'], 'background')
      ];
      return { say: await picture({ width, height, background }) };
    },
  },

  // ── Help ─────────────────────────────────────────────────────────────────
  undo: {
    group: 'Help',
    summary: 'Take back the last command, or the last few',
    params: [{ name: 'steps', optional: true }],
    example: 'undo',
    once: true,
    run: ({ undo }, [steps]) => ({
      say: undo(steps ? parseNumber(steps, 'The number of steps') : 1),
    }),
  },
  redo: {
    group: 'Help',
    summary: 'Do again what was taken back',
    params: [{ name: 'steps', optional: true }],
    example: 'redo',
    once: true,
    run: ({ redo }, [steps]) => ({
      say: redo(steps ? parseNumber(steps, 'The number of steps') : 1),
    }),
  },
  tour: {
    group: 'Help',
    summary: 'Start a guided tour',
    params: [{ name: 'name', kind: 'tour', optional: true }],
    example: 'tour salt',
    once: true,
    rest: true,
    run({ show }, [name]) {
      show('tours', name);
      return {};
    },
  },
  help: {
    group: 'Help',
    summary: 'List the commands, or explain one',
    params: [{ name: 'command', kind: 'command', optional: true }],
    example: 'help plane',
    once: true,
    run(_, [name]) {
      if (!name)
        return {
          say: `Commands: ${commandNames().join(', ')}. For one of them, write for example: help plane`,
        };
      const spec = COMMANDS[name.toLowerCase()];
      if (!spec) throw new CommandError(`There is no command “${name}”.`);
      return {
        say: `${usage(name.toLowerCase())}\n${spec.summary}.\nFor example: ${spec.example}`,
      };
    },
  },
};

/** An element symbol or the label of a site, as the structure has it. */
function partName(word: string, object: CrystalObject): string {
  const site = object.crystal.sites.find(({ label }) => label.toLowerCase() === word.toLowerCase());
  const isElement = object.crystal.sites.some(({ occupants }) =>
    occupants.some(({ element }) => element === word),
  );
  if (isElement) return word;
  return site ? site.label : parseElement(word, object);
}

export const commandNames = (): string[] => Object.keys(COMMANDS);

export const usage = (name: string): string =>
  [
    name,
    ...COMMANDS[name]!.params.map((param) =>
      param.optional ? `[${param.name}]` : `<${param.name}>`,
    ),
  ].join(' ');

/** For tests and texts that name an atom's element in full. */
export const fullName = (symbol: string): string => elementOf(symbol).name;
