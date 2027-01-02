// ---------- Editor de overlays: lo que hay abierto ----------
//
// El overlay que se edita, las capas elegidas, el historial y el guardado. No sabe nada de la pantalla:
// cada parte del editor (./lienzo.js, ./panel.js, ./lista-capas.js, ./editor.js) se apunta con alCambiar()
// y se repinta cuando le toca. Avisos:
//
//   dibujo      ha cambiado lo que se ve (capas o datos)
//   capas       la lista: nombres, orden, ocultas, bloqueadas...
//   seleccion   las elegidas
//   pieza       de la elegida, solo una de sus piezas (un Pokémon de un equipo...) o todas otra vez
//   panel       los valores de las opciones
//   historial   un paso más, o deshacer y rehacer
//   tamano      el lienzo mide otra cosa
//   guardado    guardando, guardado o error
//   pintado     el lienzo se acaba de pintar (los dibujos de las capas están al día)
//   vista, herramienta, encuadre, escribir, biblioteca, sin-dibujo: los de ./lienzo.js
//
// Un cambio de una vez: cambiar("Mover", () => ...). Uno que se va viendo (arrastrar, un deslizador):
// se toca la capa, enVivo(), y al acabar, apuntar("Mover").

import { guardarOverlay, datosDelLocke, tamanoDe, MAX_TAMANO } from "./datos.js";
import { datosDeEjemplo, TIPOS, MAX_CAPAS, idNuevo } from "./capas.js";
import { rellenarTexto } from "./pintar.js";
import { FORMAS } from "./formas.js";
import { piezasDe, listaDe, encajeAlDia, imagenesAlDia, apuntarParaQuien } from "./piezas.js";
import { avisar } from "../comun/ventanas.js";
import { t } from "../comun/idioma.js";

const MAX_PASOS = 80;
const MAX_MEMORIA = 40 * 1024 * 1024; // caracteres de historial (las imágenes subidas pesan)
const ESPERA_GUARDAR = 900;

export const copia = (cosa) => JSON.parse(JSON.stringify(cosa));
export const redondo = (n) => Math.round(Number(n) || 0);

// El que se edita: { id, nombre, ancho, alto, capas, idLocke } o null
export let abierto = null;
export let elegidas = []; // ids
export let pieza = "";    // la clave de una pieza de la elegida (./piezas.js); "" es la capa entera
export let pasos = [];    // [{ nombre, estado }]: cómo quedó todo tras cada cambio
export let paso = 0;      // en cuál se está
export let guardado = ""; // "", "guardando", "guardado", "error"
export let conEjemplo = false;

const oyentes = new Set();
export function alCambiar(funcion) {
  oyentes.add(funcion);
  return () => oyentes.delete(funcion);
}
export function avisa(...cosas) {
  for (const funcion of oyentes) funcion(new Set(cosas));
}

// ---------- Abrir y cerrar ----------

let alGuardar = () => {};

export function abrir(overlay, { alGuardado = () => {} } = {}) {
  abierto = copia({ id: overlay.id, nombre: overlay.nombre || "", ancho: overlay.ancho || 1920, alto: overlay.alto || 1080, capas: overlay.capas || [], idLocke: overlay.idLocke || "" });
  abierto.capas = encajeAlDia(abierto.capas);
  // Las de hace tiempo pueden no traer id (o repetirlo): hace falta uno para cada una
  const vistos = new Set();
  for (const capa of abierto.capas) {
    if (!capa.id || vistos.has(capa.id)) capa.id = idNuevo();
    vistos.add(capa.id);
  }
  alGuardar = alGuardado;
  elegidas = [];
  pieza = "";
  pasos = [{ nombre: "Abrir", estado: instantanea() }];
  paso = 0;
  guardado = "";
  conEjemplo = false;
  olvidarDatos();
}

export function cerrar() {
  guardarPendiente();
  abierto = null;
  elegidas = [];
  pasos = [];
}

// ---------- Los datos con los que se ve ----------

export function datosParaVer(overlay, ejemplo = false) {
  const deEjemplo = datosDeEjemplo();
  if (ejemplo || !overlay.idLocke) return deEjemplo;
  const datos = datosDelLocke(overlay.idLocke);
  if (!datos) return deEjemplo;
  // Lo que el locke aún no tiene (sin partida vinculada, un juego sin medallas...), del ejemplo: para ver cómo queda
  const salida = { ...datos };
  for (const campo of ["equipo", "caidos", "medallas", "lideres", "jugadores"]) if (!(datos[campo] || []).length) salida[campo] = deEjemplo[campo];
  if (!(datos.caidos || []).length) salida.caidosTotal = datos.equipo.length ? 0 : deEjemplo.caidosTotal;
  if (!datos.proximoLider) Object.assign(salida, { proximoLider: deEjemplo.proximoLider, tope: datos.tope || deEjemplo.tope });
  for (const campo of ["entrenador", "locke", "juego"]) if (!datos[campo]) salida[campo] = deEjemplo[campo];
  return salida;
}

