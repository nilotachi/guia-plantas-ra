// =====================================================================
//  Guia de Plantas RA - reconhecimento de plantas com IA no navegador
//  Câmera ao vivo + motor híbrido (AIY Plants + MobileNet, TensorFlow.js)
//  + máquina de estados (src/estados.ts) + cartão da planta
// =====================================================================
import "./estilo.css";
import * as tf from "@tensorflow/tfjs-core";
import { Motor, recortarCentro } from "./motor";
import { CATALOGO, buscarPlanta, textoPets, validarCatalogo, type Planta } from "./catalogo";
import { LIMIAR_PLANTA, MaquinaDeEstados, interpretar, type Estado } from "./estados";

const $ = <T extends HTMLElement = HTMLElement>(id: string): T => {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Elemento #${id} não encontrado`);
  return el as T;
};
const url = (caminho: string) => import.meta.env.BASE_URL + caminho;

const video = $<HTMLVideoElement>("camera");
const recorte = $<HTMLCanvasElement>("recorte");
const ctxRecorte = recorte.getContext("2d", { willReadFrequently: true })!;
const congelado = $<HTMLCanvasElement>("congelado");

const SUAVIZACAO = 0.6; // média móvel entre quadros
const INTERVALO_MS = 120; // pausa entre análises (bateria)

/**
 * Selo de confiança do cartão. A "certeza" é a média suavizada dos votos do kNN
 * (não uma probabilidade calibrada), e o cartão só abre a partir de LIMIAR_PLANTA.
 * Por isso há só duas faixas: "Provável" (LIMIAR_PLANTA até CERTEZA_ALTA) e "Alta".
 */
const CERTEZA_ALTA = 0.8;
if (CERTEZA_ALTA <= LIMIAR_PLANTA) console.warn("CERTEZA_ALTA deveria ser maior que LIMIAR_PLANTA");
const SELO = { alta: "Alta", provavel: "Provável" } as const;

const maquina = new MaquinaDeEstados();
let motor: Motor | null = null;
let media: number[] | null = null;
let erroIa: string | null = null;

// =====================================================================
//  Carregamento
// =====================================================================
function mostrarProgresso(f: number): void {
  const pct = Math.round(f * 100);
  $("progresso-inicial-barra").style.width = pct + "%";
  const texto = f < 0.88 ? `Carregando a IA… ${pct}%` : "Preparando a IA…";
  $("status-inicial").textContent = texto;
  if (maquina.estado.fase === "carregando") $("dica-titulo").textContent = texto;
}

async function carregarIa(): Promise<void> {
  try {
    const m = await Motor.carregar(url("modelos/"), mostrarProgresso);
    const erros = validarCatalogo(m.classes);
    if (erros.length) throw new Error("Catálogo inconsistente: " + erros.join("; "));
    motor = m;
    $("progresso-inicial").classList.add("hidden");
    $("status-inicial").textContent = CATALOGO.length + " plantas no guia";
    maquina.pronto();
    desenhar();
  } catch (e) {
    console.error(e);
    erroIa = "Erro ao carregar a IA: " + (e instanceof Error ? e.message : String(e));
    $("status-inicial").textContent = erroIa;
    desenhar();
  }
}

// =====================================================================
//  Tela: desenha o estado atual
// =====================================================================
let plantaDoCartao: string | null = null;

function preencherCartao(p: Planta): void {
  const nome = p.nomes[0];
  $("c-emoji").textContent = p.emoji;
  $("c-nome").textContent = nome;
  $("c-cientifico").textContent = p.cientifico;
  $("c-rega").textContent = p.rega;
  $("c-luz").textContent = p.luz;
  const pets = textoPets(p.toxicidade);
  const chip = $("c-pets");
  chip.textContent = (pets.toxica ? "⚠️ " : "✅ ") + pets.texto;
  chip.className = "chip " + (pets.toxica ? "chip-alerta" : "chip-ok");
  $("c-cuidados").textContent = "🪴 " + p.cuidados;
  $("c-curiosidade").textContent = p.curiosidade;

  const outros = [
    p.nomes.length > 1 ? "Também chamada de " + p.nomes.slice(1).join(", ") + "." : "",
    p.sinonimos.length ? "Nome científico antigo: " + p.sinonimos.join(", ") + "." : "",
  ].filter(Boolean).join(" ");
  $("c-outros-nomes").textContent = outros;
  $("c-outros-nomes").classList.toggle("hidden", !outros);
  $("c-pets-obs").textContent = p.toxicidade.observacao ?? "";
  $("c-pets-obs").classList.toggle("hidden", !p.toxicidade.observacao);

  const fontes = [p.toxicidade.fonte, ...p.fontes];
  $("c-fontes").replaceChildren(...fontes.map((f) => {
    const li = document.createElement("li");
    const a = document.createElement("a");
    a.href = f.url; a.target = "_blank"; a.rel = "noopener"; a.textContent = f.titulo;
    li.append(a);
    return li;
  }));

  $("cartao").style.setProperty("--cor", p.cor);
  $("barra-planta").style.setProperty("--cor", p.cor);
  $("etiqueta-emoji").textContent = p.emoji;
  $("etiqueta-nome").textContent = nome;
  $("bp-emoji").textContent = p.emoji;
  $("bp-nome").textContent = nome;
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

  if (planta && plantaDoCartao !== planta.id) { preencherCartao(planta); plantaDoCartao = planta.id; }

  // câmera congelada e escurecida só com o cartão aberto
  if (cartaoAberto && faseAnterior !== "reconhecida") {
    congelarCamera();
    animarEntrada($("cartao"));
    animarEntrada($("etiqueta"));
    navigator.vibrate?.(40);
  }
  if (!cartaoAberto && faseAnterior === "reconhecida") media = null; // não reaproveitar quadros antigos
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
  if (erroIa) {
    $("dica-titulo").textContent = "A IA não carregou";
    $("dica-sub").textContent = erroIa;
  } else if (e.fase !== "carregando") {
    const [titulo, sub] = DICAS[minimizado ? e.busca : e.fase] ?? DICAS.procurando;
    $("dica-titulo").textContent = titulo;
    $("dica-sub").textContent = sub;
  } else {
    $("dica-sub").textContent = "A câmera já funciona; o reconhecimento começa em instantes";
  }
  $("topo-texto").textContent = e.fase === "carregando" ? "Carregando IA" : cartaoAberto ? "Câmera pausada" : "IA ativa";
  $("fps").classList.toggle("hidden", cartaoAberto || e.fase === "carregando");
  faseAnterior = e.fase;
}

