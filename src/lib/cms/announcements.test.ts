import { rm } from "node:fs/promises";
import path from "node:path";

import sharp from "sharp";
import { describe, expect, it, vi } from "vitest";

import { withTempPayload } from "@/cms/test/withTempPayload";

const temp = withTempPayload();

// The read layer resolves its client lazily, so it can use the temp instance.
vi.mock("./client", () => ({ getPayloadClient: async () => temp.payload }));

const { getLiveAnnouncement } = await import("./announcements");
const { resetMissingMediaWarnings } = await import("./mappers");

const context = { skipRevalidate: true };
const NOW = new Date("2026-12-05T12:00:00.000Z");

async function uploadImage(name: string) {
  const data = await sharp({ create: { width: 800, height: 1000, channels: 3, background: "#336699" } })
    .png()
    .toBuffer();
  return temp.payload.create({
    collection: "media",
    data: { alt: "Flat 20% off on Spiti trips" },
    file: { data, mimetype: "image/png", name, size: data.length },
    overrideAccess: true,
    context,
  });
}

type Options = { title?: string; enabled?: boolean; link?: string; startsAt: string; endsAt: string };

async function announce(options: Options) {
  const poster = await uploadImage(`${options.title ?? "poster"}.png`);
  const doc = await temp.payload.create({
    collection: "announcements",
    data: { title: "Offer", ...options, poster: poster.id },
    overrideAccess: true,
    context,
  });
  return { doc, poster };
}

describe("getLiveAnnouncement", () => {
  it("returns null when there are no announcements", async () => {
    expect(await getLiveAnnouncement(NOW)).toBeNull();
  });

  it("returns the live announcement with only what the popup needs", async () => {
    const { doc } = await announce({
      title: "live",
      link: "/packages",
      startsAt: "2026-12-01T00:00:00.000Z",
      endsAt: "2026-12-10T00:00:00.000Z",
    });

    const live = await getLiveAnnouncement(NOW);

    expect(live).toEqual({
      id: doc.id,
      version: doc.updatedAt,
      link: "/packages",
      image: {
        url: expect.stringMatching(/^\/api\/media\/file\/live.*\.webp$/),
        width: 800,
        height: 1000,
        alt: "Flat 20% off on Spiti trips",
      },
    });
  });

  it("gives a null link when none is set and a new version after an edit", async () => {
    const { doc } = await announce({ startsAt: "2026-12-01T00:00:00.000Z", endsAt: "2026-12-10T00:00:00.000Z" });
    const before = await getLiveAnnouncement(NOW);
    expect(before?.link).toBeNull();

    await new Promise((resolve) => setTimeout(resolve, 5));
    await temp.payload.update({
      collection: "announcements",
      id: doc.id,
      data: { title: "Offer, edited" },
      overrideAccess: true,
      context,
    });

    expect((await getLiveAnnouncement(NOW))?.version).not.toBe(before?.version);
  });

  it("ignores upcoming, ended and switched-off announcements", async () => {
    await announce({ title: "upcoming", startsAt: "2026-12-06T00:00:00.000Z", endsAt: "2026-12-10T00:00:00.000Z" });
    await announce({ title: "ended", startsAt: "2026-11-01T00:00:00.000Z", endsAt: "2026-12-05T12:00:00.000Z" });
    await announce({
      title: "off",
      enabled: false,
      startsAt: "2026-12-01T00:00:00.000Z",
      endsAt: "2026-12-10T00:00:00.000Z",
    });

    expect(await getLiveAnnouncement(NOW)).toBeNull();
  });

  it("returns null, not a broken poster, when the image file is missing", async () => {
    const { poster } = await announce({ startsAt: "2026-12-01T00:00:00.000Z", endsAt: "2026-12-10T00:00:00.000Z" });
    await rm(path.join(temp.dir, "media", String(poster.filename)));
    resetMissingMediaWarnings();
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    expect(await getLiveAnnouncement(NOW)).toBeNull();
    expect(warn).toHaveBeenCalledOnce();
    warn.mockRestore();
  });
});
