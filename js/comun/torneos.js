// ---------- Torneos entre amigos (datos) ----------
//
// Un torneo es un cuadro de eliminatorias de 4 u 8 jugadores dentro de «Combates». Cada partido es un
// combate normal (luchas/{id}, con el campo «torneo»: { id, partido }). La pantalla está en
// js/lucha/torneos.js; las reglas, en firestore.rules («Torneos»).
//
//   torneos/{id}
//     creador, nombre
//     jugadores: [uid]                 // todos los invitados (también los que no han contestado)
//     estados: { uid: "aceptado" | "pendiente" }
//     nombres, fotos: { uid: ... }     // copia para pintarlo sin leer perfiles (no tienen por qué ser amigos entre sí)
//     reglas: { gen, nivel: "tal" | "50", vistaPrevia, tiempo, tera }
//     estado: "inscripcion" | "jugando" | "fin"
//     orden: [uid]                     // al empezar: el cuadro, por parejas (0 contra 1, 2 contra 3...)
//     ganador: uid | ""
//     creado, actualizado
//   torneos/{id}/partidos/{clave}      // clave: «r<ronda>p<partido>» (r0p0, r0p1... r1p0...)
//     a, b: uid                        // los dos (los de la ronda 0 salen de «orden»; los demás, de los ganadores)
//     lucha: id del combate            // el último que se ha jugado (si fue empate o se canceló, se juega otro)
//     ganador: uid | ""                // lo apunta uno de los dos al acabar el combate (las reglas lo comprueban)
//
// Sin servidor: el ganador de cada partido lo apunta la web de cualquiera de los dos cuando ve el combate
// terminado (y las reglas miran que el combate de verdad lo ganó él). El del torneo, igual con la final.

import { usuarioActual, baseDeDatos, alCambiarSesion } from "./nube.js";
import { miPerfil } from "./perfiles.js";
import { alCambiarLuchas, misLuchas } from "./luchas.js";

export const TAMANOS = [4, 8];
const MAX_NOMBRE = 60;

function acceso() {
  const base = baseDeDatos();
  const usuario = usuarioActual();
  if (!base || !usuario) throw new Error("sin-sesion");
  return { ...base, usuario };
}

// ---------- El cuadro ----------

export const rondasDe = (tamano) => Math.round(Math.log2(tamano));
export const clavePartido = (ronda, n) => `r${ronda}p${n}`;

// Los dos de un partido: los de la ronda 0, del orden; los demás, los ganadores de los dos de antes
export function jugadoresDe(torneo, ronda, n) {
  const orden = torneo.orden || [];
  if (ronda === 0) return [orden[2 * n] || "", orden[2 * n + 1] || ""];
  const partidos = partidosDe(torneo.id);
  const ganador = (clave) => (partidos[clave] && partidos[clave].ganador) || "";
  return [ganador(clavePartido(ronda - 1, 2 * n)), ganador(clavePartido(ronda - 1, 2 * n + 1))];
}

// Todos los partidos del cuadro, ronda a ronda: [[{ clave, ronda, n, a, b, lucha, ganador }]]
export function cuadroDe(torneo) {
  const tamano = (torneo.orden || []).length || torneo.jugadores.length;
  const partidos = partidosDe(torneo.id);
  return Array.from({ length: rondasDe(tamano) }, (_, ronda) =>
    Array.from({ length: tamano / 2 ** (ronda + 1) }, (_, n) => {
      const clave = clavePartido(ronda, n);
      const [a, b] = torneo.estado === "inscripcion" ? ["", ""] : jugadoresDe(torneo, ronda, n);
      const guardado = partidos[clave] || {};
      return { clave, ronda, n, a, b, lucha: guardado.lucha || "", ganador: guardado.ganador || "" };
    })
  );
}

// El partido que me toca jugar ahora en un torneo (con los dos ya sabidos y sin ganador), o null
export function miPartido(torneo) {
  const uid = (usuarioActual() || {}).uid;
  if (!uid || torneo.estado !== "jugando") return null;
  for (const ronda of cuadroDe(torneo)) {
    for (const partido of ronda) {
      if (!partido.ganador && partido.a && partido.b && (partido.a === uid || partido.b === uid)) return partido;
    }
  }
  return null;
}

