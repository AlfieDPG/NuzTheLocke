// ---------- «Locke de la semana» ----------
//
// Uno que propone el administrador para que lo juegue todo el que quiera. Lo crea en «Nuevo locke», con un interruptor que
// solo ve él (js/versus/index.js), y las ventanas para anunciarlo y para apuntarse están en js/versus/semana.js.
//
// Cada uno juega en el suyo: al apuntarse se copia el del administrador, la «plantilla», que es público para que se puedan
// leer sus normas antes de entrar (y sin cuenta, con el enlace). El chat y la clasificación son comunes.
//
//   lockes/{id}.semana       en la plantilla, el día en que se creó («2027-01-04»); en la copia de cada uno, la clave:
//                            «2027-01-04_{id de la plantilla}»
//   lockes/{id}.plazas       (la plantilla) cuántos caben
//   lockes/{id}.premio       los Pokédólares que se lleva cada uno que se lo pase (0: sin premio). Qué hay que cumplir, en
//                            js/partida/premio.js
//   foro/semana_{clave}      { uid: el administrador, cerrado: ya no se ofrece, likes: { uid: true } los apuntados,
//                            revision: { uid: { ok: [señales que da por buenas], fuera: quitado de la clasificación } } }, y sus
//                            comentarios, que son el chat de todos. Va en «foro» porque ahí cada uno se apunta a sí mismo y solo
//                            a sí mismo, y porque deja hablar a gente que no es amiga. El foro no lo enseña (foro.js, esHilo)
//   perfiles/{uid}.semanas   { clave: { locke, medallas, de, vidas, estado: "jugando" | "pasado" | "fuera" | "sinpartida" |
//                                       "sinrandom", random: ha randomizado su ROM, huella: la partida con la que lo juega
//                                       (avanzada: ya tiene alguna medalla), leidas: las medallas que se han leído en ella,
//                                       liga: se lo ha pasado, senales: lo que no cuadra (js/partida/senales.js), vigilado: con
//                                       qué se compara la próxima lectura (js/partida/vigilante.js), premio: los Pokédólares
//                                       ganados } }
//                            cómo va en cada uno. Lo apunta su web al cambiar algo en su locke. Al borrar el locke se queda lo
//                            del premio y lo de su partida, para que no valga en otro ni se olvide lo que no cuadraba
//   perfiles/{uid}.semanasHechas   (el administrador) los preparados que ya ha usado: js/versus/semanas-preparadas.js
//   anuncios/semana_{id de la plantilla}   el mensaje de inicio que lo anuncia (./regalos.js)
//
// Para salir en la clasificación hay que tener la partida vinculada: las medallas son las que tiene el archivo, no las que se
// marquen a mano (si es de un juego que la web no sabe leer, sí valen las marcadas).
//
// Se ofrece uno a la vez, y cambia solo cada viernes a las 18:00 (./semana-horas.js y js/versus/ciclo-semana.js). También deja de
// ofrecerse si el administrador crea otro a mano, lo para o borra el suyo. Los que ya lo juegan siguen con su locke, su chat, su
// clasificación y su premio.

import { usuarioActual, baseDeDatos } from "./nube.js";
import { TIPO_SEMANA, miPerfil, perfilesDe, guardarMiPerfil, alCambiarMiPerfil } from "./perfiles.js";
import {
  alCambiarLockes, misLockes, lockesDelServidor, soyCreador, crearLocke, conKanto, medallasDe, estaEliminado, seHaRendido, seHaPasadoLaRom
} from "./lockes.js";
import { hoy } from "./fichas.js";
import { cuandoAbre } from "./semana-horas.js";
import { crearHilos, comentar, borrarComentario, escucharComentarios, miRol, rolDe } from "./foro.js";
import { estaBloqueado } from "./chat.js";
import { JUEGOS_LEIBLES } from "./juegos.js";
import { t } from "./idioma.js";

const DIAS = 60;          // los que se buscan hacia atrás, para saber cuál se ofrece
export const PLAZAS = 20;      // los que caben, si no se dice otra cosa
export const PLAZAS_MAX = 60;  // (se lee el perfil de cada uno para saber cómo van)
export const PREMIO = 2000;
export const PREMIO_MAX = 5000;
const MAX_MIOS = 4;       // de cuántos lockes de la semana míos se apunta cómo voy
const MENSAJES = 100;

export { TIPO_SEMANA };

// ---------- Claves ----------

export const esPlantilla = (locke) => Boolean(locke && locke.semana) && !locke.semana.includes("_");

