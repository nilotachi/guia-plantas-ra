/** Lado da imagem que as redes recebem. */
export const LADO = 224;

/** Fração do menor lado usada pelo app: o quadrado central onde fica a mira. */
export const FRACAO_MIRA = 0.8;

/**
 * Copia o quadrado central de `fonte` (fração `fracao` do menor lado) para `destino`, em LADO×LADO.
 * App e treino usam a mesma função, para que as fotos de referência e a câmera sejam vistas iguais.
 */
export function recortarCentro(
  fonte: CanvasImageSource, largura: number, altura: number,
  destino: CanvasRenderingContext2D, fracao = FRACAO_MIRA, espelhar = false,
): void {
  const lado = Math.min(largura, altura) * fracao;
  destino.save();
  if (espelhar) { destino.translate(LADO, 0); destino.scale(-1, 1); }
  destino.drawImage(fonte, (largura - lado) / 2, (altura - lado) / 2, lado, lado, 0, 0, LADO, LADO);
  destino.restore();
}
