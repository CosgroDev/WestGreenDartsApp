"use server";

import { cookies } from "next/headers";
import { THEME_COOKIE, isThemeChoice } from "@/lib/themes";

/**
 * Remember the colour scheme on this phone. It is a server-set cookie because
 * Safari discards script-written storage after a week without a visit.
 */
export async function setThemeAction(choice: string): Promise<{ ok: true } | { ok: false; message: string }> {
  if (!isThemeChoice(choice)) return { ok: false, message: "That colour scheme is not available." };
  (await cookies()).set(THEME_COOKIE, choice, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 365
  });
  return { ok: true };
}
