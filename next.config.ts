import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  // Native/WASM database drivers must load from node_modules at runtime, not from the bundle.
  serverExternalPackages: ["@electric-sql/pglite", "pg"],
  // The standalone server runs migrations on startup, so ship the SQL files with it.
  outputFileTracingIncludes: {
    "/*": ["./src/db/migrations/**/*"],
  },
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
    ];
  },
};

export default nextConfig;
