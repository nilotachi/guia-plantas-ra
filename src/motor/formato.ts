// =====================================================================
//  Formato do "modelo de plantas" (gerado pela ferramenta de treino)
//  modelo-plantas.json  metadados + rótulos + escalas
//  modelo-plantas.bin   N amostras × D bytes (vetores quantizados)
//  Usado pelo app e pela ferramenta de treino: os dois leem/escrevem igual.
// =====================================================================

export const VERSAO_MODELO = 2;

export interface ModeloPlantas {
  versao: typeof VERSAO_MODELO;
  criadoEm: string;
  /** extratores na ordem dos blocos do vetor (o app confere se são os mesmos) */
  extratores: { id: string; dim: number }[];
  /** códigos do catálogo + classes especiais ("fundo", "outra-planta") */
  classes: string[];
  /** vistas geradas de cada foto (recortes/espelhamentos) */
  vistas: string[];
  /** por amostra: índice em `classes` */
  rotulos: number[];
  /** por amostra e por bloco: byte × escala = valor */
  escalas: number[];
  /** nome do arquivo binário, relativo a este JSON */
  dados: string;
}

/** Fronteiras [início, fim) de cada bloco no vetor. */
export function blocos(extratores: readonly { dim: number }[]): [number, number][] {
  let ini = 0;
  return extratores.map((e) => { const r: [number, number] = [ini, ini + e.dim]; ini += e.dim; return r; });
}

/** Vetor híbrido (valores ≥ 0) → bytes, com uma escala por bloco (cada rede tem sua faixa de valores). */
export function quantizar(v: Float32Array, limites: [number, number][], destino: Uint8Array): number[] {
  return limites.map(([a, b]) => {
    let max = 0;
    for (let i = a; i < b; i++) if (v[i] > max) max = v[i];
    const esc = max / 255 || 1;
    for (let i = a; i < b; i++) destino[i] = Math.round(Math.max(0, v[i]) / esc);
    return +esc.toPrecision(7);
  });
}

/**
 * Bytes → vetores híbridos prontos para o cosseno: cada bloco volta a ter norma 1
 * (a quantização altera um pouco) e o vetor todo fica com norma 1.
 */
export function decodificar(m: ModeloPlantas, bytes: Uint8Array): Float32Array {
  const D = m.extratores.reduce((s, e) => s + e.dim, 0);
  const N = m.rotulos.length;
  if (bytes.length !== N * D) throw new Error(`modelo-plantas: esperado ${N * D} bytes, veio ${bytes.length}`);
  const lim = blocos(m.extratores), B = lim.length;
  const out = new Float32Array(N * D);
  for (let n = 0; n < N; n++) {
    lim.forEach(([a, b], k) => {
      const esc = m.escalas[n * B + k];
      let norma = 0;
      for (let i = a; i < b; i++) { const x = bytes[n * D + i] * esc; out[n * D + i] = x; norma += x * x; }
      const f = 1 / ((Math.sqrt(norma) || 1) * Math.sqrt(B));
      for (let i = a; i < b; i++) out[n * D + i] *= f;
    });
  }
  return out;
}

export const K_VIZINHOS = 7;
/** quanto maior, mais o vizinho mais parecido pesa em relação aos outros */
const NITIDEZ = 10;

/**
 * Votação dos K vizinhos mais próximos, **balanceada por classe**:
 * cada voto é dividido pelo nº de amostras da classe, para que a classe com mais fotos
 * (as plantas) não vença só por ter mais vizinhos (era o bug "janela vira planta").
 * `vizinhos` = pares [similaridade, índice da amostra]. Devolve probabilidades por classe.
 */
export function votar(vizinhos: readonly [number, number][], rotulos: ArrayLike<number>, contagem: readonly number[]): number[] {
  const votos = new Array<number>(contagem.length).fill(0);
  let soma = 0;
  for (const [s, i] of vizinhos) {
    const c = rotulos[i];
    const w = Math.exp(s * NITIDEZ) / contagem[c];
    votos[c] += w; soma += w;
  }
  return votos.map((v) => v / (soma || 1));
}

export function contarClasses(rotulos: ArrayLike<number>, nClasses: number): number[] {
  const c = new Array<number>(nClasses).fill(0);
  for (let i = 0; i < rotulos.length; i++) c[rotulos[i]]++;
  return c;
}
