# 🌿 Guia de Plantas RA

Protótipo de **Realidade Aumentada** para a disciplina de Realidade Virtual e Aumentada (UNINTER).
Ao apontar a câmera do celular para uma planta, uma **inteligência artificial** reconhece a espécie
e sobrepõe à imagem da câmera uma etiqueta com o nome e um cartão com rega, luz, alerta de toxicidade
para pets, cuidados e uma curiosidade.

**Tecnologias:** HTML/CSS/JavaScript, [TensorFlow.js](https://www.tensorflow.org/js) e a rede neural
**MobileNet V2**. Tudo roda **no próprio celular** (Safari do iPhone), sem instalar app e sem enviar fotos para servidores.

## Como funciona

1. A câmera traseira é aberta com `getUserMedia`.
2. Cerca de 8 vezes por segundo, o quadrado central da imagem (a mira) é enviado para a MobileNet,
   que gera um vetor de 1280 números que descreve a imagem (*embedding*).
3. Esse vetor é comparado (similaridade de cosseno) com os vetores das fotos de referência de cada planta
   (`assets/modelo-plantas.json`). Os 7 mais parecidos votam (algoritmo *k-vizinhos mais próximos*).
4. Uma média móvel entre quadros e dois limiares (60% para mostrar, 40% para esconder) evitam que o cartão "pisque".
5. Uma classe extra, **fundo**, ensina a IA a reconhecer quando **não** há planta na mira.

## Estrutura

```
index.html                    app de RA
css/style.css                 visual (HUD, mira, cartão)
js/plantas.js                 dados das plantas (planta1, planta2, planta3...)
js/app.js                     câmera + IA + interface
assets/mobilenet/             rede neural MobileNet V2 (hospedada junto)
assets/modelo-plantas.json    "memória" das plantas (gerado pelo treino)
ferramentas/treinar.html      gera o modelo-plantas.json a partir das fotos
fotos/planta1..N, fotos/fundo fotos de referência (não são publicadas)
```

## Treinar com novas fotos

1. Coloque as fotos (JPG) em `fotos/planta1`, `fotos/planta2`, ... e `fotos/fundo`.
2. A ordem das pastas corresponde à ordem das plantas em `js/plantas.js`.
3. Abra `ferramentas/treinar.html` pelo servidor de desenvolvimento (que aceita salvar arquivos) e clique em **Treinar**.

## Publicar no GitHub Pages

O GitHub Pages fornece HTTPS, que o iPhone exige para liberar a câmera.
App: `https://nilotachi.github.io/guia-plantas-ra/`
