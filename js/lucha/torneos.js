// ---------- Torneos en «Combates»: la ventana (lista, crear uno y su cuadro) ----------
//
// Se abre con «Torneos» de «Tu marcador». Tres pantallas dentro de la misma ventana:
//   · la lista: tus torneos (invitaciones primero) y «Nuevo torneo»
//   · crear: nombre, a quién invitar (3 o 7 amigos: 4 u 8 con quien lo crea) y las reglas
//   · uno: el cuadro (cuartos, semifinales, final), con «Jugar» en tu partido
// Los datos, en js/comun/torneos.js. Jugar un partido abre la ventana de retar de siempre con el rival
// y las reglas ya puestas (lo hace js/lucha/index.js con «alJugar»).

import { icono } from "../comun/iconos.js";
import { escaparHTML } from "../comun/utilidades.js";
import { t } from "../comun/idioma.js";
import { usuarioActual } from "../comun/nube.js";
import { amigosAceptados, perfilesDeAmigos } from "../comun/perfiles.js";
import { misLuchas } from "../comun/luchas.js";
import { confirmar, avisar } from "../comun/ventanas.js";
import { deslizarElegidos, olvidarDeslizadores } from "../comun/deslizadores.js";
import {
  TAMANOS, misTorneos, torneoPorId, cuadroDe, rondasDe, alCambiarTorneos, fallanLosTorneos, invitacionesDeTorneo,
  crearTorneo, invitarAlTorneo, aceptarTorneo, salirDelTorneo, empezarTorneo, borrarTorneo
} from "../comun/torneos.js";
import { buscarGente, miBusqueda, sigueBuscando } from "../comun/busca-gente.js";
import { explicarFallo, miSilencio } from "../comun/foro.js";
import { alCambiarAvisosForo, solicitudesDe } from "../comun/avisos-foro.js";
import { abrirPlazas } from "../versus/buscar.js";

const GENERACIONES = [9, 8, 7, 6, 5, 4, 3, 2, 1];
const GEN_ORDINAL = ["", "1.ª", "2.ª", "3.ª", "4.ª", "5.ª", "6.ª", "7.ª", "8.ª", "9.ª"];
const MAX_TORNEOS_LISTA = 6;

let dialogo = null;
let pantalla = { cual: "lista" }; // { cual: "lista" | "crear" | "torneo", id? }
let creando = null;              // lo de crear: { nombre, invitados: Set, gen, nivel, vistaPrevia, tiempo, tera, id? (invitar a más) }
let alJugar = () => {};
let alVer = () => {};

const yo = () => (usuarioActual() || {}).uid || "";

function nombreEn(torneo, uid) {
  return (torneo.nombres || {})[uid] || t("Jugador");
}

function fotoEn(torneo, uid) {
  const foto = (torneo.fotos || {})[uid] || "";
  const letra = escaparHTML((nombreEn(torneo, uid)[0] || "?").toUpperCase());
  return `<span class="lucha-foto tr-foto ${foto ? "" : "sin-foto"}">${foto ? `<img src="${escaparHTML(foto)}" alt="" referrerpolicy="no-referrer">` : letra}</span>`;
}

function textoReglas(reglas) {
  return [
    t("{n} gen", { n: GEN_ORDINAL[reglas.gen] || reglas.gen }),
    reglas.nivel === "50" ? t("Todos al 50") : t("Niveles del equipo"),
    reglas.vistaPrevia === false ? t("Sin vista previa") : "",
    reglas.tiempo ? t("1 minuto por turno") : "",
    reglas.gen === 9 && reglas.tera === false ? t("Sin tera") : ""
  ].filter(Boolean).join(" · ");
}

function nombreDeRonda(ronda, rondas) {
  const desdeElFinal = rondas - 1 - ronda;
  return [t("Final"), t("Semifinales"), t("Cuartos")][desdeElFinal] || t("Ronda {n}", { n: ronda + 1 });
}

