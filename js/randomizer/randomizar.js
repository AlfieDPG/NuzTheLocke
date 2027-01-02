// ---------- Randomizar ----------
//
// randomizarROM(bytes, reglas, semilla): la ROM (que se cambia ahí mismo) con las normas de
// ./reglas.js. De momento, Negro 2 / Blanco 2. Cada apartado tiene su propio azar (sembrado con
// la semilla y su nombre): cambiar una norma no cambia lo que sale en los demás.
// Devuelve un resumen sin spoilers: qué se ha tocado, no cómo.

import { RomNDS } from "./rom-nds.js";
import { RomGBA, esRomGBA } from "./rom-gba.js";
import { crearAzar } from "./azar.js";
import { completarReglas, conTodosLosSalvajes } from "./reglas.js";
import { cargarDatosRandomizer, montarDatosRandomizer, clasificarObjetos, deGeneracion } from "./datos.js";
import { multiplesDe } from "./multiples.js";
import { TIPOS_ES } from "../comun/tipos.js"; // en español: van dentro del juego
import { formaDeJuego } from "../comun/formas-juego.js";
import { HABILIDADES_NUNCA, HABILIDADES_MALAS, ATAQUES_MALOS, ATAQUES_INUTILES, ATAQUES_EXCLUSIVOS } from "./vetados.js";
import { ULTIMA_ESPECIE, ULTIMO_ATAQUE, ULTIMA_HABILIDAD, EVO, TIPOS } from "./juego-gen5.js";
import { esGen4 } from "./juego-gen4-ident.js";
import { prepararFormas, previasDeFormas, formasEnOrden, formaDestino } from "./formas.js";

// El módulo de cada generación (todos exportan lo mismo): se carga el que toca
async function cargarMotor(rom) {
  if (rom.esSwitch) return rom.juego === "bdsp" ? import("./juego-bdsp.js") : import("./juego-swsh.js");
  if (rom.es3DS) return import("./juego-3ds.js");
  if (rom.esGBA) return import("./juego-gba.js");
  return esGen4(rom) ? import("./juego-gen4.js") : import("./juego-gen5.js");
}

// Legendarios y singulares hasta gen 5
const LEGENDARIOS = new Set([
  144, 145, 146, 150, 151, 243, 244, 245, 249, 250, 251, 377, 378, 379, 380, 381, 382, 383, 384, 385, 386,
  480, 481, 482, 483, 484, 485, 486, 487, 488, 489, 490, 491, 492, 493, 494, 638, 639, 640, 641, 642, 643,
  644, 645, 646, 647, 648, 649
]);
const rango = (desde, hasta) => Array.from({ length: hasta - desde + 1 }, (_, k) => desde + k);
// Los que acaban el combate o debilitan al que los usa (Remolino, Rugido, Teletransporte, Autodestrucción, Explosión,
// Mismodestino, Canto Mortal, Legado, Deseo Cura, Danza Lunar, Sacrificio y Bruma Explosiva) y Huida: en el primer combate (la inicial, a nivel 5) y
// en los que el juego hace a su manera (perfil.primerosCombates), el juego se queda a medias si acaba antes de tiempo
const ATAQUES_FIN = new Set([18, 46, 100, 120, 153, 194, 195, 262, 361, 461, 515, 802]);
// Datos de los ataques al azar: los de varios golpes (su potencia, repartida entre los golpes que dan de media), los de
// fulminar (Guillotina, Perforador, Fisura, Frío Polar: su precisión no se toca) y Forcejeo (no se toca nada)
const GOLPES = new Map([
  ...[3, 4, 31, 42, 131, 140, 154, 198, 292, 331, 333, 350, 541, 594, 799].map((id) => [id, 3]),
  ...[24, 41, 155, 458, 530, 544, 742, 751, 814].map((id) => [id, 2]),
  ...[167, 813, 818].map((id) => [id, 3])
]);
const FULMINAN = new Set([12, 32, 90, 329]);
const FORCEJEO = 165;
// Captura más fácil: el ratio de captura mínimo de cada nivel (los legendarios, la mitad, salvo con la máxima)
const MINIMOS_CAPTURA = [0, 100, 190, 255];
const HUIDA = 50;
const NIVEL_INICIAL = 5;
const PIEDRAS = [80, 81, 82, 83, 84, 85]; // Solar, Lunar, Fuego, Trueno, Agua, Hoja
const PIEDRAS_EVOLUTIVAS = [...PIEDRAS, 107, 108, 109]; // y Piedra Brillante, Noche y Alba
// La piedra que le pega a cada tipo (para las evoluciones que se facilitan con una)
const PIEDRA_DE_TIPO = { fire: 82, water: 84, electric: 83, grass: 85, ghost: 108, dark: 108, fairy: 107, flying: 107, psychic: 81, fighting: 109, ice: 109 };
const CARAMELO_RARO = 50;
// «Esenciales baratos»: los Caramelos Raros y las Poké Balls que se compran (de la Ultra Ball a la
// Veloz Ball; ni la Master ni la Gloria), a 10 ₽: en un locke se compran a montones
const POKE_BALLS = rango(2, 15);
const PRECIO_ESENCIAL = 10;
const NINCADA = 290;
const SHEDINJA = 292;
const MAX_EQUIPO = 6;
const MAX_EN_PAREJA = 3;
const BLOQUES_MT_DS = 13; // bytes de compatibilidad con las MT y MO (en Negro 2 y Blanco 2, 95 MT y 6 MO; en la 4.ª generación, 92 y 8)
// Cuántas MT, cuántas MO y cuántas MT más van detrás de las MO (solo Negro y Blanco y su segunda parte)
const bitsMT = (datos) => datos.perfil.bitsMT || { tm: 92, hm: 6, extra: 3 };
const GRUPOS_TUTOR = [15, 17, 13, 15]; // cuántos ataques de cada grupo de tutores (4 bytes cada uno)
// Dónde empieza cada grupo en la lista de ataques de los tutores (que va en otro orden: 13, 15, 15, 17)
const ORDEN_TUTOR = [13, 43, 0, 28];

// ---------- Utilidades ----------

const todas = (datos) => datos.especies.filter(Boolean);

function candidatas(datos, { sinLegendarios }) {
  return todas(datos).filter((e) => !(sinLegendarios && LEGENDARIOS.has(e.id)));
}

// Para los fijos, los regalos y los intercambios que van con los salvajes (conTodosLosSalvajes, en ./reglas.js): con «Sin
// legendarios», donde había uno puede salir cualquiera, y en los demás sitios, no salen
function candidatasPara(datos, reglas, clave = "modo") {
  const todos = todas(datos);
  const normales = candidatas(datos, { sinLegendarios: (reglas.sinLegendariosEn || []).includes(clave) });
  return (original) => (LEGENDARIOS.has(original) ? todos : normales);
}

// Una especie para sustituir a «original». Con «parecida», de las que más se le acercan en
// estadísticas totales (±10 % y abriendo el margen si hay pocas). evitar: las ya usadas.
// Nunca la misma que había (parecería que se ha saltado ese): en su lugar, la siguiente de la lista
function sustituta(azar, original, lista, modo, evitar) {
  const libres = evitar ? lista.filter((e) => !evitar.has(e.id)) : lista;
  const donde = libres.length ? libres : lista;
  const elegir = (posibles) => {
    const elegida = azar.elegir(posibles);
    return original && elegida.id === original.id ? posibles[(posibles.indexOf(elegida) + 1) % posibles.length] : elegida;
  };
  if (modo !== "parecida" || !original) return elegir(donde);
  for (let margen = 0.1; margen < 1; margen += 0.05) {
    const cerca = donde.filter((e) => Math.abs(e.total - original.total) <= original.total * margen);
    if (cerca.length >= 5) return elegir(cerca);
  }
  return elegir(donde);
}

function subirNivel(nivel, porcentaje) {
  return porcentaje ? Math.max(1, Math.min(100, Math.round(nivel * (1 + porcentaje / 100)))) : nivel;
}

// La forma final de una especie (al azar entre sus ramas)
function finalDe(azar, datos, id) {
  let actual = datos.especies[id];
  for (let i = 0; i < 4 && actual && actual.evoluciones.length; i++) {
    const evo = azar.elegir(actual.evoluciones);
    const siguiente = datos.especies[evo.especie];
    if (!siguiente) break;
    actual = siguiente;
  }
  return actual;
}

const tieneDosEvoluciones = (datos, e) =>
  !e.previa && e.evoluciones.some((evo) => datos.especies[evo.especie] && datos.especies[evo.especie].evoluciones.length);

// De quién evoluciona (las formas pueden venir de otra forma: ver ./formas.js), o null
const madreDe = (datos, e) => e.previaDe || (e.previa && datos.especies[e.previa]) || null;

// Quién evoluciona de quién, otra vez (tras cambiar las evoluciones)
function recalcularPrevias(datos) {
  for (const e of todas(datos)) e.previa = 0;
  for (const e of todas(datos)) for (const evo of e.evoluciones) if (datos.especies[evo.especie]) datos.especies[evo.especie].previa = e.id;
}

// Recorre cada familia desde la base: hacer(evolución, de quién evoluciona)
function porFamilias(datos, hacer) {
  const vistos = new Set();
  const bajar = (e) => {
    vistos.add(e.id);
    for (const evo of e.evoluciones) {
      const hija = datos.especies[evo.especie];
      if (!hija || vistos.has(hija.id)) continue;
      hacer(hija, e);
      bajar(hija);
    }
  };
  for (const e of todas(datos)) if (!e.previa) bajar(e);
}

const sumar = (lista) => lista.reduce((a, b) => a + b, 0);

// ---------- Estadísticas y tipos ----------

// Las de otra generación (de deGeneracion, en ./datos.js)
function statsDeGeneracion(datos, modernas) {
  for (const e of todas(datos)) {
    const s = modernas[e.id];
    if (!s || !s.every((n) => n > 0 && n <= 255)) continue;
    e.stats = s.slice();
    e.total = sumar(s);
  }
}

// Un total, repartido al azar (con un mínimo en cada una). ps: los PS, si ya están puestos (los de las formas que
// comparten los de su especie: cambian en mitad del combate). Devuelve null si no da ni para los mínimos
const MINIMOS_STATS = [20, 10, 10, 10, 10, 10];

function repartirStats(total, azar, ps = 0) {
  const minimos = ps ? [ps, ...MINIMOS_STATS.slice(1)] : MINIMOS_STATS;
  const resto = total - sumar(minimos);
  if (resto <= 0) return null;
  const pesos = minimos.map((_, k) => (ps && !k ? 0 : azar.numero() + 0.2));
  const peso = sumar(pesos);
  const stats = minimos.map((m, k) => Math.min(255, m + Math.floor((resto * pesos[k]) / peso)));
  for (let falta = total - sumar(stats); falta > 0; ) {
    const k = azar.entero(6);
    if (stats[k] < 255 && !(ps && !k)) {
      stats[k]++;
      falta--;
    }
  }
  return stats;
}

function randomizarStats(datos, azar) {
  for (const e of todas(datos)) {
    if (e.id === SHEDINJA) continue; // 1 PS siempre
    e.stats = repartirStats(e.total, azar) || e.stats;
  }
}

// «familia»: la base saca tipos nuevos y sus evoluciones los heredan (si la evolución ganaba un
// segundo tipo, gana otro al azar). «cualquiera»: cada uno los suyos. Quien tenía dos, sigue con dos.
function sorteoDeTipos(datos, azar) {
  const tipos = datos.perfil.tipos || TIPOS;
  const otro = (menos) => azar.elegir(tipos.filter((t) => t !== menos && t));
  const nuevos = (cuantos) => {
    const uno = azar.elegir(tipos.filter(Boolean));
    return cuantos === 2 ? [uno, otro(uno)] : [uno];
  };
  // Los de su preevolución («cuantos»: los que tenía en el juego)
  const heredados = (cuantos, madre) => (cuantos === 2 && madre.tipos.length === 1 ? [madre.tipos[0], otro(madre.tipos[0])] : madre.tipos.slice());
  return { otro, nuevos, heredados };
}

function randomizarTipos(datos, reglas, azar) {
  const { nuevos, heredados } = sorteoDeTipos(datos, azar);
  const antes = new Map(todas(datos).map((e) => [e.id, e.tipos.length]));
  for (const e of todas(datos)) if (!reglas.tipos.familia || !e.previa) e.tipos = nuevos(antes.get(e.id));
  if (!reglas.tipos.familia) return;
  porFamilias(datos, (hija, madre) => (hija.tipos = heredados(antes.get(hija.id), madre)));
}

// ---------- Habilidades ----------

function habilidadesPosibles(datos, reglas) {
  const buenas = [];
  for (let id = 1; id <= (datos.perfil.ultimaHabilidad || ULTIMA_HABILIDAD); id++) {
    if (!HABILIDADES_NUNCA.has(id) && !(datos.perfil.habilidadesNunca || []).includes(id) && !(reglas.habilidades.sinMalas && HABILIDADES_MALAS.has(id))) buenas.push(id);
  }
  return buenas;
}

// Las nuevas de una especie (tantas como tenía; con «dos», al menos dos)
function habilidadesAlAzar([uno, dos, oculta], reglas, buenas, azar) {
  const nueva1 = azar.elegir(buenas);
  let nueva2 = dos && dos !== uno ? azar.elegir(buenas) : 0;
  if (reglas.habilidades.dos && !nueva2) nueva2 = azar.elegir(buenas.filter((h) => h !== nueva1));
  if (nueva2 === nueva1) nueva2 = azar.elegir(buenas.filter((h) => h !== nueva1));
  const nuevas = [nueva1, nueva2, oculta ? azar.elegir(buenas) : 0];
  // Si no le ha tocado una segunda y no se pide, la repite (así el juego no mira a una vacía)
  if (!nuevas[1]) nuevas[1] = nueva1;
  if (reglas.habilidades.dos && nuevas[1] === nueva1) nuevas[1] = azar.elegir(buenas.filter((h) => h !== nueva1));
  return nuevas;
}

function randomizarHabilidades(datos, reglas, azar) {
  const buenas = habilidadesPosibles(datos, reglas);
  for (const e of todas(datos)) e.habilidades = habilidadesAlAzar(e.habilidades, reglas, buenas, azar);
  // Las evoluciones, las mismas que su base
  if (reglas.habilidades.familia) porFamilias(datos, (hija, madre) => (hija.habilidades = madre.habilidades.slice()));
  // Los de los primeros combates, sin Huida (si les toca, otra al azar)
  for (const id of datos.perfil.primerosCombates || []) {
    const e = datos.especies[id];
    if (e) e.habilidades = e.habilidades.map((h) => (h === HUIDA ? azar.elegir(buenas.filter((x) => x !== HUIDA)) : h));
  }
}

// ---------- Evoluciones ----------

// El nivel al que tiene sentido evolucionar a «destino»: más fuerte, más tarde. Sale del total de
// estadísticas que tenía en el juego (aunque se cambien después): así es siempre el mismo.
function nivelParaEvolucion(destino) {
  return Math.max(18, Math.min(58, Math.round((destino.totalOriginal || destino.total) / 12.5 - 6)));
}

