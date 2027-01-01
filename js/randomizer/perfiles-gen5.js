// ---------- Perfiles de los juegos de 5.ª generación ----------
//
// Lo que cambia de un juego a otro (dónde está cada archivo, qué script lleva qué, qué entrenadores
// son importantes...). El resto del código es el mismo para todos. Se elige por las tres primeras
// letras del código de la ROM: IRB / IRA (Negro / Blanco), IRE / IRD (Negro 2 / Blanco 2) e IMW (Boundless Black 2; y, con
// el título marcado, Negro 2 / Blanco 2 con lo de la 6.ª a la 9.ª generación: ./mezcla-gen5.js).
// Los números de scripts, textos y offsets salen de la tabla de UPR-ZX (gen5_offsets.ini) y se han
// comprobado con las ROM españolas.

import { ESTATICOS_BW1 } from "./estaticos-bw1.js";
import { ESTATICOS_BW2 } from "./estaticos-bw2.js";
import {
  delJuego, alJuego, ULTIMA_DEL_HACK, dibujoDe, estaticosBoundless, ULTIMO_OBJETO, tablaObjetosBoundless, objetoWeb, mtDelHack, tablaMTExtra, MEGAS_BOUNDLESS, PRIMERO_NUEVO
} from "./boundless.js";
import { HABILIDADES_NUNCA_EN, ULTIMA_HABILIDAD_BOUNDLESS } from "./vetados.js";

// Dónde empieza la lista de objetos de cada tienda de Blanco / Negro (en el overlay 21), por código
// de ROM completo: cambia de un idioma a otro
const TIENDAS_BW1 = {
  IRBO: "0x51538,0x5153C,0x51546,0x5154C,0x51564,0x51590,0x515E4,0x515F2,0x51600,0x51610,0x51620,0x51630,0x51640,0x51650,0x51662,0x51674,0x51686,0x5169C,0x516B2,0x516C8,0x516F8,0x51714,0x51734,0x51774,0x51796,0x517BA",
  IRAO: "0x51530,0x51534,0x5153E,0x51544,0x5155C,0x51588,0x515DC,0x515EA,0x515F8,0x51608,0x51618,0x51628,0x51638,0x51648,0x5165A,0x5166C,0x5167E,0x51694,0x516AA,0x516C0,0x516F0,0x5170C,0x5172C,0x5176C,0x5178E,0x517B2",
  IRBF: "0x51530,0x51534,0x5153E,0x51544,0x5155C,0x51588,0x515DC,0x515EA,0x515F8,0x51608,0x51618,0x51628,0x51638,0x51648,0x5165A,0x5166C,0x5167E,0x51694,0x516AA,0x516C0,0x516F0,0x5170C,0x5172C,0x5176C,0x5178E,0x517B2",
  IRAF: "0x51528,0x5152C,0x51536,0x5153C,0x51554,0x51580,0x515D4,0x515E2,0x515F0,0x51600,0x51610,0x51620,0x51630,0x51640,0x51652,0x51664,0x51676,0x5168C,0x516A2,0x516B8,0x516E8,0x51704,0x51724,0x51764,0x51786,0x517AA",
  IRBD: "0x51530,0x51534,0x5153E,0x51544,0x5155C,0x51588,0x515DC,0x515EA,0x515F8,0x51608,0x51618,0x51628,0x51638,0x51648,0x5165A,0x5166C,0x5167E,0x51694,0x516AA,0x516C0,0x516F0,0x5170C,0x5172C,0x5176C,0x5178E,0x517B2",
  IRAD: "0x51528,0x5152C,0x51536,0x5153C,0x51554,0x51580,0x515D4,0x515E2,0x515F0,0x51600,0x51610,0x51620,0x51630,0x51640,0x51652,0x51664,0x51676,0x5168C,0x516A2,0x516B8,0x516E8,0x51704,0x51724,0x51764,0x51786,0x517AA",
  IRBS: "0x5153C,0x51540,0x5154A,0x51550,0x51568,0x51594,0x515E8,0x515F6,0x51604,0x51614,0x51624,0x51634,0x51644,0x51654,0x51666,0x51678,0x5168A,0x516A0,0x516B6,0x516CC,0x516FC,0x51718,0x51738,0x51778,0x5179A,0x517BE",
  IRAS: "0x51534,0x51538,0x51542,0x51548,0x51560,0x5158C,0x515E0,0x515EE,0x515FC,0x5160C,0x5161C,0x5162C,0x5163C,0x5164C,0x5165E,0x51670,0x51682,0x51698,0x516AE,0x516C4,0x516F4,0x51710,0x51730,0x51770,0x51792,0x517B6",
  IRBI: "0x51520,0x51524,0x51532,0x51548,0x51538,0x515AC,0x515D0,0x515DE,0x515EC,0x515FC,0x5160C,0x5161C,0x5162C,0x5163C,0x5164E,0x51660,0x516B4,0x51672,0x51688,0x5169E,0x516E4,0x51700,0x51720,0x51760,0x51782,0x517A6",
  IRAI: "0x51518,0x5151C,0x5152A,0x51540,0x51530,0x515A4,0x515C8,0x515D6,0x515E4,0x515F4,0x51604,0x51614,0x51624,0x51634,0x51646,0x51658,0x516AC,0x5166A,0x51680,0x51696,0x516DC,0x516F8,0x51718,0x51758,0x5177A,0x5179E"
};
const TAMANOS_TIENDAS_BW1 = [2, 2, 3, 4, 4, 6, 7, 7, 8, 8, 8, 8, 8, 9, 9, 9, 11, 11, 11, 11, 14, 16, 16, 17, 18, 19];

