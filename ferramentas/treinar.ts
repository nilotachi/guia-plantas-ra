// =====================================================================
//  Ferramenta de treino (só no `npm run dev`; não entra no build)
//  fotos/<classe>/*.jpg → vetores híbridos → public/modelos/modelo-plantas.{json,bin}
//  Os endpoints /__treino/* vêm do plugin em vite.config.ts.
// =====================================================================
import { CATALOGO, ehClasseEspecial } from "../src/catalogo";
import { CLASSES_ESPECIAIS } from "../src/catalogo/tipos";
import { FRACAO_MIRA, LADO, carregarExtratores, extrairVetor, prepararTf, recortarCentro } from "../src/motor";
import {
  K_VIZINHOS, VERSAO_MODELO, blocos, contarClasses, decodificar, quantizar, votar, type ModeloPlantas,
} from "../src/motor/formato";

const logEl = document.getElementById("log")!;
const log = (m: string) => { logEl.textContent += m + "\n"; };

/** Vistas de cada foto. A "mira" é o mesmo recorte que o app faz da câmera. */
const VISTAS = [
  { nome: "mira", fracao: FRACAO_MIRA, espelhar: false },
  { nome: "mira-espelhada", fracao: FRACAO_MIRA, espelhar: true },
];

const carregarImagem = (src: string) => new Promise<HTMLImageElement>((ok, erro) => {
  const img = new Image();
  img.onload = () => ok(img);
  img.onerror = () => erro(new Error("não abriu " + src));
  img.src = src;
});

async function treinar(): Promise<void> {
  const pastas: Record<string, string[]> = await (await fetch("/__treino/fotos")).json();

  // ordem das classes: catálogo, depois as especiais
  const classes = [...CATALOGO.map((p) => p.id), ...CLASSES_ESPECIAIS].filter((c) => pastas[c]?.length);
  for (const p of Object.keys(pastas))
    if (!classes.includes(p) && !ehClasseEspecial(p)) log(`⚠️ pasta fotos/${p} ignorada: não é um id do catálogo`);
  for (const p of CATALOGO) if (!pastas[p.id]?.length) log(`⚠️ ${p.id} está no catálogo mas não tem fotos`);
  if (!classes.includes("fundo")) log("⚠️ sem fotos/fundo: o app não vai saber quando NÃO há planta");
  log("Classes: " + classes.map((c) => `${c} (${pastas[c].length})`).join(", "));

  log("Carregando redes…");
  await prepararTf();
  const ex = await carregarExtratores("/modelos/");
  const lim = blocos(ex);
  const D = ex.reduce((s, e) => s + e.dim, 0);
  const total = classes.reduce((s, c) => s + pastas[c].length, 0) * VISTAS.length;

  const bytes = new Uint8Array(total * D);
  const rotulos: number[] = [], escalas: number[] = [], foto: number[] = [], vista: number[] = [];
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = LADO;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;

  let n = 0, nFoto = 0;
  const t0 = performance.now();
  for (const [ci, c] of classes.entries()) {
    for (const arq of pastas[c]) {
      const img = await carregarImagem(`/fotos/${encodeURIComponent(c)}/${encodeURIComponent(arq)}`);
      for (const [vi, v] of VISTAS.entries()) {
        ctx.clearRect(0, 0, LADO, LADO);
        recortarCentro(img, img.naturalWidth, img.naturalHeight, ctx, v.fracao, v.espelhar);
        const vet = await extrairVetor(ex, canvas);
        escalas.push(...quantizar(vet, lim, bytes.subarray(n * D, (n + 1) * D)));
        rotulos.push(ci); foto.push(nFoto); vista.push(vi);
        n++;
      }
      nFoto++;
      if (nFoto % 20 === 0) log(`  ${nFoto} fotos…`);
    }
  }
  log(`${nFoto} fotos, ${n} amostras em ${((performance.now() - t0) / 1000).toFixed(1)} s`);

  const modelo: ModeloPlantas = {
    versao: VERSAO_MODELO,
    criadoEm: new Date().toISOString(),
    extratores: ex.map((e) => ({ id: e.id, dim: e.dim })),
    classes, vistas: VISTAS.map((v) => v.nome), rotulos, escalas,
    dados: "modelo-plantas.bin",
  };

  // avaliação com os vetores já quantizados (exatamente o que o app vai usar)
  const X = decodificar(modelo, bytes);
  avaliar("Híbrido (AIY + MobileNet)", X, D, [0, D], 1, modelo, foto, vista);
  avaliar("Só MobileNet (comparação)", X, D, lim[0], lim.length, modelo, foto, vista);

  await salvar("modelo-plantas.json", JSON.stringify(modelo));
  await salvar("modelo-plantas.bin", bytes);
  log(`\n✅ public/modelos/modelo-plantas.json + .bin salvos (${(bytes.length / 1e6).toFixed(2)} MB). Recarregue o app.`);
}

/**
 * "Deixa uma foto de fora": cada foto (vista "mira") é classificada pelas amostras das OUTRAS fotos.
 * Otimista: fotos tiradas em sequência são quase iguais entre si.
 */
function avaliar(
  titulo: string, X: Float32Array, D: number, [a, b]: [number, number], fator: number,
  m: ModeloPlantas, foto: number[], vista: number[],
): void {
  const N = m.rotulos.length, C = m.classes.length;
  const contagem = contarClasses(m.rotulos, C);
  const conf = m.classes.map(() => new Array<number>(C).fill(0));
  let acertos = 0, total = 0;
  for (let q = 0; q < N; q++) {
    if (vista[q] !== 0) continue;
    const viz: [number, number][] = [];
    for (let j = 0; j < N; j++) {
      if (foto[j] === foto[q]) continue;
      let s = 0;
      for (let i = a; i < b; i++) s += X[q * D + i] * X[j * D + i];
      viz.push([s * fator, j]);
    }
    viz.sort((x, y) => y[0] - x[0]);
    const p = votar(viz.slice(0, K_VIZINHOS), m.rotulos, contagem);
    const pred = p.indexOf(Math.max(...p));
    conf[m.rotulos[q]][pred]++; total++;
    if (pred === m.rotulos[q]) acertos++;
  }
  const larg = Math.max(...m.classes.map((c) => c.length)) + 6;
  const celula = (x: string | number) => String(x).padStart(6);
  log(`\n${titulo}: ${(100 * acertos / total).toFixed(1)}% (${acertos}/${total})`);
  log("  linha = real, coluna = previsto");
  log("  " + "".padEnd(larg) + m.classes.map((_, i) => celula(`[${i}]`)).join(""));
  conf.forEach((l, i) => log("  " + `[${i}] ${m.classes[i]}`.padEnd(larg) + l.map(celula).join("")));
}

async function salvar(arquivo: string, corpo: string | Uint8Array): Promise<void> {
  const r = await fetch("/__treino/salvar?arquivo=" + arquivo, { method: "POST", body: corpo as BodyInit });
  if (!r.ok) throw new Error(`salvar ${arquivo}: ${await r.text()}`);
}

const btn = document.getElementById("btn") as HTMLButtonElement;
btn.onclick = () => {
  btn.disabled = true;
  logEl.textContent = "";
  treinar().catch((e) => log("ERRO: " + (e instanceof Error ? e.stack ?? e.message : String(e)))).finally(() => { btn.disabled = false; });
};