let datosVista = null;
export function datosActuales() {
  if (!datosVista && abierto) {
    datosVista = datosParaVer(abierto, conEjemplo);
    colocarImagenes();
  }
  return datosVista;
}

// Las imágenes separadas, colocadas para quien salga ahora en ellas (./piezas.js, imagenesAlDia)
const cargando = () => Boolean(abierto.idLocke) && !conEjemplo && !datosDelLocke(abierto.idLocke);
function colocarImagenes() {
  if (!abierto || !datosVista || cargando()) return;
  const antes = instantanea();
  abierto.capas = imagenesAlDia(abierto.capas, datosVista);
  apuntarParaQuien(abierto.capas, datosVista);
  // (no es un cambio que se pueda deshacer: el paso en el que se está ya es así)
  const ahora = instantanea();
  if (pasos[paso] && pasos[paso].estado === antes) pasos[paso].estado = ahora;
}
export function olvidarDatos() {
  datosVista = null;
}
export function verEjemplo(si) {
  conEjemplo = si;
  olvidarDatos();
  avisa("dibujo", "panel");
}

// ---------- Capas y selección ----------

export const capaDe = (id) => (abierto ? abierto.capas.find((capa) => capa.id === id) || null : null);
export const capasElegidas = () => (abierto ? abierto.capas.filter((capa) => elegidas.includes(capa.id)) : []);
export const capaElegida = () => (elegidas.length === 1 ? capaDe(elegidas[0]) : null);
export const delGrupo = (grupo) => abierto.capas.filter((capa) => capa.grupo === grupo);
export const sePuedeTocar = (capa) => !capa.oculta && !capa.bloqueada;

export function elegir(ids = []) {
  const lista = [...new Set(Array.isArray(ids) ? ids : [ids])].filter((id) => capaDe(id));
  if (lista.length === elegidas.length && lista.every((id) => elegidas.includes(id))) return;
  elegidas = lista;
  pieza = "";
  avisa("seleccion");
}

// Con una sola capa elegida se puede bajar a una de sus piezas: lo que se toque será solo de esa
export function lasPiezas() {
  const capa = capaElegida();
  return capa && capa.solo >= 0 ? [] : piezasDe(capa, datosActuales()); // (una ya separada es ella misma)
}
export const piezaElegida = () => (pieza && lasPiezas().find((una) => una.clave === pieza)) || null;
export function elegirPieza(clave = "") {
  if (clave === pieza) return;
  pieza = clave;
  avisa("pieza");
}

// Los cachos de una capa ya separada
const TROZOS = {
  caja: "Caja", borde: "Borde", relleno: "Caja", imagen: "Imagen", placa: "Detrás del texto", marca: "Marca", tipos: "Tipos", nivel: "Nivel", barra: "Barra", ultima: "La última medalla", sombra: "Sombra"
};

export function nombreDeCapa(capa) {
  if (capa.nombreCapa) return capa.nombreCapa;
  const definicion = TIPOS[capa.tipo];
  const base = definicion ? t(definicion.nombre) : capa.tipo;
  if (capa.trozo || capa.solo >= 0) {
    const deEquipo = capa.tipo === "pokemon";
    const [quien] = deEquipo || capa.solo >= 0 ? listaDe(deEquipo ? { tipo: "equipo", solo: capa.posicion || 0 } : capa, datosActuales()) : [];
    const cual = (deEquipo ? capa.posicion || 0 : capa.solo) + 1;
    const suyo = (quien && (quien.mote || quien.nombre || quien.especie)) || (capa.tipo === "medallas" ? t("Medalla {n}", { n: cual }) : `${deEquipo ? t("Pokémon") : base} ${cual}`);
    if (!capa.trozo) return suyo;
    return deEquipo || capa.solo >= 0 ? `${t(TROZOS[capa.trozo])} · ${suyo}` : t(TROZOS[capa.trozo]);
  }
  if (capa.tipo === "texto" && capa.texto) return rellenarTexto(capa.texto, datosActuales(), capa.de).replace(/\s+/g, " ").trim().slice(0, 60) || base;
  if (capa.tipo === "dato") return capa.titulo || base;
  if (capa.tipo === "pokemon") return `${t("Pokémon")} ${(capa.posicion || 0) + 1}`;
  if (capa.tipo === "forma" && FORMAS[capa.silueta] && !capa.adorno) return t(FORMAS[capa.silueta].nombre);
  if (capa.tipo === "pantalla" && capa.rol === "segunda") return t("Segunda pantalla");
  return base;
}

// El tema del overlay: el que llevan más capas (para vestir igual lo que se añada)
export function temaDelOverlay() {
  const cuenta = {};
  for (const capa of abierto.capas) if (capa.tema) cuenta[capa.tema] = (cuenta[capa.tema] || 0) + 1;
  return Object.keys(cuenta).sort((uno, otro) => cuenta[otro] - cuenta[uno])[0] || "basico";
}

