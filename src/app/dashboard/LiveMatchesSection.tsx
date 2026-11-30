import { getLiveMatches } from "@/data/liveMatches";
import { LiveMatches } from "./LiveMatches";

/** Server-renders the live scoreboard so it is on screen at first paint; the client keeps it current. */
export async function LiveMatchesSection() {
  try {
    return <LiveMatches initial={await getLiveMatches()} />;
  } catch (error) {
    // The rest of the dashboard still renders; the scoreboard keeps polling and appears once the read succeeds.
    console.error("Live matches failed", error);
    return <LiveMatches initial={{ version: "", matches: [] }} />;
  }
}
