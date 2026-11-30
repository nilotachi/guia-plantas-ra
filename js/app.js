// =====================================================================
//  Guia de Plantas RA - reconhecimento de plantas com IA no navegador
//  Camera ao vivo + MobileNet (TensorFlow.js) + vizinhos mais proximos
// =====================================================================
(async function () {
  const plantas = window.PLANTAS || [];
  const $ = (id) => document.getElementById(id);

  const video = $("camera");
  const recorte = $("recorte");
  const ctxRecorte = recorte.getContext("2d", { willReadFrequently: true });

  const K = 7;                 // vizinhos considerados
  const LIMIAR_MOSTRAR = 0.6;  // certeza para mostrar a planta
  const LIMIAR_ESCONDER = 0.4; // certeza para esconder (histerese evita "piscar")
  const SUAVIZACAO = 0.6;      // media movel entre quadros

  let net, matriz, rotulos, classes;
  let media = null;
  let atual = -1;

  // ---------- Carregar IA + base de conhecimento ----------
  async function carregarModelo() {
    net = await mobilenet.load({ version: 2, alpha: 1.0, modelUrl: "assets/mobilenet/model.json" });
    const m = await (await fetch("assets/modelo-plantas.json")).json();
    classes = m.classes;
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
    tf.tidy(() => net.infer(tf.zeros([224, 224, 3]), true));
  }

  // ---------- Classificar um quadro da camera ----------
  function classificar() {
    const vw = video.videoWidth, vh = video.videoHeight;
    const lado = Math.min(vw, vh) * 0.8; // quadrado central (onde esta a mira)
    ctxRecorte.drawImage(video, (vw - lado) / 2, (vh - lado) / 2, lado, lado, 0, 0, 224, 224);

    const sims = tf.tidy(() => {
      const emb = net.infer(recorte, true);           // [1, 1280]
      const n = emb.div(emb.norm());
      return matriz.matMul(n.transpose()).squeeze();  // similaridade de cosseno com cada amostra
    });
    const s = sims.dataSync(); sims.dispose();

    // K vizinhos mais proximos com voto ponderado
    const idx = Array.from(s.keys()).sort((a, b) => s[b] - s[a]).slice(0, K);
    const votos = new Array(classes.length).fill(0);
    let soma = 0;
    for (const i of idx) { const w = Math.exp(s[i] * 10); votos[rotulos[i]] += w; soma += w; }
    return votos.map(v => v / soma);
  }

  // ---------- Interface ----------
  function mostrarPlanta(i, certeza) {
    const p = plantas[i];
    if (!p) return;
    if (atual !== i) {
      atual = i;
      $("c-nome").textContent = p.nome;
      $("c-cientifico").textContent = p.cientifico;
      $("c-rega").textContent = p.rega;
      $("c-luz").textContent = p.luz;
      const chip = $("c-pets");
      chip.textContent = (p.pets.toxica ? "⚠️ " : "✅ ") + p.pets.texto;
      chip.className = "chip " + (p.pets.toxica ? "chip-alerta" : "chip-ok");
      $("c-cuidados").textContent = "🪴 " + p.cuidados;
      $("c-curiosidade").textContent = p.curiosidade;
      $("cartao").style.setProperty("--cor", p.cor || "#2e7d32");
      $("etiqueta-emoji").textContent = p.emoji || "🌱";
      $("etiqueta-nome").textContent = p.nome;
      // reinicia animacoes de entrada
      for (const el of [$("cartao"), $("etiqueta")]) {
        el.classList.add("hidden"); void el.offsetWidth; el.classList.remove("hidden");
      }
      $("mira").classList.add("travada");
      $("dica").classList.add("hidden");
      if (navigator.vibrate) navigator.vibrate(40);
    }
    const pct = Math.round(certeza * 100);
    $("c-barra").style.width = pct + "%";
    $("c-pct").textContent = pct + "%";
  }

  function esconderPlanta() {
    if (atual === -1) return;
    atual = -1;
    $("cartao").classList.add("hidden");
    $("etiqueta").classList.add("hidden");
    $("mira").classList.remove("travada");
    $("dica").classList.remove("hidden");
  }

  // ---------- Loop de reconhecimento ----------
  let ultimo = performance.now();
  async function loop() {
    if (video.readyState >= 2) {
      const probs = classificar();
      media = media ? media.map((m, i) => SUAVIZACAO * m + (1 - SUAVIZACAO) * probs[i]) : probs;

      let melhor = 0;
      for (let i = 1; i < media.length; i++) if (media[i] > media[melhor]) melhor = i;
      const ehPlanta = classes[melhor] !== "fundo";
      const indicePlanta = ehPlanta ? parseInt(classes[melhor].replace("planta", ""), 10) - 1 : -1;

      if (atual !== -1) {
        const classeAtual = classes.indexOf("planta" + (atual + 1));
        if (media[classeAtual] < LIMIAR_ESCONDER) esconderPlanta();
        else if (ehPlanta && indicePlanta !== atual && media[melhor] >= LIMIAR_MOSTRAR) mostrarPlanta(indicePlanta, media[melhor]);
        else mostrarPlanta(atual, media[classeAtual]);
      } else if (ehPlanta && media[melhor] >= LIMIAR_MOSTRAR) {
        mostrarPlanta(indicePlanta, media[melhor]);
      }

      const agora = performance.now();
      $("fps").textContent = Math.round(1000 / (agora - ultimo)) + " análises/s";
      ultimo = agora;
    }
    await tf.nextFrame();
    setTimeout(loop, 120);
  }

  // ---------- Inicializacao ----------
  try {
    await carregarModelo();
    $("status-inicial").textContent = plantas.length + " plantas no guia";
    $("btn-iniciar").disabled = false;
  } catch (e) {
    console.error(e);
    $("status-inicial").textContent = "Erro ao carregar a IA: " + e.message;
  }

  $("btn-iniciar").addEventListener("click", async () => {
    $("btn-iniciar").disabled = true;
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
      loop();
    } catch (e) {
      console.error(e);
      $("status-inicial").textContent = "Não foi possível abrir a câmera. Permita o acesso nas configurações do Safari.";
      $("btn-iniciar").disabled = false;
    }
  });
})();
