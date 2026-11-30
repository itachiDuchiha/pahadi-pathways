import { describe, expect, it, vi } from "vitest";

import { withTempPayload } from "@/cms/test/withTempPayload";

const temp = withTempPayload();

// The read layer resolves its client lazily, so it can use the temp instance.
vi.mock("./client", () => ({ getPayloadClient: async () => temp.payload }));

const { getOpenJobs } = await import("./jobs");

const context = { skipRevalidate: true };
const NOW = new Date("2026-12-10T08:00:00.000Z");

function addJob(title: string, extra: { open?: boolean; closesOn?: string } = {}) {
  return temp.payload.create({
    collection: "job-openings",
    data: {
      title,
      location: "Manali",
      type: "Full-time",
      description: "Plan trips.\n\nTalk to travellers.",
      ...extra,
    },
    overrideAccess: true,
    context,
  });
}

describe("getOpenJobs", () => {
  it("returns nothing when there are no jobs", async () => {
    expect(await getOpenJobs(NOW)).toEqual([]);
  });

  it("returns open jobs newest first, with paragraphs and the closing day", async () => {
    const first = await addJob("Tour coordinator");
    const second = await addJob("Driver", { closesOn: "2026-12-19T18:30:00.000Z" });

    expect(await getOpenJobs(NOW)).toEqual([
      {
        id: second.id,
        title: "Driver",
        location: "Manali",
        type: "Full-time",
        paragraphs: ["Plan trips.", "Talk to travellers."],
        closesOn: "2026-12-20",
      },
      expect.objectContaining({ id: first.id, title: "Tour coordinator", closesOn: null }),
    ]);
  });

  it("leaves out jobs that are switched off or past their last day", async () => {
    await addJob("Switched off", { open: false });
    await addJob("Closed yesterday", { closesOn: "2026-12-08T18:30:00.000Z" });
    await addJob("Closes today", { closesOn: "2026-12-09T18:30:00.000Z" });

    expect((await getOpenJobs(NOW)).map((job) => job.title)).toEqual(["Closes today"]);
  });

  it("is open by default", async () => {
    expect((await addJob("Guide")).open).toBe(true);
  });
});
