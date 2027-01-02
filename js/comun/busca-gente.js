// ---------- «Busca gente»: los lockes y los torneos que salen en «Buscar lockes» ----------
//
// Al crear o editar un locke (js/versus/index.js) se puede encender «Busca gente», con cuántos faltan y una frase. Sale en
// «Buscar lockes» (js/versus/buscar.js), quien quiere pide plaza y su creador dice quién entra: pasa a estar dentro sin
// tener que ser amigos. Lo mismo con un torneo (js/lucha/torneos.js).
//
//   · Se guarda en foro/locke_{id} y foro/torneo_{id}, con los mismos datos que un hilo de «Busco compañeros» (huecos, grupo
//     y solicitudes: js/comun/foro.js), pero no es un hilo y el foro no lo enseña. Así no hacen falta reglas nuevas.
//   · Si quiere, además se publica en el foro un hilo que lo anuncia (foro/busco_locke_{id}), con un botón que lleva a
//     «Buscar lockes»: las plazas se piden y se dan siempre aquí.
//   · Deja de salir al llenarse, al terminar el locke, al apagarlo o a los DIAS_BUSCANDO días.
//   · Si uno de los que entraron se va (o lo echan), su plaza vuelve a salir: lo mira la web de quien lo creó (repasar).
//   · Nunca con apuesta: nadie pierde Pokédólares con desconocidos.

import { usuarioActual, baseDeDatos } from "./nube.js";
import { perfilesDe } from "./perfiles.js";
import { alCambiarLockes, lockePorId, lockesDelServidor, invitarALocke } from "./lockes.js";
import { alCambiarTorneos, torneoPorId, invitarAlTorneo } from "./torneos.js";
import { misHilos, alCambiarAvisosForo } from "./avisos-foro.js";
import {
  busquedaDe, faltanEnGrupo, cargarHilo, crearHilos, editarHilo, cerrarHilo, borrarHilo, responderSolicitud, quitarDelGrupo
} from "./foro.js";

export const DIAS_BUSCANDO = 14;
export const MAX_JUGADORES = 20;  // los que caben en un locke (firestore.rules)
export const MAX_FRASE = 200;
const DIA = 24 * 60 * 60 * 1000;

const idDe = (clase, id) => `${clase}_${id}`;
const idAnuncio = (clase, id) => `busco_${clase}_${id}`;
const caducada = (hilo) => Date.now() - hilo.creado > DIAS_BUSCANDO * DIA;

export function sigueBuscando(hilo) {
  return Boolean(hilo) && !hilo.cerrado && !caducada(hilo) && faltanEnGrupo(hilo) > 0;
}

// La de un locke o un torneo mío (aunque ya no busque), o null
export function miBusqueda(clase, id) {
  return misHilos().find((hilo) => hilo.id === idDe(clase, id)) || null;
}

// El hilo del foro que la anuncia, si lo hay y sigue abierto
export function miAnuncio(clase, id) {
  return misHilos().find((hilo) => hilo.id === idAnuncio(clase, id) && !hilo.cerrado) || null;
}

// Las mías que siguen buscando
export function misBusquedas() {
  return misHilos().filter((hilo) => busquedaDe(hilo.id) && sigueBuscando(hilo));
}

// ---------- Encenderla y apagarla ----------

// cosa: el locke o el torneo, { id, nombre, juego, juegoOtro, tipo: su nombre }. Vale también para cambiar lo que ya hay.
// anuncio: el título del hilo del foro, o "" para no publicarlo
export async function buscarGente(clase, { id, nombre, juego = "", juegoOtro = "", tipo = "" }, { faltan, frase = "", anuncio = "" }) {
  const datos = { categoria: "busco", texto: frase.slice(0, MAX_FRASE), juego, juegoOtro, tipo };
  // (las reglas piden un título de tres letras o más)
  const titulo = nombre.trim().length >= 3 ? nombre : `Locke ${nombre}`;
  let [busqueda, hilo] = await Promise.all([cargarHilo(idDe(clase, id)), cargarHilo(idAnuncio(clase, id))]);
  // Pasados los días, se empieza otra vez: la fecha de un hilo no se puede cambiar
  if (busqueda && caducada(busqueda)) {
    await borrarHilo(busqueda.id);
    busqueda = null;
  }

  const nuevos = [];
  if (busqueda) await editarHilo(busqueda, { ...datos, titulo, huecos: Math.min(MAX_JUGADORES, busqueda.grupo.length + faltan), cerrado: false });
  else nuevos.push({ ...datos, id: idDe(clase, id), titulo, huecos: faltan });

  if (anuncio) {
    if (hilo) await editarHilo(hilo, { ...datos, titulo: anuncio, cerrado: false });
    else nuevos.push({ ...datos, id: idAnuncio(clase, id), titulo: anuncio });
  } else if (hilo) await retirarAnuncio(hilo);

  if (nuevos.length) await crearHilos(nuevos);
}