// La de un locke de la semana, la plantilla o una copia ("" si no lo es)
export const claveDe = (locke) => (!locke || !locke.semana ? "" : esPlantilla(locke) ? `${locke.semana}_${locke.id}` : locke.semana);

const idDePlantilla = (clave) => clave.slice(clave.indexOf("_") + 1);
const idDeRegistro = (clave) => `semana_${clave}`;
const registro = (clave) => {
  const { bd, fn } = baseDeDatos();
  return fn.doc(bd, "foro", idDeRegistro(clave));
};

export const idDeAnuncio = (idPlantilla) => `semana_${idPlantilla}`;

export const plazasDe = (locke) => Number(locke && locke.plazas) || PLAZAS;

// El mío con esa clave, o null
export function miLockeDe(clave) {
  return misLockes().find((locke) => claveDe(locke) === clave && soyCreador(locke)) || null;
}

// ---------- Cuál se ofrece ----------

const revisiones = new Map(); // clave -> lo que ha revisado el administrador, como estaba la última vez que se leyó

const registroLeido = (documento) => {
  const datos = documento.data() || {};
  const clave = documento.id.slice("semana_".length);
  revisiones.set(clave, datos.revision || {});
  const abre = cuandoAbre(clave, datos.creado && datos.creado.toMillis ? datos.creado.toMillis() : 0);
  return { clave, abre, empezado: abre <= Date.now(), uid: datos.uid || "", cerrado: Boolean(datos.cerrado), apuntados: Object.keys(datos.likes || {}), revision: datos.revision || {} };
};

// Lo que ha decidido el administrador de la partida de alguien: { ok: [las señales que da por buenas], fuera }
export const revisionDe = (clave, uid) => ({ ok: [], fuera: false, ...(revisiones.get(clave) || {})[uid] });

// La plantilla, { id, ...sus datos }, o null si ya no está. El nombre y la descripción de los preparados, en el idioma de
// quien la lee: así queda también su copia
export async function leerPlantilla(id) {
  const { bd, fn } = baseDeDatos();
  try {
    const documento = await fn.getDoc(fn.doc(bd, "lockes", id));
    const datos = documento.exists() ? documento.data() : {};
    return datos.semana ? { id, ...datos, nombre: t(datos.nombre || ""), descripcion: t(datos.descripcion || "") } : null;
  } catch (error) {
    if (error && error.code === "permission-denied") return null; // borrada
    throw error;
  }
}

// Cómo está el de esa plantilla: { clave, uid, cerrado, apuntados, cierra }, o null si no llegó a ofrecerse. Cerrado también si
// aún no ha abierto o si ya ha abierto el siguiente; cierra, cuándo abrirá ese (0: no se sabe)
export async function leerRegistro(clave) {
  try {
    const documento = await baseDeDatos().fn.getDoc(registro(clave));
    if (!documento.exists()) return null;
    const suyo = registroLeido(documento);
    if (!suyo.empezado) return { ...suyo, cerrado: true, cierra: 0 };
    const siguientes = (await ultimosRegistros().catch(() => [])) // (sin sesión no se pueden leer los demás)
      .filter((otro) => otro.uid === suyo.uid && !otro.cerrado && otro.clave > clave);
    const cierra = siguientes.filter((otro) => !otro.empezado).map((otro) => otro.abre)[0] || 0;
    return { ...suyo, cerrado: suyo.cerrado || siguientes.some((otro) => otro.empezado), cierra };
  } catch (error) {
    if (error && error.code === "permission-denied") return null; // (sin sesión, uno que no existe)
    throw error;
  }
}

// Los de las últimas semanas y los que aún no han abierto, del más viejo al más nuevo. (Se miran varias veces seguidas: los
// leídos valen un minuto)
let leidos = { cuando: 0, promesa: null };
export const olvidarRegistros = () => (leidos = { cuando: 0, promesa: null });

async function ultimosRegistros() {
  if (!leidos.promesa || Date.now() - leidos.cuando > 60000) {
    const promesa = pedirRegistros();
    leidos = { cuando: Date.now(), promesa };
    promesa.catch(() => leidos.promesa === promesa && olvidarRegistros());
  }
  return (await leidos.promesa).map((suyo) => ({ ...suyo, empezado: suyo.abre <= Date.now() }));
}

export const registrosMios = async () => (await ultimosRegistros()).filter((suyo) => suyo.uid === usuarioActual().uid);

