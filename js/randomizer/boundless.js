// ---------- Pokémon Boundless Black 2 (hack de Negro 2): lo que tiene distinto ----------
//
// Casi todo va como en Negro 2 (los mismos archivos con el mismo formato); lo que cambia:
//   · Sus números de especie: del 1 al 649, los de siempre; del 650 al 709, vacíos; del 710 al 1085, los de 6.ª a 9.ª
//     generación en otro orden (ESPECIES). La web trabaja con los nacionales: se traducen al leer y al escribir.
//   · Las habilidades, de 16 bits: el byte alto de cada una en 0x35-0x37 de los datos de la especie, si en 0x39-0x3B
//     está la marca «B2» 1.
//   · Los estáticos y los regalos: sus scripts no son los de Negro 2, así que se buscan por la orden que los da
//     (estaticosBoundless).
//   · Los dibujos de las especies nuevas (para la pantalla de elegir inicial) van detrás de todos los de Negro 2.
//   · Sus objetos (del 639 al 1178: megapiedras, mentas, objetos de 6.ª a 9.ª, MT96 en adelante...), sus MT de la 96 en
//     adelante y su MO07 (otra tabla y otro archivo de compatibilidad) y sus tiendas (de la 80 a la 102, con precios):
//     se randomizan como los de Negro 2.
//   · No deja usar la Bolsa contra entrenadores si la dificultad no es Fácil: se puede quitar (abrirBolsa).
// Sacado comparando con Negro 2, con lo que cambia el randomizer del propio hack (CoachDex) y con su código. Mirado con la
// v1.0.9 (hasta la MT119) y con la de finales de 2026 (hasta la MT194): lo que va en otro sitio, se busca.

import { formaDestino } from "./formas.js";

// Especie nacional de cada número del hack, del 710 al 1085
const ESPECIES = [
  656, 657, 658, 661, 662, 663, 669, 670, 671, 674, 675, 742, 743, 744, 745, 819, 820, 862, 919, 920,
  921, 922, 923, 928, 929, 930, 980, 690, 691, 751, 752, 767, 768, 833, 834, 846, 847, 938, 939, 960,
  961, 672, 673, 749, 750, 821, 822, 823, 827, 828, 915, 916, 917, 918, 926, 927, 940, 941, 781, 659,
  660, 831, 832, 835, 836, 682, 683, 734, 735, 771, 965, 966, 684, 685, 837, 838, 839, 702, 731, 732,
  733, 736, 737, 738, 843, 844, 872, 873, 932, 933, 934, 667, 668, 694, 695, 924, 925, 759, 760, 650,
  651, 652, 653, 654, 655, 686, 687, 950, 764, 757, 758, 747, 748, 779, 863, 852, 853, 878, 879, 848,
  849, 935, 936, 937, 957, 958, 959, 904, 753, 754, 856, 857, 858, 714, 715, 850, 851, 707, 777, 944,
  945, 969, 970, 903, 859, 860, 861, 962, 948, 949, 692, 693, 829, 830, 870, 845, 871, 677, 678, 942,
  943, 755, 756, 778, 704, 705, 706, 876, 968, 703, 769, 946, 840, 664, 665, 666, 953, 824, 825, 826,
  877, 955, 956, 967, 696, 697, 854, 855, 761, 762, 763, 679, 680, 681, 999, 1000, 954, 739, 740, 766,
  813, 814, 815, 868, 869, 676, 710, 711, 708, 709, 951, 952, 701, 700, 981, 973, 971, 972, 774, 741,
  931, 776, 884, 775, 885, 886, 887, 963, 964, 746, 977, 978, 782, 783, 784, 875, 780, 688, 689, 976,
  712, 713, 841, 842, 983, 975, 883, 882, 902, 897, 717, 786, 892, 698, 699, 890, 788, 719, 1015, 787,
  773, 802, 896, 900, 795, 724, 770, 722, 723, 725, 726, 727, 728, 729, 730, 810, 811, 812, 816, 817,
  818, 906, 907, 908, 909, 910, 911, 912, 913, 914, 716, 791, 792, 888, 889, 998, 1007, 1008, 718, 899,
  979, 901, 785, 801, 1001, 1003, 1004, 794, 793, 865, 1018, 721, 765, 864, 866, 880, 881, 996, 997, 1016,
  905, 982, 807, 974, 1011, 1013, 1019, 796, 797, 798, 799, 803, 804, 805, 806, 808, 809, 893, 898, 947,
  1012, 1017, 789, 790, 800, 984, 985, 986, 987, 988, 989, 1005, 1009, 1020, 1021, 720, 772, 867, 874, 891,
  894, 895, 990, 991, 992, 993, 994, 995, 1002, 1006, 1010, 1014, 1022, 1023, 1024, 1025
];
const PRIMERA_NUEVA = 710;
export const ULTIMA_DEL_HACK = PRIMERA_NUEVA + ESPECIES.length - 1; // 1085
const DEL_HACK = new Map(ESPECIES.map((nacional, k) => [nacional, PRIMERA_NUEVA + k]));

