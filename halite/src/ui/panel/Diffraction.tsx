import { createMemo, createSignal, For, Show } from 'solid-js';
import {
  ABSENCES,
  centringSteps,
  type Crystal,
  distance,
  formatIndices,
  type Peak,
  powderPattern,
  type Vec3,
  WAVELENGTHS,
  wrap,
} from '../../crystal';
import { fullName } from '../../commands/registry';
import { isGlass, LIBRARY } from '../../data/library';
import { grainSizeOf, unexplained, wavelengthOf } from '../../model/pattern';
import type { CrystalObject } from '../../model/types';
import { useApp } from '../../state/app';
import { BYTE_ORDER_MARK, toCsvText } from '../../util/csv';
import { count, list } from '../../util/text';
import { Choice, Slider } from '../DrawingOptions';
import { downloadFile } from '../download';
import { Button } from '../primitives/Button';
import { Toggle } from '../primitives/Toggle';
import { Bragg } from './Bragg';
import { OneCrystal } from './OneCrystal';
import { Plot, plotFigure } from './Plot';
import { Term, Text } from './Term';
import { toBlob } from '../../state/pictures';

/** Only the atoms that aren't copies of others by the lattice's centring. */
function withoutCentring(crystal: Crystal) {
  const steps = centringSteps(crystal.operations);
  const kept: Vec3[] = [];
  const keep = new Set(
    crystal.atoms.filter(({ position }) => {
      const isCopy = kept.some((one) =>
        steps.some((step) => {
          const moved = one.map((x, i) => wrap(x + step[i]!)) as unknown as Vec3;
          return crystal.cell.distance(moved, position) < 0.05 && distance(moved, one) > 1e-3;
        }),
      );
      if (!isCopy) kept.push(position);
      return !isCopy;
    }),
  );
  return (atom: Crystal['atoms'][number]) => keep.has(atom);
}

/** A pattern from a diffractometer, to lay under the calculated one. */
function Measured(props: { peaks: readonly Peak[] }) {
  const app = useApp();
  let input!: HTMLInputElement;
  const measured = () => app.model().pattern.measured;
  const strange = createMemo(() => {
    const one = measured();
    return one ? unexplained(one.points, props.peaks) : [];
  });
  return (
    <>
      <input
        ref={input}
        type="file"
        class="sr-only"
        tabindex={-1}
        aria-label="A measured pattern"
        accept=".xy,.xye,.csv,.dat,.asc,.txt"
        onChange={async (event) => {
          const file = event.currentTarget.files?.[0];
          event.currentTarget.value = '';
          if (!file) return;
          const name = file.name.replaceAll('"', '');
          app.addFile(name, await file.text());
          void app.run(`pattern measured "${name}"`);
        }}
      />
      <Show
        when={measured()}
        fallback={<Button onClick={() => input.click()}>Lay a measured pattern over it…</Button>}
      >
        <p>
          <Show
            when={strange().length > 0}
            fallback="Every peak that stands out in the measurement can be from this crystal."
          >
            {strange().length === 1
              ? 'One peak of the measurement isn’t'
              : `${count(strange().length, 'peak')} of the measurement aren’t`}{' '}
            from this crystal: at{' '}
            {list(
              strange()
                .slice(0, 6)
                .map((angle) => `${angle.toFixed(1)}°`),
            )}
            {strange().length > 6 ? ' and more' : ''}. Something else may be in the powder, or the
            X-rays were of another wavelength.
          </Show>
        </p>
        <Button onClick={() => void app.run('pattern measured off')}>Remove the measurement</Button>
      </Show>
    </>
  );
}

