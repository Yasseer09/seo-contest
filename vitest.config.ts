import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const usesSharedPostgres = Boolean(process.env.TEST_DATABASE_URL);

export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    projects: [
      {
        extends: true,
        test: {
          name: "unit",
          include: ["src/**/*.test.ts"],
          exclude: ["src/**/*.int.test.ts"],
        },
      },
      {
        extends: true,
        test: {
          name: "integration",
          include: ["src/**/*.int.test.ts"],
          testTimeout: 30_000,
          hookTimeout: 30_000,
          // A real Postgres is one shared database: run files one at a time.
          fileParallelism: !usesSharedPostgres,
        },
      },
    ],
  },
});
