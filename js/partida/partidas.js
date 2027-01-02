// ---------- Partidas vinculadas a los lockes ----------
//
// Lo leído de la partida de cada locke se guarda en tus datos (y con sesión, en tu cuenta,
// como tus equipos): nunca en el locke, que lo leen los demás. Así se ve también desde otro
// sitio, aunque leer el archivo solo se pueda en el ordenador donde está.
//
//   localStorage «poketeams-partidas-v1»:
//     { idLocke: { juego, version, entrenador, actualizada, archivo, equipo, cajas, medallas: [sí/no],
//                  cajasMuertos: [posiciones], mirados: [llaves], muertosVistos: [llaves],
//                  medallasVistas: [índices], arbitroVistas: [ids], arbitroSinMote: [llaves],
//                  metidos: [llaves] (los de marcarMetidos, hasta la lectura siguiente), vistosLimpios,
//                  aventura: el juego del locke (en Negro 2 / Blanco 2 con «Más generaciones», donde juego es
//                  «boundless»), hierba: si se ha capturado algo en un pueblo con la hierba del randomizer,
//                  huella: cuál es esa partida, liga: si se la ha pasado (./convertir.js, controlDe), deCero: en el locke de
//                  la semana, la huella de la que se leyó sin medallas } }

import { leer, escribir } from "../comun/almacen.js";
import { pokemonParaCopia } from "../comun/pokemon.js";
import { leerPartida3DS, esPartida3DS } from "./tresds.js";
import { leerPartidaDS, esPartidaDS } from "./nds.js";
import { leerPartidaSwSh, esPartidaSwSh } from "./switch.js";
import { leerPartidaBDSP, esPartidaBDSP } from "./bdsp.js";
import { leerPartidaGBA, esPartidaGBA, prepararGBA, avisoGBA } from "./gba.js";
import { leerPartidaVitro, esPartidaVitro, prepararVitro } from "./vitro.js";
import { leerPartidaAnil, esPartidaAnil, prepararAnil } from "./anil.js";
import { prepararBoundless, TAM_BOUNDLESS } from "./boundless.js";
import { convertirPartida, controlDe } from "./convertir.js";
import { cargarPokedex } from "../pokedex/datos.js";
import { marcarCapturas, hayDeLosPueblos } from "./rutas.js";
import { revisar, nivelTope } from "./arbitro.js";
import { marcarMedallasNuevas } from "../comun/medallas.js";
import { claveDeProgreso } from "../comun/lockes.js";
import { claveDe, loMio } from "../comun/semana.js";
import { cambiarDificultadDeCaps } from "../levelcaps/datos.js";
import { hierbaEnPueblos, completarReglas } from "../randomizer/reglas.js";
import { CLAVE_HIERBA_RUTAS } from "../comun/selector-juego.js";
import { JUEGOS_LEIBLES, nombreDeJuego, generacionDeJuego } from "../comun/juegos.js";
import { tiposEnGeneracion } from "../comun/tipos.js";
import { usuarioActual } from "../comun/nube.js";
import { contadores, contarUnaVez } from "../comun/contadores.js";
import { t } from "../comun/idioma.js";

// NO cambiar esta clave: si se cambia, se pierden las partidas vinculadas
const CLAVE = "poketeams-partidas-v1";
const MAX_VISTAS = 300; // infracciones ya apuntadas que se recuerdan (arbitroVistas)

// De qué consola es la partida (la que sepa leerla), o null
function lectorDe(bytes) {
  if (esPartida3DS(bytes)) return leerPartida3DS;
  if (esPartidaSwSh(bytes)) return leerPartidaSwSh;
  if (esPartidaBDSP(bytes)) return leerPartidaBDSP;
  if (esPartidaDS(bytes)) return leerPartidaDS;
  if (esPartidaGBA(bytes)) return leerPartidaGBA;
  if (esPartidaVitro(bytes)) return leerPartidaVitro;
  if (esPartidaAnil(bytes)) return leerPartidaAnil;
  return null;
}

