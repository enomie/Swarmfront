import { fromAnchor } from '../shared/anchor';
import { AdditiveBlending, BoxGeometry, Group, MeshBasicNodeMaterial, Object3D, Vector3 } from 'three/webgpu';
import { createInstanceBatch } from '../world/instance-batch';
import { ROUND_POOL, type Shots } from './shots';

const TRACER_LENGTH = 6;
/** the path starts at the eye; over this distance the tracer moves from the barrel onto it */
const BLEND_DISTANCE = 8;

/** The rounds in the air, drawn as tracers. */
export function createShotView(shots: Pick<Shots, 'rounds'>) {
  /** `lookAt` takes a place as the scene has it, which counts from the anchor */
  const aim = new Vector3();
  const root = new Group();
  const geometry = new BoxGeometry(0.025, 0.025, 1);
  const material = new MeshBasicNodeMaterial({ color: 0xffe2a0, transparent: true, blending: AdditiveBlending });
  const tracers = createInstanceBatch(geometry, material, ROUND_POOL);
  root.add(tracers.mesh);
  const tracer = new Object3D(), head = new Vector3(), tail = new Vector3();

  return {
    root,
    update(blend: number): void {
      for (const { spec, position, direction, offset, covered, ...round } of shots.rounds) {
        // the round is seen on its way through the last tick
        const back = covered * (1 - blend);
        const travelled = round.travelled - back;
        // a round that has not moved yet has no tail
        if (!spec || travelled === 0) continue;
        const behind = Math.min(TRACER_LENGTH, travelled);
        head.copy(position).addScaledVector(direction, -back).addScaledVector(offset, Math.max(0, 1 - travelled / BLEND_DISTANCE));
        tail.copy(position).addScaledVector(direction, -behind - back)
          .addScaledVector(offset, Math.max(0, 1 - (travelled - behind) / BLEND_DISTANCE));
        tracer.position.copy(tail).lerp(head, 0.5);
        tracer.lookAt(fromAnchor(head, aim));
        tracer.scale.z = tail.distanceTo(head);
        tracers.add(tracer);
      }
      tracers.show();
    },
  };
}
