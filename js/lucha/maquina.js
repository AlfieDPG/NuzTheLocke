// ---------- Lucha: la máquina (contra la que se practica) ----------
//
// Dos cosas, las dos con lo que ya trae el motor de Showdown (sin descargar nada más):
//
//   · equipoAlAzar(formato, { paste, nivel, nombres })  -> { nombre, paste, caras }
//     Seis Pokémon de esa generación a la medida del tuyo: su nivel, unas estadísticas parecidas, evoluciones que
//     a ese nivel ya tocan y ataques que de verdad aprenden. Solo llevan objetos o entreno si los tuyos los llevan.
//   · elegirPorMaquina(combate, lado, dificultad)       -> "move 2 mega", "switch 4", "move 1 +2, move 3"...
//     dificultad: "facil" (al azar), "normal" (el ataque que más le conviene) o "dificil" (además mira lo que le
//     puedes hacer tú: cambia si va mal, remata, y se guarda lo especial para cuando sirve).
//
// Lo que elige no sale de la semilla del combate: se apunta con las tuyas (./practica.js), y al volver a abrirlo se
// repite tal cual. Por eso aquí no se puede tocar el azar del motor (ver sinDejarRastro).

import { Teams, Dex, toID } from "./motor.js";
import { genDe, esDBPR, revisarEquipo } from "./combate.js";

export const DIFICULTADES = ["facil", "normal", "dificil"];

const alAzar = (lista) => lista[Math.floor(Math.random() * lista.length)];
const media = (lista) => (lista.length ? lista.reduce((suma, n) => suma + n, 0) / lista.length : 0);

function barajar(lista) {
  const copia = [...lista];
  for (let i = copia.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copia[i], copia[j]] = [copia[j], copia[i]];
  }
  return copia;
}

// ---------- Un equipo al azar ----------

// (en DBPR, los Pokémon y los ataques de ese juego: el combate va con las reglas de la 8.ª)
const dexDe = (formato) => (esDBPR(formato) ? Dex.mod("gen8bdsp") : Dex.forGen(genDe(formato)));

// Ataques de daño que la máquina no sabe usar bien (piden algo antes) o que no le valen solos
const NO_ELEGIR = new Set([
  "focuspunch", "dreameater", "snore", "lastresort", "belch", "synchronoise", "fling", "naturalgift", "steelroller", "burnup",
  "fakeout", "firstimpression", "counter", "mirrorcoat", "metalburst", "bide", "spitup", "hiddenpower", "futuresight", "doomdesire",
  "explosion", "selfdestruct", "mistyexplosion", "mindblown", "steelbeam", "finalgambit", "poltergeist", "skydrop", "struggle",
  "shelltrap", "beakblast", "holdback", "falseswipe", "hyperspacefury", "darkvoid", "doubleshock"
]);

// Los de estado que sí sabe usar (puntosDeEstado, más abajo)
const DE_ESTADO = new Set([
  "thunderwave", "willowisp", "toxic", "spore", "sleeppowder", "hypnosis", "lovelykiss", "sing", "stunspore", "glare", "leechseed", "yawn",
  "swordsdance", "dragondance", "nastyplot", "calmmind", "bulkup", "quiverdance", "shellsmash", "coil", "honeclaws", "workup", "growth",
  "agility", "rockpolish", "irondefense", "amnesia", "curse", "bellydrum", "recover", "roost", "softboiled", "slackoff", "milkdrink",
  "synthesis", "moonlight", "morningsun", "shoreup", "stealthrock", "spikes", "toxicspikes", "stickyweb", "reflect", "lightscreen", "confuseray"
]);

// Lo que tiene que ir aprendiendo: los suyos y los de sus preevoluciones, en esa generación y a ese nivel
function ataquesPosibles(dex, especie, gen, nivel) {
  const salen = new Set();
  for (let actual = especie; actual && actual.exists; actual = actual.prevo ? dex.species.get(actual.prevo) : null) {
    const aprende = dex.species.getLearnsetData(actual.id).learnset || {};
    for (const [id, fuentes] of Object.entries(aprende)) {
      const vale = fuentes.some((fuente) => {
        if (Number(fuente[0]) !== gen) return false;
        if (fuente[1] === "L") return Number(fuente.slice(2)) <= nivel;
        return "MT".includes(fuente[1]);
      });
      if (vale) salen.add(id);
    }
  }
  return [...salen].map((id) => dex.moves.get(id)).filter((ataque) => ataque.exists && !["Past", "CAP", "LGPE"].includes(ataque.isNonstandard));
}

const vecesQueDa = (ataque) => (Array.isArray(ataque.multihit) ? 3 : ataque.multihit || 1);
const punteria = (ataque) => (ataque.accuracy === true ? 1 : ataque.accuracy / 100);

