export const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value));

/** 0..1 eased at both ends */
export const ease = (t: number): number => t * t * (3 - 2 * t);

/** 0 up to `from`, 1 from `to` on, and eased in between */
export function smoothstep(from: number, to: number, value: number): number {
  return ease(clamp((value - from) / (to - from), 0, 1));
}

/** half the height of a view with this angle (in degrees), at distance 1 */
export const halfSlope = (fov: number): number => Math.tan((fov * Math.PI) / 360);
