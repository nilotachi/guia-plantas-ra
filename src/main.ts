// =====================================================================
//  Guia de Plantas RA - reconhecimento de plantas com IA no navegador
//  Câmera ao vivo + motor híbrido (AIY Plants + MobileNet, TensorFlow.js)
//  + máquina de estados (src/estados.ts) + ficha da planta.
//  Telas e rotas: src/navegacao.ts. A câmera só fica ligada em #/identificar.
// =====================================================================
// o estilo vem por <link> no index.html (carrega antes do HTML aparecer)
import * as tf from "@tensorflow/tfjs-core";
import { Motor, recortarCentro } from "./motor";
import { CATALOGO, buscarPlanta, validarCatalogo, type Planta } from "./catalogo";
import { LIMIAR_PLANTA, MaquinaDeEstados, interpretar, type Estado } from "./estados";
import { salva } from "./colecao";
import { chipPets, corDaBarra, iniciarNavegacao, itensFontes, salvarComAviso, textoOutrosNomes } from "./navegacao";

const $ = <T extends HTMLElement = HTMLElement>(id: string): T => {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Elemento #${id} não encontrado`);
  return el as T;
};
const url = (caminho: string) => import.meta.env.BASE_URL + caminho;

let video = $<HTMLVideoElement>("camera"); // trocado por um novo a cada entrada (ver ligarCamera)
const recorte = $<HTMLCanvasElement>("recorte");
const ctxRecorte = recorte.getContext("2d", { willReadFrequently: true })!;
const congelado = $<HTMLCanvasElement>("congelado");

const SUAVIZACAO = 0.6; // média móvel entre quadros
const INTERVALO_MS = 120; // pausa entre análises (bateria)

/**
 * Selo de confiança da ficha. A "certeza" é a média suavizada dos votos do kNN
 * (não uma probabilidade calibrada), e a ficha só abre a partir de LIMIAR_PLANTA.
 * Por isso há só duas faixas: "Provável" (LIMIAR_PLANTA até CERTEZA_ALTA) e "Alta".
 */
const CERTEZA_ALTA = 0.8;
if (CERTEZA_ALTA <= LIMIAR_PLANTA) console.warn("CERTEZA_ALTA deveria ser maior que LIMIAR_PLANTA");
const SELO = { alta: "Alta", provavel: "Média" } as const;

let maquina = new MaquinaDeEstados();
let motor: Motor | null = null;
let media: number[] | null = null;
let erroIa: string | null = null;

// =====================================================================
//  Carregamento da IA (em segundo plano; o andamento aparece no convite do Início)
// =====================================================================
function statusIa(texto: string, estado: "carregando" | "pronta" | "erro"): void {
  $("ia-status").textContent = texto;
  $("ia-pilula").dataset.estado = estado;
}

function mostrarProgresso(f: number): void {
  const pct = Math.round(f * 100);
  $("progresso-ia-barra").style.width = pct + "%";
  $("status-inicial").textContent = f < 0.88 ? `Carregando a IA… ${pct}%` : "Preparando a IA…";
}

async function carregarIa(): Promise<void> {
  try {
    const m = await Motor.carregar(url("modelos/"), mostrarProgresso);
    const erros = validarCatalogo(m.classes);
    if (erros.length) throw new Error("Catálogo inconsistente: " + erros.join("; "));
    motor = m;
    $("progresso-ia-barra").style.width = "100%";
    $("status-inicial").textContent = `IA pronta · ${CATALOGO.length} plantas no guia`;
    statusIa(offlinePronto ? "Funciona sem internet" : "IA pronta", "pronta");
    maquina.pronto();
  } catch (e) {
    console.error(e);
    erroIa = "Erro ao carregar a IA: " + (e instanceof Error ? e.message : String(e));
    $("progresso-ia").classList.add("hidden");
    $("status-inicial").textContent = "A IA não carregou. Dá para ver o guia, mas não reconhecer plantas.";
    statusIa("A IA não carregou", "erro");
  }
  desenhar();
  const btn = $<HTMLButtonElement>("btn-comecar");
  btn.disabled = false;
}

// =====================================================================
//  Abertura: "Começar" pede a câmera (uma vez) e entra no app
// =====================================================================
let iniciado = false;

