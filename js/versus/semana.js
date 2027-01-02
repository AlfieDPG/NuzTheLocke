// ---------- «Locke de la semana»: las ventanas y la clasificación ----------
//
//   · abrirSemana: la que lee todo el mundo antes de apuntarse, con las normas una a una. Se llega desde «Buscar lockes»,
//     desde su mensaje de inicio (js/comun/regalos.js) y con su enlace, aunque no se tenga cuenta (js/invitacion.js).
//   · abrirGestion: la del administrador: el enlace, anunciarlo a todos, mirar las partidas en las que algo no cuadra
//     (js/partida/vigilante.js) y dejar de ofrecerlo.
//   · plantillaComoVan: la clasificación, en el sitio de los combates del locke abierto (./index.js).
//   · plantillaPremio: al lado de tu ficha, los pasos para llevarte el premio y cuáles tienes ya.
//
// Los datos, en js/comun/semana.js; lo que hay que cumplir para el premio, en js/partida/premio.js. El chat de todos está en el
// panel de la derecha (./panel.js).

import { icono } from "../comun/iconos.js";
import { escaparHTML } from "../comun/utilidades.js";
import { t, LOCALE } from "../comun/idioma.js";
import { usuarioActual } from "../comun/nube.js";
import { nombreJuego } from "../comun/campo-juego.js";
import { JUEGOS, JUEGOS_LEIBLES } from "../comun/juegos.js";
import { claseMarcoDe } from "../comun/fichas.js";
import { conKanto, lockePorId } from "../comun/lockes.js";
import { normasDeLocke, normasCompletas, normaDelCatalogo } from "../comun/normas.js";
import { medallasDelLocke, rotuloDeMedallas } from "../comun/medallas.js";
import { confirmar, avisar } from "../comun/ventanas.js";
import { explicarFallo, miSilencio, rolDe } from "../comun/foro.js";
import { TEXTOS_ARBITRO } from "../partida/infracciones.js";
import { comoVaElPremio, revisarPremio, sinRevisar } from "../partida/premio.js";
import { claveDeSenal, textoSenal } from "../partida/senales.js";
import { nombreEnIngles } from "./semanas-preparadas.js";
import { resumenNormas } from "../randomizer/reglas.js";
import {
  PLAZAS_MAX, apuntarme, claveDe, comoVoy, dejarDeOfrecer, esElPrimero, esPlantilla, guardarRevision, idDeAnuncio, leerPlantilla, leerRegistro, loMio,
  miLockeDe, ofrecerSemana, ordenar, plazasDe, ponerPlazas, quienesVan, revisionDe
} from "../comun/semana.js";

export const textoVidas = (locke) => locke.vidasIlimitadas ? t("Vidas ilimitadas")
  : t(locke.vidasIniciales === 1 ? "1 vida" : "{n} vidas", { n: locke.vidasIniciales || 0 });
export const textoApuntados = (n, locke) => t("{n} de {plazas} apuntados", { n, plazas: Math.max(n, plazasDe(locke)) });
// ¿Sabe la web leer su partida? Entonces, para salir en la clasificación hay que vincularla
const seLee = (locke) => JUEGOS_LEIBLES.includes(locke.juego);
const pokedolares = (n) => `<span class="ficha-moneda"></span> ${n.toLocaleString(LOCALE)}`;

function ventana(id) {
  let dialogo = document.querySelector(`#${id}`);
  if (!dialogo) {
    dialogo = document.createElement("dialog");
    dialogo.id = id;
    dialogo.className = "dialogo-sesion ventana-parche dialogo-buscar dialogo-semana";
    document.body.append(dialogo);
  }
  dialogo.onclose = null;
  return dialogo;
}

export function cara(perfil, clase = "") {
  const nombre = perfil.nombre || "?";
  return `<span class="bl-cara ${claseMarcoDe(perfil.uid)} ${clase}" data-inicial="${escaparHTML(nombre[0].toUpperCase())}">${perfil.foto ? `<img src="${escaparHTML(perfil.foto)}" alt="" referrerpolicy="no-referrer" data-quitar-si-falla>` : ""}</span>`;
}

// ---------- Lo que se lee antes de apuntarse ----------

// Las normas del locke, con el randomizer y el árbitro detrás: [{ nombre, texto }]. Las del catálogo, en el idioma de quien lee
function normasExplicadas(plantilla) {
  const normas = normasCompletas(normasDeLocke(plantilla)).map((norma) => normaDelCatalogo(norma.id) || norma);
  if (plantilla.randomizer) {
    const cambios = resumenNormas(plantilla.randomizer.reglas);
    normas.push({
      nombre: t("La ROM va randomizada"),
      texto: `${cambios ? `${t("Cambian: {cambios}.", { cambios })} ` : ""}${t("La preparas dentro de tu locke, en «Randomizar mi ROM»: las normas ya van puestas y a cada uno le toca una distinta.")}`
    });
  }
  if (plantilla.arbitro) {
    const vigila = Object.keys(TEXTOS_ARBITRO).filter((regla) => plantilla.arbitro[regla]).map((regla) => TEXTOS_ARBITRO[regla][0]);
    normas.push({
      nombre: t("Con árbitro"),
      texto: t("Si vinculas tu partida, la web avisa si se salta alguna de estas normas: {normas}.", { normas: vigila.join(", ") })
    });
  }
  return normas;
}