function textoEstado(torneo) {
  if (torneo.estado === "fin") return t("Ganó {nombre}", { nombre: escaparHTML(nombreEn(torneo, torneo.ganador)) });
  if (torneo.estado === "jugando") return t("En juego");
  const aceptados = torneo.jugadores.filter((uid) => (torneo.estados || {})[uid] === "aceptado").length;
  return t("Apuntados {n} de {total}", { n: aceptados, total: torneo.jugadores.length });
}

// ---------- La lista ----------

function pintarLista() {
  const uid = yo();
  const invitaciones = new Set(invitacionesDeTorneo().map((torneo) => torneo.id));
  const lista = misTorneos().slice().sort((uno, otro) =>
    Number(invitaciones.has(otro.id)) - Number(invitaciones.has(uno.id))
    || Number(otro.estado !== "fin") - Number(uno.estado !== "fin")
    || (otro.actualizado || 0) - (uno.actualizado || 0));
  const filas = lista.map((torneo) => `
    <article class="tr-fila ${torneo.estado}" data-torneo="${escaparHTML(torneo.id)}">
      ${icono("trofeo")}
      <span class="tr-fila-texto">
        <b>${escaparHTML(torneo.nombre || t("Torneo"))}</b>
        <small>${textoEstado(torneo)} · ${escaparHTML(textoReglas(torneo.reglas || {}))}</small>
      </span>
      ${invitaciones.has(torneo.id)
        ? `<button type="button" class="boton-gris tr-rechazar">${t("Rechazar")}</button>
           <button type="button" class="boton-seccion tr-aceptar">${t("Unirme")}</button>`
        : `<button type="button" class="boton-gris tr-abrir">${t("Ver")}</button>`}
    </article>`);
  const huecos = Array.from({ length: Math.max(0, MAX_TORNEOS_LISTA - filas.length) }, () => `<div class="tr-hueco"></div>`);
  return `
    ${fallanLosTorneos() ? `<div class="tr-barra"><span class="error">${fallanLosTorneos() === "permisos" ? t("Firebase no deja leer los torneos. Falta publicar las reglas de Firestore.") : t("No se han podido cargar los torneos.")}</span></div>` : ""}
    <div class="tr-lista">${[...filas, ...huecos].join("")}</div>
    ${!uid ? `<p class="lucha-aviso">${t("Entra con tu cuenta para jugar torneos.")}</p>` : ""}
    <div class="dialogo-botones">
      <button type="button" class="boton-seccion boton-izquierda tr-nuevo">${icono("mas")} ${t("Nuevo torneo")}</button>
      <button type="button" class="boton-gris tr-cerrar">${t("Cancelar")}</button>
    </div>`;
}

// ---------- Crear (o invitar a más) ----------

function amigosParaInvitar(torneo = null) {
  const ya = new Set(torneo ? torneo.jugadores : []);
  const perfiles = perfilesDeAmigos();
  return amigosAceptados()
    .map((amistad) => ({ uid: amistad.otro, perfil: perfiles.get(amistad.otro) }))
    .filter(({ uid, perfil }) => perfil && !ya.has(uid))
    .sort((uno, otro) => (uno.perfil.mote || "").localeCompare(otro.perfil.mote || ""));
}

