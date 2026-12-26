// Análisis de un equipo (botón «Analizar» de «Crear equipo»). Sin pantalla: la ventana está
// en ./analizar.js.
//
// No es la última palabra, sino una guía: cada Pokémon saca una nota de 0 a 100 en Ataque,
// Aguante y Velocidad, con el porqué, y el equipo una nota que junta la de sus miembros, la
// cobertura, los puntos débiles y el equilibrio. Todo se mide contra «un Pokémon normalito»
// de su mismo nivel (80 en todas las estadísticas base, IVs al máximo, sin EVs) y con la
// fórmula de la calculadora (../calculadora/danio.js), así que el nivel, la naturaleza, los
// EVs, los IVs, la habilidad y el objeto cuentan igual que allí:
//
//   · Ataque: cuánta vida le quita su mejor ataque a un normalito de cada uno de los 18 tipos.
//   · Aguante: cuánta le quita a él un normalito de cada tipo con un ataque de su tipo de
//     potencia 80 (uno físico y otro especial).
//   · Velocidad: la suya (con el objeto y la habilidad) frente a la del normalito.
//
// El normalito saca 50 en las tres. Las habilidades que no cambian esas cuentas (Impulso,
// Intimidación, Ausente...) suman o restan según la nota que les da Pokémon Showdown
// (datos/habilidades.json, de -1 a 5).
//
// analizarPokemon va por separado de analizarEquipo para poder probar muchos equipos con
// los mismos Pokémon sin repetir las cuentas de cada uno. Con eso, además:
//
//   · buscarEquipos: los mejores equipos de una caja, con los que quieras fijos (./buscar.js)
//   · sugerirMejoras: el objeto o el tipo de ataque que más subiría la nota (./analizar.js)
//
// Con contexto.gen, todo con las reglas de esa generación (../calculadora/generaciones.js): hasta la 5.ª no
// hay ataques de Hada que cubrir ni que aguantar, y en la 3.ª cada tipo es o físico o especial.

import { calcularDanio, velocidad, statEnCombate, textoHabilidad, efectoObjeto, clave } from "../calculadora/danio.js";
import { statsFinales, entrenoDe, NATURALEZAS } from "./entreno.js";
import { TIPOS, tiposDeGen, claseEnTercera, multiplicador } from "../comun/efectividad.js";
import { tiposEs } from "../comun/tipos.js";
import { t, nombre } from "../comun/idioma.js";
import { filaDeEvolucion, requisitoDeEvolucion } from "./evoluciones-juego.js";

// Lo que pesa cada cosa. Está todo aquí para ir afinándolo con equipos de verdad.
export const PESOS = {
  // La nota de cada Pokémon (los tres suman 1)
  ataque: 0.45,
  aguante: 0.35,
  velocidad: 0.2,
  // Puntos por cada punto de nota de Showdown por encima (o por debajo) de 2, «útil»
  habilidad: 2.5,
  // Ataques que valen algo además del daño: subirse estadísticas, curarse, dejar un estado al
  // rival, poner trampas (Trampa Rocas, Púas: dañan a cada Pokémon que saque el rival),
  // barreras (Reflejo, Pantalla de Luz) y frenar al rival (Red Viscosa, Viento Hielo, Viento
  // Afín, Espacio Raro...)
  // (lo que suben sus estadísticas se cuenta además en su Ataque, Aguante y Velocidad: SUBIDAS)
  estado: { sube: 1, cura: 3, altera: 3, trampa: 3, barrera: 3, frena: 2, tope: 10 },
  // Las veces que se cuenta que puede usar un ataque que sube sus estadísticas antes de pegar (la
  // mitad: unas veces le dejan y otras no)
  subida: 0.5,
  // Lo que se resta por cada ataque que no puede usar bien (de estado con un objeto Elección o con
  // Chaleco Asalto) y por cada hueco que sobra (dos del mismo tipo, dos que suben lo mismo...)
  inutil: 3,
  sobra: 2,
  // Lo que suma una Hierba Blanca o una Hierba Única que le sirve
  hierba: 2,

  // La nota del equipo (los cuatro suman 1)
  miembros: 0.55,
  cobertura: 0.2,
  defensa: 0.15,
  equilibrio: 0.1,
  // Lo que se resta de 100 en defensa por cada tipo...
  tresDebiles: 15, // ...al que son débiles 3 o más
  dosSinAguante: 10, // ...al que son débiles 2 y nadie lo aguanta
  sinAguante: 4, // ...que nadie aguanta (sin ser débiles 2)
  // Lo que se resta de 100 en equilibrio
  todosIguales: 30, // todos atacan solo con físicos (o solo con especiales)
  nadieRapido: 30, // nadie es más rápido que un normalito
  nadieAguanta: 20, // nadie aguanta bien los golpes (todos atacantes frágiles)
  nadiePega: 20, // nadie pega fuerte (todos defensivos)
  tipoRepetido: 20 // por cada tipo que comparten 3 o más
};

// Quién cuenta como «aguanta bien» o «pega fuerte» para el equilibrio (su nota de Aguante o de
// Ataque, de 0 a 100: el normalito saca 50)
const DURO = 60;
const PEGADOR = 60;

// Cobertura: frente a un tipo, el mejor ataque del equipo es «fuerte» si quita al menos 1,5
// veces lo que el normalito le quita a otro normalito, y «flojo» si no llega a 0,9 veces
const FUERTE = 1.5;
const FLOJO = 0.9;
// Más rápido que el normalito a partir de un 10 % más
const RAPIDO = 1.1;

// ---------- El normalito ----------

const BASES_NORMALITO = [80, 80, 80, 80, 80, 80];

const normalitos = new Map(); // "nivel|tipos" -> el suyo (se piden miles de veces al buscar mejoras)

function normalito(nivel, tipos) {
  const cual = `${nivel}|${tipos}`;
  if (!normalitos.has(cual)) {
    normalitos.set(cual, { especie: 0, stats: statsFinales({ id: 0, entreno: { nivel } }, BASES_NORMALITO), nivel, tipos });
  }
  return normalitos.get(cual);
}

// Lo que se toma como «normal»: un ataque de su tipo de potencia 80, de un normalito a otro
function ataqueNormal(tipo, clase = "fisico") {
  return { tipo, potencia: 80, clase };
}

const referencias = new Map(); // "generación|nivel" -> % que quita el normalito al normalito

function referencia(nivel, gen) {
  const cual = `${gen}|${nivel}`;
  if (!referencias.has(cual)) {
    const uno = normalito(nivel, ["normal"]);
    referencias.set(cual, porcentaje(calcularDanio(uno, uno, ataqueNormal("normal"), { gen }), uno));
  }
  return referencias.get(cual);
}

function porcentaje({ tiradas }, defensor) {
  const media = tiradas.reduce((suma, d) => suma + d, 0) / tiradas.length;
  return Math.min(100, (media / defensor.stats[0]) * 100);
}

// Lo que hace y lo que recibe cada Pokémon contra los normalitos, apuntado: al buscar mejoras se analiza al mismo
// cientos de veces cambiándole un solo ataque, y casi todas las cuentas son las de antes.
//
// OJO: las claves llevan todo lo que calcularDanio mira del Pokémon (combatienteDe) y del ataque. Si allí se empieza a
// mirar algo más, hay que añadirlo aquí o saldrán las cuentas de otro.
const MAX_APUNTADOS = 2000;
const apuntados = new Map(); // el Pokémon -> { golpes: Map(el ataque -> lo de golpeContraTodos), defensa }

// Con estas, el tipo del rival cuenta por algo más que la eficacia del ataque (le cambian el tipo o dan a los Fantasma)
const CAMBIAN_EFICACIA = ["aerilate", "pixilate", "refrigerate", "galvanize", "normalize", "scrappy"];

function apuntadoDe(yo, gen) {
  const cosa = (c) => (c ? `${c.en}/${c.es}` : "");
  const cual = [gen, yo.especie, yo.nivel, yo.stats, yo.tipos, cosa(yo.objeto), cosa(yo.habilidad)].join("|");
  if (!apuntados.has(cual)) {
    if (apuntados.size >= MAX_APUNTADOS) apuntados.clear();
    apuntados.set(cual, { golpes: new Map(), defensa: null });
  }
  return apuntados.get(cual);
}

// Si la fórmula ha usado su habilidad en esa cuenta (Puño Férreo sin puñetazos, no)
const usaHabilidad = (yo, { extras }) => Boolean(yo.habilidad) && extras.some((e) => e.startsWith(`${nombre(yo.habilidad)} (`));

// Lo que le quita un ataque suyo al normalito de cada tipo:
//   { quita: [% por tipo, en el orden de tiposDeGen], stab, habilidad (si ha contado) }
function golpeContraTodos(yo, { golpes }, datos, gen) {
  const cual = [
    datos.id, datos.tipo, datos.potencia, datos.clase, datos.contacto, datos.punetazo, datos.mordisco, datos.pulso,
    datos.sonido, datos.secundario
  ].join("|");
  if (golpes.has(cual)) return golpes.get(cual);

  const porEficacia = !CAMBIAN_EFICACIA.includes(clave(yo.habilidad && yo.habilidad.en));
  const hechos = new Map(); // a los tipos con la misma eficacia les quita lo mismo: una cuenta para todos
  const golpe = { quita: [], stab: false, habilidad: false };
  for (const tipo of tiposDeGen(gen)) {
    const igual = porEficacia ? multiplicador(datos.tipo, [tipo], gen) : tipo;
    if (!hechos.has(igual)) {
      const rival = normalito(yo.nivel, [tipo]);
      const resultado = calcularDanio(yo, rival, datos, { gen });
      if (resultado.stab) golpe.stab = true;
      if (usaHabilidad(yo, resultado)) golpe.habilidad = true;
      hechos.set(igual, porcentaje(resultado, rival));
    }
    golpe.quita.push(hechos.get(igual));
  }
  golpes.set(cual, golpe);
  return golpe;
}

// Lo que le quitan a él un físico y un especial de cada tipo:
//   { recibido (la suma de lo de cada tipo), efectividad: { tipo: lo que le hace }, habilidad (si ha contado) }
function defensaContraTodos(yo, apuntado, gen) {
  if (apuntado.defensa) return apuntado.defensa;

  // Con una habilidad que cuenta (Sebo, Levitación...) o una baya, cada tipo es distinto
  const efecto = efectoObjeto(yo.objeto, yo.especie, gen);
  const porEficacia = !textoHabilidad(yo.habilidad, gen) && !(efecto && efecto.baya);
  const hechos = new Map();
  const defensa = { recibido: 0, efectividad: {}, habilidad: false };
  for (const tipo of tiposDeGen(gen)) {
    const clases = gen === 3 ? [claseEnTercera(tipo)] : ["fisico", "especial"];
    for (const clase of clases) {
      const igual = `${clase}|${porEficacia ? multiplicador(tipo, yo.tipos, gen) : tipo}`;
      if (!hechos.has(igual)) {
        const resultado = calcularDanio(normalito(yo.nivel, [tipo]), yo, ataqueNormal(tipo, clase), { gen });
        if (usaHabilidad(yo, resultado)) defensa.habilidad = true;
        hechos.set(igual, { quita: porcentaje(resultado, yo), efectividad: resultado.efectividad });
      }
      const { quita, efectividad } = hechos.get(igual);
      defensa.recibido += quita / clases.length;
      defensa.efectividad[tipo] = efectividad;
    }
  }
  apuntado.defensa = defensa;
  return defensa;
}

// De «cuántas veces lo del normalito» a una nota: 1 vez = 50, el doble = 85, la mitad = 15
function puntuar(veces) {
  if (!(veces > 0)) return 0;
  return limitar(50 + 35 * Math.log2(veces));
}

function limitar(nota) {
  return Math.max(0, Math.min(100, nota));
}

// Cómo suena una nota
export function palabraNota(nota) {
  if (nota < 35) return t("analisis|Flojo");
  if (nota < 50) return t("analisis|Justo");
  if (nota < 65) return t("analisis|Bueno");
  if (nota < 80) return t("analisis|Muy bueno");
  return t("analisis|Excelente");
}

// ---------- Habilidades, objetos y ataques que la fórmula no ve ----------

// Habilidades que lastran: lo que se queda de su ataque y su velocidad
const LASTRAN = {
  truant: { ataque: 0.5, texto: "Solo ataca un turno de cada dos" },
  slowstart: { ataque: 0.6, velocidad: 0.6, texto: "Ataque y Velocidad a la mitad los primeros turnos" },
  defeatist: { ataque: 0.8, texto: "Con la mitad de PS o menos, ataca con la mitad de fuerza" }
};

// Objetos que la fórmula no ve pero ayudan: los puntos que suman (tipo: solo en los de ese tipo)
const UTILES = {
  leftovers: { puntos: 4, texto: "Recupera PS cada turno" },
  blacksludge: { puntos: 4, texto: "Recupera PS cada turno", tipo: "poison" },
  sitrusberry: { puntos: 2, texto: "Se cura al quedarse con la mitad de PS" },
  oranberry: { puntos: 1, texto: "Se cura un poco al quedarse con la mitad de PS" },
  lumberry: { puntos: 2, texto: "Se quita un problema de estado" },
  focussash: { puntos: 2, texto: "Con todos los PS, aguanta con 1 un golpe que lo tumbaría" },
  rockyhelmet: { puntos: 1, texto: "Daña al que le golpea con contacto" },
  shellbell: { puntos: 1, texto: "Recupera PS al hacer daño" },
  quickclaw: { puntos: 1, texto: "A veces ataca el primero" },
  kingsrock: { puntos: 1, texto: "A veces hace retroceder al rival" },
  razorfang: { puntos: 1, texto: "A veces hace retroceder al rival" },
  scopelens: { puntos: 1, texto: "Más golpes críticos" },
  razorclaw: { puntos: 1, texto: "Más golpes críticos" },
  brightpowder: { puntos: 1, texto: "Al rival le cuesta más acertarle" },
  laxincense: { puntos: 1, texto: "Al rival le cuesta más acertarle" }
};

