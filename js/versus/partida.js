// «Partida» de un locke: el archivo de guardado del emulador vinculado a tu bloque.
//
//   · En tu bloque (solo en tu pantalla): tu equipo de la partida y el botón para vincularla.
//     Mientras se vigila el archivo, cada vez que guardas en el emulador se vuelve a leer.
//   · La ventana «Partida»: equipo y cajas, qué caja es la de los muertos, «Copiar a Mis
//     equipos» y exportar una caja entera como paste de Showdown.
//   · Los que entran nuevos en la caja de los muertos se proponen para el cementerio.
//   · Las capturas se marcan solas en «Rutas» (js/partida/rutas.js).
//   · Pulsando un Pokémon de la ventana se edita (./editor.js), con la partida vigilada y en
//     los juegos que se saben escribir; en un hueco libre, se crea. Arrastrándolos, se cambian
//     de sitio. «Meter equipo» (./meter-equipo.js) y «Copias», que deshace una edición.
//   · Otras pestañas: la bolsa (./bolsa.js), los eventos (./eventos.js) y el intercambio prodigioso
//     (./intercambio.js), que se guarda en el momento.
//
// Los demás no ven nada de esto: solo lo que ya veían (el cementerio, las vidas, la actividad) y
// que has editado tu partida.

import { icono } from "../comun/iconos.js";
import { escribir } from "../comun/almacen.js";
import { escaparHTML } from "../comun/utilidades.js";
import { confirmar, avisar as avisarVentana } from "../comun/ventanas.js";
import { usuarioActual } from "../comun/nube.js";
import { caraDePokemon } from "../comun/elegir-equipo.js";
import { casillasDeEquipo } from "./casilla-poke.js";
import { cargarDatos } from "../comun/datos.js";
import { sumarContador } from "../comun/contadores.js";
import { lockePorId, muertosDe, apuntarMuerto, estaEliminado, apuntarSuceso, medallasDe, cambiarMedallas, subirEquipoVisto } from "../comun/lockes.js";
import { tieneMedallas } from "../comun/medallas.js";
import { textoInfraccion } from "../partida/infracciones.js";
import { comoVaElPremio, revisarPremio } from "../partida/premio.js";
import { textoSenal } from "../partida/senales.js";
import { claveDe, loMio } from "../comun/semana.js";
import {
  sePuedeVigilar, cargarVinculos, vincular, reanudar, desvincular, leerUnaVez, estadoVinculo,
  copiasDe, restaurarCopia, fuenteDe, lockeDeLaPartida
} from "../partida/vinculo.js";
import { EDITABLES, formatoDeSeguro } from "../partida/formato.js";
import { POR_CAJA } from "../partida/tresds.js";
import { pintarBolsa, activarBolsa } from "./bolsa.js";
import { pintarEventos, activarEventos } from "./eventos.js";
import { hayEventos } from "../partida/eventos.js";
import { pintarIntercambio, activarIntercambio, intercambiando, dejarIntercambio, olvidarIntercambio } from "./intercambio.js";
import { mover } from "../partida/huecos.js";
import { prepararConversion, cajaConDetalle, pasteDeEquipo } from "../partida/convertir.js";
import { copiarAlPortapapeles } from "../equipos/exportar.js";
import { iniciarEditor, abrirEditor, cerrarEditor, editorEnLado, sitioEditando, reservarEditor } from "./editor.js";
import { iniciarMeter, abrirMeter } from "./meter-equipo.js";
import {
  prepararDatos, cambiarHuecos, comprobarSitio, hayCambios, cuantosCambios, vistaConCambios, guardarCambios, descartarCambios, alCambiarBorrador,
  bytesComoSeVen, leerPartidaSuelta, partidaGuardada, usarMTDeLaRom
} from "./editor-comun.js";
import { mtDelLocke } from "../comun/randomizados.js";
import {
  sePuedeLeer, partidaDe, procesarArchivo, olvidarPartida, cajasMuertosDe, alternarCajaMuertos, muertosSinApuntar,
  marcarMuertosVistos
} from "../partida/partidas.js";
import { t, LOCALE, enIngles, delJuego } from "../comun/idioma.js";

let repintar = () => {};
let avisar = () => {};
let dialogo = null;
let dialogoMuertos = null;
let dialogoCopias = null;
let idAbierto = null; // locke de la ventana «Partida»
let idMuertos = null; // locke de la ventana de los muertos
let propuestos = [];
let pestana = "cajas"; // en la ventana «Partida»: «cajas», «bolsa», «eventos» o «intercambio»
let alCerrarSuelta = null; // con una partida suelta (la de «Jugar»), lo que se hace al cerrar la ventana

function misMuertos(locke) {
  return muertosDe(locke, usuarioActual().uid);
}

// Especie (con su forma) en el idioma de la web; las leídas antes de haber inglés, en español
function especieDe(p) {
  return (enIngles && delJuego(p.nombreEn || p.en)) || p.nombre;
}

function nombreDe(p) {
  return p.mote && p.mote !== p.es ? `${p.mote} (${especieDe(p)})` : especieDe(p);
}

// ---------- En tu bloque ----------

// Se vincula el archivo (y se vigila solo) salvo sin la API del navegador: entonces se lee cada vez
// que se pulsa. (Pokémon Añil guarda en AppData, que Chrome y Edge no dejan vincular: la ayuda
// explica cómo pasar sus partidas a Documentos, y entonces se vincula como los demás.)
function soloLeer() {
  return !sePuedeVigilar;
}

