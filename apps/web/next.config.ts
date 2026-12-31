import path from "node:path";
import type { NextConfig } from "next";

const config: NextConfig = {
  output: "standalone",
  outputFileTracingRoot: path.join(__dirname, "../.."),
  transpilePackages: ["@auditor/core"],
  serverExternalPackages: ["pg", "google-auth-library", "pdfkit"],
  // The PDF report reads these from disk, which the build can't see by itself.
  outputFileTracingIncludes: {
    "/api/audits/[[]id[]]/export/[[]format[]]": [
      "../../node_modules/@fontsource/space-grotesk/files/*-{400,700}-normal.woff",
      "../../node_modules/@fontsource/ibm-plex-mono/files/*-{400,600}-normal.woff",
    ],
  },
  poweredByHeader: false,
  // English lives at the plain addresses it always had and Spanish under /es. Both are the
  // pages under app/[lang], so a plain address is served from /en, and /en/how is only /how.
  // The site icons in app/ have no language and keep their own addresses.
  async redirects() {
    return [
      { source: "/en", destination: "/", permanent: true },
      { source: "/en/:path+", destination: "/:path+", permanent: true },
    ];
  },
  async rewrites() {
    return {
      beforeFiles: [
        { source: "/", destination: "/en" },
        { source: "/:path((?!(?:api|_next|en|es)(?:/|$)|(?:favicon\\.ico|icon\\.svg|apple-icon\\.png)$).*)", destination: "/en/:path" },
      ],
      afterFiles: [],
      fallback: [],
    };
  },
  async headers() {
    return [
      { source: "/:lang(es)?/r/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] },
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'" },
          { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "DENY" },
        ],
      },
    ];
  },
};

export default config;