// Los objetos Elección: le dejan atascado en el primer ataque que use
const ELECCION = ["choiceband", "choicespecs", "choicescarf"];
// Con un objeto Elección, los de estado que sí sirven: le pasa el objeto al rival y lo deja atascado
const TRUCO = ["trick", "switcheroo"];
// Los que cambian de Pokémon al atacar: con un objeto Elección, la forma de no quedarse atascado
const PIVOTES = ["uturn", "voltswitch", "flipturn"];
// Los de prioridad: dos del mismo tipo no sobran si uno de ellos es de estos
const PRIORIDAD = [
  "quickattack", "aquajet", "machpunch", "bulletpunch", "iceshard", "shadowsneak", "suckerpunch", "extremespeed",
  "vacuumwave", "accelerock", "jetpunch", "grassyglide", "firstimpression", "watershuriken", "thunderclap", "feint"
];

// Objetos que suele haber en una partida, para sugerir sin saber qué hay en la mochila (en
// inglés, como los guarda la web)
export const OBJETOS_HABITUALES = [
  "Leftovers", "Choice Band", "Choice Specs", "Choice Scarf", "Life Orb", "Expert Belt", "Assault Vest",
  "Eviolite", "Focus Sash", "Sitrus Berry", "Lum Berry", "Muscle Band", "Wise Glasses", "Black Sludge",
  "Charcoal", "Mystic Water", "Magnet", "Miracle Seed", "Never-Melt Ice", "Black Belt", "Poison Barb",
  "Soft Sand", "Sharp Beak", "Twisted Spoon", "Silver Powder", "Hard Stone", "Spell Tag", "Dragon Fang",
  "Black Glasses", "Metal Coat", "Silk Scarf", "Fairy Feather"
];
// La generación en la que salieron los que no estaban ya en la 3.ª
export const OBJETOS_DESDE = {
  "Choice Specs": 4, "Choice Scarf": 4, "Life Orb": 4, "Expert Belt": 4, "Focus Sash": 4, "Muscle Band": 4, "Wise Glasses": 4,
  "Black Sludge": 4, "Eviolite": 5, "Assault Vest": 6, "Fairy Feather": 9
};

// Ataques de estado que cuentan. sube: los ataques a los que ayuda («ambos»: todos)
const ESTADO = {
  swordsdance: { sube: "fisico" }, dragondance: { sube: "fisico" }, bulkup: { sube: "fisico" },
  coil: { sube: "fisico" }, honeclaws: { sube: "fisico" }, shiftgear: { sube: "fisico" },
  bellydrum: { sube: "fisico" }, victorydance: { sube: "fisico" }, tidyup: { sube: "fisico" },
  nastyplot: { sube: "especial" }, calmmind: { sube: "especial" }, quiverdance: { sube: "especial" },
  tailglow: { sube: "especial" }, geomancy: { sube: "especial" }, takeheart: { sube: "especial" },
  shellsmash: { sube: "ambos" }, growth: { sube: "ambos" }, workup: { sube: "ambos" },
  agility: { sube: "ambos" }, rockpolish: { sube: "ambos" }, autotomize: { sube: "ambos" },
  curse: { sube: "fisico" }, irondefense: { sube: "defensa" }, acidarmor: { sube: "defensa" }, barrier: { sube: "defensa" },
  cottonguard: { sube: "defensa" }, amnesia: { sube: "defensa" }, cosmicpower: { sube: "defensa" }, defendorder: { sube: "defensa" },
  recover: { cura: true }, roost: { cura: true }, softboiled: { cura: true }, milkdrink: { cura: true },
  slackoff: { cura: true }, synthesis: { cura: true }, moonlight: { cura: true }, morningsun: { cura: true },
  shoreup: { cura: true }, healorder: { cura: true }, wish: { cura: true }, strengthsap: { cura: true },
  rest: { cura: true }, junglehealing: { cura: true }, lunarblessing: { cura: true },
  willowisp: { altera: true }, thunderwave: { altera: true }, toxic: { altera: true }, spore: { altera: true },
  sleeppowder: { altera: true }, hypnosis: { altera: true }, lovelykiss: { altera: true }, yawn: { altera: true },
  glare: { altera: true }, stunspore: { altera: true }, darkvoid: { altera: true }, sing: { altera: true },
  stealthrock: { trampa: true }, spikes: { trampa: true }, toxicspikes: { trampa: true }, stickyweb: { frena: true },
  reflect: { barrera: true }, lightscreen: { barrera: true }, auroraveil: { barrera: true },
  tailwind: { frena: true }, trickroom: { frena: true }, scaryface: { frena: true }, cottonspore: { frena: true },
  stringshot: { frena: true }
};

// Lo que sube cada uno de los de «sube», en niveles (+1 = ×1,5, +2 = ×2, -1 = ×⅔): atq, esp, def,
// defEsp y vel. prob: las veces que se cuenta que puede usarlo, si no es PESOS.subida (Tambor le deja
// con media vida; Geocontrol carga un turno)
const SUBIDAS = {
  swordsdance: { atq: 2 }, dragondance: { atq: 1, vel: 1 }, bulkup: { atq: 1, def: 1 }, coil: { atq: 1, def: 1 },
  honeclaws: { atq: 1 }, shiftgear: { atq: 1, vel: 2 }, bellydrum: { atq: 6, prob: 0.3 }, victorydance: { atq: 1, def: 1, vel: 1 },
  tidyup: { atq: 1, vel: 1 }, curse: { atq: 1, def: 1, vel: -1 },
  nastyplot: { esp: 2 }, calmmind: { esp: 1, defEsp: 1 }, quiverdance: { esp: 1, defEsp: 1, vel: 1 }, tailglow: { esp: 3 },
  geomancy: { esp: 2, defEsp: 2, vel: 2, prob: 0.25 }, takeheart: { esp: 1, defEsp: 1 },
  shellsmash: { atq: 2, esp: 2, vel: 2, def: -1, defEsp: -1 }, growth: { atq: 1, esp: 1 }, workup: { atq: 1, esp: 1 },
  agility: { vel: 2 }, rockpolish: { vel: 2 }, autotomize: { vel: 2 },
  irondefense: { def: 2 }, acidarmor: { def: 2 }, barrier: { def: 2 }, cottonguard: { def: 3 }, amnesia: { defEsp: 2 },
  cosmicpower: { def: 1, defEsp: 1 }, defendorder: { def: 1, defEsp: 1 }
};

// Cuánto multiplica una estadística subirla n niveles
const porNiveles = (n) => (n >= 0 ? (2 + n) / 2 : 2 / (2 - n));

// Lo que gana cada estadística con el mejor de sus ataques que la suben, ya contando las veces
// que puede usarlo (0,25: un 25 % más). ko: su objeto (Hierba Blanca: no le bajan; Hierba Única:
// Geocontrol sin cargar; Baya Zidra: Tambor con menos riesgo); simple: con Simple, el doble
function subidasDe(suben, { ko, simple }) {
  const gana = { atq: 0, esp: 0, def: 0, defEsp: 0, vel: 0 };
  const visto = new Set();
  for (const e of suben) {
    const k = clave(e.ataque.en);
    const sube = SUBIDAS[k];
    if (!sube) continue;
    let prob = sube.prob || PESOS.subida;
    if (k === "geomancy" && ko === "powerherb") prob = PESOS.subida;
    if (k === "bellydrum" && ko === "sitrusberry") prob = 0.4;
    for (const stat of Object.keys(gana)) {
      if (!(stat in sube)) continue;
      let n = sube[stat];
      if (n < 0 && ko === "whiteherb") n = 0;
      if (simple) n *= 2;
      const valor = (porNiveles(Math.max(-6, Math.min(6, n))) - 1) * prob;
      if (!visto.has(stat) || valor > gana[stat]) gana[stat] = valor;
      visto.add(stat);
    }
  }
  return gana;
}

// Con esto o más de Aguante (veces lo del normalito), la Banda Focus casi nunca hace falta
const AGUANTA_SIN_BANDA = 1.3;
// Las habilidades con las que Descanso no le deja dormido sin hacer nada
const DESCANSO_SIN_PEGA = ["shedskin", "earlybird", "naturalcure", "comatose", "hydration"];

// Lo que se mira al montar un Pokémon en el competitivo (además de lo de los objetos Elección y el
// Chaleco Asalto, que va con los objetos): huecos que sobran (dos del mismo tipo, dos que suben lo
// mismo, dos que curan), ataques que suben algo con lo que no pega y parejas que se necesitan
// (Tambor y Baya Zidra, Descanso y Sonámbulo, Acróbata sin objeto, Imagen con Agallas...).
// apuntar(texto, bien) y restar(puntos): los de analizarPokemon
function normasDeBuild({ poke, ko, k, danio, estado, suben, curan, clase, supuestos, objeto, apuntar, restar }) {
  const suyos = (poke.ataques || []).filter(Boolean);
  const suyo = (c) => suyos.find((a) => clave(a.en) === c);
  const deEstados = (lista) => lista.map((e) => nombre(e.ataque)).join(", ");

  // Los que suben una estadística con la que no pega
  if (!supuestos && danio.length) {
    for (const e of estado) {
      if (!e.sube || suben.includes(e)) continue;
      if (e.sube === "fisico") apuntar(t("{ataque} sube el Ataque, pero no tiene ataques físicos: no le sirve", { ataque: nombre(e.ataque) }), false);
      else if (e.sube === "especial") apuntar(t("{ataque} sube el At. Esp., pero no tiene ataques especiales: no le sirve", { ataque: nombre(e.ataque) }), false);
    }
  }

  // Dos que suben lo mismo: con uno basta
  const dichos = new Set();
  for (const stat of ["atq", "esp"]) {
    const iguales = suben.filter((e) => (SUBIDAS[clave(e.ataque.en)] || {})[stat] > 0);
    const firma = iguales.map((e) => clave(e.ataque.en)).sort().join(",");
    if (iguales.length < 2 || dichos.has(firma)) continue;
    dichos.add(firma);
    restar(PESOS.sobra * (iguales.length - 1));
    apuntar(t("{ataques} suben lo mismo: con uno basta (el otro hueco, mejor para un ataque)", { ataques: deEstados(iguales) }), false);
  }
  // Dos que curan
  if (curan.length >= 2) {
    restar(PESOS.sobra * (curan.length - 1));
    apuntar(t("{ataques} curan los dos: con uno basta", { ataques: deEstados(curan) }), false);
  }
  // Dos del mismo tipo y la misma clase (los de prioridad y los que cambian de Pokémon, aparte):
  // contra lo que resiste ese tipo, los dos fallan
  const grupos = new Map();
  for (const g of danio) {
    const c = clave(g.ataque && g.ataque.en);
    if (!g.ataque || !g.factor || PRIORIDAD.includes(c) || PIVOTES.includes(c) || g.frena) continue;
    const id = `${g.datos.tipo}|${g.datos.clase}`;
    if (!grupos.has(id)) grupos.set(id, []);
    grupos.get(id).push(g);
  }
  for (const grupo of grupos.values()) {
    if (grupo.length < 2) continue;
    restar(PESOS.sobra * (grupo.length - 1));
    apuntar(t("{ataques} son del mismo tipo: sobra uno (otro de un tipo distinto cubriría más)", { ataques: grupo.map((g) => g.nombre).join(", ") }), false);
  }

  // La naturaleza: que no suba la estadística con la que no ataca ni baje con la que sí
  const nat = poke.entreno && poke.entreno.naturaleza && NATURALEZAS.find((n) => n.id === poke.entreno.naturaleza);
  if (nat && nat.sube && !supuestos && (clase === "fisico" || clase === "especial")) {
    const usa = clase === "fisico" ? 1 : 3;
    const otra = clase === "fisico" ? 3 : 1;
    const datos = { naturaleza: nombre(nat), stat: t(clase === "fisico" ? "stat|Ataque" : "stat|At. Esp.") };
    if (nat.baja === usa) apuntar(t("Su naturaleza ({naturaleza}) le baja el {stat}, con el que ataca: mejor una que baje lo que no usa", datos), false);
    else if (nat.sube === otra) apuntar(t("Su naturaleza ({naturaleza}) sube lo que no usa: mejor una que suba el {stat} o la Velocidad", datos), false);
  }

  // Parejas que se necesitan
  const tambor = suyo("bellydrum");
  if (tambor) {
    if (ko === "sitrusberry") apuntar(t("{ataque} con {objeto}: recupera vida justo después de usarlo", { ataque: nombre(tambor), objeto: nombre(objeto) }), true);
    else apuntar(t("{ataque} le deja con la mitad de vida: va mejor con Baya Zidra", { ataque: nombre(tambor) }), false);
  }
  const descanso = suyo("rest");
  const sonambulo = suyo("sleeptalk");
  if (descanso && !DESCANSO_SIN_PEGA.includes(k)) {
    if (ko === "chestoberry" || sonambulo) {
      apuntar(t("{ataque} con {con}: no se queda dormido sin hacer nada", { ataque: nombre(descanso), con: nombre(ko === "chestoberry" ? objeto : sonambulo) }), true);
    } else {
      apuntar(t("{ataque} le deja dormido dos turnos: va mejor con Baya Atania o con Sonámbulo", { ataque: nombre(descanso) }), false);
    }
  }
  if (sonambulo && !descanso && k !== "comatose") {
    restar(PESOS.sobra);
    apuntar(t("{ataque} solo sirve dormido: va con Descanso", { ataque: nombre(sonambulo) }), false);
  }
  const acrobata = suyo("acrobatics");
  if (acrobata && ko && !esBaya(objeto) && !BAYAS_O_GASTABLES.includes(ko) && !/gem$/.test(ko)) {
    apuntar(t("{ataque} pega el doble sin objeto (o con uno que se gaste, como una baya)", { ataque: nombre(acrobata) }), null);
  }
  const imagen = suyo("facade");
  if (imagen && ORBES.includes(ko)) apuntar(t("{ataque} con {objeto}: pega el doble (quemado o envenenado)", { ataque: nombre(imagen), objeto: nombre(objeto) }), true);
}

// Ataques que hacen daño y además bajan la Velocidad del rival
const FRENAN = ["icywind", "electroweb", "bulldoze", "rocktomb", "mudshot", "lowsweep", "glaciate", "drumbeating", "pounce"];