async function pedirRegistros() {
  const { bd, fn } = baseDeDatos();
  const desde = new Date(Date.parse(hoy()) - DIAS * 86400000).toISOString().slice(0, 10);
  const instantanea = await fn.getDocs(fn.query(
    fn.collection(bd, "foro"), fn.where(fn.documentId(), ">=", `semana_${desde}`), fn.where(fn.documentId(), "<", "semana_a"), fn.limit(40)
  ));
  return instantanea.docs.filter((documento) => /^semana_\d{4}-\d{2}-\d{2}_\w+$/.test(documento.id)).map(registroLeido);
}

// El que se ofrece ahora, { clave, plantilla, apuntados, cierra: cuándo abre el siguiente (0: no se sabe) }, o null. (Cualquiera puede escribir en «foro»: solo valen los del
// administrador)
export async function semanaVigente() {
  const todos = (await ultimosRegistros()).filter((suyo) => !suyo.cerrado);
  const abiertos = todos.filter((suyo) => suyo.empezado).reverse();
  for (const suyo of abiertos) {
    if ((await rolDe(suyo.uid)) !== "admin") continue;
    const plantilla = await leerPlantilla(idDePlantilla(suyo.clave));
    const siguiente = todos.find((otro) => otro.uid === suyo.uid && !otro.empezado);
    if (plantilla && plantilla.creador === suyo.uid) return { clave: suyo.clave, plantilla, apuntados: suyo.apuntados, cierra: siguiente ? siguiente.abre : 0 };
  }
  return null;
}

// ¿Se puede apuntar alguien más al de esa plantilla? (Para no anunciar uno en el que ya no cabe nadie)
export async function haySitio(idPlantilla) {
  const plantilla = await leerPlantilla(idPlantilla);
  const suyo = plantilla && await leerRegistro(claveDe(plantilla));
  return Boolean(suyo) && !suyo.cerrado && suyo.apuntados.length < plazasDe(plantilla);
}

// ---------- Ofrecerlo (solo el administrador) ----------

export const hiloDelRegistro = (locke) => ({
  id: idDeRegistro(claveDe(locke)), categoria: "busco", titulo: `${TIPO_SEMANA.nombre}: ${locke.nombre}`, texto: "", juego: locke.juego, juegoOtro: locke.juegoOtro
});

// Empieza a ofrecerse (o vuelve, si había dejado). El que hubiera antes deja de ofrecerse
export async function ofrecerSemana(locke) {
  olvidarRegistros();
  const clave = claveDe(locke);
  const { fn } = baseDeDatos();
  if (await leerRegistro(clave)) await fn.updateDoc(registro(clave), { cerrado: false });
  else {
    await crearHilos([hiloDelRegistro(locke)]);
    await ponermeEnElRegistro(clave, true); // (quien lo propone también lo juega)
  }
  for (const otro of await ultimosRegistros()) {
    if (!otro.cerrado && otro.empezado && otro.clave !== clave && otro.uid === usuarioActual().uid) await dejarDeOfrecer(otro.clave);
  }
  olvidarRegistros();
}

// Más (o menos) plazas en el que ya se ofrece
export async function ponerPlazas(idPlantilla, plazas) {
  const { bd, fn } = baseDeDatos();
  await fn.updateDoc(fn.doc(bd, "lockes", idPlantilla), { plazas: Math.min(PLAZAS_MAX, plazas), actualizado: Date.now() });
}

// Después de mirar la partida de alguien: ok, las señales que se dan por buenas (con eso ya puede llevarse el premio); fuera,
// quitarlo de la clasificación y del premio
export async function guardarRevision(clave, uid, { ok = [], fuera = false }) {
  await baseDeDatos().fn.updateDoc(registro(clave), { [`revision.${uid}`]: { ok, fuera } });
  revisiones.set(clave, { ...revisiones.get(clave), [uid]: { ok, fuera } });
}

// ¿Es el primero que hay? (Su anuncio lo explica todo desde el principio)
export const esElPrimero = async (clave) => (await ultimosRegistros()).every((suyo) => suyo.clave >= clave || suyo.uid !== usuarioActual().uid);

// Nadie más puede apuntarse y su mensaje de inicio deja de salir. Quien ya lo juega, sigue
export async function dejarDeOfrecer(clave) {
  const { bd, fn } = baseDeDatos();
  if (await leerRegistro(clave)) await fn.updateDoc(registro(clave), { cerrado: true });
  await fn.deleteDoc(fn.doc(bd, "anuncios", idDeAnuncio(idDePlantilla(clave))));
  olvidarRegistros();
}