export function sePuedeLeer(locke) {
  return Boolean(locke && JUEGOS_LEIBLES.includes(locke.juego));
}

function todas() {
  return leer(CLAVE, {}) || {};
}

export function partidaDe(idLocke) {
  return todas()[idLocke] || null;
}

// Quien quiera enterarse de cada partida guardada (los overlays: js/overlays/datos.js)
const oyentes = new Set();
export function alGuardarPartida(funcion) {
  oyentes.add(funcion);
}

function guardarPartida(idLocke, partida) {
  const lista = todas();
  if (partida) lista[idLocke] = partida;
  else delete lista[idLocke];
  escribir(CLAVE, lista);
  for (const funcion of oyentes) {
    try {
      funcion(idLocke, partida);
    } catch (error) {
      console.error(error);
    }
  }
}

export function olvidarPartida(idLocke) {
  guardarPartida(idLocke, null);
}

// Las cajas de los muertos (con muchas vidas no caben en una): las que se marquen o, la
// primera vez, las que se llamen como tal
const NOMBRE_CEMENTERIO = /muert|cementerio|tumba|\brip\b|dead|grave|fallec/i;

export function cajasMuertosDe(partida) {
  if (!partida) return [];
  if (partida.cajasMuertos) return partida.cajasMuertos;
  // Las guardadas cuando solo había una
  return partida.cajaMuertos >= 0 ? [partida.cajaMuertos] : [];
}

export function alternarCajaMuertos(idLocke, posicion) {
  const partida = partidaDe(idLocke);
  if (!partida) return;
  const cajas = cajasMuertosDe(partida);
  partida.cajasMuertos = cajas.includes(posicion) ? cajas.filter((i) => i !== posicion) : [...cajas, posicion].sort((a, b) => a - b);
  delete partida.cajaMuertos;
  guardarPartida(idLocke, partida);
}

// Para el árbitro: la primera especie de cada línea evolutiva (datos/familias.json), qué
// especies son legendarias o singulares y los tipos de cada una (de la Pokédex). Si no se pueden
// bajar, el árbitro sigue sin ellas (y se vuelve a intentar la próxima vez).
const URL_FAMILIAS = new URL("../../datos/familias.json", import.meta.url);
let datosArbitro = null;

async function datosDelArbitro() {
  if (datosArbitro) return datosArbitro;
  let familias = null;
  try {
    const respuesta = await fetch(URL_FAMILIAS);
    if (respuesta.ok) familias = await respuesta.json();
  } catch (error) {
    // sin red ni archivo: sin líneas evolutivas
  }
  const clases = {};
  const tipos = new Map(); // clave de la Pokédex (la especie o su forma) -> tipos de hoy
  try {
    for (const fila of await cargarPokedex()) {
      if (!fila.forma && fila.clase) clases[fila.numero] = fila.clase;
      tipos.set(fila.clave, fila.tipos);
    }
  } catch (error) {
    // sin Pokédex: sin clases ni tipos
  }
  const datos = { familias: familias || {}, clases, tipos };
  if (familias && tipos.size) datosArbitro = datos;
  return datos;
}

// Los tipos de cada Pokémon del equipo para la norma «Monotipo»: los del juego en su generación o, si las
// normas del randomizer del locke los cambian, los que apuntó tu ROM (js/comun/randomizados.js). null, sin saberse.
async function tiposParaElArbitro(locke, juego, tipos) {
  const alAzar = Boolean(locke.randomizer && completarReglas(locke.randomizer.reglas).tipos.modo !== "no");
  let mios = null;
  if (alAzar) {
    const usuario = usuarioActual();
    const { leerRandomizados } = await import("../comun/randomizados.js");
    mios = usuario ? await leerRandomizados(locke.id, usuario.uid).catch(() => null) : null;
  }
  const gen = generacionDeJuego(juego);
  return (p) => {
    // (de las formas, en una ROM con los tipos al azar, no se sabe cuál es la suya)
    if (alAzar) return (!p.idForma && mios && mios[p.id] && mios[p.id].tipos) || null;
    if (p.imagenForma && p.showdown) return [p.showdown]; // Arceus y Silvally: del tipo de su tabla o su disco
    const suyos = tipos.get(p.idForma || p.id) || tipos.get(p.id);
    return suyos ? tiposEnGeneracion(suyos.filter(Boolean), gen, p.idForma) : null;
  };
}

