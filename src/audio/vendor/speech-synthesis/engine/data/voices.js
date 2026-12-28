// The voices (male, female) and the fixed phrase lists. Pure data.
// pulse, softness: the own glottal pulse and how soft it is (tuning.genderSource); level: evens out the loudness that pulse changes; breathiness: factor on the breath; brilliance: dB added to the upper resonances (tuning.brilliance).
export const VOICES = {
  male: { pitch: 118, breath: 0.14, brightness: 0.34, intensity: 0.82, tract: 1, throat: 'tenor', spread: 1, lean: 1, pulse: { open: 0.36, close: 0.11 }, softness: 0.7, level: 0.86, breathiness: 0.6, brilliance: 0 },
  female: { pitch: 208, breath: 0.12, brightness: 0.56, intensity: 0.72, tract: 1.12, throat: 'alto', spread: 0.55, lean: 0, pulse: { open: 0.5, close: 0.2 }, softness: 1.25, level: 1, breathiness: 1.4, brilliance: 6 }, // spread: how far apart the table levels stay (< 1: more highs, the alto table is a soft sung voice) // tract: relative vocal tract length (shorter = higher formants)
};
/** 20 things a jumper says (all written phonetically, see vocabulary) when something hits: text, and the impact strength (0..1) it fits. */
export const PHRASES = [
  ['oo', 0, 0.3], ['hei!', 0, 0.35], ['umpf', 0, 0.5], ['uuf', 0, 0.5], ['woo!', 0, 0.5],
  ['au!', 0.1, 0.6], ['autsh!', 0.1, 0.6], ['mmf', 0.15, 0.6], ['ukh', 0.2, 0.7], ['iik!', 0.2, 0.6],
  ['hnng', 0.25, 0.75], ['ag!', 0.3, 0.8], ['oo noo!', 0.3, 0.8], ['noo noo!', 0.3, 0.8], ['aarg!', 0.4, 0.9],
  ['ak', 0.4, 0.9], ['help!', 0.5, 1], ['mama!', 0.5, 1], ['nooo!', 0.6, 1], ['aaarg!', 0.7, 1],
];

/** Take-off and splat grunts: one is picked at random, never the same twice in a row. */
export const JUMP_GRUNTS = ['ha', 'hap!', 'haa!', 'huu!', 'jaa!', 'wii!', 'wuu!', 'hei hoo!'];
export const SPLAT_GRUNTS = ['ak', 'ukh!', 'erk', 'uuf!', 'gaa!', 'bleg', 'umpf!', 'ag!'];

/** What a player character grunts when a game reports an event (games only name the event). Reuses the jump and splat grunts where they fit. */
export const EVENT_GRUNTS = {
  jump: JUMP_GRUNTS.filter((t) => ['ha', 'hap!', 'haa!', 'huu!'].includes(t)), // effort, no cheering
  land: ['uf', 'umf', 'hng', 'hmf'],
  landHard: [...SPLAT_GRUNTS.filter((t) => ['ukh!', 'uuf!', 'umpf!', 'ag!'].includes(t)), 'aarg!', 'autsh!'],
};
