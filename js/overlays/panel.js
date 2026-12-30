// ---------- Editor de overlays: el panel de la izquierda ----------
//
// Cinco pestañas:
//   Añadir     lo de tu locke (con todas sus maneras de verse), sus datos sueltos, textos, formas, imágenes
//              y huecos. Un clic lo pone en el centro; arrastrado, donde se suelte
//   Opciones   lo de la capa elegida (o lo que tengan en común varias); sin ninguna, el lienzo. Son siempre
//              las mismas opciones: lo que cambia es a qué van. Arriba se elige si a todo el equipo o solo a
//              uno (./piezas.js) y, en los efectos, si a todo, a la caja, a la imagen o a la letra
//   Animaciones  los avisos que saltan en el directo: reproducirlos, cuándo salen y cómo (./animaciones.js)
//   Temas      el overlay con cada tema; un clic lo viste entero (o solo lo elegido)
//   Diseños    cómo se reparte la pantalla
//
// Se vuelve a hacer solo cuando cambia QUÉ hay que enseñar; si no, se ponen los valores en su sitio: así no
// se pierde el foco ni el deslizador que se está moviendo.

import {
  abierto, elegidas, conEjemplo, alCambiar, capasElegidas, capaElegida, enVivo, apuntar, cambiar, datosActuales, verEjemplo, temaDelOverlay, redondo,
  lasPiezas, piezaElegida, elegirPieza, elegir
} from "./estado.js";
import { TIPOS, GRUPOS_CAPA, TAMANOS, NOMBRES_OPCION, S_EFECTOS, S_AJUSTES, capaNueva, cambiosDe, tituloDeCampo, seccionesDePieza, seccionesDeCapa } from "./capas.js";
import { partesDe, conLoSuyo, comoSeVe, escribirEn, esEfecto, esSuya, llevaAlgoSuyo, hayEfectos } from "./piezas.js";
import { TEMAS, GRUPOS_TEMA, aplicarTema, vestir, variar } from "./temas.js";
import { CONSOLAS, consolaDeJuego, disenosPara, capasDeDiseno, escalarCapas } from "./disenos.js";
import { DE_SU_TIPO } from "./acabados.js";
import { esNada } from "./colores.js";
import { CAMPOS, valorDeCampo, dibujarPieza, pintarOverlay } from "./pintar.js";
import { LETREROS, capasDeLetrero } from "./letreros.js";
import { FORMAS } from "./formas.js";
import { anadir, anadirLetrero, ponerVariante, ponerTema, ponerDiseno, comoLosDemas, paraTodos, ocultarPieza } from "./operaciones.js";
import { campoHTML, refrescarCampo, pintarCampo, activarCampos, gruposDeFormas, interruptor } from "./campos.js";
import { miniatura, pintarCapaSola, pintarEntero, abrirGaleria } from "./flotante.js";
import { empezarEncuadre, sePuedeEncuadrar, cogerColor, ajustesVista, cambiarVista, piezasEn, probarAvisos } from "./lienzo.js";
import { meterArchivo } from "./subir.js";
import { htmlAnimaciones, dibujarAnimaciones, firmaAnimaciones, accionesAnimaciones, elegirAnimacion, escribirAnimacion } from "./animaciones.js";
import { lockePorId } from "../comun/lockes.js";
import { icono } from "../comun/iconos.js";
import { escaparHTML } from "../comun/utilidades.js";
import { idioma, t } from "../comun/idioma.js";

const PESTANAS = [["anadir", "Añadir", "mas"], ["opciones", "Opciones", "ajustes"], ["animaciones", "Animaciones", "reanudar"], ["temas", "overlay|Temas", "paleta"], ["disenos", "Diseños", "plantilla"]];
const CLAVE_SECCIONES = "nuzthelocke-overlays-secciones";

let raiz = null;
let cuerpo = null;
let acciones = {};
let pestana = "anadir";
let firmaPuesta = "";
let visibles = [];          // los campos que se ven, en orden
let secciones = { contenido: true, foto: true, caja: true, marco: true, medidas: true, detras: true, numero: true, letra: false, ...leer(CLAVE_SECCIONES) };
let parte = "";              // a qué van los efectos y los ajustes de imagen: "" (todo), caja, imagen o letra
const desplegados = new Set(); // los tipos de «Añadir» con todas sus maneras a la vista
const deTemas = { formas: true, soloElegidas: false };
const deDisenos = { consola: "", camara: true, conservar: true };
let proporcion = false;

function leer(clave) {
  try {
    return JSON.parse(localStorage.getItem(clave)) || {};
  } catch (error) {
    return {};
  }
}

// ---------- Lo que se arrastra al lienzo ----------

let arrastrado = null; // { tipo, variante, cambios }
export const loArrastrado = () => arrastrado;

const queAnade = (boton) => {
  const { tipo, variante, cambios, letrero } = boton.dataset;
  if (letrero !== undefined) return { letrero: LETREROS[letrero] };
  return { tipo, variante: variante === undefined ? null : TIPOS[tipo].variantes[variante], cambios: cambios ? JSON.parse(cambios) : {} };
};
export function ponerAnadido({ tipo, variante, cambios, letrero }, en = null) {
  if (letrero) return anadirLetrero(letrero, en);
  return anadir(tipo, { variante, cambios, en });
}

// ---------- Añadir ----------

const VISTAS = 3;

function piezaNueva(tipo, variante = null) {
  const capa = vestir({ ...capaNueva(tipo, 0, 0), id: "muestra" }, temaDelOverlay());
  return variante ? variar(capa, cambiosDe(variante, capa)) : capa;
}