// En Rojo Fuego, el PID (la llave de cada Pokémon) cambia al usar una menta del randomizer (el juego le busca otro
// con la naturaleza nueva: js/randomizer/mentas-gba.js). Si uno ha desaparecido y hay uno nuevo con su misma huella
// (lo que no cambia: entrenador, IV, origen... ver huellaGen3 en ./gba.js), es el mismo: lo apuntado con la llave
// vieja (capturas miradas, muertos, creados en la web, lo del árbitro) pasa a la nueva.
function conLlavesHeredadas(anterior, nueva) {
  const todos = (p) => [...(p.equipo || []), ...(p.cajas || []).flatMap((caja) => caja.pokemon || [])];
  const antes = todos(anterior).filter((p) => p.huella);
  if (!antes.length) return anterior;
  const ahora = todos(nueva);
  const llavesAhora = new Set(ahora.map((p) => p.llave));
  const llavesAntes = new Set(todos(anterior).map((p) => p.llave));
  const idos = new Map(); // huella -> llave de uno que ya no está
  for (const p of antes) if (!llavesAhora.has(p.llave)) idos.set(p.huella, p.llave);
  const cambio = new Map(); // llave vieja -> nueva
  for (const p of ahora) {
    if (!p.huella || llavesAntes.has(p.llave) || !idos.has(p.huella)) continue;
    cambio.set(idos.get(p.huella), p.llave);
    idos.delete(p.huella);
  }
  if (!cambio.size) return anterior;
  const llave = (l) => (cambio.has(l) ? cambio.get(l) : l);
  // Las del árbitro: «mote|llave», «nivel|llave|tope»...
  const enTexto = (texto) => String(texto).split("|").map((parte) => (cambio.has(Number(parte)) && /^\d+$/.test(parte) ? String(cambio.get(Number(parte))) : parte)).join("|");
  const salida = { ...anterior };
  for (const campo of ["mirados", "muertosVistos", "creados", "arbitroSinMote"]) if (anterior[campo]) salida[campo] = anterior[campo].map(llave);
  if (anterior.arbitroVistas) salida.arbitroVistas = anterior.arbitroVistas.map(enTexto);
  return salida;
}