// Qué hay que hacer para que cuente (y para llevarse el premio, si lo hay), antes de apuntarse
function plantillaExplicaPremio(plantilla) {
  if (!seLee(plantilla)) return "";
  const { premio } = plantilla;
  const pasos = [
    plantilla.randomizer && t("Randomiza la ROM desde tu locke, con su botón: si lo haces por tu cuenta, no cuenta."),
    t("Empieza una partida nueva y vincúlala a tu locke antes de la primera medalla. Si juegas aquí, en «Jugar», se vincula sola."),
    t("Guarda la partida después de cada medalla."),
    t("Cuando se debilite uno de los tuyos, quítate la vida en tu locke: el juego también lleva la cuenta."),
    t("Juega siempre esa partida, sin volver a un guardado anterior ni usar los guardados rápidos del emulador."),
    t("No la cambies con ningún programa: nada de meter Pokémon, objetos ni medallas."),
    premio && (conKanto(plantilla) ? t("Entra en el Salón de la Fama, consigue también las medallas de Kanto y guarda. Los Pokédólares te llegan en ese momento.")
      : t("Entra en el Salón de la Fama y guarda. Los Pokédólares te llegan en ese momento."))
  ].filter(Boolean);
  return `
    <h3 class="semana-titulo">${premio ? `<span class="ficha-moneda"></span> ${t("El premio: {n} Pokédólares", { n: premio.toLocaleString(LOCALE) })}` : `${icono("escudo")} ${t("Para que cuente")}`}</h3>
    <div class="semana-premio-explica">
      <p>${premio ? t("Se los lleva cada uno que se lo pase, no solo el primero. Para eso, y para salir en la clasificación, hace falta tu partida vinculada:")
        : t("Para salir en la clasificación hace falta tu partida vinculada:")}</p>
      <ul>${pasos.map((paso) => `<li>${icono("visto")}<span>${paso}</span></li>`).join("")}</ul>
      <p>${premio ? t("La web comprueba que lo que tienes lo has ganado jugando. Si algo no cuadra, el administrador lo mira antes de dar el premio.")
        : t("La web comprueba que lo que tienes lo has ganado jugando.")}</p>
    </div>`;
}

function plantillaSemana(plantilla, { mio, apuntados, gente, conCuenta }) {
  const llena = !mio && apuntados >= plazasDe(plantilla);
  const juego = nombreJuego(plantilla);
  const normas = normasExplicadas(plantilla);
  const chip = (dibujo, texto) => `<span class="bl-chip">${icono(dibujo)} ${escaparHTML(texto)}</span>`;
  const paso = (dibujo, texto) => `<li>${icono(dibujo)}<span>${texto}</span></li>`;
  return `
    <div class="ventana-desliza">
      <h2>${icono("calendario")} ${t("Locke de la semana")}</h2>
      <article class="bl-fila bl-semana">
        <div class="bl-datos">
          <h3>${escaparHTML(plantilla.nombre)}</h3>
          <span class="bl-chips">
            ${juego ? chip("mando", juego) : ""}
            ${chip("corazon", textoVidas(plantilla))}
            ${plantilla.randomizer ? chip("mezclar", t("ROM randomizada")) : ""}
            ${plantilla.premio ? `<span class="bl-chip" title="${t("Para cada uno que se lo pase")}">${pokedolares(plantilla.premio)}</span>` : ""}
          </span>
        </div>
        ${apuntados ? `<span class="semana-gente"><span class="bl-caras">${gente.map((uno) => cara(uno)).join("")}</span><b>${textoApuntados(apuntados, plantilla)}</b></span>` : ""}
      </article>
      ${plantilla.descripcion ? `<p class="semana-descripcion">${escaparHTML(plantilla.descripcion)}</p>` : ""}
      ${normas.length ? `
        <h3 class="semana-titulo">${icono("libro")} ${t("Las normas")}</h3>
        <ol class="semana-normas">${normas.map((norma) => `<li><b>${escaparHTML(norma.nombre)}</b>${norma.texto ? `<p>${escaparHTML(norma.texto)}</p>` : ""}</li>`).join("")}</ol>` : ""}
      <h3 class="semana-titulo">${icono("ayuda")} ${t("Cómo funciona")}</h3>
      <ul class="semana-pasos">
        ${paso("mas", t("Al apuntarte se crea en tus lockes uno igual que este, con sus normas y sus vidas ya puestas."))}
        ${paso("mando", seLee(plantilla) ? t("Lo juegas a tu ritmo, aquí mismo o en tu emulador de siempre, con la partida vinculada: tus medallas se apuntan solas.")
          : t("Lo juegas a tu ritmo, en tu consola, en tu emulador o aquí mismo, y apuntas tus medallas y las vidas que pierdes."))}
        ${paso("escudo", t("No hay combates entre vosotros: una clasificación enseña hasta dónde llega cada uno."))}
        ${paso("mensaje", t("Dentro hay un chat para todos los que lo jugáis."))}
      </ul>
      ${plantillaExplicaPremio(plantilla)}
      ${llena ? `<p class="semana-cuenta">${t("Está completo: las {n} plazas ya tienen dueño. Si alguien lo deja, su plaza queda libre.", { n: plazasDe(plantilla) })}</p>` : conCuenta ? "" : `<p class="semana-cuenta">${t("Crea tu cuenta (es gratis, con un usuario y una contraseña o con Google) o entra con la que tengas, y ya estarás dentro del locke.")}</p>`}
      <p class="bl-error" role="status"></p>
    </div>
    <div class="dialogo-botones">
      <button type="button" class="boton-gris boton-izquierda semana-no">${mio ? t("Cerrar") : t("Ahora no")}</button>
      ${llena ? `<button type="button" class="boton-seccion" disabled>${t("Completo")}</button>`
        : !conCuenta ? `<button type="button" class="boton-gris semana-entrar">${t("Ya tengo cuenta")}</button>
           <button type="button" class="boton-seccion semana-crear">${t("Crear cuenta")}</button>`
        : mio ? `<button type="button" class="boton-seccion semana-abrir">${t("Abrir el mío")}</button>`
        : `<button type="button" class="boton-seccion semana-si">${t("Apuntarme")}</button>`}
    </div>`;
}

