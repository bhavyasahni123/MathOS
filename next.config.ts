import type { NextConfig } from "next";
const config: NextConfig = {
  devIndicators:
    process.env.CMS_TEST_DIST_DIR === ".next-cms-test" ? false : undefined,
  distDir:
    process.env.CMS_TEST_DIST_DIR === ".next-cms-test"
      ? ".next-cms-test"
      : ".next",
  async headers() {
    return [
      {
        source: "/admin/:path*",
        headers: [
          { key: "Cache-Control", value: "private, no-store, max-age=0" },
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
          { key: "X-Frame-Options", value: "DENY" },
          {
            key: "Content-Security-Policy",
            value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'",
          },
        ],
      },
    ];
  },
};
export default config;
