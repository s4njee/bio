import { createSignal, For, Show } from 'solid-js';
import type { Site } from '../../crystal';
import { describeFormula, elementName } from '../../model/describe';
import { colorizer } from '../../model/scene';
import type { CrystalObject } from '../../model/types';
import { useApp } from '../../state/app';
import { capital, count } from '../../util/text';
import { commandText } from '../../commands/parser';
import { elementsOf } from '../DrawingOptions';
import { IconButton } from '../primitives/Button';
import { Icon } from '../primitives/Icon';
import { MenuButton, PopoverButton } from '../primitives/Menu';
import { NAMED, toHex } from '../theme/element-colors';

/** What is open, down to each kind of place in it. */
export function Sidebar(props: { onClose: () => void; onOpen: () => void }) {
  const app = useApp();
  const run = (text: string) => void app.run(text);
  return (
    <nav class="sidebar" aria-label="Open crystals">
      <div class="sidebar-bar">
        <h1>
          <button
            type="button"
            class="home"
            title="Close everything and go to the main page. Undo brings it back."
            onClick={() => {
              void app.goHome();
              props.onClose();
            }}
          >
            Halite
          </button>
        </h1>
        <IconButton icon="plus" label="Open a crystal" onClick={() => props.onOpen()} />
      </div>
      <section>
        <h2>Crystals</h2>
        <Show
          when={app.model().objects.length > 0}
          fallback={<p class="sidebar-empty">Nothing is open yet.</p>}
        >
          <ul>
            <For each={app.model().objects}>
              {(object) => (
                <Crystal
                  object={object}
                  isActive={app.model().active === object.name}
                  onChosen={() => props.onClose()}
                />
              )}
            </For>
          </ul>
        </Show>
      </section>
      <Show when={app.active()}>
        <section>
          <h2>
            Views
            <IconButton icon="plus" label="Keep this view" onClick={() => run('scene keep')} />
          </h2>
          <Show
            when={app.model().scenes.length > 0}
            fallback={
              <p class="sidebar-empty">
                Keep a view with +, to come back to it or to make a lesson.
              </p>
            }
          >
            <ul>
              <For each={app.model().scenes}>
                {(scene) => (
                  <li class="row">
                    <button
                      type="button"
                      class="row-main"
                      title={scene.note}
                      onClick={() => {
                        run(commandText('scene', ['go', scene.name]));
                        props.onClose();
                      }}
                    >
                      <Icon name="image" />
                      <span class="row-name">{scene.name}</span>
                    </button>
                    <div class="row-controls">
                      <MenuButton
                        label={`What to do with ${scene.name}`}
                        items={[
                          {
                            label: 'Change it to what I see',
                            onSelect: () => run(commandText('scene', ['keep', scene.name])),
                          },
                          {
                            label: 'Remove',
                            danger: true,
                            onSelect: () => run(commandText('scene', ['remove', scene.name])),
                          },
                        ]}
                      />
                    </div>
                  </li>
                )}
              </For>
            </ul>
          </Show>
        </section>
      </Show>
    </nav>
  );
}

