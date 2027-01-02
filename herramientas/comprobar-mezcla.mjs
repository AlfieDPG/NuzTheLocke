// ---------- ¿Le falta a la mezcla algo del juego de cada uno? ----------
//
// «Más generaciones» pone el programa de Boundless Black 2, que está hecho sobre la Negro 2 inglesa, en el juego de cada uno.
// Después hay que ponerle lo de su edición (js/randomizer/mezcla-blanco.js) y las medidas de su idioma (mezcla-idioma.js). Lo que
// se olvide no da ningún error: se ve jugando, y mal. Así estuvo la parte central de la Ruta 4 (gente y puertas de una edición
// en el mapa de la otra), así salían sin randomizar los Pokémon de los claros ocultos y así había un recuadro blanco en la barra
// de arriba de la pantalla táctil.
//
//   node herramientas/comprobar-mezcla.mjs <Blanco 2 española original.nds> [mezcla recién hecha, sin randomizar.nds]
//
// Hay que pasarlo SIEMPRE que se toque la mezcla o se cambie de versión del hack. Hace la mezcla con el código de la web (o usa la
// que se le dé) y compara su programa entero, pieza a pieza, con el de la Blanco 2: también donde una trae algo que a la otra le
// falta. Cada diferencia tiene que estar en herramientas/mezcla/diferencias.json, mirada y con su explicación. Si sale una que
// no está, lo dice y termina con error: o es algo que falta poner, o se mira y se apunta. «Es que el hack es el inglés» no vale
// como explicación de un número: hay que saber qué mide (si es dónde va un cartel o lo que ocupa, se ve, y hay que ponerlo).
//
// También mira los demás archivos (dibujos, sonidos, textos): tienen que ser los del juego, menos los que se cambian aposta, que
// están en la misma lista («archivos»; los del hack enteros, en DEL_HACK, de mezcla-gen5.js). Hubo seis que se quedaban vacíos.
//
//   --ver <pieza>   las diferencias de esa pieza, con sus bytes y su explicación
//   --apuntar "explicación"   apunta las nuevas con esa explicación (solo después de haberlas mirado una a una)

import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";

const JS = new URL("../js/randomizer/", import.meta.url);
const LISTA = new URL("./mezcla/diferencias.json", import.meta.url);

const args = process.argv.slice(2);
const opcion = (nombre) => {
  const i = args.indexOf(nombre);
  return i < 0 ? null : args.splice(i, 2)[1];
};
const ver = opcion("--ver");
const apuntar = opcion("--apuntar");
const [rutaJuego, rutaMezcla] = args;
if (!rutaJuego) {
  console.error("Uso: node herramientas/comprobar-mezcla.mjs <Blanco 2 original.nds> [mezcla ya hecha.nds]");
  process.exit(2);
}

// Lo que la web pide por internet, del disco (el parche del hack, no: ese se baja de su autor, como en la web)
const deInternet = globalThis.fetch;
const WEB = new URL("../", import.meta.url);
globalThis.fetch = async (que, ...mas) => {
  const url = String(que);
  if (/^https?:/.test(url)) return deInternet(que, ...mas);
  const ruta = url.startsWith("file:") ? new URL(url) : new URL(url, WEB);
  return new Response(readFileSync(new URL(ruta.pathname, ruta)));
};

const { RomNDS, leerNarc } = await import(new URL("rom-nds.js", JS));
const { DEL_HACK, TABLAS } = await import(new URL("mezcla-gen5.js", JS));
const { esMezcla, versionDe } = await import(new URL("perfiles-gen5.js", JS));

const leer = (ruta) => {
  const b = readFileSync(ruta);
  return new Uint8Array(b.buffer, b.byteOffset, b.length);
};
const u16 = (b, i) => b[i] | (b[i + 1] << 8);
const u32 = (b, i) => (u16(b, i) | (u16(b, i + 2) << 16)) >>> 0;

// ---------- El programa de una ROM, por piezas ----------

function programaDe(rom) {
  const piezas = new Map([["arm9", rom.leerArm9()]]);
  const cuantas = u32(rom.bytes, 0x54) / 32;
  for (let n = 0; n < cuantas; n++) piezas.set(String(n), rom.leerOverlay(n));
  return piezas;
}

// ---------- Comparar dos piezas ----------
//
// De dos en dos bytes, que es lo que ocupa una instrucción. Las direcciones (las llamadas y los punteros) no cuentan: al ser
// otro idioma y otra edición, todo está corrido unos bytes. Se buscan los tramos que están en las dos y solo una vez, se
// enganchan en orden y se mira lo que queda en medio

const LLAMADA = -1;
const LLAMADA_2 = -2;
const PUNTERO = -3;
const PUNTERO_2 = -4;
const SALTO = -5;
const SALTO_2 = -6;

