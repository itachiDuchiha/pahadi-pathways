import { closingDay, isJobOpen, toParagraphs } from "@/lib/careers";

import { getPayloadClient } from "./client";
import { PUBLIC_READ } from "./query";
import type { JobOpening } from "./types";

/** Jobs open at `now`, newest first. */
export async function getOpenJobs(now: Date = new Date()): Promise<JobOpening[]> {
  const payload = await getPayloadClient();
  const { docs } = await payload.find({
    collection: "job-openings",
    ...PUBLIC_READ,
    depth: 0,
    where: { open: { not_equals: false } },
    sort: ["-createdAt", "-id"],
  });

  return docs
    .filter((doc) => isJobOpen(doc, now))
    .map((doc) => ({
      id: doc.id,
      title: doc.title,
      location: doc.location,
      type: doc.type,
      paragraphs: toParagraphs(doc.description),
      closesOn: closingDay(doc.closesOn),
    }));
}