function pintarCrear() {
  const torneo = creando.id ? torneoPorId(creando.id) : null;
  const yaHay = torneo ? torneo.jugadores.length : 1;
  const total = yaHay + creando.invitados.size;
  const amigos = amigosParaInvitar(torneo);
  const vale = creando.busca ? total < creando.plazas : TAMANOS.includes(total) || (torneo && total <= 8 && creando.invitados.size > 0);
  const boton = (dato, valor, texto, elegido) => `<button type="button" data-${dato}="${valor}" class="${elegido ? "elegido" : ""}">${texto}</button>`;
  return `
    ${torneo ? "" : `
      <label class="tr-campo">${t("Nombre")}
        <input class="tr-nombre" maxlength="60" value="${escaparHTML(creando.nombre)}" placeholder="${t("Torneo de los viernes")}">
      </label>`}
    <span class="etiqueta-campo">${t("Invitar")} <small class="tr-cuenta ${TAMANOS.includes(total) ? "bien" : ""}">${t("{n} jugadores (con 4 u 8 se puede empezar)", { n: total })}</small></span>
    <div class="tr-amigos">
      ${amigos.length ? amigos.map(({ uid, perfil }) => `
        <label class="tr-amigo ${creando.invitados.has(uid) ? "elegido" : ""}">
          <input type="checkbox" data-invitar="${escaparHTML(uid)}" ${creando.invitados.has(uid) ? "checked" : ""} ${!creando.invitados.has(uid) && total >= 8 ? "disabled" : ""}>
          ${perfil.foto ? `<img src="${escaparHTML(perfil.foto)}" alt="" referrerpolicy="no-referrer">` : `<span class="tr-letra">${escaparHTML(((perfil.mote || "?")[0] || "?").toUpperCase())}</span>`}
          <span>${escaparHTML(perfil.mote || perfil.nombre || "")}</span>
        </label>`).join("") : `<p class="lucha-vacio">${t("No te quedan amigos a los que invitar.")}</p>`}
    </div>
    ${torneo ? "" : `
      <div class="tr-busca">
        <label><span><b>${t("Busca gente")}</b><small>${t("Sale en «Buscar lockes» y quien quiera te pide plaza. Tú decides quién entra.")}</small></span><input type="checkbox" class="interruptor" ${creando.busca ? "checked" : ""}></label>
        ${creando.busca ? `<div class="lucha-retar-nivel">${TAMANOS.map((n) => boton("plazas", n, t("Somos {n}", { n }), creando.plazas === n)).join("")}</div>` : ""}
      </div>
      <div class="tr-reglas">
        <label class="tr-campo">${t("Reglas")}
          <select class="tr-gen">${GENERACIONES.map((gen) => `<option value="${gen}" ${gen === creando.gen ? "selected" : ""}>${t("{n} gen", { n: GEN_ORDINAL[gen] })}</option>`).join("")}</select>
        </label>
        <div class="tr-campo">${t("Nivel")}
          <div class="lucha-retar-nivel">${boton("nivel", "tal", t("Niveles del equipo"), creando.nivel === "tal")}${boton("nivel", "50", t("Todos al 50"), creando.nivel === "50")}</div>
        </div>
        <div class="tr-campo">${t("Vista previa")}
          <div class="lucha-retar-nivel">${boton("previa", "si", t("Ver los equipos"), creando.vistaPrevia)}${boton("previa", "no", t("Sin vista previa"), !creando.vistaPrevia)}</div>
        </div>
        <div class="tr-campo">${t("Tiempo")}
          <div class="lucha-retar-nivel">${boton("tiempo", "no", t("Sin límite"), !creando.tiempo)}${boton("tiempo", "si", t("1 minuto por turno"), creando.tiempo)}</div>
        </div>
        ${creando.gen === 9 ? `
          <div class="tr-campo">${t("Teracristalización")}
            <div class="lucha-retar-nivel">${boton("tera", "si", t("Con tera"), creando.tera)}${boton("tera", "no", t("Sin tera"), !creando.tera)}</div>
          </div>` : ""}
      </div>`}
    <p class="tr-error error"></p>
    <div class="dialogo-botones">
      <button type="button" class="boton-gris tr-volver">${t("Cancelar")}</button>
      <button type="button" class="boton-seccion tr-crear" ${vale ? "" : "disabled"}>${torneo ? t("Invitar") : t("Crear")}</button>
    </div>`;
}

async function confirmarCrear() {
  const torneo = creando.id ? torneoPorId(creando.id) : null;
  const perfiles = perfilesDeAmigos();
  const invitados = [...creando.invitados].map((uid) => {
    const perfil = perfiles.get(uid) || {};
    return { uid, nombre: perfil.mote || perfil.nombre || "", foto: perfil.foto || "" };
  });
  const boton = dialogo.querySelector(".tr-crear");
  boton.disabled = true;
  try {
    if (torneo) {
      await invitarAlTorneo(torneo.id, invitados);
      pantalla = { cual: "torneo", id: torneo.id };
    } else {
      const nombre = creando.nombre.trim() || t("Torneo");
      const reglas = { gen: creando.gen, nivel: creando.nivel, vistaPrevia: creando.vistaPrevia, tiempo: creando.tiempo, tera: creando.tera };
      const id = await crearTorneo({ nombre, invitados, reglas });
      if (creando.busca) await ponerABuscar({ id, nombre, reglas }, creando.plazas - 1 - invitados.length);
      pantalla = { cual: "torneo", id };
    }
    creando = null;
    pintar();
  } catch (error) {
    console.error(error);
    dialogo.querySelector(".tr-error").textContent = error.code === "permission-denied"
      ? t("Firebase no lo deja. Puede que falten por publicar las reglas de Firestore.")
      : t("No se ha podido guardar. Prueba de nuevo.");
    boton.disabled = false;
  }
}

