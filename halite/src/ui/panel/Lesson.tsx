import { createMemo, createSignal, For, Show } from 'solid-js';
import { useApp } from '../../state/app';
import { read, remember } from '../../state/preferences';
import { downloadFile } from '../download';
import { Button, IconButton } from '../primitives/Button';
import { isRight } from './answers';

const quoted = (text: string) => `"${text.replaceAll('"', '”').replace(/\s+/g, ' ').trim()}"`;

/** A teacher's scenes and questions, and a student's answers to them. */
export function Lesson() {
  const app = useApp();
  const model = () => app.model();
  const lesson = () => model().lesson;
  const isThere = () =>
    lesson().title !== '' || lesson().questions.length > 0 || model().scenes.length > 0;
  const [writing, setWriting] = createSignal(false);
  return (
    <div class="card-stack">
      <Show when={isThere() || writing()} fallback={<Empty onStart={() => setWriting(true)} />}>
        <section>
          <h2>{lesson().title || 'A lesson without a title'}</h2>
          <Show when={lesson().text}>
            <p>{lesson().text}</p>
          </Show>
        </section>
        <Scenes />
        <Answers />
        <details open={writing()} class="deeper">
          <summary>Change this lesson</summary>
          <Editor />
        </details>
      </Show>
    </div>
  );
}

function Empty(props: { onStart: () => void }) {
  return (
    <section>
      <h2>Make a lesson</h2>
      <p>
        Keep a few scenes, write a note to each, and add questions. Then share it as a link or a
        file. Everything is in the link itself; there is no account.
      </p>
      <p>
        Your students’ answers stay in their own browser until they save the worksheet and hand it
        in.
      </p>
      <Button primary onClick={() => props.onStart()}>
        Start one
      </Button>
    </section>
  );
}

function Scenes() {
  const app = useApp();
  const scenes = () => app.model().scenes;
  return (
    <Show when={scenes().length > 0}>
      <section>
        <h3>Scenes</h3>
        <ol class="scene-list">
          <For each={scenes()}>
            {({ name, note }) => (
              <li>
                <button
                  type="button"
                  class="tour-row"
                  onClick={() => void app.run(`scene go ${quoted(name)}`)}
                >
                  <strong>{name}</strong>
                  <Show when={note}>
                    <span>{note}</span>
                  </Show>
                </button>
              </li>
            )}
          </For>
        </ol>
      </section>
    </Show>
  );
}

function Answers() {
  const app = useApp();
  const lesson = () => app.model().lesson;
  const place = createMemo(() => `answers.${lesson().title || 'lesson'}`);
  const kept = createMemo((): Readonly<Record<string, string>> => {
    try {
      return JSON.parse(read(place()) ?? '{}') as Record<string, string>;
    } catch {
      return {};
    }
  });
  const [given, setGiven] = createSignal<Readonly<Record<string, string>>>({});
  const [checked, setChecked] = createSignal(false);
  const [name, setName] = createSignal('');
  const answerTo = (text: string) => given()[text] ?? kept()[text] ?? '';
  const answer = (text: string, value: string) => {
    const next = { ...kept(), ...given(), [text]: value };
    setGiven(next);
    setChecked(false);
    remember(place(), JSON.stringify(next));
  };
  const saveSheet = () => {
    const lines = [
      lesson().title || 'Lesson',
      `Name: ${name() || '…'}`,
      `Date: ${new Date().toLocaleDateString('en-GB')}`,
      '',
      ...lesson().questions.flatMap(({ text, answer: right }, i) => [
        `${i + 1}. ${text}`,
        `   ${answerTo(text) || '(no answer)'}${right ? (isRight(answerTo(text), right) ? '  ✓' : '  ✗') : ''}`,
        '',
      ]),
    ];
    downloadFile(
      `${(lesson().title || 'lesson').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.txt`,
      new Blob([lines.join('\n')], { type: 'text/plain' }),
    );
  };
  return (
    <Show when={lesson().questions.length > 0}>
      <section>
        <h3>Questions</h3>
        <ol class="quizzes">
          <For each={lesson().questions} keyed={({ text }) => text}>
            {(question, i) => (
              <li class="quiz">
                <label class="answer">
                  <span>
                    {i() + 1}. {question().text}
                  </span>
                  <textarea
                    rows={question().answer ? 1 : 3}
                    value={answerTo(question().text)}
                    onInput={(event) => answer(question().text, event.currentTarget.value)}
                  />
                </label>
                <p role="status" class="quiz-answer">
                  <Show when={checked() && question().answer}>
                    {isRight(answerTo(question().text), question().answer) ? 'Right.' : 'Not yet.'}
                  </Show>
                </p>
              </li>
            )}
          </For>
        </ol>
        <div class="button-row">
          <Show when={lesson().questions.some(({ answer: right }) => right)}>
            <Button onClick={() => setChecked(true)}>Check my answers</Button>
          </Show>
        </div>
        <label class="small-field">
          <span>Your name, for the worksheet only</span>
          <input
            type="text"
            autocomplete="off"
            value={name()}
            onInput={(event) => setName(event.currentTarget.value)}
          />
        </label>
        <Button onClick={saveSheet}>Save the worksheet</Button>
        <p class="faint">Your answers are kept in this browser and sent to nobody.</p>
      </section>
    </Show>
  );
}

