# Mesoscale

![The gate of the nucleus: a ring of blue and green protein set into a double membrane, with loose chains in the hole and a crowd of other molecules above and below](docs/pictures/nucleus.webp)

Mesoscale shows what it is like inside a cell: thousands of molecules in their real shapes and sizes, as
crowded as in life, and moving. There are thirty-six places and five reactions, all in the browser
([try it](https://mesoscale.mk7s.dev)).

It was built with AI agents, working from written plans, while a person chose the subjects and judged the
pictures. **This page is about how to do the same: what you need, what to ask your agent for, and what you
have to check yourself.** You don’t need to be a programmer or a biologist. You do need to be curious,
and a little stubborn about what is true.

- [What you can make](#what-you-can-make)
- [What you need](#what-you-need)
- [How a scene comes about](#how-a-scene-comes-about)
- [What to ask for, step by step](#what-to-ask-for-step-by-step)
- [What goes wrong](#what-goes-wrong)
- [Other subjects, or a project of your own](#other-subjects-or-a-project-of-your-own)
- [How the code is put together](#how-the-code-is-put-together)

## What you can make

| | |
|:---:|:---:|
| ![A cell’s skin sinking in around an orange ball of fat](docs/pictures/ldl.webp)<br>**One event.** A liver cell catches cholesterol | ![Four upright blocks with tubes, threads and membranes](docs/pictures/engines.webp)<br>**A comparison.** Four motors, one scale |
| ![Nine blades of three tubes in a ring, with a smaller one beside it](docs/pictures/centriole.webp)<br>**A machine.** The centriole, built from its smallest part | ![Five kinds of long twisted fibre side by side](docs/pictures/misfolded.webp)<br>**An illness.** Proteins that stack up when they shouldn’t |
| ![Two bubbles full of pink and green proteins at a membrane](docs/pictures/killer.webp)<br>**A drama.** A killer cell gives the order to die | ![Blue wheels with seven arms above a pink membrane with a hole](docs/pictures/apoptosome.webp)<br>**A turning point.** The wheel that ends a cell |

In the app, each comes with a text, name tags that follow the molecules, numbered steps, and a card for every
molecule:

![The app with a scene open: the list of places at the left, the scene with name tags in the middle, and the text at the right](docs/pictures/app-film.webp)

## What you need

- **An AI coding agent** that can read and write files, run commands and look at pictures, such as Claude Code.
- **[Node](https://nodejs.org) 22.12 or newer, and [pnpm](https://pnpm.io).**
- **A browser with WebGPU.**
- **A network connection for the agent**, for the Protein Data Bank and for papers.
- **Your own eyes.** No test can tell whether a picture is clear, or beautiful, or odd.

Get the app running first. In this folder:

```bash
pnpm install
pnpm dev          # http://localhost:5176
```

![The first page: small pictures of all the places, under headings](docs/pictures/gallery.webp)

Look around, and note what you like. “Like the gate of the nucleus: one large machine in the middle of a
crowd” tells an agent far more than “make it look good”.

## How a scene comes about

Take [the carboxysome](src/scenes/carboxysome.ts), a box of protein in which some bacteria catch carbon dioxide.

1. **A question.** Why would a bacterium build a box?
2. **Measured shapes.** The [Protein Data Bank](https://www.rcsb.org) holds the measured structures of proteins, each
   under a code of four characters. The tiles of the wall come from 8YVI, and rubisco, the pink enzyme
   inside, from 7ZBT. [A script](scripts/shapes-carboxysome.ts) downloads them and rounds groups of
   atoms off to balls, so that thousands of copies can be drawn.
3. **Measured numbers.** Papers say how wide such a box is, and how many rubiscos are in it: 274 on average.
   Each number goes into [docs/sources.md](docs/sources.md) with its source, and with how much of the source was read.
4. **Arithmetic.** The measured shell in 8YVI is a small one. A shape with twenty faces and ten tiles along each edge
   needs 990 tiles and 12 corners, and comes out as wide as the real boxes.
5. **A crowd.** Around it swim the proteins of a bacterium, about as densely as in life. They drift at random and bump into each other.
6. **A film.** Four steps in a loop, each with a title and one or two sentences.
7. **A paragraph of honesty.** On the page it is called “What isn’t quite so”.

| | |
|:---:|:---:|
| ![Small molecules at the blue wall of the box](docs/pictures/carboxysome-1.webp)<br>**1. In through the wall** | ![Some of the pink enzymes have turned yellow](docs/pictures/carboxysome-2.webp)<br>**2. Made into gas** |
| ![More enzymes at work, with green sugars between them](docs/pictures/carboxysome-3.webp)<br>**3. Caught** | ![Half sugars on their way out of the box](docs/pictures/carboxysome-4.webp)<br>**4. Out it goes** |

What is real in it, and what isn’t:

| Measured | Worked out | Made up |
|---|---|---|
| The shapes of the tiles, corners and enzymes, and how the tiles meet | How the tiles cover a box of this size | The paths of the small molecules, and the timing |
| The width of the box, and the number of rubiscos | How many tiles that takes | The loose threads at the wall, and one green enzyme in the middle of each face |
| | | Small molecules are drawn seven to eight times too large, or you would never find them |

Nearly every scene is such a mixture. That is fine, as long as the page says so.

## What to ask for, step by step

These requests are examples to change, written for this page after how the scenes here were made. Send them
one at a time, and look at what comes back before you go on.

### 1. Let it get to know the project

> Read README.md and docs/adding-a-scene.md, and then the code that the second one names. Run `pnpm check` and
> tell me the result. Don’t change anything yet. Then explain in a few sentences how a scene is built here.

The checks now tell you what was already broken, if anything, before your agent touched it.

### 2. Ask for a plan, not for a scene

> I want a scene about how a cell takes in iron. It’s for people who never had biology. I like busy scenes in which one large thing
> happens in the middle of a crowd, like the gate of the nucleus.
>
> Write a plan first: what one sees, in one paragraph; which molecules, each with its entry in the Protein
> Data Bank; how large the box is; the steps of the film; and what we would have to make up. Mark each
> number as from a source, measured by you in a structure, or general knowledge. Suggest two or three
> different layouts, and say which you would take.

This is the cheapest moment to change your mind. Good questions to ask back:

- *What would I see in the first three seconds?*
- *Which part of this has never been measured?*
- *What did you leave out, and would a biologist mind?*

### 3. Have the structures checked

> Open each entry of the plan and print its chains, their names, its mass and its size. Is it the whole molecule, from the
> right species, in the right state? Is anything in it that only belongs to the experiment? If an
> entry doesn’t fit, find a better one and tell me why.

Don’t skip this. It is where [most surprises](#what-goes-wrong) were found here.

### 4. A picture that stands still

> Build the scene without a film. Put the large pieces where they belong first, then fill in the crowd. Show me
> a picture from the front and one from the side, in the neon style.

Then say what you see, in plain words. You don’t need the technical ones:

- *I can’t find the main thing. Give it the warmest colour, and make the crowd quieter.*
- *There’s too much in front of it. Cut it open, or thin out the crowd there.*
- *These two look the same. Are they meant to?*
- *This one floats. Shouldn’t it sit in the membrane? Which way up is it, and how do you know?*

### 5. The film

> Now the film: four or five steps, about 30 seconds, in a loop. Give each step a short title and one or two
> sentences. Nothing may jump or pass through something else. Show me a picture of each step. Use measured states
> where there are any, and list the movements that you made up.

Watch it in the browser too. Pictures of single moments hide a movement that is too quick or jerky.

### 6. The words, and the truth

> Write the texts for someone who never had biology: short sentences, and every term explained in the glossary. Add every
> number to docs/sources.md with its source, and say whether you read the paper, only its summary, or
> neither. Then write the honest paragraph: what is made up, left out, drawn too large or moved closer together.

And afterwards, best in a new conversation, so that it doesn’t defend its own work:

> Check this scene as a critical biologist would. Compare every claim in its texts with docs/sources.md and
> with the sources themselves. List what is wrong, what is only a guess, and what a reader might
> misunderstand. Don’t change anything.

### 7. Finish it

> Go through “When a scene is done” in docs/adding-a-scene.md, point by point. Run all checks. Don’t loosen a test to make it pass;
> if a limit is in the way, tell me.

Finish one scene before you start the next. The first teaches you and your agent what you like.

### Rules worth giving your agent at the start

Put them in the file of instructions that your agent reads by itself, such as `CLAUDE.md` or `AGENTS.md`:

> - Science first. Say what is measured, what is simplified and what is made up.
> - Never invent a source, and never cite a paper that you didn’t open.
> - A number without a source is called rough where people see it.
> - Look at every picture yourself before you show it to me.
> - If two attempts still look poor, stop and show me what there is.
> - Match the code that is there. Don’t add a library or a new control without asking.

## What goes wrong

All of this happened here:

- **The plan named the wrong structures.** For the scissors of CRISPR it named an entry that shows the DNA straight, though
  the scene was about bending it. For the wheel of death it named an arm that ends before the place that matters. Opening the entries
  showed it.
- **Entries hold more, or less, than you think.** Some contain only a piece of the enzyme. Others contain helper
  proteins that were added for the experiment.
- **Things lay on their side.** A gate in the wall of bacteria was lying down, and the building block of the cell’s
  tracks was upside down. The tests had passed all the same. Ask which way is up, and how the agent knows.
- **A true crowd hides the main thing.** Here the crowd is thinned out in front, bodies are
  cut open, and the texts say so.
- **Tests don’t see.** They catch overlaps, jumps, missing texts and name tags that point at nothing. They don’t catch a dull or
  confusing picture.
- **Fast on one computer isn’t fast on all.** Ask for a budget, and for a try on a weak graphics chip.

And what is still not perfect: molecules here don’t stick to each other, water is left out, most ways between two
measured states are invented, and many numbers rest on a summary or on general knowledge.
[docs/sources.md](docs/sources.md) says which. Nothing here records a review by an expert. If you want to teach with
a scene of yours, ask one.

## Other subjects, or a project of your own

You can keep this app and only add scenes. Or start afresh, and take the way of working with you:

> I want to make an interactive 3D page about [your subject], for [your readers]. Look at the mesoscale folder of this repository for how it separates
> the measured data, the scenes, the drawing and the texts. Suggest the simplest design for my subject. Tell me which
> public data there is, under which licence, and what we would have to make up. Build one scene first.

What carries over to any subject:

1. **Real data first.** Ask what has been measured before you ask how it should look.
2. **One scale.** Things that stand side by side are the size they are, or the page says otherwise.
3. **Scripts, not files by hand.** A shape that a script made can be made again, finer or turned round.
4. **Few parts.** Everything here is balls. One good way of drawing carried forty-one scenes.
5. **Say what isn’t so.** It makes the rest worth believing.

## How the code is put together

| Folder | What it does |
|---|---|
| `scripts` | Makes shapes from the Protein Data Bank (`pnpm shapes`), and the small pictures of the first page (`pnpm pictures`) |
| `src/molecules` | What each molecule is, and its shape |
| `src/scenes` | Builds the places and reactions, with their films and texts. **Most of your work is here** |
| `src/learn` | The tour and the glossary |
| `src/sim` | Moves balls about in water and lets them bump, on the processor or on the graphics card. Knows nothing else of the app |
| `src/engine` | Draws balls with WebGPU. Knows no biology |
| `src/worker` | Builds the scenes apart from the page |
| `src/state`, `src/ui` | Settings, undo, links; the page itself |
| `tests` | Unit tests, and tests in a browser |

```bash
pnpm check        # types, lint, format and unit tests
pnpm test:e2e     # builds it, and tries it in a browser
```

- [docs/adding-a-scene.md](docs/adding-a-scene.md): how to add a scene, written for your agent
- [docs/sources.md](docs/sources.md): where every number comes from, and what is simplified
- [docs/original-plan.md](docs/original-plan.md): the plan that the app was first built from, as an example of one

## Credits

The shapes were worked out from the [Protein Data Bank](https://www.rcsb.org), whose entries are free to use under
[CC0](https://creativecommons.org/publicdomain/zero/1.0/). The card of each molecule names its entry; if you use one, please name it too. The papers behind the numbers are in
[docs/sources.md](docs/sources.md). The page uses [Solid](https://www.solidjs.com) (MIT) and a changed version of
[Inter](https://rsms.me/inter/) (SIL Open Font License); see [public/licenses.txt](public/licenses.txt) and the
licences beside the fonts in `design-system/`. The code is under the [MIT licence](../LICENSE).