// Que salga en «Buscar lockes» (js/comun/busca-gente.js). El torneo ya está: si esto falla, se dice y ya está
async function ponerABuscar({ id, nombre, reglas }, faltan) {
  try {
    await buscarGente("torneo", { id, nombre, tipo: t("Torneo") }, { faltan, frase: textoReglas(reglas) });
  } catch (error) {
    console.error("No se ha podido poner el torneo en «Buscar lockes»", error);
    avisar(`${t("El torneo está guardado, pero no ha podido salir en «Buscar lockes».")}\n\n${explicarFallo(error, await miSilencio())}`);
  }
}

// Las plazas que faltan para ser 4 u 8
const faltanPara = (torneo) => TAMANOS.find((n) => n > torneo.jugadores.length) - torneo.jugadores.length;

function botonBuscar(torneo) {
  const busqueda = miBusqueda("torneo", torneo.id);
  const piden = busqueda ? solicitudesDe(busqueda.id).length : 0;
  if (piden) return `<button type="button" class="boton-seccion tr-plazas">${icono("personaMas")} ${t("Quieren entrar ({n})", { n: piden })}</button>`;
  if (sigueBuscando(busqueda)) return `<button type="button" class="boton-gris tr-plazas">${icono("lupa")} ${t("Buscando gente")}</button>`;
  return torneo.jugadores.length < 8 ? `<button type="button" class="boton-gris tr-buscar" title="${t("Sale en «Buscar lockes» y quien quiera te pide plaza. Tú decides quién entra.")}">${icono("lupa")} ${t("Buscar gente")}</button>` : "";
}

// ---------- Uno: el cuadro ----------

function filaJugador(torneo, uid, partido) {
  if (!uid) return `<div class="tr-jugador vacio"></div>`;
  const gana = partido.ganador === uid;
  const pierde = partido.ganador && !gana;
  return `
    <div class="tr-jugador ${gana ? "gana" : ""} ${pierde ? "pierde" : ""} ${uid === yo() ? "yo" : ""}">
      ${fotoEn(torneo, uid)}
      <span>${escaparHTML(nombreEn(torneo, uid))}</span>
      ${gana ? icono("corona") : ""}
    </div>`;
}

function botonDelPartido(torneo, partido) {
  const uid = yo();
  if (partido.ganador || !partido.a || !partido.b || (partido.a !== uid && partido.b !== uid)) {
    const lucha = partido.lucha && misLuchas().find((cada) => cada.id === partido.lucha);
    return lucha && lucha.estado === "fin" ? `<button type="button" class="tr-boton boton-gris" data-ver="${escaparHTML(lucha.id)}">${t("Repetición")}</button>` : "";
  }
  const lucha = partido.lucha && misLuchas().find((cada) => cada.id === partido.lucha);
  if (lucha && lucha.estado === "jugando") return `<button type="button" class="tr-boton boton-seccion" data-ver="${escaparHTML(lucha.id)}">${t("Seguir")}</button>`;
  if (lucha && lucha.estado === "reto") {
    return lucha.jugadores[1] === uid
      ? `<button type="button" class="tr-boton boton-seccion" data-ver="${escaparHTML(lucha.id)}">${t("Aceptar")}</button>`
      : `<span class="tr-espera">${t("Esperando")}</span>`;
  }
  const empate = lucha && lucha.estado === "fin" && lucha.ganador === "empate";
  return `<button type="button" class="tr-boton boton-seccion" data-jugar="${escaparHTML(partido.clave)}">${icono("lucha")} ${empate ? t("Desempatar") : t("Jugar")}</button>`;
}

