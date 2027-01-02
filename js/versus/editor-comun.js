// Lo que comparten el editor de Pokémon (./editor.js), «Meter equipo» (./meter-equipo.js) y
// mover Pokémon en la ventana «Partida» (./partida.js): los datos de cada juego (especies,
// formas, objetos, balls...) y los cambios en la partida, que se guardan todos juntos.

import { quitarAcentos, normalizarNombre } from "../comun/utilidades.js";
import { imagenConRespaldo, urlsIconoObjeto } from "../comun/imagenes.js";
import { tiposEs } from "../comun/tipos.js";
import { cargarDatos, datos, buscarPorNombreIngles } from "../comun/datos.js";
import { esPropio } from "../comun/propios.js";
import { pedirJSON, URL_API } from "../comun/api.js";
import { formasDeTipoDe, etiquetaEnIngles } from "../comun/formas.js";
import { formasDeJuego } from "../comun/formas-juego.js";
import { generoDe, generosPosibles } from "../comun/pokemon.js";
import { cargarPokedex } from "../pokedex/datos.js";
import { NATURALEZAS, entrenoDe } from "../equipos/entreno.js";
import { apuntarSuceso } from "../comun/lockes.js";
import { sumarContador } from "../comun/contadores.js";
import { leerArchivo, escribirPartida, lockeDeLaPartida } from "../partida/vinculo.js";
import { abrirHuecos, escribirHuecos, mirar, llaveDe } from "../partida/huecos.js";
import { formatoDeSeguro } from "../partida/formato.js";
import { apuntarEditada, marcarMetidos, marcarCambiados, marcarCreados, esCreado, partidaDe } from "../partida/partidas.js";
import { FORMAS, convertirPartida, lugarEnIngles } from "../partida/convertir.js";
import { t, enIngles, nombre as nombreDe } from "../comun/idioma.js";
import { OBJETOS_EN, LUGARES_GEN6, LUGARES_GEN7 } from "../partida/datos-3ds.js";
import { LUGARES_GEN4, LUGARES_GEN4_OTROS, LUGARES_GEN5, LUGARES_GEN5_OTROS } from "../partida/datos-ds.js";
import { LUGARES_GEN8, LUGARES_BDSP, LUGARES_BDSP_OTROS } from "../partida/datos-switch.js";
import { LUGARES_GEN3, OBJETOS_PARTIDA_GEN3 } from "../partida/datos-gba.js";
import { bolsilloSwSh } from "../partida/mochilaswitch.js";
import { bolsilloBDSP } from "../partida/bdsp.js";
import { cargarDatosEditor, GRUPOS } from "../partida/datos-editor.js";
import { lugarVitro } from "../partida/vitro.js";
import {
  existeEnVitro, bolsilloVitro, habilidadesVitro, lugaresVitro, aprendeVitro, LUGAR_INTERCAMBIO_VITRO
} from "../partida/escribirvitro.js";
import { lugarAnil } from "../partida/anil.js";
import {
  existeEnAnil, bolsilloAnil, habilidadesAnil, lugaresAnil, aprendeAnil, especieAnil, tieneFormaAnil, LUGAR_INTERCAMBIO_ANIL
} from "../partida/escribiranil.js";
import {
  existeEnBoundless, bolsilloBoundless, habilidadesBoundless, lugaresBoundless, lugarBoundless, aprendeBoundless, especieBoundless,
  objetosPropiosBoundless, LUGAR_INTERCAMBIO_BOUNDLESS
} from "../partida/boundless.js";

// Cada juego que se edita: su generación y lo último que existe en él (números de especie,
// objeto, ataque, habilidad y ball). lugares: hasta qué número de lugar es suyo (gen 4 y 5).
const PRIMERA_MENTA = 1231; // las mentas en la web (de la 1231 a la 1251)

export const LIMITES = {
  // Rojo Fuego / Verde Hoja: los objetos, los que tienen número en el juego (con las mentas del randomizer, que
  // van del 1231 al 1251: ../partida/datos-gba.js); balls, hasta la Ball Honor
  frlg: { gen: 3, especies: 386, objetos: 1251, ataques: 354, habilidades: 76, balls: 12, lugares: Infinity },
  dp: { gen: 4, especies: 493, objetos: 464, ataques: 467, habilidades: 123, balls: 16, lugares: 111 },
  platino: { gen: 4, especies: 493, objetos: 467, ataques: 467, habilidades: 123, balls: 16, lugares: 125 },
  hgss: { gen: 4, especies: 493, objetos: 536, ataques: 467, habilidades: 123, balls: 24, lugares: Infinity },
  bw: { gen: 5, especies: 649, objetos: 632, ataques: 559, habilidades: 164, balls: 25, lugares: 116 },
  b2w2: { gen: 5, especies: 649, objetos: 638, ataques: 559, habilidades: 164, balls: 25, lugares: Infinity },
  xy: { gen: 6, especies: 721, objetos: 717, ataques: 617, habilidades: 188, balls: 25 },
  oras: { gen: 6, especies: 721, objetos: 775, ataques: 621, habilidades: 191, balls: 25 },
  sm: { gen: 7, especies: 802, objetos: 920, ataques: 719, habilidades: 232, balls: 26 },
  usum: { gen: 7, especies: 807, objetos: 959, ataques: 728, habilidades: 233, balls: 26 },
  // Con los dos DLC. No están todas las especies hasta la 898: las que hay, en datos/partida-3ds.json
  // (disponibles). Los objetos, solo los que tienen bolsillo (partida/mochilaswitch.js)
  swsh: { gen: 8, especies: 898, objetos: 1607, ataques: 826, habilidades: 267, balls: 26 },
  // Las 493 de Sinnoh, con los ataques y habilidades de gen 8. Los objetos, como en Espada / Escudo:
  // solo los que tienen bolsillo (partida/bdsp.js)
  bdsp: { gen: 8, especies: 493, objetos: 1822, ataques: 826, habilidades: 267, balls: 26 },
  // GS Vitro (fangame): lo que tiene sale de sus datos (../partida/escribirvitro.js). Sin juego de
  // origen ni formas que elegir, con sus propios lugares, bolsillos y habilidades de cada especie
  vitro: { gen: 8, especies: 1025, objetos: OBJETOS_EN.length - 1, ataques: 919, habilidades: 310, balls: 26 },
  // Pokémon Añil (fangame), igual que Vitro (../partida/escribiranil.js). Con sus ataques y
  // habilidades propios (números desde el 30001) y sus dos Pokémon (Royaleon y Cefireon, 20001 y
  // 20002): js/comun/propios.js
  anil: { gen: 8, especies: Infinity, objetos: OBJETOS_EN.length - 1, ataques: Infinity, habilidades: Infinity, balls: 26 },
  // Boundless Black 2 (ROM hack de Negro 2, ../partida/boundless.js): todas las especies y los ataques que tiene su
  // ROM; sus habilidades propias (desde la 31400) y los objetos que solo tiene él (desde el 40000), aparte
  boundless: { gen: 5, especies: 1025, objetos: OBJETOS_EN.length - 1, ataques: 919, habilidades: Infinity, balls: 25, lugares: Infinity }
};

