# Halite

[Open it](https://halite-2ur.pages.dev)

See how the atoms are arranged in salt, diamond, ice and other crystals. Halite runs in the browser, and is made for undergraduates and for people who have never had a chemistry course.

It needs a browser with WebGPU. Without it, the explanations, neighbours and X-ray patterns still work.

## Work on it

```bash
pnpm install
```

```bash
pnpm dev
```

| Command | What it does |
| --- | --- |
| `pnpm check` | Types, lint, format and unit tests |
| `pnpm test:e2e` | Browser tests, with pictures of the renderer (`pnpm exec playwright install chromium` first) |
| `node scripts/previews.ts` | The films and pictures for other pages, in `previews/`, while `pnpm dev` runs. It needs ffmpeg. |
| `pnpm build` | The site, in `dist/`. Any static host can serve it, over HTTPS. |

## Where things are

| Folder | What is in it |
| --- | --- |
| `src/crystal` | Cells, symmetry, neighbours, packing, planes, diffraction. Knows nothing of the screen. |
| `src/engine` | Draws balls, rods and faces with WebGPU. Knows nothing of chemistry. |
| `src/model` | The state of the app, and the scene that follows from it |
| `src/commands` | Every action, as a command |
| `src/learn` | Tours and the glossary |
| `library` | The structures, as CIF files |
| `design-system` | The colours, icons and fonts that the page is built from |

More: [the commands](docs/commands.md) and [the method behind every number](docs/methods.md).

## Publishing

Halite is at https://halite-2ur.pages.dev, the Cloudflare Pages project `halite`. To publish a new version by hand, run all checks, then:

```bash
pnpm build
wrangler pages deploy dist --project-name halite --branch main
```

## Credits

- **Structures:** 40 of the 42 are from the [Crystallography Open Database](https://www.crystallography.net/cod/), which is in the public domain. Each file in `library` names its publication and its number there. Zeolite A is from the [Database of Zeolite Structures](https://www.iza-structure.org/databases/) by Ch. Baerlocher and L. B. McCusker. The glass is a computer model made for Halite.
- **Symmetry:** the table of Wyckoff positions is from [spglib](https://github.com/spglib/spglib) (BSD 3-clause).
- **X-rays:** the scattering factors are as tabulated in [pymatgen](https://pymatgen.org) (MIT).
- **Bond strengths:** part of the table of bond valence parameters of I. David Brown.
- **Typefaces:** Inter and Open Mono, under the SIL Open Font License. **Icons:** some are from [Lucide](https://lucide.dev) (ISC, and MIT for those from Feather) or after it, and the rest were drawn for the app.

Two of these are not free for every use, so the MIT licence of the code doesn't cover them. The table in `src/crystal/valence.ts` may be used and distributed without a fee for non-profit purposes, if its notice is kept. The data behind `library/zeolite.cif` are under copyright, and may not be sold or be part of a commercial package without their owner's consent.

The licences of what Halite uses are in `public/licenses.txt` and go online with it. Add to it when something new comes in.
