import { defineConfig, type Plugin } from "vite";
import basicSsl from "@vitejs/plugin-basic-ssl";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";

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

/** Todos os arquivos de uma pasta (caminhos relativos a ela, com "/"). */
function listarArquivos(dir: string, raiz = dir): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? listarArquivos(p, raiz) : [relative(raiz, p).split("\\").join("/")];
  });
}

/**
 * Só no build: gera dist/sw.js a partir de src/pwa/service-worker.js, com a lista de tudo
 * que o app precisa (arquivos do Vite + public/) e uma versão = hash do conteúdo.
 * Assim o app funciona sem internet, e qualquer mudança (inclusive um modelo retreinado)
 * gera um sw.js diferente, que o navegador detecta e instala.
 */
function pwa(): Plugin {
  let publico = "";
  return {
    name: "pwa",
    apply: "build",
    configResolved(c) { publico = c.publicDir; },
    generateBundle(_, bundle) {
      const modelo = readFileSync("src/pwa/service-worker.js", "utf-8");
      const hash = createHash("sha256").update(modelo);
      const arquivos = ["./"];
      for (const [nome, item] of Object.entries(bundle)) {
        arquivos.push(nome);
        hash.update(nome).update(item.type === "chunk" ? item.code : item.source);
      }
      for (const nome of listarArquivos(publico)) {
        arquivos.push(nome);
        hash.update(nome).update(readFileSync(join(publico, nome)));
      }
      this.emitFile({
        type: "asset",
        fileName: "sw.js",
        source: modelo
          .replace("__VERSAO__", hash.digest("hex").slice(0, 12))
          .replace("__ARQUIVOS__", JSON.stringify(arquivos.sort(), null, 2)),
      });
    },
  };
}

// base "./": caminhos relativos, funciona no GitHub Pages (subpasta) e na rede local.
// Modo "celular" (npm run dev:celular): HTTPS local, exigido pela câmera do iPhone fora do localhost.
export default defineConfig(({ mode }) => ({
  base: "./",
  plugins: [treino(), pwa(), ...(mode === "celular" ? [basicSsl()] : [])],
  build: { target: "es2020", chunkSizeWarningLimit: 2000 },
}));
