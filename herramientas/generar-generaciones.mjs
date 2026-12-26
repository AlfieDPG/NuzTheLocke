// Genera datos/generaciones.json: lo que era distinto en los juegos de cada generación (de la 3.ª a la
// 8.ª) respecto a lo de hoy, para que la calculadora y el análisis de equipos calculen con las reglas de
// cada juego (js/calculadora/generaciones.js):
//
//   { "4": { ataques: { "202": { potencia: 60 }, "242": { ... } },  (número del ataque; tipo, potencia,
//                                                                    clase, precision y prioridad: solo lo distinto)
//            stats: { "25": [35, 55, 30, 50, 40, 90] },             (clave de la Pokédex: las seis base)
//            habilidades: { "94": [26] } }, ... }                   (sin la oculta en la 3.ª y la 4.ª)
//
// Los tipos de los Pokémon no van aquí: los da tiposEnGeneracion (js/comun/tipos.js).
//
// Sale del motor de combate de la propia web (js/lucha/motor.js, Pokémon Showdown, licencia MIT), que
// lleva los datos de todas las generaciones, y de datos/{ataques,pokedex,nombres}.json. Se rehace con:
//   node herramientas/generar-generaciones.mjs
// solo hace falta al rehacer datos/ataques.json o datos/pokedex.json, o al cambiar de motor.

import { readFileSync, writeFileSync } from "node:fs";
import { Dex } from "../js/lucha/motor.js";

const leer = (archivo) => JSON.parse(readFileSync(new URL(`../datos/${archivo}`, import.meta.url), "utf8"));
const nombres = leer("nombres.json");
const ataquesDeHoy = new Map(leer("ataques.json").map((a) => [a.id, a]));
const pokedex = leer("pokedex.json");

const CLASES = { Physical: "fisico", Special: "especial" };
const ORDEN = ["hp", "atk", "def", "spa", "spd", "spe"];
const hoy = Dex.forGen(9);

const datosDeAtaque = (m) => ({
  tipo: m.type.toLowerCase(), potencia: m.basePower, clase: CLASES[m.category],
  precision: m.accuracy === true ? 0 : m.accuracy, prioridad: m.priority
});
const basesDe = (e) => ORDEN.map((k) => e.baseStats[k]);
const tiposDe = (e) => e.types.map((tipo) => tipo.toLowerCase());

// Cada fila de la Pokédex de la web -> su nombre en el motor. Las formas, por ser de la misma especie y
// tener hoy los mismos tipos y estadísticas.
const especiePorNumero = new Map(hoy.species.all().filter((e) => !e.forme && e.num > 0).map((e) => [e.num, e]));
const deLaPokedex = [];
let sinPareja = 0;
for (const fila of pokedex) {
  const base = especiePorNumero.get(fila.numero);
  if (!base) continue;
  const candidatas = [base, ...(base.otherFormes || []).map((nombre) => hoy.species.get(nombre))];
  const iguales = candidatas.filter((e) => String(basesDe(e)) === String(fila.bases) && String(tiposDe(e)) === String(fila.tipos.filter(Boolean)));
  const pareja = fila.normal ? iguales.find((e) => e === base) || iguales[0] : iguales.find((e) => e !== base);
  if (pareja) deLaPokedex.push([fila, pareja.name]);
  else sinPareja++;
}

const idsHabilidad = new Map(nombres.habilidades.map((h) => [h.en.toLowerCase().replace(/[^a-z0-9]/g, ""), h.id]));
const habilidadesDe = (e, conOculta) => Object.entries(e.abilities)
  .filter(([hueco]) => hueco !== "S" && (conOculta || hueco !== "H"))
  .map(([, nombre]) => idsHabilidad.get(nombre.toLowerCase().replace(/[^a-z0-9]/g, "")))
  .filter(Boolean);

const salida = {};
for (let gen = 3; gen <= 8; gen++) {
  const dex = Dex.forGen(gen);
  const ataques = {}, stats = {}, habilidades = {};
  for (const { id, en } of nombres.ataques) {
    if (id >= 10000) continue;
    const suyo = dex.moves.get(en);
    const deHoy = hoy.moves.get(en);
    if (!suyo.exists || !deHoy.exists || suyo.gen > gen || suyo.category === "Status" || !suyo.basePower) continue;
    const a = datosDeAtaque(suyo), b = datosDeAtaque(deHoy);
    const enLaWeb = ataquesDeHoy.get(id);
    // Solo lo que cambió de una generación a otra (y no es ya lo que tiene la web)
    const distinto = Object.fromEntries(Object.entries(a).filter(([k, valor]) => valor !== b[k] && valor !== ((enLaWeb && enLaWeb[k]) ?? 0)));
    if (Object.keys(distinto).length) ataques[id] = enLaWeb ? distinto : a;
  }
  for (const [fila, nombre] of deLaPokedex) {
    const suyo = dex.species.get(nombre);
    const deHoy = hoy.species.get(nombre);
    if (!suyo.exists || suyo.gen > gen) continue;
    if (String(basesDe(suyo)) !== String(basesDe(deHoy))) stats[fila.clave] = basesDe(suyo);
    const antes = habilidadesDe(suyo, gen >= 5);
    if (antes.length && String(antes) !== String(habilidadesDe(deHoy, gen >= 5))) habilidades[fila.clave] = antes;
  }
  salida[gen] = { ataques, stats, habilidades };
  console.log(`${gen}.ª: ${Object.keys(ataques).length} ataques, ${Object.keys(stats).length} estadísticas, ${Object.keys(habilidades).length} habilidades`);
}

const texto = JSON.stringify(salida);
writeFileSync(new URL("../datos/generaciones.json", import.meta.url), texto);
console.log(`datos/generaciones.json: ${(texto.length / 1024).toFixed(0)} KB (${sinPareja} filas de la Pokédex sin pareja en el motor)`);
