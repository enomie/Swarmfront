export interface BlockMesh {
  positions: Float32Array;
  /** pointing into the air */
  normals: Float32Array;
  indices: Uint32Array;
  /** share of the sky each vertex sees, see sky-view */
  sky?: Float32Array;
}

export const toMesh = (positions: number[], normals: number[], indices: number[], sky?: number[] | Float32Array): BlockMesh => ({
  positions: new Float32Array(positions),
  normals: new Float32Array(normals),
  indices: new Uint32Array(indices),
  sky: sky && new Float32Array(sky),
});
