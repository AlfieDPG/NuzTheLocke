// ---------- Lucha: el combate, con el motor de Showdown ----------
//
// Cada navegador lleva el combate entero (js/lucha/motor.js) con la semilla de la lucha y le va
// metiendo las elecciones de los dos, turno a turno, según llegan de Firestore (js/comun/luchas.js).
// El motor es determinista: con la misma semilla y las mismas elecciones, el mismo combate.
//
//   const combate = new Combate(lucha);
//   combate.necesitan()            // ["p1", "p2"], ["p2"] o [] (nadie: terminado)
//   combate.aplicar({ p1: "move 1", p2: "switch 3" })   // las de los que necesitan, a la vez
//   combate.peticion("p1")         // lo que puede elegir p1 ahora (la «request» de Showdown)
//   combate.lineasNuevas()         // lo que ha pasado desde la última vez (protocolo de Showdown)
//
// Formato: «Custom Game» de la generación (sin cláusulas: en un locke vale todo), con vista previa de
// los equipos (los 6 contra los 6; ahí cada uno elige con quién empieza) salvo que quien reta la
// quite: entonces sale el primero de cada equipo y no se ve el del rival hasta que va saliendo.
// Nivel 50: se les pone aquí a los equipos (la regla «Adjust Level» del motor no se aplica antes de
// empezar).

import { Battle, Teams, Dex, toID, VERSION as VERSION_MOTOR } from "./motor.js";
import { anadirPropiosAlMotor, VERSION_PROPIOS, nombresPropios } from "./propios.js";

// Los ataques y habilidades propios de Pokémon Añil, con sus efectos (./propios.js)
anadirPropiosAlMotor(Dex);

// La que se apunta en cada lucha: la del motor y la de los propios («0.10.12+anil1»)
const VERSION = `${VERSION_MOTOR}+${VERSION_PROPIOS}`;

export { VERSION, Dex, toID };

// ¿Puede descuadrarse este combate con la versión de ahora? Solo si cambia el motor o, si sus
// equipos llevan algo propio de Pokémon Añil, la versión de sus efectos
export function versionDistinta(lucha) {
  if (!lucha.motor || lucha.motor === VERSION) return false;
  const [motor, propios = ""] = lucha.motor.split("+");
  if (motor !== VERSION_MOTOR) return true;
  if (propios === VERSION_PROPIOS) return false;
  const pastes = Object.values(lucha.equipos || {}).join("\n");
  return nombresPropios().some((nombre) => pastes.includes(nombre));
}

// La semilla del combate: las dos mitades (la de quien reta y la de quien acepta), mezcladas
export function semillaDe(lucha) {
  const { a = [0, 0, 0, 0], b = [0, 0, 0, 0] } = lucha.semilla || {};
  return a.map((numero, i) => (numero ^ b[i]) & 0xffff);
}

export const GENERACIONES = [1, 2, 3, 4, 5, 6, 7, 8, 9];

// "gen4customgame@@@Team Preview": hasta la 4.ª no la traen; desde la 5.ª, sí, y para
// quitarla hay que decirlo ("@@@!Team Preview")
// Sin tera (solo cuenta en la 9.ª): la regla «Terastal Clause» del motor
// Dobles: «gen9doublescustomgame» (desde la 3.ª)
// DBPR: el motor no tiene «Custom Game» suyo (con «gen8bdspcustomgame», el de las luchas de antes, acababa usando las
// reglas de la 9.ª, con tera y todo), así que van con el de la 8.ª sin Dinamax, que DBPR no tiene
export const GEN_DOBLES = 3;

export function formatoDe(gen, variante = "", vistaPrevia = true, tera = true, dobles = false) {
  const conDobles = dobles && gen >= GEN_DOBLES;
  const base = `gen${gen}${conDobles ? "doubles" : ""}customgame`;
  const deSerie = gen >= 5;
  const reglas = [];
  if (vistaPrevia && !deSerie) reglas.push("Team Preview");
  if (!vistaPrevia && deSerie) reglas.push("!Team Preview");
  if (!tera && gen === 9) reglas.push("Terastal Clause");
  if (variante === "bdsp") reglas.push("Dynamax Clause");
  return reglas.length ? `${base}@@@${reglas.join(",")}` : base;
}

