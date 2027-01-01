// ---------- Blanco 2 / Negro 2 con lo de la 6.ª a la 9.ª generación ----------
//
// De la ROM de Blanco 2 (o Negro 2) de cada uno sale la misma aventura con los Pokémon, los ataques, las habilidades, los
// objetos y las megaevoluciones de las generaciones de después. Lo nuevo es de Pokémon Boundless Black 2, un hack de Negro 2
// que su autor reparte como parche: se baja de su repositorio y se aplica aquí, en el navegador (./mezcla-parche.js).
//
// Se parte de la ROM que sale del parche (su programa es el que sabe de todo lo nuevo) y se le devuelve lo del juego:
//   · Todos los archivos que no hacen falta para lo nuevo: mapas, zonas, guiones, entrenadores, salvajes, intercambios,
//     textos, rótulos, la ropa del protagonista, la película del principio... En los que el hack añade algo detrás
//     (CON_ANADIDOS, TABLAS), los primeros son los del juego. Enteros, del hack, solo los de DEL_HACK.
//   · La versión (el hack es Negro 2).
//   · Los Pokémon, ataques y evoluciones de siempre, con sus números de la 5.ª generación (devolverPokemon y las demás).
//   · Los extras del programa que no son de lo nuevo: ./mezcla-programa.js.
// Y los objetos nuevos se ponen a la venta en los Centros Pokémon: ./mezcla-tiendas.js.
// Se queda del hack: los datos de lo nuevo (Pokémon, formas, ataques, habilidades, objetos y megas), sus dibujos, iconos,
// sonidos y animaciones, los ataques que aprende cada uno al subir de nivel (los de siempre también: así aprenden de los
// nuevos), el tipo hada (en los que hoy lo tienen, y en la tabla de tipos) y los dibujos de los tipos.
// Los textos de lo nuevo y el icono del tipo hada los pone la web en el idioma de cada ROM: ./mezcla-textos.js y
// ./mezcla-iconos.js.
// Dos cosas del hack se quedan como opción, y se eligen al randomizar (./juego-gen5.js): el Pokémon que te sigue por el mapa
// (./mezcla-guiones.js) y el nivel tope por medallas (./mezcla-programa.js).
//
// La ROM que sale lleva el código del hack (con él, los emuladores le dan el tamaño de partida que necesita: 1 MB) y el
// título marcado, «POKEMON W2+9» o «POKEMON B2+9» (./perfiles-gen5.js, esMezcla). Sacado comparando las dos ROM archivo por
// archivo y jugando a lo que sale.

import { leerNarc, crearNarc } from "./rom-nds.js";
import { montarHack, ponerOverlays, NO_VALE } from "./mezcla-parche.js";
import { prepararGuiones } from "./mezcla-guiones.js";
import { limpiarPrograma } from "./mezcla-programa.js";
import { venderLoNuevo } from "./mezcla-tiendas.js";
import { ponerOctavaEvolucion } from "./boundless.js";
import { juntarTextos } from "./mezcla-textos.js";
import { ICONOS, ponerIconos } from "./mezcla-iconos.js";

// Los que son enteros los del hack: cuántos dibujos hay, los de los que te siguen, los ataques por nivel y de huevo, los
// objetos, el sonido... (Las listas las usa también herramientas/generar-mezcla.mjs, para saber qué hace falta del hack: si
// cambian, hay que rehacer datos/mezcla-boundless.bin. Las letras, a/0/2/3, ese las trae aún, pero no se usan: son las
// inglesas, con «Lv.» en vez de «Nv.» y sin el guion)
export const DEL_HACK = [
  "a/0/1/0", "a/0/1/3", "a/0/1/8", "a/0/2/4", "a/0/5/9", "a/0/8/9", "a/1/0/2", "a/1/2/4", "a/1/4/9", "a/2/2/8", "a/2/8/3",
  "swan_sound_data.sdat"
];
// Los que llevan los del juego y, detrás, lo que añade el hack: dibujos, iconos, huellas, animaciones, objetos...
export const CON_ANADIDOS = [
  "a/0/0/4", "a/0/0/7", "a/0/1/1", "a/0/2/5", "a/0/3/0", "a/0/3/9", "a/0/4/8", "a/0/6/0", "a/0/6/3", "a/0/6/5", "a/0/6/8", "a/0/6/9",
  "a/0/7/2", "a/0/7/4", "a/0/8/3", "a/0/8/4", "a/1/0/8", "a/1/0/9", "a/1/1/6", "a/1/1/8", "a/1/3/2", "a/1/3/8", "a/1/5/8", "a/1/6/3",
  "a/1/6/5", "a/1/7/2", "a/1/7/4", "a/1/7/5", "a/1/7/6", "a/2/1/1", "a/2/1/2", "a/2/2/6", "a/2/3/4", "a/2/5/1", "a/2/5/2", "a/2/5/4",
  "a/2/5/5", "a/2/6/1", "a/2/6/8", "a/2/7/4", "a/2/8/2"
];
// Los que son una sola tabla, que el hack alarga: el principio, el del original. Desde dónde (en la de los dibujos del
// mapa, los 4 primeros bytes dicen cuántos hay: se quedan los del hack)
export const TABLAS = { "a/0/1/2": 0, "a/0/4/7": 4, "a/0/8/5": 0, "a/0/9/0": 0, "a/0/9/7": 0, "a/2/4/7": 0 };

