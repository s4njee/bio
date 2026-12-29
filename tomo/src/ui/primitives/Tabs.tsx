import type { JSX } from '@solidjs/web';
import { createEffect, createUniqueId, For, Show } from 'solid-js';
import { IconButton } from './Button';
import { moveFocus } from './focus';

/** Tabs over one panel. The owner decides what the panel shows for `value`. */
export function Tabs<T extends string>(props: {
  label: string;
  tabs: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  /** Puts a button at the end that closes the panel. */
  close?: { readonly label: string; readonly onClose: () => void };
  children: JSX.Element;
}) {
  const id = createUniqueId();
  let panel!: HTMLDivElement;
  createEffect(
    () => props.value,
    () => {
      // It would stay as far down as it was in the last one.
      panel.scrollTop = 0;
    },
    { defer: true },
  );
  return (
    <div class="tabs">
      <div class="tab-bar">
        <div
          class="tab-list"
          role="tablist"
          aria-label={props.label}
          onKeyDown={(event) => moveFocus(event, '[role="tab"]', 'horizontal')}
        >
          <For each={props.tabs}>
            {(tab) => (
              <button
                type="button"
                role="tab"
                id={`${id}-${tab.value}`}
                aria-controls={`${id}-panel`}
                aria-selected={props.value === tab.value ? 'true' : 'false'}
                tabindex={props.value === tab.value ? 0 : -1}
                onFocus={() => props.onChange(tab.value)}
                onClick={() => props.onChange(tab.value)}
              >
                {tab.label}
              </button>
            )}
          </For>
        </div>
        <Show when={props.close}>
          {(close) => (
            <IconButton icon="close" label={close().label} onClick={() => close().onClose()} />
          )}
        </Show>
      </div>
      <div
        ref={panel}
        class="tab-panel"
        role="tabpanel"
        id={`${id}-panel`}
        aria-labelledby={`${id}-${props.value}`}
      >
        {props.children}
      </div>
    </div>
  );
}