// Ataques que solo funcionan con un Pokémon (desde: la generación desde la que es así; sin
// ella, siempre). Con otro, fallan.
const SOLO_DE = {
  darkvoid: { especie: 491, quien: "Darkrai", desde: 7 },
  aurawheel: { especie: 877, quien: "Morpeko" },
  hyperspacefury: { especie: 720, quien: "Hoopa" }
};

// Los que bajan sus propias estadísticas (la Hierba Blanca se las devuelve una vez) y los que
// cargan un turno (la Hierba Única se lo ahorra una vez)
const BAJAN_LAS_SUYAS = [
  "shellsmash", "closecombat", "superpower", "overheat", "dracometeor", "leafstorm", "psychoboost", "fleurcannon",
  "hammerarm", "icehammer", "vcreate", "makeitrain", "spinout", "armorcannon", "clangingscales", "dragonascent",
  "headlongrush", "hyperspacefury"
];
const CARGAN = [
  "solarbeam", "solarblade", "skyattack", "skullbash", "razorwind", "freezeshock", "iceburn", "meteorbeam",
  "electroshot", "geomancy", "fly", "dig", "dive", "bounce", "phantomforce", "shadowforce"
];
// Con la Hierba Única, lo que se queda de los que cargan: la primera vez salen sin esperar
const CARGA_CON_HIERBA = 0.75;

// Ataques con pega: lo que se queda de su daño y por qué
const CON_PEGA = {
  explosion: [0, "{ataque} lo debilita: en un Nuzlocke, lo pierdes"],
  selfdestruct: [0, "{ataque} lo debilita: en un Nuzlocke, lo pierdes"],
  mistyexplosion: [0, "{ataque} lo debilita: en un Nuzlocke, lo pierdes"],
  finalgambit: [0, "{ataque} lo debilita: en un Nuzlocke, lo pierdes"],
  hyperbeam: [0.5, "{ataque} le obliga a descansar un turno"],
  gigaimpact: [0.5, "{ataque} le obliga a descansar un turno"],
  blastburn: [0.5, "{ataque} le obliga a descansar un turno"],
  frenzyplant: [0.5, "{ataque} le obliga a descansar un turno"],
  hydrocannon: [0.5, "{ataque} le obliga a descansar un turno"],
  rockwrecker: [0.5, "{ataque} le obliga a descansar un turno"],
  roaroftime: [0.5, "{ataque} le obliga a descansar un turno"],
  prismaticlaser: [0.5, "{ataque} le obliga a descansar un turno"],
  eternabeam: [0.5, "{ataque} le obliga a descansar un turno"],
  meteorassault: [0.5, "{ataque} le obliga a descansar un turno"],
  solarbeam: [0.5, "{ataque} tarda un turno en cargar"],
  solarblade: [0.5, "{ataque} tarda un turno en cargar"],
  skyattack: [0.5, "{ataque} tarda un turno en cargar"],
  skullbash: [0.5, "{ataque} tarda un turno en cargar"],
  razorwind: [0.5, "{ataque} tarda un turno en cargar"],
  freezeshock: [0.5, "{ataque} tarda un turno en cargar"],
  iceburn: [0.5, "{ataque} tarda un turno en cargar"],
  focuspunch: [0.5, "{ataque} falla si le golpean antes"],
  dreameater: [0.2, "{ataque} solo funciona si el rival está dormido"],
  fakeout: [0.3, "{ataque} solo funciona el primer turno"],
  firstimpression: [0.3, "{ataque} solo funciona el primer turno"]
};

// Ataques de varios golpes: cuántos da de media (con Encadenado, siempre los 5)
const VARIOS_GOLPES = {
  doublekick: 2, bonemerang: 2, dualchop: 2, doublehit: 2, dualwingbeat: 2, geargrind: 2, twineedle: 2,
  doubleironbash: 2, dragondarts: 2, twinbeam: 2, tachyoncutter: 2, surgingstrikes: 3, tripledive: 3
};
const DE_DOS_A_CINCO = [
  "bulletseed", "rockblast", "iciclespear", "pinmissile", "armthrust", "furyattack", "furyswipes", "cometpunch",
  "doubleslap", "spikecannon", "barrage", "tailslap", "watershuriken", "scaleshot", "bonerush"
];

// ---------- El clima ----------

// Las habilidades que ponen un clima al salir y los ataques que lo ponen
const PONEN_CLIMA = {
  drought: "sol", desolateland: "sol", orichalcumpulse: "sol",
  drizzle: "lluvia", primordialsea: "lluvia", sandstream: "arena", snowwarning: "nieve"
};
const ATAQUES_DE_CLIMA = { sunnyday: "sol", raindance: "lluvia", sandstorm: "arena", hail: "nieve", snowscape: "nieve" };
// Las que solo sirven con un clima (puntos: lo que suman, en el equipo, si alguien lo pone)
const USAN_CLIMA = {
  swiftswim: { clima: "lluvia", puntos: 6 }, chlorophyll: { clima: "sol", puntos: 6 },
  sandrush: { clima: "arena", puntos: 6 }, slushrush: { clima: "nieve", puntos: 6 },
  solarpower: { clima: "sol", puntos: 4 }, protosynthesis: { clima: "sol", puntos: 3 },
  sandforce: { clima: "arena", puntos: 3 }, flowergift: { clima: "sol", puntos: 2 },
  raindish: { clima: "lluvia", puntos: 2 }, hydration: { clima: "lluvia", puntos: 2 },
  icebody: { clima: "nieve", puntos: 2 }, snowcloak: { clima: "nieve", puntos: 2 },
  sandveil: { clima: "arena", puntos: 2 }, leafguard: { clima: "sol", puntos: 1 }
};
const NOMBRES_CLIMA = { sol: "clima|sol", lluvia: "clima|lluvia", arena: "clima|arena", nieve: "clima|granizo o nieve" };
// Los que no fallan con lluvia (o con nieve, Ventisca)
const NO_FALLAN = { lluvia: ["thunder", "hurricane", "bleakwindstorm", "wildboltstorm", "sandsearstorm"], nieve: ["blizzard"] };
const CURAN_CON_SOL = ["synthesis", "morningsun", "moonlight"];
const SIN_DANIO_ARENA = ["rock", "ground", "steel"];

// Con su clima, lo que le sirve (razones) y lo que le perjudica (contra: un texto o "")
//   gen: la del juego (null si no se sabe)
function suClima(clima, { tipos, danio, claves, gen }) {
  const razones = [];
  let contra = "";
  const conTipo = (tipo) => danio.some((g) => g.datos.tipo === tipo && g.factor > 0);
  const suyos = (lista) => (lista || []).filter((k) => claves.has(k));
  const conNombre = (k) => nombre(danio.find((g) => clave(g.ataque && g.ataque.en) === k)?.ataque || { es: k, en: k });
  if (claves.has("weatherball")) razones.push(t("Meteorobola cambia de tipo y dobla su potencia"));
  if (clima === "sol") {
    if (conTipo("fire")) razones.push(t("sus ataques de Fuego hacen ×1,5"));
    for (const k of suyos(["solarbeam", "solarblade"])) razones.push(t("{ataque} sale sin cargar", { ataque: conNombre(k) }));
    if (suyos(CURAN_CON_SOL).length) razones.push(t("se cura más"));
    if (claves.has("growth")) razones.push(t("Desarrollo sube el doble"));
    if (conTipo("water")) contra = t("sus ataques de Agua hacen la mitad");
  } else if (clima === "lluvia") {
    if (conTipo("water")) razones.push(t("sus ataques de Agua hacen ×1,5"));
    for (const k of suyos(NO_FALLAN.lluvia)) razones.push(t("{ataque} no falla", { ataque: conNombre(k) }));
    if (conTipo("fire")) contra = t("sus ataques de Fuego hacen la mitad");
  } else if (clima === "arena") {
    if (tipos.some((tipo) => SIN_DANIO_ARENA.includes(tipo))) razones.push(t("la arena daña al rival y a él no"));
    if (tipos.includes("rock") && !(gen && gen < 4)) razones.push(t("Def. Esp. ×1,5 por ser de tipo Roca"));
    if (claves.has("shoreup")) razones.push(t("se cura más"));
    if (!razones.length) contra = t("la arena le quita PS cada turno");
  } else if (clima === "nieve") {
    // Hasta la 8.ª generación es granizo (daña a los que no son de tipo Hielo); desde la 9.ª,
    // nieve (no daña, y los de tipo Hielo tienen Defensa ×1,5)
    const granizo = !gen || gen <= 8;
    if (tipos.includes("ice")) razones.push(gen >= 9 ? t("Defensa ×1,5 por ser de tipo Hielo") : t("el granizo daña al rival y a él no"));
    for (const k of suyos(NO_FALLAN.nieve)) razones.push(t("{ataque} no falla", { ataque: conNombre(k) }));
    if (claves.has("auroraveil") && !(gen && gen < 7)) razones.push(t("puede usar Velo Aurora"));
    if (!razones.length && granizo) contra = gen ? t("el granizo le quita PS cada turno") : t("el granizo le quita PS cada turno (hasta la 8.ª generación)");
  }
  return { razones, contra };
}

// ---------- Habilidades que solo sirven con algo ----------

const RETROCESO = [
  "doubleedge", "bravebird", "flareblitz", "woodhammer", "headsmash", "wildcharge", "volttackle", "takedown",
  "submission", "headcharge", "wavecrash", "lightofruin", "struggle"
];
const BAYAS_O_GASTABLES = ["whiteherb", "powerherb", "mentalherb", "focussash", "airballoon", "electricseed", "grassyseed", "mistyseed", "psychicseed"];
const esBaya = (objeto) => /berry$/i.test((objeto && objeto.en) || "");
const ORBES = ["flameorb", "toxicorb"];

// cumple({ claves (sus ataques), ko (su objeto), danio, deEstado (cuántos de estado), poke }): si le sirve; texto: si no
const NECESITAN = {
  rockhead: { cumple: (c) => RETROCESO.some((k) => c.claves.has(k)), texto: "solo sirve con ataques que le dañan a él (Doble Filo, Pájaro Osado...)" },
  reckless: { cumple: (c) => [...RETROCESO, "highjumpkick", "jumpkick", "axekick", "supercellslam"].some((k) => c.claves.has(k)), texto: "solo sirve con ataques que le dañan a él (Doble Filo, Patada Salto Alta...)" },
  skilllink: { cumple: (c) => [...DE_DOS_A_CINCO, "tripleaxel", "triplekick", "populationbomb"].some((k) => c.claves.has(k)), texto: "solo sirve con ataques de varios golpes (Semilladora, Pedrada...)" },
  prankster: { cumple: (c) => c.deEstado > 0, texto: "solo sirve con ataques de estado" },
  unburden: { cumple: (c) => esBaya(c.poke.objeto) || /gem$/i.test((c.poke.objeto && c.poke.objeto.en) || "") || BAYAS_O_GASTABLES.includes(c.ko), texto: "solo sirve si gasta su objeto (una baya, una hierba...)" },
  poisonheal: { cumple: (c) => c.ko === "toxicorb", texto: "solo sirve envenenado: con Toxisfera" },
  guts: { cumple: (c) => ORBES.includes(c.ko), texto: "solo sirve con un problema de estado: con Llamasfera o Toxisfera" },
  quickfeet: { cumple: (c) => ORBES.includes(c.ko), texto: "solo sirve con un problema de estado: con Llamasfera o Toxisfera" },
  marvelscale: { cumple: (c) => ORBES.includes(c.ko), texto: "solo sirve con un problema de estado: con Llamasfera o Toxisfera" },
  flareboost: { cumple: (c) => c.ko === "flameorb", texto: "solo sirve quemado: con Llamasfera" },
  toxicboost: { cumple: (c) => c.ko === "toxicorb", texto: "solo sirve envenenado: con Toxisfera" },
  harvest: { cumple: (c) => esBaya(c.poke.objeto), texto: "solo sirve si lleva una baya" },
  gluttony: { cumple: (c) => esBaya(c.poke.objeto), texto: "solo sirve si lleva una baya" },
  ripen: { cumple: (c) => esBaya(c.poke.objeto), texto: "solo sirve si lleva una baya" },
  cheekpouch: { cumple: (c) => esBaya(c.poke.objeto), texto: "solo sirve si lleva una baya" },
  blaze: { cumple: (c) => c.danio.some((g) => g.datos.tipo === "fire"), texto: "solo sirve con ataques de tipo Fuego" },
  overgrow: { cumple: (c) => c.danio.some((g) => g.datos.tipo === "grass"), texto: "solo sirve con ataques de tipo Planta" },
  torrent: { cumple: (c) => c.danio.some((g) => g.datos.tipo === "water"), texto: "solo sirve con ataques de tipo Agua" },
  swarm: { cumple: (c) => c.danio.some((g) => g.datos.tipo === "bug"), texto: "solo sirve con ataques de tipo Bicho" }
};
// De las que tiene en cuenta la fórmula, las que sirven aunque contra el normalito no se vean
const SIEMPRE_SIRVEN = ["moldbreaker", "teravolt", "turboblaze", "sniper", "rivalry"];

// Potencia que se le supone a los de potencia variable (Patada Baja, Movimiento Sísmico...)
const POTENCIA_VARIABLE = 60;

const CLASES = { Físico: "fisico", Especial: "especial" };

// Los de potencia variable no están en datos/ataques.json y los de la caja de la partida llegan
// sin tipo ni categoría: aquí, para que no pasen por ataques de estado. Fuera los que devuelven
// el golpe (Contraataque, Manto Espejo...) y los fulminantes (Guillotina, Fisura...).
const VARIABLES = {
  gyroball: ["steel", "fisico"], electroball: ["electric", "especial"], lowkick: ["fighting", "fisico"],
  grassknot: ["grass", "especial"], heavyslam: ["steel", "fisico"], heatcrash: ["fire", "fisico"],
  seismictoss: ["fighting", "fisico"], nightshade: ["ghost", "especial"], return: ["normal", "fisico"],
  frustration: ["normal", "fisico"], flail: ["normal", "fisico"], reversal: ["fighting", "fisico"],
  crushgrip: ["normal", "fisico"], wringout: ["normal", "especial"], punishment: ["dark", "fisico"],
  magnitude: ["ground", "fisico"], present: ["normal", "fisico"], naturalgift: ["normal", "fisico"],
  fling: ["dark", "fisico"], trumpcard: ["normal", "especial"], beatup: ["dark", "fisico"],
  psywave: ["psychic", "especial"], superfang: ["normal", "fisico"], naturesmadness: ["fairy", "especial"],
  spitup: ["normal", "especial"], dragonrage: ["dragon", "especial"], sonicboom: ["normal", "especial"],
  hardpress: ["steel", "fisico"]
};

