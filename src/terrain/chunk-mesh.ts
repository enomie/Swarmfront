export interface ChunkMesh {
  /** relative to the chunk corner, y is world height */
  positions: Float32Array;
  normals: Float32Array;
  indices: Uint32Array;
  /** how much sky each vertex sees, see sky-view */
  sky?: Float32Array;
}