function fichasDe(pieza) {
  const n = pieza.length >> 1;
  const fichas = new Int32Array(n);
  for (let i = 0; i < n; i++) fichas[i] = u16(pieza, i * 2);
  for (let i = 0; i + 1 < n; i++) {
    const a = fichas[i];
    const b = fichas[i + 1];
    let par = null;
    if ((a & 0xf800) === 0xf000 && (b & 0xe800) === 0xe800) par = [LLAMADA, LLAMADA_2];
    else if (i % 2 === 0) {
      const v = (a | (b << 16)) >>> 0;
      if ((v >= 0x2000000 && v < 0x2400000) || (v >= 0x1ff8000 && v < 0x2000000)) par = [PUNTERO, PUNTERO_2];
      else if (b === 0xeaff || b === 0xea00 || [0xeb00, 0xfa00, 0xfb00].includes(b & 0xff00)) par = [SALTO, SALTO_2];
    }
    if (!par) continue;
    [fichas[i], fichas[i + 1]] = par;
    i++;
  }
  return fichas;
}

const TRAMO = 10;

function unicos(fichas) {
  const sitios = new Map();
  for (let i = 0; i + TRAMO <= fichas.length; i++) {
    const clave = fichas.subarray(i, i + TRAMO).join();
    sitios.set(clave, sitios.has(clave) ? -1 : i);
  }
  return sitios;
}

// Los tramos que se enganchan: la tirada más larga que va en orden en las dos
function enganches(a, b) {
  const deB = unicos(b);
  const parejas = [];
  for (const [clave, i] of unicos(a)) {
    const j = deB.get(clave);
    if (i >= 0 && j >= 0) parejas.push([i, j]);
  }
  parejas.sort((x, y) => x[0] - y[0]);
  const ultimas = []; // por largo de la tirada, la pareja en que acaba con la j más baja
  const anterior = new Int32Array(parejas.length).fill(-1);
  parejas.forEach(([, j], k) => {
    let desde = 0;
    let hasta = ultimas.length;
    while (desde < hasta) {
      const medio = (desde + hasta) >> 1;
      if (parejas[ultimas[medio]][1] < j) desde = medio + 1;
      else hasta = medio;
    }
    if (desde) anterior[k] = ultimas[desde - 1];
    ultimas[desde] = k;
  });
  const salida = [];
  for (let k = ultimas.length ? ultimas.at(-1) : -1; k >= 0; k = anterior[k]) salida.push(parejas[k]);
  return salida.reverse();
}

function diferencias(piezaA, piezaB) {
  const a = fichasDe(piezaA);
  const b = fichasDe(piezaB);
  const salida = [];
  const hueco = (x0, x1, y0, y1) => {
    while (x0 < x1 && y0 < y1 && a[x0] === b[y0]) { x0++; y0++; }
    while (x0 < x1 && y0 < y1 && a[x1 - 1] === b[y1 - 1]) { x1--; y1--; }
    if (x0 < x1 || y0 < y1) salida.push({ a: x0 * 2, b: y0 * 2, deA: a.slice(x0, x1), deB: b.slice(y0, y1) });
  };
  if (a.length === b.length && a.every((v, i) => v === b[i])) return salida;
  let x = 0;
  let y = 0;
  for (const [i, j] of enganches(a, b)) {
    if (i < x || j < y) {
      if (i - x === j - y) {
        x = Math.max(x, i + TRAMO);
        y = Math.max(y, j + TRAMO);
      }
      continue;
    }
    hueco(x, i, y, j);
    x = i + TRAMO;
    y = j + TRAMO;
  }
  hueco(x, a.length, y, b.length);
  return salida;
}

// Cómo se reconoce cada diferencia: por dónde está en la mezcla (que es siempre el mismo programa, el del hack) y por lo que hay
// en cada una. Si cambia lo que sea, ya no es la misma y hay que volver a mirarla
const firma = (d) => `${d.b.toString(16)}:${createHash("sha1").update(`${d.deA.join()}|${d.deB.join()}`).digest("hex").slice(0, 10)}`;

// ---------- Hacerlo ----------

const juego = new RomNDS(leer(rutaJuego));
if (juego.codigo !== "IRDS") {
  console.error("La primera ROM tiene que ser la Blanco 2 española sin tocar: la lista de diferencias está hecha con ella.\n" +
    "(Con ella se comprueban las dos cosas: lo de la edición y lo del idioma)");
  process.exit(2);
}
let mezcla;
if (rutaMezcla) mezcla = new RomNDS(leer(rutaMezcla));
else {
  const { juntarRoms } = await import(new URL("nuevos.js", JS));
  const original = new Blob([leer(rutaJuego)]);
  mezcla = new RomNDS(await juntarRoms(original));
}
if (!esMezcla(mezcla) || versionDe(mezcla) !== "IRD") {
  console.error("La segunda ROM no es una Blanco 2 con «Más generaciones».");
  process.exit(2);
}

// La mezcla tiene que salir ya con todo lo suyo puesto
const { repasarMezcla } = await import(new URL("mezcla-arreglos.js", JS));
const incompleta = repasarMezcla(new RomNDS(mezcla.bytes.slice()));