// Lo que vale un ataque de daño para quien lo lleva: su potencia, si es de su tipo y si pega con su mejor estadística
function valorDeAtaque(ataque, especie) {
  if (ataque.category === "Status" || !ataque.basePower || NO_ELEGIR.has(ataque.id) || ataque.ohko) return 0;
  const { atk, spa } = especie.baseStats;
  const pega = ataque.category === "Physical" ? atk : spa;
  let valor = Math.min(ataque.basePower * vecesQueDa(ataque), 120) * punteria(ataque) * (pega / Math.max(atk, spa)) ** 1.5;
  if (ataque.flags.charge || ataque.flags.recharge) valor *= 0.5;
  if (ataque.recoil || (ataque.self && ataque.self.boosts)) valor *= 0.85;
  return valor;
}

// Cuatro: uno de cada tipo suyo, otro de un tipo distinto y uno de estado (o más daño, si no tiene)
function elegirAtaques(dex, especie, gen, nivel) {
  const posibles = ataquesPosibles(dex, especie, gen, nivel);
  const deDanio = posibles
    .map((ataque) => ({ ataque, valor: valorDeAtaque(ataque, especie) }))
    .filter(({ valor }) => valor > 0)
    .sort((uno, otro) => otro.valor - uno.valor);
  const elegidos = [];
  const tipos = new Set();
  // Entre los mejores de los que valen, uno: no siempre el mismo
  const poner = (cumple, cuantos = 3) => {
    const lista = deDanio.filter(({ ataque }) => !elegidos.includes(ataque) && cumple(ataque)).slice(0, cuantos);
    const buenos = lista.filter(({ valor }) => valor >= lista[0].valor * 0.7);
    if (!buenos.length) return;
    const { ataque } = alAzar(buenos);
    elegidos.push(ataque);
    tipos.add(ataque.type);
  };
  for (const tipo of especie.types) poner((ataque) => ataque.type === tipo);
  poner((ataque) => !tipos.has(ataque.type));
  const estados = barajar(posibles.filter((ataque) => DE_ESTADO.has(ataque.id)));
  if (estados.length && Math.random() < 0.75) elegidos.push(estados[0]);
  while (elegidos.length < 4) {
    const antes = elegidos.length;
    poner((ataque) => !tipos.has(ataque.type), 5);
    if (elegidos.length === antes) poner(() => true, 5);
    if (elegidos.length === antes) break;
  }
  // Muy bajo de nivel: lo que tenga
  for (const ataque of barajar(posibles)) if (elegidos.length < Math.min(4, posibles.length) && !elegidos.includes(ataque)) elegidos.push(ataque);
  return elegidos.slice(0, 4).map((ataque) => ataque.name);
}

const OBJETOS = [["Leftovers", 2], ["Sitrus Berry", 3], ["Lum Berry", 3], ["Life Orb", 4], ["Focus Sash", 4], ["Expert Belt", 4]];
const LEGENDARIOS = ["Restricted Legendary", "Sub-Legendary", "Mythical", "Ultra Beast", "Paradox"];

// ¿A ese nivel ya sería así? Ni sin evolucionar cuando ya le tocaba, ni evolucionado antes de tiempo
function deEseNivel(dex, especie, nivel) {
  const toca = (id) => {
    const evolucion = dex.species.get(id);
    return evolucion.exists && !evolucion.isNonstandard && evolucion.gen <= dex.gen && nivel >= (evolucion.evoLevel || 32);
  };
  if ((especie.evos || []).some(toca)) return false;
  return !especie.prevo || nivel >= (especie.evoLevel || 20);
}

