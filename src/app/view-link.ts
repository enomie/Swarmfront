/** Where the viewer stands and looks, kept in the URL so the same sight can be opened again. */
export interface ViewLink {
  /** the soldier, or the camera while flying */
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  isFlying: boolean;
}

const PREFIX = '#view=';

export function formatViewLink({ x, y, z, yaw, pitch, isFlying }: ViewLink): string {
  const values = [x, y, z].map((value) => Number(value.toFixed(2)));
  values.push(Number(yaw.toFixed(3)), Number(pitch.toFixed(3)));
  return `${PREFIX}${values.join(',')}${isFlying ? ',fly' : ''}`;
}

export function parseViewLink(hash: string): ViewLink | null {
  if (!hash.startsWith(PREFIX)) return null;
  const parts = hash.slice(PREFIX.length).split(',');
  const isFlying = parts[5] === 'fly';
  const values = parts.slice(0, 5).map((part) => (part === '' ? NaN : Number(part)));
  if (values.length < 5 || !values.every(Number.isFinite)) return null;
  const [x, y, z, yaw, pitch] = values as [number, number, number, number, number];
  return { x, y, z, yaw, pitch, isFlying };
}
