// Dibuja en pixel art los fondos de la tarjeta de jugador: los de metal (plata, oro y platino, con
// los logros de conseguir logros: la chapa lisa con su brillo), los de región (se ganan completando cada
// generación en la colección de «Juegos»), los de Eevee (con los logros de registrarlas) y los de
// la Tienda.
// Guarda las capas en img/fondos/ (metal-<id>-<capa>.png, region-<id>-<capa>.png,
// eevee-<id>-<capa>.png, tienda-<id>-<capa>.png)
// y escribe su CSS en
// css/fondos-pixel.css (ese archivo no se toca a mano: se cambia aquí y se vuelve a ejecutar).
//
//   node herramientas/generar-fondos-pixel.mjs [carpeta-para-la-muestra] [solo,estos] [momento]
//
// Cada fondo son una o varias capas que se repiten (a lo ancho, o a lo ancho y a lo alto) sin que
// se note el corte, encima de su cielo: un degradado OPACO, para que el fondo se vea igual con
// cualquier tema (no deja ver el color de la tarjeta, que cambia con el tema). La web los amplía
// sin suavizar: cada píxel mide --px (2px en las tarjetas grandes, 1px en las muestras pequeñas).
// Lo que se mueve lo hace desplazando sus capas (background-position), a saltos de un píxel o
// cambiando de dibujo de golpe, como en los juegos.
// Mismas mañas que el escenario de «Combates» (js/lucha/escenario.js): trama de Bayer, siluetas
// con ondas y un azar fijo. Todo dibujado por código: nada de imágenes de otros ni de IA.
//
// Con una carpeta, deja además allí muestra-fondos-pixel.png: cada fondo como se ve en la tarjeta
// de «Amigos», en la ficha del perfil y en la Tienda, para mirarlos sin abrir la web. Detrás se
// pueden poner solo algunos (kanto,tienda-bosque), el momento de la animación que se quiere ver
// (de 0 a 1) y a cuánto se amplía (2 si no se dice).

import { readFileSync, readdirSync, unlinkSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { MEDALLAS } from "./medallas-pixel.mjs";
import { png } from "./png.mjs";
import { sello } from "./sellos-pixel.mjs";

// Las tiras de las regiones
const W = 256;
const H = 72;
const CARPETA = fileURLToPath(new URL("../img/fondos/", import.meta.url));
const ARCHIVO_CSS = fileURLToPath(new URL("../css/fondos-pixel.css", import.meta.url));

// ---------- El lienzo ----------

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((n) => (n + 0.5) / 16);
const umbral = (x, y) => BAYER[(y & 3) * 4 + (x & 3)];
const rgb = (hex) => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
const vuelta = (n, tope) => ((Math.round(n) % tope) + tope) % tope; // da la vuelta: así casa al repetirse

function azarFijo(texto) {
  let h = 2166136261;
  for (const letra of texto) h = Math.imul(h ^ letra.charCodeAt(0), 16777619);
  return () => {
    h += 0x6d2b79f5;
    let x = h;
    x = Math.imul(x ^ (x >>> 15), x | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

// A lo ancho da la vuelta (menos en las capas con «recortar», las esquinas: ahí lo que se sale se
// pierde); a lo alto, solo en las capas que se repiten también hacia abajo
function lienzo(ancho = W, alto = H, envolverAlto = false, envolverAncho = true, mezclar = false) {
  const datos = new Uint8Array(ancho * alto * 4);
  // Las puntadas de costura que apunta cada pieza (poner(x, y, COSER)): solo se cosen en los tejidos
  // (bordarDibujo), y van encima de lo que se pinte después
  const costuras = new Uint8Array(ancho * alto);
  // alfa: lo opaco que queda (0…1; si no se dice, del todo). Lo que se pinta encima tapa lo de debajo.
  const poner = (x, y, color, alfa = 1) => {
    y = envolverAlto ? vuelta(y, alto) : Math.round(y);
    if (y < 0 || y >= alto) return;
    if (!envolverAncho && (Math.round(x) < 0 || Math.round(x) >= ancho)) return;
    if (color === COSER) { costuras[y * ancho + vuelta(x, ancho)] = 1; return; }
    // (lo que se pinta encima tapa también la costura de debajo)
    if (alfa >= 0.8) costuras[y * ancho + vuelta(x, ancho)] = 0;
    const i = (y * ancho + vuelta(x, ancho)) * 4;
    const [r, g, b] = rgb(color);
    // (en los tejidos, lo medio transparente sobre lo macizo se mezcla con ello: si no, deja un
    // agujero en la pieza y el bordado lo rodea de contorno oscuro)
    if (mezclar && alfa < 1 && datos[i + 3] >= 200) {
      datos.set([r, g, b].map((c, k) => Math.round(datos[i + k] + (c - datos[i + k]) * alfa)), i);
      return;
    }
    datos.set([r, g, b, Math.round(alfa * 255)], i);
  };
  return { datos, costuras, poner, ancho, alto };
}

const COSER = "coser";

// ---------- Piezas ----------

function rect(l, x, y, ancho, alto, color, a) {
  for (let dy = 0; dy < alto; dy++) for (let dx = 0; dx < ancho; dx++) l.poner(x + dx, y + dy, color, a);
}

function disco(l, cx, cy, r, color, a) {
  for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (x * x + y * y <= r * r + r * 0.6) l.poner(cx + x, cy + y, color, a);
}

// Una silueta de montes o colinas. ondas: [vueltas a lo ancho, peso] (vueltas enteras: casa al
// repetirse). La ladera que mira a la izquierda, con el borde más claro (la luz viene de ahí).
// nieve: hasta qué altura llevan nieve las cumbres.
function monte(l, azar, { base, alto, ondas, color, claro, a, hasta = l.alto, nieve = 0, colorNieve = ["#ffffff", "#dfe8f3"] }) {
  const fases = ondas.map(() => azar() * Math.PI * 2);
  const altura = (x) => base - alto * (0.5 + ondas.reduce((s, [k, p], i) => s + Math.sin((2 * Math.PI * k * x) / l.ancho + fases[i]) * p, 0));
  const tope = [];
  for (let x = 0; x < l.ancho; x++) {
    const y0 = Math.round(altura(x));
    tope.push(y0);
    const subiendo = altura(x + 1) < altura(x - 1);
    for (let y = y0; y < hasta; y++) {
      let c = y - y0 < 2 && subiendo ? claro : color;
      if (nieve && y < nieve && y - y0 < 7 - (y - y0 > 3 && umbral(x, y) > 0.5 ? 3 : 0)) c = colorNieve[subiendo ? 0 : 1];
      l.poner(x, y, c, a);
    }
  }
  return tope; // la altura en cada columna, para poner cosas encima
}

// El suelo: de lejos a cerca, con trama entre un tono y otro
function suelo(l, y0, colores, a) {
  for (let y = y0; y < l.alto; y++) {
    const t = (y - y0) / Math.max(1, l.alto - y0 - 1);
    for (let x = 0; x < l.ancho; x++) {
      const tono = Math.max(0, Math.min(colores.length - 1, Math.floor(t * (colores.length - 0.2) + umbral(x, y) - 0.5)));
      l.poner(x, y, colores[tono], a);
    }
  }
}

function arbol(l, x, y, tam, [oscuro, claro, brillo], a) {
  const r = Math.max(3, Math.round(tam / 2));
  l.poner(x, y, "#5a3e28", a);
  l.poner(x, y - 1, "#5a3e28", a);
  disco(l, x, y - r - 1, r, oscuro, a);
  disco(l, x - 1, y - r - 2, r - 1, claro, a);
  l.poner(x - Math.ceil(r / 2), y - r - Math.ceil(r / 2) - 1, brillo, a);
  l.poner(x - Math.ceil(r / 2) + 1, y - r - Math.ceil(r / 2) - 1, brillo, a);
}

// (cosido: con una costura de arriba abajo por el medio, en los tejidos)
function pino(l, x, y, alto, [oscuro, claro, nieve], a, nevado = false, cosido = false) {
  const tramo = Math.ceil(alto / 3);
  for (let fila = 0; fila < alto; fila++) {
    const ancho = Math.floor((fila % tramo) * 0.8 + fila / 3) + 1;
    const conNieve = nevado && fila % tramo < 1;
    for (let dx = -ancho; dx <= ancho; dx++) l.poner(x + dx, y - alto + fila, conNieve ? nieve : dx < 0 ? claro : oscuro, a);
  }
  l.poner(x, y, "#4a3424", a);
  l.poner(x, y + 1, "#4a3424", a);
  if (cosido && alto >= 8) coserEje(l, Array.from({ length: alto - 3 }, (_, k) => [x, y - alto + 2 + k]));
}

function palmera(l, x, y, tam, [oscuro, claro, tronco], a, lado = 1) {
  for (let i = 0; i < tam; i++) {
    const tx = x + lado * Math.round(Math.sin(i / tam) * 4);
    l.poner(tx, y - i, i % 3 ? tronco : "#5e4428", a);
    l.poner(tx + 1, y - i, "#5e4428", a);
  }
  const cx = x + lado * 4;
  const cy = y - tam;
  for (const [dx, dy] of [[-1, 0.4], [1, 0.4], [-0.75, -0.3], [0.75, -0.3], [-0.2, -0.8], [0.3, -0.7]]) {
    for (let k = 1; k <= tam * 0.55; k++) {
      const caida = (k * k) / (tam * 1.1);
      l.poner(cx + dx * k, cy + dy * k + caida, k % 2 ? oscuro : claro, a);
      l.poner(cx + dx * k, cy + dy * k + caida + 1, oscuro, a);
    }
  }
  l.poner(cx, cy + 1, "#6e4a2a", a); // cocos
  l.poner(cx + 1, cy + 1, "#6e4a2a", a);
}

// ---------- Más piezas (para la Tienda) ----------

// Para cambiar de dibujo de golpe n veces por vuelta (los dibujos, uno al lado del otro en la
// misma capa): los momentos justo antes y justo en cada cambio (también el del final de la vuelta:
// si no, el último tramo se desliza hasta el principio), y cuál de dos toca en cada momento
const saltos = (n) => Array.from({ length: n }, (_, i) => [(i + 1) / n - 0.0001, (i + 1) / n]).flat();
// Un dibujito escrito con letras: cada letra, un color (las que no están, transparentes)
function mapa(l, x, y, filas, colores, a) {
  filas.forEach((fila, dy) => [...fila].forEach((c, dx) => {
    if (colores[c]) l.poner(x + dx, y + dy, colores[c], a);
  }));
}

// Un brillo con trama: más denso en el centro
function brillo(l, cx, cy, r, color, fuerza, a) {
  for (let y = -r; y <= r; y++) {
    for (let x = -r; x <= r; x++) {
      const d = Math.sqrt(x * x + y * y) / r;
      if (d <= 1 && umbral(cx + x, cy + y) < fuerza * (1 - d)) l.poner(cx + x, cy + y, color, a);
    }
  }
}

// Una mata de hierba alta: cuatro hojas puntiagudas (la cara izquierda al sol, la derecha en
// sombra y un perfil oscuro), unidas abajo. Mide unos 12 de ancho.
function mata(l, x, base, alto, [oscuro, claro, sombra], a) {
  for (const [dx, menos, ladea] of [[0, 1, -1], [3, 0, -1], [6, 2, 1], [9, 1, 1]]) {
    const h = Math.max(3, alto - menos);
    for (let k = 0; k < h; k++) {
      const px = x + dx + (k > h * 0.55 ? ladea : 0) + (k > h * 0.85 ? ladea : 0);
      const punta = k >= h - 2;
      l.poner(px, base - k, punta ? claro : claro, a);
      if (!punta) l.poner(px + 1, base - k, oscuro, a);
      if (!punta && k < h * 0.7) l.poner(px + 2, base - k, sombra, a);
    }
  }
  rect(l, x - 1, base - 1, 13, 2, oscuro, a);
}

// El cielo de los fondos de día (cieloDeDia): azul, más claro hacia el horizonte
const CIELO_DE_DIA = "linear-gradient(to bottom, rgb(80, 167, 248), rgb(116, 189, 255) 50%, rgb(150, 212, 255))";
const NUBES_DE_DIA = { nombre: "nubes", ancho: 256, alto: 36, repetir: "x", sitio: { y: 4, desde: "arriba" }, pintar: nubesDeDia };
// (en los tejidos, 2026-12-03: nubes esponjosas como las de «Noche estrellada», cada bola con su costura)
const NUBES_DE_DIA_TEJIDO = { ...NUBES_DE_DIA, pintar: nubesEsponjosasDeDia };

// Nubes blancas de día, con la base plana y algo de sombra (las de los fondos con cielo de día)
function nubesDeDia(l, azar) {
  for (let i = 0; i < 4; i++) {
    const cx = Math.floor((i * l.ancho) / 4 + azar() * 30);
    const cy = 10 + Math.floor(azar() * 16);
    const ancho = 9 + Math.floor(azar() * 8);
    const bolas = [-2, -1, 0, 1, 2].map((k) => [cx + k * (ancho / 3), cy - (2 - Math.abs(k)) * 2, 3 + (2 - Math.abs(k))]);
    for (const [x, y, r] of bolas) disco(l, x, y, r, "#ffffff", 0.92);
    for (let x = -ancho - 1; x <= ancho + 1; x++) {
      if (Math.abs(x) <= ancho) for (const dy of [1, 2]) l.poner(cx + x, cy + dy, "#ffffff", 0.92); // (sin huecos entre las bolas y la base)
      l.poner(cx + x, cy + 3, "#e2eef8", 0.92);
      l.poner(cx + x, cy + 4, "#c8dcf0", 0.92);
    }
  }
}

// Las nubes de día de los tejidos: esponjosas, blancas (nubeEsponjosa, con su costura por bola)
function nubesEsponjosasDeDia(l, azar) {
  for (let i = 0; i < 4; i++) {
    const cx = Math.floor((i * l.ancho) / 4 + 8 + azar() * 30);
    const base = 16 + Math.floor(azar() * 14);
    nubeEsponjosa(l, cx, base, 8 + Math.floor(azar() * 6), ["#ffffff", "#eef4fb", "#cfdff0"]);
  }
}

// Wobbuffet, en la Guarida Rocket (2026-12-03, pedido: el PNG de Wobbuffet de verdad
// pasado a bordado, que aparece y se menea; hasta el 2026-12-17, con borde blanco de pegatina). Es su sprite de
// Pokémon Negro y Blanco, el de PokeAPI (PokeAPI/sprites, acreditado en legal.html; de Nintendo y
// Game Freak), reducido al 78 % (pedido: algo más pequeño; 36 × 40) mirando de no perder los ojos ni
// la boca. El contorno de fuera (negro y azul oscuro) no se pinta: lo hace el bordado, del color de
// cada pieza.
const SPRITE_WOBBUFFET = [
  "...............nnnnnn...............",
  ".kkkn.......nnnbbbbbcnnnn...........",
  "kddddn.....nbbbbbbbbbbcccn..........",
  "kddddn....nbbbbbbbbbbbbcccn.........",
  "kddddn...kbkbbbbbbbbbbnccccn........",
  "nddddn..kckkkbbbbbbbbkbcccccn.......",
  "nddddn..kbbbbbbbbbbkkkkccccccn......",
  "nddddn.kcbbbbbbbbbbbbccccccccan.....",
  "nddddn.kccbkbbbbbkbbccccccnncan.....",
  ".ndddnkkccnkkkrkkrkckkccccanaaan....",
  ".naddakccccnrrrrrrrkkcnccdanaaan....",
  ".naaaanccccnrrrrrrrrkccccaaanaak....",
  "..naaaaccccnrppoooopkcccaaaakaak....",
  "..naaaaccccnppoooookkcccaaaakkk.....",
  "...kaaaaccccnooooookcccaaaaak.......",
  "....kanacccccnooookcccaaaaaak.......",
  ".....kkaacccccnnnkcccaaaaaaan.......",
  "......kaaadccccccccaaaaaaaaaan......",
  ".......kaaaaaccccdaaaaakkaaaaan.....",
  ".......kaaaaaaaaaaaaaaaaakaaaaan....",
  ".......kaaaaaaaaaaaaaaaaaakaaaaan...",
  "........kaaaaaaaaaaaaaaaaakaaaaan...",
  "........kaaaaaaaaaaaaaaaanncaaaan...",
  "........kaaaaaaaaaaaaaaknccccaan....",
  "........kkaaaaaaaaaaaaakccccaak.....",
  ".........kaaaaaaaaaaaaakaccaak......",
  ".........kaaaaaaaaaaaaakkkkkk.......",
  "..........naaaaaaaaaaaak............",
  "..........naaaaaaaaaaakk............",
  "...........naaaaaaaaaakk............",
  "...........naaaaaaaaaakkkk...ggggg..",
  "...........naaaaaaaaaakkggkkgwhhwwg.",
  "............kaaaaaaaaaaggnnhhhhwgwhg",
  ".........kkkaaaaaaaaakaanaakggghwggk",
  "........kccnaaaaaaaaaankaaakkkkgggkk",
  ".......ncccaaaaaaaaaaaackaak...kkk..",
  ".......nacaaankkkkknaaccckk.........",
  ".......naaak.......kaaccck..........",
  "........kkk.........kaaak...........",
  ".....................kkk............"
];
const COLORES_WOBBUFFET = {
  a: "#3194ee", b: "#a4deff", c: "#73bdf6", d: "#52acee", n: "#20528b", k: "#101010",
  r: "#a41000", p: "#de5200", o: "#ff8b00", g: "#525252", h: "#838383", w: "#ffffff"
};
const ALTO_WOBBUFFET = SPRITE_WOBBUFFET.length;

// Wobbuffet, de pie con los pies en «abajo» y centrada en cx, ladeada «lado» píxeles
// (para menearse): la cabeza y los brazos, de una pieza, y las piernas cada vez menos
function pintarWobbuffet(l, cx, abajo, lado) {
  const [x0, y0] = [cx - SPRITE_WOBBUFFET[0].length / 2, abajo - (ALTO_WOBBUFFET - 1)];
  const hay = (x, y) => ((SPRITE_WOBBUFFET[y] || "")[x] || ".") !== ".";
  bordado(l, (t) => SPRITE_WOBBUFFET.forEach((fila, y) => [...fila].forEach((c, x) => {
    if (c === ".") return;
    const fuera = !hay(x - 1, y) || !hay(x + 1, y) || !hay(x, y - 1) || !hay(x, y + 1);
    if (fuera && (c === "k" || c === "n")) return;
    t.poner(x0 + x, y0 + y, COLORES_WOBBUFFET[c]);
  })), (y) => {
    const fila = y - y0;
    return fila < 25 ? lado : lado * Math.max(0, (ALTO_WOBBUFFET - fila) / (ALTO_WOBBUFFET - 25));
  });
}

// Un fantasmita de sábana: cabeza redonda, ojos, boquita y el borde de abajo ondulado; un poco
// transparente y con un resplandor lila
function fantasma(l, x, y, a) {
  brillo(l, x + 5, y + 6, 10, "#c8b8ff", 0.4, a * 0.35);
  mapa(l, x, y, [
    "...aaaaa...",
    "..aaaaaab..",
    ".aaaaaaaab.",
    ".aakaaakab.",
    ".aakaaakab.",
    ".aaaaaaaab.",
    ".aaaaoaaab.",
    ".aaaaaaaab.",
    ".aaaaaaaab.",
    ".aaaaaaaab.",
    ".aa.aab.ab.",
    ".a...a...b."
  ], { a: "#f4f2ff", b: "#c8c4e8", k: "#2a2438", o: "#6a5a88" }, a);
}

// Olas que avanzan hacia la derecha: suben despacio y caen de golpe por delante (con espuma)
function olas(l, { base, alto, crestas, color, claro, espuma, a }) {
  const periodo = l.ancho / crestas;
  for (let x = 0; x < l.ancho; x++) {
    const t = (x % periodo) / periodo;
    const f = t < 0.72 ? (t / 0.72) ** 1.8 : Math.max(0, 1 - (t - 0.72) / 0.16);
    const top = Math.round(base - f * alto);
    for (let y = top; y < l.alto; y++) {
      const d = y - top;
      let c = d < 2 || (d < 4 && umbral(x, y) < 0.5) ? claro : color;
      if (d === 0 && f > 0.3) c = espuma;
      if (t > 0.72 && t < 0.9 && d < 3) c = espuma;
      l.poner(x, y, c, a);
    }
    if (f > 0.9 && x % 2 === 0) l.poner(x + 1, top - 1, espuma, a);
  }
}

// Una cortina de aurora: un borde de abajo brillante que ondea y, encima, rayos verticales (cada
// unos 8 píxeles uno fuerte) que se apagan hacia arriba
function cortina(l, azar, { base, alto, colores: [borde, medio, arriba], a }) {
  const fases = [azar(), azar(), azar(), azar()].map((f) => f * Math.PI * 2);
  const onda = (x, k, f) => Math.sin((2 * Math.PI * k * x) / l.ancho + f);
  for (let x = 0; x < l.ancho; x++) {
    const bajo = base + Math.round(onda(x, 1, fases[0]) * 7 + onda(x, 3, fases[1]) * 3);
    const largo = alto + Math.round(onda(x, 2, fases[2]) * 8);
    const rayo = 0.5 + 0.5 * Math.cos((2 * Math.PI * 32 * x) / l.ancho + onda(x, 4, fases[3]) * 2);
    const fuerza = 0.4 + 0.6 * rayo;
    for (let k = 0; k < largo; k++) {
      const t = k / largo;
      const y = bajo - k;
      if (k < 2) l.poner(x, y, borde, a);
      else if (umbral(x, y) < fuerza * (1 - t) ** 0.9) l.poner(x, y, t < 0.35 ? medio : arriba, t < 0.35 ? a : a * 0.8);
    }
  }
}

function ficha(l, x, y, a) {
  const dibujo = [".ooo.", "oyyyo", "oy.yo", "oyyyo", ".ooo."];
  dibujo.forEach((fila, dy) => [...fila].forEach((c, dx) => {
    if (c === "o") l.poner(x + dx, y + dy, "#b8862a", a);
    if (c === "y") l.poner(x + dx, y + dy, dx + dy < 3 ? "#fff2a0" : "#f0c040", a);
  }));
}

// Copos: de un píxel (lejos), en cruz o de seis brazos (cerca)
function copo(l, x, y, tam, a) {
  l.poner(x, y, "#ffffff", a);
  if (tam < 1) return;
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) l.poner(x + dx, y + dy, "#e6f0fa", a);
  if (tam < 2) return;
  for (const [dx, dy] of [[2, 0], [-2, 0], [0, 2], [0, -2]]) l.poner(x + dx, y + dy, "#ffffff", a);
  for (const [dx, dy] of [[1, 1], [-1, -1], [1, -1], [-1, 1]]) l.poner(x + dx, y + dy, "#cfe0f2", a);
}

// ---------- Piezas de los fondos claros (pompas, cerezos, girasoles, playa, globos, Centro) ----------

// Una pompa de jabón: el borde tornasolado (cada tramo de un color, según hacia dónde mira), por
// dentro casi transparente y el brillo arriba a la izquierda
const TORNASOL = ["#ff9ad0", "#ffd27a", "#9af0c8", "#8ad0ff", "#c8a8ff"];
function pompa(l, cx, cy, r, a) {
  const giro = (cx * 3 + cy * 5) % TORNASOL.length;
  for (let y = -r - 1; y <= r + 1; y++) {
    for (let x = -r - 1; x <= r + 1; x++) {
      const d = Math.sqrt(x * x + y * y);
      if (d > r + 0.5) continue;
      if (d > r - 0.5) {
        const angulo = (Math.atan2(y, x) / (2 * Math.PI) + 1) % 1;
        l.poner(cx + x, cy + y, TORNASOL[(Math.floor(angulo * TORNASOL.length) + giro) % TORNASOL.length], a);
      } else if (r > 2) l.poner(cx + x, cy + y, "#ffffff", a * 0.16);
    }
  }
  if (r < 2) return;
  const b = Math.round(r * 0.45);
  l.poner(cx - b, cy - b, "#ffffff", 1);
  if (r > 3) {
    l.poner(cx - b + 1, cy - b, "#ffffff", 0.8);
    l.poner(cx - b, cy - b + 1, "#ffffff", 0.8);
  }
  if (r > 4) for (const [dx, dy] of [[0.6, 0.35], [0.4, 0.6]]) l.poner(cx + Math.round(r * dx), cy + Math.round(r * dy), "#ffffff", 0.6);
}

// Un pétalo de cerezo (de dos o tres píxeles), en una de cuatro posturas
function petalo(l, x, y, postura, a) {
  const formas = [[[0, 0], [1, 0], [1, 1]], [[0, 0], [0, 1], [1, 1]], [[0, 0], [1, 0]], [[0, 0], [1, 1], [2, 1]]];
  formas[postura % 4].forEach(([dx, dy], i) => l.poner(x + dx, y + dy, i ? "#ffb4cc" : "#ffe4ee", a));
}

// Un racimo de flores de cerezo: la sombra abajo, el rosa y la luz arriba a la izquierda
function racimo(l, x, y, r, a = 1) {
  disco(l, x, y, r, "#e07ea2", a);
  disco(l, x - 1, y - 1, Math.max(1, r - 1), "#f6a8c4", a);
  if (r > 2) l.poner(x - 1, y - 2, "#ffd8e6", a);
  l.poner(x - r + 1, y - 1, "#fff4f8", a);
}

// Un girasol: el tallo (con hojas, si es grande) y la cabeza de cara, con los pétalos alrededor
// (más claros arriba a la izquierda) y el centro marrón con trama
// Una hoja ancha en diagonal (hacia lado), con el nervio claro
function hoja(l, x, y, largo, lado) {
  for (let k = 0; k < largo; k++) {
    const ancho = Math.round(Math.sin((Math.PI * (k + 0.5)) / largo) * largo * 0.28);
    const [px, py] = [x + lado * k, y - Math.round(k * 0.45)];
    for (let j = -ancho; j <= ancho; j++) l.poner(px, py + j, j < 0 ? "#5cb844" : "#3c8a2c");
    if (k > 0 && k < largo - 1) l.poner(px, py, "#86d060");
  }
}

function girasol(l, x, base, alto, tam) {
  const cy = base - alto - tam;
  for (let k = 0; k <= alto; k++) {
    l.poner(x, base - k, k % 5 ? "#3c8a2c" : "#4ca23a");
    if (tam > 2) l.poner(x + 1, base - k, "#2e7222");
  }
  if (tam > 1) {
    for (const [ky, lado] of [[0.3, -1], [0.55, 1], [0.8, -1]]) {
      if (tam < 3 && ky > 0.7) continue;
      hoja(l, lado < 0 ? x - 1 : x + (tam > 2 ? 2 : 1), base - Math.round(alto * ky), tam * 2 + 2, lado);
    }
  }
  const R = tam * 2.1 + 1;
  const n = tam > 2 ? 14 : 9;
  for (let dy = -Math.ceil(R); dy <= Math.ceil(R); dy++) {
    for (let dx = -Math.ceil(R); dx <= Math.ceil(R); dx++) {
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d <= tam + 0.3) {
        l.poner(x + dx, cy + dy, dx + dy < -tam * 0.7 ? "#a0662e" : (dx + dy) % 2 ? "#8a5426" : "#5e3416");
      } else if (d <= R) {
        const punta = (d - tam) / (R - tam);
        if (Math.cos(Math.atan2(dy, dx) * n) < punta * 2.2 - 1.4) continue;
        l.poner(x + dx, cy + dy, dx + dy < -R * 0.3 ? "#ffe866" : dx + dy > R * 0.6 ? "#f0a018" : "#ffc928");
      }
    }
  }
}

// Una abeja de lado (mirando a la derecha): alas claras, rayas amarillas y negras
function abeja(l, x, y) {
  mapa(l, x, y, [
    "..aa...",
    ".aaaa..",
    ".ybyby.",
    "bybybyk",
    ".ybyby."
  ], { a: "#eef8ff", y: "#ffd23a", b: "#2a2220", k: "#2a2220" }, 1);
}

// Una gaviota de frente, con las alas en uve
function gaviota(l, x, y, a) {
  mapa(l, x, y, [".ww...ww.", "g..wkw..g"], { w: "#ffffff", g: "#9aa8b8", k: "#f0b030" }, a);
}

// Un globo aerostático: la tela a gajos de dos colores (curvos, como si fuera redonda), más estrecha
// hacia la boca, con sombra a la derecha y un brillo; las cuerdas y la cesta.
// colores: [uno, su sombra, otro, su sombra]
function globo(l, cx, top, r, [c1, s1, c2, s2], a = 1) {
  const alto = Math.round(r * 2.2);
  let boca = 1;
  for (let y = 0; y <= alto; y++) {
    const hw = y <= r ? Math.sqrt(Math.max(0, r * r - (y - r) ** 2)) : r - ((y - r) / (alto - r)) * r * 0.7;
    boca = hw;
    for (let x = -Math.round(hw); x <= Math.round(hw); x++) {
      const u = x / Math.max(1, hw);
      const gajo = Math.floor((u + 1) * 3) % 2;
      let c = gajo ? c2 : c1;
      if (u > 0.4 && umbral(cx + x, top + y) < (u - 0.4) * 1.8) c = gajo ? s2 : s1;
      l.poner(cx + x, top + y, c, a);
    }
  }
  const b = Math.round(boca);
  rect(l, cx - b, top + alto, b * 2 + 1, 1, "#8a4a2a", a);
  for (const [dx, dy] of [[-0.55, 0.4], [-0.45, 0.3], [-0.6, 0.55]]) l.poner(cx + Math.round(r * dx), top + Math.round(r * dy), "#ffffff", a * 0.75);
  const yb = top + alto + 1;
  const cuerdas = Math.max(2, Math.round(r * 0.3));
  for (let k = 0; k < cuerdas; k++) {
    l.poner(cx - b + Math.round((k * (b - 1)) / cuerdas), yb + k, "#6a5040", a);
    l.poner(cx + b - Math.round((k * (b - 1)) / cuerdas), yb + k, "#6a5040", a);
  }
  const ancho = Math.max(3, Math.round(r * 0.5));
  const yc = yb + cuerdas;
  rect(l, cx - Math.floor(ancho / 2), yc, ancho, Math.max(2, Math.round(r * 0.35)), "#a0703a", a);
  rect(l, cx - Math.floor(ancho / 2), yc, ancho, 1, "#c89050", a);
}

// Una flor de cerezo de cara: cinco pétalos con la muesca en la punta, el borde algo más oscuro
// (para que se vea sobre el rosa), la luz arriba a la izquierda, el centro fucsia y estambres
function florCerezo(l, cx, cy, r, giro = 0) {
  for (let y = -r - 1; y <= r + 1; y++) {
    for (let x = -r - 1; x <= r + 1; x++) {
      const d = Math.sqrt(x * x + y * y);
      const angulo = Math.atan2(y, x) - giro;
      const borde = r * (0.6 + 0.4 * Math.abs(Math.cos(2.5 * angulo)));
      if (d > borde + 0.5) continue;
      if (d > r * 0.7 && Math.abs(Math.sin(2.5 * angulo)) < 0.12) continue; // la muesca
      let c = x + y < -r * 0.4 ? "#ffe2ec" : "#ffc4d8";
      if (d > borde - 0.6) c = "#e888a8";
      else if (d < r * 0.28) c = "#e0507a";
      else if (d < r * 0.5) c = "#f590b0";
      l.poner(cx + x, cy + y, c);
    }
  }
  if (r < 3) return;
  for (let k = 0; k < 5; k++) {
    const a = giro + (k * 2 * Math.PI) / 5 + Math.PI / 5;
    l.poner(cx + Math.round(Math.cos(a) * r * 0.45), cy + Math.round(Math.sin(a) * r * 0.45), "#ffe066");
  }
}

// Una rama florida que entra por una esquina (dibujada para la de arriba a la derecha; espejoX y
// espejoY le dan la vuelta para las otras): la rama con ramitas, flores grandes y pequeñas y capullos
// (tam: lo que ocupa la rama; el lienzo, más grande, para que las flores de las puntas no se corten)
function esquinaFlorida(l, azar, espejoX, espejoY, [w, h] = [l.ancho, l.alto]) {
  const lienzoEspejo = { ...l, poner: (x, y, c, a) => l.poner(espejoX ? l.ancho - 1 - x : x, espejoY ? l.alto - 1 - y : y, c, a) };
  const e = lienzoEspejo;
  const [W0, H0] = [l.ancho, l.alto];
  const flores = [];
  const trazo = (x0, y0, x1, y1, grueso, ramas) => {
    const pasos = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
    for (let k = 0; k <= pasos; k++) {
      const t = k / pasos;
      const x = Math.round(x0 + (x1 - x0) * t);
      const y = Math.round(y0 + (y1 - y0) * t + Math.sin(t * Math.PI * 2) * 2);
      const g = Math.max(1, Math.round(grueso * (1 - t * 0.6)));
      for (let j = 0; j < g; j++) e.poner(x, y + j, j === 0 ? "#7a5250" : "#4e3232");
      if (ramas && k > 6 && k % 9 === 0) {
        const largo = 6 + Math.floor(azar() * 6);
        const abajo = azar() < 0.6 ? 1 : -1;
        for (let j = 1; j <= largo; j++) e.poner(x - Math.round(j * 0.6), y + abajo * j, "#5e3e3c");
        flores.push([x - Math.round(largo * 0.6), y + abajo * largo, 3 + Math.floor(azar() * 2)]);
      }
      if (k % 6 === 3) flores.push([x + Math.round((azar() - 0.5) * 6), y + (azar() < 0.5 ? -3 : 4), 2 + Math.floor(azar() * 3)]);
    }
  };
  trazo(W0 + 2, -2, W0 - w + Math.round(w * 0.12), Math.round(h * 0.45), 3, true);
  trazo(W0 - 4, Math.round(h * 0.1), W0 - w + Math.round(w * 0.55), Math.round(h * 0.85), 2, false);
  flores.sort((uno, otro) => uno[2] - otro[2]);
  for (const [x, y, r] of flores) {
    if (r <= 2 && azar() < 0.35) {
      disco(e, x, y, 1, "#e8608a");
      e.poner(x - 1, y - 1, "#ff9ab8");
    } else {
      const giro = azar() * Math.PI;
      // Las flores, en el lienzo de verdad (el dibujo de la flor no tiene lado)
      florCerezo(l, espejoX ? W0 - 1 - x : x, espejoY ? H0 - 1 - y : y, r, giro);
    }
  }
}

// Una sombrilla de playa a gajos (el palo, de pie en y + 15) con su toalla de rayas al lado
function sombrilla(l, x, y, [uno, otro, borde], [toalla, toalla2]) {
  rect(l, x, y, 1, 16, "#8a6a4a");
  for (let dy = -8; dy <= 0; dy++) {
    for (let dx = -10; dx <= 10; dx++) {
      if (dx * dx + (dy * 1.25) ** 2 > 100) continue;
      l.poner(x + dx, y + dy, Math.floor((Math.atan2(dy, dx) + Math.PI) / (Math.PI / 6)) % 2 ? otro : uno);
    }
  }
  for (let dx = -10; dx <= 10; dx += 2) l.poner(x + dx, y + 1, borde);
  for (let dy = 12; dy < 16; dy++) for (let dx = 5; dx < 19; dx++) l.poner(x + dx, y + dy, (dx >> 1) % 2 ? toalla2 : toalla);
}

// Una estrella pequeña: un punto (0), en cruz (1) o de cinco puntas (2)
function estrellita(l, x, y, tam, color, a = 1) {
  if (tam === 0) return l.poner(x, y, color, a);
  if (tam === 1) {
    for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) l.poner(x + dx, y + dy, color, dx || dy ? a * 0.7 : a);
    return undefined;
  }
  mapa(l, x - 2, y - 2, ["..a..", "aaaaa", ".aaa.", ".a.a.", "a...a"], { a: color }, a);
  l.poner(x, y, "#ffffff", a);
  return undefined;
}

// Las nubes de «Noche estrellada»: lilas, con la luz de la luna arriba
const NUBES_DE_NOCHE = ["#dcd8fa", "#aaa6e0", "#7e7ac0"];

// Una luna creciente con su resplandor
function lunaCreciente(l, cx, cy, r) {
  brillo(l, cx, cy, r + 9, "#fff4c0", 0.45, 0.35);
  for (let y = -r; y <= r; y++) {
    for (let x = -r; x <= r; x++) {
      if (x * x + y * y > r * r) continue;
      const [cxCorte, cyCorte, rCorte] = [r * 0.5, -r * 0.3, r * 0.85];
      if ((x - cxCorte) ** 2 + (y - cyCorte) ** 2 <= rCorte * rCorte) continue;
      l.poner(cx + x, cy + y, x + y > r * 0.2 && umbral(cx + x, cy + y) < 0.5 ? "#f0d880" : "#fff2b0");
    }
  }
}

// Las estrellas fugaces de «Espacio exterior»: [empieza, acaba] (en la vuelta) y de dónde sale
const FUGACES_ESPACIO = [[0.3, 0.35, 40], [0.78, 0.83, 150]];

// Los palos de la baraja (5×5) y las letras de los naipes (3×5)
const PALOS = {
  corazon: [".a.a.", "aaaaa", "aaaaa", ".aaa.", "..a.."],
  diamante: ["..a..", ".aaa.", "aaaaa", ".aaa.", "..a.."],
  pica: ["..a..", ".aaa.", "aaaaa", "aaaaa", ".a.a."],
  trebol: ["..a..", ".aaa.", "aa.aa", "aaaaa", "..a.."]
};
const LETRAS_NAIPE = {
  A: [".a.", "a.a", "aaa", "a.a", "a.a"], K: ["a.a", "aa.", "a..", "aa.", "a.a"],
  Q: [".a.", "a.a", "a.a", "aa.", ".aa"], J: ["..a", "..a", "..a", "a.a", ".a."]
};

// Un naipe de 11×15: el borde, la letra en la esquina y el palo en medio (rojo o negro)
function naipe(l, x, y, letra, palo) {
  const color = palo === "corazon" || palo === "diamante" ? "#d8283a" : "#2a2228";
  rect(l, x, y, 11, 15, "#4a3a48");
  rect(l, x + 1, y + 1, 9, 13, "#fffaf0");
  rect(l, x + 9, y + 1, 1, 13, "#e8e0d8");
  mapa(l, x + 2, y + 2, LETRAS_NAIPE[letra], { a: color }, 1);
  mapa(l, x + 3, y + 8, PALOS[palo], { a: color }, 1);
}

// Una pila de fichas de lado (n fichas), de pie en base
function pilaDeFichas(l, x, base, n, color) {
  for (let k = 0; k < n; k++) {
    const y = base - k * 2;
    rect(l, x - 3, y - 1, 7, 2, color);
    l.poner(x - 2, y - 1, "#ffffff");
    l.poner(x + 1, y - 1, "#ffffff");
    l.poner(x + 3, y, "#000000", 0.3);
  }
  rect(l, x - 2, base - n * 2 - 1, 5, 1, color);
  l.poner(x, base - n * 2 - 1, "#ffffff");
}

// Un dado de 7×7 con n puntos
function dado(l, x, y, n) {
  rect(l, x, y, 7, 7, "#c8c0c8");
  rect(l, x, y, 6, 6, "#fffaf0");
  const p = { tl: [1, 1], tr: [4, 1], ml: [1, 3], c: [3, 3], mr: [4, 3], bl: [1, 4], br: [4, 4] };
  const puntos = { 1: ["c"], 2: ["tl", "br"], 3: ["tl", "c", "br"], 4: ["tl", "tr", "bl", "br"], 5: ["tl", "tr", "c", "bl", "br"], 6: ["tl", "tr", "ml", "mr", "bl", "br"] }[n];
  for (const cual of puntos) l.poner(x + p[cual][0], y + p[cual][1], n === 1 ? "#d8283a" : "#2a2228");
}

// Los colores de las hojas de otoño: [la hoja, su sombra]
const COLORES_OTONO = [["#e8642a", "#b8441a"], ["#d23c2a", "#9a2a20"], ["#f0b030", "#c88418"], ["#c87a3a", "#8a5224"]];

// Una hoja de arce de 7×7 (con el rabito), la mitad derecha en sombra; ladeada: la otra postura
function hojaArce(l, x, y, [color, sombra], ladeada = false) {
  const dibujo = ladeada
    ? ["..a....", ".aaa.a.", "aaaaaa.", ".aaaaab", "aaaab..", "...b...", "..b...."]
    : ["...a...", ".a.a.a.", "aaaaaaa", ".aaaaa.", "aaaaaaa", "...b...", "...b..."];
  dibujo.forEach((fila, dy) => [...fila].forEach((c, dx) => {
    if (c === "a") l.poner(x + dx, y + dy, dx > 3 ? sombra : color);
    if (c === "b") l.poner(x + dx, y + dy, "#6a4424");
  }));
}

// Un montón de hojas de otoño, de pie en base (cx: el centro; ancho y alto: lo que abulta)
function montonDeHojas(l, azar, cx, base, ancho, alto) {
  for (let k = 0; k < ancho * alto * 0.12; k++) {
    const dx = (azar() * 2 - 1) * ancho;
    const sube = (1 - Math.abs(dx) / ancho) * alto * azar();
    hojaArce(l, Math.round(cx + dx - 3), Math.round(base - 5 - sube), COLORES_OTONO[Math.floor(azar() * COLORES_OTONO.length)], azar() < 0.5);
  }
}

// Una calabaza de pie en base (cx: el centro; r: medio ancho): gajos redondos que se solapan (los
// de los lados, más oscuros), el borde de cada uno marcado, la luz arriba a la izquierda, el rabo y
// una hoja
function calabaza(l, cx, base, r, [lado, media, centro, borde, luz] = ["#d8681e", "#f08028", "#ff9634", "#b8501a", "#ffb860"]) {
  const alto = Math.round(r * 1.45);
  const cy = base - alto / 2;
  const gajos = [[-0.5, 0.55, lado], [0.5, 0.55, lado], [-0.24, 0.6, media], [0.24, 0.6, media], [0, 0.5, centro]];
  for (const [dx, ancho, color] of gajos) {
    const [ex, rx, ry] = [cx + dx * r, r * ancho, alto / 2];
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
      for (let x = Math.floor(ex - rx); x <= Math.ceil(ex + rx); x++) {
        const d = ((x - ex) / rx) ** 2 + ((y - cy) / ry) ** 2;
        if (d > 1) continue;
        let c = color;
        if (d > 0.78) c = borde;
        else if (dx <= 0 && x < ex - rx * 0.3 && y < cy - ry * 0.2 && umbral(x, y) < 0.6) c = luz;
        l.poner(x, y, c);
      }
    }
  }
  const arriba = Math.round(cy - alto / 2);
  rect(l, cx - 1, arriba - 4, 3, 6, "#6a5a2a");
  rect(l, cx - 1, arriba - 4, 1, 6, "#8a7a3a");
  hojaOval(l, cx + 2, arriba - 1, 7, -0.5, ["#3e7a2a", "#5a9a3a", "#9ad06a"]);
  for (const [dx, dy] of [[-2, -5], [-3, -6], [-4, -6], [-5, -5]]) l.poner(cx + dx, arriba + dy, "#5a8a2a");
}

// Una bellota (5 de ancho): el sombrerito con trama y el fruto
function bellota(l, x, y) {
  mapa(l, x - 2, y, [".ccc.", "ccccc", ".bbb.", ".bbb.", "..b.."], { c: "#8a5a2a", b: "#c8884a" }, 1);
}

// Una liana que cuelga desde arriba (x, y0), ondulando, con hojitas a los dos lados
function liana(l, x, y0, largo, hojas) {
  for (let k = 0; k < largo; k++) {
    const px = x + Math.round(Math.sin(k / 4) * 1.5);
    l.poner(px, y0 + k, "#5a7a3a");
    if (k % 5 === 3) hojaOval(l, px, y0 + k, 4, Math.PI / 2 + (k % 10 < 5 ? 0.9 : -0.9), hojas[k % hojas.length]);
  }
  hojaOval(l, x + Math.round(Math.sin(largo / 4) * 1.5), y0 + largo - 1, 5, Math.PI / 2, hojas[0]);
}

// Un montoncito de nieve que baja hasta abajo del todo (para que lo de encima no flote), con su luz
function montoncitoDeNieve(l, cx, arriba, media) {
  for (let y = arriba; y < l.alto; y++) {
    const ancho = Math.round(media * Math.min(1, 0.55 + ((y - arriba) / 6) * 0.45));
    for (let dx = -ancho; dx <= ancho; dx++) l.poner(cx + dx, y, y === arriba ? "#ffffff" : dx < -ancho / 2 ? "#ffffff" : (dx + y) % 7 ? "#eef4fa" : "#d8e4f0");
  }
}

// Una maceta con su planta, de pie en base
function maceta(l, x, base) {
  rect(l, x - 4, base - 8, 9, 8, "#d0805a");
  rect(l, x - 4, base - 8, 9, 1, "#e8a07a");
  rect(l, x + 3, base - 7, 1, 7, "#a8603e");
  for (const [dx, dy, rr] of [[0, -16, 5], [-3, -13, 3], [3, -13, 3], [0, -21, 3]]) disco(l, x + dx, base + dy, rr, "#3e9a4a");
  for (const [dx, dy] of [[-2, -19], [1, -22], [-4, -14], [2, -16]]) rect(l, x + dx, base + dy, 2, 1, "#6cc070");
}

// Una poción (un frasco de espray con tapón blanco), de pie en base
function pocion(l, x, base, color) {
  rect(l, x - 1, base - 11, 3, 2, "#f0f0f4");
  rect(l, x, base - 12, 1, 1, "#c8c8d4");
  rect(l, x - 2, base - 9, 5, 9, color);
  rect(l, x - 2, base - 6, 5, 2, "#ffffff");
  rect(l, x - 2, base - 9, 1, 9, "#ffffff", 0.45);
  rect(l, x + 2, base - 9, 1, 9, "#000000", 0.2);
}

// La franja del Centro Pokémon (para la de arriba; dada la vuelta, la de abajo): rojo y un filo blanco
function franjaDelCentro(l) {
  for (let x = 0; x < l.ancho; x++) {
    rect(l, x, 0, 1, 3, "#ee5a72");
    l.poner(x, 3, "#c83c56");
    l.poner(x, 4, "#ffffff");
    if (x % 8 === 0) l.poner(x, 1, "#ff9aac");
  }
}

// Las franjas de peligro (para la de arriba; dada la vuelta, la de abajo): amarillo y negro en diagonal
function franjaDePeligro(l) {
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < l.ancho; x++) {
      l.poner(x, y, y < 6 ? ((x + y) % 8 < 4 ? "#f0c020" : "#1a1a1e") : y === 6 ? "#5a5e6a" : "#2a2a30");
    }
  }
}

// Una alarma roja (cx: el centro): la caja, la luz y, si está encendida, el resplandor y el haz
function alarma(l, cx, encendida) {
  if (encendida) {
    brillo(l, cx, 6, 16, "#ff3030", 0.55, 0.4);
    for (let y = 8; y < 34; y++) {
      const media = Math.round((y - 8) * 0.55);
      for (let dx = -media; dx <= media; dx++) if (umbral(cx + dx, y) < 0.22 * (1 - (y - 8) / 26)) l.poner(cx + dx, y, "#ff5050", 0.35);
    }
  }
  rect(l, cx - 3, 2, 7, 2, "#2a2a30");
  rect(l, cx - 2, 4, 5, 4, encendida ? "#ff3a3a" : "#6a1818");
  l.poner(cx - 1, 5, encendida ? "#ffd0d0" : "#8a2a2a");
}

// Una caja de madera con la R (16×13, esquina de arriba a la izquierda en x, y)
function cajaRocket(l, x, y) {
  rect(l, x, y, 16, 13, "#8a5a30");
  rect(l, x, y, 16, 1, "#b07a44");
  rect(l, x, y + 6, 16, 1, "#6a4424");
  rect(l, x + 15, y, 1, 13, "#6a4424");
  mapa(l, x + 6, y + 2, ["##.", "#.#", "##.", "#.#"], { "#": "#a01820" }, 1);
}

// Un barril de metal de pie en base
function barril(l, cx, base) {
  for (let y = 0; y < 14; y++) {
    for (let dx = -5; dx <= 5; dx++) l.poner(cx + dx, base - y, y % 5 === 1 ? "#3a3e48" : dx < -2 ? "#8a8e9a" : dx > 2 ? "#4a4e58" : "#6a6e7a");
  }
  rect(l, cx - 4, base - 14, 9, 1, "#9a9eaa");
  mapa(l, cx - 2, base - 10, [".a.", "aaa", "a.a"], { a: "#f0c020" }, 1);
}

// Una noria (cx, cy: el eje; giro: cuánto ha girado): las patas, el aro, los radios y las cabinas,
// que cuelgan siempre derechas
const COLORES_CABINA = ["#ff5a6a", "#ffd23a", "#4aa8ff", "#7ad05a"];
function noria(l, cx, cy, r, giro) {
  for (let k = 0; k <= 36; k++) {
    for (const lado of [-1, 1]) l.poner(cx + Math.round((lado * k * 14) / 36), cy + k, k % 6 ? "#5a6ab8" : "#8a9ad8");
  }
  rect(l, cx - 16, cy + 36, 33, 2, "#5a6ab8");
  for (let i = 0; i < 8; i++) {
    const a = giro + (i * Math.PI) / 4;
    for (let k = 2; k < r; k++) l.poner(cx + Math.round(Math.cos(a) * k), cy + Math.round(Math.sin(a) * k), "#c8c8e0");
  }
  for (let k = 0; k < 220; k++) {
    const a = (k / 220) * 2 * Math.PI;
    l.poner(cx + Math.round(Math.cos(a) * r), cy + Math.round(Math.sin(a) * r), "#ff7aa0");
    l.poner(cx + Math.round(Math.cos(a) * (r - 1)), cy + Math.round(Math.sin(a) * (r - 1)), "#ffb0c8");
  }
  disco(l, cx, cy, 2, "#ff7aa0");
  l.poner(cx, cy, "#ffffff");
  for (let i = 0; i < 8; i++) {
    const a = giro + (i * Math.PI) / 4;
    const [x, y] = [cx + Math.round(Math.cos(a) * r), cy + Math.round(Math.sin(a) * r)];
    l.poner(x, y + 1, "#5a6ab8");
    rect(l, x - 2, y + 2, 5, 4, COLORES_CABINA[i % 4]);
    rect(l, x - 1, y + 3, 3, 1, "#ffffff");
  }
}

// Los banderines de una tira (dibujo 0 o 1: mecidos a un lado o al otro), colgando de un cordel
function tiraDeBanderines(l, dibujo) {
  const colores = ["#ff5a6a", "#ffd23a", "#4aa8ff", "#7ad05a", "#c07aff", "#ff9a3a"];
  const cordel = (x) => 1 + Math.round(Math.sin((Math.PI * (x % 64)) / 64) * 5);
  for (let x = 0; x < l.ancho; x++) l.poner(x, cordel(x), "#8a6a5a");
  for (let i = 0; i < l.ancho / 8; i++) {
    const x0 = i * 8 + 1;
    const y0 = cordel(x0 + 3) + 1;
    const ladeo = (i + dibujo) % 2 ? 1 : -1;
    for (let k = 0; k < 7; k++) {
      const media = Math.round(3 * (1 - k / 7));
      for (let dx = -media; dx <= media; dx++) l.poner(x0 + 3 + dx + Math.round((ladeo * k) / 4), y0 + k, colores[i % colores.length]);
    }
  }
}

// La montaña rusa de la Feria: la altura de la vía en cada columna (la fila de arriba del raíl), con
// sus subidas y bajadas suavizadas entre unos puntos (la subida grande, la caída, dos lomas)
const MONTANA_ANCHO = 110;
const MONTANA_ALTO = 54;
const PUNTOS_VIA = [[0, 46], [10, 46], [30, 6], [50, 44], [66, 22], [80, 42], [94, 32], [104, 46], [109, 46]];
function alturaVia(x) {
  const i = Math.max(0, PUNTOS_VIA.findIndex(([px], k) => x >= px && x <= (PUNTOS_VIA[k + 1] || [Infinity])[0]));
  const [[x0, y0], [x1, y1]] = [PUNTOS_VIA[i], PUNTOS_VIA[Math.min(i + 1, PUNTOS_VIA.length - 1)]];
  const t = x1 === x0 ? 0 : (x - x0) / (x1 - x0);
  return Math.round(y0 + (y1 - y0) * (0.5 - 0.5 * Math.cos(Math.PI * t)));
}

// La vía (raíl rojo con traviesas) sobre sus postes, con tirantes en cruz, y la caseta de salida
function montanaRusa(l) {
  for (let x = 2; x < l.ancho - 2; x += 6) {
    const y = alturaVia(x);
    rect(l, x, y + 2, 1, l.alto - y - 2, "#6a7ac0");
    const siguiente = alturaVia(x + 6);
    if (x + 6 < l.ancho - 2) {
      for (let k = 0; k <= 6; k++) {
        const ya = Math.round(y + 3 + ((l.alto - y - 3) * k) / 6);
        if (ya > Math.max(y, siguiente) + 2) l.poner(x + k, ya, "#9aa8e0");
      }
    }
  }
  for (let x = 0; x < l.ancho; x++) {
    const y = alturaVia(x);
    l.poner(x, y, "#e8383a");
    l.poner(x, y + 1, x % 3 ? "#b82830" : "#fff4f0");
  }
  // La caseta de salida, a la izquierda
  // (azul, con el tejadillo a rayas turquesa y blancas: en rojo y amarillo parecía una bandera)
  rect(l, 0, 40, 12, 6, "#5aa8e8");
  rect(l, 11, 40, 1, 6, "#3a7ac0");
  for (let x = 0; x < 12; x++) rect(l, x, 38, 1, 2, Math.floor(x / 2) % 2 ? "#ffffff" : "#3ac0b0");
  rect(l, 2, 42, 3, 4, "#2a4a7a");
  rect(l, 7, 41, 3, 2, "#d8f0ff");
  for (let x = 0; x < 12; x += 2) l.poner(x, 37, "#ffffff");
}

// Una carpa de feria a rayas, de pie en base (cx: el centro), con su banderita
function carpa(l, cx, base) {
  const [ancho, alto] = [32, 16];
  for (let y = 0; y < alto; y++) {
    const media = Math.round(ancho / 2 - 1);
    for (let dx = -media; dx <= media; dx++) l.poner(cx + dx, base - y, Math.floor((dx + 40) / 4) % 2 ? "#ff5a6a" : "#ffffff");
  }
  rect(l, cx - 3, base - 9, 7, 10, "#5a2a3a");
  for (let k = 0; k < 14; k++) {
    const media = Math.round(((ancho / 2 + 2) * k) / 14);
    for (let dx = -media; dx <= media; dx++) l.poner(cx + dx, base - alto - 14 + k, Math.floor((dx + 40) / 4) % 2 ? "#e8383a" : "#ffeaea");
  }
  for (let dx = -ancho / 2 - 1; dx <= ancho / 2 + 1; dx += 2) l.poner(cx + dx, base - alto, "#ffd23a");
  rect(l, cx, base - alto - 20, 1, 6, "#6a4a3a");
  rect(l, cx + 1, base - alto - 20, 4, 2, "#4aa8ff");
}

// Los globitos que suben (un globo con su cordel) y el ramo de la esquina
const COLORES_GLOBITO = [["#ff5a6a", "#c83a4a"], ["#4aa8ff", "#2a78d0"], ["#ffd23a", "#d8a020"], ["#7ad05a", "#4a9a3a"], ["#c07aff", "#8a4ad0"]];
function globito(l, x, y, [color, sombra]) {
  disco(l, x, y, 3, sombra);
  disco(l, x - 1, y - 1, 2, color);
  l.poner(x - 1, y - 2, "#ffffff");
  l.poner(x, y + 4, sombra);
  for (let k = 5; k < 11; k++) l.poner(x + (k % 3 === 0 ? 1 : 0), y + k, "#8a7a6a");
}
function ramoDeGlobos(l, cx, base) {
  const puntos = [[-6, -30], [0, -34], [6, -29], [-3, -24], [4, -22]];
  for (const [dx, dy] of puntos) {
    for (let k = 0; k <= 10; k++) l.poner(cx + Math.round((dx * (10 - k)) / 10), base + dy + 4 + Math.round(((-dy - 4) * k) / 10), "#8a7a6a");
  }
  puntos.forEach(([dx, dy], i) => globito(l, cx + dx, base + dy, COLORES_GLOBITO[i % COLORES_GLOBITO.length]));
  rect(l, cx - 1, base - 1, 3, 2, "#e8383a");
}

// Un planeta pequeño, con luz arriba a la izquierda; colores: [luz, medio, sombra]
function planetaChico(l, cx, cy, r, [luz, medio, sombra]) {
  for (let y = -r; y <= r; y++) {
    for (let x = -r; x <= r; x++) {
      if (x * x + y * y > r * r + r * 0.5) continue;
      const k = (-x - y) / (r * 1.5);
      l.poner(cx + x, cy + y, k > 0.3 ? luz : k > -0.3 || umbral(cx + x, cy + y) < k + 0.6 ? medio : sombra);
    }
  }
}

// ---------- Piezas de los diseños de tarjeta (los sencillos de la Tienda) ----------
//
// No son paisajes: un fondo con estampado y la decoración en las esquinas y los bordes, alrededor
// de la foto y el nombre. Cada esquina se dibuja como la de arriba a la derecha (la que siempre se
// ve en «Amigos»); las de la izquierda son la misma dada la vuelta.

// El lienzo dado la vuelta (de lado, de arriba abajo o las dos)
const espejado = (l, espejoX, espejoY) => ({ ...l, poner: (x, y, c, a) => l.poner(espejoX ? l.ancho - 1 - x : x, espejoY ? l.alto - 1 - y : y, c, a) });

// La franja de abajo del bosque: musgo, hierbas, helechos pequeños y setas, cada una a su aire
function bordeDeBosque(l, azar) {
  for (let x = 0; x < l.ancho; x++) for (let y = l.alto - 3 + Math.round(Math.sin(x / 5)); y < l.alto; y++) l.poner(x, y, (x + y) % 3 ? "#5a9a3a" : "#78b44a");
  for (let x = 4; x < l.ancho; x += 6 + Math.floor(azar() * 6)) {
    const que = azar();
    if (que < 0.25) helecho(l, x, l.alto - 1, 8 + Math.floor(azar() * 6), azar() < 0.5 ? -1 : 1, ["#2e6e34", "#4a9a42", "#8cd070"]);
    else if (que < 0.42) seta(l, x, l.alto - 1, 2 + Math.floor(azar() * 2));
    else brizna(l, x, l.alto, 4 + Math.floor(azar() * 6), [(azar() - 0.5) * 0.8, -1], 0.2, ["#2e6e34", "#4a9a42", "#8cd070"], 2);
  }
}

// Capas para las esquinas que se digan, de ancho × alto. pintar(l, azar, abajo): l ya está dado la
// vuelta de lado si va a la izquierda (la esquina siempre queda a la derecha); abajo dice si va
// abajo (allí lo que está de pie va con la base en l.alto, y lo que cuelga se da la vuelta con espejado)
function esquinas(ancho, alto, pintar, cuales = ["arriba-derecha", "arriba-izquierda", "abajo-derecha", "abajo-izquierda"]) {
  return cuales.map((nombre) => {
    const izquierda = nombre.endsWith("izquierda");
    const abajo = nombre.startsWith("abajo");
    return {
      nombre: `esquina-${nombre}`, ancho, alto, repetir: "no", recortar: true,
      sitio: { x: 0, lado: izquierda ? "izquierda" : "derecha", y: 0, desde: abajo ? "abajo" : "arriba" },
      pintar(l, azar) { pintar(espejado(l, izquierda, false), azar, abajo); }
    };
  });
}

// Una brizna larga y curva (hierba, junco): desde (x, y) hacia (dx, dy), torciéndose (curva: hacia
// qué lado y cuánto), gruesa al principio y en punta; el filo de un lado, claro
function brizna(l, x, y, largo, [dx, dy], curva, [oscuro, medio, claro], grueso = 3) {
  const n = Math.hypot(dx, dy);
  const [ux, uy] = [dx / n, dy / n];
  const [px, py] = [-uy, ux];
  for (let k = 0; k <= largo * 1.5; k++) {
    const t = k / (largo * 1.5);
    const cx = x + ux * t * largo + px * curva * t * t * largo;
    const cy = y + uy * t * largo + py * curva * t * t * largo;
    const g = Math.max(1, Math.round(grueso * (1 - t * 0.85)));
    for (let j = 0; j < g; j++) l.poner(Math.round(cx + px * j), Math.round(cy + py * j), j === 0 ? claro : j === g - 1 ? oscuro : medio);
  }
}

// Una hoja ovalada en cualquier dirección (ángulo en radianes), con el nervio claro
function hojaOval(l, x, y, largo, angulo, [oscuro, medio, claro]) {
  const [ux, uy] = [Math.cos(angulo), Math.sin(angulo)];
  const R = Math.ceil(largo) + 1;
  for (let yy = -R; yy <= R; yy++) {
    for (let xx = -R; xx <= R; xx++) {
      const a = xx * ux + yy * uy;
      const b = -xx * uy + yy * ux;
      if (a < 0 || a > largo) continue;
      if (Math.abs(b) > Math.sin((Math.PI * a) / largo) * largo * 0.34 + 0.3) continue;
      l.poner(x + xx, y + yy, Math.abs(b) < 0.5 && a > 1 && a < largo - 1 ? claro : b < 0 ? medio : oscuro);
    }
  }
}

// Una rama con hojas que entra por la esquina de arriba a la derecha y, en algunas ramitas, frutos
// (fruto(l, x, y, azar)); hojas: dos juegos de colores que se alternan
// (tam: lo que ocupa la rama, [ancho, alto]; el lienzo, más grande: si no, las hojas de las puntas
// se cortaban en seco contra su borde)
function esquinaFrondosa(l, azar, { hojas, fruto, rama = ["#7a5a3a", "#5a3e26"], tam = [l.ancho, l.alto] }) {
  const [W0] = [l.ancho];
  const [w, h] = tam;
  const sitios = [];
  const frutos = [];
  const trazo = (x0, y0, x1, y1, grueso) => {
    const pasos = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
    const angulo = Math.atan2(y1 - y0, x1 - x0);
    for (let k = 0; k <= pasos; k++) {
      const t = k / pasos;
      const x = Math.round(x0 + (x1 - x0) * t);
      const y = Math.round(y0 + (y1 - y0) * t + Math.sin(t * Math.PI * 2) * 2);
      const g = Math.max(1, Math.round(grueso * (1 - t * 0.6)));
      for (let j = 0; j < g; j++) l.poner(x, y + j, j === 0 ? rama[0] : rama[1]);
      if (k > 3 && k % 5 === 0) sitios.push([x, y, angulo + (k % 10 ? -1 : 1) * (0.9 + azar() * 0.5), 6 + Math.floor(azar() * 4)]);
      if (fruto && k > 8 && k % 14 === 7) frutos.push([x + Math.round((azar() - 0.5) * 4), y + 4 + Math.floor(azar() * 3)]);
    }
    sitios.push([Math.round(x1), Math.round(y1), angulo, 8]);
  };
  trazo(W0 + 2, -2, W0 - w + Math.round(w * 0.15), Math.round(h * 0.42), 3);
  trazo(W0 - 4, Math.round(h * 0.12), W0 - w + Math.round(w * 0.55), Math.round(h * 0.85), 2);
  sitios.forEach(([x, y, angulo, largo], i) => hojaOval(l, x, y, largo, angulo, hojas[i % hojas.length]));
  for (const [x, y] of frutos) fruto(l, x, y, azar);
}

// Una seta de sombrero rojo con lunares blancos, de pie en base
function seta(l, x, base, tam) {
  const pie = tam + 1;
  rect(l, x - 1, base - pie, 3, pie, "#f4ecd8");
  rect(l, x + 1, base - pie, 1, pie, "#d8ccb4");
  const top = base - pie;
  for (let y = -tam; y <= 0; y++) {
    for (let dx = -tam - 1; dx <= tam + 1; dx++) {
      if (dx * dx + (y * 1.4) ** 2 > (tam + 1) ** 2) continue;
      l.poner(x + dx, top + y, y === 0 ? "#f0d8c0" : dx + y < -tam * 0.7 ? "#ff7a6a" : dx > tam * 0.4 ? "#b82e2a" : "#e8443a");
    }
  }
  for (const [dx, dy] of [[-Math.round(tam * 0.5), -Math.round(tam * 0.5)], [Math.round(tam * 0.4), -Math.round(tam * 0.3)], [0, -tam + 1]]) {
    l.poner(x + dx, top + dy, "#ffffff");
    if (tam > 4) l.poner(x + dx + 1, top + dy, "#ffffff");
  }
}

// Un helecho: el tallo que sube curvándose y hojitas a los dos lados, más cortas hacia la punta
function helecho(l, x, base, largo, lado, [oscuro, medio, claro]) {
  for (let k = 0; k < largo; k++) {
    const t = k / largo;
    const cx = Math.round(x + lado * t * t * largo * 0.45);
    const cy = base - k;
    l.poner(cx, cy, oscuro);
    if (k % 3 === 1 && t < 0.92) {
      const corta = Math.max(1, Math.round((1 - t) * 6));
      for (let j = 1; j <= corta; j++) {
        l.poner(cx - j, cy - Math.floor(j / 2), j === corta ? claro : medio);
        l.poner(cx + j, cy - Math.floor(j / 2), j === corta ? claro : oscuro);
      }
    }
  }
}

// Un cristal: un prisma que sube inclinado y acaba en punta, con la cara izquierda clara
function cristal(l, x, base, alto, ancho, inclina, [oscuro, medio, claro]) {
  for (let k = 0; k < alto; k++) {
    const w = Math.max(0, Math.round(Math.min(ancho, ((alto - k) * ancho) / Math.max(1, ancho * 1.6))));
    const cx = Math.round(x + inclina * k);
    for (let j = -w; j <= w; j++) l.poner(cx + j, base - k, j < -w / 3 ? claro : j <= w / 3 ? medio : oscuro);
  }
  l.poner(Math.round(x + inclina * (alto - 2)), base - alto + 2, "#ffffff");
  const eje = [];
  for (let k = 1; k < alto - 3; k++) {
    const w = Math.max(0, Math.round(Math.min(ancho, ((alto - k) * ancho) / Math.max(1, ancho * 1.6))));
    if (w >= 2) eje.push([Math.round(x + inclina * k), base - k]);
  }
  coserEje(l, eje);
}

// Un racimo de cristales con su resplandor (escala: 1, el normal)
function racimoCristales(l, x, base, escala, colores) {
  brillo(l, x, base - Math.round(10 * escala), Math.round(20 * escala), colores[2], 0.5, 0.4);
  for (const [dx, alto, ancho, inclina] of [[-8, 11, 2, -0.4], [7, 13, 2, 0.4], [-3, 19, 3, -0.15], [3, 16, 2, 0.18], [0, 25, 3, 0]]) {
    cristal(l, x + Math.round(dx * escala), base, Math.round(alto * escala), Math.max(1, Math.round(ancho * escala)), inclina, colores);
  }
}

// Una estalactita que cuelga desde arriba (y0), con la cara izquierda clara
function estalactita(l, x, y0, largo, ancho, [oscuro, medio, claro]) {
  for (let k = 0; k < largo; k++) {
    const w = Math.round(ancho * (1 - k / largo) ** 0.8);
    for (let j = -w; j <= w; j++) l.poner(x + j, y0 + k, j < -w / 2 ? claro : j <= w / 3 ? medio : oscuro);
  }
  const eje = [];
  for (let k = 1; k < largo - 2; k++) if (Math.round(ancho * (1 - k / largo) ** 0.8) >= 2) eje.push([x, y0 + k]);
  coserEje(l, eje);
}

// Un cactus de brazos (saguaro), de pie en base, con costillas y espinas
function cactus(l, x, base, alto, [oscuro, medio, claro]) {
  const columna = (cx, y0, y1, ancho) => {
    for (let y = y0; y <= y1; y++) {
      for (let j = 0; j < ancho; j++) l.poner(cx + j, y, j === 0 ? claro : j === ancho - 1 ? oscuro : j === Math.floor(ancho / 2) && y % 2 ? oscuro : medio);
    }
    for (let j = 1; j < ancho - 1; j++) l.poner(cx + j, y0 - 1, medio);
  };
  columna(x - 3, base - alto + 1, base, 7);
  const brazo = (lado, alturaBrazo, sube) => {
    const y = base - alturaBrazo;
    const x0 = lado < 0 ? x - 8 : x + 4;
    for (let j = 0; j < 5; j++) for (let k = 0; k < 4; k++) l.poner(x0 + j, y + k, k === 0 ? claro : k === 3 ? oscuro : medio);
    columna(lado < 0 ? x - 9 : x + 7, y - sube, y + 3, 5);
  };
  brazo(-1, Math.round(alto * 0.45), Math.round(alto * 0.3));
  brazo(1, Math.round(alto * 0.62), Math.round(alto * 0.22));
  for (let k = 3; k < alto; k += 4) for (const dx of [-4, 4]) l.poner(x + dx, base - k, "#fff4c8");
}

// Una baya redonda con brillo y su coronita de hojas; colores: [el suyo, sombra, luz]
const COLORES_BAYA = [
  ["#3a78e0", "#2a54a8", "#a8d0ff"], ["#e8383a", "#a82428", "#ff9a90"], ["#ff9ac0", "#e06a98", "#ffe0ec"],
  ["#ffd23a", "#d8a020", "#fff4b0"], ["#ff8a3a", "#c8542a", "#ffc8a0"]
];
function baya(l, x, y, r, [color, sombra, luz]) {
  disco(l, x, y, r, sombra);
  disco(l, x - 1, y - 1, Math.max(1, r - 1), color);
  const b = Math.ceil(r / 2);
  l.poner(x - b, y - b, luz);
  if (r > 2) l.poner(x - b + 1, y - b, luz);
  l.poner(x, y - r - 1, "#3e8a32");
  l.poner(x - 1, y - r, "#5cb844");
  l.poner(x + 1, y - r, "#5cb844");
}

// Una cesta de mimbre llena de bayas, de pie en base (cx: el centro): primero el asa (entera, de
// tres píxeles de grueso), luego las bayas amontonadas y delante la cesta
function cestaDeBayas(l, cx, base, azar) {
  const [ancho, alto, r] = [40, 15, 18];
  const arriba = base - alto;
  for (let k = 0; k <= 60; k++) {
    const a = Math.PI * (k / 60);
    const [x, y] = [Math.round(cx - Math.cos(a) * r), Math.round(arriba - Math.sin(a) * r)];
    l.poner(x, y - 1, "#f0c888");
    l.poner(x, y, "#c8904a");
    l.poner(x, y + 1, "#8a5424");
  }
  for (let k = 0; k < 28; k++) {
    const dx = -16 + Math.floor(azar() * 33);
    baya(l, cx + dx, arriba - 1 - Math.floor(azar() * (6 - Math.abs(dx) / 5)), 3, COLORES_BAYA[k % COLORES_BAYA.length]);
  }
  for (let y = 0; y < alto; y++) {
    const media = Math.round(ancho / 2 - y * 0.3);
    for (let dx = -media; dx <= media; dx++) {
      const trenza = (Math.floor((dx + 40) / 3) + Math.floor(y / 2)) % 2;
      l.poner(cx + dx, arriba + y, y < 2 ? "#e0b070" : y === 2 ? "#8a5424" : dx > media - 3 ? "#8a5424" : trenza ? "#c8904a" : "#a06a30");
    }
  }
}

// Una Poké Ball pequeña (4×4) para la máquina del Centro Pokémon; si brilla, más clara
function pokeBallChica(l, x, y, brilla) {
  mapa(l, x, y, [".rr.", "rkkr", "wkkw", ".ww."], brilla
    ? { r: "#ff9aa8", k: "#8a7a9a", w: "#ffffff" }
    : { r: "#e83848", k: "#3a3040", w: "#f2eef4" }, 1);
}

// La máquina del Centro Pokémon en cada momento (x0: dónde empieza ese dibujo en la capa): 0 vacía,
// de 1 a 6 con esas Poké Balls puestas (la pantalla, con su barra de carga) y 7 brillando
function maquinaCuracion(l, x0, cuadro) {
  const x = x0 + 64;
  rect(l, x + 18, 0, 14, 9, "#7a8098");
  rect(l, x + 19, 1, 12, 7, cuadro === 7 ? "#d8f8ff" : cuadro ? "#6ad0f0" : "#4a8ab0");
  if (cuadro && cuadro < 7) rect(l, x + 20, 5, Math.max(1, Math.round((10 * cuadro) / 6)), 2, "#e8fbff");
  if (!cuadro) for (const y of [3, 5]) rect(l, x + 20, y, y === 3 ? 7 : 5, 1, "#9ad4ee");
  if (cuadro === 7) brillo(l, x + 16, 11, 16, "#fff6b0", 0.55, 0.5);
  rect(l, x, 8, 32, 7, "#7a8098");
  rect(l, x + 1, 9, 30, 5, "#dfe3ee");
  rect(l, x + 1, 9, 30, 1, "#ffffff");
  for (let i = 0; i < 6; i++) {
    const bx = x + 2 + i * 5;
    rect(l, bx, 10, 4, 4, "#a8afc4");
    if (i < Math.min(cuadro, 6)) pokeBallChica(l, bx, 10, cuadro === 7);
  }
  if (cuadro === 7) for (const [dx, dy] of [[1, 7], [16, 6], [31, 7]]) destello(l, x + dx, dy, ["#fff6b0", "#ffffff"]);
}

// ---------- Dibujos que se turnan ----------
//
// Para que algo cambie de dibujo sin moverse (un Pokémon que parpadea o mueve la cola, el agua de
// una cascada, una llama), cada dibujo va en su capa, en el mismo sitio, y en cada momento solo uno
// está a la vista: los demás se apartan FUERA píxeles (hacia arriba los que van desde abajo, hacia
// abajo los otros), lejos de cualquier tarjeta. De entrada (y sin animación, con «reducir
// movimiento») solo se ve el primero de cada grupo: los demás llevan «apartada».

const FUERA = 2000;
const lejos = (capa) => (capa.sitio.desde === "abajo" ? -FUERA : FUERA);
function apartadaDe(capa) {
  return capa.apartada ? lejos(capa) : 0;
}

// La animación: grupos de capas que se turnan, { capas: [capa, ...] (la primera, la de entrada),
// pasos: [[desde, cual], ...] (en la vuelta, de 0 a 1; cual, el índice en capas) }. Marca las que
// empiezan apartadas y devuelve la animación (en el eje y). Con steps(1) cada fotograma se queda
// quieto hasta el siguiente: basta uno por cambio (no hace falta el de «justo antes»).
function turnos(duracion, grupos) {
  const mueve = {};
  const paradas = new Set([0, 1]);
  for (const { capas, pasos } of grupos) {
    const cualEn = (t) => pasos.reduce((cual, [desde, c]) => (t + 1e-6 >= desde ? c : cual), pasos[0][1]);
    for (const [desde] of pasos.slice(1)) paradas.add(desde);
    capas.forEach((capa, i) => {
      if (i > 0) capa.apartada = true;
      // A la vista: sin apartar (las apartadas, vuelven); si no, apartada
      mueve[capa.nombre] = (t) => [0, cualEn(t) === i ? -apartadaDe(capa) : lejos(capa) - apartadaDe(capa)];
    });
  }
  return { nombre: "turnos", eje: "y", duracion, pasos: 1, paradas: [...paradas], mueve };
}

// Cada vez que toca otro dibujo, en una vuelta: n cambios iguales que van pasando por los k dibujos
const ciclo = (n, k, desfase = 0) => Array.from({ length: n }, (_, i) => [i / n, (i + desfase) % k]);

// ---------- La Tienda ----------
//
// Cada fondo: su cielo (un degradado opaco), sus capas (la primera, la de más arriba) y, si se
// mueve, cómo. Con cieloDeDia, el cielo es azul de día y se le añaden detrás unas nubes blancas.
// En cada capa:
//   ancho × alto, repetir ("x": a lo ancho; "xy": también hacia abajo; "no": una vez), dónde va
//   (desde la izquierda o la derecha y desde arriba o abajo, en píxeles del dibujo) y mueve: lo
//   que se desplaza en una vuelta de la animación, [derecha, abajo] (un múltiplo de su tamaño, para
//   que no se note el salto al volver a empezar), o una función del momento (0…1) si no va recto.

// Lo que hace Wobbuffet en la Guarida Rocket a lo largo de la vuelta: [desde, dibujo]
// (0 recta; 1 y 2, meneándose a un lado y al otro). Está siempre (pedido: antes aparecía y se iba)
const WOBBUFFET = [[0, 0], [0.3, 1], [0.35, 2], [0.4, 1], [0.45, 2], [0.5, 0], [0.8, 1], [0.85, 2], [0.9, 0]];
const LADEOS_WOBBUFFET = [0, -2, 2];

// Las estrellas fugaces de «Noche estrellada»: [empieza, acaba] (en la vuelta, de 0 a 1) y de dónde sale
const FUGACES = [[0.12, 0.18, -30], [0.47, 0.53, 120], [0.8, 0.86, 40]];

// La máquina del Centro Pokémon: vacía, va recibiendo las seis Poké Balls, brillan unas veces y se
// vacía (dibujos de maquinaCuracion, que se turnan en el mismo sitio)
const CURACION = [[0, 0], [0.12, 1], [0.18, 2], [0.24, 3], [0.3, 4], [0.36, 5], [0.42, 6], [0.52, 7], [0.58, 6], [0.64, 7], [0.7, 6], [0.76, 7], [0.82, 6], [0.92, 0]];

// Momentos repartidos por la vuelta (para lo que se mueve en curva: flotar, mecerse)
const repartidos = (n) => Array.from({ length: n + 1 }, (_, i) => i / n);

// Tejidos (2026-12-02: los sencillos de la Tienda, con «tejido» (su tela)), a juego con el estilo
// Parches de la web. Dos cosas:
//   · La tela: el punto de media (las «uves» del jersey) en la capa de más abajo, justo encima del
//     cielo, y suave (si no, en pequeño no se lee lo que va encima).
//   · Lo de encima, bordado pieza a pieza (bordarDibujo, al pintar cada capa): ver abajo.
//   · Cada fondo, su tela («tejido: "media"»...), para que no sean todos iguales:
//       media: punto de media (las uves del jersey)     arroz: punto de arroz (bultitos al tresbolillo)
//       canale: canalé (costillas de arriba abajo)      acolchado: rombos cosidos, como un edredón
//       cesta: tejido de cesta (tiras que se cruzan)    lino: tafetán fino
//       espiga: espiguilla (rayitas en uve tumbada)     canutillo: rayas tumbadas, como el mar
//       gofre: cuadritos en relieve (piqué de gofre)    ochos: trenzas de jersey
//       fieltro: motas sueltas, como el tapete             sarga: rayitas en diagonal
//       panal: celdillas                                  jaspeado: hebras sueltas, de grano grueso
//       (Eeveelutions: con una de grano fino no se veía el brillo de trama que sube del suelo)
//     W y w: luz; K y k: sombra; «.»: nada.
const PATRON_ACOLCHADO = Array.from({ length: 8 }, (_, y) => Array.from({ length: 8 }, (_, x) => {
  const enRaya = (x + y) % 8 === 0 || (x - y + 8) % 8 === 0;
  if (enRaya) return x % 2 ? "." : "W";
  return (x + y) % 8 === 1 || (x - y + 8) % 8 === 7 ? "k" : ".";
}).join(""));
// Espiga: rayitas en diagonal, a un lado hacia abajo y al otro hacia arriba
const PATRON_ESPIGA = Array.from({ length: 4 }, (_, y) => Array.from({ length: 8 }, (_, x) => {
  const v = x < 4 ? vuelta(x - y, 4) : vuelta(x + y, 4);
  return v === 0 ? "W" : v === 2 ? "k" : ".";
}).join(""));
const TELAS = {
  media: ["wW..Kk", ".wWKk.", "k.WK.k", "Kk..kK"],
  arroz: ["Wk..", "kK..", "..Wk", "..kK"],
  canale: ["Ww.K", "Ww.K", "w..k"],
  acolchado: PATRON_ACOLCHADO,
  cesta: ["WwwwWkWk", "kkkKwkwk", "WwwwWkWk", "kkkKwKwK", "WkWkWwww", "wkwkkkkK", "WkWkWwww", "wKwKkkkK"],
  lino: ["W.w.", ".k.K"],
  espiga: PATRON_ESPIGA,
  canutillo: ["wWWw....", "........", "....kKKk", "........"],
  gofre: ["w.w.w.", "......", "w....k", "......", "w....k", ".k.k.k"],
  ochos: ["k.W..W.k", "k..WW..k", "k..wW..k", "k.W..W.k", "kW....Wk", "kw....wk"],
  fieltro: ["w...k...", "..k...w.", ".w....k.", "....w...", "k.....w.", "...k....", ".w...k..", "......wk"],
  sarga: ["W.k.", ".W.k", "k.W.", ".k.W"],
  panal: ["..Ww..", ".k..W.", "k....w", "k....W", ".k..w.", "..kK.."],
  jaspeado: ["Ww.......k", "..........", "....kK....", "..........", ".......Ww.", "..........", "..Kk......", ".........."]
};
const LUZ_PUNTO = { W: ["#ffffff", 0.13], w: ["#ffffff", 0.06], K: ["#000000", 0.12], k: ["#000000", 0.06] };

// Bordar un dibujo: cada pieza maciza (lo casi opaco; lo medio transparente, como el estampado, se
// queda impreso en la tela) con
//   · puntadas de satén: rayas en diagonal un poco más claras y más oscuras por dentro;
//   · un contorno de hilo por fuera, de su color más oscuro;
//   · costura de puntos clara por dentro: la que apunta cada pieza al pintarse (poner(x, y, COSER): cada
//     bola de una nube, el eje de un cristal o de una estalactita...); lejos de esas, una a
//     dos píxeles del borde en las piezas gruesas (en las pequeñas no cabe);
//   · y debajo, una sombrita: el bordado abulta sobre la tela.
//   (sinCostura: la capa, sin la costura de siempre; solo la que apunte ella. hilo: [color, cuánto] de
//   la costura, si no va la de siempre: más oscura en las cajas de madera de la Guarida Rocket, azul
//   claro en la nieve. contornoClaro: el color del contorno de las piezas muy claras, si no es su
//   color oscurecido, que en lo blanco sale gris: azul claro en la nieve)
//   cortes: los lados del lienzo que caen en el borde de la tarjeta (cortesDe). Lo que toca uno sigue
//   por fuera (la arena, la hierba, una Poké Ball cortada): ahí no termina la pieza, así que no lleva
//   costura (2026-12-03, pedido: era una raya recta de puntos que no seguía el contorno de nada)
function bordarDibujo(datos, costuras, ancho, alto, { envolverX = false, envolverY = false, sinCostura = false, hilo = null, contornoClaro = null, cortes = {} } = {}) {
  const MACIZO = 200;
  const dentro = (x, y) => {
    if (envolverX) x = vuelta(x, ancho); else if (x < 0 || x >= ancho) return null;
    if (envolverY) y = vuelta(y, alto); else if (y < 0 || y >= alto) return null;
    return (y * ancho + x) * 4;
  };
  const macizo = (x, y) => {
    if (!envolverX && (x < 0 || x >= ancho)) {
      if (!cortes[x < 0 ? "izquierda" : "derecha"]) return false;
      x = x < 0 ? 0 : ancho - 1;
    }
    if (!envolverY && (y < 0 || y >= alto)) {
      if (!cortes[y < 0 ? "arriba" : "abajo"]) return false;
      y = y < 0 ? 0 : alto - 1;
    }
    return datos[dentro(x, y) + 3] >= MACIZO;
  };
  // Distancia (a pasos) hasta lo que no es macizo
  const lejos = new Int16Array(ancho * alto);
  let cola = [];
  for (let y = 0; y < alto; y++) for (let x = 0; x < ancho; x++) {
    if (!macizo(x, y)) continue;
    if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => !macizo(x + dx, y + dy))) { lejos[y * ancho + x] = 1; cola.push([x, y]); }
  }
  while (cola.length) {
    const siguiente = [];
    for (const [x, y] of cola) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const i = dentro(x + dx, y + dy);
      if (i === null || datos[i + 3] < MACIZO) continue;
      const k = i / 4;
      if (!lejos[k]) { lejos[k] = lejos[(dentro(x, y)) / 4] + 1; siguiente.push([(x + dx + ancho) % ancho, (y + dy + alto) % alto]); }
    }
    cola = siguiente;
  }
  const cercaDeCostura = new Uint8Array(ancho * alto);
  for (let y = 0; y < alto; y++) for (let x = 0; x < ancho; x++) {
    if (!costuras[y * ancho + x]) continue;
    for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
      const j = dentro(x + dx, y + dy);
      if (j !== null) cercaDeCostura[j / 4] = 1;
    }
  }
  const antes = datos.slice();
  const mezcla = (i, hacia, cuanto) => { for (let c = 0; c < 3; c++) datos[i + c] = Math.round(antes[i + c] + (hacia - antes[i + c]) * cuanto); };
  for (let y = 0; y < alto; y++) for (let x = 0; x < ancho; x++) {
    const i = (y * ancho + x) * 4;
    const d = lejos[y * ancho + x];
    if (d) {
      // Costura: a 3 del borde, solo donde la pieza es gruesa (algo a 4 o más justo al lado)
      const gruesa = d === 3 && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => {
        const j = dentro(x + dx, y + dy);
        return j !== null && lejos[j / 4] >= 4;
      });
      // (en las piezas muy claras, el hilo de la costura, más oscuro: si no, no se ve; en las muy
      // oscuras, como las rocas de Magma, apenas más claro: si no, destaca demasiado)
      const luz = 0.3 * antes[i] + 0.59 * antes[i + 1] + 0.11 * antes[i + 2];
      const coser = costuras[y * ancho + x] || (gruesa && !sinCostura && !cercaDeCostura[y * ancho + x] && (x + y) % 2 === 0);
      if (coser && hilo) for (let c = 0; c < 3; c++) datos[i + c] = Math.round(antes[i + c] + (rgb(hilo[0])[c] - antes[i + c]) * hilo[1]);
      else if (coser) mezcla(i, luz > 200 ? 0 : 255, luz > 200 ? 0.3 : luz < 90 ? 0.2 : 0.55);
      else if (d >= 2) {
        const raya = vuelta(x - y, 3);
        if (raya === 0) mezcla(i, 255, 0.16);
        else if (raya === 1) mezcla(i, 0, 0.08);
      }
      continue;
    }
    // Fuera de la pieza: el contorno (del color de la pieza de al lado, más oscuro) y la sombra debajo
    const vecina = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => dentro(x + dx, y + dy)).find((j) => j !== null && antes[j + 3] >= MACIZO);
    if (vecina !== undefined && antes[i + 3] < MACIZO) {
      const clara = 0.3 * antes[vecina] + 0.59 * antes[vecina + 1] + 0.11 * antes[vecina + 2] > 200;
      for (let c = 0; c < 3; c++) datos[i + c] = contornoClaro && clara ? rgb(contornoClaro)[c] : Math.round(antes[vecina + c] * 0.55);
      datos[i + 3] = 255;
      continue;
    }
    const arriba = dentro(x, y - 1);
    const arriba2 = dentro(x, y - 2);
    if (arriba !== null && arriba2 !== null && antes[i + 3] === 0 && antes[arriba + 3] === 0 && antes[arriba2 + 3] >= MACIZO) {
      datos.set([0, 0, 0, 60], i);
    }
  }
}

const HILO_OSCURO = ["#000000", 0.35];

// Los lados del lienzo de una capa que caen en el borde de la tarjeta (los de su sitio, pegados al
// borde; en las que se repiten, ese lado da la vuelta y no cuenta). sigue: lados que se dan por
// cortados aunque no toquen el borde (lo tapa algo, como la franja del Centro Pokémon)
function cortesDe(capa) {
  const { x = 0, y = 0, lado = "izquierda", desde = "arriba" } = capa.sitio;
  const sigue = capa.sigue || [];
  return {
    arriba: (desde === "arriba" && y <= 0) || sigue.includes("arriba"),
    abajo: (desde === "abajo" && y <= 0) || sigue.includes("abajo"),
    izquierda: (lado === "izquierda" && x <= 0) || sigue.includes("izquierda"),
    derecha: (lado === "derecha" && x <= 0) || sigue.includes("derecha")
  };
}

// Un Pokémon bordado (2026-12-17, pedido: sin el borde blanco de pegatina que llevaban; cosido a la tela,
// como lo demás): lo que pinte «dibujar» (en un lienzo aparte), bordado, con su contorno de hilo y su sombrita.
// ladeo(y): cuántos píxeles se corre cada fila, ya bordada (para menearse sin deformar la cara). La capa va con
// sinBordar: se borda aquí.
function bordado(l, dibujar, ladeo = () => 0) {
  const t = lienzo(l.ancho, l.alto, false, false, true);
  dibujar(t);
  bordarDibujo(t.datos, t.costuras, t.ancho, t.alto, { sinCostura: t.sinCostura });
  const { ancho, alto } = l;
  for (let y = 0; y < alto; y++) {
    const corre = Math.round(ladeo(y));
    for (let x = Math.max(0, corre); x < Math.min(ancho, ancho + corre); x++) {
      const i = (y * ancho + x - corre) * 4;
      if (t.datos[i + 3]) l.poner(x, y, `#${[...t.datos.subarray(i, i + 3)].map((c) => c.toString(16).padStart(2, "0")).join("")}`, t.datos[i + 3] / 255);
    }
  }
}

// ---------- Piezas de Estanque de koi y Mapa del tesoro (2026-12-16) ----------

// Un nenúfar visto desde arriba: redondo, con su corte (hacia «corte», en radianes) y los nervios claros
function nenufar(l, cx, cy, r, corte, [oscuro, medio, claro]) {
  for (let y = -r; y <= r; y++) {
    for (let x = -r; x <= r; x++) {
      const d = Math.hypot(x, y);
      if (d > r + 0.2) continue;
      const a = Math.atan2(y, x);
      const lejosDelCorte = Math.abs(Math.atan2(Math.sin(a - corte), Math.cos(a - corte)));
      if (d > 1.5 && lejosDelCorte < 0.3) continue;
      const nervio = d > 2 && d < r - 1.5 && Math.abs(Math.sin((a - corte) * 3.5)) * d < 0.75;
      l.poner(cx + x, cy + y, d > r - 1 ? oscuro : nervio ? claro : medio);
    }
  }
}

// Una flor de loto abierta: dos vueltas de pétalos en punta y el centro amarillo
function loto(l, cx, cy, r, [fuera, dentro] = [["#d8588c", "#f48ab2", "#ffc2d8"], ["#f48ab2", "#ffd0e0", "#ffffff"]]) {
  for (let k = 0; k < 8; k++) hojaOval(l, cx, cy, r, (k * Math.PI) / 4 + Math.PI / 8, fuera);
  for (let k = 0; k < 6; k++) hojaOval(l, cx, cy, Math.round(r * 0.68), (k * Math.PI) / 3, dentro);
  disco(l, cx, cy, 1, "#ffd23a");
}

// Una carpa koi vista desde arriba, nadando hacia «lado» (1, a la derecha): el cuerpo se ondula de la
// cabeza a la cola (fase, en radianes). manchas: [color, [[a lo largo 0…1, a lo ancho -1…1, medio largo, medio ancho], ...]]
function koi(l, cx, cy, largo, fase, lado, { cuerpo, sombra, aleta, manchas = [] }) {
  const ondula = (s) => Math.sin(Math.PI * 1.7 * s - fase) * 3 * s ** 1.2;
  const medio = (s) => {
    const W0 = largo * 0.135;
    if (s < 0.16) return W0 * Math.sqrt(Math.max(0, 1 - ((0.16 - s) / 0.16) ** 2)) * 0.9 + 0.3;
    if (s < 0.4) return W0 * (0.9 + 0.1 * Math.sin(((s - 0.16) / 0.24) * Math.PI));
    if (s < 0.8) return W0 * (0.9 - ((s - 0.4) / 0.4) * 0.62);
    return W0 * (0.28 + ((s - 0.8) / 0.2) * 0.95);
  };
  const en = (s, v) => [Math.round(cx + lado * (largo / 2 - s * largo)), Math.round(cy + ondula(s) + v)];
  // Las aletas de los lados, por debajo del cuerpo
  for (const arriba of [-1, 1]) {
    const [ax, ay] = en(0.3, arriba * largo * 0.1);
    const abre = 0.75 + Math.sin(fase + arriba) * 0.18;
    hojaOval(l, ax, ay, Math.round(largo * 0.24), lado > 0 ? Math.PI + arriba * -abre : arriba * abre, aleta);
  }
  for (let k = 0; k <= largo * 3; k++) {
    const s = k / (largo * 3);
    const w = medio(s);
    for (let v = -w; v <= w; v += 0.34) {
      if (s > 0.92 && Math.abs(v) < w * ((s - 0.92) / 0.08) * 0.5) continue; // la cola, en dos puntas
      const n = v / w;
      let color = s > 0.82 ? aleta[Math.abs(n) > 0.6 ? 0 : 1] : n > 0.55 ? sombra : cuerpo;
      if (s <= 0.82) for (const [c, sitios] of manchas) for (const [ms, mv, rs, rv] of sitios) if (((s - ms) / rs) ** 2 + ((n - mv) / rv) ** 2 <= 1) color = c;
      l.poner(...en(s, v), color);
    }
  }
  for (const v of [-1, 1]) l.poner(...en(0.1, v * largo * 0.085), "#1c1a22");
}

// El borde de piedras del estanque (redondas, de varios tamaños y grises, con musgo)
function bordeDePiedras(l, azar) {
  const TONOS = [["#8f9aa0", "#b6c0c4", "#6e797f"], ["#a3a79c", "#c8ccc0", "#80857a"], ["#7f8f9a", "#a6b6c0", "#62717c"]];
  let x = 0;
  for (let i = 0; x < l.ancho; i++) {
    const ancho = Math.min(12 + Math.floor(azar() * 11), l.ancho - x < 24 ? l.ancho - x : 99);
    const alto = 6 + Math.floor(azar() * 4);
    const [medio, luz, sombra] = TONOS[i % TONOS.length];
    for (let dx = 0; dx < ancho; dx++) {
      const u = ((dx + 0.5) / ancho) * 2 - 1;
      const h = Math.round(alto * (1 - Math.abs(u) ** 2.6) + 0.6);
      for (let dy = 0; dy < h; dy++) l.poner(x + dx, l.alto - 1 - dy, dy === h - 1 || (dy === h - 2 && u < 0.2) ? luz : u > 0.72 ? sombra : medio);
    }
    if (i % 3 === 1) for (let dx = 2; dx < ancho * 0.6; dx++) l.poner(x + dx, l.alto - alto + (dx % 2), dx % 3 ? "#7cb356" : "#a4d274");
    x += ancho;
  }
}

// La rosa de los vientos: ocho puntas (cuatro largas y cuatro cortas), cada una mitad clara y mitad oscura
function rosaDeLosVientos(l, cx, cy, r) {
  for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (Math.abs(Math.hypot(x, y) - r * 0.66) < 0.55) l.poner(cx + x, cy + y, "#8a5a2c");
  const punta = (largo, ancho, giro, claro, oscuro) => {
    for (let k = 0; k < 4; k++) {
      const a = giro + (k * Math.PI) / 2;
      for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) {
        const u = x * Math.cos(a) + y * Math.sin(a);
        const v = -x * Math.sin(a) + y * Math.cos(a);
        if (u >= 0 && u <= largo && Math.abs(v) <= (1 - u / largo) * ancho) l.poner(cx + x, cy + y, v > 0 ? oscuro : claro);
      }
    }
  };
  punta(r * 0.62, r * 0.2, Math.PI / 4, "#d8a45c", "#a8743a");
  punta(r, r * 0.22, 0, "#f4e4bc", "#7a4a24");
  for (let k = 0; k < r; k++) for (let v = 0; v <= (1 - k / r) * r * 0.22; v++) l.poner(cx + v, cy - k, "#c8342c");
  disco(l, cx, cy, 1, "#ffd86a");
}

// Una isla del mapa: la orilla de arena y, dentro, la hierba (discos que se juntan: [x, y, radio])
function isla(l, cx, cy, trozos) {
  for (const [x, y, r] of trozos) disco(l, cx + x, cy + y, r + 2, "#f9e7b4");
  for (const [x, y, r] of trozos) disco(l, cx + x, cy + y, r, "#93bd62");
  for (const [x, y, r] of trozos) disco(l, cx + x - 1, cy + y - 1, Math.max(1, r - 3), "#a9cf76");
}

function volcan(l, cx, base, alto) {
  for (let y = 0; y < alto; y++) {
    const w = 2 + Math.round(((alto - y) / alto) * alto * 0.62);
    for (let dx = -w; dx <= w; dx++) l.poner(cx + dx, base - y, dx > w * 0.25 ? "#7c5636" : "#a0744a");
  }
  rect(l, cx - 2, base - alto, 5, 1, "#e8542c");
  for (const [dx, dy] of [[-1, 1], [-1, 2], [1, 1], [1, 2], [1, 3], [0, 1]]) l.poner(cx + dx, base - alto + dy, "#ff8a3a");
}

function barquito(l, x, y) {
  mapa(l, x, y, [
    ".......r........",
    ".......prr......",
    ".......p........",
    "...bbbbpbbb.....",
    "..bbbbbpbbbb....",
    "..bbcbbpbbcb....",
    "..bbbbbpbbbb....",
    "...bbbbpbbb.....",
    ".......p........",
    "mm.....p......mm",
    "mmmmmmmmmmmmmmm.",
    ".mooomooomooomm.",
    "..mmmmmmmmmmm...",
    "...mmmmmmmmm...."
  ], { r: "#c8342c", p: "#5c3a1e", b: "#fffaf0", c: "#e0c8a0", m: "#8a5228", o: "#c88a4a" });
}

// El borde quemado del pergamino (abajo: dado la vuelta)
function bordeTostado(l, abajo) {
  const t = espejado(l, false, abajo);
  for (let x = 0; x < l.ancho; x++) {
    const u = (x * 2 * Math.PI) / l.ancho;
    const h = Math.round(2.6 + Math.sin(u * 5) * 1.1 + Math.sin(u * 13 + 1) * 0.9 + Math.sin(u * 31 + 2) * 0.7);
    for (let y = 0; y < Math.max(1, h); y++) t.poner(x, y, y === h - 1 ? "#a8743c" : "#7c4e26");
  }
}

// La equis del tesoro, a brochazos
function equis(l, cx, cy, r) {
  for (const s of [1, -1]) for (let k = -r; k <= r; k += 0.5) {
    const g = 2.1 - Math.abs(k) * 0.07;
    for (let v = -g; v <= g; v += 0.5) l.poner(cx + k + v * 0.7, cy + s * k - s * v * 0.7, v > g - 1 ? "#a01f1c" : "#dc3a30");
  }
}

// ---------- Piezas de los seis de 2026-12-16 (Cuaderno, Laboratorio, Plataformas, Tren de vapor y Barra de sushi) ----------

// Una línea de un punto a otro, de un grosor
function rayaEntre(l, [x0, y0], [x1, y1], color, grueso = 1, a = 1) {
  const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2));
  for (let k = 0; k <= n; k++) {
    const [x, y] = [x0 + ((x1 - x0) * k) / n, y0 + ((y1 - y0) * k) / n];
    for (let dx = 0; dx < grueso; dx++) for (let dy = 0; dy < grueso; dy++) l.poner(Math.round(x - (grueso - 1) / 2 + dx), Math.round(y - (grueso - 1) / 2 + dy), color, a);
  }
}

// Una estrella de cinco puntas rellena, con su borde y su luz
function estrella5Pixel(l, cx, cy, r, [color, luz, borde]) {
  const dentro = (x, y, rr) => {
    const a = (((Math.atan2(y, x) + Math.PI / 2) % ((Math.PI * 2) / 5)) + (Math.PI * 2) / 5) % ((Math.PI * 2) / 5);
    const k = Math.abs(a - Math.PI / 5) / (Math.PI / 5); // 0, en el entrante; 1, en la punta
    const corte = (rr * 0.5) / (1 - 0.5 * k ** 0.8);
    return Math.hypot(x, y) <= corte;
  };
  for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) {
    if (!dentro(x, y, r)) continue;
    l.poner(cx + x, cy + y, dentro(x, y, r - 2) ? (x + y < -2 ? luz : color) : borde);
  }
}

// Un lápiz, desde la goma (x, y) hacia el ángulo a: goma, virola, madera (con su raya de luz) y punta
function lapiz(l, x, y, largo, a, [color, luz, sombra]) {
  const [ux, uy] = [Math.cos(a), Math.sin(a)];
  for (let s = 0; s <= largo; s += 0.4) {
    const queda = largo - s;
    const w = queda < 9 ? (queda / 9) * 3.2 : 3.2;
    for (let v = -w; v <= w; v += 0.4) {
      const tono = s < 4 ? "#f58fa8" : s < 7 ? "#c9ced8" : queda < 2.6 ? "#3a3440" : queda < 9 ? "#f6d9a8" : v < -1.2 ? luz : v > 1.4 ? sombra : color;
      l.poner(Math.round(x + ux * s - uy * v), Math.round(y + uy * s + ux * v), tono);
    }
  }
}

// Un matraz redondo, de cuello largo, con su líquido (a una altura) y sus burbujas
function matraz(l, cx, base, r, [liquido, luz, sombra], nivel = 0.1) {
  const VIDRIO = "#7f95c8";
  for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) {
    const d = Math.hypot(x, y);
    if (d > r + 0.3) continue;
    l.poner(cx + x, base - r + y, d > r - 1 ? VIDRIO : y < r * nivel ? "#f4f9ff" : y < r * nivel + 1.2 ? luz : x > r * 0.45 ? sombra : liquido);
  }
  const alto = Math.round(r * 1.15);
  rect(l, cx - 3, base - r * 2 - alto + 2, 7, alto, "#f4f9ff");
  rect(l, cx - 3, base - r * 2 - alto + 2, 1, alto, VIDRIO);
  rect(l, cx + 3, base - r * 2 - alto + 2, 1, alto, VIDRIO);
  rect(l, cx - 4, base - r * 2 - alto, 9, 2, VIDRIO);
  for (let k = 0; k < r * 0.7; k++) l.poner(cx - Math.round(r * 0.62), base - r - Math.round(r * 0.35) + k, "#ffffff", 0.85);
  for (const [x, y] of [[-0.3, 0.5], [0.25, 0.35], [0, 0.7]]) l.poner(cx + Math.round(x * r), base - r + Math.round(y * r), "#ffffff");
}

// Un matraz en cono (erlenmeyer)
function matrazConico(l, cx, base, alto, [liquido, luz, sombra]) {
  const VIDRIO = "#7f95c8";
  const cuello = Math.round(alto * 0.36);
  for (let y = 0; y < alto; y++) {
    const w = y < cuello ? 2 : 2 + Math.round(((y - cuello) / (alto - cuello)) * alto * 0.42);
    for (let dx = -w; dx <= w; dx++) {
      const borde = Math.abs(dx) === w || y === alto - 1;
      l.poner(cx + dx, base - alto + y, borde ? VIDRIO : y < alto * 0.6 ? "#f4f9ff" : y < alto * 0.6 + 1 ? luz : dx > w * 0.4 ? sombra : liquido);
    }
  }
  rect(l, cx - 3, base - alto - 1, 7, 2, VIDRIO);
}

// El microscopio del laboratorio
function microscopio(l, x, base) {
  const [GRIS, LUZ, OSCURO] = ["#5f6fa8", "#93a4dc", "#3d4a7c"];
  rect(l, x - 11, base - 4, 23, 4, GRIS);
  rect(l, x - 11, base - 4, 23, 1, LUZ);
  for (let y = 0; y < 22; y++) {
    const dx = Math.round(Math.sin((y / 22) * Math.PI) * 6);
    rect(l, x + 3 + dx, base - 5 - y, 4, 1, GRIS);
    l.poner(x + 3 + dx, base - 5 - y, LUZ);
  }
  rect(l, x - 8, base - 12, 13, 3, OSCURO);
  rect(l, x - 6, base - 13, 7, 1, "#8ee0b0");
  rayaEntre(l, [x - 2, base - 17], [x + 4, base - 32], OSCURO, 7);
  rayaEntre(l, [x - 2, base - 17], [x + 4, base - 32], GRIS, 5);
  rayaEntre(l, [x - 3, base - 18], [x + 2, base - 31], LUZ, 1);
  rayaEntre(l, [x + 4, base - 33], [x + 6, base - 37], "#f2f5ff", 5);
  rayaEntre(l, [x - 2, base - 15], [x - 2, base - 16], "#ffd25a", 3);
}

// Una balda de la pared con sus botes
function balda(l, x0, x1, y) {
  rect(l, x0, y, x1 - x0, 3, "#c98d5a");
  rect(l, x0, y, x1 - x0, 1, "#eebd8c");
  rect(l, x0, y + 3, x1 - x0, 1, "#96623a");
  for (const x of [x0 + 5, x1 - 9]) mapa(l, x, y + 4, ["ooo", ".oo", "..o"], { o: "#96623a" });
}

// Un bloque de ladrillos (12×12) y el de premio, con su estrella
function ladrillo(l, x, y) {
  rect(l, x, y, 12, 12, "#d9744a");
  rect(l, x, y, 12, 1, "#f7a878");
  rect(l, x, y, 1, 12, "#f7a878");
  rect(l, x, y + 11, 12, 1, "#9a4526");
  rect(l, x + 11, y, 1, 12, "#9a4526");
  rect(l, x + 1, y + 5, 10, 1, "#9a4526");
  rect(l, x + 6, y + 1, 1, 4, "#9a4526");
  rect(l, x + 3, y + 6, 1, 5, "#9a4526");
  rect(l, x + 8, y + 6, 1, 5, "#9a4526");
}
function bloquePremio(l, x, y) {
  rect(l, x, y, 12, 12, "#ffc22e");
  rect(l, x, y, 12, 1, "#fff0a8");
  rect(l, x, y, 1, 12, "#fff0a8");
  rect(l, x, y + 11, 12, 1, "#b4700c");
  rect(l, x + 11, y, 1, 12, "#b4700c");
  for (const [dx, dy] of [[2, 2], [9, 2], [2, 9], [9, 9]]) l.poner(x + dx, y + dy, "#b4700c");
  mapa(l, x + 3, y + 3, ["..w..w", ".wwww.", "wwwww.", ".www..", "ww.ww."].map((f) => f), { w: "#ffffff" });
}

// La moneda, en cada momento de su giro (0, de frente; 1 y 3, de medio lado; 2, de canto)
function monedaQueGira(l, cx, cy, cuadro) {
  const w = [4, 3, 1, 3][cuadro];
  for (let y = -5; y <= 5; y++) {
    const ww = Math.round(w * Math.sqrt(Math.max(0, 1 - (y / 5.6) ** 2)));
    for (let x = -ww; x <= ww; x++) l.poner(cx + x, cy + y, Math.abs(x) === ww || Math.abs(y) === 5 ? "#b4700c" : x < 0 ? "#ffe680" : "#ffc22e");
  }
  if (w > 1) rect(l, cx - (w > 3 ? 1 : 0), cy - 2, w > 3 ? 2 : 1, 5, "#b4700c");
}

// Un tubo de plataformas, con su boca
function tubo(l, cx, base, alto, [color, luz, sombra]) {
  const cuerpo = (x0, w, y, h) => {
    rect(l, x0, y, w, h, color);
    rect(l, x0 + 2, y, 3, h, luz);
    rect(l, x0 + w - 4, y, 3, h, sombra);
    rect(l, x0, y, 1, h, "#1f6a5c");
    rect(l, x0 + w - 1, y, 1, h, "#1f6a5c");
  };
  cuerpo(cx - 8, 17, base - alto, alto);
  cuerpo(cx - 11, 23, base - alto - 8, 8);
  rect(l, cx - 11, base - alto - 9, 23, 1, "#1f6a5c");
  rect(l, cx - 11, base - alto, 23, 1, "#1f6a5c");
}

// Una espiga de lavanda: el tallo (curvado) y, arriba, las florecitas por pisos
const LAVANDAS = [["#7a52c0", "#a67ee6", "#d0b4fa"], ["#8a5fd0", "#b792f0", "#dcc6ff"], ["#6a4ab0", "#9672dc", "#c4a6f6"]];
function espiga(l, x, base, alto, curva, [oscuro, medio, claro], tallo = "#5f9a58") {
  const en = (t) => [x + curva * t * t, base - alto * t];
  for (let k = 0; k <= alto * 2; k++) {
    const [px, py] = en(k / (alto * 2));
    l.poner(Math.round(px), Math.round(py), tallo);
  }
  const pisos = Math.max(3, Math.round(alto * 0.15));
  for (let i = 0; i < pisos; i++) {
    const [px, py] = en(0.5 + (0.5 * i) / (pisos - 1)).map(Math.round);
    const w = i === pisos - 1 ? 1 : 2;
    for (let dx = -w; dx <= w; dx++) l.poner(px + dx, py + 1, oscuro);
    for (let dx = -w; dx <= w; dx++) l.poner(px + dx, py, medio);
    l.poner(px - 1, py - 1, claro);
    l.poner(px + 1, py - 1, medio);
  }
}

// Una margarita pequeña
function margarita(l, x, y) {
  mapa(l, Math.round(x) - 2, Math.round(y) - 2, [".w.w.", "wwwww", ".wcw.", "wwwww", ".w.w."], { w: "#ffffff", c: "#ffc23a" });
  l.poner(Math.round(x), Math.round(y) - 1, "#ffc23a");
}

// El tren de vapor (hacia la derecha), de la cola a la locomotora; x: el morro; base: el carril
function trenDeVapor(l, x, base) {
  const rueda = (cx, r) => {
    disco(l, cx, base - r, r, "#3a3444");
    disco(l, cx, base - r, Math.max(1, r - 2), "#c8505a");
    l.poner(cx, base - r, "#ffe08a");
  };
  const vagon = (x0, ancho, [color, luz, sombra], techo) => {
    rect(l, x0 - 4, base - 6, 4, 2, "#3a3444");
    rect(l, x0, base - 21, ancho, 16, color);
    rect(l, x0, base - 21, ancho, 1, luz);
    rect(l, x0, base - 10, ancho, 2, "#fff0c4");
    rect(l, x0, base - 6, ancho, 1, sombra);
    rect(l, x0 + ancho - 2, base - 21, 2, 16, sombra);
    rect(l, x0 - 1, base - 24, ancho + 2, 3, techo);
    rect(l, x0 + 1, base - 25, ancho - 2, 1, techo);
    for (let k = 0; k < Math.floor((ancho - 4) / 9); k++) {
      rect(l, x0 + 4 + k * 9, base - 19, 6, 6, "#fffbe6");
      rect(l, x0 + 4 + k * 9, base - 19, 6, 1, sombra);
    }
    rueda(x0 + 7, 4);
    rueda(x0 + ancho - 8, 4);
  };
  vagon(x - 154, 40, ["#4f8fd0", "#8fc0f0", "#2f62a0"], "#8a4a34");
  vagon(x - 110, 40, ["#3fa07c", "#7fd0ac", "#24704f"], "#8a4a34");
  // El ténder, con su carbón
  rect(l, x - 70, base - 6, 4, 2, "#3a3444");
  rect(l, x - 66, base - 17, 18, 12, "#4a4458");
  rect(l, x - 66, base - 17, 18, 1, "#7a7290");
  for (const [dx, dy] of [[2, 0], [5, 1], [8, 2], [11, 1], [14, 0]]) disco(l, x - 65 + dx, base - 17 - dy, 2, "#26222e");
  rueda(x - 61, 4);
  rueda(x - 52, 4);
  // La locomotora: cabina, caldera con sus aros dorados, chimenea, domo, faro y rastrillo
  rect(l, x - 48, base - 6, 3, 2, "#3a3444");
  rect(l, x - 45, base - 25, 14, 20, "#c83a48");
  rect(l, x - 45, base - 25, 14, 1, "#f08a90");
  rect(l, x - 42, base - 22, 8, 7, "#fffbe6");
  rect(l, x - 47, base - 28, 18, 3, "#3a3444");
  rect(l, x - 31, base - 19, 26, 13, "#d8485a");
  rect(l, x - 31, base - 19, 26, 2, "#f59aa2");
  rect(l, x - 31, base - 8, 26, 2, "#9a2436");
  rect(l, x - 5, base - 18, 3, 11, "#3a3444");
  for (const dx of [-25, -16]) rect(l, x + dx, base - 19, 2, 13, "#ffd25a");
  rect(l, x - 11, base - 28, 5, 9, "#3a3444");
  rect(l, x - 13, base - 31, 9, 3, "#3a3444");
  rect(l, x - 13, base - 31, 9, 1, "#7a7290");
  rect(l, x - 22, base - 22, 5, 3, "#ffd25a");
  rect(l, x - 21, base - 23, 3, 1, "#ffec9a");
  rect(l, x - 2, base - 16, 3, 4, "#ffec9a");
  mapa(l, x - 3, base - 6, ["gg.....", "ggg....", ".gggg..", ".ggggg.", "ggggggg"], { g: "#ffb82e" });
  rect(l, x - 44, base - 5, 41, 1, "#3a3444");
  rueda(x - 38, 5);
  rueda(x - 26, 5);
  rueda(x - 13, 3);
  rayaEntre(l, [x - 38, base - 4], [x - 24, base - 4], "#e8ecf4", 1);
}

// El reloj de la estación, colgado de su brazo de hierro
function relojDeEstacion(l, cx, cy) {
  const HIERRO = "#4a4458";
  rect(l, cx - 1, 0, 3, cy - 11, HIERRO);
  for (const s of [-1, 1]) for (let k = 0; k <= 12; k++) {
    const a = (k / 12) * Math.PI;
    l.poner(Math.round(cx + s * (5 + Math.cos(a) * 3.4)), Math.round(4 + Math.sin(a) * 3.4), HIERRO);
  }
  disco(l, cx, cy, 11, HIERRO);
  disco(l, cx, cy, 9, "#ffd25a");
  disco(l, cx, cy, 8, "#fffdf4");
  for (let k = 0; k < 12; k++) {
    const a = (k * Math.PI) / 6;
    l.poner(Math.round(cx + Math.cos(a) * 6.6), Math.round(cy + Math.sin(a) * 6.6), k % 3 ? "#b8a888" : HIERRO);
  }
  rayaEntre(l, [cx, cy], [cx, cy - 5], HIERRO, 1);
  rayaEntre(l, [cx, cy], [cx + 4, cy + 1], "#c8303c", 1);
}

// La señal del tren (brazo arriba, con su farol verde)
function semaforoDeTren(l, x, base, alto) {
  rect(l, x, base - alto, 3, alto, "#fffbf0");
  for (let y = 4; y < alto; y += 12) rect(l, x, base - y - 5, 3, 5, "#d8485a");
  for (let k = 0; k < 15; k++) rect(l, x - 2 - k, base - alto + 2 + Math.round(k * -0.3), 1, 5, k > 9 && k < 12 ? "#ffffff" : "#d8485a");
  disco(l, x + 1, base - alto + 4, 3, "#4a4458");
  disco(l, x + 1, base - alto + 4, 1, "#7ff0a0");
  disco(l, x + 1, base - alto - 2, 2, "#ffb82e");
}

// Un abeto de colores lisos, en tres pisos
function abetoLiso(l, cx, base, alto, [oscuro, medio, claro]) {
  rect(l, cx - 1, base - 4, 3, 4, "#8a5a34");
  const copa = alto - 4;
  for (let y = 0; y < copa; y++) {
    const piso = copa / 3;
    const w = Math.round(1 + (Math.floor(y / piso) * 1.6 + ((y % piso) / piso) * 5) * (alto / 30));
    for (let dx = -w; dx <= w; dx++) l.poner(cx + dx, base - alto + y, y % piso > piso - 1.4 ? oscuro : dx < -w * 0.2 ? claro : medio);
  }
}

// El platito de la cinta (un color por precio) y lo que lleva encima
function platito(l, cx, base, [color, luz, sombra]) {
  rect(l, cx - 12, base - 4, 25, 2, color);
  rect(l, cx - 12, base - 4, 25, 1, luz);
  rect(l, cx - 10, base - 2, 21, 1, sombra);
  rect(l, cx - 6, base - 1, 13, 1, sombra);
}
function nigiri(l, cx, base, [pescado, veta, sombra], alga = false) {
  for (const [dy, w] of [[0, 8], [1, 9], [2, 9], [3, 8]]) rect(l, cx - w, base - 4 + dy, w * 2 + 1, 1, dy === 3 ? "#e4ddd0" : "#ffffff");
  for (const [dy, w] of [[0, 7], [1, 9], [2, 10], [3, 10], [4, 9]]) rect(l, cx - w, base - 9 + dy, w * 2 + 1, 1, dy === 4 ? sombra : pescado);
  for (const dx of [-6, -2, 2, 6]) for (let k = 0; k < 4; k++) l.poner(cx + dx - k + 1, base - 9 + k, veta);
  if (alga) rect(l, cx - 2, base - 9, 4, 9, "#2a4a3a");
}
function maki(l, cx, base, relleno, luz) {
  disco(l, cx, base - 6, 6, "#26463a");
  disco(l, cx, base - 6, 5, "#ffffff");
  disco(l, cx, base - 6, 2, relleno);
  l.poner(cx - 1, base - 7, luz);
  for (const [dx, dy] of [[-4, 0], [3, -3], [2, 4], [-3, 3], [4, 1]]) l.poner(cx + dx, base - 6 + dy, "#ded6c6");
}

// La cortina de la entrada (noren): paños con su raja, con su círculo blanco
function noren(l, [tela, luz, sombra], dibujo) {
  rect(l, 0, 0, l.ancho, 2, "#a86c3c");
  rect(l, 0, 0, l.ancho, 1, "#d8a06a");
  for (let x = 0; x < l.ancho; x++) {
    const u = x % 32;
    if (u < 1) continue;
    const alto = 17 + Math.round(Math.sin(((u - 1) / 30) * Math.PI) * 1.6);
    for (let y = 2; y < alto; y++) l.poner(x, y, y === alto - 1 || u === 31 ? sombra : u === 1 || y === 2 ? luz : tela);
  }
  for (let x = 16; x < l.ancho; x += 32) {
    disco(l, x, 9, 5, "#fffaf0");
    dibujo(l, x, 9, (x - 16) / 32);
  }
}

// Un farolillo de papel, con sus costillas y su borla
function farolillo(l, cx, y, r) {
  rect(l, cx, 0, 1, y - r, "#6a4a3a");
  const alto = Math.round(r * 1.2);
  for (let dy = -alto; dy <= alto; dy++) {
    const w = Math.round(r * Math.sqrt(Math.max(0, 1 - (dy / (alto + 1)) ** 2)));
    for (let dx = -w; dx <= w; dx++) l.poner(cx + dx, y + dy, (dy + alto) % 4 === 3 ? "#b8202c" : dx < -w * 0.35 ? "#ff8a78" : dx > w * 0.55 ? "#cc2c38" : "#ee4450");
  }
  rect(l, cx - 4, y - alto - 2, 9, 3, "#3a2a2a");
  rect(l, cx - 4, y + alto, 9, 3, "#3a2a2a");
  rect(l, cx - 1, y + alto + 3, 3, 5, "#ffc23a");
  mapa(l, cx - 2, y - 4, ["..w..", "wwwww", "..w..", ".www.", "w.w.w", "..w.."], { w: "#fff4dc" });
}

const CAPA_PUNTO = "punto";
// (fuerza: cuánto se marca; 1, lo normal)
const capaDeTela = (tela, fuerza = 1) => {
  const patron = TELAS[tela];
  if (!patron) throw new Error(`No hay tela «${tela}»`);
  return {
    nombre: CAPA_PUNTO, ancho: patron[0].length, alto: patron.length, repetir: "xy", sitio: { y: 0, desde: "arriba" },
    pintar(l) {
      patron.forEach((fila, y) => [...fila].forEach((c, x) => {
        if (LUZ_PUNTO[c]) l.poner(x, y, LUZ_PUNTO[c][0], LUZ_PUNTO[c][1] * fuerza);
      }));
    }
  };
};

// ---------- Piezas de los rehechos el 2026-12-16 (Otoño, Bosque, Cueva, Huerto de bayas, Surf, Magma e Islas flotantes) ----------

// La copa de un árbol, a bolas de hojas ([x, y, r, [oscuro, medio, claro]]): cada bola con sus hojitas, claras
// arriba a la izquierda y oscuras al otro lado
function follaje(l, azar, bolas) {
  for (const [cx, cy, r, [oscuro, medio, claro]] of bolas) {
    disco(l, cx, cy, r, oscuro);
    disco(l, cx - 1, cy - 1, r - 1, medio);
    for (let k = 0; k < r * r * 0.17; k++) {
      const [a, d] = [azar() * Math.PI * 2, Math.sqrt(azar()) * (r - 2)];
      const [x, y] = [Math.round(cx + Math.cos(a) * d), Math.round(cy + Math.sin(a) * d)];
      mapa(l, x - 1, y - 1, azar() < 0.5 ? [".a.", "aaa"] : ["aa.", ".aa"], { a: x - cx + y - cy < r * 0.1 ? claro : oscuro }, 1);
    }
  }
}

// Un tronco de pie (x: el centro; media: medio ancho; abre: lo que se ensanchan las raíces abajo), con sus vetas
function tronco(l, x, y0, y1, media, [oscuro, medio, claro], abre = 0) {
  for (let y = y0; y <= y1; y++) {
    const m = media + Math.max(0, 1 - (y1 - y) / 16) ** 2 * abre + Math.sin(y / 9) * 0.6;
    for (let dx = -Math.round(m); dx <= Math.round(m); dx++) {
      const veta = vuelta(dx + Math.round(Math.sin(y / 7 + dx) * 0.9), 4) === 0 && vuelta(y * 5 + dx * 13, 17) > 5;
      l.poner(x + dx, y, veta ? oscuro : dx < -m * 0.45 ? claro : dx > m * 0.55 ? oscuro : medio);
    }
  }
}

// Un farol que cuelga de una cuerda (x: el centro; y0: de dónde; largo: el de la cuerda), encendido
function farolColgado(l, x, y0, largo, [metal, metalLuz] = ["#4a3428", "#7a5a40"], cuerda = "#6a4a30") {
  brillo(l, x, y0 + largo + 6, 17, "#ffd86a", 0.8, 0.5);
  for (let k = 0; k < largo; k++) l.poner(x, y0 + k, cuerda);
  mapa(l, x - 4, y0 + largo, [
    "...mmm...", "..mMMMm..", ".mmmmmmm.", "..lyylm..", "..lywym..", "..yywym..", "..lyyym..", ".mmmmmmm.", "..mmmmm.."
  ], { m: metal, M: metalLuz, l: "#ffe890", y: "#ffc83a", w: "#fffbe0" }, 1);
}

// Una casita dentro de una seta gigante, de pie en base: el sombrero rojo con lunares y una ventana encendida, la
// puerta con su escalón y la chimenea
function casaSeta(l, cx, base) {
  const arriba = base - 25;
  rect(l, cx + 11, arriba - 23, 6, 12, "#9a8a80");
  rect(l, cx + 11, arriba - 23, 2, 12, "#c8b8ac");
  rect(l, cx + 10, arriba - 24, 8, 3, "#7a6a62");
  for (let y = arriba; y < base; y++) {
    const m = 12 + Math.round(((y - arriba) / 25) ** 2 * 3);
    for (let dx = -m; dx <= m; dx++) l.poner(cx + dx, y, y < arriba + 5 ? "#d2bd9c" : dx < -m * 0.5 ? "#fffaf0" : dx > m * 0.55 ? "#dccbb0" : "#f6ead4");
  }
  // La puerta
  for (let y = 0; y < 15; y++) {
    const m = y < 4 ? [2, 3, 4, 5][y] : 5;
    for (let dx = -m; dx <= m; dx++) l.poner(cx + dx, base - 15 + y, Math.abs(dx) === m || y === 0 ? "#5a2e14" : dx % 3 === 0 ? "#9a5426" : "#b86a34");
  }
  l.poner(cx + 3, base - 7, "#ffd84a");
  rect(l, cx - 8, base - 2, 16, 2, "#b8a898");
  // El sombrero, con su canto por debajo
  for (let y = -21; y <= 5; y++) for (let dx = -26; dx <= 26; dx++) {
    const ry = y <= 0 ? 21 : 5;
    if ((dx / 26) ** 2 + (y / ry) ** 2 > 1) continue;
    l.poner(cx + dx, arriba + y, y > 2 ? "#a82828" : dx * 0.6 + y < -17 ? "#ff8a78" : dx > 14 ? "#c4302e" : "#e8443a");
  }
  for (const [x, y, rx, ry] of [[-16, -7, 4, 4], [-4, -17, 4, 2], [13, -12, 3, 3], [20, -3, 3, 2], [-22, 0, 2, 2], [-8, 2, 3, 1], [9, 1, 3, 1]]) {
    for (let dy = -ry; dy <= ry; dy++) for (let dx = -rx; dx <= rx; dx++) if ((dx / (rx + 0.4)) ** 2 + (dy / (ry + 0.4)) ** 2 <= 1) l.poner(cx + x + dx, arriba + y + dy, dx > rx * 0.4 ? "#f0dcd0" : "#ffffff");
  }
  // La ventana redonda
  disco(l, cx, arriba - 7, 5, "#5a2e14");
  disco(l, cx, arriba - 7, 4, "#ffd84a");
  disco(l, cx - 1, arriba - 8, 2, "#fff6b8");
  rect(l, cx, arriba - 11, 1, 9, "#5a2e14");
  rect(l, cx - 4, arriba - 7, 9, 1, "#5a2e14");
}

// Una vagoneta de mina llena de cristales, sobre sus ruedas (cx: el centro)
const CRISTALES_MINA = [["#6a3aa8", "#a070e0", "#e8d4ff"], ["#1f86b0", "#4cc8ec", "#d4f8ff"], ["#b03a7a", "#f07ab4", "#ffd8ec"], ["#b07a1a", "#ffc83a", "#fff2b8"]];
function vagoneta(l, cx, base) {
  const arriba = base - 20;
  brillo(l, cx, arriba - 4, 26, "#f0dcff", 0.7, 0.45);
  for (const [dx, alto, ancho, inclina, k] of [[-13, 12, 2, -0.35, 1], [13, 13, 2, 0.35, 0], [-8, 17, 3, -0.18, 0], [8, 18, 3, 0.2, 1], [-1, 23, 4, 0.02, 2], [-4, 11, 2, -0.1, 3], [5, 10, 2, 0.12, 3], [-11, 8, 2, -0.1, 2], [11, 8, 2, 0.1, 2]]) {
    cristal(l, cx + dx, arriba + 3, alto, ancho, inclina, CRISTALES_MINA[k]);
  }
  for (let y = 0; y < 14; y++) {
    const m = 19 - Math.round(y * 0.36);
    for (let dx = -m; dx <= m; dx++) l.poner(cx + dx, arriba + y, y < 3 ? (y ? "#9aa4ba" : "#d4dcec") : dx < -m * 0.6 ? "#8a94ac" : dx > m * 0.6 ? "#4c546c" : "#6a748e");
  }
  for (const dx of [-12, 0, 12]) { rect(l, cx + dx - 1, arriba + 4, 2, 9, "#4c546c"); l.poner(cx + dx - 1, arriba + 1, "#4c546c"); }
  for (const dx of [-10, 10]) {
    disco(l, cx + dx, base - 4, 4, "#3a3440");
    disco(l, cx + dx, base - 4, 2, "#a8a0b0");
    l.poner(cx + dx, base - 4, "#3a3440");
  }
}

// Un murciélago dormido, cabeza abajo, envuelto en sus alas (cuelga de y)
function murcielagoDormido(l, x, y) {
  mapa(l, x - 4, y, ["...o.o...", "..ooooo..", ".aobbboa.", "aaobbboaa", "aaobbboaa", "aaobbboaa", ".aobbboa.", ".aapppaa.", "..pkpkp..", "..ppppp..", "..p...p..", "..p...p.."], { o: "#4a2c5e", a: "#8a4c8e", b: "#b672b4", p: "#f0bcd2", k: "#2a1432" }, 1);
}

// Un arbusto de bayas sobre la tierra (cx: el centro): el color de sus bayas lo distingue
function arbusto(l, cx, base, alto, cual, azar) {
  const verdes = [["#2e7424", "#4a9a34", "#a0dc80"], ["#37802e", "#58ac40", "#b4e890"]];
  rect(l, cx - 1, base - 5, 3, 5, "#7a5430");
  follaje(l, azar, [[cx - 5, base - alto * 0.45, alto * 0.3, verdes[0]], [cx + 5, base - alto * 0.45, alto * 0.3, verdes[0]], [cx, base - alto * 0.68, alto * 0.32, verdes[1]]].map(([x, y, r, c]) => [x, Math.round(y), Math.round(r), c]));
  for (const [dx, t] of [[-7, 0.38], [6, 0.36], [0, 0.5], [-4, 0.72], [4, 0.78]]) baya(l, cx + dx, Math.round(base - alto * t), 2, COLORES_BAYA[cual]);
}

// Una regadera turquesa (x: donde empieza el pitorro, a la izquierda)
function regadera(l, x, base) {
  const [oscuro, medio, claro] = ["#1f7a8c", "#38aec2", "#a4ecf4"];
  // El asa, por detrás
  for (let k = 0; k <= 40; k++) {
    const a = -Math.PI * 0.95 + (k / 40) * Math.PI * 1.35;
    const [px, py] = [Math.round(x + 21 + Math.cos(a) * 8), Math.round(base - 12 + Math.sin(a) * 8)];
    l.poner(px, py, oscuro); l.poner(px, py + 1, medio);
  }
  // El pitorro, con su rosa
  for (let k = 0; k < 12; k++) for (let j = 0; j < 3; j++) l.poner(x + 3 + k, base - 14 + Math.round(k * 0.85) + j, j ? medio : claro);
  for (const [dx, dy] of [[0, -14], [1, -15], [2, -16], [3, -17], [0, -13], [1, -14], [2, -15], [3, -16], [1, -13], [2, -14], [3, -15], [4, -16]]) l.poner(x + dx, base + dy, (dx + dy) % 2 ? oscuro : claro);
  for (let y = 0; y < 13; y++) for (let dx = -7; dx <= 7; dx++) l.poner(x + 19 + dx, base - 13 + y, y === 0 ? claro : dx < -3 ? claro : dx > 4 ? oscuro : y === 4 || y === 10 ? oscuro : medio);
}

// La ola gigante de Surf (cuadro: 0…2, sus dibujos): el tubo, en espiral, con la cresta cayendo hacia la izquierda; la
// espuma, a garras por todo el borde y saltando abajo
function olaGigante(l, cuadro) {
  const [CX, CY, R] = [62, 35, 17];
  const T = ["#0d4a80", "#1566a6", "#2288cc", "#48ace6", "#8ed6f6"];
  const azar = azarFijo("ola-gigante");
  const espalda = (x) => 5 + (Math.max(0, x - CX) / (l.ancho - CX)) ** 1.35 * 42;
  const labio = (g) => 12.5 * Math.max(0, 1 - g / 138) ** 0.65; // el grueso de la cresta, según cuánto ha girado
  for (let y = 0; y < l.alto; y++) for (let x = 0; x < l.ancho; x++) {
    const [dx, dy] = [x - CX, y - CY];
    const d = Math.hypot(dx, dy * 1.04);
    const ang = (Math.atan2(dy, dx) * 180) / Math.PI;
    const g = (-90 - ang + 720) % 360; // 0 arriba, 90 a la izquierda
    let color = null;
    if (d < R) {
      // Dentro del tubo: más oscuro hacia el fondo, con los hilos del agua girando
      const s = Math.floor((d * 1.1 + ang / 20 + cuadro * 1.2 + 40) / 2.6) % 4;
      color = d < R * 0.45 ? (s ? "#083258" : T[0]) : s === 0 ? T[2] : s === 1 ? T[1] : T[0];
    } else if (x < CX ? d < R + labio(g) && g < 138 : y >= espalda(x)) {
      const s = Math.floor((d + ang / 26 + cuadro * 1.2 + 40) / 3.3) % 5;
      color = x < CX && d < R + 2 ? T[4] : [T[2], T[3], T[2], T[1], T[4]][s];
      if (x >= CX && y - espalda(x) > 26) color = s % 2 ? T[1] : T[2];
    }
    const base = 54 + Math.round(Math.sin((x + cuadro * 4) / 7) * 1.2) - Math.max(0, (x - 40) / 12) ** 1.5;
    if (!color && y >= base && x < CX + R) color = y < base + 2 ? T[4] : (x + y * 2 + cuadro * 2) % 11 < 3 ? T[3] : T[2];
    else if (x < CX + 8 && y >= base + 3) color = (x + y * 2 + cuadro * 2) % 11 < 3 ? T[3] : T[2];
    if (color) l.poner(x, y, color);
  }
  // La espuma: por fuera de la cresta, hasta la punta; en la punta, las garras; y por lo alto de la espalda
  const blanco = (x, y, r) => { disco(l, Math.round(x), Math.round(y), r, "#cfeaf8"); disco(l, Math.round(x) - 1, Math.round(y) - 1, Math.max(1, r - 1), "#ffffff"); };
  for (let g = 0; g <= 134; g += 9) {
    const a = ((-90 - g) * Math.PI) / 180;
    const r = R + labio(g) + (azar() - 0.3) * 2 + (cuadro === 1 ? 0.8 : 0);
    blanco(CX + Math.cos(a) * r, CY + Math.sin(a) * r, 2 + Math.round(azar() * 1.4 + (g > 90 ? 0.8 : 0)));
  }
  for (const [g, r, k] of [[112, 8, 3], [124, 5, 3], [136, 2, 3], [146, 1, 2], [128, -3, 2]]) {
    const a = ((-90 - g) * Math.PI) / 180;
    blanco(CX + Math.cos(a) * (R + r) - (cuadro === 2 ? 1 : 0), CY + Math.sin(a) * (R + r) + cuadro, k);
  }
  for (let x = CX; x < l.ancho - 22; x += 8) blanco(x, espalda(x) + (azar() - 0.5) * 2, 2 + Math.round((1 - (x - CX) / 90) * 1.2));
  // Gotas sueltas
  for (let k = 0; k < 9; k++) {
    const [x, y] = [CX - 34 + azar() * 46, 2 + azar() * 22];
    if (Math.hypot(x - CX, y - CY) > R + 15) l.poner(Math.round(x - cuadro * 2), Math.round(y + cuadro * 2), "#ffffff");
  }
  // Donde cae
  for (const [x, y, r] of [[34, 56, 4], [40, 53, 5], [47, 56, 4], [28, 59, 3], [53, 58, 3], [22, 61, 2]]) blanco(x + (cuadro - 1), y - (cuadro === 1 ? 1 : 0), r);
}

// Un patito de goma con gafas de sol, de pie en su tabla de surf (cx: el centro; base: la de la tabla)
function patitoSurfista(l, cx, base) {
  for (let dx = -15; dx <= 15; dx++) {
    const sube = Math.round((Math.abs(dx) / 15) ** 3 * 4) + (dx < 0 ? 0 : 0);
    for (let k = 0; k < 3; k++) l.poner(cx + dx, base - 1 - sube - k, Math.abs(dx) < 2 ? "#ffffff" : k === 2 ? "#ffb0a0" : k === 1 ? "#ff6a5a" : "#c83a38");
  }
  mapa(l, cx - 9, base - 19, [
    "....yyyyy.......", "...yyyyyyy......", "..YYyyyyyyy.....", "..kkkkkkkkk.....", "oookkykkkyy.....", "ooooyyyyyyy.....", ".ooyyyyyyy....y.", "...yyyyyyy...yy.", "..yyyyyyyyyyyyy.", ".YYyyyyyyyyyyyy.", ".YyyyydddddyyyD.", ".YyyyyydddyyyyD.", "..yyyyyyyyyyyD..", "...yyyyyyyyDD...", ".....DDDDDD....."
  ], { y: "#ffd83a", Y: "#fff0a0", D: "#e0a820", d: "#f0bc28", k: "#26262e", o: "#ff8a2a" }, 1);
  l.poner(cx - 5, base - 16, "#8a8a98");
}

// El volcán de Magma (cx: el centro; base: el pie), con sus ríos de lava; devuelve dónde está el cráter
function volcanEnErupcion(l, cx, base, alto, media) {
  const boca = 9;
  const tope = base - alto;
  const borde = (y) => boca + (media - boca) * ((y - tope) / alto) ** 1.5;
  for (let y = tope; y < base; y++) for (let x = cx - media - 3; x <= cx + media + 3; x++) {
    const m = borde(y) + Math.sin(y / 3 + (x < cx ? 0 : 2)) * 0.8;
    const dx = x - cx;
    if (Math.abs(dx) > m) continue;
    const t = dx / m;
    const faceta = Math.sin(dx / 4 + y / 9) + Math.sin(dx / 7 - y / 5) * 0.7;
    l.poner(x, y, t < -0.35 + faceta * 0.12 ? "#7a4048" : t < 0.3 + faceta * 0.15 ? "#5a2c38" : "#3e1d2a");
  }
  // Los ríos: bajan torciéndose y ensanchándose, con el centro claro
  for (const [x0, tuerce, ancho, hasta] of [[-5, -0.62, 2.2, 1], [1, 0.1, 2.8, 1], [6, 0.75, 1.8, 0.72]]) {
    for (let k = 0; k < alto * hasta; k++) {
      const y = tope + k;
      const x = cx + x0 + tuerce * k * (0.5 + k / alto / 1.6) + Math.sin(k / 4 + x0) * 1.8;
      const g = ancho * (0.6 + (k / alto) * 0.7);
      for (let dx = -Math.ceil(g) - 1; dx <= Math.ceil(g) + 1; dx++) {
        if (Math.abs(x + dx - cx) > borde(y) - 1) continue;
        const d = Math.abs(dx) / g;
        if (d <= 1.35) l.poner(Math.round(x + dx), y, d < 0.45 ? "#fff0a0" : d < 0.95 ? "#ffb02e" : "#ee5a1e");
      }
    }
  }
  // La boca, al rojo
  for (let dx = -boca; dx <= boca; dx++) for (let dy = -2; dy <= 2; dy++) if ((dx / boca) ** 2 + (dy / 2.4) ** 2 <= 1) l.poner(cx + dx, tope + dy, Math.abs(dx) < boca * 0.6 && dy < 2 ? "#fff0a0" : "#ff9a2a");
}

// Unas columnas de basalto, como las de los volcanes: de pie, pegadas y cada una de su alto ([x, alto])
function basalto(l, columnas) {
  for (const [x, alto] of columnas) {
    for (let y = l.alto - alto; y < l.alto; y++) for (let dx = 0; dx < 8; dx++) l.poner(x + dx, y, y < l.alto - alto + 3 ? (dx === 0 || dx === 7) && y === l.alto - alto ? "#5a3a48" : "#a87880" : dx < 2 ? "#7a4e5a" : dx < 5 ? "#5a3644" : "#402532");
  }
}

// Una isla que flota (cx, y: el centro de arriba; media: medio ancho; hondo: lo que cuelga la roca): césped arriba, que
// asoma por el borde, y la roca en picos por debajo
function islaFlotante(l, cx, y, media, hondo, azar) {
  // Los picos de roca, cada uno de su ancho y su largo, con una cara al sol y otra en sombra
  const picos = [];
  for (let x = -media; x <= media;) { const ancho = 7 + Math.floor(azar() * 9); picos.push([x, ancho, 0.62 + 0.38 * azar(), 0.35 + azar() * 0.3]); x += ancho; }
  for (let dx = -media; dx <= media; dx++) {
    const t = Math.abs(dx) / media;
    const [x0, ancho, cuelga, punta] = picos.findLast(([x]) => dx >= x);
    const k = (dx - x0) / ancho;
    const diente = k < punta ? k / punta : (1 - k) / (1 - punta);
    const largo = Math.round((1 - t ** 1.8) * hondo * cuelga * (0.56 + 0.44 * diente) + 3);
    for (let j = 0; j < largo; j++) {
      const cara = k < punta - j * 0.012;
      l.poner(cx + dx, y + 2 + j, j < 5 ? (j > 3 && umbral(cx + dx, y + j) < 0.5 ? "#a8846c" : "#8a6248") : cara ? (umbral(cx + dx, y + j) * 0.5 < j / hondo - 0.35 ? "#a890ac" : "#c4b0bc") : (umbral(cx + dx, y + j) * 0.5 < j / hondo - 0.35 ? "#7a6688" : "#927c98"));
    }
    const alto = Math.round(Math.sqrt(1 - t * t) * 3);
    const cae = 2 + Math.round(Math.abs(Math.sin(dx * 0.9) + Math.sin(dx * 0.37)) * 1.5);
    for (let j = -alto; j <= cae; j++) l.poner(cx + dx, y + j, j === -alto ? "#c4ec8a" : j > cae - 2 ? "#4c9a44" : "#7ccb58");
  }
}

// El molino de Islas flotantes (cx: el centro; base: el pie), con las aspas giradas
function molino(l, cx, base, giro) {
  for (let y = 0; y < 18; y++) {
    const m = Math.round(4 + y * 0.16);
    for (let dx = -m; dx <= m; dx++) l.poner(cx + dx, base - 18 + y, dx < -1 ? "#fffaf0" : dx > m * 0.5 ? "#dcc8b0" : "#f6e8d4");
  }
  for (let y = 0; y < 7; y++) for (let dx = -y; dx <= y; dx++) l.poner(cx + dx, base - 25 + y, dx < 0 ? "#f07a6a" : "#c84a48");
  for (let y = 0; y < 7; y++) for (let dx = -2; dx <= 2; dx++) if (y || Math.abs(dx) < 2) l.poner(cx + dx, base - 7 + y, "#9a5a34");
  for (let k = 0; k < 4; k++) {
    const a = giro + (k * Math.PI) / 2;
    const [ux, uy] = [Math.cos(a), Math.sin(a)];
    for (let d = 1; d <= 12; d += 0.5) {
      l.poner(Math.round(cx + ux * d), Math.round(base - 17 + uy * d), "#7a5238");
      if (d > 3) for (let j = 1; j <= 3; j += 0.5) l.poner(Math.round(cx + ux * d - uy * j), Math.round(base - 17 + uy * d + ux * j), Math.round(d) % 4 === 0 ? "#b8d4ea" : "#ffffff");
    }
  }
  disco(l, cx, base - 17, 1, "#e8a83a");
}

// ---------- Casino, Nevada, Aurora, Eeveelutions y Guarida Rocket, retocados el 2026-12-16 ----------

const VELVET = ["#86122a", "#b81e38", "#dc4058"];
const ORO_CASINO = ["#9a6a18", "#f2c23c", "#fff3b0"];

// Una moneda tumbada (7×4), de las de los montones del Casino
function monedaTumbada(l, x, y) {
  mapa(l, x - 3, y - 2, [".omlo.", "omllmo", "ommmmo", ".oooo."], { o: ORO_CASINO[0], m: ORO_CASINO[1], l: ORO_CASINO[2] }, 1);
}

// Un montón de monedas: en la base, media de ancho a cada lado; más bajo hacia los lados
function montonDeMonedas(l, azar, cx, base, media, alto) {
  for (let y = 0; y < alto; y += 2) {
    const m = media * (1 - (y / alto) ** 1.4);
    for (let x = -m; x <= m; x += 4) monedaTumbada(l, Math.round(cx + x + azar() * 2 - 1), Math.round(base - y - 1 - azar()));
  }
}

// El telón de arriba: ondas de terciopelo con sus pliegues y un fleco dorado (ancho: el de una onda)
function telon(l, ancho) {
  for (let x = 0; x < l.ancho; x++) {
    const u = vuelta(x, ancho) / ancho;
    const hondo = 4 + Math.round(Math.sin(u * Math.PI) * 8);
    for (let y = 0; y < hondo; y++) {
      const pliegue = Math.sin((u - 0.5) * (6 + y * 0.9) * 2.1 + Math.PI / 2);
      l.poner(x, y, pliegue > 0.45 ? VELVET[2] : pliegue < -0.35 ? VELVET[0] : VELVET[1]);
    }
    l.poner(x, hondo, ORO_CASINO[1]);
    l.poner(x, hondo + 1, x % 2 ? ORO_CASINO[0] : ORO_CASINO[1]);
    if (x % 2 === 0) l.poner(x, hondo + 2, ORO_CASINO[1]);
  }
}

// El telón recogido de la esquina de arriba a la derecha: cae, se estrecha en el cordón y vuelve a abrirse
function telonRecogido(l) {
  const W0 = l.ancho;
  const nudo = 36;
  for (let y = 0; y < 58; y++) {
    const abre = y < nudo ? 11 + 25 * (1 - y / nudo) ** 1.7 : 11 + (y - nudo) * 0.35;
    for (let k = 0; k < abre; k++) {
      const pliegue = Math.sin((k / abre) * 13 + (y < nudo ? 0 : 1));
      l.poner(W0 - 1 - k, y, pliegue > 0.35 ? VELVET[2] : pliegue < -0.4 ? VELVET[0] : VELVET[1]);
    }
    if (y >= 56) for (let k = 0; k < abre; k++) l.poner(W0 - 1 - k, y, ORO_CASINO[y === 56 ? 1 : 0]);
  }
  for (let k = 0; k < 13; k++) for (let j = 0; j < 3; j++) l.poner(W0 - 1 - k, nudo - 1 + j + Math.round(k / 8), ORO_CASINO[2 - j]);
  // La borla
  rect(l, W0 - 14, nudo + 2, 1, 5, ORO_CASINO[0]);
  disco(l, W0 - 14, nudo + 8, 2, ORO_CASINO[1]);
  for (let y = 0; y < 7; y++) for (let dx = -2; dx <= 2; dx++) l.poner(W0 - 14 + dx, nudo + 10 + y, dx % 2 ? ORO_CASINO[1] : ORO_CASINO[0]);
}

const RODILLO = {
  siete: ["rrrrrr", "rrrrrr", "....rr", "...rr.", "..rr..", "..rr..", "..rr.."],
  cereza: ["....g.", "..gg..", ".g..g.", "rr..g.", "rwr.rr", "rrrrwr", ".rr.rr"],
  campana: ["..yy..", ".yyyy.", ".ywyy.", ".yyyy.", ".yyyy.", "yyyyyy", "..oo.."]
};
const COLOR_RODILLO = { r: "#d8283a", g: "#2f9a4a", w: "#ffffff", y: "#f2b632", o: "#9a6a18" };

// La máquina del premio gordo, de pie en base (cx: su centro): 46 de ancho por 60 de alto, sin los rodillos, las
// bombillas ni la palanca (los pone jugadaDeLaMaquina)
function maquinaDelPremio(l, cx, base) {
  const [ROJO, ROJO_OSCURO, ROJO_CLARO] = ["#e03048", "#a81c34", "#ff7a86"];
  // La corona: un arco dorado con el cartel
  for (let dy = -19; dy <= 0; dy++) for (let dx = -19; dx <= 19; dx++) {
    const d = Math.hypot(dx, dy);
    if (d <= 19) l.poner(cx + dx, base - 41 + dy, d > 15.5 ? ORO_CASINO[d > 18 ? 0 : 1] : "#4a1c5c");
  }
  // El cuerpo
  for (let y = 0; y < 38; y++) for (let dx = -19; dx <= 19; dx++) l.poner(cx + dx, base - 41 + y, dx < -16 ? ROJO_CLARO : dx > 14 ? ROJO_OSCURO : ROJO);
  rect(l, cx - 21, base - 42, 43, 3, ORO_CASINO[1]);
  rect(l, cx - 21, base - 42, 43, 1, ORO_CASINO[2]);
  rect(l, cx - 21, base - 4, 43, 4, ORO_CASINO[1]);
  rect(l, cx - 21, base - 1, 43, 1, ORO_CASINO[0]);
  rect(l, cx - 21, base - 4, 43, 1, ORO_CASINO[2]);
  // La ventana de los rodillos
  rect(l, cx - 15, base - 37, 31, 15, ORO_CASINO[0]);
  rect(l, cx - 15, base - 37, 31, 1, ORO_CASINO[2]);
  rect(l, cx - 14, base - 36, 29, 13, "#3a1a2c");
  // Los botones
  rect(l, cx - 15, base - 20, 31, 5, "#7a1428");
  for (const [dx, c] of [[-11, "#ffd23a"], [-4, "#5ac8f0"], [3, "#7ad05a"], [10, "#ff8ac0"]]) { rect(l, cx + dx, base - 19, 3, 2, c); rect(l, cx + dx, base - 17, 3, 1, "#3a1a2c", 0.6); }
  // El cajón de las monedas
  rect(l, cx - 12, base - 13, 25, 8, ORO_CASINO[0]);
  rect(l, cx - 11, base - 12, 23, 6, "#2c1020");
  for (const dx of [-8, -3, 2, 7]) monedaTumbada(l, cx + dx, base - 6);
}

// Lo que cambia de la máquina al jugar: 0, parada; 1, palanca abajo y rodillos girando; 2 y 3, girando; 4 y 5, tres
// sietes, con las bombillas turnándose
function jugadaDeLaMaquina(l, cx, base, dibujo) {
  const premio = dibujo >= 4;
  const simbolos = premio ? ["siete", "siete", "siete"] : ["cereza", "campana", "siete"];
  for (let i = 0; i < 3; i++) {
    const x = cx - 13 + i * 9;
    rect(l, x, base - 35, 8, 11, premio ? "#fff2a0" : "#fffaf0");
    if (dibujo > 0 && !premio) {
      for (let y = 0; y < 11; y++) for (let k = 1; k < 7; k++) {
        const c = ["#e0506a", "#f2c860", "#ffffff", "#8ac89a"][(Math.floor(y / 2) + dibujo * 2 + i) % 4];
        l.poner(x + k, base - 35 + y, c, k === 1 || k === 6 ? 0.45 : 0.9);
      }
    } else mapa(l, x + 1, base - 33, RODILLO[simbolos[i]], COLOR_RODILLO, 1);
    rect(l, x, base - 35, 8, 1, "#000000", 0.2);
    rect(l, x, base - 25, 8, 1, "#000000", 0.2);
  }
  // Las bombillas de la corona y la estrella del cartel
  for (let k = 0; k <= 10; k++) {
    const a = Math.PI + (k / 10) * Math.PI;
    const encendida = premio ? (k + dibujo) % 2 === 0 : k % 2 === 0;
    const [x, y] = [Math.round(cx + Math.cos(a) * 17), Math.round(base - 42 + Math.sin(a) * 17)];
    rect(l, x, y, 2, 2, encendida ? "#ffffff" : "#c88a20");
  }
  estrella5Pixel(l, cx, base - 48, dibujo === 5 ? 7 : 6, premio ? ["#ffe45a", "#ffffff", "#f2a020"] : ["#f2c23c", "#fff3b0", "#b87a18"]);
  // La palanca
  const arriba = dibujo !== 1;
  rect(l, cx + 20, base - 28, 3, 4, ORO_CASINO[0]);
  for (let k = 0; k < 11; k++) l.poner(cx + 23, base - 26 + (arriba ? -k : k), "#c8ccd8");
  for (let k = 0; k < 11; k++) l.poner(cx + 24, base - 26 + (arriba ? -k : k), "#8a90a0");
  disco(l, cx + 23, base - 26 + (arriba ? -12 : 12), 2, "#e83048");
  l.poner(cx + 22, base - 27 + (arriba ? -12 : 12), "#ffb0b8");
}

// Una rama de abeto nevada: sale de (x0, y0) hacia el ángulo, con las agujas a los dos lados y la nieve encima
function ramaNevada(l, x0, y0, largo, angulo) {
  const VERDES = ["#23594e", "#37786a", "#5c9c88"];
  const [ux, uy] = [Math.cos(angulo), Math.sin(angulo)];
  for (let k = largo; k >= 0; k--) {
    const caida = (k / largo) ** 2 * largo * 0.14;
    const [x, y] = [x0 + ux * k, y0 + uy * k + caida];
    const pelo = Math.max(2, (1 - k / largo) * 8 + 2);
    for (const lado of [-1, 1]) for (let j = 0; j < pelo; j++) {
      const a = angulo + lado * 0.75;
      l.poner(Math.round(x + Math.cos(a) * j), Math.round(y + Math.sin(a) * j), VERDES[j < 2 ? 0 : (k + j) % 4 === 0 ? 2 : 1]);
    }
  }
  for (let k = 0; k < largo - 2; k++) {
    const caida = (k / largo) ** 2 * largo * 0.14;
    const [x, y] = [x0 + ux * k, y0 + uy * k + caida];
    const gordo = 1 + Math.round((1 - k / largo) * 2 + Math.abs(Math.sin(k / 3)) * 1.2);
    for (let j = 0; j < gordo; j++) l.poner(Math.round(x), Math.round(y) - 1 - j, j === 0 ? "#cfe0f2" : "#ffffff");
  }
}

// El refugio de montaña, de frente, de pie en base: troncos, tejado a dos aguas con su nieve, ventanas encendidas,
// puerta con una corona y luces de colores por el alero
function refugio(l, cx, base) {
  const [MADERA, OSCURA, CLARA] = ["#8a5a38", "#643c22", "#b07c50"];
  // La chimenea, detrás
  rect(l, cx + 11, base - 42, 6, 14, "#8c7c80");
  for (let y = 0; y < 14; y += 3) rect(l, cx + 11, base - 42 + y, 6, 1, "#6a5c62");
  rect(l, cx + 10, base - 44, 8, 3, "#ffffff");
  // La pared y el triángulo de arriba, de troncos
  for (let y = 0; y < 17; y++) for (let dx = -18; dx <= 18; dx++) l.poner(cx + dx, base - 1 - y, y % 4 === 0 ? OSCURA : y % 4 === 3 ? CLARA : MADERA);
  for (let y = 0; y < 19; y++) {
    const m = Math.round(19 - y);
    for (let dx = -m; dx <= m; dx++) l.poner(cx + dx, base - 18 - y, y % 4 === 3 ? OSCURA : y % 4 === 2 ? CLARA : MADERA);
  }
  const ventana = (x, y, w, h) => {
    rect(l, x - 1, y - 1, w + 2, h + 2, OSCURA);
    rect(l, x, y, w, h, "#ffd25a");
    rect(l, x, y, w, 2, "#fff2b0");
    rect(l, x + Math.floor(w / 2), y, 1, h, OSCURA);
    rect(l, x, y + Math.floor(h / 2), w, 1, OSCURA);
    rect(l, x - 1, y + h + 1, w + 2, 1, "#ffffff");
  };
  ventana(cx - 14, base - 14, 7, 7);
  ventana(cx + 8, base - 14, 7, 7);
  ventana(cx - 3, base - 29, 7, 6);
  // La puerta
  rect(l, cx - 4, base - 13, 9, 13, OSCURA);
  rect(l, cx - 3, base - 12, 7, 12, "#a83a3a");
  rect(l, cx + 2, base - 6, 1, 1, "#ffe080");
  disco(l, cx, base - 8, 2, "#3e9a5a");
  l.poner(cx, base - 8, "#a83a3a");
  l.poner(cx, base - 6, "#ffd23a");
  // El tejado: la nieve gorda y, debajo, el alero con las luces
  for (let k = 0; k <= 25; k++) for (const lado of [-1, 1]) {
    const [x, y] = [cx + lado * k, base - 38 + k];
    for (let j = 0; j < 6; j++) l.poner(x, y - 4 + j, j === 5 ? OSCURA : j === 4 ? "#c4d8ee" : "#ffffff");
    if (k % 4 === 2) { rect(l, x, y + 2, 1, 2, ["#ff5a5a", "#ffd23a", "#5ac8f0", "#7ad05a"][(k >> 2) % 4]); }
  }
  // Escalón y nieve al pie
  for (let dx = -26; dx <= 26; dx++) {
    const alto = 2 + Math.round(Math.abs(Math.sin(dx / 5)) * 2);
    if (Math.abs(dx) > 4) for (let y = 0; y < alto; y++) l.poner(cx + dx, base - 1 - y, y === 0 ? "#d8e4f0" : "#ffffff");
  }
}

// El humo de la chimenea: volutas que suben (tres momentos)
function humo(l, cx, base, momento) {
  for (let k = 0; k < 4; k++) {
    const y = (k * 3 + momento) * 2;
    if (y < 22) disco(l, cx + Math.round(Math.sin((k * 3 + momento) / 2) * 2 + y * 0.25), base - y, 1 + Math.floor(y / 8), "#eef2f8", 0.75 - y * 0.026);
  }
}

// Una cabina de teleférico que cuelga del cable (y: el cable)
function cabinaDeTeleferico(l, cx, y, [color, sombra, luz]) {
  rect(l, cx - 3, y - 1, 7, 2, "#3c4a66");
  rect(l, cx, y, 1, 7, "#3c4a66");
  for (let dy = 0; dy < 13; dy++) for (let dx = -8; dx <= 8; dx++) {
    if ((dy === 0 || dy === 12) && Math.abs(dx) > 6) continue;
    l.poner(cx + dx, y + 7 + dy, dx > 5 ? sombra : dx < -6 ? luz : color);
  }
  for (const dx of [-6, -1, 4]) { rect(l, cx + dx, y + 10, 4, 5, "#dff4ff"); rect(l, cx + dx, y + 10, 4, 1, "#ffffff"); rect(l, cx + dx, y + 14, 4, 1, "#9cc8e8"); }
  rect(l, cx - 8, y + 16, 17, 1, "#ffffff");
  for (let dx = -8; dx <= 8; dx++) { l.poner(cx + dx, y + 6, "#ffffff"); if (Math.abs(dx) < 6) l.poner(cx + dx, y + 5, "#ffffff"); }
}

// La tienda de campaña encendida, junto al lago de la Aurora, con su reflejo (agua: dónde empieza)
function tiendaDeCampana(l, cx, agua) {
  for (let y = 0; y < 14; y++) {
    const m = Math.round(2 + y * 0.82);
    for (let dx = -m; dx <= m; dx++) {
      const puerta = Math.abs(dx) < (y - 4) * 0.36;
      l.poner(cx + dx, agua - 14 + y, puerta ? (Math.abs(dx) < (y - 6) * 0.22 ? "#fff3b0" : "#ffd25a") : Math.abs(dx) === m ? "#8a3c20" : dx > 0 ? "#d8702c" : "#f29a44");
    }
  }
  for (const lado of [-1, 1]) l.poner(cx + lado, agua - 15, "#8a3c20");
  // El reflejo, a rayas
  for (let y = 0; y < 7; y++) {
    const m = Math.round(10 - y * 1.3);
    for (let dx = -m; dx <= m; dx++) if ((dx + y * 3) % 4 && y % 2 === 0) l.poner(cx + dx, agua + 1 + y, Math.abs(dx) < 3 ? "#ffe08a" : "#e8883a", 0.5);
  }
}

// La hoguera de al lado (tres momentos), con su luz en la nieve y en el agua
function hoguera(l, cx, agua, momento) {
  brillo(l, cx, agua - 3, 11, "#ffb04a", 0.55, 0.45);
  mapa(l, cx - 2, agua - 7, [
    ["..r..", ".ror.", ".oyo.", "royor", "oywyo"],
    [".r...", ".rr..", "royr.", "oyyor", "oywyo"],
    ["...r.", "..rr.", ".ryor", "royyo", "oywyo"]
  ][momento], { r: "#ff6a2a", o: "#ff9a3a", y: "#ffd84a", w: "#fffbe0" }, 1);
  rect(l, cx - 3, agua - 2, 7, 1, "#6a4426");
  rect(l, cx - 2, agua - 1, 5, 1, "#4a2c18");
  for (const [dx, dy] of [[0, 2], [-1 + momento, 4], [1 - momento, 6]]) rect(l, cx + dx - 1, agua + dy, 3, 1, "#ffc04a", 0.6);
}

// Eevee trotando, calcado fotograma a fotograma del de Mundo Misterioso (SpriteCollab, en legal.html)
const EEVEE_TROTE = [
  [
    "..........kk..........",
    ".........knk..........",
    "........knmk..........",
    ".......knmk...........",
    "......kmmokkkkk.......",
    "...kkkkkokknnnk..kk...",
    "..kmnnmoknokmk...kck..",
    ".kmnmnnknkomk....kldk.",
    ".knwknnmommk....kclcdk",
    "kmnkknmookkk....kllcck",
    "knnmknmmokook..kcldcdk",
    "knnnnmmmkccdok.kmnnmmk",
    ".knnmmoddcccdk.knnmmk.",
    "..kooodccddcookmnmmok.",
    "..kkcddllcodkmommokk..",
    "..klcdllcdokmnokkk....",
    "..kcddlcdokonnmk......",
    "...kdodkokkkonmk......",
    "...kkkknkkmoknmk......",
    "....kknok.kknmok......",
    ".....kkk....kkk......."
  ],
  [
    "..........kkkkk..........",
    "....kkkkkkmnnmk..........",
    "...kmnnmkokkkk...........",
    "..kmnmnnmomnnmkk.........",
    "..knwknnmmkkonnmk........",
    ".kmnkknmmkmmnmok.........",
    ".knnmknmmookkkk..........",
    ".knnnnmmookccdk..........",
    "kmknnmmoddcclcok..kkkk...",
    "kkdkookdclddcomokkmnnmk..",
    ".kcdkkdcllcokmnnmmnnnnck.",
    "..kmnnoklcdkmnnmomnnnllk.",
    "...kkkkoddkonnnokmmmmclck",
    ".......kkkkkonnokkomdcclk",
    "..........kmkonok.kkkkkck",
    "...........kkonmk......kk",
    "............knmk........k",
    ".............kk.........."
  ],
  [
    "...................kkkk",
    ".................kkcllk",
    "................kdlllck",
    ".kkkk...........kcdlcdk",
    ".kmnmkk........kmnnnck.",
    ".komnnok.......knnnmdk.",
    "..komnmok......knnnmk..",
    "...kkoookk....kmnmmk...",
    "..kmmmmkomkkkkommkk....",
    ".kmnnmkmnnkokookk......",
    ".knwmnknnmkdokmk.......",
    ".knkonknmkdcdkmok......",
    "kmnoknokkdccdommk......",
    "knnnnnmmoddckmnnok.....",
    ".kmnnmmolcokokmnnmk....",
    "..kkoollcdokk.konnk....",
    "..kcdclcdok....kkk.....",
    "...kocdkokk............",
    "....kkkonmk............",
    "......knmk.............",
    "......kkk.............."
  ]
];
const COLOR_EEVEE = { k: "#4a2410", n: "#df771f", m: "#b8651f", o: "#8a4a10", c: "#dcc46c", d: "#b88a2c", l: "#fff3a4", w: "#ffffff" };
// En cada momento del trote: [desde, dibujo, cuánto sube]
const PASOS_EEVEE = [[0, 0, 0], [0.15, 1, 2], [0.31, 1, 4], [0.46, 2, 5], [0.62, 2, 3], [0.85, 0, 0]];

// ---------- Pokémon bordados (2026-12-17) ----------
//
// Como Wobbuffet: su sprite, pasado a letras (sin el contorno oscuro de fuera, que lo hace el bordado), bordado. Lotad (Día de lluvia) es el de HeartGold y SoulSilver; Chansey (Centro Pokémon), el de Blanco y Negro:
// los dos de PokeAPI/sprites (legal.html).
const SPRITE_LOTAD = [
  ".......aaaaabbbbbbbb..............",
  "....aaabbbbbbbbbbbbbbbbb..........",
  "..aabbbbbbbbbbbbbbbbbbbbbbb.......",
  ".abbbbbbbcccccccccccbbbbbbbb......",
  ".abbbbcccbbabbbbbbaacccbbbbb......",
  "dcbbccbbbbbaabbbbbaaaaaaccb.......",
  "dcbcaebbbbbddaebbbdddaaaa.........",
  "dccaaddbbbbdddddbeddddd...........",
  "adcaddddabbddddddddddc............",
  "adcadddddddddddddeecc.............",
  "aadcaddddddeeeeeedddddb..........a",
  "aaadceeeeeeddddddddddddddddb....ca",
  ".aaadccdddddddddddddeedddddddddeca",
  ".baaaddccdddebeddddddbbedddddddcab",
  "..baaaaddcccebbbeddddbbbbedddfcabb",
  "...caaaaadddccccbbedddbbbfffcaabb.",
  "....cbaaaaaaaaaacffffffccaaaabbbb.",
  "..ghijcaaaabbbbbaaaaaaaaabbbbbbb..",
  ".gklmhhfcabbbbbbbbbbbbbbbbbbbb....",
  ".gigmmhhhffjjjbbbbbbbbbbbbbb......",
  ".likgmmhhhhififcbbbbbbbbcff.......",
  ".lkikkgmhhhjijhhffffffffhh........",
  "..lkkkkkllhhhhhhhhhhhhhhhhh.......",
  "....gkkkkkggglhhhhhhhhhhnhh.......",
  "......gggggllnhhhhhhhhh..hh.......",
  "...........nhhhhnhhhhh............",
  "............mmhh...nhh............",
  "............mmh.....hh............"
];
const COLORES_LOTAD = { a: "#62bd31", b: "#4a8b29", c: "#315218", d: "#7bd54a", e: "#4aac29", f: "#101010", g: "#d5ac39", h: "#317394", i: "#ffffff", j: "#94b4de", k: "#ffd54a", l: "#8b7331", m: "#528bcd", n: "#31415a" };
const SPRITE_CHANSEY = [
  ".....................aaaabbbb......................",
  "...................aacccccdddbb....................",
  ".................aaccccccccddddbb..................",
  "................bdcccccccccdddddde.................",
  "...............bdccccccccccdddddda.................",
  "..............bddccccccccccdddddaaa................",
  ".............bddddccccccccddddddaaaa...............",
  "............bddddddcccccddddddddaaaaa..............",
  "...........ebdddddfdddddfddddddddaaaaa.............",
  "..........ebddddddgdddddgddddddddaaaaaae...........",
  ".........edaddddddgdddddgdddddddddaaaaadee.........",
  ".......eedaddddddddddddddddddddddddaaabdddeeeee....",
  ".....eedbddddddddddgggggdddddddddddbaaabbdddhhiee..",
  "...eeddbdadddddddddaeiieddddddddddddeadddeeahhiiie.",
  "..ehheedbdddddddddddaeeadddddddddadddedddddgggiiie.",
  ".eieehdeddddddddddddddddddddddddddadddeedddahhgg...",
  ".eeiiheddddadddddddddaaddddddddddddbddddggahhhiiie.",
  "eiiiighhddbdddddddddddddddddddddddddbdddahgghhiiiie",
  "eiigghhhhedddddddddddddddddddddddddddeaahhhhggeiiie",
  ".egiiihhgdddddadddddddddddddddddddddddghhhhhiigeee.",
  "..iiiiigdddddaaddddddjjjddddddaddddddaagghhhiii....",
  "..iii.gddddddddbdddjjkkljjdddbaadddddaaaaggiiii....",
  "......bdddddddccbdjffffkkljdbddddddddaaaaaagg......",
  "......bdddddddcccbffffffkklbccdddddddaaaaaaa.......",
  "......bddddbbedccbffffffkkbcccddddddaaaaaaaa.......",
  "......baddddddeeeffffffffkbccddebbddaaaaaaaa.......",
  "......baddddddddjffffffffkkeeeeddddaaaaaaaaa.......",
  ".......eadddddddeffffffffkkkgddddddaaaaaaaaa.......",
  ".......eaadddddeheeffffffkeehgddddaaaaaaaaa........",
  ".......eaadddddeaaheeeeeeehhhgddddaaaaaaaaa........",
  "........eaaddddeaaaaaaaaahhhhgdddaaaaaaaaaageee....",
  "........eaaaaddehaaaaaaaahhhigdaaaaaaaaaaagaaaae...",
  ".........eaaaaaaeaaaaaaahhhhgaaaaaaaaaaaaagaaa.....",
  ".........eaaaaaaehaaaahhhhhigaaaaaaaaaaaagaaa......",
  "..........eaaaaaaeihhhhhhhigaaaaaaaaaaaagaa........",
  "...........eaaaaaaeeihhhiggaaaaaaaaaaaagaee........",
  "............eaaaaaaaeggggaaaaaaaaaaaaa.ee..........",
  ".............eaaaaaaaaaaaaaaaaaaaaaaa..............",
  ".............gggaaaaaaaaaaaaaaaaaaag...............",
  "............eeeeggaaaaaaaaaaaaaaaggee..............",
  "..........eeeeeee.....aaaaaa....geeeeii............",
  "..........eeeee..................eeeiiai...........",
  "...................................eiiii..........."
];
const COLORES_CHANSEY = { a: "#ffacac", b: "#e6737b", c: "#ffe6e6", d: "#ffd5d5", e: "#8b4141", f: "#ffffff", g: "#101010", h: "#ff835a", i: "#ee5a31", j: "#736a4a", k: "#e6debd", l: "#aca473" };
// Heliolisk (Baño de sol, 2026-12-21) es su sprite por defecto de PokeAPI/sprites (legal.html). Mide 59 × 70 y no cabía
// en la tarjeta: reducido al 68 % (39 × 46) quedándose en cada píxel con el color que más ocupa (sin el contorno
// oscuro de fuera, que lo hace el bordado) y retocado a mano: la gorguera plegada del cuello, que salía con motas.
const SPRITE_HELIOLISK = [
  "..........................b............",
  ".....................ee..bbb...........",
  ".....................gbbgbbbe..........",
  ".....................bbbebbbe..........",
  "....................bbbbbbnmpe.........",
  "...................bbbbbgnnmme.........",
  "..................bbbbbbmnnmmee........",
  "....bbbb..........bbbbbbmnnmpee........",
  "..bbbbbbhhj.......bbbbbbbeeeeee........",
  "bbb.....hhhj.......bbbbbbbggee.........",
  ".........hhhj......gggggllldee.........",
  "..........hhh........llllldge..........",
  "...........jaa...........geee..........",
  "............aa...........eeee..........",
  ".............aa..........bbbbb.........",
  ".............aa..........bbbbb.........",
  ".............aa.........bbbbbbb........",
  "..............aa........bbbbbbb........",
  "..............aa.......bbbbbbbbb.......",
  "..............aa......ihebbbbbbbi......",
  ".............aaa.....ihhjebbbbbeii.....",
  ".............aa......ihjihhieeehji.....",
  ".............aa......j.dihhhjhhhjd.....",
  "............aad.......aaiiaaaaifd......",
  "............aa........aaaaaaaaacd......",
  "...........aaa........aaaaaaaaafcd.....",
  "...........aaa.........aaaaaaaaacd.....",
  "...........aaaa.......caaaaaaaaa..d....",
  "...........aaaa.......aabbaaaaaa..fe...",
  "...........aaaaa.....dacbbgaaaaad..ee..",
  "............aaaaa....faabbbgaaaad..ege.",
  "............aaaaaaaaaaaabbbeaaaddd...e.",
  "............daaaaaafaaaabgbecaaddd.....",
  ".............dddaaaaaaaacaccaaddddd....",
  "..............ddddjiiiaaadaaaddfddji...",
  "................ddjhhhhhjfdddddddjij...",
  "..................hhihhihdd..ddjijjij..",
  "..................iiihhh.......jiijjd..",
  "..................aaaiih........ijddd..",
  "..................ddaaa..........ddd...",
  "..................dddd...........dd....",
  "..................ddd...........dd.....",
  "..................df...........ddfc....",
  "..................dd............ddee...",
  ".................bbbb.............eeege",
  ".................b.bg.................."
];
const COLORES_HELIOLISK = { a: "#ffde3a", l: "#ffe346", d: "#cdb22d", f: "#70621d", b: "#595959", e: "#404040", g: "#262626", c: "#101010", h: "#fc8b0c", i: "#bd6706", j: "#7e4202", m: "#f8f8f8", n: "#3689b3", p: "#bbbbbb" };
// Con el ojo cerrado (para parpadear): del gris de la cabeza, con el párpado oscuro
const SPRITE_HELIOLISK_PARPADEA = SPRITE_HELIOLISK.map((fila, y) => fila.replace(/[mnp]/g, y === 6 ? "g" : "b"));

// De pie en «abajo», con su lado izquierdo en x0. ladeo: ver bordado
function bordadoDe(l, filas, colores, x0, abajo, ladeo) {
  bordado(l, (t) => mapa(t, x0, abajo - filas.length + 1, filas, colores), ladeo);
}

// Sin el contorno oscuro de fuera («k»): el que toca lo transparente
function sinContorno(filas) {
  const hay = (x, y) => ((filas[y] || "")[x] || ".") !== ".";
  return filas.map((fila, y) => [...fila].map((c, x) => (c === "k" && (!hay(x - 1, y) || !hay(x + 1, y) || !hay(x, y - 1) || !hay(x, y + 1)) ? "." : c)).join(""));
}

// Una hortensia: la bola, con sus florecitas de cuatro pétalos
function hortensia(l, cx, cy, r, [claro, medio, oscuro]) {
  disco(l, cx, cy, r, oscuro);
  for (let fila = -r; fila <= r; fila += 3) {
    for (let k = -r; k <= r; k += 4) {
      const [x, y] = [k + (Math.abs(Math.round(fila / 3)) % 2 ? 2 : 0), fila];
      if (Math.hypot(x, y) > r - 1) continue;
      const tono = x + y < 1 ? claro : medio;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (Math.hypot(x + dx, y + dy) <= r) l.poner(cx + x + dx, cy + y + dy, tono);
      l.poner(cx + x, cy + y, "#fff6c0");
    }
  }
}

// Una hoja ancha y en punta, desde su rabito, con el nervio
function hojaAncha(l, x, y, largo, angulo, [oscuro, medio, claro]) {
  const [ux, uy] = [Math.cos(angulo), Math.sin(angulo)];
  for (let dy = -largo; dy <= largo; dy++) {
    for (let dx = -largo; dx <= largo; dx++) {
      const a = dx * ux + dy * uy;
      const b = -dx * uy + dy * ux;
      if (a < 0 || a > largo) continue;
      const media = Math.sin(Math.PI * (a / largo) ** 0.8) * largo * 0.34;
      if (Math.abs(b) > media) continue;
      l.poner(x + dx, y + dy, Math.abs(b) < 0.6 ? oscuro : b < 0 ? claro : medio);
    }
  }
}
const VERDE_HOJA = ["#1f6a3e", "#2f8f52", "#55b566"];

// Un teru teru bōzu (el muñequito que se cuelga para que pare de llover), con su hilo; lado: hacia dónde se mece
function teruTeru(l, cx, largo, lado, lazo) {
  for (let y = 0; y < largo; y++) l.poner(cx + Math.round((lado * y) / (largo + 10)), y, "#f4f6ff");
  mapa(l, cx - 5 + lado, largo, [
    "...wwwww...",
    "..wwwwwww..",
    ".wwwwwwwwg.",
    ".wwkwwwkwg.",
    ".wwkwwwkwg.",
    ".wpwwwwwpg.",
    "..wwkkkwg..",
    "...rrrrr..."
  ], { w: "#ffffff", g: "#d4dcf2", k: "#3a3a5a", p: "#ff9ab0", r: lazo });
  mapa(l, cx - 6 + lado * 2, largo + 8, [
    "...wwrrwwg...",
    "..wwwwrwwwg..",
    ".wwwwwwwwwgg.",
    ".wwwwwwwwwgg.",
    "wwwwwwwwwwwgg",
    "ww.wwww.wwwgg",
    "w...ww...ww.g"
  ], { w: "#ffffff", g: "#d4dcf2", r: lazo });
}

// Un barquito de papel, con la quilla en «base»
function barcoDePapel(l, x, base) {
  mapa(l, x, base - 10, [
    "..........w..........",
    ".........wwg.........",
    "........wwwgg........",
    ".......wwwwggg.......",
    "ww....wwwwwgggg....gg",
    "wwww.wwwwwwggggg.gggg",
    ".wwrrrrrrrrrrrrrrrgg.",
    ".wwwwwwwwwwggggggggg.",
    "..wwwwwwwwwgggggggg..",
    "...wwwwwwwwggggggg...",
    "....wwwwwwwgggggg...."
  ], { w: "#fff6dc", g: "#f2cf8e", r: "#ff6a5a" });
}

// ---------- Piezas de «Baño de sol» (2026-12-21) ----------

// Un sol (cx, cy: su centro): el resplandor con trama, doce rayos en punta (largos y cortos, uno sí y otro no; giro:
// cuánto han girado, para que centelleen) y el disco, más claro arriba a la izquierda, con su costura
function solDeRayos(l, cx, cy, r, giro) {
  brillo(l, cx, cy, r * 2 + 6, "#fff6c8", 0.6, 0.5);
  for (let k = 0; k < 12; k++) {
    const a = giro + (k * Math.PI) / 6;
    const [ux, uy] = [Math.cos(a), Math.sin(a)];
    const [desde, largo, ancho] = [r + 2, k % 2 ? r * 0.5 : r * 0.9, k % 2 ? 1.3 : 2.1];
    const R = Math.ceil(desde + largo) + 1;
    for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) {
      const [largoDe, anchoDe] = [x * ux + y * uy, -x * uy + y * ux];
      if (largoDe < desde || largoDe > desde + largo) continue;
      if (Math.abs(anchoDe) > ancho * (1 - (largoDe - desde) / largo) + 0.35) continue;
      l.poner(cx + x, cy + y, anchoDe < 0 ? "#ffe266" : "#ffc63c");
    }
  }
  disco(l, cx, cy, r, "#ffb22e");
  disco(l, cx - 1, cy - 1, r - 1, "#ffd446");
  disco(l, cx - 2, cy - 2, r - 3, "#fff0a0");
  coserBolas(l, [[cx - 0.5, cy - 0.5, r - 0.5]], 2.2);
}

// Una meseta del desierto: la cima plana de x0 a x1 (en «cima»), el cantil casi derecho y, abajo, los derrubios,
// que se tienden; la ladera de la izquierda al sol, la de la derecha en sombra y, en el cantil, las vetas de la roca.
// colores: [sombra, medio, luz, veta]
function meseta(l, x0, x1, cima, [sombra, medio, luz, veta]) {
  const cantil = Math.round((l.alto - cima) * 0.55);
  for (let y = cima; y < l.alto; y++) {
    const k = y - cima;
    const sale = k <= cantil ? k * 0.15 : cantil * 0.15 + (k - cantil) * 1.5;
    const [xl, xr] = [Math.round(x0 - sale), Math.round(x1 + sale)];
    for (let x = xl; x <= xr; x++) {
      let c = k === 0 || x < xl + 3 ? luz : x > xr - 4 ? sombra : medio;
      if (k > 1 && k <= cantil && k % 4 === 2 && umbral(x, y) < 0.85) c = veta;
      if (k > cantil && umbral(x, y) < 0.3) c = c === luz ? medio : sombra;
      l.poner(x, y, c);
    }
  }
}

// Un arco de piedra, de pie en «base» (cx: el centro): la roca, redondeada arriba, con el hueco grande de abajo (algo a
// la derecha: la pata de la izquierda, más gruesa); la cara izquierda al sol, la derecha y lo de debajo del puente en
// sombra, y sus vetas. colores: los de meseta
function arcoDePiedra(l, cx, base, ancho, alto, [sombra, medio, luz, veta]) {
  const [hx, hy, hc] = [ancho * 0.34, alto * 0.7, cx + 2];
  for (let y = base - alto; y <= base; y++) {
    const v = (base - y) / alto;
    const media = (ancho / 2) * (1 - v ** 3) ** 0.35 + (v < 0.15 ? (0.15 - v) * 20 : 0);
    for (let x = Math.floor(cx - media); x <= Math.ceil(cx + media); x++) {
      const [u, w] = [(x - hc) / hx, (base - y) / hy];
      if (u * u + w * w < 1) continue;
      const debajo = u * u + ((base - y - 2) / hy) ** 2 < 1;
      let c = x < cx - media + 3 ? luz : x > cx + media - 4 || debajo ? sombra : medio;
      if ((base - y) % 4 === 1 && umbral(x, y) < 0.8 && c === medio) c = veta;
      l.poner(x, y, c);
    }
  }
}

// Una roca de arenisca, de pie en «base» (cx: el centro): redondeada, con la cara de arriba casi plana y al sol, la
// izquierda con luz, la derecha en sombra, un par de grietas y, al pie, la arena que se le ha amontonado delante.
// colores: los de meseta
function roca(l, cx, base, ancho, alto, [sombra, medio, luz, veta]) {
  const arriba = base - alto + 1;
  for (let y = arriba; y <= base; y++) {
    // (desde la mitad de la fila: si no, la de arriba del todo sería un píxel)
    const v = (y - arriba + 0.6) / alto;
    const media = (ancho / 2) * (1 - (Math.abs(v - 0.62) / 0.62) ** 4) ** 0.25;
    for (let x = Math.round(cx - media); x <= Math.round(cx + media); x++) {
      const [izquierda, derecha] = [x - (cx - media), cx + media - x];
      let c = y - arriba < 3 ? (y === arriba ? "#ffe0b0" : luz) : izquierda < 3 ? luz : derecha < 5 ? sombra : medio;
      if (y - arriba === 3) c = umbral(x, y) < 0.5 ? luz : medio;
      l.poner(x, y, c);
    }
  }
  // Las grietas de la cara de delante
  for (const [x0, y0, largo, lado] of [[cx - 9, arriba + 5, 5, 1], [cx + 7, arriba + 4, 6, -1], [cx + 1, arriba + 7, 3, 1]]) {
    for (let k = 0; k < largo; k++) l.poner(x0 + Math.round((k * lado) / 2), y0 + k, veta);
  }
  // La arena del pie
  for (let x = Math.round(cx - ancho / 2) - 2; x <= Math.round(cx + ancho / 2) + 2; x++) {
    const sube = 1 + Math.round(1 + Math.sin(x * 0.7) * 0.8);
    for (let y = base - sube + 1; y <= base; y++) l.poner(x, y, y === base - sube + 1 ? "#fff0c8" : "#f4d496");
  }
}

// Un estepicursor (la bola de ramitas secas que rueda por el desierto), girado «giro»: unos aros de ramitas
// cruzados, unos más claros que otros
function estepicursor(l, cx, cy, r, giro) {
  const TONOS = ["#6e4a22", "#9a6e3a", "#c49458"];
  for (let k = 0; k < 6; k++) {
    const a = giro + k * 0.52;
    const [rx, ry] = [r - (k % 2), r * (0.25 + 0.15 * (k % 3))];
    for (let g = 0; g < 360; g += 5) {
      const t = (g * Math.PI) / 180;
      const [x, y] = [Math.cos(t) * rx, Math.sin(t) * ry];
      l.poner(Math.round(cx + x * Math.cos(a) - y * Math.sin(a)), Math.round(cy + x * Math.sin(a) + y * Math.cos(a)), TONOS[k % 3]);
    }
  }
  // ramitas que asoman
  for (let k = 0; k < 5; k++) {
    const a = giro * 1.3 + k * 1.26;
    for (let j = r - 1; j <= r + 1; j++) l.poner(Math.round(cx + Math.cos(a) * j), Math.round(cy + Math.sin(a) * j), TONOS[0]);
  }
}

// Una pala de nopal (cx, cy: su centro; inclinada «ang»): ovalada, con el borde de la izquierda al sol y sus areolas
function palaDeNopal(l, cx, cy, rx, ry, ang, [oscuro, medio, claro]) {
  const [c, s] = [Math.cos(ang), Math.sin(ang)];
  const R = Math.ceil(Math.max(rx, ry)) + 1;
  for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) {
    const [u, v] = [(x * c + y * s) / rx, (-x * s + y * c) / ry];
    const d = u * u + v * v;
    if (d > 1) continue;
    l.poner(cx + x, cy + y, d > 0.55 && x + y < 0 ? claro : d > 0.6 && x - y > 0 ? oscuro : medio);
  }
  for (const [u, v] of [[-0.4, -0.45], [0.35, -0.15], [-0.2, 0.25], [0.3, 0.55], [0, -0.1]]) {
    l.poner(Math.round(cx + u * rx * c - v * ry * s), Math.round(cy + u * rx * s + v * ry * c), "#fff4c8");
  }
}

// Una flor de cactus de lado (de pie en x, y: el pie): la copa de pétalos y el corazón; colores: [fuera, dentro, corazón]
function florDeCactus(l, x, y, [fuera, dentro, corazon]) {
  mapa(l, x - 3, y - 4, [
    "o.o.o",
    "oiiio",
    "oiyio",
    ".ooo.",
    "..o.."
  ], { o: fuera, i: dentro, y: corazon });
}

// Una tuna (el fruto del nopal): redondita y morada, con su brillo
function tuna(l, x, y) {
  mapa(l, x - 1, y - 2, [".t.", "tlt", "ttT", ".T."], { t: "#c8326a", l: "#ff86a8", T: "#8e1e4a" });
}

// Una biznaga (un cactus redondo, de costillas), de pie en base, con su corona de flores amarillas
function biznaga(l, cx, base, r, [oscuro, medio, claro]) {
  for (let y = -Math.round(r * 1.25); y <= 0; y++) for (let x = -r; x <= r; x++) {
    if ((x / r) ** 2 + ((y + r * 0.6) / (r * 0.95)) ** 2 > 1) continue;
    const costilla = Math.abs(((x + r + 100) % 3) - 1) < 0.5;
    l.poner(cx + x, base + y, x < -r * 0.5 ? claro : x > r * 0.5 ? oscuro : costilla ? oscuro : medio);
  }
  for (let x = -r + 2; x <= r - 2; x += 2) l.poner(cx + x, base - Math.round(r * 0.6), "#fff4c8");
  // La corona: florecitas amarillas, pequeñas
  for (const dx of [-3, 0, 3]) mapa(l, cx + dx - 1, base - Math.round(r * 1.25) - 1 - (dx ? 0 : 1), ["y.y", "yoy"], { y: "#ffd23a", o: "#e0841a" });
}

// Una nube de rizo, con forma de 6 (pedido): la panza redonda (cx, cy: su centro) y, desde su lado izquierdo, la cola,
// que sube y se curva hacia la derecha cada vez más fina (el viento la lleva a la izquierda: la cola queda detrás); la
// sombra abajo a la derecha, la luz arriba a la izquierda, unos bultos por abajo (para que sea nube y no un número) y,
// en las grandes, el rizo: una raya en espiral, algo más oscura que la sombra, que da la vuelta a la panza hacia dentro
function nubeDeRizo(l, cx, cy, r, [claro, medio, sombra, rizo]) {
  const bola = (x, y, rr, c) => {
    for (let py = Math.floor(y - rr); py <= Math.ceil(y + rr); py++) {
      for (let px = Math.floor(x - rr); px <= Math.ceil(x + rr); px++) if ((px - x) ** 2 + (py - y) ** 2 <= rr * rr) l.poner(px, py, c);
    }
  };
  // La cola: una curva desde dentro de la panza (arriba a la izquierda) hasta arriba a la derecha
  // (gorditas, pedido: la cola gruesa y algo corta, y la panza ancha por abajo)
  const [ax, ay, kx, ky, bx, by] = [cx - r * 0.45, cy - r * 0.35, cx - r * 1.1, cy - r * 2.05, cx + r * 0.85, cy - r * 1.85];
  const trozos = [[cx, cy, r], ...[2.8, 2, 1.2, 0.4, -0.3].map((a) => [cx + Math.cos(a) * r * 0.55, cy + Math.sin(a) * r * 0.55, r * 0.66])];
  for (let k = 0; k <= 20; k++) {
    const s = k / 20;
    trozos.push([(1 - s) ** 2 * ax + 2 * (1 - s) * s * kx + s * s * bx, (1 - s) ** 2 * ay + 2 * (1 - s) * s * ky + s * s * by, r * 0.8 * (1 - s) + 1.1]);
  }
  for (const [x, y, rr] of trozos) bola(x, y, rr, sombra);
  for (const [x, y, rr] of trozos) bola(x - 0.7, y - 0.7, rr - 0.8, medio);
  for (const [x, y, rr] of trozos) if (rr > 2) bola(x - 1.3, y - 1.3, rr - 2, claro);
  if (r < 4) return;
  // El rizo: empieza donde nace la cola y da vuelta y pico, cerrándose
  for (let k = 0; k <= 120; k++) {
    const u = k / 120;
    const [a, lejos] = [Math.PI + 0.7 - u * 2 * Math.PI * 1.1, r * (0.57 - 0.37 * u)];
    l.poner(Math.round(cx + lejos * Math.cos(a)), Math.round(cy + lejos * Math.sin(a)), rizo);
  }
}

// Un rayito de electricidad en zigzag desde (x, y) hacia «angulo»: el alma, casi blanca, y alrededor el amarillo
function rayito(l, x, y, angulo, tramos = 3) {
  const puntos = [[x, y]];
  for (let k = 0; k < tramos; k++) {
    const a = angulo + (k % 2 ? -0.8 : 0.8);
    const [px, py] = puntos[puntos.length - 1];
    puntos.push([px + Math.cos(a) * 3.4, py + Math.sin(a) * 3.4]);
  }
  const alma = [];
  for (let k = 0; k < tramos; k++) {
    const [[x0, y0], [x1, y1]] = [puntos[k], puntos[k + 1]];
    const n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 2);
    for (let j = 0; j <= n; j++) alma.push([Math.round(x0 + ((x1 - x0) * j) / n), Math.round(y0 + ((y1 - y0) * j) / n)]);
  }
  for (const [ax, ay] of alma) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) l.poner(ax + dx, ay + dy, "#ffcf2a");
  for (const [ax, ay] of alma) l.poner(ax, ay, "#fffbe0");
}

// Una tabla de surf clavada en la arena
function tablaDeSurf(l, cx, base, alto, [fondo, raya, luz]) {
  for (let y = 0; y < alto; y++) {
    const t = y / alto;
    const media = Math.max(0.6, Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.86)) ** 0.6 * 4.3);
    for (let dx = -Math.floor(media); dx <= Math.floor(media); dx++) {
      const franja = Math.abs(t - 0.36) < 0.06 || Math.abs(t - 0.5) < 0.04;
      l.poner(cx + dx, base - alto + y, franja || dx === 0 ? raya : dx < 0 ? luz : fondo);
    }
  }
}

// Un hibisco: cinco pétalos y el pistilo amarillo
function hibisco(l, cx, cy, r, [claro, medio, oscuro]) {
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * 2 * Math.PI - Math.PI / 2;
    disco(l, cx + Math.round(Math.cos(a) * r * 0.62), cy + Math.round(Math.sin(a) * r * 0.62), Math.round(r * 0.46), k % 2 ? medio : claro);
  }
  disco(l, cx, cy, 1, oscuro);
  for (let k = 0; k < 3; k++) l.poner(cx + k, cy - k, "#ffe14a");
}

// Un velero, con los pies en «base»: [vela, sombra de la vela, casco, raya]
function velero(l, cx, base, [vela, sombra, casco, raya]) {
  mapa(l, cx - 8, base - 15, [
    ".......p.........",
    "......vp.........",
    ".....vvps........",
    ".....vvpss.......",
    "....vvvpss.......",
    "....vvvpsss......",
    "...vvvvpsss......",
    "...vvvvpssss.....",
    "..vvvvvpssss.....",
    "..vvvvvpsssss....",
    ".vvvvvvpsssss....",
    ".......p.........",
    "cccccccccccccccc.",
    ".rrrrrrrrrrrrrr..",
    ".cccccccccccccc..",
    "..cccccccccccc..."
  ], { v: vela, s: sombra, c: casco, r: raya, p: "#7a5a3a" });
}

// Lo robado que va por la cinta de la Guarida Rocket, de pie en base: Poké Balls (de las cuatro), cajas y una pepita
const BOLAS_ROBADAS = { poke: ["#e8343c", "#ff8a8a"], super: ["#3a78e0", "#e8343c"], ultra: ["#2e2e36", "#f2c230"], master: ["#8a4ac8", "#ff8ad0"] };
function loRobado(l, cx, base, que) {
  if (que === "caja") return cajaRocket(l, cx - 8, base - 13);
  if (que === "pepita") {
    mapa(l, cx - 5, base - 8, ["...oooo...", "..olllmo..", ".ollmmmmo.", "ollmmmmmmo", "olmmmmmmoo", "ommmmmmooo", ".ommmmooo.", "..oooooo.."], { o: "#b87a18", m: "#f2c23c", l: "#fff3b0" }, 1);
    return;
  }
  const [arriba, marca] = BOLAS_ROBADAS[que];
  for (let y = -5; y <= 5; y++) for (let x = -5; x <= 5; x++) {
    const d = Math.hypot(x, y);
    if (d > 5.4) continue;
    l.poner(cx + x, base - 6 + y, d > 4.5 ? "#1c1a20" : Math.abs(y) < 1 ? "#1c1a20" : y < 0 ? arriba : x > 2 ? "#cfcad4" : "#ffffff");
  }
  if (que !== "poke") for (const dx of [-3, 3]) { l.poner(cx + dx, base - 9, marca); l.poner(cx + dx, base - 8, marca); }
  else l.poner(cx - 2, base - 9, marca);
  mapa(l, cx - 1, base - 7, [".k.", "kwk", ".k."], { k: "#1c1a20", w: "#ffffff" }, 1);
}

// ---------- Los Pokémon de los fondos de 2026-12-23 ----------
//
// Todos salen de dibujos oficiales, los que guarda PokeAPI/sprites (legal.html), pasados a letras y reducidos quedándose en cada
// píxel con el color que más ocupa: Meowstic (macho y hembra), de sus modelos de Pokémon HOME (inclinados, girándolos antes de
// reducirlos; de espaldas, del de los juegos); Weavile, de los sprites de Diamante, Platino y Blanco y Negro (uno por postura);
// Whimsicott, Frillish (macho y hembra), Togepi, Shaymin y Unown, de los de Blanco y Negro; y Ho-Oh, de su ilustración.
const SPRITE_SHAYMIN = [
  "..............hh.................",
  ".............faaf................",
  ".........hhfffaaafhff............",
  "........haaaaafaaafaaf...........",
  "....hhffhaaaaaaaaafaafh..........",
  "...haaaaffaaaaaaaaaaaaafhh.......",
  "...faaaaaafaaaaaaaaaaafaaaf......",
  "....fhaaaaaaaaaajjjaaaaaafff.....",
  "...faaaaajjaaaajjjaaaaaaaaaaf....",
  "..faaaaaajjaaaaaaaaaaaaaaaaaaf...",
  ".faaaaaaaaaaaaaaiiajaaaaaaahff...",
  ".faaaaaaaaaaaaaibiaaaaajjaaaaaf..",
  "..fhaaaaaaaaaaibbbiaaaajjjaaaaaf.",
  "..kdhhhaaiiiiaibbbiaaaaajjaaaff..",
  "..kggggggibbbibbbbeeeeaaaaaaaahf.",
  "..kggggcgibbbbbebobbbemmmmhaaahhf",
  "k.gggggedgibbebbbebbbeccccmmhfhh.",
  ".dgggggeggoibbbbbbbbecccccccnhf..",
  "kggggggdgobbbebbbeoecccccccccnhf.",
  "..gggggggibbbobebbboecccccccccehf",
  "...dgglgdibbibbbibbbemcccccccenh.",
  ".....ldddiiiebbbeibbeeemccmeehhh.",
  ".......dddddebbenmeeecneeeehhhe..",
  "........edddeeedncccccmdddfhhhf..",
  "........kkkkddddnmcccccndddfe....",
  "........kllleedddecccccndddd.....",
  ".........kllllkdddeecccnkddd.....",
  ".........kkllekdddeleeeeddd......",
  "..........ll.edddd.k.dldd........",
  "..............dld................"
];
const COLORES_SHAYMIN = { a: "#acde62", b: "#ee8ba4", c: "#399441", d: "#bdc5d5", e: "#101010", f: "#5a7341", g: "#ffffff", h: "#8bac62", i: "#834a6a", j: "#ffee7b", k: "#625a6a", l: "#8b8bac", m: "#316239", n: "#294129", o: "#cd6a8b" };
const SPRITE_TOGEPI = [
  ".....e...ee............",
  ".....ed.effehda........",
  ".....eddiihedaaheee....",
  ".....edddefddaaaiffhh..",
  ".....eddddddaaaaahhfaa.",
  "....eddfdeddaaaaafaaaa.",
  "...ffddedidaaeafaaaaa..",
  "...edddffdmmaiaeaaaaf..",
  "...hdeddddmmaaffaaaa...",
  ".aafhbedddmfaaaaaaaa...",
  ".aaafbbedeeaaaaaaaaaf..",
  "..ffhbbeebbeeaaeeaaaa..",
  "obhhbbbbbbbbeaebbeaaii.",
  "obbbbbbbbbbbbebbbbehaaa",
  ".lbbbbbjjbbbbnggglhfaaa",
  ".gglbbbjjjbbbgbblghfff.",
  ".cgglbbkbjkbbgnblgchh..",
  "..cggbbkbbjkbbgnlgccc..",
  "..cggclkljkklccggnccc..",
  "...cggcckkjccccccccc...",
  "...gggcccccccccjjccc...",
  "....gccccccccckjkcc....",
  ".....iccccccckjckc.....",
  "....hfiiiccckjcii......",
  "...hafaff..iiiifh......",
  "....fha....hfaaffh.....",
  "..............aha......"
];
const COLORES_TOGEPI = { a: "#f6d5a4", b: "#ffffff", c: "#b4b4c5", d: "#f6eec5", e: "#94735a", f: "#cd9c73", g: "#c54141", h: "#734a4a", i: "#000000", j: "#4a83c5", k: "#3162ac", l: "#d5dede", m: "#ac2020", n: "#de736a", o: "#7b8b94" };
const MEOWSTIC_MACHO = {
  frente: [
    "............g........................gg.",
    "...........gwgg.....................ggw.",
    "...........gwbbb...................bbbbw",
    "...........bbbbbb.................bbbbbb",
    "...........bbbbbbbb.............bbbbbbbb",
    "...........bbbabbbbb.........ggbbbbbbbbb",
    "............bbaabbbbb....gggggwwbbbbbaab",
    "............bbaaabwabb..gwwwwwwwbbgwaaa.",
    "............bbbawwbaabbgwwwwwwwwbbbbwwb.",
    ".............bbwaaawbbbgwwwwwwwwbgwaaaw.",
    "..............gbawwwbbbwwwwwwwwwbgwwwa..",
    "...............bwwwwbbgwwwwwwwwwbgwwww..",
    "................wwwwwbgwwwwwwwwbbgwww...",
    ".................gwwwbbwwgwwwwwbbwww....",
    ".................bbwwbbabgwwwwabbww.....",
    ".................bbbbbaaawwwwaaabb......",
    ".....bbggbbbb....bbbbbvaawwaaaaaeb......",
    "...ggbbwbbbbbbb..bbbbvveaaaaaaaveb......",
    "..ggwbbwbbbbbbbb..bbbeveaaaaaaeveb......",
    ".ggwwbwwbaaaaabbb.bbbeeeeaaaaaevb.......",
    ".gwwwbwwaaaaaaabbb.bbbbbbbbbbbbb........",
    ".gwwwbbwaaaaaaaaabwwbbbbbbbbbbb.........",
    "gwwggbbwaaaaaaaaaabbggggggggggb.........",
    "gwwgwbbwbbaaaaaaaabbbwwwgwwgwwab........",
    "gwgwwwbwbbbbbawwwwaaaaabwwwwwbaaaw......",
    "gwgwwwbbbbbbbbbwwwaaaaabwwbbbbbbaww.....",
    ".wgwwwgggbbbbbbbbbbbbbbbbaaabb...ww.....",
    ".ggwwwbgwbbbbbbbbbbbbcbbaaaaab..........",
    ".wwwwgwbwwaaaaaaaabbbbbbaaaaab..........",
    "..ggwgwwawwaaaaaaaabbbbbaaaaab..........",
    "....gwwwwawaaaaaaaaabbbbaaaaabb.........",
    "....gwwwwwawbbbbbbabbbbbaaaaabb.........",
    "....gwwwwwwwwbbbbbbbbbabaaaabbbb........",
    "....gwwwwwww.......bbbbbbbbbbb..........",
    "....gwwwwwww.........bbaabbbab..........",
    ".....wwwwwww.........baab.bbab..........",
    ".....gwwgwww.........baab.bbab..........",
    "......wwggwww.......bbab..bba...........",
    ".......ww.wwwww.....baa...bba...........",
    "........ww..........wab....bw...........",
    "....................ww.....ww...........",
    "....................w..................."
  ]
};
const COLORES_MEOWSTIC_MACHO = { a: "#4a7ce0", b: "#2f5ab4", c: "#182c66", w: "#ffffff", g: "#c0c8ec", e: "#a4f4ff", v: "#12a05a" };
const MEOWSTIC_HEMBRA = {
  frente: [
    ".........................wg..........",
    "..wg....................wwg..........",
    ".wwgg...................wwg..........",
    ".wwwg..................wwwgg.........",
    "wwwwgg................gwwwgg.........",
    "wwwwggg..............wwwwwgg.........",
    "wwwwggggb...........gwwwwwgg.........",
    "wwwwgggbb...bbb....ggwwwwgg..........",
    "wwwwwggbbbbbbbbbb.ggwwwwwgg..........",
    "gwwwwgbbbbbbbbbbbbggwwwwwgg..........",
    "gwwwwgbbbbbbbbbbbbggwwwwgg...........",
    ".wwwwwgbbbbbbbbbbbwwwgwwgg...........",
    ".gwwwwgbbbbbbbbbbbwwwgwgg............",
    "..gwwwgbbbbbbbbbbwwwwggg.............",
    "...gggggbbbbbbbbbwwwgggg.............",
    ".....gggwwbbbbbwwgwgggg..............",
    "......gwwwwwwwwwwggggg...............",
    "......gwwwwwwwwwwggggg...............",
    "......yyrwwwwwwwrryggg...............",
    "......gyrwwwwwyyrrygg................",
    ".......gyggggggyyyggg................",
    "........bbbggggggggg.................",
    ".......bbbbbggggggb..................",
    ".......bbbbbbbbbbbbb.................",
    ".......bbbbbbbbbbbb..................",
    "........bbbbbbbbgwwwbbbb.gwwwwwggg...",
    "........gbbbbbggwwwbbbbgwwwwwwwwwggg.",
    ".......wgggggwwggggg..bbwwwwwwwwwwgg.",
    ".....bbwggwwwwwwg...bbbbwwggwwwwwwggg",
    "....bbbb.wwwwwwwggbbbbbbwggwwwwwwwggg",
    ".........wwwwwwwggbbbbbbggwwwwwwwgggg",
    ".........wwwwwwwggbbbbbbggwwwwwwgggg.",
    "........wwwwwwwwgggbbbwwwwwgggwggggg.",
    "........wwwwwwwwwgggbwwwwwwwwggggg...",
    ".......wwwggggwwwwggwwwgwwwwwwwgg....",
    ".......wwggghgggwwwbbgggwwwwwwwgg....",
    ".......w..bbbbbb.wwbbgwwwwwwwwwwgg...",
    "..........bbbbbb....ggwwwwwwwwwwgg...",
    "...........bbbbb.....gwwwwwwwwwggg...",
    "............bbb.......gwwwwwwwwgg....",
    "............bbb.......ggwwwwwgggg....",
    "............bb.........ggggggggg.....",
    ".........................ggggg......."
  ]
};
const COLORES_MEOWSTIC_HEMBRA = { a: "#4a7ce0", b: "#2f5ab4", c: "#182c66", w: "#fdfcff", g: "#d6d4f0", h: "#a49cd0", y: "#ffc81e", r: "#e0402e" };
const WEAVILE = {
  acecha: [
    "............mmmmmqq...................",
    ".........mpmppppppppm.................",
    "........mpppmpppppppmpq...............",
    ".......pppppppppppppmppp..............",
    "......mppppppppppppppqppm.............",
    ".....mpmppppppmppppppmppmm............",
    ".....qppmpppppppqqqqpkppmpm...........",
    ".....ppppmpppqqkqqqqqkqpppm...........",
    ".....pppppppqqqqqqkaqkqqppm...........",
    ".....pqqpppkqqqqkqkabkqqqpm...........",
    ".....qqqqqqqmkabbqaaabqbqq............",
    ".....qqqqqqqqkaaabaaabbaaq............",
    ".......qqqbbbaaaaaaaabaaab............",
    "........mqaaaaaaaaabakaaad............",
    "..........qaaaaaaaaabyaaa.............",
    "...........aaaaaaaaayyaad.............",
    "..........aaaakaaaaabyaadppmmm........",
    ".........maabdkwkkaabbakkqqqpm........",
    ".......mpmk.bbkwpkdaaaaqkm..m.........",
    ".....mmpmqq.bbbdgpbaaabg..............",
    ".....pqqqq...bbbbkbbbkbbddadd.........",
    "............qqkbbwwqmkbbaaaaaaab......",
    "..........bkqqqkkkkkkkb..aaaawwwdd....",
    "..dwgd..bb..kqmqqqqqq......aawwdwwwdd.",
    "..wwggbbb...bkqqqqqq.......dwwwwdwwwdd",
    "dggggbb.....bbbkkk..........ddwwwdwwdd",
    ".gk.........bbbbbaa...........dwgdgdgd",
    ".g....qqq..dbbaaaaaab..........gdddd..",
    "......pppqmkbaaaaaaaab.........d......",
    ".......mmqqkaaaabbaaaa................",
    "......qmmmmdaaabdbbka.................",
    "....mpqqqq..aaadgdb...................",
    "...mppqq....daadgdd...................",
    ".............aad.dd...................",
    ".............aab......................",
    "..............aa......................",
    "..............aa......................",
    "..............aaadd...................",
    "..............gdwdw...................",
    "..............wwwwk..................."
  ],
  salta: [
    "...................qmqqqmm.............",
    "................qlpppmllllllm..........",
    "...............mpplppplllllllmq........",
    "..............mpppplppmllllllmlm.......",
    ".............mppppppppmllllllmlpm.d....",
    ".............qqppppppqqmqqqplmlpmdgdd..",
    "............mqqqqqqqqqqqqqqqqqmpmgggwwd",
    "............qqqqqqqqqqqqkqqkaqmqqgggd..",
    "...........mqqqqqqqqkabqqqqaaaqmbbg....",
    "...........mqqqqqqqqkaaabbkaaabkb......",
    "...........qqqqqqqqqqaaaaabaaaa........",
    "...........qqqqqqqqmqbaaaaaaaaab.b.....",
    ".............qqqqqqmmaaaaaaaaaabbd.....",
    "...............qqkaaaaaaaaaaaaaab......",
    "................kbaaaaaaaaaaakba.......",
    ".................bkaaaaaaaaaakyyb......",
    ".................kaabbbkbaaaabyy.......",
    "............mmmmdaabbbbbqbbaaabb.......",
    "........ppqqqmmqqm.bbbbkpkwkaaa........",
    "........mpmmqqqqq..bbbbbkpgbbaa........",
    "..........qqqqqqkk.kbbbbbbbbbbb........",
    "............qqkwwwdkddbbdbbbbb.........",
    ".............dwwwwwwkqdbbkdb...........",
    ".......mqqm..ggwwdwwkqqmmm.............",
    "........mqqmmgdgwggwkpqmqm.............",
    ".........qqqqmkgdggkbkppqq.............",
    "..........mqqqkkddkadbk.ppm............",
    "....mqpppmmmmqqkkaaaab.................",
    "..mpppppppqqqmmbaaaaad.................",
    "mmppppppppqqqqqmaaaaad.................",
    "mmpppppppqqqqqqkdaaaaabd...............",
    "....pppppqqq.kkbaaaaaaaaad.............",
    ".............dddk.....kbaa.............",
    "............ddd.......bbb..............",
    "...........ddd.......dbbb..............",
    ".........dddd........ddb...............",
    ".........dddd........ddb...............",
    "........dddd........kdgw...............",
    "........gddd........gwwd...............",
    "........ddd.........w..................",
    "........gd.............................",
    ".........g............................."
  ],
  zarpazo: [
    "..........mmmqqq...............",
    "........mlllllllpmqm...........",
    "......mllllllllllplpqm.........",
    "......llllllllllmplppp.........",
    "....mpllqllllllmpppppppm.......",
    "....mpplmlpplllmppppqqqm.......",
    "...mppplmqqqqpppppqqqqqqm......",
    "...pppqqkqqqqqkqqqqqmqqq.......",
    "...ppmqqkbaqqkqqqqqqqqqqq......",
    "....pbqqkaakqqqbqqkqqqqqq......",
    "....mabqaaakqbaakqqqqqqqq......",
    "...bbaaaaaaaaaaakqqqqq.....m...",
    "...paaaabaaaaaaabbbkq...mmmqqm.",
    "..dddaadwkbaaaaaaaa...mmmkgkgg.",
    "dggwwaayykaaaaaaaakmmmqmkggdwd.",
    "dddwdkayybaaaaaaaabadqqqwwwwwww",
    "...wdwdababaaakkbbbdkqqgwwddwgg",
    ".....gpaaaaabqwbbbkkkkaawwgggd.",
    "......gaaaadppwkbkkkaaagwwd.d..",
    "......bbkbbbddkbbkbbaa.........",
    ".......dbdkkdbbbbkbb...........",
    ".......mkbmqkbkkqqk............",
    ".......qqkkqbkqqqq..mm.........",
    ".......pqqqqqqqqqkmqqm.........",
    "........mppqqqqk.mqqq..........",
    ".........dkkkkbd.qqqm..........",
    ".........daaaaakmmmmmqm........",
    ".........aaaaaakmqqqqqppm......",
    ".........aaaaaaakqqqqqqppp.....",
    "..........aaaaaakqqqqqqpppp....",
    "........aabaaaaaaqqqqqppppm....",
    ".......aabbb.kaaa...mm.........",
    ".......bbbb...aaa..............",
    ".......bbbk...aa...............",
    "........dddd..ab...............",
    ".........ddd.kbb...............",
    ".........ddgkbb................",
    ".........dgdkbb................",
    "..........g.kbb................",
    "............dbb................",
    "............dbbbd..............",
    "............dkggg..............",
    "..............gdw..............",
    "...............d..............."
  ],
  quieto: [
    ".............mmmqqq.............",
    "...........mlllllllpmpm.........",
    ".........mlllllllllmplpqm.......",
    ".........llllllllllmplppp.......",
    ".......mpllqllllllmpppppppm.....",
    ".......mpplmlpplllpppppqqq......",
    "......mppplmqqqqpppppqqqqqqm....",
    "......ppmqqkqqqqqkqqqqqmqqq.....",
    "......ppmqqkbaqqkqqqqqqqqqqq....",
    ".......pbqqkaakqqqbqqkqqqqqq....",
    ".......mabqaaakbbaakqqqqqqq.....",
    "......bbaaaaaaaaaaakqqqqq.......",
    "....mmdaaaabaaaaaaabbbkq........",
    ".....qpdaadwkbaaaaaaaam.....mmmm",
    "......qqaayykaaaaaaaa....mmmqqqm",
    ".......dkayybaaaaabdabddmmmqqqqm",
    ".......dwdababaaakkbbbaqqqqqqqm.",
    "........gpaaaakbqwbbb...qqqqm...",
    ".........gaaaadppkkb............",
    ".........bbkbbbdddbb............",
    "..........dbdkkbbbbk............",
    "...........bbbkbbbkqq...........",
    "..........pkkkbqkqqqq...........",
    "........ddpqqqqqqmqqb...........",
    ".....ddabb..pppqqk.dbb..........",
    "....aaaa....dkkkkb...baa........",
    ".dggga.......aabbbdmmqkaagg.....",
    "dgggb.......daaaaakqqqq.aawwg...",
    "gdwgd.......aaaaaakqmm...wwwwgg.",
    "gkg.........aaaaaaakqm....wgwwwg",
    "dgg.........baaaaaakqqqm.dggdwwd",
    ".gd.........bbaaaaakqqqqm..ddgwd",
    "............bbk..aaaqqqqpm...kg.",
    "............bb....aaqqqqppm...d.",
    "............dbd...aakqqpppm.....",
    ".............bbd..aaa.mppppm....",
    ".............bb....aa.....mm....",
    "............bbbb...aaa..........",
    "............aabb....aa..........",
    "..........gwaab.....aaa.........",
    ".........ggw........bgwg........",
    ".....................wdwg.......",
    ".......................d........"
  ]
};
const COLORES_WEAVILE = { p: "#f75273", q: "#c52973", m: "#842152", l: "#ff94a5", a: "#7384bd", b: "#424a84", d: "#293152", k: "#101010", w: "#ffffff", g: "#c5bdce", y: "#ffd642" };
const WHIMSICOTT = {
  frente: [
    "...............tm...ttttt..............",
    "..............wwwmtwwwwwwwt............",
    ".............twwwmwwwwwwwwww...........",
    ".........mmmmmwwwwwwwwwwwwwww..........",
    ".......mwwwwwwwwwwwwwwwwwwwwww.m.......",
    ".....twwwwwwwwwwwwwwwwwwwwwwwwmww......",
    ".....wwwwwwwwwwwwwwwwwtwwwwwwwwww......",
    "....mwwwwwwwwwwwwwwwwtwtwwwwwwwwmm.....",
    "....wwwwwwwwtwwwwwwwwwwtwwwwwwwwwwmm...",
    "....wwwwwwwtwwtwwwwwwwwwwmwwwwwwwwwwm..",
    "....wwwwwwwmwwwwwwwwwwwwwwmwwwwwwwwwwm.",
    "....mwwwwwmwwwwwwwwwwwwwwwkwwwwwwwwwwm.",
    "....mwwwwwmwwwwwwwwwwswwmwjjwwwwwwwwww.",
    "....mwwwwwmwtwwtwwwwwwmwwkhhjwwwwwwwwwm",
    "...mwwwwwwwkmwmwwwwwwwwwkhhhggwwwwwwww.",
    "..twwwwwwwhhkkmwwwwwwwwknhhgggjwwwwwww.",
    ".mwwwwwwwjhhhknwwwwwwwnnnhggjgjwwwwwww.",
    ".wwwwwwwwhghdnnnkwwwkndnjggggjhkwwwwww.",
    ".wwwwwwwwgggjnnddnknndodjggggjhkwwwwww.",
    "mwwwwwwwjgjggjdodnnnnkokjgggjhhwwwwwww.",
    "mwwwwwwwkgkgggkoknnnnnmkjggghhkwwwwww..",
    "mwwwwwwwkgkgghjknnnmdddnnjhhhkwwwwwws..",
    "mwwwwwwwkghgghjnddddrrknnskksssswwws...",
    ".wwwwwwwwhhhhjnnmdrrrrtsddssssssssssm..",
    ".mwwwwwwwkhhhsskwwwwwmwwwdnsssssssssss.",
    ".msswwwsssjkksmmwwwwwwwwwdmssssssssss..",
    "..msswwssssssnnnkwwwwwwkddssssssssss...",
    "....ssswssssssknnkwwkkkndsssssssssss...",
    ".....sssssssssssdnnnnnnnkssssssssss....",
    ".....mssssssssssdnnnnnnndssssssswss....",
    "....msssssssssssnnnnnnnnnssssssssss....",
    ".....m.mssssssssnnnnnnnnmkssssssss.....",
    ".......msssssssdmmnnnnmmmksssssss......",
    "........msssssskmmmmmmmmmkmsssss.......",
    ".........mmsssmkmmmmmmmmmm.............",
    "...........mm...md.....mmm............."
  ],
  izquierda: [
    ".................t..t...............",
    "............m...twwwwttt............",
    "...........twsmwwwwwwwwww...........",
    "...........wwwswwwwwwwwwwt..m.......",
    "..........twwwwwwwwwwwwwwwtww.......",
    "......mwmmmtwwwwwwwwwwwwwwmww.......",
    ".....mwwwwwwwwwwwwwwwwwwwwwwwwm.....",
    "....wwwwwwwwwwwwwwtwwwwwwwwwwwwwm...",
    "...twwwwwwwwwwwwwtwtwwwwwwwwwwwwww..",
    "...wwwwwwwwwwwwwwwwkwmwwwwwwwwwwwwm.",
    "...wwwwwtwwwwwwwwwwwwwmwwwwwwwwwwww.",
    "..wwwwwwtwwwwwwwwwwwwwwwwwwwwwwwwwwm",
    "..wwwwwwmwwwwwwwwwwwwwmjjwwwwwwwwwww",
    "..mwwwwwwwwwwwwwwwswwkhhhgjwwwwwwwww",
    "...mwwwmwwwwwwwwwwwmwkhhgggjwwwwwwww",
    "...mwwwwwwwwwwwwwwwwknhjjgghwwwwwwww",
    "...mwwwwwmwmwwwwwwwknnhgggjhkwwwwwww",
    "..wwwwwwhhkkwwwwwwwnnjhgggjhwwwwwwww",
    ".wwwwwwjhhdnnwwwwkndddgggghkwwwwwww.",
    ".wwwwwwhghdnnddknnndokjggghhwwwwwww.",
    "twwwwwwjggkndodnnnnkoknjghkswwwwwss.",
    ".wwwwwwggjjjnoonnnnnnnnjsksssssssssm",
    "mwwwwwwgjgggjkknnnrdknnsssssssssssss",
    "mwwwwwwgkgggjnndrrrrdwsddssssssssss.",
    "mwwwwwkgggghhnnnddwwwwwwndsssssssss.",
    ".wwwwwwjhhhhjskmwwwwwwwkmssssssswss.",
    ".mwwwwwwhhhhjnnwwwwwwkkdsssssssswss.",
    "..mswwwwwhkksnmkswwmnnnksssssswsss..",
    "...mssssssssskkdnkknnnnnssssssssss..",
    "....ssssssssssssdnnnnnnnksssssssss..",
    "......ssssssssssdnnnnnnnkksssssss...",
    "......msssssssssnnnnnnmmdkssssss....",
    "......ssksssssssnnnnmmmmmkmm.ss.....",
    "......m..ssssssdmmmmmmmmmm..........",
    ".........mssssskmmmm.....m..........",
    "...........mssmkmmd.................",
    "................m..................."
  ],
  derecha: [
    "......................t................",
    ".............mmwm...twwm...............",
    "...........twwwwwwmtwwwm...t...........",
    "..........wwwwwwwwwmwwwmtwwwt..........",
    "........mwwwwwwwwwwwwwwwwwwwwwt........",
    "........mwwwwwwwwwwwwwwwwwwwwwwt.......",
    "........wwwwwwwtwwwwwwwwwwwwwwwwt......",
    "........mwwwwwwwwwwwwwwwwwwwwwwww......",
    "........mwwwwwtwwwwwwwwwwwwwwwwww......",
    ".....wmmwwwwmwwwwwwwwwwtwwwwwwwwwt.....",
    "....wwwwwwwwwwwwwwwwwwswwtwwwwwwwttm...",
    "...wwwwwwwwwmtwwwwwwwwwwwkwwwwwwwwww...",
    "..mwwwwwwwjhkwwwwwwwwwwwwwmwwwwwwww....",
    ".mwwwwwwwjhhhkmwwwwwwwwwwwwmwwwwwwwm...",
    ".mwwwwwwjhghhnkwwwwwwwwwwwwkwwwwwwwwm..",
    "mwwwwwwwjgghnnnwwwwwwwmwwhmjwwwwwwwww..",
    ".wwwwwwkgjjknnnkwwwwwwmwkhhjwwwwwwwwwm.",
    "mwwwwwwgkgghndddkwwwwknnhhhgjwwwwwwwwwm",
    ".mwwwwkgkgggnkodnnnnnnnnhjgggwwwwwwwww.",
    ".sswwwjgjgghjkoknnnnddnjgggggjwwwwwwww.",
    "..sswwshhhhhnkknnnnnwojggggjhwwwwwwwwwm",
    "..swwswhhhhjnnddnmnnokjggggjhwwwwwwwwwm",
    "...ssssjkhjmnnrrrrdnknjgggjhkwwwwwwwww.",
    "...mssssssnnkwwdmsrnnnjgghhkwwwwwwwww..",
    ".mssssssssknswwwwwmtsksskhkwwwwwwwww...",
    "..ssssssssskkswwwwwwwdssssswwwwwwwww...",
    "....ssssssssdkwwwwwwwddsssssswwwwww....",
    "...mssssssssdnkknkkkknnssssssswwww.....",
    "....sssssssdnnnnnnnndssssssssssss......",
    "....msssssdnnnnnnnnkssssssssssssm......",
    ".....ssssdmmnnnnnnndsssssssssssssm.....",
    "......mmmkmmmnnnnnnksssssssssss.s......",
    ".........mmmmmmmmmmkssssswsssss........",
    "........mmdd.mmmmmdkssssssssss.........",
    "................mmm.ssssssssss.........",
    ".................m..msssssss...........",
    "......................ssss............."
  ],
  brinca: [
    "..............mm...tttt.............",
    ".............tws..twwwwt............",
    "............twwwtwwwwwwwtt..........",
    ".........mmmtwwwwwwwwwwwwwt.........",
    ".......mwwwwmwwwwwwwwwwwwwwt........",
    ".....twwwwwwwwwwwwwwwwwwwwwtmwm.....",
    ".....twwwwwwwwwwwwwwwwwwwwwwmwm.....",
    "....twwwwwwwwwwwwwwwwwwwwwwwww......",
    "....wwwwwwwwwwwwwwwwwwwwwwwwwwmm....",
    "...mwwwwwwwwwwwwwwwwwwwwwwwwwwwww...",
    "...mwwwwwwwwwwwwwwwwwwwwwwwwwwwwww..",
    "...mwwwwwwwwwwwwwwwwwtkwwwwwwwwwwwm.",
    "....wwwwwwwwwwwwwwwwwwwmwwwwwwwwwwm.",
    "....mwwwwwwwwwwwwwwwwwwwkwwwwwwwwww.",
    "....swwwwmwwwwwwwwwwwwwwkwwwwwwwwwwm",
    "...wwwwwwmwwwwwwwwwwwwwwwwwwwwwwwww.",
    "..twwwwwwwwtwwwwwwwwwwwkhjwwwwwwwww.",
    ".twwwwwwwwwmwmwwwwwwwmkhhhhwwwwwwww.",
    ".wwwwwwwwwhhkkwwwwwwwknhhggjwwwwwww.",
    ".wwwwwwwwhhhkkwwwwwwknnhjjggjwwwwww.",
    ".wwwwwwwjhhhnnkwwwwknnnhgggghwwwwww.",
    "mwwwwwwwjggdnndnkknnodjgggghhwwwwww.",
    "mwwwwwwwgjjjjdodnnnnoojgggjhhwwwww..",
    "mwwwwwwkgkggjkoknnnnmojggghhkwwwws..",
    "mwwwwwwkgkgghjknnnnddnnjghhksssssm..",
    ".wwwwwwkhhgghjndddrrknnskkssssssssm.",
    ".swwwwwwhhhhjnnmdrsrdsdsssssssssssm.",
    ".mswwwwsshhhssmwwwwswwwddssssssssss.",
    "..sssswsssssssmwwwwwwwwnndsssssss...",
    "...ssssssssssskkwwwtwkdnmssssswss...",
    ".....ssssssssnnnkkknnnksssssswsss...",
    ".....mssssssskkdnnnnnnkssssssssss...",
    "....mssssssssssnnnnnnnnsssssssss....",
    "....msksssssssdnnnnnnnnksssssss.....",
    "......msssssssdmnnnnnmmksssssss.....",
    ".......sssssssmmmmmmmmmksssssss.....",
    "........ssssssmmmmmmmmmmmssss.......",
    ".........mssm.mmd....dmm............"
  ]
};
const COLORES_WHIMSICOTT = { w: "#f4ecdc", s: "#d8c8a0", t: "#ac945a", n: "#946a41", m: "#6a5a41", d: "#523929", k: "#101010", g: "#52a44a", h: "#417b41", j: "#184a18", o: "#cf7906", r: "#ac4a62" };
const FRILLISH_MACHO = {
  a: [
    ".................................",
    ".................................",
    ".................................",
    ".................................",
    "...............cc................",
    "...............wwc...............",
    "...............wwc...............",
    "..............bwwc...............",
    "............bwwwwwwc.............",
    "...........bbbwwbwwwc............",
    "...........aabwbaabwb............",
    "..........bawabaaaabac...........",
    "..........aaaaaaaaaaaa...........",
    "..........aocaaaccaaaa...........",
    "..........akkaaawkaaaa...........",
    "...........aaaaakaaabb...........",
    "...........bbbcabbbbb............",
    ".............bbbbbb..............",
    "..........wbwwwwwwwb.............",
    "..........wwwwwwwwwww............",
    "..........cggggwcggwg............",
    ".............ggwbbg..............",
    "............cbckbbb..............",
    "...bbaaacccbb.bbbcaac..cab.......",
    "..caaaaaaaab..aaaa..aaaaaaaac....",
    ".cwccaaaacc..aaaaac..aaaaaaaaa...",
    "..wwgccggg...aaaaaa...gcgcbaaa...",
    "....ggg....caaakaaaa...gg.wwww...",
    ".........cwwaaabaaacwc...........",
    "........wwwcabkbkbaawww..........",
    ".......gwwwbbb.bgbbacwww.........",
    "......ggccbbb..bcgbbbcwww........",
    "......cbbbbb....bggbbbbcgg.......",
    ".....bbbb........ccgk.bbbc.......",
    ".....b............cbb...bb.......",
    "....................c....b.......",
    "................................."
  ],
  b: [
    ".................................",
    ".................................",
    ".................................",
    ".................................",
    ".................................",
    ".................................",
    ".................................",
    ".................................",
    ".................................",
    "...............c.................",
    "...............www...............",
    "...............www...............",
    "..............bwww...............",
    "............bwwwwwwc.............",
    "...........bbbwwwwwwg............",
    "...........babwwaaawbc...........",
    "..........baaabaaaaaaac..........",
    "..........aocaaaaaaaaac..........",
    "..........aobaaaocaaaac..........",
    "..........akbaaawkaaaa...........",
    "...........bakoaaaaabb...........",
    "............bbbbbbbbb............",
    "..........wwkkbbwkbkb............",
    "...abba...cggbgwwbwwc............",
    ".caaaaaacccgcggwbggc....caaaac...",
    "cwwcaaaaaabb..kw....aaaaaaaaaaa..",
    ".cwgcaaaacc...cbb.....aaacbaaaa..",
    "...ggggcg....aabbc.....gcggwwwww.",
    ".............aaaaaac...gggg.wwwwc",
    ".........cwbaaacaaaaccc..........",
    ".....cwwwwwaaa.ckaaaawwwww.......",
    "....cggwwcabbb.cbkbaaacwwwgg.....",
    "...cccbbbbbbb...bcgbbbbbbbbb.....",
    "..bbbbbbbbb......bbgcb..b..bb....",
    "...................cbc...........",
    "....................c............",
    "................................."
  ],
  c: [
    ".................................",
    ".................................",
    ".................................",
    ".................................",
    "...............cc................",
    "...............wwc...............",
    "...............wwc...............",
    "..............bwwc...............",
    "............bwwwwwwc.............",
    "...........bbbwwbwwwc............",
    "...........aabwbaabwb............",
    "..........bawabaaaabac...........",
    "..........aaaaaaaaaaaa...........",
    "..........aocaaaccaaaa...........",
    "..........akkaaawkaaaa...........",
    "...........aaaaakaaabb...........",
    "...........bbbcabbbbb............",
    ".............bbbbbb..............",
    "..........wbwwwwwwwb.............",
    "..........wwwwwwwwwww............",
    "..........cggggwcggwg............",
    ".............ggwkkg..............",
    "............cbckbb...............",
    "...bbaaacccbb.cbbbb..............",
    "..caaaaaaaab..bbbaaac..cab.......",
    ".cwccaaaacc...aaaaa.aaaaaaaac....",
    "..wwgccggg...aaaaaa..aaaaaaaaa...",
    "....ggg......aakaaaa..ccgcaaaa...",
    "..........cwaaakaaaac..gg.wwww...",
    "........cwwwaakbkbaacww.......c..",
    ".......cwwwcbb.bgkbaawww.........",
    "......cggwcbbb.bggbbacwww........",
    "......gcbbbbb...bggbbbbcgg.......",
    "......bbbbb.....bbggkbbbbg.......",
    ".....bb..........cccbc.bbbb......",
    "...................bb....bb......",
    "................................."
  ],
  d: [
    "...............cc................",
    "...............wwc...............",
    "...............wwc...............",
    "..............bwwc...............",
    "............bwwwwwwc.............",
    "...........bbbwwbwwwc............",
    "..........baabwaaaawb............",
    "..........baaabaaaabaa...........",
    "..........abaaaaaaaaaa...........",
    "..........aocaaaocaaaa...........",
    "..........akkaaawkaaab...........",
    "...........bakaakaaabb...........",
    "............bbcbbbbbb............",
    ".............bbbkbbkw............",
    "..........wwwwwwwkwwcc...........",
    "..........bwggwgwggg.............",
    "...........gggggbkc..............",
    ".............cckbbc..............",
    ".......c..cccbbbbbbc.............",
    "....bbaaaaabbkaaaac.acccab.......",
    "...aaaaaaacc.aaaaaa..aaaaaaac....",
    "..bwcaaaaggcaaacaaaakkaaaaaaaa...",
    "..cwwgccccwwaa...aaaakgggcaaaa...",
    "...c..ggwwwcaa..bbaaawwgkkwwww...",
    "......cwwwwaab..ckbaacwww....c...",
    ".....gggcbbbb...cckbaagwwgg......",
    ".....cbbbbbb.....bbkbbbbccg......",
    "....bbbbb........cbckkbbbbbb.....",
    "....b..............ccccc.bbb.....",
    "......................bb...b.....",
    ".................................",
    ".................................",
    ".................................",
    ".................................",
    ".................................",
    ".................................",
    "................................."
  ]
};
const COLORES_FRILLISH_MACHO = { a: "#83d5ff", b: "#5aa4c5", c: "#395a6a", w: "#d5e6ff", g: "#b4c5e6", k: "#101010", o: "#3962c5", r: "#de2910" };
const FRILLISH_HEMBRA = {
  a: [
    ".................................",
    ".................................",
    ".................................",
    ".................................",
    "...............c.c...............",
    "...............gwk...............",
    "..............cwww...............",
    "............bwwwwww..............",
    "...........bwgwwwwwwc............",
    "..........bbabwwbbwba............",
    "..........aawabaaaaaac...........",
    ".........caaaaaaaaaaaa...........",
    ".........carcaaacaaaaac..........",
    ".........cbrbaaarkaaaac..........",
    "..........akbaaarkaaab...........",
    "...........bbkraaabbb............",
    "............bbbbbbbb.............",
    "...............kck...............",
    "............bbgggcc..............",
    "............wwwwwwww.............",
    ".............kwwwwww.............",
    ".............bkwkb...............",
    "...........cbbcbbkbc.............",
    "....baabbcaa..bbbc.aaccaaab......",
    "...aaaaaaac...awaa...aaaaaaaa....",
    "..wwaacgcg...abwbac...gaacaaawb..",
    ".cwwwgggg....awkwbac...gggwwwww..",
    "...........cawwkwwaac.....gw.....",
    "..........cbwwwbwwwaac...........",
    "........cwwwwgkbkwwwbwwc.........",
    ".......gwwwwggcbbggwwwwwc........",
    "......ggggggg..bbbgggwgggg.......",
    ".....ggggggg...cbbbgggggggg......",
    ".....ggggg......ccbkkgggggg......",
    ".....g..g.........cbb.ggggg......",
    "...................cc....gg......",
    "................................."
  ],
  b: [
    ".................................",
    ".................................",
    ".................................",
    ".................................",
    ".................................",
    ".................................",
    ".................................",
    ".................................",
    ".................................",
    "..............cc..c..............",
    "..............wcwwk..............",
    "..............cwwww..............",
    ".............bwwwww..............",
    "...........bwwwwwwwwc............",
    "...........babwwbbwwbc...........",
    "..........baaabbaaaaaa...........",
    ".........caaaaaaaaaaaaa..........",
    ".........carcaaacaaaaaa..........",
    ".........cbrkaaagkaaaaa..........",
    "..........baaaaarkaaab...........",
    "...........bbkraaaabbb...........",
    "............bbbbbbbb.............",
    "............wwkkgwk..............",
    "...bbbb.....wwwwwwww.....bb......",
    "..caaaabc.cbk.wwwkwwbc.cbaaaaa...",
    "bwwaaaaaaaa....kkc...aaaaaaaaawb.",
    ".wwwcggcc.....bbbc.....gaacwcwww.",
    "....gg.g.....abbaaa....gggggww...",
    "............abwwbbac.....ggggg...",
    "..........cawwwbwwbaaac..........",
    ".....c.wwbwwww.bcwwwbawwwc.......",
    "....gggwwwwwg..cbkgwwwwwwgggg....",
    "..gggggggggg....bbkgggggggggg....",
    "..gggggg.g......bbbbkg.ggcgggg...",
    ".....gg............bbc..g........",
    "....................c............",
    "................................."
  ],
  c: [
    ".................................",
    ".................................",
    ".................................",
    ".................................",
    "...............c.c...............",
    "...............gwk...............",
    "..............cwww...............",
    "............bwwwwww..............",
    "...........bwgwwwwwwc............",
    "..........bbabwwbbwba............",
    "..........aawabaaaaaac...........",
    ".........caaaaaaaaaaaa...........",
    ".........carcaaacaaaaac..........",
    ".........cbrbaaarkaaaac..........",
    "..........akbaaarkaaab...........",
    "...........bbkraaabbb............",
    "............bbbbbbbb.............",
    "...............kck...............",
    "............bbgggcc..............",
    "............wwwwwwww.............",
    ".............kwwwwww.............",
    ".............bkwkk...............",
    "...........cbbcbbb...............",
    "....baabbcaa..bbbbbc.............",
    "...aaaaaaac...bbaakaaccbaab......",
    "..wwaacgcg....bwbaak.aaaaaaaa....",
    ".cwwwgggg....awwwbac..gaaaaaawb..",
    "............abwkwwaac..gggwwwww..",
    "...........abwwkwwwaac.g..gw.....",
    ".........cwwwwkbgwwwbac..........",
    ".......cwwwwwg.bkggwwwwwc........",
    "......cggggggg.bbbggwwwwwg.......",
    "......gggggg...cbbbgggggggg......",
    ".....ggggg......bbbkggggggg......",
    ".....g.gg.........cbbkggggg......",
    "...................bbcgg.ggg.....",
    "................................."
  ],
  d: [
    "..............cc.c...............",
    "..............wcwk...............",
    "..............wwww...............",
    "............bwwwwwwc.............",
    "...........bwbwwwwwwc............",
    "..........baabwwaabbac...........",
    "..........aaaaaaaaaaaa...........",
    ".........caaaaaaaaaaaac..........",
    ".........carcaaacaaaaac..........",
    ".........cbrkaaagkaaaac..........",
    "..........baaaaarkaaab...........",
    "...........bbkraaabbb............",
    "............bbbbbbbb.............",
    "............bbkkgkkg.............",
    "............wwwwwwww.............",
    "............cwwwwkww.............",
    "..............kwwb...............",
    "............cbcbbbbc.............",
    "......b..cccbkbbbakacc..b........",
    "....baaaaaaa..awbaak.aaaaaab.....",
    "...caaaaacgk.awbwaac..aaaaaaab...",
    "...wcacgggkkawwcwwaaacgaaccaww...",
    "..bwwwggkcaawwkckwwaaakgggwwwwb..",
    ".......kwwwwww..bgwwbawwkkg......",
    "......cwwwwwwg..bkgwwwwwwc.......",
    ".....gggggggg...bbggwwwwgggg.....",
    "....ggggggg......bbbgggggggg.....",
    "....g.ggg........cbb.ggggggg.....",
    "......gg..........c..bbgggggg....",
    "......................bgg..g.....",
    ".................................",
    ".................................",
    ".................................",
    ".................................",
    ".................................",
    ".................................",
    "................................."
  ]
};
const COLORES_FRILLISH_HEMBRA = { a: "#ffb5d6", b: "#bd84a5", c: "#7b3a52", w: "#ffdee6", g: "#d6b5bd", k: "#101010", r: "#ad3142" };
const UNOWN = {
  l: [
    "bbk...........",
    "blakkblakk....",
    "kaaawlaaaab...",
    ".kawlbwwkaab..",
    ".kwlbwwwwkaak.",
    ".awawwbkwwkab.",
    ".aaawwkkwwkab.",
    ".kaawwkkwwaak.",
    ".kaabwwwwbabk.",
    "..kaaakkalbk..",
    "...kkaaalkk...",
    ".....kbbk.....",
    "......la......",
    "......wa......",
    "......wa......",
    "......lakkblb.",
    "......kaaalabk",
    ".......kkkkkkk"
  ],
  o: [
    "........bbkk........",
    "......baaaaaak......",
    "....blaakbbkaaak....",
    "...bllbk....kbaak...",
    "..bwlk..bbbk..kaak..",
    ".bwlk..baaaak..kaak.",
    ".alb..awlaaaab..bab.",
    "blak.bwlbbkkaak.kaak",
    "bab.balbwwwwkabk.aak",
    "bab.baabwwkwwabk.kak",
    "bab.baakwkkwwabk.bak",
    "kab.baakwwwwkabk.aak",
    "kaak.kaakwwklak.baak",
    ".aab..baaallab..aab.",
    ".kaak..kbbbbk..baak.",
    "..kaak..kbbk..baak..",
    "...kaabk.ab.kalak...",
    "....kaaaaabaaaak....",
    ".....kbaaaaaabk.....",
    "........kkkk........"
  ],
  c: [
    "......bbkkkk......",
    "....ballaaaabk....",
    "...bwlbkkkkbaak...",
    "..awk..bbbk..aab..",
    ".kwbbkawlaakk.kab.",
    ".awkbwwlaaaabk.kak",
    "blk.awlbwwkaak.kak",
    "klkbaabwwwwkaakkak",
    "kakbaawwwkwwaakabk",
    "kakkaawwkkwwaakkkk",
    "kakkaaawwwwkaak...",
    "kak.kaaakkalak....",
    ".aak.baaalaab.....",
    ".kaak.kbbbbk......",
    "..kaakk...........",
    "...kkalkkk........",
    ".....kbawb........",
    ".......klb........",
    "........ab........",
    "........kk........"
  ],
  k: [
    ".....bb..........",
    ".....bb..........",
    ".....wb..........",
    ".....lb..........",
    ".....abk.........",
    "...baaabk......k.",
    "..bawlaaab....kak",
    ".bwwabkaaab..klak",
    "bawabwwwbaakkaak.",
    "bwabwwkwwaabbak..",
    "baawwwkwwkabbk...",
    "kaawwkkwwkabbk...",
    "kaakwwwwkaakbak..",
    ".baaakkklabkkalk.",
    "..baaallabk..kaak",
    "..kkbbbbkk....kbk",
    "....kkbk.......k.",
    ".....kb..........",
    ".....kb..........",
    ".....kk.........."
  ],
  e: [
    "..........bbkkkk..",
    ".........blbbbbbk.",
    "........baakkkkk..",
    "........kab.......",
    "........kabk......",
    "......bwwaab......",
    ".....bwlaaaabk....",
    "....bwaawwkbab....",
    "....blawwwwwaak...",
    "bwlaaabwkkkwkaallk",
    "bbbbbakwkkkwkabbbk",
    "....kakwwwwwaak...",
    "....kaakwwwbab....",
    ".....kaaaaaabk....",
    "......kaaaab......",
    "........kabk......",
    "........kab.......",
    "........kabkkkkk..",
    ".........kaaawwbk.",
    "..........kkkkkk.."
  ]
};
const COLORES_UNOWN = { k: "#17141c", a: "#6a6674", b: "#403c4a", w: "#ffffff", l: "#a8a4b4" };

const KECLEON = {
  quieto: [
    "....................aa........................",
    "............bc...bc.ada....eea................",
    "............bfc..bgcadha.eedhc................",
    "........abb.bfgc.bgadhhhaddhhc................",
    "........ahfbbgggcggadhhhhhhhaa................",
    ".........ahfffgggggadhgbhhhhceeee.............",
    ".........adhgggggggadhgfbhhhhdddc.............",
    "..........adggggggadhhgffbhhhhhhc.............",
    "..........addgggggadhhgfffbhhhhc..............",
    "...........adhggbbadhgffffbhhecaaac...........",
    "...........addbgfiddhgfffffbeeehhhc...........",
    "...........adajjjiddhgfffffbeeeeec............",
    "..........adahjiiiddhjjfffffbeeec.............",
    ".........addhiiiiddddddhjfffbeeeec............",
    ".........adhiiiddddddhhdhjffbeeeeec...........",
    "........addiiddddiddhjjjhhfffbeecc............",
    "........addddddiiidhigcgjheffbec..............",
    ".......adddddiiiiidhjckcjheffbc...............",
    ".......adddjjiiiijdhjckcfheffc................",
    ".......addijjjjjjjhdhfcgfheffc................",
    "......adddddhijjjjjhdhfffhefc.................",
    "......caaaaadddddijjhhhhheffc.................",
    "......ceeeeeaaaaahhhjfeeeffc..................",
    ".......ccgggeeeeeaaahhffffgc..................",
    ".........ccggggggeeeaaefggc...................",
    "...........cccggggggeeggbc....................",
    "..............cccggggggbc.....................",
    "..............bgggggggggbb....................",
    ".............bfgbggbgggggc....................",
    ".cabbbbg....bjjfbfbgggggggc...................",
    "adajjjjfgbbbjjfbfbjfggggggc...................",
    "ccddajjjjjjjjfbbbjjjgggbglgc......gggggg......",
    "..cccfjbbbbbbbfjjjjffgcggllc....ggjjjjjjbb....",
    ".....baafjjjjjjjjjffbclgllllc..gjjjjjjjjjjb...",
    ".....chdaafjjjjjfffcblllllllc.bjjjggggjjjjjb..",
    "......chcccbffffbcclllllllgllcjjggffffbbjjjjb.",
    ".......c....bccclllllglllggglcjgffffffffbjjfb.",
    "..............bmlmllggglgbcaggcgfffbbgffbffffb",
    "..............bmgmllggcbcdedagcfffggfgbffbfffb",
    "..............bmffmfggcdedadcggcffbfffbffbfffb",
    "..............bgffffffgcdaaacggcffgbffbffbfffb",
    ".............bfgffffffbgcaaacggcbffffbfffbfffc",
    ".............cfffgfffgbggbaacggcgbbbbfffbffffc",
    ".............cffffbggggbggccggcbggggggfgbfffc.",
    ".............cffffgbccggcggggbcgbbggggbbgfffc.",
    "..............cffggggbccccbbccggggbbbbggggfc..",
    "..............bgggggggc...ccggggggggggggggc...",
    "...............bcgggggc.....cgggggggggggcc....",
    ".................cggggc......cccgggggccc......",
    "...............ccbgggc..........ccccc.........",
    "..............caabgggc........................",
    "..............cadabbc.........................",
    "...............cdcdc..........................",
    "................c.c..........................."
  ],
  baja: [
    "...............aa.......................",
    ".......bc...bc.ada....eea...............",
    ".......bfc..bgcadha.eedhc...............",
    "...abb.bfgc.bgadhhhaddhhc...............",
    "...ahfbbgggcggadhhhhhhhaa...............",
    "....ahfffgggggadhgbhhhhceeee............",
    "....adhgggggggadhgfbhhhhdddc............",
    ".....adggggggadhhgffbhhhhhhc............",
    ".....addgggggadhhgfffbhhhhc.............",
    "......adhggbbadhgffffbhhecaaac..........",
    "......addbgfiddhgfffffbeeehhhc..........",
    "......adajjjiddhgfffffbeeeeec...........",
    ".....adahjiiiddhjjfffffbeeec............",
    "....addhiiiiddddddhjfffbeeeec...........",
    "....adhiiiddddddhhdhjffbeeeeec..........",
    "...addiiddddiddhjjjhhfffbeecc...........",
    "...addddddiiidhigcgjheffbec.............",
    "..adddddiiiiidhjckcjheffbc..............",
    "..adddjjiiiijdhjckcfheffc...............",
    "..addijjjjjjjhdhfcgfheffc...............",
    ".adddddhijjjjjhdhfffhefc................",
    ".caaaaadddddijjhhhhheffc................",
    ".ceeeeeaaaaahhhjfeeeffc.................",
    "..ccgggeeeeeaaahhffffgc.................",
    "....ccggggggeeeaaefggc..................",
    "......cccggggggeeggbc...................",
    ".........cccggggggbc....................",
    "..........bggggggggbb...................",
    ".........jfbggggggggc...................",
    ".........bjbfggggggggc..................",
    "........bjbfffgggggggc..................",
    ".......bjjbffjgggggblgc.................",
    "....bggjjjbfbbjjggcgllc.................",
    "..bbjjjjjjbjjjjffggllllc................",
    ".bjjjjjjjbbfjjffbbcllllc.....ggggg......",
    "cajaafjbbbjjjfbccblllgllc.bgjjjjjjggg...",
    "dddcccbbjjjjffffglllggglcbjjjjjjjjjjb...",
    "ccc.bbfjfjfffcccgglggggggcjjggggggjjjb..",
    "....aaaacbmbcllggggggbcagcgffffffgjjjjb.",
    "...bhdcc.bmffmfgggcbcdedacffffffffbbjjjb",
    ".....ch.bbgffffffgcdedadcgcffgbbgffbjjj.",
    "......c.cfgffffffggcdaaacgcfbggfgffbjjfb",
    "........cfffgfffgbggcaaacgcfgffffbffffff",
    "........cffffbgggbggbaacggcffbffbffbfffb",
    ".........cffggbccgbggccggcbbbffbbffbfffb",
    ".........bggggggbcccggggbcgggbbffffbfffb",
    "..........bcgggggc.ccbbccbbggggffbffffb.",
    "............cggggc..cccgggbbgggfgbffffc.",
    "..........ccbgggc....gggggggbbbgbgfffcc.",
    ".........caabgggc....cccggggggggggffc...",
    ".........cadabbc........cgggggggggcc....",
    "..........cdcdc.........ccccgccgccc.....",
    "...........c.c.............c..c........."
  ],
  lengua: [
    "...............bc......aa......................",
    "...........ab..bfc..bc.ada.....................",
    "...........ahb.bfgc.bgcadh....ee...............",
    "............afbbggg.bgadhha.eedha..............",
    "............ahfffggcggadhhhaddhhc..............",
    ".............dhgggggggadhhhhhhhac..............",
    ".............adgggggggadhgbhhhhca..............",
    ".............ddgggggadhhgfbhhhheeee............",
    ".............adhggbgadhhgffbhhhdddc............",
    ".............addbgbbadhggfffbhhhhhc............",
    ".............adajjfiddhgffffbhhhhc.............",
    "...........aadahjijiddhgfffffbeecaaac..........",
    "...........addhiiiiiddhjjffffbeeehhhc..........",
    ".........addhiiiddddddddfffffbeeeec............",
    ".........addiiddddddddhhhjfffbeeec.............",
    "........adddddddiiiddhjjdhjffbeeeec............",
    "........adddddiiiiidhigcjhhfffeeeeec...........",
    "........adddjjiiiiidhjckgjheffbeecc............",
    ".......adddjjjjjjjdhjckcjheeffbec..............",
    "......caaaadhijjjjhdhfccfheffbc................",
    "...........adddddjjhdhfgfheffc.................",
    "...........eaaaaaijjhhhffhefcc.................",
    "..........ccllmmmhhhjfehheffc..................",
    "..c......ccllmmmmaaahhfeeffc...................",
    ".adabbbbcaaalmmmleeaaaefffgc...................",
    "ccdjjjjfceeemmmleggeegfggc.....................",
    "..cdajjjgccgmmlggggggggbc......................",
    "...ccfjjjjjcmllcggcggggcc......................",
    ".....cbabbbbblfbbbbbgggbbb.....................",
    ".....chdfjjjjbfjjjjggggggc..........gg.........",
    "......chaafjjjjjjjjgggggggc......gggjjjbbb.....",
    ".......ccccbjjjjfjfgggggggc....ggjjjjjjjjjb....",
    "............ffffbfffgcbgglgc...jjjjjgjjjjjjb...",
    "............cccffcbbcclggllc..gjjgggfbbjjjfb...",
    "...............ccfbffllgllllc.bjggffffffbffffb.",
    "..............blglllglllllllcbjjfffffgffbbfffb.",
    "..............blllllllllllgllcjgfffbbgbffbfffb.",
    "..............bllllllglllggglcggffggffbffbfffb.",
    "..............bmlmllggglggggggcfffbfffbffbfffc.",
    "..............bmgmllggggggggggcbfffgbfbfffffffc",
    "..............bmffmfgggggggggggcbbfffbfffbfffc.",
    "..............bgffffffgggggggggcggbbbggfgbfffc.",
    ".............bfgffffffbgggbcaggcgggggggbbggfc..",
    ".............cfffgfffgbcbcdedagcbgbbggbbggggc..",
    ".............cffffbggggcdedadccgggggbbgggggc...",
    ".............cffffgbccggccaaaccgggggggggggc....",
    "..............cffggggbccccbaacgggggggggccc.....",
    "..............bgggggggc...ccc.cgggggggc........",
    "...............bcgggggc.........cc.cccc........",
    "...............ccbgggcc........................",
    "..............caabgggc.........................",
    "..............cadabbc..........................",
    "...............cdcdc...........................",
    "................c.c............................"
  ],
  grita: [
    "...............bc......aa.....................",
    "..........a...bfc..bc.ada.....................",
    "..........abb.bfgc.bgcadha...eea..............",
    "...........hfbbggg.bgadhhh.eedhc..............",
    "...........ahfffggcggadhhhaddhhc..............",
    "...........adhgggggggadhgbhhhhaa..............",
    "............adgggggggadhgfhhhhcee.............",
    "............addgggggadhhgfbhhhhddee...........",
    ".............adhggggadhhgffbhhhhhdc...........",
    "............addbgbbadhgffffbhhhhcc............",
    "............adajjfiddhgffffbhheca.............",
    "...........adahjijiddhgfffffbeeehaac..........",
    "..........addhiiiiiddhjjffffbeeeehhc..........",
    ".........aadhiiididdddddhffffbeeeec...........",
    ".........addiiddddddddhhdjfffbeeec............",
    "........aaddddddididdhjjjhjffbeeeec...........",
    ".......adddddiiiiidhigcghhfffbeeeec...........",
    ".......adddjjiiiiidhjckcjheffbeccc............",
    "......adddijjjjjijdhjckcjheffbc...............",
    "......caadddhijjjjhdhfcgfheffc................",
    ".........aaaddddjjjhdhfffheffc................",
    "..........ceaaaadijjhhhhfhefc.................",
    "..........llllllahhhjfeeheffc.................",
    ".........caaaalaaaaahhfefffc..................",
    "........caeeeeaeeeeaaefffgc...................",
    "........cecgggeggggeeggggc....................",
    ".cabbb...c.ccggcggggggbbc.....................",
    "adajjjbg.....ccccccggggcc.....................",
    "ccddajjfgbbbbjgggggbgggbbb....................",
    "..cccfjbbbbjjjbbbbbggggggc....................",
    ".....baafjjbbbfjbjjfggggggc......ggggggbb.....",
    ".....chdaafjjjjjjjjgggggggc......jjjjjjjjb....",
    "......chcccjjjjjjjffggbgglgc...ggjjjjjjjjjb...",
    ".......c.ccbfffffffbcclggllc..gjjjgggjjjjjjb..",
    "............bcccbccffllgllllcbjjjgfffbbbjjfb..",
    "..............blclllglllllllcbjjggffffffbffffb",
    "..............blllllllllllgllcjgfffbbgfffbfffb",
    "..............bllllllglllggglcggfffgfgbffbfffb",
    "..............bmlmllggglggggggcfffbfffbffbfffb",
    "..............bmgmllggggggggggcfffgbffbffbfffc",
    "..............bmffmfggggggggggcgbfffffbffbffff",
    "..............bgffffffgggggggggcgbfbbbfffbfffc",
    ".............bfgffffffggggbcaggcggbggggfggfffc",
    ".............cfffgfffgbcbcdedagcbggggggbbggfc.",
    ".............cffffbgggbcdedadcgcgbbbbbbggggc..",
    ".............cffffgbccgbcdaaaccggggggggggcc...",
    "..............cffggggbccccaaaccggggggggggc....",
    "..............bgggggggc..cbaaccggggggggcc.....",
    "...............bcgggggc...ccc..cccgcccc.......",
    ".................cggggc...........cc..........",
    "...............ccbgggc........................",
    "..............caabgggc........................",
    "..............cadabbc.........................",
    "...............cdcdc..........................",
    "................c.c..........................."
  ]
};
const COLORES_KECLEON = { a: "#8c7b5a", b: "#42635a", c: "#1e4e3a", d: "#f7ef7b", e: "#bda552", f: "#5abd73", g: "#5a9473", h: "#dec65a", i: "#afea92", j: "#7bd684", k: "#ffffff", l: "#a14181", m: "#d663ad" };
const COTTONEE = {
  vuela: [
    "...........abbbccc.............",
    "..........baaaaaaac............",
    "........bbbaaaaaaaade..........",
    "......ababaaaaaababaacdff......",
    "bd...dgdaabaaaaaadaaaaehhdf....",
    "dhdbdggacbbaaaaaacccccachhdddee",
    "dhhhdeggagcaaaaacbagggggdhhhhhe",
    "ehhhhhddabbcbbbdbagcbbcdhhhhhhe",
    "ehdhhhhbbbbggggbbbgcdhhhhhhhhe.",
    ".ebhhhhbchcggggchcggehhhhhhhe..",
    "...dhhdcacggbbggcgbbceddhdde...",
    ".....dcabbbbaabbbbaaabd.e......",
    ".....ecbbabaaaabaabbbbb........",
    "......eccbbaaabbbbcdde.........",
    ".......ecbcbbbbbcbbe...........",
    "........ddcddddcedd............"
  ]
};
const COLORES_COTTONEE = { a: "#dbe4ea", b: "#aab8a9", c: "#7c8a81", d: "#4d714f", e: "#253424", f: "#81f581", g: "#fcfdfe", h: "#57a147" };
const PICHU = {
  quieto: [
    "....aa....................",
    "...abba...................",
    "...abbba..................",
    "..abbbba..................",
    "..abbbbba.................",
    ".abbcbcba.................",
    ".abbdbdbba............aaaa",
    ".abbdddcba.........aaabbba",
    "abbcddddbba......aabbbbbba",
    "abbdddddbba....aabbbbbbbba",
    "abbdddddcba...abbbbbddbbba",
    "abcdddddda....abbdeeebdba.",
    ".aaddddda.....adeeeeeedba.",
    "...aacccffff..aeeeeeeebba.",
    "...ccgggeeeeffaeeeeeedba..",
    "..fegggggeeeeeheeeeeebba..",
    ".feeegggeeeeeeeeeeeedbba..",
    ".hijeeeeeeeeeeeeeeeebba...",
    "hakieeeeeehheeeehaaaaa....",
    "aaifeeeeeakifeeeda........",
    "ajaeceeeeaifieedda........",
    "aleeeeeeejiidlldda........",
    ".alefmmfeeddlllla.........",
    ".aleenmneeeelllla.........",
    "..adeeceeeeddllh..........",
    ".hdaadeeeddddhhahh........",
    ".heedhaaaaaaaadefga.......",
    "..hdddababaahdddeea.......",
    "...hhdbdbdbhddddaa........",
    ".....hbdeeebddha..ii......",
    ".....heeeeeeeddh.iibi.....",
    ".....heeeeeeeddhiiiibi....",
    "......heeeeeddhii.iiibi...",
    ".....hdhhdddhhdh..iiii....",
    "....heeddaaaddedh..ii.....",
    ".....aaaa...aaeeh.........",
    "..............aa.........."
  ],
  salta: [
    "....aa....................",
    "...abba...................",
    "...abbba..................",
    "..abbbba..................",
    "..abbbbba.................",
    ".abbcbcba.................",
    ".abbdbdbba............aaaa",
    ".abbdddcba.........aaabbba",
    "abbcddddbba......aabbbbbba",
    "abbdddddbba....aabbbbbbbba",
    "abbdddddcba...abbbbbddbbba",
    "abcdddddda....abbdeeebdba.",
    ".aaddddda.....adeeeeeedba.",
    "...aacccffff..aeeeeeeebba.",
    "...ccgggeeeeffaeeeeeedba..",
    "..fegggggeeeeeheeeeeebba..",
    ".feeegggeeeeeeeeeeeedbba..",
    ".hijeeeeeeeeeeeeeeeebba...",
    "hakieeeeeehheeeehaaaaa....",
    "aaifeeeeeakifeeeda........",
    "ajaeceeeeaifieedda........",
    "aleeeeeeejiidlldda........",
    ".alefmmfeeddlllla.........",
    ".aleenmneeeelllla.........",
    "..adeeceeeeddllh..........",
    ".hdaadeeeddddhhahh........",
    ".heedhaaaaaaaadefga.......",
    "..hdddababaahdddeea.......",
    "...hhdbdbdbhddddaabii.....",
    ".....hbdeeebddhaiiibbi....",
    ".....heeeeeeeddhiiiiii....",
    ".....heeeeeeeddhi.iii.....",
    "......heeeeeddh....ii.....",
    ".....hhhhdddhhdh..........",
    "......dddaaaded...........",
    "......eeaa..aeeh..........",
    ".....h.a....aaah.........."
  ]
};
const COLORES_PICHU = { a: "#4a3428", b: "#524242", c: "#a57b08", d: "#c6ad10", e: "#f7e752", f: "#845a29", g: "#f7ef94", h: "#634a10", i: "#4a3428", j: "#948c7b", k: "#efe7ce", l: "#e77b94", m: "#8c2121", n: "#bd2929" };
const RAIKOU = {
  cristal: [
    "...................abbb..............",
    ".......caca.......bbbbbd.............",
    "......caaaae......bbbbbd.............",
    "..dfecedgfge.....abbbbbg.............",
    "..gfggeggffg....bbbbbbbbg............",
    "..egfdgggddfa..abbddbgbbd............",
    "..edggggeecaa..adbbbgdggg............",
    "ggfgggeghgcaadbbbbbbbdgdg.....af.....",
    ".ffdgegddadaadbbbbbbbbbdb.....aaa....",
    ".gfafaaafdaacgdbbbbbbbdbbg....adf....",
    ".ffgdfafgacffijggdbbbbdbbg....cdfd...",
    ".eddfcgdefffghkjjkggbbbdbb....fdad...",
    "..fdedddggiihkkkggjgegddgc....fe.f..g",
    "..adkhfdachhhkkkjgkkggijiaf...fe.defd",
    "....khcdaajhkhkkkgkhjkkkhdca..fedfad.",
    ".....haaaachkjkjkkkhkkjkkegf.ad..fad.",
    ".....hcfaaahhjkjcchkhkjhkiegfdd.edae.",
    ".....ihafcahjhkiddjkikhdki..gaf...de.",
    "......hhacfhhjhecafgihkjjj...e.......",
    "......ihhadkkdiihaaaihkkjhd..........",
    ".......ihhgkhkikhhcai.hkhge..........",
    "........hhikhje.ihhhi..hhhe..........",
    "........ihikki..khhh...ihhi..........",
    "........ihikkk..khhi...ihhe..........",
    ".........ekkk...hhhh...ihhe..........",
    ".........hkkik.ihhhhi..khhi..........",
    "........kkkkikfcfajhi.ikkhi..........",
    ".......hkkkkkggafcfe.ejjihi..........",
    "......acjjjkk..ee....ffaagi..........",
    "......cacaaii........eggf............",
    "......edddd.........................."
  ]
};
const COLORES_RAIKOU = { a: "#d4dbe6", b: "#b284c0", c: "#bebcb7", d: "#787488", e: "#2e2b29", f: "#94a5b1", g: "#635c64", h: "#d3a032", i: "#896924", j: "#a98f53", k: "#fdcc43" };
const ENTEI = {
  cristal: [
    ".....................a..bb........",
    "...................bbaccbd........",
    "..................bbbadcdde.......",
    ".................adcbaeddaddd.....",
    ".................bbcbaaaaafde.....",
    ".................ecbbaaeeeghf.....",
    "...............idgedacfcegedd.....",
    ".............ijijdgkiildgggge.....",
    ".........j..ijiilgdikmijegeef.....",
    ".........ljjiiiijkciheklegeh......",
    ".........kimiijjjmdlnekmeghh......",
    "........illilmljmkedfhdndghdh.....",
    "......i.ljkllljmmndehhhcdeddh.....",
    "......klilmnjmmindbbcdhbbbbhch....",
    "...j.limkjiilijmmdbbbbdjjjbhcd....",
    "..iiliillmjjjjlmkbbbbbcjjjbdccf...",
    ".kiijiiilkllmccbcbbbbbcjjjbdcce...",
    "..ljjijjjdccbbbbcbbbbbdbjcbdddd...",
    "...jjjmlkbbbbbbbccccbbddcdcdhhh...",
    "k.iijl.kdbbbbcbbcddddbdldddhhn....",
    "kliijf..cbbbbdddddcceddjjjmnnmj...",
    ".kjln..mccbbdfddhdcchhhlljkhnhh...",
    "..f...elmdcd...fhnmmlmhnmkhhhddd..",
    "......cnkmnn....hhmmknh.l.hhdddddh",
    ".....ebchhhh....hdhhhcd....ddddhhn",
    ".....bbccch.....hdbcccd....hdhhnkn",
    ".....cbcccd.....fbbbbccd...fhkjkn.",
    "....cckmcdd.....cccbddde.....knn..",
    ".....ljmjnh......dnmmjlm..........",
    "......kff.........mijmlkf.........",
    "...................knhkf.........."
  ]
};
const COLORES_ENTEI = { a: "#ddaf10", b: "#d3a964", c: "#b2854d", d: "#8b5f39", e: "#7c3b10", f: "#2c221b", g: "#df4810", h: "#564034", i: "#f6f6f6", j: "#ded9ca", k: "#827e7b", l: "#bcbbba", m: "#a29f9d", n: "#63615f" };
const SUICUNE = {
  cristal: [
    ".........aa......................",
    ".......aaba......................",
    "......bbaba......................",
    ".....cbaabd.ef...................",
    ".....aaabagfeee.......hh.........",
    "....ababacgggfeh....hffffe.......",
    "...dbaaadggeeefeh..ggfeeee......e",
    "...baaadcggeeeeffgggeeeeee.....fg",
    ".dababddggeeeeeeegfeeffffe.egfhee",
    ".caabaccdfeeeeeeeefffeeeffgggefg.",
    ".caaadaccgeeeeefffeeeeeefgggegfe.",
    ".caaddcgfefffffffgddgffdffdiige..",
    ".dacibbgggfeefgdd.d..ccjicdcihh..",
    ".jhjbkkgggffgggc.ii..aabidd..ih..",
    ".jjjkbbbggggggakbaaabkbbbb...ij..",
    "..diiibbbaggabkhkbkbhhkkkb...jh..",
    ".......ibbbbbbbkbbkbbkbkhhb..jh..",
    ".......cjjbbbkhbbijabbbkhhb.hj...",
    "...h...cdjjabkhkjjdjddbbhhkhhi...",
    ".jjjjjjcaiiabbhjjdidiiabbkjjj....",
    "hi..cc.ddiidabbhidadjd.dijia.....",
    "c......ihhd.dbbhc.aidididdjb.....",
    "......jidcj..djib.daaccc.dbbb....",
    ".....jiaiddi.hhdbadaa.....bba....",
    "......daa.idijiba..aa......ba....",
    "......aad...c..ba..ad......aba...",
    "......da.......bb.aad......dba...",
    ".....dac......aba.aa.......dbd...",
    "....cdd.......ab.cdc.......ab....",
    ".....c.......bbd..........ccd....",
    ".............cc.................."
  ]
};
const COLORES_SUICUNE = { a: "#5f84d4", b: "#7fbaf8", c: "#323551", d: "#58628c", e: "#ae6fd9", f: "#9764c7", g: "#7757ac", h: "#f7ecfb", i: "#9a9ca2", j: "#cecfcf", k: "#b3dafb" };
const HO_OH_CRISTAL = {
  cristal: [
    "..............................aa......",
    "........................bc.de.af.a....",
    "........................bgheeaifaah...",
    "....aa..je...............djedceiifaa..",
    "...afajdgh...............dgeeeekiaaa..",
    "...aafgej.................djeeckikia..",
    "..afiiebe.................dbeefeikaaf.",
    "..ailjebe..................ddeebliiaa.",
    ".aaifjbdd..................edeehkikif.",
    ".faklbbdd..................dbeeebciaa.",
    "haildeded..................dbeedeikif.",
    ".flicbbeb..................dbeeeeeifaa",
    "faiccebeb..................dbeeebeliaf",
    "failcbbbd..................edeeeefkif.",
    "aalcccdbd..................ceeeheciaa.",
    "aailjedbbd................ebeeeddliia.",
    "aaildbbbbe................edeeehiilf..",
    "faifjgcddbd..............ebdeeheiiiaa.",
    ".aakccbbbdd..............dbeeeebekiaf.",
    ".faidccdbdde............ebeeeehfiiaf..",
    "..aifmmjdbdddd...he...eebeeeeeeikkia..",
    "..almgjccdbdddecjbbdeeeeeeeeeddciaaa..",
    "..mmgccccbccccacbbbebceeeeeeefllaaa...",
    "..mmcgjjcdggbcajbdbbdeeeeehhdekifh....",
    "..jgcgccjcehejfehebbeeeeehebfllaf.....",
    "..gcjjjccdhhhebbdebbeeeehciliiafl.....",
    "......cccdlihebbbbbbbdefiiiiaffmm.....",
    ".......jghelhlkkbbbmkklcfiafcgmlm.....",
    "......ggggchelkkkmkkkkkichcggjmkcmmm..",
    ".....gggjhcc.kkkkkkkkkkkfcjccjjjmmmm..",
    ".....ggcdehh.kkkkkkkkkkkfcjccgggclh...",
    "....ggc.ehhh.kikkkkkkkkifjcgjcchg.....",
    ".....ch..hc..kkkkkkikkkkljjcjggmmmm...",
    ".........cf...kkiikikifkljjjccccch....",
    ".........kkh..hfkllifhfflcjjgggmmmm...",
    "........ilffh.hhh..ihhhflcjgclccmmml..",
    ".......klfffhhh....cjhhhccjjcl..hhh...",
    "........ll..fh....gjjffjjjjgmm........",
    "........kh..ki....jjciljjjmclmj.......",
    "...................cgcgjgmlmm.........",
    "....................ghjgmm............",
    "....................h.cj.............."
  ]
};
const COLORES_HO_OH_CRISTAL = { a: "#34b53e", b: "#fe5f0f", c: "#865e0e", d: "#df410a", e: "#b2380f", f: "#3a5d33", g: "#f2c203", h: "#342114", i: "#8bd28f", j: "#bc8905", k: "#dfebdd", l: "#79865d", m: "#e7cd5d" };
const INICIALES_PANTALLA = {
  bulbasaur: [
    "................a.aa.............",
    "..............aacadca............",
    ".............acaaacca............",
    ".............accacaca............",
    "............cadcccacca...........",
    "...........aadddcccaccaa.........",
    "..........addddcdcccaccca........",
    ".........addddcdcccccaccca.......",
    "........acdddddcdcccccaccca......",
    "........accdddcdcaaacccaccca.....",
    "...aa..acccccccaaddcaccaccca.....",
    "..accaaaaaaaaaadddccacccaccca....",
    "..adccccccccccdddcccacccaccca....",
    "..addccccccaacccccccacccacccaa...",
    "..cddddcccaaaccccccccaccaccacca..",
    ".addcdccccaacccccccccaccaccacca..",
    ".adcdccccccccaccaacccccaccacccca.",
    ".ccacccaacccaccaddacccaacaccccca.",
    "adadaccaacccacaaaddaccaaaaacccca.",
    "adadbcccccccccdbaddaccaccaacacca.",
    "acadbacccccccadbaddaccacccccacaca",
    ".accaacccccccabaaaccccccccccacaca",
    ".acccccccccccccccccccccccacacacca",
    "..acccacccaccccccaaacacccaaaa.aa.",
    ".acaacddcccccaadabacaccccaa......",
    ".accaaacccaaabbbaacacccaca.......",
    "accccaaaabbbbaaccaacccaaa........",
    "adcccccaaccccccaacccccaaa........",
    ".aadcaa..aaaaaa..acccccca........",
    "..aaa............accccca.........",
    "................adadacda.........",
    ".................aaaaaa.........."
  ],
  squirtle: [
    ".........aaaaa.....................",
    ".......aacccccaa...................",
    "......acddcccccca..................",
    ".....adddddcccccca.................",
    "....acddddccaccccca................",
    "....aacddccacccccca................",
    "...acccccccccaacccca...............",
    "...aadccccccdaacccca...............",
    "...cadccccccdabcccca...............",
    "....aaccccccabbcccca...............",
    "...caaccacccaaacccca...............",
    "...acddcccccccccccca...............",
    "...acdaaaacccccaccadaa.............",
    "....aaaaabbaaaacccadabaa...........",
    "..a..acabbbbbccccaadaaadaa.........",
    ".adaaaaccaaaaccccaaacccccda........",
    "accccccaaccccccaacccccdcca.........",
    ".cdccccccaaaaabbcccccccccaa........",
    "accccccccabbbbbbaccccccccaa........",
    ".aacccccabbbbbbaaccccccaaba........",
    "...aacccaabbbaabaccccaabbbba.......",
    ".....aaadbaaabbbbaccaaabbaaa.......",
    ".......adbbabbbbbbaaadaaabba.......",
    ".......addbabbbbbbabaddabbba.......",
    ".......adddabbbbbabbbadabba........",
    "........addbabbbbabbbaddaba..aaac..",
    "........abaaaaaaabbbbaaddaa.acdcca.",
    ".........abbbabbbabbaddadadadcccccc",
    "........acabbbbbbbaadddcadaddcaacca",
    "........accabbabbbbaddccadaccaccaca",
    "........acccaabaabacdccccacccaccaca",
    ".........accccaaaaaccccccacccaccaca",
    ".........accccccacaccccccacccaccccc",
    "..........acccccaaacccccacccccacca.",
    ".........adcdcca...accccaaaccccaa..",
    "..........aaaaa....adccaa..aaaac...",
    "....................aaa............"
  ],
  charmander: [
    "......baaaab......................",
    "....abcdddddba..............c.....",
    "...bcdddcccccba............c......",
    "...addccccccccba............c.....",
    "..bdcccccccdcccb...........cdc....",
    ".badccccccdbccccb.........cdcdc...",
    ".babccccccddaccca..........cdccc..",
    "..abccccccaaaccca.........cdcccc..",
    ".abdccccccaaacccbb.........cccccc.",
    ".bddddccccbabcccca........cdccccc.",
    "bdddccccccccccccca.......cdccccccc",
    "addcccccccccccccbb........cdccbccc",
    "addccccccccbaaccca.......ccccbcbcc",
    ".acccbccccbabccccbb.......cdccbbcc",
    "..acccccaadacccccca........c.bcbc.",
    "...aaaaabbaccbccccba.......c.cbcb.",
    "....aabbaacbbccccccbb.........bcac",
    "...acbaaccbbaccccbcca.........acca",
    "..adcbbbabbadccccaccca........acba",
    ".adccabbbbcadccccaccccb.......bcba",
    ".adccbaaccaddcccbbcccca......cccba",
    "adcccbaaddadccccadccccca....accba.",
    "acccba.adadccccbadccccca..aacccba.",
    ".adba..adabcccbaddcccccbaaccccbba.",
    "..aa..aadadbbbaddcccccccacccccba..",
    ".....accadaadaddbddcccccaccccbba..",
    "....bddcadddaddbdddcccccaccbbba...",
    "....adddcadddddaddccccccabbbba....",
    "....addcccaddddbccccccccabbba.....",
    "....bcccccbbcdddbccccccbbbaa......",
    ".....accccbbaaccaccccccbaa........",
    ".....baccbbba.baaabcccaa..........",
    "....accbabba.....aabbbca..........",
    "...accdccba.....accccccb..........",
    "....baaaab......bdbcaca...........",
    ".................baaab............"
  ]
};
const COLORES_PANTALLA = { a: "#1c3a24", b: "#3f7040", c: "#7aa850", d: "#c4dc78" };


// Ampharos (en Faro en la noche): cuadros de su sprite animado de Blanco y Negro, reducidos
const AMPHAROS = [
  [
    "................................",
    ".......aa.......................",
    "......abba..aaa.................",
    "......cdebbebfaa................",
    "......dddgbebaa.................",
    ".....ggbhggeee..................",
    ".....bggbfggee..................",
    "....gggggdggbd..................",
    "....dgggggbbdf..................",
    ".....cebbedde...................",
    "........aedba...................",
    "..........dea...................",
    "..........eda...................",
    ".........cehea..................",
    ".........cfaee..................",
    ".........bgghhc.................",
    "......cgcciighh.................",
    "..cbbgggbiiijhhhbbg.............",
    "..abgggbkiiiigdhhhggbg.......bd.",
    "....aaafjiiiijhedbgggge....dcdd.",
    ".......fiiiiiihhhdfdef......ddd.",
    ".......fiiiiiichhb..........aa..",
    ".......fiiiiiijhhhh.........aa..",
    ".......fiiiiiiichgge........aa..",
    ".......fiiiiiiicgggb......cbaa..",
    "......bbjiiiiiibgggge..aefbda...",
    "......dhfjiiijjbggggdeeffdaa....",
    "......dhdkjjjjjdhgggehhbaaa.....",
    "......fbdekjjjjkhhhheddea.......",
    ".......eddekkjjjfdhdedea........",
    ".........ed..affffdeee..........",
    "........ade.......eba...........",
    ".......bbhba.....fggc...........",
    "......cchde......ehhe...........",
    ".................ecce...........",
    "..................aa............"
  ],
  [
    ".....aa.........................",
    "....afee....a...................",
    "....fhffd.effa..................",
    ".....ebdgehfaa..................",
    "....ddehgebdaa..................",
    "....gbhggbade...................",
    "...ggggfbgbec...................",
    "...ggggbcghdc...................",
    "..fgggggbbde....................",
    "...fedbdeddf....................",
    "......aagdbe....................",
    ".........fda....................",
    ".........cbea...................",
    ".........abaa...................",
    ".........ddeb............dd.....",
    "........chjghh..........jddd....",
    "...gcgbcbjiihhh.........dddd....",
    "..ebggggkiiichhhbbgg.....ea.....",
    "....eeefiiiiihdhhhgggg...aa.....",
    ".......fiiiiicddebgggg...aa.....",
    ".......jiiiiijhhhddaa....ea.....",
    ".......kiiiiiighhhd.....cde.....",
    ".......kiiiiiiihhhe....aaaa.....",
    ".......kiiiiiiihggd...aebaa.....",
    "......bkiiiiiijggggeaedfad......",
    "......ddjiiiiicggggbdhhea.......",
    "......dhkjijjjkgggghebdea.......",
    "......bhdkjjjjkhhghhedea........",
    ".......eddfjjjjdhhheddb.........",
    "........eddfffkkehheef..........",
    ".........ee....aadha............",
    ".......cdhda.....ahe............",
    ".......dhhd......bhcg...........",
    ".......fee.......ehhe...........",
    ".................ecce...........",
    "..................aa............"
  ],
  [
    "...a............................",
    "..aee....aa.....................",
    "..dffeg.efaa....................",
    "..dbdgcebaa.....................",
    "..dehgbebaa.....................",
    ".ghhgggeee......................",
    ".gggfeggee......................",
    "ggggbbggbd......................",
    "dgggghbbdf......................",
    ".ddbdedde.......................",
    "...aacedda......................",
    ".......hdaa.....................",
    ".......edeaa.........ddd........",
    ".......chabe.........cdd........",
    ".......ffdhb.........cdd........",
    "..cggbgdgghhhbggggg..hea........",
    "..ggggcbiijhhhhhhgggge.a........",
    "...aabgkiiichddhhgggbg.aa.......",
    "......gjiiiichdecgda...ea.......",
    "......fiiiiiihhbc......ee.......",
    "......fiiiiiighhhb....efa.......",
    "......fiiiiiiihhhba..adda.......",
    "......fiiiiiiichgge..ffaa.......",
    "......jiiiiiiijbgggahdea........",
    "......fiiiiiiicggggddhda........",
    "......ejiiiiiicgggghddda........",
    "......dbjiiijjkgggghede.........",
    "......fbfjjjjjkchhhhae..........",
    ".......edekjjjjkdhhha...........",
    ".........edfkfkkfehe............",
    "........ade.......ed............",
    ".......cdhda.....ahhc...........",
    ".......dhhd......fggd...........",
    ".......fee.......ehhe...........",
    "..................dcb...........",
    "...................a............"
  ]
];
const COLORES_AMPHAROS = { a: "#23211d", b: "#ddaa20", c: "#fabf62", d: "#cb7d0c", e: "#866013", f: "#7c705b", g: "#fff13c", h: "#ffcc09", i: "#fefefe", j: "#e8e7e0", k: "#b2aca3" };

// ---------- Piezas de los fondos de 2026-12-23 ----------

// Un sprite visto del otro lado
const delReves = (filas) => filas.map((fila) => [...fila].reverse().join(""));

// Las posturas de un Pokémon, cada una en su capa para que se turnen (ver turnos). De cada una: ladea (cuántos píxeles se
// inclina la cabeza; los pies, quietos), sube (lo que salta), corre (a un lado), reves (mirando al otro lado) y filas (otro
// dibujo: con los ojos cerrados...). La capa deja 8 píxeles a cada lado y 12 por arriba, para que quepan los saltos
function posturas(nombre, filas, colores, sitio, lista) {
  const [w, h] = [filas[0].length, filas.length];
  return lista.map(({ ladea = 0, sube = 0, corre = 0, reves = false, filas: otras = filas }, k) => ({
    nombre: `${nombre}-${k}`, ancho: w + 16, alto: h + 16, repetir: "no", recortar: true, sitio: { lado: "centro", desde: "abajo", ...sitio }, sinBordar: true, apartada: k > 0,
    pintar(l) {
      const abajo = l.alto - 4 - sube;
      bordadoDe(l, reves ? delReves(otras) : otras, colores, 8 + corre, abajo, (y) => ladea * Math.max(0, Math.min(1, (abajo - y) / h)));
    }
  }));
}

// Los dibujos que se turnan se apartan 2000 píxeles hacia abajo: uno que se repita también a lo alto seguiría a la vista. Los
// que van de arriba abajo se repiten aquí mismo, en una sola capa «n» veces más alta (que llegue al pie de la tarjeta más alta)
function aLoAlto(capa, n) {
  return {
    ...capa, alto: capa.alto * n, repetir: "x",
    pintar(l, azar) {
      for (let i = 0; i < n; i++) capa.pintar({ ...l, alto: capa.alto, poner: (x, y, c, a) => l.poner(x, vuelta(y, capa.alto) + i * capa.alto, c, a) }, azar);
    }
  };
}

// Una sombra redonda en el suelo
function sombraEnSuelo(l, cx, cy, rx, ry, color = "#000000", a = 0.28) {
  for (let y = -ry; y <= ry; y++) for (let x = -rx; x <= rx; x++) if ((x / rx) ** 2 + (y / (ry + 0.3)) ** 2 <= 1) l.poner(cx + x, cy + y, color, a);
}

// A una animación de turnos, más cosas que se mueven en el mismo eje (flotar, caer): por el nombre de su capa, su función
// del momento (0…1); n: en cuántos momentos se reparte
const yAdemas = (animacion, n, mueve) => ({ ...animacion, paradas: [...new Set([...animacion.paradas, ...repartidos(n)])], mueve: { ...animacion.mueve, ...mueve } });

// ----- Guardería -----

// Un huevo de Pokémon, de pie en «base», con manchas de su color; ladea: hacia dónde se tambalea
function huevoPokemon(l, cx, base, [fondo, sombra, mancha], ladea = 0) {
  const FILAS = ["....www....", "..wwwwwww..", ".wwwwwwwws.", ".wwmmwwwws.", "wwwmmmwwwss", "wwwwmmwwwss", "wmwwwwwmwss", "mmmwwwmmmss", "wmmwwwmmsss", ".wwwwwwsss.", "..wwwssss..", "...sssss..."];
  FILAS.forEach((fila, y) => mapa(l, cx - 5 + Math.round((ladea * (FILAS.length - y)) / FILAS.length), base - FILAS.length + 1 + y, [fila], { w: fondo, s: sombra, m: mancha }));
}

// ----- Campo de gracídeas -----

// Una gracídea: seis pétalos rosas, claros por fuera, y el centro amarillo con sus motas
function gracidea(l, cx, cy, r, giro = 0) {
  for (const [largo, media, color] of [[r, 0.3, "#e0508a"], [r - 1, 0.24, "#ff8ab8"], [r - 1, 0.1, "#ffd0e4"]]) {
    for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) {
      const d = Math.hypot(x, y);
      if (d > largo) continue;
      const a = vuelta((Math.atan2(y, x) + giro) * 1000, 1047) / 1000 - 0.5236;
      if (Math.abs(a) * d < Math.sin(Math.min(1, d / largo) * Math.PI * 0.86 + 0.2) * r * media + 0.5) l.poner(cx + x, cy + y, color);
    }
  }
  disco(l, cx, cy, Math.max(1, Math.round(r * 0.22)), "#d8306a");
  l.poner(cx, cy, "#ffe14a");
  if (r > 5) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) l.poner(cx + dx, cy + dy, "#ffe14a");
}

// ----- Garras en la nieve -----

// Un tajo de garra: tres arcos blancos que se afinan en las puntas (lado: 1, de izquierda a derecha)
function tajo(l, cx, cy, r, lado, a = 1) {
  for (const [corre, grueso] of [[-5, 1.6], [0, 2.4], [5, 1.6]]) {
    for (let g = -70; g <= 70; g += 1.5) {
      const an = (g * Math.PI) / 180;
      const ancho = grueso * Math.cos((g * Math.PI) / 148);
      for (let k = 0; k < Math.max(1, ancho); k += 0.5) l.poner(Math.round(cx + lado * (Math.cos(an) * (r - k) - r * 0.6 + corre)), Math.round(cy + Math.sin(an) * r), k < ancho * 0.55 ? "#ffffff" : "#9adcff", a);
    }
  }
}

// ----- Viento de algodón -----

// Una bola de algodón, con su hoyito
function algodon(l, cx, cy, r) {
  // Copos que asoman alrededor, cada uno con su luz, y entre ellos la sombra: esponjoso, no una bola lisa
  const copos = r < 3 ? [[-1, 0, 1], [1, 0, 1], [0, -1, 1]] : [0, 1, 2, 3, 4].map((k) => { const a = (k / 5) * 2 * Math.PI - Math.PI / 2; return [Math.cos(a) * r * 0.62, Math.sin(a) * r * 0.56, Math.max(1, Math.round(r * 0.46))]; });
  disco(l, cx, cy, Math.max(1, r - 1), "#e4dcec");
  for (const [x, y, rr] of copos) disco(l, Math.round(cx + x), Math.round(cy + y), rr, "#e4dcec");
  for (const [x, y, rr] of copos) disco(l, Math.round(cx + x) - (rr > 1 ? 1 : 0), Math.round(cy + y) - (rr > 1 ? 1 : 0), Math.max(rr > 1 ? 1 : 0, rr - 1), "#ffffff");
  if (r >= 4) disco(l, cx - 1, cy, 1, "#ffffff");
}

// Una racha de viento: una raya larga que acaba en rizo
function racha(l, x, y, largo, r, a = 0.85) {
  for (let k = 0; k < largo; k++) l.poner(x + k, y + Math.round(Math.sin((k / largo) * Math.PI * 1.5) * 1.4), "#ffffff", a * Math.min(1, (k + 3) / 14));
  const [cx, cy] = [x + largo, y - r + Math.round(Math.sin(Math.PI * 1.5) * 1.4)];
  for (let u = 0; u <= 1; u += 0.02) {
    const [an, rr] = [Math.PI / 2 - u * Math.PI * 1.8, r * (1 - 0.5 * u)];
    l.poner(Math.round(cx + Math.cos(an) * rr), Math.round(cy + Math.sin(an) * rr), "#ffffff", a);
  }
}


// ----- Final de la Liga -----

// Un foco de estadio en su torre (de pie en «base»), encendido
function torreDeFocos(l, cx, base, alto) {
  for (let y = 0; y < alto; y++) {
    rect(l, cx - 3, base - y, 2, 1, "#5a6488");
    rect(l, cx + 2, base - y, 2, 1, "#3e4668");
    if (y % 6 < 5) l.poner(cx - 1 + Math.floor((y % 6) * 0.7), base - y, "#7a86ac");
  }
  brillo(l, cx, base - alto - 5, 21, "#fff8d0", 0.8, 0.6);
  rect(l, cx - 10, base - alto - 10, 21, 11, "#2c3454");
  for (let j = 0; j < 2; j++) for (let i = 0; i < 4; i++) {
    disco(l, cx - 7 + i * 5, base - alto - 7 + j * 5, 1, "#ffffff");
    l.poner(cx - 6 + i * 5, base - alto - 6 + j * 5, "#ffe89a");
  }
}

// ----- Ruinas Alfa -----

// Signos grabados, parecidos a las letras de las ruinas: un ojo redondo y sus trazos
const SIGNOS_RUINAS = [
  ["....a....", "...a.a...", "..a...a..", "..aaaaa..", ".a..b..a.", ".a.bbb.a.", ".a..b..a.", ".a.....a.", "aa.....aa"],
  ["aaaaaaa..", ".......a.", "..aaa...a", ".a...a..a", ".a.b.a..a", ".a...a..a", "..aaa...a", ".......a.", "aaaaaaa.."],
  ["aaaaaaaaa", "a........", "a..aaa...", "a.a...a..", "aaa.b.a..", "a.a...a..", "a..aaa...", "a........", "aaaaaaaaa"],
  ["a.......a", "a..aaa..a", "a.a...a.a", "a.a.b.a.a", "aaa...aaa", "a..aaa..a", "a.......a", "a.......a", "a.......a"],
  ["..aaaaa..", "....a....", "...aaa...", "..a...a..", "..a.b.a..", "..a...a..", "...aaa...", "....a....", "..aaaaa.."],
  ["a.......a", ".a.....a.", "..aaaaa..", "..a...a..", "..a.b.a..", "..a...a..", "..aaaaa..", "....a....", "....a...."],
  ["aaaaaaaaa", ".......a.", "...aaa...", "..a...a..", "..a.b.a..", "..a...a..", "...aaa...", ".a.......", "aaaaaaaaa"],
  ["..aaaaa..", ".a.....a.", "a..aaa..a", "a.a...a.a", "a.a.b.a.a", "a.a...a.a", "a..aaa..a", ".a.....a.", "..aaaaa.."]
];

// Una columna rota, de pie en «base»
function columnaRota(l, cx, base, alto, [oscuro, medio, claro]) {
  for (let y = 0; y < alto; y++) {
    for (let dx = -7; dx <= 7; dx++) {
      if (y >= alto - 5 && y > alto - 5 + Math.round(Math.sin(dx * 0.9) * 2 + dx * 0.25)) continue;
      l.poner(cx + dx, base - y, vuelta(dx + 7, 4) === 3 ? oscuro : dx < -2 ? claro : dx > 3 ? oscuro : medio);
    }
  }
  rect(l, cx - 10, base - 4, 21, 5, medio);
  rect(l, cx - 10, base - 4, 21, 1, claro);
  rect(l, cx - 10, base, 21, 1, oscuro);
}

// ----- Tienda Pokémon -----

// Un género de la tienda, de pie en base: poción de su color, Poké Ball (loRobado) o repelente
function genero(l, cx, base, que) {
  if (["poke", "super", "ultra", "master"].includes(que)) return loRobado(l, cx, base + 1, que);
  if (que === "repelente") {
    mapa(l, cx - 3, base - 11, ["..kk...", "..kkk..", ".aaaaa.", ".aaaaa.", "awwwwwa", "awgggwa", "awgwgwa", "awgggwa", "awwwwwa", "aaaaaab", "aaaaaab", ".bbbbb."], { k: "#5a5a6a", a: "#f0b83a", b: "#c0841e", w: "#ffffff", g: "#3a9a5a" });
    return;
  }
  const [c, luz, s] = { rosa: ["#e860a8", "#ffb0dc", "#a8347a"], azul: ["#4a90f0", "#a8d4ff", "#2a5ab8"], amarilla: ["#f4c83a", "#fff0a0", "#c08a1a"], verde: ["#4ab86a", "#a8ecb4", "#2a7a44"] }[que];
  mapa(l, cx - 4, base - 12, ["...kkkk..", "..kkkkkk.", "....kk...", "...wwww..", "..acccca.", ".alccccca", ".alcwcccs", ".alwwwccs", ".alcwcccs", ".alccccss", ".accccsss", "..sssss.."], { k: "#e8ecf4", w: "#ffffff", a: luz, l: luz, c, s });
}

// ----- Zona Safari -----

// Una acacia: el tronco que se abre y la copa plana, a capas
function acacia(l, x, base, alto, ancho, [oscuro, medio, claro]) {
  for (let k = 0; k < alto; k++) {
    const t = k / alto;
    rect(l, Math.round(x - 1 + Math.sin(t * 3) * 1.5), base - k, 3 - Math.round(t), 1, k % 4 ? "#7a5230" : "#9a6e42");
    if (t > 0.55) for (const lado of [-1, 1]) l.poner(Math.round(x + lado * (t - 0.55) * ancho * 0.8), base - k, "#7a5230");
  }
  for (const [dy, media, g] of [[0, ancho * 0.5, 3], [-4, ancho * 0.36, 3], [3, ancho * 0.3, 2]]) {
    for (let dx = -Math.round(media); dx <= media; dx++) {
      const g1 = Math.round(g * Math.sqrt(Math.max(0, 1 - (dx / media) ** 2)) + Math.sin(dx * 1.7) * 0.6);
      for (let y = -g1; y <= 1; y++) l.poner(x + dx, base - alto + dy + y, y === -g1 ? claro : y > 0 ? oscuro : (dx * 3 + y * 5) % 7 === 0 ? oscuro : medio);
    }
  }
}

// Una mata de hierba alta de la que asoma algo
function hierbaAlta(l, x, base, ancho, alto, azar, [oscuro, medio, claro]) {
  for (let k = 0; k < ancho; k += 2) brizna(l, x + k, base, alto * (0.65 + azar() * 0.45), [(azar() - 0.5) * 0.5, -1], (azar() - 0.5) * 0.7, [oscuro, medio, claro], 3);
}

// La cabaña de vigilancia de la Zona Safari, sobre sus patas, con techo de paja y escalera
function cabanaDelSafari(l, cx, base) {
  for (const dx of [-14, -5, 5, 14]) rect(l, cx + dx - 1, base - 17, 3, 18, dx < 0 ? "#9a6e42" : "#7a5230");
  for (let k = 0; k < 18; k++) { l.poner(cx - 14 + Math.round(k * 0.52), base - k, "#6a4426"); l.poner(cx + 14 - Math.round(k * 0.52), base - k, "#6a4426"); }
  rect(l, cx - 18, base - 20, 37, 3, "#b8834e");
  rect(l, cx - 18, base - 18, 37, 1, "#7a5230");
  rect(l, cx - 14, base - 33, 29, 14, "#d8a868");
  for (let x = -14; x <= 14; x += 4) rect(l, cx + x, base - 33, 1, 14, "#b07c42");
  rect(l, cx - 10, base - 30, 9, 7, "#4a3020");
  rect(l, cx + 4, base - 31, 7, 12, "#6a4426");
  l.poner(cx + 9, base - 25, "#ffe08a");
  rect(l, cx - 18, base - 23, 37, 1, "#c89458");
  for (let x = -18; x <= 18; x += 6) rect(l, cx + x, base - 23, 1, 4, "#c89458");
  for (let y = 0; y < 13; y++) {
    const m = 5 + Math.round(y * 1.35);
    for (let dx = -m; dx <= m; dx++) l.poner(cx + dx, base - 45 + y, vuelta(dx * 3 + y * 5, 7) < 2 ? "#b88430" : y > 10 && vuelta(dx, 3) === 0 ? "#b88430" : dx < 0 ? "#f4cc6a" : "#dcae48");
  }
  rect(l, cx + 1, base - 55, 1, 11, "#7a5230");
  mapa(l, cx + 2, base - 55, ["ggggggg.", "gwwwggg.", "gwwwgggg", "gwwwggg.", "ggggggg."], { g: "#4aa04a", w: "#ffffff" });
}


// ----- Biblioteca encantada -----

const LOMOS = [["#a83a44", "#d8606a"], ["#3a6a9a", "#6a9cd0"], ["#3f7a4c", "#6cae74"], ["#8a5a9c", "#b888cc"], ["#c08a34", "#e8bc64"], ["#5a4a8c", "#8878c4"], ["#2f7a80", "#5cb0b4"], ["#b85a30", "#e48a58"]];

// Una fila de libros de x0 a x1, de pie en «base»: de altos y gruesos distintos, alguno tumbado contra el de al lado
function filaDeLibros(l, azar, x0, x1, base, alto) {
  let x = x0;
  while (x < x1 - 3) {
    const ancho = Math.min(x1 - x, 3 + Math.floor(azar() * 4));
    const h = alto - Math.floor(azar() * 5);
    const [c, luz] = LOMOS[Math.floor(azar() * LOMOS.length)];
    if (azar() < 0.1) { x += 3; continue; }
    rect(l, x, base - h + 1, ancho, h, c);
    rect(l, x, base - h + 1, 1, h, luz);
    rect(l, x + ancho - 1, base - h + 2, 1, h - 1, "#2a1a1a", 0.35);
    if (ancho > 3) { rect(l, x + 1, base - h + 4, ancho - 2, 1, "#ffe0a0"); rect(l, x + 1, base - 3, ancho - 2, 1, "#ffe0a0"); }
    x += ancho;
  }
}

// Un libro que vuela, con las tapas de alas; k: arriba, en medio o abajo
function libroVolador(l, cx, cy, k, [tapa, luz]) {
  const alza = [-0.75, -0.1, 0.5][k];
  for (const lado of [-1, 1]) for (let i = 0; i < 13; i++) {
    const y = cy + Math.round(i * alza - Math.sin((i / 13) * Math.PI) * 2);
    for (let j = 0; j < 8; j++) l.poner(cx + lado * i, y + j, j === 7 ? tapa : i === 12 ? luz : j === 0 ? "#ffffff" : j % 2 && i > 2 && i < 11 ? "#c8b48c" : "#fff4d8");
    l.poner(cx + lado * i, y + 8, tapa);
  }
  rect(l, cx, cy, 1, 9, tapa);
  rect(l, cx, cy + 9, 1, 4, "#ff5a6a");
}

// Una vela que flota, con su llama (k: dos dibujos) y su halo
function velaFlotante(l, cx, y, alto, k) {
  brillo(l, cx, y - 3, 10, "#ffd87a", 0.8, 0.6);
  rect(l, cx - 1, y, 4, alto, "#fff4dc");
  rect(l, cx + 2, y + 1, 1, alto - 1, "#dcc8a0");
  l.poner(cx - 1, y + 2, "#ffffff");
  l.poner(cx - 2, y + 2, "#fff4dc");
  mapa(l, cx - 1, y - 6, k ? ["..a.", ".aa.", ".ab.", "aabb", ".bb."] : [".a..", ".aa.", "aab.", "abba", ".bb."], { a: "#ffa83a", b: "#fff4b0" });
}

// ----- Noche de farolillos -----

// Un farolillo de papel que sube con su llama dentro
function farolilloVolador(l, cx, y, r, a = 1) {
  if (a === 1) brillo(l, cx, y + r, r * 3, "#ffb85a", 0.6, 0.5);
  for (let k = 0; k < r * 2.4; k++) {
    const t = k / (r * 2.4);
    const m = Math.round(r * (0.72 + Math.sin(t * Math.PI * 0.8) * 0.34));
    for (let dx = -m; dx <= m; dx++) l.poner(cx + dx, y + k, t > 0.88 ? "#a8541a" : Math.abs(dx) < m * 0.5 && t > 0.4 ? "#fff0a0" : dx < -m * 0.5 ? "#ff9a4a" : t < 0.2 ? "#f07a3a" : "#ffc05a", a);
  }
}

// Una pagoda de varios pisos, de pie en base, con las ventanas encendidas
function pagoda(l, cx, base, pisos) {
  let y = base;
  for (let i = 0; i < pisos; i++) {
    const m = 13 - i * 2;
    rect(l, cx - m + 3, y - 8, (m - 3) * 2 + 1, 9, "#3a2048");
    for (let x = cx - m + 5; x < cx + m - 4; x += 4) rect(l, x, y - 6, 2, 4, "#ffd07a");
    for (let k = 0; k < 4; k++) rect(l, cx - m - 2 + k * 2, y - 9 - k, (m + 2 - k * 2) * 2 + 1, 1, k === 0 ? "#7a3a5a" : "#5a2a50");
    l.poner(cx - m - 3, y - 10, "#7a3a5a");
    l.poner(cx + m + 3, y - 10, "#7a3a5a");
    y -= 12;
  }
  rect(l, cx, y - 7, 1, 7, "#7a3a5a");
  l.poner(cx, y - 8, "#ffd07a");
}

// ----- Bosque de bambú -----

// Una caña de bambú de arriba abajo de la capa, con sus nudos cada «tramo» píxeles
function canaDeBambu(l, x, ancho, tramo, fase, [oscuro, medio, claro], a = 1) {
  for (let y = 0; y < l.alto; y++) {
    const k = vuelta(y + fase, tramo);
    for (let i = 0; i < ancho; i++) l.poner(x + i, y, k === 0 ? oscuro : k === 1 ? claro : i === 0 ? claro : i === ancho - 1 ? oscuro : i === 1 && ancho > 4 ? claro : medio, a);
    if (k === 0) { l.poner(x - 1, y, oscuro, a); l.poner(x + ancho, y, oscuro, a); }
  }
}

// Un ramito de hojas de bambú, finas y en punta, colgando
function hojasDeBambu(l, x, y, lado, [oscuro, medio, claro], e = 1) {
  for (const [ang, largo] of [[0.35, 13], [0.75, 15], [1.2, 13], [0.02, 10]]) {
    const [ux, uy] = [Math.cos(ang) * lado, Math.sin(ang)];
    for (let k = 0; k < largo * e; k++) {
      const m = Math.sin((k / (largo * e)) * Math.PI) * 1.6;
      for (let j = -m; j <= m; j += 0.7) l.poner(Math.round(x + ux * k - uy * j), Math.round(y + uy * k + ux * j), Math.abs(j) < 0.4 ? claro : j < 0 ? medio : oscuro);
    }
  }
}

// Un torii rojo, de pie en base
function torii(l, cx, base, alto) {
  for (const lado of [-1, 1]) for (let y = 0; y < alto; y++) {
    const x = cx + lado * (17 - Math.round((alto - y) / 16)) - 2;
    rect(l, x, base - alto + 1 + y, 5, 1, y > alto - 5 ? "#3a2a2e" : "#d8402e");
    if (y <= alto - 5) { l.poner(x, base - alto + 1 + y, "#ff7a5a"); l.poner(x + 4, base - alto + 1 + y, "#a82a22"); }
  }
  rect(l, cx - 20, base - alto + 9, 41, 4, "#d8402e");
  rect(l, cx - 20, base - alto + 9, 41, 1, "#ff7a5a");
  rect(l, cx - 3, base - alto + 2, 7, 8, "#3a2a2e");
  rect(l, cx - 2, base - alto + 3, 5, 6, "#ffd86a");
  for (let dx = -25; dx <= 25; dx++) {
    const y = base - alto - 3 - Math.round((Math.abs(dx) / 25) ** 2.4 * 4);
    rect(l, cx + dx, y, 1, 2, "#3a2a2e");
    rect(l, cx + dx, y + 2, 1, 4, Math.abs(dx) > 23 ? "#a82a22" : "#e84a34");
    l.poner(cx + dx, y + 2, "#ff8a6a");
  }
}

// Una linterna de piedra, con su luz
function linternaDePiedra(l, cx, base) {
  brillo(l, cx, base - 16, 14, "#ffe08a", 0.7, 0.55);
  const P = ["#6e7a72", "#96a498", "#c4d0c0"];
  const bloque = (x, y, w, h) => { rect(l, x, y, w, h, P[1]); rect(l, x, y, w, 1, P[2]); rect(l, x, y, 1, h, P[2]); rect(l, x + w - 1, y + 1, 1, h - 1, P[0]); };
  bloque(cx - 7, base - 3, 15, 4);
  bloque(cx - 3, base - 11, 7, 8);
  bloque(cx - 7, base - 13, 15, 3);
  bloque(cx - 5, base - 20, 11, 7);
  rect(l, cx - 2, base - 19, 5, 5, "#ffd85a");
  rect(l, cx, base - 19, 1, 5, "#fff6c0");
  for (let k = 0; k < 5; k++) rect(l, cx - 9 + k * 2, base - 21 - k, 19 - k * 4, 1, k ? P[1] : P[0]);
  l.poner(cx - 9, base - 22, P[2]);
  l.poner(cx + 9, base - 22, P[0]);
  disco(l, cx, base - 27, 1, P[2]);
}

// ----- Relojería -----

// Un engranaje de r de radio con sus dientes, girado «giro» radianes
function engranaje(l, cx, cy, r, dientes, giro, [oscuro, medio, claro], a = 1) {
  for (let y = -r - 3; y <= r + 3; y++) for (let x = -r - 3; x <= r + 3; x++) {
    const d = Math.hypot(x, y);
    const ang = Math.atan2(y, x) - giro;
    const diente = Math.cos(ang * dientes) > 0.1;
    if (d > r + (diente ? 2.4 : 0)) continue;
    const radios = r > 7 && d > r * 0.32 && d < r * 0.72 && Math.abs(Math.cos(ang * 2.5)) > 0.42;
    if (radios || d < r * 0.12) continue;
    l.poner(cx + x, cy + y, d < r * 0.32 ? (d > r * 0.24 ? oscuro : claro) : d > r * 0.9 && d < r ? oscuro : x + y < -r * 0.3 ? claro : x + y > r * 0.7 ? oscuro : medio, a);
  }
}

// El reloj de péndulo, de pie en base; k: dónde va el péndulo (-1, 0, 1)
function relojDePendulo(l, cx, base, k) {
  const M = ["#5a2e1a", "#8a4c2a", "#b8703e"];
  rect(l, cx - 13, base - 5, 27, 6, M[1]);
  rect(l, cx - 13, base - 5, 27, 1, M[2]);
  rect(l, cx - 10, base - 34, 21, 29, M[1]);
  rect(l, cx - 10, base - 34, 1, 29, M[2]);
  rect(l, cx + 10, base - 34, 1, 29, M[0]);
  rect(l, cx - 7, base - 32, 15, 25, "#1e2a2a");
  // El péndulo
  for (let y = 0; y < 17; y++) l.poner(cx + Math.round((k * 4 * y) / 17), base - 32 + y, "#ffe08a");
  disco(l, cx + k * 4, base - 13, 3, "#c8901e");
  disco(l, cx + k * 4 - 1, base - 14, 2, "#ffe08a");
  rect(l, cx - 13, base - 56, 27, 22, M[1]);
  rect(l, cx - 13, base - 56, 27, 1, M[2]);
  rect(l, cx - 13, base - 56, 1, 22, M[2]);
  rect(l, cx + 13, base - 55, 1, 21, M[0]);
  for (let y = 0; y < 5; y++) rect(l, cx - 13 + y * 2, base - 57 - y, 27 - y * 4, 1, y % 2 ? M[2] : M[1]);
  disco(l, cx, base - 63, 2, "#ffd86a");
  disco(l, cx, base - 45, 9, "#c8901e");
  disco(l, cx, base - 45, 8, "#fff8e4");
  for (let h = 0; h < 12; h++) { const a = (h / 12) * 2 * Math.PI; l.poner(Math.round(cx + Math.cos(a) * 6.4), Math.round(base - 45 + Math.sin(a) * 6.4), h % 3 ? "#b8a078" : "#4a2a1a"); }
  rayaEntre(l, [cx, base - 45], [cx - 3, base - 48], "#2a1a1a");
  rayaEntre(l, [cx, base - 45], [cx + 3, base - 50], "#2a1a1a");
  l.poner(cx, base - 45, "#e84a4a");
}


// Un Pokémon metido en la escena: lo que pinte «dibujar», y después cada píxel pasa por «luz», que lo tiñe con la de alrededor o,
// si no devuelve nada, lo esconde (lo que tapa el agua, un muro...)
function conLuz(l, dibujar, luz) {
  const t = lienzo(l.ancho, l.alto, false, false, true);
  dibujar(t);
  for (let y = 0; y < l.alto; y++) for (let x = 0; x < l.ancho; x++) {
    const i = (y * l.ancho + x) * 4;
    if (!t.datos[i + 3]) continue;
    const color = luz(x, y, [...t.datos.subarray(i, i + 3)]);
    if (color) l.poner(x, y, `#${color.map((c) => Math.round(Math.max(0, Math.min(255, c))).toString(16).padStart(2, "0")).join("")}`, t.datos[i + 3] / 255);
  }
}
// Un color, llevado hacia otro; «cuanto» va a saltos, con la trama del dibujo (si no, saldría un degradado liso)
const tenir = (color, hacia, cuanto, x, y) => {
  const k = Math.max(0, Math.min(1, Math.floor(cuanto * 6 + umbral(x, y)) / 6));
  return rgb(hacia).map((v, i) => color[i] + (v - color[i]) * k);
};

// ----- Mundo Distorsión -----

// Una isla rota: arriba, un césped de luz; por debajo, roca en picos que se tuercen hacia «tuerce». Boca abajo: con espejado
function islaRota(l, cx, y, media, hondo, azar, [luz, medio, sombra] = ["#b49ae6", "#7d62b8", "#4c3a80"], [hierba, hierbaLuz] = ["#2f9a9c", "#84f2dc"], tuerce = 0.25) {
  const picos = [];
  for (let x = -media; x <= media;) { const ancho = 6 + Math.floor(azar() * 8); picos.push([x, ancho, 0.5 + 0.5 * azar(), 0.3 + azar() * 0.35]); x += ancho; }
  for (let dx = -media; dx <= media; dx++) {
    const t = Math.abs(dx) / media;
    const [x0, ancho, cuelga, punta] = picos.findLast(([x]) => dx >= x);
    const k = (dx - x0) / ancho;
    const diente = k < punta ? k / punta : (1 - k) / (1 - punta);
    const largo = Math.round((1 - t ** 1.6) * hondo * cuelga * (0.4 + 0.6 * diente) + 2);
    for (let j = 0; j < largo; j++) {
      const x = cx + dx + Math.round(j * tuerce);
      l.poner(x, y + 2 + j, k < punta - j * 0.012 ? (umbral(x, y + j) < 0.35 + (j / hondo) * 0.5 ? medio : luz) : umbral(x, y + j) < 0.45 ? sombra : medio);
    }
    const alto = Math.round(Math.sqrt(1 - t * t) * 2);
    for (let j = -alto; j <= 1 + Math.round(Math.abs(Math.sin(dx * 0.8)) * 1.6); j++) l.poner(cx + dx, y + j, j === -alto ? hierbaLuz : hierba);
  }
}

// Un árbol de allí: el tronco sale torcido y acaba enroscado en una espiral, con hojas y brotes de luz. crece (0…1): lo que ha crecido
function arbolEnroscado(l, x, base, alto, lado, crece = 1, [oscuro, claro] = ["#38245e", "#9474d0"], [hoja, brote] = ["#35b8a8", "#a4ffe8"]) {
  const r = alto * 0.27;
  const puntos = [];
  for (let k = 0; k <= 1; k += 0.02) puntos.push([x + lado * Math.sin(k * 2.2) * alto * 0.12, base - k * (alto - r), 2.6 - k]);
  const [ex, ey] = puntos[puntos.length - 1];
  for (let a = 0; a < Math.PI * 3.2; a += 0.12) { const q = r * (1 - a / (Math.PI * 3.6)); puntos.push([ex + lado * (r - Math.cos(a) * q), ey - Math.sin(a) * q, 1.6 - a * 0.08]); }
  const hasta = Math.round(puntos.length * crece);
  const van = puntos.slice(0, hasta);
  if (!van.length) return;
  // (la punta, siempre fina: es por donde crece)
  van.forEach(([px, py, g], i) => { const q = Math.min(g, 0.5 + (hasta - i) * 0.09); for (let dy = -q; dy <= q; dy++) for (let dx = -q; dx <= q; dx++) if (dx * dx + dy * dy <= q * q) l.poner(Math.round(px + dx), Math.round(py + dy), oscuro); });
  for (const [px, py] of van) l.poner(Math.round(px), Math.round(py), claro);
  for (const [k, cual] of [[16, -1], [28, 1], [40, -1]]) if (hasta > k + 6) { const [px, py] = puntos[k]; for (const [dx, dy] of [[2, 0], [3, -1], [4, -1], [3, 0]]) l.poner(Math.round(px + dx * cual), Math.round(py + dy), dy ? brote : hoja); }
  for (const k of [58, 68, 80, 96]) if (hasta > k + 4) { const [px, py] = puntos[k]; disco(l, Math.round(px + lado), Math.round(py - 2), 1, brote); }
  if (crece < 0.98) { const [px, py] = van[van.length - 1]; l.poner(Math.round(px), Math.round(py), "#ffffff"); }
}

// El remolino del fondo: una espiral de dos brazos vista de lado; fase (0…1), lo que ha girado
function remolino(l, cx, cy, radio, fase) {
  for (let y = 0; y < l.alto; y++) for (let x = 0; x < l.ancho; x++) {
    const [dx, dy] = [x - cx, (y - cy) * 1.75];
    const r = Math.hypot(dx, dy);
    if (r > radio) continue;
    const v = Math.sin(2 * Math.atan2(dy, dx) - 5.2 * Math.log(r + 7) + 2 * Math.PI * fase);
    const fuerza = (1 - r / radio) ** 0.7 * (0.5 + 0.5 * v);
    if (r < 9) { if (umbral(x, y) < 1.25 - r / 9) l.poner(x, y, r < 4 ? "#ffffff" : "#f0ccff", 0.9); } else if (v > -0.15 && umbral(x, y) < fuerza * 1.15) l.poner(x, y, v > 0.72 ? "#e6b4ff" : v > 0.3 ? "#a66af0" : "#6c4cd0", 0.72);
  }
}

// El lienzo tumbado: lo que se pinta de pie sale de lado, mirando a la izquierda (o, con reves, a la derecha)
const tumbado = (l, reves = false) => ({ ...l, ancho: l.alto, alto: l.ancho, poner: (x, y, c, a) => l.poner(reves ? l.ancho - 1 - y : y, x, c, a) });

// Una cascada que sube: sale de un charco en (cx, base) y, arriba, se deshace en gotas. fase (0…1): por dónde va el agua
function cascadaQueSube(l, cx, base, alto, medio, fase, azar) {
  const VETAS = 24; // (cada cuánto se repite: cuatro fases de 6)
  const vetas = Array.from({ length: medio * 2 }, () => [Math.round((azar() * 2 - 1) * (medio - 1)), Math.floor(azar() * VETAS), 6 + Math.floor(azar() * 9), azar() < 0.75]);
  for (let k = 0; k < alto; k++) {
    const t = k / alto;
    for (let dx = -medio; dx <= medio; dx++) {
      if (umbral(cx + dx, base - k) > 2.5 - t * 2.6) continue;
      const veta = vetas.find(([x, y, largo]) => x === dx && vuelta(k - y - Math.round(fase * VETAS), VETAS) < largo);
      const canto = Math.abs(dx) === medio;
      l.poner(cx + dx, base - k, canto ? "#f0ffff" : veta ? (veta[3] ? "#f2ffff" : "#3a86cc") : dx < -medio / 3 ? "#a8f0fa" : dx > medio / 2 ? "#4aa0dc" : "#6cc8f0", (canto ? 0.85 : veta ? 0.92 : 0.72) * (1 - t * 0.35));
    }
  }
  // Las gotas que se escapan, y el charco con su espuma
  for (let i = 0; i < 7; i++) { const [x, y] = [Math.round((azar() * 2 - 1) * (medio + 5)), Math.floor(azar() * VETAS * 2)]; const k = vuelta(y + Math.round(fase * VETAS), VETAS * 2); l.poner(cx + x, base - 3 - k, k % 3 ? "#d4fbff" : "#ffffff", 0.95 - k / 90); }
  for (let dx = -medio - 6; dx <= medio + 6; dx++) for (let dy = -1; dy <= 1; dy++) if (Math.abs(dx) < medio + 7 - Math.abs(dy) * 4) l.poner(cx + dx, base + dy, dy < 0 ? "#d4fbff" : umbral(cx + dx, dy + 2) < 0.5 ? "#6cc8f0" : "#4aa0dc");
  for (let dx = -medio - 3; dx <= medio + 3; dx += 2) l.poner(cx + dx, base - 1 - (vuelta(dx * 3 + Math.round(fase * 4), 4) === 0 ? 2 : vuelta(dx + Math.round(fase * 4), 2)), "#ffffff");
}

// Una burbuja de allí: dentro se ve, del derecho, un trozo del mundo de siempre. que: 0, un prado; 1, el mar al atardecer; 2, la nieve; 3, un
// pueblo de noche
function burbujaDelMundo(l, cx, cy, r, que) {
  for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) {
    const d = Math.hypot(x, y);
    if (d > r + 0.3) continue;
    const [u, v] = [x / r, y / r];
    let c;
    if (que === 0) { const loma = 0.28 - 0.22 * Math.cos((u - 0.35) * 2.4); c = Math.hypot(u + 0.3, (v - loma + 0.52) * 1.1) < 0.3 ? "#2f8a48" : Math.abs(u + 0.3) < 0.09 && v > -0.2 && v < loma + 0.1 ? "#7a5230" : v > loma ? (umbral(x + 16, y + 16) < 0.4 ? "#4cae54" : "#74d066") : Math.hypot(u - 0.42, (v + 0.42) * 1.9) < 0.3 ? "#ffffff" : v < -0.2 ? "#6cc0ff" : "#a8e0ff"; }
    if (que === 1) c = v > 0.18 ? (Math.abs(u) < 0.24 && (y & 1) ? "#ffe8a0" : umbral(x + 16, y + 16) < 0.4 ? "#3a6cc8" : "#2f58b0") : Math.hypot(u, v - 0.1) < 0.4 ? "#fff0a8" : v < -0.3 ? "#ff8a78" : "#ffc07a";
    if (que === 2) { const cima = -0.42 + Math.abs(u - 0.05) * 1.25; c = v > 0.42 ? "#ffffff" : v > cima ? (v < cima + 0.3 ? "#ffffff" : u < 0.05 ? "#8aa0d8" : "#6478b4") : v < -0.35 ? "#7cc4ff" : "#c0e6ff"; }
    if (que === 3) { const casa = [[-0.62, 0.3, 0.1], [-0.08, 0.32, -0.12], [0.5, 0.3, 0.16]].find(([a, b]) => Math.abs(u - a) < b * 0.9); c = casa && v > casa[2] ? (Math.abs(u - casa[0]) < 0.13 && v > casa[2] + 0.18 && v < casa[2] + 0.5 ? "#ffd870" : "#3c2f74") : v > 0.72 ? "#241c52" : (x * 7 + y * 5) % 17 === 0 ? "#ffffff" : v < -0.2 ? "#23348c" : "#3c56b8"; }
    l.poner(cx + x, cy + y, d > r - 0.9 ? (x + y < 0 ? "#f4fdff" : "#9ac8f8") : c);
  }
  // El brillo del cristal
  for (const [dx, dy] of [[-0.5, -0.5], [-0.36, -0.62], [-0.62, -0.32]]) l.poner(Math.round(cx + dx * r), Math.round(cy + dy * r), "#ffffff");
  l.poner(Math.round(cx + 0.5 * r), Math.round(cy + 0.52 * r), "#ffffff", 0.8);
}

// La bruma del borde: un banco de niebla con crestas, más clara en el filo y deshaciéndose hacia fuera (cuelga del canto de arriba: para el de abajo, con espejado)
function brumaDelBorde(l, alto, [filo, medio, hondo], fases) {
  for (let x = 0; x < l.ancho; x++) {
    const a = (2 * Math.PI * x) / l.ancho;
    const h = alto * (0.55 + 0.25 * Math.sin(a * 3 + fases[0]) + 0.2 * Math.abs(Math.sin(a * 4 + fases[1])));
    for (let y = 0; y < h; y++) { const t = y / h; if (umbral(x, y) < 1.15 - t * 0.75) l.poner(x, y, t > 0.82 ? filo : t > 0.45 ? medio : hondo, 0.62); }
  }
}

// La sombra de Giratina (forma Origen) volando hacia la derecha: el busto, calcado de su ilustración oficial (en sus medidas: el yelmo con sus
// tres puntas, las placas doradas del cuello y las de debajo), y el cuerpo, estirado, con sus púas; las seis alas, como cintas, con una garra
// al final. fase (0…1): por dónde va la ondulación, que corre de la cabeza a la cola. Se le ven el ojo y, muy apagadas, las franjas y las placas
const BUSTO_GIRATINA = {
  cuello: [[113, 98], [163, 120], [146, 150], [136, 180], [134, 230], [104, 252], [58, 236], [70, 160], [95, 128]],
  papada: [[160, 122], [194, 130], [187, 146], [173, 157], [179, 166], [170, 174], [177, 190], [164, 204], [149, 213], [151, 195], [136, 181], [142, 148]],
  placas: [[[112, 98], [86, 72], [92, 94], [56, 97], [66, 126], [119, 155]], [[60, 118], [31, 123], [44, 156], [98, 178], [88, 140]], [[44, 152], [13, 160], [40, 204], [95, 210], [84, 176]]],
  yelmo: [[88, 34], [155, 70], [156, 58], [163, 38], [170, 60], [177, 62], [168, 16], [188, 40], [204, 62], [215, 92], [212, 118], [201, 137], [190, 129], [163, 124], [140, 108], [115, 102], [110, 80], [100, 56]]
};
function sombraDeGiratina(l, cx, cy, e, fase, { alasLejos, alas, cuerpo, franja, placa, filo, garra, ojo }) {
  const { ancho, alto } = l;
  const M = new Array(ancho * alto).fill(null); // en cada píxel, [de qué es, sus colores]
  const pinta = (x, y, que) => { if (x >= 0 && y >= 0 && x < ancho && y < alto) M[y * ancho + x] = que; };
  const mancha = (u, v, r, que) => {
    const [x0, y0, q] = [cx + u * e, cy + v * e, Math.max(0.5, r * e)];
    for (let y = Math.floor(y0 - q); y <= y0 + q; y++) for (let x = Math.floor(x0 - q); x <= x0 + q; x++) if (Math.hypot(x + 0.5 - x0, y + 0.5 - y0) <= q) pinta(x, y, que);
  };
  const punta = (u, v, a, largo, r, que) => { for (let k = 0; k <= 1; k += 0.04) mancha(u + Math.cos(a) * largo * k, v + Math.sin(a) * largo * k, r * (1 - k), que); };
  const lomo = (s) => [28 - 86 * s, 12 + 5 * Math.sin(s * Math.PI) + (0.6 + 7.5 * s) * Math.sin(2 * Math.PI * (1.05 * s - fase))];
  const grueso = (s) => (s < 0.3 ? 5.6 + 1.1 * Math.sin((s / 0.3) * Math.PI * 0.5) : 6.7 * (1 - ((s - 0.3) / 0.7) ** 1.3) + 0.8);
  const giro = (s) => { const [[a, b], [c, d]] = [lomo(Math.max(0, s - 0.02)), lomo(Math.min(1, s + 0.02))]; return Math.atan2(d - b, c - a); }; // (hacia la cola)
  // El busto va con el principio del cuerpo: el (96, 226) de la ilustración, en lomo(0)
  const [bu, bv] = lomo(0);
  const F = 0.168;
  const deArte = ([x, y]) => [bu + (x - 96) * F, bv + (y - 226) * F];
  const poligono = (puntos, que) => {
    const P = puntos.map(deArte).map(([u, v]) => [cx + u * e, cy + v * e]);
    for (let y = 0; y < alto; y++) for (let x = 0; x < ancho; x++) {
      let dentro = false;
      for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [[a, b], [c, d]] = [P[i], P[j]]; if ((b > y + 0.5) !== (d > y + 0.5) && x + 0.5 < ((c - a) * (y + 0.5 - b)) / (d - b) + a) dentro = !dentro; }
      if (dentro) pinta(x, y, que);
    }
  };
  // Un ala: [de dónde sale (en la ilustración), cuánto sube, largo, desfase]
  const ala = ([x, y, sube, largo, d], colores, n) => {
    const [u0, v0] = deArte([x, y]);
    const donde = (t) => [u0 - largo * t, v0 - sube * (1 - (1 - t) ** 2.3) + 3.6 * t ** 0.8 * Math.sin(2 * Math.PI * (0.95 * t - fase + d))];
    for (let t = 0; t <= 1; t += 0.01) mancha(...donde(t), 1.6 + 1.7 * Math.min(1, t * 1.5) - 0.7 * Math.max(0, t - 0.85) / 0.15, ["ala" + n, colores]);
    const [[a, b], [c, f]] = [donde(0.9), donde(1)];
    punta(c + 1, f, Math.atan2(f - b, c - a) - 0.12, 8, 2.5, ["garra", [garra, garra]]);
  };
  [[134, 50, 13, 36, 0.62], [90, 90, 9, 50, 0.4], [50, 150, 4, 46, 0.18]].forEach((una, n) => ala(una, alasLejos, n));
  // El cuerpo, de la cola al cuello, con sus púas (de dos en dos) y sus franjas
  const PUAS = [[0.24, 11], [0.5, 12], [0.62, 10], [0.84, 9], [0.95, 8]];
  for (const [s, largo] of PUAS) { const [u, v] = lomo(s); const a = giro(s) + 1.05; punta(u + Math.cos(a) * grueso(s) * 0.55, v + Math.sin(a) * grueso(s) * 0.55, a, largo, 2.9, ["pua", cuerpo]); }
  punta(...lomo(0.98), giro(1), 9, 1.6, ["cuerpo", cuerpo]);
  for (let s = 1; s >= 0; s -= 0.003) mancha(...lomo(s), grueso(s), ["cuerpo", [[0.07, 0.1], [0.14, 0.17], [0.36, 0.39], [0.48, 0.51], [0.76, 0.79], [0.88, 0.905]].some(([a, b]) => s > a && s < b) ? franja : cuerpo]);
  for (const [s, largo] of PUAS) { const [u, v] = lomo(s); const a = giro(s) - 1.05; punta(u + Math.cos(a) * grueso(s) * 0.55, v + Math.sin(a) * grueso(s) * 0.55, a, largo, 2.9, ["pua", cuerpo]); }
  [[104, 60, 17, 62, 0.5], [64, 112, 10, 68, 0.25], [36, 170, 3, 60, 0]].forEach((una, n) => ala(una, alas, n + 3));
  poligono(BUSTO_GIRATINA.papada, ["papada", placa]);
  poligono(BUSTO_GIRATINA.cuello, ["cuerpo", cuerpo]);
  for (const [a, b] of [[136, 146], [164, 174], [192, 202]]) poligono([[112, a - 4], [142, a + 4], [138, b + 3], [106, b - 4]], ["cuerpo", franja]);
  BUSTO_GIRATINA.placas.toReversed().forEach((p, n) => poligono(p, ["placa" + n, placa]));
  poligono(BUSTO_GIRATINA.yelmo, ["yelmo", placa]);
  const que = (x, y) => (x < 0 || y < 0 || x >= ancho || y >= alto || !M[y * ancho + x] ? "" : M[y * ancho + x][0]);
  for (let y = 0; y < alto; y++) for (let x = 0; x < ancho; x++) {
    if (!M[y * ancho + x]) continue;
    const [cual, [liso, hilo]] = M[y * ancho + x];
    const encima = que(x, y - 1);
    l.poner(x, y, cual !== "garra" && encima !== cual && encima !== "garra" ? (encima ? filo[1] : filo[0]) : (x + y * 2) % 5 === 0 ? hilo : liso);
  }
  const [ox, oy] = deArte([176, 97]).map((v, i) => Math.round([cx, cy][i] + v * e - 0.5));
  for (const [dx, dy, a] of [[-1, -1, 0.75], [0, 0, 1], [1, 0, 1], [2, 1, 0.75]]) l.poner(ox + dx, oy + dy, dx || dy ? ojo : "#ffe0d8", a);
}

// ----- Faro en la noche -----

// El faro (cx; base: el pie; alto: hasta la barandilla): la torre a franjas, la sala de la lámpara, abierta y encendida, y su cúpula
function faro(l, cx, base, alto, sala) {
  for (let k = 0; k < alto; k++) {
    const m = Math.round(12 - (k / alto) * 3);
    const franja = Math.floor((alto - k + 5) / 7) % 2 === 0;
    for (let dx = -m; dx <= m; dx++) l.poner(cx + dx, base - k, franja ? (dx < -m + 4 ? "#ff7a78" : dx > m - 6 ? "#a02c48" : "#dc4454") : dx < -m + 4 ? "#ffffff" : dx > m - 6 ? "#a8acd8" : "#e6e6fa");
  }
  for (const y of [9, 23]) if (y < alto - 8) { rect(l, cx - 2, base - alto + y, 4, 6, "#2a2858"); rect(l, cx - 1, base - alto + y + 1, 2, 4, "#ffd87a"); }
  const piso = base - alto;
  rect(l, cx - 21, piso - 1, 43, 3, "#4a4684");
  // La sala por dentro: el cristal de atrás, con la noche al otro lado, y el resplandor de la cola de Ampharos
  for (let y = 0; y < sala; y++) for (let dx = -18; dx <= 18; dx++) { const f = 1.1 - Math.hypot(dx - 12, y - 9) / 14; l.poner(cx + dx, piso - 2 - y, umbral(cx + dx, y) < f - 0.4 ? "#f09a48" : umbral(cx + dx, y) < f ? "#8a4a78" : "#1c1a50"); }
  for (const dx of [-10, 9]) rect(l, cx + dx, piso - 1 - sala, 1, sala, "#34327c");
  // La cúpula, con el alero encendido por debajo
  for (let k = 0; k < 7; k++) { const m = Math.round(Math.sqrt(1 - (k / 7.6) ** 2) * 22); for (let dx = -m; dx <= m; dx++) l.poner(cx + dx, piso - 2 - sala - k, k === 0 ? "#ffc85a" : dx < -m * 0.45 ? "#ff7a78" : dx > m * 0.5 ? "#a02c48" : "#dc4454"); }
  rect(l, cx - 1, piso - 11 - sala, 3, 3, "#ffd87a");
}

// Lo de delante de la sala, que tapa a Ampharos: los pilares, el cristal (con su reflejo) y el antepecho con su barandilla. piso: la fila del suelo
function frenteDelFaro(l, cx, piso, sala) {
  for (const y of [0, 1, 2, 3, 4, 5, 6]) for (const [x0, largo] of [[10, 1], [12, 2]]) for (let j = 0; j < largo; j++) l.poner(cx + x0 + y + j - 2, piso - sala + 9 - y, "#ffffff", 0.4);
  for (const dx of [-19, 18]) { rect(l, cx + dx, piso - 1 - sala, 2, sala, "#4a4684"); rect(l, cx + dx, piso - 1 - sala, 1, sala, "#8a88c8"); }
  rect(l, cx - 22, piso - 8, 45, 2, "#e6e6fa");
  for (let dx = -20; dx <= 20; dx += 5) rect(l, cx + dx, piso - 6, 1, 4, "#e6e6fa");
  rect(l, cx - 22, piso - 2, 45, 1, "#e6e6fa");
  rect(l, cx - 21, piso - 1, 43, 3, "#4a4684");
  rect(l, cx - 21, piso - 1, 43, 1, "#8a88c8");
}

// El haz del faro cuando mira hacia «giro» (radianes: 0, a la derecha; un cuarto de vuelta, hacia ti), y el que sale por detrás: más
// ancho y más bajo cuanto más se acerca; si mira de frente, deslumbra
function hazDelFaro(l, cx, cy, giro, largo) {
  const haces = [giro, giro + Math.PI].map((a) => {
    const [tx, ty] = [Math.cos(a) * largo, Math.sin(a) * (Math.sin(a) > 0 ? 26 : 14)];
    const mide = Math.hypot(tx, ty);
    return [tx / mide, ty / mide, mide, 14 + 9 * Math.sin(a)];
  });
  const deslumbra = 13 + 24 * Math.max(0, Math.sin(giro)) ** 5;
  for (let y = 0; y < l.alto; y++) for (let x = 0; x < l.ancho; x++) {
    const [dx, dy] = [x - cx, y - cy];
    let fuerza = Math.max(0, 1 - Math.hypot(dx, dy) / deslumbra) * 1.2;
    for (const [ux, uy, mide, ancho] of haces) {
      const t = (dx * ux + dy * uy) / mide;
      if (t <= 0 || t >= 1) continue;
      const d = Math.abs(dx * uy - dy * ux) / (3 + ancho * t);
      if (d < 1) fuerza = Math.max(fuerza, (1 - t) ** 0.7 * (d < 0.5 ? 1 : 0.6));
    }
    if (fuerza > 0 && umbral(x, y) < fuerza * 1.1) l.poner(x, y, fuerza > 0.66 ? "#fff6b8" : "#ffdc6a", 0.4 + 0.34 * Math.min(1, fuerza));
  }
}

// Lo que el haz enciende en el mar cuando mira hacia «giro»: los destellos por donde pasa (cx: donde está el faro)
function destellosDelFaro(l, cx, giro, azar) {
  for (let i = 0; i < 190; i++) {
    const [x, k, mide] = [Math.floor(azar() * l.ancho), azar(), 2 + Math.floor(azar() * 5)];
    let falta = Math.abs(Math.atan2((k - 0.35) * 90, x - cx) - giro) % Math.PI;
    falta = Math.min(falta, Math.PI - falta);
    if (falta < 0.36) rect(l, x, 1 + Math.floor(k * (l.alto - 2)), mide, 1, falta < 0.18 ? "#fff6c8" : "#ffd060", 0.92);
  }
}

// ----- Las posturas y lo que se mueve en los de los Pokémon -----

// Las posturas de un Pokémon, cada una con su propio dibujo, en capas que se turnan (ver turnos): todas del mismo tamaño y
// apoyadas en el mismo punto. De cada una: filas, corre (a un lado) y sube (sobre ese punto)
function dibujosDe(nombre, colores, sitio, lista) {
  const w = Math.max(...lista.map(({ filas, corre = 0 }) => filas[0].length + 2 * Math.abs(corre)));
  const h = Math.max(...lista.map(({ filas, sube = 0 }) => filas.length + sube));
  return lista.map(({ filas, corre = 0, sube = 0 }, k) => ({
    nombre: `${nombre}-${k}`, ancho: w + 8, alto: h + 8, repetir: "no", recortar: true, sitio: { lado: "centro", desde: "abajo", ...sitio }, sinBordar: true, apartada: k > 0,
    pintar(l) { bordadoDe(l, filas, colores, Math.round((l.ancho - filas[0].length) / 2) + corre, l.alto - 4 - sube, () => 0); }
  }));
}

// Mover capas a lo ancho en curva: por el nombre de cada una, por dónde va (t: de 0 a 1), en n momentos
const aLoAncho = (nombre, duracion, n, mueve) => ({ nombre, eje: "x", duracion, pasos: 1, paradas: repartidos(n), mueve });

// ----- Garras en la nieve -----

// Tres marcas de garra en diagonal, clavadas en la madera
function marcasDeGarra(l, x, y, largo, [fuera, dentro], a = 1) {
  for (const dx of [0, 5, 10]) for (let k = 0; k < largo; k++) {
    const g = k > 1 && k < largo - 2 ? 2 : 1;
    for (let j = 0; j < g; j++) l.poner(x + dx - Math.round(k * 0.45) + j, y + k, j || g === 1 ? fuera : dentro, a);
  }
}

// ----- Viento de algodón -----

// ----- Barco hundido -----

// El casco de un galeón, recostado en la arena (visto de lado, inclinado), con sus ojos de buey encendidos, el boquete y las algas;
// (cx, cy): el centro de la cubierta
function pecio(l, cx, cy, azar) {
  const an = -0.13;
  const [co, se] = [Math.cos(an), Math.sin(an)];
  const cubierta = (u) => 9 + 9 * (u / 78) ** 2 + (u > 40 ? 15 : 0) + (u < -62 ? 6 : 0);
  const quilla = (u) => -30 * Math.max(0, 1 - Math.abs((u + 2) / 80) ** 3.2);
  const BUEYES = [[-48, 0], [-28, 1], [30, 1], [52, 12], [66, 13], [52, 0]];
  for (let y = 0; y < l.alto; y++) for (let x = 0; x < l.ancho; x++) {
    const [dx, dy] = [x - cx, cy - y];
    const [u, v] = [dx * co - dy * se, dx * se + dy * co];
    if (u < -80 || u > 78 || v > cubierta(u) || v < quilla(u)) continue;
    const d = cubierta(u) - v;
    const hueco = Math.hypot((u - 2) / 1.5, v + 3) + Math.sin(u * 1.7 + v) * 1.6 + Math.cos(v * 2.3) * 1.1;
    const tabla = vuelta(Math.floor(v), 6);
    const fila = Math.floor((v + 60) / 6);
    const junta = vuelta(Math.floor(u) + fila * 11, 27) === 0;
    let color = d < 2 ? "#c0986a" : d < 4 ? "#7a5638" : tabla === 0 || junta ? "#33302e" : tabla === 5 ? "#8a6a4c" : umbral(x, y) < 0.35 ? "#5c483a" : "#6c5442";
    if (hueco < 9) color = hueco < 7.4 ? (vuelta(Math.floor(u), 7) === 0 && v > -6 ? "#3a2c26" : "#0c1a22") : "#a07c58";
    if (v < quilla(u) + 5 + Math.sin(u * 0.6) * 2 && hueco >= 9) color = umbral(x, y) < 0.5 ? "#2f6a54" : "#24503f";
    l.poner(x, y, color);
  }
  for (const [u, v] of BUEYES) {
    const [x, y] = [Math.round(cx + u * co + v * se), Math.round(cy - (-u * se + v * co))];
    disco(l, x, y, 4, "#c89a4a");
    disco(l, x, y, 3, "#3a2c1c");
    disco(l, x, y, 2, "#9affd8");
    l.poner(x - 1, y - 1, "#ffffff");
  }
  // Los palos: el mayor, con lo que queda de la vela, y el de delante, roto
  const base = (u) => [Math.round(cx + u * co + cubierta(u) * se), Math.round(cy - (-u * se + cubierta(u) * co))];
  const [mx, my] = base(-6);
  for (let k = 0; k < 62; k++) rect(l, mx - Math.round(k * 0.14) - 1, my - k, 3, 1, k % 9 === 0 ? "#3a2c22" : "#7a5a3e");
  rayaEntre(l, [mx - 30, my - 38], [mx + 22, my - 45], "#5a4230", 2);
  for (let i = 0; i < 46; i++) {
    const x = mx - 27 + i;
    const arriba = Math.round(my - 37 - i * 0.135);
    const largo = 24 - Math.round(Math.abs(Math.sin(i * 0.42)) * 7 + (vuelta(i, 13) < 4 ? 7 : 0));
    for (let k = 0; k < largo; k++) if (Math.hypot(i - 31, k - 9) > 4.4 && Math.hypot(i - 12, k - 14) > 3) l.poner(x + Math.round(Math.sin(k / 6) * 1.5), arriba + k, vuelta(i, 11) < 2 ? "#7ab0a4" : k > largo - 3 ? "#6a9c94" : "#a8d0c0");
  }
  const [px, py] = base(-52);
  for (let k = 0; k < 17 - 2; k++) rect(l, px - Math.round(k * 0.2) - 1, py - k, 3, 1, k > 12 ? "#a88460" : "#7a5a3e");
  for (let i = 0; i < 9; i++) { const u = -70 + i * 15 + azar() * 6; const [x, y] = base(u); for (let k = 0; k < 4 + azar() * 6; k++) l.poner(x + Math.round(Math.sin(k) * 0.8), y + k, k % 2 ? "#4aa078" : "#357a5c"); }
}

// Un alga larga que ondula (k: el momento)
function algaLarga(l, x, base, alto, k, [oscuro, claro]) {
  for (let y = 0; y < alto; y++) {
    const cx = x + Math.round(Math.sin(y / 7 + (k * Math.PI) / 2) * (y / alto) * 3.4);
    l.poner(cx, base - y, oscuro); l.poner(cx + 1, base - y, claro);
    if (y % 6 === 3 && y < alto - 4) { const s = y % 12 === 3 ? 1 : -1; for (let j = 1; j < 4; j++) l.poner(cx + (s > 0 ? 1 : 0) + s * j, base - y - Math.floor(j / 2), claro); }
  }
}

// ----- Tienda Pokémon -----

// Una Poké Ball grande y lustrosa: [arriba, luz, sombra]; dibujo: lo que lleva encima
function bolaGrande(l, cx, cy, r, [color, luz, sombra], extra = null) {
  for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) {
    const d = Math.hypot(x, y);
    if (d > r + 0.3) continue;
    const arriba = y < 0;
    l.poner(cx + x, cy + y, Math.abs(y) < 1 ? "#2a2438" : arriba ? (Math.hypot(x + r * 0.35, y + r * 0.45) < r * 0.28 ? luz : x > r * 0.45 ? sombra : color) : x > r * 0.4 ? "#c8cce0" : "#ffffff");
  }
  if (extra) extra(cx, cy);
  disco(l, cx, cy, Math.max(2, Math.round(r * 0.32)), "#2a2438");
  disco(l, cx, cy, Math.max(1, Math.round(r * 0.32) - 1), "#ffffff");
}

// ----- Medallas de gimnasio -----

// Un color más oscuro (k < 1) o más claro (k > 1: hacia el blanco)
const tonoDe = (hex, k) => `#${rgb(hex).map((v) => Math.max(0, Math.min(255, Math.round(k <= 1 ? v * k : v + (255 - v) * (k - 1)))).toString(16).padStart(2, "0")).join("")}`;

// Una loma redonda, una casita y un árbol de copa redonda, para los paisajes de las regiones
function loma(l, cx, base, media, alto, color, luz) {
  for (let dx = -media; dx <= media; dx++) {
    const h = Math.round(alto * Math.cos((dx / media) * (Math.PI / 2)) ** 0.8);
    for (let y = 0; y < h; y++) l.poner(cx + dx, base - y, y > h - 3 ? luz : color);
  }
}
function casita(l, cx, base, media, alto, [tejado, tejadoLuz], pared = "#fff4e0") {
  rect(l, cx - media + 1, base - alto + 1, media * 2 - 1, alto, pared);
  rect(l, cx + Math.round(media * 0.4), base - alto + 1, media - Math.round(media * 0.4), alto, tonoDe(pared, 0.86));
  const h = Math.round(media * 0.8);
  for (let y = 0; y < h; y++) rect(l, cx - media - 1 + y, base - alto - y, (media + 1 - y) * 2 + 1, 1, y % 3 === 2 ? tejadoLuz : tejado);
  rect(l, cx - 1, base - 4, 3, 5, "#8a5a3a");
  l.poner(cx - media + 3, base - alto + 4, "#6ab0dc"); l.poner(cx - media + 3, base - alto + 5, "#6ab0dc");
}
// El cojín de raso de cada región, en el medallero: su color y su brillo
const RASOS_MEDALLAS = [["#9c2438", "#c2405a"], ["#8a5a14", "#b8842e"], ["#14724e", "#2c9a6c"], ["#3a5aa4", "#5c80cc"], ["#3c3c4a", "#5c5c70"], ["#a83a72", "#cc5c94"], ["#5a2c86", "#7c48ac"], ["#b05a1e", "#d67e3a"]];

// Un marco dorado de w × h, de g píxeles de grueso, con su luz arriba y su sombra abajo
function marcoDorado(l, x, y, w, h, g = 3) {
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const e = Math.min(i, j, w - 1 - i, h - 1 - j);
    if (e >= g || i + j < 1 || w - 1 - i + j < 1 || i + h - 1 - j < 1 || w - 1 - i + h - 1 - j < 1) continue;
    const luz = Math.min(i, j) <= Math.min(w - 1 - i, h - 1 - j);
    l.poner(x + i, y + j, e === 0 ? "#6e4712" : e === g - 1 ? (luz ? "#a86e1c" : "#ffe9a0") : luz ? "#ffe08a" : "#d89a30");
  }
}

// ----- Viento de algodón -----

// Un molinillo de campo, de pie en base: la torre blanca, su caperuza y las cuatro aspas de tela (giro, en radianes; r: lo que miden)
function molinillo(l, cx, base, alto, giro, r, soloAspas = null) {
  if (soloAspas !== true) {
    for (let y = 0; y < alto; y++) { const m = 3 + Math.round((1 - y / alto) * alto * 0.13); for (let dx = -m; dx <= m; dx++) l.poner(cx + dx, base - y, dx > m * 0.35 ? "#dcc8b4" : "#fffaf0"); }
    for (let y = 0; y < 5; y++) rect(l, cx - 4 + y, base - alto - y, 9 - y * 2, 1, y > 2 ? "#f08a78" : "#d85a50");
    rect(l, cx - 1, base - 5, 3, 6, "#9a5a34"); rect(l, cx, base - Math.round(alto * 0.55), 1, 3, "#6a90b8");
  }
  if (soloAspas === false) return;
  const cy = base - alto + 1;
  for (let k = 0; k < 4; k++) {
    const a = giro + (k * Math.PI) / 2;
    const [ux, uy] = [Math.cos(a), Math.sin(a)];
    for (let d = 1; d <= r; d += 0.5) {
      if (d > r * 0.25) for (let j = 0.5; j <= Math.max(2.4, r * 0.3); j += 0.5) l.poner(Math.round(cx + ux * d - uy * j), Math.round(cy + uy * d + ux * j), Math.round(d) % 5 === 0 ? "#b0c8e4" : "#ffffff");
      l.poner(Math.round(cx + ux * d), Math.round(cy + uy * d), "#8a5a3c");
    }
  }
  disco(l, cx, cy, 1, "#f0b040");
}

// La corriente de aire: por dónde va (x, desde el centro de la tarjeta; t, en vueltas de su dibujo, de 256), para dibujarla y para que lo que
// lleva suba y baje con ella
const CORRIENTE = { ancho: 256, alto: 9 };
const corriente = (x, t) => Math.round(-CORRIENTE.alto * Math.sin(2 * Math.PI * (x / CORRIENTE.ancho - t)));

// ----- Vidriera -----

// Una ventana de arco con su vidriera: en trozos de cristal alrededor del dibujo (filas y colores, centrado a «sube» de la base), con el plomo del mismo
// tono que cada cristal, pero más oscuro. tonos: del centro hacia fuera, cada aro con los suyos
function vidriera(l, cx, base, media, alto, tonos, { filas = null, colores = null, sube = alto * 0.45, n = 12, paso = 10 } = {}) {
  const k = 0.3;
  const spring = alto - media * Math.sqrt(1 + 2 * k);
  const dentro = (dx, h, m) => h >= 0 - (m - media) && (h <= spring ? Math.abs(dx) <= m : Math.hypot(Math.abs(dx) + k * media, h - spring) <= (1 + k) * media + (m - media));
  for (let h = -4; h <= alto + 4; h++) for (let dx = -media - 4; dx <= media + 4; dx++) {
    const [x, y] = [cx + dx, base - h];
    if (!dentro(dx, h, media + 3)) continue;
    if (!dentro(dx, h, media + 2)) { l.poner(x, y, dx < 0 ? "#b8a4ec" : "#7a68b8"); continue; }
    if (!dentro(dx, h, media + 1)) { l.poner(x, y, "#54448c"); continue; }
    if (!dentro(dx, h, media)) { l.poner(x, y, dx < 0 ? "#ffe9a0" : "#dca83c"); continue; }
    const [ux, uy] = [dx, h - sube];
    const d = Math.hypot(ux, uy * 0.92);
    const aro = Math.min(tonos.length - 1, Math.floor(d / paso));
    const trozos = aro ? n : 1;
    const u = ((Math.atan2(uy, ux) / (2 * Math.PI) + 1 + (aro % 2 ? 0 : 0.5 / n)) % 1) * trozos;
    const i = Math.floor(u);
    const orilla = Math.min(aro ? d - aro * paso : 9, aro < tonos.length - 1 ? (aro + 1) * paso - d : 9, aro ? (Math.min(u - i, 1 - u + i) / trozos) * 2 * Math.PI * d : 9);
    const color = tonos[aro][(i * 5 + aro) % tonos[aro].length];
    l.poner(x, y, orilla < 0.55 ? tonoDe(color, 0.66) : vuelta(x + y * 2 + i * 7, 19) < 3 ? tonoDe(color, 1.32) : color);
  }
  if (!filas) return;
  const [x0, y0] = [cx - Math.round(filas[0].length / 2), base - Math.round(sube) - Math.round(filas.length / 2)];
  // Un filo de luz alrededor de la figura, y la figura
  filas.forEach((f, y) => [...f].forEach((c, x) => { if (c !== ".") for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) l.poner(x0 + x + a, y0 + y + b, "#fff6cc"); }));
  mapa(l, x0, y0, filas, colores);
}

// ----- Pokédex -----

// Letras de 3 × 5 para la pantalla
const LETRITAS = {
  A: ".a.a.aaaaa.aa.a", B: "aa.a.aaa.a.aaa.", L: "a..a..a..a..aaa", N: "aa.a.aa.aa.aa.a", R: "aa.a.aaa.a.aa.a", S: ".aaa...a...aaa.", U: "a.aa.aa.aa.aaaa", 0: "aaaa.aa.aa.aaaa", 1: ".a.aa..a..a.aaa", 4: "a.aa.aaaa..a..a", 7: "aaa..a.a..a..a.", ".": ".............a.", C: ".aaa..a..a...aa", D: "aa.a.aa.aa.aaa.", E: "aaaa..aa.a..aaa", H: "a.aa.aaaaa.aa.a", I: "aaa.a..a..a.aaa", M: "a.aaaaaaaa.aa.a", Q: ".a.a.aa.aaaa.aa", T: "aaa.a..a..a..a."
};
function letritas(l, x, y, texto, color) {
  [...texto].forEach((c, i) => { if (LETRITAS[c]) mapa(l, x + i * 4, y, [0, 1, 2, 3, 4].map((f) => LETRITAS[c].slice(f * 3, f * 3 + 3)), { a: color }); });
}

// Girar un dibujo unos pocos grados sin que se le caiga ningún píxel (tres empujones: a lo ancho, a lo alto y a lo ancho)
function girado(filas, grados) {
  if (!grados) return filas;
  const a = (grados * Math.PI) / 180;
  const [h, w] = [filas.length, filas[0].length];
  const [m, W, H] = [12, w + 24, h + 24];
  let puntos = [];
  filas.forEach((f, y) => [...f].forEach((c, x) => { if (c !== ".") puntos.push([x - w / 2 + 0.5, y - h / 2 + 0.5, c]); }));
  const [ta, sa] = [-Math.tan(a / 2), Math.sin(a)];
  puntos = puntos.map(([x, y, c]) => [x + Math.round(ta * y), y, c]).map(([x, y, c]) => [x, y + Math.round(sa * x), c]).map(([x, y, c]) => [x + Math.round(ta * y), y, c]);
  const sale = Array.from({ length: H }, () => Array(W).fill("."));
  for (const [x, y, c] of puntos) sale[Math.round(y + h / 2 - 0.5) + m][Math.round(x + w / 2 - 0.5) + m] = c;
  const llenas = sale.map((f) => f.join("")).filter((f) => /[^.]/.test(f));
  const [desde, hasta] = [Math.min(...llenas.map((f) => f.search(/[^.]/))), Math.max(...llenas.map((f) => f.search(/\.*$/)))];
  return llenas.map((f) => f.slice(desde, hasta));
}

// Turnos como los de siempre, pero a lo ancho: para que dos grupos con vueltas de distinta duración puedan ir en el mismo fondo (cada eje
// lleva la suya). Las capas que no tocan se apartan hacia la derecha; de entrada también van apartadas hacia arriba (sin animación no se
// ven), y de eso las trae la animación del otro eje (acercan)
function turnosALoAncho(duracion, grupos) {
  const paradas = new Set([0, 1]);
  const [mueve, acercan] = [{}, {}];
  for (const { capas, pasos } of grupos) {
    const cualEn = (t) => pasos.reduce((cual, [desde, c]) => (t + 1e-6 >= desde ? c : cual), pasos[0][1]);
    for (const [desde] of pasos.slice(1)) paradas.add(desde);
    capas.forEach((capa, i) => { capa.apartada = true; mueve[capa.nombre] = (t) => [cualEn(t) === i + 1 ? 0 : FUERA, 0]; acercan[capa.nombre] = () => [0, -apartadaDe(capa)]; });
  }
  return { animacion: { nombre: "turnos-x", eje: "x", duracion, pasos: 1, paradas: [...paradas], mueve }, acercan };
}

// El resplandor que sale de un dibujo: con su misma forma, más flojo cuanto más lejos (hasta r píxeles)
function resplandor(l, filas, x0, y0, r, color, fuerza) {
  const llenos = [];
  filas.forEach((f, y) => [...f].forEach((c, x) => { if (c !== ".") llenos.push([x0 + x, y0 + y]); }));
  for (let y = 0; y < l.alto; y++) for (let x = 0; x < l.ancho; x++) {
    const d = Math.min(...llenos.map(([a, b]) => Math.hypot(a - x, b - y)));
    if (!d || d > r) continue;
    const f = fuerza * (1 - (d - 1) / r);
    if (d < 1.5) l.poner(x, y, "#ffffff", Math.min(1, fuerza)); else if (umbral(x, y) < f) l.poner(x, y, color, 0.4 + 0.5 * f);
  }
}

const TIENDA = {
  // ----- Los sencillos: diseños para la tarjeta, no paisajes (estampado, esquinas y bordes) -----

  hierba: (() => {
    const ROJO = ["#a8322a", "#d24a30", "#f58a58"], NARANJA = ["#c45a1a", "#ee8428", "#ffc066"], DORADO = ["#cc8e1e", "#f2b632", "#ffe48a"];
    return {
      comentario: "Otoño: un diseño para la tarjeta: crema con cuadros escoceses suaves y hojas que se lleva el viento; un arce a la derecha, con la copa roja, naranja y dorada, un farol encendido colgando de su rama y calabazas y bellotas al pie; otra rama en la esquina de arriba a la izquierda y un manto de hojas por abajo",
      cielo: "linear-gradient(160deg, #fff6e4, #ffe6c6 55%, #fbd2a2)",
      tejido: "media",
      capas: [
        ...esquinas(104, 48, (l, azar) => {
          const [W0, H0] = [l.ancho, l.alto];
          montonDeHojas(l, azar, W0 - 34, H0, 46, 12);
          calabaza(l, W0 - 42, H0 - 2, 10, ["#d8c8a8", "#efe2c6", "#fff6e2", "#b8a482", "#ffffff"]);
          calabaza(l, W0 - 20, H0 - 2, 16);
          for (const [x, y] of [[W0 - 54, H0 - 7], [W0 - 4, H0 - 8]]) bellota(l, x, y);
        }, ["abajo-derecha"]).map((capa) => ({ ...capa, sinCostura: true })), // (las puntadas, entre tanta hoja suelta, eran un lío de puntos)
        ...esquinas(124, 46, (l, azar) => {
          const W0 = l.ancho;
          // La rama que sale hacia la izquierda y, colgado de ella, el farol
          for (let k = 0; k < 100; k++) for (let j = 0; j < (k < 50 ? 4 : 3); j++) l.poner(W0 - k, 10 - Math.round(Math.sin(k / 26) * 3 + k * 0.05) + j, j ? "#6a4426" : "#9a6a3e");
          farolColgado(l, W0 - 66, 12, 8);
          follaje(l, azar, [[W0 - 98, 0, 8, DORADO], [W0 - 84, 2, 10, NARANJA], [W0 - 48, 2, 12, DORADO], [W0 - 68, -2, 11, ROJO], [W0 - 4, 19, 11, NARANJA], [W0 - 30, 4, 14, ROJO], [W0 - 12, 6, 15, NARANJA], [W0 - 22, -2, 11, DORADO]]);
          for (const [x, y, k] of [[W0 - 112, 4, 1], [W0 - 100, 10, 0], [W0 - 82, 14, 3], [W0 - 50, 15, 2], [W0 - 36, 20, 0], [W0 - 22, 24, 1], [W0 - 14, 27, 3]]) hojaArce(l, x, y, COLORES_OTONO[k % COLORES_OTONO.length], k % 2 === 0);
        }, ["arriba-derecha"]),
        ...esquinas(92, 34, (l, azar) => {
          const W0 = l.ancho;
          for (let k = 0; k < 74; k++) for (let j = 0; j < 3; j++) l.poner(W0 - k, 7 - Math.round(Math.sin(k / 20) * 2) + j, j ? "#6a4426" : "#9a6a3e");
          follaje(l, azar, [[W0 - 70, 2, 8, ROJO], [W0 - 54, 2, 10, DORADO], [W0 - 4, 14, 10, ROJO], [W0 - 34, 2, 12, NARANJA], [W0 - 14, 3, 13, DORADO]]);
          for (const [x, y, k] of [[W0 - 84, 4, 2], [W0 - 60, 12, 0], [W0 - 40, 16, 3], [W0 - 22, 19, 1]]) hojaArce(l, x, y, COLORES_OTONO[k], k % 2 === 1);
        }, ["arriba-izquierda"]), {
          nombre: "hojas-abajo", ancho: 256, alto: 14, repetir: "x", sitio: { y: 0, desde: "abajo" },
          pintar(l, azar) {
            for (let x = 0; x < l.ancho; x += 32) montonDeHojas(l, azar, x + Math.floor(azar() * 10), l.alto, 12 + Math.floor(azar() * 8), 5 + Math.floor(azar() * 4));
          }
        }, {
          nombre: "tronco", ancho: 34, alto: 300, repetir: "no", recortar: true, sitio: { x: 0, lado: "derecha", y: 0, desde: "abajo" }, sinCostura: true,
          pintar(l) { tronco(l, 27, 0, l.alto - 1, 8, ["#5a3820", "#80532f", "#a87848"], 7); }
        }, {
          nombre: "estampado", ancho: 128, alto: 96, repetir: "xy", sitio: { y: 0, desde: "arriba" },
          pintar(l) {
            // Hojas que se lleva el viento, con la estela en rizo
            for (const [x, y, k] of [[10, 34, 0], [52, 62, 1], [92, 40, 2], [30, 84, 3], [112, 82, 0], [70, 14, 1]]) {
              const [color, sombra] = COLORES_OTONO[k % COLORES_OTONO.length];
              mapa(l, x, y, k % 2 ? ["..a....", ".aaa.a.", "aaaaaa.", ".aaaaab", "aaaab..", "...b...", "..b...."] : ["...a...", ".a.a.a.", "aaaaaaa", ".aaaaa.", "aaaaaaa", "...b...", "...b..."], { a: color, b: sombra }, 0.5);
              for (let j = 0; j < 13; j++) l.poner(x - 4 - j, y + 3 + Math.round(Math.sin(j / 2.6) * 1.6), "#ffffff", 0.5);
            }
          }
        }, {
          nombre: "cuadros", ancho: 48, alto: 48, repetir: "xy", sitio: { y: 0, desde: "arriba" },
          pintar(l) {
            // Cuadros escoceses: tiras anchas y, entre ellas, una fina
            const tira = (v) => (v < 12 ? 0.14 : v >= 29 && v < 31 ? 0.22 : 0);
            for (let y = 0; y < 48; y++) for (let x = 0; x < 48; x++) {
              const a = tira(x) + tira(y);
              if (a) l.poner(x, y, (x >= 29 && x < 31) || (y >= 29 && y < 31) ? "#d2552e" : "#f2a04c", a);
            }
          }
        }
      ]
    };
  })(),

  bosque: (() => {
    const VERDES = [["#2a6a38", "#3f9048", "#86cc74"], ["#3c8638", "#5cb04c", "#b0e488"], ["#1f5a3c", "#307a4c", "#6cbc7c"]];
    const VERDE = ["#2e6e34", "#4a9a42", "#8cd070"];
    return {
      comentario: "Bosque: un diseño para la tarjeta: un claro del bosque: troncos que se pierden en la niebla verde, rayos de sol que entran por arriba, la copa de los árboles con lianas, una casita dentro de una seta gigante a la derecha (con la ventana encendida) y, abajo, musgo con setas y helechos de punta a punta",
      tejido: "canale",
      cielo: "linear-gradient(160deg, #f0f9dc, #d0ecc4 50%, #a4d8ae)",
      capas: [
        ...esquinas(98, 56, (l) => {
          const [W0, H0] = [l.ancho, l.alto];
          for (const [x, largo, lado] of [[W0 - 4, 30, -1], [W0 - 62, 24, -1], [W0 - 66, 16, -1]]) helecho(l, x, H0, largo, lado, VERDE);
          casaSeta(l, W0 - 32, H0 - 3);
          for (let x = W0 - 78; x < W0; x++) for (let y = H0 - 4 + Math.round(Math.sin(x / 4)); y < H0; y++) l.poner(x, y, (x + y) % 3 ? "#5a9a3a" : "#78b44a");
          // El caminito de piedras hasta la puerta
          for (const [x, y, r] of [[W0 - 34, H0 - 1, 3], [W0 - 43, H0 - 1, 2], [W0 - 25, H0 - 1, 2]]) for (let dx = -r; dx <= r; dx++) for (let dy = -1; dy <= 0; dy++) l.poner(x + dx, y + dy, dy ? "#d8ccc0" : "#a89c94");
          seta(l, W0 - 57, H0 - 2, 5);
          seta(l, W0 - 69, H0 - 1, 3);
          seta(l, W0 - 8, H0 - 2, 4);
        }, ["abajo-derecha"]),
        ...esquinas(80, 50, (l) => {
          const [W0, H0] = [l.ancho, l.alto];
          for (const [x, largo, lado] of [[W0 - 4, 32, -1], [W0 - 14, 25, -1], [W0 - 30, 18, 1], [W0 - 44, 13, -1]]) helecho(l, x, H0, largo, lado, VERDE);
          // Un tronco caído, con sus anillos, y setas encima
          for (let y = 0; y < 13; y++) for (let x = W0 - 46; x < W0; x++) l.poner(x, H0 - 14 + y, y < 3 ? "#78b44a" : y < 5 ? "#a87848" : (x * 3 + y * 5) % 11 < 2 ? "#5a3820" : y > 9 ? "#6a4426" : "#8a5c36");
          for (const [r, color] of [[7, "#6a4426"], [6, "#e8c898"], [4, "#c89a64"], [3, "#f0d8ac"], [1, "#c89a64"]]) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if ((dx * 1.5) ** 2 + dy * dy <= r * r + 1) l.poner(W0 - 46 + dx, H0 - 8 + dy, color);
          seta(l, W0 - 24, H0 - 13, 5);
          seta(l, W0 - 34, H0 - 13, 3);
        }, ["abajo-izquierda"]),
        ...esquinas(112, 36, (l, azar) => {
          const W0 = l.ancho;
          for (const [x, largo] of [[W0 - 70, 16], [W0 - 40, 17]]) liana(l, x, 8, largo, VERDES);
          follaje(l, azar, [[W0 - 92, -2, 9, VERDES[2]], [W0 - 76, 0, 10, VERDES[0]], [W0 - 56, 1, 12, VERDES[2]], [W0 - 2, 20, 11, VERDES[2]], [W0 - 36, 2, 13, VERDES[0]], [W0 - 12, 5, 16, VERDES[1]]]);
        }, ["arriba-derecha", "arriba-izquierda"]), {
          nombre: "franja", ancho: 256, alto: 16, repetir: "x", sitio: { y: 0, desde: "abajo" },
          pintar(l, azar) { bordeDeBosque(l, azar); }
        }, {
          nombre: "copa", ancho: 256, alto: 30, repetir: "x", sitio: { y: 0, desde: "arriba" },
          pintar(l, azar) {
            for (const [x, largo] of [[40, 16], [104, 22], [170, 12], [226, 20]]) liana(l, x, 4, largo, VERDES);
            for (let x = 0, k = 0; x < l.ancho; x += 12 + Math.floor(azar() * 5), k++) follaje(l, azar, [[x, -4 + Math.floor(azar() * 3), 9 + Math.floor(azar() * 3), VERDES[k % 3]]]);
          }
        }, {
          nombre: "tronco", ancho: 30, alto: 300, repetir: "no", recortar: true, sitio: { x: 0, lado: "derecha", y: 0, desde: "abajo" }, sinCostura: true,
          pintar(l) {
            tronco(l, 26, 0, l.alto - 1, 9, ["#4a3a2a", "#6e563c", "#947a56"], 5);
            for (let y = 6; y < l.alto; y += 26) for (let k = 0; k < 16; k++) l.poner(16 + k, y + Math.round(k * 0.7), "#5cb04c");
          }
        }, {
          nombre: "rayos", ancho: 190, alto: 130, repetir: "no", sitio: { x: 10, lado: "derecha", y: 0, desde: "arriba" }, sinBordar: true, recortar: true,
          pintar(l) {
            // Rayos de sol en diagonal, que se van deshaciendo al bajar
            for (const [x0, ancho, fuerza] of [[168, 16, 0.34], [132, 10, 0.26], [104, 18, 0.3], [66, 8, 0.2]]) {
              for (let y = 0; y < l.alto; y++) {
                const x = x0 - y * 0.55;
                const a = fuerza * (1 - y / l.alto);
                for (let k = 0; k < ancho + y * 0.14; k++) if (a > 0.02) l.poner(Math.round(x + k), y, "#fffbd0", a);
              }
            }
          }
        }, {
          nombre: "estampado", ancho: 160, alto: 64, repetir: "xy", sitio: { y: 0, desde: "arriba" }, sinBordar: true,
          pintar(l) {
            // Los troncos de detrás, en la niebla: los más lejos, más claros
            for (const [x, ancho, color, a] of [[14, 5, "#8cc094", 0.28], [44, 4, "#8cc094", 0.22], [88, 6, "#8cc094", 0.28], [128, 4, "#8cc094", 0.22], [28, 9, "#6cab7a", 0.3], [104, 11, "#6cab7a", 0.3], [146, 8, "#6cab7a", 0.28]]) {
              for (let y = 0; y < l.alto; y++) for (let k = 0; k < ancho; k++) l.poner(x + k + Math.round(Math.sin((y * Math.PI * 2) / 64)), y, color, k < 2 ? a * 0.6 : (k * 5 + Math.floor(y / 5) * 3) % 7 === 0 ? a * 1.5 : a);
            }
          }
        }
      ]
    };
  })(),

  cueva: (() => {
    const PIEDRA = ["#4a4470", "#665f92", "#a6a0cc"];
    return {
      comentario: "Cueva: un diseño para la tarjeta: una mina en piedra lila, con cristales de colores asomando entre las rocas; estalactitas por arriba, un farol encendido y unos murciélagos dormidos a la derecha y, abajo, la vía de punta a punta con una vagoneta llena de cristales; en la otra esquina, un racimo de amatistas",
      tejido: "acolchado",
      cielo: "linear-gradient(120deg, #7d76b0, #958dc4 50%, #c4a8c8 88%, #dcbcbc)",
      capas: [
        ...esquinas(92, 56, (l) => { vagoneta(l, l.ancho - 36, l.alto - 5); }, ["abajo-derecha"]),
        ...esquinas(86, 50, (l) => {
          const [W0, H0] = [l.ancho, l.alto];
          for (let x = W0 - 64; x < W0; x++) {
            const alto = Math.round(5 + Math.max(0, (x - (W0 - 64)) / 6) + Math.sin(x / 3) * 1.5);
            for (let y = H0 - alto; y < H0; y++) l.poner(x, y, y === H0 - alto ? PIEDRA[2] : (x + y) % 5 ? PIEDRA[1] : PIEDRA[0]);
          }
          racimoCristales(l, W0 - 20, H0 - 7, 1.3, CRISTALES_MINA[0]);
          racimoCristales(l, W0 - 46, H0 - 4, 0.8, CRISTALES_MINA[1]);
        }, ["abajo-izquierda"]),
        ...esquinas(104, 36, (l) => {
          const W0 = l.ancho;
          for (const [x, largo, ancho] of [[W0 - 2, 30, 5], [W0 - 11, 19, 3], [W0 - 22, 13, 3], [W0 - 48, 17, 3], [W0 - 57, 11, 2], [W0 - 92, 12, 2]]) estalactita(l, x, 0, largo, ancho, PIEDRA);
          farolColgado(l, W0 - 34, 0, 15, ["#3a3040", "#7a6a80"], "#3a3040");
          murcielagoDormido(l, W0 - 69, 5);
          murcielagoDormido(l, W0 - 81, 4);
          for (let x = W0 - 100; x < W0; x++) for (let y = 0; y < Math.min(4 + Math.round(Math.sin(x / 4) + Math.sin(x / 7)), (x - W0 + 104) / 4); y++) l.poner(x, y, y < 2 ? PIEDRA[0] : PIEDRA[1]);
        }, ["arriba-derecha"]),
        ...esquinas(72, 36, (l) => {
          for (const [x, largo, ancho] of [[l.ancho - 3, 30, 4], [l.ancho - 12, 20, 3], [l.ancho - 22, 26, 3], [l.ancho - 34, 14, 2], [l.ancho - 44, 18, 2], [l.ancho - 56, 10, 2]]) estalactita(l, x, 0, largo, ancho, PIEDRA);
          racimoCristales(espejado(l, false, true), l.ancho - 30, l.alto - 1, 0.6, CRISTALES_MINA[1]);
        }, ["arriba-izquierda"]), {
          nombre: "estalactitas", ancho: 96, alto: 14, repetir: "x", sitio: { y: 0, desde: "arriba" },
          pintar(l, azar) {
            rect(l, 0, 0, l.ancho, 2, PIEDRA[1]);
            for (let x = 4; x < l.ancho; x += 9 + Math.floor(azar() * 6)) estalactita(l, x, 1, 5 + Math.floor(azar() * 9), 1 + Math.floor(azar() * 2), PIEDRA);
          }
        }, {
          nombre: "rail", ancho: 64, alto: 6, repetir: "x", sitio: { y: 2, desde: "abajo" }, sinCostura: true,
          pintar(l) {
            for (let x = 2; x < 64; x += 16) { rect(l, x, 3, 9, 3, "#8a5c36"); rect(l, x, 3, 9, 1, "#b8834e"); }
            rect(l, 0, 1, 64, 2, "#8c94aa");
            rect(l, 0, 0, 64, 1, "#dce2f0");
          }
        }, {
          nombre: "piedras", ancho: 96, alto: 8, repetir: "x", sitio: { y: 0, desde: "abajo" },
          pintar(l, azar) {
            for (let x = 0; x < l.ancho; x++) {
              const alto = 4 + Math.round(Math.sin((x * Math.PI * 2) / 32) * 0.8 + Math.sin((x * Math.PI * 2) / 12) * 0.6);
              for (let y = l.alto - alto; y < l.alto; y++) l.poner(x, y, y === l.alto - alto ? PIEDRA[2] : PIEDRA[0]);
            }
            for (let i = 0; i < 7; i++) {
              const x = Math.floor(azar() * l.ancho);
              disco(l, x, l.alto - 3, 1, PIEDRA[1]);
            }
          }
        }, {
          nombre: "estampado", ancho: 128, alto: 96, repetir: "xy", sitio: { y: 0, desde: "arriba" }, sinBordar: true,
          pintar(l, azar) {
            // La pared: rocas redondeadas que encajan (la junta, entre las dos más cercanas) y, en algunas, cristalitos
            const rocas = Array.from({ length: 26 }, (_, k) => [((k % 6) * 22 + (Math.floor(k / 6) % 2) * 11 + azar() * 9) % 128, Math.floor(k / 6) * 20 + azar() * 8]);
            for (let y = 0; y < l.alto; y++) for (let x = 0; x < l.ancho; x++) {
              const d = rocas.map(([rx, ry]) => {
                const [dx, dy] = [Math.abs(x - rx), Math.abs(y - ry)];
                return [Math.hypot(Math.min(dx, 128 - dx), Math.min(dy, 96 - dy) * 1.25), rx, ry];
              }).sort((a, b) => a[0] - b[0]);
              const junta = d[1][0] - d[0][0];
              if (junta < 1.6) l.poner(x, y, "#4a4470", 0.3);
              else if (junta < 4 && vuelta(y - d[0][2] + 48, 96) < 48 && umbral(x, y) < 0.6) l.poner(x, y, "#e8e0ff", 0.24);
            }
            for (const [x, y, k] of [[24, 30, 1], [84, 14, 2], [58, 66, 0], [112, 58, 3], [14, 82, 2], [96, 88, 1]]) {
              mapa(l, x, y, ["..a..", ".abc.", ".abc.", ".abc.", "..b.."], { a: CRISTALES_MINA[k][2], b: CRISTALES_MINA[k][1], c: CRISTALES_MINA[k][0] }, 0.75);
              l.poner(x + 5, y, "#ffffff", 0.6);
            }
          }
        }
      ]
    };
  })(),

  atardecer: (() => {
    // Los brillos del mar, la luz del faro y las estrellas: dibujos que se turnan
    const brillos = [0, 1, 2].map((k) => ({
      nombre: `brillos-${k}`, ancho: 256, alto: 24, repetir: "x", sitio: { y: 1, desde: "abajo" }, sinBordar: true,
      pintar(l) {
        const azar = azarFijo("brillos-atardecer");
        for (let i = 0; i < 26; i++) {
          const [x, y, largo] = [Math.floor(azar() * 256), 1 + Math.floor(azar() * 22), 2 + Math.floor(azar() * 4)];
          if (i % 3 !== k) rect(l, x, y, largo, 1, i % 3 === (k + 1) % 3 ? "#fff4c8" : "#ffd8a0", i % 3 === (k + 1) % 3 ? 0.95 : 0.6);
        }
      }
    }));
    const luces = [0, 1].map((k) => ({
      nombre: `luz-${k}`, ancho: 60, alto: 30, repetir: "no", sitio: { x: 84, lado: "centro", y: 39, desde: "abajo" }, sinBordar: true,
      pintar(l) {
        if (!k) return;
        // El haz, hacia el mar
        for (let x = 0; x < 30; x++) for (let y = -Math.round((30 - x) * 0.28) - 1; y <= Math.round((30 - x) * 0.28) + 1; y++) if (umbral(x, y + 40) < 0.75 * (x / 30)) l.poner(x, 15 + y, "#fff0a8", 0.75);
        brillo(l, 30, 15, 8, "#fff6c8", 0.9, 0.8);
      }
    }));
    const estrellas = [0, 1].map((k) => ({
      nombre: `estrellas-${k}`, ancho: 256, alto: 30, repetir: "x", sitio: { y: 0, desde: "arriba" }, sinBordar: true,
      pintar(l) {
        const azar = azarFijo("estrellas-atardecer");
        for (let i = 0; i < 16; i++) {
          const [x, y] = [Math.floor(azar() * 256), 2 + Math.floor(azar() * 24)];
          if (i % 4 === 0 && (i / 4) % 2 === k) destello(l, x, y, ["#ffd8f0", "#ffffff"]);
          else l.poner(x, y, "#ffe8f4", (i + k) % 2 ? 0.9 : 0.5);
        }
      }
    }));
    return {
    comentario: "Atardecer: un sol grande a medio esconder en el mar, cerca del centro, con su reflejo, que brilla; un velero que pasa por delante, pájaros que vuelven, nubes esponjosas encendidas por debajo y las primeras estrellas; a la derecha, un islote con dos palmeras y un faro que se enciende y se apaga",
    cielo: "linear-gradient(to top, #ff9d55, #ee6f5c 30%, #9a4f9a 65%, #4a3478)",
    tejido: "canutillo",
    animacion: [
      { nombre: "pasan", eje: "x", duracion: 64, pasos: 512, mueve: { velero: [512, 0], pajaros: [-512, 0], nubes: [256, 0] } },
      turnos(6, [
        { capas: brillos, pasos: Array.from({ length: 9 }, (_, i) => [i / 9, i % 3]) },
        { capas: luces, pasos: [[0, 0], [0.35, 1], [0.7, 0]] },
        { capas: estrellas, pasos: Array.from({ length: 6 }, (_, i) => [i / 6, i % 2]) }
      ])
    ],
    capas: [...luces, {
      // El horizonte, 26 píxeles por encima de abajo (como en el mar)
      nombre: "islote", ancho: 90, alto: 70, repetir: "no", sitio: { x: 105, lado: "centro", y: 0, desde: "abajo" },
      pintar(l) {
        const horizonte = l.alto - 26;
        for (let x = 6; x <= 84; x++) {
          const t = (x - 6) / 78;
          const alto = Math.round(Math.sin(t * Math.PI) ** 0.7 * 9 + (t > 0.3 && t < 0.6 ? 2 : 0));
          for (let y = horizonte - alto; y <= horizonte + 1; y++) l.poner(x, y, y === horizonte - alto && x < 40 ? "#4a2a54" : "#2a1a3a");
        }
        // El faro: torre a rayas, su cuarto de cristal y el tejadillo
        for (let y = 0; y < 17; y++) rect(l, 22 - (y > 9 ? 1 : 0), horizonte - 23 + y, 5 + (y > 9 ? 2 : 0), 1, Math.floor(y / 4) % 2 ? "#3a1e48" : "#7a4470");
        rect(l, 21, horizonte - 24, 7, 1, "#1e1230");
        rect(l, 22, horizonte - 28, 5, 4, "#ffd890");
        rect(l, 24, horizonte - 28, 1, 4, "#1e1230");
        rect(l, 21, horizonte - 29, 7, 1, "#1e1230");
        rect(l, 23, horizonte - 31, 3, 2, "#1e1230");
        palmera(l, 62, horizonte - 8, 24, ["#1e1230", "#2a1a40", "#2a1a3a"], 1, -1);
        palmera(l, 42, horizonte - 8, 15, ["#1e1230", "#2a1a40", "#2a1a3a"], 1, 1);
        // Su reflejo en el agua, a rayas
        for (let y = horizonte + 2; y < horizonte + 8; y++) for (let x = 10; x <= 80; x++) if ((x + y * 2) % 4 < 2) l.poner(x, y, "#3a2050", 0.5);
      }
    }, {
      // (bordado sin costura: con ella no quedaba bien, 2026-12-03)
      nombre: "sol", ancho: 120, alto: 82, repetir: "no", sitio: { x: -20, lado: "centro", y: 0, desde: "abajo" }, sinCostura: true,
      pintar(l) {
        const [cx, horizonte, r] = [60, l.alto - 26, 27];
        for (let y = 0; y < horizonte; y++) {
          for (let x = 0; x < l.ancho; x++) {
            const d = Math.sqrt((x - cx) ** 2 + (y - horizonte) ** 2);
            if (d <= r) l.poner(x, y, d < r * 0.55 ? "#fff0b0" : d < r * 0.85 || umbral(x, y) < 0.5 ? "#ffd070" : "#ff9a58");
            else if (d < r + 20 && umbral(x, y) < 0.5 * (1 - (d - r) / 20)) l.poner(x, y, "#ffb070", 0.45);
          }
        }
        // El reflejo: rayas que se estrechan hacia abajo
        for (let y = horizonte + 1; y < l.alto; y++) {
          const media = Math.round(r - (y - horizonte) * 0.75);
          for (let dx = -media; dx <= media; dx++) if ((dx + y * 3 + 40) % 5 < 3) l.poner(cx + dx, y, y < horizonte + 6 ? "#ffd080" : "#ff9a60", 0.75);
        }
      }
    }, ...brillos, {
      // Delante del sol
      nombre: "velero", ancho: 512, alto: 26, repetir: "x", sitio: { x: 70, y: 14, desde: "abajo" },
      pintar(l) { velero(l, 30, l.alto - 3, ["#5a2a5c", "#43204e", "#2a1638", "#7a3a60"]); }
    }, {
      nombre: "pajaros", ancho: 512, alto: 24, repetir: "x", sitio: { y: 10, desde: "arriba" }, sinBordar: true,
      pintar(l) {
        for (const [x, y] of [[40, 8], [52, 4], [62, 10], [74, 15], [300, 5], [311, 10]]) mapa(l, x, y, ["kk...kk", "..k.k..", "...k..."], { k: "#3a1e48" }, 0.95);
      }
    }, {
      nombre: "nubes", ancho: 256, alto: 42, repetir: "x", sitio: { y: 34, desde: "abajo" },
      pintar(l) {
        // Esponjosas, con la panza encendida por el sol, y alguna larga y fina entre medias
        for (const [x, base, ancho] of [[26, 25, 17], [104, 17, 11], [168, 29, 19], [232, 19, 12]]) {
          nubeEsponjosa(l, x, base, ancho, ["#d894b4", "#b8709e", "#8a4f8e"]);
          for (let dx = -ancho; dx <= ancho; dx++) { l.poner(x + dx, base + 1, "#ffc080"); l.poner(x + dx, base, umbral(x + dx, base) < 0.6 ? "#ffa878" : "#e88a8a"); }
        }
        for (const [x, y, largo] of [[56, 34, 30], [126, 37, 22], [200, 36, 26]]) {
          rect(l, x, y, largo, 2, "#e08a94");
          rect(l, x + 3, y + 2, largo - 8, 1, "#ffc080");
        }
      }
    }, {
      // El horizonte, 20 píxeles por debajo de lo alto de la capa
      nombre: "mar", ancho: 256, alto: 46, repetir: "x", sitio: { y: 0, desde: "abajo" },
      pintar(l, azar) {
        // Bordado: macizo (los tonos de antes, ya mezclados con el cielo), con olas cosidas
        const tonos = ["#ee9270", "#c86e7c", "#9a5a7c", "#6e4672"];
        for (let y = 20; y < l.alto; y++) {
          const t = ((y - 20) / (l.alto - 21)) * (tonos.length - 1);
          for (let x = 0; x < l.ancho; x++) {
            const i = Math.min(tonos.length - 1, Math.floor(t + umbral(x, y) - 0.5));
            l.poner(x, y, tonos[Math.max(0, i)]);
          }
        }
        for (let i = 0; i < 40; i++) rect(l, Math.floor(azar() * l.ancho), 22 + Math.floor(azar() * 22), 2 + Math.floor(azar() * 3), 1, "#ffb890", 0.65);
        for (const [base, fase] of [[27, 0], [34, 2], [41, 5]]) {
          coserEje(l, Array.from({ length: l.ancho }, (_, x) => [x, base + Math.round(Math.sin(((x + fase * 8) * 2 * Math.PI) / 32))]));
        }
      }
    }]
    };
  })(),

  magma: (() => {
    const CX = 46; // el volcán, desde la derecha
    const ALTO = 40;
    const azarBombas = azarFijo("magma-bombas");
    const bombas = Array.from({ length: 20 }, (_, i) => ({ fase: i / 20, vx: (azarBombas() - 0.5) * 34, vy: 17 + azarBombas() * 11, r: 1 + (i % 3 === 0 ? 1 : 0) }));
    const fuente = Array.from({ length: 5 }, (_, k) => ({
      nombre: `fuente-${k}`, ancho: 64, alto: 34, repetir: "no", recortar: true, sitio: { x: CX - 32, lado: "derecha", y: ALTO - 1, desde: "abajo" }, sinBordar: true,
      pintar(l) {
        // Un surtidor de lava: el chorro y las bombas, cada una en su punto del salto
        const alto = 13 + (k % 2) * 2;
        for (let y = 0; y < alto; y++) {
          const m = Math.round(2 + y * 0.28 + Math.sin(y * 1.3 + k * 2) * 0.8);
          for (let dx = -m; dx <= m; dx++) l.poner(32 + dx, l.alto - alto + y, Math.abs(dx) < m * 0.4 ? "#fff6b8" : Math.abs(dx) < m * 0.8 ? "#ffc03a" : "#f2601e");
        }
        for (const { fase, vx, vy, r } of bombas) {
          const t = (fase + k / 5) % 1;
          const [x, y] = [32 + vx * t, l.alto - 5 - vy * 4 * t * (1 - t) * 1.05];
          disco(l, Math.round(x), Math.round(y), r, t < 0.7 ? "#ff8a2a" : "#d8401c");
          if (t < 0.75) l.poner(Math.round(x), Math.round(y), "#fff0a0");
        }
      }
    }));
    return {
      comentario: "Magma: un diseño para la tarjeta: el cielo encendido sobre una corteza agrietada; a la derecha, un volcán en erupción, con ríos de lava por las laderas y bombas que saltan del cráter, bajo una nube de ceniza; a la izquierda, columnas de basalto; abajo, un lago de lava que corre y, por el aire, brasas que suben",
      cielo: "linear-gradient(to top, #ffa04a, #e2542a 30%, #8c2a3a 66%, #47193c)",
      tejido: "espiga",
      animacion: [
        { nombre: "corre", eje: "x", duracion: 14, pasos: 512, mueve: { lava: [-256, 0], "lava-lejos": [128, 0] } },
        turnos(0.9, [{ capas: fuente, pasos: [0, 1, 2, 3, 4].map((k) => [k / 5, k]) }])
      ],
      capas: [{
        nombre: "lava", ancho: 128, alto: 11, repetir: "x", sitio: { y: 0, desde: "abajo" }, sinCostura: true,
        pintar(l) {
          for (let x = 0; x < l.ancho; x++) {
            const top = 3 + Math.round(Math.sin((x * 2 * Math.PI) / 32) * 1.4 + Math.sin((x * 2 * Math.PI) / 64) * 1.2);
            for (let y = top; y < l.alto; y++) l.poner(x, y, y === top ? "#fff6b8" : y < top + 3 ? "#ffd24a" : (y - top) / 8 + umbral(x, y) > 1 ? "#f0701e" : "#ff9e2c");
          }
          // Trozos de corteza que flotan y burbujas
          for (const [x, ancho] of [[12, 13], [58, 9], [96, 15]]) for (let dx = 0; dx < ancho; dx++) for (let y = 7; y < 10; y++) if (y > 7 || (dx > 1 && dx < ancho - 2)) l.poner(x + dx, y, y === 7 ? "#8a4a48" : "#4e2430");
          for (const x of [40, 82, 120]) for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) l.poner(x + dx, 7 + dy, "#fff6b8");
        }
      }, ...fuente,
        ...esquinas(124, 46, (l) => { volcanEnErupcion(l, l.ancho - CX, l.alto, ALTO, 58); }, ["abajo-derecha"]),
        ...esquinas(84, 46, (l) => { basalto(l, [[l.ancho - 8, 40], [l.ancho - 16, 34], [l.ancho - 24, 38], [l.ancho - 32, 26], [l.ancho - 40, 30], [l.ancho - 48, 19], [l.ancho - 56, 22], [l.ancho - 64, 14]]); }, ["abajo-izquierda"]), {
          nombre: "lava-lejos", ancho: 128, alto: 16, repetir: "x", sitio: { y: 0, desde: "abajo" }, sinCostura: true,
          pintar(l) {
            for (let x = 0; x < l.ancho; x++) {
              const top = 3 + Math.round(Math.sin((x * 2 * Math.PI) / 64) * 1.6);
              for (let y = top; y < l.alto; y++) l.poner(x, y, y === top ? "#ffc45a" : "#e65a1c");
            }
          }
        },
        ...esquinas(112, 22, (l) => {
          // La ceniza, con la panza encendida
          for (const [dx, r] of [[-96, 5], [-86, 8], [-74, 7], [-62, 10], [-48, 11], [-34, 10], [-20, 12], [-6, 11]]) {
            const [x, y] = [l.ancho + dx, 2];
            disco(l, x, y, r, "#e0623a");
            disco(l, x, y - 1, r, "#7a3a4e");
            disco(l, x - 1, y - 3, Math.max(1, r - 2), "#5c2c48");
          }
        }, ["arriba-derecha"]), {
          nombre: "brasas", ancho: 96, alto: 96, repetir: "xy", sitio: { y: 0, desde: "arriba" },
          pintar(l, azar) {
            for (let i = 0; i < 12; i++) {
              const [x, y] = [Math.floor(azar() * 96), Math.floor(azar() * 96)];
              l.poner(x, y, ["#ffc85a", "#ff9a3a", "#ffe9a0"][i % 3]);
              if (i % 3 === 0) l.poner(x, y + 1, "#ff6a2a");
            }
          }
        }, {
          nombre: "corteza", ancho: 96, alto: 72, repetir: "xy", sitio: { y: 0, desde: "arriba" }, sinBordar: true,
          pintar(l, azar) {
            // Placas de roca con la grieta encendida
            const placas = Array.from({ length: 12 }, (_, k) => [(k % 4) * 24 + azar() * 16, Math.floor(k / 4) * 24 + azar() * 16]);
            for (let y = 0; y < l.alto; y++) for (let x = 0; x < l.ancho; x++) {
              const d = placas.map(([px, py]) => {
                const [dx, dy] = [Math.abs(x - px), Math.abs(y - py)];
                return Math.hypot(Math.min(dx, 96 - dx), Math.min(dy, 72 - dy));
              }).sort((a, b) => a - b);
              const junta = d[1] - d[0];
              if (junta < 1) l.poner(x, y, "#ffb44a", 0.36);
              else if (junta < 2.6) l.poner(x, y, "#ff7a2a", 0.18);
            }
          }
        }
      ]
    };
  })(),

  olas: (() => {
    const ola = [0, 1, 2].map((k) => ({
      nombre: `ola-${k}`, ancho: 164, alto: 64, repetir: "no", recortar: true, sitio: { x: 0, lado: "derecha", y: 0, desde: "abajo" }, sinCostura: true, contornoClaro: "#7ab4dc",
      pintar(l) { olaGigante(l, k); }
    }));
    // El patito va y viene por delante del tubo, subiendo y bajando con el agua
    const patito = {
      nombre: "patito", ancho: 36, alto: 24, repetir: "no", recortar: true, sitio: { x: 118, lado: "derecha", y: 6, desde: "abajo" },
      pintar(l) { patitoSurfista(l, 17, 22); }
    };
    const animacionOla = turnos(1.5, [{ capas: ola, pasos: [[0, 0], [1 / 3, 1], [2 / 3, 2]] }]);
    return {
      comentario: "Surf: un diseño para la tarjeta: cielo claro con escamas de ola, el sol a rayas poniéndose, nubes y gaviotas; a la derecha, una ola gigante que rompe en tubo y, delante, un patito de goma con gafas que la surfea; abajo, dos filas de olas que avanzan",
      tejido: "gofre",
      cielo: "linear-gradient(180deg, #7accf6, #b8e8fb 55%, #fff0cc)",
      animacion: [
        { nombre: "olas", eje: "x", duracion: 16, pasos: 8, mueve: { delante: [-256, 0], medio: [-128, 0], patito: (t) => [Math.round(Math.sin(t * Math.PI * 4) * 7), 0], nubes: [256, 0] }, paradas: repartidos(64) },
        { ...animacionOla, mueve: { ...animacionOla.mueve, patito: (t) => [0, [0, -2, -1][Math.floor(t * 3 + 1e-6) % 3]] } }
      ],
      capas: [{
        nombre: "delante", ancho: 128, alto: 13, repetir: "x", sitio: { y: 0, desde: "abajo" }, sinCostura: true,
        pintar(l) { olas(l, { base: 9, alto: 6, crestas: 2, color: "#1a72b4", claro: "#3e9cda", espuma: "#ffffff", a: 1 }); }
      }, patito, ...ola, {
        nombre: "medio", ancho: 128, alto: 20, repetir: "x", sitio: { y: 0, desde: "abajo" }, sinCostura: true,
        pintar(l) { olas(l, { base: 8, alto: 5, crestas: 3, color: "#3c98d8", claro: "#6cbcec", espuma: "#e8f8ff", a: 1 }); }
      }, {
        nombre: "sol", ancho: 44, alto: 36, repetir: "no", recortar: true, sitio: { x: 168, lado: "derecha", y: 12, desde: "abajo" }, sinCostura: true,
        pintar(l) {
          // El sol de los pósteres: de amarillo a coral y, hacia abajo, a rayas cada vez más anchas
          for (let y = -18; y <= 17; y++) for (let x = -18; x <= 18; x++) {
            if (x * x + y * y > 18 * 18 + 6) continue;
            if ((y > 1 && y <= 2) || (y > 6 && y <= 8) || (y > 12 && y <= 15)) continue;
            l.poner(22 + x, 18 + y, y < -8 ? "#ffd84a" : y < -1 ? "#ffb83e" : y < 6 ? "#ff9450" : "#ff7460");
          }
        }
      }, {
        nombre: "nubes", ancho: 256, alto: 34, repetir: "x", sitio: { y: 2, desde: "arriba" }, contornoClaro: "#9cc8e4",
        pintar(l) {
          const COLOR = ["#ffffff", "#f2faff", "#cfe6f4"];
          nubeEsponjosa(l, 52, 18, 17, COLOR);
          nubeEsponjosa(l, 182, 13, 13, COLOR);
          for (const [x, y] of [[112, 12], [124, 18], [226, 22]]) mapa(l, x, y, [".ww...ww.", "g..wkw..g"], { w: "#4a6a88", g: "#6a8aa8", k: "#4a6a88" }, 1);
        }
      }, {
        nombre: "estampado", ancho: 32, alto: 16, repetir: "xy", sitio: { y: 0, desde: "arriba" }, sinBordar: true,
        pintar(l) {
          // Escamas de ola (seigaiha): arcos que se montan al tresbolillo
          for (const [cx, cy] of [[0, 8], [32, 8], [16, 16], [16, 0]]) for (const r of [15, 10]) {
            for (let a = 180; a <= 360; a += 3) {
              const [x, y] = [cx + Math.cos((a * Math.PI) / 180) * r, cy + Math.sin((a * Math.PI) / 180) * r * 0.5];
              l.poner(Math.round(x), Math.round(y), "#ffffff", 0.3);
            }
          }
        }
      }]
    };
  })(),

  nieve: {
    comentario: "Nevada: un diseño para la tarjeta: copos que caen (los grandes, más deprisa y de lado: están más cerca), un refugio de montaña a la derecha, con las ventanas encendidas, luces de colores en el alero y humo en la chimenea, entre abetos; un muñeco de nieve, un teleférico que cruza despacio y ramas nevadas con carámbanos en las esquinas de arriba; detrás, montes y pinos que no se repiten en la portada (la tira mide 512)",
    tejido: "ochos",
    cielo: "linear-gradient(to bottom, #4f73ad, #7d9fcf 55%, #a9c4e6)",
    animacion: [
      { nombre: "cae", eje: "y", duracion: 12, pasos: 128, mueve: { "copos-cerca": [0, 256], "copos-lejos": [0, 128] } },
      { nombre: "pasa", eje: "x", duracion: 48, pasos: 512, mueve: { "copos-cerca": [512, 0], cabinas: [-512, 0] } }
    ],
    // (lo blanco, con el contorno azul claro: gris no pegaba)
    contornoClaro: "#9db4d6",
    capas: [{
      nombre: "copos-cerca", ancho: 128, alto: 128, repetir: "xy", sitio: { y: 0, desde: "arriba" },
      pintar(l, azar) {
        for (let i = 0; i < 9; i++) copo(l, Math.floor(azar() * 128), Math.floor(azar() * 128), i % 3 ? 1 : 2, 0.88);
      }
    },
      ...esquinas(98, 78, (l) => {
        const [W0, H0] = [l.ancho, l.alto];
        for (const [x, alto] of [[W0 - 5, 46], [W0 - 66, 30], [W0 - 80, 20]]) {
          abetoLiso(l, x, H0 - 3, alto, ["#2c5a58", "#3f7672", "#5b948c"]);
          // Su nieve, en los tres pisos
          for (const k of [0.12, 0.42, 0.72]) for (let dx = -Math.round(alto * (0.06 + k * 0.2)); dx <= alto * (0.06 + k * 0.2); dx++) for (let y = 0; y < 2 + (dx % 3 === 0 ? 1 : 0); y++) l.poner(x + dx, Math.round(H0 - 3 - alto + (alto - 4) * k + y + Math.abs(dx) * 0.25), "#ffffff");
        }
        humo(l, W0 - 17, H0 - 49, 1);
        refugio(l, W0 - 33, H0 - 3);
      }, ["abajo-derecha"]).map((capa) => ({ ...capa, sinCostura: true })),
      ...esquinas(80, 40, (l) => {
        const W0 = l.ancho;
        for (const [x, largo] of [[W0 - 30, 9], [W0 - 22, 6], [W0 - 44, 7], [W0 - 10, 8]]) estalactita(l, x, 9, largo, 2, ["#9cc4e8", "#c8e2f8", "#ffffff"]);
        ramaNevada(l, W0 + 2, 24, 34, Math.PI * 0.94);
        ramaNevada(l, W0 - 6, -2, 62, Math.PI * 0.955);
        ramaNevada(l, W0 + 4, 4, 52, Math.PI * 0.88);
      }, ["arriba-derecha", "arriba-izquierda"]).map((capa) => ({ ...capa, sinCostura: true })), {
      nombre: "muneco", ancho: 18, alto: 24, repetir: "no", sitio: { x: 18, lado: "centro", y: 0, desde: "abajo" },
      pintar(lienzo) {
        montoncitoDeNieve(lienzo, 9, 18, 9);
        // El muñeco, dos píxeles a la derecha (centrado sobre su montoncito)
        const l = { ...lienzo, poner: (x, y, c, a) => lienzo.poner(x + 2, y, c, a) };
        // Un muñeco de nieve: tres bolas, ojos de carbón, nariz de zanahoria, bufanda y brazos de rama
        for (const [cy, r] of [[15, 4], [9, 3], [4, 2]]) {
          disco(l, 7, cy, r, "#dfe8f3");
          disco(l, 6, cy - 1, r - 1, "#ffffff");
        }
        l.poner(6, 3, "#2a2a34");
        l.poner(8, 3, "#2a2a34");
        l.poner(9, 4, "#ff8a2a");
        l.poner(10, 4, "#ff8a2a");
        rect(l, 4, 6, 7, 1, "#e8383a");
        rect(l, 8, 7, 2, 3, "#e8383a");
        for (const [x, y] of [[3, 8], [2, 7], [1, 7], [11, 8], [12, 7], [13, 6]]) l.poner(x, y, "#6a4a30");
        for (const y of [9, 11]) l.poner(7, y, "#2a2a34");
      }
    },
      {
        // El teleférico: el cable y dos cabinas, una cada media tira
        nombre: "cabinas", ancho: 512, alto: 28, repetir: "x", sitio: { y: 22, desde: "arriba" }, sinCostura: true,
        pintar(l) {
          rect(l, 0, 2, l.ancho, 1, "#3c4a66");
          cabinaDeTeleferico(l, 90, 2, ["#e8484e", "#b82c3c", "#ff8a8a"]);
          cabinaDeTeleferico(l, 346, 2, ["#f2b632", "#c08418", "#ffe08a"]);
        }
      },
      // El paisaje en tres capas (2026-12-03: los pinos, medio transparentes, no se bordaban y parecían
      // pixel art): la nieve de delante (su costura, de hilo azul claro: la gris no pegaba), los pinos,
      // macizos (los colores de antes ya mezclados con lo de detrás), cada uno su pieza y cosido por el
      // medio, y los montes de detrás, de lejos (sin bordar)
      ...["paisaje", "pinos", "montes"].map((parte) => ({
        nombre: parte, ancho: 512, alto: 40, repetir: "x", sitio: { y: 0, desde: "abajo" },
        ...(parte === "paisaje" ? { hilo: ["#6f93c6", 0.45] } : {}),
        pintar(l) {
          const azar = azarFijo("tienda-nieve-paisaje"); // (el mismo para las tres: así casan)
          const de = (cual) => (cual === parte ? l : { ...l, poner() {} });
          monte(de("montes"), azar, { base: 22, alto: 12, ondas: [[2, 0.3], [3, 0.2], [7, 0.1]], color: "#c8d8ea", claro: "#e6eff8", a: 0.45 });
          // Pinos en grupos (bosquecillos y claros), de alturas distintas
          for (let x = 0; x < l.ancho; x += 6 + Math.floor(azar() * 10)) {
            if (Math.sin((x * 2 * Math.PI * 3) / l.ancho + 1) < -0.35) continue;
            pino(de("pinos"), x, 30 + Math.floor(azar() * 4), 7 + Math.floor(azar() * 11), ["#537076", "#5f8186", "#eaf0f7"], 1, true, true);
          }
          monte(de("paisaje"), azar, { base: 37, alto: 7, ondas: [[3, 0.3], [5, 0.15], [11, 0.06]], color: "#eef4fa", claro: "#ffffff", a: 0.85 });
          for (let i = 0; i < 40; i++) de("paisaje").poner(Math.floor(azar() * l.ancho), 36 + Math.floor(azar() * 4), "#b8cce4", 0.9);
        }
      })), {
      nombre: "copos-lejos", ancho: 64, alto: 64, repetir: "xy", sitio: { y: 0, desde: "arriba" },
      pintar(l, azar) {
        for (let i = 0; i < 14; i++) copo(l, Math.floor(azar() * 64), Math.floor(azar() * 64), i % 5 ? 0 : 1, 0.6);
      }
    }]
  },

  noche: {
    comentario: "Noche estrellada: un diseño para la tarjeta: azul de noche con estrellitas y constelaciones, la luna creciente entre nubes en la esquina de arriba, estrellas que cuelgan de hilos por arriba, nubes en las demás esquinas y un borde de nubes abajo",
    cielo: "linear-gradient(160deg, #3c4ca2, #303a8a 55%, #282c70)",
    tejido: "arroz",
    capas: [
      ...esquinas(72, 50, (l) => {
        lunaCreciente(l, l.ancho - 22, 18, 12);
        nubeEsponjosa(l, l.ancho - 16, 34, 12, NUBES_DE_NOCHE);
        nubeEsponjosa(l, l.ancho - 38, 30, 8, NUBES_DE_NOCHE);
        estrellita(l, l.ancho - 48, 10, 2, "#ffe680");
        estrellita(l, l.ancho - 56, 24, 1, "#ffffff");
      }, ["arriba-derecha"]),
      ...esquinas(72, 50, (l, azar, abajo) => {
        if (abajo) {
          for (const [x, base, ancho] of [[l.ancho - 12, l.alto - 1, 16], [l.ancho - 40, l.alto - 1, 12], [l.ancho - 24, l.alto - 13, 11]]) nubeEsponjosa(l, x, base, ancho, NUBES_DE_NOCHE);
          estrellita(l, l.ancho - 50, l.alto - 22, 2, "#ffe680");
          estrellita(l, l.ancho - 10, l.alto - 32, 1, "#ffffff");
          estrellita(l, l.ancho - 36, l.alto - 30, 0, "#fff6c8");
        } else {
          nubeEsponjosa(l, l.ancho - 14, 14, 13, NUBES_DE_NOCHE);
          estrellita(l, l.ancho - 36, 22, 2, "#ffe680");
          estrellita(l, l.ancho - 10, 30, 1, "#ffffff");
        }
      }, ["arriba-izquierda", "abajo-derecha", "abajo-izquierda"]), {
      nombre: "colgantes", ancho: 256, alto: 26, repetir: "x", sitio: { y: 0, desde: "arriba" },
      pintar(l, azar) {
        // Estrellas que cuelgan de hilos, cada una a su largo
        for (let x = 30; x < l.ancho - 10; x += 26 + Math.floor(azar() * 18)) {
          const largo = 3 + Math.floor(azar() * 14);
          for (let y = 0; y < largo; y += 2) l.poner(x, y, "#c8ccf0", 0.6);
          if (azar() < 0.7) estrellita(l, x, largo + 2, 2, "#ffe680");
          else estrellita(l, x, largo + 1, 1, "#ffffff");
        }
      }
    }, {
      nombre: "nubes-abajo", ancho: 256, alto: 22, repetir: "x", sitio: { y: 0, desde: "abajo" },
      pintar(l, azar) {
        // Detrás, nubes pequeñas y más arriba; delante, más grandes, montadas sobre ellas y entre sí.
        // De tamaños y huecos distintos (sin repetirse) y sin pasar del alto de la capa
        for (let x = 4; x < l.ancho; x += 22 + Math.floor(azar() * 16)) nubeEsponjosa(l, x, 15 + Math.floor(azar() * 3), 5 + Math.floor(azar() * 4), NUBES_DE_NOCHE);
        for (let x = 10; x < l.ancho - 6; x += 11 + Math.floor(azar() * 7)) nubeEsponjosa(l, x, 20, 7 + Math.floor(azar() * 4), NUBES_DE_NOCHE);
        rect(l, 0, 20, l.ancho, 2, NUBES_DE_NOCHE[2]);
      }
    }, {
      nombre: "constelaciones", ancho: 200, alto: 150, repetir: "xy", sitio: { x: 60, y: 30, desde: "arriba" },
      pintar(l) {
        for (const puntos of [[[20, 30], [34, 22], [50, 28], [62, 18], [70, 34]], [[120, 96], [132, 110], [150, 104], [158, 120], [140, 128], [132, 110]]]) {
          for (let i = 1; i < puntos.length; i++) {
            const [[x0, y0], [x1, y1]] = [puntos[i - 1], puntos[i]];
            const pasos = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
            for (let k = 2; k < pasos - 1; k += 2) l.poner(Math.round(x0 + ((x1 - x0) * k) / pasos), Math.round(y0 + ((y1 - y0) * k) / pasos), "#c8d4ff", 0.35);
          }
          for (const [x, y] of puntos) estrellita(l, x, y, 1, "#ffffff", 0.8);
        }
      }
    }, {
      nombre: "estampado", ancho: 24, alto: 24, repetir: "xy", sitio: { y: 0, desde: "arriba" },
      pintar(l) {
        for (const [x, y, color, a] of [[4, 6, "#fff6c8", 0.7], [16, 18, "#c8d4ff", 0.6], [20, 4, "#ffffff", 0.5], [9, 15, "#ffffff", 0.35]]) l.poner(x, y, color, a);
        estrellita(l, 12, 2, 1, "#fff6c8", 0.4);
      }
    }]
  },

  casino: (() => {
    const CX = 29; // la máquina, desde la derecha
    // Lo que va cambiando de la máquina (jugadaDeLaMaquina) y las monedas que saltan con el premio
    const jugada = [0, 1, 2, 3, 4, 5].map((k) => ({
      nombre: `jugada-${k}`, ancho: 62, alto: 68, repetir: "no", recortar: true, sitio: { x: 0, lado: "derecha", y: 4, desde: "abajo" }, sinBordar: true,
      pintar(l) { jugadaDeLaMaquina(l, l.ancho - CX, l.alto, k); }
    }));
    const azarPremio = azarFijo("casino-premio");
    const saltarinas = Array.from({ length: 18 }, (_, i) => ({ fase: i / 18, vx: (azarPremio() - 0.62) * 62, vy: 15 + azarPremio() * 17 }));
    const premio = [0, 1, 2, 3].map((k) => ({
      nombre: `premio-${k}`, ancho: 84, alto: 48, repetir: "no", recortar: true, sitio: { x: 0, lado: "derecha", y: 2, desde: "abajo" }, sinBordar: true,
      pintar(l) {
        for (const { fase, vx, vy } of saltarinas) {
          const t = (fase + k / 4) % 1;
          const [x, y] = [Math.round(l.ancho - CX + vx * t), Math.round(l.alto - 11 - vy * 4 * t * (1 - t) + t * 9)];
          if (Math.floor((t + fase) * 8) % 2) mapa(l, x - 2, y - 2, [".oo.", "omlo", "ommo", "ommo", ".oo."], { o: ORO_CASINO[0], m: ORO_CASINO[1], l: ORO_CASINO[2] }, 1);
          else rect(l, x, y - 2, 2, 5, ORO_CASINO[1]);
        }
      }
    }));
    const nada = { nombre: "nada", sitio: {} }; // (mientras no hay premio, ninguna)
    return {
      comentario: "Casino: un diseño para la tarjeta: tapete esmeralda de rombos dorados con los palos de la baraja, un telón de terciopelo con fleco por arriba, recogido con sus cordones en las esquinas, y un suelo de monedas de oro; a la derecha, la máquina del premio gordo, que de vez en cuando se pone en marcha, saca tres sietes y suelta un chorro de monedas; a la izquierda, naipes, fichas y dados",
      tejido: "fieltro",
      cielo: "linear-gradient(160deg, #35b27a, #1f9463 55%, #147a50)",
      animacion: [
        turnos(9, [
          { capas: jugada, pasos: [[0, 0], [0.3, 1], ...Array.from({ length: 10 }, (_, i) => [0.33 + i * 0.018, 2 + (i % 2)]), ...Array.from({ length: 10 }, (_, i) => [0.52 + i * 0.04, 4 + (i % 2)]), [0.92, 0]] },
          { capas: [nada, ...premio], pasos: [[0, 0], ...Array.from({ length: 18 }, (_, i) => [0.53 + i * 0.02, 1 + (i % 4)]), [0.89, 0]] }
        ])
      ],
      capas: [
        ...premio, ...jugada,
        ...esquinas(96, 68, (l, azar) => {
          const [W0, H0] = [l.ancho, l.alto];
          maquinaDelPremio(l, W0 - CX, H0 - 4);
          montonDeMonedas(l, azar, W0 - 4, H0, 18, 7);
          montonDeMonedas(l, azar, W0 - 58, H0, 20, 11);
          pilaDeFichas(l, W0 - 72, H0 - 5, 5, "#3a6ae8");
          pilaDeFichas(l, W0 - 80, H0 - 4, 3, "#e8383a");
        }, ["abajo-derecha"]).map((capa) => ({ ...capa, sinCostura: true })),
        ...esquinas(84, 44, (l, azar) => {
          const [W0, H0] = [l.ancho, l.alto];
          [["J", "trebol"], ["Q", "diamante"], ["K", "pica"], ["A", "corazon"]].forEach(([letra, palo], k) => naipe(espejado(l, true, false), 22 + k * 9, H0 - 25 - [0, 3, 3, 0][k], letra, palo)); // (al derecho: si no, las letras salen del revés)
          montonDeMonedas(l, azar, W0 - 10, H0, 22, 10);
          pilaDeFichas(l, W0 - 14, H0 - 9, 7, "#e8383a");
          pilaDeFichas(l, W0 - 23, H0 - 7, 4, "#2a2228");
          dado(l, W0 - 40, H0 - 10, 5);
          dado(l, W0 - 49, H0 - 9, 2);
        }, ["abajo-izquierda"]).map((capa) => ({ ...capa, sinCostura: true })),
        ...esquinas(40, 64, (l) => { telonRecogido(l); }, ["arriba-derecha", "arriba-izquierda"]), {
          nombre: "telon", ancho: 72, alto: 16, repetir: "x", sitio: { y: 0, desde: "arriba" },
          pintar(l) { telon(l, 36); }
        }, {
          nombre: "monedas", ancho: 256, alto: 10, repetir: "x", sitio: { y: 0, desde: "abajo" }, sinCostura: true,
          pintar(l, azar) {
            for (let x = 8; x < l.ancho; x += 32) montonDeMonedas(l, azar, x + Math.floor(azar() * 14), l.alto, 13 + Math.floor(azar() * 8), 4 + Math.floor(azar() * 4));
            for (let x = 2; x < l.ancho; x += 5) monedaTumbada(l, x, l.alto - 1);
          }
        }, {
          nombre: "estampado", ancho: 48, alto: 48, repetir: "xy", sitio: { y: 8, desde: "arriba" }, sinBordar: true,
          pintar(l) {
            // Rombos dorados y, dentro, un palo en cada uno
            for (let y = 0; y < 48; y++) for (let x = 0; x < 48; x++) {
              const d = Math.abs(vuelta(x, 24) - 12) + Math.abs(vuelta(y, 24) - 12);
              if (d === 12) l.poner(x, y, "#ffe28a", 0.4);
            }
            for (const [x, y] of [[12, 0], [36, 0], [0, 12], [24, 12], [12, 24], [36, 24], [0, 36], [24, 36]]) for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) l.poner(vuelta(x + dx, 48), vuelta(y + dy, 48), "#fff0b0", 0.55);
            ["corazon", "pica", "diamante", "trebol"].forEach((palo, k) => mapa(l, 10 + (k % 2) * 24, 10 + (k >> 1) * 24, PALOS[palo], { a: k % 2 ? "#0c5236" : "#d8ffe4" }, k % 2 ? 0.45 : 0.4));
          }
        }
      ]
    };
  })(),

  aurora: (() => {
    const AGUA = 21; // la orilla, en las capas de la acampada (30 de alto)
    const fuego = [0, 1, 2].map((k) => ({
      nombre: `fuego-${k}`, ancho: 24, alto: 30, repetir: "no", recortar: true, sitio: { x: 72, lado: "derecha", y: 0, desde: "abajo" }, sinBordar: true,
      pintar(l) { hoguera(l, 12, AGUA, k); }
    }));
    const fugaz = [0, 1, 2, 3].map((k) => ({
      nombre: `fugaz-${k}`, ancho: 64, alto: 30, repetir: "no", recortar: true, sitio: { x: 34, lado: "centro", y: 6, desde: "arriba" }, sinBordar: true,
      pintar(l) {
        const [x, y] = [58 - k * 14, 2 + k * 6];
        for (let j = 0; j < 16; j++) l.poner(x + j, y - Math.round(j * 0.43), j < 4 ? "#ffffff" : "#c8f0ff", Math.max(0, 1 - j / 16));
        for (const [dx, dy] of [[-1, 0], [0, 1], [0, -1]]) l.poner(x + dx, y + dy, "#ffffff", 0.9);
      }
    }));
    const nada = { nombre: "nada", sitio: {} };
    return {
    comentario: "Aurora: dos cortinas de luz (verde y violeta) que ondean una contra otra sobre montañas nevadas, con su reflejo en un lago helado; en la orilla, una tienda de campaña encendida con su hoguera y, de vez en cuando, una estrella fugaz",
    cielo: "linear-gradient(to bottom, #0f1a3c, #12304a 60%, #173e48)",
    animacion: [
      { nombre: "ondea", eje: "x", duracion: 24, pasos: 256, mueve: { verde: [256, 0], violeta: [-256, 0] } },
      turnos(15, [
        { capas: fuego, pasos: ciclo(60, 3) },
        { capas: [nada, ...fugaz], pasos: [[0, 0], [0.4, 1], [0.406, 2], [0.412, 3], [0.418, 4], [0.424, 0]] }
      ])
    ],
    // En tejido, con su dibujo de siempre (2026-12-03: los intentos de rehacerlo no gustaron): la tela,
    // suave, y los montes con el lago, una pieza bordada (casi tan transparente como antes, 0,82, para
    // que la aurora se siga viendo a través), con la costura de hilo verde aurora y el contorno de la
    // nieve azulado. Los pinos, en su capa y sin bordar, como siempre (sobre el satén del monte se
    // perdían)
    tejido: "sarga",
    fuerzaTela: 0.6,
    capas: [...fugaz, ...fuego, {
      nombre: "campamento", ancho: 46, alto: 30, repetir: "no", recortar: true, sitio: { x: 34, lado: "derecha", y: 0, desde: "abajo" }, sinBordar: true,
      pintar(l) {
        brillo(l, 22, AGUA - 6, 20, "#ffb85a", 0.5, 0.3);
        tiendaDeCampana(l, 22, AGUA);
      }
    }, {
      nombre: "pinos", ancho: 256, alto: 40, repetir: "x", sitio: { y: 0, desde: "abajo" }, sinBordar: true,
      pintar(l) {
        const azar = azarFijo("tienda-aurora-paisaje"); // (el de «paisaje»: así caen donde siempre)
        monte({ ...l, poner() {} }, azar, { base: 28, alto: 20, ondas: [[2, 0.35], [5, 0.12]], a: 1 });
        for (let i = 0; i < 16; i++) pino(l, Math.floor((i * l.ancho) / 16 + azar() * 10), 30, 6 + Math.floor(azar() * 6), ["#0a1424", "#101c30", "#101c30"], 0.85);
      }
    }, {
      nombre: "paisaje", ancho: 256, alto: 40, repetir: "x", sitio: { y: 0, desde: "abajo" },
      hilo: ["#5ee8b0", 0.3], contornoClaro: "#7088a8",
      pintar(l, azar) {
        monte(l, azar, { base: 28, alto: 20, ondas: [[2, 0.35], [5, 0.12]], color: "#1a2444", claro: "#26345c", a: 0.82, hasta: 31, nieve: 18 });
        for (let i = 0; i < 16; i++) [azar(), azar()]; // (los pinos van en su capa: aquí solo se gasta su azar)
        rect(l, 0, 31, l.ancho, 9, "#0e1e32", 0.82);
        rect(l, 0, 31, l.ancho, 1, "#3a5a78", 0.82);
        const fase = azar() * 6;
        for (let x = 0; x < l.ancho; x++) {
          const fuerza = 0.5 + 0.5 * Math.sin((x * 2 * Math.PI * 3) / l.ancho + fase);
          for (let y = 32; y < 38; y++) if (umbral(x, y) < fuerza * 0.55 * (1 - (y - 32) / 6)) l.poner(x, y, y < 34 ? "#7fffb0" : "#4fe0a0", 0.5);
        }
        for (let i = 0; i < 10; i++) l.poner(Math.floor(azar() * l.ancho), 34 + Math.floor(azar() * 6), "#c9d4ff", 0.6);
      }
    }, {
      nombre: "verde", ancho: 256, alto: 56, repetir: "x", sitio: { y: 2, desde: "arriba" },
      pintar(l, azar) { cortina(l, azar, { base: 50, alto: 36, colores: ["#b0ffd8", "#4fe0a0", "#3a9ac8"], a: 0.55 }); }
    }, {
      nombre: "violeta", ancho: 256, alto: 50, repetir: "x", sitio: { y: 10, desde: "arriba" },
      pintar(l, azar) { cortina(l, azar, { base: 44, alto: 30, colores: ["#f0c8ff", "#a07aff", "#5a6ad8"], a: 0.4 }); }
    }, {
      nombre: "estrellas", ancho: 96, alto: 96, repetir: "xy", sitio: { y: 0, desde: "arriba" },
      pintar(l, azar) {
        for (let i = 0; i < 22; i++) l.poner(Math.floor(azar() * 96), Math.floor(azar() * 96), i % 4 ? "#c9d4ff" : "#ffffff", 0.6);
      }
    }]
    };
  })(),

  desierto: {
    comentario: "Desierto: arena con un estampado de ondas, un sol que asoma por la esquina de arriba con sus rayos, cactus, piedras y una calavera en las de abajo y una duna por el borde de abajo",
    tejido: "cesta",
    cielo: "linear-gradient(160deg, #fff0c8, #fbdca0 55%, #f2c880)",
    capas: [{
      nombre: "sol", ancho: 70, alto: 50, repetir: "no", sitio: { x: 0, lado: "derecha", y: 0, desde: "arriba" },
      pintar(l) {
        const [cx, cy] = [l.ancho + 2, -4];
        for (let y = 0; y < l.alto; y++) {
          for (let x = 0; x < l.ancho; x++) {
            const d = Math.hypot(x - cx, y - cy);
            const angulo = Math.atan2(y - cy, x - cx);
            if (d < 20) l.poner(x, y, d < 16 ? "#fff8d8" : "#ffe890");
            else if (d < 25 && umbral(x, y) < (25 - d) / 5) l.poner(x, y, "#ffe890", 0.8);
            else if (d > 28 && d < 54 && Math.cos(angulo * 16) > 0.55 + (d - 28) / 60) l.poner(x, y, "#ffd860", 0.75);
          }
        }
      }
    },
    ...esquinas(70, 46, (l, azar, abajo) => {
      if (!abajo) return;
      const [W0, H0] = [l.ancho, l.alto];
      for (let x = W0 - 64; x < W0; x++) {
        const alto = Math.round(3 + Math.max(0, (x - (W0 - 64)) / 10) + Math.sin(x / 7));
        for (let y = H0 - alto; y < H0; y++) l.poner(x, y, y === H0 - alto ? "#fff4d0" : (x + y) % 4 ? "#eabc78" : "#dcaa64");
      }
      cactus(l, W0 - 18, H0 - 3, 34, ["#3e7e34", "#5aa04a", "#8cc86c"]);
      cactus(l, W0 - 46, H0 - 2, 20, ["#4a8a3a", "#66ac52", "#98d478"]);
      // Un cactus redondo con flor, piedras y una calavera
      disco(l, W0 - 30, H0 - 6, 4, "#5aa04a");
      disco(l, W0 - 31, H0 - 7, 2, "#8cc86c");
      for (const [dx, dy] of [[0, -5], [-1, -6], [1, -6]]) l.poner(W0 - 30 + dx, H0 - 6 + dy, "#ff6a8a");
      for (const [x, r] of [[W0 - 58, 3], [W0 - 6, 2]]) {
        disco(l, x, H0 - 3, r, "#b89a7a");
        l.poner(x - 1, H0 - 4, "#e0c8a8");
      }
      mapa(l, W0 - 64, H0 - 8, [".www.", "wkwkw", "wwwww", ".w.w."], { w: "#f4ecdc", k: "#6a5040" }, 1);
    }, ["abajo-derecha", "abajo-izquierda"]), {
      nombre: "duna", ancho: 128, alto: 10, repetir: "x", sitio: { y: 0, desde: "abajo" },
      pintar(l) {
        for (let x = 0; x < l.ancho; x++) {
          const alto = 4 + Math.round(Math.sin((x * 2 * Math.PI * 2) / l.ancho) * 2.5 + Math.sin((x * 2 * Math.PI * 5) / l.ancho) * 1);
          for (let y = l.alto - alto; y < l.alto; y++) l.poner(x, y, y === l.alto - alto ? "#fff4d0" : y === l.alto - alto + 1 ? "#f6d498" : "#eabc78");
        }
      }
    }, {
      nombre: "estampado", ancho: 48, alto: 16, repetir: "xy", sitio: { y: 0, desde: "arriba" },
      pintar(l) {
        // Las ondas que deja el viento en la arena: una línea clara y, debajo, su sombra
        for (let x = 0; x < l.ancho; x++) {
          const y = 6 + Math.round(Math.sin((x * 2 * Math.PI) / l.ancho) * 2.5);
          l.poner(x, y, "#fff8e0", 0.7);
          l.poner(x, y + 1, "#e8b878", 0.45);
        }
      }
    }]
  },

  bayas: {
    comentario: "Huerto de bayas: un diseño para la tarjeta: un mantel de picnic de cuadros; abajo, el huerto, con la valla blanca, la tierra labrada y un arbusto de cada baya; a la derecha, una cesta llena y la regadera; a la izquierda, el cartel del huerto; ramas con bayas en las esquinas de arriba y un borde de puntilla",
    tejido: "lino",
    cielo: "linear-gradient(160deg, #fffaf2, #fff0de 60%, #ffe4cc)",
    capas: [
      ...esquinas(92, 52, (l, azar) => {
        cestaDeBayas(l, l.ancho - 25, l.alto - 4, azar);
        regadera(l, l.ancho - 78, l.alto - 4);
        for (const [x, k] of [[l.ancho - 88, 1], [l.ancho - 49, 3]]) baya(l, x + 2, l.alto - 6, 2, COLORES_BAYA[k]);
      }, ["abajo-derecha"]),
      ...esquinas(64, 46, (l) => {
        // El cartel del huerto (dado la vuelta con la esquina: igual por los dos lados), con una baya pintada
        const [cx, base] = [l.ancho - 24, l.alto - 4];
        rect(l, cx - 2, base - 22, 5, 22, "#8a5c36");
        rect(l, cx - 2, base - 22, 2, 22, "#b8834e");
        for (let y = 0; y < 18; y++) for (let dx = -16; dx <= 16; dx++) if (!((y === 0 || y === 17) && Math.abs(dx) > 14)) l.poner(cx + dx, base - 38 + y, y % 6 === 5 ? "#9a6838" : dx < -13 ? "#e8b878" : "#d09a58");
        baya(l, cx, base - 28, 5, COLORES_BAYA[0]);
        hojaOval(l, cx + 1, base - 34, 6, -0.4, ["#2e7424", "#4a9a34", "#a0dc80"]);
        hojaOval(l, cx - 1, base - 34, 6, Math.PI + 0.4, ["#2e7424", "#4a9a34", "#a0dc80"]);
      }, ["abajo-izquierda"]),
      ...esquinas(92, 40, (l, azar) => {
        esquinaFrondosa(l, azar, {
          hojas: [["#2e7424", "#4a9a34", "#a0dc80"], ["#3e8a3a", "#5cb844", "#b4e890"]],
          tam: [78, 26],
          fruto(l, x, y, azar) { baya(l, x, y + 2, 3, COLORES_BAYA[Math.floor(azar() * COLORES_BAYA.length)]); }
        });
      }, ["arriba-derecha", "arriba-izquierda"]), {
        nombre: "surcos", ancho: 128, alto: 9, repetir: "x", sitio: { y: 0, desde: "abajo" },
        pintar(l) {
          // La tierra, en montoncitos, con hierba por el borde
          for (let x = 0; x < l.ancho; x++) {
            const top = 3 - Math.round(Math.abs(Math.sin((x * Math.PI) / 32)) * 3);
            for (let y = top; y < l.alto; y++) l.poner(x, y, y < top + 2 ? "#b87c4c" : (x * 3 + y * 7) % 13 < 2 ? "#6a4022" : y > 6 ? "#7a4c2a" : "#94603a");
          }
        }
      }, {
        nombre: "arbustos", ancho: 256, alto: 30, repetir: "x", sitio: { y: 5, desde: "abajo" },
        pintar(l, azar) { [[16, 24, 1], [80, 21, 0], [144, 25, 3], [208, 22, 2]].forEach(([x, alto, k]) => arbusto(l, x, l.alto, alto, k, azar)); }
      }, {
        nombre: "valla", ancho: 32, alto: 21, repetir: "x", sitio: { y: 5, desde: "abajo" }, sinCostura: true, contornoClaro: "#d09a90",
        pintar(l) {
          for (const y of [6, 14]) { rect(l, 0, y, 32, 3, "#fffdf8"); rect(l, 0, y + 2, 32, 1, "#ecd6cc"); }
          for (const x of [1, 12, 23]) {
            for (let y = 0; y < 21; y++) for (let dx = 0; dx < 7; dx++) if (y >= Math.abs(dx - 3)) l.poner(x + dx, y, dx === 6 ? "#ecd6cc" : "#ffffff");
          }
        }
      }, {
        nombre: "puntilla", ancho: 8, alto: 6, repetir: "x", sitio: { y: 0, desde: "arriba" },
        pintar(l) {
          for (let x = 0; x < 8; x++) {
            const hondo = 2 + Math.round(Math.sqrt(Math.max(0, 12 - (x - 3.5) ** 2)));
            for (let y = 0; y < hondo; y++) l.poner(x, y, y === hondo - 1 ? "#f0d8d0" : "#ffffff");
          }
          l.poner(3, 2, "#000000", 0);
          l.poner(4, 2, "#000000", 0);
        }
      }, {
        nombre: "mantel", ancho: 24, alto: 24, repetir: "xy", sitio: { y: 0, desde: "arriba" },
        pintar(l) {
          for (let y = 0; y < 24; y++) {
            for (let x = 0; x < 24; x++) {
              const [v, h] = [x < 12, y < 12];
              if (v && h) l.poner(x, y, "#f28e98", 0.36);
              else if (v || h) l.poner(x, y, (x + y) % 2 ? "#f28e98" : "#f6a8b0", 0.19);
            }
          }
        }
      }
    ]
  },

  eevee: (() => {
    // Eevee trota en su sitio (el suelo va pasando por debajo): tres dibujos que se turnan, subiendo y bajando con el salto
    const pasoEn = (t) => PASOS_EEVEE.reduce((paso, cada) => (t + 1e-6 >= cada[0] ? cada : paso));
    // (2026-12-17, pedido: bordado, como lo demás: el contorno se lo pone el bordado)
    const eevees = EEVEE_TROTE.map((dibujo, k) => ({
      nombre: `eevee-${k}`, ancho: 29, alto: 25, repetir: "no", sitio: { x: 44, lado: "centro", y: 7, desde: "abajo" }, sinBordar: true, apartada: k > 0,
      pintar(l) {
        const [x0, y0] = [[2, 2, 3][k], l.alto - 2 - dibujo.length];
        bordadoDe(l, sinContorno(dibujo), COLOR_EEVEE, x0, l.alto - 3);
        // El ojo y lo de alrededor, sin puntadas: si no, no se ve
        const oy = dibujo.findIndex((fila) => fila.includes("w"));
        const ox = dibujo[oy].indexOf("w");
        for (let y = oy - 1; y <= oy + 3; y++) for (let x = ox - 1; x <= ox + 2; x++) {
          const letra = dibujo[y][x];
          if (letra !== "." && (letra !== "k" || (x >= ox && y >= oy))) l.poner(x0 + x, y0 + y, letra === "k" ? "#2a1206" : COLOR_EEVEE[letra]);
        }
      }
    }));
    return {
    comentario: "Eeveelutions: un paisaje con un tramo para cada una (agua, rayo, fuego, sol, luna, hoja, hielo y hada) que va girando despacio; Eevee lo recorre trotando y, encima, la piedra u objeto de cada una sube y baja con un efecto de su tipo",
    tejido: "jaspeado",
    cielo: "linear-gradient(to bottom, #e9a96a, #f4cf98 60%, #f0d9b0)",
    // A cada paso (casi 12 por segundo) el paisaje avanza un píxel y las piezas, además, pasan al dibujo
    // siguiente: en su capa hay 8 dibujos uno al lado del otro (256 × 8) y cada paso se desplaza
    // 1 − 256 = −255 (un píxel a la derecha y un dibujo hacia delante). Tras 2048 pasos todo vuelve a
    // estar donde empezó, sin saltos.
    animacion: [
      { nombre: "gira", eje: "x", duracion: 176, pasos: 2048, mueve: { piezas: [2048 * -255, 0], tramos: [2048, 0] } },
      {
        nombre: "trota", eje: "y", duracion: 0.8, pasos: 1, paradas: [...PASOS_EEVEE.map(([desde]) => desde), 1],
        mueve: Object.fromEntries(eevees.map((capa, k) => [capa.nombre, (t) => [0, pasoEn(t)[1] === k ? -apartadaDe(capa) - pasoEn(t)[2] : lejos(capa) - apartadaDe(capa)]]))
      }
    ],
    capas: [...eevees, {
      // Su sombra en el suelo
      nombre: "sombra", ancho: 18, alto: 4, repetir: "no", sitio: { x: 44, lado: "centro", y: 7, desde: "abajo" }, sinBordar: true,
      pintar(l) { for (let y = 0; y < 4; y++) for (let x = 0; x < 18; x++) if (((x - 8.5) / 9) ** 2 + ((y - 1.5) / 2) ** 2 <= 1) l.poner(x, y, "#2a1a30", 0.28); }
    }, {
      nombre: "piezas", ancho: 2048, alto: 40, repetir: "x", sitio: { y: 22, desde: "abajo" },
      pintar(l) {
        const SIMBOLOS_PIEDRA = {
          agua: ["..#..", ".###.", "#####", "#####", ".###."],
          rayo: ["...#.", "..#..", ".###.", "..#..", ".#..."],
          fuego: ["..#..", ".##..", ".###.", "#####", ".###."],
          hoja: ["...##", "..###", ".###.", "###..", "#...."],
          hielo: ["#.#.#", ".###.", "##.##", ".###.", "#.#.#"]
        };
        // (sin su orilla oscura: el contorno se lo pone el bordado; con las dos, quedaba un aro muy oscuro)
        const piedra = (cx, cy, [color, claro], simbolo, tinta, fuerza) => {
          brillo(l, cx, cy, 11, claro, fuerza, 0.35);
          const dentro = (p, q) => (p / 4.6) ** 2 + (q / 5.6) ** 2 <= 1;
          for (let dy = -6; dy <= 6; dy++) {
            for (let dx = -5; dx <= 5; dx++) {
              if (!dentro(dx, dy)) continue;
              l.poner(cx + dx, cy + dy, dx + dy < -3 ? claro : color, 0.95);
            }
          }
          mapa(l, cx - 2, cy - 2, SIMBOLOS_PIEDRA[simbolo], { "#": tinta }, 0.95);
          l.poner(cx - 2, cy - 4, "#ffffff", 0.95);
        };
        const CORAZON = [".a.a.", "aaaaa", ".aaa.", "..a.."];
        const DESTELLO = [".a.", "aba", ".a."];
        const CHISPA = ["#.", ".#", "#."];
        for (let f = 0; f < 8; f++) {
          const fase = (2 * Math.PI * f) / 8;
          const x0 = f * 256;
          const alto = (k) => 18 + Math.round(Math.sin(fase + k * 0.8) * 2);
          const fuerza = 0.42 + 0.14 * Math.sin(fase);

          // Agua: gotas que caen a los lados
          let cx = x0 + 16;
          let cy = alto(0);
          piedra(cx, cy, ["#3a7ad8", "#8ac0ff"], "agua", "#d8f0ff", fuerza);
          for (const [dx, desfase] of [[-8, 0], [7, 6]]) {
            const y = cy - 4 + ((f * 2 + desfase) % 14);
            l.poner(cx + dx, y, "#d8f0ff", 0.85);
            l.poner(cx + dx, y + 1, "#6aa8f0", 0.85);
          }

          // Rayo: chispas en zigzag que saltan de un lado a otro
          cx = x0 + 48;
          cy = alto(1);
          piedra(cx, cy, ["#7ac040", "#c8f080"], "rayo", "#fff060", fuerza);
          if (f % 2 === 0) {
            mapa(l, cx - 9, cy - 7 + (f % 4), CHISPA, { "#": "#fff060" }, 0.95);
            mapa(l, cx + 7, cy + 1, CHISPA, { "#": "#ffffff" }, 0.95);
          } else {
            mapa(l, cx + 7, cy - 6, CHISPA, { "#": "#fff060" }, 0.95);
            mapa(l, cx - 8, cy + 3 - (f % 3), CHISPA, { "#": "#ffffff" }, 0.95);
          }

          // Fuego: una llama encima que baila
          cx = x0 + 80;
          cy = alto(2);
          piedra(cx, cy, ["#e86a2a", "#ffb070"], "fuego", "#ffe060", fuerza);
          mapa(l, cx - 2, cy - 11, f % 2 ? ["..a..", ".aa..", ".aba.", "abbba"] : ["..a..", "..aa.", ".aba.", "abbba"], { a: "#ff7a2a", b: "#ffe060" }, 0.92);

          // Sol (Espeon): los rayos se turnan, rectos y en diagonal
          cx = x0 + 112;
          cy = alto(3);
          brillo(l, cx, cy, 12, "#ffc8f0", fuerza + 0.05, 0.35);
          disco(l, cx, cy, 4, "#ffd040", 0.95);
          disco(l, cx - 1, cy - 1, 2, "#fff0a0", 0.95);
          const rectos = [[0, -7], [0, 7], [-7, 0], [7, 0]];
          const diagonales = [[-5, -5], [5, 5], [-5, 5], [5, -5]];
          for (const [dx, dy] of f % 2 ? rectos : diagonales) {
            l.poner(cx + dx, cy + dy, "#ff80c0", 0.95);
            l.poner(cx + Math.round(dx * 0.8), cy + Math.round(dy * 0.8), "#ffb0d8", 0.95);
          }

          // Luna (Umbreon): los anillos se encienden y se apagan, y titila una estrella
          cx = x0 + 144;
          cy = alto(4);
          brillo(l, cx, cy, 12, "#ffe060", fuerza, 0.3);
          for (let dy = -6; dy <= 6; dy++) {
            for (let dx = -6; dx <= 6; dx++) {
              if (dx * dx + dy * dy <= 30 && (dx - 3) ** 2 + (dy + 2) ** 2 > 20) l.poner(cx + dx, cy + dy, dx + dy < -2 ? "#fff4a0" : "#ffd84a", 0.95);
            }
          }
          const anillo = f % 4 < 2 ? "#ffe880" : "#a08a30";
          for (const [dx, dy] of [[5, 5], [7, 1]]) mapa(l, cx + dx - 1, cy + dy - 1, ["aaa", "a.a", "aaa"], { a: anillo }, 0.95);
          if (f % 4 === 0) mapa(l, cx - 9, cy - 8, DESTELLO, { a: "#c9d4ff", b: "#ffffff" }, 0.9);

          // Hoja: dos hojitas que dan vueltas alrededor
          cx = x0 + 176;
          cy = alto(5);
          piedra(cx, cy, ["#3a9a3a", "#8ad080"], "hoja", "#c8f0a0", fuerza);
          for (const giro of [0, Math.PI]) {
            const hx = cx + Math.round(Math.cos(fase + giro) * 9);
            const hy = cy + Math.round(Math.sin(fase + giro) * 5);
            mapa(l, hx - 1, hy - 1, [".a", "ab"], { a: "#8ad070", b: "#4a8a3a" }, 0.95);
          }

          // Hielo: destellos que aparecen alrededor
          cx = x0 + 208;
          cy = alto(6);
          piedra(cx, cy, ["#7ad0e8", "#d8f8ff"], "hielo", "#ffffff", fuerza);
          const [sx, sy] = [[-9, -6], [8, -3], [-7, 6], [9, 7]][f % 4];
          mapa(l, cx + sx - 1, cy + sy - 1, DESTELLO, { a: "#9ae8ff", b: "#ffffff" }, 0.95);

          // Hada (Sylveon): el lazo y corazones que suben
          cx = x0 + 240;
          cy = alto(7);
          brillo(l, cx, cy + 1, 12, "#ffb8d8", fuerza, 0.35);
          mapa(l, cx - 5, cy - 3, [
            "##.....##",
            "###...###",
            "####o####",
            "###...###",
            "##.b.b.##",
            "...b.b...",
            "..b...b.."
          ], { "#": "#ff7ab0", o: "#c8407a", b: "#6ab0ff" }, 0.95);
          mapa(l, cx + 6, cy - 2 - ((f * 2) % 12), CORAZON, { a: "#ff8ac0" }, 0.85);
        }
      }
    }, {
      // (sin costura: eran dos rayas rectas, arriba y abajo)
      nombre: "tramos", ancho: 256, alto: 64, repetir: "x", sitio: { y: 0, desde: "abajo" }, sinCostura: true,
      pintar(l, azar) {
        const TRAMOS = [
          { cielo: "#4fa3e0", suelo: ["#3a86c8", "#2a6aa8"], pieza: "agua" },
          { cielo: "#f2d040", suelo: ["#d8c050", "#b8a038"], pieza: "rayo" },
          { cielo: "#f07838", suelo: ["#b84a2a", "#8a3420"], pieza: "fuego" },
          { cielo: "#d088e0", suelo: ["#b07ad0", "#8a5aa8"], pieza: "sol" },
          { cielo: "#3a3a6a", suelo: ["#2a2a4a", "#1c1c34"], pieza: "luna" },
          { cielo: "#6ac060", suelo: ["#5a9a4a", "#46803a"], pieza: "hoja" },
          { cielo: "#8ae0f0", suelo: ["#c8ecf4", "#9ad0e0"], pieza: "hielo" },
          { cielo: "#f4a0c8", suelo: ["#f0b8d8", "#d890b8"], pieza: "hada" }
        ];
        const tramoDe = (x, y) => {
          const i = Math.floor(vuelta(x, 256) / 32);
          const f = (vuelta(x, 256) % 32) / 32;
          if (f > 0.8 && umbral(x, y) < ((f - 0.8) / 0.2) * 0.5) return TRAMOS[(i + 1) % 8];
          if (f < 0.2 && umbral(x, y) < ((0.2 - f) / 0.2) * 0.5) return TRAMOS[(i + 7) % 8];
          return TRAMOS[i];
        };
        // El cielo de cada tramo, cada vez más denso hacia abajo, y el suelo
        for (let x = 0; x < l.ancho; x++) {
          const top = 48 + Math.round(Math.sin((x * 2 * Math.PI * 3) / l.ancho) * 1.5);
          for (let y = 6; y < top; y++) if (umbral(x, y) < 0.32 * ((y - 6) / (top - 6)) ** 1.5) l.poner(x, y, tramoDe(x, y).cielo, 0.42);
          for (let y = top; y < l.alto; y++) {
            const tramo = tramoDe(x, y);
            l.poner(x, y, y === top ? tramo.cielo : (y - top) / 8 + umbral(x, y) - 0.5 > 0.5 ? tramo.suelo[1] : tramo.suelo[0], 0.82);
          }
        }
        // Lo de cada tramo en el suelo
        for (let i = 0; i < 8; i++) {
          for (let k = 0; k < 10; k++) {
            const x = i * 32 + 3 + Math.floor(azar() * 26);
            const y = 52 + Math.floor(azar() * 10);
            const pieza = TRAMOS[i].pieza;
            if (pieza === "agua") rect(l, x, y, 3, 1, "#d8f2ff", 0.9);
            if (pieza === "rayo") mapa(l, x, y - 2, ["#.", ".#", "#."], { "#": "#fff080" }, 0.9);
            if (pieza === "fuego") mapa(l, x, y - 3, [".a.", "aba", "aba"], { a: "#ff8a2a", b: "#ffe060" }, 0.92);
            if (pieza === "sol") mapa(l, x, y - 1, [".a.", "aaa", ".a."], { a: "#ffc8f0" }, 0.85);
            if (pieza === "luna") mapa(l, x, y - 1, ["aaa", "a.a", "aaa"], { a: "#ffd84a" }, 0.85);
            if (pieza === "hoja") mapa(l, x, y - 2, ["..a", ".ab", "ab."], { a: "#8ad070", b: "#4a8a3a" }, 0.92);
            if (pieza === "hielo") mapa(l, x, y - 3, ["a", "a", "b"], { a: "#ffffff", b: "#6ad0e8" }, 0.92);
            if (pieza === "hada") mapa(l, x, y - 1, ["a.a", "aaa", ".a."], { a: "#ff6aa8" }, 0.9);
          }
        }
        // Las estrellas del tramo de la luna
        for (let k = 0; k < 6; k++) l.poner(128 + 3 + Math.floor(azar() * 26), 8 + Math.floor(azar() * 30), "#e6ecff", 0.7);
        // Las huellas de Eevee, cruzándolo todo
        for (let x = 4; x < l.ancho; x += 11) {
          const y = (x / 11) % 2 < 1 ? 56 : 59;
          mapa(l, x, y, ["a.a.a", ".....", ".aaa.", ".aaa."], { a: "#3a2a20" }, 0.4);
        }
      }
    }]
    };
  })(),

  espacio: {
    comentario: "Espacio exterior: nebulosas de colores que pasan despacio, estrellas que titilan, un planeta con anillos y otros tres pequeños (en el centro y a la derecha: a la izquierda va la foto), estrellas fugaces, un cohete que cruza y el suelo de una luna con cráteres",
    tejido: "arroz",
    cielo: "linear-gradient(160deg, #2c1660, #1e1c56 50%, #10304e)",
    // Una sola vuelta de 32 s: las estrellas cambian de dibujo cada 1,3 s, la nebulosa se desliza,
    // el cohete cruza de izquierda a derecha (meciéndose) y las fugaces pasan cada una en su momento
    animacion: { duracion: 32, paradas: [...repartidos(32), ...saltos(24), ...FUGACES_ESPACIO.flatMap(([desde, hasta]) => [desde, hasta])] },
    capas: [
      ...FUGACES_ESPACIO.map(([desde, hasta, x], k) => ({
        nombre: `fugaz-${k + 1}`, archivo: "fugaz", ancho: 32, alto: 16, repetir: "no", sitio: { x, lado: "derecha", y: -20, desde: "arriba" },
        mueve: (t) => {
          const p = Math.max(0, Math.min(1, (t - desde) / (hasta - desde)));
          return [-p * 300, p * 150];
        },
        pintar: k ? undefined : (l) => {
          for (let n = 0; n < 28; n++) {
            const px = 3 + n;
            const py = 13 - Math.round(n * 0.45);
            if (n < 6 || umbral(px, py) < 1 - n / 28) l.poner(px, py, n < 3 ? "#ffffff" : n < 12 ? "#ffe0f4" : "#c890e0", 0.95 - n * 0.02);
          }
          rect(l, 2, 12, 2, 2, "#ffffff", 1);
        }
      })), {
      nombre: "cohete", ancho: 20, alto: 11, repetir: "no", sitio: { x: -30, y: 34, desde: "arriba" },
      mueve: (t) => [Math.round(t * 900), Math.round(Math.sin(2 * Math.PI * 4 * t) * 2)],
      pintar(l) {
        // De lado, mirando a la derecha: la llama, las aletas, el cuerpo con su ventanilla y la punta
        rect(l, 0, 4, 5, 3, "#ff9a30");
        rect(l, 2, 5, 3, 1, "#fff080");
        for (const [x, y] of [[5, 1], [6, 1], [5, 2], [6, 2], [7, 2], [5, 8], [6, 8], [5, 9], [6, 9], [7, 8]]) l.poner(x, y, "#e8383a");
        rect(l, 6, 3, 10, 5, "#f4f4fa");
        rect(l, 6, 7, 10, 1, "#c8c8d8");
        rect(l, 6, 3, 10, 1, "#ffffff");
        rect(l, 16, 4, 2, 3, "#e8383a");
        l.poner(18, 5, "#e8383a");
        disco(l, 12, 5, 1, "#3a5070");
        l.poner(12, 5, "#7ac8ff");
      }
    }, {
      nombre: "planeta", ancho: 52, alto: 34, repetir: "no", sitio: { x: 60, lado: "centro", y: 4, desde: "arriba" },
      pintar(l) {
        const [cx, cy, r] = [26, 17, 12];
        const anillo = (dx, dy) => Math.abs((dx / 23) ** 2 + (dy / 5) ** 2 - 1) < 0.2;
        for (let y = 0; y < l.alto; y++) {
          for (let x = 0; x < l.ancho; x++) {
            const [dx, dy] = [x - cx, y - cy];
            if (dx * dx + dy * dy > r * r) continue;
            if (anillo(dx, dy) && dy < 0) continue; // el anillo pasa por detrás
            const luz = (-dx - dy) / (r * 1.6) + 0.15;
            const banda = Math.floor((dy + r) / 4) % 2;
            const c = luz > 0.35 ? (banda ? "#ffe0b0" : "#ffd29a") : luz > -0.25 || umbral(x, y) < luz + 0.6 ? (banda ? "#f0b070" : "#e09a5a") : banda ? "#c07840" : "#a8643a";
            l.poner(x, y, c);
          }
        }
        for (let y = 0; y < l.alto; y++) {
          for (let x = 0; x < l.ancho; x++) {
            const [dx, dy] = [x - cx, y - cy];
            if (anillo(dx, dy) && (dy >= 0 || dx * dx + dy * dy > r * r)) l.poner(x, y, Math.abs(dx) > 18 ? "#a890d8" : dx < 0 ? "#f0e4ff" : "#d0c0f0", 0.95);
          }
        }
      }
    }, {
      nombre: "planetita", ancho: 14, alto: 14, repetir: "no", sitio: { x: 5, lado: "centro", y: 30, desde: "arriba" },
      pintar(l) { planetaChico(l, 7, 7, 5, ["#9af0e0", "#4ac8c0", "#2a8a98"]); }
    }, {
      nombre: "planeta-rojo", ancho: 10, alto: 10, repetir: "no", sitio: { x: 118, lado: "centro", y: 2, desde: "arriba" },
      pintar(l) { planetaChico(l, 5, 5, 3, ["#ffb0a0", "#e8604a", "#a83a2a"]); }
    }, {
      nombre: "planeta-lila", ancho: 20, alto: 12, repetir: "no", sitio: { x: -28, lado: "centro", y: 48, desde: "arriba" },
      pintar(l) {
        planetaChico(l, 10, 6, 4, ["#e8c8ff", "#b07ae8", "#7a4ab8"]);
        for (let x = 1; x < 20; x++) if (Math.abs(x - 10) > 3) l.poner(x, 6 + Math.round((x - 10) * 0.15), "#fff0c8", 0.85);
      }
    }, {
      nombre: "suelo", ancho: 256, alto: 22, repetir: "x", sitio: { y: 0, desde: "abajo" },
      pintar(l, azar) {
        const tope = monte(l, azar, { base: 10, alto: 6, ondas: [[2, 0.3], [5, 0.15]], color: "#7e7aa2", claro: "#b8b4d8", a: 1 });
        for (let i = 0; i < 9; i++) {
          const cx = Math.floor((i * l.ancho) / 9 + azar() * 14);
          const cy = tope[vuelta(cx, 256)] + 5 + Math.floor(azar() * 8);
          const rx = 3 + Math.floor(azar() * 4);
          for (let dy = -2; dy <= 2; dy++) {
            for (let dx = -rx; dx <= rx; dx++) {
              const d = (dx / rx) ** 2 + (dy / 2) ** 2;
              if (d <= 1) l.poner(cx + dx, cy + dy, d > 0.55 && dy > 0 ? "#c8c4e0" : d > 0.55 && dy < 0 ? "#4e4a70" : "#625e86");
            }
          }
        }
        for (let i = 0; i < 30; i++) l.poner(Math.floor(azar() * l.ancho), 14 + Math.floor(azar() * 8), i % 2 ? "#9a96bc" : "#6a668e");
      }
    }, {
      nombre: "estrellas", ancho: 384, alto: 96, repetir: "xy", sitio: { y: 0, desde: "arriba" },
      mueve: (t) => [(Math.floor(t * 24 + 1e-6) % 4) * 96, 0],
      pintar(l, azar) {
        for (let i = 0; i < 30; i++) {
          const x = Math.floor(azar() * 96);
          const y = Math.floor(azar() * 96);
          const fase = Math.floor(azar() * 4);
          const color = ["#ffffff", "#c9d4ff", "#ffe0a0", "#ffb0d8"][i % 4];
          for (let dibujo = 0; dibujo < 4; dibujo++) {
            const nivel = i % 3 ? [3, 2, 1, 2][(dibujo + fase) % 4] : 2;
            const px = x + dibujo * 96;
            if (nivel === 1) {
              l.poner(px, y, color, 0.35);
              continue;
            }
            l.poner(px, y, color, nivel === 3 ? 1 : 0.75);
            if (nivel === 3) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) l.poner(px + dx, y + dy, color, 0.6);
          }
        }
      }
    }, {
      nombre: "nebulosa", ancho: 256, alto: 110, repetir: "x", sitio: { y: 0, desde: "arriba" },
      mueve: (t) => [-256 * t, 0],
      pintar(l, azar) {
        const fases = Array.from({ length: 6 }, () => azar() * Math.PI * 2);
        const s = (x, y, kx, ky, f) => Math.sin((2 * Math.PI * kx * x) / 256 + y * ky + f);
        for (let y = 0; y < l.alto; y++) {
          for (let x = 0; x < 256; x++) {
            const n = s(x, 0, 2, 0, fases[0]) * Math.sin(y * 0.06 + fases[1]) * 0.6 + s(x, 0, 5, 0, fases[2]) * Math.sin(y * 0.13 + fases[4]) * 0.3 + s(x, y, 9, 0.2, fases[5]) * 0.1 - 0.05;
            const tono = s(x, y, 1, 0.03, fases[3]);
            const densidad = Math.max(0, n) * (1 - y / 140);
            if (umbral(x, y) < densidad) l.poner(x, y, tono > 0.3 ? "#e070c8" : tono > -0.3 ? "#8a6af0" : "#40c0d8", 0.38);
            else if (umbral(x, y) < densidad * 2.2) l.poner(x, y, tono > 0.3 ? "#a04a9a" : tono > -0.3 ? "#5a4ab8" : "#2a8aa8", 0.25);
          }
        }
      }
    }, {
      nombre: "polvo", ancho: 64, alto: 64, repetir: "xy", sitio: { y: 0, desde: "arriba" },
      pintar(l, azar) {
        for (let i = 0; i < 14; i++) l.poner(Math.floor(azar() * 64), Math.floor(azar() * 64), i % 3 ? "#8a90c8" : "#ffffff", i % 3 ? 0.5 : 0.7);
      }
    }]
  },

  rocket: (() => {
    // Estampado, no una habitación: chapa con la R, franjas de peligro arriba y abajo, alarmas que
    // parpadean en las esquinas de arriba, cajas en las de abajo y, a la derecha del centro (a la
    // izquierda va la foto), Wobbuffet, de pie sobre el suelo (un dibujo por momento,
    // como dice WOBBUFFET; de entrada, la recta)
    const wobbuffets = LADEOS_WOBBUFFET.map((lado, dibujo) => ({
      // (los pies, en la franja de abajo, que mide 8)
      nombre: `wobbuffet-${dibujo}`, ancho: 56, alto: 56, repetir: "no", recortar: true, sitio: { x: 58, lado: "centro", y: -2, desde: "abajo" }, sinBordar: true,
      pintar(l) { pintarWobbuffet(l, 28, 44, lado); }
    }));
    // Las alarmas de las esquinas de arriba: encendida y apagada se turnan
    const alarmas = ["derecha", "izquierda"].map((lado) => [true, false].map((encendida) => ({
      nombre: `alarma-${lado}-${encendida ? "on" : "off"}`, ancho: 32, alto: 34, repetir: "no", sitio: { x: 6, lado, y: 6, desde: "arriba" },
      pintar(l) { alarma(l, 16, encendida); }
    })));
    return {
      comentario: "Guarida Rocket: un diseño para la tarjeta: chapa con la R, franjas de peligro arriba y abajo, alarmas rojas que parpadean en las esquinas de arriba, una cinta transportadora que cruza de lado a lado con las Poké Balls y las cajas robadas, cajas y un barril en las esquinas de abajo y, a la derecha del centro, Wobbuffet, de pie sobre el suelo, que se menea de vez en cuando",
      cielo: "linear-gradient(160deg, #5a2a36, #3a3240 55%, #2c2a34)",
      tejido: "gofre",
      animacion: [
        { nombre: "cinta", eje: "x", duracion: 32, pasos: 256, mueve: { cinta: [-256, 0], robado: [-256, 0] } },
        turnos(4.8, [{ capas: wobbuffets, pasos: WOBBUFFET }, ...alarmas.map((capas) => ({ capas, pasos: ciclo(8, 2) }))])
      ],
      // (las cajas, cada una su pieza: la de arriba, con un píxel de hueco; y su costura, de hilo más
      // oscuro: la clara sobre la madera destacaba demasiado)
      capas: [...wobbuffets, ...alarmas.flat(),
        ...esquinas(60, 44, (l) => {
          cajaRocket(l, l.ancho - 22, l.alto - 21);
          cajaRocket(l, l.ancho - 39, l.alto - 21);
          cajaRocket(l, l.ancho - 30, l.alto - 35);
        }, ["abajo-derecha"]).map((capa) => ({ ...capa, hilo: HILO_OSCURO })),
        ...esquinas(60, 44, (l) => {
          cajaRocket(espejado(l, true, false), 10, l.alto - 21); // (al derecho: si no, la R sale del revés)
          barril(l, l.ancho - 36, l.alto - 8);
        }, ["abajo-izquierda"]).map((capa) => ({ ...capa, hilo: HILO_OSCURO })), {
          // Una tubería bajo la franja de arriba, con válvulas y relojes de presión de vez en cuando
          nombre: "tuberia", ancho: 512, alto: 10, repetir: "x", sitio: { y: 8, desde: "arriba" },
          pintar(l, azar) {
            rect(l, 0, 1, l.ancho, 3, "#5a5e6a");
            rect(l, 0, 1, l.ancho, 1, "#8a8e9a");
            for (let x = 0; x < l.ancho; x += 24) rect(l, x, 0, 2, 5, "#3a3e48");
            for (let x = 20 + Math.floor(azar() * 30); x < l.ancho - 10; x += 40 + Math.floor(azar() * 70)) {
              if (azar() < 0.5) {
                disco(l, x, 6, 3, "#c8ccd4");
                disco(l, x, 6, 2, "#f4f4f8");
                l.poner(x + 1, 5, "#e8242e");
                l.poner(x, 6, "#2a2a30");
              } else {
                rect(l, x - 1, 4, 3, 2, "#3a3e48");
                rect(l, x - 3, 6, 7, 1, "#e8242e");
                l.poner(x, 5, "#a01820");
              }
            }
          }
        }, {
          // La cinta transportadora (los rodillos, quietos; la goma, con sus muescas, avanza) y lo robado encima
          nombre: "robado", ancho: 256, alto: 15, repetir: "x", sitio: { y: 17, desde: "abajo" }, sinCostura: true,
          pintar(l) { [[16, "poke"], [44, "super"], [76, "caja"], [108, "ultra"], [134, "poke"], [166, "pepita"], [194, "master"], [226, "caja"]].forEach(([x, que]) => loRobado(l, x, l.alto, que)); }
        }, {
          nombre: "cinta", ancho: 16, alto: 4, repetir: "x", sitio: { y: 13, desde: "abajo" }, sinBordar: true,
          pintar(l) {
            rect(l, 0, 0, 16, 1, "#9aa0ae");
            rect(l, 0, 1, 16, 3, "#3c404c");
            rect(l, 0, 0, 2, 4, "#5c6270");
            for (let x = 8; x < 11; x++) l.poner(x, 2, "#f0c020");
          }
        }, {
          nombre: "rodillos", ancho: 16, alto: 6, repetir: "x", sitio: { y: 8, desde: "abajo" }, sinBordar: true,
          pintar(l) {
            rect(l, 0, 0, 16, 6, "#262830");
            disco(l, 8, 2, 2, "#7a808e");
            l.poner(8, 2, "#262830");
            l.poner(7, 1, "#c0c4d0");
            rect(l, 0, 5, 16, 1, "#4a4e5a");
          }
        }, {
          // Por el medio, sueltas y medio transparentes: erres grandes
          nombre: "motivos", ancho: 384, alto: 96, repetir: "xy", sitio: { x: 50, y: 22, desde: "arriba" },
          pintar(l) {
            const R = ["######.", "##...##", "##...##", "######.", "##.##..", "##..##.", "##...##"];
            for (const [x, y] of [[40, 16], [170, 62], [290, 26], [100, 86]]) mapa(l, x, y, R, { "#": "#d8283a" }, 0.22);
          }
        }, {
          nombre: "franja-arriba", ancho: 16, alto: 8, repetir: "x", sitio: { y: 0, desde: "arriba" },
          pintar(l) { franjaDePeligro(l); }
        }, {
          nombre: "franja-abajo", ancho: 16, alto: 8, repetir: "x", sitio: { y: 0, desde: "abajo" },
          pintar(l) { franjaDePeligro(espejado(l, false, true)); }
        }, {
          nombre: "estampado", ancho: 32, alto: 32, repetir: "xy", sitio: { y: 0, desde: "arriba" },
          pintar(l) {
            // La R al tresbolillo y remaches
            for (const [x, y] of [[6, 6], [22, 22]]) mapa(l, x, y, ["rrrr.", "r...r", "rrrr.", "r.r..", "r..rr"], { r: "#c8283a" }, 0.3);
            for (const [x, y] of [[22, 6], [6, 22]]) {
              l.poner(x, y, "#8a8e9a", 0.5);
              l.poner(x + 1, y + 1, "#1c1e24", 0.5);
            }
          }
        }]
    };
  })(),

  cementerio: {
    comentario: "Cementerio: lápidas (con flores en alguna), un árbol seco, una verja, la luna llena, niebla que pasa y fantasmitas que flotan",
    // (2026-12-03: la tela, más suave, y el cielo con menos salto de un tono a otro: con el canalé tan
    // marcado, el cambio se notaba mucho)
    tejido: "canale",
    fuerzaTela: 0.5,
    cielo: "linear-gradient(to bottom, #45307a, #3a2e68 55%, #2e2a54)",
    // Dos animaciones: de lado, despacio (los fantasmas, unos a un lado y otros al otro, y la
    // niebla), y arriba y abajo, más deprisa (los fantasmas flotando)
    animacion: [
      { nombre: "deriva", eje: "x", duracion: 60, mueve: { "fantasmas-cerca": [256, 0], "fantasmas-lejos": [-256, 0], niebla: [512, 0] } },
      {
        nombre: "flota", eje: "y", duracion: 4, paradas: Array.from({ length: 17 }, (_, i) => i / 16),
        mueve: { "fantasmas-cerca": (t) => [0, Math.sin(2 * Math.PI * t) * 3], "fantasmas-lejos": (t) => [0, Math.cos(2 * Math.PI * t) * 2.5] }
      }
    ],
    capas: [{
      nombre: "fantasmas-cerca", ancho: 256, alto: 40, repetir: "x", sitio: { y: 16, desde: "abajo" },
      pintar(l) { for (const [x, y] of [[40, 10], [168, 20]]) fantasma(l, x, y, 0.85); }
    }, {
      nombre: "fantasmas-lejos", ancho: 256, alto: 40, repetir: "x", sitio: { y: 26, desde: "abajo" },
      pintar(l) { for (const [x, y] of [[104, 14], [226, 6]]) fantasma(l, x, y, 0.55); }
    }, {
      // La niebla, por todo (2026-12-03, pedido: como la nebulosa de «Espacio exterior»; antes eran dos
      // franjas, por el suelo y algo más arriba, y lo de arriba se quedaba sin niebla): bancos grandes
      // y deshilachados que pasan despacio; la tesela da la vuelta también a lo alto
      nombre: "niebla", ancho: 256, alto: 128, repetir: "xy", sitio: { y: 0, desde: "arriba" },
      pintar(l, azar) {
        const fases = Array.from({ length: 6 }, () => azar() * Math.PI * 2);
        const s = (x, kx, f) => Math.sin((2 * Math.PI * kx * x) / 256 + f);
        const t = (y, ky, f) => Math.sin((2 * Math.PI * ky * y) / 128 + f);
        for (let y = 0; y < l.alto; y++) {
          for (let x = 0; x < l.ancho; x++) {
            const n = s(x, 2, fases[0]) * t(y, 1, fases[1]) * 0.6 + s(x, 5, fases[2]) * t(y, 3, fases[3]) * 0.3 + Math.sin((2 * Math.PI * (9 * x / 256 + 2 * y / 128)) + fases[4]) * 0.12 - 0.08;
            const densidad = Math.max(0, n) * 0.75;
            if (umbral(x, y) < densidad) l.poner(x, y, "#d4d0e8", 0.3);
            else if (umbral(x, y) < densidad * 2) l.poner(x, y, "#a8a2cc", 0.2);
          }
        }
      }
    }, {
      nombre: "luna", ancho: 28, alto: 28, repetir: "no", sitio: { x: 34, lado: "derecha", y: 8, desde: "arriba" },
      pintar(l) {
        brillo(l, 14, 14, 14, "#dfe8c0", 0.45, 0.25);
        disco(l, 14, 14, 8, "#eef0d8", 0.95);
        for (const [x, y, r] of [[11, 11, 2], [17, 16, 1], [15, 10, 1]]) disco(l, x, y, r, "#cfd2b8", 0.95);
      }
    }, {
      nombre: "tumbas", ancho: 256, alto: 60, repetir: "x", sitio: { y: 0, desde: "abajo" },
      pintar(l, azar) {
        // La verja del fondo
        for (let x = 0; x < l.ancho; x++) {
          for (const y of [30, 38]) l.poner(x, y, "#1e1e2a", 0.42);
          if (x % 4 === 0) {
            rect(l, x, 27, 1, 16, "#1e1e2a", 0.42);
            l.poner(x, 26, "#2e2e3e", 0.42);
          }
        }
        const tope = monte(l, azar, { base: 46, alto: 10, ondas: [[1, 0.3], [3, 0.15]], color: "#2e3e30", claro: "#3e5040", a: 0.8 });
        // El árbol seco
        const rama = (x, y, largo, dx, grosor) => {
          for (let k = 0; k < largo; k++) {
            x += dx * (k % 2 ? 1 : 0.6);
            y -= 1;
            rect(l, Math.round(x), y, grosor, 1, "#2a2228", 0.88);
            if (grosor > 1 && k === Math.floor(largo / 2)) rama(x, y, largo * 0.6, -dx, grosor - 1);
          }
          return [x, y];
        };
        const pie = tope[200];
        rect(l, 199, pie - 22, 3, 22, "#2a2228", 0.88);
        rama(200, pie - 20, 12, -0.7, 2);
        rama(201, pie - 22, 14, 0.6, 2);
        rama(200, pie - 14, 8, 1, 1);
        // Las lápidas
        const lapida = (x, alto, forma, flores) => {
          const base = tope[vuelta(x + 4, 256)] + 3;
          if (forma === "cruz") {
            rect(l, x + 3, base - alto, 3, alto, "#8a8a96", 0.92);
            rect(l, x, base - alto + 3, 9, 3, "#8a8a96", 0.92);
            rect(l, x + 3, base - alto, 1, alto, "#a8a8b4", 0.92);
            rect(l, x + 5, base - alto, 1, alto, "#5a5a66", 0.92);
          } else {
            for (let y = 0; y < alto; y++) {
              const media = y < 3 ? [2, 3, 4][y] : 4;
              for (let dx = -media; dx <= media; dx++) l.poner(x + 4 + dx, base - alto + y, dx === -media ? "#a8a8b4" : dx === media ? "#5a5a66" : "#8a8a96", 0.92);
            }
            rect(l, x + 4, base - alto + 4, 1, 4, "#4a4a56", 0.92);
            rect(l, x + 3, base - alto + 5, 3, 1, "#4a4a56", 0.92);
          }
          rect(l, x - 1, base, 11, 1, "#3a3a46", 0.92);
          if (flores) {
            l.poner(x + 1, base - 1, "#e83a4a", 0.95);
            l.poner(x + 2, base - 2, "#ffffff", 0.95);
            l.poner(x + 7, base - 1, "#f0c040", 0.95);
          }
        };
        [[14, 12, "redonda", true], [40, 15, "cruz", false], [66, 10, "redonda", false], [96, 13, "redonda", true],
          [124, 16, "cruz", true], [150, 11, "redonda", false], [176, 14, "redonda", true], [226, 12, "cruz", false]]
          .forEach(([x, alto, forma, flores]) => lapida(x, alto, forma, flores));
        suelo(l, 56, ["#26342a", "#1e2a22"], 0.88);
        for (let i = 0; i < 24; i++) {
          const x = Math.floor(azar() * l.ancho);
          l.poner(x, 55, "#3e5040", 0.88);
          l.poner(x + 1, 54, "#3e5040", 0.88);
        }
      }
    }]
  },

  marino: {
    comentario: "Fondo marino: luz que ondea arriba, algas, corales, una estrella de mar, un cofre, peces que pasan y burbujas que suben",
    tejido: "panal",
    cielo: "linear-gradient(to bottom, #2c98c8, #1d6aa0 50%, #12457a)",
    animacion: { duracion: 16, pasos: 256 },
    capas: [{
      nombre: "burbujas", ancho: 64, alto: 128, repetir: "xy", sitio: { y: 0, desde: "arriba" }, mueve: [0, -256],
      pintar(l, azar) {
        for (let i = 0; i < 8; i++) {
          const x = Math.floor(azar() * 64);
          const y = Math.floor(azar() * 128);
          if (i % 3) {
            for (const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) l.poner(x + dx, y + dy, "#d8f6ff", 0.75);
          } else {
            for (const [dx, dy] of [[-1, -2], [0, -2], [1, -2], [2, -1], [2, 0], [2, 1], [1, 2], [0, 2], [-1, 2], [-2, 1], [-2, 0], [-2, -1]]) l.poner(x + dx, y + dy, "#d8f6ff", 0.75);
            l.poner(x - 1, y - 1, "#ffffff", 0.9);
          }
        }
      }
    }, {
      nombre: "peces", ancho: 128, alto: 40, repetir: "x", sitio: { y: 26, desde: "abajo" }, mueve: [256, 0],
      pintar(l) {
        const pez = (x, y, cuerpo, aleta) => mapa(l, x, y, ["a.bbb.", ".abbbo", "a.bbb."], { a: aleta, b: cuerpo, o: "#1a1a24" }, 0.9);
        for (const [dx, dy] of [[0, 0], [8, -3], [9, 4], [17, 1], [16, -6]]) pez(10 + dx, 18 + dy, "#ffd040", "#f0a020");
        for (const [dx, dy] of [[0, 0], [9, 3], [7, -4]]) pez(80 + dx, 8 + dy, "#5ab0ff", "#2a70d0");
        pez(110, 30, "#ff7a6a", "#d04a3a");
      }
    }, {
      nombre: "superficie", ancho: 256, alto: 12, repetir: "x", sitio: { y: 0, desde: "arriba" },
      pintar(l) {
        for (let x = 0; x < l.ancho; x++) {
          const y = 3 + Math.round(Math.sin((x * 2 * Math.PI * 8) / 256) * 1.5 + Math.sin((x * 2 * Math.PI * 3) / 256));
          l.poner(x, y, "#e8fbff", 0.55);
          for (let k = 1; k < 8; k++) if (umbral(x, y + k) < 0.3 * (1 - k / 8)) l.poner(x, y + k, "#9ae0f6", 0.35);
        }
      }
    }, {
      // Rocas, corales, la estrella de mar, conchas y el cofre, cada uno su pieza (2026-12-03: con la
      // arena eran una sola, y la costura de la arena los atravesaba a todos)
      nombre: "arrecife-cosas", ancho: 256, alto: 58, repetir: "x", sitio: { y: 0, desde: "abajo" },
      pintar(l) {
        // Rocas
        for (const [x, r] of [[60, 6], [200, 7]]) {
          disco(l, x, 52, r, "#4a6a8a", 1);
          disco(l, x - 2, 50, r - 2, "#6a8aa8", 1);
        }
        // Corales que se ramifican
        const coral = (x, y, largo, dx, color) => {
          for (let k = 0; k < largo; k++) {
            x += dx * (k % 3 === 0 ? 1 : 0);
            l.poner(x, y - k, color, 1);
            l.poner(x + 1, y - k, color, 1);
            if (k === Math.floor(largo / 2) && largo > 4) coral(x, y - k, Math.floor(largo * 0.6), -dx || 1, color);
          }
          l.poner(x, y - largo, "#ffffff", 0.6);
        };
        for (const [x, color] of [[48, "#ff7aa0"], [88, "#ff9a50"], [136, "#c87aff"], [188, "#ff7aa0"], [222, "#ff9a50"]]) {
          coral(x, 50, 12, -1, color);
          coral(x + 3, 50, 9, 1, color);
        }
        // Una estrella de mar, conchas y un cofre
        mapa(l, 100, 52, ["..a..", "aaaaa", ".aaa.", "a...a"], { a: "#ff8a3a" }, 1);
        mapa(l, 150, 54, [".aa.", "abba"], { a: "#ffd8e0", b: "#e8a8b8" }, 1);
        mapa(l, 244, 46, [
          ".bbbbbbbb.",
          "baaaaaaaab",
          "bbbbybbbbb",
          "baaaaaaaab",
          "baaaaaaaab",
          "bbbbbbbbbb"
        ], { a: "#8a5a30", b: "#5a3a1a", y: "#f0c040" }, 1);
        for (const [x, y] of [[243, 45], [254, 44]]) l.poner(x, y, "#ffe080", 0.9);
      }
    }, {
      // La arena, sin costura (una raya recta que no seguía nada), con las algas detrás
      nombre: "arena", archivo: "arrecife", ancho: 256, alto: 58, repetir: "x", sitio: { y: 0, desde: "abajo" }, sinCostura: true,
      pintar(l, azar) {
        // Algas largas que ondean
        for (const x of [20, 34, 112, 160, 172, 236]) {
          const alto = 30 + Math.floor(azar() * 22);
          for (let k = 0; k < alto; k++) {
            const px = x + Math.round(Math.sin(k / 4 + x) * 1.6);
            rect(l, px, 50 - k, 2, 1, k % 5 ? "#3a8a5a" : "#5ab070", 0.75);
            if (k % 6 === 3) l.poner(px + 2, 50 - k, "#5ab070", 0.75);
          }
        }
        monte(l, azar, { base: 50, alto: 6, ondas: [[2, 0.3], [5, 0.15]], color: "#e6d29a", claro: "#f6e6b8", a: 0.8 });
        for (let i = 0; i < 40; i++) rect(l, Math.floor(azar() * l.ancho), 50 + Math.floor(azar() * 8), 2, 1, "#c8b07a", 0.8);
      }
    }]
  },

  // El id sigue siendo «tormenta» (es el que guardan las compras), pero ahora es «Feria»
  tormenta: (() => {
    // Una vuelta de 12 s en 48 tramos: la noria cambia de dibujo en cada uno (6 dibujos: va
    // girando), los banderines se mecen cada dos y los globitos suben sin parar
    const TRAMOS = 48;
    const tramo = (t) => Math.floor(t * TRAMOS + 1e-6);
    const norias = Array.from({ length: 6 }, (_, k) => {
      const capa = {
        nombre: `noria-${k}`, ancho: 64, alto: 66, repetir: "no", recortar: true, sitio: { x: 50, lado: "centro", y: 6, desde: "abajo" },
        apartada: k > 0,
        pintar(l) { noria(l, 32, 27, 24, (k * Math.PI) / 4 / 6); }
      };
      capa.mueve = (t) => [0, tramo(t) % 6 === k ? -apartadaDe(capa) : lejos(capa) - apartadaDe(capa)];
      return capa;
    });
    const banderines = [0, 1].map((k) => {
      const capa = {
        nombre: `banderines-${k}`, ancho: 128, alto: 18, repetir: "x", sitio: { y: 0, desde: "arriba" },
        apartada: k > 0,
        pintar(l) { tiraDeBanderines(l, k); }
      };
      capa.mueve = (t) => [0, Math.floor(tramo(t) / 2) % 2 === k ? -apartadaDe(capa) : lejos(capa) - apartadaDe(capa)];
      return capa;
    });
    // La montaña rusa, a la izquierda de la noria: la vía (MONTANA_ANCHO de ancho, sobre el césped) y la
    // vagoneta, que la recorre de ida y vuelta en cada vuelta (rápida en las bajadas, lenta al llegar
    // a los extremos), siempre apoyada en la vía
    const MONTANA = { x: -40, abajo: 6 };
    const vagoneta = {
      nombre: "vagoneta", ancho: 9, alto: 7, repetir: "no", sitio: { x: MONTANA.x - MONTANA_ANCHO / 2, lado: "centro", y: 0, desde: "abajo" },
      mueve: (t) => {
        const x = 6 + (MONTANA_ANCHO - 12) * (0.5 - 0.5 * Math.cos(2 * Math.PI * t));
        return [Math.round(x), -(MONTANA.abajo + MONTANA_ALTO - alturaVia(Math.round(x)))];
      },
      pintar(l) {
        // Dos pasajeros con los brazos arriba y el carro rojo con sus ruedas
        for (const x of [2, 6]) {
          l.poner(x, 0, "#ffd23a");
          l.poner(x, 1, "#ffe0c8");
          l.poner(x - 1, 0, "#ffe0c8");
        }
        rect(l, 0, 2, 9, 3, "#e8383a");
        rect(l, 0, 2, 9, 1, "#ff7a7a");
        rect(l, 0, 4, 9, 1, "#a82428");
        for (const x of [1, 7]) l.poner(x, 5, "#3a3040");
      }
    };
    return {
      comentario: "Feria: un diseño para la tarjeta: crema con confeti, banderines de colores que se mecen arriba, una noria que gira a la derecha del centro y, a su izquierda, una montaña rusa con su vagoneta que sube y baja, una carpa de rayas y un ramo de globos en las esquinas de abajo, globitos que suben y un borde de césped",
      tejido: "cesta",
      cielo: "linear-gradient(160deg, #fff6dc, #ffe6c4 55%, #ffd4b0)",
      animacion: { duracion: 12, paradas: [0, ...saltos(TRAMOS), 1] },
      capas: [...banderines, ...norias, vagoneta, {
        nombre: "montana-rusa", ancho: MONTANA_ANCHO, alto: MONTANA_ALTO, repetir: "no", sitio: { x: MONTANA.x, lado: "centro", y: MONTANA.abajo, desde: "abajo" },
        pintar(l) { montanaRusa(l); }
      },
        ...esquinas(56, 44, (l) => { carpa(l, l.ancho - 24, l.alto - 6); }, ["abajo-derecha"]),
        ...esquinas(56, 48, (l) => { ramoDeGlobos(l, l.ancho - 18, l.alto - 6); }, ["abajo-izquierda"]), {
          nombre: "globitos", ancho: 96, alto: 128, repetir: "xy", sitio: { x: 40, y: 0, desde: "arriba" },
          mueve: (t) => [0, -128 * t],
          pintar(l) {
            for (const [x, y, k] of [[20, 30, 0], [70, 90, 2], [50, 10, 1]]) globito(l, x, y, COLORES_GLOBITO[k]);
          }
        }, {
          nombre: "cesped", ancho: 64, alto: 8, repetir: "x", sitio: { y: 0, desde: "abajo" },
          pintar(l, azar) {
            rect(l, 0, 4, l.ancho, 4, "#6cbc5a");
            rect(l, 0, 4, l.ancho, 1, "#9ad87a");
            for (let x = 0; x < l.ancho; x += 2) {
              const alto = 1 + Math.floor(azar() * 3);
              rect(l, x, 4 - alto, 1, alto, "#7ac868");
            }
            for (const x of [9, 30, 51]) {
              l.poner(x, 2, ["#ff6a8a", "#ffe066", "#ffffff"][x % 3]);
            }
          }
        }, {
          nombre: "estampado", ancho: 32, alto: 32, repetir: "xy", sitio: { y: 0, desde: "arriba" },
          pintar(l) {
            // Confeti: tiritas de colores en distintas posturas
            for (const [x, y, color, tumbada] of [[4, 6, "#ff6a8a", true], [20, 3, "#4aa8ff", false], [12, 18, "#ffd23a", false], [27, 24, "#7ad05a", true], [6, 27, "#c07aff", false], [24, 13, "#ff9a3a", true]]) {
              l.poner(x, y, color, 0.6);
              l.poner(x + (tumbada ? 1 : 0), y + (tumbada ? 0 : 1), color, 0.6);
            }
          }
        }]
    };
  })(),

  // ----- Los seis de 2026-12-16 (tercera tanda) -----

  cuaderno: {
    comentario: "Cuaderno: un diseño para la tarjeta: hoja de cuadros con garabatos a boli, la espiral arriba, una nota adhesiva con una Poké Ball dibujada en la esquina, lápices de colores abajo y la regla por el borde",
    tejido: "lino",
    cielo: "linear-gradient(160deg, #ffffff, #f6f9ff 55%, #e6effc)",
    capas: [
      ...esquinas(52, 40, (l) => {
        // La nota, con su papel celo y su dibujo
        const [x, y] = [l.ancho - 33, 11];
        rect(l, x + 2, y + 2, 26, 26, "#c9a83a", 0.4);
        rect(l, x, y, 26, 26, "#ffe680");
        rect(l, x, y + 24, 26, 2, "#f2cf52");
        rect(l, x + 7, y - 3, 12, 6, "#ff9cc0", 0.9);
        for (let k = 0; k < 12; k += 3) rect(l, x + 8 + k, y - 3, 1, 6, "#ffd6e4");
        for (let a = 0; a < 360; a += 4) l.poner(Math.round(x + 12.5 + Math.cos((a * Math.PI) / 180) * 8), Math.round(y + 14 + Math.sin((a * Math.PI) / 180) * 8), "#c8383c");
        rect(l, x + 5, y + 14, 16, 1, "#c8383c");
        disco(l, x + 13, y + 14, 2, "#ffe680");
        for (const [dx, dy] of [[-2, 0], [2, 0], [0, -2], [0, 2], [-1, -1], [1, -1], [-1, 1], [1, 1], [-2, -1], [2, 1]]) l.poner(x + 13 + dx, y + 14 + dy, "#c8383c");
      }, ["arriba-derecha"]),
      ...esquinas(40, 34, (l) => {
        // Una pegatina de estrella y un clip
        estrella5Pixel(l, l.ancho - 16, 21, 9, ["#ffc83a", "#fff0a8", "#d8901a"]);
      }, ["arriba-izquierda"]),
      ...esquinas(84, 46, (l) => {
        lapiz(l, l.ancho - 5, l.alto - 31, 58, Math.PI * 0.91, ["#ffb82e", "#ffe08a", "#d8881a"]);
        lapiz(l, l.ancho - 4, l.alto - 19, 46, Math.PI * 0.975, ["#4f9be0", "#a0d0f8", "#2f6cb0"]);
      }, ["abajo-derecha"]),
      ...esquinas(66, 44, (l) => {
        // La goma, el sacapuntas y unas virutas
        const [x, y] = [l.ancho - 38, l.alto - 28];
        rect(l, x, y, 28, 14, "#f58fa8");
        rect(l, x, y, 28, 2, "#ffc2d0");
        rect(l, x, y + 12, 28, 2, "#cc6480");
        rect(l, x + 12, y - 1, 17, 16, "#4f7fd8");
        rect(l, x + 12, y - 1, 17, 2, "#8fb4f4");
        rect(l, x + 14, y + 4, 13, 5, "#ffffff");
        for (const [vx, vy] of [[l.ancho - 48, l.alto - 18], [l.ancho - 56, l.alto - 24]]) mapa(l, vx, vy, ["..ccc..", ".c...c.", "c.ddd.c", "cd...dc", ".d...d."], { c: "#e0653a", d: "#f6d9a8" });
      }, ["abajo-izquierda"]), {
        nombre: "espiral", ancho: 16, alto: 12, repetir: "x", sitio: { y: 0, desde: "arriba" }, sinCostura: true,
        pintar(l) {
          rect(l, 0, 0, 16, 5, "#8fb0e8");
          rect(l, 0, 5, 16, 1, "#5f86c8");
          disco(l, 8, 8, 2, "#b8c8e4");
          for (let y = 0; y < 8; y++) { l.poner(7, y, "#f4f7ff"); l.poner(8, y, "#aab6cc"); l.poner(9, y, "#7886a4"); }
        }
      }, {
        nombre: "regla", ancho: 60, alto: 12, repetir: "x", sitio: { y: 0, desde: "abajo" }, sinCostura: true,
        pintar(l) {
          rect(l, 0, 0, 60, 12, "#ffd25a");
          rect(l, 0, 0, 60, 1, "#fff0b0");
          rect(l, 0, 11, 60, 1, "#c8901e");
          for (let x = 0; x < 60; x += 3) rect(l, x + 1, 1, 1, x % 30 === 0 ? 7 : x % 15 === 0 ? 5 : 3, "#7a5412");
        }
      }, {
        nombre: "garabatos", ancho: 144, alto: 96, repetir: "xy", sitio: { x: 18, y: 14, desde: "arriba" }, sinBordar: true,
        pintar(l) {
          const BOLI = { a: "#3f6fd0" };
          mapa(l, 8, 8, ["....a....", "....a....", "...a.a...", "aaaa.aaaa", ".a.....a.", "..a...a..", "..a.a.a..", ".a.a.a.a.", ".aa...aa."], BOLI, 0.75);
          mapa(l, 60, 4, [".aa...aa.", "a..a.a..a", "a...a...a", "a.......a", ".a.....a.", "..a...a..", "...a.a...", "....a...."], { a: "#e0485c" }, 0.75);
          mapa(l, 112, 12, ["....aaa.", "...a..a.", "..a..a..", ".a..aaa.", "aaaa..a.", "..a..a..", ".a..a...", ".a.a....", "aaa.....", "a......."], BOLI, 0.75);
          mapa(l, 34, 50, ["..aaaaa..", ".a.....a.", "a..a.a..a", "a..a.a..a", "a.......a", "a.a...a.a", "a..aaa..a", ".a.....a.", "..aaaaa.."], BOLI, 0.75);
          mapa(l, 84, 56, ["........a...", "........aa..", "aaaaaaaaaaa.", "a..........a", "aaaaaaaaaaa.", "........aa..", "........a..."], { a: "#3c9a5c" }, 0.75);
          mapa(l, 124, 60, ["..aaa...", ".a...a..", "a..a..a.", "a.a.a.a.", "a.a...a.", "a..aaa..", ".a......", "..aaaaa."], { a: "#e0485c" }, 0.75);
          mapa(l, 8, 70, ["a...a", ".a.a.", "..a..", ".a.a.", "a...a"], { a: "#3c9a5c" }, 0.75);
          mapa(l, 62, 82, ["..aaaa..", ".a....a.", "a......a", "aaaaaaaa", "a..aa..a", ".a....a.", "..aaaa.."], BOLI, 0.75);
        }
      }, {
        nombre: "estampado", ancho: 8, alto: 8, repetir: "xy", sitio: { y: 0, desde: "arriba" }, sinBordar: true,
        pintar(l) {
          rect(l, 0, 7, 8, 1, "#a8c8f0", 0.7);
          rect(l, 7, 0, 1, 7, "#a8c8f0", 0.7);
        }
      }
    ]
  },

  laboratorio: (() => {
    const CX = 60; // el mechero, desde la derecha
    const APARTE = 3000; // (las llamas que no tocan, fuera por la derecha)
    const llamas = [0, 1, 2].map((k) => ({
      nombre: `llama-${k}`, ancho: 11, alto: 9, repetir: "no", sitio: { x: CX - 6 - (k ? APARTE : 0), lado: "derecha", y: 15, desde: "abajo" }, sinBordar: true,
      pintar(l) {
        mapa(l, 0, 0, [
          [".....a.....", "....aa.....", "....aaa....", "..a.abaa...", "..aabbba...", "..abbwbba..", ".aabwwbba..", ".abbwwwba..", "..abwwwba.."],
          ["...........", "....a..a...", "....aa.a...", "...aaaaa...", "..aabbaa...", "..abbwba...", ".aabwwbba..", ".abbwwwba..", "..abwwwba.."],
          ["......a....", "......a....", "...a.aa....", "...aaaa....", "...abbaa.a.", "..aabwbaa..", "..abwwbba..", ".abbwwwba..", "..abwwwba.."]
        ][k], { a: "#5aa8f8", b: "#a8dcff", w: "#ffffff" });
      }
    }));
    return {
      comentario: "Laboratorio: un diseño para la tarjeta: azulejo lila con moléculas, baldas con matraces de colores en las esquinas de arriba, un matraz grande que hierve sobre el mechero y otro en cono abajo a la derecha, el microscopio y los tubos de ensayo en la otra, la mesa por el borde y burbujas que suben",
      tejido: "panal",
      cielo: "linear-gradient(160deg, #f3f5ff, #dde2fb 55%, #c3cbf3)",
      animacion: [
        { nombre: "suben", eje: "y", duracion: 20, pasos: 512, mueve: { "burbujas-cerca": [0, -256], "burbujas-lejos": [0, -128] } },
        { nombre: "llama", eje: "x", duracion: 0.6, pasos: 1, paradas: [0, 1 / 3, 2 / 3, 1], mueve: Object.fromEntries(llamas.map((capa, k) => [capa.nombre, (t) => [(Math.floor(t * 3 + 1e-6) % 3 === k ? 0 : APARTE) - (k ? APARTE : 0), 0]])) }
      ],
      capas: [
        ...esquinas(78, 40, (l) => {
          balda(l, l.ancho - 44, l.ancho, 25);
          matrazConico(l, l.ancho - 12, 25, 18, ["#ff8fb4", "#ffd0e0", "#e0628e"]);
          matraz(l, l.ancho - 32, 25, 6, ["#ffc23a", "#ffe9a0", "#e0962a"], 0);
        }, ["arriba-derecha"]),
        ...esquinas(62, 40, (l) => {
          balda(l, l.ancho - 54, l.ancho, 25);
          // Libros y una Poké Ball
          [["#e0526a", "#f59aa8", 17], ["#4f8fd8", "#9cc8f4", 20], ["#f2b02c", "#ffe08a", 15], ["#4fa87a", "#9cdcb8", 19]].reduce((x, [c, luz, alto]) => {
            rect(l, x, 25 - alto, 6, alto, c);
            rect(l, x, 25 - alto, 1, alto, luz);
            rect(l, x + 1, 25 - alto + 3, 5, 2, "#fff6dc");
            return x + 7;
          }, l.ancho - 30);
          disco(l, l.ancho - 41, 18, 6, "#3a3448");
          for (let y = -5; y <= 5; y++) for (let x = -5; x <= 5; x++) if (Math.hypot(x, y) < 5.3) l.poner(l.ancho - 41 + x, 18 + y, y < 0 ? (x < -1 && y < -1 ? "#ff9a9a" : "#e8404c") : y === 0 ? "#3a3448" : "#fbf7f2");
          disco(l, l.ancho - 41, 18, 1, "#ffffff");
        }, ["arriba-izquierda"]),
        ...llamas,
        ...esquinas(84, 56, (l) => {
          const x = l.ancho - CX;
          // El mechero y su trípode
          rect(l, x - 2, l.alto - 15, 5, 7, "#8a96c4");
          rect(l, x - 5, l.alto - 10, 11, 3, "#5f6fa8");
          rect(l, x - 12, l.alto - 26, 25, 2, "#4a5688");
          rayaEntre(l, [x - 11, l.alto - 25], [x - 14, l.alto - 8], "#4a5688", 2);
          rayaEntre(l, [x + 11, l.alto - 25], [x + 14, l.alto - 8], "#4a5688", 2);
          matraz(l, x, l.alto - 26, 8, ["#7fdc6a", "#d0f8b8", "#52b048"], -0.1);
          matrazConico(l, l.ancho - 22, l.alto - 8, 22, ["#b07af0", "#e2ccff", "#8450cc"]);
        }, ["abajo-derecha"]),
        ...esquinas(78, 52, (l) => {
          microscopio(l, l.ancho - 18, l.alto - 8);
          // Los tubos de ensayo, en su gradilla
          [["#ff8fb4", "#ffd0e0"], ["#ffc23a", "#ffe9a0"], ["#5cc8e8", "#c0f0fc"]].forEach(([c, luz], k) => {
            const x = l.ancho - 60 + k * 8;
            rect(l, x, l.alto - 27, 5, 18, "#f4f9ff");
            rect(l, x, l.alto - 18 - k * 2, 5, 9 + k * 2, c);
            rect(l, x, l.alto - 18 - k * 2, 5, 1, luz);
            rect(l, x - 1, l.alto - 28, 7, 1, "#7f95c8");
            rect(l, x, l.alto - 27, 1, 18, "#7f95c8");
            rect(l, x + 4, l.alto - 27, 1, 18, "#7f95c8");
          });
          rect(l, l.ancho - 63, l.alto - 22, 27, 3, "#c98d5a");
          rect(l, l.ancho - 63, l.alto - 22, 27, 1, "#eebd8c");
          rect(l, l.ancho - 63, l.alto - 11, 27, 3, "#c98d5a");
        }, ["abajo-izquierda"]),
        {
          nombre: "mesa", ancho: 32, alto: 9, repetir: "x", sitio: { y: 0, desde: "abajo" }, sinCostura: true,
          pintar(l) {
            rect(l, 0, 0, 32, 3, "#ffffff");
            rect(l, 0, 3, 32, 1, "#8b98d0");
            rect(l, 0, 4, 32, 5, "#6f7fc4");
            rect(l, 0, 4, 1, 5, "#4f5fa4");
            rect(l, 1, 4, 1, 5, "#93a2e0");
          }
        }, {
          nombre: "burbujas-cerca", ancho: 128, alto: 128, repetir: "xy", sitio: { y: 0, desde: "arriba" }, sinBordar: true,
          pintar(l) {
            for (const [x, y, r, c] of [[16, 20, 4, "#7fdc6a"], [92, 8, 3, "#b07af0"], [58, 46, 3, "#ff8fb4"], [112, 64, 4, "#5cc8e8"], [30, 86, 3, "#b07af0"], [74, 104, 4, "#7fdc6a"]]) {
              for (let a = 0; a < 360; a += 6) l.poner(Math.round(x + Math.cos((a * Math.PI) / 180) * r), Math.round(y + Math.sin((a * Math.PI) / 180) * r), c, 0.95);
              disco(l, x, y, r - 1, "#ffffff", 0.5);
              l.poner(x - 1, y - 2, "#ffffff");
            }
          }
        }, {
          nombre: "burbujas-lejos", ancho: 64, alto: 64, repetir: "xy", sitio: { x: 19, y: 9, desde: "arriba" }, sinBordar: true,
          pintar(l) {
            for (const [x, y, c] of [[8, 10, "#8fa0f0"], [44, 26, "#7fd0e8"], [22, 48, "#a88af0"]]) {
              disco(l, x, y, 1, c, 0.7);
              l.poner(x, y, "#ffffff");
            }
          }
        }, {
          nombre: "estampado", ancho: 64, alto: 48, repetir: "xy", sitio: { y: 0, desde: "arriba" }, sinBordar: true,
          pintar(l) {
            // Moléculas: un hexágono con sus enlaces y sus bolitas
            const molecula = (cx, cy, gira) => {
              const punta = (k, r) => [cx + Math.cos((k * Math.PI) / 3 + gira) * r, cy + Math.sin((k * Math.PI) / 3 + gira) * r];
              for (let k = 0; k < 6; k++) rayaEntre(l, punta(k, 8), punta(k + 1, 8), "#8b98e0", 1, 0.5);
              for (const k of [0, 2, 4]) rayaEntre(l, punta(k, 8), punta(k, 13), "#8b98e0", 1, 0.5);
              for (const k of [0, 2, 4]) disco(l, ...punta(k, 14).map(Math.round), 2, "#8b98e0", 0.5);
            };
            molecula(16, 16, Math.PI / 6);
            molecula(48, 38, Math.PI / 2);
          }
        }
      ]
    };
  })(),

  plataformas: (() => {
    // Las monedas dan la vuelta sin parar: cuatro dibujos que se turnan
    const monedas = (nombre, sitio, lista, [ancho, alto]) => [0, 1, 2, 3].map((k) => ({
      nombre: `${nombre}-${k}`, ancho, alto, repetir: "no", sitio, sinCostura: true,
      pintar(l) { for (const [x, y] of lista) monedaQueGira(l, x, y, k); }
    }));
    const arriba = monedas("monedas-arriba", { x: 0, lado: "derecha", y: 1, desde: "arriba" }, [[6, 7], [18, 7], [30, 7]], [37, 14]);
    const abajo = monedas("monedas-abajo", { x: 46, lado: "izquierda", y: 20, desde: "abajo" }, [[6, 18], [17, 8], [30, 7], [41, 16]], [48, 26]);
    const NUBE = ["#ffffff", "#fff4ea", "#ffd9c4"];
    return {
      comentario: "Plataformas: un diseño para la tarjeta, como un juego de plataformas: cielo de atardecer claro con nubes que pasan, bloques de ladrillo y de premio en las esquinas de arriba, monedas que dan vueltas, un tubo con su planta y la bandera de la meta abajo a la derecha, un monte con su seta en la otra y el suelo de ladrillos con hierba",
      tejido: "cesta",
      cielo: "linear-gradient(160deg, #fff3dc, #ffdcbc 55%, #ffc0a4)",
      animacion: [
        { nombre: "pasan", eje: "x", duracion: 44, pasos: 512, mueve: { "nubes-cerca": [-256, 0], "nubes-lejos": [-128, 0] } },
        turnos(0.8, [{ capas: arriba, pasos: ciclo(4, 4) }, { capas: abajo, pasos: ciclo(4, 4, 1) }])
      ],
      capas: [
        ...arriba, ...abajo,
        ...esquinas(66, 36, (l) => {
          ladrillo(l, l.ancho - 12, 16);
          bloquePremio(l, l.ancho - 24, 16);
          ladrillo(l, l.ancho - 36, 16);
        }, ["arriba-derecha"]),
        ...esquinas(54, 30, (l) => {
          ladrillo(l, l.ancho - 12, 8);
          ladrillo(l, l.ancho - 24, 8);
          bloquePremio(l, l.ancho - 36, 8);
        }, ["arriba-izquierda"]),
        ...esquinas(80, 56, (l) => {
          // La bandera de la meta y el tubo, con su planta
          const x = l.ancho - 62;
          rect(l, x, l.alto - 50, 2, 38, "#5f8fb0");
          rect(l, x, l.alto - 50, 1, 38, "#c0e0f0");
          disco(l, x, l.alto - 52, 2, "#ffc22e");
          for (let dy = 0; dy < 13; dy++) rect(l, x + 2, l.alto - 48 + dy, Math.round(17 - Math.abs(dy - 6) * 2.4), 1, dy === 12 || dy === 0 ? "#c83040" : "#f0505c");
          disco(l, x + 7, l.alto - 42, 2, "#ffffff");
          rect(l, x - 4, l.alto - 15, 11, 4, "#b87a4a");
          tubo(l, l.ancho - 18, l.alto - 11, 8, ["#3fb89a", "#a0ecd4", "#248a70"]);
          hojaOval(l, l.ancho - 18, l.alto - 28, 8, Math.PI * 1.22, ["#3f8a3c", "#6cc058", "#b4ec94"]);
          hojaOval(l, l.ancho - 18, l.alto - 28, 8, Math.PI * 1.78, ["#3f8a3c", "#6cc058", "#b4ec94"]);
          for (let k = 0; k < 5; k++) disco(l, l.ancho - 18 + Math.round(Math.cos((k * Math.PI * 2) / 5 - Math.PI / 2) * 3.4), l.alto - 34 + Math.round(Math.sin((k * Math.PI * 2) / 5 - Math.PI / 2) * 3.4), 2, "#ff6f8c");
          disco(l, l.ancho - 18, l.alto - 34, 2, "#ffe066");
          rect(l, l.ancho - 18, l.alto - 30, 1, 2, "#3f8a3c");
        }, ["abajo-derecha"]),
        ...esquinas(84, 46, (l) => {
          // Los montes redondos, con sus ojos de puntos, y una seta
          for (const [cx, r, c, luz] of [[l.ancho - 10, 28, "#7fcf74", "#b4ec9c"], [l.ancho - 42, 18, "#5fb878", "#98e0a4"]]) {
            for (let y = 0; y < r; y++) {
              const w = Math.round(Math.sqrt(r * r - (r - y) * (r - y)) * 0.86);
              for (let dx = -w; dx <= w; dx++) l.poner(cx + dx, l.alto - 11 - r + y, y < 2 || dx < -w + 3 ? luz : c);
            }
            for (const [dx, dy] of [[-5, 8], [3, 8]]) rect(l, cx + dx, l.alto - 11 - r + dy, 2, 5, "#2f6a3c");
          }
          seta(l, l.ancho - 70, l.alto - 11, 7);
        }, ["abajo-izquierda"]),
        {
          nombre: "suelo", ancho: 24, alto: 12, repetir: "x", sitio: { y: 0, desde: "abajo" }, sinCostura: true,
          pintar(l) {
            rect(l, 0, 0, 24, 12, "#cf7a4a");
            rect(l, 0, 8, 24, 1, "#a4562c");
            for (const [x, y, h] of [[11, 4, 4], [23, 4, 4], [5, 9, 3], [17, 9, 3]]) rect(l, x, y, 1, h, "#a4562c");
            rect(l, 0, 0, 24, 4, "#6cc058");
            rect(l, 0, 0, 24, 1, "#b4ec94");
            for (let x = 0; x < 24; x += 4) { rect(l, x, 4, 2, 1, "#6cc058"); rect(l, x + 2, 4, 2, 1, "#8f4a24"); }
          }
        }, {
          nombre: "nubes-cerca", ancho: 256, alto: 40, repetir: "x", sitio: { y: 34, desde: "arriba" }, sinBordar: true,
          pintar(l) {
            nubeEsponjosa(l, 60, 24, 17, NUBE);
            nubeEsponjosa(l, 188, 34, 14, NUBE);
          }
        }, {
          nombre: "nubes-lejos", ancho: 128, alto: 30, repetir: "x", sitio: { x: 30, y: 4, desde: "arriba" }, sinBordar: true,
          pintar(l) { nubeEsponjosa(l, 64, 20, 10, ["#fffaf4", "#ffeedd", "#ffd8c0"], 0.8); }
        }, {
          nombre: "estampado", ancho: 32, alto: 32, repetir: "xy", sitio: { y: 0, desde: "arriba" }, sinBordar: true,
          pintar(l) {
            for (const [x, y] of [[4, 4], [20, 20]]) mapa(l, x, y, ["..aa..", "..aa..", "aaaaaa", "aaaaaa", "..aa..", "..aa.."], { a: "#ff9a78" }, 0.35);
            for (const [x, y] of [[22, 6], [6, 22]]) rect(l, x, y, 2, 2, "#ffffff", 0.8);
          }
        }
      ]
    };
  })(),

  // El id sigue siendo «lavanda» (es el que guardan las compras), pero ahora es «Islas flotantes»
  lavanda: (() => {
    const isla = [0, 1, 2, 3].map((k) => ({
      nombre: `isla-${k}`, ancho: 124, alto: 62, repetir: "no", recortar: true, sitio: { x: 2, lado: "derecha", y: 5, desde: "abajo" }, sinCostura: true, apartada: k > 0,
      pintar(l) {
        const azar = azarFijo("isla-grande");
        const [cx, y] = [70, 29];
        islaFlotante(l, cx, y, 48, 30, azar);
        // La cascada, que cae por el borde, con el agua corriendo
        for (let yy = y - 1; yy < l.alto; yy++) for (let dx = 0; dx < 7; dx++) {
          const s = vuelta(yy - k * 2 + dx * 3, 8);
          l.poner(cx - 43 + dx, yy, dx === 0 || dx === 6 ? "#8ad0f4" : s < 2 ? "#ffffff" : s < 5 ? "#c4ecff" : "#8ad0f4");
        }
        for (let dx = 0; dx < 14; dx++) l.poner(cx - 38 + dx, y - 1 - Math.round(dx / 7), dx % 5 ? "#8ad0f4" : "#ffffff");
        // El árbol, la valla, unas flores y el molino
        rect(l, cx - 12, y - 10, 3, 8, "#8a5c36");
        follaje(l, azar, [[cx - 15, y - 12, 5, ["#d8688c", "#f494b0", "#ffd0de"]], [cx - 6, y - 12, 5, ["#d8688c", "#f494b0", "#ffd0de"]], [cx - 11, y - 17, 6, ["#e27c9c", "#ffa8c0", "#ffe0ea"]]]);
        for (let x = cx + 24; x < cx + 42; x += 5) { rect(l, x, y - 6, 2, 5, "#ffffff"); rect(l, x - 2, y - 5, 5, 1, "#ffffff"); }
        for (const [dx, c] of [[-22, "#ffd84a"], [3, "#ff8ab0"], [20, "#ffffff"], [-3, "#b89af0"]]) { l.poner(cx + dx, y - 4, c); l.poner(cx + dx, y - 3, "#4c9a44"); }
        molino(l, cx + 12, y - 2, (k * Math.PI) / 8 + 0.2);
      }
    }));
    const isleta = {
      nombre: "isleta", ancho: 66, alto: 48, repetir: "no", recortar: true, sitio: { x: 2, lado: "izquierda", y: 8, desde: "abajo" }, sinCostura: true,
      pintar(l, azar) {
        islaFlotante(l, 32, 25, 26, 20, azar);
        rect(l, 30, 14, 4, 10, "#8a5c36");
        follaje(l, azar, [[25, 13, 7, ["#3c8c4c", "#5cb45c", "#b4e48c"]], [39, 13, 7, ["#3c8c4c", "#5cb45c", "#b4e48c"]], [32, 8, 8, ["#4a9a50", "#70c864", "#c8f09c"]]]);
        for (const [dx, largo] of [[-18, 9], [17, 11]]) liana(l, 32 + dx, 27, largo, [["#3c8c4c", "#5cb45c", "#b4e48c"]]);
      }
    };
    const lejana = {
      nombre: "lejana", ancho: 44, alto: 26, repetir: "no", recortar: true, sitio: { x: 138, lado: "derecha", y: 8, desde: "arriba" }, sinBordar: true,
      pintar(l) {
        // Muy lejos, en la bruma: una islita con dos pinos
        const t = lienzo(l.ancho, l.alto, false, false, true);
        islaFlotante(t, 21, 12, 17, 12, azarFijo("isla-lejana"));
        for (const [x, alto] of [[16, 9], [23, 7]]) pino(t, x, 10, alto, ["#4a9a6a", "#6cba84", "#ffffff"]);
        for (let y = 0; y < l.alto; y++) for (let x = 0; x < l.ancho; x++) {
          const i = (y * l.ancho + x) * 4;
          if (t.datos[i + 3]) l.poner(x, y, `#${[0, 1, 2].map((c) => Math.round(t.datos[i + c] * 0.45 + [214, 214, 248][c] * 0.55).toString(16).padStart(2, "0")).join("")}`);
        }
      }
    };
    const flota = (alto, fase) => (t) => [0, Math.round(Math.sin((t + fase) * Math.PI * 2) * alto)];
    // La isla grande flota y, a la vez, cambia de dibujo (las aspas y la cascada): solo uno a la vista
    const CAMBIOS = 56;
    const flotaYGira = (capa, k) => (t) => [0, flota(2, 0)(t)[1] - apartadaDe(capa) + (Math.floor(t * CAMBIOS + 1e-6) % 4 === k ? 0 : lejos(capa))];
    return {
      comentario: "Islas flotantes: un diseño para la tarjeta: un cielo de amanecer, del azul al rosa; a la derecha, una isla que flota con su molino, que gira, un cerezo y una cascada que cae al vacío; otra más pequeña a la izquierda y una lejana en la bruma, cada una subiendo y bajando a su aire; abajo, un mar de nubes que pasa",
      tejido: "espiga",
      cielo: "linear-gradient(180deg, #b4cdff, #dcd6ff 42%, #ffdfea 76%, #fff0d4)",
      animacion: [
        { nombre: "flotan", eje: "y", duracion: 7, pasos: 1, paradas: repartidos(CAMBIOS), mueve: { ...Object.fromEntries(isla.map((capa, k) => [capa.nombre, flotaYGira(capa, k)])), isleta: flota(2, 0.45), lejana: flota(1, 0.2) } },
        { nombre: "pasan", eje: "x", duracion: 70, pasos: 1024, mueve: { "nubes-cerca": [-512, 0], "nubes-lejos": [-256, 0], "nubes-altas": [-256, 0] } }
      ],
      capas: [{
        nombre: "nubes-cerca", ancho: 256, alto: 12, repetir: "x", sitio: { y: 0, desde: "abajo" }, contornoClaro: "#d4b4d4",
        pintar(l, azar) { nubesDeDelante(l, azar, 3, ["#ffffff", "#fff4f8", "#f4d8e6"]); }
      }, ...isla, isleta, {
        nombre: "nubes-lejos", ancho: 256, alto: 18, repetir: "x", sitio: { y: 0, desde: "abajo" }, contornoClaro: "#c4b0dc", sinCostura: true,
        pintar(l, azar) { nubesDeDelante(l, azar, 5, ["#f6ecff", "#ecdffa", "#d8c8ee"]); }
      }, lejana, {
          nombre: "nubes-altas", ancho: 256, alto: 34, repetir: "x", sitio: { y: 0, desde: "arriba" }, contornoClaro: "#b8a8dc",
          pintar(l) {
            const COLOR = ["#ffffff", "#fbf4ff", "#dccdf0"];
            nubeEsponjosa(l, 60, 17, 18, COLOR);
            nubeEsponjosa(l, 206, 28, 13, COLOR);
            nubeEsponjosa(l, 146, 9, 14, COLOR);
          }
        }, {
          nombre: "estampado", ancho: 128, alto: 96, repetir: "xy", sitio: { y: 0, desde: "arriba" }, sinBordar: true,
          pintar(l) {
            // Pajaritos a lo lejos, rizos de viento y chispitas
            for (const [x, y] of [[40, 30], [49, 34], [34, 36], [102, 74]]) mapa(l, x, y, ["a...a", ".a.a.", "..a.."], { a: "#8a86c4" }, 0.55);
            for (const [x, y] of [[70, 52], [8, 78], [104, 22]]) for (let k = 0; k < 16; k++) l.poner(x + k, y + Math.round(Math.sin(k / 3.4) * 1.5), "#ffffff", 0.6);
            for (const [x, y] of [[20, 12], [84, 10], [62, 80], [118, 50]]) mapa(l, x, y, [".a.", "aaa", ".a."], { a: "#ffffff" }, 0.6);
          }
        }
      ]
    };
  })(),

  vapor: (() => {
    const VUELTA = 512;
    const tren = { nombre: "tren", ancho: VUELTA, alto: 34, repetir: "x", sitio: { x: -150, y: 6, desde: "abajo" }, sinCostura: true, pintar(l) { trenDeVapor(l, 200, l.alto); } };
    // El humo: tres dibujos que se turnan; cada bocanada se queda atrás, sube y se abre
    const humo = [0, 1, 2].map((k) => ({
      nombre: `humo-${k}`, ancho: VUELTA, alto: 34, repetir: "x", sitio: { x: -150, y: 38, desde: "abajo" }, sinBordar: true,
      pintar(l) {
        for (let i = 4; i >= 0; i--) {
          const t = (i + k / 3) / 5;
          const [x, y, r] = [191 - t * 62, 31 - Math.sin(t * 1.9) * 21, 2 + t * 6.4];
          const a = t > 0.75 ? (1 - t) * 3.2 + 0.1 : 0.95;
          disco(l, Math.round(x), Math.round(y), Math.round(r), "#d8cfc0", a);
          disco(l, Math.round(x - 1), Math.round(y - 1), Math.max(1, Math.round(r) - 1), "#ffffff", a);
        }
      }
    }));
    const PINO = [["#3f7a4c", "#5c9c5e", "#8cc67c"], ["#4f8a44", "#74ac56", "#a8d47e"]];
    return {
      comentario: "Tren de vapor: un diseño para la tarjeta: amarillo limón con billetes y ruedas, el reloj de la estación colgado arriba a la derecha y la señal a la izquierda, abetos y una caseta abajo, la vía por el borde y un tren de vapor que la cruza echando humo",
      tejido: "canale",
      cielo: "linear-gradient(160deg, #fffde9, #fdf3bf 55%, #f7e196)",
      animacion: [
        { nombre: "cruza", eje: "x", duracion: 26, pasos: 1024, mueve: Object.fromEntries([tren, ...humo].map((capa) => [capa.nombre, [VUELTA, 0]])) },
        turnos(0.66, [{ capas: humo, pasos: ciclo(3, 3) }])
      ],
      capas: [
        tren, ...humo,
        ...esquinas(44, 40, (l) => { relojDeEstacion(l, l.ancho - 18, 20); }, ["arriba-derecha"]),
        ...esquinas(52, 36, (l) => {
          // El cartel de la estación, colgado de dos cadenas
          for (const x of [l.ancho - 10, l.ancho - 38]) for (let y = 0; y < 12; y += 2) rect(l, x, y, 1, 1, "#8a7a5a");
          rect(l, l.ancho - 46, 12, 44, 15, "#2f7a6a");
          rect(l, l.ancho - 46, 12, 44, 1, "#7fd0bc");
          rect(l, l.ancho - 46, 26, 44, 1, "#1c5246");
          rect(l, l.ancho - 44, 14, 40, 11, "#fffbe6");
          rect(l, l.ancho - 42, 17, 22, 2, "#2f7a6a");
          rect(l, l.ancho - 42, 21, 15, 2, "#b8a888");
          mapa(l, l.ancho - 15, 16, ["..a....", "..aa...", "aaaaaa.", "aaaaaaa", "aaaaaa.", "..aa...", "..a...."], { a: "#d8485a" });
        }, ["arriba-izquierda"]),
        ...esquinas(80, 50, (l) => {
          abetoLiso(l, l.ancho - 11, l.alto - 9, 27, PINO[0]);
          abetoLiso(l, l.ancho - 31, l.alto - 9, 33, PINO[1]);
          semaforoDeTren(l, l.ancho - 50, l.alto - 9, 34);
        }, ["abajo-derecha"]),
        ...esquinas(80, 50, (l) => {
          // La caseta del guardagujas
          const x = l.ancho - 44;
          rect(l, x, l.alto - 28, 24, 19, "#f2d09a");
          for (let dx = 0; dx < 24; dx += 4) rect(l, x + dx, l.alto - 28, 1, 19, "#d8ac6c");
          for (let k = 0; k < 10; k++) rect(l, x - 3 + k, l.alto - 28 - k, 30 - k * 2, 1, k % 3 === 0 ? "#b8503c" : "#d8685a");
          rect(l, x + 3, l.alto - 23, 8, 7, "#a8e0f0");
          rect(l, x + 3, l.alto - 23, 8, 1, "#8a5a34");
          rect(l, x + 14, l.alto - 22, 7, 13, "#8a5a34");
          l.poner(x + 19, l.alto - 15, "#ffd25a");
          abetoLiso(l, l.ancho - 9, l.alto - 9, 34, PINO[1]);
          abetoLiso(l, l.ancho - 60, l.alto - 9, 25, PINO[0]);
        }, ["abajo-izquierda"]),
        {
          nombre: "via", ancho: 16, alto: 9, repetir: "x", sitio: { y: 0, desde: "abajo" }, sinCostura: true,
          pintar(l) {
            rect(l, 0, 1, 16, 8, "#c8ae84");
            for (const [x, y] of [[1, 4], [6, 6], [11, 4], [14, 7], [4, 8], [9, 8]]) rect(l, x, y, 2, 1, "#a08458");
            rect(l, 2, 3, 6, 3, "#8a5a34");
            rect(l, 10, 3, 6, 3, "#8a5a34");
            rect(l, 2, 3, 6, 1, "#b47c4c");
            rect(l, 10, 3, 6, 1, "#b47c4c");
            rect(l, 0, 0, 16, 2, "#9aa4b4");
            rect(l, 0, 0, 16, 1, "#e4eaf2");
          }
        }, {
          nombre: "estampado", ancho: 64, alto: 48, repetir: "xy", sitio: { y: 0, desde: "arriba" }, sinBordar: true,
          pintar(l) {
            // Billetes (con su muesca) y ruedas de vagón
            for (const [x, y] of [[6, 6], [38, 30]]) mapa(l, x, y, [".aaaaaaaaaaaaa.", "a.........a...a", "a.aaaaa.......a", "a.........a...a", "a.aaa.........a", "a.........a...a", ".aaaaaaaaaaaaa."], { a: "#d8a83a", b: "#d8a83a" }, 0.5);
            for (const [cx, cy] of [[46, 10], [14, 35]]) {
              for (let a = 0; a < 360; a += 8) l.poner(Math.round(cx + Math.cos((a * Math.PI) / 180) * 6), Math.round(cy + Math.sin((a * Math.PI) / 180) * 6), "#d8a83a", 0.5);
              for (let k = 0; k < 4; k++) rayaEntre(l, [cx - Math.cos((k * Math.PI) / 4) * 5, cy - Math.sin((k * Math.PI) / 4) * 5], [cx + Math.cos((k * Math.PI) / 4) * 5, cy + Math.sin((k * Math.PI) / 4) * 5], "#d8a83a", 1, 0.35);
            }
          }
        }
      ]
    };
  })(),

  sushi: (() => {
    const PLATOS = [["#4f8fd8", "#a4ccf6", "#2f62a0"], ["#f2c23a", "#ffec9c", "#b8861a"], ["#f5f0e6", "#ffffff", "#c4b8a4"], ["#e0526a", "#ffa4b2", "#a42c44"]];
    return {
      comentario: "Barra de sushi: un diseño para la tarjeta: verde wasabi con olas japonesas, la cortina de la entrada arriba con sus peces y sus bolas de arroz, farolillos rojos en las esquinas, la salsa de soja y los palillos abajo y la cinta que pasa los platitos de sushi por el borde",
      tejido: "sarga",
      cielo: "linear-gradient(160deg, #fbfdec, #e9f4c8 55%, #d2e6a4)",
      animacion: { nombre: "cinta", eje: "x", duracion: 20, pasos: 512, mueve: { platos: [-256, 0], cinta: [-96, 0] } },
      capas: [{
        nombre: "platos", ancho: 256, alto: 20, repetir: "x", sitio: { x: 10, y: 9, desde: "abajo" },
        pintar(l) {
          const b = l.alto;
          platito(l, 20, b, PLATOS[0]);
          nigiri(l, 20, b - 4, ["#ff8a5a", "#ffd2b4", "#d8602e"]);
          platito(l, 63, b, PLATOS[1]);
          maki(l, 56, b - 4, "#ff7a6a", "#ffc2b8");
          maki(l, 70, b - 4, "#7fc05a", "#c8ecac");
          platito(l, 106, b, PLATOS[3]);
          nigiri(l, 106, b - 4, ["#ffd64a", "#fff0a0", "#d89c1e"], true);
          platito(l, 148, b, PLATOS[2]);
          // Un onigiri, con su alga
          for (let y = 0; y < 13; y++) { const w = 2 + Math.round(y * 0.6); for (let dx = -w; dx <= w; dx++) l.poner(148 + dx, b - 17 + y, y === 12 ? "#e4ddd0" : "#ffffff"); }
          rect(l, 145, b - 10, 7, 6, "#26463a");
          platito(l, 191, b, PLATOS[0]);
          nigiri(l, 191, b - 4, ["#e84c5c", "#ff9ca4", "#b42c3c"]);
          platito(l, 234, b, PLATOS[1]);
          maki(l, 227, b - 4, "#ff9a3a", "#ffd8a4");
          maki(l, 241, b - 4, "#ff9a3a", "#ffd8a4");
        }
      },
      ...esquinas(60, 42, (l) => { farolillo(l, l.ancho - 13, 18, 8); }, ["arriba-derecha", "arriba-izquierda"]),
      ...esquinas(72, 56, (l) => {
        // La botella de salsa de soja, los palillos en su vaso y el cuenco de wasabi
        const x = l.ancho - 16;
        rect(l, x - 7, l.alto - 26, 15, 17, "#6a2c24");
        rect(l, x - 7, l.alto - 26, 2, 17, "#a0584a");
        rect(l, x + 6, l.alto - 26, 2, 17, "#45160f");
        for (let k = 0; k < 4; k++) rect(l, x - 7 + k, l.alto - 27 - k, 15 - k * 2, 1, "#6a2c24");
        rect(l, x - 3, l.alto - 34, 7, 5, "#e0404c");
        rect(l, x - 3, l.alto - 34, 7, 1, "#ff9a9a");
        rect(l, x - 7, l.alto - 22, 15, 9, "#fff6e0");
        mapa(l, x - 5, l.alto - 20, ["..r..rr...", ".rrrrrrr..", "rrwrrrrrr.", ".rrrrrrr..", "..r..rr..."], { r: "#e0404c", w: "#ffffff" });
        const v = l.ancho - 44;
        rayaEntre(l, [v - 2, l.alto - 20], [v - 7, l.alto - 41], "#c8423c", 2);
        rayaEntre(l, [v + 2, l.alto - 20], [v + 3, l.alto - 43], "#c8423c", 2);
        rayaEntre(l, [v + 4, l.alto - 20], [v + 10, l.alto - 39], "#e8b060", 2);
        rect(l, v - 7, l.alto - 26, 15, 17, "#4f86b8");
        rect(l, v - 7, l.alto - 26, 2, 17, "#9cc8ec");
        rect(l, v - 7, l.alto - 26, 15, 2, "#ffffff");
        for (const [dx, dy] of [[-4, 8], [0, 8], [4, 8], [-2, 11], [2, 11]]) rect(l, v + dx, l.alto - 26 + dy, 2, 1, "#ffffff");
      }, ["abajo-derecha"]),
      ...esquinas(66, 50, (l) => {
        // La tetera de hierro y un vaso de té
        const x = l.ancho - 20;
        for (let y = 0; y < 19; y++) { const w = Math.round(15 * Math.sqrt(Math.max(0, 1 - ((y - 10) / 12) ** 2))); for (let dx = -w; dx <= w; dx++) l.poner(x + dx, l.alto - 28 + y, dx < -w + 4 ? "#6f8a8c" : dx > w - 4 ? "#2a3c40" : (dx + y * 2 + 60) % 6 === 0 ? "#6f8a8c" : "#43595c"); }
        rect(l, x - 6, l.alto - 30, 13, 2, "#2a3c40");
        rect(l, x - 1, l.alto - 33, 3, 3, "#ffc23a");
        for (let k = 0; k <= 20; k++) { const a = Math.PI + (k / 20) * Math.PI; for (const g of [0, 1]) l.poner(Math.round(x + Math.cos(a) * (12 + g)), Math.round(l.alto - 28 + Math.sin(a) * (13 + g)), "#2a3c40"); }
        rayaEntre(l, [x - 13, l.alto - 18], [x - 20, l.alto - 26], "#43595c", 3);
        const v = l.ancho - 52;
        rect(l, v - 6, l.alto - 20, 13, 11, "#f6efe0");
        rect(l, v - 6, l.alto - 20, 13, 2, "#9cc45a");
        rect(l, v + 5, l.alto - 20, 2, 11, "#d4c8b0");
        rect(l, v - 4, l.alto - 14, 9, 1, "#5f8a4a");
      }, ["abajo-izquierda"]), {
        nombre: "cortina", ancho: 128, alto: 20, repetir: "x", sitio: { y: 0, desde: "arriba" }, sinCostura: true,
        pintar(l) {
          noren(l, ["#3f5fa8", "#7f9cdc", "#28407c"], (t, x, y, k) => {
            if (k % 2) mapa(t, x - 3, y - 3, ["..aaa..", ".aaaaa.", ".aaaaa.", "aaabaaa", "aabbbaa", "aabbbaa"], { a: "#f6f0e2", b: "#26463a" });
            else mapa(t, x - 4, y - 2, ["..rrr..r", ".rrrrrrr", "rkrrrrr.", ".rrrrrrr", "..rrr..r"], { r: "#e0404c", k: "#ffffff" });
          });
        }
      }, {
        nombre: "cinta", ancho: 16, alto: 9, repetir: "x", sitio: { y: 0, desde: "abajo" }, sinCostura: true,
        pintar(l) {
          rect(l, 0, 0, 16, 2, "#5a6468");
          rect(l, 0, 0, 16, 1, "#98a4a8");
          rect(l, 0, 0, 2, 2, "#2f383c");
          rect(l, 8, 0, 2, 2, "#2f383c");
          rect(l, 0, 2, 16, 7, "#c88a50");
          rect(l, 0, 2, 16, 1, "#ecb984");
          rect(l, 0, 8, 16, 1, "#8a5628");
        }
      }, {
        nombre: "estampado", ancho: 32, alto: 16, repetir: "xy", sitio: { y: 0, desde: "arriba" }, sinBordar: true,
        pintar(l) {
          // Olas japonesas: escamas de tres arcos, al tresbolillo
          for (const [cx, cy] of [[8, 16], [24, 16], [0, 8], [16, 8], [32, 8], [8, 0], [24, 0]]) {
            for (const r of [7.5, 5, 2.5]) for (let a = 180; a <= 360; a += 4) {
              const [x, y] = [Math.round(cx + Math.cos((a * Math.PI) / 180) * r - 0.01), Math.round(cy + Math.sin((a * Math.PI) / 180) * r)];
              if (x >= 0 && x < 32 && y >= 0 && y < 16) l.poner(x, y, "#93b85a", 0.42);
            }
          }
        }
      }]
    };
  })(),

  // ----- Los tres de 2026-12-16 -----

  koi: (() => {
    // Cada carpa nada sin parar (una vuelta entera de su capa, de lado) mientras se ondula: cuatro dibujos
    // que se turnan. Arriba van hacia la derecha y abajo, hacia la izquierda
    const KOHAKU = { cuerpo: "#fffaf2", sombra: "#e4dcd6", aleta: ["#f2d8cc", "#fff2ea", "#ffffff"], manchas: [["#f0582c", [[0.12, 0, 0.1, 0.8], [0.38, -0.2, 0.11, 0.9], [0.66, 0.2, 0.09, 1.2]]]] };
    const DORADA = { cuerpo: "#ffbe3c", sombra: "#e2942a", aleta: ["#f2a634", "#ffd880", "#fff0c0"], manchas: [["#ffe08a", [[0.3, -0.3, 0.24, 0.35]]]] };
    const SHOWA = { cuerpo: "#f4622e", sombra: "#c8441c", aleta: ["#e8a080", "#ffd8c4", "#fff0e6"], manchas: [["#fffaf2", [[0.46, 0.1, 0.1, 0.8]]], ["#2a2630", [[0.24, 0.5, 0.06, 0.5], [0.62, -0.5, 0.07, 0.7]]]] };
    const carpas = (nombre, y, desde, quienes) => [0, 1, 2, 3].map((k) => ({
      nombre: `${nombre}-${k}`, ancho: 256, alto: 26, repetir: "x", sitio: { x: 0, y, desde }, sinCostura: true,
      pintar(l) { for (const [x, dy, largo, lado, color, fase] of quienes) koi(l, x, 13 + dy, largo, (k * Math.PI) / 2 + fase, lado, color); }
    }));
    const arriba = carpas("koi-arriba", 12, "arriba", [[190, -2, 34, 1, KOHAKU, 0], [60, 3, 28, 1, DORADA, 1.2]]);
    const abajo = carpas("koi-abajo", 13, "abajo", [[40, 1, 30, -1, SHOWA, 0.6], [150, -1, 34, -1, KOHAKU, 2.1]]);
    const ondas = [0, 1, 2].map((k) => ({
      nombre: `ondas-${k}`, ancho: 192, alto: 96, repetir: "xy", sitio: { x: 20, y: 0, desde: "arriba" }, sinBordar: true,
      pintar(l) {
        for (const [cx, cy] of [[44, 50], [140, 22]]) {
          for (const r of k === 0 ? [3] : k === 1 ? [4, 8] : [8, 13]) {
            for (let a = 0; a < 360; a += 3) l.poner(Math.round(cx + Math.cos((a * Math.PI) / 180) * r), Math.round(cy + Math.sin((a * Math.PI) / 180) * r * 0.72), "#ffffff", k === 2 ? 0.4 : 0.65);
          }
        }
      }
    }));
    const HOJA = [["#3c8f5a", "#5cb474", "#93d89c"], ["#4f9c4a", "#79c062", "#b0e08c"]];
    const hacia = (lista, dx) => Object.fromEntries(lista.map((capa) => [capa.nombre, [dx, 0]]));
    return {
      comentario: "Estanque de koi: un diseño para la tarjeta: agua verde clara con ondas suaves, carpas koi vistas desde arriba que nadan ondulándose (unas a la derecha y otras a la izquierda), ondas que se abren, nenúfares y flores de loto en las esquinas y un borde de piedras con musgo abajo",
      tejido: "canutillo",
      cielo: "linear-gradient(160deg, #d6f5ee, #aee6de 55%, #8ad4d2)",
      animacion: [
        { nombre: "nadan", eje: "x", duracion: 24, pasos: 512, mueve: { ...hacia(arriba, 256), ...hacia(abajo, -256) } },
        turnos(4.8, [
          { capas: arriba, pasos: ciclo(20, 4) },
          { capas: abajo, pasos: ciclo(20, 4, 2) },
          { capas: ondas, pasos: [[0, 0], [0.1, 1], [0.2, 2], [0.32, 9], [0.95, 0]] }
        ])
      ],
      capas: [
        ...esquinas(76, 42, (l) => {
          nenufar(l, l.ancho - 10, 8, 14, 2.4, HOJA[0]);
          nenufar(l, l.ancho - 36, 5, 9, 1.2, HOJA[1]);
          nenufar(l, l.ancho - 5, 28, 8, 3.4, HOJA[1]);
          loto(l, l.ancho - 22, 12, 9);
        }, ["arriba-derecha", "arriba-izquierda"]),
        ...esquinas(84, 44, (l) => {
          nenufar(l, l.ancho - 12, l.alto - 14, 15, -2.6, HOJA[1]);
          nenufar(l, l.ancho - 42, l.alto - 10, 10, -1.2, HOJA[0]);
          nenufar(l, l.ancho - 60, l.alto - 6, 6, -2, HOJA[1]);
          loto(l, l.ancho - 26, l.alto - 18, 11);
          loto(l, l.ancho - 5, l.alto - 8, 7, [["#e8b23a", "#ffd870", "#fff0b8"], ["#ffd870", "#fff0b8", "#ffffff"]]);
        }, ["abajo-derecha", "abajo-izquierda"]),
        { nombre: "piedras", ancho: 256, alto: 11, repetir: "x", sitio: { y: 0, desde: "abajo" }, sinCostura: true, pintar: bordeDePiedras },
        ...arriba, ...abajo, ...ondas, {
          nombre: "estampado", ancho: 48, alto: 32, repetir: "xy", sitio: { y: 0, desde: "arriba" },
          pintar(l) {
            // Reflejos del agua: ondas cortitas al tresbolillo
            for (const [x, y] of [[4, 7], [28, 23]]) {
              for (let k = 0; k < 12; k++) l.poner(x + k, y + Math.round(Math.sin((k / 11) * Math.PI * 2) * 1.4), "#ffffff", 0.5);
              for (let k = 0; k < 6; k++) l.poner(x + 14 + k, y + 4 + Math.round(Math.sin((k / 5) * Math.PI)), "#ffffff", 0.35);
            }
          }
        }
      ]
    };
  })(),

  distorsion: (() => {
    // Nada está quieto ni en su sitio: por arriba van a la deriva, hacia un lado, islas boca abajo con árboles que crecen hacia el suelo; por
    // abajo, hacia el otro, islas del derecho con cascadas que suben; a lo lejos, más, también tumbadas; y suben burbujas en las que se ve el
    // mundo de siempre. Por detrás cruza una y otra vez la sombra de Giratina: hacia la derecha, cerca, y de vuelta, más lejos
    const PASADA = 7; // (segundos que tarda en cruzar: lo que se mueve a lo alto da la vuelta cada pasada; lo de los lados, cada cuatro)
    const LARGO = 320; // (lo que recorre a cada lado del centro: se sale hasta de la portada más ancha)
    const RUTA = [[0, -LARGO], [0.035, -210], [0.1, -120], [0.9, 120], [0.965, 210], [1, LARGO]]; // (en una pasada, dónde va estando: entra deprisa, planea en medio, casi todo el rato, y sale deprisa)
    const CENTRO = 12; // (lo que se corre a la derecha del centro: en la fila de Amigos, a la izquierda están la foto y el nombre)
    const ANTES = 0.1; // (de una pasada: empieza ya por aquí, con la sombra entrando)
    const FOTOGRAMAS = 96; // (en cada pasada)
    const sombra = (nombre, e, y, reves, colores) => Array.from({ length: 8 }, (_, k) => ({
      nombre: `${nombre}-${k}`, ancho: Math.round(134 * e), alto: Math.round(80 * e), repetir: "no", recortar: true, apartada: k > 0, sinBordar: true, sitio: { x: reves ? 1500 : 26, lado: "centro", y, desde: "medio" },
      pintar(l) { sombraDeGiratina(reves ? espejado(l, true, false) : l, l.ancho * 0.56, l.alto * 0.54, e, k / 8, colores); }
    }));
    const ida = sombra("sombra", 0.82, 1, false, { alasLejos: ["#1f1246", "#2a1a5a"], alas: ["#130930", "#201348"], cuerpo: ["#150a34", "#23154e"], franja: ["#3a1140", "#48184a"], placa: ["#2c1a4a", "#3a2660"], filo: ["#8460e0", "#3c2a78"], garra: "#8e2048", ojo: "#ff3a50" });
    const venida = sombra("sombra-lejos", 0.72, -3, true, { alasLejos: ["#28165e", "#301c6c"], alas: ["#1d1048", "#271860"], cuerpo: ["#1f114c", "#291a62"], franja: ["#3a1650", "#44205c"], placa: ["#301e58", "#3a2868"], filo: ["#7d5cd8", "#3c2a7c"], garra: "#7a2458", ojo: "#ff5a78" });
    // Las del techo, boca abajo: [dónde, a qué altura queda la hierba, media, hondo, árboles: [dónde, alto, lado, cuándo empieza a crecer y cuándo acaba]]
    const TECHO = [
      [58, 9, 34, 24, [[-18, 14, -1, 0.1, 0.8], [7, 20, 1, 0, 0.8]]], [186, 14, 18, 13, [[-3, 13, 1, 0.2, 1]]], [306, 8, 30, 22, [[-13, 18, 1, 0, 0.7], [13, 12, -1, 0.35, 1]]], [430, 15, 21, 14, [[3, 15, -1, 0.1, 0.9]]]
    ];
    const ETAPAS = 8;
    const techo = Array.from({ length: ETAPAS }, (_, k) => ({
      nombre: `techo-${k}`, ancho: 512, alto: 48, repetir: "x", sinCostura: true, apartada: k > 0, sitio: { x: 0, y: -2, desde: "arriba" },
      pintar(l) {
        const azar = azarFijo("techo-distorsion");
        const t = espejado(l, false, true);
        const etapa = 1 - k / (ETAPAS - 1); // (el primero, crecido: es el que se ve parado)
        for (const [cx, hierba, media, hondo, arboles] of TECHO) {
          const suelo = l.alto - 1 - hierba;
          for (const [dx, alto, lado, desde, fin] of arboles) arbolEnroscado({ ...l, poner: (x, y, c, a) => l.poner(x, 2 * hierba + 4 - y, c, a) }, cx + dx, hierba + 1, alto, lado, Math.max(0.06, Math.min(1, (etapa - desde) / (fin - desde))));
          islaRota(t, cx, suelo, media, hondo, azar, undefined, undefined, 0.15);
          for (let dx = -media + 5; dx < media - 4; dx += 5 + Math.floor(azar() * 5)) { const alto = Math.round((3 + azar() * 4) * (0.3 + 0.7 * etapa)); for (let j = 0; j < alto; j++) l.poner(cx + dx + (j > alto * 0.6 ? 1 : 0), hierba + 2 + j, j > alto - 3 ? "#a4ffe8" : "#35b8a8"); }
        }
      }
    }));
    // Las de abajo, del derecho y de otro color: [dónde, a qué altura (desde abajo), media, hondo, cascada: [dónde, medio ancho, alto], árbol: [dónde, alto, lado]]
    const SUELO = [[60, 9, 32, 20, [-6, 7, 84], [18, 14, -1]], [192, 14, 17, 14, null, [2, 18, -1]], [312, 9, 29, 18, [7, 6, 76], [-16, 13, 1]], [436, 16, 14, 12, null, [-1, 12, 1]]];
    const deSuelo = { ancho: 512, alto: 104, repetir: "x", sitio: { x: 0, y: -2, desde: "abajo" } };
    const suelo = {
      ...deSuelo, nombre: "suelo", sinCostura: true,
      pintar(l, azar) {
        for (const [cx, sube, media, hondo, , [dx, alto, lado]] of SUELO) {
          arbolEnroscado(l, cx + dx, l.alto - 1 - sube, alto, lado, 1, ["#4a1c58", "#b060c8"], ["#e858b0", "#ffc4f0"]);
          islaRota(l, cx, l.alto - 1 - sube, media, hondo, azar, ["#d8a4e4", "#a066bc", "#5e3a82"], ["#b83c98", "#ff96dc"]);
        }
      }
    };
    const aguas = [0, 1, 2, 3].map((k) => ({
      ...deSuelo, sitio: { ...deSuelo.sitio }, nombre: `agua-${k}`, sinBordar: true, apartada: k > 0,
      pintar(l) { for (const [cx, sube, , , cascada] of SUELO) if (cascada) cascadaQueSube(l, cx + cascada[0], l.alto - 2 - sube, cascada[2], cascada[1], k / 4, azarFijo(`cascada-${cx}`)); }
    }));
    // En cada pasada: crecidos hasta que llega la sombra, se encogen deprisa y vuelven a crecer despacio
    const etapaEn = (t) => (t < 0.4 ? 0 : t < 0.5 ? ((t - 0.4) / 0.1) * (ETAPAS - 1) : t < 0.58 ? ETAPAS - 1 : t < 0.92 ? (1 - (t - 0.58) / 0.34) * (ETAPAS - 1) : 0);
    const pasosTecho = Array.from({ length: FOTOGRAMAS }, (_, i) => [i / FOTOGRAMAS, Math.round(etapaEn((i / FOTOGRAMAS + ANTES) % 1))]).filter(([, cual], i, todos) => !i || todos[i - 1][1] !== cual);
    const remolinos = [0, 1, 2, 3, 4, 5].map((k) => ({
      nombre: `remolino-${k}`, ancho: 210, alto: 120, repetir: "no", sitio: { x: 26, lado: "centro", y: 0, desde: "medio" }, sinBordar: true,
      pintar(l) { remolino(l, 105, 60, 104, k / 6); }
    }));
    const giros = turnos(PASADA, [{ capas: ida, pasos: ciclo(FOTOGRAMAS / 2, 8) }, { capas: venida, pasos: ciclo(FOTOGRAMAS / 2, 8) }, { capas: techo, pasos: pasosTecho }, { capas: aguas, pasos: ciclo(FOTOGRAMAS / 2, 4) }, { capas: remolinos, pasos: ciclo(FOTOGRAMAS / 4, 6) }]);
    // Las que se turnan, además, flotan: lo que sube y baja cada grupo
    const flotan = (capas, alto, fase) => Object.fromEntries(capas.map(({ nombre }) => [nombre, (t) => [0, giros.mueve[nombre](t)[1] + Math.round(Math.sin(2 * Math.PI * (t + fase)) * alto)]]));
    // El vuelo, en pasadas (de 0 a 4): ida, venida, ida y venida. Por dónde va en una, y dónde está cada sombra en cada momento (cuando no le
    // toca, vuelve a su lado por fuera, a mitad de la pasada de la otra)
    const cruza = (u) => { const i = Math.max(1, RUTA.findIndex(([cuando]) => u <= cuando)); const [[a, x], [b, y]] = [RUTA[i - 1], RUTA[i]]; return x + ((u - a) / (b - a)) * (y - x); };
    const vuelo = (t, cual) => { const u = (((t + ANTES / 4) % 1) * 2 + 1e-7 + (cual ? 0.5 : 0)) % 1; const x = u < 0.5 ? cruza(u * 2) : u < 0.75 ? LARGO : -LARGO; return Math.round(cual ? -x : x) + CENTRO; };
    const enVuelta = (pasada) => (((pasada - ANTES) / 4) % 1 + 1) % 1;
    return {
      comentario: "Mundo Distorsión: nada está quieto ni del derecho: por arriba van a la deriva islas boca abajo con árboles enroscados que crecen hacia el suelo y, por abajo, hacia el otro lado, islas con cascadas que suben; a lo lejos, más, algunas tumbadas; suben burbujas en las que se ve el mundo de siempre y la bruma corre por los bordes. Por detrás, delante de un remolino, cruza una y otra vez la sombra de Giratina (forma Origen), ondulando: hacia la derecha, cerca, y de vuelta, más lejos; al pasar, los árboles se encogen y luego vuelven a crecer",
      tejido: "panal",
      cielo: "linear-gradient(165deg, #1c0e48, #3c1c7c 42%, #6a34a8 68%, #2a5a9c)",
      animacion: [
        {
          nombre: "vuelo", eje: "x", duracion: PASADA * 4, pasos: 2 * LARGO, paradas: [...new Set([0, 1, ...[0, 1, 2, 3].flatMap((p) => [...RUTA.map(([cuando]) => p + cuando), p + 0.4996, p + 0.5].map(enVuelta))])],
          mueve: {
            ...Object.fromEntries(techo.map(({ nombre }) => [nombre, [512, 0]])), ...Object.fromEntries([suelo, ...aguas].map(({ nombre }) => [nombre, [-512, 0]])), "islas-lejos": [256, 0], burbujas: [-256, 0], "bruma-arriba": [-512, 0], "bruma-abajo": [512, 0],
            ...Object.fromEntries(ida.map(({ nombre }) => [nombre, (t) => [vuelo(t, 0) - 26, 0]])), ...Object.fromEntries(venida.map(({ nombre }) => [nombre, (t) => [vuelo(t, 1) - 1500, 0]]))
          }
        },
        yAdemas(giros, FOTOGRAMAS, {
          ...flotan(techo, 2, 0), ...flotan(aguas, 2, 0.3), suelo: (t) => [0, Math.round(Math.sin(2 * Math.PI * (t + 0.3)) * 2)], ...flotan(ida, 3, 0.1), ...flotan(venida, 2, 0.6),
          burbujas: (t) => [0, -Math.round(t * 128)], "esquirlas-cerca": (t) => [0, -Math.round(t * 96)], "islas-lejos": (t) => [0, Math.round(Math.sin(2 * Math.PI * (t + 0.7)) * 3)]
        })
      ],
      capas: [{
        nombre: "burbujas", ancho: 256, alto: 128, repetir: "xy", sitio: { x: 0, y: 0, desde: "arriba" }, sinBordar: true,
        pintar(l) { 
          for (const [x, y, r, que] of [[34, 24, 8, 0], [104, 92, 7, 1], [168, 46, 7, 2], [226, 108, 8, 3]]) burbujaDelMundo(l, x, y, r, que);
          // (y las chicas, que no llevan nada dentro)
          for (const [x, y, r] of [[52, 40, 3], [90, 74, 2], [140, 10, 2], [186, 62, 3], [210, 92, 2], [18, 104, 2]]) for (let g = 0; g < 360; g += 12) l.poner(Math.round(x + Math.cos((g * Math.PI) / 180) * r), Math.round(y + Math.sin((g * Math.PI) / 180) * r), g > 170 && g < 290 ? "#ffffff" : "#a8c8ff", g > 170 && g < 290 ? 0.95 : 0.7);
         }
      }, {
        nombre: "esquirlas-cerca", ancho: 128, alto: 96, repetir: "xy", sitio: { y: 0, desde: "arriba" }, sinCostura: true,
        pintar(l) {
          for (const [x, y, tipo] of [[12, 14, 0], [96, 40, 2], [54, 74, 1]]) {
            mapa(l, x, y, [["..l..", ".llm.", "llmms", ".mms.", "..s.."], [".ll..", "llmm.", ".lmms", "..ms."], ["..lm", ".lms", "lms.", "ms.."]][tipo], { l: "#c8b0f4", m: "#8a6cc8", s: "#54408c" });
          }
        }
      }, ...techo, ...aguas, suelo, {
        nombre: "bruma-arriba", ancho: 256, alto: 14, repetir: "x", sitio: { x: 0, y: 0, desde: "arriba" }, sinBordar: true,
        pintar(l) { brumaDelBorde(l, 13, ["#7ce0e8", "#3c8cc0", "#2c4c9c"], [0.4, 1.1]); }
      }, {
        nombre: "bruma-abajo", ancho: 256, alto: 18, repetir: "x", sitio: { x: 0, y: 0, desde: "abajo" }, sinBordar: true,
        pintar(l) { brumaDelBorde(espejado(l, false, true), 17, ["#ff9ce4", "#b050c8", "#6a2ca0"], [2.2, 0.3]); }
      }, ...ida, ...venida, {
        nombre: "islas-lejos", ancho: 256, alto: 96, repetir: "x", sitio: { x: 0, y: 0, desde: "medio" }, sinCostura: true,
        pintar(l, azar) {
          const LEJOS = [["#6e58b8", "#54409a", "#3e2c7c"], ["#33708f", "#56a8b4"]];
          const RAMAS = [["#3e2c7c", "#6e58b8"], ["#33708f", "#56a8b4"]];
          const t = espejado(l, false, true);
          arbolEnroscado(t, 34, 59, 15, 1, 1, ...RAMAS);
          islaRota(t, 38, 60, 16, 12, azar, ...LEJOS);
          // Las tumbadas: la hierba, de lado
          const [izquierda, derecha] = [tumbado(l), tumbado(l, true)];
          arbolEnroscado(izquierda, 42, 108, 13, -1, 1, ...RAMAS);
          islaRota(izquierda, 46, 109, 17, 13, azar, ...LEJOS);
          arbolEnroscado(derecha, 58, l.ancho - 204, 12, 1, 1, ...RAMAS);
          islaRota(derecha, 54, l.ancho - 203, 14, 11, azar, ...LEJOS);
        }
      }, ...remolinos, {
        nombre: "motas", ancho: 96, alto: 96, repetir: "xy", sitio: { y: 0, desde: "arriba" }, sinBordar: true,
        pintar(l, azar) { for (let i = 0; i < 22; i++) l.poner(Math.floor(azar() * 96), Math.floor(azar() * 96), i % 3 ? "#b89cf0" : "#8cf0e4", 0.6); }
      }]
    };
  })(),

  faro: (() => {
    // Ampharos es la lámpara del faro de Ciudad Olivo: está dentro de la sala, detrás de la barandilla, y la luz sale de la bola de su cola.
    // Cuando la levanta, el haz pasa de frente y se ilumina. La sala, donde se ve en la fila de «Amigos», entre el nombre y el marcador
    const HX = 44;
    const PISO = 34;
    const SALA = 28;
    const TOPE = PISO + SALA + 12; // (en las tarjetas bajas se hunde la torre, no Ampharos)
    const VUELTAS = 12; // (posturas del haz en media vuelta: por el otro lado sale igual)
    const giro = (k) => ((k + 0.5) / VUELTAS) * Math.PI;
    // Dónde queda la bola de la cola en cada postura: [desde el centro, desde abajo]; y qué postura y cuánta luz tocan con cada posición del haz
    const BOLA = [[13, PISO + 9], [10, PISO + 13], [6, PISO + 15]];
    const CUANDO = [[0, 0], [0, 0], [0, 0], [0, 1], [1, 1], [2, 2], [2, 2], [1, 1], [0, 1], [0, 0], [0, 0], [0, 0]];
    const DISTINTAS = [[0, 0], [0, 1], [1, 1], [2, 2]];
    const ampharos = DISTINTAS.map(([postura, luz], k) => ({
      nombre: `ampharos-${k}`, ancho: 52, alto: SALA + 6, repetir: "no", recortar: true, apartada: k > 0, sinBordar: true, sitio: { x: HX, lado: "centro", y: PISO - 1, desde: "abajo", tope: TOPE },
      pintar(l) {
        const filas = AMPHAROS[postura];
        const [bx, by] = [26 + BOLA[postura][0], l.alto - 1 - (BOLA[postura][1] - PISO + 1)];
        conLuz(l, (t) => bordadoDe(t, filas, COLORES_AMPHAROS, 26 - Math.round(filas[0].length / 2), l.alto - SALA - 2 + filas.length, () => 0), (x, y, color) => {
          if (y > l.alto - 2) return null;
          const d = Math.hypot(x - bx, y - by);
          return tenir(tenir(color, "#8a3c50", [0.14, 0.08, 0][luz] * Math.min(1, d / 24), x, y), "#fff4b4", [0.45, 0.55, 0.62][luz] * Math.max(0, 1 - d / [15, 21, 40][luz]), x, y);
        });
        // La bola, encendida
        const r = [5, 6, 9][luz];
        for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) { const d = Math.hypot(x, y); if (d <= r && y + by < l.alto - 1 && umbral(bx + x, by + y) < 1.15 - d / r) l.poner(bx + x, by + y, d < 2.6 ? "#ffffff" : "#ffe88a", d < 2.6 ? 1 : 0.75); }
        if (luz === 2) for (let j = 3; j < 13; j++) for (const [x, y] of [[j, 0], [-j, 0], [0, j], [0, -j]]) if (by + y < l.alto - 1 && by + y >= 0) l.poner(bx + x, by + y, j < 8 ? "#ffffff" : "#fff0a0", 0.9 - j * 0.05);
      }
    }));
    const haces = Array.from({ length: VUELTAS }, (_, k) => ({
      nombre: `haz-${k}`, ancho: 380, alto: 84, repetir: "no", sitio: { x: HX, lado: "centro", y: PISO + 11 - 42, desde: "abajo", tope: TOPE }, sinBordar: true,
      pintar(l) { const [dx, dy] = BOLA[CUANDO[k][0]]; hazDelFaro(l, 190 + dx, 41 + PISO + 11 - dy, giro(k), 188); }
    }));
    const destellos = Array.from({ length: VUELTAS / 2 }, (_, k) => ({
      nombre: `destellos-${k}`, ancho: 380, alto: 17, repetir: "no", sitio: { x: HX, lado: "centro", y: 0, desde: "abajo" }, sinBordar: true,
      pintar(l) { destellosDelFaro(l, 190, giro(k * 2 + 0.5), azarFijo("destellos-del-faro")); }
    }));
    return {
      comentario: "Faro en la noche: el faro de Ciudad Olivo, con Ampharos dentro de la sala, tras la barandilla, haciendo de lámpara: la luz sale de la bola de su cola, da vueltas barriendo el cielo y las nubes, le ilumina a él cuando pasa de frente y va encendiendo destellos en el mar; las olas rompen en la roca y, a lo lejos, se ven las luces de la ciudad",
      tejido: "canutillo",
      cielo: "linear-gradient(to bottom, #0a1238, #1a2a68 45%, #38488e 75%, #7466a6)",
      animacion: [
        { nombre: "mar", eje: "x", duracion: 40, pasos: 512, mueve: { "olas-cerca": [512, 0], "olas-lejos": [-128, 0], nubes: [-256, 0] } },
        turnos(25.2, [
          { capas: haces, pasos: ciclo(VUELTAS * 7, VUELTAS) },
          { capas: destellos, pasos: ciclo((VUELTAS / 2) * 7, VUELTAS / 2) },
          { capas: ampharos, pasos: ciclo(VUELTAS * 7, VUELTAS).map(([desde, k]) => [desde, DISTINTAS.findIndex(([p, luz]) => p === CUANDO[k][0] && luz === CUANDO[k][1])]) }
        ])
      ],
      capas: [{
        nombre: "olas-cerca", ancho: 128, alto: 9, repetir: "x", sitio: { y: 0, desde: "abajo" }, sinCostura: true,
        pintar(l) { olas(l, { base: 7, alto: 4, crestas: 4, color: "#24408a", claro: "#4a78c8", espuma: "#d4ecff", a: 1 }); }
      }, ...destellos, {
        nombre: "linterna", ancho: 52, alto: SALA + 6, repetir: "no", sitio: { x: HX, lado: "centro", y: PISO - 3, desde: "abajo", tope: TOPE }, sinBordar: true,
        pintar(l) { frenteDelFaro(l, 26, l.alto - 3, SALA); }
      }, ...ampharos, ...haces, {
        nombre: "faro", ancho: 84, alto: 82, repetir: "no", sitio: { x: HX, lado: "centro", y: 0, desde: "abajo", tope: TOPE }, sinCostura: true,
        pintar(l, azar) {
          const [cx, b] = [42, l.alto - 1];
          faro(l, cx, b - 4, PISO - 4, SALA);
          // La roca
          for (let dx = -34; dx <= 34; dx++) { const alto = Math.round((1 - (Math.abs(dx) / 34) ** 2) * 9 + Math.sin(dx * 1.1) * 1.4 + azar()); for (let j = 0; j < alto; j++) l.poner(cx + dx, b - j, j >= alto - 1 ? "#8a90c8" : umbral(cx + dx, j) < 0.4 ? "#2c3064" : "#454c8c"); }
        }
      }, {
        nombre: "ciudad", ancho: 92, alto: 34, repetir: "no", sitio: { x: 0, y: 14, desde: "abajo" }, sinCostura: true,
        pintar(l) {
          const b = l.alto - 1;
          for (let x = 0; x < 92; x++) { const alto = Math.round(12 * Math.cos((x / 92) * Math.PI * 0.5) ** 0.8 + 2); rect(l, x, b - alto, 1, alto + 1, "#1a2356"); l.poner(x, b - alto, "#33407e"); }
          for (const [x, w, alto] of [[6, 11, 19], [20, 9, 16], [32, 12, 18], [47, 9, 13], [59, 8, 10], [70, 7, 7]]) {
            const y = b - alto;
            rect(l, x, y, w, 9, "#26306c");
            for (let k = 0; k < Math.ceil(w / 2); k++) rect(l, x - 1 + k, y - 1 - k, w + 2 - k * 2, 1, k % 2 ? "#6a3e78" : "#7e4a88");
            for (let vx = x + 2; vx < x + w - 2; vx += 4) rect(l, vx, y + 2, 2, 3, "#ffd87a");
          }
        }
      }, {
        nombre: "olas-lejos", ancho: 128, alto: 18, repetir: "x", sitio: { y: 0, desde: "abajo" }, sinCostura: true,
        pintar(l, azar) {
          suelo(l, 1, ["#4a5cae", "#30489a", "#1e3078"], 1);
          rect(l, 0, 0, 128, 1, "#a8a4dc");
          for (let i = 0; i < 26; i++) rect(l, Math.floor(azar() * 128), 2 + Math.floor(azar() * 14), 3 + Math.floor(azar() * 5), 1, i % 3 ? "#6a86d0" : "#22357e");
        }
      }, {
        nombre: "nubes", ancho: 256, alto: 60, repetir: "x", sitio: { y: 0, desde: "arriba" }, sinCostura: true,
        pintar(l) {
          for (const [cx, base, w] of [[30, 17, 15], [102, 33, 19], [170, 14, 13], [226, 29, 11]]) nubeEsponjosa(l, cx, base, w, ["#6676ba", "#4c5ca6", "#38488a"]);
        }
      }, {
        nombre: "estrellas", ancho: 96, alto: 96, repetir: "xy", sitio: { y: 0, desde: "arriba" }, sinBordar: true,
        pintar(l, azar) {
          for (let i = 0; i < 24; i++) l.poner(Math.floor(azar() * 96), Math.floor(azar() * 96), i % 4 ? "#c4ccff" : "#ffffff", 0.7);
          for (const [x, y] of [[22, 30], [70, 74]]) mapa(l, x, y, [".a.", "aba", ".a."], { a: "#8a9cf0", b: "#ffffff" }, 0.9);
        }
      }]
    };
  })(),

  tesoro: {
    comentario: "Mapa del tesoro: un diseño para la tarjeta: pergamino con los bordes tostados y las líneas del mapa, una ruta de rayitas que sale del barco y llega a la equis roja, una isla con su volcán y otra con palmeras en las esquinas de abajo y la rosa de los vientos arriba a la derecha",
    tejido: "lino",
    cielo: "linear-gradient(160deg, #fbf0d0, #f3dfb0 55%, #e8cc94)",
    capas: [
      ...esquinas(46, 42, (l) => { rosaDeLosVientos(l, l.ancho - 21, 22, 15); }, ["arriba-derecha"]),
      ...esquinas(44, 34, (l) => { barquito(l, l.ancho - 30, 11); }, ["arriba-izquierda"]),
      ...esquinas(74, 44, (l) => {
        isla(l, l.ancho - 22, l.alto - 10, [[0, 0, 12], [14, 2, 12], [-14, 4, 8], [2, 8, 12]]);
        volcan(l, l.ancho - 16, l.alto - 10, 20);
        palmera(l, l.ancho - 40, l.alto - 8, 11, ["#3f8a3c", "#68b04c", "#9a6a3c"], 1);
      }, ["abajo-derecha"]),
      ...esquinas(72, 44, (l) => {
        isla(l, l.ancho - 18, l.alto - 8, [[0, 0, 11], [12, -2, 12], [-13, 3, 7]]);
        palmera(l, l.ancho - 22, l.alto - 9, 16, ["#3f8a3c", "#68b04c", "#9a6a3c"], 1);
        palmera(l, l.ancho - 8, l.alto - 7, 12, ["#3f8a3c", "#68b04c", "#9a6a3c"], 1, -1);
      }, ["abajo-izquierda"]), {
        nombre: "tesoro", ancho: 24, alto: 24, repetir: "no", sitio: { x: 34, lado: "centro", y: 8, desde: "abajo" },
        pintar(l) { equis(l, 12, 12, 7); }
      }, {
        nombre: "ruta", ancho: 112, alto: 46, repetir: "no", sitio: { x: -32, lado: "centro", y: 14, desde: "abajo" }, sinBordar: true, // (bordada, las rayitas se juntaban: parecía una cuerda)
        pintar(l) {
          // De arriba a la izquierda (el barco) hasta al lado de la equis, con sus vueltas
          const punto = (t) => [4 + t * 104, 6 + t * 30 + Math.sin(t * Math.PI * 2.3) * 9];
          let hecho = 0;
          let [ax, ay] = punto(0);
          for (let k = 1; k <= 900; k++) {
            const [x, y] = punto(k / 900);
            hecho += Math.hypot(x - ax, y - ay);
            [ax, ay] = [x, y];
            if (hecho % 10 < 5.5) for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) l.poner(Math.round(x) + dx, Math.round(y) + dy, "#b04a2c");
          }
        }
      }, {
        nombre: "borde-arriba", ancho: 256, alto: 8, repetir: "x", sitio: { y: 0, desde: "arriba" }, sinCostura: true,
        pintar(l) { bordeTostado(l, false); }
      }, {
        nombre: "borde-abajo", ancho: 256, alto: 8, repetir: "x", sitio: { y: 0, desde: "abajo" }, sinCostura: true,
        pintar(l) { bordeTostado(l, true); }
      }, {
        nombre: "estampado", ancho: 64, alto: 48, repetir: "xy", sitio: { y: 0, desde: "arriba" }, sinBordar: true,
        pintar(l) {
          // Las líneas del mapa y, dentro de los cuadros, olitas
          for (let x = 0; x < 64; x++) if (x % 4 < 2) l.poner(x, 12, "#c89a5c", 0.4);
          for (let y = 0; y < 48; y++) if (y % 4 < 2) l.poner(32, y, "#c89a5c", 0.4);
          for (const [x, y] of [[8, 26], [44, 38], [12, 42], [46, 24], [10, 4], [48, 3]]) mapa(l, x, y, [".aa..aa.", "a..aa..a"], { a: "#b98a52" }, 0.5);
        }
      }
    ]
  },

  // ----- Los tres de 2026-12-10 -----

  lluvia: (() => {
    // Las ondas del estanque: tres dibujos que se turnan (cada una, en otro momento: no laten todas a la vez)
    const ONDAS = [[-104, 5], [-66, 11], [-30, 6], [6, 12], [30, 5], [98, 10], [118, 5]];
    const ondas = [0, 1, 2].map((k) => ({
      nombre: `ondas-${k}`, ancho: 256, alto: 20, repetir: "no", sitio: { x: 0, lado: "centro", y: 0, desde: "abajo" }, sinBordar: true, apartada: k > 0,
      pintar(l) {
        ONDAS.forEach(([x, y], i) => {
          const tam = (k + i) % 3;
          const [rx, ry] = [2 + tam * 2.5, 0.8 + tam * 0.9];
          for (let g = 0; g < 360; g += 6) {
            const a = (g * Math.PI) / 180;
            l.poner(Math.round(128 + x + Math.cos(a) * rx), Math.round(l.alto - y + Math.sin(a) * ry), "#e6fbff", 0.9 - tam * 0.2);
          }
        });
      }
    }));
    // Las gotas que rebotan en la hoja de Lotad
    const gotas = [0, 1].map((k) => ({
      nombre: `rebota-${k}`, ancho: 40, alto: 8, repetir: "no", sitio: { x: 50, lado: "centro", y: 35, desde: "abajo" }, sinBordar: true, apartada: k > 0,
      pintar(l) {
        for (const [x, y] of k ? [[6, 3], [12, 1], [24, 2], [31, 4], [18, 5]] : [[9, 5], [15, 3], [21, 4], [28, 1], [34, 5]]) {
          l.poner(x, y, "#ffffff");
          l.poner(x, y + 1, "#bfe6ff", 0.9);
        }
      }
    }));
    const teru = [0, 1, -1].map((lado, k) => ({
      nombre: `teru-${k}`, ancho: 256, alto: 40, repetir: "no", sitio: { x: 0, lado: "centro", y: 0, desde: "arriba" }, apartada: k > 0,
      pintar(l) {
        for (const [x, largo, lazo, va] of [[30, 13, "#ff6a7a", 1], [92, 11, "#ffc23a", -1], [208, 19, "#4aa8ff", 1]]) teruTeru(l, x, largo, lado * va, lazo);
      }
    }));
    const deTurno = (capas, cual) => Object.fromEntries(capas.map((capa, k) => [capa.nombre, (t) => [0, cual(t) === k ? -apartadaDe(capa) : lejos(capa) - apartadaDe(capa)]]));
    return {
      comentario: "Día de lluvia: un estanque bajo la lluvia de verano; Lotad flota con las gotas rebotando en su hoja, un barquito de papel lo cruza y las ondas se abren en el agua; hortensias de colores detrás y en las esquinas (con un caracol), un paraguas rojo abierto entre ellas y, colgando de las nubes, tres teru teru bōzu que se mecen",
      tejido: "lino",
      cielo: "linear-gradient(to bottom, #5c7ec8, #86aee2 55%, #bfe0ee)",
      animacion: [
        { nombre: "viento", eje: "x", duracion: 48, pasos: 768, mueve: { "lluvia-cerca": [-3072, 0], "lluvia-lejos": [-1536, 0], barco: [768, 0] } },
        {
          nombre: "cae", eje: "y", duracion: 3, pasos: 1, paradas: repartidos(48),
          mueve: {
            "lluvia-cerca": (t) => [0, Math.round(384 * t)],
            "lluvia-lejos": (t) => [0, Math.round(192 * t)],
            lotad: (t) => [0, Math.round(Math.sin(2 * Math.PI * t) * 1.4)],
            barco: (t) => [0, Math.round(Math.sin(2 * Math.PI * (t + 0.3)))],
            ...deTurno(ondas, (t) => Math.floor(t * 6 + 1e-6) % 3),
            ...deTurno(gotas, (t) => Math.floor(t * 12 + 1e-6) % 2),
            ...deTurno(teru, (t) => [0, 1, 0, 2][Math.floor(t * 4 + 1e-6) % 4])
          }
        }
      ],
      capas: [...gotas, {
        nombre: "lotad", ancho: 44, alto: 40, repetir: "no", sitio: { x: 50, lado: "centro", y: 2, desde: "abajo" }, sinBordar: true,
        pintar(l) {
          bordadoDe(l, SPRITE_LOTAD, COLORES_LOTAD, 5, l.alto - 6);
          // Las patas, debajo del agua, y la espuma donde la corta
          const agua = l.alto - 9;
          for (let y = agua; y < l.alto; y++) for (let x = 0; x < l.ancho; x++) if (l.datos[(y * l.ancho + x) * 4 + 3]) l.poner(x, y, "#3f9cc0", y > l.alto - 7 ? 0.8 : 0.6);
          for (const [rx, ry, cuanto] of [[14, 2.6, 0.95], [19, 4.6, 0.6]]) for (let g = 0; g < 180; g += 3) {
            const a = (g * Math.PI) / 180;
            if (Math.floor((g + rx * 3) / 14) % 4) l.poner(Math.round(22 + Math.cos(a) * rx), Math.round(agua + Math.sin(a) * ry), "#e6fbff", cuanto);
          }
        }
      },
      {
        // El caracol, en una hoja de la esquina derecha
        nombre: "caracol", ancho: 12, alto: 10, repetir: "no", sitio: { x: 44, lado: "derecha", y: 11, desde: "abajo" },
        pintar(l) {
          mapa(l, 1, 2, [
            ".......k.k",
            "..ooo...hh",
            ".oyyyo.hhh",
            ".oyoyo.hh.",
            ".oyyoohhh.",
            "hhhhhhhh.."
          ], { o: "#c8622a", y: "#ffb45a", h: "#ffe6b4", k: "#6a4a2a" });
        }
      },
      ...esquinas(66, 46, (l) => {
        // Las hortensias de las esquinas, las grandes, con sus hojas
        const [w, h] = [l.ancho, l.alto];
        for (const [x, y, largo, ang] of [[w - 30, h - 2, 22, -2.5], [w - 44, h + 2, 17, -2.9], [w - 18, h - 22, 18, -2.1], [w - 6, h - 28, 15, -1.75], [w - 24, h - 10, 18, -1.3]]) hojaAncha(l, x, y, largo, ang, VERDE_HOJA);
        hortensia(l, w - 34, h - 6, 9, ["#ffc4e4", "#f58ac4", "#c8589c"]);
        hortensia(l, w - 6, h - 22, 10, ["#b4c4ff", "#7a92f0", "#4c5cc4"]);
        hortensia(l, w - 16, h - 6, 11, ["#dcc0ff", "#ac84ec", "#7a52bc"]);
      }, ["abajo-derecha", "abajo-izquierda"]), {
        nombre: "lluvia-cerca", ancho: 64, alto: 64, repetir: "xy", sitio: { y: 0, desde: "arriba" }, sinBordar: true,
        pintar(l, azar) {
          for (let i = 0; i < 13; i++) {
            const [x, y] = [Math.floor(azar() * 64), Math.floor(azar() * 64)];
            for (let k = 0; k < 7; k++) l.poner(x - Math.floor(k / 2), y + k, "#f2faff", 0.8);
          }
        }
      }, {
        nombre: "barco", ancho: 384, alto: 14, repetir: "x", sitio: { x: 120, y: 9, desde: "abajo" },
        pintar(l) { barcoDePapel(l, 20, l.alto - 2); }
      }, ...ondas, {
        // Los nenúfares, con sus flores
        nombre: "nenufares", ancho: 256, alto: 18, repetir: "no", sitio: { x: 0, lado: "centro", y: 1, desde: "abajo" },
        pintar(l) {
          for (const [x, y, rx, flor] of [[44, 12, 9, 1], [84, 6, 7, 0], [112, 13, 8, 0], [148, 7, 9, 1], [220, 9, 9, 0]]) {
            for (let dy = -3; dy <= 3; dy++) for (let dx = -rx; dx <= rx; dx++) {
              if ((dx / rx) ** 2 + (dy / 3) ** 2 > 1 || (dx > 1 && Math.abs(dy) < dx * 0.22)) continue;
              l.poner(x + dx, y + dy, dy > 1 ? "#2c8a4c" : dx + dy < -2 ? "#7cd47a" : "#4cb45e");
            }
            if (flor) mapa(l, x - 5, y - 6, [".p..p..p.", ".pp.q.pp.", "pqppqppqp", ".qqpypqq.", "..qqqqq.."], { p: "#ffd0e6", q: "#ff8cbc", y: "#ffe14a" });
          }
        }
      }, {
        nombre: "estanque", ancho: 256, alto: 20, repetir: "x", sitio: { y: 0, desde: "abajo" }, sinCostura: true,
        pintar(l, azar) {
          suelo(l, 1, ["#4fb4c8", "#3a98b8", "#2c7ca4"], 1);
          rect(l, 0, 0, l.ancho, 1, "#bff0f0");
          for (let i = 0; i < 26; i++) rect(l, Math.floor(azar() * l.ancho), 3 + Math.floor(azar() * 16), 3 + Math.floor(azar() * 3), 1, "#8adce0");
          for (const [base, fase] of [[8, 0], [14, 3]]) coserEje(l, Array.from({ length: l.ancho }, (_, x) => [x, base + Math.round(Math.sin(((x + fase * 8) * 2 * Math.PI) / 32))]));
        }
      }, {
        // El seto de la orilla, con hortensias pequeñas
        nombre: "seto", ancho: 256, alto: 20, repetir: "x", sitio: { y: 18, desde: "abajo" },
        pintar(l, azar) {
          const bolas = [];
          for (let x = 0; x < l.ancho; x += 9 + Math.floor(azar() * 5)) bolas.push([x, 13 + Math.floor(azar() * 3), 6 + Math.floor(azar() * 3)]);
          for (const [x, y, r] of bolas) { disco(l, x, y, r, "#2c7a52"); disco(l, x - 1, y - 1, r - 2, "#3f9a62"); }
          rect(l, 0, 14, l.ancho, 6, "#2c7a52");
          const FLORES = [["#ffc4e4", "#f58ac4", "#c8589c"], ["#b4c4ff", "#7a92f0", "#4c5cc4"], ["#dcc0ff", "#ac84ec", "#7a52bc"], ["#ffffff", "#d8e8ff", "#9ab4e0"]];
          bolas.forEach(([x, y], i) => { if (i % 2) hortensia(l, x + 2, y - 1 + (i % 3), 4, FLORES[((i - 1) / 2) % 4]); });
        }
      }, {
        // El paraguas rojo, abierto entre el seto
        nombre: "paraguas", ancho: 44, alto: 34, repetir: "no", sitio: { x: 6, lado: "centro", y: 26, desde: "abajo" },
        pintar(l) {
          const [cx, cy, rx, ry] = [22, 22, 18, 16];
          for (let y = cy; y < l.alto; y++) rect(l, cx, y, 2, 1, "#a86a3a");
          for (let y = -ry; y <= 0; y++) {
            for (let x = -rx; x <= rx; x++) {
              if ((x / rx) ** 2 + (y / ry) ** 2 > 1) continue;
              // Los gajos se abren desde la punta; el borde, en ondas
              const u = x / (rx * Math.sqrt(Math.max(0.02, 1 - (y / ry) ** 2)));
              const gajo = Math.floor((Math.asin(Math.max(-1, Math.min(1, u))) / Math.PI + 0.5) * 5);
              if (y > -2 && Math.abs(((x + rx) % 7.2) - 3.6) < 1.1 + y) continue;
              l.poner(cx + x, cy + y, gajo % 2 ? "#fff0e4" : x > rx * 0.45 ? "#d8303e" : "#f2505a");
            }
          }
          rect(l, cx, cy - ry - 3, 2, 3, "#ffc23a");
        }
      }, ...teru, {
        nombre: "nubes", ancho: 256, alto: 26, repetir: "x", sitio: { y: 0, desde: "arriba" },
        pintar(l, azar) {
          rect(l, 0, 0, l.ancho, 4, "#a8b8e4");
          for (let x = 8; x < l.ancho - 4; x += 20 + Math.floor(azar() * 18)) nubeEsponjosa(l, x, 8 + Math.floor(azar() * 7), 12 + Math.floor(azar() * 8), ["#eef4ff", "#ccd8f4", "#93a6dc"]);
        }
      }, {
        nombre: "lluvia-lejos", ancho: 48, alto: 48, repetir: "xy", sitio: { x: 20, y: 11, desde: "arriba" }, sinBordar: true,
        pintar(l, azar) {
          for (let i = 0; i < 16; i++) {
            const [x, y] = [Math.floor(azar() * 48), Math.floor(azar() * 48)];
            for (let k = 0; k < 3; k++) l.poner(x - Math.floor(k / 2), y + k, "#eaf4ff", 0.5);
          }
        }
      }]
    };
  })(),

  // ----- 2026-12-21 -----

  sol: (() => {
    // Heliolisk, a la derecha del centro (como Lotad: más a la izquierda lo taparían la foto y el nombre), en su losa
    const HX = 46;
    // Lo más alto de Heliolisk (la punta de la cabeza), en píxeles desde abajo de la tarjeta: en las filas de «Amigos»
    // de las ventanas bajas, él, sus chispas, su resplandor y la roca se hunden para que no se le corte (ver sitioDe)
    const TOPE = 58;
    // La piedra: [sombra, medio, luz, veta]; la de lejos, más pálida y rosada
    const PIEDRA = ["#a8583a", "#d07a4e", "#eca070", "#b86444"];
    const PIEDRA_LEJOS = ["#cf9a98", "#e2b2a6", "#f2ccb8", "#d6a29e"];
    // «brilla» dura 8 s: 64 momentos de 1/8 de segundo
    const momento = (t) => Math.floor(t * 64 + 1e-6) % 64;
    // Cuando el sol aprieta (en estos tramos) Heliolisk chisporrotea: se carga con el sol, como en los juegos
    const APRIETA = [[8, 16], [40, 48]];
    const aprieta = (t) => APRIETA.some(([desde, hasta]) => momento(t) >= desde && momento(t) < hasta);
    // Parpadea en estos
    const PARPADEOS = [22, 23, 54];
    const heliolisks = [SPRITE_HELIOLISK, SPRITE_HELIOLISK_PARPADEA].map((filas, k) => ({
      nombre: `heliolisk-${k}`, ancho: 46, alto: 52, repetir: "no", sitio: { x: HX, lado: "centro", y: 8, desde: "abajo", tope: TOPE }, sinBordar: true, apartada: k > 0,
      pintar(l) { bordadoDe(l, filas, COLORES_HELIOLISK, 3, l.alto - 4); }
    }));
    // Las chispas, por turnos: [x, y, hacia dónde] de cada rayito, en píxeles del sprite (sale del borde hacia fuera),
    // y un destello suelto
    const RAYITOS = [
      [[[24, 0, -2.2], [35, 20, -0.3], [1, 8, -2.4]], [13, -3]],
      [[[29, 0, -1.0], [20, 19, 2.7], [11, 27, 3.1]], [41, 12]],
      [[[8, 7, -1.7], [38, 31, 0.9], [31, 9, -0.1]], [4, 18]]
    ];
    const chispas = RAYITOS.map(([rayos, [dx, dy]], k) => ({
      // (del mismo alto por abajo que Heliolisk y centradas igual: el sprite empieza en 12 + 3, 8 + 3)
      nombre: `chispas-${k}`, ancho: 70, alto: 60, repetir: "no", sitio: { x: HX, lado: "centro", y: 8, desde: "abajo", tope: TOPE }, sinBordar: true, apartada: k > 0,
      pintar(l) {
        for (const [x, y, hacia] of rayos) rayito(l, 15 + x, 11 + y, hacia);
        destello(l, 15 + dx, 11 + dy, ["#ffd23a", "#ffffff"]);
      }
    }));
    // El sol: dos dibujos que se turnan para centellear (los rayos largos y los cortos cambian de sitio) y, cuando
    // aprieta, el de los rayos largos
    const soles = [0, 1, 2].map((k) => ({
      nombre: `sol-${k}`, ancho: 64, alto: 50, repetir: "no", sitio: { x: 76, lado: "centro", y: 0, desde: "arriba" }, apartada: k > 0,
      pintar(l) { solDeRayos(l, 32, 18, k === 2 ? 9 : 8, k === 1 ? Math.PI / 6 : 0); }
    }));
    // El estepicursor que cruza rodando (tres dibujos, cada uno algo más girado) y dando botes
    const ruedas = [0, 1, 2].map((k) => ({
      nombre: `rueda-${k}`, ancho: 512, alto: 16, repetir: "x", sitio: { x: 0, y: 10, desde: "abajo" }, sinBordar: true, apartada: k > 0,
      pintar(l) { estepicursor(l, 30, l.alto - 8, 6, k * 0.52); }
    }));
    // (bota dos veces por segundo: está en el suelo cada cuatro momentos, y entonces levanta polvo)
    const bote = (t) => -Math.round(Math.abs(Math.sin(16 * Math.PI * t)) * 3);
    const polvo = {
      nombre: "polvo", ancho: 512, alto: 8, repetir: "x", sitio: { x: 0, y: 8, desde: "abajo" }, sinBordar: true, apartada: true,
      pintar(l) {
        for (const [cx, lado] of [[24, -1], [37, 1]]) {
          for (let y = 1; y <= 6; y++) for (let x = -3; x <= 3; x++) {
            if (Math.hypot(x, (y - 4) * 1.3) <= 3 - (lado * x < 0 ? 0.6 : 0) && umbral(cx + x, y) < 0.75) l.poner(cx + x, y, "#fbe8c4", 0.85);
          }
        }
      }
    };
    // El resplandor de cuando se carga, alrededor de Heliolisk: con trama, que se apaga hacia fuera
    const aura = {
      nombre: "aura", ancho: 70, alto: 60, repetir: "no", sitio: { x: HX, lado: "centro", y: 8, desde: "abajo", tope: TOPE }, sinBordar: true, apartada: true,
      pintar(l) {
        const suyo = [];
        SPRITE_HELIOLISK.forEach((fila, y) => [...fila].forEach((c, x) => { if (c !== ".") suyo.push([15 + x, 11 + y]); }));
        for (let y = 0; y < l.alto; y++) for (let x = 0; x < l.ancho; x++) {
          const d = Math.min(...suyo.map(([px, py]) => Math.hypot(x - px, y - py)));
          if (d >= 1.5 && d < 6 && umbral(x, y) < 0.8 * (1 - d / 6.5)) l.poner(x, y, "#fff6a8", 0.8);
        }
      }
    };
    const aLaVista = (capas, cual, mas = () => 0) => Object.fromEntries(capas.map((capa, k) => [capa.nombre, (t) => [0, mas(t) + (cual(t) === k ? -apartadaDe(capa) : lejos(capa) - apartadaDe(capa))]]));
    return {
      comentario: "Baño de sol: Heliolisk toma el sol en una roca de arenisca del desierto y, cuando el sol aprieta, se carga y chisporrotea; parpadea, el sol centellea, pasan nubecitas y un estepicursor cruza rodando a botes, levantando polvo; detrás, mesetas rojizas y un arco de piedra; nopales en flor con tunas, biznagas y florecillas en las esquinas",
      tejido: "jaspeado",
      cielo: "linear-gradient(to bottom, #3f92e2, #7cc0f0 45%, #ffe6b2 82%, #ffd79a)",
      animacion: [
        { nombre: "viento", eje: "x", duracion: 64, pasos: 512, mueve: { nubes: [-512, 0], ...Object.fromEntries([...ruedas, polvo].map((capa) => [capa.nombre, [1024, 0]])) } },
        {
          nombre: "brilla", eje: "y", duracion: 8, pasos: 1, paradas: repartidos(64),
          mueve: {
            ...aLaVista(ruedas, (t) => momento(t) % 3, bote),
            ...aLaVista([polvo], (t) => (momento(t) % 4 ? -1 : 0)),
            ...aLaVista(soles, (t) => (aprieta(t) ? 2 : Math.floor(momento(t) / 4) % 2)),
            ...aLaVista(heliolisks, (t) => (PARPADEOS.includes(momento(t)) ? 1 : 0)),
            ...aLaVista(chispas, (t) => (aprieta(t) ? momento(t) % 3 : -1)),
            ...aLaVista([aura], (t) => (aprieta(t) ? 0 : -1))
          }
        }
      ],
      capas: [...chispas, ...heliolisks, aura, {
        nombre: "roca", ancho: 60, alto: 18, repetir: "no", sitio: { x: HX + 1, lado: "centro", y: 0, desde: "abajo", tope: TOPE },
        pintar(l) {
          roca(l, 30, l.alto - 1, 50, 14, PIEDRA);
          // La sombra de Heliolisk, en la cara de arriba
          for (let y = 5; y <= 7; y++) for (let x = 22; x <= 50; x++) if (((x - 36) / 14) ** 2 + ((y - 6) / 1.6) ** 2 <= 1) l.poner(x, y, "#7a3420", 0.3);
        }
      },
      ...esquinas(70, 50, (l) => {
        // El nopal (palas unas encima de otras, con flores y tunas), una biznaga y, al pie, florecillas y piedras
        const [w, h] = [l.ancho, l.alto];
        for (const [x, y, rx, ry, ang] of [[w - 20, h - 9, 8, 10, 0.15], [w - 6, h - 12, 5, 8, 0.45], [w - 31, h - 21, 6, 8, -0.55], [w - 12, h - 26, 6, 8, 0.35], [w - 23, h - 32, 5, 7, -0.1]]) {
          palaDeNopal(l, x, y, rx, ry, ang, ["#2f7a4a", "#4c9e5a", "#86c86e"]);
        }
        florDeCactus(l, w - 23, h - 39, ["#f2508a", "#ff9cc0", "#ffe14a"]);
        florDeCactus(l, w - 35, h - 28, ["#f2508a", "#ff9cc0", "#ffe14a"]);
        florDeCactus(l, w - 9, h - 33, ["#ff7a3a", "#ffb47a", "#ffe14a"]);
        tuna(l, w - 15, h - 34);
        tuna(l, w - 4, h - 19);
        biznaga(l, w - 44, h - 1, 7, ["#3c8a4a", "#5aa860", "#8ccc78"]);
        for (const [x, r] of [[w - 56, 3], [w - 34, 2]]) {
          disco(l, x, h - 2, r, "#c88a5c");
          l.poner(x - 1, h - 3, "#ecb88a");
        }
        for (const [x, y] of [[w - 60, h - 4], [w - 52, h - 6], [w - 64, h - 7]]) mapa(l, x - 2, y - 2, [".y.", "yoy", ".y."], { y: "#ffd84a", o: "#e8841a" });
        for (const [x, y] of [[w - 48, h - 10], [w - 58, h - 10]]) mapa(l, x - 2, y - 2, [".v.", "vlv", ".v."], { v: "#a872d8", l: "#e0c8ff" });
      }, ["abajo-derecha", "abajo-izquierda"]),
      polvo, ...ruedas, {
        nombre: "arena", ancho: 256, alto: 20, repetir: "x", sitio: { y: 0, desde: "abajo" }, sinCostura: true,
        pintar(l, azar) {
          // Las dunas por arriba y, hacia abajo, la arena cada vez más tostada
          const cima = (x) => 3 + Math.round(Math.sin((x * 2 * Math.PI * 2) / l.ancho) * 1.5 + Math.sin((x * 2 * Math.PI * 5) / l.ancho + 1) * 0.8);
          for (let x = 0; x < l.ancho; x++) {
            for (let y = cima(x); y < l.alto; y++) {
              const tono = Math.max(0, Math.min(2, Math.floor(((y - 3) / (l.alto - 4)) * 2.8 + umbral(x, y) - 0.5)));
              l.poner(x, y, y === cima(x) ? "#fff0c8" : ["#f8dca0", "#f0cc8a", "#e6ba76"][tono]);
            }
          }
          // Las ondas que deja el viento, con su luz encima, y piedrecitas
          for (let i = 0; i < 18; i++) {
            const [x0, y0, largo] = [Math.floor(azar() * l.ancho), 8 + Math.floor(azar() * 10), 6 + Math.floor(azar() * 6)];
            for (let k = 0; k < largo; k++) {
              const y = y0 - Math.round(Math.sin((k / largo) * Math.PI) * 1.2);
              l.poner(x0 + k, y, "#d8a462");
              l.poner(x0 + k, y - 1, "#fff2d0", 0.7);
            }
          }
          for (let i = 0; i < 7; i++) {
            const [x, y] = [Math.floor(azar() * l.ancho), 9 + Math.floor(azar() * 9)];
            rect(l, x, y, 2, 1, "#c08e5e");
            l.poner(x, y - 1, "#ecc89c");
          }
          coserEje(l, Array.from({ length: l.ancho }, (_, x) => [x, cima(x) + 4]));
        }
      }, {
        nombre: "arco", ancho: 64, alto: 40, repetir: "no", sitio: { x: -42, lado: "centro", y: 13, desde: "abajo" },
        pintar(l) { arcoDePiedra(l, 32, l.alto - 1, 46, 32, PIEDRA); }
      }, {
        // (centradas, como el arco: si se repitieran desde la izquierda, en alguna tarjeta caería una detrás de su
        // hueco y el arco parecería una loma con un túnel)
        nombre: "mesetas", ancho: 512, alto: 34, repetir: "no", sitio: { x: 0, lado: "centro", y: 13, desde: "abajo" },
        pintar(l) {
          const c = l.ancho / 2;
          meseta(l, c + 16, c + 60, 12, PIEDRA);
          meseta(l, c + 104, c + 118, 18, PIEDRA);
          meseta(l, c - 150, c - 112, 15, PIEDRA);
          meseta(l, c - 228, c - 212, 19, PIEDRA);
        }
      }, {
        nombre: "mesetas-lejos", ancho: 256, alto: 30, repetir: "x", sitio: { y: 16, desde: "abajo" },
        pintar(l) {
          meseta(l, 10, 62, 13, PIEDRA_LEJOS);
          meseta(l, 100, 114, 5, PIEDRA_LEJOS);
          meseta(l, 178, 226, 16, PIEDRA_LEJOS);
        }
      }, {
        // Nubes de rizo sueltas, a distintas alturas y de distintos tamaños (las pequeñas, algo azuladas: más lejos). Las de
        // arriba se ven en todas las tarjetas; las de más abajo, solo en la ficha del perfil, que es alta (en las otras,
        // por debajo de la arena)
        nombre: "nubes", ancho: 512, alto: 216, repetir: "x", sitio: { y: 0, desde: "arriba" }, sinCostura: true,
        pintar(l) {
          for (const [x, y, r] of [
            [36, 15, 6], [118, 31, 3], [196, 12, 4], [282, 26, 7], [362, 9, 3], [424, 37, 5], [482, 20, 3],
            [80, 96, 5], [400, 104, 4], [250, 122, 4], [470, 142, 3], [150, 152, 6], [330, 178, 5], [40, 196, 3]
          ]) nubeDeRizo(l, x, y, r, r > 4 ? ["#ffffff", "#eef4fc", "#c4d4ec", "#a6bce0"] : ["#f6faff", "#e2ecf8", "#bccfe8", "#9fb6dc"]);
        }
      }, ...soles]
    };
  })(),

  luciernagas: (() => {
    // Las de la capa «b» se encienden y se apagan (encendidas en estos octavos de la vuelta)
    const ENCENDIDAS = [1, 1, 0, 1, 0, 0, 1, 1];
    const luciernaga = (l, x, y) => {
      brillo(l, x, y, 4, "#d8ff6a", 0.55, 0.5);
      l.poner(x, y, "#f8ffc0");
      l.poner(x + 1, y, "#d8ff6a", 0.8);
      l.poner(x, y + 1, "#d8ff6a", 0.8);
    };
    return {
      comentario: "Luciérnagas: una noche de verano en un prado junto al bosque, con la luna creciente y estrellas; las luciérnagas van y vienen flotando y unas se encienden y se apagan",
      tejido: "fieltro",
      cielo: "linear-gradient(to bottom, #0d1836, #1a2a50 60%, #26385c)",
      animacion: [
        { nombre: "vuelan", eje: "x", duracion: 40, pasos: 256, mueve: { "luces-a": [256, 0], "luces-b": [-256, 0] } },
        {
          nombre: "brillan", eje: "y", duracion: 4, paradas: [...repartidos(16), ...saltos(8)],
          mueve: {
            "luces-a": (t) => [0, Math.round(Math.sin(2 * Math.PI * t) * 2)],
            "luces-b": (t) => [0, ENCENDIDAS[Math.floor(t * 8 + 1e-6) % 8] ? Math.round(Math.cos(2 * Math.PI * t) * 2) : FUERA]
          }
        }
      ],
      capas: [{
        nombre: "luces-a", ancho: 256, alto: 56, repetir: "x", sitio: { y: 4, desde: "arriba" }, sinBordar: true,
        pintar(l, azar) {
          for (let i = 0; i < 9; i++) luciernaga(l, Math.floor((i * 256) / 9 + azar() * 20), 6 + Math.floor(azar() * 44));
        }
      }, {
        nombre: "luces-b", ancho: 256, alto: 56, repetir: "x", sitio: { y: 4, desde: "arriba" }, sinBordar: true,
        pintar(l, azar) {
          for (let i = 0; i < 8; i++) luciernaga(l, Math.floor((i * 256) / 8 + 12 + azar() * 16), 10 + Math.floor(azar() * 42));
        }
      }, {
        nombre: "hierba", ancho: 256, alto: 22, repetir: "x", sitio: { y: 0, desde: "abajo" }, sinCostura: true,
        pintar(l, azar) {
          suelo(l, 14, ["#14302c", "#102824", "#0c201c"], 1);
          // Briznas altas, juncos con su espiga y unas florecillas azules que brillan un poco
          for (let x = 0; x < l.ancho; x++) {
            const alto = 2 + Math.floor(azar() * 6) + (x % 9 === 0 ? 4 : 0);
            for (let k = 0; k < alto; k++) l.poner(x + (k > alto - 2 && x % 2 ? 1 : 0), 14 - k, k > alto - 3 ? "#2a5444" : "#1c3e34");
          }
          for (let x = 10; x < l.ancho; x += 22 + Math.floor(azar() * 20)) {
            for (let y = 2; y < 15; y++) l.poner(x, y, "#2a4a34");
            rect(l, x - 1, 1, 3, 5, "#6a4a2a");
            l.poner(x, 0, "#2a4a34");
          }
          for (let x = 4; x < l.ancho; x += 13 + Math.floor(azar() * 14)) {
            const y = 11 + Math.floor(azar() * 3);
            for (const [dx, dy] of [[0, -1], [-1, 0], [1, 0], [0, 1]]) l.poner(x + dx, y + dy, "#7ab8ff");
            l.poner(x, y, "#e0f0ff");
          }
        }
      }, {
        nombre: "bosque", ancho: 512, alto: 46, repetir: "x", sitio: { y: 8, desde: "abajo" },
        pintar(l, azar) {
          for (let x = 2; x < l.ancho - 6; x += 9 + Math.floor(azar() * 14)) {
            const r = 6 + Math.floor(azar() * 7);
            const base = l.alto;
            rect(l, x - 1, base - r * 2, 3, r * 2, "#141e34");
            disco(l, x, base - r * 2 - 2, r, "#18264a");
            disco(l, x - 1, base - r * 2 - 3, r - 2, "#1e2e56");
          }
        }
      }, {
        nombre: "luna", ancho: 40, alto: 40, repetir: "no", sitio: { x: 14, lado: "derecha", y: 4, desde: "arriba" },
        pintar(l) { lunaCreciente(l, 20, 18, 9); }
      }, {
        nombre: "estrellas", ancho: 40, alto: 40, repetir: "xy", sitio: { y: 0, desde: "arriba" }, sinBordar: true,
        pintar(l, azar) {
          for (let i = 0; i < 6; i++) l.poner(Math.floor(azar() * 40), Math.floor(azar() * 40), i % 2 ? "#fff6c8" : "#c8d4ff", 0.55);
          estrellita(l, 28, 10, 1, "#ffffff", 0.6);
        }
      }]
    };
  })(),

  neon: (() => {
    // La calle: los edificios de delante, los mismos para la capa de los edificios y la de sus carteles
    // de neón (así cada cartel cae en su fachada): [x, ancho, alto]
    const azar = azarFijo("tienda-neon-calle");
    const EDIFICIOS = [];
    for (let x = 0; x < 500;) {
      const ancho = 18 + Math.floor(azar() * 22);
      if (x + ancho > 510) break;
      EDIFICIOS.push([x, ancho, 18 + Math.floor(azar() * 22)]);
      x += ancho + 2 + Math.floor(azar() * 4);
    }
    const ALTO = 48;
    const COLORES_NEON = [["#ff4fd8", "#7a1a6a"], ["#3ff0ff", "#145a6a"], ["#ffe14a", "#6a5a14"], ["#7dff6a", "#2a6a24"]];
    // Los carteles: un marco de tubo, unas «letras» (rayitas) o una Poké Ball; encendidos o apagados
    const carteles = (l, encendido) => EDIFICIOS.forEach(([x, ancho, alto], i) => {
      if (i % 3 === 2) return;
      const [luz, apagado] = COLORES_NEON[i % COLORES_NEON.length];
      const color = encendido ? luz : apagado;
      const y0 = ALTO - alto + 4;
      if (i % 5 === 1 && ancho >= 20) {
        // Una Poké Ball de neón
        const [cx, cy, r] = [x + Math.floor(ancho / 2), y0 + 6, 5];
        for (let g = 0; g < 360; g += 6) l.poner(Math.round(cx + Math.cos((g * Math.PI) / 180) * r), Math.round(cy + Math.sin((g * Math.PI) / 180) * r), encendido ? "#ff4f6a" : "#6a1a2a");
        for (let dx = -r; dx <= r; dx++) if (Math.abs(dx) > 1) l.poner(cx + dx, cy, encendido ? "#ffffff" : "#5a5a6a");
        if (encendido) brillo(l, cx, cy, r + 3, "#ff4f6a", 0.35, 0.4);
        return;
      }
      const [w, h] = [Math.min(ancho - 6, 16), 7];
      const x0 = x + Math.floor((ancho - w) / 2);
      for (let dx = 0; dx < w; dx++) { l.poner(x0 + dx, y0, color); l.poner(x0 + dx, y0 + h, color); }
      for (let dy = 0; dy <= h; dy++) { l.poner(x0, y0 + dy, color); l.poner(x0 + w - 1, y0 + dy, color); }
      for (let dx = 2; dx < w - 2; dx++) if ((dx + i) % 3) l.poner(x0 + dx, y0 + 3 + ((dx + i) % 2), color);
      if (encendido) brillo(l, x0 + Math.floor(w / 2), y0 + 3, Math.floor(w / 2) + 3, luz, 0.3, 0.35);
    });
    // Parpadeo: encendidos casi siempre, con algún apagón corto (en doceavos de la vuelta)
    const ENCENDIDOS = [1, 1, 1, 0, 1, 1, 1, 1, 0, 1, 0, 1];
    return {
      comentario: "Ciudad de neón: una calle de noche con rascacielos morados a lo lejos, edificios con ventanas encendidas y carteles de neón (uno, una Poké Ball) que parpadean, y coches que pasan con sus luces por la calzada",
      tejido: "sarga",
      cielo: "linear-gradient(to bottom, #160c34, #3a1a5c 55%, #6a2a6e)",
      animacion: [
        { nombre: "trafico", eje: "x", duracion: 5, pasos: 256, mueve: { "coches-ida": [256, 0], "coches-vuelta": [-256, 0] } },
        {
          nombre: "parpadeo", eje: "y", duracion: 3.6, paradas: saltos(12),
          mueve: { "neon-luz": (t) => [0, ENCENDIDOS[Math.floor(t * 12 + 1e-6) % 12] ? 0 : -FUERA] }
        }
      ],
      capas: [{
        nombre: "coches-ida", ancho: 256, alto: 4, repetir: "x", sitio: { y: 2, desde: "abajo" }, sinBordar: true,
        pintar(l) {
          for (const x of [20, 110, 190]) {
            for (let k = 0; k < 10; k++) l.poner(x - k, 2, "#fff4c0", 0.8 - k * 0.07);
            rect(l, x, 1, 2, 2, "#fffbe8");
          }
        }
      }, {
        nombre: "coches-vuelta", ancho: 256, alto: 4, repetir: "x", sitio: { y: 6, desde: "abajo" }, sinBordar: true,
        pintar(l) {
          for (const x of [60, 150, 230]) {
            for (let k = 0; k < 10; k++) l.poner(x + 2 + k, 2, "#ff4a4a", 0.75 - k * 0.07);
            rect(l, x, 1, 2, 2, "#ff6a6a");
          }
        }
      }, {
        nombre: "calle", ancho: 256, alto: 10, repetir: "x", sitio: { y: 0, desde: "abajo" }, sinCostura: true,
        pintar(l) {
          rect(l, 0, 0, l.ancho, 2, "#4a3e66");
          rect(l, 0, 2, l.ancho, 8, "#241e36");
          for (let x = 0; x < l.ancho; x += 16) rect(l, x, 6, 8, 1, "#c8a84a");
        }
      }, {
        nombre: "neon-luz", ancho: 512, alto: ALTO, repetir: "x", sitio: { y: 10, desde: "abajo" }, sinBordar: true,
        pintar(l) { carteles(l, true); }
      }, {
        nombre: "neon-apagado", ancho: 512, alto: ALTO, repetir: "x", sitio: { y: 10, desde: "abajo" }, sinBordar: true,
        pintar(l) { carteles(l, false); }
      }, {
        nombre: "edificios", ancho: 512, alto: ALTO, repetir: "x", sitio: { y: 10, desde: "abajo" },
        pintar(l, azarCapa) {
          for (const [x, ancho, alto] of EDIFICIOS) {
            rect(l, x, ALTO - alto, ancho, alto, "#1c1634");
            rect(l, x, ALTO - alto, 1, alto, "#2e2650");
            for (let y = ALTO - alto + 14; y < ALTO - 2; y += 3) {
              for (let wx = x + 3; wx < x + ancho - 3; wx += 3) {
                const r = azarCapa();
                l.poner(wx, y, r < 0.25 ? "#ffd86a" : r < 0.32 ? "#6af0ff" : r < 0.36 ? "#ff8ad8" : "#2c2448");
              }
            }
          }
        }
      }, {
        nombre: "lejos", ancho: 512, alto: 58, repetir: "x", sitio: { y: 10, desde: "abajo" }, sinBordar: true,
        pintar(l, azarCapa) {
          for (let x = 0; x < l.ancho - 8;) {
            const ancho = 14 + Math.floor(azarCapa() * 20);
            const alto = 26 + Math.floor(azarCapa() * 30);
            const tope = Math.min(ancho, l.ancho - x);
            rect(l, x, l.alto - alto, tope, alto, "#3e2a66", 0.75);
            if (azarCapa() < 0.4) for (let k = 1; k < 5; k++) l.poner(x + Math.floor(tope / 2), l.alto - alto - k, "#3e2a66", 0.75);
            for (let y = l.alto - alto + 4; y < l.alto; y += 4) for (let wx = x + 2; wx < x + tope - 2; wx += 4) if (azarCapa() < 0.18) l.poner(wx, y, "#a87ad8", 0.6);
            x += ancho;
          }
        }
      }, {
        nombre: "estrellas", ancho: 48, alto: 40, repetir: "xy", sitio: { y: 0, desde: "arriba" }, sinBordar: true,
        pintar(l, azarCapa) {
          for (let i = 0; i < 5; i++) l.poner(Math.floor(azarCapa() * 48), Math.floor(azarCapa() * 40), "#f0d8ff", 0.5);
        }
      }]
    };
  })(),

  pompas: {
    comentario: "Pompas de jabón: pompas tornasoladas que suben bamboleándose (las grandes, más deprisa: están más cerca) sobre un jardín con valla blanca y nubes de algodón",
    tejido: "sarga",
    cielo: "linear-gradient(to bottom, #9fd2ff, #c6e3ff 45%, #f4dcf4 80%, #ffe4ec)",
    animacion: [
      { nombre: "sube", eje: "y", duracion: 16, pasos: 128, mueve: { "pompas-cerca": [0, -256], "pompas-lejos": [0, -128] } },
      {
        nombre: "baila", eje: "x", duracion: 4, paradas: repartidos(16),
        mueve: { "pompas-cerca": (t) => [Math.sin(2 * Math.PI * t) * 2.5, 0], "pompas-lejos": (t) => [Math.cos(2 * Math.PI * t) * 1.5, 0] }
      }
    ],
    capas: [{
      nombre: "pompas-cerca", ancho: 128, alto: 128, repetir: "xy", sitio: { y: 0, desde: "arriba" },
      pintar(l) {
        for (const [x, y, r] of [[18, 14, 6], [72, 40, 4], [106, 8, 3], [40, 76, 5], [98, 96, 6], [12, 112, 3], [66, 120, 2]]) pompa(l, x, y, r, 0.92);
      }
    }, {
      nombre: "pompas-lejos", ancho: 96, alto: 96, repetir: "xy", sitio: { x: 30, y: 20, desde: "arriba" },
      pintar(l, azar) {
        for (let i = 0; i < 9; i++) pompa(l, Math.floor(azar() * 96), Math.floor(azar() * 96), 1 + (i % 3), 0.6);
      }
    },
      // El jardín, en dos capas (2026-12-03: en una sola, árboles y césped eran una pieza con un
      // contorno común): los árboles, cada uno su pieza, y el césped con la valla, sin costura
      ...["arboles", "cesped"].map((parte) => ({
        nombre: parte, ancho: 256, alto: 30, repetir: "x", sitio: { y: 0, desde: "abajo" }, sinCostura: parte === "cesped",
        pintar(l) {
          const azar = azarFijo("tienda-pompas-jardin"); // (el mismo para las tres: así casan)
          const de = (cual) => (cual === parte ? l : { ...l, poner() {} });
          monte(de("cesped"), azar, { base: 14, alto: 8, ondas: [[2, 0.3], [5, 0.12]], color: "#b4e6c4", claro: "#d2f4dc", a: 1 });
          for (let i = 0; i < 6; i++) arbol(de("arboles"), Math.floor((i * l.ancho) / 6 + azar() * 20), 15, 7 + Math.floor(azar() * 3), ["#8ccfa0", "#a8e0b6", "#d4f6de"], 1);
          // La valla blanca
          const valla = de("cesped");
          for (let x = 0; x < l.ancho; x++) {
            for (const y of [18, 21]) valla.poner(x, y, x % 6 === 1 ? "#dde4ee" : "#ffffff");
            if (x % 6 === 0) {
              rect(valla, x, 16, 2, 8, "#ffffff");
              rect(valla, x + 1, 17, 1, 7, "#dde4ee");
              valla.poner(x, 15, "#ffffff");
            }
          }
          const cesped = de("cesped");
          suelo(cesped, 24, ["#a6e4ae", "#8ed89a", "#78c888"], 1);
          for (let i = 0; i < 26; i++) {
            const x = Math.floor(azar() * l.ancho);
            const y = 25 + Math.floor(azar() * 4);
            const flor = ["#ffffff", "#ffd6ec", "#fff2a0", "#d8c8ff"][i % 4];
            for (const [dx, dy] of [[0, -1], [-1, 0], [1, 0], [0, 1]]) cesped.poner(x + dx, y + dy, flor);
            cesped.poner(x, y, "#ffd23a");
          }
        }
      })), {
      nombre: "nubes", ancho: 256, alto: 36, repetir: "x", sitio: { y: 2, desde: "arriba" },
      pintar(l) {
        for (const [cx, base, ancho] of [[34, 24, 14], [124, 30, 9], [200, 22, 15]]) nubeEsponjosa(l, cx, base, ancho, ["#ffffff", "#f6f2ff", "#e2daf6"]);
      }
    }]
  },

  cerezos: {
    comentario: "Cerezos en flor: no es un paisaje, es un diseño para la tarjeta: rosa con un estampado de florecitas, ramas floridas que entran por las cuatro esquinas, flores sueltas por arriba y pétalos caídos abajo, y pétalos que caen meciéndose con el viento",
    tejido: "media",
    cielo: "linear-gradient(160deg, #ffe8f0, #ffd4e3 55%, #fbc0d6)",
    animacion: [
      { nombre: "cae", eje: "y", duracion: 16, pasos: 128, mueve: { "petalos-cerca": [0, 256], "petalos-lejos": [0, 128] } },
      {
        nombre: "viento", eje: "x", duracion: 16, paradas: repartidos(48),
        mueve: {
          "petalos-cerca": (t) => [-128 * t + Math.sin(2 * Math.PI * 4 * t) * 4, 0],
          "petalos-lejos": (t) => [-64 * t + Math.sin(2 * Math.PI * 3 * t) * 2, 0]
        }
      }
    ],
    capas: [{
      nombre: "petalos-cerca", ancho: 128, alto: 128, repetir: "xy", sitio: { y: 0, desde: "arriba" },
      pintar(l, azar) {
        for (let i = 0; i < 14; i++) petalo(l, Math.floor(azar() * 128), Math.floor(azar() * 128), i, 1);
      }
    },
    ...[["arriba-derecha", false, false], ["arriba-izquierda", true, false], ["abajo-derecha", false, true], ["abajo-izquierda", true, true]].map(([nombre, espejoX, espejoY]) => ({
      nombre: `esquina-${nombre}`, ancho: 96, alto: 64, repetir: "no", recortar: true,
      sitio: { x: 0, lado: espejoX ? "izquierda" : "derecha", y: 0, desde: espejoY ? "abajo" : "arriba" },
      pintar(l, azar) { esquinaFlorida(l, azar, espejoX, espejoY, [84, 52]); }
    })), {
      nombre: "petalos-lejos", ancho: 64, alto: 64, repetir: "xy", sitio: { x: 17, y: 9, desde: "arriba" },
      pintar(l, azar) {
        for (let i = 0; i < 9; i++) {
          const x = Math.floor(azar() * 64);
          const y = Math.floor(azar() * 64);
          l.poner(x, y, "#ffffff", 0.8);
          if (i % 2) l.poner(x + 1, y, "#ffb0c8", 0.8);
        }
      }
    }, {
      nombre: "borde-arriba", ancho: 512, alto: 24, repetir: "x", sitio: { y: 0, desde: "arriba" },
      pintar(l, azar) {
        // Ramitas que cuelgan a distancias y largos distintos (algunas con varias flores o un capullo),
        // con huecos entre medias: nada se ve igual dos veces en la portada
        for (let x = 0; x < l.ancho; x++) if ((x * 7) % 11 < 6 && Math.sin(x / 23) > -0.4) l.poner(x, 0, "#f4a2c0");
        for (let x = 8 + Math.floor(azar() * 10); x < l.ancho - 8; x += 18 + Math.floor(azar() * 44)) {
          const largo = 2 + Math.floor(azar() * 10);
          for (let k = 0; k < largo; k++) l.poner(x + (k > largo / 2 ? 1 : 0), k, "#6e4a48");
          const n = azar() < 0.35 ? 3 : azar() < 0.55 ? 2 : 1;
          for (let f = 0; f < n; f++) florCerezo(l, x + Math.round((f - (n - 1) / 2) * 6), largo + 3 + (f % 2) * 3, f === 0 ? 3 : 2, azar() * Math.PI);
          if (azar() < 0.4) {
            disco(l, x + 5, largo + 1, 1, "#e8608a");
            l.poner(x + 4, largo, "#ff9ab8");
          }
        }
      }
    }, {
      nombre: "borde-abajo", ancho: 512, alto: 12, repetir: "x", sitio: { y: 0, desde: "abajo" },
      pintar(l, azar) {
        // Pétalos amontonados, más altos en unos sitios que en otros, flores caídas sueltas o en grupo
        for (let x = 0; x < l.ancho; x++) {
          const ola = 2.5 + Math.sin((x * 2 * Math.PI * 3) / l.ancho) * 1.8 + Math.sin((x * 2 * Math.PI * 11) / l.ancho + 1) * 1.2 + Math.sin((x * 2 * Math.PI * 29) / l.ancho) * 0.6;
          const alto = Math.max(1, Math.round(ola));
          for (let y = l.alto - alto; y < l.alto; y++) l.poner(x, y, (x + y) % 3 ? "#ffb4cc" : "#ffe4ee");
        }
        for (let x = 6; x < l.ancho - 6; x += 14 + Math.floor(azar() * 40)) {
          const n = azar() < 0.3 ? 3 : azar() < 0.5 ? 2 : 1;
          for (let f = 0; f < n; f++) florCerezo(l, x + f * 5, l.alto - 4 - (f % 2) * 2, azar() < 0.3 ? 3 : 2, azar() * Math.PI);
        }
        for (let i = 0; i < 30; i++) petalo(l, Math.floor(azar() * l.ancho), l.alto - 6 - Math.floor(azar() * 4), i, 1);
      }
    }, {
      nombre: "estampado", ancho: 32, alto: 32, repetir: "xy", sitio: { y: 0, desde: "arriba" },
      pintar(l) {
        // Florecitas de cinco puntos (blancas y rosas, al tresbolillo) y puntitos entre medias
        for (const [cx, cy, color] of [[8, 8, "#ffffff"], [24, 24, "#f7a6c4"]]) {
          for (let k = 0; k < 5; k++) {
            const a = (k * 2 * Math.PI) / 5 - Math.PI / 2;
            l.poner(cx + Math.round(Math.cos(a) * 2), cy + Math.round(Math.sin(a) * 2), color, 0.55);
          }
          l.poner(cx, cy, "#f080a8", 0.45);
        }
        for (const [x, y] of [[24, 8], [8, 24]]) l.poner(x, y, "#ffffff", 0.45);
      }
    }]
  },

  girasoles: {
    comentario: "Girasoles: un campo de girasoles de lejos a cerca, abejas (cinco, a varias alturas) que pasan zumbando y nubes que van despacio",
    tejido: "espiga",
    cielo: "linear-gradient(to bottom, #62b6f4, #9fd6fb 50%, #fff0c2)",
    animacion: [
      { nombre: "vuelo", eje: "x", duracion: 48, pasos: 512, mueve: { abejas: [512, 0], nubes: [-256, 0] } },
      { nombre: "zumbido", eje: "y", duracion: 1.2, paradas: repartidos(4), mueve: { abejas: (t) => [0, Math.round(Math.sin(2 * Math.PI * t) * 1.5)] } }
    ],
    capas: [{
      nombre: "abejas", ancho: 256, alto: 52, repetir: "x", sitio: { y: 6, desde: "arriba" },
      pintar(l) {
        for (const [x, y] of [[20, 8], [96, 24], [150, 40], [196, 12], [236, 32]]) {
          for (let k = 1; k <= 3; k++) l.poner(x - k * 3, y + 3 + (k % 2), "#ffffff", 0.55);
          abeja(l, x, y);
        }
      }
    }, {
      // Contadas desde abajo (2026-12-03: desde arriba, en las tarjetas bajas caían encima del campo):
      // siempre por encima de la loma (la base, a 54-60 del suelo de la tarjeta)
      nombre: "nubes", ancho: 256, alto: 40, repetir: "x", sitio: { y: 51, desde: "abajo" },
      pintar(l, azar) {
        for (let i = 0; i < 4; i++) {
          const cx = Math.floor((i * l.ancho) / 4 + 8 + azar() * 30);
          nubeEsponjosa(l, cx, 30 + Math.floor(azar() * 7), 8 + Math.floor(azar() * 6), ["#ffffff", "#eef4fb", "#cfdff0"]);
        }
      }
    }, {
      nombre: "campo", ancho: 256, alto: 72, repetir: "x", sitio: { y: 0, desde: "abajo" },
      pintar(l, azar) {
        monte(l, azar, { base: 28, alto: 8, ondas: [[2, 0.3], [5, 0.12]], color: "#8cc864", claro: "#a6da7c", a: 1 });
        // A lo lejos, el campo amarillo (puntitos cada vez más grandes)
        for (let y = 27; y < 38; y++) {
          for (let x = 0; x < l.ancho; x++) {
            l.poner(x, y, umbral(x, y) < 0.5 + (y - 27) * 0.03 ? ((x + y) % 3 ? "#ffd23a" : "#f0a818") : "#5ea83a");
          }
        }
        for (let x = 0; x < l.ancho; x += 3) l.poner(x + (x % 2), 27, "#ffe866");
        suelo(l, 46, ["#4a9a32", "#3e8a2a", "#327a24"], 1);
        rect(l, 0, 38, l.ancho, 8, "#5ea83a");
        for (let x = 2; x < l.ancho; x += 7) girasol(l, x + Math.floor(azar() * 3), 46, 6 + Math.floor(azar() * 4), 2);
        for (let x = 12; x < l.ancho; x += 16) girasol(l, x + Math.floor(azar() * 5), 62, 10 + Math.floor(azar() * 6), 3);
        // Matas de hojas entre los de cerca
        for (let x = 0; x < l.ancho; x += 6) hoja(l, x + Math.floor(azar() * 4), 70 - Math.floor(azar() * 4), 6 + Math.floor(azar() * 4), x % 12 ? 1 : -1);
        for (let x = 6; x < l.ancho; x += 26) girasol(l, x + Math.floor(azar() * 8), 72, 22 + Math.floor(azar() * 12), 4);
      }
    }]
  },

  playa: {
    comentario: "Playa tropical: el mar turquesa con destellos que titilan, un velero que lo cruza, un islote con su volcán a lo lejos y olas que lamen la orilla; el sol, nubes esponjosas y gaviotas que pasan; en la arena, dos sombrillas, tres tablas de surf clavadas, un castillo, una pelota, dos palmeras, matas de hibiscos en las esquinas y un cangrejo que va de lado (cada cosa una vez: en la portada, que es ancha, no se repiten)",
    tejido: "canutillo",
    cielo: "linear-gradient(to bottom, #48b0f0, #86d0fa 55%, #cdeffd)",
    animacion: [
      {
        nombre: "pasan", eje: "x", duracion: 48, paradas: [...repartidos(48), ...saltos(48)],
        mueve: {
          gaviotas: (t) => [-512 * t, 0],
          nubes: (t) => [-256 * t, 0],
          velero: (t) => [512 * t, 0],
          destellos: (t) => [(Math.floor(t * 48 + 1e-6) % 4) * 64, 0],
          cangrejo: (t) => [Math.round(Math.sin(2 * Math.PI * 6 * t) * 14), 0]
        }
      },
      {
        nombre: "olas", eje: "y", duracion: 4, paradas: repartidos(16),
        mueve: { espuma: (t) => [0, Math.round((0.5 - 0.5 * Math.cos(2 * Math.PI * t)) * 3)], gaviotas: (t) => [0, Math.sin(2 * Math.PI * t) * 1.5], velero: (t) => [0, Math.round(Math.sin(2 * Math.PI * t))] }
      }
    ],
    capas: [...esquinas(52, 30, (l) => {
      // Una mata de hibiscos, con sus hojas
      const [w, h] = [l.ancho, l.alto];
      for (const [x, y, largo, ang] of [[w - 22, h - 2, 20, -2.7], [w - 12, h - 6, 18, -2.2], [w - 4, h - 8, 17, -1.7], [w - 30, h + 2, 14, -2.95]]) hojaAncha(l, x, y, largo, ang, ["#1f7a3e", "#2f9a4c", "#62c45a"]);
      hibisco(l, w - 25, h - 7, 8, ["#ff7a9c", "#f2557e", "#b82a54"]);
      hibisco(l, w - 8, h - 10, 9, ["#ffc04a", "#ff9a2e", "#c85a14"]);
    }, ["abajo-derecha", "abajo-izquierda"]), {
      nombre: "tablas", ancho: 36, alto: 38, repetir: "no", sitio: { x: -2, lado: "centro", y: 8, desde: "abajo" },
      pintar(l) {
        tablaDeSurf(l, 7, l.alto - 2, 28, ["#ff8a3a", "#ffffff", "#ffa860"]);
        tablaDeSurf(l, 28, l.alto - 2, 26, ["#8a62e0", "#ffe14a", "#a884f0"]);
        tablaDeSurf(l, 17, l.alto - 1, 33, ["#ff5a7a", "#fff0b0", "#ff86a0"]);
      }
    }, {
      nombre: "gaviotas", ancho: 256, alto: 22, repetir: "x", sitio: { y: 6, desde: "arriba" },
      pintar(l) { for (const [x, y] of [[30, 4], [44, 10], [150, 2], [212, 13]]) gaviota(l, x, y, 0.95); }
    }, {
      // (contado desde abajo, 2026-12-03: siempre un poco por encima del horizonte; desde arriba, en la
      // fila de amigos, que es baja, caía en medio del mar)
      nombre: "sol", ancho: 40, alto: 40, repetir: "no", sitio: { x: 0, lado: "centro", y: 38, desde: "abajo" }, sinCostura: true,
      pintar(l) {
        brillo(l, 20, 20, 19, "#fff8d0", 0.6, 0.55);
        disco(l, 20, 20, 11, "#ffc93a", 1);
        disco(l, 20, 20, 9, "#ffe680", 1);
        disco(l, 18, 18, 5, "#fffbe0", 1);
      }
    }, {
      nombre: "nubes", ancho: 256, alto: 26, repetir: "x", sitio: { y: 3, desde: "arriba" },
      pintar(l) { for (const [x, base, ancho] of [[34, 20, 15], [108, 13, 10], [190, 22, 17]]) nubeEsponjosa(l, x, base, ancho, ["#ffffff", "#eef8ff", "#c4e4f8"]); }
    }, {
      nombre: "palmera", ancho: 48, alto: 56, repetir: "no", sitio: { x: 2, lado: "derecha", y: 12, desde: "abajo" },
      pintar(l) { palmera(l, 30, 54, 34, ["#2e8a3a", "#4cb050", "#a07a4a"], 1, -1); }
    }, {
      nombre: "palmera-chica", ancho: 40, alto: 46, repetir: "no", sitio: { x: 105, lado: "centro", y: 13, desde: "abajo" },
      pintar(l) { palmera(l, 12, 44, 26, ["#2e8a3a", "#4cb050", "#a07a4a"], 1, 1); }
    }, {
      nombre: "cangrejo", ancho: 9, alto: 7, repetir: "no", sitio: { x: 40, lado: "derecha", y: 3, desde: "abajo" },
      pintar(l) {
        mapa(l, 0, 0, ["rr.....rr", ".rd...dr.", "..k...k..", ".rrrrrrr.", "rrrrrrrrr", ".ddddddd.", "d.d...d.d"], { r: "#e8503a", d: "#b83426", k: "#2a1a1a" }, 1);
      }
    }, {
      nombre: "sombrilla", ancho: 40, alto: 24, repetir: "no", sitio: { x: 30, lado: "centro", y: 9, desde: "abajo" },
      pintar(l) { sombrilla(l, 12, 8, ["#ff5a6a", "#ffffff", "#d84050"], ["#4aa8ff", "#ffffff"]); }
    }, {
      nombre: "sombrilla-azul", ancho: 40, alto: 24, repetir: "no", sitio: { x: 65, lado: "centro", y: 7, desde: "abajo" },
      pintar(l) { sombrilla(l, 12, 8, ["#3a8ae8", "#fff2a0", "#2a6ac0"], ["#ff9a3a", "#ffffff"]); }
    }, {
      nombre: "castillo", ancho: 9, alto: 10, repetir: "no", sitio: { x: -60, lado: "centro", y: 4, desde: "abajo" },
      pintar(l) {
        mapa(l, 0, 0, [
          "....rr...",
          "....k....",
          "..b.k.b..",
          ".bbbkbbb.",
          ".bab.bab.",
          "bbbbbbbbb",
          "baabbbaab",
          "bbbbdbbbb",
          "bbbbddbbb",
          "bbbbbbbbb"
        ], { b: "#e6c27e", a: "#c89a58", d: "#8a6a40", r: "#e8383a", k: "#6a5040" }, 1);
      }
    }, {
      nombre: "pelota", ancho: 7, alto: 7, repetir: "no", sitio: { x: -20, lado: "centro", y: 4, desde: "abajo" },
      pintar(l) {
        for (let y = -3; y <= 3; y++) {
          for (let x = -3; x <= 3; x++) {
            if (x * x + y * y > 10) continue;
            l.poner(3 + x, 3 + y, ["#ff5a6a", "#ffffff", "#3a8ae8", "#ffe066"][Math.floor((Math.atan2(y, x) + Math.PI) / (Math.PI / 2)) % 4]);
          }
        }
        l.poner(2, 2, "#ffffff");
      }
    }, {
      // (el horizonte, a 46 de abajo)
      nombre: "velero", ancho: 512, alto: 24, repetir: "x", sitio: { x: 60, y: 37, desde: "abajo" },
      pintar(l) { velero(l, 40, l.alto - 3, ["#ffffff", "#ff9a6a", "#e8433a", "#ffd84a"]); }
    }, {
      nombre: "islote", ancho: 72, alto: 26, repetir: "no", sitio: { x: -72, lado: "centro", y: 44, desde: "abajo" }, sinCostura: true,
      pintar(l) {
        const base = l.alto - 1;
        for (let x = 0; x < 72; x++) {
          const volcan = Math.max(0, 19 - Math.abs(x - 32) * 0.95);
          const lomas = Math.max(0, 7 * Math.sin(Math.PI * (x / 71)) ** 0.6 + Math.sin(x * 0.45) * 1.2);
          const alto = Math.round(Math.min(Math.max(volcan, lomas), 16));
          for (let k = 0; k < alto; k++) l.poner(x, base - k, k > 13 ? "#e8744a" : k > 9 && volcan >= lomas ? "#7a6a7a" : x < 32 ? "#4fae6e" : "#368a5c");
        }
        for (const [x, y, r] of [[34, 5, 2], [38, 3, 2]]) disco(l, x, y, r, "#ffffff", 0.85);
      }
    }, {
      nombre: "espuma", ancho: 256, alto: 11, repetir: "x", sitio: { y: 14, desde: "abajo" },
      pintar(l) {
        // Arriba, tres filas más de agua: así, cuando la ola baja, sigue tapando la arena mojada
        for (let x = 0; x < l.ancho; x++) {
          const borde = 7 + Math.round(Math.sin((x * 2 * Math.PI * 5) / 256) * 0.8 + Math.sin((x * 2 * Math.PI * 12) / 256 + 1) * 0.5);
          for (let y = 0; y < borde; y++) l.poner(x, y, "#7ee4dc", y < 3 ? 0.5 : 0.75);
          l.poner(x, borde, "#ffffff", 0.95);
          if (umbral(x, borde + 1) < 0.5) l.poner(x, borde + 1, "#ffffff", 0.8);
        }
      }
    }, {
      nombre: "destellos", ancho: 256, alto: 20, repetir: "x", sitio: { y: 24, desde: "abajo" },
      pintar(l, azar) {
        for (let i = 0; i < 7; i++) {
          const x = 4 + Math.floor(azar() * 56);
          const y = 2 + Math.floor(azar() * 16);
          const fase = Math.floor(azar() * 4);
          for (let cuadro = 0; cuadro < 4; cuadro++) {
            const nivel = [3, 2, 1, 0][(cuadro + fase) % 4];
            const px = x + cuadro * 64;
            if (nivel === 3) destello(l, px, y, ["#e8fcff", "#ffffff"], false, 0.95);
            if (nivel === 2) for (const dx of [-1, 0, 1]) l.poner(px + dx, y, dx ? "#d8f8ff" : "#ffffff", dx ? 0.7 : 0.9);
            if (nivel === 1) l.poner(px, y, "#d8f8ff", 0.6);
          }
        }
      }
    }, {
      nombre: "playa", ancho: 256, alto: 46, repetir: "x", sitio: { y: 0, desde: "abajo" },
      pintar(l, azar) {
        // El mar: más hondo a lo lejos, turquesa cerca de la orilla
        const mar = ["#2e9ed6", "#38b4dc", "#46c8dc", "#62d8da", "#86e6dc"];
        for (let y = 0; y < 26; y++) {
          for (let x = 0; x < l.ancho; x++) l.poner(x, y, mar[Math.max(0, Math.min(4, Math.floor((y / 26) * 4.6 + umbral(x, y) - 0.5)))]);
        }
        rect(l, 0, 0, l.ancho, 1, "#bfe8f8");
        for (let i = 0; i < 30; i++) rect(l, Math.floor(azar() * l.ancho), 2 + Math.floor(azar() * 20), 3, 1, "#bff0f4", 0.7);
        // La arena (mojada junto al agua)
        suelo(l, 26, ["#f8e8bc", "#f4dfac", "#efd49c"], 1);
        rect(l, 0, 26, l.ancho, 2, "#ecd8a4");
        for (let i = 0; i < 50; i++) l.poner(Math.floor(azar() * l.ancho), 29 + Math.floor(azar() * 17), i % 2 ? "#fff6dc" : "#dcc08a");
        // Conchas y una estrella de mar (pequeñas: que se repitan no se nota)
        for (const x of [24, 98, 226]) mapa(l, x, 38 + (x % 5), [".aa.", "abba"], { a: "#ffe0e8", b: "#f0b0c0" }, 1);
        mapa(l, 168, 41, ["..a..", "aaaaa", ".aaa.", "a...a"], { a: "#ff8a3a" }, 1);
      }
    }]
  },

  globos: {
    comentario: "Globos aerostáticos: cinco globos de gajos que suben y bajan sobre un mar de nubes que pasa (las de cerca, más deprisa), un trozo de arcoíris que sale de las nubes y una bandada a lo lejos",
    tejido: "acolchado",
    cielo: "linear-gradient(to bottom, #7cc2f4, #b4dcfa 45%, #fbe4dc 85%, #ffd8c4)",
    animacion: [
      { nombre: "viento", eje: "x", duracion: 48, pasos: 512, mueve: { "nubes-cerca": [-512, 0], "nubes-medio": [-256, 0], "nubes-lejos": [-128, 0], bandada: [256, 0] } },
      {
        nombre: "flota", eje: "y", duracion: 6, paradas: repartidos(16),
        mueve: {
          "globo-grande": (t) => [0, Math.sin(2 * Math.PI * t) * 3],
          "globo-chico": (t) => [0, Math.sin(2 * Math.PI * (t + 0.35)) * 2],
          "globo-lejos": (t) => [0, Math.cos(2 * Math.PI * t) * 1.5],
          "globo-rosa": (t) => [0, Math.sin(2 * Math.PI * (t + 0.6)) * 2.5],
          "globo-morado": (t) => [0, Math.cos(2 * Math.PI * (t + 0.2)) * 2]
        }
      }
    ],
    capas: [{
      nombre: "bandada", ancho: 256, alto: 16, repetir: "x", sitio: { y: 10, desde: "arriba" },
      pintar(l) {
        for (const [x, y] of [[140, 6], [146, 3], [146, 9], [152, 1], [152, 11]]) mapa(l, x, y, ["k.k", ".k."], { k: "#5a6a88" }, 0.65);
      }
    }, {
      nombre: "globo-grande", ancho: 28, alto: 36, repetir: "no", sitio: { x: 70, lado: "centro", y: 4, desde: "arriba" },
      pintar(l) { globo(l, 14, 1, 11, ["#ff5a5a", "#c83a3a", "#ffd23a", "#e0a020"]); }
    }, {
      nombre: "globo-chico", ancho: 16, alto: 22, repetir: "no", sitio: { x: 125, lado: "centro", y: 26, desde: "arriba" },
      pintar(l) { globo(l, 8, 1, 6, ["#4aa8ff", "#2a78d0", "#ffffff", "#c8dcf0"]); }
    }, {
      nombre: "globo-rosa", ancho: 20, alto: 28, repetir: "no", sitio: { x: -60, lado: "centro", y: 22, desde: "arriba" },
      pintar(l) { globo(l, 10, 1, 8, ["#ff8ac0", "#e05a98", "#ffffff", "#f0d4e4"]); }
    }, {
      nombre: "globo-morado", ancho: 14, alto: 19, repetir: "no", sitio: { x: 20, lado: "centro", y: 6, desde: "arriba" },
      pintar(l) { globo(l, 7, 1, 5, ["#a07aff", "#7050d0", "#ffe066", "#d8b040"], 0.9); }
    }, {
      // Las de cerca, grandes: bultos que siguen hasta abajo del todo, sin base plana (2026-12-03:
      // con una fila de bultos y una franja lisa debajo parecían nubes encima de un rectángulo)
      nombre: "nubes-cerca", ancho: 256, alto: 30, repetir: "x", sitio: { y: 0, desde: "abajo" },
      pintar(l, azar) { nubesDeDelante(l, azar, 9, ["#ffffff", "#fbf6fa", "#e8deea"]); }
    }, {
      nombre: "nubes-medio", ancho: 256, alto: 36, repetir: "x", sitio: { y: 10, desde: "abajo" },
      pintar(l, azar) {
        for (let x = 10; x < l.ancho; x += 30) nubeEsponjosa(l, x + Math.floor(azar() * 8), 24, 9 + Math.floor(azar() * 4), ["#fff6f0", "#f6e6ea", "#e4d0dc"]);
        rect(l, 0, 26, l.ancho, 10, "#efdfe6");
      }
    }, {
      nombre: "globo-lejos", ancho: 12, alto: 15, repetir: "no", sitio: { x: -18, lado: "centro", y: 24, desde: "arriba" },
      pintar(l) { globo(l, 6, 1, 4, ["#7ad05a", "#4a983a", "#ffe066", "#d8b040"], 0.8); }
    }, {
      nombre: "nubes-lejos", ancho: 128, alto: 28, repetir: "x", sitio: { y: 22, desde: "abajo" },
      pintar(l, azar) {
        for (let x = 4; x < l.ancho; x += 22) nubeEsponjosa(l, x + Math.floor(azar() * 6), 18, 6 + Math.floor(azar() * 3), ["#fbeee8", "#f0dce0", "#e0ccd8"], 0.9);
        rect(l, 0, 20, l.ancho, 8, "#ead8e0", 0.9);
      }
    }, {
      nombre: "arcoiris", ancho: 130, alto: 90, repetir: "no", sitio: { x: -20, lado: "centro", y: 14, desde: "abajo" },
      pintar(l) {
        // Un trozo de un arco muy grande: sale de las nubes por la izquierda y sube hasta salirse por arriba
        const bandas = ["#ff8a8a", "#ffc27a", "#ffe98a", "#9ae29a", "#8ac4ff", "#c2a2ff"];
        for (let y = 0; y < l.alto; y++) {
          for (let x = 0; x < l.ancho; x++) {
            const d = Math.sqrt((x - 140) ** 2 + (y - 124) ** 2);
            const banda = Math.floor((128 - d) / 4);
            if (banda >= 0 && banda < 6) l.poner(x, y, bandas[banda], umbral(x, y) < 0.15 ? 0.4 : 0.55);
          }
        }
      }
    }]
  },

  centro: (() => {
    // Estampado, no una sala: rosa con Poké Balls y cruces, franjas del Centro arriba y abajo,
    // macetas y pociones en las esquinas y, a la derecha del centro (a la izquierda va la foto), el mostrador:
    // Chansey, con su cofia, detrás y en el medio, justo debajo de la Poké Ball grande (2026-12-17, pedido: delante y a
    // un lado no tenía sentido), la máquina que cura a su derecha y un jarrón y el timbre a su izquierda
    const CENTRO = 40;
    const maquinas = Array.from({ length: 8 }, (_, cuadro) => ({
      nombre: `maquina-${cuadro}`, ancho: 40, alto: 16, repetir: "no", recortar: true, sitio: { x: CENTRO + 42, lado: "centro", y: 19, desde: "abajo" },
      pintar(l) { maquinaCuracion(l, 4 - 64, cuadro); }
    }));
    // Chansey se mece un poco; y los corazones que suben cuando la máquina termina
    const COFIA = [
      "....wwwwwww....",
      "..wwwwwrwwwws..",
      ".wwwwwrrrwwwss.",
      ".wwwwwwrwwwwss.",
      "..wwwwwwwwwss..",
      "...ppppppppp..."
    ];
    const chanseys = [0, 1, -1].map((lado, k) => ({
      nombre: `chansey-${k}`, ancho: 58, alto: 52, repetir: "no", sitio: { x: CENTRO, lado: "centro", y: 9, desde: "abajo" }, sinBordar: true,
      pintar(l) {
        bordado(l, (t) => {
          mapa(t, 3, 8, SPRITE_CHANSEY, COLORES_CHANSEY);
          mapa(t, 19, 5, COFIA, { w: "#ffffff", s: "#e6dce8", r: "#ee3a4c", p: "#ee8a98" });
        }, (y) => lado * Math.max(0, 1 - y / 46));
      }
    }));
    const CORAZON = [".aa.aa.", "abaaaaa", "aaaaaaa", ".aaaaa.", "..aaa..", "...a..."];
    const corazones = [0, 1, 2, 3].map((k) => ({
      nombre: `corazones-${k}`, ancho: 60, alto: 44, repetir: "no", recortar: true, sitio: { x: CENTRO + 42, lado: "centro", y: 34, desde: "abajo" },
      pintar(l) {
        if (!k) return;
        for (const [x, y, color] of [[12, 34, "#ff6a8c"], [30, 30, "#ff9ab4"], [46, 36, "#ff6a8c"]]) mapa(l, x - 3, y - (k - 1) * 10 - (x === 30 ? 4 : 0), CORAZON, { a: color, b: "#ffffff" }, k === 3 ? 0.6 : 1);
      }
    }));
    return {
      comentario: "Centro Pokémon: un diseño para la tarjeta: rosa con Poké Balls y cruces, las franjas del Centro arriba y abajo, macetas y pociones en las esquinas, un latido cosido que corre por la pared y, a la derecha del centro, Chansey, con su cofia de enfermera, tras el mostrador, debajo de media Poké Ball grande; a un lado, la máquina que va cargando las seis Poké Balls y las hace brillar, con corazones que suben al curar, y al otro, un jarrón con flores y el timbre",
      tejido: "ochos",
      cielo: "linear-gradient(160deg, #fff3f6, #ffe2ea 55%, #ffd4e0)",
      animacion: [
        { nombre: "late", eje: "x", duracion: 12, pasos: 192, mueve: { latido: [-192, 0] } },
        turnos(8, [
          { capas: maquinas, pasos: CURACION },
          { capas: chanseys, pasos: Array.from({ length: 16 }, (_, i) => [i / 16, [0, 1, 0, 2][i % 4]]) },
          { capas: corazones, pasos: [[0, 0], [0.5, 1], [0.58, 2], [0.66, 3], [0.74, 1], [0.82, 2], [0.9, 3], [0.97, 0]] }
        ])
      ],
      capas: [...corazones, ...maquinas, {
        // Encima de la franja de abajo (no la tapa)
        nombre: "mostrador", ancho: 136, alto: 40, repetir: "no", sitio: { x: CENTRO, lado: "centro", y: 6, desde: "abajo" },
        pintar(l) {
          rect(l, 4, 26, 128, 1, "#ff9aac");
          rect(l, 4, 27, 128, 2, "#ee5a72");
          rect(l, 4, 29, 128, 1, "#c83c56");
          rect(l, 6, 30, 124, 10, "#fbf7fa");
          for (const x of [26, 46, 90, 110]) rect(l, x, 30, 1, 10, "#e6dce4");
          rect(l, 6, 34, 124, 2, "#ee5a72");
          rect(l, 6, 30, 1, 10, "#e6dce4");
          rect(l, 129, 30, 1, 10, "#d8ccd6");
          // El emblema, en el medio
          disco(l, 68, 35, 6, "#c83c56");
          disco(l, 68, 35, 5, "#fffafc");
          rect(l, 67, 31, 3, 9, "#ee5a72");
          rect(l, 64, 34, 9, 3, "#ee5a72");
          // El jarrón con flores y el timbre
          for (const [x0, y0, x1, y1] of [[21, 18, 17, 11], [22, 18, 22, 8], [23, 18, 27, 12]]) for (let k = 0; k <= 10; k++) l.poner(Math.round(x0 + ((x1 - x0) * k) / 10), Math.round(y0 + ((y1 - y0) * k) / 10), "#3f9a52");
          for (const [x, y, color] of [[16, 10, "#ff8ab4"], [22, 6, "#ffffff"], [28, 11, "#ffc23a"]]) {
            for (const [dx, dy] of [[-2, 0], [2, 0], [0, -2], [0, 2], [-1, -1], [1, 1], [-1, 1], [1, -1], [-1, 0], [1, 0], [0, -1], [0, 1]]) l.poner(x + dx, y + dy, color);
            l.poner(x, y, color === "#ffc23a" ? "#c86a1a" : "#ffb43a");
          }
          mapa(l, 18, 18, ["aaaaaaaa", ".abbbbc.", "abbbbbbc", "abwbbbbc", "abbbbbbc", "abbbbbbc", ".abbbbc.", ".cccccc."], { a: "#8ad0f4", b: "#5aaee4", c: "#3a86c0", w: "#ffffff" });
          mapa(l, 33, 21, ["...a...", "..yyy..", ".ywyyo.", "yyyyyoo", "kkkkkkk"], { a: "#8a5a14", y: "#ffd84a", w: "#ffffff", o: "#e0a01e", k: "#7a4a2a" });
        }
      }, ...chanseys, {
        // (sigue por arriba, por debajo de la franja: su costura no se corta ahí)
        nombre: "pokeball", ancho: 56, alto: 36, repetir: "no", sitio: { x: CENTRO, lado: "centro", y: 5, desde: "arriba" }, sigue: ["arriba"],
        pintar(l) {
          const [cx, cy, r] = [28, 10, 24];
          for (let y = -r; y <= r; y++) {
            for (let x = -r; x <= r; x++) {
              const d = Math.sqrt(x * x + y * y);
              if (d > r + 0.3 || cy + y < 0) continue;
              let c = y < 0 ? (x + y < -r * 0.75 ? "#ff94a6" : x > r * 0.45 ? "#d84c62" : "#f06478") : x > r * 0.4 && umbral(cx + x, cy + y) < (x / r - 0.4) * 2 ? "#f6e4ec" : "#fffafc";
              if (d > r - 1.2 || Math.abs(y) <= 2) c = "#b8405a";
              l.poner(cx + x, cy + y, c);
            }
          }
          disco(l, cx, cy, 7, "#b8405a");
          disco(l, cx, cy, 5, "#fffafc");
          disco(l, cx, cy, 3, "#f6e4ec");
          l.poner(cx - 2, cy - 2, "#ffffff");
        }
      },
      ...esquinas(60, 40, (l, azar, abajo) => {
        if (abajo) {
          maceta(l, l.ancho - 12, l.alto - 4);
          pocion(l, l.ancho - 26, l.alto - 4, "#a050d0");
          pocion(l, l.ancho - 33, l.alto - 4, "#3a9ae8");
          return;
        }
        // Un letrero redondo con la cruz
        disco(l, l.ancho - 16, 18, 8, "#c83c56");
        disco(l, l.ancho - 16, 18, 7, "#ee5a72");
        rect(l, l.ancho - 17, 13, 3, 11, "#ffffff");
        rect(l, l.ancho - 21, 17, 11, 3, "#ffffff");
        l.poner(l.ancho - 20, 13, "#ff9aac");
      }), {
        // Colgando de la franja de arriba, de vez en cuando (a distancias distintas): Poké Balls,
        // corazones y cruces
        nombre: "colgantes", ancho: 512, alto: 16, repetir: "x", sitio: { y: 5, desde: "arriba" },
        pintar(l, azar) {
          for (let x = 14 + Math.floor(azar() * 20); x < l.ancho - 10; x += 34 + Math.floor(azar() * 60)) {
            const largo = 2 + Math.floor(azar() * 6);
            for (let y = 0; y < largo; y++) l.poner(x, y, "#d8a0b0");
            const que = Math.floor(azar() * 3);
            if (que === 0) mapa(l, x - 2, largo, [".rrr.", "rrrrr", "kkwkk", "wwwww", ".www."], { r: "#f06478", k: "#b8405a", w: "#ffffff" }, 1);
            else if (que === 1) mapa(l, x - 2, largo, [".a.a.", "aaaaa", "aaaaa", ".aaa.", "..a.."], { a: "#ff7a96" }, 1);
            else mapa(l, x - 2, largo, ["..a..", "..a..", "aaaaa", "..a..", "..a.."], { a: "#ffffff" }, 1);
          }
        }
      }, {
        // Sobre la franja de abajo, de vez en cuando: Poké Balls y pociones
        nombre: "objetos", ancho: 512, alto: 14, repetir: "x", sitio: { y: 5, desde: "abajo" },
        pintar(l, azar) {
          for (let x = 30 + Math.floor(azar() * 30); x < l.ancho - 10; x += 40 + Math.floor(azar() * 70)) {
            if (azar() < 0.5) mapa(l, x - 2, l.alto - 5, [".rrr.", "rrrrr", "kkwkk", "wwwww", ".www."], { r: "#e83848", k: "#3a3040", w: "#ffffff" }, 1);
            else pocion(l, x, l.alto, ["#a050d0", "#3a9ae8", "#ffb030"][Math.floor(azar() * 3)]);
          }
        }
      }, {
        // El latido, cosido en la pared
        nombre: "latido", ancho: 64, alto: 22, repetir: "x", sitio: { y: 32, desde: "abajo" }, sinBordar: true,
        pintar(l) {
          const PUNTOS = [[0, 11], [16, 11], [20, 8], [24, 11], [28, 11], [32, 2], [37, 20], [41, 11], [46, 11], [50, 7], [54, 11], [64, 11]];
          for (let i = 1; i < PUNTOS.length; i++) {
            const [[x0, y0], [x1, y1]] = [PUNTOS[i - 1], PUNTOS[i]];
            const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
            for (let k = 0; k < n; k++) {
              const [x, y] = [Math.round(x0 + ((x1 - x0) * k) / n), Math.round(y0 + ((y1 - y0) * k) / n)];
              for (const [dx, dy] of [[0, 0], [1, 0], [0, 1]]) l.poner(x + dx, y + dy, (x + y) % 5 < 3 ? "#ff7a96" : "#ffb0c2");
            }
          }
        }
      }, {
        // Por el medio, sueltos y medio transparentes: Poké Balls, cruces y corazones más grandes
        nombre: "motivos", ancho: 384, alto: 96, repetir: "xy", sitio: { x: 50, y: 18, desde: "arriba" },
        pintar(l, azar) {
          for (const [x, y, que] of [[30, 20, 0], [120, 60, 1], [210, 14, 2], [300, 52, 0], [350, 86, 1], [80, 84, 2]]) {
            if (que === 0) mapa(l, x, y, ["..rrr..", ".rrrrr.", "rrrrrrr", "kkkwkkk", "wwwwwww", ".wwwww.", "..www.."], { r: "#f06478", k: "#b8405a", w: "#ffffff" }, 0.35);
            else if (que === 1) mapa(l, x, y, ["..w..", "..w..", "wwwww", "..w..", "..w.."], { w: "#ffffff" }, 0.6);
            else mapa(l, x, y, [".aa.aa.", "aaaaaaa", "aaaaaaa", ".aaaaa.", "..aaa..", "...a..."], { a: "#ff8aa4" }, 0.4);
          }
          for (let i = 0; i < 8; i++) l.poner(Math.floor(azar() * l.ancho), Math.floor(azar() * l.alto), "#ffffff", 0.6);
        }
      }, {
        nombre: "franja-arriba", ancho: 16, alto: 6, repetir: "x", sitio: { y: 0, desde: "arriba" },
        pintar(l) { franjaDelCentro(l); }
      }, {
        nombre: "franja-abajo", ancho: 16, alto: 6, repetir: "x", sitio: { y: 0, desde: "abajo" },
        pintar(l) { franjaDelCentro(espejado(l, false, true)); }
      }, {
        nombre: "estampado", ancho: 32, alto: 32, repetir: "xy", sitio: { y: 0, desde: "arriba" },
        pintar(l) {
          mapa(l, 5, 5, [".rrr.", "rrrrr", "kkwkk", "wwwww", ".www."], { r: "#f06478", k: "#b8405a", w: "#ffffff" }, 0.4);
          mapa(l, 20, 20, [".w.", "www", ".w."], { w: "#ffffff" }, 0.7);
          l.poner(21, 6, "#ffffff", 0.5);
          l.poner(6, 22, "#f6a8bc", 0.6);
        }
      }]
    };
  })(),

  // ----- 2026-12-23 -----

  shaymin: (() => {
    const HX = 46;
    const TOPE = 48;
    const shaymins = posturas("shaymin", SPRITE_SHAYMIN, COLORES_SHAYMIN, { x: HX, y: 11, tope: TOPE }, [{}, { ladea: -2 }, { ladea: 2 }, { sube: 4 }, { sube: 6 }]);
    const PETALOS = ["#ff9ac4", "#ffc4dc", "#ffffff", "#ffe07a"];
    const caen = (nombre, n, alto, a) => ({
      nombre, ancho: 128, alto, repetir: "xy", sitio: { y: 0, desde: "arriba" }, sinBordar: true,
      pintar(l, azar) {
        for (let i = 0; i < n; i++) mapa(l, Math.floor(azar() * 128), Math.floor(azar() * alto), [[".aa", "aa."], ["aa", "aa"], ["aa.", ".aa"], ["a", "a", "a"]][i % 4], { a: PETALOS[i % 4] }, a);
      }
    });
    // La mariposa que revolotea por las flores: abre y cierra las alas
    const mariposas = [0, 1].map((k) => ({
      nombre: `mariposa-${k}`, ancho: 512, alto: 34, repetir: "x", sitio: { x: 0, y: 30, desde: "abajo" }, sinBordar: true, apartada: k > 0,
      pintar(l) {
        for (const [x, y, c, d] of [[90, 10, "#7ac8ff", "#3a7ad0"], [330, 20, "#ffd05a", "#e08a2a"]]) {
          mapa(l, x, y, k ? ["..aka..", "..aka..", "..bkb..", "...k..."] : ["aa.k.aa", "aabkbaa", ".abkba.", ".b.k.b."], { a: c, b: d, k: "#3a2a3a" });
        }
      }
    }));
    const viento = turnos(8, [
      { capas: shaymins, pasos: [[0, 0], [0.16, 1], [0.22, 2], [0.28, 1], [0.34, 0], [0.5, 3], [0.525, 4], [0.56, 3], [0.585, 0], [0.62, 3], [0.645, 4], [0.68, 3], [0.705, 0], [0.84, 2], [0.92, 0]] },
      { capas: mariposas, pasos: ciclo(32, 2) }
    ]);
    const sinMariposas = { ...viento.mueve };
    return {
      comentario: "Campo de gracídeas: Shaymin, con su flor, entre un mar de gracídeas rosas, en una loma; se balancea y da saltitos, el viento se lleva los pétalos y dos mariposas van de flor en flor; detrás, colinas de flores en franjas de colores y montañas nevadas al amanecer; ramos de gracídeas grandes en las esquinas",
      tejido: "ochos",
      cielo: "linear-gradient(to bottom, #9adcf0, #d8f2ee 50%, #ffe4ec)",
      animacion: [
        { nombre: "viento", eje: "x", duracion: 40, pasos: 512, mueve: { "petalos-cerca": [512, 0], "petalos-lejos": [256, 0], "mariposa-0": [-512, 0], "mariposa-1": [-512, 0], nubes: [256, 0] } },
        yAdemas(viento, 32, {
          "petalos-cerca": (t) => [0, Math.round(t * 128)],
          "petalos-lejos": (t) => [0, Math.round(t * 96)],
          "mariposa-0": (t) => [0, sinMariposas["mariposa-0"](t)[1] + Math.round(Math.sin(4 * Math.PI * t) * 4)],
          "mariposa-1": (t) => [0, sinMariposas["mariposa-1"](t)[1] + Math.round(Math.sin(4 * Math.PI * t) * 4)]
        })
      ],
      capas: [caen("petalos-cerca", 9, 128, 0.95), {
        // Las hierbas y las gracídeas de delante, que le tapan los pies
        nombre: "delante", ancho: 90, alto: 16, repetir: "no", sitio: { x: HX, lado: "centro", y: 6, desde: "abajo", tope: TOPE }, sinCostura: true,
        pintar(l, azar) {
          for (let x = 24; x < 67; x++) {
            const suelo = 9 + Math.round((Math.abs(x - 45) / 22) ** 2 * 2);
            const h = 2 + Math.floor(azar() * 4);
            for (let k = 0; k < h; k++) l.poner(x, suelo - k, k > h - 2 ? "#c0f090" : k ? "#8cd86c" : "#6cc05a");
          }
          for (const [x, y, r] of [[29, 9, 4], [38, 10, 3], [57, 10, 4], [64, 10, 3]]) gracidea(l, x, y, r, azar());
        }
      }, ...shaymins, ...esquinas(84, 56, (l) => {
        const [w, h] = [l.ancho, l.alto];
        for (const [x, y, largo, ang] of [[w - 26, h, 26, -2.3], [w - 38, h + 2, 22, -2.8], [w - 14, h - 14, 24, -1.9], [w - 48, h + 2, 16, -1.7], [w - 4, h - 22, 20, -1.7]]) hojaAncha(l, x, y, largo, ang, VERDE_HOJA);
        gracidea(l, w - 6, h - 32, 8, 0.4);
        gracidea(l, w - 50, h - 8, 8, 0.2);
        gracidea(l, w - 21, h - 25, 9, 0.9);
        gracidea(l, w - 35, h - 14, 10, 0);
        gracidea(l, w - 12, h - 10, 12, 0.5);
        for (const [x, y] of [[w - 62, h - 5], [w - 46, h - 25]]) gracidea(l, x, y, 4, 0.3);
      }, ["abajo-derecha", "abajo-izquierda"]).map((capa) => ({ ...capa, sinCostura: true })), ...mariposas, {
        // La loma en la que está, con hierba y flores al pie
        nombre: "loma", ancho: 90, alto: 20, repetir: "no", sitio: { x: HX, lado: "centro", y: 0, desde: "abajo", tope: TOPE },
        pintar(l, azar) {
          for (let x = 2; x < 88; x++) {
            const cima = 18 - Math.round(Math.sin(((x - 2) / 86) * Math.PI) ** 0.7 * 13);
            for (let y = cima; y < l.alto; y++) l.poner(x, y, y < cima + 2 ? "#a8e47a" : umbral(x, y) < 0.4 ? "#6cc05a" : "#7ccc62");
          }
          sombraEnSuelo(l, 45, 7, 16, 1, "#2a6a34", 0.4);
          for (const [x, y] of [[14, 14], [26, 10], [66, 10], [76, 14], [40, 14], [54, 15]]) gracidea(l, x, y, 3, azar());
        }
      }, {
        nombre: "flores", ancho: 256, alto: 26, repetir: "x", sitio: { y: 0, desde: "abajo" }, sinCostura: true,
        pintar(l, azar) {
          suelo(l, 5, ["#7ccc62", "#5cb450", "#449a46"], 1);
          for (let x = 0; x < l.ancho; x += 2) { const h = 1 + Math.floor(azar() * 4); for (let k = 0; k < h; k++) l.poner(x, 5 - k, k > h - 2 ? "#a8e47a" : "#7ccc62"); }
          for (let i = 0; i < 46; i++) {
            const y = 4 + Math.floor((i / 46) * 20);
            gracidea(l, Math.floor(azar() * 256), y, y < 9 ? 2 : y < 16 ? 3 : 4, azar());
          }
        }
      }, {
        // Las colinas de lejos, con franjas de flores
        nombre: "colinas", ancho: 256, alto: 30, repetir: "x", sitio: { y: 20, desde: "abajo" },
        pintar(l) {
          const FRANJAS = ["#ffb0d0", "#ff90bc", "#8cd47c", "#ffe08a", "#8cd47c", "#d8b0f4", "#8cd47c"];
          for (let x = 0; x < l.ancho; x++) {
            const cima = Math.round(12 - Math.sin((x * 2 * Math.PI * 2) / 256) * 6 - Math.sin((x * 2 * Math.PI * 3) / 256 + 1) * 3);
            for (let y = cima; y < l.alto; y++) l.poner(x, y, y - cima < 2 ? "#a4e08c" : FRANJAS[Math.floor((y - cima - 2) / 3) % 7]);
          }
        }
      }, {
        nombre: "montanas", ancho: 256, alto: 40, repetir: "x", sitio: { y: 34, desde: "abajo" },
        pintar(l) {
          for (const [cx, media, alto] of [[30, 34, 22], [92, 44, 30], [150, 30, 18], [206, 46, 27]]) {
            for (let x = -media; x <= media; x++) {
              const cima = Math.round(l.alto - alto * (1 - Math.abs(x) / media));
              for (let y = cima; y < l.alto; y++) l.poner(cx + x, y, y < l.alto - alto + 9 + Math.round(Math.sin(x * 1.3) * 2) ? (x < 0 ? "#ffffff" : "#dcecf8") : x < 0 ? "#a8c8e4" : "#8cb0d4");
            }
          }
        }
      }, {
        nombre: "nubes", ancho: 256, alto: 180, repetir: "x", sitio: { y: 2, desde: "arriba" }, contornoClaro: "#b8d4e4",
        pintar(l) { for (const [x, y, r] of [[36, 22, 11], [128, 16, 8], [208, 25, 12], [80, 110, 11], [190, 140, 9]]) nubeEsponjosa(l, x, y, r, ["#ffffff", "#fff4f8", "#f0d8e4"]); }
      }, caen("petalos-lejos", 14, 96, 0.6)]
    };
  })(),

  estadio: (() => {
    const HX = 44;
    // La grada: filas de público, que hace la ola (cuatro dibujos: en cada uno se levanta un trozo) y saca fotos (destellos)
    const ROPA = ["#b8505c", "#b89048", "#4a84b4", "#5a9468", "#a8608e", "#8068b0", "#a4acc8", "#b47048"];
    const PIEL = ["#d8b498", "#c09070", "#8a5c44", "#dcc0a8"];
    const PELO = ["#2a2030", "#5a3c2c", "#b09858", "#3a3a54"];
    const gradas = [0, 1, 2, 3].map((k) => ({
      nombre: `grada-${k}`, ancho: 128, alto: 30, repetir: "x", sitio: { y: 19, desde: "abajo" }, sinBordar: true,
      pintar(l) {
        // (de colores apagados, a la sombra de los focos: si no, el nombre no se leería encima)
        rect(l, 0, 3, 128, 27, "#262b58");
        const azar = azarFijo("grada-estadio");
        for (let fila = 0; fila < 3; fila++) {
          const y0 = 8 + fila * 8;
          for (let i = 0; i < 16; i++) {
            const x = i * 8 + (fila % 2) * 4 + 1;
            const [ropa, piel, pelo] = [ROPA[Math.floor(azar() * 8)], PIEL[Math.floor(azar() * 4)], PELO[Math.floor(azar() * 4)]];
            const enPie = Math.floor(vuelta(x + fila * 6, 128) / 32) === k;
            const y = y0 - (enPie ? 2 : 0);
            rect(l, x + 1, y - 2, 4, 3, piel);
            rect(l, x + 1, y - 3, 4, 2, pelo);
            rect(l, x, y + 1, 6, 5 + (enPie ? 2 : 0), ropa);
            if (enPie) for (const dx of [-1, 6]) { rect(l, x + dx, y - 2, 1, 3, piel); l.poner(x + dx, y + 1, ropa); }
          }
          rect(l, 0, y0 + 5, 128, 1, "#4a5290");
        }
        rect(l, 0, 28, 128, 2, "#c8d0f0");
        for (const [x, y] of [[[14, 9], [90, 21]], [[50, 15], [118, 10]], [[30, 23], [74, 8]], [[104, 23], [60, 16]]][k]) destello(l, x, y, ["#cfe8ff", "#ffffff"], true);
      }
    }));
    // La pantalla gigante: la Poké Ball, «VS» y la estrella, por turnos
    const pantallas = [0, 1, 2].map((k) => ({
      nombre: `pantalla-${k}`, ancho: 66, alto: 40, repetir: "no", sitio: { x: HX, lado: "centro", y: 37, desde: "abajo" }, sinCostura: true,
      pintar(l) {
        rect(l, 12, 30, 4, 10, "#5a6488");
        rect(l, 50, 30, 4, 10, "#5a6488");
        rect(l, 2, 2, 62, 30, "#3a4270");
        rect(l, 2, 2, 62, 1, "#8a94c8");
        rect(l, 4, 4, 58, 26, ["#1a2a6a", "#7a1a3a", "#1a4a5a"][k]);
        for (let y = 4; y < 30; y += 2) rect(l, 4, y, 58, 1, ["#22347e", "#8c2246", "#22586a"][k]);
        if (k === 0) {
          disco(l, 33, 17, 10, "#ffffff");
          for (let y = -10; y < 0; y++) for (let x = -10; x <= 10; x++) if (x * x + y * y <= 106) l.poner(33 + x, 17 + y, "#ff5a5a");
          rect(l, 23, 16, 21, 2, "#1a1a2a");
          disco(l, 33, 17, 3, "#1a1a2a");
          disco(l, 33, 17, 2, "#ffffff");
        } else if (k === 1) {
          mapa(l, 17, 10, ["aa....aa..aaaaaa", "aa....aa.aa....a", "aa....aa.aa.....", "aa....aa.aa.....", ".aa..aa...aaaaa.", ".aa..aa.......aa", ".aa..aa.......aa", "..aaaa........aa", "..aaaa...a....aa", "...aa....aaaaaa."].flatMap((fila) => [fila]), { a: "#ffe04a" });
          for (const x of [39, 47, 55]) disco(l, x, 14, 2, "#ff8a5a");
          for (const x of [39, 47, 55]) disco(l, x, 21, 2, "#5ac8ff");
        } else estrella5Pixel(l, 33, 17, 11, ["#ffd84a", "#fff6b8", "#e0982a"]);
      }
    }));
    const confeti = {
      nombre: "confeti", ancho: 128, alto: 96, repetir: "xy", sitio: { y: 0, desde: "arriba" }, sinBordar: true,
      pintar(l, azar) { for (let i = 0; i < 34; i++) mapa(l, Math.floor(azar() * 128), Math.floor(azar() * 96), [["aa"], ["a", "a"], [".a", "a."]][i % 3], { a: ["#ff7a8a", "#ffe05a", "#7ad8ff", "#a0f08a", "#e0a8ff"][i % 5] }, 0.9); }
    };
    return {
      comentario: "Final de la Liga: el estadio de noche, lleno: el público hace la ola y saca fotos, hay confeti por el aire, la pantalla gigante va pasando la Poké Ball, el «VS» y una estrella, y abajo está el campo de combate, con la Poké Ball pintada en la hierba; torres de focos y banderas en las esquinas",
      tejido: "gofre",
      cielo: "linear-gradient(to bottom, #161a48, #2f3a86 55%, #6a62b8)",
      animacion: turnos(6, [
        { capas: gradas, pasos: ciclo(12, 4) },
        { capas: pantallas, pasos: ciclo(3, 3) }
      ]),
      capas: [confeti, ...esquinas(60, 84, (l) => {
        const [w, h] = [l.ancho, l.alto];
        torreDeFocos(l, w - 14, h, 52);
        for (const [x, color, luz] of [[w - 34, "#f0505a", "#ff9a9a"], [w - 50, "#4a90f0", "#9acbff"]]) {
          rect(l, x, h - 34, 1, 34, "#d8dcec");
          for (let k = 0; k < 13; k++) for (let y = 0; y < 9; y++) l.poner(x + 1 + k, h - 34 + y + Math.round(Math.sin(k / 2.4) * 1.3), k % 7 < 3 ? luz : color);
        }
      }, ["abajo-derecha", "abajo-izquierda"]).map((capa) => ({ ...capa, sinCostura: true })), {
        // El campo: hierba a franjas, las líneas blancas y la Poké Ball del centro, en perspectiva
        nombre: "circulo", ancho: 120, alto: 20, repetir: "no", sitio: { x: HX, lado: "centro", y: 0, desde: "abajo" }, sinBordar: true,
        pintar(l) {
          for (const [rx, ry] of [[52, 8.6], [51, 8], [12, 2.6], [11, 2]]) for (let g = 0; g < 360; g += 0.7) {
            const a = (g * Math.PI) / 180;
            l.poner(Math.round(60 + Math.cos(a) * rx), Math.round(11 + Math.sin(a) * ry), "#ffffff");
          }
          for (let x = 8; x < 112; x++) if (Math.abs(x - 60) > 12) l.poner(x, 11, "#ffffff");
        }
      }, {
        nombre: "campo", ancho: 64, alto: 20, repetir: "x", sitio: { y: 0, desde: "abajo" }, sinBordar: true,
        pintar(l) {
          for (let y = 0; y < 20; y++) for (let x = 0; x < 64; x++) l.poner(x, y, y < 1 ? "#c8f08a" : Math.floor(x / 16) % 2 ? (umbral(x, y) < 0.2 ? "#6ac85a" : "#58b850") : umbral(x, y) < 0.2 ? "#58b850" : "#46a448");
        }
      }, ...gradas, ...pantallas, {
        nombre: "estrellas", ancho: 128, alto: 96, repetir: "xy", sitio: { y: 0, desde: "arriba" }, sinBordar: true,
        pintar(l, azar) { for (let i = 0; i < 26; i++) l.poner(Math.floor(azar() * 128), Math.floor(azar() * 96), i % 3 ? "#c8d0ff" : "#ffffff", 0.6); }
      }]
    };
  })(),

  biblioteca: (() => {
    const HX = 44;
    const MADERA = ["#4a2a1a", "#7a4a2c", "#a86c40"];
    // Tres libros que vuelan, con las tapas de alas, cada uno con su aleteo a medias (quietos)
    const libros = {
      nombre: "voladores", ancho: 512, alto: 34, repetir: "x", sitio: { x: 0, y: 6, desde: "arriba" }, sinCostura: true,
      pintar(l) { libroVolador(l, 40, 14, 0, ["#a83a44", "#ff8a8a"]); libroVolador(l, 210, 10, 1, ["#3a6ab0", "#8ac0ff"]); libroVolador(l, 384, 16, 2, ["#4a8a4c", "#9ae08a"]); }
    };
    const velas = [0, 1].map((k) => aLoAlto({
      nombre: `velas-${k}`, ancho: 192, alto: 120, repetir: "xy", sitio: { x: 10, y: 0, desde: "arriba" }, sinBordar: true,
      pintar(l) { [[16, 26, 7], [58, 14, 6], [96, 34, 8], [134, 16, 6], [172, 30, 7], [40, 88, 7], [84, 100, 6], [150, 84, 8]].forEach(([x, y, alto], i) => bordado(l, (t) => velaFlotante(t, x, y, alto, (k + i) % 2))); }
    }, 3));
    const chispas = [0, 1].map((k) => ({
      nombre: `chispas-${k}`, ancho: 60, alto: 60, repetir: "no", sitio: { x: HX, lado: "centro", y: 16, desde: "abajo", tope: 74 }, sinBordar: true,
      pintar(l) { for (const [x, y, g] of k ? [[12, 14, 1], [46, 8, 0], [30, 2, 1], [52, 24, 1]] : [[18, 6, 0], [40, 14, 1], [8, 26, 1], [50, 12, 0]]) destello(l, x, y, ["#ffe88a", "#ffffff"], g === 1); }
    }));
    return {
      comentario: "Biblioteca encantada: estanterías de madera de suelo a techo, llenas de libros de colores; velas que flotan encendidas, tres libros que vuelan con las tapas de alas y, en el atril de la derecha, el libro grande abierto, que echa chispas; en las esquinas, pilas de libros con un tintero y su pluma, y un globo terráqueo",
      tejido: "espiga",
      cielo: "linear-gradient(to bottom, #3c241c, #4e3022 60%, #5e3c2a)",
      animacion: turnos(6, [
        { capas: velas, pasos: ciclo(24, 2) },
        { capas: chispas, pasos: ciclo(8, 2) }
      ]),
      capas: [...chispas, {
        // El atril con el libro abierto, sobre su tarima
        nombre: "atril", ancho: 64, alto: 50, repetir: "no", sitio: { x: HX, lado: "centro", y: 3, desde: "abajo", tope: 56 }, sinCostura: true,
        pintar(l) {
          const b = l.alto - 2;
          rect(l, 18, b - 4, 28, 5, MADERA[1]);
          rect(l, 18, b - 4, 28, 1, MADERA[2]);
          rect(l, 29, b - 24, 6, 20, MADERA[1]);
          rect(l, 29, b - 24, 2, 20, MADERA[2]);
          rect(l, 26, b - 14, 12, 2, "#e0a83a");
          for (let y = 0; y < 5; y++) rect(l, 12 + y * 2, b - 26 + y, 40 - y * 4, 1, MADERA[y ? 1 : 2]);
          for (const lado of [-1, 1]) for (let i = 0; i < 23; i++) {
            const y = b - 40 - Math.round(Math.sin((i / 23) * Math.PI) * 3.4);
            for (let j = 0; j < 15; j++) l.poner(32 + lado * i, y + j, j > 12 ? "#8a2e6a" : i === 22 ? "#d8c090" : j === 12 ? "#d8c090" : i < 2 ? "#dcc898" : j > 2 && j < 11 && j % 2 && i > 3 && i < 20 && (i * 3 + j) % 11 ? "#b09468" : "#fff6dc");
          }
          rect(l, 32, b - 40, 1, 14, "#b89a6a");
          disco(l, 43, b - 36, 2, "#8a5ad0");
          rect(l, 46, b - 28, 2, 9, "#e84a5a");
        }
      },
      ...esquinas(66, 58, (l) => {
        // La pila de libros, el tintero y la pluma
        const [w, h] = [l.ancho, l.alto];
        [[w - 2, 40, 7, 0], [w - 5, 34, 6, 4], [w - 1, 37, 7, 6], [w - 7, 28, 6, 2]].reduce((y, [x1, ancho, alto, k]) => {
          const [c, luz] = LOMOS[k];
          rect(l, x1 - ancho, y - alto + 1, ancho, alto, c);
          rect(l, x1 - ancho, y - alto + 1, ancho, 1, luz);
          rect(l, x1 - ancho + 3, y - alto + 3, 2, alto - 3, "#ffe0a0");
          rect(l, x1 - 6, y - alto + 2, 5, alto - 2, "#fff0cc");
          return y - alto;
        }, h - 2);
        const y0 = h - 2 - 26;
        mapa(l, w - 28, y0 - 8, ["...kkkk..", "...kkkk..", "..bbbbbb.", ".blbbbbbb", ".blbbbbbb", ".bbbbbbbb", ".bbbbbbbb", "..bbbbbb."], { k: "#c8a04a", b: "#2a3a6a", l: "#8aa0e0" });
        for (let k = 0; k < 17; k++) { const [x, y] = [w - 23 + Math.round(k * 0.5), y0 - 8 - k]; l.poner(x, y, "#c8b898"); if (k > 4) for (let j = 1; j <= 3 - Math.abs(k - 11) * 0.3; j++) { l.poner(x - j, y, "#ffffff"); l.poner(x + j, y, "#d8e0f0"); } }
        // Un pergamino enrollado
        rect(l, w - 62, h - 7, 18, 5, "#f4deae");
        rect(l, w - 62, h - 7, 18, 1, "#fff6dc");
        for (const x of [w - 63, w - 45]) { rect(l, x, h - 8, 2, 7, "#dcb878"); }
        rect(l, w - 54, h - 7, 3, 5, "#d8404a");
      }, ["abajo-izquierda"]).map((capa) => ({ ...capa, sinCostura: true })), ...esquinas(58, 52, (l) => {
        // El globo terráqueo
        const [w, h] = [l.ancho, l.alto];
        const [cx, cy, r] = [w - 24, h - 30, 14];
        for (let a = -0.5; a < 3.7; a += 0.03) for (const d of [2, 3]) l.poner(Math.round(cx + Math.cos(a - 0.35) * (r + d)), Math.round(cy + Math.sin(a - 0.35) * (r + d)), d === 2 ? "#ffd86a" : "#c08a2a");
        for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) {
          const d = Math.hypot(x, y);
          if (d > r + 0.3) continue;
          const tierra = Math.sin(x * 0.42 + 1.2) + Math.cos(y * 0.5 + x * 0.18) > 0.65;
          l.poner(cx + x, cy + y, tierra ? (x + y < -4 ? "#a4dc84" : "#5cae5c") : x + y < -9 ? "#a8e4fa" : x + y > 11 ? "#2f74b4" : "#4a9cdc");
        }
        rect(l, cx - 1, cy + r + 3, 3, 9, "#c08a2a");
        rect(l, cx - 11, h - 4, 23, 3, MADERA[1]);
        rect(l, cx - 11, h - 4, 23, 1, MADERA[2]);
      }, ["abajo-derecha"]), libros, ...velas, {
        nombre: "suelo", ancho: 64, alto: 8, repetir: "x", sitio: { y: 0, desde: "abajo" }, sinCostura: true,
        pintar(l) {
          rect(l, 0, 0, 64, 8, "#9c3444");
          rect(l, 0, 0, 64, 1, "#ffcf6a");
          for (let x = 0; x < 64; x += 8) mapa(l, x + 2, 2, ["..a..", ".aaa.", "aabaa", ".aaa.", "..a.."], { a: "#d8606a", b: "#ffcf6a" });
        }
      }, {
        // Las estanterías: dos baldas distintas que se repiten hacia arriba, con un montante cada 64
        nombre: "estanterias", ancho: 128, alto: 48, repetir: "xy", sitio: { y: 8, desde: "abajo" }, sinCostura: true, sinBordar: true,
        pintar(l, azar) {
          rect(l, 0, 0, 128, 48, "#2c1812");
          for (const base of [20, 44]) {
            for (const x0 of [4, 68]) filaDeLibros(l, azar, x0, x0 + 60, base, 18);
            rect(l, 0, base + 1, 128, 3, MADERA[1]);
            rect(l, 0, base + 1, 128, 1, MADERA[2]);
            rect(l, 0, base + 3, 128, 1, "#1e100c");
          }
          for (const x of [0, 64]) { rect(l, x, 0, 4, 48, MADERA[1]); rect(l, x, 0, 1, 48, MADERA[2]); rect(l, x + 3, 0, 1, 48, MADERA[0]); }
          // En penumbra: si no, con tantos libros no se leería lo de encima
          for (let y = 0; y < 48; y++) for (let x = 0; x < 128; x++) l.poner(x, y, "#2a1620", 0.5);
        }
      }]
    };
  })(),

  farolillos: (() => {
    const HX = 46;
    const suben = (nombre, lista, ancho, alto, a) => ({
      nombre, ancho, alto, repetir: "xy", sitio: { y: 0, desde: "arriba" }, sinBordar: true,
      pintar(l) { for (const [x, y, r] of lista) if (a === 1) bordado({ ...l }, (t) => farolilloVolador(t, x, y, r)); else farolilloVolador(l, x, y, r, a); }
    });
    const brillos = [0, 1, 2].map((k) => ({
      nombre: `brillos-${k}`, ancho: 128, alto: 20, repetir: "x", sitio: { y: 0, desde: "abajo" }, sinBordar: true,
      pintar(l) {
        const azar = azarFijo("brillos-farolillos");
        for (let i = 0; i < 26; i++) { const [x, y, largo] = [Math.floor(azar() * 128), 2 + Math.floor(azar() * 17), 2 + Math.floor(azar() * 5)]; if (i % 3 !== k) rect(l, x, y, largo, 1, i % 2 ? "#ffd07a" : "#ff9a5a", i % 3 === (k + 1) % 3 ? 0.9 : 0.5); }
      }
    }));
    return {
      comentario: "Noche de farolillos: cientos de farolillos de papel suben al cielo desde el lago, unos cerca y otros muy lejos; su luz tiembla en el agua, por donde pasa una barca; a la derecha, una pagoda encendida en su islita con un puente rojo; la luna, montañas en la niebla y ramas de arce y lotos en las esquinas",
      tejido: "lino",
      cielo: "linear-gradient(to bottom, #1c1846, #3c2a6e 45%, #8a4a84 80%, #d87a74)",
      animacion: [
        { nombre: "rio", eje: "x", duracion: 64, pasos: 512, mueve: { barca: [512, 0], "farolillos-lejos": [96, 0] } },
        yAdemas(turnos(24, [{ capas: brillos, pasos: ciclo(48, 3) }]), 144, {
          "farolillos-cerca": (t) => [0, -Math.round(t * 144)],
          "farolillos-lejos": (t) => [0, -Math.round(t * 96)],
          barca: (t) => [0, Math.round(Math.sin(16 * Math.PI * t))]
        })
      ],
      capas: [...esquinas(72, 34, (l, azar) => {
        const w = l.ancho;
        for (let k = 0; k < 58; k++) for (let j = 0; j < (k < 26 ? 3 : 2); j++) l.poner(w - k, 7 + Math.round(Math.sin(k / 11) * 2.4 + k * 0.07) + j, j ? "#3a1e30" : "#5e3448");
        [[w - 6, 3], [w - 16, 13], [w - 24, 2], [w - 34, 13], [w - 42, 4], [w - 52, 13], [w - 10, 21], [w - 60, 7], [w - 2, 14]].forEach(([x, y], i) => hojaArce(l, x - 4, y - 3, [["#f0503a", "#a82a34"], ["#ff8a3a", "#c04a2a"], ["#d8344a", "#8a1e3a"]][i % 3], i % 2 === 0));
      }, ["arriba-derecha", "arriba-izquierda"]).map((capa) => ({ ...capa, sinCostura: true })), ...esquinas(70, 34, (l) => {
        const [w, h] = [l.ancho, l.alto];
        for (const [x, y, r] of [[w - 8, h - 6, 12], [w - 32, h - 3, 9], [w - 54, h - 2, 6]]) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if ((dx / r) ** 2 + (dy / (r * 0.42)) ** 2 <= 1 && !(dy < 0 && Math.abs(dx) < -dy * 0.7)) l.poner(x + dx, y + dy, dy < -r * 0.15 ? "#4a9a7c" : "#2c6a64");
        loto(l, w - 12, h - 13, 8);
        loto(l, w - 34, h - 8, 6);
      }, ["abajo-derecha", "abajo-izquierda"]).map((capa) => ({ ...capa, sinCostura: true })),
      suben("farolillos-cerca", [[30, 20, 6], [108, 72, 5], [178, 34, 6], [60, 110, 5], [218, 112, 6], [142, 130, 4]], 256, 144, 1), {
        nombre: "barca", ancho: 512, alto: 24, repetir: "x", sitio: { x: 60, y: 6, desde: "abajo" }, sinCostura: true,
        pintar(l) {
          for (let y = 0; y < 5; y++) rect(l, 14 + y, 17 + y, 40 - y * 2, 1, y === 0 ? "#b87a4a" : "#6a3a30");
          rect(l, 11, 15, 5, 2, "#b87a4a");
          rect(l, 52, 15, 5, 2, "#b87a4a");
          rect(l, 24, 7, 1, 10, "#4a2a2a"); rect(l, 42, 7, 1, 10, "#4a2a2a");
          for (let y = 0; y < 4; y++) rect(l, 20 + y, 7 - y, 27 - y * 2, 1, "#8a4a3a");
          disco(l, 49, 11, 2, "#ffd87a");
          disco(l, 33, 13, 2, "#ff9a5a");
          l.poner(33, 13, "#fff0b0");
        }
      }, {
        nombre: "isla", ancho: 120, alto: 66, repetir: "no", sitio: { x: HX, lado: "centro", y: 16, desde: "abajo", tope: 74 }, sinCostura: true,
        pintar(l) {
          const b = l.alto - 3;
          for (let x = 34; x < 96; x++) { const alto = Math.round(Math.sin(((x - 34) / 62) * Math.PI) ** 0.6 * 6); rect(l, x, b - alto, 1, alto + 2, x % 5 ? "#3a3a5a" : "#4e5078"); }
          pagoda(l, 62, b - 5, 4);
          for (const [x, r] of [[82, 6], [90, 4], [43, 5]]) { disco(l, x, b - 6 - r, r, "#3a5a5c"); disco(l, x - 1, b - 7 - r, r - 2, "#52807a"); }
          // El puente rojo, en arco
          for (let x = 2; x < 38; x++) {
            const y = b - Math.round(Math.sin(((x - 2) / 36) * Math.PI) * 8);
            rect(l, x, y - 1, 1, 3, "#c83a3a");
            l.poner(x, y - 6, "#ff7a5a");
            if (x % 6 === 2) rect(l, x, y - 7, 1, 7, "#e8503e");
          }
        }
      }, ...brillos, {
        nombre: "lago", ancho: 128, alto: 20, repetir: "x", sitio: { y: 0, desde: "abajo" }, sinCostura: true,
        pintar(l, azar) {
          suelo(l, 1, ["#7a4a80", "#503a78", "#302a60"], 1);
          rect(l, 0, 0, 128, 1, "#ffb08a");
          for (let i = 0; i < 16; i++) rect(l, Math.floor(azar() * 128), 3 + Math.floor(azar() * 15), 5, 1, "#8a6aa0");
        }
      }, {
        nombre: "montanas", ancho: 256, alto: 34, repetir: "x", sitio: { y: 19, desde: "abajo" },
        pintar(l, azar) {
          monte(l, azar, { base: 16, alto: 22, ondas: [[2, 0.5], [5, 0.25]], color: "#8a5890", claro: "#b07aa4" });
          monte(l, azar, { base: 24, alto: 16, ondas: [[3, 0.5], [4, 0.3]], color: "#5e3e78", claro: "#86609a" });
        }
      }, suben("farolillos-lejos", [[8, 10, 2], [34, 40, 2], [58, 22, 3], [84, 60, 2], [20, 74, 3], [70, 84, 2], [48, 58, 2]], 96, 96, 0.7), {
        nombre: "luna", ancho: 50, alto: 50, repetir: "no", sitio: { x: -14, lado: "centro", y: 0, desde: "arriba" }, sinCostura: true,
        pintar(l) { brillo(l, 25, 22, 22, "#fff0d0", 0.6, 0.5); disco(l, 25, 22, 10, "#fff0cc"); disco(l, 24, 21, 8, "#fffbec"); disco(l, 28, 24, 2, "#f0dcb0"); disco(l, 21, 19, 1, "#f0dcb0"); }
      }, {
        nombre: "estrellas", ancho: 96, alto: 96, repetir: "xy", sitio: { y: 0, desde: "arriba" }, sinBordar: true,
        pintar(l, azar) { for (let i = 0; i < 18; i++) l.poner(Math.floor(azar() * 96), Math.floor(azar() * 96), "#e8dcff", 0.55); }
      }]
    };
  })(),

  bambu: (() => {
    const HX = 46;
    const VERDE = ["#3a7a3a", "#5ca84a", "#a8dc74"];
    const VERDE2 = ["#2f6a3e", "#4a944c", "#86c868"];
    return {
      comentario: "Bosque de bambú: cañas de bambú que se pierden en la bruma, un torii rojo a la derecha del centro sobre un jardín de arena rastrillada con sus piedras, una linterna de piedra encendida en una esquina, una fuente de bambú en la otra y ramas de hojas finas por arriba",
      tejido: "canale",
      cielo: "linear-gradient(to bottom, #d8f0c4, #eaf8dc 55%, #f8fbe8)",
      capas: [...esquinas(60, 58, (l) => {
        const [w, h] = [l.ancho, l.alto];
        canaDeBambu({ ...l, poner: (x, y, c, a) => y > 4 && l.poner(x, y, c, a) }, w - 6, 7, 17, 3, VERDE);
        linternaDePiedra(l, w - 25, h - 7);
        for (const [x, r] of [[w - 42, 4], [w - 50, 3], [w - 10, 5]]) { disco(l, x, h - 3, r, "#5a8a4a"); disco(l, x - 1, h - 4, r - 1, "#8ab86a"); }
      }, ["abajo-derecha"]).map((capa) => ({ ...capa, sinCostura: true })), ...esquinas(66, 46, (l) => {
        // La fuente: el caño de bambú que llena la pila de piedra
        const [w, h] = [l.ancho, l.alto];
        for (let y = 0; y < 14; y++) { const m = 15 - Math.round(Math.max(0, y - 6) * 0.5); rect(l, w - 30 - m, h - 17 + y, m * 2, 1, y === 0 ? "#c4d0c0" : y > 9 ? "#6e7a72" : "#96a498"); }
        for (let x = -11; x <= 11; x++) for (let y = 0; y < 4; y++) if ((x / 11.5) ** 2 + ((y - 1.5) / 2.2) ** 2 <= 1) l.poner(w - 30 + x, h - 18 + y, y === 0 ? "#dcf6ff" : "#6ac4e4");
        rect(l, w - 7, h - 38, 5, 38, "#5ca84a"); rect(l, w - 7, h - 38, 1, 38, "#a8dc74"); rect(l, w - 7, h - 22, 5, 1, "#3a7a3a");
        for (let k = 0; k < 25; k++) for (let j = 0; j < 4; j++) l.poner(w - 3 - k, h - 34 + Math.round(k * 0.22) + j, j === 0 ? "#dcec9a" : k % 11 === 5 || j === 3 ? "#8a9a3a" : "#bccc5a");
        for (let y = h - 25; y < h - 16; y++) { l.poner(w - 29, y, "#ffffff"); l.poner(w - 28, y, "#9adcf0"); }
        for (const [x, r] of [[w - 50, 4], [w - 58, 3], [w - 12, 4]]) { disco(l, x, h - 3, r, "#5a8a4a"); disco(l, x - 1, h - 4, r - 1, "#8ab86a"); }
      }, ["abajo-izquierda"]).map((capa) => ({ ...capa, sinCostura: true })), ...esquinas(86, 34, (l) => {
        const w = l.ancho;
        for (let k = 0; k < 66; k++) for (let j = 0; j < 2; j++) l.poner(w - k, 3 + Math.round(k * 0.09 + Math.sin(k / 9)) + j, j ? "#5a7a2a" : "#a8c84a");
        [[w - 8, 3, 1], [w - 20, 4, -1], [w - 34, 5, 1], [w - 44, 6, -1], [w - 60, 8, -1], [w - 4, 8, -1]].forEach(([x, y, lado], i) => hojasDeBambu(l, x, y, lado, i % 2 ? VERDE : VERDE2));
      }, ["arriba-derecha", "arriba-izquierda"]).map((capa) => ({ ...capa, sinCostura: true })), {
        nombre: "torii", ancho: 64, alto: 58, repetir: "no", sitio: { x: HX, lado: "centro", y: 11, desde: "abajo", tope: 62 }, sinCostura: true,
        pintar(l) { torii(l, 32, l.alto - 3, 42); }
      }, {
        // Las piedras del jardín y los círculos que las rodean en la arena
        nombre: "piedras", ancho: 256, alto: 20, repetir: "no", sitio: { x: 0, lado: "centro", y: 0, desde: "abajo" }, sinCostura: true,
        pintar(l) {
          for (const [cx, cy, r] of [[88, 11, 7], [206, 9, 5]]) {
            for (const d of [3, 6, 9]) for (let g = 0; g < 360; g += 2) { const a = (g * Math.PI) / 180; l.poner(Math.round(cx + Math.cos(a) * (r + d) * 1.3), Math.round(cy + Math.sin(a) * (r + d) * 0.52), "#c8b88c", 0.75); }
            for (let y = -r; y <= 3; y++) for (let x = -Math.round(r * 1.3); x <= r * 1.3; x++) if ((x / (r * 1.3)) ** 2 + (y / (y > 0 ? 3.6 : r)) ** 2 <= 1) l.poner(cx + x, cy + y, x + y * 1.4 < -r * 0.6 ? "#b8c4b8" : x > r * 0.5 || y > 1 ? "#66726c" : "#8c998e");
            for (const [dx, dy] of [[-3, -4], [-2, -5], [-4, -3], [0, -5]]) l.poner(cx + dx, cy + dy, "#8ab86a");
          }
        }
      }, {
        nombre: "arena", ancho: 64, alto: 20, repetir: "x", sitio: { y: 0, desde: "abajo" }, sinBordar: true,
        pintar(l) {
          rect(l, 0, 0, 64, 20, "#f0e8c8");
          rect(l, 0, 0, 64, 1, "#8ab86a");
          rect(l, 0, 1, 64, 1, "#5a8a4a");
          for (let y = 4; y < 20; y += 3) for (let x = 0; x < 64; x++) { const o = Math.round(Math.sin((x * 2 * Math.PI) / 32) * 0.8); l.poner(x, y + o, "#d4c69a"); l.poner(x, y + 1 + o, "#fffae4"); }
        }
      }, {
        nombre: "canas", ancho: 192, alto: 88, repetir: "xy", sitio: { y: 0, desde: "arriba" }, sinBordar: true,
        pintar(l) { for (const [x, ancho, tramo, fase, a] of [[12, 6, 22, 4, 0.85], [58, 5, 22, 15, 0.8], [83, 7, 44, 20, 0.85], [128, 5, 22, 9, 0.8], [164, 6, 44, 34, 0.85]]) canaDeBambu(l, x, ancho, tramo, fase, ["#6aa85a", "#8cc474", "#c0e49a"], a); }
      }, {
        nombre: "canas-lejos", ancho: 128, alto: 64, repetir: "xy", sitio: { y: 0, desde: "arriba" }, sinBordar: true,
        pintar(l) { for (const [x, ancho, tramo, fase] of [[4, 3, 16, 2], [22, 4, 32, 12], [37, 3, 16, 9], [52, 4, 32, 25], [70, 3, 16, 5], [88, 4, 32, 18], [104, 3, 16, 13], [118, 3, 32, 6]]) canaDeBambu(l, x, ancho, tramo, fase, ["#a8d096", "#bcdea6", "#d4eebc"], 0.75); }
      }]
    };
  })(),

  relojeria: (() => {
    const HX = 46;
    const LATON = ["#8a5a1e", "#d8a03a", "#ffe08a"];
    const COBRE = ["#7a3a24", "#c86e42", "#f4ac7c"];
    const PLATA = ["#5a6474", "#9aa8b8", "#dce6f0"];
    // Cada grupo de engranajes, en cuatro dibujos: giran un cuarto de diente cada vez
    const giran = (nombre, cuales, ancho, alto, lista) => [0, 1, 2, 3].map((k) => esquinas(ancho, alto, (l) => {
      for (const [dx, dy, r, dientes, color, sentido, fase = 0] of lista) engranaje(l, l.ancho - dx, dy < 0 ? l.alto + dy : dy, r, dientes, sentido * ((k / 4) * 2 * Math.PI) / dientes + fase, color);
    }, cuales).map((capa) => ({ ...capa, nombre: `${capa.nombre}-${nombre}-${k}`, sinCostura: true })));
    const abajo = giran("g", ["abajo-derecha", "abajo-izquierda"], 74, 52, [[14, -13, 17, 14, LATON, 1], [41, -10, 9, 8, COBRE, -1, 0.2], [58, -5, 6, 6, PLATA, 1], [8, -39, 7, 7, PLATA, -1]]);
    const arriba = giran("g", ["arriba-derecha", "arriba-izquierda"], 60, 36, [[8, 6, 13, 11, COBRE, 1], [30, 7, 8, 8, LATON, -1, 0.3], [46, 4, 6, 6, PLATA, 1], [5, 24, 4, 5, LATON, -1]]);
    const relojes = [0, 1, -1].map((lado, k) => ({
      nombre: `reloj-${k}`, ancho: 40, alto: 72, repetir: "no", sitio: { x: HX, lado: "centro", y: 4, desde: "abajo", tope: 74 }, sinCostura: true,
      pintar(l) { relojDePendulo(l, 20, l.alto - 3, lado); }
    }));
    // El segundero de los relojes de la pared: cuatro posturas
    const relojitos = [0, 1, 2, 3].map((k) => aLoAlto({
      nombre: `relojitos-${k}`, ancho: 192, alto: 84, repetir: "xy", sitio: { x: 0, y: 6, desde: "arriba" }, sinCostura: true,
      pintar(l) {
        for (const [x, y, r, aro, cara] of [[66, 24, 9, "#c84a4a", "#fff8e8"], [106, 14, 7, "#3a8aa8", "#fff8e8"], [150, 30, 8, "#d8a03a", "#f0fff4"], [22, 60, 8, "#5a9a5a", "#fff8e8"], [92, 66, 7, "#d8a03a", "#fff8e8"], [160, 70, 7, "#8a5ab0", "#fff8e8"]]) {
          disco(l, x, y, r, aro);
          disco(l, x, y, r - 2, cara);
          for (let h = 0; h < 4; h++) l.poner(Math.round(x + Math.cos((h * Math.PI) / 2) * (r - 3)), Math.round(y + Math.sin((h * Math.PI) / 2) * (r - 3)), "#4a3a2a");
          rayaEntre(l, [x, y], [x - 2, y - 1], "#2a1a1a");
          const a = (k * Math.PI) / 2 + (x % 3) - 1.2;
          rayaEntre(l, [x, y], [Math.round(x + Math.cos(a) * (r - 4)), Math.round(y + Math.sin(a) * (r - 4))], "#d83a3a");
        }
      }
    }, 4));
    return {
      comentario: "Relojería: el taller por dentro: engranajes de latón, cobre y plata que giran engranados en las cuatro esquinas; relojes de pared de colores, cada uno con su segundero en marcha, y, a la derecha del centro, el gran reloj de péndulo, que va de un lado a otro; papel pintado verde con flores y un zócalo de madera",
      tejido: "panal",
      cielo: "linear-gradient(to bottom, #2a5a54, #35706a 60%, #2c5e5a)",
      animacion: turnos(4, [
        { capas: relojes, pasos: [[0, 0], [0.09, 1], [0.41, 0], [0.59, 2], [0.91, 0]] },
        { capas: relojitos, pasos: ciclo(4, 4) },
        ...[0, 1].flatMap((lado) => [{ capas: abajo.map((par) => par[lado]), pasos: ciclo(32, 4) }, { capas: arriba.map((par) => par[lado]), pasos: ciclo(32, 4) }])
      ]),
      capas: [...relojes, ...abajo.flat(), ...arriba.flat(), {
        nombre: "zocalo", ancho: 48, alto: 13, repetir: "x", sitio: { y: 0, desde: "abajo" }, sinCostura: true,
        pintar(l) {
          rect(l, 0, 0, 48, 13, "#7a4428");
          rect(l, 0, 0, 48, 2, "#b8703e");
          rect(l, 0, 2, 48, 1, "#4a2616");
          for (const x of [2, 26]) { rect(l, x, 5, 20, 8, "#8e5232"); rect(l, x, 5, 20, 1, "#5a2e1a"); rect(l, x, 5, 1, 8, "#5a2e1a"); rect(l, x + 19, 6, 1, 7, "#b8703e"); }
        }
      }, ...relojitos, {
        nombre: "papel", ancho: 32, alto: 32, repetir: "xy", sitio: { y: 0, desde: "arriba" }, sinBordar: true,
        pintar(l) {
          for (const [x, y] of [[4, 4], [20, 20]]) mapa(l, x, y, ["...a...", "..aaa..", ".a.a.a.", "aaabaaa", ".a.a.a.", "..aaa..", "...a...", "...a...", ".aaaaa."], { a: "#7ac0a8", b: "#e8d890" }, 0.3);
        }
      }]
    };
  })(),

  togepi: (() => {
    const HX = 46;
    const TOPE = 48;
    // Una capa sin nada, para cuando en un turno no toca ninguna
    const VACIA = { ancho: 1, alto: 1, repetir: "no", sitio: { x: HX, lado: "centro", y: 0, desde: "abajo" }, sinBordar: true, pintar() {} };
    const HUEVOS = [["#fff4dc", "#e0cca4", "#6ac07a"], ["#eaf6ff", "#bcd4ec", "#4a9ae0"], ["#fff0f4", "#ecc4d4", "#f0709c"], ["#fffbe0", "#e8d894", "#f0a030"], ["#f4eeff", "#cfc0ec", "#9a6ad8"]];
    // Togepi, dentro del nido, entre los huevos: se balancea, da saltitos y mira al otro lado
    const togepis = posturas("togepi", SPRITE_TOGEPI, COLORES_TOGEPI, { x: HX, y: 9, tope: TOPE }, [{}, { ladea: -3 }, { ladea: 3 }, { sube: 4 }, { sube: 7 }, { reves: true }]);
    // El huevo de al lado: se tambalea, se agrieta y sale Pichu, con media cáscara de gorro, a dar saltitos con él
    const inquietos = [0, -2, 2, 0].map((ladea, k) => ({
      nombre: `inquieto-${k}`, ancho: 22, alto: 22, repetir: "no", sitio: { x: HX + 21, lado: "centro", y: 9, desde: "abajo", tope: TOPE },
      pintar(l) {
        huevoPokemon(l, 11, l.alto - 4, HUEVOS[1], ladea);
        if (k === 3) { mapa(l, 6, 10, ["a...a....a", ".a.a.a..a.", "..a...aa.."], { a: "#4a6a94" }); for (const [x, y] of [[2, 5], [19, 5], [11, 1]]) mapa(l, x - 1, y - 1, [".a.", "aaa", ".a."], { a: "#ffffff" }); }
        else if (k) for (const [x, y] of k === 1 ? [[2, 5], [3, 3]] : [[19, 5], [18, 3]]) l.poner(x, y, "#ffffff");
      }
    }));
    const pichus = [0, 4, 0].map((sube, k) => ({
      nombre: `pichu-${k}`, ancho: 38, alto: 52, repetir: "no", recortar: true, sitio: { x: HX + 24, lado: "centro", y: 8, desde: "abajo", tope: TOPE }, sinBordar: true, apartada: true,
      pintar(l) {
        const abajo = l.alto - 4 - sube;
        const filas = PICHU[k === 2 ? "salta" : "quieto"];
        bordadoDe(l, filas, COLORES_PICHU, 8, abajo, () => 0);
        // La media cáscara, en la cabeza
        mapa(l, 13, abajo - 31, ["..aaaaa..", ".abbmbba.", "abmmbbbsa", "abbbbmmsa", "aabaabaaa"], { a: "#8aa0c0", b: HUEVOS[1][0], m: HUEVOS[1][2], s: HUEVOS[1][1] });
      }
    }));
    const paja = (l, cx, base, media, alto, caida) => {
      for (let y = 0; y < alto; y++) {
        const m = Math.round(media * Math.sqrt(Math.max(0, 1 - ((y - caida) / (alto - caida + 1)) ** 2 * (y > caida ? 0.75 : 0.2))));
        for (let dx = -m; dx <= m; dx++) l.poner(cx + dx, base - alto + 1 + y, vuelta(dx * 2 + y * 3, 9) < 2 ? "#a8702a" : vuelta(dx - y * 2, 6) < 2 ? "#ffe08a" : vuelta(dx + y * 5, 11) < 2 ? "#c88a34" : "#e4b04e");
      }
    };
    return {
      comentario: "Guardería: en el prado de la guardería, con su valla blanca y su casita, un nido grande de paja; dentro, entre los huevos, Togepi se balancea; el huevo de al lado se tambalea, se agrieta y sale un Pichu con media cáscara en la cabeza, y los dos saltan de alegría; arriba, una guirnalda de estrellas y huevos",
      tejido: "media",
      cielo: "linear-gradient(to bottom, #8fd6f6, #c8eef8 55%, #fff6d8)",
      animacion: [
        { nombre: "viento", eje: "x", duracion: 80, pasos: 512, mueve: { nubes: [-512, 0] } },
        turnos(12, [
          { capas: togepis, pasos: [[0, 0], [0.05, 1], [0.09, 2], [0.13, 1], [0.17, 0], [0.24, 5], [0.4, 0], [0.44, 3], [0.455, 4], [0.475, 3], [0.49, 0], [0.52, 3], [0.535, 4], [0.555, 3], [0.57, 0], [0.62, 1], [0.66, 2], [0.7, 1], [0.74, 0], [0.8, 3], [0.815, 4], [0.835, 3], [0.85, 0]] },
          { capas: [...inquietos, { ...VACIA, nombre: "sin-huevo" }], pasos: [[0, 0], [0.2, 1], [0.22, 2], [0.24, 1], [0.26, 0], [0.32, 1], [0.335, 2], [0.35, 1], [0.365, 2], [0.38, 3], [0.42, 4], [0.97, 0]] },
          { capas: [{ ...VACIA, nombre: "sin-pichu" }, ...pichus], pasos: [[0, 0], [0.42, 2], [0.445, 1], [0.48, 2], [0.505, 1], [0.54, 2], [0.565, 1], [0.6, 3], [0.64, 1], [0.76, 2], [0.785, 1], [0.82, 2], [0.845, 1], [0.97, 0]] }
        ])
      ],
      capas: [{
        // El borde de delante del nido, que les tapa los pies
        nombre: "nido", ancho: 96, alto: 22, repetir: "no", sitio: { x: HX, lado: "centro", y: 0, desde: "abajo", tope: TOPE }, sinCostura: true,
        pintar(l) {
          paja(l, 48, 19, 39, 13, 3);
          for (const [x, y, dx, dy] of [[9, 9, -5, -3], [12, 13, -6, 1], [86, 9, 5, -4], [84, 14, 6, 1], [30, 7, -3, -3], [66, 7, 4, -3]]) rayaEntre(l, [x, y], [x + dx, y + dy], "#e4b04e");
        }
      }, ...togepis, ...inquietos, ...pichus, { ...VACIA, nombre: "sin-huevo" }, { ...VACIA, nombre: "sin-pichu" }, {
        nombre: "huevos", ancho: 90, alto: 30, repetir: "no", sitio: { x: HX, lado: "centro", y: 8, desde: "abajo", tope: TOPE },
        pintar(l) { huevoPokemon(l, 25, 25, HUEVOS[2]); huevoPokemon(l, 14, 27, HUEVOS[3]); huevoPokemon(l, 78, 27, HUEVOS[4]); }
      }, {
        nombre: "nido-detras", ancho: 96, alto: 14, repetir: "no", sitio: { x: HX, lado: "centro", y: 9, desde: "abajo", tope: TOPE }, sinCostura: true,
        pintar(l) { for (let y = 0; y < 9; y++) { const m = Math.round(37 * Math.sqrt(1 - ((y - 9) / 10) ** 2)); for (let dx = -m; dx <= m; dx++) l.poner(48 + dx, 4 + y, vuelta(dx + y * 3, 7) < 3 ? "#8a5a22" : "#b8803a"); } }
      }, {
        // Lo que cuelga por arriba: huevos y estrellas de un cordel
        nombre: "colgantes", ancho: 128, alto: 22, repetir: "x", sitio: { y: 0, desde: "arriba" }, sinCostura: true,
        pintar(l) {
          const cuerda = (x) => 2 + Math.round(Math.abs(Math.sin((x * Math.PI) / 64)) * 4);
          for (let x = 0; x < 128; x++) { l.poner(x, cuerda(x), "#fff8ea"); l.poner(x, cuerda(x) - 1, "#d89a6a"); }
          [[16, 0], [48, 1], [80, 2], [112, 3]].forEach(([x, k], i) => {
            const y = cuerda(x);
            if (i % 2) mapa(l, x - 4, y + 2, ["....y....", "....y....", "...yyy...", "yyyyyyyyy", ".yyyyyyo.", "..yyyyo..", "..yyoyo..", ".yo...oo."], { y: "#ffd84a", o: "#f0a83a" });
            else mapa(l, x - 3, y + 2, ["...a...", "..www..", ".wwwww.", ".wmmww.", "wwmmmws", "wmwwwms", "mmmwmms", ".wwwss.", "..sss.."], { a: "#d89a6a", w: HUEVOS[k][0], s: HUEVOS[k][1], m: HUEVOS[k][2] });
          });
        }
      }, {
        nombre: "hierba", ancho: 256, alto: 22, repetir: "x", sitio: { y: 0, desde: "abajo" }, sinCostura: true,
        pintar(l, azar) {
          suelo(l, 5, ["#9ada6a", "#7cc858", "#62b04c"], 1);
          for (let x = 0; x < l.ancho; x += 3) { const h = 1 + Math.floor(azar() * 3); for (let k = 0; k < h; k++) l.poner(x, 4 - k, "#9ada6a"); }
          for (let i = 0; i < 18; i++) { const [x, y] = [Math.floor(azar() * 256), 8 + Math.floor(azar() * 12)]; mapa(l, x, y, ["a.a", ".a."], { a: i % 2 ? "#b8ec84" : "#4a9a3e" }); }
          for (let i = 0; i < 7; i++) margarita(l, Math.floor(azar() * 256), 10 + Math.floor(azar() * 8));
        }
      }, {
        nombre: "valla", ancho: 32, alto: 18, repetir: "x", sitio: { y: 17, desde: "abajo" }, sinCostura: true,
        pintar(l) {
          for (const y of [6, 12]) { rect(l, 0, y, 32, 2, "#ffffff"); rect(l, 0, y + 2, 32, 1, "#c8d4e4"); }
          for (const x of [3, 11, 19, 27]) { rect(l, x, 3, 4, 15, "#ffffff"); rect(l, x + 3, 4, 1, 14, "#c8d4e4"); rect(l, x + 1, 2, 2, 1, "#ffffff"); }
        }
      }, {
        // La casita de la guardería
        nombre: "casita", ancho: 60, alto: 46, repetir: "no", sitio: { x: 108, lado: "centro", y: 25, desde: "abajo" },
        pintar(l) {
          const b = l.alto - 1;
          rect(l, 12, b - 19, 36, 20, "#fff4dc");
          rect(l, 42, b - 19, 6, 20, "#ecd4ac");
          for (let y = 0; y < 15; y++) { const m = 9 + y; rect(l, 30 - m, b - 34 + y, m * 2, 1, y % 4 === 3 ? "#d85a5a" : "#f47a70"); }
          rect(l, 6, b - 20, 48, 2, "#c84a50");
          rect(l, 40, b - 38, 5, 9, "#c8a08a");
          rect(l, 25, b - 12, 10, 13, "#b87a4a");
          rect(l, 26, b - 11, 8, 12, "#d89a62");
          l.poner(32, b - 5, "#ffe08a");
          for (const x of [15, 38]) { rect(l, x, b - 14, 7, 7, "#ffffff"); rect(l, x + 1, b - 13, 5, 5, "#9ae0f4"); rect(l, x + 3, b - 13, 1, 5, "#ffffff"); }
          disco(l, 30, b - 26, 4, "#fff4dc");
          mapa(l, 28, b - 28, ["..a..", ".aaa.", "aabaa", "aaaaa", ".aaa."], { a: "#6ac07a", b: "#fff4dc" });
        }
      }, {
        nombre: "colinas", ancho: 256, alto: 32, repetir: "x", sitio: { y: 16, desde: "abajo" },
        pintar(l, azar) { monte(l, azar, { base: 24, alto: 18, ondas: [[2, 0.6], [3, 0.25]], color: "#a4e08c", claro: "#c8f0a4" }); }
      }, {
        nombre: "nubes", ancho: 512, alto: 200, repetir: "x", sitio: { y: 4, desde: "arriba" }, contornoClaro: "#a8cce8",
        pintar(l) { for (const [x, y, r] of [[40, 28, 12], [262, 30, 14], [390, 24, 10], [90, 118, 13], [330, 140, 11], [220, 172, 9]]) nubeEsponjosa(l, x, y, r, ["#ffffff", "#f4f9ff", "#d4e6f4"]); }
      }]
    };
  })(),

  weavile: (() => {
    // Weavile deja sus señales en los árboles a zarpazos: con los pies hundidos en la nieve, coge impulso, salta al tronco, lo
    // araña y aterriza; las marcas brillan un momento y la nieve de la rama se cae del golpe
    const HX = 30;
    const TOPE = 60;
    const TRONCO = HX + 42;
    const NIEVE = ["#ffffff", "#dcecfa", "#b8d4f0"];
    const weaviles = dibujosDe("weavile", COLORES_WEAVILE, { x: HX, y: 5, tope: TOPE }, [
      { filas: delReves(WEAVILE.quieto) }, { filas: delReves(WEAVILE.zarpazo), corre: 2 }, { filas: WEAVILE.salta, corre: 7, sube: 7 },
      { filas: WEAVILE.acecha, corre: 14, sube: 8 }, { filas: delReves(WEAVILE.zarpazo), corre: 9, sube: 4 }, { filas: WEAVILE.acecha, corre: 5 }
    ]);
    const tajos = [0, 1, 2].map((k) => ({
      nombre: `tajo-${k}`, ancho: 70, alto: 60, repetir: "no", sitio: { x: TRONCO - 16, lado: "centro", y: 8, desde: "abajo", tope: TOPE + 8 }, sinBordar: true, recortar: true,
      pintar(l) { if (k) tajo(l, k === 1 ? 46 : 52, 28, 20, k === 1 ? 1 : -1); }
    }));
    const marcas = [0, 1, 2].map((k) => ({
      nombre: `marcas-${k}`, ancho: 34, alto: 40, repetir: "no", sitio: { x: TRONCO, lado: "centro", y: 18, desde: "abajo", tope: TOPE }, sinBordar: true, recortar: true,
      pintar(l) {
        if (!k) return marcasDeGarra(l, 12, 14, 13, ["#1c2a4a", "#5a7098"]);
        brillo(l, 17, 20, 16, "#a8f0ff", k === 1 ? 0.9 : 0.5, 0.6);
        marcasDeGarra(l, 12, 14, 13, k === 1 ? ["#9af0ff", "#ffffff"] : ["#5ac0f0", "#c8f8ff"]);
      }
    }));
    // La nieve de la rama: puesta, cayendo y en el suelo
    const rama = [0, 1, 2].map((k) => ({
      nombre: `rama-${k}`, ancho: 76, alto: 60, repetir: "no", sitio: { x: TRONCO - 33, lado: "centro", y: 12, desde: "abajo" }, sinCostura: true, contornoClaro: "#7ab0e0",
      pintar(l) {
        if (k === 0) for (const [x, y, r] of [[21, 21, 3], [30, 19, 4], [40, 19, 4], [50, 21, 3]]) { disco(l, x, y, r, NIEVE[0]); rect(l, x - r, y + 2, r * 2 + 1, 2, NIEVE[1]); }
        else for (const [x, y, r] of k === 1 ? [[22, 24, 3], [31, 30, 3], [40, 24, 2], [48, 33, 3], [27, 38, 1], [44, 42, 1]] : [[21, 44, 2], [30, 50, 2], [41, 46, 1], [50, 52, 2]]) disco(l, x, y, r, NIEVE[r > 2 ? 0 : 1]);
      }
    }));
    const nieva = (nombre, n, alto, tam, a) => ({
      nombre, ancho: 128, alto, repetir: "xy", sitio: { y: 0, desde: "arriba" }, sinBordar: true,
      pintar(l, azar) { for (let i = 0; i < n; i++) copo(l, Math.floor(azar() * 128), Math.floor(azar() * alto), i % 5 === 0 ? tam : tam - 1, a); }
    });
    return {
      comentario: "Garras en la nieve: noche de luna llena en un bosque helado; Weavile, con los pies hundidos en la nieve, mira un tronco, coge impulso, salta y lo araña dos veces: las tres marcas brillan y la nieve de la rama se cae del golpe; por el suelo quedan sus huellas, nieva y la aurora ondea detrás de los pinos",
      tejido: "espiga",
      cielo: "linear-gradient(to bottom, #141c4a, #2a3f86 50%, #5a80bc)",
      animacion: [
        { nombre: "viento", eje: "x", duracion: 32, pasos: 256, mueve: { "nieve-cerca": [-256, 0], "nieve-lejos": [-128, 0], aurora: [256, 0] } },
        yAdemas(turnos(7, [
          { capas: weaviles, pasos: [[0, 0], [0.3, 1], [0.385, 2], [0.415, 3], [0.49, 4], [0.56, 3], [0.64, 5], [0.76, 0]] },
          { capas: tajos, pasos: [[0, 0], [0.42, 1], [0.46, 0], [0.57, 2], [0.61, 0]] },
          { capas: marcas, pasos: [[0, 0], [0.43, 1], [0.54, 2], [0.58, 1], [0.7, 2], [0.8, 0]] },
          { capas: rama, pasos: [[0, 0], [0.44, 1], [0.48, 2], [0.96, 0]] }
        ]), 48, { "nieve-cerca": (t) => [0, Math.round(t * 192)], "nieve-lejos": (t) => [0, Math.round(t * 96)] })
      ],
      capas: [nieva("nieve-cerca", 10, 96, 2, 0.95), ...tajos, {
        // La nieve de delante, que le tapa los pies, y sus huellas
        nombre: "nieve-delante", ancho: 256, alto: 11, repetir: "x", sitio: { y: 0, desde: "abajo" }, sinCostura: true, contornoClaro: "#8ab8e4",
        pintar(l) {
          for (let x = 0; x < 256; x++) {
            const cima = 5 + Math.round(Math.sin((x * 2 * Math.PI * 3) / 256) * 1.2 + Math.sin((x * 2 * Math.PI * 8) / 256) * 0.8);
            for (let y = cima; y < 11; y++) l.poner(x, y, y < cima + 2 ? NIEVE[0] : umbral(x, y) < (y - cima) / 14 ? NIEVE[2] : NIEVE[1]);
          }
          for (let i = 0; i < 9; i++) mapa(l, 20 + i * 14, 8 + (i % 2), ["a.a.", ".aa."], { a: "#8ab0dc" });
        }
      }, ...weaviles, ...marcas, ...rama, {
        // El árbol: el tronco, con señales de otras veces, y la rama que sale hacia la izquierda
        nombre: "tronco", ancho: 90, alto: 260, repetir: "no", sitio: { x: TRONCO - 20, lado: "centro", y: 2, desde: "abajo" }, sinCostura: true,
        pintar(l) {
          const [cx, b] = [65, l.alto - 1];
          for (let y = 0; y < l.alto; y++) {
            const m = 9 + Math.max(0, 9 - y) * 0.7 + Math.sin(y / 9) * 0.7;
            for (let dx = -Math.round(m); dx <= m; dx++) l.poner(cx + dx, b - y, dx < -m * 0.62 ? "#eaf4ff" : dx < -m * 0.35 ? "#6a80a8" : vuelta(dx * 3 + Math.floor(Math.sin(y / 8) * 2), 7) === 0 ? "#26365c" : dx > m * 0.5 ? "#2c3c66" : "#42568a");
          }
          rayaEntre(l, [cx - 6, b - 43], [cx - 34, b - 48], "#42568a", 4);
          rayaEntre(l, [cx - 34, b - 48], [cx - 52, b - 45], "#42568a", 2);
          rayaEntre(l, [cx - 24, b - 46], [cx - 33, b - 38], "#42568a", 2);
          for (const y of [84, 128, 176]) { rayaEntre(l, [cx - 6, b - y], [cx - 40, b - y - 8], "#42568a", 4); for (const dx of [-14, -24, -34]) disco(l, cx + dx, b - y - 6 + Math.round(dx / 12), 4, NIEVE[0]); }
          marcasDeGarra(l, cx - 3, b - 74, 11, ["#1c2a4a", "#5a7098"]);
          marcasDeGarra(l, cx - 3, b - 110, 11, ["#1c2a4a", "#5a7098"]);
        }
      }, {
        nombre: "luna", ancho: 72, alto: 72, repetir: "no", sitio: { x: HX - 14, lado: "centro", y: 14, desde: "abajo", tope: 78 }, sinCostura: true,
        pintar(l) {
          brillo(l, 36, 36, 35, "#dceaff", 0.6, 0.5);
          disco(l, 36, 36, 18, "#e8e8d4");
          disco(l, 35, 35, 16, "#fffdf0");
          for (const [x, y, r] of [[28, 30, 3], [42, 38, 4], [32, 44, 2], [42, 26, 2]]) disco(l, x, y, r, "#e0e0c8");
        }
      }, {
        nombre: "nieve", ancho: 256, alto: 16, repetir: "x", sitio: { y: 2, desde: "abajo" }, sinCostura: true, contornoClaro: "#8ab8e4",
        pintar(l) { for (let x = 0; x < 256; x++) { const cima = 4 + Math.round(Math.sin((x * 2 * Math.PI * 2) / 256 + 1) * 2 + Math.sin((x * 2 * Math.PI * 5) / 256)); for (let y = cima; y < 16; y++) l.poner(x, y, y < cima + 2 ? NIEVE[0] : NIEVE[1]); } }
      }, {
        nombre: "pinos", ancho: 256, alto: 48, repetir: "x", sitio: { y: 11, desde: "abajo" }, sinCostura: true,
        pintar(l, azar) { for (let x = 6; x < 252; x += 20 + Math.floor(azar() * 12)) pino(l, x, 46, 18 + Math.floor(azar() * 18), ["#1e4a6a", "#2f6a88", "#eaf6ff"], 1, true, true); }
      }, {
        nombre: "pinos-lejos", ancho: 256, alto: 40, repetir: "x", sitio: { y: 15, desde: "abajo" },
        pintar(l, azar) { for (let x = 2; x < 254; x += 9 + Math.floor(azar() * 6)) pino(l, x, 38, 16 + Math.floor(azar() * 14), ["#34549a", "#3f62a8", "#6a90cc"], 1, true); }
      }, {
        nombre: "aurora", ancho: 256, alto: 70, repetir: "x", sitio: { y: 0, desde: "arriba" }, sinBordar: true,
        pintar(l, azar) {
          cortina(l, azar, { base: 46, alto: 34, colores: ["#b0ffe8", "#5ae0c0", "#4a9ae0"], a: 0.5 });
          cortina(l, azar, { base: 34, alto: 26, colores: ["#e0c8ff", "#9a7af0", "#5a6ae0"], a: 0.4 });
        }
      }, nieva("nieve-lejos", 22, 96, 1, 0.6)]
    };
  })(),

  ruinas: (() => {
    const HX = 42;
    const PIEDRA = ["#6a4c34", "#a07a50", "#d0a876"];
    const LOSA = 22;
    // Los Unown que flotan delante de la pared: cada uno a su aire
    const LETRAS = [["l", -40, 24], ["o", -19, 30], ["c", 3, 22], ["k", 24, 31], ["e", 46, 24]];
    const unown = LETRAS.map(([letra, x, y]) => ({
      nombre: `unown-${letra}`, ancho: 30, alto: 30, repetir: "no", sitio: { x: HX + x, lado: "centro", y, desde: "abajo", tope: 64 }, sinBordar: true, recortar: true,
      pintar(l) { const filas = UNOWN[letra]; bordadoDe(l, filas, COLORES_UNOWN, 15 - Math.round(filas[0].length / 2), 15 + Math.ceil(filas.length / 2) - 1, () => 0); }
    }));
    // Las inscripciones de la pared, que se van encendiendo
    const encendidas = [0, 1, 2].map((k) => aLoAlto({
      nombre: `encendidas-${k}`, ancho: 176, alto: 88, repetir: "xy", sitio: { y: 14, desde: "arriba" }, sinBordar: true,
      pintar(l) { [[1, 0], [5, 0], [3, 1], [7, 1], [0, 2], [4, 2], [2, 3], [6, 3]].forEach(([i, j], n) => { if (n % 3 === k) mapa(l, i * LOSA + (j % 2) * 11 + 7, j * LOSA + 6, SIGNOS_RUINAS[n % 8], { a: "#b0fff0", b: "#ffffff" }); }); }
    }, 4));
    const flotan = turnos(8, [{ capas: encendidas, pasos: ciclo(6, 3) }]);
    const vaiven = (i) => (t) => Math.round(Math.sin(2 * Math.PI * (t * (i % 2 ? 2 : 1) + i * 0.23)) * 3);
    return {
      comentario: "Ruinas Alfa: la cámara de las ruinas, en penumbra: cinco Unown de letras distintas (L, O, C, K y E) flotan delante de la pared, cada uno a su aire, y las inscripciones de las losas se van encendiendo; columnas rotas en las esquinas y arena por el suelo",
      tejido: "cesta",
      fuerzaTela: 0.6,
      cielo: "linear-gradient(to bottom, #6e5038, #94714a 60%, #b48c5c)",
      animacion: yAdemas(flotan, 32, Object.fromEntries(unown.map(({ nombre }, i) => [nombre, (t) => [0, vaiven(i)(t)]]))),
      capas: [...unown, ...esquinas(66, 52, (l) => {
        const [w, h] = [l.ancho, l.alto];
        columnaRota(l, w - 13, h - 3, 34, PIEDRA);
        columnaRota(l, w - 40, h - 1, 13, PIEDRA);
        for (const [x, y, r] of [[w - 27, h - 2, 3], [w - 55, h - 1, 2]]) { disco(l, x, y, r, PIEDRA[0]); disco(l, x - 1, y - 1, r - 1, PIEDRA[2]); }
      }, ["abajo-derecha", "abajo-izquierda"]).map((capa) => ({ ...capa, sinCostura: true })), {
        nombre: "cornisa", ancho: 128, alto: 32, repetir: "x", sitio: { y: 0, desde: "arriba" }, sinCostura: true,
        pintar(l) {
          for (const [x, largo] of [[18, 12], [101, 15]]) liana(l, x, 9, largo, [["#3a7a44", "#5aa858", "#9ad87a"], ["#2f6a3c", "#4a9a4c", "#86c86e"]]);
          rect(l, 0, 0, 128, 10, PIEDRA[1]);
          rect(l, 0, 0, 128, 1, PIEDRA[2]);
          rect(l, 0, 8, 128, 2, PIEDRA[0]);
          for (let x = 0; x < 128; x += 8) mapa(l, x, 2, ["aaaaaa..", "a....a..", "a.aa.a..", "a..a.aaa"], { a: PIEDRA[0] });
        }
      }, {
        nombre: "arena", ancho: 128, alto: 14, repetir: "x", sitio: { y: 0, desde: "abajo" }, sinCostura: true,
        pintar(l, azar) {
          for (let x = 0; x < 128; x++) { const c = 4 + Math.round(Math.sin((x * Math.PI * 2) / 64) * 1.6 + Math.sin((x * Math.PI * 2) / 32)); for (let y = c; y < 14; y++) l.poner(x, y, y === c ? "#f4dca8" : umbral(x, y) < 0.4 ? "#ccA66c" : "#dab87c"); }
          for (let i = 0; i < 8; i++) rect(l, Math.floor(azar() * 128), 8 + Math.floor(azar() * 5), 3, 1, "#b08a54");
        }
      }, ...encendidas, {
        nombre: "losas", ancho: 176, alto: 88, repetir: "xy", sitio: { y: 14, desde: "arriba" }, sinBordar: true,
        pintar(l) {
          for (let j = 0; j < 4; j++) for (let i = 0; i < 8; i++) {
            const [x, y] = [i * LOSA + (j % 2) * (LOSA / 2), j * LOSA];
            const tono = ["#a47e50", "#9c764a", "#aa8456", "#987246"][(i * 3 + j * 5) % 4];
            rect(l, x, y, LOSA, LOSA, "#74543a");
            rect(l, x + 1, y + 1, LOSA - 2, LOSA - 2, tono);
            rect(l, x + 1, y + 1, LOSA - 2, 1, "#c09a68");
            rect(l, x + 1, y + 1, 1, LOSA - 2, "#c09a68");
          }
          [[1, 0], [5, 0], [3, 1], [7, 1], [0, 2], [4, 2], [2, 3], [6, 3]].forEach(([i, j], n) => mapa(l, i * LOSA + (j % 2) * 11 + 7, j * LOSA + 6, SIGNOS_RUINAS[n % 8], { a: "#6e4e34", b: "#6e4e34" }));
        }
      }]
    };
  })(),

  safari: (() => {
    const HX = 46;
    const HIERBA = ["#6a8a2a", "#92b03a", "#cfe06a"];
    return {
      comentario: "Zona Safari: la sabana con el sol alto: acacias de copa plana, la cabaña de vigilancia con su bandera, una charca con juncos, la valla de madera y hierba alta en las esquinas, con unos ojillos que asoman, el sombrero y los prismáticos",
      tejido: "jaspeado",
      cielo: "linear-gradient(to bottom, #7ccbe8, #c8ecd8 45%, #fdf0b0)",
      capas: [...esquinas(84, 44, (l, azar) => {
        const [w, h] = [l.ancho, l.alto];
        hierbaAlta(l, w - 58, h, 58, 32, azar, HIERBA);
        // Los ojos que asoman
        for (const x of [w - 30, w - 22]) { rect(l, x, h - 17, 4, 4, "#2a3a1a"); rect(l, x + 1, h - 16, 2, 2, "#ffffff"); l.poner(x + 1, h - 15, "#2a3a1a"); }
        hierbaAlta(l, w - 66, h, 66, 17, azar, ["#587822", "#7a9c30", "#b8d058"]);
      }, ["abajo-derecha"]).map((capa) => ({ ...capa, sinCostura: true })), ...esquinas(84, 44, (l, azar) => {
        const [w, h] = [l.ancho, l.alto];
        hierbaAlta(l, w - 34, h, 34, 34, azar, HIERBA);
        // Una piedra con el sombrero y los prismáticos
        roca(l, w - 42, h - 1, 44, 15, ["#8a7a62", "#b4a488", "#d8caac", "#9c8c70"]);
        const s = [w - 54, h - 15];
        for (let y = 0; y < 8; y++) { const m = y < 6 ? 6 + Math.floor(y / 3) : 0; for (let dx = -m; dx <= m; dx++) l.poner(s[0] + dx, s[1] - 9 + y, y > 3 ? "#5a3218" : dx < -2 ? "#d89a52" : "#b87838"); }
        for (let dx = -13; dx <= 13; dx++) for (let y = 0; y < 3; y++) if (Math.abs(dx) < 13 - (y === 1 ? 0 : 2)) l.poner(s[0] + dx, s[1] - 3 + y, y === 0 ? "#d89a52" : y === 1 ? "#b87838" : "#8a5424");
        mapa(l, w - 30, h - 24, ["..kk...kk..", ".kggk.kggk.", ".kkkkkkkkk.", ".kggkkkggk.", "kggggkggggk", "kggggkggggk", "kbbbbkbbbbk", "kblbbkblbbk", ".kkkk.kkkk."], { k: "#2a2e38", g: "#5a6274", b: "#6ab8e8", l: "#ffffff" });
        hierbaAlta(l, w - 20, h, 20, 16, azar, ["#587822", "#7a9c30", "#b8d058"]);
      }, ["abajo-izquierda"]).map((capa) => ({ ...capa, sinCostura: true })), {
        nombre: "cabana", ancho: 60, alto: 64, repetir: "no", sitio: { x: HX, lado: "centro", y: 12, desde: "abajo", tope: 70 },
        pintar(l) { cabanaDelSafari(l, 28, l.alto - 3); }
      }, {
        nombre: "charca", ancho: 100, alto: 16, repetir: "no", sitio: { x: HX + 4, lado: "centro", y: 0, desde: "abajo" }, sinCostura: true,
        pintar(l) {
          for (let y = 0; y < 13; y++) for (let x = 0; x < 100; x++) {
            const d = ((x - 50) / 42) ** 2 + ((y - 7) / 5.4) ** 2;
            if (d < 1) l.poner(x, y, d > 0.8 ? "#b8ecf4" : vuelta(x + y * 7, 19) < 5 && y % 3 === 0 ? "#c8f4fa" : y < 7 ? "#6accdc" : "#48b0cc");
          }
          for (const [x, largo] of [[12, 12], [16, 9], [84, 11], [88, 13]]) { for (let k = 0; k < largo; k++) l.poner(x, 13 - k, "#6a8a2a"); rect(l, x - 1, Math.max(0, 13 - largo), 3, 4, "#8a5424"); }
          for (const [x, y] of [[38, 6], [62, 9]]) { for (let dx = -4; dx <= 4; dx++) for (let dy = -1; dy <= 1; dy++) if (Math.abs(dx) + Math.abs(dy) * 2 < 6 && !(dx > 0 && dy === 0)) l.poner(x + dx, y + dy, "#5cb04a"); }
        }
      }, {
        nombre: "valla", ancho: 48, alto: 16, repetir: "x", sitio: { y: 13, desde: "abajo" }, sinCostura: true, hilo: HILO_OSCURO,
        pintar(l) {
          for (const [y, c] of [[4, 0], [10, 1]]) for (let x = 0; x < 48; x++) { l.poner(x, y + c, "#d09a5c"); l.poner(x, y + 1 + c, "#a8703e"); }
          rect(l, 6, 1, 4, 15, "#b87e46");
          rect(l, 6, 1, 1, 15, "#e0b074");
          rect(l, 30, 1, 4, 15, "#b87e46");
          rect(l, 30, 1, 1, 15, "#e0b074");
        }
      }, {
        nombre: "sabana", ancho: 256, alto: 24, repetir: "x", sitio: { y: 0, desde: "abajo" }, sinCostura: true,
        pintar(l, azar) {
          suelo(l, 5, ["#e4d468", "#ccc454", "#acb048"], 1);
          for (let x = 0; x < 256; x += 2) { const h = 1 + Math.floor(azar() * 4); for (let k = 0; k < h; k++) l.poner(x, 5 - k, k > h - 2 ? "#f4ea94" : "#e4d468"); }
          for (let i = 0; i < 24; i++) mapa(l, Math.floor(azar() * 250), 9 + Math.floor(azar() * 11), ["a.b.a", ".aba.", "..a.."], { a: "#8a9a34", b: "#f4ea94" });
          // Huellas que cruzan
          for (let i = 0; i < 16; i++) mapa(l, i * 16 + 3, 14 + (i % 2) * 3, ["a.a.", ".aa.", ".aa."], { a: "#b8a040" });
        }
      }, {
        nombre: "acacias", ancho: 256, alto: 46, repetir: "x", sitio: { y: 20, desde: "abajo" }, sinCostura: true,
        pintar(l) {
          for (const [x, alto, ancho] of [[34, 26, 34], [96, 18, 22], [158, 30, 40], [226, 21, 26]]) acacia(l, x, 45, alto, ancho, ["#5a8a34", "#7eae44", "#b4d868"]);
        }
      }, {
        nombre: "lomas", ancho: 256, alto: 26, repetir: "x", sitio: { y: 18, desde: "abajo" },
        pintar(l, azar) { monte(l, azar, { base: 18, alto: 14, ondas: [[2, 0.5], [3, 0.3]], color: "#d8d878", claro: "#f0eea0" }); }
      }, {
        nombre: "sol", ancho: 50, alto: 50, repetir: "no", sitio: { x: 4, lado: "centro", y: 0, desde: "arriba" },
        pintar(l) { brillo(l, 25, 20, 24, "#fff8c0", 0.8, 0.6); disco(l, 25, 20, 9, "#ffd84a"); disco(l, 24, 19, 7, "#fff0a0"); }
      }, {
        nombre: "aves", ancho: 256, alto: 170, repetir: "x", sitio: { y: 6, desde: "arriba" }, sinBordar: true,
        pintar(l) { for (const [x, y] of [[60, 14], [72, 9], [84, 15], [196, 6], [208, 11], [120, 90], [134, 84], [40, 140]]) mapa(l, x, y, ["kk...kk", "..k.k..", "...k..."], { k: "#5a7a7a" }, 0.9); }
      }]
    };
  })(),

  naufragio: (() => {
    const HX = 30;
    const TOPE = 66;
    // Los dos Frillish: uno sale por el boquete del casco y otro ronda la cubierta; al nadar, encogen y estiran los velos
    const nada = (nombre, de, colores, x, y) => dibujosDe(nombre, colores, { x: HX + x, y, tope: TOPE }, [{ filas: de.a }, { filas: de.b }, { filas: de.c }, { filas: de.d }]);
    const machos = nada("macho", FRILLISH_MACHO, COLORES_FRILLISH_MACHO, -14, 17);
    const hembras = nada("hembra", FRILLISH_HEMBRA, COLORES_FRILLISH_HEMBRA, 40, 20);
    const algas = [0, 1, 2, 3].flatMap((k) => esquinas(60, 64, (l) => {
      const [w, h] = [l.ancho, l.alto];
      for (const [x, alto, c] of [[w - 8, 54, 0], [w - 17, 40, 1], [w - 27, 48, 0], [w - 38, 26, 1]]) algaLarga(l, x, h, alto, k + x, c ? ["#1f6a5a", "#3f9c7c"] : ["#2a7a50", "#5cc088"]);
    }, ["abajo-derecha", "abajo-izquierda"]).map((capa) => ({ ...capa, nombre: `alga-${capa.sitio.lado}-${k}`, sinCostura: true })));
    const nadan = turnos(8, [
      { capas: machos, pasos: [[0, 0], [0.1, 1], [0.2, 2], [0.3, 3], [0.36, 0], [0.5, 1], [0.6, 2], [0.7, 3], [0.76, 0], [0.88, 1], [0.95, 2]] },
      { capas: hembras, pasos: [[0, 2], [0.08, 3], [0.14, 0], [0.26, 1], [0.36, 2], [0.46, 3], [0.52, 0], [0.64, 1], [0.74, 2], [0.84, 3], [0.9, 0]] },
      { capas: algas.filter((_, i) => i % 2 === 0), pasos: ciclo(8, 4) },
      { capas: algas.filter((_, i) => i % 2 === 1), pasos: ciclo(8, 4, 1) }
    ]);
    const deriva = (capas, amplia, fase) => Object.fromEntries(capas.map(({ nombre }) => [nombre, (t) => [Math.round(Math.sin(2 * Math.PI * (t + fase)) * amplia) - Math.round(Math.sin(2 * Math.PI * fase) * amplia), 0]]));
    const flota = (capas, alto, fase) => Object.fromEntries(capas.map(({ nombre }) => [nombre, (t) => [0, nadan.mueve[nombre](t)[1] + Math.round(Math.sin(2 * Math.PI * (t * 2 + fase)) * alto)]]));
    return {
      comentario: "Barco hundido: el casco de un galeón recostado en el fondo del mar, con las velas hechas jirones, verdín y una luz rara en los ojos de buey; dos Frillish, él azul y ella rosa, lo habitan: uno ronda el boquete del casco y la otra, la cubierta; al nadar encogen y estiran los velos; las algas ondulan y suben burbujas",
      tejido: "canutillo",
      cielo: "linear-gradient(to bottom, #1f7a80, #125060 45%, #0a2c40)",
      animacion: [
        aLoAncho("deriva", 16, 48, { ...deriva(machos, 13, 0), ...deriva(hembras, 11, 0.5) }),
        yAdemas(nadan, 32, { ...flota(machos, 4, 0.1), ...flota(hembras, 3, 0.3), burbujas: (t) => [0, -Math.round(t * 160)] })
      ],
      capas: [...machos, ...hembras, ...algas, {
        nombre: "arena", ancho: 256, alto: 12, repetir: "x", sitio: { y: 0, desde: "abajo" }, sinCostura: true,
        pintar(l, azar) {
          for (let x = 0; x < 256; x++) { const c = 4 + Math.round(Math.sin((x * Math.PI * 2 * 3) / 256) * 1.6 + Math.sin((x * Math.PI * 2 * 7) / 256) * 0.8); for (let y = c; y < 12; y++) l.poner(x, y, y === c ? "#8ac0a8" : umbral(x, y) < 0.4 ? "#3f7a78" : "#4c8c84"); }
          for (let i = 0; i < 10; i++) rect(l, Math.floor(azar() * 256), 7 + Math.floor(azar() * 4), 3, 1, "#2f6468");
        }
      }, {
        nombre: "pecio", ancho: 190, alto: 100, repetir: "no", sitio: { x: HX + 12, lado: "centro", y: 2, desde: "abajo" }, sinCostura: true, hilo: HILO_OSCURO,
        pintar(l, azar) { pecio(l, 95, 64, azar); }
      }, {
        nombre: "burbujas", ancho: 160, alto: 160, repetir: "xy", sitio: { y: 0, desde: "arriba" }, sinBordar: true,
        pintar(l, azar) { for (let i = 0; i < 15; i++) { const [x, y] = [Math.floor(azar() * 160), Math.floor(azar() * 160)]; if (i % 3) l.poner(x, y, "#c8fff0", 0.7); else mapa(l, x, y, [".aa.", "ab.a", "a..a", ".aa."], { a: "#b0f4e8", b: "#ffffff" }, 0.75); } }
      }, {
        nombre: "rayos", ancho: 192, alto: 100, repetir: "x", sitio: { y: 0, desde: "arriba" }, sinBordar: true,
        pintar(l) { for (const [x0, ancho, f] of [[20, 14, 0.24], [66, 8, 0.16], [104, 18, 0.2], [160, 10, 0.16]]) for (let y = 0; y < 100; y++) for (let k = 0; k < ancho + y * 0.12; k++) l.poner(Math.round(x0 + y * 0.3 + k), y, "#a0ffe4", f * (1 - y / 100)); }
      }, {
        nombre: "rocas", ancho: 256, alto: 44, repetir: "x", sitio: { y: 6, desde: "abajo" }, sinBordar: true,
        pintar(l, azar) { monte(l, azar, { base: 34, alto: 26, ondas: [[2, 0.4], [5, 0.25], [7, 0.15]], color: "#17566a", claro: "#1f6a7a" }); }
      }]
    };
  })(),

  pokedex: (() => {
    // Medida para la fila de «Amigos» más pequeña (letra de 12px: 227x50): la lente rodea la foto; la pantalla, ancha, va de las lucecitas (y del
    // nombre, hasta 102) al marcador (desde 182), y los mandos quedan detrás de él, asomando
    const PANTALLA = 31;
    const MANDOS = 87;
    const [VW, VH] = [63, 38];
    // Cada uno: su número, su tipo (la hoja, la gota, la llama) y sus renglones
    const QUIENES = [
      ["bulbasaur", "001", [".....aa", "...aaba", "..abbba", ".abbaba", ".ababba", "aabbaa.", "a.aa..."], [13, 9, 18, 14]],
      ["squirtle", "007", ["...a...", "..aba..", "..aba..", ".abbba.", "abbbcba", "abbcbba", ".aaaaa."], [10, 13, 15, 19]],
      ["charmander", "004", ["..a....", "..aa.a.", ".abaaa.", "aabbaba", "abbcbba", "abcccba", ".aaaaa."], [12, 10, 19, 16]]
    ];
    // (la pantalla mide 49 de alto y lo verde empieza en su fila 5: 0,5 por encima del centro)
    const enPantalla = { ancho: VW, alto: VH, repetir: "no", sitio: { x: PANTALLA, lado: "centro", y: -0.5, desde: "medio" }, sinBordar: true };
    const verde = (l) => { for (let y = 0; y < l.alto; y++) for (let x = 0; x < l.ancho; x++) l.poner(x, y, y % 3 === 0 ? "#a4c85c" : "#b0d268"); };
    const fichas = QUIENES.map(([quien, numero, tipo, rayas], k) => ({
      ...enPantalla, nombre: `ficha-${k}`,
      pintar(l) {
        verde(l);
        const filas = INICIALES_PANTALLA[quien];
        for (let x = 26; x < VW - 1; x++) if (x % 3) l.poner(x, VH - 2, "#7aa850");
        mapa(l, VW - 1 - filas[0].length, VH - 1 - filas.length, filas, COLORES_PANTALLA);
        letritas(l, 2, 2, numero, "#1c3a24");
        mapa(l, 18, 1, ["..aaa..", ".abbba.", "abbbbba", "aaacaaa", "a.....a", ".a...a.", "..aaa.."], { a: "#1c3a24", b: "#5c9048", c: "#dcf09a" });
        rect(l, 2, 10, 22, 1, "#7aa850");
        mapa(l, 2, 13, tipo, { a: "#1c3a24", b: "#5c9048", c: "#dcf09a" });
        rayas.forEach((largo, i) => rect(l, i < 2 ? 11 : 2, 14 + i * 4 + (i > 1 ? 2 : 0), i < 2 ? largo : largo + 2, 2, "#5c9048"));
        rect(l, 2, 32, 11, 2, "#5c9048");
      }
    }));
    // Al pasar de uno a otro, la pantalla parpadea con unas rayas
    const pasa = [0, 1, 2].map((k) => ({
      ...enPantalla, nombre: `pasa-${k}`, recortar: false,
      pintar(l) {
        if (!k) return;
        for (let y = 0; y < l.alto; y++) for (let x = 0; x < l.ancho; x++) {
          const raya = vuelta(y * 3 + (k === 1 ? 0 : 7) + Math.floor(x / 9) * (k === 1 ? 2 : 5), 11);
          l.poner(x, y, raya < 3 ? "#dcf09a" : raya < 5 ? "#7aa850" : "#b8d870");
        }
        rect(l, 0, k === 1 ? 8 : 25, l.ancho, 3, "#f4ffc8");
      }
    }));
    // Las tres lucecitas, encima del nombre, se encienden por turno
    const LUCES = [["#c02030", "#ff6a6a", "#ffd0d0"], ["#c88a14", "#ffd84a", "#fffbd0"], ["#2a7a3c", "#6ae07a", "#dcffd8"]];
    const luces = [0, 1, 2].map((k) => ({
      nombre: `luces-${k}`, ancho: 34, alto: 12, repetir: "no", sitio: { x: -28, lado: "centro", y: 0, desde: "arriba" }, sinCostura: true,
      pintar(l) { LUCES.forEach(([apagada, encendida, luz], i) => { const x = 6 + i * 11; disco(l, x, 5, 3, i === k ? encendida : apagada); l.poner(x - 1, 4, i === k ? "#ffffff" : luz); if (i === k) l.poner(x, 3, "#ffffff"); }); }
    }));
    return {
      comentario: "Pokédex: la carcasa roja de la Pokédex, con su lente azul alrededor de la foto, sus lucecitas, su cruceta y sus botones; en la pantalla, en sus cuatro verdes, como en las primeras, van saliendo las fichas de Bulbasaur, Squirtle y Charmander",
      tejido: "lino",
      cielo: "linear-gradient(to bottom, #f2505a, #dc3444 55%, #c0283a)",
      animacion: turnos(12, [
        { capas: fichas, pasos: [[0, 0], [0.33, 1], [0.665, 2]] },
        { capas: pasa, pasos: [[0, 0], [0.32, 1], [0.33, 2], [0.34, 0], [0.655, 1], [0.665, 2], [0.675, 0], [0.98, 1], [0.99, 2]] },
        { capas: luces, pasos: ciclo(12, 3) }
      ]),
      capas: [...pasa, ...fichas, {
        nombre: "pantalla", ancho: VW + 10, alto: 49, repetir: "no", sitio: { x: PANTALLA, lado: "centro", y: 0, desde: "medio" }, sinCostura: true,
        pintar(l) {
          const [w, h] = [l.ancho, l.alto];
          // El marco, con la esquina de abajo a la izquierda cortada
          for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const e = Math.min(x - 1, w - 2 - x) + Math.min(y - 1, h - 2 - y); if (e < 2 || x - 1 + (h - 2 - y) < 5) continue; l.poner(x, y, y < 3 || x < 3 ? "#ffffff" : y > h - 4 ? "#cdc8d8" : "#ece8f2"); }
          rect(l, 4, 4, VW + 2, VH + 2, "#2a2836");
          verde({ ancho: VW, alto: VH, poner: (x, y, c) => l.poner(x + 5, y + 5, c) });
          rect(l, 8, 45, 3, 2, "#f0404c"); l.poner(8, 45, "#ffc0c0");
          rect(l, 50, 45, 16, 1, "#9a94a8"); rect(l, 50, 47, 16, 1, "#9a94a8");
        }
      }, {
        nombre: "mandos", ancho: 31, alto: 49, repetir: "no", sitio: { x: MANDOS, lado: "centro", y: 0, desde: "medio" }, sinCostura: true,
        pintar(l) {
          const [cx, cy] = [15, 23];
          for (const [x, c, luz, sombra] of [[1, "#4a78e0", "#a8ccff", "#2c4ea8"], [17, "#ffb83a", "#ffe8a0", "#b87414"]]) { rect(l, x, 4, 13, 5, c); rect(l, x, 4, 13, 1, luz); rect(l, x, 8, 13, 1, sombra); }
          rect(l, cx - 4, cy - 11, 9, 23, "#34303f"); rect(l, cx - 11, cy - 4, 23, 9, "#34303f");
          for (const [x, y, w, h] of [[-4, -11, 9, 1], [-11, -4, 7, 1], [5, -4, 7, 1], [-4, -11, 1, 7], [-11, -4, 1, 9]]) rect(l, cx + x, cy + y, w, h, "#8a84a0");
          for (const [x, y, filas] of [[-2, -8, ["..a..", ".aaa.", "aaaaa"]], [-2, 6, ["aaaaa", ".aaa.", "..a.."]], [-8, -2, ["..a", ".aa", "aaa", ".aa", "..a"]], [6, -2, ["a..", "aa.", "aaa", "aa.", "a.."]]]) mapa(l, cx + x, cy + y, filas, { a: "#6a6480" });
          disco(l, cx, cy, 2, "#1e1b27");
          rect(l, 1, 38, 29, 6, "#3aa05c"); rect(l, 1, 38, 29, 1, "#b0f0c0"); rect(l, 1, 43, 29, 1, "#23703c");
        }
      }, ...luces, {
        // La lente, alrededor de la foto: la sigue, y crece y encoge con ella (ver sitioDe)
        nombre: "lente", ancho: 72, alto: 72, repetir: "no", sitio: { foto: 1.42 }, sinCostura: true,
        pintar(l) {
          const [cx, cy] = [35, 35];
          disco(l, cx, cy, 34, "#a8a2b4"); disco(l, cx, cy, 33, "#ffffff"); disco(l, cx, cy, 29, "#1c4690");
          for (let y = -27; y <= 27; y++) for (let x = -27; x <= 27; x++) { const d = Math.hypot(x, y); if (d <= 27) { const u = (x + y) / 54 + umbral(x + 40, y + 40) * 0.3; l.poner(cx + x, cy + y, u < -0.28 ? "#8accff" : u < 0.18 ? "#4a9af0" : "#2f70cc"); } }
          disco(l, cx - 9, cy - 11, 7, "#c4ecff"); disco(l, cx - 11, cy - 13, 4, "#ffffff"); disco(l, cx + 11, cy + 13, 3, "#6ab4f8");
        }
      }, {
        // La tapa: más clara por arriba, hasta la línea que baja en diagonal
        nombre: "tapa", ancho: 1400, alto: 64, repetir: "no", sitio: { x: 18, lado: "centro", y: 0, desde: "arriba" }, sinBordar: true,
        pintar(l) {
          for (let x = 0; x < l.ancho; x++) {
            const baja = Math.round(60 - Math.max(0, Math.min(1, (x - 700 + 112) / 52)) * 48);
            for (let y = 0; y < baja; y++) l.poner(x, y, "#ff7a7e", 0.3);
            l.poner(x, baja, "#8a1628", 0.75); l.poner(x, baja + 1, "#8a1628", 0.4); l.poner(x, baja - 1, "#ffb4b0", 0.7);
          }
        }
      }, {
        nombre: "bisagra", ancho: 24, alto: 5, repetir: "x", sitio: { y: 0, desde: "abajo" }, sinBordar: true,
        pintar(l) { rect(l, 0, 0, 24, 5, "#a01c30"); rect(l, 0, 0, 24, 1, "#7a1224"); rect(l, 0, 1, 24, 1, "#e0505c"); for (const x of [0, 12]) rect(l, x, 1, 1, 4, "#7a1224"); }
      }]
    };
  })(),

  medallas: (() => {
    // El medallero de un Entrenador, abierto en la tarjeta: dos filas de cuatro, una región cada vez, en su orden. Se abre la tapa, las medallas
    // se van poniendo una a una, un destello las recorre y se cierra. Lo de cada región (la tapa, los huecos, el destello) dura 4,5 s y va a lo
    // ancho; cambiar de región, a lo alto, 36 s.
    // Medido para la fila de «Amigos» más pequeña (227x50): caben las dos filas enteras, entre el nombre (hasta 102) y el marcador (desde 182),
    // que solo tapa un poco la última columna
    const HX = 37;
    const [ANCHO, ALTO, PASO, FILA] = [94, 48, 22, 21];
    const caja = { ancho: ANCHO, alto: ALTO, repetir: "no", sitio: { x: HX, lado: "centro", y: 0, desde: "medio" }, sinBordar: true };
    const centro = (i) => [3 + (i % 4) * PASO + 11, 3 + Math.floor(i / 4) * FILA + 10];
    const regiones = RASOS_MEDALLAS.map(([raso, luz], r) => ({
      ...caja, nombre: `region-${r}`,
      pintar(l) {
        for (let y = 3; y < ALTO - 3; y++) for (let x = 3; x < ANCHO - 3; x++) { const f = 0.5 + 0.5 * Math.sin((x * 0.6 + y) / 9); l.poner(x, y, umbral(x, y) < f * 0.45 ? luz : raso); }
        marcoDorado(l, 0, 0, ANCHO, ALTO, 3);
        for (let i = 0; i < 8; i++) {
          const [cx, cy] = centro(i);
          const [filas, colores] = MEDALLAS[r * 8 + i];
          const [x0, y0] = [cx - Math.round(filas[0].length / 2), cy - Math.round(filas.length / 2)];
          filas.forEach((f, y) => [...f].forEach((c, x) => { if (c !== ".") for (const [a, b] of [[1, 1], [0, 1], [1, 0]]) l.poner(x0 + x + a, y0 + y + b, tonoDe(raso, 0.45)); }));
          mapa(l, x0, y0, filas, colores);
        }
      }
    }));
    // Los huecos que faltan por llenar (de la n en adelante), y la estrella de la que se acaba de poner
    const huecos = Array.from({ length: 9 }, (_, n) => ({
      ...caja, nombre: `huecos-${n}`,
      pintar(l) {
        for (let i = n; i < 8; i++) {
          const [cx, cy] = centro(i);
          const [x0, y0] = [cx - 11, cy - 10];
          rect(l, x0, y0, PASO, FILA, "#2a2233");
          disco(l, cx, cy, 8, "#1a1521"); disco(l, cx + 1, cy + 1, 7, "#3a3046"); disco(l, cx, cy, 6, "#221b2b");
          for (const k of [0, PASO - 1]) rect(l, x0 + k, y0, 1, FILA, "#4a3e58");
          for (const k of [0, FILA - 1]) rect(l, x0, y0 + k, PASO, 1, "#4a3e58");
        }
        if (n) {
          const [cx, cy] = centro(n - 1);
          for (let k = -10; k <= 10; k++) { const g = Math.max(0, 2 - Math.floor(Math.abs(k) / 4)); for (let j = -g; j <= g; j++) { l.poner(cx + k, cy + j, Math.abs(j) + Math.abs(k) / 5 < 1.4 ? "#ffffff" : "#fff0a0", 0.95); l.poner(cx + j, cy + k, Math.abs(j) + Math.abs(k) / 5 < 1.4 ? "#ffffff" : "#fff0a0", 0.95); } }
        }
      }
    }));
    const pasaLaLuz = [0, 1, 2, 3, 4].map((k) => ({
      ...caja, nombre: `luz-${k}`,
      pintar(l) { const c = -6 + k * 28; for (let y = 3; y < ALTO - 3; y++) for (let x = 3; x < ANCHO - 3; x++) { const d = x + y * 0.5 - c; if (d > 0 && d < 15) l.poner(x, y, "#ffffff", d < 9 ? 0.5 : 0.28); } }
    }));
    // La tapa: cerrada, a medio abrir y casi abierta (se encoge hacia arriba, donde tiene la bisagra)
    const tapas = [ALTO, 34, 16].map((alto, k) => ({
      ...caja, nombre: `tapa-${k}`,
      pintar(l) {
        const e = alto / ALTO;
        const vista = { ancho: ANCHO, alto: ALTO, poner: (x, y, c, a) => l.poner(x, Math.round(y * e), c, a) };
        for (let y = 0; y < ALTO; y++) for (let x = 0; x < ANCHO; x++) vista.poner(x, y, umbral(x, y) < 0.3 + (y / ALTO) * 0.3 ? "#7a1c30" : "#96283c");
        marcoDorado(vista, 0, 0, ANCHO, ALTO, 3);
        const [cx, cy] = [ANCHO / 2, ALTO / 2];
        disco(vista, cx + 1, cy + 1, 19, "#4c0f1e"); disco(vista, cx, cy, 19, "#8a5a18"); disco(vista, cx, cy, 18, "#ffdc7a");
        for (let y = -16; y <= 16; y++) for (let x = -16; x <= 16; x++) if (Math.hypot(x, y) <= 16) vista.poner(cx + x, cy + y, y < 0 ? "#b8344a" : "#f4e4c0");
        rect(vista, cx - 17, cy - 1, 35, 3, "#ffdc7a"); disco(vista, cx, cy, 6, "#8a5a18"); disco(vista, cx, cy, 5, "#ffdc7a"); disco(vista, cx, cy, 3, "#fff8e0");
        if (k) rect(l, 1, Math.round(alto) - 1, ANCHO - 2, 2, "#5a3a10");
      }
    }));
    const { animacion: abreYCierra, acercan } = turnosALoAncho(4.5, [
      { capas: tapas, pasos: [[0, 0], [0.88, 3], [0.9, 2], [0.92, 1], [0.985, 2]] },
      { capas: huecos, pasos: [[0, 1], [0.05, 2], [0.11, 3], [0.17, 4], [0.23, 5], [0.29, 6], [0.35, 7], [0.41, 8], [0.47, 9], [0.52, 0], [0.92, 1]] },
      { capas: pasaLaLuz, pasos: [[0, 0], [0.62, 1], [0.64, 2], [0.66, 3], [0.68, 4], [0.7, 5], [0.72, 0]] }
    ]);
    // Cada región se cambia con la tapa cerrada (casi al final de cada vuelta)
    const cambian = turnos(36, [{ capas: regiones, pasos: [[0, 0], ...Array.from({ length: 8 }, (_, i) => [(i + 0.96) / 8, (i + 1) % 8])] }]);
    return {
      comentario: "Medallas de gimnasio: el medallero de un Entrenador, sobre terciopelo azul con botones dorados y ramas de laurel: se abre la tapa, las ocho medallas de una región se van poniendo una a una en sus huecos, con un destello, y al cerrarse y volverse a abrir toca la siguiente, de Kanto a Paldea, cada una con el raso de su color",
      tejido: "arroz",
      cielo: "linear-gradient(to bottom, #34489c, #27377e 60%, #1d2a64)",
      animacion: [abreYCierra, { ...cambian, mueve: { ...cambian.mueve, ...acercan } }],
      capas: [...tapas, ...pasaLaLuz, ...huecos, ...regiones, {
        nombre: "cenefa", ancho: 16, alto: 4, repetir: "x", sitio: { y: 0, desde: "arriba" }, sinBordar: true,
        pintar(l) { rect(l, 0, 0, 16, 3, "#d89a30"); rect(l, 0, 0, 16, 1, "#ffe08a"); rect(l, 0, 3, 16, 1, "#141d48"); for (const x of [3, 11]) l.poner(x, 1, "#8a5a18"); }
      }, {
        nombre: "cenefa-abajo", ancho: 16, alto: 4, repetir: "x", sitio: { y: 0, desde: "abajo" }, sinBordar: true,
        pintar(l) { rect(l, 0, 1, 16, 3, "#d89a30"); rect(l, 0, 1, 16, 1, "#ffe08a"); rect(l, 0, 0, 16, 1, "#141d48"); for (const x of [3, 11]) l.poner(x, 2, "#8a5a18"); }
      }, {
        // La sombra de la caja y el laurel, a los lados: del azul del terciopelo, para que el nombre se lea encima
        nombre: "laurel", ancho: 160, alto: 60, repetir: "no", sitio: { x: HX, lado: "centro", y: 0, desde: "medio" }, sinBordar: true,
        pintar(l) {
          rect(l, 80 - ANCHO / 2 + 2, 30 - ALTO / 2 + 2, ANCHO, ALTO, "#101a44", 0.6);
          for (const s of [-1, 1]) for (let k = 0; k < 8; k++) {
            const t = k / 7;
            const [x, y] = [80 + s * (50 + Math.sin(t * Math.PI) * 11), 52 - t * 44];
            const g = -Math.PI / 2 + s * (0.9 - t * 1.5);
            for (const lado of [-1, 1]) hojaAncha(l, Math.round(x), Math.round(y), 10, g + lado * 0.75, ["#1f2c6c", "#3f54ac", "#5a70c8"]);
            l.poner(Math.round(x), Math.round(y), "#1f2c6c");
          }
        }
      }, {
        // El terciopelo, acolchado: rombos con un botón dorado en cada cruce
        nombre: "acolchado", ancho: 28, alto: 28, repetir: "xy", sitio: { y: 6, desde: "arriba" }, sinBordar: true,
        pintar(l) {
          for (let y = 0; y < 28; y++) for (let x = 0; x < 28; x++) {
            const [u, v] = [vuelta(x + y, 28), vuelta(x - y, 28)];
            const d = Math.min(u, 28 - u, v, 28 - v);
            if (d < 1) l.poner(x, y, "#111a48", 0.75); else if (d < 3) l.poner(x, y, "#111a48", 0.35);
            else if ((u < 14 ? u : 28 - u) > 8 && v > 14 && umbral(x, y) < 0.45) l.poner(x, y, "#6a84dc", 0.45);
          }
          for (const [x, y] of [[0, 0], [14, 14]]) for (const [dx, dy, c] of [[0, 0, "#ffe08a"], [1, 0, "#d89a30"], [0, 1, "#d89a30"], [1, 1, "#8a5a18"]]) l.poner(x + dx, y + dy, c);
        }
      }]
    };
  })(),

  vidriera: (() => {
    // Las cuatro ventanas de la leyenda (Raikou, Entei, Ho-Oh y Suicune) caben entre la foto y el marcador de la fila de «Amigos»
    const HX = 38;
    const ORO = [["#fff8d0"], ["#ffe88a", "#ffdc6a"], ["#ffc84a", "#ffb83a", "#ffd45c"], ["#ff9a4a", "#ff8a4c", "#ffaa50"], ["#f4687a", "#ec5a84", "#ff7c74"], ["#c85ab8", "#b04cc0", "#d868a8"], ["#8a58d0", "#7a4cc4"]];
    const BRASA = [["#fff0c0"], ["#ffd884", "#ffca70"], ["#ffa85c", "#ff9a54"], ["#f47a5c", "#ec6a64"], ["#d8547c", "#c84c88"], ["#9a4ca8", "#8a48b0"]];
    const AGUA = [["#f0ffff"], ["#c4f4fa", "#b0ecf8"], ["#8adcf0", "#7cd0ee"], ["#5cb4ec", "#6cbcf0"], ["#5a8ce4", "#6a94ec"], ["#6a6cd8", "#7a70e0"]];
    const RAYO = [["#fffff0"], ["#e8f8c0", "#dcf4b0"], ["#a8e8b0", "#94e0b4"], ["#5cc8bc", "#6cd0c0"], ["#4a9cd0", "#5aa8d8"], ["#6470d0", "#7078d8"]];
    const NOCHE = [["#fff4d8"], ["#f4c8f0", "#eab8f0"], ["#c89cf0", "#b88cec"], ["#8c84ec", "#9a8cf0"], ["#5c94e4", "#6ca0ec"], ["#4c74cc", "#5a80d4"]];
    const ALTO = 136;
    // El muro, con sus columnas; y, encima de las ventanas, un rosetón
    const muro = (l) => { for (let y = 0; y < l.alto; y++) for (let x = 0; x < l.ancho; x++) { const f = Math.floor(y / 9); const j = y % 9 === 0 || vuelta(x + (f % 2) * 9, 18) === 0; l.poner(x, y, j ? "#352a66" : umbral(x, y) < 0.18 ? "#4a3e86" : "#42367a"); } };
    const columna = (l, x, base) => { rect(l, x - 2, base - 60, 5, 64, "#8a78c8"); rect(l, x - 2, base - 60, 1, 64, "#c4b4f4"); rect(l, x + 2, base - 60, 1, 64, "#5c4c98"); for (const y of [base - 38, base + 1]) { rect(l, x - 4, y, 9, 3, "#e8c060"); rect(l, x - 4, y, 9, 1, "#fff0b0"); } };
    // Entre dos ventanas juntas, solo un pilar fino con su capitel dorado
    const capitel = (l, x, base) => { rect(l, x - 1, base - 24, 3, 28, "#a894e4"); rect(l, x - 1, base - 24, 1, 28, "#d8ccff"); for (const y of [base - 26, base + 1]) { rect(l, x - 3, y, 7, 3, "#e8c060"); rect(l, x - 3, y, 7, 1, "#fff0b0"); } };
    const roseton = (l, cx, cy, r, tonos) => {
      for (let y = -r - 2; y <= r + 2; y++) for (let x = -r - 2; x <= r + 2; x++) {
        const d = Math.hypot(x, y);
        if (d > r + 2) continue;
        if (d > r) { l.poner(cx + x, cy + y, d > r + 1 ? "#9a88d8" : "#e8c060"); continue; }
        const aro = Math.min(tonos.length - 1, Math.floor(d / 5));
        const u = ((Math.atan2(y, x) / (2 * Math.PI) + 1) % 1) * 8;
        const i = Math.floor(u);
        const orilla = Math.min(aro ? d - aro * 5 : 9, aro ? (Math.min(u - i, 1 - u + i) / 8) * 2 * Math.PI * d : 9);
        const c = tonos[aro][i % tonos[aro].length];
        l.poner(cx + x, cy + y, orilla < 0.55 ? tonoDe(c, 0.66) : c);
      }
    };
    const SUELO = 9; // lo que se ve de suelo, bajo las ventanas
    return {
      comentario: "Vidriera: el interior de un templo en penumbra, con sus columnas y sus arcos, y en las ventanas, encendidas por el sol, la leyenda de Ciudad Iris: Ho-Oh en la grande, del dorado al violeta, y a los lados los tres a los que devolvió la vida, Raikou y Entei a la izquierda y Suicune a la derecha, cada uno en sus colores; el suelo recoge la luz de los cristales y arden unas velas",
      tejido: "lino",
      cielo: "linear-gradient(to bottom, #3a2f70, #2c2458)",
      capas: [{
        // Los rayos de luz que entran por las ventanas
        nombre: "rayos", ancho: 340, alto: 62, repetir: "no", sitio: { x: HX - 14, lado: "centro", y: 0, desde: "abajo" }, sinBordar: true,
        pintar(l) {
          for (const [cx, m, c] of [[184, 18, "#ffe9a0"], [137, 13, "#ffc090"], [231, 13, "#b0ecff"], [96, 13, "#d0ffd0"]]) for (let y = 14; y < 62; y++) for (let x = -m; x <= m; x++) {
            const xx = Math.round(cx + x * (1 + (y - 14) / 90) - (y - 14) * 0.62);
            if (Math.abs(x) % 7 < 4) l.poner(xx, y, c, 0.2 * ((y - 6) / 56));
          }
        }
      }, ...esquinas(44, 46, (l) => {
        // Un candelabro con tres velas
        const [w, h] = [l.ancho, l.alto];
        brillo(l, w - 16, 17, 14, "#ffd87a", 0.7, 0.5);
        rect(l, w - 17, 20, 3, h - 22, "#e0ac40"); rect(l, w - 17, 20, 1, h - 22, "#fff0b0"); rect(l, w - 22, h - 4, 13, 3, "#e0ac40");
        for (let k = -9; k <= 9; k++) l.poner(w - 16 + k, 24 - Math.round((k / 9) ** 2 * 5), "#e0ac40");
        for (const [x, y] of [[-9, 19], [0, 17], [9, 19]]) { rect(l, w - 17 + x, y - 7, 3, 8, "#fff8e8"); mapa(l, w - 17 + x, y - 12, [".a.", "aba", "aba", ".b."], { a: "#ffa83a", b: "#fff4b0" }); }
      }, ["abajo-izquierda"]).map((capa) => ({ ...capa, sinCostura: true })), {
        nombre: "luces", ancho: 340, alto: SUELO, repetir: "no", sitio: { x: HX - 6, lado: "centro", y: 0, desde: "abajo" }, sinBordar: true,
        pintar(l) {
          for (const [cx, m, tonos] of [[176, 23, ORO], [129, 16, BRASA], [223, 16, AGUA], [88, 16, RAYO]]) for (let y = 1; y < SUELO; y++) for (let x = -m; x <= m; x++) {
            const t = tonos[1 + Math.min(tonos.length - 2, Math.floor(Math.abs(x) / (m / 4)))];
            if (vuelta(x + y, 6) && umbral(x, y) < 0.86) l.poner(cx + x - y, y, t[y % t.length], 0.85);
          }
        }
      }, {
        nombre: "losas", ancho: 32, alto: SUELO, repetir: "x", sitio: { y: 0, desde: "abajo" }, sinBordar: true,
        pintar(l) { for (let y = 0; y < SUELO; y++) for (let x = 0; x < 32; x++) l.poner(x, y, y === 0 ? "#8a78c8" : y === 4 || vuelta(x + (y > 4 ? 8 : 0), 16) === 0 ? "#2c2256" : "#3c3070"); }
      }, {
        // Las ventanas de la leyenda
        nombre: "leyenda", ancho: 224, alto: ALTO, repetir: "no", sitio: { x: HX, lado: "centro", y: SUELO, desde: "abajo" }, sinCostura: true,
        pintar(l) {
          const [cx, b] = [112, l.alto - 4];
          muro(l);
          const VENTANAS = [[-88, RAYO, { filas: RAIKOU.cristal, colores: COLORES_RAIKOU }], [-47, BRASA, { filas: ENTEI.cristal, colores: COLORES_ENTEI }], [47, AGUA, { filas: SUICUNE.cristal, colores: COLORES_SUICUNE }], [88, NOCHE, null]];
          for (const [x] of [[0], ...VENTANAS]) brillo(l, cx + x, b - 26, x ? 30 : 40, x ? "#a88cf0" : "#ffcf8a", 0.8, 0.55);
          for (const [x, tonos, dibujo] of VENTANAS) vidriera(l, cx + x, b, 18, 42, tonos, dibujo ? { ...dibujo, sube: 18, n: 12, paso: 7 } : { sube: 20, paso: 7 });
          vidriera(l, cx, b, 24, 51, ORO, { filas: HO_OH_CRISTAL.cristal, colores: COLORES_HO_OH_CRISTAL, sube: 24, n: 16, paso: 7 });
          for (const x of [-109, -67, -26, 26, 67, 109]) capitel(l, cx + x, b);
          for (const [x] of [[0], ...VENTANAS]) roseton(l, cx + x, b - 88, x ? 14 : 20, x ? NOCHE : ORO);
        }
      }, {
        // Y a los lados, y más arriba, más ventanas
        nombre: "arcada", ancho: 56, alto: ALTO, repetir: "xy", sitio: { x: HX + 28, lado: "centro", y: SUELO, desde: "abajo" }, sinCostura: true,
        pintar(l) { const b = l.alto - 4; muro(l); vidriera(l, 28, b, 21, 45, NOCHE, { sube: 22, paso: 7 }); roseton(l, 28, b - 92, 15, NOCHE); columna(l, 1, b); }
      }]
    };
  })(),

  tiendapoke: (() => {
    const HX = 42;
    const TOPE = 66;
    const [ROJA, AZUL, NEGRA, MORADA] = [["#f0505a", "#ffb0b0", "#c02c3c"], ["#4a8ae8", "#b0d4ff", "#2c5cb0"], ["#4a4658", "#9a96ac", "#2e2a3a"], ["#9a5ad8", "#d8b0ff", "#6a34a4"]];
    const rayasSuper = (l) => (cx, cy) => { for (const s of [-1, 1]) for (let k = 0; k < 3; k++) rect(l, cx + s * (2 + Math.floor(k * 0.7)) - (s < 0 ? 1 : 0), cy - 4 + k, 2, 1, "#f0505a"); };
    const rayasUltra = (l) => (cx, cy) => { for (const s of [-1, 1]) rect(l, cx + s * 3 - (s < 0 ? 1 : 0), cy - 4, 2, 4, "#ffd23a"); };
    // Kecleon atiende: se mece, saca la lengua cuando vende y, a ratos, se camufla (se queda en la raya y poco más)
    const camuflado = (l) => ({ ...l, poner: (x, y, c, a) => l.poner(x, y, c, 1) });
    const kecleones = [KECLEON.quieto, KECLEON.baja, KECLEON.lengua, KECLEON.quieto].map((filas, k) => ({
      nombre: `kecleon-${k}`, ancho: 60, alto: 62, repetir: "no", recortar: true, sitio: { x: HX + 2, lado: "centro", y: 5, desde: "abajo", tope: TOPE }, sinBordar: true, apartada: k > 0,
      pintar(l) {
        if (k < 3) { bordadoDe(camuflado(l), filas, COLORES_KECLEON, Math.round((60 - filas[0].length) / 2), l.alto - 4, () => 0); return; }
        // Camuflado: la silueta a puntos y la raya, entera
        const [x0, y0] = [Math.round((60 - filas[0].length) / 2), l.alto - 3 - filas.length];
        filas.forEach((f, y) => [...f].forEach((c, x) => {
          if (c === ".") return;
          const [r, g, b] = rgb(COLORES_KECLEON[c]);
          if (r > g * 1.3 && b > g) l.poner(x0 + x, y0 + y, COLORES_KECLEON[c]);
          else { const orilla = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, d]) => ((filas[y + d] || "")[x + a] || ".") === "."); if (orilla) l.poner(x0 + x, y0 + y, (x + y) % 3 ? "#5aa878" : "#ffffff", 0.8); else if (umbral(x, y) < 0.13) l.poner(x0 + x, y0 + y, "#8ad0a0", 0.6); }
        }));
      }
    }));
    // Las monedas que saltan de la caja al cobrar
    const monedas = [0, 1, 2, 3].map((k) => ({
      nombre: `monedas-${k}`, ancho: 50, alto: 40, repetir: "no", recortar: true, sitio: { x: HX + 48, lado: "centro", y: 33, desde: "abajo", tope: TOPE + 4 }, sinCostura: true,
      pintar(l) { if (k) for (const [x, y, s] of [[12, 32, 0], [24, 36, 4], [37, 31, 1]]) { const yy = y - k * 7 - s; disco(l, x, yy, 3, "#c8881a"); disco(l, x, yy, 2, "#ffd84a"); if (k !== 2) l.poner(x - 1, yy - 1, "#ffffff"); else rect(l, x, yy - 1, 1, 3, "#c8881a"); } }
    }));
    return {
      comentario: "Tienda Pokémon: la pareja azul del Centro: por dentro, bajo el toldo a rayas, Kecleon atiende tras el mostrador, delante de media Super Ball enorme; en el escaparate del mostrador, una Poké Ball, una Super Ball, una Ultra Ball y una Master Ball; en las baldas, pociones y repelentes; se mece, saca la lengua cuando la caja cobra y saltan las monedas, y a ratos se camufla y solo se le ve la raya",
      tejido: "ochos",
      cielo: "linear-gradient(160deg, #eaf5ff, #d0e6ff 55%, #b8d6fa)",
      animacion: [turnos(12, [
        { capas: kecleones, pasos: [[0, 0], [0.06, 1], [0.12, 0], [0.18, 1], [0.24, 0], [0.3, 2], [0.42, 0], [0.48, 1], [0.54, 0], [0.6, 3], [0.62, 0], [0.64, 3], [0.8, 0], [0.82, 3], [0.84, 0], [0.9, 1], [0.95, 0]] },
        { capas: monedas, pasos: [[0, 0], [0.3, 1], [0.33, 2], [0.36, 3], [0.39, 0]] }
      ])],
      capas: [...monedas, {
        nombre: "mostrador", ancho: 136, alto: 46, repetir: "no", sitio: { x: HX, lado: "centro", y: 0, desde: "abajo", tope: TOPE }, sinCostura: true,
        pintar(l) {
          const h = l.alto;
          rect(l, 3, h - 22, 130, 3, "#ffffff"); rect(l, 3, h - 19, 130, 1, "#7aa4dc");
          rect(l, 6, h - 18, 124, 18, "#4a8ae0"); rect(l, 6, h - 18, 124, 1, "#2c5ca8"); rect(l, 6, h - 3, 124, 3, "#2c5ca8");
          // El escaparate, con las cuatro bolas en sus cojines
          rect(l, 27, h - 17, 82, 14, "#24407c"); rect(l, 28, h - 16, 80, 12, "#cfe6ff");
          for (let k = 0; k < 12; k++) for (const x of [44, 48, 92]) l.poner(x - k, h - 16 + k, "#ffffff");
          [[38, ROJA, null], [58, AZUL, rayasSuper(l)], [78, NEGRA, rayasUltra(l)], [98, MORADA, null]].forEach(([x, c, extra]) => { rect(l, x - 6, h - 6, 13, 2, "#e8606c"); bolaGrande(l, x, h - 11, 5, c, extra); });
          for (const x of [12, 118]) { disco(l, x + 3, h - 11, 5, "#ffffff"); rect(l, x + 1, h - 14, 2, 7, "#4a8ae0"); mapa(l, x + 1, h - 14, ["aaa.", "a..a", "aaa.", "a...", "a...", "a..."], { a: "#4a8ae0" }); }
          // La caja, el cartelito del precio y el timbre
          rect(l, 104, h - 31, 24, 9, "#5a6484"); rect(l, 104, h - 31, 24, 1, "#98a4c8"); rect(l, 108, h - 39, 15, 8, "#48506e"); rect(l, 110, h - 37, 11, 4, "#9af0b0");
          for (let i = 0; i < 4; i++) rect(l, 107 + i * 5, h - 28, 3, 2, i === 3 ? "#ffcf4a" : "#e8ecf8");
          mapa(l, 20, h - 26, ["...a...", "..yyy..", ".ywyyo.", "yyyyyoo"], { a: "#8a5a14", y: "#ffd84a", w: "#ffffff", o: "#e0a01e" });
          rect(l, 5, h - 33, 11, 11, "#ffffff"); rect(l, 5, h - 33, 11, 1, "#ff6a74"); mapa(l, 8, h - 31, [".aaa.", ".a..a", ".aaa.", "aaa..", ".a...", "aaa..", ".a..."], { a: "#e8404c" });
        }
      }, ...kecleones, {
        // Media Super Ball, enorme, detrás de él
        nombre: "superball", ancho: 64, alto: 44, repetir: "no", sitio: { x: HX, lado: "centro", y: 8, desde: "arriba" }, sigue: ["arriba"], sinCostura: true,
        pintar(l) {
          const [cx, cy, r] = [32, 12, 27];
          for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) {
            const d = Math.hypot(x, y);
            if (d > r + 0.3 || cy + y < 0) continue;
            let c = y < 0 ? (Math.abs(Math.abs(x) - 15) < 4 ? "#f4707a" : "#6aa8f4") : x > r * 0.4 && umbral(cx + x, cy + y) < (x / r - 0.4) * 2 ? "#dce8fa" : "#ffffff";
            if (d > r - 1.2 || Math.abs(y) <= 1) c = "#3a68b8";
            l.poner(cx + x, cy + y, c);
          }
        }
      }, {
        // Las baldas, a los lados, con poca cosa en cada una
        nombre: "baldas", ancho: 196, alto: 40, repetir: "no", sitio: { x: HX, lado: "centro", y: 26, desde: "abajo", tope: TOPE }, sinCostura: true,
        pintar(l) {
          for (const x of [14, 140]) { rect(l, x, 34, 42, 3, "#ffffff"); rect(l, x, 37, 42, 1, "#7aa4dc"); }
          genero(l, 23, 33, "rosa"); genero(l, 35, 33, "azul"); genero(l, 47, 33, "amarilla");
          genero(l, 150, 33, "repelente"); genero(l, 162, 33, "verde"); genero(l, 173, 33, "repelente");
        }
      }, ...esquinas(34, 44, (l) => {
        const [cx, b] = [l.ancho - 14, l.alto - 2];
        for (const [g, largo] of [[-2.6, 17], [-0.5, 17], [-2.1, 24], [-1.05, 24], [-1.57, 28]]) hojaAncha(l, cx, b - 10, largo, g, ["#2f8a5a", "#4ab070", "#9ae0a0"]);
        for (let y = 0; y < 12; y++) { const m = 8 - Math.floor(y / 4); rect(l, cx - m, b - 11 + y, m * 2 + 1, 1, y < 3 ? "#ff8a7a" : "#e8605a"); }
      }, ["abajo-derecha", "abajo-izquierda"]).map((capa) => ({ ...capa, sinCostura: true })), {
        nombre: "toldo", ancho: 24, alto: 14, repetir: "x", sitio: { y: 0, desde: "arriba" }, sinCostura: true,
        pintar(l) {
          for (let x = 0; x < 24; x++) {
            const u = (x % 12) / 12;
            const hondo = 6 + Math.round(Math.sin(u * Math.PI) * 4);
            for (let y = 0; y < hondo; y++) l.poner(x, y, y < 2 ? "#2c5ca8" : x < 12 ? (u < 0.25 ? "#6aa8f0" : u > 0.8 ? "#3468b8" : "#4a8ae0") : u > 0.8 ? "#cfdff4" : "#ffffff");
          }
        }
      }, {
        nombre: "suelo", ancho: 32, alto: 8, repetir: "x", sitio: { y: 0, desde: "abajo" }, sinBordar: true,
        pintar(l) { rect(l, 0, 0, 32, 1, "#6a94cc"); for (let y = 1; y < 8; y++) for (let x = 0; x < 32; x++) l.poner(x, y, (Math.floor((x + y) / 8) + Math.floor(y / 4)) % 2 ? "#e4f0ff" : "#c0d8f4"); }
      }, {
        nombre: "estampado", ancho: 40, alto: 40, repetir: "xy", sitio: { y: 0, desde: "arriba" }, sinBordar: true,
        pintar(l) {
          mapa(l, 6, 8, [".rrr.", "rrrrr", "kkwkk", "wwwww", ".www."], { r: "#6aa8f0", k: "#5a88d0", w: "#ffffff" }, 0.5);
          mapa(l, 26, 28, [".w.", "www", ".w."], { w: "#ffffff" }, 0.8);
        }
      }]
    };
  })(),

  whimsicott: (() => {
    // Una corriente de aire cruza la tarjeta, ondulando. Whimsicott flota en ella, bien alto, y se mece de lado a lado, ladeándose como una pluma;
    // los Cottonee pasan llevados por el viento, dando tumbos. Todo lo que va a lo ancho, en una animación, y todo lo que sube y baja o cambia de
    // dibujo, en otra: dos sobre el mismo eje no pueden ser (el navegador solo hace caso a la última)
    const HX = 46;
    const TOPE = 67;
    const DUR = 14; // dos vueltas del dibujo de la corriente
    const ALTURA = 39; // por dónde va, desde abajo
    const lado = (t) => Math.sin(4 * Math.PI * t); // de -1 a 1, dos vaivenes por vuelta
    const ladeado = (grados, filas = WHIMSICOTT.frente) => girado(filas, grados);
    const whimsicotts = [ladeado(-11), ladeado(-5), WHIMSICOTT.frente, ladeado(5), ladeado(11), WHIMSICOTT.brinca].map((filas, k) => ({
      nombre: `whimsicott-${k}`, ancho: 60, alto: 60, repetir: "no", recortar: true, sitio: { x: HX, lado: "centro", y: ALTURA - 30, desde: "abajo", tope: TOPE }, sinBordar: true, apartada: k > 0,
      pintar(l) { bordadoDe(l, filas, COLORES_WHIMSICOTT, 30 - Math.round(filas[0].length / 2), 30 + Math.round(filas.length / 2), () => 0); }
    }));
    const COTTONEE_OJOS = COTTONEE.vuela.map((f, y) => (y < 8 || y > 10 ? f : [...f].map((c, x) => ([9, 10, 16, 17].includes(x) ? "o" : c)).join("")));
    const cottonee = (nombre, x, y) => [-24, 0, 24].map((grados, k) => ({
      nombre: `${nombre}-${k}`, ancho: 512, alto: 40, repetir: "x", sitio: { x, lado: "centro", y, desde: "abajo", tope: TOPE }, sinBordar: true, apartada: k > 0,
      pintar(l) { const filas = girado(COTTONEE_OJOS, grados); bordadoDe(l, filas, { ...COLORES_COTTONEE, o: "#f08a1e" }, 256 - Math.round(filas[0].length / 2), 20 + Math.round(filas.length / 2), () => 0); }
    }));
    const [uno, otro] = [cottonee("cottonee-a", -40, 25), cottonee("cottonee-b", 210, 12)];
    const MOLINOS = [[HX + 92, 30, 13, 9], [HX - 52, 20, 9, 13], [HX + 134, 18, 8, 12], [HX - 150, 26, 11, 10]];
    const giran = [0, 1, 2, 3, 4, 5].map((k) => ({
      nombre: `aspas-${k}`, ancho: 330, alto: 60, repetir: "no", sitio: { x: 0, lado: "centro", y: 0, desde: "abajo" }, sinCostura: true, recortar: true, contornoClaro: "#8a9cc0",
      pintar(l) { MOLINOS.forEach(([x, alto, r, y], i) => molinillo(l, 165 + x, 59 - y, alto, 0.3 * i + (k * Math.PI) / 12, r, true)); }
    }));
    // El campo de algodón, que el viento tumba por olas
    const campos = [0, 1, 2].map((k) => ({
      nombre: `campo-${k}`, ancho: 192, alto: 16, repetir: "x", sitio: { y: 0, desde: "abajo" }, sinCostura: true,
      pintar(l) {
        const azar = azarFijo("campo-de-algodon");
        suelo(l, 8, ["#a8cc6c", "#8cb858", "#70a04a"], 1);
        for (let x = 0; x < 192; x += 2) {
          const h = 2 + Math.floor(azar() * 4);
          const tumba = 1 + Math.round((1 + Math.sin((x / 96 - k / 3) * 2 * Math.PI)) * 1.5);
          for (let j = 0; j < h; j++) l.poner(x + Math.round((j / h) ** 1.6 * tumba), 8 - j, j > h - 3 ? "#e0ec9c" : "#a8cc6c");
          if (x % 14 === 0) { const [xx, yy] = [x + tumba + 1, 8 - h]; mapa(l, xx, yy - 1, [".w.", "wws", ".s."], { w: "#ffffff", s: "#d8d4e8" }); }
        }
        for (let i = 0; i < 14; i++) mapa(l, Math.floor(azar() * 188), 11 + Math.floor(azar() * 3), [".w.", "wws"], { w: "#ffffff", s: "#c8d0c0" });
      }
    }));
    // Se ladea hacia donde va: más cuanto más deprisa
    const N = 56;
    const posturaEn = (t) => { const v = Math.cos(4 * Math.PI * t); return t > 0.5 && t < 0.58 ? 5 : v > 0.7 ? 4 : v > 0.25 ? 3 : v > -0.25 ? 2 : v > -0.7 ? 1 : 0; };
    const ordenadas = [2, 0, 1, 3, 4, 5].map((k) => whimsicotts[k]);
    const T = turnos(DUR, [
      { capas: ordenadas, pasos: Array.from({ length: N }, (_, i) => [i / N, ordenadas.indexOf(whimsicotts[posturaEn(i / N)])]) },
      { capas: uno, pasos: Array.from({ length: N / 4 }, (_, i) => [(i * 4) / N, [0, 1, 2, 1][i % 4]]) },
      { capas: otro, pasos: Array.from({ length: N / 4 }, (_, i) => [(i * 4) / N, [2, 1, 0, 1][i % 4]]) },
      { capas: giran, pasos: ciclo(N, 6) },
      { capas: campos, pasos: ciclo(N / 2, 3) }
    ]);
    const flota = (capas, alto, vueltas, fase = 0) => Object.fromEntries(capas.map(({ nombre }) => [nombre, (t) => [0, T.mueve[nombre](t)[1] - Math.round(Math.sin(2 * Math.PI * (t * vueltas + fase)) * alto)]]));
    const meceA = (capas, cuanto) => Object.fromEntries(capas.map(({ nombre }) => [nombre, cuanto]));
    return {
      comentario: "Viento de algodón: al amanecer, sobre los campos de algodón, una corriente de aire cruza la tarjeta ondulando; en ella flota Whimsicott, que se mece de lado a lado como una pluma, y pasan dos Cottonee dando tumbos y bolas de algodón; los molinos dan vueltas y el campo se tumba por olas",
      tejido: "arroz",
      cielo: "linear-gradient(to bottom, #4a90dc, #84bcec 45%, #f8d4c8 82%, #ffe6b8)",
      animacion: [
        { nombre: "viento", eje: "x", duracion: DUR, pasos: 32, paradas: repartidos(16), mueve: { corriente: [512, 0], sueltos: [512, 0], hilachas: [768, 0], nubes: [256, 0], ...meceA(whimsicotts, (t) => [Math.round(lado(t) * 160) / 10, 0]), ...meceA([...uno, ...otro], [512, 0]) } },
        yAdemas(T, N, { ...flota(whimsicotts, 4, 4), ...flota(uno, 5, 3), ...flota(otro, 5, 3, 0.4) })
      ],
      capas: [...whimsicotts, ...uno, ...otro, {
        // Lo que arrastra la corriente: algodón y hojas
        nombre: "sueltos", ancho: 256, alto: 60, repetir: "x", sitio: { x: 0, lado: "centro", y: ALTURA - 30, desde: "abajo", tope: TOPE }, contornoClaro: "#9aa8d0",
        pintar(l) {
          for (const [x, dy, r] of [[20, -5, 3], [96, -8, 2], [140, 4, 3], [226, 6, 3]]) algodon(l, x, 30 + corriente(x - 128, 0) + dy, r);
          for (const [x, dy, k] of [[56, -9, 0], [116, 9, 1], [184, 8, 0], [244, -7, 1]]) mapa(l, x, 29 + corriente(x - 128, 0) + dy, k ? ["..aa", ".ab.", "ab..", "b..."] : ["ab..", ".aab", "..ab"], { a: "#8cc85a", b: "#5a9a3e" });
        }
      }, {
        // La corriente: una banda ancha, con sus hebras y sus rizos
        nombre: "corriente", ancho: 256, alto: 60, repetir: "x", sitio: { x: 0, lado: "centro", y: ALTURA - 30, desde: "abajo", tope: TOPE }, sinBordar: true,
        pintar(l) {
          const HEBRAS = [[-13, 1, 0.75, 40, 96], [-9, 2, 0.6, 150, 90], [-4, 2, 0.85, 0, 170], [0, 3, 0.6, 60, 256], [5, 2, 0.9, 110, 150], [10, 1, 0.8, 10, 90], [13, 2, 0.55, 190, 70]];
          for (let x = 0; x < 256; x++) for (let dy = -7; dy <= 7; dy++) l.poner(x, 30 + corriente(x - 128, 0) + dy, "#ffffff", 0.24 * (1 - Math.abs(dy) / 8));
          for (const [dy, grueso, a, desde, largo] of HEBRAS) for (let k = 0; k < largo; k++) {
            const x = desde + k;
            const punta = Math.min(1, k / 14, (largo - k) / 14);
            const y = 30 + corriente(vuelta(x, 256) - 128, 0) + dy;
            for (let g = 0; g < Math.ceil(grueso * punta); g++) l.poner(x, y + g, "#ffffff", a);
            if (grueso > 1 && punta === 1) l.poner(x, y + grueso, "#7aa8dc", 0.4);
          }
          for (const [x, dy, r] of [[136, -13, 5], [242, -9, 5], [172, -4, 4], [100, 10, 4], [4, 5, 5]]) {
            const y = 30 + corriente(vuelta(x, 256) - 128, 0) + dy;
            for (let g = 0; g < 300; g += 6) { const a = ((90 - g) * Math.PI) / 180; const rr = r * (1 - g / 520); l.poner(Math.round(x + Math.cos(a) * rr), Math.round(y - r + Math.sin(a) * rr), "#ffffff", 0.9); }
          }
        }
      }, ...campos, ...giran, {
        nombre: "molinos", ancho: 330, alto: 60, repetir: "no", sitio: { x: 0, lado: "centro", y: 0, desde: "abajo" }, sinCostura: true,
        pintar(l) { MOLINOS.forEach(([x, alto, r, y]) => molinillo(l, 165 + x, 59 - y, alto, 0, r, false)); }
      }, {
        nombre: "colinas", ancho: 256, alto: 24, repetir: "x", sitio: { y: 5, desde: "abajo" },
        pintar(l, azar) {
          monte(l, azar, { base: 14, alto: 9, ondas: [[1, 0.5], [3, 0.3]], color: "#c4d09a", claro: "#e8e8b4" });
          monte(l, azar, { base: 20, alto: 8, ondas: [[2, 0.6], [3, 0.2]], color: "#b0cc7c", claro: "#d8e8a0" });
          for (let i = 0; i < 40; i++) l.poner(Math.floor(azar() * 256), 16 + Math.floor(azar() * 6), "#ffffff");
        }
      }, {
        // Por arriba, donde la tarjeta es alta, más rachas
        nombre: "hilachas", ancho: 384, alto: 190, repetir: "x", sitio: { y: 2, desde: "arriba" }, sinBordar: true,
        pintar(l) { for (const [x, y, largo, r] of [[30, 6, 70, 4], [230, 10, 60, 4], [100, 76, 80, 6], [300, 100, 66, 5], [180, 140, 80, 6]]) { racha(l, x, y, largo, r, 0.6); racha(l, x + 14, y + 4, Math.round(largo * 0.5), Math.max(2, r - 2), 0.4); } }
      }, {
        nombre: "nubes", ancho: 256, alto: 190, repetir: "x", sitio: { y: 0, desde: "arriba" }, contornoClaro: "#90b8e0",
        pintar(l) { for (const [x, y, r] of [[60, 18, 13], [200, 24, 10], [120, 110, 12], [30, 150, 9], [220, 160, 11]]) nubeEsponjosa(l, x, y, r, ["#ffffff", "#fff6f4", "#f4d8dc"]); }
      }]
    };
  })(),

  reflejo: (() => {
    // Un lago como un espejo: arriba, uno de los dos; en el agua, el otro, cintura con cintura. Cada tanto, una onda los cambia de sitio.
    // Medido para la fila de «Amigos» más pequeña (227x50): el agua, a media altura, y los dos metidos hasta la cintura; así, grandes y bordados,
    // se les ve la cara a los dos, entre el título (los largos, hasta 152) y el marcador (desde 182)
    const HX = 48;
    const AGUA = 25;
    const TALLE = 24; // lo que asoma del agua: el resto, de la cintura para abajo, no se ve
    const mezcla = (hex, con, k) => { const [a, b] = [rgb(hex), rgb(con)]; return `#${a.map((v, i) => Math.round(v * (1 - k) + b[i] * k).toString(16).padStart(2, "0")).join("")}`; };
    // Cada uno, con la columna del centro de su cabeza: van siempre una encima de la otra
    // Con las orejas tres filas más cortas, para que asome también el pecho y las caras no queden pegadas al agua
    const sinFilas = (filas, quita) => filas.filter((_, y) => !quita.includes(y));
    const [M, F] = [[sinFilas(MEOWSTIC_MACHO.frente, [4, 6, 8]), COLORES_MEOWSTIC_MACHO, 26], [sinFilas(MEOWSTIC_HEMBRA.frente.map((f, y) => (y < 25 ? f : f.slice(0, 24))), [4, 6, 9]), COLORES_MEOWSTIC_HEMBRA, 13]]; // (ella, sin la cola: solo le asomaría la punta)
    const enLago = { ancho: 68, alto: 30, repetir: "no", recortar: true, sinBordar: true };
    // El borde de abajo del dibujo es el agua: de ahí para abajo se corta sin contorno
    const arriba = [M, F].map(([filas, colores, medio], k) => ({
      ...enLago, nombre: `arriba-${k}`, sitio: { x: HX, lado: "centro", y: AGUA, desde: "abajo" }, apartada: k > 0,
      pintar(l) { bordadoDe(l, filas, colores, 34 - medio, l.alto - 1 + filas.length - TALLE, () => 0); }
    }));
    // El reflejo, boca abajo: igual de bordado, algo más azul, y temblando con el agua (más cuanto más lejos de la cintura, que no se mueve)
    const abajo = [F, M].flatMap(([filas, colores, medio], q) => [0, 1, 2].map((k) => ({
      ...enLago, nombre: `abajo-${q}${k}`, sitio: { x: HX, lado: "centro", y: AGUA - 30, desde: "abajo" }, apartada: q + k > 0,
      pintar(l) {
        const mece = (yy) => (yy < 3 ? 0 : Math.round(Math.sin(yy * 0.75 + (k * 2 * Math.PI) / 3) * (0.45 + yy / 40)));
        bordado(l, (t) => filas.slice(0, TALLE).forEach((f, y) => [...f].forEach((c, x) => { if (c !== ".") t.poner(34 - medio + x, TALLE - 1 - y, mezcla(colores[c], "#4a78dc", 0.16 + (TALLE - y) / 260)); })), mece);
        // Unos hilos de agua por encima
        for (const [yy, x0, largo] of [[4, 16, 8], [4, 43, 7], [13, 13, 8], [13, 44, 9], [17, 26, 9], [21, 15, 10], [21, 40, 8]]) rect(l, x0 + mece(yy + 2) * 2, yy, largo, 1, "#c8f0ff", 0.5);
      }
    })));
    // Un aro visto de lado (parte: lo aplastado que está), entero o de un ángulo a otro; cada píxel, una sola vez, para que se transparente
    const aro = (l, cx, cy, r, color, a, parte, ve = () => true) => { const ya = new Set(); for (let g = 0; g < 360; g += 0.5) { if (!ve(g)) continue; const [x, y] = [Math.round(cx + Math.cos((g * Math.PI) / 180) * r), Math.round(cy + Math.sin((g * Math.PI) / 180) * r * parte)]; if (!ya.has(`${x},${y}`)) { ya.add(`${x},${y}`); l.poner(x, y, color, a); } } };
    // El agua que les rodea la cintura, por delante
    const cintura = {
      nombre: "cintura", ancho: 70, alto: 10, repetir: "no", sitio: { x: HX, lado: "centro", y: AGUA - 5, desde: "abajo" }, sinBordar: true, recortar: true,
      pintar(l) { aro(l, 35, 4, 12, "#ffffff", 0.75, 0.1, (g) => g < 180); aro(l, 35, 4, 20, "#bff4ff", 0.55, 0.1, (g) => g < 55 || (g > 125 && g < 180)); }
    };
    const ondas = [0, 1, 2, 3, 4].map((k) => ({
      nombre: `onda-${k}`, ancho: 240, alto: 40, repetir: "no", sitio: { x: HX, lado: "centro", y: AGUA - 20, desde: "abajo" }, sinBordar: true, recortar: true,
      pintar(l) { for (const r of k ? [k * 24, k * 24 - 14] : [21, 32]) aro(l, 120, 19, r, k ? "#ffffff" : "#bff4ff", k ? 0.95 - k * 0.17 : r > 21 ? 0.35 : 0.5, 0.11, (g) => k || g < 180); if (k === 1) brillo(l, 120, 19, 12, "#ffffff", 0.9, 0.6); }
    }));
    // Una estrella fugaz, a la vez en el cielo y en el agua, donde va al revés
    const fugaces = [0, 1, 2, 3, 4].map((k) => ({
      nombre: `fugaz-${k}`, ancho: 150, alto: AGUA * 2, repetir: "no", sitio: { x: HX + 34, lado: "centro", y: 0, desde: "abajo" }, sinBordar: true, recortar: true,
      pintar(l) {
        if (!k) return;
        const [cx, cy] = [146 - k * 27, 1 + k * 5];
        for (let d = 0; d < 30; d++) { const [x, y] = [cx + d, cy - Math.round(d * 0.2)]; l.poner(x, y, d < 4 ? "#ffffff" : "#d8f4ff", 1 - d / 32); if (d < 9) l.poner(x, y + 1, "#d8f4ff", 0.6 - d / 16); const yy = AGUA * 2 - 1 - y; if (d % 5 !== 4) l.poner(x, yy, "#ffd0f4", 0.75 - d / 42); }
        destello(l, cx, cy, ["#d8f4ff", "#ffffff"], false); l.poner(cx, AGUA * 2 - 1 - cy, "#ffffff", 0.9);
      }
    }));
    // Flores de loto que se abren con luz, cada una con su reflejo
    const LOTOS = [["a", -42, 5, 3, 0], ["b", 36, 5, 4, 1], ["c", 78, 13, 4, 0], ["d", -82, 14, 3, 1], ["e", 138, 8, 4, 1], ["f", -132, 6, 4, 0]];
    const lotos = LOTOS.map(([n, x, y, r, rosa]) => ({
      nombre: `loto-${n}`, ancho: 40, alto: 30, repetir: "no", sitio: { x: HX + x, lado: "centro", y: y - 14, desde: "abajo" }, sinBordar: true,
      pintar(l) {
        const [c1, c2, c3] = rosa ? ["#e06ac0", "#ff9ae0", "#ffe0f8"] : ["#5a9ae8", "#9ad4ff", "#eaf8ff"];
        brillo(l, 20, 13, r * 3, c2, 0.9, 0.5);
        for (let dx = -r - 4; dx <= r + 4; dx++) for (let dy = 0; dy < 2; dy++) if (Math.abs(dx) + dy * 2 < r + 4) l.poner(20 + dx, 16 + dy, dy ? "#1c5a68" : "#3a9a8c");
        for (const [g, largo, c] of [[-2.75, r + 2, c1], [-0.4, r + 2, c1], [-2.25, r + 2, c2], [-0.9, r + 2, c2], [-1.57, r + 2, c3]]) for (let d = 0; d <= largo; d += 0.5) { const m = Math.sin((d / largo) * Math.PI) * 1.3; for (let j = -m; j <= m; j += 0.5) l.poner(Math.round(20 + Math.cos(g) * d - Math.sin(g) * j), Math.round(15 + Math.sin(g) * d + Math.cos(g) * j), c); }
        l.poner(20, 14, "#fff4a8"); l.poner(19, 14, "#fff4a8");
        for (let dy = 0; dy < r; dy++) for (let dx = -r + dy; dx <= r - dy; dx++) if ((dx + dy) % 2 === 0) l.poner(20 + dx, 19 + dy, c2, 0.5 - dy * 0.08);
      }
    }));
    const T = turnos(12, [
      { capas: arriba, pasos: [[0, 0], [0.48, 1], [0.98, 0]] },
      { capas: abajo, pasos: Array.from({ length: 30 }, (_, i) => [i / 30, ((i + 1) / 30 > 0.49 && i / 30 < 0.97 ? 3 : 0) + (i % 3)]) },
      { capas: ondas, pasos: [[0, 1], [0.025, 2], [0.05, 3], [0.075, 4], [0.1, 0], [0.48, 1], [0.505, 2], [0.53, 3], [0.555, 4], [0.58, 0], [0.98, 1]] },
      { capas: fugaces, pasos: [[0, 0], [0.27, 1], [0.278, 2], [0.286, 3], [0.294, 4], [0.302, 0], [0.76, 1], [0.768, 2], [0.776, 3], [0.784, 4], [0.792, 0]] }
    ]);
    const cordillera = (l, base, lado, colores) => { for (let x = 0; x < l.ancho; x++) { const h = Math.round(8 + 5 * Math.sin((x * 2 * Math.PI * 2) / l.ancho + 1) + 2 * Math.sin((x * 2 * Math.PI * 5) / l.ancho) + 2 * Math.sin((x * 2 * Math.PI * 9) / l.ancho)); for (let y = 0; y < h; y++) l.poner(x, base + lado * y, y > h - 2 ? colores[1] : colores[0]); } };
    // Los pinos de la otra orilla, y los mismos en el agua, del revés
    const PINOS = [[4, 9], [11, 13], [18, 8], [27, 11], [58, 8], [66, 12], [73, 15], [81, 10], [89, 7], [124, 9], [131, 12], [162, 8], [170, 13], [177, 10], [186, 14], [194, 9], [228, 10], [236, 14], [244, 9], [251, 12]];
    const pinos = (l, base, lado, colores) => { for (const [x, h] of PINOS) for (let y = 0; y < h; y++) { const m = Math.floor(((h - y) / h) * (h * 0.32) + (y % 3 === 0 ? 0.9 : 0)); for (let dx = -m; dx <= m; dx++) l.poner(x + dx, base + lado * y, dx < 0 && y % 3 === 0 ? colores[1] : colores[0]); } };
    // La aurora: dos cintas de luz, lisas y en escalones, más vivas por abajo
    const cortinas = (l, reves, fuerza) => {
      for (const [base, amp, ondula, alto, bajo, alta] of [[25, 4, 1, 17, "#5af0d0", "#3a9ae8"], [14, 3, 2, 13, "#f08af0", "#8a6af0"]]) for (let x = 0; x < 256; x++) {
        const y0 = Math.round(base + Math.sin((x * 2 * Math.PI * ondula) / 256 + base) * amp + Math.sin((x * 2 * Math.PI * (ondula + 2)) / 256) * 2);
        const largo = alto * (0.72 + 0.28 * Math.sin((x * 2 * Math.PI * 11) / 256 + Math.sin((x * 2 * Math.PI * 3) / 256) * 2));
        for (let k = 0; k < largo; k++) { const y = y0 - k; if (y >= 0) l.poner(x, reves ? 33 - y : y, k < largo * 0.35 ? bajo : alta, fuerza * (k === 0 ? 1 : 0.75 - 0.6 * (Math.floor((k / largo) * 5) / 5))); }
      }
    };
    return {
      // En pausa (2026-12-23, pedido: hasta tener claro cómo tiene que ser el de Meowstic): no se genera. Para que vuelva, quitar esto y ponerlo
      // en js/comun/fondos.js (id "tienda-reflejo"), con sus traducciones (js/idiomas/*/juegos.js) y sus créditos (legal.html)
      enPausa: true,
      comentario: "El reflejo: de noche, un lago quieto entre montañas y pinos; metido en el agua hasta la cintura está Meowstic macho y, en el reflejo, Meowstic hembra, bordados los dos; cada tanto una onda recorre el agua y se cambian de sitio. Ondea una aurora que se ve también en el lago, pasa una estrella fugaz por arriba y otra por abajo, y flotan lotos encendidos y lucecitas",
      tejido: "lino",
      cielo: "linear-gradient(to bottom, #131a4c, #2a4a90)",
      animacion: [
        { nombre: "agua", eje: "x", duracion: 48, pasos: 512, mueve: { brillos: [256, 0], bruma: [-256, 0], aurora: [256, 0], "aurora-agua": [256, 0] } },
        yAdemas(T, 32, { "luces-suben": (t) => [0, -Math.round(t * 128)], ...Object.fromEntries(lotos.map(({ nombre }, i) => [nombre, (t) => [0, Math.round(Math.sin(2 * Math.PI * (t * 2 + i * 0.3)) * 0.8)]])) })
      ],
      capas: [cintura, ...arriba, ...ondas, ...abajo, ...lotos, ...fugaces, {
        nombre: "luces-suben", ancho: 128, alto: 128, repetir: "xy", sitio: { y: 0, desde: "arriba" }, sinBordar: true,
        pintar(l, azar) { for (let i = 0; i < 9; i++) mapa(l, Math.floor(azar() * 128), Math.floor(azar() * 128), [".a.", "aba", ".a."], { a: i % 2 ? "#8af0ff" : "#ffb0ec", b: "#ffffff" }, 0.85); }
      }, {
        nombre: "bruma", ancho: 256, alto: 12, repetir: "x", sitio: { y: AGUA - 4, desde: "abajo" }, sinBordar: true,
        pintar(l) { for (let x = 0; x < 256; x++) for (let y = 0; y < 12; y++) { const f = (1 - Math.abs(y - 6) / 6) * (0.5 + 0.5 * Math.sin((x * 2 * Math.PI * 3) / 256)); if (umbral(x, y) < f * 0.8) l.poner(x, y, "#c8f0f8", 0.5); } }
      }, {
        nombre: "brillos", ancho: 256, alto: AGUA, repetir: "x", sitio: { y: 0, desde: "abajo" }, sinBordar: true,
        pintar(l, azar) { for (let i = 0; i < 40; i++) { const y = 2 + Math.floor(azar() * (AGUA - 2)); rect(l, Math.floor(azar() * 256), y, 4 + Math.floor((y / AGUA) * 12 * azar()), 1, i % 3 ? "#7ad0e8" : "#ffffff", 0.5); } }
      }, {
        nombre: "luna-agua", ancho: 90, alto: AGUA, repetir: "no", sitio: { x: HX, lado: "centro", y: 0, desde: "abajo" }, sinBordar: true,
        pintar(l) { for (let y = 0; y < AGUA; y++) { const m = Math.sqrt(Math.max(0, 22 ** 2 - (y - 8) ** 2)) + Math.sin(y * 1.7) * 2; if (y % 3 !== 2) for (let dx = -Math.round(m); dx <= m; dx++) l.poner(45 + dx, y, "#a8b4ff", 0.6 - y / 90); } }
      }, {
        nombre: "aurora-agua", ancho: 256, alto: AGUA, repetir: "x", sitio: { y: 0, desde: "abajo" }, sinBordar: true,
        pintar(l) { cortinas(l, true, 0.34); }
      }, {
        nombre: "lago", ancho: 256, alto: AGUA, repetir: "x", sitio: { y: 0, desde: "abajo" }, sinBordar: true,
        pintar(l) { for (let y = 0; y < AGUA; y++) for (let x = 0; x < 256; x++) l.poner(x, y, umbral(x, y) < (y / AGUA) * 1.1 - 0.1 ? "#1c3478" : "#264c94"); cordillera(l, 1, 1, ["#22457c", "#3466a0"]); pinos(l, 1, 1, ["#17305e", "#22457c"]); for (let x = 0; x < 256; x++) l.poner(x, 0, "#8ac4e8", 0.6); }
      }, {
        nombre: "orilla", ancho: 256, alto: 24, repetir: "x", sitio: { y: AGUA, desde: "abajo" }, sinBordar: true,
        pintar(l) { cordillera(l, 23, -1, ["#22397c", "#4a78b8"]); pinos(l, 23, -1, ["#12214e", "#2a4a88"]); }
      }, {
        nombre: "luna", ancho: 90, alto: 90, repetir: "no", sitio: { x: HX, lado: "centro", y: AGUA - 37, desde: "abajo" }, sinCostura: true,
        pintar(l) { for (const [r, a] of [[36, 0.1], [31, 0.12], [27, 0.16]]) disco(l, 45, 45, r, "#a8b4ff", a); disco(l, 45, 45, 23, "#7f8ee4"); disco(l, 44, 44, 21, "#9aa8f4"); disco(l, 42, 42, 17, "#a9b6fa"); for (const [x, y, r] of [[28, 40, 3], [60, 47, 3], [57, 32, 3], [41, 27, 2]]) disco(l, x, y, r, "#8a98ea"); }
      }, {
        nombre: "aurora", ancho: 256, alto: 34, repetir: "x", sitio: { y: AGUA, desde: "abajo" }, sinBordar: true,
        pintar(l) { cortinas(l, false, 0.7); }
      }, {
        nombre: "estrellas", ancho: 256, alto: 200, repetir: "x", sitio: { y: 0, desde: "arriba" }, sinBordar: true,
        pintar(l, azar) { for (let i = 0; i < 70; i++) { const [x, y] = [Math.floor(azar() * 256), Math.floor(azar() * 200)]; if (i % 9 === 0) destello(l, x, y, ["#d0f4ff", "#ffffff"], false, 0.9); else l.poner(x, y, "#ffffff", 0.7); } }
      }]
    };
  })()
};

// ---------- Los de Eevee ----------
//
// Los que dan los logros de registrar a Eevee y a cada Eeveelution (js/comun/fondos.js,
// FONDOS_EEVEE). Estampados (ver eeveeEstampado, más abajo): su color, su estampado, bandas arriba y
// abajo y cosas suyas que suben o caen (el Pokémon en sí no sale).



// Una nube esponjosa: bultos de tamaños distintos con la base plana (más grandes hacia el medio),
// la luz arriba a la izquierda y la sombra abajo
function nubeEsponjosa(l, cx, base, ancho, [claro, medio, sombra], a = 1, semilla = cx * 7 + base) {
  const azar = azarFijo(`nube-${semilla}`);
  const bolas = [];
  for (let k = -ancho + 2; k <= ancho - 2; k += 3 + Math.floor(azar() * 3)) {
    const centro = 1 - Math.abs(k) / ancho;
    const r = Math.max(2, Math.round(2 + centro * ancho * 0.42 + azar() * 3));
    bolas.push([cx + k, base - r + 2, r]);
  }
  for (const [x, y, r] of bolas) disco(l, x, y, r, sombra, a);
  for (const [x, y, r] of bolas) disco(l, x - 1, y - 1, r - 1, medio, a);
  for (const [x, y, r] of bolas) if (r > 3) disco(l, x - 2, y - 2, r - 3, claro, a);
  for (let x = cx - ancho; x <= cx + ancho; x++) {
    l.poner(x, base + 1, sombra, a);
    l.poner(x, base, umbral(x, base) < 0.5 ? sombra : medio, a);
  }
  coserBolas(l, bolas.map(([x, y, r]) => [x - 0.5, y - 0.5, r - 0.5]), 2.2);
}

// Una fila de nubes de delante, en las que se ve más trozo de nube: bultos grandes de tamaños
// distintos con el tope hacia «arriba» y que siguen hasta abajo (y más allá: el borde de la tarjeta
// los corta), cada uno con su luz, su sombra y su costura; detrás, otros más bajos que tapan los huecos
function nubesDeDelante(l, azar, arriba, [claro, medio, sombra]) {
  const bolas = [];
  for (let x = 0; x < l.ancho; x += 13 + Math.floor(azar() * 6)) {
    const r = 9 + Math.floor(azar() * 5);
    bolas.push([x + Math.floor(azar() * 4), arriba + r - Math.floor(azar() * 4), r]);
  }
  // (las de los huecos, primero: quedan detrás)
  const huecos = bolas.map(([x, y, r], i) => {
    const [x2] = bolas[(i + 1) % bolas.length];
    const medio2 = i + 1 < bolas.length ? (x + x2) / 2 : (x + x2 + l.ancho) / 2;
    return [Math.round(medio2), y + 6, r];
  });
  const todas = [...huecos, ...bolas];
  for (const [x, y, r] of todas) {
    disco(l, x, y, r, sombra);
    disco(l, x - 1, y - 1, r - 1, medio);
    disco(l, x - 2, y - 2, r - 3, claro);
  }
  // (con las de al otro lado de la vuelta, para saber qué trozo de cada una queda tapado)
  coserBolas(l, todas.flatMap(([x, y, r]) => [-l.ancho, 0, l.ancho].map((dx) => [x + dx - 0.5, y - 0.5, r - 0.5])), 2.2);
}

// La costura de unas bolas que se montan (nubes, rocas): cada una, un arco a «dentro» píxeles de su
// borde, a trozos de dos puntadas, solo por donde no queda dentro de otra; las pequeñas, sin costura
function coserBolas(l, bolas, dentro) {
  const hechas = new Set();
  bolas.forEach(([x, y, r], i) => {
    const rr = r - dentro;
    if (rr < 2) return;
    const n = Math.ceil(2 * Math.PI * rr * 1.5);
    let paso = 0;
    for (let k = 0; k < n; k++) {
      const ang = (2 * Math.PI * k) / n;
      const [px, py] = [Math.round(x + Math.cos(ang) * rr), Math.round(y + Math.sin(ang) * rr)];
      const clave = `${px},${py}`;
      if (hechas.has(clave)) continue;
      hechas.add(clave);
      paso++;
      if (bolas.some(([ox, oy, or], j) => j !== i && Math.hypot(px - ox, py - oy) < or - dentro + 0.5)) continue;
      if (paso % 4 < 2) l.poner(px, py, COSER);
    }
  });
}

// Una costura por el medio de una pieza alargada: puntos de dos en dos entre (x0, y0) y (x1, y1)
function coserEje(l, puntos) {
  puntos.forEach(([x, y], k) => { if (k % 4 < 2) l.poner(x, y, COSER); });
}

// Un destello de cuatro puntas (grande: con las puntas largas)
function destello(l, x, y, [color, centro], grande = false, a = 1) {
  mapa(l, x - (grande ? 2 : 1), y - (grande ? 2 : 1), grande
    ? ["..a..", "..a..", "aabaa", "..a..", "..a.."]
    : [".a.", "aba", ".a."], { a: color, b: centro }, a);
}

// Un fondo de Eevee como estampado: el fondo de su color con un estampado de su tema, una banda arriba y
// otra abajo con su motivo (dibujada para la de arriba; la de abajo es la misma dada la vuelta), cosas
// suyas que suben o caen sin parar (burbujas, brasas, hojas...) (ni el Pokémon ni símbolos: solo su color y sus cosas).
const BANDA_EEVEE = 10;
// (2026-12-03, en tejido como los de la Tienda, pedido: cada uno su tela, TELA_EEVEE; las bandas,
// bordadas, sin costura: una raya recta a lo largo no gustó en «Eeveelutions»)
const TELA_EEVEE = {
  eevee: "ochos", vaporeon: "canutillo", jolteon: "espiga", flareon: "fieltro", espeon: "sarga",
  umbreon: "arroz", leafeon: "canale", glaceon: "panal", sylveon: "acolchado"
};
// (las partículas, sin bordar: tan pequeñas, con contorno quedaban pesadas; menos si particulasBordadas,
// como las burbujas de Vaporeon)
function eeveeEstampado({ comentario, cielo, estampado, banda, particula, sube = true, particulasBordadas = false, contornoClaro, altoBanda = BANDA_EEVEE }) {
  return {
    comentario,
    cielo,
    contornoClaro,
    animacion: { duracion: 16, pasos: 128, mueve: { particulas: [0, sube ? -256 : 256] } },
    capas: [
      { nombre: "banda-arriba", archivo: "banda", ancho: 256, alto: altoBanda, repetir: "x", sitio: { y: 0, desde: "arriba" }, sinCostura: true, pintar: banda },
      {
        nombre: "banda-abajo", ancho: 256, alto: altoBanda, repetir: "x", sitio: { y: 0, desde: "abajo" }, sinCostura: true,
        pintar: (l, azar) => banda(espejado(l, false, true), azar)
      },
      { nombre: "particulas", ancho: 128, alto: 128, repetir: "xy", sitio: { x: 20, y: 0, desde: "arriba" }, sinBordar: !particulasBordadas, pintar: particula },
      { nombre: "estampado", ancho: 32, alto: 32, repetir: "xy", sitio: { y: 0, desde: "arriba" }, pintar: estampado }
    ]
  };
}
// (la tela de cada uno, por su id)
const conTelaDeEevee = (lista) => Object.fromEntries(Object.entries(lista).map(([id, fondo]) => [id, { ...fondo, tejido: TELA_EEVEE[id] }]));

// Unas cuantas cosas sueltas por la tesela de las partículas (dibujar(l, x, y, i))
function esparcir(l, azar, n, dibujar) {
  for (let i = 0; i < n; i++) dibujar(l, Math.floor(azar() * l.ancho), Math.floor(azar() * l.alto), i);
}

const EEVEE = {
  eevee: eeveeEstampado({
    comentario: "Eevee: crema con huellas, bandas de pelo pardo con el collar de pelusa crema, copitos de pelusa que suben y Eevee",
    cielo: "linear-gradient(160deg, #fff4e2, #f8e2c6 55%, #f0cea8)",
    contornoClaro: "#c09060", // (el contorno de la pelusa, tostado: gris no se distinguía del fondo)
    estampado(l) {
      for (const [x, y, color, a] of [[6, 8, "#c89a6a", 0.35], [22, 24, "#ffffff", 0.6]]) {
        rect(l, x, y + 2, 3, 2, color, a);
        for (const [dx, dy] of [[-1, 0], [1, -1], [3, 0]]) l.poner(x + dx, y + dy, color, a);
      }
    },
    // (2026-12-03: antes, el collar eran circulitos sueltos, que no recordaban a Eevee) El pelo pardo
    // con mechones y, colgando, el collar de pelusa crema: mechones en punta, de largos distintos, unos
    // encima de otros, como el de su cuello
    // (más alta que las de los demás: 14, para que los mechones cuelguen)
    altoBanda: 14,
    banda(l, azar) {
      rect(l, 0, 0, l.ancho, 5, "#a8703a");
      rect(l, 0, 0, l.ancho, 1, "#7a4e26");
      for (let x = 0; x < l.ancho; x += 3) rect(l, x + (x % 2), 1 + (x % 9 ? 1 : 2), 1, 2, "#8a5a2e");
      // Los mechones: anchos arriba y en punta abajo, uno largo y otro corto, la luz a la izquierda
      for (let x = 0, n = 0; x < l.ancho; x += 7, n++) {
        const largo = (n % 2 ? 6 : 8) + Math.floor(azar() * 2);
        for (let k = 0; k < largo; k++) {
          const t = k / largo;
          const media = Math.max(0, Math.round(4 * (1 - t * t)));
          for (let dx = -media; dx <= media; dx++) {
            l.poner(x + 3 + dx, 4 + k, k >= largo - 2 && dx === 0 ? "#ffffff" : dx < -1 ? "#fff4e0" : dx > 1 ? "#e6c89c" : "#f8e6c8");
          }
        }
      }
    },
    // Copitos de pelusa que suben: una bolita esponjosa con su mechón
    particula(l, azar) {
      esparcir(l, azar, 6, (l, x, y, i) => {
        mapa(l, x - 2, y - 2, i % 2 ? [".aa.", "abaa", "aaac", ".cc."] : ["..a..", ".aaa.", "abaac", ".acc."], { a: "#fff4e2", b: "#ffffff", c: "#e8cca4" }, 1);
        l.poner(x + (i % 2 ? 2 : 1), y - 3, "#fff4e2", 1);
      });
    },
    particulasBordadas: true
  }),

  vaporeon: eeveeEstampado({
    comentario: "Vaporeon: azul agua con burbujitas, bandas de olas, burbujas que suben y Vaporeon",
    cielo: "linear-gradient(160deg, #d8f2ff, #a8dcf6 55%, #7cc4ec)",
    estampado(l) {
      for (const [x, y, r, color, a] of [[8, 8, 2, "#ffffff", 0.55], [24, 22, 1, "#3a8ac8", 0.4], [20, 6, 1, "#ffffff", 0.45]]) {
        for (let k = 0; k < 16; k++) l.poner(x + Math.round(Math.cos(k / 2.55) * r), y + Math.round(Math.sin(k / 2.55) * r), color, a);
      }
    },
    banda(l) {
      for (let x = 0; x < l.ancho; x++) {
        const y = 5 + Math.round(Math.sin((2 * Math.PI * x) / 16) * 1.6);
        for (let k = 0; k <= y; k++) l.poner(x, k, k === y ? "#ffffff" : k > y - 2 ? "#6ab4e6" : "#2a74b8");
      }
    },
    particula(l, azar) {
      esparcir(l, azar, 6, (l, x, y, i) => pompa(l, x, y, 1 + (i % 3), 0.8));
    },
    particulasBordadas: true
  }),

  jolteon: eeveeEstampado({
    comentario: "Jolteon: amarillo con rayitos, bandas de pelo de punta, chispas que caen y Jolteon",
    cielo: "linear-gradient(160deg, #fffbe0, #fff0a8 55%, #ffe070)",
    estampado(l) {
      for (const [x, y, color, a] of [[6, 4, "#e8a818", 0.45], [22, 20, "#ffffff", 0.7]]) {
        mapa(l, x, y, ["..a", ".a.", "aaa", ".a.", "a.."], { a: color }, a);
      }
    },
    banda(l) {
      rect(l, 0, 0, l.ancho, 3, "#f0c020");
      for (let x = 0; x < l.ancho; x += 6) {
        for (let k = 0; k < 6; k++) {
          const media = Math.round(3 * (1 - k / 6));
          for (let dx = -media; dx <= media; dx++) l.poner(x + 3 + dx, 3 + k, k > 3 ? "#ffffff" : "#f0c020");
        }
      }
      rect(l, 0, 0, l.ancho, 1, "#b88a10");
    },
    // Rayitos que caen (2026-12-03: antes, chispitas que casi no se veían)
    particula(l, azar) {
      esparcir(l, azar, 6, (l, x, y, i) => {
        mapa(l, x - 2, y - 3, i % 2 ? ["..aa", ".ab.", "aaaa", ".ba.", "aa..", "a..."] : ["aa..", ".ba.", "aaaa", ".ab.", "..aa", "...a"], { a: "#ffd820", b: "#fff8c0" }, 1);
      });
    },
    sube: false,
    particulasBordadas: true
  }),

  flareon: eeveeEstampado({
    comentario: "Flareon: naranja con llamitas, bandas de llamas, brasas que suben y Flareon",
    cielo: "linear-gradient(160deg, #fff0e0, #ffd4b0 55%, #ffb888)",
    estampado(l) {
      for (const [x, y, color, a] of [[6, 6, "#e8642a", 0.4], [22, 22, "#ffd23a", 0.55]]) {
        mapa(l, x, y, [".a.", ".aa", "aaa", "aba", ".a."], { a: color, b: "#fff4c0" }, a);
      }
    },
    banda(l) {
      rect(l, 0, 0, l.ancho, 4, "#d8481e");
      for (let x = 0; x < l.ancho; x++) {
        const largo = 4 + Math.round(Math.abs(Math.sin((Math.PI * x) / 8)) * 4 + Math.sin(x / 3) * 0.8);
        for (let k = 4; k < Math.min(BANDA_EEVEE, largo + 2); k++) l.poner(x, k, k > largo ? "#ffe066" : k > largo - 2 ? "#ffa030" : "#f06a2a");
      }
    },
    // Llamitas que suben (2026-12-03: antes, brasas de un píxel que casi no se veían)
    particula(l, azar) {
      esparcir(l, azar, 8, (l, x, y, i) => {
        mapa(l, x - 2, y - 3, i % 2 ? ["..a..", ".aa..", ".aba.", "abcba", ".aba."] : ["..a..", "..aa.", ".aba.", "abcba", ".aba."], { a: "#f05a24", b: "#ffa030", c: "#ffe066" }, 1);
      });
    },
    particulasBordadas: true
  }),

  espeon: eeveeEstampado({
    comentario: "Espeon: lila con gemas y estrellitas, bandas con la gema roja, motas psíquicas que suben y Espeon",
    cielo: "linear-gradient(160deg, #f8ecff, #e6ccf6 55%, #d2acea)",
    estampado(l) {
      mapa(l, 6, 6, [".a.", "aba", ".a."], { a: "#e8283a", b: "#ff9aa6" }, 0.5);
      estrellita(l, 22, 22, 1, "#ffffff", 0.7);
      l.poner(22, 6, "#b07ae0", 0.5);
    },
    banda(l, azar) {
      rect(l, 0, 0, l.ancho, 4, "#b07ae0");
      rect(l, 0, 4, l.ancho, 1, "#8a52c0");
      for (let x = 0; x < l.ancho; x += 2) l.poner(x, 6, "#c89ae8");
      for (let x = 8; x < l.ancho; x += 16 + (azar() < 0.3 ? 8 : 0)) {
        mapa(l, x - 2, 1, ["..a..", ".aba.", "aabaa", ".aaa.", "..a.."], { a: "#e8283a", b: "#ffb0b8" }, 1);
      }
    },
    // Gemas que suben, como la de su frente (2026-12-03: antes, motitas que casi no se veían)
    particula(l, azar) {
      esparcir(l, azar, 6, (l, x, y, i) => {
        mapa(l, x - 2, y - 2, ["..a..", ".aba.", "abbca", ".aca.", "..a.."], i % 2 ? { a: "#e8283a", b: "#ffb0b8", c: "#b81828" } : { a: "#b07ae0", b: "#ecd4ff", c: "#8a52c0" }, 1);
      });
    },
    particulasBordadas: true
  }),

  umbreon: eeveeEstampado({
    comentario: "Umbreon: azul de noche con los aros amarillos, bandas negras con aros, motas que suben como luciérnagas y Umbreon",
    cielo: "linear-gradient(160deg, #3c3c78, #2c2c5c 55%, #222248)",
    estampado(l) {
      for (const [x, y, r, a] of [[8, 8, 3, 0.5], [24, 24, 2, 0.35]]) {
        for (let k = 0; k < 24; k++) l.poner(x + Math.round(Math.cos(k / 3.8) * r), y + Math.round(Math.sin(k / 3.8) * r), "#f0c020", a);
      }
      l.poner(24, 8, "#ffffff", 0.4);
    },
    banda(l) {
      rect(l, 0, 0, l.ancho, 6, "#1a1a26");
      rect(l, 0, 6, l.ancho, 1, "#f0c020");
      for (let x = 10; x < l.ancho; x += 20) {
        for (let k = 0; k < 20; k++) l.poner(x + Math.round(Math.cos(k / 3.2) * 2.5), 3 + Math.round(Math.sin(k / 3.2) * 2), "#f0c020");
      }
    },
    particula(l, azar) {
      esparcir(l, azar, 6, (l, x, y) => {
        brillo(l, x, y, 3, "#f0d040", 0.5, 0.5);
        l.poner(x, y, "#fff4a0", 1);
      });
    }
  }),

  leafeon: eeveeEstampado({
    comentario: "Leafeon: verde claro con hojitas, bandas de enredadera, hojas que caen y Leafeon",
    cielo: "linear-gradient(160deg, #f2fbe2, #d8f0b8 55%, #bce496)",
    // (sin la hojita que había: hacía una fila de hojas por el medio, pedido)
    estampado(l) {
      for (const [x, y] of [[22, 22], [24, 6]]) l.poner(x, y, "#ffffff", 0.5);
    },
    banda(l, azar) {
      rect(l, 0, 0, l.ancho, 3, "#4a8a2a");
      for (let x = 0; x < l.ancho; x++) l.poner(x, 3 + Math.round(Math.sin(x / 5) * 1.2), "#6a5a2a");
      for (let x = 2; x < l.ancho; x += 6 + Math.floor(azar() * 4)) {
        const y = 3 + Math.round(Math.sin(x / 5) * 1.2);
        hojaOval(l, x, y + 1, 5, Math.PI / 2 + (x % 12 < 6 ? 0.6 : -0.6), [["#3e7a2a", "#5aa03a", "#a6dc78"], ["#5a9a3a", "#7cbc4a", "#c0e890"]][x % 2]);
      }
    },
    // Hojas que caen (2026-12-03: más y más grandes, bordadas; se veían poco)
    particula(l, azar) {
      esparcir(l, azar, 8, (l, x, y, i) => hojaOval(l, x, y, 7, i * 1.3, [["#4a8a2a", "#6cb040", "#c0e890"], ["#b89018", "#e0b830", "#fff0a0"]][i % 2]));
    },
    sube: false,
    particulasBordadas: true
  }),

  glaceon: eeveeEstampado({
    comentario: "Glaceon: azul hielo con copos y rombos, bandas con carámbanos (arriba cuelgan; abajo, cristales que suben), nieve que cae y Glaceon",
    cielo: "linear-gradient(160deg, #f0fbff, #d0eef8 55%, #a8dcf0)",
    contornoClaro: "#7fb8d8", // (el contorno del hielo, azul: gris quedaba sucio)
    estampado(l) {
      copo(l, 8, 8, 2, 0.6);
      mapa(l, 22, 20, [".a.", "aba", ".a."], { a: "#7ac0e0", b: "#ffffff" }, 0.55);
    },
    banda(l, azar) {
      rect(l, 0, 0, l.ancho, 3, "#8ad0ec");
      rect(l, 0, 3, l.ancho, 1, "#ffffff");
      for (let x = 1; x < l.ancho; x += 3 + Math.floor(azar() * 3)) {
        const largo = 2 + Math.floor(azar() * 5);
        for (let k = 0; k < largo; k++) {
          l.poner(x, 4 + k, k === largo - 1 ? "#ffffff" : "#b8e4f6");
          if (k < largo - 2) l.poner(x + 1, 4 + k, "#7ac0e0");
        }
      }
    },
    // Copos de nieve que caen, grandes (2026-12-03: antes, puntitos que casi no se veían)
    particula(l, azar) {
      esparcir(l, azar, 6, (l, x, y) => {
        mapa(l, x - 2, y - 2, [".a.a.", "aabaa", ".bcb.", "aabaa", ".a.a."], { a: "#ffffff", b: "#e2f4ff", c: "#b8e0f6" }, 1);
      });
    },
    sube: false,
    particulasBordadas: true
  }),

  sylveon: eeveeEstampado({
    comentario: "Sylveon: rosa con lazos y corazones, bandas de cinta con lunares y lazos, corazones que suben y Sylveon",
    cielo: "linear-gradient(160deg, #fff2f8, #ffd8ea 55%, #f8bcd8)",
    estampado(l) {
      mapa(l, 4, 6, ["a...a", "aabaa", "a...a"], { a: "#f07aa8", b: "#5ab0e8" }, 0.5);
      mapa(l, 20, 20, [".a.a.", "aaaaa", ".aaa.", "..a.."], { a: "#ffffff" }, 0.7);
    },
    banda(l, azar) {
      rect(l, 0, 0, l.ancho, 6, "#f490bc");
      rect(l, 0, 6, l.ancho, 1, "#d8608e");
      for (let x = 2; x < l.ancho; x += 5) l.poner(x, 2 + ((x / 5) % 2) * 2, "#ffffff");
      for (let x = 20; x < l.ancho; x += 40 + Math.floor(azar() * 20)) {
        mapa(l, x - 4, 1, ["aa...aa", "abaaaba", "aaacaaa", "abaaaba", "aa...aa"], { a: "#ffffff", b: "#5ab0e8", c: "#5ab0e8" }, 1);
      }
    },
    // Corazones que suben: grandes, rosas y con su brillo, bordados (2026-12-03: eran como los del
    // estampado y no se distinguían)
    particula(l, azar) {
      esparcir(l, azar, 6, (l, x, y, i) => mapa(l, x - 3, y - 3, [".aa.aa.", "abbaaaa", "abaaaaa", "aaaaaac", ".aaaac.", "..aac..", "...a..."], i % 2 ? { a: "#ff6aa8", b: "#ffd0e4", c: "#d8407e" } : { a: "#ff9ac4", b: "#ffffff", c: "#e8689c" }, 1));
    },
    particulasBordadas: true
  })
};

// ---------- Las regiones ----------
//
// Las que dan los logros de completar cada generación en la colección de «Juegos» (FONDOS_REGION,
// js/comun/fondos.js). Todas con el mismo formato, sencillo, como una página del Pasaporte de
// Entrenador de Sol y Luna:
//   · el papel: un degradado suave entre los colores de los legendarios;
//   · una banda pegada al borde de arriba y otra al de abajo (en todos los sitios), con un dibujo
//     que es de esa región (Poké Balls en Kanto, hojas de arce en Johto, olas en Hoenn...);
//   · sus legendarios de carátula (los sellos de herramientas/sellos-pixel.mjs, de una tinta), grandes
//     (a la escala del fondo, como todo lo demás), a la derecha del centro (a la izquierda va la foto)
//     y asomando medio cuerpo desde abajo, por detrás de las bandas.

const ALTO_BANDA = 8;

// Una banda, fina (a un píxel de pantalla por píxel: 8 px en todas partes) y pegada a su borde: el
// fondo, una raya a cada lado y el dibujo de la región entre medias (filas 1 a 6)
function banda(nombre, dibujar, { fondo, raya }, abajo) {
  return {
    nombre, ancho: 256, alto: ALTO_BANDA, repetir: "x", fino: true, sitio: { y: 0, desde: abajo ? "abajo" : "arriba" },
    donde: { x: "left 0", y: abajo ? "bottom 0" : "top 0", muestra: (vista, TW, TH) => [0, abajo ? TH - ALTO_BANDA : 0, 1] },
    pintar(l, azar) {
      rect(l, 0, 0, l.ancho, l.alto, fondo);
      rect(l, 0, 0, l.ancho, 1, raya);
      rect(l, 0, l.alto - 1, l.ancho, 1, raya);
      dibujar(l, azar);
    }
  };
}

// Los dibujos de las bandas (cada uno llena las filas 1 a 6 de la tira de 256)
const DIBUJOS_BANDA = {
  // Kanto: Poké Balls
  pokeballs(l) {
    for (let x = 2; x < l.ancho; x += 10) mapa(l, x, 1, [".rrrr.", "rrrrrr", "kkwwkk", "wwkkww", "wwwwww", ".wwww."], { r: "#d84a3a", k: "#3a3036", w: "#fbf6ee" });
  },
  // Johto: hojas de arce de otoño
  hojas(l) {
    const COLORES = ["#d8642a", "#c03a2a", "#e8a030"];
    for (let x = 2, i = 0; x < l.ancho; x += 8, i++) mapa(l, x, 1, ["..a..", "a.a.a", "aaaaa", ".aaa.", "..b..", "..b.."], { a: COLORES[i % 3], b: "#7a4a2a" });
  },
  // Hoenn: olas
  olas(l) {
    for (let x = 0; x < l.ancho; x++) {
      const y = 3 + Math.round(Math.sin((2 * Math.PI * x) / 16) * 1.6);
      for (let k = y; k < 7; k++) l.poner(x, k, k === y ? "#ffffff" : k < y + 2 ? "#6ab4e6" : "#3a84c8");
    }
  },
  // Sinnoh: diamantes y perlas
  diamantes(l) {
    for (let x = 1, i = 0; x < l.ancho; x += 8, i++) {
      if (i % 2) mapa(l, x, 2, [".pp.", "pPpp", "pppp", ".pp."], { p: "#e8a2c4", P: "#ffffff" });
      else mapa(l, x, 1, ["..d..", ".dDd.", "ddddd", ".ddd.", "..d.."], { d: "#5a7ad0", D: "#c8e0ff" });
    }
  },
  // Teselia: blanco y negro
  blancoNegro(l) {
    for (let x = 0; x < l.ancho; x++) {
      for (let y = 1; y < 7; y++) {
        const t = (x % 12) / 12;
        const arriba = Math.abs(t - 0.5) * 12 < y - 0.5;
        l.poner(x, y, (Math.floor(x / 12) % 2 === 0) === arriba ? "#2a2a32" : "#f6f6f8");
      }
    }
  },
  // Kalos: la celosía de la Torre Prisma, con puntos dorados en los cruces
  celosia(l) {
    for (let x = 0; x < l.ancho; x++) {
      for (let y = 1; y < 7; y++) {
        const d1 = (x + y) % 6;
        const d2 = (x - y + 600) % 6;
        if (d1 === 0 || d2 === 0) l.poner(x, y, "#6a72b8");
      }
    }
    for (let x = 3; x < l.ancho; x += 6) l.poner(x, 3, "#e8c050");
  },
  // Alola: triángulos, como los de las páginas del pasaporte
  triangulos(l) {
    for (let x = 0; x < l.ancho; x += 8) for (let k = 0; k < 4; k++) rect(l, x + k, 2 + k, 7 - k * 2, 1, (x / 8) % 2 ? "#e2d2ae" : "#d2bc90");
  },
  // Galar: tartán
  tartan(l) {
    for (let x = 0; x < l.ancho; x++) {
      for (let y = 1; y < 7; y++) {
        let c = "#b8343e";
        if (x % 12 < 3) c = "#2e4e98";
        if (y === 3 || y === 4) c = x % 12 < 3 ? "#1e2e60" : "#8e2430";
        if (x % 12 === 7 || y === 1) c = "#f2e6d8";
        l.poner(x, y, c);
      }
    }
  },
  // Paldea: azulejos (blancos con una flor azul y el centro amarillo)
  azulejos(l) {
    for (let x = 0; x < l.ancho; x += 7) {
      rect(l, x, 1, 6, 6, "#fbf6ec");
      mapa(l, x, 1, [".a..a.", "aabbaa", ".bycb.", ".bcyb.", "aabbaa", ".a..a."], { a: "#2e6ab8", b: "#5a92d8", y: "#f2c040", c: "#e8a020" });
      rect(l, x + 6, 1, 1, 6, "#c8b8a0");
    }
  }
};

// Un fondo de región: papel, bandas y los legendarios. Las bandas van delante (la de abajo les tapa
// los pies); los legendarios, en fila a la derecha del centro y metidos por abajo: se les ve de medio
// cuerpo para arriba.
// Lo que se aparta del normal cada legendario: escala (2: cada píxel del sello, 2 × 2), oculto (la parte
// de abajo que queda metida, de 0 a 1) y espejo (dado la vuelta de lado: mirando al otro lado). Para que a
// todos se les vea la cara y algo de cuerpo.
const AJUSTE_SELLO = {
  zekrom: { escala: 2.3 },
  zamazenta: { escala: 1.8 },
  lunala: { oculto: 0.3 },
  zacian: { oculto: 0.36 },
  moltres: { oculto: 0.2, espejo: true },
  zapdos: { oculto: 0.38 },
  kyogre: { oculto: 0.28 },
  hoOh: { oculto: 0.3 },
  lugia: { oculto: 0.3 }
};

// separados: los de esa región, algo más apartados entre sí (si no, se montaban demasiado)
function fondoDeSellos({ comentario, papel, sellos, dibujo, colores, separados = false }) {
  // Grandes (al doble, o lo que diga AJUSTE_SELLO). Un poco montados unos sobre otros (el sello deja
  // mucho margen alrededor del Pokémon)
  const centros = sellos.length === 3 ? [-40, 42, 124] : separados ? [-30, 118] : [-16, 104];
  const capas = sellos.map((nombre, i) => {
    const fig = sello(nombre);
    const { escala = 2, oculto = 0.45, espejo = false } = AJUSTE_SELLO[nombre] || {};
    const [ancho, alto] = [Math.round(fig.ancho * escala), Math.round(fig.alto * escala)];
    return {
      nombre: `sello-${nombre}`, ancho, alto, repetir: "no", recortar: true,
      sitio: { x: centros[i], lado: "centro", y: -Math.round(alto * oculto), desde: "abajo" },
      // Ampliado sin suavizar: cada píxel de la capa toma el del sello que le cae debajo
      pintar(l) {
        for (let y = 0; y < alto; y++) {
          for (let x = 0; x < ancho; x++) {
            const xs = Math.floor((espejo ? ancho - 1 - x : x) / escala);
            const c = fig.pixeles[Math.floor(y / escala) * fig.ancho + xs];
            if (c) l.poner(x, y, c);
          }
        }
      }
    };
  });
  return {
    comentario,
    cielo: papel,
    capas: [banda("banda-arriba", DIBUJOS_BANDA[dibujo], colores, false), banda("banda-abajo", DIBUJOS_BANDA[dibujo], colores, true), ...capas]
  };
}

const REGIONES = {
  kanto: fondoDeSellos({
    comentario: "Kanto: Articuno, Zapdos y Moltres asomando, con bandas de Poké Balls",
    papel: "linear-gradient(105deg, #e8eef8, #f3ede6 50%, #f8e8dc)",
    sellos: ["articuno", "zapdos", "moltres"], dibujo: "pokeballs", colores: { fondo: "#f0e2d6", raya: "#c88a7a" }
  }),
  johto: fondoDeSellos({
    comentario: "Johto: Ho-Oh y Lugia asomando, con bandas de hojas de arce",
    papel: "linear-gradient(105deg, #f8e6cc, #f4ead8 50%, #e6eaf2)",
    sellos: ["hoOh", "lugia"], dibujo: "hojas", colores: { fondo: "#f2e2c6", raya: "#c89a62" }
  }),
  hoenn: fondoDeSellos({
    comentario: "Hoenn: Groudon y Kyogre asomando, con bandas de olas",
    papel: "linear-gradient(105deg, #f6e0d6, #f0ebe6 50%, #dde8f6)",
    sellos: ["groudon", "kyogre"], dibujo: "olas", colores: { fondo: "#a8d4f0", raya: "#3a84c8" }
  }),
  sinnoh: fondoDeSellos({
    comentario: "Sinnoh: Dialga y Palkia asomando, con bandas de diamantes y perlas",
    papel: "linear-gradient(105deg, #e0e6f6, #ede9f2 50%, #f4e4ee)",
    sellos: ["dialga", "palkia"], separados: true, dibujo: "diamantes", colores: { fondo: "#e6e4f2", raya: "#9a9ac8" }
  }),
  teselia: fondoDeSellos({
    comentario: "Teselia: Reshiram y Zekrom asomando, con bandas en blanco y negro",
    papel: "linear-gradient(105deg, #f4f4f6, #ebebee 50%, #dadae2)",
    sellos: ["reshiram", "zekrom"], dibujo: "blancoNegro", colores: { fondo: "#f6f6f8", raya: "#2a2a32" }
  }),
  kalos: fondoDeSellos({
    comentario: "Kalos: Xerneas e Yveltal asomando, con bandas de la celosía de la Torre Prisma",
    papel: "linear-gradient(105deg, #dfe6f6, #ebe8f0 50%, #f4e0e2)",
    sellos: ["xerneas", "yveltal"], dibujo: "celosia", colores: { fondo: "#e4e6f4", raya: "#6a72b8" }
  }),
  alola: fondoDeSellos({
    comentario: "Alola: Solgaleo y Lunala asomando, con bandas de triángulos como las del Pasaporte",
    papel: "linear-gradient(105deg, #f7e8c8, #f4e8da 50%, #e4e2f4)",
    sellos: ["solgaleo", "lunala"], separados: true, dibujo: "triangulos", colores: { fondo: "#efe0c2", raya: "#c8b080" }
  }),
  galar: fondoDeSellos({
    comentario: "Galar: Zacian y Zamazenta asomando, con bandas de tartán",
    papel: "linear-gradient(105deg, #dfe6f6, #ebe8ee 50%, #f4e0e0)",
    sellos: ["zacian", "zamazenta"], dibujo: "tartan", colores: { fondo: "#b8343e", raya: "#5a1a20" }
  }),
  paldea: fondoDeSellos({
    comentario: "Paldea: Koraidon y Miraidon asomando, con bandas de azulejos",
    papel: "linear-gradient(105deg, #f6e0da, #f2e9e6 50%, #e4e0f6)",
    sellos: ["koraidon", "miraidon"], dibujo: "azulejos", colores: { fondo: "#fbf6ec", raya: "#2e6ab8" }
  })
};

// ---------- Los de metal ----------
//
// Los que dan los logros de conseguir 25, 50 y todos los logros (FONDOS_METAL, js/comun/fondos.js):
// fondos lisos de su metal, sin dibujos. Solo la superficie (su color, su textura y sus reflejos) y
// el brillo que la cruza de vez en cuando, como una luz que pasa por encima; el oro y el platino,
// además, con destellos que titilan. Cuanto más alto el logro, más luce.

// Una tesela que se repite a lo ancho y a lo alto, desde arriba a la izquierda
const tesela = (nombre, ancho, alto, pintar) => ({ nombre, ancho, alto, repetir: "xy", sitio: { y: 0, desde: "arriba" }, pintar });

// La chapa cepillada: rayitas largas y claras a lo largo, muy suaves
function cepillado(l, azar, color, a, n) {
  for (let i = 0; i < n; i++) {
    const [x, y, largo] = [Math.floor(azar() * l.ancho), Math.floor(azar() * l.alto), 10 + Math.floor(azar() * 40)];
    for (let k = 0; k < largo; k++) l.poner(x + k, y, color, a);
  }
}

// Puntitos en dos rejillas cruzadas (una a medio paso de la otra), como un tejido fino
function puntitos(l, color, a, paso) {
  for (let y = 0; y < l.alto; y += paso / 2) {
    for (let x = (y / (paso / 2)) % 2 ? paso / 2 : 0; x < l.ancho; x += paso) l.poner(x, y, color, a);
  }
}

// Una chapa batida a martillo: golpecitos redondos, unos junto a otros sin ir en fila, cada uno con su luz arriba a la
// izquierda y su sombra abajo a la derecha
function martillado(l, azar, luz, sombra, aLuz, aSombra) {
  const paso = 16;
  for (let fila = 0; fila * paso < l.alto; fila++) {
    for (let col = 0; col * paso < l.ancho; col++) {
      const cx = col * paso + (fila % 2 ? paso / 2 : 0) + Math.round(azar() * 4 - 2);
      const cy = fila * paso + 8 + Math.round(azar() * 4 - 2);
      const r = 5 + Math.floor(azar() * 3);
      for (let y = -r; y <= r; y++) {
        for (let x = -r; x <= r; x++) {
          const d = Math.hypot(x, y);
          if (d > r + 0.3 || d < r - 1) continue;
          const lado = (x + y) / (d * Math.SQRT2); // -1, arriba a la izquierda; 1, abajo a la derecha
          if (lado < -0.45) l.poner(cx + x, cy + y, luz, aLuz);
          else if (lado > 0.45) l.poner(cx + x, cy + y, sombra, aSombra);
        }
      }
    }
  }
}

// Facetas grandes, como las de una gema tallada: triángulos de tonos un poco distintos, con las
// aristas claras. Tesela de 128 × 64 (casa al repetirse)
function facetas(l, azar) {
  const [w, h] = [32, 16];
  const luces = Array.from({ length: 64 }, () => Math.floor(azar() * 4));
  for (let y = 0; y < l.alto; y++) {
    const fila = Math.floor(y / h);
    const v = (y % h) / h;
    for (let x = 0; x < l.ancho; x++) {
      const xx = x + (fila % 2 ? w / 2 : 0);
      const celda = Math.floor(xx / w);
      const f = (xx % w) / w;
      const sube = Math.abs(f - 0.5) <= v / 2;
      const cual = (fila % 4) * 16 + ((celda * 2 + (sube ? 0 : f < 0.5 ? -1 : 1) + 16) % 8);
      const arista = y % h === 0 || Math.abs(Math.abs(f - 0.5) - v / 2) * w < 0.55;
      if (arista) l.poner(x, y, "#ffffff", 0.32);
      else if (luces[cual]) l.poner(x, y, luces[cual] === 3 ? "#8a90c0" : "#ffffff", luces[cual] === 3 ? 0.07 : luces[cual] * 0.08);
    }
  }
}

// Destellos sueltos por la chapa: cada dibujo, la mitad de ellos (k: cuál), para que se turnen
function destellosSueltos(l, azar, k, colores, n) {
  for (let i = 0; i < n; i++) {
    const [x, y] = [Math.floor(azar() * l.ancho), Math.floor(azar() * l.alto)];
    const color = colores[i % colores.length];
    if (i % 2 === k) destello(l, x, y, [color, "#ffffff"], i % 5 === 0);
  }
}

// El brillo que cruza la chapa: una franja ancha y otra fina, inclinadas, con trama en los bordes,
// en una tira de 512 que se desliza a lo ancho (como hay una sola franja en 512 píxeles, después
// de pasar tarda en volver). colores: el del centro y, si se dan, los de los bordes (el platino los
// abre en los colores del arcoíris)
const ANCHO_BRILLO = 512;
function brilloQuePasa(nombre, color, a, bordes = null) {
  return {
    nombre, ancho: ANCHO_BRILLO, alto: 320, repetir: "x", sitio: { y: 0, desde: "arriba" },
    pintar(l) {
      for (let y = 0; y < l.alto; y++) {
        for (let x = 0; x < l.ancho; x++) {
          // La franja sube hacia la derecha («/»): en la fila y, su centro está más a la izquierda
          const d = ((((x - (110 - y * 0.55)) % ANCHO_BRILLO) + ANCHO_BRILLO * 1.5) % ANCHO_BRILLO) - ANCHO_BRILLO / 2; // da la vuelta
          for (const [centro, ancho] of [[0, 18], [17, 5]]) {
            const t = (d - centro) / (ancho / 2); // de -1 a 1 dentro de la franja
            const fuerza = 1 - Math.abs(t);
            if (fuerza <= 0 || umbral(x, y) >= fuerza * 1.7) continue;
            let c = color;
            if (bordes && Math.abs(t) > 0.3) c = bordes[Math.min(bordes.length - 1, Math.floor(((t + 1) / 2) * bordes.length))];
            l.poner(x, y, c, a);
          }
        }
      }
    }
  };
}

// La animación del brillo: la tira de 512 se desliza entera en una vuelta (suave, sin saltos)
const pasaElBrillo = (nombre, duracion) => ({ nombre: "brillo", eje: "x", duracion, mueve: { [nombre]: [ANCHO_BRILLO, 0] } });

// El reflejo quieto de la chapa: una franja ancha y suave en diagonal (sin píxeles: va encima del color)
const REFLEJO = (color) => `linear-gradient(115deg, transparent 18%, ${color} 34%, transparent 50%, transparent 62%, ${color} 68%, transparent 74%)`;

const METAL = {
  bronce: {
    comentario: "Bronce: una chapa de bronce batida a martillo, con un reflejo en diagonal y un brillo que la cruza de vez en cuando",
    cielo: "linear-gradient(160deg, #e2a873, #bd7640 48%, #8e4e26)",
    tinte: [REFLEJO("rgba(255, 226, 190, 0.28)")],
    capas: [
      brilloQuePasa("brillo", "#ffe6c8", 0.5),
      tesela("martillado", 128, 64, (l, azar) => martillado(l, azar, "#ffdcb0", "#5c2c10", 0.34, 0.24))
    ],
    animacion: pasaElBrillo("brillo", 10)
  },
  plata: {
    comentario: "Plata: una chapa de plata cepillada, con un reflejo en diagonal y un brillo que la cruza de vez en cuando",
    cielo: "linear-gradient(160deg, #e6ebf2, #c3cad7 48%, #a2abbd)",
    tinte: [REFLEJO("rgba(255, 255, 255, 0.38)")],
    capas: [
      brilloQuePasa("brillo", "#ffffff", 0.55),
      tesela("cepillado", 128, 64, (l, azar) => cepillado(l, azar, "#f7f9fc", 0.35, 22))
    ],
    animacion: pasaElBrillo("brillo", 9)
  },
  oro: (() => {
    const destellos = [0, 1].map((k) => tesela(`destellos-${k}`, 128, 96, (l) => destellosSueltos(l, azarFijo("destellos-oro"), k, ["#fff6c8"], 12)));
    return {
      comentario: "Oro: una chapa de oro con puntitos, un reflejo en diagonal, un brillo que la cruza de vez en cuando y destellos que titilan",
      cielo: "linear-gradient(160deg, #f8d466, #e6a92e 48%, #c27e1c)",
      tinte: [REFLEJO("rgba(255, 244, 196, 0.32)")],
      capas: [
        ...destellos,
        brilloQuePasa("brillo", "#fff8dc", 0.55),
        tesela("puntitos", 16, 16, (l) => puntitos(l, "#fff0a0", 0.5, 8))
      ],
      animacion: [pasaElBrillo("brillo", 8), turnos(8, [{ capas: destellos, pasos: ciclo(8, 2) }])]
    };
  })(),
  platino: (() => {
    const destellos = [0, 1].map((k) => tesela(`destellos-${k}`, 128, 96, (l) => destellosSueltos(l, azarFijo("destellos-platino"), k, ["#ff9ec0", "#8ad8ff", "#ffe27a", "#c6a8ff"], 14)));
    return {
      comentario: "Platino: una chapa nacarada con facetas de gema, un brillo con los bordes de arcoíris que la cruza de vez en cuando y destellos de colores que titilan",
      cielo: "linear-gradient(160deg, #f6f2fb, #e0e0f0 45%, #c6c9e0)",
      tinte: ["linear-gradient(115deg, rgba(255, 190, 220, 0.22), rgba(190, 236, 255, 0.18) 50%, rgba(255, 236, 170, 0.2))"],
      capas: [
        ...destellos,
        brilloQuePasa("brillo", "#ffffff", 0.6, ["#ff8fb0", "#ffd27a", "#ffffff", "#7ad6f0", "#a890f0"]),
        tesela("facetas", 128, 64, facetas)
      ],
      animacion: [pasaElBrillo("brillo", 7), turnos(8, [{ capas: destellos, pasos: ciclo(8, 2) }])]
    };
  })()
};

// ---------- A pintar ----------
//
// Todos los fondos en una lista: { id (el de js/comun/fondos.js), comentario, cielo (opaco),
// tinte (opcional, encima del cielo), capas, animacion }. Los archivos: <grupo>-<id>-<capa>.png

// Los de metal se llaman como siempre (plata, oro, platino: es lo que guarda el perfil), sin el grupo. Los que llevan enPausa no se generan
const deGrupo = (grupo, lista, conGrupo = true) => Object.entries(lista).filter(([, fondo]) => !fondo.enPausa).map(([id, fondo]) => ({
  ...fondo,
  id: conGrupo ? `${grupo}-${id}` : id,
  cielo: fondo.cielo || (fondo.cieloDeDia ? CIELO_DE_DIA : null),
  // (los tejidos, con su tela de punto debajo de todo)
  capas: [...fondo.capas, ...(fondo.cieloDeDia ? [fondo.tejido ? NUBES_DE_DIA_TEJIDO : NUBES_DE_DIA] : []), ...(fondo.tejido ? [capaDeTela(fondo.tejido, fondo.fuerzaTela)] : [])]
    .map((capa) => ({ ...capa, archivo: `${grupo}-${id}-${capa.archivo || capa.nombre}` }))
}));

const FONDOS = [...deGrupo("metal", METAL, false), ...deGrupo("region", REGIONES), ...deGrupo("eevee", conTelaDeEevee(EEVEE)), ...deGrupo("tienda", TIENDA)];
for (const fondo of FONDOS) if (!fondo.cielo) throw new Error(`${fondo.id}: le falta el cielo`);

// Cada capa, pintada una vez (dos capas pueden usar el mismo dibujo: las bombillas del casino)
const dibujos = new Map();
for (const fondo of FONDOS) {
  for (const capa of fondo.capas) {
    if (!capa.pintar) continue;
    const l = lienzo(capa.ancho, capa.alto, capa.repetir === "xy" || capa.repetir === "y", !capa.recortar && capa.repetir !== "y", Boolean(fondo.tejido));
    capa.pintar(l, azarFijo(capa.archivo));
    if (fondo.tejido && capa.nombre !== CAPA_PUNTO && !capa.sinBordar) {
      bordarDibujo(l.datos, l.costuras, capa.ancho, capa.alto, {
        envolverX: !capa.recortar && (capa.repetir === "x" || capa.repetir === "xy"), envolverY: capa.repetir === "xy" || capa.repetir === "y",
        sinCostura: capa.sinCostura, hilo: capa.hilo, contornoClaro: capa.contornoClaro || fondo.contornoClaro, cortes: cortesDe(capa)
      });
    }
    // Las esquinas (recortar): si algo toca el borde de dentro (el que da al centro de la tarjeta), ahí
    // se corta en seco. Aviso, para darle más sitio
    if (capa.recortar && capa.nombre.startsWith("esquina")) {
      const tocan = [];
      const opaco = (x, y) => l.datos[(y * capa.ancho + x) * 4 + 3] > 40;
      const xDentro = capa.sitio.lado === "derecha" ? 0 : capa.ancho - 1;
      const yDentro = capa.sitio.desde === "abajo" ? 0 : capa.alto - 1;
      for (let y = 0; y < capa.alto; y++) if (opaco(xDentro, y)) { tocan.push("lado"); break; }
      for (let x = 0; x < capa.ancho; x++) if (opaco(x, yDentro)) { tocan.push(capa.sitio.desde === "abajo" ? "arriba" : "abajo"); break; }
      if (tocan.length) console.log(`Aviso: ${capa.archivo} se corta por ${tocan.join(" y ")}`);
    }
    dibujos.set(capa.archivo, l.datos);
    writeFileSync(join(CARPETA, `${capa.archivo}.png`), png(capa.ancho, capa.alto, l.datos));
  }
}
// La tela de los fondos de tipo (esos son de CSS: css/amigos.css, .fondo-tipo; 2026-12-03, en tejido
// como los demás, pedido): el punto de media, el mismo para los dieciocho, debajo del mosaico del icono
{
  const capa = capaDeTela("media");
  const l = lienzo(capa.ancho, capa.alto, true, true);
  capa.pintar(l);
  writeFileSync(join(CARPETA, "tipo-punto.png"), png(capa.ancho, capa.alto, l.datos));
}
console.log(`${dibujos.size} dibujos en ${CARPETA}`);
for (const archivo of readdirSync(CARPETA)) {
  const [, nombre] = /^((?:metal|region|eevee|tienda)-.*)\.png$/.exec(archivo) || [];
  if (nombre && !dibujos.has(nombre)) {
    unlinkSync(join(CARPETA, archivo));
    console.log(`Ya no se usa: ${archivo} (borrado)`);
  }
}

// ---------- El CSS ----------

// Cada imagen lleva detrás una huella de su contenido (?v=...): las imágenes se guardan un día en el
// navegador (_headers), así que al retocar una cambia su dirección y todos ven la nueva al momento.
const huellas = new Map();
const huella = (archivo) => {
  if (!huellas.has(archivo)) huellas.set(archivo, createHash("sha1").update(readFileSync(join(CARPETA, `${archivo}.png`))).digest("hex").slice(0, 8));
  return huellas.get(archivo);
};

const QUIEN = ":is(.ficha-jugador, .perfil-fondo, .perfil-cabeza, .logro-premio, .tienda-muestra, .lleva-fondo)";
const px = (n) => (n === 0 ? "0" : `calc(${Math.round(n * 100) / 100} * var(--px))`);
const REPETIR = { x: "repeat-x", y: "repeat-y", xy: "repeat", no: "no-repeat" };

// Las animaciones de un fondo («animacion»: una o una lista). Cada una con su duración, cómo avanza
// (pasos: a saltos iguales; si no, en línea entre sus paradas) y el eje que mueve ("x", "y" o, si no
// lo dice, los dos). Con dos (una en "x" y otra en "y") cada eje lleva su ritmo: los fantasmas van
// de lado despacio mientras suben y bajan más deprisa. Lo que desplaza a cada capa es su «mueve» o,
// si la animación trae el suyo, el de ahí (por el nombre de la capa).
const animacionesDe = (fondo) => (fondo.animacion ? [].concat(fondo.animacion) : []);

// Dos animaciones no pueden mover el mismo eje: el navegador solo hace caso a la última y lo de las otras se queda quieto (en «Viento de
// algodón», las ráfagas). Si hace falta, se juntan en una
for (const fondo of FONDOS) {
  const ejes = animacionesDe(fondo).flatMap(({ eje }) => (eje === "x" || eje === "y" ? [eje] : ["x", "y"]));
  if (new Set(ejes).size < ejes.length) throw new Error(`${fondo.id}: dos animaciones mueven el mismo eje`);
}

// Lo que va debajo de las capas: los tintes, si los hay, y el cielo (opaco, el último)
const debajoDe = (fondo) => [...(fondo.tinte || []), fondo.cielo];

// Lo que se ha desplazado una capa en ese momento de la vuelta (0…1) de esa animación
function desplazado(capa, t, animacion) {
  const mueve = animacion.mueve ? animacion.mueve[capa.nombre] : capa.mueve;
  if (!mueve) return [0, 0];
  if (typeof mueve === "function") return mueve(t);
  return [mueve[0] * t, mueve[1] * t];
}

// Dónde va una capa, ya desplazada: [derecha, abajo] en píxeles del dibujo (o solo un eje)
function sitioDe(capa, [dx, dy], eje = "xy") {
  // Las finas dicen su sitio en CSS tal cual (no se mueven)
  if (capa.donde) return eje === "x" ? capa.donde.x : eje === "y" ? capa.donde.y : `${capa.donde.x} ${capa.donde.y}`;
  // foto: alrededor de la foto, y tantas veces su tamaño (la lente de la Pokédex); la sigue aunque cambie el tamaño de la letra. Dónde va
  // y cuánto mide, --foto-x y --foto-lado: lo de la fila de «Amigos», si no se dice otra cosa (css/amigos.css, la portada). No se mueve
  if (capa.sitio.foto) {
    const [horizontal, vertical] = [`left calc(var(--foto-x, 2.29rem) - var(--foto-lado, 3.25rem) * ${capa.sitio.foto / 2})`, "top var(--foto-y, 50%)"];
    return eje === "x" ? horizontal : eje === "y" ? vertical : `${horizontal} ${vertical}`;
  }
  dy += apartadaDe(capa);
  const { x = 0, y = 0, lado = "izquierda", desde = "arriba" } = capa.sitio;
  // lado "centro": centrada (x, lo que se aparta del centro hacia la derecha)
  // (sin «+ 0»: calc(50% + 0) no vale, y entonces el navegador tira la posición de todas las capas)
  const centrada = Math.round((x + dx) * 100) === 0 ? "left 50%" : `left calc(50% + ${px(x + dx)})`;
  const horizontal = lado === "derecha" ? `right ${px(x - dx)}` : lado === "centro" ? centrada : `left ${px(x + dx)}`;
  // tope (en las que van desde abajo): hasta dónde llega lo más alto de su grupo, en píxeles desde abajo. La fila de
  // «Amigos» mide 4,2rem y la letra encoge con la ventana (hasta 12px: 50px de fila), pero el píxel no: en una ventana
  // baja, el Heliolisk de «Baño de sol» se quedaba sin cabeza. Así, en las tarjetas más bajas que eso, el grupo entero
  // se hunde lo justo para que no se corte por arriba (y lo de abajo, la roca, se sale por abajo). El 100% de una capa
  // es el alto de la tarjeta menos el suyo. (Las apartadas, tal cual: si no, el min() las sacaría a la vista)
  const hunde = desde === "abajo" && capa.sitio.tope && Math.abs(dy) < FUERA / 2;
  const sobra = y - dy + capa.alto - capa.sitio.tope - 1;
  // desde "medio": centrada a lo alto (y, lo que se aparta del centro hacia abajo)
  const vertical = desde === "medio" ? (Math.round((y + dy) * 100) === 0 ? "top 50%" : `top calc(50% + ${px(y + dy)})`) : hunde
    ? `bottom min(calc(${y - dy} * var(--px)), calc(100% ${sobra < 0 ? "-" : "+"} ${Math.abs(sobra)} * var(--px)))`
    : desde === "abajo" ? `bottom ${px(y - dy)}` : `top ${px(y + dy)}`;
  return eje === "x" ? horizontal : eje === "y" ? vertical : `${horizontal} ${vertical}`;
}

function posiciones(fondo, t, animacion = null, eje = "xy") {
  const capas = fondo.capas.map((capa) => sitioDe(capa, animacion ? desplazado(capa, t, animacion) : [0, 0], eje));
  return [...capas, ...debajoDe(fondo).map(() => (eje === "xy" ? "0 0" : "0"))].join(", ");
}

const css = [
  `/* Fondos en pixel art de la tarjeta de jugador: los de metal, de región, de Eevee y de la Tienda.
   GENERADO por herramientas/generar-fondos-pixel.mjs: no se toca a mano, se cambia allí y se
   vuelve a ejecutar. Los dibujos están en img/fondos/ (metal-*.png, region-*.png, tienda-*.png...).

   Cada píxel del dibujo mide --px: 2px en las tarjetas grandes y 1px en las muestras y franjas
   (así caben enteros). Se amplían sin suavizar, como el escenario de «Combates». Lo que se mueve
   desplaza sus capas a saltos de un píxel o cambia de dibujo de golpe. Debajo de todo, el cielo de
   cada uno, opaco: se ven igual con cualquier tema (la letra de encima, en css/amigos.css). */

.fondo-pixel {
  --px: 2px;
  /* Lo fino (los sellos de Alola): un píxel de pantalla por píxel donde --px es 2, y uno donde es 1 */
  --px-fino: max(1px, calc(var(--px) / 2));
  /* Los sellos de los fondos de región, en alto: en la tarjeta de «Amigos», junto al nombre (lo de
     abajo, a 92 px del borde, queda encima de la franja de los contadores) */
  --sello-y: calc(100% - 92px);
  image-rendering: pixelated;
}

:is(.tienda-muestra, .perfil-fondo, .logro-premio, .lleva-fondo).fondo-pixel {
  --px: 1px;
  /* Los sellos de los fondos de región: aquí, centrados entre las dos bandas */
  --sello-y: 50%;
}

/* image-rendering se hereda: que no pase a las fotos de dentro (sin especificidad, así lo que
   ya diga cada foto sigue mandando) */
:where(.fondo-pixel) * {
  image-rendering: auto;
}
`
];

for (const fondo of FONDOS) {
  const imagenes = [...fondo.capas.map((capa) => `url("../img/fondos/${capa.archivo}.png?v=${huella(capa.archivo)}")`), ...debajoDe(fondo)];
  const fino = (n) => `calc(${n} * var(--px-fino))`;
  const tamanos = [...fondo.capas.map((capa) => capa.tamano || (capa.sitio.foto ? `calc(var(--foto-lado, 3.25rem) * ${capa.sitio.foto}) calc(var(--foto-lado, 3.25rem) * ${capa.sitio.foto})` : capa.fino ? `${fino(capa.ancho)} ${fino(capa.alto)}` : `${px(capa.ancho)} ${px(capa.alto)}`)), ...debajoDe(fondo).map(() => "auto")];
  const repetir = [...fondo.capas.map((capa) => REPETIR[capa.repetir]), ...debajoDe(fondo).map(() => "no-repeat")];
  const reglas = [
    `  background-image:\n    ${imagenes.join(",\n    ")};`,
    `  background-size: ${tamanos.join(", ")};`,
    `  background-position: ${posiciones(fondo, 0)};`,
    `  background-repeat: ${repetir.join(", ")};`
  ];
  const animaciones = animacionesDe(fondo);
  let fotogramas = "";
  if (animaciones.length) {
    const nombre = (animacion) => `fondo-${fondo.id}${animacion.nombre ? `-${animacion.nombre}` : ""}`;
    const PROPIEDAD = { x: "background-position-x", y: "background-position-y", xy: "background-position" };
    reglas.push(`  animation: ${animaciones
      .map((animacion) => `${nombre(animacion)} ${animacion.duracion}s ${animacion.pasos ? `steps(${animacion.pasos})` : "linear"} infinite`)
      .join(", ")};`);
    fotogramas = animaciones.map((animacion) => {
      const eje = animacion.eje || "xy";
      const paradas = [...new Set(animacion.paradas || [0, 1])].sort((a, b) => a - b);
      return `\n@keyframes ${nombre(animacion)} {\n${paradas
        .map((t) => `  ${Math.round(t * 1e6) / 1e4}% { ${PROPIEDAD[eje]}: ${posiciones(fondo, t, animacion, eje)}; }`)
        .join("\n")}\n}\n`;
    }).join("");
  }
  css.push(`/* ${fondo.comentario} */\n${QUIEN}.fondo-${fondo.id} {\n${reglas.join("\n")}\n}\n${fotogramas}`);
  // En la ficha del perfil, los que lo piden (las regiones) cambian de tamaño y de sitio
  if (fondo.vertical) {
    const dondeV = fondo.capas.map((capa) => (capa.vertical ? capa.vertical.css : sitioDe(capa, [0, 0])));
    const tamV = fondo.capas.map((capa, i) => (capa.vertical ? capa.vertical.tamano : tamanos[i]));
    css.push(`.perfil-ficha.fondo-${fondo.id} {\n  background-size: ${[...tamV, ...debajoDe(fondo).map(() => "auto")].join(", ")};\n  background-position: ${[...dondeV, ...debajoDe(fondo).map(() => "0 0")].join(", ")};\n}\n`);
  }
}

const animados = FONDOS.filter((fondo) => animacionesDe(fondo).length).map((fondo) => `.fondo-${fondo.id}`);
css.push(`@media (prefers-reduced-motion: reduce) {\n  ${QUIEN}:is(${animados.join(", ")}) {\n    animation: none;\n  }\n}\n`);
writeFileSync(ARCHIVO_CSS, css.join("\n"));
console.log(`CSS en ${ARCHIVO_CSS}`);

// ---------- La muestra ----------
//
// Cada fondo como se ve en la web, en píxeles del dibujo: la tarjeta de «Amigos» y la ficha del
// perfil (a 2 px por píxel) y la muestra de la Tienda (a 1 px). Encima, en gris, lo que lo tapa:
// la foto, el nombre y el título, la franja de los contadores, las cifras y el botón.

// Un color de CSS (#rrggbb, rgb(), rgba() o transparent) → [r, g, b, a]
function colorCss(texto) {
  texto = texto.trim();
  if (texto === "transparent") return [0, 0, 0, 0];
  if (texto.startsWith("#")) return [...rgb(texto), 1];
  const [r, g, b, a = 1] = /\(([^)]*)\)/.exec(texto)[1].split(",").map(Number);
  return [r, g, b, a];
}

// Un degradado lineal como función (x, y, ancho, alto) → [r, g, b, a]; los radiales, null (la
// muestra no los pinta)
function degradado(css) {
  const dentro = /^linear-gradient\((.*)\)$/.exec(css.trim());
  if (!dentro) return null;
  const trozos = [];
  let [nivel, actual] = [0, ""];
  for (const c of dentro[1]) {
    if (c === "(") nivel++;
    if (c === ")") nivel--;
    if (c === "," && !nivel) {
      trozos.push(actual.trim());
      actual = "";
    } else actual += c;
  }
  trozos.push(actual.trim());
  const DIRECCIONES = { "to top": 0, "to right": 90, "to bottom": 180, "to left": 270 };
  let angulo = 180;
  if (trozos[0] in DIRECCIONES) angulo = DIRECCIONES[trozos.shift()];
  else if (/deg$/.test(trozos[0])) angulo = parseFloat(trozos.shift());
  const paradas = trozos.map((trozo) => {
    const donde = /\s([\d.]+)%$/.exec(trozo);
    return { color: colorCss(donde ? trozo.slice(0, donde.index) : trozo), donde: donde ? Number(donde[1]) / 100 : null };
  });
  paradas[0].donde ??= 0;
  paradas[paradas.length - 1].donde ??= 1;
  paradas.forEach((parada, i) => {
    if (parada.donde !== null) return;
    const a = paradas.findLastIndex((p, k) => k < i && p.donde !== null);
    const b = paradas.findIndex((p, k) => k > i && p.donde !== null);
    parada.donde = paradas[a].donde + ((paradas[b].donde - paradas[a].donde) * (i - a)) / (b - a);
  });
  const rad = (angulo * Math.PI) / 180;
  return (x, y, ancho, alto) => {
    const largo = Math.abs(ancho * Math.sin(rad)) + Math.abs(alto * Math.cos(rad));
    const t = 0.5 + ((x - ancho / 2) * Math.sin(rad) - (y - alto / 2) * Math.cos(rad)) / largo;
    if (t <= paradas[0].donde) return paradas[0].color;
    const k = paradas.findIndex((p) => p.donde >= t);
    if (k < 0) return paradas[paradas.length - 1].color;
    const [p, q] = [paradas[k - 1], paradas[k]];
    const f = (t - p.donde) / Math.max(1e-6, q.donde - p.donde);
    return p.color.map((v, n) => v + (q.color[n] - v) * f);
  };
}

// El fondo pintado en una tarjeta de ancho × alto píxeles del dibujo, en ese momento de su animación.
// Con capas finas, la tarjeta se pinta en píxeles de pantalla (k por cada uno del dibujo; pxCss, lo
// que mide en ella un píxel del dibujo): devuelve también ese k.
function componer(fondo, TW0, TH0, momento, pxCss = 1, vista = "") {
  const k = fondo.capas.some((capa) => capa.fino) ? pxCss : 1;
  const [TW, TH] = [TW0 * k, TH0 * k];
  const tarjeta = Array.from({ length: TW * TH }, () => [0, 0, 0]);
  const mezclar = (k, color, a) => {
    const c = tarjeta[k];
    tarjeta[k] = [0, 1, 2].map((n) => color[n] * a + c[n] * (1 - a));
  };
  for (const css of [...debajoDe(fondo)].reverse()) {
    const color = degradado(css);
    if (!color) continue;
    for (let ty = 0; ty < TH; ty++) {
      for (let tx = 0; tx < TW; tx++) {
        const [r, g, b, a] = color((tx + 0.5) / k, (ty + 0.5) / k, TW0, TH0);
        mezclar(ty * TW + tx, [r, g, b], a);
      }
    }
  }
  for (const capa of [...fondo.capas].reverse()) {
    const datos = dibujos.get(capa.archivo);
    const { x = 0, y = 0, lado = "izquierda", desde = "arriba" } = capa.sitio;
    const [dx, dy] = animacionesDe(fondo).reduce(([sx, sy], animacion) => {
      const [ax, ay] = desplazado(capa, momento, animacion);
      return [sx + (animacion.eje === "y" ? 0 : ax), sy + (animacion.eje === "x" ? 0 : ay)];
    }, [0, apartadaDe(capa)]);
    // Las finas: a un píxel de pantalla por píxel (o más, donde --px es más), en su sitio en pantalla
    if (capa.fino) {
      const [fx0, fy0, f] = capa.donde.muestra(vista, TW, TH);
      for (let ty = 0; ty < TH; ty++) {
        for (let tx = 0; tx < TW; tx++) {
          let [sx, sy] = [Math.floor((tx - fx0) / f), Math.floor((ty - fy0) / f)];
          if (capa.repetir === "x") sx = vuelta(sx, capa.ancho);
          if (sx < 0 || sy < 0 || sx >= capa.ancho || sy >= capa.alto) continue;
          const j = (sy * capa.ancho + sx) * 4;
          if (datos[j + 3]) mezclar(ty * TW + tx, [datos[j], datos[j + 1], datos[j + 2]], datos[j + 3] / 255);
        }
      }
      continue;
    }
    // Las que ocupan toda la tarjeta (el destello de la tormenta): su color, si está a la vista
    if (capa.tamano) {
      if (y + dy !== 0) continue;
      for (let k = 0; k < TW * TH; k++) mezclar(k, datos, datos[3] / 255);
      continue;
    }
    const x0 = Math.round(capa.sitio.foto ? 35 - capa.ancho / 2 : lado === "derecha" ? TW0 - capa.ancho - (x - dx) : lado === "centro" ? (TW0 - capa.ancho) / 2 + x + dx : x + dx);
    // (las de «tope», hundidas en las tarjetas bajas, como en el CSS: ver sitioDe)
    const hunde = desde === "abajo" && capa.sitio.tope && Math.abs(dy) < FUERA / 2 ? Math.max(0, capa.sitio.tope + 1 - TH0) : 0;
    const y0 = Math.round(capa.sitio.foto ? (TH0 - capa.alto) / 2 : desde === "medio" ? (TH0 - capa.alto) / 2 + y + dy : desde === "abajo" ? TH0 - capa.alto - (y - dy) + hunde : y + dy);
    for (let ty = 0; ty < TH; ty++) {
      for (let tx = 0; tx < TW; tx++) {
        let sx = Math.floor(tx / k) - x0;
        let sy = Math.floor(ty / k) - y0;
        if (capa.repetir === "x" || capa.repetir === "xy") sx = vuelta(sx, capa.ancho);
        if (capa.repetir === "y" || capa.repetir === "xy") sy = vuelta(sy, capa.alto);
        if (sx < 0 || sy < 0 || sx >= capa.ancho || sy >= capa.alto) continue;
        const j = (sy * capa.ancho + sx) * 4;
        if (datos[j + 3]) mezclar(ty * TW + tx, [datos[j], datos[j + 1], datos[j + 2]], datos[j + 3] / 255);
      }
    }
  }
  return { tarjeta, k };
}

// Los sitios (px: lo que mide ahí un píxel del dibujo), con lo que va encima: [forma, x, y, ancho o
// radio, alto, color, opacidad]
const SITIOS = [
  { vista: "normal", ancho: 150, alto: 92, px: 2, encima: [
    ["disco", 27, 27, 19, 0, "#7c818c", 1], ["caja", 53, 9, 46, 10, "#f2f2f2", 0.55], ["caja", 53, 23, 38, 8, "#8a7cc0", 0.8],
    ["caja", 8, 53, 134, 31, "#2a2827", 1]
  ] },
  { vista: "vertical", ancho: 152, alto: 256, px: 2, encima: [
    ["disco", 76, 42, 30, 0, "#7c818c", 1], ["caja", 52, 77, 48, 15, "#f2f2f2", 0.55], ["caja", 56, 96, 40, 10, "#8a7cc0", 0.8],
    ["caja", 8, 114, 136, 51, "#000000", 0.35], ["caja", 8, 227, 136, 21, "#50bed7", 1]
  ] },
  { vista: "horizontal", ancho: 260, alto: 80, px: 1, encima: [] },
  // La portada de tu perfil (y la del probador de la Tienda): ancha, a 2 px (900 × 168 en pantalla);
  // la foto a la izquierda, el nombre y, a la derecha, los tipos de locke y las cifras
  { vista: "portada", ancho: 450, alto: 84, px: 2, encima: [
    ["disco", 38, 42, 28, 0, "#7c818c", 1], ["caja", 75, 22, 110, 11, "#f2f2f2", 0.55], ["caja", 75, 37, 80, 7, "#8a7cc0", 0.8],
    ["caja", 305, 11, 135, 62, "#000000", 0.3]
  ] },
  // Una fila de la lista de amigos: baja y alargada, a 1 px; la foto, el nombre y el marcador
  { vista: "fila", ancho: 340, alto: 67, px: 1, encima: [
    ["disco", 33, 33, 22, 0, "#7c818c", 1], ["caja", 66, 16, 100, 11, "#f2f2f2", 0.55], ["caja", 66, 34, 70, 8, "#8a7cc0", 0.8],
    ["caja", 292, 18, 38, 30, "#f2f2f2", 0.45]
  ] },
  // La misma fila en una ventana baja: la fila mide 4,2rem y la letra encoge con la ventana hasta 12px (50 px de fila);
  // el píxel del dibujo, no (lo de arriba de 50 px se corta)
  { vista: "fila-baja", ancho: 340, alto: 50, px: 1, encima: [
    ["disco", 25, 25, 17, 0, "#7c818c", 1], ["caja", 50, 12, 75, 8, "#f2f2f2", 0.55], ["caja", 50, 26, 52, 6, "#8a7cc0", 0.8],
    ["caja", 302, 13, 29, 23, "#f2f2f2", 0.45]
  ] }
];

const carpetaMuestra = process.argv[2];
if (carpetaMuestra) {
  const soloEstos = process.argv[3] ? process.argv[3].split(",") : null;
  const momento = Number(process.argv[4]) || 0;
  const ESCALA = Number(process.argv[5]) || 2;
  const elegidos = FONDOS.filter((fondo) => !soloEstos || soloEstos.some((parte) => fondo.id.includes(parte)));
  const HUECO = 4;
  const ancho = (SITIOS.reduce((suma, sitio) => suma + sitio.ancho + HUECO, 0) - HUECO) * ESCALA;
  const altoFila = Math.max(...SITIOS.map((sitio) => sitio.alto)) + HUECO;
  const alto = altoFila * ESCALA * elegidos.length;
  const muestra = new Uint8Array(ancho * alto * 4).fill(60);
  elegidos.forEach((fondo, fila) => {
    let x0 = 0;
    for (const sitio of SITIOS) {
      const { tarjeta, k: sub } = componer(fondo, sitio.ancho, sitio.alto, momento, sitio.px, sitio.vista);
      const [TWs, THs] = [sitio.ancho * sub, sitio.alto * sub];
      for (const [forma, fx, fy, fa, fh, color, a] of sitio.encima) {
        const c = rgb(color);
        for (let ty = 0; ty < THs; ty++) {
          for (let tx = 0; tx < TWs; tx++) {
            const [ux, uy] = [(tx + 0.5) / sub, (ty + 0.5) / sub];
            const dentro = forma === "disco"
              ? (ux - fx) ** 2 + (uy - fy) ** 2 <= fa * fa
              : ux >= fx && ux < fx + fa && uy >= fy && uy < fy + fh;
            if (!dentro) continue;
            const kk = ty * TWs + tx;
            tarjeta[kk] = tarjeta[kk].map((v, n) => c[n] * a + v * (1 - a));
          }
        }
      }
      for (let ty = 0; ty < sitio.alto * ESCALA; ty++) {
        for (let tx = 0; tx < sitio.ancho * ESCALA; tx++) {
          const c = tarjeta[Math.floor((ty * sub) / ESCALA) * TWs + Math.floor((tx * sub) / ESCALA)];
          const k = ((fila * altoFila * ESCALA + ty) * ancho + x0 * ESCALA + tx) * 4;
          muestra.set([...c.map(Math.round), 255], k);
        }
      }
      x0 += sitio.ancho + HUECO;
    }
  });
  writeFileSync(join(carpetaMuestra, "muestra-fondos-pixel.png"), png(ancho, alto, muestra));
  console.log(`Muestra en ${join(carpetaMuestra, "muestra-fondos-pixel.png")}`);
}
