// ---------- La mezcla con Boundless Black 2: lo de Blanco 2 ----------
//
// El programa de la mezcla (./mezcla-programa.js) es el del hack, que está hecho sobre Negro 2. En los archivos del juego no
// está todo lo que separa a una edición de otra: una parte va en el programa. Con una Negro 2 no pasa nada; con una Blanco 2,
// cada cosa de esas hay que ponérsela aquí. Las hay de dos clases:
//   · Números: qué dibujos carga cada pantalla, qué edición queda apuntada... (NUMEROS)
//   · Instrucciones que Blanco 2 tiene y Negro 2 no. Son las que más daño hacen y las que menos se ven: no hay ningún número
//     cambiado, es que falta un trozo. Sin la de ZONAS, la parte central de la Ruta 4 era medio de cada edición.
// Lo que hay aquí sale de comparar los dos programas enteros, también donde uno es más largo que el otro. Esa comparación la
// hace herramientas/comprobar-mezcla.mjs, que avisa de cualquier diferencia que no esté ya mirada: hay que pasarla siempre que
// se toque la mezcla o se cambie de versión del hack.
//
// Cómo se pone: ./mezcla-arreglos.js.

import { leerNarc, crearNarc } from "./rom-nds.js";

const u16 = (b, i) => b[i] | (b[i + 1] << 8);

// ---------- En el programa principal ----------
//
// era: las instrucciones del hack; va: las de Blanco 2. Igual de largas
const INSTRUCCIONES = [
  // ZONAS. En los dos juegos hay una lista de tres zonas del mapa que se cambian por otras, cada una con su interruptor: Ciudad
  // Negra por Bosque Blanco (0 por 424), su entrada (294 por 295) y la Ruta 4 (326 por 551). La zona dice qué gente, puertas,
  // guiones, letreros y Pokémon salvajes hay; el mapa va aparte, y la mezcla ya ponía el de Blanco 2. Blanco 2 enciende los tres
  // interruptores al empezar y Negro 2, no. Sin encenderlos, la Ruta 4 tenía el mapa de una edición y la gente y las puertas de
  // la otra: entrenadores fuera de sitio, casas sin puerta y caminos cortados.
  // Las tres llamadas que los encienden no caben, así que se rehace el final de la función, que apunta otras cosas al lado:
  //   ldr r1,[r4]; adds r1,#0x34; str r0,[r1,#0x10]; ldr r0,[sp,#4]; lsrs r0,r0,#2; strb r0,[r1,#0xf]   lo que ya hacía
  //   ldr r0,=0x01010267; strh r0,[r1]                                                                  y esto también
  //   lsrs r0,r0,#8; str r0,[r1,#0x14]                                                                  los tres, encendidos
  {
    que: "las zonas del mapa",
    era: "2168 4864 0198 8108 2068 4330 0170 0449 2068 8186 03b0 78bd ???????? ???????? 6702 0000",
    va: "2168 3431 0861 0198 8008 c873 0448 0880 000a 4861 03b0 78bd ???????? ???????? 6702 0101"
  },
  // El nombre de la entrada, Acceso Negro o Acceso Blanco
  { que: "el nombre de Acceso Blanco", era: "0904 090c 0129 00d8 7020 08bd", va: "0904 090c 0129 00d8 7120 08bd" },
  // Lo que cambia entre las dos según la clave de la ciudad (Sistema Clave): al revés
  { que: "la clave de la ciudad", era: "0028 01d1 0f20 10bd 1020 10bd", va: "0028 01d1 1020 10bd 0f20 10bd" },
  // Una lista con cosas de una edición y de otra lleva apuntado en cada una para cuáles es: 4, Blanco 2; 8, Negro 2
  { que: "la marca de Blanco 2", era: "0020 0190 0090 0820 0842 02d1", va: "0020 0190 0090 0420 0842 02d1" }
];

// ---------- En las cabeceras de las zonas ----------
//
// Blanco 2 lleva las mismas que Negro 2 y cambia dos cosas al leerlas, desde el programa. Aquí se cambian en el archivo
const CABECERAS = "a/0/1/2";
const CABECERA = 48;
const DIBUJOS = 2; // u16: los dibujos con que se pinta la zona
const MUSICAS = [12, 14, 16, 18]; // u16: la de cada estación
const ZONA_DESIERTO = 157;
const DIBUJOS_DEL_DESIERTO = 250;
const DE_CAOLIN = { negro: 1033, blanco: 1034 }; // la música de Ciudad Caolín

