// =====================================================================
//  Navegação (itens 12, 13 e 14): Início · Identificar · Minha coleção,
//  com Guia completo, detalhe da planta e Configurações a partir do Início.
//  Telas por endereço: #/inicio, #/identificar, #/colecao, #/guia,
//  #/planta/<id>, #/config. A câmera (main.ts) liga e desliga pela rota.
// =====================================================================
import { CATALOGO, buscarPlanta, textoPets, type Planta } from "./catalogo";
import { aoMudarColecao, alternarSalva, dataCurta, lerColecao, limparColecao, salva } from "./colecao";

const $ = <T extends HTMLElement = HTMLElement>(id: string): T => {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Elemento #${id} não encontrado`);
  return el as T;
};

// ---------------------------------------------------------------------
//  Peças de planta (também usadas na ficha da câmera)
// ---------------------------------------------------------------------
export function chipPets(el: HTMLElement, p: Planta): void {
  const { texto, toxica } = textoPets(p.toxicidade);
  el.textContent = (toxica ? "⚠️ " : "✅ ") + texto;
  el.className = "chip " + (toxica ? "chip-alerta" : "chip-ok");
}

/** "Também chamada de…" e nomes científicos antigos ("" se não houver). */
export function textoOutrosNomes(p: Planta): string {
  return [
    p.nomes.length > 1 ? "Também chamada de " + p.nomes.slice(1).join(", ") + "." : "",
    p.sinonimos.length ? "Nome científico antigo: " + p.sinonimos.join(", ") + "." : "",
  ].filter(Boolean).join(" ");
}

export function itensFontes(p: Planta): HTMLLIElement[] {
  return [p.toxicidade.fonte, ...p.fontes].map((f) => {
    const li = document.createElement("li");
    const a = document.createElement("a");
    a.href = f.url; a.target = "_blank"; a.rel = "noopener"; a.textContent = f.titulo;
    li.append(a);
    return li;
  });
}

// ---------------------------------------------------------------------
//  Aviso curto (feedback das ações)
// ---------------------------------------------------------------------
let tAviso = 0;
export function avisar(texto: string): void {
  const a = $("aviso");
  a.textContent = texto;
  a.classList.remove("hidden");
  clearTimeout(tAviso);
  tAviso = window.setTimeout(() => a.classList.add("hidden"), 2200);
}

/** Salva ou remove e avisa. Devolve true se a planta ficou na coleção. */
export function salvarComAviso(id: string): boolean {
  const nome = buscarPlanta(id)?.nomes[0] ?? "A planta";
  const ficou = alternarSalva(id);
  avisar(ficou ? `${nome} foi para a sua coleção` : `${nome} saiu da coleção`);
  return ficou;
}

// ---------------------------------------------------------------------
//  Barra do navegador: preta na câmera (com a ficha pequena); senão, o fundo da tela
// ---------------------------------------------------------------------
export function corDaBarra(): void {
  const naCamera = document.body.classList.contains("modo-camera");
  const fichaCheia = document.getElementById("cartao")?.classList.contains("expandida");
  const fundo = getComputedStyle(fichaCheia ? $("cartao") : document.body).backgroundColor;
  const cor = naCamera && !fichaCheia ? "#000000" : fundo;
  document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]').forEach((m) => (m.content = cor));
}

// ---------------------------------------------------------------------
//  Tema: Sistema / Claro / Escuro (Configurações)
// ---------------------------------------------------------------------
const CHAVE_TEMA = "plantas-tema";
const escuroDoSistema = matchMedia("(prefers-color-scheme: dark)");

function aplicarTema(t: string, guardar = true): void {
  if (t === "light" || t === "dark") document.documentElement.dataset.theme = t;
  else delete document.documentElement.dataset.theme;
  if (guardar) try { localStorage.setItem(CHAVE_TEMA, t); } catch { /* sem armazenamento */ }
  corDaBarra();
}

// ---------------------------------------------------------------------
//  Rotas
// ---------------------------------------------------------------------
type Tela = "inicio" | "identificar" | "colecao" | "config" | "guia" | "planta";
type Area = "inicio" | "identificar" | "colecao";
const TELAS: readonly Tela[] = ["inicio", "identificar", "colecao", "config", "guia", "planta"];

/** Área da barra inferior marcada em cada tela. */
let areaAtual: Area = "inicio";
/** Para onde o "Voltar" do detalhe leva. */
let voltarPara = "#/inicio";
let ligarCamera: (ligar: boolean) => void = () => {};

function lerRota(): { tela: Tela; id?: string } {
  const [, nome = "inicio", id] = location.hash.split("/");
  const tela = (TELAS as readonly string[]).includes(nome) ? (nome as Tela) : "inicio";
  return { tela, id: id && decodeURIComponent(id) };
}

