// ---------- Al llegar con un enlace de invitación a un locke ----------
//
// Quien abre el enlace (?invitacion=código; lo saca js/versus/enlace-invitacion.js) ve quién le invita y a qué
// locke. Con cuenta, «Unirme» y ya está dentro. Sin cuenta, se la crea o entra ahí mismo y, en cuanto la tiene, se
// une solo: no hay que volver a abrir el enlace ni ser amigos antes. Los datos, en js/comun/invitaciones.js.
//
// También se sigue desde aquí con el enlace del locke de la semana (?semana=id; su ventana, en js/versus/semana.js) y con
// «Crear un locke» de la portada, que piden cuenta igual (js/comun/pendiente.js).
// js/main.js solo carga este archivo si hay algo pendiente.

import { icono } from "./comun/iconos.js";
import { escaparHTML } from "./comun/utilidades.js";
import { t, LOCALE } from "./comun/idioma.js";
import { usuarioActual, baseDeDatos, alCambiarSesion, seSabeLaSesion } from "./comun/nube.js";
import { miPerfil } from "./comun/perfiles.js";
import { saldo } from "./comun/fichas.js";
import { avisar } from "./comun/ventanas.js";
import { cuandoNoHayaMensajes } from "./comun/regalos.js";
import { lockesDelServidor } from "./comun/lockes.js";
import { leerInvitacion, comoEstoyEn, entrarConInvitacion } from "./comun/invitaciones.js";
import { pendiente, apuntarPendiente, olvidarPendiente, cuandoHayaCuenta } from "./comun/pendiente.js";
import { abrirEntrar, abrirCrearCuenta } from "./sesion.js";
import { irA } from "./navegacion.js";

let siguiendo = false;

export async function seguirConLoPendiente() {
  const que = pendiente();
  if (!que || siguiendo) return;
  siguiendo = true;
  try {
    if (que.invitacion) await seguirConLaInvitacion(que);
    else if (que.semana) await seguirConLaSemana(que);
    else if (que.nuevoLocke) await seguirConElNuevoLocke();
  } catch (error) {
    console.error(error);
    if (que.semana) olvidarPendiente();
    await avisar(que.semana ? t("No se ha podido abrir el locke de la semana. Prueba de nuevo.") : textoDeFallo(error));
  } finally {
    siguiendo = false;
  }
}

// ---------- «Crear un locke» desde la portada ----------

// Pide cuenta y, al tenerla, abre la ventana de «Nuevo locke»
export function crearLockeSinCuenta() {
  apuntarPendiente({ nuevoLocke: true });
  abrirEntrar(t("Para crear un locke necesitas una cuenta. Es gratis y solo hace falta un usuario y una contraseña."));
  seguirConLoPendiente();
}

// Si cierra la ventana de entrar sin entrar, se olvida: que no salte la de crear el locke otro día que entre
for (const id of ["#dialogo-entrar", "#dialogo-crear-cuenta"]) {
  document.querySelector(id).addEventListener("close", () => {
    const abierta = document.querySelector("#dialogo-entrar[open], #dialogo-crear-cuenta[open]");
    if (!abierta && !usuarioActual() && (pendiente() || {}).nuevoLocke) olvidarPendiente();
  });
}

async function seguirConElNuevoLocke() {
  await cuandoHayaCuenta();
  if (!(pendiente() || {}).nuevoLocke) return;
  await irA("lockes");
  const { nuevoLocke } = await import("./versus/index.js");
  nuevoLocke();
  olvidarPendiente(); // con la ventana ya abierta: hasta aquí no sale ningún mensaje de inicio (js/comun/regalos.js)
}

// ---------- El locke de la semana ----------

async function seguirConLaSemana({ semana: id, decidido }) {
  await cuandoSeSepaLaSesion();
  if (!baseDeDatos()) throw new Error("Sin conexión con la nube");
  const { abrirSemana } = await import("./versus/semana.js");
  if (usuarioActual()) {
    await cuandoHayaCuenta();
    await cuandoLleguenMisLockes(); // por si ya lo juega
  }
  await abrirSemana(id, {
    apuntarYa: Boolean(decidido) && Boolean(usuarioActual()),
    alCerrar: olvidarPendiente,
    sinCuenta: (como) => pedirCuenta({ semana: id, decidido: true }, como === "crear")
  });
}

function cuandoLleguenMisLockes(espera = 6000) {
  return new Promise((cumplir) => {
    const hasta = Date.now() + espera;
    const mirar = () => (lockesDelServidor() || Date.now() > hasta ? cumplir() : setTimeout(mirar, 100));
    mirar();
  });
}

// Ya ha dicho que sí: en cuanto tenga cuenta, se sigue solo
async function pedirCuenta(que, nueva) {
  apuntarPendiente(que);
  if (nueva) abrirCrearCuenta();
  else abrirEntrar();
  await cuandoHayaCuenta();
  seguirConLoPendiente();
}

// ---------- La invitación ----------

function cuandoSeSepaLaSesion() {
  return new Promise((cumplir) => alCambiarSesion(() => seSabeLaSesion() && cumplir()));
}

