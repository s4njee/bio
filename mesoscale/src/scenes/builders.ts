import type { Structures } from '../molecules/shapes';
import { bud } from './bud';
import type { Built } from './build';
import { cells } from './cells';
import { cilium } from './cilium';
import { clot } from './clot';
import { crawl } from './crawl';
import { defence } from './defence';
import { EXPRESSION_SCENE, ribosomes } from './expression';
import { fat } from './fat';
import { muscle } from './muscle';
import { chloroplast, mitochondrion, synapse } from './organelles';
import { pdh } from './pdh';
import { phage } from './phage';
import { bacterium, crista, envelope, gene, nucleus, tracks } from './places';
import { factory } from './factory';
import { motor } from './motor';
import { fork } from './fork';
import { killer } from './killer';
import { pull } from './pull';
import { redcell } from './redcell';
import { resistance } from './resistance';
import { rod } from './rod';
import { shredder } from './shredder';
import { slice } from './slab';
import { vaccine } from './vaccine';
import { virus } from './virus';
import { walls } from './walls';

type Build = (structures: Structures, seed: number) => Built;

/** How each scene is filled. Only the worker needs this, so the page doesn't load it. */
export const BUILDERS: Readonly<Record<string, Build>> = {
  bacterium,
  slice,
  cells,
  envelope,
  motor,
  walls,
  resistance,
  gene,
  [EXPRESSION_SCENE]: ribosomes,
  mitochondrion,
  crista,
  chloroplast,
  tracks,
  crawl,
  pull,
  synapse,
  nucleus,
  factory,
  fork,
  virus,
  vaccine,
  defence,
  killer,
  muscle,
  cilium,
  phage,
  rod,
  bud,
  redcell,
  pdh,
  fat,
  shredder,
  clot,
};

export function buildScene(id: string, structures: Structures, seed: number): Built {
  const build = BUILDERS[id];
  if (!build) throw new Error(`Nothing builds the scene ${id}.`);
  return build(structures, seed);
}
