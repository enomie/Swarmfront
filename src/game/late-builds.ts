import type { Object3D, Material, WebGPURenderer } from 'three/webgpu';

interface Built {
  object: Object3D & { count?: number; geometry?: { attributes: Record<string, unknown> } };
  material: Material;
}

/** what three offers no way to watch from outside */
interface NodeManager {
  _createNodeBuilder: (renderObject: Built, material: Material) => unknown;
}

/** what tells a drawn object apart: its place in the scene, its material and what it is made of */
function describe({ object, material }: Built): string {
  const path: string[] = [];
  for (let at: Object3D | null = object; at; at = at.parent) path.unshift(at.name || at.type);
  const attributes = Object.keys(object.geometry?.attributes ?? {}).join();
  return `${path.join('/')} ${material.type}${material.name ? ` "${material.name}"` : ''} [${attributes}] count ${object.count ?? 1}`;
}

/**
 * For developing: names every shader that is built from now on. All should be built by the warm up, so each line is
 * one that came too late (docs/performance.md, "Start").
 */
export function logLateBuilds(renderer: WebGPURenderer): void {
  const nodes = (renderer as unknown as { _nodes: NodeManager })._nodes;
  const create = nodes._createNodeBuilder.bind(nodes);
  nodes._createNodeBuilder = (renderObject, material) => {
    console.warn(`late shader build: ${describe(renderObject)}`);
    return create(renderObject, material);
  };
}
