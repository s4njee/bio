/**
 * How fast a ball drifts and turns in water, by Stokes and Einstein. Lengths are in nanometres and
 * times in nanoseconds, so a coefficient of 0.1 nm²/ns is 100 µm²/s.
 */
const BOLTZMANN = 1.380649e-23;
/** 37 °C, in kelvins. */
export const TEMPERATURE = 310.15;
/** Of water at 37 °C, in pascal seconds. */
export const VISCOSITY = 0.6913e-3;

/** kT/η in nm³/ns. */
const MOBILITY = (BOLTZMANN * TEMPERATURE * 1e27) / (VISCOSITY * 1e9);

/** In nm²/ns, for a radius in nanometres. */
export const driftIn = (radius: number): number => MOBILITY / (6 * Math.PI * radius);

/** In radians² per nanosecond. */
export const turnIn = (radius: number): number => MOBILITY / (8 * Math.PI * radius ** 3);

/** From nm²/ns to µm²/s. */
export const toMicrons = (coefficient: number): number => coefficient * 1000;
