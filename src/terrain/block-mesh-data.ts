export interface BlockMesh {
  positions: Float32Array;
  /** pointing into the air */
  normals: Float32Array;
  indices: Uint32Array;
  /** share of the sky each vertex sees, see sky-view */
  sky?: Float32Array;
}
