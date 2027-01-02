// ---------- Mensajes de inicio y regalos de Pokédólares ----------
//
// La ventana que le sale a todo el mundo al entrar, una sola vez, con o sin regalo. Los nuevos los
// escribe el administrador en el foro, pestaña «Moderación» (js/foro/moderacion.js):
//
//   anuncios/{id}                   { titulo, texto, tituloEn, textoEn, pokedolares, activo, creado, estilo }
//                                   (estilo: su diseño, de js/comun/estilos-mensaje.js; sin él, el normal)
//                                   (con id «semana_{id}», el que anuncia el locke de la semana: lleva un botón para
//                                   leer sus normas y apuntarse, y no le sale a quien ya lo juega; js/versus/semana.js)
//   perfiles/{uid}.regalosCobrados  { idAnuncio: Pokédólares }  (0 si era solo un mensaje)
//   perfiles/{uid}.ultimoRegalo     el último que se ha apuntado (lo piden las reglas)
//
// Lo cobrado se copia en el perfil: un mensaje se puede quitar (se borra) sin que nadie pierda lo suyo.
// Las reglas (firestore.rules, «regalosBien») miran que sea justo lo que regala.
//
// Los de antes están aquí escritos, en REGALOS, y de esos se guarda solo que los has canjeado:
//
//   perfiles/{uid}.regalosVistos  { idRegalo: cuándo }
//
// Un regalo suma al saldo (saldo() en fichas.js) solo si lo has canjeado. Los ya pasados llevan
// «retirado»: su ventana no vuelve a salir (quien lo canjeó lo conserva; quien no, ya no lo tiene).
// También se retiran desde «Moderación»: queda un anuncios/{su id} con activo: false. Y si se editan allí, un
// anuncios/{su id} con activo: true, que manda sobre lo escrito aquí.

import { usuarioActual, baseDeDatos } from "./nube.js";
import { alCambiarMiPerfil, miPerfil, guardarMiPerfil } from "./perfiles.js";
import { pendiente as algoAMedias } from "./pendiente.js";
import { t, LOCALE, segunIdioma } from "./idioma.js";
import { escaparHTML } from "./utilidades.js";
import { cargarHoja } from "./hojas.js";
import { ESTILO_NORMAL, claseDeEstilo, escenaDeEstilo, adornosDeEstilo, regaloDeEstilo, dibujosListos, celebrarCanje } from "./estilos-mensaje.js";

export const MAX_TITULO_MENSAJE = 100;
export const MAX_TEXTO_MENSAJE = 3000;
export const MAX_REGALO = 100000;
const FIRMA = "Alfie";