async function comecar(): Promise<void> {
  const btn = $<HTMLButtonElement>("btn-comecar");
  btn.disabled = true;
  $("status-inicial").textContent = "Pedindo acesso à câmera…";
  try { await obterFluxo(); }
  catch (e) { console.warn("Câmera:", e); } // segue sem câmera; Identificar explica e tenta de novo
  iniciado = true;
  const tela = $("tela-inicial");
  tela.classList.add("saindo");
  const esconder = () => tela.classList.add("hidden");
  tela.addEventListener("transitionend", esconder, { once: true });
  setTimeout(esconder, 600); // garante, se a transição não rodar
  corDaBarra();
  if (naCamera) void ligarCamera(); // o app abriu direto em #/identificar
}

// =====================================================================
//  Ficha: preenche, tela cheia (Minimizar/Fechar) e Salvar
// =====================================================================
let plantaDaFicha: string | null = null;

function preencherFicha(p: Planta): void {
  const nome = p.nomes[0];
  $("c-emoji").textContent = p.emoji;
  $("c-nome").textContent = nome;
  $("c-cientifico").textContent = p.cientifico;
  $("c-rega").textContent = p.rega;
  $("c-luz").textContent = p.luz;
  chipPets($("c-pets"), p);
  $("c-cuidados").textContent = p.cuidados;
  $("c-curiosidade").textContent = p.curiosidade;
  $("c-outros-nomes").textContent = textoOutrosNomes(p);
  $("c-pets-obs").textContent = p.toxicidade.observacao ?? "";
  $("c-fontes").replaceChildren(...itensFontes(p));

  $("etiqueta-emoji").textContent = p.emoji;
  $("etiqueta-nome").textContent = nome;
  $("bp-emoji").textContent = p.emoji;
  $("bp-nome").textContent = nome;
  desenharBotaoSalvar();
}

function desenharBotaoSalvar(): void {
  if (!plantaDaFicha && !maquina.estado.planta) return;
  const id = plantaDaFicha ?? maquina.estado.planta!;
  const s = salva(id);
  const btn = $("c-salvar");
  btn.textContent = s ? "✓ Na sua coleção" : "Salvar na coleção";
  btn.className = "btn " + (s ? "btn-contorno" : "btn-primario");
}

/** "Ver todos os cuidados" abre a ficha em tela cheia, por cima da câmera (B6, B10, B15). */
function telaCheia(abrir: boolean): void {
  const cartao = $("cartao");
  if (cartao.classList.contains("expandida") === abrir) return;
  cartao.classList.toggle("expandida", abrir);
  $("c-mais").hidden = !abrir;
  $("c-detalhes").setAttribute("aria-expanded", String(abrir));
  $("c-corpo").scrollTop = 0;
  corDaBarra();
}

/** Reinicia a animação de entrada de um elemento que acabou de aparecer. */
function animarEntrada(el: HTMLElement): void {
  el.classList.add("hidden"); void el.offsetWidth; el.classList.remove("hidden");
}

/** Copia o quadro atual da câmera (com o mesmo enquadramento "cover" do vídeo). */
function congelarCamera(): void {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const W = Math.round(innerWidth * dpr), H = Math.round(innerHeight * dpr);
  congelado.width = W; congelado.height = H;
  const vw = video.videoWidth, vh = video.videoHeight;
  if (vw && vh) {
    const esc = Math.max(W / vw, H / vh);
    const w = W / esc, h = H / esc;
    congelado.getContext("2d")!.drawImage(video, (vw - w) / 2, (vh - h) / 2, w, h, 0, 0, W, H);
  }
}

// =====================================================================
//  Tela da câmera: desenha o estado atual
// =====================================================================
const DICAS: Record<string, [string, string]> = {
  procurando: ["Aponte para uma planta", "Deixe a planta dentro da mira"],
  "nao-reconhecida": ["Planta não reconhecida", "Ela ainda não está no guia, ou tente outro ângulo"],
};

let faseAnterior: Estado["fase"] | null = null;

