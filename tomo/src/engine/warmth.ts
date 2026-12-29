/**
 * Warmer or cooler light, without changing how bright the picture is.
 *
 * The middle of the slider must look exactly like today. That is the whole trick: the
 * colours in index.ts were chosen by eye and should not be thrown away. So this does not
 * set a colour from a temperature. It works out the tint that carries NOW to the chosen
 * temperature, and multiplies the existing colours by it. At the middle the tint is
 * exactly white, so every light keeps the colour it has now, to the last digit.
 */
import { Color } from 'three';

/** The temperature the lights are taken to stand at now: the middle of the slider. */
export const AS_IT_IS = 5200;
/** Both ends. A low temperature looks warm: a candle glows at less than daylight. */
export const WARM_END = 2800;
export const COOL_END = 7600;

/**
 * Roughly the colour of a glowing body at this temperature, as a screen shows it.
 * Helland's fit to the black-body curve: close enough for a light, and cheap.
 */
function glowOf(kelvin: number): Color {
  const t = Math.max(1000, Math.min(12000, kelvin)) / 100;
  let r: number, g: number, b: number;
  if (t <= 66) {
    r = 255;
    g = 99.4708025861 * Math.log(t) - 161.1195681661;
    b = t <= 19 ? 0 : 138.5177312231 * Math.log(t - 10) - 305.0447927307;
  } else {
    r = 329.698727446 * Math.pow(t - 60, -0.1332047592);
    g = 288.1221695283 * Math.pow(t - 60, -0.0755148492);
    b = 255;
  }
  const at = (x: number) => Math.max(0, Math.min(255, x)) / 255;
  return new Color(at(r), at(g), at(b));
}

/** How much the eye counts each channel, so that warming does not also dim. */
const brightnessOf = ({ r, g, b }: Color) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

/**
 * What to multiply every light's colour by, for this temperature.
 *
 * At AS_IT_IS this is white and nothing changes. Away from it the tint only shifts the
 * colour: it is divided by its own brightness, so the picture stays as bright as it was
 * and the slider does not double as a dimmer.
 */
export function tintFor(kelvin: number): Color {
  const want = glowOf(kelvin);
  const now = glowOf(AS_IT_IS);
  const tint = new Color(
    want.r / Math.max(now.r, 1e-6),
    want.g / Math.max(now.g, 1e-6),
    want.b / Math.max(now.b, 1e-6),
  );
  return tint.multiplyScalar(1 / Math.max(brightnessOf(tint), 1e-6));
}

/**
 * The lights of the stage, each with the colour it was built with.
 *
 * The rim light is the cool blue that gives the body its edge against the dark. It is a
 * counterweight to the warm key, not part of it, so it is left alone: warming the picture
 * right through would flatten it. `share` says how much of the tint each light takes.
 */
export interface Lights {
  readonly lamp: { color: Color };
  readonly sky: { color: Color; groundColor: Color };
  readonly spot: { color: Color };
}

const BASE = {
  lamp: '#fff4e8',
  skyTop: '#ffeadb',
  skyGround: '#4a3236',
  spot: '#ffdcb0',
} as const;

const SHARE = { lamp: 1, skyTop: 0.8, skyGround: 0.5, spot: 1 } as const;

const mixed = (hex: string, tint: Color, share: number): Color => {
  const base = new Color(hex);
  const lit = base.clone().multiply(tint);
  return base.lerp(lit, share);
};

/** Sets every light from the slider. Call it whenever the setting changes. */
export function applyWarmth(lights: Lights, kelvin: number): void {
  const tint = tintFor(kelvin);
  lights.lamp.color.copy(mixed(BASE.lamp, tint, SHARE.lamp));
  lights.sky.color.copy(mixed(BASE.skyTop, tint, SHARE.skyTop));
  lights.sky.groundColor.copy(mixed(BASE.skyGround, tint, SHARE.skyGround));
  lights.spot.color.copy(mixed(BASE.spot, tint, SHARE.spot));
}

/** What to call the setting on screen, in plain words. */
export function nameOf(kelvin: number): string {
  if (kelvin < 3200) return 'Candlelight';
  if (kelvin < 4200) return 'Warm';
  if (kelvin < 4900) return 'Soft';
  if (kelvin <= 5500) return 'Usual';
  if (kelvin < 6600) return 'Cool';
  if (kelvin < 7300) return 'Daylight';
  return 'Overcast';
}

/** What was kept from the last visit, if it still makes sense. */
export const warmthOf = (kept: string | null): number => {
  const kelvin = Number(kept);
  return kelvin >= WARM_END && kelvin <= COOL_END ? kelvin : AS_IT_IS;
};
