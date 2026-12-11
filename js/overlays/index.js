// ---------- Sección «Overlays»: el editor de overlays para los directos ----------
//
// Dos pantallas: tus overlays (hasta MAX_OVERLAYS, cada uno con su miniatura) y el editor de uno.
//
// El editor: a la izquierda, lo que se puede añadir y la lista de capas; en medio, el lienzo (se
// arrastra para mover, las esquinas para cambiar el tamaño, con guías que imantan a los bordes y al
// centro); a la derecha, las opciones de la capa elegida (o del lienzo, sin ninguna). Se guarda solo
// al poco de cada cambio. Ctrl+Z / Ctrl+Y deshacen y rehacen; Supr borra; las flechas mueven.
//
// Lo que se ve es el overlay con los datos de tu partida (si el locke la tiene vinculada) o con
// unos de ejemplo. El dibujo lo hace ./pintar.js, el mismo que la página de OBS.

import { icono } from "../comun/iconos.js";
import { campoNumero } from "../comun/numero.js";
import { escaparHTML } from "../comun/utilidades.js";
import { usuarioActual, alCambiarSesion, hayNube } from "../comun/nube.js";
import { deslizarElegidos, olvidarDeslizadores } from "../comun/deslizadores.js";
import { misLockes, lockePorId, alCambiarLockes } from "../comun/lockes.js";
import { confirmar, avisar } from "../comun/ventanas.js";
import { t, enIngles, idioma } from "../comun/idioma.js";
import { alGuardarPartida } from "../partida/partidas.js";
import { crearPintor, pintarOverlay, prepararFuentes, overlayEnPNG, esperarImagenes } from "./pintar.js";
import { TIPOS, NOMBRES_OPCION, TAMANOS, MAX_CAPAS, capaNueva, idNuevo, datosDeEjemplo } from "./capas.js";
import { DISENOS, claveDiseno, CONSOLAS, consolaDeJuego, consolasDe } from "./disenos.js";
import { TEMAS, aplicarTema } from "./temas.js";
import { recordar, recordado, aTiempo } from "../comun/recordar.js";
import {
  misOverlays, crearOverlay, guardarOverlay, borrarOverlay, enlaceDe, datosDelLocke, tamanoDe, MAX_TAMANO,
  iniciarDirectoOverlays, ponerAlDia
} from "./datos.js";

const MAX_OVERLAYS = 6;
const MAX_HISTORIAL = 80;
const IMAN = 8;          // píxeles de pantalla a los que imanta una guía
const ESPERA_GUARDAR = 900;

let seccion = null;
let vistaLista = null;
let vistaEditor = null;
let dialogoNuevo = null;
let dialogoObs = null;

let overlays = null;     // la lista (null: sin pedir todavía)
let cargando = false;
let errorLista = "";

// El que se edita
let abierto = null;      // { id, nombre, ancho, alto, capas, idLocke }
let elegida = "";        // id de la capa elegida
let historial = [];
let rehacer = [];
let fondoVista = "cuadros";
let conEjemplo = false;
let pintor = null;
let guardando = null;    // temporizador
let estadoGuardado = "";  // "", "guardando", "guardado", "error"
let movida = "";          // la capa que se acaba de mover (destella en la lista)
let resaltada = "";       // la de la lista sobre la que está el ratón (se marca en el lienzo)

function marcarMovida(id) {
  movida = id;
  setTimeout(() => {
    if (movida === id) movida = "";
  }, 700);
}

// ---------- Utilidades ----------

const redondo = (n) => Math.round(Number(n) || 0);
const copia = (cosa) => JSON.parse(JSON.stringify(cosa));

function lockesParaElegir() {
  return misLockes().filter((locke) => locke.estado !== "cerrado");
}

function nombreDeLocke(id) {
  const locke = id && lockePorId(id);
  return locke ? locke.nombre || t("Locke") : "";
}

function datosParaVer(overlay) {
  if (conEjemplo || !overlay.idLocke) return datosDeEjemplo();
  const datos = datosDelLocke(overlay.idLocke);
  // Sin partida vinculada todavía: el ejemplo, para ver cómo queda
  return datos && datos.equipo.length ? datos : { ...datosDeEjemplo(), ...(datos || {}), equipo: datosDeEjemplo().equipo, ejemplo: true };
}

// Lo que se ve al editar, rehecho solo cuando cambia algo (leer la partida cada vez que se mueve el ratón iría a tirones)
let datosVista = null;
function datosActuales() {
  if (!datosVista && abierto) datosVista = datosParaVer(abierto);
  return datosVista;
}

function olvidarDatos() {
  datosVista = null;
}

function capaElegida() {
  return abierto ? abierto.capas.find((capa) => capa.id === elegida) || null : null;
}

// ---------- La lista ----------

async function cargarLista() {
  if (cargando) return;
  cargando = true;
  errorLista = "";
  try {
    overlays = await misOverlays();
    if (overlays.some((overlay) => overlay.idLocke)) iniciarDirectoOverlays();
  } catch (error) {
    console.error(error);
    errorLista = error.message || t("No se han podido cargar tus overlays.");
    overlays = overlays || [];
  } finally {
    cargando = false;
  }
  if (!abierto) {
    // Al recargar con uno abierto en el editor: se vuelve a él (js/comun/recordar.js)
    const deAntes = recordado("overlays:abierto");
    if (deAntes && aTiempo() && overlays.some((overlay) => overlay.id === deAntes)) abrirEditor(deAntes);
    else pintarLista();
  }
}

// Mientras se prueba: un cartelito al lado del nombre de la sección
const cartelPruebas = () => `<span class="ov-pruebas">${icono("aviso")} ${t("En desarrollo")}</span>`;

function pintarLista() {
  vistaEditor.hidden = true;
  vistaLista.hidden = false;
  if (!usuarioActual()) {
    // Sin sesión: un bloque con su insignia (css/layout.css) y el botón de entrar
    vistaLista.innerHTML = `
      <div class="ov-barra"><h2 class="seccion-titulo">${icono("capas")} ${t("Overlays")}</h2>${cartelPruebas()}</div>
      <div class="ov-sin-sesion">
        ${icono("capas")}
        <p>${t("Entra con tu cuenta para hacer tus overlays.")}</p>
        ${hayNube() ? `<button type="button" class="ov-entrar">${icono("persona")} ${t("Iniciar sesión")}</button>` : ""}
      </div>`;
    return;
  }
  if (overlays === null) {
    vistaLista.innerHTML = `<p class="ov-aviso">${t("Cargando…")}</p>`;
    cargarLista();
    return;
  }
  const lleno = overlays.length >= MAX_OVERLAYS;
  vistaLista.innerHTML = `
    <div class="ov-barra">
      <h2 class="seccion-titulo">${icono("capas")} ${t("Overlays")}</h2>${cartelPruebas()}
      <button class="ov-nuevo boton-seccion" ${lleno ? `disabled title="${escaparHTML(t("Como mucho, {n} overlays", { n: MAX_OVERLAYS }))}"` : ""}>${icono("mas")} ${t("Nuevo overlay")}</button>
      ${errorLista ? `<span class="ov-error">${escaparHTML(errorLista)}</span>` : ""}
    </div>
    <div class="ov-rejilla">
      ${overlays.map((overlay) => `
        <article class="ov-tarjeta" data-id="${escaparHTML(overlay.id)}">
          <div class="ov-miniatura"><canvas width="${overlay.ancho}" height="${overlay.alto}"></canvas></div>
          <div class="ov-tarjeta-pie">
            <span class="ov-tarjeta-texto">
              <strong>${escaparHTML(overlay.nombre || t("Overlay"))}</strong>
              <small>${overlay.ancho} × ${overlay.alto}${overlay.idLocke ? ` · ${escaparHTML(nombreDeLocke(overlay.idLocke) || t("Locke que ya no está"))}` : ` · ${t("Sin locke")}`}</small>
            </span>
            <button class="ov-obs ov-insignia" title="${t("Poner en OBS")}" aria-label="${t("Poner en OBS")}">${icono("directo")}</button>
            <button class="ov-borrar ov-insignia" title="${t("Borrar")}" aria-label="${t("Borrar")}">${icono("papelera")}</button>
          </div>
        </article>`).join("")}
      ${Array.from({ length: Math.max(0, MAX_OVERLAYS - overlays.length) }, () => `<button class="ov-hueco" aria-label="${t("Nuevo overlay")}">${icono("mas")}</button>`).join("")}
    </div>`;
  // Las miniaturas, con el mismo dibujo que el directo
  prepararFuentes().then(() => {
    for (const tarjeta of vistaLista.querySelectorAll(".ov-tarjeta")) {
      const overlay = overlays.find((cada) => cada.id === tarjeta.dataset.id);
      const canvas = tarjeta.querySelector("canvas");
      if (overlay && canvas) {
        const miniatura = crearPintor(canvas, { muestras: true });
        miniatura.pintar(overlay, overlay.datos && overlay.datos.equipo && overlay.datos.equipo.length ? overlay.datos : datosParaVer(overlay));
        esperarImagenes().then(() => miniatura.soltar());
      }
    }
  });
}