function htmlAnadir() {
  const datos = datosActuales();
  const tipos = (grupo) => Object.entries(TIPOS).filter(([, definicion]) => definicion.grupo === grupo && !definicion.soloPincel && !definicion.alSeparar);
  const conVariantes = ([tipo, definicion]) => {
    const { variantes = [{ nombre: definicion.nombre }] } = definicion;
    const todas = desplegados.has(tipo);
    return `
      <div class="ov-tipo">
        <h6>${icono(definicion.icono)} <span>${escaparHTML(t(definicion.nombre))}</span>
          ${variantes.length > VISTAS ? `<button type="button" class="ov-mas-maneras" data-desplegar="${tipo}">${todas ? t("Ver menos") : t("Ver las {n}", { n: variantes.length })}</button>` : ""}</h6>
        <div class="ov-minis">
          ${variantes.slice(0, todas ? variantes.length : VISTAS).map((variante, i) => `
            <button type="button" class="ov-mini" draggable="true" data-tipo="${tipo}" ${definicion.variantes ? `data-variante="${i}"` : ""} title="${escaparHTML(t(variante.nombre))}">
              <canvas width="168" height="112"></canvas><span>${escaparHTML(t(variante.nombre))}</span>
            </button>`).join("")}
        </div>
      </div>`;
  };
  const ficha = (tipo, cambios, dentro, titulo) => `<button type="button" class="ov-ficha-dato" draggable="true" data-tipo="${tipo}" data-cambios='${escaparHTML(JSON.stringify(cambios))}' title="${escaparHTML(titulo)}">${dentro}</button>`;
  return `
    ${abierto.idLocke ? "" : `<button type="button" class="ov-conectar" data-hacer="conectar">${icono("enlace")} <span>${t("Conecta uno de tus lockes: el equipo, las vidas, las medallas y los caídos se ponen solos.")}</span></button>`}
    <h5>${escaparHTML(t(GRUPOS_CAPA.locke))}</h5>
    ${tipos("locke").map(conVariantes).join("")}
    <div class="ov-tipo">
      <h6>${icono("piezas")} <span>${t("Datos sueltos")}</span></h6>
      <div class="ov-fichas-datos">
        ${CAMPOS.map((campo) => ficha("dato", { campo, titulo: tituloDeCampo(campo) }, `<b class="${String(valorDeCampo(campo, datos)).length > 6 ? "largo" : ""}">${escaparHTML(String(valorDeCampo(campo, datos) || "–").replace(/^Pokémon /, ""))}</b><small>${escaparHTML(tituloDeCampo(campo))}</small>`, tituloDeCampo(campo))).join("")}
      </div>
    </div>
    <h5>${escaparHTML(t(GRUPOS_CAPA.dibujo))}</h5>
    <div class="ov-tipo">
      <h6>${icono("imagen")} <span>${t("Imágenes")}</span></h6>
      <div class="ov-dos">
        <button type="button" class="boton-gris" data-hacer="subir">${icono("subir")} ${t("overlay|Subir")}</button>
        <button type="button" class="boton-gris" data-hacer="biblioteca">${icono("pokedex")} ${t("Biblioteca")}</button>
      </div>
      <input type="file" class="ov-subir-nueva" accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml" multiple hidden>
    </div>
    ${tipos("dibujo").filter(([tipo]) => tipo === "texto").map(conVariantes).join("")}
    <div class="ov-tipo">
      <h6>${icono("formas")} <span>${t("Formas geométricas")}</span> <button type="button" class="ov-mas-maneras" data-hacer="formas">${t("Todas las formas")}</button></h6>
      <div class="ov-formas ov-formas-anadir">
        ${FORMAS_ANADIR.map((id) => ({ id, nombre: FORMAS[id].nombre })).map(({ id, nombre }) => `<button type="button" draggable="true" data-tipo="forma" data-cambios='${JSON.stringify({ silueta: id })}' title="${escaparHTML(t(nombre))}" aria-label="${escaparHTML(t(nombre))}"><canvas width="60" height="48" data-forma="${id}"></canvas></button>`).join("")}
      </div>
    </div>
    <div class="ov-tipo">
      <h6>${icono("capas")} <span>${t("Letreros por capas")}</span> <button type="button" class="ov-mas-maneras" data-desplegar="letreros">${desplegados.has("letreros") ? t("Ver menos") : t("Ver las {n}", { n: LETREROS.length })}</button></h6>
      <div class="ov-minis">
        ${LETREROS.slice(0, desplegados.has("letreros") ? LETREROS.length : VISTAS).map(({ nombre }, i) => `<button type="button" class="ov-mini" draggable="true" data-letrero="${i}" title="${escaparHTML(t(nombre))}"><canvas width="168" height="112"></canvas><span>${escaparHTML(t(nombre))}</span></button>`).join("")}
      </div>
      <p class="ov-pista">${t("Cada trozo es una capa: muévelo, cámbiale el color o la forma, o pon más encima.")}</p>
    </div>
    <h5>${escaparHTML(t(GRUPOS_CAPA.hueco))}</h5>
    <div class="ov-minis">
      ${[...tipos("hueco"), ["fondo", TIPOS.fondo]].map(([tipo, definicion]) => `
        <button type="button" class="ov-mini" draggable="true" data-tipo="${tipo}" title="${escaparHTML(t(definicion.nombre))}"><canvas width="168" height="112"></canvas><span>${escaparHTML(t(definicion.nombre))}</span></button>`).join("")}
    </div>`;
}
const FORMAS_ANADIR = [
  "rectangulo", "tarjeta", "circulo", "triangulo", "linea", "rombo", "hexagono", "estrella", "flechaFina", "aro", "trapecio", "inclinada", "semicirculo", "marcoFino", "cinta", "escudo", "estallido", "corazon", "rayo", "pokeball"
];

function pintarAnadir() {
  cuerpo.innerHTML = htmlAnadir();
  for (const boton of cuerpo.querySelectorAll(".ov-mini")) {
    const { tipo, variante, letrero } = queAnade(boton);
    if (letrero) {
      miniatura(boton.querySelector("canvas"), (ctx, w, h) => pintarLetrero(ctx, w, h, letrero));
      continue;
    }
    miniatura(boton.querySelector("canvas"), (ctx, w, h) => pintarCapaSola(ctx, w, h, piezaNueva(tipo, variante), datosActuales()));
  }
  const formas = Object.fromEntries(gruposDeFormas().flatMap(({ opciones }) => opciones).map((opcion) => [opcion.id, opcion.pintar]));
  for (const canvas of cuerpo.querySelectorAll("[data-forma]")) miniatura(canvas, formas[canvas.dataset.forma]);
}

