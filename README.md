<div align="center">

# bio

**Interactive biology for the browser — real structures, real scale, nothing to install.**

[![Heme](https://img.shields.io/badge/Heme-heme--3mu.pages.dev-e5484d?logo=cloudflarepages&logoColor=white)](https://heme-3mu.pages.dev)
[![Mesoscale](https://img.shields.io/badge/Mesoscale-mesoscale.mk7s.dev-4a9ff0?logo=cloudflarepages&logoColor=white)](https://mesoscale.mk7s.dev)
[![Halite](https://img.shields.io/badge/Halite-halite--2ur.pages.dev-5b9dff?logo=cloudflarepages&logoColor=white)](https://halite-2ur.pages.dev)
[![Tomo](https://img.shields.io/badge/Tomo-scans.mk7s.dev-f0a94e?logo=cloudflare&logoColor=white)](https://scans.mk7s.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-6-3178c6?logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![SolidJS](https://img.shields.io/badge/SolidJS-2-2c4f7c?logo=solid&logoColor=white)](https://www.solidjs.com)
[![WebGPU](https://img.shields.io/badge/WebGPU-enabled-8a63d2)](https://www.w3.org/TR/webgpu/)
[![Licence: MIT](https://img.shields.io/badge/licence-MIT-8a8a8a)](LICENSE)

</div>

Four web applications that show nature at scales people rarely get to see properly: one protein
atom by atom, the crowd of molecules that fills a living cell, bodies, brains and a spine as a
scanner saw them, and the crystals that salt, ice and diamond are made of. All run entirely in the browser — no install, no account, and files you open
never leave your computer. They share a visual language, so moving between them feels like turning a
dial on the same microscope rather than opening a different program.

They are built for undergraduates and for people who never studied biology or chemistry, and they are careful
about the difference between what was measured and what was drawn in. Every page says which is
which.

## The projects

| | What it is | Live | Source |
|---|---|---|---|
| **Heme** | A protein viewer with PyMOL's command language, selections, structure analysis and figure export. Takes a student from "I have a PDB ID" to a figure for a lab report. | [heme-3mu.pages.dev](https://heme-3mu.pages.dev) | [`heme/`](heme) (submodule → [s4njee/heme](https://github.com/s4njee/heme)) |
| **Mesoscale** | Thirty-six places inside cells and five biochemical reactions, drawn at true scale and true crowding, most of them moving. | [mesoscale.mk7s.dev](https://mesoscale.mk7s.dev) | [`mesoscale/`](mesoscale) |
| **Halite** | How the atoms are arranged in salt, diamond, ice and 39 other crystals and materials, with their neighbours, packing, planes and X-ray patterns. | [halite-2ur.pages.dev](https://halite-2ur.pages.dev) | [`halite/`](halite) |
| **Tomo** | A torso, a brain and its arteries, one person’s nerve fibres, a spine, its nerve roots and two pairs of lungs from real CT and MRI scans, to peel, pull apart and cut. | [scans.mk7s.dev](https://scans.mk7s.dev) | [`tomo/`](tomo) |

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

### Halite

See why a grain of salt is a cube, why ice floats, and how diamond and graphite can both be carbon. Halite
draws 41 crystals and a piece of glass atom by atom, and you can open your own CIF files too. Grow a
crystal cell by cell, count neighbours, stack layers, cut planes and work out the X-ray pattern.
Every number is calculated from the structure, and [its method](halite/docs/methods.md) is written
down.

### Tomo

Real scans to turn, peel layer by layer, pull apart and cut: a woman's torso from a CT, a donated
brain from an MRI that took about a hundred hours, the nerve fibres measured in one living person,
with the places where they cross, a man's lower spine with every projection of its vertebrae, the
roots at the end of a volunteer's spinal cord, two patients' lungs side by side, and the arteries
of a living man's brain with the way the blood takes through them. An eighth, a beating heart from an
MRI film, isn't on the site, but it is in the source and shows when you run it yourself.
The shapes come from the scans and not from drawings, and a cut always shows the scan behind them.
The brain can be turned to glass, which lights up its main nerve fibres. Those are an average of 39
other people, fitted to the same shape. For learning, not for diagnosis: which lungs are called
clearer and which ill, and the names of the arteries, were chosen by AI and not checked by a doctor.
[Its README](tomo/README.md) tells in detail how the brain was made, and how sure each thing is.

## Running them

All are Node projects using [pnpm](https://pnpm.io). Node ≥ 22.12, and for Heme, Mesoscale and Halite a
browser with WebGPU. Tomo runs on WebGL.

```bash
git clone --recurse-submodules https://github.com/s4njee/bio.git
cd bio
```

If you have already cloned without `--recurse-submodules`:

```bash
git submodule update --init --recursive
```

Then, in `heme/`, `mesoscale/`, `halite/` or `tomo/`:

```bash
pnpm install
pnpm dev     # a local server
pnpm check   # types, lint, format and unit tests
pnpm test:e2e
pnpm build   # into dist/
```

Each project's own README has its ports, commands and layout.

## Data and credits

None of the projects invents the shapes it shows. They are built from public data, and each page
names its sources:

- **[RCSB Protein Data Bank](https://www.rcsb.org)** — structures are released into the public
  domain under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). `src/molecules/shapes.json`
  in Mesoscale holds shapes worked out from PDB entries; each is credited on the card of its
  molecule.
- **[EMDB](https://www.ebi.ac.uk/emdb/)** — electron microscopy maps, for the shapes that have no
  atomic structure.
- **Scans in Tomo** — the torso is person s1369 of the
  [TotalSegmentator dataset](https://zenodo.org/records/10047263) by Jakob Wasserthal, University
  Hospital Basel ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)). The brain is
  [OpenNeuro ds002179](https://openneuro.org/datasets/ds002179) by Edlow and others (CC0). Its nerve
  fibres are from the [atlas](https://zenodo.org/records/7308510) of Chauvel, Herlin, Uszynski and
  Poupon (CC BY 4.0). The heart is from the
  [Sunnybrook Cardiac Data](https://www.cardiacatlas.org/sunnybrook-cardiac-data/) (CC0). The
  spine is patient 5 of [SPIDER](https://zenodo.org/records/10159290) by van der Graaf and others (CC
  BY 4.0). The nerve roots are volunteer 4 of the
  [lumbosacral set](https://doi.org/10.6084/m9.figshare.c.7372564) of Fudan University by Liu, Zhang
  and others (CC BY 4.0, by the dataset's own description file). The lungs are persons 4 and 19 of
  [AeroPath](https://zenodo.org/records/10069289) by Støverud, Bouget and others (CC BY 4.0). The
  arteries are from [OpenNeuro ds003563](https://openneuro.org/datasets/ds003563) by Lüsebrink and
  others (CC0). The nerve fibres measured in one person are from
  [OpenNeuro ds004666](https://openneuro.org/datasets/ds004666) (CC0). All were changed, as Tomo's
  README describes.
- **[Crystallography Open Database](https://www.crystallography.net/cod/)** — 40 of Halite's 42
  structures, in the public domain. Zeolite A is from the
  [Database of Zeolite Structures](https://www.iza-structure.org/databases/), and the glass is a
  computer model. That zeolite and a table of bond strengths are not free for commercial use, as
  [Halite's README](halite/README.md#credits) explains.
- Full lists for Heme, Mesoscale and Halite, with the licence of every third-party component, are in
  their `public/licenses.txt` and `docs/`.

Where a shape, a movement or a timing was invented because no measurement exists, the page says so
in its own words. That rule is not negotiable in any of the projects.

## Licence

[MIT](LICENSE) for the code. Data keeps the licence of its source, as listed above. The
fonts and icons under `design-system/` carry their own licences, which are included beside them.
