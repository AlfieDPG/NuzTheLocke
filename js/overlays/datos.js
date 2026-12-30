// ---------- Overlays: guardarlos y tenerlos al día ----------
//
// Cada overlay es un documento de Firestore que lee la página de OBS (overlay.html?o=ID) sin
// sesión, como seguir.html con los lockes públicos: quien no tenga el enlace no lo encuentra.
//
//   overlays/{id}  { dueno, nombre, ancho, alto, capas: [capa], idLocke, idioma, creado, actualizado,
//                    datos: { equipo, caja, caidos, caidosTotal, medallas, vidas, vidasMax, victorias, puesto,
//                             proximo, lideres, proximoLider, tope, jugadores, locke, juego, entrenador, cuando,
//                             novedades: [{ que: captura o evolucion, cosa: el Pokémon, cuando }],
//                             prueba: { sucesos, cuando }, los avisos animados que se prueban en OBS } }
//
// Los datos los apunta TU web (la que tiene la partida vinculada o la que juega en «Jugar»): cada
// vez que se lee la partida o cambia el locke, se rehacen y, si han cambiado, se escriben (como
// mucho uno cada pocos segundos, para no gastar la cuota de escrituras). Así el overlay se pone
// al día solo aunque juegues fuera de la web (3DS, Switch...): basta con guardar en el juego.
//
// Qué overlays tienes y de qué locke es cada uno se recuerda en este navegador: quien no tiene
// ninguno no gasta ni una lectura al entrar.

import { usuarioActual, baseDeDatos } from "../comun/nube.js";
import { leer, alCambiar } from "../comun/almacen.js";
import {
  lockePorId, alCambiarLockes, victoriasDe, muertosDe, puestosDe, combatesDe, nombreCombate, medallasDe, estadoDe, estaEliminado, conKanto, claveDeProgreso
} from "../comun/lockes.js";
import { CLAVE_AJUSTES } from "../comun/claves-ajustes.js";
import { CLAVE_MULTIPLICADOR_CAPS } from "../comun/selector-juego.js";
import { combatesDelJuego, claveCombate, textoDeCombate, etiquetaDe, nivelDeCombate, dificultadDeCaps, otraVersionDeCaps } from "../levelcaps/datos.js";
import { retratoDeLaWeb } from "../levelcaps/retratos.js";
import { medallasDelLocke } from "../comun/medallas.js";
import { nombreJuegoJugado } from "../comun/campo-juego.js";
import { partidaDe, cajasMuertosDe, alGuardarPartida } from "../partida/partidas.js";
import { cargarPokedex } from "../pokedex/datos.js";
import { enIngles, idioma, t, delJuego } from "../comun/idioma.js";
import { apuntarHecho } from "../comun/contadores.js";
import { sucesosDeMuestra } from "./avisos.js";

const COLECCION = "overlays";
const CADA = 6000;           // ms mínimos entre dos escrituras de los datos de un overlay
const MAX_CAIDOS = 30;
const MAX_LIDERES = 30;
const CLAVE_SUPERADOS = "poketeams-levelcaps-v2"; // la de js/levelcaps/index.js
export const MAX_TAMANO = 900 * 1024; // Firestore admite 1 MiB por documento: se deja margen

const claveLocal = (uid) => `nuzthelocke-overlays-${uid}`;

// ---------- Lo que se recuerda en este navegador: [{ id, idLocke }] ----------

function recordados() {
  const usuario = usuarioActual();
  if (!usuario) return [];
  try {
    return JSON.parse(localStorage.getItem(claveLocal(usuario.uid)) || "[]") || [];
  } catch (error) {
    return [];
  }
}

function recordar(lista) {
  const usuario = usuarioActual();
  if (!usuario) return;
  try {
    localStorage.setItem(claveLocal(usuario.uid), JSON.stringify(lista.map(({ id, idLocke }) => ({ id, idLocke: idLocke || "" }))));
  } catch (error) {
    // sin sitio: se vuelve a preguntar al abrir «Overlays»
  }
}

// ---------- Leer y guardar ----------

function acceso() {
  const usuario = usuarioActual();
  const bd = baseDeDatos();
  if (!usuario || !bd) throw new Error(t("Inicia sesión para guardar tus overlays."));
  return { usuario, ...bd };
}

