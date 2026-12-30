import de from './locales/de.json';
import en from './locales/en.json';
import { readStored, writeStored } from './storage';

export type TextKey = keyof typeof en;
export type Locale = 'en' | 'de';

const LOCALES: Record<Locale, Record<TextKey, string>> = { en, de };

const STORAGE_KEY = 'locale';
const listeners: (() => void)[] = [];

const isLocale = (value: unknown): value is Locale => value === 'en' || value === 'de';

const initialLocale = (): Locale => {
  const stored = readStored(STORAGE_KEY);
  if (isLocale(stored)) return stored;
  const preferred = globalThis.navigator?.language.slice(0, 2);
  return isLocale(preferred) ? preferred : 'en';
};

let locale = initialLocale();

export const getLocale = (): Locale => locale;

export const t = (key: TextKey): string => LOCALES[locale][key];

/** runs the listener now and after every change of the language */
export const onLocaleChange = (listener: () => void): void => {
  listeners.push(listener);
  listener();
};

export const setLocale = (next: Locale): void => {
  locale = next;
  writeStored(STORAGE_KEY, next);
  for (const listener of listeners) listener();
};
