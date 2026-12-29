import { createMemo, For, Match, Show, Switch } from 'solid-js';
import { familyNamed, familyOf, nameOf, noteOf } from '../../body/families';
import type { Part } from '../../body/load';
import { useApp } from '../../state/app';
import { Button } from '../primitives/Button';
import { Toggle } from '../primitives/Toggle';
import { Brightness } from './Brightness';
import { Fill } from './Fill';
import { Singles } from './Singles';
import { Text } from './Term';

/** 1721.3 → 1.7 litres, 155 → 155 ml. */
export function amount(cm3: number): string {
  if (cm3 >= 1000) return `${(cm3 / 1000).toFixed(1)} litres`;
  if (cm3 >= 10) return `${Math.round(cm3)} ml`;
  return `${cm3.toFixed(1)} ml`;
}

export function PartCard() {
  const app = useApp();
  const family = createMemo(() => familyNamed(app.look().family) ?? null);
  const all = createMemo(() =>
    (app.body()?.parts ?? [])
      .filter(({ id }) => familyOf(id) === family())
      .sort((p, q) => p.id.localeCompare(q.id, 'en', { numeric: true })),
  );
  const threads = createMemo(() =>
    (app.fibres() ?? []).filter(
      ({ id }) => familyOf(id) === family() && (!app.look().part || app.look().part === id),
    ),
  );
  /** All that can be picked one by one. */
  const ids = () => {
    const bundles = (app.fibres() ?? []).filter(({ id }) => familyOf(id) === family());
    return [...all(), ...bundles].map(({ id }) => id);
  };
  const chosen = createMemo(() => {
    const { part } = app.look();
    return part ? all().filter(({ id }) => id === part) : all();
  });
  const volume = () => chosen().reduce((sum, { cm3 }) => sum + cm3, 0);
  const brightness = () =>
    Math.round(chosen().reduce((sum, { hu, cm3 }) => sum + hu * cm3, 0) / (volume() || 1));
  /** Rooms fill and empty. The muscle doesn’t, and the arteries were cut off. */
  const Beating = () => {
    const ml = () => chosen()[0]?.beat ?? [0];
    const most = () => Math.max(...ml());
    const least = () => Math.min(...ml());
    const ms = () => app.body()?.beat?.ms ?? 1000;
    return (
      <section>
        <h3>In this scan</h3>
        <Show
          when={/pump|entry/.test(family()?.id ?? '')}
          fallback={
            <p>
              {amount(least())} to {amount(most())} during a beat
              {chosen().some(({ cut }) => cut)
                ? ', of the piece that is shown.'
                : ', so nearly the same all the time. Only its shape changes.'}
            </p>
          }
        >
          <dl class="facts">
            <div>
              <dt>Fullest</dt>
              <dd class="number">{amount(most())}</dd>
            </div>
            <div>
              <dt>Emptiest</dt>
              <dd class="number">{amount(least())}</dd>
            </div>
          </dl>
          <Fill ml={ml()} color={family()!.color} />
        </Show>
        <p class="faint">
          The heart beat {Math.round(60_000 / ms())} times a minute. These volumes come from thick
          slices and are rough.
        </p>
      </section>
    );
  };
  const Measured = () => (
    <section>
      <h3>In this scan</h3>
      <dl class="facts">
        <div>
          <dt>Volume</dt>
          <dd class="number">
            {amount(volume())}
            {chosen().some(({ cut }) => cut) ? ', cut off by the end of the scan' : ''}
          </dd>
        </div>
        <div>
          <dt>Brightness</dt>
          <dd class="number">
            {app.look().scan === 'torso'
              ? `${String(brightness()).replace('-', '−')} HU on average`
              : `${brightness()}, where ${app.subject().yardstick} is 100`}
          </dd>
        </div>
      </dl>
      <Show when={app.look().scan === 'torso'}>
        <Brightness at={brightness()} />
      </Show>
    </section>
  );
  /** The same family in both people. */
  const Compared = () => {
    const of = (who: string) => all().filter(({ id }) => id.endsWith(`_${who}`));
    const sum = (who: string, one: (part: Part) => number) =>
      of(who).reduce((all, part) => all + one(part), 0);
    const rows = () => [
      { name: 'Volume', tell: (who: string) => amount(sum(who, ({ cm3 }) => cm3)) },
      ...(/lungs|cloud/.test(family()!.id)
        ? [
            {
              name: 'Brightness',
              tell: (who: string) => {
                const hu = sum(who, (part) => part.hu * part.cm3) / sum(who, ({ cm3 }) => cm3);
                return `${String(Math.round(hu / 10) * 10).replace('-', '−')} HU`;
              },
            },
          ]
        : []),
      ...(family()!.group === 'air-lobes'
        ? [
            {
              name: 'All branches together',
              tell: (who: string) =>
                `${Math.round(sum(who, ({ tubes }) => tubes?.mm ?? 0) / 10)} cm`,
            },
            { name: 'Ends', tell: (who: string) => String(sum(who, (p) => p.tubes?.ends ?? 0)) },
          ]
        : []),
    ];
    return (
      <section>
        <h3>In these scans</h3>
        <table class="compare">
          <thead>
            <tr>
              <td />
              <For each={app.subject().people}>{({ name }) => <th scope="col">{name}</th>}</For>
            </tr>
          </thead>
          <tbody>
            <For each={rows()}>
              {({ name, tell }) => (
                <tr>
                  <th scope="row">{name}</th>
                  <For each={app.subject().people}>
                    {({ id }) => <td class="number">{tell(id)}</td>}
                  </For>
                </tr>
              )}
            </For>
          </tbody>
        </table>
        <p class="faint">
          {family()!.group === 'air-lobes'
            ? 'This counts what could be followed on each scan, not what is there. '
            : ''}
          Two people always differ. This is not a diagnosis.
        </p>
      </section>
    );
  };
  /** The tubes all have the same thickness, so only their length says something. */
  const Followed = () => {
    const cm = (k: 0 | 1) =>
      chosen().reduce((sum, { way }) => sum + way![k], 0) / chosen().length / 10;
    return (
      <section>
        <h3>In this scan</h3>
        <dl class="facts">
          <div>
            <dt>Length</dt>
            <dd class="number">about {Math.round(cm(0) + cm(1))} cm</dd>
          </div>
          <div>
            <dt>Followed on the scan</dt>
            <dd class="number">{cm(0).toFixed(0)} cm</dd>
          </div>
          <div>
            <dt>Filled in here</dt>
            <dd class="number">{cm(1).toFixed(0)} cm</dd>
          </div>
        </dl>
        <p class="faint">
          From where it leaves the cord to its{' '}
          <Text text="[[ganglion|knot]]. What was filled in keeps to the sac, but nobody has seen it." />
        </p>
      </section>
    );
  };
  /** What could be followed of an artery. */
  const Vessels = () => {
    const mm = () => chosen().reduce((sum, { tubes }) => sum + tubes!.mm, 0);
    const wide = (k: 0 | 1) => Math[k ? 'max' : 'min'](...chosen().map(({ wide }) => wide![k]));
    return (
      <section>
        <h3>In this scan</h3>
        <dl class="facts">
          <div>
            <dt>All branches together</dt>
            <dd class="number">
              {mm() < 1000 ? `${Math.round(mm() / 10)} cm` : `${(mm() / 1000).toFixed(1)} m`}
            </dd>
          </div>
          <div>
            <dt>Ends</dt>
            <dd class="number">{chosen().reduce((sum, { tubes }) => sum + tubes!.ends, 0)}</dd>
          </div>
          <div>
            <dt>Thickness</dt>
            <dd class="number">
              {wide(0)} to {wide(1)} mm
            </dd>
          </div>
        </dl>
        <p class="faint">
          This is what could be followed, not all there is. Arteries thinner than about half a
          millimetre look thicker here than they are.
        </p>
      </section>
    );
  };
  const isOwn = () => !!app.subject().fibres?.isOwn;
  const sum = (what: 'strands' | 'all') => threads().reduce((all, one) => all + one[what], 0);
  const Threads = () => (
    <section>
      <h3>{isOwn() ? 'Measured in this person' : 'From 39 other brains'}</h3>
      <Show when={threads().length} fallback={<p>Loading the fibres</p>}>
        <dl class="facts">
          <div>
            <dt>Length</dt>
            <dd class="number">
              about{' '}
              {Math.round(
                threads().reduce((sum, { mm, strands }) => sum + mm * strands, 0) /
                  threads().reduce((sum, { strands }) => sum + strands, 0) /
                  10,
              )}{' '}
              cm
            </dd>
          </div>
          <div>
            <dt>Threads drawn</dt>
            <dd class="number">
              {sum('strands').toLocaleString('en')}
              {isOwn() ? `, of ${sum('all').toLocaleString('en')} that were computed` : ''}
            </dd>
          </div>
        </dl>
      </Show>
      <p class="faint">
        <Text
          text={
            isOwn()
              ? 'A thread is a path that a computer [[tractography|worked out]], not a fibre that anyone saw. More threads don’t mean a stronger bundle.'
              : 'These come from an average, not from this brain. A [[tractography|computed]] thread stands for a great many real fibres.'
          }
        />
      </p>
    </section>
  );
  const Streams = () => (
    <section>
      <h3>In this scan</h3>
      <p>
        <strong class="number">{sum('strands')}</strong> branches could be followed to their tip.
      </p>
      <p class="faint">
        The scan shows where the arteries run, not how fast the blood is. The speed of the lights
        was made up. In life the blood goes much faster: from the neck to the tips in about a
        second.
      </p>
    </section>
  );
  return (
    <Show
      when={family()}
      keyed
      fallback={
        <div class="card-stack">
          <section>
            <h2>Pick a part</h2>
            <p>Click anything in the picture, on the slice, or in the list at the left.</p>
          </section>
        </div>
      }
    >
      {(one) => (
        <div class="card-stack">
          <section>
            <h2>
              <span class="dot" style={{ '--color': one.color }} />{' '}
              {app.look().part ? nameOf(app.look().part!) : one.name}
            </h2>
            <p>
              <strong>{one.line}.</strong>
            </p>
            <Show when={app.look().part && noteOf(app.look().part!)}>
              {(note) => <p class="part-note">{note()}</p>}
            </Show>
            <For each={one.text}>
              {(text) => (
                <p>
                  <Text text={text} />
                </p>
              )}
            </For>
            <div class="button-row">
              <Button onClick={() => app.approach()}>Go close</Button>
              <Button onClick={() => app.toggle([one.id], false)}>Hide</Button>
            </div>
            <Toggle
              label="Fade everything else"
              on={app.look().isAlone}
              onChange={(on) => app.change({ isAlone: on })}
            />
          </section>
          <Show
            when={one.isFibre}
            fallback={
              <Show
                when={app.body()?.beat}
                fallback={
                  <Show
                    when={app.subject().people}
                    fallback={
                      <Switch fallback={<Measured />}>
                        <Match when={chosen()[0]?.way}>
                          <Followed />
                        </Match>
                        <Match when={chosen()[0]?.wide}>
                          <Vessels />
                        </Match>
                      </Switch>
                    }
                  >
                    <Compared />
                  </Show>
                }
              >
                <Beating />
              </Show>
            }
          >
            <Show when={app.look().scan !== 'arteries'} fallback={<Streams />}>
              <Threads />
            </Show>
          </Show>
          <Singles />
          <Show when={ids().length > 1}>
            <section>
              <h3>One by one</h3>
              <div class="chips">
                <button
                  type="button"
                  class="chip"
                  aria-pressed={app.look().part ? 'false' : 'true'}
                  onClick={() => app.choose(one.id)}
                >
                  All
                </button>
                <For each={ids()}>
                  {(id) => (
                    <button
                      type="button"
                      class="chip"
                      aria-pressed={app.look().part === id ? 'true' : 'false'}
                      onClick={() => app.choose(id)}
                    >
                      {nameOf(id)}
                    </button>
                  )}
                </For>
              </div>
            </section>
          </Show>
        </div>
      )}
    </Show>
  );
}
