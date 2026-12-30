import { createMemo, For, Show } from 'solid-js';
import { commonPlanes, formatIndices } from '../../crystal';
import { findEntry } from '../../data/library';
import { grainFaces, sharesOf } from '../../model/grain';
import type { CrystalObject, GrainSide } from '../../model/types';
import { useApp } from '../../state/app';
import { Choice, Slider } from '../DrawingOptions';
import { Button } from '../primitives/Button';
import { Term } from './Term';

const written = (sides: readonly GrainSide[]) =>
  `grain ${sides.map(({ hkl, far }) => `${hkl.join(' ')} at ${Math.round(far * 100) / 100}`).join(' ')}`;

/** The faces of a grain, and how fast each kind grows. */
export function Habit(props: { object: CrystalObject; sides: readonly GrainSide[] }) {
  const app = useApp();
  const crystal = () => props.object.crystal;
  const four = () => ['hexagonal', 'trigonal'].includes(crystal().system);
  const name = ({ hkl }: Pick<GrainSide, 'hkl'>) => formatIndices(hkl, '{}', four());
  const shares = createMemo(() => sharesOf(grainFaces(crystal(), props.sides), props.sides.length));
  const others = createMemo(() =>
    commonPlanes(crystal())
      .slice(0, 12)
      .filter((hkl) => !props.sides.some((side) => side.hkl.join() === hkl.join())),
  );
  const hasFaces = () => {
    const { source } = props.object;
    return source.kind === 'library' && Boolean(findEntry(source.id)?.faces);
  };
  const run = (sides: readonly GrainSide[], merge?: string) =>
    void app.run(written(sides), merge ? { merge } : {});
  return (
    <div class="habit">
      <p>
        A face that grows fast moves away from the middle, gets smaller, and is gone in the end. So
        the faces you see are the slow ones. Try it:
      </p>
      <For each={props.sides} keyed={({ hkl }) => hkl.join()}>
        {(side, i) => (
          <Slider
            label={`Speed of ${name(side())}`}
            min={0.2}
            max={2.5}
            step={0.05}
            value={side().far}
            text={shares()[i()]! < 0.002 ? 'gone' : `${Math.round(100 * shares()[i()]!)} %`}
            onInput={(far) =>
              run(
                props.sides.map((one, k) => (k === i() ? { ...one, far } : one)),
                `grain ${side().hkl.join()}`,
              )
            }
          />
        )}
      </For>
      <p class="faint">The numbers say how much of the surface each kind of face has.</p>
      <Show when={props.sides.length < 6 && others().length > 0}>
        <Choice<string>
          label="Add a kind of face"
          value=""
          options={[
            ['', 'Choose one'],
            ...others().map((hkl) => [hkl.join(' '), name({ hkl })] as const),
          ]}
          onChange={(text) => {
            const hkl = text.split(' ').map(Number) as unknown as GrainSide['hkl'];
            if (text)
              run([
                ...props.sides,
                { hkl, far: 1.1 * Math.max(...props.sides.map((one) => one.far)) },
              ]);
          }}
        />
      </Show>
      <div class="button-row">
        <Show when={hasFaces()}>
          <Button onClick={() => void app.run('grain on')}>As it often grows</Button>
        </Show>
        <Button onClick={() => void app.run('grain bonds')}>With the fewest broken bonds</Button>
      </div>
      <details>
        <summary>Two reasons for a shape</summary>
        <p>
          Left alone for long, a crystal takes the shape that costs the least energy: the one with
          the fewest broken bonds at its surface (<Term id="wulff">Wulff’s shape</Term>). Real ones
          are rarely left alone. What is dissolved around them slows some faces down and not others,
          and so the same mineral is found in many shapes.
        </p>
      </details>
    </div>
  );
}
