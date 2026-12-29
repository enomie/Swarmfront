import { describe, expect, it } from 'vitest';
import viteConfig from '../../vite.config.ts?raw';
import { LOCALES } from './i18n';
import { PAGES } from './pages';

describe('pages', () => {
  it('lists every page of the build', () => {
    const inputs = [...viteConfig.matchAll(/'([\w-]+\.html)'/g)].map(([, file]) => `./${file}`);
    expect(PAGES.map((page) => page.href).sort()).toEqual(inputs.sort());
  });

  it('labels every page in every language', () => {
    for (const texts of Object.values(LOCALES)) {
      for (const { label } of PAGES) expect(texts[label], label).toBeTruthy();
    }
  });
});