// Los ataques, las MT... y casi todo lo demás es igual en los dos; esto es lo común
const COMUN = {
  tiposDeCombate: ["individual", "doble", "triple", "rotatorio"],
  // Los que luchan con una IA aparte (no se les cambia el modo de combate)
  fuenteMT: "ataques-por-nivel"
};

// Qué juego es: las tres letras de su código. Una mezcla (./mezcla-gen5.js) lleva el de Boundless: lo dice su título
export const esMezcla = (rom) => /^POKEMON [BW]2\+9$/.test(rom.titulo || "") && rom.codigo.startsWith("IMW");
export const versionDe = (rom) => (esMezcla(rom) ? (rom.titulo.includes("W2") ? "IRD" : "IRE") : rom.codigo.slice(0, 3));

// ---------- Negro 2 / Blanco 2 ----------

const BW2 = {
  ...COMUN,
  id: "bw2",
  ultimoObjeto: 638,
  juegos: { IRE: "Negro 2", IRD: "Blanco 2" },
  rutas: {
    datos: "a/0/1/6", aprende: "a/0/1/8", evoluciones: "a/0/1/9", ataques: "a/0/2/1", objetos: "a/0/2/4",
    entrenadores: "a/0/9/1", equipos: "a/0/9/2", salvajes: "a/1/2/7", intercambios: "a/1/6/3", tiendas: "a/2/8/2",
    scripts: "a/0/5/6"
  },
  // Los ataques de los tutores y los claros ocultos solo están en esta
  tutores: true,
  claros: true,
  paletasMT: [0xfd, 0x03, 0xfe, 0x03, 0x02, 0x00, 0x03, 0x00, 0x04, 0x00, 0x05, 0x00, 0x06, 0x00, 0x07, 0x00],
  scriptIniciales: 854,
  // Cada inicial, en los tres sitios del script
  iniciales: [
    [[854, 0x58b], [854, 0x590], [854, 0x595]],
    [[854, 0x5c0], [854, 0x5c5], [854, 0x5ca]],
    [[854, 0x5e2], [854, 0x5e7], [854, 0x5ec]]
  ],
  // La orden que da las iniciales se cambia por un salto a un trozo nuevo (el arreglo de UPR-ZX)
  arregloIniciales: {
    orden: [0x28, 0x00, 0xa1, 0x40, 0x04, 0x00],
    trozo: [0x28, 0x00, 0xa1, 0x40, 0x04, 0x00, 0xde, 0x00, 0x00, 0x00, 0xfd, 0x01, 0x05, 0x00],
    salto: 0x1e
  },
  scriptPokedex: 854,
  parcheNacional: "nacionalBW2",
  scriptsObjetos: [[1240, 0x28, 0x800c], [1241, 0x2a, 0x8000]],
  // Los 24 primeros intercambios son restos de Negro / Blanco; uno más no se usa (en Blanco 2 el 24,
  // en Negro 2 el 25)
  intercambiosUsados: (rom, cuantos) => {
    const sinUsar = versionDe(rom) === "IRD" ? 24 : 25;
    return Array.from({ length: cuantos }, (_, i) => i).filter((i) => i >= 24 && i !== sinUsar);
  },
  scriptsIntercambio: [],
  // Lo que dicen los de los intercambios (textos de la historia)
  textosIntercambios: (rom) => [versionDe(rom) === "IRD" ? 537 : 529, 555, 193, 594, 628],
  tiendas: {
    narc: true,
    mt: [7, 10, 12, 17, 24],
    normales: [0, 1, 2, 3, 4, 5],
    historia: [9, 11, 14, 15, 16, 18, 20, 21, 22, 23, 25, 26, 27, 28, 29, 30, 31],
    primera: 27 // la de Ciudad Aspertia
  },
  estaticos: ESTATICOS_BW2,
  estaticosFijos: [], // los que no se tocan
  textos: {
    pokemon: 90, descripcionObjetos: 63, descripcionAtaques: 402, nombresEntrenadores: 382, clasesEntrenadores: 383,
    iniciales: 169, entradasIniciales: [37, 36, 35]
  },
  // Los entrenadores importantes: líderes (y sus equipos del modo reto), Alto Mando, campeón, los
  // hermanos del restaurante y el rival (sus tres versiones, una por inicial)
  lideres: [
    0x9c, 0x2fc, 0x9d, 0x2fd, 0x9a, 0x2fe, 0x99, 0x2ff, 0x9e, 0x300, 0x9b, 0x301, 0x9f, 0x302, 0xa0, 0x303,
    0x26, 0x304, 0x8f, 0x309, 0x28, 0x305, 0x91, 0x30a, 0x29, 0x307, 0x92, 0x30c, 0x27, 0x306, 0x90, 0x30b,
    0x155, 0x308, 0x218, 0x30d, 0x1f0, 0x1ee, 0x1ef, 0x246, 0x1c8, 0xca, 0xc9
  ],
  rivales: [0xa1, 0xa6, 0x24c, 0x170, 0x17a, 0x2bd, 0x31a, 0x2ac, 0x2b5, 0x2b8],
  // Cada gimnasio (su líder, con sus equipos del modo reto, y los entrenadores de dentro), cada
  // miembro del Alto Mando (normal, reto y revancha) y el campeón
  grupos: [
    [0x9c, 0x2fc, 0xab, 0xac],
    [0x9d, 0x2fd, 0xb2, 0xb3],
    [0x9a, 0x2fe, 0x2de, 0x2df, 0x2e0, 0x2e1],
    [0x99, 0x2ff, 0x26d, 0x94, 0xcf, 0xd0, 0xd1],
    [0x9e, 0x300, 0x13f, 0x140, 0x141, 0x142, 0x143, 0x144, 0x145],
    [0x9b, 0x301, 0x95, 0x96, 0x97, 0x98, 0x14c],
    [0x9f, 0x302, 0x17d, 0x17e, 0x17f, 0x180, 0x181],
    [0xa0, 0x303, 0x15e, 0x15f, 0x160, 0x161, 0x162, 0x163],
    [0x26, 0x304, 0x8f, 0x309],
    [0x28, 0x305, 0x91, 0x30a],
    [0x29, 0x307, 0x92, 0x30c],
    [0x27, 0x306, 0x90, 0x30b],
    [0x155, 0x308, 0x218, 0x30d]
  ],
  // Los que no pasan a combate doble: el primer combate con el rival (un solo Pokémon) y los que
  // luchan a tu lado
  sinDobles: [0xa1, 0xa2, 0xa3, 0x168, 0x169, 0x16a, 0x16b, 0x16c, 0x16d],
  dobles: {
    cajas: "a/0/8/9", overlay: 36,
    caja: "0004000c03d10320", limite: "0224e3e7012817d1", puntero: "0a9906980904090c", beq: 0xd0c7, textoCaja: "6088a8420ad1a088"
  },
  textoRapido: { tipo: "patron" },
  aspectoIniciales: { dibujos: "a/2/0/2", overlay: 316, prefijo: [0x08, 0x0a, 0x07, 0x00, 0x00, 0x08, 0x00, 0x00] }
};

