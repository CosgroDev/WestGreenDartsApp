// Colour schemes. Every colour in the app is a CSS variable holding an
// "R G B" triple, named after a Tailwind shade (see tailwind.config.ts), and
// this file is the only place their values are set.
//
// Shades run from 50 (faint surface tint) to 900 (strongest text) in every
// scheme, dark or light. `accent` is the scheme's own colour. The status
// colours (emerald, red, amber, purple, blue) keep their meaning everywhere:
// a win is green and a loss is red whatever the accent.

export const THEME_COOKIE = "wgd_theme";
export const THEME_STYLE_ID = "wgd-theme";

export const SHADES = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900] as const;

/** Ten hex colours, one per entry of SHADES. */
type Scale = readonly string[];

type Accent = {
  /** 50–900. Shade 600 is the fill of solid buttons, so `onFill` must be readable on it. */
  scale: Scale;
  onFill: string;
  fillHover: string;
};

export type Theme = {
  id: string;
  name: string;
  blurb: string;
  mode: "dark" | "light";
  /** Page background, also used for the phone's status bar. */
  bg: string;
  surface: string;
  raised: string;
  slate: Scale;
  accent: Accent;
  /** Second colour: the logo ring and the lower page glow. */
  trim: string;
};

const scale = (value: string): Scale => value.trim().split(/\s+/);

const DARK_STATUS: Record<string, Scale> = {
  emerald: scale("#0b2e22 #0e3d2c #175c42 #1e7a57 #27a173 #2fc08a #0ca678 #20c997 #63e6be #96f2d7"),
  red: scale("#381622 #471a2b #67263c #933349 #e0566d #f47d8f #ff7b7b #ff8787 #ffa8a8 #ffc9c9"),
  amber: scale("#3a2a0c #4a350f #6b4d14 #94691a #d9a52b #f59e0b #f0a020 #ffd43b #ffe066 #fff3bf"),
  purple: scale("#2c1e44 #382557 #4f3573 #6a4a99 #8a63d2 #ab8ffb #b197fc #bda6fd #cdb8ff #e5dbff"),
  blue: scale("#142a4d #173361 #1f4587 #2a5cb8 #5c93f7 #82aefb #86b0fa #9bc0ff #bcd5ff #d9e7ff")
};

const LIGHT_STATUS: Record<string, Scale> = {
  emerald: scale("#ecfdf5 #d1fae5 #a7f3d0 #6ee7b7 #10b981 #047857 #047857 #04694c #065f46 #064e3b"),
  red: scale("#fef2f2 #fee2e2 #fecaca #fca5a5 #ef4444 #c81e1e #b91c1c #b01818 #991b1b #7f1d1d"),
  amber: scale("#fffbeb #fef3c7 #fde68a #f2c14e #d97706 #9a4a06 #9a4a06 #8a3f0c #78350f #5f2a0b"),
  purple: scale("#faf5ff #f3e8ff #e9d5ff #d8b4fe #a855f7 #8427d6 #7e22ce #6b21a8 #5b1a90 #4a1477"),
  blue: scale("#eff6ff #dbeafe #bfdbfe #93c5fd #3b82f6 #1d4ed8 #1d4ed8 #1e40af #1e3a8a #172c66")
};

/** Solid fills that carry white text. The same in every scheme. */
const STATUS_FILL: Record<string, string> = { red: "#c92a2a", amber: "#a85400", purple: "#6a4a99", blue: "#2a5cb8" };