function Editor() {
  const app = useApp();
  const lesson = () => app.model().lesson;
  const [scene, setScene] = createSignal('');
  const [question, setQuestion] = createSignal('');
  const [answer, setAnswer] = createSignal('');
  return (
    <div class="card-stack">
      <label class="small-field">
        <span>Title</span>
        <input
          type="text"
          value={lesson().title}
          onChange={(event) => void app.run(`lesson title ${quoted(event.currentTarget.value)}`)}
        />
      </label>
      <label class="small-field">
        <span>Introduction</span>
        <textarea
          rows={3}
          value={lesson().text}
          onChange={(event) => void app.run(`lesson text ${quoted(event.currentTarget.value)}`)}
        />
      </label>
      <form
        class="atom-form"
        onSubmit={(event) => {
          event.preventDefault();
          void app.run(`scene keep ${quoted(scene() || `Scene ${app.model().scenes.length + 1}`)}`);
          setScene('');
        }}
      >
        <label class="small-field">
          <span>Keep what is on the screen as</span>
          <input
            type="text"
            value={scene()}
            onInput={(event) => setScene(event.currentTarget.value)}
          />
        </label>
        <Button type="submit">Keep</Button>
      </form>
      <For each={app.model().scenes} keyed={({ name }) => name}>
        {(one) => (
          <div class="edit-row">
            <label class="small-field">
              <span>What to say about “{one().name}”</span>
              <textarea
                rows={2}
                value={one().note}
                onChange={(event) =>
                  void app.run(
                    `scene note ${quoted(one().name)} ${quoted(event.currentTarget.value)}`,
                  )
                }
              />
            </label>
            <IconButton
              icon="close"
              label={`Remove the scene ${one().name}`}
              onClick={() => void app.run(`scene remove ${quoted(one().name)}`)}
            />
          </div>
        )}
      </For>
      <form
        class="card-stack"
        onSubmit={(event) => {
          event.preventDefault();
          if (!question().trim()) return;
          void app.run(`question ${quoted(question())} ${quoted(answer())}`);
          setQuestion('');
          setAnswer('');
        }}
      >
        <label class="small-field">
          <span>A question</span>
          <input
            type="text"
            value={question()}
            onInput={(event) => setQuestion(event.currentTarget.value)}
          />
        </label>
        <label class="small-field">
          <span>Its answer, if Halite is to check it. Students could find it in the link.</span>
          <input
            type="text"
            value={answer()}
            onInput={(event) => setAnswer(event.currentTarget.value)}
          />
        </label>
        <div class="button-row">
          <Button type="submit">Add the question</Button>
        </div>
      </form>
      <For each={lesson().questions}>
        {({ text }, i) => (
          <div class="edit-row">
            <span>{text}</span>
            <IconButton
              icon="close"
              label={`Remove question ${i() + 1}`}
              onClick={() => void app.run(`question remove ${i() + 1}`)}
            />
          </div>
        )}
      </For>
      <p class="faint">When it is ready, choose Share at the top.</p>
    </div>
  );
}
