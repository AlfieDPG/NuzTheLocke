// ---------- La mezcla con Boundless Black 2: su programa ----------
//
// El programa de la ROM que sale de juntar las dos (./mezcla-gen5.js) es el del hack: el que sabe de los Pokémon, ataques,
// habilidades, objetos y megas nuevos. Pero trae también cosas suyas que no son eso, y aquí se le quitan para que se juegue
// como Negro 2 / Blanco 2:
//   · El menú de Select (correr sin pulsar nada y repelente infinito).
//   · «Recordar» en el menú de cada Pokémon del equipo. Es una opción (ponerRecordador).
//   · Los IV, los EV y las estadísticas base en la ficha (R).
//   · Variocolores 1 de cada 512, objetos de EV que dan 8 veces más, experiencia al capturar, y de más si ya podía evolucionar.
//   · En el combate, el reparto de la experiencia (en el hack, todo el equipo gana sin combatir) y los números de hoy de la
//     parálisis, la confusión, la quemadura y los golpes críticos: vuelven los de la ROM original.
//   · Al empezar una partida, la pregunta de qué aspecto tienes (el protagonista es el del juego) y el parón de «Creando datos
//     de guardado…» a mitad de lo que cuenta la profesora.
//   · La dificultad (./boundless.js) y el nivel tope por medallas. Este se queda sin poner: es una opción (ponerTope).
// Cada cosa se busca por sus instrucciones («??», lo que cambia de una versión del hack a otra). Si algún extra no está, se
// avisa en la consola y se sigue: la mezcla se juega igual, con él. Lo que no puede faltar (la dificultad y el tope), sí para.
// Sacado desmontando el programa del hack y comparándolo con el de Blanco 2.

import { apagarDificultad, buscarConHuecos } from "./boundless.js";

const DISTINTA = "Esta versión de Boundless Black 2 es distinta de las que conoce la web.";
const sinEspacios = (hex) => hex.replace(/ /g, "");
const bytesDe = (hex) => sinEspacios(hex).match(/../g).map((x) => parseInt(x, 16));
const buscar = (bytes, patron) => buscarConHuecos(bytes, sinEspacios(patron));

// ---------- El programa principal ----------
//
// que: el extra; patron: sus instrucciones; en: a cuántos bytes del principio; pon: lo que se escribe
const EXTRAS = [
  // Si se pulsa Select: nunca (beq → b)
  { que: "el menú de Select", patron: "70b5 ??4b 0500 0e00 9847 041e 0dd1 ab6a 5b07 0ad5", en: 12, pon: "0de0" },
  // Las pantallas que cambia el hack van en una lista: [cuál, cuántas funciones, dónde, dónde están las del juego, tipo, zona].
  // Con un tipo que no pide nadie, la de la ficha no se carga y se queda la del juego
  { que: "los IV y EV de la ficha", patron: "??03 0000 0300 0000 ???????? ???????? 0200 ffff 0000 0000", en: 16, pon: "ff00" },
  // Los intentos de más para que salga variocolor
  { que: "los variocolores (salvajes)", patron: "f0b5 85b0 0393 0b9b 0500 0193 0a9b 0f00 0093 039b 0292 ???????? 0b9b 0400 022b 14d1", en: 32, pon: "14e0" },
  { que: "los variocolores (regalos)", patron: "f0b5 87b0 0493 0d9e 0c9b 0196 0093 049b 0500 0f00 0392 ???????? 0400 022e 1ed1", en: 30, pon: "1ee0" },
  // (y los que nacen sin más: huevos, el Pokémon del tutorial, el de la profesora... Se queda con el primero que sale. El
  // contador no puede ir a cero: descuenta antes de mirar y no pararía hasta dar con un variocolor)
  { que: "los variocolores (los demás)", patron: "f7b5 ??4e 0191 0700 1500 b047 0400 002d 0ed0 2000 febd", en: 16, pon: "c046" },
  { que: "los EV de los objetos", patron: "10b5 ??4b 9847 4000 10bd", en: 6, pon: "c046" },
  { que: "la experiencia de más al poder evolucionar", patron: "0022 ??4b 10b5 1a70 0400 ??4b 0800 9847 ???????? 0028 04d0", en: 22, pon: "04e0" },
  { que: "la experiencia al capturar", patron: "f8b5 0400 0f00 002a 1bd0 ??4b", en: 8, pon: "1be0" }
];

