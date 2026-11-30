import { pickLive } from "@/lib/announcements";

import { getPayloadClient } from "./client";
import { mapAnnouncement } from "./mappers";
import type { LiveAnnouncement } from "./types";

/**
 * The announcement live at `now`, or `null`. The collection is readable
 * only by signed-in users so that upcoming posters stay private; this is
 * the one public door, and it hands out only the live one.
 */
export async function getLiveAnnouncement(now: Date = new Date()): Promise<LiveAnnouncement | null> {
  const payload = await getPayloadClient();
  const at = now.toISOString();
  const { docs } = await payload.find({
    collection: "announcements",
    where: {
      and: [
        { enabled: { not_equals: false } },
        { startsAt: { less_than_equal: at } },
        { endsAt: { greater_than: at } },
      ],
    },
    depth: 1,
    pagination: false,
    overrideAccess: true,
  });

  const live = pickLive(docs, now);
  return live ? mapAnnouncement(live) : null;
}
