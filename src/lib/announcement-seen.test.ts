import { describe, expect, it } from "vitest";

import {
  SEEN_COOKIE,
  SEEN_MAX_AGE,
  isExternalLink,
  readSeen,
  seenCookie,
  seenValue,
  shouldShowAnnouncement,
} from "./announcement-seen";

const a = { id: 7, version: "2026-12-01T10:00:00.000Z" };

describe("seen cookie", () => {
  it("lasts one day, site-wide", () => {
    expect(SEEN_MAX_AGE).toBe(86400);
    expect(seenCookie(a, false)).toBe(`${SEEN_COOKIE}=${seenValue(a)}; Max-Age=86400; Path=/; SameSite=Lax`);
    expect(seenCookie(a, true)).toMatch(/; Secure$/);
  });

  it("stores a value that is safe inside a cookie", () => {
    expect(seenValue(a)).not.toMatch(/[;,\s=]/);
  });

  it("is found among other cookies", () => {
    const header = `thc-consent=accepted; ${SEEN_COOKIE}=${seenValue(a)}; _ga=GA1.1.1`;

    expect(readSeen(header)).toBe(seenValue(a));
    expect(readSeen("thc-consent=accepted")).toBeNull();
    expect(readSeen("")).toBeNull();
    expect(readSeen(`x${SEEN_COOKIE}=1`)).toBeNull();
  });
});

describe("shouldShowAnnouncement", () => {
  it("hides the announcement the cookie remembers", () => {
    expect(shouldShowAnnouncement(`${SEEN_COOKIE}=${seenValue(a)}`, a)).toBe(false);
    expect(shouldShowAnnouncement(`a=b; ${SEEN_COOKIE}=${seenValue(a)}`, a)).toBe(false);
  });

  it("shows a different announcement, or the same one after an edit", () => {
    const header = `${SEEN_COOKIE}=${seenValue(a)}`;

    expect(shouldShowAnnouncement(header, { ...a, id: 8 })).toBe(true);
    expect(shouldShowAnnouncement(header, { ...a, version: "2026-12-02T10:00:00.000Z" })).toBe(true);
  });

  it.each(["", "thc-consent=declined", `${SEEN_COOKIE}=`, `${SEEN_COOKIE}=junk`, `${SEEN_COOKIE}=%E0%A4%A`])(
    "shows when the cookie is absent or junk: %j",
    (header) => {
      expect(shouldShowAnnouncement(header, a)).toBe(true);
    }
  );
});

describe("isExternalLink", () => {
  it("tells site paths from other websites", () => {
    expect(isExternalLink("/careers")).toBe(false);
    expect(isExternalLink("https://example.com/offer")).toBe(true);
  });
});
