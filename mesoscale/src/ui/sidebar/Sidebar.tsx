import { createEffect, createMemo, createSignal, For, Show } from 'solid-js';
import { molecule } from '../../molecules/molecules';
import { GROUPS, type SceneSpec } from '../../scenes';
import { useApp } from '../../state/app';
import { dotOf } from '../../state/colors';
import { read, remember } from '../../state/preferences';
import { type Count, countsIn, countText } from '../counts';
import { IconButton } from '../primitives/Button';
import { Icon } from '../primitives/Icon';

/** Where to go, and what is there. */
export function Sidebar(props: { onClose: () => void }) {
  const app = useApp();
  const kinds = createMemo((): [string, Count][] => {
    const stage = app.stage();
    return stage ? [...countsIn(stage, app.settings().crowding)] : [];
  });
  /** Which headings are open. The one with the current place opens by itself. */
  const [open, setOpen] = createSignal<readonly string[]>(
    (read('headings') ?? '').split('|').filter(Boolean),
  );
  const change = (names: readonly string[]) => {
    setOpen(names);
    remember('headings', names.join('|'));
  };
  createEffect(
    () => app.settings().scene,
    (scene) => {
      const name = GROUPS.find(({ scenes }) => scenes.some(({ id }) => id === scene))?.name;
      if (name) setOpen((before) => (before.includes(name) ? before : [...before, name]));
    },
  );
  return (
    <nav class="sidebar" aria-label="Places and molecules">
      <div class="sidebar-bar">
        <h1>
          <button
            type="button"
            class="home"
            title="Go to the main page"
            onClick={() => {
              app.close();
              props.onClose();
            }}
          >
            Mesoscale
          </button>
        </h1>
      </div>
      <div class="headings">
        <For each={GROUPS}>
          {(group, i) => {
            const isOpen = () => open().includes(group.name);
            return (
              <section>
                <h2>
                  <button
                    type="button"
                    class="heading"
                    aria-expanded={isOpen() ? 'true' : 'false'}
                    aria-controls={`heading-${i()}`}
                    onClick={() =>
                      change(
                        isOpen()
                          ? open().filter((name) => name !== group.name)
                          : [...open(), group.name],
                      )
                    }
                  >
                    <Icon name="chevron" />
                    <span class="row-name">{group.name}</span>
                    <span class="row-detail number">{group.scenes.length}</span>
                  </button>
                </h2>
                <ul id={`heading-${i()}`} hidden={!isOpen()}>
                  <For each={group.scenes}>
                    {(scene) => <Place scene={scene} onChosen={props.onClose} />}
                  </For>
                </ul>
              </section>
            );
          }}
        </For>
      </div>
      <Show when={app.stage()}>
        <section>
          <h2>
            What is in it
            <Show when={app.settings().focus ?? app.settings().hidden.length}>
              <button
                type="button"
                class="link"
                onClick={() => app.change({ focus: null, hidden: [] }, 'show all kinds')}
              >
                Show all
              </button>
            </Show>
          </h2>
          <ul>
            <For each={kinds()} keyed={([id]) => id}>
              {(entry) => <Kind id={entry()[0]} count={entry()[1]} onChosen={props.onClose} />}
            </For>
          </ul>
        </section>
      </Show>
    </nav>
  );
}

function Place(props: { scene: SceneSpec; onChosen: () => void }) {
  const app = useApp();
  const isOpen = () => app.settings().scene === props.scene.id;
  return (
    <li class={['row', { 'row-active': isOpen() }]}>
      <button
        type="button"
        class="row-main"
        aria-current={isOpen() ? 'page' : undefined}
        title={props.scene.line}
        onClick={() => {
          app.setTour(null);
          app.open(props.scene.id);
          props.onChosen();
        }}
      >
        <Icon name="image" />
        <span class="row-name">{props.scene.name}</span>
      </button>
    </li>
  );
}

function Kind(props: { id: string; count: Count; onChosen: () => void }) {
  const app = useApp();
  const one = () => molecule(props.id);
  const isOnly = () => app.settings().focus === props.id;
  const isHidden = () => app.settings().hidden.includes(props.id);
  const toggleHidden = () => {
    const { hidden } = app.now();
    app.change(
      {
        hidden: hidden.includes(props.id)
          ? hidden.filter((id) => id !== props.id)
          : [...hidden, props.id],
      },
      `${isHidden() ? 'show' : 'hide'} ${one().name}`,
    );
  };
  return (
    <li class={['row', { 'row-active': isOnly(), dimmed: isHidden() }]}>
      <button
        type="button"
        class="row-main"
        aria-pressed={isOnly() ? 'true' : 'false'}
        title={isOnly() ? 'Show all kinds again' : `Pick out ${one().name}`}
        onClick={() => {
          const focus = isOnly() ? null : props.id;
          app.change(
            {
              focus,
              hidden: app.now().hidden.filter((id) => id !== props.id),
            },
            focus ? `pick out ${one().name}` : 'show all kinds',
          );
          if (focus) app.pick(focus);
          else app.choose(null);
          props.onChosen();
        }}
      >
        <span class="dot" style={{ '--color': dotOf(one(), app.settings()) }} />
        <span class="row-name">{one().name}</span>
        <span class="row-detail number">{countText(props.count)}</span>
      </button>
      <IconButton
        icon={isHidden() ? 'eyeOff' : 'eye'}
        label={`${isHidden() ? 'Show' : 'Hide'} ${one().name}`}
        onClick={toggleHidden}
      />
    </li>
  );
}
