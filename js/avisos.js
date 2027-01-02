// ---------- Buzón de invitaciones ----------
//
// La campana va a la derecha de tu nombre, abajo del panel lateral, con un número cuando hay
// algo pendiente. Está ahí y no dentro de «Amigos» a propósito: una invitación a un locke
// puede llegar mientras estás montando un equipo, y así la ves desde cualquier sección.
// Como vive dentro de .sesion-usuario, se esconde sola cuando no hay sesión.
//
// Dentro cabe (y, aparte, el botón de chats junto a la campana):
//   · solicitudes de amistad que te han mandado
//   · invitaciones a un locke de «Lockes»
//   · avisos del árbitro de normas: lo que ha visto en la partida de otro jugador de un locke
//     tuyo con árbitro (js/partida/arbitro.js). Se quitan con el visto, y se guardan como
//     vistos en tu cuenta para no volver a salir en otro dispositivo.
//   · respuestas nuevas a tus hilos del foro (js/comun/avisos-foro.js)
//   · sugerencias que manda la gente desde Inicio: solo al administrador (js/comun/sugerencias.js)
//   · gente nueva en tu locke de la semana, a todos los que lo juegan (js/comun/semana.js)
//   · combates de «Combates» (js/lucha/): retos que te mandan, combates que el otro pide cancelar y luchas en las
//     que te toca elegir (js/comun/luchas.js)
//
// Las listas están escuchadas en vivo, así que el número sube y baja solo.
//
// «Visto» (el ojo): quita un aviso sin aceptar ni rechazar. Se apunta en CLAVE_VISTOS (en tu cuenta) como
// «tipo:id» (y, en «te toca», también cuándo cambió: si vuelve a tocarte, sale otra vez).

import { icono } from "./comun/iconos.js";
import { escaparHTML } from "./comun/utilidades.js";
import { t } from "./comun/idioma.js";
import { hayNube, usuarioActual } from "./comun/nube.js";
import {
  alCambiarAmistades, solicitudesRecibidas, aceptarAmistad, borrarAmistad, perfilesDe, colorDeTipo
} from "./comun/perfiles.js";
import {
  alCambiarLockes, invitacionesALockes, aceptarLocke, rechazarLocke, miEstado, lockePorId, escucharInfracciones
} from "./comun/lockes.js";
import { claveDe, escucharApuntados } from "./comun/semana.js";
import { esDeMasAdelante } from "./comun/semana-horas.js";
import { chatsSinLeer, alCambiarChats, estaBloqueado } from "./comun/chat.js";
import { avisosDelForo, marcarHiloVisto, alCambiarAvisosForo, misHilos } from "./comun/avisos-foro.js";
import { busquedaDe } from "./comun/foro.js";
import { alCambiarLuchas, retosRecibidos, luchasEnLasQueMeToca, cancelacionesRecibidas, borrarLucha, rivalDe } from "./comun/luchas.js";
import { alCambiarJuntos, invitacionesJuntos, juntosEnLosQueMeToca, borrarJuntos, otroDe, nombreJuegoJuntos } from "./comun/juntos.js";
import { escucharSugerencias } from "./comun/sugerencias.js";
import { leer, escribir } from "./comun/almacen.js";
import { irA, prepararSeccion } from "./navegacion.js";

const CLAVE_VISTOS = "poketeams-avisos-arbitro-v1"; // ids de los avisos del árbitro que ya has visto
// Tus lockes de la semana: { tu uid: { clave: [uid de los que ya sabes que están] } }. Los demás son gente nueva. (Solo en este navegador)
const CLAVE_CONOCIDOS = "poketeams-semana-conocidos-v1";
// «Antiguas»: lo que estuvo en la campana y ya no está (contestado, visto o pasado), en este navegador:
// { uid: [{ clave, html, cuando }] }, lo más nuevo primero
const CLAVE_HISTORIAL = "poketeams-avisos-historial-v1";
const MAX_HISTORIAL = 60;
let verAntiguas = false;
let enLaCampana = new Map(); // clave (tipo:id) -> html del aviso, en la última pintada
let campanaDe = null;        // de quién era (al cambiar de cuenta no pasa nada al historial)
const oyentesAvisos = new Set();

// Para «Inicio»: cuántos avisos hay y avisar cuando cambia
export function totalDeAvisos() {
  const p = pendientes();
  return Object.values(p).reduce((suma, lista) => suma + lista.length, 0);
}

export function alCambiarAvisos(funcion) {
  oyentesAvisos.add(funcion);
  return () => oyentesAvisos.delete(funcion);
}