function pintarLetrero(ctx, w, h, letrero) {
  const e = Math.min((w * 0.92) / letrero.an, (h * 0.92) / letrero.al);
  const [ancho, alto] = [w / e, h / e];
  pintarOverlay(ctx, { ancho, alto, idioma, capas: capasDeLetrero(letrero, temaDelOverlay(), { x: ancho / 2, y: alto / 2 }) }, datosActuales(), { muestras: true });
}

// ---------- Opciones ----------

// Lo elegido tal como se ve: la capa o, si se ha bajado a una de sus piezas, esa con lo suyo
const comoEsta = (capa, pieza = piezaElegida()) => comoSeVe(capa, pieza ? pieza.propio || {} : null, parte);

// En qué partes se puede separar lo elegido, para los efectos (de varias capas, las que tengan todas)
function lasPartes(capas = capasElegidas(), pieza = piezaElegida()) {
  const listas = capas.map((capa) => partesDe(pieza ? conLoSuyo(capa, pieza.propio) : capa));
  return listas.length ? listas[0].filter(([id]) => listas.every((lista) => lista.some(([otra]) => otra === id))) : [];
}

// Las secciones de lo elegido: [id, título, campos]. De varias capas, lo que tengan todas
function seccionesDe(capas) {
  const pieza = piezaElegida();
  const deUna = (capa) => [...(pieza ? seccionesDePieza(capa.tipo) : seccionesDeCapa(capa)).filter(([, , , cuando]) => !cuando || cuando(comoEsta(capa, pieza))), S_AJUSTES, S_EFECTOS];
  const [capa, ...otras] = capas;
  const primera = comoEsta(capa, pieza);
  const enTodas = (campo) => otras.every((otra) => deUna(otra).some(([, , campos]) => campos.some((otro) => otro[0] === campo[0] && otro[1] === campo[1])));
  return deUna(capa)
    .map(([id, titulo, campos]) => [id, titulo, campos.filter((campo) => (!campo[3] || campo[3](primera)) && (!otras.length || (enTodas(campo) && campo[1] !== "encuadrar")))])
    .filter(([, , campos]) => campos.length);
}

const seccionHTML = (id, titulo, dentro) => `
  <section class="ov-seccion ${secciones[id] ? "abierta" : ""}" data-seccion="${id}">
    <button type="button" class="ov-seccion-cabeza" aria-expanded="${Boolean(secciones[id])}"><span>${escaparHTML(titulo)}</span>${icono("abajo")}</button>
    ${secciones[id] ? `<div class="ov-seccion-cuerpo">${dentro}</div>` : ""}
  </section>`;

const MEDIDAS = [["x", "X"], ["y", "Y"], ["an", "↔"], ["al", "↕"], ["giro", "∠"]];
const NOMBRES_MEDIDA = { x: "Desde la izquierda", y: "Desde arriba", an: "Ancho", al: "Alto", giro: "overlay|Girar" };
const medidasHTML = (capa) => `
  <div class="ov-medidas">
    ${MEDIDAS.map(([prop, letra]) => `<label title="${escaparHTML(t(NOMBRES_MEDIDA[prop]))}"><b>${letra}</b><input type="number" step="1" data-medida="${prop}" value="${redondo(capa[prop])}" aria-label="${escaparHTML(t(NOMBRES_MEDIDA[prop]))}"></label>`).join("")}
    <button type="button" class="ov-proporcion ${proporcion ? "elegido" : ""}" data-hacer="proporcion" title="${t("Mantener la proporción")}" aria-label="${t("Mantener la proporción")}">${icono("enlace")}</button>
  </div>`;

// ---- A quién: a todos o solo a uno ----

const nombreDePieza = ({ nombre, indice }) => nombre || t("Medalla {n}", { n: indice + 1 });

function piezasHTML(piezas, elegida) {
  if (piezas.length < 2) return "";
  return `
    <div class="ov-piezas ${piezas.length > 9 ? "muchas" : ""}" role="group" aria-label="${t("A quién se le pone")}">
      <button type="button" class="ov-pieza-todos" data-pieza="">${t("overlay|Todos")}</button>
      ${piezas.map((pieza) => `<button type="button" data-pieza="${escaparHTML(pieza.clave)}" title="${escaparHTML(nombreDePieza(pieza))}" aria-label="${escaparHTML(nombreDePieza(pieza))}"><canvas width="72" height="72" data-letra="1"></canvas></button>`).join("")}
    </div>
    ${elegida ? `
      <div class="ov-solo">
        <b>${escaparHTML(t("Solo {nombre}", { nombre: nombreDePieza(elegida) }))}</b>
        <button type="button" class="ov-boton-icono" data-hacer="ojo-pieza"></button>
        <button type="button" class="boton-gris" data-hacer="como-los-demas">${t("Como los demás")}</button>
        <button type="button" class="boton-gris" data-hacer="para-todos">${t("Poner a todos")}</button>
      </div>` : `<p class="ov-pista">${t("Lo que toques va a todos. Elige uno, aquí o con otro clic en el lienzo, para cambiar solo ese.")}</p>`}`;
}

function refrescarPiezas(soloNumeros = false) {
  const tira = cuerpo.querySelector(".ov-piezas");
  if (!tira) return;
  const capa = capaElegida();
  const elegida = piezaElegida();
  const piezas = lasPiezas();
  tira.firstElementChild.classList.toggle("elegido", !elegida);
  piezas.forEach((pieza, i) => {
    const boton = tira.children[i + 1];
    if (!boton) return;
    boton.classList.toggle("elegido", Boolean(elegida) && elegida.clave === pieza.clave);
    boton.classList.toggle("con-suyo", llevaAlgoSuyo(pieza.propio));
    boton.classList.toggle("oculta", Boolean(pieza.propio && pieza.propio.oculta));
    if (!soloNumeros) miniatura(boton.querySelector("canvas"), (ctx, w, h) => dibujarPieza(ctx, w, h, capa, pieza));
  });
  if (!elegida) return;
  const suyo = llevaAlgoSuyo(elegida.propio);
  for (const que of ["como-los-demas", "para-todos"]) cuerpo.querySelector(`[data-hacer="${que}"]`).disabled = !suyo;
  const oculta = Boolean(elegida.propio && elegida.propio.oculta);
  const ojo = cuerpo.querySelector('[data-hacer="ojo-pieza"]');
  if (ojo.dataset.oculta !== String(oculta)) {
    ojo.dataset.oculta = String(oculta);
    ojo.innerHTML = icono(oculta ? "ojoTachado" : "ojo");
    ojo.title = oculta ? t("Enseñar") : t("Ocultar");
    ojo.setAttribute("aria-label", ojo.title);
  }
  for (const { campo, el } of visibles) el.classList.toggle("con-suyo", esSuya(elegida.propio, campo[0], parte) || (campo[1] === "botones" && Object.keys(campo[2]).some((prop) => esSuya(elegida.propio, prop))));
}