export const REGALOS = [
  {
    id: "100-usuarios",
    pokedolares: 2000,
    titulo: "¡Ya somos más de 100!",
    // Antes de la cantidad
    texto: "¡Hola! Solo quería contaros que NuzTheLocke ya ha pasado de los 100 usuarios. ¡Gracias por usar la web!\n\nPara celebrarlo, os dejo un regalo a todos:",
    // Después de la cantidad
    despues: "Ya los tenéis en vuestro saldo: gastadlos en la Tienda o en huevos de la Colección, dentro de «Juegos».\n\nY una cosa más: si os gusta la web, pasádsela a vuestros amigos, a vuestro grupo de lockes o a quien sepáis que está jugando uno. Cuantos más seamos, más cosas podré ir añadiendo. ¡A por los 200!",
    firma: "Alfie",
    retirado: true
  },
  {
    // 2026-11: la web estuvo caída 24 horas
    id: "web-caida-2026-11",
    retirado: true,
    pokedolares: 1000,
    titulo: "¡La web vuelve a funcionar!",
    texto: "¡Hola! Durante las últimas 24 horas NuzTheLocke ha tenido problemas y no se podía entrar. Ya está todo arreglado y la web funciona como siempre: no os preocupéis, no se ha perdido nada.\n\nPor las molestias, os dejo un regalo a todos:",
    despues: "Ya los tenéis en vuestro saldo: gastadlos en la Tienda o en huevos de la Colección, dentro de «Juegos».\n\n¡Gracias por la paciencia!",
    firma: "Alfie"
  },
  {
    // 2026-11-27: el estilo «Parches» (y los tutoriales de cada sección)
    id: "parches-2026-11",
    pokedolares: 2000,
    titulo: "¡NuzTheLocke estrena estilo!",
    texto: "¡Hola! La web estrena estilo: ahora todo está hecho de parches cosidos, como los de una mochila, con sus costuras y su relieve. Junto con el logo nuevo, creo que le da a NuzTheLocke mucha personalidad. Espero que os guste tanto como a mí.\n\nTambién he metido tutoriales en cada sección: la primera vez que entréis en una, os explica cómo funciona, por si había algo que no terminaba de quedar claro.\n\nY sobre todo quería daros las gracias. No estoy haciendo ningún tipo de promoción y, aun así, cada día somos más. Es todo gracias al boca a boca y a que invitáis a vuestros amigos, y os estoy muy agradecido. Por eso, entre otras cosas, he hecho esta gran actualización, y voy a seguir currando para que la web mejore cada día.\n\nPara celebrarlo, os dejo un regalo a todos:",
    despues: "Pulsad «¡Canjear!» y se suman a vuestro saldo: gastadlos en la Tienda o en huevos de la Colección, dentro de «Juegos».\n\nSiento los fallos que dan algunas cosas, como el randomizer: tiene tantísimas combinaciones que no puedo probarlas todas, así que, de alguna forma, vosotros también sois mis beta testers. Si veis cualquier error o se os ocurre alguna mejora, contádmelo en el Foro o en el buzón de sugerencias de Inicio.\n\n¡Mil gracias por estar ahí!",
    boton: "¡Canjear!",
    firma: "Alfie"
  },
  {
    // 2026-12-20: los bloqueos de LaLiga tiraban la web (estaba en Cloudflare); pasa a GitHub Pages
    id: "bloqueos-laliga-2026-12",
    pokedolares: 4000,
    titulo: "¡Problema solucionado!",
    texto: "¡Hola! Este fin de semana muchos no habéis podido entrar en NuzTheLocke durante buena parte del día. No era cosa vuestra ni de la web: en España, LaLiga bloquea muchísimas páginas mientras se juegan los partidos de fútbol, para cortar las retransmisiones piratas, y la nuestra caía en esos bloqueos sin tener nada que ver.\n\nYa está solucionado: he cambiado la web a un sitio que no bloquean. Vosotros no tenéis que hacer nada: la dirección sigue siendo www.nuzthelocke.es y todo lo que tenéis guardado en vuestra cuenta sigue igual. Y quien aún entraba por la dirección antigua de GitHub llega ya directamente aquí: ahora solo hay una web y estamos todos en la misma.\n\nPor las molestias, os dejo un regalo a todos:",
    despues: "Pulsad «¡Canjear!» y se suman a vuestro saldo: gastadlos en la Tienda o en huevos de la Colección, dentro de «Juegos».\n\n¡Gracias por la paciencia y por seguir ahí!",
    boton: "¡Canjear!",
    firma: "Alfie"
  },
  {
    // 2027-01-01: el aguinaldo de Año Nuevo, con el diseño de Navidad
    id: "feliz-2027",
    estilo: "navidad",
    creado: Date.UTC(2027, 0, 1, 12),
    pokedolares: 5000,
    titulo: "¡Feliz 2027!",
    texto: "¡Hola! Ya estamos en 2027 y no quería empezar el año sin felicitaros. Espero que lo hayáis estrenado con los vuestros, comiendo de más y sin atragantaros con las uvas.\n\nGracias por estar aquí: por jugar vuestros lockes en la web, por enseñársela a vuestros amigos y por avisarme cuando algo no va. Se nota un montón, y este año quiero seguir mejorándola con vosotros.\n\nY como no hay Año Nuevo sin aguinaldo, aquí tenéis el vuestro:",
    despues: "Pulsad «¡Canjear!» y se suman a vuestro saldo: gastadlos en la Tienda o en huevos de la Colección, dentro de «Juegos».\n\n¡Feliz año a todos, y que los críticos caigan siempre de vuestro lado!",
    boton: "¡Canjear!",
    firma: "Alfie"
  }
];

