// La fórmula de daño de los juegos (de la 3ª generación en adelante), con los redondeos de
// Showdown. Sin pantalla: la usan js/calculadora/index.js y js/equipos/analisis.js.
//
//   combatiente: { especie (número de la Pokédex), stats: [6] (las finales, ver
//                  equipos/entreno.js), nivel, tipos, etapas: [6] (−6..+6), objeto y
//                  habilidad ({ es, en } o null), quemado, paralizado, ps (% que le quedan) }
//   ataque:      { tipo, potencia, clase: "fisico" | "especial", contacto?, punetazo?,
//                  mordisco?, pulso?, sonido?, secundario? (ver ./ataques.js) }
//   campo:       { clima: "" | "sol" | "lluvia" | "arena" | "nieve", reflejo, luz, critico,
//                  terreno: "" | "electrico" | "hierba" | "psiquico" | "niebla" (desde la 6ª),
//                  rocas: hay Trampa Rocas y puas: las capas de Púas (0..3) donde entra el defensor (danioAlEntrar),
//                  gen: la generación del juego (sin ella, las reglas de hoy), numeros: la del crítico y la
//                  parálisis, si es otra (Negro 2 / Blanco 2 con «Más generaciones») }
//
// Lo que cambia con la generación: la tabla de tipos, el crítico (×2 hasta la 5ª), la parálisis (¼ de la
// Velocidad hasta la 6ª), Explosión (hasta la 4ª, contra la mitad de la Defensa), la nieve, el orden de las
// cuentas en la 3ª y la 4ª, y algunos objetos y habilidades (aquí, con «gen»). Los datos de los ataques y de
// los Pokémon de cada generación los pone ./generaciones.js. Está comprobado contra el motor de Showdown de
// la web (js/lucha/motor.js), que lleva las reglas de todas.
//
// Lo que se tiene en cuenta: STAB, tipos, crítico, quemadura, etapas de estadística, clima,
// Reflejo y Pantalla de luz, los objetos que cambian el daño o la velocidad (efectoObjeto) y
// las habilidades que lo hacen (HABILIDADES).

import { multiplicador } from "../comun/efectividad.js";
import { tiposEs } from "../comun/tipos.js";
import { t, nombre } from "../comun/idioma.js";

const TIPOS = Object.keys(tiposEs);

// ---------- Objetos ----------

// El nombre en inglés, sin espacios ni signos: «Never-Melt Ice» -> «nevermeltice». Se apuntan las ya hechas:
// analizar un equipo la pide miles de veces, casi siempre con los mismos nombres
const claves = new Map();

export function clave(nombre) {
  let k = claves.get(nombre);
  if (k === undefined) claves.set(nombre, (k = String(nombre || "").toLowerCase().replace(/[^a-z]/g, "")));
  return k;
}

// ×1,2 a los ataques de un tipo
const DE_TIPO = {
  silkscarf: "normal", charcoal: "fire", flameplate: "fire", mysticwater: "water", splashplate: "water",
  seaincense: "water", waveincense: "water", magnet: "electric", zapplate: "electric", miracleseed: "grass",
  meadowplate: "grass", roseincense: "grass", nevermeltice: "ice", icicleplate: "ice", blackbelt: "fighting",
  fistplate: "fighting", poisonbarb: "poison", toxicplate: "poison", softsand: "ground", earthplate: "ground",
  sharpbeak: "flying", skyplate: "flying", twistedspoon: "psychic", mindplate: "psychic", oddincense: "psychic",
  silverpowder: "bug", insectplate: "bug", hardstone: "rock", stoneplate: "rock", rockincense: "rock",
  spelltag: "ghost", spookyplate: "ghost", dragonfang: "dragon", dracoplate: "dragon", blackglasses: "dark",
  dreadplate: "dark", metalcoat: "steel", ironplate: "steel", fairyfeather: "fairy", pixieplate: "fairy"
};

// ×½ a un ataque súper eficaz de su tipo (la Chilan, a cualquier ataque Normal)
const BAYAS = {
  occaberry: "fire", passhoberry: "water", wacanberry: "electric", rindoberry: "grass", yacheberry: "ice",
  chopleberry: "fighting", kebiaberry: "poison", shucaberry: "ground", cobaberry: "flying",
  payapaberry: "psychic", tangaberry: "bug", chartiberry: "rock", kasibberry: "ghost", habanberry: "dragon",
  colburberry: "dark", babiriberry: "steel", roseliberry: "fairy", chilanberry: "normal"
};

