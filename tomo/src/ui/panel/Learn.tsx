import { createEffect, createMemo, createSignal, For, Match, Show, Switch } from 'solid-js';
import { GLOSSARY } from '../../learn/glossary';
import { NOT_A_DIAGNOSIS } from '../../body/airways';
import { useApp } from '../../state/app';
import { Button } from '../primitives/Button';
import { Text } from './Term';

const SISTERS = [
  ['AP', 'https://ap.mk7s.dev/', 'explains the whole body, with drawn models.'],
  ['Tissue', 'https://cell.mk7s.dev/', 'shows how living cells sit together.'],
  ['Mesoscale', 'https://mesoscale.mk7s.dev/', 'shows how crowded it is in a cell.'],
  ['Heme', 'https://heme-3mu.pages.dev/', 'shows proteins, atom by atom.'],
] as const;

export function Learn() {
  const app = useApp();
  return (
    <Show when={app.tour() === null} fallback={<Tour />}>
      <div class="card-stack">
        <section>
          <h2>
            A tour through{' '}
            {app.subject().people ? 'two pairs of lungs' : `one ${app.subject().what}`}
          </h2>
          <p>
            {app.subject().tour.length} short steps. You don’t need to know anything about bodies or
            scans.
          </p>
          <Button primary onClick={() => app.startTour()}>
            Start the tour
          </Button>
        </section>
        <Words />
        <section>
          <h3>Whose scan this is</h3>
          <Switch>
            <Match when={app.look().scan === 'torso'}>
              <TorsoCredit />
            </Match>
            <Match when={app.look().scan === 'brain'}>
              <BrainCredit />
            </Match>
            <Match when={app.look().scan === 'heart'}>
              <HeartCredit />
            </Match>
            <Match when={app.look().scan === 'fibres'}>
              <PersonCredit />
            </Match>
            <Match when={app.look().scan === 'spine'}>
              <SpineCredit />
            </Match>
            <Match when={app.look().scan === 'roots'}>
              <RootCredit />
            </Match>
            <Match when={app.look().scan === 'airways'}>
              <AirwayCredit />
            </Match>
            <Match when={app.look().scan === 'arteries'}>
              <ArteryCredit />
            </Match>
          </Switch>
          <p>
            This page is for learning. Don’t use it to judge a scan of your own. Ask your doctor.
          </p>
        </section>
        <section>
          <h3>Where this comes from</h3>
          <ul class="plain-list">
            <For each={app.subject().sources}>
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
        </section>
        <section>
          <h3>Sister pages</h3>
          <ul class="plain-list">
            <For each={SISTERS}>
              {([name, url, what]) => (
                <li>
                  <a href={url} target="_blank" rel="noopener">
                    {name}
                  </a>{' '}
                  {what}
                </li>
              )}
            </For>
          </ul>
          <p>
            Licences:{' '}
            <a href="./licenses/Inter.txt" target="_blank" rel="noopener">
              Inter
            </a>
            ,{' '}
            <a href="./licenses/OpenMono.txt" target="_blank" rel="noopener">
              Open Mono
            </a>
            ,{' '}
            <a href="./licenses/three.txt" target="_blank" rel="noopener">
              Three.js
            </a>
          </p>
        </section>
      </div>
    </Show>
  );
}
const HeartCredit = () => (
  <>
    <p>
      Person SCD0004501 of the Sunnybrook Cardiac Data, from the Sunnybrook Health Sciences Centre
      in Toronto. The names had been removed. Perry Radau and others collected it, and the Cardiac
      Atlas Project hands it out for any use, under{' '}
      <a href="https://creativecommons.org/publicdomain/zero/1.0/" target="_blank" rel="noopener">
        CC0
      </a>
      .
    </p>
    <p>
      Made here: the 3D pictures between the slices, the borders of the rooms, and the movement,
      which a computer followed from moment to moment.
    </p>
  </>
);

const PersonCredit = () => (
  <>
    <p>
      One person of the dataset EDDEN on OpenNeuro, number ds004666, from the scan with points of
      1.5 mm. Jose Pedro Manzano-Patron, Steen Moeller and others made it to test how noise can be
      taken out of such pictures. They gave it away for any use, under the licence{' '}
      <a href="https://creativecommons.org/publicdomain/zero/1.0/" target="_blank" rel="noopener">
        CC0
      </a>
      .
    </p>
    <p>
      Made here: the shapes, the directions, the paths and the bundles. The directions come from two
      methods, the diffusion tensor and constrained spherical deconvolution, computed with the free
      program DIPY. The paths set out from each of 215,841 spots of white matter, and 197,450 of
      them were kept. For the arch and the path along the temporal lobe the computer set out again,
      more densely, and added 608,601 paths.
    </p>
  </>
);

const SpineCredit = () => (
  <>
    <p>
      Patient 5 of the SPIDER collection, a man of 35, scanned in one of four Dutch hospitals
      between 2019 and 2022. The names had been removed. Jasper van der Graaf and others at the
      Radboud University Medical Center put it together. It is under the licence{' '}
      <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">
        CC BY 4.0
      </a>
      , which allows this use.
    </p>
    <p>
      Changed here: the outlines were smoothed, and each vertebra was split into its body, its arch
      and its projections. The cord and the roots were told from the liquid by how bright they are.
      T11 and the disc below it were left out.
    </p>
  </>
);

