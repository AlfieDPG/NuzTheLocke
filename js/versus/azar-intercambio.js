// ---------- La habilidad y los ataques al azar del intercambio prodigioso ----------
//
// De dónde se sacan cuando se piden al azar (./intercambio.js): todo lo que hay en el juego, cada cosa igual de probable,
// y fuera lo mismo que deja fuera el randomizer (js/randomizer/vetados.js). Hace falta antes prepararDatos().

import { datos } from "../comun/datos.js";
import { cargarDatosEditor } from "../partida/datos-editor.js";
import { existeEnAnil } from "../partida/escribiranil.js";
import {
  HABILIDADES_NUNCA, HABILIDADES_MALAS, HABILIDADES_NUNCA_EN, ULTIMA_HABILIDAD_BOUNDLESS, ATAQUES_MALOS, ATAQUES_INUTILES,
  ATAQUES_EXCLUSIVOS, ATAQUES_NUNCA_EN
} from "../randomizer/vetados.js";
import { LIMITES, hastaLimite } from "./editor-comun.js";

// En estos, la partida no guarda qué habilidad tiene cada uno, sino cuál de las de su especie: no puede llevar otra
const POR_ESPECIE = new Set(["frlg", "vitro"]);

export const habilidadPorEspecie = (juego) => POR_ESPECIE.has(juego);

// sinMalas: sin las que no hacen nada (la norma «Banear habilidades malas» del randomizer del locke)
export async function habilidadesPosibles(juego, sinMalas = false) {
  if (habilidadPorEspecie(juego)) return [];
  const nunca = new Set([...HABILIDADES_NUNCA, ...(HABILIDADES_NUNCA_EN[juego] || []), ...(sinMalas ? HABILIDADES_MALAS : [])]);
  let esta = (id) => id <= LIMITES[juego].habilidades;
  if (juego === "boundless") esta = (id) => id <= ULTIMA_HABILIDAD_BOUNDLESS;
  if (juego === "anil") esta = (id) => existeEnAnil("habilidades", id);
  if (juego === "bdsp") {
    // Su tabla trae muchas que el juego no usa (sin efecto, o cuelgan el combate): solo las de sus Pokémon
    const { habilidades } = await cargarDatosEditor();
    const suyas = new Set(hastaLimite("pokemon", juego).flatMap((p) => habilidades[p.id] || []).map(([id]) => id));
    esta = (id) => id <= LIMITES[juego].habilidades && suyas.has(id);
  }
  return datos.habilidades.map((h) => h.id).filter((id) => esta(id) && !nunca.has(id));
}

// sinMalos: sin los que no sirven en un locke (la norma «Banear ataques malos»)
export async function ataquesPosibles(juego, sinMalos = false) {
  // (los exclusivos, tampoco: una ROM de antes de poder abrirlos los tiene sin efecto)
  const nunca = new Set([...ATAQUES_MALOS, ...ATAQUES_EXCLUSIVOS, ...(ATAQUES_NUNCA_EN[juego] || []), ...(sinMalos ? ATAQUES_INUTILES : [])]);
  let esta = () => true;
  if (juego === "swsh" || juego === "bdsp") {
    // Los de Switch tienen en sus tablas muchos que ya no se pueden usar: solo los que aprende alguien o enseña una MT
    const { aprende, maquinas } = await cargarDatosEditor();
    const usados = new Set(Object.values(maquinas[juego] || {}));
    for (const lista of Object.values(aprende[juego] || {})) for (const [id] of lista) usados.add(id);
    esta = (id) => usados.has(id);
  }
  return hastaLimite("ataques", juego).map((a) => a.id).filter((id) => esta(id) && !nunca.has(id));
}

// Cuatro distintos, con al menos uno que haga daño (haceDanio(id)), como los del randomizer
export function cuatroAtaques(ids, haceDanio, azar = Math.random) {
  const quedan = ids.slice();
  const sacar = (lista) => quedan.splice(quedan.indexOf(lista[Math.floor(azar() * lista.length)]), 1)[0];
  const cuatro = [];
  while (cuatro.length < 4 && quedan.length) cuatro.push(sacar(quedan));
  const danios = quedan.filter(haceDanio);
  if (!cuatro.some(haceDanio) && danios.length) cuatro[cuatro.length - 1] = sacar(danios);
  return cuatro;
}
