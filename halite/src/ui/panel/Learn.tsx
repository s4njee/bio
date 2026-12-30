import { createMemo, createSignal, For, Match, onSettled, Show, Switch, untrack } from 'solid-js';
import { type Peak, powderPattern } from '../../crystal';
import { isGlass } from '../../data/library';
import { GLOSSARY } from '../../learn/glossary';
import { commandsOf, findTour, type Step, type Tour, TOURS } from '../../learn/tours';
import { grainSizeOf, wavelengthOf } from '../../model/pattern';
import { activeObject, type CrystalObject } from '../../model/types';
import { useApp } from '../../state/app';
import { read, remember } from '../../state/preferences';
import { Button, IconButton } from '../primitives/Button';
import { TextField } from '../primitives/TextField';
import { Question } from './About';
import { Build } from './Build';
import { Lesson } from './Lesson';
import { Plot } from './Plot';
import { Text } from './Term';

const PAGES = [
  ['tours', 'Tours'],
  ['build', 'Build'],
  ['words', 'Words'],
  ['lesson', 'Lesson'],
] as const;

/** Tours, building a lattice, words, and lessons that a teacher has made. */
export function Learn() {
  const app = useApp();
  return (
    <>
      <nav class="pages" aria-label="Learn">
        <For each={PAGES}>
          {([topic, name]) => (
            <button
              type="button"
              aria-current={app.topic() === topic ? 'page' : undefined}
              onClick={() => app.openTopic(topic)}
            >
              {name}
            </button>
          )}
        </For>
      </nav>
      <Switch>
        <Match when={app.topic() === 'tours'}>
          <Tours />
        </Match>
        <Match when={app.topic() === 'build'}>
          <Build />
        </Match>
        <Match when={app.topic() === 'words'}>
          <Words />
        </Match>
        <Match when={app.topic() === 'lesson'}>
          <Lesson />
        </Match>
      </Switch>
    </>
  );
}

function Tours() {
  const app = useApp();
  const tour = createMemo(() => {
    const asked = app.tour();
    return asked ? findTour(asked.id) : null;
  });
  return (
    <Show when={tour()} fallback={<TourList />}>
      {/* Asking for the same tour again starts it over. */}
      <Show when={app.tour()?.asked} keyed>
        <Player tour={tour()!} />
      </Show>
    </Show>
  );
}

function TourList() {
  const app = useApp();
  return (
    <div class="card-stack">
      <section>
        <h2>Guided tours</h2>
        <p>Each takes a few minutes. You can turn the crystal and try things at any step.</p>
        <ul class="tour-list">
          <For each={TOURS}>
            {({ id, title, about, minutes }) => (
              <li>
                <button type="button" class="tour-row" onClick={() => app.chooseTour(id)}>
                  <strong>{title}</strong>
                  <span>
                    {about} {minutes} minutes{read(`tour.${id}`) === 'done' ? ', finished' : ''}.
                  </span>
                </button>
              </li>
            )}
          </For>
        </ul>
      </section>
    </div>
  );
}

const showsPattern = (step: Step) => /\b(?:peaks|pattern)\b/.test(step.show);

