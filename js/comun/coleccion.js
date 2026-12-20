// ---------- Colección (huevos) ----------
//
// Otro uso para los Pokédólares, que no se acaba: en «Juegos» → «Colección» se compran huevos
// y de cada uno sale una especie al azar (1 de cada PROB_SHINY, shiny). Se van juntando hasta
// completar la Pokédex. Los repetidos se cambian solos por Pokédólares (DEVOLUCION). Un shiny es
// siempre uno que no tienes en shiny (con todos ya, cualquiera); el huevo shiny (PRECIO_SHINY) trae uno seguro.
//
//   colecciones/{uid}        { especies: { numero: veces }, shiny: { numero: veces },
//                              aspecto: { numero: { cara, shiny } } }
//                            (aspecto: cómo quieres ver a cada uno en la colección: una cara de
//                            Mundo Misterioso y, si lo tienes shiny, en shiny o no)
//                            recientes: [{ id, shiny }] los últimos nuevos (MAX_RECIENTES)
//                            destacados: [id] los que eliges enseñar en tu perfil (MAX_DESTACADOS)
//                            sinShiny: huevos abiertos desde el último shiny (para la garantía)
//                            (el perfil enseña los destacados o, si no hay, los recientes)
//                            (aparte del perfil: así los amigos no se bajan la colección entera
//                            cada vez que cambia algo de tu perfil)
//   perfiles/{uid}.huevos    { gastados, devueltos }: los Pokédólares que se han ido en huevos
//                            y los que han vuelto por repetidos (cuentan en el saldo: fichas.js)
//
// Las dos cosas se escriben en el mismo lote, con increment (así no se pisan dos pestañas).
// Como el resto de la Tienda, el sorteo lo hace la web: las reglas solo ponen topes.

import { usuarioActual, baseDeDatos, alCambiarSesion } from "./nube.js";
import { miPerfil, alCambiarMiPerfil } from "./perfiles.js";
import { saldo } from "./fichas.js";
import { sumarContador } from "./contadores.js";

export const PRECIO_HUEVO = 100;
export const PRECIO_DIEZ = 900; // diez de golpe: uno sale gratis
export const PRECIO_SHINY = 5000; // el huevo shiny: un shiny que no tienes, seguro
// (2026-12-20, pedido: los normales de 25 a 50, también los de antes: ver ajustarRepetidosDeAntes)
export const DEVOLUCION = { normal: 50, shiny: 75 };
const DEVOLUCION_NORMAL_ANTES = 25;
export const PROB_SHINY = 50;   // 1 de cada 50
// Garantía, como en los gacha: el huevo GARANTIA_SHINY sin shiny lo es seguro, y desde el
// SUBE_SHINY + 1 cada uno tiene un poco más de probabilidad (SUBIDA_SHINY más por huevo)
export const GARANTIA_SHINY = 50;
export const SUBE_SHINY = 40;
const SUBIDA_SHINY = 0.06;
export const MAX_RECIENTES = 12;
export const MAX_DESTACADOS = 6;

// Lo difícil que es que salga cada especie, según su clase (la de la Pokédex)
const PESO = { "": 1, bebe: 1, legendario: 0.12, singular: 0.06 };

let mia = null; // { especies, shiny } o null mientras no ha llegado
let dejarDeEscuchar = null;
const oyentes = new Set();

export function miColeccion() {
  return mia;
}

export function alCambiarColeccion(funcion) {
  oyentes.add(funcion);
  return () => oyentes.delete(funcion);
}

function avisar() {
  for (const funcion of oyentes) funcion(mia);
}

// Se escucha la primera vez que se pide (al abrir «Colección») y se sigue al cambiar de cuenta
export function escucharColeccion() {
  if (dejarDeEscuchar !== null) return;
  const empezar = () => {
    if (dejarDeEscuchar) dejarDeEscuchar();
    dejarDeEscuchar = () => {};
    mia = null;
    const usuario = usuarioActual();
    const acceso = baseDeDatos();
    if (!usuario || !acceso) {
      avisar();
      return;
    }
    const { bd, fn } = acceso;
    dejarDeEscuchar = fn.onSnapshot(
      fn.doc(bd, "colecciones", usuario.uid),
      (documento) => {
        const datos = documento.data() || {};
        mia = deDocumento(datos);
        avisar();
      },
      (error) => console.error("No se ha podido leer la colección", error)
    );
  };
  empezar();
  alCambiarSesion(empezar);
}

