// ---------- El vigilante del locke de la semana ----------
//
// Como tiene premio, cada vez que se lee una partida suya se compara con la lectura anterior: lo que dice el juego que se ha
// jugado (./cuentas.js) tiene que dar para lo que ha cambiado. Lo que no cuadra se apunta como «señales» (qué significa cada
// una, en ./senales.js) y el premio espera a que el administrador lo mire (./premio.js). Nadie queda fuera solo por esto.
//
// Da igual que la web esté cerrada mientras se juega: al volver a leer la partida, sus cuentas dicen lo que ha pasado entre
// medias. Lo que no se puede ver es lo que cambie quien sepa editar también esas cuentas.
//
//   vigilar(...) -> { huella, cuando, medallas, cuentas, sellos, mirados, senales, diario }, que se queda con la partida
//     medallas  las que tiene, un bit cada una
//     mirados   los Pokémon ya comprobados
//     diario    una línea por cada vez que aparece una medalla: «medallas|segundos|guardados|entrenadores|fecha»
//
// En el perfil se queda un resumen, para seguir comparando aunque se desvincule y se vuelva a vincular (./premio.js).

import { cuentasDe } from "./cuentas.js";
import { juntarSenales } from "./senales.js";

const ENTRE_MEDALLAS = 120;  // segundos de juego: en menos no hay quien gane dos gimnasios
const CAPTURAS_DE_MAS = 8;   // iniciales, regalos y fósiles no cuentan como capturas
const MAX_DIARIO = 40;
const MAX_MIRADOS = 600;

const contar = (bits) => bits.toString(2).replaceAll("0", "").length;
const tiempoDe = (linea) => Number(linea.split("|")[1]) || 0;

// ---------- Lo que ha cambiado desde la lectura anterior ----------

const SUBEN = ["guardados", "tiempo", "combates", "entrenadores", "capturas"];

function haVuelto(antes, ahora) {
  if (SUBEN.some((cual) => antes[cual] !== null && ahora[cual] !== null && ahora[cual] < antes[cual])) return true;
  return ahora.guardados !== null && ahora.guardados === antes.guardados && ahora.tiempo !== antes.tiempo;
}

// Con los mismos guardados, otro contenido
const haCambiado = (antes, ahora) => ahora.some((sello, i) => antes[i] && antes[i] !== sello && antes[i].split(":")[0] === sello.split(":")[0]);

function deLasMedallas(nuevas, antes, ahora, { desde, cuando }) {
  const senales = [];
  const mas = (cual) => (ahora[cual] === null ? null : Math.max(0, ahora[cual] - ((antes.cuentas || {})[cual] || 0)));
  const peleas = ahora.entrenadores === null ? mas("combates") : mas("entrenadores");
  if (peleas !== null && peleas < nuevas) senales.push(`combates|${nuevas}|${peleas}`);
  else if (nuevas > 1 && ahora.guardados !== null && mas("guardados") < nuevas) senales.push(`guardar|${nuevas}`);
  // Desde la medalla anterior y, si son varias, también desde la otra lectura. Sin saber cuánto se ha jugado, por el reloj
  const sabe = ahora.tiempo !== null;
  const hace = sabe ? mas("tiempo") : antes.cuando ? Math.round((cuando - antes.cuando) / 1000) : Infinity;
  if (sabe && ahora.tiempo - desde < ENTRE_MEDALLAS * nuevas) senales.push(`imposible|${nuevas}|${Math.max(0, ahora.tiempo - desde)}`);
  else if (nuevas > 1 && hace < (sabe ? ENTRE_MEDALLAS : 60) * (nuevas - 1)) senales.push(`imposible|${nuevas}|${hace}`);
  return senales;
}

// ---------- Los Pokémon ----------

// El lugar que llevan los de los intercambios del propio juego, con su personaje (en HeartGold y SoulSilver, también los que
// te prestan Webster y Kirk)
const DE_PERSONAJES = { frlg: [254], dp: [2001], platino: [2001], hgss: [2001, 183, 130], bw: [30002], b2w2: [30002], boundless: [30002], xy: [30001], oras: [30001], sm: [30001], usum: [30001] };

const deHuevo = (p) => Boolean(p.huevo || p.lugarHuevo);

function esAjeno(p, leida) {
  if (p.huevo || DE_PERSONAJES[leida.juego].includes(p.lugar)) return false;
  if (leida.gen === 5 && p.entrenador === "N") return false; // (los suyos se capturan así)
  return p.idEntrenador !== undefined && leida.control ? p.idEntrenador !== leida.control.id : p.entrenador !== leida.entrenador;
}

// En la 3.ª y la 4.ª generación, el juego saca de una misma tirada de dados el PID del Pokémon y sus IV. Un editor pone los
// que le dicen, y ya no casan. (Métodos 1, 2 y 4; comprobado con los Pokémon de seis partidas reales)
const siguiente = (s) => (Math.imul(s, 0x41c64e6d) + 0x6073) >>> 0;

