import { createEffect, For, Show } from 'solid-js';
import { elementName } from '../../model/describe';
import { useApp } from '../../state/app';
import { moveFocus } from '../primitives/focus';

/** What can be done with whatever is under the pointer. */
export function ContextMenu() {
  const app = useApp();
  let menu: HTMLDivElement | undefined;

  createEffect(app.menu, (at) => {
    if (!at || !menu) return;
    const element = menu;
    const { width, height } = element.getBoundingClientRect();
    element.style.left = `${Math.max(4, Math.min(at.x, window.innerWidth - width - 4))}px`;
    element.style.top = `${Math.max(4, Math.min(at.y, window.innerHeight - height - 4))}px`;
    element.querySelector('button')?.focus();
    const close = (event: Event) => {
      if (!element.contains(event.target as Node)) app.setMenu(null);
    };
    window.addEventListener('pointerdown', close, true);
    return () => window.removeEventListener('pointerdown', close, true);
  });

  const items = (): { label: string; text: string }[] => {
    const object = app.active();
    const place = app.menu()?.place;
    if (!object) return [];
    const { view } = object;
    if (!place) {
      return [
        { label: 'Show everything again', text: 'fit' },
        {
          label: view.cell ? 'Hide the unit cell' : 'Show the unit cell',
          text: `cell ${view.cell ? 'off' : 'on'}`,
        },
        {
          label: view.bonds ? 'Hide bonds' : 'Show bonds',
          text: `bonds ${view.bonds ? 'off' : 'on'}`,
        },
        ...(view.hidden.length > 0 ? [{ label: 'Show hidden atoms', text: 'show all' }] : []),
        ...(view.isolated ? [{ label: 'Stop fading the rest', text: 'isolate off' }] : []),
      ];
    }
    const { element } = place.atom.site;
    const name = elementName(element);
    return [
      { label: 'Go to this atom', text: `fit ${place.key}` },
      { label: 'Only this and its neighbours', text: `isolate ${place.key}` },
      { label: 'Only what is within 6 Å', text: `cut sphere ${place.key} 6` },
      { label: `Select all ${name}`, text: `select ${element}` },
      { label: `Hide all ${name}`, text: `hide ${element}` },
      { label: `Draw solids around ${name}`, text: `polyhedra ${element}` },
      ...(view.isolated ? [{ label: 'Stop fading the rest', text: 'isolate off' }] : []),
    ];
  };

  return (
    <Show when={app.menu()}>
      <div
        class="menu context-menu"
        role="menu"
        aria-label="What to do here"
        ref={(element) => (menu = element)}
        onKeyDown={(event) => {
          if (event.key === 'Escape') app.setMenu(null);
          else moveFocus(event, '[role="menuitem"]', 'vertical');
        }}
      >
        <For each={items()}>
          {({ label, text }) => (
            <button
              type="button"
              role="menuitem"
              tabindex={-1}
              onClick={() => {
                app.setMenu(null);
                void app.run(text);
              }}
            >
              {label}
            </button>
          )}
        </For>
      </div>
    </Show>
  );
}