// Número del hack -> nacional (0 si no es una especie: los huecos y las formas)
export function delJuego(id) {
  if (id >= 1 && id <= 649) return id;
  return ESPECIES[id - PRIMERA_NUEVA] || 0;
}
// Nacional -> número del hack
export function alJuego(nacional) {
  if (nacional >= 1 && nacional <= 649) return nacional;
  return DEL_HACK.get(nacional) || 0;
}
export const especieDelHack = (id) => delJuego(id) > 0;

// Los dibujos de cada especie (a/0/0/4, 20 archivos por especie): los de las nuevas, detrás de los 15065 de Negro 2
export const dibujoDe = (id) => (id >= PRIMERA_NUEVA ? 15065 + (id - PRIMERA_NUEVA) * 20 : id * 20);

// ---------- Los objetos ----------
//
// Del 1 al 638, los de Negro 2. Del 639 al 1178, los suyos (sacado de su lista de objetos, la de datos/partida-boundless.json):
// en tramos [primero del hack, su número en la web (el de las 6.ª a 9.ª generación; los que solo tiene el hack, 40000 + el
// suyo), categoría (vacía: la que tiene ese número en la 7.ª generación), es clave (1), cuántos seguidos].
// Las categorías son las de PokeAPI (./datos.js decide con ellas cuáles salen al randomizar).
const TRAMOS_OBJETOS = [
  [639, 656, "", 0, 30], [669, 752, "", 0, 13], [682, 767, "", 0, 4], [686, 40686, "mega-stones", 0, 45], [731, 1611, "evolution", 0, 1],
  [732, 647, "", 0, 1], [733, 646, "", 0, 1], [734, 1117, "evolution", 0, 1], [735, 1116, "evolution", 0, 1], [736, 40736, "evolution", 0, 4],
  [740, 849, "evolution", 0, 1], [741, 1692, "evolution", 0, 1], [742, 40742, "held-items", 0, 1], [743, 1691, "evolution", 0, 1],
  [744, 1253, "evolution", 0, 1], [745, 40745, "evolution", 0, 1], [746, 1109, "evolution", 0, 1], [747, 40747, "evolution", 0, 2],
  [749, 1231, "nature-mints", 0, 21], [770, 40770, "vitamins", 0, 1], [771, 1606, "vitamins", 0, 1], [772, 1777, "species-specific", 0, 2],
  [774, 1103, "species-specific", 0, 2], [776, 40776, "species-specific", 0, 4], [780, 765, "", 1, 1], [781, 904, "", 0, 17], [798, 644, "", 0, 1],
  [799, 943, "", 1, 2], [801, 40801, "gameplay", 1, 2], [803, 879, "", 0, 1], [804, 1590, "gameplay", 1, 1], [805, 40805, "gameplay", 1, 1],
  [806, 853, "", 1, 4], [810, 40810, "evolution", 0, 1], [811, 795, "", 0, 2], [813, 640, "", 0, 1], [814, 1120, "held-items", 0, 1],
  [815, 639, "", 0, 1], [816, 650, "", 0, 1], [817, 1582, "evolution", 0, 1], [818, 1592, "evolution", 0, 1], [819, 881, "", 0, 4],
  [823, 40823, "vitamins", 0, 1], [824, 40824, "held-items", 0, 1], [850, 40850, "mega-stones", 0, 31], [881, 40881, "gameplay", 1, 5], [886, 923, "", 0, 1],
  // (el Caramelo Raro infinito del hack no sale ni se mueve)
  [887, 40887, "gameplay", 0, 1], [1000, 41000, "status-cures", 0, 1], [1001, 773, "", 1, 1], [1002, 41002, "gameplay", 1, 3],
  [1024, 690, "all-machines", 0, 5], [1029, 41029, "all-machines", 0, 94], [1178, 737, "all-machines", 0, 1]
];
export const ULTIMO_OBJETO = 1178;
export const PRIMERO_NUEVO = 639; // del 639 en adelante, los que no hay en la 5.ª generación
const CLAVE = 8; // el bolsillo de los objetos clave en las tablas de ./datos.js

