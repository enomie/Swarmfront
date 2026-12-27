const smooth = (from: number, to: number, value: number): number => {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

/**
 * How deep a boot presses at a spot of its sole: 1 on the floor of the print, 0 outside.
 * `across` and `along` run from -1 to 1 over width and length, the toe is at `along` = 1.
 */
export function shoeProfile(across: number, along: number): number {
  const toe = Math.hypot(across / 0.98, (along - 0.36) / 0.64);
  const heel = Math.hypot(across / 0.85, (along + 0.62) / 0.38);
  const waist = along > -0.62 && along < 0.36 ? Math.abs(across) / 0.68 : 1;
  return 1 - smooth(0.6, 1, Math.min(toe, heel, waist));
}
