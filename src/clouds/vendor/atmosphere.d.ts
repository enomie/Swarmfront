import type { Matrix3, Node, Vector3 } from 'three/webgpu';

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
}

export declare const ATMOSPHERE_DEFAULTS: Required<AtmosphereOptions>;

export interface Atmosphere {
  colorToward(direction: Node): Node;
  amount(from: Node, to: Node): Node;
  fogNode: Node;
  backgroundNode: Node;
  starTurn: Matrix3;
  /** times the thickness of the haze; 1: as set */
  haze: { value: number };
  update(viewer: Vector3, daylight: number, near: number, far: number): void;
}

export declare function createAtmosphere(options?: AtmosphereOptions): Atmosphere;
