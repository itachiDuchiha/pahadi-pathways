import { withPayload } from "@payloadcms/next/withPayload";
import type { NextConfig } from "next";

import { headerRules } from "./src/config/headers";

const nextConfig: NextConfig = {
  // The deploy script builds into .next-build and swaps it in on success.
  distDir: process.env.NEXT_DIST_DIR ?? ".next",
  images: {
    localPatterns: [
      { pathname: "/images/**", search: "" },
      // Third-party marks (kept out of /images, which seeds the media library).
      { pathname: "/badges/**", search: "" },
      { pathname: "/api/media/file/**" },
    ],
  },
  async headers() {
    return headerRules;
  },
};

export default withPayload(nextConfig, { devBundleServerPackages: false });
