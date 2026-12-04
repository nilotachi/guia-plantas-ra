# Decisões — Design System v1.0

Base: avaliação do Design System em relação ao código atual (dez/2026).
Como usar: leia a **Parte 1** (pontos e opções) e preencha a **Parte 2** (folha de respostas).
Em cada ponto: **Agora** (entra nesta etapa), **Depois** (fica guardado) ou **Descartar** (não faz sentido).

Legenda de esforço: 🟢 pequeno · 🟡 médio · 🔴 grande

---

## Parte 1 — Pontos da análise

### Base visual

**1. Tokens de cor, espaçamento e borda** 🟢
Hoje são 22 cores fixas no `estilo.css`, na paleta antiga. A proposta é criar variáveis (`--cor-fundo`, `--espaco-lg`…) e trocar os valores fixos por elas, sem mudar o layout.
- Recomendação: **Agora**. Todo o resto depende disso.

**2. Light e Dark Mode** 🟡
- A) Automático, seguindo o tema do celular.
- B) Automático, com uma opção manual (Claro / Escuro / Sistema).
- Subquestão: a tela da câmera segue o tema ou fica **sempre escura** (os controles ficam sobre a imagem)?
- Recomendação: **A agora** e B junto com Configurações (ponto 14). Câmera sempre escura.

**3. Fontes Inter + DM Serif Display** 🟢
Precisam ficar dentro do app (`public/fontes/`), senão somem quando o app está offline. Custo: cerca de 100–150 KB a mais no download inicial.
- A) Adotar as duas.
- B) Só a Inter.
- C) Manter a fonte do sistema.
- Recomendação: **A**, com a serifada apenas em títulos e nomes de plantas a partir de 20px.

**4. Cores semânticas corrigidas** 🟢
Warning, Danger e Success do DS reprovam no contraste no tema escuro, e o Warning reprova também no claro. A proposta é criar versões ajustadas para cada tema e cores de texto sobre botão (ex.: texto escuro no botão verde-sálvia do Dark).
- Recomendação: **Agora**, junto com o ponto 1.

**5. Tipografia e bordas na escala do DS** 🟢
Hoje há tamanhos como 11, 13, 15, 17 e 21px, e uma borda de 12px. A proposta é arredondar tudo para a escala do DS.
- Recomendação: **Agora**, junto com a migração do ponto 1.

**6. Ícone e cores do PWA** 🟢
O ícone, o `manifest` e a `theme-color` usam o verde antigo (`#1b5e20`).
- A) Atualizar só as cores do manifest e da theme-color.
- B) Também redesenhar o ícone.
- Recomendação: **A agora**, B depois.

### Catálogo e conteúdo

**7. Papel da cor de cada planta (`cor` no catálogo)** 🟢
Hoje ela pinta o título, a barra de confiança e a borda. No Dark Mode fica ilegível, e o vermelho do Anthurium parece alerta.
- A) Usar só como detalhe decorativo (borda ou halo); título e barra seguem o tema.
- B) Remover o campo `cor`.
- C) Manter como está.
- Recomendação: **A**. Não muda o formato do catálogo.

**8. Fotos reais das plantas** 🔴
Hoje há só emoji. Fotos exigem um campo novo no catálogo, licença das imagens (o projeto pode virar comercial) e deixam o download offline maior.
- A) Fotos no lugar do emoji.
- B) Fotos e emoji juntos (emoji quando faltar foto).
- C) Manter só o emoji.
- Recomendação: **Depois (B)**. Não bloqueia o DS.

**9. Selo de confiança** 🟢
A "certeza" é uma média dos votos do kNN, não uma probabilidade real, e o cartão só abre a partir de 60%.
- A) Manter a barra com a porcentagem e só restilizar.
- B) Trocar por um selo com faixas e texto ("Alta" ≥ 80%, "Provável" entre 60% e 79%).
- C) As duas coisas: selo e porcentagem.
- Recomendação: **B ou C**. Evitar um nível "baixa", que nunca apareceria.

### Acessibilidade

**10. Áreas de toque de 44px** 🟢
Os botões de minimizar e fechar têm 36px.
- Recomendação: **Agora**.

