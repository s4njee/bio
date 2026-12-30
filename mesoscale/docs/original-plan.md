# Mesoscale — a web viewer for the crowded inside of cells

A rebuild of [the Mesoscale page](https://sci.s8njee.com/mesoscale/) in the look of Heme and Halite. It shows pieces of cells at the scale between a single protein and a whole cell: tens to hundreds of nanometres, thousands of molecules, all in the right sizes, shapes and numbers, and all jostling.

Heme shows one protein. Halite shows a crystal. Mesoscale shows what it is like where proteins live.

Status on 27 December 2026: built and published, except short films (E7-S3) and trying real devices (E8-S5). The old page is still up.

---

## 1. Product goals

**Primary user:** an undergraduate in cell biology or biochemistry who knows ribosomes and ATP synthase as separate textbook drawings, and has no feeling for how big, how many and how close together they are.

**Equally important: someone with no biology at all**, who followed a link because the picture is beautiful. Nothing on the first screens may need a word they don't know.

**What "done well" looks like**

1. Pick a place in a cell from pictures and see it, moving, in under 2 seconds on a laptop.
2. Every molecule has its real shape, from a published structure, at one scale. Click one and learn what it is and does, and open it in Heme if Heme has it.
3. Numbers are real, or say that they aren't: how many of each, how crowded, how fast.
4. The diffusion experiment works: thin the crowd out, and see molecules get about faster, in real units, checked against theory.
5. A view can be shared as a link and comes back as it was. No account, no server.

**Non-goals (v1)**

- Molecular dynamics, forces or chemistry. Molecules move at random and bump; nothing binds or reacts.
- Atoms. Shapes are rounded off to about half a nanometre. Atoms are Heme's job.
- Whole cells. A scene is a cut-out.
- Loading the user's own models.

---

## 2. What the live page does today

Its source folder is empty on this machine, so this comes from the published code, read in full, and from using the page.

### To keep

Six scenes, turning and zooming, picking out one kind of molecule, a crowding slider, random motion with a diffusion plot, Goodsell-style flat colour with ink outlines on paper, two other colour schemes, saving a picture, and Escape to go back to the portfolio.

### To fix

| # | Fault | What was found | Story |
|---|-------|----------------|-------|
| F1 | **The diffusion reading is wrong everywhere** | The exponent α reads 1.40 in all six scenes and is called "Normal". Normal diffusion is α = 1. The code gives each molecule a velocity that lasts 0.25 s, so it coasts instead of diffusing, and then cuts the fitted α off at 1.40. | E2-S1, E2-S4 |
| F2 | **The diffusion coefficient reads 0.0 µm²/s** | Motion is slowed about 40 million times for the screen, and the reading isn't converted back. The slowing isn't mentioned. | E2-S2 |
| F3 | **It often measures something that can't move** | In four of six scenes the followed molecule is a part of a membrane or a fibre (OmpF, ATP synthase, tubulin, the pore's frame), held in place by a spring. | E2-S4 |
| F4 | **"32 % (Physiological)" in every scene** | Measured from the scenes themselves, spheres fill 38, 13, 7, 6, 12 and 5 % of the space. | E2-S5 |
| F5 | **The crowding slider removes the smallest first** | Molecules are hidden in the order in which they were placed, which is by size. At low settings only ribosomes are left. | E2-S5 |
| F6 | **Far too many of some molecules** | 1,361 EF-Tu in this volume would be 800,000 in a cubic micrometre. Published counts are 60,000 to 90,000 per cell. tRNA is about ten times too many as well. | E3-S1 |
| F7 | **Promised molecules are missing** | Placing fails without a word when things overlap. The "polysome" scene has no polysome ribosome at all; 2 of 4 polymerases, 1 of 3 kinesins and 1 of 8 importins are left. | E3-S8 |
| F8 | **Sizes and shapes of the places** | The nuclear pore is 64 nm wide (really about 120). The two membranes of the bacterium are 56 nm apart (really 20 to 25). The crista is a gentle bump, although its tight fold is the point of the scene. | E3-S2 to S6 |
| F9 | **Bacterial molecules in animal cells** | 70S ribosomes, GroEL and EF-Tu fill the microtubule and nuclear pore scenes. | E3-S5, E3-S6 |
| F10 | **Shapes** | Spheres, or a few hand-placed blobs. GroEL gets three rings of seven; a ribosome has 8 blobs. | E1 |
| F11 | **The first scene is packed for a box of 240 × 170 nm and moved in one of 200 × 160 nm** | What sticks out is pushed against the walls at the start. | E2-S3 |
| F12 | **The panel hides the picture**, names are cut off ("Phosphofru…"), and on a phone it covers nearly everything | Seen at 1440 × 900 and 375 × 812. | E5, E8-S1 |
| F13 | "High-res" pictures have the size of the window. No undo, links, keyboard control or help. | | E5, E7 |

