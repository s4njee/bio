<div align="center">

# bio

**Interactive biology for the browser — real structures, real scale, nothing to install.**

[![Heme](https://img.shields.io/badge/Heme-heme--3mu.pages.dev-e5484d?logo=cloudflarepages&logoColor=white)](https://heme-3mu.pages.dev)
[![Mesoscale](https://img.shields.io/badge/Mesoscale-mesoscale.mk7s.dev-4a9ff0?logo=cloudflarepages&logoColor=white)](https://mesoscale.mk7s.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-6-3178c6?logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![SolidJS](https://img.shields.io/badge/SolidJS-2-2c4f7c?logo=solid&logoColor=white)](https://www.solidjs.com)
[![WebGPU](https://img.shields.io/badge/WebGPU-enabled-8a63d2)](https://www.w3.org/TR/webgpu/)
[![Licence: MIT](https://img.shields.io/badge/licence-MIT-8a8a8a)](LICENSE)

</div>

Two web applications that show molecular biology at scales people rarely get to see properly: one
protein atom by atom, and the crowd of molecules that fills a living cell. Both run entirely in the
browser — no install, no account, and files you open never leave your computer. They share a visual
language, so moving between them feels like turning a dial on the same microscope rather than
opening a different program.

They are built for undergraduates and for people who never studied biology, and they are careful
about the difference between what was measured and what was drawn in. Every page says which is
which.

## The projects

| | What it is | Live | Source |
|---|---|---|---|
| **Heme** | A protein viewer with PyMOL's command language, selections, structure analysis and figure export. Takes a student from "I have a PDB ID" to a figure for a lab report. | [heme-3mu.pages.dev](https://heme-3mu.pages.dev) | [`heme/`](heme) (submodule → [s4njee/heme](https://github.com/s4njee/heme)) |
| **Mesoscale** | Twenty-nine places inside cells and four biochemical reactions, drawn at true scale and true crowding, most of them moving. | [mesoscale.mk7s.dev](https://mesoscale.mk7s.dev) | [`mesoscale/`](mesoscale) |

### Heme

A protein viewer for the web. It reads structures from the PDB or from your own files, draws them
as cartoons, sticks, surfaces and densities, and is driven either by its interface or by typed
commands. The selection language is PyMOL's — `within 4 of chain A`, `byres`, `polymer and not
solvent` — reimplemented rather than approximated. It can measure distances and angles, find
contacts and hydrogen bonds, mutate residues, colour by electrostatic potential, compare
structures, and export publication-ready figures. Built on [Mol\*](https://molstar.org), with a
second, in-house WebGPU renderer behind a setting.

### Mesoscale

What it is actually like inside a cell. Each place holds thousands of molecules in their real
shapes, at their real sizes, packed as densely as they are in life: inside a bacterium, the gate of
the nucleus, a mitochondrion cut open, a coronavirus, the discs that catch light in your eye, a
chromosome being pulled apart. Most of them move, each in a loop, with labels that follow the
molecules and say what they are doing. The shapes come from the Protein Data Bank and the EMDB;
where a structure does not exist, the page says so.

## Running them

Both are Node projects using [pnpm](https://pnpm.io). Node ≥ 22.12 and a browser with WebGPU.

```bash
git clone --recurse-submodules https://github.com/s4njee/bio.git
cd bio
```

If you have already cloned without `--recurse-submodules`:

```bash
git submodule update --init --recursive
```

Then, in either `heme/` or `mesoscale/`:

```bash
pnpm install
pnpm dev     # a local server
pnpm check   # types, lint, format and unit tests
pnpm test:e2e
pnpm build   # into dist/
```

Each project's own README has its ports, commands and layout.

## Structure data and credits

Neither project invents molecular shapes. They are built from public structural data, and each page
names its sources:

- **[RCSB Protein Data Bank](https://www.rcsb.org)** — structures are released into the public
  domain under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). `public/shapes.json`
  in Mesoscale holds shapes worked out from PDB entries; each is credited on the card of its
  molecule.
- **[EMDB](https://www.ebi.ac.uk/emdb/)** — electron microscopy maps, for the shapes that have no
  atomic structure.
- Full lists, with the licence of every third-party component, are in each project's
  `public/licenses.txt` and `docs/`.

Where a shape, a movement or a timing was invented because no measurement exists, the page says so
in its own words. That rule is not negotiable in either project.

## Licence

[MIT](LICENSE) for the code. Structural data keeps the licence of its source, as listed above. The
fonts and icons under `design-system/` carry their own licences, which are included beside them.
