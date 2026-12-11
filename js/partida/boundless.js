// ---------- Pokémon Boundless Black 2 (ROM hack de Negro 2): lo que cambia en su partida ----------
//
// La partida (1 MB) es la de Negro 2 con estos cambios (del fork de PKHeX github.com/Volcano08/Boundless-Black-2-PKHeX,
// solo como documentación del formato):
//   · 40 cajas: las 24 de siempre y 16 más desde 0x25F00 (sus nombres, en 0x35F00).
//   · La tabla que repite los CRC pasa a 0x36200 y lleva 90 bloques (los 73 de Negro 2, las 16 cajas nuevas y sus nombres).
//   · Toda la partida está dos veces: en 0 y en 0xC5000 (BackupOffset), iguales.
//   · Un módulo aparte (su Pokédex de más de 649, «B2DEXEXT», en 0x80000 o en 0xA0000) lleva el SHA-256 de la partida:
//     si no cuadra, el juego la borra por dañada. Al cambiar algo hay que rehacerlo (revincularModulo).
//   · Los Pokémon: el número de especie del hack (del 650 en adelante, en otro orden), sus objetos (otros números
//     desde el 639) y la habilidad con 16 bits (byte alto en 0x43, con la marca «B2» 1 en 0x44).
//
// Para la web, los Pokémon descifrados se pasan a «números de la web» (crudoAWeb: nº Nacional, objeto como OBJETOS_EN,
// habilidad de la web) y al escribir, de vuelta (crudoAJuego). Las tablas salen de la ROM con
// herramientas/generar-boundless.mjs (datos/partida-boundless.json): antes de leer, await prepararBoundless().

import { experienciaPara } from "./convertir.js";

export const TAM_BOUNDLESS = 0x100000;
export const COPIA_BOUNDLESS = 0xc5000;
export const LARGO_COPIA_BOUNDLESS = 0x362c4;
export const TABLA_BOUNDLESS = 0x36200;
const LARGO_TABLA = 90 * 2;
export const CAJAS_EXTRA = 0x25f00;
export const NOMBRES_EXTRA = 0x35f00;
const LARGO_NOMBRES_EXTRA = 0x290;

export const PRIMER_OBJETO_PROPIO = 40000;
export const PRIMERA_HABILIDAD_PROPIA = 31000;
const ESPECIE_DESCONOCIDA = 0x8000;
const MARCA_HABILIDAD = 0x01413242; // «B2» y 1, en 0x44

// Los 73 bloques de Negro 2 [inicio, largo] (PKHeX, SaveBlockAccessor5B2W2): para el SHA-256 del módulo
const BLOQUES_B2W2 = [
  [0x0, 0x3e0], ...Array.from({ length: 24 }, (_, c) => [0x400 + c * 0x1000, 0xff0]),
  [0x18400, 0x9ec], [0x18e00, 0x534], [0x19400, 0xb0], [0x19500, 0xa8], [0x19600, 0x1338], [0x1aa00, 0x7c4],
  [0x1b200, 0xd54], [0x1c000, 0x94], [0x1c100, 0x658], [0x1c800, 0xa94], [0x1d300, 0x1ac], [0x1d500, 0x3ec],
  [0x1d900, 0x5c], [0x1da00, 0x1e0], [0x1dc00, 0xa8], [0x1dd00, 0x460], [0x1e200, 0x1400], [0x1f700, 0x2a4],
  [0x1fa00, 0xe0], [0x1fb00, 0x34c], [0x1ff00, 0x4e0], [0x20400, 0xf8], [0x20500, 0x2fc], [0x20800, 0x94],
  [0x20900, 0x35c], [0x20d00, 0x1d4], [0x20f00, 0x1e0], [0x21100, 0xf0], [0x21200, 0x1b4], [0x21400, 0x4dc],
  [0x21900, 0x34], [0x21a00, 0x3c], [0x21b00, 0x1ac], [0x21d00, 0xb90], [0x22900, 0xac], [0x22a00, 0x850],
  [0x23300, 0x284], [0x23600, 0x10], [0x23700, 0xa8], [0x23800, 0x16c], [0x23a00, 0x80], [0x23b00, 0xfc],
  [0x23c00, 0x16a8], [0x25300, 0x498], [0x25800, 0x60], [0x25900, 0xfc], [0x25a00, 0x3e4], [0x25e00, 0xf0]
];
// Los 90 que van en su tabla de CRC (en este orden) y en el SHA-256
export const BLOQUES_BOUNDLESS = [
  ...BLOQUES_B2W2,
  ...Array.from({ length: 16 }, (_, c) => [CAJAS_EXTRA + c * 0x1000, 0xff0]),
  [NOMBRES_EXTRA, LARGO_NOMBRES_EXTRA]
];

