export const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value));

export const mix = (a: number, b: number, t: number): number => a + (b - a) * t;

/** `value` moved towards `target`, the faster the higher `rate`; the same at every frame rate */
export const approach = (value: number, target: number, rate: number, seconds: number): number =>
  value + (target - value) * (1 - Math.exp(-rate * seconds));

type Place = { x: number; y: number; z: number };

export const distanceBetween = (a: Place, b: Place): number => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

/** 0..1 eased at both ends */
export const ease = (t: number): number => t * t * (3 - 2 * t);

/** 0 up to `from`, 1 from `to` on, and eased in between */
export function smoothstep(from: number, to: number, value: number): number {
  return ease(clamp((value - from) / (to - from), 0, 1));
}

/** half the height of a view with this angle (in degrees), at distance 1 */
export const halfSlope = (fov: number): number => Math.tan((fov * Math.PI) / 360);
