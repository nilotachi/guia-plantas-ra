// =====================================================================
//  Ferramenta de treino (só no `npm run dev`; não entra no build)
//  fotos/<classe>/*.jpg → vetores híbridos → public/modelos/modelo-plantas.{json,bin}
//  + relatório: banco de fotos, teste por foto e teste por sessão.
//  Os endpoints /__treino/* vêm do plugin em vite.config.ts.
// =====================================================================
import * as tf from "@tensorflow/tfjs-core";
import { CATALOGO, ehClasseEspecial } from "../src/catalogo";
import { CLASSES_ESPECIAIS } from "../src/catalogo/tipos";
import { LIMIAR_PLANTA, interpretar } from "../src/estados";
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
  if (!classes.includes("outra-planta")) log("⚠️ sem fotos/outra-planta: plantas fora do guia vão virar uma do guia");
  log("Classes: " + classes.map((c) => `${c} (${pastas[c].length})`).join(", "));
  const fotos = agruparSessoes(classes, pastas);

  log("Carregando redes…");
  await prepararTf();
  const ex = await carregarExtratores("/modelos/");
  const lim = blocos(ex);
  const D = ex.reduce((s, e) => s + e.dim, 0);
  const total = fotos.length * VISTAS.length;

  const bytes = new Uint8Array(total * D);
  const rotulos: number[] = [], escalas: number[] = [], foto: number[] = [], vista: number[] = [];
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = LADO;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;

  let n = 0;
  const t0 = performance.now();
  for (const [p, f] of fotos.entries()) {
    const c = classes[f.classe];
    const img = await carregarImagem(`/fotos/${encodeURIComponent(c)}/${encodeURIComponent(f.arquivo)}`);
    for (const [vi, v] of VISTAS.entries()) {
      ctx.clearRect(0, 0, LADO, LADO);
      recortarCentro(img, img.naturalWidth, img.naturalHeight, ctx, v.fracao, v.espelhar);
      const vet = await extrairVetor(ex, canvas);
      escalas.push(...quantizar(vet, lim, bytes.subarray(n * D, (n + 1) * D)));
      rotulos.push(f.classe); foto.push(p); vista.push(vi);
      n++;
    }
    if ((p + 1) % 20 === 0) log(`  ${p + 1} fotos…`);
  }
  log(`${fotos.length} fotos, ${n} amostras em ${((performance.now() - t0) / 1000).toFixed(1)} s`);

  const modelo: ModeloPlantas = {
    versao: VERSAO_MODELO,
    criadoEm: new Date().toISOString(),
    extratores: ex.map((e) => ({ id: e.id, dim: e.dim })),
    classes, vistas: VISTAS.map((v) => v.nome), rotulos, escalas,
    dados: "modelo-plantas.bin",
  };

  // relatório com os vetores já quantizados (exatamente o que o app vai usar)
  relatorio(modelo, decodificar(modelo, bytes), D, fotos, foto, vista);

  await salvar("modelo-plantas.json", JSON.stringify(modelo));
  await salvar("modelo-plantas.bin", bytes);
  log(`\n✅ public/modelos/modelo-plantas.json + .bin salvos (${(bytes.length / 1e6).toFixed(2)} MB). Recarregue o app.`);
}

// =====================================================================
//  Sessões: fotos tiradas juntas (mesmo lugar, mesma luz)
// =====================================================================
interface Foto { classe: number; arquivo: string; sessao: string; temData: boolean }

/** Intervalo máximo entre duas fotos da mesma sessão. */
const INTERVALO_SESSAO_MIN = 10;

/** Data/hora no nome do arquivo (WhatsApp, iPhone/Android, Pixel); null se não houver. */
function horaDoNome(arquivo: string): number | null {
  const m = arquivo.match(/(\d{4})-(\d{2})-(\d{2}) at (\d{2})\.(\d{2})\.(\d{2})/) // WhatsApp Image 2026-12-02 at 18.53.19
    ?? arquivo.match(/(?:^|\D)(\d{4})(\d{2})(\d{2})[_-](\d{2})(\d{2})(\d{2})/);    // IMG_20261202_185319, PXL_…
  if (!m) return null;
  const [a, me, d, h, mi, se] = m.slice(1).map(Number);
  return new Date(a, me - 1, d, h, mi, se).getTime();
}

