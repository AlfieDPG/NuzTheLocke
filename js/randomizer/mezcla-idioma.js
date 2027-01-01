// ---------- La mezcla con Boundless Black 2: las medidas del español ----------
//
// Los archivos de la mezcla (dibujos, carteles, textos) son los de la ROM de cada uno; el programa, el del hack, que está hecho
// sobre la Negro 2 INGLESA. Y el programa lleva dentro medidas que dependen del idioma: cuántas casillas ocupa un cartel, dónde
// empieza un texto, lo ancha que es una ventana, en qué orden van las insignias... Con los dibujos en español y las medidas del
// inglés, las cosas salen corridas, cortadas o con un hueco. La más vista: en la barra de arriba de la pantalla táctil (el menú
// de la X, el combate) había un recuadro blanco al lado de «En línea», que en inglés («Online») ocupa una casilla más.
//
// No tiene que ver con la edición: hace falta con una Blanco 2 y con una Negro 2, si son españolas. Cada medida es la de la Blanco
// 2 española; de los demás idiomas no hay con qué comparar, así que se quedan con las del inglés.
// Cómo se ponen: ./mezcla-arreglos.js. Qué falta por mirar lo dice herramientas/comprobar-mezcla.mjs.
//
// Lo que se queda en inglés a sabiendas: el número del idioma (2, y no 7), que el programa usa para saber qué Pokémon son de otro
// país, y con él las páginas de la Pokédex de otros idiomas; las direcciones de internet, que ya no existen; y las palabras de
// las cartas, que salen todas pero ordenadas por su nombre en inglés.

import { crearNarc, leerNarc } from "./rom-nds.js";
import { leerTextos } from "./textos-bw.js";

// ---------- ¿Está en español? ----------
//
// Una ROM ya junta no lo lleva en su código: se mira en sus textos, por cómo se abrevia enero
const TEXTOS = "a/0/0/2";
const MESES = 480;
export const estaEnEspanol = (rom) => leerTextos(leerNarc(rom.archivo(TEXTOS)).archivos[MESES]).entradas[0].texto === "ene.";

// ---------- En el programa principal ----------

const INSTRUCCIONES = [
  // Cuántas casillas se encienden en la barra de arriba de la pantalla táctil: «En línea», 5; «Online», 6
  {
    que: "el cartel de «En línea»",
    era: "3042 1ad0 0620 0090 0220 0190 086a c979",
    va: "3042 1ad0 0520 0090 0220 0190 086a c979"
  }
];

// ---------- En las demás piezas (overlays) ----------
//
// En qué byte de cada una, el número que lleva (el del inglés) y el que va
const NUMEROS = {
  // El menú de los infrarrojos: el tercer botón, más ancho, y su letrero
  36: [[0x4b568, 0x28, 0x2d], [0x55704, 0xc, 0xb], [0x5570c, 0xa, 0xb]],
  143: [[0x649c, 0, 4], [0x6552, 0, 4]],
  200: [[0x3f8, 0x20, 0x23], [0x73c, 0x28, 0x2c]],
  // Los datos de un Pokémon del equipo: los letreros, las ventanas de los números y el reparto de las páginas
  207: [
    [0x3c60, 0x60, 0x61], [0x3c64, 0x60, 0x61], [0x3cce, 0x82, 0x83], [0x3e10, 0x41, 0x42], [0x3e38, 0x41, 0x42],
    [0x3eac, 0x41, 0x42], [0x3eca, 1, 0], [0x3ee0, 1, 0], [0x3f30, 0x41, 0x42], [0x3f62, 1, 0], [0x3f90, 0x41, 0x42],
    [0x4042, 1, 0], [0x4090, 1, 0], [0x40c2, 0x21, 0x22], [0x5fe0, 0x5f, 0x59], [0x600c, 0x63, 0x5d], [0x6034, 0x7f, 0x79],
    [0x81d8, 0x10, 0xe], [0x81dc, 0x10, 0xe], [0x81e0, 0x10, 0xe], [0x81e4, 0x10, 0xe], [0x81e8, 0x10, 0xe]
  ],
  // Dos ventanas de una lista: en español, una más estrecha y la otra más ancha
  287: [[0x6c0b, 6, 5], [0x6c17, 6, 7]],
  // La Pokédex: dónde acaban la altura y el peso (en inglés van en pies y en libras)
  296: [[0xe2c, 0x65, 0x5e], [0xe5c, 0x66, 0x64]],
  // Los combates por conexión: hasta dónde entran los carteles de cada jugador
  305: [
    [0x6b8, 0xa, 2], [0x6bc, 0xb6, 0x36], [0x6bd, 2, 3], [0x78d, 0xd8, 0xe0],
    [0x104e, 0xce, 0xbe], [0x1054, 0x32, 0x42], [0x11b8, 0xce, 0xbe], [0x11be, 0x32, 0x42]
  ],
  313: [[0x81c, 8, 0x10], [0x872, 8, 0x10]],
  322: [[0x386e, 2, 1]],
  325: [[0x2546, 2, 1]]
};

