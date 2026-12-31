import type { Color, Matrix3, Node, Vector3 } from 'three/webgpu';

export interface DuskColors {
  glow: number;
  opposite: number;
  sun: number;
  skyLight: number;
}

export interface AtmosphereOptions {
  shape?: 'planet' | 'flat';
  radius?: number;
  centre?: [number, number, number];
  density?: number;
  scaleHeight?: number;
  edgeHeights?: [number, number];
  spaceHeight?: number;
  horizonColor?: number;
  zenithColor?: number;
  nightHorizonColor?: number;
  nightZenithColor?: number;
  spaceColor?: number;
  stars?: number;
  dusk?: (DuskColors & { dawn: DuskColors & { haze: number } }) | null;
}

export declare const ATMOSPHERE_DEFAULTS: Required<AtmosphereOptions>;

export interface Atmosphere {
  colorToward(direction: Node): Node;
  amount(from: Node, to: Node): Node;
  fogNode: Node;
  backgroundNode: Node;
  starTurn: Matrix3;
  /** centre of the planet; may be moved */
  centre: Vector3;
  /** times the thickness of the haze; 1: as set */
  haze: { value: number };
  sunTintNode: ((height: Node) => Node) | null;
  sunTint: Color;
  skyTint: Color;
  update(viewer: Vector3, daylight: number, near: number, far: number, sun?: Vector3, isMorning?: number): void;
}

export declare function createAtmosphere(options?: AtmosphereOptions): Atmosphere;
