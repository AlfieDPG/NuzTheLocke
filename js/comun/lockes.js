// ---------- Lockes compartidos (sección «Lockes») ----------
//
// Un locke es una partida entre varios: su marcador, sus vidas y quién acabó ganando.
// Vive entero en Firestore porque es un dato de dos personas a la vez; si cada navegador
// guardase su copia volvería el problema de quién pisa a quién.
//
// Está escuchado en vivo (onSnapshot): si tu rival quita una vida desde su móvil, a ti te
// cambia en pantalla al momento.
//
// Documento (lockes/{id}), reglas en firestore.rules:
//
//   { nombre, descripcion, tipo: {id,nombre,color}, juego, juegoOtro,
//     juegoPropio,                 // solo lockes de antes: copia de un «juego propio» (ver campo-juego.js)
//     jugadores: [uid],            // todos los metidos, invitados incluidos
//     estados: {uid: "aceptado"|"pendiente"},
//     nombres: {uid}, fotos: {uid}, creador,
//     vidasIniciales, vidasIlimitadas, vidas: {uid:n}, marcador: {uid:n},
//                                  // vidas -1 (ELIMINADO): perdió también la vida cero, está fuera
//     normas: { id, nombre, conGenerales, lista },  // copia del conjunto elegido (normas.js)
//     rutasPropias, capsPropios,   // copias de unas rutas / level caps personalizados (personalizados.js)
//     muertos: {uid: [muerto]},    // cementerio de cada uno (ver Cementerio, abajo)
//     reacciones: {idMuerto: {uid: emoji}},
//     combates, resultados, rom, salon,  // ver «Combates, ROM y salón de la fama»
//     arbitro,                     // qué normas vigila la web (js/partida/arbitro.js)
//     kanto,                       // HeartGold / SoulSilver: si se juega también Kanto (ver conKanto)
//     publico,                     // true: cualquiera con el enlace (seguir.html) lo mira, sin sesión
//     visible,                     // true: «Partidas a la vista» (ver Partidas a la vista, abajo)
//     vistos: {uid: [pokémon]},    // con «visible», el equipo de la partida vinculada de cada uno
//     cadena,                      // si es una etapa de una cadena de lockes (ver Cadenas de lockes)
//     estado: "abierto"|"cerrado", ganador, fechaFin: "2025-06-01",
//     contado: [uid], creado, actualizado }
//
// Quién puede tocar qué (lo hacen cumplir las reglas, no solo la pantalla):
//   · tus vidas, tus victorias y tu estado: solo tú
//   · nombre, tipo, juego, ganador y cerrarlo: solo quien lo creó
//   · invitar: cualquiera de dentro
//
// Los nombres y las fotos se copian dentro del locke a propósito: así se pinta de una sola
// lectura y sigue saliendo bien aunque luego dejéis de ser amigos.
//
// «jugadores» lleva también a los invitados que no han contestado: si no, las reglas no les
// dejarían ni leer la invitación. Quién ha aceptado está en «estados».

import { usuarioActual, baseDeDatos, alCambiarSesion, cuandoEsteSincronizado } from "./nube.js";
import { esDeMasAdelante } from "./semana-horas.js";
import { apuntarLockesGanados, hayLockesSinApuntar, miPerfil, alCambiarMiPerfil, guardarMiPerfil } from "./perfiles.js";
import { borrarMisMensajesDeLocke } from "./chat.js";
import { quitarConjuntosAjenos, normasDeLocke } from "./normas.js";
import { hoyComoTexto } from "./utilidades.js";
import { leer, escribir, alCambiar } from "./almacen.js";
import { JUEGOS } from "./juegos.js";
import { lockeConVida, limpiarArchivo } from "./archivo-lockes.js";
import { t } from "./idioma.js";

// «usum» -> «alola» ("" si no es un juego de la web o es un fangame: cada uno va por su lado)
function regionDe(idJuego) {
  const juego = JUEGOS.find((cada) => cada.id === idJuego);
  return juego && juego.region !== "fangames" ? juego.region : "";
}

let todos = [];
let leidos = false; // ya ha llegado la primera lista (o el fallo): sin ella, «no hay ninguno» aún no se sabe
let delServidor = false; // la última lista llegó del servidor (no solo de la caché del navegador)
let dejarDeEscuchar = null;
let fallo = "";
const oyentes = new Set();

// ---------- Leer ----------

export function lockes() {
  return todos;
}

// La vida cero: con 0 vidas se sigue jugando; perder una más deja las vidas en -1, y eso es
// haber perdido el locke. Con el «+» se vuelve a 0 (por si fue sin querer).
export const ELIMINADO = -1;

// Fuera del locke: sin vidas (la vida cero perdida) o rendido
export function estaEliminado(locke, uid) {
  if (!locke) return false;
  if ((locke.rendidos || []).includes(uid)) return true;
  return !locke.vidasIlimitadas && ((locke.vidas || {})[uid] || 0) <= ELIMINADO;
}

export function seHaRendido(locke, uid) {
  return Boolean(locke) && (locke.rendidos || []).includes(uid);
}

// Los que ya has aceptado: los que se enseñan en «Lockes»
export function misLockes() {
  return todos.filter((locke) => miEstado(locke) === "aceptado" && !esDeMasAdelante(locke));
}

// (el administrador) Los lockes de la semana que ya están preparados y aún no han abierto
export const misLockesDeMasAdelante = () => todos.filter((locke) => miEstado(locke) === "aceptado" && esDeMasAdelante(locke));

// Los que te han propuesto y no has contestado
export function invitacionesALockes() {
  return todos.filter((locke) => miEstado(locke) === "pendiente");
}

export function miEstado(locke) {
  const usuario = usuarioActual();
  if (!usuario) return "";
  // Los lockes creados antes de que hubiera invitaciones no tienen «estados»
  return (locke.estados || {})[usuario.uid] || "aceptado";
}

export function estadoDe(locke, uid) {
  return (locke.estados || {})[uid] || "aceptado";
}

export function seSabenLosLockes() {
  return leidos;
}

// La lista de ahora la ha dado el servidor (no solo la copia del navegador)
export function lockesDelServidor() {
  return delServidor && !fallo;
}

// Que un locke no esté en la lista quiere decir que se ha borrado: lo ha dicho el servidor, no la copia del navegador
export function yaNoExiste(id) {
  return Boolean(id) && delServidor && !fallo && !lockePorId(id);
}

export function fallaLosLockes() {
  return fallo;
}

export function alCambiarLockes(funcion) {
  oyentes.add(funcion);
  funcion(todos);
  return () => oyentes.delete(funcion);
}

function avisar() {
  for (const funcion of oyentes) funcion(todos);
}

// ---------- Arranque ----------

export function iniciarLockes() {
  alCambiarSesion((usuario) => {
    if (dejarDeEscuchar) {
      dejarDeEscuchar();
      dejarDeEscuchar = null;
    }

    todos = [];
    leidos = false;
    fallo = "";

    if (!usuario) {
      avisar();
      return;
    }

    escuchar(usuario);
  });

  alCambiarMiPerfil(ponerMiNombre);
  alCambiarMiPerfil(() => liquidarApuestasLockes());
  // Soul Link: al apuntar una captura, a los lockes que lo lleven
  alCambiar((clave) => {
    if (clave === CLAVE_CAPTURAS) subirMisAlmas();
  });
}

// Cada locke guarda una copia del nombre y la foto de cada jugador. Si en alguno los míos no
// son los de mi perfil (me he cambiado el mote o la foto), los pongo al día.
// Se mira al llegar los lockes y al llegar mi perfil.
const renombrando = new Set(); // ids de lockes en los que ya se está escribiendo

function ponerMiNombre() {
  const usuario = usuarioActual();
  const perfil = miPerfil();
  const acceso = baseDeDatos();
  if (!usuario || !perfil || !perfil.mote || !acceso) return;

  const { bd, fn } = acceso;
  const foto = perfil.foto || "";
  for (const locke of todos) {
    const bien = (locke.nombres || {})[usuario.uid] === perfil.mote && ((locke.fotos || {})[usuario.uid] || "") === foto;
    if (bien || renombrando.has(locke.id)) continue;
    renombrando.add(locke.id);
    fn.updateDoc(fn.doc(bd, "lockes", locke.id), { [`nombres.${usuario.uid}`]: perfil.mote, [`fotos.${usuario.uid}`]: foto })
      .catch((error) => console.error("No se ha podido poner mi nombre en un locke", error))
      .finally(() => renombrando.delete(locke.id));
  }
}

// Las normas de cada uno son suyas: las de un locke de otro NO se copian en las tuyas (se ven
// desde el botón «Normas» del locke, que lee la copia que lleva el locke).
//
// Antes sí se copiaban, y las que llegaron así se quitan aquí, una sola vez por cuenta en cada
// navegador. Un conjunto se da por ajeno si lo usa un locke de otro y ninguno tuyo: el dueño
// siempre tiene el locke con el que lo compartió, así que el suyo no se toca. Después de
// juntar con la nube: ver cuandoEsteSincronizado.
const CLAVE_NORMAS_LIMPIAS = "poketeams-normas-ajenas-quitadas-v1"; // [uid]

function quitarNormasQueLlegaronDeOtros(usuario) {
  const hechas = leer(CLAVE_NORMAS_LIMPIAS, []);
  // Solo con la lista de verdad del servidor: la de la caché puede estar a medias
  if (hechas.includes(usuario.uid) || !delServidor) return;

  const idDe = (locke) => {
    const normas = normasDeLocke(locke);
    return normas && normas.id;
  };
  const mias = new Set(todos.filter((locke) => locke.creador === usuario.uid).map(idDe).filter(Boolean));
  const ajenas = todos
    .filter((locke) => locke.creador !== usuario.uid)
    .map(idDe)
    .filter((id) => id && !mias.has(id));
  quitarConjuntosAjenos(ajenas);
  escribir(CLAVE_NORMAS_LIMPIAS, [...hechas, usuario.uid]);
}

// Al cerrarse un locke tuyo, «Rutas» de su juego se queda limpio (lo marcado y lo capturado en
// cada sitio), salvo que tengas otro locke abierto del mismo juego. Cada locke, una sola vez por
// cuenta en cada navegador; los que ya estaban cerrados la primera vez no se tocan.
const CLAVE_RUTAS_LIMPIAS = "poketeams-rutas-limpias-v1"; // { uid: [idLocke] }
const CLAVE_RUTAS = "poketeams-rutas-v2"; // las de js/rutas/index.js
const CLAVE_CAPTURAS = "poketeams-capturas-v1"; // las de js/rutas/capturas.js

// ---------- El progreso de Rutas y Level caps de cada locke ----------
//
// Las marcas de «Rutas» (poketeams-rutas-v2), lo apuntado en cada lugar (poketeams-capturas-v1) y los
// combates superados de «Level caps» (poketeams-levelcaps-v2) van por juego: { idJuego: [...] }. Con un
// solo locke abierto de un juego (lo normal), ese es su progreso y no hay nada más.
//
// Con DOS o más lockes abiertos del mismo juego, cada uno lleva el suyo: el más antiguo («el principal»)
// sigue en la clave del juego y los demás en «idJuego@idLocke». Rutas y Level caps dejan elegir de cuál
// es lo que se ve (elegirLockeDeProgreso) y la actividad solo se apunta en ese. Si el principal se cierra
// (o su jugador queda eliminado), el siguiente pasa a la clave del juego (ascenderProgreso).
//
// campoPropio ("rutasPropias" / "capsPropios"): para las listas personalizadas, cuyo id hace de juego.