// Y las instrucciones: desde qué byte, las del hack y las que van. Donde en español hacen falta más, el trozo está rehecho para
// que quepa (lo que sobra se queda sin usar)
const TROZOS = {
  // Las fechas: en inglés, el mes con letras («ene.»); en español, con su número
  104: [
    [
      0x768,
      "039a 201c 0021 35f6 87fa 0020 0090 0197 049a 201c 0121 0223 35f6 8cf8",
      "0020 0090 039a 201c 0021 0223 35f6 92f8 049a 201c 0121 0223 35f6 8cf8"
    ]
  ],
  262: [
    [
      0x1630,
      "320c 1206 201c 0121 120e 60f6 b1fe 0020 320a 0090 0120 1206 0190 201c 0221 120e 0223 60f6 b3fc 089a 0020 120e 1206 " +
      "130e 7d22 1201 9a18 0090 0120 1204 0190 201c 0321 120c 0423 60f6 a1fc 089a 201c 120c 1206 0421 120e 60f6 8bfe 089a " +
      "0020 120a 0090 0120 1206 0190 201c 0521 120e 0223 60f6 8cfc",
      "0020 0090 0120 0190 320c 1206 120e 201c 0121 0223 60f6 bafc 320a 1206 120e 201c 0221 0223 60f6 b2fc 089a 120e 7d20 " +
      "0001 1218 201c 0321 0423 60f6 a8fc 089a 1202 120e 201c 0421 0223 60f6 a0fc 089a 1204 120e 201c 0521 0223 60f6 98fc " +
      "c046 c046 c046 c046 c046 c046 c046 c046 c046 c046 c046 c046"
    ],
    [
      0x18d8,
      "320c 1206 201c 0121 120e 60f6 5dfd 0020 320a 0090 0120 1206 0190 201c 0221 120e 0223 60f6 5ffb 089a 0020 120e 1206 " +
      "130e 7d22 1201 9a18 0090 0120 1204 0190 201c 0321 120c 0423 60f6 4dfb 089a 201c 120c 1206 0421 120e 60f6 37fd 089a " +
      "0020 120a 0090 0120 1206 0190 201c 0521 120e 0223 60f6 38fb",
      "0020 0090 0120 0190 320c 1206 120e 201c 0121 0223 60f6 66fb 320a 1206 120e 201c 0221 0223 60f6 5efb 089a 120e 7d20 " +
      "0001 1218 201c 0321 0423 60f6 54fb 089a 1202 120e 201c 0421 0223 60f6 4cfb 089a 1204 120e 201c 0521 0223 60f6 44fb " +
      "c046 c046 c046 c046 c046 c046 c046 c046 c046 c046 c046 c046"
    ]
  ],
  // La Caja de Insignias: el cartel de cada clase va en su sitio (en los dibujos ingleses, el último está una fila más abajo)
  145: [[0x656, "401c", "c046"]],
  // «Nv. 100» en el menú del equipo empieza antes que los demás, que tienen un número menos
  165: [
    [
      0x51ca,
      "0020 0090 0120 0190 0498 0021 0323 85f6 a0fc 002e 0dd1 0920 0090 2320 0190 1120 8001 0290 216a 049a 281c 0223 fff7 " +
      "99f8 0ce0 0920 0090 2320 0190 1120 8001 0290 216a 049a 281c 0223 fff7 bff8",
      "0927 642a 00d1 0527 0020 0090 0120 0190 0498 0021 0323 85f6 9cfc 0097 0027 2320 0190 1120 8001 0290 216a 049a 281c " +
      "0223 002e 02d1 fff7 95f8 08e0 fff7 c6f8 05e0 c046 c046 c046 c046 c046 c046"
    ]
  ],
  // El idioma de la pantalla de configurar la conexión: 5, español; 1, inglés
  182: [[0x2c, "311c", "0521"]],
  // Más letreros de los datos de un Pokémon
  207: [
    [
      0x3db4,
      "a96b 161c 0029 00d0 aee1 0123 f121 0093 8901 0191 e168 0822",
      "ab6b 161c 002b 00d0 aee1 0121 0091 f121 8901 0191 e168 0822"
    ],
    [
      0x3e54,
      "0123 f120 0093 8001 0190 2169 281c 0a22 fef7 6ef8 a86b 0028 08d1 301c 0521 0022 65f6 c8ff 011c ab48 0068 02e0 a948 " +
      "aa49 0068",
      "0120 0090 f120 8001 0190 2169 281c 0a22 0023 fef7 6df8 a86b 0028 06d1 301c 0521 0022 65f6 c7ff 011c 00e0 ab49 a948 " +
      "0068 c046"
    ],
    [0x4064, "0120 0090 0190", "0220 0090 c046"]
  ],
  // Por qué letra empieza cada país de la lista (abajo): en qué puesto está el primero
  214: [
    [
      0xea9a,
      "0801 1602 2303 2604 2905 2d06 3807 3b08 4209 450a 470b 4b0c 530d 5a0e 5b0f 6210 6211 6412 7313 7914 7f15 8216 8217 8218",
      "0901 1602 2203 2404 2c05 3106 3c07 3f08 4909 4c0a 4e0b 520c 5a0d 600e 610f 6810 6811 6d12 7813 7d14 7f15 8216 8217 8218"
    ]
  ],
  322: [[0x2f0e, "d21c", "0832"]],
  325: [[0x1f2e, "d21c", "0832"]]
};