// ---------- Nuevo overlay ----------
//
// Tres pasos, con su pestaña cada uno (se puede volver a cualquiera): 1, el nombre, el locke, cuántas
// pantallas (una: GBA...; dos: DS, 3DS), si lleva cámara, la consola (la forma de los huecos: sale sola
// con el juego del locke) y el tamaño; 2, uno de los cuatro diseños de esa combinación (./disenos.js);
// 3, el tema bordado (./temas.js). Los diseños son apaisados: aquí no hay tamaño vertical (en el
// editor, sí).

const PASOS = ["Datos", "Diseño", "Tema"];
const TAMANOS_NUEVO = TAMANOS.filter((tamano) => tamano.ancho > tamano.alto);
let nuevo = null;

const disenosDeNuevo = () => DISENOS[claveDiseno(nuevo.pantallas, nuevo.camara)];

function capasDeNuevo(diseno = nuevo.diseno, tema = nuevo.tema) {
  return aplicarTema(disenosDeNuevo()[diseno].capas(CONSOLAS[nuevo.consola] || CONSOLAS.gba), tema);
}

// Con el juego del locke elegido, sus pantallas y su consola
function consolaDelLocke() {
  const locke = nuevo.idLocke && lockePorId(nuevo.idLocke);
  const consola = locke ? consolaDeJuego(locke.juego) : "";
  if (!consola) return;
  nuevo.consola = consola;
  nuevo.pantallas = CONSOLAS[consola].pantallas;
}

// Unos botones en su surco, con el parche de lo elegido que se desliza (js/comun/deslizadores.js)
function surco(dato, opciones, elegido, clase = "") {
  return `<div class="ov-surco ${clase}">${opciones.map(([valor, texto]) => `<button type="button" data-${dato}="${valor}" class="${String(valor) === String(elegido) ? "elegido" : ""}">${texto}</button>`).join("")}</div>`;
}

// Lo escrito en el paso 1 (antes de cambiar de paso, que lo vuelve a pintar)
function recogerNuevo() {
  const nombre = dialogoNuevo.querySelector(".ov-nuevo-nombre");
  const locke = dialogoNuevo.querySelector(".ov-nuevo-locke");
  if (nombre) nuevo.nombre = nombre.value;
  if (locke) nuevo.idLocke = locke.value;
}

function pintarMuestras() {
  const pintar = () => {
    if (!dialogoNuevo.open) return;
    for (const boton of dialogoNuevo.querySelectorAll("[data-diseno], [data-tema]")) {
      const capas = boton.dataset.diseno !== undefined ? capasDeNuevo(Number(boton.dataset.diseno)) : capasDeNuevo(nuevo.diseno, boton.dataset.tema);
      pintarOverlay(boton.querySelector("canvas").getContext("2d"), { ancho: 1920, alto: 1080, capas, idioma }, datosDeEjemplo(), { muestras: true });
    }
  };
  prepararFuentes().then(() => {
    pintar();
    // Las imágenes llegan luego: se repintan
    esperarImagenes().then(pintar);
  });
}

function pintarNuevo() {
  const cuerpo = dialogoNuevo.querySelector(".ov-nuevo-cuerpo");
  const etapas = surco("paso", PASOS.map((nombre, i) => [i, `${i + 1} · ${escaparHTML(t(nombre))}`]), nuevo.paso, "ov-etapas");
  let pagina = "";
  if (nuevo.paso === 0) {
    const lockes = lockesParaElegir();
    pagina = `
      <div class="ov-nuevo-fila">
        <label>${t("Nombre")}
          <input class="ov-nuevo-nombre" maxlength="80" value="${escaparHTML(nuevo.nombre)}">
        </label>
        <label>${t("Locke")}
          <select class="ov-nuevo-locke">
            <option value="">${t("Sin locke")}</option>
            ${lockes.map((locke) => `<option value="${escaparHTML(locke.id)}" ${locke.id === nuevo.idLocke ? "selected" : ""}>${escaparHTML(locke.nombre || t("Locke"))}</option>`).join("")}
          </select>
        </label>
      </div>
      <div class="ov-nuevo-fila">
        <div>
          <span class="etiqueta-campo">${t("Pantallas")}</span>
          ${surco("pantallas", [[1, `${icono("consola")} ${t("1 pantalla")}`], [2, `${icono("consola")} ${t("2 pantallas")}`]], nuevo.pantallas)}
        </div>
        <div>
          <span class="etiqueta-campo">${t("Cámara")}</span>
          ${surco("camara", [["si", `${icono("camara")} ${t("Con cámara")}`], ["no", t("Sin cámara")]], nuevo.camara ? "si" : "no")}
        </div>
      </div>
      <div class="ov-nuevo-fila">
        <div>
          <span class="etiqueta-campo">${t("Consola")}</span>
          ${surco("consola", consolasDe(nuevo.pantallas).map((id) => [id, escaparHTML(t(CONSOLAS[id].nombre))]), nuevo.consola)}
        </div>
        <div>
          <span class="etiqueta-campo">${t("Tamaño")}</span>
          ${surco("tamano", TAMANOS_NUEVO.map((tamano, i) => [i, `${tamano.ancho} × ${tamano.alto}`]), nuevo.tamano)}
        </div>
      </div>`;
  } else if (nuevo.paso === 1) {
    pagina = `
      <div class="ov-plantillas ov-disenos">
        ${disenosDeNuevo().map((diseno, i) => `
          <button type="button" class="ov-plantilla ${nuevo.diseno === i ? "elegido" : ""}" data-diseno="${i}">
            <canvas width="384" height="216"></canvas>
            <span>${escaparHTML(t(diseno.nombre))}</span>
          </button>`).join("")}
      </div>`;
  } else {
    pagina = `
      <div class="ov-plantillas ov-temas">
        ${Object.entries(TEMAS).map(([id, tema]) => `
          <button type="button" class="ov-plantilla ${nuevo.tema === id ? "elegido" : ""}" data-tema="${id}">
            <canvas width="384" height="216"></canvas>
            <span>${escaparHTML(t(tema.nombre))}</span>
          </button>`).join("")}
      </div>`;
  }
  cuerpo.innerHTML = `${etapas}<div class="ov-nuevo-pagina">${pagina}</div>`;
  const atras = dialogoNuevo.querySelector(".ov-nuevo-atras");
  atras.hidden = nuevo.paso === 0;
  atras.innerHTML = `${icono("atras")} ${t("Atrás")}`;
  dialogoNuevo.querySelector(".ov-nuevo-cancelar").textContent = t("Cancelar");
  dialogoNuevo.querySelector(".ov-nuevo-ok").innerHTML = nuevo.paso < PASOS.length - 1 ? `${t("Siguiente")} ${icono("adelante")}` : `${icono("mas")} ${t("Crear")}`;
  deslizarElegidos(dialogoNuevo, ".ov-surco");
  if (nuevo.paso > 0) pintarMuestras();
}

function abrirNuevo() {
  if ((overlays || []).length >= MAX_OVERLAYS) return;
  const lockes = lockesParaElegir();
  nuevo = { paso: 0, nombre: t("Mi overlay"), idLocke: lockes.length === 1 ? lockes[0].id : "", pantallas: 1, consola: "gba", camara: true, tamano: 0, diseno: 0, tema: "basico" };
  consolaDelLocke();
  dialogoNuevo.querySelector(".ov-nuevo-error").textContent = "";
  olvidarDeslizadores(dialogoNuevo);
  pintarNuevo();
  dialogoNuevo.showModal();
  deslizarElegidos(dialogoNuevo, ".ov-surco");
}