export function equipoAlAzar(formato, { paste = "", nivel = "tal", nombres = [] } = {}) {
  const gen = genDe(formato);
  const dex = dexDe(formato);
  const tuyos = revisarEquipo(paste, formato, nivel).sets;
  const especies = tuyos.map((set) => dex.species.get(set.species));
  const suNivel = Math.max(1, Math.min(100, Math.round(media(tuyos.map((set) => set.level))) || 50));
  const fuerza = media(especies.map((especie) => especie.bst)) || 480;
  const conLegendarios = especies.some((especie) => (especie.tags || []).some((marca) => LEGENDARIOS.includes(marca)));
  const conObjetos = gen > 1 && tuyos.filter((set) => set.item).length >= tuyos.length / 2;
  const conEntreno = tuyos.some((set) => Object.values(set.evs || {}).reduce((suma, n) => suma + n, 0) >= 300);

  const candidatos = dex.species.all().filter((especie) =>
    especie.exists && especie.num > 0 && !especie.forme && !especie.isNonstandard && especie.gen <= gen
    && deEseNivel(dex, especie, suNivel)
    && (conLegendarios || !(especie.tags || []).some((marca) => LEGENDARIOS.includes(marca)))
  );
  // Los más parecidos en estadísticas a los tuyos (de los que haya: a niveles muy bajos, todos se parecen)
  const parecidos = candidatos.sort((uno, otro) => Math.abs(uno.bst - fuerza) - Math.abs(otro.bst - fuerza)).slice(0, Math.max(60, Math.round(candidatos.length * 0.35)));

  const sets = [];
  const usados = {};
  for (const especie of barajar(parecidos)) {
    if (sets.length >= Math.max(1, tuyos.length || 6)) break;
    // Ni dos iguales ni tres del mismo tipo
    if (especie.types.some((tipo) => (usados[tipo] || 0) >= 2)) continue;
    const ataques = elegirAtaques(dex, especie, gen, suNivel);
    if (!ataques.some((nombre) => dex.moves.get(nombre).category !== "Status")) continue;
    for (const tipo of especie.types) usados[tipo] = (usados[tipo] || 0) + 1;
    const { atk, spa, spe } = especie.baseStats;
    const fisico = atk >= spa;
    const rapido = spe >= 80;
    const habilidades = Object.entries(especie.abilities).filter(([hueco, nombre]) => nombre && hueco !== "S" && (hueco !== "H" || gen >= 5)).map(([, nombre]) => nombre);
    const objeto = conObjetos ? alAzar(OBJETOS.filter(([, desde]) => desde <= gen))[0] : "";
    sets.push({
      name: "", species: especie.name, item: objeto, ability: gen >= 3 ? alAzar(habilidades) || "" : "", moves: ataques,
      nature: gen >= 3 ? (rapido ? (fisico ? "Jolly" : "Timid") : fisico ? "Adamant" : "Modest") : "",
      level: Math.max(1, Math.min(100, suNivel + Math.floor(Math.random() * 3) - 1)),
      ...(conEntreno ? { evs: { hp: rapido ? 4 : 252, atk: fisico ? 252 : 0, def: 0, spa: fisico ? 0 : 252, spd: 0, spe: rapido ? 252 : 4 } } : {})
    });
  }

  const caras = sets.map((set) => {
    const { num } = dex.species.get(set.species);
    const { es, en } = nombres.find((cada) => cada.id === num) || {};
    return { id: num, es: es || set.species, en: en || set.species, mote: "" };
  });
  return { paste: Teams.export(sets), caras };
}

// ---------- Cuánto haría un ataque ----------
//
// Una cuenta aproximada (la fórmula de siempre, sin los casos raros): solo es para comparar unos ataques con otros.

const HABILIDAD_INMUNE = {
  levitate: ["Ground"], eartheater: ["Ground"], voltabsorb: ["Electric"], motordrive: ["Electric"], lightningrod: ["Electric"],
  waterabsorb: ["Water"], dryskin: ["Water"], stormdrain: ["Water"], flashfire: ["Fire"], wellbakedbody: ["Fire"], sapsipper: ["Grass"]
};

function tipoDelAtaque(quien, ataque) {
  if (ataque.id === "terablast" && quien.terastallized) return quien.terastallized;
  if (ataque.id === "hiddenpower") return quien.hpType || "Dark";
  if (ataque.id === "revelationdance") return quien.getTypes()[0];
  return ataque.type;
}

// 0 si no le hace nada; si no, 1, 2, 4, 0,5...
function eficacia(motor, quien, tipo, ataque, rival) {
  const { dex } = motor;
  if (!dex.getImmunity(tipo, rival.getTypes()) && !(["Normal", "Fighting"].includes(tipo) && ["scrappy", "mindseye"].includes(quien.ability))) return 0;
  const habilidad = rival.ability;
  if (!["moldbreaker", "teravolt", "turboblaze"].includes(quien.ability)) {
    if ((HABILIDAD_INMUNE[habilidad] || []).includes(tipo)) return 0;
    if (habilidad === "soundproof" && ataque.flags.sound) return 0;
    if (habilidad === "bulletproof" && ataque.flags.bullet) return 0;
  }
  if (tipo === "Ground" && rival.item === "airballoon") return 0;
  let veces = 2 ** dex.getEffectiveness(tipo, rival.getTypes());
  if (ataque.id === "freezedry" && rival.getTypes().includes("Water")) veces *= 4;
  if (habilidad === "wonderguard" && veces <= 1) return 0;
  if (habilidad === "thickfat" && ["Fire", "Ice"].includes(tipo)) veces /= 2;
  return veces;
}

