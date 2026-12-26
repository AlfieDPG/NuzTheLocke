// ---------- Overlays: las piezas de una capa, y sus partes ----------
//
// Un equipo es una sola capa, pero cada uno de sus Pokémon puede llevar algo distinto de los demás: el color
// de su caja, su borde, su forma, su letra, sus efectos... Lo mismo cada líder, cada caído, cada jugador del
// marcador y cada medalla con su caja. Va en la capa, y solo lo que cambia:
//
//   capa.propios = { [clave]: { sitio, fondo, borde, efSombra... } }
//
// La clave dice quién es (./claveDe): si cambia el orden, cada cual conserva lo suyo. Y si uno se va del
// equipo (o evoluciona, si no tiene mote), lo hereda quien ocupe su sitio: así un equipo de seis colores lo
// sigue siendo aunque cambien los Pokémon, y lo que se prepara con el de ejemplo vale para el de verdad.
//
// Los efectos y los ajustes de imagen (ef... y f...) van a la capa entera, o a una parte de lo que se ve:
//
//   capa.efectos = { caja: { efSombra: true, ... }, imagen: { ... }, letra: { ... } }
//
// Y dentro de lo propio de una pieza, igual: los suyos sueltos (a toda la pieza) y sus «efectos» por partes.

import { seVeElRelleno, seVeElBorde } from "./acabados.js";

// ---------- La imagen de una capa, y su caja ----------
//
// Al separar un Pokémon (./operaciones.js), su imagen se queda en una capa con el dibujo entero (imagenEntera).
// Mientras está en su caja (enCaja) solo se ve por dentro de ella: al moverla se coloca, y nada se sale por los
// bordes. Fuera, se ve entera.

const CON_IMAGEN = new Set(["equipo", "pokemon", "caidos", "lideres", "proximo", "imagen"]);

// La caja de la que salió: la de ese mismo Pokémon en su grupo (o, desagrupadas, la más cercana por debajo)
export function cajaSuya(capas, capa) {
  if (capa.trozo !== "imagen") return null;
  const suyas = capas.filter((otra) => otra.trozo === "caja" && otra.marco && (otra.grupo || "") === (capa.grupo || "") && otra.tipo === capa.tipo && (otra.posicion || 0) === (capa.posicion || 0) && (otra.solo ?? -1) === (capa.solo ?? -1));
  if (suyas.length < 2) return suyas[0] || null;
  const donde = capas.findIndex((otra) => otra.id === capa.id);
  return suyas.filter((otra) => capas.indexOf(otra) < donde).pop() || suyas[0];
}

// Lo guardado antes de que las imágenes se colocaran por la cara (26-12-2026). Lo encuadrado a mano contaba con cómo
// caían entonces, así que se queda como estaba; y las imágenes ya separadas, que solo llevaban lo que se veía en
// la caja, pasan a llevar el dibujo entero
const ENCAJE = 2;
const movida = ({ zoom, x, y }) => (zoom || 1) !== 1 || Boolean(x) || Boolean(y);
// (la imagen sigue donde quedó al separarla: ni ella ni su caja han cambiado de tamaño o de sitio)
const sinTocar = (capa, caja) => Boolean(caja) && ["an", "al"].every((lado, i) => {
  const [medida, eje] = [["w", "h"][i], ["x", "y"][i]];
  return Math.abs(capa[lado] - capa.marco[medida]) < 2 && Math.abs(caja[lado] - caja.marco[medida]) < 2 && Math.abs(capa[eje] - capa.marco[eje] - caja[eje] + caja.marco[eje]) < 2;
});

export function encajeAlDia(capas) {
  const vieja = (capa) => CON_IMAGEN.has(capa.tipo) && !capa.encaje;
  if (!capas.some(vieja)) return capas;
  return capas.map((capa) => {
    if (!vieja(capa)) return capa;
    const nueva = { ...capa, encaje: ENCAJE };
    const suelta = capa.trozo === "imagen";
    const suya = suelta && cajaSuya(capas, capa);
    if ((suelta && !sinTocar(capa, suya)) || movida({ zoom: capa.zoom, x: capa.despX, y: capa.despY })) nueva.encajeAntes = true;
    if (capa.ajustes) nueva.ajustes = Object.fromEntries(Object.entries(capa.ajustes).map(([clave, suyo]) => [clave, movida(suyo) ? { ...suyo, antes: true } : suyo]));
    if (suya) {
      const [x, y] = [capa.x + capa.an / 2, capa.y + capa.al / 2];
      nueva.imagenEntera = true;
      nueva.enCaja = (capa.encuadre || "entero") !== "entero" && x > suya.x && x < suya.x + suya.an && y > suya.y && y < suya.y + suya.al;
    }
    return nueva;
  });
}

// ---------- Las piezas ----------

// Las que se van y vienen, y ocupan un sitio fijo
const POR_SITIO = new Set(["equipo", "jugadores"]);

