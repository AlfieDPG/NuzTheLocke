// ---------- Juegos con amigos (sección «Juegos», js/juegos/amigos.js) ----------
//
// Partidas entre dos amigos a la vez (pensadas para jugar en llamada): «¿Quién es quién?», «Cromos de
// estadísticas», «Duelo de siluetas» y «Dibuja ese Pokémon». Como los combates, sin servidor: el documento
// lleva lo que se ve en común y cada navegador pinta lo suyo a partir de ahí.
//
//   juntos/{id}  { juego, jugadores: [quien reta, retado], nombres, fotos, estado: "reto" | "jugando" | "fin",
//                  semilla (de ella sale lo mismo en los dos: el tablero, las cartas, las siluetas...),
//                  turno (uid; "" si juegan a la vez), datos (lo de cada juego), ganador (uid | "empate" | ""),
//                  creado, actualizado }
//   juntos/{id}/secretos/{uid}  { valor }  lo que solo sabe uno (el Pokémon de «¿Quién es quién?»). Lo lee
//                  solo su dueño hasta que se termina la partida.
//   juntos/{id}/trazos/{n}      { uid, ronda, puntos, creado }  lo que se dibuja en «Dibuja ese Pokémon».
//
// Premio: la primera partida que ganas cada día da PREMIO_DIA Pokédólares (una jugada «amigos» del día, como
// las de los retos: js/comun/fichas.js; las reglas no dejan dos el mismo día).
//
// Reglas en firestore.rules («Juegos con amigos»): solo los dos leen y escriben, solo a un amigo, y la
// semilla, el juego y los jugadores no cambian.
//
// Apuesta (opcional, «apuesta»: Pokédólares de cada uno): como en los combates (js/comun/luchas.js), cada uno
// deja lo suyo en perfil.apuestas["j_<id>"] = -n (quien reta al retar, el otro al aceptar, en el mismo lote).
// Al acabar, el ganador cobra (+n: lo suyo y lo del otro) y en un empate cada uno recupera lo suyo (0). Un reto
// con apuesta no se borra al rechazarlo: pasa a «rechazado», y quien retó recupera lo suyo y lo borra. Una
// partida con apuesta ya terminada no se quita de la lista (así nadie puede reclamar lo perdido).

import { usuarioActual, baseDeDatos, alCambiarSesion } from "./nube.js";
import { miPerfil, amigosAceptados, alCambiarMiPerfil } from "./perfiles.js";
import { guardarJugada } from "./fichas.js";
import { t } from "./idioma.js";

export const PREMIO_DIA = 60;

const NOMBRES = {
  quien: () => t("¿Quién es quién?"),
  cromos: () => t("Cromos de estadísticas"),
  siluetas: () => t("Duelo de siluetas"),
  dibujo: () => t("Dibuja ese Pokémon"),
  eficaz: () => t("Contrarreloj de tipos"),
  grito: () => t("Grito a dos")
};

export function nombreJuegoJuntos(juego) {
  return NOMBRES[juego] ? NOMBRES[juego]() : juego;
}

let todas = [];
let dejarDeEscuchar = null;
let fallo = "";
const oyentes = new Set();

function acceso() {
  const base = baseDeDatos();
  const usuario = usuarioActual();
  return base && usuario ? { ...base, usuario } : null;
}

export function partidasJuntos() {
  return todas;
}

export function partidaJuntos(id) {
  return todas.find((partida) => partida.id === id) || null;
}

export function fallanJuntos() {
  return fallo;
}

export function alCambiarJuntos(funcion) {
  oyentes.add(funcion);
  funcion(todas);
  return () => oyentes.delete(funcion);
}

function avisar() {
  for (const funcion of oyentes) funcion(todas);
}

export const otroDe = (partida, uid) => (partida.jugadores[0] === uid ? partida.jugadores[1] : partida.jugadores[0]);