export function Diffraction(props: { object: CrystalObject }) {
  const app = useApp();
  const pattern = () => app.model().pattern;
  const wavelength = () => wavelengthOf(pattern());
  const crystal = () => props.object.crystal;
  const peaks = createMemo((): Peak[] =>
    powderPattern(crystal(), {
      wavelength: wavelength(),
      ...(pattern().corners ? { keep: withoutCentring(crystal()) } : {}),
    }),
  );
  const other = createMemo(
    () =>
      app
        .model()
        .objects.find(({ name }) => name === pattern().compare && name !== props.object.name) ??
      null,
  );
  const otherPeaks = createMemo(() => {
    const one = other();
    return one ? powderPattern(one.crystal, { wavelength: wavelength() }) : [];
  });
  const glass = () => isGlass(props.object);
  const sizeOf = (object: CrystalObject) => grainSizeOf(object, pattern().size);
  const [shown, setShown] = createSignal<string | null>(null);
  const choose = (peak: Peak) => {
    setShown(peak.hkl.join());
    void app.run(`plane ${peak.hkl.join(' ')} family`);
  };
  const strong = () => peaks().filter(({ intensity }) => intensity >= 0.5);
  const isTube = () => pattern().source in WAVELENGTHS;
  const savePicture = async () => {
    const canvas = await plotFigure(
      [
        {
          name: crystal().name,
          peaks: peaks(),
          size: sizeOf(props.object),
          bare: glass(),
          measured: pattern().measured,
        },
        ...(other()
          ? [
              {
                name: other()!.crystal.name,
                peaks: otherPeaks(),
                size: sizeOf(other()!),
                bare: isGlass(other()!),
              },
            ]
          : []),
      ],
      wavelength(),
    );
    downloadFile(`${props.object.name}-pattern.png`, await toBlob(canvas));
  };
  const saveTable = () => {
    const rows = [
      ['h', 'k', 'l', '2θ (°)', 'd (Å)', 'Multiplicity', 'Intensity (%)'],
      ...strong().map(({ hkl, angle, spacing, multiplicity, intensity }) => [
        ...hkl.map(String),
        angle.toFixed(3),
        spacing.toFixed(4),
        String(multiplicity),
        intensity.toFixed(1),
      ]),
    ];
    downloadFile(
      `${props.object.name}-pattern.csv`,
      new Blob([BYTE_ORDER_MARK, toCsvText(rows)], { type: 'text/csv' }),
    );
  };
  return (
    <div class="card-stack">
      <section>
        <h2>What X-rays see</h2>
        <Show when={glass()}>
          <p>
            <Text text="No planes, so no sharp [[peak|peaks]]. What is left is one broad hump, called a halo. It says that there are favourite distances between atoms, and no more order than that. The curve is stretched to fill the plot: next to the peaks of quartz, which has the same atoms, it would be very low." />
          </p>
        </Show>
        <p hidden={glass()}>
          <Text text="A powder of this crystal scatters [[x-rays|X-rays]] strongly at a few angles only. This [[powder-pattern|pattern]] is its fingerprint. Click a [[peak]] to see which planes make it." />
        </p>
        <Plot
          name={crystal().name}
          peaks={peaks()}
          wavelength={wavelength()}
          size={sizeOf(props.object)}
          shown={shown()}
          {...(glass() ? { bare: true } : { onChoose: choose })}
          measured={pattern().measured}
        />
        <Measured peaks={peaks()} />
        <Show when={other()}>
          {(one) => (
            <Plot
              name={one().crystal.name}
              peaks={otherPeaks()}
              wavelength={wavelength()}
              size={sizeOf(one())}
              bare={isGlass(one())}
              shown={null}
            />
          )}
        </Show>
        <Choice<string>
          label="Compare with"
          value={other()?.name ?? 'off'}
          options={[
            ['off', 'Nothing'],
            ...(other() && !LIBRARY.some(({ id }) => id === other()!.name)
              ? [[other()!.name, other()!.crystal.name] as const]
              : []),
            ...LIBRARY.filter(({ id }) => id !== props.object.name).map(
              ({ id, name }) => [id, name] as const,
            ),
          ]}
          onChange={(name) => void app.run(`pattern compare ${name}`)}
        />
      </section>
      <Show when={crystal().centring !== 'P'}>
        <section>
          <h3>
            <Term id="absence">Why peaks are missing</Term>
          </h3>
          <p>{ABSENCES[crystal().centring]}</p>
          <p>Leave out the atoms that the centring adds, and see peaks appear that they cancel.</p>
          <Toggle
            label="Without the centring atoms"
            on={pattern().corners}
            onChange={(on) => void app.run(`pattern corners ${on ? 'on' : 'off'}`)}
          />
        </section>
      </Show>
      <Show when={!glass()}>
        <Bragg object={props.object} peaks={strong()} wavelength={wavelength()} />
        <OneCrystal object={props.object} />
      </Show>
      <section>
        <h3>The experiment</h3>
        <Choice<string>
          label="X-rays from"
          value={pattern().source}
          options={[
            ...Object.entries(WAVELENGTHS).map(
              ([tube, length]) => [tube, `${fullName(tube)}, ${length.toFixed(3)} Å`] as const,
            ),
            ...(isTube() ? [] : [[pattern().source, `${pattern().source} Å`] as const]),
          ]}
          onChange={(tube) => void app.run(`pattern xray ${tube}`)}
        />
        <Slider
          label="Crystal size"
          min={0.3}
          max={3}
          step={0.05}
          value={Math.log10(pattern().size)}
          text={`${pattern().size} nm`}
          onInput={(x) =>
            void app.run(`pattern size ${Math.max(2, Math.round(10 ** x))}`, {
              merge: 'pattern-size',
            })
          }
        />
        <p>
          The smaller the crystals in the powder, the broader the peaks: with few planes, waves that
          don’t quite fit aren’t cancelled fully.
        </p>
      </section>
      <details hidden={glass()}>
        <summary>All peaks as a table</summary>
        <div class="table-scroll">
          <table class="table">
            <thead>
              <tr>
                <th scope="col">Plane</th>
                <th scope="col" class="number">
                  2θ
                </th>
                <th scope="col" class="number">
                  d in Å
                </th>
                <th scope="col" class="number">
                  <Term id="multiplicity">Sets</Term>
                </th>
                <th scope="col" class="number">
                  Strength
                </th>
              </tr>
            </thead>
            <tbody>
              <For each={strong()}>
                {(peak) => (
                  <tr>
                    <th scope="row">
                      <button type="button" class="link" onClick={() => choose(peak)}>
                        {formatIndices(peak.hkl)}
                        {peak.also.length > 0
                          ? ` ${peak.also.map((one) => formatIndices(one)).join(' ')}`
                          : ''}
                      </button>
                    </th>
                    <td class="number">{peak.angle.toFixed(2)}°</td>
                    <td class="number">{peak.spacing.toFixed(3)}</td>
                    <td class="number">{peak.multiplicity}</td>
                    <td class="number">{peak.intensity.toFixed(0)} %</td>
                  </tr>
                )}
              </For>
            </tbody>
          </table>
        </div>
      </details>
      <div class="button-row">
        <Show when={!glass()}>
          <Button onClick={saveTable}>Save the table</Button>
        </Show>
        <Button onClick={() => void savePicture()}>Save the picture</Button>
      </div>
      <p class="faint">
        Worked out from the atoms in the cell, for a perfect powder. A measured pattern also has a
        background.
      </p>
    </div>
  );
}
