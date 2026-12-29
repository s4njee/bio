import { For } from 'solid-js';

/** A row of choices of which at most one is on. */
export function SegmentedControl<T extends string>(props: {
  label: string;
  options: readonly { value: T; label: string }[];
  /** null when none of them describes the current state. */
  value: T | null;
  onChange: (value: T) => void;
  disabled?: boolean;
  /** Three in a row, where there are too many for one row. */
  isGrid?: boolean;
}) {
  return (
    <div
      class={['segmented', { 'segmented-grid': !!props.isGrid }]}
      role="group"
      aria-label={props.label}
    >
      <For each={props.options}>
        {(option) => (
          <button
            type="button"
            aria-pressed={props.value === option.value ? 'true' : 'false'}
            disabled={props.disabled}
            onClick={() => props.onChange(option.value)}
          >
            {option.label}
          </button>
        )}
      </For>
    </div>
  );
}
