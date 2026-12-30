import { Show } from 'solid-js';
import { Dialog } from '../primitives/Dialog';
import { Finder } from '../start/Finder';

export function OpenDialog(props: { open: boolean; onClose: () => void }) {
  return (
    <Dialog title="Open a crystal" open={props.open} onClose={() => props.onClose()} large>
      <Show when={props.open}>
        <Finder compact onOpened={() => props.onClose()} />
      </Show>
    </Dialog>
  );
}