// ---------- Mis torneos, en vivo ----------

let todos = [];
let fallo = "";
let dejarDeEscuchar = null;
const partidos = new Map(); // id del torneo -> { clave: { a, b, lucha, ganador } }
const escuchaPartidos = new Map(); // id -> dejar de escuchar
const oyentes = new Set();

function avisar() {
  for (const funcion of oyentes) funcion();
}

export function alCambiarTorneos(funcion) {
  oyentes.add(funcion);
  return () => oyentes.delete(funcion);
}

export function misTorneos() {
  return todos;
}

export function fallanLosTorneos() {
  return fallo;
}

export function torneoPorId(id) {
  return todos.find((torneo) => torneo.id === id) || null;
}

export function partidosDe(id) {
  return partidos.get(id) || {};
}

// Las invitaciones sin contestar
export function invitacionesDeTorneo() {
  const uid = (usuarioActual() || {}).uid;
  return todos.filter((torneo) => torneo.estado === "inscripcion" && (torneo.estados || {})[uid] === "pendiente");
}

// Lo que pide que hagas algo: invitaciones y partidos que te toca jugar (para el número del botón)
export function torneosQueEsperan() {
  return invitacionesDeTorneo().length + todos.filter((torneo) => {
    const partido = miPartido(torneo);
    if (!partido) return false;
    const lucha = partido.lucha && misLuchas().find((cada) => cada.id === partido.lucha);
    return !lucha || ["fin", "rechazado", "cancelado"].includes(lucha.estado);
  }).length;
}

function escucharPartidos(id) {
  if (escuchaPartidos.has(id)) return;
  const { bd, fn } = acceso();
  escuchaPartidos.set(id, fn.onSnapshot(
    fn.collection(bd, "torneos", id, "partidos"),
    (instantanea) => {
      const lista = {};
      for (const documento of instantanea.docs) lista[documento.id] = documento.data();
      partidos.set(id, lista);
      avisar();
      revisarResultados();
    },
    (error) => console.error("No se han podido leer los partidos del torneo", error)
  ));
}

function escuchar(usuario) {
  const { bd, fn } = acceso();
  dejarDeEscuchar = fn.onSnapshot(
    fn.query(fn.collection(bd, "torneos"), fn.where("jugadores", "array-contains", usuario.uid)),
    (instantanea) => {
      todos = instantanea.docs.map((documento) => ({ id: documento.id, ...documento.data() }))
        .sort((uno, otro) => (otro.actualizado || 0) - (uno.actualizado || 0));
      fallo = "";
      const vivos = new Set(todos.filter((torneo) => torneo.estado !== "inscripcion").map((torneo) => torneo.id));
      for (const id of vivos) escucharPartidos(id);
      for (const [id, dejar] of escuchaPartidos) {
        if (!vivos.has(id)) {
          dejar();
          escuchaPartidos.delete(id);
          partidos.delete(id);
        }
      }
      avisar();
      revisarResultados();
    },
    (error) => {
      fallo = error && error.code === "permission-denied" ? "permisos" : "error";
      avisar();
    }
  );
}

export function iniciarTorneos() {
  alCambiarSesion((usuario) => {
    if (dejarDeEscuchar) dejarDeEscuchar();
    dejarDeEscuchar = null;
    for (const dejar of escuchaPartidos.values()) dejar();
    escuchaPartidos.clear();
    partidos.clear();
    todos = [];
    fallo = "";
    if (usuario && baseDeDatos()) escuchar(usuario);
    avisar();
  });
  // Al acabar un combate de un torneo, su resultado va al cuadro
  alCambiarLuchas(() => revisarResultados());
}

// ---------- Crear, invitar, contestar y empezar ----------

function miNombreYFoto() {
  const perfil = miPerfil() || {};
  return { nombre: perfil.mote || perfil.nombre || "", foto: perfil.foto || "" };
}