// Giro Bola y Bola Voltio dependen de su velocidad frente a la del rival (aquí, el normalito)
function potenciaPorVelocidad(k, yo) {
  const suya = velocidad(yo);
  const rival = velocidad(normalito(yo.nivel, []));
  if (k === "gyroball") return Math.min(150, Math.floor((25 * rival) / suya) + 1);
  const veces = suya / rival;
  return veces >= 4 ? 150 : veces >= 3 ? 120 : veces >= 2 ? 80 : veces >= 1 ? 60 : 40;
}

function puedeEvolucionar(especie, familias) {
  return Object.values(familias).includes(especie);
}

// El Pokémon como lo quiere la fórmula. El Mineral Evolutivo en uno que ya no evoluciona no
// hace nada: fuera.
function combatienteDe(poke, familias) {
  const evolucionaCon = poke.objeto && clave(poke.objeto.en) === "eviolite";
  const objeto = evolucionaCon && !puedeEvolucionar(poke.id, familias) ? null : poke.objeto;
  return {
    especie: poke.id,
    stats: statsFinales(poke),
    nivel: entrenoDe(poke).nivel,
    tipos: poke.tipos || [],
    objeto,
    habilidad: poke.habilidad,
    genero: ""
  };
}

// Sus ataques, repartidos: los que hacen daño, con lo que necesita la fórmula
// ({ nombre, datos, golpes, factor, pega }), y los de estado que cuentan
// fallan: [{ ataque, solo, seguro }] los de SOLO_DE que en él no funcionan (seguro: false si
// puede que sí, sin saber la generación). gen: la del juego (null si no se sabe).
function repartirAtaques(poke, ataques, yo, gen) {
  const danio = [];
  const estado = [];
  const fallan = [];
  const encadenado = clave(poke.habilidad && poke.habilidad.en) === "skilllink";
  const conHierbaUnica = clave(poke.objeto && poke.objeto.en) === "powerherb";

  for (const a of poke.ataques || []) {
    if (!a) continue;
    const k = clave(a.en);
    // Los de potencia fija, de datos/ataques.json; los demás, con su categoría (los supuestos
    // de sugerirMejoras traen su potencia)
    const solo = SOLO_DE[k];
    let falla = false;
    if (solo && poke.id !== solo.especie && !(solo.desde && gen && gen < solo.desde)) {
      const seguro = !solo.desde || Boolean(gen);
      fallan.push({ ataque: a, solo, seguro });
      falla = seguro;
    }
    let datos = ataques.get(a.id);
    if (!datos && VARIABLES[k]) {
      const [tipo, clase] = VARIABLES[k];
      const potencia = k === "gyroball" || k === "electroball" ? potenciaPorVelocidad(k, yo) : POTENCIA_VARIABLE;
      datos = { tipo, potencia, clase };
    }
    if (!datos && CLASES[a.categoria]) datos = { tipo: a.tipo, potencia: a.potencia || POTENCIA_VARIABLE, clase: CLASES[a.categoria] };
    // Acróbata pega el doble sin objeto (o con uno que se gasta); Imagen, el doble con un problema de
    // estado (con Llamasfera o Toxisfera)
    const ko = clave(poke.objeto && poke.objeto.en);
    if (datos && k === "acrobatics" && (!ko || esBaya(poke.objeto) || BAYAS_O_GASTABLES.includes(ko) || /gem$/.test(ko))) datos = { ...datos, potencia: datos.potencia * 2 };
    if (datos && k === "facade" && ORBES.includes(ko)) datos = { ...datos, potencia: datos.potencia * 2 };
    if (!datos) {
      if (ESTADO[k] && !falla) estado.push({ ataque: a, ...ESTADO[k] });
      continue;
    }
    const golpes = DE_DOS_A_CINCO.includes(k) ? (encadenado ? 5 : 3.1) : VARIOS_GOLPES[k] || 1;
    // La precisión, de datos/ataques.json (así sale igual en «Crear equipo» que en la caja)
    const precision = (datos.precision || a.precision || 100) / 100;
    const pega = CON_PEGA[k];
    let queda = pega ? pega[0] : 1;
    if (conHierbaUnica && CARGAN.includes(k)) queda = Math.max(queda, CARGA_CON_HIERBA);
    if (falla) queda = 0;
    danio.push({ nombre: nombre(a), datos, golpes, factor: precision * queda, pega: pega && pega[1], ataque: a, frena: FRENAN.includes(k) });
  }

  // Sin ningún ataque puesto: se le supone uno de potencia 80 de cada tipo suyo, con la mejor
  // de sus dos estadísticas de ataque
  const supuestos = !(poke.ataques || []).some(Boolean);
  if (supuestos) {
    const clase = statEnCombate(yo, 1, { gen }).valor >= statEnCombate(yo, 3, { gen }).valor ? "fisico" : "especial";
    for (const tipo of yo.tipos) {
      danio.push({ nombre: t("un ataque de tipo {tipo} y potencia 80", { tipo: tiposEs[tipo] }), datos: ataqueNormal(tipo, gen === 3 ? claseEnTercera(tipo) : clase), golpes: 1, factor: 1 });
    }
  }
  return { danio, estado, fallan, supuestos };
}

// ---------- Cada Pokémon ----------

