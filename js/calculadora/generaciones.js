// Las reglas de cada juego para calcular: los datos de los ataques (Bola Sombra era de potencia 80 y
// física en Rubí), los tipos, las estadísticas base y las habilidades de cada Pokémon como eran en su
// generación. La fórmula de cada una está en ./danio.js (campo.gen).
//
// En un locke con la ROM randomizada, además, los tipos y las estadísticas de TU ROM, los que se
// apuntaron al randomizar o al leerla (js/comun/randomizados.js).
//
//   reglas: { gen (null: las de hoy, también en los fangames), juego (id o null), ataques (Map, como
//             cargarAtaques), deLaRom (si lleva los Pokémon de tu ROM), avisos: [textos],
//             evolucionesAzar, facil (lo que necesita ../equipos/evoluciones-juego.js),
//             tipos(p), bases(p), habilidades(p, lasDeHoy) }
//   p: un Pokémon de la web, con lo de hoy: { id, idForma, imagenForma, tipos, stats }
//
// Lo distinto de cada generación sale de datos/generaciones.json (herramientas/generar-generaciones.mjs).
// La usan la calculadora, «Analizar» y «Buscar equipo»; el juego se elige con ./elegir-juego.js.

import { cargarAtaques } from "./ataques.js";
import { cargarPokedex } from "../pokedex/datos.js";
import { generacionDeJuego } from "../comun/juegos.js";
import { tiposEnGeneracion, coloresTipo } from "../comun/tipos.js";
import { claseEnTercera } from "../comun/efectividad.js";
import { formaDeJuego } from "../comun/formas-juego.js";
import { leerRandomizados } from "../comun/randomizados.js";
import { usuarioActual } from "../comun/nube.js";
import { completarReglas, juegoDeDatos, conMasGeneraciones } from "../randomizer/reglas.js";
import { evolucionesAlAzar, formasRegionales } from "../equipos/evoluciones-juego.js";
import { t } from "../comun/idioma.js";

const URL_DATOS = new URL("../../datos/generaciones.json", import.meta.url);
let distintos = null; // promesa de { "3": { ataques, stats, habilidades }, ... "8" }

function cargarDistintos() {
  if (!distintos) {
    distintos = fetch(URL_DATOS).then((r) => (r.ok ? r.json() : Promise.reject(new Error(`generaciones.json: ${r.status}`))));
    distintos.catch(() => (distintos = null));
  }
  return distintos;
}

let filasPorClave = null; // la Pokédex, por su clave (para el nombre de cada forma)

async function cargarFilas() {
  if (!filasPorClave) filasPorClave = new Map((await cargarPokedex()).map((fila) => [fila.clave, fila]));
  return filasPorClave;
}

const claveDe = (p) => (!p.imagenForma && p.idForma) || p.id;

// ---------- Los Pokémon de una ROM randomizada ----------