function historial(uid) {
  const todo = leer(CLAVE_HISTORIAL, {}) || {};
  return Array.isArray(todo[uid]) ? todo[uid] : [];
}

// Lo que estaba y ya no está pasa al historial (sin botones: ya no se contesta)
function apuntarHistorial(uid, ahora) {
  if (campanaDe !== uid) {
    campanaDe = uid;
    enLaCampana = ahora;
    return;
  }
  const idos = [...enLaCampana].filter(([clave]) => !ahora.has(clave));
  enLaCampana = ahora;
  if (!idos.length || !uid) return;
  const todo = leer(CLAVE_HISTORIAL, {}) || {};
  let lista = Array.isArray(todo[uid]) ? todo[uid] : [];
  for (const [clave, html] of idos) {
    lista = [{ clave, html, cuando: Date.now() }, ...lista.filter((cada) => !(cada.clave === clave && cada.html === html))];
  }
  todo[uid] = lista.slice(0, MAX_HISTORIAL);
  escribir(CLAVE_HISTORIAL, todo);
}

function cuandoFue(ms) {
  const minutos = Math.round((Date.now() - ms) / 60000);
  if (minutos < 60) return t("Hace {n} min", { n: Math.max(1, minutos) });
  if (minutos < 60 * 24) return t("Hace {n} h", { n: Math.round(minutos / 60) });
  return new Date(ms).toLocaleDateString();
}
const DIAS_VIGENTES = 14;                           // los avisos más viejos ya no salen
const MAX_VISTOS = 200;

let boton = null;
let cuenta = null;
let dialogo = null;
let listaDialogo = null;

// uid -> nombre, para las solicitudes de amistad (las de locke ya traen el nombre dentro)
let nombres = new Map();

// ---------- Pintar ----------

function plantillaAmistad(amistad) {
  const nombre = escaparHTML(nombres.get(amistad.otro) || t("Alguien"));
  return `
    <div class="aviso" data-tipo="amistad" data-id="${escaparHTML(amistad.id)}">
      <span class="aviso-icono amistad">${icono("personaMas")}</span>
      <span class="aviso-texto">${t("{nombre} quiere ser tu amigo", { nombre: `<b>${nombre}</b>` })}</span>
      <button class="aviso-si" title="${t("Aceptar")}">${icono("visto")}</button>
      <button class="aviso-no" title="${t("Rechazar")}">${icono("aspa")}</button>
      <button class="aviso-visto" title="${t("Visto")}" aria-label="${t("Visto")}">${icono("ojo")}</button>
    </div>`;
}

function plantillaLocke(locke) {
  const tipo = locke.tipo || { nombre: "Locke", color: "#3498db" };
  const quien = escaparHTML((locke.nombres || {})[locke.creador] || t("Alguien"));

  return `
    <div class="aviso" data-tipo="locke" data-id="${escaparHTML(locke.id)}">
      <span class="aviso-icono de-locke" style="--color-locke: ${colorDeTipo(tipo)}">${icono("espadas")}</span>
      <span class="aviso-texto">
        ${t("{quien} te mete en {locke}", { quien: `<b>${quien}</b>`, locke: `<b>${escaparHTML(locke.nombre)}</b>` })}
        <small>${escaparHTML(tipo.nombre)} · ${t("{n} vidas", { n: locke.vidasIniciales })}</small>
      </span>
      <button class="aviso-si" title="${t("Entrar")}">${icono("visto")}</button>
      <button class="aviso-no" title="${t("No entrar")}">${icono("aspa")}</button>
      <button class="aviso-visto" title="${t("Visto")}" aria-label="${t("Visto")}">${icono("ojo")}</button>
    </div>`;
}

// ---------- Avisos del árbitro ----------

const escuchas = new Map(); // id del locke -> { avisos: [...], parar }
let textoInfraccion = null; // de js/partida/infracciones.js: se baja la primera vez que hace falta

// Escucha los avisos de los lockes con árbitro en los que estás dentro y siguen abiertos
function vigilar(lockes) {
  const usuario = usuarioActual();
  const quiero = new Set(
    usuario && hayNube()
      ? lockes.filter((locke) => locke.arbitro && locke.estado !== "cerrado" && miEstado(locke) === "aceptado").map((locke) => locke.id)
      : []
  );

  for (const [id, escucha] of escuchas) {
    if (quiero.has(id)) continue;
    escucha.parar();
    escuchas.delete(id);
  }
  for (const id of quiero) {
    if (escuchas.has(id)) continue;
    const escucha = { avisos: [], parar: () => {} };
    escuchas.set(id, escucha);
    escucha.parar = escucharInfracciones(id, (avisos) => {
      escucha.avisos = avisos;
      if (avisos.length && !textoInfraccion) {
        import("./partida/infracciones.js").then((modulo) => {
          textoInfraccion = modulo.textoInfraccion;
          pintar();
        }).catch((error) => console.error(error));
      }
      pintar();
    });
  }
}