// Cada evolución lleva a otra especie de fuerza parecida a la de antes (con el mismo método).
// Sin legendarios, sin repetir destino, sin bucles y sin pasar de tres fases.
function randomizarEvolucionesAlAzar(datos, azar) {
  const lista = todas(datos).filter((e) => !LEGENDARIOS.has(e.id));
  const hijas = new Map(todas(datos).map((e) => [e.id, []])); // las evoluciones nuevas
  const madre = new Map();
  // Fases por encima (cuántas hay antes) y por debajo (cuántas después)
  const arriba = (id) => (madre.has(id) ? 1 + arriba(madre.get(id)) : 0);
  const abajo = (id) => Math.max(0, ...hijas.get(id).map((h) => 1 + abajo(h)));
  const usadas = new Set();
  const fija = (e, evo) => {
    madre.set(evo.especie, e.id);
    hijas.get(e.id).push(evo.especie);
    usadas.add(evo.especie);
  };
  // Nincada se queda como está (el juego da Shedinja por su cuenta)
  for (const evo of datos.especies[NINCADA].evoluciones) fija(datos.especies[NINCADA], evo);
  for (const e of azar.barajar(todas(datos))) {
    if (e.id === NINCADA) continue;
    for (const evo of e.evoluciones) {
      const antes = datos.especies[evo.especie];
      if (!antes) continue;
      const fases = arriba(e.id);
      const vale = (c) => c.id !== e.id && !madre.has(c.id) && fases + 1 + abajo(c.id) <= 2 && !(fases && esAntepasada(c.id, e.id, madre));
      let posibles = lista.filter((c) => vale(c) && !usadas.has(c.id));
      if (!posibles.length) posibles = lista.filter(vale);
      // Si no hay ninguna que valga (ya tiene dos fases antes), deja de evolucionar
      if (!posibles.length) {
        evo.quitar = true;
        continue;
      }
      evo.especie = sustituta(azar, antes, posibles, "parecida").id;
      fija(e, evo);
    }
    e.evoluciones = e.evoluciones.filter((evo) => !evo.quitar);
  }
  recalcularPrevias(datos);
}

// ¿Es «id» antepasada de «de»?
function esAntepasada(id, de, madre) {
  for (let x = madre.get(de); x; x = madre.get(x)) if (x === id) return true;
  return false;
}

// Métodos de evolución (los números de gen 5; del 28 en adelante, los de 6.ª y 7.ª)
const METODOS_AMISTAD = new Set([EVO.amistad, EVO.amistadDia, EVO.amistadNoche]);
// Los que en un locke no se pueden (o casi): intercambio, belleza (en gen 5 no hay concursos),
// saber un ataque, otro en el equipo, un lugar (25-27), juego al revés (Inkay), afecto (Sylveon),
// un tipo en el equipo (Pancham), lluvia (Sliggo), solo de día o de noche (Tyrunt, Amaura,
// Fomantis), una cumbre (Crabrawler) y, en 8.ª, golpes críticos (Farfetch’d de Galar), perder PS
// (Yamask de Galar) y dar vueltas (Milcery)
const METODOS_COMPLEJOS = new Set([
  EVO.intercambio, EVO.intercambioEspecial, EVO.belleza, EVO.ataque, EVO.otroEnEquipo, 25, 26, 27, 28, 29, 30, 31, 32, 33, 39, 43, 44, 45
]);
const METODOS_LUGAR = new Set([25, 26, 27]); // magnético, Roca Musgo y Roca Hielo
// Con un objeto: piedras (también las de solo machos o solo hembras), llevarlo de día o de noche
// e intercambio llevándolo
const METODOS_OBJETO = new Set([EVO.piedra, EVO.piedraMacho, EVO.piedraHembra, EVO.objetoDia, EVO.objetoNoche, EVO.intercambioObjeto]);
// Los que llevan un nivel en el dato
const METODOS_NIVEL = new Set([4, 9, 10, 11, 12, 13, 14, 15, 23, 24, 28, 30, 31, 32, 33, 34, 36, 37, 38, 39, 40, 41, 46, 47]);
const conGeneros = (e) => e.genero > 0 && e.genero < 254;
// Los de cada juego, si los numera a su manera (Boundless Black 2: perfil.evoMetodos)
function metodosDe(datos) {
  const propios = datos.perfil.evoMetodos;
  if (!propios) return { nivel: METODOS_NIVEL, amistad: METODOS_AMISTAD, objeto: METODOS_OBJETO, complejos: METODOS_COMPLEJOS };
  return { nivel: new Set(propios.nivel), amistad: new Set(propios.amistad), objeto: new Set(propios.objeto), complejos: new Set(propios.complejos) };
}

// Facilitar evoluciones: la forma de siempre no se quita nunca, se le suma otra.
// · Con objeto: además por nivel, sin el objeto. Las de piedra de solo machos o solo hembras, por
//   nivel con ese género. Con dos destinos (Gloom, Poliwhirl, Clamperl), los machos van al primero
//   y las hembras al segundo.
// · Complejas (y amistad): además por nivel. Las de intercambio llevando un objeto, además
//   subiendo de nivel con él puesto (de día y de noche).
// · Si la especie ya evoluciona por nivel a otra, nunca por amistad (se tendría un Decidueye de Hisui al
//   nivel 18). Las de intercambio con objeto (Slowpoke → Slowking), subiendo de nivel con él puesto; las
//   demás complejas, con una piedra; las que ya son con un objeto (Dartrix → Decidueye de Hisui), como
//   están. Si es cosa de un género (Kirlia → Gallade, Snorunt → Froslass), no se puede. Tampoco si no queda sitio en la
//   tabla (7 evoluciones, 8 en 3DS: Eevee las llena), menos las de un lugar (Leafeon y Glaceon, junto a su roca, a la que en
//   Negro 2 / Blanco 2 no se llega hasta pasar la Liga): esas sí se cambian por una piedra, la única que pierde lo de siempre.
// · Bajar niveles, como mucho: 24 la primera de tres fases, 30 las de dos (36 si el destino suma
//   500 o más) y 36 la segunda de tres (45 si suma 600 o más).
// lista: las especies o, aparte, las formas (./formas.js)
const cabenEvoluciones = (datos, e) => e.maxEvoluciones || datos.perfil.maxEvoluciones || (datos.perfil.gen >= 6 ? 8 : 7);

function randomizarEvoluciones(datos, reglas, lista = todas(datos)) {
  const { dificiles, objetos, niveles } = reglas.evoluciones;
  const { nivel: METODOS_NIVEL, amistad: METODOS_AMISTAD, objeto: METODOS_OBJETO, complejos: METODOS_COMPLEJOS } = metodosDe(datos);
  const destino = (evo) => `${evo.especie}/${evo.forma || 0}`;
  // El suyo si ya lo llevaba (Pancham, Sliggo...); si no, el que tiene sentido por la fuerza del destino
  const nivelDe = (evo) => (METODOS_NIVEL.has(evo.metodo) && evo.dato > 0 && evo.dato <= 100 ? evo.dato : nivelParaEvolucion(datos.especies[evo.especie]));
  for (const e of lista) {
    const cabe = cabenEvoluciones(datos, e);
    const originales = e.evoluciones.filter((evo) => datos.especies[evo.especie]);
    const yaLlega = (evo, metodo) => e.evoluciones.some((x) => destino(x) === destino(evo) && (x.metodo === EVO.nivel || x.metodo === metodo));
    const anadir = (evo, metodo, dato) => e.evoluciones.length < cabe && e.evoluciones.push({ ...evo, metodo, dato, nueva: true });
    // ¿Ya evoluciona por nivel a otro? (por nivel de machos no choca con uno de hembras, ni al revés)
    const ocupado = (evo, genero) =>
      e.evoluciones.some((x) => METODOS_NIVEL.has(x.metodo) && destino(x) !== destino(evo) &&
        !(x.metodo === EVO.nivelMacho && genero === "hembra") && !(x.metodo === EVO.nivelHembra && genero === "macho"));
    const porNivel = (evo, genero) => {
      const metodo = genero === "macho" ? EVO.nivelMacho : genero === "hembra" ? EVO.nivelHembra : EVO.nivel;
      if (yaLlega(evo, metodo)) return;
      if (!ocupado(evo, genero)) anadir(evo, metodo, nivelDe(evo));
      else if (!genero && evo.metodo === EVO.intercambioObjeto && !datos.perfil.evoSinObjetoHora) llevandolo(evo);
      else if (!genero && (evo.metodo === EVO.intercambioObjeto || (METODOS_COMPLEJOS.has(evo.metodo) && !METODOS_NIVEL.has(evo.metodo)))) conPiedra(evo);
    };
    // Subiendo de nivel con el objeto del intercambio puesto (de día y de noche)
    const llevandolo = (evo) => {
      // (aunque ya pueda por nivel: son dos opciones distintas)
      if (e.evoluciones.length + 2 > cabe || e.evoluciones.some((x) => destino(x) === destino(evo) && x.metodo === EVO.objetoDia)) return;
      anadir(evo, EVO.objetoDia, evo.dato);
      anadir(evo, EVO.objetoNoche, evo.dato);
    };
    // Con una piedra que exista en el juego y que no le sirva ya para otra evolución: la del tipo del destino, si puede ser
    const piedraPara = (evo) => {
      const noExiste = datos.perfil.objetosInexistentes || (() => false);
      const usadas = new Set(e.evoluciones.filter((x) => METODOS_OBJETO.has(x.metodo)).map((x) => x.dato));
      const suyas = datos.especies[evo.especie].tipos.map((tipo) => (tipo === "ice" && datos.perfil.piedraHielo) || PIEDRA_DE_TIPO[tipo]).filter(Boolean);
      return [...suyas, ...PIEDRAS_EVOLUTIVAS].find((id) => !noExiste(id) && !usadas.has(id));
    };
    const conPiedra = (evo) => {
      const piedra = !yaLlega(evo, EVO.piedra) && piedraPara(evo);
      if (piedra) anadir(evo, EVO.piedra, piedra);
    };
    if (objetos) {
      const conObjeto = [];
      for (const evo of originales) if (METODOS_OBJETO.has(evo.metodo) && !conObjeto.some((x) => destino(x) === destino(evo))) conObjeto.push(evo);
      // (en la 3.ª generación no hay evoluciones por nivel de un solo género: el primero por nivel y el otro, con su piedra)
      const reparte = conObjeto.length === 2 && conGeneros(e) && !datos.perfil.evoSinNivelGenero;
      conObjeto.forEach((evo, i) => {
        const genero = evo.metodo === EVO.piedraMacho ? "macho" : evo.metodo === EVO.piedraHembra ? "hembra" : reparte ? ["macho", "hembra"][i] : null;
        porNivel(evo, genero);
      });
    }
    if (dificiles) {
      for (const evo of originales) {
        if (evo.metodo === EVO.intercambioObjeto && datos.perfil.evoSinObjetoHora) porNivel(evo, null);
        else if (evo.metodo === EVO.intercambioObjeto) llevandolo(evo);
        else if (METODOS_LUGAR.has(evo.metodo) && e.evoluciones.length >= cabe) {
          const piedra = !yaLlega(evo, EVO.piedra) && piedraPara(evo);
          if (piedra) Object.assign(evo, { metodo: EVO.piedra, dato: piedra });
        } else if (METODOS_COMPLEJOS.has(evo.metodo) || METODOS_AMISTAD.has(evo.metodo)) porNivel(evo, null);
      }
    }
  }
  if (niveles) {
    for (const e of lista) {
      if (LEGENDARIOS.has(e.id)) continue;
      for (const evo of e.evoluciones) {
        const a = datos.especies[evo.especie];
        if (!a || !METODOS_NIVEL.has(evo.metodo) || !evo.dato) continue;
        const fuerza = a.totalOriginal || a.total;
        const tope = madreDe(datos, e) ? (fuerza >= 600 ? 45 : 36) : a.evoluciones.length ? 24 : fuerza >= 500 ? 36 : 30;
        evo.dato = Math.min(evo.dato, tope);
      }
    }
  }
  // Una segunda evolución nunca antes (ni al mismo nivel) que la primera: se mueve la añadida (si
  // es la segunda, más tarde; si es la primera, antes), nunca la del juego
  for (const e of lista) {
    const previa = madreDe(datos, e);
    if (!previa) continue;
    for (const antes of previa.evoluciones) {
      if (antes.especie !== e.id || !METODOS_NIVEL.has(antes.metodo) || !antes.dato) continue;
      if (e.entrada && formaDestino(datos, previa, antes) !== e.forma) continue;
      for (const evo of e.evoluciones) {
        if (!METODOS_NIVEL.has(evo.metodo) || !evo.dato || evo.dato > antes.dato) continue;
        if (evo.nueva) evo.dato = Math.min(60, antes.dato + 8);
        else if (antes.nueva && (!e.entrada || previa.entrada)) antes.dato = Math.max(1, evo.dato - 8); // (por una forma no se mueve lo de una especie)
      }
    }
  }
}

// ---------- Lista de evoluciones cambiadas ----------
//
// Lo que se apunta en el .txt que se descarga con la ROM y en el botón «Evoluciones» del locke
// (js/comun/evoluciones-rom.js lo pone en palabras). Se compara cada evolución de la ROM original con la
// que se escribe de verdad (con el mismo tope de evoluciones por especie que el juego), así que la lista
// es la del juego y no la de ninguna tabla aparte.
//
// Cada forma de evolucionar, con una clave que no depende del juego:
//   n:30 nivel · nm:30 / nh:30 nivel, solo machos / hembras · ata / def / igual:30 según Ataque y Defensa
//   dia / noche / anochecer / lluvia / reves / siniestro / cumbre / shed:30 nivel con algo más
//   am / amd / amn amistad (de día, de noche) · i intercambio · io:229 intercambio llevando el objeto
//   ie intercambio por otro concreto · p:82 usar el objeto (pm / ph: solo machos / hembras)
//   o:229 / od:229 / on:229 subir de nivel llevándolo (a cualquier hora, de día, de noche) · b belleza
//   pasos:1000 con él en el equipo · hada, amistad sabiendo un ataque de tipo Hada · natura:30 nivel, según su naturaleza · a:246 sabiendo el ataque · e:223 con la especie en el equipo · magn / musgo / hielo / afecto · x:43 otra
// Objetos con su número de 5.ª generación (el de la web), ataques y especies con el nacional.
//
// Texto: "origen>destino|claves de antes|claves de ahora", separadas por «,» y las entradas por «;». Las formas con nombre
// (Alola, Hisui...: ../comun/formas-juego.js), con su id de PokeAPI (Typhlosion de Hisui es el 10233).