const parrafos = (texto) => String(texto || "")
  .split(/\n\s*\n/)
  .filter((parrafo) => parrafo.trim())
  .map((parrafo) => `<p>${escaparHTML(parrafo.trim()).replace(/\n/g, "<br>")}</p>`)
  .join("");

// Lo que suman los regalos que ha canjeado
export function fichasDeRegalos(perfil) {
  const vistos = (perfil && perfil.regalosVistos) || {};
  const cobrados = Object.values((perfil && perfil.regalosCobrados) || {}).reduce((suma, n) => suma + (Number(n) || 0), 0);
  return cobrados + REGALOS.reduce((suma, regalo) => suma + (vistos[regalo.id] ? regalo.pokedolares : 0), 0);
}

// ---------- Los que escribe el administrador ----------

// { mensajes: los activos, del más viejo al más nuevo; retirados: los ids de REGALOS quitados desde la web }
async function leerAnuncios() {
  const { bd, fn } = baseDeDatos();
  const instantanea = await fn.getDocs(fn.collection(bd, "anuncios"));
  const mensajes = [];
  const retirados = new Set();
  for (const documento of instantanea.docs) {
    const datos = documento.data({ serverTimestamps: "estimate" });
    if (!datos.activo) {
      retirados.add(documento.id);
      continue;
    }
    mensajes.push({
      id: documento.id,
      deLaNube: true,
      titulo: datos.titulo || "",
      texto: datos.texto || "",
      tituloEn: datos.tituloEn || "",
      textoEn: datos.textoEn || "",
      pokedolares: Number(datos.pokedolares) || 0,
      estilo: datos.estilo || ESTILO_NORMAL,
      creado: datos.creado && datos.creado.toMillis ? datos.creado.toMillis() : 0,
      firma: FIRMA
    });
  }
  mensajes.sort((uno, otro) => uno.creado - otro.creado);
  return { mensajes, retirados };
}

// Los de aquí que siguen saliendo tal cual (ni retirados ni editados desde la web)
const escritosActivos = ({ mensajes, retirados }) =>
  REGALOS.filter((regalo) => !regalo.retirado && !retirados.has(regalo.id) && !mensajes.some((mensaje) => mensaje.id === regalo.id));

// Para «Moderación»: todos los que le salen ahora a quien entra, el más nuevo primero
export async function mensajesActivos() {
  const leidos = await leerAnuncios();
  return [...escritosActivos(leidos), ...leidos.mensajes].reverse();
}

// Lo que se guarda de un mensaje. (El diseño, solo si no es el normal.)
const paraGuardar = ({ titulo, texto, tituloEn = "", textoEn = "", pokedolares = 0, estilo = ESTILO_NORMAL }, fn) =>
  ({ titulo, texto, tituloEn, textoEn, pokedolares, activo: true, creado: fn.serverTimestamp(), ...(estilo === ESTILO_NORMAL ? {} : { estilo }) });

// Solo el administrador (las reglas no dejan a nadie más)
export async function publicarMensaje(datos) {
  const { bd, fn } = baseDeDatos();
  await fn.addDoc(fn.collection(bd, "anuncios"), paraGuardar(datos, fn));
}

// Cambiar uno ya creado, con su mismo id: a quien ya lo vio no le vuelve a salir y conserva lo que cobró. (La fecha
// pasa a ser la de ahora: lo piden las reglas.)
export async function editarMensaje(mensaje, datos) {
  const { bd, fn } = baseDeDatos();
  await fn.setDoc(fn.doc(bd, "anuncios", mensaje.id), paraGuardar(datos, fn));
}

