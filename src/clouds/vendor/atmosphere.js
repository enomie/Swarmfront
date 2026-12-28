// One air for sky, ground and clouds: what fades takes exactly the colour of the sky behind it. The haze thins with
// height (integrated exactly along the ray); near the ground the edge of the loaded world is hidden as well.
import { Color, Vector3 } from 'three/webgpu';
import {
  abs, cameraPosition, color, dot, exp, float, fog, length, max, mix, normalWorldGeometry, normalize, positionWorld,
  smoothstep, uniform,
} from 'three/tsl';

/** lengths in meters */
export const ATMOSPHERE_DEFAULTS = {
  shape: 'planet',
  radius: 1900,
  centre: [0, 0, 0],
  /** light lost per meter of haze at height 0, and the height over which the haze thins to a third */
  density: 0.0012,
  scaleHeight: 120,
  /** the edge of the world is hidden up to the first height and not at all from the second */
  edgeHeights: [60, 110],
  /** viewer height from which the sky is that of space */
  spaceHeight: 600,
  horizonColor: 0xd9b48a,
  zenithColor: 0x8fa7c4,
  nightHorizonColor: 0x0d1020,
  nightZenithColor: 0x05070f,
  spaceColor: 0x07080d,
};

export function createAtmosphere(options = {}) {
  const set = { ...ATMOSPHERE_DEFAULTS, ...options };
  const isFlat = set.shape === 'flat';
  const centre = uniform(new Vector3(...set.centre));
  const up = uniform(new Vector3(0, 1, 0));
  const day = uniform(1);
  const air = uniform(1);
  const edgeNear = uniform(1e8);
  const edgeFar = uniform(2e8);

  const heightOf = (p) => (isFlat ? p.y : length(p.sub(centre)).sub(set.radius));
  /** the colour of the sky in a direction; the haze takes it too */
  const colorToward = (direction) => mix(
    mix(color(new Color(set.nightHorizonColor)), color(new Color(set.horizonColor)), day),
    mix(color(new Color(set.nightZenithColor)), color(new Color(set.zenithColor)), day),
    smoothstep(0, 0.45, dot(direction, up)),
  );
  /** how much of what lies at `to`, seen from `from`, the air covers (0..1); both in world space */
  const amount = (from, to) => {
    const distance = length(to.sub(from));
    const h0 = max(heightOf(from), 0), h1 = max(heightOf(to), 0);
    const e0 = exp(h0.div(-set.scaleHeight)), e1 = exp(h1.div(-set.scaleHeight));
    const rise = h1.sub(h0);
    const mean = abs(rise).lessThan(1).select(e0, e0.sub(e1).mul(set.scaleHeight).div(rise));
    const clear = exp(distance.mul(mean).mul(-set.density));
    const edge = smoothstep(edgeNear, edgeFar, distance)
      .mul(float(1).sub(smoothstep(set.edgeHeights[0], set.edgeHeights[1], heightOf(to))));
    return float(1).sub(clear.mul(float(1).sub(edge)));
  };

  return {
    colorToward,
    amount,
    /** for `scene.fogNode` */
    fogNode: fog(colorToward(normalize(positionWorld.sub(cameraPosition))), amount(cameraPosition, positionWorld)),
    /** for `scene.backgroundNode` */
    backgroundNode: mix(color(new Color(set.spaceColor)), colorToward(normalWorldGeometry), air),
    /** `daylight` 0..1; the loaded world fades out between the two distances */
    update(viewer, daylight, near, far) {
      const height = isFlat ? viewer.y : Math.hypot(viewer.x - set.centre[0], viewer.y - set.centre[1], viewer.z - set.centre[2]) - set.radius;
      if (isFlat) up.value.set(0, 1, 0);
      else up.value.copy(viewer).sub(centre.value).normalize();
      day.value = daylight;
      air.value = Math.max(0, Math.min(1, 1 - (height - 40) / set.spaceHeight));
      edgeNear.value = near;
      edgeFar.value = far;
    },
  };
}
