import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import yaml from "@modyfi/vite-plugin-yaml";

// https://vitejs.dev/config/
export default defineConfig({
  server: {
    // Listen on localhost only so the dev server isn't reachable from the network.
    host: "127.0.0.1",
    port: 5173,
    strictPort: false,
  },
  plugins: [
    react(),
    yaml({
      include: "src/data/**/*.yml",
    }),
  ],
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "./src"),
    },
  },
});