const CLAVE_LOCKE_PROGRESO = "poketeams-progreso-locke-v1"; // { idJuego: idLocke }: el elegido

// «Vacío»: con lockes abiertos de ese juego, ver Rutas y Level caps sin el progreso de ninguno (por ejemplo,
// para mirarlo en limpio o llevar una partida tuya aparte). Lo que se marque ahí va en «idJuego@vacio» y
// no se apunta en la actividad de ningún locke.
export const PROGRESO_VACIO = "vacio";
const CLAVE_SUPERADOS_CAPS = "poketeams-levelcaps-v2"; // la de js/levelcaps/index.js

function milisegundosDe(valor) {
  return valor && valor.toMillis ? valor.toMillis() : Number(valor) || 0;
}

// Tus lockes abiertos de ese juego en los que sigues dentro, del más antiguo al más nuevo
export function lockesAbiertosDelJuego(idJuego, campoPropio = "") {
  const usuario = usuarioActual();
  if (!usuario || !idJuego) return [];
  return misLockes()
    .filter((locke) => locke.estado !== "cerrado" && !estaEliminado(locke, usuario.uid))
    .filter((locke) => locke.juego === idJuego || (campoPropio && locke[campoPropio] && locke[campoPropio].id === idJuego))
    .sort((uno, otro) => milisegundosDe(uno.creado) - milisegundosDe(otro.creado) || uno.id.localeCompare(otro.id));
}

// El locke cuyo progreso se ve (null si no hay ninguno de ese juego; PROGRESO_VACIO si se eligió «Vacío»)
export function lockeDeProgreso(idJuego, campoPropio = "") {
  const lista = lockesAbiertosDelJuego(idJuego, campoPropio);
  if (!lista.length) return null;
  const elegido = (leer(CLAVE_LOCKE_PROGRESO, {}) || {})[idJuego];
  if (elegido === PROGRESO_VACIO) return PROGRESO_VACIO;
  return lista.some((locke) => locke.id === elegido) ? elegido : lista[0].id;
}

export function elegirLockeDeProgreso(idJuego, idLocke) {
  const elegidos = leer(CLAVE_LOCKE_PROGRESO, {}) || {};
  if (!idJuego || elegidos[idJuego] === idLocke) return;
  escribir(CLAVE_LOCKE_PROGRESO, { ...elegidos, [idJuego]: idLocke });
}

// Dónde se guarda el progreso de ese locke en ese juego (la clave del juego, salvo los que no son el
// principal cuando hay varios)
export function claveDeProgreso(idJuego, idLocke, campoPropio = "") {
  if (idLocke === PROGRESO_VACIO) return `${idJuego}@${PROGRESO_VACIO}`;
  const lista = lockesAbiertosDelJuego(idJuego, campoPropio);
  if (lista.length < 2 || !idLocke || lista[0].id === idLocke || !lista.some((locke) => locke.id === idLocke)) return idJuego;
  return `${idJuego}@${idLocke}`;
}

// La del locke elegido ahora
export function claveDeProgresoActual(idJuego, campoPropio = "") {
  return claveDeProgreso(idJuego, lockeDeProgreso(idJuego, campoPropio), campoPropio);
}

// Pone en orden las claves «idJuego@idLocke»: fuera las de lockes que ya no siguen abiertos para ti, y
// si el que ahora es el principal tenía la suya, pasa a la clave del juego. Solo con la lista de lockes
// ya del servidor (si no, faltarían lockes y se borraría lo que no toca).
function ascenderProgreso() {
  const usuario = usuarioActual();
  if (!usuario) return;
  const abiertos = new Set(misLockes()
    .filter((locke) => locke.estado !== "cerrado" && !estaEliminado(locke, usuario.uid))
    .map((locke) => locke.id));
  const almacenes = [[CLAVE_RUTAS, "rutasPropias"], [CLAVE_CAPTURAS, "rutasPropias"], [CLAVE_SUPERADOS_CAPS, "capsPropios"]];
  for (const [clave, campoPropio] of almacenes) {
    const guardado = leer(clave, {}) || {};
    let cambiado = false;
    for (const llave of Object.keys(guardado)) {
      const arroba = llave.lastIndexOf("@");
      if (arroba < 0) continue;
      const idJuego = llave.slice(0, arroba);
      const idLocke = llave.slice(arroba + 1);
      if (idLocke === PROGRESO_VACIO) continue; // «Vacío» no es de ningún locke: se queda
      if (!abiertos.has(idLocke)) {
        delete guardado[llave];
        cambiado = true;
        continue;
      }
      const principal = lockesAbiertosDelJuego(idJuego, campoPropio)[0];
      if (principal && principal.id === idLocke) {
        guardado[idJuego] = guardado[llave];
        delete guardado[llave];
        cambiado = true;
      }
    }
    if (cambiado) escribir(clave, guardado);
  }
}

function limpiarRutasDeCerrados(usuario) {
  if (!delServidor) return;
  ascenderProgreso();
  const hechas = leer(CLAVE_RUTAS_LIMPIAS, {}) || {};
  const mios = misLockes();
  limpiarArchivo(mios.map((locke) => locke.id));
  const cerrados = mios.filter((locke) => locke.estado === "cerrado").map((locke) => locke.id);
  if (!hechas[usuario.uid]) {
    escribir(CLAVE_RUTAS_LIMPIAS, { ...hechas, [usuario.uid]: cerrados });
    return;
  }
  const nuevos = mios.filter((locke) => locke.estado === "cerrado" && !hechas[usuario.uid].includes(locke.id));
  if (!nuevos.length) return;

  const abiertos = new Set(mios.filter((locke) => locke.estado !== "cerrado" && !estaEliminado(locke, usuario.uid)).map((locke) => locke.juego));
  const marcadas = leer(CLAVE_RUTAS, {}) || {};
  const capturas = leer(CLAVE_CAPTURAS, {}) || {};
  for (const locke of nuevos) {
    if (!locke.juego || abiertos.has(locke.juego)) continue;
    delete marcadas[locke.juego];
    delete capturas[locke.juego];
  }
  escribir(CLAVE_RUTAS, marcadas);
  escribir(CLAVE_CAPTURAS, capturas);
  escribir(CLAVE_RUTAS_LIMPIAS, { ...hechas, [usuario.uid]: [...hechas[usuario.uid], ...nuevos.map((locke) => locke.id)] });
}

async function recibirNormasDeMisLockes() {
  await cuandoEsteSincronizado();
  const usuario = usuarioActual();
  if (!usuario) return;
  quitarNormasQueLlegaronDeOtros(usuario);

  // Las rutas y level caps personalizados de un locke solo llegan a los tuyos si los abres
  // desde su botón; aquí solo se ponen al día los que ya te llegaron. El módulo solo se
  // descarga si algún locke los lleva.
  const conPropios = misLockes().filter((locke) => locke.rutasPropias || locke.capsPropios);
  if (!conPropios.length) return;
  const { rutasPropias, capsPropios } = await import("./personalizados.js");
  for (const locke of conPropios) {
    if (locke.rutasPropias) rutasPropias.recibirDeLocke(locke.rutasPropias);
    if (locke.capsPropios) capsPropios.recibirDeLocke(locke.capsPropios);
  }
}

// Al cambiar tus rutas o level caps personalizados: los lockes que has creado con ellos se
// quedan con la copia nueva (y a los demás les llega por recibirNormasDeMisLockes).
// campo: "rutasPropias" o "capsPropios"
export async function actualizarPersonalizadoEnMisLockes(campo, copia) {
  const usuario = usuarioActual();
  const acceso = baseDeDatos();
  if (!usuario || !acceso) return;
  const { bd, fn } = acceso;
  await Promise.all(
    todos
      .filter((locke) => locke.creador === usuario.uid && locke[campo] && locke[campo].id === copia.id)
      .filter((locke) => locke[campo].actualizado !== copia.actualizado)
      .map((locke) => fn.updateDoc(fn.doc(bd, "lockes", locke.id), { [campo]: copia, actualizado: Date.now() }))
  );
}

function escuchar(usuario) {
  const { bd, fn } = baseDeDatos();

  // includeMetadataChanges: avisa también cuando lo de la caché queda confirmado por el
  // servidor aunque no cambie nada (hace falta para delServidor; no cuesta lecturas)
  dejarDeEscuchar = fn.onSnapshot(
    fn.query(fn.collection(bd, "lockes"), fn.where("jugadores", "array-contains", usuario.uid)),
    { includeMetadataChanges: true },
    (instantanea) => {
      fallo = "";
      leidos = true;
      delServidor = !instantanea.metadata.fromCache;
      todos = instantanea.docs.map((documento) => ({ id: documento.id, ...documento.data() }));
      avisar();
      liquidarApuestasLockes();

      // Si alguien ha cerrado un locke en el que juego, lo apunto yo en mi perfil (ganado o
      // perdido). Se mira aquí antes de llamar para no lanzar una consulta en cada clic del marcador.
      if (hayLockesSinApuntar(todos)) apuntarLockesGanados().catch((error) => console.error(error));

      ponerMiNombre();
      recibirNormasDeMisLockes();
      // Después de juntar con la nube, para que lo de la nube no lo vuelva a traer
      cuandoEsteSincronizado()
        .then(() => usuarioActual() && limpiarRutasDeCerrados(usuarioActual()))
        .then(subirMisAlmas)
        .catch((error) => console.error(error));
    },
    (error) => {
      console.error("No se han podido leer los lockes", error);
      leidos = true;
      fallo =
        error.code === "permission-denied"
          ? t("Firebase no deja leer los lockes. Falta publicar las reglas de Firestore.")
          : t("No se han podido cargar los lockes.");
      avisar();
    }
  );
}

// ---------- Escribir ----------

function referencia(id) {
  const { bd, fn } = baseDeDatos();
  return { fn, ref: fn.doc(bd, "lockes", id) };
}

export function lockePorId(id) {
  return todos.find((locke) => locke.id === id) || null;
}

// «invitados» puede venir vacío: un locke para ti solo es perfectamente válido, y luego
// siempre se puede meter gente.
// Los combates del locke a partir de sus nombres (uno por combate; "" = sin nombre). Los que
// ya había conservan su id, y con él su resultado.
function combatesNuevos(nombres, anteriores = []) {
  return (nombres || []).map((nombre, i) => ({
    id: (anteriores[i] && anteriores[i].id) || `c${Date.now().toString(36)}${i}${Math.random().toString(36).slice(2, 5)}`,
    nombre: String(nombre || "").trim().slice(0, 30)
  }));
}

