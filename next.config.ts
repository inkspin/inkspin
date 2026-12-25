import type { NextConfig } from "next";

const dev = process.env.NODE_ENV !== "production";

/** Origins the browser may call. Wallet RPC traffic goes through the wallet, not the page. */
const connect = [
  "'self'",
  "https://rpc-gel.inkonchain.com",
  "https://rpc-qnd.inkonchain.com",
  "https://rpc-gel-sepolia.inkonchain.com",
  "https://rpc-qnd-sepolia.inkonchain.com",
  ...(dev || process.env.NEXT_PUBLIC_ENABLE_LOCAL_CHAIN === "1" ? ["http://127.0.0.1:*", "http://localhost:*"] : []),
  ...(dev ? ["ws:", "wss:"] : []),
];

// Next.js injects inline bootstrap scripts; a nonce-based policy would force every page to
// render dynamically. 'unsafe-inline' for scripts is a documented trade-off (see docs/THREAT_MODEL.md).
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  `connect-src ${connect.join(" ")}`,
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join("; ");

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Lets a second local build (e.g. an Ink-mode test build) live beside the dev server.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  poweredByHeader: false,
  // API routes read deployments/*.json at runtime.
  outputFileTracingIncludes: { "/*": ["./deployments/**/*"] },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  // Edition 3 pages (its machine is locked; see docs/RANDOMNESS.md) now lead to the prize pool.
  async redirects() {
    return ["/inkbook", "/odds", "/activity", "/verify", "/draw/:id", "/token/:slug"].map((source) => ({ source, destination: "/app", permanent: false }));
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: csp },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
        ],
      },
      {
        source: "/brand/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }],
      },
    ];
  },
};

export default nextConfig;