// Lee el archivo y lo guarda. Devuelve { partida } o { error } (texto para enseñar; con
// reintentar o dudoso, puede que a la próxima sí se pueda).
// enVivo: jugando en la web (js/jugar), { equipo, base }: el equipo de ahora mismo, leído de la
// memoria del juego, en lugar del de la partida guardada. Sin partida guardada todavía (bytes
// null), el resto sale de base.
export async function procesarArchivo(locke, bytes, archivo = "", enVivo = null) {
  let leida = null;
  if (bytes) {
    // Una de No$GBA comprimida con el método que no se sabe leer: qué hacer, sin reintentar
    const aviso = avisoGBA(bytes);
    if (aviso) return { error: t(aviso) };
    const lector = lectorDe(bytes);
    // dudoso: puede ser una partida a medio guardar (el emulador escribiendo justo entonces)
    if (!lector) return { error: t("Ese archivo no es una partida que se sepa leer."), dudoso: true };
    if (lector === leerPartidaGBA) await prepararGBA();
    if (lector === leerPartidaVitro) await prepararVitro();
    if (lector === leerPartidaAnil) await prepararAnil();
    // Boundless Black 2 (1 MB; la lee ./nds.js con sus tablas)
    if (lector === leerPartidaDS && bytes.length >= TAM_BOUNDLESS) await prepararBoundless();
    try {
      leida = lector(bytes);
    } catch (error) {
      // Lo normal: el emulador estaba a mitad de guardar
      return { error: t("No se ha podido leer la partida."), reintentar: true };
    }
  }
  const delArchivo = leida;
  // En el de la semana, solo enteras: a medio guardar (o cambiadas a mano sin rehacer sus sumas) no se pueden comprobar
  if (locke.semana && bytes && !(await estaEntera(bytes))) return { error: t("No se ha podido leer la partida."), dudoso: true };
  if (enVivo) leida = { ...(leida || enVivo.base), equipo: enVivo.equipo };
  // Negro 2 / Blanco 2 con «Más generaciones» (randomizer): la partida es como las de Boundless Black 2, pero la aventura
  // (rutas, medallas, level caps) es la del juego. Vale también si el locke no lo dice (se randomizó aparte): solo puede ser eso
  const mezcla = leida.juego === "boundless" && locke.juego === "b2w2";
  const juego = mezcla ? locke.juego : leida.juego;
  if (locke.juego && juego !== locke.juego) {
    const suyo = leida.juego === "boundless" && leida.version === "Blanco 2" ? "b2w2" : leida.juego; // (el hack es de Negro 2)
    return { error: t("Esa partida es de {partida} y el locke, de {locke}.", { partida: nombreDeJuego(suyo), locke: nombreDeJuego(locke.juego) }) };
  }

  const nueva = await convertirPartida(leida);
  const anterior = conLlavesHeredadas(partidaDe(locke.id) || {}, nueva);
  // (De la memoria del emulador no se sabe de qué partida es: la de antes)
  if (!leida.control) Object.assign(nueva, { huella: anterior.huella || "", liga: anterior.liga ?? null });
  // El locke estaba puesto como de Boundless Black 2 y ahora es de su juego: sus rutas y medallas se marcan desde el principio
  if (mezcla && anterior.juego && !anterior.aventura) anterior.mirados = anterior.medallasVistas = [];
  const cajasMuertos = anterior.juego
    ? cajasMuertosDe(anterior)
    : nueva.cajas.flatMap((caja, i) => (NOMBRE_CEMENTERIO.test(caja.nombre) ? [i] : []));

  // Los metidos desde la web solo se dan por vistos si se han metido ya en una caja de muertos: los demás pueden
  // morir luego. Antes se daban todos (también al hacer shiny a uno, que cambia su llave) y no salían al morir:
  // a las partidas de entonces se les quitan, una vez, los que no están en esas cajas (vistosLimpios).
  const enMuertos = new Set(cajasMuertos.flatMap((i) => (nueva.cajas[i] ? nueva.cajas[i].pokemon.map((p) => p.llave) : [])));
  const muertosVistos = new Set((anterior.muertosVistos || []).filter((llave) => anterior.vistosLimpios || enMuertos.has(llave)));
  for (const llave of anterior.metidos || []) if (enMuertos.has(llave)) muertosVistos.add(llave);

  const mirados = new Set(anterior.mirados || []);
  // Con la hierba en los pueblos del randomizer, esos pueblos también son lugares de captura (y
  // Rutas los enseña, como al llegar desde el locke)
  const hierba = Boolean(anterior.hierba) || hayDeLosPueblos(nueva, juego);
  const conHierba = hierba || hierbaEnPueblos(locke);
  if (conHierba) {
    const juegos = leer(CLAVE_HIERBA_RUTAS, {}) || {};
    if (!juegos[juego]) escribir(CLAVE_HIERBA_RUTAS, { ...juegos, [juego]: true });
  }
  const hallazgos = {};
  const marcadas = marcarCapturas(nueva, juego, mirados, conHierba, hallazgos, locke.id);
  // Las medallas nuevas: su gimnasio, superado en «Level caps»
  const medallasVistas = new Set(anterior.medallasVistas || []);
  marcarMedallasNuevas(juego, nueva.medallas, medallasVistas, locke.id);
  // Y la dificultad del juego (Boundless), que cambia los niveles de los combates
  if (leida.dificultad && !mezcla) cambiarDificultadDeCaps(claveDeProgreso(leida.juego, locke.id, "capsPropios"), leida.dificultad);

  // El árbitro de normas (./arbitro.js). La primera lectura solo toma nota: lo que ya había
  // antes de vincular no se acusa
  const primera = !anterior.juego;
  const paraArbitro = locke.arbitro ? await datosDelArbitro() : null;
  const revision = locke.arbitro
    ? revisar({
        arbitro: locke.arbitro,
        partida: nueva,
        cajasMuertos,
        repetidasEnZona: hallazgos.repetidasEnZona,
        deEvento: hallazgos.deEvento,
        tope: locke.arbitro.nivel ? nivelTope(locke) : null,
        familias: paraArbitro.familias,
        clases: paraArbitro.clases,
        tiposDe: locke.arbitro.monotipo ? await tiposParaElArbitro(locke, leida.juego, paraArbitro.tipos) : undefined,
        antes: { vistas: anterior.arbitroVistas, sinMote: primera ? [] : anterior.arbitroSinMote }
      })
    : null;
  const infracciones = revision && !primera ? revision.infracciones : [];

  const partida = {
    ...nueva,
    actualizada: Date.now(),
    archivo,
    cajasMuertos,
    mirados: [...mirados],
    medallasVistas: [...medallasVistas],
    muertosVistos: [...muertosVistos],
    vistosLimpios: true,
    creados: anterior.creados || []
  };
  if (mezcla) partida.aventura = juego;
  if (hierba) partida.hierba = true;
  // En el de la semana, cuál se ha visto sin ninguna medalla (./premio.js) y si lo que ha cambiado cuadra con lo que se ha jugado
  let senales = [];
  if (locke.semana) {
    partida.deCero = nueva.liga || (nueva.medallas || []).some(Boolean) ? anterior.deCero || "" : nueva.huella;
    // (lo de la última vez, con la partida; si se había desvinculado, lo del perfil)
    const antes = [anterior.vigilada, loMio(claveDe(locke)).vigilado].find((cada) => cada && cada.huella === nueva.huella) || null;
    partida.vigilada = delArchivo ? await vigilarPartida(locke, bytes, delArchivo, nueva, antes) : antes;
    senales = ((partida.vigilada || {}).senales || []).filter((senal) => !((antes || {}).senales || []).includes(senal));
  }
  if (revision) {
    // Lo de antes de vincular cuenta como visto, y sin mote también
    const deAntes = primera ? revision.sinMote.map((llave) => `mote|${llave}`) : [];
    partida.arbitroVistas = [...new Set([...revision.vistas, ...deAntes])].slice(-MAX_VISTAS);
    partida.arbitroSinMote = primera ? [] : revision.sinMote;
  }
  guardarPartida(locke.id, partida);
  return { partida, marcadas, primera, infracciones, senales };
}