**11. Zoom e movimento reduzido** 🟢
- a) Liberar o zoom da página (hoje está bloqueado no viewport).
- b) Respeitar "reduzir movimento" do sistema (as animações da mira e da etiqueta param).
- Recomendação: **b agora**. Em **a**, liberar o zoom pode atrapalhar o gesto na câmera; precisa testar no celular.

### Navegação e telas novas

**12. Três abas (Início · Identificar · Minha coleção)** 🔴
Hoje o app tem uma tela só. Seria preciso adicionar navegação por endereço (`#/inicio`), sem biblioteca, e uma nova tela inicial (que hoje mostra o carregamento da IA e pede a câmera).
- Recomendação: **Depois**. O próprio DS pede validar antes de fazer as telas.

**13. Ligar e desligar a câmera ao trocar de aba** 🟡
É obrigatório se o ponto 12 entrar; sem ele, a câmera fica ligada gastando bateria. Mexe no loop do `main.ts`, mas não no motor nem nos modelos.
- Recomendação: **junto com o 12**.

**14. Configurações** 🟢
No começo teria só o tema (ponto 2B), talvez "sobre" e "licenças de terceiros", que já está pendente no `ARQUITETURA.md`.
- Recomendação: **Depois**, junto com o 12.

**15. Minha coleção** 🔴
É uma funcionalidade nova, não só visual: salvar no celular as plantas identificadas, com data e talvez a foto, e tratar o estado de "coleção vazia".
- Recomendação: **Depois**. Primeiro decidir se o produto quer isso.

**16. Campo de busca** 🟡
Hoje o guia tem 3 plantas.
- A) Fazer agora.
- B) Só quando o catálogo crescer.
- C) Descartar.
- Recomendação: **B**.

### Escopo

**17. Ferramenta de treino fora do DS**
`ferramentas/treinar.html` é só para desenvolvimento.
- Recomendação: deixar fora do DS (**Descartar**).

---

## Parte 2 — Decisões tomadas (03/12/2026)

Respondidas na matriz de decisões (PDF). Todas seguiram a recomendação.

### Agora (etapa atual: base visual)
- **1. Tokens** de cor, espaçamento e borda.
- **2. Light/Dark: opção A.** Automático, seguindo o tema do celular. Câmera **sempre escura**. A opção manual (B) entra com Configurações (ponto 14).
- **3. Fontes: opção A.** Inter + DM Serif Display, guardadas dentro do app (funcionam offline).
- **4. Cores semânticas** corrigidas para contraste nos dois temas.
- **5. Tipografia e bordas** na escala do DS.
- **6. PWA: opção A.** Novas cores no manifest e na theme-color. O ícone fica como está.
- **7. Cor da planta: opção A.** Apenas decorativa; título e barra seguem o tema.
- **9. Selo de confiança: opção B.** Selo com faixas e texto ("Alta" / "Provável"), sem a porcentagem.
- **10. Áreas de toque** de no mínimo 44px.
- **11. Opção b.** Respeitar "reduzir movimento". O zoom continua bloqueado.

### Depois
- **8. Fotos reais: opção B** (foto e emoji juntos). Observação: com muitas plantas, o download offline pode ficar pesado. Avaliar compressão, tamanho máximo ou baixar as fotos sob demanda.
- **12. Três abas + navegação**, com o **13. ciclo de vida da câmera** junto.
- **14. Configurações.**
- **15. Minha coleção.**
- **16. Campo de busca: opção B.** Só quando o catálogo crescer.

### Descartado
- **17. Ferramenta de treino.** Fica fora do DS. Pode ser melhorada, mas à parte.

---

## Parte 3 — Implementação da etapa "Agora" (03/12/2026)

Feita em 7 passos, cada um testado antes do seguinte.

| Passo | Pontos | Arquivos |
|---|---|---|
| 1. Tokens e tema | 1, 2, 4 | `src/tokens.css` (novo) |
| 2. Fontes | 3 | `src/fontes.css`, `src/fontes/` (novos) |
| 3. Migração do estilo | 5, 10, 11b | `src/estilo.css` |
| 4. Cor da planta | 7 | `src/estilo.css` |
| 5. Selo de confiança | 9 | `index.html`, `src/estilo.css`, `src/main.ts` (só `desenhar()`) |
| 6. Cores do PWA | 6 | `public/manifest.webmanifest`, `index.html` |
| 7. Verificação final | — | `src/tokens.css` (ajuste da pílula) |

