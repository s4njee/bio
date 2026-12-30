import type { Structures } from '../molecules/shapes';
import { apoptosome } from './apoptosome';
import { bud } from './bud';
import type { Built } from './build';
import { carboxysome } from './carboxysome';
import { cells } from './cells';
import { centriole } from './centriole';
import { cilium } from './cilium';
import { clot } from './clot';
import { crawl } from './crawl';
import { crispr } from './crispr';
import { defence } from './defence';
import { engines } from './engines';
import { EXPRESSION_SCENE, ribosomes } from './expression';
import { fat } from './fat';
import { muscle } from './muscle';
import { chloroplast, mitochondrion, synapse } from './organelles';
import { pdh } from './pdh';
import { phage } from './phage';
import { bacterium, crista, envelope, gene, nucleus, tracks } from './places';
import { factory } from './factory';
import { misfolded } from './misfolded';
import { motor } from './motor';
import { fork } from './fork';
import { ldl } from './ldl';
import { killer } from './killer';
import { pull } from './pull';
import { punch } from './punch';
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
  carboxysome,
  resistance,
  gene,
  [EXPRESSION_SCENE]: ribosomes,
  mitochondrion,
  crista,
  chloroplast,
  tracks,
  engines,
  centriole,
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
  punch,
  apoptosome,
  muscle,
  cilium,
  phage,
  rod,
  bud,
  ldl,
  redcell,
  misfolded,
  pdh,
  fat,
  shredder,
  clot,
  crispr,
};

export function buildScene(id: string, structures: Structures, seed: number): Built {
  const build = BUILDERS[id];
  if (!build) throw new Error(`Nothing builds the scene ${id}.`);
  return build(structures, seed);
}
