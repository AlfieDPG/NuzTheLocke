// ---------- Una casilla del equipo de la partida ----------
//
// La cara de cada Pokémon en las tarjetas de «Lockes» y en la ficha de cada jugador, dentro del locke. Si lleva un
// objeto, en la esquina de abajo a la derecha, en un circulito: ahora quitado (VER_OBJETOS, en js/comun/lockes.js).

import { caraDePokemon } from "../comun/elegir-equipo.js";
import { imagenConRespaldo, urlsIconoObjeto } from "../comun/imagenes.js";
import { datos, buscarPorNombreIngles } from "../comun/datos.js";
import { icono } from "../comun/iconos.js";
import { escaparHTML } from "../comun/utilidades.js";
import { t, nombre } from "../comun/idioma.js";
import { VER_OBJETOS } from "../comun/lockes.js";
import { OBJETOS_EN } from "../partida/datos-3ds.js";

const URL_MT = "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/items/tm-normal.png";

// p.objeto: su número en OBJETOS_EN (0 o nada: no lleva). Los que no tienen dibujo (los propios de un hack), con un
// icono: está siempre debajo y solo se ve si no carga ninguna imagen.
function objetoDe(p) {
  if (!VER_OBJETOS || !p.objeto) return "";
  const en = OBJETOS_EN[p.objeto] || "";
  const ficha = en && datos && buscarPorNombreIngles(datos.objetos, en);
  const titulo = (ficha && nombre(ficha)) || en || t("Objeto");
  const urls = !en ? [] : /^(TM|HM|TR)\d/.test(en) ? [URL_MT] : urlsIconoObjeto(en);
  return `<span class="poke-objeto" title="${escaparHTML(titulo)}">${
    urls.length ? imagenConRespaldo(urls, `alt="${escaparHTML(titulo)}" loading="lazy" draggable="false" data-quitar-si-falla`) : ""
  }${icono("objeto")}</span>`;
}

export function casillasDeEquipo(equipo) {
  return Array.from({ length: 6 }, (_, i) =>
    equipo[i]
      ? `<span class="locke-tarjeta-poke ${VER_OBJETOS && equipo[i].objeto ? "con-objeto" : ""}">${caraDePokemon(equipo[i])}${objetoDe(equipo[i])}</span>`
      : `<span class="locke-tarjeta-poke hueco"></span>`
  ).join("");
}