export function plantillaPartida(locke) {
  if (!sePuedeLeer(locke) || locke.estado === "cerrado") return "";
  const partida = partidaDe(locke.id);
  const estado = estadoVinculo(locke.id);
  const pendientes = partida ? muertosSinApuntar(locke.id, misMuertos(locke)).length : 0;

  // Una fila de siete casillas: seis para el equipo y una para el botón de la derecha.
  // Sin vincular (o leyendo), el botón de vincular ocupa las seis y a la derecha va la ayuda;
  // vinculada, el equipo ocupa las seis y a la derecha el lápiz (ahí se revincula o desvincula).
  let ancho = "";
  if (estado === "leyendo") {
    ancho = `<button class="locke-fila-ancho locke-partida-vincular" disabled>${icono("enlace")} ${t("Leyendo...")}</button>`;
  } else if (estado === "pausado") {
    ancho = `<button class="locke-fila-ancho locke-partida-reanudar" title="${t("Volver a leer la partida")}">${icono("reanudar")} ${t("Reanudar")}</button>`;
  } else if (!partida) {
    ancho = !soloLeer(locke.id)
      ? `<button class="locke-fila-ancho locke-partida-vincular">${icono("enlace")} ${t("Vincular partida")}</button>`
      : `<button class="locke-fila-ancho locke-partida-vincular">${icono("subir")} ${t("Leer partida")}</button>`;
  } else {
    const equipo = partida.equipo || [];
    // Con «Partidas a la vista», que los demás lo vean (si el locke se ha puesto así después de leerla,
    // o no se pudo subir, aquí se sube; solo si ha cambiado: js/comun/lockes.js)
    if (locke.visible) subirEquipoVisto(locke.id, equipo).catch((error) => console.error(error));
    ancho = `<div class="locke-fila-ancho locke-fila-casillas" title="${t("Equipo de la partida")}">${casillasDeEquipo(equipo)}</div>`;
  }
  const lado = partida && estado !== "leyendo"
    ? `<button class="locke-fila-lado locke-partida-abrir" title="${locke.semana ? t("Ver la partida") : t("Editar la partida")}" aria-label="${locke.semana ? t("Ver la partida") : t("Editar la partida")}">${icono(locke.semana ? "caja" : "lapiz")}</button>`
    : `<button class="locke-fila-lado locke-partida-ayuda" title="${t("Cómo funciona")}">?</button>`;

  return `
    <div class="locke-partida locke-fila">
      ${ancho}
      ${lado}
      ${pendientes ? `<button class="locke-partida-muertos" title="${t("Muertos por apuntar")}">${icono("calavera")} ${pendientes}</button>` : ""}
    </div>`;
}

// Rojo Fuego / Verde Hoja y los de DS también se juegan desde la web (js/jugar): el botón va
// junto al de la ROM, al pie de tu ficha
export function plantillaJugar(locke) {
  if (!sePuedeLeer(locke) || locke.estado === "cerrado") return "";
  return ["frlg", "dp", "platino", "hgss", "bw", "b2w2"].includes(locke.juego)
    ? `<button class="locke-partida-jugar" title="${t("Jugar desde la web")}">${icono("consola")} ${t("Jugar")}</button>`
    : "";
}

// Los botones de la partida en tu bloque. true si era uno de ellos.
export function accionPartida(boton, id) {
  const fallo = (error) => {
    if (error && error.name === "AbortError") return; // ha cerrado el selector sin elegir
    console.error(error);
    avisar(t("No se ha podido abrir la partida."));
  };
  if (boton.classList.contains("locke-partida-vincular")) {
    // Lo que hace falta para leerla, ya mientras se elige el archivo
    prepararConversion().catch((error) => console.error(error));
    if (!soloLeer(id)) vincular(id).catch(fallo);
    else leerUnaVez(id);
  } else if (boton.classList.contains("locke-partida-reanudar")) {
    reanudar(id).catch(fallo);
  } else if (boton.classList.contains("locke-partida-abrir")) {
    abrirPartida(id);
  } else if (boton.classList.contains("locke-partida-muertos")) {
    proponerMuertos(id, false);
  } else if (boton.classList.contains("locke-partida-jugar")) {
    // La misma clave que CLAVE_ELEGIDO de js/jugar/index.js
    escribir("poketeams-jugar-v1", { locke: id });
    import("../navegacion.js").then(({ irA }) => irA("jugar"));
  } else if (boton.classList.contains("locke-partida-ayuda")) {
    document.querySelector("#dialogo-ayuda-partida").showModal();
  } else {
    return false;
  }
  return true;
}

// ---------- Al leer el archivo ----------

const intentos = new Map(); // idLocke -> lecturas dudosas seguidas
const MAX_DUDOSAS = 3;

// true si ya está (bien o con un error que no se arregla reintentando)
// Las medallas de la partida, a tu tarjeta del locke. Las marcadas a mano se quedan, menos en el locke de la semana: ahí solo
// valen las de la partida, si es la buena
function subirMedallas(locke, partida) {
  if (!partida.medallas || !tieneMedallas(locke.juego)) return;
  if (locke.semana && comoVaElPremio(locke).problema) return;
  const antes = medallasDe(locke, usuarioActual().uid);
  const todas = new Set([...(locke.semana ? [] : antes.tiene), ...partida.medallas.flatMap((tiene, i) => (tiene ? [i] : []))]);
  const version = partida.version || antes.version;
  if (todas.size === antes.tiene.length && antes.tiene.every((i) => todas.has(i)) && version === antes.version) return;
  cambiarMedallas(locke.id, [...todas], version).catch((error) => console.error(error));
}

// El árbitro de normas (../partida/arbitro.js): lo que ha visto se apunta en la actividad, donde
// lo ven los demás, y a ti te lo dice la web con cómo retirarlo si se ha equivocado
function avisarInfracciones(locke, infracciones) {
  if (!infracciones || !infracciones.length) return;
  for (const { detalle } of infracciones) {
    apuntarSuceso(locke.id, "infraccion", { detalle }).catch((error) => console.error(error));
  }
  avisarVentana(
    `${locke.semana ? t("El árbitro ha visto algo que no cuadra con las normas:") : t("El árbitro ha visto algo que no cuadra con las normas y se lo ha dicho a los demás:")}\n\n` +
      infracciones.map(({ detalle }) => `· ${textoInfraccion(detalle)}`).join("\n") +
      `\n\n${t("Si se ha equivocado, retira el aviso desde la actividad del locke.")}`
  );
}

// Lo que no cuadra en la partida del locke de la semana (../partida/vigilante.js): a quien juega se le dice en el momento, para
// que sepa qué ha sido y que el premio no está perdido
function avisarSenales(senales) {
  if (!senales || !senales.length) return;
  avisarVentana(
    `${t("Algo no cuadra en tu partida del locke de la semana:")}\n\n${senales.map((senal) => `· ${textoSenal(senal)}`).join("\n")}` +
      `\n\n${t("Puedes seguir jugando como siempre. Si te lo pasas, el administrador lo mirará antes de darte el premio.")}`
  );
}

