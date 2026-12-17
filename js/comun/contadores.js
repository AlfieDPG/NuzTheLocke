// ---------- Contadores ----------
//
// Cuántas veces se ha hecho algo que no deja rastro en ningún otro sitio (tirar de la ruleta,
// exportar un equipo, mirar una línea evolutiva...). Solo sirven para los logros
// (js/comun/logros.js). Se guardan como los equipos (en el navegador y, con sesión, en tu
// cuenta).
//
//   localStorage «poketeams-contadores-v1»: { ruleta: 3, exportar: 1, ..., contados: { luchas: [id, ...] } }
//
// «contados»: de lo que tiene id y podría contarse dos veces (un combate terminado, un «Me gusta»), los que ya se
// han contado.

import { leer, escribir } from "./almacen.js";

const CLAVE = "poketeams-contadores-v1";

export function contadores() {
  return leer(CLAVE, {}) || {};
}

export function sumarContador(nombre) {
  const todos = contadores();
  todos[nombre] = (todos[nombre] || 0) + 1;
  escribir(CLAVE, todos);
}

// Lo que solo importa haberlo hecho alguna vez: no se vuelve a escribir (ni a subir a la cuenta) cada vez que se hace
export function apuntarHecho(nombre) {
  if (!contadores()[nombre]) sumarContador(nombre);
}

const MAX_CONTADOS = 1000;

// Cuenta cada uno de «lista» ({ id, ... }) una sola vez. grupo: dónde se apuntan los ya contados; queSuma(cada): los
// contadores que suben con él (lo que no sea un texto no cuenta)
export function contarUnaVez(grupo, lista, queSuma) {
  const todos = contadores();
  const contados = (todos.contados || {})[grupo] || [];
  const vistos = new Set(contados);
  const nuevos = lista.filter((cada) => !vistos.has(cada.id));
  if (!nuevos.length) return;
  for (const cada of nuevos) {
    for (const nombre of queSuma(cada).filter(Boolean)) todos[nombre] = (todos[nombre] || 0) + 1;
  }
  // Si se junta un montón, fuera los más viejos, pero nunca los que siguen en la lista (se contarían otra vez)
  const siguen = new Set(lista.map((cada) => cada.id));
  let sobran = contados.length + nuevos.length - MAX_CONTADOS;
  const quedan = contados.filter((id) => {
    if (sobran <= 0 || siguen.has(id)) return true;
    sobran--;
    return false;
  });
  todos.contados = { ...todos.contados, [grupo]: [...quedan, ...nuevos.map((cada) => cada.id)] };
  escribir(CLAVE, todos);
}
