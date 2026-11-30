import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/unit/**/*.test.ts", "functions/test/**/*.test.ts"],
    exclude: ["tests/rules/**", "node_modules/**"],
  },
});