function cabecerasDeBlanco2(rom) {
  const narc = leerNarc(rom.archivo(CABECERAS));
  const cabeceras = narc.archivos[0];
  const poner = (i, valor) => cabeceras.set([valor & 0xff, valor >> 8], i);
  poner(ZONA_DESIERTO * CABECERA + DIBUJOS, DIBUJOS_DEL_DESIERTO);
  for (let i = 0; i + CABECERA <= cabeceras.length; i += CABECERA) {
    for (const m of MUSICAS) if (u16(cabeceras, i + m) === DE_CAOLIN.negro) poner(i + m, DE_CAOLIN.blanco);
  }
  return crearNarc(narc);
}

// ---------- En las demás piezas (overlays) ----------
//
// En qué byte de cada una, el número que lleva (el de Negro 2) y el que va
const NUMEROS = {
  12: [[0x327c, 0x17, 0x16], [0x523e, 0x17, 0x16], [0x1874e, 0x17, 0x16], [0x18758, 0x17, 0x16], [0x18780, 0x18, 0x17], [0x19464, 0x17, 0x16]],
  28: [[0x6f4, 0x17, 0x16]],
  36: [
    [0x2098e, 1, 0], [0x28764, 0x17, 0x16], [0x29ae6, 1, 0],
    // Por dónde da vueltas un personaje que anda solo: el recorrido 23, igual en las dos. Hasta el 1 de enero de 2027 aquí se
    // ponía el 22, tomándolo por el número de la edición: en las ROM de antes hay que devolverle el suyo
    [0x1268e, 0x16, 0x17],
    // Los claros ocultos: sus Pokémon van en a/2/7/3 por partida doble, los de Blanco 2 y, 78 bytes más allá, los de Negro 2. El
    // Randomizer cambia los de la edición de la ROM: leyendo los otros, en los claros salían siempre los del juego
    [0x49d02, 78, 0]
  ],
  85: [[0x1c12, 0x17, 0x16]],
  86: [[0x5d8, 0x27, 0x46], [0x5d9, 0x02, 0x01]], // (el buscaobjetos: la Ruta 4 de la otra edición, que no cuenta)
  116: [[0x620, 0xd, 0xc], [0x644, 9, 8]],
  118: [[0x7c, 0x4e, 0xa6], [0x84, 0xa6, 0x4e]],
  137: [[0x5ef8, 0x17, 0x16]], // (la Galería Unión: la edición de cada uno)
  143: [[0x59d4, 0x34, 0x12], [0x59d6, 0x12, 0x34]],
  162: [
    [0x12c, 2, 1], [0x804, 0x2b, 0x33], [0x1e00, 0x16, 0x17], [0x2334, 0x1a, 0x1b], [0x24a2, 0x34, 0x36], [0x26fe, 0x1a, 0x1b],
    [0x2708, 0x1a, 0x1b], [0x2726, 0x1a, 0x1b], [0x2732, 0x1a, 0x1b], [0x2766, 0x1a, 0x1b],
    // El Kyurem del título
    [0x47a4, 0xbf, 0xc7], [0x47b0, 0xbe, 0xc6], [0x47bc, 0xc1, 0xc9], [0x47c8, 0xc0, 0xc8], [0x47d4, 0xc3, 0xcb],
    [0x47e0, 0xc4, 0xcc], [0x47ec, 0xc2, 0xca], [0x47fc, 0xd0, 0xd8], [0x4804, 0xd0, 0xd8]
  ],
  165: [[0x5290, 0x1f, 0x1e], [0x52a2, 0x2e, 0x2c], [0x52e4, 0x1f, 0x1e], [0x5332, 0x1f, 0x1e], [0x5344, 0x2e, 0x2c]],
  // El combate: sus dibujos son el 358, 359, 381, 382 y 480 de a/0/1/1 (en Negro 2, 358, 360, 381, 382 y 480, contados desde
  // el 360: aquí, desde el 359)
  168: [
    [0xdd7e, 0x5a, 0xff], [0xdd80, 0xb6, 0x68], [0xdd81, 0x00, 0x36], [0xdd8c, 0xb0, 0x70], [0xddb0, 0x15, 0x16],
    [0xddd6, 0x16, 0x17], [0xddfc, 0x78, 0x79], [0x123c0, 0xaf, 0xae], [0x12628, 0xb1, 0xb0]
  ],
  181: [[0x12ac, 3, 2], [0x12b4, 1, 0]], // (el dibujo del juego en el multijugador)
  189: [[0x15e, 0x17, 0x16], [0x220, 0x17, 0x16], [0x694, 0x17, 0x16]],
  195: [[0xb94, 0x17, 0x16]],
  201: [[0xc2, 0x17, 0x16]],
  207: [[0x73e, 1, 0], [0x772, 3, 2]],
  214: [[0x40b6, 0x17, 0x16], [0xce56, 0x19, 0x18], [0xd754, 0x14, 0x15], [0xd758, 0x16, 0x17], [0xe0e6, 0x19, 0x18]],
  260: [[0x614c, 0x17, 0x16]],
  265: [[0x21dc, 4, 9]],
  // Los créditos
  266: [
    [0x76e, 7, 0xe], [0x77e, 6, 0xd], [0x78c, 8, 0xf], [0x78e, 9, 0x10],
    [0x14d6, 0x15, 0x1b], [0x14d8, 0x16, 0x1c], [0x14da, 0x17, 0x1d], [0x14f0, 0xa, 0x11], [0x14f2, 0xb, 0x12], [0x14f4, 0xc, 0x13]
  ],
  286: [[0x265a, 2, 1]],
  287: [[0x5596, 0x14, 0x13]],
  308: [[0x15d6, 6, 7], [0x1e63, 0xb, 0xc]],
  309: [[0x3290, 1, 2]],
  332: [[0x4776, 0x3f, 0x40], [0x56ec, 0x17, 0x16], [0x5b40, 0xb, 0xc], [0x5b44, 0xc, 0xb], [0x5e92, 2, 3], [0x5e98, 3, 2], [0x67de, 0x7a, 0x7b]]
};