export function genDe(formato) {
  return Number((/^gen(\d)/.exec(formato || "") || [])[1]) || 9;
}

export function esDBPR(formato) {
  return /bdsp|Dynamax Clause/.test(formato || "");
}

// ¿Es un combate doble?
export function esDoble(formato) {
  return /^gen\ddoubles/.test(formato || "");
}

// El formato de un juego de los lockes (js/comun/juegos.js): DBPR tiene su propio modo
export function formatoDeJuego(juego, gen, vistaPrevia = true, dobles = false) {
  return juego === "bdsp" ? formatoDe(8, "bdsp", vistaPrevia, true, dobles) : formatoDe(gen || 9, "", vistaPrevia, true, dobles);
}

function dexDe(formato) {
  return Dex.forGen(genDe(formato));
}

// Un equipo (paste) revisado para el combate: { sets, problemas: [texto], vale }
// Los Pokémon que el motor no conoce no pueden luchar; los ataques que no conoce se quitan.
// nivel: "tal" o "50"
export function revisarEquipo(paste, formato, nivel = "tal") {
  const dex = dexDe(formato);
  const problemas = [];
  let sets = [];
  try {
    sets = Teams.import(paste || "") || [];
  } catch (error) {
    sets = [];
  }
  // «posicion»: la que tenía en el paste, que es la de sus caras (lucha.caras), aunque se quite alguno
  sets = sets.slice(0, 6).map((set, posicion) => ({ ...set, posicion })).filter((set) => {
    const especie = dex.species.get(set.species);
    if (!especie.exists) {
      problemas.push({ clave: "especie", nombre: set.species || set.name || "?" });
      return false;
    }
    set.moves = (set.moves || []).filter((ataque) => {
      const existe = dex.moves.get(ataque).exists;
      if (!existe) problemas.push({ clave: "ataque", nombre: ataque, de: set.name || set.species });
      return existe;
    });
    // Sin ataques el motor no deja empezar: Combate, como los Pokémon de los juegos sin nada
    if (!set.moves.length) {
      problemas.push({ clave: "sin-ataques", nombre: set.name || set.species });
      set.moves = ["Struggle"];
    }
    if (nivel === "50") set.level = 50;
    if (!set.level) set.level = 100;
    return true;
  });
  return { sets, problemas, vale: sets.length > 0 };
}

// Los tipos y estadísticas del randomizer de cada jugador (lucha.random, ver js/comun/randomizados.js):
// { uid: { "6": "fire/water|78,84,78,109,85,100|1=dragon=78,130,...=181" } }
//   -> Map(número -> { tipos: ["Fire", "Water"], stats, formas: Map(número de la forma -> { tipos, stats, habilidad }) })
// Sin la tercera parte (las luchas de antes), no hay «formas»: ahí las formas y las megas luchan con las del juego
// El motor numera mal algunas habilidades de la 9.ª generación: estas, por su nombre («»: las que solo valen en un Pokémon)
const HABILIDADES_9 = {
  284: "Vessel of Ruin", 286: "Tablets of Ruin", 287: "Beads of Ruin", 299: "Mind's Eye", 300: "Supersweet Syrup",
  301: "Hospitality", 302: "Toxic Chain", 303: "", 304: "", 305: "", 306: "", 307: "Poison Puppeteer"
};
function habilidadDelMotor(dex, numero) {
  if (!numero) return "";
  if (numero in HABILIDADES_9) return HABILIDADES_9[numero];
  return (dex.abilities.all().find((cada) => cada.num === numero) || {}).name || "";
}

function unRandom(dex, tipos, stats, habilidad = "") {
  const numeros = (stats || "").split(",").map(Number);
  if (!tipos || numeros.length !== 6 || numeros.some((n) => !Number.isInteger(n) || n < 1 || n > 255)) return null;
  const nombres = tipos.split("/").map((tipo) => dex.types.get(tipo)).filter((tipo) => tipo.exists).map((tipo) => tipo.name).slice(0, 2);
  return nombres.length ? { tipos: nombres, stats: numeros, habilidad: habilidadDelMotor(dex, Number(habilidad)) } : null;
}

