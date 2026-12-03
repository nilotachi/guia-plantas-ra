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

**Pendências observadas:**
- Testar no celular com a câmera real (`npm run dev:celular`).
- Android, tema claro: a barra do navegador fica creme sobre a câmera escura. Opcional: deixar a barra escura enquanto a câmera estiver aberta.
- Em 320px os textos do cartão ficam apertados (o nome em 2 linhas, "Sol ou meia-sombra" em 3). Opcional: Rega/Luz em uma coluna em telas estreitas.