// ---------- Las listas por orden alfabético ----------
//
// Los mismos números en los dos idiomas, cada uno en su orden. Del principio de la primera: las regiones de cada país; al final,
// los países (los dos, de la Geonet)
const numeros = (base64) => Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
const PAISES = 130;
const REGIONES_Y_PAISES = numeros(
  "AQQGAwIFAQgCBwQFAwYFCAIEBgEDBwcBCgMGCwIEBQgJDAECCgMHBAgJCwwFBg0BCQIDBAUGBwgKCw0ODA8QAQIPBAUDBwgGCQoLEA0MDgECAwcICQoRCw" +
  "wEBhANDg8FAQ0CAwQOBQYHCAkKCwwPEBESExQBAg4QAwQFBgcICQoMDQ8REhMUFRYCCQEECAwNFgYFCwMSExURBw8KEA4UAQIDBAUGBwgJCgsMDRYODxAR" +
  "EhMUFQEDBAUCBgcICQoLDA0ODxAREhMUFRYXGAEDBAUGBwgJCgsMDQ4PEBESExQWFQIXGBkaGwEDBAUGBwgJCgsMIA0ODxAREiETFAIVFhcYGRobHB0eHw" +
  "IDBCMFBgcICQoLDA0OAQ8QERITFBUYFhcZGhscHR4fICIhGggFDykVKwoYDSUCBAEDHwsUBigxER0qLhsHMBctIBIvJDIeLA4cIxkMECciEyEJJhYBAgME" +
  "BSEoBgciKQgJCgsMDQ4PEBESExQVFhcYGRobHB4gHR8jJCUmJyorLC0uMS8wMjMAAAABAk8GCAMJDA0PEBESFBUWFxkbHB8hIiMkKCorNS0vqjEzOjw+P0" +
  "DZvr/D3K6kSEdJTFBRVFJTVVdKWFpbXF1fYGJjXjDdHWVmZ2lqbW9zdXZ5fYCLgoSGio2Vlpebk5SckZ2goaOmp9o2Pduttbm6vL3Ex8LIycbNy87S09fe" +
  "4OLj"
);
const INSIGNIAS = numeros(
  "oXyivn1Kv37Ho8B/S6TByMlMys1zboO7ur28VcQ9qKn87vcaP/rv+e3x8uwC8Pb4+/Tz9ZNhNOoYX1EuLzAxQTKVlIJeFRMUFtBpa2xqsUNERUZCR60rHS" +
  "YpHigcICEtGx8lJyosIyIkXdNxXKYODAsNhK/cEjvbbRfodDpmYGig/uvYqjzLNTc2OAiAenl7zrMPY8PS4eLe3cXXAWK0ube2uKwGxkhZVlhXq3KypdlA" +
  "BQRwwpLPCVuw4+QHeHV3doFvOU1OT1CnrhBJ6QBTZeXm5wM+3+DV0Z+eM1JkVMwZj5GQ2tZn1BGOhYuKiY2GjIiHCp2cm/2alpeYmVq1"
);
const paises = REGIONES_Y_PAISES.slice(-PAISES);