async function seguirConLaInvitacion({ invitacion: codigo, decidido }) {
  await cuandoSeSepaLaSesion();
  if (!baseDeDatos()) throw new Error("Sin conexión con la nube");

  const datos = await leerInvitacion(codigo);
  if (!datos) {
    olvidarPendiente();
    await avisar(`${t("Este enlace de invitación ya no vale.")}\n\n${t("Pídele uno nuevo a quien te lo mandó.")}`);
    return;
  }

  if (usuarioActual()) {
    await cuandoHayaCuenta();
    // Ya está dentro (o es el enlace de su propio locke): directo a él
    if ((await comoEstoyEn(datos.locke)) === "aceptado") return abrirLocke(datos.locke);
    if (decidido && !datos.apuesta) return unirse(datos);
    // Si no le llega para la apuesta, antes los mensajes de inicio: igual con lo que regalan sí
    if (datos.apuesta > saldo(miPerfil() || {})) await cuandoNoHayaMensajes();
  }
  abrirVentana(datos);
}

async function unirse(datos) {
  try {
    await entrarConInvitacion(datos);
  } catch (error) {
    olvidarPendiente();
    throw error;
  }
  await abrirLocke(datos.locke);
}

async function abrirLocke(id) {
  olvidarPendiente();
  await irA("lockes");
  const { abrirElLocke } = await import("./versus/index.js");
  abrirElLocke(id);
}

function textoDeFallo(error) {
  return error && error.code === "permission-denied"
    ? `${t("No has podido entrar en el locke.")}\n\n${t("Puede que ya haya terminado, que esté completo o que hayan apagado el enlace. Pregúntale a quien te lo mandó.")}`
    : `${t("No se ha podido abrir la invitación.")}\n\n${t("Comprueba tu conexión y vuelve a abrir el enlace.")}`;
}

// ---------- La ventana ----------

function plantilla(datos) {
  const conCuenta = Boolean(usuarioActual());
  const apuesta = Number(datos.apuesta) || 0;
  const noLlega = conCuenta && apuesta > saldo(miPerfil() || {});
  // Lo escribe otra persona: el color, solo si es un color
  const color = /^#[0-9a-f]{3,8}$/i.test(datos.tipo.color || "") ? datos.tipo.color : "#d6584c";
  const detalles = [datos.tipo.nombre, datos.juego].filter(Boolean).map(escaparHTML).join(" · ");
  const quien = `<b>${escaparHTML(datos.quien)}</b>`;

  return `
    <div class="ventana-desliza">
      <h2>${icono("espadas")} ${t("Te han invitado a un locke")}</h2>
      <div class="invitacion-locke" style="--color-locke: ${color}">
        <span class="invitacion-insignia">${icono("espadas")}</span>
        <span class="invitacion-datos">
          <strong>${escaparHTML(datos.nombre)}</strong>
          <span>${detalles}</span>
        </span>
      </div>
      <p class="invitacion-texto">${t("{quien} te invita a jugar. La web lleva las vidas, las muertes y los combates de cada uno; tú juegas en tu consola, en tu emulador o aquí mismo.", { quien })}</p>
      ${apuesta
        ? `<p class="invitacion-texto">${t("Tiene una apuesta: cada uno pone {n} Pokédólares al entrar y el ganador se lo lleva todo.", { n: `<b>${apuesta.toLocaleString(LOCALE)}</b>` })}
           ${noLlega ? `<b class="invitacion-no-llega">${t("Ahora mismo no tienes bastantes.")}</b>` : ""}</p>`
        : ""}
      ${conCuenta ? "" : `<p class="invitacion-texto">${t("Crea tu cuenta (es gratis, con un usuario y una contraseña o con Google) o entra con la que tengas, y ya estarás dentro del locke.")}</p>`}
      <span class="sesion-error invitacion-error" role="status"></span>
    </div>
    <div class="dialogo-botones">
      <button type="button" class="boton-gris boton-izquierda invitacion-no">${t("Ahora no")}</button>
      ${conCuenta
        ? `<button type="button" class="boton-verde invitacion-si" ${noLlega ? "disabled" : ""}>${apuesta ? t("Unirme y apostar") : t("Unirme")}</button>`
        : `<button type="button" class="boton-gris invitacion-entrar">${t("Ya tengo cuenta")}</button>
           <button type="button" class="boton-verde invitacion-crear">${t("Crear cuenta")}</button>`}
    </div>`;
}

function abrirVentana(datos) {
  let dialogo = document.querySelector("#dialogo-invitacion");
  if (!dialogo) {
    dialogo = document.createElement("dialog");
    dialogo.id = "dialogo-invitacion";
    dialogo.className = "dialogo-sesion ventana-parche";
    document.body.append(dialogo);
  }
  dialogo.innerHTML = plantilla(datos);
  // Cerrarla de cualquier forma (Esc, fuera, «Atrás») es «Ahora no»
  dialogo.oncancel = olvidarPendiente;

  dialogo.onclick = async (e) => {
    const boton = e.target.closest("button");
    if (!boton) return;
    if (boton.classList.contains("invitacion-no")) {
      olvidarPendiente();
      dialogo.close();
      return;
    }
    if (boton.classList.contains("invitacion-si")) {
      for (const cada of dialogo.querySelectorAll("button")) cada.disabled = true;
      dialogo.querySelector(".invitacion-error").textContent = "";
      try {
        await entrarConInvitacion(datos);
        dialogo.close();
        await abrirLocke(datos.locke);
      } catch (error) {
        console.error(error);
        for (const cada of dialogo.querySelectorAll("button")) cada.disabled = false;
        dialogo.querySelector(".invitacion-error").textContent = textoDeFallo(error).replace(/\s*\n+\s*/g, " ");
      }
      return;
    }
    // Sin cuenta
    dialogo.close();
    await pedirCuenta({ invitacion: datos.codigo, decidido: true }, boton.classList.contains("invitacion-crear"));
  };

  dialogo.showModal();
  const principal = dialogo.querySelector(".boton-verde:not(:disabled)");
  if (principal) principal.focus();
}
