import { For } from 'solid-js';
import { Dialog } from '../primitives/Dialog';
import { KEYS, MOUSE, TOUCH } from '../shortcuts';

export function ShortcutsDialog(props: { open: boolean; onClose: () => void }) {
  return (
    <Dialog title="Mouse, touch and keys" open={props.open} onClose={() => props.onClose()} wide>
      <div class="shortcuts">
        <For
          each={[
            { title: 'Mouse or trackpad', rows: MOUSE },
            { title: 'Touch', rows: TOUCH },
            { title: 'Keys', rows: KEYS },
          ]}
        >
          {({ title, rows }) => (
            <section>
              <h3>{title}</h3>
              <dl class="facts">
                <For each={rows}>
                  {([what, how]) => (
                    <div>
                      <dt>{what}</dt>
                      <dd>{how}</dd>
                    </div>
                  )}
                </For>
              </dl>
            </section>
          )}
        </For>
      </div>
    </Dialog>
  );
}
