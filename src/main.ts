// =====================================================================
//  Guia de Plantas RA - reconhecimento de plantas com IA no navegador
//  Câmera ao vivo + motor híbrido (AIY Plants + MobileNet, TensorFlow.js)
//  + vizinhos mais próximos com votação balanceada (src/motor)
//
//  A máquina de estados e o novo cartão vêm no próximo passo.
// =====================================================================
import "./estilo.css";
import * as tf from "@tensorflow/tfjs-core";
import { Motor, recortarCentro } from "./motor";
import { CATALOGO, buscarPlanta, ehClasseEspecial, textoPets, validarCatalogo, type Planta } from "./catalogo";

const $ = <T extends HTMLElement = HTMLElement>(id: string): T => {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Elemento #${id} não encontrado`);
  return el as T;
};
const url = (caminho: string) => import.meta.env.BASE_URL + caminho;

const video = $<HTMLVideoElement>("camera");
const recorte = $<HTMLCanvasElement>("recorte");
const ctxRecorte = recorte.getContext("2d", { willReadFrequently: true })!;

const LIMIAR_MOSTRAR = 0.6;  // certeza para mostrar a planta
const LIMIAR_ESCONDER = 0.4; // certeza para esconder (histerese evita "piscar")
const SUAVIZACAO = 0.6;      // média móvel entre quadros

let motor: Motor;
let classes: readonly string[];
let media: number[] | null = null;
let atual: string | null = null; // id da planta mostrada

// ---------- Carregar IA + base de conhecimento ----------
async function carregarModelo(): Promise<void> {
  motor = await Motor.carregar(url("modelos/"));
  classes = motor.classes;
  const erros = validarCatalogo(classes);
  if (erros.length) throw new Error("Catálogo inconsistente: " + erros.join("; "));
}

// ---------- Classificar um quadro da câmera (quadrado central, onde está a mira) ----------
function classificar(): Promise<number[]> {
  recortarCentro(video, video.videoWidth, video.videoHeight, ctxRecorte);
  return motor.classificar(recorte);
}

// ---------- Interface ----------
function mostrarPlanta(p: Planta, certeza: number): void {
  if (atual !== p.id) {
    atual = p.id;
    const nome = p.nomes[0];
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
    $("cartao").style.setProperty("--cor", p.cor);
    $("etiqueta-emoji").textContent = p.emoji;
    $("etiqueta-nome").textContent = nome;
    // reinicia animacoes de entrada
    for (const el of [$("cartao"), $("etiqueta")]) {
      el.classList.add("hidden"); void el.offsetWidth; el.classList.remove("hidden");
    }
    $("mira").classList.add("travada");
    $("dica").classList.add("hidden");
    navigator.vibrate?.(40);
  }
  const pct = Math.round(certeza * 100);
  $("c-barra").style.width = pct + "%";
  $("c-pct").textContent = pct + "%";
}

function esconderPlanta(): void {
  if (atual === null) return;
  atual = null;
  $("cartao").classList.add("hidden");
  $("etiqueta").classList.add("hidden");
  $("mira").classList.remove("travada");
  $("dica").classList.remove("hidden");
}

// ---------- Loop de reconhecimento ----------
let ultimo = performance.now();
async function loop(): Promise<void> {
  if (video.readyState >= 2) {
    const probs = await classificar();
    const m = media ? media.map((v, i) => SUAVIZACAO * v + (1 - SUAVIZACAO) * probs[i]) : probs;
    media = m;

    let melhor = 0;
    for (let i = 1; i < m.length; i++) if (m[i] > m[melhor]) melhor = i;
    const melhorPlanta = ehClasseEspecial(classes[melhor]) ? undefined : buscarPlanta(classes[melhor]);

    if (atual !== null) {
      const certezaAtual = m[classes.indexOf(atual)];
      if (certezaAtual < LIMIAR_ESCONDER) esconderPlanta();
      else if (melhorPlanta && melhorPlanta.id !== atual && m[melhor] >= LIMIAR_MOSTRAR) mostrarPlanta(melhorPlanta, m[melhor]);
      else mostrarPlanta(buscarPlanta(atual)!, certezaAtual);
    } else if (melhorPlanta && m[melhor] >= LIMIAR_MOSTRAR) {
      mostrarPlanta(melhorPlanta, m[melhor]);
    }

    const agora = performance.now();
    $("fps").textContent = Math.round(1000 / (agora - ultimo)) + " análises/s";
    ultimo = agora;
  }
  await tf.nextFrame();
  setTimeout(loop, 120);
}

// ---------- Inicializacao ----------
async function iniciar(): Promise<void> {
  try {
    await carregarModelo();
    $("status-inicial").textContent = CATALOGO.length + " plantas no guia";
    $<HTMLButtonElement>("btn-iniciar").disabled = false;
  } catch (e) {
    console.error(e);
    $("status-inicial").textContent = "Erro ao carregar a IA: " + (e instanceof Error ? e.message : String(e));
  }

  $("btn-iniciar").addEventListener("click", async () => {
    const btn = $<HTMLButtonElement>("btn-iniciar");
    btn.disabled = true;
    $("status-inicial").textContent = "Abrindo câmera...";
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } },
      });
      video.srcObject = stream;
      await video.play();
      $("tela-inicial").classList.add("hidden");
      $("hud").classList.remove("hidden");
      void loop();
    } catch (e) {
      console.error(e);
      $("status-inicial").textContent = "Não foi possível abrir a câmera. Permita o acesso nas configurações do Safari.";
      btn.disabled = false;
    }
  });
}

void iniciar();