// Los dos de Switch numeran los lugares y guardan la bolsa cada uno a su manera
const BOLSILLO_SWITCH = { swsh: bolsilloSwSh, bdsp: bolsilloBDSP };

// Los fangames de PC (GS Vitro y Pokémon Añil): lo que tienen sale de sus propios datos. Sin juego de
// origen ni formas que elegir, con sus lugares, bolsillos y habilidades de cada especie
const FANGAMES = {
  vitro: {
    nombre: "GS Vitro", existe: existeEnVitro, bolsillo: bolsilloVitro, habilidades: habilidadesVitro,
    lugares: lugaresVitro, lugar: lugarVitro, aprende: aprendeVitro, intercambio: LUGAR_INTERCAMBIO_VITRO
  },
  anil: {
    nombre: "Pokémon Añil", existe: existeEnAnil, bolsillo: bolsilloAnil, habilidades: habilidadesAnil,
    lugares: lugaresAnil, lugar: lugarAnil, aprende: aprendeAnil, intercambio: LUGAR_INTERCAMBIO_ANIL,
    // Las estadísticas base de su juego (y las de sus Pokémon propios, que no están en la Pokédex)
    especie: especieAnil
  },
  boundless: {
    nombre: "Boundless Black 2", existe: existeEnBoundless, bolsillo: bolsilloBoundless, habilidades: habilidadesBoundless,
    lugares: lugaresBoundless, lugar: (n) => LUGARES_GEN5_OTROS[n] || lugarBoundless(n), aprende: aprendeBoundless,
    intercambio: LUGAR_INTERCAMBIO_BOUNDLESS, especie: especieBoundless,
    // Los objetos que solo tiene él (megapiedras nuevas, MT101...), con el nombre de su ROM
    objetosPropios: objetosPropiosBoundless
  }
};
const fangame = (juego) => FANGAMES[juego] || null;
const esVitro = (juego) => Boolean(fangame(juego));

function genDe(juego) {
  return (LIMITES[juego] || {}).gen || 6;
}

// Los lugares especiales «intercambio» de cada generación (los creados en la web; en la 3.ª, «de un intercambio
// dentro del juego»)
const INTERCAMBIO = { 3: 0xfe, 4: 2002, 5: 30003, 6: 30001, 7: 30001, 8: 30001 };

// Hasta gen 6 no se pueden elegir las formas de Alola ni las de gen 7
const ULTIMA_FORMA_GEN6 = 10090;
// Las de Espada / Escudo (la 10181, Zygarde 10 %, es de antes)
const esFormaGen8 = (idForma) => idForma >= 10161 && idForma <= 10194 && idForma !== 10181;

export const ESPAÑOL = 7; // idioma de la partida
const HUEVO = { 1: "タマゴ", 2: "Egg", 3: "Œuf", 4: "Uovo", 5: "Ei", 7: "Huevo", 8: "알" };

// Estadísticas base que cambiaron después de gen 7 (la Pokédex trae las de ahora)
const BASES_ANTIGUAS = { 681: [60, 50, 150, 50, 150, 60] }; // Aegislash

// Habilidades que cambiaron: Gengar tuvo Levitación hasta la 6.ª generación (las tablas traen la de ahora)
const HABILIDAD_ANTIGUA = { 94: [6, 26] }; // especie: [última generación, habilidad]

// Los que en su juego no tienen lista de ataques por nivel (Deoxys en Rojo Fuego; Darkrai, Shaymin o Arceus en Perla
// Reluciente): la del primero de estos que la tenga
const OTROS_JUEGOS = ["usum", "oras", "b2w2", "platino"];

// Las balls, por su número en el juego (del 1 al 26)
const BALLS = [
  "Master Ball", "Ultra Ball", "Great Ball", "Poke Ball", "Safari Ball", "Net Ball", "Dive Ball", "Nest Ball",
  "Repeat Ball", "Timer Ball", "Luxury Ball", "Premier Ball", "Dusk Ball", "Heal Ball", "Quick Ball", "Cherish Ball",
  "Fast Ball", "Level Ball", "Lure Ball", "Heavy Ball", "Love Ball", "Friend Ball", "Moon Ball", "Sport Ball", "Dream Ball", "Beast Ball"
];

// ---------- Datos ----------

let filasPokedex = null; // clave de la Pokédex -> fila
export const infoAtaques = new Map(); // id -> { tipo, pp }
const listas = new Map(); // "objetos-xy"... -> lista para el autocompletado

let delEditor = null; // datos/partida-3ds.json (js/partida/datos-editor.js)

// Todo lo que hace falta para abrir un Pokémon sin esperar a nada más. La ventana «Partida» lo
// pide al abrirse, así que al pulsar el primero ya está.
export async function prepararDatos() {
  const [pokedex, , editor] = await Promise.all([cargarPokedex(), cargarDatos(), cargarDatosEditor()]);
  if (!filasPokedex) filasPokedex = new Map(pokedex.map((fila) => [fila.clave, fila]));
  delEditor = editor;
}

export function nombreEspecie(id, idioma = ESPAÑOL) {
  const entrada = datos.pokemon.find((p) => p.id === id);
  if (!entrada) return `#${id}`;
  return idioma === ESPAÑOL ? entrada.es : entrada.en;
}

export function nombreHuevo(idioma) {
  return HUEVO[idioma] || HUEVO[2];
}

function filaNormal(especie) {
  return filasPokedex.get(especie) || [...filasPokedex.values()].find((fila) => fila.numero === especie && fila.normal);
}