// ---- A qué parte: arriba de los efectos y de los ajustes de imagen ----

const partesHTML = (partes) => (partes.length ? `
  <div class="ov-partes" role="group" aria-label="${t("A qué parte")}">
    ${[["", "Todo"], ...partes].map(([id, nombre]) => `<button type="button" data-parte="${id}">${escaparHTML(t(nombre))}</button>`).join("")}
  </div>` : "");

function refrescarPartes() {
  const capa = capasElegidas()[0];
  const pieza = piezaElegida();
  for (const boton of cuerpo.querySelectorAll("[data-parte]")) {
    boton.classList.toggle("elegido", boton.dataset.parte === parte);
    boton.classList.toggle("con-efectos", hayEfectos(capa, pieza ? pieza.propio || {} : null, boton.dataset.parte));
  }
}

// Las maneras de enseñarlo: se guardan sus dibujitos entre cambio y cambio, para que no parpadeen. De un solo
// Pokémon del equipo, las de «Un Pokémon del equipo»
let maneras = { clave: "", el: null };
const variantesDe = (capa) => {
  if (capa.trozo || capa.solo !== undefined) return null; // (ya es solo un cacho de lo que era)
  return !piezaElegida() ? TIPOS[capa.tipo].variantes : capa.tipo === "equipo" ? TIPOS.pokemon.variantes : null;
};
const claveDeManeras = (capa) => `${capa.id}|${capa.tipo}|${(piezaElegida() || { clave: "" }).clave}`;
function comoMuestra(capa) {
  const pieza = piezaElegida();
  if (!pieza) return capa;
  const { celda } = piezasEn(capa.id).find((una) => una.clave === pieza.clave) || { celda: { w: 240, h: 260 } };
  return { ...comoSeVe(capa, pieza.propio || {}), propios: null, tipo: "pokemon", posicion: pieza.indice, disposicion: "rejilla", an: celda.w, al: celda.h };
}
function manerasDe(capa) {
  const variantes = variantesDe(capa);
  if (!variantes) return null;
  const clave = claveDeManeras(capa);
  if (maneras.clave !== clave) {
    const el = document.createElement("div");
    el.className = "ov-minis ov-maneras";
    el.innerHTML = variantes.map((variante, i) => `<button type="button" class="ov-mini" data-manera="${i}" title="${escaparHTML(t(variante.nombre))}"><canvas width="168" height="112"></canvas><span>${escaparHTML(t(variante.nombre))}</span></button>`).join("");
    maneras = { clave, el };
    pintarManeras();
  } else pintarManerasLuego();
  return maneras.el;
}
function pintarManeras() {
  const capa = capaElegida();
  if (!capa || !maneras.el || maneras.clave !== claveDeManeras(capa)) return;
  const variantes = variantesDe(capa);
  const muestra = comoMuestra(capa);
  for (const boton of maneras.el.children) {
    const variante = variantes[boton.dataset.manera];
    const cambios = cambiosDe(variante, capa);
    boton.classList.toggle("elegido", Object.entries(cambios).every(([prop, valor]) => (muestra[prop] ?? "") === valor || (!muestra[prop] && !valor)));
    miniatura(boton.querySelector("canvas"), (ctx, w, h) => pintarCapaSola(ctx, w, h, { ...variar(muestra, cambios), id: "muestra", oculta: false }, datosActuales()));
  }
}
let esperaManeras = null;
function pintarManerasLuego() {
  clearTimeout(esperaManeras);
  esperaManeras = setTimeout(pintarManeras, 350);
}

function pintarOpciones() {
  const capas = capasElegidas();
  if (!capas.length) return pintarLienzoOpciones();
  const [capa] = capas;
  const nombres = NOMBRES_OPCION();
  const lista = seccionesDe(capas);
  const definicion = TIPOS[capa.tipo];
  const conManeras = capas.length === 1 && variantesDe(capa);
  const pieza = piezaElegida();
  const vista = comoEsta(capa, pieza);
  const partes = partesHTML(lasPartes(capas, pieza));
  cuerpo.innerHTML = `
    <h4>${icono(capas.length === 1 ? definicion.icono : "capas")} ${capas.length === 1 ? escaparHTML(t(definicion.nombre)) : t("{n} capas", { n: capas.length })}</h4>
    ${piezasHTML(lasPiezas(), pieza)}
    ${conManeras ? seccionHTML("maneras", t("Maneras de enseñarlo"), "") : ""}
    ${capas.length === 1 && !pieza ? seccionHTML("medidas", t("Sitio y tamaño"), medidasHTML(capa)) : ""}
    ${lista.map(([id, titulo, campos]) => seccionHTML(id, t(titulo), (["efectos", "ajustes"].includes(id) ? partes : "") + campos.map((campo) => campoHTML(campo, vista, nombres, Boolean(pieza))).join(""))).join("")}`;
  if (conManeras && secciones.maneras) cuerpo.querySelector('[data-seccion="maneras"] .ov-seccion-cuerpo').append(manerasDe(capa));
  visibles = [];
  for (const [id, , campos] of lista) {
    if (!secciones[id]) continue;
    const els = cuerpo.querySelectorAll(`[data-seccion="${id}"] .ov-campo`);
    campos.forEach((campo, i) => {
      visibles.push({ campo, el: els[i] });
      pintarCampo(els[i], campo, vista);
    });
  }
  refrescarPiezas();
  refrescarPartes();
  return undefined;
}