const CLAVE_NIVEL = {
  4: "n", 9: "ata", 10: "igual", 11: "def", 12: "n", 13: "n", 14: "n", 15: "shed", 23: "nm", 24: "nh", 28: "reves",
  30: "siniestro", 31: "lluvia", 32: "dia", 33: "noche", 34: "nh", 36: "n", 37: "dia", 38: "noche", 39: "cumbre",
  40: "anochecer", 41: "n", 46: "n", 47: "n"
};
const CLAVE_SOLA = { 1: "am", 2: "amd", 3: "amn", 5: "i", 7: "ie", 16: "b", 25: "magn", 26: "musgo", 27: "hielo", 29: "afecto" };
const CLAVE_BOUNDLESS = { 32: "dia:", 33: "noche:", 34: "siniestro:", 35: "lluvia:", 36: "amd", 37: "amn", 38: "pasos:", 42: "hada", 43: "anochecer:", 45: "natura:" };
const CLAVE_OBJETO = { 6: "io", 8: "p", 17: "pm", 18: "ph", 19: "od", 20: "on" };

function claveEvolucion(evo, perfil) {
  const { metodo: m, dato: d } = evo;
  const objeto = (id) => (perfil.objetoWeb ? perfil.objetoWeb(id) : id) || 0;
  // Boundless numera a su manera del 28 en adelante (sacado de su programa); los que no salen aquí, si son por nivel,
  // amistad u objeto
  const propios = perfil.evoMetodos;
  if (propios && m >= 28) {
    const suya = CLAVE_BOUNDLESS[m];
    if (suya) return suya.endsWith(":") ? `${suya}${m === 38 ? d : d & 0xff}` : suya;
    if (propios.nivel.includes(m) && d > 0 && d <= 100) return `n:${d}`;
    if (propios.amistad.includes(m)) return "am";
    if (propios.objeto.includes(m) && d) return `p:${objeto(d)}`;
    return `x:${m}`;
  }
  if (CLAVE_NIVEL[m]) return `${CLAVE_NIVEL[m]}:${d}`;
  if (CLAVE_SOLA[m]) return CLAVE_SOLA[m];
  if (CLAVE_OBJETO[m]) return `${CLAVE_OBJETO[m]}:${objeto(d)}`;
  if (m === EVO.ataque) return `a:${d}`;
  if (m === EVO.otroEnEquipo) return `e:${d}`;
  return `x:${m}`;
}

// Las de un destino, ordenadas. Llevándolo de día y de noche con el mismo objeto: a cualquier hora
function clavesDe(lista, perfil) {
  const claves = new Set(lista.map((evo) => claveEvolucion(evo, perfil)));
  for (const clave of [...claves]) {
    const dia = /^od:(\d+)$/.exec(clave);
    if (dia && claves.has(`on:${dia[1]}`)) {
      claves.delete(clave);
      claves.delete(`on:${dia[1]}`);
      claves.add(`o:${dia[1]}`);
    }
  }
  return [...claves].sort();
}

// Las evoluciones de todos (las especies y sus formas), tal cual están ahora: Map(clave -> evoluciones)
const claveEvos = (e) => (e.entrada ? `${e.id}/${e.forma}` : e.id);
const conFormas = (datos) => [...todas(datos), ...(datos.formas || [])];
const evolucionesDeAhora = (datos) => new Map(conFormas(datos).map((e) => [claveEvos(e), e.evoluciones.map((evo) => ({ ...evo }))]));

// Las que en Boundless (y en «Más generaciones») no son como en ningún juego, sin que las cambie el randomizer: con su objeto,
// la forma regional (Goomy, con Metal Compuesto), a pasos... y las de un lugar, si se han quedado así. También se apuntan (con lo mismo antes que ahora), o no se sabrían
const esDelHack = (evo) => evo.metodo >= 36 || METODOS_LUGAR.has(evo.metodo);

// antes: las que había al leer la ROM (evolucionesDeAhora). Devuelve el texto (vacío: no cambia ninguna)
function cambiosDeEvoluciones(datos, antes) {
  const valen = (e, lista) => lista.filter((evo) => evo.especie && datos.especies[evo.especie]).slice(0, cabenEvoluciones(datos, e));
  const conNombre = (id, forma) => (forma && (formaDeJuego(datos.perfil.id, id, forma) || [])[0]) || id;
  const porDestino = (e, lista) => {
    const grupos = new Map();
    for (const evo of valen(e, lista)) {
      const destino = conNombre(evo.especie, formaDestino(datos, e, evo));
      if (!grupos.has(destino)) grupos.set(destino, []);
      grupos.get(destino).push(evo);
    }
    return grupos;
  };
  const entradas = [];
  for (const e of todas(datos).flatMap((x) => [x, ...(datos.formas || []).filter((f) => f.id === x.id)])) {
    const origen = e.entrada ? conNombre(e.id, e.forma) : e.id;
    const viejas = porDestino(e, antes.get(claveEvos(e)) || []);
    const nuevas = porDestino(e, e.evoluciones);
    const destinos = [...new Set([...viejas.keys(), ...nuevas.keys()])].sort((a, b) => a - b);
    for (const destino of destinos) {
      // (las formas sin nombre evolucionan como su especie: solo si llevan a una que lo tiene, como el Rockruff de Lycanroc Crepuscular)
      if (e.entrada && origen === e.id && destino <= (datos.perfil.ultimaEspecie || 1025)) continue;
      const de = clavesDe(viejas.get(destino) || [], datos.perfil);
      const a = clavesDe(nuevas.get(destino) || [], datos.perfil);
      if (de.join(",") === a.join(",") && !(datos.perfil.evoMetodos && (nuevas.get(destino) || []).some(esDelHack))) continue;
      entradas.push(`${origen}>${destino}|${de.join(",")}|${a.join(",")}`);
    }
  }
  return [...new Set(entradas)].join(";");
}
// ---------- Iniciales ----------

function randomizarIniciales(datos, reglas, azar) {
  const lista = candidatas(datos, { sinLegendarios: true });
  const elegidas = [];
  for (let i = 0; i < 3; i++) {
    // Elegidas a mano: la que se haya puesto (si falta alguna, al azar)
    const aMano = reglas.iniciales.modo === "elegidas" && Number(reglas.iniciales.elegidas[i]);
    if (aMano && datos.especies[aMano]) {
      elegidas.push(aMano);
      continue;
    }
    let posibles = lista.filter((e) => !elegidas.includes(e.id));
    if (reglas.iniciales.modo === "dos-evoluciones") posibles = posibles.filter((e) => tieneDosEvoluciones(datos, e));
    elegidas.push(azar.elegir(posibles).id);
  }
  datos.iniciales = elegidas;
}

// Con ataques aleatorios: las iniciales y los de los primeros combates, hasta nivel 5, sin los que acaban el combate.
// Si les toca uno, otro al azar (que pegue, si el de antes pegaba)
function primerosCombatesSeguros(datos, reglas, azar) {
  const pos = ataquesPosibles(datos);
  const tipo = reglas.ataques.deSuTipo ? reglas.ataques.tipo : 0;
  const pega = (id) => datos.ataques[id] && datos.ataques[id].potencia > 1;
  for (const id of new Set([...(datos.iniciales || []), ...(datos.perfil.primerosCombates || [])])) {
    const e = datos.especies[id];
    const lista = datos.aprende[id] || [];
    const usados = new Set(lista.map(([ataque]) => ataque));
    for (const par of lista) {
      if (!e || par[1] > NIVEL_INICIAL || !ATAQUES_FIN.has(par[0])) continue;
      const debePegar = pega(par[0]);
      let nuevo;
      do nuevo = ataqueAlAzar(azar, e, pos, tipo, usados);
      while (ATAQUES_FIN.has(nuevo.id) || (debePegar && !(nuevo.potencia > 1)));
      par[0] = nuevo.id;
      usados.add(nuevo.id);
    }
  }
}

// ---------- Estáticos e intercambios ----------

// Los tótems de 7.ª generación: otra especie (y otras para sus aliados) y otra aura de entre las que usan los del juego
function randomizarTotems(datos, reglas, azar) {
  const [para, paraAliados] = ["totems", "aliados"].map((clave) => candidatasPara(datos, reglas.estaticos, clave));
  const { totems: modo, aliados, aura } = reglas.estaticos;
  const auras = [...new Set(datos.totems.map((t) => t.auraOriginal).filter(Boolean))];
  for (const t of datos.totems) {
    if (t.sinUso) continue;
    if (modo !== "no") t.nueva = sustituta(azar, datos.especies[t.actual], para(t.actual), modo).id;
    if (aliados !== "no") for (const a of t.aliados) if (datos.especies[a.actual]) a.nueva = sustituta(azar, datos.especies[a.actual], paraAliados(a.actual), aliados).id;
    if (aura === "azar" && t.auraOriginal) t.aura = azar.elegir(auras);
  }
}

function randomizarEstaticos(datos, reglas, azar) {
  const para = candidatasPara(datos, reglas.estaticos);
  for (const e of datos.estaticos) {
    if (e.ignorar || e.copiaDe !== undefined) continue;
    const original = datos.especies[e.actual];
    const lista = para(e.actual);
    // Los huevos que se regalan, de una que no venga de otra (para que nazca algo con sentido); «maximo»: los que el juego
    // guarda en un byte (el huevo misterioso de HG/SS)
    let posibles = e.soloBase || e.huevo ? lista.filter((x) => !x.previa) : lista;
    if (e.maximo) posibles = posibles.filter((x) => x.id <= e.maximo);
    // (Kubfu y los regalos que se gigamaxizan, en Espada y Escudo: por otro que también pueda)
    if (e.soloGigamax && datos.perfil.gigamax) posibles = posibles.filter((x) => datos.perfil.gigamax.has(x.id));
    // (el Lucario de la Torre Maestría, en X e Y: por otro que megaevolucione, porque el combate de después lo pide)
    const megas = datos.perfil.megas;
    if (e.soloMega && megas && posibles.some((x) => megas.has(x.id))) posibles = posibles.filter((x) => megas.has(x.id));
    e.nueva = sustituta(azar, original, posibles, reglas.estaticos.modo).id;
    // El que llevaba megapiedra, la del nuevo si megaevoluciona (Charizard y Mewtwo tienen dos: una u otra según dónde esté)
    if (e.piedra && megas && megas.has(e.nueva)) {
      const suyas = megas.get(e.nueva);
      e.objetoNuevo = suyas[e.pos % suyas.length];
    }
  }
  // Los que son el mismo Pokémon que otro, igual que él
  for (const e of datos.estaticos) if (e.copiaDe !== undefined) e.nueva = datos.estaticos[e.copiaDe].nueva;
}

function randomizarIntercambios(datos, reglas, azar, objetos) {
  const para = candidatasPara(datos, reglas.intercambios);
  for (const t of datos.intercambios) {
    if (reglas.intercambios.modo !== "no") {
      t.da = sustituta(azar, datos.especies[t.da], para(t.da), reglas.intercambios.modo).id;
      // Lo que piden, nunca un legendario (sería casi imposible de conseguir). soloDa: los que piden algo que el juego no deja cambiar
      if (datos.especies[t.pide] && !t.soloDa) t.pide = sustituta(azar, datos.especies[t.pide], candidatas(datos, { sinLegendarios: true }), reglas.intercambios.modo).id;
    }
    if (reglas.intercambios.objetos) t.objeto = azar.elegir(objetos.equipables);
    if (reglas.intercambios.ivs) t.ivs = t.ivs.map(() => azar.entero(32));
  }
}

// ---------- Ataques ----------

// Potencia, precisión y PP de otra generación (de deGeneracion). El tipo también, salvo el hada
// (no existe en gen 5). Los de potencia variable (1 en el juego) y los que nunca fallan (101) se
// quedan así.
function ataquesDeGeneracion(datos, modernos) {
  for (const a of datos.ataques) {
    const m = a && modernos[a.id];
    if (!m) continue;
    const [tipo, , potencia, precision, pp] = m;
    if (TIPOS[tipo]) a.tipo = TIPOS[tipo];
    if (potencia !== null && a.potencia > 1) a.potencia = Math.min(255, potencia);
    if (precision !== null && a.precision <= 100) a.precision = precision;
    if (pp) a.pp = pp;
  }
}

// Potencia, precisión y tipo al azar (cada cosa, si se pide). La potencia, de 40 a 120 de 5 en 5 y alguna vez más
// (hasta 150); los de varios golpes, repartida entre ellos. La precisión: la mitad de las veces, 100; si no, de 60 a 95.
// El tipo, cualquiera de los del juego. Los de potencia variable o fija (1 en el juego) y los que nunca fallan, sin tocar.
function randomizarDatosAtaques(datos, reglas, azar) {
  const { potencia, precision, tipo } = reglas.movimientos;
  const tipos = [...new Set(todas(datos).flatMap((e) => e.tipos))];
  for (const a of datos.ataques) {
    if (!a || a.id === FORCEJEO || ATAQUES_MALOS.has(a.id) || datos.ataquesCerrados.includes(a.id)) continue;
    if (potencia && a.potencia > 1) {
      let nueva = 40 + azar.entero(17) * 5;
      if (azar.numero() < 0.15) nueva += 10 + azar.entero(5) * 5;
      const golpes = GOLPES.get(a.id) || 1;
      a.potencia = Math.max(5, Math.min(250, Math.round(nueva / golpes / 5) * 5));
    }
    if (precision && a.precision > 0 && a.precision <= 100 && !FULMINAN.has(a.id)) {
      a.precision = azar.numero() < 0.5 ? 100 : 60 + azar.entero(8) * 5;
    }
    if (tipo && tipos.length && tipos.includes(a.tipo)) a.tipo = azar.elegir(tipos);
  }
}

// Captura más fácil: ningún Pokémon por debajo del mínimo (los legendarios, la mitad, salvo con la máxima)
function capturaMasFacil(datos, nivel) {
  const minimo = MINIMOS_CAPTURA[nivel] || 0;
  for (const e of todas(datos)) {
    if (typeof e.captura !== "number") continue;
    const suyo = LEGENDARIOS.has(e.id) && nivel < MINIMOS_CAPTURA.length - 1 ? Math.round(minimo / 2) : minimo;
    e.captura = Math.max(e.captura, suyo);
  }
  // Sus otras formas (las de Alola, por ejemplo), igual de fáciles
  for (const f of datos.formas) f.captura = Math.max(f.captura, datos.especies[f.id].captura);
}

function ataquesPosibles(datos) {
  const porTipo = new Map();
  const sueltos = [];
  for (const a of datos.ataques) {
    if (!a || ATAQUES_MALOS.has(a.id) || (datos.perfil.ataquesNunca || []).includes(a.id) || datos.ataquesCerrados.includes(a.id)) continue;
    if (datos.sinAtaquesInutiles && ATAQUES_INUTILES.has(a.id)) continue;
    sueltos.push(a);
    if (!porTipo.has(a.tipo)) porTipo.set(a.tipo, []);
    porTipo.get(a.tipo).push(a);
  }
  return { porTipo, sueltos };
}