function pintarTorneo(torneo) {
  const uid = yo();
  const soyCreador = torneo.creador === uid;
  const aceptados = torneo.jugadores.filter((cada) => (torneo.estados || {})[cada] === "aceptado");
  const pendientes = torneo.jugadores.filter((cada) => (torneo.estados || {})[cada] !== "aceptado");
  const puedeEmpezar = soyCreador && !pendientes.length && TAMANOS.includes(aceptados.length);
  const cabeza = `
    <div class="tr-cabeza">
      <button type="button" class="boton-gris tr-atras" aria-label="${t("Volver")}">${icono("atras")}</button>
      <span class="tr-cabeza-texto">
        <b>${escaparHTML(torneo.nombre || t("Torneo"))}</b>
        <small>${textoEstado(torneo)} · ${escaparHTML(textoReglas(torneo.reglas || {}))}</small>
      </span>
      ${soyCreador && torneo.estado !== "jugando" ? `<button type="button" class="boton-gris tr-borrar" title="${t("Borrar")}" aria-label="${t("Borrar")}">${icono("papelera")}</button>` : ""}
    </div>`;

  if (torneo.estado === "inscripcion") {
    const filas = torneo.jugadores.map((cada) => `
      <div class="tr-apuntado ${(torneo.estados || {})[cada] === "aceptado" ? "si" : ""}">
        ${fotoEn(torneo, cada)}
        <span>${escaparHTML(nombreEn(torneo, cada))}</span>
        <small>${(torneo.estados || {})[cada] === "aceptado" ? t("Dentro") : t("Sin contestar")}</small>
        ${soyCreador && cada !== uid ? `<button type="button" class="tr-quitar" data-quitar="${escaparHTML(cada)}" title="${t("Quitar")}" aria-label="${t("Quitar")}">${icono("aspa")}</button>` : ""}
      </div>`);
    const huecos = Array.from({ length: Math.max(0, 8 - filas.length) }, () => `<div class="tr-apuntado hueco"></div>`);
    return `
      ${cabeza}
      <div class="tr-apuntados">${[...filas, ...huecos].join("")}</div>
      <div class="dialogo-botones">
        ${soyCreador
          ? `${torneo.jugadores.length < 8 ? `<button type="button" class="boton-gris tr-invitar">${icono("personaMas")} ${t("Invitar a más")}</button>` : ""}
             ${botonBuscar(torneo)}
             <button type="button" class="boton-seccion tr-empezar" ${puedeEmpezar ? "" : "disabled"} title="${puedeEmpezar ? "" : escaparHTML(t("Hace falta que estén todos dentro y que seáis 4 u 8"))}">${t("Empezar")}</button>`
          : (torneo.estados || {})[uid] === "aceptado"
            ? `<button type="button" class="boton-gris tr-salir">${t("Salirme")}</button>`
            : `<button type="button" class="boton-gris tr-rechazar" data-torneo="${escaparHTML(torneo.id)}">${t("Rechazar")}</button>
               <button type="button" class="boton-seccion tr-aceptar" data-torneo="${escaparHTML(torneo.id)}">${t("Unirme")}</button>`}
      </div>`;
  }

  const cuadro = cuadroDe(torneo);
  const rondas = rondasDe(torneo.orden.length);
  return `
    ${cabeza}
    <div class="tr-cuadro" style="--rondas: ${rondas}">
      ${cuadro.map((ronda, r) => `
        <div class="tr-ronda">
          <h4>${nombreDeRonda(r, rondas)}</h4>
          <div class="tr-partidos">
            ${ronda.map((partido) => `
              <div class="tr-partido ${partido.ganador ? "hecho" : ""} ${[partido.a, partido.b].includes(uid) ? "mio" : ""}">
                ${filaJugador(torneo, partido.a, partido)}
                ${filaJugador(torneo, partido.b, partido)}
                <div class="tr-partido-pie">${botonDelPartido(torneo, partido)}</div>
              </div>`).join("")}
          </div>
        </div>`).join("")}
      <div class="tr-ronda tr-campeon">
        <h4>${t("Campeón")}</h4>
        <div class="tr-partidos">
          <div class="tr-partido ${torneo.ganador ? "hecho" : ""}">
            ${torneo.ganador ? `<div class="tr-jugador gana">${fotoEn(torneo, torneo.ganador)}<span>${escaparHTML(nombreEn(torneo, torneo.ganador))}</span>${icono("trofeo")}</div>` : `<div class="tr-jugador vacio"></div>`}
          </div>
        </div>
      </div>
    </div>`;
}

