import { defineConfig } from "vitest/config";

// Tests that need the Firebase Emulator Suite. Run through `npm run test:emulator`,
// which wraps vitest in `firebase emulators:exec` so FIRESTORE_EMULATOR_HOST is set.
export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/rules/**/*.test.ts", "tests/functions/**/*.test.ts"],
    fileParallelism: false,
    testTimeout: 30000,
    hookTimeout: 30000,
  },
});
