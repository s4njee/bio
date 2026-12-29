import { Show } from 'solid-js';
import { useApp } from '../../state/app';
import { Button, IconButton } from '../primitives/Button';
import { SegmentedControl } from '../primitives/SegmentedControl';

const ANSWERS = [
  { value: 'one', label: 'One direction' },
  { value: 'all', label: 'All directions' },
] as const;

/** Switches between the two answers for each spot of white matter. */
export function SpotBar() {
  const app = useApp();
  return (
    <div class="beat-bar spot-bar">
      <SegmentedControl
        label="What each spot shows"
        options={ANSWERS}
        value={app.look().spots}
        onChange={(next) => app.showSpots(next)}
      />
      <Show
        when={app.spotTrouble()}
        fallback={app.spots() ? null : <span role="status">Loading</span>}
      >
        <Button onClick={() => app.loadField()}>It didn’t load. Try again</Button>
      </Show>
      <IconButton icon="close" label="Back to the fibres" onClick={() => app.showSpots(null)} />
    </div>
  );
}
