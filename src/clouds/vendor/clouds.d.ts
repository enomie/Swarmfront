import type { Atmosphere } from './atmosphere.js';
import type { Camera, Color, Mesh, Node, Vector3, WebGPURenderer } from 'three/webgpu';

export interface CloudOptions {
  shape?: 'planet' | 'flat';
  radius?: number;
  centre?: [number, number, number];
  solidRadius?: number;
  isGroundBelow?: boolean;
  base?: number;
  top?: number;
  holeSize?: number;
  detailSize?: number;
  lumpSize?: number;
  coverage?: number;
  swirl?: number;
  softness?: number;
  variety?: number;
  kindSize?: number;
  seed?: number;
  mapWidth?: number;
  steps?: number;
  resolution?: number;
  sunColor?: number;
  skyColor?: number;
  groundColor?: number;
  groundTint?: number;
  atmosphere?: Atmosphere | null;
}

export declare const CLOUD_DEFAULTS: Required<CloudOptions>;


export interface Clouds {
  mesh: Mesh;
  sunDirection: Vector3;
  /** centre of the planet; may be moved */
  centre: Vector3;
  sunColor: Color;
  skyColor: Color;
  strength: number;
  /** share of the view the clouds cover at a screen position, for effects such as god rays */
  coverNode(at: Node<'vec2'>): Node<'float'>;
  render(camera: Camera): void;
  dispose(): void;
}

export declare function createClouds(renderer: WebGPURenderer, options?: CloudOptions): Clouds;