// Los que calculan su potencia y solo miran (otros, como Desenrollar, además van apuntando los golpes en el combate)
const SOLO_MIRAN = new Set([
  "gyroball", "electroball", "lowkick", "grassknot", "heavyslam", "heatcrash", "eruption", "waterspout", "dragonenergy", "flail", "reversal",
  "storedpower", "powertrip", "punishment", "return", "frustration", "crushgrip", "wringout", "hardpress", "hex", "infernalparade", "acrobatics",
  "avalanche", "revenge", "payback", "assurance", "lastrespects", "ragefist"
]);

function potencia(motor, quien, rival, ataque) {
  if (SOLO_MIRAN.has(ataque.id) && typeof ataque.basePowerCallback === "function") {
    try {
      const sale = ataque.basePowerCallback.call(motor, quien, rival, ataque);
      if (sale > 0) return sale;
    } catch (error) {
      // necesita algo que solo hay al usarlo: con la suya
    }
  }
  return ataque.basePower || 0;
}

// Qué parte de los PS totales del rival quita, de media (sin contar que falle)
function danio(motor, quien, rival, ataque, { varios = false } = {}) {
  if (ataque.category === "Status") return 0;
  const tipo = tipoDelAtaque(quien, ataque);
  const veces = eficacia(motor, quien, tipo, ataque, rival);
  if (!veces) return 0;
  if (ataque.damage === "level") return quien.level / rival.maxhp;
  if (Number.isInteger(ataque.damage)) return ataque.damage / rival.maxhp;
  if (["superfang", "naturesmadness", "ruination"].includes(ataque.id)) return rival.hp / rival.maxhp / 2;
  const fuerza = potencia(motor, quien, rival, ataque) || (ataque.ohko || ataque.damageCallback ? 40 : 0);
  if (!fuerza) return 0;

  const fisico = ataque.category === "Physical";
  const conQue = ataque.overrideOffensiveStat || (fisico ? "atk" : "spa");
  const contra = ataque.overrideDefensiveStat || (fisico ? "def" : "spd");
  const ataca = (ataque.overrideOffensivePokemon === "target" ? rival : quien).getStat(conQue, false, true);
  const defiende = rival.getStat(contra, false, true);
  let total = (Math.floor((2 * quien.level) / 5 + 2) * fuerza * ataca) / Math.max(1, defiende) / 50 + 2;

  if (quien.getTypes().includes(tipo) || quien.terastallized === tipo) total *= quien.ability === "adaptability" ? 2 : 1.5;
  total *= veces * vecesQueDa(ataque) * 0.925;
  const tiempo = motor.field.weather;
  if (["raindance", "primordialsea"].includes(tiempo)) total *= tipo === "Water" ? 1.5 : tipo === "Fire" ? 0.5 : 1;
  if (["sunnyday", "desolateland"].includes(tiempo)) total *= tipo === "Fire" ? 1.5 : tipo === "Water" ? 0.5 : 1;
  if (fisico && quien.status === "brn" && quien.ability !== "guts") total *= 0.5;
  if (fisico && ["hugepower", "purepower"].includes(quien.ability)) total *= 2;
  if (rival.side.sideConditions[fisico ? "reflect" : "lightscreen"] || rival.side.sideConditions.auroraveil) total *= 0.5;
  if (quien.item === "lifeorb") total *= 1.3;
  if (quien.item === (fisico ? "choiceband" : "choicespecs")) total *= 1.5;
  if (varios) total *= 0.75;
  return total / rival.maxhp;
}

// ---------- Lo que ve cada uno ----------

const parteDe = (pokemon) => pokemon.hp / pokemon.maxhp;
const enCampo = (lado) => lado.active.filter((pokemon) => pokemon && !pokemon.fainted && pokemon.hp > 0);
const masRapido = (motor, uno, otro) => {
  const antes = uno.getStat("spe", false, true) * (uno.status === "par" ? 0.5 : 1) > otro.getStat("spe", false, true) * (otro.status === "par" ? 0.5 : 1);
  return motor.field.pseudoWeather.trickroom ? !antes : antes;
};

// Lo que le puede hacer un rival. No le mira los ataques que aún no ha usado (sería hacer trampa): se imagina uno
// normalito de cada uno de sus tipos
function peligro(motor, rival, mio) {
  const vistos = rival.moveSlots.filter((hueco) => hueco.used).map((hueco) => motor.dex.moves.get(hueco.id));
  const { atk, spa } = rival.storedStats;
  const imaginados = rival.getTypes().map((tipo) => ({ id: "", type: tipo, basePower: 75, category: atk >= spa ? "Physical" : "Special", accuracy: 100, flags: {} }));
  return Math.max(0, ...[...vistos, ...imaginados].map((ataque) => danio(motor, rival, mio, ataque)));
}

