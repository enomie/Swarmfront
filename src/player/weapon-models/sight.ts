import {
  BufferGeometry, CircleGeometry, DoubleSide, Float32BufferAttribute, Group, type Material, Mesh, MeshBasicNodeMaterial,
  PlaneGeometry, Shape, ShapeGeometry,
} from 'three/webgpu';
import { mix, texture, uniform, uv, vec3 } from 'three/tsl';
import type { Texture } from 'three/webgpu';

/** cross section seen from behind, in half widths: flat bottom, narrow top, widest low on the sides */
const OUTLINE: [number, number][] = [
  [-0.35, 0.76], [-0.57, 0.62], [-1, -0.38], [-0.7, -0.77], [0.7, -0.77], [1, -0.38], [0.57, 0.62], [0.35, 0.76],
];
const HALF_WIDTH = 0.04;
/** inner wall as a share of the outer one */
const INNER = 0.9;
/** half lengths at the bottom and at the top: the ends are slanted */
const LONG = 0.085, SHORT = 0.055;
const BOTTOM = -0.77, TOP = 0.76;

type Vertex = [number, number, number];

/** a corner of the outline; `end` is 1 at the eye and -1 at the far end */
const corner = (i: number, size: number, end: number): Vertex => {
  const [x, y] = OUTLINE[i % OUTLINE.length]!;
  const share = (y * size - BOTTOM) / (TOP - BOTTOM);
  return [x * size * HALF_WIDTH, y * size * HALF_WIDTH, end * (LONG + (SHORT - LONG) * share)];
};

/** flat faces, each with its own normals, so every edge stays crisp */
function faces(quads: Vertex[][]): BufferGeometry {
  const positions = quads.flatMap(([a, b, c, d]) => [a!, b!, c!, a!, c!, d!].flat());
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(new Float32Array((positions.length / 3) * 2), 2));
  geometry.computeVertexNormals();
  return geometry;
}

/** the double walled housing, and the edges joining inner and outer wall at the corners of both ends */
export function createHousing(): { shell: BufferGeometry; edges: BufferGeometry } {
  const shell: Vertex[][] = [];
  const edges: Vertex[][] = [];
  OUTLINE.forEach((_, i) => {
    for (const size of [1, INNER]) {
      shell.push([corner(i, size, 1), corner(i + 1, size, 1), corner(i + 1, size, -1), corner(i, size, -1)]);
    }
    for (const end of [1, -1]) {
      shell.push([corner(i, 1, end), corner(i + 1, 1, end), corner(i + 1, INNER, end), corner(i, INNER, end)]);
      // a narrow ridge along the joint, just proud of the rim
      const [a, b] = [corner(i, 1.005, end), corner(i, INNER * 0.995, end)];
      const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const x = (-(b[1] - a[1]) / length) * 0.0007, y = ((b[0] - a[0]) / length) * 0.0007;
      const out = end * 0.0006;
      edges.push([
        [a[0] + x, a[1] + y, a[2] + out], [b[0] + x, b[1] + y, b[2] + out],
        [b[0] - x, b[1] - y, b[2] + out], [a[0] - x, a[1] - y, a[2] + out],
      ]);
    }
  });
  return { shell: faces(shell), edges: faces(edges) };
}

export const SIGHT = { halfWidth: HALF_WIDTH, bottom: BOTTOM * HALF_WIDTH, long: LONG };

/** The glass at the far end with its fine reticle; it shows the magnified picture while aiming. */
export function createLens() {
  const shape = new Shape();
  OUTLINE.forEach((_, i) => {
    const [x, y] = corner(i, INNER, 1);
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  });
  const geometry = new ShapeGeometry(shape);
  // the picture is a square around the middle; a rendered texture starts at the top
  const position = geometry.getAttribute('position');
  const coordinates = geometry.getAttribute('uv');
  const half = INNER * HALF_WIDTH;
  for (let i = 0; i < position.count; i++) {
    coordinates.setXY(i, 0.5 + position.getX(i) / (2 * half), 0.5 - position.getY(i) / (2 * half));
  }

  const shown = uniform(0);
  const group = new Group();
  const marks = new Group();
  const line = new MeshBasicNodeMaterial({ color: 0x0b1114, transparent: true, side: DoubleSide });
  const dot = new MeshBasicNodeMaterial({ color: 0xff3b1f, transparent: true });
  const add = (mesh: Mesh, x: number, y: number): void => {
    mesh.position.set(x, y, 0.0002);
    mesh.renderOrder = 2;
    marks.add(mesh);
  };
  for (const [x, y, w, h] of [[-0.6, 0, 0.66, 0.008], [0.6, 0, 0.66, 0.008], [0, -0.45, 0.008, 0.56]] as const) {
    add(new Mesh(new PlaneGeometry(w * half, h * half), line), x * half, y * half);
  }
  add(new Mesh(new CircleGeometry(0.014 * half, 12), dot), 0, 0);

  return {
    group,
    /** half width of the picture, in units of the model */
    half,
    /** shows `picture` in the glass; `amount` is 0 for empty glass and 1 for the full picture */
    show(picture: Texture, amount: number): void {
      if (group.children.length === 0) {
        const material = new MeshBasicNodeMaterial({ transparent: true, side: DoubleSide });
        material.colorNode = mix(vec3(0.02, 0.09, 0.11), texture(picture, uv()).rgb, shown);
        material.opacityNode = mix(0.35, 1, shown);
        const glass = new Mesh(geometry, material as Material);
        glass.renderOrder = 1;
        group.add(glass, marks);
      }
      shown.value = amount;
      marks.visible = amount > 0.5;
    },
  };
}