// Los objetos van por su número en el juego (OBJETOS_EN): el nombre en español, por el inglés
export function objetosDe(juego) {
  const clave = `objetos-${juego}`;
  if (!listas.has(clave)) {
    const vistos = new Set();
    const lista = [];
    // En Espada / Escudo no están todos los de antes (los cristales Z, por ejemplo)
    const existe = BOLSILLO_SWITCH[juego]
      ? (id) => Boolean(BOLSILLO_SWITCH[juego](id))
      : esVitro(juego) ? (id) => fangame(juego).existe("objetos", id)
      : genDe(juego) === 3 ? (id) => OBJETOS_PARTIDA_GEN3.has(id)
      // (en la 5.ª, del 505 al 531 no hay nada: eran de HeartGold y SoulSilver, y ahí van las mentas)
      // (en la 5.ª y en 3DS, del 505 al 531 no hay nada: eran de HeartGold y SoulSilver, y ahí van las mentas)
      : genDe(juego) === 5 || genDe(juego) === 6 || genDe(juego) === 7 ? (id) => id < 505 || id > 531 : () => true;
    // De la 4.ª a la 7.ª generación (DS y 3DS), también las mentas que pone el randomizer
    // (js/randomizer/mentas-gen4.js, mentas-gen5.js y mentas-xy.js)
    const ids = [...OBJETOS_EN.keys()].slice(0, LIMITES[juego].objetos + 1);
    if (genDe(juego) === 4 || genDe(juego) === 5 || genDe(juego) === 6 || genDe(juego) === 7) for (let id = PRIMERA_MENTA; id < PRIMERA_MENTA + 21; id++) ids.push(id);
    ids.forEach((id) => {
      const en = OBJETOS_EN[id];
      if (!id || !en || vistos.has(en) || !existe(id)) return;
      vistos.add(en);
      const es = (buscarPorNombreIngles(datos.objetos, en) || {}).es || en;
      lista.push({ id, es, en, buscar: quitarAcentos(`${es} ${en}`) });
    });
    if (esVitro(juego) && fangame(juego).objetosPropios) {
      for (const { id, es } of fangame(juego).objetosPropios()) lista.push({ id, es, en: es, buscar: quitarAcentos(es) });
    }
    listas.set(clave, lista);
  }
  return listas.get(clave);
}

export function hastaLimite(nombre, juego) {
  const clave = `${nombre}-${juego}`;
  if (!listas.has(clave)) {
    // Las especies que hay en el juego, si no están todas (Espada / Escudo)
    const disponibles = nombre === "pokemon" && delEditor && delEditor.disponibles && delEditor.disponibles[juego];
    const hay = disponibles ? new Set(disponibles) : null;
    // En los fangames, solo los ataques que tiene el juego
    const enVitro = esVitro(juego) && nombre === "ataques" ? (id) => fangame(juego).existe("ataques", id) : () => true;
    listas.set(clave, datos[nombre].filter((entrada) => entrada.id <= LIMITES[juego][nombre === "pokemon" ? "especies" : nombre] && (!hay || hay.has(entrada.id)) && enVitro(entrada.id)));
  }
  return listas.get(clave);
}

// ¿Está esa especie en el juego?
export function especieEnJuego(especie, juego) {
  const disponibles = delEditor && delEditor.disponibles && delEditor.disponibles[juego];
  return especie <= LIMITES[juego].especies && (!disponibles || disponibles.includes(especie));
}

export function objeto(id, juego) {
  return id ? objetosDe(juego).find((o) => o.id === id) || { id, es: t("Objeto {n}", { n: id }), en: "" } : null;
}

export function habilidad(id) {
  return datos.habilidades.find((h) => h.id === id) || { id, es: t("Habilidad {n}", { n: id }), en: "" };
}

export function ataque(id) {
  return datos.ataques.find((a) => a.id === id) || { id, es: t("Ataque {n}", { n: id }), en: "" };
}

// ---------- Origen: dónde se conoció, juego y entrenador ----------

// Los juegos de origen que puede llevar un Pokémon (número en el juego), con la generación
// en que salieron
// (es: en español; en: en inglés; nombre: el del idioma de la web)
export const VERSIONES = [
  [48, "Diamante Brillante", "Brilliant Diamond", 8], [49, "Perla Reluciente", "Shining Pearl", 8], [44, "Espada", "Sword", 8], [45, "Escudo", "Shield", 8],
  [42, "Let's Go, Pikachu!", "Let's Go, Pikachu!", 8], [43, "Let's Go, Eevee!", "Let's Go, Eevee!", 8], [34, "Pokémon GO", "Pokémon GO", 8],
  [30, "Sol", "Sun", 7], [31, "Luna", "Moon", 7], [32, "Ultrasol", "Ultra Sun", 7], [33, "Ultraluna", "Ultra Moon", 7],
  [35, "Rojo (Consola Virtual)", "Red (Virtual Console)", 7], [36, "Verde (Consola Virtual)", "Green (Virtual Console)", 7], [37, "Azul (Consola Virtual)", "Blue (Virtual Console)", 7],
  [38, "Amarillo (Consola Virtual)", "Yellow (Virtual Console)", 7], [39, "Oro (Consola Virtual)", "Gold (Virtual Console)", 7], [40, "Plata (Consola Virtual)", "Silver (Virtual Console)", 7],
  [41, "Cristal (Consola Virtual)", "Crystal (Virtual Console)", 7],
  [24, "X", "X", 6], [25, "Y", "Y", 6], [27, "Rubí Omega", "Omega Ruby", 6], [26, "Zafiro Alfa", "Alpha Sapphire", 6],
  [21, "Negro", "Black", 5], [20, "Blanco", "White", 5], [23, "Negro 2", "Black 2", 5], [22, "Blanco 2", "White 2", 5],
  [10, "Diamante", "Diamond", 4], [11, "Perla", "Pearl", 4], [12, "Platino", "Platinum", 4], [7, "Oro HeartGold", "HeartGold", 4], [8, "Plata SoulSilver", "SoulSilver", 4],
  [2, "Rubí", "Ruby", 3], [1, "Zafiro", "Sapphire", 3], [3, "Esmeralda", "Emerald", 3], [4, "Rojo Fuego", "FireRed", 3], [5, "Verde Hoja", "LeafGreen", 3], [15, "Colosseum / XD", "Colosseum / XD", 3]
].map(([id, es, en, gen]) => ({ id, es, en, nombre: enIngles ? en : es, gen }));

// Los que caben en una partida de ese juego (los de su generación o de antes). En Vitro no hay
// juego de origen: todos son suyos
export function versionesDe(juego) {
  if (esVitro(juego)) {
    const nombre = fangame(juego).nombre;
    return [{ id: 0, es: nombre, en: nombre, nombre, gen: 8 }];
  }
  return VERSIONES.filter((v) => v.gen <= genDe(juego));
}

export function lugarIntercambio(juego) {
  return esVitro(juego) ? fangame(juego).intercambio : INTERCAMBIO[genDe(juego)];
}

