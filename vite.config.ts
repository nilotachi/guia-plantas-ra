import { defineConfig, type Plugin } from "vite";
import basicSsl from "@vitejs/plugin-basic-ssl";
import { readdirSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const IMAGEM = /\.(jpe?g|png|webp)$/i;
const SALVAVEIS = new Set(["modelo-plantas.json", "modelo-plantas.bin"]);

/**
 * Só no `npm run dev`: endpoints da ferramenta de treino (ferramentas/treinar.html).
 *  GET  /__treino/fotos              → { "<pasta>": ["foto.jpg", ...] } de fotos/
 *  POST /__treino/salvar?arquivo=... → grava em public/modelos/ (só os nomes permitidos)
 */
function treino(): Plugin {
  return {
    name: "treino",
    apply: "serve",
    configureServer(server) {
      const raiz = server.config.root;
      server.middlewares.use("/__treino", (req, res) => {
        const u = new URL(req.url ?? "/", "http://x");
        if (req.method === "GET" && u.pathname === "/fotos") {
          const dir = join(raiz, "fotos");
          const pastas: Record<string, string[]> = {};
          for (const p of readdirSync(dir))
            if (statSync(join(dir, p)).isDirectory())
              pastas[p] = readdirSync(join(dir, p)).filter((f) => IMAGEM.test(f)).sort();
          res.setHeader("Content-Type", "application/json");
          res.end(JSON.stringify(pastas));
          return;
        }
        const arquivo = u.searchParams.get("arquivo") ?? "";
        if (req.method === "POST" && u.pathname === "/salvar" && SALVAVEIS.has(arquivo)) {
          const partes: Buffer[] = [];
          req.on("data", (c: Buffer) => partes.push(c));
          req.on("end", () => {
            writeFileSync(join(raiz, "public", "modelos", arquivo), Buffer.concat(partes));
            res.end("ok");
          });
          return;
        }
        res.statusCode = 400;
        res.end("pedido inválido");
      });
    },
  };
}

// base "./": caminhos relativos, funciona no GitHub Pages (subpasta) e na rede local.
// Modo "celular" (npm run dev:celular): HTTPS local, exigido pela câmera do iPhone fora do localhost.
export default defineConfig(({ mode }) => ({
  base: "./",
  plugins: [treino(), ...(mode === "celular" ? [basicSsl()] : [])],
  build: { target: "es2020", chunkSizeWarningLimit: 2000 },
}));