function irAPaso(paso) {
  recogerNuevo();
  nuevo.paso = Math.max(0, Math.min(PASOS.length - 1, paso));
  pintarNuevo();
  const desliza = dialogoNuevo.querySelector(".ventana-desliza");
  if (desliza) desliza.scrollTop = 0;
}

// Los diseños están hechos para 1920 × 1080: a otro tamaño, se escalan
function escalarCapas(capas, ancho, alto) {
  const ex = ancho / 1920;
  const ey = alto / 1080;
  if (ex === 1 && ey === 1) return capas;
  const e = Math.min(ex, ey);
  const menos = (valor, minimo) => (valor ? Math.max(minimo, redondo(valor * e)) : valor);
  return capas.map((capa) => ({
    ...capa,
    x: redondo(capa.x * ex),
    y: redondo(capa.y * ey),
    an: Math.max(10, redondo(capa.an * ex)),
    al: Math.max(10, redondo(capa.al * ey)),
    tamano: menos(capa.tamano, 6),
    grosor: menos(capa.grosor, 2),
    radio: menos(capa.radio, 0),
    separacion: menos(capa.separacion, 0)
  }));
}

async function crearDesdeDialogo() {
  recogerNuevo();
  const tamano = TAMANOS_NUEVO[nuevo.tamano] || TAMANOS_NUEVO[0];
  const boton = dialogoNuevo.querySelector(".ov-nuevo-ok");
  boton.disabled = true;
  try {
    const overlay = await crearOverlay({
      nombre: (nuevo.nombre || "").trim().slice(0, 80) || t("Mi overlay"),
      ancho: tamano.ancho,
      alto: tamano.alto,
      idLocke: nuevo.idLocke,
      capas: escalarCapas(capasDeNuevo(), tamano.ancho, tamano.alto)
    });
    overlays = [overlay, ...(overlays || [])];
    if (overlay.idLocke) {
      iniciarDirectoOverlays();
      ponerAlDia(overlay.idLocke);
    }
    dialogoNuevo.close();
    abrirEditor(overlay.id);
  } catch (error) {
    console.error(error);
    dialogoNuevo.querySelector(".ov-nuevo-error").textContent = error.message || t("No se ha podido crear.");
  } finally {
    boton.disabled = false;
  }
}

// ---------- OBS ----------

function abrirObs(id) {
  const enlace = enlaceDe(id);
  const overlay = (overlays || []).find((cada) => cada.id === id) || abierto;
  dialogoObs.querySelector(".ov-obs-cuerpo").innerHTML = `
    <div class="ov-enlace">
      <input readonly value="${escaparHTML(enlace)}">
      <button class="ov-copiar boton-seccion">${icono("copiar")} ${t("Copiar")}</button>
    </div>
    <ol class="ov-pasos">
      <li>${t("En OBS, añade una fuente «Navegador» y pega el enlace en «URL».")}</li>
      <li>${t("Pon de ancho {ancho} y de alto {alto}.", { ancho: overlay ? overlay.ancho : 1920, alto: overlay ? overlay.alto : 1080 })}</li>
      <li>${t("Deja esta web abierta con la partida vinculada al locke: cada vez que guardes en el juego, el overlay se pone al día.")}</li>
    </ol>`;
  dialogoObs.showModal();
}

// ---------- El editor ----------

function abrirEditor(id) {
  const overlay = (overlays || []).find((cada) => cada.id === id);
  if (!overlay) return;
  abierto = copia({ id: overlay.id, nombre: overlay.nombre, ancho: overlay.ancho, alto: overlay.alto, capas: overlay.capas || [], idLocke: overlay.idLocke || "" });
  recordar("overlays:abierto", overlay.id);
  elegida = "";
  historial = [];
  rehacer = [];
  estadoGuardado = "";
  conEjemplo = false;
  olvidarDatos();
  vistaLista.hidden = true;
  vistaEditor.hidden = false;
  pintarEditor();
  import("../comun/tutorial.js").then((tutorial) => tutorial.alAbrir("overlays-editor")).catch(() => {});
}

function cerrarEditor() {
  if (guardando) {
    clearTimeout(guardando);
    guardando = null;
    guardarYa();
  }
  if (pintor) pintor.soltar();
  pintor = null;
  abierto = null;
  recordar("overlays:abierto", null);
  pintarLista();
}

function pintarEditor() {
  const lockes = lockesParaElegir();
  const conOtro = abierto.idLocke && !lockes.some((locke) => locke.id === abierto.idLocke);
  vistaEditor.innerHTML = `
    <div class="ov-barra">
      <button class="ov-volver boton-gris">${icono("atras")} ${t("Overlays")}</button>
      <input class="ov-nombre" type="text" maxlength="80" value="${escaparHTML(abierto.nombre)}" aria-label="${t("Nombre")}">
      <select class="ov-locke" aria-label="${t("Locke")}">
        <option value="">${t("Sin locke")}</option>
        ${conOtro ? `<option value="${escaparHTML(abierto.idLocke)}" selected>${escaparHTML(nombreDeLocke(abierto.idLocke) || t("Locke que ya no está"))}</option>` : ""}
        ${lockes.map((locke) => `<option value="${escaparHTML(locke.id)}" ${locke.id === abierto.idLocke ? "selected" : ""}>${escaparHTML(locke.nombre || t("Locke"))}</option>`).join("")}
      </select>
      <span class="ov-hueco-barra"></span>
      <span class="ov-guardado"></span>
      <button class="ov-deshacer boton-gris" title="${t("Deshacer")} (Ctrl+Z)" aria-label="${t("Deshacer")}">${icono("deshacer")}</button>
      <button class="ov-rehacer boton-gris" title="${t("Rehacer")} (Ctrl+Y)" aria-label="${t("Rehacer")}">${icono("deshacer")}</button>
      <button class="ov-png boton-gris">${icono("importar")} PNG</button>
      <button class="ov-obs-editor boton-seccion">${icono("directo")} ${t("Poner en OBS")}</button>
    </div>
    <div class="ov-mesa">
      <aside class="ov-izquierda">
        <section class="ov-caja">
          <h4>${t("Añadir")}</h4>
          <div class="ov-anadir">
            ${Object.entries(TIPOS).map(([tipo, definicion]) => `<button type="button" data-anadir="${tipo}" title="${escaparHTML(t(definicion.nombre))}">${icono(definicion.icono)}<span>${escaparHTML(t(definicion.nombre))}</span></button>`).join("")}
          </div>
        </section>
        <section class="ov-caja ov-caja-capas">
          <h4>${t("Capas")} <small class="ov-cuantas"></small></h4>
          <ul class="ov-capas"></ul>
        </section>
      </aside>
      <div class="ov-escenario fondo-${fondoVista}">
        <div class="ov-lienzo" style="aspect-ratio: ${abierto.ancho} / ${abierto.alto}">
          <canvas width="${abierto.ancho}" height="${abierto.alto}"></canvas>
          <div class="ov-encima"></div>
        </div>
      </div>
      <aside class="ov-derecha ov-caja"><div class="ov-derecha-desliza ventana-desliza"></div></aside>
    </div>`;
  if (pintor) pintor.soltar();
  pintor = crearPintor(vistaEditor.querySelector(".ov-lienzo canvas"), { muestras: true });
  prepararFuentes().then(() => abierto && repintar());
  repintar();
  pintarCapas();
  pintarPanel();
  pintarEstado();
  ajustarLienzo();
}

// El lienzo cabe entero en el hueco (a lo ancho o a lo alto, lo que mande)
function ajustarLienzo() {
  if (!abierto) return;
  const escenario = vistaEditor.querySelector(".ov-escenario");
  const lienzo = vistaEditor.querySelector(".ov-lienzo");
  if (!escenario || !lienzo) return;
  const hueco = escenario.getBoundingClientRect();
  const margen = 24;
  const escala = Math.min((hueco.width - margen * 2) / abierto.ancho, (hueco.height - margen * 2) / abierto.alto);
  lienzo.style.width = `${Math.max(100, Math.floor(abierto.ancho * Math.max(0.05, escala)))}px`;
  pintarSeleccion();
}

function escala() {
  const lienzo = vistaEditor.querySelector(".ov-lienzo");
  return lienzo ? lienzo.getBoundingClientRect().width / abierto.ancho : 1;
}

