// Los dibujos animados de los marcos y los títulos (img/marcos y img/titulos), con su versión quieta: el mismo archivo
// pedido con «#quieto» se ve parado (como con «menos movimiento» en el sistema). La usan las muestras de
// «Personalización» (js/comun/muestras-quietas.js): decenas de SVG moviéndose a la vez la hacían ir a tirones.
//
//   node herramientas/svg-quietos.mjs      → pone al día los que falten (tras hacer uno nuevo a mano)
//
// herramientas/generar-marcos.mjs ya lo hace al escribir los suyos.

import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const MENOS = "@media (prefers-reduced-motion: reduce) {";

export function conQuieto(svg) {
  if (!svg.includes("@keyframes") || svg.includes('id="quieto"')) return svg;
  const desde = svg.indexOf(MENOS);
  if (desde < 0) throw new Error("Un SVG animado sin su «prefers-reduced-motion»");
  let abiertas = 1;
  let i = desde + MENOS.length;
  for (; abiertas; i++) abiertas += svg[i] === "{" ? 1 : svg[i] === "}" ? -1 : 0;
  const reglas = svg.slice(desde + MENOS.length, i - 1)
    .replace(/([^{}]+)\{([^{}]*)\}/g, (_, quienes, cuerpo) => `${quienes.split(",").map((cada) => `#quieto:target ${cada.trim()}`).join(", ")} {${cuerpo}} `)
    .trim();
  return (svg.slice(0, i) + " " + reglas + svg.slice(i)).replace("<svg ", '<svg id="quieto" ');
}

// Los de una carpeta; devuelve cuántos ha tenido que tocar
export function ponerQuietos(carpeta) {
  let cuantos = 0;
  for (const archivo of readdirSync(carpeta).filter((cada) => cada.endsWith(".svg"))) {
    const antes = readFileSync(join(carpeta, archivo), "utf8");
    const ahora = conQuieto(antes);
    if (ahora === antes) continue;
    writeFileSync(join(carpeta, archivo), ahora);
    cuantos++;
  }
  return cuantos;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  console.log(`${ponerQuietos("img/marcos") + ponerQuietos("img/titulos")} puestos al día`);
}