function Crystal(props: { object: CrystalObject; isActive: boolean; onChosen: () => void }) {
  const app = useApp();
  const run = (text: string) => void app.run(text);
  const beside = () => app.model().beside === props.object.name;
  return (
    <li>
      <div class={['row', { 'row-active': props.isActive }]}>
        <button
          type="button"
          class="row-main"
          aria-current={props.isActive ? 'true' : undefined}
          onClick={() => {
            if (!props.isActive) run(`show ${props.object.name}`);
            props.onChosen();
          }}
        >
          <Icon name="grid" />
          <span class="row-name">{props.object.crystal.name}</span>
          <span class="row-detail">{describeFormula(props.object.crystal)}</span>
        </button>
        <div class="row-controls">
          <MenuButton
            label={`What to do with ${props.object.crystal.name}`}
            items={[
              ...(props.isActive
                ? []
                : [
                    {
                      label: beside() ? 'Not side by side' : 'Show side by side',
                      onSelect: () => run(beside() ? 'beside off' : `beside ${props.object.name}`),
                    },
                  ]),
              { label: 'Select all atoms', onSelect: () => run('select all') },
              { label: 'Close', danger: true, onSelect: () => run(`close ${props.object.name}`) },
            ]}
          />
        </div>
      </div>
      <Show when={props.isActive}>
        <ul class="tree">
          <For each={elementsOf(props.object.crystal.sites)}>
            {(element) => (
              <Element
                element={element}
                object={props.object}
                sites={props.object.crystal.sites.filter((site) => site.element === element)}
              />
            )}
          </For>
        </ul>
      </Show>
    </li>
  );
}

function Element(props: { element: string; object: CrystalObject; sites: readonly Site[] }) {
  const [open, setOpen] = createSignal(false);
  const many = () => props.sites.length > 1;
  return (
    <li>
      <Part
        object={props.object}
        part={props.element}
        site={props.sites[0]!}
        name={capital(elementName(props.element))}
        n={props.sites.reduce((sum, { multiplicity }) => sum + multiplicity, 0)}
        expander={many() ? { open: open(), toggle: () => setOpen((on) => !on) } : null}
      />
      <Show when={many() && open()}>
        <ul class="tree">
          <For each={props.sites}>
            {(site) => (
              <li>
                <Part
                  object={props.object}
                  part={site.label}
                  site={site}
                  name={`Site ${site.label}`}
                  n={site.multiplicity}
                  expander={null}
                />
              </li>
            )}
          </For>
        </ul>
      </Show>
    </li>
  );
}

/** One row: an element, or one of its sites. */
function Part(props: {
  object: CrystalObject;
  part: string;
  site: Site;
  name: string;
  n: number;
  expander: { open: boolean; toggle: () => void } | null;
}) {
  const app = useApp();
  const run = (text: string) => void app.run(text);
  const hidden = () => props.object.view.hidden.includes(props.part);
  const color = () => {
    const atom = props.object.crystal.atoms.find(({ site }) => site === props.site)!;
    return toHex(colorizer(props.object)(atom, atom.position));
  };
  return (
    <div class={['row', { dimmed: hidden() }]}>
      <Show when={props.expander} fallback={<span class="row-expander" />}>
        {(expander) => (
          <button
            type="button"
            class="row-expander"
            aria-expanded={expander().open ? 'true' : 'false'}
            aria-label={`Sites of ${props.name}`}
            onClick={() => expander().toggle()}
          >
            <Icon name="chevron" />
          </button>
        )}
      </Show>
      <button
        type="button"
        class="row-main"
        title={`Select: ${count(props.n, 'atom')} in the cell`}
        onClick={() => run(`select ${props.part}`)}
      >
        <span class="row-name">{props.name}</span>
        <span class="row-detail">{props.n}</span>
      </button>
      <div class="row-controls">
        <PopoverButton label={`Colour of ${props.name}`} class="swatches" dot={color()}>
          {(close) => (
            <For each={Object.entries(NAMED)}>
              {([name, value]) => (
                <button
                  type="button"
                  role="menuitem"
                  class="swatch"
                  aria-label={name}
                  title={name}
                  tabindex={-1}
                  style={{ '--color': toHex(value) }}
                  onClick={() => {
                    close();
                    run(`color ${props.part} ${name}`);
                  }}
                />
              )}
            </For>
          )}
        </PopoverButton>
        <IconButton
          icon={hidden() ? 'eyeOff' : 'eye'}
          label={hidden() ? `Show ${props.name}` : `Hide ${props.name}`}
          onClick={() => run(`${hidden() ? 'show' : 'hide'} ${props.part}`)}
        />
      </div>
    </div>
  );
}
