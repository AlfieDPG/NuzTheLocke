// ---------- Lo que se quedó a medias por no tener cuenta ----------
//
// Al pulsar algo que pide cuenta sin haber entrado (un enlace de invitación, «Crear un locke» en la portada),
// se apunta aquí qué era y se hace en cuanto hay cuenta. Va en sessionStorage: aguanta la recarga de justo
// después de entrar (js/comun/nube.js) y se olvida al cerrar la pestaña.
//
//   { invitacion: "código", decidido: true }  // decidido: ya dijo que sí, no se le vuelve a preguntar
//   { semana: "id", decidido: true }          // el enlace del locke de la semana (js/versus/semana.js)
//   { nuevoLocke: true }

import { usuarioActual, cuandoEsteSincronizado } from "./nube.js";
import { alCambiarMiPerfil } from "./perfiles.js";

const CLAVE = "nuzthelocke-pendiente";

export function pendiente() {
  try {
    return JSON.parse(sessionStorage.getItem(CLAVE)) || null;
  } catch (error) {
    return null;
  }
}

export function apuntarPendiente(que) {
  try {
    sessionStorage.setItem(CLAVE, JSON.stringify(que));
  } catch (error) {
    // sin esto solo hay que volver a pulsar después de entrar
  }
}

export function olvidarPendiente() {
  try {
    sessionStorage.removeItem(CLAVE);
  } catch (error) {
    // no se pudo guardar nada, así que no hay nada que olvidar
  }
}

// Al llegar con un enlace de invitación (?invitacion=código) o con el del locke de la semana (?semana=id): se apunta y se
// quita de la dirección, para que al recargar o al copiarla no se vuelva a empezar
export function recogerInvitacion() {
  const direccion = new URLSearchParams(location.search);
  const que = ["invitacion", "semana"].find((cual) => direccion.has(cual));
  if (!que) return;
  history.replaceState(history.state, "", location.pathname + location.hash);
  const codigo = direccion.get(que);
  if (/^[A-Za-z0-9]{16,40}$/.test(codigo)) apuntarPendiente({ [que]: codigo });
}

// Se cumple cuando ya se puede hacer algo con la cuenta: ha entrado, tiene nombre de usuario (el obligatorio de
// js/sesion.js) y lo de su cuenta ya está junto con lo de aquí (si no, la página podría recargarse a mitad)
export async function cuandoHayaCuenta() {
  await new Promise((cumplir) => {
    let dejar = null;
    let listo = false;
    dejar = alCambiarMiPerfil((perfil) => {
      if (listo || !usuarioActual() || !perfil || !perfil.mote) return;
      listo = true;
      if (dejar) dejar();
      cumplir();
    });
    if (listo) dejar();
  });
  await cuandoEsteSincronizado();
}