export async function crearLocke({
  nombre, descripcion, tipo, juego, juegoOtro, vidas, vidasIlimitadas, normas, rutasPropias, capsPropios, randomizer,
  arbitro, publico, visible = false, soulLink = false, cadena, combates, invitados, nombres, fotos, kanto = false,
  vidasPorJugador, aceptados = [], apuesta = 0, intento = 0, intentoDe = "", semana = "", plazas = 0, premio = 0
}) {
  const usuario = usuarioActual();
  const { bd, fn } = baseDeDatos();
  // Con apuesta no hay invitados que entren sin aceptar (los de una cadena): cada uno paga al aceptar
  apuesta = Number.isInteger(apuesta) && apuesta > 0 && apuesta <= APUESTA_MAXIMA_LOCKE && !aceptados.length ? apuesta : 0;

  const jugadores = [usuario.uid, ...invitados];
  const estados = { [usuario.uid]: "aceptado" };
  const porJugador = { vidas: {}, marcador: {} };

  // aceptados: los que ya están dentro de antes (los de una cadena) y no tienen que volver a aceptar
  for (const uid of invitados) estados[uid] = aceptados.includes(uid) ? "aceptado" : "pendiente";
  for (const uid of jugadores) {
    // vidasPorJugador: con otras vidas que las de partida (la siguiente etapa de una cadena)
    porJugador.vidas[uid] = vidasPorJugador && uid in vidasPorJugador ? vidasPorJugador[uid] : vidasIlimitadas ? 0 : vidas;
    porJugador.marcador[uid] = 0;
  }

  const nuevo = fn.doc(fn.collection(bd, "lockes"));
  const lote = fn.writeBatch(bd);
  if (apuesta) lote.update(fn.doc(bd, "perfiles", usuario.uid), { [`apuestas.${claveApuesta(nuevo.id)}`]: -apuesta, ultimaApuesta: claveApuesta(nuevo.id) });
  lote.set(nuevo, {
    apuesta,
    apostados: apuesta ? [usuario.uid] : [],
    rendidos: [],
    nombre,
    descripcion: descripcion || "",
    tipo,
    juego: juego || "",
    juegoOtro: juegoOtro || "",
    juegoPropio: null,
    jugadores,
    estados,
    nombres,
    fotos,
    creador: usuario.uid,
    vidasIniciales: vidasIlimitadas ? 0 : vidas,
    vidasIlimitadas: Boolean(vidasIlimitadas),
    vidas: porJugador.vidas,
    marcador: porJugador.marcador,
    normas: normas || null,
    rutasPropias: rutasPropias || null,
    capsPropios: capsPropios || null,
    randomizer: randomizer || null,
    arbitro: arbitro || null,
    kanto: juego === "hgss" && Boolean(kanto),
    publico: Boolean(publico),
    visible: Boolean(visible),
    ...(soulLink ? { soulLink: true } : {}),
    cadena: cadena || null,
    ...(intento > 1 ? { intento, intentoDe } : {}),
    ...(semana ? { semana, premio: premio || 0, ...(plazas ? { plazas } : {}) } : {}), // si es el «Locke de la semana» (js/comun/semana.js)
    combates: combatesNuevos(combates),
    resultados: {},
    rom: {},
    estado: "abierto",
    ganador: "",
    fechaFin: "",
    contado: [],
    creado: Date.now(),
    actualizado: Date.now()
  });
  await lote.commit();
  await apuntarSuceso(nuevo.id, "creado");
  return nuevo.id;
}

// Solo tus propias vidas y victorias: las de los demás las cambia cada uno desde su cuenta
// (y las reglas de Firestore rechazarían lo contrario).
export async function cambiarNumero(id, uid, campo, cuanto) {
  const locke = lockePorId(id);
  const usuario = usuarioActual();
  if (!locke || locke.estado === "cerrado" || !usuario || uid !== usuario.uid) return;

  const vidas = campo === "vidas" && !locke.vidasIlimitadas;
  const actual = (locke[campo] || {})[uid] || 0;
  const nuevo = Math.max(vidas ? ELIMINADO : 0, Math.min(999, actual + cuanto));
  if (nuevo === actual) return;

  const { fn, ref } = referencia(id);
  await fn.updateDoc(ref, { [`${campo}.${uid}`]: nuevo, actualizado: Date.now() });
  // Entrar o salir de la vida cero se apunta aparte: «X ha perdido el locke»
  const tipo = !vidas ? "victoria" : Math.min(actual, nuevo) === ELIMINADO ? "eliminado" : "vida";
  await apuntarCambio(id, tipo, Math.sign(cuanto));
}

// Solo quien creó el locke lo cierra, con su ganador o sin ninguno (uid vacío: nadie se pasó
// la ROM). Se apunta el día, que luego sale en la ficha.
export async function elegirGanador(id, uid) {
  const locke = lockePorId(id);
  const usuario = usuarioActual();
  if (!locke || !usuario || locke.creador !== usuario.uid) return;

  const { fn, ref } = referencia(id);
  await fn.updateDoc(ref, {
    estado: "cerrado",
    ganador: uid || "",
    fechaFin: hoyComoTexto(),
    actualizado: Date.now()
  });
  await apuntarSuceso(id, "ganador", { ganador: uid || "" });
  quitarSuEnlace(id);
  dejarDeBuscarGente(id);
  if (uid) await apuntarLockesGanados();
}

// Y deja de salir en «Buscar lockes» (js/comun/busca-gente.js)
function dejarDeBuscarGente(id, borrado = false) {
  return import("./busca-gente.js")
    .then(({ dejarDeBuscar, borrarBusqueda }) => (borrado ? borrarBusqueda : dejarDeBuscar)("locke", id))
    .catch((error) => console.error("No se ha podido quitar el locke de «Buscar lockes»", error));
}

// Terminado o borrado, el enlace para entrar (js/comun/invitaciones.js) ya no hace falta
function quitarSuEnlace(id) {
  return import("./invitaciones.js")
    .then(({ apagarEnlace }) => apagarEnlace(id))
    .catch((error) => console.error("No se ha podido quitar el enlace de invitación del locke", error));
}

// ---------- Cadenas de lockes ----------
//
// Varios lockes seguidos, uno por etapa (un juego por etapa, por ejemplo), pasando de una a la
// siguiente las vidas y unos cuantos Pokémon. Cada etapa es un locke de los de siempre; lo que
// las junta es locke.cadena, una copia en cada etapa (como las normas):
//
//   cadena: { id, nombre, etapa (1, 2...), total (las que se piensan hacer; 0 = sin decir),
//             vidasExtra (las que suma pasarse la ROM de una etapa), pasan (cuántos Pokémon
//             pasan a la siguiente, de 0 a 6) }
//
// Cada grupo se monta la suya: los números los pone quien crea la primera etapa y se pueden
// cambiar en la última. Al terminar una etapa, quien creó la cadena crea la siguiente con
// «Siguiente etapa»: empiezan los que no están eliminados (y no tienen que volver a aceptar),
// cada uno con las vidas que le quedaban más las extra si se pasó la ROM, y los Pokémon que
// marcó en su equipo final como «pasan» (salon[uid].pasan: posiciones de su equipo).