function deDocumento(datos) {
  return {
    especies: datos.especies || {}, shiny: datos.shiny || {}, aspecto: datos.aspecto || {},
    recientes: datos.recientes || [], destacados: datos.destacados || [],
    sinShiny: Number.isInteger(datos.sinShiny) ? datos.sinShiny : sinShinyDeAntes(datos)
  };
}

// Las colecciones de antes de la garantía no llevan la cuenta: se calcula con lo que hay. No se sabe en qué
// huevo salió el último shiny, así que se cuenta a favor: los huevos abiertos menos los que «tocaban» por
// cada shiny (1 de cada PROB_SHINY) y, como poco, los nuevos que han salido después del último shiny
// (en «recientes»). Se guarda con el próximo huevo.
function sinShinyDeAntes(datos) {
  const suma = (mapa) => Object.values(mapa || {}).reduce((total, n) => total + (Number(n) || 0), 0);
  const abiertos = suma(datos.especies) + suma(datos.shiny);
  const shinies = suma(datos.shiny);
  const recientes = datos.recientes || [];
  const ultimo = recientes.findIndex((cada) => cada.shiny);
  const despues = shinies ? (ultimo >= 0 ? ultimo : recientes.length) : abiertos;
  return Math.max(0, Math.min(GARANTIA_SHINY - 1, Math.max(despues, abiertos - shinies * PROB_SHINY)));
}

// La de otra persona (para su perfil): se pide una vez y se guarda aquí. null si no tiene.
const deOtros = new Map(); // uid -> promesa

export function coleccionDe(uid) {
  if (!deOtros.has(uid)) {
    const acceso = baseDeDatos();
    deOtros.set(uid, acceso
      ? acceso.fn.getDoc(acceso.fn.doc(acceso.bd, "colecciones", uid)).then((documento) => (documento.exists() ? deDocumento(documento.data()) : null))
      : Promise.resolve(null));
    deOtros.get(uid).catch(() => deOtros.delete(uid));
  }
  return deOtros.get(uid);
}

// Los que se enseñan en el perfil: los destacados o, si no ha elegido, los últimos nuevos
export function escaparate(coleccion) {
  if (!coleccion) return [];
  if (coleccion.destacados.length) return coleccion.destacados.map((id) => ({ id: Number(id) }));
  return coleccion.recientes.slice(0, MAX_DESTACADOS).map((cada) => ({ id: Number(cada.id) }));
}

// Poner o quitar uno de los destacados de tu perfil (como mucho MAX_DESTACADOS)
export async function alternarDestacado(id) {
  const usuario = usuarioActual();
  const acceso = baseDeDatos();
  if (!usuario || !acceso || !mia) return;
  const ahora = mia.destacados.map(Number);
  const nuevos = ahora.includes(id) ? ahora.filter((cada) => cada !== id) : [...ahora, id].slice(-MAX_DESTACADOS);
  const { bd, fn } = acceso;
  await fn.setDoc(fn.doc(bd, "colecciones", usuario.uid), { destacados: nuevos }, { merge: true });
}

// Si la tienes: normal o shiny (con la shiny también cuenta como tuya)
export function laTengo(coleccion, id) {
  return Boolean(coleccion && (coleccion.especies[id] || coleccion.shiny[id]));
}

// Cómo se ve en la colección: la cara elegida y si en shiny. Sin elegir, la normal; y si solo
// la tienes shiny, en shiny.
export function aspectoDe(coleccion, id) {
  const elegido = (coleccion && coleccion.aspecto[id]) || {};
  const tieneShiny = Boolean(coleccion && coleccion.shiny[id]);
  const soloShiny = tieneShiny && !coleccion.especies[id];
  return {
    cara: elegido.cara || "Normal",
    shiny: tieneShiny && (elegido.shiny ?? soloShiny)
  };
}

