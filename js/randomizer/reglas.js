// ---------- Normas del randomizer ----------
//
// Lo que se comparte en un locke: las normas, nunca la semilla ni la ROM. Cada jugador las
// aplica con su propia semilla y le sale una ROM distinta que sigue las mismas normas.
//
// Todo empieza «como en el juego»: lo que no se toca se queda como está. Modos de elegir
// Pokémon: «cualquiera» (sin límite) o «parecida» (de fuerza parecida: estadísticas base
// totales cerca de las del original).
//
//   localStorage «poketeams-randomizer-v1»: { reglas } (las tuyas, las de la sección)

import { leer, escribir } from "../comun/almacen.js";
import { t } from "../comun/idioma.js";

export const CLAVE_MIAS = "poketeams-randomizer-v1";
const VERSION = 3;

export const REGLAS_VACIAS = {
  version: VERSION,
  // todo: en Negro 2 / Blanco 2, los Pokémon, ataques y habilidades de la 6.ª a la 9.ª generación (./nuevos.js)
  nuevos: { todo: false, seguidor: false, tope: false, recordar: false },
  stats: { modo: "no", generacion: 0 },
  tipos: { modo: "no", familia: false },
  habilidades: { modo: "no", dos: false, familia: false, sinMalas: false },
  evoluciones: { modo: "no", dificiles: false, objetos: false, niveles: false },
  iniciales: { modo: "no", rivalInicial: true, elegidas: [0, 0, 0] },
  estaticos: { modo: "no", totems: "no", aliados: "no", aura: "no" },
  intercambios: { modo: "no", objetos: false, ivs: false },
  // azar: potencia, precisión y tipo de los ataques al azar (cada cosa, si está marcada)
  movimientos: { generacion: 0, azar: false, potencia: true, precision: true, tipo: true },
  // deSuTipo: más fácil que sean de sus tipos («tipo» %); si no, todos igual de probables. sinMalos: sin los
  // que no sirven en un locke (también en las MT y los tutores al azar)
  ataques: { modo: "no", deSuTipo: false, tipo: 50, inicio: 0, orden: false, sinMalos: false },
  // minimo: 0 (como en el juego), 1 (más fácil), 2 (mucho más fácil) o 3 (la máxima)
  captura: { minimo: 0 },
  entrenadores: {
    // extras y objetos: a quién, cualquiera de «lideres», «rivales» y «normales» (vacío: a nadie)
    // megas: el que lleva megapiedra, por otro que también megaevolucione (con la suya)
    modo: "no", sinLegendarios: true, lideresTipo: false, megas: false, extras: [], cuantos: 1, objetos: [], evolucionados: false,
    nivelEvolucionados: 40, nivel: 0, dobles: false, nombres: false
  },
  // pueblos: hierba en los pueblos que no tienen (DS, X/Y y ROZA; Sol/Luna no). unico: en Espada y Escudo, todos los
  // que se ven por el campo de una zona, la misma especie
  salvajes: { modo: "no", sinLegendarios: true, nivel: 0, objetos: false, pueblos: false, unico: false, variedad: false },
  // compat «aleatoria»: cada uno, cara o cruz (50 %); con deSuTipo, los de su tipo con «tipo» %
  mt: { ataques: false, compat: "no", deSuTipo: false, tipo: 90, mo: false },
  tutores: { ataques: false, compat: "no", deSuTipo: false, tipo: 90 },
  // mentas: objetos de otra generación que el juego no tiene (de momento, en Rojo Fuego / Verde Hoja, la 4.ª y la 5.ª generación)
  objetos: { suelo: false, sinMalos: false, tiendas: false, sinNormales: false, piedras: false, caramelos: false, precios: false, mentas: false },
  varios: { pokedex: false, texto: false, bolsa: false }
};

const QUIENES_ANTES = { lideres: ["lideres", "rivales"], normales: ["normales"], todos: ["lideres", "rivales", "normales"] };

// Unas normas que vienen de fuera (un locke, un código): lo que falte, como en las vacías; lo
// que se guardó con otra forma, pasado a la de ahora
export function completarReglas(reglas = {}) {
  const salida = { version: VERSION };
  for (const [apartado, valores] of Object.entries(REGLAS_VACIAS)) {
    if (apartado === "version") continue;
    const suyas = { ...((reglas && reglas[apartado]) || {}) };
    salida[apartado] = Object.fromEntries(Object.entries(valores).map(([k, v]) => [k, k in suyas ? suyas[k] : v]));
    // Antes: «las de los juegos de hoy» (sí o no) en vez de la generación
    if (suyas.moderna && !suyas.generacion) salida[apartado].generacion = 9;
  }
  // Antes, tipos «familia» o «cualquiera»: ahora aleatorio, y lo de la familia aparte
  if (salida.tipos.modo === "familia") Object.assign(salida.tipos, { modo: "azar", familia: true });
  if (salida.tipos.modo === "cualquiera") salida.tipos.modo = "azar";
  // Antes, «preferiblemente de su tipo» era otro modo de los ataques
  if (salida.ataques.modo === "tipo") Object.assign(salida.ataques, { modo: "azar", deSuTipo: true });
  // Antes, «piedras» en vez de «objetos» en las evoluciones
  if (reglas && reglas.evoluciones && reglas.evoluciones.piedras && !("objetos" in reglas.evoluciones)) salida.evoluciones.objetos = true;
  // Antes, extras y objetos eran una sola opción, y «líderes» llevaba también a los rivales
  for (const k of ["extras", "objetos"]) {
    const valor = salida.entrenadores[k];
    if (!Array.isArray(valor)) salida.entrenadores[k] = QUIENES_ANTES[valor] || [];
  }
  return salida;
}

