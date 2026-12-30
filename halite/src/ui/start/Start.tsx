import { Show } from 'solid-js';
import { useApp } from '../../state/app';
import { Button } from '../primitives/Button';
import { Finder } from './Finder';

/** What people see first: things they know, and not a word of chemistry. */
export function Start() {
  const app = useApp();
  return (
    <div class="start">
      <header class="start-head">
        <h1>Intro</h1>
        <p>
          Salt, ice, gold and the chips in your phone are crystals: the same small pattern of atoms,
          over and over. Pick one and look around.
        </p>
        <div class="start-actions">
          <Button primary onClick={() => void app.run('tour start')}>
            What is a crystal? Five minutes
          </Button>
          <Show when={app.last()}>
            <Button onClick={() => void app.openLast()}>Go on where I was</Button>
          </Show>
        </div>
        <Show when={app.notice()}>
          {(text) => (
            <p class="field-error" role="alert">
              {text()}
            </p>
          )}
        </Show>
        <Show when={app.log().findLast(({ kind }) => kind !== 'output')?.kind === 'error'}>
          <p class="field-error" role="alert">
            {app.log().findLast(({ kind }) => kind === 'error')?.text}
          </p>
        </Show>
        <Show when={app.pending().count > 0}>
          <p class="start-wait" role="status">
            <span class="spinner" /> {app.pending().activity || 'Opening…'}
          </p>
        </Show>
      </header>
      <Finder />
    </div>
  );
}