// Número de la web de un objeto del hack (para la bolsa y el analizador: tablaMT)
const WEB_DE = new Map();
for (const [desde, web, , , cuantos] of TRAMOS_OBJETOS) for (let k = 0; k < cuantos; k++) WEB_DE.set(desde + k, web + k);
export const objetoWeb = (id) => (id <= 638 ? id : WEB_DE.get(id) || 0);

// La tabla de objetos de ./datos.js con los números del hack: [categoría, precio, bolsillo]. Los de Negro 2 y los que
// tienen número de la 7.ª generación, como en PokeAPI; los demás, con su precio de la ROM (precios: en decenas)
export function tablaObjetosBoundless(datosObjetos, precios) {
  const tabla = {};
  for (let id = 1; id <= 638; id++) if (datosObjetos.objetos[id]) tabla[id] = datosObjetos.objetos[id];
  const g7 = (datosObjetos.objetosGen && datosObjetos.objetosGen[7]) || {};
  for (const [desde, web, categoria, clave, cuantos] of TRAMOS_OBJETOS) {
    for (let k = 0; k < cuantos; k++) {
      const id = desde + k;
      const suyo = g7[web + k];
      const precio = suyo && suyo[1] ? suyo[1] : (precios[id] || 0) * 10;
      tabla[id] = [categoria || (suyo ? suyo[0] : "gameplay"), precio, clave ? CLAVE : (suyo ? suyo[2] : 0)];
    }
  }
  return tabla;
}

// Las MT: las 95 de Negro 2 (328-419 y 618-620) y las suyas (MT96-119, del 1024 al 1047; en las versiones nuevas, hasta
// la MT194, el 1122)
const PRIMERA_MT = 1024;
const MO07 = 1178;
const rango = (desde, cuantos) => Array.from({ length: cuantos }, (_, k) => desde + k);
export const mtDelHack = (suyas) => [...rango(328, 92), ...rango(618, 3), ...rango(PRIMERA_MT, suyas)];

// Quién megaevoluciona y con qué megapiedra (números del hack): las de X / Y y Rubí Omega / Zafiro Alfa, las suyas (de
// Leyendas Z-A) y las «G» (las de los Gigamax)
export const MEGAS_BOUNDLESS = [
  [3, [642, 856]], [6, [643, 661, 854]], [9, [644, 857]], [12, [855]], [15, [685]], [18, [679]], [25, [850]], [26, [715, 716]], [36, [686]],
  [52, [858]], [65, [662]], [68, [851]], [71, [687]], [80, [677]], [94, [639, 859]], [99, [860]], [115, [658]], [121, [688]], [127, [654]],
  [130, [659]], [131, [861]], [133, [853]], [142, [655]], [143, [852]], [149, [689]], [150, [645, 646]], [154, [690]], [160, [691]],
  [181, [641]], [208, [678]], [212, [653]], [214, [663]], [227, [692]], [229, [649]], [248, [652]], [254, [670]], [257, [647]], [260, [669]],
  [282, [640]], [302, [671]], [303, [664]], [306, [650]], [308, [648]], [310, [665]], [319, [676]], [323, [682]], [334, [672]], [354, [651]],
  [358, [717]], [359, [660, 718]], [362, [680]], [373, [684]], [376, [675]], [380, [667]], [381, [668]], [398, [719]], [428, [683]],
  [445, [666, 720]], [448, [656, 721]], [460, [657]], [475, [673]], [478, [693]], [485, [694]], [491, [695]], [500, [696]], [530, [697]],
  [531, [674]], [545, [698]], [560, [699]], [569, [862]], [604, [700]], [609, [701]], [623, [722]], [652, [702]], [655, [703]], [658, [704]],
  [668, [705]], [670, [706]], [678, [723]], [687, [707]], [689, [708]], [691, [709]], [701, [710]], [718, [711]], [719, [681]], [740, [724]],
  [768, [725]], [780, [712]], [801, [726]], [807, [713]], [809, [863]], [812, [864]], [815, [865]], [818, [866]], [823, [867]], [826, [868]],
  [834, [869]], [839, [870]], [844, [871]], [849, [877]], [851, [874]], [858, [872]], [861, [875]], [869, [879]], [870, [714]], [879, [876]],
  [884, [873]], [892, [878]], [952, [727]], [970, [730]], [978, [729]], [998, [728]], [1024, [880]]
];