function salenDeLaTirada(pid, [ps, ata, def, atE, dfE, vel]) {
  const unos = ps | (ata << 5) | (def << 10);
  const otros = vel | (atE << 5) | (dfE << 10);
  const quince = (s) => (s >>> 16) & 0x7fff;
  const bajo = pid & 0xffff;
  const alto = pid >>> 16;
  for (const [primero, segundo] of [[bajo, alto], [alto, bajo]]) {
    for (let resto = 0; resto < 0x10000; resto++) {
      const s1 = siguiente(((primero << 16) | resto) >>> 0);
      if (s1 >>> 16 !== segundo) continue;
      const s2 = siguiente(s1);
      const s3 = siguiente(s2);
      const s4 = siguiente(s3);
      if ((quince(s2) === unos && (quince(s3) === otros || quince(s4) === otros)) || (quince(s3) === unos && quince(s4) === otros)) return true;
    }
  }
  return false;
}

function estaCocinado(p, { gen }, conMentas) {
  if ((p.evs || []).reduce((suma, ev) => suma + ev, 0) > 510) return true;
  if (gen > 4 || (gen === 3 && conMentas)) return false; // (las mentas del randomizer le buscan otro PID)
  // Los que el juego hace de otra manera: los de huevo, los variocolor, los del Gran Encanto, el Pichu de la oreja picuda y,
  // en Rojo Fuego, los legendarios que corretean, que pierden casi todos los IV
  if (deHuevo(p) || p.shiny || p.llave < 0x100 || (p.especie === 172 && p.forma)) return false;
  if (gen === 3 && p.ivs[1] < 8 && p.ivs.slice(2).every((iv) => iv === 0)) return false;
  return !salenDeLaTirada(p.llave >>> 0, p.ivs);
}

function deLosPokemon(leida, cuentas, mirados, nombres, conMentas) {
  const senales = [];
  if (!DE_PERSONAJES[leida.juego]) return senales;
  const todos = [...leida.equipo, ...leida.cajas.flatMap((caja) => caja.pokemon)];
  let propios = 0;
  for (const p of todos) {
    const ajeno = esAjeno(p, leida);
    if (!ajeno && !deHuevo(p) && !DE_PERSONAJES[leida.juego].includes(p.lugar)) propios++;
    const cual = `${p.llave}${p.huevo ? "h" : ""}.${(p.ivs || []).map((iv) => iv.toString(32)).join("")}`;
    if (mirados.has(cual)) continue;
    mirados.add(cual);
    const nombre = nombres.get(p.llave) || `#${p.especie}`;
    if (ajeno) senales.push(`ajeno|${nombre}|${p.entrenador}`);
    else if (!DE_PERSONAJES[leida.juego].includes(p.lugar) && estaCocinado(p, leida, conMentas)) senales.push(`cocinado|${nombre}`);
  }
  if (cuentas.capturas !== null && propios > cuentas.capturas + CAPTURAS_DE_MAS) senales.push(`capturas|${propios}|${cuentas.capturas}`);
  return senales;
}

// ---------- Todo ----------

// bytes: el archivo. leida: lo que ha leído de él su lector. nueva: lo mismo, ya convertido (./convertir.js), para los nombres.
// antes: lo de la última vez, con la partida o, si se ha desvinculado, lo del perfil
export function vigilar(locke, bytes, leida, nueva, antes, cuando = Date.now()) {
  const { huella } = nueva;
  const sabido = antes && antes.huella === huella ? antes : null;
  const leidas = huella ? cuentasDe(bytes) : null;
  if (!leidas) return sabido; // aún no ha empezado, o el emulador está a mitad de guardar: la próxima vez
  const { cuentas, sellos } = leidas;
  const medallas = (nueva.medallas || []).reduce((bits, tiene, i) => (tiene ? bits | (1 << i) : bits), 0) >>> 0;
  const cuantas = contar(medallas);

  const vistas = [];
  let diario = (sabido && sabido.diario) || [];
  if (sabido && haVuelto(sabido.cuentas, cuentas)) {
    vistas.push(`atras|${contar(sabido.medallas)}`);
    diario = diario.filter((linea) => tiempoDe(linea) <= cuentas.tiempo);
  } else if (sabido && haCambiado(sabido.sellos, sellos)) vistas.push(`cambiada|${contar(sabido.medallas)}`);

  const nuevas = contar((medallas & ~((sabido && sabido.medallas) || 0)) >>> 0);
  if (nuevas) {
    const desde = diario.length ? tiempoDe(diario[diario.length - 1]) : 0;
    vistas.push(...deLasMedallas(nuevas, sabido || {}, cuentas, { desde, cuando }));
    diario = [...diario, `${cuantas}|${cuentas.tiempo ?? ""}|${cuentas.guardados ?? ""}|${cuentas.entrenadores ?? cuentas.combates ?? ""}|${cuando}`].slice(-MAX_DIARIO);
  }

  const mirados = new Set((sabido && sabido.mirados) || []);
  const nombres = new Map([...nueva.equipo, ...nueva.cajas.flatMap((caja) => caja.pokemon)].map((p) => [p.llave, p.nombre]));
  const conMentas = Boolean(locke.randomizer && ((locke.randomizer.reglas || {}).objetos || {}).mentas);
  vistas.push(...deLosPokemon(leida, cuentas, mirados, nombres, conMentas));

  return {
    huella, cuando, medallas, cuentas, sellos, diario,
    mirados: [...mirados].slice(-MAX_MIRADOS),
    senales: juntarSenales((sabido && sabido.senales) || [], vistas)
  };
}
