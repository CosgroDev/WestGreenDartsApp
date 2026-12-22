import { AUTO, DEFAULT_THEME, SHADES, THEMES, isThemeChoice, readThemeChoice, themeBarColour, themeColours, themeCss } from "@/lib/themes";

const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

describe.each(THEMES.map((theme) => [theme.name, theme] as const))("%s", (_name, theme) => {
  const c = themeColours(theme);
  const failures = (pairs: [string, string][], minimum: number) =>
    pairs.filter(([text, on]) => contrast(c[text], c[on]) < minimum)
      .map(([text, on]) => `${text} on ${on}: ${contrast(c[text], c[on]).toFixed(2)}`);

  test("defines every shade as a hex colour", () => {
    for (const name of ["slate", "accent", "emerald", "red", "amber", "purple", "blue"]) {
      for (const shade of SHADES) expect(c[`${name}-${shade}`]).toMatch(/^#[0-9a-f]{6}$/);
    }
  });

  test("body text is readable on every neutral surface", () => {
    const text = [400, 500, 600, 700, 800, 900].map((s) => `slate-${s}`);
    const on = ["bg", "surface", "raised", "slate-50", "slate-100"];
    expect(failures(text.flatMap((t) => on.map((o): [string, string] => [t, o])), 4.5)).toEqual([]);
  });

  test("coloured text is readable on surfaces and on its own tint", () => {
    const pairs = ["accent", "emerald", "red", "amber", "purple", "blue"].flatMap((hue) =>
      [700, 800, 900].flatMap((s) => ["bg", "surface", "raised", "slate-50", `${hue}-50`, `${hue}-100`]
        .map((o): [string, string] => [`${hue}-${s}`, o])));
    pairs.push(...["red", "amber", "purple", "blue"].flatMap((hue) =>
      [500, 600].flatMap((s) => ["raised", `${hue}-50`].map((o): [string, string] => [`${hue}-${s}`, o]))));
    expect(failures(pairs, 4.5)).toEqual([]);
  });

  test("solid buttons have readable labels", () => {
    expect(failures([["on-accent", "accent-600"], ["on-accent", "accent-hover"]], 4.5)).toEqual([]);
    for (const hue of ["red", "amber", "purple", "blue"]) expect(contrast("#ffffff", c[`${hue}-fill`])).toBeGreaterThanOrEqual(4.5);
  });
});

test("scheme ids are unique", () => {
  expect(new Set(THEMES.map((t) => t.id)).size).toBe(THEMES.length);
});

test("an unknown or missing choice falls back to the default", () => {
  expect(readThemeChoice(undefined)).toBe(DEFAULT_THEME.id);
  expect(readThemeChoice("</style>")).toBe(DEFAULT_THEME.id);
  expect(readThemeChoice("ocean")).toBe("ocean");
  expect(isThemeChoice(AUTO)).toBe(true);
  expect(themeCss("nonsense")).toBe(themeCss(DEFAULT_THEME.id));
});

test("auto follows the phone's light or dark setting", () => {
  expect(themeCss(AUTO)).toContain("@media (prefers-color-scheme:light)");
  expect(themeBarColour(AUTO)).toHaveLength(2);
  expect(themeBarColour("oche-black")).toBe("#000000");
});
