// ---------- El premio del locke de la semana ----------
//
// Quien se pasa el locke de la semana (js/comun/semana.js) se lleva los Pokédólares que diga (locke.premio). Cada uno lo juega
// por su cuenta, así que la web lo mira en su partida vinculada, cada vez que la lee:
//
//   · Es nueva: la primera vez que se lee no tiene medallas. Y es siempre la misma, desde la primera medalla hasta el final.
//   · No está en otro locke suyo, ni se usó en otro locke de la semana, ni la tiene otro de los apuntados.
//   · No se ha tocado con el editor de la web (en este locke, además, no se puede: js/versus/partida.js).
//   · Si el locke lleva randomizer, ha randomizado su ROM con las normas del locke.
//   · Ha entrado en el Salón de la Fama (o, en los juegos de los que no se sabe leer, tiene todas las medallas y ha marcado la
//     ROM como pasada), y aún le quedan vidas.
//   · Nada raro en ella. Si ./vigilante.js ve algo que no cuadra (medallas sin combates, el archivo cambiado con otro
//     programa, Pokémon que el juego no puede dar…), o si se han debilitado más Pokémon de los apuntados, el premio espera a
//     que el administrador lo mire (js/versus/semana.js, «Para revisar»).
//
// Qué partida es y si se ha pasado la Liga, de ./convertir.js (controlDe). Lo ganado se queda en perfiles/{uid}.semanas, y de
// ahí lo suma el saldo (js/comun/fichas.js). Lo comprueba la web, no las reglas de Firestore. Las medallas de la clasificación
// salen también de aquí: las de la partida, no las marcadas a mano.

import { usuarioActual } from "../comun/nube.js";
import { cambiarRom, conKanto, estaEliminado, lockePorId, muertosDe, seHaPasadoLaRom, seHaRendido } from "../comun/lockes.js";
import { medallasDelLocke } from "../comun/medallas.js";
import { miPerfil } from "../comun/perfiles.js";
import { apuntarLoMio, claveDe, leerRegistro, loMio, quienesVan, revisionDe } from "../comun/semana.js";
import { confirmar } from "../comun/ventanas.js";
import { t, LOCALE } from "../comun/idioma.js";
import { estaEditada, otroLockeConLaMisma, partidaDe } from "./partidas.js";
import { claveDeSenal, juntarSenales } from "./senales.js";

const SIN_APUNTAR = 3; // debilitados de más que se dejan pasar sin decir nada: menos uno (algún descuido, un combate perdido…)

const deOtro = new Set(); // huellas de partidas que ya son de otro de los apuntados

// Por qué no vale esa partida: "editada", "repetida", "otra" (no es con la que empecé), "empezada" o "" (vale)
function problemaDe(locke, partida, mio) {
  const { huella } = partida;
  if (!huella) return ""; // aún no ha empezado a jugar
  if (estaEditada(huella)) return "editada";
  const enOtraSemana = Object.entries((miPerfil() || {}).semanas || {}).some(([clave, suya]) => clave !== claveDe(locke) && suya.huella === huella);
  if (deOtro.has(huella) || enOtraSemana || otroLockeConLaMisma(locke.id, partida)) return "repetida";
  if (mio.huella === huella) return "";
  if (mio.huella && mio.avanzada) return "otra";
  return partida.deCero === huella ? "" : "empezada";
}

const medallasLeidas = (locke, partida) => medallasDelLocke(locke, partida.version).filter((medalla) => (partida.medallas || [])[medalla.indice]).length;

// Lo que no cuadra: lo que se ha ido viendo en la partida y los debilitados que no se han apuntado (esto, hasta que se apunten)
function senalesDe(locke, partida, mio) {
  const vigilada = partida.vigilada || {};
  const { debilitados = null } = vigilada.cuentas || {};
  const { uid } = usuarioActual();
  const quitadas = Math.max(muertosDe(locke, uid).length, locke.vidasIlimitadas ? 0 : (locke.vidasIniciales || 0) - ((locke.vidas || {})[uid] || 0));
  const deAntes = mio.huella === partida.huella ? mio.senales || [] : [];
  const sinVidas = deAntes.filter((senal) => claveDeSenal(senal) !== "vidas");
  return [
    ...juntarSenales(sinVidas, vigilada.senales || []),
    ...(debilitados !== null && debilitados - quitadas >= SIN_APUNTAR ? [`vidas|${debilitados}|${quitadas}`] : [])
  ];
}

// Las que el administrador aún no ha dado por buenas
export const sinRevisar = (senales, { ok }) => (senales || []).filter((senal) => !ok.includes(claveDeSenal(senal)));