// Los de otros que aún no has visto, del más nuevo al más viejo
function avisosDelArbitro() {
  const usuario = usuarioActual();
  if (!usuario || !hayNube()) return [];
  const vistos = new Set(leer(CLAVE_VISTOS, []) || []);
  const desde = Date.now() - DIAS_VIGENTES * 86400000;
  const lista = [];
  for (const [id, escucha] of escuchas) {
    const locke = lockePorId(id);
    if (!locke) continue;
    for (const aviso of escucha.avisos) {
      if (aviso.uid !== usuario.uid && aviso.cuando > desde && !vistos.has(aviso.id)) lista.push({ ...aviso, locke });
    }
  }
  return lista.sort((uno, otro) => otro.cuando - uno.cuando);
}

function marcarVisto(id) {
  const vistos = (leer(CLAVE_VISTOS, []) || []).filter((cada) => cada !== id);
  vistos.push(id);
  escribir(CLAVE_VISTOS, vistos.slice(-MAX_VISTOS));
  pintar();
}

function plantillaArbitro(aviso) {
  const negrita = (dato) => `<b>${escaparHTML(dato)}</b>`;
  const quien = negrita((aviso.locke.nombres || {})[aviso.uid] || t("Alguien"));
  const caso = textoInfraccion ? textoInfraccion(aviso.detalle, negrita) : "";

  return `
    <div class="aviso" data-tipo="arbitro" data-id="${escaparHTML(aviso.id)}">
      <span class="aviso-icono arbitro">${icono("aviso")}</span>
      <span class="aviso-texto aviso-ir" title="${t("Ir a Lockes")}">
        ${t("El árbitro ve algo raro en {quien}: {caso}", { quien, caso })}
        <small>${escaparHTML(aviso.locke.nombre)}</small>
      </span>
      <button class="aviso-si" title="${t("Entendido")}">${icono("visto")}</button>
    </div>`;
}

// ---------- Gente nueva en tu locke de la semana ----------

const semanas = new Map(); // clave -> { locke (su id), apuntados: [uid], parar }

// Escucha quién se apunta a los que juegas (el administrador, también al que propone)
function vigilarSemanas(lockes) {
  const usuario = usuarioActual();
  const quiero = new Map(usuario && hayNube()
    ? lockes.filter((locke) => locke.semana && !esDeMasAdelante(locke) && locke.estado !== "cerrado" && locke.creador === usuario.uid).map((locke) => [claveDe(locke), locke.id])
    : []);
  for (const [clave, suya] of semanas) {
    if (quiero.has(clave)) continue;
    suya.parar();
    semanas.delete(clave);
  }
  for (const [clave, locke] of quiero) {
    if (semanas.has(clave)) continue;
    const suya = { locke, apuntados: [], parar: () => {} };
    semanas.set(clave, suya);
    suya.parar = escucharApuntados(clave, (apuntados) => {
      suya.apuntados = apuntados;
      // La primera vez, los que ya estaban no son nuevos
      if (!conocidosDe(clave)) guardarConocidos(clave);
      const faltan = nuevosDe(clave).filter((uid) => !nombres.has(uid));
      if (faltan.length) {
        perfilesDe(faltan).then((perfiles) => {
          for (const [uid, perfil] of perfiles) nombres.set(uid, perfil.nombre);
          pintar();
        }).catch((error) => console.error(error));
      }
      pintar();
    });
  }
}

const miUid = () => (usuarioActual() || {}).uid;
const misConocidos = () => (leer(CLAVE_CONOCIDOS, {}) || {})[miUid()] || {};
const conocidosDe = (clave) => misConocidos()[clave];
const nuevosDe = (clave) => semanas.get(clave).apuntados.filter((uid) => !(conocidosDe(clave) || []).includes(uid) && !estaBloqueado(uid));

// Los que hay ahora ya los conoces. (Solo se recuerdan los últimos lockes)
function guardarConocidos(clave) {
  if (!miUid()) return;
  const mios = Object.entries({ ...misConocidos(), [clave]: semanas.get(clave).apuntados });
  escribir(CLAVE_CONOCIDOS, {
    ...leer(CLAVE_CONOCIDOS, {}),
    [miUid()]: Object.fromEntries(mios.sort(([una], [otra]) => otra.localeCompare(una)).slice(0, 8))
  });
}