// Sus textos para editarlo. Los escritos en REGALOS van en dos trozos y con el inglés en el diccionario
export async function textosParaEditar(mensaje) {
  if (mensaje.deLaNube) return mensaje;
  const { default: en } = await import("../idiomas/en/index.js");
  const juntar = (traducir) => [mensaje.texto, mensaje.despues].filter(Boolean).map(traducir).join("\n\n");
  const conIngles = en[mensaje.titulo] && en[mensaje.texto];
  return {
    ...mensaje,
    texto: juntar((texto) => texto),
    tituloEn: conIngles ? en[mensaje.titulo] : "",
    textoEn: conIngles ? juntar((texto) => en[texto] || texto) : ""
  };
}

// Deja de salirle a la gente; quien ya lo había canjeado conserva el regalo
export async function quitarMensaje(mensaje) {
  const { bd, fn } = baseDeDatos();
  const referencia = fn.doc(bd, "anuncios", mensaje.id);
  // (los de REGALOS, aunque estén editados, no se borran: volvería a salir el escrito aquí)
  if (!REGALOS.some((regalo) => regalo.id === mensaje.id)) await fn.deleteDoc(referencia);
  else await fn.setDoc(referencia, { titulo: mensaje.titulo, texto: "", tituloEn: "", textoEn: "", pokedolares: 0, activo: false, creado: fn.serverTimestamp() });
}

// Los textos en el idioma de la web: los escritos aquí, del diccionario; los de la nube, en español o, si
// los lleva, en inglés para quien no tenga la web en español
export function tituloDeMensaje(mensaje) {
  return mensaje.deLaNube ? segunIdioma(mensaje.titulo, mensaje.tituloEn) : t(mensaje.titulo);
}

function textosDe(mensaje) {
  return mensaje.deLaNube
    ? { texto: segunIdioma(mensaje.texto, mensaje.textoEn), despues: "" }
    : { texto: t(mensaje.texto), despues: t(mensaje.despues) };
}

// ---------- La ventana ----------

let enseñando = false;
let anuncios = null;          // lo de leerAnuncios, o null si aún no ha llegado
let anunciosDe = "";          // la cuenta con la que se han pedido
const fallidos = new Set();   // los que no se han podido apuntar: no vuelven a salir hasta recargar

// El id de la plantilla del locke de la semana que anuncia ese mensaje, o "" (js/comun/semana.js, idDeAnuncio)
const semanaDe = (regalo) => (/^semana_(\w+)$/.exec(regalo.id) || [])[1] || "";

const yaLoJuega = (perfil, regalo) =>
  Boolean(semanaDe(regalo)) && Object.keys((perfil && perfil.semanas) || {}).some((clave) => clave.endsWith(`_${semanaDe(regalo)}`));

// El locke que anuncia ya está completo: id del mensaje -> si cabe alguien más (se mira una vez por visita, justo antes de
// enseñarlo; null, mientras)
const conSitio = new Map();

async function mirarSiHaySitio(regalo) {
  conSitio.set(regalo.id, null);
  try {
    const { haySitio } = await import("./semana.js");
    conSitio.set(regalo.id, await haySitio(semanaDe(regalo)));
  } catch (error) {
    console.error("No se ha podido saber si quedan plazas en el locke de la semana", error);
    conSitio.set(regalo.id, true);
  }
  revisar();
}

function pendiente(perfil) {
  const vistos = { ...((perfil && perfil.regalosVistos) || {}), ...((perfil && perfil.regalosCobrados) || {}) };
  return [...escritosActivos(anuncios), ...anuncios.mensajes]
    .find((regalo) => !(regalo.id in vistos) && !fallidos.has(regalo.id) && !yaLoJuega(perfil, regalo) && conSitio.get(regalo.id) !== false) || null;
}

