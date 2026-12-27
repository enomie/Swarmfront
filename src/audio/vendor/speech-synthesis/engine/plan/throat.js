// The singing tables, read per vowel.
import * as D from '../data/index.js';

/** [Hz, level, width] x5 of a vowel letter in a throat of the singing tables. clarity 0 = as sung, 1 = spoken values where the tables differ. */
export function throatRow(throat, letter, spread = 1, clarity = 0) {
  const table = D.THROATS[throat], [a, b] = D.THROAT_MIXES[letter] || [letter, letter];
  const hzOf = (vowel, hz, n) => {
    const spoken = D.SPOKEN_FORMANTS[throat]?.[vowel]?.[n];
    return spoken ? hz + (spoken - hz) * clarity : hz;
  };
  return (table[a] || table.a).map(([hz, db, width], n) => {
    const [otherHz, otherDb, otherWidth] = (table[b] || table.a)[n];
    return [(hzOf(a, hz, n) + hzOf(b, otherHz, n)) / 2, (10 ** (db * spread / 20) + 10 ** (otherDb * spread / 20)) / 2, (width + otherWidth) / 2];
  });
}
