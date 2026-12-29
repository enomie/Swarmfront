import RAPIER from '@dimforge/rapier3d-simd-compat';
import { Color, Vector3 } from 'three/webgpu';
import { beforeAll, describe, expect, it } from 'vitest';
import type { Audio } from '../audio/game-audio';
import { PLANT } from '../shared/config';
import type { Dust } from './dust';
import { createImpacts } from './impacts';

beforeAll(async () => {
  await RAPIER.init();
});

const UP = new Vector3(0, 1, 0);
const DOWN = new Vector3(0, -1, 0);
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

describe('the cloud of a hit takes the color of what was hit', () => {
  it('is beige on rock', () => {
    const { impacts, colors, rock } = setUp();
    impacts.bullet(at, UP, DOWN, 1, rock);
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
