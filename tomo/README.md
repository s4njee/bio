# Tomo

Eight real scans to turn, peel, pull apart and cut: a torso from a CT, a brain from an MRI, a beating heart from an MRI film, the nerve fibres measured in one living person, a lower spine with every projection of its vertebrae, the nerve roots at the end of a spinal cord, the lungs of two people side by side, and the arteries of a living brain. Each is another person. For learning, not for diagnosis.

Seven are live at https://scans.mk7s.dev. The heart isn't on the site any more, but it is here, and `pnpm dev` shows it.

![The brain whole, without its outer layer, and with only the deep parts left](docs/pictures/brain-peeled.webp)

**Contents:** [What you can do](#what-you-can-do) · [Run it](#run-it) · [The brain](#the-brain) · [The nerve fibres](#the-nerve-fibres) · [How the brain is drawn](#how-the-brain-is-drawn) · [How sure each thing is](#how-sure-each-thing-is) · [Rebuild the brain](#rebuild-the-brain) · [The torso](#the-torso) · [The heart](#the-heart) · [One person’s fibres](#one-persons-fibres) · [The spine](#the-spine) · [The nerve roots](#the-nerve-roots) · [The lungs](#the-lungs) · [The arteries](#the-arteries) · [Where things are](#where-things-are) · [Licences](#licences)

## What you can do

- **Torso | Brain | Heart | Fibres | Spine | Roots | Lungs | Arteries** switches between the scans. Links have `scan=brain`, `scan=heart` and so on.
- **Peel** takes off layer after layer: eight in the torso, seven in the brain, three in the brain with measured fibres, four in the heart, where the muscle first turns to glass, five in the spine, four around the roots, four in the lungs, three around the arteries.
- **Light** makes the lamps warmer or cooler, from candlelight to an overcast sky. The middle is how the page was made to look.
- **Pull apart** moves the parts away from each other.
- **Cut** shows the scan itself, across, from the front or from the side, in shades that suit different parts. The slices of the CT can be added up to a plain X-ray picture.
- **Click** any part, in 3D or on a slice, to see what it is, how large it is and how bright.
- **One vertebra** alone, from T12 to L5, and that one pulled apart into body, arch and projections. Links have `bone=L3`.
- **Nerve fibres** turns the brain to glass and lights up its main bundles. In _Fibres_ the colour is the direction, or the bundle.
- **Where fibres cross** shows, spot by spot, what was measured, with a simple answer and a finer one.
- **The heart beats**, at half or real speed. It can be stopped with Space and gone through by hand.
- A tour for each scan, a word list and the sources are under _Learn_.

The address in the browser always holds the current view, also how the picture is turned, so any view can be sent to someone as a link.

## Run it

Node 22.12 or newer, and [pnpm](https://pnpm.io).

    pnpm install
    pnpm dev            # http://localhost:5194
    pnpm run check      # types, lint, format, unit tests
    pnpm test:e2e       # in a browser

The finished shapes and slices are in `public/`, so none of the scans have to be downloaded to run the page.

To publish: `pnpm build:site`, then `npx wrangler@4 deploy`. Only `dist/` goes out. `build:site` leaves out the scans that `NOT_ON_THE_SITE` in `vite.config.ts` names; `pnpm build` holds all eight.

## The brain

### The scan

The brain belonged to a woman of 58. She had no history of neurological disease, died of something else, and gave her brain to science. It was fixed in formalin and scanned outside the body by Brian Edlow and others, with a magnet of 7 tesla and a receiver of 31 channels built for the purpose. The scan took about 100 hours: 25 hours for each of four settings of the scanner (flip angles of 15, 20, 25 and 30 degrees). Its points are a tenth of a millimetre apart.

It is [OpenNeuro ds002179](https://openneuro.org/datasets/ds002179), under CC0, so anyone may use it for anything.

The dataset offers several versions of the same brain. Tomo uses `Synthesized_FLASH25_in_MNI_v2_500um.nii.gz`:

| Choice | Why |
|---|---|
| Half a millimetre between points, 74 MB | The version with every detail is 7.3 GB, and the one in between 1.2 GB. Half a millimetre still shows the cortex, which is 2 to 4 mm thick, and the file can be worked through in a minute. |
| The synthesized picture | The dataset computes it from the measurements at the different settings, instead of taking one of them as it is. How exactly wasn't found. |
| Already brought to the standard brain | Only so can a map of names be laid over it. |

**What the last choice costs.** The standard brain, made at the Montreal Neurological Institute (MNI), is an average with a size and shape of its own, and hers was stretched to match it. It exists in several versions, and the dataset's description doesn't say which one was used. So no volume on the page is exactly hers. All tissue together comes to 1,790 ml here, which is much more than most real brains have. The page says that the brain was stretched. Shapes and neighbours are right, sizes are only good for comparing parts with each other.

In this kind of picture grey matter is _brighter_ than white matter, the other way round than in many hospital scans. MRI has no fixed scale, so on the page her white matter is set to 100. On that scale the cortex lies at about 135, the pallidum at 82 and the liquid in the ventricles at 36.

### The idea: her shapes, someone else's names

The scan has no named parts. The obvious way out would have been to take a finished map of the standard brain and show its shapes. That was dropped, because laid over her scan the map fits only partly:

- the deep parts and the ventricles line up closely;
- the folds don't. Every brain folds in its own way, and stretching one into the outline of another doesn't change that.

So every _shape_ was worked out from her scan, by brightness, and the map only says which _name_ belongs where. The result: her folds run where they really ran, but a border between two named folds is only roughly right, because it comes from the map.

The names come from two label files for the standard brain MNI 2009c, from [TemplateFlow](https://www.templateflow.org/): one by FreeSurfer with the cortex and the deep parts, and one that divides the stem.

### From scan to shapes, step by step

All of this is in [`scripts/brain.py`](scripts/brain.py). A "point" below is one point of the scan, half a millimetre wide.

1. **Crop and carry over the names.** The scan is cut to the box around the brain, 312 × 386 × 322 points. The map has points 1 mm apart. Its names are first spread to where the map has none, with smoothed borders, because her folds stick out beyond the map's. This is done for the left cortex, the right cortex and the stem.

2. **Find the tissue.** After a light smoothing (0.6 points), everything brighter than 10.3 in the file's own units counts as tissue. The liquid lies at 8.3 and the darkest white matter, at the very back, at 11, so there is little room between them. Skins and loose vessels thinner than about 2 mm are removed.

3. **Open the closed grooves.** Many grooves of her brain are pressed shut and show only as a thin dark line. Without this step, two folds that merely touch would melt into one lump. A line counts if it is at least 13 % darker than what lies on both sides of it, and lies less than 3.5 mm below the surface, so white matter isn't mistaken for one. Of 2,136 such marks, only the 49 larger than 900 connected points were opened. The rest are mostly small vessels.

4. **Even out the brightness.** The receiver sees some places brighter than others. White matter ought to be equally bright everywhere, so a smooth field is fitted to it, in 25 rounds, and divided out. Then white matter lies at 1.07 and the cortex at 1.35. The line between them is drawn at 1.22.

5. **Split into five.** Left half, right half, the two halves of the cerebellum, and the stem. They are cut apart where the tissue between them is thinnest. The stem's lower end needed a mark of its own, because it runs further back than the map's.

6. **Find the white matter.** Darker than 1.22 and at least 2 mm below the surface. That second rule is needed because every edge towards liquid is blurred and dark, and would otherwise look like a thin white rind around the brain. It also means that **the cortex is never thinner than 2 mm here, by decision and not by measurement**.

7. **Find the deep parts.** Thalamus, caudate, putamen, pallidum, hippocampus, amygdala, accumbens and the area below the thalamus, on both sides. The map says where to start. From its core each part grows to the nearest change in her brightness, but at most 1.25 mm beyond the map's outline. So their size leans on the map more than anything else does.

8. **Find the rooms and the bridge.** The four ventricles are liquid in or near the map's ventricles (up to 3.5 mm away for the two large ones, 1 mm for the others). The bridge between the halves, the corpus callosum, is shown as a slab 7 mm wide at the middle. Its fibres go on into the white matter on both sides, but no brightness marks where the bridge ends.

9. **Name the cortex.** What is left of each half is cortex. It is divided into 34 folds a side by the spread names from step 1. Grey spots deeper inside than the map's cortex allows are blurred edges, and go to the white matter.

10. **Tidy up.** Points that belong to nobody go to their nearest neighbour within 2.5 mm. Loose crumbs are removed.

The result is **98 parts**:

| | Parts | Volume here |
|---|---|---|
| Cortex, 34 folds a side | 68 | 783 ml |
| White matter of both halves | 2 | 685 ml |
| Cerebellum, outside and inside | 4 | 202 ml |
| Deep parts, 8 a side | 16 | 83 ml |
| Stem: midbrain, pons, medulla | 3 | 34 ml |
| Bridge between the halves, middle part only | 1 | 3 ml |
| Ventricles, filled with liquid | 4 | 13 ml |

### From shapes to surfaces

[`scripts/prepare.py surfaces`](scripts/prepare.py) wraps each part in a skin of triangles. It smooths the part slightly (0.65 points), lays the surface with marching cubes, and then smooths the surface itself in six rounds of Taubin's method, which takes away the steps between points without shrinking the part.

For every corner it also works out **how hidden the place is**: how much tissue lies a few points further out. That is what makes the grooves dark on the page. It is computed once here and not in the browser.

That gives 10.5 million triangles. [`scripts/pack.ts`](scripts/pack.ts) thins them out to **635,266**, keeping most where the surface bends. Each half of the white matter gets 62,000, each half of the cerebellum 52,000, and every other part an amount that grows with the square root of its volume. Corners are stored in steps of 1/20 mm.

| File in `public/brain` | What | Size |
|---|---|---|
| `body.bin` | all shapes | 2.3 MB, loaded at the start |
| `mri-0…4.webp` | 308 slices of 287 × 373 points | 1.7 MB, loaded with the first cut |
| `owner.bin` | which part each point of the slices belongs to | 1.2 MB, loaded with the first cut |
| `fibres.bin` | the nerve fibres | 0.8 MB, loaded when first shown |

![The brain cut open from the front, and the same with stubs of nerve fibres from above](docs/pictures/brain-cut.webp)

### What was tried and changed

| Tried | What went wrong | Now |
|---|---|---|
| Evening out the brightness with the help of the map's white matter | At the back, the map's white matter covers some of her grey, so the evenness came out wrong and the cortex there was patchy | The field is fitted to her scan. The map is only used to keep out a few dark deep parts |
| A higher limit for what counts as tissue | White matter at the very back is so dark that it was thrown out | Limit lowered to 10.3, just above the liquid |
| No least depth for white matter | A white rind all around the brain | At least 2 mm below the surface |
| Opening every dark line near the surface | Single small vessels left pits in the folds | Only connected lines of more than 900 points |
| The stem as the map has it | Its lower end was taken for cerebellum | It has a mark of its own |

One thing looks like a mistake and isn't: the lower end of the **stem is bent backwards**. It is so in the scan, and was left so.

## The nerve fibres

![The brain pulled apart, and turned to glass with its nerve fibres lit up](docs/pictures/brain-apart-and-fibres.webp)

### They aren't hers

No fibres can be followed in her scan: it holds brightness, not directions. The fibres come from [Ginkgo Chauvel's deep white matter atlas of the human brain](https://zenodo.org/records/7308510) by Maëlig Chauvel, Bastien Herlin, Ivy Uszynski and Cyril Poupon, 2022, under CC BY 4.0. It was made from scans of 39 living people of the Human Connectome Project, and lies in the standard brain MNI 2009c. Her scan had been stretched to a standard brain of the same family, so the two can be laid over each other. How well they fit was tested, see below.

Such paths are **computed, not seen**. The scanner measures how water moves at each point. Water moves more easily along fibres than across them, and a program follows these directions from point to point. It can take wrong turns, and it can miss fibres that exist. One strand on the page isn't one nerve fibre, and the number of strands says nothing about how strong a connection is.

### Laying them over her brain

The atlas counts in millimetres from a corner, and the published page doesn't say from which one or in which directions. It was found by trying ([`scripts/fibres.py`](scripts/fibres.py)): a place in the standard brain is (96, 96, 114) minus the point.

The test took up to 200 strands from each bundle and asked how many of their points land in her brain:

| | In her brain | In white matter, stem or deep parts |
|---|---|---|
| As used | 96 % | 73 % |
| Shifted by up to 4 mm, best of all | 96 % | 74 % |
| Turned upside down, best of 25 shifts | 89 % | 54 % |
| Turned back to front, best of 25 shifts | 89 % | 51 % |
| Left and right swapped | 96 % | 71 % |

So up, down, front and back are certain. **Left and right can't be told this way**, because a brain is nearly the same on both sides, and so is this atlas: its right bundles are mirror images of its left ones. They were taken from the names in the atlas.

The quarter that misses the white matter is no surprise. Strands end in the cortex, and 39 other brains fold differently from hers.

### What was left out and changed

- **38 of 39 bundles are shown.** The one from the hypothalamus is left out: nearly a quarter of its points lie outside her brain, more than half of those below the edge of her scan.
- **8,260 of 275,821 strands**, drawn by lot. All of them would hide each other and be 332 MB.
- The 12 % of strands that lie furthest from their neighbours were dropped. Most such strands are mistakes of the method.
- All were smoothed, and cut off where they leave her brain by more than 2 mm.
- Each strand became 20 to 44 points, one for about every 4 mm.

The 38 bundles are shown as 14 kinds, each with a colour and a plain name. The colours were chosen to tell them apart and mean nothing. In particular they aren't the usual colours for directions.

The fibres measured in a single person have [a place of their own](#one-persons-fibres).

## How the brain is drawn

The page uses [Three.js](https://threejs.org) and [SolidJS](https://www.solidjs.com). The drawing is in [`src/engine`](src/engine).

**Layers.** Every part belongs to a layer, and _Peel_ hides them one by one: first the outer lobes, then the two hidden ones (insula and cingulate), white matter, cerebellum, the helpers of movement (striatum and pallidum), hippocampus with amygdala and bridge, and thalamus. The stem and the ventricles stay.

**Lamp and table.** One warm lamp with a soft edge hangs over a round, dark table, and is the only light that casts shadows. A cool light from behind draws the outline, and a weak one fills the dark. The lamp comes along when you walk around the brain, so it always lights the side you see. The table fades out at its edge, sinks when the parts are pulled apart, and disappears when you look from below.

**Surface.** Slightly moist, with a thin clear coat and a warm sheen at the edges. The colours were chosen. A real fixed brain is an even grey-beige.

**Depth of field** ([`stage.ts`](src/engine/stage.ts)). The scene is seen as through a lens. The part you picked is sharp, or else whatever is in the middle of the picture. The widest blur is 1.2 % of the picture's height. Each blurred spot is mixed from 44 samples, 22 on touch screens. What lies behind something sharp isn't allowed to bleed over it. **While the brain is cut, everything is sharp**, because a slice is there to be read. The menu can turn the blur off for good.

**Glass.** With the fibres on, each part shows only a thin rim where its surface turns away from you, and the lamp is dimmed to about a quarter.

**Strands** ([`fibres.ts`](src/engine/fibres.ts)). Each is a flat ribbon that always turns to face you, shaded like a round thread and shining along its length like hair. A strand that would be thinner than a pixel is drawn darker instead of thinner, or it would flicker. Bright spots glow a little.

**Running lights.** Small lights run along the strands, one for about every 9 cm. Real signals are far faster. Only the movement path, the seeing path and the path to the cerebellum run in a known direction. In all others half of the lights run each way. If the system asks for less motion, they stand still.

**Fibres in a cut.** Only stubs of 4 mm stand out from the slice, so you see where each bundle passes through.

**Speed.** On the Mac it was made on, a picture took 6 to 7 ms, also with everything pulled apart in a large window, and with the fibres on it kept 60 pictures a second. It hasn't been measured on other computers or on a real phone.

## How sure each thing is

| | |
|---|---|
| **Measured** | The slices. The course of her folds, the white matter, the ventricles and the stem, after the stretching to the standard brain. |
| **Measured, but leaning on the map** | The outlines of the deep parts. |
| **Taken from the map** | All names, and the borders between the folds. |
| **Decided** | The cortex is at least 2 mm thick. The bridge is 7 mm wide. |
| **From other people** | All nerve fibres. |
| **Chosen for looks** | Colours, lamp, blur, glow, the speed of the lights. |

**Texts.** The facts were checked against [OpenStax, Anatomy and Physiology](https://openstax.org/details/books/anatomy-and-physiology-2e) and Wikipedia. The page lists them. No source was found for what it says about two bundles, the _slanting_ and the _middle_ one.

**Not checked.** No anatomist or radiologist has looked at the shapes, the names or the texts. How well the map fits was judged by eye. The paper about the scan couldn't be opened, so what is said here about the donor and the scanner comes from the dataset's own description and file list.

## Rebuild the brain

You need Python with numpy, scipy, scikit-image and pillow, about 1 GB of disk, and these files under these names:

| Save as | From | Size | MD5 |
|---|---|---|---|
| `sources/brain/mri.nii.gz` | [OpenNeuro](https://s3.amazonaws.com/openneuro.org/ds002179/derivatives/sub-EXC004/processed_data/MNI/Synthesized_FLASH25_in_MNI_v2_500um.nii.gz) | 74 MB | `05fe4245b591b89cd4080ce1f8d4b8be` |
| `sources/brain/parts.nii.gz` | [TemplateFlow, aparcaseg](https://templateflow.s3.amazonaws.com/tpl-MNI152NLin2009cAsym/tpl-MNI152NLin2009cAsym_seg-aparcaseg_res-1_dseg.nii.gz) | 316 kB | `b1bd84b8ca1c011eb46c69840701d79d` |
| `sources/brain/stem.nii.gz` | [TemplateFlow, brainstem](https://templateflow.s3.amazonaws.com/tpl-MNI152NLin2009cAsym/tpl-MNI152NLin2009cAsym_seg-brainstem_res-1_dseg.nii.gz) | 22 kB | `95abb74a3b8be99cdaf7996e4a37f290` |
| `sources/fibres/` (keep the name) | [Zenodo, `.bundles`](https://zenodo.org/records/7308510) | 2 kB | `1c1a3942494d7add5e7f76f39488318b` |
| `sources/fibres/` (keep the name) | [Zenodo, `.bundlesdata`](https://zenodo.org/records/7308510) | 332 MB | `89a988355b0dbc8f0549af26f835c10a` |

Then, with an empty working folder:

    python -I scripts/brain.py sources/brain <working folder> public/brain        # 75 seconds
    python -I scripts/prepare.py surfaces <working folder>                         # 6 seconds
    node scripts/pack.ts <working folder> public/brain                             # 9 seconds
    python -I scripts/fibres.py sources/fibres sources/brain <working folder> public/brain   # 9 seconds

A run on 29 December 2026 gave the same files as in `public/brain`, byte for byte.

## The torso

Person s1369 of the [TotalSegmentator dataset 2.0.1, small version](https://zenodo.org/records/10047263) by Jakob Wasserthal, University Hospital Basel, under CC BY 4.0. A woman of 73, 1.5 mm between points, 117 outlined parts, of which 114 are filled. The page names the source and the changes, as the licence asks.

Changes: outlines smoothed and thinned out, stray bits removed, the table cut away. The gallbladder is left out, because only 0.3 ml of it was outlined. The vessels in the lungs, the bones of the forearms and the muscles without a name were found by brightness.

She is a real person. No skin and no muscles of the face are made into shapes, and what lies in front of her skull is blacked out on the slices. Any new version must keep it so.

    python -I scripts/prepare.py sources/outlines <working folder> public/scan   # 90 seconds
    python -I scripts/prepare.py surfaces <working folder>
    node scripts/pack.ts <working folder> public/scan

## The heart

<img src="docs/pictures/heart.webp" alt="The heart: the left muscle, and the blood in four rooms and two arteries" width="420">

Person SCD0004501 of the [Sunnybrook Cardiac Data](https://www.cardiacatlas.org/sunnybrook-cardiac-data/), given out by the Cardiac Atlas Project under CC0. To be cited: Radau P, Lu Y, Connelly K, Paul G, Dick AJ, Wright GA, [Evaluation Framework for Algorithms Segmenting Short Axis Cardiac MRI](http://hdl.handle.net/10380/3070), The MIDAS Journal. The collection has healthy people and people with heart disease. Which group this person is in stands in a table that wasn't used, so the page says it isn't known here.

29 films were used: 12 across, 7 lengthwise, 10 from the side, each of 20 moments in one beat of 654 ms, 1.25 mm between points but 10 mm thick. `scripts/heart.py` lines them up, puts them together to one volume for each moment, finds blood and muscle by brightness in the first, and follows them through the beat. The movement of every corner is kept as eight patterns, off by 0.08 mm on average and 0.5 mm at most.

- The left pump goes from 69 to 34 ml. Counting bright points on the slices themselves gives nearly the same share. The right pump goes from 76 to 51 ml, which is probably too little, because its upper end is unclear.
- Where the wall of the left pump had gaps it was closed, 5 to 12 mm thick. The thin walls of the other rooms, the valves and the coronary arteries are too fine for this scan and are missing. So is the wringing motion.
- The fine texture on the surface is made up (`src/engine/grain.ts`). It is worked out from where a point lies in the resting shape, so it moves with the beat.
- It can be cut only where the scanner took a slice. It stands still at first if the system asks for less motion.

<!-- -->

    python -I scripts/heart.py volumes sources/heart/SCD_IMAGES_05.zip <working folder>   # 40 seconds
    python -I scripts/heart.py segment <working folder>
    OMP_NUM_THREADS=1 python -I scripts/heart.py motion <working folder>                  # 50 seconds
    python -I scripts/heart.py build sources/heart/SCD_IMAGES_05.zip <working folder> public/heart   # 40 seconds
    node scripts/pack.ts <working folder> public/heart

## One person's fibres

![Left: one direction for each spot. Right: every direction that can be told apart](docs/pictures/crossings.webp)

One living person of [EDDEN, OpenNeuro ds004666](https://openneuro.org/datasets/ds004666), given out under CC0 by Jose Pedro Manzano-Patron, Steen Moeller and others. Age and sex weren't looked up, so the page says "they". Unlike the bundles of the donated brain, these fibres and these folds belong to the same person.

The scanner measured how easily water moves, in 90 directions at each of three strengths, five times over, in spots of 1.5 mm. From that:

1. **One direction for each spot** (`fit_dti.py`, the diffusion tensor). This gives the colours on the slices and the simple shapes: red to the left and right, green to the front and back, blue up and down.
2. **All directions that can be told apart** (`fit_csd.py`, constrained spherical deconvolution). In the 512 spots shown, 283 hold one direction, 173 two, 42 three and 9 four, if a direction counts from a third of the strongest. Over the whole white matter a second session counted in 24 ways: between 41 % and 85 % of spots hold more than one direction, depending on the threshold and on how close to the edge one counts. In all 24, water moves in a less orderly way where three directions meet than where there is one.
3. **Paths** (`track.py`). From each of 215,841 spots of white matter a path steps along the directions, half a millimetre at a time; 197,450 were kept. For two thin bundles, 608,601 more were added (`track_more.py`).
4. **Bundles** (`bundles.py`), sorted by simple rules: where a path begins, ends and passes through. 8,978 paths are drawn, cut off where they leave the brain.

### How sure the bundles are

- The great bridge, the movement path, both long ways, the hook and the belt have the shape they should have, judged by eye.
- **The arch (fornix)** came out wrong at first: of 1,813 paths sorted into it by where they pass, one followed the arch. Now a path counts if it runs along the liquid close to the middle (`find_fornix.py`). That gives 1,365 of about 806,000, on both sides. Only 118 of them go from end to end, so all are cut to the stretch along the liquid (`trim_fornix.py`). The number depends on the rule: a stricter one found 12, all on the left.
- **The path for seeing and the one along the temporal lobe** overlap and look wider than they should.
- **The small bridge** is surest where it crosses the middle. Loose threads around it are probably other fibres.
- The movement path lacks the fibres for the face and many for the hand.
- The number of paths says nothing about how strong a bundle is.

No expert has looked at any of this.

### Shapes and face

The publishers had already cut the skull and the face out of the pictures. `person.py` keeps only what lies inside the brain, and everything else on the slices is black. Any new version must keep it so. The shapes come from the brightness of the T1 picture and the map used for the donated brain: 643 ml of outer layer, 551 ml of white matter with the deep grey parts, 159 ml of cerebellum.

### Rebuild it

The steps in `scripts/tracking` need Python with dipy and nibabel, and 2 GB of raw scan. They were written in an earlier working folder, so they weren't run again from here. The later steps were:

    python -I scripts/person.py sources/person sources/brain <working folder> public/fibres    # 25 seconds
    python -I scripts/prepare.py surfaces <working folder>
    node scripts/pack.ts <working folder> public/fibres
    python -I scripts/crossings.py sources/person sources/person public/fibres                 # needs dipy
    python -I scripts/paths.py sources/person <working folder> public/fibres                   # 7 seconds

## The spine

![A lower spine, and one of its vertebrae pulled apart](docs/pictures/spine.webp)

Patient 5 of [SPIDER, Zenodo 10159290](https://zenodo.org/records/10159290), by Jasper W. van der Graaf and others ([Scientific Data, 2024](https://doi.org/10.1038/s41597-024-03090-w)): a man of 35 with low back pain, scanned with a magnet of 1.5 tesla. The collection holds 218 patients. This one was chosen because his picture is fine in all three directions and his discs are nearly even; the lowest three bulge slightly.

The makers outlined each vertebra as one piece, the discs and the canal. `scripts/spine.py` does the rest by rules, not by hand:

- **Projections.** Each vertebra is split into body, arch, rear projection, two side projections and four joint projections, by where the bone narrows. In life there is no seam at these places. Someone else might cut a few millimetres further in or out.
- **Bones.** A thin bridge ties the rear projection of L3 to its arch. It is that thin in the outlines too, probably because the MRI shows hard bone as black as the ligaments around it.
- **The cord and the roots** in the canal are what is dark in the bright liquid. Where the cord ends was judged by eye. In this scan the single roots can't be told apart, so they are one shape.
- T11 is cut off by the edge of the scan and was left out. T12 has no side projections here, because they are too short to be told from the arch.

To rebuild it (two files from the page above; Python with numpy, scipy, scikit-image and Pillow):

    python -I scripts/spine.py sources/spine <working folder> public/spine
    python -I scripts/prepare.py surfaces <working folder>
    node scripts/pack.ts <working folder> public/spine

## The nerve roots

![The end of a spinal cord with its roots, and one slice across them](docs/pictures/roots.webp)

Volunteer 4 of 14 of the [lumbosacral set of Fudan University, Figshare 7372564](https://doi.org/10.6084/m9.figshare.c.7372564), by Jionghui Liu, Wenqi Zhang and others ([Scientific Data, 2024](https://doi.org/10.1038/s41597-024-03919-4)). All were healthy students, scanned with a magnet of 3 tesla, and agreed in writing that their pictures are shared. The page on Figshare names no licence; the description file in the dataset says CC BY 4.0. This is another person than the one in _Spine_.

| What you see | Where it comes from |
|---|---|
| Cord, and the outline of the upper sac | Drawn by the makers on fine slices (0.35 mm wide, 1.8 mm apart) |
| Seven pairs of roots, L1 to S2, upper part | Points the makers set by hand from slice to slice, 6 to 9 cm for each root |
| The same roots, lower part | **Filled in here.** The makers marked only the ganglion at the end. The way between keeps to the sac and leaves it shortly before the ganglion. It is 1 cm for L1 and 20 cm for S2 |
| All other threads | What is dark in the liquid of the fine slices, joined from slice to slice by `scripts/roots.py`. Threads that touch melt into one |
| Lower sac | Brightness on slices from the side that are 3.3 mm apart, so its left and right edges are rough |

The 3D model in the dataset joins the last hand-set point and the ganglion with one smooth curve. In this person the curves for S1 and S2 leave the sac backwards and run through bone, so they weren't used.

To rebuild it (three files of volunteer 4 and `markers.zip`):

    python -I scripts/roots.py sources/roots <working folder> public/roots    # 35 seconds
    node scripts/pack.ts <working folder> public/roots

## The lungs

![Two pairs of lungs side by side, and one slice through both](docs/pictures/airways.webp)

**This is not a diagnosis.** The scans are real. The page was made by AI: it chose which lungs to call clearer and which ill, named the branches, and marked the vessels and the patches. No doctor has checked any of that. The page says so over the picture, at the top of the text, in the tour and beside the credits.

Persons 4 (clearer) and 19 (ill) of the 27 in [AeroPath, Zenodo 10069289](https://zenodo.org/records/10069289), by Karen-Helene Støverud and others, scanned at St. Olavs hospital, Trondheim ([arXiv 2311.01138](https://arxiv.org/abs/2311.01138)). All 27 were patients of 52 to 84 years who were being examined for lung cancer, so nobody here is called healthy. The files don't say what either of the two had.

**How the two were chosen.** All 27 outlines of airways were compared by length and number of ends. Person 19 has by far the richest tree, but also liquid behind both lungs and large cloudy patches. Two more were then looked at. Person 18 was left out because of a visible lump. Person 4 was looked through on 24 slices of 5 mm: even, dark lungs, no lump seen, and still 107 ends. The other 24 scans were not looked at.

| What you see | Where it comes from |
|---|---|
| Airways, outline of the lungs | The makers, by a program and by hand; a lung doctor checked the airways. Smoothed here |
| Which branch goes to which lobe | A rule in `scripts/airways.py`, by order and direction of the branches. Compared by eye with the clefts between the lobes on ten slices of each person: every colour keeps to its side |
| Vessels | Bright, thin tubes in the lung, found by their shape at three widths. Arteries and veins aren't told apart. In the ill lungs streaks can be among them |
| Cloudy patches | Brighter than −560 HU over a few mm, at least 5 mm thick, no vessel. The same rule for both: 169 ml and 1.3 ml |
| Liquid behind the ill lungs | Only on the slices. It measures about 4 HU, like water |

| | Clearer (4) | Ill (19) |
|---|---|---|
| Lungs | 3.6 litres | 4.5 litres |
| Airways that were followed | 3.3 m, 107 ends | 5.7 m, 187 ends |

More ends don't mean more airways, only that more of them could be followed. The blood of person 4 is far brighter, most likely from a contrast dye.

Both are lined up where the windpipe forks and keep their size. They share one grid of 1 mm, so one cut goes through both.

To rebuild it (for each person the CT and the lungs, and the airways in `outlines/`):

    python -I scripts/airways.py sources/airways <working folder> public/airways 4 19    # 2 minutes
    node scripts/pack.ts <working folder> public/airways

## The arteries

![The arteries in a glass brain, the ring at its base, and one slice of the scan](docs/pictures/arteries.webp)

One healthy man, born in 1982, from [OpenNeuro ds003563](https://openneuro.org/datasets/ds003563) by Falk Lüsebrink and others, Magdeburg ([Scientific Data, 2021](https://doi.org/10.1038/s41597-021-00923-w)). He agreed in writing that all data may be public. A magnet of 7 tesla, no dye: blood that flows in is bright by itself. No outlines and no names come with the scans, so everything below was made here.

| | How it was made |
|---|---|
| Which places are arteries | Two scans of the blood, 0.25 and 0.15 mm fine, laid over each other. What is brighter than the tissue around it and has the shape of a tube, by `scripts/arteries.py` |
| Loose pieces | Joined along the brightest way between them, if the scan shows a trace. 31 cm of 8 m were filled in like that. 23 pieces without a trace were left out |
| Names | 15 starting points picked by hand at the forks that anatomy books show. Each point belongs to the start it is nearest to along the arteries. **No doctor has checked them** |
| Thickness | From the volume around each stretch. Below half a millimetre the scan blurs, so thin ones look too thick |
| Carotids | The surface as it is in the scan, because they bend too much for a tube |
| Glass brain | A third scan of the same man, 0.7 mm fine, lined up by brightness |
| Lights | They run from the neck to the tips. The ways are real, the speed was made up |

What could be followed: 8.0 metres with 531 ends, 5 ml in all. The block is 78 mm high, so the top of the brain and the lower cerebellum have no arteries here. The two arteries that join to the basilar artery lie below it, too.

**His face is in the scans.** The script cuts everything to the brain before it writes shapes or slices. Don't put pictures of the raw scans anywhere.

To rebuild it (three scans, the mask and two `.mat` files in `sources/arteries`, 660 MB; several minutes, and a lot of memory):

    for stage in align brain trace; do python -I scripts/arteries.py $stage sources/arteries <working folder>; done
    for stage in tubes lines join tree; do python -I scripts/arteries.py $stage <working folder>; done
    python -I scripts/arteries.py shapes <working folder> public/arteries
    python -I scripts/arteries.py flow <working folder> public/arteries
    node scripts/pack.ts <working folder> public/arteries

## Where things are

- `src/body`: what there is in each scan (`subjects.ts` ties it together), and how the files are read
- `src/engine`: the 3D picture; `stage.ts` is the lens and the glow, `fibres.ts` draws the bundles, `spots.ts` the shapes where fibres cross, `beat.ts` moves the heart, `grain.ts` gives it its texture
- `src/state`: what is set, and how it goes into the link
- `src/learn`: tour, words, sources
- `src/ui`: the page
- `scripts`: from the scans to the files in `public`. `node scripts/shots.ts <folder>` takes pictures of all scans while `pnpm dev` runs
- `design-system`: the colours, icons and fonts that the page is built from
- `sources`: the downloaded scans. They aren't kept in git

## Licences

| | |
|---|---|
| Brain scan, heart scan, measured fibres, arteries | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| Torso | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), Jakob Wasserthal, University Hospital Basel. Changed as described above |
| Spine | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), Jasper W. van der Graaf and others, Radboud University Medical Center. Changed as described above |
| Nerve roots | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) according to the dataset's own description file, Jionghui Liu, Wenqi Zhang and others, Fudan University. Changed as described above |
| Lungs | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), Karen-Helene Støverud, David Bouget and others, AeroPath. Changed as described above |
| Nerve fibres of the donated brain | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), Maëlig Chauvel, Bastien Herlin, Ivy Uszynski, Cyril Poupon. Changed as described above |
| Names of the brain's parts | TemplateFlow's `tpl-MNI152NLin2009cAsym`, which asks for this notice: Copyright © 1993–2004 Louis Collins, McConnell Brain Imaging Centre, Montreal Neurological Institute, McGill University |

The shapes, slices and fibres in `public/` are made from these, so the same terms and credits apply to them.
