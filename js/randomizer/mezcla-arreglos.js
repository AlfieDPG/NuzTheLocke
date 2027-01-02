// ---------- La mezcla con Boundless Black 2: ponerle lo del juego de cada uno ----------
//
// El programa de la mezcla (./mezcla-programa.js) es el del hack, que está hecho sobre la Negro 2 inglesa. Lo que en el juego de
// cada uno es distinto y va en el programa hay que ponérselo aquí:
//   · ./mezcla-blanco.js: lo que separa a Blanco 2 de Negro 2 (las zonas del mapa, qué Pokémon salen...)
//   · ./mezcla-idioma.js: las medidas del español (dónde va y cuánto ocupa cada texto y cada cartel)
//   · Lo que el hack cambió en la aventura y va por número, sea cual sea la edición y el idioma (DEL_JUEGO, aquí abajo)
// Lo que falte no da ningún error: se ve jugando. Por eso lo vigila herramientas/comprobar-mezcla.mjs, que hay que pasar siempre
// que se toque la mezcla o se cambie de versión del hack.
//
// Se puede poner las veces que haga falta: así se arregla también una ROM que se juntó antes de que esto estuviera.

import { buscarConHuecos } from "./boundless.js";
import { leerNarc, crearNarc } from "./rom-nds.js";
import { esMezcla, versionDe } from "./perfiles-gen5.js";
import { DE_BLANCO_2 } from "./mezcla-blanco.js";
import { EN_ESPANOL, estaEnEspanol } from "./mezcla-idioma.js";

// Los archivos de la aventura (entrenadores, guiones, textos...) son los del juego, pero el programa del hack nombra algunos por
// el número que tienen en los suyos. En el juego ese número es otra cosa o no existe, y pedir uno que no existe acaba en «Se ha
// producido un error. Apaga la consola».
const DEL_JUEGO = {
  instrucciones: [],
  // Los equipos que el hack añade al torneo nombran fichas que solo están llenas en el suyo
  archivos: {
    "a/2/5/3": conFichas("a/2/5/3", ["a/2/5/1", "a/2/5/2"]),
    "a/2/5/6": conFichas("a/2/5/6", ["a/2/5/4", "a/2/5/5"])
  },
  trozos: {
    // El rival en el Torneo Fayenza (el del PWT, obligatorio tras la quinta medalla), según la inicial: los entrenadores 368, 369
    // y 370. El hack tiene 1272 y usa los suyos, del 824 al 826; en el juego hay 814
    134: [[
      0x15be, "0448 0138 08bd 0248 08bd 0248 08bd 3040 0000 3903 0000 3a03 0000",
      "1720 0001 08bd 0248 08bd 0248 08bd 3040 0000 7101 0000 7201 0000"
    ]]
  }
};

// Las fichas de los Pokémon del torneo (./instalaciones.js), sin ninguna vacía de las que nombran los equipos: con una vacía, el
// combate no empieza y el juego se cuelga. Las que falten, iguales que otras que sí están
function conFichas(fichas, equipos) {
  const u16 = (b, i) => b[i] | (b[i + 1] << 8);
  return (rom) => {
    const narc = leerNarc(rom.archivo(fichas));
    const llenas = narc.archivos.filter((a) => u16(a, 0));
    for (const a of equipos.flatMap((ruta) => leerNarc(rom.archivo(ruta)).archivos)) {
      for (let k = 0; k < u16(a, 2); k++) {
        const i = u16(a, 4 + k * 2);
        if (i && narc.archivos[i] && !u16(narc.archivos[i], 0)) narc.archivos[i] = llenas[i % llenas.length].slice();
      }
    }
    return crearNarc(narc);
  };
}

const DISTINTA = "Esta versión de Boundless Black 2 es distinta de las que conoce la web.";
const sinEspacios = (hex) => hex.replace(/ /g, "");
const bytesDe = (hex) => sinEspacios(hex).match(/../g).map((x) => parseInt(x, 16));
const buscar = (bytes, patron) => buscarConHuecos(bytes, sinEspacios(patron));

const esta = (bytes, i, hex) => bytesDe(hex).every((b, k) => bytes[i + k] === b);
const iguales = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);

// Una lista en otro orden: la que hay, para que valga, tiene que llevar los mismos números
function enOrden(bytes, { en, ancho, orden }) {
  const nueva = new Uint8Array(orden.length * ancho);
  orden.forEach((numero, i) => (nueva[i * ancho] = numero));
  const hay = bytes.slice(en, en + nueva.length);
  return iguales(hay.slice().sort(), nueva.slice().sort()) ? nueva : null;
}

