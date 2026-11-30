import sharp from "sharp";
import { Forbidden, ValidationError } from "payload";
import { describe, expect, it } from "vitest";

import type { Announcement } from "@/cms/payload-types";

import { withTempPayload } from "../test/withTempPayload";

const temp = withTempPayload();
const context = { skipRevalidate: true };

async function uploadImage(name = "poster.png") {
  const data = await sharp({ create: { width: 800, height: 1000, channels: 3, background: "#336699" } })
    .png()
    .toBuffer();
  return temp.payload.create({
    collection: "media",
    data: { alt: "A poster" },
    file: { data, mimetype: "image/png", name, size: data.length },
    overrideAccess: true,
    context,
  });
}

/** A minimal MP4 that passes type detection (see GalleryItems.test.ts). */
function uploadVideo() {
  const size = 1024;
  const data = Buffer.alloc(size);
  data.writeUInt32BE(24, 0);
  data.write("ftypisom", 4, "latin1");
  data.writeUInt32BE(0x200, 12);
  data.write("isommp41", 16, "latin1");
  data.writeUInt32BE(size - 24, 24);
  data.write("free", 28, "latin1");
  return temp.payload.create({
    collection: "media",
    data: { alt: "A clip" },
    file: { data, mimetype: "video/mp4", name: "clip.mp4", size },
    overrideAccess: true,
    context,
  });
}

type Fields = Partial<Pick<Announcement, "title" | "enabled" | "link" | "startsAt" | "endsAt" | "poster">>;

async function createAnnouncement(fields: Fields = {}) {
  const poster = fields.poster ?? (await uploadImage()).id;
  return temp.payload.create({
    collection: "announcements",
    data: {
      title: "Diwali offer",
      startsAt: "2026-12-01T00:00:00.000Z",
      endsAt: "2026-12-10T00:00:00.000Z",
      ...fields,
      poster,
    },
    overrideAccess: true,
    context,
  });
}

function update(id: number, data: Fields) {
  return temp.payload.update({ collection: "announcements", id, data, overrideAccess: true, context });
}

describe("announcements", () => {
  it("stores a poster with its dates and is enabled by default", async () => {
    const doc = await createAnnouncement();

    expect(doc).toMatchObject({ title: "Diwali offer", enabled: true });
    expect(doc.link ?? null).toBeNull();
  });

  it("requires the end to be after the start", async () => {
    await expect(
      createAnnouncement({ startsAt: "2026-12-10T00:00:00.000Z", endsAt: "2026-12-10T00:00:00.000Z" })
    ).rejects.toThrow(ValidationError);
    await expect(
      createAnnouncement({ startsAt: "2026-12-10T00:00:00.000Z", endsAt: "2026-12-01T00:00:00.000Z" })
    ).rejects.toThrow(ValidationError);
  });

  it("accepts a site path or an https URL as the link, trimmed", async () => {
    const doc = await createAnnouncement({ link: "  /careers  " });
    expect(doc.link).toBe("/careers");

    const external = await update(doc.id, { link: "https://example.com/offer" });
    expect(external.link).toBe("https://example.com/offer");

    const cleared = await update(doc.id, { link: "   " });
    expect(cleared.link ?? null).toBeNull();
  });

  it.each(["javascript:alert(1)", "//evil.example", "http://example.com", "careers"])(
    "rejects the link %s",
    async (link) => {
      await expect(createAnnouncement({ link })).rejects.toThrow(ValidationError);
    }
  );

  it("rejects a video as the poster", async () => {
    const video = await uploadVideo();
    await expect(createAnnouncement({ poster: video.id })).rejects.toThrow(ValidationError);
  });
});

describe("poster in use", () => {
  it("refuses to delete a poster an announcement uses", async () => {
    const poster = await uploadImage();
    await createAnnouncement({ poster: poster.id });

    await expect(
      temp.payload.delete({ collection: "media", id: poster.id, overrideAccess: true, context })
    ).rejects.toThrow('This file is still used by: announcements "Diwali offer"');
  });
});

describe("one live announcement at a time", () => {
  it("refuses dates that overlap another enabled announcement and names it", async () => {
    await createAnnouncement({ title: "Diwali offer" });

    const error: unknown = await createAnnouncement({
      title: "We are hiring",
      startsAt: "2026-12-05T00:00:00.000Z",
      endsAt: "2026-12-20T00:00:00.000Z",
    }).catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ValidationError);
    expect(JSON.stringify((error as ValidationError).data)).toContain(
      'These dates overlap \\"Diwali offer\\". Only one announcement can be live at a time.'
    );
  });

  it("allows an overlapping announcement while it is switched off, not once switched on", async () => {
    await createAnnouncement();
    const second = await createAnnouncement({ title: "We are hiring", enabled: false });

    await expect(update(second.id, { enabled: true })).rejects.toThrow(ValidationError);
  });

  it("refuses moving the dates of an existing announcement onto another", async () => {
    await createAnnouncement();
    const second = await createAnnouncement({
      title: "We are hiring",
      startsAt: "2027-01-01T00:00:00.000Z",
      endsAt: "2027-01-05T00:00:00.000Z",
    });

    await expect(update(second.id, { startsAt: "2026-12-09T00:00:00.000Z" })).rejects.toThrow(ValidationError);
  });

  it("allows one to start exactly when another ends", async () => {
    await createAnnouncement();
    const next = await createAnnouncement({
      title: "We are hiring",
      startsAt: "2026-12-10T00:00:00.000Z",
      endsAt: "2026-12-20T00:00:00.000Z",
    });

    expect(next.title).toBe("We are hiring");
  });

  it("does not clash with itself when edited", async () => {
    const doc = await createAnnouncement();
    const edited = await update(doc.id, { title: "Diwali offer (extended)", endsAt: "2026-12-12T00:00:00.000Z" });

    expect(edited.title).toBe("Diwali offer (extended)");
  });
});

describe("announcement access", () => {
  it("is not readable by the public, so upcoming posters stay private", async () => {
    await createAnnouncement();

    await expect(temp.payload.find({ collection: "announcements", overrideAccess: false })).rejects.toThrow(
      Forbidden
    );
  });

  it("lets an editor create and read announcements", async () => {
    const editor = await temp.payload.create({
      collection: "users",
      data: { email: "editor@example.test", password: "a-long-test-password", role: "editor" },
      overrideAccess: true,
      context: { ...context, internal: true },
    });
    const poster = await uploadImage();
    const user = { ...editor, collection: "users" as const };

    const doc = await temp.payload.create({
      collection: "announcements",
      data: {
        title: "Monsoon offer",
        poster: poster.id,
        startsAt: "2026-07-01T00:00:00.000Z",
        endsAt: "2026-07-31T00:00:00.000Z",
      },
      user,
      overrideAccess: false,
      context,
    });
    const found = await temp.payload.find({ collection: "announcements", user, overrideAccess: false });

    expect(found.docs.map((item) => item.id)).toEqual([doc.id]);
  });
});
