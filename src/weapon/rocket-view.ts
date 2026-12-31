import { fromAnchor } from '../shared/anchor';
import { Color, ConeGeometry, Group, Mesh, MeshBasicNodeMaterial, PointLight, Vector3 } from 'three/webgpu';
import type { Audio } from '../audio/game-audio';
import type { Dust } from '../world/dust';
import { blastGlow } from '../world/fire-timing';
import { ROCKET_POOL, type RocketWitness } from './rockets';
import { SMOKE_SECONDS } from '../shared/config';

const SMOKE = new Color(0x8d877f);

/** Flying projectiles of the launcher, with engine sound, smoke trail and the light of the explosion. */
export function createRocketView(dust: Dust, audio: Audio) {
  /** `lookAt` takes a place as the scene has it, which counts from the anchor */
  const aim = new Vector3();
  const root = new Group();
  const body = new ConeGeometry(0.08, 0.45, 10).rotateX(-Math.PI / 2);
  const paint = new MeshBasicNodeMaterial({ color: 0xffd27a });
  const rockets = Array.from({ length: ROCKET_POOL }, () => {
    const mesh = new Mesh(body, paint);
    mesh.visible = false;
    root.add(mesh);
    return { mesh, engine: null as ReturnType<Audio['playAt']>, previous: new Vector3(), position: new Vector3(), unpuffed: 0 };
  });
  const light = new PointLight(0xff8a2c, 0, 55, 1.5);
  root.add(light);
  let blast = Infinity;
  const behind = new Vector3();

  const witness: RocketWitness = {
    launched(index, position, target) {
      const rocket = rockets[index]!;
      rocket.mesh.position.copy(position);
      rocket.previous.copy(position);
      rocket.position.copy(position);
      rocket.unpuffed = 0;
      rocket.mesh.lookAt(fromAnchor(target, aim));
      // the cone points to -z, `lookAt` turns +z towards the target
      rocket.mesh.rotateY(Math.PI);
      rocket.mesh.visible = true;
      // the pool is reused: a rocket still in flight loses its sound
      rocket.engine?.stop();
      rocket.engine = audio.playAt('rocketEngine', rocket.mesh.position, { loop: true });
    },
    flew(index, position, direction) {
      const rocket = rockets[index]!;
      rocket.previous.copy(rocket.position);
      rocket.position.copy(position);
      // the nose follows the arc; the cone points to -z, `lookAt` turns +z towards the target
      rocket.mesh.lookAt(fromAnchor(behind.copy(rocket.mesh.position).sub(direction), aim));
    },
    exploded(index, point, normal) {
      const rocket = rockets[index]!;
      rocket.mesh.visible = false;
      rocket.engine?.stop();
      rocket.engine = null;
      blast = 0;
      // lifted off the surface, or half of the fireball is buried
      light.position.copy(point).addScaledVector(normal, 1.5);
    },
  };

  return {
    root,
    witness,
    update(seconds: number, blend: number): void {
      for (const rocket of rockets) {
        const { mesh } = rocket;
        if (!mesh.visible) continue;
        mesh.position.lerpVectors(rocket.previous, rocket.position, blend);
        rocket.engine?.setPosition(mesh.position.toArray());
        rocket.unpuffed += seconds;
        // the margin keeps rounding from putting off a puff that is due
        if (rocket.unpuffed < SMOKE_SECONDS - 1e-9) continue;
        const rest = Math.max(0, rocket.unpuffed - SMOKE_SECONDS);
        // a slow frame gets one puff, not those it has missed
        rocket.unpuffed = rest < SMOKE_SECONDS - 1e-9 ? rest : 0;
        dust.puff({ at: mesh.position, size: [0.15, 0.8], life: 0.6, opacity: 0.5, color: SMOKE });
      }
      blast += seconds;
      light.intensity = 700 * blastGlow(blast);
    },
  };
}
