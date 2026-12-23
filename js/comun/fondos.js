// ---------- Fondos de la tarjeta de jugador ----------
//
// La tarjeta de «Amigos» (la tuya y la de tus amigos) puede llevar un fondo con dibujo. Cada
// uno elige el suyo en el probador de la Tienda (js/tienda/index.js). Va en el perfil
// (perfiles/{uid}.fondo), que es lo que leen tus amigos; y al pintarlo se vuelve a mirar que de
// verdad lo tenga desbloqueado.
//
//   · De metal (plata, oro, platino): con los logros de conseguir 25, 50 y todos los logros.
//     Lisos, sin dibujos: la chapa de su metal con un brillo que la cruza, en pixel art (ver
//     FONDOS_REGION, abajo).
//   · De tipo (uno por cada uno de los 18): con su logro de tipo (logros.js, «t-fire»...). El
//     dibujo es un mosaico con el icono del tipo (img/fondos/<tipo>.svg, hecho a partir de
//     img/tipos/) del color del tipo: un solo estilo para todos (.fondo-tipo).
//   · De Eevee (uno por Eeveelution y el de Eevee): con los logros de registrarlas (logros.js,
//     «x-vaporeon»... y «x-eeveelutions»). Cada uno con su paisaje en pixel art (ver más abajo).
//   · De la Tienda: se compran con Pokédólares (FONDOS_TIENDA, js/comun/fichas.js).
//   · De región: con el logro de completar esa generación en la colección (FONDOS_REGION).

import { LOGROS, EEVEELUTIONS } from "./logros.js";
import { coloresTipo, tiposEs } from "./tipos.js";
import { t } from "./idioma.js";
import { AL_AZAR, elDeHoy } from "./azar.js";

const URL_PATRONES = new URL("../../img/fondos/", import.meta.url).href;

// Los de metal, con los logros de logros (25, 75, 150 y todos: ver logros.js)
export const FONDOS_METAL = [
  { id: "bronce", nombre: t("Bronce"), logro: "m-25" },
  { id: "plata", nombre: t("Plata"), logro: "m-30" },
  { id: "oro", nombre: t("Oro"), logro: "m-60" },
  { id: "platino", nombre: t("Platino"), logro: "m-todos" }
];

export const FONDOS_TIPO = Object.keys(tiposEs).map((tipo) => ({
  id: `tipo-${tipo}`, nombre: tiposEs[tipo], tipo, logro: `t-${tipo}`
}));

// El de Eevee (las ocho) primero; luego cada Eeveelution
export const FONDOS_EEVEE = [
  { id: "eevee-eevee", nombre: "Eevee", eevee: 133, logro: "x-eeveelutions" },
  ...EEVEELUTIONS.map((eevee) => ({ id: `eevee-${eevee.especie}`, nombre: eevee.nombre, eevee: eevee.numero, logro: `x-${eevee.especie}` }))
];

// Los de la Tienda de «Juegos» (js/comun/fichas.js): se compran con Pokédólares en vez de con un
// logro. El dibujo, en pixel art (ver FONDOS_REGION, abajo). El precio va por lo elaborado que es:
// sencillos (un diseño quieto para la tarjeta: estampado y esquinas), detallados (varias capas) y animados.
// (2026-12-17, pedido: un poco más caros; antes 300, 450 y 700)
const PRECIO_FONDO = { sencillo: 400, detallado: 600, animado: 950 };