// pieza; en: desde qué byte; ancho: los bytes de cada número
const LISTAS = [
  { pieza: "arm9", en: 0x8dab8, ancho: 1, orden: REGIONES_Y_PAISES },
  { pieza: 145, en: 0x416c, ancho: 4, orden: INSIGNIAS },
  { pieza: 214, en: 0xec74, ancho: 2, orden: paises },
  { pieza: 311, en: 0x16e4, ancho: 4, orden: paises }
];

// ---------- La letra pequeña de los números ----------
//
// La del menú del equipo, con «Nv.» en un solo dibujo. Las ROM juntadas antes del 1 de enero de 2027 llevan la inglesa: «Lv.»,
// «No» y sin guion. Las de ahora ya llevan la del juego de cada uno (./mezcla-gen5.js) y aquí no se les toca nada
const LETRAS = "a/0/2/3";
const PEQUENA = 3;
const DIBUJOS = 60; // desde qué byte van los dibujos, y lo que ocupa cada uno
const DIBUJO = 29;
const ANCHOS = [[1015, 0x06], [1016, 0xd9], [1017, 0x40], [1036, 0x0e], [1037, 0]];
const CODIGOS = 1554; // por cada dibujo, de qué letra es y qué número tiene
const SIMBOLOS = " -/0123456789?FILMN♀♂\u3000０１２３４５６７８９";
const SUYOS = {
  "-": "01060800000000000000000001558000aaa00000000000000000000000",
  L: "000d0e000000161800054600015996605965981659660526969a828a8a", // «Nv.»
  N: "000b0c0001601619660546518159a5805962801658000526600282a800" // «Nº»
};

function letrasEnEspanol(rom) {
  const narc = leerNarc(rom.archivo(LETRAS));
  const inglesa = narc.archivos[PEQUENA];
  const numeroDe = new Map(); // en la inglesa, qué dibujo es cada letra
  for (let i = CODIGOS; i + 4 <= inglesa.length; i += 4) numeroDe.set(inglesa[i] | (inglesa[i + 1] << 8), inglesa[i + 2]);
  if (numeroDe.has("-".charCodeAt(0))) return rom.archivo(LETRAS);
  const letras = inglesa.slice();
  [...SIMBOLOS].forEach((letra, n) => {
    const codigo = letra.charCodeAt(0);
    const de = DIBUJOS + numeroDe.get(codigo) * DIBUJO;
    const dibujo = SUYOS[letra] ? SUYOS[letra].match(/../g).map((x) => parseInt(x, 16)) : inglesa.subarray(de, de + DIBUJO);
    letras.set(dibujo, DIBUJOS + n * DIBUJO);
    letras.set([codigo & 0xff, codigo >> 8, n, 0], CODIGOS + n * 4);
  });
  for (const [i, ancho] of ANCHOS) letras[i] = ancho;
  narc.archivos[PEQUENA] = letras;
  return crearNarc(narc);
}

export const EN_ESPANOL = {
  instrucciones: INSTRUCCIONES,
  numeros: NUMEROS,
  trozos: TROZOS,
  listas: LISTAS,
  archivos: { [LETRAS]: letrasEnEspanol }
};