// Los de un Pokémon concreto: [especies, efecto]
const DE_POKEMON = {
  lightball: [[25], { stats: { 1: 2, 3: 2 }, texto: "Ataque y At. Esp. ×2" }],
  thickclub: [[104, 105], { stats: { 1: 2 }, texto: "Ataque ×2" }],
  deepseatooth: [[366], { stats: { 3: 2 }, texto: "At. Esp. ×2" }],
  deepseascale: [[366], { stats: { 4: 2 }, texto: "Def. Esp. ×2" }],
  souldew: [[380, 381], { potencia: 4915 / 4096, tipos: ["psychic", "dragon"], texto: "Psíquico y Dragón ×1,2" }],
  adamantorb: [[483], { potencia: 4915 / 4096, tipos: ["steel", "dragon"], texto: "Acero y Dragón ×1,2" }],
  lustrousorb: [[484], { potencia: 4915 / 4096, tipos: ["water", "dragon"], texto: "Agua y Dragón ×1,2" }],
  griseousorb: [[487], { potencia: 4915 / 4096, tipos: ["ghost", "dragon"], texto: "Fantasma y Dragón ×1,2" }],
  wellspringmask: [[1017], { potencia: 4915 / 4096, texto: "Daño ×1,2" }],
  hearthflamemask: [[1017], { potencia: 4915 / 4096, texto: "Daño ×1,2" }],
  cornerstonemask: [[1017], { potencia: 4915 / 4096, texto: "Daño ×1,2" }]
};

const OTROS = {
  choiceband: { stats: { 1: 1.5 }, texto: "Ataque ×1,5" },
  choicespecs: { stats: { 3: 1.5 }, texto: "At. Esp. ×1,5" },
  choicescarf: { stats: { 5: 1.5 }, texto: "Velocidad ×1,5" },
  assaultvest: { stats: { 4: 1.5 }, texto: "Def. Esp. ×1,5" },
  eviolite: { stats: { 2: 1.5, 4: 1.5 }, texto: "Defensas ×1,5" },
  ironball: { stats: { 5: 0.5 }, texto: "Velocidad ×½" },
  machobrace: { stats: { 5: 0.5 }, texto: "Velocidad ×½" },
  powerweight: { stats: { 5: 0.5 }, texto: "Velocidad ×½" },
  powerbracer: { stats: { 5: 0.5 }, texto: "Velocidad ×½" },
  powerbelt: { stats: { 5: 0.5 }, texto: "Velocidad ×½" },
  powerlens: { stats: { 5: 0.5 }, texto: "Velocidad ×½" },
  powerband: { stats: { 5: 0.5 }, texto: "Velocidad ×½" },
  poweranklet: { stats: { 5: 0.5 }, texto: "Velocidad ×½" },
  muscleband: { potencia: 4505 / 4096, clase: "fisico", texto: "Físicos ×1,1" },
  wiseglasses: { potencia: 4505 / 4096, clase: "especial", texto: "Especiales ×1,1" },
  lifeorb: { final: 5324 / 4096, texto: "Daño ×1,3" },
  expertbelt: { final: 4915 / 4096, superEficaz: true, texto: "Súper eficaz ×1,2" },
  focussash: { banda: true, texto: "Aguanta con 1 PS" }
};

// Los que hacían otra cosa hasta una generación: [la última en que era así, especies, efecto]
const DE_POKEMON_ANTES = {
  lightball: [3, [25], { stats: { 3: 2 }, texto: "At. Esp. ×2" }],
  souldew: [6, [380, 381], { stats: { 3: 1.5, 4: 1.5 }, texto: "At. Esp. y Def. Esp. ×1,5" }]
};

// Los textos, en el idioma de la web
for (const efecto of Object.values(OTROS)) efecto.texto = t(efecto.texto);
for (const [, efecto] of Object.values(DE_POKEMON)) efecto.texto = t(efecto.texto);
for (const [, , efecto] of Object.values(DE_POKEMON_ANTES)) efecto.texto = t(efecto.texto);

// Lo que hace un objeto en un Pokémon (null si no cambia nada que se calcule aquí):
//   { texto, stats?: { índice: ×}, potencia?: ×, ataque?: × (al Ataque o At. Esp.), tipos?: [], clase?,
//     final?: ×, superEficaz?, baya?: tipo, banda? }
const efectos = new Map(); // los ya mirados (por lo mismo que las claves)

export function efectoObjeto(objeto, especie, gen = null) {
  if (!objeto) return null;
  const k = clave(objeto.en);
  const cual = `${k}|${especie}|${gen}`;
  if (!efectos.has(cual)) efectos.set(cual, mirarEfecto(k, especie, gen));
  return efectos.get(cual);
}

function mirarEfecto(k, especie, gen) {
  if (OTROS[k]) return OTROS[k];
  // En la 3ª generación, los de un tipo subían la estadística, y menos
  if (DE_TIPO[k] && gen === 3) {
    const flojo = k === "seaincense";
    return { ataque: flojo ? 1.05 : 1.1, tipos: [DE_TIPO[k]], texto: t(flojo ? "{tipo} ×1,05" : "{tipo} ×1,1", { tipo: tiposEs[DE_TIPO[k]] }) };
  }
  if (DE_TIPO[k]) return { potencia: 4915 / 4096, tipos: [DE_TIPO[k]], texto: t("{tipo} ×1,2", { tipo: tiposEs[DE_TIPO[k]] }) };
  if (BAYAS[k]) return { baya: BAYAS[k], texto: t("{tipo} ×½", { tipo: tiposEs[BAYAS[k]] }) };
  const gema = k.match(/^(\w+)gem$/);
  if (gema && TIPOS.includes(gema[1]) && gen === 5) return { potencia: 1.5, tipos: [gema[1]], texto: t("{tipo} ×1,5", { tipo: tiposEs[gema[1]] }) };
  if (gema && TIPOS.includes(gema[1])) return { potencia: 5325 / 4096, tipos: [gema[1]], texto: t("{tipo} ×1,3", { tipo: tiposEs[gema[1]] }) };
  if (DE_POKEMON_ANTES[k] && gen && gen <= DE_POKEMON_ANTES[k][0]) {
    const [, especies, efecto] = DE_POKEMON_ANTES[k];
    return especies.includes(especie) ? efecto : null;
  }
  if (DE_POKEMON[k]) {
    const [especies, efecto] = DE_POKEMON[k];
    return especies.includes(especie) ? efecto : null;
  }
  return null;
}

