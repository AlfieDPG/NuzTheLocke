// ---------- Tipos y estadísticas del randomizer de cada jugador de un locke ----------
//
// Al randomizar desde un locke («Randomizar mi ROM»), cada uno apunta aquí cómo han quedado los
// Pokémon de SU ROM (cada uno tiene su semilla, así que los de cada jugador son distintos). Los
// combates de ese locke (js/lucha/) los usan para que cada Pokémon luche con sus tipos y sus
// estadísticas de verdad, y no con los del juego original.
//
//   lockes/{id}/randomizados/{uid}   { especies: { "6": "fire/water|78,84,78,109,85,100|1=...;2=...", ... }, juego, creado }
//     tipos en inglés y en minúsculas, y las estadísticas en este orden: PS, Ata, Def, AtE, DfE, Vel.
//     Detrás, sus megas y otras formas (randomizar.js, formasParaLuchas). Lo guardado antes del 26-12-2026 no lleva esa
//     tercera parte: con eso, las formas y las megas luchan con las del juego, como entonces.

//   y, si se pudo leer, mt: { objetos: [nº de objeto de cada MT], ataques: [lo que enseña cada una],
//     compat: base64, por especie (1..n) ceil(MT/8) bytes con un bit por MT } (randomizar.js, tablaMT):
//     la bolsa de la web enseña la MT de verdad y el analizador sugiere las que tienes y puede aprender.
//   y niveles: los ataques que aprende cada especie subiendo de nivel (randomizar.js, tablaNiveles), o "juego" si son
//     los de siempre: para que el analizador solo recomiende ataques que se puede poner.
//   y evoluciones: las que han quedado distintas (randomizar.js, cambiosDeEvoluciones; en palabras con
//     ./evoluciones-rom.js), para el botón «Evoluciones» del locke.

import { usuarioActual, baseDeDatos } from "./nube.js";

const MT_DE_SIEMPRE = 128;

export async function guardarRandomizados(idLocke, juego, especies, mt = null, niveles = null, evoluciones = null) {
  const usuario = usuarioActual();
  const acceso = baseDeDatos();
  const hayEspecies = especies && Object.keys(especies).length;
  // (las evoluciones, en este navegador aunque no haya nada más que guardar)
  if (usuario && idLocke && evoluciones !== null) recordarEvolucionesEnEsteNavegador(idLocke, evoluciones);
  if (!usuario || !acceso || !idLocke || (!hayEspecies && !mt && !niveles && !evoluciones)) return;
  const { bd, fn } = acceso;
  // Las MT, también en este navegador: así valen aunque falle lo de la nube (reglas sin publicar...)
  if (mt) recordarMTEnEsteNavegador(idLocke, mt);
  recordarNivelesEnEsteNavegador(idLocke, niveles);
  const documento = { especies: especies || {}, juego: juego || "", creado: Date.now() };
  // (Boundless Black 2 tiene más MT de las que admitían las reglas: van aparte, como los ataques por nivel)
  const muchas = mt && mt.objetos.length > MT_DE_SIEMPRE;
  if (mt && !muchas) documento.mt = mt;
  const ref = fn.doc(bd, "lockes", idLocke, "randomizados", usuario.uid);
  await fn.setDoc(ref, documento);
  if (muchas) await fn.updateDoc(ref, { mt }).catch((error) => console.warn("Las MT, solo en este navegador", error));
  // Aparte: si las reglas publicadas aún no lo admiten, lo demás ya está guardado (y esto, en este navegador)
  if (niveles) await fn.updateDoc(ref, { niveles }).catch((error) => console.warn("Los ataques por nivel, solo en este navegador", error));
  if (evoluciones) await fn.updateDoc(ref, { evoluciones }).catch((error) => console.warn("Las evoluciones, solo en este navegador", error));
}

// ---------- Las evoluciones de tu ROM ----------

const claveEvoluciones = (uid, idLocke) => `nuzthelocke-evoluciones-${uid}-${idLocke}`;

export function recordarEvolucionesEnEsteNavegador(idLocke, evoluciones) {
  const usuario = usuarioActual();
  if (!usuario || !idLocke) return;
  try {
    localStorage.setItem(claveEvoluciones(usuario.uid, idLocke), evoluciones || "");
  } catch (error) {
    // sin sitio o sin permiso: no pasa nada, está en la nube
  }
}

// Randomizada fuera de un locke: las de la última ROM de cada juego en este navegador ({ juego: texto }). Las enseña un locke
// de ese juego sin normas de randomizer, si no hay otra lista
const CLAVE_DE_MI_ROM = "nuzthelocke-evoluciones-de-mi-rom";

export function evolucionesDeMiRom(juego) {
  try {
    const texto = (JSON.parse(localStorage.getItem(CLAVE_DE_MI_ROM)) || {})[juego];
    return typeof texto === "string" ? texto : null;
  } catch (error) {
    return null;
  }
}