const u16 = (b, i) => b[i] | (b[i + 1] << 8);
const u32 = (b, i) => (b[i] | (b[i + 1] << 8) | (b[i + 2] << 16) | (b[i + 3] << 24)) >>> 0;

// ---------- La partida ----------

// La tabla de CRC: { inicio, datos, crc } (su propio CRC, 0xE bytes detrás)
export const TABLA_CRC_BOUNDLESS = { inicio: TABLA_BOUNDLESS, datos: LARGO_TABLA, crc: TABLA_BOUNDLESS + LARGO_TABLA + 0xe };

// Cada bloque con su CRC detrás y repetido en la tabla (para ./nds.js: { nombre, inicio, datos, crc, entrada })
export function bloquesBoundless() {
  const nombres = ["nombres", ...Array.from({ length: 24 }, (_, c) => `caja${c}`), "bolsa", "equipo"];
  return BLOQUES_BOUNDLESS.map(([inicio, datos], i) => ({
    nombre: nombres[i] || (i >= 73 && i < 89 ? `caja${i - 73 + 24}` : `bloque${i}`),
    inicio, datos, crc: inicio + datos + 2, entrada: TABLA_BOUNDLESS + i * 2
  }));
}

// ---------- SHA-256 (sin esperar: el editor escribe de un tirón) ----------

const K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01,
  0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc,
  0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147,
  0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116, 0x1e376c08,
  0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208,
  0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
]);