const RootCredit = () => (
  <>
    <p>
      Volunteer 4 of 14 of a collection from Fudan University in Shanghai, scanned in 2023 and
      shared with their written consent. Jionghui Liu and others made it to help plan implants that
      stimulate the spinal cord. It is under the licence{' '}
      <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">
        CC BY 4.0
      </a>
      , which allows this use.
    </p>
    <p>
      Theirs are the outlines of the cord and of the upper sac, the points along the roots, and the
      places of the knots.
    </p>
    <p>
      Changed or made here: the lower sac, the threads without a name, and the way of the roots
      below the fine slices. In the 3D model of the collection that way is one smooth curve, which
      leaves the sac at S1 and S2.
    </p>
  </>
);

const ArteryCredit = () => (
  <>
    <p>
      One healthy man, born in 1982, who agreed in writing that all his data may be public. He was
      scanned many times in Magdeburg, Germany. Falk Lüsebrink and others shared the scans as
      OpenNeuro dataset ds003563, under{' '}
      <a href="https://creativecommons.org/publicdomain/zero/1.0/" target="_blank" rel="noopener">
        CC0
      </a>
      , so they are free for any use.
    </p>
    <p>
      Theirs are the scans, two of the blood with points 0.25 and 0.15 mm apart and one of the whole
      head. A camera followed every small movement of his head while he was scanned.
    </p>
    <p>
      Made here: the outlines, the lines through the arteries, their names and their thickness. None
      of that came with the scans.
    </p>
  </>
);

const AirwayCredit = () => (
  <>
    <p>
      <strong>{NOT_A_DIAGNOSIS}</strong>
    </p>
    <p>
      Persons 4 and 19 of the 27 in the AeroPath collection of St. Olavs hospital in Trondheim,
      Norway. All were patients of 52 to 84 years who were being examined for lung cancer, and
      agreed in writing. Karen-Helene Støverud and others put it together. The files don’t say what
      either person had. It is under the licence{' '}
      <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">
        CC BY 4.0
      </a>
      , which allows this use.
    </p>
    <p>
      Theirs are the scans and the outlines of the airways and of the lungs. A lung doctor checked
      the airways for the collection.
    </p>
    <p>
      Changed or made here: the outlines were smoothed, the airways were split and named by where
      they go, and vessels and cloudy patches were found by a computer.
    </p>
  </>
);

const TorsoCredit = () => (
  <>
    <p>
      Person s1369 of the TotalSegmentator dataset, version 2.0.1, from the University Hospital
      Basel. The hospital removed the names. The dataset is under the licence{' '}
      <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">
        CC BY 4.0
      </a>
      , which allows this use.
    </p>
    <p>
      Changed here: the outlines were smoothed and thinned out, stray bits were removed, and the
      table was cut away. The vessels in the lungs, the forearms and the muscles without a name were
      added by brightness.
    </p>
  </>
);

const BrainCredit = () => (
  <>
    <p>
      The brain of a woman of 58 who had no illness of the brain. It was given to science when she
      died. Brian Edlow and others at the Massachusetts General Hospital scanned it, and gave the
      scan away for any use, under the licence{' '}
      <a href="https://creativecommons.org/publicdomain/zero/1.0/" target="_blank" rel="noopener">
        CC0
      </a>
      .
    </p>
    <p>
      They also stretched it to the shape of a standard brain, so volumes here aren’t exactly hers.
      The scan holds points of a tenth of a millimetre. This page uses the version with half a
      millimetre.
    </p>
    <p>
      The shapes were made here, by how bright each spot is. The names come from a map of the
      standard brain. Her folds run differently, so the borders between two folds are only roughly
      right. The deep parts fit better.
    </p>
    <p>
      The nerve fibres aren’t hers. They come from the{' '}
      <a href="https://zenodo.org/records/7308510" target="_blank" rel="noopener">
        atlas
      </a>{' '}
      by Maëlig Chauvel, Bastien Herlin, Ivy Uszynski and Cyril Poupon, made from scans of 39 people
      of the Human Connectome Project, under{' '}
      <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">
        CC BY 4.0
      </a>
      . Changes: 38 of its 39 bundles are shown, with about 3 threads in 100. They were smoothed,
      loose ones were left out, and they were cut off where they left her brain.
    </p>
    <p>
      The map was made on the standard brain of the Montreal Neurological Institute: copyright ©
      1993–2004 Louis Collins, McConnell Brain Imaging Centre, Montreal Neurological Institute,
      McGill University.
    </p>
  </>
);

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
  const step = createMemo(() => app.subject().tour[at()]!);
  const [answered, setAnswered] = createSignal(-1);
  return (
    <section class="tour" aria-label="Tour">
      <header>
        <span class="faint">
          Step {at() + 1} of {app.subject().tour.length}
        </span>
        <button type="button" class="link" onClick={() => app.leaveTour()}>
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
                <p class="result">
                  <Text text={question().answer} />
                </p>
              </Show>
            </section>
          )}
        </Show>
      </div>
      <div class="button-row">
        <Button disabled={at() === 0} onClick={() => app.startTour(at() - 1)}>
          Back
        </Button>
        <Show
          when={at() < app.subject().tour.length - 1}
          fallback={
            <Button primary onClick={() => app.leaveTour()}>
              Look around
            </Button>
          }
        >
          <Button primary onClick={() => app.startTour(at() + 1)}>
            Next
          </Button>
        </Show>
      </div>
    </section>
  );
}
