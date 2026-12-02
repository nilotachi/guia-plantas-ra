import dados from "./plantas.json";
import { CLASSES_ESPECIAIS, type ClasseEspecial, type Planta } from "./tipos";

export type { Planta } from "./tipos";

// A atribuição tipada faz o TypeScript conferir cada registro do JSON no build.
const lista: Planta[] = dados;
export const CATALOGO: readonly Planta[] = lista;

const porId = new Map(CATALOGO.map((p) => [p.id, p]));

export const buscarPlanta = (id: string): Planta | undefined => porId.get(id);
export const ehClasseEspecial = (classe: string): classe is ClasseEspecial =>
  (CLASSES_ESPECIAIS as readonly string[]).includes(classe);

/** Texto curto do selo de toxicidade. */
export function textoPets(t: Planta["toxicidade"]): { texto: string; toxica: boolean } {
  if (t.caes && t.gatos) return { texto: "Tóxica p/ cães e gatos", toxica: true };
  if (t.caes) return { texto: "Tóxica p/ cães", toxica: true };
  if (t.gatos) return { texto: "Tóxica p/ gatos", toxica: true };
  return { texto: "Segura p/ cães e gatos", toxica: false };
}

/**
 * Confere o catálogo e a ligação com as classes do modelo.
 * Devolve a lista de problemas (vazia se estiver tudo certo).
 */
export function validarCatalogo(classesDoModelo: readonly string[] = []): string[] {
  const erros: string[] = [];
  const vistos = new Set<string>();
  for (const p of CATALOGO) {
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(p.id)) erros.push(`id inválido: "${p.id}"`);
    if (vistos.has(p.id)) erros.push(`id repetido: "${p.id}"`);
    vistos.add(p.id);
    if (ehClasseEspecial(p.id)) erros.push(`id reservado: "${p.id}"`);
    if (p.nomes.length === 0) erros.push(`${p.id}: sem nome popular`);
    if (!/^#[0-9a-f]{6}$/i.test(p.cor)) erros.push(`${p.id}: cor inválida "${p.cor}"`);
    if (!/^\d{4}-\d{2}$/.test(p.revisadoEm)) erros.push(`${p.id}: revisadoEm deve ser AAAA-MM`);
  }
  for (const c of classesDoModelo)
    if (!ehClasseEspecial(c) && !porId.has(c)) erros.push(`classe do modelo sem planta no catálogo: "${c}"`);
  return erros;
}
