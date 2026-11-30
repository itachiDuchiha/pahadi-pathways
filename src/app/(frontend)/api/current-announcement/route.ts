import { getLiveAnnouncement } from "@/lib/cms/announcements";

export const runtime = "nodejs";
// Which announcement is live depends on the time of the request.
export const dynamic = "force-dynamic";

/**
 * The announcement the home page popup should show right now, if any.
 * A failure answers "none": a missing popup must never break the page.
 */
export async function GET(): Promise<Response> {
  let announcement = null;

  try {
    announcement = await getLiveAnnouncement();
  } catch (error) {
    console.error("Could not read the live announcement:", error);
  }

  return Response.json(
    { announcement },
    // Browsers always ask again; a proxy may reuse the answer for a minute.
    { headers: { "Cache-Control": "public, max-age=0, s-maxage=60" } }
  );
}