// Un ataque al azar, con «tipo» % de que sea de uno de los tipos de la especie
function ataqueAlAzar(azar, especie, pos, tipo, usados) {
  for (let intento = 0; intento < 30; intento++) {
    const deSuTipo = azar.numero() * 100 < tipo;
    const grupo = deSuTipo ? pos.porTipo.get(azar.elegir(especie.tipos)) || pos.sueltos : pos.sueltos;
    const a = azar.elegir(grupo);
    if (!usados.has(a.id)) return a;
  }
  return azar.elegir(pos.sueltos);
}

const MAX_APRENDE = 20;

function randomizarAtaques(datos, reglas, azar) {
  const pos = ataquesPosibles(datos);
  for (const e of todas(datos)) datos.aprende[e.id] = listaDeAtaques(e, datos.aprende[e.id] || [], pos, reglas, azar);
}

// Los ataques por nivel nuevos de una especie o una forma, [[ataque, nivel]]
function listaDeAtaques(e, viejos, pos, reglas, azar) {
  // Cualquiera, todos igual de probables; con «deSuTipo», de sus tipos con esa probabilidad
  const { inicio } = reglas.ataques;
  const tipo = reglas.ataques.deSuTipo ? reglas.ataques.tipo : 0;
  const usados = new Set();
  let nuevos = viejos.map(([, nivel]) => {
    const a = ataqueAlAzar(azar, e, pos, tipo, usados);
    usados.add(a.id);
    return { id: a.id, nivel, potencia: a.potencia };
  });
  // Que empiecen con al menos «inicio» ataques: los que falten, nuevos a nivel 1. Los niveles de
  // la lista no se tocan: sigue aprendiendo en los mismos niveles que en el juego. Sin pasar de
  // MAX_APRENDE en total (o de los que ya tenía, si eran más), por si el juego tiene tope
  if (inicio) {
    let enNivelUno = nuevos.filter((a) => a.nivel <= 1).length;
    const tope = Math.max(MAX_APRENDE, viejos.length);
    while (enNivelUno < inicio && nuevos.length < tope) {
      const a = ataqueAlAzar(azar, e, pos, tipo, new Set(nuevos.map((x) => x.id)));
      nuevos.push({ id: a.id, nivel: 1, potencia: a.potencia });
      enNivelUno++;
    }
    // Con la lista ya llena no caben más: los primeros que aprende pasan a nivel 1
    for (const a of nuevos.slice().sort((x, y) => x.nivel - y.nivel)) {
      if (enNivelUno >= inicio) break;
      if (a.nivel > 1) {
        a.nivel = 1;
        enNivelUno++;
      }
    }
  }
  nuevos.sort((a, b) => a.nivel - b.nivel);
  // Siempre algo con lo que pegar: a cualquier nivel sabe los cuatro últimos que ha aprendido
  // (salvajes, regalos, fijos...), así que en cada cuatro seguidos de la lista, uno que haga daño.
  // Si no lo hay, el último de esos cuatro sale por otro que sí (y sirve también a los siguientes)
  for (let i = Math.min(3, nuevos.length - 1); i < nuevos.length; i++) {
    if (nuevos.slice(Math.max(0, i - 3), i + 1).some((a) => a.potencia > 1)) continue;
    const ya = new Set(nuevos.map((a) => a.id));
    const daninos = pos.sueltos.filter((a) => a.potencia > 1 && !ya.has(a.id));
    const danino = azar.elegir(daninos.filter((a) => !tipo || e.tipos.includes(a.tipo))) || azar.elegir(daninos);
    if (danino) nuevos[i] = { id: danino.id, nivel: nuevos[i].nivel, potencia: danino.potencia };
  }
  // Los que hacen daño, de más flojo a más fuerte (en los mismos niveles; los huecos de los que
  // hacen daño no se mueven, así que lo de arriba se sigue cumpliendo)
  if (reglas.ataques.orden) {
    const sitios = nuevos.map((a, i) => (a.potencia > 1 ? i : -1)).filter((i) => i >= 0);
    const niveles = sitios.map((i) => nuevos[i].nivel);
    const ordenados = sitios.map((i) => nuevos[i]).sort((a, b) => a.potencia - b.potencia);
    sitios.forEach((i, k) => (nuevos[i] = { ...ordenados[k], nivel: niveles[k] }));
  }
  return nuevos.map((a) => [a.id, a.nivel]);
}

// Los cuatro últimos que aprende hasta ese nivel (como los salvajes)
function ataquesANivel(aprende, nivel) {
  const ids = [];
  for (const [ataque, n] of aprende || []) {
    if (n > nivel) break;
    if (ids.includes(ataque)) ids.splice(ids.indexOf(ataque), 1);
    ids.push(ataque);
  }
  const cuatro = ids.slice(-4);
  while (cuatro.length < 4) cuatro.push(0);
  return cuatro;
}

// ---------- Salvajes ----------

function randomizarSalvajes(datos, reglas, azar) {
  // (sin los que el juego no deja salir en libertad: Unown en Rojo Fuego y Verde Hoja)
  const nunca = new Set(datos.perfil.sinSalvajes || []);
  const todos = candidatas(datos, reglas.salvajes).filter((e) => !nunca.has(e.id));
  const modo = reglas.salvajes.modo;
  const nivel = reglas.salvajes.nivel;
  for (const area of datos.salvajes) {
    // Los que no pueden salir en esa zona (en la Zona Safari, los que no dejan huir)
    const lista = area.prohibir ? todos.filter((e) => !area.prohibir(e)) : todos;
    // En cada archivo (una ruta), cada especie original pasa a ser otra distinta, igual en todas
    // sus zonas y estaciones. Con «variedad», cada hueco se sortea por separado (como en el Universal Pokémon
    // Randomizer): en una ruta con solo Starly y Bidoof salen tantas especies como huecos, no dos
    const mapa = new Map();
    const usadas = new Set();
    for (const zonas of area.estaciones) {
      for (const { huecos } of zonas) {
        for (const h of huecos) {
          if (h.especie && modo !== "no") {
            if (reglas.salvajes.variedad || !mapa.has(h.especie)) {
              const elegida = sustituta(azar, datos.especies[h.especie], lista, modo, usadas);
              mapa.set(h.especie, elegida);
              usadas.add(elegida.id);
            }
            h.especie = mapa.get(h.especie).id;
            h.forma = 0;
          }
          h.min = subirNivel(h.min, nivel);
          h.max = subirNivel(h.max, nivel);
        }
      }
    }
  }
}

// La hierba de los pueblos: sus Pokémon son suyos, ninguno de los de la ruta por la que se llega (aunque los demás salvajes se
// queden como en el juego: entonces, de fuerza parecida). Después de los salvajes: así las rutas no cambian con la misma semilla.
// pueblos: [{ archivo, ruta, especies: las que copió de la ruta, antes de randomizar }]
function pokemonDeLosPueblos(datos, pueblos, reglas, azar) {
  const { modo, variedad, sinLegendarios } = reglas.salvajes;
  const nunca = new Set(datos.perfil.sinSalvajes || []);
  const lista = candidatas(datos, { sinLegendarios: modo === "no" || sinLegendarios }).filter((e) => !nunca.has(e.id));
  for (const { archivo, ruta, especies } of pueblos) {
    const huecos = huecosDe(datos, archivo);
    const usadas = new Set(huecosDe(datos, ruta).map((h) => h.especie));
    const mapa = new Map();
    huecos.forEach((h, k) => {
      const antes = especies[k];
      if (!antes) return;
      if (variedad || !mapa.has(antes)) {
        const elegida = sustituta(azar, datos.especies[antes], lista, modo === "no" ? "parecida" : modo, usadas);
        mapa.set(antes, elegida.id);
        usadas.add(elegida.id);
      }
      h.especie = mapa.get(antes);
      h.forma = 0;
    });
  }
}
const huecosDe = (datos, archivo) => datos.salvajes.filter((a) => a.archivo === archivo && !a.extra && !a.enjambre).flatMap((a) => a.estaciones.flat().flatMap((z) => z.huecos));

// Los que se ven por el campo (Espada y Escudo): en cada zona, todos la misma especie (una de las que había), con todos
// los climas igual. Así no se puede elegir cuál capturar
function unSoloPorZona(datos, azar) {
  for (const area of datos.salvajes) {
    if (!area.campo) continue;
    const huecos = area.estaciones.flat().flatMap((z) => z.huecos).filter((h) => !h.vacio && h.especie);
    if (!huecos.length) continue;
    const elegida = azar.elegir(huecos);
    for (const h of huecos) {
      h.especie = elegida.especie;
      h.forma = elegida.forma;
    }
  }
}

// Los claros ocultos: cada hueco, otro cualquiera (los que no tienen dibujo para andar por el mapa salen como una bola en
// el suelo: ./juego-gen5.js, dibujosDeClaros). Están quietos en el mapa pero cambian solos, como los salvajes: van con lo que
// se elija en «Salvajes» y, si ahí no se toca nada, con lo de «Estáticos»
function randomizarClaros(datos, reglas, azar) {
  const segun = reglas.salvajes.modo !== "no" ? reglas.salvajes : reglas.estaticos;
  const lista = candidatas(datos, segun);
  for (const h of datos.claros.huecos) {
    if (h.especie && datos.especies[h.especie]) h.especie = sustituta(azar, datos.especies[h.especie], lista, segun.modo).id;
  }
}

// Lo que llevan puesto los salvajes: un objeto común y uno raro
function randomizarObjetosSalvajes(datos, azar, objetos, lista = todas(datos)) {
  for (const e of lista) {
    const comun = azar.elegir(objetos.equipables);
    let raro = azar.elegir(objetos.equipables);
    if (raro === comun) raro = azar.elegir(objetos.equipables);
    e.objetos = [comun, raro, e.objetos[2]];
  }
}

// ---------- Entrenadores ----------

// De qué grupo es cada entrenador: «lideres» (gimnasios, Alto Mando, campeón...), «rivales» (los
// demás importantes) o «normales»
function grupoDe(datos, t) {
  if (!t.importante) return "normales";
  return (datos.perfil.lideres || []).includes(t.indice) ? "lideres" : "rivales";
}

const delGrupo = (quienes, datos, t) => (quienes || []).includes(grupoDe(datos, t));

// El primer combate contra el rival (solo tienes la inicial): a nivel 5 como mucho
const NIVEL_PRIMER_COMBATE = 5;

// Las tres líneas de iniciales: especie -> { cual (0, 1 o 2), fase (0, 1 o 2) }
function lineasIniciales(datos, iniciales) {
  const lineas = new Map();
  iniciales.forEach((base, cual) => {
    let id = base;
    for (let fase = 0; fase < 3 && id; fase++) {
      lineas.set(id, { cual, fase });
      id = (datos.especies[id] && datos.especies[id].evoluciones[0] && datos.especies[id].evoluciones[0].especie) || 0;
    }
  });
  return lineas;
}

function inicialEnFase(datos, iniciales, cual, fase) {
  let id = iniciales[cual];
  for (let i = 0; i < fase && datos.especies[id] && datos.especies[id].evoluciones.length; i++) id = datos.especies[id].evoluciones[0].especie;
  return id;
}

// lineas: las de las iniciales de antes de randomizar (de lineasIniciales), para el rival
function randomizarEntrenadores(datos, reglas, azar, lineas, objetos, azarJefes) {
  const r = reglas.entrenadores;
  const lista = candidatas(datos, r);
  // Los Pokémon que se añaden, de fuerza parecida al último (o cualquiera, si así se pide)
  const modoExtra = r.modo === "cualquiera" ? "cualquiera" : "parecida";
  // Líderes y Alto Mando de un tipo: un tipo al azar para cada gimnasio y cada uno del Alto Mando
  const tipoDe = new Map();
  if (r.modo !== "no" && r.lideresTipo) {
    for (const grupo of datos.perfil.grupos) {
      const tipo = azarJefes.elegir(datos.perfil.tipos || TIPOS);
      for (const i of grupo) tipoDe.set(i, tipo);
    }
  }
  const delTipo = new Map((datos.perfil.tipos || TIPOS).filter(Boolean).map((tipo) => [tipo, lista.filter((e) => e.tipos.includes(tipo))]));
  // Espada y Escudo: el que se gigamaxiza, por otro que también pueda (del tipo del gimnasio si hay alguno; si no, de
  // cualquiera)
  const gigamax = datos.perfil.gigamax;
  const megas = datos.perfil.megas;
  const piedras = new Set(megas ? [...megas.values()].flat() : []);
  const conGigamax = (especies) => (gigamax ? especies.filter((e) => gigamax.has(e.id)) : []);
  // Con «megas» (X / Y, Rubí Omega / Zafiro Alfa, Boundless), el que lleva megapiedra, por otro que también megaevolucione
  // (del tipo del gimnasio si hay alguno; si no, de cualquiera). Luego se le da la suya (más abajo)
  const conMega = (especies) => (megas ? especies.filter((e) => megas.has(e.id)) : []);
  const megasTodos = conMega(lista);
  const llevaMega = (poke) => Boolean(r.megas && megas && piedras.has(poke.objeto));
  // Los que combaten en pareja: como mucho tres Pokémon cada uno (seis entre los dos)
  const enPareja = new Set([...datos.multiples.siempre, ...datos.multiples.posibles]);
  const siempreEnPareja = new Set(datos.multiples.siempre);
  const topeEquipo = (t) => (enPareja.has(t.indice) ? MAX_EN_PAREJA : MAX_EQUIPO);
  const gigamaxTodos = conGigamax(lista);
  const candidatasDe = (poke, suyos) => {
    if (llevaMega(poke)) {
      const delGimnasio = conMega(suyos);
      return delGimnasio.length ? delGimnasio : megasTodos.length ? megasTodos : suyos;
    }
    if (!poke.gigamax || !gigamax) return suyos;
    const delGimnasio = conGigamax(suyos);
    return delGimnasio.length ? delGimnasio : gigamaxTodos.length ? gigamaxTodos : suyos;
  };

  for (const t of datos.entrenadores) {
    const suyos = tipoDe.has(t.indice) ? delTipo.get(tipoDe.get(t.indice)) : lista;
    const primerCombate = grupoDe(datos, t) === "rivales" && t.pokemon.length &&
      t.pokemon.every((poke) => poke.nivel <= NIVEL_PRIMER_COMBATE);
    for (const poke of t.pokemon) {
      const linea = lineas.get(poke.especie);
      if (linea) {
        poke.especie = inicialEnFase(datos, datos.iniciales, linea.cual, linea.fase);
        poke.forma = 0;
        poke.cambiado = true;
      } else if (r.modo !== "no" && datos.especies[poke.especie]) {
        poke.especie = sustituta(azar, datos.especies[poke.especie], candidatasDe(poke, suyos), r.modo).id;
        poke.forma = 0;
        poke.cambiado = true;
      }
      poke.nivel = subirNivel(poke.nivel, r.nivel);
    }

    const anadir = () => {
      const ultimo = t.pokemon[t.pokemon.length - 1];
      const nuevo = sustituta(azar, datos.especies[ultimo.especie], suyos, modoExtra);
      t.pokemon.push({ ...ultimo, especie: nuevo.id, forma: 0, habilidad: 0, objeto: 0, ataques: [0, 0, 0, 0], gigamax: false, cambiado: true });
    };

    // Pokémon extra (hasta seis en total), con el nivel del último. El primer combate contra el
    // rival, no: tú solo tienes un Pokémon
    if (delGrupo(r.extras, datos, t) && !primerCombate) {
      for (let k = 0; k < r.cuantos && t.pokemon.length && t.pokemon.length < topeEquipo(t); k++) anadir();
    }

    // Todos los combates dobles: los de un solo Pokémon, uno más
    if (r.dobles && t.combate === 0 && !datos.perfil.sinDobles.includes(t.indice) && t.pokemon.length) {
      t.combate = 1;
      // (los que van siempre en pareja ya tienen a su compañero)
      if (t.pokemon.length === 1 && !siempreEnPareja.has(t.indice)) anadir();
    }

    // Completamente evolucionados a partir de cierto nivel
    if (r.evolucionados) {
      for (const poke of t.pokemon) {
        const e = datos.especies[poke.especie];
        // (el que se gigamaxiza no: Pikachu, Meowth o Eevee lo hacen sin evolucionar)
        const sigueGigamax = poke.gigamax && gigamax && gigamax.has(poke.especie);
        const sigueMega = llevaMega(poke) && megas.has(poke.especie); // (Eevee o Pikachu con la suya)
        if (poke.nivel >= r.nivelEvolucionados && e && e.evoluciones.length && !sigueGigamax && !sigueMega) {
          poke.especie = finalDe(azar, datos, poke.especie).id;
          // (la forma de antes, de una regional por ejemplo, puede no existir en la nueva)
          poke.forma = 0;
          poke.cambiado = true;
        }
      }
    }

    // El que cambia de especie, con su habilidad al azar (la de la ranura de antes podría no existir); si llevaba megapiedra
    // y el nuevo megaevoluciona, con la suya (X / Y, Rubí Omega / Zafiro Alfa)
    for (const poke of t.pokemon) {
      if (!poke.cambiado) continue;
      poke.habilidad = 0;
      if (megas && piedras.has(poke.objeto) && megas.has(poke.especie)) {
        const suyas = megas.get(poke.especie);
        poke.objeto = suyas[poke.nivel % suyas.length];
      }
    }

    // Objetos
    if (delGrupo(r.objetos, datos, t)) {
      t.conObjetos = true;
      for (const poke of t.pokemon) if (!poke.objeto) poke.objeto = azar.elegir(objetos.equipables);
    }

    // Ataques propios: los que tendría cada uno a su nivel
    if (t.conAtaques) {
      for (const poke of t.pokemon) {
        if (!(poke.cambiado || r.nivel || reglas.ataques.modo !== "no")) continue;
        poke.ataques = ataquesANivel(datos.aprende[poke.especie], poke.nivel);
        // Con al menos uno que haga daño (si no, el último sale por otro que sí, de los que aprende)
        const daña = (id) => datos.ataques[id] && datos.ataques[id].potencia > 1;
        if (reglas.ataques.modo !== "no" && poke.ataques.some(Boolean) && !poke.ataques.some(daña)) {
          const otro = (datos.aprende[poke.especie] || []).find(([id]) => daña(id));
          if (otro) poke.ataques[Math.max(0, poke.ataques.filter(Boolean).length - 1)] = otro[0];
        }
      }
    }
  }
}

