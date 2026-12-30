# How to add a scene

Written for an AI agent that works in this folder, and for whoever wants to check its work. The
[README](../README.md) says what to ask for. This page says how it is done here. Give your agent both,
and have it read this code first:

1. `src/scenes/build.ts`: the `Builder`, everything a scene can do
2. `src/scenes/cells.ts`: 90 lines, four panels side by side
3. `nucleus()` in `src/scenes/places.ts`: one large machine in a crowd
4. `src/scenes/carboxysome.ts` and `src/scenes/killer.ts`: large scenes with a film
5. `src/scenes/pdh.ts`: a reaction

**The rule above all others:** say what is measured, what is simplified and what is made up. Every scene
has a paragraph for this, `honest`. A number without a source is called rough on its card. Don’t
invent a source, and don’t cite a paper that wasn’t opened: `docs/sources.md` says things like “the
summary only” and “No source read: from general knowledge”.

## 1. How a scene works

Units are **nanometres**. x is to the right, y is up, +z is towards the viewer. The box is centred on
the origin. A scene is one function that returns what stands still, what acts, and what swims.

```ts
import type { Structures } from '../molecules/shapes';
import type { Room } from '../sim/world';
import { Builder, type Built } from './build';
import { during, wobble } from './film';
import { inAnimalCell } from './places';
import { about, plus, type V3 } from './turns';

export function example(structures: Structures, seed: number): Built {
  // Size, and whether what leaves on one side comes in on the other.
  const builder = new Builder(structures, [180, 140, 120], [false, false, false], seed);
  const { random } = builder; // Always this one, so that a scene is the same every time.

  // Stands still. Swimmers bump into it. `membrane` keeps lipids out of it.
  builder.add('ompf', [0, 0, 0], about([0, 1, 0], 1.2), { membrane: true, tremble: 0.08 });

  // Acts: every pose for every moment t from 0 to 1. Always as many poses. Size 0 is not there.
  const sway = wobble(random, 0.7);
  const at = (t: number): V3 => plus([60 * (1 - during(t, 0.1, 0.4)), 20, 30], sway(t));
  builder.act('cytc', (t) => [{ at: at(t), size: 1 - during(t, 0.95, 0.98) }]);
  builder.point('hero', (t) => (t < 0.95 ? at(t) : null)); // For its name tag.

  // Swims, in a room: how far inside a place is, negative outside.
  const room: Room = (_x, y, z) => Math.min(y - 5, 20 - z);
  return builder.finish([inAnimalCell(room)]);
}
```

### 1.1 The parts of it

| Call | What it does |
|---|---|
| `add(molecule, at, turn, {shape, joined, tremble, solid, membrane})` | a copy that stays |
| `addShape(id, beads)` | a shape that only this scene has: `[x, y, z, radius, part]` for each ball |
| `addOwn(molecule, id, beads, options)` | such a shape, there once |
| `act(molecule, t => poses, {shape, joined, tremble, moments, endless, again})` | copies that act in a loop |
| `point(id, t => V3 \| null)` | what a name tag follows |
| `finish(fillings)` | fills rooms with swimmers |

- `joined` draws many copies as one body, without lines between them (membranes).
- `moments` is how many pictures of the loop are kept, 320 if not said. Use fewer for many copies that move evenly.
- `endless`: the last moment looks like the first though other copies make it up. For filaments that grow or treadmill.
- `again`: another look of copies that were counted already.
- Swimmers **don’t** bump into acting copies. Keep the crowd away with the room.

**Fillings.** `{ room, usual, known, rest, stays }`. `usual` is the part of the volume that is full
(0.14 in our cells, 0.25 in *E. coli*, 0.38 in a mitochondrion’s matrix; above about 0.4 a random
scatter jams). `known` is a list of `[molecule, copies in a cubic micrometre]`. `rest` shares out what
is left. `inAnimalCell(room)` and `inBacterium(room, ribosomes)` in `places.ts` are ready. The
nucleus below the pore uses `usual: 0.07`. The first filling’s `usual` is what the Crowding tab shows.
`stays` marks molecules that are never left out in front.