/**
 * Agrupa as fotos de cada classe em sessões: fotos com data no nome e menos de
 * INTERVALO_SESSAO_MIN entre uma e a seguinte ficam juntas; fotos sem data (ex.: baixadas) são uma sessão cada.
 */
function agruparSessoes(classes: string[], pastas: Record<string, string[]>): Foto[] {
  const fotos: Foto[] = [];
  classes.forEach((c, ci) => {
    const datadas = pastas[c].map((a) => ({ a, t: horaDoNome(a) }))
      .filter((x): x is { a: string; t: number } => x.t !== null)
      .sort((x, y) => x.t - y.t);
    const sessaoDe = new Map<string, string>();
    let s = 0, anterior = -Infinity;
    for (const { a, t } of datadas) {
      if (t - anterior > INTERVALO_SESSAO_MIN * 60e3) s++;
      anterior = t;
      sessaoDe.set(a, `${c}#${s}`);
    }
    for (const a of pastas[c])
      fotos.push({ classe: ci, arquivo: a, sessao: sessaoDe.get(a) ?? `${c}|${a}`, temData: sessaoDe.has(a) });
  });
  return fotos;
}

// =====================================================================
//  Relatório
// =====================================================================
/** Similaridade acima da qual duas fotos diferentes contam como "quase cópias". */
const QUASE_COPIA = 0.9;
/** Acima disto, duas fotos de pastas diferentes são provavelmente a mesma imagem. */
const MESMA_IMAGEM = 0.95;

function relatorio(m: ModeloPlantas, X: Float32Array, D: number, fotos: Foto[], foto: number[], vista: number[]): void {
  const N = m.rotulos.length;
  // consulta = amostra "mira" de cada foto; sim[p * N + j] = similaridade da foto p com a amostra j
  const consulta = new Array<number>(fotos.length);
  for (let j = 0; j < N; j++) if (vista[j] === 0) consulta[foto[j]] = j;
  const S = tf.tidy(() => {
    const todas = tf.tensor2d(X, [N, D]);
    return tf.matMul(tf.gather(todas, consulta), todas, false, true);
  });
  const sim = S.dataSync() as Float32Array; // ferramenta de treino: tudo bem bloquear a página
  S.dispose();

  bancoDeFotos(m, fotos, sim, consulta, foto, N);
  avaliar("Teste por foto (otimista: fotos vizinhas da mesma sessão continuam no treino)",
    m, fotos, sim, N, (p, j) => foto[j] === p);
  avaliar("Teste por sessão (realista: simula um lugar/luz que o modelo nunca viu)",
    m, fotos, sim, N, (p, j) => fotos[foto[j]].sessao === fotos[p].sessao);
}

/** Resumo e avisos sobre as fotos: quantidade, sessões, quase-cópias, fotos repetidas entre pastas. */
function bancoDeFotos(m: ModeloPlantas, fotos: Foto[], sim: Float32Array, consulta: number[], foto: number[], N: number): void {
  log("\n— Banco de fotos —");
  const porClasse = m.classes.map((_, ci) => fotos.map((f, p) => ({ f, p })).filter((x) => x.f.classe === ci));
  const maior = Math.max(...porClasse.map((x) => x.length));
  m.classes.forEach((c, ci) => {
    const fs = porClasse[ci];
    const sessoes = new Set(fs.map((x) => x.f.sessao)).size;
    const datadas = fs.filter((x) => x.f.temData).length;
    const copias = fs.filter(({ p }) => fs.some((y) => y.p !== p && sim[p * N + consulta[y.p]] >= QUASE_COPIA)).length;
    const alertas: string[] = [];
    if (fs.length * 3 < maior) alertas.push("poucas fotos perto das outras classes");
    if (sessoes < 3) alertas.push("menos de 3 sessões: deve falhar em lugares/luz diferentes");
    if (copias > fs.length / 2) alertas.push("muitas quase-cópias: varie ângulo, distância e luz");
    log(`  ${alertas.length ? "⚠️" : "✓ "} ${c}: ${fs.length} fotos, ${sessoes} ${sessoes === 1 ? "sessão" : "sessões"} (${datadas} fotos com data no nome), ${copias} com quase-cópia`
      + (alertas.length ? "\n      → " + alertas.join("; ") : ""));
  });

  // a mesma imagem em duas pastas (provável engano ao separar as fotos)
  const repetidas = new Set<string>();
  for (let p = 0; p < fotos.length; p++)
    for (let j = 0; j < N; j++) {
      const g = foto[j];
      if (g > p && fotos[g].classe !== fotos[p].classe && sim[p * N + j] >= MESMA_IMAGEM)
        repetidas.add(`${m.classes[fotos[p].classe]}/${fotos[p].arquivo} ≈ ${m.classes[fotos[g].classe]}/${fotos[g].arquivo}`);
    }
  if (repetidas.size) log(`  ⚠️ fotos quase idênticas em pastas diferentes:\n      ${[...repetidas].slice(0, 10).join("\n      ")}`);
  log(`  sessão = fotos com data no nome tiradas com menos de ${INTERVALO_SESSAO_MIN} min entre si; foto sem data = uma sessão`);
  log(`  quase-cópia = outra foto da mesma classe com semelhança ≥ ${QUASE_COPIA}`);
}