export function tienePiezas(capa) {
  switch (capa.tipo) {
    case "equipo":
    case "lideres": return true;
    case "caidos": return !["lista", "contador"].includes(capa.estilo);
    case "jugadores": return capa.estilo !== "versus";
    case "medallas": return (capa.estilo || "sueltas") === "sueltas";
    default: return false;
  }
}

// Lo que enseña una capa, en su orden. Con «solo», nada más ese (./operaciones.js, separar)
export function listaDe(capa, datos) {
  const todas = lasDe(capa, datos);
  return capa.solo >= 0 ? todas.slice(capa.solo, capa.solo + 1) : todas;
}

function lasDe(capa, datos) {
  const d = datos || {};
  const cuantos = (deSerie) => Math.max(1, Math.min(30, Math.round(capa.maximo) || deSerie));
  if (capa.tipo === "equipo") return (d.equipo || []).slice(0, 6);
  if (capa.tipo === "jugadores") return d.jugadores || [];
  if (capa.tipo === "medallas") return d.medallas || [];
  if (capa.tipo === "proximo") return [d.proximoLider || { nombre: d.proximo || "–" }];
  // Los últimos en caer, el más reciente primero
  if (capa.tipo === "caidos") return (d.caidos || []).slice(-cuantos(6)).reverse();
  if (capa.tipo !== "lideres") return [];
  const todos = d.lideres || [];
  const lista = capa.cuales === "pendientes" ? todos.filter((lider) => !lider.hecho) : todos;
  const maximo = cuantos(8);
  if (lista.length <= maximo) return lista;
  // Si hay más de los que caben, los que tocan ahora
  const proximo = Math.max(0, lista.findIndex((lider) => !lider.hecho));
  const desde = Math.min(capa.cuales === "todos" ? Math.floor(proximo / maximo) * maximo : proximo, lista.length - maximo);
  return lista.slice(desde, desde + maximo);
}

function claveDe(tipo, cosa, indice) {
  if (tipo === "medallas") return `n${indice}`;
  if (tipo === "lideres" || tipo === "jugadores") return `${tipo[0]}${String(cosa.nombre || indice).slice(0, 24)}`;
  // Con mote, por su mote: así sigue siendo él al evolucionar
  return cosa.mote && cosa.mote !== cosa.especie ? `m${cosa.mote.slice(0, 24)}` : `p${cosa.idForma || cosa.id}`;
}

// [{ indice, clave, cosa, nombre, guardada, propio }]. guardada: con qué clave está lo suyo (puede ser la de
// quien ocupaba antes su sitio); propio: lo suyo, o null si va como los demás
export function piezasDe(capa, datos) {
  if (!capa || !tienePiezas(capa)) return [];
  const propios = capa.propios || {};
  const veces = {};
  const desde = capa.solo >= 0 ? capa.solo : 0;
  const piezas = listaDe(capa, datos).map((cosa, i) => {
    const indice = desde + i;
    const base = claveDe(capa.tipo, cosa, indice);
    veces[base] = (veces[base] || 0) + 1;
    return { indice, cosa, clave: veces[base] > 1 ? `${base}#${veces[base]}` : base, nombre: cosa.mote || cosa.nombre || cosa.especie || "" };
  });
  const presentes = new Set(piezas.map((pieza) => pieza.clave));
  const vacantes = POR_SITIO.has(capa.tipo) ? Object.keys(propios).filter((clave) => !presentes.has(clave)).sort() : [];
  return piezas.map((pieza) => {
    const guardada = propios[pieza.clave] ? pieza.clave : vacantes.find((clave) => propios[clave].sitio === pieza.indice) || "";
    return { ...pieza, guardada, propio: guardada ? propios[guardada] : null };
  });
}

// ---------- Las partes ----------

// En qué se puede separar una capa para darle efectos: [id, nombre]. Con una sola, nada que elegir
export function partesDe(capa) {
  const { tipo } = capa;
  if (capa.trozo) return [];
  const partes = seVeElRelleno(capa) || seVeElBorde(capa) ? [["caja", "Caja"]] : [];
  if (["equipo", "pokemon", "lideres", "proximo"].includes(tipo) || (tipo === "caidos" && tienePiezas(capa))) {
    partes.push(["imagen", "Imagen"]);
    if (tipo === "proximo" || capa.nombre || capa.nivel || capa.tipos || capa.verEtiqueta) partes.push(["letra", "Texto"]);
  } else if (tipo === "imagen") partes.push(["imagen", "Imagen"]);
  else if (["texto", "dato", "jugadores"].includes(tipo)) partes.push(["letra", "Texto"]);
  else if (["vidas", "medallas", "caidos", "aviso"].includes(tipo)) partes.push(["letra", "Lo de dentro"]);
  return partes.length > 1 ? partes : [];
}

export const esEfecto = (prop) => /^(ef|f)[A-Z]/.test(prop);

// ¿Hay alguno puesto? (en la capa o en lo suyo de una pieza; en todo o en una parte)
export function hayEfectos(capa, propio, parte) {
  const vista = comoSeVe(capa, propio, parte);
  return ["efSombra", "efTrazo", "efLuz", "efTinte"].some((prop) => vista[prop]) || Object.keys(vista).some((prop) => /^f[A-Z]/.test(prop) && vista[prop]);
}

