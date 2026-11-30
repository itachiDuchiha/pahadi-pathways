import type { CollectionConfig } from "payload";

import { JOB_TYPES } from "@/lib/cms/types";

import { isEditorOrAdmin } from "../access";
import { revalidateHooks } from "../hooks/revalidate";

const revalidate = revalidateHooks("job");

/**
 * Jobs listed on the careers page. There is no application form:
 * applicants send their CV by email or WhatsApp, using the contact
 * details in Site settings.
 */
export const JobOpenings: CollectionConfig = {
  slug: "job-openings",
  labels: { singular: "Job opening", plural: "Job openings" },
  admin: {
    useAsTitle: "title",
    defaultColumns: ["title", "open", "location", "type", "closesOn"],
    description:
      "Jobs shown on the Careers page. Applicants are asked to send their CV by email or WhatsApp, using the contact details in Site settings.",
  },
  access: {
    read: () => true,
    create: isEditorOrAdmin,
    update: isEditorOrAdmin,
    delete: isEditorOrAdmin,
  },
  hooks: {
    afterChange: [revalidate.afterChange],
    afterDelete: [revalidate.afterDelete],
  },
  fields: [
    { name: "title", type: "text", required: true, admin: { description: "For example Tour coordinator" } },
    {
      name: "open",
      type: "checkbox",
      defaultValue: true,
      admin: { description: "Switch off to hide this job without deleting it." },
    },
    { name: "location", type: "text", required: true, admin: { description: "For example Manali, or Remote" } },
    {
      name: "type",
      type: "select",
      required: true,
      options: JOB_TYPES.map((value) => ({ label: value, value })),
    },
    {
      name: "description",
      type: "textarea",
      required: true,
      admin: {
        rows: 10,
        description: "What the job involves and who you are looking for. Leave a blank line between paragraphs.",
      },
    },
    {
      name: "closesOn",
      type: "date",
      label: "Last day to apply",
      admin: {
        date: { pickerAppearance: "dayOnly" },
        description: "Optional. The job stops showing after this day.",
      },
    },
  ],
};
