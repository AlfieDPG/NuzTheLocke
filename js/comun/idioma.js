// Idiomas de la web: español (en el que está escrito todo), inglés, francés, italiano y portugués.
//
// La clave de cada texto es el propio texto en español: t("Crear equipo") da «Create team»
// en inglés y el mismo texto en español, así el código se sigue leyendo igual. Las
// traducciones están en js/idiomas/en/ (un archivo por sección) y solo se descargan en inglés.
// Francés, italiano y portugués (js/idiomas/fr/, it/, pt/) van encima del inglés: lo que les
// falte sale en inglés. Los datos de los juegos (nombres de Pokémon, ataques...) van en inglés
// fuera del español («enIngles»); en francés e italiano, con sus nombres oficiales encima
// (datos/nombres-fr.json e -it.json, de herramientas/generar-nombres-idiomas.mjs).
//
//   · Huecos: t("Hola, {nombre}", { nombre }) → «Hello, Ana». En el diccionario van igual.
//   · Contexto: si una palabra se traduce distinto según dónde (cambiar → «change» o
//     «switch»), t("cuenta|Cambiar"): en español sale «Cambiar», y en el diccionario va
//     con su contexto.
//   · Los espacios y saltos de línea no cuentan: un texto partido en varias líneas en el
//     código es la misma clave que en una sola.
//   · Lo que está escrito tal cual en index.html se traduce solo al cargar (traducirPagina):
//     cada texto suelto, y los atributos title, placeholder, aria-label y alt. Un elemento
//     con data-t se traduce entero, con su HTML dentro (para párrafos con <b>, <a>...).
//
// Cambiar de idioma recarga la página (js/comun/ajustes.js): así todo sale ya traducido.
// En inglés, lo que aún no tiene traducción sale en español; la lista está en la consola
// con textosSinTraducir().

import { CLAVE_AJUSTES } from "./claves-ajustes.js";

// Quien no haya elegido idioma: con true, el del navegador (español si lo tiene en español; si
// no, inglés); con false, siempre español (p. ej. mientras falte algo por traducir).
const TRADUCCION_COMPLETA = true;

function elegido() {
  try {
    return (JSON.parse(localStorage.getItem(CLAVE_AJUSTES)) || {}).idioma;
  } catch (error) {
    return undefined;
  }
}

export const IDIOMAS = ["es", "en", "fr", "it", "pt"];

function delNavegador() {
  // Fuera del navegador (las pruebas con Node), español
  if (!TRADUCCION_COMPLETA || typeof document === "undefined") return "es";
  // Las páginas de un juego (/level-caps/platino, js/comun/direcciones.js) salen en Google con su título en español:
  // van en español mientras no se elija otro. El robot de Google tiene el navegador en inglés y, si no, las leería así
  if (document.documentElement.dataset.idioma) return document.documentElement.dataset.idioma;
  const idiomas = navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language];
  for (const cada of idiomas) {
    const corto = String(cada || "").slice(0, 2).toLowerCase();
    if (IDIOMAS.includes(corto)) return corto;
  }
  return "en";
}

export const idioma = IDIOMAS.includes(elegido()) ? elegido() : delNavegador();
// Fuera del español, los datos de los juegos en inglés (y lo que sea «en inglés o en español»)
export const enIngles = idioma !== "es";

// Para Intl y localeCompare: fechas, números y orden alfabético en el idioma de la web
export const LOCALE = { es: "es-ES", en: "en-GB", fr: "fr-FR", it: "it-IT", pt: "pt-BR" }[idioma];

// Un número con decimales escrito a mano («1.5» -> «1,5» salvo en inglés)
export const conDecimal = (numero) => String(numero).replace(".", idioma === "en" ? "." : ",");

const normalizar = (texto) => String(texto).replace(/\s+/g, " ").trim();

// Cada idioma, su carpeta (escritas a mano: así las encuentra también el empaquetador)
const DICCIONARIOS = {
  fr: () => import("../idiomas/fr/index.js"),
  it: () => import("../idiomas/it/index.js"),
  pt: () => import("../idiomas/pt/index.js")
};

