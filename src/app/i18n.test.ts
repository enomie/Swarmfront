import { describe, expect, it } from 'vitest';
import { LOCALES } from './i18n';

describe('locales', () => {
  it('translate every english text', () => {
    expect(Object.keys(LOCALES.de!).sort()).toEqual(Object.keys(LOCALES.en!).sort());
  });
});