// ---------- Torres, torneos y demás combates que van aparte ----------
//
// Los de ./instalaciones.js (el Metro Batalla, el torneo, la Torre Batalla, Pokéwood...), con las normas de los entrenadores.
// El nivel lo pone el juego. El objeto se queda: el juego no deja que dos del mismo equipo lleven el mismo, y los sortea
// hasta que no se repiten.

const LISTA_CORTA = 24; // equipos con más fichas que estas: de sobra para que salgan distintos
const ULTIMOS_ATAQUES = 8;

function randomizarInstalaciones(datos, reglas, azar, objetos) {
  const r = reglas.entrenadores;
  const { megas } = datos.perfil;
  const piedras = new Set(megas ? [...megas.values()].flat() : []);
  const todos = candidatas(datos, r);
  const finales = todos.filter((e) => !e.evoluciones.length);
  const daObjetos = r.objetos.includes("normales");

  for (const grupo of datos.instalaciones) {
    // Con quién puede salir cada uno: primero los equipos más cortos, que son los que menos se pueden repetir
    const suyos = grupo.pokemon.map(() => []);
    for (const equipo of grupo.equipos.filter((x) => x.length > 1 && x.length <= LISTA_CORTA).sort((a, b) => a.length - b.length)) {
      for (const i of new Set(equipo)) suyos[i].push(equipo);
    }
    const deSuEquipo = (i, campo, tope = Infinity, vale = () => true) => {
      const usados = new Set();
      for (const equipo of suyos[i]) {
        for (const otro of equipo) if (otro !== i && grupo.pokemon[otro][campo] && vale(grupo.pokemon[otro])) usados.add(grupo.pokemon[otro][campo]);
        if (usados.size >= tope) break;
      }
      return usados;
    };

    grupo.pokemon.forEach((p, i) => {
      const original = datos.especies[p.especie];
      if (!original) return;
      const nivel = p.nivel || grupo.nivel;
      const evolucionado = r.evolucionados && nivel >= r.nivelEvolucionados;
      if (r.modo !== "no") {
        let lista = evolucionado && finales.length >= 50 ? finales : todos;
        if (r.megas && megas && piedras.has(p.objeto) && todos.some((e) => megas.has(e.id))) lista = todos.filter((e) => megas.has(e.id));
        // (en las películas, con los mismos ataques: de fuerza parecida, y no uno con un solo PS, para que se puedan acabar)
        if (p.fijos) lista = lista.filter((e) => e.id !== SHEDINJA);
        if (grupo.prohibidos) lista = lista.filter((e) => !grupo.prohibidos.has(e.id));
        p.especie = sustituta(azar, original, lista, p.fijos ? "parecida" : r.modo, deSuEquipo(i, "especie", lista.length / 2, (otro) => otro.sorteado)).id;
        p.sorteado = p.cambiado = true;
      } else if (evolucionado && original.evoluciones.length) {
        const final = finalDe(azar, datos, p.especie).id;
        if (!deSuEquipo(i, "especie").has(final)) p.especie = final;
        p.cambiado = p.especie !== original.id;
      }
      if (p.cambiado) {
        p.forma = 0;
        if (piedras.has(p.objeto) && megas.has(p.especie)) p.objeto = megas.get(p.especie)[i % megas.get(p.especie).length];
      }
      if (daObjetos && !p.objeto && !p.fijos) {
        const usados = deSuEquipo(i, "objeto");
        p.objeto = azar.elegir(objetos.equipables.filter((id) => !usados.has(id))) || azar.elegir(objetos.equipables);
        p.cambiado = true;
      }
      if (!p.fijos && (p.especie !== original.id || r.modo !== "no" || reglas.ataques.modo !== "no")) {
        p.ataques = ataquesDeInstalacion(datos, azar, p.especie, nivel) || p.ataques;
        p.cambiado = true;
      }
    });
  }
}

// Cuatro de los últimos que aprende hasta ese nivel, dos de ellos (si los hay) que hagan daño: cada ficha de la misma especie
// lleva los suyos
function ataquesDeInstalacion(datos, azar, especie, nivel) {
  const sabe = [];
  for (const [ataque, n] of datos.aprende[especie] || []) {
    if (n > nivel) break;
    if (sabe.includes(ataque)) sabe.splice(sabe.indexOf(ataque), 1);
    if (datos.ataques[ataque]) sabe.push(ataque);
  }
  if (!sabe.length) return null;
  const daña = (id) => datos.ataques[id].potencia > 1;
  const ultimos = azar.barajar(sabe.slice(-ULTIMOS_ATAQUES));
  const fuertes = ultimos.filter(daña).slice(0, 2);
  // (si entre los últimos no hay ninguno, el último que aprendió antes)
  if (!fuertes.length) fuertes.push(...sabe.filter(daña).slice(-1));
  const cuatro = [...fuertes, ...ultimos.filter((id) => !fuertes.includes(id))].slice(0, 4);
  while (cuatro.length < 4) cuatro.push(0);
  return cuatro;
}

// Nombres al azar: los de los entrenadores normales, barajados entre ellos; y los de las clases
// que no usa ningún importante, también
function barajarNombres(datos, textos, azar) {
  const normales = datos.entrenadores.filter((t) => !t.importante && textos.nombres[t.indice]).map((t) => t.indice);
  azar.barajar(normales.map((i) => textos.nombres[i])).forEach((nombre, k) => (textos.nombres[normales[k]] = nombre));
  const deImportantes = new Set(datos.entrenadores.filter((t) => t.importante).map((t) => t.clase));
  const usadas = [...new Set(datos.entrenadores.map((t) => t.clase))].filter((c) => !deImportantes.has(c) && textos.clases[c]);
  azar.barajar(usadas.map((c) => textos.clases[c])).forEach((nombre, k) => (textos.clases[usadas[k]] = nombre));
}

// ---------- MT y tutores ----------

// Un byte de compatibilidad con «cuantos» bits útiles
function ponerBits(datos, cuantos, valor) {
  const bytes = new Uint8Array(Math.ceil(cuantos / 8));
  for (let i = 0; i < cuantos; i++) if (valor(i)) bytes[i >> 3] |= 1 << (i & 7);
  return bytes;
}

// Cara o cruz (50 %); con «deSuTipo», los ataques de sus tipos con «tipo» % (nunca menos de 50)
function aprendeAlAzar(azar, e, ataque, { deSuTipo, tipo }) {
  const suyo = deSuTipo && ataque && e.tipos.includes(ataque.tipo);
  return azar.numero() * 100 < (suyo ? Math.max(tipo, 50) : 50);
}

function compatibilidad(datos, parte, reglas, azar, ataqueDe, lista = todas(datos)) {
  for (const e of lista) {
    if (parte === "mt") {
      const bloques = datos.perfil.bloquesMT || BLOQUES_MT_DS;
      // Las MO (las que van detrás de las MT y, en Boundless, la MO07: moSueltas) no se tocan salvo en «total»; los bits
      // que no son de ninguna, tampoco
      const { tm, hm, extra = 0, moSueltas = [] } = bitsMT(datos);
      const deMT = (i) => i < tm || (i >= tm + hm && i < tm + hm + extra);
      const deMO = (i) => (i >= tm && i < tm + hm) || moSueltas.includes(i);
      const antes = (i) => Boolean(e.mt[i >> 3] & (1 << (i & 7)));
      const bits = ponerBits(datos, bloques * 8, (i) => {
        if (reglas.mt.compat === "total") return deMT(i) || deMO(i) || antes(i); // todas, las MO también
        const al = aprendeAlAzar(azar, e, ataqueDe(i), reglas.mt);
        return deMT(i) ? al : antes(i);
      });
      e.mt = bits.slice(0, bloques);
    } else if (datos.perfil.tutorInfo) {
      // 4.ª generación: un solo bloque de bits, uno por tutor; los fijos (Golpe Cabeza) se quedan como están
      const { cuantos, bytes: largo, fijos } = datos.perfil.tutorInfo;
      const bits = ponerBits(datos, cuantos, (k) => {
        if (fijos.includes(k)) return e.tutor[k >> 3] & (1 << (k & 7));
        if (reglas.tutores.compat === "total") return true;
        return aprendeAlAzar(azar, e, ataqueDe(k), reglas.tutores);
      });
      const bytes = new Uint8Array(largo);
      bytes.set(bits.slice(0, largo));
      e.tutor = bytes;
    } else {
      const bytes = new Uint8Array(16);
      GRUPOS_TUTOR.forEach((cuantos, g) => {
        const fila = ponerBits(datos, cuantos, (b) => {
          if (reglas.tutores.compat === "total") return true;
          return aprendeAlAzar(azar, e, ataqueDe(ORDEN_TUTOR[g] + b), reglas.tutores);
        });
        bytes.set(fila, g * 4);
      });
      e.tutor = bytes;
    }
  }
}

// ---------- Objetos ----------

// Los números de objeto de las MT (sin las MO): 92 seguidas desde el 328 y, si las hay, las que van aparte
function objetosMT(datos) {
  if (datos.perfil.mtItems) return datos.perfil.mtItems;
  const { tm, extra } = bitsMT(datos);
  const rango = (desde, cuantos) => Array.from({ length: cuantos }, (_, k) => desde + k);
  return [...rango(328, Math.min(tm, 92)), ...rango(618, extra || 0)];
}

// MT al azar sin repetir hasta que salgan todas (luego vuelve a empezar)
function sacoDeMT(azar, mts) {
  let quedan = [];
  return () => {
    if (!quedan.length) quedan = azar.barajar(mts);
    return quedan.pop();
  };
}

// Lo que hay por el camino (como el UPR): donde había una MT, otra MT, sin repetir mientras se pueda; en
// cualquier otro sitio, cualquier objeto que no sea MT (así hay las mismas MT que en el juego), menos los
// clave (los de la historia, que ni salen ni se mueven) y, si se pide, los inútiles
// Con las mentas (Rojo Fuego), de vez en cuando una de ellas (las 21 juntas cuentan como una de cada PROB_MENTA)
const PROB_MENTA = 30;

function randomizarObjetosSuelo(datos, reglas, azar, objetos) {
  const mts = objetosMT(datos);
  const esMT = new Set(mts);
  const otraMT = sacoDeMT(azar, mts);
  const lista = objetos.usables.filter((id) => !(reglas.objetos.sinMalos && objetos.malos.has(id)));
  const mentas = datos.mentasPuestas || [];
  for (const o of datos.objetosSuelo) {
    const actual = objetos.categoria(o.objeto);
    if (!actual || objetos.clave(o.objeto) || actual === "plot-advancement" || actual === "event-items" || actual === "gameplay") continue;
    if (actual === "all-machines") {
      // Las MO no se mueven
      if (esMT.has(o.objeto)) o.objeto = otraMT();
      continue;
    }
    o.objeto = mentas.length && azar.entero(PROB_MENTA) === 0 ? azar.elegir(mentas) : azar.elegir(lista);
  }
}

// Las mentas en la 4.ª generación (./mentas-gen4.js): sus tiendas no tienen sitio para más, así que cada una va al
// suelo, en el sitio de un objeto normal (nunca uno clave ni una MT)
function esparcirMentas(datos, azar, objetos) {
  const NO = new Set(["plot-advancement", "event-items", "gameplay", "all-machines"]);
  const sitios = datos.objetosSuelo.filter((o) => {
    const categoria = objetos.categoria(o.objeto);
    return categoria && !NO.has(categoria) && !objetos.clave(o.objeto) && !datos.mentasPuestas.includes(o.objeto);
  });
  azar.barajar(sitios).slice(0, datos.mentasPuestas.length).forEach((o, k) => (o.objeto = datos.mentasPuestas[k]));
}

