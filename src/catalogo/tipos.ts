/**
 * Registro de uma espécie no catálogo.
 * O `id` é o código fixo usado também como classe no modelo de reconhecimento
 * (e, a partir da nova ferramenta de treino, como nome da pasta de fotos).
 * Nunca renomear um `id` publicado: isso desliga a planta do modelo.
 */
export interface Planta {
  /** código fixo, minúsculo, com hífens (ex.: "dracaena-trifasciata") */
  id: string;
  /** nomes populares; o primeiro é o exibido (grafia pela norma: "Espada-de-são-jorge") */
  nomes: string[];
  cientifico: string;
  /** nomes científicos antigos ainda usados */
  sinonimos: string[];
  emoji: string;
  /** cor de destaque do cartão (hex) */
  cor: string;
  rega: string;
  luz: string;
  cuidados: string;
  curiosidade: string;
  toxicidade: Toxicidade;
  /** fontes consultadas para os textos */
  fontes: Fonte[];
  /** quando o registro foi revisado (AAAA-MM) */
  revisadoEm: string;
}

export interface Toxicidade {
  caes: boolean;
  gatos: boolean;
  fonte: Fonte;
  /** ressalvas sobre a fonte (ex.: espécie listada diferente) */
  observacao?: string;
}

export interface Fonte {
  titulo: string;
  url: string;
}

/** Classes do modelo que não são plantas do catálogo. */
export const CLASSES_ESPECIAIS = ["fundo", "outra-planta"] as const;
export type ClasseEspecial = (typeof CLASSES_ESPECIAIS)[number];