// ---------- Habilidades ----------

// Las que se tienen en cuenta, con lo que hacen (sale al lado de su nombre)
const HABILIDADES = {
  hugepower: "Ataque ×2", purepower: "Ataque ×2", hustle: "Ataque ×1,5", gorillatactics: "Ataque ×1,5",
  guts: "Con estado: Ataque ×1,5", solarpower: "Con sol: At. Esp. ×1,5",
  blaze: "Con ⅓ de PS: Fuego ×1,5", overgrow: "Con ⅓ de PS: Planta ×1,5",
  torrent: "Con ⅓ de PS: Agua ×1,5", swarm: "Con ⅓ de PS: Bicho ×1,5",
  technician: "Potencia 60 o menos ×1,5", adaptability: "STAB ×2", toughclaws: "Contacto ×1,3",
  ironfist: "Puñetazos ×1,2", strongjaw: "Mordiscos ×1,5", megalauncher: "Pulsos ×1,5",
  punkrock: "Sonido ×1,3 (y recibe ×½)", sandforce: "Con arena: Roca, Tierra y Acero ×1,3",
  steelworker: "Acero ×1,5", steelyspirit: "Acero ×1,5", transistor: "Eléctrico ×1,3",
  dragonsmaw: "Dragón ×1,5", rockypayload: "Roca ×1,5", sheerforce: "Con efecto extra ×1,3",
  aerilate: "Normal → Volador ×1,2", pixilate: "Normal → Hada ×1,2",
  refrigerate: "Normal → Hielo ×1,2", galvanize: "Normal → Eléctrico ×1,2", normalize: "Todo → Normal ×1,2",
  tintedlens: "Poco eficaz ×2", sniper: "Crítico ×2,25", scrappy: "Normal y Lucha dan a Fantasma",
  moldbreaker: "Ignora la habilidad rival", teravolt: "Ignora la habilidad rival", turboblaze: "Ignora la habilidad rival",
  swiftswim: "Con lluvia: Velocidad ×2", chlorophyll: "Con sol: Velocidad ×2",
  sandrush: "Con arena: Velocidad ×2", slushrush: "Con nieve: Velocidad ×2", quickfeet: "Con estado: Velocidad ×1,5",
  thickfat: "Recibe Fuego y Hielo ×½", heatproof: "Recibe Fuego ×½", waterbubble: "Agua ×2 y recibe Fuego ×½",
  purifyingsalt: "Recibe Fantasma ×½", levitate: "Inmune a Tierra", eartheater: "Inmune a Tierra",
  flashfire: "Inmune a Fuego", wellbakedbody: "Inmune a Fuego", waterabsorb: "Inmune a Agua",
  stormdrain: "Inmune a Agua", dryskin: "Inmune a Agua; recibe Fuego ×1,25", voltabsorb: "Inmune a Eléctrico",
  lightningrod: "Inmune a Eléctrico", motordrive: "Inmune a Eléctrico", sapsipper: "Inmune a Planta",
  wonderguard: "Solo le daña lo súper eficaz", filter: "Recibe súper eficaz ×¾", solidrock: "Recibe súper eficaz ×¾",
  prismarmor: "Recibe súper eficaz ×¾", multiscale: "Con todos los PS: recibe ×½",
  shadowshield: "Con todos los PS: recibe ×½", furcoat: "Defensa ×2", icescales: "Recibe especiales ×½",
  fluffy: "Recibe contacto ×½ y Fuego ×2", marvelscale: "Con estado: Defensa ×1,5",
  rivalry: "Mismo género ×1,25; contrario ×0,75",
  surgesurfer: "Con campo eléctrico: Velocidad ×2", grasspelt: "Con campo de hierba: Defensa ×1,5",
  hadronengine: "Con campo eléctrico: At. Esp. ×1,33"
};
for (const habilidad of Object.keys(HABILIDADES)) HABILIDADES[habilidad] = t(HABILIDADES[habilidad]);

// Las que hacían otra cosa (o nada) hasta una generación: [la última en que era así, texto]
const HABILIDADES_ANTES = {
  sniper: [5, "Crítico ×3"], aerilate: [6, "Normal → Volador ×1,3"], pixilate: [6, "Normal → Hada ×1,3"],
  refrigerate: [6, "Normal → Hielo ×1,3"], normalize: [6, "Todo → Normal"], transistor: [8, "Eléctrico ×1,5"],
  lightningrod: [4, ""], stormdrain: [4, ""], slushrush: [8, "Con granizo: Velocidad ×2"]
};
for (const antes of Object.values(HABILIDADES_ANTES)) antes[1] = antes[1] && t(antes[1]);

