# Arquitetura — Guia de Plantas RA (v2)

Documento de referência da reestruturação do protótipo acadêmico para um projeto contínuo.
Status: passos 1 e 2 (estrutura Vite/TS, catálogo, motor híbrido) implementados; demais decididos, ainda não implementados (dez/2026).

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
- Seleciona a pasta de fotos (subpasta = código da planta).
- Usa os mesmos extratores do app; gera `modelo.json` (com versão, extratores usados e lista de classes) para download.
- Relatório: acerto por classe, matriz de confusão, aviso de desbalanceamento e de fotos quase duplicadas.

### Carregamento / offline
- Câmera e modelos carregam em paralelo, com progresso real.
- PWA com Service Worker: cache dos modelos e bibliotecas → abre rápido e funciona sem internet.
- Bibliotecas empacotadas pelo Vite (sem CDN).

## Fotos necessárias (meta, aos poucos)
- `fundo`: ~100 variadas (dentro e fora de casa; céu **sem** galhos).
- `outra-planta`: ~80–100 de plantas fora do guia.
- Cada planta do guia: ~50 (já atingido).

## Ordem de implementação
1. Medir AIY + MobileNet no iPhone.
2. Estrutura Vite/TS, catálogo, motor híbrido.
3. Máquina de estados + novo cartão.
4. Ferramenta de treino + relatório; retreino.
5. PWA/offline.
