// =====================================================================
//  Guia de Plantas RA - reconhecimento de plantas com IA no navegador
//  Camera ao vivo + MobileNet (TensorFlow.js) + vizinhos mais proximos
//
//  Passo 1 da v2: mesmo comportamento da v1, agora em TypeScript + Vite.
//  O motor híbrido, os estados e o novo cartão vêm nos próximos passos.
// =====================================================================
import "./estilo.css";
import * as tf from "@tensorflow/tfjs-core";
import "@tensorflow/tfjs-backend-webgl";
import * as mobilenet from "@tensorflow-models/mobilenet";
import { CATALOGO, buscarPlanta, ehClasseEspecial, textoPets, validarCatalogo, type Planta } from "./catalogo";

/** Formato do arquivo gerado pela ferramenta de treino. */
interface ModeloSalvo {
  classes: string[];
  dim: number;
  /** c = índice da classe, s = escala, b = vetor uint8 em base64 */
  amostras: { c: number; s: number; b: string }[];
}

const $ = <T extends HTMLElement = HTMLElement>(id: string): T => {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Elemento #${id} não encontrado`);
  return el as T;
};
const url = (caminho: string) => import.meta.env.BASE_URL + caminho;

const video = $<HTMLVideoElement>("camera");
const recorte = $<HTMLCanvasElement>("recorte");
const ctxRecorte = recorte.getContext("2d", { willReadFrequently: true })!;

const K = 7;                 // vizinhos considerados
const LIMIAR_MOSTRAR = 0.6;  // certeza para mostrar a planta
const LIMIAR_ESCONDER = 0.4; // certeza para esconder (histerese evita "piscar")
const SUAVIZACAO = 0.6;      // media movel entre quadros

let net: mobilenet.MobileNet;
let matriz: tf.Tensor2D;
let rotulos: Int32Array;
let classes: string[];
let media: number[] | null = null;
let atual: string | null = null; // id da planta mostrada

// ---------- Carregar IA + base de conhecimento ----------
async function carregarModelo(): Promise<void> {
  await tf.setBackend("webgl");
  net = await mobilenet.load({ version: 2, alpha: 1.0, modelUrl: url("modelos/mobilenet/model.json") });
  const m: ModeloSalvo = await (await fetch(url("modelos/modelo-plantas.json"))).json();
  classes = m.classes;
  const erros = validarCatalogo(classes);
  if (erros.length) throw new Error("Catálogo inconsistente: " + erros.join("; "));
  const N = m.amostras.length, D = m.dim;
  const dados = new Float32Array(N * D);
  rotulos = new Int32Array(N);
  m.amostras.forEach((a, i) => {
    rotulos[i] = a.c;
    const bin = atob(a.b);
    let norma = 0;
    for (let j = 0; j < D; j++) { const v = bin.charCodeAt(j) * a.s; dados[i * D + j] = v; norma += v * v; }
    norma = Math.sqrt(norma) || 1;
    for (let j = 0; j < D; j++) dados[i * D + j] /= norma;
  });
  matriz = tf.tensor2d(dados, [N, D]);
  // aquecimento (a primeira inferencia e sempre mais lenta)
  tf.tidy(() => net.infer(tf.zeros([224, 224, 3]) as tf.Tensor3D, true));
}

// ---------- Classificar um quadro da camera ----------
function classificar(): number[] {
  const vw = video.videoWidth, vh = video.videoHeight;
  const lado = Math.min(vw, vh) * 0.8; // quadrado central (onde esta a mira)
  ctxRecorte.drawImage(video, (vw - lado) / 2, (vh - lado) / 2, lado, lado, 0, 0, 224, 224);

  const sims = tf.tidy(() => {
    const emb = net.infer(recorte, true);           // [1, 1280]
    const n = tf.div(emb, tf.norm(emb));
    return tf.squeeze(tf.matMul(matriz, tf.transpose(n))); // similaridade de cosseno com cada amostra
  });
  const s = sims.dataSync(); sims.dispose();

  // K vizinhos mais proximos com voto ponderado
  const idx = Array.from(s.keys()).sort((a, b) => s[b] - s[a]).slice(0, K);
  const votos = new Array<number>(classes.length).fill(0);
  let soma = 0;
  for (const i of idx) { const w = Math.exp(s[i] * 10); votos[rotulos[i]] += w; soma += w; }
  return votos.map(v => v / soma);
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
    const probs = classificar();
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