// ---------- Negro / Blanco ----------

const BW1 = {
  ...COMUN,
  id: "bw1",
  ultimoObjeto: 626, // Negro 2 y Blanco 2 añaden 12 más
  juegos: { IRB: "Negro", IRA: "Blanco" },
  rutas: {
    datos: "a/0/1/6", aprende: "a/0/1/8", evoluciones: "a/0/1/9", ataques: "a/0/2/1", objetos: "a/0/2/4",
    entrenadores: "a/0/9/2", equipos: "a/0/9/3", salvajes: "a/1/2/6", intercambios: "a/1/6/5", tiendas: null,
    scripts: "a/0/5/7"
  },
  tutores: false,
  claros: false,
  paletasMT: [0xe9, 0x03, 0xea, 0x03, 0x02, 0x00, 0x03, 0x00, 0x04, 0x00, 0x05, 0x00, 0x06, 0x00, 0x07, 0x00],
  scriptIniciales: 782,
  // Cada inicial, en seis sitios (cuatro en el 782 y dos en el 304)
  iniciales: [
    [[782, 639], [782, 644], [782, 0x361], [782, 0x5fd], [304, 0xf9], [304, 0x19c]],
    [[782, 687], [782, 692], [782, 0x356], [782, 0x5f2], [304, 0x11c], [304, 0x1c4]],
    [[782, 716], [782, 721], [782, 0x338], [782, 0x5d4], [304, 0x12c], [304, 0x1d9]]
  ],
  // Aquí es el script donde te dan la Pokédex el que lleva el salto
  arregloIniciales: {
    script: 792,
    orden: [0x24, 0x00, 0xa7, 0x02],
    trozo: [0x24, 0x00, 0xa7, 0x02, 0xe7, 0x00, 0x00, 0x00, 0xde, 0x00, 0x00, 0x00, 0xf8, 0x01, 0x05, 0x00],
    salto: 0x04
  },
  scriptPokedex: 792,
  parcheNacional: "nacionalBW1",
  scriptsObjetos: [[864, 0x28, 0x800c], [865, 0x2a, 0x8000]],
  intercambiosUsados: (rom, cuantos) => {
    const sinUsar = rom.codigo.startsWith("IRB") ? [1, 3, 7, 8, 9, 10, 11, 12] : [0, 2, 7, 8, 9, 10, 11, 12];
    return Array.from({ length: cuantos }, (_, i) => i).filter((i) => !sinUsar.includes(i));
  },
  // Los scripts de estos intercambios comprueban qué Pokémon se pide y se da: [script, [[pide, da], ...]]
  scriptsIntercambio: [
    [46, [[0x81, 0x86], [0x97, 0x9c]]], // Cottonee / Petilil
    [202, [[0x224, 0x21f]]], // Minccino / Basculin
    [686, [[0x76, 0x71]]], // Boldore / Emolga
    [830, [[0xb3, 0xae], [0xea, 0xe5], [0x114, 0x10f]]], // Cinccino / Munchlax
    [764, [[0x43, 0x3e]]] // Ditto / Rotom
  ],
  textosIntercambios: () => [70, 100, 368, 421, 462],
  tiendas: {
    overlay: 21,
    offsets: (rom) => (TIENDAS_BW1[rom.codigo] || "").split(",").filter(Boolean).map(Number),
    tamanos: TAMANOS_TIENDAS_BW1,
    mt: [1, 2, 4, 7],
    normales: [0, 16, 20, 23, 24, 25],
    historia: [3, 5, 6, 8, 9, 12, 14, 17, 18, 19, 21, 22],
    primera: 6 // la de Rumia
  },
  estaticos: ESTATICOS_BW1,
  // Reshiram y Zekrom (el de la caja) también cambian: la lista lleva todos sus sitios (los del Castillo de N incluidos)
  estaticosFijos: [],
  textos: {
    pokemon: 70, descripcionObjetos: 53, descripcionAtaques: 202, nombresEntrenadores: 190, clasesEntrenadores: 191,
    iniciales: 430, entradasIniciales: [18, 17, 16]
  },
  lideres: [
    0x0b, 0x0c, 0x0d, 0x15, 0x16, 0x17, 0x18, 0x19, 0x83, 0x84, 0x85,
    0xe4, 0xe6, 0xe7, 0xe5, 0x233, 0x235, 0x236, 0x234, 0x197, 0xe8, 0x237, 0x24a, 0x24b, 0x21e
  ],
  // Cheren y Bianca: cada combate, tres equipos (uno por inicial)
  rivales: [0x35, 0x11f, 0x38, 0x193, 0x5a, 0x21b, 0x24c, 0x24f, 0x3b, 0x1f2, 0x1fb, 0x1eb, 0x1ee, 0x252],
  grupos: [
    [0x0b, 0x0c, 0x0d],
    [0x15, 0x56, 0x57, 0x58],
    [0x16, 0xc4, 0xc6, 0xc7, 0xc8],
    [0x17, 0x42, 0x43, 0x44, 0x45],
    [0x18, 0xc9, 0xca, 0xcb, 0x5f, 0xa8],
    [0x19, 0x7d, 0x7f, 0x80, 0x46, 0x47],
    [0x83, 0xd7, 0xd8, 0xd9, 0xd4, 0xd5, 0xd6],
    [0x84, 0x85, 0x109, 0x10a, 0x10f, 0x10e, 0x110, 0x10b, 0x113, 0x112],
    [0xe4, 0x233],
    [0xe6, 0x235],
    [0xe7, 0x236],
    [0xe5, 0x234],
    [0x197]
  ],
  sinDobles: [0x35, 0x36, 0x37, 0x3b, 0x3c, 0x3d],
  dobles: {
    cajas: "a/0/9/0", overlay: 21,
    caja: "0004000c03d10320", limite: "321c26e0012e17d1", puntero: "0a9906980904090c", beq: 0xd0d1, textoCaja: "6088b0420ad1a088"
  },
  // El texto instantáneo, como en Negro 2 / Blanco 2: la rutina del texto es la misma byte a byte
  // (comprobado con las ROM españolas de los cuatro). El parche de UPR-ZX no valía: mete código que
  // llama a funciones del programa por su dirección, y en la ROM española no son las mismas.
  textoRapido: { tipo: "patron" },
  aspectoIniciales: { dibujos: "a/2/0/5", overlay: 223, prefijo: [0x08, 0x0a, 0x07, 0x00, 0x08, 0x00, 0x00] }
};

