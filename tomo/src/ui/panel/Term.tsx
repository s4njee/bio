import type { JSX } from '@solidjs/web';
import { createMemo, createUniqueId, For, Show } from 'solid-js';
import { lookUp, readText } from '../../learn/glossary';
import { useApp } from '../../state/app';

const GAP = 6;

/** Above the word if there is room, and otherwise below it. */
function place(word: HTMLElement, note: HTMLElement) {
  const at = word.getBoundingClientRect();
  const { width, height } = note.getBoundingClientRect();
  const left = Math.max(GAP, Math.min(at.left, window.innerWidth - width - GAP));
  const above = at.top - height - GAP;
  note.style.left = `${left}px`;
  note.style.top = `${above >= GAP ? above : at.bottom + GAP}px`;
}

/** A technical word: its meaning on hover, and the longer explanation a click away. */
export function Term(props: { id: string; children?: JSX.Element }) {
  const app = useApp();
  const noteId = createUniqueId();
  let word: HTMLButtonElement | undefined;
  let note: HTMLSpanElement | undefined;
  const open = () => {
    if (!word || !note || note.matches(':popover-open')) return;
    note.showPopover();
    place(word, note);
  };
  const close = () => {
    if (note?.matches(':popover-open')) note.hidePopover();
  };
  return (
    <Show when={lookUp(props.id)} fallback={props.children}>
      {(entry) => (
        <span class="term-holder">
          <button
            ref={(element) => (word = element)}
            type="button"
            class="term"
            aria-describedby={noteId}
            onPointerEnter={open}
            onPointerLeave={close}
            onFocus={open}
            onBlur={close}
            onClick={() => {
              close();
              app.explain(entry().id);
            }}
          >
            {props.children ?? entry().word.toLowerCase()}
          </button>
          <span
            ref={(element) => (note = element)}
            class="term-note"
            role="tooltip"
            id={noteId}
            popover="manual"
          >
            <strong>{entry().word}</strong>
            <span>{entry().short}</span>
            <em>Click for more</em>
          </span>
        </span>
      )}
    </Show>
  );
}

/** Text in which [[words]] explain themselves, and some are stressed. */
export function Text(props: { text: string }) {
  const pieces = createMemo(() => readText(props.text));
  return (
    <For each={pieces()}>
      {(piece) => {
        switch (piece.kind) {
          case 'word':
            return <Term id={piece.id}>{piece.text}</Term>;
          case 'stress':
            return <em>{piece.text}</em>;
          default:
            return piece.text;
        }
      }}
    </For>
  );
}
