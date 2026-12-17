// «Leer las MT de mi mod» (bolsillo de MT de la ventana «Partida», ver ./bolsa.js): para quien randomizó fuera del
// locke (sin su semilla, la web no sabe cómo quedó su ROM). Se elige lo que ya se juega y se apunta en el locke lo
// mismo que al randomizar desde él (js/comun/randomizados.js): qué enseña cada MT, quién la aprende, y los tipos y
// las estadísticas (para los combates). Según el juego:
//   · Rojo Fuego / Verde Hoja y los de DS: la ROM randomizada (.gba / .nds).
//   · Los de 3DS: el .3ds randomizado, o el .3ds de siempre junto con el .zip del mod (LayeredFS).
//   · Espada / Escudo: el .zip del mod (o su personal_total.bin): las MT no cambian, solo quién las aprende.
//   · Diamante Brillante / Perla Reluciente: el .zip del mod o su archivo personal_masterdatas.

import { guardarRandomizados, recordarMTEnEsteNavegador, recordarNivelesEnEsteNavegador, NIVELES_DEL_JUEGO } from "../comun/randomizados.js";
import { t } from "../comun/idioma.js";

const DE_ROM = new Set(["frlg", "dp", "platino", "hgss", "bw", "b2w2"]);
const DE_3DS = new Set(["xy", "oras", "sm", "usum"]);
export const JUEGOS_CON_MOD = new Set([...DE_ROM, ...DE_3DS, "swsh", "bdsp"]);

// Qué se elige en cada juego: el texto del aviso, los tipos de archivo y si se pueden elegir varios
export function queElegir(juego) {
  if (DE_ROM.has(juego)) {
    const extension = juego === "frlg" ? ".gba" : ".nds";
    return { texto: t("Si tu ROM es randomizada, estas MT pueden ser las del juego original. Para ver las tuyas, elige tu ROM randomizada ({extension}).", { extension }), acepta: extension, varios: false };
  }
  if (DE_3DS.has(juego)) {
    return { texto: t("Si tu juego es randomizado, estas MT pueden ser las del original. Para ver las tuyas, elige el .3ds randomizado o, si usas el mod, el .3ds de siempre y el .zip del mod a la vez."), acepta: ".3ds,.cci,.zip", varios: true };
  }
  if (juego === "swsh") {
    return { texto: t("Si tu juego es randomizado, quién aprende cada MT puede ser distinto. Para verlo, elige el .zip del mod (o su archivo personal_total.bin)."), acepta: ".zip,.bin", varios: false };
  }
  return { texto: t("Si tu ROM es randomizada, estas MT pueden ser las del juego original. Para ver las tuyas, elige el mod que tienes puesto (el .zip del randomizer o el archivo personal_masterdatas)."), acepta: "", varios: false };
}

// ---------- .zip ----------

const u16 = (b, i) => b[i] | (b[i + 1] << 8);
const u32 = (b, i) => (b[i] | (b[i + 1] << 8) | (b[i + 2] << 16) | (b[i + 3] << 24)) >>> 0;

// Un archivo de dentro de un .zip cuyo nombre acaba en «final» (sin comprimir o con deflate), o null
export async function archivoDelZip(bytes, final) {
  let fin = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 0x10000 - 22); i--) {
    if (u32(bytes, i) === 0x06054b50) {
      fin = i;
      break;
    }
  }
  if (fin < 0) throw new Error("Ese archivo no es un .zip válido.");
  const cuantos = u16(bytes, fin + 10);
  let p = u32(bytes, fin + 16);
  for (let n = 0; n < cuantos && u32(bytes, p) === 0x02014b50; n++) {
    const metodo = u16(bytes, p + 10);
    const comprimido = u32(bytes, p + 20);
    const largoNombre = u16(bytes, p + 28);
    const largoExtra = u16(bytes, p + 30);
    const largoComentario = u16(bytes, p + 32);
    const local = u32(bytes, p + 42);
    const nombre = new TextDecoder().decode(bytes.subarray(p + 46, p + 46 + largoNombre)).replace(/\\/g, "/");
    p += 46 + largoNombre + largoExtra + largoComentario;
    if (!nombre.toLowerCase().endsWith(final.toLowerCase())) continue;
    const inicio = local + 30 + u16(bytes, local + 26) + u16(bytes, local + 28);
    const datos = bytes.subarray(inicio, inicio + comprimido);
    if (metodo === 0) return datos.slice();
    if (metodo === 8) {
      const flujo = new Blob([datos]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
      return new Uint8Array(await new Response(flujo).arrayBuffer());
    }
    throw new Error("El .zip está comprimido de una forma que no sé leer. Elige el archivo personal_masterdatas de la carpeta del mod.");
  }
  return null;
}

