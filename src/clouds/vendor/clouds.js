// Volumetric clouds for Three.js WebGPU games, on a round planet or over a flat world: marched at half resolution,
// a quarter of its pixels each frame, the rest taken over from the frames before, and laid over the scene by a mesh whose depth is where the view enters the layer (or behind all, see `isGroundBelow`), so ground in front hides them.
import { colorOf } from './colors.js';
import {
  BackSide, Color, CustomBlending, HalfFloatType, IcosahedronGeometry, Matrix4, Mesh, NodeMaterial,
  OneFactor, OneMinusSrcAlphaFactor, QuadMesh, RenderTarget, Vector2, Vector3,
} from 'three/webgpu';
import {
  Break, Fn, If, Loop, abs, asin, atan, bool, cameraFar, cameraNear, cameraPosition, cameraViewMatrix, clamp, dot, exp,
  float, floor, int, length, log2, max, min, mix, normalize, mod, positionWorld, pow, saturate, screenCoordinate, screenUV, smoothstep, sqrt,
  modelViewProjection, texture, uniform, vec2, vec3, vec4, viewZToPerspectiveDepth,
} from 'three/tsl';
import { bakeWeather, roundNoise } from './bake.js';

/** lengths in meters */
export const CLOUD_DEFAULTS = {
  /** 'planet': round `centre`, heights over `radius`; 'flat': over the ground plane, heights in y */
  shape: 'planet',
  radius: 1900,
  centre: [0, 0, 0],
  /** radius of the solid core: rays that hit it are not marched, as nothing behind it is seen; 0: none */
  solidRadius: 0,
  /** on a round world: nothing solid ever reaches the layer's base, so below it the clouds lie behind all of it */
  isGroundBelow: false,
  base: 120,
  top: 160,
  /** size of the large holes; the whole cloud pattern scales with it */
  holeSize: 1400,
  /** shapes that fray the rim, and those that break up the flat tops */
  detailSize: 90,
  lumpSize: 260,
  /** more (up to 1) or less (down to -1) cloud */
  coverage: 0,
  /** how much the weather is wound into swirls: 1 as seen on a whole world, 0 plain patches */
  swirl: 0,
  /** 0 crisp; larger widens the rim and thins the cloud, so it looks softer */
  softness: 0.8,
  /** 0: every cloud fills the layer; 1: flat, smooth ones between tall, billowy ones */
  variety: 1,
  /** size of the areas that are one kind or the other */
  kindSize: 600,
  seed: 88675123,
  /** texels of the weather map round the planet */
  mapWidth: 2048,
  /** looks along a ray */
  steps: 48,
  /** share of the screen resolution the march runs at */
  resolution: 0.5,
  sunColor: colorOf('beige-sunshine'),
  skyColor: colorOf('blue-haze'),
  /** what lies below lights the undersides in this colour, this strongly (0..1) */
  groundColor: colorOf('beige-haze'),
  groundTint: 0.75,
  /** from `createAtmosphere`: the clouds then fade into the same air as the ground */
  atmosphere: null,
};

const FRAY = 0.5;
const SINK = 0.5;
/** height of a flat cloud as a share of the layer, and how strongly flat and billowy ones are broken up */
const FLAT_HEIGHT = 0.5;
const LUMPS = [0.3, 1];
/** spread of the noise over which flat turns into billowy */
const KIND_EDGE = 0.2;
/** height in the layer up to which the ground's colour reaches */
const TINT_HEIGHT = 0.75;
/** optical depth of a full cloud straight through the layer */
const THICKNESS = 11;
/** looks towards the sun: distance and the length each stands for, in layer thicknesses */
const SUN_LOOKS = [[0.055, 0.09], [0.17, 0.15], [0.4, 0.33], [0.96, 0.74]];
/** the pixel of each block of 2 × 2 that is marched, frame after frame */
const PHASES = [[0, 0], [1, 1], [1, 0], [0, 1]];