export async function misOverlays() {
  const { usuario, bd, fn } = acceso();
  const respuesta = await fn.getDocs(fn.query(fn.collection(bd, COLECCION), fn.where("dueno", "==", usuario.uid)));
  const lista = respuesta.docs
    .map((documento) => ({ id: documento.id, ...documento.data() }))
    .sort((uno, otro) => (otro.actualizado || 0) - (uno.actualizado || 0));
  recordar(lista);
  return lista;
}

export function tamanoDe(overlay) {
  return new Blob([JSON.stringify({ capas: overlay.capas, datos: overlay.datos || null })]).size;
}

export async function crearOverlay(overlay) {
  const { usuario, bd, fn } = acceso();
  if (overlay.idLocke) await prepararTipos();
  const ahora = Date.now();
  const documento = {
    dueno: usuario.uid,
    nombre: overlay.nombre || t("Overlay"),
    ancho: overlay.ancho,
    alto: overlay.alto,
    capas: overlay.capas || [],
    idLocke: overlay.idLocke || "",
    idioma,
    datos: overlay.idLocke ? datosDelLocke(overlay.idLocke) : null,
    creado: ahora,
    actualizado: ahora
  };
  const ref = await fn.addDoc(fn.collection(bd, COLECCION), limpio(documento));
  recordar([...recordados(), { id: ref.id, idLocke: documento.idLocke }]);
  apuntarHecho("overlay");
  return { id: ref.id, ...documento };
}

// cambios: nombre, ancho, alto, capas, idLocke
export async function guardarOverlay(id, cambios) {
  const { bd, fn } = acceso();
  const documento = { ...cambios, idioma, actualizado: Date.now() };
  if ("idLocke" in cambios) {
    if (cambios.idLocke) await prepararTipos();
    documento.datos = cambios.idLocke ? datosDelLocke(cambios.idLocke) : null;
    recordar(recordados().map((cada) => (cada.id === id ? { id, idLocke: cambios.idLocke } : cada)));
    enviados.delete(id);
  }
  await fn.updateDoc(fn.doc(bd, COLECCION, id), limpio(documento));
}

// Al borrar la cuenta
export async function borrarMisOverlays() {
  for (const overlay of await misOverlays()) await borrarOverlay(overlay.id);
}

export async function borrarOverlay(id) {
  const { bd, fn } = acceso();
  await fn.deleteDoc(fn.doc(bd, COLECCION, id));
  recordar(recordados().filter((cada) => cada.id !== id));
}

// Firestore no acepta «undefined»
function limpio(objeto) {
  return JSON.parse(JSON.stringify(objeto));
}

export function enlaceDe(id) {
  return new URL(`overlay.html?o=${encodeURIComponent(id)}`, document.baseURI).href;
}

// ---------- Los datos de un locke (los tuyos) ----------

let filas = null; // Pokédex: clave -> tipos
let pidiendoFilas = null;

// La Pokédex llega después: hay que esperarla antes de mandar nada. Da true si acaba de llegar (y lo que
// estuviera pintado sin los tipos hay que rehacerlo)
export function prepararTipos() {
  if (filas) return Promise.resolve(false);
  pidiendoFilas = pidiendoFilas || cargarPokedex()
    .then((pokedex) => {
      filas = new Map(pokedex.map((fila) => [fila.clave, fila.tipos || []]));
      return true;
    })
    .catch(() => false)
    .finally(() => (pidiendoFilas = null));
  return pidiendoFilas;
}

function tiposDe(p) {
  if (!filas) return [];
  return filas.get(p.idForma || p.id) || filas.get(p.id) || [];
}

function nombreDeEspecie(p) {
  if (enIngles) return delJuego(p.nombreEn || p.en) || p.nombre || p.es || "";
  return p.nombre || p.es || "";
}

function pokemonDelOverlay(p) {
  const salida = {
    id: p.id,
    especie: nombreDeEspecie(p),
    mote: p.mote || "",
    nivel: p.nivel || 0,
    shiny: Boolean(p.shiny),
    tipos: tiposDe(p)
  };
  for (const campo of ["idForma", "formaPMD", "imagenForma", "genero", "difGenero"]) if (p[campo]) salida[campo] = p[campo];
  return salida;
}