async function alLeer(id, bytes, archivo, enVivo = null) {
  const locke = lockePorId(id);
  if (!locke) return false; // los lockes todavía no han llegado: en el siguiente vistazo
  if (locke.estado === "cerrado") return true; // ya no se lee: no vuelve a marcar «Rutas»

  const resultado = await procesarArchivo(locke, bytes, archivo, enVivo);
  if (resultado.error) {
    if (resultado.reintentar) return false;
    // Puede que el emulador estuviera guardando: se mira otra vez antes de darlo por malo
    const dudosas = (intentos.get(id) || 0) + 1;
    if (resultado.dudoso && dudosas < MAX_DUDOSAS) {
      intentos.set(id, dudosas);
      return false;
    }
    intentos.delete(id);
    avisar(t(resultado.error));
    // Recién vinculado con el archivo equivocado: fuera, para poder elegir otro
    if (!partidaDe(id)) await desvincular(id);
    return true;
  }

  intentos.delete(id);
  subirMedallas(locke, resultado.partida);
  subirEquipoVisto(locke.id, resultado.partida.equipo).catch((error) => console.error(error));
  avisarInfracciones(locke, resultado.infracciones);
  if (locke.semana && !loMio(claveDe(locke)).premio && !comoVaElPremio(locke).problema) avisarSenales(resultado.senales);
  if (locke.semana) revisarPremio(id).catch((error) => console.error("No se ha podido revisar el premio del locke de la semana", error));
  repintar();
  if (dialogo.open && idAbierto === id) pintarPartida();
  // La ventana de los muertos sale sola si estás mirando «Lockes»; si no, queda el aviso
  const enLockes = document.visibilityState === "visible" && document.querySelector("#vista-lockes").offsetParent;
  if (enLockes) proponerMuertos(id, resultado.primera);
  return true;
}

// ---------- Ventana «Partida» ----------

// Se puede editar: partida vigilada (con el archivo a mano), de un juego que se sabe escribir
// y con el locke en marcha. La del locke de la semana, no: todos lo juegan igual (../partida/premio.js)
function editable(locke) {
  return estadoVinculo(locke.id) === "vigilando" && EDITABLES.includes(locke.juego) && locke.estado !== "cerrado" && !locke.semana;
}

// sitio: "e2" (tercero del equipo) o "c4-17" (caja 5, hueco 18); con él, se puede pulsar
function ficha(p, sitio = "") {
  const titulo = [nombreDe(p), (enIngles && p.lugarEn) || p.lugar].filter(Boolean).join(" · ");
  const etiqueta = sitio ? "button" : "span";
  return `
    <${etiqueta} class="partida-ficha" title="${escaparHTML(titulo)}" ${sitio ? `data-sitio="${sitio}" data-llave="${p.llave}" draggable="true"` : ""}>
      ${caraDePokemon(p, "partida-cara")}
      ${p.huevo ? `<span class="partida-huevo" title="${t("Huevo")}">${icono("huevo")}</span>` : ""}
      <span class="partida-ficha-nombre">${escaparHTML(p.huevo ? especieDe(p) : p.mote || especieDe(p))}</span>
      <small>${p.huevo ? t("Huevo") : t("Nv. {nivel}", { nivel: p.nivel })}</small>
    </${etiqueta}>`;
}

// Un hueco libre: para crear uno nuevo o para soltar ahí uno arrastrado
function fichaVacia(sitio) {
  return `<button class="partida-ficha partida-hueco" data-sitio="${sitio}" data-llave="0" title="${t("Nuevo Pokémon (o suelta aquí uno arrastrado)")}">${icono("mas")}</button>`;
}

function primerHueco(caja) {
  const usados = new Set(caja.pokemon.map((p) => p.hueco));
  for (let hueco = 0; hueco < POR_CAJA; hueco++) if (!usados.has(hueco)) return hueco;
  return -1;
}

function sitioDe(texto) {
  if (texto.startsWith("e")) return { equipo: Number(texto.slice(1)) };
  const [caja, hueco] = texto.slice(1).split("-").map(Number);
  return { caja, hueco };
}

function textoSitio(sitio) {
  return sitio.equipo !== undefined ? `e${sitio.equipo}` : `c${sitio.caja}-${sitio.hueco}`;
}

// Las pestañas (Cajas, Bolsa, Eventos, Intercambio): el parche de la elegida es uno solo (el ::before de la fila,
// css/versus.css) y se desliza de una a otra, como en «En marcha / Terminados». La fila no se vuelve a
// pintar al cambiar de pestaña (pintarPartida): se le dice dónde está la elegida y cuánto mide. La
// primera vez se pone sin deslizarse (.desliza llega después).
function deslizarPestanas() {
  const fila = dialogo.querySelector(".partida-pestanas");
  const elegida = fila && fila.querySelector(".partida-pestana.activa");
  if (!elegida || !elegida.offsetWidth) return;
  fila.style.setProperty("--x", `${elegida.offsetLeft}px`);
  fila.style.setProperty("--ancho", `${elegida.offsetWidth}px`);
  if (!fila.classList.contains("desliza")) requestAnimationFrame(() => fila.classList.add("desliza"));
}

// Sin poder editar (y no es la suelta de «Jugar»): por qué, arriba de las cajas y, si se puede, el
// botón para arreglarlo (reanudar o volver a vincular)
function plantillaSoloVer(locke) {
  const aviso = (texto, boton = "") =>
    `<div class="partida-solo-ver" role="status">${icono("candado")}<span>${texto}</span>${boton}</div>`;
  if (locke.estado === "cerrado") return aviso(t("El locke está terminado: la partida solo se puede ver."));
  if (locke.semana && estadoVinculo(locke.id) === "vigilando") return aviso(t("La partida del locke de la semana no se puede editar: así todos lo jugáis igual."));
  if (!EDITABLES.includes(locke.juego)) return aviso(t("Este juego aún no se puede editar desde la web: la partida solo se puede ver."));
  const estado = estadoVinculo(locke.id);
  if (estado === "leyendo") return aviso(t("Leyendo la partida…"));
  if (estado === "pausado") {
    return aviso(
      locke.semana
        ? t("Partida en pausa: el navegador pide permiso para volver a leer el archivo.")
        : t("Partida en pausa: el navegador pide permiso para volver a leer el archivo. Mientras, solo se puede ver."),
      `<button class="partida-solo-ver-boton" data-hacer="reanudar">${icono("reanudar")} ${t("Reanudar")}</button>`
    );
  }
  return aviso(
    locke.semana
      ? t("Partida desvinculada. Vincúlala otra vez para que la web siga viendo cómo vas.")
      : t("Partida desvinculada: solo se puede ver. Vincúlala otra vez para editarla."),
    `<button class="partida-solo-ver-boton" data-hacer="vincular">${icono(soloLeer() ? "subir" : "enlace")} ${soloLeer() ? t("Leer partida") : t("Vincular partida")}</button>`
  );
}