// Las mentas (objetos de otra generación: en Rojo Fuego, ver ./mentas-gba.js), todas en su tienda (al final de la lista)
function venderMentas(datos) {
  const tienda = datos.tiendas.find((t) => t.indice === datos.perfil.tiendaMentas);
  if (tienda) tienda.objetos = [...tienda.objetos.filter((id) => id && !datos.mentasPuestas.includes(id)), ...datos.mentasPuestas];
}

// Las tiendas especiales de la historia y las de MT (las normales no se tocan). Donde se vendía una
// MT, otra MT; lo demás, cualquier objeto que no sea MT. Sin repetir en la misma tienda. Con «Más generaciones», cada una
// vende tantos como en el juego original (perfil.tiendas.suyos), no los que se le añaden cuando no van al azar
function randomizarTiendas(datos, reglas, azar, objetos) {
  const mts = objetosMT(datos);
  const esMT = new Set(mts);
  // Sin lo que ya venden las tiendas normales, si se pide (en la 4.ª generación esas tiendas no están en la lista: perfil.tiendas.objetosNormales)
  const normales = new Set(reglas.objetos.sinNormales ? [...(datos.perfil.tiendas.objetosNormales || []), ...datos.tiendas.filter((t) => datos.perfil.tiendas.normales.includes(t.indice)).flatMap((t) => t.objetos)] : []);
  const lista = objetos.usables.filter((id) => !(reglas.objetos.sinMalos && objetos.malos.has(id)) && !normales.has(id));
  const { suyos = {} } = datos.perfil.tiendas;
  datos.tiendasAlAzar = true;
  for (const t of datos.tiendas) {
    if (datos.perfil.tiendas.normales.includes(t.indice)) continue;
    const otraMT = sacoDeMT(azar, mts);
    const puestos = new Set();
    const otro = () => {
      const quedan = lista.filter((id) => !puestos.has(id));
      const id = azar.elegir(quedan.length ? quedan : lista);
      puestos.add(id);
      return id;
    };
    // (los huecos libres, 0, se quedan libres)
    t.objetos = t.objetos.slice(0, suyos[t.indice]).map((id) => (!id ? id : esMT.has(id) ? otraMT() : otro()));
  }
}

// Que estos objetos se vendan en alguna tienda especial de las de la historia (si no está ya, en
// el sitio de otro objeto). primera: una tienda concreta (aunque sea una normal), si se quiere.
// Lo que pone una llamada no lo quita la siguiente: las piedras no pisan un Caramelo Raro.
// Si el juego lo dice (perfil.tiendas): en el sitio de uno de «sacrificables» y nunca en el de uno de «protegidos» (o de
// «protegidosSinAzar», los que solo se venden seguro cuando las tiendas no van al azar)
// Los que no existen en el juego (las Piedras Día, Noche y Alba en la 3.ª generación) no se venden
function venderSiempre(datos, azar, pedidos, primera) {
  const { sacrificables = [], protegidos = new Set(), protegidosSinAzar } = datos.perfil.tiendas;
  const intocable = (id) => protegidos.has(id) || Boolean(protegidosSinAzar && !datos.tiendasAlAzar && protegidosSinAzar(id));
  const noExiste = datos.perfil.objetosInexistentes || (() => false);
  const ids = pedidos.filter((id) => !noExiste(id));
  const tiendas = datos.tiendas.filter((t) => datos.perfil.tiendas.historia.includes(t.indice) && t.objetos.length);
  if (!datos.fijosTiendas) datos.fijosTiendas = new Set(); // «tienda:hueco» ya ocupados por uno de estos
  const fijos = datos.fijosTiendas;
  const concreta = primera !== undefined && datos.tiendas.find((t) => t.indice === primera && t.objetos.length);
  for (const id of ids) {
    if ((concreta ? [concreta] : tiendas).some((t) => t.objetos.includes(id))) continue;
    // En la que toque o, si ahí ya no queda sitio (las hay de un solo hueco), en otra
    for (const donde of concreta ? [concreta] : azar.barajar(tiendas)) {
      const libres = donde.objetos.map((_, k) => k).filter((k) => !fijos.has(`${donde.indice}:${k}`) && !ids.includes(donde.objetos[k]) && !intocable(donde.objetos[k]));
      if (!libres.length) continue;
      // Mejor en un hueco libre (0) que en el sitio de otro objeto
      const vacios = libres.filter((k) => !donde.objetos[k]);
      const sacrificado = sacrificables.find((o) => libres.some((k) => donde.objetos[k] === o));
      const k = vacios.length ? azar.elegir(vacios) : sacrificado !== undefined ? donde.objetos.indexOf(sacrificado) : azar.elegir(libres);
      donde.objetos[k] = id;
      fijos.add(`${donde.indice}:${k}`);
      break;
    }
  }
}

// Con «Más generaciones»: los objetos que son la única forma de llegar a algún Pokémon (una Manzana Melosa, la piedra de una
// forma regional) y que, al repartirse al azar, no han quedado ni en las tiendas ni por el suelo, a una tienda de la historia.
// El Cordón Unión, usándolo, hace evolucionar a los de intercambio. fijos: los que tampoco se pueden quitar de donde están
const CORDON_UNION = 731;
function venderEvolutivos(datos, azar, fijos) {
  const { objeto: conObjeto } = metodosDe(datos);
  const intercambio = new Set([EVO.intercambio, EVO.intercambioObjeto, EVO.intercambioEspecial]);
  const pide = (evo) => (intercambio.has(evo.metodo) ? CORDON_UNION : conObjeto.has(evo.metodo) ? evo.dato : 0);
  const necesarios = new Set();
  for (const e of conFormas(datos)) {
    for (const evo of e.evoluciones) {
      if (!evo.especie || !pide(evo)) continue;
      const otra = e.evoluciones.some((x) => x.especie === evo.especie && (x.forma || 0) === (evo.forma || 0) && !pide(x));
      if (otra) continue;
      necesarios.add(pide(evo));
      if (evo.metodo === EVO.intercambioObjeto) necesarios.add(evo.dato);
    }
  }
  const { historia } = datos.perfil.tiendas;
  const tiendas = datos.tiendas.filter((t) => historia.includes(t.indice));
  if (!datos.fijosTiendas) datos.fijosTiendas = new Set();
  for (const t of tiendas) t.objetos.forEach((id, k) => (necesarios.has(id) || fijos.includes(id)) && datos.fijosTiendas.add(`${t.indice}:${k}`));
  const hay = new Set([...tiendas.flatMap((t) => t.objetos), ...(datos.objetosSuelo || []).map((x) => x.objeto)]);
  venderSiempre(datos, azar, [...necesarios].filter((id) => !hay.has(id)));
}

// Todas las MO, para todos (las que van detrás de las 92 primeras MT)
function moParaTodos(datos) {
  const { tm, hm, moSueltas = [] } = bitsMT(datos);
  for (const e of [...todas(datos), ...datos.formas]) for (const i of [...Array.from({ length: hm }, (_, k) => tm + k), ...moSueltas]) e.mt[i >> 3] |= 1 << (i & 7);
}

function equilibrarPrecios(datos, objetos) {
  datos.precios = datos.precios.map((precio, id) => {
    const nuevo = objetos.precio(id);
    // Negro, Blanco y los segundos los guardan en decenas (la Poción, 30 = 300); los de la 4.ª, tal cual
    const unidad = datos.perfil.preciosEnDecenas === false ? 1 : 10;
    return nuevo ? Math.min(0xffff, Math.max(1, Math.round(nuevo / unidad))) : precio;
  });
}

// ---------- Las otras formas ----------
//
// Megas, regionales, Deoxys, Rotom... (./formas.js), con las mismas normas que las especies y su propio azar (así las especies
// salen igual con la misma semilla). Se hace al final, con las especies ya hechas:
// · Lo que en el juego es igual que en su especie (los ataques de una mega, todo lo de un Pikachu con gorra...), sigue igual
//   que en ella. Lo demás, al azar.
// · Las megas, siempre con su propia habilidad: una sola, y ni la del juego ni ninguna de las de su especie.
// · Con «familia», las que vienen de una evolución heredan de quien evoluciona a ellas. Las demás (las megas), en los tipos,
//   comparten con su especie el que compartían.
// · Los PS, los de su especie si eran los mismos (una mega no puede cambiarlos en mitad del combate).

function randomizarFormas(datos, reglas, azar) {
  if (!datos.formas.length) return;
  const r = reglas;
  if (r.evoluciones.modo !== "no" || r.evoluciones.dificiles || r.evoluciones.objetos || r.evoluciones.niveles) evolucionesDeFormas(datos, reglas, azar("evoluciones-formas"));
  if (r.stats.modo !== "no" || r.stats.generacion) statsDeFormas(datos, reglas, azar("stats-formas"));
  if (r.tipos.modo !== "no") tiposDeFormas(datos, reglas, azar("tipos-formas"));
  if (r.habilidades.modo !== "no") habilidadesDeFormas(datos, reglas, azar("habilidades-formas"));
  if (r.ataques.modo !== "no") ataquesDeFormas(datos, reglas, azar("ataques-formas"));
}

function evolucionesDeFormas(datos, reglas, azar) {
  // Donde la tabla no dice a qué forma se evoluciona, se conserva la que tenga: las que tienen evolución sacan siempre la
  // suya, hacia una especie sin esa forma (si no, podría acabar en una mega para siempre)
  const conserva = reglas.evoluciones.modo !== "no" && !datos.perfil.evoForma;
  const propias = formasEnOrden(datos).filter((f) => !f.como.evoluciones || (conserva && f.evoluciones.length));
  const hechas = new Set(propias);
  if (reglas.evoluciones.modo !== "no") {
    // Otra especie de fuerza parecida, con el mismo método, sin legendarios y sin pasar de tres fases
    const lista = todas(datos).filter((e) => !LEGENDARIOS.has(e.id));
    const abajo = (e) => Math.max(0, ...e.evoluciones.filter((evo) => datos.especies[evo.especie]).map((evo) => 1 + abajo(datos.especies[evo.especie])));
    const arriba = (e) => (madreDe(datos, e) ? 1 + arriba(madreDe(datos, e)) : 0);
    const existe = new Set(datos.formas.map((f) => `${f.id}/${f.forma}`));
    previasDeFormas(datos);
    for (const f of propias) {
      const vale = (c) => c.id !== f.id && arriba(f) + 1 + abajo(c) <= 2 && !(conserva && existe.has(`${c.id}/${f.forma}`));
      const posibles = f.evoluciones.length ? lista.filter(vale) : [];
      for (const evo of f.evoluciones) {
        const antes = datos.especies[evo.especie];
        if (antes && posibles.length) evo.especie = sustituta(azar, antes, posibles, "parecida").id;
        else if (antes) evo.quitar = true;
      }
      f.evoluciones = f.evoluciones.filter((evo) => !evo.quitar);
    }
    previasDeFormas(datos);
  }
  if (reglas.evoluciones.dificiles || reglas.evoluciones.objetos || reglas.evoluciones.niveles) randomizarEvoluciones(datos, reglas, propias);
  for (const f of datos.formas) if (!hechas.has(f)) f.evoluciones = datos.especies[f.id].evoluciones.map((evo) => ({ ...evo }));
  previasDeFormas(datos);
}

function statsDeFormas(datos, reglas, azar) {
  for (const f of datos.formas) {
    const e = datos.especies[f.id];
    const ps = f.como.ps ? e.stats[0] : 0;
    if (f.como.stats) f.stats = e.stats.slice();
    else if (reglas.stats.modo !== "no") f.stats = repartirStats(f.total, azar, ps) || f.stats;
    else if (ps) f.stats[0] = ps; // (las de otra generación: solo se saben las de las especies)
    f.total = sumar(f.stats);
  }
}

function tiposDeFormas(datos, reglas, azar) {
  const { otro, nuevos, heredados } = sorteoDeTipos(datos, azar);
  for (const f of formasEnOrden(datos)) {
    const e = datos.especies[f.id];
    const cuantos = f.tipos.length;
    if (!cuantos) continue;
    if (f.como.tipos) f.tipos = e.tipos.slice();
    else if (!reglas.tipos.familia) f.tipos = nuevos(cuantos);
    else if (f.previaDe) f.tipos = heredados(cuantos, f.previaDe);
    else {
      const [uno, dos] = f.como.ranuras.map((comparte, k) => (comparte && e.tipos[k]) || null);
      const primero = uno || otro(dos);
      f.tipos = cuantos === 2 ? [primero, dos && dos !== primero ? dos : otro(primero)] : [primero];
    }
  }
}

function habilidadesDeFormas(datos, reglas, azar) {
  const buenas = habilidadesPosibles(datos, reglas);
  for (const f of formasEnOrden(datos)) {
    const e = datos.especies[f.id];
    if (f.mega) {
      const suya = azar.elegir(buenas.filter((h) => !e.habilidades.includes(h) && !f.habilidades.includes(h)));
      f.habilidades = [suya, suya, suya];
    } else if (f.como.habilidades) f.habilidades = e.habilidades.slice();
    else if (reglas.habilidades.familia && f.previaDe) f.habilidades = f.previaDe.habilidades.slice();
    else f.habilidades = habilidadesAlAzar(f.habilidades, reglas, buenas, azar);
  }
}

function ataquesDeFormas(datos, reglas, azar) {
  const pos = ataquesPosibles(datos);
  for (const f of datos.formas) {
    if (f.como.aprende) f.aprende = (datos.aprende[f.id] || []).map((par) => par.slice());
    else if (f.aprende.length) f.aprende = listaDeAtaques(f, f.aprende, pos, reglas, azar);
  }
}

// Lo que va aparte (las MT, los tutores y los objetos que llevan los salvajes): parte es "mt", "tutor" u "objetos";
// sortear(formas) lo cambia en las que no lo tienen igual que su especie
function parteDeFormas(datos, parte, sortear) {
  const suyas = datos.formas.filter((f) => f[parte].length);
  sortear(suyas.filter((f) => !f.como[parte]));
  for (const f of suyas) if (f.como[parte]) f[parte] = datos.especies[f.id][parte].slice();
}