const mejorDanio = (motor, mio, rival) =>
  Math.max(0, ...mio.moveSlots.filter((hueco) => hueco.pp > 0).map((hueco) => {
    const ataque = motor.dex.moves.get(hueco.id);
    return danio(motor, mio, rival, ataque) * punteria(ataque);
  }));

// Lo bien que le va a uno de los míos contra los que hay en el campo: lo que hace menos lo que le hacen
function balance(motor, mio, rivales, entra = false) {
  if (!rivales.length) return 0;
  const trampas = entra && mio.side.sideConditions.stealthrock ? 0.125 * 2 ** motor.dex.getEffectiveness("Rock", mio.getTypes()) : 0;
  const queda = Math.max(0.01, parteDe(mio) - trampas);
  return media(rivales.map((rival) => {
    const hago = Math.min(1, mejorDanio(motor, mio, rival) / parteDe(rival));
    const mehacen = Math.min(1, peligro(motor, rival, mio) / queda);
    return hago - mehacen + (masRapido(motor, mio, rival) ? 0.15 : 0);
  })) + queda * 0.2;
}

// ---------- Puntos de cada ataque ----------

const PUNTOS_ESTADO = { slp: 75, frz: 75, tox: 50, par: 42, brn: 42, psn: 25 };
const VALEN_AL_SUBIR = { atk: 16, spa: 16, spe: 14, def: 9, spd: 9, accuracy: 4, evasion: 6 };

// Los de estado, contra ese rival (el de enfrente, si es para uno mismo)
function puntosDeEstado(motor, quien, rival, ataque, apuro) {
  const acierta = punteria(ataque);
  const suVida = rival ? parteDe(rival) : 1;
  const miVida = parteDe(quien);
  const haceFalta = ataque.target === "self" || !rival ? 1 : Number(!rival.volatiles.substitute);

  if (ataque.heal || ["synthesis", "moonlight", "morningsun", "shoreup", "roost", "strengthsap", "rest"].includes(ataque.id)) {
    if (miVida > 0.65 || (ataque.id === "rest" && miVida > 0.35)) return 0;
    return (1 - miVida) * 110 * (apuro >= 0.5 ? 0.4 : 1);
  }
  const estado = ataque.status || (ataque.id === "yawn" ? "slp" : "");
  if (estado) {
    if (!rival || rival.status || !haceFalta || rival.volatiles.yawn) return 0;
    if (!rival.runStatusImmunity(estado) || !motor.dex.getImmunity(estado, rival.getTypes())) return 0;
    if (ataque.id === "thunderwave" && !eficacia(motor, quien, ataque.type, ataque, rival)) return 0;
    if (ataque.flags.powder && motor.gen >= 6 && rival.getTypes().includes("Grass")) return 0;
    let puntos = PUNTOS_ESTADO[estado] || 0;
    if (estado === "par" && !masRapido(motor, quien, rival)) puntos += 15;
    if (estado === "brn" && rival.storedStats.atk > rival.storedStats.spa) puntos += 18;
    return puntos * acierta * suVida;
  }
  if (ataque.volatileStatus && rival && ataque.target !== "self") {
    if (rival.volatiles[ataque.volatileStatus] || !haceFalta) return 0;
    if (ataque.id === "leechseed") return rival.getTypes().includes("Grass") ? 0 : 45 * acierta * suVida;
    return 22 * acierta * suVida;
  }
  const sube = ataque.boosts || (ataque.self && ataque.self.boosts) || (ataque.id === "bellydrum" && miVida > 0.6 ? { atk: 6 } : null)
    || (ataque.id === "curse" && !quien.getTypes().includes("Ghost") ? { atk: 1, def: 1 } : null);
  if (sube) {
    if (ataque.target === "self" || !ataque.boosts) {
      let puntos = 0;
      for (const [cual, cuanto] of Object.entries(sube)) {
        const lleva = quien.boosts[cual] || 0;
        // Atacar mejor solo sirve si ataca con eso
        const sirve = (cual !== "atk" && cual !== "spa") || quien.moveSlots.some((hueco) => {
          const suyo = motor.dex.moves.get(hueco.id);
          return suyo.basePower && suyo.category === (cual === "atk" ? "Physical" : "Special");
        });
        if (cuanto > 0 && sirve) puntos += Math.min(cuanto, 6 - lleva, 3) * VALEN_AL_SUBIR[cual] * (lleva >= 2 ? 0.25 : 1);
        if (cuanto < 0) puntos += cuanto * 4;
      }
      return puntos * miVida * (apuro >= miVida ? 0.15 : apuro >= miVida / 2 ? 0.6 : 1);
    }
    if (!rival || !haceFalta) return 0;
    return Object.entries(sube).reduce((suma, [cual, cuanto]) => suma + (cuanto < 0 && (rival.boosts[cual] || 0) > -2 ? -cuanto * 9 : 0), 0) * acierta * suVida;
  }
  if (ataque.sideCondition) {
    const suLado = ataque.target === "foeSide";
    const lado = suLado ? quien.side.foe : quien.side;
    const puesto = lado.sideConditions[ataque.sideCondition];
    const tope = { spikes: 3, toxicspikes: 2 }[ataque.sideCondition] || 1;
    if (puesto && (puesto.layers || 1) >= tope) return 0;
    if (!suLado) return ["reflect", "lightscreen", "auroraveil", "tailwind"].includes(ataque.sideCondition) ? 34 : 6;
    const quedan = lado.pokemon.filter((pokemon) => !pokemon.fainted).length;
    return quedan < 3 ? 0 : (motor.turn <= 4 ? 58 : 34) - (puesto ? 15 : 0);
  }
  if (ataque.weather) return motor.field.weather === toID(ataque.weather) ? 0 : 14;
  if (ataque.id === "substitute") return quien.volatiles.substitute || miVida < 0.5 ? 0 : 20;
  if (ataque.id === "sleeptalk") return quien.status === "slp" ? 60 : 0;
  if (ataque.stallingMove) return 4;
  return 5;
}