async function guardarAspectos(cambios) {
  const usuario = usuarioActual();
  const acceso = baseDeDatos();
  // Vacío no: con merge, borraría los aspectos elegidos (ver abrirHuevos)
  if (!usuario || !acceso || !Object.keys(cambios).length) return;
  const { bd, fn } = acceso;
  await fn.setDoc(fn.doc(bd, "colecciones", usuario.uid), { aspecto: cambios }, { merge: true });
}

export function elegirAspecto(id, cara, shiny) {
  return guardarAspectos({ [id]: { cara, shiny: Boolean(shiny) } });
}

// Todas las que tienes shiny, en shiny (o todas en normal), sin tocar la cara de cada una
export function todasEnShiny(activar) {
  const cambios = {};
  for (const id of Object.keys(mia.shiny)) cambios[id] = { cara: aspectoDe(mia, id).cara, shiny: activar };
  return guardarAspectos(cambios);
}

// ---------- Sorteo ----------

function azar() {
  const numero = new Uint32Array(1);
  crypto.getRandomValues(numero);
  return numero[0] / 4294967296;
}

function sortear(especies) {
  const pesos = especies.map((especie) => PESO[especie.clase] ?? 1);
  const total = pesos.reduce((suma, peso) => suma + peso, 0);
  let tirada = azar() * total;
  for (let i = 0; i < especies.length; i++) {
    tirada -= pesos[i];
    if (tirada < 0) return especies[i];
  }
  return especies[especies.length - 1];
}

// El shiny que sale: siempre uno que no tienes en shiny (si ya los tienes todos, cualquiera)
function sortearShiny(especies, tengoShiny) {
  const faltan = especies.filter((especie) => !tengoShiny[especie.id]);
  return sortear(faltan.length ? faltan : especies);
}

// Probabilidad de shiny del huevo número «n» desde el último shiny (el primero, 1)
function probabilidadShiny(n) {
  if (n >= GARANTIA_SHINY) return 1;
  return 1 / PROB_SHINY + Math.max(0, n - SUBE_SHINY) * SUBIDA_SHINY;
}

// Cuántos huevos faltan para el shiny asegurado (contando ese)
export function faltanParaShiny(coleccion) {
  return Math.max(1, GARANTIA_SHINY - (coleccion ? coleccion.sinShiny : 0));
}

// Abre «cuantos» huevos (1 o 10) o, con «especial», el huevo shiny (uno, PRECIO_SHINY: shiny seguro y
// sin tocar la cuenta de la garantía). especies: las de js/juegos/comun.js (cargarEspecies).
// Devuelve [{ especie, shiny, nuevo, devuelve }] o lanza un Error con el motivo.
export async function abrirHuevos(cuantos, especies, especial = false) {
  const usuario = usuarioActual();
  const acceso = baseDeDatos();
  const perfil = miPerfil();
  if (!usuario || !acceso || !perfil || !mia) throw new Error("sin-sesion");
  if (especial) cuantos = 1;
  const coste = especial ? PRECIO_SHINY : cuantos === 10 ? PRECIO_DIEZ : PRECIO_HUEVO * cuantos;
  // Antes que nada, lo de los repetidos de antes: si no, los de este huevo (ya a 50) contarían como de antes
  if (!perfil.repetidos50) await ajustarRepetidosDeAntes();
  if (saldo(perfil) < coste) throw new Error("sin-saldo");

  const tengo = { especies: { ...mia.especies }, shiny: { ...mia.shiny } };
  const resultados = [];
  let sinShiny = mia.sinShiny;
  for (let i = 0; i < cuantos; i++) {
    let shiny = true;
    if (!especial) {
      sinShiny++;
      shiny = azar() < probabilidadShiny(sinShiny);
      if (shiny) sinShiny = 0;
    }
    const especie = shiny ? sortearShiny(especies, tengo.shiny) : sortear(especies);
    const grupo = shiny ? "shiny" : "especies";
    const nuevo = !tengo[grupo][especie.id];
    tengo[grupo][especie.id] = (tengo[grupo][especie.id] || 0) + 1;
    resultados.push({ especie, shiny, nuevo, devuelve: nuevo ? 0 : DEVOLUCION[shiny ? "shiny" : "normal"] });
  }

  const { bd, fn } = acceso;
  const suma = (grupo) => {
    const veces = {};
    for (const r of resultados.filter((cada) => (cada.shiny ? "shiny" : "especies") === grupo)) {
      veces[r.especie.id] = (veces[r.especie.id] || 0) + 1;
    }
    return Object.fromEntries(Object.entries(veces).map(([id, n]) => [id, fn.increment(n)]));
  };
  const devueltos = resultados.reduce((total, r) => total + r.devuelve, 0);

  const lote = fn.writeBatch(bd);
  // Los nuevos, delante en «recientes» (sin repetir)
  const nuevos = resultados.filter((r) => r.nuevo).reverse().map((r) => ({ id: r.especie.id, shiny: r.shiny }));
  const recientes = [...nuevos, ...mia.recientes.filter((cada) => !nuevos.some((n) => n.id === cada.id && n.shiny === cada.shiny))].slice(0, MAX_RECIENTES);
  // Solo los grupos en los que ha salido algo: con merge, un mapa vacío no suma nada, sustituye al
  // que hay (sin un shiny, se borrarían todos los shiny de antes)
  const datos = { recientes, sinShiny };
  for (const grupo of ["especies", "shiny"]) {
    const veces = suma(grupo);
    if (Object.keys(veces).length) datos[grupo] = veces;
  }
  lote.set(fn.doc(bd, "colecciones", usuario.uid), datos, { merge: true });
  lote.update(fn.doc(bd, "perfiles", usuario.uid), {
    "huevos.gastados": fn.increment(coste),
    "huevos.devueltos": fn.increment(devueltos)
  });
  await lote.commit();
  for (let i = 0; i < cuantos; i++) sumarContador("huevos"); // para los logros
  if (cuantos === 10) sumarContador("huevos-diez");
  return resultados;
}