const textoDeFallo = async (error) => error && error.message === "semana-cerrada" ? t("Ya no se puede apuntar nadie más.")
  : error && error.message === "semana-llena" ? t("Se acaba de completar: ya no quedan plazas.")
  : explicarFallo(error, await miSilencio());

async function abrirMiLocke(id) {
  const { irA } = await import("../navegacion.js");
  await irA("lockes");
  const { abrirElLocke } = await import("./index.js");
  abrirElLocke(id);
}

// id: el de la plantilla. sinCuenta("crear" | "entrar"): qué hacer si no ha entrado. apuntarYa: ya dijo que sí, antes de
// crearse la cuenta. alCerrar: al quitar la ventana sin nada más que hacer
export async function abrirSemana(id, { sinCuenta = null, apuntarYa = false, alCerrar = () => {} } = {}) {
  const usuario = usuarioActual();
  const plantilla = await leerPlantilla(id);
  const clave = plantilla && esPlantilla(plantilla) ? claveDe(plantilla) : "";
  const suyo = clave ? await leerRegistro(clave) : null;
  const mio = clave && usuario ? miLockeDe(clave) : null;
  const esSuyo = Boolean(suyo) && suyo.uid === plantilla.creador && (!usuario || (await rolDe(suyo.uid)) === "admin");
  if (!esSuyo || (suyo.cerrado && !mio)) {
    alCerrar();
    await avisar(`${t("Este locke de la semana ya no está abierto.")}\n\n${t("Si hay otro, lo tienes arriba en «Buscar lockes».")}`);
    return;
  }
  if (apuntarYa && suyo.apuntados.length < plazasDe(plantilla)) {
    const nuevo = await apuntarme(plantilla);
    alCerrar();
    await abrirMiLocke(nuevo);
    return;
  }

  const gente = usuario ? await quienesVan(clave, suyo.apuntados, 5).catch(() => []) : [];
  const dialogo = ventana("dialogo-semana");
  dialogo.innerHTML = plantillaSemana(plantilla, { mio, apuntados: suyo.apuntados.length, gente, conCuenta: Boolean(usuario) });
  let sigue = false; // se cierra para hacer otra cosa: alCerrar, después
  dialogo.onclose = () => !sigue && alCerrar();
  dialogo.onclick = async (e) => {
    const boton = e.target.closest("button");
    if (!boton) return;
    if (boton.matches(".semana-no")) dialogo.close();
    else if (boton.matches(".semana-crear, .semana-entrar")) {
      sigue = true;
      dialogo.close();
      sinCuenta(boton.matches(".semana-crear") ? "crear" : "entrar");
    } else if (boton.matches(".semana-abrir")) {
      dialogo.close();
      await abrirMiLocke(mio.id);
    } else if (boton.matches(".semana-si")) {
      for (const cada of dialogo.querySelectorAll("button")) cada.disabled = true;
      dialogo.querySelector(".bl-error").textContent = "";
      try {
        const nuevo = await apuntarme(plantilla);
        cerrarLasDeDebajo();
        dialogo.close();
        await abrirMiLocke(nuevo);
      } catch (error) {
        console.error(error);
        for (const cada of dialogo.querySelectorAll("button")) cada.disabled = false;
        dialogo.querySelector(".bl-error").textContent = await textoDeFallo(error);
      }
    }
  };
  dialogo.showModal();
  dialogo.querySelector(".ventana-desliza").scrollTop = 0;
  [...dialogo.querySelectorAll(".dialogo-botones button:not(:disabled)")].pop().focus({ preventScroll: true });
}

// «Buscar lockes» o la de gestión, si se ha abierto desde ellas
function cerrarLasDeDebajo() {
  for (const debajo of document.querySelectorAll("#dialogo-buscar-lockes[open], #dialogo-gestion-semana[open]")) debajo.close();
}

// ---------- El premio ----------

const PROBLEMAS = {
  empezada: t("Esta partida ya tenía medallas cuando la vinculaste. Para el premio tiene que ser una nueva."),
  otra: t("Esta no es la partida con la que empezaste. Vincula la de antes."),
  repetida: t("Esta partida ya se ha usado en otro locke. Para el premio tiene que ser una nueva."),
  editada: t("Esta partida se ha cambiado con el editor de la web. Para el premio tiene que ser una nueva.")
};

