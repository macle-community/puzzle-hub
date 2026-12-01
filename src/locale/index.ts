import { createI18n } from "vue-i18n";
import en from "./en.json";
import am from "./am.json";
import { readStorage, writeStorage } from "@/utils/storage";

export type SupportedLocale = "en" | "am";

const LOCALE_STORAGE_KEY = "ethio_puzzle_locale";

const savedLocale = readStorage<SupportedLocale>(LOCALE_STORAGE_KEY, "en");

export const i18n = createI18n({
  legacy: false,
  locale: savedLocale === "am" ? "am" : "en",
  fallbackLocale: "en",
  messages: { en, am },
});

/**
 * Updates the active UI language and persists it locally.
 */
export function setAppLocale(locale: SupportedLocale): void {
  i18n.global.locale.value = locale;
  writeStorage(LOCALE_STORAGE_KEY, locale);
}