// Los de los dos, juntos: así se miran todos antes de tocar nada
function juntar(arreglos) {
  const deCadaUno = (que) => arreglos.map((a) => a[que] || {});
  const porPieza = (que) => {
    const todos = {};
    for (const piezas of deCadaUno(que)) for (const [n, suyos] of Object.entries(piezas)) todos[n] = [...(todos[n] || []), ...suyos];
    return todos;
  };
  return {
    instrucciones: arreglos.flatMap((a) => a.instrucciones),
    listas: arreglos.flatMap((a) => a.listas || []),
    archivos: Object.assign({}, ...deCadaUno("archivos")),
    numeros: porPieza("numeros"),
    sinRandomizar: porPieza("sinRandomizar"),
    trozos: porPieza("trozos")
  };
}

// arm9: el programa principal de rom, ya leído (quien llama lo guarda); rom: la mezcla (RomNDS); esBlanca y esEspanola: cómo es
// el juego de cada uno. Cada cosa tiene que estar o como la trae el hack o ya puesta: si alguna no, no se toca nada y se para,
// que una ROM a medias es la que estropea el juego. Devuelve si ha hecho falta poner algo
export function ponerLoSuyo(arm9, rom, { esBlanca, esEspanola }) {
  const suyo = juntar([DEL_JUEGO, esBlanca && DE_BLANCO_2, esEspanola && EN_ESPANOL].filter(Boolean));
  const { instrucciones, listas, archivos, numeros, sinRandomizar, trozos } = suyo;
  const faltan = [];
  const cambios = [];
  for (const { que, era, va } of instrucciones) {
    const i = buscar(arm9, era);
    if (i >= 0) cambios.push(() => sinEspacios(va).match(/../g).forEach((x, k) => x !== "??" && (arm9[i + k] = parseInt(x, 16))));
    else if (buscar(arm9, va) < 0) faltan.push(que);
  }
  for (const lista of listas.filter(({ pieza }) => pieza === "arm9")) {
    const nueva = enOrden(arm9, lista);
    if (!nueva) faltan.push("una lista");
    else if (!iguales(nueva, arm9.subarray(lista.en, lista.en + nueva.length))) cambios.push(() => arm9.set(nueva, lista.en));
  }
  for (const [ruta, hacer] of Object.entries(archivos)) {
    const nuevo = hacer(rom);
    if (!rom.esIgual(ruta, nuevo)) cambios.push(() => rom.cambiar(ruta, nuevo));
  }
  const deLista = listas.map(({ pieza }) => pieza).filter((pieza) => pieza !== "arm9");
  for (const numero of new Set([...Object.keys(numeros), ...Object.keys(trozos), ...deLista].map(Number))) {
    const pieza = rom.leerOverlay(numero);
    const suyos = numeros[numero] || [];
    const suyas = trozos[numero] || [];
    const ordenes = listas.filter((lista) => lista.pieza === numero).map((lista) => [lista.en, enOrden(pieza, lista)]);
    const bien = suyos.every(([i, era, va]) => pieza[i] === era || pieza[i] === va) &&
      suyas.every(([i, era, va]) => esta(pieza, i, era) || esta(pieza, i, va)) && ordenes.every(([, orden]) => orden);
    if (!bien) {
      faltan.push(`la pieza ${numero}`);
      continue;
    }
    const nueva = pieza.slice();
    for (const [i, , va] of suyos) nueva[i] = va;
    const libres = sinRandomizar[numero] || [];
    if (libres.every(([i, era]) => pieza[i] === era)) for (const [i, , va] of libres) nueva[i] = va;
    for (const [i, , va] of suyas) nueva.set(bytesDe(va), i);
    for (const [i, orden] of ordenes) nueva.set(orden, i);
    if (!iguales(nueva, pieza)) cambios.push(() => rom.escribirOverlay(numero, nueva));
  }
  if (faltan.length) {
    console.error("Mezcla: no se ha podido poner", faltan);
    throw new Error(DISTINTA);
  }
  cambios.forEach((cambiar) => cambiar());
  return cambios.length > 0;
}

// Una ROM ya junta: le pone lo que le falte (las de antes del 1 de enero de 2027 tienen mal la Ruta 4, si son de Blanco 2, y los
// carteles corridos, si están en español; las de antes del 2, se cuelgan en el Torneo Fayenza). La partida guardada sigue
// valiendo. Devuelve si ha cambiado algo. Lo usan «Randomizer» (./juego-gen5.js) y «Jugar» (./nuevos.js)
export function repasarMezcla(rom) {
  if (!esMezcla(rom)) return false;
  const arm9 = rom.leerArm9();
  if (!ponerLoSuyo(arm9, rom, { esBlanca: versionDe(rom) === "IRD", esEspanola: estaEnEspanol(rom) })) return false;
  rom.escribirArm9(arm9);
  return true;
}