// invitados: [{ uid, nombre, foto }]; reglas: { gen, nivel, vistaPrevia, tiempo, tera }
export async function crearTorneo({ nombre, invitados, reglas }) {
  const { bd, fn, usuario } = acceso();
  const yo = miNombreYFoto();
  const ahora = Date.now();
  const documento = {
    creador: usuario.uid,
    nombre: String(nombre || "").trim().slice(0, MAX_NOMBRE),
    jugadores: [usuario.uid, ...invitados.map((cada) => cada.uid)],
    estados: Object.fromEntries([[usuario.uid, "aceptado"], ...invitados.map((cada) => [cada.uid, "pendiente"])]),
    nombres: Object.fromEntries([[usuario.uid, yo.nombre], ...invitados.map((cada) => [cada.uid, cada.nombre || ""])]),
    fotos: Object.fromEntries([[usuario.uid, yo.foto], ...invitados.map((cada) => [cada.uid, cada.foto || ""])]),
    reglas: {
      gen: Number(reglas.gen) || 9,
      nivel: reglas.nivel === "50" ? "50" : "tal",
      vistaPrevia: reglas.vistaPrevia !== false,
      tiempo: Boolean(reglas.tiempo),
      tera: reglas.tera !== false
    },
    estado: "inscripcion",
    orden: [],
    ganador: "",
    creado: ahora,
    actualizado: ahora
  };
  const referencia = await fn.addDoc(fn.collection(bd, "torneos"), documento);
  return referencia.id;
}

// Quien lo creó, mientras no ha empezado: invitar a más. «dentro»: han pedido plaza ellos (js/comun/busca-gente.js),
// así que entran ya, sin tener que aceptar
export async function invitarAlTorneo(id, invitados, { dentro = false } = {}) {
  const { bd, fn } = acceso();
  const torneo = torneoPorId(id);
  if (!torneo) return;
  const cambios = { jugadores: [...torneo.jugadores, ...invitados.map((cada) => cada.uid)], actualizado: Date.now() };
  for (const cada of invitados) {
    cambios[`estados.${cada.uid}`] = dentro ? "aceptado" : "pendiente";
    cambios[`nombres.${cada.uid}`] = cada.nombre || "";
    cambios[`fotos.${cada.uid}`] = cada.foto || "";
  }
  await fn.updateDoc(fn.doc(bd, "torneos", id), cambios);
}

export async function aceptarTorneo(id) {
  const { bd, fn, usuario } = acceso();
  const yo = miNombreYFoto();
  await fn.updateDoc(fn.doc(bd, "torneos", id), {
    [`estados.${usuario.uid}`]: "aceptado",
    [`nombres.${usuario.uid}`]: yo.nombre,
    [`fotos.${usuario.uid}`]: yo.foto,
    actualizado: Date.now()
  });
}

// Rechazar (o salirse antes de que empiece); quien lo creó, en cambio, lo borra
export async function salirDelTorneo(id, quien = null) {
  const { bd, fn, usuario } = acceso();
  const uid = quien || usuario.uid;
  const torneo = torneoPorId(id);
  if (!torneo) return;
  await fn.updateDoc(fn.doc(bd, "torneos", id), {
    jugadores: torneo.jugadores.filter((cada) => cada !== uid),
    [`estados.${uid}`]: fn.deleteField(),
    actualizado: Date.now()
  });
}

// Con todos los aceptados (4 u 8): el cuadro, al azar
export async function empezarTorneo(id) {
  const { bd, fn } = acceso();
  const torneo = torneoPorId(id);
  if (!torneo) return;
  const aceptados = torneo.jugadores.filter((uid) => (torneo.estados || {})[uid] === "aceptado");
  if (!TAMANOS.includes(aceptados.length) || aceptados.length !== torneo.jugadores.length) throw new Error("tamano");
  const orden = aceptados.slice();
  const azar = crypto.getRandomValues(new Uint32Array(orden.length));
  for (let i = orden.length - 1; i > 0; i--) {
    const j = azar[i] % (i + 1);
    [orden[i], orden[j]] = [orden[j], orden[i]];
  }
  await fn.updateDoc(fn.doc(bd, "torneos", id), { estado: "jugando", orden, actualizado: Date.now() });
  dejarDeBuscarGente(id);
}