// Todos los archivos de un .zip: [[nombre, Uint8Array]] (solo los que pasen «filtro», si se da)
export async function archivosDelZip(bytes, filtro = () => true) {
  let fin = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 0x10000 - 22); i--) {
    if (u32(bytes, i) === 0x06054b50) {
      fin = i;
      break;
    }
  }
  if (fin < 0) throw new Error("Ese archivo no es un .zip válido.");
  const cuantos = u16(bytes, fin + 10);
  let p = u32(bytes, fin + 16);
  const salida = [];
  for (let n = 0; n < cuantos && u32(bytes, p) === 0x02014b50; n++) {
    const metodo = u16(bytes, p + 10);
    const comprimido = u32(bytes, p + 20);
    const largoNombre = u16(bytes, p + 28);
    const largoExtra = u16(bytes, p + 30);
    const largoComentario = u16(bytes, p + 32);
    const local = u32(bytes, p + 42);
    const nombre = new TextDecoder().decode(bytes.subarray(p + 46, p + 46 + largoNombre)).replace(/\\/g, "/");
    p += 46 + largoNombre + largoExtra + largoComentario;
    if (nombre.endsWith("/") || !filtro(nombre)) continue;
    const inicio = local + 30 + u16(bytes, local + 26) + u16(bytes, local + 28);
    const datos = bytes.subarray(inicio, inicio + comprimido);
    if (metodo === 0) salida.push([nombre, datos.slice()]);
    else if (metodo === 8) {
      const flujo = new Blob([datos]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
      salida.push([nombre, new Uint8Array(await new Response(flujo).arrayBuffer())]);
    } else throw new Error("El .zip está comprimido de una forma que no sé leer. Descomprímelo y vuelve a comprimirlo de la forma normal.");
  }
  return salida;
}

// Un parche IPS (el exefs/code.ips de los mods de 3DS) aplicado a unos bytes
export function aplicarIPS(original, ips) {
  if (String.fromCharCode(...ips.subarray(0, 5)) !== "PATCH") throw new Error("code.ips no es un parche IPS.");
  let salida = original.slice();
  let i = 5;
  while (i + 3 <= ips.length) {
    const desde = (ips[i] << 16) | (ips[i + 1] << 8) | ips[i + 2];
    if (desde === 0x454f46) break; // «EOF»
    i += 3;
    const tam = (ips[i] << 8) | ips[i + 1];
    i += 2;
    let trozo;
    if (tam) {
      trozo = ips.subarray(i, i + tam);
      i += tam;
    } else {
      const veces = (ips[i] << 8) | ips[i + 1];
      trozo = new Uint8Array(veces).fill(ips[i + 2]);
      i += 3;
    }
    if (desde + trozo.length > salida.length) {
      const mayor = new Uint8Array(desde + trozo.length);
      mayor.set(salida);
      salida = mayor;
    }
    salida.set(trozo, desde);
  }
  return salida;
}

// ---------- Cada juego ----------

const esZip = (bytes) => bytes.length > 4 && u32(bytes, 0) === 0x04034b50;
const leerBytes = async (archivo) => new Uint8Array(await archivo.arrayBuffer());

async function deRom(archivo) {
  const { datosDeRom } = await import("../randomizer/randomizar.js");
  return datosDeRom(await leerBytes(archivo));
}

// 3DS: el .3ds (randomizado o el de siempre) y, si lo hay, el .zip del mod encima (lo del mod manda)
async function de3DS(archivos) {
  const zip = archivos.find((a) => /\.zip$/i.test(a.name));
  const tresds = archivos.find((a) => a !== zip);
  if (!tresds) throw new Error(t("Falta el .3ds: elige también el juego (el .zip del mod solo trae lo que cambia)."));
  const { Rom3DS, Sesion3DS, lectorDeArchivo, leerGarcParcial } = await import("../randomizer/rom-3ds.js");
  const juego3DS = await import("../randomizer/juego-3ds.js");
  const mod = new Map();
  let ips = null;
  if (zip) {
    for (const [nombre, bytes] of await archivosDelZip(await leerBytes(zip), (n) => /(^|\/)(romfs\/|exefs\/code\.ips$)/i.test(n))) {
      const romfs = nombre.match(/(?:^|\/)romfs\/(.+)$/i);
      if (romfs) mod.set(romfs[1], bytes);
      else ips = bytes;
    }
    if (!mod.size && !ips) throw new Error(t("Ese .zip no es un mod de 3DS (no tiene carpeta romfs ni exefs)."));
  }
  // La sesión del randomizer, pero sacando del mod lo que traiga
  class ConMod extends Sesion3DS {
    async cargar(rutas) {
      for (const r of rutas) if (!this.cache.has(r)) this.cache.set(r, mod.get(r) || (await this.rom.archivo(r)));
    }

    async cargarParcial(ruta, quiere) {
      const delMod = mod.get(ruta);
      if (!delMod) return super.cargarParcial(ruta, quiere);
      this.parciales.set(ruta, await leerGarcParcial(lectorDeArchivo(new Blob([delMod])), 0, delMod.length, quiere));
      return undefined;
    }

    async cargarCodigo() {
      await super.cargarCodigo();
      if (ips) {
        this.code = aplicarIPS(this.code, ips);
        this.codigoOriginal = this.code.slice();
      }
    }
  }
  const sesion = new ConMod(await new Rom3DS(lectorDeArchivo(tresds)).abrir());
  await juego3DS.prepararRom(sesion);
  const { datosDeRom } = await import("../randomizer/randomizar.js");
  return datosDeRom(sesion);
}

