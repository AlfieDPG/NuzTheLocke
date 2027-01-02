// ---------- El panel de la derecha de un locke abierto: actividad y chat juntos ----------
//
// Al abrir un locke (js/versus/index.js), a su derecha va este panel: lo que ha ido pasando
// (js/versus/actividad.js, textoSuceso) y los mensajes del chat del locke, mezclados por fecha como
// el chat de un directo, con un filtro Todo / Chat / Actividad. El botón de actividad de la ficha
// de un rival filtra para ver solo lo suyo. Con un solo jugador no hay chat: solo la actividad. Menos en el locke de la
// semana, que juega cada uno en el suyo: ahí el chat es el de todos los apuntados (js/comun/semana.js).
//
// Se escucha en vivo solo mientras el locke está abierto (cada cosa que llega es una lectura).

import { icono } from "../comun/iconos.js";
import { escaparHTML } from "../comun/utilidades.js";
import { usuarioActual } from "../comun/nube.js";
import { claseMarcoDe, colorEnChatDe } from "../comun/fichas.js";
import { lockePorId, escucharActividad } from "../comun/lockes.js";
import { escucharMensajesLocke, enviarMensajeLocke, MAX_MENSAJE } from "../comun/chat.js";
import { textoSuceso, iconoSuceso } from "./actividad.js";
import { claveDe, escucharChatSemana, escribirEnLaSemana, borrarDeLaSemana } from "../comun/semana.js";
import { perfilesDe } from "../comun/perfiles.js";
import { explicarFallo, miSilencio, segundosDeEspera, soyAdministrador } from "../comun/foro.js";
import { confirmar } from "../comun/ventanas.js";
import { t, LOCALE } from "../comun/idioma.js";
import { recordado, recordar } from "../comun/recordar.js";

let panel = null;
let idLocke = null;
let filtro = "todo";    // "todo" | "chat" | "actividad"
const FILTROS = ["todo", "chat", "actividad"];
let filtroPintado = -1; // dónde estaba el parche de los filtros la última vez (-1: aún no)
let uidFiltrado = null; // solo lo de esta persona
let sucesos;            // undefined: aún no ha llegado; null: no se ha podido leer
let mensajes = [];
let pararActividad = null;
let pararChat = null;
let personas = new Map(); // en el chat de la semana, quién es cada uno: uid -> { nombre, foto }

function hace(cuando) {
  const segundos = Math.max(0, (Date.now() - cuando) / 1000);
  if (segundos < 60) return t("ahora");
  if (segundos < 3600) return t("hace {n} min", { n: Math.floor(segundos / 60) });
  if (segundos < 86400) return t("hace {n} h", { n: Math.floor(segundos / 3600) });
  if (segundos < 2 * 86400) return t("ayer");
  return new Date(cuando).toLocaleDateString(LOCALE, { day: "numeric", month: "short" });
}

const conChat = (locke) => (locke.jugadores || []).length > 1 || Boolean(claveDe(locke));

// En el chat de la semana, lo que se puede hacer con un mensaje: borrar el tuyo (o cualquiera, el administrador) y denunciar
function plantillaAcciones(mensaje, mio) {
  const accion = (cual, dibujo, texto) => `<button type="button" class="panel-accion" data-accion-mensaje="${cual}" data-mensaje="${escaparHTML(mensaje.id)}" title="${texto}" aria-label="${texto}">${icono(dibujo)}</button>`;
  return mio || soyAdministrador() ? accion("borrar", "papelera", t("Borrar mensaje")) : accion("denunciar", "bandera", t("Denunciar"));
}

function plantillaCabeza(locke) {
  const quien = uidFiltrado ? escaparHTML((locke.nombres || {})[uidFiltrado] || t("Jugador")) : "";
  const boton = (valor, texto) => `<button data-filtro="${valor}" class="${filtro === valor ? "activo" : ""}">${texto}</button>`;
  return `
    <div class="panel-cabeza">
      <h3>${icono(conChat(locke) ? "mensaje" : "actividad")} ${conChat(locke) ? t("Actividad y chat") : t("Actividad")}</h3>
      ${conChat(locke) ? `<div class="panel-filtros">${boton("todo", t("Todo"))}${boton("chat", t("Chat"))}${boton("actividad", t("Actividad"))}</div>` : ""}
      ${uidFiltrado ? `<div class="panel-solo">${t("Solo lo de {nombre}", { nombre: quien })}<button class="panel-quitar-solo" aria-label="${t("Ver lo de todos")}" title="${t("Ver lo de todos")}">${icono("aspa")}</button></div>` : ""}
    </div>`;
}

