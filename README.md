# 🌿 Guia de Plantas RA

Protótipo de **Realidade Aumentada** para a disciplina de Realidade Virtual e Aumentada (UNINTER).
Ao apontar a câmera do celular para uma planta, uma **inteligência artificial** reconhece a espécie
e sobrepõe à imagem da câmera uma etiqueta com o nome e um cartão com rega, luz, alerta de toxicidade
para pets, cuidados e uma curiosidade.

**Tecnologias:** TypeScript + [Vite](https://vite.dev), [TensorFlow.js](https://www.tensorflow.org/js) e a rede neural
**MobileNet V2**. Tudo roda **no próprio celular** (Safari do iPhone), sem instalar app e sem enviar fotos para servidores.

## Como funciona

1. A câmera traseira é aberta com `getUserMedia`.
2. Cerca de 8 vezes por segundo, o quadrado central da imagem (a mira) é enviado para a MobileNet,
   que gera um vetor de 1280 números que descreve a imagem (*embedding*).
3. Esse vetor é comparado (similaridade de cosseno) com os vetores das fotos de referência de cada planta
   (`public/modelos/modelo-plantas.json`). Os 7 mais parecidos votam (algoritmo *k-vizinhos mais próximos*).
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

## Estrutura

```
index.html                    página do app (carrega src/main.ts)
src/main.ts                   câmera + IA + interface
src/catalogo/plantas.json     catálogo: um registro por espécie (id fixo = classe do modelo)
src/catalogo/tipos.ts         formato de cada registro (conferido no build)
src/estilo.css                visual (HUD, mira, cartão)
public/modelos/mobilenet/     rede neural MobileNet V2 (hospedada junto)
public/modelos/modelo-plantas.json  "memória" das plantas (gerado pelo treino)
ferramentas/treinar.html      treino antigo (será refeito; não entra no build)
.github/workflows/deploy.yml  build + publicação automática no GitHub Pages
fotos/planta1..N, fotos/fundo fotos de referência (não são publicadas)
```