// El número que tiene una forma dentro del juego (la 1 de Charizard es la Mega X), o 0 si no se sabe
function numeroDeForma(juego, id, clave) {
  for (let n = 1; n <= 6; n++) if ((formaDeJuego(juego, id, n) || [])[0] === clave) return n;
  const nombre = (filasPorClave.get(clave) || {}).nombre || "";
  if (/\(Mega [YZ]\)/.test(nombre)) return 2;
  return /\((Mega|Primigeni)/.test(nombre) ? 1 : 0;
}

// "1=dragon=78,130,...=181;2=..." -> Map(número -> { tipos, stats, habilidad })
function leerFormas(texto) {
  const formas = new Map();
  for (const una of String(texto || "").split(";").filter(Boolean)) {
    const [numero, tipos, stats, habilidad] = una.split("=");
    const numeros = (stats || "").split(",").map(Number);
    if (tipos && numeros.length === 6) formas.set(Number(numero), { tipos: tipos.split("/"), stats: numeros, habilidad: Number(habilidad) || 0 });
  }
  return formas;
}

// Lo de tu ROM de un Pokémon o de una forma suya: { tipos, stats, habilidad? }, o null si no se sabe
function deLaRom(especies, juego, p) {
  const suyo = especies && especies[p.id];
  if (!suyo || p.imagenForma) return null; // (Arceus y Silvally de un tipo: el de su tabla o su disco)
  const clave = claveDe(p);
  if (clave === p.id) return suyo;
  if (suyo.formas === undefined) return null;
  const forma = leerFormas(suyo.formas).get(numeroDeForma(juego, p.id, clave));
  if (forma) return forma;
  // La que no viene apuntada es igual que su especie en tu ROM (los colores de Vivillon...)
  const [una, normal] = [filasPorClave.get(clave), filasPorClave.get(p.id)];
  return una && normal && String([una.tipos, una.bases]) === String([normal.tipos, normal.bases]) ? suyo : null;
}

// ---------- Los ataques ----------

// gen: la del juego; genDatos: la de los datos de los ataques (el randomizer puede ponerles los de otra)
function ataquesDe(deHoy, cambios, gen, genDatos) {
  const suyos = (cambios[genDatos] || {}).ataques;
  if (!suyos && gen !== 3) return deHoy;
  const ataques = new Map(deHoy);
  for (const [id, suyo] of Object.entries(suyos || {})) ataques.set(Number(id), { ...(deHoy.get(Number(id)) || {}), id: Number(id), ...suyo });
  // En la 3.ª, que un ataque sea físico o especial depende de su tipo
  if (gen === 3) for (const [id, a] of ataques) if (a.clase !== claseEnTercera(a.tipo)) ataques.set(id, { ...a, clase: claseEnTercera(a.tipo) });
  return ataques;
}

// ---------- Las reglas ----------

// «Más generaciones» (Negro 2 / Blanco 2 con lo de la 6.ª a la 9.ª): los Pokémon, los ataques y los números del combate (los
// críticos, la parálisis) de siempre son los de la 5.ª; lo nuevo, los tipos y la tabla de tipos, los de hoy
const GEN_DE_LA_MEZCLA = 5;
const ULTIMA_HABILIDAD_DE_LA_5 = 164;

function ataquesDeLaMezcla(deHoy, cambios, genDatos) {
  const ataques = new Map(ataquesDe(deHoy, cambios, genDatos, genDatos));
  for (const [id, a] of ataques) if ((deHoy.get(id) || {}).tipo === "fairy") ataques.set(id, { ...a, tipo: "fairy" });
  return ataques;
}

// numeros: la generación de los números del combate, si no es la de las reglas
function montar({ gen, juego, ataques, cambios = {}, especies = null, avisos = [], numeros = null, mas = {} }) {
  const suyos = cambios[gen || numeros] || { stats: {}, habilidades: {} };
  return {
    gen, numeros, juego, ataques, avisos, deLaRom: Boolean(especies),
    evolucionesAzar: false, facil: null, ...mas,
    tipos(p) {
      const rom = deLaRom(especies, juego, p);
      const tipos = rom && rom.tipos.filter((tipo) => coloresTipo[tipo]);
      return tipos && tipos.length ? tipos : tiposEnGeneracion((p.tipos || []).filter(Boolean), gen, claveDe(p));
    },
    bases(p) {
      const rom = deLaRom(especies, juego, p);
      return rom ? rom.stats : suyos.stats[claveDe(p)] || p.stats;
    },
    // lasDeHoy: [{ id, oculta }] -> los números de las que podía tener (sin la oculta hasta la 4.ª). Con las
    // habilidades al azar no se sabe cuáles son, menos en las megas, que solo tienen una
    habilidades(p, lasDeHoy) {
      const rom = deLaRom(especies, juego, p);
      if (rom && rom.habilidad) return [rom.habilidad];
      const deAntes = suyos.habilidades[claveDe(p)];
      if (deAntes && numeros) return [...deAntes, ...lasDeHoy.map((h) => h.id).filter((h) => h > ULTIMA_HABILIDAD_DE_LA_5 && !deAntes.includes(h))];
      return deAntes || lasDeHoy.filter((h) => !(gen && gen < 5 && h.oculta)).map((h) => h.id);
    }
  };
}

// Las de un juego de la web (js/comun/juegos.js); sin él, las de hoy
export async function reglasDelJuego(juego = null) {
  const gen = generacionDeJuego(juego);
  const [deHoy, cambios] = await Promise.all([cargarAtaques(), gen ? cargarDistintos() : {}, cargarFilas()]);
  return montar({ gen, juego: juego || null, ataques: ataquesDe(deHoy, cambios, gen, gen), cambios });
}

// Las de un locke: las de su juego y, si tu ROM está randomizada y se sabe cómo quedó, con sus Pokémon
export async function reglasDelLocke(locke) {
  const juego = juegoDeDatos(locke) || null; // (con «Más generaciones», no el suyo)
  const gen = generacionDeJuego(juego);
  const usuario = usuarioActual();
  const [deHoy, cambios, especies] = await Promise.all([
    cargarAtaques(),
    cargarDistintos(),
    usuario ? leerRandomizados(locke.id, usuario.uid).catch((error) => console.warn("No se ha podido leer lo de tu ROM", error)) : null,
    cargarFilas()
  ]);
  const suyas = especies && Object.keys(especies).length ? especies : null;
  const random = locke.randomizer ? completarReglas(locke.randomizer.reglas) : null;
  const avisos = [];
  if (random && !suyas && (random.tipos.modo !== "no" || random.stats.modo !== "no")) {
    avisos.push(t("No sé cómo ha quedado tu ROM: los tipos y las estadísticas son los del juego"));
  }
  if (random && random.movimientos.azar) avisos.push(t("Los datos de los ataques son los del juego, no los de tu ROM"));
  const mezcla = conMasGeneraciones(locke);
  const deAtaques = random && random.movimientos.generacion;
  return montar({
    gen, juego, cambios, especies: suyas, avisos, numeros: mezcla ? GEN_DE_LA_MEZCLA : null,
    ataques: mezcla ? ataquesDeLaMezcla(deHoy, cambios, deAtaques || GEN_DE_LA_MEZCLA) : ataquesDe(deHoy, cambios, gen, deAtaques || gen),
    mas: { evolucionesAzar: evolucionesAlAzar(locke), facil: random ? random.evoluciones : null }
  });
}

// «Reglas de la 4.ª generación», para ponerlo al lado del juego ("": las de hoy)
export function textoDeReglas(reglas) {
  if (!reglas) return "";
  const { gen: n, deLaRom: rom, avisos } = reglas;
  const base = n ? (rom ? t("Reglas de la {n}.ª generación, con los Pokémon de tu ROM", { n }) : t("Reglas de la {n}.ª generación", { n })) : rom ? t("Con los Pokémon de tu ROM") : "";
  return [base, ...avisos].filter(Boolean).join(". ");
}

// ---------- Para el análisis de equipos ----------

// Una copia del Pokémon con los tipos y las estadísticas base de su juego
export function pokemonDelJuego(p, reglas) {
  return reglas ? { ...p, tipos: reglas.tipos(p), stats: reglas.bases(p) } : p;
}

const convertidos = new WeakMap(); // reglas -> { filas, formas }

// El contexto del análisis (../equipos/analizar.js, cargarContexto) con las reglas de un juego
export function contextoDelJuego(contexto, reglas) {
  if (!reglas) return contexto;
  if (!convertidos.has(reglas)) {
    const filas = new Map();
    for (const [clave, fila] of contexto.filas) {
      const p = { id: fila.numero, idForma: clave, tipos: fila.tipos, stats: fila.bases };
      // (total: el del juego original, con el que el randomizer pone los niveles de las evoluciones)
      filas.set(clave, { ...fila, tipos: reglas.tipos(p), bases: reglas.bases(p), total: (fila.bases || []).reduce((a, b) => a + b, 0) });
    }
    convertidos.set(reglas, { filas, formas: formasRegionales(filas) });
  }
  const { ataques, juego, gen, evolucionesAzar, facil } = reglas;
  return { ...contexto, ...convertidos.get(reglas), ataques, juego, gen, evolucionesAzar, facil };
}
