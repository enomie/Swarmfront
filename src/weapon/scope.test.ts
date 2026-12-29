import { Group, PerspectiveCamera, Vector2 } from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { AIM, SCOPE } from '../shared/config';
import { halfSlope } from '../shared/math';
import { glassOnScreen } from './scope';

describe('scope', () => {
  it('zooms the whole view of the rifle by its magnification', () => {
    expect(halfSlope(60) / halfSlope(AIM.rifle.fov)).toBeCloseTo(SCOPE.magnification);
  });

  it('finds the glass on the screen', () => {
    const camera = new PerspectiveCamera(90, 2);
    const group = new Group();
    group.position.set(1, 0.5, -1);
    const at = new Vector2();
    const radius = glassOnScreen({ group, half: 0.2, show: () => {} }, camera, at);
    expect(at.x).toBeCloseTo(0.75);
    expect(at.y).toBeCloseTo(0.25);
    expect(radius).toBeCloseTo(0.1);
  });
});