// ---------- Apuntarse ----------

// Crea tu locke, igual que la plantilla, y devuelve su id (o el del que ya tenías). Falla con «semana-cerrada» o «semana-llena»
export async function apuntarme(plantilla) {
  const clave = claveDe(plantilla);
  const mio = miLockeDe(clave);
  if (mio) return mio.id;
  const suyo = await leerRegistro(clave);
  if (!suyo || suyo.cerrado) throw new Error("semana-cerrada");
  if (suyo.apuntados.length >= plazasDe(plantilla) && !suyo.apuntados.includes(usuarioActual().uid)) throw new Error("semana-llena");

  const { uid } = usuarioActual();
  const perfil = miPerfil();
  const id = await crearLocke({
    nombre: plantilla.nombre, descripcion: plantilla.descripcion, tipo: TIPO_SEMANA,
    juego: plantilla.juego, juegoOtro: plantilla.juegoOtro, kanto: conKanto(plantilla),
    vidas: plantilla.vidasIniciales || 0, vidasIlimitadas: plantilla.vidasIlimitadas,
    normas: plantilla.normas, rutasPropias: plantilla.rutasPropias, capsPropios: plantilla.capsPropios,
    randomizer: plantilla.randomizer, arbitro: plantilla.arbitro,
    combates: [], invitados: [], nombres: { [uid]: perfil.nombre }, fotos: { [uid]: perfil.foto || "" },
    semana: clave, premio: plantilla.premio
  });
  // Lo apunta también la web cada vez que mira cómo voy: si aquí falla, no pasa nada
  try {
    await ponermeEnElRegistro(clave, true);
    await apuntarLoMio(clave, { locke: id, medallas: 0, de: 0, vidas: plantilla.vidasIniciales || 0, estado: "jugando" });
  } catch (error) {
    console.error("El locke está creado, pero aún no sales en la clasificación", error);
  }
  return id;
}

async function ponermeEnElRegistro(clave, si) {
  const { fn } = baseDeDatos();
  await fn.updateDoc(registro(clave), { [`likes.${usuarioActual().uid}`]: si ? true : fn.deleteField() });
}

// ---------- Cómo van ----------

const ORDEN = { pasado: 0, jugando: 1, sinpartida: 2, sinrandom: 2, fuera: 3 };

// [{ uid, nombre, foto, medallas, de, vidas, estado }] de esos apuntados, el que mejor va primero. Yo siempre salgo
export async function quienesVan(clave, apuntados, cuantos = PLAZAS_MAX) {
  const { uid } = usuarioActual();
  const orden = apuntados.includes(uid) ? [uid, ...apuntados.filter((otro) => otro !== uid)] : apuntados;
  const perfiles = await perfilesDe(orden.slice(0, cuantos));
  return ordenar([...perfiles.values()]
    .filter((perfil) => perfil.semanas && perfil.semanas[clave] && perfil.semanas[clave].estado)
    .map((perfil) => ({ uid: perfil.uid, nombre: perfil.nombre, foto: perfil.foto || "", ...perfil.semanas[clave] })));
}

// Los apuntados, para las caras de las tarjetas (Inicio y Lockes): en la copia de cada uno solo está él. Devuelve { total,
// gente: [los primeros, yo delante] }, o null si no es de la semana o aún no se sabe; entonces, al llegar, llama a alLlegar
export const CARAS = 6;
const CADA_CARAS = 5 * 60 * 1000;
const carasSabidas = new Map(); // mi uid y la clave -> { cuando, pidiendo, datos, esperan }

export function carasDeLaSemana(locke, alLlegar) {
  const clave = claveDe(locke);
  if (!clave) return null;
  const mia = `${usuarioActual().uid} ${clave}`;
  const sabidas = carasSabidas.get(mia) || { cuando: 0, pidiendo: false, datos: null, esperan: new Set() };
  carasSabidas.set(mia, sabidas);
  if (sabidas.pidiendo || Date.now() - sabidas.cuando > CADA_CARAS) sabidas.esperan.add(alLlegar);
  if (!sabidas.pidiendo && sabidas.esperan.size) pedirCaras(clave, sabidas);
  return sabidas.datos;
}

