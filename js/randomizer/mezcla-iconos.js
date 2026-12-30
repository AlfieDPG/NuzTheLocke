// ---------- La mezcla con Boundless Black 2: el icono del tipo hada ----------
//
// Los iconos de los tipos llevan el nombre escrito, en el idioma de cada juego: son los de la ROM de cada uno. El del tipo
// hada, que en la 5.ª generación no existía, lo dibuja la web con las mismas medidas: el marco, el fondo y las letras blancas
// con su sombra. Va en dos hojas (la de los menús y la de los combates), en el sitio que usa el programa del hack, con los
// dos rosas que él pone en la paleta.

import { leerNarc, crearNarc } from "./rom-nds.js";

// De cada hoja: la paleta (la del hack) y dónde va el icono (en qué archivo y en qué cuadrito empieza)
export const ICONOS = {
  "a/0/8/2": { paleta: 33, archivo: 51, desde: 0 },
  "a/1/2/5": { paleta: 22, archivo: 23, desde: 136 }
};

const ANCHO = 32;
const ALTO = 16;
const MARGEN = 1; // las filas vacías de arriba y de abajo
const FONDO = 8;
const MARCO = 9;
const LETRA = 15;
const SOMBRA = 14;
const FILA_LETRAS = 4;
const CABECERA = 0x30; // lo que va delante de los dibujos en el archivo

const LETRAS = {
  A: [".##.", "#..#", "#..#", "####", "#..#", "#..#", "#..#"],
  D: ["###.", "#..#", "#..#", "#..#", "#..#", "#..#", "###."],
  E: ["###", "#..", "#..", "##.", "#..", "#..", "###"],
  F: ["###", "#..", "#..", "##.", "#..", "#..", "#.."],
  H: ["#..#", "#..#", "#..#", "####", "#..#", "#..#", "#..#"],
  I: ["#", "#", "#", "#", "#", "#", "#"],
  L: ["#..", "#..", "#..", "#..", "#..", "#..", "###"],
  O: [".##.", "#..#", "#..#", "#..#", "#..#", "#..#", ".##."],
  R: ["###.", "#..#", "#..#", "###.", "#.#.", "#..#", "#..#"],
  T: ["###", ".#.", ".#.", ".#.", ".#.", ".#.", ".#."],
  Y: ["#.#", "#.#", "#.#", ".#.", ".#.", ".#.", ".#."],
  ".": [".", ".", ".", ".", ".", ".", "#"]
};
const TILDES = { É: "E" };

// El dibujo, un número de color por punto. palabra: en mayúsculas
function dibujar(palabra) {
  const puntos = new Uint8Array(ANCHO * ALTO);
  for (let y = MARGEN; y < ALTO - MARGEN; y++) {
    for (let x = 0; x < ANCHO; x++) {
      const borde = x === 0 || x === ANCHO - 1 || y === MARGEN || y === ALTO - MARGEN - 1;
      puntos[y * ANCHO + x] = borde ? MARCO : FONDO;
    }
  }
  const letras = [...palabra].map((c) => ({ dibujo: LETRAS[TILDES[c] || c], tilde: c in TILDES })).filter(({ dibujo }) => dibujo);
  const hueco = 2; // la sombra y un punto
  const largo = letras.reduce((t, { dibujo }) => t + dibujo[0].length + hueco, -hueco);
  const entre = largo > ANCHO - 6 ? 1 : hueco;
  let x = Math.floor((ANCHO - letras.reduce((t, { dibujo }) => t + dibujo[0].length + entre, -entre)) / 2);
  const blancos = [];
  for (const { dibujo, tilde } of letras) {
    dibujo.forEach((fila, y) => [...fila].forEach((c, i) => c === "#" && blancos.push([x + i, FILA_LETRAS + y])));
    if (tilde) blancos.push([x + 1, FILA_LETRAS - 2]);
    x += dibujo[0].length + entre;
  }
  for (const [px, py] of blancos) for (const [dx, dy] of [[1, 0], [0, 1], [1, 1]]) puntos[(py + dy) * ANCHO + px + dx] = SOMBRA;
  for (const [px, py] of blancos) puntos[py * ANCHO + px] = LETRA;
  return puntos;
}

// La hoja del juego (un NARC) con la paleta del hack y el icono del tipo hada
export function ponerIconos(ruta, suya, delHack, palabra) {
  const { paleta, archivo, desde } = ICONOS[ruta];
  const narc = leerNarc(suya);
  narc.archivos[paleta] = leerNarc(delHack).archivos[paleta];
  const hoja = narc.archivos[archivo];
  // De puntos a cuadritos de 8×8 (4 bits por punto)
  dibujar(palabra).forEach((color, i) => {
    const [x, y] = [i % ANCHO, Math.floor(i / ANCHO)];
    const cuadrito = desde + (y >> 3) * (ANCHO / 8) + (x >> 3);
    const donde = CABECERA + cuadrito * 32 + (y & 7) * 4 + ((x & 7) >> 1);
    hoja[donde] = x & 1 ? (hoja[donde] & 0x0f) | (color << 4) : (hoja[donde] & 0xf0) | color;
  });
  return crearNarc(narc);
}