// { poke, nivel, ataque, aguante, velocidad, nota (0-100), clase ("fisico", "especial",
//   "mixto" o ""), rapido, cobertura: { tipo: { porcentaje, veces, golpe } },
//   efectividad: { tipo: lo que le hace }, notas: [{ texto, bien (true, false o null) }] }
//   contexto: { ataques (Map de ../calculadora/ataques.js), notas (datos/habilidades.json),
//               familias (datos/familias.json), gen (la del juego; sin ella, null) }
export function analizarPokemon(poke, { ataques, notas: notasHabilidad, familias, gen = null }) {
  const notas = [];
  const apuntar = (texto, bien) => notas.push({ texto, bien });
  const yo = combatienteDe(poke, familias);
  const nivel = yo.nivel;
  const ref = referencia(nivel, gen);
  const TIPOS = tiposDeGen(gen); // los que hay en su juego
  const { danio, estado, fallan, supuestos } = repartirAtaques(poke, ataques, yo, gen);
  const apuntado = apuntadoDe(yo, gen);

  // Ataque: su mejor golpe contra cada tipo
  const contraTodos = danio.map((golpe) => golpeContraTodos(yo, apuntado, golpe.datos, gen));
  const conStab = contraTodos.some((c) => c.stab);
  const cobertura = {};
  TIPOS.forEach((tipo, i) => {
    let mejor = { porcentaje: 0, veces: 0, golpe: null };
    danio.forEach((golpe, j) => {
      const quita = Math.min(100, contraTodos[j].quita[i] * golpe.golpes) * golpe.factor;
      if (quita > mejor.porcentaje) mejor = { porcentaje: quita, veces: quita / ref, golpe };
    });
    cobertura[tipo] = mejor;
  });
  let vecesAtaque = TIPOS.reduce((suma, tipo) => suma + cobertura[tipo].veces, 0) / TIPOS.length;

  // Aguante: lo que le quitan, de media, un físico y un especial de cada tipo
  const defensa = defensaContraTodos(yo, apuntado, gen);
  const efectividad = { ...defensa.efectividad };
  const recibido = defensa.recibido / TIPOS.length;
  // Si la fórmula ha usado su habilidad en alguna cuenta
  const habilidadCuenta = defensa.habilidad || contraTodos.some((c) => c.habilidad);
  let vecesAguante = recibido > 0 ? ref / recibido : 4;

  let vecesVelocidad = velocidad(yo, { gen }) / velocidad(normalito(nivel, []), { gen });

  const fisicos = danio.filter((g) => g.datos.clase === "fisico");
  const especiales = danio.filter((g) => g.datos.clase === "especial");
  const clase = !danio.length ? "" : !especiales.length ? "fisico" : !fisicos.length ? "especial" : "mixto";
  // Ataques de estado que valen: subir (si le sirve a sus ataques), curarse, alterar al rival
  // (Maldición, en uno de tipo Fantasma, es otra cosa)
  const fantasma = yo.tipos.includes("ghost");
  const suben = estado.filter((e) => e.sube && !(fantasma && clave(e.ataque.en) === "curse") &&
    (e.sube === "ambos" || e.sube === "defensa" || e.sube === clase || clase === "mixto"));
  const curan = estado.filter((e) => e.cura);
  const alteran = estado.filter((e) => e.altera);
  const trampas = estado.filter((e) => e.trampa);
  const barreras = estado.filter((e) => e.barrera);
  // Los que frenan al rival, de estado y de daño
  const frenan = [...estado.filter((e) => e.frena), ...danio.filter((g) => g.frena && g.factor > 0)];

  // La habilidad
  const habilidad = poke.habilidad;
  const k = clave(habilidad && habilidad.en);
  let extra = 0;
  const claves = new Set((poke.ataques || []).filter(Boolean).map((a) => clave(a.en)));
  const ko = clave(poke.objeto && poke.objeto.en);
  // Los climas que pone él (con la habilidad o con un ataque) y el que necesita su habilidad:
  // lo que vale eso se cuenta en el equipo (cuentasEquipo)
  const pone = [...new Set([PONEN_CLIMA[k], ...[...claves].map((a) => ATAQUES_DE_CLIMA[a])].filter(Boolean))];
  const usa = USAN_CLIMA[k] || null;
  if (habilidad) {
    const datosHabilidad = { habilidad: nombre(habilidad) };
    let notaShowdown = notasHabilidad[habilidad.id] ?? 2;
    // Simple dobla lo que se suba: sin ataques para subirse, no hace nada
    if (k === "simple" && !suben.length) notaShowdown = 0;
    const necesita = NECESITAN[k];
    const deEstado = (poke.ataques || []).filter((a) => a && !danio.some((g) => g.ataque === a)).length;
    if (LASTRAN[k]) {
      vecesAtaque *= LASTRAN[k].ataque || 1;
      vecesVelocidad *= LASTRAN[k].velocidad || 1;
      apuntar(`${nombre(habilidad)}: ${t(LASTRAN[k].texto)}`, false);
    } else if (PONEN_CLIMA[k]) {
      // Sequía, Llovizna, Chorro Arena, Nevada: buenas solo si a él le sirve el clima (a sus
      // compañeros con Nado Rápido, Clorofila... se les cuenta en el equipo)
      const { razones, contra } = suClima(PONEN_CLIMA[k], { tipos: yo.tipos, danio, claves, gen });
      const datos = { ...datosHabilidad, clima: t(NOMBRES_CLIMA[PONEN_CLIMA[k]]), razones: razones.join(", "), contra };
      if (razones.length) {
        extra += (notaShowdown - 2) * PESOS.habilidad;
        apuntar(t("{habilidad}: pone {clima} y le sirve ({razones})", datos), true);
      } else if (contra) {
        extra -= PESOS.habilidad;
        apuntar(t("{habilidad}: pone {clima}, pero no lo aprovecha y además {contra}", datos), false);
      } else {
        apuntar(t("{habilidad}: pone {clima}, pero no lo aprovecha", datos), null);
      }
    } else if (usa) {
      const datos = { ...datosHabilidad, clima: t(NOMBRES_CLIMA[usa.clima]) };
      apuntar(pone.includes(usa.clima)
        ? t("{habilidad}: solo sirve con {clima}, y él mismo puede ponerlo", datos)
        : t("{habilidad}: solo sirve con {clima}; hace falta que alguien del equipo lo ponga", datos), null);
    } else if (necesita && !necesita.cumple({ claves, ko, danio, deEstado, poke })) {
      apuntar(`${nombre(habilidad)}: ${t(necesita.texto)}`, null);
    } else if (textoHabilidad(habilidad, gen)) {
      // La fórmula ya la ha tenido en cuenta: solo se dice (y si con sus ataques no hace nada, también)
      if (necesita || habilidadCuenta || SIEMPRE_SIRVEN.includes(k)) apuntar(`${nombre(habilidad)}: ${textoHabilidad(habilidad, gen)}`, notaShowdown >= 2);
      else apuntar(t("{habilidad} ({texto}): con sus ataques no le sirve", { ...datosHabilidad, texto: textoHabilidad(habilidad, gen) }), null);
    } else {
      extra += (notaShowdown - 2) * PESOS.habilidad;
      if (notaShowdown >= 3.5) apuntar(t("{habilidad}: de las mejores habilidades", { habilidad: nombre(habilidad) }), true);
      else if (notaShowdown <= 1) apuntar(t("{habilidad}: apenas le ayuda en combate", { habilidad: nombre(habilidad) }), false);
    }
  }
  if (poke.id === 292) apuntar(t("Solo tiene 1 PS: un golpe súper eficaz, el clima o un estado lo tumban"), false);

  // El objeto: si le sirve con sus ataques (un Carbón sin ataques de Fuego no hace nada)
  const objeto = poke.objeto;
  const efecto = yo.objeto && efectoObjeto(yo.objeto, yo.especie, gen);
  if (objeto && !yo.objeto) apuntar(t("{objeto} no le hace nada: ya no evoluciona", { objeto: nombre(objeto) }), false);
  else if (efecto && !efecto.baya && !efecto.banda) {
    const stats = efecto.stats || {};
    const sirve =
      (!efecto.tipos || danio.some((g) => efecto.tipos.includes(g.datos.tipo))) &&
      (!efecto.clase || danio.some((g) => g.datos.clase === efecto.clase)) &&
      (!efecto.final || danio.length) &&
      (!stats[1] || fisicos.length) && (!stats[3] || especiales.length);
    const empeora = Object.values(stats).some((factor) => factor < 1);
    if (sirve) apuntar(`${nombre(objeto)}: ${efecto.texto}`, !empeora);
    else apuntar(t("{objeto} no le sirve con sus ataques", { objeto: nombre(objeto) }), false);
  }
  // Con un objeto Elección se queda atascado en el primer ataque que use, y con Chaleco Asalto no
  // puede usar los de estado: los de estado no le sirven (ni lo que suben), salvo Truco con Elección
  const bloqueado = ELECCION.includes(ko) || ko === "assaultvest";
  const deEstadoTodos = (poke.ataques || []).filter((a) => a && !danio.some((g) => g.ataque === a));
  if (ELECCION.includes(ko)) {
    const trucos = deEstadoTodos.filter((a) => TRUCO.includes(clave(a.en)));
    const sobran = deEstadoTodos.filter((a) => !TRUCO.includes(clave(a.en)));
    const datos = { objeto: nombre(objeto), ataques: sobran.map(nombre).join(", ") };
    if (sobran.length) {
      extra -= PESOS.inutil * sobran.length;
      // Si es de los que suben: o una cosa o la otra
      apuntar(estado.some((e) => e.sube && sobran.includes(e.ataque))
        ? t("Con {objeto} se queda atascado en un ataque y {ataques} no le sirve: o se sube las estadísticas (con otro objeto, como Vidasfera o Restos) o lleva {objeto} y solo ataques", datos)
        : t("Con {objeto} se queda atascado en un ataque: le sobran {ataques}", datos), false);
    }
    if (trucos.length) apuntar(t("{ataque} con {objeto}: se lo pasa al rival y lo deja atascado", { ataque: nombre(trucos[0]), objeto: nombre(objeto) }), true);
    const pivote = danio.find((g) => PIVOTES.includes(clave(g.ataque && g.ataque.en)));
    if (pivote) apuntar(t("Con {ataque} cambia de Pokémon al atacar: así no se queda atascado", { ataque: pivote.nombre }), true);
  }
  if (ko === "assaultvest" && deEstadoTodos.length) {
    extra -= PESOS.inutil * deEstadoTodos.length;
    apuntar(t("Con {objeto} no puede usar ataques de estado: le sobran {ataques}", { objeto: nombre(objeto), ataques: deEstadoTodos.map(nombre).join(", ") }), false);
  }
  // Las hierbas: solo sirven con algunos ataques
  const conMios = (lista) => (poke.ataques || []).filter((a) => a && lista.includes(clave(a.en)));
  if (ko === "whiteherb") {
    const bajan = conMios(BAJAN_LAS_SUYAS);
    const rompecoraza = bajan.find((a) => clave(a.en) === "shellsmash");
    if (rompecoraza) {
      extra += PESOS.hierba;
      apuntar(t("{objeto} con {ataque}: le devuelve la Defensa y la Def. Esp. que baja, y no le quita lo que sube", { objeto: nombre(objeto), ataque: nombre(rompecoraza) }), true);
    } else if (bajan.length) {
      extra += PESOS.hierba / 2;
      apuntar(t("{objeto}: la primera vez que use {ataques}, no pierde estadísticas", { objeto: nombre(objeto), ataques: bajan.map(nombre).join(", ") }), true);
    } else {
      apuntar(t("{objeto} apenas le sirve: no tiene ataques que le bajen sus estadísticas", { objeto: nombre(objeto) }), false);
    }
  }
  if (ko === "powerherb") {
    const cargan = conMios(CARGAN);
    if (cargan.length) {
      extra += PESOS.hierba;
      apuntar(t("{objeto}: la primera vez, {ataques} sale sin tener que cargar", { objeto: nombre(objeto), ataques: cargan.map(nombre).join(", ") }), true);
    } else {
      apuntar(t("{objeto} no le sirve: solo vale para ataques que cargan un turno (Rayo Solar, Vuelo...)", { objeto: nombre(objeto) }), false);
    }
  }

  const util = yo.objeto && UTILES[ko];
  if (ko === "focussash" && vecesAguante >= AGUANTA_SIN_BANDA) {
    apuntar(t("{objeto}: con lo que aguanta, casi nunca le hará falta (mejor Restos o una baya)", { objeto: nombre(objeto) }), null);
  } else if (util && (!util.tipo || yo.tipos.includes(util.tipo))) {
    extra += util.puntos;
    apuntar(`${nombre(objeto)}: ${t(util.texto)}`, true);
  }
  // Vidasfera le quita vida en cada golpe, salvo con Muro Mágico o Potencia Bruta
  if (ko === "lifeorb" && yo.objeto) {
    if (["magicguard", "sheerforce"].includes(k)) apuntar(t("{habilidad}: lleva {objeto} sin perder vida", { habilidad: nombre(habilidad), objeto: nombre(objeto) }), true);
    else vecesAguante *= 0.9;
  }

  // Combinaciones que se usan (o se evitan) en el competitivo
  normasDeBuild({ poke, claves, ko, k, danio, estado, suben, curan, clase, supuestos, objeto, apuntar, restar: (n) => (extra -= n) });

  // Los ataques
  if (supuestos) apuntar(t("Sin ataques: se le supone uno de potencia 80 de cada tipo suyo"), null);
  else if (!danio.length) apuntar(t("No tiene ningún ataque que haga daño"), false);
  else {
    if (!conStab) apuntar(t("Ningún ataque de su tipo: le falta el ×1,5 del STAB"), false);
    if ((poke.ataques || []).filter(Boolean).length < 4) apuntar(t("Le quedan huecos de ataque libres"), false);
  }

  // Los que usan la estadística que no es (cuenta Potencia, Cinta Elección...)
  const atq = statEnCombate(yo, 1, { gen }).valor;
  const esp = statEnCombate(yo, 3, { gen }).valor;
  const nombresGolpes = (lista) => lista.map((g) => g.nombre).join(", ");
  if (!supuestos && fisicos.length && esp > atq * 1.25) {
    apuntar(t("Su At. Esp. es mucho mejor que su Ataque: le rinden poco los físicos ({ataques})", { ataques: nombresGolpes(fisicos) }), false);
  }
  if (!supuestos && especiales.length && atq > esp * 1.25) {
    apuntar(t("Su Ataque es mucho mejor que su At. Esp.: le rinden poco los especiales ({ataques})", { ataques: nombresGolpes(especiales) }), false);
  }

  for (const golpe of danio) if (golpe.pega) apuntar(t(golpe.pega, { ataque: golpe.nombre }), false);
  for (const { ataque: a, solo, seguro } of fallan) {
    const datos = { ataque: nombre(a), quien: solo.quien, gen: solo.desde };
    if (!seguro) apuntar(t("{ataque}: desde la {gen}.ª generación solo funciona si lo usa {quien} (mira en qué juego estás)", datos), null);
    else if (solo.desde) apuntar(t("{ataque} no le sirve: en este juego solo funciona si lo usa {quien}", datos), false);
    else apuntar(t("{ataque} no le sirve: solo funciona si lo usa {quien}", datos), false);
  }

  // Subirse las estadísticas (Danza Espada, Paz Mental...): se cuenta en su Ataque, Aguante y
  // Velocidad, como si pudiera usarlo la mitad de las veces. Con dos que suben lo mismo, el mejor.
  if (!bloqueado && suben.length) {
    const gana = subidasDe(suben, { ko, simple: k === "simple" });
    const enAtaque = clase === "fisico" ? gana.atq : clase === "especial" ? gana.esp : clase === "mixto" ? (gana.atq + gana.esp) / 2 : 0;
    vecesAtaque *= 1 + enAtaque;
    vecesAguante *= 1 + (gana.def + gana.defEsp) / 2;
    vecesVelocidad *= 1 + gana.vel;
  }

  const nombres = (lista) => lista.map((e) => nombre(e.ataque)).join(", ");
  let deEstado = 0;
  // Con Elección o Chaleco no los puede usar: no cuentan (ya se ha dicho arriba)
  if (bloqueado) {
    suben.length = 0;
    curan.length = 0;
    alteran.length = 0;
    trampas.length = 0;
    barreras.length = 0;
    frenan.splice(0, frenan.length, ...frenan.filter((f) => f.datos));
  }
  if (suben.length) {
    deEstado += PESOS.estado.sube;
    apuntar(t("Puede subirse las estadísticas ({ataques})", { ataques: nombres(suben) }), true);
  }
  if (curan.length) {
    deEstado += PESOS.estado.cura;
    apuntar(t("Puede curarse ({ataques})", { ataques: nombres(curan) }), true);
  }
  if (alteran.length) {
    deEstado += PESOS.estado.altera;
    apuntar(t("Deja al rival quemado, paralizado, envenenado o dormido ({ataques})", { ataques: nombres(alteran) }), true);
  }
  if (trampas.length) {
    deEstado += PESOS.estado.trampa;
    apuntar(t("Pone trampas que dañan a cada Pokémon que saque el rival ({ataques})", { ataques: nombres(trampas) }), true);
  }
  if (barreras.length) {
    deEstado += PESOS.estado.barrera;
    apuntar(t("Pone barreras que protegen a todo el equipo ({ataques})", { ataques: nombres(barreras) }), true);
  }
  if (frenan.length) {
    deEstado += PESOS.estado.frena;
    apuntar(t("Puede frenar al rival o hacer que el equipo ataque antes ({ataques})", { ataques: nombres(frenan) }), true);
  }
  extra += Math.min(deEstado, PESOS.estado.tope);

  const ataque = puntuar(vecesAtaque);
  const aguante = puntuar(vecesAguante);
  const veloz = puntuar(vecesVelocidad);
  const nota = limitar(PESOS.ataque * ataque + PESOS.aguante * aguante + PESOS.velocidad * veloz + extra);

  return {
    poke, nivel, ataque, aguante, velocidad: veloz, nota, clase,
    rapido: vecesVelocidad >= RAPIDO,
    frena: frenan.length > 0,
    espacioRaro: !bloqueado && claves.has("trickroom"),
    clima: { pone, habilidad: PONEN_CLIMA[k] || null, usa },
    cobertura, efectividad, notas,
    tiposDelJuego: TIPOS,
    // Lo mismo en listas por tipo (en el orden de tiposDelJuego), para las cuentas rápidas del equipo
    veces: TIPOS.map((tipo) => cobertura[tipo].veces),
    recibe: TIPOS.map((tipo) => efectividad[tipo])
  };
}

// ---------- Potencial: lo que ganaría al evolucionar ----------

// La mejor de sus evoluciones (con los mismos ataques, habilidad, objeto y nivel), si con ella su nota sube
// MINIMA_EVOLUCION o más: { poke (ya evolucionado), analisis, sube, nivel, objetos (lo que pide: requisitoDeEvolucion) }
// | null. contexto.filas: la Pokédex (Map clave -> { id, numero, es, en, tipos, bases }); sin ella, null. Con contexto.juego, solo lo que
// se puede conseguir en ese juego (./evoluciones-juego.js).
export function mejorEvolucion(m, contexto) {
  const { familias, filas } = contexto;
  if (!familias || !filas || !m || !m.poke) return null;
  let mejor = null;
  for (const [hijo, padre] of Object.entries(familias)) {
    if (padre !== m.poke.id) continue;
    // Solo a lo que se puede llegar en su juego (y de su forma: Meowth de Galar -> Perrserker)
    const fila = filaDeEvolucion(contexto, m.poke, Number(hijo));
    if (!fila || !(fila.tipos || []).length || !fila.bases) continue;
    const poke = { ...m.poke, id: fila.id, idForma: fila.id, formaPMD: 0, imagenForma: undefined, es: fila.es, en: fila.en, tipos: fila.tipos, stats: fila.bases };
    const analisis = analizarPokemon(poke, contexto);
    const sube = analisis.nota - m.nota;
    if (sube >= MINIMA_EVOLUCION && (!mejor || sube > mejor.sube)) mejor = { poke, analisis, sube, ...requisitoDeEvolucion(contexto, m.poke, Number(hijo)) };
  }
  return mejor;
}

// ---------- El equipo ----------

// Los tipos que hay en su juego (todos los del equipo se analizan con el mismo)
const tiposDelEquipo = (miembros) => (miembros.length ? miembros[0].tiposDelJuego : TIPOS);