// Los dibujos de los Pokémon que te siguen por el mapa. Cada uno, una textura con ocho (dos pasos por lado: arriba, abajo,
// izquierda y derecha) de 512 bytes. En el hack, dos los traen en otro orden y miran a donde no van (sus variocolores, bien):
// dónde está, en cada uno, el lado que toca (repasados todos)
const SEGUIDORES = "a/0/4/8";
const DE_LADO = { 2909: [2, 1, 0, 3], 3125: [2, 1, 3, 0] }; // el 862 y el 934 (Dreepy)
const LADO = 1024;

// Los datos que se juntan, cada uno a su manera
const POKEMON = "a/0/1/6";
const ATAQUES = "a/0/2/1";
const EVOLUCIONES = "a/0/1/9";
export const DATOS = [POKEMON, ATAQUES, EVOLUCIONES];
const ULTIMA_ESPECIE = 649;
const ULTIMA_HABILIDAD = 164;
const HADA = 17;

const TEXTOS = "a/0/0/2";
const GUIONES = "a/0/5/6"; // (y lo que hay que ponerles: ./mezcla-guiones.js)
const DONDE_VIVEN = "a/1/7/6"; // por especie, los mapas en que sale: de los nuevos, ninguno (los del hack son los suyos)

// El rótulo del comienzo, sobre la ciudad: un dibujo para «Edición Negra 2» y otro para «Edición Blanca 2» (cuál sale va en
// el programa, y el del hack es el de Negro 2: en Blanco 2, el suyo en los dos sitios)
const ROTULO = "a/1/5/9";
const ROTULO_NEGRA = 2;
const ROTULO_BLANCA = 3;

const VERSION = { IRE: 0x17, IRD: 0x16 }; // Negro 2 y Blanco 2, por dentro

