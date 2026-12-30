import { For, Show } from 'solid-js';
import { GROUPS } from '../../scenes';
import { useApp } from '../../state/app';
import { Button } from '../primitives/Button';
import { startTour } from '../panel/start-tour';
import bacterium from './pictures/bacterium.webp';
import slice from './pictures/slice.webp';
import cells from './pictures/cells.webp';
import chloroplast from './pictures/chloroplast.webp';
import crispr from './pictures/crispr.webp';
import crista from './pictures/crista.webp';
import envelope from './pictures/envelope.webp';
import walls from './pictures/walls.webp';
import resistance from './pictures/resistance.webp';
import gene from './pictures/gene.webp';
import ribosomes from './pictures/ribosomes.webp';
import mitochondrion from './pictures/mitochondrion.webp';
import synapse from './pictures/synapse.webp';
import nucleus from './pictures/nucleus.webp';
import virus from './pictures/virus.webp';
import vaccine from './pictures/vaccine.webp';
import defence from './pictures/defence.webp';
import muscle from './pictures/muscle.webp';
import cilium from './pictures/cilium.webp';
import phage from './pictures/phage.webp';
import rod from './pictures/rod.webp';
import bud from './pictures/bud.webp';
import ldl from './pictures/ldl.webp';
import redcell from './pictures/redcell.webp';
import crawl from './pictures/crawl.webp';
import pull from './pictures/pull.webp';
import factory from './pictures/factory.webp';
import misfolded from './pictures/misfolded.webp';
import motor from './pictures/motor.webp';
import fork from './pictures/fork.webp';
import killer from './pictures/killer.webp';
import punch from './pictures/punch.webp';
import apoptosome from './pictures/apoptosome.webp';
import carboxysome from './pictures/carboxysome.webp';
import tracks from './pictures/tracks.webp';
import engines from './pictures/engines.webp';
import centriole from './pictures/centriole.webp';
import pdh from './pictures/pdh.webp';
import fat from './pictures/fat.webp';
import shredder from './pictures/shredder.webp';
import clot from './pictures/clot.webp';

/** Made by the app itself: open a place and save a picture. */
const PICTURES: Readonly<Record<string, string>> = {
  bacterium,
  slice,
  cells,
  envelope,
  walls,
  carboxysome,
  resistance,
  gene,
  ribosomes,
  mitochondrion,
  crista,
  chloroplast,
  tracks,
  engines,
  centriole,
  crawl,
  pull,
  factory,
  motor,
  fork,
  killer,
  punch,
  apoptosome,
  synapse,
  nucleus,
  virus,
  vaccine,
  defence,
  muscle,
  cilium,
  phage,
  rod,
  bud,
  redcell,
  ldl,
  misfolded,
  pdh,
  fat,
  shredder,
  clot,
  crispr,
};

/** What people see first. No word on it needs to be explained. */
export function Start() {
  const app = useApp();
  return (
    <div class="start">
      <header class="start-head">
        <h1>What it is like inside a cell</h1>
        <p>
          Thousands of molecules, in their real shapes and sizes, packed as tightly as in life. Pick
          a place and look around.
        </p>
        <div class="start-actions">
          <Button primary onClick={() => startTour(app)}>
            Take the tour. Eight minutes
          </Button>
        </div>
        <Show when={app.notice()}>
          {(text) => (
            <p class="field-error" role="alert">
              {text()}
            </p>
          )}
        </Show>
      </header>
      <For each={GROUPS}>
        {(group) => (
          <section class="place-group">
            <h2>{group.name}</h2>
            <ul class="places">
              <For each={group.scenes}>
                {(scene) => (
                  <li>
                    <button type="button" class="place" onClick={() => app.open(scene.id)}>
                      <img src={PICTURES[scene.id]} alt="" width="640" height="400" />
                      <strong>{scene.name}</strong>
                      <span>{scene.line}</span>
                    </button>
                  </li>
                )}
              </For>
            </ul>
          </section>
        )}
      </For>
    </div>
  );
}
