import path from "node:path";
import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const rootDir = path.dirname(fileURLToPath(import.meta.url));

// Vite copies frontend/public/** into dist/ as-is, so
// public/backgrounds/bodycam-bg.jpg is served at /backgrounds/bodycam-bg.jpg
// and public/icons/police-badge.svg at /icons/police-badge.svg
// in both `vite` and production (Express STATIC_DIR = frontend/dist).
export default defineConfig({
  plugins: [react(), tailwindcss()],
  publicDir: "public",
  resolve: {
    alias: {
      "@": path.resolve(rootDir, "./src"),
    },
  },
  server: {
    proxy: {
      "/api": "http://127.0.0.1:3000",
      "/health": "http://127.0.0.1:3000",
    },
  },
});
