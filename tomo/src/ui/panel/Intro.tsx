import { For, Match, Switch } from 'solid-js';
import { SUBJECTS } from '../../body/subjects';
import { useApp } from '../../state/app';
import { Button } from '../primitives/Button';
import { Text } from './Term';

export function Intro() {
  const app = useApp();
  return (
    <div class="card-stack">
      <section>
        <Switch>
          <Match when={app.look().scan === 'torso'}>
            <TorsoIntro />
          </Match>
          <Match when={app.look().scan === 'brain'}>
            <BrainIntro />
          </Match>
          <Match when={app.look().scan === 'heart'}>
            <HeartIntro />
          </Match>
        </Switch>
        <div class="button-row">
          <Button primary onClick={() => app.startTour()}>
            Take the tour. Five minutes
          </Button>
        </div>
      </section>
      <section>
        <h3>Three scans</h3>
        <div class="ideas">
          <For each={SUBJECTS}>
            {(one) => (
              <button
                type="button"
                class="idea"
                aria-pressed={app.look().scan === one.id ? 'true' : 'false'}
                onClick={() => app.open(one.id)}
              >
                <strong>{one.name}</strong>
                <span>{one.line}</span>
              </button>
            )}
          </For>
        </div>
      </section>
      <section>
        <h3>Peel {app.look().scan === 'torso' ? 'her' : 'it'}</h3>
        <ol class="ideas">
          <For each={app.subject().steps}>
            {(step, i) => (
              <li>
                <button
                  type="button"
                  class="idea"
                  aria-pressed={app.look().step === i() ? 'true' : 'false'}
                  onClick={() => app.peel(i())}
                >
                  <strong>{step.name}</strong>
                  <span>{step.text}</span>
                </button>
              </li>
            )}
          </For>
        </ol>
      </section>
      <section>
        <h3>What isn’t shown</h3>
        <Switch>
          <Match when={app.look().scan === 'torso'}>
            <TorsoMissing />
          </Match>
          <Match when={app.look().scan === 'brain'}>
            <BrainMissing />
          </Match>
          <Match when={app.look().scan === 'heart'}>
            <HeartMissing />
          </Match>
        </Switch>
      </section>
    </div>
  );
}

const TorsoIntro = () => (
  <>
    <h2>A real body, from a scan</h2>
    <p>
      <Text text="This is one woman of 73, as a [[ct|CT]] scanner saw her. Turn her, peel off layer after layer, pull the parts away from each other, or cut her open and see the scan itself." />
    </p>
    <p>Nothing here was drawn. Every shape is where that part of her was.</p>
  </>
);

const BrainIntro = () => (
  <>
    <h2>A real brain, from a scan</h2>
    <p>
      <Text text="It belonged to a woman of 58, and was given to science when she died. It lay in an [[mri|MRI]] scanner for about a hundred hours, which made one of the finest pictures of a whole human brain. Turn it, peel it, pull it apart, or cut it and see the scan itself." />
    </p>
    <p>
      Every fold is where it was in her. The names come from a map of a standard brain. The nerve
      fibres are an average of 39 other people, fitted to the same shape.
    </p>
  </>
);

const HeartIntro = () => (
  <>
    <h2>A living heart, from a scan</h2>
    <p>
      <Text text="An [[mri|MRI]] scanner filmed it while it beat. Turn it, make the muscle glass, pull it apart, or cut it and see the film itself. You can stop it at any moment, and go through the beat by hand." />
    </p>
    <p>
      <Text text="Every movement was measured. The scanner took 20 moments of the beat, [[cine|put together]] from several heartbeats. The shapes were worked out from slices 10 mm thick, so they are smoother and simpler than the real heart." />
    </p>
  </>
);

const TorsoMissing = () => (
  <ul class="plain-list">
    <li>
      Her skin and her face. She is a real person, and nobody should recognise her. On the slices,
      all that lies in front of her skull was blacked out.
    </li>
    <li>Fat, nerves, small vessels and most tendons. Nobody outlined them in this scan.</li>
    <li>
      Her legs below the hips and her arms from the elbows on. The scan ends there. The gallbladder
      is left out, because almost nothing of it could be found.
    </li>
    <li>
      Real colours. A scan knows only shades of grey, so the colours were chosen to tell the parts
      apart.
    </li>
  </ul>
);

const BrainMissing = () => (
  <ul class="plain-list">
    <li>Skull, skin and face. Only the brain was scanned, after it had been taken out.</li>
    <li>
      Exact borders between the folds. The map with the names was made for a standard brain, and no
      two brains are folded alike. The deep parts fit much better.
    </li>
    <li>
      Her own nerve fibres. The bundles you can light up were worked out from 39 living people. The
      sharp turns and the ends in the folds are the least certain. The small lights only show the
      course of a path. Real signals are far faster, and most bundles carry them both ways.
    </li>
    <li>
      All other fibres. Only the best known bundles are drawn, and of these a few in a hundred
      threads. The short fibres between neighbouring folds are missing.
    </li>
    <li>
      Vessels and the thin skins around the brain. They were taken away for the 3D picture. You can
      see some of them on the slices.
    </li>
    <li>
      What it was thinking. The scan shows how a brain is built, not what it does. What is said here
      about each part comes from other studies.
    </li>
    <li>
      A straight stem. It rested on its lower end after it was taken out, and that end is bent
      backwards. In a head it goes straight down.
    </li>
    <li>Real colours. A fresh brain is pinkish grey all over.</li>
  </ul>
);

const HeartMissing = () => (
  <ul class="plain-list">
    <li>
      Small things. The slices are fine in themselves but 10 mm thick. Slices from three directions
      were put together by a computer to fill the gaps, and moved by a few millimetres, because the
      person didn’t always breathe in equally far.
    </li>
    <li>
      The valves, the thin walls of three of the four rooms, and the arteries that feed the heart
      itself. Look at the slices to see traces of them.
    </li>
    <li>
      A doctor’s outlines. The borders of the rooms were set for this page, by eye and by
      brightness. Where one room ends and the next begins is a guess of a few millimetres.
    </li>
    <li>
      The turning of the muscle. A real heart also wrings itself a little, like a wet cloth. In
      these pictures muscle looks the same all over, so that can’t be followed.
    </li>
    <li>
      Who it is. The pictures say neither age nor sex, nor whether the heart is healthy. The
      collection holds healthy people and people with heart disease, and keeps a separate table of
      them, which wasn’t used here.
    </li>
    <li>
      Real colours and a real surface. The colours were chosen, and the fine texture was made up,
      because the scan is far too coarse to show one. Only the strands on the muscle follow nature:
      they wind around the heart, as real ones do.
    </li>
    <li>The lungs and ribs around it. You find those on the slices.</li>
  </ul>
);