// ---------- Las MT96 en adelante y la MO07 ----------
//
// Qué enseña cada una: una tabla suya en el programa principal (en lo que se copia a la memoria al arrancar), una fila
// por máquina: [objeto u16] [ataque u16] y el nº de máquina y el de MT. Las MT, seguidas desde la 96, y al final la MO07.
// En la v1.0.9 son 24 MT en filas de 6 bytes; en las nuevas, 99 en filas de 8. Se busca por los objetos.
// Quién puede aprenderlas: el archivo «TML1» de a/0/2/5 (el 1535 en la v1.0.9; detrás de sus dibujos): «TML1» [n.º de
// datos de especie u16] [bytes por fila u16] y una fila de bits por máquina, del 101 al 254, con un bit por dato de
// especie (n.º del hack, formas incluidas). Las MT96 en adelante son las máquinas de la 101 en adelante; la MO07, la 254.
// Sacado de su código (lo que se usa con las máquinas de más de 100).
const MINIMO_MT = 24;
export const FILA_MO07 = 153;

// Dónde está la tabla, lo que mide cada fila y cuántas MT lleva; null si no se encuentra
export function tablaMTExtra(arm9) {
  for (const paso of [8, 6]) {
    for (let i = 0; i + MINIMO_MT * paso + 2 <= arm9.length; i += 2) {
      let k = 0;
      while (u16(arm9, i + k * paso) === PRIMERA_MT + k) k++;
      if (k >= MINIMO_MT && u16(arm9, i + k * paso) === MO07) return { sitio: i, paso, cuantas: k };
    }
  }
  return null;
}

// Su archivo de compatibilidad en a/0/2/5 (-1 si no está)
export const archivoCompat = (archivos) => archivos.findIndex((a) => a.length >= 8 && u16(a, 0) === 0x4d54 && u16(a, 2) === 0x314c);

// La fila de bits de una máquina en el archivo «TML1»: get/set del bit de un dato de especie
export function compatExtra(archivo) {
  if (!archivo || archivo.length < 8 || u16(archivo, 0) !== 0x4d54 || u16(archivo, 2) !== 0x314c) return null;
  const cuantos = u16(archivo, 4);
  const ancho = u16(archivo, 6);
  const sitio = (fila, especie) => 8 + fila * ancho + (especie >> 3);
  return {
    cuantos,
    leer: (fila, especie) => especie < cuantos && (archivo[sitio(fila, especie)] >> (especie & 7)) & 1,
    poner: (fila, especie, si) => {
      if (especie >= cuantos) return;
      const i = sitio(fila, especie);
      archivo[i] = si ? archivo[i] | (1 << (especie & 7)) : archivo[i] & ~(1 << (especie & 7));
    }
  };
}

// ---------- De quién viene cada uno ----------
//
// El archivo de a/0/2/5 que va detrás del de las MT: por dato de especie (formas incluidas), un u16 con su preevolución [especie | forma << 11]; las
// formas sin una propia (las megas), la de su especie. Al recordar movimientos, el hack ofrece los de ese Pokémon y los del
// anterior: con las evoluciones al azar hay que rehacerlo o recordarían los de quien ya no viene

