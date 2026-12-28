// Sound list entry -> samples. Pure: no audio context, so it runs in a worker.
// The synths come in as arguments (see prebake-worker.js).

const BLOCK = 4096;
const LAYER_BLOCK = 512; // small, so that notes of layered sounds start on time
const QUIET = 1e-4;
const MAX_SECONDS = 8;
const LOOP_FADE = 0.15; // seconds of crossfade that make a loop seamless

/** A Beat Studio preset played once. Rings out to silence; a loop is cut to `seconds` and made seamless. */
export function renderPreset(Synth, preset, { note, velocity = 1, seconds = 0.5, loop = false }, rate) {
  const synth = new Synth(rate);
  synth.name = preset.id;
  synth.setParams(preset.values);
  synth.noteOn(note ?? preset.values.rootNote ?? (preset.octave + 1) * 12, velocity, 1);
  const fade = loop ? Math.round(LOOP_FADE * rate) : 0;
  const held = Math.round(seconds * rate) + fade;
  const limit = loop ? held : Math.round(MAX_SECONDS * rate);
  const blocks = [];
  let length = 0, isReleased = false;
  while (length < limit) {
    if (!loop && !isReleased && length >= held) {
      synth.noteOff(1);
      isReleased = true;
    }
    const size = Math.min(BLOCK, limit - length);
    const left = new Float32Array(size), right = new Float32Array(size);
    synth.render(left, right);
    blocks.push([left, right]);
    length += size;
    if (isReleased && left.every((x) => Math.abs(x) < QUIET) && right.every((x) => Math.abs(x) < QUIET)) break;
  }
  const channels = [0, 1].map((c) => {
    const data = join(blocks, c, length);
    return loop ? makeSeamless(data, fade) : data;
  });
  return { channels, rate };
}

/**
 * A sound of several layers ({ bpm, layers: [{ name, params, notes: [{ at, seconds, pitch, level }] }] }),
 * each with its own synth, mixed down. A layer that is a duck source dips the others, as in Beat Studio.
 */
export function renderLayers(Synth, { bpm, layers }, rate) {
  const tracks = layers.map(({ name, params, notes }) => {
    const synth = new Synth(rate);
    synth.name = name;
    synth.bpm = bpm;
    synth.setParams(params);
    const events = notes.flatMap(({ at, seconds, pitch, level }, id) => [
      { frame: Math.round(at * rate), id, pitch, level },
      { frame: Math.round((at + seconds) * rate), id },
    ]).sort((a, b) => a.frame - b.frame);
    return { synth, events, isDuckSource: params.duckSource === 'on', duck: params.duck };
  });
  const lastEvent = Math.max(0, ...tracks.flatMap((t) => t.events.map((e) => e.frame)));
  const limit = lastEvent + Math.round(MAX_SECONDS * rate);
  const blocks = [];
  let length = 0;
  while (length < limit) {
    const left = new Float32Array(LAYER_BLOCK), right = new Float32Array(LAYER_BLOCK);
    for (const track of tracks) {
      while (track.events.length && track.events[0].frame < length + LAYER_BLOCK) {
        const { id, pitch, level } = track.events.shift();
        if (pitch === undefined) {
          track.synth.noteOff(id);
          continue;
        }
        track.synth.noteOn(pitch, level, id);
        if (!track.isDuckSource) continue;
        for (const other of tracks) if (other !== track && other.duck > 0) other.synth.duck();
      }
    }
    for (const { synth } of tracks) {
      const l = new Float32Array(LAYER_BLOCK), r = new Float32Array(LAYER_BLOCK);
      synth.render(l, r);
      for (let i = 0; i < LAYER_BLOCK; i++) {
        left[i] += l[i];
        right[i] += r[i];
      }
    }
    blocks.push([left, right]);
    length += LAYER_BLOCK;
    if (length > lastEvent && left.every((x) => Math.abs(x) < QUIET) && right.every((x) => Math.abs(x) < QUIET)) break;
  }
  return { channels: [0, 1].map((c) => join(blocks, c, length)), rate };
}

const join = (blocks, channel, length) => {
  const data = new Float32Array(length);
  let at = 0;
  for (const block of blocks) {
    data.set(block[channel], at);
    at += block[channel].length;
  }
  return data;
};

/** Blends the end into the start and drops it, so that the last sample leads into the first. */
export function makeSeamless(data, fade) {
  const length = data.length - fade;
  const out = data.slice(0, length);
  for (let i = 0; i < fade; i++) {
    const t = i / fade;
    out[i] = data[i] * Math.sqrt(t) + data[length + i] * Math.sqrt(1 - t);
  }
  return out;
}

/** A grunt of speech-synthesis, or null if the text says nothing. */
export function renderGrunt(voice, { grunt, gender = 'male', intensity = 1, pitch = 1, effect }, rate) {
  const rendered = voice.render(grunt, gender, intensity, pitch, rate, undefined, effect);
  // seconds and starts (when each sound begins) are for subtitles and mouth movement
  return rendered && { channels: [rendered.samples], rate, seconds: rendered.seconds, starts: rendered.starts };
}
