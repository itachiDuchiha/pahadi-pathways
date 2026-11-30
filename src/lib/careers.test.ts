import { describe, expect, it } from "vitest";

import { applyMailto, applyWhatsApp, indiaDay, isJobOpen, toParagraphs } from "./careers";

describe("indiaDay", () => {
  it("reads the date in India time", () => {
    expect(indiaDay(new Date("2026-12-01T19:00:00Z"))).toBe("2026-12-02");
    expect(indiaDay(new Date("2026-12-01T18:29:59Z"))).toBe("2026-12-01");
  });
});

describe("isJobOpen", () => {
  const now = new Date("2026-12-10T08:00:00Z");

  it("is open with no closing date", () => {
    expect(isJobOpen({ open: true }, now)).toBe(true);
    expect(isJobOpen({ open: true, closesOn: null }, now)).toBe(true);
  });

  it("stays open through its closing day in India and closes the day after", () => {
    // Picked as 10 December by an editor in India (stored as an instant).
    const closesOn = "2026-12-09T18:30:00.000Z";

    expect(isJobOpen({ open: true, closesOn }, new Date("2026-12-10T18:29:00Z"))).toBe(true);
    expect(isJobOpen({ open: true, closesOn }, new Date("2026-12-10T18:30:00Z"))).toBe(false);
  });

  it("is closed when switched off", () => {
    expect(isJobOpen({ open: false }, now)).toBe(false);
  });

  it("treats an unreadable closing date as none", () => {
    expect(isJobOpen({ open: true, closesOn: "not a date" }, now)).toBe(true);
  });
});

describe("toParagraphs", () => {
  it("splits on blank lines and drops empty paragraphs", () => {
    expect(toParagraphs("a\n\n\n b \n\n")).toEqual(["a", "b"]);
    expect(toParagraphs("one\r\n\r\ntwo\nstill two")).toEqual(["one", "two\nstill two"]);
    expect(toParagraphs("   ")).toEqual([]);
  });
});

describe("apply links", () => {
  it("opens an email with the job title as the subject", () => {
    expect(applyMailto("hello@example.com", "Guide & Driver")).toBe(
      "mailto:hello@example.com?subject=Application%3A%20Guide%20%26%20Driver"
    );
  });

  it("opens a WhatsApp chat that names the job", () => {
    expect(applyWhatsApp("917559697919", "Guide & Driver")).toBe(
      `https://wa.me/917559697919?text=${encodeURIComponent(
        "Hello, I would like to apply for the Guide & Driver opening."
      )}`
    );
  });
});
