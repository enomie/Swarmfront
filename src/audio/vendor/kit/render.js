// Sound list entry -> samples. Pure: no audio context, so it runs in a worker.
// The synths come in as arguments (see prebake-worker.js).

const BLOCK = 4096;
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
    const data = new Float32Array(length);
    let at = 0;
    for (const block of blocks) {
      data.set(block[c], at);
      at += block[c].length;
    }
    return loop ? makeSeamless(data, fade) : data;
  });
  return { channels, rate };
}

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
export function renderGrunt(voice, { grunt, gender = 'male', intensity = 1, pitch = 1 }, rate) {
  const rendered = voice.render(grunt, gender, intensity, pitch, rate);
  return rendered && { channels: [rendered.samples], rate };
}
