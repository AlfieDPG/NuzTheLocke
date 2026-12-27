// ---------- Entrar en un locke con un enlace ----------
//
// Además de invitar a los amigos (js/comun/lockes.js, invitarALocke), quien creó un locke puede sacar un enlace
// y mandárselo a quien quiera: al abrirlo se entra en el locke, sin tener que ser amigos antes y aunque aún no
// se tenga cuenta (js/invitacion.js). Se puede apagar cuando se quiera.
//
// Documento (invitaciones/{codigo}), reglas en firestore.rules, «Entrar con un enlace»:
//
//   { locke, creador, quien, nombre, juego, tipo: {nombre, color}, apuesta, creado }
//
// Es lo justo para enseñar a dónde te invitan sin dejar leer el locke. El código no se guarda en el locke: los
// que tienen el enlace para seguidores los lee cualquiera, y entonces cualquiera podría entrar.
//
// Entrar son dos escrituras en un mismo lote: el papel con el código (lockes/{id}/entradas/{uid}, donde las
// reglas comprueban que es de ese locke) y uno mismo en el locke, como «pendiente». Después se acepta como
// cualquier invitación (aceptarLocke), que es lo que pone las vidas y paga la apuesta si la hay.

import { usuarioActual, baseDeDatos } from "./nube.js";
import { miPerfil } from "./perfiles.js";
import { alCambiarLockes, lockePorId, soyCreador, miEstado, aceptarLocke } from "./lockes.js";
import { nombreJuego } from "./campo-juego.js";

const LETRAS = "ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789"; // sin las que se confunden
const LARGO = 20;

function codigoNuevo() {
  return [...crypto.getRandomValues(new Uint32Array(LARGO))].map((n) => LETRAS[n % LETRAS.length]).join("");
}

// ?invitacion=... en la página de la web, esté donde esté publicada
export function enlaceDeInvitacion(codigo) {
  return new URL(`?invitacion=${codigo}`, document.baseURI).href;
}

function documentoDe(codigo) {
  const { bd, fn } = baseDeDatos();
  return fn.doc(bd, "invitaciones", codigo);
}

function datosDe(locke) {
  const tipo = locke.tipo || {};
  return {
    locke: locke.id,
    creador: usuarioActual().uid,
    quien: miPerfil().mote,
    nombre: String(locke.nombre || "").slice(0, 120),
    juego: nombreJuego(locke).slice(0, 120),
    tipo: { nombre: String(tipo.nombre || "Locke").slice(0, 60), color: String(tipo.color || "").slice(0, 20) },
    apuesta: locke.apuesta || 0,
    creado: Date.now()
  };
}

// ---------- De quien creó el locke ----------

// Las invitaciones mías de ese locke (o todas, sin id)
async function misInvitaciones(idLocke) {
  const { bd, fn } = baseDeDatos();
  const filtros = [fn.where("creador", "==", usuarioActual().uid)];
  if (idLocke) filtros.push(fn.where("locke", "==", idLocke));
  return (await fn.getDocs(fn.query(fn.collection(bd, "invitaciones"), ...filtros))).docs;
}

// El enlace de ese locke: el que ya tuviera o uno nuevo
export async function sacarEnlace(idLocke) {
  const locke = await cuandoLlegue(idLocke);
  if (!locke || !soyCreador(locke) || locke.estado === "cerrado") throw new Error("Ese locke no admite enlace");
  const [ya] = await misInvitaciones(idLocke);
  if (ya) return enlaceDeInvitacion(ya.id);
  const codigo = codigoNuevo();
  await baseDeDatos().fn.setDoc(documentoDe(codigo), datosDe(locke));
  return enlaceDeInvitacion(codigo);
}

// Apaga el enlace de ese locke (o todos los míos, sin id: al borrar la cuenta)
export async function apagarEnlace(idLocke) {
  const { fn } = baseDeDatos();
  await Promise.all((await misInvitaciones(idLocke)).map((cada) => fn.deleteDoc(cada.ref)));
}