function seLoHaPasado(locke, partida) {
  const conTodas = medallasDelLocke(locke, partida.version).every((medalla) => (partida.medallas || [])[medalla.indice]);
  if (partida.liga === null || partida.liga === undefined) return conTodas && seHaPasadoLaRom(locke, usuarioActual().uid);
  return partida.liga && (!conKanto(locke) || conTodas);
}

// Cómo lo llevo: { cuanto, cobrado, fuera, quitado (por el administrador), random, vinculada, problema, liga, senales: las que
// están sin revisar }
export function comoVaElPremio(locke) {
  const { uid } = usuarioActual();
  const clave = claveDe(locke);
  const mio = loMio(clave);
  const partida = partidaDe(locke.id);
  const problema = partida ? problemaDe(locke, partida, mio) : "";
  const cobrado = Boolean(mio.premio);
  const revision = revisionDe(clave, uid);
  return {
    cuanto: mio.premio || locke.premio || 0,
    cobrado,
    fuera: !cobrado && (locke.estado === "cerrado" || estaEliminado(locke, uid) || seHaRendido(locke, uid)),
    quitado: !cobrado && revision.fuera,
    random: !locke.randomizer || Boolean(mio.random),
    vinculada: Boolean(partida) && !problema,
    problema,
    liga: Boolean(partida) && !problema && seLoHaPasado(locke, partida),
    senales: cobrado ? [] : sinRevisar(partida && !problema ? senalesDe(locke, partida, mio) : mio.senales, revision)
  };
}

let revisando = false;

// Después de leer la partida de un locke de la semana: apunta en el perfil cuál es y cómo va (de ahí sale la clasificación) y,
// si se lo ha pasado, le da el premio
export async function revisarPremio(idLocke) {
  const locke = lockePorId(idLocke);
  const partida = partidaDe(idLocke);
  if (revisando || !locke || !locke.semana || !partida || !partida.huella) return;
  revisando = true;
  try {
    const clave = claveDe(locke);
    const va = comoVaElPremio(locke);
    if (va.problema) return;
    const mio = loMio(clave);
    const { huella } = partida;
    const ahora = {
      huella,
      avanzada: Boolean(partida.liga) || (partida.medallas || []).some(Boolean) || (mio.huella === huella && Boolean(mio.avanzada)), // desde la primera medalla, ya es esa
      leidas: medallasLeidas(locke, partida),
      liga: Boolean(mio.liga) || (va.liga && !va.fuera),
      senales: senalesDe(locke, partida, mio)
    };
    if (Object.keys(ahora).some((campo) => JSON.stringify(ahora[campo]) !== JSON.stringify(mio[campo]))) {
      await apuntarLoMio(clave, { ...ahora, ...(partida.vigilada ? { vigilado: resumenVigilado(partida.vigilada) } : {}) });
    }
    if (!va.liga || va.fuera) return;

    const { uid } = usuarioActual();
    if (!seHaPasadoLaRom(locke, uid)) await cambiarRom(idLocke, true);
    if (va.cobrado || !va.cuanto || !va.random) return;
    const suyo = await leerRegistro(clave);
    const { quitado, senales } = comoVaElPremio(locke); // (con lo que haya revisado ya el administrador)
    if (quitado || senales.length) return;
    const gente = suyo ? await quienesVan(clave, suyo.apuntados) : [];
    if (gente.some((uno) => uno.uid !== uid && uno.huella === partida.huella)) {
      deOtro.add(partida.huella);
      return;
    }
    await apuntarLoMio(clave, { premio: va.cuanto });
    celebrar(locke, va.cuanto);
  } finally {
    revisando = false;
  }
}

// Lo justo para seguir comparando si se desvincula la partida y se vuelve a vincular. Con el diario, para el administrador
const resumenVigilado = ({ huella, cuando, medallas, cuentas, sellos, diario }) => ({ huella, cuando, medallas, cuentas, sellos, diario });

async function celebrar(locke, cuanto) {
  const aLaTienda = await confirmar(
    `${t("¡Te has pasado el locke de la semana!")}\n\n${t("Te llevas {n} Pokédólares por terminar «{locke}». Ya los tienes.", { n: cuanto.toLocaleString(LOCALE), locke: locke.nombre })}`,
    { aceptar: t("Ir a la Tienda"), cancelar: t("Cerrar"), peligro: false }
  );
  if (aLaTienda) (await import("../navegacion.js")).irA("tienda");
}

// Al randomizar la ROM con las normas de un locke (js/randomizer/index.js y js/jugar/index.js)
export async function heRandomizado(idLocke) {
  const locke = lockePorId(idLocke);
  if (!locke || !locke.semana || loMio(claveDe(locke)).random) return;
  await apuntarLoMio(claveDe(locke), { random: true });
}
