import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { alias: { "@": path.resolve(import.meta.dirname, "src") } },
  // Files run one at a time: the integration tests share one local chain and move its block height.
  test: { include: ["tests/**/*.test.ts"], environment: "node", testTimeout: 30_000, fileParallelism: false },
});