// Los lugares del juego, sin repetir nombre. En 3DS, el N está en la posición N / 2; en gen 4
// y 5, en la N (y los especiales, aparte).
export function lugaresDe(juego) {
  const clave = `lugares-${juego}`;
  if (!listas.has(clave) && esVitro(juego)) {
    const lista = fangame(juego).lugares().map(({ id, es }) => {
      const en = lugarEnIngles(es, juego);
      return { id, es, en, buscar: quitarAcentos(`${es} ${en}`) };
    });
    lista.push({ id: fangame(juego).intercambio, es: "Intercambio", en: "Link Trade", buscar: "intercambio link trade" });
    listas.set(clave, lista);
  }
  // Rojo Fuego: los de Kanto y las Islas Sete (sin repetir nombre; el de los intercambios, al final)
  if (!listas.has(clave) && genDe(juego) === 3) {
    const vistos = new Set();
    const lista = [];
    for (const [numero, es] of Object.entries(LUGARES_GEN3)) {
      if (Number(numero) === INTERCAMBIO[3] || vistos.has(es)) continue;
      vistos.add(es);
      const en = lugarEnIngles(es, juego);
      lista.push({ id: Number(numero), es, en, buscar: quitarAcentos(`${es} ${en}`) });
    }
    lista.push({ id: INTERCAMBIO[3], es: "Intercambio", en: "Link Trade", buscar: "intercambio link trade" });
    listas.set(clave, lista);
  }
  if (!listas.has(clave)) {
    const gen = genDe(juego);
    const tabla = juego === "bdsp" ? LUGARES_BDSP : { 4: LUGARES_GEN4, 5: LUGARES_GEN5, 6: LUGARES_GEN6, 7: LUGARES_GEN7, 8: LUGARES_GEN8 }[gen];
    const hasta = (LIMITES[juego] || {}).lugares ?? Infinity;
    const vistos = new Set();
    const lista = [];
    tabla.forEach((es, i) => {
      if (!es || vistos.has(es) || !i || i > hasta) return;
      vistos.add(es);
      const en = lugarEnIngles(es, juego);
      lista.push({ id: gen === 6 || gen === 7 ? i * 2 : i, es, en, buscar: quitarAcentos(`${es} ${en}`) });
    });
    lista.push({ id: INTERCAMBIO[gen], es: "Intercambio", en: "Link Trade", buscar: "intercambio link trade" });
    listas.set(clave, lista);
  }
  return listas.get(clave);
}

// En el idioma de la web
export function nombreLugar(numero, creado = false, juego = "xy") {
  const nombre = nombreLugarEs(numero, creado, juego);
  const lugar = /^Lugar (\d+)$/.exec(nombre);
  if (lugar) return t("Lugar {n}", { n: lugar[1] });
  return enIngles ? lugarEnIngles(nombre, juego) : nombre;
}

function nombreLugarEs(numero, creado = false, juego = "xy") {
  if (esVitro(juego)) {
    if (numero === fangame(juego).intercambio) return creado ? "NuzTheLocke" : "Intercambio";
    return fangame(juego).lugar(numero) || `Lugar ${numero}`;
  }
  const gen = genDe(juego);
  if (creado && numero === INTERCAMBIO[gen]) return "NuzTheLocke";
  if (gen === 3) return LUGARES_GEN3[numero] || (numero ? `Lugar ${numero}` : "");
  if (gen === 4) return LUGARES_GEN4[numero] || LUGARES_GEN4_OTROS[numero] || (numero ? `Lugar ${numero}` : "");
  if (gen === 5) return LUGARES_GEN5[numero] || LUGARES_GEN5_OTROS[numero] || (numero ? `Lugar ${numero}` : "");
  if (numero === INTERCAMBIO[6] || numero === 30002) return "Intercambio";
  if (juego === "bdsp") return LUGARES_BDSP[numero] || LUGARES_BDSP_OTROS[numero] || (numero && numero !== 65535 ? `Lugar ${numero}` : "");
  if (gen === 8) return LUGARES_GEN8[numero] || (numero ? `Lugar ${numero}` : "");
  const tabla = gen === 7 ? LUGARES_GEN7 : LUGARES_GEN6;
  return (numero % 2 === 0 && tabla[numero / 2]) || (numero ? `Lugar ${numero}` : "");
}

// ¿Creado de cero en la web? (también los de los cambios sin guardar)
export function creadoEnWeb(idLocke, llave) {
  const b = borrador && borrador.idLocke === idLocke ? borrador : null;
  if (b && b.noCreados.includes(llave)) return false;
  return Boolean((b && b.creados.includes(llave)) || esCreado(lockeDeLaPartida(idLocke), llave));
}

// ---------- Bolsa ----------

// Bolsillo de PokeAPI -> el de la bolsa (js/partida/mochila3ds.js y mochilads.js). Gen 4 tiene
// además bolsillos para las balls, las cartas y los objetos de combate; gen 7, para los cristales
// Z y los Rotoprodigios (que PokeAPI no separa: van por el nombre).
const BOLSILLO_POKEAPI = { 1: "objetos", 2: "medicinas", 3: "objetos", 4: "mt", 5: "bayas", 6: "objetos", 7: "objetos", 8: "clave" };
const BOLSILLO_GEN4 = { 3: "balls", 6: "cartas", 7: "combate" };
// Los que en gen 6 van en otro: Repartir Experiencia (clave) y Caramelo Furia (medicinas)
const BOLSILLO_EN_GEN6 = { 216: "clave", 504: "medicinas" };

// En Rojo Fuego no hay bolsillo de medicinas, cartas ni objetos de combate: van con los objetos
const BOLSILLO_GEN3 = { 3: "balls", 4: "mt", 5: "bayas", 8: "clave" };

export function bolsilloDe(objetoId, juego = "xy") {
  if (esVitro(juego)) return fangame(juego).bolsillo(objetoId) || "objetos";
  const gen = genDe(juego);
  if (gen === 3) return BOLSILLO_GEN3[((delEditor && delEditor.bolsillos) || {})[objetoId]] || "objetos";
  // Las mentas de la 4.ª a la 7.ª generación son como el Caramelo Raro: van con las medicinas
  if (gen >= 4 && gen <= 7 && objetoId >= PRIMERA_MENTA && objetoId < PRIMERA_MENTA + 21) return "medicinas";
  if (BOLSILLO_SWITCH[juego]) return BOLSILLO_SWITCH[juego](objetoId) || "objetos";
  const dePokeAPI = ((delEditor && delEditor.bolsillos) || {})[objetoId];
  if (gen === 7 && /ium Z$/.test(OBJETOS_EN[objetoId] || "")) return "cristales";
  if (gen === 7 && /^Roto /.test(OBJETOS_EN[objetoId] || "")) return "roto";
  if (gen >= 6 && BOLSILLO_EN_GEN6[objetoId]) return BOLSILLO_EN_GEN6[objetoId];
  return (gen === 4 && BOLSILLO_GEN4[dePokeAPI]) || BOLSILLO_POKEAPI[dePokeAPI] || "objetos";
}

