import { defineConfig, type Plugin, type PreviewServer, type ViteDevServer } from "vite";
import react from "@vitejs/plugin-react";
import { createSlackSendMiddleware } from "./server/slackSendProxy.mjs";

/** Local `/api/send-slack` proxy so `pnpm dev` / `pnpm preview` match Vercel. */
function slackSendApiPlugin(): Plugin {
  const attach = (server: ViteDevServer | PreviewServer) => {
    server.middlewares.use(createSlackSendMiddleware());
  };
  return {
    name: "slack-send-api",
    configureServer: attach,
    configurePreviewServer: attach,
  };
}

// Relative base so the built dist/ works from any path.
// `/api/send-slack` is served by Vite middleware (dev/preview) or Vercel (prod).
export default defineConfig({
  base: "./",
  plugins: [react(), slackSendApiPlugin()],
  build: {
    // lucide-react's full icon registry is imported so any icon-name string in
    // the JSON resolves; that legitimately pushes the single chunk past 500 kB.
    chunkSizeWarningLimit: 1500,
  },
});
