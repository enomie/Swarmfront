import type { Atmosphere } from './atmosphere.js';
import type { Camera, Color, Mesh, Vector3, WebGPURenderer } from 'three/webgpu';

export interface CloudOptions {
  shape?: 'planet' | 'flat';
  radius?: number;
  centre?: [number, number, number];
  base?: number;
  top?: number;
  holeSize?: number;
  detailSize?: number;
  lumpSize?: number;
  coverage?: number;
  softness?: number;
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
  sunColor: Color;
  skyColor: Color;
  strength: number;
  render(camera: Camera): void;
  dispose(): void;
}

export declare function createClouds(renderer: WebGPURenderer, options?: CloudOptions): Clouds;