export function recordarEvolucionesDeMiRom(juego, evoluciones) {
  if (!juego) return;
  try {
    const todas = JSON.parse(localStorage.getItem(CLAVE_DE_MI_ROM)) || {};
    localStorage.setItem(CLAVE_DE_MI_ROM, JSON.stringify({ ...todas, [juego]: evoluciones || "" }));
  } catch (error) {
    // sin sitio o sin permiso: no pasa nada
  }
}

// Solo la lista de evoluciones (botón «Evoluciones» del locke, sacada de la ROM original): se AÑADE a lo que ya
// hubiera (las MT del mod, los tipos...), sin tocarlo; si no hay nada, se crea con lo justo para las reglas.
export async function guardarEvoluciones(idLocke, juego, evoluciones) {
  recordarEvolucionesEnEsteNavegador(idLocke, evoluciones);
  const usuario = usuarioActual();
  const acceso = baseDeDatos();
  if (!usuario || !acceso || !idLocke) return false;
  const { bd, fn } = acceso;
  const ref = fn.doc(bd, "lockes", idLocke, "randomizados", usuario.uid);
  const actual = await fn.getDocFromServer(ref);
  if (actual.exists()) await fn.updateDoc(ref, { evoluciones });
  else await fn.setDoc(ref, { especies: {}, juego: String(juego || "").slice(0, 20), creado: Date.now(), evoluciones });
  return true;
}

// Las de la ROM del usuario para un locke: { texto, mia } o null si no se apuntaron. Si las evoluciones no son al
// azar, todas las ROM del locke tienen las mismas: si no está la tuya, vale la de otro jugador (otros: true)
export async function evolucionesDelLocke(idLocke, otros = false) {
  const usuario = usuarioActual();
  const acceso = baseDeDatos();
  if (!usuario || !idLocke) return null;
  let local = null;
  try {
    local = localStorage.getItem(claveEvoluciones(usuario.uid, idLocke));
  } catch (error) {
    // sin permiso
  }
  if (!acceso) return local !== null ? { texto: local, mia: true } : null;
  const { bd, fn } = acceso;
  try {
    const mio = await fn.getDoc(fn.doc(bd, "lockes", idLocke, "randomizados", usuario.uid));
    // (el de la nube manda: puede ser de otro navegador y más nuevo)
    if (mio.exists() && typeof mio.data().evoluciones === "string") return { texto: mio.data().evoluciones, mia: true };
    if (local !== null) return { texto: local, mia: true };
    if (!otros) return null;
    const todos = await fn.getDocs(fn.collection(bd, "lockes", idLocke, "randomizados"));
    const otro = todos.docs.find((d) => d.id !== usuario.uid && typeof d.data().evoluciones === "string" && d.data().evoluciones);
    return otro ? { texto: otro.data().evoluciones, mia: false } : null;
  } catch (error) {
    console.warn("No se han podido leer las evoluciones del locke", error);
    return local !== null ? { texto: local, mia: true } : null;
  }
}

// ---------- Los ataques por nivel de tu ROM ----------

export const NIVELES_DEL_JUEGO = "juego";
const deNiveles = {}; // idLocke -> promesa de la tabla

const claveNiveles = (uid, idLocke) => `nuzthelocke-niveles-${uid}-${idLocke}`;

export function recordarNivelesEnEsteNavegador(idLocke, niveles) {
  const usuario = usuarioActual();
  const tabla = leerNiveles(niveles);
  if (!usuario || !idLocke || !tabla) return;
  try {
    localStorage.setItem(claveNiveles(usuario.uid, idLocke), niveles);
  } catch (error) {
    // sin sitio o sin permiso: vale para esta visita
  }
  deNiveles[idLocke] = Promise.resolve(tabla);
}

function nivelesDeEsteNavegador(uid, idLocke) {
  try {
    return leerNiveles(localStorage.getItem(claveNiveles(uid, idLocke)));
  } catch (error) {
    return null;
  }
}

// Los de la ROM del usuario para un locke, o null si no se apuntaron:
//   { original: si son los del juego, de(especie) -> [[ataque, nivel]] }
export function nivelesDelLocke(idLocke) {
  const usuario = usuarioActual();
  const acceso = baseDeDatos();
  if (!usuario || !idLocke) return Promise.resolve(null);
  if (!acceso) return Promise.resolve(nivelesDeEsteNavegador(usuario.uid, idLocke));
  if (!deNiveles[idLocke]) {
    const { bd, fn } = acceso;
    deNiveles[idLocke] = fn.getDoc(fn.doc(bd, "lockes", idLocke, "randomizados", usuario.uid))
      .then((documento) => (documento.exists() && leerNiveles(documento.data().niveles)) || nivelesDeEsteNavegador(usuario.uid, idLocke))
      .catch(() => {
        delete deNiveles[idLocke];
        return nivelesDeEsteNavegador(usuario.uid, idLocke);
      });
  }
  return deNiveles[idLocke];
}