// Sin nada elegido: el lienzo
function pintarLienzoOpciones() {
  visibles = [];
  const { ancho, alto } = abierto;
  const deSerie = TAMANOS.findIndex((tamano) => tamano.ancho === ancho && tamano.alto === alto);
  cuerpo.innerHTML = `
    <h4>${icono("cuadricula")} ${t("Lienzo")}</h4>
    <div class="ov-suelto">
      <div class="ov-campo"><span class="ov-campo-nombre">${t("Tamaño")}</span>
        <select class="ov-tamano">${TAMANOS.map((tamano, i) => `<option value="${i}" ${i === deSerie ? "selected" : ""}>${tamano.ancho} × ${tamano.alto}</option>`).join("")}<option value="otro" ${deSerie < 0 ? "selected" : ""}>${t("Otro")}</option></select>
      </div>
      <div class="ov-campo"><span class="ov-campo-nombre">${t("A medida")}</span>
        <span class="ov-medidas dos"><label><b>↔</b><input type="number" min="200" max="3840" data-lienzo="ancho" value="${ancho}" aria-label="${t("Ancho")}"></label><label><b>↕</b><input type="number" min="200" max="3840" data-lienzo="alto" value="${alto}" aria-label="${t("Alto")}"></label></span>
      </div>
      <div class="ov-campo"><span class="ov-campo-nombre">${t("Fondo de la vista")}</span>
        <span class="ov-fondos">${Object.entries({ cuadros: "Transparente", oscuro: "Oscuro", claro: "Claro", verde: "Croma" }).map(([id, nombre]) => `<button type="button" data-fondo="${id}" class="fondo-${id} ${ajustesVista.fondo === id ? "elegido" : ""}" title="${escaparHTML(t(nombre))}" aria-label="${escaparHTML(t(nombre))}"></button>`).join("")}</span>
      </div>
      <div class="ov-campo campo-si"><span class="ov-campo-nombre">${t("Datos de ejemplo")}</span>${interruptor(conEjemplo || !abierto.idLocke, `data-hacer="ejemplo" aria-label="${t("Datos de ejemplo")}" ${abierto.idLocke ? "" : "disabled"}`)}</div>
    </div>
    <p class="ov-pista">${t("Elige algo en el lienzo o en la lista de capas para ver sus opciones. Con doble clic en una imagen, la mueves y la agrandas dentro de su hueco; en lo demás, lo separas en elementos.")}</p>`;
}

function refrescarOpciones(soloNumeros = false) {
  const capa = capasElegidas()[0];
  if (!capa) {
    const tamano = cuerpo.querySelector(".ov-tamano");
    if (tamano) for (const entrada of cuerpo.querySelectorAll("[data-lienzo]")) if (entrada !== document.activeElement) entrada.value = abierto[entrada.dataset.lienzo];
    return;
  }
  for (const entrada of cuerpo.querySelectorAll("[data-medida]")) if (entrada !== document.activeElement) entrada.value = redondo(capa[entrada.dataset.medida]);
  const vista = comoEsta(capa);
  for (const { campo, el } of visibles) if (!soloNumeros || ["deslizador", "porcentaje"].includes(campo[1])) refrescarCampo(el, campo, vista);
  refrescarPiezas(soloNumeros);
  refrescarPartes();
  if (!soloNumeros && maneras.el && maneras.el.isConnected) pintarManerasLuego();
}

// Las opciones de antes de un cambio (los overlays viejos llevaban otras)
const DE_ANTES = { acabado: (capa, valor) => (capa.bordado = valor === "bordado"), textura: (capa) => delete capa.estampado, relleno: (capa) => (capa.degradado = false) };

// Lo que cambia con otra cosa
function deRebote(capa, prop, valor) {
  // Con el color de su tipo no se vería el que se elige: pasa a ser ese, con la misma luz
  if (prop === "fondo" && valor && !esNada(valor) && DE_SU_TIPO[capa.relleno]) return { relleno: DE_SU_TIPO[capa.relleno] };
  // Un contorno sin grosor no se vería
  if (prop === "contornoTipo" && valor && !capa.grosorContorno) return { grosorContorno: Math.max(2, redondo((capa.tamano || 24) * 0.18)) };
  return {};
}

// vuelve: es el color que ya tenía antes de ponerlo transparente
function poner(campo, valor, final, nombre = campo[0], vuelve = false) {
  const [prop] = campo;
  const conEl = (capa) => (vuelve ? {} : deRebote(capa, prop, valor));
  const pieza = piezaElegida();
  for (const capa of capasElegidas()) {
    // Solo a esa pieza, o solo a una parte
    if (pieza || (parte && esEfecto(prop))) {
      escribirEn(capa, { pieza, parte }, { [prop]: valor, ...conEl(comoEsta(capa, pieza)) });
      continue;
    }
    Object.assign(capa, conEl(capa));
    // El título de un dato cambia con él, si seguía siendo el suyo
    if (prop === "campo" && (!capa.titulo || capa.titulo === tituloDeCampo(capa.campo))) capa.titulo = tituloDeCampo(valor);
    // Con otra cosa detrás, la letra que sigue siendo la del tema se ajusta para que se lea
    if (prop === "placa") Object.assign(capa, variar(capa, { placa: valor }));
    capa[prop] = valor;
    if (DE_ANTES[prop]) DE_ANTES[prop](capa, valor);
    if (prop === "relleno" && valor === "imagen" && !capa.fondoSrc) secciones.caja = true;
  }
  if (final) apuntar(`${NOMBRES_OPCION()[nombre] || nombre}${pieza ? `: ${nombreDePieza(pieza)}` : ""}`);
  else enVivo();
}

// ---------- Temas ----------