const semanasConGente = () => [...semanas].map(([clave, suya]) => ({ clave, locke: lockePorId(suya.locke), nuevos: nuevosDe(clave) }))
  .filter((cada) => cada.locke && cada.nuevos.length);

function plantillaSemana({ clave, locke, nuevos }) {
  const quien = `<b>${escaparHTML(nombres.get(nuevos[nuevos.length - 1]) || t("Alguien"))}</b>`;
  const mas = nuevos.length - 1;
  return `
    <div class="aviso" data-tipo="semana" data-id="${escaparHTML(clave)}">
      <span class="aviso-icono de-locke" style="--color-locke: ${colorDeTipo(locke.tipo)}">${icono("personaMas")}</span>
      <span class="aviso-texto aviso-ir" title="${t("Abrir")}">
        ${!mas ? t("{quien} se ha apuntado a tu locke de la semana", { quien })
          : t(mas === 1 ? "{quien} y 1 persona más se han apuntado a tu locke de la semana" : "{quien} y {n} personas más se han apuntado a tu locke de la semana", { quien, n: mas })}
        <small>${escaparHTML(locke.nombre)}</small>
      </span>
      <button class="aviso-si" title="${t("Entendido")}">${icono("visto")}</button>
    </div>`;
}

function verSemana(clave) {
  guardarConocidos(clave);
  pintar();
}

async function abrirSemanaDesdeAviso(clave) {
  const { locke } = semanas.get(clave);
  verSemana(clave);
  dialogo.close();
  await irA("lockes");
  (await prepararSeccion("versus")).abrirElLocke(locke);
}

// ---------- Respuestas a tus hilos del foro ----------

// Cuatro clases (js/comun/avisos-foro.js, avisosDelForo): respuestas nuevas en tu hilo, alguien te
// ha respondido, alguien quiere unirse a tu grupo, te han aceptado en uno. Todas abren el hilo. Las dos últimas
// pueden ser de «Buscar lockes» (aviso.busqueda): abren quién quiere entrar, o el locke o el torneo en el que ya estás.
function plantillaForo(aviso) {
  const quien = (nombre) => `<b>${escaparHTML(nombre || t("Alguien"))}</b>`;
  let texto;
  let detalle = escaparHTML(aviso.titulo);
  let simbolo = "mensaje";
  if (aviso.tipo === "respuesta") {
    texto = t("{quien} te ha respondido", { quien: quien(aviso.quien) });
    detalle = `${escaparHTML(aviso.titulo)} · «${escaparHTML(aviso.texto.length > 70 ? `${aviso.texto.slice(0, 70)}…` : aviso.texto)}»`;
    simbolo = "deshacer";
  } else if (aviso.busqueda) {
    const torneo = aviso.busqueda.clase === "torneo";
    if (aviso.tipo === "aceptado") texto = t(torneo ? "{quien} te ha metido en su torneo" : "{quien} te ha metido en su locke", { quien: quien(aviso.quien) });
    else if (aviso.quienes.length > 1) texto = t(torneo ? "{n} personas quieren entrar en tu torneo" : "{n} personas quieren entrar en tu locke", { n: aviso.quienes.length });
    else texto = t(torneo ? "{quien} quiere entrar en tu torneo" : "{quien} quiere entrar en tu locke", { quien: quien(aviso.quienes[0]) });
    simbolo = aviso.tipo === "aceptado" ? (torneo ? "trofeo" : "espadas") : "personaMas";
  } else if (aviso.tipo === "solicitud") {
    const nombres = aviso.quienes.filter(Boolean);
    texto = aviso.quienes.length === 1
      ? t("{quien} quiere unirse a tu grupo", { quien: quien(nombres[0]) })
      : t("{n} personas quieren unirse a tu grupo", { n: aviso.quienes.length });
    simbolo = "personaMas";
  } else if (aviso.tipo === "aceptado") {
    texto = t("{quien} te ha aceptado en su grupo", { quien: quien(aviso.quien) });
    simbolo = "amigos";
  } else if (aviso.tipo === "nuevo-hilo") {
    texto = t("{quien} ha abierto un hilo", { quien: quien(aviso.quien) });
    if (aviso.nuevas) detalle += ` · ${t(aviso.nuevas === 1 ? "{n} respuesta" : "{n} respuestas", { n: aviso.nuevas })}`;
    simbolo = "mas";
  } else if (aviso.tipo === "actividad") {
    texto = t(aviso.nuevas === 1 ? "{n} respuesta nueva en el foro" : "{n} respuestas nuevas en el foro", { n: aviso.nuevas });
    simbolo = "mensaje";
  } else {
    texto = t(aviso.nuevas === 1 ? "{n} respuesta nueva en tu hilo" : "{n} respuestas nuevas en tu hilo", { n: aviso.nuevas });
  }
  return `
    <div class="aviso" data-tipo="foro" data-id="${escaparHTML(aviso.id)}">
      <span class="aviso-icono foro">${icono(simbolo)}</span>
      <span class="aviso-texto aviso-ir" title="${aviso.busqueda ? t("Abrir") : t("Abrir el hilo")}">
        ${texto}
        <small>${detalle}</small>
      </span>
      <button class="aviso-si" title="${t("Entendido")}">${icono("visto")}</button>
    </div>`;
}

