// ---------- Más generaciones: los textos ----------
//
// Cómo se llama y qué dice de sí lo que se añade (nombres, descripciones, Pokédex, mensajes de combate...): detrás de los
// textos del juego de cada uno (a/0/0/2), en su idioma. Lo que va detrás, en datos/mezcla-textos-{es,en,fr,it,de}.json (lo hace
// herramientas/generar-textos-mezcla.mjs, donde está explicado cómo es). Lo que se puede sacar de lo que ya dice el juego
// (cómo se cuenta que alguien usa un ataque, cómo se escriben la altura y el peso...), aquí.

import { leerNarc, crearNarc } from "./rom-nds.js";
import { leerTextos, escribirTextos } from "./textos-bw.js";

// Los idiomas de los juegos, por la última letra de su código (los japoneses y coreanos no tienen estos textos)
const IDIOMAS = { E: "en", O: "en", S: "es", F: "fr", I: "it", D: "de" };
export const idiomaDeLaRom = (codigo) => IDIOMAS[codigo[3]] || null;

const USA_UN_ATAQUE = 16; // tres por ataque: el propio, uno salvaje y el del rival
const OBJETOS = 64;
const ESPECIES = 90;
const ATAQUES = 403;
const ALTURA = 451;
const PESO = 471;
const CON_ARTICULO = 481; // «una Poción», «a Potion»
const EN_PLURAL = 482;
const ESPECIE_CON_ARTICULO = 483;
const BULBASAUR = 1;
const IVYSAUR = 2;
const NO_HAY = "-----"; // el ataque que no existe

const VOCAL = /^[aeiou]/i;
const decimas = (n) => [Math.floor(n / 10), n % 10];

// original: el a/0/0/2 del juego; textos: el archivo de su idioma. Devuelve el que queda
export function juntarTextos(original, { archivos, altura, peso }) {
  const narc = leerNarc(original);
  const leer = (n) => leerTextos(narc.archivos[n]).entradas.map((e) => e.texto);
  const quedan = {};

  for (const [n, { desde, mas, cambia = {} }] of Object.entries(archivos)) {
    const suyos = leer(n);
    if (suyos.length !== desde) throw new Error("Esta ROM ya tiene cambios en sus textos: hace falta la original, sin modificar.");
    const todos = [...suyos, ...mas];
    for (const [i, texto] of Object.entries(cambia)) todos[i] = texto;
    quedan[n] = todos.map((texto) => (typeof texto === "number" ? todos[texto] : texto));
  }

  // «¡Pikachu ha usado ...!»: como lo dice del primer ataque
  const ataques = quedan[ATAQUES];
  const usa = leer(USA_UN_ATAQUE);
  const [propio, salvaje, rival] = usa.slice(3, 6);
  for (const nombre of ataques.slice(usa.length / 3)) {
    const comoEl = (frase) => (nombre && nombre !== NO_HAY ? frase.replace(ataques[1], nombre) : "");
    usa.push(comoEl(propio), comoEl(salvaje), comoEl(rival));
  }
  quedan[USA_UN_ATAQUE] = usa;

  // La altura (en metros o en pies y pulgadas) y el peso (en kilos o en libras): como los de Bulbasaur, 0,7 m y 6,9 kg
  const alturas = leer(ALTURA);
  const enMetros = alturas[BULBASAUR].includes("m");
  const escribirAltura = (dm) => {
    if (enMetros) return decimas(dm);
    const pulgadas = Math.round(dm / 0.254);
    return [Math.floor(pulgadas / 12), String(pulgadas % 12).padStart(2, "0")];
  };
  const pesos = leer(PESO);
  const enKilos = pesos[BULBASAUR].includes("kg");
  const escribirPeso = (hg) => decimas(enKilos ? hg : Math.round(hg * 2.20462));
  const como = (muestra, [entero, resto]) => muestra.replace(/\d+(\D+)\d+/, (_, separador) => `${entero}${separador}${resto}`);
  quedan[ALTURA] = [...alturas, ...altura.map((dm) => como(alturas[BULBASAUR], escribirAltura(dm)))];
  quedan[PESO] = [...pesos, ...peso.map((hg) => como(pesos[BULBASAUR], escribirPeso(hg)))];

  // Con su artículo: en inglés, como los de siempre (a, an); en los demás, que no se puede saber cuál le toca, sin él. (Donde
  // el juego no tiene escritos los suyos, como el español, solo el nombre)
  const conArticulo = (n, nombres, [consonante, vocal]) => {
    const suyos = leer(n);
    const ingles = /\ba\W/.test(suyos[consonante]) && /\ban\W/.test(suyos[vocal]);
    quedan[n] = nombres.map((nombre, i) => {
      if (i < suyos.length) return suyos[i] || nombre;
      if (!ingles || !nombre) return nombre;
      const muestra = VOCAL.test(nombre) ? vocal : consonante;
      return suyos[muestra].replace(nombres[muestra], nombre);
    });
  };
  const POKE_BALL = 4;
  const ULTRA_BALL = 2;
  conArticulo(CON_ARTICULO, quedan[OBJETOS], [POKE_BALL, ULTRA_BALL]);
  conArticulo(ESPECIE_CON_ARTICULO, quedan[ESPECIES], [BULBASAUR, IVYSAUR]);
  quedan[EN_PLURAL] = [...leer(EN_PLURAL), ...quedan[OBJETOS].slice(leer(EN_PLURAL).length)];

  for (const [n, lineas] of Object.entries(quedan)) narc.archivos[n] = escribirTextos(narc.archivos[n], lineas);
  return crearNarc(narc);
}