// ---------- Pintar y eventos ----------

function pintar() {
  if (!dialogo || !dialogo.open) return;
  const cuerpo = dialogo.querySelector(".tr-cuerpo");
  const titulo = dialogo.querySelector("h2");
  if (pantalla.cual === "crear" && creando) {
    titulo.innerHTML = `${icono("trofeo")} ${creando.id ? t("Invitar a más") : t("Nuevo torneo")}`;
    cuerpo.innerHTML = pintarCrear();
    deslizarElegidos(dialogo, ".lucha-retar-nivel"); // lo elegido se desliza (js/comun/deslizadores.js)
    return;
  }
  if (pantalla.cual === "torneo") {
    const torneo = torneoPorId(pantalla.id);
    if (torneo) {
      titulo.innerHTML = `${icono("trofeo")} ${t("Torneo")}`;
      cuerpo.innerHTML = pintarTorneo(torneo);
      return;
    }
    pantalla = { cual: "lista" };
  }
  titulo.innerHTML = `${icono("trofeo")} ${t("Torneos")}`;
  cuerpo.innerHTML = pintarLista();
}

export function abrirTorneos(id = "") {
  if (!dialogo) return;
  pantalla = id ? { cual: "torneo", id } : { cual: "lista" };
  creando = null;
  if (!dialogo.open) {
    olvidarDeslizadores(dialogo);
    dialogo.showModal();
  }
  pintar();
}

async function hacer(funcion, texto) {
  try {
    await funcion();
  } catch (error) {
    console.error(error);
    avisar(error.code === "permission-denied" ? t("Firebase no lo deja. Puede que falten por publicar las reglas de Firestore.") : texto || t("No se ha podido hacer. Prueba de nuevo."));
  }
}

function alPulsar(e) {
  const boton = e.target.closest("button");
  const fila = e.target.closest("[data-torneo]");
  const idFila = fila ? fila.dataset.torneo : pantalla.id;
  if (!boton) {
    if (fila && fila.classList.contains("tr-fila")) {
      pantalla = { cual: "torneo", id: idFila };
      pintar();
    }
    return;
  }
  if (boton.classList.contains("tr-cerrar")) return dialogo.close();
  if (boton.classList.contains("tr-nuevo")) {
    creando = { nombre: "", invitados: new Set(), gen: 9, nivel: "50", vistaPrevia: true, tiempo: false, tera: true, busca: false, plazas: 4 };
    pantalla = { cual: "crear" };
    return pintar();
  }
  if (boton.classList.contains("tr-invitar")) {
    creando = { id: pantalla.id, invitados: new Set() };
    pantalla = { cual: "crear" };
    return pintar();
  }
  if (boton.classList.contains("tr-volver")) {
    pantalla = creando && creando.id ? { cual: "torneo", id: creando.id } : { cual: "lista" };
    creando = null;
    return pintar();
  }
  if (boton.classList.contains("tr-crear")) return confirmarCrear();
  if (boton.classList.contains("tr-atras")) {
    pantalla = { cual: "lista" };
    return pintar();
  }
  if (boton.classList.contains("tr-abrir")) {
    pantalla = { cual: "torneo", id: idFila };
    return pintar();
  }
  if (boton.classList.contains("tr-aceptar")) return hacer(() => aceptarTorneo(idFila));
  if (boton.classList.contains("tr-rechazar")) return hacer(() => salirDelTorneo(idFila));
  if (boton.classList.contains("tr-salir")) {
    return confirmar(t("¿Salirte del torneo?"), { aceptar: t("Salirme") }).then((si) => si && hacer(() => salirDelTorneo(pantalla.id)));
  }
  if (boton.dataset.quitar) return hacer(() => salirDelTorneo(pantalla.id, boton.dataset.quitar));
  if (boton.classList.contains("tr-plazas")) return abrirPlazas(miBusqueda("torneo", pantalla.id).id);
  if (boton.classList.contains("tr-buscar")) {
    const torneo = torneoPorId(pantalla.id);
    boton.disabled = true;
    return ponerABuscar(torneo, faltanPara(torneo)).then(pintar);
  }
  if (boton.classList.contains("tr-empezar")) return hacer(() => empezarTorneo(pantalla.id));
  if (boton.classList.contains("tr-borrar")) {
    return confirmar(t("¿Borrar este torneo?"), { aceptar: t("Borrar") }).then((si) => si && hacer(async () => {
      await borrarTorneo(pantalla.id);
      pantalla = { cual: "lista" };
      pintar();
    }));
  }
  if (boton.dataset.jugar) {
    const torneo = torneoPorId(pantalla.id);
    const partido = torneo && cuadroDe(torneo).flat().find((cada) => cada.clave === boton.dataset.jugar);
    if (partido) {
      dialogo.close();
      alJugar(torneo, partido);
    }
    return undefined;
  }
  if (boton.dataset.ver) {
    dialogo.close();
    alVer(boton.dataset.ver);
  }
  return undefined;
}