// Las MT de la ROM randomizada de la partida abierta (js/comun/randomizados.js, mtDelLocke), o
// null: las del juego original
let mtDeLaRom = null;
let mtFalta = false; // el locke tiene randomizer, pero no se apuntaron las MT de la ROM

export function usarMTDeLaRom(tabla, falta = false) {
  mtDeLaRom = tabla || null;
  mtFalta = !tabla && falta;
}

// "rom": las de la ROM randomizada; "falta": debería, pero no están apuntadas; "": las del juego
export function estadoMTDeLaRom() {
  return mtDeLaRom ? "rom" : mtFalta ? "falta" : "";
}

// Lo que enseña una MT o MO (0: no es una)
export function ataqueDeMaquina(id, juego) {
  return (mtDeLaRom && mtDeLaRom.ataqueDe(id)) || (((delEditor && delEditor.maquinas) || {})[juego] || {})[id] || 0;
}

// El nombre, y en las MT y MO el ataque que enseñan: «MT26 Terremoto»
export function nombreObjeto(id, juego) {
  const enseña = ataqueDeMaquina(id, juego);
  const o = objeto(id, juego);
  return enseña ? `${nombreDe(o)} ${nombreDe(ataque(enseña))}` : nombreDe(o);
}

// El icono: el de siempre (js/comun/imagenes.js) y, en las MT y MO, todas con el mismo disco
// de su tipo (los de PokeAPI, pixelados como en los juegos de 3DS)
const URL_DISCOS = "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/items/";

export function urlsIconoDe(id, juego) {
  const o = objeto(id, juego);
  const enseña = ataqueDeMaquina(id, juego);
  const tipo = enseña && delEditor.ataques[enseña] && delEditor.ataques[enseña][0];
  if (tipo) return [`${URL_DISCOS}${/^HM/i.test((o && o.en) || "") ? "hm" : "tm"}-${tipo}.png`];
  return o && o.en ? urlsIconoObjeto(o.en) : [];
}

// Lo mismo, como el icono de las sugerencias del buscador (iconoObjeto de autocompletado.js)
export function iconoDe(id, juego) {
  const urls = urlsIconoDe(id, juego);
  return urls.length ? imagenConRespaldo(urls, `alt="" loading="lazy" class="objeto" data-quitar-si-falla`) : "";
}

// Lo que ha cambiado en la bolsa, para la actividad: «bolsa: +Master Ball ×99, Poción 5 → 12»
function resumenMochila(antes, despues, juego) {
  const total = (mochila) => {
    const cuantos = new Map();
    for (const lista of Object.values(mochila)) for (const e of lista) cuantos.set(e.objeto, (cuantos.get(e.objeto) || 0) + e.cantidad);
    return cuantos;
  };
  const [a, d] = [total(antes), total(despues)];
  const partes = [];
  for (const id of new Set([...a.keys(), ...d.keys()])) {
    const [x, y] = [a.get(id) || 0, d.get(id) || 0];
    if (x === y) continue;
    // Las MT, solo con su número («MT10»): lo que enseñan en una ROM randomizada no se destripa a los demás
    const nombre = ataqueDeMaquina(id, juego) ? nombreDe(objeto(id, juego)) : nombreObjeto(id, juego);
    partes.push(!x ? `+${nombre} ×${y}` : !y ? `−${nombre}` : `${nombre} ${x} → ${y}`);
  }
  return partes.length ? `${t("bolsa")}: ${partes.join(", ")}` : "";
}

export function balls(juego = "xy") {
  if (!listas.has("balls")) {
    listas.set("balls", BALLS.map((en, i) => ({ id: i + 1, en, es: (buscarPorNombreIngles(datos.objetos, en) || {}).es || en })));
  }
  return listas.get("balls").slice(0, (LIMITES[juego] || {}).balls || BALLS.length);
}

export async function cargarInfoAtaque(id) {
  if (!id || infoAtaques.has(id)) return;
  // Los propios de Pokémon Añil (js/comun/propios.js): con lo que trae su juego
  if (esPropio(id)) {
    const propio = ataque(id);
    infoAtaques.set(id, { tipo: propio.tipo || "normal", pp: propio.pp || 1 });
    return;
  }
  const local = delEditor && delEditor.ataques[id];
  if (local) {
    infoAtaques.set(id, { tipo: local[0], pp: local[1] });
    return;
  }
  const m = await pedirJSON(`${URL_API}move/${id}`);
  infoAtaques.set(id, { tipo: m.type.name, pp: m.pp || 1 });
}

function idDeUrl(url) {
  return Number((url.match(/\/(\d+)\/?$/) || [])[1]);
}

// ---------- Especies y formas ----------

function nombreDeForma(fila) {
  const dentro = fila.nombre.match(/\((.*)\)$/);
  return dentro ? dentro[1] : fila.nombre;
}

// [{ forma (número en el juego), texto, idForma?, formaPMD?, imagenForma? }]
// juego: el de la partida (sin él, todas: para las estadísticas de lo que ya está en ella)
export function formasDe(especie, juego) {
  const lista = [{ forma: 0, texto: "Normal" }];
  // Vitro numera las formas a su manera: no se eligen (se queda la que tenga). En Rojo Fuego, la letra de Unown
  // sale del PID y Deoxys cambia según el juego: tampoco
  if (esVitro(juego) || (juego && genDe(juego) === 3)) return lista;
  if (especie === 493) {
    lista[0].texto = t("Tipo {tipo}", { tipo: tiposEs.normal });
    formasDeTipoDe(493).forEach((f, i) =>
      lista.push({ forma: i + 1, texto: t("Tipo {tipo}", { tipo: tiposEs[f.tipo] }), formaPMD: f.pmd, imagenForma: f.imagenForma })
    );
  }
  for (const [numero, [idForma, showdown]] of Object.entries(FORMAS[especie] || {})) {
    if (juego && genDe(juego) < 7 && idForma > ULTIMA_FORMA_GEN6) continue;
    if (juego && genDe(juego) < 8 && esFormaGen8(idForma)) continue;
    // Perla Reluciente no tiene formas regionales (ni las de Alola ni las de Galar)
    if (juego === "bdsp" && idForma > ULTIMA_FORMA_GEN6) continue;
    const fila = filasPokedex.get(idForma);
    lista.push({ forma: Number(numero), texto: fila ? (enIngles ? etiquetaEnIngles(nombreDeForma(fila)) : nombreDeForma(fila)) : showdown, idForma, formaPMD: fila ? fila.forma : 0 });
  }
  return lista;
}

