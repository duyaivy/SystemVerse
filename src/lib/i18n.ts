export type Locale = "en" | "vi";

export interface LocalizedText {
  readonly en: string;
  readonly vi?: string;
}

export const DEFAULT_LOCALE: Locale = "en";

export const SUPPORTED_LOCALES: readonly {
  readonly code: Locale;
  readonly label: string;
  readonly status: "active" | "planned";
}[] = [
  { code: "en", label: "English", status: "active" },
  { code: "vi", label: "Tiếng Việt (Planned)", status: "planned" },
];

export function resolveLocalizedText(
  text: LocalizedText,
  locale: Locale = DEFAULT_LOCALE,
): string {
  if (locale === "vi" && text.vi) {
    return text.vi;
  }
  return text.en;
}
