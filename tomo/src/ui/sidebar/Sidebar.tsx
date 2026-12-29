import { createMemo, For } from 'solid-js';
import { SUBJECTS } from '../../body/subjects';
import { COOL_END, nameOf, WARM_END } from '../../engine/warmth';
import { useApp } from '../../state/app';
import { isShown } from '../../state/look';
import { SegmentedControl } from '../primitives/SegmentedControl';

/** All families of parts. The dot shows and hides one, and the name explains it. */
export function Sidebar(props: { onClose: () => void }) {
  const app = useApp();
  return (
    <nav class="sidebar" aria-label="Parts">
      <div class="sidebar-bar">
        <h1>
          <button
            type="button"
            class="home"
            title="Put everything back"
            onClick={() => {
              app.reset();
              props.onClose();
            }}
          >
            Tomo
          </button>
        </h1>
      </div>
      <SegmentedControl
        isGrid
        label="Which scan"
        options={SUBJECTS.map(({ id, name }) => ({ value: id, label: name }))}
        value={app.look().scan}
        onChange={(id) => {
          app.open(id);
          props.onClose();
        }}
      />
      <label class="light-slider">
        <span>Light</span>
        <span class="light-name">{nameOf(app.warmth())}</span>
        <input
          type="range"
          min={WARM_END}
          max={COOL_END}
          step="100"
          value={app.warmth()}
          aria-label="How warm the light is"
          aria-valuetext={nameOf(app.warmth())}
          onInput={(event) => app.setWarmth(Number(event.currentTarget.value))}
        />
      </label>
      <For each={app.subject().groups}>
        {(group) => {
          const families = createMemo(() =>
            app.subject().families.filter((one) => one.group === group.id),
          );
          const some = () => families().some((one) => isShown(app.look(), one));
          return (
            <section>
              <h2>
                {group.name}
                <button
                  type="button"
                  class="link"
                  aria-label={`${some() ? 'Hide' : 'Show'} all of: ${group.name}`}
                  onClick={() =>
                    app.toggle(
                      families().map(({ id }) => id),
                      !some(),
                    )
                  }
                >
                  {some() ? 'Hide' : 'Show'}
                </button>
              </h2>
              <ul>
                <For each={families()}>
                  {(family) => {
                    const on = () => isShown(app.look(), family);
                    return (
                      <li
                        class={[
                          'row',
                          { 'row-active': app.look().family === family.id, dimmed: !on() },
                        ]}
                      >
                        <button
                          type="button"
                          class="eye"
                          aria-pressed={on() ? 'true' : 'false'}
                          aria-label={`Show: ${family.name}`}
                          title={on() ? 'Hide it' : 'Show it'}
                          onClick={() => app.toggle([family.id], !on())}
                        >
                          <span class="dot" style={{ '--color': family.color }} />
                        </button>
                        <button
                          type="button"
                          class="row-main"
                          title={family.line}
                          onClick={() => {
                            app.setPanel(true);
                            app.choose(family.id);
                            props.onClose();
                          }}
                        >
                          <span class="row-name">{family.name}</span>
                        </button>
                      </li>
                    );
                  }}
                </For>
              </ul>
            </section>
          );
        }}
      </For>
    </nav>
  );
}
