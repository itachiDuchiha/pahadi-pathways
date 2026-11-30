import path from "node:path";
import { fileURLToPath } from "node:url";

import { buildConfig } from "payload";
import sharp from "sharp";

import { Announcements } from "./cms/collections/Announcements";
import { Destinations } from "./cms/collections/Destinations";
import { Enquiries } from "./cms/collections/Enquiries";
import { Experiences } from "./cms/collections/Experiences";
import { GalleryItems } from "./cms/collections/GalleryItems";
import { JobOpenings } from "./cms/collections/JobOpenings";
import { Media } from "./cms/collections/Media";
import { Packages } from "./cms/collections/Packages";
import { Testimonials } from "./cms/collections/Testimonials";
import { Users } from "./cms/collections/Users";
import { bootstrapAdmin } from "./cms/bootstrap/ensureAdmin";
import { adminGraphics, adminMeta } from "./cms/config/admin";
import { buildDbAdapter } from "./cms/config/db";
import { livePreview } from "./cms/config/livePreview";
import { securityConfig } from "./cms/config/security";
import { AnalyticsSettings } from "./cms/globals/AnalyticsSettings";
import { LegalSettings } from "./cms/globals/LegalSettings";
import { NotificationSettings } from "./cms/globals/NotificationSettings";
import { PricingSettings } from "./cms/globals/PricingSettings";
import { SiteSettings } from "./cms/globals/SiteSettings";
import { scheduleUploadTempSweep, uploadTempDir } from "./lib/media/upload-temp";

const dirname = path.dirname(fileURLToPath(import.meta.url));

export default buildConfig({
  ...securityConfig(process.env),
  admin: {
    user: Users.slug,
    importMap: {
      baseDir: dirname,
      importMapFile: path.resolve(dirname, "app/(payload)/ramram/importMap.js"),
    },
    meta: adminMeta,
    livePreview,
    components: {
      graphics: adminGraphics,
      views: {
        createFirstUser: {
          Component: "/cms/admin/AdminNotInitialised#AdminNotInitialised",
          path: "/create-first-user",
        },
      },
    },
  },
  routes: { admin: "/ramram" },
  collections: [Packages, Destinations, Testimonials, GalleryItems, Experiences, Announcements, JobOpenings, Enquiries, Media, Users],
  globals: [PricingSettings, SiteSettings, LegalSettings, NotificationSettings, AnalyticsSettings],
  db: buildDbAdapter(process.env),
  sharp,
  typescript: {
    outputFile: path.resolve(dirname, "cms/payload-types.ts"),
    // Tests boot Payload; keep them from rewriting the committed types.
    autoGenerate: process.env.NODE_ENV !== "test",
  },
  onInit: async (payload) => {
    await bootstrapAdmin(payload, process.env);
    scheduleUploadTempSweep(uploadTempDir(process.env), payload.logger);
  },
});
