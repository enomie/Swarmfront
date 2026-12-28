import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { ACESFilmicToneMapping, PerspectiveCamera, Scene, Vector3, WebGPURenderer } from 'three/webgpu';
import { formatViewLink, parseViewLink } from '../app/view-link';
import { LOOK_SPEED, SOLDIER, VIEW_FOV } from '../shared/config';
import { ground, MAX_HEIGHT, PLANET_RADIUS, planetDensity } from './field';
import { createPlanetMaterial } from './material';
import { createRocks } from './rocks';
import { createSky } from './sky';
import { createStreaming } from './streaming';
import { createWalk, createWalkAt, updateWalk, yawOf, type Walk } from './walker';

const EYE = SOLDIER.radius + SOLDIER.halfHeight + SOLDIER.eye;

/** a place on open sand, found along a few directions near the pole */
function startPlace(): Vector3 {
  const direction = new Vector3();
  const isSand = (x: number, z: number): boolean => ground(x, PLANET_RADIUS, z).rock < 0.05;
  for (let n = 0; n < 4000; n++) {
    const x = Math.sin(n * 2.4) * n * 0.25, z = Math.cos(n * 2.4) * n * 0.25;
    // open sand all around, so the start is not wedged against rock
    if (![[0, 0], [20, 0], [-20, 0], [0, 20], [0, -20]].every(([dx, dz]) => isSand(x + dx!, z + dz!))) continue;
    direction.set(x, PLANET_RADIUS, z).normalize();
    let r = PLANET_RADIUS + MAX_HEIGHT;
    while (r > PLANET_RADIUS - 8 && planetDensity(direction.x * r, direction.y * r, direction.z * r) <= 0) r -= 0.5;
    if (Math.abs(r - PLANET_RADIUS) < 3) return direction.multiplyScalar(r + 0.5);
  }
  return new Vector3(0, PLANET_RADIUS + MAX_HEIGHT, 0);
}

/** turns the walker to where the ground ahead is lowest, so the start looks into the open */
function faceOpenSide(walk: Walk): void {
  const up = walk.position.clone().normalize();
  const turned = walk.forward.clone(), point = new Vector3(), best = walk.forward.clone();
  let lowest = Infinity;
  for (let n = 0; n < 24; n++) {
    let height = 0;
    for (let away = 8; away <= 64; away += 8) {
      point.copy(walk.position).addScaledVector(turned, away).setLength(PLANET_RADIUS);
      height += Math.max(0, ground(point.x, point.y, point.z).height - (walk.position.length() - PLANET_RADIUS));
    }
    if (height < lowest) {
      lowest = height;
      best.copy(turned);
    }
    turned.applyAxisAngle(up, Math.PI / 12);
  }
  walk.forward.copy(best);
}

async function start(): Promise<void> {
  const progress = document.querySelector<HTMLElement>('#progress')!;
  const renderer = new WebGPURenderer({ antialias: true });
  await renderer.init();
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  const canvas = renderer.domElement;
  document.body.append(canvas);

  const scene = new Scene();
  const camera = new PerspectiveCamera(VIEW_FOV, 1, 0.1, PLANET_RADIUS * 20);
  const sky = createSky(scene);
  const material = createPlanetMaterial();
  const streaming = createStreaming(material);
  const rocks = createRocks(material);
  scene.add(streaming.root, rocks.root);

  const resize = (): void => {
    renderer.setSize(window.innerWidth, window.innerHeight);
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
  };
  window.addEventListener('resize', resize);
  resize();

  // the address holds the view, as in the game, so the same sight can be opened again
  const link = parseViewLink(location.hash);
  const walk = link ? createWalkAt(new Vector3(link.x, link.y, link.z), link.yaw) : createWalk(startPlace());
  if (!link) faceOpenSide(walk);
  let pitch = link?.pitch ?? -0.08;
  setInterval(() => {
    const { x, y, z } = walk.position;
    history.replaceState(null, '', formatViewLink({ x, y, z, yaw: yawOf(walk), pitch, isFlying: false }));
  }, 500);
  window.addEventListener('hashchange', () => location.reload());
  const pressed = new Set<string>();

  // the view from above, switched to with M
  const orbit = new PerspectiveCamera(45, 1, 1, PLANET_RADIUS * 20);
  const controls = new OrbitControls(orbit, canvas);
  controls.enabled = false;
  controls.enablePan = false;
  controls.minDistance = PLANET_RADIUS * 1.2;
  controls.maxDistance = PLANET_RADIUS * 8;
  let isAbove = false;

  window.addEventListener('keydown', (event) => {
    pressed.add(event.code);
    if (event.code === 'Space') event.preventDefault();
    if (event.code !== 'KeyM') return;
    isAbove = !isAbove;
    controls.enabled = isAbove;
    if (isAbove) {
      document.exitPointerLock();
      orbit.position.copy(walk.position).setLength(PLANET_RADIUS * 3.4);
    }
  });
  window.addEventListener('keyup', (event) => pressed.delete(event.code));
  window.addEventListener('blur', () => pressed.clear());
  canvas.addEventListener('click', () => {
    // refused inside embedded viewers, where looking works by dragging
    if (!isAbove) void Promise.resolve(canvas.requestPointerLock()).catch(() => {});
  });
  const up = new Vector3();
  window.addEventListener('mousemove', (event) => {
    // looking also works by dragging, where the pointer cannot be locked
    if (isAbove || (document.pointerLockElement !== canvas && event.buttons !== 1)) return;
    up.copy(walk.position).normalize();
    walk.forward.applyAxisAngle(up, -event.movementX * LOOK_SPEED);
    pitch = Math.min(1.5, Math.max(-1.5, pitch - event.movementY * LOOK_SPEED));
  });

  const axis = (plus: string, minus: string): number => Number(pressed.has(plus)) - Number(pressed.has(minus));
  const ahead = new Vector3();
  let last = performance.now();
  renderer.setAnimationLoop((now: number) => {
    const seconds = Math.min(0.05, (now - last) / 1000);
    last = now;
    // nothing moves until the ground is there to see
    if (!isAbove && streaming.progress > 0.05) {
      updateWalk(walk, {
        ahead: axis('KeyW', 'KeyS'),
        side: axis('KeyD', 'KeyA'),
        isRunning: pressed.has('ShiftLeft') || pressed.has('ShiftRight'),
        isJumping: pressed.has('Space'),
      }, seconds, planetDensity, rocks.obstacles);
    }
    up.copy(walk.position).normalize();
    camera.position.copy(walk.position).addScaledVector(up, EYE);
    camera.up.copy(up);
    ahead.copy(walk.forward).multiplyScalar(Math.cos(pitch)).addScaledVector(up, Math.sin(pitch));
    camera.lookAt(ahead.add(camera.position));

    const view = isAbove ? orbit : camera;
    if (isAbove) {
      orbit.aspect = camera.aspect;
      orbit.updateProjectionMatrix();
      controls.update();
    } else {
      rocks.update(walk.position);
    }
    rocks.root.visible = !isAbove;
    sky.update(view.position);
    streaming.update(view.position.toArray());
    progress.textContent = streaming.progress < 1 ? `${Math.round(streaming.progress * 100)} %` : '';
    renderer.render(scene, view);
  });
}

void start();