Não foram alterados: `src/motor/`, os modelos, `src/estados.ts`, `src/catalogo/`, o loop de reconhecimento e o service worker.

**Desvios em relação ao documento do DS** (todos por contraste ou tamanho):
- Text Secondary claro: `#657065` → `#606B60`.
- Warning como texto no claro: `#8A5A12`. O `#B7791F` fica só para ícones e bordas.
- Danger, Warning e Success no escuro: versões claras (`#F0908A`, `#E5AE5C`, `#7CC79A`).
- Novos tokens: `--cor-sobre-*` (texto sobre cor), `--cor-*-fundo` (fundos suaves) e `--cam-*` (câmera sempre escura).
- Pílulas sobre a câmera com 72% de opacidade, o que garante ≥ 4,5:1 mesmo sobre imagem branca.
- Fontes em `src/fontes/` (não em `public/`), para ganhar hash no nome e caminho relativo correto. Sem o itálico da DM Serif: o nome científico usa Inter itálico.
- Cards internos (Rega/Luz) com borda de 14px (o DS não prevê 12px).
- Selo: "Alta" a partir de 80% (`CERTEZA_ALTA` em `main.ts`) e "Provável" de `LIMIAR_PLANTA` (60%) até 79%.

### Correções após o teste no iPhone (03/12/2026)
- **Câmera aparecia pequena e depois crescia** (Safari e Chrome no iPhone): a tela inicial fica visível até o vídeo mostrar 6 quadros (máx. 1,5 s) e sai com fade. `src/main.ts` (`quadrosProntos`, `sairTelaInicial`).
- **IA baixada de novo a cada publicação**: o service worker passou a ter dois caches, **app** (muda a cada publicação) e **IA** (`public/modelos/`, só muda quando um modelo muda). `src/pwa/service-worker.js`, `vite.config.ts`.

## Parte 4 — Etapa A: acabamentos (03/12/2026)

| Passo | O quê | Arquivos |
|---|---|---|
| A1 | Barra de carregamento por bytes baixados (antes ficava parada em ~55% durante os 14 MB da MobileNet) | `src/motor/extratores.ts` (só o download) |
| A2 | Barra do navegador preta enquanto a câmera está aberta | `src/main.ts` (`corDaBarra`) |
| A3 | Rega/Luz viram uma coluna quando não cabem duas de 150px (≈ 320px) | `src/estilo.css` |

Sobre a A1: o TF.js aceita um `fetch` próprio (`fetchFunc`). O do app só conta os bytes à medida que chegam e entrega ao TF.js exatamente os mesmos dados. Conferido: o vetor híbrido sai idêntico (diferença 0) ao do carregamento antigo. `PESO_DOWNLOAD` agora traz o tamanho real de cada rede em MB.

**Pendências:**
- A barra do navegador não volta à cor do tema porque a câmera não fecha hoje. Isso entra com o item 13 (ligar e desligar a câmera ao trocar de aba).

## Parte 5 — Etapa B: protótipo da navegação (03/12/2026)

Protótipo navegável, **sem IA e sem câmera**, para validar o fluxo antes de mexer no app (itens 12, 13 e 14).
Usa os tokens, as fontes e o catálogo reais. Não entra no build: o app publicado não muda.

- Arquivos: `prototipo/navegacao.html`, `prototipo/navegacao.ts`, `prototipo/navegacao.css` e `prototipo/estilos.css` (estilos B a E).
- Abrir no computador: `npm run dev` → `http://localhost:5173/prototipo/navegacao.html`.
- Abrir no celular (mesma rede Wi-Fi): `npm run dev:celular` → `https://<IP do computador>:5173/prototipo/navegacao.html`.

O que dá para testar:
- **Início**: atalho grande para Identificar, plantas salvas recentemente, plantas do guia e engrenagem de Configurações.
- **Identificar**: tela imersiva, sem a barra inferior, com o ✕ para sair. O botão tracejado "Planta encontrada" simula o reconhecimento e abre a folha com "Salvar na coleção" e "Ver todos os cuidados".
- **Minha coleção**: estado vazio e lista com a data em que cada planta foi salva. O número no ícone da barra mostra quantas há.
- **Detalhe da planta**: página completa, aberta pelo guia, pela coleção ou pela folha da câmera.
- **Configurações**: tema Sistema / Claro / Escuro (2B), apagar a coleção e licenças de terceiros.
- **Ciclo da câmera (13)**: liga ao entrar em Identificar e desliga ao sair. A barra do navegador fica preta na câmera e volta à cor do tema ao sair.