// El texto de una por su clave (undefined: no cuenta)
function textoDe(k, gen) {
  const antes = HABILIDADES_ANTES[k];
  return antes && gen && gen <= antes[0] ? antes[1] : HABILIDADES[k];
}

// Lo que hace una habilidad, si cuenta para el cálculo ("" si no)
export function textoHabilidad(habilidad, gen = null) {
  return (habilidad && textoDe(clave(habilidad.en), gen)) || "";
}

const ROMPEMOLDES = ["moldbreaker", "teravolt", "turboblaze"];
const IRROMPIBLES = ["shadowshield", "prismarmor"]; // estas cuentan aunque el otro tenga Rompemoldes
const CAMBIAN_TIPO = { aerilate: "flying", pixilate: "fairy", refrigerate: "ice", galvanize: "electric" };
const CON_POCA_VIDA = { blaze: "fire", overgrow: "grass", torrent: "water", swarm: "bug" };
const EXPLOSIONES = [120, 153];
const VELOCIDAD_CLIMA = { swiftswim: "lluvia", chlorophyll: "sol", sandrush: "arena", slushrush: "nieve" };
const INMUNIDADES = {
  levitate: "ground", eartheater: "ground", flashfire: "fire", wellbakedbody: "fire", waterabsorb: "water",
  stormdrain: "water", dryskin: "water", voltabsorb: "electric", lightningrod: "electric",
  motordrive: "electric", sapsipper: "grass"
};

// ---------- Campos (terrenos) y trampas de entrada ----------

// Toca el suelo: los campos, las Púas y Terremoto en campo de hierba solo cuentan para los que lo tocan
export function tocaElSuelo(c) {
  const objeto = clave(c.objeto && c.objeto.en);
  if (objeto === "ironball") return true;
  return !(c.tipos || []).includes("flying") && clave(c.habilidad && c.habilidad.en) !== "levitate" && objeto !== "airballoon";
}

const TIPO_DEL_CAMPO = { electrico: "electric", hierba: "grass", psiquico: "psychic" };
const NOMBRES_CAMPOS = { electrico: "Campo eléctrico", hierba: "Campo de hierba", psiquico: "Campo psíquico", niebla: "Campo de niebla" };
export const nombreCampo = (terreno) => t(NOMBRES_CAMPOS[terreno]);

// Los que cambian con un campo (ids de PokeAPI): Terremoto, Magnitud y Terratemblor, flojos en el de hierba...
const SACUDEN = [89, 222, 523];
const VASTA_FUERZA = 797, BRUMA_EXPLOSIVA = 802, ALTO_VOLTAJE = 804, PULSO_CAMPO = 805, PSICOHOJAS = 875;
const TIPO_PULSO = { electrico: "electric", hierba: "grass", psiquico: "psychic", niebla: "fairy" };

// Lo que pierde alguien al entrar con Trampa Rocas o Púas en su lado, en PS: { total, partes: [{ nombre, ps }] }
const PUAS = [0, 1 / 8, 1 / 6, 1 / 4];

export function danioAlEntrar(c, campo = {}) {
  const nada = { total: 0, partes: [] };
  if (!campo.rocas && !campo.puas) return nada;
  if (clave(c.habilidad && c.habilidad.en) === "magicguard" || clave(c.objeto && c.objeto.en) === "heavydutyboots") return nada;
  const psMax = c.stats[0];
  const partes = [];
  if (campo.rocas) partes.push({ nombre: t("Trampa Rocas"), ps: Math.max(1, Math.floor((psMax * multiplicador("rock", c.tipos || [], campo.gen || 9)) / 8)) });
  if (campo.puas && tocaElSuelo(c)) partes.push({ nombre: t("Púas"), ps: Math.max(1, Math.floor(psMax * PUAS[campo.puas])) });
  return { total: partes.reduce((suma, parte) => suma + parte.ps, 0), partes };
}

// ---------- Fórmula ----------

// Etapas: +1 = ×1,5, +2 = ×2... y −1 = ×2/3, −2 = ×1/2...
export function multiplicadorEtapa(etapa) {
  return etapa >= 0 ? (2 + etapa) / 2 : 2 / (2 - etapa);
}

// Redondeo de los juegos: a partir de ,5 exacto hacia abajo
function redondear(x) {
  return x % 1 > 0.5 ? Math.ceil(x) : Math.floor(x);
}

