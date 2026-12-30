// ---------- La mezcla con Boundless Black 2: el hack, a partir de la ROM de cada uno ----------
//
// Lo de la 6.ª a la 9.ª generación sale de Pokémon Boundless Black 2, que su autor reparte como un parche (.xdelta) en su
// repositorio público. La web no lo lleva dentro: al randomizar lo baja de allí, una vez (se queda guardado en el
// navegador), y lo aplica sobre la ROM que ponga cada uno. Siempre la misma versión: la de VERSION.
//
// El parche está hecho para la Negro 2 en inglés, y aquí vale cualquier Negro 2 o Blanco 2. Lo que copia de ella está igual
// en las demás, aunque en otro sitio; lo que no (las piezas del programa, que llevan direcciones distintas en cada versión y
// cada idioma), se arregla con datos/mezcla-boundless.bin, que hace herramientas/generar-mezcla.mjs:
//   · partida: dónde está cada archivo en la Negro 2 en inglés [ruta, sitio, largo]. Con ellos, los de la ROM de cada uno
//     se ponen en esos sitios y el parche encuentra lo que busca
//   · remiendos: lo que copia de donde no son iguales [sitio, bytes]
//   · overlays: cada pieza del programa, a partir de la de la ROM de cada uno: por tramos (de dónde sale cada uno, contado
//     desde el mismo sitio) y, encima, las direcciones que cambian
//   · comprobar: la suma de cada trozo que hace falta, ya hecho. Si alguna no sale, esa ROM no vale, y se dice

import { aplicarParche } from "./vcdiff.js";
import { RomNDS } from "./rom-nds.js";

const ADAPTACION = "datos/mezcla-boundless.bin?v=1";
const VERSION = {
  largo: 76218083,
  suma: "f5114662588c1c8862e413168b35009b1ee5835ee36e0a6254e30b060523d516",
  // La v1.1.0, por el commit que la publicó: aunque el autor saque otra, esta sigue ahí. La segunda, por si falla la primera
  sitios: [
    "https://raw.githubusercontent.com/magickappy/boundless-black-2/348454c436257fcbf6416c04489d905f37672d3f/download/boundless-black-2-v1.1.0.xdelta",
    "https://magickappy.github.io/boundless-black-2/download/boundless-black-2-v1.1.0.xdelta"
  ]
};
const CACHE = "nuzthelocke-parches";
export const NO_VALE = "Esta ROM no vale para «Más generaciones»: tiene que ser una Negro 2 o Blanco 2 europea o americana, sin modificar.";

// ---------- Bajarlo ----------

// Lo recién bajado, para la próxima vez. Se guarda al acabar (guardarParche), sin esperarlo: escribir 73 MB en el disco
// a la vez que se lee la ROM lo hace todo mucho más lento
let porGuardar = null;
export function guardarParche() {
  if (porGuardar) porGuardar();
  porGuardar = null;
}

// El parche entero (Uint8Array). alAvanzar(de 0 a 1): lo que va bajado
export async function traerParche(alAvanzar = () => {}) {
  const cache = await abrirCache();
  const guardado = cache && (await cache.match(VERSION.sitios[0]).catch(() => null));
  if (guardado) {
    const bytes = new Uint8Array(await guardado.arrayBuffer());
    if (bytes.length === VERSION.largo) return bytes;
    await cache.delete(VERSION.sitios[0]);
  }
  for (const sitio of VERSION.sitios) {
    try {
      const bytes = await bajar(sitio, alAvanzar);
      if (cache) porGuardar = () => cache.put(VERSION.sitios[0], new Response(bytes)).catch(() => {}); // (si no cabe, se baja la próxima vez)
      return bytes;
    } catch (error) {
      console.warn("No se ha podido bajar el parche de", sitio, error);
    }
  }
  throw new Error("No se ha podido descargar lo de las demás generaciones. Mira tu conexión e inténtalo otra vez.");
}

export async function parcheGuardado() {
  const cache = await abrirCache();
  return Boolean(cache && (await cache.match(VERSION.sitios[0]).catch(() => null)));
}

const abrirCache = async () => (typeof caches === "undefined" ? null : caches.open(CACHE).catch(() => null));

async function bajar(sitio, alAvanzar) {
  const respuesta = await fetch(sitio, { referrerPolicy: "no-referrer", credentials: "omit" });
  if (!respuesta.ok) throw new Error(`HTTP ${respuesta.status}`);
  const bytes = new Uint8Array(VERSION.largo);
  let van = 0;
  const lector = respuesta.body.getReader();
  for (;;) {
    const { done, value } = await lector.read();
    if (done) break;
    if (van + value.length > bytes.length) throw new Error("No es la versión que se esperaba.");
    bytes.set(value, van);
    van += value.length;
    alAvanzar(van / VERSION.largo);
  }
  const suma = [...new Uint8Array(await crypto.subtle.digest("SHA-256", bytes))].map((x) => x.toString(16).padStart(2, "0")).join("");
  if (van !== VERSION.largo || suma !== VERSION.suma) throw new Error("No es la versión que se esperaba.");
  return bytes;
}

