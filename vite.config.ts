import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Static SPA, no backend. Relative base so the built dist/ works from any path.
export default defineConfig({
  base: "./",
  plugins: [react()],
  build: {
    // lucide-react's full icon registry is imported so any icon-name string in
    // the JSON resolves; that legitimately pushes the single chunk past 500 kB.
    chunkSizeWarningLimit: 1500,
  },
});
