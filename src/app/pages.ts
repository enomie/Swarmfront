import type { TextKey } from './i18n';

export type PageId = 'game' | 'flat';

/** the pages of the build, linked from the menu; relative, so `dist/` runs from any folder */
export const PAGES: { id: PageId; href: string; label: TextKey }[] = [
  { id: 'game', href: './index.html', label: 'page.game' },
  { id: 'flat', href: './flat.html', label: 'page.flat' },
];
