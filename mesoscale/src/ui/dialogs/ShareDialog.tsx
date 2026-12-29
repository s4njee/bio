import { createSignal } from 'solid-js';
import { useApp } from '../../state/app';
import { Button } from '../primitives/Button';
import { Dialog } from '../primitives/Dialog';

export function ShareDialog(props: { onClose: () => void }) {
  const app = useApp();
  const [said, setSaid] = createSignal('');
  // As it is now, and not as it changes while the window is open.
  const address = `${window.location.origin}${window.location.pathname}${app.link()}`;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(address);
      setSaid('Copied.');
    } catch {
      setSaid('The browser didn’t allow copying. Select the link instead.');
    }
  };
  return (
    <Dialog title="Share a link" open wide onClose={() => props.onClose()}>
      <p>
        It opens this place with the same view, style and crowding. Where each molecule was isn’t in
        it: they start afresh. Nothing is stored anywhere but in the link.
      </p>
      <div class="link-row">
        <input
          class="link-field"
          type="text"
          readonly
          aria-label="Link to this view"
          value={address}
          onFocus={(event) => event.currentTarget.select()}
        />
        <Button primary onClick={() => void copy()}>
          Copy
        </Button>
      </div>
      <p role="status">{said()}</p>
    </Dialog>
  );
}
