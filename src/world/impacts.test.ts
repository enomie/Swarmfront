import RAPIER from '@dimforge/rapier3d-simd-compat';
import { Color, Vector3 } from 'three/webgpu';
import { beforeAll, describe, expect, it } from 'vitest';
import type { Audio } from '../audio/game-audio';
import { BLAST, PLANT } from '../shared/config';
import { createBlastLog } from '../terrain/blasts';
import type { Dust } from './dust';
import { createImpacts } from './impacts';

beforeAll(async () => {
  await RAPIER.init();
});

const UP = new Vector3(0, 1, 0);
const DOWN = new Vector3(0, -1, 0);
const GRAZING = new Vector3(1, -0.2, 0).normalize();
const at = new Vector3(0, 0, 0);

/** impacts whose dust clouds are only noted */
const setUp = () => {
  const world = new RAPIER.World({ x: 0, y: 0, z: 0 });
  const colors: Color[] = [];
  const dust = { puff: ({ color }: { color: Color }) => colors.push(color.clone()) } as unknown as Dust;
  const sounds: string[] = [];
  const audio = { playAt: (name: string) => (sounds.push(name), null) } as unknown as Audio;
  const impacts = createImpacts(RAPIER, world, dust, null, audio, () => true);
  const rock = world.createCollider(RAPIER.ColliderDesc.ball(1));
  return { impacts, colors, rock, sounds };
};

describe('a shot digs', () => {
  const digging = (isBoulder: boolean) => {
    const world = new RAPIER.World({ x: 0, y: 0, z: 0 });
    const blasts = createBlastLog();
    const dust = { puff: () => {} } as unknown as Dust;
    const audio = { playAt: () => null } as unknown as Audio;
    const impacts = createImpacts(RAPIER, world, dust, blasts, audio, () => isBoulder);
    const target = world.createCollider(RAPIER.ColliderDesc.ball(1));
    /** one hit, as many of which as `shots` make a hole */
    const shoot = (x: number, shots = 1) => impacts.bullet(new Vector3(x, 0, 0), UP, GRAZING, 1, target, shots);
    return { blasts, impacts, shoot };
  };

  it('a hole into the ground, smaller than that of a rocket', () => {
    const { blasts, shoot } = digging(false);
    shoot(0);
    expect(blasts.craters).toMatchObject([{ radius: BLAST.shotRadius, isShot: true }]);
    expect(BLAST.shotRadius).toBeLessThan(BLAST.craterRadius);
    expect(BLAST.shotRadius).toBeGreaterThanOrEqual(1);
  });

  it('around a point behind the face that was hit, or smoothing would fill the floor up again', () => {
    const { blasts, shoot } = digging(false);
    shoot(0);
    // straight into the face, however flat the shot comes in
    expect(blasts.craters[0]!.y).toBeCloseTo(-BLAST.shotSink);
  });

  it('a hole only once enough shots hit the same spot, and then the next one', () => {
    const { blasts, shoot } = digging(false);
    for (let i = 0; i < 9; i++) shoot(i % 2 / 10, 10);
    expect(blasts.craters).toHaveLength(0);
    shoot(0, 10);
    expect(blasts.craters).toHaveLength(1);
    for (let i = 0; i < 10; i++) shoot(0, 10);
    expect(blasts.craters).toHaveLength(2);
  });

  it('counts each spot by itself', () => {
    const { blasts, shoot } = digging(false);
    shoot(0, 2);
    shoot(BLAST.shotRadius, 2);
    expect(blasts.craters).toHaveLength(0);
  });

  it('under a dust cloud, as a rocket does', () => {
    const { impacts, shoot } = digging(false);
    const clouds = () => {
      impacts.update(0.1);
      return impacts.root.getObjectByName('craterCover')!.children[0]!.visible;
    };
    shoot(0, 2);
    expect(clouds()).toBe(false);
    shoot(0, 2);
    expect(clouds()).toBe(true);
  });

  it('nothing into a boulder', () => {
    const { blasts, shoot } = digging(true);
    shoot(0);
    expect(blasts.all).toEqual([]);
  });
});

describe('the cloud of a hit takes the color of what was hit', () => {
  it('is beige on rock', () => {
    const { impacts, colors, rock } = setUp();
    impacts.bullet(at, UP, DOWN, 1, rock, 1);
    const { r, g, b } = colors[0]!;
    expect(r).toBeGreaterThan(g);
    expect(g).toBeGreaterThan(b);
    // light, not the brown of the rubble
    expect(colors[0]!.getHSL({ h: 0, s: 0, l: 0 }).l).toBeGreaterThan(0.3);
  });

  it('has the color of the splinters on wood', () => {
    const { impacts, colors } = setUp();
    impacts.wood(at, UP, 1);
    expect(colors[0]!.getHex()).toBe(PLANT.splinterColor);
  });

  it('has the color of the fruit', () => {
    const { impacts, colors } = setUp();
    impacts.fruit(at, UP, 1, new Color(0x5b86d6));
    expect(colors[0]!.getHex()).toBe(0x5b86d6);
  });

  it('hits a fruit like wood, with a little explosion and its sound', () => {
    const { impacts, sounds } = setUp();
    impacts.fruit(at, UP, 1, new Color(0x5b86d6));
    impacts.wood(at, UP, 1);
    expect(sounds).toHaveLength(2);
    expect(sounds[0]).toBe(sounds[1]);
  });

  it('is red for humans and green for hostile creatures', () => {
    const { impacts, colors } = setUp();
    impacts.blood(at, UP, 1, 'human');
    impacts.blood(at, UP, 1, 'hostile');
    const [human, hostile] = colors as [Color, Color];
    expect(human.r).toBeGreaterThan(human.g * 3);
    expect(hostile.g).toBeGreaterThan(hostile.r * 2);
  });
});
