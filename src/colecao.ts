// =====================================================================
//  Minha coleção: plantas salvas à mão, com a data (B3, B4, B5).
//  Guardada só neste celular (localStorage); uma entrada por planta.
// =====================================================================
import { buscarPlanta } from "./catalogo";

export interface Salva { id: string; em: string }

const CHAVE = "plantas-colecao";
const ouvintes = new Set<() => void>();
/** Cópia em memória: vale também no modo privado, onde o localStorage pode falhar. */
let memoria: Salva[] | null = null;

export function lerColecao(): Salva[] {
  if (!memoria) {
    try {
      const v = JSON.parse(localStorage.getItem(CHAVE) ?? "[]") as unknown;
      memoria = Array.isArray(v) ? (v as Salva[]).filter((s) => typeof s?.id === "string" && typeof s?.em === "string") : [];
    } catch { memoria = []; }
  }
  // ignora plantas que saíram do catálogo
  return memoria.filter((s) => buscarPlanta(s.id));
}

function gravar(c: Salva[]): void {
  memoria = c;
  try { localStorage.setItem(CHAVE, JSON.stringify(c)); } catch { /* modo privado: fica só nesta sessão */ }
  ouvintes.forEach((f) => f());
}

export const salva = (id: string): Salva | undefined => lerColecao().find((s) => s.id === id);

/** Salva ou remove a planta. Devolve true se ela ficou na coleção. */
export function alternarSalva(id: string): boolean {
  const c = lerColecao();
  if (c.some((s) => s.id === id)) { gravar(c.filter((s) => s.id !== id)); return false; }
  gravar([{ id, em: new Date().toISOString() }, ...c]);
  return true;
}

export function limparColecao(): void { gravar([]); }

export function aoMudarColecao(f: () => void): void { ouvintes.add(f); }

export const dataCurta = (iso: string): string =>
  new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "numeric" });