// Las cuentas de la nota del equipo, sin textos (la nota sola, mucho más deprisa: notaRapida, que repite estas
// mismas cuentas: si aquí se cambia algo de la nota, allí también):
//   { mejores: [por tipo, el miembro que más le quita o null], debiles: [por tipo],
//     aguantan: [por tipo], todosFisicos, todosEspeciales, nadieRapido,
//     nadieAguanta, nadiePega, repetidos: [{ tipo, cuantos }], sinSuClima: [miembros con
//     Nado Rápido, Clorofila... sin nadie que ponga su clima], partes, nota }
function cuentasEquipo(miembros) {
  const n = miembros.length;
  const TIPOS = tiposDelEquipo(miembros);
  const mejores = [];
  const debiles = [];
  const aguantan = [];
  let cobertura = 0;
  let defensa = 100;
  for (let i = 0; i < TIPOS.length; i++) {
    let mejor = null;
    let veces = 0;
    let suyosDebiles = 0;
    let suyosAguantan = 0;
    for (const m of miembros) {
      if (m.veces[i] > veces) {
        veces = m.veces[i];
        mejor = m;
      }
      if (m.recibe[i] > 1) suyosDebiles++;
      else if (m.recibe[i] < 1) suyosAguantan++;
    }
    mejores.push(mejor);
    debiles.push(suyosDebiles);
    aguantan.push(suyosAguantan);
    cobertura += Math.min(1, veces / FUERTE);
    if (suyosDebiles >= 3) defensa -= PESOS.tresDebiles;
    else if (suyosDebiles === 2 && !suyosAguantan) defensa -= PESOS.dosSinAguante;
    else if (!suyosAguantan && n > 1) defensa -= PESOS.sinAguante;
  }

  let suma = 0;
  let atacantes = 0;
  let fisicos = 0;
  let especiales = 0;
  let rapido = false;
  let duro = false;
  let pegador = false;
  // El clima: los que lo necesitan suman si alguien del equipo lo pone (o él mismo con un ataque)
  const climas = new Set();
  for (const m of miembros) for (const clima of m.clima.pone) climas.add(clima);
  const sinSuClima = [];
  for (const m of miembros) {
    suma += m.nota;
    const usa = m.clima.usa;
    if (usa && climas.has(usa.clima)) suma += usa.puntos;
    else if (usa) sinSuClima.push(m);
    if (m.aguante >= DURO) duro = true;
    if (m.ataque >= PEGADOR) pegador = true;
    // Quien frena al rival (Red Viscosa, Viento Afín, Espacio Raro...) también vale
    if (m.rapido || m.frena) rapido = true;
    if (m.clase) atacantes++;
    if (m.clase === "fisico") fisicos++;
    if (m.clase === "especial") especiales++;
  }
  const todosFisicos = atacantes >= 3 && fisicos === atacantes;
  const todosEspeciales = atacantes >= 3 && especiales === atacantes;
  const nadieRapido = n >= 3 && !rapido;
  const nadieAguanta = n >= 3 && !duro;
  const nadiePega = n >= 3 && !pegador;
  const repetidos = [];
  for (const tipo of TIPOS) {
    let cuantos = 0;
    for (const m of miembros) if ((m.poke.tipos || []).includes(tipo)) cuantos++;
    if (cuantos >= 3) repetidos.push({ tipo, cuantos });
  }
  let equilibrio = 100 - PESOS.tipoRepetido * repetidos.length;
  if (todosFisicos || todosEspeciales) equilibrio -= PESOS.todosIguales;
  if (nadieRapido) equilibrio -= PESOS.nadieRapido;
  if (nadieAguanta) equilibrio -= PESOS.nadieAguanta;
  if (nadiePega) equilibrio -= PESOS.nadiePega;

  const partes = {
    miembros: n ? suma / n : 0,
    cobertura: (cobertura / TIPOS.length) * 100,
    defensa: Math.max(0, defensa),
    equilibrio: Math.max(0, equilibrio)
  };
  const nota = n
    ? limitar(
        PESOS.miembros * partes.miembros + PESOS.cobertura * partes.cobertura +
        PESOS.defensa * partes.defensa + PESOS.equilibrio * partes.equilibrio
      )
    : 0;
  return { mejores, debiles, aguantan, todosFisicos, todosEspeciales, nadieRapido, nadieAguanta, nadiePega, repetidos, sinSuClima, partes, nota };
}

// { miembros, cobertura: [{ tipo, porcentaje, veces, quien, golpe, nivel: "fuerte" | "normal" |
//   "flojo" }], defensa: [{ tipo, debiles, aguantan }], avisos: [{ texto, grave }], nota,
//   partes: { miembros, cobertura, defensa, equilibrio } }
//   miembros: lo que da analizarPokemon de cada uno
export function analizarEquipo(miembros) {
  const avisos = [];
  const avisar = (texto, grave) => avisos.push({ texto, grave });
  const nombreDe = (m) => m.poke.mote || nombre(m.poke);
  const cuentas = cuentasEquipo(miembros);
  const TIPOS = tiposDelEquipo(miembros);

  if (!miembros.length) return { miembros, cobertura: [], defensa: [], avisos, nota: 0, partes: cuentas.partes };

  // Cobertura: contra cada tipo, el que más le quita
  const cobertura = TIPOS.map((tipo, i) => {
    const quien = cuentas.mejores[i];
    const suyo = quien ? quien.cobertura[tipo] : { veces: 0, porcentaje: 0, golpe: null };
    const nivel = suyo.veces >= FUERTE ? "fuerte" : suyo.veces >= FLOJO ? "normal" : "flojo";
    return { tipo, ...suyo, quien, nivel };
  });
  const flojos = cobertura.filter((c) => c.nivel === "flojo").map((c) => tiposEs[c.tipo]);
  if (flojos.length) avisar(t("Nadie le hace mucho daño a: {tipos}", { tipos: flojos.join(", ") }), flojos.length >= 3);

  // Defensa: débiles y quienes lo aguantan (resisten o son inmunes, también por la habilidad)
  const defensa = TIPOS.map((tipo, i) => ({ tipo, debiles: cuentas.debiles[i], aguantan: cuentas.aguantan[i] }));
  for (const { tipo, debiles, aguantan } of defensa) {
    const datos = { n: debiles, total: miembros.length, tipo: tiposEs[tipo] };
    if (debiles >= 3) {
      avisar(aguantan ? t("{n} de {total} son débiles a {tipo}", datos) : t("{n} de {total} son débiles a {tipo} y nadie lo aguanta", datos), true);
    } else if (debiles === 2 && !aguantan) {
      avisar(t("{n} de {total} son débiles a {tipo} y nadie lo aguanta", datos), true);
    }
  }
  // Todos los que nadie aguanta, como decía la antigua ventana «Debilidades»
  const sinAguante = defensa.filter((d) => !d.aguantan).map((d) => tiposEs[d.tipo]);
  if (sinAguante.length) avisar(t("Nadie resiste ni es inmune a: {tipos}", { tipos: sinAguante.join(", ") }), false);

  // Equilibrio: físicos y especiales, alguien rápido y tipos sin repetir
  if (cuentas.todosFisicos) {
    avisar(t("Todos atacan con ataques físicos: Intimidación o un rival con mucha Defensa os frena a todos"), false);
  }
  if (cuentas.todosEspeciales) {
    avisar(t("Todos atacan con ataques especiales: un rival con mucha Def. Esp. os frena a todos"), false);
  }
  if (cuentas.nadieRapido) avisar(t("Nadie es rápido ni puede frenar al rival: casi todos los rivales atacarán antes"), false);
  if (cuentas.nadieAguanta) avisar(t("Nadie aguanta bien los golpes: falta alguno más defensivo"), false);
  if (cuentas.nadiePega) avisar(t("Nadie pega fuerte: falta alguno más atacante"), false);
  for (const m of cuentas.sinSuClima) {
    avisar(t("{nombre} tiene {habilidad}, pero nadie del equipo pone {clima}", {
      nombre: nombreDe(m), habilidad: nombre(m.poke.habilidad), clima: t(NOMBRES_CLIMA[m.clima.usa.clima])
    }), false);
  }
  // Dos habilidades que ponen climas distintos se pisan: vale el del último que sale
  const climasDeHabilidad = new Set(miembros.map((m) => m.clima.habilidad).filter(Boolean));
  if (climasDeHabilidad.size > 1) {
    avisar(t("Hay habilidades que ponen climas distintos ({climas}): se quitan el uno al otro", {
      climas: [...climasDeHabilidad].map((c) => t(NOMBRES_CLIMA[c])).join(", ")
    }), false);
  }
  // Espacio Raro hace que ataquen antes los lentos: con muchos rápidos, les perjudica
  const conEspacioRaro = miembros.find((m) => m.espacioRaro);
  const rapidos = miembros.filter((m) => m.rapido).length;
  if (conEspacioRaro && rapidos >= 3) {
    avisar(t("{nombre} pone Espacio Raro, pero {n} del equipo son rápidos: con él atacan los últimos", { nombre: nombreDe(conEspacioRaro), n: rapidos }), false);
  }
  for (const { tipo, cuantos } of cuentas.repetidos) {
    avisar(t("{n} comparten el tipo {tipo}", { n: cuantos, tipo: tiposEs[tipo] }), false);
  }

  // El que menos aporta, si se queda muy atrás
  const peor = miembros.reduce((a, b) => (b.nota < a.nota ? b : a));
  if (miembros.length > 1 && peor.nota < 40) {
    avisar(t("{nombre} es el que menos aporta: mira por qué en su fila", { nombre: nombreDe(peor) }), false);
  }

  // Primero lo grave
  avisos.sort((a, b) => Number(b.grave) - Number(a.grave));
  return { miembros, cobertura, defensa, avisos, nota: cuentas.nota, partes: cuentas.partes };
}

// ---------- Buscar equipo ----------

// Como mucho, las combinaciones que se prueban una a una, y los equipos que se guardan de ellas
const LIMITE_COMBINACIONES = 150000;
const GUARDADOS = 12;

// La cláusula de objetos: dos del equipo no pueden llevar el mismo. Lo lleva aquel al que más
// le sube la nota y los demás van sin él (su análisis sin objeto, que va en m.sinObjeto; sin
// él, se queda como está)
const loQueLeDa = (m) => m.nota - (m.sinObjeto ? m.sinObjeto.nota : m.nota);

export function conClausulaDeObjetos(miembros) {
  const porObjeto = new Map();
  let repetido = false;
  for (const m of miembros) {
    const k = clave(m.poke.objeto && m.poke.objeto.en);
    if (!k) continue;
    if (porObjeto.has(k)) repetido = true;
    else porObjeto.set(k, []);
    porObjeto.get(k).push(m);
  }
  if (!repetido) return miembros;
  const sinEl = new Set();
  for (const lista of porObjeto.values()) {
    if (lista.length < 2) continue;
    const loLleva = lista.reduce((a, b) => (loQueLeDa(b) > loQueLeDa(a) ? b : a));
    for (const m of lista) if (m !== loLleva) sinEl.add(m);
  }
  return miembros.map((m) => (sinEl.has(m) ? m.sinObjeto || m : m));
}

// La nota de cuentasEquipo, exactamente la misma, sin crear listas ni objetos: buscarEquipos la pide para decenas de miles
// de equipos. OJO: son las mismas cuentas escritas dos veces; lo que se cambie en una hay que cambiarlo en la otra.
// todos: los miembros posibles. Da { indice: Map(miembro -> su número), especie: [por número], nota(números, cuántos) }
function notaRapida(todos, clausula) {
  const lista = [];
  const indice = new Map();
  const meter = (m) => {
    if (!indice.has(m)) {
      indice.set(m, lista.length);
      lista.push(m);
    }
    return indice.get(m);
  };
  for (const m of todos) meter(m);
  if (clausula) for (const m of todos) if (m.sinObjeto) meter(m.sinObjeto);
  const N = lista.length;
  const TIPOS = tiposDelEquipo(todos);
  const T = TIPOS.length;
  const cubre = new Float64Array(N * T); // min(1, veces / FUERTE)
  const aguanta = new Uint8Array(N * T); // 8: débil; 1: aguanta
  const notas = new Float64Array(N);
  const tipos = new Int32Array(N); // sus tipos, en bits
  const marcas = new Uint8Array(N); // 1 rápido, 2 duro, 4 pegador, 8 físico, 16 especial, 32 ataca
  const especie = new Int32Array(N);
  const objeto = new Int32Array(N);
  const sin = new Int32Array(N).fill(-1);
  const da = new Float64Array(N);
  const climas = [];
  const pone = new Int32Array(N);
  const usa = new Int32Array(N);
  const puntos = new Float64Array(N);
  const bit = (c) => {
    if (!climas.includes(c)) climas.push(c);
    return 1 << climas.indexOf(c);
  };
  const objetos = new Map([["", 0]]);
  const especies = new Map();
  lista.forEach((m, k) => {
    for (let i = 0; i < T; i++) {
      cubre[k * T + i] = Math.min(1, m.veces[i] / FUERTE);
      aguanta[k * T + i] = m.recibe[i] > 1 ? 8 : m.recibe[i] < 1 ? 1 : 0;
      if ((m.poke.tipos || []).includes(TIPOS[i])) tipos[k] |= 1 << i;
    }
    notas[k] = m.nota;
    marcas[k] = (m.rapido || m.frena ? 1 : 0) | (m.aguante >= DURO ? 2 : 0) | (m.ataque >= PEGADOR ? 4 : 0) |
      (m.clase === "fisico" ? 8 : 0) | (m.clase === "especial" ? 16 : 0) | (m.clase ? 32 : 0);
    if (!especies.has(m.poke.id)) especies.set(m.poke.id, especies.size);
    especie[k] = especies.get(m.poke.id);
    const o = clave(m.poke.objeto && m.poke.objeto.en);
    if (!objetos.has(o)) objetos.set(o, objetos.size);
    objeto[k] = objetos.get(o);
    if (clausula && m.sinObjeto) sin[k] = indice.get(m.sinObjeto);
    da[k] = loQueLeDa(m);
    for (const c of m.clima.pone) pone[k] |= bit(c);
    if (m.clima.usa) {
      usa[k] = bit(m.clima.usa.clima);
      puntos[k] = m.clima.usa.puntos;
    }
  });
  // Lo que se quita en defensa por un tipo, según cuántos son débiles (x8) y cuántos lo aguantan
  const quitaDe = (n) => Float64Array.from({ length: 64 }, (_, x) => {
    const d = x >> 3;
    const a = x & 7;
    return d >= 3 ? PESOS.tresDebiles : d === 2 && !a ? PESOS.dosSinAguante : !a && n > 1 ? PESOS.sinAguante : 0;
  });
  const quitas = Array.from({ length: 8 }, (_, n) => quitaDe(n));
  const quien = new Int32Array(8);
  const nota = (equipo, n) => {
    for (let j = 0; j < n; j++) quien[j] = equipo[j];
    if (clausula) {
      for (let j = 0; j < n; j++) {
        const o = objeto[equipo[j]];
        if (!o) continue;
        let primero = true;
        for (let x = 0; x < j && primero; x++) primero = objeto[equipo[x]] !== o;
        if (!primero) continue;
        let loLleva = j;
        let veces = 1;
        for (let x = j + 1; x < n; x++) if (objeto[equipo[x]] === o) {
          veces++;
          if (da[equipo[x]] > da[equipo[loLleva]]) loLleva = x;
        }
        if (veces > 1) for (let x = j; x < n; x++) if (x !== loLleva && objeto[equipo[x]] === o && sin[equipo[x]] >= 0) quien[x] = sin[equipo[x]];
      }
    }
    const quita = quitas[n];
    let cobertura = 0;
    let defensa = 100;
    for (let i = 0; i < T; i++) {
      let mejor = 0;
      let cuantos = 0;
      for (let j = 0; j < n; j++) {
        const x = quien[j] * T + i;
        if (cubre[x] > mejor) mejor = cubre[x];
        cuantos += aguanta[x];
      }
      cobertura += mejor;
      defensa -= quita[cuantos];
    }
    let suma = 0;
    let clima = 0;
    for (let j = 0; j < n; j++) clima |= pone[quien[j]];
    let hay = 0;
    let atacantes = 0;
    let fisicos = 0;
    let especiales = 0;
    let una = 0; // tipos que llevan 1 o más, 2 o más y 3 o más
    let dos = 0;
    let tres = 0;
    for (let j = 0; j < n; j++) {
      const k = quien[j];
      suma += notas[k];
      if (usa[k] & clima) suma += puntos[k];
      const m = marcas[k];
      hay |= m;
      fisicos += (m >> 3) & 1;
      especiales += (m >> 4) & 1;
      atacantes += m >> 5;
      const suyos = tipos[k];
      tres |= dos & suyos;
      dos |= una & suyos;
      una |= suyos;
    }
    let equilibrio = 100;
    for (; tres; tres &= tres - 1) equilibrio -= PESOS.tipoRepetido;
    if (atacantes >= 3 && (fisicos === atacantes || especiales === atacantes)) equilibrio -= PESOS.todosIguales;
    if (n >= 3) {
      if (!(hay & 1)) equilibrio -= PESOS.nadieRapido;
      if (!(hay & 2)) equilibrio -= PESOS.nadieAguanta;
      if (!(hay & 4)) equilibrio -= PESOS.nadiePega;
    }
    return limitar(PESOS.miembros * (suma / n) + PESOS.cobertura * ((cobertura / T) * 100) + PESOS.defensa * Math.max(0, defensa) + PESOS.equilibrio * Math.max(0, equilibrio));
  };
  return { indice, nota, especie };
}