export const THEMES: readonly Theme[] = [
  {
    id: "match-night", name: "Match Night", blurb: "Navy and green, the club original", mode: "dark",
    bg: "#070d18", surface: "#0e1a2e", raised: "#13223b", trim: "#fab005",
    slate: scale("#131f33 #1a2a44 #243756 #33476b #8a9bbb #93a5c4 #a9bad6 #c6d3e8 #e2eaf6 #f4f7fc"),
    accent: { scale: scale("#0b2e22 #0e3d2c #175c42 #1e7a57 #27a173 #2fc08a #087f5b #20c997 #63e6be #96f2d7"), onFill: "#ffffff", fillHover: "#09865f" }
  },
  {
    id: "oche-black", name: "Oche Black", blurb: "True black and bright green, easy on OLED batteries", mode: "dark",
    bg: "#000000", surface: "#0b0b0b", raised: "#161616", trim: "#2fe485",
    slate: scale("#121212 #1d1d1d #2c2c2c #444444 #979797 #a3a3a3 #b8b8b8 #d0d0d0 #e8e8e8 #fafafa"),
    accent: { scale: scale("#062414 #0a3520 #0f5231 #167546 #1da863 #20c471 #1fd574 #2fe485 #7df2b3 #b4f8d3"), onFill: "#00210f", fillHover: "#45e58f" }
  },
  {
    id: "classic-board", name: "Classic Board", blurb: "Charcoal and cream with dartboard red and green", mode: "dark",
    bg: "#14110e", surface: "#1c1814", raised: "#28231d", trim: "#e0453a",
    slate: scale("#211d18 #2e2922 #403a30 #5a5346 #a89e8b #b3a995 #c5bca8 #dad2be #efe8d6 #fbf6e8"),
    accent: { scale: scale("#12291a #193a24 #235535 #2f7247 #3f9a60 #55b878 #23743f #62c987 #97dfb0 #c5f0d2"), onFill: "#ffffff", fillHover: "#267c44" }
  },
  {
    id: "royal-gold", name: "Royal Gold", blurb: "Deep purple with trophy gold", mode: "dark",
    bg: "#120a1f", surface: "#1a1029", raised: "#26193c", trim: "#a06bff",
    slate: scale("#1f1431 #2b1d44 #3e2c5e #57437d #a696c3 #b3a4cf #c4b8db #d9d0ea #ece6f6 #f9f6fd"),
    accent: { scale: scale("#30240a #43320e #644b14 #8a691d #c79a2c #dcae38 #e5b93f #f0c74f #f7dc8a #fcefc4"), onFill: "#231600", fillHover: "#f0c955" }
  },
  {
    id: "ocean", name: "Ocean", blurb: "Dark teal and cyan", mode: "dark",
    bg: "#03141a", surface: "#061d25", raised: "#0c2b36", trim: "#2f7dff",
    slate: scale("#08222b #0d2f3b #164454 #235d70 #84a9b5 #94b7c2 #abc8d1 #c5dbe2 #e0eef2 #f3fafc"),
    accent: { scale: scale("#06303a #09414e #0f5f72 #157d95 #1ea5c2 #27bad9 #22b8d8 #3bcbe8 #8be4f5 #bff0fa"), onFill: "#00212a", fillHover: "#45cbe6" }
  },
  {
    id: "daylight", name: "Daylight", blurb: "Light background for bright rooms", mode: "light",
    bg: "#e9eef4", surface: "#ffffff", raised: "#ffffff", trim: "#d97706",
    slate: scale("#f4f7fa #e8edf3 #d3dbe5 #aebbcb #566579 #526176 #435167 #334155 #1e293b #0f172a"),
    accent: { scale: scale("#ecfdf5 #d1fae5 #a7f3d0 #6ee7b7 #10b981 #047857 #047857 #04694c #065f46 #064e3b"), onFill: "#ffffff", fillHover: "#04694c" }
  }
];

export const DEFAULT_THEME = THEMES[0];
export const LIGHT_THEME = THEMES[THEMES.length - 1];

/** Follow the phone: Daylight when it is in light mode, Match Night when dark. */
export const AUTO = "auto";

export const isThemeChoice = (value: unknown): value is string =>
  value === AUTO || THEMES.some((theme) => theme.id === value);

/** The stored choice, or the default when nothing valid is stored. */
export const readThemeChoice = (value: string | undefined): string =>
  isThemeChoice(value) ? value : DEFAULT_THEME.id;

const triple = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return `${n >> 16} ${(n >> 8) & 255} ${n & 255}`;
};

/** Variable name (without the leading `--c-`) to hex colour. */
export function themeColours(theme: Theme): Record<string, string> {
  const colours: Record<string, string> = {
    bg: theme.bg, surface: theme.surface, raised: theme.raised, trim: theme.trim,
    "on-accent": theme.accent.onFill, "accent-hover": theme.accent.fillHover
  };
  const scales = { slate: theme.slate, accent: theme.accent.scale, ...(theme.mode === "light" ? LIGHT_STATUS : DARK_STATUS) };
  for (const [name, values] of Object.entries(scales)) {
    SHADES.forEach((shade, i) => { colours[`${name}-${shade}`] = values[i]; });
  }
  for (const [name, value] of Object.entries(STATUS_FILL)) colours[`${name}-fill`] = value;
  return colours;
}

function rootRule(theme: Theme): string {
  const variables = Object.entries(themeColours(theme)).map(([name, hex]) => `--c-${name}:${triple(hex)}`);
  // Shadows that ground a card on a dark page look like dirt on a light one.
  variables.push(`--shadow:${theme.mode === "light" ? "0.1" : "0.35"}`, `color-scheme:${theme.mode}`);
  return `:root{${variables.join(";")}}`;
}

/** The stylesheet for a choice. Only the chosen scheme is sent to the phone. */
export function themeCss(choice: string): string {
  if (choice === AUTO) return `${rootRule(DEFAULT_THEME)}@media (prefers-color-scheme:light){${rootRule(LIGHT_THEME)}}`;
  return rootRule(THEMES.find((theme) => theme.id === choice) ?? DEFAULT_THEME);
}

/** Values for the `theme-color` meta tag, which colours the phone's status bar. */
export function themeBarColour(choice: string): string | { media: string; color: string }[] {
  if (choice === AUTO) {
    return [
      { media: "(prefers-color-scheme: light)", color: LIGHT_THEME.bg },
      { media: "(prefers-color-scheme: dark)", color: DEFAULT_THEME.bg }
    ];
  }
  return (THEMES.find((theme) => theme.id === choice) ?? DEFAULT_THEME).bg;
}