// Una estadística tal y como está en el combate: con su etapa, el objeto (Cinta Elección,
// Pañuelo...), la habilidad (Potencia, Ímpetu Arena con arena...), el clima (la Def. Esp. de
// los Roca con arena...) y la parálisis. La usan la fórmula y lo que se pinta, para que los
// números sean los mismos.
//   opciones: { etapa (si no, la suya), sinHabilidad (el rival tiene Rompemoldes) }
//   -> { valor, cambios: [textos de lo que la ha cambiado, sin contar la etapa] }
export function statEnCombate(c, i, campo = {}, { etapa = (c.etapas || [])[i] || 0, sinHabilidad = false } = {}) {
  const cambios = [];
  const gen = campo.gen || 9;
  let valor = Math.floor(c.stats[i] * multiplicadorEtapa(i ? etapa : 0));

  const objeto = efectoObjeto(c.objeto, c.especie, gen);
  if (objeto && objeto.stats && objeto.stats[i]) {
    valor = redondear(valor * objeto.stats[i]);
    cambios.push(`${nombre(c.objeto)} (${objeto.texto})`);
  }

  const habilidad = sinHabilidad ? "" : clave(c.habilidad && c.habilidad.en);
  const conEstado = Boolean(c.quemado || c.paralizado);
  let porHabilidad = 1;
  const cuenta = (cumple, factor) => {
    if (!cumple) return;
    porHabilidad *= factor;
    cambios.push(`${nombre(c.habilidad)} (${textoDe(habilidad, gen)})`);
  };
  cuenta(i === 1 && (habilidad === "hugepower" || habilidad === "purepower"), 2);
  cuenta(i === 1 && (habilidad === "hustle" || habilidad === "gorillatactics"), 1.5);
  cuenta(i === 1 && habilidad === "guts" && conEstado, 1.5);
  cuenta(i === 3 && habilidad === "solarpower" && campo.clima === "sol", 1.5);
  cuenta(i === 3 && habilidad === "hadronengine" && campo.terreno === "electrico", 5461 / 4096);
  cuenta(i === 2 && habilidad === "furcoat", 2);
  cuenta(i === 2 && habilidad === "grasspelt" && campo.terreno === "hierba", 1.5);
  cuenta(i === 2 && habilidad === "marvelscale" && conEstado, 1.5);
  cuenta(i === 5 && VELOCIDAD_CLIMA[habilidad] && VELOCIDAD_CLIMA[habilidad] === campo.clima, 2);
  cuenta(i === 5 && habilidad === "surgesurfer" && campo.terreno === "electrico", 2);
  cuenta(i === 5 && habilidad === "quickfeet" && conEstado, 1.5);
  if (porHabilidad !== 1) valor = Math.max(1, redondear(valor * porHabilidad));

  const tipos = c.tipos || [];
  if (i === 4 && campo.clima === "arena" && gen >= 4 && tipos.includes("rock")) {
    valor = Math.floor(valor * 1.5);
    cambios.push(t("Arena: Def. Esp. ×1,5"));
  }
  // (hasta la 8ª, el granizo no subía nada)
  if (i === 2 && campo.clima === "nieve" && gen >= 9 && tipos.includes("ice")) {
    valor = Math.floor(valor * 1.5);
    cambios.push(t("Nieve: Defensa ×1,5"));
  }
  // Con Pies Rápidos, la parálisis no le frena
  if (i === 5 && c.paralizado && habilidad !== "quickfeet") {
    const mitad = (campo.numeros || gen) >= 7;
    valor = Math.floor(valor / (mitad ? 2 : 4));
    cambios.push(mitad ? t("Paralizado: Velocidad ×½") : t("Paralizado: Velocidad ×¼"));
  }
  return { valor: Math.max(1, valor), cambios };
}

// Si la habilidad de «c» no cuenta porque el rival tiene Rompemoldes (o Turbollama, Terravoltaje)
export function habilidadAnulada(c, rival, gen = null) {
  const suya = clave(c && c.habilidad && c.habilidad.en);
  const delRival = clave(rival && rival.habilidad && rival.habilidad.en);
  return ROMPEMOLDES.includes(delRival) && Boolean(textoDe(suya, gen)) && !IRROMPIBLES.includes(suya);
}

// La velocidad de verdad, para saber quién ataca antes
export function velocidad(c, campo = {}) {
  return statEnCombate(c, 5, campo).valor;
}