function puntosDeDanio(motor, quien, rival, ataque, varios) {
  if (ataque.id === "dreameater" && rival.status !== "slp") return 0;
  if (ataque.id === "snore" && quien.status !== "slp") return 0;
  if (["fakeout", "firstimpression"].includes(ataque.id) && quien.activeMoveActions > 0) return 0;
  const queda = parteDe(rival);
  const quita = danio(motor, quien, rival, ataque, { varios });
  if (!quita) return 0;
  const acierta = punteria(ataque);
  let puntos = 100 * Math.min(1, quita / queda) * acierta;
  // Si lo remata, mejor; y mejor aún si pega antes
  if (quita * 0.92 >= queda) puntos += 40 * acierta + (ataque.priority > 0 ? 25 : 0);
  if (ataque.flags.charge && !(ataque.id === "solarbeam" && motor.field.weather === "sunnyday")) puntos *= 0.5;
  if (ataque.flags.recharge) puntos *= 0.7;
  if (ataque.id === "focuspunch") puntos *= 0.4;
  if (ataque.selfdestruct) puntos -= 70 * parteDe(quien);
  if (ataque.recoil || ataque.hasCrashDamage) puntos -= 6;
  if (ataque.drain) puntos += 12 * (1 - parteDe(quien));
  return puntos;
}

// ---------- Elegir ----------

// Lo que mira la máquina no puede gastar el azar del combate (al repetirlo, sin volver a mirar, saldría otro) ni
// dejar en su registro las líneas de depuración de lo que ha ido calculando
function sinDejarRastro(motor, hacer) {
  const antes = motor.prng.clone();
  const lineas = motor.log.length;
  try {
    return hacer();
  } finally {
    motor.prng = antes;
    motor.log.length = lineas;
  }
}

const APUNTAN = ["normal", "any", "adjacentFoe"];

