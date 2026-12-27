import { describe, expect, it } from 'vitest';
import { LOCALES, onLocaleChange, setLocale, t } from './i18n';

describe('setLocale', () => {
  it('switches the texts and informs listeners', () => {
    let title = '';
    onLocaleChange(() => (title = t('app.title')));
    setLocale('de');
    expect(title).toBe(LOCALES.de['app.title']);
    setLocale('en');
    expect(title).toBe(LOCALES.en['app.title']);
  });
});

describe('locales', () => {
  it('translate every english text', () => {
    expect(Object.keys(LOCALES.de!).sort()).toEqual(Object.keys(LOCALES.en!).sort());
  });
});
