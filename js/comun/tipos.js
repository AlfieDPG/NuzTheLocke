import { idioma } from "./idioma.js";

export const coloresTipo = {
  normal: "#a8a77a", fire: "#ee8130", water: "#6390f0", electric: "#f7d02c",
  grass: "#7ac74c", ice: "#96d9d6", fighting: "#c22e28", poison: "#a33ea1",
  ground: "#e2bf65", flying: "#a98ff3", psychic: "#f95587", bug: "#a6b91a",
  rock: "#b6a136", ghost: "#735797", dragon: "#6f35fc", dark: "#705746",
  steel: "#b7b7ce", fairy: "#d685ad"
};

// Siempre en español: para lo que se guarda (p. ej. «Tipo Fuego» en las formas de Arceus)
export const TIPOS_ES = {
  normal: "Normal", fire: "Fuego", water: "Agua", electric: "Eléctrico",
  grass: "Planta", ice: "Hielo", fighting: "Lucha", poison: "Veneno",
  ground: "Tierra", flying: "Volador", psychic: "Psíquico", bug: "Bicho",
  rock: "Roca", ghost: "Fantasma", dragon: "Dragón", dark: "Siniestro",
  steel: "Acero", fairy: "Hada"
};

export const TIPOS_EN = Object.fromEntries(
  Object.keys(TIPOS_ES).map((tipo) => [tipo, tipo.charAt(0).toUpperCase() + tipo.slice(1)])
);

// Los nombres oficiales en francés e italiano; en portugués, los que usa la comunidad (los juegos no están en portugués)
export const TIPOS_OTROS = {
  fr: {
    normal: "Normal", fire: "Feu", water: "Eau", electric: "Électrik", grass: "Plante", ice: "Glace", fighting: "Combat",
    poison: "Poison", ground: "Sol", flying: "Vol", psychic: "Psy", bug: "Insecte", rock: "Roche", ghost: "Spectre",
    dragon: "Dragon", dark: "Ténèbres", steel: "Acier", fairy: "Fée"
  },
  it: {
    normal: "Normale", fire: "Fuoco", water: "Acqua", electric: "Elettro", grass: "Erba", ice: "Ghiaccio", fighting: "Lotta",
    poison: "Veleno", ground: "Terra", flying: "Volante", psychic: "Psico", bug: "Coleottero", rock: "Roccia", ghost: "Spettro",
    dragon: "Drago", dark: "Buio", steel: "Acciaio", fairy: "Folletto"
  },
  pt: {
    normal: "Normal", fire: "Fogo", water: "Água", electric: "Elétrico", grass: "Planta", ice: "Gelo", fighting: "Lutador",
    poison: "Venenoso", ground: "Terrestre", flying: "Voador", psychic: "Psíquico", bug: "Inseto", rock: "Pedra", ghost: "Fantasma",
    dragon: "Dragão", dark: "Sombrio", steel: "Aço", fairy: "Fada"
  }
};

// Para enseñar: en el idioma de la web (el nombre viene de cuando solo había español)
export const tiposEs = idioma === "es" ? TIPOS_ES : TIPOS_OTROS[idioma] || TIPOS_EN;

// Los tipos de un Pokémon (los de hoy) como eran en los juegos de esa generación. Hasta la 5.ª no había
// Hada: los que hoy son Hada pura eran Normal (Clefairy, Togepi, Snubbull) y los que la tienen de segundo
// tipo, solo el primero (Marill, Gardevoir, Mawile). Los Rotom con forma, en la 4.ª, eran Eléctrico y
// Fantasma. gen null (un fangame): los de hoy.
const ROTOM_CON_FORMA = new Set([10008, 10009, 10010, 10011, 10012]);

export function tiposEnGeneracion(tipos, gen, idForma = 0) {
  if (!gen || gen >= 6) return tipos;
  if (gen === 4 && ROTOM_CON_FORMA.has(Number(idForma))) return ["electric", "ghost"];
  return tipos.map((tipo, i) => (tipo !== "fairy" ? tipo : i === 0 ? "normal" : "")).filter(Boolean);
}

// Copia en la propia web de los de duiker101/pokemon-type-svg-icons (pesan 1 KB cada uno
// y así no hay que ir a GitHub a por ellos). Tiene que ser una dirección completa: va en
// una variable CSS, y el navegador la resolvería desde la carpeta css/.
const URL_ICONOS_TIPO = new URL("../../img/tipos/", import.meta.url).href;

export function urlIconoTipo(tipo) {
  return `${URL_ICONOS_TIPO}${tipo}.svg`;
}

export function iconoTipo(tipo) {
  return `<span class="icono-tipo" style="--icono: url(${urlIconoTipo(tipo)})"></span>`;
}
