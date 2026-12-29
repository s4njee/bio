import { createMemo, For, Show } from 'solid-js';
import { molecule } from '../../molecules/molecules';
import { SCENES, type SceneSpec } from '../../scenes';
import { type Medicine, type Reach, textOf, type Way } from '../../scenes/texts';
import { useApp } from '../../state/app';
import { dotOf } from '../../state/colors';
import { Text } from './Term';

export function Intro(props: { scene: SceneSpec }) {
  const app = useApp();
  const text = createMemo(() => textOf(props.scene.id));
  const next = createMemo(() => SCENES[(SCENES.indexOf(props.scene) + 1) % SCENES.length]!);
  return (
    <div class="card-stack">
      <section>
        <h2>{props.scene.line}</h2>
        <For each={text().intro}>
          {(one) => (
            <p>
              <Text text={one} />
            </p>
          )}
        </For>
      </section>
      <LookFor scene={props.scene} />
      <Show when={text().ways}>{(list) => <Ways list={list()} />}</Show>
      <Show when={text().medicines}>{(list) => <Medicines list={list()} />}</Show>
      <section>
        <h3>What isn’t quite so</h3>
        <p>{text().honest}</p>
      </section>
      <section>
        <button type="button" class="idea" onClick={() => app.open(next().id)}>
          <strong>Next: {next().name}</strong>
          <span>{next().line}</span>
        </button>
      </section>
    </div>
  );
}

const REACH: Readonly<Record<Reach, string>> = { yes: 'works', some: 'on some', no: 'no use' };

/** Which medicine works on which sort of bacterium. */
function Medicines(props: { list: readonly Medicine[] }) {
  const app = useApp();
  return (
    <section>
      <h3>Which antibiotic works on which</h3>
      <ul class="medicines">
        <For each={props.list}>
          {(one) => (
            <li>
              <strong>
                <Show when={one.drawn}>
                  {(id) => (
                    <span
                      class="dot"
                      style={{ '--color': dotOf(molecule(id()), app.settings()) }}
                    />
                  )}
                </Show>
                {one.name}
              </strong>
              <span class="reaches">
                <span class="reach" data-reach={one.negative}>
                  Gram-negative: {REACH[one.negative]}
                </span>
                <span class="reach" data-reach={one.positive}>
                  Gram-positive: {REACH[one.positive]}
                </span>
              </span>
              <p>{one.why}</p>
            </li>
          )}
        </For>
      </ul>
      <p class="faint">
        This is the general rule, not advice on treatment. Many bacteria have become resistant, so a
        laboratory tests what still works on the one that made somebody ill.
      </p>
    </section>
  );
}

/** How bacteria get round medicines, and what can be done about it. */
function Ways(props: { list: readonly Way[] }) {
  return (
    <section>
      <h3>Five ways to resist</h3>
      <ul class="medicines ways">
        <For each={props.list}>
          {(one) => (
            <li>
              <strong>{one.name}</strong>
              <p>{one.how}</p>
              <p class="answer">
                <b>What helps:</b> {one.answer}
              </p>
            </li>
          )}
        </For>
      </ul>
      <p class="faint">This is the general picture, not advice on treatment.</p>
    </section>
  );
}

/** What is worth finding in a scene. */
export function LookFor(props: { scene: SceneSpec }) {
  const app = useApp();
  return (
    <section>
      <h3>Look for</h3>
      <ul class="ideas">
        <For each={textOf(props.scene.id).look}>
          {([id, text]) => (
            <li>
              <button
                type="button"
                class="idea look"
                onClick={() => {
                  app.change({ focus: id }, `pick out ${molecule(id).name}`);
                  app.pick(id);
                }}
              >
                <span class="dot" style={{ '--color': dotOf(molecule(id), app.settings()) }} />
                <span>
                  <strong>{molecule(id).name}</strong>
                  {text}
                </span>
              </button>
            </li>
          )}
        </For>
      </ul>
    </section>
  );
}