export function leerNiveles(texto) {
  if (!texto || typeof texto !== "string") return null;
  if (texto === NIVELES_DEL_JUEGO) return { original: true, de: () => [] };
  let b;
  try {
    b = Uint8Array.from(atob(texto), (c) => c.charCodeAt(0));
  } catch (error) {
    return null;
  }
  const listas = [null];
  for (let i = 0; i < b.length; ) {
    const lista = [];
    for (let cuantos = b[i++]; cuantos > 0 && i + 2 < b.length; cuantos--, i += 3) lista.push([b[i] | (b[i + 1] << 8), b[i + 2]]);
    listas.push(lista);
  }
  return { original: false, de: (especie) => listas[especie] || [] };
}

// ---------- Las MT de tu ROM ----------

const deMT = {}; // idLocke -> promesa de la tabla (una lectura por locke)

const claveLocal = (uid, idLocke) => `nuzthelocke-mt-${uid}-${idLocke}`;

// Apunta la tabla en este navegador (y como la de ahora del locke). -> la tabla, como la da mtDelLocke
export function recordarMTEnEsteNavegador(idLocke, mt) {
  const usuario = usuarioActual();
  const tabla = leerMT(mt);
  if (!usuario || !idLocke || !tabla) return tabla;
  try {
    localStorage.setItem(claveLocal(usuario.uid, idLocke), JSON.stringify(mt));
  } catch (error) {
    // sin sitio o sin permiso: vale para esta visita
  }
  deMT[idLocke] = Promise.resolve(tabla);
  return tabla;
}

function mtDeEsteNavegador(uid, idLocke) {
  try {
    return leerMT(JSON.parse(localStorage.getItem(claveLocal(uid, idLocke)) || "null"));
  } catch (error) {
    return null;
  }
}

// Las MT de la ROM del usuario para un locke, o null si no se apuntaron (de la nube o, si no, de este navegador):
//   { ataqueDe(objeto) -> nº de ataque | 0, aprende(especie, objeto) -> bool, objetos: [nº] }
export function mtDelLocke(idLocke) {
  const usuario = usuarioActual();
  const acceso = baseDeDatos();
  if (!usuario || !idLocke) return Promise.resolve(null);
  if (!acceso) return Promise.resolve(mtDeEsteNavegador(usuario.uid, idLocke));
  if (!deMT[idLocke]) {
    const { bd, fn } = acceso;
    deMT[idLocke] = fn.getDoc(fn.doc(bd, "lockes", idLocke, "randomizados", usuario.uid))
      .then((documento) => (documento.exists() && leerMT(documento.data().mt)) || mtDeEsteNavegador(usuario.uid, idLocke))
      .catch(() => {
        delete deMT[idLocke];
        return mtDeEsteNavegador(usuario.uid, idLocke);
      });
  }
  return deMT[idLocke];
}

export function leerMT(mt) {
  if (!mt || !Array.isArray(mt.objetos) || !Array.isArray(mt.ataques) || typeof mt.compat !== "string") return null;
  let bits;
  try {
    bits = Uint8Array.from(atob(mt.compat), (c) => c.charCodeAt(0));
  } catch (error) {
    return null;
  }
  const ancho = Math.ceil(mt.objetos.length / 8);
  const indice = new Map(mt.objetos.map((objeto, k) => [Number(objeto), k]));
  return {
    objetos: mt.objetos.map(Number),
    ataqueDe: (objeto) => (indice.has(Number(objeto)) ? Number(mt.ataques[indice.get(Number(objeto))]) || 0 : 0),
    aprende(especie, objeto) {
      const k = indice.get(Number(objeto));
      if (k === undefined || !especie) return false;
      const byte = bits[(especie - 1) * ancho + (k >> 3)];
      return Boolean(byte & (1 << (k & 7)));
    }
  };
}

// { numero: { tipos: ["fire", "water"], stats: [6 números], formas (el texto, si lo lleva) } } o null si no hay
export async function leerRandomizados(idLocke, uid) {
  const acceso = baseDeDatos();
  if (!acceso || !idLocke || !uid) return null;
  const { bd, fn } = acceso;
  const documento = await fn.getDoc(fn.doc(bd, "lockes", idLocke, "randomizados", uid));
  if (!documento.exists()) return null;
  const especies = {};
  for (const [numero, texto] of Object.entries(documento.data().especies || {})) {
    const dato = leerUna(texto);
    if (dato) especies[numero] = dato;
  }
  return especies;
}

// "fire/water|78,84,78,109,85,100|1=..." -> { tipos, stats, formas }
export function leerUna(texto) {
  const [tipos, stats, formas] = String(texto || "").split("|");
  const numeros = (stats || "").split(",").map(Number);
  if (!tipos || numeros.length !== 6 || numeros.some((n) => !Number.isInteger(n) || n < 1 || n > 255)) return null;
  return { tipos: tipos.split("/").filter(Boolean).slice(0, 2), stats: numeros, ...(formas === undefined ? {} : { formas }) };
}
