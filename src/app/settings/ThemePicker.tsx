"use client";

import { useState, useTransition } from "react";
import { AUTO, DEFAULT_THEME, LIGHT_THEME, THEMES, THEME_STYLE_ID, themeCss, type Theme } from "@/lib/themes";
import { setThemeAction } from "./actions";

const show = (choice: string) => {
  const style = document.getElementById(THEME_STYLE_ID);
  if (style) style.textContent = themeCss(choice);
};

/** A miniature scoreboard in the scheme's own colours. */
function Swatch({ theme }: { theme: Theme }) {
  return (
    <span className="flex h-full flex-1 flex-col justify-between p-2" style={{ background: theme.bg }}>
      <span className="flex gap-1.5">
        <span
          className="flex-1 rounded-md py-1 text-center text-base font-extrabold leading-none"
          style={{ background: theme.accent.scale[0], color: theme.accent.scale[7], boxShadow: `inset 0 0 0 1px ${theme.accent.scale[3]}` }}
        >
          121
        </span>
        <span
          className="flex-1 rounded-md py-1 text-center text-base font-extrabold leading-none"
          style={{ background: theme.raised, color: theme.slate[8] }}
        >
          40
        </span>
      </span>
      <span className="flex items-center gap-1.5">
        <span className="h-2.5 flex-1 rounded-full" style={{ background: theme.accent.scale[6] }} />
        <span className="h-2.5 w-2.5 rounded-full" style={{ background: theme.trim }} />
      </span>
    </span>
  );
}

export function ThemePicker({ initial }: { initial: string }) {
  const [saved, setSaved] = useState(initial);
  const [selected, setSelected] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const choose = (choice: string) => {
    if (choice === selected || pending) return;
    setError(null);
    setSelected(choice);
    show(choice);
    startTransition(async () => {
      let message: string | null = null;
      try {
        const result = await setThemeAction(choice);
        if (!result.ok) message = result.message;
      } catch {
        message = "Could not save the colour scheme. Check your connection and try again.";
      }
      if (message) {
        setSelected(saved);
        show(saved);
        setError(message);
      } else {
        setSaved(choice);
      }
    });
  };

  const options = [
    ...THEMES.map((theme) => ({ id: theme.id, name: theme.name, blurb: theme.blurb, swatches: [theme] })),
    { id: AUTO, name: "Auto", blurb: `${LIGHT_THEME.name} or ${DEFAULT_THEME.name}, following your phone`, swatches: [LIGHT_THEME, DEFAULT_THEME] }
  ];

  return (
    <div>
      <div role="radiogroup" aria-label="Colour scheme" className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {options.map((option) => (
          <label key={option.id} className="cursor-pointer">
            <input
              type="radio"
              name="theme"
              value={option.id}
              checked={selected === option.id}
              onChange={() => choose(option.id)}
              className="peer sr-only"
            />
            <span className="flex h-full flex-col overflow-hidden rounded-xl border-2 border-slate-200 bg-slate-50 transition peer-checked:border-accent-700 peer-focus-visible:ring-2 peer-focus-visible:ring-accent-700 active:scale-[0.98]">
              <span className="flex h-20 border-b border-slate-200" aria-hidden="true">
                {option.swatches.map((theme) => <Swatch key={theme.id} theme={theme} />)}
              </span>
              <span className="block px-3 py-2">
                <span className="flex items-center justify-between gap-2 text-sm font-semibold text-slate-900">
                  {option.name}
                  {selected === option.id && <span className="text-accent-700" aria-hidden="true">✓</span>}
                </span>
                <span className="mt-0.5 block text-xs text-slate-600">{option.blurb}</span>
              </span>
            </span>
          </label>
        ))}
      </div>
      {error && <p role="alert" className="mt-3 text-sm font-semibold text-red-700">{error}</p>}
    </div>
  );
}