const pagados = new Set(); // ya se ha mirado si me toca, en esta visita (se ganó y no se pudo apuntar)

// En mi locke abierto, al lado de mi ficha: los pasos para llevármelo y los que ya tengo
export function plantillaPremio(locke) {
  if (!locke.semana || !(locke.premio || loMio(claveDe(locke)).premio)) return "";
  const va = comoVaElPremio(locke);
  if (va.liga && va.random && !va.cobrado && !va.fuera && !va.quitado && !va.senales.length && !pagados.has(locke.id)) {
    pagados.add(locke.id);
    revisarPremio(locke.id).catch((error) => console.error("No se ha podido revisar el premio del locke de la semana", error));
  }
  const paso = (hecho, titulo, texto, mal = "") => `
    <li class="${hecho ? "hecho" : mal ? "mal" : ""}">
      <span class="semana-paso-marca">${hecho ? icono("visto") : mal ? icono("aviso") : ""}</span>
      <div><b>${titulo}</b>${hecho ? "" : `<p>${mal || texto}</p>`}</div>
    </li>`;
  return `
    <section class="semana-premio ${va.cobrado ? "ganado" : ""}">
      <h3><span class="ficha-moneda"></span> ${va.cobrado ? t("¡Premio conseguido: {n} Pokédólares!", { n: va.cuanto.toLocaleString(LOCALE) })
        : t("{n} Pokédólares si te lo pasas", { n: va.cuanto.toLocaleString(LOCALE) })}</h3>
      ${va.quitado ? `<p>${t("El administrador ha mirado tu partida y te ha quitado de la clasificación y del premio. Si crees que es un error, díselo en el chat.")}</p>`
        : va.fuera ? `<p>${t("Te has quedado fuera: esta vez no hay premio. Puedes seguir en el chat y en la clasificación.")}</p>` : `
        <ol>
          ${locke.randomizer ? paso(va.cobrado || va.random, t("Randomiza tu ROM"), t("Con «Randomizar mi ROM», aquí arriba, o al empezar la partida en «Jugar».")) : ""}
          ${paso(va.cobrado || va.vinculada, t("Vincula tu partida"), t("Una nueva, antes de la primera medalla. En «Jugar» se vincula sola."), PROBLEMAS[va.problema])}
          ${paso(va.cobrado || va.liga, t("Pásate la Liga"), conKanto(locke) ? t("Guarda después de cada medalla. Entra en el Salón de la Fama, consigue las de Kanto y guarda: te llegan solos.")
            : t("Guarda después de cada medalla. Entra en el Salón de la Fama y guarda: te llegan solos."))}
        </ol>${plantillaPorMirar(va)}`}
    </section>`;
}

// Debajo de los pasos: lo que no cuadra, hasta que el administrador lo mire
function plantillaPorMirar({ senales, liga }) {
  if (!senales.length) return "";
  return `
    <div class="semana-por-mirar">
      ${icono("aviso")}
      <div>
        <b>${liga ? t("Te lo has pasado. Antes de darte el premio, el administrador tiene que mirar tu partida:") : t("Algo no cuadra en tu partida. Si te lo pasas, el administrador lo mirará antes de darte el premio:")}</b>
        <ul>${senales.map((senal) => `<li>${escaparHTML(textoSenal(senal))}</li>`).join("")}</ul>
        ${senales.some((senal) => claveDeSenal(senal) === "vidas") ? `<p>${t("Si se te ha olvidado quitarte alguna vida, hazlo ahora y este aviso desaparece.")}</p>` : ""}
      </div>
    </div>`;
}

// ---------- Cómo van ----------

// Recuadros de izquierda a derecha: el primero, el que mejor va
export function plantillaClasificacion(gente, locke) {
  const { uid } = usuarioActual() || {};
  const rotulo = escaparHTML(rotuloDeMedallas(locke.juego));
  const sinSitio = (uno) => ["fuera", "sinpartida", "sinrandom"].includes(uno.estado);
  const como = (uno) => uno.estado === "sinpartida" ? `<span title="${t("Aún no ha vinculado su partida")}">${icono("enlace")} ${t("Sin vincular")}</span>`
    : uno.estado === "sinrandom" ? `<span title="${t("Aún no ha randomizado su ROM")}">${icono("mezclar")} ${t("Sin randomizar")}</span>`
    : uno.estado === "pasado" ? `<span>${icono("trofeo")} ${t("Terminado")}</span>`
    : uno.estado === "fuera" ? `<span>${icono("calavera")} ${t("Fuera")}</span>`
    : `${uno.de ? `<span title="${rotulo}">${icono("escudo")} ${uno.medallas || 0}/${uno.de}</span>` : ""}<span title="${t("Vidas")}">${icono("corazon")} ${locke.vidasIlimitadas ? "∞" : uno.vidas}</span>`;
  return `<ol class="bl-clasificacion ${gente.length > 6 ? "" : "pocos"}">${gente.map((uno, i) => `
    <li class="${uno.uid === uid ? "yo" : ""} ${uno.estado}">
      <b class="bl-puesto ${sinSitio(uno) ? "" : `puesto-${i + 1}`}">${i + 1}</b>
      ${cara(uno)}
      <button type="button" class="bl-nombre" data-perfil="${escaparHTML(uno.uid)}" title="${escaparHTML(uno.nombre || "")}">${escaparHTML(uno.nombre || t("Jugador"))}</button>
      <span class="bl-como">${como(uno)}</span>
      ${uno.premio ? `<span class="ficha-moneda bl-premiado" title="${t("Se ha llevado el premio")}"></span>` : ""}
    </li>`).join("")}</ol>`;
}