// ---------- Los líderes: los combates importantes de «Level caps» ----------
//
// Los del juego del locke (o los de su lista propia), con los que ya están superados, y el próximo con su
// tope de nivel. Es lo mismo que se ve en «Level caps»: se marca allí (o solo, con la partida vinculada).

// De qué tipo son los Pokémon de cada líder (por su retrato): da el color de su caja
const ESPECIALIDADES = {
  rock: "brock roxanne roark grant gordie olivia", water: "misty wallace crasherwake marlon nessa siebold juan", electric: "ltsurge wattson volkner elesa clemont",
  grass: "erika gardenia cilan ramos milo", poison: "koga janine roxie", psychic: "sabrina tateandliza will lucian caitlin olympia", fire: "blaine flannery flint kabu malva",
  ground: "giovanni clay bertha hapu", flying: "falkner winona skyla kahili", bug: "bugsy burgh aaron viola", normal: "whitney norman lenora cheren", ghost: "morty phoebe agatha fantina shauntal acerola",
  fighting: "chuck brawly maylene korrina bruno marshal hala bea", steel: "jasmine byron steven wikstrom molayne", ice: "pryce candice brycen wulfric glacia lorelei",
  dragon: "clair lance drayden iris drake drasna raihan", dark: "karen sidney grimsley nanu piers marnie", fairy: "valerie opal bede"
};
const tipoDeLider = (imagen) => {
  const archivo = (/trainers\/([a-z]+)/.exec(imagen || "") || [])[1];
  return (archivo && Object.keys(ESPECIALIDADES).find((tipo) => ESPECIALIDADES[tipo].split(" ").includes(archivo))) || "";
};

function lideresDe(locke, version) {
  const propios = locke.capsPropios;
  const juego = propios ? propios.id : locke.juego;
  if (!juego) return { lideres: [], proximo: null };
  const clave = claveDeProgreso(juego, locke.id, propios ? "capsPropios" : "");
  const superados = new Set((leer(CLAVE_SUPERADOS, {}) || {})[clave] || []);
  const multiplicador = (leer(CLAVE_MULTIPLICADOR_CAPS, {}) || {})[juego] || 1;
  const combates = propios ? propios.combates || [] : combatesDelJuego(juego, superados, {
    conKanto: conKanto(locke), dificultad: dificultadDeCaps(clave), otraVersion: otraVersionDeCaps(juego, clave, version)
  });
  const todos = combates.map((c) => {
    const imagen = c.imagen || (propios ? "" : retratoDeLaWeb(juego, c.nombre));
    return {
      nombre: textoDeCombate(c.nombre) || "",
      etiqueta: etiquetaDe(c) || "",
      // Una foto subida a mano no cabe en el overlay
      imagen: String(imagen || "").startsWith("data:") ? "" : imagen || "",
      nivel: nivelDeCombate(c, multiplicador),
      tipo: tipoDeLider(imagen),
      hecho: superados.has(claveCombate(c)),
      historia: c.tipo === "historia"
    };
  });
  const principales = todos.filter((lider) => !lider.historia);
  const quitar = ({ historia, ...lider }) => lider;
  const proximo = todos.find((lider) => !lider.hecho);
  return { lideres: (principales.length ? principales : todos).slice(0, MAX_LIDERES).map(quitar), proximo: proximo ? quitar(proximo) : null };
}

// ---------- Las novedades: lo que se ha capturado y lo que ha evolucionado (./avisos.js) ----------
//
// En los datos solo van los del equipo: que hay uno nuevo en una caja se sabe comparando la partida con la de antes,
// aquí, mientras la web está abierta. La primera que se lee no cuenta: no hay con qué comparar.

const MAX_NOVEDADES = 3; // (de golpe, más es que la partida es otra)
const conocidos = new Map(); // idLocke -> { llaves: Map(llave -> especie), huellas: Set }
const novedades = new Map(); // idLocke -> [{ que, cosa, cuando }]

function losDeLaPartida(partida) {
  const muertas = new Set(cajasMuertosDe(partida));
  return [...(partida.equipo || []), ...(partida.cajas || []).flatMap((caja, i) => (muertas.has(i) ? [] : caja.pokemon || []))].filter((p) => p && !p.huevo && p.llave);
}

