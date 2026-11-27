// ---------- «¿De qué locke?» en Rutas y Level caps ----------
//
// Sale si tienes algún locke abierto del juego que estás viendo: una fila con uno por locke (su tipo de
// color y su nombre) y «Vacío», para elegir de cuál es el progreso que se ve y se marca («Vacío»: el de
// ninguno, para verlo en limpio sin tener que desmarcar nada). Sin lockes de ese juego no sale nada.
// Cómo se guarda cada uno: js/comun/lockes.js, «El progreso de Rutas y Level caps de cada locke».

import { escaparHTML } from "./utilidades.js";
import { icono } from "./iconos.js";
import { t } from "./idioma.js";
import { colorDeTipo } from "./perfiles.js";
import { deslizarElegidos } from "./deslizadores.js";
import { lockesAbiertosDelJuego, lockeDeProgreso, elegirLockeDeProgreso, PROGRESO_VACIO } from "./lockes.js";

// Crea la fila (vacía y escondida) justo antes de «antesDe»
export function crearFilaLockes(antesDe, alElegir) {
  const fila = document.createElement("div");
  fila.className = "progreso-lockes";
  fila.hidden = true;
  antesDe.before(fila);
  fila.addEventListener("click", (e) => {
    const boton = e.target.closest("[data-locke]");
    if (!boton || boton.classList.contains("activo")) return;
    elegirLockeDeProgreso(fila.dataset.juego, boton.dataset.locke);
    alElegir();
  });
  // Al volver a la sección (escondida no se puede medir): el parche del elegido, a su sitio
  new ResizeObserver(() => deslizarElegidos(fila, ".progreso-lockes-opciones")).observe(fila);
  return fila;
}

// Firma de lo que hay (para saber si hay que volver a pintar al cambiar los lockes)
export function firmaLockes(idJuego, campoPropio) {
  const lista = lockesAbiertosDelJuego(idJuego, campoPropio);
  return !lista.length ? "" : `${lista.map((locke) => locke.id).join(",")}|${lockeDeProgreso(idJuego, campoPropio)}`;
}

export function pintarFilaLockes(fila, idJuego, campoPropio) {
  const lista = idJuego ? lockesAbiertosDelJuego(idJuego, campoPropio) : [];
  fila.hidden = !lista.length;
  if (fila.hidden) {
    fila.innerHTML = "";
    return;
  }
  const elegido = lockeDeProgreso(idJuego, campoPropio);
  const deEse = lista.find((locke) => locke.id === elegido);
  const vacio = elegido === PROGRESO_VACIO;
  fila.dataset.juego = idJuego;
  // (Las opciones, en su surco: el parche del elegido, de su color, se desliza; css de cada sección.
  // «Vacío», al final, en gris y con un aro en vez del puntito)
  fila.innerHTML = `
    <span class="progreso-lockes-titulo">${icono("espadas")} ${t("Progreso de")}</span>
    <span class="progreso-lockes-opciones" style="--color-elegido: ${vacio ? "var(--t-control-3)" : deEse ? colorDeTipo(deEse.tipo || {}) : "transparent"}">
    ${lista.map((locke) => `
      <button data-locke="${escaparHTML(locke.id)}" class="${locke.id === elegido ? "activo elegido" : ""}"
              aria-pressed="${locke.id === elegido}" style="--color-locke: ${colorDeTipo(locke.tipo || {})}">
        ${escaparHTML(locke.nombre || t("Locke"))}
      </button>`).join("")}
      <button data-locke="${PROGRESO_VACIO}" class="vacio ${vacio ? "activo elegido" : ""}" aria-pressed="${vacio}"
              title="${t("Sin el progreso de ningún locke")}">${t("Vacío")}</button>
    </span>`;
  deslizarElegidos(fila, ".progreso-lockes-opciones");
}
