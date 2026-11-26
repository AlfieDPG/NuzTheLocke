// ---------- Lo que se lleva en el perfil: fondo, marco, título y efecto de la ruleta ----------
//
// Lo comparten la Tienda (js/tienda/index.js: donde se compra y te lo pruebas) y la personalización de
// «Editar perfil» (js/perfil.js: donde te lo pones). Las listas de cada tipo, si es tuyo, lo que llevas
// puesto y la muestra de cada uno.

import { icono } from "./iconos.js";
import { escaparHTML } from "./utilidades.js";
import { t, segunIdioma } from "./idioma.js";
import { FONDOS, FONDOS_TIENDA, FONDOS_METAL, FONDOS_TIPO, FONDOS_EEVEE, FONDOS_REGION, claseFondo, estiloFondo, fondoDe, desbloqueado, requisito, requisitoCorto } from "./fondos.js";
import { MARCOS, TITULOS, loTiene, porPrecio, marcoDe, tieneMarco, claseMarco, claseTitulo, tituloDe } from "./fichas.js";
import { LOGROS } from "./logros.js";
import { EFECTOS_RULETA, DISENOS_RULETA, efectoPuesto, disenoPuesto, miniaturaRuleta } from "./efectos-ruleta.js";

// ---------- Artículos ----------

// Quitarse lo que llevas: «Sin fondo», «Sin marco», «Sin título»
export const SIN = {
  fondo: { id: "sin-fondo", sin: "fondo", nombre: t("Sin fondo") },
  marco: { id: "sin-marco", sin: "marco", nombre: t("Sin marco") },
  titulo: { id: "sin-titulo", sin: "titulo", nombre: t("Sin título") },
  efecto: { id: "sin-efecto", sin: "efecto", nombre: t("Sin efecto") },
  diseno: { id: "sin-diseno", sin: "diseno", nombre: t("Ruleta clásica") }
};
// Los diseños de la ruleta, con su nombre en el idioma de la web
export const DISENOS = DISENOS_RULETA.map((diseno) => ({ ...diseno, nombre: segunIdioma(diseno.es, diseno.en) }));
// Los efectos de la ruleta, con su nombre en el idioma de la web
export const EFECTOS = EFECTOS_RULETA.map((efecto) => ({ ...efecto, nombre: segunIdioma(efecto.es, efecto.en) }));
// Los de logros (no se compran: vienen con su logro)
const FONDOS_DE_LOGROS = [...FONDOS_METAL, ...FONDOS_REGION, ...FONDOS_EEVEE, ...FONDOS_TIPO];
const MARCOS_DE_LOGROS = MARCOS.filter((marco) => marco.logro);

// Cada estante: el campo del perfil, lo que se guarda para «nada» y lo que hay
export const TIPOS = {
  fondo: { campo: "fondo", nada: null, lista: () => [SIN.fondo, ...porPrecio(FONDOS_TIENDA), ...FONDOS_DE_LOGROS], nombre: () => t("Fondo") },
  marco: { campo: "marco", nada: "", lista: () => [SIN.marco, ...porPrecio(MARCOS.filter((marco) => marco.precio)), ...MARCOS_DE_LOGROS], nombre: () => t("Marco") },
  titulo: { campo: "titulo", nada: null, lista: () => [SIN.titulo, ...porPrecio(TITULOS)], nombre: () => t("Título") },
  // (no va en el perfil: se guarda con las ruletas, ver comprarCarrito)
  efecto: { campo: "efecto", nada: "", lista: () => [SIN.efecto, ...porPrecio(EFECTOS)], nombre: () => t("Efecto de ruleta") },
  diseno: { campo: "diseno", nada: "", lista: () => [SIN.diseno, ...porPrecio(DISENOS)], nombre: () => t("Diseño de ruleta") }
};

export const ARTICULOS_TODOS = [...Object.values(SIN), ...FONDOS, ...MARCOS, ...TITULOS, ...EFECTOS, ...DISENOS];
export const articuloDe = (id) => ARTICULOS_TODOS.find((cada) => cada.id === id) || null;