// Las 16 tiradas posibles (del 85% al 100%), de menor a mayor, y lo que ha influido:
//   { tiradas, efectividad, stab, extras: [textos de lo que ha contado: objetos, clima...] }
export function calcularDanio(atacante, defensor, ataqueElegido, campo = {}) {
  const gen = campo.gen || 9;
  const extras = [];
  const apuntar = (texto) => {
    if (!extras.includes(texto)) extras.push(texto);
  };

  // Habilidades (la del defensor no cuenta si el atacante tiene Rompemoldes)
  const habA = clave(atacante.habilidad && atacante.habilidad.en);
  let habD = clave(defensor.habilidad && defensor.habilidad.en);
  const usaA = () => apuntar(`${nombre(atacante.habilidad)} (${textoDe(habA, gen)})`);
  const usaD = () => apuntar(`${nombre(defensor.habilidad)} (${textoDe(habD, gen)})`);
  if (ROMPEMOLDES.includes(habA) && textoDe(habD, gen) && !IRROMPIBLES.includes(habD)) {
    apuntar(t("{habilidad}: no cuenta {otra}", { habilidad: nombre(atacante.habilidad), otra: nombre(defensor.habilidad) }));
    habD = "";
  }

  // Piel Celeste y compañía: los de tipo Normal pasan a ser de otro tipo (y más fuertes)
  const ataque = { ...ataqueElegido };
  let potenciaHabilidad = 1;
  const terreno = gen >= 6 && campo.terreno ? campo.terreno : "";
  const enSueloA = Boolean(terreno) && tocaElSuelo(atacante);
  const enSueloD = Boolean(terreno) && tocaElSuelo(defensor);
  // Pulso de Campo: del tipo del campo y el doble de fuerte (si el que lo usa toca el suelo)
  if (ataque.id === PULSO_CAMPO && enSueloA) {
    ataque.tipo = TIPO_PULSO[terreno];
    ataque.potencia *= 2;
    apuntar(t("{campo} ×2", { campo: nombreCampo(terreno) }));
  }
  if (ataque.id === ALTO_VOLTAJE && terreno === "electrico" && enSueloD) {
    ataque.potencia *= 2;
    apuntar(t("{campo} ×2", { campo: nombreCampo(terreno) }));
  }
  if ((CAMBIAN_TIPO[habA] && ataque.tipo === "normal") || habA === "normalize") {
    ataque.tipo = CAMBIAN_TIPO[habA] || "normal";
    potenciaHabilidad *= gen >= 7 ? 4915 / 4096 : habA === "normalize" ? 1 : 5325 / 4096;
    usaA();
  }

  const fisico = ataque.clase === "fisico";
  const iAtaque = fisico ? 1 : 3;
  const iDefensa = fisico ? 2 : 4;
  const critico = Boolean(campo.critico);
  const tiposD = defensor.tipos || [];

  let efectividad = multiplicador(ataque.tipo, tiposD, gen);
  if (habA === "scrappy" && ["normal", "fighting"].includes(ataque.tipo) && tiposD.includes("ghost")) {
    efectividad = multiplicador(ataque.tipo, tiposD.filter((t) => t !== "ghost"), gen);
    usaA();
  }
  // (Pararrayos y Colector, hasta la 4ª, no hacían inmune)
  if ((INMUNIDADES[habD] === ataque.tipo && textoDe(habD, gen)) || (habD === "wonderguard" && efectividad > 0 && efectividad <= 1)) {
    efectividad = 0;
    usaD();
  }
  // El campo psíquico protege de los ataques con prioridad a los que tocan el suelo
  if (terreno === "psiquico" && ataque.prioridad > 0 && enSueloD && efectividad) {
    efectividad = 0;
    apuntar(t("El campo psíquico para los ataques con prioridad"));
  }
  const stab = (atacante.tipos || []).includes(ataque.tipo);

  if (!ataque.potencia || efectividad === 0) {
    return { tiradas: new Array(16).fill(0), efectividad, stab, extras };
  }

  const objetoA = efectoObjeto(atacante.objeto, atacante.especie, gen);
  const objetoD = efectoObjeto(defensor.objeto, defensor.especie, gen);
  const cuenta = (objeto, efecto) => apuntar(`${nombre(objeto)} (${efecto.texto})`);

  // El crítico no hace caso de las bajadas del atacante ni de las subidas del defensor
  let etapaA = (atacante.etapas || [])[iAtaque] || 0;
  let etapaD = (defensor.etapas || [])[iDefensa] || 0;
  if (critico) {
    etapaA = Math.max(0, etapaA);
    etapaD = Math.min(0, etapaD);
  }

  // Ataque (o At. Esp.): la estadística como está en combate (etapa, objeto, Potencia...) y
  // lo que depende del tipo del ataque (Mar Llamas, Acero Templado...) o del rival (Sebo...)
  const statA = statEnCombate(atacante, iAtaque, campo, { etapa: etapaA });
  statA.cambios.forEach(apuntar);
  let A = statA.valor;
  let modA = 1;
  const subeA = (cumple, factor) => {
    if (!cumple) return;
    modA *= factor;
    usaA();
  };
  // (hasta la 4ª, Mar Llamas y Sebo cambiaban la potencia: está más abajo)
  const conPocaVida = CON_POCA_VIDA[habA] === ataque.tipo && (atacante.ps ?? 100) <= 100 / 3;
  subeA(gen >= 5 && conPocaVida, 1.5);
  subeA(habA === "steelworker" && ataque.tipo === "steel", 1.5);
  subeA(habA === "dragonsmaw" && ataque.tipo === "dragon", 1.5);
  subeA(habA === "rockypayload" && ataque.tipo === "rock", 1.5);
  subeA(habA === "transistor" && ataque.tipo === "electric", gen >= 9 ? 5325 / 4096 : 1.5);
  subeA(habA === "waterbubble" && ataque.tipo === "water", 2);
  const bajaA = (cumple) => {
    if (!cumple) return;
    modA *= 0.5;
    usaD();
  };
  const conSebo = habD === "thickfat" && (ataque.tipo === "fire" || ataque.tipo === "ice");
  bajaA(gen >= 5 && conSebo);
  bajaA(((habD === "heatproof" && gen >= 9) || habD === "waterbubble") && ataque.tipo === "fire");
  bajaA(habD === "purifyingsalt" && ataque.tipo === "ghost");
  if (objetoA && objetoA.ataque && objetoA.tipos.includes(ataque.tipo)) {
    modA *= objetoA.ataque;
    cuenta(atacante.objeto, objetoA);
  }
  if (modA !== 1) A = Math.max(1, redondear(A * modA));

  // Defensa (o Def. Esp.): como está en combate (etapa, objeto, clima, Pelaje Recio...)
  const statD = statEnCombate(defensor, iDefensa, campo, { etapa: etapaD, sinHabilidad: !habD });
  statD.cambios.forEach(apuntar);
  let D = statD.valor;
  // Autodestrucción y Explosión, hasta la 4ª, como si el otro tuviera la mitad de Defensa
  if (gen <= 4 && EXPLOSIONES.includes(ataque.id)) {
    D = Math.max(1, Math.floor(D / 2));
    apuntar(t("Defensa del rival ×½"));
  }

  // La potencia, con los objetos (los de tipo, las gemas...) y las habilidades que la suben
  let potencia = ataque.potencia;
  const subeP = (cumple, factor, usa = usaA) => {
    if (!cumple) return;
    potenciaHabilidad *= factor;
    usa();
  };
  subeP(habA === "technician" && ataque.potencia <= 60, 1.5);
  // Rivalidad: solo si los dos tienen género
  const conGeneros = Boolean(atacante.genero && defensor.genero);
  subeP(habA === "rivalry" && conGeneros && atacante.genero === defensor.genero, 1.25);
  subeP(habA === "rivalry" && conGeneros && atacante.genero !== defensor.genero, 0.75);
  subeP(habA === "toughclaws" && ataque.contacto, 5325 / 4096);
  subeP(habA === "ironfist" && ataque.punetazo, 4915 / 4096);
  subeP(habA === "strongjaw" && ataque.mordisco, 1.5);
  subeP(habA === "megalauncher" && ataque.pulso, 1.5);
  subeP(habA === "punkrock" && ataque.sonido, 5325 / 4096);
  subeP(habA === "sandforce" && campo.clima === "arena" && ["rock", "ground", "steel"].includes(ataque.tipo), 5325 / 4096);
  subeP(habA === "steelyspirit" && ataque.tipo === "steel", 1.5);
  subeP(habA === "sheerforce" && ataque.secundario, 5325 / 4096);
  subeP(habD === "dryskin" && ataque.tipo === "fire", 1.25, usaD);
  subeP(gen <= 4 && conPocaVida, 1.5);
  subeP(gen <= 4 && conSebo, 0.5, usaD);
  subeP(gen <= 8 && habD === "heatproof" && ataque.tipo === "fire", 0.5, usaD);
  let modP = potenciaHabilidad;
  const porCampo = (cumple, factor, texto) => {
    if (!cumple) return;
    modP *= factor;
    apuntar(t(texto, { campo: nombreCampo(terreno) }));
  };
  // Cada campo sube los ataques de su tipo de quien toca el suelo: ×1,5 hasta la 7ª, ×1,3 después
  porCampo(enSueloA && TIPO_DEL_CAMPO[terreno] === ataque.tipo, gen >= 8 ? 5325 / 4096 : 1.5, gen >= 8 ? "{campo} ×1,3" : "{campo} ×1,5");
  porCampo(enSueloD && terreno === "niebla" && ataque.tipo === "dragon", 0.5, "{campo} ×½");
  porCampo(enSueloD && terreno === "hierba" && SACUDEN.includes(ataque.id), 0.5, "{campo} ×½");
  porCampo(
    (ataque.id === VASTA_FUERZA && terreno === "psiquico" && enSueloA) || (ataque.id === BRUMA_EXPLOSIVA && terreno === "niebla" && enSueloA) ||
      (ataque.id === PSICOHOJAS && terreno === "electrico"),
    1.5, "{campo} ×1,5"
  );
  if (
    objetoA && objetoA.potencia &&
    (!objetoA.tipos || objetoA.tipos.includes(ataque.tipo)) &&
    (!objetoA.clase || objetoA.clase === ataque.clase)
  ) {
    modP *= objetoA.potencia;
    cuenta(atacante.objeto, objetoA);
  }
  if (modP !== 1) potencia = Math.max(1, redondear(potencia * modP));

  const nivel = atacante.nivel || 100;
  let base = Math.floor(Math.floor((Math.floor((2 * nivel) / 5 + 2) * potencia * A) / D) / 50);

  let porClima = 1;
  if (campo.clima === "sol" || campo.clima === "lluvia") {
    const aFavor = campo.clima === "sol" ? "fire" : "water";
    const enContra = campo.clima === "sol" ? "water" : "fire";
    const clima = campo.clima === "sol" ? t("Sol") : t("Lluvia");
    if (ataque.tipo === aFavor) {
      porClima = 1.5;
      apuntar(t("{clima} ×1,5", { clima }));
    }
    if (ataque.tipo === enContra) {
      porClima = 0.5;
      apuntar(t("{clima} ×½", { clima }));
    }
  }

  let final = 1;
  const multiplicaFinal = (cumple, factor, usa) => {
    if (!cumple) return;
    final *= factor;
    usa();
  };
  const pantalla = fisico ? campo.reflejo : campo.luz;
  let porPantalla = 1;
  if (pantalla) {
    if (critico) apuntar(t("El crítico se salta la pantalla"));
    else {
      porPantalla = 0.5;
      apuntar(t("{pantalla} ×½", { pantalla: fisico ? t("Reflejo") : t("Pantalla de luz") }));
    }
  }
  let porVidasfera = 1; // (aparte: en la 4ª generación va antes que lo demás)
  if (objetoA && objetoA.final && (!objetoA.superEficaz || efectividad > 1)) {
    if (objetoA.superEficaz) final *= objetoA.final;
    else porVidasfera = objetoA.final;
    cuenta(atacante.objeto, objetoA);
  }
  if (objetoD && objetoD.baya === ataque.tipo && (efectividad > 1 || ataque.tipo === "normal")) {
    final *= 0.5;
    cuenta(defensor.objeto, objetoD);
  }
  multiplicaFinal(habA === "tintedlens" && efectividad < 1, 2, usaA);
  multiplicaFinal(habA === "sniper" && critico, 1.5, usaA);
  multiplicaFinal(["filter", "solidrock", "prismarmor"].includes(habD) && efectividad > 1, 0.75, usaD);
  multiplicaFinal(["multiscale", "shadowshield"].includes(habD) && (defensor.ps ?? 100) >= 100, 0.5, usaD);
  multiplicaFinal(habD === "icescales" && !fisico, 0.5, usaD);
  multiplicaFinal(habD === "fluffy" && ataque.contacto, 0.5, usaD);
  multiplicaFinal(habD === "fluffy" && ataque.tipo === "fire", 2, usaD);
  multiplicaFinal(habD === "punkrock" && ataque.sonido, 0.5, usaD);

  // Agallas no se deja quitar daño por la quemadura
  const quemadura = atacante.quemado && fisico && habA !== "guts";
  const stabMultiplicador = habA === "adaptability" ? 2 : 1.5;
  if (stab && habA === "adaptability") usaA();

  const tiradas = [];
  if (gen <= 4) {
    // En la 3ª y la 4ª: quemadura, pantallas y clima antes del «+ 2», y en la 3ª la tirada al final
    if (quemadura) base = redondear(base * 0.5);
    base = redondear(base * porPantalla);
    base = redondear(base * porClima);
    if (gen === 3 && fisico) base = Math.max(1, base);
    base = (base + 2) * (critico ? 2 : 1);
    if (porVidasfera !== 1) base = Math.floor(base * 1.3);
    for (let azar = 85; azar <= 100; azar++) {
      let d = gen === 4 ? Math.floor((base * azar) / 100) : base;
      if (stab) d = redondear(d * stabMultiplicador);
      d = redondear(Math.floor(d * efectividad) * final);
      if (gen === 3) d = Math.floor((d * azar) / 100);
      tiradas.push(Math.max(1, d));
    }
    if (quemadura) apuntar(t("Quemado ×½"));
    return { tiradas, efectividad, stab, extras };
  }

  base = redondear((base + 2) * porClima);
  if (critico) base = Math.floor(base * ((campo.numeros || gen) >= 6 ? 1.5 : 2));
  final *= porPantalla * porVidasfera;
  for (let azar = 85; azar <= 100; azar++) {
    let d = Math.floor((base * azar) / 100);
    if (stab) d = redondear(d * stabMultiplicador);
    d = Math.floor(d * efectividad);
    if (quemadura) d = redondear(d * 0.5);
    d = redondear(d * final);
    tiradas.push(Math.max(1, d));
  }
  if (quemadura) apuntar(t("Quemado ×½"));
  return { tiradas, efectividad, stab, extras };
}