const CADA = 5 * 60 * 1000;      // se vuelve a preguntar cómo van, como mucho, cada 5 minutos
const vistos = new Map();         // clave -> { cuando, total, gente }
const pidiendo = new Set();
let repintarLocke = () => {};      // el locke abierto

// En mi locke abierto: la clasificación de todos. alLlegar: volver a pintar, con los datos ya aquí
export function plantillaComoVan(locke, alLlegar) {
  repintarLocke = alLlegar;
  const clave = claveDe(locke);
  const sabido = vistos.get(clave);
  if ((!sabido || Date.now() - sabido.cuando > CADA) && !pidiendo.has(clave)) pedir(clave, alLlegar);

  const cabeza = (texto = "") => `<h3>${icono("trofeo")} ${t("Cómo van")}${texto ? `<small class="semana-cuantos">${texto}</small>` : ""}</h3>`;
  if (!sabido) return `${cabeza()}<p class="locke-aparte-vacio">${t("Cargando...")}</p>`;
  // Lo mío, lo que dice mi locke ahora mismo
  const yo = { uid: usuarioActual().uid, nombre: (locke.nombres || {})[usuarioActual().uid], foto: (locke.fotos || {})[usuarioActual().uid], premio: loMio(clave).premio, ...comoVoy(locke, medallasDelLocke) };
  const gente = ordenar([...sabido.gente.filter((uno) => uno.uid !== yo.uid), yo].filter((uno) => !revisionDe(clave, uno.uid).fuera));
  return `
    ${cabeza(textoApuntados(Math.max(sabido.total, gente.length), sabido.plantilla || locke))}
    ${sabido.gente.some((uno) => uno.uid !== yo.uid) ? "" : `<p class="locke-aparte-vacio">${t("De momento solo estás tú. Según se vaya apuntando gente, saldrán aquí.")}</p>`}
    ${plantillaClasificacion(gente, locke)}`;
}

async function pedir(clave, alLlegar) {
  pidiendo.add(clave);
  try {
    const [suyo, plantilla] = await Promise.all([leerRegistro(clave), leerPlantilla(clave.slice(clave.indexOf("_") + 1))]);
    vistos.set(clave, { cuando: Date.now(), plantilla, total: suyo ? suyo.apuntados.length : 0, gente: suyo ? await quienesVan(clave, suyo.apuntados) : [] });
  } catch (error) {
    console.error("No se ha podido leer cómo van en el locke de la semana", error);
    vistos.set(clave, { cuando: Date.now(), total: 0, gente: [] });
  }
  pidiendo.delete(clave);
  alLlegar();
}

// ---------- Para el administrador ----------

// Los que tienen algo sin mirar y aún no se han llevado el premio
const porRevisar = (clave, gente) => gente.filter((uno) => !uno.premio && !revisionDe(clave, uno.uid).fuera && sinRevisar(uno.senales, revisionDe(clave, uno.uid)).length);

// En el botón que abre la ventana de gestión: cuántos son
export function plantillaPorRevisar(locke) {
  const clave = claveDe(locke);
  const cuantos = porRevisar(clave, (vistos.get(clave) || { gente: [] }).gente).length;
  return cuantos ? ` <b class="semana-pendientes" title="${t("Partidas por revisar")}">${cuantos}</b>` : "";
}