// ---------- Pokémon Boundless Black 2 (hack de Negro 2, ver ./boundless.js) ----------
//
// Lo de Negro 2, con sus números de especie (traducidos a los nacionales), las especies, ataques y habilidades hasta la
// 9.ª generación y el tipo hada. Lo suyo (sus objetos, sus MT96-119 y sus tiendas) va como lo demás.

const rango = (desde, hasta) => Array.from({ length: hasta - desde + 1 }, (_, k) => desde + k);
const BOUNDLESS = {
  ...BW2,
  id: "boundless",
  juegos: { IMW: "Boundless Black 2" },
  especies: { delJuego, alJuego, ultimaDelJuego: ULTIMA_DEL_HACK },
  ultimaEspecie: 1025,
  ultimoAtaque: 919,
  ultimaHabilidad: ULTIMA_HABILIDAD_BOUNDLESS,
  habilidad16: true,
  habilidadesNunca: HABILIDADES_NUNCA_EN.boundless,
  maxEvoluciones: 7,
  evoForma: "masUno", // a qué forma se evoluciona, en los bits de arriba de la especie (./formas.js)
  tipos: [
    "normal", "fighting", "flying", "poison", "ground", "rock", "bug", "ghost", "steel",
    "fire", "water", "grass", "electric", "psychic", "ice", "dragon", "dark", "fairy"
  ],
  // Legendarios y singulares de 6.ª a 9.ª (los de antes ya los sabe ./randomizar.js); también los paradoja legendarios
  legendarios: [
    ...rango(716, 721), 772, 773, ...rango(785, 809), ...rango(888, 898), 905, ...rango(1001, 1004), ...rango(1007, 1010),
    ...rango(1014, 1017), ...rango(1020, 1025)
  ],
  // Sus métodos de evolución (los de 5.ª y los suyos del 32 al 45): por nivel (de día, de noche, con lluvia, al
  // anochecer), con amistad (y de día o de noche), con un objeto (también el que da su forma regional) y los que en un
  // locke no se pueden o casi (un lugar, pasos, un tipo en el equipo, un ataque de tipo hada...). El programa del hack mira
  // primero los de Negro 2, con su rutina de siempre, y luego los suyos
  evoMetodos: {
    nivel: [4, 9, 10, 11, 12, 13, 14, 15, 23, 24, 32, 33, 35, 43],
    amistad: [1, 2, 3, 36, 37, 39],
    objeto: [6, 8, 17, 18, 19, 20, 41, 44],
    complejos: [5, 7, 16, 21, 22, 25, 26, 27, 32, 33, 34, 35, 38, 42, 43, 45]
  },
  piedraHielo: 740,
  // Sus objetos: los de Negro 2 y los suyos (megapiedras, mentas, objetos de 6.ª a 9.ª...), con sus categorías
  ultimoObjeto: ULTIMO_OBJETO,
  tablaObjetos: tablaObjetosBoundless,
  objetoWeb,
  // (y sus MT96 en adelante, que son más o menos según la versión del hack: conSusMT)
  rutas: { ...BW2.rutas, compatMT: "a/0/2/5" },
  megas: new Map(MEGAS_BOUNDLESS),
  // Las que tienen una mega (para su habilidad: ./formas.js): las de arriba y las que cambian sin megapiedra
  megaevolucionan: new Set([...MEGAS_BOUNDLESS.map(([id]) => id), 382, 383, 384]),
  // Las formas que numera distinto que los juegos: su número en ellos, para los combates de la web (./randomizar.js,
  // especiesParaLuchas). Las que no salen (sus Pikachu, las Gigamax que son megas...) no existen fuera del hack
  formasOficiales: {
    25: {}, 80: { 1: 2, 2: 1 }, 133: {}, 658: { 1: 3, 2: 1, 3: 2 }, 718: { 1: 1, 2: 3, 3: 2, 4: 4, 5: 5 },
    774: { 1: 7, 2: 8, 3: 9, 4: 10, 5: 11, 6: 12, 7: 13 }, 801: { 1: 2 }, 869: {}
  },
  sinMentas: true, // ya las tiene
  parcheNacional: null,
  sinHierba: true,
  bolsaBloqueada: true, // contra entrenadores, si no es en Fácil (./boundless.js, abrirBolsa)
  textos: { ...BW2.textos, ataques: 403 },
  // Cada inicial: en el script 854 donde la de Negro 2 (corridas) y en los sitios donde el hack la vuelve a nombrar
  iniciales: [
    [[854, 0x597], [854, 0x59c], [854, 0x5a1], [854, 0x7f6], [854, 0xb95], [854, 0xed8], [854, 0x1097]],
    [[854, 0x5cc], [854, 0x5d1], [854, 0x5d6], [854, 0x814], [854, 0xb59], [854, 0xef6], [854, 0x10b5]],
    [[854, 0x5ee], [854, 0x5f3], [854, 0x5f8], [854, 0x81f], [854, 0xb77], [854, 0xf01], [854, 0x10c0]]
  ],
  estaticos: estaticosBoundless,
  // Los de Negro 2 y los de Johto que añade
  textosIntercambios: () => [529, 555, 193, 594, 628, 746, 778, 815, 839],
  // Los premios del casino que son Pokémon (los estáticos del script 1717): su línea en el menú, «Abra  200»
  textosPremios: { script: 1717, texto: 890, lineas: [25, 26, 27, 39, 40, 41] },
  // Las 32 de Negro 2 y las suyas (de la 32 a la 79, vacías; de la 80 a la 102, con su precio de cada objeto detrás:
  // conPrecios). Normales, como las de Negro 2, las tres que venden lo de siempre (curas, Poké Balls, repelentes)
  tiendas: {
    ...BW2.tiendas,
    conPrecios: 32,
    normales: [...BW2.tiendas.normales, 81, 82, 97],
    historia: [...BW2.tiendas.historia, 80, 83, 84, 86, 87, 88, 89, 90, 91, 92, 93, 94, 95, 96, 98, 99, 100, 101, 102],
    mt: [...BW2.tiendas.mt, 85]
  },
  aspectoIniciales: { ...BW2.aspectoIniciales, dibujoDe }
};

