/**
 * Vitest config for Firestore Security Rules tests.
 * Requires Firebase Emulator running on port 8080.
 *
 * Usage:
 *   firebase emulators:start --only firestore
 *   npx vitest run --config vitest.emulator.config.ts
 */
import { defineConfig } from "vitest/config";
import path from "path";

export default defineConfig({
  test: {
    globals: true,
    include: ["tests/firestore-rules.test.ts"],
    testTimeout: 30000,
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "."),
    },
  },
});
