import { ValidationError, type CollectionBeforeValidateHook, type CollectionConfig, type FieldHook } from "payload";

import { isAnnouncementLink } from "@/lib/announcements";

import { isEditorOrAdmin } from "../access";
import { imageField } from "../fields/image";

/** Trimmed, with an empty link stored as no link. */
const trimLink: FieldHook = ({ value }) => (typeof value === "string" ? value.trim() || null : value);

function validateLink(value: unknown): true | string {
  if (value == null || value === "") return true;

  return typeof value === "string" && isAnnouncementLink(value)
    ? true
    : "Enter a page on this site starting with / (for example /careers) or a full https:// address.";
}

function validateEnd(value: unknown, { siblingData }: { siblingData: unknown }): true | string {
  const start: unknown = typeof siblingData === "object" && siblingData !== null ? Reflect.get(siblingData, "startsAt") : null;
  const startTime = toTime(start);
  const endTime = toTime(value);

  if (endTime === null) return "Choose when the announcement stops showing.";

  return startTime === null || endTime > startTime ? true : "The end must be after the start.";
}

function toTime(value: unknown): number | null {
  if (!(typeof value === "string" || value instanceof Date)) return null;

  const time = new Date(value).getTime();
  return Number.isNaN(time) ? null : time;
}

/**
 * Only one announcement can be live at a time: refuses an enabled
 * announcement whose dates overlap another enabled one. Ranges are
 * half-open, so one may start at the moment another ends.
 */
export const refuseOverlap: CollectionBeforeValidateHook = async ({ data, originalDoc, req }) => {
  const merged: Record<string, unknown> = { ...originalDoc, ...data };
  const start = toTime(merged.startsAt);
  const end = toTime(merged.endsAt);

  // Missing or reversed dates are reported by the field validators.
  if (merged.enabled === false || start === null || end === null || end <= start) return data;

  const id: unknown = originalDoc?.id;
  const { docs } = await req.payload.find({
    collection: "announcements",
    where: {
      and: [
        { enabled: { not_equals: false } },
        { startsAt: { less_than: new Date(end).toISOString() } },
        { endsAt: { greater_than: new Date(start).toISOString() } },
        ...(typeof id === "number" || typeof id === "string" ? [{ id: { not_equals: id } }] : []),
      ],
    },
    depth: 0,
    limit: 1,
    pagination: false,
    overrideAccess: true,
    req,
  });

  const clash = docs[0];
  if (clash) {
    throw new ValidationError(
      {
        collection: "announcements",
        errors: [
          {
            path: "startsAt",
            message: `These dates overlap "${clash.title}". Only one announcement can be live at a time.`,
          },
        ],
      },
      req.t
    );
  }

  return data;
};

/**
 * A poster shown as a popup on the home page between its start and end
 * time. Deliberately generic: an offer, a hiring notice or anything else
 * is just a poster, an optional link and a time window.
 *
 * Not publicly readable, so an upcoming poster cannot be seen early; the
 * site reads the live one through `getLiveAnnouncement`.
 */
export const Announcements: CollectionConfig = {
  slug: "announcements",
  admin: {
    useAsTitle: "title",
    defaultColumns: ["title", "enabled", "startsAt", "endsAt"],
    description:
      "A poster that pops up on the home page between its start and end time. Only one announcement can be live at a time. A visitor sees the same announcement at most once a day.",
  },
  access: {
    read: ({ req }) => Boolean(req.user),
    create: isEditorOrAdmin,
    update: isEditorOrAdmin,
    delete: isEditorOrAdmin,
  },
  hooks: {
    beforeValidate: [refuseOverlap],
  },
  fields: [
    {
      name: "title",
      type: "text",
      required: true,
      admin: { description: "Only for this list, for example Diwali offer 2026. Visitors do not see it." },
    },
    {
      name: "enabled",
      type: "checkbox",
      defaultValue: true,
      admin: { description: "Switch off to stop showing this announcement without deleting it." },
    },
    {
      ...imageField("poster", true),
      admin: {
        description:
          "The poster is the whole announcement, so put the message in the image. Its alt text (set on the image) is read out to visitors who cannot see it.",
      },
    },
    {
      name: "link",
      type: "text",
      hooks: { beforeValidate: [trimLink] },
      validate: validateLink,
      admin: {
        description:
          "Optional. Where a click on the poster goes: a page on this site such as /careers or /packages, or a full https:// address. Leave empty for a poster that only informs.",
      },
    },
    {
      name: "startsAt",
      type: "date",
      required: true,
      label: "Starts at",
      admin: { date: { pickerAppearance: "dayAndTime" }, description: "In your own local time." },
    },
    {
      name: "endsAt",
      type: "date",
      required: true,
      label: "Ends at",
      validate: validateEnd,
      admin: { date: { pickerAppearance: "dayAndTime" }, description: "The announcement stops showing at this time." },
    },
  ],
};