// ---------- La tabla para adaptarlo ----------
//
// Comprimida (gzip). Dentro: el largo de la parte de texto (u32), un JSON con los números de cada cosa y, detrás, los bloques
// de bytes que dice (bloques: { nombre: [desde, hasta] })
export async function traerAdaptacion() {
  const respuesta = await fetch(ADAPTACION);
  if (!respuesta.ok) throw new Error("No se han podido cargar los datos de las demás generaciones.");
  return abrirAdaptacion(new Uint8Array(await respuesta.arrayBuffer()));
}

export async function abrirAdaptacion(comprimida) {
  const flujo = new Blob([comprimida]).stream().pipeThrough(new DecompressionStream("gzip"));
  const bytes = new Uint8Array(await new Response(flujo).arrayBuffer());
  const largo = new DataView(bytes.buffer).getUint32(0, true);
  const datos = JSON.parse(new TextDecoder().decode(bytes.subarray(4, 4 + largo)));
  const bloque = (nombre) => bytes.subarray(4 + largo + datos.bloques[nombre][0], 4 + largo + datos.bloques[nombre][1]);
  return { ...datos, bloque };
}

// Números seguidos, de 7 en 7 bits
export function lector(bytes) {
  let p = 0;
  return {
    numero() {
      let v = 0;
      let peso = 1;
      for (;;) {
        const x = bytes[p++];
        v += (x & 0x7f) * peso;
        if (!(x & 0x80)) return v;
        peso *= 128;
      }
    },
    trozo: (n) => bytes.subarray(p, (p += n)),
    quedan: () => p < bytes.length
  };
}

// La suma de un trozo que empieza en un múltiplo de 4 (rápida: son cientos de megas)
export function sumaDe(bytes, desde, hasta) {
  const cuantas = (hasta - desde) >> 2;
  const palabras = new Uint32Array(bytes.buffer, bytes.byteOffset + desde, cuantas);
  let h = 0x811c9dc5;
  for (let i = 0; i < cuantas; i++) h = Math.imul(h ^ palabras[i], 0x01000193);
  for (let i = desde + cuantas * 4; i < hasta; i++) h = Math.imul(h ^ bytes[i], 0x01000193);
  return h >>> 0;
}

// ---------- Hacerlo ----------

// La ROM del hack (RomNDS), a falta de las piezas del programa (ponerOverlays). original: la de cada uno (RomPorTrozos)
export async function montarHack(original, parche, datos, alAvanzar = () => {}) {
  const origen = new Uint8Array(datos.origen);
  for (const [ruta, sitio, largo] of datos.partida) {
    const suyo = ruta === "arm7" ? await original.leerArm7() : await original.archivo(ruta).catch(() => new Uint8Array(0));
    origen.set(suyo.subarray(0, largo), sitio);
  }
  const bytes = new Uint8Array(datos.salida);
  await aplicarParche(parche, origen, bytes, {
    alAcabarVentana: async (hecho) => {
      await alAvanzar(hecho / datos.salida);
    }
  });
  const sitios = lector(datos.bloque("remiendosDonde"));
  const nuevos = lector(datos.bloque("remiendosQue"));
  let q = 0;
  while (sitios.quedan()) {
    q += sitios.numero();
    const largo = sitios.numero();
    bytes.set(nuevos.trozo(largo), q);
    q += largo;
  }
  const mal = datos.comprobar.filter(([desde, hasta, suma]) => sumaDe(bytes, desde, hasta) !== suma);
  if (mal.length) {
    console.warn("Mezcla: no cuadra", mal.map(([desde]) => `0x${desde.toString(16)}`));
    throw new Error(NO_VALE);
  }
  return new RomNDS(bytes);
}

// Las piezas del programa del hack, cada una a partir de la de la ROM original, y a su sitio
export async function ponerOverlays(hack, original, datos) {
  const donde = lector(datos.bloque("overlaysDonde"));
  const que = lector(datos.bloque("overlaysQue"));
  for (const n of datos.overlays.keys()) {
    const [largo, tramos] = datos.overlays[n];
    const suyo = await original.leerOverlay(n);
    const nuevo = new Uint8Array(largo);
    let desde = 0;
    let salto = 0;
    for (const [cuanto, cambia, suma] of tramos) {
      const encima = [];
      for (let q = desde; ;) {
        const hueco = donde.numero();
        const bytes = donde.numero();
        if (!bytes) break;
        q += hueco;
        encima.push([q, que.trozo(bytes)]);
        q += bytes;
      }
      // Dónde está ese tramo en la suya: donde dice la tabla o, en otra versión u otro idioma, un poco antes o después
      const vale = (s) => {
        const [a, b] = [Math.max(0, desde + s), Math.min(suyo.length, desde + s + cuanto)];
        nuevo.fill(0, desde, desde + cuanto);
        if (b > a) nuevo.set(suyo.subarray(a, b), a - s);
        for (const [q, trozo] of encima) nuevo.set(trozo, q);
        return sumaDe(nuevo, desde, desde + cuanto) === suma;
      };
      const probar = [salto + cambia, salto, 0];
      for (let k = 2; k <= CERCA; k += 2) probar.push(cambia + salto + k, cambia + salto - k);
      const bueno = probar.find(vale);
      if (bueno === undefined) {
        console.warn(`Mezcla: la pieza ${n} del programa es distinta (en 0x${desde.toString(16)}).`);
        throw new Error(NO_VALE);
      }
      salto = bueno;
      desde += cuanto;
    }
    hack.escribirOverlay(n, nuevo);
  }
}
const CERCA = 0x200;
