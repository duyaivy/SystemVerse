export type Locale = "en" | "vi";

export interface LocalizedText {
  readonly en: string;
  readonly vi?: string;
}

export const DEFAULT_LOCALE: Locale = "vi";

export const SUPPORTED_LOCALES: readonly {
  readonly code: Locale;
  readonly label: string;
  readonly nativeLabel: string;
  readonly status: "active" | "planned";
}[] = [
  { code: "vi", label: "Tiếng Việt", nativeLabel: "Tiếng Việt", status: "active" },
  { code: "en", label: "English", nativeLabel: "English", status: "active" },
];

export function resolveLocalizedText(
  text: LocalizedText,
  locale: Locale = DEFAULT_LOCALE,
): string {
  if (locale === "vi" && text.vi && text.vi.trim().length > 0) {
    return text.vi;
  }
  return text.en;
}

export function tBi(locale: Locale, vi: string, en: string): string {
  return locale === "vi" ? vi : en;
}