// Las invitaciones que me han mandado (de amigos de ahora) y las partidas en las que me toca
export function invitacionesJuntos() {
  const usuario = usuarioActual();
  if (!usuario) return [];
  const amigos = new Set(amigosAceptados().map((amistad) => amistad.otro));
  return todas.filter((p) => p.estado === "reto" && p.jugadores[1] === usuario.uid && amigos.has(p.jugadores[0]));
}

export function juntosEnLosQueMeToca() {
  const usuario = usuarioActual();
  if (!usuario) return [];
  return todas.filter((p) => p.estado === "jugando" && p.turno === usuario.uid);
}

function escuchar(usuario) {
  const { bd, fn } = baseDeDatos();
  dejarDeEscuchar = fn.onSnapshot(
    fn.query(fn.collection(bd, "juntos"), fn.where("jugadores", "array-contains", usuario.uid)),
    (instantanea) => {
      fallo = "";
      todas = instantanea.docs
        .map((documento) => ({ id: documento.id, ...documento.data() }))
        .sort((una, otra) => (otra.actualizado || 0) - (una.actualizado || 0));
      avisar();
      cobrarPremios();
      liquidarApuestasJuntos();
    },
    (error) => {
      console.error("No se pueden leer las partidas con amigos", error);
      fallo = error.code === "permission-denied" ? "permisos" : "otro";
      todas = [];
      avisar();
    }
  );
}

export function iniciarJuntos() {
  // El perfil puede llegar después que las partidas: también entonces se mira si hay algo que cobrar
  alCambiarMiPerfil(liquidarApuestasJuntos);
  alCambiarSesion((usuario) => {
    if (dejarDeEscuchar) dejarDeEscuchar();
    dejarDeEscuchar = null;
    todas = [];
    fallo = "";
    if (usuario && baseDeDatos()) escuchar(usuario);
    avisar();
  });
}

// ---------- Retar, aceptar, jugar ----------

function semillaNueva() {
  return [...crypto.getRandomValues(new Uint32Array(2))].map((n) => n.toString(36)).join("");
}

// datos: lo del principio de cada juego (js/juegos/amigos-*.js, datosIniciales)
export async function retarJuntos(juego, rival, nombreRival, fotoRival, datos = {}, apuesta = 0) {
  const { bd, fn, usuario } = acceso();
  const perfil = miPerfil() || {};
  apuesta = apuestaValida(apuesta);
  const referencia = fn.doc(fn.collection(bd, "juntos"));
  const lote = fn.writeBatch(bd);
  if (apuesta) lote.update(fn.doc(bd, "perfiles", usuario.uid), { [`apuestas.j_${referencia.id}`]: -apuesta, ultimaApuesta: `j_${referencia.id}` });
  lote.set(referencia, {
    juego,
    apuesta,
    jugadores: [usuario.uid, rival],
    nombres: { [usuario.uid]: perfil.nombre || "", [rival]: nombreRival || "" },
    fotos: { [usuario.uid]: perfil.foto || "", [rival]: fotoRival || "" },
    estado: "reto",
    semilla: semillaNueva(),
    turno: "",
    datos,
    ganador: "",
    creado: Date.now(),
    actualizado: Date.now()
  });
  await lote.commit();
  return referencia.id;
}

// Al aceptar empieza quien fue retado (turno), salvo que el juego diga otra cosa. Con apuesta, deja lo suyo.
export async function aceptarJuntos(id, cambios = {}) {
  const { bd, fn, usuario } = acceso();
  const partida = partidaJuntos(id);
  const apuesta = (partida && partida.apuesta) || 0;
  const lote = fn.writeBatch(bd);
  if (apuesta) lote.update(fn.doc(bd, "perfiles", usuario.uid), { [`apuestas.j_${id}`]: -apuesta, ultimaApuesta: `j_${id}` });
  lote.update(fn.doc(bd, "juntos", id), { estado: "jugando", turno: usuario.uid, actualizado: Date.now(), ...cambios });
  await lote.commit();
}

