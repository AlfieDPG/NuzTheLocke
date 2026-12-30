// Genera img/pruebas/<tipo>.svg: el cristal Z de cada prueba de Alola, que hace de medalla en Sol / Luna y Ultrasol /
// Ultraluna (js/comun/medallas.js). Una gema del color del tipo con su símbolo (img/tipos); las de las grandes pruebas
// (los kahunas), con el borde de oro.
// Y img/pruebas/altas/<tipo>.svg: la misma gema puesta de pie (2:3). Desde el 2026-12-30 es la que se usa en toda la web
// (nació para la tarjeta de un locke, donde van las doce en una fila); la ancha se ha quedado sin usar.
//
// Uso: node herramientas/generar-pruebas.mjs

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { coloresTipo } from "../js/comun/tipos.js";

const raiz = new URL("../", import.meta.url);
const GRANDES = new Set(["fighting", "rock", "dark", "ground"]);
const TIPOS = ["normal", "fighting", "water", "fire", "grass", "rock", "electric", "ghost", "dark", "dragon", "ground", "fairy"];

const mezcla = (color, otro, cuanto) => {
  const n = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  const [a, b] = [n(color), n(otro)];
  return `#${a.map((v, i) => Math.round(v + (b[i] - v) * cuanto).toString(16).padStart(2, "0")).join("")}`;
};

// La gema: ocho puntas y, dentro, la cara grande donde va el símbolo (lado: lo que mide). borde y canto: el grosor de la
// línea oscura y de la de color; talla: lo que encogen las facetas para dejar ver el canto; brillo: el reflejo de arriba
const ANCHA = {
  ancho: 120, lado: 50, borde: 10, canto: 4, talla: ".93", brillo: "M31 27L58 11L50 20L34 30Z",
  fuera: [[60, 6], [92, 24], [115, 60], [92, 96], [60, 114], [28, 96], [5, 60], [28, 24]],
  dentro: [[60, 25], [81, 37], [95, 60], [81, 83], [60, 95], [39, 83], [25, 60], [39, 37]]
};
const ALTA = {
  ancho: 80, lado: 54, borde: 9, canto: 3, talla: ".93 .95", brillo: "M10 30L38 10L32 19L13 35Z",
  fuera: [[40, 5], [74, 28], [74, 60], [74, 92], [40, 115], [6, 92], [6, 60], [6, 28]],
  dentro: [[40, 18], [66, 36], [67, 60], [66, 84], [40, 102], [14, 84], [13, 60], [14, 36]]
};
// Cuánta luz (o sombra, en negativo) da en cada faceta, desde la de arriba a la derecha
const LUZ = [0.34, 0.08, -0.2, -0.36, -0.26, -0.08, 0.28, 0.55];
const puntos = (lista) => lista.map((p) => p.join(" ")).join("L");

function cristal(tipo, { ancho, lado, borde, canto: grosorCanto, talla, brillo, fuera, dentro }) {
  const color = coloresTipo[tipo];
  const canto = GRANDES.has(tipo) ? "#f2c53d" : mezcla(color, "#ffffff", 0.5);
  const facetas = LUZ.map((luz, i) => {
    const j = (i + 1) % 8;
    const tono = luz > 0 ? mezcla(color, "#ffffff", luz) : mezcla(color, "#000000", -luz);
    return `<path fill="${tono}" d="M${puntos([fuera[i], fuera[j], dentro[j], dentro[i]])}Z"/>`;
  }).join("");
  const simbolo = /\sd="([^"]+)"/.exec(readFileSync(new URL(`img/tipos/${tipo}.svg`, raiz), "utf8"))[1];
  const medio = ancho / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${ancho}" height="120" viewBox="0 0 ${ancho} 120">`
    + `<path fill="#1c1a24" stroke="#1c1a24" stroke-width="${borde}" stroke-linejoin="round" d="M${puntos(fuera)}Z"/>`
    + `<path fill="${canto}" stroke="${canto}" stroke-width="${grosorCanto}" stroke-linejoin="round" d="M${puntos(fuera)}Z"/>`
    + `<g transform="translate(${medio} 60) scale(${talla}) translate(-${medio} -60)">${facetas}`
    + `<path fill="${mezcla(color, "#000000", 0.14)}" d="M${puntos(dentro)}Z"/></g>`
    + `<g transform="translate(${medio - lado / 2} ${60 - lado / 2}) scale(${lado / 512})" fill-rule="evenodd">`
    + `<path fill="#000" fill-opacity=".35" transform="translate(0 28)" d="${simbolo}"/><path fill="#fff" d="${simbolo}"/></g>`
    + `<path fill="#fff" fill-opacity=".55" d="${brillo}"/></svg>\n`;
}

const carpeta = new URL("img/pruebas/", raiz);
mkdirSync(new URL("altas/", carpeta), { recursive: true });
for (const tipo of TIPOS) {
  writeFileSync(new URL(`${tipo}.svg`, carpeta), cristal(tipo, ANCHA));
  writeFileSync(new URL(`altas/${tipo}.svg`, carpeta), cristal(tipo, ALTA));
}
console.log(`${TIPOS.length} cristales en ${fileURLToPath(carpeta)}`);
