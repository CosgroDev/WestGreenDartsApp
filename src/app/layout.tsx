import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import { AppShell } from "@/components/AppShell";
import { THEME_COOKIE, THEME_STYLE_ID, readThemeChoice, themeBarColour, themeCss } from "@/lib/themes";
import "../app/globals.css";

export const metadata: Metadata = {
  title: "West Green Darts",
  description: "Mobile-first darts team manager for West Green Darts",
  icons: {
    icon: "/west_green_logo.png",
    shortcut: "/west_green_logo.png",
    apple: "/icon-192.png"
  },
  appleWebApp: { capable: true, title: "West Green", statusBarStyle: "black-translucent" }
};

const themeChoice = async () => readThemeChoice((await cookies()).get(THEME_COOKIE)?.value);

export async function generateViewport(): Promise<Viewport> {
  return {
    width: "device-width",
    initialScale: 1,
    // Without this the safe-area insets are zero and content sits under the notch.
    viewportFit: "cover",
    themeColor: themeBarColour(await themeChoice())
  };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Sent with the page, so the chosen colours are there from the first paint.
  const css = themeCss(await themeChoice());
  return (
    <html lang="en">
      <head>
        <style id={THEME_STYLE_ID} dangerouslySetInnerHTML={{ __html: css }} />
      </head>
      <body>
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
