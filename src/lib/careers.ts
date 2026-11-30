/**
 * Rules for the careers page, kept free of Payload and browser imports.
 * Applicants send their CV by email or WhatsApp; the site stores nothing
 * about them.
 */

const INDIA_DAY = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Kolkata",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** The date in India, as `YYYY-MM-DD`. */
export function indiaDay(at: Date): string {
  return INDIA_DAY.format(at);
}

/** The India day a stored date falls on, or `null` when it is empty or unreadable. */
export function closingDay(closesOn: string | null | undefined): string | null {
  if (!closesOn) return null;

  const date = new Date(closesOn);
  return Number.isNaN(date.getTime()) ? null : indiaDay(date);
}

/** Open while switched on and, if a closing date is set, through that day in India. */
export function isJobOpen(job: { open?: boolean | null; closesOn?: string | null }, now: Date): boolean {
  if (job.open === false) return false;

  const closes = closingDay(job.closesOn);
  return closes === null || closes >= indiaDay(now);
}

/** Text with blank lines between paragraphs, as trimmed non-empty paragraphs. */
export function toParagraphs(text: string): string[] {
  return text
    .split(/\r?\n\s*\r?\n/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);
}

export function applyMailto(email: string, jobTitle: string): string {
  return `mailto:${email}?subject=${encodeURIComponent(`Application: ${jobTitle}`)}`;
}

/** `number` is digits only with the country code, as stored in site settings. */
export function applyWhatsApp(number: string, jobTitle: string): string {
  return `https://wa.me/${number}?text=${encodeURIComponent(
    `Hello, I would like to apply for the ${jobTitle} opening.`
  )}`;
}
