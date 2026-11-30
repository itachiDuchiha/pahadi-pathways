/**
 * Remembers, for one day, that a visitor was shown an announcement, so
 * the popup does not return on every visit to the home page. Kept free of
 * browser globals so it can be tested in Node; `AnnouncementPopup` does
 * the reading and writing.
 *
 * The cookie is a functional preference (no identifier, no analytics), so
 * it does not wait for the analytics consent choice.
 */

export const SEEN_COOKIE = "thc-announcement-seen";

/** One day, in seconds. */
export const SEEN_MAX_AGE = 24 * 60 * 60;

type Shown = { id: number; version: string };

/** Names the announcement and its edit, so a new or edited one shows again. */
export function seenValue(announcement: Shown): string {
  return encodeURIComponent(`${announcement.id}.${announcement.version}`);
}

/** The stored value in a `document.cookie` string, or `null`. */
export function readSeen(cookieHeader: string): string | null {
  for (const part of cookieHeader.split(";")) {
    const [name, ...rest] = part.trim().split("=");
    if (name === SEEN_COOKIE) return rest.join("=");
  }

  return null;
}

/** False only when the cookie remembers this very announcement. */
export function shouldShowAnnouncement(cookieHeader: string, announcement: Shown): boolean {
  return readSeen(cookieHeader) !== seenValue(announcement);
}

/** The `document.cookie` string that remembers the announcement for a day. `secure` on https only. */
export function seenCookie(announcement: Shown, secure: boolean): string {
  return `${SEEN_COOKIE}=${seenValue(announcement)}; Max-Age=${SEEN_MAX_AGE}; Path=/; SameSite=Lax${secure ? "; Secure" : ""}`;
}

/** True for a link that leaves the site (an `https://` URL rather than a path). */
export function isExternalLink(link: string): boolean {
  return !link.startsWith("/");
}