export function escribirPrevias(archivos, datos) {
  const { especies, formas } = datos;
  const deMT = archivoCompat(archivos);
  const tabla = deMT >= 0 && archivos[deMT + 1];
  if (!tabla) return;
  // Las especies que solo vienen de una forma (Obstagoon, de Linoone de Galar)
  const existe = new Set(formas.map((f) => `${f.id}/${f.forma}`));
  const deForma = new Map();
  for (const f of formas) {
    for (const evo of f.evoluciones) if (!existe.has(`${evo.especie}/${formaDestino(datos, f, evo)}`) && !deForma.has(evo.especie)) deForma.set(evo.especie, f);
  }
  const deEspecie = (id) => especies[especies[id].previa] || deForma.get(id);
  const valorDe = (e) => (e ? alJuego(e.id) | ((e.entrada ? e.forma : 0) << 11) : 0);
  const poner = (entrada, valor) => {
    if (entrada * 2 + 2 > tabla.length) return;
    tabla[entrada * 2] = valor & 0xff;
    tabla[entrada * 2 + 1] = valor >> 8;
  };
  for (const e of especies) if (e) poner(alJuego(e.id), valorDe(deEspecie(e.id)));
  for (const f of formas) poner(f.entrada, valorDe(f.previaDe || deEspecie(f.id)));
}

// ---------- La octava evolución de Eevee ----------
//
// En la tabla de evoluciones caben 7 y Eevee tiene 8: la última la pone el programa, en la función que lee las de cada
// Pokémon (la de Vaporeon, con la Piedra Agua). Para poder cambiarla como las demás, se reescribe el final de esa función
// (octava): lo que añade queda en una fila que se puede leer y escribir.
//   movs r1,#0x6f; mov r6,r0; ...; cmp r6,#0x85 (Eevee); bne → 7; ...; fila 8 = [método 8, objeto 0x54, especie 0x86]
const EEVEE = 133;
const OCTAVA = "6f21060028 00fff7????002801d0072070bd852efbd154230820a38532336085e385f5e7".replace(/ /g, "");
//   cmp r0,#0x85; beq SI; movs r0,#7; pop {r4-r6,pc}; SI: ldr r3,=[dato | especie << 16]; strh r3,[r4,#0x2c]; lsrs r3,#16;
//   strh r3,[r4,#0x2e]; movs r0,#método; strh r0,[r4,#0x2a]; movs r0,#8; pop {r4-r6,pc}; nop; la fila (u32)
const OCTAVA_NUESTRA = "852801d0072070bd044ba3851b0ce385??206085082070bdc046????????";
const MISMO_SITIO = 36; // lo que ocupa (las dos)

// { en: qué especie la tiene, metodo, dato, valor (la especie, con la forma en los bits de arriba) } o null
export function leerOctavaEvolucion(arm9) {
  const suya = buscarConHuecos(arm9, OCTAVA);
  if (suya >= 0) return { en: EEVEE, metodo: arm9[suya + 24], dato: arm9[suya + 22], valor: arm9[suya + 22] + arm9[suya + 28] };
  const i = buscarConHuecos(arm9, OCTAVA_NUESTRA);
  const u16 = (sitio) => arm9[sitio] | (arm9[sitio + 1] << 8);
  return i < 0 ? null : { en: EEVEE, metodo: arm9[i + 16], dato: u16(i + 26), valor: u16(i + 28) };
}

export function ponerOctavaEvolucion(arm9, { metodo, dato, valor }) {
  const suya = buscarConHuecos(arm9, OCTAVA);
  const i = suya >= 0 ? suya : buscarConHuecos(arm9, OCTAVA_NUESTRA);
  if (i < 0 || i % 4 !== 2) throw new Error("No se han encontrado las evoluciones de Eevee en esta versión de Boundless.");
  if (suya >= 0) for (let k = 0; k < MISMO_SITIO; k += 2) arm9.set([0xc0, 0x46], i + k); // (lo que sobra, sin nada)
  arm9.set(OCTAVA_NUESTRA.match(/../g).map((x) => (x === "??" ? 0 : parseInt(x, 16))), i);
  arm9[i + 16] = metodo;
  arm9.set([dato & 0xff, dato >> 8, valor & 0xff, valor >> 8], i + 26);
}

