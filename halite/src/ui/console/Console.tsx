import { createEffect, createSignal, For, untrack } from 'solid-js';
import { downloadFile } from '../download';
import { IconButton } from '../primitives/Button';
import { MenuButton } from '../primitives/Menu';
import { useApp } from '../../state/app';
import { Prompt } from './Prompt';

/** Everything that was done, as commands, and a place to type more. */
export function Console(props: { focus: number; onClose: () => void }) {
  const app = useApp();
  const [text, setText] = createSignal('');
  let field!: HTMLTextAreaElement;
  let list!: HTMLUListElement;
  createEffect(
    () => props.focus,
    () => field.focus(),
  );
  createEffect(
    () => app.log().length,
    () => {
      list.scrollTop = list.scrollHeight;
    },
  );
  const commands = () =>
    app.log().flatMap(({ kind, text: line }) => (kind === 'command' ? [line] : []));
  const pick = () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.txt,.halite-script,text/plain';
    input.onchange = () => void input.files?.[0]?.text().then((script) => app.run(script));
    input.click();
  };
  return (
    <section class="console" aria-label="What I did">
      <div class="tab-bar">
        <span>What I did</span>
        <div class="button-group">
          <MenuButton
            icon="more"
            label="Scripts"
            items={[
              {
                label: 'Save as a script',
                detail: 'A text file with these commands',
                onSelect: () =>
                  downloadFile('halite.txt', new Blob([`${untrack(commands).join('\n')}\n`])),
              },
              { label: 'Run a script…', detail: 'Commands from a text file', onSelect: pick },
              { label: 'List all commands', onSelect: () => void app.run('help') },
            ]}
          />
          <IconButton icon="close" label="Close" onClick={() => props.onClose()} />
        </div>
      </div>
      <ul class="log" ref={list} aria-live="polite" tabindex={0} aria-label="Log">
        <For each={app.log()}>
          {({ kind, text: line }) => <li class={`log-${kind}`}>{line}</li>}
        </For>
      </ul>
      <Prompt
        ref={(element) => (field = element)}
        text={text()}
        onText={setText}
        onSubmit={(line) => {
          setText('');
          void app.run(line);
        }}
      />
    </section>
  );
}
