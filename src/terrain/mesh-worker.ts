import { meshChunk } from './surface-nets';

self.onmessage = (event: MessageEvent<{ x: number; z: number }>) => {
  const { x, z } = event.data;
  const mesh = meshChunk(x, z);
  self.postMessage({ x, z, mesh }, { transfer: [mesh.positions.buffer, mesh.normals.buffer, mesh.indices.buffer] });
};
