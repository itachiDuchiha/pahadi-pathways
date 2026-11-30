/**
 * Scheduling rules for home page announcements, kept free of Payload and
 * browser imports so the collection, the reader and the tests share them.
 */

/** A site path such as `/careers`, or a full `https://` URL. */
export function isAnnouncementLink(value: string): boolean {
  if (!value || /\s/.test(value)) return false;

  // `//host` and `/\host` leave the site, so they are not site paths.
  if (value.startsWith("/")) return !/^\/[/\\]/.test(value);

  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.hostname.length > 0;
  } catch {
    return false;
  }
}

/** Ranges are half-open, `[start, end)`: one may end as the next starts. */
export function rangesOverlap(aStart: Date, aEnd: Date, bStart: Date, bEnd: Date): boolean {
  return aStart < bEnd && bStart < aEnd;
}

export type Scheduled = { enabled?: boolean | null; startsAt: string; endsAt: string };

/**
 * The enabled item live at `now`. Saving refuses overlaps, so there is at
 * most one; if stored data ever overlaps, the latest start wins.
 */
export function pickLive<T extends Scheduled>(items: readonly T[], now: Date): T | null {
  const time = now.getTime();
  let live: T | null = null;

  for (const item of items) {
    if (item.enabled === false) continue;

    const start = Date.parse(item.startsAt);
    const end = Date.parse(item.endsAt);
    if (!(start <= time && time < end)) continue;

    if (!live || start > Date.parse(live.startsAt)) live = item;
  }

  return live;
}