function mostrar(): void {
  const { tela, id } = lerRota();
  if (tela === "planta" && !(id && buscarPlanta(id))) { location.replace("#/inicio"); return; }

  if (tela === "inicio" || tela === "identificar" || tela === "colecao") areaAtual = tela;
  if (tela === "config" || tela === "guia") areaAtual = "inicio"; // pertencem ao Início

  document.querySelectorAll<HTMLElement>(".tela").forEach((s) => s.classList.toggle("ativa", s.dataset.tela === tela));
  document.querySelectorAll<HTMLAnchorElement>("#nav a").forEach((a) => {
    if (a.dataset.area === areaAtual) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  });

  // Câmera imersiva: sem barra inferior; liga ao entrar e desliga ao sair (item 13)
  const naCamera = tela === "identificar";
  $("nav").classList.toggle("hidden", naCamera);
  document.body.classList.toggle("modo-camera", naCamera);
  ligarCamera(naCamera);
  corDaBarra();

  if (tela === "inicio") desenharInicio();
  if (tela === "colecao") desenharColecao();
  if (tela === "config") desenharConfig();
  if (tela === "guia") desenharGuia();
  if (tela === "planta" && id) desenharDetalhe(id);
  window.scrollTo(0, 0);
}

/** Liga um link de planta à origem, para o "Voltar" do detalhe. */
function deOrigem(a: HTMLAnchorElement, origem: string, area: Area): void {
  a.addEventListener("click", () => { voltarPara = origem; areaAtual = area; });
}

// ---------------------------------------------------------------------
//  Peças das listas
// ---------------------------------------------------------------------
function halo(el: HTMLElement, p: Planta): void { el.textContent = p.emoji; }

function itemPlanta(p: Planta, detalhe: string, origem: string, area: Area): HTMLLIElement {
  const li = document.createElement("li");
  const a = document.createElement("a");
  a.className = "item-planta";
  a.href = `#/planta/${p.id}`;
  deOrigem(a, origem, area);
  a.innerHTML =
    `<span class="halo" aria-hidden="true"></span>` +
    `<span class="item-texto"><b class="titulo-editorial"></b><small></small></span>` +
    `<span class="seta" aria-hidden="true">›</span>`;
  halo(a.querySelector(".halo")!, p);
  a.querySelector("b")!.textContent = p.nomes[0];
  a.querySelector("small")!.textContent = detalhe;
  li.append(a);
  return li;
}

/** Cartão do guia: a planta como figurinha, o nome e um selo se já está na coleção. */
function vasinho(p: Planta, origem: string): HTMLLIElement {
  const li = document.createElement("li");
  const a = document.createElement("a");
  a.className = "vasinho";
  a.href = `#/planta/${p.id}`;
  deOrigem(a, origem, "inicio");
  const naColecao = !!salva(p.id);
  a.innerHTML = `<span class="vasinho-planta" aria-hidden="true"></span><b class="titulo-editorial"></b><small></small>`;
  a.querySelector(".vasinho-planta")!.textContent = p.emoji;
  a.querySelector("b")!.textContent = p.nomes[0];
  const s = a.querySelector("small")!;
  s.textContent = naColecao ? "✓ Na coleção" : p.cientifico;
  s.className = naColecao ? "vasinho-selo" : "cientifico";
  li.append(a);
  return li;
}

function linhas(el: HTMLElement, p: Planta): void {
  el.replaceChildren();
  for (const [ico, rotulo, valor] of [["💧", "REGA", p.rega], ["☀️", "LUZ", p.luz]] as const) {
    const d = document.createElement("div");
    d.className = "linha";
    d.innerHTML = `<span class="ico" aria-hidden="true">${ico}</span><div><small></small><b></b></div>`;
    d.querySelector("small")!.textContent = rotulo;
    d.querySelector("b")!.textContent = valor;
    el.append(d);
  }
}

// ---------------------------------------------------------------------
//  Telas
// ---------------------------------------------------------------------
function saudacao(): string {
  const h = new Date().getHours();
  if (h >= 5 && h < 12) return "☀️ Bom dia";
  if (h >= 12 && h < 18) return "🌤️ Boa tarde";
  return "🌙 Boa noite";
}

/** Planta do "Você sabia?": muda uma vez por dia. */
function plantaDoDia(): Planta {
  const dia = Math.floor(Date.now() / 86_400_000);
  return CATALOGO[dia % CATALOGO.length];
}

/** Quantas plantas cabem na prateleira do Início antes do "Ver todas". */
const MAX_PRATELEIRA = 8;