// ---------- El combate y el principio de la partida ----------
//
// Van en overlays aparte, y los del hack están hechos sobre los mismos: cada cosa, en el mismo sitio que en los de la ROM
// original. Se copia de ella. patron: cómo es en la original; en: desde dónde; largo: cuánto
const COMBATE = [
  // Entrenadores que dan ×1,5 (en el hack, siempre) y quién se lleva la experiencia
  { que: "la experiencia de los entrenadores", patron: "0128 06d1 0a99 0f20 4843 0a21", en: 2, largo: 2 },
  { que: "el reparto de la experiencia", patron: "0998 0028 17d9 2106 0198 090e ???????? 061c ???????? 0028 07d1", en: 0, largo: 0x13c },
  { que: "la parálisis", patron: "5120 ???????? 0028 05d0 1920 6043 6421", en: 10, largo: 2 },
  { que: "la confusión", patron: "3220 ???????? 01b0 78bd", en: 0, largo: 2 },
  { que: "los golpes críticos", patron: "002e 00d0 7f00 6868 0721", en: 0, largo: 6 },
  { que: "la quemadura", patron: "201c 0821 ???????? 38bd 201c 0221", en: 2, largo: 2 }
];
// Cuando la profesora pregunta quién eres. El hack pregunta además el aspecto y usa otros dibujos, que la mezcla no lleva
const PRINCIPIO = [
  { que: "los colores del principio", patron: "4021 0091 0121 0022 0023", en: 4, largo: 28 },
  { que: "los dibujos del principio", patron: "a800 0000 1700 0000 0000 0000 a800 0000 1300 0000", en: 0, largo: 72 },
  // Qué viene después de «¿Eres un chico o una chica?»: el nombre, y no el aspecto
  { que: "la pregunta del aspecto", patron: "0100 0000 0600 0000 0000 0000 0000 0000 0000 0000 0000 0000 2700 0000", en: 4, largo: 4 }
];
const COMO_EL_JUEGO = { 167: COMBATE, 294: PRINCIPIO };

// La partida guardada se va creando mientras habla la profesora, y antes de despedirse el juego mira si ya está: si no, sale
// «Creando datos de guardado…» y hay que esperar. En el juego casi nunca se ve, pero la del hack es el doble de grande y no le
// da tiempo. Se mira lo último, cuando ya se ha despedido: son órdenes de 24 bytes, y la de mirar pasa detrás de las otras
// tres (preparar los dibujos y los dos textos de la despedida)
const ESPERA_DEL_GUARDADO = {
  overlay: 294,
  patron: "2c" + "00".repeat(23) + "14" + "00".repeat(19) + "01000000" +
    "1e000000 20000000 00000000 01000000 0000000000000000 1e000000 21000000 00000000 01000000 0000000000000000",
  orden: 24,
  cuantas: 4
};
function esperarAlFinal(hack) {
  const { overlay, patron, orden, cuantas } = ESPERA_DEL_GUARDADO;
  const pieza = hack.leerOverlay(overlay);
  const i = buscar(pieza, patron);
  if (i < 0) return console.warn("Mezcla: no se ha encontrado cuándo se crea la partida guardada.");
  const mirar = pieza.slice(i, i + orden);
  pieza.copyWithin(i, i + orden, i + cuantas * orden);
  pieza.set(mirar, i + (cuantas - 1) * orden);
  hack.escribirOverlay(overlay, pieza);
}

