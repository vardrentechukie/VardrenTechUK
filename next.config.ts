import type { NextConfig } from "next";
import { privatePathPatterns } from "./src/config/routes";

/** VARDREN_STATIC_EXPORT=1 builds a static, relative-path preview (out/) for sharing. */
const isExport = process.env.VARDREN_STATIC_EXPORT === "1";

const turbopack: NextConfig["turbopack"] = {
  rules: { "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" } },
};

/**
 * Sent on every response. frame-ancestors stops other sites framing Vardren (clickjacking); the rest are standard hardening.
 * Scripts are not restricted by the CSP yet: Next.js injects inline scripts, so a script policy needs per-request nonces (planned).
 */
const securityHeaders = [
  { key: "Strict-Transport-Security", value: "max-age=31536000" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self'" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(self), microphone=(self), geolocation=(self), payment=(), usb=()" },
];

const nextConfig: NextConfig = isExport
  ? { output: "export", images: { unoptimized: true }, assetPrefix: ".", trailingSlash: true, turbopack }
  : {
      cacheComponents: true,
      partialPrefetching: true,
      turbopack,
      // The signed-in application keeps its internal route; /app is the public address.
      async headers() {
        return [
          { source: "/:path*", headers: securityHeaders },
          // Signed-in areas: never stored by browsers, service workers or shared caches.
          ...privatePathPatterns.map((path) => ({ source: `${path}/:path*`, headers: [{ key: "Cache-Control", value: "private, no-store" }] })),
          { source: "/login", headers: [{ key: "Cache-Control", value: "private, no-store" }] },
          { source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache, no-store, must-revalidate" }, { key: "Service-Worker-Allowed", value: "/" }] },
          { source: "/manifest.webmanifest", headers: [{ key: "Content-Type", value: "application/manifest+json" }] },
        ];
      },
      // Module pages from before the modules were merged keep working.
      async redirects() {
        return [
          { source: "/modules/security-operations", destination: "/modules/incidents-and-records", permanent: true },
          { source: "/modules/command-and-control", destination: "/modules/control-room", permanent: true },
          { source: "/modules/site-management", destination: "/modules/clients-and-sites", permanent: true },
          { source: "/modules/client-portal", destination: "/modules/clients-and-sites", permanent: true },
          { source: "/modules/workforce-management", destination: "/modules/workforce", permanent: true },
          { source: "/modules/time-and-attendance", destination: "/modules/workforce", permanent: true },
          { source: "/modules/human-resources", destination: "/modules/people", permanent: true },
          { source: "/modules/compliance", destination: "/modules/people", permanent: true },
          { source: "/modules/analytics", destination: "/modules/reports", permanent: true },
        ];
      },
      // /login and the signed-in /company workspace use the same application as /app. Their addresses stay as typed; the page reads them.
      async rewrites() {
        return {
          beforeFiles: [{ source: "/login", destination: "/prototype" }, { source: "/company", destination: "/prototype" }, { source: "/company/:path*", destination: "/prototype" }],
          afterFiles: [{ source: "/app", destination: "/prototype" }],
          fallback: [],
        };
      },
    };

export default nextConfig;