function pintarPartida() {
  if (intercambiando()) return; // a mitad de un intercambio: al acabar se pinta
  const guardada = partidaGuardada(idAbierto);
  const locke = lockePorId(idAbierto);
  // Suelta: la del emulador de la web («Jugar»), sin archivo vinculado ni cajas de muertos; se edita siempre
  const suelta = Boolean(fuenteDe(idAbierto));
  if (!guardada || (!locke && !suelta)) {
    dialogo.close();
    return;
  }
  for (const clase of [".partida-vincular", ".partida-desvincular", ".partida-buscar"]) dialogo.querySelector(clase).hidden = suelta;
  // Con cambios sin guardar, se ve la partida con ellos (las cajas de muertos, las de siempre)
  const conCambios = vistaConCambios(idAbierto);
  const partida = conCambios ? { ...guardada, ...conCambios, cajasMuertos: cajasMuertosDe(guardada) } : guardada;

  const conSitio = suelta ? EDITABLES.includes(guardada.juego) : editable(locke);
  if (!conSitio || (pestana === "eventos" && !hayEventos(guardada.juego))) pestana = "cajas";
  // El hueco del editor, a la derecha de las cajas, ya desde que se abre (en la bolsa no hace falta)
  reservarEditor(conSitio && pestana === "cajas");
  dialogo.classList.toggle("en-bolsa", pestana !== "cajas"); // el tamaño
  dialogo.classList.toggle("en-eventos", pestana === "eventos"); // su color
  dialogo.classList.toggle("en-intercambio", pestana === "intercambio");
  const cuando = new Date(partida.actualizada).toLocaleString(LOCALE, {
    day: "numeric", month: "short", hour: "2-digit", minute: "2-digit"
  });
  // Editando, las pestañas: las cajas, la bolsa, los eventos (en los juegos que tienen) y el intercambio
  const pestanas = [["cajas", t("Cajas"), "caja"], ["bolsa", t("Bolsa"), "mochila"]];
  if (hayEventos(guardada.juego)) pestanas.push(["eventos", t("Eventos"), "bandera"]);
  pestanas.push(["intercambio", t("Intercambio"), "intercambiar"]);
  const titulo = conSitio
    ? `<span class="partida-pestanas">${pestanas
        .map(([id, texto, dibujo]) => `<button class="partida-pestana ${pestana === id ? "activa" : ""}" data-pestana="${id}">${icono(dibujo)} ${texto}</button>`)
        .join("")}</span>`
    : `${icono("caja")} ${t("Cajas")}`;
  // Si ya están las mismas pestañas, solo cambia la elegida (así su parche se desliza, como en los
  // demás selectores); si no, se pinta el título entero
  const cabecera = dialogo.querySelector(".partida-titulo");
  const detalle = [partida.entrenador, partida.version, cuando].filter(Boolean).join(" · ");
  const ids = pestanas.map(([id]) => id).join();
  const fila = cabecera.querySelector(".partida-pestanas");
  if (conSitio && fila && fila.dataset.ids === ids) {
    for (const boton of fila.querySelectorAll(".partida-pestana")) boton.classList.toggle("activa", boton.dataset.pestana === pestana);
    cabecera.querySelector("small").textContent = detalle;
  } else {
    cabecera.innerHTML = `${titulo} <small>${escaparHTML(detalle)}</small>
     <button class="partida-ayuda" title="${t("Cómo funciona")}">?</button>`;
    const nueva = cabecera.querySelector(".partida-pestanas");
    if (nueva) nueva.dataset.ids = ids;
  }
  deslizarPestanas();
  const botonVincular = dialogo.querySelector(".partida-vincular");
  const vincula = !soloLeer(idAbierto);
  botonVincular.innerHTML = icono(vincula ? "enlace" : "subir");
  botonVincular.title = vincula ? t("Volver a vincular (elegir otra vez el archivo)") : t("Volver a leer");

  // Cambios sin guardar: se guardan al cerrar (o se descartan)
  const pendientes = cuantosCambios(idAbierto);
  dialogo.classList.toggle("con-cambios", pendientes > 0);
  dialogo.querySelector(".partida-pendientes").textContent = !pendientes
    ? ""
    : suelta
      ? t(pendientes === 1 ? "{n} cambio sin guardar: al cerrar se guarda y el juego vuelve a empezar" : "{n} cambios sin guardar: al cerrar se guardan y el juego vuelve a empezar", { n: pendientes })
      : t(pendientes === 1 ? "{n} cambio sin guardar: se guardan al cerrar (con el juego cerrado)" : "{n} cambios sin guardar: se guardan al cerrar (con el juego cerrado)", { n: pendientes });
  // Con cambios, el botón de cerrar pasa a ser uno de guardar (icono y texto): así se ve que es
  // por donde se guardan; sin cambios, la ✕ de siempre
  const cerrar = dialogo.querySelector(".partida-cerrar");
  cerrar.title = pendientes ? t("Guardar y cerrar") : t("Cerrar");
  if (!cerrar.dataset.equis) cerrar.dataset.equis = cerrar.innerHTML;
  cerrar.innerHTML = pendientes ? `${icono("guardar")} <span>${t("Guardar")}</span>` : cerrar.dataset.equis;
  cerrar.classList.toggle("guardar", pendientes > 0);

  dialogo.querySelector(".partida-copias").hidden = !conSitio || pendientes > 0;

  if (pestana === "eventos") {
    return pintarEventos(dialogo.querySelector(".partida-cuerpo"), idAbierto).catch((error) => {
      console.error(error);
      dialogo.querySelector(".partida-cuerpo").innerHTML = `<p>${escaparHTML(t(error.message || "No se han podido leer los eventos."))}</p>`;
    });
  }
  if (pestana === "intercambio") {
    return pintarIntercambio(dialogo.querySelector(".partida-cuerpo"), idAbierto, partida).catch((error) => {
      console.error(error);
      dialogo.querySelector(".partida-cuerpo").innerHTML = `<p>${escaparHTML(t(error.message || "No se ha podido cargar. Revisa tu conexión."))}</p>`;
    });
  }
  if (pestana === "bolsa") {
    return pintarBolsa(dialogo.querySelector(".partida-cuerpo"), idAbierto).catch((error) => {
      console.error(error);
      dialogo.querySelector(".partida-cuerpo").innerHTML = `<p>${escaparHTML(t(error.message || "No se ha podido leer la bolsa."))}</p>`;
    });
  }

  // Cada caja con «Exportar» (si tiene algo) y su interruptor de «Muertos» (puede haber varias).
  // Editando, también la primera vacía (para meter ahí) y en cada una un hueco libre. Las
  // bloqueadas (Sol / Luna: se abren según se llenan) no se ven en el juego: marcadas y sin hueco
  // para meter.
  const deMuertos = cajasMuertosDe(partida);
  const abiertas = partida.abiertas || partida.cajas.length;
  let vaciaPuesta = false;
  const cajas = partida.cajas
    .map((caja, i) => {
      const bloqueada = i >= abiertas;
      if (!caja.pokemon.length && (!conSitio || vaciaPuesta || bloqueada)) return "";
      if (!caja.pokemon.length) vaciaPuesta = true;
      const muertos = deMuertos.includes(i);
      const libre = conSitio && !bloqueada ? primerHueco(caja) : -1;
      return `
        <section class="partida-caja ${muertos ? "de-muertos" : ""} ${bloqueada ? "bloqueada" : ""}">
          <h3>
            ${bloqueada ? `<span class="partida-candado" title="${t("Bloqueada en el juego")}">${icono("candado")}</span>` : ""}
            ${escaparHTML(caja.nombre)} <small>${caja.pokemon.length}</small>
            ${caja.pokemon.length ? `<button class="partida-exportar" data-caja="${i}" title="${t("Copiar la caja como paste de Showdown")}">${icono("copiar")} ${t("Exportar")}</button>` : ""}
            ${suelta ? "" : `<button class="partida-marcar-muertos ${muertos ? "activa" : ""}" data-caja="${i}" aria-pressed="${muertos}"
                    title="${muertos ? t("Ya no es caja de muertos") : t("Marcar como caja de muertos")}">${icono("calavera")} ${t("Muertos")}</button>`}
          </h3>
          <div class="partida-pokemon">
            ${caja.pokemon.map((p) => ficha(p, conSitio ? `c${i}-${p.hueco}` : "")).join("")}
            ${libre >= 0 ? fichaVacia(`c${i}-${libre}`) : ""}
          </div>
        </section>`;
    })
    .join("");

  dialogo.querySelector(".partida-cuerpo").innerHTML = `
    ${!conSitio && !suelta && locke ? plantillaSoloVer(locke) : ""}
    <section class="partida-caja partida-equipo">
      <h3>
        ${t("Equipo")}
        ${conSitio ? `<button class="partida-meter">${icono("importar")} ${t("Meter equipo")}</button>` : ""}
        <button class="partida-copiar">${icono("copiar")} ${t("Copiar a Mis equipos")}</button>      </h3>
      <div class="partida-pokemon">
        ${partida.equipo.map((p, i) => ficha(p, conSitio ? `e${i}` : "")).join("")}
        ${conSitio && partida.equipo.length < 6 ? fichaVacia(`e${partida.equipo.length}`) : ""}
      </div>
    </section>
    ${cajas}`;
  marcarEditando();
}