// La ventana tal como la ve la gente, con el diseño del mensaje (js/comun/estilos-mensaje.js). Con «prueba» (desde
// «Moderación») no apunta nada al cerrarse.
export async function enseñarMensaje(regalo, { prueba = false } = {}) {
  if (!prueba) enseñando = true;
  await cargarHoja("mensajes");
  await dibujosListos(regalo.estilo);
  const { texto, despues } = textosDe(regalo);
  const conSemana = Boolean(semanaDe(regalo)) && !regalo.pokedolares; // (con regalo, primero se canjea)
  const dialogo = document.createElement("dialog");
  // Ventana «Parches» (css/layout.css): la escena, el título y el resto, que se desplaza; el botón, siempre a la vista
  dialogo.className = `ventana-web ventana-parche regalo-ventana ${claseDeEstilo(regalo.estilo)}`;
  dialogo.innerHTML = `
    <div class="ventana-desliza">
      ${escenaDeEstilo(regalo.estilo)}
      <h2 class="mensaje-cinta"><span>${escaparHTML(tituloDeMensaje(regalo))}</span></h2>
      <div class="ventana-texto regalo-antes">${parrafos(texto)}</div>
      ${regalo.pokedolares
        ? `<div class="regalo-cantidad">
            ${regaloDeEstilo(regalo.estilo)}
            <span class="ficha-moneda grande"></span>
            <strong>+${regalo.pokedolares.toLocaleString(LOCALE, { useGrouping: "always" })}</strong>
            <span>${t("Pokédólares")}</span>
          </div>`
        : ""}
      <div class="ventana-texto regalo-despues">
        ${parrafos(despues)}
        ${regalo.firma ? `<p class="regalo-firma">— ${regalo.firma}</p>` : ""}
      </div>
    </div>
    <div class="dialogo-botones">
      ${conSemana ? `<button type="button" class="ventana-cancelar">${t("Ahora no")}</button>` : ""}
      <button type="button" class="ventana-aceptar">${t(conSemana ? "Ver y apuntarme" : regalo.boton || (!regalo.deLaNube ? "¡Gracias!" : regalo.pokedolares ? "¡Canjear!" : "Vale"))}</button>
    </div>
    <div class="mensaje-adornos" aria-hidden="true">${adornosDeEstilo(regalo)}</div>`;
  document.body.appendChild(dialogo);

  // Se apunta una sola vez: al canjearlo o, si se cierra sin pulsar el botón, al cerrarse. Se cumple con si ha ido bien
  let apuntado = null;
  const apuntar = () => {
    if (!apuntado) {
      apuntado = prueba ? Promise.resolve(true) : guardarMiPerfil(regalo.deLaNube
        ? { [`regalosCobrados.${regalo.id}`]: regalo.pokedolares, ultimoRegalo: regalo.id }
        : { [`regalosVistos.${regalo.id}`]: Date.now() }
      ).then(() => true, (error) => {
        console.error(error); // saldrá otra vez la próxima vez que entre
        fallidos.add(regalo.id);
        return false;
      });
    }
    return apuntado;
  };

  const boton = dialogo.querySelector(".ventana-aceptar");
  if (conSemana) dialogo.querySelector(".ventana-cancelar").addEventListener("click", () => dialogo.close());
  boton.addEventListener("click", async () => {
    if (conSemana) {
      dialogo.close();
      verLaSemana(regalo);
      return;
    }
    boton.disabled = true;
    const guardado = apuntar();
    await celebrarCanje(dialogo);
    // (sin conexión, lo guardado no llega a cumplirse: no se espera más de un momento)
    const bien = Boolean(regalo.pokedolares) && await Promise.race([guardado, new Promise((cumplir) => setTimeout(cumplir, 1500, false))]);
    if (!dialogo.open) return; // cerrada con Esc mientras tanto
    if (semanaDe(regalo)) ofrecer(dialogo, "Ver y apuntarme", () => verLaSemana(regalo));
    else if (bien && (prueba || convieneLaTienda())) ofrecer(dialogo, "Ir a la Tienda", () => !prueba && irALaTienda());
    else dialogo.close();
  });
  dialogo.addEventListener("close", async () => {
    dialogo.remove();
    if (prueba) return;
    await apuntar();
    enseñando = false;
    revisar(); // por si hay otro regalo detrás
  });
  dialogo.showModal();
}

