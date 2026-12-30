import { createSignal, Show } from 'solid-js';
import { useApp } from '../../state/app';
import { read, remember } from '../../state/preferences';
import { Button, IconButton } from '../primitives/Button';

const STEPS = [
  {
    title: 'This is a crystal, close up',
    text: 'Each ball is an atom. Drag to turn the crystal, and scroll or pinch to come closer.',
  },
  {
    title: 'Ask an atom',
    text: 'Point at an atom to see what it is. Click it to meet its neighbours in the panel.',
  },
  {
    title: 'Let it grow',
    text: 'The box is the smallest part that repeats. Pull the Grow slider to put more of them side by side.',
  },
  {
    title: 'Nothing can break',
    text: 'Try anything: Undo takes back every step. The panel explains what you see, in plain words first.',
  },
] as const;

const [step, setStep] = createSignal<number | null>(read('walkthrough') === 'done' ? null : 0);

export const replayWalkthrough = () => setStep(0);

/** Four hints for the first visit. */
export function Walkthrough() {
  const app = useApp();
  const end = () => {
    setStep(null);
    remember('walkthrough', 'done');
  };
  // Lessons and links bring their own words.
  const isOn = () =>
    step() !== null &&
    !new URLSearchParams(window.location.search).has('embed') &&
    app.status().kind === 'ready' &&
    app.topic() !== 'tours' &&
    app.model().scenes.length === 0;
  return (
    <Show when={isOn()}>
      <section class="walkthrough" aria-label="First steps">
        <header>
          <h2>{STEPS[step()!]!.title}</h2>
          <IconButton icon="close" label="Skip" onClick={end} />
        </header>
        <p>{STEPS[step()!]!.text}</p>
        <footer>
          <span class="number">
            {step()! + 1} of {STEPS.length}
          </span>
          <Button
            primary
            onClick={() => (step()! + 1 < STEPS.length ? setStep((n) => n! + 1) : end())}
          >
            {step()! + 1 < STEPS.length ? 'Next' : 'Done'}
          </Button>
        </footer>
      </section>
    </Show>
  );
}
