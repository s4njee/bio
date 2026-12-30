/** From candlelight (0) to daylight (1), in kelvins. */
export const kelvinOf = (daylight: number): number => 1900 + 4600 * daylight;

/** The names that Mesoscale has for them as well. */
export function lampName(daylight: number): string {
  const kelvin = kelvinOf(daylight);
  if (kelvin < 2400) return 'Candlelight';
  if (kelvin < 3300) return 'Warm lamp';
  return kelvin < 4600 ? 'Soft' : 'Daylight';
}

/**
 * The colour of a lamp, as strong to the eye as white light, so that the slider doesn't dim. This is
 * Helland's fit to the light of a glowing body, up to 6600 K.
 */
export function lampColor(daylight: number): [number, number, number] {
  const t = kelvinOf(daylight) / 100;
  const part = (x: number) => Math.min(255, Math.max(0, x)) / 255;
  const green = part(99.4708 * Math.log(t) - 161.1196);
  const blue = part(138.5177 * Math.log(t - 10) - 305.0448);
  const bright = 0.2126 + 0.7152 * green + 0.0722 * blue;
  // Only a part of it, or the blue of oxygen's neighbours would turn grey by candlelight.
  const soft = (x: number) => 1 + 0.5 * (x / bright - 1);
  return [soft(1), soft(green), soft(blue)];
}
