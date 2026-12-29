# Mesoscale

What it is like inside a cell: thousands of molecules in their real shapes and sizes, as crowded as in life, moving as they do in water. For undergraduates, and for people who never had biology.

It is a sister of Heme (one protein, atom by atom) and Halite (crystals), and looks like them. It is a rebuild of the older page at sci.s8njee.com/mesoscale, which is still up. What was wrong there, and what was done about it, is in [plan.md](plan.md).

## Twenty-nine places

Inside a bacterium, a whole bacterium cut across, four crowds side by side, the wall of a bacterium, the two kinds of wall that bacteria have and which antibiotics get past each, how a bacterium resists two of them, from gene to protein, three ribosomes that read one message, a mitochondrion cut open, the fold of a mitochondrion, inside a leaf, tracks in a cell, where two nerve cells meet, the gate of the nucleus, a coronavirus cut open, how an mRNA vaccine works, how the immune system learns from it, inside a beating heart, a beating hair cut across, a virus that lands on a bacterium, the discs that catch light in your eye, a bubble in a cage, the inside of a red blood cell, the front edge of a crawling cell, a chromosome that is pulled apart, a gene on which ribosomes are made, the motor of a bacterium’s tail, DNA that is copied, and a killer cell at work.

They stand under seven headings with the reactions last. `HEADINGS` in `src/scenes/index.ts` says what stands where, and in which order.

The cut is the odd one out: a whole cell in a slice 24 nm thick, seen face on and standing still, which you move about and zoom like a map. `slab.ts` builds it, and `flat` in its `SceneSpec` turns dragging from turning into moving.

All but the two bacterium blocks, the cut and the coronavirus move by themselves, each in a loop: motors walk, the message crosses the gap between two nerve cells, a protein is brought into the nucleus. `motion.ts` in `src/scenes` says what moves and how long a loop is, `place-films.ts` has the steps and the name tags, and `spots.ts` says which ball of which copy each tag points at.

## Four reactions

Under **Biochem**, the last heading: the swinging arms of pyruvate dehydrogenase, a fat that grows on fatty acid synthase, the proteasome taking a protein apart, and blood that clots. Each is a loop of numbered steps, with name tags that follow the molecules and say what they are doing (`src/scenes/tags.ts`). The stops come from structures where there are any; the ways in between and the timing were made up, and the page says so.

## Run it

```bash
pnpm install
pnpm dev          # http://localhost:5176
pnpm check        # types, lint, format and unit tests
pnpm test:e2e     # builds it, and tries it in a browser
pnpm build        # into dist/, with relative addresses, so it works in any folder
```

It needs a browser with WebGPU.

## Where the jostling is worked out

Every molecule takes a step of 0.5 ns: it drifts and turns at random as far as Stokes and Einstein
say, and whatever then overlaps is pushed apart. The same step is written twice, once for the
processor (`src/sim/world.ts`, in a worker) and once for the graphics card
(`src/sim/card-kernels.ts`, in WGSL). The worker still builds every scene and scatters the molecules;
once it has, the card takes over the stepping and writes straight into the places the drawing
already reads, so nothing is copied back and forth. The places are read back once a frame, which is
only so that the pointer knows what it rests on.

A room — the inside of a mitochondrion, the gap between two membranes — is a piece of arithmetic on
the processor, which a card can't run. Each one is written onto a grid of distances beforehand
(`src/sim/field.ts`), 2 nm apart, and the kernel reads across it. Before a scene is handed over, the
grid is tried against the room at twenty thousand places: if a single one lands on the wrong side of
a wall, that scene keeps its jostling on the processor. Four of the thirty-three do, because their
rooms jump from one value to another where no grid can follow. Nobody is told which is which, since
both take the same step; the difference is only how many steps fit in a second.

On this machine, one step of the cut (27,000 molecules that move) takes about 26 ms on the processor
and under 3 ms on the card, so the cut keeps the clock at the speed asked at every setting instead of
falling ten times behind. The two were compared by what they do, not by what they should do: the
molecules sit as deep in their rooms as before, overlap no more (0.0001 of a radius on the average
against 0.001), and the diffusion the page measures agrees within its own error.

## How it is put together

| Folder | What it does |
|---|---|
| `src/sim` | Moves balls about in water, lets them bump, and measures how fast they spread, on the processor or on the card. Knows nothing else of the app |
| `src/molecules` | What each molecule is, and its shape |
| `src/scenes` | Builds the twenty-nine places and the four reactions. `motion.ts` moves what is in a place, and `film.ts` the pieces of a reaction along their ways |
| `src/worker` | Builds the scenes and scatters them apart from the page, and steps them where the card can't |
| `src/engine` | Draws balls with WebGPU. Knows nothing else of the app |
| `src/state` | Settings, undo, links, pictures |
| `src/ui`, `src/learn` | The page and its texts |

`pnpm shapes` makes `src/molecules/shapes.json` from the Protein Data Bank. It downloads the entries, works the shapes out and keeps only those. `pnpm pictures` makes the pictures of the first page while `pnpm dev` runs; `pnpm pictures synapse` makes one of them anew.

Where the numbers come from, and what is simplified, is in [docs/sources.md](docs/sources.md).

## Publishing

Mesoscale is at https://mesoscale.mk7s.dev, the Cloudflare Worker `mesoscale`, which only serves the files in `dist/` (`wrangler.jsonc`). Its workers.dev address is turned off. Run all checks, then `pnpm build` and `wrangler deploy`. Heme and Halite are Pages projects; this one is not, because the account is at its limit of 100 Pages projects (27 December 2026).

Someone who comes without a link sees the nuclear pore in the neon style (`FIRST_PLACE` in `src/state/app.ts`, `START` in `src/state/record.ts`).