// Probabilidad (de 0 a 1) de dejarlo KO en «golpes» golpes, contando todas las combinaciones
// de tiradas (16 por golpe, todas igual de probables). topePrimero: lo más que puede quitar
// el primer golpe (con Banda Focus, todos los PS menos 1)
export function probabilidadKO(tiradas, ps, golpes, topePrimero = Infinity) {
  let reparto = new Map([[0, 1]]);
  for (let g = 0; g < golpes; g++) {
    const siguiente = new Map();
    for (const [suma, veces] of reparto) {
      for (const tirada of tiradas) {
        // Pasarse de los PS ya cuenta igual: se junta todo en «ps» para no hacer el mapa enorme
        const nueva = Math.min(ps, g === 0 ? Math.min(topePrimero, tirada) : suma + tirada);
        siguiente.set(nueva, (siguiente.get(nueva) || 0) + veces);
      }
    }
    reparto = siguiente;
  }
  const total = tiradas.length ** golpes;
  return (reparto.get(ps) || 0) / total;
}

// { golpes, seguro, probabilidad, banda } del primer número de golpes (hasta 4) con el que
// puede caer; golpes null si ni en 4, o si no le hace nada. banda: lleva Banda Focus con
// todos los PS (el primer golpe le deja como mucho con 1 PS); en el resultado, true si le ha
// salvado de caer de un golpe.
export function resumenKO(tiradas, ps, banda = false) {
  if (!tiradas.length || tiradas[tiradas.length - 1] === 0 || ps <= 0) return { golpes: null };
  const tope = banda && ps > 1 ? ps - 1 : Infinity;
  for (let golpes = 1; golpes <= 4; golpes++) {
    const probabilidad = probabilidadKO(tiradas, ps, golpes, tope);
    if (probabilidad > 0) {
      const salvado = tope < Infinity && tiradas[tiradas.length - 1] >= ps;
      return { golpes, seguro: probabilidad >= 1, probabilidad, banda: salvado };
    }
  }
  return { golpes: null, banda: tope < Infinity && tiradas[tiradas.length - 1] >= ps };
}
