import { requireSession } from "@/lib/auth";
import { getLiveMatches } from "@/data/liveMatches";

export const dynamic = "force-dynamic";

const headers = { "Cache-Control": "private, no-store" };

/** Polled by the dashboard's live scoreboard. `?v=` is the version the caller already shows. */
export async function GET(request: Request) {
  await requireSession();
  const known = new URL(request.url).searchParams.get("v");
  try {
    return Response.json(await getLiveMatches(known ?? undefined), { headers });
  } catch (error) {
    console.error("Live matches failed", error);
    return Response.json({ error: "Live scores are temporarily unavailable" }, { status: 502, headers });
  }
}
