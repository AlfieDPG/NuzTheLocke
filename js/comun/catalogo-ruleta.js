// ---------- Lo que se vende para la ruleta: sus efectos y sus diseños ----------
//
// Solo la lista (nombres, precios, colores) y cuál llevas puesto. Los dibujos van aparte, en js/comun/efectos-ruleta.js
// y js/comun/formas-ruleta.js, que pesan mucho y solo hacen falta en Ruleta, en la Tienda y al editar el perfil: esta
// lista la usa toda la web (js/comun/fichas.js), así que aquí no se importa nada de dibujar.
//
// Lo puesto se guarda con las ruletas (poketeams-ruletas-v1, «efecto» y «diseno»): así va a tu cuenta.

import { leer, escribir } from "./almacen.js";

export const CLAVE_RULETAS = "poketeams-ruletas-v1";

// Por familias: con el mismo precio, lo que tiene que ver sale junto (porPrecio, fichas.js).
// precio en Pokédólares. al: cuándo se ve: «cae» (al salir el resultado) o «gira» (mientras da vueltas) y al caer
export const EFECTOS_RULETA = [
  { id: "efecto-confeti", es: "Confeti", en: "Confetti", precio: 350, al: "cae" },
  { id: "efecto-estrellas", es: "Lluvia de estrellas", en: "Star shower", precio: 400, al: "cae" },
  { id: "efecto-burbujas", es: "Burbujas", en: "Bubbles", precio: 450, al: "cae" },
  { id: "efecto-nieve", es: "Nevada", en: "Snowfall", precio: 450, al: "cae" },
  { id: "efecto-botones", es: "Botones", en: "Buttons", precio: 450, al: "cae" },
  { id: "efecto-corazones", es: "Corazones", en: "Hearts", precio: 450, al: "cae" },
  { id: "efecto-palomitas", es: "Palomitas", en: "Popcorn", precio: 450, al: "cae" },
  { id: "efecto-caramelos", es: "Caramelos raros", en: "Rare Candies", precio: 450, al: "cae" },
  { id: "efecto-pokeballs", es: "Lluvia de Poké Balls", en: "Poké Ball rain", precio: 550, al: "cae" },
  { id: "efecto-petalos", es: "Pétalos de cerezo", en: "Cherry petals", precio: 550, al: "cae" },
  { id: "efecto-globos", es: "Globos", en: "Balloons", precio: 550, al: "cae" },
  { id: "efecto-serpentinas", es: "Serpentinas", en: "Streamers", precio: 550, al: "cae" },
  { id: "efecto-notas", es: "Notas musicales", en: "Music notes", precio: 550, al: "cae" },
  { id: "efecto-cartas", es: "Baraja al aire", en: "Flying cards", precio: 550, al: "cae" },
  { id: "efecto-ovillos", es: "Ovillos de lana", en: "Yarn balls", precio: 550, al: "cae" },
  { id: "efecto-chispas", es: "Chispas", en: "Sparks", precio: 600, al: "gira" },
  { id: "efecto-onda", es: "Onda expansiva", en: "Shockwave", precio: 600, al: "cae" },
  { id: "efecto-fantasmas", es: "Fantasmas", en: "Ghosts", precio: 600, al: "cae" },
  { id: "efecto-murcielagos", es: "Murciélagos", en: "Bats", precio: 600, al: "cae" },
  { id: "efecto-cometas", es: "Cometas al viento", en: "Kites", precio: 600, al: "cae" },
  // (2026-12-10: era «Luces arcoíris», que solo cambiaba las bombillas; el mismo id, para quien ya lo tenía)
  { id: "efecto-arcoiris", es: "Arcoíris", en: "Rainbow", precio: 700, al: "cae" },
  { id: "efecto-mariposas", es: "Mariposas", en: "Butterflies", precio: 700, al: "cae" },
  { id: "efecto-hojas", es: "Remolino de hojas", en: "Leaf whirl", precio: 700, al: "cae" },
  { id: "efecto-aviones", es: "Aviones de papel", en: "Paper planes", precio: 700, al: "cae" },
  { id: "efecto-enredadera", es: "Enredadera en flor", en: "Blooming vine", precio: 700, al: "cae" },
  { id: "efecto-digletts", es: "Diglett curiosos", en: "Peeking Diglett", precio: 700, al: "cae" },
  { id: "efecto-monedas", es: "Lluvia de monedas", en: "Coin shower", precio: 750, al: "cae" },
  { id: "efecto-huevos", es: "Eclosión", en: "Hatching", precio: 750, al: "cae" },
  { id: "efecto-pintura", es: "Bombas de pintura", en: "Paint bombs", precio: 750, al: "cae" },
  { id: "efecto-wooloos", es: "Wooloo rodantes", en: "Rolling Wooloo", precio: 750, al: "cae" },
  { id: "efecto-cremallera", es: "Cremallera", en: "Zipper", precio: 750, al: "cae" },
  { id: "efecto-fuegos", es: "Fuegos artificiales", en: "Fireworks", precio: 800, al: "cae" },
  { id: "efecto-meteoritos", es: "Meteoritos", en: "Meteors", precio: 800, al: "cae" },
  { id: "efecto-rayos", es: "Relámpagos", en: "Lightning", precio: 800, al: "cae" },
  { id: "efecto-agujas", es: "Aguja e hilo", en: "Needle and thread", precio: 800, al: "cae" },
  { id: "efecto-shiny", es: "Destellos shiny", en: "Shiny sparkles", precio: 800, al: "cae" }
];