// Empezado o borrado, deja de salir en «Buscar lockes»
function dejarDeBuscarGente(id, borrado = false) {
  return import("./busca-gente.js")
    .then(({ dejarDeBuscar, borrarBusqueda }) => (borrado ? borrarBusqueda : dejarDeBuscar)("torneo", id))
    .catch((error) => console.error("No se ha podido quitar el torneo de «Buscar lockes»", error));
}

export async function borrarTorneo(id) {
  const { bd, fn } = acceso();
  const lista = await fn.getDocs(fn.collection(bd, "torneos", id, "partidos"));
  const lote = fn.writeBatch(bd);
  for (const documento of lista.docs) lote.delete(documento.ref);
  lote.delete(fn.doc(bd, "torneos", id));
  await lote.commit();
  dejarDeBuscarGente(id, true);
}

// Al borrar la cuenta: los que creé, fuera; de los que aún no han empezado, me quito con mi nombre y mi foto (en
// uno ya empezado no se puede tocar a los jugadores)
export async function borrarMisTorneos() {
  const { bd, fn, usuario } = acceso();
  const mios = await fn.getDocs(fn.query(fn.collection(bd, "torneos"), fn.where("jugadores", "array-contains", usuario.uid)));
  for (const documento of mios.docs) {
    const torneo = documento.data();
    if (torneo.creador === usuario.uid) await borrarTorneo(documento.id);
    else if (torneo.estado === "inscripcion") {
      await fn.updateDoc(documento.ref, {
        jugadores: torneo.jugadores.filter((cada) => cada !== usuario.uid),
        [`estados.${usuario.uid}`]: fn.deleteField(),
        [`nombres.${usuario.uid}`]: fn.deleteField(),
        [`fotos.${usuario.uid}`]: fn.deleteField(),
        actualizado: Date.now()
      });
    }
  }
}

// ---------- Partidos ----------

// Al retar en un partido: se apunta qué combate es (si había otro, el de antes queda atrás)
export async function apuntarCombate(id, partido, lucha) {
  const { bd, fn } = acceso();
  await fn.setDoc(fn.doc(bd, "torneos", id, "partidos", partido.clave), {
    a: partido.a, b: partido.b, lucha, ganador: "", actualizado: Date.now()
  });
}

// Los combates de torneo ya terminados cuyo ganador aún no está en el cuadro, y las finales ya ganadas
const apuntando = new Set();
function revisarResultados() {
  const usuario = usuarioActual();
  if (!usuario || !baseDeDatos()) return;
  for (const torneo of todos) {
    if (torneo.estado !== "jugando") continue;
    const cuadro = cuadroDe(torneo);
    for (const partido of cuadro.flat()) {
      if (partido.ganador || !partido.lucha || (partido.a !== usuario.uid && partido.b !== usuario.uid)) continue;
      const lucha = misLuchas().find((cada) => cada.id === partido.lucha);
      if (!lucha || lucha.estado !== "fin" || ![partido.a, partido.b].includes(lucha.ganador)) continue;
      const clave = `${torneo.id}/${partido.clave}`;
      if (apuntando.has(clave)) continue;
      apuntando.add(clave);
      const { bd, fn } = acceso();
      fn.updateDoc(fn.doc(bd, "torneos", torneo.id, "partidos", partido.clave), { ganador: lucha.ganador, actualizado: Date.now() })
        .catch((error) => console.error("No se ha podido apuntar el resultado del torneo", error))
        .finally(() => apuntando.delete(clave));
    }
    const final = cuadro[cuadro.length - 1][0];
    if (final && final.ganador && !torneo.ganador && !apuntando.has(torneo.id)) {
      apuntando.add(torneo.id);
      const { bd, fn } = acceso();
      fn.updateDoc(fn.doc(bd, "torneos", torneo.id), { estado: "fin", ganador: final.ganador, actualizado: Date.now() })
        .catch((error) => console.error("No se ha podido cerrar el torneo", error))
        .finally(() => apuntando.delete(torneo.id));
    }
  }
}
