// ---------- «Invitar con un enlace» ----------
//
// La ventana con el enlace para entrar en un locke (js/comun/invitaciones.js): se crea la primera vez que se abre,
// se copia y se puede apagar. Solo la abre quien creó el locke. No es el de los seguidores, que solo deja mirar.

import { icono } from "../comun/iconos.js";
import { escaparHTML } from "../comun/utilidades.js";
import { t } from "../comun/idioma.js";
import { sacarEnlace, apagarEnlace } from "../comun/invitaciones.js";
import { lockePorId } from "../comun/lockes.js";
import { confirmar } from "../comun/ventanas.js";

function textoDeError(error) {
  return error && error.code === "permission-denied"
    ? t("Firebase no deja crear el enlace. Falta publicar las reglas de Firestore.")
    : t("No se ha podido crear el enlace. Inténtalo otra vez.");
}

// En el móvil, además, el menú de compartir del sistema (WhatsApp, Discord...)
const sePuedeCompartir = () => Boolean(navigator.share) && matchMedia("(pointer: coarse)").matches;

export async function abrirEnlaceInvitacion(id, nombre = (lockePorId(id) || {}).nombre || "") {
  let dialogo = document.querySelector("#dialogo-enlace-invitacion");
  if (!dialogo) {
    dialogo = document.createElement("dialog");
    dialogo.id = "dialogo-enlace-invitacion";
    dialogo.className = "dialogo-sesion ventana-parche";
    document.body.append(dialogo);
  }
  dialogo.innerHTML = `
    <div class="ventana-desliza">
      <h2>${icono("enlace")} ${t("Invitar con un enlace")}</h2>
      <p class="invitacion-texto">${t("Mándaselo a quien quieras que juegue: al abrirlo entra en {locke}, aunque no seáis amigos en la web. Si no tiene cuenta, se la crea ahí mismo.", { locke: `<b>«${escaparHTML(nombre)}»</b>` })}</p>
      <div class="invitacion-enlace">
        <input type="text" readonly value="" placeholder="${t("Creando el enlace…")}" aria-label="${t("Enlace de invitación")}">
        <button type="button" class="invitacion-copiar" disabled>${icono("copiar")} <span>${t("Copiar")}</span></button>
        ${sePuedeCompartir() ? `<button type="button" class="invitacion-compartir" disabled>${icono("enviar")} ${t("Compartir")}</button>` : ""}
      </div>
      <p class="invitacion-nota">${t("Sirve para varias personas, hasta que lo apagues o termine el locke.")}</p>
      <span class="sesion-error invitacion-error" role="status"></span>
    </div>
    <div class="dialogo-botones">
      <button type="button" class="boton-gris boton-izquierda invitacion-apagar" disabled>${t("Apagar el enlace")}</button>
      <button type="button" class="boton-verde invitacion-listo">${t("Listo")}</button>
    </div>`;

  const casilla = dialogo.querySelector("input");
  const copiar = dialogo.querySelector(".invitacion-copiar");
  const error = dialogo.querySelector(".invitacion-error");

  dialogo.onclick = async (e) => {
    if (e.target.closest(".invitacion-listo")) return dialogo.close();
    if (e.target.closest(".invitacion-compartir")) {
      navigator.share({ title: "NuzTheLocke", text: t("Únete a mi locke «{nombre}»", { nombre }), url: casilla.value }).catch(() => {});
      return undefined;
    }
    if (e.target.closest(".invitacion-copiar")) {
      casilla.select();
      try {
        await navigator.clipboard.writeText(casilla.value);
        copiar.querySelector("span").textContent = t("Copiado");
        setTimeout(() => (copiar.querySelector("span").textContent = t("Copiar")), 2000);
      } catch (fallo) {
        console.warn("No se ha podido copiar: queda seleccionado", fallo);
      }
      return undefined;
    }
    if (e.target.closest(".invitacion-apagar")) {
      if (!(await confirmar(`${t("¿Apagar el enlace?")}\n\n${t("Nadie más podrá entrar con él. Los que ya están en el locke siguen dentro, y puedes sacar otro cuando quieras.")}`))) return undefined;
      try {
        await apagarEnlace(id);
        dialogo.close();
      } catch (fallo) {
        console.error(fallo);
        error.textContent = t("No se ha podido apagar. Inténtalo otra vez.");
      }
    }
    return undefined;
  };

  dialogo.showModal();
  try {
    casilla.value = await sacarEnlace(id);
    for (const boton of dialogo.querySelectorAll("button")) boton.disabled = false;
    copiar.focus();
  } catch (fallo) {
    console.error(fallo);
    casilla.placeholder = "";
    error.textContent = textoDeError(fallo);
  }
}
