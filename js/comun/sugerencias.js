// ---------- Sugerencias (el cuadro «Enviar sugerencia» de Inicio) ----------
//
// Antes iban por correo con formsubmit.co, y el correo del desarrollador tenía que estar escrito en
// el código de la web, a la vista de cualquiera. Ahora se guardan en Firestore y solo el
// administrador las lee, en la pestaña «Sugerencias» del foro (js/foro/index.js).
//
//   sugerencias/{id}  { texto, uid (null sin sesión), nombre, idioma, creado }
//
// Se pueden mandar sin sesión (las reglas lo dejan con uid null; App Check frena los robots). Las
// reglas están en firestore.rules, en «Sugerencias».

import { usuarioActual, baseDeDatos, alCambiarSesion } from "./nube.js";
import { miRol } from "./foro.js";
import { idioma } from "./idioma.js";

export const MAX_SUGERENCIA = 3000;

function accesoBD() {
  const base = baseDeDatos();
  if (!base) throw new Error("sin-nube");
  return base;
}

export async function enviarSugerencia(texto, nombre) {
  const { bd, fn } = accesoBD();
  const usuario = usuarioActual();
  await fn.addDoc(fn.collection(bd, "sugerencias"), {
    texto: String(texto).trim().slice(0, MAX_SUGERENCIA),
    uid: usuario ? usuario.uid : null,
    nombre: usuario ? String(nombre || "").slice(0, 40) : "",
    idioma,
    creado: fn.serverTimestamp()
  });
}

function leida(documento) {
  const datos = documento.data({ serverTimestamps: "estimate" });
  const creado = datos.creado && datos.creado.toMillis ? datos.creado.toMillis() : 0;
  return { id: documento.id, ...datos, creado };
}

// Las últimas, en vivo, para la campana (js/avisos.js). Solo si eres el administrador; a los demás, nada.
export function escucharSugerencias(funcion) {
  let parar = null;
  alCambiarSesion(async (usuario) => {
    if (parar) parar();
    parar = null;
    funcion([]);
    if (!usuario || (await miRol()) !== "admin") return;
    // (por si se ha cambiado de cuenta mientras tanto)
    if ((usuarioActual() || {}).uid !== usuario.uid || parar) return;
    const { bd, fn } = accesoBD();
    parar = fn.onSnapshot(
      fn.query(fn.collection(bd, "sugerencias"), fn.orderBy("creado", "desc"), fn.limit(20)),
      (instantanea) => funcion(instantanea.docs.map(leida)),
      (error) => console.warn("No se han podido escuchar las sugerencias", error)
    );
  });
}

// Solo el administrador (las reglas no dejan a nadie más)
export async function cargarSugerencias() {
  const { bd, fn } = accesoBD();
  const instantanea = await fn.getDocs(
    fn.query(fn.collection(bd, "sugerencias"), fn.orderBy("creado", "desc"), fn.limit(100))
  );
  return instantanea.docs.map(leida);
}

// Al borrar la cuenta: las mías, aunque aún no se hayan leído
export async function borrarMisSugerencias() {
  const { bd, fn } = accesoBD();
  const usuario = usuarioActual();
  if (!usuario) return;
  const mias = await fn.getDocs(fn.query(fn.collection(bd, "sugerencias"), fn.where("uid", "==", usuario.uid)));
  await Promise.all(mias.docs.map((documento) => fn.deleteDoc(documento.ref)));
}

export async function borrarSugerencia(id) {
  const { bd, fn } = accesoBD();
  await fn.deleteDoc(fn.doc(bd, "sugerencias", id));
}
