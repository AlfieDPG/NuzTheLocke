// ---------- Qué puede salir en un intercambio prodigioso ----------
//
// Solo las cuentas, sin pantalla ni partida (la pestaña está en ./intercambio.js). Primero se monta con todo lo que
// hay en el juego (prepararSorteo), luego se piden los que valen con lo elegido (candidatos) y se saca uno (sortear).
//
//   fila: { especie, forma, idForma, region, tipos, total, clase }   una por Pokémon del juego, y otra por cada forma suya
//
// Modos:
//   · cualquiera: todos.
//   · nivel: los que a ese nivel estarían en esa etapa (con 20, un Ivysaur; ni Bulbasaur ni Venusaur).
//   · primera: el primero de una línea que evoluciona.
//   · fuerza: los que suman parecido en sus estadísticas base.

import { DE_FORMA_REGIONAL } from "../equipos/evoluciones-juego.js";

export const MODOS = ["cualquiera", "nivel", "primera", "fuerza"];

// Los que la Pokédex no marca como legendarios y en el juego lo son a todos los efectos: los Ultraentes y las
// Paradojas de las bestias y los espadachines
const COMO_LEGENDARIOS = new Set([793, 794, 795, 796, 797, 798, 799, 803, 804, 805, 806, 1009, 1010, 1020, 1021, 1022, 1023]);

export function esLegendario({ especie, clase }) {
  return clase === "legendario" || clase === "singular" || COMO_LEGENDARIOS.has(especie);
}

// Las que no evolucionan por nivel (piedras, intercambio, amistad...): el nivel al que ya toca tenerlas, según lo
// fuertes que son. Es la cuenta del randomizer cuando las pasa a evolucionar por nivel (js/randomizer/randomizar.js)
const nivelSinNivel = (total) => Math.max(18, Math.min(58, Math.round(total / 12.5 - 6)));

// filas: lo que hay en el juego. familias: { especie: de la que viene }. niveles: { especie: a qué nivel se evoluciona a ella }
export function prepararSorteo({ filas, familias = {}, niveles = {} }) {
  const hay = new Set(filas.map((f) => f.especie));
  const totales = new Map(filas.filter((f) => !f.forma).map((f) => [f.especie, f.total]));
  const conRegion = new Set(filas.filter((f) => f.region).map((f) => `${f.especie}|${f.region}`));
  const padre = (especie) => (hay.has(familias[especie]) ? familias[especie] : 0);

  const hijos = new Map();
  for (const especie of hay) {
    if (!padre(especie)) continue;
    if (!hijos.has(padre(especie))) hijos.set(padre(especie), []);
    hijos.get(padre(especie)).push(especie);
  }
  // En qué evoluciona esa fila: una forma regional, a la de su región (Vulpix de Alola) o a la que solo sale de ella
  // (Meowth de Galar, a Perrserker); la normal, a todas menos a esas
  const hijosDe = (fila) => (hijos.get(fila.especie) || []).filter((hijo) => {
    const solo = DE_FORMA_REGIONAL[hijo];
    if (solo) return solo.includes(fila.idForma);
    return !fila.region || conRegion.has(`${hijo}|${fila.region}`);
  });

  const nivelDesde = new Map(); // especie -> a partir de qué nivel se tiene
  const desde = (especie) => {
    if (!nivelDesde.has(especie)) {
      const deQuien = padre(especie);
      nivelDesde.set(especie, deQuien ? Math.max(desde(deQuien), niveles[especie] || nivelSinNivel(totales.get(especie) || 0)) : 1);
    }
    return nivelDesde.get(especie);
  };
  const raiz = (especie) => {
    let una = especie;
    while (familias[una]) una = familias[una];
    return una;
  };
  return { filas, padre, hijosDe, desde, raiz };
}

const PARECIDOS = 40; // de diferencia en la suma de sus estadísticas base...
const POCOS = 12; // ...o más, hasta que haya al menos estas especies

// Los que pueden salir.
//   dado: { especie, total } del que se da; nivel: el suyo
//   legendarios: que también puedan salir
//   soloTipo: con un locke monotipo, su tipo ("" si no lo es)
//   fuera: líneas que no pueden salir (Set con la primera de cada una), por la norma de repetidos
export function candidatos(sorteo, { modo = "cualquiera", dado, nivel = 1, legendarios = false, soloTipo = "", fuera = new Set() }) {
  const posibles = sorteo.filas.filter((f) =>
    f.especie !== dado.especie &&
    (legendarios || !esLegendario(f)) &&
    (!soloTipo || f.tipos.includes(soloTipo)) &&
    !fuera.has(sorteo.raiz(f.especie))
  );
  if (modo === "primera") return posibles.filter((f) => !sorteo.padre(f.especie) && sorteo.hijosDe(f).length);
  if (modo === "nivel") {
    return posibles.filter((f) => sorteo.desde(f.especie) <= nivel && sorteo.hijosDe(f).every((hijo) => sorteo.desde(hijo) > nivel));
  }
  if (modo === "fuerza") {
    for (let margen = PARECIDOS; ; margen += 20) {
      const cerca = posibles.filter((f) => Math.abs(f.total - dado.total) <= margen);
      if (cuantasEspecies(cerca) >= POCOS || cerca.length === posibles.length) return cerca;
    }
  }
  return posibles;
}

export function cuantasEspecies(lista) {
  return new Set(lista.map((f) => f.especie)).size;
}

// Primero la especie y luego cuál de sus formas: si no, un Rotom (que tiene seis) saldría seis veces más
export function sortear(lista, azar = Math.random) {
  const especies = [...new Set(lista.map((f) => f.especie))];
  const especie = especies[Math.floor(azar() * especies.length)];
  const suyas = lista.filter((f) => f.especie === especie);
  return suyas[Math.floor(azar() * suyas.length)] || null;
}