// juego: solo hace falta en Boundless Black 2, que tiene formas que en los demás no están (las de Hisui y Paldea)
export function basesDe(especie, forma, juego) {
  const opcion = formasDe(especie).find((f) => f.forma === forma) || {};
  const idForma = (juego === "boundless" && idDeForma(especie, forma, juego)) || opcion.idForma;
  return (!idForma && BASES_ANTIGUAS[especie]) ||
    ((idForma && filasPokedex.get(idForma)) || filaNormal(especie) || {}).bases || [1, 1, 1, 1, 1, 1];
}

const idDeForma = (especie, forma, juego) => (formasDeJuego(juego, especie)[forma] || [])[0] || 0;

// Las formas que son otro Pokémon de verdad y se quedan puestas, para el intercambio prodigioso (./intercambio.js):
// las regionales y las que cada uno tiene de nacimiento o elige en su juego (Deoxys, Wormadam, Rotom, Basculin, los
// Tótem, Oricorio, Lycanroc, Urshifu). Fuera las megas, las de un objeto, las del género y las fusiones.
// [{ forma, idForma, region ("" si no es regional), fila (la de la Pokédex) }]
const REGIONAL = /^(Alola|Galar|Hisui|Paldea)/;
const CON_FORMAS_PROPIAS = new Set([386, 413, 479, 550, 641, 642, 645, 741, 745, 892, 905]);
// Las que todavía no estaban: los Rotom en Diamante / Perla, los Tótem en Negro / Blanco y Lycanroc Crepuscular en Sol / Luna
const FORMAS_QUE_NO_ESTAN = { dp: [10008, 10009, 10010, 10011, 10012], bw: [10019, 10020, 10021], sm: [10152] };

export function formasParaSorteo(especie, juego) {
  const gen = genDe(juego);
  if (juego === "vitro" || gen === 3) return [];
  const lista = [];
  for (const [numero, [idForma, nombre]] of Object.entries(formasDeJuego(juego, especie))) {
    const region = (REGIONAL.exec(nombre) || [""])[0];
    if (nombre.includes("Zen") || (!region && !CON_FORMAS_PROPIAS.has(especie))) continue;
    const esta = juego === "boundless" ? true
      : juego === "anil" ? tieneFormaAnil(especie, numero)
      : !((gen < 7 || juego === "bdsp") && idForma > ULTIMA_FORMA_GEN6) && !(gen < 8 && esFormaGen8(idForma));
    if (!esta || (FORMAS_QUE_NO_ESTAN[juego] || []).includes(idForma) || lista.some((f) => f.idForma === idForma)) continue;
    const fila = filasPokedex.get(idForma);
    if (fila) lista.push({ forma: Number(numero), idForma, region, fila });
  }
  return lista;
}

// Lo de la especie (y su forma) que hace falta para editarla o crearla: habilidades posibles
// (num: 1, 2 o 4 la oculta), género, amistad de base, ciclos del huevo y ataques por nivel
export async function datosEspecie(especie, forma, juego) {
  const opcion = formasDe(especie).find((f) => f.forma === forma) || {};
  const id = opcion.idForma || especie;
  const numero = { 1: 1, 2: 2, 3: 4 };

  // Vitro: sus habilidades y los ataques que aprende en su juego; lo demás, como siempre
  if (esVitro(juego)) {
    const propia = fangame(juego).especie ? fangame(juego).especie(especie, forma) : null;
    // Las formas de Boundless: sus tablas solo dicen lo de cada especie, así que lo suyo va como en los juegos de siempre
    const idForma = juego === "boundless" && forma ? idDeForma(especie, forma, juego) : 0;
    const deForma = idForma && delEditor && delEditor.habilidades[idForma];
    const aprendeForma = deForma && ["swsh", "usum"].map((j) => (delEditor.aprende[j] || {})[idForma]).find(Boolean);
    const general = await datosEspecie(especie, 0, "swsh").catch(() => ({ generoRatio: 4, difGenero: false, felicidad: 70, ciclos: 20 }));
    return {
      ...general,
      ...(propia ? { generoRatio: propia.generoRatio, felicidad: propia.felicidad, ciclos: propia.ciclos } : {}),
      opcion,
      bases: propia && !deForma ? propia.bases : basesDe(especie, forma, juego),
      habilidades: deForma
        ? deForma.map(([hab, hueco]) => ({ num: numero[hueco], ...habilidad(hab) })).sort((a, b) => a.num - b.num)
        : fangame(juego).habilidades(especie, forma).map(({ id, num }) => ({ num, ...habilidad(id) })),
      aprende: aprendeForma
        ? aprendeForma.map(([ataqueId, nivel]) => ({ id: ataqueId, nivel })).filter((a) => fangame(juego).existe("ataques", a.id))
        : await fangame(juego).aprende(especie)
    };
  }

  // Lo normal: de datos/partida-3ds.json, al momento
  const local = delEditor && delEditor.especies[especie] && (delEditor.habilidades[id] || delEditor.habilidades[especie]);
  if (local) {
    const [generoRatio, felicidad, ciclos, diferencias] = delEditor.especies[especie];
    const [hastaGen, antigua] = HABILIDAD_ANTIGUA[especie] || [];
    const suyas = genDe(juego) <= hastaGen ? [[antigua, 1]] : delEditor.habilidades[id] || delEditor.habilidades[especie];
    const ataques = [juego, ...OTROS_JUEGOS].map((j) => delEditor.aprende[j] || {}).map((tabla) => tabla[id] || tabla[especie]).find((lista) => lista && lista.length);
    return {
      opcion,
      bases: basesDe(especie, forma),
      habilidades: suyas
        .map(([hab, hueco]) => ({ num: numero[hueco], ...habilidad(hab) }))
        .filter((h) => h.id <= LIMITES[juego].habilidades && (h.num !== 4 || genDe(juego) >= 5))
        .sort((a, b) => a.num - b.num),
      generoRatio,
      difGenero: Boolean(diferencias),
      felicidad,
      ciclos,
      aprende: (ataques || [])
        .filter(([ataqueId]) => ataqueId <= LIMITES[juego].ataques)
        .map(([ataqueId, nivel]) => ({ id: ataqueId, nivel }))
    };
  }

  // Si no está en el archivo, de PokeAPI
  const [p, sp] = await Promise.all([
    pedirJSON(`${URL_API}pokemon/${id}`),
    pedirJSON(`${URL_API}pokemon-species/${especie}`)
  ]);
  const habilidades = p.abilities
    .map((h) => ({ num: numero[h.slot], ...habilidad(idDeUrl(h.ability.url)) }))
    .filter((h) => h.id <= LIMITES[juego].habilidades && (h.num !== 4 || genDe(juego) >= 5))
    .sort((a, b) => a.num - b.num);
  const aprende = p.moves
    .flatMap((m) =>
      m.version_group_details
        .filter((d) => d.version_group.name === GRUPOS[juego] && d.move_learn_method.name === "level-up")
        .map((d) => ({ id: idDeUrl(m.move.url), nivel: d.level_learned_at }))
    )
    .filter((a) => a.id <= LIMITES[juego].ataques)
    .sort((a, b) => a.nivel - b.nivel);
  return {
    opcion,
    bases: basesDe(especie, forma),
    habilidades,
    generoRatio: sp.gender_rate,
    difGenero: Boolean(sp.has_gender_differences),
    felicidad: sp.base_happiness ?? 70,
    ciclos: sp.hatch_counter ?? 20,
    aprende
  };
}

