import { copyFileSync, mkdirSync } from "node:fs";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";

function copySqlWasm(): Plugin {
  return {
    name: "copy-sql-wasm",
    buildStart() {
      mkdirSync("public", { recursive: true });
      copyFileSync(
        "node_modules/sql.js/dist/sql-wasm.wasm",
        "public/sql-wasm.wasm",
      );
    },
  };
}

export default defineConfig({
  plugins: [react(), copySqlWasm()],
});
