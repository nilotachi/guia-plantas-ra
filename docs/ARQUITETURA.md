# Arquitetura — Guia de Plantas RA (v2)

Documento de referência da reestruturação do protótipo acadêmico para um projeto contínuo.
Status: passos 1 a 5 implementados (dez/2026). Pendentes: Web Worker, "Parece com…", página de licenças de terceiros.

## Decisões tomadas

| Tema | Decisão |
|---|---|
| Reconhecimento | **Híbrido**: AIY Plants V1 (Google, Apache 2.0) + MobileNet V2, embeddings concatenados, kNN sobre fotos de referência |
| Build | **Vite** |
| Linguagem | **TypeScript** |
| Nomes populares | Seguir a norma ortográfica (com hífen: "Espada-de-são-jorge") |
| Cartão | Congela + escurece a câmera; cartão sobe de baixo; pode **minimizar**, **abaixar** ou **fechar** |
| Treino no celular | Descartado |
| Pl@ntNet / APIs externas | Fora por enquanto (privacidade, internet, chave exposta) |
| Repositório | Pode virar privado/comercial → **sem licença aberta** no código próprio; página "Licenças de terceiros" (TF.js, AIY) |
| Fotos | O usuário adiciona aos poucos; o treino deve lidar com classes desbalanceadas |

## Resultados do experimento AIY (02/12/2026)

- Modelo: `aiy/vision/classifier/plants_V1` TFLite v3 — 5 MB, 2.101 espécies + "background". Licença Apache 2.0 (página Kaggle).
- **Não contém** Dracaena/Sansevieria, Nephrolepis, Anthurium nem a maioria das plantas de casa comuns no Brasil (treinado no iNaturalist 2017, flora EUA/Europa).
- Sozinho não serve como detector "é planta?" (chão de paralelepípedo → "árvore" 100%).
- kNN leave-one-out, 168 fotos (K=7):

| Features | Geral | fundo | planta1 | planta2 | planta3 |
|---|---|---|---|---|---|
| MobileNet (atual) | 92,9% | 6/15 | 49/52 | 51/51 | 50/50 |
| AIY (probabilidades) | 95,2% | 15/15 | 46/52 | 51/51 | 48/50 |
| **Híbrido** | **97,6%** | 15/15 | 50/52 | 51/51 | 48/50 |

- PC: AIY carrega em 0,4 s e analisa em ~35 ms (WASM/CPU); MobileNet 2,3 s e ~11 ms (WebGL).
- Ressalvas: números otimistas (fotos em sequência quase idênticas); sem teste de plantas fora do guia; iPhone ainda não medido.
- Causa do bug "janela vira planta": desbalanceamento (153 fotos de plantas × 15 de fundo) na votação do kNN.

### MobileNet sozinho × híbrido, com votação balanceada (02/12/2026)
Teste mais realista: além de tirar a própria foto, tira também as fotos vizinhas na sequência (quase duplicadas). Valores para K=7 e fundo acertado em 15 fotos.

| Teste | MobileNet original | MobileNet balanceado | Híbrido original | Híbrido balanceado |
|---|---|---|---|---|
| Simples | 92,9% (fundo 6) | 96,4% (fundo 12) | 97,6% (fundo 15) | 97,0% (fundo 15) |
| Sem vizinhos ±3 | 91,1% (fundo 3) | 94,0% (fundo 8) | 95,2% (fundo 13) | **96,4% (fundo 15)** |
| Sem vizinhos ±6 | 88,7% (fundo 3) | 89,9% (fundo 6) | 89,9% (fundo 7) | **93,5% (fundo 13)** |

- A votação balanceada ajuda os dois, mas o MobileNet sozinho ainda confunde metade do fundo com planta.
- Erro novo do híbrido: 3 fotos de planta com fundo liso viram "fundo".
- Ressalva: só 15 fotos de fundo, todas da mesma sessão. Repetir quando houver ~100.

