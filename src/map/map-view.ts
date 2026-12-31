import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {
  BufferGeometry, DataTexture, Float32BufferAttribute, IcosahedronGeometry, LinearFilter, LinearMipmapLinearFilter,
  Mesh, MeshBasicNodeMaterial, PerspectiveCamera, Scene, SRGBColorSpace, Vector3, type WebGPURenderer,
} from 'three/webgpu';
import {
  asin, atan, clamp, dot, float, mix, normalize, positionWorld, smoothstep, texture, uniform, vec2, vec3,
} from 'three/tsl';
import { createAtmosphere } from '../clouds/vendor/atmosphere.js';
// @ts-expect-error the cloud kit declares no types for its bake
import { bakeWeather } from '../clouds/vendor/bake.js';
import { CLOUD_DEFAULTS } from '../clouds/vendor/clouds.js';
import { starTurn, sunDirection } from '../planet/daytime';
import { PLANET_RADIUS } from '../planet/density';
import { CLOUD_LAYER, MAP } from '../shared/config';
import { clamp as limit } from '../shared/math';
import { CUBE_SIDES, sideDirection } from './ground-map';

/** one side of the cube, rounded onto the sphere */
function sideGeometry(side: number): BufferGeometry {
  const count = MAP.segments, positions: number[] = [], uvs: number[] = [], indices: number[] = [];
  // the outer pixels sit on the edges, so neighbouring sides meet without a seam
  const inset = (share: number): number => (share * (MAP.sidePixels - 1) + 0.5) / MAP.sidePixels;
  for (let row = 0; row <= count; row++) {
    for (let column = 0; column <= count; column++) {
      positions.push(...sideDirection(side, column / count, row / count).map((d) => d * PLANET_RADIUS));
      uvs.push(inset(column / count), inset(row / count));
    }
  }
  for (let row = 0; row < count; row++) {
    for (let column = 0; column < count; column++) {
      const a = row * (count + 1) + column, b = a + 1, c = a + count + 1, d = c + 1;
      indices.push(a, b, d, a, d, c);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  return geometry;
}

/**
 * The map view: the whole planet, very coarse, with clouds, day and night and stars. It has its own scene and
 * camera, so the ground around the soldier stays as it is while the map is open.
 */
export function createMapView(renderer: WebGPURenderer, canvas: HTMLCanvasElement) {
  const scene = new Scene();
  const camera = new PerspectiveCamera(45, 1, MAP.near, PLANET_RADIUS * 20);
  const controls = new OrbitControls(camera, canvas);
  controls.enabled = false;
  controls.enablePan = false;
  // zooming is by height over the ground, so it is as quick near it as far out
  controls.enableZoom = false;

  const towardsSun = uniform(new Vector3(0, 1, 0));
  const outward = normalize(positionWorld);
  const light = mix(float(MAP.nightLight), float(1), smoothstep(-0.12, 0.3, dot(outward, towardsSun)));

  const atmosphere = createAtmosphere({ radius: PLANET_RADIUS, stars: MAP.stars });
  scene.backgroundNode = atmosphere.backgroundNode;

  let painted = 0;
  const painter = new Worker(new URL('./ground-map-worker.ts', import.meta.url), { type: 'module' });
  painter.onmessage = ({ data: { side, pixels } }: MessageEvent<{ side: number; pixels: Uint8Array<ArrayBuffer> }>) => {
    const picture = new DataTexture(pixels, MAP.sidePixels, MAP.sidePixels);
    picture.colorSpace = SRGBColorSpace;
    picture.magFilter = LinearFilter;
    picture.minFilter = LinearMipmapLinearFilter;
    picture.generateMipmaps = true;
    picture.anisotropy = 4;
    picture.needsUpdate = true;
    const material = new MeshBasicNodeMaterial();
    material.colorNode = texture(picture).rgb.mul(light);
    scene.add(new Mesh(sideGeometry(side), material));
    if (++painted === CUBE_SIDES.length) painter.terminate();
  };

  /** the clouds of the game's weather, as one shell */
  const addClouds = (): void => {
    const { seed, mapWidth, holeSize, coverage, swirl } = CLOUD_DEFAULTS;
    const { map, round } = bakeWeather(renderer, { seed, width: mapWidth, holeSize, radius: PLANET_RADIUS, coverage, swirl });
    round.dispose();
    const at = vec2(
      atan(outward.x, outward.z).div(2 * Math.PI).add(0.5),
      float(0.5).sub(asin(clamp(outward.y, -1, 1)).div(Math.PI)),
    );
    const material = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false });
    material.colorNode = vec3(1, 0.97, 0.93).mul(light);
    // one fixed level: the jump of the angle would otherwise show as a line
    material.opacityNode = smoothstep(0.1, 0.7, texture(map.texture, at).level(float(1)).r).mul(MAP.cloudOpacity);
    scene.add(new Mesh(new IcosahedronGeometry(PLANET_RADIUS + CLOUD_LAYER.base, MAP.segments), material));
  };
  let hasClouds = false;

  const height = (): number => camera.position.length() - PLANET_RADIUS;
  const goTo = (above: number): void => {
    camera.position.setLength(PLANET_RADIUS + limit(above, MAP.lowest * PLANET_RADIUS, MAP.highest * PLANET_RADIUS));
  };
  canvas.addEventListener('wheel', (event) => {
    if (controls.enabled) goTo(height() * Math.exp(event.deltaY * MAP.zoomSpeed));
  }, { passive: true });

  return {
    scene,
    camera,
    get isOn(): boolean {
      return controls.enabled;
    },
    /** 0 to 1; the renderer has to be ready before this is asked */
    get prepared(): number {
      if (!hasClouds) addClouds();
      hasClouds = true;
      return painted / CUBE_SIDES.length;
    },
    /** opens the map over `below`, or closes it */
    toggle(below: Vector3): void {
      controls.enabled = !controls.enabled;
      if (!controls.enabled) return;
      document.exitPointerLock();
      camera.position.copy(below);
      goTo(MAP.opening * PLANET_RADIUS);
    },
    /** a frame of the open map */
    update(timeOfDay: number): void {
      // near the ground a drag turns less, so the sight moves alike at every height
      controls.rotateSpeed = limit(height() / (MAP.opening * PLANET_RADIUS), 0.03, 1);
      controls.update();
      sunDirection(timeOfDay, towardsSun.value);
      starTurn(timeOfDay, atmosphere.starTurn);
      atmosphere.update(camera.position, 1, 1e8, 2e8);
    },
    warmUp(): void {
      this.update(0);
      renderer.render(scene, camera);
    },
  };
}
