import { For, Show } from 'solid-js';
import { useApp } from '../../state/app';

/** Picks one vertebra, without its neighbours. */
export function Singles() {
  const app = useApp();
  return (
    <Show when={app.subject().singles}>
      {(all) => (
        <section>
          <h3>One vertebra</h3>
          <div class="chips">
            <button
              type="button"
              class="chip"
              aria-pressed={app.look().single ? 'false' : 'true'}
              onClick={() => app.showSingle(null)}
            >
              All
            </button>
            <For each={all()}>
              {(one) => (
                <button
                  type="button"
                  class="chip"
                  aria-pressed={app.look().single === one ? 'true' : 'false'}
                  onClick={() => app.showSingle(one)}
                >
                  {one}
                </button>
              )}
            </For>
          </div>
          <p class="faint">Then use “Pull apart” below the picture to take it to pieces.</p>
        </section>
      )}
    </Show>
  );
}
