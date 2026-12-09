// Los nombres oficiales en francés e italiano de los Pokémon, ataques, habilidades y objetos (de los CSV de
// PokeAPI), para la web en esos idiomas: datos/nombres-fr.json y datos/nombres-it.json.
//
// Cada archivo es { "nombre en inglés": "nombre en su idioma" }: la web (js/comun/idioma.js) busca por el nombre
// en inglés, que es el que ya tienen todos los datos. Solo los que están en datos/nombres.json. Si dos cosas se
// llaman igual en inglés, manda la primera: Pokémon, luego ataques, habilidades y objetos.
// En portugués no hace falta: los juegos no están en portugués y se usan los nombres en inglés.
//
//   node herramientas/generar-nombres-idiomas.mjs

import { readFileSync, writeFileSync } from "node:fs";

const URL_CSV = "https://raw.githubusercontent.com/PokeAPI/pokeapi/master/data/v2/csv/";
const IDIOMAS = { fr: 5, it: 8 };
const PARTES = [
  ["pokemon", "pokemon_species_names.csv"],
  ["ataques", "move_names.csv"],
  ["habilidades", "ability_names.csv"],
  ["objetos", "item_names.csv"]
];

// Un CSV sencillo (con comillas para los que llevan coma)
function leerCSV(texto) {
  const filas = [];
  for (const linea of texto.split(/\r?\n/).slice(1)) {
    if (!linea) continue;
    const campos = [];
    let actual = "";
    let entreComillas = false;
    for (let i = 0; i < linea.length; i++) {
      const c = linea[i];
      if (c === '"') {
        if (entreComillas && linea[i + 1] === '"') {
          actual += '"';
          i++;
        } else entreComillas = !entreComillas;
      } else if (c === "," && !entreComillas) {
        campos.push(actual);
        actual = "";
      } else actual += c;
    }
    campos.push(actual);
    filas.push(campos);
  }
  return filas;
}

const nuestros = JSON.parse(readFileSync(new URL("../datos/nombres.json", import.meta.url), "utf8"));
const salida = Object.fromEntries(Object.keys(IDIOMAS).map((idioma) => [idioma, {}]));

for (const [parte, archivo] of PARTES) {
  const respuesta = await fetch(URL_CSV + archivo);
  if (!respuesta.ok) throw new Error(`${archivo}: ${respuesta.status}`);
  const filas = leerCSV(await respuesta.text());
  // id -> nombre en cada idioma
  const porIdioma = Object.fromEntries(Object.keys(IDIOMAS).map((idioma) => [idioma, new Map()]));
  for (const [id, lengua, nombre] of filas) {
    for (const [idioma, numero] of Object.entries(IDIOMAS)) if (Number(lengua) === numero) porIdioma[idioma].set(Number(id), nombre);
  }
  for (const cosa of nuestros[parte] || []) {
    if (!cosa.en) continue;
    for (const idioma of Object.keys(IDIOMAS)) {
      const suyo = porIdioma[idioma].get(cosa.id);
      if (suyo && !(cosa.en in salida[idioma])) salida[idioma][cosa.en] = suyo;
    }
  }
}

for (const [idioma, nombres] of Object.entries(salida)) {
  writeFileSync(new URL(`../datos/nombres-${idioma}.json`, import.meta.url), JSON.stringify(nombres));
  console.log(`datos/nombres-${idioma}.json: ${Object.keys(nombres).length} nombres`);
}