export function tipoDe(id) {
  const articulo = articuloDe(id);
  if (articulo && articulo.sin) return articulo.sin;
  if (FONDOS.some((cada) => cada.id === id)) return "fondo";
  if (EFECTOS.some((cada) => cada.id === id)) return "efecto";
  if (DISENOS.some((cada) => cada.id === id)) return "diseno";
  return MARCOS.some((cada) => cada.id === id) ? "marco" : "titulo";
}

// Si lo tienes: comprado o, los de logro, con su logro («Sin...», siempre)
export function esTuyo(perfil, articulo) {
  if (articulo.sin) return true;
  const tipo = tipoDe(articulo.id);
  if (tipo === "fondo") return desbloqueado(articulo, perfil);
  if (tipo === "marco") return tieneMarco(perfil, articulo);
  return loTiene(perfil, articulo.id);
}

// Con candado: no es tuyo y no se compra (es de un logro que no tienes). Te lo pruebas, no te lo pones.
export const conCandado = (perfil, articulo) => !esTuyo(perfil, articulo) && !articulo.precio;

// Lo que pide uno con candado: [entero, en corto]
export function loQuePide(articulo) {
  if (tipoDe(articulo.id) === "fondo") return [requisito(articulo), requisitoCorto(articulo) || t("Con un logro")];
  const logro = LOGROS.find((cada) => cada.id === articulo.logro);
  return [logro ? t("Logro «{nombre}»: {descripcion}", { nombre: logro.nombre, descripcion: logro.descripcion }) : "", t("Con un logro")];
}

// Lo que llevas puesto de cada tipo (si nada, el «Sin...»)
export function puestoDe(perfil, tipo) {
  if (tipo === "fondo") return (perfil && fondoDe(perfil)) || SIN.fondo.id;
  if (tipo === "marco") return (perfil && marcoDe(perfil)) || SIN.marco.id;
  if (tipo === "diseno") {
    const id = disenoPuesto();
    return id && loTiene(perfil, id) ? id : SIN.diseno.id;
  }
  if (tipo === "efecto") {
    const id = efectoPuesto();
    return id && loTiene(perfil, id) ? id : SIN.efecto.id;
  }
  const titulo = perfil && tituloDe(perfil);
  return titulo ? titulo.id : SIN.titulo.id;
}


export function fotoDeMuestra(perfil, clase = "") {
  return perfil && perfil.foto
    ? `<img class="${clase}" src="${escaparHTML(perfil.foto)}" alt="" referrerpolicy="no-referrer">`
    : `<span class="${clase} sin-foto">${escaparHTML(((perfil && perfil.nombre) || "?")[0].toUpperCase())}</span>`;
}

export function muestraDe(articulo, tipo, perfil) {
  // La ruleta de siempre se ve como es (no con la aspa de «Sin...»)
  if (articulo.id === SIN.diseno.id) return `<span class="tienda-muestra tienda-muestra-efecto">${miniaturaRuleta("", "")}</span>`;
  if (articulo.sin) return `<span class="tienda-muestra tienda-muestra-sin">${icono("aspa")}</span>`;
  if (tipo === "fondo") return `<span class="tienda-muestra ${claseFondo(articulo.id)}" style="${estiloFondo(articulo.id)}"></span>`;
  if (tipo === "marco") return `<span class="tienda-muestra tienda-muestra-marco"><span class="tienda-foto ${claseMarco(articulo.id)}">${fotoDeMuestra(perfil)}</span></span>`;
  if (tipo === "efecto") return `<span class="tienda-muestra tienda-muestra-efecto">${miniaturaRuleta("", articulo.id)}</span>`;
  if (tipo === "diseno") return `<span class="tienda-muestra tienda-muestra-efecto">${miniaturaRuleta(articulo.id, "")}</span>`;
  return `<span class="tienda-muestra tienda-muestra-titulo"><span class="perfil-titulo ${claseTitulo(articulo)}">${escaparHTML(articulo.nombre)}</span></span>`;
}