function apuntarNovedades(idLocke) {
  const partida = partidaDe(idLocke);
  if (!partida) return;
  const ahora = losDeLaPartida(partida);
  const antes = conocidos.get(idLocke);
  const { llaves, huellas } = antes || { llaves: new Map(), huellas: new Set() };
  conocidos.set(idLocke, { llaves: new Map([...llaves, ...ahora.map((p) => [p.llave, p.id])]), huellas: new Set([...huellas, ...ahora.map((p) => p.huella).filter(Boolean)]) });
  if (!antes) return;
  // (con una menta la llave es otra y la huella no: es el mismo de antes)
  const nuevos = ahora.filter((p) => !llaves.has(p.llave) && !(p.huella && huellas.has(p.huella))).map((p) => ({ que: "captura", cosa: pokemonDelOverlay(p) }));
  const evolucionados = ahora.filter((p) => llaves.has(p.llave) && llaves.get(p.llave) !== p.id).map((p) => ({ que: "evolucion", cosa: pokemonDelOverlay(p) }));
  const cuando = Date.now();
  const lista = [nuevos, evolucionados].flatMap((cuales) => (cuales.length <= MAX_NOVEDADES ? cuales : [])).map((una, i) => ({ ...una, cuando: cuando + i }));
  if (lista.length) novedades.set(idLocke, [...(novedades.get(idLocke) || []), ...lista].slice(-MAX_NOVEDADES * 2));
}

export function datosDelLocke(idLocke) {
  const usuario = usuarioActual();
  const locke = lockePorId(idLocke);
  if (!usuario || !locke) return null;
  const uid = usuario.uid;
  const partida = partidaDe(idLocke);

  const equipo = partida ? (partida.equipo || []).filter((p) => !p.huevo).slice(0, 6).map(pokemonDelOverlay) : [];
  const muertas = partida ? new Set(cajasMuertosDe(partida)) : new Set();
  let deCaps = { lideres: [], proximo: null };
  try {
    deCaps = lideresDe(locke, (partida && partida.version) || medallasDe(locke, uid).version);
  } catch (error) {
    console.error("No se han podido leer los líderes del locke", error);
  }
  const caja = partida
    ? (partida.cajas || []).reduce((total, cajaDe, i) => (muertas.has(i) ? total : total + (cajaDe.pokemon || []).filter((p) => !p.huevo).length), 0)
    : 0;

  const caidos = muertosDe(locke, uid).map((muerto) => {
    const salida = { id: muerto.especie, especie: (enIngles && delJuego(muerto.en)) || muerto.nombre || "", mote: muerto.mote || "" };
    for (const campo of ["idForma", "formaPMD", "imagenForma"]) if (muerto[campo]) salida[campo] = muerto[campo];
    if (muerto.nivel) salida.nivel = muerto.nivel;
    const tipos = tiposDe(salida);
    if (tipos.length) salida.tipos = tipos;
    return salida;
  });

  const deLocke = medallasDe(locke, uid);
  const tiene = new Set(deLocke.tiene);
  const medallas = medallasDelLocke(locke, (partida && partida.version) || deLocke.version).map((medalla) => ({
    imagen: medalla.imagen,
    nombre: medalla.nombre,
    ...(medalla.cristal ? { prueba: true } : {}),
    tiene: tiene.has(medalla.indice) || Boolean(partida && (partida.medallas || [])[medalla.indice])
  }));

  const proximo = combatesDe(locke).find((combate) => !((locke.resultados || {})[combate.id] || {}).ganador);
  const puestos = puestosDe(locke);
  const vidasDe = (quien) => (locke.vidasIlimitadas ? "∞" : Math.max(0, (locke.vidas || {})[quien] || 0));
  const jugadores = (locke.jugadores || [])
    .filter((quien) => estadoDe(locke, quien) !== "pendiente")
    .map((quien) => ({
      nombre: (locke.nombres || {})[quien] || t("Jugador"),
      vidas: estaEliminado(locke, quien) ? 0 : vidasDe(quien),
      victorias: victoriasDe(locke, quien),
      muertos: muertosDe(locke, quien).length,
      yo: quien === uid
    }));

  return {
    entrenador: (partida && partida.entrenador) || "",
    juego: nombreJuegoJugado(locke, uid),
    locke: locke.nombre || "",
    equipo,
    caja,
    caidos: caidos.slice(-MAX_CAIDOS),
    caidosTotal: caidos.length,
    medallas,
    vidas: vidasDe(uid),
    vidasMax: locke.vidasIlimitadas ? 0 : Math.max(0, Number(locke.vidasIniciales) || 0),
    lideres: deCaps.lideres,
    proximoLider: deCaps.proximo,
    tope: deCaps.proximo ? deCaps.proximo.nivel : 0,
    victorias: victoriasDe(locke, uid),
    puesto: (puestos && puestos.puestos[uid]) || 0,
    proximo: proximo ? nombreCombate(locke, proximo.id) : "",
    jugadores,
    ...(novedades.has(idLocke) ? { novedades: novedades.get(idLocke) } : {})
  };
}