// Lo que ha ido viendo la web cada vez que le ha aparecido una medalla (js/partida/vigilante.js, «diario»)
function plantillaDiario({ vigilado }) {
  const diario = (vigilado || {}).diario || [];
  if (!diario.length) return "";
  const tiempo = (segundos) => t("{h} h {m} min", { h: Math.floor(segundos / 3600), m: Math.floor(segundos / 60) % 60 });
  const fila = (linea) => {
    const [medallas, segundos, guardados, combates, fecha] = linea.split("|");
    const cuando = new Date(Number(fecha)).toLocaleString(LOCALE, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
    return `<tr>${[medallas, segundos === "" ? "–" : tiempo(Number(segundos)), guardados || "–", combates || "–", cuando].map((dato) => `<td>${escaparHTML(dato)}</td>`).join("")}</tr>`;
  };
  return `
    <details class="semana-diario">
      <summary>${t("Medalla a medalla")}</summary>
      <table>
        <thead><tr>${[t("Medallas"), t("Tiempo de juego"), t("Guardados"), t("Combates"), t("Visto")].map((texto) => `<th>${texto}</th>`).join("")}</tr></thead>
        <tbody>${diario.map(fila).join("")}</tbody>
      </table>
    </details>`;
}

// La partida de uno: lo que no cuadra, cómo ha ido consiguiendo las medallas y qué hacer
function plantillaRevisado(clave, uno, locke) {
  const revision = revisionDe(clave, uno.uid);
  const senales = uno.premio || revision.fuera ? [] : sinRevisar(uno.senales, revision);
  const como = revision.fuera ? t("Fuera de la clasificación y sin premio")
    : [uno.estado === "pasado" ? t("Terminado") : uno.estado === "fuera" ? t("Fuera") : "", `${uno.medallas || 0}/${uno.de} ${rotuloDeMedallas(locke.juego).toLowerCase()}`,
      locke.vidasIlimitadas ? "" : t(uno.vidas === 1 ? "1 vida" : "{n} vidas", { n: uno.vidas })].filter(Boolean).join(" · ");
  return `
    <article class="semana-revisado" data-uid="${escaparHTML(uno.uid)}">
      <header>
        ${cara(uno)}
        <div><button type="button" class="bl-nombre" data-perfil="${escaparHTML(uno.uid)}">${escaparHTML(uno.nombre || t("Jugador"))}</button><small>${escaparHTML(como)}</small></div>
        ${revision.fuera ? `<button type="button" class="boton-gris semana-reponer">${t("Volver a ponerlo")}</button>`
          : uno.premio ? "" : `<button type="button" class="boton-gris semana-quitar">${t("Quitar")}</button>`}
        ${senales.length ? `<button type="button" class="boton-seccion semana-vale">${t("Está bien")}</button>` : ""}
      </header>
      ${senales.length ? `<ul>${senales.map((senal) => `<li>${escaparHTML(textoSenal(senal))}</li>`).join("")}</ul>` : ""}
      ${plantillaDiario(uno)}
    </article>`;
}

function plantillaRevisar(clave, gente, locke) {
  const raros = porRevisar(clave, gente);
  const quitados = gente.filter((uno) => revisionDe(clave, uno.uid).fuera);
  const demas = gente.filter((uno) => uno.vigilado && !raros.includes(uno) && !quitados.includes(uno));
  const lista = (unos) => unos.map((uno) => plantillaRevisado(clave, uno, locke)).join("");
  return `
    ${raros.length || quitados.length ? `
      <section class="semana-tarea semana-revisar">
        <div><b>${t("Para revisar")}</b><p>${t("En estas partidas hay algo que no cuadra. Puede tener explicación: míralo, pregunta si hace falta y decide. Mientras tanto, su premio espera.")}</p></div>
        ${lista(raros)}${lista(quitados)}
      </section>` : ""}
    ${demas.length ? `
      <section class="semana-tarea semana-revisar">
        <div><b>${t("Las partidas")}</b><p>${t("Nada raro. Aquí puedes ver cuándo ha conseguido cada uno sus medallas.")}</p></div>
        <details class="semana-las-demas"><summary>${t("Ver las partidas ({n})", { n: demas.length })}</summary>${lista(demas)}</details>
      </section>` : ""}`;
}

// El enlace para apuntarse. (Probando la web en el ordenador, el de la de verdad: es para mandarlo)
const enlaceDe = (id) => `${/^(localhost|127\.)/.test(location.hostname) ? "https://www.nuzthelocke.es/" : new URL("./", document.baseURI).href}?semana=${id}`;

// El mensaje de inicio, ya escrito: se puede cambiar antes de publicarlo. Lo explica todo por pasos; el del primero, además,
// cuenta qué es esto
function textosDelAnuncio(locke, primero) {
  const suyo = JUEGOS.find((juego) => juego.id === locke.juego);
  const juego = (idioma) => (suyo ? suyo[idioma] : nombreJuego(locke));
  const vidas = locke.vidasIniciales || 0;
  const plazas = plazasDe(locke);
  const { premio } = locke;
  const leible = seLee(locke);
  const pasos = (lista) => lista.filter(Boolean).map((paso, i) => `${i + 1}. ${paso}`).join("\n");
  const conVidas = locke.vidasIlimitadas ? ["con vidas ilimitadas", "with unlimited lives"] : vidas === 1 ? ["con una sola vida", "with a single life"] : [`con ${vidas} vidas`, `with ${vidas} lives`];
  return {
    titulo: primero ? "¡Estrenamos el locke de la semana!" : "¡Nuevo locke de la semana!",
    texto: [
      `¡Hola! ${primero ? "Estrenamos el locke de la semana: uno que jugamos todos a la vez, cada uno en su partida. El primero es" : "Ya está aquí el nuevo locke de la semana:"} «${locke.nombre}»${
        juego("es") ? `, en ${juego("es")}` : ""}, ${conVidas[0]}.`,
      premio ? `Y tiene premio: ${premio} Pokédólares para todos los que se lo pasen, no solo para el primero.` : "",
      `Cómo se juega:\n${pasos([
        `Pulsad «Ver y apuntarme». Ahí están las normas, una por una, y al apuntaros el locke aparece ya preparado en los vuestros. Hay ${plazas} plazas.`,
        locke.randomizer ? "Abridlo, pulsad «Randomizar mi ROM» y elegid vuestra ROM: a cada uno le sale una distinta. Si la randomizáis por otro lado, no cuenta." : "",
        "Empezad una partida nueva donde queráis: aquí mismo, en «Jugar», o en vuestro emulador de siempre.",
        leible ? "Antes de la primera medalla, pulsad «Vincular partida» en vuestro locke y elegid el archivo que guarda el emulador (en «Jugar» se vincula sola). Sin eso no se sale en la clasificación ni hay premio." : "",
        leible ? "Guardad la partida después de cada medalla. Las medallas se apuntan solas." : "Id apuntando en el locke vuestras medallas.",
        "Cada vez que perdáis a un Pokémon, quitaos una vida en el locke.",
        premio ? "Entrad en el Salón de la Fama y guardad: los Pokédólares os llegan en ese momento." : ""
      ])}`,
      leible ? `Para que sea justo, la web comprueba las partidas: no vale cambiarlas con otros programas, meter Pokémon ni volver a un guardado anterior. ${
        premio ? "Si algo no cuadra, lo miro yo antes de dar el premio." : "Si algo no cuadra, lo miro yo."}` : "",
      "No hay combates entre vosotros ni prisa: cada uno va a su ritmo. Dentro hay una clasificación y un chat para todos los que os apuntéis, así que cualquier duda, ahí.",
      "¡Nos vemos dentro!"
    ].filter(Boolean).join("\n\n"),
    tituloEn: primero ? "Our first locke of the week!" : "New locke of the week!",
    textoEn: [
      `Hi! ${primero ? "We're launching the locke of the week: one we all play at the same time, each on our own save. The first one is" : "The new locke of the week is here:"} “${nombreEnIngles(locke.nombre)}”${
        juego("en") ? `, on ${juego("en")}` : ""}, ${conVidas[1]}.`,
      premio ? `And there's a prize: ${premio} Pokédollars for everyone who beats it, not just the first one.` : "",
      `How to play:\n${pasos([
        `Press “See it and join”. The rules are there, one by one, and once you join, the locke shows up in yours, all set up. There are ${plazas} spots.`,
        locke.randomizer ? "Open it, press “Randomize my ROM” and choose your ROM: everyone gets a different one. If you randomize it elsewhere, it doesn't count." : "",
        "Start a new game wherever you like: right here, in “Play”, or on your usual emulator.",
        leible ? "Before the first badge, press “Link save file” in your locke and choose the file your emulator saves (in “Play” it links itself). Without it you won't be on the leaderboard or get the prize." : "",
        leible ? "Save your game after every badge. Badges are marked on their own." : "Mark your badges in the locke as you go.",
        "Every time you lose a Pokémon, take a life off in the locke.",
        premio ? "Enter the Hall of Fame and save: the Pokédollars reach you right then." : ""
      ])}`,
      leible ? `To keep it fair, the site checks the save files: no changing them with other programs, no adding Pokémon and no going back to an earlier save. ${
        premio ? "If something doesn't add up, I'll look at it before giving the prize." : "If something doesn't add up, I'll look at it."}` : "",
      "There are no battles between you and no rush: everyone goes at their own pace. Inside there's a leaderboard and a chat for everyone who joins, so ask any questions there.",
      "See you inside!"
    ].filter(Boolean).join("\n\n")
  };
}

// id: el de mi plantilla. recien: se acaba de crear
export async function abrirGestion(id, recien = false) {
  const locke = lockePorId(id);
  if (!locke) return;
  const clave = claveDe(locke);
  const { mensajesActivos } = await import("../comun/regalos.js");
  const [suyo, mensajes] = await Promise.all([leerRegistro(clave), mensajesActivos()]);
  const gente = suyo ? await quienesVan(clave, suyo.apuntados).catch(() => []) : [];
  const anuncio = mensajes.find((mensaje) => mensaje.id === idDeAnuncio(id));
  const ofrecido = Boolean(suyo) && !suyo.cerrado;
  const libres = plazasDe(locke) - (suyo ? suyo.apuntados.length : 0);
  const desde = new Date(`${locke.semana}T12:00:00`).toLocaleDateString(LOCALE, { day: "numeric", month: "long" });

  const dialogo = ventana("dialogo-gestion-semana");
  dialogo.innerHTML = `
    <div class="ventana-desliza">
      <h2>${icono("calendario")} ${t("Locke de la semana")}</h2>
      <p class="semana-estado ${ofrecido ? "si" : ""}"><b>${escaparHTML(locke.nombre)}</b> ${
        ofrecido ? `${t("Se ofrece desde el {dia}", { dia: desde })} · ${textoApuntados(suyo.apuntados.length, locke)}` : t("Ahora mismo no se ofrece: nadie puede apuntarse.")}</p>
      ${plantillaRevisar(clave, gente, locke)}
      ${ofrecido && libres <= 3 && plazasDe(locke) < PLAZAS_MAX ? `
        <div class="semana-tarea">
          <div><b>${libres > 0 ? t("Casi no quedan plazas") : t("Está completo")}</b><p>${t("Como cada uno juega en el suyo, puede haber más gente sin problema.")}</p></div>
          <button type="button" class="boton-seccion semana-ampliar">${t("10 plazas más")}</button>
        </div>` : ""}
      ${ofrecido ? `
        <div class="semana-tarea">
          <div><b>${t("Anunciarlo a todos")}</b><p>${anuncio
            ? t("Ya está anunciado: le sale a cada uno la próxima vez que entre, con un botón para apuntarse.")
            : t("Un mensaje que le sale a todo el mundo al entrar, con un botón para leer las normas y apuntarse. Ya está escrito, y puedes cambiarlo antes de publicarlo.")}</p></div>
          <button type="button" class="${anuncio ? "boton-gris" : "boton-seccion"} semana-anunciar">${anuncio ? t("Editar") : t("Anunciar")}</button>
        </div>
        <div class="semana-tarea">
          <div><b>${t("El enlace para apuntarse")}</b><p>${t("Para mandarlo por Discord, WhatsApp o donde quieras. Funciona también con quien aún no tiene cuenta.")}</p></div>
          <div class="invitacion-enlace">
            <input type="text" readonly value="${escaparHTML(enlaceDe(id))}" aria-label="${t("El enlace para apuntarse")}">
            <button type="button" class="semana-copiar">${icono("copiar")} <span>${t("Copiar")}</span></button>
          </div>
        </div>
        <div class="semana-tarea">
          <div><b>${t("Lo que ve la gente")}</b><p>${t("La ventana con las normas que se lee antes de apuntarse. Se cambia con el lápiz del locke.")}</p></div>
          <button type="button" class="boton-gris semana-ver">${t("Ver")}</button>
        </div>` : `<p class="semana-explica">${t("Si vuelves a ofrecerlo, sale otra vez en «Buscar lockes» y el que hubiera ahora deja de salir.")}</p>`}
      <p class="bl-error" role="status"></p>
    </div>
    <div class="dialogo-botones">
      <button type="button" class="boton-gris boton-izquierda semana-ofrecer">${ofrecido ? t("Dejar de ofrecerlo") : t("Ofrecerlo")}</button>
      <button type="button" class="${ofrecido && !anuncio ? "boton-gris" : "boton-seccion"} semana-listo">${recien && !anuncio ? t("Más tarde") : t("Listo")}</button>
    </div>`;

  const error = dialogo.querySelector(".bl-error");
  const otraVez = () => abrirGestion(id).catch((fallo) => console.error(fallo));
  dialogo.onclick = async (e) => {
    const boton = e.target.closest("button");
    if (!boton) return;
    if (boton.matches(".semana-listo")) dialogo.close();
    else if (boton.matches(".semana-vale, .semana-quitar, .semana-reponer")) {
      const uno = gente.find((cada) => cada.uid === boton.closest("[data-uid]").dataset.uid);
      const fuera = boton.matches(".semana-quitar");
      if (fuera && !(await confirmar(`${t("¿Quitar a {nombre}?", { nombre: uno.nombre })}\n\n${t("Deja de salir en la clasificación y se queda sin premio. Puedes volver a ponerlo cuando quieras.")}`, { aceptar: t("Quitar") }))) return;
      const { ok } = revisionDe(clave, uno.uid);
      boton.disabled = true;
      await guardarRevision(clave, uno.uid, { fuera, ok: boton.matches(".semana-vale") ? [...new Set([...ok, ...uno.senales.map(claveDeSenal)])] : ok }).then(() => {
        repintarLocke();
        otraVez();
      }, (fallo) => {
        console.error(fallo);
        boton.disabled = false;
        error.textContent = explicarFallo(fallo, null);
      });
    }
    else if (boton.matches(".semana-ampliar")) {
      boton.disabled = true;
      await ponerPlazas(id, plazasDe(locke) + 10).then(otraVez, (fallo) => {
        console.error(fallo);
        boton.disabled = false;
        error.textContent = explicarFallo(fallo, null);
      });
    }
    else if (boton.matches(".semana-ver")) abrirSemana(id);
    else if (boton.matches(".semana-copiar")) {
      dialogo.querySelector("input").select();
      await navigator.clipboard.writeText(enlaceDe(id)).catch((fallo) => console.warn("No se ha podido copiar: queda seleccionado", fallo));
      boton.querySelector("span").textContent = t("Copiado");
      setTimeout(() => (boton.querySelector("span").textContent = t("Copiar")), 2000);
    } else if (boton.matches(".semana-anunciar")) {
      const { abrirMensajeEscrito } = await import("../foro/moderacion.js");
      const primero = !anuncio && await esElPrimero(clave).catch(() => false);
      abrirMensajeEscrito(anuncio || { ...textosDelAnuncio(locke, primero), id: idDeAnuncio(id), deLaNube: true, pokedolares: 0 }, { nuevo: !anuncio, alGuardar: otraVez });
    } else if (boton.matches(".semana-ofrecer")) {
      if (ofrecido && !(await confirmar(`${t("¿Dejar de ofrecerlo?")}\n\n${t("No se podrá apuntar nadie más y su mensaje de inicio deja de salir. Los que ya lo juegan siguen igual, con su chat y su clasificación.")}`, { aceptar: t("Dejar de ofrecerlo") }))) return;
      boton.disabled = true;
      try {
        await (ofrecido ? dejarDeOfrecer(clave) : ofrecerSemana(locke));
        otraVez();
      } catch (fallo) {
        console.error(fallo);
        boton.disabled = false;
        error.textContent = explicarFallo(fallo, null);
      }
    }
  };
  if (!dialogo.open) dialogo.showModal();
}