// ---------- La edición ----------
//
// El hack está hecho sobre Negro 2. Casi todo le pregunta a una función qué edición es (ponerVersion, en ./mezcla-gen5.js), pero
// hay números puestos a mano: la edición que queda apuntada en la partida y en los Pokémon, colores, textos de una o de otra.
// En los overlays (número: en qué bytes) se cogen de la ROM de cada uno, que los lleva en el mismo sitio
const DE_LA_EDICION = {
  33: [0x4436], 61: [0x7cc], 84: [0x5c6], 87: [0x37a], 112: [0x12c], 115: [0xf4], 171: [0x3d6], 173: [0x521e],
  181: [0xf04, 0xf0c, 0x1996], 191: [0x632], 194: [0x667c, 0x7de6, 0x7dea], 195: [0x51a], 197: [0x2f16, 0x80f2, 0x8224, 0x843c],
  260: [0x73f6, 0x8bd6], 261: [0x1382, 0x3aba]
};
// En el programa principal: «mov rX,#0x17» y lo que tiene detrás
const EDICION_NEGRA = 0x17;
const APUNTA_LA_EDICION = [
  "1721 ???????? 10bd 0000 0022", "1720 6876 0220 a876", "1720 0843 e860", "1722 1847", "1700 0000 0200 0000 050a 1114 0004 0913"
];

// Y lo de Blanco 2 que en el programa del hack no está en el mismo sitio que en el suyo: en qué byte de cada pieza, el número
// que lleva (el de Negro 2) y el que va. Qué dibujos carga cada pantalla (el título, el menú de «Partida nueva»...) y la
// edición que apunta. Sin esto, con los archivos de Blanco 2, cargaba los que no eran
const EDICION_BLANCA = 0x16;
const DE_BLANCO_2 = {
  12: [[0x327c, 0x17, 0x16], [0x523e, 0x17, 0x16], [0x1874e, 0x17, 0x16], [0x18758, 0x17, 0x16], [0x18780, 0x18, 0x17], [0x19464, 0x17, 0x16]],
  28: [[0x6f4, 0x17, 0x16]],
  36: [[0x1268e, 0x17, 0x16], [0x2098e, 1, 0], [0x28764, 0x17, 0x16], [0x29ae6, 1, 0]],
  85: [[0x1c12, 0x17, 0x16]],
  116: [[0x620, 0xd, 0xc], [0x644, 9, 8]],
  118: [[0x7c, 0x4e, 0xa6], [0x84, 0xa6, 0x4e]],
  143: [[0x59d4, 0x34, 0x12], [0x59d6, 0x12, 0x34]],
  162: [
    [0x12c, 2, 1], [0x804, 0x2b, 0x33], [0x1e00, 0x16, 0x17], [0x2334, 0x1a, 0x1b], [0x24a2, 0x34, 0x36], [0x26fe, 0x1a, 0x1b],
    [0x2708, 0x1a, 0x1b], [0x2726, 0x1a, 0x1b], [0x2732, 0x1a, 0x1b], [0x2766, 0x1a, 0x1b],
    // El Kyurem del título
    [0x47a4, 0xbf, 0xc7], [0x47b0, 0xbe, 0xc6], [0x47bc, 0xc1, 0xc9], [0x47c8, 0xc0, 0xc8], [0x47d4, 0xc3, 0xcb],
    [0x47e0, 0xc4, 0xcc], [0x47ec, 0xc2, 0xca], [0x47fc, 0xd0, 0xd8], [0x4804, 0xd0, 0xd8]
  ],
  165: [[0x5290, 0x1f, 0x1e], [0x52a2, 0x2e, 0x2c], [0x52e4, 0x1f, 0x1e], [0x5332, 0x1f, 0x1e], [0x5344, 0x2e, 0x2c]],
  168: [[0xddd6, 0x16, 0x17], [0xddfc, 0x78, 0x79], [0x123c0, 0xaf, 0xae], [0x12628, 0xb1, 0xb0]], // (el combate)
  189: [[0x15e, 0x17, 0x16], [0x220, 0x17, 0x16], [0x694, 0x17, 0x16]],
  195: [[0xb94, 0x17, 0x16]],
  201: [[0xc2, 0x17, 0x16]],
  207: [[0x73e, 1, 0], [0x772, 3, 2]],
  214: [[0x40b6, 0x17, 0x16], [0xce56, 0x19, 0x18], [0xd754, 0x14, 0x15], [0xd758, 0x16, 0x17], [0xe0e6, 0x19, 0x18]],
  260: [[0x614c, 0x17, 0x16]],
  265: [[0x21dc, 4, 9]],
  266: [[0x76e, 7, 0xe], [0x77e, 6, 0xd], [0x78c, 8, 0xf], [0x78e, 9, 0x10]],
  286: [[0x265a, 2, 1]],
  287: [[0x5596, 0x14, 0x13]],
  308: [[0x15d6, 6, 7], [0x1e63, 0xb, 0xc]],
  309: [[0x3290, 1, 2]],
  332: [[0x4776, 0x3f, 0x40], [0x56ec, 0x17, 0x16], [0x5b40, 0xb, 0xc], [0x5b44, 0xc, 0xb], [0x5e92, 2, 3], [0x5e98, 3, 2], [0x67de, 0x7a, 0x7b]]
};
// Y en el programa principal, lo que cambia entre las dos según la clave de la ciudad: al revés
const SEGUN_LA_CIUDAD = { hace: "0028 01d1 0f20 10bd 1020 10bd", pon: "0028 01d1 1020 10bd 0f20 10bd" };
// El fondo del menú del principio: en Blanco 2, claro, se carga y además se pinta de otros colores. Es su misma función, más
// corta para que quepa en el sitio de la del hack
const MENU = 162;
const FONDO_DEL_MENU = {
  en: 0x17c4,
  hace: "f0b5 83b0 2d49 2220",
  pon: "f0b5 83b0 2d49 2220 acf6 f0f9 051c 0b24 0026 0127 c020 0090 0194 281c 0421 b200 0023 acf6 35fd 0023 0093 0197 " +
  "0294 7000 0321 091a 8219 0232 281c acf6 93fb 0023 0093 0197 0294 7000 0221 091a 8219 0332 281c acf6 5bfc 0136 " +
  "022e dbd1 281c acf6 33fa 0020 0121 0e22 0023 0094 86f6 26fb 2025 0026 0095 0194 1e23 1b01 1720 0521 321c acf6 " +
  "f7fc 0436 082e f3d1 0326 1820 0090 0420 0190 301c 0021 0022 2023 a6f6 c3ff 301c a7f6 48fa 0336 092e efd1 03b0 " +
  "f0bd"
};

