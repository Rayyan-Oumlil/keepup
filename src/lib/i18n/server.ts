import { cookies, headers } from "next/headers";
import { LANGUAGE_COOKIE, languageFrom, type Language } from "./translate";

export async function requestLanguage(): Promise<Language> {
  const [chosen, sent] = await Promise.all([cookies(), headers()]);
  return languageFrom(chosen.get(LANGUAGE_COOKIE)?.value, sent.get("accept-language"));
}