// Por familias: con el mismo precio, lo que tiene que ver sale junto en la Tienda (porPrecio, fichas.js)
export const FONDOS_TIENDA = [
  // Sencillos. Campo
  { id: "tienda-hierba", nombre: t("Otoño"), nivel: "sencillo" }, // el id es el de antes («Hierba alta»): lo guardan las compras
  { id: "tienda-bosque", nombre: t("Bosque"), nivel: "sencillo" },
  { id: "tienda-bayas", nombre: t("Huerto de bayas"), nivel: "sencillo" },
  { id: "tienda-cueva", nombre: t("Cueva"), nivel: "sencillo" },
  { id: "tienda-desierto", nombre: t("Desierto"), nivel: "sencillo" },
  { id: "tienda-bambu", nombre: t("Bosque de bambú"), nivel: "sencillo" },
  { id: "tienda-noche", nombre: t("Noche estrellada"), nivel: "sencillo" },
  { id: "tienda-cuaderno", nombre: t("Cuaderno"), nivel: "sencillo" },
  // De Pokémon y de comer
  // Detallados
  { id: "tienda-atardecer", nombre: t("Atardecer"), nivel: "detallado" },
  { id: "tienda-tesoro", nombre: t("Mapa del tesoro"), nivel: "detallado" },
  // De Pokémon
  { id: "tienda-pokedex", nombre: t("Pokédex"), nivel: "detallado" },
  { id: "tienda-safari", nombre: t("Zona Safari"), nivel: "detallado" },
  { id: "tienda-ruinas", nombre: t("Ruinas Alfa"), nivel: "detallado" },
  { id: "tienda-vidriera", nombre: t("Vidriera"), nivel: "detallado" },
  { id: "tienda-estadio", nombre: t("Final de la Liga"), nivel: "detallado" },
  // Por dentro
  { id: "tienda-biblioteca", nombre: t("Biblioteca encantada"), nivel: "detallado" },
  // Animados. Mar y agua
  { id: "tienda-olas", nombre: t("Surf"), nivel: "animado" },
  { id: "tienda-playa", nombre: t("Playa tropical"), nivel: "animado" },
  { id: "tienda-marino", nombre: t("Fondo marino"), nivel: "animado" },
  { id: "tienda-naufragio", nombre: t("Barco hundido"), nivel: "animado" },
  { id: "tienda-koi", nombre: t("Estanque de koi"), nivel: "animado" },
  // Cielo
  { id: "tienda-pompas", nombre: t("Pompas de jabón"), nivel: "animado" },
  { id: "tienda-globos", nombre: t("Globos aerostáticos"), nivel: "animado" },
  { id: "tienda-lavanda", nombre: t("Islas flotantes"), nivel: "animado" }, // el id es el de antes («Campo de lavanda»): lo guardan las compras
  { id: "tienda-espacio", nombre: t("Espacio exterior"), nivel: "animado" },
  { id: "tienda-aurora", nombre: t("Aurora"), nivel: "animado" },
  // Tiempo
  { id: "tienda-nieve", nombre: t("Nevada"), nivel: "animado" },
  { id: "tienda-weavile", nombre: t("Garras en la nieve"), nivel: "animado" },
  { id: "tienda-lluvia", nombre: t("Día de lluvia"), nivel: "animado" },
  { id: "tienda-sol", nombre: t("Baño de sol"), nivel: "animado" },
  { id: "tienda-whimsicott", nombre: t("Viento de algodón"), nivel: "animado" },
  // Campo de noche y flores
  { id: "tienda-luciernagas", nombre: t("Luciérnagas"), nivel: "animado" },
  { id: "tienda-farolillos", nombre: t("Noche de farolillos"), nivel: "animado" },
  { id: "tienda-faro", nombre: t("Faro en la noche"), nivel: "animado" },
  { id: "tienda-cerezos", nombre: t("Cerezos en flor"), nivel: "animado" },
  { id: "tienda-girasoles", nombre: t("Girasoles"), nivel: "animado" },
  { id: "tienda-shaymin", nombre: t("Campo de gracídeas"), nivel: "animado" },
  // Fuego
  { id: "tienda-magma", nombre: t("Magma"), nivel: "animado" },
  // Pokémon
  { id: "tienda-eevee", nombre: t("Eeveelutions"), nivel: "animado" },
  { id: "tienda-medallas", nombre: t("Medallas de gimnasio"), nivel: "animado" },
  { id: "tienda-togepi", nombre: t("Guardería"), nivel: "animado" },
  { id: "tienda-centro", nombre: t("Centro Pokémon"), nivel: "animado" },
  { id: "tienda-tiendapoke", nombre: t("Tienda Pokémon"), nivel: "animado" },
  { id: "tienda-laboratorio", nombre: t("Laboratorio"), nivel: "animado" },
  { id: "tienda-rocket", nombre: t("Guarida Rocket"), nivel: "animado" },
  { id: "tienda-cementerio", nombre: t("Cementerio"), nivel: "animado" },
  { id: "tienda-distorsion", nombre: t("Mundo Distorsión"), nivel: "animado" },
  // Ciudad y ocio
  { id: "tienda-neon", nombre: t("Ciudad de neón"), nivel: "animado" },
  { id: "tienda-casino", nombre: t("Casino"), nivel: "animado" },
  { id: "tienda-tormenta", nombre: t("Feria"), nivel: "animado" }, // el id es el de antes («Tormenta»): lo guardan las compras
  { id: "tienda-plataformas", nombre: t("Plataformas"), nivel: "animado" },
  { id: "tienda-vapor", nombre: t("Tren de vapor"), nivel: "animado" },
  { id: "tienda-relojeria", nombre: t("Relojería"), nivel: "animado" },
  // De comer
  { id: "tienda-sushi", nombre: t("Barra de sushi"), nivel: "animado" }
].map((fondo) => ({ ...fondo, precio: PRECIO_FONDO[fondo.nivel] }));