export function efectoPuesto() {
  const valor = leer(CLAVE_RULETAS, null);
  return (valor && valor.efecto) || "";
}

export function ponerEfecto(id) {
  const valor = leer(CLAVE_RULETAS, null) || {};
  escribir(CLAVE_RULETAS, { ...valor, efecto: id || "" });
}

// ---------- Diseños de la ruleta (también se compran en la Tienda, estante «Ruleta») ----------
//
// Cambian los colores de las casillas (las que tienen un color elegido a mano lo conservan), el aro, su filo, las
// bombillas, la flecha (puntero) y también las formas: del aro, de las bombillas y del centro (forma: ver
// js/comun/formas-ruleta.js). Sin ninguno, la ruleta de siempre («Ruleta clásica»).

export const DISENOS_RULETA = [
  { id: "ruleta-pokeball", es: "Poké Ball", en: "Poké Ball", precio: 400,
    colores: ["#ee3b2e", "#fbfaf7", "#c9241c", "#e4e2ec"], aro: "#1c1a19", filo: "#f4f4f4", luces: "#ffc72e" , puntero: "#ee3b2e",
    forma: { aro: "bolas", luz: "bola", tamanoLuz: 0.8, sinLuz: [[36, 54], [126, 144], [216, 234], [306, 324]] } },
  { id: "ruleta-pastel", es: "Pastel", en: "Pastel", precio: 400,
    colores: ["#ffb3ba", "#ffdfba", "#ffffba", "#baffc9", "#bae1ff", "#d7baff"], aro: "#fffaf2", filo: "#94689c", luces: "#ff8fb4", puntero: "#ffb3ba",
    forma: { aro: "feston", luz: "corazon", radioLuz: 91.2, tamanoLuz: 0.94 } },
  { id: "ruleta-sandia", es: "Sandía", en: "Watermelon", precio: 400,
    colores: ["#f2505c", "#ffd9d4", "#4fae4c", "#ff8a86", "#f0fad0", "#2f8a40"], aro: "#4fae4c", filo: "#f0fad0", luces: "#fff0b0" , puntero: "#f2505c",
    forma: { aro: "sandia", luz: "pepita", radioLuz: 93.4, tamanoLuz: 0.8, sinLuz: [[34, 86]] } },
  { id: "ruleta-caramelo", es: "Bastón de caramelo", en: "Candy cane", precio: 450,
    colores: ["#e8304a", "#ffffff", "#6fd0a0", "#ffffff", "#ff7a8a", "#ffffff"], aro: "#ffffff", filo: "#e0283e", luces: "#3fbf90" , puntero: "#e8304a",
    forma: { aro: "caramelo", luz: "caramelo" } },
  { id: "ruleta-arcoiris", es: "Arcoíris", en: "Rainbow", precio: 450,
    colores: ["#f2505a", "#ff9a3c", "#ffd84a", "#6cc85a", "#4ab8e8", "#a468d8"], aro: "#5a78dc", filo: "#ffffff", luces: "#fffbe0" , puntero: "#ffd84a",
    forma: { aro: "arcoiris", luz: "estrella", radioLuz: 91.6, tamanoLuz: 0.9, sinLuz: [[104, 256], [284, 312]] } },
  { id: "ruleta-costura", es: "Costurero", en: "Sewing box", precio: 550,
    colores: ["#ff9ac0", "#fff0d8", "#6accd0", "#ffd866", "#a890f0", "#ffb890"], aro: "#ffd866", filo: "#ffd8e8", luces: "#ffeef6" , puntero: "#e8434c",
    forma: { aro: "costura", luz: "boton", radioLuz: 91.4, tamanoLuz: 0.86, sinLuz: [[125, 294], [304, 325], [20, 54]] } },
  { id: "ruleta-pizza", es: "Pizza", en: "Pizza", precio: 550,
    colores: ["#ffd25e", "#e8553a", "#fff0c0", "#6fb04a", "#ffb13a", "#c93a2a"], aro: "#dd9c46", filo: "#ffd668", luces: "#ff5a45" , puntero: "#e8553a",
    forma: { aro: "pizza", luz: "pepperoni", radioLuz: 91.6 } },
  { id: "ruleta-ficha", es: "Ficha de casino", en: "Casino chip", precio: 600,
    colores: ["#d02a3a", "#fff6e4", "#2a2430", "#f2b83a", "#2f7a48", "#fff6e4"], aro: "#d02a3a", filo: "#ffe08a", luces: "#ffe48a" , puntero: "#f2b83a",
    forma: { aro: "ficha", luz: "bola", radioLuz: 92.4, tamanoLuz: 0.8, sinLuz: [[43, 47], [88, 92], [133, 137], [178, 182], [223, 227], [268, 272], [313, 317]] } },
  { id: "ruleta-donut", es: "Dónut", en: "Donut", precio: 600,
    colores: ["#ff8fb8", "#fff0d6", "#8fd8ff", "#ffe27a", "#c89bff", "#ffb07a"], aro: "#d9a066", filo: "#ff8fb8", luces: "#fff3a8" , puntero: "#ff8fb8",
    forma: { aro: "donut", luz: "estrella", radioLuz: 91, tamanoLuz: 0.9 } },
  { id: "ruleta-retro", es: "Retro", en: "Retro", precio: 600,
    colores: ["#9bbc0f", "#306230", "#8bac0f", "#0f380f", "#c4d86a", "#4a7a2a"], aro: "#0f380f", filo: "#9bbc0f", luces: "#2f5a1e" , puntero: "#8bac0f",
    forma: { aro: "pixel", luz: "pixel", radioLuz: 92.6, tamanoLuz: 0.42 } },
  { id: "ruleta-noche", es: "Noche estrellada", en: "Starry night", precio: 600,
    colores: ["#1f3f8f", "#f2c53d", "#3f74c8", "#16285f", "#8fc0ea", "#e8962c"], aro: "#16285f", filo: "#f2c53d", luces: "#fff6a8" , puntero: "#f2c53d",
    forma: { aro: "nocturna", luz: "estrella", tamanoLuz: 0.72, sinLuz: [[102, 142], [222, 294], [306, 342]] } },
  { id: "ruleta-reloj", es: "Reloj antiguo", en: "Antique clock", precio: 600,
    colores: ["#f3e6c8", "#1f2f4d", "#c9962f", "#7a2030", "#e0cfa4", "#34507a"], aro: "#c08c30", filo: "#e8c060", luces: "#e09a24" , puntero: "#34507a",
    forma: { aro: "reloj", luz: "rombo" } },
  { id: "ruleta-fosil", es: "Yacimiento fósil", en: "Fossil dig", precio: 600,
    colores: ["#e8b46a", "#8a4f2c", "#fbeccb", "#c9773f", "#4f8f7c", "#e09a4a"], aro: "#c98a54", filo: "#f6dca8", luces: "#ffb02e" , puntero: "#ffb02e",
    forma: { aro: "fosil", luz: "ambar", radioLuz: 99.6, tamanoLuz: 0.75, sinLuz: [[27, 47]] } },
  { id: "ruleta-neon", es: "Neón", en: "Neon", precio: 700,
    colores: ["#ff3fc0", "#2a1a5e", "#1fe8ff", "#3a1a6e", "#ffe23a", "#1c2a6e"], aro: "#140b2a", filo: "#1fe8ff", luces: "#ffffff" , puntero: "#ff3fc0",
    forma: { aro: "neon", luz: "rombo", tamanoLuz: 0.62 } },
  { id: "ruleta-kecleon", es: "Kecleon escondido", en: "Hidden Kecleon", precio: 700,
    colores: ["#a4e06a", "#fff4b8", "#e0567c", "#6fb04a", "#ffd75a", "#d8f8a8"], aro: "#a4e06a", filo: "#d8f8a8", luces: "#fff0a8" , puntero: "#e0567c",
    forma: { aro: "kecleon", luz: "rombo", radioLuz: 88.4, tamanoLuz: 0.54, sinLuz: [[274, 292], [298, 334], [338, 356], [96, 114], [156, 174]] } },
  { id: "ruleta-circo", es: "Circo", en: "Circus", precio: 750,
    colores: ["#e0313f", "#fff4dc", "#2f6fd0", "#ffd23f", "#b81c2c", "#ffe9b8"], aro: "#e0313f", filo: "#ffd23f", luces: "#fff3a0" , puntero: "#2f6fd0",
    forma: { aro: "circo", luz: "bola" } },
  { id: "ruleta-oceano", es: "Océano", en: "Ocean", precio: 800,
    colores: ["#0b4f6c", "#14a3a8", "#f4dca0", "#1f6fb8", "#3fd6c6", "#ff8a6a"], aro: "#06283d", filo: "#bff6f0", luces: "#b4f6f0", puntero: "#14a3a8",
    forma: { aro: "olas", luz: "burbuja", radioLuz: 89.6, tamanoLuz: 0.62 } },
  { id: "ruleta-hielo", es: "Hielo", en: "Ice", precio: 800,
    colores: ["#dff6ff", "#a9e4ff", "#6cc6f0", "#c4efff", "#8fd3f4", "#4fb3e0"], aro: "#2f6f8f", filo: "#e8fbff", luces: "#4aa8e0" , puntero: "#6cc6f0",
    forma: { aro: "cristal", luz: "copo", radioLuz: 91.2, tamanoLuz: 0.9 } },
  { id: "ruleta-otono", es: "Otoño", en: "Autumn", precio: 800,
    colores: ["#f2a51e", "#a82a30", "#fbe6bc", "#dc5a24", "#8a5a2e", "#93a03a"], aro: "#6a3d1c", filo: "#f2b84a", luces: "#ffc34a" , puntero: "#dc4424",
    forma: { aro: "otono", luz: "bellota", tamanoLuz: 0.95 } },
  { id: "ruleta-sakura", es: "Sakura", en: "Sakura", precio: 800,
    colores: ["#ffc4d8", "#fff0f5", "#ff9fbf", "#fde2ea", "#f78fb3", "#ffe4ec"], aro: "#5a3a30", filo: "#ffc4d8", luces: "#fff0f5" , puntero: "#f78fb3",
    forma: { aro: "sakura", luz: "flor", radioLuz: 90.4, tamanoLuz: 0.8, sinLuz: [[276, 338], [40, 70], [105, 145], [198, 220], [232, 250]] } },
  { id: "ruleta-farolillos", es: "Noche de farolillos", en: "Lantern night", precio: 800,
    colores: ["#e8402f", "#2a1f5e", "#ffb03a", "#4a2a80", "#ff8ab0", "#fff0c4"], aro: "#a81e34", filo: "#ffcf5a", luces: "#ffe9a0" , puntero: "#ffb03a",
    forma: { aro: "farolillos", luz: "bola", radioLuz: 92.2, tamanoLuz: 0.72 } },
  { id: "ruleta-gatito", es: "Gatito", en: "Kitten", precio: 900,
    colores: ["#f4a552", "#fff5e8", "#ff9fa6", "#ffd98a", "#c96a20", "#ffe3cc"], aro: "#f4a552", filo: "#ffe0b8", luces: "#fff5e8" , puntero: "#ff7f9c",
    forma: { aro: "gatito", luz: "huella", radioLuz: 93, tamanoLuz: 0.9, sinLuz: [[155, 179], [186, 210]] } },
  { id: "ruleta-meowstic", es: "Dúo Meowstic", en: "Meowstic duo", precio: 900,
    colores: ["#3f62b4", "#fbfaff", "#f06ac0", "#8a6cf0", "#8ae0f8", "#4a2f90"], aro: "#33206a", filo: "#ff9ae0", luces: "#ffffff" , puntero: "#ff6ac8",
    forma: { aro: "meowstic", luz: "rombo", radioLuz: 92.1, tamanoLuz: 0.66 } },
  { id: "ruleta-perrito", es: "Perrito", en: "Puppy", precio: 900,
    colores: ["#e8434c", "#fff3df", "#b8713a", "#ffd36a", "#8fd0ee", "#f2d9b0"], aro: "#fff3df", filo: "#ffe8c8", luces: "#ffd36a" , puntero: "#e8434c",
    forma: { aro: "perrito", luz: "hueso", radioLuz: 92.6, tamanoLuz: 0.8, sinLuz: [[18, 72], [147, 171], [191, 215], [288, 342]] } },
  { id: "ruleta-fuego", es: "Fuego", en: "Fire", precio: 900,
    colores: ["#ff3b1f", "#ff7a00", "#ffb300", "#d41f1f", "#ff5a00", "#ffd000"], aro: "#3a0d05", filo: "#ffb300", luces: "#ffe08a" , puntero: "#ff7a00",
    forma: { aro: "llamas", luz: "llama", radioLuz: 90, tamanoLuz: 0.8 } },
  { id: "ruleta-trueno", es: "Tormenta eléctrica", en: "Thunderstorm", precio: 900,
    colores: ["#ffd60a", "#3b4256", "#ffe873", "#4fb8ff", "#ffb700", "#262a38"], aro: "#1c1e2b", filo: "#ffe14d", luces: "#fff6a8" , puntero: "#ffd60a",
    forma: { aro: "rayos", luz: "rayo" } },
  { id: "ruleta-planta", es: "Enredadera", en: "Overgrowth", precio: 900,
    colores: ["#3f9e3a", "#a8d86a", "#2f7d32", "#cfe8a0", "#5bb84a", "#8bc34a"], aro: "#4a3220", filo: "#7cc44f", luces: "#ffb3d1" , puntero: "#3f9e3a",
    forma: { aro: "enredadera", luz: "hoja" } },
  { id: "ruleta-colmena", es: "Colmena", en: "Beehive", precio: 900,
    colores: ["#f5b324", "#4a3018", "#ffd65a", "#e08a12", "#fff0b0", "#6b4520"], aro: "#5a3410", filo: "#ffd65a", luces: "#ffe9a0" , puntero: "#f5b324",
    forma: { aro: "colmena", luz: "celda" } },
  { id: "ruleta-koi", es: "Estanque de koi", en: "Koi pond", precio: 900,
    colores: ["#2f9a94", "#fff4e4", "#ff7a3a", "#1f6a78", "#ffd9b8", "#7cc4a8"], aro: "#1f7a86", filo: "#bfeee6", luces: "#ffb3cc" , puntero: "#ff7a3a",
    forma: { aro: "koi", luz: "loto", radioLuz: 97, tamanoLuz: 0.85, sinLuz: [[194, 222]] } },
  { id: "ruleta-dragon", es: "Dragón", en: "Dragon", precio: 900,
    colores: ["#1f8f70", "#ffc23a", "#0f5a48", "#e8604a", "#5fd0a4", "#fff0c4"], aro: "#0c4a3c", filo: "#ffc23a", luces: "#ffe08a" , puntero: "#ff8a3a",
    forma: { aro: "dragon", luz: "llama" } },
  { id: "ruleta-galaxia", es: "Galaxia", en: "Galaxy", precio: 900,
    colores: ["#2a1b5e", "#5b2a86", "#1b3a6b", "#8a3fa8", "#13204a", "#3f5fb8"], aro: "#0a0a1f", filo: "#c9a8ff", luces: "#ffffff" , puntero: "#8a3fa8",
    forma: { aro: "galaxia", luz: "bola" } },
  { id: "ruleta-timon", es: "Timón pirata", en: "Pirate helm", precio: 900,
    colores: ["#1f5a7a", "#f2ddb0", "#c8402e", "#2f9aa0", "#8a4f2a", "#ffd27a"], aro: "#9c5a2a", filo: "#ffe9a8", luces: "#ffe08a" , puntero: "#b4508f",
    forma: { aro: "timon", luz: "bola", radioLuz: 92, tamanoLuz: 0.7, sinLuz: [[35, 55], [86, 106], [154, 174], [186, 214], [238, 268], [290, 312]] } },
  { id: "ruleta-tren", es: "Trenecito", en: "Little train", precio: 900,
    colores: ["#d8303c", "#ffe6b8", "#2f8fd0", "#f2b02c", "#4fa83a", "#fff4dc"], aro: "#8a5228", filo: "#f2c25a", luces: "#ffe680" , puntero: "#d8303c",
    forma: { aro: "tren", luz: "farol", sinLuz: [[26, 68]] } },
  { id: "ruleta-espectral", es: "Espectral", en: "Spectral", precio: 900,
    colores: ["#8a4fe0", "#5fff9a", "#c08aff", "#2a1a40", "#4a2a78", "#1a0d2e"], aro: "#1a0d2e", filo: "#5fff9a", luces: "#d8fff0" , puntero: "#8a4fe0",
    forma: { aro: "espectral", luz: "fantasma" } },
  { id: "ruleta-halloween", es: "Halloween", en: "Halloween", precio: 900,
    colores: ["#ff8a1e", "#3a2252", "#7fb83a", "#1f1630", "#ffb84a", "#6a3fa0"], aro: "#2f1c48", filo: "#ff8a1e", luces: "#ffd23f" , puntero: "#ff8a1e",
    forma: { aro: "halloween", luz: "maiz" } },
  { id: "ruleta-navidad", es: "Navidad", en: "Christmas", precio: 900,
    colores: ["#d8283a", "#fbf4ea", "#1f7a42", "#f2c230", "#a8182a", "#8fd09a"], aro: "#17552e", filo: "#ffd65a", luces: "#ffe680" , puntero: "#d8283a",
    forma: { aro: "navidad", luz: "estrella" } }
];

export function disenoPuesto() {
  const valor = leer(CLAVE_RULETAS, null);
  return (valor && valor.diseno) || "";
}

export function ponerDiseno(id) {
  const valor = leer(CLAVE_RULETAS, null) || {};
  escribir(CLAVE_RULETAS, { ...valor, diseno: id || "" });
}

export function datosDeDiseno(id) {
  return DISENOS_RULETA.find((cada) => cada.id === id) || null;
}