// Espada / Escudo: personal_total.bin, suelto o dentro del .zip del mod
async function deEspada(archivo) {
  let bytes = await leerBytes(archivo);
  let niveles = null;
  let oboe = null;
  if (esZip(bytes)) {
    // Sin ese archivo en el mod, los que aprenden por nivel son los del juego
    oboe = await archivoDelZip(bytes, "bin/pml/waza_oboe/wazaoboe_total.bin");
    if (!oboe) niveles = NIVELES_DEL_JUEGO;
    bytes = await archivoDelZip(bytes, "bin/pml/personal/personal_total.bin");
    if (!bytes) throw new Error(t("En ese .zip no está personal_total.bin: o no es el del randomizer, o quién aprende cada MT no ha cambiado (entonces ya son las del juego)."));
  }
  const motor = await import("../randomizer/juego-swsh.js");
  const { tablaMT, tablaNiveles, especiesParaLuchas } = await import("../randomizer/randomizar.js");
  const datos = motor.datosDePersonal(bytes);
  if (oboe) niveles = tablaNiveles(motor.leerAprende(oboe, datos.especies));
  return { mt: tablaMT(datos, motor, null, null), niveles, especies: especiesParaLuchas(datos) };
}

async function deDiamanteBrillante(archivo) {
  const motor = await import("../randomizer/juego-bdsp.js");
  let bytes = await leerBytes(archivo);
  if (esZip(bytes)) {
    bytes = await archivoDelZip(bytes, "Pml/personal_masterdatas");
    if (!bytes) throw new Error("En ese .zip no está personal_masterdatas: ¿es el del randomizer?");
  }
  try {
    const { tablaNiveles } = await import("../randomizer/randomizar.js");
    const datos = motor.datosDeMod(bytes);
    return { ...datos, niveles: tablaNiveles(datos.aprende) };
  } catch (error) {
    console.error(error);
    throw new Error("No he podido leer las MT de ese archivo. Elige el .zip del randomizer o el archivo personal_masterdatas (en romfs/Data/StreamingAssets/AssetAssistant/Pml).");
  }
}

// ---------- Leer y apuntar ----------

// archivos: los File elegidos (uno, o en 3DS hasta dos: el .3ds y el .zip del mod).
//   -> { cuantas, tabla (como mtDelLocke), guardado (si se ha podido apuntar en el locke) }
// Aunque no se pueda apuntar en el locke (sin conexión, reglas sin publicar), se queda en este navegador.
export async function leerMTDelMod(idLocke, juego, archivos) {
  const lista = Array.isArray(archivos) ? archivos : [archivos];
  if (!JUEGOS_CON_MOD.has(juego) || !lista.length) throw new Error("Con este juego todavía no se pueden leer las MT del mod.");
  let datos;
  try {
    if (DE_ROM.has(juego)) datos = await deRom(lista[0]);
    else if (DE_3DS.has(juego)) datos = await de3DS(lista);
    else if (juego === "swsh") datos = await deEspada(lista[0]);
    else datos = await deDiamanteBrillante(lista[0]);
  } catch (error) {
    console.error(error);
    throw new Error(error.message || t("No he podido leer las MT de ese archivo."));
  }
  if (!datos || !datos.mt) throw new Error(t("No he podido leer las MT de ese archivo."));
  const tabla = recordarMTEnEsteNavegador(idLocke, datos.mt);
  recordarNivelesEnEsteNavegador(idLocke, datos.niveles);
  let guardado = true;
  try {
    await guardarRandomizados(idLocke, juego, datos.especies, datos.mt, datos.niveles);
  } catch (error) {
    console.error("No se han podido apuntar en el locke las MT del mod", error);
    guardado = false;
  }
  return { cuantas: datos.mt.objetos.length, tabla, guardado };
}