function pintarTemas() {
  const hay = elegidas.length > 0;
  if (!hay) deTemas.soloElegidas = false;
  const puesto = temaDelOverlay();
  cuerpo.innerHTML = `
    <h4>${icono("paleta")} ${t("overlay|Temas")}</h4>
    <div class="ov-suelto">
      <div class="ov-campo campo-si"><span class="ov-campo-nombre">${t("Cambiar también las formas")}</span>${interruptor(deTemas.formas, `data-hacer="tema-formas" aria-label="${t("Cambiar también las formas")}"`)}</div>
      <div class="ov-campo campo-si"><span class="ov-campo-nombre">${t("Solo a lo elegido")}</span>${interruptor(deTemas.soloElegidas, `data-hacer="tema-elegidas" aria-label="${t("Solo a lo elegido")}" ${hay ? "" : "disabled"}`)}</div>
    </div>
    ${Object.entries(GRUPOS_TEMA).map(([grupo, nombre]) => `
      <h5>${escaparHTML(t(nombre))}</h5>
      <div class="ov-minis dos">
        ${Object.entries(TEMAS).filter(([, tema]) => tema.grupo === grupo).map(([id, tema]) => `
          <button type="button" class="ov-mini ${id === puesto ? "elegido" : ""}" data-tema="${id}"><canvas width="256" height="${altoMini()}"></canvas><span>${escaparHTML(t(tema.nombre))}</span></button>`).join("")}
      </div>`).join("")}`;
  dibujarTemas();
}
const altoMini = () => (abierto.alto > abierto.ancho ? 320 : 144);

function dibujarTemas() {
  const puesto = temaDelOverlay();
  for (const boton of cuerpo.querySelectorAll("[data-tema]")) {
    const id = boton.dataset.tema;
    boton.classList.toggle("elegido", id === puesto);
    miniatura(boton.querySelector("canvas"), (ctx, w, h) => abierto && pintarEntero(ctx, w, h, { ...abierto, capas: aplicarTema(abierto.capas, id, { formas: deTemas.formas }) }, datosActuales()));
  }
}

// ---------- Diseños ----------

function consolaPuesta() {
  if (deDisenos.consola) return deDisenos.consola;
  const locke = abierto.idLocke && lockePorId(abierto.idLocke);
  return (locke && consolaDeJuego(locke.juego)) || (abierto.capas.some((capa) => capa.rol === "segunda") ? "ds" : "gba");
}
const losDisenos = () => disenosPara({ consola: consolaPuesta(), camara: deDisenos.camara, vertical: abierto.alto > abierto.ancho });

function capasNuevas(diseno) {
  const nuevas = capasDeDiseno(diseno, { ancho: abierto.ancho, alto: abierto.alto, tema: temaDelOverlay() });
  // Lo que es solo tuyo (tus imágenes y tus dibujos) se queda, encima
  return deDisenos.conservar ? [...nuevas, ...abierto.capas.filter((capa) => capa.tipo === "dibujo" || (capa.tipo === "imagen" && capa.src))] : nuevas;
}

function pintarDisenos() {
  const consola = consolaPuesta();
  cuerpo.innerHTML = `
    <h4>${icono("plantilla")} ${t("Diseños")}</h4>
    <div class="ov-suelto">
      <div class="ov-campo"><span class="ov-campo-nombre">${t("Consola")}</span>
        <select class="ov-consola">${Object.entries(CONSOLAS).map(([id, { nombre }]) => `<option value="${id}" ${id === consola ? "selected" : ""}>${escaparHTML(t(nombre))}</option>`).join("")}</select>
      </div>
      <div class="ov-campo campo-si"><span class="ov-campo-nombre">${t("Con cámara")}</span>${interruptor(deDisenos.camara, `data-hacer="diseno-camara" aria-label="${t("Con cámara")}"`)}</div>
      <div class="ov-campo campo-si"><span class="ov-campo-nombre">${t("Dejar mis imágenes y dibujos")}</span>${interruptor(deDisenos.conservar, `data-hacer="diseno-conservar" aria-label="${t("Dejar mis imágenes y dibujos")}"`)}</div>
    </div>
    <div class="ov-minis una">
      ${losDisenos().map((diseno, i) => `<button type="button" class="ov-mini" data-diseno="${i}"><canvas width="520" height="${abierto.alto > abierto.ancho ? 640 : 292}"></canvas><span>${escaparHTML(t(diseno.nombre))}</span></button>`).join("")}
    </div>
    <p class="ov-pista">${t("Al elegir uno cambian todas las capas. Con Ctrl+Z vuelves a lo que tenías.")}</p>`;
  const lista = losDisenos();
  for (const boton of cuerpo.querySelectorAll("[data-diseno]")) {
    miniatura(boton.querySelector("canvas"), (ctx, w, h) => abierto && pintarEntero(ctx, w, h, { ...abierto, capas: capasNuevas(lista[boton.dataset.diseno]) }, datosActuales()));
  }
}

// ---------- Cuándo se pinta ----------

function firma() {
  if (pestana === "anadir") return `anadir|${temaDelOverlay()}|${abierto.idLocke}|${conEjemplo}|${[...desplegados]}|${CAMPOS.map((campo) => valorDeCampo(campo, datosActuales())).join()}`;
  if (pestana === "animaciones") return `animaciones|${temaDelOverlay()}|${firmaAnimaciones()}`;
  if (pestana === "temas") return `temas|${altoMini()}`;
  if (pestana === "disenos") return `disenos|${consolaPuesta()}|${deDisenos.camara}|${deDisenos.conservar}|${temaDelOverlay()}|${abierto.ancho}x${abierto.alto}`;
  const capas = capasElegidas();
  if (!capas.length) return `lienzo|${conEjemplo}|${ajustesVista.fondo}|${abierto.ancho}x${abierto.alto}|${abierto.idLocke}`;
  if (!lasPartes(capas).some(([id]) => id === parte)) parte = "";
  return `${capas.map((capa) => capa.id)}|${(piezaElegida() || { clave: "" }).clave}|${lasPiezas().map((pieza) => pieza.clave)}|${parte}|${lasPartes(capas).map(([id]) => id)}|${Object.keys(secciones).filter((id) => secciones[id])}|${seccionesDe(capas).map(([id, , campos]) => `${id}:${campos.map(([prop]) => prop)}`)}`;
}

function pintarAnimaciones() {
  cuerpo.innerHTML = htmlAnimaciones();
  dibujarAnimaciones(cuerpo);
}

const PINTAR = { anadir: pintarAnadir, opciones: pintarOpciones, animaciones: pintarAnimaciones, temas: pintarTemas, disenos: pintarDisenos };

// Con el botón del ratón bajado no se rehace nada: el clic que viene se perdería
let bajado = false;
let pendiente = false;
document.addEventListener("pointerdown", () => (bajado = true), true);
for (const que of ["pointerup", "pointercancel"]) {
  document.addEventListener(que, () => {
    bajado = false;
    if (pendiente) setTimeout(actualizar, 0);
  }, true);
}