function repintar() {
  if (!abierto || !pintor) return;
  pintor.pintar({ ...abierto, idioma }, datosActuales());
  pintarSeleccion();
}

function pintarEstado() {
  const caja = vistaEditor.querySelector(".ov-guardado");
  if (!caja) return;
  caja.className = `ov-guardado ${estadoGuardado}`;
  caja.textContent = estadoGuardado === "guardando" ? t("Guardando…") : estadoGuardado === "guardado" ? t("Guardado") : estadoGuardado === "error" ? t("No se ha podido guardar") : "";
  vistaEditor.querySelector(".ov-deshacer").disabled = !historial.length;
  vistaEditor.querySelector(".ov-rehacer").disabled = !rehacer.length;
}

// ---------- Capas (izquierda) ----------

function pintarCapas() {
  const lista = vistaEditor.querySelector(".ov-capas");
  if (!lista) return;
  vistaEditor.querySelector(".ov-cuantas").textContent = `${abierto.capas.length}/${MAX_CAPAS}`;
  // La de más arriba en la lista es la que se pinta encima (al revés que en el overlay)
  lista.innerHTML = abierto.capas.slice().reverse().map((capa) => {
    const definicion = TIPOS[capa.tipo] || { nombre: capa.tipo, icono: "cuadricula" };
    return `
      <li class="ov-capa ${capa.id === elegida ? "elegida" : ""} ${capa.oculta ? "oculta" : ""} ${capa.id === movida ? "movida" : ""}" data-capa="${escaparHTML(capa.id)}" draggable="true">
        ${icono(definicion.icono)}
        <span>${escaparHTML(nombreDeCapa(capa))}</span>
        <button class="ov-ver" data-ver="${escaparHTML(capa.id)}" title="${capa.oculta ? t("Enseñar") : t("Ocultar")}" aria-label="${capa.oculta ? t("Enseñar") : t("Ocultar")}">${icono(capa.oculta ? "ojoTachado" : "ojo")}</button>
      </li>`;
  }).join("");
  for (const boton of vistaEditor.querySelectorAll("[data-anadir]")) boton.disabled = abierto.capas.length >= MAX_CAPAS;
}

function nombreDeCapa(capa) {
  const definicion = TIPOS[capa.tipo];
  const base = definicion ? t(definicion.nombre) : capa.tipo;
  if (capa.tipo === "texto" && capa.texto) return capa.texto;
  if (capa.tipo === "dato") return `${base}: ${NOMBRES_DATO()[capa.campo] || capa.campo}`;
  if (capa.tipo === "pokemon") return `${base} (${(capa.posicion || 0) + 1})`;
  return base;
}

const NOMBRES_DATO = () => Object.fromEntries(Object.entries(TIPOS.dato.opciones[0][1][0][2]).map(([id, nombre]) => [id, t(nombre)]));

// ---------- Opciones (derecha) ----------

// Un interruptor como los del resto de la web (Randomizer): un botón que se enciende y se apaga
function interruptor(dato, encendido, extra = "") {
  return `<button type="button" class="ov-interruptor ${encendido ? "activa" : ""}" ${dato} aria-pressed="${encendido}" ${extra}><i></i></button>`;
}

function campoDe(capa, [propiedad, tipo, opciones = {}], nombres) {
  const valor = capa[propiedad];
  const etiqueta = escaparHTML(nombres[propiedad] || propiedad);
  const dato = `data-prop="${propiedad}" data-tipo="${tipo}"`;
  switch (tipo) {
    case "numero":
      return `<label class="ov-campo">${etiqueta}${campoNumero(`<input type="number" ${dato} min="${opciones.min ?? ""}" max="${opciones.max ?? ""}" step="1" value="${escaparHTML(valor ?? "")}">`)}</label>`;
    case "porcentaje":
      return `<label class="ov-campo">${etiqueta}<span class="ov-deslizador"><input type="range" ${dato} min="0" max="100" step="1" value="${Math.round((valor ?? 1) * 100)}"><b>${Math.round((valor ?? 1) * 100)}%</b></span></label>`;
    case "color":
      return `
        <div class="ov-campo">${etiqueta}
          <span class="ov-color">
            <label class="ov-muestra-color ${valor ? "" : "sin"}" style="--c: ${escaparHTML(valor || "transparent")}" title="${t("Elegir color")}">
              <input type="color" ${dato} value="${escaparHTML(/^#[0-9a-f]{6}$/i.test(valor || "") ? valor : "#000000")}" aria-label="${etiqueta}">
            </label>
            <span class="ov-color-valor">${valor ? escaparHTML(valor.toUpperCase()) : t("Ninguno")}</span>
            ${valor ? `<button type="button" class="ov-sin-color" data-quitar="${propiedad}" title="${t("Quitar")}" aria-label="${t("Quitar")}">${icono("aspa")}</button>` : ""}
          </span>
        </div>`;
    case "si":
      return `<div class="ov-campo ov-campo-si"><span>${etiqueta}</span>${interruptor(dato, Boolean(valor), `aria-label="${etiqueta}"`)}</div>`;
    case "elegir":
      return `<label class="ov-campo">${etiqueta}<select ${dato}>${Object.entries(opciones).map(([id, nombre]) => `<option value="${escaparHTML(id)}" ${String(valor) === id ? "selected" : ""}>${escaparHTML(t(nombre))}</option>`).join("")}</select></label>`;
    case "texto":
      return `<label class="ov-campo ov-campo-largo">${etiqueta}<input type="text" ${dato} maxlength="200" value="${escaparHTML(valor || "")}"></label>`;
    case "archivo":
      return `
        <div class="ov-campo ov-campo-largo">${etiqueta}
          <span class="ov-archivo">
            <button type="button" class="boton-gris ov-subir">${icono("subir")} ${valor ? t("Cambiar") : t("Elegir imagen")}</button>
            <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" class="ov-archivo-entrada" hidden>
          </span>
        </div>`;
    default:
      return "";
  }
}

function pintarPanel() {
  const panel = vistaEditor.querySelector(".ov-derecha-desliza"); // lo que se desplaza (la costura, quieta)
  if (!panel) return;
  const capa = capaElegida();
  const nombres = NOMBRES_OPCION();
  if (!capa) {
    panel.innerHTML = `
      <h4>${t("Lienzo")}</h4>
      <div class="ov-grupo">
        <label class="ov-campo">${t("Tamaño")}
          <select class="ov-tamano">
            ${TAMANOS.map((tamano, i) => `<option value="${i}" ${tamano.ancho === abierto.ancho && tamano.alto === abierto.alto ? "selected" : ""}>${tamano.ancho} × ${tamano.alto}</option>`).join("")}
            ${TAMANOS.some((tamano) => tamano.ancho === abierto.ancho && tamano.alto === abierto.alto) ? "" : `<option selected>${abierto.ancho} × ${abierto.alto}</option>`}
          </select>
        </label>
        <span class="ov-campo">${t("Fondo de la vista")}
          <span class="ov-opciones ov-fondos">
            ${["cuadros", "oscuro", "claro", "verde"].map((fondo) => `<button type="button" data-fondo="${fondo}" class="fondo-${fondo} ${fondoVista === fondo ? "elegido" : ""}" title="${escaparHTML(t({ cuadros: "Transparente", oscuro: "Oscuro", claro: "Claro", verde: "Croma" }[fondo]))}"></button>`).join("")}
          </span>
        </span>
        <label class="ov-campo">${t("Tema")}
          <select class="ov-tema">
            <option value="" selected disabled>${t("Cambiar tema")}</option>
            ${Object.entries(TEMAS).map(([id, tema]) => `<option value="${id}">${escaparHTML(t(tema.nombre))}</option>`).join("")}
          </select>
        </label>
        <div class="ov-campo ov-campo-si"><span>${t("Datos de ejemplo")}</span>${interruptor('data-ejemplo="1"', conEjemplo || !abierto.idLocke, abierto.idLocke ? "" : "disabled")}</div>
      </div>`;
    return;
  }
  const definicion = TIPOS[capa.tipo];
  panel.innerHTML = `
    <h4>${icono(definicion.icono)} ${escaparHTML(t(definicion.nombre))}</h4>
    <div class="ov-acciones">
      <button class="boton-gris" data-accion="arriba" title="${t("Subir")}" aria-label="${t("Subir")}">${icono("arriba")}</button>
      <button class="boton-gris" data-accion="abajo" title="${t("Bajar")}" aria-label="${t("Bajar")}">${icono("abajo")}</button>
      <button class="boton-gris" data-accion="centrar" title="${t("Centrar")}" aria-label="${t("Centrar")}">${icono("cuadricula")}</button>
      <button class="boton-gris" data-accion="duplicar" title="${t("Duplicar")} (Ctrl+D)" aria-label="${t("Duplicar")}">${icono("copiar")}</button>
      <button class="boton-gris" data-accion="borrar" title="${t("Borrar")} (Supr)" aria-label="${t("Borrar")}">${icono("papelera")}</button>
    </div>
    <div class="ov-grupo ov-grupo-posicion">
      ${[["x", "X"], ["y", "Y"], ["an", t("Ancho")], ["al", t("Alto")]].map(([prop, nombre]) => `<label class="ov-campo">${escaparHTML(nombre)}${campoNumero(`<input type="number" data-prop="${prop}" data-tipo="numero" step="1" value="${redondo(capa[prop])}">`)}</label>`).join("")}
      ${campoDe(capa, ["opacidad", "porcentaje"], { opacidad: t("Opacidad") })}
    </div>
    ${definicion.opciones.map(([titulo, campos]) => `
      <h5>${escaparHTML(t(titulo))}</h5>
      <div class="ov-grupo">${campos.map((campo) => campoDe(capa, campo, nombres)).join("")}</div>`).join("")}`;
}

