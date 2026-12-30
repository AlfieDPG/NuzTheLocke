// Qué evoluciones se pueden conseguir en cada juego, para no recomendar evolucionar a algo que allí
// no existe (un Primeape no llega a Annihilape en Diamante Brillante) ni a la evolución de otra
// forma (un Meowth de Galar no evoluciona a Persian, sino a Perrserker).
//
// contexto: el del análisis, con { juego (id de js/comun/juegos.js o null), evolucionesAzar (el
// randomizer del locke les cambia las evoluciones: entonces no se sabe), formas (Map
// "número|región" -> fila de la Pokédex), familias, requisitos (datos/niveles-evolucion.json), topeNivel (el
// level cap, o null), tengo (Set con las claves de los objetos que hay en la partida; null: no se sabe), facil (las
// normas de evoluciones del randomizer, si las facilita: js/randomizer/reglas.js) }

// El último número de la Pokédex Nacional que hay en cada juego
const ULTIMA = {
  frlg: 386, hgss: 493, dp: 493, platino: 493, bdsp: 493, bw: 649, b2w2: 649, boundless: 1025,
  xy: 721, oras: 721, sm: 802, usum: 807, swsh: 898
};

// Las que en ese juego no se pueden hacer aunque la especie exista
const IMPOSIBLES = {
  // Sin reloj: Eevee no llega a Espeon ni a Umbreon
  frlg: [196, 197],
  // Sin los sitios especiales de Sinnoh: Magnezone, Probopass, Leafeon y Glaceon
  hgss: [462, 476, 470, 471]
};

// Las que solo salen de una forma regional: su número -> las claves de esa forma en la Pokédex
export const DE_FORMA_REGIONAL = {
  862: [10175], // Obstagoon, de Linoone de Galar
  863: [10161], // Perrserker, de Meowth de Galar
  864: [10173], // Cursola, de Corsola de Galar
  865: [10166], // Sirfetch'd, de Farfetch'd de Galar
  866: [10168], // Mr. Rime, de Mr. Mime de Galar
  867: [10179], // Runerigus, de Yamask de Galar
  903: [10235], // Sneasler, de Sneasel de Hisui
  904: [10234], // Overqwil, de Qwilfish de Hisui
  980: [10253] // Clodsire, de Wooper de Paldea
};

// Las que en unos juegos piden un objeto y en otros no (un lugar, la belleza...): el objeto y en qué juegos
const SEGUN_JUEGO = {
  350: ["prismscale", ["bw", "b2w2", "boundless", "xy", "sm", "usum", "swsh"]],
  462: ["thunderstone", ["swsh"]], 470: ["leafstone", ["swsh"]], 471: ["icestone", ["swsh"]], 738: ["thunderstone", ["swsh"]]
};

// Las que, siendo de una forma regional, no evolucionan por nivel aunque la normal sí: Raichu y Persian de
// Alola, Slowbro de Galar, Electrode de Hisui y Darmanitan de Galar
const REGIONAL_SIN_NIVEL = [28, 53, 80, 101, 555];

const REGION = /\((Alola|Galar|Hisui|Paldea)\b/;

// La región de una fila de la Pokédex («Meowth (Galar)» -> "Galar") o ""
export function regionDeFila(fila) {
  const encontrada = REGION.exec((fila && fila.es) || "");
  return encontrada ? encontrada[1] : "";
}

// (total: el del juego original, si las estadísticas de la fila son las de una ROM randomizada)
const suma = (fila) => (fila && fila.total) || ((fila && fila.bases) || []).reduce((a, b) => a + b, 0);

// Lo que pide una evolución en su partida: { nivel (0: no es por nivel), objetos (con cualquiera de estos; null: ninguno) }.
// Si el randomizer las facilita, como lo hace él (randomizarEvoluciones en js/randomizer/randomizar.js): los niveles,
// con tope, y las de objeto, también por nivel (o: las dos cosas valen)
export function requisitoDeEvolucion(contexto, poke, hijo) {
  const { juego, requisitos, facil, familias = {}, filas } = contexto;
  const { niveles = {}, objetos = {}, objetosRegion = {} } = requisitos || {};
  const region = regionDeFila(filas.get(poke.idForma) || filas.get(poke.id));
  const [segun, juegos] = SEGUN_JUEGO[hijo] || [];
  const suyos = (region && objetosRegion[hijo]) || objetos[hijo] || (segun && juegos.includes(juego) ? [segun] : null);
  let nivel = region && REGIONAL_SIN_NIVEL.includes(hijo) ? 0 : niveles[hijo] || 0;
  const total = suma(filas.get(hijo));
  const hijos = Object.keys(familias).filter((h) => familias[h] === poke.id);
  // (con varias evoluciones, el randomizer no siempre puede: entonces, con su objeto)
  if (suyos && facil && facil.objetos && hijos.length === 1) nivel = Math.max(18, Math.min(58, Math.round(total / 12.5 - 6)));
  if (nivel && facil && facil.niveles) {
    const sigue = Object.values(familias).includes(hijo);
    nivel = Math.min(nivel, familias[poke.id] ? (total >= 600 ? 45 : 36) : sigue ? 24 : total >= 500 ? 36 : 30);
  }
  return { nivel, objetos: suyos };
}

// Si ya se puede: con el nivel (sin pasar del level cap) o con un objeto de los que hay
function yaPuede({ nivel, objetos }, { topeNivel, tengo }) {
  const porNivel = nivel > 0 && (!topeNivel || nivel <= topeNivel);
  if (objetos) return porNivel || !tengo || objetos.some((o) => tengo.has(o));
  return !nivel || porNivel;
}

// La fila con la que se analiza su evolución número «hijo», o null si en su juego no puede
// evolucionar a eso. poke: { id, idForma }
export function filaDeEvolucion(contexto, poke, hijo) {
  const { juego, evolucionesAzar, filas, formas } = contexto;
  if (evolucionesAzar) return null;
  if (juego && ULTIMA[juego] && hijo > ULTIMA[juego]) return null;
  if (juego && (IMPOSIBLES[juego] || []).includes(hijo)) return null;
  const suya = filas.get(poke.idForma) || filas.get(poke.id);
  const region = regionDeFila(suya);
  if (!yaPuede(requisitoDeEvolucion(contexto, poke, hijo), contexto)) return null;
  const solo = DE_FORMA_REGIONAL[hijo];
  if (solo) return solo.includes(poke.idForma) ? filas.get(hijo) || null : null;
  if (!region) return filas.get(hijo) || null;
  // Una forma regional evoluciona a la de su región (Vulpix de Alola -> Ninetales de Alola); si esa
  // no existe, no evoluciona a eso (Meowth de Galar -> Persian, no)
  return (formas && formas.get(`${hijo}|${region}`)) || null;
}

// Las formas regionales de la Pokédex por número y región, para filaDeEvolucion
export function formasRegionales(filas) {
  const formas = new Map();
  for (const fila of filas.values()) {
    const region = regionDeFila(fila);
    if (region && fila.numero) formas.set(`${fila.numero}|${region}`, fila);
  }
  return formas;
}

// Si el randomizer de un locke cambia las evoluciones (entonces no se sabe a qué evoluciona cada uno)
export function evolucionesAlAzar(locke) {
  const evoluciones = locke && locke.randomizer && locke.randomizer.reglas && locke.randomizer.reglas.evoluciones;
  return Boolean(evoluciones && evoluciones.modo && evoluciones.modo !== "no");
}