// El foro se descarga la primera vez; el hilo se abre una vez que la sección está lista
async function abrirHiloDelForo(id) {
  dialogo.close();
  const busqueda = busquedaDe(id);
  if (busqueda) return abrirBusqueda(id, busqueda);
  await irA("foro");
  const foro = await prepararSeccion("foro");
  foro.abrirHiloDe(id);
  marcarHiloVisto(id);
  return undefined;
}

// De «Buscar lockes»: si es mío, quién quiere entrar; si no, el locke o el torneo en el que me han metido
async function abrirBusqueda(idHilo, { clase, id }) {
  if (misHilos().some((hilo) => hilo.id === idHilo)) return (await import("./versus/buscar.js")).abrirPlazas(idHilo);
  marcarHiloVisto(idHilo);
  if (clase === "locke") {
    await irA("lockes");
    (await prepararSeccion("versus")).abrirElLocke(id);
  } else {
    await irA("lucha");
    await prepararSeccion("lucha");
    (await import("./lucha/torneos.js")).abrirTorneos(id);
  }
  return undefined;
}

// ---------- Luchas ----------

// Las luchas de la campana: retos, combates que el otro pide cancelar y combates en los que te toca (cada uno
// una vez: si te toca y además te piden cancelar, sale lo de cancelar)
function luchasConAviso() {
  const ids = new Set();
  return [...retosRecibidos(), ...cancelacionesRecibidas(), ...luchasEnLasQueMeToca()].filter((lucha) => {
    if (ids.has(lucha.id)) return false;
    ids.add(lucha.id);
    return true;
  });
}

// Un reto que te mandan (aceptar abre «Lucha» para elegir equipo), un combate que el otro pide cancelar (se
// contesta dentro) o una lucha en la que te toca
function plantillaLucha(lucha) {
  const uid = usuarioActual().uid;
  const quien = `<b>${escaparHTML((lucha.nombres || {})[rivalDe(lucha, uid)] || t("Alguien"))}</b>`;
  const reto = lucha.estado === "reto";
  const cancelar = !reto && lucha.cancelar && lucha.cancelar !== uid;
  return `
    <div class="aviso" data-tipo="lucha" data-id="${escaparHTML(lucha.id)}">
      <span class="aviso-icono lucha">${icono("lucha")}</span>
      <span class="aviso-texto aviso-ir" title="${t("Ir a Combates")}">
        ${reto ? t("{quien} te reta a un combate", { quien })
          : cancelar ? t("{quien} quiere cancelar vuestro combate", { quien })
            : t("Te toca en tu combate contra {quien}", { quien })}
      </span>
      ${reto
        ? `<button class="aviso-si" title="${t("Elegir equipo y aceptar")}">${icono("visto")}</button>
           <button class="aviso-no" title="${t("Rechazar")}">${icono("aspa")}</button>`
        : ""}
      <button class="aviso-visto" title="${t("Visto")}" aria-label="${t("Visto")}">${icono("ojo")}</button>
    </div>`;
}

// ---------- Juegos con amigos ----------

function plantillaJuntos(partida) {
  const uid = usuarioActual().uid;
  const quien = `<b>${escaparHTML((partida.nombres || {})[otroDe(partida, uid)] || t("Alguien"))}</b>`;
  const juego = `<b>${escaparHTML(nombreJuegoJuntos(partida.juego))}</b>`;
  const reto = partida.estado === "reto";
  return `
    <div class="aviso" data-tipo="juntos" data-id="${escaparHTML(partida.id)}">
      <span class="aviso-icono juntos">${icono("dados")}</span>
      <span class="aviso-texto aviso-ir" title="${t("Ir a Juegos")}">
        ${reto ? t("{quien} te invita a jugar a {juego}", { quien, juego }) : t("Te toca en {juego} con {quien}", { quien, juego })}
      </span>
      ${reto ? `<button class="aviso-no" title="${t("Rechazar")}">${icono("aspa")}</button>` : ""}
      <button class="aviso-visto" title="${t("Visto")}" aria-label="${t("Visto")}">${icono("ojo")}</button>
    </div>`;
}

