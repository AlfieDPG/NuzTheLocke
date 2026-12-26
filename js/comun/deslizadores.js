// ---------- Selectores de opciones que se deslizan (estilo «Parches») ----------
//
// REGLA DE LA WEB: en todo selector de este tipo (unos botones en un surco, uno de ellos .elegido), el
// parche de lo elegido se desliza suave de una opción a otra. El parche es el ::before de la fila (cada
// sección lo dibuja en su CSS con --x, --y, --ancho y --alto, y le pone la transición con .desliza).
//
// Muchas ventanas vuelven a pintar sus filas enteras al cambiar algo, así que no basta con una
// transición: se apunta dónde estaba lo elegido de cada fila y, en la fila nueva, el parche se pone ahí
// (sin transición) y luego se mueve al sitio nuevo (con ella). La fila se reconoce por el dato de sus
// botones (data-nivel, data-tiempo...) o, si no lleva, por su orden.
//
//   deslizarElegidos(dialogo, ".lucha-retar-nivel");   // después de pintar (y al abrir la ventana)
//   olvidarDeslizadores(dialogo);                       // al abrirla de nuevo: sin deslizarse la primera vez

import { vigilarSelector } from "./recordar.js";

const recuerdos = new WeakMap(); // raíz -> Map(clave de la fila -> { x, y, ancho, alto })

export function olvidarDeslizadores(raiz) {
  recuerdos.delete(raiz);
}

function poner(fila, sitio) {
  fila.style.setProperty("--x", `${sitio.x}px`);
  fila.style.setProperty("--y", `${sitio.y}px`);
  fila.style.setProperty("--ancho", `${sitio.ancho}px`);
  fila.style.setProperty("--alto", `${sitio.alto}px`);
}

export function deslizarElegidos(raiz, selector) {
  if (!raiz) return;
  let antes = recuerdos.get(raiz);
  if (!antes) recuerdos.set(raiz, (antes = new Map()));
  // Primero se mide todo y luego se pone todo: alternando, cada fila obligaba a recolocar la página entera
  const filas = [...raiz.querySelectorAll(selector)].map((fila, i) => {
    const primero = fila.querySelector("button");
    // (si hay varias filas con el mismo dato en sus botones, cada una lleva su data-fila)
    const clave = fila.dataset.fila || (primero && Object.keys(primero.dataset)[0]) || String(i);
    // Al recargar, de vuelta a la opción que tenías (js/comun/recordar.js)
    vigilarSelector(fila, `${fila.classList[0]}|${clave}`); // (por la fila, no por el selector: a una misma fila la llaman con varios)
    const elegido = fila.querySelector("button.elegido");
    const ahora = elegido && elegido.offsetWidth
      ? { x: elegido.offsetLeft, y: elegido.offsetTop, ancho: elegido.offsetWidth, alto: elegido.offsetHeight }
      : null;
    return { fila, clave, elegido, ahora, previo: ahora && antes.get(clave) };
  });
  const seMueven = filas.filter(({ previo, ahora }) => previo && Object.keys(ahora).some((cual) => ahora[cual] !== previo[cual]));
  for (const { fila, previo } of seMueven) {
    fila.classList.remove("desliza");
    poner(fila, previo);
  }
  if (seMueven.length) void raiz.offsetWidth; // que se pinten donde estaban antes de moverse
  for (const { fila } of seMueven) fila.classList.add("desliza");
  for (const { fila, clave, elegido, ahora } of filas) {
    // Nada elegido (o sin verse todavía): sin parche
    if (!ahora) {
      fila.style.setProperty("--ancho", "0px");
      if (!elegido) antes.delete(clave);
      continue;
    }
    poner(fila, ahora);
    antes.set(clave, ahora);
  }
}
