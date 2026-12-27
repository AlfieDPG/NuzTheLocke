// ---------- Una dirección por juego (nuzthelocke.es/level-caps/platino) ----------
//
// Para que se encuentren en Google, los level caps de cada juego tienen su propia dirección. No es otra web: son
// copias de index.html que hace herramientas/publicar.mjs al publicar, con su título y su descripción, y abren la
// web de siempre en «Level caps» con ese juego ya elegido. En cuanto se va a otra sección, la dirección vuelve a
// ser la normal (/#rutas).
//
// Solo existen en la web publicada: en Live Server no hay esas copias.
//
// OJO: la dirección sale del nombre en español (js/comun/juegos.js). Si se le cambia el nombre a un juego, su
// dirección cambia y la que ya tenga Google deja de valer.

import { JUEGOS } from "./juegos.js";

const CARPETA = "level-caps";
const VISTA = "levelcaps";

// «Pokémon GS Vitro» -> «gs-vitro»
function trozo(juego) {
  return juego.es.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/^pokemon /, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

// "/level-caps/platino" (o null si no es un juego de la web)
export function direccionDeLevelCaps(idJuego) {
  const juego = JUEGOS.find((cada) => cada.id === idJuego);
  return juego ? `/${CARPETA}/${trozo(juego)}` : null;
}

// «Pokémon Platino» (los fangames ya lo llevan en el nombre)
export function nombreLargo(juego) {
  return juego.es.startsWith("Pokémon") ? juego.es : `Pokémon ${juego.es}`;
}

export function tituloDeLevelCaps(juego) {
  return `Level caps de ${nombreLargo(juego)} para tu Nuzlocke · NuzTheLocke`;
}

// Si la dirección en la que se está es la de un juego: { vista, juego }. Si no, null
export function paginaDeJuego() {
  if (location.hash) return null;
  const camino = location.pathname.replace(/(\.html|\/)$/, "");
  const juego = JUEGOS.find((cada) => direccionDeLevelCaps(cada.id) === camino);
  return juego ? { vista: VISTA, juego: juego.id } : null;
}

// Al elegir otro juego estando en la dirección de uno: la dirección pasa a ser la del nuevo (así, al recargar o al
// copiarla, es la de lo que se ve). Con unos personalizados, la normal
export function cambiarPaginaDeJuego(idJuego) {
  const pagina = paginaDeJuego();
  if (!pagina || pagina.juego === idJuego) return;
  history.replaceState(history.state, "", direccionDeLevelCaps(idJuego) || `/#${VISTA}`);
  ponerTitulo();
}

// El título de la pestaña: el del juego si se está en su dirección; si no, el de la web (las páginas de los juegos
// lo llevan apuntado en data-web: el suyo es otro)
let tituloDeLaWeb = "";

export function ponerTitulo() {
  if (!tituloDeLaWeb) tituloDeLaWeb = document.querySelector("title").dataset.web || document.title;
  const pagina = paginaDeJuego();
  const titulo = pagina ? tituloDeLevelCaps(JUEGOS.find((cada) => cada.id === pagina.juego)) : tituloDeLaWeb;
  if (document.title !== titulo) document.title = titulo;
}

// «Atrás» hasta la dirección de un juego después de haber recargado en otra sección: la página abierta es la normal,
// que no lleva <base>, y desde /level-caps/ no encontraría sus imágenes. Hay que cargar la del juego
export function faltaCargarSuPagina() {
  return Boolean(paginaDeJuego()) && !document.querySelector("base");
}