// ---------- Sugerencias (solo el administrador) ----------

let sugerencias = []; // las últimas, en vivo

function plantillaSugerencia(sugerencia) {
  const quien = `<b>${escaparHTML(sugerencia.nombre || t("Alguien"))}</b>`;
  const texto = String(sugerencia.texto || "");
  return `
    <div class="aviso" data-tipo="sugerencia" data-id="${escaparHTML(sugerencia.id)}">
      <span class="aviso-icono de-sugerencia">${icono("sobre")}</span>
      <span class="aviso-texto aviso-ir" title="${t("Ir a Sugerencias")}">
        ${t("{quien} te ha mandado una sugerencia", { quien })}
        <small>«${escaparHTML(texto.length > 70 ? `${texto.slice(0, 70)}…` : texto)}»</small>
      </span>
      <button class="aviso-visto" title="${t("Visto")}" aria-label="${t("Visto")}">${icono("ojo")}</button>
    </div>`;
}

// Las que aún no has visto (la pestaña «Sugerencias» del foro lleva este número)
export function sugerenciasSinVer() {
  return pendientes().sugerencias.length;
}

// Al abrir esa pestaña: las que salen en ella quedan vistas
export function marcarSugerenciasVistas(ids) {
  const nuevas = pendientes().sugerencias.filter((cada) => ids.includes(cada.id)).map(claveVista.sugerencia);
  if (!nuevas.length) return;
  escribir(CLAVE_VISTOS, [...(leer(CLAVE_VISTOS, []) || []), ...nuevas].slice(-MAX_VISTOS));
  pintar();
}

async function abrirSugerenciasDelForo() {
  dialogo.close();
  await irA("foro");
  const foro = await prepararSeccion("foro");
  await foro.abrirSugerencias();
}

async function abrirJuntosDesdeAviso(id) {
  dialogo.close();
  await irA("juegos");
  const juegos = await prepararSeccion("juegos");
  juegos.abrirPartidaJuntos(id);
}

async function abrirLuchaDesdeAviso(id) {
  dialogo.close();
  await irA("lucha");
  const lucha = await prepararSeccion("lucha");
  lucha.abrirLucha(id);
}

// La clave con la que se apunta un aviso como visto (en «te toca», con cuándo cambió)
const claveVista = {
  amistad: (amistad) => `amistad:${amistad.id}`,
  locke: (locke) => `locke:${locke.id}`,
  lucha: (lucha) => `lucha:${lucha.id}:${lucha.estado === "reto" ? "reto" : lucha.actualizado || ""}`,
  juntos: (partida) => `juntos:${partida.id}:${partida.estado === "reto" ? "reto" : partida.actualizado || ""}`,
  sugerencia: (sugerencia) => `sugerencia:${sugerencia.id}`
};

function pendientes() {
  if (!hayNube() || !usuarioActual()) return { amistades: [], lockes: [], semana: [], arbitro: [], foro: [], luchas: [], juntos: [], sugerencias: [] };
  const vistos = new Set(leer(CLAVE_VISTOS, []) || []);
  const sinVer = (tipo) => (cada) => !vistos.has(claveVista[tipo](cada));
  return {
    amistades: solicitudesRecibidas().filter(sinVer("amistad")), lockes: invitacionesALockes().filter(sinVer("locke")),
    semana: semanasConGente(), arbitro: avisosDelArbitro(), foro: avisosDelForo(),
    luchas: luchasConAviso().filter(sinVer("lucha")),
    juntos: [...invitacionesJuntos(), ...juntosEnLosQueMeToca()].filter(sinVer("juntos")),
    sugerencias: sugerencias.filter((cada) => cada.creado > Date.now() - DIAS_VIGENTES * 86400000).filter(sinVer("sugerencia"))
  };
}

// El ojo: lo busca en su lista (para la clave) y lo apunta como visto
function marcarAvisoVisto(tipo, id) {
  const listas = {
    amistad: () => solicitudesRecibidas(), locke: () => invitacionesALockes(),
    lucha: luchasConAviso, juntos: () => [...invitacionesJuntos(), ...juntosEnLosQueMeToca()],
    sugerencia: () => sugerencias
  };
  const cual = listas[tipo] && listas[tipo]().find((cada) => cada.id === id);
  if (cual) marcarVisto(claveVista[tipo](cual));
}

