import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

function apiBase() {
  const value = process.env.RENDER_API_ORIGIN?.trim();
  if (!value && !process.env.VERCEL) return "/api";
  if (!value || !URL.canParse(value)) {
    throw new Error("Set RENDER_API_ORIGIN to the public HTTPS URL of the Render backend.");
  }
  const api = new URL(value);
  if (api.protocol !== "https:" || api.href !== api.origin + "/") {
    throw new Error("RENDER_API_ORIGIN must be an HTTPS origin without credentials, paths or queries.");
  }
  return api.origin + "/api";
}

export default defineConfig(({ command }) => ({
  define: {
    __API_BASE__: JSON.stringify(command === "build" ? apiBase() : "/api"),
  },
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      "/api": {
        target: "http://127.0.0.1:8000",
        changeOrigin: true,
      },
    },
  },
}));