let esperaTemas = null;
export function actualizar() {
  if (!raiz || !abierto || !raiz.isConnected) return;
  const ahora = firma();
  if (ahora !== firmaPuesta) {
    if (bajado) {
      pendiente = true;
      return;
    }
    pendiente = false;
    const mismaPestana = firmaPuesta && raiz.dataset.pestana === pestana;
    const alto = cuerpo.scrollTop;
    const foco = cuerpo.contains(document.activeElement) ? dondeFoco() : null;
    firmaPuesta = ahora;
    raiz.dataset.pestana = pestana;
    for (const boton of raiz.querySelectorAll("[data-pestana]")) boton.classList.toggle("elegido", boton.dataset.pestana === pestana);
    PINTAR[pestana]();
    cuerpo.scrollTop = mismaPestana ? alto : 0;
    if (foco) foco();
    return;
  }
  if (pestana === "opciones") refrescarOpciones();
  if (pestana === "temas") {
    clearTimeout(esperaTemas);
    esperaTemas = setTimeout(() => pestana === "temas" && abierto && dibujarTemas(), 500);
  }
}

// El mando con el foco, para devolvérselo si el panel se rehace
function dondeFoco() {
  const el = document.activeElement;
  const campo = el.closest("[data-campo]");
  if (!campo || !["INPUT", "SELECT", "TEXTAREA"].includes(el.tagName)) return null;
  const busca = `[data-campo="${campo.dataset.campo}"] ${el.tagName.toLowerCase()}${el.type && el.tagName === "INPUT" ? `[type="${el.type}"]` : ""}`;
  return () => {
    const otro = cuerpo.querySelector(busca);
    if (otro) otro.focus({ preventScroll: true });
  };
}

export function irAPestana(cual, seccion = "") {
  pestana = cual;
  if (seccion) {
    secciones[seccion] = true;
    firmaPuesta = "";
  }
  actualizar();
  const el = seccion && cuerpo.querySelector(`[data-seccion="${seccion}"]`);
  if (el) el.scrollIntoView({ block: "start", behavior: "smooth" });
}

// Escribir: el cursor, en su texto (al crear uno o con doble clic)
export function escribirTexto() {
  irAPestana("opciones", "contenido");
  const area = cuerpo.querySelector('[data-campo="texto"] textarea');
  if (!area) return;
  area.focus();
  area.select();
}

let pedido = false;
alCambiar((que) => {
  if (!raiz || !abierto) return;
  if (que.has("seleccion")) {
    if (elegidas.length && pestana === "anadir") pestana = "opciones";
    actualizar();
  }
  if (que.has("pieza") && pestana === "anadir") pestana = "opciones";
  if (que.has("panel") || que.has("tamano") || que.has("pieza")) actualizar();
  else if (que.has("dibujo") && pestana === "opciones" && !pedido) {
    pedido = true;
    requestAnimationFrame(() => {
      pedido = false;
      if (raiz && abierto && pestana === "opciones") refrescarOpciones(true);
    });
  }
});

// ---------- Montar ----------

// hacer: { biblioteca(capa, prop), conectar() }
export function montarPanel(el, hacer) {
  raiz = el;
  acciones = hacer;
  if (!("maneras" in secciones)) secciones.maneras = true;
  raiz.innerHTML = `
    <div class="ov-pestanas">${PESTANAS.map(([id, nombre, dibujo]) => `<button type="button" data-pestana="${id}">${icono(dibujo)}<span>${escaparHTML(t(nombre))}</span></button>`).join("")}</div>
    <div class="ov-panel-cuerpo ventana-desliza"></div>`;
  cuerpo = raiz.querySelector(".ov-panel-cuerpo");
  firmaPuesta = "";
  maneras = { clave: "", el: null };
  deDisenos.consola = "";
  pestana = abierto.capas.length > 1 ? "opciones" : "anadir";
  activar();
  actualizar();
}

function activar() {
  activarCampos(cuerpo, {
    campoDe: (el) => (visibles.find((visto) => visto.el === el) || {}).campo,
    capa: () => comoEsta(capasElegidas()[0]),
    poner,
    hacer: {
      comoLosDemas: (campo) => {
        const pieza = piezaElegida();
        const props = campo[1] === "botones" ? Object.keys(campo[2]) : [campo[0]];
        const suyas = pieza ? props.filter((prop) => esSuya(pieza.propio, prop, parte)) : [];
        if (suyas.includes("fondo") && pieza.propio.relleno && pieza.propio.relleno === DE_SU_TIPO[capaElegida().relleno]) suyas.push("relleno"); // (iban juntos: deRebote)
        if (suyas.length) comoLosDemas(suyas, parte);
        return Boolean(pieza);
      },
      subir: (archivo, campo) => meterArchivo(archivo, { capa: capaElegida() || capasElegidas()[0], prop: campo[0], pieza: (piezaElegida() || { clave: "" }).clave }),
      biblioteca: (campo) => acciones.biblioteca(capaElegida(), campo[0]),
      encuadrar: () => {
        const capa = capaElegida();
        if (sePuedeEncuadrar(capa)) empezarEncuadre(capa);
      },
      probar: () => probarAvisos(capasElegidas()),
      animaciones: () => irAPestana("animaciones"),
      cuentagotas: cogerColor
    }
  });
  raiz.addEventListener("click", alPulsar);
  cuerpo.addEventListener("change", alCambiarSuelto);
  cuerpo.addEventListener("input", (e) => {
    if (e.target.dataset.medida) ponerMedida(e.target, false);
    else if (e.target.matches("[data-letrero], [data-anim-dura]")) escribirAnimacion(e.target, false);
  });
  cuerpo.addEventListener("dragstart", (e) => {
    const boton = e.target.closest(":is([data-tipo], [data-letrero])[draggable]");
    if (!boton) return;
    arrastrado = queAnade(boton);
    e.dataTransfer.effectAllowed = "copy";
    e.dataTransfer.setData("text/plain", t((arrastrado.letrero || TIPOS[arrastrado.tipo]).nombre));
  });
  cuerpo.addEventListener("dragend", () => (arrastrado = null));
}

