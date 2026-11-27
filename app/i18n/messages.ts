import { en } from "./en";
import { fr } from "./fr";

export const messages = { en, fr };
export type Messages = typeof en;
export type Locale = keyof typeof messages;
export const localeCookie = "grindelwald-language";

export function isLocale(value: unknown): value is Locale {
  return value === "en" || value === "fr";
}