// Tras cambiar el nombre, el tipo o el juego del locke: que la invitación enseñe lo nuevo
export async function ponerAlDiaEnlace(idLocke) {
  const locke = lockePorId(idLocke);
  if (!locke || !soyCreador(locke) || locke.estado === "cerrado") return;
  const { fn } = baseDeDatos();
  for (const cada of await misInvitaciones(idLocke)) {
    await fn.setDoc(cada.ref, { ...datosDe(locke), creado: cada.data().creado });
  }
}

// Los papeles de entrada que se hayan quedado (cada uno borra el suyo al entrar)
export async function borrarEntradas(idLocke) {
  const { bd, fn } = baseDeDatos();
  const papeles = await fn.getDocs(fn.collection(bd, "lockes", idLocke, "entradas"));
  await Promise.all(papeles.docs.map((cada) => fn.deleteDoc(cada.ref)));
}

// ---------- De quien abre el enlace ----------

// { codigo, locke, quien, nombre, juego, tipo, apuesta } o null si ese enlace no existe (o lo han apagado)
export async function leerInvitacion(codigo) {
  const guardada = await baseDeDatos().fn.getDoc(documentoDe(codigo));
  return guardada.exists() ? { codigo, ...guardada.data() } : null;
}

// El locke, en cuanto llegue a mi lista (o null si en un rato no ha llegado)
function cuandoLlegue(idLocke, espera = 12000) {
  const ya = lockePorId(idLocke);
  if (ya) return Promise.resolve(ya);
  return new Promise((cumplir) => {
    let dejar = null;
    const acabar = () => {
      clearTimeout(reloj);
      if (dejar) dejar();
      cumplir(lockePorId(idLocke));
    };
    const reloj = setTimeout(acabar, espera);
    dejar = alCambiarLockes(() => {
      if (lockePorId(idLocke)) setTimeout(acabar); // cuando acabe la vuelta de avisos
    });
  });
}

// Cómo estoy en ese locke: "aceptado", "pendiente" (me invitaron y no he contestado) o "" (no estoy).
// Se pregunta al servidor: entrar otra vez estando ya dentro me pondría las vidas a cero.
export async function comoEstoyEn(idLocke) {
  const { bd, fn } = baseDeDatos();
  const { uid } = usuarioActual();
  let locke = null;
  try {
    const guardado = await fn.getDocFromServer(fn.doc(bd, "lockes", idLocke));
    locke = guardado.exists() ? guardado.data() : null;
  } catch (error) {
    if (error.code !== "permission-denied") throw error; // no me deja leerlo: no estoy dentro
  }
  return locke && (locke.jugadores || []).includes(uid) ? miEstado(locke) : "";
}

// Entra en el locke y lo acepta (con apuesta, la paga). Si no se puede, falla con el error de Firestore.
export async function entrarConInvitacion({ codigo, locke: idLocke }) {
  const estado = await comoEstoyEn(idLocke);
  if (estado !== "aceptado") {
    if (!estado) await apuntarmeConElCodigo(idLocke, codigo);
    // aceptarLocke pone las vidas que tenga el locke ahora: hay que esperar a que llegue
    if (!(await cuandoLlegue(idLocke))) throw new Error("El locke no ha llegado");
    await aceptarLocke(idLocke);
  }
  return cuandoLlegue(idLocke);
}

async function apuntarmeConElCodigo(idLocke, codigo) {
  const { bd, fn } = baseDeDatos();
  const { uid } = usuarioActual();
  const perfil = miPerfil();
  const locke = fn.doc(bd, "lockes", idLocke);
  const papel = fn.doc(bd, "lockes", idLocke, "entradas", uid);
  const lote = fn.writeBatch(bd);
  lote.set(papel, { codigo, cuando: fn.serverTimestamp() });
  lote.update(locke, {
    jugadores: fn.arrayUnion(uid),
    [`estados.${uid}`]: "pendiente",
    [`nombres.${uid}`]: perfil.mote,
    [`fotos.${uid}`]: perfil.foto || "",
    [`vidas.${uid}`]: 0,
    [`marcador.${uid}`]: 0,
    actualizado: Date.now()
  });
  await lote.commit();
  fn.deleteDoc(papel).catch((error) => console.warn("No se ha podido borrar el papel de entrada", error));
}
