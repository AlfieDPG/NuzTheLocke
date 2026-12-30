// ---------- datos/mezcla-boundless.bin: para adaptar el parche de Boundless Black 2 ----------
//
// «Más generaciones» baja el parche oficial del hack y lo aplica sobre la ROM de cada uno (js/randomizer/mezcla-parche.js,
// donde está explicado qué lleva la tabla que se hace aquí). Hay que rehacerla si se cambia de versión del hack o la lista de
// archivos que se toman de él (js/randomizer/mezcla-gen5.js).
//
//   node herramientas/generar-mezcla.mjs <Blanco 2 o Negro 2, que NO sea la Negro 2 en inglés> <Boundless Black 2> <parche .xdelta>
//
// El hack tiene que ser el que sale de ese parche. Se compara lo que da el parche sobre la primera ROM con lo que tiene que
// dar: cuanto más distinta sea de la Negro 2 en inglés (otra versión y otro idioma), mejor se ve qué cambia de una a otra.
// Dentro no va nada de los juegos ni del hack, salvo los bytes sueltos que hay que remendar.

import { readFileSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { createHash } from "node:crypto";

const JS = new URL("../js/randomizer/", import.meta.url);
const { RomNDS, leerNarc } = await import(new URL("rom-nds.js", JS));
const { aplicarParche } = await import(new URL("vcdiff.js", JS));
const { sumaDe } = await import(new URL("mezcla-parche.js", JS));
const { DEL_HACK, CON_ANADIDOS, TABLAS, DATOS } = await import(new URL("mezcla-gen5.js", JS));
const { ICONOS } = await import(new URL("mezcla-iconos.js", JS));

const [rutaJuego, rutaHack, rutaParche, salida = "datos/mezcla-boundless.bin"] = process.argv.slice(2);
const leer = (ruta) => {
  const b = readFileSync(ruta);
  return new Uint8Array(b.buffer, b.byteOffset, b.length);
};
const juego = new RomNDS(leer(rutaJuego));
const hack = new RomNDS(leer(rutaHack));
const parche = leer(rutaParche);
const LARGO = hack.bytes.length;
const u32 = (b, i) => (b[i] | (b[i + 1] << 8) | (b[i + 2] << 16) | (b[i + 3] << 24)) >>> 0;
const alinear = (n) => Math.ceil(n / 0x200) * 0x200;

const paso = (que) => console.log(`${(performance.now() / 1000).toFixed(1)} s: ${que}`);

// ---------- Dónde está cada cosa ----------

function sitiosDe(rom) {
  const b = rom.bytes;
  const s = new Map([
    ["cabecera", [0, 0x4000]], ["arm7", [u32(b, 0x30), u32(b, 0x30) + u32(b, 0x3c)]], ["tabla de overlays", [u32(b, 0x50), u32(b, 0x50) + u32(b, 0x54)]],
    ["arm9", [u32(b, 0x20), u32(b, 0x20) + u32(b, 0x2c)]], ["nombres", [u32(b, 0x40), u32(b, 0x40) + u32(b, 0x44)]], ["fat", [rom.fat, rom.fat + rom.cuantos * 8]],
    ["rotulo", [u32(b, 0x68), u32(b, 0x68) + 0xa00]]
  ]);
  const overlays = new Set();
  for (let n = 0; n < u32(b, 0x54) / 32; n++) {
    s.set(`overlay ${n}`, rom.sitio(rom.idOverlay(n)));
    overlays.add(rom.idOverlay(n));
  }
  for (const [ruta, id] of rom.rutas) s.set(ruta, rom.sitio(id));
  return s;
}
const sitiosHack = sitiosDe(hack);
const sitiosJuego = sitiosDe(juego);
const enOrden = (s) => [...s].filter(([, [a, b]]) => b > a).map(([ruta, [a, b]]) => ({ ruta, a, b })).sort((x, y) => x.a - y.a);
const delHack = enOrden(sitiosHack);
const buscarEn = (lista, q) => {
  let i = 0;
  let j = lista.length - 1;
  while (i < j) {
    const m = (i + j + 1) >> 1;
    if (lista[m].a <= q) i = m;
    else j = m - 1;
  }
  return i;
};

// ---------- Lo que el parche copia de la Negro 2 en inglés ----------

paso("leyendo el parche");
let cuantas = 0;
let copias = new Uint32Array(3 * 5e6);
await aplicarParche(parche, new Uint8Array(LARGO), new Uint8Array(LARGO), {
  visitar(clase, destino, largo, desde) {
    if (clase !== "origen") return;
    const i = cuantas++ * 3;
    copias[i] = destino;
    copias[i + 1] = largo;
    copias[i + 2] = desde;
  }
});
copias = copias.subarray(0, cuantas * 3);

paso("buscando dónde está cada archivo en la Negro 2 en inglés");
// Dónde empieza en ella cada archivo: por lo que dicen los trozos largos (del archivo tal del hack a tal sitio)
const votos = new Map();
for (let i = 0; i < copias.length; i += 3) {
  const [q, largo, x] = [copias[i], copias[i + 1], copias[i + 2]];
  if (largo < 48) continue;
  for (let j = buscarEn(delHack, q); j < delHack.length && delHack[j].a < q + largo; j++) {
    const { ruta, a, b } = delHack[j];
    const cuanto = Math.min(b, q + largo) - Math.max(a, q);
    if (cuanto <= 0) continue;
    if (!votos.has(ruta)) votos.set(ruta, new Map());
    const suyos = votos.get(ruta);
    suyos.set(x + a - q, (suyos.get(x + a - q) || 0) + cuanto);
  }
}
const delJuego = enOrden(sitiosJuego).filter(({ ruta }) => ruta !== "cabecera");
const candidatos = [];
delJuego.forEach(({ ruta, a, b }, orden) => {
  if (ruta === "arm9" || !votos.has(ruta)) return;
  const mejor = [...votos.get(ruta)].filter(([x]) => x > 0 && x % 0x200 === 0).sort((x, y) => y[1] - x[1])[0];
  if (mejor) candidatos.push({ orden, ruta, x: mejor[0], votos: mejor[1], largo: b - a });
});
// Los archivos van en el mismo orden en todas: la cadena con más votos que lo respeta sin pisarse (los textos miden otra
// cosa en cada idioma)
const DE_IDIOMA = new Set(["a/0/0/2", "a/0/0/3"]);
const mejor = [];
const antes = [];
candidatos.forEach((c, i) => {
  mejor[i] = c.votos;
  antes[i] = -1;
  for (let j = 0; j < i; j++) {
    const d = candidatos[j];
    if (d.x + (DE_IDIOMA.has(d.ruta) ? 0 : d.largo - 0x40) <= c.x && mejor[j] + c.votos > mejor[i]) {
      mejor[i] = mejor[j] + c.votos;
      antes[i] = j;
    }
  }
});
const enIngles = new Map([["cabecera", 0], ["arm9", 0x4000]]);
for (let i = mejor.indexOf(Math.max(...mejor)); i >= 0; i = antes[i]) enIngles.set(candidatos[i].ruta, candidatos[i].x);
let previo = null;
for (const { ruta, a, b } of delJuego) {
  if (!enIngles.has(ruta)) enIngles.set(ruta, previo ? alinear(enIngles.get(previo.ruta) + previo.b - previo.a) : a);
  previo = { ruta, a, b };
}
const partida = delJuego.map(({ ruta, a, b }) => ({ ruta, a: enIngles.get(ruta), largo: b - a, suyo: a }));
partida.push({ ruta: "cabecera", a: 0, largo: 0x4000, suyo: 0 });
partida.sort((x, y) => x.a - y.a);

// ---------- Qué hace falta del hack ----------
//
// Los programas y las tablas, los archivos que son enteros los suyos y, de los que llevan los del juego, lo que va detrás
// (y dónde está). Lo demás se coge del juego de cada uno
paso("mirando qué hace falta del hack");
const hace = new Uint8Array(LARGO);
const ENTEROS = new Set(["cabecera", "arm9", "arm7", "fat", "nombres", "tabla de overlays", ...DEL_HACK, ...Object.keys(TABLAS), ...DATOS]);
const cuantosEn = (narc) => leerNarc(narc).archivos.length;
for (const { ruta, a, b } of delHack) {
  if (ENTEROS.has(ruta)) hace.fill(1, a, b);
  if (!CON_ANADIDOS.includes(ruta) && !(ruta in ICONOS)) continue;
  const suyos = cuantosEn(juego.archivo(ruta));
  const deUno = ruta in ICONOS ? (n) => n === ICONOS[ruta].paleta : (n) => n >= suyos;
  const fatb = a + 0x10;
  const fntb = fatb + u32(hack.bytes, fatb + 4);
  const datos = fntb + u32(hack.bytes, fntb + 4) + 8;
  hace.fill(1, a, fatb + 12);
  hace.fill(1, fntb, datos);
  const cuantos = hack.bytes[fatb + 8] + hack.bytes[fatb + 9] * 256;
  for (let n = 0; n < cuantos; n++) {
    if (!deUno(n)) continue;
    const fila = fatb + 12 + n * 8;
    hace.fill(1, fila, fila + 8);
    hace.fill(1, datos + u32(hack.bytes, fila), datos + u32(hack.bytes, fila + 4));
  }
}

// ---------- De qué se puede fiar ----------
//
// De la ROM de cada uno, solo de lo que no cambia de una versión o un idioma a otro: los archivos de los que se coge algo del
// hack (y de ellos, lo que él deja como está), y unos cuantos en los que no puede haber nada escrito. Lo que sale de otro
// sitio, aunque aquí coincida, es un remiendo: en otro idioma puede ser distinto. Hay que seguirlo por todo el parche, que
// también copia de lo que lleva hecho: fiable dice, de cada byte que sale, si es de fiar
const SIN_LETRAS = ["arm7", "a/0/1/4", "a/0/0/6", ...DATOS, "a/0/1/2", "a/0/4/7"]; // programa, texturas del mapa, partículas y datos
paso("comparando lo que copia el parche");
const iguales = (x, y) => x.length === y.length && x.every((v, i) => v === y[i]);
const DE_FIAR = new Set([...DEL_HACK, ...CON_ANADIDOS, ...SIN_LETRAS]);
const origen = new Uint8Array(LARGO);
const origenFiable = new Uint8Array(LARGO);
for (const { ruta, a, largo, suyo } of partida) {
  if (!DE_FIAR.has(ruta)) continue;
  origen.set(juego.bytes.subarray(suyo, suyo + largo), a);
  if (!CON_ANADIDOS.includes(ruta)) {
    origenFiable.fill(1, a, a + largo);
    continue;
  }
  // De los que llevan muchos dentro, los que el hack deja como están
  const narc = juego.archivo(ruta);
  const suyos = leerNarc(narc).archivos;
  const delHack = leerNarc(hack.archivo(ruta)).archivos;
  const fntb = 0x10 + u32(narc, 0x14);
  const datos = fntb + u32(narc, fntb + 4) + 8;
  suyos.forEach((archivo, n) => {
    if (iguales(archivo, delHack[n])) origenFiable.fill(1, a + datos + u32(narc, 0x1c + n * 8), a + datos + u32(narc, 0x20 + n * 8));
  });
}
// (lo que no coincide, de lo que se copia, no lo es)
const usados = new Set();
for (let i = 0; i < copias.length; i += 3) {
  const [q, largo, x] = [copias[i], copias[i + 1], copias[i + 2]];
  for (let j = buscarEn(partida, x); j < partida.length && partida[j].a < x + largo; j++) if (DE_FIAR.has(partida[j].ruta)) usados.add(partida[j].ruta);
  for (let k = 0; k < largo; k++) if (hace[q + k] && origen[x + k] !== hack.bytes[q + k]) origenFiable[x + k] = 0;
}
paso("aplicando el parche");
const sale = new Uint8Array(LARGO);
const fiable = new Uint8Array(LARGO);
await aplicarParche(parche, origen, sale, {
  visitar(clase, q, largo, desde) {
    if (clase === "nuevo" || clase === "repetido") fiable.fill(1, q, q + largo);
    else {
      const de = clase === "origen" ? origenFiable : fiable;
      if (largo > 64 && (de !== fiable || desde + largo <= q)) fiable.set(de.subarray(desde, desde + largo), q);
      else for (let k = 0; k < largo; k++) fiable[q + k] = de[desde + k];
    }
  }
});
const remendar = new Uint8Array(LARGO);
let malos = 0;
for (let q = 0; q < LARGO; q++) {
  if (!hace[q]) continue;
  if (!fiable[q]) remendar[q] = 1;
  else if (sale[q] !== hack.bytes[q]) {
    remendar[q] = 1;
    malos++;
  }
}
if (malos) console.log(`Ojo: ${malos} bytes que parecían de fiar no salen bien.`);

paso("apuntando los remiendos");
const escritor = () => {
  const b = [];
  return {
    b,
    numero(n) {
      while (n > 127) {
        b.push((n % 128) | 128);
        n = Math.floor(n / 128);
      }
      b.push(n);
    },
    trozo: (t) => t.forEach((x) => b.push(x))
  };
};
const remiendosDonde = escritor();
const remiendosQue = escritor();
let cuantosRemiendos = 0;
for (let q = 0, acabo = 0; ;) {
  q = remendar.indexOf(1, q);
  if (q < 0) break;
  let fin = q;
  for (let k = q; k < fin + 3; k++) if (remendar[k]) fin = k + 1;
  remiendosDonde.numero(q - acabo);
  remiendosDonde.numero(fin - q);
  remiendosQue.trozo(hack.bytes.subarray(q, fin));
  acabo = q = fin;
  cuantosRemiendos++;
}

// Las sumas de lo que hace falta, de seguido (de 4 en 4 bytes)
const comprobar = [];
for (let q = 0; ;) {
  q = hace.indexOf(1, q);
  if (q < 0) break;
  let fin = hace.indexOf(0, q);
  if (fin < 0) fin = LARGO;
  const desde = Math.ceil(q / 4) * 4;
  comprobar.push([desde, fin, sumaDe(hack.bytes, desde, fin)]);
  q = fin;
}

// ---------- Las piezas del programa ----------

paso("piezas del programa");
const overlaysDonde = escritor();
const overlaysQue = escritor();
const overlays = [];
const VENTANA = 64;
const u16 = (b, i) => b[i] | (b[i + 1] << 8);

// Lo que apunta fuera de la pieza (o a ella por su dirección): cambia en cada versión, aunque en estas dos coincida
function direcciones(b, base) {
  const m = new Uint8Array(b.length);
  for (let i = 0; i + 4 <= b.length; i += 4) if (u32(b, i) >= 0x02000000 && u32(b, i) < 0x02400000) m.fill(1, i, i + 3);
  for (let i = 0; i + 4 <= b.length; i += 2) {
    const [uno, dos] = [u16(b, i), u16(b, i + 2)];
    if ((uno & 0xf800) !== 0xf000 || (dos & 0xe800) !== 0xe800) continue;
    const salto = (((uno & 0x7ff) << 21) >> 9) + ((dos & 0x7ff) << 1);
    const a = base + i + 4 + salto;
    if (a < base || a >= base + b.length) m.fill(1, i, i + 4);
    i += 2;
  }
  return m;
}

for (let n = 0; n < u32(hack.bytes, 0x54) / 32; n++) {
  const b = hack.leerOverlay(n);
  const suyo = juego.leerOverlay(n);
  const cambian = direcciones(b, u32(hack.bytes, u32(hack.bytes, 0x50) + n * 32 + 4));
  // Los tramos: por dónde va el uno respecto al otro. Se cambia cuando lo siguiente encaja claramente mejor en otro sitio
  const encaja = (i, salto) => {
    let si = 0;
    for (let k = i; k < Math.min(i + VENTANA, b.length); k++) if (k + salto >= 0 && b[k] === suyo[k + salto]) si++;
    return si / Math.min(VENTANA, b.length - i);
  };
  const tramos = [];
  let salto = 0;
  let desde = 0;
  for (let i = 0; i < b.length; i += 4) {
    if (encaja(i, salto) >= 0.5) continue;
    let mejorSalto = salto;
    let mejorNota = Math.max(encaja(i, salto) + 0.2, 0.6);
    for (let s = -0x400; s <= 0x400; s += 2) {
      const nota = encaja(i, s);
      if (nota > mejorNota) [mejorSalto, mejorNota] = [s, nota];
    }
    if (mejorSalto === salto) continue;
    if (i > desde) tramos.push([i - desde, salto]);
    desde = i;
    salto = mejorSalto;
  }
  if (b.length > desde) tramos.push([b.length - desde, salto]);

  let q = 0;
  let anterior = 0;
  overlays.push([b.length, tramos.map(([cuanto, s]) => {
    let acabo = q;
    for (let i = q; i < q + cuanto; i++) if (b[i] !== (suyo[i + s] || 0)) cambian[i] = 1;
    for (let i = q; i < q + cuanto; ) {
      if (!cambian[i]) {
        i++;
        continue;
      }
      let fin = i;
      while (fin < q + cuanto && cambian[fin]) fin++;
      overlaysDonde.numero(i - acabo);
      overlaysDonde.numero(fin - i);
      overlaysQue.trozo(b.subarray(i, fin));
      acabo = i = fin;
    }
    overlaysDonde.numero(0);
    overlaysDonde.numero(0);
    const suma = sumaDe(b, q, q + cuanto);
    q += cuanto;
    const cambia = s - anterior;
    anterior = s;
    return [cuanto, cambia, suma];
  })]);
}

// ---------- El archivo ----------

const bloques = { remiendosDonde, remiendosQue, overlaysDonde, overlaysQue };
let van = 0;
const donde = {};
for (const [nombre, { b }] of Object.entries(bloques)) donde[nombre] = [van, (van += b.length)];
const lista = partida.filter(({ ruta }) => usados.has(ruta) && ruta !== "cabecera").map(({ ruta, a, largo }) => [ruta, a, largo]);
const texto = Buffer.from(JSON.stringify({
  salida: LARGO, origen: Math.max(...partida.map(({ a, largo }) => a + largo)) + 0x1000000, partida: lista, comprobar, overlays, bloques: donde
}));
const largoTexto = Buffer.alloc(4);
largoTexto.writeUInt32LE(texto.length);
const todo = gzipSync(Buffer.concat([largoTexto, texto, ...Object.values(bloques).map(({ b }) => Buffer.from(b))]), { level: 9 });
writeFileSync(salida, todo);
console.log(`${salida}: ${Math.round(todo.length / 1024)} KB. Archivos de partida: ${lista.length}; remiendos: ${cuantosRemiendos} (${remiendosQue.b.length} bytes);`,
  `piezas del programa: ${overlays.length}, en ${overlays.reduce((t, [, x]) => t + x.length, 0)} tramos (${overlaysQue.b.length} bytes)`);
console.log("El parche:", parche.length, createHash("sha256").update(parche).digest("hex"));