function desenhar(): void {
  const e = maquina.estado;
  const hud = $("hud");
  hud.dataset.fase = e.fase;
  hud.dataset.busca = e.busca;

  const cartaoAberto = e.fase === "reconhecida";
  const minimizado = e.fase === "cartao-minimizado";
  const planta = e.planta ? buscarPlanta(e.planta) : undefined;

  if (planta && plantaDaFicha !== planta.id) { plantaDaFicha = planta.id; preencherFicha(planta); }

  // câmera congelada e escurecida só com a ficha aberta
  if (cartaoAberto && faseAnterior !== "reconhecida") {
    congelarCamera();
    animarEntrada($("cartao"));
    animarEntrada($("etiqueta"));
    navigator.vibrate?.(40);
  }
  if (!cartaoAberto && faseAnterior === "reconhecida") media = null; // não reaproveitar quadros antigos
  if (!cartaoAberto) telaCheia(false);
  congelado.classList.toggle("hidden", !cartaoAberto);
  $("escurecer").classList.toggle("hidden", !cartaoAberto);
  $("cartao").classList.toggle("hidden", !cartaoAberto);
  $("etiqueta").classList.toggle("hidden", !cartaoAberto);
  $("mira").classList.toggle("travada", cartaoAberto);
  if (minimizado && faseAnterior !== "cartao-minimizado") animarEntrada($("barra-planta"));
  $("barra-planta").classList.toggle("hidden", !minimizado);

  if (cartaoAberto) {
    const nivel = e.certeza >= CERTEZA_ALTA ? "alta" : "provavel";
    $("c-selo").dataset.nivel = nivel;
    $("c-selo-texto").textContent = SELO[nivel];
  }

  // dica abaixo da mira
  const dica = $("dica");
  dica.classList.toggle("hidden", cartaoAberto);
  const erro = erroCamera ?? erroIa;
  if (erro) hud.dataset.erro = ""; else delete hud.dataset.erro;
  if (erroCamera) {
    $("dica-titulo").textContent = "Não foi possível abrir a câmera";
    $("dica-sub").textContent = erroCamera;
  } else if (primeiraAbertura) {
    $("dica-titulo").textContent = "Abrindo a câmera…";
    $("dica-sub").textContent = "";
  } else if (erroIa) {
    $("dica-titulo").textContent = "A IA não carregou";
    $("dica-sub").textContent = erroIa;
  } else if (e.fase !== "carregando") {
    const [titulo, sub] = DICAS[minimizado ? e.busca : e.fase] ?? DICAS.procurando;
    $("dica-titulo").textContent = titulo;
    $("dica-sub").textContent = sub;
  } else {
    $("dica-titulo").textContent = $("ia-status").textContent ?? "Carregando a IA…";
    $("dica-sub").textContent = "A câmera já funciona; o reconhecimento começa em instantes";
  }
  $("topo-texto").textContent = e.fase === "carregando" ? "Carregando IA" : cartaoAberto ? "Câmera pausada" : "IA ativa";
  $("fps").classList.toggle("hidden", cartaoAberto || e.fase === "carregando" || !cameraPronta);
  faseAnterior = e.fase;
}

// =====================================================================
//  Ficha: botões e gesto de arrastar para baixo
// =====================================================================
function ligarFicha(): void {
  $("c-minimizar").addEventListener("click", () => { maquina.minimizar(); desenhar(); });
  $("c-fechar").addEventListener("click", () => { maquina.fechar(); desenhar(); });
  $("bp-abrir").addEventListener("click", () => { maquina.expandir(); desenhar(); });
  $("bp-fechar").addEventListener("click", () => { maquina.fechar(); desenhar(); });
  $("escurecer").addEventListener("click", () => { maquina.minimizar(); desenhar(); });
  $("c-detalhes").addEventListener("click", () => telaCheia(true));
  $("c-reduzir").addEventListener("click", () => telaCheia(false)); // tela cheia → ficha pequena, na câmera
  // "Fechar" da tela cheia é um link para #/inicio: a rota desliga a câmera
  $("c-salvar").addEventListener("click", () => {
    if (plantaDaFicha) { salvarComAviso(plantaDaFicha); desenharBotaoSalvar(); }
  });

  // arrastar o topo da ficha pequena para baixo = minimizar
  const cartao = $("cartao");
  let inicioY: number | null = null, dy = 0;
  const alvo = (t: EventTarget | null) =>
    !cartao.classList.contains("expandida") &&
    t instanceof Element && !t.closest("button, a") && !!t.closest("#c-puxador, #c-topo");
  cartao.addEventListener("pointerdown", (ev) => {
    if (!alvo(ev.target)) return;
    inicioY = ev.clientY; dy = 0;
    cartao.setPointerCapture(ev.pointerId);
    cartao.classList.add("arrastando");
  });
  cartao.addEventListener("pointermove", (ev) => {
    if (inicioY === null) return;
    dy = Math.max(0, ev.clientY - inicioY);
    cartao.style.transform = `translateY(${dy}px)`;
  });
  const soltar = () => {
    if (inicioY === null) return;
    inicioY = null;
    cartao.classList.remove("arrastando");
    cartao.style.transform = "";
    if (dy > 70) { maquina.minimizar(); desenhar(); }
  };
  cartao.addEventListener("pointerup", soltar);
  cartao.addEventListener("pointercancel", soltar);
}