// Los cuatro últimos que aprende hasta ese nivel, como los salvajes
export function ataquesDeNivel(aprende, nivel) {
  const ids = [];
  for (const a of aprende) {
    if (a.nivel > nivel) break;
    if (ids.includes(a.id)) ids.splice(ids.indexOf(a.id), 1);
    ids.push(a.id);
  }
  return ids.slice(-4);
}

export function generoAlAzar(generoRatio) {
  if (generoRatio < 0) return "";
  return Math.random() * 8 < generoRatio ? "F" : "M";
}

// ---------- De un Pokémon de «Mis equipos» a uno de la partida ----------

// p: como los de «Mis equipos» (o de un paste ya leído). Devuelve { editable, base,
// nombreEspecie, problemas } (lo que no existe en el juego se queda fuera).
export async function editableDeEquipo(p, juego) {
  const problemas = [];
  const limites = LIMITES[juego];
  const quien = p.mote || nombreDe(p);
  if (!especieEnJuego(p.id, juego)) throw new Error(t("{nombre} no está en este juego.", { nombre: nombreDe(p) }));

  const formas = formasDe(p.id, juego);
  const suya = formas.find((f) => (p.imagenForma ? f.imagenForma === p.imagenForma : f.idForma && f.idForma === p.idForma));
  if (!suya && p.idForma && p.idForma !== p.id && !/mega|primal/.test(p.formaSlug || "")) problemas.push(`${quien}: ${t("va con la forma normal")}`);
  const forma = suya ? suya.forma : 0;
  const especie = await datosEspecie(p.id, forma, juego);

  let hab = especie.habilidades[0] || { id: 0, num: 1 };
  if (p.habilidad) {
    const propia = especie.habilidades.find((h) => h.id === p.habilidad.id);
    if (propia) hab = propia;
    else if (p.habilidad.id <= limites.habilidades) hab = { id: p.habilidad.id, num: 1 };
    else problemas.push(`${quien}: ${t("{nombre} no está en este juego", { nombre: nombreDe(p.habilidad) })}`);
  }

  let idObjeto = 0;
  if (p.objeto) {
    const nombre = normalizarNombre(p.objeto.en || "");
    const delJuego = objetosDe(juego).find((o) => normalizarNombre(o.en) === nombre || o.es === p.objeto.es);
    if (delJuego) idObjeto = delJuego.id;
    else problemas.push(`${quien}: ${t("{nombre} no está en este juego", { nombre: nombreDe(p.objeto) })}`);
  }

  const ataques = [];
  for (const a of (p.ataques || []).filter(Boolean)) {
    if (a.id > limites.ataques) {
      problemas.push(`${quien}: ${t("{nombre} no está en este juego", { nombre: nombreDe(a) })}`);
      continue;
    }
    await cargarInfoAtaque(a.id);
    ataques.push({ id: a.id, pp: infoAtaques.get(a.id).pp, masPP: 0 });
  }
  while (ataques.length < 4) ataques.push({ id: 0, pp: 0, masPP: 0 });

  const entreno = entrenoDe(p);
  const conGenero = { ...p, generoRatio: especie.generoRatio };
  const genero = generoDe(conGenero) || generosPosibles(conGenero)[0] || "";
  return {
    editable: {
      especie: p.id,
      forma,
      genero,
      mote: String(p.mote || "").slice(0, genDe(juego) >= 6 ? 12 : 10),
      shiny: Boolean(p.shiny),
      objeto: idObjeto,
      habilidad: hab.id,
      numHabilidad: hab.num,
      naturaleza: Math.max(0, NATURALEZAS.findIndex((n) => n.id === entreno.naturaleza)),
      nivel: entreno.nivel,
      evs: entreno.evs,
      ivs: entreno.ivs,
      amistad: 255,
      ataques
    },
    base: especie.bases,
    generoRatio: especie.generoRatio,
    problemas
  };
}

// ---------- Partidas sueltas ----------
//
// La del emulador de la web (js/jugar, ver «fuentes» en js/partida/vinculo.js) no está guardada con un locke
// (partidas.js): se lee de sus bytes al abrir la ventana, y así se pinta igual que una vinculada.

const sueltas = new Map(); // id -> la partida convertida (como las de partidas.js)

export async function leerPartidaSuelta(id) {
  const bytes = await leerArchivo(id);
  const formato = formatoDeSeguro(bytes);
  if (formato.preparar) await formato.preparar();
  sueltas.set(id, { ...(await convertirPartida(formato.leer(bytes))), actualizada: Date.now() });
  return sueltas.get(id);
}

// La partida tal y como está guardada (sin los cambios de la ventana): la del locke o la suelta
export function partidaGuardada(id) {
  return sueltas.get(id) || partidaDe(id);
}

// ---------- Cambios sin guardar ----------
//
// Los cambios no se escriben uno a uno: se hacen sobre una copia en memoria de la partida (el
// borrador) y se guardan todos juntos al cerrar la ventana «Partida» (guardarCambios), con
// una sola copia de seguridad y una sola línea en la actividad. Si mientras tanto la partida
// del disco cambia (se ha guardado en el juego), no se escribe.
//
//   borrador: { idLocke, base (la del disco al empezar), bytes (con los cambios), vista (para
//               pintarla, como las de js/partida/partidas.js), metidos: [llaves], cambiados: [[vieja, nueva]], detalles: [] }