// SHA-256 de varios trozos seguidos (Uint8Array), sin juntarlos
export function sha256(trozos) {
  const h = new Uint32Array([0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]);
  const w = new Uint32Array(64);
  const bloque = new Uint8Array(64);
  let lleno = 0;
  let total = 0;
  const rot = (x, n) => (x >>> n) | (x << (32 - n));
  const procesar = () => {
    for (let i = 0; i < 16; i++) w[i] = (bloque[i * 4] << 24) | (bloque[i * 4 + 1] << 16) | (bloque[i * 4 + 2] << 8) | bloque[i * 4 + 3];
    for (let i = 16; i < 64; i++) {
      const s0 = rot(w[i - 15], 7) ^ rot(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rot(w[i - 2], 17) ^ rot(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0;
    }
    let [a, b, c, d, e, f, g, k] = h;
    for (let i = 0; i < 64; i++) {
      const t1 = (k + (rot(e, 6) ^ rot(e, 11) ^ rot(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + w[i]) | 0;
      const t2 = ((rot(a, 2) ^ rot(a, 13) ^ rot(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
      k = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
    }
    [a, b, c, d, e, f, g, k].forEach((v, i) => (h[i] = (h[i] + v) | 0));
    lleno = 0;
  };
  const meter = (datos) => {
    for (let i = 0; i < datos.length; i++) {
      bloque[lleno++] = datos[i];
      if (lleno === 64) procesar();
    }
  };
  for (const trozo of trozos) {
    meter(trozo);
    total += trozo.length;
  }
  const bits = total * 8;
  meter([0x80]);
  while (lleno !== 56) meter([0]);
  const largo = new Uint8Array(8);
  for (let i = 0; i < 8; i++) largo[7 - i] = Math.floor(bits / 2 ** (8 * i)) & 0xff;
  meter(largo);
  const salida = new Uint8Array(32);
  h.forEach((v, i) => salida.set([v >>> 24, (v >>> 16) & 0xff, (v >>> 8) & 0xff, v & 0xff], i * 4));
  return salida;
}

// ---------- El módulo atado a la partida (B2DEXEXT) ----------

const MODULOS = [0x80000, 0xa0000];
const CABECERA = 0x80;
const SECUENCIA = 0x14;
const VINCULO = 0x34; // SHA-256 de la partida
const HUELLA = 0x54; // SHA-256 de la cabecera (con esto a ceros) y lo de dentro
const MAX_LARGO = 0x20000 - 0x10 - CABECERA;
const MAGIA = [...new TextEncoder().encode("B2DEXEXT")];
const PREFIJO = new TextEncoder().encode("B2DEX-native-v2\0");

function esModulo(b, o) {
  if (o + CABECERA > b.length || MAGIA.some((c, i) => b[o + i] !== c)) return false;
  return u16(b, o + 8) === 1 && u16(b, o + 0xa) === CABECERA && u32(b, o + 0xc) <= MAX_LARGO;
}

// SHA-256 de lo que el juego mira de la partida: el prefijo y, por cada uno de los 90 bloques, su número, su largo y
// sus datos; al final, la tabla de CRC con su pie
export function vinculoDe(b) {
  const trozos = [PREFIJO];
  BLOQUES_BOUNDLESS.forEach(([inicio, largo], i) => {
    const cabeza = new Uint8Array(8);
    new DataView(cabeza.buffer).setUint32(0, i, true);
    new DataView(cabeza.buffer).setUint32(4, largo, true);
    trozos.push(cabeza, b.subarray(inicio, inicio + largo));
  });
  trozos.push(b.subarray(TABLA_BOUNDLESS, TABLA_BOUNDLESS + LARGO_TABLA + 0x10));
  return sha256(trozos);
}

function huellaDe(b, o) {
  const cabecera = b.slice(o, o + CABECERA);
  cabecera.fill(0, HUELLA, HUELLA + 32);
  return sha256([cabecera, b.subarray(o + CABECERA, o + CABECERA + u32(b, o + 0xc))]);
}

const iguales = (b, o, digest) => digest.every((x, i) => b[o + i] === x);

// La copia del módulo que va con la partida: la que tiene su SHA-256 o, si ninguna, la más nueva. -1 si no hay.
export function moduloActivo(b) {
  const vinculo = vinculoDe(b);
  let mejor = -1;
  let secuencia = 0;
  for (const o of MODULOS) {
    if (!esModulo(b, o)) continue;
    if (iguales(b, o + VINCULO, vinculo)) return o;
    if (mejor < 0 || u32(b, o + SECUENCIA) > secuencia) {
      mejor = o;
      secuencia = u32(b, o + SECUENCIA);
    }
  }
  return mejor;
}

export function vinculoBien(b) {
  const o = moduloActivo(b);
  return o >= 0 && iguales(b, o + VINCULO, vinculoDe(b)) && iguales(b, o + HUELLA, huellaDe(b, o));
}

// Tras cambiar la partida (con sus CRC ya bien): el módulo, atado a lo nuevo. moduloAntes: el de antes de tocar
// nada (moduloActivo de la original). Devuelve los trozos cambiados.
export function revincularModulo(b, moduloAntes) {
  if (moduloAntes < 0) throw new Error("La partida no tiene el módulo de Boundless.");
  b.set(vinculoDe(b), moduloAntes + VINCULO);
  b.set(huellaDe(b, moduloAntes), moduloAntes + HUELLA);
  return [{ inicio: moduloAntes + VINCULO, fin: moduloAntes + VINCULO + 32 }, { inicio: moduloAntes + HUELLA, fin: moduloAntes + HUELLA + 32 }];
}

// La copia de seguridad, igual que la principal. Devuelve el trozo cambiado.
export function copiarALaCopiaBoundless(b) {
  b.copyWithin(COPIA_BOUNDLESS, 0, LARGO_COPIA_BOUNDLESS);
  return { inicio: COPIA_BOUNDLESS, fin: COPIA_BOUNDLESS + LARGO_COPIA_BOUNDLESS };
}

// ---------- Tablas (datos/partida-boundless.json) ----------

const URL_DATOS = new URL("../../datos/partida-boundless.json", import.meta.url);
const URL_APRENDE = new URL("../../datos/partida-boundless-aprende.json", import.meta.url);
let tablas = null;
let promesa = null;

export function prepararBoundless() {
  if (!promesa) {
    promesa = (async () => {
      const respuesta = await fetch(URL_DATOS);
      if (!respuesta.ok) throw new Error("No se han podido cargar los datos de Boundless Black 2.");
      const t = await respuesta.json();
      t.crudoDe = new Map();
      t.especies.forEach((nacional, crudo) => nacional && t.crudoDe.set(nacional, crudo));
      t.objetoDe = new Map();
      t.objetos.forEach((web, crudo) => web && t.objetoDe.set(web, crudo));
      t.propios = new Map(t.objetosPropios.map((o) => [o.id, o]));
      tablas = t;
      // Sin los nombres de la web (sin conexión), se lee igual: esas habilidades salen con su número
      await anadirHabilidadesPropias(t.habilidadesPropias).catch(() => {});
    })();
    promesa.catch(() => (promesa = null));
  }
  return promesa;
}

export function boundlessPreparado() {
  return Boolean(tablas);
}

function t() {
  if (!tablas) throw new Error("Faltan los datos de Boundless Black 2.");
  return tablas;
}

// Sus habilidades propias (Dosel, Núcleo Fundido...), en la lista de nombres de la web (como las de Añil:
// js/comun/propios.js), para que se vean y se puedan elegir
async function anadirHabilidadesPropias(lista) {
  const { cargarDatos } = await import("../comun/datos.js");
  const datos = await cargarDatos();
  const { quitarAcentos } = await import("../comun/utilidades.js");
  const ya = new Set(datos.habilidades.map((h) => h.id));
  for (const h of lista) {
    if (!ya.has(h.id)) datos.habilidades.push({ ...h, en: h.es, propio: "boundless", buscar: quitarAcentos(h.es) });
  }
}

// ---------- Números del juego <-> de la web ----------

export const especieWeb = (crudo) => (crudo ? t().especies[crudo] || ESPECIE_DESCONOCIDA | crudo : 0);
export const especieJuego = (web) => (web ? (web & ESPECIE_DESCONOCIDA ? web & 0x7fff : t().crudoDe.get(web) || 0) : 0);
export const objetoWeb = (crudo) => (crudo ? t().objetos[crudo] || PRIMER_OBJETO_PROPIO + crudo : 0);
export function objetoJuego(web) {
  if (!web) return 0;
  const crudo = t().objetoDe.get(web);
  if (crudo) return crudo;
  return web >= PRIMER_OBJETO_PROPIO && web < PRIMER_OBJETO_PROPIO + 0x10000 ? web - PRIMER_OBJETO_PROPIO : 0;
}
// Hasta la 314, los mismos números que los juegos; las suyas (400-413), desde PRIMERA_HABILIDAD_PROPIA
const ULTIMA_HABILIDAD_OFICIAL = 314;
export const habilidadWeb = (crudo) => (crudo > ULTIMA_HABILIDAD_OFICIAL ? PRIMERA_HABILIDAD_PROPIA + crudo : crudo);
export const habilidadJuego = (web) => (web > PRIMERA_HABILIDAD_PROPIA ? web - PRIMERA_HABILIDAD_PROPIA : web);

// La habilidad de un Pokémon de 5.ª gen descifrado (con la de 16 bits de Boundless, si lleva la marca)
export function leerHabilidad5(d) {
  return u32(d, 0x44) === MARCA_HABILIDAD ? d[0x15] | (d[0x43] << 8) : d[0x15];
}
export function ponerHabilidad5(d, id) {
  d[0x15] = id & 0xff;
  if (id > 0xff) {
    d[0x43] = id >> 8;
    d.set([0x42, 0x32, 0x41, 0x01], 0x44);
  } else if (u32(d, 0x44) === MARCA_HABILIDAD) {
    d[0x43] = 0;
    d.fill(0, 0x44, 0x48);
  }
}

const poner16 = (d, i, v) => {
  d[i] = v & 0xff;
  d[i + 1] = (v >> 8) & 0xff;
};

// Un Pokémon descifrado (Uint8Array), del juego a la web y al revés (en el sitio; la suma queda para quien cifre)
export function crudoAWeb(d) {
  poner16(d, 0x08, especieWeb(u16(d, 0x08)));
  poner16(d, 0x0a, objetoWeb(u16(d, 0x0a)));
  ponerHabilidad5(d, habilidadWeb(leerHabilidad5(d)));
  return d;
}
export function crudoAJuego(d) {
  poner16(d, 0x08, especieJuego(u16(d, 0x08)));
  poner16(d, 0x0a, objetoJuego(u16(d, 0x0a)));
  ponerHabilidad5(d, habilidadJuego(leerHabilidad5(d)));
  return d;
}

// ---------- Lo que pide el editor (como los demás fangames: js/versus/editor-comun.js) ----------

export const LUGAR_INTERCAMBIO_BOUNDLESS = 30003;
const BOLSILLOS = ["objetos", "medicinas", "mt", "bayas", "clave"];

export function lugarBoundless(numero) {
  return t().lugares[numero] || "";
}

// Los lugares que se pueden elegir, sin repetir nombre
export function lugaresBoundless() {
  const vistos = new Set();
  const lista = [];
  t().lugares.forEach((es, id) => {
    if (!id || !es || vistos.has(es)) return;
    vistos.add(es);
    lista.push({ id, es });
  });
  return lista;
}

export function existeEnBoundless(tipo, id) {
  if (tipo === "ataques") return Boolean(t().ataques[id]);
  if (tipo === "objetos") return t().objetoDe.has(id);
  return true;
}

export function bolsilloBoundless(objetoWebId) {
  return BOLSILLOS[t().bolsillos[objetoJuego(objetoWebId)]] || "";
}

// Los objetos que solo tiene el hack (megapiedras nuevas, MT101...): [{ id, es }]
export function objetosPropiosBoundless() {
  return t().objetosPropios;
}

export function nombreObjetoPropio(id) {
  return (t().propios.get(id) || {}).es || "";
}

// [{ id, num: 1 | 2 | 4 (oculta) }]
export function habilidadesBoundless(especie) {
  const fila = t().datos[especie];
  if (!fila) return [];
  const [h1, h2, oculta] = fila[5];
  return [[h1, 1], [h2 !== h1 ? h2 : 0, 2], [oculta, 4]].filter(([id]) => id).map(([id, num]) => ({ id, num }));
}

// Lo de su ROM: { generoRatio, felicidad, ciclos, ritmo, bases } (o null)
export function especieBoundless(especie) {
  const fila = t().datos[especie];
  if (!fila) return null;
  const [generoRatio, felicidad, ciclos, ritmo, bases] = fila;
  return { generoRatio, felicidad, ciclos, ritmo, bases };
}

// El nivel por la experiencia, con el ritmo de crecimiento de su ROM
export function nivelBoundless(especie, experiencia) {
  const ritmo = (especieBoundless(especie) || {}).ritmo || 2;
  let nivel = 1;
  while (nivel < 100 && experienciaPara(ritmo, nivel + 1) <= experiencia) nivel++;
  return nivel;
}

export function ppBoundless(ataque) {
  return t().ataques[ataque] || 0;
}

let aprende = null;
// Los ataques que aprende por nivel en Boundless: [{ id, nivel }]
export async function aprendeBoundless(especie) {
  if (!aprende) {
    aprende = fetch(URL_APRENDE).then((r) => (r.ok ? r.json() : {})).catch(() => ({}));
  }
  return ((await aprende)[especie] || []).map(([id, nivel]) => ({ id, nivel }));
}
