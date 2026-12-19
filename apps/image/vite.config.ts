import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react()],
  base: "/",
  build: {
    assetsDir: "image-assets",
    minify: false,
    cssMinify: false,
  },
  server: {
    watch: {
      usePolling: true,
    },
  },
});
