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
// la caja, pasan a llevar el dibujo entero. Lo mismo con lo de antes de que contara lo que mide la cabeza
// (1-1-2027): lo encuadrado a mano y lo separado que se movió siguen como estaban
const ENCAJE = 3;
const movida = ({ zoom, x, y }) => (zoom || 1) !== 1 || Boolean(x) || Boolean(y);
const aMano = (capa) => movida({ zoom: capa.zoom, x: capa.despX, y: capa.despY });

// Cómo está una imagen respecto a su caja: cuánto se ha corrido del sitio en el que salió (en las medidas de la
// capa entera, desde el centro de la caja), cuántas veces más grande y cuánto girada. Sin tocar: 0, 0, 1 y 0
const RECTA = { x: 0, y: 0, e: 1, giro: 0 };
const escalaDe = ({ an, al, marco }) => Math.min(an / marco.w, al / marco.h);
const girar = (x, y, grados) => {
  const a = (grados * Math.PI) / 180;
  return [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
};
const medio = ({ marco }, caja) => [marco.x + marco.w / 2 - caja.marco.x - caja.marco.w / 2, marco.y + marco.h / 2 - caja.marco.y - caja.marco.h / 2];
const finas = (n) => Math.round(n * 1000) / 1000;

function colocacion(capa, caja) {
  const ec = escalaDe(caja);
  const e = escalaDe(capa) / ec;
  const giro = ((((capa.giro || 0) - (caja.giro || 0) + 180) % 360) + 360) % 360 - 180;
  const [dx, dy] = girar(capa.x + capa.an / 2 - caja.x - caja.an / 2, capa.y + capa.al / 2 - caja.y - caja.al / 2, -(caja.giro || 0));
  const [mx, my] = girar(...medio(capa, caja), giro);
  return { x: finas(dx / ec - mx * e), y: finas(dy / ec - my * e), e: finas(e), giro: finas(giro), ...(capa.encajeAntes ? { antes: capa.encajeAntes } : null) };
}

// (al separarla y al agrandar el grupo se redondea a enteros: un par de píxeles no cuentan)
function sinTocar(capa, caja) {
  if (!caja) return false;
  const { x, y, e, giro } = colocacion(capa, caja);
  const ec = escalaDe(caja);
  return Math.abs(x * ec) < 2.5 && Math.abs(y * ec) < 2.5 && Math.abs(e - 1) * Math.max(capa.an, capa.al) < 2.5 && Math.abs(giro) < 0.5;
}

// Al revés: qué sitio y tamaño le tocan con esa colocación
function colocada(capa, caja, { x, y, e, giro }) {
  const ec = escalaDe(caja);
  const an = Math.max(1, Math.round(capa.marco.w * e * ec));
  const al = Math.max(1, Math.round(capa.marco.h * e * ec));
  const [mx, my] = girar(...medio(capa, caja), giro);
  const [dx, dy] = girar((x + mx * e) * ec, (y + my * e) * ec, caja.giro || 0);
  const salida = { x: Math.round(caja.x + caja.an / 2 + dx - an / 2), y: Math.round(caja.y + caja.al / 2 + dy - al / 2), an, al };
  const suGiro = Math.round(((caja.giro || 0) + giro) * 10) / 10;
  return suGiro || capa.giro ? { ...salida, giro: suGiro } : salida;
}

export function encajeAlDia(capas) {
  const vieja = (capa) => (CON_IMAGEN.has(capa.tipo) || capa.tipo === "vidas") && !(capa.encaje >= ENCAJE);
  if (!capas.some(vieja)) return capas;
  return capas.map((capa) => {
    if (!vieja(capa)) return capa;
    const nueva = { ...capa, encaje: ENCAJE };
    // (en las vidas, el número que va dentro del corazón)
    if (capa.tipo === "vidas") return capa.numeroY || (capa.numeroEscala || 1) !== 1 ? { ...nueva, encajeAntes: 2 } : nueva;
    if (capa.encaje === 2) {
      if (!capa.encajeAntes && ((capa.trozo === "imagen" && !sinTocar(capa, cajaSuya(capas, capa))) || aMano(capa))) nueva.encajeAntes = 2;
      if (capa.ajustes) nueva.ajustes = Object.fromEntries(Object.entries(capa.ajustes).map(([clave, suyo]) => [clave, movida(suyo) && !suyo.antes ? { ...suyo, antes: 2 } : suyo]));
      return nueva;
    }
    const suelta = capa.trozo === "imagen";
    const suya = suelta && cajaSuya(capas, capa);
    if ((suelta && !sinTocar(capa, suya)) || aMano(capa)) nueva.encajeAntes = true;
    if (capa.ajustes) nueva.ajustes = Object.fromEntries(Object.entries(capa.ajustes).map(([clave, suyo]) => [clave, movida(suyo) ? { ...suyo, antes: true } : suyo]));
    if (suya) {
      const [x, y] = [capa.x + capa.an / 2, capa.y + capa.al / 2];
      nueva.imagenEntera = true;
      nueva.enCaja = (capa.encuadre || "entero") !== "entero" && x > suya.x && x < suya.x + suya.an && y > suya.y && y < suya.y + suya.al;
    }
    return nueva;
  });
}

// ---------- Una imagen separada, cuando cambia quién sale en ella ----------
//
// Mover o agrandar una imagen dentro de su caja es colocar a ese Pokémon (o a ese líder), no al siguiente: cada uno
// tiene la cara en un sitio. La capa apunta para quién se colocó (para: su clave) y, cuando sale otro, este se
// encuadra solo (./imagenes.js) o, si ya se colocó alguna vez, vuelve a como se dejó (colocadas: { [clave]: cómo }).
// Así, al reordenar el equipo cada cual se lleva lo suyo.

const MAX_COLOCADAS = 12;

function quienSale(capa, datos) {
  const deEquipo = capa.tipo === "pokemon";
  if (!deEquipo && !(capa.solo >= 0) && capa.tipo !== "proximo") return null;
  const quien = listaDe(deEquipo ? { tipo: "equipo", solo: capa.posicion || 0 } : capa, datos)[0];
  if (!quien || !(quien.id || quien.imagen)) return null;
  return { clave: quien.id ? `p${quien.idForma || quien.id}` : `r${String(quien.nombre || "").slice(0, 24)}`, ejemplo: Boolean(quien.ejemplo) };
}

// Las que van en su caja, cada una con su caja y quién sale en ella: un Map de capa -> { caja, clave, ejemplo }
function enSusCajas(capas, datos) {
  const salida = new Map();
  for (const capa of capas) {
    if (capa.trozo !== "imagen" || !capa.enCaja || !capa.marco) continue;
    const caja = cajaSuya(capas, capa);
    const quien = caja && quienSale(capa, datos);
    if (quien) salida.set(capa, { caja, ...quien });
  }
  return salida;
}

// (las movidas antes de que se apuntara para quién, el 2-1-2027, valen para quien hubiera: no para los de ejemplo)
export function imagenesAlDia(capas, datos) {
  const suyas = enSusCajas(capas, datos);
  if (!suyas.size) return capas;
  const mide = ({ marco }) => `${Math.round(marco.w)}x${Math.round(marco.h)}`;
  // Lo que ya se colocó para él: aquí o, en una caja igual en la que ya no está, allí
  const guardada = (capa, { caja, clave }) => {
    if ((capa.colocadas || {})[clave]) return capa.colocadas[clave];
    const iguales = [...suyas].filter(([otra, suya]) => otra !== capa && suya.clave !== clave && otra.tipo === capa.tipo && otra.imagen === capa.imagen && mide(suya.caja) === mide(caja));
    const alli = iguales.find(([otra]) => otra.para === clave);
    if (alli) return colocacion(alli[0], alli[1].caja);
    const tuvo = iguales.find(([otra]) => (otra.colocadas || {})[clave]);
    return tuvo ? tuvo[0].colocadas[clave] : null;
  };
  const cuales = new Map();
  for (const [capa, suya] of suyas) {
    if (capa.para === suya.clave) continue;
    const como = guardada(capa, suya);
    if (capa.para || (sinTocar(capa, suya.caja) ? como : suya.ejemplo)) cuales.set(capa, { ...suya, como });
  }
  if (!cuales.size) return capas;
  return capas.map((capa) => {
    const suya = cuales.get(capa);
    if (!suya) return capa;
    const { como } = suya;
    const nueva = { ...capa, ...colocada(capa, suya.caja, como || RECTA) };
    if (capa.para) nueva.colocadas = Object.fromEntries([...Object.entries(capa.colocadas || {}).filter(([clave]) => clave !== capa.para), [capa.para, colocacion(capa, suya.caja)]].slice(-MAX_COLOCADAS));
    if (como) nueva.para = suya.clave;
    else delete nueva.para;
    if (como && como.antes) nueva.encajeAntes = como.antes;
    else if (como || !aMano(capa)) delete nueva.encajeAntes;
    return nueva;
  });
}

// Tras tocar algo en el editor: para quién vale lo que esté movido
export function apuntarParaQuien(capas, datos) {
  for (const [capa, { caja, clave }] of enSusCajas(capas, datos)) {
    if (!sinTocar(capa, caja)) capa.para = clave;
    else {
      delete capa.para;
      if (capa.colocadas) delete capa.colocadas[clave];
    }
  }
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