// ---------- El registro ----------
//
// Cómo están los datos en un momento, para comparar lo de antes con lo de ahora (./registro.js lo pone en palabras).
// Los objetos, con los números de la web (en Boundless no son los del juego)
function fotoDe(datos, movimientos) {
  const web = (id) => (id && datos.perfil.objetoWeb ? datos.perfil.objetoWeb(id) : id) || 0;
  const especie = (e) => ({ tipos: e.tipos.slice(), stats: e.stats.slice(), habilidades: e.habilidades.slice(), captura: e.captura || 0, objetos: (e.objetos || []).map(web) });
  const precios = [];
  (datos.precios || []).forEach((precio, id) => {
    if (precio && web(id)) precios[web(id)] = datos.perfil.preciosEnDecenas === false ? precio : precio * 10;
  });
  return {
    especies: datos.especies.map((e) => (e ? especie(e) : null)),
    formas: datos.formas.map((f) => ({ id: f.id, forma: f.forma, web: (formaDeJuego(datos.perfil.id, f.id, f.forma) || [])[0] || 0, ...especie(f) })),
    aprende: (datos.aprende || []).map((lista) => (lista ? lista.map((par) => par.slice(0, 2)) : null)),
    ataques: datos.ataques.map((a) => (a ? [a.tipo, a.potencia, a.precision, a.pp] : null)),
    mt: movimientos ? movimientos.mt.slice() : null,
    tutor: movimientos && movimientos.tutor && datos.perfil.tutores ? movimientos.tutor.slice() : null,
    iniciales: (datos.iniciales || []).slice(),
    estaticos: datos.estaticos.map((e) => ({ de: e.actual, a: e.nueva || e.actual, nivel: e.nivelActual || 0 })),
    totems: (datos.totems || []).filter((e) => !e.sinUso).map((e) => ({ de: e.actual, a: e.nueva || e.actual })),
    intercambios: datos.intercambios.map((x) => ({ da: x.da, pide: x.pide, objeto: web(x.objeto) })),
    salvajes: datos.salvajes.map((area) => area.estaciones.flat().map(({ zona, huecos }) => ({ zona: String(zona), huecos: huecos.map((h) => [h.vacio ? 0 : h.especie, h.min || 0, h.max || 0]) }))),
    claros: ((datos.claros && datos.claros.huecos) || []).map((h) => h.especie),
    entrenadores: datos.entrenadores.map((x) => ({
      indice: x.indice, grupo: grupoDe(datos, x),
      pokemon: x.pokemon.map((p) => ({ especie: p.especie, nivel: p.nivel, objeto: x.conObjetos ? web(p.objeto) : 0, ataques: x.conAtaques ? (p.ataques || []).filter(Boolean) : [] }))
    })),
    instalaciones: (datos.instalaciones || []).filter((grupo) => grupo.nombre).map((grupo) => ({ nombre: grupo.nombre, pokemon: grupo.pokemon.map((p) => p.especie) })),
    tiendas: (datos.tiendas || []).map((tienda) => tienda.objetos.filter(Boolean).map(web)),
    suelo: (datos.objetosSuelo || []).map((o) => web(o.objeto)),
    precios: Array.from(precios, (precio) => precio || 0)
  };
}

// ---------- Todo ----------

// conRegistro: también devuelve «registro» ({ antes, ahora, nombres }): todo lo que ha cambiado, con spoilers.
// alAvanzar(de 0 a 1, qué): antes de cada paso, por dónde va (./avance.js). Se espera a lo que devuelva
export async function randomizarROM(bytes, reglasEntrada, semilla, { conRegistro = false, alAvanzar = null } = {}) {
  const reglas = conTodosLosSalvajes(reglasEntrada);
  const avisar = (paso) => alAvanzar && alAvanzar(paso);
  await avisar("leer");
  // Una ROM de DS o de GBA (los bytes) o un juego de 3DS ya preparado (ver ./rom-3ds.js)
  const rom = bytes.es3DS || bytes.esSwitch ? bytes : esRomGBA(bytes) ? new RomGBA(bytes) : new RomNDS(bytes);
  const M = await cargarMotor(rom);
  if (M.repasarMezcla) M.repasarMezcla(rom);
  // La hierba de los pueblos, antes de leer nada (sus Pokémon, luego: pokemonDeLosPueblos)
  // (en 3DS carga antes lo que le falta: puede tardar)
  const conHierba = reglas.salvajes.pueblos && M.ponerHierbaEnPueblos ? await M.ponerHierbaEnPueblos(rom) : [];
  const abiertos = M.abrirAtaquesExclusivos ? M.abrirAtaquesExclusivos(rom) : [];
  const datos = M.leerBW2(rom);
  datos.ataquesCerrados = ATAQUES_EXCLUSIVOS.filter((id) => !abiertos.includes(id));
  datos.multiples = multiplesDe(datos.perfil, M.versionDe ? M.versionDe(rom) : rom.codigo);
  // Boundless Black 2 ya lleva los datos de hoy. Negro 2 / Blanco 2 con «Más generaciones», los de su juego, y la Bolsa ya se
  // puede usar contra entrenadores
  if (datos.perfil.id === "boundless" && !datos.perfil.mezcla) reglas.stats.generacion = reglas.movimientos.generacion = 0;
  if (datos.perfil.mezcla) reglas.varios.bolsa = false;
  prepararFormas(datos);
  for (const id of datos.perfil.legendarios || []) LEGENDARIOS.add(id);
  // Las evoluciones del juego, tal cual (para la lista de las que cambian)
  const evolucionesAntes = evolucionesDeAhora(datos);
  // (si algo del registro falla, la ROM sale igual)
  const paraElRegistro = (hacer) => {
    if (!conRegistro) return null;
    try {
      return hacer();
    } catch (error) {
      console.error("No se ha podido preparar el registro", error);
      return null;
    }
  };
  const fotoAntes = paraElRegistro(() => fotoDe(datos, datos.perfil.sinMT ? null : M.leerMovimientos(rom)));
  const nombresAntes = paraElRegistro(() => (M.nombresDeEntrenadores ? M.nombresDeEntrenadores(rom) : null));
  let datosObjetos = await cargarDatosRandomizer();
  // Un datos/randomizer.json viejo (de la caché) no trae estadísticas ni ataques: a PokeAPI
  if (!datosObjetos.statsAntes || !datosObjetos.ataquesAntes || !datosObjetos.objetosGen) datosObjetos = await montarDatosRandomizer();
  // (Boundless: con sus números de objeto, su propia tabla: perfil.tablaObjetos)
  const objetos = datos.perfil.tablaObjetos
    ? clasificarObjetos({ objetos: datos.perfil.tablaObjetos(datosObjetos, datos.precios) }, datos.perfil.ultimoObjeto, 5)
    : clasificarObjetos(datosObjetos, datos.perfil.ultimoObjeto, datos.perfil.objetosGen || datos.perfil.gen);
  // Los que no existen en este juego (en Diamante y Perla, los números 112 a 134)
  if (datos.perfil.objetosInexistentes) {
    const existe = (id) => !datos.perfil.objetosInexistentes(id);
    objetos.usables = objetos.usables.filter(existe);
    objetos.equipables = objetos.equipables.filter(existe);
  }
  // Si piden quitar los malos, los equipables tampoco los llevan
  if (reglas.objetos.sinMalos) objetos.equipables = objetos.equipables.filter((id) => !objetos.malos.has(id));

  const azar = (parte) => crearAzar(`${semilla}|${parte}`);
  // Las líneas de las iniciales de antes de tocar nada (para darle al rival las nuevas)
  const inicialesAntes = datos.iniciales.slice();
  const lineas = lineasIniciales(datos, datos.iniciales);
  const originalesIntercambios = datos.intercambios.map((x) => ({ da: x.da, pide: x.pide }));
  const yaDobles = new Set(datos.entrenadores.filter((t) => t.combate === 1).map((t) => t.indice));
  const hecho = [];
  const hacer = async (nombre, activo, funcion) => {
    if (!activo) return;
    await avisar(nombre);
    funcion();
    hecho.push(nombre);
  };

  const r = reglas;
  // Sin los ataques que no sirven: en lo que aprenden, las MT y los tutores al azar
  datos.sinAtaquesInutiles = r.ataques.sinMalos;
  const pueblos = conHierba.map((p) => ({ ...p, especies: huecosDe(datos, p.archivo).map((h) => h.especie) }));
  await hacer("hierba en los pueblos", pueblos.length, () => {});
  // Primero lo que cambia a los Pokémon (las evoluciones, antes que los tipos y las habilidades,
  // que siguen a las familias)
  await hacer("datos de los ataques", r.movimientos.generacion, () => ataquesDeGeneracion(datos, deGeneracion(datosObjetos, r.movimientos.generacion).ataques));
  await hacer("datos de los ataques al azar", r.movimientos.azar && (r.movimientos.potencia || r.movimientos.precision || r.movimientos.tipo), () =>
    randomizarDatosAtaques(datos, reglas, azar("datos-ataques")));
  await hacer("captura más fácil", r.captura.minimo > 0, () => capturaMasFacil(datos, r.captura.minimo));
  await hacer("estadísticas de otra generación", r.stats.generacion, () => statsDeGeneracion(datos, deGeneracion(datosObjetos, r.stats.generacion).stats));
  await hacer("estadísticas", r.stats.modo !== "no", () => randomizarStats(datos, azar("stats")));
  datos.evolucionesAlAzar = r.evoluciones.modo !== "no";
  await hacer("evoluciones al azar", datos.evolucionesAlAzar, () => randomizarEvolucionesAlAzar(datos, azar("evoluciones")));
  await hacer("evoluciones", r.evoluciones.dificiles || r.evoluciones.objetos || r.evoluciones.niveles, () => randomizarEvoluciones(datos, reglas));
  await hacer("tipos", r.tipos.modo !== "no", () => randomizarTipos(datos, reglas, azar("tipos")));
  await hacer("habilidades", r.habilidades.modo !== "no", () => randomizarHabilidades(datos, reglas, azar("habilidades")));
  await hacer("ataques", r.ataques.modo !== "no", () => randomizarAtaques(datos, reglas, azar("ataques")));
  await hacer("iniciales", r.iniciales.modo !== "no" && datos.perfil.iniciales !== false, () => randomizarIniciales(datos, reglas, azar("iniciales")));
  // (antes de los entrenadores: el rival lleva los mismos ataques)
  if (r.ataques.modo !== "no") primerosCombatesSeguros(datos, reglas, azar("primeros-combates"));
  randomizarFormas(datos, reglas, azar);
  await hacer("estáticos", r.estaticos.modo !== "no", () => randomizarEstaticos(datos, reglas, azar("estaticos")));
  await hacer("tótems", datos.totems && datos.totems.length && (r.estaticos.totems !== "no" || r.estaticos.aliados !== "no" || r.estaticos.aura === "azar"), () => randomizarTotems(datos, reglas, azar("totems")));
  await hacer("intercambios", r.intercambios.modo !== "no" || r.intercambios.objetos || r.intercambios.ivs, () =>
    randomizarIntercambios(datos, reglas, azar("intercambios"), objetos));
  await hacer("salvajes", r.salvajes.modo !== "no" || r.salvajes.nivel, () => randomizarSalvajes(datos, reglas, azar("salvajes")));
  if (pueblos.length) pokemonDeLosPueblos(datos, pueblos, reglas, azar("pueblos"));
  await hacer("un solo Pokémon por zona", r.salvajes.unico && datos.salvajes.some((a) => a.campo), () => unSoloPorZona(datos, azar("unico")));
  await hacer("claros ocultos", (r.salvajes.modo !== "no" || r.estaticos.modo !== "no") && datos.perfil.claros, () => randomizarClaros(datos, reglas, azar("claros")));
  await hacer("objetos de los salvajes", r.salvajes.objetos, () => {
    randomizarObjetosSalvajes(datos, azar("objetos-salvajes"), objetos);
    parteDeFormas(datos, "objetos", (formas) => randomizarObjetosSalvajes(datos, azar("objetos-salvajes-formas"), objetos, formas));
  });
  const rival = r.iniciales.modo !== "no" && r.iniciales.rivalInicial;
  const entrenadores = r.entrenadores.modo !== "no" || r.entrenadores.extras.length || r.entrenadores.objetos.length ||
    r.entrenadores.evolucionados || r.entrenadores.nivel || r.entrenadores.dobles || rival || r.ataques.modo !== "no";
  await hacer("entrenadores", entrenadores, () =>
    randomizarEntrenadores(datos, reglas, azar("entrenadores"), rival ? lineas : new Map(), objetos, azar("jefes")));
  // Y los que no están en esa lista: torres, torneos, películas...
  await hacer("torres y torneos", (datos.instalaciones || []).length && (r.entrenadores.modo !== "no" || r.entrenadores.evolucionados || r.entrenadores.objetos.includes("normales") || r.ataques.modo !== "no"), () =>
    randomizarInstalaciones(datos, reglas, azar("instalaciones"), objetos));

  // Los ataques de las MT y de los tutores (el programa principal y el overlay 36)
  const movimientos = !datos.perfil.sinMT && (r.mt.ataques || r.tutores.ataques || r.mt.compat !== "no" || r.tutores.compat !== "no") ? M.leerMovimientos(rom) : null;
  if (movimientos) {
    const pos = ataquesPosibles(datos);
    const elegir = (nombre, lista) => {
      const a = azar(nombre);
      const usados = new Set();
      return lista.map(() => {
        let ataque;
        do ataque = a.elegir(pos.sueltos);
        while (usados.has(ataque.id));
        usados.add(ataque.id);
        return ataque.id;
      });
    };
    // (en Espada y Escudo no se pueden cambiar: van en el programa)
    const mtAtaques = r.mt.ataques && !datos.perfil.mtFijas;
    const tutoresAtaques = r.tutores.ataques && datos.perfil.tutores && !datos.perfil.tutoresFijos;
    if (mtAtaques) movimientos.mt = elegir("mt-ataques", movimientos.mt);
    if (tutoresAtaques) {
      const fijos = datos.perfil.tutorInfo?.fijos || [];
      const nuevos = elegir("tutores-ataques", movimientos.tutor);
      movimientos.tutor = movimientos.tutor.map((v, k) => (fijos.includes(k) ? v : nuevos[k]));
    }
    await hacer("ataques de las MT", mtAtaques, () => {});
    await hacer("ataques de los tutores", tutoresAtaques, () => {});
    // Qué ataque es cada MT y cada tutor (ya con los nuevos) para dar más compatibilidad a los de su tipo
    const mtDe = (i) => {
      const { tm, hm } = bitsMT(datos);
      const k = i < tm ? i : i >= tm + hm ? tm + (i - tm - hm) : -1;
      return k >= 0 ? datos.ataques[movimientos.mt[k]] : null;
    };
    const tutorDe = (k) => datos.ataques[movimientos.tutor[k]];
    await hacer("MT", r.mt.compat !== "no", () => {
      compatibilidad(datos, "mt", reglas, azar("mt"), mtDe);
      parteDeFormas(datos, "mt", (formas) => compatibilidad(datos, "mt", reglas, azar("mt-formas"), mtDe, formas));
    });
    await hacer("tutores", r.tutores.compat !== "no" && datos.perfil.tutores, () => {
      compatibilidad(datos, "tutor", reglas, azar("tutores"), tutorDe);
      parteDeFormas(datos, "tutor", (formas) => compatibilidad(datos, "tutor", reglas, azar("tutores-formas"), tutorDe, formas));
    });
    if (mtAtaques || tutoresAtaques) M.escribirMovimientos(rom, movimientos, datos.ataques);
  }
  await hacer("MO para todos", r.mt.mo && !datos.perfil.sinMT, () => moParaTodos(datos));
  // Las mentas: antes de repartir lo del suelo (pueden salir ahí)
  const mentas = r.objetos.mentas && Boolean(datos.perfil.mentas) && !datos.perfil.sinObjetos;
  if (mentas) datos.mentasPuestas = datos.perfil.mentas;
  await hacer("objetos del suelo", r.objetos.suelo && !datos.perfil.sinObjetos && !datos.perfil.sinObjetosSuelo, () => randomizarObjetosSuelo(datos, reglas, azar("suelo"), objetos));
  await hacer("tiendas", r.objetos.tiendas && !datos.perfil.sinObjetos, () => randomizarTiendas(datos, reglas, azar("tiendas"), objetos));
  // Los Caramelos Raros antes que las piedras: su tienda puede tener solo dos huecos (en la 4.ª generación) y si las piedras
  // los cogen, ya no caben. (Una tienda o, si sus existencias cambian con las medallas, todas sus listas)
  const caramelos = r.objetos.caramelos && !datos.perfil.sinObjetos;
  if (caramelos) {
    const azarCaramelos = azar("caramelos");
    for (const tienda of [].concat(datos.perfil.tiendas.primera)) venderSiempre(datos, azarCaramelos, [CARAMELO_RARO], tienda);
  }
  await hacer("piedras en las tiendas", r.objetos.piedras && !datos.perfil.sinObjetos, () => venderSiempre(datos, azar("piedras"), PIEDRAS_EVOLUTIVAS));
  await hacer("mentas", mentas, () => (datos.perfil.mentasEnSuelo ? esparcirMentas(datos, azar("mentas"), objetos) : venderMentas(datos)));
  if (datos.perfil.mezcla && !datos.perfil.sinObjetos && (r.objetos.tiendas || r.objetos.suelo)) {
    venderEvolutivos(datos, azar("evolutivos"), [...(r.objetos.piedras ? PIEDRAS_EVOLUTIVAS : []), ...(caramelos ? [CARAMELO_RARO] : [])]);
  }
  await hacer("precios", r.objetos.precios && !datos.perfil.sinObjetos, () => equilibrarPrecios(datos, objetos));
  await hacer("esenciales baratos", caramelos, () => {
    // En los juegos con los precios en decenas (5.ª generación y 3DS), 1 = 10 ₽
    const precio = datos.perfil.preciosEnDecenas === false ? PRECIO_ESENCIAL : PRECIO_ESENCIAL / 10;
    for (const id of [CARAMELO_RARO, ...POKE_BALLS]) {
      if (datos.precios[id] !== undefined && datos.precios[id] > 0) datos.precios[id] = precio;
    }
  });
  // (antes de escribir los scripts)
  await hacer("Pokédex Nacional", r.varios.pokedex, () => M.ponerPokedexNacional(datos));
  // (sin tocar ni las MT ni los tutores, no se han leído otra vez: los de antes)
  const fotoAhora = fotoAntes && paraElRegistro(() => fotoDe(datos, movimientos || { mt: fotoAntes.mt || [], tutor: fotoAntes.tutor || [] }));
  if (datos.perfil.mezcla) {
    const puestas = M.ponerOpcionesDeMezcla(rom, datos, reglas.nuevos);
    await hacer("el Pokémon te sigue", puestas.seguidor, () => {});
    await hacer("level caps por medallas", puestas.tope, () => {});
    await hacer("recordar ataques", puestas.recordar, () => {});
  }
  await avisar("escribir");
  M.escribirBW2(rom, datos);
  if (mentas) M.ponerMentas(rom);
  // Las evoluciones que han quedado distintas (para el .txt y el locke)
  const tocaEvoluciones = r.evoluciones.modo !== "no" || r.evoluciones.dificiles || r.evoluciones.objetos || r.evoluciones.niveles;
  const evoluciones = tocaEvoluciones ? cambiosDeEvoluciones(datos, evolucionesAntes) : "";

  // Los nombres de los entrenadores (se escriben con los demás textos, al final)
  let nombresEntrenadores = null;
  await hacer("nombres de entrenadores", r.entrenadores.nombres, () => {
    nombresEntrenadores = M.leerNombresEntrenadores(rom);
    barajarNombres(datos, nombresEntrenadores, azar("nombres"));
  });
  // Retoques del programa
  await hacer("combates dobles", r.entrenadores.dobles, () => M.ponerCombatesDobles(rom, yaDobles));
  await hacer("texto rápido", r.varios.texto, () => M.ponerTextoRapido(rom));
  await hacer("Bolsa en los combates", r.varios.bolsa && M.ponerBolsaEnCombates, () => M.ponerBolsaEnCombates(rom));

  // Que lo que se lee cuadre: descripciones de las MT, tipo de las iniciales y diálogos de los
  // intercambios
  await avisar("textos");
  const viejos = originalesIntercambios;
  const nombres = M.nombresPokemon(rom);
  const cambiosIntercambio = new Map();
  if (nombres.length) {
    datos.intercambios.forEach((t, i) => {
      const o = viejos[i];
      if (o.da !== t.da) cambiosIntercambio.set(nombres[o.da], nombres[t.da]);
      if (o.pide !== t.pide) cambiosIntercambio.set(nombres[o.pide], nombres[t.pide]);
    });
  }
  // En la pantalla de elegir, el dibujo y el grito de las nuevas
  if (r.iniciales.modo !== "no") M.ponerAspectoIniciales(rom, datos.iniciales);
  // El tipo de las iniciales, si cambian ellas o los tipos
  const textoIniciales = r.iniciales.modo !== "no" || r.tipos.modo !== "no";
  M.actualizarTextos(rom, {
    mt: movimientos && r.mt.ataques && !datos.perfil.mtFijas ? movimientos.mt : null,
    iniciales: textoIniciales ? Object.assign(datos.iniciales.map((id) => ({ tipo: TIPOS_ES[datos.especies[id].tipos[0]], clave: datos.especies[id].tipos[0] })), { antes: inicialesAntes, ahora: datos.iniciales }) : null,
    intercambios: cambiosIntercambio,
    estaticos: datos.estaticos,
    entrenadores: nombresEntrenadores
  });
  // Cómo han quedado los tipos y las estadísticas (para los combates del locke: js/comun/randomizados.js)
  // (también con solo las habilidades al azar: la de cada mega. Y siempre con «Más generaciones»: hay de todas, y los de
  // siempre llevan los números de la 5.ª)
  const cambianLuchas = Boolean(datos.perfil.mezcla) || r.tipos.modo !== "no" || r.stats.modo !== "no" || Boolean(r.stats.generacion) || r.habilidades.modo !== "no";
  const especies = cambianLuchas ? especiesParaLuchas(datos) : {};
  return {
    juego: rom.titulo, hecho, cambiados: rom.cambiados.size, especies, mt: tablaMT(datos, M, rom, movimientos), niveles: tablaNiveles(datos.aprende),
    evoluciones, registro: fotoAntes && fotoAhora ? { antes: fotoAntes, ahora: fotoAhora, nombres: nombresAntes } : null
  };
}