// ---------- Selección (encima del lienzo) ----------

const ASAS = ["nw", "n", "ne", "e", "se", "s", "sw", "w"];

function pintarSeleccion(guias = []) {
  const encima = vistaEditor.querySelector(".ov-encima");
  if (!encima || !abierto) return;
  const e = escala();
  const capa = capaElegida();
  const otra = resaltada && resaltada !== elegida ? abierto.capas.find((cada) => cada.id === resaltada) : null;
  encima.innerHTML = `
    ${otra ? `<div class="ov-resalte" style="left: ${otra.x * e}px; top: ${otra.y * e}px; width: ${otra.an * e}px; height: ${otra.al * e}px"></div>` : ""}
    ${capa ? `
      <div class="ov-seleccion" style="left: ${capa.x * e}px; top: ${capa.y * e}px; width: ${capa.an * e}px; height: ${capa.al * e}px">
        ${ASAS.map((asa) => `<span class="ov-asa" data-asa="${asa}"></span>`).join("")}
      </div>` : ""}
    ${guias.map((guia) => guia.eje === "x"
      ? `<i class="ov-guia vertical" style="left: ${guia.valor * e}px"></i>`
      : `<i class="ov-guia horizontal" style="top: ${guia.valor * e}px"></i>`).join("")}`;
}

// La capa de más arriba bajo el ratón (el fondo, no: está en todas partes; se elige en la lista de capas)
function capaEn(x, y) {
  for (let i = abierto.capas.length - 1; i >= 0; i--) {
    const capa = abierto.capas[i];
    if (capa.oculta || capa.tipo === "fondo") continue;
    if (x >= capa.x && x <= capa.x + capa.an && y >= capa.y && y <= capa.y + capa.al) return capa;
  }
  return null;
}

function puntoEnLienzo(evento) {
  const caja = vistaEditor.querySelector(".ov-lienzo").getBoundingClientRect();
  const e = caja.width / abierto.ancho;
  return { x: (evento.clientX - caja.left) / e, y: (evento.clientY - caja.top) / e };
}

// Imanta los bordes y el centro de la capa a los del lienzo y a los de las demás capas
function imantar(capa, moviendo) {
  const tope = IMAN / escala();
  const guias = [];
  const objetivosX = [0, abierto.ancho / 2, abierto.ancho];
  const objetivosY = [0, abierto.alto / 2, abierto.alto];
  for (const otra of abierto.capas) {
    if (otra.id === capa.id || otra.oculta) continue;
    objetivosX.push(otra.x, otra.x + otra.an / 2, otra.x + otra.an);
    objetivosY.push(otra.y, otra.y + otra.al / 2, otra.y + otra.al);
  }
  const probar = (eje, puntos, objetivos) => {
    let mejor = null;
    for (const [i, punto] of puntos.entries()) {
      for (const objetivo of objetivos) {
        const distancia = Math.abs(punto - objetivo);
        if (distancia <= tope && (!mejor || distancia < mejor.distancia)) mejor = { distancia, desplazar: objetivo - punto, valor: objetivo, i };
      }
    }
    return mejor;
  };
  if (moviendo.x) {
    const x = probar("x", moviendo.x(capa), objetivosX);
    if (x) {
      moviendo.aplicarX(capa, x.desplazar, x.i);
      guias.push({ eje: "x", valor: x.valor });
    }
  }
  if (moviendo.y) {
    const y = probar("y", moviendo.y(capa), objetivosY);
    if (y) {
      moviendo.aplicarY(capa, y.desplazar, y.i);
      guias.push({ eje: "y", valor: y.valor });
    }
  }
  return guias;
}

let arrastre = null; // { modo: "mover" | asa, inicio, original, antes }

function empezarArrastre(evento) {
  if (evento.button !== 0) return;
  const asa = evento.target.closest("[data-asa]");
  const punto = puntoEnLienzo(evento);
  let capa = capaElegida();
  if (!asa) {
    const debajo = capaEn(punto.x, punto.y);
    // Si la elegida está debajo del ratón, se sigue moviendo esa aunque otra la tape
    const sobreElegida = capa && punto.x >= capa.x && punto.x <= capa.x + capa.an && punto.y >= capa.y && punto.y <= capa.y + capa.al;
    if (!sobreElegida) capa = debajo;
    if (!capa) {
      elegir("");
      return;
    }
    if (capa.id !== elegida) elegir(capa.id);
  }
  if (!capa) return;
  evento.preventDefault();
  arrastre = { modo: asa ? asa.dataset.asa : "mover", inicio: punto, original: { ...capa }, antes: instantanea(), movido: false };
  vistaEditor.querySelector(".ov-lienzo").setPointerCapture(evento.pointerId);
}

function moverArrastre(evento) {
  if (!arrastre) return;
  const capa = capaElegida();
  if (!capa) return;
  const punto = puntoEnLienzo(evento);
  const dx = punto.x - arrastre.inicio.x;
  const dy = punto.y - arrastre.inicio.y;
  if (!arrastre.movido && Math.hypot(dx, dy) * escala() < 2) return;
  arrastre.movido = true;
  const o = arrastre.original;
  const libre = evento.altKey; // con Alt, sin imanes
  let guias = [];
  if (arrastre.modo === "mover") {
    capa.x = o.x + dx;
    capa.y = o.y + dy;
    if (!libre) {
      guias = imantar(capa, {
        x: (c) => [c.x, c.x + c.an / 2, c.x + c.an],
        y: (c) => [c.y, c.y + c.al / 2, c.y + c.al],
        aplicarX: (c, d) => (c.x += d),
        aplicarY: (c, d) => (c.y += d)
      });
    }
  } else {
    const m = arrastre.modo;
    let { x, y, an, al } = o;
    if (m.includes("e")) an = Math.max(10, o.an + dx);
    if (m.includes("s")) al = Math.max(10, o.al + dy);
    if (m.includes("w")) {
      an = Math.max(10, o.an - dx);
      x = o.x + o.an - an;
    }
    if (m.includes("n")) {
      al = Math.max(10, o.al - dy);
      y = o.y + o.al - al;
    }
    // Con Mayús, sin deformar (las esquinas)
    if (evento.shiftKey && m.length === 2) {
      const proporcion = o.an / o.al;
      if (an / al > proporcion) an = al * proporcion;
      else al = an / proporcion;
      if (m.includes("w")) x = o.x + o.an - an;
      if (m.includes("n")) y = o.y + o.al - al;
    }
    Object.assign(capa, { x, y, an, al });
    if (!libre && !evento.shiftKey) {
      guias = imantar(capa, {
        x: m.includes("e") ? (c) => [c.x + c.an] : m.includes("w") ? (c) => [c.x] : null,
        y: m.includes("s") ? (c) => [c.y + c.al] : m.includes("n") ? (c) => [c.y] : null,
        aplicarX: (c, d) => (m.includes("e") ? (c.an += d) : ((c.x += d), (c.an -= d))),
        aplicarY: (c, d) => (m.includes("s") ? (c.al += d) : ((c.y += d), (c.al -= d)))
      });
    }
  }
  repintar();
  pintarSeleccion(guias);
}