// En las piezas del hack, que son siempre las mismas: si algo no está donde se espera, se avisa y se deja como estaba
function ponerBlanco2(arm9, hack) {
  const ciudad = buscar(arm9, SEGUN_LA_CIUDAD.hace);
  if (ciudad < 0) console.warn("Mezcla: no se ha encontrado lo de la clave de la ciudad.");
  else arm9.set(bytesDe(SEGUN_LA_CIUDAD.pon), ciudad);
  for (const [numero, sitios] of Object.entries(DE_BLANCO_2)) {
    const pieza = hack.leerOverlay(+numero);
    if (sitios.some(([i, era]) => pieza[i] !== era)) {
      console.warn(`Mezcla: la pieza ${numero} no es la que se esperaba.`);
      continue;
    }
    for (const [i, , va] of sitios) pieza[i] = va;
    if (+numero === MENU) {
      const { en, hace, pon } = FONDO_DEL_MENU;
      if (buscar(pieza.subarray(en, en + 8), hace) === 0) pieza.set(bytesDe(pon), en);
      else console.warn("Mezcla: no se ha encontrado el fondo del menú.");
    }
    hack.escribirOverlay(+numero, pieza);
  }
}

function ponerEdicion(arm9, hack, original, version) {
  if (version === EDICION_BLANCA) ponerBlanco2(arm9, hack);
  for (const patron of APUNTA_LA_EDICION) {
    const i = buscar(arm9, patron);
    if (i < 0) console.warn(`Mezcla: no se ha encontrado la edición (${patron}).`);
    else arm9[i] = version;
  }
  return Promise.all(Object.entries(DE_LA_EDICION).map(async ([numero, sitios]) => {
    const suyo = await original.leerOverlay(+numero);
    const nuestro = hack.leerOverlay(+numero);
    // La misma instrucción (el segundo byte), con otro número
    const iguales = suyo.length === nuestro.length && sitios.every((i) => suyo[i + 1] === nuestro[i + 1]);
    if (!iguales) return console.warn(`Mezcla: no se ha encontrado la edición en el overlay ${numero}.`);
    for (const i of sitios) nuestro[i] = suyo[i];
    hack.escribirOverlay(+numero, nuestro);
  }));
}