function plantillaHilo(locke) {
  if (sucesos === undefined) return "";
  const yo = (usuarioActual() || {}).uid;
  const deLaSemana = Boolean(claveDe(locke));
  const cosas = [];
  if (filtro !== "chat" && sucesos) {
    for (const suceso of sucesos) {
      if (uidFiltrado && suceso.uid !== uidFiltrado) continue;
      const texto = textoSuceso(suceso, locke);
      if (texto) cosas.push({ cuando: suceso.cuando, html: `<div class="panel-suceso suceso-${escaparHTML(suceso.tipo || "")} ${suceso.delta < 0 ? "resta" : ""}"><span class="suceso-icono">${iconoSuceso(suceso)}</span><span>${texto}</span><time>${hace(suceso.cuando)}</time></div>` });
    }
  }
  if (filtro !== "actividad" && conChat(locke)) {
    for (const mensaje of mensajes) {
      if (uidFiltrado && mensaje.uid !== uidFiltrado) continue;
      const mio = mensaje.uid === yo;
      const color = colorEnChatDe(mensaje.uid); // del color de su perfil, como en js/chat.js
      const quien = (deLaSemana && personas.get(mensaje.uid)) || { nombre: (locke.nombres || {})[mensaje.uid], foto: (locke.fotos || {})[mensaje.uid] };
      const nombre = quien.nombre || t("Jugador");
      const foto = quien.foto || "";
      // La cara de quien habla: a la izquierda la de los demás, a la derecha la tuya
      const cara = `<span class="panel-cara ${claseMarcoDe(mensaje.uid)}" title="${escaparHTML(nombre)}">${foto ? `<img src="${escaparHTML(foto)}" alt="" referrerpolicy="no-referrer" data-quitar-si-falla>` : escaparHTML((nombre[0] || "?").toUpperCase())}</span>`;
      cosas.push({
        cuando: mensaje.creado,
        html: `
          <div class="panel-linea ${mio ? "mio" : ""}">
            ${mio ? "" : cara}
            <div class="panel-mensaje ${mio ? "mio" : ""} ${color.clase}" style="${color.estilo}">
              ${mio ? "" : deLaSemana ? `<button type="button" class="panel-nombre" data-persona="${escaparHTML(mensaje.uid)}">${escaparHTML(nombre)}</button>` : `<b>${escaparHTML(nombre)}</b>`}
              <p>${escaparHTML(mensaje.texto)}</p>
            </div>
            ${deLaSemana ? plantillaAcciones(mensaje, mio) : ""}
            ${mio ? cara : ""}
          </div>`
      });
    }
  }
  if (!cosas.length) {
    const vacio = sucesos === null && filtro !== "chat" ? t("No se ha podido cargar.")
      : deLaSemana && filtro !== "actividad" ? t("Este chat es de todos los que juegan el locke de la semana. ¡Saluda!")
      : t("Todavía no ha pasado nada.");
    return `<p class="panel-vacio">${vacio}</p>`;
  }
  // Lo más nuevo, abajo (como en un chat)
  return cosas.sort((una, otra) => una.cuando - otra.cuando).map((cosa) => cosa.html).join("");
}

function pintar() {
  if (!panel || !idLocke) return;
  const locke = lockePorId(idLocke);
  if (!locke) return;
  const hilo = panel.querySelector(".panel-hilo");
  const alFinal = !hilo || hilo.scrollHeight - hilo.scrollTop - hilo.clientHeight < 80;
  const escrito = panel.querySelector(".panel-campo");
  const texto = escrito ? escrito.value : "";
  const conFoco = escrito && document.activeElement === escrito;

  panel.innerHTML = `
    ${plantillaCabeza(locke)}
    <div class="panel-hilo">${plantillaHilo(locke)}</div>
    ${conChat(locke) && (locke.estado !== "cerrado" || claveDe(locke))
      ? `<form class="panel-escribir">
           <input class="panel-campo" type="text" maxlength="${MAX_MENSAJE}" autocomplete="off" placeholder="${claveDe(locke) ? t("Escribe a todos…") : t("Escribe en el chat…")}" aria-label="${t("Mensaje para el chat del locke")}">
           <button type="submit" aria-label="${t("Enviar")}" title="${t("Enviar")}">${icono("enviar")}</button>
         </form>
         <p class="panel-error" hidden></p>`
      : ""}`;

  // Los filtros: el parche de lo elegido se desliza desde donde estaba (se pinta allí y se mueve)
  const filtros = panel.querySelector(".panel-filtros");
  if (filtros) {
    const ahora = FILTROS.indexOf(filtro);
    filtros.style.setProperty("--i", filtroPintado < 0 ? ahora : filtroPintado);
    void filtros.offsetWidth;
    filtros.style.setProperty("--i", ahora);
    filtroPintado = ahora;
  }

  const campo = panel.querySelector(".panel-campo");
  if (campo) {
    campo.value = texto;
    if (conFoco) campo.focus();
  }
  const nuevo = panel.querySelector(".panel-hilo");
  if (alFinal) nuevo.scrollTop = nuevo.scrollHeight;
}

