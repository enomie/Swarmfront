// One air for sky, ground and clouds: what fades takes exactly the colour of the sky behind it. The haze thins with
// height (integrated exactly along the ray); near the ground the edge of the loaded world is hidden as well.
import { Color, Matrix3, Vector3 } from 'three/webgpu';
import {
  abs, cameraPosition, Fn, If, color, dot, exp, float, floor, fog, length, max, mix, mx_cell_noise_float, normalWorldGeometry,
  normalize, positionWorld, smoothstep, uniform, vec3,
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
  /** brightness of the stars seen at night and from space; 0: none */
  stars: 0,
};

/** cells across a unit of direction, the share of them with a star, and a star's radius in cells */
const STAR_CELLS = 150, STAR_SHARE = 0.025, STAR_RADIUS = 0.22;

export function createAtmosphere(options = {}) {
  const set = { ...ATMOSPHERE_DEFAULTS, ...options };
  const isFlat = set.shape === 'flat';
  const centre = uniform(new Vector3(...set.centre));
  const up = uniform(new Vector3(0, 1, 0));
  const day = uniform(1);
  const air = uniform(1);
  const edgeNear = uniform(1e8);
  const edgeFar = uniform(2e8);
  const starTurn = uniform(new Matrix3());
  /** times the thickness of the haze, for gusts of dust; 1: as set */
  const haze = uniform(1);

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
    const clear = exp(distance.mul(mean).mul(-set.density).mul(haze));
    const edge = smoothstep(edgeNear, edgeFar, distance)
      .mul(float(1).sub(smoothstep(set.edgeHeights[0], set.edgeHeights[1], heightOf(to))));
    return float(1).sub(clear.mul(float(1).sub(edge)));
  };

  /** one star at most in each cell of a grid over the directions */
  const starLight = Fn(([direction]) => {
    const dark = max(float(1).sub(day), float(1).sub(air));
    const light = vec3(0).toVar();
    // by day near the ground no star shows, so none is looked for
    If(dark.greaterThan(0), () => {
      const at = starTurn.mul(direction).mul(STAR_CELLS);
      const cell = floor(at).add(0.5);
      const roll = (salt) => mx_cell_noise_float(cell.add(salt * 57));
      const star = cell.add(vec3(roll(1), roll(2), roll(3)).sub(0.5).mul(0.5));
      const away = length(normalize(star).sub(normalize(at))).mul(STAR_CELLS);
      const spot = float(1).sub(smoothstep(STAR_RADIUS * 0.3, STAR_RADIUS, away));
      // few bright ones, many faint ones, some bluish and some warm
      const bright = roll(4).mul(roll(4)).mul(0.85).add(0.15);
      const tone = mix(vec3(0.75, 0.83, 1), vec3(1, 0.9, 0.75), roll(5));
      // near the ground the haze swallows them toward the horizon
      const clear = mix(float(1), smoothstep(0, 0.3, dot(direction, up)), air);
      light.assign(tone.mul(spot.mul(bright).mul(roll(0).lessThan(STAR_SHARE).select(1, 0)).mul(clear).mul(dark).mul(set.stars)));
    });
    return light;
  });
  const sky = mix(color(new Color(set.spaceColor)), colorToward(normalWorldGeometry), air);

  return {
    colorToward,
    amount,
    /** for `scene.fogNode` */
    fogNode: fog(colorToward(normalize(positionWorld.sub(cameraPosition))), amount(cameraPosition, positionWorld)),
    /** for `scene.backgroundNode` */
    backgroundNode: set.stars > 0 ? sky.add(starLight(normalWorldGeometry)) : sky,
    /** turns the stars: from world directions to those of the star field */
    starTurn: starTurn.value,
    /** `haze.value` thickens the air, for sky edge, ground and clouds alike */
    haze,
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
