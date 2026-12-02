import { defineConfig } from "vite";
import basicSsl from "@vitejs/plugin-basic-ssl";

// base "./": caminhos relativos, funciona no GitHub Pages (subpasta) e na rede local.
// Modo "celular" (npm run dev:celular): HTTPS local, exigido pela câmera do iPhone fora do localhost.
export default defineConfig(({ mode }) => ({
  base: "./",
  plugins: mode === "celular" ? [basicSsl()] : [],
  build: { target: "es2020", chunkSizeWarningLimit: 2000 },
}));