### Perguntas para validar (marque uma opção ou escreva a sua)

| # | Pergunta | Opções | Recomendação |
|---|---|---|---|
| B1 | O app deve abrir no **Início** ou direto na **câmera**? | A) Início · B) Câmera | **A**. A IA carrega enquanto a pessoa vê o Início. |
| B2 | O ✕ da câmera volta para onde? | A) Sempre para o Início · B) Para a aba de onde a pessoa veio | **B** |
| B3 | Como salvar na coleção? | A) Botão "Salvar" (manual) · B) Toda planta reconhecida é salva sozinha | **A**. Evita encher a coleção com testes. |
| B4 | Planta salva duas vezes | A) Uma entrada por planta · B) Uma entrada por vez que foi vista (histórico) | **A** |
| B5 | O que guardar na coleção | A) Planta + data · B) Também a foto do momento | **A agora**. A foto pesa (ver item 8). |
| B6 | "Ver todos os cuidados" na câmera | A) Abre a página completa e fecha a câmera · B) A folha cresce e mostra tudo, sem sair da câmera | **B**. Como o cartão de hoje, com rolagem. |
| B7 | Configurações: falta alguma opção? | Escreva | Tema, apagar coleção, licenças e versão. |
| B8 | Nomes e ícones da barra inferior (Início · Identificar · Minha coleção) estão claros? | Sim / Ajustar | Sim |
| B9 | Algo que você estranhou ao usar? | Escreva | — |

### Respostas (teste no celular, 03/12/2026)

| # | Decisão |
|---|---|
| B1 | **Abre no Início.** |
| B2 | **O ✕ volta sempre ao Início** (opção A, diferente da recomendação). |
| B3 | **Salvar é manual.** |
| B4 | **Uma entrada por planta.** |
| B5 | **Planta + data** (sem foto por enquanto). |
| B6 | **A folha cresce** e mostra cuidados e curiosidade, sem sair da câmera. |
| B7 | Nada falta em Configurações por enquanto. |
| B8 | Nomes e ícones da barra inferior aprovados. |
| B9 | O Início parecia confuso e "feito por IA": duas listas quase iguais ("Salvas recentemente" e "Plantas no guia"), título e chamada sem graça. Pedido: algo mais **aconchegante, rústico e atrativo**. |

### Ajustes no protótipo após as respostas

- **B6**: "Ver todos os cuidados" agora expande a folha até quase o topo da tela, com cuidados e curiosidade. O conteúdo rola por dentro e os botões ficam fixos embaixo. "Mostrar menos" recolhe a folha. A câmera continua ligada atrás, e o ✕ fica visível.
- **B9, Início redesenhado** (2ª versão, para validar de novo):
  - **Saudação pela hora** ("☀️ Bom dia", "🌤️ Boa tarde", "🌙 Boa noite") e título **"Seu cantinho verde"**.
  - **Convite** em cartão sálvia-claro com um vaso de barro desenhado: "Quem é essa planta?", texto curto e botão **"Abrir câmera"**. Substitui o bloco verde chapado "Identificar uma planta". O aviso "IA pronta · sem internet" foi para dentro do convite.
  - **"Você sabia?"**: um bilhete de papel com a curiosidade de uma planta do guia, que muda uma vez por dia e leva à página dela.
  - **Uma lista só**: "Plantas que eu reconheço", em vasinhos de barro sobre uma prateleira de madeira. As plantas já salvas mostram "✓ Na coleção". "Salvas recentemente" saiu do Início, porque isso já é a aba Minha coleção.
  - **Cores novas** (só no protótipo, para decoração e fundos): barro, madeira, papel e três verdes de folha, com versões para o tema escuro. Se forem aprovadas, entram em `src/tokens.css`. Todo texto continua com as cores de texto do DS (AA conferido em 320px nos dois temas).

Perguntas da 2ª rodada:

| # | Pergunta | Opções |
|---|---|---|
| B10 | O novo Início ficou aconchegante o bastante? | Sim / Mais rústico / Menos |
| B11 | Manter o "Você sabia?" diário no Início? | Sim / Não |
| B12 | A prateleira com vasinhos funciona como lista do guia? | Sim / Prefiro lista |
| B13 | Levar o mesmo estilo (vasinhos, papel, madeira) para Minha coleção e para o detalhe? | Sim / Só no Início |

### Respostas da 2ª rodada (03/12/2026)

| # | Resposta |
|---|---|
| B10 | Melhorou, mas: a **linha marrom** embaixo da prateleira não faz sentido, e tocar nela abre a planta mais próxima. Alguns **textos mal escritos** ("Quem é essa planta?"). Com "Ver todos os cuidados" aberto, aparecem **dois ✕** (câmera e folha), o que confunde. Testar a ficha em **tela cheia**. |
| B11 | **Manter o "Você sabia?" diário.** Vai ficar melhor com mais plantas. |
| B12 | A prateleira é boa, mas falta ver como fica **com um guia grande**. |
| B13 | Mostrar **3 a 4 estilos além do atual**, com categorias, para escolher um final. |

### Ajustes da 3ª rodada

- **Prateleira**: a tábua de madeira saiu. Cada planta é um cartão inteiro clicável.
- **Textos revisados**:

  | Antes | Agora |
  |---|---|
  | Quem é essa planta? | Que planta é essa? |
  | Aponte a câmera para as folhas e eu conto como cuidar dela. | Aponte a câmera para as folhas e descubra o nome e os cuidados. |
  | IA pronta · sem internet | Funciona sem internet |
  | "Você sabia?" sem dizer de qual planta | "Você sabia?" com o nome da planta em destaque |
  | Conhecer a Espada-de-são-jorge › (o "a" errava com "o Antúrio") | Ler a ficha completa › |
  | Plantas que eu reconheço · 3 espécies | Plantas do guia · Ver todas (3) |
  | Fulana salva na coleção | Fulana foi para a sua coleção |

- **Ficha em tela cheia (B10)**: "Ver todos os cuidados" abre a ficha cobrindo a tela toda. O ✕ da câmera some, e só existe um controle, o ⌄ no topo ("Voltar para a câmera"). O botão "Salvar na coleção" fica fixo embaixo. A câmera continua ligada atrás.
- **Guia grande (B12)**: o Início mostra até **8 plantas** na prateleira (3 por tela, rolando para o lado) e um cartão **"+N Ver todas"**. "Ver todas" leva à nova página **Plantas do guia**, com busca pelo nome (sem diferença de acento ou maiúscula) e uma grade com todas as plantas. Para testar, ligue "Simular guia grande" no botão do topo, que acrescenta 21 plantas de exemplo.
- **5 estilos para escolher (B13)**: toque em **"Protótipo · A · Rústico ▾"** no topo. O estilo muda **todas as telas** (Início, guia, coleção, detalhe, ficha da câmera e Configurações) e funciona nos dois temas.

  | Código | Nome | Categoria | Ideia |
  |---|---|---|---|
  | A | Rústico | Natural · Aconchegante | Vaso de barro, bilhete de papel (versão atual) |
  | B | Caderno de campo | Vintage · Editorial | Papel pautado, fita adesiva, etiquetas de herbário, desenho em traço de tinta, letra de máquina de escrever |
  | C | Aquarela | Artístico · Suave | Manchas de tinta em tons pastel, plantas sobre uma mancha da cor delas, cantos bem arredondados |
  | D | Estufa | Moderno · Minimalista | Limpo e arejado, sem ilustração, títulos sem serifa, blocos claros |
  | E | Lúdico | Divertido · Colorido | Figurinhas com contorno grosso, cores fortes alternadas, sombras chapadas |

  Conferido: os 5 estilos × 2 temas × todas as telas, em 375px e 320px, sem falha de contraste (AA), toque abaixo de 44px ou rolagem para o lado. O app real não mudou (build idêntico).
  Para abrir direto num estilo: `.../prototipo/navegacao.html?estilo=caderno` (rustico, caderno, aquarela, estufa, ludico).

Perguntas da 3ª rodada:

