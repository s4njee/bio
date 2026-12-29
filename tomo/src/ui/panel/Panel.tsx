import { Match, Switch } from 'solid-js';
import { useApp } from '../../state/app';
import { Tabs } from '../primitives/Tabs';
import { Intro } from './Intro';
import { Learn } from './Learn';
import { PartCard } from './PartCard';
import { ScanCard } from './ScanCard';

const TABS = [
  { value: 'intro', label: 'Intro' },
  { value: 'part', label: 'Part' },
  { value: 'scan', label: 'Scan' },
  { value: 'learn', label: 'Learn' },
] as const;

/** Explains what is in the picture. */
export function Panel() {
  const app = useApp();
  return (
    <aside class="side-panel" aria-label="Explanations">
      <Tabs
        label="Explanations"
        tabs={TABS}
        value={app.topic()}
        onChange={(next) => next !== app.topic() && app.setTopic(next)}
        close={{ label: 'Hide the explanations', onClose: () => app.setPanel(false) }}
      >
        <Switch>
          <Match when={app.topic() === 'intro'}>
            <Intro />
          </Match>
          <Match when={app.topic() === 'part'}>
            <PartCard />
          </Match>
          <Match when={app.topic() === 'scan'}>
            <ScanCard />
          </Match>
          <Match when={app.topic() === 'learn'}>
            <Learn />
          </Match>
        </Switch>
      </Tabs>
    </aside>
  );
}