function combinaciones(n, k) {
  let total = 1;
  for (let i = 0; i < k; i++) total = (total * (n - i)) / (i + 1);
  return total;
}

// Los mejores equipos con los fijos (van siempre) y los candidatos que mejor los completen (todos
// analizados con analizarPokemon; los fijos no van entre los candidatos). Primero se prueban
// todas las combinaciones de los mejores candidatos por su nota, tantos como quepan en
// LIMITE_COMBINACIONES; luego, en los mejores equipos que salen, se cambia uno por cualquier otro
// candidato mientras suba la nota: así entra también el de poca nota que tapa un hueco. Si todos
// acaban en el mismo equipo, las alternativas son ese equipo con uno cambiado por el mejor
// sustituto. No se repite especie (dos Garchomp) salvo que no haya otra forma de completarlo.
// Con clausulaObjetos, si dos llevan el mismo objeto, uno va sin él (conClausulaDeObjetos): en
// los miembros que salen, ese es su análisis sin objeto.
//   -> [{ miembros, nota }], de mejor a peor (cuantos como mucho, sin repetir)
export function buscarEquipos(fijos, candidatos, { tamano = 6, cuantos = 3, repetirEspecie = false, clausulaObjetos = false } = {}) {
  const equipo = (miembros) => (clausulaObjetos ? conClausulaDeObjetos(miembros) : miembros);
  const libres = Math.max(0, Math.min(tamano - fijos.length, candidatos.length));
  const especiesFijas = new Set(fijos.map((m) => m.poke.id));
  // Cuántos repiten especie (con los fijos o entre ellos)
  const repetidos = (elegidos) => {
    if (repetirEspecie) return 0;
    const vistas = new Set(especiesFijas);
    let cuantos = 0;
    for (const m of elegidos) {
      if (vistas.has(m.poke.id)) cuantos++;
      vistas.add(m.poke.id);
    }
    return cuantos;
  };
  const sinRestar = (elegidos) => cuentasEquipo(equipo([...fijos, ...elegidos])).nota;
  if (!libres) return fijos.length ? [{ miembros: equipo([...fijos]), nota: cuentasEquipo(equipo(fijos)).nota }] : [];

  // Los equipos se prueban con números (notaRapida): delante los fijos y detrás los elegidos
  const rapida = notaRapida([...fijos, ...candidatos], clausulaObjetos);
  const F = fijos.length;
  const numeros = new Int32Array(F + libres);
  fijos.forEach((m, i) => (numeros[i] = rapida.indice.get(m)));
  // La nota de los que hay en «numeros». Cada repetido resta 100: así, cambiando de uno en uno, se van quitando
  const notaPuesta = () => {
    let repite = 0;
    if (!repetirEspecie) {
      for (let j = F; j < numeros.length; j++) {
        const suya = rapida.especie[numeros[j]];
        for (let x = 0; x < j; x++) {
          if (rapida.especie[numeros[x]] !== suya) continue;
          repite++;
          break;
        }
      }
    }
    return rapida.nota(numeros, numeros.length) - 100 * repite;
  };
  const nota = (elegidos) => {
    for (let i = 0; i < elegidos.length; i++) numeros[F + i] = rapida.indice.get(elegidos[i]);
    return notaPuesta();
  };

  // De más a menos nota, pero primero el mejor de cada especie (si no, entre los que se prueban
  // podría haber ocho Garchomp)
  const porNota = [...candidatos].sort((a, b) => b.nota - a.nota);
  const vistas = new Set(especiesFijas);
  const primeros = [];
  const otros = [];
  for (const m of porNota) {
    if (vistas.has(m.poke.id)) {
      otros.push(m);
    } else {
      vistas.add(m.poke.id);
      primeros.push(m);
    }
  }
  const orden = [...primeros, ...otros];
  let probados = orden.length;
  while (probados > libres && combinaciones(probados, libres) > LIMITE_COMBINACIONES) probados--;

  // Todas las combinaciones de los «probados» primeros: se guardan las GUARDADOS mejores
  const mejores = [];
  const indices = Array.from({ length: libres }, (_, i) => i);
  const deOrden = Int32Array.from(orden, (m) => rapida.indice.get(m));
  for (;;) {
    for (let j = 0; j < libres; j++) numeros[F + j] = deOrden[indices[j]];
    const suya = notaPuesta();
    if (mejores.length < GUARDADOS || suya > mejores[mejores.length - 1].nota) {
      mejores.push({ elegidos: indices.map((i) => orden[i]), nota: suya });
      mejores.sort((a, b) => b.nota - a.nota);
      if (mejores.length > GUARDADOS) mejores.pop();
    }
    let i = libres - 1;
    while (i >= 0 && indices[i] === probados - libres + i) i--;
    if (i < 0) break;
    indices[i]++;
    for (let j = i + 1; j < libres; j++) indices[j] = indices[j - 1] + 1;
  }

  // Cambiar uno por otro (de todos los candidatos) mientras suba la nota
  for (const equipo of mejores) {
    for (;;) {
      let cambio = null;
      for (let hueco = 0; hueco < libres; hueco++) {
        for (const candidato of candidatos) {
          if (equipo.elegidos.includes(candidato)) continue;
          const prueba = equipo.elegidos.map((e, i) => (i === hueco ? candidato : e));
          const suya = nota(prueba);
          if (suya > (cambio ? cambio.nota : equipo.nota) + 1e-9) cambio = { elegidos: prueba, nota: suya };
        }
      }
      if (!cambio) break;
      Object.assign(equipo, cambio);
    }
  }

  // Sin repetir (dos de los guardados pueden acabar en el mismo equipo, o en los mismos con otro
  // Garchomp de la caja: cuentan como el mismo), de mejor a peor
  const vistos = new Set();
  const firma = (elegidos) => elegidos.map((m) => `${m.poke.id}-${m.poke.idForma || ""}`).sort().join(",");
  const distintos = mejores
    .filter((e) => !repetidos(e.elegidos))
    .sort((a, b) => b.nota - a.nota)
    .filter(({ elegidos }) => {
      if (vistos.has(firma(elegidos))) return false;
      vistos.add(firma(elegidos));
      return true;
    });
  // Sin forma de completarlo sin repetir especie: repitiendo
  if (!distintos.length) return repetirEspecie ? [] : buscarEquipos(fijos, candidatos, { tamano, cuantos, repetirEspecie: true, clausulaObjetos });

  // Alternativas: el mejor con uno cambiado por su mejor sustituto (las que más nota dejan)
  if (distintos.length < cuantos) {
    const mejor = distintos[0];
    const otros = [];
    for (let hueco = 0; hueco < libres; hueco++) {
      let sustituto = null;
      for (const candidato of candidatos) {
        // Otro de la misma especie no es una alternativa: es el mismo equipo
        if (mejor.elegidos.includes(candidato) || candidato.poke.id === mejor.elegidos[hueco].poke.id) continue;
        const prueba = mejor.elegidos.map((e, i) => (i === hueco ? candidato : e));
        const suya = nota(prueba);
        if (!repetidos(prueba) && (!sustituto || suya > sustituto.nota)) sustituto = { elegidos: prueba, nota: suya };
      }
      if (sustituto) otros.push(sustituto);
    }
    for (const otro of otros.sort((a, b) => b.nota - a.nota)) {
      if (distintos.length >= cuantos) break;
      if (vistos.has(firma(otro.elegidos))) continue;
      vistos.add(firma(otro.elegidos));
      distintos.push(otro);
    }
  }

  // Si aún faltan (casi todos fijos, caja pequeña): lo mismo con todos los sustitutos de los que ya hay, aunque se
  // cambien dos o, si no queda otra, se repita especie (nota ya resta los repetidos: salen los últimos)
  while (distintos.length < cuantos) {
    let otro = null;
    for (const base of distintos) {
      for (let hueco = 0; hueco < libres; hueco++) {
        for (const candidato of candidatos) {
          if (base.elegidos.includes(candidato)) continue;
          const prueba = base.elegidos.map((e, i) => (i === hueco ? candidato : e));
          const suya = nota(prueba);
          if ((!otro || suya > otro.puntos) && !vistos.has(firma(prueba))) otro = { elegidos: prueba, puntos: suya };
        }
      }
    }
    if (!otro) break; // no hay más equipos posibles
    vistos.add(firma(otro.elegidos));
    distintos.push({ elegidos: otro.elegidos, puntos: otro.puntos, nota: sinRestar(otro.elegidos) });
  }

  return distintos
    .slice(0, cuantos)
    .map(({ elegidos, nota: suya }) => ({ miembros: equipo([...fijos, ...[...elegidos].sort((a, b) => b.nota - a.nota)]), nota: suya }));
}

// ---------- Alternativas a uno de un equipo ----------

// El equipo con la cláusula de objetos si toca, y su nota. miembros: los candidatos (no sus
// análisis sin objeto)
export function notaDeEquipo(miembros, { clausulaObjetos = false } = {}) {
  const equipo = clausulaObjetos ? conClausulaDeObjetos(miembros) : miembros;
  return { miembros: equipo, nota: cuentasEquipo(equipo).nota };
}

// Los que mejor ocuparían el hueco de uno de un equipo propuesto, de mejor a peor: sin repetir
// especie con los demás ni con el que sale. miembros: los del equipo (con la cláusula, alguno puede
// ser su análisis sin objeto: m.conObjeto es el candidato); candidatos: todos los que se pueden usar
//   -> [{ m, nota (la del equipo con él), miembros (el equipo ya cambiado) }], como mucho «cuantos»
export function alternativasEn(miembros, hueco, candidatos, { cuantos = 5, clausulaObjetos = false } = {}) {
  const originales = miembros.map((m) => m.conObjeto || m);
  const especies = new Set(originales.map((m) => m.poke.id));
  const lista = [];
  for (const c of candidatos) {
    if (originales.includes(c) || especies.has(c.poke.id)) continue;
    const { miembros: equipo, nota } = notaDeEquipo(originales.map((m, i) => (i === hueco ? c : m)), { clausulaObjetos });
    lista.push({ m: c, nota, miembros: equipo });
  }
  // El mejor de cada especie (dos Garchomp de la caja no son dos alternativas)
  const vistas = new Set();
  return lista
    .sort((a, b) => b.nota - a.nota)
    .filter(({ m }) => !vistas.has(m.poke.id) && vistas.add(m.poke.id))
    .slice(0, cuantos);
}

// ---------- Para mejorarlo ----------

// Lo que tiene que subir la nota del equipo para que valga la pena decirlo (un objeto que sube
// 4 puntos a un Pokémon sube menos de 1 la del equipo: es la media de seis y algo más)
const MINIMO_MEJORA = 0.2;
// Una MT que mejora sus ataques se recomienda aunque el equipo no lo note, si su nota sube esto (sin bajar la del equipo)
const MINIMO_MT_SUYO = 1.5;
// Lo que tiene que subir su nota al evolucionar para decir que tiene potencial
export const MINIMA_EVOLUCION = 5;

// Los de estado de apoyo que no están en ESTADO (no suman en la nota) pero que uno que aguanta agradece
const APOYO = [
  "protect", "detect", "kingsshield", "spikyshield", "banefulbunker", "silktrap", "burningbulwark", "obstruct", "substitute",
  "leechseed", "encore", "taunt", "haze", "roar", "whirlwind", "painsplit", "aquaring", "ingrain", "healbell", "aromatherapy", "partingshot"
];

// Si es más de aguantar que de pegar, por sus estadísticas base (con el Mineral Evolutivo puesto, las defensas ×1,5)
function esDefensivo(poke, familias) {
  const [ps, atq, def, esp, defEsp] = poke.stats || [];
  const mineral = clave(poke.objeto && poke.objeto.en) === "eviolite" && puedeEvolucionar(poke.id, familias) ? 1.5 : 1;
  return (ps + def * mineral + defEsp * mineral) / 3 >= Math.max(atq, esp);
}

// Un ataque que no se le recomienda quitar: los de estado que valen y, si es de aguantar, también los de apoyo
function esDeLosSuyos(ataque, defensivo) {
  const k = clave(ataque.en);
  return Boolean(ESTADO[k]) || (defensivo && APOYO.includes(k));
}

