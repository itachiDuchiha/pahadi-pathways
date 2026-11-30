import { describe, expect, it } from "vitest";

import { isAnnouncementLink, pickLive, rangesOverlap } from "./announcements";

const d = (iso: string) => new Date(iso);

describe("isAnnouncementLink", () => {
  it.each(["/careers", "/packages/spiti?x=1", "https://example.com/a"])("accepts %s", (link) => {
    expect(isAnnouncementLink(link)).toBe(true);
  });

  it.each([
    "",
    "//evil.example",
    "/\\evil.example",
    "http://example.com",
    "javascript:alert(1)",
    "careers",
    "mailto:a@b.c",
    "https://",
    "/has space",
  ])("rejects %j", (link) => {
    expect(isAnnouncementLink(link)).toBe(false);
  });
});

describe("rangesOverlap", () => {
  it("is true for ranges that share time", () => {
    expect(
      rangesOverlap(d("2026-12-01T00:00Z"), d("2026-12-10T00:00Z"), d("2026-12-05T00:00Z"), d("2026-12-15T00:00Z"))
    ).toBe(true);
  });

  it("is true when one range contains the other", () => {
    expect(
      rangesOverlap(d("2026-12-01T00:00Z"), d("2026-12-31T00:00Z"), d("2026-12-05T00:00Z"), d("2026-12-06T00:00Z"))
    ).toBe(true);
  });

  it("is false when one ends exactly as the other starts", () => {
    expect(
      rangesOverlap(d("2026-12-01T00:00Z"), d("2026-12-05T10:00Z"), d("2026-12-05T10:00Z"), d("2026-12-09T00:00Z"))
    ).toBe(false);
  });
});

describe("pickLive", () => {
  const a = { id: 1, enabled: true, startsAt: "2026-12-01T00:00:00.000Z", endsAt: "2026-12-05T10:00:00.000Z" };
  const b = { id: 2, enabled: true, startsAt: "2026-12-05T10:00:00.000Z", endsAt: "2026-12-09T00:00:00.000Z" };

  it("returns null when nothing is live", () => {
    expect(pickLive([a, b], d("2026-11-30T00:00Z"))).toBeNull();
    expect(pickLive([], d("2026-12-02T00:00Z"))).toBeNull();
  });

  it("returns the item whose range contains now", () => {
    expect(pickLive([a, b], d("2026-12-02T00:00Z"))).toBe(a);
  });

  it("ignores a disabled item", () => {
    expect(pickLive([{ ...a, enabled: false }], d("2026-12-02T00:00Z"))).toBeNull();
  });

  it("hands over at the shared boundary: the ending one is over, the starting one is live", () => {
    expect(pickLive([a, b], d("2026-12-05T10:00:00.000Z"))).toBe(b);
    expect(pickLive([a], d("2026-12-05T10:00:00.000Z"))).toBeNull();
  });

  it("prefers the latest start when stored data overlaps", () => {
    const late = { ...a, id: 3, startsAt: "2026-12-02T00:00:00.000Z" };
    expect(pickLive([a, late], d("2026-12-03T00:00Z"))).toBe(late);
  });
});