async function estaEntera(bytes) {
  const { cuentasDe } = await import("./cuentas.js");
  return Boolean(cuentasDe(bytes));
}

async function vigilarPartida(locke, bytes, leida, nueva, antes) {
  try {
    const { vigilar } = await import("./vigilante.js");
    return vigilar(locke, bytes, leida, nueva, antes);
  } catch (error) {
    console.error("No se ha podido comprobar la partida del locke de la semana", error);
    return antes;
  }
}

// ---------- Qué partida es (para el premio del locke de la semana: ./premio.js) ----------

const pokemonDe = (partida) => [...(partida.equipo || []), ...(partida.cajas || []).flatMap((caja) => caja.pokemon)];

// El id de otro locke mío con esa misma partida, o "". Las leídas antes de que hubiera huella, por sus Pokémon
export function otroLockeConLaMisma(idLocke, partida) {
  const suyos = new Set(pokemonDe(partida).map((p) => p.llave).filter(Boolean));
  const otro = Object.entries(todas()).find(([id, otra]) => id !== idLocke && otra && otra.juego === partida.juego
    && (otra.huella ? otra.huella === partida.huella : pokemonDe(otra).some((p) => suyos.has(p.llave))));
  return otro ? otro[0] : "";
}

// Las que se han cambiado con el editor de la web (Pokémon, bolsa, eventos...), las de «Jugar» incluidas. Van con lo ya
// contado para los logros, que está en la cuenta
const EDITADAS = "partidas-editadas";