function juntarPartes(unas, otras) {
  if (!otras) return unas;
  const salida = { ...(unas || {}) };
  for (const [parte, suyos] of Object.entries(otras)) salida[parte] = { ...(salida[parte] || {}), ...suyos };
  return salida;
}

// ---------- Leer ----------

// La capa con lo propio de una pieza por encima
export function conLoSuyo(capa, propio) {
  if (!propio) return capa;
  const { sitio, efectos, ...suyo } = propio;
  const salida = { ...capa, ...suyo };
  if (efectos) salida.efectos = juntarPartes(capa.efectos, efectos);
  return salida;
}

// Lo que valen las opciones de lo que se está tocando: la capa, una pieza (propio: lo suyo, aunque sea {}) o
// una parte. Los efectos de la capa entera no son de ninguna pieza: van sobre todas a la vez
export function comoSeVe(capa, propio = null, parte = "") {
  const junta = conLoSuyo(capa, propio);
  const de = parte ? (junta.efectos || {})[parte] || {} : propio || capa;
  const salida = {};
  for (const [prop, valor] of Object.entries(junta)) if (!esEfecto(prop)) salida[prop] = valor;
  for (const [prop, valor] of Object.entries(de)) if (esEfecto(prop)) salida[prop] = valor;
  return salida;
}

// ¿Esa opción es suya, o va como en las demás?
export function esSuya(propio, prop, parte = "") {
  if (!propio) return false;
  return parte && esEfecto(prop) ? prop in ((propio.efectos || {})[parte] || {}) : prop in propio;
}
export const llevaAlgoSuyo = (propio) => Boolean(propio) && Object.keys(propio).some((prop) => prop !== "sitio");

// ---------- Escribir ----------

// Los cambios, en la capa, en una de sus piezas o en una parte. (pieza: una de piezasDe, recién pedida)
export function escribirEn(capa, { pieza = null, parte = "" }, cambios) {
  let donde = capa;
  if (pieza) {
    const propios = { ...(capa.propios || {}) };
    const antes = pieza.propio || {};
    // Lo que era de quien ocupaba su sitio pasa a ser suyo
    if (pieza.guardada && pieza.guardada !== pieza.clave) delete propios[pieza.guardada];
    donde = { ...antes, sitio: pieza.indice };
    propios[pieza.clave] = donde;
    capa.propios = propios;
  }
  for (const [prop, valor] of Object.entries(cambios)) {
    if (parte && esEfecto(prop)) donde.efectos = juntarPartes(donde.efectos, { [parte]: { [prop]: valor } });
    else donde[prop] = valor;
  }
}

function limpiar(capa, clave) {
  if (capa.propios[clave] && !llevaAlgoSuyo(capa.propios[clave])) delete capa.propios[clave];
  if (!Object.keys(capa.propios).length) delete capa.propios;
}

// Como los demás: en una opción (y su parte) o, sin decir cuál, en todas
export function quitarLoSuyo(capa, pieza, prop = "", parte = "") {
  if (!pieza || !(capa.propios || {})[pieza.guardada]) return;
  capa.propios = { ...capa.propios };
  if (!prop) delete capa.propios[pieza.guardada];
  else {
    const suyo = { ...capa.propios[pieza.guardada] };
    if (parte && esEfecto(prop)) {
      const { [prop]: fuera, ...quedan } = (suyo.efectos || {})[parte] || {};
      suyo.efectos = { ...suyo.efectos, [parte]: quedan };
      if (!Object.keys(quedan).length) delete suyo.efectos[parte];
      if (!Object.keys(suyo.efectos).length) delete suyo.efectos;
    } else delete suyo[prop];
    capa.propios[pieza.guardada] = suyo;
  }
  limpiar(capa, pieza.guardada);
}

// Al revés: lo de esta pieza, para todas
export function ponerATodas(capa, pieza) {
  if (!pieza || !pieza.propio) return;
  const { sitio, efectos, oculta, ...suyo } = pieza.propio;
  Object.assign(capa, suyo);
  if (efectos) capa.efectos = juntarPartes(capa.efectos, efectos);
  const propios = {};
  for (const [clave, otro] of Object.entries(capa.propios)) {
    if (clave === pieza.guardada) continue;
    // Las demás se quedan solo con lo que esta no traía
    const queda = Object.fromEntries(Object.entries(otro).filter(([prop]) => !(prop in suyo) && !(prop === "efectos" && efectos)));
    if (llevaAlgoSuyo(queda)) propios[clave] = queda;
  }
  if (Object.keys(propios).length) capa.propios = propios;
  else delete capa.propios;
}

// Lo mismo en todas las piezas (al agrandar la capa: su letra, sus esquinas, sus grosores...)
export function enLosPropios(capa, original, cambiar) {
  if (!original.propios) return;
  capa.propios = Object.fromEntries(Object.entries(original.propios).map(([clave, propio]) => {
    const nuevo = { ...propio };
    cambiar(nuevo, propio);
    return [clave, nuevo];
  }));
}
