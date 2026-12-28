import { ACESFilmicToneMapping, PerspectiveCamera, Scene, Vector3, WebGPURenderer } from 'three/webgpu';
import { formatViewLink, parseViewLink } from '../app/view-link';
import { SOLDIER, VIEW_FOV } from '../shared/config';
import { createControls } from './controls';
import { PLANET_RADIUS, planetDensity } from './density';
import { createPlanetMaterial } from './material';
import { createBoulders } from './boulders';
import { createSky } from './sky';
import { faceOpenSide, startPlace } from './start-place';
import { createStreaming } from './streaming';
import { createWalk, createWalkAt, updateWalk, yawOf } from './walker';

const EYE = SOLDIER.radius + SOLDIER.halfHeight + SOLDIER.eye;

async function start(): Promise<void> {
  const material = createPlanetMaterial();
  const streaming = createStreaming(material);
  // the address holds the view, as in the game, so the same sight can be opened again
  const link = parseViewLink(location.hash);
  const walk = link ? createWalkAt(new Vector3(link.x, link.y, link.z), link.yaw) : createWalk(startPlace());
  if (!link) faceOpenSide(walk);
  // the workers build the ground while the renderer starts up
  const eye = walk.position.clone().setLength(walk.position.length() + EYE);
  streaming.update(eye.toArray(), walk.forward.toArray());
  const progress = document.querySelector<HTMLElement>('#progress')!;
  const renderer = new WebGPURenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  const canvas = renderer.domElement;
  document.body.append(canvas);

  const scene = new Scene();
  const camera = new PerspectiveCamera(VIEW_FOV, 1, 0.1, PLANET_RADIUS * 20);
  const sky = createSky(scene);
  const boulders = createBoulders(material, streaming.root);
  scene.add(streaming.root, boulders.root);
  await renderer.init();

  const resize = (): void => {
    renderer.setSize(window.innerWidth, window.innerHeight);
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
  };
  window.addEventListener('resize', resize);
  resize();

  const controls = createControls(canvas, walk, link?.pitch ?? -0.08);
  const { orbit } = controls;
  setInterval(() => {
    const { x, y, z } = walk.position;
    history.replaceState(null, '', formatViewLink({ x, y, z, yaw: yawOf(walk), pitch: controls.pitch, isFlying: false }));
  }, 500);
  window.addEventListener('hashchange', () => location.reload());

  const up = new Vector3(), ahead = new Vector3(), looking = new Vector3();
  let last = performance.now();
  renderer.setAnimationLoop((now: number) => {
    const seconds = Math.min(0.05, (now - last) / 1000);
    last = now;
    // nothing moves until the ground is there to see
    const { isAbove, pitch } = controls;
    if (!isAbove && streaming.progress > 0.05) updateWalk(walk, controls.wish(), seconds, planetDensity, boulders.obstacles);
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
      boulders.update(walk.position, streaming.progress === 1);
    }
    boulders.root.visible = !isAbove;
    sky.update(view.position);
    streaming.update(view.position.toArray(), view.getWorldDirection(looking).toArray());
    progress.textContent = streaming.progress < 1 ? `${Math.round(streaming.progress * 100)} %` : '';
    renderer.render(scene, view);
  });
}

void start();
