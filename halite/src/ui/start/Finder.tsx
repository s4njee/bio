import { createMemo, createSignal, Errored, For, Loading, Show } from 'solid-js';
import {
  findEntry,
  LIBRARY,
  type LibraryEntry,
  searchLibrary,
  type Shelf,
} from '../../data/library';
import { useApp } from '../../state/app';
import { opened } from '../../state/preferences';
import { subscripts } from '../../util/text';
import { Button } from '../primitives/Button';
import { TextField } from '../primitives/TextField';
import { Drawing, hasDrawing } from './Drawing';
import { Thumb } from './Thumb';

const SHELVES: readonly { readonly shelf: Shelf; readonly title: string; readonly note: string }[] =
  [
    {
      shelf: 'everyday',
      title: 'Things you know',
      note: 'Pick one to see how its atoms are arranged.',
    },
    {
      shelf: 'elements',
      title: 'Metals',
      note: 'The three common ways to stack metal atoms, and a rare one. Iron and gold are above.',
    },
    {
      shelf: 'one-to-one',
      title: 'One of each',
      note: 'As many atoms of one kind as of the other.',
    },
    { shelf: 'one-to-two', title: 'Two for one', note: 'Twice as many of one kind.' },
    { shelf: 'more', title: 'Oxides and more', note: 'Gems, perovskites, and a superconductor.' },
  ];

function Card(props: { entry: LibraryEntry; onOpen: () => void }) {
  return (
    <li>
      <button type="button" class="card" onClick={() => props.onOpen()}>
        <Show
          when={hasDrawing(props.entry.id)}
          fallback={
            <Errored fallback={<span class="drawing" />}>
              <Loading fallback={<span class="drawing" />}>
                <Thumb entry={props.entry} />
              </Loading>
            </Errored>
          }
        >
          <Drawing id={props.entry.id} />
        </Show>
        <strong>{props.entry.thing ?? props.entry.name}</strong>
        <span>
          {props.entry.thing ? `${props.entry.name}, ` : ''}
          {subscripts(props.entry.formula)}
        </span>
      </button>
    </li>
  );
}

/** Opens files from the computer. */
export function FileButton(props: { onOpened?: () => void }) {
  const app = useApp();
  let input!: HTMLInputElement;
  return (
    <>
      <Button onClick={() => input.click()}>Open a file…</Button>
      <input
        ref={input}
        type="file"
        class="sr-only"
        tabindex={-1}
        aria-label="A crystal file or a Halite session"
        accept=".cif,.vesta,.xyz,.extxyz,.vasp,.poscar,.contcar,.halite,.json,.txt"
        multiple
        onChange={(event) => {
          const files = [...(event.currentTarget.files ?? [])];
          event.currentTarget.value = '';
          props.onOpened?.();
          void app.openFiles(files);
        }}
      />
    </>
  );
}

/** The library as pictures, with a search field over it. */
export function Finder(props: { compact?: boolean; onOpened?: () => void }) {
  const app = useApp();
  const [text, setText] = createSignal('');
  const found = createMemo(() => searchLibrary(text()));
  const lately = opened().flatMap((id) => findEntry(id) ?? []);
  const number = () => /^\s*(?:cod\s*)?(\d{7})\s*$/i.exec(text())?.[1];
  const open = (name: string) => {
    props.onOpened?.();
    void app.run(`open ${name}`);
  };
  return (
    <div class={['finder', { 'finder-compact': !!props.compact }]}>
      <form
        class="finder-search"
        role="search"
        onSubmit={(event) => {
          event.preventDefault();
          const first = found()[0];
          if (number()) open(number()!);
          else if (first && text().trim()) open(first.id);
        }}
      >
        <TextField
          label="Find a crystal"
          icon="search"
          placeholder="Try pencil, rust, battery or TiO2"
          value={text()}
          onInput={setText}
          autofocus={!!props.compact}
        />
        <FileButton onOpened={() => props.onOpened?.()} />
      </form>
      <Show
        when={text().trim()}
        fallback={
          <>
            <Show when={lately.length > 0}>
              <section class="shelf" style={{ '--count': String(lately.length) }}>
                <h2>Where you were</h2>
                <ul class="cards">
                  <For each={lately}>
                    {(entry) => <Card entry={entry} onOpen={() => open(entry.id)} />}
                  </For>
                </ul>
              </section>
            </Show>
            <For each={SHELVES}>
              {({ shelf, title, note }) => {
                const entries = LIBRARY.filter((entry) => entry.shelf === shelf);
                return (
                  <section class="shelf" style={{ '--count': String(entries.length) }}>
                    <h2>{title}</h2>
                    <Show when={!props.compact}>
                      <p>{note}</p>
                    </Show>
                    <ul class="cards">
                      <For each={entries}>
                        {(entry) => <Card entry={entry} onOpen={() => open(entry.id)} />}
                      </For>
                    </ul>
                  </section>
                );
              }}
            </For>
          </>
        }
      >
        <Show when={number()}>
          {(id) => (
            <p>
              <button type="button" class="link" onClick={() => open(id())}>
                Open entry {id()} of the Crystallography Open Database
              </button>
            </p>
          )}
        </Show>
        <Show
          when={found().length > 0}
          fallback={
            <Show when={!number()}>
              <p class="finder-none">
                Nothing here is called that. Try the name of a material, such as glass or steel, or
                a formula. Halite also opens CIF, VESTA, POSCAR and XYZ files, and entries of the
                Crystallography Open Database by their seven-digit number.
              </p>
            </Show>
          }
        >
          <ul class="cards">
            <For each={found()}>
              {(entry) => <Card entry={entry} onOpen={() => open(entry.id)} />}
            </For>
          </ul>
        </Show>
      </Show>
    </div>
  );
}