**Rooms** are arithmetic. Combine with `Math.min` (both) and `Math.max` (either). A room that jumps
from one value to another keeps the scene on the processor instead of the graphics card: slower,
not wrong. Avoid it if you can.

### 1.2 Helpers that are there already

| File | What |
|---|---|
| `turns.ts` | vectors `plus minus by dot cross length unit`; turns `about(axis, angle) after(p, q) turned(q, v) between(from, to) toAxes(x, y)`, `STILL`, `OVER` |
| `film.ts` | `during(t, from, to)` smooth 0 to 1, `mixed`, `mixedTurn`, `onTheWay(keys, t)` through poses, `wobble(random, size)`, `cordThrough` |
| `membrane.ts` | `addLipids(builder, spots)`, `spread(w, d, apart, random)`, `lipidBeads`, `largeLipid`. Add membrane proteins first |
| `surface.ts` | `skin(body, size, apart, random)` puts lipids on any surface; `merged`, `without` join and carve bodies; `remembered` caches slow ones; `some`, `clearOf` place proteins on skins |
| `curves.ts` | `curveThrough`, `doubleHelix(places)`, `looseAlong`, `wander` for loose chains |
| `rest.ts` | `ballsAt`, `restOn`: lays one shape against another without overlap |
| `bubbles.ts` | half a bubble of lipids |

### 1.3 Cutting, and two traps

- `cut` in the spec takes away what is in front of a plane. A body with a `reach` over 25 nm is cut
  ball by ball. A smaller one is left whole or left out, by its middle.
- Make very large bodies out of pieces, each centred on its own middle (see `piece()` in `slab.ts`).
  Otherwise finding what the pointer rests on is slow.

### 1.4 Budgets, from the scenes there are

Counted on 30 December 2026 with seed 1:

| Scene | Balls that stay or act | Balls that swim | Film |
|---|---|---|---|
| `nucleus` | 220,000 | 206,000 | none |
| `killer` | 121,000 | 393,000 | 3 MB |
| `cells` | 0 | 369,000 | none |
| `pull` | 478,000 | 61,000 | 24 MB |
| `phage` | 539,000 | 419,000 | none |
| `pdh` | 18,000 | 59,000 | 19 MB |

So: aim for under 500,000 balls altogether, under 25 MB of film, and under a second to build. The film
costs 32 bytes for each copy and moment. One copy for reference: `tubulin` 80 balls, `actin` 42,
`ribosome80` 1360, `rubisco` 104, `nucleosome` 155, `synthase` 324.

### 1.5 Two templates to copy

**One great machine** (`nucleus`): box 180 × 140 × 180, a machine of eight-fold symmetry in the middle
made as one shape from one part, membranes around it, cut at half, view `[0.2, 0.3, 158]`, `clear: 0.6`
so that the crowd opens in front, three rooms with their own crowds.

**Four panels** (`cells`): four blocks of 108 × 272 × 26 with gaps of 16, together 512 × 272 × 26;
`flat: true`, `view: [0, 0, 300]`, `across: 520`, `cut: 1`, `clear: 0`; wraps `[false, true, true]`;
a room for each block, `x => 54 - |x - middle|`. No kind of molecule is in two blocks, or what the
page measures of it would be a mixture. Make the blocks as deep as they
need. `flat` means that dragging moves the picture instead of turning it. If the
panels are deeper than about 40 nm, leave `flat` out.

## 2. Everything that one new scene touches

For a scene called `example`:

1. **`src/scenes/example.ts`**: the function above.
2. **`src/scenes/builders.ts`**: import it, and add it to `BUILDERS`.
3. **`src/scenes/index.ts`**: a `SceneSpec` in `ALL`, and its id in `HEADINGS`.

   ```ts
   {
     id: 'killer',
     name: 'A killer cell at work',
     line: 'It holds on to a cell with a virus in it, makes holes, and sends in the order to die.',
     view: [0.05, 0.14, 200],      // turned, tipped (radians), height in view (nm)
     across: 236,                  // width in view at first; every film needs it
     cut: 1,                       // 1 is no cut, 0.5 is half
     clear: 0.4,                   // how much of the crowd in front is left out
     crowd: 'a cell',
     promises: [['tReceptor', 14, 24], ['caspase', 14, 20]],  // molecule, least, most
     film: FILMS.killer!,
   }
   ```

   Reactions also have `group: 'biochem'`.
