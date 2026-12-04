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
};

export default nextConfig;