| # | Pergunta |
|---|---|
| B14 | Qual estilo fica (A, B, C, D ou E)? Pode ser uma mistura, por exemplo "cores do C com os cartões do E". |
| B15 | A ficha em tela cheia na câmera ficou clara, com um só botão para voltar? |
| B16 | Até 8 plantas no Início + "Ver todas" com busca resolve o guia grande? |
| B17 | Algum texto ainda soa estranho? |

### Respostas da 3ª rodada (03/12/2026)

| # | Resposta |
|---|---|
| B14 | Gostou do **A · Rústico** e do **E · Lúdico**, ainda sem decidir. Pediu uma **mistura dos dois** como mais uma opção. |
| B15 | A ficha em tela cheia ficou boa, mas faltava poder **minimizar** ou **fechar e voltar ao Início**. |
| B16 | **Aprovado**: carrossel com até 8 plantas + "Ver todas" com busca. |
| B17 | **Textos aprovados.** |

### Ajustes da 4ª rodada

- **Ficha em tela cheia (B15)**: no topo, uma barra com dois botões com nome. À esquerda, **⌄ Minimizar** volta para a câmera com a folha pequena. À direita, **Fechar ✕** volta ao Início e desliga a câmera, seguindo a B2. O ✕ redondo da folha só aparece quando ela está pequena, então nunca há dois ✕ na tela.
- **Novo estilo F · Rústico lúdico** (Aconchegante · Divertido). O que vem de cada um:

  | Do Rústico (A) | Do Lúdico (E) | Para combinar |
  |---|---|---|
  | Fundo creme quente, vaso de barro, bilhete de papel, verdes de folha, títulos serifados | Contorno grosso, sombra chapada deslocada, cores alternadas nos cartões, o "afundar" ao tocar | Contorno **marrom-tinta** (não preto); cores alternadas **terrosas** (sálvia, mostarda, terracota, argila) em vez de neon; o vaso vira "figurinha" com contorno e leve inclinação; no escuro, contorno bege suave e sombra quase preta |

  Coerência conferida tela por tela: Início, guia, coleção, detalhe, Configurações, folha da câmera e ficha em tela cheia usam o mesmo contorno e a mesma sombra em todos os cartões, botões e halos. A câmera continua escura e sem sombras sobre o vídeo. Os selos (toxicidade, certeza) seguem sem contorno, como no Lúdico, porque são etiquetas e não botões.
- Conferido: 6 estilos × 2 temas × todas as telas (folha pequena e ficha em tela cheia), em 375px e 320px. Não houve falha de contraste AA, toque abaixo de 44px nem rolagem para o lado.

Perguntas da 4ª rodada:

| # | Pergunta |
|---|---|
| B18 | Qual estilo fica: A, E ou F? Se for o F, algo dele ainda parece fora do lugar? |
| B19 | Minimizar / Fechar na ficha ficou claro? |

### Respostas da 4ª rodada (03/12/2026)

| # | Resposta |
|---|---|
| B18 | **Estilo E · Lúdico.** É alegre e colorido. O F agradou, mas perde um pouco dessa alegria. |
| B19 | Minimizar e Fechar ficaram claros. |

**Decisão final do protótipo:** o app real adota o estilo **E · Lúdico** (contorno de 2px, sombra chapada, cores alternadas fortes e "figurinhas"), com a ficha em tela cheia, a barra Minimizar/Fechar, o carrossel de 8 plantas + "Ver todas", o "Você sabia?" diário e a busca do guia.

Próximo passo: levar a navegação (itens 12, 13 e 14) e os tokens do estilo E para o app, sem mexer na lógica de reconhecimento.

## Parte 6 — Plano: navegação no app real (itens 12, 13 e 14)

Ordem proposta, cada passo testável sozinho:

1. **Tokens do estilo E** — passar as cores, o contorno de 2px e a sombra chapada do Lúdico para `src/tokens.css` (claro e escuro) e atualizar as metas `theme-color`. Sem mudar telas ainda.
2. **Estrutura de telas** — `index.html` ganha Início, Coleção, Configurações, Guia e Detalhe, com a barra de navegação inferior. A tela de carregamento atual vira o "convite" do Início (a IA continua carregando em segundo plano, com a barra de progresso dentro do convite).
3. **Roteamento por hash** — novo `src/rotas.ts` (`#/inicio`, `#/identificar`, `#/colecao`, `#/config`, `#/guia`, `#/planta/<id>`), copiado do protótipo.
4. **Ciclo da câmera** — `#/identificar` liga a câmera; sair dela para as trilhas (`track.stop()`), pausa o loop e restaura `theme-color`. A máquina de estados e o motor não mudam: só passam a ser ligados e desligados pela rota.
5. **Ficha em tela cheia** — o cartão atual ganha "Ver todos os cuidados", tela cheia e a barra Minimizar/Fechar do protótipo. O gesto de arrastar continua.
6. **Coleção** — `src/colecao.ts` com `localStorage` (uma entrada por planta, com data), botão Salvar manual e toast.
7. **Início, Guia e Configurações** — "Você sabia?" diário, carrossel de 8 + "Ver todas", busca sem acento, tema (sistema/claro/escuro) e licenças.
8. **Verificação** — varredura de acessibilidade nos dois temas em 375 e 320px, teste do fluxo câmera → ficha → salvar → coleção, e build com o service worker atualizado (a troca de `index.html` muda o hash do cache do app, o cache da IA não muda).

Não muda: `src/motor/`, os modelos, `src/estados.ts` e a lógica de `analisarQuadro`/`loop`.

### Implementação no app (03/12/2026)

Os passos 1 a 8 do plano foram feitos:

| Arquivo | O que mudou |
|---|---|
| `src/tokens.css` | Cores do Lúdico nos temas claro e escuro, `--lu-*` (cores alternadas), contorno `--cor-borda` (tinta) e sombra chapada `--sombra-1/2`. |
| `index.html` | Telas Início, Identificar, Minha coleção, Guia, Detalhe e Configurações, com a barra inferior. A tela de carregamento saiu: o andamento da IA aparece no convite do Início. |
| `src/estilo.css` | Telas no estilo Lúdico + HUD da câmera. A ficha ganhou tela cheia com a barra Minimizar/Fechar. |
| `src/navegacao.ts` (novo) | Rotas por endereço, Início (saudação, "Você sabia?" do dia, prateleira de 8 + "Ver todas"), busca sem acento, detalhe, coleção, tema e aviso. |
| `src/colecao.ts` (novo) | Coleção no `localStorage` (uma entrada por planta, com data), com cópia em memória para o modo privado. |
| `src/main.ts` | A câmera liga em `#/identificar` e, ao sair, para as faixas, para o loop e recomeça a máquina de estados (assim a mesma planta pode abrir de novo). A ficha tem Salvar e "Ver todos os cuidados". |
| `public/manifest.webmanifest` | Cor de abertura do app instalado em creme. |

Não mudou: `src/motor/`, os modelos, `src/estados.ts` e a análise de cada quadro. O cache da IA no service worker continua `ia-8594c77def9f` (ninguém baixa as redes de novo); só o cache do app muda.

Teste no computador (câmera simulada com uma foto local de antúrio): reconhecimento → ficha → salvar → tela cheia → Minimizar → Fechar → Início, e de volta à câmera. Varredura de contraste, área de toque e rolagem lateral em todas as telas, nos dois temas, em 375 e 320px: nenhum problema. Falta o teste no celular com a câmera de verdade.

### Ajustes após o teste no celular (04/12/2026)

| Pedido | O que mudou |
|---|---|
| Voltar a tela de abertura | A abertura voltou (estilo Lúdico): carrega a IA com a barra de progresso e libera **Começar** quando termina. "Começar" pede a câmera e entra no Início. |
| Permissão da câmera a toda hora, com atraso | A câmera é pedida **uma vez**, no "Começar", e reaproveitada. Sair de Identificar só pausa o vídeo e desativa a faixa (sem imagem e sem análise); voltar mostra a imagem em ~0,2 s, sem novo pedido nem "Abrindo a câmera…". Se o sistema encerrar a câmera (app em segundo plano por muito tempo), ela é pedida de novo na próxima entrada. Isto substitui o "desliga de verdade ao sair" do item 13. |
| Textos maiores em Cuidados/Curiosidade | Sem pop-up: as caixas crescem com o texto. Na ficha em tela cheia, o meio rola entre a barra Minimizar/Fechar e o botão Salvar, que ficam fixos; no Detalhe, a página inteira rola. Testado com textos 4× maiores. |
| Fontes em outra aba | Os links já usam `target="_blank"`. No navegador abrem em aba nova; com o app instalado na tela inicial, o próprio celular abre numa janela por cima do app (com "OK"/"Concluído" para voltar), e o app continua aberto. |