// =====================================================================
//  Cartão: botões e gesto de arrastar para baixo
// =====================================================================
function ligarCartao(): void {
  $("c-minimizar").addEventListener("click", () => { maquina.minimizar(); desenhar(); });
  $("c-fechar").addEventListener("click", () => { maquina.fechar(); desenhar(); });
  $("bp-abrir").addEventListener("click", () => { maquina.expandir(); desenhar(); });
  $("bp-fechar").addEventListener("click", () => { maquina.fechar(); desenhar(); });
  $("escurecer").addEventListener("click", () => { maquina.minimizar(); desenhar(); });

  // arrastar o topo do cartão para baixo = minimizar
  const cartao = $("cartao");
  let inicioY: number | null = null, dy = 0;
  const alvo = (t: EventTarget | null) => t instanceof Element && !t.closest("button") && !!t.closest("#c-puxador, #c-topo");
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
//  Loop de reconhecimento
// =====================================================================
let ultimo = performance.now();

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
  // com o cartão aberto a câmera está congelada: não analisa (economiza bateria)
  if (motor && video.readyState >= 2 && maquina.estado.fase !== "reconhecida") {
    try { await analisarQuadro(motor); } catch (e) { console.error(e); }
  } else {
    ultimo = performance.now();
  }
  await tf.nextFrame();
  setTimeout(loop, INTERVALO_MS);
}

// =====================================================================
//  Câmera
// =====================================================================
/**
 * Espera o vídeo exibir alguns quadros antes de tirar a tela inicial.
 * No iPhone (Safari e Chrome) os primeiros quadros aparecem pequenos, no tamanho
 * original da câmera, e só depois ocupam a tela; a tela inicial cobre essa fase.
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

/** Tira a tela inicial com um fade curto (sem animação se "reduzir movimento"). */
function sairTelaInicial(): void {
  const tela = $("tela-inicial");
  tela.classList.add("saindo");
  const esconder = () => tela.classList.add("hidden");
  tela.addEventListener("transitionend", esconder, { once: true });
  setTimeout(esconder, 600); // garante, se a transição não rodar
}

async function abrirCamera(): Promise<void> {
  const btn = $<HTMLButtonElement>("btn-iniciar");
  btn.disabled = true;
  const statusAntes = $("status-inicial").textContent;
  $("status-inicial").textContent = "Abrindo câmera…";
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } },
    });
    video.srcObject = stream;
    await video.play();
    await quadrosProntos(video);
    $("hud").classList.remove("hidden");
    sairTelaInicial();
    desenhar();
    void loop();
  } catch (e) {
    console.error(e);
    $("status-inicial").textContent = "Não foi possível abrir a câmera. Permita o acesso nas configurações do navegador.";
    if (motor) $("status-inicial").textContent += " (" + statusAntes + ")";
    btn.disabled = false;
  }
}

// =====================================================================
//  Funciona sem internet (PWA): só no build publicado
// =====================================================================
function registrarOffline(): void {
  if (!import.meta.env.PROD || !("serviceWorker" in navigator)) return;
  navigator.serviceWorker.register(url("sw.js")).catch((e) => console.warn("Service Worker:", e));
  navigator.serviceWorker.ready.then(() => $("status-offline").classList.remove("hidden")).catch(() => {});
}

// =====================================================================
//  Inicialização: IA e câmera em paralelo
// =====================================================================
ligarCartao();
$("btn-iniciar").addEventListener("click", () => void abrirCamera());
registrarOffline();
void carregarIa();