function acabarArrastre() {
  if (!arrastre) return;
  const capa = capaElegida();
  const { movido, antes } = arrastre;
  arrastre = null;
  if (!capa || !movido) return pintarSeleccion();
  for (const prop of ["x", "y", "an", "al"]) capa[prop] = redondo(capa[prop]);
  apuntarCambio(antes);
  repintar();
  pintarPanel();
}

// ---------- Cambios, deshacer y guardar ----------

function instantanea() {
  return JSON.stringify({ ancho: abierto.ancho, alto: abierto.alto, capas: abierto.capas });
}

function volverA(texto) {
  const estado = JSON.parse(texto);
  const cambiaTamano = estado.ancho !== abierto.ancho || estado.alto !== abierto.alto;
  Object.assign(abierto, estado);
  if (!abierto.capas.some((capa) => capa.id === elegida)) elegida = "";
  if (cambiaTamano) pintarEditor();
  else {
    repintar();
    pintarCapas();
    pintarPanel();
  }
  programarGuardado();
}

// antes: la instantánea de antes del cambio (el cambio ya está hecho en «abierto»)
function apuntarCambio(antes) {
  if (antes === instantanea()) return;
  historial.push(antes);
  if (historial.length > MAX_HISTORIAL) historial.shift();
  rehacer = [];
  programarGuardado();
}

function cambiar(hacer, { panel = true } = {}) {
  const antes = instantanea();
  hacer();
  apuntarCambio(antes);
  repintar();
  pintarCapas();
  if (panel) pintarPanel();
}

function deshacer() {
  if (!historial.length) return;
  rehacer.push(instantanea());
  volverA(historial.pop());
}

function rehacerCambio() {
  if (!rehacer.length) return;
  historial.push(instantanea());
  volverA(rehacer.pop());
}

function programarGuardado() {
  estadoGuardado = "guardando";
  pintarEstado();
  clearTimeout(guardando);
  guardando = setTimeout(() => {
    guardando = null;
    guardarYa();
  }, ESPERA_GUARDAR);
}

async function guardarYa() {
  if (!abierto) return;
  const id = abierto.id;
  const cambios = { nombre: abierto.nombre, ancho: abierto.ancho, alto: abierto.alto, capas: copia(abierto.capas) };
  if (tamanoDe(cambios) > MAX_TAMANO) {
    estadoGuardado = "error";
    pintarEstado();
    avisar(t("El overlay ocupa demasiado (sobre todo, por las imágenes). Quita alguna o usa imágenes más pequeñas."));
    return;
  }
  try {
    await guardarOverlay(id, cambios);
    const enLista = (overlays || []).find((cada) => cada.id === id);
    if (enLista) Object.assign(enLista, cambios, { actualizado: Date.now() });
    if (abierto && abierto.id === id && !guardando) estadoGuardado = "guardado";
  } catch (error) {
    console.error(error);
    if (abierto && abierto.id === id) estadoGuardado = "error";
  }
  if (abierto) pintarEstado();
}

function elegir(id) {
  elegida = id;
  pintarCapas();
  pintarPanel();
  pintarSeleccion();
}

function anadir(tipo) {
  if (abierto.capas.length >= MAX_CAPAS) return;
  const capa = capaNueva(tipo, abierto.ancho / 2, abierto.alto / 2);
  // El fondo, de punta a punta y debajo de todo
  if (tipo === "fondo") {
    Object.assign(capa, { x: 0, y: 0, an: abierto.ancho, al: abierto.alto });
    cambiar(() => abierto.capas.unshift(capa));
    elegir(capa.id);
    return;
  }
  // Que no se salga de un lienzo pequeño
  capa.an = Math.min(capa.an, abierto.ancho);
  capa.al = Math.min(capa.al, abierto.alto);
  capa.x = redondo((abierto.ancho - capa.an) / 2);
  capa.y = redondo((abierto.alto - capa.al) / 2);
  cambiar(() => abierto.capas.push(capa));
  elegir(capa.id);
}

function accion(que) {
  const capa = capaElegida();
  if (!capa) return;
  const i = abierto.capas.indexOf(capa);
  if (que === "borrar") {
    cambiar(() => abierto.capas.splice(i, 1));
    elegir("");
  } else if (que === "duplicar") {
    if (abierto.capas.length >= MAX_CAPAS) return;
    const otra = { ...copia(capa), id: idNuevo(), x: capa.x + 20, y: capa.y + 20 };
    cambiar(() => abierto.capas.splice(i + 1, 0, otra));
    elegir(otra.id);
  } else if (que === "arriba" && i < abierto.capas.length - 1) {
    marcarMovida(capa.id);
    cambiar(() => abierto.capas.splice(i + 1, 0, ...abierto.capas.splice(i, 1)));
  } else if (que === "abajo" && i > 0) {
    marcarMovida(capa.id);
    cambiar(() => abierto.capas.splice(i - 1, 0, ...abierto.capas.splice(i, 1)));
  } else if (que === "centrar") {
    cambiar(() => {
      capa.x = redondo((abierto.ancho - capa.an) / 2);
      capa.y = redondo((abierto.alto - capa.al) / 2);
    });
  }
}

// Un campo del panel de la derecha
function alCambiarCampo(entrada, final) {
  const capa = capaElegida();
  if (!capa) return;
  const prop = entrada.dataset.prop;
  const tipo = entrada.dataset.tipo;
  let valor;
  if (tipo === "numero") {
    if (entrada.value === "") return;
    valor = Number(entrada.value);
    if (Number.isNaN(valor)) return;
    if (entrada.min !== "") valor = Math.max(Number(entrada.min), valor);
    if (entrada.max !== "") valor = Math.min(Number(entrada.max), valor);
    if (prop === "an" || prop === "al") valor = Math.max(10, valor);
  } else if (tipo === "porcentaje") {
    valor = Math.max(0, Math.min(1, Number(entrada.value) / 100));
    const muestra = entrada.parentElement.querySelector("b");
    if (muestra) muestra.textContent = `${entrada.value}%`;
  } else if (tipo === "elegir") {
    valor = prop === "posicion" ? Number(entrada.value) : entrada.value;
  } else {
    valor = entrada.value;
  }
  // Mientras se arrastra un deslizador o se escribe, se ve al momento; el paso del historial, al acabar
  if (!final) {
    if (!alCambiarCampo.antes) alCambiarCampo.antes = instantanea();
    capa[prop] = valor;
    repintar();
    if (prop === "texto" || prop === "campo" || prop === "posicion") pintarCapas();
    return;
  }
  const antes = alCambiarCampo.antes || instantanea();
  alCambiarCampo.antes = null;
  capa[prop] = valor;
  apuntarCambio(antes);
  repintar();
  pintarCapas();
  // Un color nuevo enseña el botón de quitarlo
  if (tipo === "color") pintarPanel();
}

// La muestra de un color mientras se elige (sin repintar el panel: se cerraría el selector)
function verColor(entrada) {
  const muestra = entrada.closest(".ov-muestra-color");
  if (!muestra) return;
  muestra.classList.remove("sin");
  muestra.style.setProperty("--c", entrada.value);
  const texto = muestra.parentElement.querySelector(".ov-color-valor");
  if (texto) texto.textContent = entrada.value.toUpperCase();
}

// Una imagen de tu ordenador: más pequeña y en WebP (cabe en el overlay sin pasarse de tamaño)
function imagenReducida(archivo, maximo = 1280) {
  return new Promise((resolver, rechazar) => {
    const lector = new FileReader();
    lector.onerror = () => rechazar(lector.error);
    lector.onload = () => {
      const img = new Image();
      img.onerror = () => rechazar(new Error(t("Esa imagen no se puede abrir.")));
      img.onload = () => {
        // Los GIF y las pequeñas se quedan como están (los GIF perderían el movimiento igualmente)
        const escalaImagen = Math.min(1, maximo / Math.max(img.naturalWidth, img.naturalHeight));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(img.naturalWidth * escalaImagen));
        canvas.height = Math.max(1, Math.round(img.naturalHeight * escalaImagen));
        const ctx = canvas.getContext("2d");
        ctx.imageSmoothingEnabled = escalaImagen < 1;
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        let url = canvas.toDataURL("image/webp", 0.86);
        if (!url.startsWith("data:image/webp")) url = canvas.toDataURL("image/png");
        resolver({ url, ancho: canvas.width, alto: canvas.height });
      };
      img.src = lector.result;
    };
    lector.readAsDataURL(archivo);
  });
}