// original: la ROM de Blanco 2 o Negro 2 ({ codigo, archivo(ruta) }, se lee por trozos: RomPorTrozos de ./rom-nds.js);
// parche, adaptacion y textos: lo que hace falta para lo nuevo (./nuevos.js lo trae). Devuelve la que sale (RomNDS)
export async function mezclar(original, { parche, adaptacion, textos }, alAvanzar = () => {}) {
  const version = VERSION[original.codigo.slice(0, 3)];
  if (!version) throw new Error("La ROM tiene que ser de Negro 2 o Blanco 2.");
  // (todos, no solo los de a/: lo que no se pone se queda a ceros, que del parche solo se saca lo que hace falta)
  const esSuyo = (ruta) => original.rutas.has(ruta) && !DEL_HACK.includes(ruta);
  original.adelantar([...adaptacion.partida.map(([ruta]) => ruta), ...[...original.rutas.keys()].filter(esSuyo)], [...adaptacion.overlays.keys()]);
  await alAvanzar(0.12);
  const hack = await montarHack(original, parche, adaptacion, (parte) => alAvanzar(0.18 + parte * 0.37));

  const juntar = {
    ...Object.fromEntries(CON_ANADIDOS.map((ruta) => [ruta, (suyo, delHack) => juntarArchivos(ruta, suyo, delHack)])),
    ...Object.fromEntries(Object.entries(TABLAS).map(([ruta, desde]) => [ruta, (suyo, delHack) => juntarTabla(suyo, delHack, desde)])),
    ...Object.fromEntries(Object.keys(ICONOS).map((ruta) => [ruta, (suyo, delHack) => ponerIconos(ruta, suyo, delHack, textos.hada)])),
    [TEXTOS]: (suyo) => juntarTextos(suyo, textos),
    [GUIONES]: (suyo) => cambiarNarc(suyo, prepararGuiones),
    [ROTULO]: (suyo) => (version === VERSION.IRD ? cambiarNarc(suyo, (a) => (a[ROTULO_NEGRA] = a[ROTULO_BLANCA])) : suyo),
    [POKEMON]: (suyo, delHack) => juntarDatos(suyo, delHack, devolverPokemon),
    [ATAQUES]: (suyo, delHack) => juntarDatos(suyo, delHack, devolverAtaque),
    [EVOLUCIONES]: (suyo, delHack) => juntarDatos(suyo, delHack, (suyas, nuevas) => devolverEvoluciones(suyas, nuevas, (fila) => (octava = fila)))
  };
  let octava = null; // la evolución que no cabe en la tabla (de Eevee)
  const rutas = [...hack.rutas.keys()].filter(esSuyo);
  // (los que se devuelven tal cual, enseguida; lo que tarda es lo que hay que juntar, según lo que ocupa)
  const cuesta = rutas.map((ruta) => (juntar[ruta] ? 200000 + hack.archivo(ruta).length : 200000));
  const todo = cuesta.reduce((suma, x) => suma + x, 0);
  let van = 0;
  for (const [i, ruta] of rutas.entries()) {
    await alAvanzar(0.55 + (0.36 * van) / todo);
    van += cuesta[i];
    const suyo = await original.archivo(ruta);
    const nuevo = juntar[ruta] ? juntar[ruta](suyo, hack.archivo(ruta)) : suyo;
    if (!hack.esIgual(ruta, nuevo)) hack.cambiar(ruta, nuevo);
  }
  venderLoNuevo(hack);
  // Los programas que se pasan a otras consolas, cada uno en su idioma
  for (const cual of ["dl_rom/child_r_", "dl_rom/child2_r_"]) {
    const [suyo, delHack] = [original, hack].map((rom) => [...rom.rutas.keys()].find((ruta) => ruta.startsWith(cual)));
    if (suyo && delHack) hack.cambiar(delHack, await original.archivo(suyo));
  }
  hack.ponerRotulo(await original.leerRotulo());
  hack.quitarParteDSi(); // (la del hack es la de la Negro 2 en inglés, y no iría con lo demás)

  await alAvanzar(0.92);
  await ponerOverlays(hack, original, adaptacion);
  await alAvanzar(0.97);
  const arm9 = hack.leerArm9();
  ponerVersion(arm9, version);
  const [metodo, dato, valor] = [0, 2, 4].map((o) => octava[o] | (octava[o + 1] << 8));
  ponerOctavaEvolucion(arm9, { metodo, dato, valor });
  await limpiarPrograma(arm9, hack, original, version);
  hack.escribirArm9(arm9);
  hack.ponerTitulo(version === VERSION.IRD ? "POKEMON W2+9" : "POKEMON B2+9");
  return hack;
}

function cambiarNarc(suyo, cambiar) {
  const narc = leerNarc(suyo);
  cambiar(narc.archivos);
  return crearNarc(narc);
}

function juntarArchivos(ruta, original, delHack) {
  const suyos = leerNarc(original).archivos;
  const narc = leerNarc(delHack);
  if (narc.archivos.length < suyos.length) throw new Error(NO_VALE);
  if (ruta === DONDE_VIVEN) narc.archivos.forEach((archivo) => archivo.fill(0));
  suyos.forEach((archivo, i) => (narc.archivos[i] = archivo));
  if (ruta === SEGUIDORES) for (const [i, orden] of Object.entries(DE_LADO)) enderezar(narc.archivos[i], orden);
  return crearNarc(narc);
}

// (BTX0: en 0x10, dónde empieza su TEX0; y en el 0x14 de este, dónde los dibujos)
function enderezar(archivo, orden) {
  const u32 = (i) => archivo[i] | (archivo[i + 1] << 8) | (archivo[i + 2] << 16) | (archivo[i + 3] << 24);
  const inicio = u32(0x10) + u32(u32(0x10) + 0x14);
  const antes = archivo.slice(inicio, inicio + LADO * orden.length);
  if (antes.length < LADO * orden.length) throw new Error(NO_VALE);
  orden.forEach((cual, k) => archivo.set(antes.subarray(cual * LADO, (cual + 1) * LADO), inicio + k * LADO));
}

