// ---------- Sección «Overlays»: tus overlays para los directos ----------
//
// Dos pantallas: tus overlays (hasta MAX_OVERLAYS, cada uno con su miniatura) y el editor de uno
// (./editor.js). Aquí, la lista y sus ventanas: hacer uno nuevo y ponerlo en OBS.
//
// Lo que se ve es el overlay con los datos de tu partida (si el locke la tiene vinculada) o con unos de
// ejemplo. El dibujo lo hace ./pintar.js, el mismo que la página de OBS.

import { icono } from "../comun/iconos.js";
import { escaparHTML } from "../comun/utilidades.js";
import { usuarioActual, alCambiarSesion, hayNube } from "../comun/nube.js";
import { deslizarElegidos, olvidarDeslizadores } from "../comun/deslizadores.js";
import { misLockes, lockePorId, alCambiarLockes, yaNoExiste } from "../comun/lockes.js";
import { confirmar, avisar } from "../comun/ventanas.js";
import { t, idioma } from "../comun/idioma.js";
import { alGuardarPartida } from "../partida/partidas.js";
import { crearPintor, prepararFuentes, esperarImagenes } from "./pintar.js";
import { TAMANOS, datosDeEjemplo } from "./capas.js";
import { CONSOLAS, consolaDeJuego, consolasDe, disenosPara, capasDeDiseno } from "./disenos.js";
import { TEMAS, GRUPOS_TEMA } from "./temas.js";
import { recordar, recordado, aTiempo } from "../comun/recordar.js";
import { misOverlays, crearOverlay, guardarOverlay, borrarOverlay, enlaceDe, iniciarDirectoOverlays, ponerAlDia, prepararTipos } from "./datos.js";
import { copia, datosParaVer } from "./estado.js";
import { miniatura, pintarEntero } from "./flotante.js";
import { abrirEditor, cerrarEditor, activarEditor, editando, datosNuevos, volverAVerse } from "./editor.js";

const MAX_OVERLAYS = 6;

let seccion = null;
let vistaLista = null;
let vistaEditor = null;
let dialogoNuevo = null;
let dialogoObs = null;

let overlays = null;     // la lista (null: sin pedir todavía)
let cargando = false;
let errorLista = "";

const lockesParaElegir = () => misLockes().filter((locke) => locke.estado !== "cerrado");
const overlayDe = (id) => (overlays || []).find((cada) => cada.id === id);

// Uno terminado no se puede elegir, pero el overlay que ya lo tenía lo sigue enseñando (y se dice que ha terminado)
function nombreDeLocke(id) {
  const locke = id && lockePorId(id);
  if (!locke) return "";
  const nombre = locke.nombre || t("Locke");
  return locke.estado === "cerrado" ? t("{nombre} (terminado)", { nombre }) : nombre;
}

// Los lockes para el overlay que se edita: los de ahora y, si es de uno terminado, también ese
function lockesDelEditor(idLocke) {
  const lista = lockesParaElegir().map((locke) => ({ id: locke.id, nombre: locke.nombre }));
  if (!idLocke || lista.some(({ id }) => id === idLocke) || !lockePorId(idLocke)) return lista;
  return [{ id: idLocke, nombre: nombreDeLocke(idLocke) }, ...lista];
}

// Los que eran de un locke que se ha borrado se quedan sin locke
function soltarLosBorrados() {
  for (const overlay of overlays || []) {
    if (!yaNoExiste(overlay.idLocke)) continue;
    Object.assign(overlay, { idLocke: "", datos: null });
    guardarOverlay(overlay.id, { idLocke: "" }).catch((error) => console.error("No se ha podido soltar un overlay de su locke", error));
  }
}

// ---------- La lista ----------

async function cargarLista() {
  if (cargando) return;
  cargando = true;
  errorLista = "";
  try {
    overlays = await misOverlays();
    soltarLosBorrados();
    if (overlays.some((overlay) => overlay.idLocke)) iniciarDirectoOverlays();
  } catch (error) {
    console.error(error);
    errorLista = error.message || t("No se han podido cargar tus overlays.");
    overlays = overlays || [];
  } finally {
    cargando = false;
  }
  if (!editando()) {
    // Al recargar con uno abierto en el editor: se vuelve a él (js/comun/recordar.js)
    const deAntes = recordado("overlays:abierto");
    if (deAntes && aTiempo() && overlayDe(deAntes)) editar(deAntes);
    else pintarLista();
  }
}