// Los ataques de estado que no podría usar con el objeto de clave k (con uno Elección, todos menos
// Truco; con Chaleco Asalto, todos)
function ataquesQueSobran(poke, k, contexto) {
  if (!ELECCION.includes(k) && k !== "assaultvest") return [];
  const hacenDanio = (a) => contexto.ataques.get(a.id) || VARIABLES[clave(a.en)] || CLASES[a.categoria];
  return (poke.ataques || []).filter((a) => a && !hacenDanio(a) && !(ELECCION.includes(k) && TRUCO.includes(clave(a.en))));
}

const conAtaqueEn = (poke, hueco, ataque) => ({ ...poke, ataques: [0, 1, 2, 3].map((j) => (j === hueco ? ataque : (poke.ataques || [])[j] || null)) });

// Lo que se puede poner y no sabe ya (puede: ./aprende.js), de ahora o de más adelante
function nuevosDe(poke, puede, luego, contexto) {
  const sabe = new Set((poke.ataques || []).filter(Boolean).map((a) => a.id));
  return ((puede && puede(poke, contexto.topeNivel)) || []).filter((o) => Boolean(o.luego) === luego && !sabe.has(o.ataque.id));
}

// m con el objeto y, en lugar de cada uno de «quitar» (sus ataques de estado), el ataque que se puede poner ya
// que más sube su nota y la del equipo; si no hay ninguno, el hueco se queda libre.
//   -> { cuanto, cambia: [{ quita, ...lo de «puede» }] }
function conAtaquesEnVez(m, i, objeto, quitar, { contexto, puede, sube }) {
  let poke = { ...m.poke, objeto, ataques: [...(m.poke.ataques || [null, null, null, null])] };
  while (poke.ataques.length < 4) poke.ataques.push(null);
  const cambia = [];
  for (const quita of quitar) {
    const hueco = poke.ataques.indexOf(quita);
    let mejor = { poke: conAtaqueEn(poke, hueco, null), cambio: { quita } };
    let mejorCuanto = sube(i, mejor.poke);
    for (const opcion of nuevosDe(poke, puede, false, contexto)) {
      const prueba = conAtaqueEn(poke, hueco, opcion.ataque);
      const cuanto = sube(i, prueba);
      if (cuanto.equipo + cuanto.el / 100 > mejorCuanto.equipo + mejorCuanto.el / 100) {
        mejor = { poke: prueba, cambio: { quita, ...opcion } };
        mejorCuanto = cuanto;
      }
    }
    poke = mejor.poke;
    cambia.push(mejor.cambio);
  }
  return { cuanto: sube(i, poke), cambia };
}

// Lo que sube cada objeto en uno: [{ o, cuanto, cambia }]. sirve(k, o): si se puede sugerir ese. Un objeto Elección
// (o el Chaleco) deja sin usar sus ataques de estado: a uno de aguantar con ataques de estado buenos no se le sugiere
// (perdería lo que hace); a los demás, cambiándoselos por otros que se pueda poner ya
function objetosPara(m, i, objetos, { contexto, puede, sube, sirve = () => true }) {
  const { poke } = m;
  const defensivo = esDefensivo(poke, contexto.familias);
  const lista = [];
  for (const o of objetos) {
    const k = clave(o.objeto.en);
    if (k === clave(poke.objeto && poke.objeto.en) || !sirve(k, o)) continue;
    if (!efectoObjeto(o.objeto, poke.id, contexto.gen) && !UTILES[k]) continue;
    const deEstado = ataquesQueSobran(poke, k, contexto);
    if (defensivo && deEstado.some((a) => esDeLosSuyos(a, true))) continue;
    if (deEstado.length) {
      const conjunto = conAtaquesEnVez(m, i, o.objeto, deEstado, { contexto, puede, sube });
      // Ni a nadie quitándole uno bueno sin tener otro que ponerle
      if (!conjunto.cambia.some((c) => !c.ataque && esDeLosSuyos(c.quita, true))) lista.push({ o, ...conjunto });
    } else lista.push({ o, cuanto: sube(i, { ...poke, objeto: o.objeto }), cambia: null });
  }
  return lista;
}

// Los huecos en los que se le puede cambiar el ataque: los de estado que valen no se tocan, salvo los que no puede
// usar con su objeto (Elección, Chaleco)
function huecosLibres(poke, contexto) {
  const sobran = ataquesQueSobran(poke, clave(poke.objeto && poke.objeto.en), contexto);
  const defensivo = esDefensivo(poke, contexto.familias);
  const suyos = poke.ataques || [];
  return [0, 1, 2, 3].filter((h) => !suyos[h] || sobran.includes(suyos[h]) || !esDeLosSuyos(suyos[h], defensivo));
}

// Cada ataque que se puede poner, en el hueco donde más sube: [{ poke, que: "mt" | "nivel", ..., quita, cuanto }].
// A los que no tienen ninguno puesto no se les dice nada: el análisis ya les supone los de su tipo
function ataquesPara(m, i, luego, { contexto, puede, sube }) {
  const { poke } = m;
  if (!(poke.ataques || []).some(Boolean)) return [];
  const huecos = huecosLibres(poke, contexto);
  const enSuMejorHueco = (ataque, datos) => {
    let mejor = null;
    for (const hueco of huecos) {
      const cuanto = sube(i, conAtaqueEn(poke, hueco, ataque));
      if (!mejor || cuanto.equipo + cuanto.el / 100 > mejor.cuanto.equipo + mejor.cuanto.el / 100) {
        mejor = { poke, ...datos, quita: poke.ataques[hueco] || null, cuanto };
      }
    }
    return mejor ? [mejor] : [];
  };
  if (puede && puede(poke, contexto.topeNivel)) {
    return nuevosDe(poke, puede, luego, contexto).flatMap((o) => enSuMejorHueco(o.ataque, { que: o.maquina ? "mt" : "nivel", ...o }));
  }
  // Sin saber qué aprende: solo el tipo que le vendría bien, para cuando encuentre uno
  if (!luego) return [];
  const { gen } = contexto;
  const yo = combatienteDe(poke, contexto.familias);
  const mejor = statEnCombate(yo, 1, { gen }).valor >= statEnCombate(yo, 3, { gen }).valor ? "fisico" : "especial";
  return tiposDeGen(gen).flatMap((tipo) => {
    const clase = gen === 3 ? claseEnTercera(tipo) : mejor;
    return enSuMejorHueco({ id: -1, es: "", en: "", tipo, categoria: clase === "fisico" ? "Físico" : "Especial", potencia: 80 }, { que: "ataque", tipo, clase });
  });
}

// Su evolución: la que puede ya o, si no, la que podrá al pasar del level cap o al conseguir su objeto (luego)
//   -> null o { evolucion, nivel (solo si es de más adelante), objeto (la clave del que hace falta), loTengo }, y luego
function evolucionPara(m, contexto) {
  const ya = mejorEvolucion(m, contexto);
  const { topeNivel, tengo } = contexto;
  const evolucion = ya || (topeNivel || tengo ? mejorEvolucion(m, { ...contexto, topeNivel: null, tengo: null }) : null);
  if (!evolucion) return { sugerencia: null, luego: false };
  const { nivel, objetos } = evolucion;
  const suyo = (objetos || []).find((o) => tengo && tengo.has(o));
  // Por nivel mejor que con el objeto, si ya se puede y no se tiene (o no se podrá de otra forma)
  const porNivel = nivel > 0 && !suyo && (!ya || !objetos || !topeNivel || nivel <= topeNivel);
  const sugerencia = {
    poke: m.poke, que: "evolucion", evolucion: evolucion.poke, nivel: !ya && porNivel ? nivel : 0,
    objeto: objetos && !porNivel ? suyo || objetos[0] : null, loTengo: Boolean(suyo)
  };
  return { sugerencia, evolucion, luego: !ya };
}

// Las sugerencias, de una lista para la ventana: [{ poke, que: "objeto" | "mt" | "nivel" | "ataque" | "evolucion", ... }]
//   objeto: { objeto, mochila, cambia }    mt: { maquina, ataque, quita }    evolucion: { evolucion, nivel?, objeto?, loTengo }
//   nivel: { ataque, nivel, sabe (ya pasó de ese nivel: que lo recuerde), quita }    ataque: { tipo, clase, quita }
//   quita: el ataque que sale (null: va a un hueco libre)
//   sube: la nota del equipo (sin él, en la ficha de uno solo); subeEl: la suya

// Lo que más subiría la nota de uno por su cuenta, sin mirar el equipo (la ficha de «Buscar equipo»)
//   -> { ahora: lo que se puede hacer ya, luego: lo de más adelante }, de lo que más sube a lo que menos
const MINIMA_SUYA = 1;
const MAX_DE_CADA = 3;
const MAX_LUEGO_SUYAS = 3;

export function mejorasDe(m, contexto, objetos, { puede = null } = {}) {
  const sube = (i, otro) => {
    const el = analizarPokemon(otro, contexto).nota - m.nota;
    return { equipo: el, el };
  };
  const datos = { contexto, puede, sube };
  const plano = ({ cuanto, ...s }) => ({ ...s, subeEl: cuanto.el });
  const ordenar = (lista) => lista.filter((s) => s.subeEl >= MINIMA_SUYA).sort((a, b) => b.subeEl - a.subeEl);
  const deObjeto = ordenar(objetosPara(m, 0, objetos, datos)
    .map(({ o, cuanto, cambia }) => ({ poke: m.poke, que: "objeto", objeto: o.objeto, mochila: Boolean(o.mochila), cambia, subeEl: cuanto.el })));
  const deAtaque = (luego) => ordenar(ataquesPara(m, 0, luego, datos).map(plano));
  const { sugerencia, evolucion, luego } = evolucionPara(m, contexto);
  const evo = sugerencia ? [{ ...sugerencia, subeEl: evolucion.sube }] : [];
  return {
    ahora: ordenar([...(luego ? [] : evo), ...deObjeto.slice(0, MAX_DE_CADA), ...deAtaque(false).slice(0, MAX_DE_CADA)]),
    // (la evolución, siempre)
    luego: ordenar([...(luego ? evo : []), ...deAtaque(true).slice(0, MAX_LUEGO_SUYAS - (luego ? evo.length : 0))])
  };
}

// Lo que más subiría la nota del equipo cambiando una sola cosa a uno de sus Pokémon: un objeto de los que hay (cada
// uno a uno solo, o a tantos como haya en la mochila), un ataque de los que se puede poner o su evolución.
//   miembros: lo que da analizarPokemon de cada uno; contexto: el mismo
//   objetos: [{ objeto: { id, es, en }, cantidad, mochila }], de la mochila de la partida o, si no se sabe,
//     OBJETOS_HABITUALES con mochila: false
//   clausulaObjetos: no sugerir uno que ya lleva otro del equipo, ni el mismo a dos
//   puede(poke, tope): los ataques que se puede poner cada uno (./aprende.js), o null si no se sabe
//   -> { ahora, luego }, de lo que más sube a lo que menos (como mejorasDe, con «sube»)
export function sugerirMejoras(miembros, contexto, objetos, { clausulaObjetos = false, puede = null } = {}) {
  const base = cuentasEquipo(miembros).nota;
  const con = (i, otro) => cuentasEquipo(miembros.map((m, j) => (j === i ? otro : m))).nota - base;
  const sube = (i, poke) => {
    const otro = analizarPokemon(poke, contexto);
    return { equipo: con(i, otro), el: otro.nota - miembros[i].nota };
  };
  const datos = { contexto, puede, sube };
  const ahora = [];
  const luego = [];

  // Objetos: lo que sube cada uno en cada Pokémon y, de más a menos, uno por Pokémon. Sin mochila (o con la
  // cláusula), el que ya lleva otro no está libre
  const llevan = new Set(miembros.map((m) => clave(m.poke.objeto && m.poke.objeto.en)));
  const sirve = (k, o) => !llevan.has(k) || (o.mochila && !clausulaObjetos);
  const posibles = miembros
    .flatMap((m, i) => objetosPara(m, i, objetos, { ...datos, sirve }).map((s) => ({ ...s, i })))
    .filter((s) => s.cuanto.equipo >= MINIMO_MEJORA)
    .sort((a, b) => b.cuanto.equipo - a.cuanto.equipo);
  const usados = new Map();
  const conObjeto = new Set();
  for (const { i, o, cuanto, cambia } of posibles) {
    const k = clave(o.objeto.en);
    if (conObjeto.has(i) || (usados.get(k) || 0) >= (clausulaObjetos ? 1 : o.cantidad || 1)) continue;
    conObjeto.add(i);
    usados.set(k, (usados.get(k) || 0) + 1);
    ahora.push({ poke: miembros[i].poke, que: "objeto", objeto: o.objeto, mochila: Boolean(o.mochila), cambia, sube: cuanto.equipo, subeEl: cuanto.el });
  }

  // Ataques: el mejor cambio de cada Pokémon. Vale si sube el equipo o, sin bajarlo, si sube él (un moveset mejor
  // aunque el suyo ya sea bueno)
  miembros.forEach((m, i) => {
    for (const [lista, despues] of [[ahora, false], [luego, true]]) {
      const [mejor] = ataquesPara(m, i, despues, datos)
        .filter(({ cuanto }) => cuanto.equipo >= MINIMO_MEJORA || (cuanto.equipo >= 0 && cuanto.el >= MINIMO_MT_SUYO))
        .sort((a, b) => b.cuanto.equipo + b.cuanto.el / 100 - a.cuanto.equipo - a.cuanto.el / 100);
      if (!mejor) continue;
      const { cuanto, ...s } = mejor;
      lista.push({ ...s, sube: cuanto.equipo, subeEl: cuanto.el });
    }
  });

  // Evolucionar: si con su evolución su nota sube bastante (y la del equipo no baja)
  miembros.forEach((m, i) => {
    const { sugerencia, evolucion, luego: despues } = evolucionPara(m, contexto);
    if (!sugerencia) return;
    const equipo = con(i, evolucion.analisis);
    if (equipo >= 0) (despues ? luego : ahora).push({ ...sugerencia, sube: equipo, subeEl: evolucion.sube });
  });

  const ordenar = (lista) => lista.sort((a, b) => b.sube - a.sube || b.subeEl - a.subeEl);
  return { ahora: ordenar(ahora), luego: ordenar(luego) };
}