export function caben(cuantas = 1) {
  if (abierto.capas.length + cuantas <= MAX_CAPAS) return true;
  avisar(t("Como mucho, {n} capas en cada overlay.", { n: MAX_CAPAS }));
  return false;
}

// ---------- Cambios e historial ----------

function instantanea() {
  return JSON.stringify({ ancho: abierto.ancho, alto: abierto.alto, capas: abierto.capas });
}

export const enVivo = () => avisa("dibujo");

// El cambio ya está hecho en «abierto»: se apunta el paso
export function apuntar(nombre, { panel = true } = {}) {
  if (datosVista && !cargando()) apuntarParaQuien(abierto.capas, datosVista);
  const estado = instantanea();
  const antes = pasos[paso];
  if (antes && antes.estado === estado) {
    avisa("dibujo");
    return false;
  }
  const mide = antes ? JSON.parse(antes.estado) : abierto;
  // Muchas flechas seguidas (o el mismo deslizador) son un solo paso
  const junta = antes && paso > 0 && antes.nombre === nombre && antes.junta && Date.now() - antes.cuando < 700;
  pasos = pasos.slice(0, junta ? paso : paso + 1);
  pasos.push({ nombre, estado, cuando: Date.now(), junta: nombre === "Mover" });
  let peso = pasos.reduce((suma, cada) => suma + cada.estado.length, 0);
  while (pasos.length > 2 && (pasos.length > MAX_PASOS || peso > MAX_MEMORIA)) peso -= pasos.shift().estado.length;
  paso = pasos.length - 1;
  programarGuardado();
  const cosas = ["dibujo", "capas", "historial"];
  if (panel) cosas.push("panel");
  if (mide.ancho !== abierto.ancho || mide.alto !== abierto.alto) cosas.push("tamano");
  avisa(...cosas);
  return true;
}

export function cambiar(nombre, hacer, opciones) {
  hacer();
  // Las elegidas que ya no estén
  const quedan = elegidas.filter((id) => capaDe(id));
  const sobran = quedan.length !== elegidas.length;
  elegidas = quedan;
  const hubo = apuntar(nombre, opciones);
  if (sobran) avisa("seleccion");
  return hubo;
}

export function irAPaso(cual) {
  if (cual < 0 || cual >= pasos.length || cual === paso) return;
  paso = cual;
  const estado = JSON.parse(pasos[cual].estado);
  const otroTamano = estado.ancho !== abierto.ancho || estado.alto !== abierto.alto;
  Object.assign(abierto, estado);
  colocarImagenes();
  elegidas = elegidas.filter((id) => capaDe(id));
  programarGuardado();
  avisa("dibujo", "capas", "panel", "seleccion", "historial", ...(otroTamano ? ["tamano"] : []));
}

// Dejarlo como estaba en el último paso (al cancelar un arrastre con Esc)
export function descartar() {
  Object.assign(abierto, JSON.parse(pasos[paso].estado));
  colocarImagenes();
  avisa("dibujo", "panel");
}

export const deshacer = () => irAPaso(paso - 1);
export const rehacer = () => irAPaso(paso + 1);

// ---------- Guardar (solo, al poco de cada cambio) ----------

let temporizador = null;

function ponerGuardado(como) {
  guardado = como;
  avisa("guardado");
}

export function programarGuardado() {
  ponerGuardado("guardando");
  clearTimeout(temporizador);
  temporizador = setTimeout(() => {
    temporizador = null;
    guardarYa();
  }, ESPERA_GUARDAR);
}

// Si quedaba algo por guardar, ya (al cerrar, al abrir la ventana de OBS)
export function guardarPendiente() {
  if (!temporizador) return Promise.resolve();
  clearTimeout(temporizador);
  temporizador = null;
  return guardarYa();
}

let avisado = false;
async function guardarYa() {
  if (!abierto) return;
  const { id } = abierto;
  const cambios = copia({ nombre: abierto.nombre, ancho: abierto.ancho, alto: abierto.alto, capas: abierto.capas });
  if (tamanoDe(cambios) > MAX_TAMANO) {
    ponerGuardado("error");
    if (!avisado) avisar(t("El overlay ocupa demasiado (sobre todo, por las imágenes). Quita alguna o usa imágenes más pequeñas."));
    avisado = true;
    return;
  }
  avisado = false;
  try {
    await guardarOverlay(id, cambios);
    alGuardar(id, cambios);
    if (abierto && abierto.id === id && !temporizador) ponerGuardado("guardado");
  } catch (error) {
    console.error(error);
    if (abierto && abierto.id === id) ponerGuardado("error");
  }
}

export const cabe = () => tamanoDe({ capas: abierto.capas }) <= MAX_TAMANO;
