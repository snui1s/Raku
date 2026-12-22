// Runs the real app in a plain browser with fake Tauri plugins, for design work and screenshots:
//   bunx vite --config vite.fake.config.ts      then open http://localhost:5174/
// Notes live in localStorage ("fake-raku-db"); clear it to get the sample notes back.
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { fileURLToPath } from "node:url";
import packageJson from "./package.json";

const fake = (file: string) => fileURLToPath(new URL(`./tools/fake-tauri/${file}`, import.meta.url));

export default defineConfig({
  plugins: [react(), tailwindcss()],
  define: { __APP_VERSION__: JSON.stringify(packageJson.version) },
  resolve: {
    alias: {
      "@tauri-apps/plugin-sql": fake("sql.ts"),
      "@tauri-apps/plugin-fs": fake("fs.ts"),
      "@tauri-apps/plugin-updater": fake("updater.ts"),
      "@tauri-apps/plugin-clipboard-manager": fake("clipboard.ts"),
    },
  },
  server: { port: 5174, strictPort: true },
});