// { id: "tipo1/tipo2|PS,Ata,Def,AtE,DfE,Vel|formas" } de todas las especies (lo que guarda js/comun/randomizados.js).
// formas: las suyas (megas, regionales...) que no son iguales que ella, separadas por «;»: "1=tipos=estadísticas=habilidad",
// con el número que tienen en los juegos y, si solo pueden tener una habilidad (las megas), cuál es
const ULTIMA_HABILIDAD_LUCHAS = 307;
function formasParaLuchas(datos) {
  const porEspecie = new Map();
  const oficiales = datos.perfil.formasOficiales || {};
  for (const f of datos.formas) {
    const e = datos.especies[f.id];
    const numero = oficiales[f.id] ? oficiales[f.id][f.forma] : f.forma;
    if (!numero || !f.tipos.length || f.stats.length !== 6) continue;
    const como = (x) => `${x.tipos.join("/")}=${x.stats.join(",")}`;
    if (como(f) === como(e) && f.habilidades.join() === e.habilidades.join()) continue;
    const [una, dos, oculta] = f.habilidades;
    const sola = una && una <= ULTIMA_HABILIDAD_LUCHAS && (!dos || dos === una) && (!oculta || oculta === una);
    if (!porEspecie.has(f.id)) porEspecie.set(f.id, []);
    porEspecie.get(f.id).push(`${numero}=${como(f)}${sola ? `=${una}` : ""}`);
  }
  return porEspecie;
}

export function especiesParaLuchas(datos) {
  const especies = {};
  const ultima = datos.perfil.ultimaEspecie || 1025;
  const formas = datos.formas ? formasParaLuchas(datos) : null;
  for (let id = 1; id <= ultima; id++) {
    const e = datos.especies[id];
    if (!e || !e.tipos || !e.tipos.length || !e.stats || e.stats.length !== 6) continue;
    especies[id] = `${e.tipos.join("/")}|${e.stats.join(",")}${formas ? `|${(formas.get(id) || []).join(";")}` : ""}`;
  }
  return especies;
}

// Solo la lista de evoluciones cambiadas (el texto de cambiosDeEvoluciones), a partir de la ROM ORIGINAL y de
// las opciones de «Facilitar evoluciones complejas / por objeto» y «Bajar niveles». No escribe nada: es para
// los lockes con una ROM randomizada antes de que existiera la lista (botón «Evoluciones» del locke). Esas
// tres opciones no usan el azar (los niveles salen de la fuerza original de cada especie), así que sale lo
// mismo que en la ROM que se randomizó. Las evoluciones AL AZAR no se pueden sacar así.
//   evoluciones: { dificiles, objetos, niveles } -> { juego, evoluciones }
export async function evolucionesFacilitadas(entrada, evoluciones) {
  const rom = entrada.es3DS || entrada.esSwitch ? entrada : esRomGBA(entrada) ? new RomGBA(entrada) : new RomNDS(entrada);
  const M = await cargarMotor(rom);
  const datos = M.leerBW2(rom);
  for (const id of datos.perfil.legendarios || []) LEGENDARIOS.add(id);
  prepararFormas(datos);
  const antes = evolucionesDeAhora(datos);
  const reglas = completarReglas({ evoluciones: { modo: "no", dificiles: Boolean(evoluciones.dificiles), objetos: Boolean(evoluciones.objetos), niveles: Boolean(evoluciones.niveles) } });
  randomizarEvoluciones(datos, reglas);
  evolucionesDeFormas(datos, reglas);
  return { juego: rom.titulo, evoluciones: cambiosDeEvoluciones(datos, antes) };
}

// Lo mismo de una ROM de «Más generaciones» YA randomizada, la que se juega: se compara con las de antes de randomizar, que
// están en datos/evoluciones-mezcla.json ({ clave de claveEvos: [[método, dato, especie, forma]] }: las mismas en todas)
//   -> { juego, evoluciones } o null si la ROM no es de esas
export async function evolucionesDeLaMezcla(entrada) {
  const rom = new RomNDS(entrada);
  const M = await cargarMotor(rom);
  const datos = M.leerBW2(rom);
  if (!datos.perfil.mezcla) return null;
  prepararFormas(datos);
  const respuesta = await fetch("datos/evoluciones-mezcla.json?v=1");
  if (!respuesta.ok) throw new Error("No se han podido cargar las evoluciones de la mezcla.");
  const antes = new Map(Object.entries(await respuesta.json()).map(([clave, filas]) => [
    clave.includes("/") ? clave : Number(clave),
    filas.map(([metodo, dato, especie, forma = 0]) => ({ metodo, dato, especie, especieOriginal: especie, forma }))
  ]));
  return { juego: rom.titulo, evoluciones: cambiosDeEvoluciones(datos, antes) };
}

// Lo que tiene una ROM que YA está randomizada (la que se juega, de fuera del locke): qué enseña cada MT y quién la
// aprende, y los tipos y las estadísticas. Para «Leer las MT de mi mod» (js/versus/leer-mod.js).
// rom: los bytes de un .gba / .nds, o una sesión de 3DS o de Switch ya preparada (prepararRom).
export async function datosDeRom(entrada) {
  const rom = entrada.es3DS || entrada.esSwitch ? entrada : esRomGBA(entrada) ? new RomGBA(entrada) : new RomNDS(entrada);
  const M = await cargarMotor(rom);
  const datos = M.leerBW2(rom);
  return { juego: rom.titulo, mt: tablaMT(datos, M, rom, null), niveles: tablaNiveles(datos.aprende), especies: especiesParaLuchas(datos) };
}

// Qué enseña cada MT en esta ROM y quién puede aprenderla (para la bolsa de la web y el
// analizador del locke: js/comun/randomizados.js). Sin las MO ni los DT.
//   -> { objetos: [nº de objeto de cada MT], ataques: [lo que enseña], compat: base64 } | null
//   compat: por especie (1..última), ceil(MT/8) bytes con un bit por MT, en el orden de «objetos»
export function tablaMT(datos, M, rom, movimientos) {
  if (datos.perfil.sinMT) return null;
  try {
    const lista = movimientos ? movimientos.mt : M.leerMovimientos(rom).mt;
    // (los números de objeto, los de la web: en Boundless no son los mismos)
    const objetos = objetosMT(datos).slice(0, lista.length).map((id) => (datos.perfil.objetoWeb ? datos.perfil.objetoWeb(id) : id));
    if (!objetos.length) return null;
    const { tm, hm } = bitsMT(datos);
    const bitDe = (k) => (k < tm ? k : k + hm); // las MT de después de las MO van detrás de ellas
    const ultima = datos.perfil.ultimaEspecie || 1025;
    const ancho = Math.ceil(objetos.length / 8);
    const bytes = new Uint8Array(ultima * ancho);
    for (let id = 1; id <= ultima; id++) {
      const e = datos.especies[id];
      if (!e || !e.mt) continue;
      for (let k = 0; k < objetos.length; k++) {
        const i = bitDe(k);
        if (e.mt[i >> 3] & (1 << (i & 7))) bytes[(id - 1) * ancho + (k >> 3)] |= 1 << (k & 7);
      }
    }
    let texto = "";
    for (let i = 0; i < bytes.length; i += 0x8000) texto += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    return { objetos, ataques: objetos.map((_, k) => lista[k] || 0), compat: btoa(texto) };
  } catch (error) {
    console.warn("No se ha podido apuntar la tabla de las MT", error);
    return null;
  }
}

// Los ataques que aprende cada especie subiendo de nivel en esta ROM, en base64 (lo lee js/comun/randomizados.js): por
// especie (1, 2, 3...), cuántos son (1 byte) y, de cada uno, el ataque (u16) y el nivel (1 byte).
// aprende: [especie] -> [[ataque, nivel]]. -> null si no hay
export function tablaNiveles(aprende) {
  if (!aprende || !aprende.length) return null;
  const bytes = [];
  for (let id = 1; id < aprende.length; id++) {
    const lista = (aprende[id] || []).slice(0, 255);
    bytes.push(lista.length);
    for (const [ataque, nivel] of lista) bytes.push(ataque & 0xff, (ataque >> 8) & 0xff, Math.max(0, Math.min(255, nivel)));
  }
  let texto = "";
  for (let i = 0; i < bytes.length; i += 0x2000) texto += String.fromCharCode(...bytes.slice(i, i + 0x2000));
  return btoa(texto);
}

export { ULTIMA_ESPECIE, ULTIMO_ATAQUE };