async function ponerImagenDeArchivo(archivo) {
  const capa = capaElegida();
  if (!capa || !archivo) return;
  try {
    const { url, ancho, alto } = await imagenReducida(archivo);
    const antes = instantanea();
    capa.src = url;
    // La caja toma la forma de la imagen (con el mismo ancho)
    capa.al = Math.max(10, redondo((capa.an * alto) / ancho));
    if (tamanoDe({ capas: abierto.capas }) > MAX_TAMANO) {
      volverA(antes);
      avisar(t("No cabe: el overlay ocuparía demasiado. Prueba con una imagen más pequeña o quita otra."));
      return;
    }
    apuntarCambio(antes);
    repintar();
    pintarPanel();
  } catch (error) {
    console.error(error);
    avisar(error.message || t("Esa imagen no se puede abrir."));
  }
}

async function descargarPNG() {
  const boton = vistaEditor.querySelector(".ov-png");
  boton.disabled = true;
  try {
    const blob = await overlayEnPNG({ ...abierto, idioma }, datosActuales());
    const enlace = document.createElement("a");
    enlace.href = URL.createObjectURL(blob);
    enlace.download = `${(abierto.nombre || "overlay").replace(/[\\/:*?"<>|]+/g, "").trim() || "overlay"}.png`;
    enlace.click();
    setTimeout(() => URL.revokeObjectURL(enlace.href), 4000);
  } catch (error) {
    console.error(error);
    avisar(t("No se ha podido hacer el PNG."));
  } finally {
    boton.disabled = false;
  }
}

// ---------- Eventos ----------

function activarEditor() {
  vistaEditor.addEventListener("click", (e) => {
    const boton = e.target.closest("button");
    if (!boton) return;
    if (boton.classList.contains("ov-volver")) return cerrarEditor();
    if (boton.classList.contains("ov-deshacer")) return deshacer();
    if (boton.classList.contains("ov-rehacer")) return rehacerCambio();
    if (boton.classList.contains("ov-png")) return descargarPNG();
    if (boton.classList.contains("ov-obs-editor")) {
      if (guardando) {
        clearTimeout(guardando);
        guardando = null;
        guardarYa();
      }
      return abrirObs(abierto.id);
    }
    if (boton.dataset.ejemplo) {
      conEjemplo = !conEjemplo;
      olvidarDatos();
      repintar();
      return pintarPanel();
    }
    if (boton.matches(".ov-interruptor[data-prop]")) {
      const capa = capaElegida();
      if (!capa) return undefined;
      const prop = boton.dataset.prop;
      cambiar(() => (capa[prop] = !capa[prop]));
      return undefined;
    }
    if (boton.dataset.anadir) return anadir(boton.dataset.anadir);
    if (boton.dataset.accion) return accion(boton.dataset.accion);
    if (boton.dataset.ver) {
      const capa = abierto.capas.find((cada) => cada.id === boton.dataset.ver);
      if (capa) cambiar(() => (capa.oculta = !capa.oculta), { panel: false });
      return undefined;
    }
    if (boton.dataset.fondo) {
      fondoVista = boton.dataset.fondo;
      const escenario = vistaEditor.querySelector(".ov-escenario");
      escenario.className = `ov-escenario fondo-${fondoVista}`;
      return pintarPanel();
    }
    if (boton.dataset.quitar) {
      const capa = capaElegida();
      if (capa) cambiar(() => (capa[boton.dataset.quitar] = ""));
      return undefined;
    }
    if (boton.classList.contains("ov-subir")) return boton.parentElement.querySelector(".ov-archivo-entrada").click();
    return undefined;
  });

  // Elegir una capa en la lista (y arrastrarla para cambiarla de sitio)
  vistaEditor.addEventListener("click", (e) => {
    const fila = e.target.closest(".ov-capa");
    if (fila && !e.target.closest("button")) elegir(fila.dataset.capa === elegida ? "" : fila.dataset.capa);
  });
  // Arrastrar una capa en la lista: la que se arrastra se queda en tenue y una raya del color de la sección
  // marca dónde caerá (encima o debajo de la fila sobre la que está el ratón)
  let arrastrada = "";
  const limpiarArrastre = () => {
    for (const fila of vistaEditor.querySelectorAll(".ov-capa.soltar-encima, .ov-capa.soltar-debajo, .ov-capa.arrastrando")) {
      fila.classList.remove("soltar-encima", "soltar-debajo", "arrastrando");
    }
  };
  const ladoDe = (fila, e) => {
    const caja = fila.getBoundingClientRect();
    return e.clientY < caja.top + caja.height / 2 ? "encima" : "debajo";
  };
  vistaEditor.addEventListener("dragstart", (e) => {
    const fila = e.target.closest(".ov-capa");
    if (!fila) return;
    arrastrada = fila.dataset.capa;
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", arrastrada);
    requestAnimationFrame(() => fila.classList.add("arrastrando"));
  });
  vistaEditor.addEventListener("dragover", (e) => {
    const fila = arrastrada && e.target.closest(".ov-capa");
    if (!fila) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    const lado = fila.dataset.capa === arrastrada ? "" : ladoDe(fila, e);
    for (const otra of vistaEditor.querySelectorAll(".ov-capa")) {
      otra.classList.toggle("soltar-encima", otra === fila && lado === "encima");
      otra.classList.toggle("soltar-debajo", otra === fila && lado === "debajo");
    }
  });
  vistaEditor.addEventListener("drop", (e) => {
    const fila = e.target.closest(".ov-capa");
    const id = arrastrada;
    arrastrada = "";
    limpiarArrastre();
    if (!id || !fila || fila.dataset.capa === id) return;
    e.preventDefault();
    // En la lista se ven al revés que en el overlay (la de arriba es la que va encima)
    const enLista = abierto.capas.slice().reverse();
    const movida = enLista.find((capa) => capa.id === id);
    if (!movida) return;
    const sinElla = enLista.filter((capa) => capa.id !== id);
    const donde = sinElla.findIndex((capa) => capa.id === fila.dataset.capa);
    if (donde < 0) return;
    sinElla.splice(ladoDe(fila, e) === "encima" ? donde : donde + 1, 0, movida);
    marcarMovida(id);
    cambiar(() => (abierto.capas = sinElla.reverse()), { panel: false });
  });
  vistaEditor.addEventListener("dragend", () => {
    arrastrada = "";
    limpiarArrastre();
  });
  // Al pasar por una capa de la lista, se marca en el lienzo
  vistaEditor.addEventListener("mouseover", (e) => {
    const fila = e.target.closest(".ov-capa");
    const id = fila ? fila.dataset.capa : "";
    if (id !== resaltada) {
      resaltada = id;
      pintarSeleccion();
    }
  });

  // Los campos
  vistaEditor.addEventListener("input", (e) => {
    if (e.target.matches("[data-prop]")) {
      if (e.target.type === "color") verColor(e.target);
      alCambiarCampo(e.target, false);
    }
    else if (e.target.matches(".ov-nombre")) {
      abierto.nombre = e.target.value.slice(0, 80);
      programarGuardado();
    }
  });
  vistaEditor.addEventListener("change", (e) => {
    if (e.target.matches("[data-prop]")) return alCambiarCampo(e.target, true);
    if (e.target.matches(".ov-archivo-entrada")) return ponerImagenDeArchivo(e.target.files && e.target.files[0]);
    // Un tema: sus colores y su adorno, a todas las capas a la vez (un solo paso para deshacer)
    if (e.target.matches(".ov-tema")) {
      if (!TEMAS[e.target.value]) return undefined;
      const antes = instantanea();
      abierto.capas = aplicarTema(abierto.capas, e.target.value);
      apuntarCambio(antes);
      repintar();
      return pintarPanel();
    }
    if (e.target.matches(".ov-tamano")) {
      const tamano = TAMANOS[Number(e.target.value)];
      if (!tamano) return undefined;
      const antes = instantanea();
      abierto.ancho = tamano.ancho;
      abierto.alto = tamano.alto;
      apuntarCambio(antes);
      return pintarEditor();
    }
    if (e.target.matches(".ov-locke")) {
      abierto.idLocke = e.target.value;
      olvidarDatos();
      const id = abierto.id;
      guardarOverlay(id, { idLocke: abierto.idLocke })
        .then(() => {
          const enLista = (overlays || []).find((cada) => cada.id === id);
          if (enLista) enLista.idLocke = e.target.value;
          if (e.target.value) {
            iniciarDirectoOverlays();
            ponerAlDia(e.target.value);
          }
        })
        .catch((error) => console.error(error));
      repintar();
      return pintarPanel();
    }
    return undefined;
  });

  // El lienzo
  const enLienzo = (e) => e.target.closest(".ov-lienzo");
  vistaEditor.addEventListener("pointerdown", (e) => {
    if (enLienzo(e)) empezarArrastre(e);
  });
  vistaEditor.addEventListener("pointermove", moverArrastre);
  vistaEditor.addEventListener("pointerup", acabarArrastre);
  vistaEditor.addEventListener("pointercancel", acabarArrastre);

  // El teclado (sin estar escribiendo en un campo)
  document.addEventListener("keydown", (e) => {
    if (!abierto || vistaEditor.hidden || seccion.hidden || document.querySelector("dialog[open]")) return;
    const escribiendo = e.target.closest && e.target.closest("input, select, textarea, [contenteditable]");
    const control = e.ctrlKey || e.metaKey;
    if (control && e.key.toLowerCase() === "z" && !escribiendo) {
      e.preventDefault();
      return e.shiftKey ? rehacerCambio() : deshacer();
    }
    if (control && e.key.toLowerCase() === "y" && !escribiendo) {
      e.preventDefault();
      return rehacerCambio();
    }
    if (escribiendo) return undefined;
    const capa = capaElegida();
    if (!capa) return undefined;
    if (control && e.key.toLowerCase() === "d") {
      e.preventDefault();
      return accion("duplicar");
    }
    if (e.key === "Delete" || e.key === "Backspace") {
      e.preventDefault();
      return accion("borrar");
    }
    if (e.key === "Escape") return elegir("");
    const paso = e.shiftKey ? 10 : 1;
    const mover = { ArrowLeft: [-paso, 0], ArrowRight: [paso, 0], ArrowUp: [0, -paso], ArrowDown: [0, paso] }[e.key];
    if (mover) {
      e.preventDefault();
      cambiar(() => {
        capa.x += mover[0];
        capa.y += mover[1];
      });
    }
    return undefined;
  });

  window.addEventListener("resize", () => {
    if (abierto && !vistaEditor.hidden) ajustarLienzo();
  });
}