// ---------- Repetidos de antes, de 25 a 50 ----------
//
// Los normales repetidos devolvían 25 y desde el 2026-12-20 devuelven 50. Para que valga también con los de
// antes, una sola vez por cuenta se suma a huevos.devueltos la diferencia (25) por cada repetido normal que
// ya tenía (de cada especie, las veces que le ha salido menos la primera), y se apunta perfil.repetidos50.
// En una transacción: con dos pestañas abiertas, solo una lo suma. Se hace al entrar y, por si acaso, antes
// de abrir un huevo.

let ajustando = null;

export function ajustarRepetidosDeAntes() {
  const usuario = usuarioActual();
  const acceso = baseDeDatos();
  if (!usuario || !acceso) return Promise.resolve();
  if (!ajustando) {
    const { bd, fn } = acceso;
    const refPerfil = fn.doc(bd, "perfiles", usuario.uid);
    const refColeccion = fn.doc(bd, "colecciones", usuario.uid);
    ajustando = fn.runTransaction(bd, async (transaccion) => {
      const perfil = await transaccion.get(refPerfil);
      if (!perfil.exists() || perfil.data().repetidos50) return;
      const coleccion = await transaccion.get(refColeccion);
      const especies = (coleccion.exists() && coleccion.data().especies) || {};
      const repetidos = Object.values(especies).reduce((total, n) => total + Math.max(0, (Number(n) || 0) - 1), 0);
      const cambios = { repetidos50: true };
      if (repetidos) {
        const devueltos = Number((perfil.data().huevos || {}).devueltos) || 0;
        cambios["huevos.devueltos"] = devueltos + repetidos * (DEVOLUCION.normal - DEVOLUCION_NORMAL_ANTES);
      }
      transaccion.update(refPerfil, cambios);
    })
      .catch((error) => console.error("No se han podido ajustar los repetidos de antes", error))
      .finally(() => { ajustando = null; });
  }
  return ajustando;
}

// Al entrar, en cuanto llega el perfil (una vez por cuenta: luego ya lleva repetidos50)
const yaMirados = new Set();
alCambiarMiPerfil((perfil) => {
  const usuario = usuarioActual();
  if (!perfil || perfil.repetidos50 || !usuario || yaMirados.has(usuario.uid)) return;
  yaMirados.add(usuario.uid);
  ajustarRepetidosDeAntes();
});

// Al borrar la cuenta
export async function borrarMiColeccion() {
  const usuario = usuarioActual();
  const { bd, fn } = baseDeDatos();
  await fn.deleteDoc(fn.doc(bd, "colecciones", usuario.uid));
}
