"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { X } from "lucide-react";

import { useConsent } from "@/components/analytics/ConsentProvider";
import { useDialog } from "@/components/ui/useDialog";
import { isExternalLink, seenCookie, shouldShowAnnouncement } from "@/lib/announcement-seen";
import type { LiveAnnouncement } from "@/lib/cms/types";
import { UNKNOWN_CONSENT, shouldShowConsentBanner } from "@/lib/consent";

/** How long after the page is ready the popup asks for the live announcement. */
const DELAY_MS = 2000;

function isLiveAnnouncement(value: unknown): value is LiveAnnouncement {
  if (typeof value !== "object" || value === null) return false;

  const { id, version, image, link } = value as Record<string, unknown>;
  if (typeof id !== "number" || typeof version !== "string") return false;
  if (!(link === null || typeof link === "string")) return false;
  if (typeof image !== "object" || image === null) return false;

  const { url, width, height, alt } = image as Record<string, unknown>;
  return (
    typeof url === "string" &&
    url.startsWith("/") &&
    typeof width === "number" &&
    width > 0 &&
    typeof height === "number" &&
    height > 0 &&
    typeof alt === "string"
  );
}

async function fetchLive(signal: AbortSignal): Promise<LiveAnnouncement | null> {
  const response = await fetch("/api/current-announcement", { signal });
  if (!response.ok) return null;

  const body: unknown = await response.json();
  const announcement =
    typeof body === "object" && body !== null ? (body as Record<string, unknown>).announcement : null;

  return isLiveAnnouncement(announcement) ? announcement : null;
}

function readCookies(): string {
  try {
    return document.cookie;
  } catch {
    return "";
  }
}

function remember(announcement: LiveAnnouncement): void {
  try {
    document.cookie = seenCookie(announcement, window.location.protocol === "https:");
  } catch {
    // Cookies are blocked: the popup simply shows again next visit.
  }
}

type Props = {
  /** Whether analytics is configured, i.e. whether a consent banner may be showing. */
  analyticsEnabled: boolean;
};

/**
 * The announcement poster scheduled in the CMS, shown once a day on the
 * home page. Nothing is rendered on the server: shortly after load it
 * asks the server which announcement is live (the page itself is static
 * and cannot know the time), and appears only once the poster has loaded.
 * It waits for the cookie consent banner to be answered first, so the two
 * never stack.
 */
export default function AnnouncementPopup({ analyticsEnabled }: Props) {
  const { consent } = useConsent();
  const ready = consent !== UNKNOWN_CONSENT && !shouldShowConsentBanner(consent, analyticsEnabled);

  const [announcement, setAnnouncement] = useState<LiveAnnouncement | null>(null);
  const [loaded, setLoaded] = useState(false);
  const asked = useRef(false);
  const dialogRef = useRef<HTMLDivElement>(null);

  const close = useCallback(() => {
    setAnnouncement(null);
    setLoaded(false);
  }, []);

  useEffect(() => {
    if (!ready || asked.current) return;

    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      // Once per page view, even if the consent choice changes later.
      asked.current = true;
      fetchLive(controller.signal)
        .then((live) => {
          if (live && shouldShowAnnouncement(readCookies(), live)) setAnnouncement(live);
        })
        .catch(() => {
          // Offline or aborted: no popup.
        });
    }, DELAY_MS);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [ready]);

  const open = announcement !== null && loaded;
  useDialog(dialogRef, open, close);

  if (!announcement) return null;

  const { image, link } = announcement;
  const poster = (
    <Image
      src={image.url}
      alt={image.alt}
      width={image.width}
      height={image.height}
      sizes="(max-width: 640px) 92vw, 640px"
      // The load is the popup's only trigger, so never leave it to lazy loading.
      loading="eager"
      // Shown, and remembered for a day, only once the poster is ready.
      onLoad={() => {
        setLoaded(true);
        remember(announcement);
      }}
      onError={close}
      className="block h-auto max-h-[85dvh] w-auto max-w-full rounded-2xl object-contain"
    />
  );

  return (
    <div
      className={`fixed inset-0 z-[10000] flex items-center justify-center bg-[#071426]/70 px-4 py-6 backdrop-blur-sm ${
        open ? "" : "invisible"
      }`}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) close();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="Announcement"
        tabIndex={-1}
        className="relative max-w-[min(92vw,640px)] rounded-2xl shadow-[0_25px_80px_rgba(0,0,0,0.45)] outline-none"
      >
        {link ? (
          isExternalLink(link) ? (
            <a href={link} target="_blank" rel="noopener noreferrer" onClick={close} className="block rounded-2xl">
              {poster}
            </a>
          ) : (
            <Link href={link} onClick={close} className="block rounded-2xl">
              {poster}
            </Link>
          )
        ) : (
          poster
        )}

        <button
          type="button"
          onClick={close}
          aria-label="Close announcement"
          className="absolute right-2 top-2 flex h-10 w-10 items-center justify-center rounded-full bg-white/95 text-[#10264A] shadow-md transition hover:bg-white hover:shadow-lg"
        >
          <X size={20} />
        </button>
      </div>
    </div>
  );
}