async function pedirCaras(clave, sabidas) {
  sabidas.pidiendo = true;
  const { uid } = usuarioActual();
  try {
    const suyo = await leerRegistro(clave);
    if (suyo) {
      const otros = suyo.apuntados.filter((otro) => otro !== uid && !(suyo.revision[otro] || {}).fuera);
      const perfiles = await perfilesDe([uid, ...otros.slice(0, CARAS - 1)]);
      sabidas.datos = { total: otros.length + 1, gente: [...perfiles.values()].map(({ uid: suUid, nombre, foto }) => ({ uid: suUid, nombre, foto: foto || "" })) };
    }
  } catch (error) {
    console.error("No se han podido leer los apuntados al locke de la semana", error);
  }
  sabidas.cuando = Date.now();
  sabidas.pidiendo = false;
  const esperan = [...sabidas.esperan];
  sabidas.esperan.clear();
  for (const funcion of esperan) funcion();
}

// En vivo, quién está apuntado (para la campana: js/avisos.js). Devuelve la función para dejar de escuchar
export function escucharApuntados(clave, alCambiar) {
  const { uid } = usuarioActual();
  return baseDeDatos().fn.onSnapshot(registro(clave), (documento) => {
    if (!documento.exists()) return;
    const suyo = registroLeido(documento);
    const caras = carasSabidas.get(`${uid} ${clave}`);
    if (caras && caras.datos && caras.datos.total !== suyo.apuntados.length) caras.cuando = 0; // que se vuelvan a leer
    alCambiar(suyo.apuntados.filter((otro) => otro !== uid && !(suyo.revision[otro] || {}).fuera));
  }, (error) => console.error("No se ha podido escuchar quién se apunta al locke de la semana", error));
}

// Primero quien la ha terminado; luego, quien tiene más medallas y, a igualdad, más vidas; detrás, los que aún no han
// vinculado su partida, y los que están fuera, al final
export const ordenar = (gente) => gente.sort((uno, otro) =>
  (ORDEN[uno.estado] ?? 1) - (ORDEN[otro.estado] ?? 1) || (otro.medallas || 0) - (uno.medallas || 0) || (otro.vidas || 0) - (uno.vidas || 0));

// (medallasDelLocke, de ./medallas.js: la trae quien llama, para no bajarla al arrancar la web)
export function comoVoy(locke, medallasDelLocke) {
  const { uid } = usuarioActual();
  const { tiene, version } = medallasDe(locke, uid);
  const de = medallasDelLocke(locke, version).length;
  // Del archivo de su partida, si es de un juego que se sabe leer
  const mio = loMio(claveDe(locke));
  const seLee = JUEGOS_LEIBLES.includes(locke.juego);
  const falta = !seLee ? "" : locke.randomizer && !mio.random ? "sinrandom" : mio.leidas === undefined ? "sinpartida" : "";
  const pasado = seLee ? mio.premio || (mio.liga && !falta) : seHaPasadoLaRom(locke, uid) || (locke.estado === "cerrado" && locke.ganador === uid);
  const estado = pasado ? "pasado"
    : locke.estado === "cerrado" || estaEliminado(locke, uid) || seHaRendido(locke, uid) ? "fuera"
    : falta || "jugando";
  return { locke: locke.id, medallas: seLee ? mio.leidas || 0 : tiene.filter((i) => i < de).length, de, vidas: Math.max(0, Number((locke.vidas || {})[uid]) || 0), estado };
}

// (Firestore no guarda el orden de los campos)
const comoTexto = (semanas) => JSON.stringify(Object.keys(semanas || {}).sort()
  .map((clave) => [clave, ...["locke", "medallas", "de", "vidas", "estado"].map((campo) => semanas[clave][campo])]));

// Lo mío en ese: lo que pone en mi perfil
export const loMio = (clave) => ((miPerfil() || {}).semanas || {})[clave] || {};

// Todo lo que se escribe en «semanas», de uno en uno: se guarda el mapa entero
let cola = Promise.resolve();
const aLaCola = (hacer) => (cola = cola.catch(() => {}).then(hacer));

export const apuntarLoMio = (clave, datos) => aLaCola(() =>
  guardarMiPerfil({ semanas: { ...((miPerfil() || {}).semanas || {}), [clave]: { ...loMio(clave), ...datos } } }));

// ---------- El chat de todos ----------

// Los últimos mensajes ({ id, uid, texto, creado }), del más nuevo al más viejo y sin los de quien tengo bloqueado
export function escucharChatSemana(clave, alCambiar, alFallar) {
  return escucharComentarios(
    idDeRegistro(clave), (mensajes) => alCambiar(mensajes.filter((mensaje) => !estaBloqueado(mensaje.uid))), alFallar,
    { recientesPrimero: true, limite: MENSAJES }
  );
}