### Segunda rodada no celular (04/12/2026)

| Pedido | O que mudou |
|---|---|
| HTML sem estilo aparece por um instante | Causa: o CSS era importado pelo `main.ts`. No servidor de desenvolvimento ele só entra depois de o script carregar. Agora vem por `<link rel="stylesheet">` no `<head>`, que segura a pintura até o estilo chegar; no build, o Vite gera o mesmo `<link>`. O `<head>` também tem a cor de fundo e um script de uma linha que aplica o tema salvo (`plantas-tema`) antes do primeiro quadro, para o tema escuro forçado não piscar claro. |
| Contorno no botão "Começar" | Era o anel de foco: o app dava foco ao botão quando a IA terminava, e o Safari mostrava o anel. O foco automático saiu. O anel continua para quem navega pelo teclado. |
| Ícone verde de câmera fora de Identificar | É esperado: o app mantém a câmera reservada (pausada, sem imagem e sem análise) para não pedir a permissão de novo. A decisão continua em aberto: manter, ou desligar de verdade ao sair (e o celular volta a pedir). |
| Sombras um pouco menores | `--sombra-1` de 3px para 2px e `--sombra-2` de 4px para 3px. O "afundar" ao tocar desce 1px (sombra de 1px). Comparação em `prototipo/comparacao-sombras.png`. |

### Terceira rodada no celular (04/12/2026)

| Pedido | O que mudou |
|---|---|
| Câmera reservada sem pesar na bateria nem no desempenho | Fora de Identificar, o vídeo é solto (`srcObject = null`) e pausado e a faixa é desativada: nada é decodificado, desenhado ou analisado. Depois de **10 minutos** fora de Identificar, a câmera é liberada de vez (`stop()`). Só nesse caso ela é pedida de novo na entrada seguinte. |
| Não pedir a câmera a cada entrada | Confirmado no teste: três entradas em Identificar fizeram uma única chamada a `getUserMedia`. |
| Sombras menores | Confirmado: `--sombra-1` 2px e `--sombra-2` 3px nos três blocos de tema. |
| "Certeza alta" / "Provável" confusos | O selo agora fala com a pessoa. **"A IA tem quase certeza"**, com ícone de visto, em verde. **"A IA acha que é esta"**, com ícone de "?", em amarelo, e uma linha abaixo: "A IA não tem certeza. Aproxime a câmera das folhas para confirmar, ou compare com a descrição abaixo." |
| Câmera presa pequena até sair e voltar | Causa provável: ao voltar, o app reaproveitava o vídeo pausado, e no iPhone os primeiros quadros saem no tamanho original da câmera. Agora o vídeo é religado a cada entrada e fica escondido até mostrar alguns quadros. Se o tamanho da imagem mudar com a câmera já na tela (evento `resize`), o app força o vídeo a se redesenhar ocupando a tela. Testado no computador com uma câmera simulada que começa em 160×120 e passa para 1280×720. Falta confirmar no iPhone. |

### Quarta rodada no celular (04/12/2026)

| Pedido | O que mudou |
|---|---|
| Câmera pequena a partir da 2ª entrada, até recarregar (iOS Safari) | A correção anterior (religar a câmera no mesmo `<video>`) piorou: no Safari do iOS, só a primeira ligação num `<video>` novo sai no tamanho da tela; as seguintes mostram a imagem no tamanho original, no meio. Agora cada entrada em Identificar troca o `<video>` por uma cópia nova (`cloneNode`, mesmos atributos `playsinline muted autoplay`), como na primeira vez. O ajuste por `object-fit` no evento `resize` saiu. A câmera continua pedida uma vez só. Falta confirmar no iPhone. |
| Selo de certeza mais simples | **"Certeza da IA: ALTA"** (verde, ícone de visto) e **"Certeza da IA: MÉDIA"** (amarelo, ícone de "?"). A linha de explicação saiu. "Média" em vez de "Baixa" porque a ficha só abre com confiança acima de 60% (`LIMIAR_PLANTA`). |