const plantillaNada = (texto) => `<div class="avisos-nada">${icono("campana")}<p>${texto}</p></div>`;

function pintar() {
  const { amistades, lockes, semana, arbitro, foro, luchas, juntos, sugerencias } = pendientes();
  const total = amistades.length + lockes.length + semana.length + arbitro.length + foro.length + luchas.length + juntos.length + sugerencias.length;
  for (const funcion of oyentesAvisos) funcion(total);

  cuenta.textContent = total;
  cuenta.hidden = total === 0;
  boton.classList.toggle("con-avisos", total > 0);
  boton.title = total === 0 ? t("Notificaciones") : t(total === 1 ? "Tienes {n} notificación" : "Tienes {n} notificaciones", { n: total });

  const html = [...amistades.map(plantillaAmistad), ...lockes.map(plantillaLocke), ...semana.map(plantillaSemana), ...luchas.map(plantillaLucha), ...juntos.map(plantillaJuntos), ...arbitro.map(plantillaArbitro), ...sugerencias.map(plantillaSugerencia), ...foro.map(plantillaForo)];
  const usuario = hayNube() && usuarioActual();
  // Cada aviso, por su clave, para saber cuáles se van (y guardarlos en «Antiguas»)
  const ahora = new Map();
  const molde = document.createElement("div");
  molde.innerHTML = html.join("");
  for (const aviso of molde.querySelectorAll(".aviso")) {
    const copia = aviso.cloneNode(true);
    for (const boton of copia.querySelectorAll("button")) boton.remove();
    copia.classList.add("antigua");
    ahora.set(`${aviso.dataset.tipo}:${aviso.dataset.id}`, copia.outerHTML);
  }
  apuntarHistorial(usuario ? usuario.uid : null, ahora);

  if (verAntiguas) {
    const antiguas = usuario ? historial(usuario.uid) : [];
    listaDialogo.innerHTML = antiguas.length
      ? antiguas.map((cada) => cada.html.replace(/<\/div>\s*$/, `<small class="aviso-cuando">${cuandoFue(cada.cuando)}</small></div>`)).join("")
      : plantillaNada(t("No hay notificaciones antiguas."));
    return;
  }
  listaDialogo.innerHTML = total ? html.join("") : plantillaNada(t("No tienes nada pendiente."));
}

// «Nuevas | Antiguas»: la sombra se desliza (css/layout.css, .selector-doble)
function elegirVista(antiguas) {
  verAntiguas = antiguas;
  const selector = dialogo.querySelector(".avisos-ver");
  selector.classList.toggle("en-segundo", antiguas);
  for (const boton of selector.querySelectorAll("button")) {
    const elegido = (boton.dataset.verAvisos === "antiguas") === antiguas;
    boton.classList.toggle("elegido", elegido);
    boton.setAttribute("aria-pressed", String(elegido));
  }
  pintar();
}

// Los nombres de quien te manda una solicitud hay que ir a buscarlos a su perfil
async function traerNombres(amistades) {
  const faltan = amistades.map((amistad) => amistad.otro).filter((uid) => !nombres.has(uid));
  if (!faltan.length) return;

  const perfiles = await perfilesDe(faltan);
  for (const [uid, perfil] of perfiles) nombres.set(uid, perfil.nombre);
  pintar();
}

// ---------- Contestar ----------

async function contestar(aviso, acepta) {
  const { tipo, id } = aviso.dataset;

  for (const cada of aviso.querySelectorAll("button")) cada.disabled = true;

  try {
    if (tipo === "amistad") {
      if (acepta) await aceptarAmistad(id);
      else await borrarAmistad(id);
    } else {
      if (acepta) await aceptarLocke(id);
      else await rechazarLocke(id);
    }
  } catch (error) {
    console.error(error);
    for (const cada of aviso.querySelectorAll("button")) cada.disabled = false;
  }
}

// ---------- Arranque ----------