// Recién canjeado, la ventana ofrece ir a gastarlo (2027-01-01: casi nadie de los nuevos llegaba a la Tienda). No si
// detrás hay otro regalo (lo ofrece el último) ni si venía a hacer otra cosa, p. ej. con una invitación a un locke
function convieneLaTienda() {
  const siguiente = pendiente(miPerfil());
  return !algoAMedias() && !(siguiente && siguiente.pokedolares);
}

async function irALaTienda() {
  const { irA } = await import("../navegacion.js");
  irA("tienda");
}

async function verLaSemana(regalo) {
  try {
    const { abrirSemana } = await import("../versus/semana.js");
    await abrirSemana(semanaDe(regalo));
  } catch (error) {
    console.error("No se ha podido abrir el locke de la semana", error);
  }
}

// Con lo canjeado ya sumado, los dos botones del final: dejarlo o hacer algo más
function ofrecer(dialogo, texto, hacer) {
  const botones = dialogo.querySelector(".dialogo-botones");
  botones.innerHTML = `
    <button type="button" class="ventana-cancelar">${t("Ahora no")}</button>
    <button type="button" class="ventana-aceptar">${t(texto)}</button>`;
  const ir = botones.querySelector(".ventana-aceptar");
  botones.querySelector(".ventana-cancelar").addEventListener("click", () => dialogo.close());
  ir.addEventListener("click", () => {
    dialogo.close();
    hacer(); // (probándolo desde «Moderación», a la Tienda no se va)
  });
  ir.focus();
}

// Con sesión, el perfil cargado y ya con mote (si no, está la ventana obligatoria del nombre)
function revisar() {
  const perfil = miPerfil();
  const usuario = usuarioActual();
  if (enseñando || !usuario || !perfil || !perfil.mote) return;
  if (anunciosDe !== usuario.uid) pedirAnuncios(usuario.uid);
  if (!anuncios) return;
  const regalo = pendiente(perfil);
  if (!regalo) return;
  // Ni encima de otra ventana ni en medio de lo que venía a hacer (una invitación a un locke, «Crear un locke»:
  // js/invitacion.js). Se espera a que acabe
  if (document.querySelector("dialog[open]") || (algoAMedias() && !adelantar)) {
    clearTimeout(reintento);
    reintento = setTimeout(revisar, 500);
    return;
  }
  if (semanaDe(regalo) && !conSitio.get(regalo.id)) {
    if (!conSitio.has(regalo.id)) mirarSiHaySitio(regalo);
    return;
  }
  enseñarMensaje(regalo);
}

let reintento = 0;
let adelantar = false; // los mensajes, antes que lo que esté a medias (cuandoNoHayaMensajes)

// Una vez por visita y cuenta. Si las reglas aún no los dejan leer, solo los escritos aquí; con otro fallo
// (sin conexión), ninguno hasta la próxima vez.
function pedirAnuncios(uid) {
  anunciosDe = uid;
  anuncios = null;
  fallidos.clear();
  leerAnuncios()
    .catch((error) => {
      console.error("No se han podido leer los mensajes de inicio", error);
      return error && error.code === "permission-denied" ? { mensajes: [], retirados: new Set() } : null;
    })
    .then((leidos) => {
      if (anunciosDe !== uid) return;
      anuncios = leidos;
      revisar();
    });
}

// Enseña ya los mensajes que haya y se cumple cuando no queda ninguno: para una invitación con apuesta, que igual se
// paga con lo que regalan (js/invitacion.js). Si en un rato no se sabe si los hay (sin conexión), también se cumple.
export function cuandoNoHayaMensajes(espera = 5000) {
  const desde = Date.now();
  adelantar = true;
  return new Promise((cumplir) => {
    const mirar = () => {
      const sabido = Boolean(anuncios) && anunciosDe === (usuarioActual() || {}).uid;
      if (enseñando || (sabido ? pendiente(miPerfil()) : Date.now() - desde < espera)) {
        setTimeout(mirar, 150);
        return;
      }
      adelantar = false;
      cumplir();
    };
    mirar();
  });
}

export function iniciarRegalos() {
  alCambiarMiPerfil(revisar);
}
