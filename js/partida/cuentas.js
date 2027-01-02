// ---------- Lo que cuenta el propio juego ----------
//
// Los juegos llevan la cuenta de casi todo: cuánto se ha jugado, las veces que se ha guardado, los combates, las capturas…
// Aquí se leen, para vigilar las partidas del locke de la semana (./vigilante.js). Un editor de partidas puede poner una
// medalla, pero casi nunca cambia también esto.
//
//   cuentasDe(bytes) -> { cuentas, sellos }, o null si la partida está a medias (el emulador estaba guardando)
//     cuentas  { guardados, tiempo (segundos), combates, entrenadores, capturas, debilitados (los propios) }; null lo que no
//              se sepa: Rojo Fuego no cuenta los debilitados, en Diamante / Perla y Alola falta alguno, y en los demás
//              juegos (Switch y fangames), todo
//     sellos   de cada parte de la partida que el juego guarda de una vez, «guardados:resumen»: con los mismos guardados y
//              otro resumen, la ha cambiado otro programa
//
// Las posiciones, de PKHeX y de las decompilaciones de pret, comprobadas con partidas reales de Rojo Fuego, Verde Hoja,
// Platino, HeartGold, Negro 2 y Boundless Black 2. Las de Kalos, Hoenn y Alola no se han podido comprobar: si un número no es
// creíble, no se usa ninguno.

import { bloques, esPartida3DS, JUEGOS as JUEGOS_3DS } from "./tresds.js";
import { checksumsBien } from "./escribir3ds.js";
import { crc16, mapaDS, sinPie } from "./nds.js";
import { esPartidaGBA, mapaGBA } from "./gba.js";

const u16 = (b, i) => b[i] | (b[i + 1] << 8);
const u32 = (b, i) => (b[i] | (b[i + 1] << 8) | (b[i + 2] << 16) | (b[i + 3] << 24)) >>> 0;
const segundos = (b, i) => (b[i + 2] < 60 && b[i + 3] < 60 ? u16(b, i) * 3600 + b[i + 2] * 60 + b[i + 3] : null);

// Un resumen corto de unos bytes: si cambia uno solo, sale otro
function sello(guardados, ...trozos) {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (const trozo of trozos) {
    for (let i = 0; i < trozo.length; i++) {
      h1 = Math.imul(h1 ^ trozo[i], 2654435761);
      h2 = Math.imul(h2 ^ trozo[i], 1597334677);
      h1 ^= h1 >>> 15;
      h2 ^= h2 >>> 13;
    }
  }
  return `${guardados}:${(h1 >>> 0).toString(36)}${(h2 >>> 0).toString(36)}`;
}

// En DS, las cuentas van cifradas con el mismo generador que los Pokémon
function descifrada(bytes, semilla) {
  const salida = bytes.slice();
  let s = semilla;
  for (let i = 0; i + 1 < salida.length; i += 2) {
    s = (Math.imul(s, 0x41c64e6d) + 0x6073) >>> 0;
    salida[i] ^= (s >>> 16) & 0xff;
    salida[i + 1] ^= s >>> 24;
  }
  return salida;
}

// ---------- Rojo Fuego / Verde Hoja ----------

function gen3(bytes) {
  const { pequeno, grande, cajas, contador } = mapaGBA(bytes);
  const cuenta = (i) => (u32(grande, 0x1200 + i * 4) ^ u32(pequeno, 0xf20)) >>> 0;
  return {
    cuentas: {
      guardados: contador, tiempo: segundos(pequeno, 0x0e), combates: cuenta(7), entrenadores: cuenta(9), capturas: cuenta(11), debilitados: null
    },
    sellos: [sello(contador, pequeno, grande, cajas)]
  };
}

// ---------- DS ----------

// Gen 4, dentro del bloque general: dónde empiezan, cuántas hay de 4 bytes (las demás, de 2), desde qué byte van cifradas y
// el número de cada una. Las de Diamante / Perla no se han podido comprobar
const GEN4 = {
  platino: { inicio: 0x61b0, grandes: 71, cifrado: 4, combates: [7, 8], entrenadores: 8, capturas: 9, debilitados: 96 },
  hgss: { inicio: 0x4b3c, grandes: 72, cifrado: 8, combates: [8, 9], entrenadores: 9, capturas: 10, debilitados: 97 }
};

function gen4(b, mapa) {
  const [general, cajas] = mapa.bloques;
  const d = mapa.datos;
  const cuentas = {
    guardados: general.contador, tiempo: segundos(b, mapa.general + d.nombre + 0x22), combates: null, entrenadores: null, capturas: null, debilitados: null
  };
  const donde = GEN4[mapa.id];
  if (donde) {
    const largo = donde.grandes * 4 + 77 * 2 + 6;
    const crudas = b.subarray(mapa.general + donde.inicio, mapa.general + donde.inicio + largo);
    const semilla = u32(crudas, largo - 4);
    const claras = descifrada(crudas.subarray(donde.cifrado, largo - 4), semilla);
    // (la semilla lleva la suma de todos sus bytes: si no cuadra, no se usan)
    if ((claras.reduce((suma, byte) => suma + byte, 0) & 0xffff) === (semilla & 0xffff)) {
      const cuenta = (i) => i < donde.grandes ? u32(claras, i * 4 - donde.cifrado) : u16(claras, donde.grandes * 4 + (i - donde.grandes) * 2 - donde.cifrado);
      Object.assign(cuentas, {
        combates: cuenta(donde.combates[0]) + cuenta(donde.combates[1]), entrenadores: cuenta(donde.entrenadores),
        capturas: cuenta(donde.capturas), debilitados: cuenta(donde.debilitados)
      });
    }
  }
  return {
    cuentas,
    sellos: [general, cajas].map((bloque) => sello(bloque.contador, b.subarray(bloque.inicio, bloque.inicio + bloque.datos)))
  };
}