function ponerMedida(entrada, final) {
  const capa = capaElegida();
  if (!capa || entrada.value === "") return;
  const prop = entrada.dataset.medida;
  let n = Math.round(Number(entrada.value)) || 0;
  if (prop === "an" || prop === "al") n = Math.max(1, n);
  if (proporcion && (prop === "an" || prop === "al") && capa[prop]) {
    const otro = prop === "an" ? "al" : "an";
    capa[otro] = Math.max(1, redondo((capa[otro] * n) / capa[prop]));
  }
  capa[prop] = n;
  if (final) apuntar(t(NOMBRES_MEDIDA[prop]));
  else enVivo();
}

function cambiarTamano(ancho, alto) {
  if (ancho === abierto.ancho && alto === abierto.alto) return;
  cambiar("Tamaño del lienzo", () => {
    // Las capas crecen con él (en proporción: si cambia de forma, sin deformarse y centradas)
    const girado = (abierto.ancho > abierto.alto) !== (ancho > alto);
    const ex = ancho / abierto.ancho;
    const ey = alto / abierto.alto;
    const e = Math.min(ex, ey);
    const igual = Math.abs(ex - ey) < 0.01;
    const antes = { ancho: abierto.ancho, alto: abierto.alto };
    abierto.capas = escalarCapas(abierto.capas, igual ? ex : e, igual ? ey : e).map((capa) => {
      if (capa.tipo === "fondo") return { ...capa, x: 0, y: 0, an: ancho, al: alto };
      return igual ? capa : { ...capa, x: redondo(capa.x + (ancho - antes.ancho * e) / 2), y: redondo(capa.y + (girado ? 0 : (alto - antes.alto * e) / 2)) };
    });
    Object.assign(abierto, { ancho, alto });
  });
}

function alCambiarSuelto(e) {
  const el = e.target;
  if (el.dataset.medida) ponerMedida(el, true);
  else if (el.matches("[data-letrero], [data-anim-dura]")) escribirAnimacion(el, true);
  else if (el.classList.contains("ov-tamano")) {
    const tamano = TAMANOS[el.value];
    if (tamano) cambiarTamano(tamano.ancho, tamano.alto);
    else cuerpo.querySelector("[data-lienzo]").focus();
  } else if (el.dataset.lienzo) {
    const n = Math.max(200, Math.min(3840, Math.round(Number(el.value)) || 0));
    el.value = n;
    cambiarTamano(el.dataset.lienzo === "ancho" ? n : abierto.ancho, el.dataset.lienzo === "alto" ? n : abierto.alto);
  } else if (el.classList.contains("ov-consola")) {
    deDisenos.consola = el.value;
    actualizar();
  } else if (el.classList.contains("ov-subir-nueva")) {
    const archivos = [...el.files];
    el.value = "";
    archivos.reduce((antes, archivo) => antes.then(() => meterArchivo(archivo)), Promise.resolve());
  }
}

const AL_PULSAR = {
  conectar: () => acciones.conectar(),
  subir: () => cuerpo.querySelector(".ov-subir-nueva").click(),
  biblioteca: () => acciones.biblioteca(null, "src"),
  formas: (boton) => abrirGaleria(boton, { grupos: gruposDeFormas(), alElegir: (silueta) => anadir("forma", { cambios: { silueta } }), ancho: 84, alto: 60 }),
  proporcion(boton) {
    proporcion = !proporcion;
    boton.classList.toggle("elegido", proporcion);
  },
  ejemplo: () => verEjemplo(!conEjemplo),
  "como-los-demas": () => comoLosDemas(),
  "para-todos": paraTodos,
  "ojo-pieza": () => ocultarPieza(!(piezaElegida().propio || {}).oculta),
  "tema-formas"(boton) {
    deTemas.formas = !deTemas.formas;
    boton.classList.toggle("activa", deTemas.formas);
    dibujarTemas();
  },
  "tema-elegidas"(boton) {
    deTemas.soloElegidas = !deTemas.soloElegidas;
    boton.classList.toggle("activa", deTemas.soloElegidas);
  },
  "diseno-camara"() {
    deDisenos.camara = !deDisenos.camara;
    actualizar();
  },
  "diseno-conservar"() {
    deDisenos.conservar = !deDisenos.conservar;
    actualizar();
  },
  ...accionesAnimaciones(irAPestana)
};

function alPulsar(e) {
  const boton = e.target.closest("button");
  if (!boton) return;
  const { dataset: d } = boton;
  if (d.pestana) irAPestana(d.pestana);
  else if (boton.classList.contains("ov-seccion-cabeza")) {
    const id = boton.parentElement.dataset.seccion;
    secciones[id] = !secciones[id];
    try {
      localStorage.setItem(CLAVE_SECCIONES, JSON.stringify(secciones));
    } catch (error) {
      // sin sitio: vale para esta visita
    }
    if (id === "maneras") firmaPuesta = "";
    actualizar();
  } else if (d.desplegar) {
    if (!desplegados.delete(d.desplegar)) desplegados.add(d.desplegar);
    actualizar();
  } else if (d.manera !== undefined) {
    ponerVariante(capasElegidas(), variantesDe(capaElegida())[d.manera]);
    pintarManeras();
  } else if (d.pieza !== undefined) elegirPieza(d.pieza);
  else if (d.parte !== undefined) {
    parte = d.parte;
    actualizar();
  } else if (d.animacion) elegirAnimacion(d.animacion);
  else if (d.aviso) elegir([d.aviso]);
  else if (d.tema) ponerTema(d.tema, { formas: deTemas.formas, soloElegidas: deTemas.soloElegidas && elegidas.length > 0 });
  else if (d.diseno !== undefined) {
    const diseno = losDisenos()[d.diseno];
    ponerDiseno(t(diseno.nombre), capasNuevas(diseno));
  } else if (d.fondo) {
    cambiarVista({ fondo: d.fondo });
    actualizar();
  } else if ((d.tipo || d.letrero) && boton.draggable) ponerAnadido(queAnade(boton));
  else if (d.hacer && !boton.closest(".ov-campo[data-campo]") && AL_PULSAR[d.hacer]) AL_PULSAR[d.hacer](boton);
}

export const pestanaPuesta = () => pestana;