// Marcas de los detalles (no se enseñan tal cual: los de la bolsa se resumen al guardar)
const CAMBIOS_DE_SITIO = "cambios de sitio";
export const BOLSA = "bolsa";

let borrador = null;
let alCambiar = () => {};

// Lo que se hace cada vez que cambia el borrador (repintar la ventana «Partida»)
export function alCambiarBorrador(funcion) {
  alCambiar = funcion;
}

export function hayCambios(idLocke) {
  return Boolean(borrador && borrador.idLocke === idLocke && borrador.detalles.length);
}

export function cuantosCambios(idLocke) {
  return hayCambios(idLocke) ? borrador.detalles.length : 0;
}

// La partida con los cambios sin guardar, como la guardada en partidas.js (null si no hay)
export function vistaConCambios(idLocke) {
  return hayCambios(idLocke) ? borrador.vista : null;
}

// Los bytes de la partida tal y como se ve en la ventana (para exportar una caja): con los cambios
// sin guardar, si hay. A diferencia de partidaDeTrabajo, no empieza un borrador.
export async function bytesComoSeVen(idLocke) {
  return hayCambios(idLocke) ? borrador.bytes : leerArchivo(idLocke);
}

// La partida sobre la que se trabaja: la del borrador o, sin cambios, la del disco. Con lo que
// haga falta para leerla ya cargado (los datos de GS Vitro)
export async function partidaDeTrabajo(idLocke) {
  if (hayCambios(idLocke)) return borrador.bytes;
  const bytes = await leerArchivo(idLocke);
  const formato = formatoDeSeguro(bytes);
  if (formato.preparar) await formato.preparar();
  borrador = { idLocke, base: bytes, bytes, vista: null, metidos: [], cambiados: [], creados: [], noCreados: [], detalles: [] };
  return bytes;
}

export function descartarCambios() {
  borrador = null;
  alCambiar();
}

// Que en ese sitio siga el mismo Pokémon (llave 0: que siga vacío)
export function comprobarSitio(h, sitio, llave) {
  if (llaveDe(mirar(h, sitio)) !== llave) throw new Error(t("La partida ha cambiado. Ciérrala y vuelve a abrirla."));
}

// Mover, borrar, meter...: hacer(h) cambia los huecos (js/partida/huecos.js) y devuelve las
// llaves de los Pokémon que mete (no cuentan como capturas ni como muertos). detalle: lo que
// se apunta en la actividad al guardar (mover no apunta nada).
// hacer(h) puede devolver también { metidos, cambiados, creados, noCreados }: los que cambian de llave al editarlos, los creados de cero en la
// web (su juego de origen sale como «NuzTheLocke») y los que dejan de serlo
export function cambiarHuecos(idLocke, hacer, detalle = "") {
  return cambiarPartida(idLocke, (original) => {
    const juego = formatoDeSeguro(original).id;
    const h = abrirHuecos(original, (especie, forma) => basesDe(especie, forma, juego));
    const r = hacer(h) || [];
    return { nuevo: escribirHuecos(h), ...(Array.isArray(r) ? { metidos: r } : r) };
  }, detalle);
}

// Cualquier otro cambio: transformar(partida) devuelve { nuevo, metidos?, cambiados?, creados?, noCreados? }
export async function cambiarPartida(idLocke, transformar, detalle = "") {
  await prepararDatos();
  const original = await partidaDeTrabajo(idLocke);
  const { nuevo, metidos = [], cambiados = [], creados = [], noCreados = [] } = transformar(original);
  const vista = await convertirPartida(formatoDeSeguro(nuevo).leer(nuevo));
  borrador.bytes = nuevo;
  borrador.vista = vista;
  borrador.metidos.push(...metidos);
  borrador.cambiados.push(...cambiados);
  borrador.creados.push(...creados);
  borrador.noCreados.push(...noCreados);
  borrador.detalles.push(detalle || CAMBIOS_DE_SITIO);
  alCambiar();
}

// Escribe todos los cambios en el archivo. Tiene que ser con un clic (el permiso). idLocke: el de la partida (en
// la de «Jugar», «jugar:...»: lo apuntado va a su locke, si sigue uno)
export async function guardarCambios(idPartida) {
  if (!hayCambios(idPartida)) return;
  const idLocke = lockeDeLaPartida(idPartida);
  const b = borrador;
  await escribirPartida(idPartida, (enDisco) => {
    if (enDisco.length !== b.base.length || enDisco.some((byte, i) => byte !== b.base[i])) {
      throw new Error(t("La partida del disco ha cambiado desde que empezaste (¿has guardado en el juego?). Descarta los cambios y vuelve a hacerlos con el juego cerrado."));
    }
    if (idLocke && b.metidos.length) marcarMetidos(idLocke, b.metidos);
    if (idLocke && b.cambiados.length) marcarCambiados(idLocke, b.cambiados);
    if (idLocke && b.creados.length) marcarCreados(idLocke, b.creados);
    if (idLocke && b.noCreados.length) marcarCreados(idLocke, b.noCreados, false);
    return b.bytes;
  });
  if (borrador === b) borrador = null;
  sumarContador("editar-partida"); // para los logros
  try {
    apuntarEditada(formatoDeSeguro(b.bytes).leer(b.bytes)); // (ya no vale para el premio del locke de la semana)
  } catch (error) {
    console.warn("No se ha podido apuntar que esa partida se ha editado", error);
  }
  if (b.detalles.includes(BOLSA)) sumarContador("bolsa-partida");
  alCambiar();
  // En la actividad, una sola línea (los cambios de sitio no cuentan, salvo si no hay más). Lo
  // de la bolsa, como ha quedado al final.
  const formato = formatoDeSeguro(b.bytes);
  const { leerMochila } = formato.mochila;
  const bolsa = b.detalles.includes(BOLSA) ? resumenMochila(leerMochila(b.base), leerMochila(b.bytes), formato.id) : "";
  const detalles = [...new Set(b.detalles.filter((d) => d !== CAMBIOS_DE_SITIO && d !== BOLSA)), ...(bolsa ? [bolsa] : [])];
  if (idLocke) await apuntarSuceso(idLocke, "edicion", { detalle: detalles.length ? detalles.join("; ") : t(CAMBIOS_DE_SITIO) });
}
