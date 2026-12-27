import de from './locales/de.json';
import en from './locales/en.json';

export type TextKey = keyof typeof en;

export const LOCALES: Record<string, Record<TextKey, string>> = { en, de };

const locale = typeof navigator === 'undefined' ? 'en' : navigator.language.slice(0, 2);

export const t = (key: TextKey): string => (LOCALES[locale] ?? en)[key];