4. **`src/scenes/place-films.ts`**: the film, `{ seconds, poster, steps, tags }`.
   `steps` are `[from, 'Title.', 'One or two sentences.']`, from 0 on. Tags are
   `{ point, molecule, name, says: { 0: 'What it does in step 1' } }`. (Reactions keep their steps in
   `index.ts` and their tags in `tags.ts`. New ones may do as places do.)
5. **`src/scenes/texts.ts`**: `intro` (three or four paragraphs), `look` (`[molecule, text]`), `honest`.
6. **`src/molecules/molecules.ts`**: every new molecule: `id, name, kind, color, paint, parts?, mass?`. Its
   `text`, `shape` and `number?` go into **`src/molecules/molecule-texts.ts`**, which is only loaded when
   a card is opened. `shape` names the entry and the animal: “PDB 1BGY, from cow”.
7. **`scripts/shapes-more.ts`**: a job for each new shape; then `pnpm shapes <job>`.
8. **`src/learn/tour.ts`**: a step for every new *place* (not for reactions). **`src/learn/glossary.ts`**: new words.
9. **`scripts/make-pictures.ts`**: the id in `ALL`; `pnpm pictures example`; then import the `.webp`
   in **`src/ui/start/Start.tsx`** and add it to `PICTURES`.
10. **`docs/sources.md`**: a row for every number.
11. **Tests and counts:**
    - `tests/unit/film.test.ts`: the id in the list of places with a film, and endless ones in the
      list for “has no seam”.
    - `tests/e2e/app.spec.ts`: `PLACES`, the number of scenes and tour steps, and the numbers of
      visible rows in the test about headings, if you add to that heading.
    - `tests/e2e/fixtures.ts`: the number of all scenes.
    - Words: “thirty-six places” and “five reactions” in `README.md` and the last step of `tour.ts`.

## 3. What the tests enforce

- Every scene has the molecules it `promises`, within the limits.
- Every molecule has a text; every `[[word]]` is in the glossary; everything under `look` is there.
- After 30 steps, under 1 % of the swimmers overlap by more than 0.4 of a radius and none by 0.9.
  Everyone is in their room. If this fails, the room is too full or too narrow.
- Every film: steps in order from 0; all numbers real; as many poses at every moment.
- **Nothing moves faster than 1.2 widths of the first view (`across`) in a second.** A piece that must
  jump goes to size 0 first.
- **Two to five name tags at every moment** from 0.02 to 0.94 of the loop, each on something that is there,
  and each seen in every step it has words for. Plan the tags with the film, not after it.
- Endless films have no seam.
- The tour reaches every place.
- The first page needs **under 100,000 bytes** of compressed JavaScript.
- Opening the app takes under 2 seconds.

## 4. Structures, and traps in them

### 4.1 Making a shape

`scripts/shapes-more.ts` gets tools: `plain(id, entry, grain, chains?)` for the easy ones,
`write(id, entry, residues, grain, {partOf, marks, keep, whole})`, `moved`, `only(entry, 'ABC')`,
`names(entry, /pattern/)`, `inMembrane(residues, up)`. `geometry.ts` has `superpose(from, to)`,
`screwOf(motion)` (the turn and rise from one piece to the next), `frame(origin, up, right)` and
`membraneOf`. `pdb.ts` has `fetchEntry(id, assembly = 1 | null)` and `fetchAtoms(id, keep)` for drugs.

