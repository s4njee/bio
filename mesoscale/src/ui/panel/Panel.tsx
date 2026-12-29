import { createMemo, Loading, lazy, Match, Show, Switch } from 'solid-js';
import { sceneOf } from '../../scenes';
import { useApp } from '../../state/app';
import { Tabs } from '../primitives/Tabs';
import { Crowding } from './Crowding';
import { Intro } from './Intro';
import { OneMolecule } from './OneMolecule';

const Learn = lazy(() => import('./Learn'), { export: 'Learn' });

const TABS = [
  { value: 'intro', label: 'Intro' },
  { value: 'molecule', label: 'Molecule' },
  { value: 'crowding', label: 'Crowding' },
  { value: 'learn', label: 'Learn' },
] as const;

/** Explains what is in the picture. */
export function Panel() {
  const app = useApp();
  const scene = createMemo(() => sceneOf(app.settings().scene ?? ''));
  return (
    <aside class="side-panel" aria-label="Explanations">
      <Tabs
        label="Explanations"
        tabs={TABS}
        value={app.topic()}
        onChange={(next) => next !== app.topic() && app.setTopic(next)}
        close={{ label: 'Hide the explanations', onClose: () => app.setPanel(false) }}
      >
        <Show when={scene()}>
          {(one) => (
            <Loading>
              <Switch>
                <Match when={app.topic() === 'intro'}>
                  <Intro scene={one()} />
                </Match>
                <Match when={app.topic() === 'molecule'}>
                  <OneMolecule scene={one()} />
                </Match>
                <Match when={app.topic() === 'crowding'}>
                  <Crowding scene={one()} />
                </Match>
                <Match when={app.topic() === 'learn'}>
                  <Learn />
                </Match>
              </Switch>
            </Loading>
          )}
        </Show>
      </Tabs>
    </aside>
  );
}