---

## 3. Key decisions

| # | Decision | Choice | Why | Alternative considered |
|---|----------|--------|-----|------------------------|
| D1 | Renderer | **Our own, WebGPU**, grown from Halite's: camera, controls, shading, outlines, contact shadows | Halite's draws each ball from its own record. Here thousands of molecules share a few shapes, so the graphics card keeps each shape once and gets only places and turns. | three.js, as today: works, but shares nothing with the family. |
| D2 | App | **SolidJS 2, TypeScript, Vite**, client only, static hosting | As its sisters. | — |
| D3 | Shapes | **Real structures from the Protein Data Bank, rounded off** to balls of about half a nanometre by a script, and shipped as small files with their entry ids | Shape is what makes a crowd readable. Atoms would be hundreds of megabytes and invisible at this scale. | Spheres (today); smooth surfaces (many triangles, harder to outline). |
| D4 | Motion | **Brownian dynamics in real units.** Each step is 0.5 ns: a random move and turn whose size follows from Stokes–Einstein, then molecules that overlap bounce apart by twice the overlap (after Heyes and Melrose's method for hard spheres). | It can be checked: alone in water, a molecule must get exactly the textbook coefficient. | Velocities with memory (today): gives wrong diffusion by construction. |
| D5 | Honesty about time | **The screen says how much slower it is**: 30 ns pass in a second at the normal pace, 33 million times slower than in life | It is the most surprising fact on the page. | Hiding it. |
| D6 | Where it runs | **Building and moving a scene happen in a worker** | The page never stutters. | On the page. |
| D7 | Numbers of molecules | **From published counts and masses.** Where no source was found it says "rough". Thousands of rarer proteins are stood in for by a few real shapes, named as such. | F6. | Made-up abundances. |
| D8 | State | **One small record** (scene, crowding, what is picked out, look, view), changed only through named actions. Undo keeps old records; a link holds the current one. | Unlike a crystal, a scene has few settings, so a log of commands is more than it needs. | Halite's command log. |
| D9 | Look | **The xxplorer design system** with the family's layout. Amber accent and a faint warm tint. | Heme is red, Halite blue, Orgo violet. Gold is also the live page's accent. | — |
| D10 | Picture style | **Neon by default** (the user's choice), with *Dark*, *Painting* (cream paper, flat colour, ink) and *Grey* (only what is picked out has colour) one click away | Strong colours on near-black. | Dark or painting by default. |
| D11 | Sharing code | **Copy now, extract later**, as Halite did | Four apps make a shared package worth thinking about, but not in the middle of a rebuild. | — |

---

## 4. Architecture

```
┌───────────────────── UI (SolidJS 2) ─────────────────────┐
│  Start gallery · sidebar · viewport · inspector · tours  │
└───────┬───────────────────────────────────────▲──────────┘
        │ actions                               │ signals
  ┌─────▼──────┐   open, crowd, run    ┌────────┴────────┐
  │   state/   │──────────────────────▶│   worker        │
  │ undo, link │◀──────────────────────│ scenes/ + sim/  │
  └─────┬──────┘  places, measurements └─────────────────┘
        │ look, view, what is picked out
  ┌─────▼──────────────────┐
  │  engine/ (WebGPU)      │  shapes once, molecules many times
  └────────────────────────┘
  shapes/: made from PDB entries by scripts/make-shapes.ts
```

```
src/
  sim/        Random motion, bumping, walls, measuring. Pure; tested in Node
  scenes/     The thirty-six places and five reactions: what is where, how many, and the walls
  molecules/  What each molecule is: name, mass, source, plain text
  engine/     The renderer. Knows no biology
  worker/     Runs scenes and sim off the page
  state/      The record, actions, undo, links
  ui/         Shell, gallery, sidebar, viewport, inspector, dialogs, theme
  learn/      Glossary and tours
src/molecules/shapes.json  All shapes
scripts/      make-shapes.ts, make-pictures.ts, offline.ts
```

Lint rules keep `sim/` free of everything else, and `engine/` free of the app.

### What Halite and Heme already give

| Comes over | New here |
|---|---|
| Design system, shell, buttons, menus, tabs, dialogs, word notes | Shapes from the PDB |
| Camera, mouse, touch and trackpad control | Drawing shapes by the thousand, cutting away the front |
| Shading, contact shadows, outlines | Outlines by molecule, paper and ink |
| Tour player, start gallery, phone layout | Motion, bumping and measuring in a worker |
| Offline use, tests, lint rules, deploy steps | Six scenes and their texts |

### Look and feel

Near-black window, 240 px sidebar, one rounded main panel (toolbar, picture, status bar) and an inspector on the right, as in Heme and Halite.

- **The start screen is a gallery of thirty-six places and five reactions**, each with a picture made by the app itself.
- **The sidebar lists the molecules in the scene** with full names, counts and colours. A click picks one kind out, the eye hides it.
- **The inspector has four tabs:** *Intro* (what you are looking at), *Molecule* (the one you clicked), *Crowding* (slider, measurement) and *Learn* (tour, words, sources).
- **A scale bar and the time scale are always on the picture.**
- Phones: the picture on top, the inspector as a sheet below, the list as a drawer.

---

## 5. Milestones

| Milestone | Theme | Epics | Exit test |
|-----------|-------|-------|-----------|
| **M0** | Shapes and motion | 0, 1, 2 | A lone molecule diffuses at the textbook speed within 5 %; every shape's volume agrees with its mass |
| **M1** | The places | 3, 4 | Every scene opens with everything its text promises, and turns smoothly |
| **M2** | The app | 5, 6 | Someone opens a scene, clicks a molecule, reads what it is, thins the crowd and sees α and D change |
| **M3** | Teach and share | 7, 8 | A link brings a view back; tours run; it works on a phone |

**P0** required, **P1** expected in v1, **P2** stretch. **S** ≤ 2 days, **M** ≤ 1 week for a person.

---

## 6. Epics and stories

### Epic 0 — Foundation

- [x] **E0-S1** (P0, S) Scaffold with Halite's tooling: types, lint with boundaries, format, unit and browser tests.
- [x] **E0-S2** (P0, S) Design system with an amber accent; shell with sidebar, panel, toolbar and status bar.
- [x] **E0-S3** (P0, S) Load the renderer on demand; a clear message where there is no WebGPU.

### Epic 1 — Real shapes

- [x] **E1-S1** (P0, M) A script reads each PDB entry's biological assembly and rounds it off to balls, keeping which chain and whether it is protein or nucleic acid.
- [x] **E1-S2** (P0, S) For each shape: volume, the radius it bumps with, the radius it diffuses with. Checked against its mass.
- [x] **E1-S3** (P0, S) Shapes that no entry has, from published dimensions: lipids, DNA, RNA, loose protein chains.
- [x] **E1-S4** (P0, S) All shapes together below 1 MB compressed. Every one names its entry.

### Epic 2 — Motion and measuring

- [x] **E2-S1** (P0, M) Brownian steps for places and turns, in nanometres and nanoseconds. *Test: a dilute box gives Stokes–Einstein within 5 % and α = 1.* (F1)
- [x] **E2-S2** (P0, S) Every reading in real units; the time scale is on screen. (F2)
- [x] **E2-S3** (P0, M) Bumping between different sizes, with fixed things and with walls. Sides wrap round, and distances are measured as if they didn't. *Tests: no deep overlaps; nothing leaves its compartment.* (F11)
- [x] **E2-S4** (P0, M) **The experiment:** mean squared displacement over all molecules of one kind, not over one. Only kinds that move freely can be measured. α and D come with their uncertainty, and nothing is shown until there is enough data. (F1, F3)
- [x] **E2-S5** (P0, S) **Crowding** in percent of volume, measured from the shapes, with a mark at a real cell's value. Thinning out takes away all kinds alike. (F4, F5)
- [x] **E2-S6** (P1, S) A line for "alone in water" in the plot, and a plain sentence that says what the comparison means.
- [x] **E2-S7** (P1, S) Say what is left out: molecules in cells also stick, and drag water along. Real ones are about ten times slower than in water; bumping explains only part.

### Epic 3 — Thirty-one places

- [x] **E3-S1** (P0, M) **Inside a bacterium.** Counts from published numbers. (F6)
- [x] **E3-S2** (P0, M) **The wall of a bacterium.** Two membranes at their real distance, the thin cell wall between them, everything the right way up. (F8)
- [x] **E3-S3** (P0, M) **From gene to protein.** DNA as a double helix, polymerase, and RNA with a queue of ribosomes that really is there. (F7)
- [x] **E3-S4** (P0, M) **The fold of a mitochondrion.** A tightly curved crista with rows of ATP synthase pairs along its edge. (F8)
- [x] **E3-S5** (P0, M) **Tracks in a cell.** Microtubule with 13 strands, actin, kinesin with a vesicle, among molecules of an animal cell. (F9)
- [x] **E3-S6** (P0, M) **The gate of the nucleus.** The human pore at its real size, with loose chains in the channel, chromatin below and 80S ribosomes above. (F8, F9)
- [x] **E3-S9** (P0, M) **A mitochondrion, cut open.** The whole organelle at 210 nm, with both skins, six folds and rows of ATP synthase pairs along every rim.
- [x] **E3-S10** (P0, M) **Inside a leaf.** A stack of thylakoids with photosystems at their measured density, sheets leading off it, and an oil drop.
- [x] **E3-S11** (P0, M) **Where two nerve cells meet.** Bubbles of messenger, one opening into the gap, and receptors on the other side.
- [x] **E3-S12** (P0, M) **A coronavirus, cut open.** A whole virion at its measured width, spikes on bendy stalks, the skin packed with M, bundles of the genome inside, and antibodies on a few spikes.
- [x] **E3-S13** (P0, M) **Inside a beating heart.** Thick and thin threads of a human heart in their honeycomb, cut back like a cable, with a third of the heads pulling.
- [x] **E3-S14** (P0, M) **A beating hair, cut across.** Nine double tubes with all of their motors and spokes around the pair in the middle, out of a skin that is cut back.
- [x] **E3-S15** (P0, M) **A virus lands on a bacterium.** Phage T4 before and after its sheath contracts, the second one cut open with its DNA on the way in.
- [x] **E3-S16** (P0, M) **Where your eye catches light.** The edges of seven discs of a rod, cut back like stairs, with their rims, bridges and one rhodopsin that has caught light.
- [x] **E3-S17** (P0, M) **A bubble in a cage.** A coated pit, a neck in its spiral of dynamin, and a free bubble in a whole cage of sixty clathrins.
- [x] **E3-S18** (P0, M) **Inside a red blood cell.** The net of spectrin, its knots and anchors on the skin, under haemoglobin at its real crowding.
- [x] **E3-S19** (P0, M) **One message, three ribosomes.** A gene is copied while ribosomes join the copy one after another, each with its own growing chain. *From the sister copy in `m2`.*
- [x] **E3-S20** (P0, L) **Fifteen places move by themselves**, in loops with steps and name tags on the same clock as the reactions. *The motions are from `m2`; the steps, the tags and the slower starts were added here.*
- [x] **E3-S21** (P1, M) **The front edge of a crawling cell.** A net of actin that grows at the skin and falls apart behind, in a loop without a seam.
- [x] **E3-S22** (P1, L) **Where a chromosome is pulled apart.** Tubes with curling ends, the arms that hold them, rings around both copies, and the scissors.
- [x] **E3-S23** (P1, L) **Where ribosomes are made.** One gene with machines all along it, each with its RNA, folded while it grows.
- [x] **E3-S24** (P1, L) **The motor of a bacterium’s tail,** next to the honeycomb of its nose, with the messenger that goes between them.
- [x] **E3-S25** (P1, L) **Where DNA is copied.** Spools come off in front and go on behind, on both new threads.
- [x] **E3-S26** (P1, L) **A killer cell at work.** The rings of perforin, cut open, and granzyme on its way through.
- [x] **E3-S27** (P1, S) The list is sorted under seven headings that fold. The one with the open place is open.
- [x] **E3-S7** (P0, S) A name, one line, an introduction, sources, and a good first view for each.
- [x] **E3-S8** (P0, S) *Test: every molecule that a scene's text names is in it, in the number meant.* (F7)

### Epic 3b — Biochem: reactions that move

- [x] **E3b-S1** (P0, M) A film for a scene: chosen pieces follow set ways in a loop, with numbered steps, a caption for each, and a clock apart from the drifting.
- [x] **E3b-S2** (P0, S) A section of its own in the sidebar and on the first page, after the places.
- [x] **E3b-S3** (P0, M) **Pyruvate dehydrogenase.** One arm goes from E1 to the core to E3 and back.
- [x] **E3b-S4** (P0, M) **Fatty acid synthase.** The shuttle goes round seven times, and a fat of 16 carbons is cut loose.
- [x] **E3b-S5** (P0, M) **The proteasome**, cut open. A tagged protein is caught, freed of its tag, pulled apart and cut up.
- [x] **E3b-S6** (P0, M) **Blood clotting.** Fibrinogen is cut, lines up by halves, gathers into a fibre and is tied.
- [x] **E3b-S9** (P0, M) **CRISPR.** Cas9 looks for the DNA of a virus, finds the password, pairs its guide letter by letter and cuts.
- [x] **E3b-S8** (P0, M) Name tags that follow the molecules and say what each is doing, step by step. A button and the key N hide them.
- [x] **E3b-S7** (P0, S) *Test: steps are in order, and nothing jumps or goes too fast to follow.*

### Epic 4 — Drawing

- [x] **E4-S1** (P0, M) Shapes drawn many times from shared data; only places are sent for each frame.
- [x] **E4-S2** (P0, S) A strong outline around each molecule, a light one between its parts, contact shadows, fading with distance.
- [x] **E4-S3** (P0, S) Four styles: dark, painting, grey, neon. *On 30 December 2026 microscope and depth were added, and a lamp and a close-up lens that can be switched on in any style. Both are on at first since the same day.*
- [x] **E4-S4** (P0, S) Picking a kind out leaves the rest as grey shapes. Hiding a kind.
- [x] **E4-S5** (P0, S) Cut away the front to look inside.
- [x] **E4-S6** (P0, S) Pointing names a molecule; clicking selects it.
- [x] **E4-S7** (P1, S) A finer picture whenever nothing moves.
- [x] **E4-S8** (P1, S) Trace of a followed molecule.

### Epic 5 — The app

- [x] **E5-S1** (P0, M) Start gallery; the name at the top left leads back to it.
- [x] **E5-S2** (P0, S) Sidebar with the molecules of the scene. (F12)
- [x] **E5-S3** (P0, S) Inspector: Intro, Molecule, Crowding.
- [x] **E5-S4** (P0, S) Run, pause and speed. Paused from the start when the system asks for less motion.
- [x] **E5-S5** (P0, S) Undo and redo; keyboard control; a list of the keys.
- [x] **E5-S6** (P0, S) Escape goes back one step at a time, as on the live page.

### Epic 6 — Learning

- [x] **E6-S1** (P0, M) A plain text for every molecule: what it is, what it does, how big, how many, where the shape is from.
- [x] **E6-S2** (P0, S) Words that explain themselves.
- [x] **E6-S3** (P1, M) A short tour. *One tour through all of the places, not one for each.*
- [x] **E6-S4** (P1, S) Links to Heme for a closer look at a molecule.
- [x] **E6-S5** (P1, S) A page on where every number comes from.

### Epic 7 — Sharing

- [x] **E7-S1** (P0, S) A link that brings the view back.
- [x] **E7-S2** (P0, S) Pictures up to 4K, with scale bar and caption. (F13)
- [ ] **E7-S3** (P2, M) Short films.

### Epic 8 — Quality

- [x] **E8-S1** (P0, S) Phone layout. (F12)
- [x] **E8-S2** (P0, S) Browser tests for each scene and the main path.
- [x] **E8-S3** (P1, S) Works offline after the first visit.
- [x] **E8-S4** (P1, S) Budgets: shell below 100 kB of compressed JavaScript; 60 frames a second in every scene on a recent laptop. *About 60 frames a second in all six on the machine it was built on, at 1280 × 800 and one pixel per point. The picture gets coarser by itself where that is too much. School laptops: E8-S5.*
- [ ] **E8-S5** (P1, S) Try it on real phones and a school laptop. *Needs the devices.*
- [x] **E8-S6** (P1, S) Publish. *Published on 27 December 2026 at its own address. The old page was not replaced.*

---

## 7. Sources for the numbers

| What | Value used | From |
|---|---|---|
| Macromolecules in the bacterial cytoplasm | 275 g/L; 19 to 27 % of the volume | [McGuffee and Elcock 2010](https://journals.plos.org/ploscompbiol/article?id=10.1371/journal.pcbi.1000694) |
| Proteins | about 3 million in a cubic micrometre | [BioNumbers](https://book.bionumbers.org/how-many-proteins-are-in-a-cell/) |
| EF-Tu | 60,000 to 90,000 per cell | [BioNumbers](https://book.bionumbers.org/what-are-the-most-abundant-proteins-in-a-cell/) |
| Ribosomes, tRNA | about 18,000 and 200,000 in a cubic micrometre | Our estimate from RNA being 20 % of 300 g/L of dry mass ([BioNumbers](https://book.bionumbers.org/what-is-the-macromolecular-composition-of-the-cell/)), with the usual split of about 80 % ribosomal and 15 % transfer RNA |
| Polymerase, GroEL and other counts | marked "rough" | No source read yet |
| Speed in cells | about 10 µm²/s for a small protein, 100 in water | [BioNumbers](https://book.bionumbers.org/what-are-the-time-scales-for-diffusion-in-cells/) |
| Membrane | about 4 nm thick | [BioNumbers](https://book.bionumbers.org/what-is-the-thickness-of-the-cell-membrane/) |
| Shapes | | Protein Data Bank, entry named with each molecule |

## 8. Risks

| Risk | What we do |
|---|---|
| Too many balls for phones and school laptops | Fewer lipids and coarser shapes there; measure in E8-S5 |
| Bumping as spheres, drawn as real shapes: long molecules can touch in the picture | Say so on the sources page. Better collision shapes only if it bothers people |
| A simulation looks more certain than it is | E2-S6, E2-S7, "rough" marks |
| The nuclear pore's entry is huge | The script keeps only what is needed; coarser balls |

## 9. Open questions

1. ~~Which style first~~ Decided on 27 December 2026: neon, and the nuclear pore is the first view for people who come without a link.
2. ~~Where it goes~~ Decided on 27 December 2026: its own address, https://mesoscale.mk7s.dev. The page at sci.s8njee.com/mesoscale stays for now.
3. **The accent:** amber, unless you want another.