export function apuntarEditada(leida) {
  const { huella } = controlDe(leida);
  if (huella) contarUnaVez(EDITADAS, [{ id: huella }], () => []);
}

export const estaEditada = (huella) => ((contadores().contados || {})[EDITADAS] || []).includes(huella);

// Los de la caja de los muertos que no se han apuntado ni descartado todavía. Los que ya
// están en el cementerio del locke (misma especie y mote) se dan por apuntados.
export function muertosSinApuntar(idLocke, enCementerio) {
  const partida = partidaDe(idLocke);
  if (!partida) return [];
  const vistos = new Set(partida.muertosVistos || []);
  const yaEstan = new Set(enCementerio.map((muerto) => `${muerto.especie}|${(muerto.mote || "").toLowerCase()}`));
  const enCajas = cajasMuertosDe(partida).flatMap((i) => (partida.cajas[i] ? partida.cajas[i].pokemon : []));
  return enCajas.filter(
    (p) => !vistos.has(p.llave) && !yaEstan.has(`${p.id}|${(p.mote || "").toLowerCase()}`)
  );
}

export function marcarMuertosVistos(idLocke, llaves) {
  const partida = partidaDe(idLocke);
  if (!partida) return;
  partida.muertosVistos = [...new Set([...(partida.muertosVistos || []), ...llaves])];
  guardarPartida(idLocke, partida);
}

// Los Pokémon metidos desde la web (nuevos, clonados, de un equipo): no son capturas de
// ninguna ruta ni, si van a una caja de muertos, muertos que apuntar (procesarArchivo). Se apuntan antes de escribirlos, para que la lectura de
// después ya los encuentre.
export function marcarMetidos(idLocke, llaves) {
  const partida = partidaDe(idLocke);
  if (!partida) return;
  partida.mirados = [...new Set([...(partida.mirados || []), ...llaves])];
  partida.metidos = [...new Set([...(partida.metidos || []), ...llaves])];
  guardarPartida(idLocke, partida);
}

// Los editados que cambian de llave (en DS y GBA, al hacerlos shiny, cambiarles la naturaleza...): siguen siendo los
// mismos. No son capturas nuevas, y en la caja de los muertos salen si no se habían apuntado ya. pares: [[vieja, nueva]]
export function marcarCambiados(idLocke, pares) {
  const partida = partidaDe(idLocke);
  if (!partida) return;
  partida.mirados = [...new Set([...(partida.mirados || []), ...pares.map(([, nueva]) => nueva)])];
  for (const campo of ["muertosVistos", "metidos", "arbitroSinMote"]) {
    const lista = new Set(partida[campo] || []);
    for (const [vieja, nueva] of pares) if (lista.has(vieja)) lista.add(nueva);
    if (lista.size) partida[campo] = [...lista];
  }
  guardarPartida(idLocke, partida);
}

// Los creados de cero en la web (no los clonados): su juego de origen se ve como «NuzTheLocke»
export function marcarCreados(idLocke, llaves, creados = true) {
  const partida = partidaDe(idLocke);
  if (!partida) return;
  const antes = new Set(partida.creados || []);
  for (const llave of llaves) {
    if (creados) antes.add(llave);
    else antes.delete(llave);
  }
  partida.creados = [...antes];
  guardarPartida(idLocke, partida);
}

export function esCreado(idLocke, llave) {
  return ((partidaDe(idLocke) || {}).creados || []).includes(llave);
}

// El equipo de la partida para un combate (como los de «Mis equipos» en elegir-equipo.js)
export function equipoParaCombate(idLocke) {
  const partida = partidaDe(idLocke);
  if (!partida || !partida.equipo.length) return null;
  const pokemon = partida.equipo.filter((p) => !p.huevo).map((p) => pokemonParaCopia(p));
  return JSON.parse(JSON.stringify({ nombre: t("Equipo de la partida"), pokemon }));
}
