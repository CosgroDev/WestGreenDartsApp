import type { Config } from "tailwindcss";
import { SHADES } from "./src/lib/themes";

/**
 * Colours are CSS variables set by the chosen scheme (src/lib/themes.ts).
 *
 * In every scheme low shades are surfaces and high shades are text, so
 * `bg-slate-50` is a faint panel and `text-slate-700` is body copy whether the
 * scheme is dark or light. Do not put white text on a 400–900 shade: use
 * `bg-accent-600 text-on-accent`, or a `-fill` colour with `text-white`.
 */
const variable = (name: string) => `rgb(var(--c-${name}) / <alpha-value>)`;
const scale = (name: string) => Object.fromEntries(SHADES.map((shade) => [shade, variable(`${name}-${shade}`)]));
const status = (name: string) => ({ ...scale(name), fill: variable(`${name}-fill`) });

const config: Config = {
  // src/lib holds a few class names too (the difficulty chips).
  content: ["./src/**/*.{js,ts,jsx,tsx}"],
  // A tap leaves :hover stuck on until the next tap elsewhere; only apply it where a pointer can hover.
  future: { hoverOnlyWhenSupported: true },
  theme: {
    extend: {
      colors: {
        slate: scale("slate"),
        accent: { ...scale("accent"), hover: variable("accent-hover") },
        "on-accent": variable("on-accent"),
        emerald: scale("emerald"),
        red: status("red"),
        amber: status("amber"),
        purple: status("purple"),
        blue: status("blue"),
        surface: { DEFAULT: variable("surface"), raised: variable("raised"), deep: variable("bg") }
      }
    }
  },
  plugins: []
};

export default config;