- `grain` is kilodaltons in one ball: 1 to 3 where people look closely, 5 for something as large as the pore.
- `keep: true` keeps the origin. Use it when several shapes must fit into each other.
- `whole: true` keeps the balls inside. Use it for what is cut open.
- `marks` are numbers that the scene needs, such as where a tail begins or the rise of a filament.

**Many states of one machine** (Cas9 in `crispr.ts`): superpose all entries on one chain that they share,
write each with `keep: true`, put them at the same place, and fade from one to the next by size. Don’t
morph between them. Say in `honest` that the ways in between are not shown.

Then `pnpm shapes <job>`, with the name of the job, and `pnpm exec prettier --write src/molecules/shapes.json`.
Without a name, all shapes are made anew.

### 4.2 Traps found so far

All entries below were read with `scripts/pdb.ts` on 30 December 2026. Sizes are the longest, middle
and shortest extent.

| Entry | Trap |
|---|---|
| **1SVD** rubisco | assembly 1 holds only one large and one small chain (62 kDa). Use **6UEW**: the whole enzyme, 16 chains, 499 kDa, 12.6 × 12.6 × 11 nm |
| **2P4E** PCSK9 | assembly 1 holds only the cut-off first part (10 kDa). Use `fetchEntry('2P4E', null)`: 586 residues |
| **2HBS** sickle haemoglobin | assembly 1 is one tetramer. `null` gives two, 8 chains, which is the pair you need |
| **3CW1** U1 | `null` gives four copies. Use assembly 1 |
| **1HKC** hexokinase | assembly 1 is a pair. One enzyme is chain A |
| **1YFX** | **not** a phosphoglycerate mutase. Use **1YJX** |
| **9BDE** LDL with receptor | holds helpers from the experiment: chains H, L, B (maltose-binding protein) and N. Keep only A (apoB) and R (receptor) |
| **7Z8F** dynein | holds no microtubule, though its title speaks of one. 72 nm long |
| **5YVT**, **6KDF** IDH3 | two chains each. The enzyme is larger (eight chains, from general knowledge); build it from both, or show a pair and say so |
| **7S3H**, **7S4X** Cas9 | 7S3H is the straight, open state, with some 330 residues missing: the bent one is **7S36**. 7S4X has three letters that don’t fit: **7Z4J** fits, and was caught cutting |
| **1Z6T** Apaf-1 | ends at residue 586, so it has no place for cytochrome c. Use **3SFZ**, the whole arm, from mouse |
| **2OMF** and other barrels | `inMembrane` finds no clear answer for them, and laid a porin on its side. Look at it, and set the axis by hand |
| Tubulin | which end is up can’t be seen from a tube. The GTP in **3JAL** tells it |
| **2XCT** gyrase with ciprofloxacin | only the core, from *S. aureus* |

The last word on an entry is what you find when you read it. Print chains, names, masses and extents
for each before you use it.

## 5. How it should look and sound

- `neon` is what people see first, and only the hue of a colour survives there. Two things that must be
  told apart need hues well apart, or a clear difference in shape.
- What the scene is about gets the warmest or brightest colour. The crowd gets quieter ones.
- DNA, RNA, ribosomes, actin, tubulin, lipids and ATP synthase have colours already. Use the same molecule
  again instead of making a second one.
- Small molecules are drawn several times too large where people would never find them otherwise. The
  card says so.
- Texts are for people who never had biology: short sentences, plain words, no exclamation marks. A
  term is explained by a link, `[[ribosome]]`, which must exist in `src/learn/glossary.ts`.

## 6. When a scene is done

- [ ] `pnpm check` and `pnpm test:e2e` pass, with the limits of section 3 untouched
- [ ] every place on the list in section 2 has been done, the picture for the first page included
- [ ] somebody looked at it: in several styles, at every step of the film, on a wide screen and on a phone
- [ ] no part goes through another where one would see it, nothing jumps, and the loop closes
- [ ] a person who never had biology could say what happens, from the steps alone
- [ ] it is within the budgets of section 1.4, and moves smoothly
- [ ] `docs/sources.md` has every number, and says which papers were really read
- [ ] `honest` names what was made up, left out and moved closer together
