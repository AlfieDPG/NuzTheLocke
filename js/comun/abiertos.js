// ---------- Tus lockes abiertos, a la vista de tus amigos ----------
//
// Un locke solo lo puede leer quien juega en él, así que tu amigo no sabría a qué juegas ahora. En tu perfil
// se guarda un resumen de los que tienes en marcha, y él los ve los primeros de tus lockes, en «Amigos»:
//
//   perfiles/{uid}.abiertos: [{ id, nombre, juego, tipo: { id, nombre, color }, intento, dia }]
//
//   juego   el id, si es de la web; si no, su nombre
//   dia     el último día que se movió (2027-01-01): a los PARADO_DIAS sin tocarlo ya no cuenta como abierto,
//           aunque su dueño no haya vuelto a entrar para decirlo
//
// Los archivados no salen. Se mira cada vez que cambia algo en tus lockes, pero solo se escribe si el resumen es
// otro: como mucho, una vez al día por locke.

import { usuarioActual } from "./nube.js";
import { alCambiarLockes, misLockes, lockesDelServidor, estadoDe, numeroDeIntento } from "./lockes.js";
import { estaArchivado, PARADO_DIAS } from "./archivo-lockes.js";
import { juegoRegistrado, nombreJuego, nombreJuegoJugado } from "./campo-juego.js";
import { miPerfil, alCambiarMiPerfil, guardarMiPerfil } from "./perfiles.js";
import { alCambiar } from "./almacen.js";

const MAXIMO = 6;
const DIA = 24 * 60 * 60 * 1000;
const ESPERA = 4000; // (al entrar llegan los lockes, el perfil y lo archivado, cada uno por su lado)

const milisegundos = (valor) => (valor && valor.toMillis ? valor.toMillis() : Number(valor) || 0);
const diasDesde = (dia) => Math.floor((Date.now() - Date.parse(`${dia}T12:00:00`)) / DIA);

// El resumen de unos lockes, para quien juega en ellos
export function resumenDe(lockes, uid) {
  return lockes
    .filter((locke) => locke.estado !== "cerrado" && estadoDe(locke, uid) === "aceptado" && !(locke.rendidos || []).includes(uid))
    .map((locke) => ({ locke, cuando: milisegundos(locke.actualizado) || milisegundos(locke.creado) || Date.now() }))
    .filter(({ cuando }) => Date.now() - cuando < PARADO_DIAS * DIA)
    .sort((uno, otro) => otro.cuando - uno.cuando)
    .slice(0, MAXIMO)
    .map(({ locke, cuando }) => {
      const tipo = locke.tipo || {};
      return {
        id: locke.id,
        nombre: String(locke.nombre || "").slice(0, 80),
        juego: juegoRegistrado(locke.juego) && nombreJuegoJugado(locke, uid) === nombreJuego(locke) ? locke.juego : nombreJuegoJugado(locke, uid).slice(0, 60),
        tipo: { id: tipo.id || "", nombre: String(tipo.nombre || "").slice(0, 40), color: tipo.color || "" },
        intento: numeroDeIntento(locke) || 0,
        dia: new Date(cuando).toISOString().slice(0, 10)
      };
    });
}

// Los de un perfil que siguen en marcha, el último que se ha movido primero. (juego: su nombre, para enseñarlo;
// dias: los que lleva sin moverse). seguros: un resumen de los que ya se sabe que juega (los que juega contigo), por
// si aún no los ha apuntado o lo apuntado es de antes
export function abiertosDe(perfil, seguros = []) {
  const ids = new Set(seguros.map((locke) => locke.id));
  const apuntados = Array.isArray(perfil && perfil.abiertos) ? perfil.abiertos : [];
  return [...seguros, ...apuntados.filter((locke) => locke && !ids.has(locke.id))]
    .filter((locke) => locke && locke.nombre && locke.dia)
    .sort((uno, otro) => String(otro.dia).localeCompare(String(uno.dia)))
    .map((locke) => ({ ...locke, tipo: locke.tipo || {}, juego: nombreJuego(juegoRegistrado(locke.juego) ? { juego: locke.juego } : { juegoOtro: locke.juego }), dias: Math.max(0, diasDesde(locke.dia)) }))
    .filter((locke) => locke.dias < PARADO_DIAS)
    .slice(0, MAXIMO);
}

// Lo mismo, guardado en otro orden de claves (Firestore las devuelve a su manera), no es un cambio
const comoTexto = (lista) => JSON.stringify((lista || []).map(({ id, nombre, juego, tipo = {}, intento, dia }) => [id, nombre, juego, tipo.id, tipo.nombre, tipo.color, intento || 0, dia]));

let temporizador = 0;
let guardando = false;

function mirar() {
  clearTimeout(temporizador);
  temporizador = setTimeout(async () => {
    const perfil = miPerfil();
    if (!usuarioActual() || !perfil || !lockesDelServidor() || guardando) return;
    const ahora = resumenDe(misLockes().filter((locke) => !estaArchivado(locke)), usuarioActual().uid);
    if (comoTexto(ahora) === comoTexto(perfil.abiertos)) return;
    guardando = true;
    try {
      await guardarMiPerfil({ abiertos: ahora });
    } catch (error) {
      console.error("No se han podido apuntar tus lockes abiertos", error);
    }
    guardando = false;
  }, ESPERA);
}

export function iniciarAbiertos() {
  alCambiarLockes(mirar);
  alCambiarMiPerfil(mirar);
  alCambiar(mirar); // (al archivar o recuperar uno, también desde otro dispositivo)
}
