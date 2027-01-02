// ---------- Lockes de la semana ya preparados ----------
//
// Para el administrador: en «Nuevo locke», con «Locke de la semana» encendido, se elige uno y la ventana queda rellena (se
// puede cambiar lo que sea antes de crearlo). Se propone el primero que no se haya usado; los usados se apuntan en su perfil
// (semanasHechas). Van alternando, una semana randomlocke y otra normal, y se empieza por un randomlocke de Platino: es el
// juego en el que mejor se puede comprobar una partida (js/partida/cuentas.js).
//
// Para añadir más, al final de LISTA. El nombre y la descripción se guardan en español y cada uno los lee en su idioma (como
// todo, con su traducción en js/idiomas/*/lockes.js); nombreEn es para el anuncio en inglés. Las normas, un conjunto de los ya
// hechos (js/comun/normas.js), que también están traducidas. Mejor juegos de los que se sabe si se ha pasado la Liga (los
// de js/partida/convertir.js, controlDe) y que casi todos se puedan jugar en «Jugar».

import { copiaParaLocke, ID_HECHO } from "../comun/normas.js";
import { PREMIO } from "../comun/semana.js";
import { completarReglas } from "../randomizer/reglas.js";

// Otros Pokémon por todas partes, pero cada uno tal y como es
const AL_AZAR = {
  iniciales: { modo: "cualquiera" },
  salvajes: { modo: "cualquiera" },
  entrenadores: { modo: "parecida" },
  estaticos: { modo: "cualquiera" },
  intercambios: { modo: "cualquiera" },
  evoluciones: { dificiles: true },
  objetos: { suelo: true, sinMalos: true }
};

// Y además, ni los Pokémon son los de siempre
const IRRECONOCIBLE = {
  ...AL_AZAR,
  tipos: { modo: "azar", familia: true },
  habilidades: { modo: "azar", familia: true, sinMalas: true },
  ataques: { modo: "azar", deSuTipo: true, tipo: 50, inicio: 4, sinMalos: true }
};

const LISTA = [
  {
    id: "platino-random", nombre: "Sinnoh al azar", nombreEn: "Random Sinnoh", juego: "platino", normas: "randomlocke", random: AL_AZAR,
    descripcion: "Platino con todos los Pokémon cambiados de sitio. No sabrás qué lleva un líder hasta que lo tengas delante."
  },
  {
    id: "frlg-tres", nombre: "Kanto con tres vidas", nombreEn: "Kanto on three lives", juego: "frlg", normas: "clasico", vidas: 3,
    descripcion: "Las normas de siempre, pero con tres vidas para toda la aventura. Aquí cuenta cada combate."
  },
  {
    id: "bw-random", nombre: "Teselia del revés", nombreEn: "Unova inside out", juego: "bw", normas: "randomlocke", random: AL_AZAR,
    descripcion: "Negro o Blanco con los Pokémon al azar: hasta el primer entrenador del camino puede darte un susto."
  },
  {
    id: "hgss-agua", nombre: "Johto a nado", nombreEn: "Swimming across Johto", juego: "hgss", normas: "monotipo", monotipo: "water", vidas: 8,
    descripcion: "HeartGold o SoulSilver con un equipo en el que todos sean de tipo Agua. Piensa bien cada captura, que al principio no abundan."
  },
  {
    id: "frlg-random", nombre: "Kanto patas arriba", nombreEn: "Kanto upside down", juego: "frlg", normas: "randomlocke", random: AL_AZAR,
    descripcion: "Rojo Fuego o Verde Hoja, pero nada está donde lo recuerdas: el inicial, los salvajes y los equipos de los entrenadores salen al azar. A cada uno le toca una ROM distinta."
  },
  {
    id: "b2w2-hardcore", nombre: "Teselia sin red", nombreEn: "Unova without a net", juego: "b2w2", normas: "hardcore", vidas: 5,
    descripcion: "Negro 2 o Blanco 2 en modo hardcore: sin pasarte del nivel del líder, sin objetos en combate y con cinco vidas para toda la aventura."
  },
  {
    id: "hgss-random", nombre: "Johto a ciegas", nombreEn: "Johto blindfolded", juego: "hgss", normas: "randomlocke", random: AL_AZAR,
    descripcion: "Johto con los Pokémon al azar. Tu inicial puede ser cualquiera: lo primero es ver con quién te toca viajar."
  },
  {
    id: "platino-clasico", nombre: "Vuelta a Sinnoh", nombreEn: "Back to Sinnoh", juego: "platino", normas: "clasico",
    descripcion: "Platino con las normas de siempre: una captura por zona, mote para todos y el que cae no vuelve. Perfecto si es tu primer Nuzlocke."
  },
  {
    id: "b2w2-irreconocible", nombre: "Teselia irreconocible", nombreEn: "Unrecognisable Unova", juego: "b2w2", normas: "randomlocke", random: IRRECONOCIBLE,
    descripcion: "Aquí no te sirve lo que ya sabes: cambian los Pokémon, sus tipos, sus habilidades y los ataques que aprenden. Mira bien a cada uno antes de combatir."
  },
  {
    id: "xy-clasico", nombre: "Paseo por Kalos", nombreEn: "A stroll through Kalos", juego: "xy", normas: "clasico",
    descripcion: "X o Y con las normas de siempre. Un locke tranquilo para encariñarte con tu equipo, aunque sea lo peor que puedes hacer en un Nuzlocke."
  },
  {
    id: "oras-random", nombre: "Hoenn por sorpresa", nombreEn: "Surprise Hoenn", juego: "oras", normas: "randomlocke", random: AL_AZAR,
    descripcion: "Rubí Omega o Zafiro Alfa con los Pokémon al azar. Cada ruta es una sorpresa, y cada rival también."
  },
  {
    id: "platino-hardcore", nombre: "Sinnoh en serio", nombreEn: "Serious Sinnoh", juego: "platino", normas: "hardcore", vidas: 5,
    descripcion: "Platino en modo hardcore: sin pasarte del nivel del líder, sin objetos en combate y con cinco vidas. Y al final espera Cintia."
  }
];

// Con la forma de un locke, para rellenar la ventana de «Nuevo locke» (./index.js)
export const PREPARADAS = LISTA.map(({ vidas = 10, premio = PREMIO, normas, random, monotipo, ...resto }) => ({
  ...resto,
  vidas,
  premio,
  conjunto: normas,
  get normas() {
    return copiaParaLocke(`${ID_HECHO}${normas}`);
  },
  randomizer: random ? { nombre: "", reglas: completarReglas(random) } : null,
  arbitro: { nivel: normas === "hardcore" || normas === "randomlocke", captura: true, motes: true, repetidos: true, monotipo: monotipo || false }
}));

export const preparadaPorId = (id) => PREPARADAS.find((cada) => cada.id === id) || null;
export const nombreEnIngles = (nombre) => (LISTA.find((cada) => cada.nombre === nombre) || {}).nombreEn || nombre;