async function enviar() {
  const campo = panel.querySelector(".panel-campo");
  const texto = campo.value;
  if (!idLocke || !texto.trim()) return;
  const semana = claveDe(lockePorId(idLocke));
  const decir = (que) => {
    const error = panel.querySelector(".panel-error");
    if (!error) return;
    error.hidden = false;
    error.textContent = que;
  };
  // El chat de la semana va más despacio: entre uno y otro, 20 segundos (js/comun/foro.js)
  if (semana && segundosDeEspera()) {
    decir(t("Espera {n} s para escribir otra vez: en este chat hay mucha gente.", { n: segundosDeEspera() }));
    return;
  }
  campo.value = "";
  panel.querySelector(".panel-error").hidden = true;
  try {
    await (semana ? escribirEnLaSemana(semana, texto) : enviarMensajeLocke(idLocke, texto));
  } catch (fallo) {
    console.error(fallo);
    const ahora = panel.querySelector(".panel-campo"); // (se ha podido volver a pintar)
    if (ahora && !ahora.value) ahora.value = texto;
    decir(semana ? explicarFallo(fallo, await miSilencio()) : t("No se ha podido enviar. Prueba de nuevo."));
  }
}

// Lo de cada mensaje del chat de la semana
async function hacerConMensaje(cual, idMensaje) {
  const mensaje = mensajes.find((cada) => cada.id === idMensaje);
  const semana = claveDe(lockePorId(idLocke));
  if (!mensaje || !semana) return;
  if (cual === "borrar") {
    if (await confirmar(t("¿Borrar este mensaje?"), { aceptar: t("Borrar") })) await borrarDeLaSemana(semana, idMensaje);
    return;
  }
  const { prepararSeccion } = await import("../navegacion.js");
  const foro = await prepararSeccion("foro");
  foro.denunciarPersona(mensaje.uid, `${(personas.get(mensaje.uid) || {}).nombre || ""}: ${mensaje.texto}`.slice(0, 700));
}

// Quiénes son los que hablan en el chat de la semana (no están en mi locke)
async function conocer(llegados) {
  const nuevas = [...new Set(llegados.map((mensaje) => mensaje.uid))].filter((uid) => !personas.has(uid));
  if (!nuevas.length) return;
  const suyas = personas;
  for (const [uid, perfil] of await perfilesDe(nuevas)) suyas.set(uid, perfil);
  if (suyas === personas) pintar();
}

function parar() {
  if (pararActividad) pararActividad();
  if (pararChat) pararChat();
  pararActividad = pararChat = null;
}

// El panel (vacío) dentro de su sitio. Una vez.
export function montarPanel(elemento) {
  panel = elemento;
  panel.addEventListener("click", (e) => {
    const boton = e.target.closest("[data-filtro]");
    if (boton) {
      filtro = boton.dataset.filtro;
      recordar("panel:filtro", { locke: idLocke, filtro });
      pintar();
      return;
    }
    const accion = e.target.closest("[data-accion-mensaje]");
    if (accion) {
      hacerConMensaje(accion.dataset.accionMensaje, accion.dataset.mensaje).catch((error) => console.error(error));
      return;
    }
    const persona = e.target.closest("[data-persona]");
    if (persona) {
      import("../perfil.js").then((modulo) => modulo.abrirPerfilDe(persona.dataset.persona)).catch((error) => console.error(error));
      return;
    }
    if (e.target.closest(".panel-quitar-solo")) {
      uidFiltrado = null;
      pintar();
    }
  });
  panel.addEventListener("submit", (e) => {
    e.preventDefault();
    enviar();
  });
}

// Empieza a escuchar el locke abierto (o lo deja si ya era ese)
export function mostrarPanel(id) {
  if (id === idLocke) {
    pintar();
    return;
  }
  parar();
  idLocke = id;
  // Al recargar, el filtro que tenía este locke (js/comun/recordar.js)
  const antes = recordado("panel:filtro");
  filtro = antes && antes.locke === id && FILTROS.includes(antes.filtro) ? antes.filtro : "todo";
  filtroPintado = -1;
  uidFiltrado = null;
  sucesos = undefined;
  mensajes = [];
  personas = new Map();
  pintar();
  pararActividad = escucharActividad(id, (llegados) => {
    sucesos = llegados;
    pintar();
  });
  const locke = lockePorId(id);
  if (locke && conChat(locke)) {
    const semana = claveDe(locke);
    pararChat = (semana ? escucharChatSemana : escucharMensajesLocke)(
      semana || id,
      (nuevos) => {
        mensajes = nuevos;
        pintar();
        if (semana) conocer(nuevos).catch((error) => console.error("No se sabe quién habla en el chat de la semana", error));
      },
      (fallo) => console.error("No se ha podido leer el chat del locke", fallo)
    );
  }
}

export function ocultarPanel() {
  parar();
  idLocke = null;
  if (panel) panel.innerHTML = "";
}

// El botón de actividad de la ficha de un rival: solo lo suyo
export function filtrarPanel(uid) {
  uidFiltrado = uid;
  if (filtro === "chat") filtro = "todo";
  pintar();
}

