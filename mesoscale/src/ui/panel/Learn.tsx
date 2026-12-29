import { createEffect, createMemo, createSignal, For, Show } from 'solid-js';
import { GLOSSARY } from '../../learn/glossary';
import { SOURCES } from '../../learn/sources';
import { TOUR } from '../../learn/tour';
import { useApp } from '../../state/app';
import { Button } from '../primitives/Button';
import { startTour } from './start-tour';
import { Text } from './Term';

export function Learn() {
  const app = useApp();
  return (
    <Show when={app.tour() === null} fallback={<Tour />}>
      <div class="card-stack">
        <section>
          <h2>A tour of seventeen places</h2>
          <p>Twenty-one short steps, for people who have never thought about cells.</p>
          <Button primary onClick={() => startTour(app)}>
            Start the tour
          </Button>
        </section>
        <Words />
        <section>
          <h3>Where the numbers come from</h3>
          <ul class="plain-list">
            <For each={SOURCES}>
              {({ what, from, url }) => (
                <li>
                  {what}:{' '}
                  <a href={url} target="_blank" rel="noopener">
                    {from}
                  </a>
                </li>
              )}
            </For>
          </ul>
          <p>
            Where no source was found, a number is called rough on its card. Shapes were rounded off
            to balls of about half a nanometre to two nanometres.
          </p>
        </section>
        <section>
          <h3>Sister pages</h3>
          <ul class="plain-list">
            <li>
              <a href="https://heme-3mu.pages.dev/" target="_blank" rel="noopener">
                Heme
              </a>{' '}
              shows one protein, atom by atom.
            </li>
            <li>
              <a href="https://halite-2ur.pages.dev/" target="_blank" rel="noopener">
                Halite
              </a>{' '}
              shows crystals.
            </li>
          </ul>
          <p>
            <a href="./licenses.txt" target="_blank" rel="noopener">
              Licences
            </a>
          </p>
        </section>
      </div>
    </Show>
  );
}

function Words() {
  const app = useApp();
  let list!: HTMLElement;
  createEffect(app.word, (word) => {
    if (!word) return;
    const entry = list.querySelector<HTMLDetailsElement>(`#word-${word}`);
    if (!entry) return;
    entry.open = true;
    entry.scrollIntoView({ block: 'center' });
  });
  return (
    <section class="words" ref={(element) => (list = element)}>
      <h3>Words</h3>
      <div class="words">
        <For each={[...GLOSSARY].sort((p, q) => p.word.localeCompare(q.word))}>
          {({ id, word, short, more }) => (
            <details id={`word-${id}`}>
              <summary>{word}</summary>
              <p>{short}</p>
              <p>
                <Text text={more} />
              </p>
            </details>
          )}
        </For>
      </div>
    </section>
  );
}

function Tour() {
  const app = useApp();
  const at = () => app.tour() ?? 0;
  const step = createMemo(() => TOUR[at()]!);
  const [answered, setAnswered] = createSignal(-1);
  return (
    <section class="tour" aria-label="Tour">
      <header>
        <span class="faint">
          Step {at() + 1} of {TOUR.length}
        </span>
        <button type="button" class="link" onClick={() => app.setTour(null)}>
          Leave the tour
        </button>
      </header>
      <div class="card-stack">
        <section>
          <h2>{step().title}</h2>
          <For each={step().text}>
            {(text) => (
              <p>
                <Text text={text} />
              </p>
            )}
          </For>
        </section>
        <Show when={step().question}>
          {(question) => (
            <section>
              <p>
                <strong>{question().ask}</strong>
              </p>
              <Show
                when={answered() === at()}
                fallback={<Button onClick={() => setAnswered(at())}>Show the answer</Button>}
              >
                <p class="result">{question().answer}</p>
              </Show>
            </section>
          )}
        </Show>
      </div>
      <div class="button-row">
        <Button disabled={at() === 0} onClick={() => startTour(app, at() - 1)}>
          Back
        </Button>
        <Show
          when={at() < TOUR.length - 1}
          fallback={
            <Button
              primary
              onClick={() => {
                app.setTour(null);
                app.setTopic('intro');
              }}
            >
              Look around
            </Button>
          }
        >
          <Button primary onClick={() => startTour(app, at() + 1)}>
            Next
          </Button>
        </Show>
      </div>
    </section>
  );
}
