import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // Only the pure unit tests run here (e.g. CSV parsing). DB-backed tests live
    // in @hr/db where a real Postgres is wired up.
    include: ["src/**/*.test.ts"],
  },
});
