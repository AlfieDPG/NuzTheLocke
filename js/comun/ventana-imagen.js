// ---------- La ventana de una imagen para compartir ----------
//
// Una imagen dibujada en un canvas (un equipo: js/equipos/imagen.js; los retos del día: js/juegos/compartir.js), para
// copiarla, descargarla o, en el móvil, mandarla.
//
//   abrirImagen({ titulo, archivo, alt, dibujar })   dibujar: la función que devuelve (una promesa de) el canvas

import { icono } from "./iconos.js";
import { escaparHTML } from "./utilidades.js";
import { aBlob, descargarBlob } from "./lienzo-parches.js";
import { t } from "./idioma.js";

function sePuedeMandar() {
  try {
    return matchMedia("(pointer: coarse)").matches && Boolean(navigator.canShare && navigator.canShare({ files: [new File([""], "imagen.png", { type: "image/png" })] }));
  } catch {
    return false;
  }
}

export async function abrirImagen({ titulo, archivo, alt, dibujar }) {
  let dialogo = document.querySelector("#dialogo-imagen");
  if (!dialogo) {
    dialogo = document.createElement("dialog");
    dialogo.id = "dialogo-imagen";
    dialogo.className = "dialogo-sesion ventana-parche";
    document.body.append(dialogo);
  }
  const copiable = Boolean(window.ClipboardItem && navigator.clipboard && navigator.clipboard.write);
  dialogo.innerHTML = `
    <div class="ventana-desliza">
      <h2>${icono("imagen")} ${t("Imagen para compartir")}</h2>
      <div class="imagen-hueco" role="status">${t("Dibujando…")}</div>
    </div>
    <div class="dialogo-botones">
      <button type="button" class="boton-gris boton-izquierda" data-hacer="cerrar">${t("Cerrar")}</button>
      ${copiable ? `<button type="button" class="boton-gris" data-hacer="copiar" disabled>${icono("copiar")} <span>${t("Copiar imagen")}</span></button>` : ""}
      ${sePuedeMandar() ? `<button type="button" class="boton-gris" data-hacer="mandar" disabled>${icono("enviar")} ${t("Compartir")}</button>` : ""}
      <button type="button" class="boton-verde" data-hacer="descargar" disabled>${icono("importar")} ${t("Descargar")}</button>
    </div>`;
  let blob = null;
  let url = "";
  dialogo.onclose = () => url && URL.revokeObjectURL(url);
  dialogo.onclick = async (e) => {
    const boton = e.target.closest("[data-hacer]");
    if (!boton) return;
    if (boton.dataset.hacer === "cerrar") dialogo.close();
    else if (boton.dataset.hacer === "descargar") descargarBlob(blob, archivo);
    else if (boton.dataset.hacer === "mandar") navigator.share({ files: [new File([blob], archivo, { type: "image/png" })], title: titulo }).catch(() => {});
    else if (boton.dataset.hacer === "copiar") {
      const letrero = boton.querySelector("span");
      try {
        await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
        letrero.textContent = t("Copiada");
      } catch (error) {
        console.warn("No se ha podido copiar la imagen", error);
        letrero.textContent = t("No se ha podido copiar");
      }
      setTimeout(() => (letrero.textContent = t("Copiar imagen")), 2200);
    }
  };
  if (!dialogo.open) dialogo.showModal();

  const hueco = dialogo.querySelector(".imagen-hueco");
  try {
    const lienzo = await dibujar();
    blob = await aBlob(lienzo);
    if (!hueco.isConnected) return; // (se ha abierto otra mientras tanto)
    url = URL.createObjectURL(blob);
    hueco.innerHTML = `<img src="${url}" width="${lienzo.width}" height="${lienzo.height}" alt="${escaparHTML(alt)}">`;
    for (const boton of dialogo.querySelectorAll("[data-hacer]")) boton.disabled = false;
  } catch (error) {
    console.error(error);
    hueco.textContent = t("No se ha podido crear la imagen. Inténtalo otra vez.");
  }
}