// ---------- Negro 2 / Blanco 2 con lo de la 6.ª a la 9.ª generación (./mezcla-gen5.js) ----------
//
// Los Pokémon, ataques, habilidades y objetos de Boundless en la aventura de Negro 2 o Blanco 2: sus guiones, entrenadores,
// tiendas, estáticos e intercambios son los del juego original
const esNuevo = (objeto) => objeto >= PRIMERO_NUEVO;
const MEZCLA = {
  ...BOUNDLESS,
  mezcla: true,
  juegos: BW2.juegos,
  parcheNacional: BW2.parcheNacional,
  sinHierba: false,
  bolsaBloqueada: false, // (ya se abre al mezclar)
  // Para el nivel tope por medallas (./mezcla-programa.js): el líder que da cada una, por orden, y la campeona
  topes: [...BW2.grupos.slice(0, 8), BW2.grupos.at(-1)].map(([jefe]) => jefe),
  iniciales: BW2.iniciales,
  estaticos: BW2.estaticos,
  textosIntercambios: BW2.textosIntercambios,
  textosPremios: null,
  // (detrás de las suyas van las de Boundless, a las que no se llega)
  // Lo nuevo se vende en unas cuantas (./mezcla-tiendas.js), salvo si las tiendas salen al azar: entonces va en el sorteo y
  // cada una vuelve a vender los que vendía (suyos). «cuantos»: dónde se apunta cuántos vende cada una
  tiendas: {
    ...BW2.tiendas, conPrecios: BOUNDLESS.tiendas.conPrecios, cuantos: "a/2/8/3",
    suyos: { 9: 10, 10: 4, 11: 11, 12: 4, 14: 11, 17: 3, 18: 9, 27: 7, 28: 9, 30: 7, 31: 10 },
    protegidosSinAzar: esNuevo
  },
  // Las mentas ya están hechas: solo hay que repartirlas por el camino
  sinMentas: false,
  mentasPropias: rango(749, 769)
};

