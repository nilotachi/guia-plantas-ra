// =====================================================================
//  Extratores: cada rede neural fica atrás da mesma interface.
//  Trocar ou acrescentar um modelo = escrever outro Extrator.
// =====================================================================
import * as tf from "@tensorflow/tfjs-core";
import { loadGraphModel, type GraphModel } from "@tensorflow/tfjs-converter";
import * as mobilenet from "@tensorflow-models/mobilenet";

export interface Extrator {
  /** gravado no modelo de plantas; mudar o id obriga a treinar de novo */
  readonly id: string;
  readonly dim: number;
  /** `base` = pasta pública dos modelos (termina com "/"); `progresso` recebe a fração baixada (0–1) */
  carregar(base: string, progresso?: (fracao: number) => void): Promise<void>;
  /**
   * Imagem 224×224 (int32, 0–255) → vetor de tamanho `dim`, norma 1, valores ≥ 0.
   * Síncrono: chamar dentro de `tf.tidy`.
   */
  extrair(pixels: tf.Tensor3D): tf.Tensor1D;
}

const unitario = (v: tf.Tensor1D): tf.Tensor1D => tf.div(v, tf.maximum(tf.norm(v), 1e-12));

/**
 * `fetch` que conta os bytes recebidos e avisa a fração baixada da rede (0–0,99).
 * O onProgress do TF.js só avança quando um arquivo inteiro termina: com os 14 MB
 * da MobileNet num arquivo só, a barra ficava parada perto de 55%.
 * Só muda como o download é acompanhado; os bytes entregues ao TF.js são os mesmos.
 */
function fetchComProgresso(id: string, progresso?: (fracao: number) => void): typeof fetch | undefined {
  if (!progresso) return undefined;
  const esperado = (PESO_DOWNLOAD[id] ?? 1) * 1e6;
  let recebido = 0;
  return async (entrada, init) => {
    const r = await fetch(entrada, init);
    if (!r.body) return r;
    const leitor = r.body.getReader();
    const corpo = new ReadableStream<Uint8Array>({
      async pull(ctrl) {
        const { done, value } = await leitor.read();
        if (done) { ctrl.close(); return; }
        recebido += value.byteLength;
        progresso(Math.min(recebido / esperado, 0.99));
        ctrl.enqueue(value);
      },
      cancel: (motivo) => leitor.cancel(motivo),
    });
    return new Response(corpo, { status: r.status, statusText: r.statusText, headers: r.headers });
  };
}

/** MobileNet V2 (ImageNet): descreve a aparência geral da imagem. */
export class ExtratorMobileNet implements Extrator {
  readonly id = "mobilenet-v2-1.0";
  readonly dim = 1280;
  private net?: mobilenet.MobileNet;

  async carregar(base: string, progresso?: (fracao: number) => void): Promise<void> {
    const modelUrl = tf.io.http(base + "mobilenet/model.json", { fetchFunc: fetchComProgresso(this.id, progresso) });
    this.net = await mobilenet.load({ version: 2, alpha: 1.0, modelUrl });
    progresso?.(1);
  }

  extrair(pixels: tf.Tensor3D): tf.Tensor1D {
    if (!this.net) throw new Error("MobileNet não carregado");
    const emb = this.net.infer(pixels, true) as tf.Tensor2D; // [1, 1280]
    return unitario(tf.squeeze(emb) as tf.Tensor1D);
  }
}

/**
 * AIY Plants V1 (Google, Apache 2.0): 2.101 espécies + "background".
 * Usamos as probabilidades como descrição da imagem, não o nome da espécie:
 * a raiz quadrada da distribuição já tem norma 1 (distância de Hellinger).
 */
export class ExtratorAiy implements Extrator {
  readonly id = "aiy-plants-v1";
  readonly dim = 2102;
  private modelo?: GraphModel;

  async carregar(base: string, progresso?: (fracao: number) => void): Promise<void> {
    this.modelo = await loadGraphModel(base + "aiy/model.json", { fetchFunc: fetchComProgresso(this.id, progresso) });
    progresso?.(1);
  }

  extrair(pixels: tf.Tensor3D): tf.Tensor1D {
    if (!this.modelo) throw new Error("AIY não carregado");
    const x = tf.expandDims(tf.div(tf.cast(pixels, "float32"), 255), 0); // entrada de 0 a 1
    const p = tf.squeeze(this.modelo.execute({ "hub_input/images": x }, "prediction") as tf.Tensor2D) as tf.Tensor1D;
    return tf.sqrt(tf.div(p, tf.maximum(tf.sum(p), 1e-12)));
  }
}

/** Tamanho de cada rede em MB (model.json + pesos): peso no progresso e total esperado de bytes. */
export const PESO_DOWNLOAD: Record<string, number> = { "mobilenet-v2-1.0": 14.04, "aiy-plants-v1": 5.09 };

/** Ordem fixa: é a ordem dos blocos no vetor híbrido gravado no modelo de plantas. */
export const criarExtratores = (): Extrator[] => [new ExtratorMobileNet(), new ExtratorAiy()];

/**
 * Vetor híbrido: blocos unitários concatenados e divididos por √(nº de blocos),
 * para que cada rede pese igual na similaridade de cosseno.
 */
export function vetorHibrido(extratores: readonly Extrator[], pixels: tf.Tensor3D): tf.Tensor1D {
  const blocos = extratores.map((e) => e.extrair(pixels));
  return tf.div(tf.concat(blocos), Math.sqrt(blocos.length));
}
