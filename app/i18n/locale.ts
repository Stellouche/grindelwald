import { cache } from "react";
import { cookies } from "next/headers";
import { isLocale, localeCookie } from "./messages";

export const getLocale = cache(async () => {
  const value = (await cookies()).get(localeCookie)?.value;
  return isLocale(value) ? value : "en";
});
