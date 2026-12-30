import type { Quaternion, Style, Vec3, View } from '../engine';
import { MOLECULES } from '../molecules/molecules';
import { SCENES, sceneOf } from '../scenes';
import { MOST } from '../scenes/build';

/** Everything that Undo goes back over and a link holds. */
export interface Settings {
  readonly scene: string | null;
  /** As many times the usual. */
  readonly crowding: number;
  readonly style: Style;
  readonly outlines: boolean;
  readonly shadows: boolean;
  readonly lamp: boolean;
  /** The colour of the lamp, from 0 (a candle) to 1 (the day). */
  readonly daylight: number;
  readonly lens: boolean;
  /** Where the front is cut away, as a part of the depth. 1 is not at all. */
  readonly cut: number;
  /** How much of what swims in front is left out, from 0 to 1. */
  readonly clear: number;
  /** The one kind that is picked out. All others get dim. */
  readonly focus: string | null;
  readonly hidden: readonly string[];
}

export const START: Settings = {
  scene: null,
  crowding: 1,
  style: 'neon',
  outlines: true,
  shadows: true,
  lamp: true,
  daylight: 0.15,
  lens: true,
  cut: 1,
  clear: 0,
  focus: null,
  hidden: [],
};

export const STYLES: readonly { readonly value: Style; readonly label: string }[] = [
  { value: 'dark', label: 'Dark' },
  { value: 'painting', label: 'Painting' },
  { value: 'grey', label: 'Grey' },
  { value: 'neon', label: 'Neon' },
  { value: 'microscope', label: 'Microscope' },
  { value: 'depth', label: 'Depth' },
];

/** What the light of the lamp is called, in the same words as on the sister sites. */
export function lightName(daylight: number): string {
  const kelvin = 1900 + 4600 * daylight;
  if (kelvin < 2400) return 'Candlelight';
  if (kelvin < 3300) return 'Warm lamp';
  return kelvin < 4600 ? 'Soft' : 'Daylight';
}

/** The settings with which a scene opens. How things are drawn stays. */
export const opened = (before: Settings, scene: string): Settings => ({
  ...before,
  scene,
  crowding: 1,
  cut: sceneOf(scene)?.cut ?? 1,
  clear: sceneOf(scene)?.clear ?? 0,
  focus: null,
  hidden: [],
});

const between = (x: number, low: number, high: number) => Math.min(high, Math.max(low, x));

/** What comes after # in the address. */
export function writeLink(settings: Settings, view: View | null): string {
  const {
    scene,
    crowding,
    style,
    outlines,
    shadows,
    lamp,
    daylight,
    lens,
    cut,
    clear,
    focus,
    hidden,
  } = settings;
  const spec = scene === null ? undefined : sceneOf(scene);
  if (!spec) return '';
  const out: string[] = [];
  if (Math.abs(crowding - 1) > 0.004) out.push(`crowd=${Math.round(100 * crowding)}`);
  if (style !== START.style) out.push(`style=${style}`);
  if (!outlines) out.push('lines=off');
  if (!shadows) out.push('shadows=off');
  if (!lamp) out.push('lamp=off');
  if (lamp && Math.abs(daylight - START.daylight) > 0.004)
    out.push(`daylight=${Math.round(100 * daylight)}`);
  if (!lens) out.push('lens=off');
  if (Math.abs(cut - spec.cut) > 0.004) out.push(`cut=${Math.round(100 * cut)}`);
  if (Math.abs(clear - spec.clear) > 0.004) out.push(`clear=${Math.round(100 * clear)}`);
  if (focus) out.push(`only=${focus}`);
  if (hidden.length) out.push(`hide=${hidden.join(',')}`);
  if (view) {
    const numbers = [
      ...view.rotation.map((x) => x.toFixed(4)),
      ...view.offset.map((x) => x.toFixed(1)),
    ];
    out.push(`view=${[...numbers, view.height.toFixed(1)].map(Number).join(',')}`);
  }
  return `#/${scene}${out.length ? `?${out.join('&')}` : ''}`;
}

/** What a link says. Anything that makes no sense is left out. */
export function readLink(hash: string): { settings: Settings; view: View | null } | null {
  const [path = '', query = ''] = hash.replace(/^#\/?/, '').split('?');
  const spec = SCENES.find(({ id }) => id === path);
  if (!spec) return null;
  const asked = new URLSearchParams(query);
  const number = (key: string, usual: number, low: number, high: number) => {
    const x = Number.parseFloat(asked.get(key) ?? '');
    return Number.isFinite(x) ? between(x / 100, low, high) : usual;
  };
  const isName = (name: string) => MOLECULES.has(name);
  const focus = asked.get('only');
  const view = asked.get('view')?.split(',').map(Number) ?? [];
  const isView = view.length === 8 && view.every(Number.isFinite) && view[7]! > 0;
  const turn = Math.hypot(...view.slice(0, 4));
  return {
    settings: {
      scene: spec.id,
      crowding: number('crowd', 1, 0, MOST),
      style: STYLES.find(({ value }) => value === asked.get('style'))?.value ?? START.style,
      outlines: asked.get('lines') !== 'off',
      shadows: asked.get('shadows') !== 'off',
      lamp: asked.get('lamp') !== 'off',
      daylight: number('daylight', START.daylight, 0, 1),
      lens: asked.get('lens') !== 'off',
      cut: number('cut', spec.cut, 0.02, 1),
      clear: number('clear', spec.clear, 0, 1),
      focus: focus && isName(focus) ? focus : null,
      hidden: asked.get('hide')?.split(',').filter(isName) ?? [],
    },
    view:
      isView && turn > 0.5
        ? {
            rotation: view.slice(0, 4).map((x) => x / turn) as unknown as Quaternion,
            offset: view.slice(4, 7) as unknown as Vec3,
            height: between(view[7]!, 3, 1000),
          }
        : null,
  };
}
