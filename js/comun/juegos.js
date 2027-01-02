// Juegos de las secciones «Rutas» y «Level caps». Salen agrupados por región en la barra de arriba.
// Los datos de cada uno están en js/rutas/datos.js y js/levelcaps/datos.js (con el mismo id).
// «nombre» es el del idioma de la web (es: en español; en: en inglés).

import { enIngles } from "./idioma.js";

const conNombre = (lista) => lista.map((cada) => ({ ...cada, nombre: enIngles ? cada.en : cada.es }));

export const REGIONES = conNombre([
  { id: "kanto", es: "Kanto", en: "Kanto" },
  { id: "johto", es: "Johto", en: "Johto" },
  { id: "hoenn", es: "Hoenn", en: "Hoenn" },
  { id: "sinnoh", es: "Sinnoh", en: "Sinnoh" },
  { id: "teselia", es: "Teselia", en: "Unova" },
  { id: "kalos", es: "Kalos", en: "Kalos" },
  { id: "alola", es: "Alola", en: "Alola" },
  { id: "galar", es: "Galar", en: "Galar" },
  { id: "paldea", es: "Paldea", en: "Paldea" },
  // Juegos hechos por fans (ROM hacks y juegos de PC), aparte de las regiones
  { id: "fangames", es: "Fangames", en: "Fangames" }
]);

export const JUEGOS = conNombre([
  { id: "frlg", es: "Rojo Fuego / Verde Hoja", en: "FireRed / LeafGreen", region: "kanto" },
  { id: "hgss", es: "HeartGold / SoulSilver", en: "HeartGold / SoulSilver", region: "johto" },
  { id: "oras", es: "Rubí Omega / Zafiro Alfa", en: "Omega Ruby / Alpha Sapphire", region: "hoenn" },
  { id: "dp", es: "Diamante / Perla", en: "Diamond / Pearl", region: "sinnoh" },
  { id: "platino", es: "Platino", en: "Platinum", region: "sinnoh" },
  { id: "bdsp", es: "Diamante Brillante / Perla Reluciente", en: "Brilliant Diamond / Shining Pearl", region: "sinnoh" },
  { id: "bw", es: "Negro / Blanco", en: "Black / White", region: "teselia" },
  { id: "b2w2", es: "Negro 2 / Blanco 2", en: "Black 2 / White 2", region: "teselia" },
  { id: "xy", es: "X / Y", en: "X / Y", region: "kalos" },
  { id: "sm", es: "Sol / Luna", en: "Sun / Moon", region: "alola" },
  { id: "usum", es: "Ultrasol / Ultraluna", en: "Ultra Sun / Ultra Moon", region: "alola" },
  { id: "swsh", es: "Espada / Escudo", en: "Sword / Shield", region: "galar" },
  { id: "anil", es: "Pokémon Añil", en: "Pokémon Añil", region: "fangames" },
  { id: "vitro", es: "Pokémon GS Vitro", en: "Pokémon GS Vitro", region: "fangames" },
  { id: "boundless", es: "Pokémon Boundless Black 2", en: "Pokémon Boundless Black 2", region: "fangames" }
]);

// La región en la que se juega un locke ({ juego, juegoOtro, juegoPropio }), o "": la del juego de la web, la de los
// fangames y, en los escritos a mano («Pokémon Escarlata»), por su nombre (en español o en inglés). Para los logros
const REGION_DE_FANGAME = { anil: "kanto", vitro: "johto", boundless: "teselia" };
const PISTAS_DE_REGION = [
  ["paldea", /paldea|escarlata|purpura|scarlet|violet/],
  ["galar", /galar|espada|escudo|sword|shield/],
  ["alola", /alola|\bsol\b|\bluna\b|ultra ?sol|ultra ?luna|\bsun\b|\bmoon\b|usum/],
  ["kalos", /kalos|pokemon [xy]\b|^[xy]$|\bx ?\/ ?y\b|\bxy\b|(leyendas|legends):? z/],
  ["teselia", /teselia|unova|negro|blanco|\bblack\b|\bwhite\b|b2w2/],
  ["sinnoh", /sinnoh|hisui|diamante|perla|platino|diamond|pearl|platinum|bdsp|arceus/],
  ["hoenn", /hoenn|rubi\b|zafiro|esmeralda|ruby|sapphire|emerald|oras/],
  ["johto", /johto|\boro\b|\bplata\b|cristal|heart ?gold|soul ?silver|\bgold\b|\bsilver\b|crystal|hgss|vitro/],
  ["kanto", /kanto|\brojo\b|\bazul\b|amarillo|verde hoja|fire ?red|leaf ?green|\bred\b|\bblue\b|\byellow\b|let'?s go|\banil\b/]
];

export function regionDe({ juego, juegoOtro, juegoPropio } = {}) {
  const conocido = JUEGOS.find((cada) => cada.id === juego);
  if (conocido) return REGION_DE_FANGAME[juego] || (conocido.region === "fangames" ? "" : conocido.region);
  const nombre = String(juegoOtro || (juegoPropio && juegoPropio.nombre) || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
  const pista = nombre && PISTAS_DE_REGION.find(([, patron]) => patron.test(nombre));
  return pista ? pista[0] : "";
}

// Los juegos de los que se sabe leer la partida guardada (js/partida/partidas.js) y, de ellos, en los que se ve si se ha
// entrado en el Salón de la Fama (js/partida/convertir.js, controlDe)
export const JUEGOS_LEIBLES = ["frlg", "dp", "platino", "hgss", "bw", "b2w2", "xy", "oras", "sm", "usum", "swsh", "bdsp", "vitro", "anil", "boundless"];
export const JUEGOS_CON_LIGA = ["frlg", "dp", "platino", "hgss", "bw", "b2w2", "xy", "oras", "sm", "usum", "boundless"];

// La generación de cada juego, para lo que cambia de una a otra (Brecha Negra en el análisis).
// Los fangames (Añil, GS Vitro, Boundless Black 2), sin generación.
const GENERACIONES = {
  frlg: 3, hgss: 4, dp: 4, platino: 4, bw: 5, b2w2: 5, xy: 6, oras: 6, sm: 7, usum: 7, swsh: 8, bdsp: 8
};

// null si no se sabe
export function generacionDeJuego(id) {
  return GENERACIONES[id] || null;
}

// Nombre de un juego por su id (o el id, si no es uno de la web)
export function nombreDeJuego(id) {
  const juego = JUEGOS.find((cada) => cada.id === id);
  return juego ? juego.nombre : id;
}
