// The voices to choose from, young to old: each is a gender's voice with its own pitch, size and age marks. Pure data.
// The keys 'male' and 'female' are the adults and change nothing. No tempo here: all voices speak at the same speed.
// pitch, size, breath, jitter: factors (size < 1 = smaller body, higher formants); roughness, wobble: added to the knobs.
const PLAIN = { pitch: 1, size: 1, breath: 1, jitter: 1, roughness: 0, wobble: 0 };
const make = (gender, changes = {}) => ({ ...PLAIN, gender, ...changes });

export const CHARACTERS = {
  'male-child': make('male', { pitch: 2.1, size: 0.78 }),
  'male-young': make('male', { pitch: 1.3, size: 0.92 }),
  male: make('male'),
  'male-mature': make('male', { pitch: 0.82, size: 1.09, roughness: 0.2 }),
  'male-old': make('male', { pitch: 1.1, size: 0.99, breath: 2, jitter: 2.5, roughness: 0.4, wobble: 0.35 }),
  'female-child': make('female', { pitch: 1.35, size: 0.82 }),
  'female-young': make('female', { pitch: 1.14, size: 0.93 }),
  female: make('female'),
  'female-mature': make('female', { pitch: 0.85, size: 1.07, roughness: 0.1 }),
  'female-old': make('female', { pitch: 0.8, size: 1.02, breath: 2, jitter: 2.5, roughness: 0.3, wobble: 0.35 }),
};
