import { BEDROCK_HEIGHT, MAX_Y, MIN_Y, SEED } from '../shared/config';
import { clamp, smoothstep } from '../shared/math';
import { noise2, noise3 } from '../terrain/noise';

export interface Column {
  /** ground height before cliffs details and caves */
  height: number;
  /** 0 on sand, 1 on rock mountains */
  rock: number;
}

/** rock hill that always stands next to the start and carries the start tunnel */
const START_HILL = { x: 0, z: -46, radius: 36, height: 20 } as const;

/** how wide the crease is rounded where a hollow meets rock */
const ROUNDING = 6;

/** minimum with a rounded crease */
const roundedMin = (a: number, b: number): number => {
  const h = Math.max(ROUNDING - Math.abs(a - b), 0) / ROUNDING;
  return Math.min(a, b) - (h * h * ROUNDING) / 4;
};

/** Everything that only depends on x and z. */
export function column(x: number, z: number): Column {
  // domain warp: keeps mesas and canyons from looking round
  const wx = x + noise2(x / 45, z / 45, SEED + 1) * 18;
  const wz = z + noise2(x / 45, z / 45, SEED + 2) * 18;

  const dunes = noise2(wx / 60, wz / 60, SEED + 3) * 4 + noise2(wx / 19, wz / 19, SEED + 4) * 1.2;

  const rock = smoothstep(0.08, 0.3, noise2(wx / 110, wz / 110, SEED + 5) + noise2(wx / 40, wz / 40, SEED + 6) * 0.25);
  const mesa = rock * (26 + noise2(wx / 90, wz / 90, SEED + 7) * 14);

  const ridge = Math.abs(noise2(wx / 150, wz / 150, SEED + 8) + noise2(wx / 55, wz / 55, SEED + 9) * 0.2);
  const canyon = (1 - smoothstep(0.035, 0.13, ridge)) * 20;

  const away = Math.hypot(wx * 0.3 + x * 0.7 - START_HILL.x, wz * 0.3 + z * 0.7 - START_HILL.z);
  const hill = 1 - smoothstep(START_HILL.radius * 0.7, START_HILL.radius, away);
  const open = dunes + mesa - canyon;

  return {
    height: open + (Math.max(open, START_HILL.height) - open) * hill,
    rock: Math.max(rock, smoothstep(0.5, 6, canyon), smoothstep(0, 0.3, hill)),
  };
}

/** tunnel that is always there, so a cave can be found next to the start */
export const START_TUNNEL = { from: [0, 1, -6], to: [0, -7, -70], radius: 5 } as const;

/** `value` is the rock the tunnel would be carved from */
function startTunnel(x: number, y: number, z: number, value: number): number {
  const { from, to, radius } = START_TUNNEL;
  // far from it a lower bound of the distance is enough: it changes neither the rock nor the caves
  const away = Math.max(Math.abs(x) - 7, from[1] - 16 - y, y - from[1] - 9, z - from[2], to[2] - z);
  if (away > 16 && away - 10 >= value + ROUNDING) return radius + 5 - away;
  const dx = to[0] - from[0], dy = to[1] - from[1], dz = to[2] - from[2];
  const px = x - from[0], py = y - from[1], pz = z - from[2];
  const t = clamp((px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz), 0, 1);
  const bend = Math.sin(t * Math.PI * 2) * 7;
  // carved distance: positive inside the tunnel (a chamber halfway down)
  return radius + Math.sin(t * Math.PI) ** 6 * 5 - Math.hypot(px - dx * t - bend, py - dy * t, pz - dz * t);
}

/** how deep inside a noise cave a point is; positive means hollow */
function caves(x: number, y: number, z: number): number {
  // tunnels follow the line where two noise fields are both near zero
  const a = noise3(x / 34, y / 22, z / 34, SEED + 20);
  const b = noise3(x / 34, y / 22, z / 34, SEED + 21);
  const tunnel = (0.14 - Math.hypot(a, b)) * 26;
  const chamber = (noise3(x / 26, y / 16, z / 26, SEED + 22) - 0.58) * 24;
  return Math.max(tunnel, chamber);
}

/** Positive inside rock, negative in air; roughly meters near the surface. */
export function density(x: number, y: number, z: number, at: Column = column(x, z)): number {
  // bedrock floor and open sky close the field
  if (y <= MIN_Y + BEDROCK_HEIGHT) return 1;
  if (y >= MAX_Y - 2) return -1;

  let value = at.height - y;
  if (at.rock > 0 && Math.abs(value) < 14) {
    // layered rock: ledges and overhangs that differ from layer to layer
    const layer = noise3(x / 14, y / 2.6, z / 14, SEED + 10) * 3.2 + noise3(x / 5, y / 4, z / 5, SEED + 11) * 1.1;
    value += layer * at.rock;
  }
  const tunnel = startTunnel(x, y, z, value);
  // solid shell around the start tunnel, so noise caves cannot remove its roof
  if (value > -2 && tunnel < -6) value = roundedMin(value, -caves(x, y, z));
  return roundedMin(value, -tunnel);
}