// El que se está editando a la derecha, marcado en las cajas
function marcarEditando() {
  for (const ficha of dialogo.querySelectorAll(".partida-ficha.editando")) ficha.classList.remove("editando");
  const sitio = sitioEditando();
  const ficha = sitio && dialogo.querySelector(`.partida-ficha[data-sitio="${textoSitio(sitio)}"]`);
  if (ficha) ficha.classList.add("editando");
}

// ---------- Mover arrastrando ----------
//
// Un Pokémon se arrastra encima de otro (se cambian de sitio) o de un hueco «+». Va a la copia
// en memoria, como lo demás, y no se apunta en la actividad: es lo mismo que el PC del juego.

let arrastrado = null; // la ficha que se está arrastrando

function marcarDestino(ficha) {
  for (const otra of dialogo.querySelectorAll(".partida-ficha.destino")) if (otra !== ficha) otra.classList.remove("destino");
  if (ficha) ficha.classList.add("destino");
}

function destinoDe(e) {
  const ficha = arrastrado && e.target.closest && e.target.closest(".partida-ficha[data-sitio]");
  return ficha && ficha !== arrastrado ? ficha : null;
}

async function moverA(desde, hasta) {
  const idLocke = idAbierto;
  const sitio = sitioDe(desde.dataset.sitio);
  const otro = sitioDe(hasta.dataset.sitio);
  // Si uno de los dos está abierto a la derecha, se cierra (cambia de hueco)
  if ([desde.dataset.sitio, hasta.dataset.sitio].includes(sitioEditando() && textoSitio(sitioEditando()))) cerrarEditor();
  try {
    await cambiarHuecos(idLocke, (h) => {
      comprobarSitio(h, sitio, Number(desde.dataset.llave));
      comprobarSitio(h, otro, Number(hasta.dataset.llave));
      mover(h, sitio, otro);
    });
  } catch (error) {
    console.error(error);
    avisarVentana(t(error.message || "No se ha podido mover."));
  }
}

function activarArrastre() {
  const cuerpo = dialogo.querySelector(".partida-cuerpo");
  cuerpo.addEventListener("dragstart", (e) => {
    const ficha = e.target.closest && e.target.closest('.partida-ficha[draggable="true"]');
    if (!ficha) return;
    arrastrado = ficha;
    requestAnimationFrame(() => arrastrado && arrastrado.classList.add("arrastrando"));
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", ""); // Firefox no arranca el arrastre sin esto
  });
  cuerpo.addEventListener("dragover", (e) => {
    const destino = destinoDe(e);
    marcarDestino(destino);
    if (!destino) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
  });
  cuerpo.addEventListener("drop", (e) => {
    const destino = destinoDe(e);
    if (!destino) return;
    e.preventDefault();
    moverA(arrastrado, destino);
  });
  cuerpo.addEventListener("dragend", () => {
    if (arrastrado) arrastrado.classList.remove("arrastrando");
    arrastrado = null;
    marcarDestino(null);
  });
}