### AIY convertido para TF.js / WebGL (02/12/2026)
- Conversão: módulo TF1 do TF Hub → grafo congelado → `tensorflowjs_converter` (Docker, TF 2.19, tfjs 4.22).
  - As 116 operações `FakeQuantWithMinMaxVars` (não suportadas no TF.js) foram trocadas:
    - pesos: valor pré-calculado;
    - ativações: recorte `min/max`.
- Entrada: `hub_input/images`, float de 0 a 1, 224×224. Saída: `prediction` (2102 probabilidades).
- Tamanho: **4,9 MB** com pesos comprimidos em uint8 (19 MB em float, sem ganho no reconhecimento).
- Com o modelo convertido, o `tfjs-tflite` (alpha) deixa de ser necessário.

| Medida | TFLite (CPU/WASM) | Convertido (WebGL) |
|---|---|---|
| iPhone: AIY por análise | 596 ms | **26 ms** |
| iPhone: AIY + MobileNet juntos | ~620 ms | **28 ms** |
| iPhone: 1ª análise do AIY (preparo da placa de vídeo) | — | 11,8 s ⚠️ |
| PC: AIY + MobileNet juntos | — | 17 ms |

- Reconhecimento (híbrido, sem as 3 fotos vizinhas de cada lado): 97,6% no PC, com fundo 15/15.
- Referências do PC com consultas do iPhone: 96,4% e fundo 14/15. Só o MobileNet: 94,6% e fundo 10/15.
  - A placa de vídeo do iPhone calcula com menos precisão, mas isso não atrapalha o kNN.
- Flag `WEBGL_USE_SHAPES_UNIFORMS` (iPhone): **adotar**.

  | Medida | Sem a flag | Com a flag |
  |---|---|---|
  | 1ª análise do AIY | 11,8 s | **2,3 s** |
  | Pronto para analisar | 27,9 s | 11,3 s |
  | Por quadro | 27,9 ms | 29,2 ms (custo desprezível) |

  - Dos 11,3 s restantes, 6,6 s foram o download do MobileNet, que o cache/PWA resolve.
  - Falta repetir o teste sem a flag numa 2ª abertura, para descartar efeito de cache.
- No app: aquecer os modelos enquanto a câmera abre.

### Motor híbrido no app (02/12/2026)
- Fotos renomeadas para `fotos/<id do catálogo>/`; treino refeito com os extratores do app (`ferramentas/treinar.ts`).
- 2 vistas por foto: recorte da mira (80% do menor lado, igual à câmera) e o mesmo espelhado → 336 amostras, `modelo-plantas.bin` de 1,14 MB (uint8, uma escala por rede).
- Deixa-uma-foto-de-fora (vetores já quantizados, K=7, votação balanceada):

  | Features | Geral | fundo → planta |
  |---|---|---|
  | Só MobileNet | 94,6% | 4 de 15 |
  | **Híbrido** | **98,8%** | **0 de 15** |

- No app (PC, WebGL): ~33 ms por análise. Imagens sintéticas sem planta (parede lisa, gradiente, ruído, texto, verde liso) → `fundo` ≥ 97%.
- Ainda não feito: Web Worker (o motor roda na página, mas só lê resultados com `await data()`); teste com plantas fora do guia (falta `fotos/outra-planta`); medir no iPhone com o modelo de plantas novo.

### Classe outra-planta e fotos noturnas (02/12/2026)
- Fotos novas: 52 em `outra-planta` (uma única sessão, à noite) e ~15 noturnas de cada planta do guia → 260 fotos.
- Teste por foto: 97,7%. Teste **por sessão** (tira todas as fotos do mesmo momento): 59,6%.

  | Classe | Cartão certo | Sem cartão | Cartão errado |
  |---|---|---|---|
  | Espada | 74% | 18% | 8% |
  | Samambaia | 78% | 22% | 0% |
  | Antúrio | 82% | 18% | 0% |
  | fundo | — | 100% | 0% |
  | outra-planta | — | 12% | **88%** |

