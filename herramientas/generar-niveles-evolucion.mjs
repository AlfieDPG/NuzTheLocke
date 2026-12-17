// Genera datos/niveles-evolucion.json: a qué nivel o con qué objeto (piedra, o llevándolo) evoluciona a cada Pokémon el
// suyo anterior, para que «Buscar equipo» no recomiende una evolución que pasa del level cap o para la que falta el
// objeto (js/equipos/evoluciones-juego.js). Los que evolucionan de otra forma (amistad, intercambio...) no salen.
//
//   { niveles: { "2": 16, ... }   (especie: nivel)
//     objetos: { "26": ["thunderstone"], ... }   (especie: con cualquiera de estos)
//     objetosRegion: { "28": ["icestone"], ... } }   (lo mismo, los de una forma regional que cambia)
//
// Sale de pokemon_evolution.csv e items.csv de PokeAPI. Se rehace con:
//   node herramientas/generar-niveles-evolucion.mjs
// solo hace falta cuando salen Pokémon nuevos.

import { writeFileSync } from "node:fs";

const URL_CSV = "https://raw.githubusercontent.com/PokeAPI/pokeapi/master/data/v2/csv/";

async function bajar(archivo) {
  const respuesta = await fetch(URL_CSV + archivo);
  if (!respuesta.ok) throw new Error(`No se ha podido bajar ${archivo} (${respuesta.status})`);
  return (await respuesta.text()).trim().split("\n").slice(1).map((linea) => linea.trim().split(","));
}

const filas = await bajar("pokemon_evolution.csv");
// (como «clave» de js/calculadora/danio.js)
const claves = new Map((await bajar("items.csv")).map((p) => [p[0], p[1].replace(/[^a-z]/g, "")]));

// id, evolved_species_id, trigger, version_group_id (3), is_default, trigger_item_id (5), minimum_level (6), ...,
// held_item_id (9), ..., region_id (24), required_pokemon_form_id, evolved_pokemon_form_id (26)
// La que cuenta es la de siempre, sin región; las regionales que cambian de forma de evolucionar, en
// evoluciones-juego.js (REGIONAL_SIN_NIVEL)
const niveles = {};
for (const p of filas) {
  if (p[6] && !p[24]) niveles[Number(p[1])] = Math.min(niveles[Number(p[1])] || 100, Number(p[6]));
}

// Con objeto. Fuera lo de Leyendas: Arceus (24). Si también hay otra forma sin objeto (en un lugar, por belleza...),
// va según el juego: a mano en evoluciones-juego.js (SEGUN_JUEGO)
const ARCEUS = "24";
// Sus formas no son de una región (Florges, Polteageist, Alcremie, Sinistcha): cualquiera de sus objetos vale
const SIN_REGION = ["671", "855", "869", "1013"];
const objetos = {};
const objetosRegion = {};
const anadir = (donde, especie, objeto) => {
  donde[especie] = [...new Set([...(donde[especie] || []), claves.get(objeto)])];
};
const especies = new Set(filas.map((p) => p[1]));
for (const especie of especies) {
  const suyas = filas.filter((p) => p[1] === especie);
  const regional = (p) => !SIN_REGION.includes(especie) && (Number(p[26]) > 10000 || p[24]);
  const normales = suyas.filter((p) => !regional(p) && p[3] !== ARCEUS);
  if (normales.length && normales.every((p) => p[5] || p[9])) for (const p of normales) anadir(objetos, especie, p[5] || p[9]);
  for (const p of suyas) if (regional(p) && (p[5] || p[9])) anadir(objetosRegion, especie, p[5] || p[9]);
}

writeFileSync(new URL("../datos/niveles-evolucion.json", import.meta.url), JSON.stringify({ niveles, objetos, objetosRegion }));
console.log(`datos/niveles-evolucion.json: ${Object.keys(niveles).length} por nivel, ${Object.keys(objetos).length} con objeto y ${Object.keys(objetosRegion).length} regionales`);