// El hilo del foro: fuera, salvo que alguien haya escrito en él (entonces se cierra)
function retirarAnuncio(hilo) {
  if (!hilo.respuestas) return borrarHilo(hilo.id);
  return hilo.cerrado ? undefined : cerrarHilo(hilo, true);
}

export async function dejarDeBuscar(clase, id) {
  const busqueda = miBusqueda(clase, id);
  const hilo = miAnuncio(clase, id);
  if (busqueda && !busqueda.cerrado) await cerrarHilo(busqueda, true);
  if (hilo) await retirarAnuncio(hilo);
}

// Con el locke (o el torneo) borrado
export async function borrarBusqueda(clase, id) {
  for (const cual of [idDe(clase, id), idAnuncio(clase, id)]) {
    if (misHilos().some((hilo) => hilo.id === cual)) await borrarHilo(cual);
  }
}

// ---------- Dar las plazas ----------

// Primero, dentro; después, su solicitud: si algo falla a medias, la solicitud sigue ahí
export async function responderPlaza(busqueda, uid, si) {
  const { clase, id } = busquedaDe(busqueda.id);
  if (si) {
    const perfil = (await perfilesDe([uid])).get(uid);
    const cosa = clase === "locke" ? lockePorId(id) : torneoPorId(id);
    if (!cosa || cosa.estado === "cerrado" || cosa.jugadores.length >= (clase === "locke" ? MAX_JUGADORES : 8)) throw new Error("no-cabe");
    if (!cosa.jugadores.includes(uid)) {
      if (clase === "locke") await invitarALocke(id, [perfil], undefined, { dentro: true });
      else await invitarAlTorneo(id, [perfil], { dentro: true });
    }
  }
  await responderSolicitud(busqueda, uid, si);
  const hilo = miAnuncio(clase, id);
  if (si && hilo && faltanEnGrupo(busqueda) <= 1) await cerrarHilo(hilo, true); // era la última plaza
}

// ---------- Las plazas que quedan libres ----------

let repasando = false;
let temporizador = 0;

async function repasar() {
  if (repasando || !usuarioActual() || !baseDeDatos()) return;
  repasando = true;
  try {
    for (const busqueda of misHilos()) {
      const { clase, id } = busquedaDe(busqueda.id) || {};
      if (!clase || (clase === "locke" && !lockesDelServidor())) continue;
      const cosa = clase === "locke" ? lockePorId(id) : torneoPorId(id);
      if (!cosa) continue;
      if (cosa.estado !== (clase === "locke" ? "abierto" : "inscripcion")) {
        if (!busqueda.cerrado) await dejarDeBuscar(clase, id);
        continue;
      }
      if (busqueda.grupo.every((uid) => cosa.jugadores.includes(uid))) continue;
      // Que lo diga el servidor: con la web abierta en dos sitios, puede que aquí aún no haya llegado el locke con quien acaba de entrar
      const { bd, fn } = baseDeDatos();
      const suyo = await fn.getDocFromServer(fn.doc(bd, clase === "locke" ? "lockes" : "torneos", id));
      if (!suyo.exists()) continue;
      const fuera = busqueda.grupo.filter((uid) => !suyo.data().jugadores.includes(uid));
      // Estaba cerrada por estar llena: se vuelve a abrir. Si la habían apagado, sigue apagada
      const cerrado = busqueda.cerrado && faltanEnGrupo(busqueda) > 0;
      let ahora = busqueda;
      for (const uid of fuera) {
        await quitarDelGrupo(ahora, uid, cerrado);
        ahora = { ...ahora, grupo: ahora.grupo.filter((otro) => otro !== uid) };
      }
      const hilo = misHilos().find((cada) => cada.id === idAnuncio(clase, id));
      if (!cerrado && hilo && hilo.cerrado) await cerrarHilo(hilo, false);
    }
  } catch (error) {
    console.error("No se han podido repasar las plazas de «Buscar lockes»", error);
  }
  repasando = false;
}

// Se llama una vez al arrancar la web (js/sesion.js)
export function iniciarBuscaGente() {
  const luego = () => {
    clearTimeout(temporizador);
    temporizador = setTimeout(repasar, 2000);
  };
  alCambiarAvisosForo(luego);
  alCambiarLockes(luego);
  alCambiarTorneos(luego);
}