/**
 * Cada foto (vista "mira") é classificada pelas amostras que `excluir` não tira,
 * com o mesmo kNN do app e a mesma regra para mostrar o cartão (src/estados.ts).
 */
function avaliar(
  titulo: string, m: ModeloPlantas, fotos: Foto[], sim: Float32Array, N: number,
  excluir: (p: number, j: number) => boolean,
): void {
  const C = m.classes.length;
  const contagem = contarClasses(m.rotulos, C);
  const conf = m.classes.map(() => new Array<number>(C).fill(0));
  const tela = m.classes.map(() => ({ certo: 0, semCartao: 0, errado: 0 }));
  const semReferencia = new Set<number>();
  for (let p = 0; p < fotos.length; p++) {
    const real = fotos[p].classe;
    const viz: [number, number][] = [];
    let temMesmaClasse = false;
    for (let j = 0; j < N; j++) {
      if (excluir(p, j)) continue;
      viz.push([sim[p * N + j], j]);
      if (m.rotulos[j] === real) temMesmaClasse = true;
    }
    if (!temMesmaClasse) semReferencia.add(real);
    viz.sort((a, b) => b[0] - a[0]);
    const probs = votar(viz.slice(0, K_VIZINHOS), m.rotulos, contagem);
    conf[real][probs.indexOf(Math.max(...probs))]++;
    const l = interpretar(probs, m.classes);
    const t = tela[real];
    if (l.tipo !== "planta") { if (ehClasseEspecial(m.classes[real])) t.certo++; else t.semCartao++; }
    else if (l.id === m.classes[real]) t.certo++;
    else t.errado++;
  }

  const acertos = conf.reduce((s, l, i) => s + l[i], 0);
  const larg = Math.max(...m.classes.map((c) => c.length)) + 6;
  const celula = (x: string | number) => String(x).padStart(6);
  log(`\n— ${titulo} —`);
  log(`Classe certa: ${(100 * acertos / fotos.length).toFixed(1)}% (${acertos}/${fotos.length})`);
  log("  linha = real, coluna = prevista");
  log("  " + "".padEnd(larg) + m.classes.map((_, i) => celula(`[${i}]`)).join(""));
  conf.forEach((l, i) => {
    const n = l.reduce((a, b) => a + b, 0);
    log("  " + `[${i}] ${m.classes[i]}`.padEnd(larg) + l.map(celula).join("") + `   ${Math.round(100 * l[i] / n)}%`
      + (semReferencia.has(i) ? "   ⚠️ 1 sessão só: não sobrou referência desta classe" : ""));
  });
  log(`O que o usuário veria (o app só mostra o cartão com certeza ≥ ${LIMIAR_PLANTA}):`);
  m.classes.forEach((c, i) => {
    const t = tela[i], n = t.certo + t.semCartao + t.errado;
    const pct = (x: number) => `${x} (${Math.round(100 * x / n)}%)`;
    log(ehClasseEspecial(c)
      ? `  ${c}: sem cartão ${pct(t.certo)} · cartão errado ${pct(t.errado)}`
      : `  ${c}: cartão certo ${pct(t.certo)} · sem cartão ${pct(t.semCartao)} · cartão errado ${pct(t.errado)}`);
  });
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