// El programa entero: hack, la ROM del hack (RomNDS); original, la otra (RomPorTrozos); version, el número de su edición
export async function limpiarPrograma(arm9, hack, original, version) {
  await ponerEdicion(arm9, hack, original, version);
  apagarDificultad(arm9);
  prepararTope(arm9);
  if (!ponerRecordador(arm9, false)) console.warn("Mezcla: no se ha encontrado el recordador.");
  for (const { que, patron, en, pon } of EXTRAS) {
    const i = buscar(arm9, patron);
    if (i < 0) console.warn(`Mezcla: no se ha encontrado ${que}.`);
    else arm9.set(bytesDe(pon), i + en);
  }

  for (const [numero, trozos] of Object.entries(COMO_EL_JUEGO)) {
    const suyo = await original.leerOverlay(+numero);
    const nuestro = hack.leerOverlay(+numero);
    if (suyo.length !== nuestro.length) {
      console.warn(`Mezcla: el overlay ${numero} de las dos ROM no se parece.`);
      continue;
    }
    const llamadas = llamadasFuera(suyo, nuestro);
    for (const { que, patron, en, largo } of trozos) {
      const i = buscar(suyo, patron);
      if (i < 0 || !copiar(suyo, nuestro, i + en, largo, llamadas)) console.warn(`Mezcla: no se ha encontrado ${que}.`);
    }
    hack.escribirOverlay(+numero, nuestro);
  }
  esperarAlFinal(hack);
}

// Las llamadas (bl, blx) van contadas desde donde están: las que se quedan dentro del overlay valen igual en los dos, pero las
// que van al programa principal no, que en cada uno tiene las funciones en otro sitio. A dónde van en el del hack se saca de
// las demás llamadas del overlay, que están en los mismos sitios
const deVuelta = (b, i) => b[i + 3] & 0x10; // bl; si no, blx (a código ARM, en un múltiplo de 4)
const esLlamada = (b, i) => (b[i + 1] & 0xf8) === 0xf0 && (b[i + 3] & 0xe8) === 0xe8 && (deVuelta(b, i) || !(b[i + 2] & 1));
const desdeDonde = (b, i) => (deVuelta(b, i) ? i + 4 : (i + 4) & ~3);
const aDonde = (b, i) => desdeDonde(b, i) + (((b[i] | (b[i + 1] << 8)) << 21) >> 9) + (((b[i + 2] | (b[i + 3] << 8)) & 0x7ff) << 1);

function ponerLlamada(b, i, destino) {
  const salto = destino - desdeDonde(b, i);
  b[i] = (salto >> 12) & 0xff;
  b[i + 1] = 0xf0 | ((salto >> 20) & 7);
  b[i + 2] = (salto >> 1) & 0xff;
  b[i + 3] = (b[i + 3] & 0xf8) | ((salto >> 9) & 7);
}

function llamadasFuera(suyo, nuestro) {
  const destinos = new Map(); // a dónde va en la original (contado desde el principio del overlay) -> en el del hack, y cuántas
  for (let i = 0; i + 4 <= suyo.length; i += 2) {
    if (!esLlamada(suyo, i) || !esLlamada(nuestro, i) || deVuelta(suyo, i) !== deVuelta(nuestro, i)) continue;
    const a = aDonde(suyo, i);
    if (a >= 0 && a < suyo.length) continue;
    if (!destinos.has(a)) destinos.set(a, new Map());
    const b = aDonde(nuestro, i);
    destinos.get(a).set(b, (destinos.get(a).get(b) || 0) + 1);
  }
  return new Map([...destinos].map(([a, votos]) => [a, [...votos].sort((x, y) => y[1] - x[1])[0][0]]));
}

