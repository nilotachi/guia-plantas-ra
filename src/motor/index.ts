// =====================================================================
//  Motor de reconhecimento híbrido
//  quadro 224×224 → AIY Plants + MobileNet → vetor híbrido
//  → similaridade de cosseno com as fotos de referência → K vizinhos votam
// =====================================================================
import * as tf from "@tensorflow/tfjs-core";
import "@tensorflow/tfjs-backend-webgl";
import { PESO_DOWNLOAD, criarExtratores, vetorHibrido, type Extrator } from "./extratores";
import { K_VIZINHOS, VERSAO_MODELO, contarClasses, decodificar, votar, type ModeloPlantas } from "./formato";
import { LADO } from "./recorte";

export { FRACAO_MIRA, LADO, recortarCentro } from "./recorte";

/** Prepara o TF.js na placa de vídeo. Chamar uma vez, antes de carregar as redes. */
export async function prepararTf(): Promise<void> {
  // iPhone: reduz a 1ª análise do AIY de ~12 s para ~2 s (docs/ARQUITETURA.md)
  tf.env().set("WEBGL_USE_SHAPES_UNIFORMS", true);
  await tf.setBackend("webgl");
  await tf.ready();
}

/** Recebe o andamento do carregamento, de 0 a 1. */
export type Progresso = (fracao: number) => void;

/** Peso do aquecimento (1ª análise, preparo da placa de vídeo) no progresso; o resto é download. */
const PESO_AQUECER = 0.12;

/**
 * Carrega as redes; a primeira análise de cada uma (preparo da placa de vídeo) já é feita aqui.
 * `progresso` vai de 0 a 1 (download proporcional ao tamanho de cada rede, depois o aquecimento).
 */
export async function carregarExtratores(base: string, progresso?: Progresso): Promise<Extrator[]> {
  const ex = criarExtratores();
  const peso = ex.map((e) => PESO_DOWNLOAD[e.id] ?? 1);
  const totalPeso = peso.reduce((a, b) => a + b, 0);
  const feito = ex.map(() => 0);
  const avisar = () => progresso?.((1 - PESO_AQUECER) * feito.reduce((s, f, i) => s + f * peso[i], 0) / totalPeso);
  await Promise.all(ex.map((e, i) => e.carregar(base, (f) => { feito[i] = f; avisar(); })));
  const v = tf.tidy(() => vetorHibrido(ex, tf.zeros([LADO, LADO, 3], "int32")));
  await v.data();
  v.dispose();
  progresso?.(1);
  return ex;
}

/** Vetor híbrido de uma imagem LADO×LADO (canvas). */
export async function extrairVetor(ex: readonly Extrator[], imagem: HTMLCanvasElement): Promise<Float32Array> {
  const v = tf.tidy(() => vetorHibrido(ex, tf.browser.fromPixels(imagem)));
  const dados = (await v.data()) as Float32Array;
  v.dispose();
  return dados;
}

export class Motor {
  private constructor(
    private readonly extratores: Extrator[],
    private readonly matriz: tf.Tensor2D,
    private readonly rotulos: Int32Array,
    private readonly contagem: number[],
    readonly classes: readonly string[],
  ) {}

  /** `base` = pasta pública dos modelos (ex.: "./modelos/"). */
  static async carregar(base: string, progresso?: Progresso): Promise<Motor> {
    await prepararTf();
    const [extratores, modelo, bytes] = await Promise.all([
      carregarExtratores(base, progresso),
      buscar(base + "modelo-plantas.json").then((r) => r.json() as Promise<ModeloPlantas>),
      buscar(base + "modelo-plantas.bin").then(async (r) => new Uint8Array(await r.arrayBuffer())),
    ]);
    if (modelo.versao !== VERSAO_MODELO) throw new Error(`modelo-plantas v${modelo.versao}; o app espera v${VERSAO_MODELO}. Rode o treino de novo.`);
    const esperado = extratores.map((e) => `${e.id}:${e.dim}`).join(", ");
    const gravado = modelo.extratores.map((e) => `${e.id}:${e.dim}`).join(", ");
    if (esperado !== gravado) throw new Error(`modelo-plantas feito com [${gravado}], o app usa [${esperado}]. Rode o treino de novo.`);

    const N = modelo.rotulos.length, D = extratores.reduce((s, e) => s + e.dim, 0);
    const matriz = tf.tensor2d(decodificar(modelo, bytes), [N, D]);
    const rotulos = Int32Array.from(modelo.rotulos);
    return new Motor(extratores, matriz, rotulos, contarClasses(rotulos, modelo.classes.length), modelo.classes);
  }

  /** Probabilidade de cada classe (mesma ordem de `classes`) para uma imagem LADO×LADO. */
  async classificar(imagem: HTMLCanvasElement): Promise<number[]> {
    const { values, indices } = tf.tidy(() => {
      const q = vetorHibrido(this.extratores, tf.browser.fromPixels(imagem));
      const sims = tf.squeeze(tf.matMul(this.matriz, tf.expandDims(q, 1))) as tf.Tensor1D; // cosseno com cada amostra
      return tf.topk(sims, K_VIZINHOS);
    });
    const [s, i] = await Promise.all([values.data(), indices.data()]);
    values.dispose(); indices.dispose();
    return votar(Array.from(s, (v, k) => [v, i[k]] as [number, number]), this.rotulos, this.contagem);
  }
}

async function buscar(url: string): Promise<Response> {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`);
  return r;
}