// ---------- Mandar los datos a tus overlays ----------

const enviados = new Map(); // id del overlay -> texto de lo último mandado
const ultimaVez = new Map(); // id -> cuándo se mandó
const esperando = new Map(); // id -> temporizador
let iniciado = false;

function pedirEnvio(idLocke) {
  for (const overlay of recordados()) {
    if (overlay.idLocke !== idLocke) continue;
    if (esperando.has(overlay.id)) continue;
    const falta = Math.max(0, CADA - (Date.now() - (ultimaVez.get(overlay.id) || 0)));
    esperando.set(overlay.id, setTimeout(() => {
      esperando.delete(overlay.id);
      enviar(overlay.id, idLocke).catch((error) => console.error("No se ha podido poner al día un overlay", error));
    }, Math.max(400, falta)));
  }
}

async function enviar(id, idLocke) {
  await prepararTipos();
  const datos = datosDelLocke(idLocke);
  if (!datos) return;
  const texto = JSON.stringify(datos);
  if (enviados.get(id) === texto) return;
  const bd = baseDeDatos();
  if (!bd || !usuarioActual()) return;
  ultimaVez.set(id, Date.now());
  try {
    await bd.fn.updateDoc(bd.fn.doc(bd.bd, COLECCION, id), { datos: { ...JSON.parse(texto), cuando: Date.now() } });
    enviados.set(id, texto);
  } catch (error) {
    // Borrado desde otro sitio: se olvida
    if (error && error.code === "not-found") recordar(recordados().filter((cada) => cada.id !== id));
    else throw error;
  }
}

// Al entrar con sesión (js/main.js): solo si en este navegador hay overlays de algún locke
export function iniciarDirectoOverlays() {
  if (iniciado) return;
  iniciado = true;
  for (const { idLocke } of recordados()) if (idLocke) apuntarNovedades(idLocke);
  alGuardarPartida((idLocke) => {
    if (!recordados().some((cada) => cada.idLocke === idLocke)) return;
    apuntarNovedades(idLocke);
    pedirEnvio(idLocke);
  });
  // Al marcar un combate en «Level caps» (o al marcarse solo), los líderes y el tope
  alCambiar((clave) => {
    if (clave !== CLAVE_SUPERADOS && clave !== CLAVE_MULTIPLICADOR_CAPS && clave !== CLAVE_AJUSTES) return;
    for (const idLocke of new Set(recordados().map((cada) => cada.idLocke).filter(Boolean))) if (lockePorId(idLocke)) pedirEnvio(idLocke);
  });
  alCambiarLockes(() => {
    for (const idLocke of new Set(recordados().map((cada) => cada.idLocke).filter(Boolean))) {
      if (lockePorId(idLocke)) pedirEnvio(idLocke);
    }
  });
}

// «Probar en OBS»: los avisos salen en la página de OBS como si acabara de pasar algo (js/overlay.js)
export async function probarEnOBS(id, capas, datos, que = "") {
  const sucesos = new Map();
  for (const capa of capas) for (const suceso of sucesosDeMuestra(capa, datos)) if (!que || suceso.que === que) sucesos.set(suceso.que, suceso);
  if (!sucesos.size) return;
  const { bd, fn } = acceso();
  await fn.updateDoc(fn.doc(bd, COLECCION, id), { "datos.prueba": limpio({ sucesos: [...sucesos.values()], cuando: Date.now() }) });
}

export function hayOverlaysRecordados() {
  return recordados().length > 0;
}

// El editor, al cambiar de locke o al crear uno, pide que se mande ya
export function ponerAlDia(idLocke) {
  if (idLocke) pedirEnvio(idLocke);
}
