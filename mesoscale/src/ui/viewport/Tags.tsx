import { createEffect, createMemo, createSignal, For, onSettled } from 'solid-js';
import { project } from '../../engine/camera';
import { molecule } from '../../molecules/molecules';
import type { Film } from '../../scenes';
import type { Tag } from '../../scenes/tags';
import { useApp } from '../../state/app';
import { isLight } from '../../state/pictures';
import { EDGE, layOut, type Side } from './tag-layout';

/** Room for the scale bar and buttons above, and for the steps below. */
const TOP = 52;
const BELOW = 12;

/** Names the molecules of a reaction, and says what each is doing right now. */
export function Tags(props: { film: Film }) {
  const app = useApp();
  let layer!: HTMLElement;
  const boxes = new Map<string, HTMLButtonElement>();
  const lines = new Map<string, SVGGElement>();
  const sides = new Map<string, Side>();
  const spots = new Map<string, { left: number; top: number }>();
  const [size, setSize] = createSignal({ width: 0, height: 0, bottom: 0 });

  onSettled(() => {
    const bar = layer.parentElement?.querySelector<HTMLElement>('.film-bar');
    const watcher = new ResizeObserver(() => {
      const { width, height } = layer.getBoundingClientRect();
      setSize({ width, height, bottom: (bar?.offsetTop ?? height) - BELOW });
    });
    watcher.observe(layer);
    if (bar) watcher.observe(bar);
    return () => watcher.disconnect();
  });

  const step = createMemo(() =>
    Math.max(
      0,
      props.film.steps.findLastIndex(([from]) => app.phase() >= from),
    ),
  );
  const pointOf = (tag: Tag) => (app.stage() ? app.pointAt(tag.point) : null);
  const shown = createMemo(
    () =>
      props.film.tags.filter(
        (tag) =>
          tag.says[step()] !== undefined &&
          !app.settings().hidden.includes(tag.molecule) &&
          pointOf(tag) !== null,
      ),
    { equals: (a, b) => a.length === b.length && a.every((one, i) => one === b[i]) },
  );
  const nameOf = (tag: Tag) => {
    const names = Object.entries(tag.names ?? {}).filter(([from]) => Number(from) <= step());
    return names.at(-1)?.[1] ?? tag.name;
  };
  const textOf = (tag: Tag) => {
    const text = tag.says[step()];
    return typeof text === 'function' ? text(app.phase()) : (text ?? '');
  };
  const colorOf = (tag: Tag) => {
    const { color, paint, parts } = molecule(tag.molecule);
    const [dark, light] = parts?.[tag.part ?? 0] ?? [color, paint];
    return isLight(app.settings()) ? light : dark;
  };

  let before = 0;
  createEffect(
    () => ({
      phase: app.phase(),
      view: app.view(),
      size: size(),
      tags: shown().map((tag) => ({ tag, at: pointOf(tag) })),
    }),
    ({ phase, view, size: { width, height, bottom }, tags }) => {
      if (!width) return;
      // After a jump to another step everything is put in its place at once.
      const leaps = Math.abs(phase - before) > 0.01 || !app.isRunning();
      before = phase;
      if (leaps) sides.clear();
      const anchors = tags.flatMap(({ tag, at }) => {
        const box = boxes.get(tag.point);
        if (!at || !box) return [];
        const flat = project(view, true, height, at);
        const [x, y] = [width / 2 + flat.x, height / 2 + flat.y];
        // No name for what is out of the picture. On a phone the steps cover its whole width.
        const low = width < 600 ? bottom + BELOW : height;
        const seen = x > 0 && x < width && y > 0 && y < low;
        box.style.visibility = seen ? '' : 'hidden';
        lines.get(tag.point)!.style.visibility = box.style.visibility;
        return seen
          ? [{ id: tag.point, x, y, height: box.offsetHeight, wide: box.offsetWidth }]
          : [];
      });
      const places = layOut(anchors, width, TOP, bottom, sides);
      for (const id of spots.keys()) if (!places.has(id)) spots.delete(id);
      for (const { id, x, y, height: high, wide } of anchors) {
        const box = boxes.get(id)!;
        const { side, y: goal } = places.get(id)!;
        const end = side === 'left' ? EDGE : width - wide - EDGE;
        const last = spots.get(id);
        const glide = (from: number, to: number) => from + (to - from) * 0.14;
        const now = last && !leaps ? glide(last.top, goal) : goal;
        const left = last && !leaps ? glide(last.left, end) : end;
        spots.set(id, { left, top: now });
        box.style.transform = `translate(${left.toFixed(1)}px, ${now.toFixed(1)}px)`;
        const [line, dot] = lines.get(id)!.children as unknown as [
          SVGLineElement,
          SVGCircleElement,
        ];
        // From the middle of its side, or from its top or bottom if the molecule is there.
        const beside = x < left || x > left + wide;
        line.setAttribute('x1', String(Math.max(left, Math.min(x, left + wide))));
        line.setAttribute('y1', String(beside ? now + high / 2 : y < now ? now : now + high));
        line.setAttribute('x2', String(x));
        line.setAttribute('y2', String(y));
        dot.setAttribute('cx', String(x));
        dot.setAttribute('cy', String(y));
      }
    },
  );

  return (
    <section class="tags" aria-label="What the molecules are doing" ref={layer}>
      <svg class="tag-lines" aria-hidden="true">
        <For each={shown()}>
          {(tag) => (
            <g ref={(element: SVGGElement) => lines.set(tag.point, element)}>
              <line />
              <circle r="3" />
            </g>
          )}
        </For>
      </svg>
      <For each={shown()}>
        {(tag) => (
          <button
            type="button"
            class="tag"
            ref={(element: HTMLButtonElement) => boxes.set(tag.point, element)}
            onClick={() => app.pick(tag.molecule)}
          >
            <strong>
              <i style={{ background: colorOf(tag) }} />
              {nameOf(tag)}
            </strong>
            <span>{textOf(tag)}</span>
          </button>
        )}
      </For>
    </section>
  );
}