export function createClouds(renderer, options = {}) {
  const set = { ...CLOUD_DEFAULTS, ...options };
  const isFlat = set.shape === 'flat';
  const { map, round } = bakeWeather(renderer, {
    seed: set.seed, width: set.mapWidth, holeSize: set.holeSize, radius: set.radius, coverage: set.coverage, swirl: set.swirl,
  });

  const thickness = set.top - set.base;
  const extinction = THICKNESS / (thickness * (1 + set.softness));
  const texel = (2 * Math.PI * set.radius) / set.mapWidth;
  const centre = uniform(new Vector3(...set.centre));
  const eye = uniform(new Vector3());
  const unproject = uniform(new Matrix4());
  const project = uniform(new Matrix4());
  const sunDirection = uniform(new Vector3(0, 1, 0));
  const sunColor = uniform(new Color(set.sunColor));
  const skyColor = uniform(new Color(set.skyColor));
  const strength = uniform(1);
  // as bright as white, so the tint changes the hue and not the light
  const ground = new Color(set.groundColor);
  const luminance = ground.r * 0.2126 + ground.g * 0.7152 + ground.b * 0.0722;
  const tint = uniform(new Vector3(ground.r, ground.g, ground.b).divideScalar(luminance).subScalar(1)
    .multiplyScalar(set.groundTint).addScalar(1));
  const full = uniform(new Vector2(1, 1));
  const freshSize = uniform(new Vector2(1, 1));
  const phase = uniform(new Vector2());
  /** the way of the eye since the frame before, and that frame's projection */
  const moved = uniform(new Vector3());
  const previousProject = uniform(new Matrix4());
  const hasHistory = uniform(0);
  /** meters a pixel of the march covers per meter of distance */
  const pixel = uniform(0.002);

  const upOf = (p) => (isFlat ? vec3(0, 1, 0) : normalize(p));
  const heightOf = (p) => (isFlat ? p.y : length(p).sub(set.radius));
  const layerHeight = (p) => heightOf(p).sub(set.base).div(thickness);
  const mapAt = (p) => {
    if (isFlat) return p.xz.div(vec2(texel * set.mapWidth, texel * set.mapWidth * 0.5));
    const n = normalize(p);
    return vec2(atan(n.x, n.z).div(2 * Math.PI).add(0.5), float(0.5).sub(asin(clamp(n.y, -1, 1)).div(Math.PI)));
  };
  /** x: cloud value, y: how far the values within the sample lie round it */
  const weatherAt = (at, wide) => {
    const lod = max(log2(wide.div(texel)), 0);
    const m = texture(map.texture, at).level(lod);
    return vec2(m.x, sqrt(max(m.y.sub(m.x.mul(m.x)), 0)));
  };
  /** 0 flat, 1 billowy; the same at every height */
  const billowAt = (p) => {
    const foot = isFlat ? vec3(p.x, 0, p.z) : normalize(p).mul(set.radius + set.base);
    return smoothstep(-KIND_EDGE, KIND_EDGE, roundNoise(round, foot, set.kindSize));
  };
  const heightShare = (billow) => mix(float(1), mix(float(FLAT_HEIGHT), float(1), billow), set.variety);
  const shaped = (c, h, spread) => {
    const wide = spread.mul(Math.sqrt(3));
    const soft = 1 + set.softness;
    return smoothstep(wide.negate(), wide.add(0.3 * soft), c.sub(h)).mul(smoothstep(0, 0.08 * soft, h));
  };

  const density = Fn(([p, wide]) => {
    const result = float(0).toVar();
    const h = layerHeight(p);
    If(h.greaterThan(0).and(h.lessThan(1)), () => {
      const w = weatherAt(mapAt(p), wide).toVar();
      const c = w.x.toVar();
      // the fine level works only at the rim, the coarse one only on the dense core
      const rim = c.mul(float(1).sub(c)).mul(4)
        .mul(float(1).sub(smoothstep(set.detailSize * 0.24, set.detailSize * 0.5, wide)));
      // most the noise can add is at the rim, and no cloud is taller than the layer: else it is empty, unasked
      If(c.add(rim.mul(FRAY * 0.5)).add(w.y.mul(Math.sqrt(3))).greaterThan(h), () => {
      const billow = billowAt(p).toVar();
      const core = smoothstep(0.5, 1, c).toVar();
      If(rim.greaterThan(0.01), () => {
        c.addAssign(roundNoise(round, p, set.detailSize).mul(FRAY).mul(rim));
      });
      If(core.greaterThan(0.01), () => {
        const coarse = float(1).sub(smoothstep(set.lumpSize * 0.25, set.lumpSize * 0.55, wide));
        c.subAssign(roundNoise(round, p, set.lumpSize).mul(coarse).add(0.5).mul(SINK).mul(core)
          .mul(mix(float(1), mix(float(LUMPS[0]), float(LUMPS[1]), billow), set.variety)));
      });
      const own = h.div(heightShare(billow)).toVar();
      result.assign(shaped(c, own, w.y).mul(own.lessThan(1).select(1, 0)));
      });
    });
    return result;
  });

  const sunDepth = Fn(([p, wide]) => {
    const sum = float(0).toVar();
    // the looks stay within one cloud, so its kind is asked once
    const share = heightShare(billowAt(p)).toVar();
    for (const [distance, weight] of SUN_LOOKS) {
      const q = p.add(sunDirection.mul(distance * thickness));
      const h = layerHeight(q).div(share);
      const w = weatherAt(mapAt(q), wide);
      sum.addAssign(shaped(w.x, h, w.y).mul(h.lessThan(1).select(1, 0)).mul(weight * thickness));
    }
    return sum.mul(extinction);
  });

  /** near and far distance of the sphere `height` over the planet; -1 twice if the ray misses it */
  const shell = (from, direction, height) => {
    const b = dot(from, direction);
    const r = set.radius + height;
    const d = b.mul(b).sub(dot(from, from).sub(r * r));
    const root = sqrt(max(d, 0));
    return d.lessThan(0).select(vec2(-1, -1), vec2(b.negate().sub(root), b.negate().add(root)));
  };
  /** the part of the ray inside the layer */
  const span = (from, direction) => {
    if (isFlat) {
      const slope = abs(direction.y).lessThan(1e-4).select(float(1e-4), direction.y);
      const a = float(set.base).sub(from.y).div(slope), b = float(set.top).sub(from.y).div(slope);
      return vec2(max(min(a, b), 0), min(max(a, b), thickness * 60));
    }
    const top = shell(from, direction, set.top), bottom = shell(from, direction, set.base);
    const isBelow = heightOf(from).lessThan(set.base);
    return vec2(
      isBelow.select(max(bottom.y, 0), max(top.x, 0)),
      isBelow.not().and(bottom.x.greaterThan(0)).select(bottom.x, top.y),
    );
  };
  const hg = (mu, g) => float(1 - g * g).div(pow(float(1 + g * g).sub(mu.mul(2 * g)), 1.5));

  const directionAt = (at) => {
    const far = unproject.mul(vec4(at.x.mul(2).sub(1), float(1).sub(at.y.mul(2)), 0.5, 1));
    return normalize(far.xyz.div(far.w));
  };
  const isHidden = (from, direction) => (isFlat || set.solidRadius <= 0
    ? bool(false) : shell(from, direction, set.solidRadius - set.radius).x.greaterThan(0));

  const march = Fn(() => {
    const at = floor(screenCoordinate.xy).mul(2).add(phase).add(0.5).div(full);
    const direction = directionAt(at).toVar();
    const from = eye.sub(centre).toVar();
    const range = span(from, direction).toVar();
    const result = vec4(0).toVar();
    If(range.y.greaterThan(range.x).and(isHidden(from, direction).not()), () => {
      const mu = dot(direction, sunDirection);
      const forward = hg(mu, 0.6).mul(0.8).add(hg(mu, -0.3).mul(0.2)).toVar();
      const wider = hg(mu, 0.3).toVar();
      const bend = saturate(float(thickness * 2).div(range.y.sub(range.x))).toVar();
      const through = float(1).toVar();
      const light = vec2(0).toVar();
      /** distance, weighted by what each step covers */
      const depth = float(0).toVar();
      /** how much of what is seen lies low in the layer */
      const low = float(0).toVar();
      const t = range.x.toVar();
      const before = float(0).toVar();
      Loop({ start: int(1), end: int(set.steps), condition: '<=' }, ({ i }) => {
        If(through.lessThan(0.01), () => { Break(); });
        const x = float(i).div(set.steps);
        const next = mix(range.x, range.y, x.mul(mix(x, 1, bend))).toVar();
        const p = from.add(direction.mul(next));
        // a sample covers more where the ray grazes the layer
        const wide = next.mul(pixel).mul(2).div(sqrt(max(abs(dot(direction, upOf(p))), 0.04))).toVar();
        const here = density(p, wide).toVar();
        const mean = before.add(here).mul(0.5).toVar();
        const step = next.sub(t).toVar();
        const middle = from.add(direction.mul(next.add(t).mul(0.5))).toVar();
        before.assign(here);
        t.assign(next);
        If(mean.greaterThan(0), () => {
          const passed = exp(mean.mul(step).mul(-extinction));
          const w = through.mul(float(1).sub(passed)).toVar();
          through.mulAssign(passed);
          depth.addAssign(next.sub(step.mul(0.5)).mul(w));
          low.addAssign(float(1).sub(smoothstep(0, TINT_HEIGHT, layerHeight(middle))).mul(w));
          const tau = sunDepth(middle, wide).toVar();
          const day = dot(upOf(middle), sunDirection).toVar();
          // single scattering plus two weaker, wider octaves for light scattered many times
          const sunlight = forward.mul(exp(tau.negate())).mul(0.5)
            .add(wider.mul(exp(tau.mul(-0.3))).mul(0.35)).add(exp(tau.mul(-0.08)).mul(0.3));
          light.addAssign(vec2(
            sunlight.mul(smoothstep(-0.12, 0.3, day)),
            saturate(layerHeight(middle).mul(1.6)).mul(0.65).add(0.35).mul(smoothstep(-0.2, 0.25, day).mul(0.9).add(0.1)),
          ).mul(w));
        });
      });
      const cover = float(1).sub(through);
      const hazy = set.atmosphere;
      const reach = depth.div(max(cover, 1e-4));
      let sunlit = sunColor.mul(light.x);
      // a low sun colours the clouds where they are, so the twilight also shows from space
      if (hazy?.sunTintNode) sunlit = sunlit.mul(hazy.sunTintNode(dot(upOf(from.add(direction.mul(reach))), sunDirection)));
      let lit = sunlit.add(skyColor.mul(light.y));
      lit = lit.mul(mix(vec3(1), tint, low.div(max(cover, 1e-4))));
      if (hazy) {
        const at = eye.add(direction.mul(reach));
        lit = mix(lit, hazy.colorToward(direction).mul(cover), hazy.amount(eye, at));
      }
      result.assign(vec4(lit, cover));
    });
    return result;
  });

  const createTarget = () => new RenderTarget(1, 1, { type: HalfFloatType, depthBuffer: false });
  const fresh = createTarget(), target = createTarget(), history = createTarget();
  const marchMaterial = new NodeMaterial();
  marchMaterial.fragmentNode = march();

  // the whole picture: this frame's pixels as marched, the others from where they were seen the frame before
  const resolve = Fn(() => {
    const at = floor(screenCoordinate.xy);
    const direction = directionAt(at.add(0.5).div(full)).toVar();
    // the clouds are far, so where the layer begins is near enough to follow the eye's way
    const distance = max(span(eye.sub(centre), direction).x, thickness * 2);
    const point = previousProject.mul(vec4(direction.mul(distance).add(moved), 1)).toVar();
    const ndc = point.xy.div(point.w);
    const before = vec2(ndc.x.mul(0.5).add(0.5), float(0.5).sub(ndc.y.mul(0.5))).toVar();
    const isMarched = mod(at, 2).equal(phase).all();
    const isKnown = hasHistory.greaterThan(0).and(point.w.greaterThan(0))
      .and(before.greaterThanEqual(0).all()).and(before.lessThanEqual(1).all());
    // where nothing is known, the neighbours marched just now stand in
    const near = texture(fresh.texture, at.sub(phase).mul(0.5).add(0.5).div(freshSize)).level(0);
    return isMarched.not().and(isKnown).select(texture(history.texture, before).level(0), near);
  });
  const resolveMaterial = new NodeMaterial();
  resolveMaterial.fragmentNode = resolve();
  const quad = new QuadMesh(marchMaterial);

  // the layer as it is drawn into the scene: for any camera at the eye, so also through a scope
  const view = normalize(positionWorld.sub(cameraPosition));
  const clouds = Fn(() => {
    const point = project.mul(vec4(view, 1));
    const ndc = point.xy.div(point.w);
    const at = vec2(ndc.x.mul(0.5).add(0.5), float(0.5).sub(ndc.y.mul(0.5)));
    return texture(target.texture, at).mul(strength);
  });
  const material = new NodeMaterial();
  material.side = BackSide;
  material.transparent = true;
  material.depthWrite = false;
  material.fog = false;
  material.lights = false;
  material.blending = CustomBlending;
  material.blendSrc = OneFactor;
  material.blendDst = OneMinusSrcAlphaFactor;
  material.outputNode = clouds();
  material.depthNode = Fn(() => {
    const entry = span(cameraPosition.sub(centre), view).x;
    const z = cameraViewMatrix.mul(vec4(view.mul(max(entry, 1)), 0)).z;
    return clamp(viewZToPerspectiveDepth(min(z, cameraNear.negate()), cameraNear, cameraFar), 0, 0.999999);
  })();
  // with all ground below the layer and the eye there too, the depth can be set at the corners instead of per pixel:
  // the GPU then skips what is covered before it lays the clouds over it
  const under = material.clone();
  under.outputNode = material.outputNode;
  under.depthNode = null;
  const clip = modelViewProjection;
  under.vertexNode = vec4(clip.xy, clip.w.mul(0.999999), clip.w);
  const mesh = new Mesh(new IcosahedronGeometry(10, 2), material);
  mesh.frustumCulled = false;
  mesh.renderOrder = -1;
  mesh.onBeforeRender = (_renderer, _scene, camera) => {
    mesh.matrixWorld.setPosition(camera.matrixWorld.elements[12], camera.matrixWorld.elements[13], camera.matrixWorld.elements[14]);
    mesh.modelViewMatrix.multiplyMatrices(camera.matrixWorldInverse, mesh.matrixWorld);
  };
  mesh.matrixAutoUpdate = false;
  mesh.matrixWorldAutoUpdate = false;

  const size = new Vector2(), rotation = new Matrix4(), last = new Vector3(), viewer = new Vector3();
  let frame = 0, isFresh = true;
  return {
    /** add this to the scene */
    mesh,
    /** centre of the planet; may be moved, for a game that draws relative to a moving point */
    centre: centre.value,
    sunDirection: sunDirection.value,
    sunColor: sunColor.value,
    skyColor: skyColor.value,
    /** 0 hides the clouds, for example at the edge of space */
    set strength(value) { strength.value = value; },
    /** share (0..1) of the view the clouds cover at a screen position (from the top left) of the marched camera */
    coverNode: (at) => texture(target.texture, at).a.mul(strength),
    /** march for this camera; call once per frame before the scene is rendered */
    render(camera) {
      camera.updateMatrixWorld();
      if (set.isGroundBelow && !isFlat) {
        mesh.material = viewer.setFromMatrixPosition(camera.matrixWorld).distanceTo(centre.value) < set.base + set.radius ? under : material;
      }
      renderer.getDrawingBufferSize(size).multiplyScalar(set.resolution).ceil();
      if (size.x !== target.width || size.y !== target.height) {
        target.setSize(size.x, size.y);
        history.setSize(size.x, size.y);
        fresh.setSize(Math.ceil(size.x / 2), Math.ceil(size.y / 2));
        isFresh = true;
      }
      full.value.copy(size);
      freshSize.value.set(fresh.width, fresh.height);
      phase.value.fromArray(PHASES[frame++ % PHASES.length]);
      eye.value.setFromMatrixPosition(camera.matrixWorld);
      moved.value.subVectors(eye.value, last);
      // after a jump the frames before show another place
      hasHistory.value = isFresh || moved.value.length() > thickness ? 0 : 1;
      previousProject.value.copy(project.value);
      last.copy(eye.value);
      isFresh = false;
      // turned but not moved: with the eye's place in them, single precision on the GPU shakes the rays by pixels
      rotation.extractRotation(camera.matrixWorld);
      project.value.copy(rotation).transpose().premultiply(camera.projectionMatrix);
      unproject.value.multiplyMatrices(rotation, camera.projectionMatrixInverse);
      pixel.value = 2 / (camera.projectionMatrix.elements[5] * size.y);
      const previous = renderer.getRenderTarget();
      renderer.setRenderTarget(fresh);
      quad.material = marchMaterial;
      quad.render(renderer);
      renderer.setRenderTarget(target);
      quad.material = resolveMaterial;
      quad.render(renderer);
      renderer.setRenderTarget(previous);
      renderer.copyTextureToTexture(target.texture, history.texture);
    },
    dispose() {
      for (const item of [map, fresh, target, history, round, marchMaterial, resolveMaterial, material, under, mesh.geometry]) item.dispose();
    },
  };
}