function activarLista() {
  vistaLista.addEventListener("click", async (e) => {
    if (e.target.closest(".ov-entrar")) return document.querySelector(".sesion-boton").click();
    if (e.target.closest(".ov-nuevo, .ov-hueco")) return abrirNuevo();
    const tarjeta = e.target.closest(".ov-tarjeta");
    if (!tarjeta) return undefined;
    const id = tarjeta.dataset.id;
    if (e.target.closest(".ov-obs")) return abrirObs(id);
    if (e.target.closest(".ov-borrar")) {
      const overlay = overlays.find((cada) => cada.id === id);
      if (!(await confirmar(t("¿Borrar «{nombre}»? El enlace de OBS dejará de funcionar.", { nombre: overlay ? overlay.nombre : "" }), { aceptar: t("Borrar") }))) return undefined;
      try {
        await borrarOverlay(id);
        overlays = overlays.filter((cada) => cada.id !== id);
        pintarLista();
      } catch (error) {
        console.error(error);
        avisar(t("No se ha podido borrar."));
      }
      return undefined;
    }
    return abrirEditor(id);
  });
}

function activarDialogos() {
  dialogoNuevo.addEventListener("click", (e) => {
    const boton = e.target.closest("[data-paso], [data-pantallas], [data-camara], [data-consola], [data-tamano], [data-diseno], [data-tema]");
    if (boton) {
      const d = boton.dataset;
      if (d.paso !== undefined) return irAPaso(Number(d.paso));
      recogerNuevo();
      // Otras pantallas: otras consolas para elegir
      if (d.pantallas !== undefined && Number(d.pantallas) !== nuevo.pantallas) {
        nuevo.pantallas = Number(d.pantallas);
        if (CONSOLAS[nuevo.consola].pantallas !== nuevo.pantallas) nuevo.consola = consolasDe(nuevo.pantallas)[0];
        pintarNuevo();
        return undefined;
      }
      if (d.consola !== undefined) nuevo.consola = d.consola;
      if (d.camara !== undefined) nuevo.camara = d.camara === "si";
      if (d.tamano !== undefined) nuevo.tamano = Number(d.tamano);
      if (d.diseno !== undefined) nuevo.diseno = Number(d.diseno);
      if (d.tema !== undefined) nuevo.tema = d.tema;
      for (const cada of dialogoNuevo.querySelectorAll(".ov-surco button, .ov-plantilla")) {
        const [clave] = Object.keys(cada.dataset);
        const elegido = { pantallas: nuevo.pantallas, camara: nuevo.camara ? "si" : "no", consola: nuevo.consola, tamano: nuevo.tamano, diseno: nuevo.diseno, tema: nuevo.tema, paso: nuevo.paso }[clave];
        cada.classList.toggle("elegido", String(elegido) === cada.dataset[clave]);
      }
      deslizarElegidos(dialogoNuevo, ".ov-surco");
      return undefined;
    }
    if (e.target.closest(".ov-nuevo-atras")) return irAPaso(nuevo.paso - 1);
    if (e.target.closest(".ov-nuevo-cancelar")) dialogoNuevo.close();
    return undefined;
  });
  // Al elegir locke, sus pantallas y su consola
  dialogoNuevo.addEventListener("change", (e) => {
    if (!e.target.closest(".ov-nuevo-locke")) return;
    recogerNuevo();
    const antes = `${nuevo.pantallas}-${nuevo.consola}`;
    consolaDelLocke();
    if (`${nuevo.pantallas}-${nuevo.consola}` !== antes) pintarNuevo();
  });
  dialogoNuevo.querySelector("form").addEventListener("submit", (e) => {
    e.preventDefault();
    if (nuevo.paso < PASOS.length - 1) irAPaso(nuevo.paso + 1);
    else crearDesdeDialogo();
  });

  dialogoObs.addEventListener("click", async (e) => {
    if (e.target.closest(".ov-obs-cerrar")) return dialogoObs.close();
    const copiar = e.target.closest(".ov-copiar");
    if (copiar) {
      const entrada = dialogoObs.querySelector(".ov-enlace input");
      try {
        await navigator.clipboard.writeText(entrada.value);
      } catch (error) {
        entrada.select();
        document.execCommand("copy");
      }
      copiar.innerHTML = `${icono("visto")} ${t("Copiado")}`;
    }
    return undefined;
  });
}

// ---------- Arranque ----------

export function iniciar() {
  seccion = document.querySelector("#vista-overlays");
  vistaLista = seccion.querySelector(".ov-lista");
  vistaEditor = seccion.querySelector(".ov-editor");
  dialogoNuevo = document.querySelector("#dialogo-overlay-nuevo");
  dialogoObs = document.querySelector("#dialogo-overlay-obs");
  activarLista();
  activarEditor();
  activarDialogos();
  alCambiarSesion(() => {
    overlays = null;
    if (abierto) cerrarEditor();
    else if (!seccion.hidden) pintarLista();
  });
  // Los nombres de los lockes de las tarjetas (y los datos de lo que se ve) llegan después
  alCambiarLockes(() => {
    olvidarDatos();
    if (seccion.hidden) return;
    if (abierto) repintar();
    else if (overlays) pintarLista();
  });
  alGuardarPartida(() => {
    olvidarDatos();
    if (abierto && !seccion.hidden) repintar();
  });
}

export function mostrar() {
  olvidarDatos();
  if (abierto) {
    ajustarLienzo();
    repintar();
  } else pintarLista();
}
