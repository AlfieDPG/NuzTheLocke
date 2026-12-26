// El desplegable «Juego» de la calculadora y de «Analizar»: con qué reglas se calcula. Los juegos de
// ahora, uno de tus lockes abiertos (con su juego y, si está randomizada, tu ROM) o uno de los juegos de la
// web. Se elige una vez y vale para los dos sitios; sin haber elegido nunca, el locke que más reciente esté.
//
// El valor: "" (los de ahora), "locke:ID" o el id de un juego (js/comun/juegos.js).

import { JUEGOS } from "../comun/juegos.js";
import { misLockes, lockePorId } from "../comun/lockes.js";
import { leer, escribir } from "../comun/almacen.js";
import { escaparHTML } from "../comun/utilidades.js";
import { t } from "../comun/idioma.js";
import { reglasDelJuego, reglasDelLocke, textoDeReglas } from "./generaciones.js";

const CLAVE = "poketeams-calc-juego-v1"; // solo en este navegador

const milisegundos = (valor) => (valor && valor.toMillis ? valor.toMillis() : Number(valor) || 0);
const esJuego = (id) => JUEGOS.some((juego) => juego.id === id);

export const valorDeLocke = (id) => `locke:${id}`;
const lockeDe = (valor) => (String(valor).startsWith("locke:") ? lockePorId(valor.slice(6)) : null);

// Los que se pueden elegir: abiertos y de un juego de la web, del más reciente al más antiguo
function lockesParaElegir() {
  const cuando = (locke) => milisegundos(locke.actualizado) || milisegundos(locke.creado);
  return misLockes()
    .filter((locke) => locke.estado !== "cerrado" && esJuego(locke.juego))
    .sort((uno, otro) => cuando(otro) - cuando(uno));
}

export function juegoElegido() {
  const guardado = leer(CLAVE, null);
  if (guardado === "" || esJuego(guardado)) return guardado;
  const lockes = lockesParaElegir();
  if (lockes.some((locke) => valorDeLocke(locke.id) === guardado)) return guardado;
  return lockes.length ? valorDeLocke(lockes[0].id) : "";
}

export function guardarJuegoElegido(valor) {
  escribir(CLAVE, valor);
}

export function reglasDe(valor) {
  const locke = lockeDe(valor);
  return locke ? reglasDelLocke(locke) : reglasDelJuego(esJuego(valor) ? valor : null);
}

// Lo que decide las reglas: si no cambia, no hace falta volver a hacerlas
export function firmaDeJuego(valor) {
  const locke = lockeDe(valor);
  return locke ? `${valor}|${locke.juego}|${JSON.stringify(locke.randomizer || "")}` : String(valor);
}

export function plantillaJuego(valor, reglas) {
  const opcion = (id, nombre) => `<option value="${escaparHTML(id)}" ${id === valor ? "selected" : ""}>${escaparHTML(nombre)}</option>`;
  const lockes = lockesParaElegir();
  // (el de un equipo que viene de «Buscar equipo» puede estar ya cerrado)
  const suyo = lockeDe(valor);
  if (suyo && !lockes.includes(suyo)) lockes.unshift(suyo);
  return `
    <label class="elige-juego">
      <span class="elige-juego-nombre">${t("Juego")}</span>
      <select>
        ${opcion("", t("Los juegos de ahora"))}
        ${lockes.length ? `<optgroup label="${escaparHTML(t("Tus lockes"))}">${lockes.map((locke) => opcion(valorDeLocke(locke.id), locke.nombre)).join("")}</optgroup>` : ""}
        <optgroup label="${escaparHTML(t("Juegos"))}">${JUEGOS.map((juego) => opcion(juego.id, juego.nombre)).join("")}</optgroup>
      </select>
      <small class="elige-juego-reglas">${escaparHTML(textoDeReglas(reglas))}</small>
    </label>`;
}