const lista = JSON.parse(readFileSync(LISTA, "utf8"));
const deBlanco = programaDe(juego);
const deMezcla = programaDe(mezcla);
const hex = (fichas) => {
  const bytes = [...fichas.slice(0, 16)].map((v) => (v < 0 ? "····" : v.toString(16).padStart(4, "0")));
  return bytes.join(" ") + (fichas.length > 16 ? " …" : "");
};
const sitio = (d) => `0x${d.a.toString(16)} (en la mezcla, 0x${d.b.toString(16)})`;
const losDos = (d) => `     Blanco 2  ${hex(d.deA)}\n     mezcla    ${hex(d.deB)}`;

let miradas = 0;
const nuevas = [];
for (const [pieza, a] of deBlanco) {
  const b = deMezcla.get(pieza);
  const deEsta = lista.piezas[pieza] || {};
  if (!b) {
    nuevas.push({ pieza, falta: true });
    continue;
  }
  const quedan = new Set(Object.keys(deEsta));
  for (const d of diferencias(a, b)) {
    const f = firma(d);
    quedan.delete(f);
    if (ver === pieza) {
      const explicacion = f in deEsta ? lista.explicaciones[deEsta[f]] : "SIN MIRAR";
      console.log(`${sitio(d)}: ${explicacion}\n${losDos(d)}`);
    }
    if (f in deEsta) miradas++;
    else nuevas.push({ pieza, d, f });
  }
  // (las apuntadas que ya no salen, fuera: se arregló lo que fuera, o ha cambiado)
  if (apuntar !== null) for (const f of quedan) delete deEsta[f];
}

if (apuntar !== null) {
  let cual = lista.explicaciones.indexOf(apuntar);
  if (cual < 0) cual = lista.explicaciones.push(apuntar) - 1;
  for (const { pieza, f } of nuevas) if (f) (lista.piezas[pieza] ||= {})[f] = cual;
  writeFileSync(LISTA, `${JSON.stringify(lista, null, 1)}\n`);
  console.log(`Apuntadas ${nuevas.length}: «${apuntar}».`);
  process.exit(0);
}

// ---------- Los demás archivos ----------
//
// Los que se juntan llevan los del juego y, detrás, los nuevos: se mira que los del juego sigan siendo los suyos
const iguales = (a, b) => a.length === b.length && Buffer.compare(a, b) === 0;
const deDentro = (bytes) => {
  try {
    return leerNarc(bytes).archivos;
  } catch {
    return [bytes];
  }
};
const vacio = (bytes) => bytes.every((x) => x === 0);
const aposta = (ruta) => DEL_HACK.includes(ruta) || ruta in TABLAS || lista.archivos[ruta]?.cuales === "varios";
// Los números de una explicación: sueltos o por tramos («385-759»)
const tramo = (x) => {
  const [, desde, hasta] = /^(\d+)-(\d+)$/.exec(x) || [];
  return desde ? Array.from({ length: hasta - desde + 1 }, (_, k) => +desde + k) : [x];
};
const malos = [];
for (const ruta of juego.rutas.keys()) {
  // (los programas que se pasan a otras consolas llevan el idioma en el nombre: en la mezcla, el del hack)
  const suya = ruta.replace(/^(dl_rom\/child2?_r_)\w+/, "$1eng");
  const sabidos = [lista.archivos[ruta]?.cuales || []].flat().flatMap(tramo);
  if (!mezcla.rutas.has(suya)) malos.push(`${ruta}: no está`);
  else if (vacio(mezcla.archivo(suya)) && !vacio(juego.archivo(ruta))) malos.push(`${ruta}: está vacío`);
  else if (!aposta(ruta) && !iguales(juego.archivo(ruta), mezcla.archivo(suya))) {
    const [a, b] = [deDentro(juego.archivo(ruta)), deDentro(mezcla.archivo(suya))];
    const otros = a.flatMap((x, i) => (b[i] && iguales(x, b[i]) ? [] : [i])).filter((i) => !sabidos.includes(i));
    const cuales = otros.slice(0, 12).join(", ") + (otros.length > 12 ? "…" : "");
    if (otros.length) malos.push(`${ruta}: no ${otros.length > 1 ? "son los del juego" : "es el del juego"} (${cuales})`);
  }
}

console.log(`${deBlanco.size} piezas comparadas; ${miradas} diferencias, ya miradas. ${juego.rutas.size} archivos.`);
if (incompleta) console.error("MAL: a la mezcla le faltaban cosas del juego (repasarMezcla ha tenido que poner algo).");
if (malos.length) console.error(`MAL: archivos que no son los del juego:\n  ${malos.join("\n  ")}`);
if (nuevas.length) {
  console.error(`MAL: ${nuevas.length} sin mirar. O son del juego de cada uno y faltan en mezcla-blanco.js (si son de la edición) ` +
    "o en mezcla-idioma.js (si son del idioma), o se miran y se apuntan:");
  for (const { pieza, d, falta } of nuevas.slice(0, 60)) {
    console.error(falta ? `  pieza ${pieza}: no está en la mezcla` : `  pieza ${pieza}, ${sitio(d)}\n${losDos(d)}`);
  }
  if (nuevas.length > 60) console.error(`  … y ${nuevas.length - 60} más`);
}
if (incompleta || malos.length || nuevas.length) process.exit(1);
console.log("Bien: a la mezcla no le falta nada del juego.");
