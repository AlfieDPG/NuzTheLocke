// ---------- Lockes archivados ----------
//
// Un locke abierto que ya no se juega se puede archivar: sale de «En marcha» (en Lockes y en Inicio) y se
// queda en su pestaña, «Archivados». Es cosa de cada uno: a los demás jugadores no les cambia nada, y el
// locke sigue abierto, con todo lo suyo. Vuelve solo en cuanto haces algo en él (js/comun/lockes.js,
// apuntarSuceso) o al pulsar «Recuperar».
//
// A los que llevan PARADO_DIAS sin moverse, su tarjeta pregunta si sigues con él. Si dices que sí, no
// vuelve a preguntar hasta que pase otra vez ese tiempo.
//
//   localStorage «poketeams-lockes-archivados-v1»: { archivados: { idLocke: ms }, sigo: { idLocke: ms } }

import { leer, escribir } from "./almacen.js";

const CLAVE = "poketeams-lockes-archivados-v1";
const DIA = 24 * 60 * 60 * 1000;
export const PARADO_DIAS = 21;

function guardado() {
  const valor = leer(CLAVE, null) || {};
  return { archivados: valor.archivados || {}, sigo: valor.sigo || {} };
}

const milisegundos = (valor) => (valor && valor.toMillis ? valor.toMillis() : Number(valor) || 0);

export function estaArchivado(locke) {
  return Boolean(locke) && locke.estado !== "cerrado" && Boolean(guardado().archivados[locke.id]);
}

export function archivarLocke(id) {
  const todo = guardado();
  todo.archivados[id] = Date.now();
  delete todo.sigo[id];
  escribir(CLAVE, todo);
}

// Lo saca del archivo (si estaba) y da por contestado que sigues con él
export function recuperarLocke(id) {
  const todo = guardado();
  delete todo.archivados[id];
  todo.sigo[id] = Date.now();
  escribir(CLAVE, todo);
}

// Has hecho algo en ese locke: si estaba archivado, deja de estarlo
export function lockeConVida(id) {
  if (guardado().archivados[id]) recuperarLocke(id);
}

// Los días que lleva parado un locke en marcha si toca preguntar por él; si no, 0
export function diasParado(locke) {
  if (!locke || locke.estado === "cerrado") return 0;
  const { archivados, sigo } = guardado();
  if (archivados[locke.id]) return 0;
  const ultima = Math.max(milisegundos(locke.actualizado) || milisegundos(locke.creado), sigo[locke.id] || 0);
  const dias = ultima ? Math.floor((Date.now() - ultima) / DIA) : 0;
  return dias >= PARADO_DIAS ? dias : 0;
}

// Los que ya no están en la lista (borrados o de los que has salido), fuera
export function limpiarArchivo(idsQueHay) {
  const hay = new Set(idsQueHay);
  const todo = guardado();
  let cambia = false;
  for (const lista of [todo.archivados, todo.sigo]) {
    for (const id of Object.keys(lista)) {
      if (hay.has(id)) continue;
      delete lista[id];
      cambia = true;
    }
  }
  if (cambia) escribir(CLAVE, todo);
}