- Leitura:
  - a iluminação pesa mais que a espécie: sem a sessão noturna no treino, o Antúrio à noite vira `outra-planta`;
  - `outra-planta` e `fundo` têm **uma sessão cada**, então o teste não tem referência delas, e plantas
    desconhecidas viram Antúrio (classe com muitas folhagens verdes variadas);
  - um limite de semelhança não compensa: cortar o cartão errado de 48% para 30% derruba o reconhecimento
    das plantas do guia de 81% para 68%.
- **Limitação dos dados, não da tecnologia**: precisa de mais sessões (lugares, dias, luz) em `outra-planta`
  e `fundo`. A ferramenta de treino agora mede isso (teste por sessão) e avisa classes com menos de 3 sessões.
- Enquadramento: o vídeo 9:16 do iPhone em pé é um corte do sensor 4:3, então a mira vê ~60% da largura
  da cena, e o treino usa 80% da largura da foto. Recortando as fotos a 60%, o acerto quase não muda
  (fotos de treino: 1 erro em 63). Repetir quando houver fotos de outras sessões.

## Camadas

```
Câmera ──► Motor de reconhecimento ──► Máquina de estados ──► Interface
                 │                                              │
           (AIY + MobileNet)                            Catálogo de plantas
```

### 1. Motor de reconhecimento
- Cada quadro (recorte central 224×224) → AIY (2102) + MobileNet (1280) → vetor normalizado concatenado.
- kNN por similaridade de cosseno contra as amostras do `modelo.json`.
- Votação **balanceada por classe** (peso inverso ao nº de amostras) para não favorecer a classe com mais fotos.
- Classes: códigos do catálogo (`dracaena-trifasciata`...) + `fundo` + `outra-planta`.
- Roda em **Web Worker** (ainda não: hoje roda na página); resultados via `await data()` (nunca `dataSync`).
- Cada modelo atrás de um **adaptador** (`Extrator`, `src/motor/extratores.ts`): trocar ou acrescentar uma rede = escrever outro extrator. O `modelo-plantas.json` grava quais extratores o geraram, e o app recusa um modelo feito com outros.

### 2. Máquina de estados
| Estado | Condição | Tela |
|---|---|---|
| `carregando` | inicialização | "Carregando app… N%" |
| `procurando` | fundo ou certeza baixa | "Aponte para uma planta" |
| `nao-reconhecida` | `outra-planta` ou dúvida | "Planta não reconhecida" (+ "Parece com…" se o AIY tiver certeza alta de espécie conhecida) |
| `reconhecida` | planta do guia, certeza estável | congela, escurece, cartão sobe |
| `cartao-minimizado` | usuário abaixou | barra com nome; câmera volta |

Transições com histerese (N quadros seguidos) para evitar piscar.

Implementado em `src/estados.ts` (sem dependência de tela; a ferramenta de treino usa a mesma regra `interpretar`):
- leitura por quadro (média suavizada): planta do guia se a maior classe for do catálogo com ≥ 60%;
  "nada" se `fundo` ≥ 50%; senão "desconhecida" (outra-planta ou dúvida);
- quadros seguidos exigidos: 3 para reconhecer, 4 para "não reconhecida", 3 para voltar a procurar;
- com o cartão aberto a câmera fica congelada e **não analisa** (economiza bateria);
- "abaixar" = arrastar o cartão para baixo; tem o mesmo efeito de minimizar;
- minimizado: a mesma planta não reabre o cartão, outra planta do guia abre; a dica continua mostrando
  procurando/não reconhecida;
- fechar: a mesma planta só reabre depois que a câmera sai dela (3 quadros de outra leitura);
- "Parece com…" (espécie do AIY): **não feito**. O AIY não conhece as plantas comuns no Brasil, e o arquivo
  com os nomes das 2.101 espécies não está no projeto.