// =====================================================================
//  Loop de reconhecimento (só roda com a câmera ligada)
// =====================================================================
let ultimo = performance.now();
let rodando = false;

async function analisarQuadro(m: Motor): Promise<void> {
  recortarCentro(video, video.videoWidth, video.videoHeight, ctxRecorte);
  const probs = await m.classificar(recorte);
  media = media ? media.map((v, i) => SUAVIZACAO * v + (1 - SUAVIZACAO) * probs[i]) : probs;
  if (maquina.quadro(interpretar(media, m.classes))) desenhar();

  const agora = performance.now();
  $("fps").textContent = Math.round(1000 / (agora - ultimo)) + " análises/s";
  ultimo = agora;
}

async function loop(): Promise<void> {
  if (!cameraPronta) { rodando = false; return; } // câmera desligada: o loop para (bateria)
  rodando = true;
  // com a ficha aberta a câmera está congelada: não analisa (economiza bateria)
  if (motor && video.readyState >= 2 && maquina.estado.fase !== "reconhecida") {
    try { await analisarQuadro(motor); } catch (e) { console.error(e); }
  } else {
    ultimo = performance.now();
  }
  await tf.nextFrame();
  setTimeout(loop, INTERVALO_MS);
}

// =====================================================================
//  Câmera: liga ao entrar em #/identificar e desliga ao sair (item 13)
// =====================================================================
let fluxo: MediaStream | null = null;
let cameraPronta = false;
/** Só na primeira vez que o vídeo recebe a câmera aparece "Abrindo a câmera…". */
let primeiraAbertura = false;
let erroCamera: string | null = null;
/** Cada abertura ganha um número; uma abertura antiga que termina depois de sair é descartada. */
let pedido = 0;
let jaMostrou = false;


/**
 * Espera o vídeo exibir alguns quadros antes de mostrá-lo.
 * No iPhone (Safari e Chrome) os primeiros quadros aparecem pequenos, no tamanho
 * original da câmera, e só depois ocupam a tela.
 */
function quadrosProntos(v: HTMLVideoElement, quadros = 6, limiteMs = 1500): Promise<void> {
  return new Promise((pronto) => {
    let feito = false;
    const fim = () => { if (!feito) { feito = true; requestAnimationFrame(() => pronto()); } };
    setTimeout(fim, limiteMs);
    if ("requestVideoFrameCallback" in v) {
      let n = 0;
      const cb = () => (++n >= quadros ? fim() : v.requestVideoFrameCallback(cb));
      v.requestVideoFrameCallback(cb);
    } else {
      setTimeout(fim, 400);
    }
  });
}

/**
 * A câmera é pedida uma vez (no "Começar") e reaproveitada: sair de Identificar só
 * pausa o vídeo e desativa a faixa (sem imagem, sem análise). Assim o celular não
 * pede permissão de novo a cada entrada. Se o sistema encerrar a faixa (app em
 * segundo plano, outra câmera), ela é pedida de novo na próxima entrada.
 */