function pintarLista() {
  vistaEditor.hidden = true;
  vistaLista.hidden = false;
  if (!usuarioActual()) {
    // Sin sesión: un bloque con su insignia (css/layout.css) y el botón de entrar
    vistaLista.innerHTML = `
      <div class="ov-barra"><h2 class="seccion-titulo">${icono("capas")} ${t("Overlays")}</h2></div>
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
  const boton = (clase, dibujo, titulo) => `<button class="${clase} ov-insignia" title="${titulo}" aria-label="${titulo}">${icono(dibujo)}</button>`;
  vistaLista.innerHTML = `
    <div class="ov-barra">
      <h2 class="seccion-titulo">${icono("capas")} ${t("Overlays")}</h2>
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
              <small>${overlay.ancho} × ${overlay.alto}${overlay.idLocke ? (nombreDeLocke(overlay.idLocke) ? ` · ${escaparHTML(nombreDeLocke(overlay.idLocke))}` : "") : ` · ${t("Sin locke")}`}</small>
            </span>
            ${boton("ov-obs", "directo", t("Poner en OBS"))}
            ${lleno ? "" : boton("ov-duplicar", "copiar", t("Duplicar"))}
            ${boton("ov-borrar", "papelera", t("Borrar"))}
          </div>
        </article>`).join("")}
      ${Array.from({ length: Math.max(0, MAX_OVERLAYS - overlays.length) }, () => `<button class="ov-hueco" aria-label="${t("Nuevo overlay")}">${icono("mas")}</button>`).join("")}
    </div>`;
  // Las miniaturas, con el mismo dibujo que el directo
  for (const tarjeta of vistaLista.querySelectorAll(".ov-tarjeta")) {
    const overlay = overlayDe(tarjeta.dataset.id);
    prepararFuentes(overlay).then(() => {
      const canvas = tarjeta.querySelector("canvas");
      if (!canvas.isConnected) return;
      const pintor = crearPintor(canvas, { muestras: true, sinAvisos: true });
      pintor.pintar({ ...overlay, idioma }, overlay.datos && (overlay.datos.equipo || []).length ? overlay.datos : datosParaVer(overlay));
      esperarImagenes().then(() => pintor.soltar());
    });
  }
}

async function duplicarOverlay(id) {
  const overlay = overlayDe(id);
  if (!overlay || overlays.length >= MAX_OVERLAYS) return;
  try {
    const otro = await crearOverlay({
      nombre: `${overlay.nombre || t("Overlay")} (${t("copia")})`.slice(0, 80), ancho: overlay.ancho, alto: overlay.alto, idLocke: overlay.idLocke || "", capas: copia(overlay.capas || [])
    });
    overlays = [otro, ...overlays];
    if (otro.idLocke) ponerAlDia(otro.idLocke);
    pintarLista();
  } catch (error) {
    console.error(error);
    avisar(error.message || t("No se ha podido crear."));
  }
}

// ---------- Nuevo overlay ----------
//
// Tres pasos, con su pestaña cada uno (se puede volver a cualquiera): 1, el nombre, el locke, la consola (la
// forma de los huecos: sale sola con el juego del locke), si lleva cámara y el tamaño; 2, el diseño
// (./disenos.js: los que hay para eso); 3, el tema (./temas.js).

const PASOS = ["Datos", "Diseño", "Tema"];
let nuevo = null;

const tamanoNuevo = () => TAMANOS[nuevo.tamano] || TAMANOS[0];
const esVertical = () => tamanoNuevo().alto > tamanoNuevo().ancho;
const disenosDeNuevo = () => disenosPara({ consola: nuevo.consola, camara: nuevo.camara, vertical: esVertical() });
const capasDeNuevo = (diseno = nuevo.diseno, tema = nuevo.tema) => {
  const lista = disenosDeNuevo();
  return capasDeDiseno(lista.find(({ id }) => id === diseno) || lista[0], { ...tamanoNuevo(), tema });
};

// Con el juego del locke elegido, su consola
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
  const datos = datosParaVer({ idLocke: nuevo.idLocke });
  for (const boton of dialogoNuevo.querySelectorAll("[data-diseno], [data-tema]")) {
    const { diseno, tema } = boton.dataset;
    const capas = diseno === undefined ? capasDeNuevo(nuevo.diseno, tema) : capasDeNuevo(diseno);
    miniatura(boton.querySelector("canvas"), (ctx, w, h) => pintarEntero(ctx, w, h, { ...tamanoNuevo(), capas }, datos.equipo.length ? datos : datosDeEjemplo()));
  }
}

