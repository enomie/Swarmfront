/** Strength of the screen dust over its life: comes up fast, thins out slowly. */
export function dustEnvelope(age: number, duration: number): number {
  if (age <= 0 || age >= duration) return 0;
  const rise = Math.min(1, age / 0.12);
  return rise * (1 - age / duration) ** 1.5;
}