async function obterFluxo(): Promise<MediaStream> {
  if (fluxo?.getVideoTracks().some((t) => t.readyState === "live")) return fluxo;
  const s = await navigator.mediaDevices.getUserMedia({
    audio: false,
    video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } },
  });
  fluxo = s;
  s.getVideoTracks().forEach((t) => t.addEventListener("ended", () => { if (fluxo === s) fluxo = null; }));
  if (!naCamera) s.getTracks().forEach((t) => (t.enabled = false)); // pedida na abertura: fica em espera
  return s;
}

async function ligarCamera(): Promise<void> {
  if (!iniciado) return; // a abertura ainda está na frente; "Começar" liga
  const meu = ++pedido;
  clearTimeout(liberarTimer);
  erroCamera = null;
  try {
    const s = await obterFluxo();
    if (meu !== pedido) return;
    s.getTracks().forEach((t) => (t.enabled = true));
    // No Safari do iOS, ligar a câmera de novo no MESMO <video> deixa a imagem presa
    // no tamanho original (pequena, no meio da tela) até recarregar a página. Só a
    // primeira ligação num <video> novo sai certa. Por isso cada entrada usa um
    // <video> novo, escondido até mostrar alguns quadros.
    const primeira = !jaMostrou;
    if (!primeira) {
      const novo = video.cloneNode(false) as HTMLVideoElement;
      video.replaceWith(novo);
      video = novo;
    }
    video.classList.add("esperando");
    if (primeira) { primeiraAbertura = true; desenhar(); }
    video.srcObject = s;
    await video.play();
    await quadrosProntos(video, primeira ? 6 : 3, primeira ? 1500 : 700);
    if (meu !== pedido) return;
    jaMostrou = true;
    video.classList.remove("esperando");
    primeiraAbertura = false;
    cameraPronta = true;
    desenhar();
    if (!rodando) void loop();
  } catch (e) {
    if (meu !== pedido) return;
    console.error(e);
    primeiraAbertura = false;
    erroCamera = "Permita o acesso à câmera nas configurações do navegador e abra Identificar de novo.";
    desenhar();
  }
}

/** Fora de Identificar por mais que isso, a câmera é liberada de vez (poupa bateria). */
const LIBERAR_CAMERA_MS = 10 * 60 * 1000;
let liberarTimer = 0;

function desligarCamera(): void {
  pedido++;
  video.pause();
  video.srcObject = null; // solta o vídeo: nada é decodificado nem desenhado fora da câmera
  fluxo?.getTracks().forEach((t) => (t.enabled = false)); // sem imagem; a permissão continua valendo
  clearTimeout(liberarTimer);
  liberarTimer = window.setTimeout(() => {
    if (naCamera) return;
    fluxo?.getTracks().forEach((t) => t.stop());
    fluxo = null;
  }, LIBERAR_CAMERA_MS);
  primeiraAbertura = false;
  cameraPronta = false;
  // Recomeça do zero: ao voltar, a mesma planta pode abrir a ficha de novo
  // (fechar() a ignoraria até a câmera ver outra coisa).
  maquina = new MaquinaDeEstados();
  if (motor) maquina.pronto();
  media = null;
  telaCheia(false);
  desenhar();
}

let naCamera = false;
function camera(ligar: boolean): void {
  if (ligar === naCamera) return;
  naCamera = ligar;
  if (ligar) void ligarCamera(); else desligarCamera();
}

// =====================================================================
//  Funciona sem internet (PWA): só no build publicado
// =====================================================================
let offlinePronto = false;
function registrarOffline(): void {
  const info = $("info-offline");
  if (!import.meta.env.PROD || !("serviceWorker" in navigator)) { info.textContent = "Só no app publicado"; return; }
  info.textContent = "Preparando…";
  navigator.serviceWorker.register(url("sw.js")).catch((e) => console.warn("Service Worker:", e));
  navigator.serviceWorker.ready.then(() => {
    offlinePronto = true;
    info.textContent = "Pronto";
    if (motor) statusIa("Funciona sem internet", "pronta");
  }).catch(() => {});
}

// =====================================================================
//  Inicialização: abertura carrega a IA; telas e câmera pela rota
// =====================================================================
console.info(CATALOGO.length + " plantas no guia");
ligarFicha();
$("btn-comecar").addEventListener("click", () => void comecar());
registrarOffline();
iniciarNavegacao({ camera });
void carregarIa();
