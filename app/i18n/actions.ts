"use server";

import { cookies } from "next/headers";
import { isLocale, localeCookie } from "./messages";

export async function setLocale(value: string) {
  if (isLocale(value)) {
    (await cookies()).set(localeCookie, value, {
      path: "/", maxAge: 60 * 60 * 24 * 365, httpOnly: true, sameSite: "lax",
    });
  }
}
