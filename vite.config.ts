import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react()],
  worker: { format: "es" },
  build: { target: "es2022", sourcemap: true, // the code is public, and it lets Sentry show real line numbers
    chunkSizeWarningLimit: 700 },
});