export function iniciarAvisos() {
  boton = document.querySelector(".avisos-boton:not(.chat-boton)");
  dialogo = document.querySelector("#dialogo-avisos");
  listaDialogo = dialogo.querySelector(".avisos-lista");
  dialogo.querySelector("h2").insertAdjacentHTML("afterbegin", icono("campana"));

  boton.innerHTML = `${icono("campana")}<span class="avisos-cuenta" hidden></span>`;
  cuenta = boton.querySelector(".avisos-cuenta");

  boton.addEventListener("click", () => {
    elegirVista(false);
    dialogo.showModal();
  });
  dialogo.querySelector(".avisos-ver").addEventListener("click", (e) => {
    const cual = e.target.closest("[data-ver-avisos]");
    if (cual) elegirVista(cual.dataset.verAvisos === "antiguas");
  });
  dialogo.querySelector("#avisos-cerrar").addEventListener("click", () => dialogo.close());

  // Los chats, al lado de la campana: el número es de los chats con algo sin leer. La ventana
  // se descarga la primera vez que se abre.
  const botonChat = document.querySelector(".chat-boton");
  botonChat.innerHTML = `${icono("mensaje")}<span class="avisos-cuenta" hidden></span>`;
  const cuentaChat = botonChat.querySelector(".avisos-cuenta");
  botonChat.addEventListener("click", () => {
    import("./chat.js").then((modulo) => modulo.abrirChat()).catch((error) => console.error(error));
  });
  alCambiarChats(() => {
    const sinLeer = chatsSinLeer().length;
    cuentaChat.textContent = sinLeer;
    cuentaChat.hidden = sinLeer === 0;
    botonChat.classList.toggle("con-avisos", sinLeer > 0);
    botonChat.title = sinLeer === 0
      ? t("Chats")
      : t(sinLeer === 1 ? "Tienes {n} chat con mensajes sin leer" : "Tienes {n} chats con mensajes sin leer", { n: sinLeer });
  });

  listaDialogo.addEventListener("click", (e) => {
    const aviso = e.target.closest(".aviso");
    if (aviso && aviso.classList.contains("antigua")) return;
    if (aviso && e.target.closest(".aviso-visto")) {
      marcarAvisoVisto(aviso.dataset.tipo, aviso.dataset.id);
      return;
    }
    const si = e.target.closest(".aviso-si");
    const no = e.target.closest(".aviso-no");
    if (aviso && aviso.dataset.tipo === "foro") {
      if (si) marcarHiloVisto(aviso.dataset.id);
      else if (e.target.closest(".aviso-ir")) abrirHiloDelForo(aviso.dataset.id).catch((error) => console.error(error));
      return;
    }
    if (aviso && aviso.dataset.tipo === "lucha") {
      if (no) {
        for (const cada of aviso.querySelectorAll("button")) cada.disabled = true;
        borrarLucha(aviso.dataset.id).catch((error) => {
          console.error(error);
          for (const cada of aviso.querySelectorAll("button")) cada.disabled = false;
        });
      } else if (si || e.target.closest(".aviso-ir")) abrirLuchaDesdeAviso(aviso.dataset.id).catch((error) => console.error(error));
      return;
    }
    if (aviso && aviso.dataset.tipo === "juntos") {
      if (no) {
        for (const cada of aviso.querySelectorAll("button")) cada.disabled = true;
        borrarJuntos(aviso.dataset.id).catch((error) => console.error(error));
      } else if (e.target.closest(".aviso-ir")) abrirJuntosDesdeAviso(aviso.dataset.id).catch((error) => console.error(error));
      return;
    }
    if (aviso && aviso.dataset.tipo === "sugerencia") {
      if (e.target.closest(".aviso-ir")) abrirSugerenciasDelForo().catch((error) => console.error(error));
      return;
    }
    if (aviso && aviso.dataset.tipo === "semana") {
      if (si) verSemana(aviso.dataset.id);
      else if (e.target.closest(".aviso-ir")) abrirSemanaDesdeAviso(aviso.dataset.id).catch((error) => console.error(error));
      return;
    }
    if (aviso && aviso.dataset.tipo === "arbitro") {
      if (si) marcarVisto(aviso.dataset.id);
      else if (e.target.closest(".aviso-ir")) {
        dialogo.close();
        irA("lockes");
      }
      return;
    }
    if (!aviso || (!si && !no)) return;
    contestar(aviso, Boolean(si));
  });

  alCambiarAmistades((amistades) => {
    pintar();
    traerNombres(amistades.filter((amistad) => amistad.estado === "pendiente")).catch((error) =>
      console.error(error)
    );
  });

  alCambiarLockes((lockes) => {
    vigilar(lockes);
    vigilarSemanas(lockes);
    pintar();
  });

  alCambiarAvisosForo(pintar);
  alCambiarLuchas(pintar);
  alCambiarJuntos(pintar);
  escucharSugerencias((nuevas) => {
    sugerencias = nuevas;
    pintar();
  });
}