export function abrirPartida(id) {
  if (!dialogo.open) pestana = "cajas";
  idAbierto = id;
  usarMTDeLaRom(null);
  pintarPartida();
  if (partidaGuardada(id) && !dialogo.open) {
    dialogo.showModal();
    deslizarPestanas(); // antes de abrirse no se podía medir
  }
  // Lo que necesita el editor, ya mientras se miran las cajas: así el primero abre al momento
  prepararDatos().catch((error) => console.error(error));
  // Si la ROM es randomizada desde este locke, las MT son las suyas (la bolsa lo enseña así)
  const idLocke = lockeDeLaPartida(id);
  const conRandomizer = Boolean(idLocke && (lockePorId(idLocke) || {}).randomizer);
  mtDelLocke(idLocke).then((tabla) => {
    if (idAbierto !== id || (!tabla && !conRandomizer)) return;
    usarMTDeLaRom(tabla, conRandomizer);
    if (dialogo.open) pintarPartida();
  });
}

// Una partida suelta (la del emulador de la web: js/jugar), ya registrada como fuente en js/partida/vinculo.js.
// alCerrar(): al cerrar la ventana (se haya guardado o no)
export async function abrirPartidaSuelta(id, alCerrar) {
  await Promise.all([leerPartidaSuelta(id), prepararDatos()]);
  alCerrarSuelta = alCerrar;
  abrirPartida(id);
}

// Guarda los cambios (si hay) y cierra. Si no se puede guardar, se queda abierta.
async function cerrarPartida() {
  if (intercambiando()) return; // se está guardando
  const boton = dialogo.querySelector(".partida-cerrar");
  if (hayCambios(idAbierto)) {
    boton.disabled = true;
    boton.classList.add("guardando");
    try {
      await guardarCambios(idAbierto);
    } catch (error) {
      boton.disabled = false;
      boton.classList.remove("guardando");
      pintarPartida();
      if (error && error.name === "AbortError") return;
      console.error(error);
      avisarVentana(t(error.message || "No se ha podido guardar."));
      return;
    }
    boton.disabled = false;
    boton.classList.remove("guardando");
  }
  dialogo.close();
}

// «Buscar equipo» de «Crear equipo» (js/equipos/buscar.js), ya con este locke. Busca con la
// partida como está guardada (sin los cambios de aquí sin guardar). El equipo elegido va a
// «Crear equipo»: allí se va, guardando antes lo de esta ventana.
async function buscarEquipo() {
  const id = idAbierto;
  const boton = dialogo.querySelector(".partida-buscar");
  boton.disabled = true;
  try {
    const { prepararSeccion, irA } = await import("../navegacion.js");
    await prepararSeccion("equipos"); // la que pone en marcha la ventana
    const { abrirBuscar } = await import("../equipos/buscar.js");
    abrirBuscar(id, async () => {
      await cerrarPartida();
      if (!dialogo.open) irA("crear");
    });
  } catch (error) {
    console.error(error);
    avisarVentana(t("No he podido leer la caja. Vuelve a probar en un momento."));
  } finally {
    boton.disabled = false;
  }
}

async function copiarEquipo() {
  const partida = partidaGuardada(idAbierto);
  const locke = lockePorId(idAbierto);
  const fuente = fuenteDe(idAbierto);
  if (!partida || (!locke && !fuente)) return;
  const boton = dialogo.querySelector(".partida-copiar");
  boton.disabled = true;
  try {
    const [{ pasteDeEquipo, prepararConversion }, { anadirEquipoDesdePaste }] = await Promise.all([
      import("../partida/convertir.js"),
      import("../equipos/importar.js"),
      cargarDatos()
    ]);
    await prepararConversion();
    const { problemas } = await anadirEquipoDesdePaste(pasteDeEquipo(partida.equipo), locke ? locke.nombre : fuente.nombre);
    sumarContador("copiar-partida"); // para los logros
    avisarVentana(problemas.length
      ? `${t("Copiado a «Mis equipos», pero algunas cosas no se han podido reconocer:")}\n\n• ${problemas.join("\n• ")}`
      : t("Copiado a «Mis equipos» ✔"));
  } catch (error) {
    console.error(error);
    avisarVentana(t("No se ha podido copiar el equipo."));
  } finally {
    boton.disabled = false;
  }
}

// ---------- Exportar una caja ----------
//
// Toda la caja como paste de Showdown (para la calculadora de daño, el teambuilder...). Lo guardado
// de las cajas no lleva ataques, habilidad ni naturaleza: con la partida vigilada se lee del
// archivo (con los cambios sin guardar, si hay); si no, sale con lo que hay y se dice por qué.

function porQueSinDetalle(id) {
  const estado = estadoVinculo(id);
  if (estado === "pausado") return t("Pulsa «Reanudar» en tu bloque y vuelve a exportarla.");
  if (estado) return t("No se ha podido leer el archivo ahora mismo: prueba otra vez en un momento.");
  return sePuedeVigilar
    ? t("Vincula la partida en este navegador (el botón del enlace, arriba) y vuelve a exportarla.")
    : t("Para eso hay que vincular la partida, y eso solo se puede en Chrome o Edge.");
}

async function exportarCaja(boton) {
  const id = idAbierto;
  const posicion = Number(boton.dataset.caja);
  const antes = boton.innerHTML;
  boton.disabled = true;
  try {
    await prepararConversion();
    const vista = vistaConCambios(id) || partidaGuardada(id);
    let pokemon = ((vista && vista.cajas[posicion]) || {}).pokemon || [];
    let completa = false;
    if (estadoVinculo(id) === "vigilando") {
      try {
        const bytes = await bytesComoSeVen(id);
        const formato = formatoDeSeguro(bytes);
        if (formato.preparar) await formato.preparar();
        pokemon = await cajaConDetalle(formato.leer(bytes), posicion);
        completa = true;
      } catch (error) {
        console.error(error); // el emulador a mitad de guardar, por ejemplo: con lo que hay
      }
    }
    const paste = pasteDeEquipo(pokemon);
    if (!paste) {
      avisarVentana(t("No hay nada que exportar.")); // solo huevos
      boton.disabled = false;
      return;
    }
    const copiado = await copiarAlPortapapeles(paste);
    boton.innerHTML = `${icono(copiado ? "visto" : "aspa")} ${copiado ? t("Copiada") : t("No se pudo copiar")}`;
    setTimeout(() => {
      boton.innerHTML = antes;
      boton.disabled = false;
    }, 1500);
    if (copiado && !completa) {
      avisarVentana(`${t("Copiada, pero sin ataques, habilidades ni naturalezas: de las cajas solo se leen del archivo de la partida.")}\n\n${porQueSinDetalle(id)}`);
    }
  } catch (error) {
    console.error(error);
    boton.disabled = false;
    avisarVentana(t("No se ha podido exportar la caja."));
  }
}

