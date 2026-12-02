# 🌿 Guia de Plantas RA

Protótipo de **Realidade Aumentada** para a disciplina de Realidade Virtual e Aumentada (UNINTER).
Ao apontar a câmera do celular para uma planta, uma **inteligência artificial** reconhece a espécie
e sobrepõe à imagem da câmera uma etiqueta com o nome e um cartão com rega, luz, alerta de toxicidade
para pets, cuidados e uma curiosidade.

**Tecnologias:** TypeScript + [Vite](https://vite.dev), [TensorFlow.js](https://www.tensorflow.org/js) e duas redes neurais:
**AIY Plants V1** (Google, especializada em plantas) e **MobileNet V2**. Tudo roda **no próprio celular** (Safari do iPhone), sem instalar app e sem enviar fotos para servidores.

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
4. Uma média móvel entre quadros e dois limiares (60% para mostrar, 40% para esconder) evitam que o cartão "pisque".
5. Uma classe extra, **fundo**, ensina a IA a reconhecer quando **não** há planta na mira.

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
| `npm run preview` | Serve a pasta `dist/` para conferir o build |

### Treinar (depois de adicionar ou trocar fotos)
1. Coloque as fotos em `fotos/<id da planta>/` (o mesmo `id` do catálogo, ex.: `fotos/nephrolepis/`),
   em `fotos/fundo/` (o que **não** é planta) e, opcionalmente, `fotos/outra-planta/`.
2. `npm run dev` e abra `http://localhost:5173/ferramentas/treinar.html` → **Treinar**.
3. A ferramenta mostra o acerto por classe e grava `public/modelos/modelo-plantas.json` + `.bin`.

## Estrutura

```
index.html                    página do app (carrega src/main.ts)
src/main.ts                   câmera + interface
src/motor/                    motor de reconhecimento híbrido (redes, formato do modelo, kNN)
src/catalogo/plantas.json     catálogo: um registro por espécie (id fixo = classe do modelo)
src/catalogo/tipos.ts         formato de cada registro (conferido no build)
src/estilo.css                visual (HUD, mira, cartão)
public/modelos/mobilenet/     rede neural MobileNet V2 (hospedada junto)
public/modelos/aiy/           rede neural AIY Plants V1, convertida para TF.js (Apache 2.0, ver LEIAME.txt)
public/modelos/modelo-plantas.json/.bin  "memória" das plantas (gerado pelo treino)
ferramentas/treinar.html      ferramenta de treino (só no npm run dev; não entra no build)
.github/workflows/deploy.yml  build + publicação automática no GitHub Pages
fotos/<id>/, fotos/fundo/    fotos de referência (não são publicadas)
```