// Lo mismo, pero de sitios que también cambia el Randomizer: solo si están todos como los trae el hack
const SIN_RANDOMIZAR = {
  // Los enjambres: Minun, Illumise, Mr. Mime y Ledian en vez de Plusle, Volbeat, Sudowoodo y Ariados
  36: [[0x50c0e, 0x37, 0x38], [0x50c16, 0x39, 0x3a], [0x50c86, 0xb9, 0x7a], [0x50c8e, 0xa8, 0xa6]]
};

// Y las instrucciones: desde qué byte, las del hack y las que van
const TROZOS = {
  // Qué zona toca según la clave de la ciudad, la de Ciudad Negra o la de Bosque Blanco: en cada edición, al revés. Son los dos
  // sitios que mandan sobre los interruptores de ZONAS una vez empezada la partida
  12: [[0x10b9a, "01d1 0020 70bd 6a20 8000", "02d1 6a20 8000 70bd 0020"]],
  35: [[0x23f4, "02d1 0020 6080 10bd 6180", "01d1 6180 10bd 0020 6080"]],
  // Tres salas con figuras que se mueven. La primera: cuatro que no se esconden y cómo empiezan puestas las dieciséis. La
  // segunda: el giro de las dos. La tercera: las cuatro primeras, que en Blanco 2 sí se esconden; es su misma función, que pone
  // las ocho en una sola vuelta para que quepa (lo que sobra de la del hack se queda detrás, sin usar)
  117: [
    [0x3f6, "c9f7 eff8", "c046 c046"],
    [0x10cc, "0100 0001 0101 0001 0100 0001 0100 0101", "0100 0001 0100 0001 0100 0001 0100 0001"]
  ],
  118: [[0x92, "00a8 0191 0491 0221 0480 8903 0294 0594 4180", "0191 0491 0221 8903 00a8 0180 0294 0594 4480"]],
  119: [
    [
      0xd8,
      "f8b5 9ab0 051c 2868 2449 0022 c9f7 18fc 234c 0eab 0622 03cc 03c3 521e fbd1 6e46 0024 361f 0eaf 0c20 6043 3b18 03cb " +
      "321c 03c2 1868 2104 1060 3368 2868 090c 0222 00f0 3ef8 641c 042c",
      "70b5 82b0 051c 2868 2449 0022 c9f7 18fc 234e 0024 3368 7068 0090 b068 0190 0c36 2868 211c 0222 00f0 4bf8 2868 0123 " +
      "042c 04da 0021 221c c9f7 63fa 03e0 211c 0022 00f0 82f8 641c 082c e4db 02b0 70bd"
    ]
  ],
  // Las salas: unas son las de la Torre Negra (0x200 en adelante) y otras, las del Árbol Hueco (0x250). Negro 2 no las distingue
  127: [
    [
      0x17c0,
      "38b5 051c 6868 1ff6 45ff 041c 2868 fff7 47ff 0006 000e 8442 297a 03d0 0220 0002 0818 38bd 8220 8000 0818 38bd",
      "38b5 051c 6868 1ff6 45ff 041c 2868 fff7 47ff 4121 8442 06d0 2868 00f0 bdfc 4a21 1728 00d1 4021 c900 287a 38bd"
    ],
    [0x1c18, "10bd 0000", "4018 10bd"]
  ],
  // Qué figuras salen: el hack lo decide por otra cosa; en Blanco 2, siempre las suyas
  132: [[0x2a, "00d1", "c046"]],
  // El fondo del menú del principio: en Blanco 2, claro, se carga y además se pinta de otros colores. Es su misma función, más
  // corta para que quepa en el sitio de la del hack
  162: [[
    0x17c4, "f0b5 83b0 2d49 2220",
    "f0b5 83b0 2d49 2220 acf6 f0f9 051c 0b24 0026 0127 c020 0090 0194 281c 0421 b200 0023 acf6 35fd 0023 0093 0197 " +
    "0294 7000 0321 091a 8219 0232 281c acf6 93fb 0023 0093 0197 0294 7000 0221 091a 8219 0332 281c acf6 5bfc 0136 " +
    "022e dbd1 281c acf6 33fa 0020 0121 0e22 0023 0094 86f6 26fb 2025 0026 0095 0194 1e23 1b01 1720 0521 321c acf6 " +
    "f7fc 0436 082e f3d1 0326 1820 0090 0420 0190 301c 0021 0022 2023 a6f6 c3ff 301c a7f6 48fa 0336 092e efd1 03b0 " +
    "f0bd"
  ]],
  // Los créditos. En Negro 2 salen de un fundido en negro, con letras claras; en Blanco 2, en blanco y con letras oscuras. Sus
  // dibujos ya eran los de Blanco 2 (NUMEROS): esto es el brillo con que empiezan y acaban, el color de detrás, el de las letras
  // y, de las líneas que van por ediciones, cuál sale
  266: [
    [0xae, "0124 113c", "1024 c046"], [0x17c, "0f26 f643", "1026 c046"],
    [0x1268, "1122 6f48 1121 213a", "1022 6f48 1121 c046"], [0x1488, "4942", "c046"], [0x404, "0126", "0226"],
    [
      0x43a, "0021 a8f6 48f8 0120 a7f6 65fe 201c 0521 6651 00f0 8cfb",
      "4142 a8f6 48f8 0120 6051 a7f6 64fe 201c 0521 00f0 8cfb"
    ],
    [0x4ba, "0126", "0226"], [0x4f0, "0021", "4142"],
    [0x72c, "0120 0021 a7f6 cefe 0520 0021 a7f6 cafe 03b0 f0bd", "0124 201c 8941 a7f6 cdfe 0434 052c f8d0 03b0 f0bd"],
    [0xb82, "0023", "c343"], [0xbae, "0023", "c343"],
    [0x15de, "0c1c e179 051c 0901 6418 211c fff7 e1fb", "cc79 051c 0134 2401 0c19 211c fff7 e1fb"],
    [0x16a4, "4004 800c", "c014 001d"]
  ],
  // Un dibujo que se acerca: desde qué tamaño y cuándo para
  312: [
    [
      0x1b9c,
      "6925 0c1c ad01 1834 0551 1f25 0c1c ad02 1c34 0551 0c1c 2034 0351 0b1c 2433 c250 0b1c 2833 c250 2c31 4250 30bc 7047 c046",
      "e525 0c1c 6d01 1834 0551 d725 0c1c ad01 2035 1c34 0551 0c1c 2034 0351 0b1c 2433 c250 0b1c 2833 c250 2c31 4250 30bc 7047"
    ],
    [0x1c96, "0028 02d1", "dc28 05d1"]
  ],
  // El Sistema Clave: de qué edición es cada clave de ciudad
  332: [
    [0x470a, "021c 2869 696b 7332", "7422 121a 2869 696b"],
    [0x54d2, "4089", "0088"], [0x55bc, "4989", "0988"],
    [0x5dca, "1930 0004 000c 08bd 0000", "1a21 081a 0004 000c 08bd"],
    [0x6009, "d1", "d0"]
  ]
};

export const DE_BLANCO_2 = {
  instrucciones: INSTRUCCIONES,
  numeros: NUMEROS,
  sinRandomizar: SIN_RANDOMIZAR,
  trozos: TROZOS,
  archivos: { [CABECERAS]: cabecerasDeBlanco2 }
};