// ---------- Copias de seguridad ----------
//
// Antes de cada edición se guarda la partida como estaba (js/partida/vinculo.js). Volver a una
// también se apunta en la actividad del locke.

function fechaCopia(cuando) {
  return new Date(cuando).toLocaleString(LOCALE, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}

async function abrirCopias(id) {
  const copias = await copiasDe(id);
  dialogoCopias.dataset.id = id;
  dialogoCopias.querySelector(".copias-lista").innerHTML = copias.length
    ? copias
        .map(
          (copia) => `
            <div class="copias-fila">
              <span>${escaparHTML(fechaCopia(copia.cuando))}</span>
              <button class="boton-gris copias-restaurar" data-clave="${copia.clave}" data-cuando="${copia.cuando}">${icono("deshacer")} ${t("Volver a esta")}</button>
            </div>`
        )
        .join("")
    : `<p class="copias-vacio">${t("Todavía no has editado esta partida.")}</p>`;
  dialogoCopias.showModal();
}

async function restaurar(boton) {
  const id = dialogoCopias.dataset.id;
  const fecha = fechaCopia(Number(boton.dataset.cuando));
  if (!(await confirmar(`${t("¿Volver a como estaba el {fecha}?", { fecha })}\n\n${t("Cierra antes el juego en el emulador.")}`, { aceptar: t("Volver a esta") }))) return;
  boton.disabled = true;
  try {
    await restaurarCopia(id, Number(boton.dataset.clave));
    dialogoCopias.close();
    const idLocke = lockeDeLaPartida(id);
    if (idLocke) await apuntarSuceso(idLocke, "edicion", { detalle: t("vuelta a como estaba el {fecha}", { fecha }) });
  } catch (error) {
    boton.disabled = false;
    if (error && error.name === "AbortError") return;
    console.error(error);
    avisarVentana(t(error.message || "No se ha podido."));
  }
}

// ---------- Muertos nuevos ----------

// primera: es la primera lectura de la partida (lo de la caja suele estar ya contado en las
// vidas, así que por defecto no se quitan)
function proponerMuertos(id, primera) {
  const locke = lockePorId(id);
  const usuario = usuarioActual();
  if (!locke || !usuario || locke.estado === "cerrado" || estaEliminado(locke, usuario.uid)) return;
  if (dialogoMuertos.open) return;
  propuestos = muertosSinApuntar(id, misMuertos(locke));
  if (!propuestos.length) return;
  idMuertos = id;

  dialogoMuertos.querySelector(".partida-muertos-lista").innerHTML = propuestos
    .map(
      (p, i) => `
        <label class="casilla-sesion partida-muerto">
          <input type="checkbox" value="${i}" checked>
          ${caraDePokemon(p, "partida-cara")}
          <span>${escaparHTML(nombreDe(p))}</span>
        </label>`
    )
    .join("");
  dialogoMuertos.querySelector(".partida-muertos-vida-campo").hidden = Boolean(locke.vidasIlimitadas);
  dialogoMuertos.querySelector(".partida-muertos-vida").checked = !primera && !locke.vidasIlimitadas;
  dialogoMuertos.showModal();
}

async function apuntarPropuestos() {
  const id = idMuertos;
  const lista = propuestos;
  const marcados = [...dialogoMuertos.querySelectorAll(".partida-muerto input:checked")].map((casilla) => lista[Number(casilla.value)]);
  const quitarVida = dialogoMuertos.querySelector(".partida-muertos-vida").checked;
  dialogoMuertos.close();
  marcarMuertosVistos(id, lista.map((p) => p.llave));
  // De uno en uno: cada uno lee el cementerio que dejó el anterior
  for (const p of marcados) {
    await apuntarMuerto(
      id,
      { especie: p.id, nombre: p.nombre, en: p.nombreEn || p.en || "", mote: p.mote, idForma: p.idForma, formaPMD: p.formaPMD, imagenForma: p.imagenForma, shiny: p.shiny },
      quitarVida
    );
  }
  repintar();
}

// ---------- Arranque ----------

// alRepintar: volver a pintar los lockes. alAvisar(texto): decirlo en la sección.
export function iniciarPartida(alRepintar, alAvisar) {
  repintar = alRepintar;
  avisar = alAvisar;
  dialogo = document.querySelector("#dialogo-partida");
  dialogoMuertos = document.querySelector("#dialogo-partida-muertos");
  dialogoCopias = document.querySelector("#dialogo-copias");
  // Al girar el móvil o cambiar el tamaño de la ventana, el parche de la pestaña elegida se vuelve a medir
  if ("ResizeObserver" in window) new ResizeObserver(() => deslizarPestanas()).observe(dialogo);

  // Cerrar (también con Escape) guarda los cambios que haya
  dialogo.querySelector(".partida-cerrar").addEventListener("click", cerrarPartida);
  dialogo.addEventListener("cancel", (e) => {
    e.preventDefault();
    // Con el editor a la derecha, Escape cierra primero el editor
    if (editorEnLado()) cerrarEditor();
    else cerrarPartida();
  });
  dialogo.addEventListener("close", () => {
    olvidarIntercambio();
    if (editorEnLado()) cerrarEditor();
    if (hayCambios(idAbierto)) descartarCambios();
    idAbierto = null;
    if (alCerrarSuelta) {
      const alCerrar = alCerrarSuelta;
      alCerrarSuelta = null;
      alCerrar();
    }
  });
  dialogo.querySelector(".partida-descartar").addEventListener("click", async () => {
    if (!(await confirmar(t("¿Descartar los cambios sin guardar?")))) return;
    descartarCambios();
  });
  dialogo.querySelector(".partida-titulo").addEventListener("click", (e) => {
    if (e.target.closest(".partida-ayuda")) document.querySelector("#dialogo-ayuda-partida").showModal();
    const otra = e.target.closest(".partida-pestana");
    if (otra && otra.dataset.pestana !== pestana && !intercambiando()) {
      if (editorEnLado()) cerrarEditor();
      dejarIntercambio();
      pestana = otra.dataset.pestana;
      pintarPartida();
      dialogo.querySelector(".partida-cuerpo").scrollTop = 0;
    }
  });
  activarBolsa(dialogo.querySelector(".partida-cuerpo"), () => idAbierto);
  activarEventos(dialogo.querySelector(".partida-cuerpo"), () => idAbierto);
  activarIntercambio(dialogo.querySelector(".partida-cuerpo"), {
    alTerminar: pintarPartida,
    alEditar: (sitio) => {
      dejarIntercambio();
      pestana = "cajas";
      pintarPartida();
      abrirEditor(idAbierto, sitio);
    }
  });
  const ayuda = document.querySelector("#dialogo-ayuda-partida");
  ayuda.querySelector(".ayuda-partida-cerrar").addEventListener("click", () => ayuda.close());
  alCambiarBorrador(() => {
    if (dialogo.open) {
      const cuerpo = dialogo.querySelector(".partida-cuerpo");
      const scroll = cuerpo.scrollTop;
      Promise.resolve(pintarPartida()).then(() => (cuerpo.scrollTop = scroll));
    }
  });
  window.addEventListener("beforeunload", (e) => {
    if (idAbierto && hayCambios(idAbierto)) e.preventDefault();
  });
  dialogo.querySelector(".partida-desvincular").addEventListener("click", async () => {
    const aviso = hayCambios(idAbierto) ? `\n\n${t("Los cambios sin guardar se pierden.")}` : "";
    if (!(await confirmar(`${t("¿Desvincular la partida de este locke?")}\n\n${t("Lo apuntado en el cementerio y en «Rutas» se queda.")}${aviso}`))) return;
    const id = idAbierto;
    dialogo.close();
    olvidarPartida(id);
    desvincular(id).finally(repintar);
  });
  // Elegir otra vez el archivo (otro emulador, otra carpeta, otro navegador...)
  dialogo.querySelector(".partida-vincular").addEventListener("click", async () => {
    const id = idAbierto;
    if (hayCambios(id)) {
      if (!(await confirmar(t("Los cambios sin guardar se pierden. ¿Seguir?"), { aceptar: t("Seguir"), peligro: true }))) return;
      descartarCambios();
    }
    if (soloLeer(id)) {
      leerUnaVez(id);
      return;
    }
    vincular(id).catch((error) => {
      if (error && error.name === "AbortError") return;
      console.error(error);
      avisar(t("No se ha podido abrir la partida."));
    });
  });
  dialogo.querySelector(".partida-cuerpo").addEventListener("click", (e) => {
    // El aviso de «solo se puede ver»: reanudar o volver a vincular desde aquí
    const arreglar = e.target.closest(".partida-solo-ver-boton");
    if (arreglar) {
      const id = idAbierto;
      const fallo = (error) => {
        if (error && error.name === "AbortError") return;
        console.error(error);
        avisar(t("No se ha podido abrir la partida."));
      };
      if (arreglar.dataset.hacer === "reanudar") reanudar(id).then(() => dialogo.open && pintarPartida()).catch(fallo);
      else if (soloLeer(id)) leerUnaVez(id);
      else vincular(id).catch(fallo);
      return;
    }
    const pokemon = e.target.closest(".partida-ficha[data-sitio]");
    // El que ya está abierto a la derecha: pulsarlo otra vez lo cierra
    const abiertoAlLado = sitioEditando();
    if (pokemon && abiertoAlLado && textoSitio(abiertoAlLado) === pokemon.dataset.sitio) cerrarEditor();
    else if (pokemon) abrirEditor(idAbierto, sitioDe(pokemon.dataset.sitio));
    if (e.target.closest(".partida-meter")) abrirMeter(idAbierto);
    if (e.target.closest(".partida-copiar")) copiarEquipo();
    const exportar = e.target.closest(".partida-exportar");
    if (exportar) exportarCaja(exportar);
    const marcar = e.target.closest(".partida-marcar-muertos");
    if (marcar) {
      alternarCajaMuertos(idAbierto, Number(marcar.dataset.caja));
      const cuerpo = dialogo.querySelector(".partida-cuerpo");
      const scroll = cuerpo.scrollTop; // que no salte arriba al repintar
      pintarPartida();
      cuerpo.scrollTop = scroll;
      repintar();
    }
  });

  iniciarEditor(marcarEditando);
  activarArrastre();
  iniciarMeter();
  dialogo.querySelector(".partida-buscar").addEventListener("click", buscarEquipo);
  dialogo.querySelector(".partida-copias").addEventListener("click", () => {
    abrirCopias(idAbierto).catch((error) => {
      console.error(error);
      avisar(t("No se han podido leer las copias de la partida."));
    });
  });
  dialogoCopias.querySelector(".copias-cerrar").addEventListener("click", () => dialogoCopias.close());
  dialogoCopias.querySelector(".copias-lista").addEventListener("click", (e) => {
    const boton = e.target.closest(".copias-restaurar");
    if (boton) restaurar(boton);
  });

  dialogoMuertos.querySelector(".partida-muertos-formulario").addEventListener("submit", (e) => {
    e.preventDefault();
    apuntarPropuestos().catch((error) => {
      console.error(error);
      avisar(t("No se ha podido apuntar en el cementerio."));
    });
  });
  dialogoMuertos.querySelector(".partida-muertos-descartar").addEventListener("click", () => {
    marcarMuertosVistos(idMuertos, propuestos.map((p) => p.llave));
    dialogoMuertos.close();
    repintar();
  });

  // Al cambiar el vínculo (vinculada otra vez, reanudada, leyendo...), también la ventana abierta: así
  // se puede editar al momento, sin cerrarla y volverla a abrir
  const alCambiarVinculo = () => {
    repintar();
    if (dialogo.open && idAbierto) pintarPartida();
  };
  cargarVinculos(alLeer, alCambiarVinculo).catch((error) => console.error(error));
}