### 3. Catálogo
`catalogo/plantas.json`, um registro por espécie, chave = código usado no modelo:
```json
{
  "id": "dracaena-trifasciata",
  "nomes": ["Espada-de-são-jorge", "Língua-de-sogra"],
  "cientifico": "Dracaena trifasciata",
  "sinonimos": ["Sansevieria trifasciata"],
  "rega": "", "luz": "", "cuidados": "", "curiosidade": "",
  "toxicidade": { "caes": true, "gatos": true, "fonte": "" },
  "fontes": [], "revisadoEm": "2026-12"
}
```
Textos escritos por nós; fontes registradas (toxicidade é informação sensível).

### 4. Ferramenta de treino (navegador)
- Lê `fotos/<código>/` pelo servidor de desenvolvimento (`npm run dev`, plugin em `vite.config.ts`) e grava
  direto em `public/modelos/` (em vez de selecionar pasta e baixar arquivo).
- Usa os mesmos extratores do app; o `modelo-plantas.json` grava versão, extratores e classes.
- Relatório:
  - banco de fotos: quantidade, sessões, quase-cópias (semelhança ≥ 0,90) e a mesma foto em duas pastas (≥ 0,95);
  - avisos: classe com menos de 1/3 das fotos da maior, menos de 3 sessões, mais da metade com quase-cópia;
  - **teste por foto** e **teste por sessão**, cada um com matriz de confusão e "o que o usuário veria"
    (cartão certo / sem cartão / cartão errado), com a mesma regra do app.
- Sessão: data e hora no nome do arquivo (WhatsApp, `IMG_`/`PXL_`); fotos com menos de 10 min entre si ficam juntas.
  Foto sem data (baixada) = uma sessão.
- Referência: mesmo fotos seguidas da mesma sessão ficam abaixo de 0,92 de semelhança (p99), por isso a "sessão"
  mede melhor a repetição do que um limite de semelhança.

### Carregamento / offline
- Câmera e modelos carregam em paralelo, com progresso real: o botão da câmera funciona antes da IA terminar
  (a tela mostra "Carregando a IA… N%"). Progresso = download de cada rede (`onProgress` do TF.js), proporcional
  ao tamanho (MobileNet 14 MB, AIY 4,9 MB), e 12% finais para o aquecimento.
- PWA sem dependência nova: o plugin `pwa()` do `vite.config.ts` gera `dist/sw.js` a partir de
  `src/pwa/service-worker.js`, com a lista de todos os arquivos (build + `public/`, ~22 MB) e uma versão = hash
  do conteúdo.
  - Instalação: baixa tudo; depois responde do cache (`ignoreVary`, porque scripts de módulo pedem com `Origin`).
  - Versão nova (código ou modelo retreinado) → `sw.js` diferente → baixa a nova lista e apaga a antiga.
  - Só no build (`npm run build` / `preview` / GitHub Pages); no `npm run dev` não há Service Worker.
  - Testado (PC, 02/12/2026): com o servidor desligado, o app e a IA carregaram do cache em ~1,2 s.
  - Falta medir no iPhone (o Safari pode apagar o cache de sites pouco usados; instalado na tela de início é mais estável).
- `manifest.webmanifest` + ícones próprios (folha na mira, `public/icones/`).
- Bibliotecas empacotadas pelo Vite (sem CDN).

## Fotos necessárias (meta, aos poucos)
- `fundo`: ~100 variadas (dentro e fora de casa; céu **sem** galhos).
- `outra-planta`: ~80–100 de plantas fora do guia.
- Cada planta do guia: ~50 (já atingido).

## Ordem de implementação
1. Medir AIY + MobileNet no iPhone.
2. Estrutura Vite/TS, catálogo, motor híbrido.
3. Máquina de estados + novo cartão. ✓
4. Ferramenta de treino + relatório; retreino. ✓
5. PWA/offline. ✓
6. Próximos: mais sessões de fotos (`outra-planta`, `fundo`, noite); medir no iPhone; Web Worker; página
   "Licenças de terceiros".