// ---------- La Bolsa en los combates contra entrenadores ----------
//
// El hack la bloquea si la dificultad (la del Sistema Clave: 0 Fácil, 1 Normal, 2 Reto) no es Fácil: envuelve la
// función del combate que dice si se puede usar la Bolsa (la que mira si es contra un entrenador, en el metro o por
// conexión) con una suya que, contra un entrenador, devuelve 0 en Normal y en Reto. Con el parche, la suya
// devuelve lo mismo que la original (un salto tras su primera llamada). La otra regla del hack con la misma
// comprobación (el estilo de combate «Fijo», sin preguntar si cambias de Pokémon) se queda como está.
//   push {r4-r6,lr}; ldr r3; mov r5,r0; blx r3; subs r4,r0,#0; beq FIN; mov r0,r5 (→ b FIN); ldr r3; blx r3;
//   cmp r0,#1; bne FIN; ... ; FIN: mov r0,r4; pop {r4-r6,pc}
const BOLSA = "70b5??4b05009847041e??d02800??4b98470128??d12800??4b98470028??d1??f7??ff4342584140420440200070bd";
const BOLSA_ABIERTA = BOLSA.slice(0, 24) + "0ee0" + BOLSA.slice(28);

// Dónde empieza el patrón («??», cualquier byte): -1 si no está y -2 si está más de una vez. paso: cada cuántos bytes se mira
export function buscarConHuecos(bytes, patron, paso = 2) {
  const p = patron.match(/../g).map((x) => (x === "??" ? -1 : parseInt(x, 16)));
  let sitio = -1;
  for (let i = 0; i + p.length <= bytes.length; i += paso) {
    if ((p[0] >= 0 && bytes[i] !== p[0]) || !p.every((b, k) => b < 0 || bytes[i + k] === b)) continue;
    if (sitio >= 0) return -2;
    sitio = i;
  }
  return sitio;
}

// Cambia el programa principal (descomprimido); false si ya estaba hecho
export function abrirBolsa(arm9) {
  if (buscarConHuecos(arm9, BOLSA_ABIERTA) >= 0) return false;
  const i = buscarConHuecos(arm9, BOLSA);
  // El «beq FIN» (en +10) tiene que saltar al «mov r0,r4» del final (+44)
  if (i < 0 || arm9[i + 10] !== 0x0f) throw new Error("No se ha encontrado el bloqueo de la Bolsa en esta versión de Boundless.");
  arm9[i + 12] = 0x0e; // b +0x1c → FIN
  arm9[i + 13] = 0xe0;
  return true;
}

// ---------- Los ataques de un solo Pokémon, para todos ----------
//
// Rueda Aural solo le funciona a Morpeko (con otro, «No afecta a...») y Cerco Dimensión, a Hoopa desatado. Lo miran sus rutinas,
// en la pieza de los ataques nuevos, que va dentro de a/0/6/5. Aquí se les quita. Lo demás de cada ataque queda igual.
const EXCLUSIVOS = {
  //   ...ldr r3,=la especie de Morpeko; cmp r0,r3; beq FIN; mov r1,#1; mov r0,#0x40 (no afecta)...
  783: { patron: "70b50320??4b0c00150098470100a8420bd1??4b20009847??4b9847??4b984203d001214020??4b984770bd", en: 32, pon: 0xe003 }, // b FIN
  //   ...ldr r3,=Hoopa desatado; cmp r0,r3; beq ...; mov r0,#0x22; blx r5; cmp r0,#0; beq FALLA; pop
  621: { patron: "70b50220??4d0c001600a8470100b0420cd12000??4b9847??4b04009847??4b984204d02220a847002807d070bd", en: 42, pon: 0x46c0 } // nada
};

// Devuelve los que ya puede usar cualquiera (los que esta versión del hack no lleva como se espera, no)
export function abrirExclusivos(rom) {
  const pieza = rom.archivo("a/0/6/5");
  const abiertos = Object.entries(EXCLUSIVOS).filter(([, { patron, en, pon }]) => {
    const hecho = [pon & 0xff, pon >> 8];
    const i = buscarConHuecos(pieza, patron.slice(0, en * 2) + "????" + patron.slice(en * 2 + 4));
    if (i < 0) return false;
    const ahora = pieza.subarray(i + en, i + en + 2);
    const suyo = patron.slice(en * 2, en * 2 + 4).match(/../g).map((x) => parseInt(x, 16));
    if (![hecho, suyo].some((x) => x.every((b, k) => ahora[k] === b))) return false;
    ahora.set(hecho);
    return true;
  }).map(([id]) => Number(id));
  if (!rom.esIgual("a/0/6/5", pieza)) rom.cambiar("a/0/6/5", pieza);
  return abiertos;
}