// Los de región: uno por generación, con el logro de completarla en la colección de huevos de
// «Juegos» (logros.js, «c-gen-1»...). No se compran. El dibujo, un paisaje de cada región.
//
// Los de metal, los de región y los de la Tienda son pixel art dibujado por código: lo pinta
// herramientas/generar-fondos-pixel.mjs, que deja las capas en img/fondos/ y su CSS en
// css/fondos-pixel.css (.fondo-plata, .fondo-region-kanto, .fondo-tienda-hierba...). Llevan además la clase
// fondo-pixel, que dice lo que mide cada píxel y que se amplíen sin suavizar.
export const FONDOS_REGION = [
  ["kanto", "Kanto"], ["johto", "Johto"], ["hoenn", "Hoenn"], ["sinnoh", "Sinnoh"], ["teselia", "Teselia"],
  ["kalos", "Kalos"], ["alola", "Alola"], ["galar", "Galar"], ["paldea", "Paldea"]
].map(([id, nombre], i) => ({ id: `region-${id}`, nombre, region: true, logro: `c-gen-${i + 1}` }));

export const FONDOS = [...FONDOS_METAL, ...FONDOS_TIPO, ...FONDOS_EEVEE, ...FONDOS_TIENDA, ...FONDOS_REGION];

// Los logros que tiene (solo los que existen)
export function logrosDe(perfil) {
  const suyos = (perfil && perfil.logros) || {};
  return LOGROS.filter((logro) => suyos[logro.id]).length;
}

export function desbloqueado(fondo, perfil) {
  if (fondo.precio) return Boolean(((perfil && perfil.compras) || {})[fondo.id]);
  return Boolean(((perfil && perfil.logros) || {})[fondo.logro]);
}

// Lo que pide, para cuando aún no lo tienes: «Logro «Toque de oro»: Consigue 50 logros.»
export function requisito(fondo) {
  if (fondo.precio) return t("En la Tienda de «Juegos», por {n} Pokédólares.", { n: fondo.precio });
  const logro = LOGROS.find((cada) => cada.id === fondo.logro);
  return logro ? t("Logro «{nombre}»: {descripcion}", { nombre: logro.nombre, descripcion: logro.descripcion }) : "";
}

// Lo que pide, en corto, para debajo de la muestra («50 logros»), o "" si no hace falta
export function requisitoCorto(fondo) {
  if (fondo.precio) return t("{n} Pokédólares", { n: fondo.precio });
  const logro = LOGROS.find((cada) => cada.id === fondo.logro);
  if (!logro || logro.tipo) return "";
  if (logro.categoria === "pokedex") return logro.id === "x-eeveelutions" ? t("Las 8 Eeveelutions") : t("Regístralo");
  if (fondo.region) return t("Completa la colección");
  return logro.id === "m-todos" ? t("Todos los logros") : t("{n} logros", { n: logro.meta });
}

// El que lleva puesto ("" si ninguno o si no lo tiene desbloqueado)
export function fondoDe(perfil) {
  if (perfil && perfil.fondo === AL_AZAR) {
    const hoyToca = elDeHoy(FONDOS.filter((cada) => desbloqueado(cada, perfil)), `fondo|${perfil.uid}`);
    return hoyToca ? hoyToca.id : "";
  }
  const fondo = FONDOS.find((cada) => cada.id === (perfil && perfil.fondo));
  return fondo && desbloqueado(fondo, perfil) ? fondo.id : "";
}

// Clase y estilo para el elemento que lo lleva: class="${clase}" style="${estilo}".
// con-fondo: se ve igual con cualquier tema (css/base.css le da los colores de Atardecer y
// css/amigos.css, letra con sombra); cada fondo es opaco, no deja ver el color de la tarjeta.
export function claseFondo(id) {
  const fondo = FONDOS.find((cada) => cada.id === id);
  if (!fondo) return "";
  if (fondo.eevee) return `con-fondo fondo-pixel fondo-eevee fondo-${fondo.id}`;
  if (fondo.tipo) return "con-fondo fondo-tipo";
  return `con-fondo fondo-pixel fondo-${fondo.id}`;
}

export function estiloFondo(id) {
  const fondo = FONDOS.find((cada) => cada.id === id);
  if (!fondo) return "";
  if (!fondo.tipo) return "";
  return `--color-tipo: ${coloresTipo[fondo.tipo]}; --patron: url(${URL_PATRONES}${fondo.tipo}.svg)`;
}