// Randomizar los salvajes es randomizarlos todos: también los legendarios y los demás que están quietos en el mapa, los que
// te regalan, los huevos, los errantes, los tótems y sus aliados y los de los intercambios. Cada uno de estos puede llevar su
// modo; el que esté sin cambios, va como los salvajes. (Lo que se guarda y se comparte es lo elegido, sin esto)
export const CON_LOS_SALVAJES = [["estaticos", "modo"], ["estaticos", "totems"], ["estaticos", "aliados"], ["intercambios", "modo"]];
export const puedeIrConLosSalvajes = (reglas, apartado, clave) => reglas.salvajes.modo !== "no" && CON_LOS_SALVAJES.some(([a, k]) => a === apartado && k === clave);
export const vaConLosSalvajes = (reglas, apartado, clave) => puedeIrConLosSalvajes(reglas, apartado, clave) && reglas[apartado][clave] === "no";

export function conTodosLosSalvajes(reglas) {
  const r = completarReglas(reglas);
  for (const [apartado, clave] of CON_LOS_SALVAJES.filter(([a, k]) => vaConLosSalvajes(r, a, k))) {
    r[apartado][clave] = r.salvajes.modo;
    if (r.salvajes.sinLegendarios) (r[apartado].sinLegendariosEn ||= []).push(clave);
  }
  return r;
}

// ---------- El código para compartirlas ----------
//
// «NTL1-…»: solo lo que no está «sin cambios», en JSON y en base64 de direcciones (se pega en cualquier chat). Lo que
// llega de fuera se mira: cada cosa, de la clase que toca, y lo que no se conozca, fuera.

const PREFIJO_CODIGO = "NTL1-";
const QUIENES = ["lideres", "rivales", "normales"];

