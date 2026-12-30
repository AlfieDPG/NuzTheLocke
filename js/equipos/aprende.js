// Qué ataques puede ponerse cada Pokémon de la partida de un locke, para los consejos de «Para mejorarlo»
// (./analisis.js): las MT que hay en la mochila y puede aprender, y los que aprende subiendo de nivel. Con la ROM
// randomizada, lo que se apuntó al randomizar o al leerla (../comun/randomizados.js); si no está randomizada, lo del
// juego. Si es randomizada y no se apuntó, no se sabe: mejor no decir nada que decir lo del juego original.

import { mtDelLocke, nivelesDelLocke } from "../comun/randomizados.js";
import { completarReglas, juegoDeDatos } from "../randomizer/reglas.js";
import { cargarDatosEditor, GRUPOS } from "../partida/datos-editor.js";
import { OBJETOS_EN } from "../partida/datos-3ds.js";
import { JUEGOS_CON_MOD } from "../versus/leer-mod.js";
import { pedirJSON, URL_API } from "../comun/api.js";

// Si de los ataques que llevan los de la caja menos de estos son de los que aprenden en el juego original, la ROM es
// randomizada aunque el locke no lo diga
const PARTE_ORIGINAL = 0.4;

// Los que aprende por nivel en el juego original: funcion(poke) -> promesa de [[ataque, nivel]] (null: no se sabe)
async function nivelesDelJuego(juego) {
  const deFangame = (aprende) => async (poke) => (await aprende(poke.id)).map((a) => [a.id, a.nivel]);
  if (juego === "vitro") return deFangame((await import("../partida/escribirvitro.js")).aprendeVitro);
  if (juego === "anil") return deFangame((await import("../partida/anil.js")).aprendeAnil);
  if (juego === "boundless") return deFangame((await import("../partida/boundless.js")).aprendeBoundless);
  const delJuego = ((await cargarDatosEditor()).aprende || {})[juego];
  return delJuego ? async (poke) => delJuego[poke.idForma] || delJuego[poke.id] || [] : null;
}

// bolsa: los números de objeto de la mochila (null: no se sabe); pokemon: los de la caja; datosDe(ataque) ->
// { id, es, en, tipo, categoria }; objetoDe(numero) -> { id, es, en }
//   -> { falta: si es una ROM randomizada de la que no se sabe algo (y se puede leer),
//        preparar(pokes): promesa (lo que haya que descargar de ellos),
//        puede(poke, topeNivel) -> [{ ataque, maquina? { nombre }, nivel?, sabe? (ya ha pasado de ese nivel),
//          luego? (por encima del tope) }] o null si no se sabe nada }
export async function aprendeDelLocke(locke, bolsa, pokemon, { datosDe, objetoDe }) {
  const { juego } = locke;
  const deDatos = juegoDeDatos(locke); // (con «Más generaciones», los del juego no valen)
  const [tablaMT, tablaNiveles, original] = await Promise.all([
    mtDelLocke(locke.id).catch(() => null),
    nivelesDelLocke(locke.id).catch(() => null),
    nivelesDelJuego(deDatos).catch(() => null)
  ]);
  const reglas = locke.randomizer ? completarReglas(locke.randomizer.reglas) : null;

  let pareceRandom = false;
  if (!tablaNiveles && !reglas && original) {
    let total = 0;
    let suyos = 0;
    for (const p of pokemon) {
      const lista = new Set((await original(p)).map(([ataque]) => ataque));
      if (!lista.size) continue;
      for (const a of p.ataques || []) {
        if (!a) continue;
        total++;
        if (lista.has(a.id)) suyos++;
      }
    }
    pareceRandom = total >= 4 && suyos / total < PARTE_ORIGINAL;
  }

  // Por nivel
  const nivelesCambiados = reglas ? reglas.ataques.modo !== "no" : pareceRandom;
  const porNivel = tablaNiveles && !tablaNiveles.original
    ? async (poke) => tablaNiveles.de(poke.id)
    : tablaNiveles || !nivelesCambiados ? original : null;

  // Con las MT: cuáles hay y quién las aprende
  const mtCambiadas = reglas ? reglas.mt.ataques || reglas.mt.compat !== "no" : pareceRandom;
  let maquinas = null; // [{ objeto, ataque }]
  let delJuego = false; // quién las aprende, de PokeAPI
  if (bolsa && tablaMT) {
    maquinas = bolsa.map((objeto) => ({ objeto, ataque: tablaMT.ataqueDe(objeto) }));
  } else if (bolsa && !mtCambiadas && GRUPOS[deDatos]) {
    const enseñan = ((await cargarDatosEditor()).maquinas || {})[juego] || {};
    maquinas = bolsa.filter((objeto) => !/^HM/.test(OBJETOS_EN[objeto] || "")).map((objeto) => ({ objeto, ataque: enseñan[objeto] }));
    delJuego = true;
  }
  if (maquinas) {
    const vistas = new Set();
    maquinas = maquinas
      .filter((m) => m.ataque && !vistas.has(m.objeto) && vistas.add(m.objeto))
      .map((m) => ({ objeto: m.objeto, nombre: objetoDe(m.objeto), ataque: datosDe(m.ataque) }));
  }

  const llave = (poke) => poke.idForma || poke.id;
  const listos = new Map(); // llave -> { niveles: [[ataque, nivel]], maquinas: las que aprende }
  async function preparar(pokes) {
    await Promise.all(pokes.map(async (poke) => {
      if (listos.has(llave(poke))) return;
      let suyas = [];
      if (maquinas && maquinas.length && delJuego) {
        const datos = await pedirJSON(`${URL_API}pokemon/${llave(poke)}`).catch(() => null);
        if (!datos) return; // sin conexión: la próxima vez
        const aprende = new Set(datos.moves
          .filter((m) => m.version_group_details.some((d) => d.version_group.name === GRUPOS[juego] && d.move_learn_method.name === "machine"))
          .map((m) => Number((m.move.url.match(/\/(\d+)\/?$/) || [])[1])));
        suyas = maquinas.filter((m) => aprende.has(m.ataque.id));
      } else if (maquinas) {
        suyas = maquinas.filter((m) => tablaMT.aprende(poke.id, m.objeto));
      }
      listos.set(llave(poke), { niveles: porNivel ? await porNivel(poke) : [], maquinas: suyas });
    }));
  }

  function puede(poke, topeNivel) {
    const suyo = listos.get(llave(poke));
    if (!suyo || (!maquinas && !porNivel)) return null;
    const nivel = (poke.partida && poke.partida.nivel) || (poke.entreno && poke.entreno.nivel) || 1;
    const tope = Math.max(topeNivel || 0, nivel);
    const lista = new Map(suyo.maquinas.map((maquina) => [maquina.ataque.id, { ataque: maquina.ataque, maquina }]));
    for (const [id, n] of [...suyo.niveles].sort((a, b) => a[1] - b[1])) {
      if (!id || lista.has(id)) continue;
      lista.set(id, { ataque: datosDe(id), nivel: Math.max(1, n), sabe: n <= nivel, luego: n > tope });
    }
    return [...lista.values()];
  }

  const cambiada = Boolean(reglas) || pareceRandom;
  return {
    falta: cambiada && JUEGOS_CON_MOD.has(juego) && (!porNivel || Boolean(bolsa && !maquinas)),
    preparar,
    puede
  };
}
