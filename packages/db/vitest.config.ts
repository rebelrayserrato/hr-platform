import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // Integration tests need a real DB — run serially to avoid connection races.
    singleThread: true,
  },
});