function juntarTabla(original, delHack, desde) {
  const [suya] = leerNarc(original).archivos;
  const narc = leerNarc(delHack);
  if (narc.archivos[0].length < suya.length) narc.archivos[0] = suya;
  else narc.archivos[0].set(suya.subarray(desde), desde);
  // (los que llevan alguna más, como la de los sitios del mapa: también)
  leerNarc(original).archivos.slice(1).forEach((tabla, k) => {
    if (narc.archivos[k + 1].length >= tabla.length) narc.archivos[k + 1].set(tabla);
    else narc.archivos[k + 1] = tabla;
  });
  return crearNarc(narc);
}

// ---------- Los Pokémon, ataques y evoluciones de siempre ----------
//
// El hack les pone los números de hoy. Aquí, los de la ROM original (al randomizar se puede pedir otra generación, como en
// los demás juegos: ./generaciones.js), menos lo que hace falta para lo nuevo. devolver(suyo, delHack): el que queda

function juntarDatos(original, delHack, devolver) {
  const narc = leerNarc(delHack);
  leerNarc(original).archivos.forEach((suyo, i) => {
    if (suyo.length === narc.archivos[i].length) narc.archivos[i] = devolver(suyo, narc.archivos[i]);
  });
  return crearNarc(narc);
}

// Un Pokémon o una forma (76 bytes). Del hack: los tipos (solo cambia a hada), dónde están sus formas y cuántas tiene, y las
// habilidades que no había en la 5.ª (las tres van en 0x18, con lo que pasa de 255 en 0x35; 0x39 es la marca del hack)
function devolverPokemon(suyo, delHack) {
  const nuevo = suyo.slice();
  for (const i of [0x06, 0x07, 0x1c, 0x1d, 0x20]) nuevo[i] = delHack[i];
  for (let k = 0; k < 3; k++) {
    const suya = delHack[0x18 + k] | (delHack[0x35 + k] << 8);
    nuevo[0x18 + k] = suya > ULTIMA_HABILIDAD ? delHack[0x18 + k] : suyo[0x18 + k];
    nuevo[0x35 + k] = suya > ULTIMA_HABILIDAD ? delHack[0x35 + k] : 0;
    nuevo[0x39 + k] = delHack[0x39 + k];
  }
  return nuevo;
}

// Un ataque: el original, con el tipo hada si hoy lo tiene
function devolverAtaque(suyo, delHack) {
  const nuevo = suyo.slice();
  if (delHack[0] === HADA) nuevo[0] = HADA;
  return nuevo;
}

// Las evoluciones: siete de 6 bytes [cómo, con qué, en quién (los 5 bits altos, la forma)]. Las de siempre y, detrás, las que
// llevan a un Pokémon nuevo. Si no caben todas (Eevee: las siete y Sylveon), las nuevas primero (la primera que se cumple es la
// que vale: con amistad, antes sería Espeon o Umbreon) y la última, a noCabe: va en el programa (./boundless.js)
function devolverEvoluciones(suyo, delHack, noCabe) {
  const huecos = (archivo) => {
    const filas = [];
    for (let i = 0; i + 6 <= archivo.length; i += 6) if (archivo[i] | (archivo[i + 1] << 8)) filas.push(archivo.subarray(i, i + 6));
    return filas;
  };
  const aNuevo = (fila) => {
    const destino = fila[4] | (fila[5] << 8);
    return destino >> 11 > 0 || (destino & 0x7ff) > ULTIMA_ESPECIE;
  };
  const nuevas = huecos(delHack).filter(aNuevo);
  const caben = Math.floor(suyo.length / 6);
  const filas = [...huecos(suyo), ...nuevas];
  if (filas.length > caben) filas.unshift(...filas.splice(filas.length - nuevas.length));
  if (filas.length > caben + 1) throw new Error(NO_VALE);
  if (filas.length > caben) noCabe(filas.pop());
  const nuevo = new Uint8Array(suyo.length);
  filas.forEach((fila, k) => nuevo.set(fila, k * 6));
  return nuevo;
}

// Qué versión es, en el programa: una función que solo devuelve su número (mov r0,#0x17; bx lr)
function ponerVersion(arm9, version) {
  const sitios = [];
  for (let i = 0; i + 4 <= arm9.length; i += 2) {
    if (arm9[i] === VERSION.IRE && arm9[i + 1] === 0x20 && arm9[i + 2] === 0x70 && arm9[i + 3] === 0x47) sitios.push(i);
  }
  if (sitios.length !== 1) throw new Error("No se ha encontrado la versión en el programa del hack.");
  arm9[sitios[0]] = version;
}