export function nuevoIdCadena() {
  return `c${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

// Las etapas de una cadena, de la primera a la última
export function etapasDeCadena(idCadena, lockes = todos) {
  return lockes
    .filter((locke) => locke.cadena && locke.cadena.id === idCadena)
    .sort((uno, otro) => uno.cadena.etapa - otro.cadena.etapa);
}

// Quién sigue en la cadena tras esta etapa: los que han aceptado y no están eliminados
export function siguenEnLaCadena(locke) {
  return (locke.jugadores || []).filter((uid) => estadoDe(locke, uid) === "aceptado" && !estaEliminado(locke, uid));
}

// Con cuántas vidas empieza cada uno la siguiente etapa: { uid: { quedan, suma, total } }
export function vidasDeLaSiguienteEtapa(locke) {
  const extra = (locke.cadena && locke.cadena.vidasExtra) || 0;
  return Object.fromEntries(
    siguenEnLaCadena(locke).map((uid) => {
      const quedan = Math.max(0, (locke.vidas || {})[uid] || 0);
      const suma = seHaPasadoLaRom(locke, uid) ? extra : 0;
      return [uid, { quedan, suma, total: quedan + suma }];
    })
  );
}

// Los Pokémon que pasan a la siguiente etapa: { uid: [pokemon] }, los que marcó en su equipo
// final (hasta los que deje pasar la cadena)
export function pokemonQuePasan(locke) {
  const limite = (locke.cadena && locke.cadena.pasan) || 0;
  const salida = {};
  for (const uid of siguenEnLaCadena(locke)) {
    const salon = (locke.salon || {})[uid];
    if (!salon) continue;
    const pokemon = (salon.pasan || []).filter((i) => (salon.pokemon || [])[i]).slice(0, limite).map((i) => salon.pokemon[i]);
    if (pokemon.length) salida[uid] = pokemon;
  }
  return salida;
}

// Si esta etapa ya está terminada y hay una siguiente que hacer
export function hayEtapaSiguiente(locke) {
  const cadena = locke && locke.cadena;
  return Boolean(cadena) && locke.estado === "cerrado" && siguenEnLaCadena(locke).length > 0 && (!cadena.total || cadena.etapa < cadena.total);
}

// Crea la siguiente etapa (solo quien creó la cadena)
export async function crearSiguienteEtapa(idPrevio, { nombre, juego, juegoOtro }) {
  const previo = lockePorId(idPrevio);
  const usuario = usuarioActual();
  if (!previo || !usuario || previo.creador !== usuario.uid || !hayEtapaSiguiente(previo)) return;

  const siguen = siguenEnLaCadena(previo);
  if (!siguen.includes(usuario.uid)) return;
  const vidas = vidasDeLaSiguienteEtapa(previo);
  const porJugador = Object.fromEntries(siguen.map((uid) => [uid, vidas[uid].total]));
  const invitados = siguen.filter((uid) => uid !== usuario.uid);

  await crearLocke({
    nombre,
    descripcion: previo.descripcion,
    tipo: previo.tipo,
    juego,
    juegoOtro,
    vidas: Math.max(0, ...Object.values(porJugador)),
    vidasIlimitadas: previo.vidasIlimitadas,
    vidasPorJugador: porJugador,
    normas: previo.normas,
    arbitro: previo.arbitro,
    publico: previo.publico,
    visible: Boolean(previo.visible),
    soulLink: Boolean(previo.soulLink),
    combates: combatesDe(previo).map((combate) => combate.nombre),
    invitados,
    aceptados: invitados,
    nombres: Object.fromEntries(siguen.map((uid) => [uid, (previo.nombres || {})[uid] || ""])),
    fotos: Object.fromEntries(siguen.map((uid) => [uid, (previo.fotos || {})[uid] || ""])),
    cadena: { ...previo.cadena, etapa: previo.cadena.etapa + 1 }
  });
}

// ---------- Otro intento ----------
//
// Has perdido y vuelves a empezar: un locke nuevo con todo lo del anterior (juego, vidas, normas, combates,
// randomizer, apuesta...) y los mismos jugadores. Los dos siguen en la lista, cada uno con su número:
//
//   intento: 2, 3...        // el primero no lo lleva
//   intentoDe: id           // el del primer intento: junta todos los de la misma serie
//
// Los demás jugadores reciben la invitación de siempre (pueden no querer repetir, y con apuesta se paga otra
// vez). De una cadena solo se repite la primera etapa, como una cadena nueva.

const serieDe = (locke) => locke.intentoDe || locke.id;

// Todos los intentos de una serie que tienes en la lista, del primero al último
export function intentosDe(locke) {
  if (!locke) return [];
  const serie = serieDe(locke);
  return todos.filter((cada) => serieDe(cada) === serie).sort((uno, otro) => (uno.intento || 1) - (otro.intento || 1));
}

// El número de intento para enseñarlo (0 si no hay más que uno)
export function numeroDeIntento(locke) {
  if (!locke) return 0;
  return locke.intento || (intentosDe(locke).length > 1 ? 1 : 0);
}

// Si se puede repetir: lo creaste tú, es el último de su serie y ha terminado, o lo has perdido ya (o juegas tú
// solo, que puedes volver a empezar cuando quieras). El de la semana, no: un intento cada uno
export function sePuedeRepetir(locke) {
  if (!soyCreador(locke) || locke.semana || (locke.cadena && locke.cadena.etapa > 1)) return false;
  const intentos = intentosDe(locke);
  if (intentos[intentos.length - 1].id !== locke.id) return false;
  if (locke.estado === "cerrado") return true;
  const dentro = (locke.jugadores || []).filter((uid) => estadoDe(locke, uid) === "aceptado");
  return dentro.length === 1 || dentro.every((uid) => estaEliminado(locke, uid));
}

// Lo marcado en Rutas y Level caps del juego de ese locke (salvo que sea de otro locke abierto). Se mira antes
// de crear el intento nuevo y se borra después: devuelve la función que lo borra.
function progresoParaBorrar(locke) {
  const libre = (idJuego, campoPropio) => idJuego && !lockesAbiertosDelJuego(idJuego, campoPropio).some((otro) => otro.id !== locke.id);
  const almacenes = [[CLAVE_RUTAS, "rutasPropias"], [CLAVE_CAPTURAS, "rutasPropias"], [CLAVE_SUPERADOS_CAPS, "capsPropios"]]
    .map(([clave, campoPropio]) => [clave, [locke.juego, locke[campoPropio] && locke[campoPropio].id].filter((id) => libre(id, campoPropio))]);
  return () => {
    for (const [clave, ids] of almacenes) {
      const guardado = leer(clave, {}) || {};
      if (!ids.some((id) => id in guardado)) continue;
      for (const id of ids) delete guardado[id];
      escribir(clave, guardado);
    }
  };
}

// Cierra el de antes si seguía abierto (sin ganador) y crea el siguiente. Devuelve el id del nuevo.
export async function crearOtroIntento(idPrevio, { nombre, conTodos = true }) {
  const previo = lockePorId(idPrevio);
  const usuario = usuarioActual();
  if (!previo || !usuario || !sePuedeRepetir(previo)) return null;

  const invitados = conTodos ? previo.jugadores.filter((uid) => uid !== usuario.uid && estadoDe(previo, uid) === "aceptado") : [];
  const dentro = [usuario.uid, ...invitados];
  const abierto = previo.estado !== "cerrado";
  const borrarProgreso = progresoParaBorrar(previo);

  const nuevo = await crearLocke({
    nombre,
    descripcion: previo.descripcion,
    tipo: previo.tipo,
    juego: previo.juego,
    juegoOtro: previo.juegoOtro,
    vidas: previo.vidasIniciales || 0,
    vidasIlimitadas: previo.vidasIlimitadas,
    normas: previo.normas,
    rutasPropias: previo.rutasPropias,
    capsPropios: previo.capsPropios,
    randomizer: previo.randomizer,
    arbitro: previo.arbitro,
    publico: previo.publico,
    visible: Boolean(previo.visible),
    soulLink: Boolean(previo.soulLink),
    cadena: previo.cadena ? { ...previo.cadena, id: nuevoIdCadena() } : null,
    combates: combatesDe(previo).map((combate) => combate.nombre),
    invitados,
    nombres: Object.fromEntries(dentro.map((uid) => [uid, (previo.nombres || {})[uid] || ""])),
    fotos: Object.fromEntries(dentro.map((uid) => [uid, (previo.fotos || {})[uid] || ""])),
    kanto: conKanto(previo),
    apuesta: previo.apuesta || 0,
    intento: (previo.intento || 1) + 1,
    intentoDe: serieDe(previo)
  });
  // Después de crear el nuevo: si fallase, el de antes no se queda cerrado sin nada a cambio
  if (abierto) await elegirGanador(idPrevio, "");
  borrarProgreso();
  return nuevo;
}

// ---------- Combates, ROM y salón de la fama ----------
//
//   combates: [{ id, nombre }]   // los que tendrá el locke (los pone quien lo crea; el nombre,
//                                // opcional: «Tras la 3ª medalla», «Liga»...)
//   resultados: { idCombate: { ganador: uid, marcador: "2-1" } }  // los apunta cualquiera de dentro
//   equipos: { uid: { idCombate: { nombre, pokemon } } }  // con qué equipo jugó cada uno cada combate
//   rom: { uid: true }           // se ha pasado la ROM (cada uno la suya)
//   salon: { uid: { nombre, pokemon, mvp } }   // equipo final y MVP, ya con el locke cerrado
//
// Quién gana el locke (ganadorPropuesto): para ganar hay que pasarse la ROM. Si no se la pasa
// nadie, no gana nadie; si solo uno, ese, vaya como vaya en los combates; si varios, el que
// más combates ha ganado (o más victorias, en los lockes sin combates). Si empatan, lo decide
// quien lo creó.

export function combatesDe(locke) {
  return (locke && Array.isArray(locke.combates) && locke.combates) || [];
}

export function nombreCombate(locke, idCombate) {
  const posicion = combatesDe(locke).findIndex((combate) => combate.id === idCombate);
  const combate = combatesDe(locke)[posicion];
  return (combate && combate.nombre) || t("Combate {n}", { n: posicion + 1 });
}

// Victorias de alguien: con combates, los puntos que se ha llevado en todos ellos (cada combate del
// locke es una ronda de varios combates sueltos, y cuenta cada uno que gana, no quién se lleva la
// ronda: así da igual cómo apunte cada grupo los puntos); sin combates, las que se ha sumado a mano
export function victoriasDe(locke, uid) {
  if (!combatesDe(locke).length) return (locke.marcador || {})[uid] || 0;
  return combatesSueltosDe(locke, uid);
}

// Los combates sueltos que ha ganado alguien en todas las rondas de un locke (cada «combate» del
// locke es una ronda: al mejor de 3, o un todos contra todos, con lo que ganó cada uno en «puntos»).
// Los apuntados antes de las casillas por jugador solo tienen el ganador y un «2-1»: el ganador se
// lleva el primer número (o 1) y, si son dos, el otro el segundo.
export function combatesSueltosDe(locke, uid) {
  const resultados = locke.resultados || {};
  return combatesDe(locke).reduce((suma, combate) => {
    const resultado = resultados[combate.id];
    if (!resultado) return suma;
    if (resultado.puntos) return suma + (Number(resultado.puntos[uid]) || 0);
    const [alto, bajo] = String(resultado.marcador || "").split("-").map((n) => Number(n) || 0);
    if (resultado.ganador === uid) return suma + (alto || 1);
    const otros = (locke.jugadores || []).filter((otro) => otro !== resultado.ganador && estadoDe(locke, otro) === "aceptado");
    return suma + (otros.length === 1 && otros[0] === uid ? bajo : 0);
  }, 0);
}

// Quién va ganando un locke en marcha, entre los que siguen jugando: quien se queda sin vidas
// (eliminado) pierde, aunque hubiera ganado combates; los que no han contestado no cuentan. Entre los
// demás va delante quien tiene más victorias (victoriasDe: los puntos de todos los combates) y, si
// empatan, quien más vidas tiene. Si nadie tiene victorias todavía, quien más vidas tiene (con vidas
// ilimitadas, quien menos bajas lleva). En una cadena se suman las victorias de todas sus etapas (la
// de ahora puede no tener ninguna todavía). Si siguen empatados, comparten puesto.
// Devuelve { puestos: { uid: 1, 2, 3... }, criterio: "combates" | "vidas" | "bajas",
// victorias: { uid: n }, cadena: true si se han sumado varias etapas }, o null si no hay a quién
// comparar (uno solo, terminado) o si van todos igual.
export function puestosDe(locke) {
  if (!locke || locke.estado === "cerrado") return null;
  const enJuego = (locke.jugadores || []).filter((uid) => estadoDe(locke, uid) !== "pendiente" && !estaEliminado(locke, uid));
  if (enJuego.length < 2) return null;
  const etapas = locke.cadena ? [...etapasDeCadena(locke.cadena.id).filter((etapa) => etapa.id !== locke.id), locke] : [locke];
  const suma = (cuenta) => Object.fromEntries((locke.jugadores || []).map((uid) => [uid, etapas.reduce((total, etapa) => total + cuenta(etapa, uid), 0)]));
  const victorias = suma(victoriasDe);
  const hayCombates = Object.values(victorias).some((n) => n > 0);
  const vidas = (uid) => (locke.vidasIlimitadas ? -muertosDe(locke, uid).length : (locke.vidas || {})[uid] || 0);
  const nota = (uid) => (hayCombates ? [victorias[uid], vidas(uid)] : [vidas(uid), -muertosDe(locke, uid).length]);
  const notas = new Map(enJuego.map((uid) => [uid, nota(uid)]));
  const delante = (a, b) => notas.get(a).reduce((cuenta, valor, i) => cuenta || valor - notas.get(b)[i], 0);
  const orden = [...enJuego].sort((a, b) => delante(b, a));
  if (!delante(orden[0], orden[orden.length - 1])) return null;
  const puestos = {};
  orden.forEach((uid, i) => {
    puestos[uid] = i && !delante(orden[i - 1], uid) ? puestos[orden[i - 1]] : i + 1;
  });
  return { puestos, criterio: hayCombates ? "combates" : locke.vidasIlimitadas ? "bajas" : "vidas", victorias, cadena: etapas.length > 1 };
}

// El puesto con el que acaba alguien un locke ya cerrado, para los Pokédólares por lockes
// (js/comun/fichas.js, PREMIOS_LOCKE): 1 el ganador; los demás, por la misma regla que puestosDe
// (más victorias; si empatan, más vidas; los eliminados, detrás), y los empatados comparten puesto.
// 0 si no hay ganador (nadie se pasó la ROM) o si no había al menos dos jugando: solo cuenta como
// participación. Las cadenas cuentan cada etapa por su cuenta.
export function puestoFinal(locke, uid) {
  const dentro = (locke.jugadores || []).filter((otro) => estadoDe(locke, otro) === "aceptado");
  if (dentro.length < 2 || !dentro.includes(uid) || !locke.ganador || !dentro.includes(locke.ganador)) return 0;
  if (locke.ganador === uid) return 1;
  const vidas = (otro) => (locke.vidasIlimitadas ? -muertosDe(locke, otro).length : (locke.vidas || {})[otro] || 0);
  const nota = (otro) => [estaEliminado(locke, otro) ? 0 : 1, victoriasDe(locke, otro), vidas(otro)];
  const mia = nota(uid);
  const delante = dentro.filter((otro) => {
    if (otro === uid || otro === locke.ganador) return false;
    const suya = nota(otro);
    const diferencia = suya.reduce((cuenta, valor, i) => cuenta || valor - mia[i], 0);
    return diferencia > 0;
  });
  return 2 + delante.length;
}

export function seHaPasadoLaRom(locke, uid) {
  return Boolean((locke.rom || {})[uid]);
}

// Las medallas de alguien: { tiene: [índices, en el orden de la partida], version } (ver
// js/comun/medallas.js). La versión, para las que cambian con ella (Espada / Escudo).
export function medallasDe(locke, uid) {
  const m = (locke.medallas || {})[uid];
  return { tiene: (m && m.tiene) || [], version: (m && m.version) || "" };
}

// La versión que juegas tú en este locke («Ultraluna»): la de tu partida vinculada, que se apunta con las medallas; si aún
// no se ha apuntado, la guardada aquí (js/partida/partidas.js). "" si no se sabe
export function versionJugada(locke) {
  const usuario = usuarioActual();
  if (!locke || !usuario) return "";
  return medallasDe(locke, usuario.uid).version || ((leer("poketeams-partidas-v1", {}) || {})[locke.id] || {}).version || "";
}

// HeartGold / SoulSilver: si en este locke se juega también Kanto (16 medallas y sus gimnasios en el
// tope de nivel). Lo elige quien lo crea («kanto»); en los de antes de poder elegirlo, sí si alguien
// tiene ya alguna medalla de Kanto
export function conKanto(locke) {
  if (!locke || locke.juego !== "hgss") return false;
  if (typeof locke.kanto === "boolean") return locke.kanto;
  return Object.values(locke.medallas || {}).some((m) => ((m && m.tiene) || []).some((i) => i >= 8));
}

// { ganadores: [uid] } (uno, varios si empatan o ninguno)
export function ganadorPropuesto(locke) {
  const pasados = (locke.jugadores || []).filter(
    (uid) => estadoDe(locke, uid) === "aceptado" && seHaPasadoLaRom(locke, uid) && !estaEliminado(locke, uid)
  );
  if (pasados.length <= 1) return { ganadores: pasados };
  const mejor = Math.max(...pasados.map((uid) => victoriasDe(locke, uid)));
  return { ganadores: pasados.filter((uid) => victoriasDe(locke, uid) === mejor) };
}

// Sin ganador: se borra el resultado
// puntos: { uid: combates que ha ganado cada uno } (con más de dos jugadores no vale un «2-1»)
// Con puntos y sin ganador: van empatados (se guarda igual)
export async function apuntarResultado(id, idCombate, ganador, marcador, puntos = null) {
  const locke = lockePorId(id);
  const usuario = usuarioActual();
  if (!locke || !usuario || locke.estado === "cerrado") return;

  const conPuntos = Boolean(puntos && Object.keys(puntos).length);
  const { fn, ref } = referencia(id);
  await fn.updateDoc(ref, {
    [`resultados.${idCombate}`]: ganador || conPuntos
      ? { ganador: ganador || "", marcador: marcador || "", ...(conPuntos ? { puntos } : {}) }
      : fn.deleteField(),
    actualizado: Date.now()
  });
  if (ganador) {
    const detalle = `${nombreCombate(locke, idCombate)}${marcador ? ` (${marcador})` : ""}`;
    await apuntarSuceso(id, "combate", { ganador, detalle });
  }
}

// Una lucha de «Lucha» (js/lucha/) jugada en un combate del locke: suma un combate ganado a quien
// la ha ganado y pone como ganador del combate al que más tenga (al mejor de 3, tres luchas). Si
// empatan, se queda como ganador el de esta última.
export async function sumarVictoriaCombate(id, idCombate, ganador) {
  const locke = lockePorId(id);
  if (!locke || locke.estado === "cerrado" || !combatesDe(locke).some((combate) => combate.id === idCombate)) return;
  const resultado = (locke.resultados || {})[idCombate] || {};
  const puntos = { ...(resultado.puntos || (resultado.ganador ? { [resultado.ganador]: 1 } : {})) };
  puntos[ganador] = (Number(puntos[ganador]) || 0) + 1;
  const jugando = (locke.jugadores || []).filter((uid) => estadoDe(locke, uid) === "aceptado");
  const valores = jugando.map((uid) => Number(puntos[uid]) || 0);
  const max = Math.max(0, ...valores);
  const arriba = jugando.filter((uid) => (Number(puntos[uid]) || 0) === max);
  const lider = arriba.length === 1 ? arriba[0] : ganador;
  await apuntarResultado(id, idCombate, lider, valores.sort((a, b) => b - a).join("-"), puntos);
}

// El equipo con el que juegas un combate (cada uno pone el suyo): equipos: { uid: { idCombate:
// { nombre, pokemon } } }. equipo null: se quita.
export function equipoDeCombate(locke, uid, idCombate) {
  return ((locke.equipos || {})[uid] || {})[idCombate] || null;
}

export async function guardarEquipoCombate(id, idCombate, equipo) {
  const locke = lockePorId(id);
  const usuario = usuarioActual();
  if (!locke || !usuario || locke.estado === "cerrado") return;

  const { fn, ref } = referencia(id);
  await fn.updateDoc(ref, {
    [`equipos.${usuario.uid}.${idCombate}`]: equipo || fn.deleteField(),
    actualizado: Date.now()
  });
}

// Las tuyas, enteras (las de la partida o las marcadas a mano en la tarjeta). terminado: también con el locke terminado
// (las pruebas de Alola: los de antes de que salieran no las tienen)
export async function cambiarMedallas(id, tiene, version = "", { terminado = false } = {}) {
  const locke = lockePorId(id);
  const usuario = usuarioActual();
  if (!locke || !usuario || (locke.estado === "cerrado" && !terminado)) return;

  const { fn, ref } = referencia(id);
  await fn.updateDoc(ref, {
    [`medallas.${usuario.uid}`]: { tiene: [...new Set(tiene)].sort((a, b) => a - b), version },
    actualizado: Date.now()
  });
}

export async function cambiarRom(id, pasada) {
  const locke = lockePorId(id);
  const usuario = usuarioActual();
  if (!locke || !usuario || locke.estado === "cerrado") return;

  const { fn, ref } = referencia(id);
  await fn.updateDoc(ref, {
    [`rom.${usuario.uid}`]: pasada ? true : fn.deleteField(),
    actualizado: Date.now()
  });
  await apuntarCambio(id, "rom", pasada ? 1 : -1);
}

// Tu equipo final y tu MVP (posición en el equipo, o -1) de un locke ya cerrado. Va en el
// locke (lo ven los que jugaron) y una copia en tu perfil (tu salón de la fama, que ven tus
// amigos). equipo null: se quita.
const MAX_SALON = 50;

// pasan: posiciones del equipo que pasan a la siguiente etapa de una cadena
export async function guardarSalon(id, equipo, mvp = -1, pasan = []) {
  const locke = lockePorId(id);
  const usuario = usuarioActual();
  if (!locke || !usuario || locke.estado !== "cerrado") return;

  const entrada = equipo ? { nombre: equipo.nombre || "", pokemon: equipo.pokemon, mvp, ...(pasan.length ? { pasan } : {}) } : null;
  const { fn, ref } = referencia(id);
  await fn.updateDoc(ref, { [`salon.${usuario.uid}`]: entrada || fn.deleteField(), actualizado: Date.now() });

  const salon = ((miPerfil() || {}).salon || []).filter((cada) => cada.id !== id);
  if (entrada) {
    salon.unshift({
      id,
      locke: locke.nombre,
      tipo: locke.tipo || null,
      fechaFin: locke.fechaFin || "",
      gano: locke.ganador === usuario.uid,
      nombre: entrada.nombre,
      pokemon: entrada.pokemon,
      mvp: entrada.mvp
    });
  }
  await guardarMiPerfil({ salon: salon.slice(0, MAX_SALON) });
}

// ---------- Reacciones en el cementerio ----------
//
//   reacciones: { idMuerto: { uid: "💀" } }   // una por persona; la misma otra vez la quita

export const REACCIONES = ["🙏", "💀", "😭", "😂", "🫡"];

export async function reaccionar(id, idMuerto, reaccion) {
  const locke = lockePorId(id);
  const usuario = usuarioActual();
  if (!locke || !usuario || !REACCIONES.includes(reaccion)) return;

  const actual = ((locke.reacciones || {})[idMuerto] || {})[usuario.uid];
  const { fn, ref } = referencia(id);
  await fn.updateDoc(ref, {
    [`reacciones.${idMuerto}.${usuario.uid}`]: actual === reaccion ? fn.deleteField() : reaccion
  });
}

// ---------- Lo que pasa en Rutas y Level caps ----------
//
// Al marcar un lugar en «Rutas» o un combate en «Level caps», se apunta en la actividad de tus
// lockes abiertos de ese juego: «Alfie ha capturado en la Ruta 3», «Alfie ha vencido a Brock».
// Sin decir qué Pokémon: en un randomlocke eso no lo tiene que saber el rival. Si lo desmarcas
// enseguida (sin querer), se borra. En los lockes con «Partidas a la vista» (visible) sí se dice:
// «pokemon» (el capturado, si se sabe) va en el suceso, y si acabas de apuntar ese mismo lugar sin
// él, se cambia el de antes por este. soloVisibles: solo en esos (al decir qué cogiste en un lugar ya
// marcado, que en los demás ya está apuntado).
//   campoPropio: "rutasPropias" o "capsPropios" · tipo: "ruta" o "cap"

// idLocke: si se sabe de qué locke es (una partida vinculada). Con varios lockes abiertos del mismo
// juego, solo se apunta en ese, o en el elegido en Rutas / Level caps (lockeDeProgreso).
export async function apuntarEnLockesDelJuego(campoPropio, idJuego, tipo, detalle, marcado, idLocke = null, { pokemon = null, soloVisibles = false } = {}) {
  const usuario = usuarioActual();
  if (!usuario || !baseDeDatos()) return;

  // Vale tanto su lista propia (si la lleva) como el juego de la web: un locke de Alola con
  // unas rutas propias sigue siendo de Alola si marcas en las de la web. Si no hay ninguno de
  // ese juego exacto, uno de la misma región: Sol / Luna y Ultrasol / Ultraluna comparten casi
  // todo, y es fácil tener abierto en «Rutas» el otro.
  const abiertos = misLockes().filter((locke) => locke.estado !== "cerrado" && !estaEliminado(locke, usuario.uid));
  const exactos = abiertos.filter((locke) => {
    const propio = locke[campoPropio];
    return (propio && propio.id === idJuego) || locke.juego === idJuego;
  });
  const region = regionDe(idJuego);
  let delJuego = exactos.length ? exactos : abiertos.filter((locke) => region && regionDe(locke.juego) === region);
  const elegido = idLocke || lockeDeProgreso(idJuego, campoPropio);
  if (elegido === PROGRESO_VACIO) return; // viendo «Vacío»: no es de ningún locke
  if (exactos.length >= 2) delJuego = exactos.filter((locke) => locke.id === elegido);
  if (soloVisibles) delJuego = delJuego.filter((locke) => locke.visible);

  await Promise.all(
    delJuego.map(async (locke) => {
      const ultimo = ultimoSuceso.get(locke.id);
      if (!marcado) {
        if (ultimo && ultimo.tipo === tipo && ultimo.detalle === detalle && Date.now() - ultimo.cuando < PARA_DESHACER) {
          ultimoSuceso.delete(locke.id);
          const { fn } = baseDeDatos();
          await fn.deleteDoc(ultimo.referencia).catch((error) => console.error(error));
        }
        return;
      }
      const conPokemon = locke.visible && pokemon ? { pokemon: pokemonVisto(pokemon) } : {};
      if (conPokemon.pokemon && ultimo && !ultimo.pokemon && ultimo.tipo === tipo && ultimo.detalle === detalle && Date.now() - ultimo.cuando < PARA_CAMBIAR) {
        ultimoSuceso.delete(locke.id);
        const { fn } = baseDeDatos();
        await fn.deleteDoc(ultimo.referencia).catch((error) => console.error(error));
      }
      await apuntarSuceso(locke.id, tipo, { detalle, ...conPokemon });
    })
  );
}

// ---------- Partidas a la vista ----------
//
// Por defecto lo de cada uno es secreto (en un randomlocke no tienes por qué saber qué le ha tocado
// al rival): los demás ven tu cementerio, tus vidas y en la actividad dónde has capturado, pero no
// qué. Si quien crea el locke enciende «Partidas a la vista» (visible), cada uno sube a «vistos» el
// equipo de su partida vinculada cada vez que se lee, los demás lo ven en tu ficha, y en la
// actividad sale también qué has capturado.

const PARA_CAMBIAR = 10 * 60 * 1000;

// Lo justo de un Pokémon para pintarlo (caraDePokemon) y decir cuál es
export function pokemonVisto(p) {
  const salida = { id: Number(p.id || p.especie) || 0, es: String(p.es || p.nombre || "").slice(0, 60) };
  const en = p.en || p.nombreEn;
  if (en) salida.en = String(en).slice(0, 60);
  if (p.mote && p.mote !== salida.es) salida.mote = String(p.mote).slice(0, 30);
  if (Number.isInteger(p.nivel)) salida.nivel = p.nivel;
  if (p.shiny) salida.shiny = true;
  for (const campo of ["idForma", "formaPMD", "imagenForma"]) {
    if (p[campo] !== undefined && p[campo] !== null) salida[campo] = p[campo];
  }
  return salida;
}

export function equipoVisto(locke, uid) {
  return (locke && locke.visible && ((locke.vistos || {})[uid] || null)) || null;
}

// Tu equipo, al locke (solo si es «a la vista» y ha cambiado)
// El circulito con el objeto de cada Pokémon del equipo (js/versus/casilla-poke.js): hecho y guardado, pero quitado
// (2026-12-17, pedido). Con «true» vuelve a salir, y el objeto se sube para que lo vean los demás.
export const VER_OBJETOS = false;

export async function subirEquipoVisto(id, equipo) {
  const locke = lockePorId(id);
  const usuario = usuarioActual();
  if (!locke || !usuario || !locke.visible || locke.estado === "cerrado") return;
  const nuevo = (equipo || []).slice(0, 6).map((p) => ({ ...pokemonVisto(p), ...(VER_OBJETOS && p.objeto ? { objeto: p.objeto } : {}) }));
  const texto = JSON.stringify(nuevo);
  const antes = (locke.vistos || {})[usuario.uid];
  // (lo ya mandado no se vuelve a mandar mientras llega el locke cambiado)
  if ((antes && JSON.stringify(antes) === texto) || equiposSubidos.get(id) === texto) return;
  equiposSubidos.set(id, texto);
  const { fn, ref } = referencia(id);
  await fn.updateDoc(ref, { [`vistos.${usuario.uid}`]: nuevo, actualizado: Date.now() }).catch((error) => {
    equiposSubidos.delete(id);
    throw error;
  });
}
const equiposSubidos = new Map(); // id del locke -> el último equipo mandado (JSON)

// ---------- Soul Link ----------
//
// Con soulLink (lo enciende quien crea el locke), lo que captura cada uno en la misma zona queda unido
// (js/versus/soullink.js). Para eso cada uno sube sus capturas de «Rutas» de ese locke, las apuntadas a mano
// y las de la partida vinculada:
//   almas: { uid: '{"Ruta 1":{id,es,en,mote...},"Ruta 2":0}' }   (0: no consiguió capturar nada ahí)
// Va como texto y no como mapa: así Firestore no hace un índice por cada captura. En los lockes sin Soul Link
// no se sube nada: ahí las capturas son solo tuyas.

const MAX_ALMAS = 60000; // letras (unas 400 capturas)
const almasSubidas = new Map(); // id del locke -> lo último mandado
let esperandoAlmas = null;

export function almasDe(locke, uid) {
  try {
    const almas = JSON.parse(((locke && locke.almas) || {})[uid] || "{}");
    return almas && typeof almas === "object" ? almas : {};
  } catch (error) {
    return {};
  }
}

function misCapturasDe(locke) {
  const guardadas = leer(CLAVE_CAPTURAS, {}) || {};
  const almas = {};
  // Las de la partida van con el juego de la web; las de unas rutas personalizadas, con el suyo
  for (const idJuego of [locke.juego, locke.rutasPropias && locke.rutasPropias.id]) {
    if (!idJuego) continue;
    for (const [zona, captura] of Object.entries(guardadas[claveDeProgreso(idJuego, locke.id, "rutasPropias")] || {})) {
      if (captura && captura.especie) almas[zona] = pokemonVisto(captura);
      else if (captura && captura.fallada && !almas[zona]) almas[zona] = 0;
    }
  }
  return almas;
}

// Un momento después del último cambio, y solo con lo de tu cuenta ya aquí y los lockes del servidor: si no,
// un navegador recién estrenado (sin capturas todavía) borraría las tuyas
function subirMisAlmas() {
  clearTimeout(esperandoAlmas);
  esperandoAlmas = setTimeout(async () => {
    await cuandoEsteSincronizado();
    const usuario = usuarioActual();
    if (!usuario || !delServidor) return;
    for (const locke of misLockes()) {
      if (!locke.soulLink || locke.estado === "cerrado" || estaEliminado(locke, usuario.uid)) continue;
      const texto = JSON.stringify(misCapturasDe(locke));
      const antes = (locke.almas || {})[usuario.uid] || "{}";
      if (texto === antes || texto.length > MAX_ALMAS || almasSubidas.get(locke.id) === texto) continue;
      almasSubidas.set(locke.id, texto);
      const { fn, ref } = referencia(locke.id);
      await fn.updateDoc(ref, { [`almas.${usuario.uid}`]: texto, actualizado: Date.now() })
        .catch((error) => console.error("No se han podido subir las capturas del Soul Link", error))
        .finally(() => almasSubidas.delete(locke.id));
    }
  }, 1200);
}

// ---------- Cementerio ----------
//
// Los muertos de cada uno van en el propio locke, como sus vidas: muertos: { uid: [muerto] }.
// Cada uno solo toca su lista (lo comprueban las reglas).
//
//   muerto: { id, especie (número de la Pokédex), nombre (de la especie, con su forma), mote,
//             idForma?, formaPMD?, imagenForma? (si es una forma: para su retrato), shiny? (true), fecha,
//             lugar? (dónde se capturó, si se apuntó desde «Soul Link») }
//   Los de antes pueden llevar «causa» (contra quién): ya no se pregunta, pero se sigue enseñando.

function nuevoIdMuerto() {
  return `m${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

export function muertosDe(locke, uid) {
  return ((locke && locke.muertos) || {})[uid] || [];
}

// quitarVida: además se resta una vida (lo normal al darle a «−» en las vidas). Y a la
// actividad, como un solo suceso: «X ha perdido una vida: Charizard».
export async function apuntarMuerto(id, muerto, quitarVida) {
  const locke = lockePorId(id);
  const usuario = usuarioActual();
  if (!locke || !usuario) return;

  const nuevo = {
    id: nuevoIdMuerto(),
    especie: muerto.especie,
    nombre: muerto.nombre,
    ...(muerto.en ? { en: muerto.en } : {}), // en inglés (ver nombreMuerto en js/versus/cementerio.js)
    mote: muerto.mote || "",
    ...formaDelMuerto(muerto),
    ...(muerto.lugar ? { lugar: String(muerto.lugar).slice(0, 120) } : {}),
    fecha: Date.now()
  };
  const cambios = {
    [`muertos.${usuario.uid}`]: [...muertosDe(locke, usuario.uid), nuevo],
    actualizado: Date.now()
  };
  const vidas = (locke.vidas || {})[usuario.uid] || 0;
  const restaVida = quitarVida && !locke.vidasIlimitadas && vidas > ELIMINADO;
  if (restaVida) cambios[`vidas.${usuario.uid}`] = vidas - 1;

  const { fn, ref } = referencia(id);
  await fn.updateDoc(ref, cambios);

  const { especie, nombre, mote } = nuevo;
  const en = nuevo.en ? { en: nuevo.en } : {};
  const tipo = !restaVida ? "muerte" : vidas - 1 === ELIMINADO ? "eliminado" : "vida";
  await apuntarSuceso(id, tipo, {
    ...(restaVida ? { delta: -1 } : {}),
    muerto: { especie, nombre, ...en, mote, ...formaDelMuerto(nuevo) }
  });
}

// Si es una forma (Alola, Mega...) o shiny, lo que hace falta para su retrato. Solo lo que haya:
// Firestore no acepta «undefined».
function formaDelMuerto(muerto) {
  const forma = {};
  for (const campo of ["idForma", "formaPMD", "imagenForma"]) {
    if (muerto[campo] !== undefined && muerto[campo] !== null) forma[campo] = muerto[campo];
  }
  if (muerto.shiny) forma.shiny = true;
  return forma;
}

// Por si se apuntó mal. No devuelve la vida: eso se hace con el «+».
export async function borrarMuerto(id, idMuerto) {
  const locke = lockePorId(id);
  const usuario = usuarioActual();
  if (!locke || !usuario) return;

  const { fn, ref } = referencia(id);
  await fn.updateDoc(ref, {
    [`muertos.${usuario.uid}`]: muertosDe(locke, usuario.uid).filter((muerto) => muerto.id !== idMuerto),
    actualizado: Date.now()
  });
}

// Cambia de sitio tus muertos: ids en el orden nuevo (del primero al último). Si alguno no
// está en la lista (se ha borrado entretanto), se queda donde estaba, al final.
export async function reordenarMuertos(id, ids) {
  const locke = lockePorId(id);
  const usuario = usuarioActual();
  if (!locke || !usuario) return;

  const muertos = muertosDe(locke, usuario.uid);
  const posicion = new Map(ids.map((idMuerto, i) => [idMuerto, i]));
  const ordenados = [...muertos].sort(
    (uno, otro) => (posicion.get(uno.id) ?? Infinity) - (posicion.get(otro.id) ?? Infinity)
  );
  if (ordenados.every((muerto, i) => muerto === muertos[i])) return; // no ha cambiado nada

  const { fn, ref } = referencia(id);
  await fn.updateDoc(ref, { [`muertos.${usuario.uid}`]: ordenados, actualizado: Date.now() });
}

// ---------- Actividad ----------
//
// Lo que va pasando en un locke, para verlo en orden: lockes/{id}/actividad/{suceso}.
// Cada uno apunta solo lo suyo. Los nombres no se copian: se leen de locke.nombres al pintar.
//
//   { uid, tipo, cuando (hora del servidor), delta?, muerto?, ganador?, detalle?,
//     reacciones?: { uid: "💀" } }   (las ponen los demás, ver «reaccionarASuceso»)
//   tipo: "creado" | "entra" | "vida" | "eliminado" (la vida cero) | "victoria" | "muerte" |
//         "ganador" | "combate" | "rom" | "ruta" | "cap" | "edicion" (editar la partida vinculada) |
//         "infraccion" (la ve el árbitro de normas, ver js/partida/arbitro.js: detalle «regla|datos»)
//
// Si apuntar falla (p. ej. faltan reglas por publicar), lo de verdad ya está hecho: solo se
// avisa en la consola.

const ultimoSuceso = new Map(); // id del locke -> { referencia, tipo, delta, cuando }

export async function apuntarSuceso(idLocke, tipo, datos = {}) {
  const usuario = usuarioActual();
  const acceso = baseDeDatos();
  if (!usuario || !acceso) return;
  const { bd, fn } = acceso;
  lockeConVida(idLocke); // si lo tenías archivado, vuelve a «En marcha»

  try {
    const referencia = await fn.addDoc(fn.collection(bd, "lockes", idLocke, "actividad"), {
      uid: usuario.uid,
      tipo,
      ...datos,
      cuando: fn.serverTimestamp()
    });
    ultimoSuceso.set(idLocke, {
      referencia, tipo, delta: datos.delta || 0, muerto: Boolean(datos.muerto), detalle: datos.detalle || "",
      pokemon: Boolean(datos.pokemon), cuando: Date.now()
    });
  } catch (error) {
    console.error("No se ha podido apuntar en la actividad", error);
  }
}

// Quitar un suceso tuyo de la actividad (el aviso del árbitro que se ha equivocado)
export async function retirarSuceso(idLocke, idSuceso) {
  const acceso = baseDeDatos();
  if (!acceso) return;
  const { bd, fn } = acceso;
  await fn.deleteDoc(fn.doc(bd, "lockes", idLocke, "actividad", idSuceso));
}

// Reaccionar a un suceso de la actividad: una por persona, y la misma otra vez la quita.
// «actual» es la reacción que ya tenías puesta (la ventana la tiene a mano).
export async function reaccionarASuceso(idLocke, idSuceso, reaccion, actual) {
  const usuario = usuarioActual();
  const acceso = baseDeDatos();
  if (!usuario || !acceso || !REACCIONES.includes(reaccion)) return;
  const { bd, fn } = acceso;
  await fn.updateDoc(fn.doc(bd, "lockes", idLocke, "actividad", idSuceso), {
    [`reacciones.${usuario.uid}`]: actual === reaccion ? fn.deleteField() : reaccion
  });
}

// Un +1 o −1 de vidas o victorias. Si deshace lo último que hiciste hace nada (le diste sin
// querer), en vez de apuntar otro se borra aquel: así la actividad no se llena de idas y vueltas.
const PARA_DESHACER = 60 * 1000;

async function apuntarCambio(idLocke, tipo, delta) {
  const ultimo = ultimoSuceso.get(idLocke);
  const deshace =
    ultimo && ultimo.tipo === tipo && ultimo.delta === -delta && !ultimo.muerto &&
    Date.now() - ultimo.cuando < PARA_DESHACER;

  if (!deshace) {
    await apuntarSuceso(idLocke, tipo, { delta });
    return;
  }

  ultimoSuceso.delete(idLocke);
  const { fn } = baseDeDatos();
  await fn.deleteDoc(ultimo.referencia).catch((error) => console.error(error));
}

// Quien entra por «Buscar lockes» no lo apunta él, sino quien le ha dado la plaza (las reglas no dejan apuntar por otro):
// va con su uid en «detalle» y se enseña como suyo
function sucesoLeido(id, datos) {
  const uid = datos.tipo === "entra" && datos.detalle ? datos.detalle : datos.uid;
  return { id, ...datos, uid, cuando: datos.cuando ? datos.cuando.toMillis() : Date.now() };
}

// Los últimos sucesos de un locke, en vivo, del más nuevo al más viejo. Devuelve la función
// para dejar de escuchar (se escucha solo mientras está abierta la ventana).
export function escucharActividad(idLocke, alLlegar, cuantos = 60) {
  const { bd, fn } = baseDeDatos();
  return fn.onSnapshot(
    fn.query(fn.collection(bd, "lockes", idLocke, "actividad"), fn.orderBy("cuando", "desc"), fn.limit(cuantos)),
    (instantanea) => {
      alLlegar(
        instantanea.docs.map((documento) => {
          return sucesoLeido(documento.id, documento.data({ serverTimestamps: "estimate" }));
        })
      );
    },
    (error) => {
      console.error("No se ha podido leer la actividad", error);
      alLlegar(null);
    }
  );
}

// Todo lo que ha pasado en un locke, del más viejo al más nuevo (para la crónica, js/versus/cronica.js).
// null si no se ha podido leer.
export async function leerActividad(idLocke, maximo = 1000) {
  const acceso = baseDeDatos();
  if (!acceso) return null;
  const { bd, fn } = acceso;
  try {
    const instantanea = await fn.getDocs(
      fn.query(fn.collection(bd, "lockes", idLocke, "actividad"), fn.orderBy("cuando", "asc"), fn.limit(maximo))
    );
    return instantanea.docs.map((documento) => sucesoLeido(documento.id, documento.data()));
  } catch (error) {
    console.error("No se ha podido leer la actividad", error);
    return null;
  }
}

// Los avisos del árbitro de un locke, en vivo, para la campana (js/avisos.js). Sin «orderBy» a
// propósito: un «where» con otro orden pide un índice propio en Firestore. Quien los recibe los
// ordena. Devuelve la función para dejar de escuchar.
export function escucharInfracciones(idLocke, alLlegar) {
  const acceso = baseDeDatos();
  if (!acceso) return () => {};
  const { bd, fn } = acceso;
  return fn.onSnapshot(
    fn.query(fn.collection(bd, "lockes", idLocke, "actividad"), fn.where("tipo", "==", "infraccion"), fn.limit(100)),
    (instantanea) => {
      alLlegar(
        instantanea.docs.map((documento) => {
          const datos = documento.data({ serverTimestamps: "estimate" });
          return { id: documento.id, uid: datos.uid, detalle: datos.detalle || "", cuando: datos.cuando ? datos.cuando.toMillis() : Date.now() };
        })
      );
    },
    (error) => {
      console.error("No se han podido leer los avisos del árbitro", error);
      alLlegar([]);
    }
  );
}

// El enlace para seguir un locke público (seguir.html, junto a la página de la web)
export function enlaceParaSeguir(id) {
  return new URL(`seguir.html?c=${encodeURIComponent(id)}`, document.baseURI).href;
}

export function soyCreador(locke) {
  const usuario = usuarioActual();
  return Boolean(usuario && locke && locke.creador === usuario.uid);
}

// Mete a más gente en un locke que ya está en marcha. Entran como «pendiente», con las
// mismas vidas con las que empezó el locke y el marcador a 0, y les llega al buzón.
// «vidasDePartida»: solo si se acaban de cambiar en la misma ventana y el locke que tenemos
// en memoria todavía no lo refleja.
// «dentro»: han pedido plaza ellos (js/comun/busca-gente.js), así que entran ya, sin tener que aceptar. Nunca con apuesta:
// esa la paga cada uno al aceptar.
export async function invitarALocke(id, perfiles, vidasDePartida, { dentro = false } = {}) {
  const locke = lockePorId(id);
  if (!locke || locke.estado === "cerrado" || !perfiles.length) return;

  const { fn, ref } = referencia(id);
  const vidas =
    vidasDePartida !== undefined ? vidasDePartida : locke.vidasIlimitadas ? 0 : locke.vidasIniciales || 0;

  const cambios = {
    jugadores: fn.arrayUnion(...perfiles.map((perfil) => perfil.uid)),
    actualizado: Date.now()
  };

  for (const perfil of perfiles) {
    cambios[`estados.${perfil.uid}`] = dentro && !locke.apuesta ? "aceptado" : "pendiente";
    cambios[`nombres.${perfil.uid}`] = perfil.nombre;
    cambios[`fotos.${perfil.uid}`] = perfil.foto || "";
    cambios[`vidas.${perfil.uid}`] = vidas;
    cambios[`marcador.${perfil.uid}`] = 0;
  }

  await fn.updateDoc(ref, cambios);
  if (dentro) for (const perfil of perfiles) await apuntarSuceso(id, "entra", { detalle: perfil.uid });
}

// Firestore no borra solo lo que cuelga de un documento: hay que borrarlo a mano, y mientras el locke existe (es lo que
// miran las reglas para dejar). Se lee todo a la vez y se va en un solo lote con el propio locke: desaparece de golpe y,
// si falla, no se ha perdido nada. (Antes, cosa por cosa y en fila: con mucho chat o actividad tardaba muchísimo.) Si no
// cabe en un lote, los demás van antes, a la vez.
const DENTRO_DEL_LOCKE = ["actividad", "mensajes", "ritmoChat", "randomizados"];
const POR_LOTE = 400;

export async function borrarLocke(id) {
  const locke = lockePorId(id);
  if (locke && !sePuedeBorrarLocke(locke)) throw new Error("Este locke tiene una apuesta por cobrar: no se puede borrar.");
  const { fn, ref } = referencia(id);
  const { bd } = baseDeDatos();
  const mio = soyCreador(locke);
  // Los papeles de quien entró con el enlace, solo los puede leer quien lo creó
  const listas = await Promise.all((mio ? [...DENTRO_DEL_LOCKE, "entradas"] : DENTRO_DEL_LOCKE).map((que) =>
    fn.getDocs(fn.collection(bd, "lockes", id, que)).then(
      (lista) => lista.docs.map((cada) => cada.ref),
      (error) => {
        console.error(`No se ha podido leer lo de dentro del locke (${que})`, error);
        return [];
      }
    )
  ));
  const refs = listas.flat();
  const borrar = (trozo) => {
    const lote = fn.writeBatch(bd);
    for (const cada of trozo) lote.delete(cada);
    return lote.commit();
  };
  const antes = [];
  while (refs.length > POR_LOTE) antes.push(borrar(refs.splice(0, POR_LOTE)));
  await Promise.all(antes);
  await borrar([...refs, ref]);
  if (mio) {
    quitarSuEnlace(id); // (no depende del locke: sin esperar)
    dejarDeBuscarGente(id, true);
    if (locke.semana) dejarDeOfrecerSemana(locke);
  }
}

// Borrar el que propuso el administrador: ya no se puede apuntar nadie (js/comun/semana.js)
function dejarDeOfrecerSemana(locke) {
  import("./semana.js")
    .then(({ esPlantilla, claveDe, dejarDeOfrecer }) => esPlantilla(locke) && dejarDeOfrecer(claveDe(locke)))
    .catch((error) => console.error("No se ha podido dejar de ofrecer el locke de la semana", error));
}

// Al entrar, tus vidas son las que tenga el locke AHORA: el creador puede haberlas cambiado
// desde que te invitó (mientras nadie más haya empezado a jugar).
export async function aceptarLocke(id) {
  const usuario = usuarioActual();
  const locke = lockePorId(id);
  const { fn, ref } = referencia(id);

  const cambios = {
    [`estados.${usuario.uid}`]: "aceptado",
    actualizado: Date.now()
  };
  if (locke) cambios[`vidas.${usuario.uid}`] = locke.vidasIlimitadas ? 0 : locke.vidasIniciales || 0;

  // Con apuesta, al entrar se paga (en el mismo lote: lo exigen las reglas)
  const apuesta = (locke && locke.apuesta) || 0;
  if (apuesta && !(locke.apostados || []).includes(usuario.uid)) {
    const { bd } = baseDeDatos();
    const lote = fn.writeBatch(bd);
    cambios.apostados = fn.arrayUnion(usuario.uid);
    lote.update(ref, cambios);
    lote.update(fn.doc(bd, "perfiles", usuario.uid), { [`apuestas.${claveApuesta(id)}`]: -apuesta, ultimaApuesta: claveApuesta(id) });
    await lote.commit();
  } else {
    await fn.updateDoc(ref, cambios);
  }
  await apuntarSuceso(id, "entra");
}

// ---------- Apuestas ----------
//
// Al crear un locke se puede poner una apuesta (APUESTAS_LOCKE): cada uno paga lo mismo, el creador al crearlo
// y los demás al aceptar la invitación (sale en ella). Se apunta en el perfil como las de los combates
// (perfil.apuestas[«l_{id}»] = -n; ver js/comun/luchas.js) y en el locke, quién ha pagado (apostados).
// Se lo lleva todo (n × los que pagaron) el ganador del locke o, si todos los demás que pagaron se han
// rendido (rendidos), el que queda. Cerrado sin ganador de los que pagaron, cada uno recupera lo suyo. Con
// alguien que puede cobrar, el locke no se puede borrar. Todo lo comprueban las reglas (firestore.rules).

export const APUESTAS_LOCKE = [0, 50, 100, 250, 500]; // las de la lista; también otra cantidad entera
export const APUESTA_MAXIMA_LOCKE = 1000000; // el tope de las reglas; el de verdad es tu saldo

export const claveApuesta = (idLocke) => `l_${idLocke}`;

// El bote: lo que se lleva quien gane
export function boteDe(locke) {
  return ((locke && locke.apuesta) || 0) * ((locke && locke.apostados) || []).length;
}

// Quién puede cobrar ya: el ganador (si pagó) o el único de los que pagaron que no se ha rendido
export function cobraLaApuesta(locke) {
  if (!locke || !locke.apuesta) return "";
  const apostados = locke.apostados || [];
  if (locke.ganador && apostados.includes(locke.ganador)) return locke.ganador;
  const quedan = apostados.filter((uid) => !(locke.rendidos || []).includes(uid));
  return apostados.length > 1 && quedan.length === 1 ? quedan[0] : "";
}

// Si quien lo creó puede borrarlo (con alguien que puede cobrar, no)
export function sePuedeBorrarLocke(locke) {
  return !cobraLaApuesta(locke);
}

// Rendirse: fuera del locke para siempre (no se deshace). Si con eso solo queda uno de los que apostaron, cobra él.
export async function rendirseEnLocke(id) {
  const usuario = usuarioActual();
  const locke = lockePorId(id);
  if (!usuario || !locke || locke.estado === "cerrado" || seHaRendido(locke, usuario.uid)) return;
  const { fn, ref } = referencia(id);
  await fn.updateDoc(ref, { rendidos: fn.arrayUnion(usuario.uid), actualizado: Date.now() });
  await apuntarSuceso(id, "rendido");
}

// Cada vez que cambian mis lockes o mi perfil: cobrar si gano, recuperar lo mío si se cerró sin ganador o si
// el locke ya no existe. Una vez por locke y estado.
const liquidando = new Set();

function liquidarApuestasLockes() {
  const usuario = usuarioActual();
  const perfil = miPerfil();
  if (!usuario || !perfil || !delServidor) return;
  const acceso = baseDeDatos();
  if (!acceso) return;
  const { bd, fn } = acceso;
  for (const [clave, valor] of Object.entries(perfil.apuestas || {})) {
    if (!clave.startsWith("l_") || !(valor < 0)) continue;
    const id = clave.slice(2);
    const locke = todos.find((cada) => cada.id === id);
    let nuevo = null;
    if (!locke) nuevo = 0; // borrado (o ya no estoy dentro: entonces las reglas no dejan y no pasa nada)
    else if (cobraLaApuesta(locke) === usuario.uid) nuevo = -valor * ((locke.apostados || []).length - 1);
    else if (locke.estado === "cerrado" && !(locke.apostados || []).includes(locke.ganador)) nuevo = 0;
    if (nuevo === null) continue;
    const marca = `${clave}/${nuevo}`;
    if (liquidando.has(marca)) continue;
    liquidando.add(marca);
    fn.updateDoc(fn.doc(bd, "perfiles", usuario.uid), { [`apuestas.${clave}`]: nuevo, ultimaApuesta: clave })
      .catch((error) => console.warn("No se ha podido cobrar o devolver la apuesta del locke", error));
  }
}

// Las vidas de partida solo se pueden cambiar mientras nadie más haya aceptado: después ya
// hay gente jugando con las suyas, y sus vidas solo las toca cada uno.
export function sePuedenCambiarVidas(locke) {
  const usuario = usuarioActual();
  return (locke.jugadores || []).every(
    (uid) => uid === usuario.uid || estadoDe(locke, uid) === "pendiente"
  );
}

// Solo quien lo creó. Cambia los datos del principio (nombre, tipo, juego, descripción,
// normas y, si todavía se puede, las vidas); las suyas propias se ponen a las nuevas de
// partida. Las normas se pueden cambiar siempre, también con el locke ya terminado.
export async function editarLocke(id, datos) {
  const locke = lockePorId(id);
  const usuario = usuarioActual();
  if (!locke || !usuario || locke.creador !== usuario.uid) return;

  const cambios = {
    nombre: datos.nombre,
    descripcion: datos.descripcion || "",
    tipo: datos.tipo,
    juego: datos.juego || "",
    juegoOtro: datos.juegoOtro || "",
    // Un locke de antes con un juego propio lo conserva mientras no se cambie de juego
    juegoPropio: locke.juegoPropio && locke.juegoPropio.id === datos.juego ? locke.juegoPropio : null,
    normas: datos.normas || null,
    rutasPropias: datos.rutasPropias || null,
    capsPropios: datos.capsPropios || null,
    randomizer: datos.randomizer || null,
    arbitro: datos.arbitro || null,
    kanto: datos.juego === "hgss" && Boolean(datos.kanto),
    publico: Boolean(datos.publico),
    visible: Boolean(datos.visible),
    ...(Boolean(datos.soulLink) !== Boolean(locke.soulLink) ? { soulLink: Boolean(datos.soulLink) } : {}),
    cadena: datos.cadena || null,
    ...(datos.plazas ? { plazas: datos.plazas, premio: datos.premio || 0 } : {}), // (el de la semana)
    actualizado: Date.now()
  };
  // Con el locke cerrado los combates ya no se tocan (el resultado ya está)
  if (datos.combates && locke.estado !== "cerrado") cambios.combates = combatesNuevos(datos.combates, combatesDe(locke));

  const vidasCambian =
    Boolean(datos.vidasIlimitadas) !== Boolean(locke.vidasIlimitadas) ||
    (!datos.vidasIlimitadas && datos.vidas !== locke.vidasIniciales);

  if (vidasCambian && sePuedenCambiarVidas(locke)) {
    cambios.vidasIlimitadas = Boolean(datos.vidasIlimitadas);
    cambios.vidasIniciales = datos.vidasIlimitadas ? 0 : datos.vidas;
    cambios[`vidas.${usuario.uid}`] = cambios.vidasIniciales;
  }

  const { fn, ref } = referencia(id);
  await fn.updateDoc(ref, cambios);
}

// Rechazar es salirse: se quita el uid de «jugadores» y, en cuanto deja de estar, el
// documento ya no aparece en tu consulta ni te deja leerlo (así lo dicen las reglas).
// Echar a alguien del locke: quien lo creó, a cualquiera menos a sí mismo; los demás, solo a
// quien todavía no ha contestado. «quitado» va en la misma escritura para que las reglas
// sepan a quién se quita y lo comprueben. Al salir de «jugadores» deja de ver el locke, y con
// él su notificación.
export async function quitarDeLocke(id, uid) {
  const locke = lockePorId(id);
  if (!locke || uid === locke.creador || locke.estado === "cerrado") return;
  if (!soyCreador(locke) && estadoDe(locke, uid) !== "pendiente") return;

  const { fn, ref } = referencia(id);
  await fn.updateDoc(ref, {
    jugadores: fn.arrayRemove(uid),
    quitado: uid,
    [`estados.${uid}`]: fn.deleteField(),
    [`vidas.${uid}`]: fn.deleteField(),
    [`marcador.${uid}`]: fn.deleteField(),
    [`muertos.${uid}`]: fn.deleteField(),
    [`rom.${uid}`]: fn.deleteField(),
    ...(locke.almas && uid in locke.almas ? { [`almas.${uid}`]: fn.deleteField() } : {}),
    actualizado: Date.now()
  });
}

// Al borrar la cuenta: de cada locke se sale uno con todo lo suyo (nombre y foto incluidos).
// Los que creó y en los que no queda nadie más que haya aceptado, se borran enteros.
export async function salirDeTodosMisLockes() {
  const usuario = usuarioActual();
  if (!usuario) return;

  await Promise.all(
    todos.map((locke) => {
      const quedanOtros = (locke.jugadores || []).some(
        (uid) => uid !== usuario.uid && estadoDe(locke, uid) === "aceptado"
      );
      if (locke.creador === usuario.uid && !quedanOtros && sePuedeBorrarLocke(locke)) return borrarLocke(locke.id);

      const { fn, ref } = referencia(locke.id);
      // Mis mensajes del chat del locke, antes de salir (si falla, que no impida borrar la cuenta)
      // (y lo de mi ROM randomizada, que es un documento aparte)
      const antes = Promise.allSettled([
        borrarMisMensajesDeLocke(locke.id),
        fn.deleteDoc(fn.doc(ref, "randomizados", usuario.uid))
      ]);
      return antes.then(() => fn.updateDoc(ref, {
        jugadores: fn.arrayRemove(usuario.uid),
        [`estados.${usuario.uid}`]: fn.deleteField(),
        [`vidas.${usuario.uid}`]: fn.deleteField(),
        [`marcador.${usuario.uid}`]: fn.deleteField(),
        [`nombres.${usuario.uid}`]: fn.deleteField(),
        [`fotos.${usuario.uid}`]: fn.deleteField(),
        [`muertos.${usuario.uid}`]: fn.deleteField(),
        [`rom.${usuario.uid}`]: fn.deleteField(),
        [`salon.${usuario.uid}`]: fn.deleteField(),
        [`equipos.${usuario.uid}`]: fn.deleteField(),
        [`medallas.${usuario.uid}`]: fn.deleteField(),
        [`vistos.${usuario.uid}`]: fn.deleteField(),
        ...(locke.almas && usuario.uid in locke.almas ? { [`almas.${usuario.uid}`]: fn.deleteField() } : {}),
        actualizado: Date.now()
      }));
    })
  );
}

export async function rechazarLocke(id) {
  const usuario = usuarioActual();
  const { fn, ref } = referencia(id);
  await fn.updateDoc(ref, {
    jugadores: fn.arrayRemove(usuario.uid),
    [`estados.${usuario.uid}`]: fn.deleteField(),
    [`vidas.${usuario.uid}`]: fn.deleteField(),
    [`marcador.${usuario.uid}`]: fn.deleteField(),
    actualizado: Date.now()
  });
}
