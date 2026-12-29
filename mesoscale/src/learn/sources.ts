/** Where the numbers come from. Also in docs/sources.md, with more detail. */
export const SOURCES: readonly {
  readonly what: string;
  readonly from: string;
  readonly url: string;
}[] = [
  {
    what: 'Shapes of all proteins and RNA',
    from: 'RCSB Protein Data Bank. The code of each is on its card.',
    url: 'https://www.rcsb.org/',
  },
  {
    what: 'Counts and concentrations in E. coli, sizes, and speeds in water and in cells',
    from: 'Milo and Phillips, Cell Biology by the Numbers, and BioNumbers',
    url: 'https://book.bionumbers.org/',
  },
  {
    what: 'What crowding alone does to diffusion in a bacterium, and what else slows it',
    from: 'McGuffee and Elcock 2010, PLoS Computational Biology 6, e1000694',
    url: 'https://doi.org/10.1371/journal.pcbi.1000694',
  },
  {
    what: 'How overlaps are undone after each step',
    from: 'Heyes and Melrose 1993, Journal of Non-Newtonian Fluid Mechanics 46, 1–28',
    url: 'https://doi.org/10.1016/0377-0257(93)80001-R',
  },
];