export function codigoDeNormas(reglas) {
  const r = completarReglas(reglas);
  const cambios = {};
  for (const [apartado, valores] of Object.entries(REGLAS_VACIAS)) {
    if (apartado === "version") continue;
    for (const k of Object.keys(valores)) {
      if (JSON.stringify(r[apartado][k]) !== JSON.stringify(valores[k])) (cambios[apartado] ||= {})[k] = r[apartado][k];
    }
  }
  return PREFIJO_CODIGO + btoa(JSON.stringify(cambios)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

const valeEnCodigo = (valor, deSerie) => {
  if (Array.isArray(deSerie)) {
    if (!Array.isArray(valor)) return false;
    return typeof deSerie[0] === "number"
      ? valor.length === deSerie.length && valor.every((n) => Number.isInteger(n) && n >= 0 && n <= 2000)
      : valor.length <= QUIENES.length && valor.every((quien) => QUIENES.includes(quien));
  }
  if (typeof valor !== typeof deSerie) return false;
  if (typeof valor === "string") return /^[a-z-]{2,20}$/.test(valor);
  return typeof valor !== "number" || (Number.isFinite(valor) && valor >= 0 && valor <= 1000);
};

// Las normas de un código (aunque venga con más texto alrededor), o null si no lo es
export function normasDeCodigo(texto) {
  const [, cuerpo] = new RegExp(`${PREFIJO_CODIGO}([\\w-]+)`).exec(String(texto || "").replace(/\s+/g, "")) || [];
  if (!cuerpo) return null;
  let cambios;
  try {
    cambios = JSON.parse(atob(cuerpo.replace(/-/g, "+").replace(/_/g, "/")));
  } catch (error) {
    return null;
  }
  if (!cambios || typeof cambios !== "object") return null;
  const limpias = {};
  for (const [apartado, valores] of Object.entries(REGLAS_VACIAS)) {
    const suyas = Object.hasOwn(cambios, apartado) ? cambios[apartado] : null;
    if (apartado === "version" || !suyas || typeof suyas !== "object") continue;
    limpias[apartado] = Object.fromEntries(Object.keys(valores).filter((k) => Object.hasOwn(suyas, k) && valeEnCodigo(suyas[k], valores[k])).map((k) => [k, suyas[k]]));
  }
  return completarReglas(limpias);
}

// Lo de la ROM de un locke se sabe por sus normas. Si no tiene (se randomizó aparte, en «Randomizer» o en «Jugar»), por la
// partida que tiene vinculada y por la última ROM que se randomizó de ese juego.
// (Las mismas claves que js/partida/partidas.js y js/comun/selector-juego.js)
const CLAVE_PARTIDAS = "poketeams-partidas-v1";
const CLAVE_HIERBA_RUTAS = "poketeams-rutas-hierba-v1";
const partidaVinculada = (locke) => (leer(CLAVE_PARTIDAS, {}) || {})[locke.id] || {};

// Al randomizar una ROM fuera de un locke: si lleva o no la hierba en los pueblos
export function apuntarHierbaDeMiRom(idJuego, reglas) {
  const juegos = leer(CLAVE_HIERBA_RUTAS, {}) || {};
  const conHierba = Boolean(completarReglas(reglas).salvajes.pueblos);
  if (Boolean((juegos.deMiRom || {})[idJuego]) === conHierba) return;
  escribir(CLAVE_HIERBA_RUTAS, { ...juegos, deMiRom: { ...juegos.deMiRom, [idJuego]: conHierba } });
}

// ¿Hay hierba en los pueblos en la ROM de este locke? (entonces esos pueblos salen en Rutas)
export function hierbaEnPueblos(locke) {
  if (!locke) return false;
  if (locke.randomizer && completarReglas(locke.randomizer.reglas).salvajes.pueblos) return true;
  if (partidaVinculada(locke).hierba) return true; // ya se ha capturado alguno en uno de ellos
  return !locke.randomizer && Boolean(((leer(CLAVE_HIERBA_RUTAS, {}) || {}).deMiRom || {})[locke.juego]);
}

// ¿La ROM de este locke (de Negro 2 / Blanco 2) lleva los Pokémon de las demás generaciones? Entonces los datos (qué Pokémon,
// ataques y objetos hay, y cómo es la partida) son los de Boundless Black 2, y la aventura, la de su juego
export function conMasGeneraciones(locke) {
  if (!locke || locke.juego !== "b2w2") return false;
  return Boolean(locke.randomizer && completarReglas(locke.randomizer.reglas).nuevos.todo) || partidaVinculada(locke).juego === "boundless";
}
// Con qué nombre se recuerdan las evoluciones de una ROM así, randomizada fuera de un locke (../comun/randomizados.js)
export const DE_LA_MEZCLA = "b2w2+9";
export const juegoDeDatos = (locke) => (conMasGeneraciones(locke) ? "boundless" : (locke && locke.juego) || "");

// ¿Hay algo distinto de «como en el juego»?
export function hayAlgo(reglas) {
  return JSON.stringify(completarReglas(reglas)) !== JSON.stringify(REGLAS_VACIAS);
}

// Qué apartados cambian, en palabras: «estadísticas, tipos, entrenadores»
const NOMBRES_APARTADOS = {
  nuevos: "más generaciones",
  stats: "estadísticas", tipos: "tipos", habilidades: "habilidades", evoluciones: "evoluciones", iniciales: "iniciales",
  estaticos: "estáticos", intercambios: "intercambios", movimientos: "datos de los ataques", ataques: "ataques que aprenden", captura: "captura",
  entrenadores: "entrenadores", salvajes: "salvajes", mt: "MT", tutores: "tutores", objetos: "objetos", varios: "varios"
};

export function resumenNormas(reglas) {
  const r = conTodosLosSalvajes(reglas);
  return Object.entries(NOMBRES_APARTADOS)
    .filter(([apartado]) => JSON.stringify(r[apartado]) !== JSON.stringify(REGLAS_VACIAS[apartado]))
    .map(([, nombre]) => t(nombre))
    .join(", ");
}

// ---------- Normas guardadas con nombre ----------
//
//   localStorage «poketeams-randomizer-guardadas-v1»: [{ id, nombre, reglas }]
// Se eligen en la sección «Randomizer» (y lo que se cambia se guarda en ellas) y al crear un locke.

export const CLAVE_GUARDADAS = "poketeams-randomizer-guardadas-v1";

export function normasGuardadas() {
  const lista = leer(CLAVE_GUARDADAS, []);
  return Array.isArray(lista) ? lista.filter((n) => n && n.id && n.nombre) : [];
}

export function guardarNormas(nombre, reglas, id = null) {
  const lista = normasGuardadas();
  const actual = id && lista.find((n) => n.id === id);
  const copia = JSON.parse(JSON.stringify(completarReglas(reglas)));
  if (actual) {
    actual.reglas = copia;
    if (nombre) actual.nombre = nombre;
  } else {
    id = `n${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
    lista.push({ id, nombre, reglas: copia });
  }
  escribir(CLAVE_GUARDADAS, lista);
  return id;
}

export function borrarNormas(id) {
  escribir(CLAVE_GUARDADAS, normasGuardadas().filter((n) => n.id !== id));
}

// Las tuyas (las de la sección «Randomizer»), o null si nunca las has tocado
export function misReglas() {
  const guardadas = leer(CLAVE_MIAS, null);
  return guardadas && guardadas.reglas && guardadas.reglas.version === VERSION ? completarReglas(guardadas.reglas) : null;
}
