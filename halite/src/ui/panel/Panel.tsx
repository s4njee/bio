import { createMemo, lazy, Loading, Match, Show, Switch } from 'solid-js';
import { isGlass } from '../../data/library';
import { type Topic, useApp } from '../../state/app';
import { Tabs } from '../primitives/Tabs';
import { About } from './About';
import { Atoms } from './Atoms';
import { Packing } from './Packing';
import { Planes } from './Planes';

const Diffraction = lazy(() => import('./Diffraction'), { export: 'Diffraction' });
const Learn = lazy(() => import('./Learn'), { export: 'Learn' });

const TABS = [
  { value: 'about', label: 'About' },
  { value: 'atoms', label: 'Atoms' },
  { value: 'packing', label: 'Packing' },
  { value: 'planes', label: 'Planes' },
  { value: 'diffraction', label: 'X-rays' },
  { value: 'tours', label: 'Learn' },
] as const satisfies readonly { value: Topic; label: string }[];

type Tab = (typeof TABS)[number]['value'];

/** Tours, building, words and lessons share a tab. */
const tabOf = (topic: Topic): Tab =>
  TABS.some(({ value }) => value === topic) ? (topic as Tab) : 'tours';

/** A glass has no layers to cut along. */
const NoPlanes = () => (
  <section>
    <h2>No planes in a glass</h2>
    <p>
      In a crystal, atoms lie in layers that repeat, and planes are how to name them. In a glass
      there are none. That is also why glass doesn’t split along flat faces: it breaks in curves.
    </p>
  </section>
);

/** Explains what is on the screen. */
export function Panel() {
  const app = useApp();
  const tab = createMemo(() => tabOf(app.topic()));
  return (
    <aside class="side-panel" aria-label="Explanations">
      <Tabs
        label="Explanations"
        tabs={TABS}
        value={tab()}
        // The Learn tab stays with whatever it shows.
        onChange={(next) => next !== tab() && app.openTopic(next)}
        close={{ label: 'Hide the explanations', onClose: () => app.setPanel(false) }}
      >
        {/* A tour can start with nothing open. */}
        <Show when={tab() === 'tours'}>
          <Loading>
            <Learn />
          </Loading>
        </Show>
        <Show when={tab() !== 'tours' && app.active()}>
          {(object) => (
            <Loading>
              <Switch>
                <Match when={tab() === 'about'}>
                  <About object={object()} />
                </Match>
                <Match when={tab() === 'atoms'}>
                  <Atoms object={object()} />
                </Match>
                <Match when={tab() === 'packing'}>
                  <Packing object={object()} />
                </Match>
                <Match when={tab() === 'planes'}>
                  <Show when={!isGlass(object())} fallback={<NoPlanes />}>
                    <Planes object={object()} />
                  </Show>
                </Match>
                <Match when={tab() === 'diffraction'}>
                  <Diffraction object={object()} />
                </Match>
              </Switch>
            </Loading>
          )}
        </Show>
      </Tabs>
    </aside>
  );
}
