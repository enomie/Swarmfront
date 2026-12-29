// Game audio: buffers every sound ahead of time and plays it at its place in the 3D world.
import { createMaster } from '../beat-studio/audio/master.js';

const RATE = 48000; // of the rendered buffers; the browser resamples if the device differs
const NEAR = 3;     // distance up to which a sound is at full volume
const FAR = 120;    // distance from which it is silent
const MAX_VOICES = 32;
const GLIDE = 0.1;  // seconds in which a running sound gets most of the way to a new volume or speed

export function createGameAudio({ isMuted = () => false, near = NEAR, far = FAR } = {}) {
  const buffers = new Map(); // name -> { channels, rate } until there is a context, then AudioBuffer
  const playing = new Set();
  const infos = new Map(); // name -> { seconds, starts }
  let context = null, output = null, gate = null;

  const toBuffer = (entry) => {
    if (!context || entry instanceof AudioBuffer) return entry;
    const buffer = context.createBuffer(entry.channels.length, entry.channels[0].length, entry.rate);
    entry.channels.forEach((data, i) => buffer.copyToChannel(data, i));
    return buffer;
  };

  const place = (node, [x, y, z]) => {
    if (node.positionX) {
      node.positionX.value = x;
      node.positionY.value = y;
      node.positionZ.value = z;
    } else node.setPosition(x, y, z);
  };

  const followMute = () => {
    if (gate) gate.gain.value = isMuted() ? 0 : 1;
  };

  return {
    /** Renders all sounds in a worker; call at game start. Needs no user gesture. */
    prepare(sounds, onProgress = () => {}) {
      const total = Object.keys(sounds).length;
      if (!total) return Promise.resolve();
      const worker = new Worker(new URL('./prebake-worker.js', import.meta.url), { type: 'module' });
      let done = 0;
      return new Promise((resolve, reject) => {
        worker.onmessage = ({ data }) => {
          if (data.isDone) {
            worker.terminate();
            resolve();
            return;
          }
          if (data.error) console.warn(`[audio] ${data.name}: ${data.error}`);
          else {
            const seconds = data.seconds ?? data.channels[0].length / data.rate;
            infos.set(data.name, { seconds, starts: data.starts });
            buffers.set(data.name, toBuffer(data));
          }
          onProgress(++done / total);
        };
        worker.onerror = (event) => {
          worker.terminate();
          reject(new Error(event.message || 'audio worker failed'));
        };
        worker.postMessage({ sounds, rate: RATE });
      });
    },

    /** Call from a click or key press: browsers allow no audio before. */
    unlock() {
      if (!context) {
        const AudioContextClass = globalThis.AudioContext || globalThis.webkitAudioContext;
        if (!AudioContextClass) return;
        context = new AudioContextClass();
        gate = context.createGain();
        gate.connect(context.destination);
        output = createMaster(context, gate);
        for (const [name, entry] of buffers) buffers.set(name, toBuffer(entry));
        followMute();
      }
      if (context.state === 'suspended') void context.resume();
    },

    /** Length of a prepared sound and, for voices, when each speech sound begins. */
    info: (name) => infos.get(name) ?? null,

    /** Position and view direction of the ears, every frame. */
    setListener(position, forward, up = [0, 1, 0]) {
      if (!context) return;
      followMute();
      const { listener } = context;
      if (listener.positionX) {
        [listener.positionX.value, listener.positionY.value, listener.positionZ.value] = position;
        [listener.forwardX.value, listener.forwardY.value, listener.forwardZ.value] = forward;
        [listener.upX.value, listener.upY.value, listener.upZ.value] = up;
      } else {
        listener.setPosition(...position);
        listener.setOrientation(...forward, ...up);
      }
    },

    /**
     * Plays a prepared sound, at `position` in the world or, without one, right at the ears.
     * Returns { setPosition, set, stop } or null if nothing is played. `fade` and
     * `stop(seconds)` ramp the volume up and down, so that loops do not click.
     */
    play(name, { position, volume = 1, speed = 1, loop = false, fade = 0 } = {}) {
      const buffer = buffers.get(name);
      if (!context || context.state !== 'running' || !buffer) return null;
      if (isMuted() && !loop) return null; // loops keep running silently behind the gate
      followMute();
      if (playing.size >= MAX_VOICES) {
        const oldest = [...playing].find((v) => !v.isLoop);
        oldest?.stop();
      }
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.loop = loop;
      source.playbackRate.value = speed;
      const gain = context.createGain();
      gain.gain.value = volume;
      if (fade) {
        gain.gain.setValueAtTime(0, context.currentTime);
        gain.gain.linearRampToValueAtTime(volume, context.currentTime + fade);
      }
      source.connect(gain);
      let panner = null;
      if (position) {
        panner = context.createPanner();
        panner.panningModel = 'equalpower'; // left and right by direction, cheap
        panner.distanceModel = 'linear';
        panner.refDistance = near;
        panner.maxDistance = far;
        place(panner, position);
        gain.connect(panner);
        panner.connect(output);
      } else gain.connect(output);
      const voice = {
        isLoop: loop,
        setPosition: (to) => panner && place(panner, to),
        set: ({ volume: toVolume, speed: toSpeed }) => {
          // glides there, so that it can be set every frame without clicks
          const now = context.currentTime;
          if (toVolume !== undefined) {
            gain.gain.cancelScheduledValues(now);
            gain.gain.setTargetAtTime(toVolume, now, GLIDE);
          }
          if (toSpeed !== undefined) source.playbackRate.setTargetAtTime(toSpeed, now, GLIDE);
        },
        stop: (fadeOut = 0) => {
          playing.delete(voice);
          if (fadeOut) {
            // onended disconnects once it has faded away
            const now = context.currentTime;
            gain.gain.cancelScheduledValues(now);
            gain.gain.setValueAtTime(gain.gain.value, now);
            gain.gain.linearRampToValueAtTime(0, now + fadeOut);
            source.stop(now + fadeOut);
            return;
          }
          source.onended = null;
          source.stop();
          (panner ?? gain).disconnect();
        },
      };
      source.onended = () => {
        playing.delete(voice);
        (panner ?? gain).disconnect();
      };
      playing.add(voice);
      source.start();
      return voice;
    },
  };
}