// ---------- La dificultad, como si no estuviera ----------
//
// Para la mezcla con Negro 2 / Blanco 2 (./mezcla-gen5.js): la función del hack que dice si la dificultad no es Fácil (la que
// miran sus dos reglas: la Bolsa contra entrenadores y el estilo de combate «Fijo»), siempre que no. Con eso, las dos van
// como en Negro 2; lo demás de la dificultad es lo del juego.
//   ldr r3; push {r4,lr}; ldr r0,[r3]; cmp r0,#0; beq FIN; ... subs r3,r0,#1; sbcs r0,r3; FIN: pop {r4,pc}
const DIFICULTAD = "08 4b 10 b5 18 68 00 28 0b d0 07 4b 98 47 00 28 07 d0 06 4b 98 47 06 4b 98 47 06 4b 98 47 43 1e 98 41 10 bd".replace(/ /g, "");

export function apagarDificultad(arm9) {
  const i = buscarConHuecos(arm9, DIFICULTAD);
  if (i < 0) throw new Error("Esta versión de Boundless Black 2 es distinta de las que conoce la web.");
  arm9.set([0x00, 0x20, 0x70, 0x47], i); // mov r0,#0; bx lr
}

// ---------- Los estáticos y los regalos ----------
//
// Se buscan en todos los scripts (menos los de las iniciales y los objetos) por la orden que los da:
//   0x174 combate         [especie] [nivel] [...]
//   0x297 combate (forma) [especie] [nivel] [forma]
//   0x10C / 0x10E regalo  [variable] [especie] [forma] [nivel]
//   0x122 regalo al PC    [variable] [especie] [forma] [nivel]   (el mismo, cuando no cabe en el equipo)
//   0x10F huevo           [variable] [especie]
//   0x2EA regalo (Zorua)  [variable] [especie] [nivel]
// y los fósiles: «fijar 0x8023 = especie» en el script que da el Pokémon de esa variable, y otros que también la llevan en
// una variable (EN_VARIABLE). Los combates, de nivel 5 o
// más (o con el nivel en una variable, como los Foongus que se hacen pasar por un objeto): así no se confunde con una
// de esas órdenes un número cualquiera. En cada script, los de la misma especie son un mismo estático (el mismo
// Pokémon en varias ramas del script), y también cambia su grito («ab 00 [especie]») en ese script.
// Comprobado con la ROM: salen todos los que cambia CoachDex y 25 más (huevos, fósiles, formas, Zorua, Eevee...).
const SALTAR = new Set([854, 1240, 1241]);
const u16 = (b, i) => b[i] | (b[i + 1] << 8);

// Los que llevan la especie en una variable: el script, la variable, dónde se le da cada especie («fijar variable = especie»;
// la misma variable se usa para otras cosas en otras partes del script: esas no) y las órdenes que lo dan
const EN_VARIABLE = [
  // Solgaleo o Lunala, en el Boquete Gigante y en el Laboratorio P+P
  { script: 464, variable: 0x8025, fijar: [0x20f, 0x22c], ordenes: [0x24f] },
  { script: 478, variable: 0x8024, fijar: [0xac8, 0xadb], ordenes: [0xb72, 0xb03] },
  // El huevo de Cástor (Mareep, Wooper o Slugma), en Ciudad Malva
  { script: 1487, variable: 0x8026, fijar: [0x198, 0x1ce, 0x204], ordenes: [0x294] },
  // Los premios del casino (sus nombres en el menú: textosPremios, en ./perfiles-gen5.js)
  { script: 1717, variable: 0x8004, fijar: [0x4b8, 0x4d1, 0x4ea, 0x503, 0x51c, 0x52f], ordenes: [0x5b2] }
];
// Dónde va cada cosa en cada orden, desde su principio (especie, nivel y forma)
const CAMPOS = { 0x174: [2, 4], 0x10c: [4, 8, 6], 0x10e: [4, 8, 6], 0x122: [4, 8, 6], 0x10f: [4] };