function randomDe(lucha, uid, dex) {
  const mapa = new Map();
  for (const [numero, texto] of Object.entries(((lucha.random || {})[uid]) || {})) {
    const [tipos, stats, formas] = String(texto || "").split("|");
    const dato = unRandom(dex, tipos, stats);
    if (!dato) continue;
    if (formas !== undefined) {
      dato.formas = new Map();
      for (const una of formas.split(";").filter(Boolean)) {
        const [forma, ...suyo] = una.split("=");
        const datoForma = unRandom(dex, ...suyo);
        if (datoForma) dato.formas.set(Number(forma), datoForma);
      }
    }
    mapa.set(Number(numero), dato);
  }
  return mapa;
}

// Lo de una especie o forma concreta («Charizard-Mega-X»), o null si lucha con lo del juego. El motor da las formas de cada
// especie en el orden de los juegos (formeOrder). La que no viene apuntada es que es igual que su especie (Vivillon...)
function datoDe(dato, especie, dex) {
  if (!dato.formas) return especie.forme ? null : dato;
  const base = dex.species.get(especie.baseSpecies);
  const orden = (base.formeOrder || [base.name, ...(base.otherFormes || [])]).map(toID);
  if (orden[0] === especie.id) return dato;
  const suya = orden.findIndex((id, i) => id === especie.id && dato.formas.has(i));
  if (suya > 0) return dato.formas.get(suya);
  if (!especie.forme) return dato;
  const como = (cada) => JSON.stringify([cada.types, cada.baseStats]);
  return como(dex.species.get(especie.id)) === como(base) ? dato : null;
}

// La especie del motor con otros tipos y estadísticas base (y la habilidad, si solo puede tener una: las megas). La del
// motor no se toca (es de todos): se hace una copia con lo cambiado
function conRandom(original, dato) {
  const [hp, atk, def, spa, spd, spe] = dato.stats;
  return Object.create(original, {
    types: { value: dato.tipos, enumerable: true },
    baseStats: { value: { hp, atk, def, spa, spd, spe }, enumerable: true },
    bst: { value: hp + atk + def + spa + spd + spe, enumerable: true },
    ...(dato.habilidad ? { abilities: { value: { 0: dato.habilidad }, enumerable: true } } : {})
  });
}

// Un Pokémon del motor con lo de la ROM randomizada de su dueño, que se queda también al cambiar de Pokémon y, si vienen
// sus formas, al megaevolucionar o cambiar de forma en mitad del combate
function ponerRandom(pokemon, dato, dex) {
  let suya = () => conRandom(pokemon.baseSpecies, dato);
  if (dato.formas) {
    const { num } = pokemon.baseSpecies;
    const hechas = new Map();
    suya = (especie) => {
      if (especie.num !== num) return especie;
      if (!hechas.has(especie.id)) {
        const datoSuyo = datoDe(dato, especie, dex);
        hechas.set(especie.id, datoSuyo ? conRandom(especie, datoSuyo) : especie);
      }
      return hechas.get(especie.id);
    };
    const { setSpecies } = pokemon;
    // (transformado en otro, copia lo que tiene el otro)
    pokemon.setSpecies = (especie, fuente, transformado) => setSpecies.call(pokemon, transformado ? especie : suya(especie), fuente, transformado);
  }
  pokemon.baseSpecies = suya(pokemon.baseSpecies);
  pokemon.maxhp = 0;
  pokemon.setSpecies(pokemon.baseSpecies);
  pokemon.hp = pokemon.maxhp;
}

