// Dados das plantas do guia.
// A ordem precisa bater com as classes do modelo: planta1, planta2, planta3...
// (No passo 2 isto vira o catálogo catalogo/plantas.json, com códigos fixos.)

export interface Planta {
  nome: string;
  cientifico: string;
  emoji: string;
  cor: string;
  rega: string;
  luz: string;
  pets: { toxica: boolean; texto: string };
  cuidados: string;
  curiosidade: string;
}

export const PLANTAS: Planta[] = [
  {
    // planta1
    nome: "Espada-de-São-Jorge",
    cientifico: "Dracaena trifasciata",
    emoji: "🗡️",
    cor: "#2e7d32",
    rega: "A cada 15–20 dias",
    luz: "Sol ou meia-sombra",
    pets: { toxica: true, texto: "Tóxica p/ pets" },
    cuidados: "Deixe a terra secar totalmente entre as regas. Excesso de água apodrece a raiz.",
    curiosidade: "Muito resistente: aguenta pouca luz e longos períodos sem água.",
  },
  {
    // planta2
    nome: "Samambaia",
    cientifico: "Nephrolepis sp.",
    emoji: "🌿",
    cor: "#558b2f",
    rega: "2–3 vezes por semana",
    luz: "Meia-sombra",
    pets: { toxica: false, texto: "Segura p/ pets" },
    cuidados: "Gosta de umidade: mantenha a terra úmida (não encharcada) e borrife as folhas em dias secos.",
    curiosidade: "As samambaias existem há mais de 300 milhões de anos, antes dos dinossauros.",
  },
  {
    // planta3
    nome: "Antúrio",
    cientifico: "Anthurium andraeanum",
    emoji: "❤️",
    cor: "#c62828",
    rega: "2 vezes por semana",
    luz: "Claridade sem sol direto",
    pets: { toxica: true, texto: "Tóxica p/ pets" },
    cuidados: "Regue quando a superfície da terra secar. Sol direto queima as folhas.",
    curiosidade: "A parte vermelha não é a flor: é uma folha modificada (bráctea). As flores ficam no pendão.",
  },
];