// Rechazar una invitación: sin apuesta se borra; con ella pasa a «rechazado» (quien retó recupera lo suyo y la borra)
export async function rechazarJuntos(id) {
  const partida = partidaJuntos(id);
  if (!partida || !partida.apuesta) return borrarJuntos(id);
  const { bd, fn } = acceso();
  await fn.updateDoc(fn.doc(bd, "juntos", id), { estado: "rechazado", actualizado: Date.now() });
  return undefined;
}

// Retirar mi invitación: con apuesta, recupero lo mío en el mismo lote
export async function retirarJuntos(id) {
  const partida = partidaJuntos(id);
  if (!partida || !partida.apuesta) return borrarJuntos(id);
  const { bd, fn, usuario } = acceso();
  const lote = fn.writeBatch(bd);
  lote.update(fn.doc(bd, "perfiles", usuario.uid), { [`apuestas.j_${id}`]: 0, ultimaApuesta: `j_${id}` });
  lote.delete(fn.doc(bd, "juntos", id));
  await lote.commit();
  return undefined;
}

// Se puede quitar de la lista (con apuesta, ya terminada, no)
export function sePuedeQuitarJuntos(partida) {
  return !partida.apuesta || partida.estado === "rechazado";
}

const APUESTA_MAXIMA = 1000000;
function apuestaValida(n) {
  const numero = Number(n);
  return Number.isInteger(numero) && numero > 0 && numero <= APUESTA_MAXIMA ? numero : 0;
}

// ---------- Cobrar y devolver solo (como en los combates) ----------

const liquidando = new Set();

function liquidarApuestasJuntos() {
  const usuario = usuarioActual();
  const perfil = miPerfil();
  if (!usuario || !perfil || !baseDeDatos()) return;
  const mias = perfil.apuestas || {};
  for (const partida of todas) {
    const n = partida.apuesta || 0;
    const clave = `j_${partida.id}`;
    if (!n || mias[clave] !== -n) continue;
    let valor = null;
    if (partida.estado === "fin" && partida.ganador === usuario.uid) valor = n;
    else if (partida.estado === "fin" && partida.ganador === "empate") valor = 0;
    else if (partida.estado === "rechazado" && partida.jugadores[0] === usuario.uid) valor = 0;
    if (valor === null) continue;
    const marca = `${partida.id}/${partida.estado}`;
    if (liquidando.has(marca)) continue;
    liquidando.add(marca);
    const { bd, fn } = acceso();
    const lote = fn.writeBatch(bd);
    lote.update(fn.doc(bd, "perfiles", usuario.uid), { [`apuestas.${clave}`]: valor, ultimaApuesta: clave });
    if (partida.estado === "rechazado") lote.delete(fn.doc(bd, "juntos", partida.id));
    lote.commit().catch((error) => {
      console.error("No se ha podido cobrar o devolver la apuesta", error);
      liquidando.delete(marca);
    });
  }
}

// Cambia la partida: cambios con rutas de Firestore («datos.tachados.uid»...)
export async function cambiarJuntos(id, cambios) {
  const { bd, fn } = acceso();
  await fn.updateDoc(fn.doc(bd, "juntos", id), { ...cambios, actualizado: Date.now() });
}

// Lo mismo, leyendo antes lo que hay (para que dos navegadores no se pisen): hacer(partida) -> cambios | null
export async function cambiarJuntosSeguro(id, hacer) {
  const { bd, fn } = acceso();
  const referencia = fn.doc(bd, "juntos", id);
  return fn.runTransaction(bd, async (transaccion) => {
    const actual = await transaccion.get(referencia);
    if (!actual.exists()) return null;
    const cambios = hacer({ id, ...actual.data() });
    if (!cambios) return null;
    transaccion.update(referencia, { ...cambios, actualizado: Date.now() });
    return cambios;
  });
}

export async function terminarJuntos(id, ganador, cambios = {}) {
  return cambiarJuntosSeguro(id, (partida) => (partida.estado === "jugando" ? { ...cambios, estado: "fin", ganador } : null));
}