// Lo que puede hacer uno de sus Pokémon: [{ eleccion, puntos, a }] (a: el sitio al que va, en los dobles)
function opcionesDe(combate, lado, slot, peticion, dificultad) {
  const { motor } = combate;
  const quien = motor[lado].active[slot];
  const activa = peticion.active[slot];
  const rivales = enCampo(motor[lado].foe);
  const companero = combate.dobles ? motor[lado].active[1 - slot] : null;
  const apuro = rivales.length && dificultad === "dificil" ? Math.max(...rivales.map((rival) => (masRapido(motor, rival, quien) ? 1 : 0.8) * peligro(motor, rival, quien))) : 0;
  const opciones = [];

  (activa.moves || []).forEach((hueco, i) => {
    if (hueco.disabled || hueco.pp === 0) return;
    const ataque = motor.dex.moves.get(hueco.id);
    const base = `move ${i + 1}`;
    // (con un ataque a medias, como Rayo Solar, ya no se elige a quién: el motor no dice a quién va)
    const destino = hueco.target || (activa.trapped ? "" : ataque.target);
    if (!ataque.exists || !quien || !rivales.length) {
      opciones.push({ eleccion: base, puntos: 1 });
      return;
    }
    const contra = (rival, varios = false) =>
      ataque.category === "Status" ? puntosDeEstado(motor, quien, rival, ataque, apuro) : puntosDeDanio(motor, quien, rival, ataque, varios);
    if (combate.dobles && APUNTAN.includes(destino)) {
      for (const rival of rivales) {
        const puesto = rival.position + 1;
        opciones.push({ eleccion: `${base} +${puesto}`, puntos: contra(rival), a: puesto, ataque: i, estado: ataque.category === "Status" });
      }
      return;
    }
    const aVarios = combate.dobles && ["allAdjacent", "allAdjacentFoes"].includes(destino) && ataque.category !== "Status";
    let puntos = aVarios ? rivales.reduce((suma, rival) => suma + contra(rival, rivales.length > 1), 0) : Math.max(...rivales.map((rival) => contra(rival)));
    if (aVarios && destino === "allAdjacent" && companero && !companero.fainted) puntos -= 130 * Math.min(1, danio(motor, quien, companero, ataque, { varios: true }) / parteDe(companero));
    opciones.push({ eleccion: base, puntos, ataque: i, estado: ataque.category === "Status" });
  });

  // En fácil, cualquiera. En normal, el azar pesa: a veces no elige el mejor. En difícil, solo lo justo para que no
  // haga siempre lo mismo, y prefiere pegar a preparar (contra la normal gana unos dos de cada tres)
  for (const opcion of opciones) {
    if (dificultad === "facil") opcion.puntos = Math.random();
    else if (dificultad === "normal") opcion.puntos *= 0.4 + Math.random() * 1.2;
    else opcion.puntos *= (opcion.estado ? 0.6 : 1) * (0.94 + Math.random() * 0.12);
  }

  // Cambiar porque le conviene: solo en difícil, y sin entrar y salir a cada turno
  if (dificultad === "dificil" && !activa.trapped && quien && rivales.length && quien.activeTurns >= 1) {
    const ahora = balance(motor, quien, rivales);
    const estorbado = Object.values(quien.boosts).reduce((suma, n) => suma + n, 0) <= -3 || Boolean(quien.volatiles.perishsong);
    const mejorAtaque = Math.max(0, ...opciones.map((opcion) => opcion.puntos));
    peticion.side.pokemon.forEach((suyo, i) => {
      const pokemon = motor[lado].pokemon[i];
      if (suyo.active || !pokemon || pokemon.fainted) return;
      const gana = balance(motor, pokemon, rivales, true) - ahora;
      if (gana < (estorbado ? 0.4 : 1.15) || mejorAtaque >= 100) return;
      opciones.push({ eleccion: `switch ${i + 1}`, puntos: Math.min(95, 45 + gana * 40) * (0.75 + Math.random() * 0.4), cambio: i });
    });
  }
  return opciones.sort((una, otra) => otra.puntos - una.puntos);
}

// Lo especial de cada generación para esa elección: "mega", "zmove", "dynamax", "terastallize" o ""
function especialPara(combate, lado, slot, peticion, opcion, dificultad) {
  if (!opcion.eleccion.startsWith("move")) return "";
  const activa = peticion.active[slot];
  const { motor } = combate;
  const quien = motor[lado].active[slot];
  if (activa.canMegaEvo) return "mega";
  if (activa.canMegaEvoX) return Math.random() < 0.5 || !activa.canMegaEvoY ? "megax" : "megay";
  if (activa.canMegaEvoY) return "megay";
  if (activa.canUltraBurst) return "ultra";
  const quedan = motor[lado].pokemon.filter((pokemon) => !pokemon.fainted).length;
  // Lo que dura o se gasta: el fácil, cuando sea; los demás, con el último o si aún está entero y no remata ya
  const buenMomento = dificultad === "facil" ? Math.random() < 0.3 : quedan === 1 || (parteDe(quien) > 0.7 && opcion.puntos < 110 && Math.random() < 0.4);
  if (!buenMomento) return "";
  const deDanio = motor.dex.moves.get(activa.moves[opcion.ataque] ? activa.moves[opcion.ataque].id : "").category !== "Status";
  if (activa.canZMove && activa.canZMove[opcion.ataque] && deDanio) return "zmove";
  if (activa.canDynamax && deDanio) return "dynamax";
  if (activa.canTerastallize && deDanio) {
    if (dificultad !== "dificil" || quedan === 1) return "terastallize";
    // En difícil, si con ese tipo le hacen menos o pega más
    const tipo = activa.canTerastallize;
    const [rival] = enCampo(motor[lado].foe);
    const debil = (tipos) => (rival ? Math.max(...rival.getTypes().map((suyo) => (motor.dex.getImmunity(suyo, tipos) ? 2 ** motor.dex.getEffectiveness(suyo, tipos) : 0))) : 1);
    return debil([tipo]) < debil(quien.getTypes()) || motor.dex.moves.get(activa.moves[opcion.ataque].id).type === tipo ? "terastallize" : "";
  }
  return "";
}