export function estaticosBoundless(scripts) {
  const grupos = new Map();
  const anadir = (archivo, tipo, especie, nivel, forma) => {
    const clave = `${archivo}:${u16(scripts[archivo], especie)}`;
    if (!grupos.has(clave)) grupos.set(clave, { nombre: `script ${archivo}`, archivo, especie: [], nivel: [], forma: [], huevo: tipo === "huevo" });
    const g = grupos.get(clave);
    g.especie.push([archivo, especie]);
    if (nivel !== undefined) g.nivel.push([archivo, nivel]);
    if (forma !== undefined) g.forma.push([archivo, forma]);
  };
  const vale = (s, i) => especieDelHack(u16(s, i));
  const nivel = (s, i, min) => s[i] >= min && s[i] <= 100 && s[i + 1] === 0;
  const variable = (s, i) => s[i + 1] === 0x80;
  const forma = (s, i) => s[i] < 32 && s[i + 1] === 0;
  scripts.forEach((s, archivo) => {
    if (SALTAR.has(archivo) || !s) return;
    let fosiles = -1; // dónde va el nivel del regalo que sale de 0x8023
    for (let i = 0; i + 10 <= s.length; i++) {
      const orden = u16(s, i);
      if (orden === 0x174 && vale(s, i + 2) && (nivel(s, i + 4, 5) || variable(s, i + 4))) anadir(archivo, "combate", i + 2, nivel(s, i + 4, 5) ? i + 4 : undefined);
      else if (orden === 0x297 && vale(s, i + 2) && nivel(s, i + 4, 5) && forma(s, i + 6)) anadir(archivo, "combate", i + 2, i + 4, i + 6);
      else if ((orden === 0x10c || orden === 0x10e) && variable(s, i + 2) && u16(s, i + 4) === 0x8023 && nivel(s, i + 8, 1)) fosiles = i + 8;
      else if ((orden === 0x10c || orden === 0x10e || orden === 0x122) && variable(s, i + 2) && vale(s, i + 4) && forma(s, i + 6) && nivel(s, i + 8, 1)) anadir(archivo, "regalo", i + 4, i + 8, i + 6);
      else if (orden === 0x10f && variable(s, i + 2) && vale(s, i + 4)) anadir(archivo, "huevo", i + 4);
      else if (orden === 0x2ea && variable(s, i + 2) && vale(s, i + 4) && nivel(s, i + 6, 1)) anadir(archivo, "regalo", i + 4, i + 6);
    }
    if (fosiles >= 0) {
      for (let i = 0; i + 6 <= s.length; i++) {
        if (u16(s, i) === 0x28 && u16(s, i + 2) === 0x8023 && vale(s, i + 4)) anadir(archivo, "regalo", i + 4, fosiles);
      }
    }
  });
  for (const { script, variable: v, fijar, ordenes } of EN_VARIABLE) {
    const s = scripts[script];
    if (!s) continue;
    const suyas = ordenes.filter((i) => CAMPOS[u16(s, i)] && u16(s, i + CAMPOS[u16(s, i)][0]) === v);
    if (suyas.length !== ordenes.length) continue; // (un script distinto: se deja)
    for (const i of fijar) {
      if (u16(s, i) !== 0x28 || u16(s, i + 2) !== v || !vale(s, i + 4)) continue;
      const [, deNivel] = CAMPOS[u16(s, suyas[0])];
      anadir(script, u16(s, suyas[0]) === 0x10f ? "huevo" : "regalo", i + 4, deNivel && suyas[0] + deNivel);
      const g = grupos.get(`${script}:${u16(s, i + 4)}`);
      for (const orden of suyas) if (CAMPOS[u16(s, orden)][2]) g.forma.push([script, orden + CAMPOS[u16(s, orden)][2]]);
    }
  }
  // Su grito en el mismo script
  for (const g of grupos.values()) {
    const s = scripts[g.archivo];
    const especie = u16(s, g.especie[0][1]);
    for (let i = 0; i + 6 <= s.length; i++) {
      if (u16(s, i) === 0xab && u16(s, i + 2) === especie && u16(s, i + 4) === 0) g.especie.push([g.archivo, i + 2]);
    }
  }
  return [...grupos.values()];
}