// Copia un trozo de la original en el mismo sitio, con sus llamadas a donde toca; false si alguna no se sabe a dónde va
function copiar(suyo, nuestro, desde, largo, llamadas) {
  const nuevo = nuestro.slice();
  nuevo.set(suyo.subarray(desde, desde + largo), desde);
  for (let i = desde; i + 4 <= desde + largo; i += 2) {
    if (!esLlamada(suyo, i)) continue;
    const a = aDonde(suyo, i);
    if (a < 0 || a >= suyo.length) {
      if (!llamadas.has(a)) return false;
      ponerLlamada(nuevo, i, llamadas.get(a));
    }
    i += 2;
  }
  nuestro.set(nuevo.subarray(desde, desde + largo), desde);
  return true;
}

// ---------- Recordar ataques desde el menú ----------
//
// La función del hack que dice si un Pokémon tiene ataques que recordar: si contesta siempre que no, «Recordar» no sale en el
// menú del equipo. si: que salga (como en el hack) o que no. false: no se ha encontrado
const RECORDADOR = "???????? c258 002a 01d1 0020 7047 ??4b 1b68 9342 f9d1";
const PREGUNTA = "a323 9b00"; // sus dos primeras instrucciones
const NUNCA = "0020 7047"; // mov r0,#0; bx lr

export function ponerRecordador(arm9, si) {
  const i = buscar(arm9, RECORDADOR);
  if (i < 0) return false;
  arm9.set(bytesDe(si ? PREGUNTA : NUNCA), i);
  return true;
}

// ---------- El nivel tope ----------
//
// El hack no deja pasar de un nivel según las medallas (15 sin ninguna, 21, 28... y 74 con las ocho): recorta la experiencia
// de los combates y el Caramelo Raro no hace nada. Tras ganar la Liga, un guion pone su variable 0x5001 a 100 y ya no hay
// (./mezcla-guiones.js). La función cuenta las medallas, mira una tabla y se queda con lo mayor, eso o la variable: con la
// tabla a cero, no hay tope.
// La dirección de la tabla (una palabra detrás: ldr r2,[pc]) se cambia por lo lejos que está (add r2,pc), para volver a
// encontrarla en una ROM ya junta
const TOPE = "0023 30b5 6329 0dd8 1a00 0125 0400 d440 0132 2c40 1b19 082a f8d1 ????d35c 8b42 00d2 0b00 1800 30bd";
const TABLA_DEL_HACK = "0f15 1c22 262d 353a 4a";
const EN_LA_FUNCION = 26; // dónde pide la tabla
export const MEDALLAS = 9; // de ninguna a las ocho

function prepararTope(arm9) {
  const i = buscar(arm9, TOPE);
  const cerca = i >= 0 ? buscar(arm9.subarray(i, i + 0x400), TABLA_DEL_HACK) : -1;
  const pc = (EN_LA_FUNCION + 4) & ~3;
  if (cerca < 0 || i & 3 || cerca & 3) throw new Error(DISTINTA);
  arm9.set([(cerca - pc) >> 2, 0xa2], i + EN_LA_FUNCION);
  arm9.fill(0, i + cerca, i + cerca + MEDALLAS);
}

// Pone el tope en una ROM ya junta. niveles: el de cada número de medallas (nueve), o null para que no haya. false: no se puede
export function ponerTope(arm9, niveles) {
  const i = buscar(arm9, TOPE);
  if (i < 0 || arm9[i + EN_LA_FUNCION + 1] !== 0xa2) return false;
  const tabla = i + ((EN_LA_FUNCION + 4) & ~3) + arm9[i + EN_LA_FUNCION] * 4;
  for (let k = 0; k < MEDALLAS; k++) arm9[tabla + k] = niveles ? Math.max(1, Math.min(100, niveles[k])) : 0;
  return true;
}