function desenharInicio(): void {
  $("saudacao").textContent = saudacao();
  const p = plantaDoDia();
  $("dica-nome").textContent = p.nomes[0];
  $("dica-texto").textContent = p.curiosidade;
  const dica = $<HTMLAnchorElement>("dica-dia");
  dica.href = `#/planta/${p.id}`;
  dica.onclick = () => { voltarPara = "#/inicio"; areaAtual = "inicio"; };

  $("ver-todas").textContent = `Ver todas (${CATALOGO.length})`;
  const itens = CATALOGO.slice(0, MAX_PRATELEIRA).map((q) => vasinho(q, "#/inicio"));
  if (CATALOGO.length > MAX_PRATELEIRA) {
    const li = document.createElement("li");
    li.innerHTML = `<a class="vasinho vasinho-mais" href="#/guia"><span class="vasinho-mais-n"></span><b>Ver todas</b></a>`;
    li.querySelector(".vasinho-mais-n")!.textContent = `+${CATALOGO.length - MAX_PRATELEIRA}`;
    itens.push(li);
  }
  $("lista-guia").replaceChildren(...itens);
}

/** Sem diferença de maiúsculas nem acentos: "orquidea" acha "Orquídea". */
const normal = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLocaleLowerCase("pt-BR");

function desenharGuia(): void {
  const termo = normal($<HTMLInputElement>("busca-guia").value.trim());
  const lista = CATALOGO.filter((p) => !termo || [...p.nomes, p.cientifico].some((n) => normal(n).includes(termo)));
  $("guia-vazio").classList.toggle("hidden", lista.length > 0);
  $("guia-contagem").textContent = termo ? `${lista.length} de ${CATALOGO.length}` : `${CATALOGO.length} espécies`;
  $("lista-guia-completa").replaceChildren(...lista.map((p) => vasinho(p, "#/guia")));
}

function desenharColecao(): void {
  const c = lerColecao();
  $("colecao-vazia").classList.toggle("hidden", c.length > 0);
  $("lista-colecao").replaceChildren(
    ...c.map((s) => itemPlanta(buscarPlanta(s.id)!, "Salva em " + dataCurta(s.em), "#/colecao", "colecao")),
  );
}

function desenharDetalhe(id: string): void {
  const p = buscarPlanta(id)!;
  $<HTMLAnchorElement>("p-voltar").href = voltarPara;
  halo($("p-emoji"), p);
  $("p-nome").textContent = p.nomes[0];
  $("p-cientifico").textContent = p.cientifico;
  chipPets($("p-pets"), p);
  linhas($("p-linhas"), p);
  $("p-cuidados").textContent = p.cuidados;
  $("p-curiosidade").textContent = p.curiosidade;
  $("p-outros-nomes").textContent = textoOutrosNomes(p);
  $("p-pets-obs").textContent = p.toxicidade.observacao ?? "";
  $("p-fontes").replaceChildren(...itensFontes(p));
  const s = salva(id);
  $("p-data").textContent = s ? "Na sua coleção desde " + dataCurta(s.em) : "";
  const btn = $("p-salvar");
  btn.textContent = s ? "Remover da coleção" : "Salvar na coleção";
  btn.className = "btn " + (s ? "btn-contorno" : "btn-primario");
}

function desenharConfig(): void {
  const atual = document.documentElement.dataset.theme ?? "sistema";
  document.querySelectorAll<HTMLInputElement>('input[name="tema"]').forEach((r) => (r.checked = r.value === atual));
  const n = lerColecao().length;
  $("qtd-colecao").textContent = n === 1 ? "1 planta" : `${n} plantas`;
  $<HTMLButtonElement>("limpar-colecao").disabled = n === 0;
}

function atualizarBadge(): void {
  const n = lerColecao().length;
  const b = $("badge-colecao");
  b.textContent = String(n);
  b.classList.toggle("hidden", n === 0);
  b.setAttribute("aria-label", `${n} na coleção`);
}

// ---------------------------------------------------------------------
//  Início
// ---------------------------------------------------------------------
export function iniciarNavegacao(opcoes: { camera: (ligar: boolean) => void }): void {
  ligarCamera = opcoes.camera;

  try { aplicarTema(localStorage.getItem(CHAVE_TEMA) ?? "sistema", false); } catch { aplicarTema("sistema", false); }
  escuroDoSistema.addEventListener("change", corDaBarra);
  document.querySelectorAll<HTMLInputElement>('input[name="tema"]').forEach((r) =>
    r.addEventListener("change", () => aplicarTema(r.value)),
  );

  $("p-salvar").addEventListener("click", () => {
    const { id } = lerRota();
    if (id) { salvarComAviso(id); desenharDetalhe(id); }
  });
  $("busca-guia").addEventListener("input", desenharGuia);
  $("limpar-colecao").addEventListener("click", () => {
    if (!confirm("Apagar todas as plantas da sua coleção?")) return;
    limparColecao();
    desenharConfig();
    avisar("Coleção apagada");
  });

  aoMudarColecao(atualizarBadge);
  atualizarBadge();
  window.addEventListener("hashchange", mostrar);
  mostrar();
}
