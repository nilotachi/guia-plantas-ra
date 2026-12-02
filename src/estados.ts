// =====================================================================
//  Máquina de estados do app (sem nada de tela: só decide o que mostrar)
//  Cada mudança causada pela câmera exige a mesma leitura em vários quadros
//  seguidos (histerese), para a tela não "piscar".
// =====================================================================
import { ehClasseEspecial } from "./catalogo";

/** O que um quadro (já suavizado) mostra. */
export type Leitura =
  | { tipo: "nada" }                                  // fundo: não há planta na mira
  | { tipo: "desconhecida" }                          // outra-planta ou dúvida entre classes
  | { tipo: "planta"; id: string; certeza: number };  // planta do guia

export type Fase = "carregando" | "procurando" | "nao-reconhecida" | "reconhecida" | "cartao-minimizado";

export interface Estado {
  fase: Fase;
  /** planta do cartão (fases reconhecida e cartao-minimizado) */
  planta: string | null;
  /** certeza no momento do reconhecimento */
  certeza: number;
  /** o que a câmera está vendo agora, para a dica na tela durante cartao-minimizado */
  busca: "procurando" | "nao-reconhecida";
}

/** Certeza mínima (média suavizada) para um quadro contar como "planta do guia". */
export const LIMIAR_PLANTA = 0.6;
/** Certeza mínima de "fundo" para contar como "nada na mira". */
export const LIMIAR_FUNDO = 0.5;
/** Quadros seguidos (~6 por segundo) exigidos para cada mudança. */
export const QUADROS = { reconhecer: 3, desconhecida: 4, nada: 3 } as const;

/** Traduz as probabilidades por classe (média suavizada) numa leitura. */
export function interpretar(probs: readonly number[], classes: readonly string[]): Leitura {
  let melhor = 0;
  for (let i = 1; i < probs.length; i++) if (probs[i] > probs[melhor]) melhor = i;
  const c = classes[melhor];
  if (!ehClasseEspecial(c) && probs[melhor] >= LIMIAR_PLANTA) return { tipo: "planta", id: c, certeza: probs[melhor] };
  const fundo = classes.indexOf("fundo");
  if (fundo >= 0 && probs[fundo] >= LIMIAR_FUNDO) return { tipo: "nada" };
  return { tipo: "desconhecida" };
}

const chave = (l: Leitura) => (l.tipo === "planta" ? "planta:" + l.id : l.tipo);

export class MaquinaDeEstados {
  private e: Estado = { fase: "carregando", planta: null, certeza: 0, busca: "procurando" };
  private ultimaChave = "";
  private seguidos = 0;
  /** planta cujo cartão o usuário fechou: não reabre até a câmera sair dela */
  private ignorada: string | null = null;

  get estado(): Readonly<Estado> { return this.e; }

  /** Modelos carregados. */
  pronto(): void {
    if (this.e.fase === "carregando") this.mudar({ fase: "procurando" });
  }

  /** Um quadro analisado. Devolve true se o estado mudou. */
  quadro(l: Leitura): boolean {
    const k = chave(l);
    this.seguidos = k === this.ultimaChave ? this.seguidos + 1 : 1;
    this.ultimaChave = k;
    if (this.ignorada && k !== "planta:" + this.ignorada && this.seguidos >= QUADROS.nada) this.ignorada = null;

    const f = this.e.fase;
    if (f === "carregando" || f === "reconhecida") return false; // câmera congelada: nada muda

    if (l.tipo === "planta" && this.seguidos >= QUADROS.reconhecer && l.id !== this.ignorada) {
      // minimizado: a mesma planta não reabre o cartão; outra planta do guia abre
      if (f === "cartao-minimizado" && l.id === this.e.planta) return this.mudarBusca("procurando");
      return this.mudar({ fase: "reconhecida", planta: l.id, certeza: l.certeza, busca: "procurando" });
    }
    if (l.tipo === "desconhecida" && this.seguidos >= QUADROS.desconhecida) return this.irPara("nao-reconhecida");
    if (l.tipo === "nada" && this.seguidos >= QUADROS.nada) return this.irPara("procurando");
    return false;
  }

  /** Usuário abaixou o cartão: a câmera volta, o nome fica numa barra. */
  minimizar(): void {
    if (this.e.fase === "reconhecida") this.mudar({ fase: "cartao-minimizado", busca: "procurando" });
  }

  /** Usuário tocou na barra: o cartão volta. */
  expandir(): void {
    if (this.e.fase === "cartao-minimizado") this.mudar({ fase: "reconhecida" });
  }

  /** Usuário fechou o cartão (ou a barra). */
  fechar(): void {
    if (this.e.fase !== "reconhecida" && this.e.fase !== "cartao-minimizado") return;
    this.ignorada = this.e.planta;
    this.ultimaChave = "";
    this.seguidos = 0;
    this.mudar({ fase: "procurando", planta: null, certeza: 0, busca: "procurando" });
  }

  /** Fase de busca: muda a fase, ou só a dica quando o cartão está minimizado. */
  private irPara(fase: "procurando" | "nao-reconhecida"): boolean {
    if (this.e.fase === "cartao-minimizado") return this.mudarBusca(fase);
    if (this.e.fase === fase) return false;
    return this.mudar({ fase, busca: fase });
  }

  private mudarBusca(busca: Estado["busca"]): boolean {
    if (this.e.busca === busca) return false;
    return this.mudar({ busca });
  }

  private mudar(parcial: Partial<Estado>): true {
    this.e = { ...this.e, ...parcial };
    return true;
  }
}