export class Combate {
  constructor(lucha) {
    this.formato = lucha.formato;
    this.dobles = esDoble(lucha.formato);
    this.puestos = this.dobles ? 2 : 1; // cuántos de cada lado a la vez
    this.sets = {};
    this.random = {}; // lado -> Map(número de especie -> { tipos, stats, formas }) de su randomizer
    this.indices = {}; // lado -> { nombre en el combate: posición en su equipo }
    const motor = new Battle({ formatid: lucha.formato, seed: semillaDe(lucha) });
    lucha.jugadores.forEach((uid, i) => {
      const lado = `p${i + 1}`;
      const { sets } = revisarEquipo((lucha.equipos || {})[uid], lucha.formato, lucha.nivel);
      this.sets[lado] = sets;
      motor.setPlayer(lado, { name: lado, team: sets });
      this.random[lado] = randomDe(lucha, uid, motor.dex);
      for (const pokemon of motor[lado].pokemon) {
        const dato = this.random[lado].get(pokemon.baseSpecies.num);
        if (dato && (dato.formas || !pokemon.baseSpecies.forme)) ponerRandom(pokemon, dato, motor.dex);
      }
      // Con el nombre que le pone el motor (un «Tyranitar-Mega» sin mote se llama «Tyranitar»), que es
      // el que sale en lo que cuenta
      this.indices[lado] = {};
      for (const pokemon of motor[lado].pokemon) {
        if (!(pokemon.name in this.indices[lado])) this.indices[lado][pokemon.name] = pokemon.set.posicion;
      }
    });
    this.motor = motor;
    this.leidas = 0;
    this.decisiones = 0; // cuántas veces se ha elegido ya (= el turno de Firestore que toca)
  }

  // Los tipos («fire»), las estadísticas base y la habilidad (solo la de las megas) que tiene esa especie o forma en el
  // randomizer de ese lado, o null
  datosRandom(lado, especieNombre) {
    const especie = this.motor.dex.species.get(especieNombre || "");
    const general = especie.exists && (this.random[lado] || new Map()).get(especie.num);
    const dato = general && datoDe(general, especie, this.motor.dex);
    return dato ? { tipos: dato.tipos.map((tipo) => tipo.toLowerCase()), stats: dato.stats, habilidad: dato.habilidad } : null;
  }

  get terminado() {
    return this.motor.ended;
  }

  // "p1", "p2" o "" (empate). Solo con el combate terminado.
  get ganador() {
    return this.motor.winner || "";
  }

  necesitan() {
    if (this.motor.ended) return [];
    return ["p1", "p2"].filter((lado) => {
      const peticion = this.motor[lado].activeRequest;
      return peticion && !peticion.wait;
    });
  }

  peticion(lado) {
    return this.motor[lado].activeRequest || null;
  }

  // elecciones: { p1: "move 1", ... } de TODOS los que necesitan elegir. Lo que el motor no acepte
  // (no debería pasar) se cambia por lo que haría él solo: igual en los dos navegadores.
  aplicar(elecciones) {
    for (const lado of this.necesitan()) {
      const eleccion = elecciones[lado] || "default";
      if (!this.motor.choose(lado, eleccion)) this.motor.choose(lado, "default");
    }
    this.decisiones++;
  }

  // ¿El motor aceptaría esta elección ahora? Se prueba en el lado sin cerrar el turno y se deshace:
  // así nunca se manda una que luego se cambiaría en silencio por «default».
  valida(lado, eleccion) {
    const lado2 = this.motor[lado];
    const vale = lado2.choose(eleccion);
    lado2.clearChoice();
    return vale;
  }

  lineasNuevas() {
    const lineas = this.motor.log.slice(this.leidas);
    this.leidas = this.motor.log.length;
    return lineas;
  }

  // La posición en su equipo (la de sus caras) de un Pokémon del combate, por su nombre («p2a: Mote» -> 3)
  posicionDe(lado, nombre) {
    return this.indices[lado][nombre] ?? -1;
  }

  // Cuántos le quedan sin debilitar a cada lado (para el marcador de arriba)
  vivos(lado) {
    return this.motor[lado].pokemon.filter((pokemon) => !pokemon.fainted).length;
  }

  // Cuántos llevaba cada lado
  cuantos(lado) {
    return this.motor[lado].pokemon.length;
  }
}