export async function borrarJuntos(id) {
  const { bd, fn } = acceso();
  // Lo que cuelga de ella primero (mientras la partida existe, que es lo que miran las reglas)
  for (const sub of ["secretos", "trazos"]) {
    try {
      const docs = await fn.getDocs(fn.collection(bd, "juntos", id, sub));
      await Promise.all(docs.docs.map((documento) => fn.deleteDoc(documento.ref)));
    } catch (error) {
      // (los secretos del otro no se pueden leer mientras se juega: se quedan; no molestan)
    }
  }
  await fn.deleteDoc(fn.doc(bd, "juntos", id));
}

// Al borrar la cuenta: todas las mías
export async function borrarMisJuntos() {
  await Promise.all(todas.map((partida) => borrarJuntos(partida.id).catch((error) => console.error(error))));
}

// Rendirse: gana el otro
export async function rendirseJuntos(id) {
  const { usuario } = acceso();
  const partida = partidaJuntos(id);
  if (!partida) return;
  await terminarJuntos(id, otroDe(partida, usuario.uid), { "datos.rendido": usuario.uid });
}

// ---------- Secretos ----------

export async function guardarSecreto(id, valor) {
  const { bd, fn, usuario } = acceso();
  await fn.setDoc(fn.doc(bd, "juntos", id, "secretos", usuario.uid), { valor: String(valor) });
}

// El mío (o el del otro, si ya ha terminado). null si no hay
export async function leerSecreto(id, uid) {
  const { bd, fn } = acceso();
  try {
    const documento = await fn.getDoc(fn.doc(bd, "juntos", id, "secretos", uid));
    return documento.exists() ? documento.data().valor : null;
  } catch (error) {
    return null;
  }
}

// ---------- Trazos (Dibuja ese Pokémon) ----------

export async function mandarTrazo(id, ronda, puntos) {
  const { bd, fn, usuario } = acceso();
  await fn.addDoc(fn.collection(bd, "juntos", id, "trazos"), { uid: usuario.uid, ronda, puntos, creado: Date.now() });
}

export function escucharTrazos(id, alLlegar) {
  const { bd, fn } = acceso();
  return fn.onSnapshot(fn.collection(bd, "juntos", id, "trazos"), (instantanea) => {
    alLlegar(instantanea.docs.map((documento) => documento.data()).sort((a, b) => a.creado - b.creado));
  }, (error) => console.error("No se pueden leer los trazos", error));
}

// ---------- Premio del día ----------
//
// La primera partida que gano cada día: una jugada «amigos» (si ya hay una hoy, las reglas no dejan otra y no
// pasa nada). Se intenta una vez por partida.

const COBRADAS = "nuzthelocke-juntos-premios";
const intentadas = new Set();
let premioOyente = null;

export function alCobrarPremio(funcion) {
  premioOyente = funcion;
}

function cobrarPremios() {
  const usuario = usuarioActual();
  if (!usuario || !miPerfil()) return;
  let cobradas = [];
  try {
    cobradas = JSON.parse(localStorage.getItem(COBRADAS) || "[]");
  } catch (error) {
    cobradas = [];
  }
  for (const partida of todas) {
    if (partida.estado !== "fin" || partida.ganador !== usuario.uid || intentadas.has(partida.id) || cobradas.includes(partida.id)) continue;
    intentadas.add(partida.id);
    guardarJugada("amigos", { puntos: PREMIO_DIA, intentos: 1, acierto: true })
      .then((resultado) => {
        if (resultado && premioOyente) premioOyente(partida.id, resultado.puntos);
      })
      .catch(() => {}) // ya cobrado hoy (o sin reglas): nada
      .finally(() => {
        try {
          localStorage.setItem(COBRADAS, JSON.stringify([...cobradas, partida.id].slice(-200)));
        } catch (error) {
          // sin sitio: se volverá a intentar (y las reglas dirán que no)
        }
      });
  }
}
