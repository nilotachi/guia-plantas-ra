# 🌿 Guia de Plantas RA

Protótipo de **Realidade Aumentada** para a disciplina de Realidade Virtual e Aumentada (UNINTER).
Ao apontar a câmera do celular para uma planta, uma **inteligência artificial** reconhece a espécie
e sobrepõe à imagem da câmera uma etiqueta com o nome e um cartão com rega, luz, alerta de toxicidade
para pets, cuidados e uma curiosidade.

**Tecnologias:** TypeScript + [Vite](https://vite.dev), [TensorFlow.js](https://www.tensorflow.org/js) e duas redes neurais:
**AIY Plants V1** (Google, especializada em plantas) e **MobileNet V2**. Tudo roda **no próprio celular** (Safari do iPhone), sem enviar fotos para servidores. Depois da primeira visita
o app **funciona sem internet** e pode ser adicionado à tela de início (PWA).

## Como funciona

1. A câmera traseira é aberta com `getUserMedia`.
2. Cerca de 8 vezes por segundo, o quadrado central da imagem (a mira) passa pelas duas redes:
   a **MobileNet** descreve a aparência geral (1280 números) e a **AIY Plants** dá a probabilidade de 2.101
   espécies de plantas (usada como "impressão digital", não como resposta). As duas descrições são unidas num
   vetor **híbrido** (`src/motor/`).
3. Esse vetor é comparado (similaridade de cosseno) com os vetores das fotos de referência
   (`public/modelos/modelo-plantas.json` + `.bin`). Os 7 mais parecidos votam (*k-vizinhos mais próximos*),
   com **votação balanceada**: o voto de cada classe é dividido pelo nº de fotos dela, para que as plantas
   (muitas fotos) não vençam o fundo (poucas fotos) só pela quantidade.
4. Duas classes extras: **fundo** (não há planta na mira) e **outra-planta** (planta que não está no guia).
5. Uma **máquina de estados** (`src/estados.ts`) decide a tela, exigindo a mesma leitura em vários quadros seguidos
   para não "piscar":
   - *procurando* → "Aponte para uma planta";
   - *não reconhecida* → aviso em âmbar "Planta não reconhecida";
   - *reconhecida* → a câmera congela e escurece, e o cartão sobe de baixo;
   - *cartão minimizado* (seta, arrastar para baixo ou tocar fora) → a câmera volta e o nome fica numa barra;
     tocar na barra reabre o cartão. Fechar (✕) só deixa a mesma planta reabrir depois que a câmera sair dela.

> A versão entregue na atividade acadêmica está marcada com a tag `v1-academico`.
> A reestruturação em andamento está descrita em `docs/ARQUITETURA.md`.

## Desenvolvimento

Requer Node.js 20+. Na primeira vez: `npm install`.

| Comando | O que faz |
|---|---|
| `npm run dev` | Abre o app em `http://localhost:5173`, recarregando a cada alteração |
| `npm run dev:celular` | Igual, mas em HTTPS na rede local, para testar a câmera no iPhone (aceite o aviso de certificado) |
| `npm run verificar` | Confere os tipos (TypeScript) sem gerar nada |
| `npm run build` | Gera a versão de publicação em `dist/` |
| `npm run preview` | Serve a pasta `dist/` para conferir o build (o modo offline só existe no build) |

### Treinar (depois de adicionar ou trocar fotos)
1. Coloque as fotos em `fotos/<id da planta>/` (o mesmo `id` do catálogo, ex.: `fotos/nephrolepis/`),
   em `fotos/fundo/` (o que **não** é planta) e, opcionalmente, `fotos/outra-planta/`.
2. `npm run dev` e abra `http://localhost:5173/ferramentas/treinar.html` → **Treinar**.
3. A ferramenta grava `public/modelos/modelo-plantas.json` + `.bin` e mostra um relatório:
   - **banco de fotos**: quantas fotos e **sessões** cada classe tem, quase-cópias e a mesma foto em duas pastas;
   - **teste por foto** (otimista) e **teste por sessão** (realista: tira do treino todas as fotos do mesmo
     momento, como se fosse um lugar/luz novo), com matriz de confusão e "o que o usuário veria".
   - Sessão = fotos tiradas com menos de 10 min entre si, pela data no nome do arquivo
     (`WhatsApp Image 2026-12-02 at 18.53.19.jpeg`, `IMG_20261202_185319.jpg`). Não renomeie as fotos.
   - Para melhorar o reconhecimento, mais **sessões** (lugares, dias, luz) valem mais do que muitas fotos da mesma sessão.

## Estrutura

```
index.html                    página do app (carrega src/main.ts)
src/main.ts                   câmera + interface (cartão, barra, carregamento)
src/estados.ts                máquina de estados (o que mostrar a cada quadro)
src/motor/                    motor de reconhecimento híbrido (redes, formato do modelo, kNN)
src/catalogo/plantas.json     catálogo: um registro por espécie (id fixo = classe do modelo)
src/catalogo/tipos.ts         formato de cada registro (conferido no build)
src/estilo.css                visual (HUD, mira, cartão)
src/pwa/service-worker.js     modelo do Service Worker (o build gera dist/sw.js com a lista de arquivos)
public/manifest.webmanifest   dados do app instalado; public/icones/ = ícones
public/modelos/mobilenet/     rede neural MobileNet V2 (hospedada junto)
public/modelos/aiy/           rede neural AIY Plants V1, convertida para TF.js (Apache 2.0, ver LEIAME.txt)
public/modelos/modelo-plantas.json/.bin  "memória" das plantas (gerado pelo treino)
ferramentas/treinar.html      ferramenta de treino (só no npm run dev; não entra no build)
.github/workflows/deploy.yml  build + publicação automática no GitHub Pages
fotos/<id>/, fotos/fundo/, fotos/outra-planta/   fotos de referência (não são publicadas)
```