const PERFILES = { IRE: BW2, IRD: BW2, IRB: BW1, IRA: BW1, IMW: BOUNDLESS };

// Boundless con las MT que lleva esta versión: las suyas (la 96 en adelante: el ataque, en su tabla del programa; quién las
// aprende, en su archivo de a/0/2/5) van del bit 101 en adelante de la compatibilidad de cada especie y, detrás, su MO07
function conSusMT(perfil, rom) {
  const tabla = tablaMTExtra(rom.leerArm9());
  if (!tabla) throw new Error("Esta versión de Boundless Black 2 es distinta de las que conoce la web.");
  const suyas = tabla.cuantas;
  return {
    ...perfil, mtItems: mtDelHack(suyas), mtExtra: suyas, bitsMT: { tm: 92, hm: 6, extra: 3 + suyas, moSueltas: [101 + suyas] },
    bloquesMT: Math.ceil((102 + suyas) / 8)
  };
}

// El perfil de una ROM, o null si no se sabe randomizar (el de cada una, una sola vez: hay que mirar su programa)
const deCadaRom = new WeakMap();
export function perfilDe(rom) {
  if (!deCadaRom.has(rom)) {
    const perfil = esMezcla(rom) ? MEZCLA : PERFILES[rom.codigo.slice(0, 3)] || null;
    deCadaRom.set(rom, perfil && perfil.especies ? conSusMT(perfil, rom) : perfil);
  }
  return deCadaRom.get(rom);
}