let diccionario = null;
let nombresPropios = null; // en francés e italiano: nombre en inglés -> el suyo
if (enIngles) {
  try {
    const [{ default: ingles }, propio] = await Promise.all([
      import("../idiomas/en/index.js"),
      DICCIONARIOS[idioma] ? DICCIONARIOS[idioma]().catch((error) => console.error("No se ha podido cargar el idioma", error)) : null
    ]);
    const textos = { ...ingles, ...((propio && propio.default) || {}) };
    diccionario = new Map(Object.entries(textos).map(([es, traducido]) => [normalizar(es), traducido]));
  } catch (error) {
    console.error("No se ha podido cargar el inglés", error);
  }
  if (idioma === "fr" || idioma === "it") {
    try {
      const respuesta = await fetch(new URL(`../../datos/nombres-${idioma}.json`, import.meta.url));
      nombresPropios = new Map(Object.entries(await respuesta.json()));
    } catch (error) {
      console.error("No se han podido cargar los nombres del idioma", error);
    }
  }
}

// Un nombre de los juegos que está en inglés (Pokémon, ataque, habilidad, objeto), en el idioma de la web:
// en francés e italiano, el oficial; si no lo hay, tal cual
export function delJuego(ingles) {
  if (!ingles || !nombresPropios) return ingles || "";
  return nombresPropios.get(ingles) || ingles;
}

const sinTraducir = new Set();

function buscar(texto) {
  if (!diccionario) return null;
  const clave = normalizar(texto);
  if (!clave) return null;
  const traducido = diccionario.get(clave);
  if (traducido === undefined) sinTraducir.add(clave);
  return traducido === undefined ? null : traducido;
}

function rellenar(texto, datos) {
  return datos ? texto.replace(/\{(\w+)\}/g, (hueco, nombre) => (nombre in datos ? datos[nombre] : hueco)) : texto;
}

const CONTEXTO = /^[a-z-]+\|/;

export function t(texto, datos) {
  return rellenar(buscar(texto) ?? String(texto).replace(CONTEXTO, ""), datos);
}

// Para los textos que el desarrollador escribe en los dos idiomas a la vez ({ es, en } o
// un objeto con campo «en»): el del idioma de la web, o el español si no hay otro
export function segunIdioma(es, en) {
  return enIngles && en ? en : es;
}

// Nombre de un Pokémon, ataque, habilidad, objeto o naturaleza ({ es, en }) en el idioma de
// la web. Si le falta el inglés (copias antiguas), el español.
export function nombre(cosa) {
  if (!cosa) return "";
  return (enIngles && cosa.en && delJuego(cosa.en)) || cosa.es || cosa.en || "";
}

// ---------- Lo que ya está escrito en la página ----------

const ATRIBUTOS = ["title", "placeholder", "aria-label", "alt"];

export function traducirPagina(raiz = document.body) {
  if (!diccionario) return;

  for (const elemento of raiz.querySelectorAll("[data-t]")) {
    const traducido = buscar(elemento.innerHTML);
    if (traducido !== null) elemento.innerHTML = traducido;
  }

  const recorrido = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT, {
    acceptNode: (nodo) =>
      nodo.parentElement.closest("script, style, svg, [data-t], [data-no-traducir]")
        ? NodeFilter.FILTER_REJECT
        : NodeFilter.FILTER_ACCEPT
  });
  for (let nodo = recorrido.nextNode(); nodo; nodo = recorrido.nextNode()) {
    const traducido = buscar(nodo.nodeValue);
    if (traducido === null) continue;
    // Se respetan los espacios de alrededor (los que separan el texto de un icono, p. ej.)
    const [, antes, , despues] = nodo.nodeValue.match(/^(\s*)([\s\S]*?)(\s*)$/);
    nodo.nodeValue = antes + traducido + despues;
  }

  for (const atributo of ATRIBUTOS) {
    for (const elemento of raiz.querySelectorAll(`[${atributo}]`)) {
      const traducido = buscar(elemento.getAttribute(atributo));
      if (traducido !== null) elemento.setAttribute(atributo, traducido);
    }
  }
}

if (diccionario) {
  document.documentElement.lang = idioma;
  const descripcion = document.querySelector('meta[name="description"]');
  if (descripcion) descripcion.content = t(descripcion.content);
  traducirPagina();
  globalThis.textosSinTraducir = () => [...sinTraducir];
}