function alCambiar(e) {
  if (!creando) return;
  if (e.target.matches(".tr-nombre")) creando.nombre = e.target.value;
  else if (e.target.matches("[data-invitar]")) {
    if (e.target.checked) creando.invitados.add(e.target.dataset.invitar);
    else creando.invitados.delete(e.target.dataset.invitar);
    pintar();
  } else if (e.target.matches(".tr-busca input")) {
    creando.busca = e.target.checked;
    if (creando.busca && creando.invitados.size + 1 >= creando.plazas) creando.plazas = 8;
    pintar();
  } else if (e.target.matches(".tr-gen")) {
    creando.gen = Number(e.target.value) || 9;
    pintar();
  }
}

function alPulsarOpcion(e) {
  if (!creando) return;
  const boton = e.target.closest("[data-nivel], [data-previa], [data-tiempo], [data-tera], [data-plazas]");
  if (!boton) return;
  if (boton.dataset.nivel) creando.nivel = boton.dataset.nivel;
  if (boton.dataset.plazas) creando.plazas = Number(boton.dataset.plazas);
  if (boton.dataset.previa) creando.vistaPrevia = boton.dataset.previa === "si";
  if (boton.dataset.tiempo) creando.tiempo = boton.dataset.tiempo === "si";
  if (boton.dataset.tera) creando.tera = boton.dataset.tera === "si";
  const nombre = dialogo.querySelector(".tr-nombre");
  if (nombre) creando.nombre = nombre.value;
  pintar();
}

// jugar(torneo, partido): abre la ventana de retar; ver(idLucha): abre ese combate
export function iniciarVentanaTorneos({ jugar, ver }) {
  dialogo = document.querySelector("#dialogo-torneos");
  if (!dialogo) return;
  alJugar = jugar;
  alVer = ver;
  dialogo.addEventListener("click", (e) => {
    // Pulsar fuera del recuadro (en lo oscuro de alrededor) lo cierra
    if (e.target === dialogo) {
      const caja = dialogo.getBoundingClientRect();
      if (e.clientX < caja.left || e.clientX > caja.right || e.clientY < caja.top || e.clientY > caja.bottom) {
        dialogo.close();
        return;
      }
    }
    alPulsarOpcion(e);
    alPulsar(e);
  });
  dialogo.addEventListener("change", alCambiar);
  dialogo.addEventListener("input", (e) => {
    if (creando && e.target.matches(".tr-nombre")) creando.nombre = e.target.value;
  });
  alCambiarAvisosForo(() => pantalla.cual === "torneo" && pintar()); // (alguien pide plaza)
  alCambiarTorneos(() => {
    // Mientras se escribe el nombre no se repinta (se perdería el foco)
    if (pantalla.cual !== "crear") pintar();
  });
}
