// The grunts of the player character (contract: docs/voice.md). The game only says what happened.

const PRIORITY = { jump: 1, land: 1, landHard: 2 };
const SPACING = 0.35; // seconds between two sounds of equal priority

/**
 * audio: the game audio (prepare, play, info). grunts: { jump: [text], land: [...], landHard: [...] }.
 * voice: a voice of speech-synthesis, may be changed with setVoice (male, female, characters).
 */
export function createPlayerVoice(audio, { grunts, voice = 'male', effect = { name: 'helmet' }, volume = 1, now = () => performance.now() / 1000, random = Math.random }) {
  let current = voice;
  let speaking = null; // { sound, priority, started, until }
  const last = {};
  const name = (event, i) => `voice:${current}:${event}:${i}`;

  const prepare = () => audio.prepare(Object.fromEntries(Object.keys(PRIORITY).flatMap((event) =>
    (grunts[event] ?? []).map((grunt, i) => [name(event, i), { grunt, gender: current, effect }]))));

  return {
    /** Renders all takes of the current voice; call at game start. */
    prepare,
    /** Another player character; resolves once its takes are rendered. */
    setVoice(next) {
      current = next;
      return prepare();
    },
    /** One sound at a time; a more important one cuts in. Returns true if something is heard. */
    say(event) {
      const takes = grunts[event]?.length ?? 0;
      const priority = PRIORITY[event];
      if (!takes || !priority) return false;
      const time = now();
      if (speaking && priority <= speaking.priority && (time < speaking.until || time - speaking.started < SPACING)) return false;
      let i = Math.floor(random() * takes);
      if (takes > 1 && i === last[event]) i = (i + 1) % takes;
      const sound = audio.play(name(event, i), { volume });
      if (!sound) return false;
      speaking?.sound.stop(0.03);
      last[event] = i;
      speaking = { sound, priority, started: time, until: time + (audio.info(name(event, i))?.seconds ?? 0) };
      return true;
    },
  };
}