export const escribirEnLaSemana = (clave, texto) => comentar(idDeRegistro(clave), texto);
export const borrarDeLaSemana = (clave, idMensaje) => borrarComentario(idDeRegistro(clave), idMensaje);

// ---------- Mi locke, al día ----------

// Lo que el administrador puede corregir con la gente ya jugando: se copia al de cada uno
const SE_COPIAN = ["nombre", "descripcion", "normas", "rutasPropias", "capsPropios", "arbitro", "premio"];
const revisados = new Set(); // claves ya comparadas con su plantilla en esta visita

async function igualarConLaPlantilla(locke) {
  const clave = claveDe(locke);
  if (esPlantilla(locke) || locke.estado === "cerrado" || revisados.has(clave)) return;
  revisados.add(clave);
  const plantilla = await leerPlantilla(idDePlantilla(clave));
  if (!plantilla) return;
  const distintos = SE_COPIAN.filter((campo) => JSON.stringify(plantilla[campo] ?? null) !== JSON.stringify(locke[campo] ?? null));
  if (!distintos.length) return;
  const { bd, fn } = baseDeDatos();
  await fn.updateDoc(fn.doc(bd, "lockes", locke.id), { ...Object.fromEntries(distintos.map((campo) => [campo, plantilla[campo] ?? null])), actualizado: Date.now() });
}

let temporizador = 0;
const enElRegistro = new Set(); // claves en las que ya se sabe que estoy

async function mirar() {
  if (!usuarioActual() || !miPerfil() || !lockesDelServidor()) return;
  try {
    const mios = misLockes().filter((locke) => locke.semana && soyCreador(locke));
    const { medallasDelLocke } = mios.length ? await import("./medallas.js") : {};
    const seMiran = [...mios].sort((uno, otro) => (otro.creado || 0) - (uno.creado || 0)).slice(0, MAX_MIOS);
    for (const locke of seMiran) await igualarConLaPlantilla(locke);

    const antes = miPerfil().semanas || {};
    const ahora = { ...antes };
    const borradas = Object.keys(antes).filter((clave) => antes[clave].locke && !mios.some((locke) => claveDe(locke) === clave));
    for (const clave of borradas) {
      const queda = Object.fromEntries(["huella", "premio", "random", "senales", "vigilado"].filter((campo) => antes[clave][campo]).map((campo) => [campo, antes[clave][campo]]));
      if (queda.huella || queda.premio) ahora[clave] = queda;
      else delete ahora[clave];
    }
    for (const locke of seMiran) ahora[claveDe(locke)] = { ...antes[claveDe(locke)], ...comoVoy(locke, medallasDelLocke) };
    if (comoTexto(ahora) !== comoTexto(antes)) await guardarMiPerfil({ semanas: ahora });

    for (const clave of seMiran.map(claveDe)) {
      if (enElRegistro.has(clave)) continue;
      const suyo = await leerRegistro(clave);
      if (suyo && !suyo.apuntados.includes(usuarioActual().uid)) await ponermeEnElRegistro(clave, true);
      if (suyo) enElRegistro.add(clave);
    }
    for (const clave of borradas) {
      enElRegistro.delete(clave);
      if (await leerRegistro(clave)) await ponermeEnElRegistro(clave, false);
    }
  } catch (error) {
    console.error("No se ha podido apuntar cómo vas en el locke de la semana", error);
  }
}

// El administrador, una vez por visita: deja preparados los próximos. (Probando la web en el ordenador, no: escribiría en la base
// de datos de verdad antes de que esté publicada)
let cicloDe = "";
async function mirarElCiclo() {
  const usuario = usuarioActual();
  if (!usuario || cicloDe === usuario.uid || !miPerfil() || !lockesDelServidor() || /^(localhost|127\.)/.test(location.hostname)) return;
  cicloDe = usuario.uid;
  try {
    if ((await miRol()) !== "admin") return;
    const { ponerAlDiaElCiclo } = await import("../versus/ciclo-semana.js");
    await ponerAlDiaElCiclo();
  } catch (error) {
    console.error("No se han podido preparar los próximos lockes de la semana", error);
  }
}

// Se llama una vez al arrancar la web (js/sesion.js)
export function iniciarSemana() {
  const luego = () => {
    clearTimeout(temporizador);
    temporizador = setTimeout(() => {
      aLaCola(mirar);
      mirarElCiclo();
    }, 3000);
  };
  alCambiarLockes(luego);
  alCambiarMiPerfil(luego);
}