// Gen 5: el entrenador (con el tiempo) y sus cuentas van cada uno en su bloque, el 27 y el 38
const ENTRENADOR = { inicio: 0x19400, bw: 0x68, b2w2: 0xb0, n: 27 };
const CUENTAS = { inicio: 0x1da00, largo: 0x1e0, n: 38 };

function gen5(b, mapa) {
  // Entera solo si cada bloque cuadra con la tabla que los resume todos: el juego la escribe a la vez
  const { tabla } = mapa;
  const inicioTabla = tabla.inicio;
  const suyo = (inicio, datos, n) => crc16(b, inicio, datos) === u16(b, inicioTabla + n * 2);
  if (crc16(b, inicioTabla, tabla.datos) !== u16(b, tabla.crc)) return null;
  if (!suyo(CUENTAS.inicio, CUENTAS.largo, CUENTAS.n) || !suyo(ENTRENADOR.inicio, mapa.id === "bw" ? ENTRENADOR.bw : ENTRENADOR.b2w2, ENTRENADOR.n)) return null;
  if (mapa.bloques.some((bloque) => crc16(b, bloque.inicio, bloque.datos) !== u16(b, bloque.entrada))) return null;

  const d = descifrada(b.subarray(CUENTAS.inicio + 4, CUENTAS.inicio + 0x1dc), u32(b, CUENTAS.inicio + 0x1dc));
  const cuenta = (i) => u32(d, i * 4);
  return {
    cuentas: {
      guardados: cuenta(0), tiempo: segundos(b, 0x19424), combates: cuenta(3), entrenadores: cuenta(5), capturas: cuenta(6),
      debilitados: u16(d, 68 * 4 + (77 - 68) * 2)
    },
    sellos: [sello(cuenta(0), b.subarray(inicioTabla, inicioTabla + tabla.datos))]
  };
}

// ---------- 3DS ----------

// El bloque del tiempo y el de las cuentas, y el número de cada una (las primeras 100, de 4 bytes; las demás, de 2). En Alola
// las «medallas» son las pruebas, que no siempre son contra un entrenador
const GEN6 = { tiempo: 6, bloque: 44, guardados: 1, combates: 4, entrenadores: 6, capturas: 7, debilitados: 105 };
const GEN7 = { tiempo: 16, bloque: 28, guardados: 1, combates: 3, entrenadores: null, capturas: 6, debilitados: null };

function en3DS(bytes) {
  if (!checksumsBien(bytes)) return null;
  const tabla = bloques(bytes);
  const donde = JUEGOS_3DS[bytes.length].gen === 7 ? GEN7 : GEN6;
  const { inicio } = tabla[donde.bloque];
  const cuenta = (i) => (i === null ? null : i < 100 ? u32(bytes, inicio + i * 4) : u16(bytes, inicio + 400 + (i - 100) * 2));
  const guardados = cuenta(donde.guardados);
  const primera = tabla[0].entrada;
  return {
    cuentas: {
      guardados, tiempo: segundos(bytes, tabla[donde.tiempo].inicio), combates: cuenta(donde.combates), entrenadores: cuenta(donde.entrenadores),
      capturas: cuenta(donde.capturas), debilitados: cuenta(donde.debilitados)
    },
    sellos: [sello(guardados, bytes.subarray(primera, primera + tabla.length * 8))] // (la tabla lleva la suma de cada bloque)
  };
}

// ---------- La que sea ----------

const SIN_SABER = { guardados: null, tiempo: null, combates: null, entrenadores: null, capturas: null, debilitados: null };

// ¿Son números que puede dar una partida?
const creibles = ({ guardados, tiempo, combates, entrenadores, debilitados }) =>
  guardados !== null && guardados < 100000 && tiempo !== null && tiempo < 1000 * 3600
  && (combates === null || (combates < 1000000 && combates >= (entrenadores || 0)))
  && (debilitados === null || debilitados < 60000);

export function cuentasDe(bytes) {
  const mapa = esPartida3DS(bytes) ? null : mapaDS(bytes);
  const salida = esPartida3DS(bytes) ? en3DS(bytes)
    : mapa ? (mapa.gen === 4 ? gen4 : gen5)(sinPie(bytes), mapa)
    : esPartidaGBA(bytes) ? gen3(bytes)
    : { cuentas: SIN_SABER, sellos: [] };
  return !salida || salida.cuentas === SIN_SABER || creibles(salida.cuentas) ? salida : { cuentas: SIN_SABER, sellos: [] };
}
