"use client";

import { useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";

type Tab = { id: string; label: string; content: ReactNode };

/**
 * Page tabs. The open tab is kept in the address (`?tab=`), so Back and Reload
 * return to it. A tab's content mounts when it is first opened and then stays.
 */
export function Tabs({ label, tabs }: { label: string; tabs: Tab[] }) {
  const requested = useSearchParams().get("tab");
  const first = tabs.find((tab) => tab.id === requested)?.id ?? tabs[0].id;
  const [open, setOpen] = useState(first);
  const [visited, setVisited] = useState<string[]>([first]);
  const buttons = useRef<Record<string, HTMLButtonElement | null>>({});

  const select = (id: string) => {
    setOpen(id);
    setVisited((ids) => (ids.includes(id) ? ids : [...ids, id]));
    const url = new URL(window.location.href);
    if (id === tabs[0].id) url.searchParams.delete("tab");
    else url.searchParams.set("tab", id);
    window.history.replaceState(null, "", url);
  };

  const onKeyDown = (event: KeyboardEvent) => {
    const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    const index = tabs.findIndex((tab) => tab.id === open);
    const next = tabs[(index + step + tabs.length) % tabs.length].id;
    select(next);
    buttons.current[next]?.focus();
  };

  return (
    <>
      <div role="tablist" aria-label={label} className="tab-bar" onKeyDown={onKeyDown}>
        {tabs.map((tab) => (
          <button
            key={tab.id}
            ref={(element) => { buttons.current[tab.id] = element; }}
            type="button"
            role="tab"
            id={`tab-${tab.id}`}
            aria-controls={`panel-${tab.id}`}
            aria-selected={open === tab.id}
            tabIndex={open === tab.id ? 0 : -1}
            className="tab"
            onClick={() => select(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </div>
      {tabs.map((tab) => (
        <div
          key={tab.id}
          role="tabpanel"
          id={`panel-${tab.id}`}
          aria-labelledby={`tab-${tab.id}`}
          hidden={open !== tab.id}
          className={open === tab.id ? "flex flex-col gap-4" : "hidden"}
        >
          {visited.includes(tab.id) && tab.content}
        </div>
      ))}
    </>
  );
}
