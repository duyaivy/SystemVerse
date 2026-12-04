"use client";

import { create } from "zustand";
import { DEFAULT_LOCALE, type Locale } from "@/lib/i18n";

export const LOCALE_STORAGE_KEY = "systemverse:locale:v1";

export interface LocaleState {
  readonly locale: Locale;
  readonly hydrated: boolean;
  hydrate(): void;
  setLocale(locale: Locale): void;
  toggleLocale(): void;
}

function readStoredLocale(): Locale {
  if (typeof window === "undefined") {
    return DEFAULT_LOCALE;
  }
  try {
    const raw = window.localStorage.getItem(LOCALE_STORAGE_KEY);
    if (raw === "vi" || raw === "en") {
      return raw;
    }
  } catch {
    // Ignore storage access errors in restricted browsing contexts
  }
  return DEFAULT_LOCALE;
}

function writeStoredLocale(locale: Locale): void {
  if (typeof window === "undefined") {
    return;
  }
  try {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, locale);
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

function syncDocumentLang(locale: Locale): void {
  if (typeof document !== "undefined") {
    document.documentElement.lang = locale;
  }
}

export const useLocaleStore = create<LocaleState>((set, get) => ({
  locale: DEFAULT_LOCALE,
  hydrated: false,

  hydrate: () => {
    if (get().hydrated) {
      return;
    }
    const nextLocale = readStoredLocale();
    syncDocumentLang(nextLocale);
    set({ locale: nextLocale, hydrated: true });
  },

  setLocale: (locale) => {
    writeStoredLocale(locale);
    syncDocumentLang(locale);
    set({ locale, hydrated: true });
  },

  toggleLocale: () => {
    const nextLocale: Locale = get().locale === "vi" ? "en" : "vi";
    writeStoredLocale(nextLocale);
    syncDocumentLang(nextLocale);
    set({ locale: nextLocale, hydrated: true });
  },
}));

export function useLocale(): Locale {
  return useLocaleStore((s) => s.locale);
}

export function useT(): (vi: string, en: string) => string {
  const locale = useLocale();
  return (vi: string, en: string): string => (locale === "vi" ? vi : en);
}