function Player(props: { tour: Tour }) {
  const app = useApp();
  // The component is made anew for each tour.
  const tour = untrack(() => props.tour);
  const [at, setAt] = createSignal(0);
  const step = () => tour.steps[at()]!;
  const isLast = () => at() === tour.steps.length - 1;
  const go = (to: number) => {
    setAt(to);
    if (to === tour.steps.length - 1) remember(`tour.${tour.id}`, 'done');
    void app.present(tour.title, commandsOf(tour.steps[to]!), `tour ${tour.id}`);
  };
  onSettled(() => go(0));
  const others = () => TOURS.filter(({ id }) => id !== tour.id).slice(0, 3);
  return (
    <section class="tour" aria-label={tour.title}>
      <header>
        <p class="faint">
          {tour.title}, step {at() + 1} of {tour.steps.length}
        </p>
        <IconButton icon="close" label="Leave the tour" onClick={() => app.chooseTour(null)} />
      </header>
      <div class="meter" aria-hidden="true">
        <span style={{ width: `${(100 * (at() + 1)) / tour.steps.length}%` }} />
      </div>
      <div aria-live="polite" class="card-stack">
        <Show when={step()} keyed>
          {(now) => (
            <section>
              <h2>{now.title}</h2>
              <p>
                <Text text={now.text} />
              </p>
              <Show when={showsPattern(now)}>
                <Patterns />
              </Show>
              <Show when={now.question}>
                {(question) => (
                  <ol class="quizzes">
                    <Question quiz={question()} />
                  </ol>
                )}
              </Show>
            </section>
          )}
        </Show>
        <Show when={isLast()}>
          <section>
            <h3>Where this story ends</h3>
            <p>{tour.beyond}</p>
          </section>
        </Show>
      </div>
      <footer class="button-row">
        <Button disabled={at() === 0} onClick={() => go(at() - 1)}>
          Back
        </Button>
        <Show
          when={!isLast()}
          fallback={
            <Button primary onClick={() => app.openTopic('about')}>
              Explore it yourself
            </Button>
          }
        >
          <Button primary onClick={() => go(at() + 1)}>
            Next
          </Button>
        </Show>
        <Button onClick={() => go(at())}>Show it again</Button>
      </footer>
      <Show when={isLast()}>
        <p class="faint">Or go on with:</p>
        <ul class="chips">
          <For each={others()}>
            {({ id, title }) => (
              <li>
                <button type="button" class="chip" onClick={() => app.chooseTour(id)}>
                  {title}
                </button>
              </li>
            )}
          </For>
        </ul>
      </Show>
    </section>
  );
}

/** The patterns that a step of a tour is about. */
function Patterns() {
  const app = useApp();
  const [chosen, setChosen] = createSignal<string | null>(null);
  const wavelength = () => wavelengthOf(app.model().pattern);
  const objects = createMemo(() => {
    const model = app.model();
    return [
      activeObject(model),
      model.objects.find(({ name }) => name === model.pattern.compare),
    ].filter((one): one is CrystalObject => !!one);
  });
  return (
    <For each={objects()} keyed={({ name }) => name}>
      {(object) => (
        <Plot
          name={object().crystal.name}
          peaks={powderPattern(object().crystal, { wavelength: wavelength() })}
          wavelength={wavelength()}
          size={grainSizeOf(object(), app.model().pattern.size)}
          shown={chosen()}
          {...(isGlass(object())
            ? { bare: true }
            : {
                onChoose: (peak: Peak) => {
                  setChosen(peak.hkl.join());
                  void app.run(`show ${object().name}; plane ${peak.hkl.join(' ')} family`);
                },
              })}
        />
      )}
    </For>
  );
}

function Words() {
  const app = useApp();
  const [query, setQuery] = createSignal('');
  const found = createMemo(() => {
    const word = query().trim().toLowerCase();
    const all = [...GLOSSARY].sort((p, q) => p.word.localeCompare(q.word));
    return word
      ? all.filter((entry) => `${entry.word} ${entry.short}`.toLowerCase().includes(word))
      : all;
  });
  /** Brings the word that was asked for into view, and opens it. */
  const reveal = (element: HTMLDetailsElement, id: string) => {
    if (app.word() !== id) return;
    element.open = true;
    requestAnimationFrame(() => element.scrollIntoView({ block: 'start' }));
  };
  return (
    <Show when={app.word() ?? 'all'} keyed>
      <div class="card-stack">
        <section>
          <h2>Words</h2>
          <TextField
            label="Look up a word"
            placeholder="Look up a word"
            icon="search"
            value={query()}
            onInput={setQuery}
          />
          <Show when={found().length > 0} fallback={<p>There is no such word here.</p>}>
            <div class="words">
              <For each={found()} keyed={({ id }) => id}>
                {(entry) => (
                  <details ref={(element) => reveal(element, entry().id)}>
                    <summary>{entry().word}</summary>
                    <p>{entry().short}</p>
                    <p>
                      <Text text={entry().more} />
                    </p>
                    <Show when={entry().show}>
                      {(show) => <Button onClick={() => void app.run(show())}>Show me</Button>}
                    </Show>
                  </details>
                )}
              </For>
            </div>
          </Show>
        </section>
      </div>
    </Show>
  );
}