function pintarNuevo() {
  const cuerpo = dialogoNuevo.querySelector(".ov-nuevo-cuerpo");
  const etapas = surco("paso", PASOS.map((nombre, i) => [i, `${i + 1} · ${escaparHTML(t(nombre))}`]), nuevo.paso, "ov-etapas");
  const plantilla = (dato, id, nombre, elegido) => `
    <button type="button" class="ov-plantilla ${elegido ? "elegido" : ""}" data-${dato}="${id}">
      <canvas width="${esVertical() ? 270 : 480}" height="${esVertical() ? 480 : 270}" data-letra="1"></canvas>
      <span>${escaparHTML(t(nombre))}</span>
    </button>`;
  let pagina = "";
  if (nuevo.paso === 0) {
    const lockes = lockesParaElegir();
    pagina = `
      <div class="ov-nuevo-fila">
        <label>${t("Nombre")}
          <input type="text" class="ov-nuevo-nombre" maxlength="80" value="${escaparHTML(nuevo.nombre)}">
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
      <span class="etiqueta-campo">${t("Consola")}</span>
      ${surco("consola", consolasDe(nuevo.pantallas).map((id) => [id, escaparHTML(t(CONSOLAS[id].nombre))]), nuevo.consola)}
      <span class="etiqueta-campo">${t("Tamaño")}</span>
      ${surco("tamano", TAMANOS.map((tamano, i) => [i, `${tamano.ancho} × ${tamano.alto}${tamano.alto > tamano.ancho ? ` (${t("vertical")})` : ""}`]), nuevo.tamano)}`;
  } else if (nuevo.paso === 1) {
    pagina = `<div class="ov-plantillas ov-disenos ${esVertical() ? "verticales" : ""}">${disenosDeNuevo().map(({ id, nombre }) => plantilla("diseno", id, nombre, nuevo.diseno === id)).join("")}</div>`;
  } else {
    pagina = Object.entries(GRUPOS_TEMA).map(([grupo, nombre]) => `
      <span class="etiqueta-campo">${escaparHTML(t(nombre))}</span>
      <div class="ov-plantillas ov-temas ${esVertical() ? "verticales" : ""}">${Object.entries(TEMAS).filter(([, tema]) => tema.grupo === grupo).map(([id, tema]) => plantilla("tema", id, tema.nombre, nuevo.tema === id)).join("")}</div>`).join("");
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
  nuevo = { paso: 0, nombre: t("Mi overlay"), idLocke: lockes.length === 1 ? lockes[0].id : "", pantallas: 1, consola: "gba", camara: true, tamano: 0, diseno: "abajo", tema: "basico" };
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
  // Con otra consola u otro tamaño, el diseño de antes puede no estar
  const lista = disenosDeNuevo();
  if (!lista.some(({ id }) => id === nuevo.diseno)) nuevo.diseno = lista[0].id;
  pintarNuevo();
  const desliza = dialogoNuevo.querySelector(".ventana-desliza");
  if (desliza) desliza.scrollTop = 0;
}

async function crearDesdeDialogo() {
  recogerNuevo();
  const boton = dialogoNuevo.querySelector(".ov-nuevo-ok");
  boton.disabled = true;
  try {
    const overlay = await crearOverlay({ nombre: (nuevo.nombre || "").trim().slice(0, 80) || t("Mi overlay"), ...tamanoNuevo(), idLocke: nuevo.idLocke, capas: capasDeNuevo() });
    overlays = [overlay, ...(overlays || [])];
    if (overlay.idLocke) {
      iniciarDirectoOverlays();
      ponerAlDia(overlay.idLocke);
    }
    dialogoNuevo.close();
    editar(overlay.id);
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
  const overlay = overlayDe(id);
  dialogoObs.querySelector(".ov-obs-cuerpo").innerHTML = `
    <div class="ov-enlace">
      <input type="text" readonly value="${escaparHTML(enlace)}">
      <button class="ov-copiar boton-seccion">${icono("copiar")} ${t("Copiar")}</button>
    </div>
    <ol class="ov-pasos">
      <li>${t("En OBS, añade una fuente «Navegador» y pega el enlace en «URL».")}</li>
      <li>${t("Pon de ancho {ancho} y de alto {alto}.", { ancho: overlay ? overlay.ancho : 1920, alto: overlay ? overlay.alto : 1080 })}</li>
      <li>${t("Ponla encima del juego y de la cámara: sus huecos son transparentes y se ve lo que haya detrás.")}</li>
      <li>${t("Lo que cambies aquí se ve en OBS nada más guardarse, sin tocar nada.")}</li>
      <li>${t("Deja esta web abierta con la partida vinculada al locke: cada vez que guardes en el juego, el overlay se pone al día.")}</li>
    </ol>`;
  dialogoObs.showModal();
}

// ---------- Editar uno ----------

function editar(id) {
  const overlay = overlayDe(id);
  if (!overlay) return;
  recordar("overlays:abierto", id);
  vistaLista.hidden = true;
  vistaEditor.hidden = false;
  abrirEditor(vistaEditor, overlay, {
    volver: dejarDeEditar,
    obs: abrirObs,
    lockes: lockesDelEditor,
    // La lista se queda con lo último guardado
    alGuardado: (cual, cambios) => Object.assign(overlayDe(cual) || {}, copia(cambios)),
    alElegirLocke(cual, idLocke) {
      guardarOverlay(cual, { idLocke })
        .then(() => {
          Object.assign(overlayDe(cual) || {}, { idLocke, datos: null });
          if (!idLocke) return;
          if (editando()) datosNuevos(); // con los tipos de los Pokémon, que han llegado al guardar
          iniciarDirectoOverlays();
          ponerAlDia(idLocke);
        })
        .catch((error) => console.error(error));
    }
  });
  if (overlay.idLocke) prepararTipos().then((recien) => recien && editando() && datosNuevos());
  import("../comun/tutorial.js").then((tutorial) => tutorial.alAbrir("overlays-editor")).catch(() => {});
}

function dejarDeEditar() {
  cerrarEditor();
  recordar("overlays:abierto", null);
  pintarLista();
}

// ---------- Eventos ----------

function activarLista() {
  vistaLista.addEventListener("click", async (e) => {
    if (e.target.closest(".ov-entrar")) return document.querySelector(".sesion-boton").click();
    if (e.target.closest(".ov-nuevo, .ov-hueco")) return abrirNuevo();
    const tarjeta = e.target.closest(".ov-tarjeta");
    if (!tarjeta) return undefined;
    const { id } = tarjeta.dataset;
    if (e.target.closest(".ov-obs")) return abrirObs(id);
    if (e.target.closest(".ov-duplicar")) return duplicarOverlay(id);
    if (e.target.closest(".ov-borrar")) {
      const overlay = overlayDe(id);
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
    return editar(id);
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
      if (d.diseno !== undefined) nuevo.diseno = d.diseno;
      if (d.tema !== undefined) nuevo.tema = d.tema;
      for (const cada of dialogoNuevo.querySelectorAll(".ov-surco button, .ov-plantilla")) {
        const [clave] = Object.keys(cada.dataset);
        const elegido = { ...nuevo, camara: nuevo.camara ? "si" : "no" }[clave];
        cada.classList.toggle("elegido", String(elegido) === cada.dataset[clave]);
      }
      deslizarElegidos(dialogoNuevo, ".ov-surco");
      return undefined;
    }
    if (e.target.closest(".ov-nuevo-atras")) return irAPaso(nuevo.paso - 1);
    if (e.target.closest(".ov-nuevo-cancelar")) dialogoNuevo.close();
    return undefined;
  });
  // Con doble clic en un diseño o en un tema, se sigue
  dialogoNuevo.addEventListener("dblclick", (e) => {
    if (e.target.closest(".ov-plantilla")) dialogoNuevo.querySelector(".ov-nuevo-ok").click();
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
  activarEditor(vistaEditor);
  activarDialogos();
  let uid = (usuarioActual() || {}).uid;
  alCambiarSesion(() => {
    const ahora = (usuarioActual() || {}).uid;
    if (ahora === uid && overlays) return;
    uid = ahora;
    overlays = null;
    if (editando()) dejarDeEditar();
    else if (!seccion.hidden) pintarLista();
  });
  // Los nombres de los lockes de las tarjetas (y los datos de lo que se ve) llegan después
  alCambiarLockes(() => {
    soltarLosBorrados();
    if (seccion.hidden) return;
    if (editando()) datosNuevos();
    else if (overlays) pintarLista();
  });
  alGuardarPartida(() => {
    if (editando() && !seccion.hidden) datosNuevos();
  });
}

export function mostrar() {
  if (editando()) volverAVerse();
  else pintarLista();
}
