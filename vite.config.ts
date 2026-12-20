import { defineConfig } from "vite";
export default defineConfig({
  base: "./",
  optimizeDeps: { exclude: ["@anomaorg/arm-bindings"] },
  build: { target: "es2022" },
});