// Con quién sale: el que mejor se las apaña contra el equipo que ve (en fácil y normal, uno cualquiera)
function ordenDeSalida(combate, lado, dificultad) {
  const { motor } = combate;
  const mios = motor[lado].pokemon;
  let orden = barajar(mios.map((_, i) => i));
  if (dificultad === "dificil") {
    const rivales = motor[lado].foe.pokemon;
    const vale = mios.map((pokemon) => balance(motor, pokemon, rivales) + Math.random() * 0.3);
    orden = orden.sort((uno, otro) => vale[otro] - vale[uno]);
  }
  return `team ${orden.map((i) => i + 1).join("")}`;
}

// A quién saca (tras un debilitado, o con un ataque que obliga a cambiar), del que mejor le viene al que peor
function porEntrar(combate, lado, peticion, dificultad) {
  const { motor } = combate;
  const rivales = enCampo(motor[lado].foe);
  return peticion.side.pokemon
    .map((suyo, i) => ({ suyo, i, pokemon: motor[lado].pokemon[i] }))
    .filter(({ suyo, pokemon }) => !suyo.active && pokemon)
    .map(({ i, pokemon }) => ({ i, puntos: dificultad === "facil" || pokemon.fainted ? Math.random() - (pokemon.fainted ? 9 : 0) : balance(motor, pokemon, rivales, true) + Math.random() * (dificultad === "normal" ? 0.6 : 0.1) }))
    .sort((uno, otro) => otro.puntos - uno.puntos)
    .map(({ i }) => `switch ${i + 1}`);
}

function pensar(combate, lado, dificultad) {
  const peticion = combate.peticion(lado);
  const vale = (eleccion) => combate.valida(lado, eleccion);
  if (!peticion) return "default";
  if (peticion.teamPreview) {
    const orden = ordenDeSalida(combate, lado, dificultad);
    return vale(orden) ? orden : "default";
  }

  if (peticion.forceSwitch) {
    const entran = porEntrar(combate, lado, peticion, dificultad);
    if (!combate.dobles) return entran.find(vale) || "default";
    // En los dobles, uno por cada sitio que se queda vacío (o ninguno, si no quedan)
    const posibles = peticion.forceSwitch.map((debe) => (debe ? [...entran, "pass"] : ["pass"]));
    for (const uno of posibles[0]) for (const otro of posibles[1] || [""]) {
      if (uno === otro && uno !== "pass") continue;
      const eleccion = otro ? `${uno}, ${otro}` : uno;
      if (vale(eleccion)) return eleccion;
    }
    return "default";
  }

  // Con lo especial si el motor lo acepta; si no, sin ello
  const conEspecial = (opcion, slot) => {
    const especial = especialPara(combate, lado, slot, peticion, opcion, dificultad);
    return especial ? `${opcion.eleccion} ${especial}` : opcion.eleccion;
  };
  if (!combate.dobles) {
    for (const opcion of opcionesDe(combate, lado, 0, peticion, dificultad)) {
      const eleccion = conEspecial(opcion, 0);
      if (vale(eleccion)) return eleccion;
      if (vale(opcion.eleccion)) return opcion.eleccion;
    }
    return "default";
  }

  const deCada = peticion.active.map((_, slot) => {
    const pokemon = combate.motor[lado].active[slot];
    if (!pokemon || pokemon.fainted) return [{ eleccion: "pass", puntos: 0 }];
    return [...opcionesDe(combate, lado, slot, peticion, dificultad).slice(0, 7), { eleccion: "pass", puntos: -1000 }];
  });
  if (deCada.length < 2) deCada.push([{ eleccion: "pass", puntos: 0 }]);
  const parejas = [];
  for (const uno of deCada[0]) for (const otro of deCada[1]) {
    if (uno.cambio !== undefined && uno.cambio === otro.cambio) continue;
    // Los dos a por el mismo cuando con uno basta, no
    const sobra = uno.a && uno.a === otro.a && Math.max(uno.puntos, otro.puntos) >= 110 ? 60 : 0;
    parejas.push({ uno, otro, puntos: uno.puntos + otro.puntos - sobra });
  }
  for (const { uno, otro } of parejas.sort((una, otra) => otra.puntos - una.puntos)) {
    const con = `${conEspecial(uno, 0)}, ${otro.eleccion}`;
    if (vale(con)) return con;
    const sin = `${uno.eleccion}, ${conEspecial(otro, 1)}`;
    if (vale(sin)) return sin;
    if (vale(`${uno.eleccion}, ${otro.eleccion}`)) return `${uno.eleccion}, ${otro.eleccion}`;
  }
  return "default";
}

export function elegirPorMaquina(combate, lado, dificultad = "normal") {
  return sinDejarRastro(combate.motor, () => {
    try {
      return pensar(combate, lado, dificultad);
    } catch (error) {
      // Un caso raro del motor: que no se quede parada
      console.error("La máquina no ha sabido elegir", error);
      return "default";
    }
  });
}
