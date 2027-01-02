// ---------- Overlays: dibujar uno en un lienzo (canvas) ----------
//
// Lo mismo pinta el editor («Overlays»), la página que se pone en OBS (overlay.html), las miniaturas y
// el PNG que se descarga: así lo que ves al editar es lo que sale en el directo.
//
// Un overlay: { ancho, alto, capas: [capa], idioma } y, aparte, sus datos (los de tu partida y tu locke,
// que va apuntando la web: ver ./datos.js). Cada capa: { id, tipo, x, y, an, al, opacidad, oculta, ...lo
// suyo }; las de más abajo en la lista se pintan encima.
//
// Cada capa se dibuja en su propio lienzo, como si estuviera en (0, 0), y luego se pone en su sitio con
// su giro, su opacidad, su fusión y sus efectos (sombra, contorno, luz, tinte y ajustes de imagen). Al
// editar y en OBS ese lienzo se guarda: mover una capa no vuelve a dibujar ninguna.
//
// Un Pokémon del equipo puede llevar algo distinto de los demás, y los efectos pueden ir solo a la caja, a la
// imagen o a la letra: ver ./piezas.js. Lo que lleva efectos propios se dibuja aparte y se pone en su sitio
// con ellos (conEfectos).
//
// El dibujo está repartido: ./formas.js (siluetas), ./texturas.js, ./acabados.js (rellenos, bordes y
// marcos), ./adornos.js, ./letras.js (textos) e ./imagenes.js (pedirlas y encajarlas).

import { urlsRetrato, urlsArte, urlSpritePixel } from "../comun/imagenes.js";
import { coloresTipo, urlIconoTipo, TIPOS_ES, TIPOS_EN, TIPOS_OTROS } from "../comun/tipos.js";
import { FORMAS, trazar, interior, huecoPara, existeForma } from "./formas.js";
import {
  pintarCaja, rematarCaja, cajaEntera, margenDe, grosorDe, pintarMarco, trazarHueco, dibujoDeHueco, seVeElRelleno, seVeElBorde, acabadoDe, rellenoDe, colorDeCaja, saten
} from "./acabados.js";
import { pintarAdorno, unidadDe } from "./adornos.js";
import { escribir as escribirLetra, medirTexto, tintaDe, trozosDeTexto } from "./letras.js";
import { pedirImagen, esperarImagenes, quedanImagenes, alLlegarImagen, imagenesEchadasEnFalta, recorteDe, encajar, ponerImagen, pintarIcono } from "./imagenes.js";
import { FUENTES, prepararFuentes, alLlegarFuente } from "./fuentes.js";
import { oscuro, claro, mezclar, conAlfa, esClaro, esNada, haciaColor, sombrear } from "./colores.js";
import { listaDe, piezasDe, tienePiezas, conLoSuyo, comoSeVe, cajaSuya, encajeAlDia, imagenesAlDia } from "./piezas.js";
import { sucesosDeMuestra, nombreDeSuceso, letreroDe, movimientoDe, estaApagado } from "./avisos.js";
import { t } from "../comun/idioma.js";

export { FUENTES, prepararFuentes, esperarImagenes, quedanImagenes };

// «Nv. 50» en cada idioma
const NIVEL = { es: "Nv.", en: "Lv.", fr: "N.", it: "Lv.", pt: "Nv." };

// ---------- De qué está hecha una capa ----------
//
// Para separar una capa en otras sueltas (./operaciones.js), se pinta una vez en un lienzo de nada y cada cosa
// se va apuntando según sale (./elementosDe): dónde está y qué capa la dibujaría igual.
//
//   nombre    cómo se llama; «» si ya lo dice la capa
//   x y an al giro    su sitio dentro de la capa
//   cambios   lo que lleva la capa nueva (siempre, su tipo) por encima de lo que herede de «base»
//   parte     de qué parte es, para llevarse sus efectos: caja, imagen o letra («» si no lleva los de ninguna)
//
// Las que siguen siendo del mismo tipo (la imagen de un Pokémon, un líder...) llevan «solo» (cuál de la lista) y
// «trozo» (qué parte se pinta), y «marco»: lo que medía la capa entera y qué cacho de ella es este.

let apuntados = null;

function apuntar(nombre, { x, y, w, h }, cambios, { base = null, parte = "letra", ...mas } = {}) {
  if (apuntados) apuntados.push({ nombre, x, y, an: w, al: h, cambios, base, parte, ...mas });
}

// Un cacho de esta misma capa: «zona» es lo que ocupa dentro de ella
function apuntarTrozo(trozo, zona, capa, parte, mas = {}) {
  if (!apuntados || zona.w <= 0 || zona.h <= 0) return;
  const x = Math.floor(zona.x);
  const y = Math.floor(zona.y);
  const caja = { x, y, w: Math.max(1, Math.ceil(zona.x + zona.w) - x), h: Math.max(1, Math.ceil(zona.y + zona.h) - y) };
  apuntar("", caja, { tipo: capa.tipo, trozo, marco: { an: capa.an, al: capa.al, ...caja }, ...mas }, { base: capa, parte });
}

// La imagen, con su caja aparte: el dibujo entero, que en la caja solo se ve por dentro (./piezas.js, cajaSuya).
// Sin caja no hay con qué taparla: se queda con lo que se ve
function apuntarImagen(img, sitio, giro, capa, { conCaja, suelta, seVe }) {
  if (!apuntados) return;
  const encuadrada = !suelta && (capa.encuadre || "entero") !== "entero";
  if (!conCaja && !suelta) return void apuntarTrozo("imagen", seVe, capa, "imagen");
  apuntarTrozo("imagen", loDibujado(img, sitio, giro, capa.imgTrazo || 0), capa, "imagen", { imagenEntera: true, enCaja: conCaja && encuadrada });
}

// ¿Toca pintar esa parte? (en una capa entera, todas)
const toca = (capa, trozo) => !capa.trozo || capa.trozo === trozo;

const SIN_CAJA = { silueta: "tarjeta", radio: 0, relleno: "color", fondoOpacidad: 0, borde: "", grosorBorde: 0, acabado: "liso", bordado: false, degradado: false, textura: "" };

// Escribir, apuntándolo si se está separando. que: { nombre, texto, de }, para lo que sale del locke: el texto
// con sus {datos} y, si son de un Pokémon, un líder o un jugador, de cuál (./rellenarTexto)
function escribir(ctx, dato, x, y, w, h, c, tamano = c.tamano || 24, alinear = c.alinear || "center", { nombre = "", texto = String(dato ?? ""), de = null, rol = "" } = {}) {
  if (apuntados && texto.trim() && w > 2 && h > 2) {
    apuntar(nombre, { x, y, w, h }, { tipo: "texto", texto, ...SIN_CAJA, ...(de ? { de } : null), ...(rol ? { rol } : null), tamano, alinear, parrafo: Boolean(c.parrafo), curva: c.curva || 0 }, { base: c });
  }
  escribirLetra(ctx, dato, x, y, w, h, c, tamano, alinear);
}

// Lo mismo con un dibujito. que: { nombre, y lo que lo enciende: cuenta y desde }
function ponerIcono(ctx, id, x, y, lado, color, { borde = "", grosor = 0 } = {}, { nombre = t(nombreDeIcono(id)), vacio = "", llena = true, ...que } = {}) {
  if (apuntados) apuntar(nombre, { x, y, w: lado, h: lado }, { tipo: "icono", icono: existeForma(id) ? id : "corazon", colorLleno: color, colorVacio: vacio, contorno: grosor > 0 ? borde : "", grosorContorno: borde ? grosor : 0, ...que });
  const tono = llena ? color : vacio;
  if (tono) pintarIcono(ctx, id, x, y, lado, tono, { borde, grosor });
}

// De cuál de una lista es un dato (./piezas.js, listaDe)
const deCual = (capa, indice) => (capa.tipo === "pokemon"
  ? { tipo: "equipo", solo: capa.posicion || 0 }
  : { tipo: capa.tipo, solo: capa.solo >= 0 ? capa.solo : indice, ...(capa.maximo ? { maximo: capa.maximo } : null), ...(capa.cuales ? { cuales: capa.cuales } : null) });

// ---------- Las imágenes de un Pokémon (o de un líder) según la capa ----------

const ESTILOS_PIXEL = new Set(["retrato", "sprite"]);

// Los retratos de Pokémon Showdown no dan permiso para usarlos en un lienzo: hay copia en la web
const URL_SHOWDOWN = /^https:\/\/play\.pokemonshowdown\.com\/sprites\/trainers\/([\w-]+\.png)$/;
export const imagenPermitida = (url) => String(url || "").replace(URL_SHOWDOWN, "img/entrenadores/$1");

function urlsDe(p, estilo) {
  if (!p) return [];
  if (p.retrato) return [imagenPermitida(p.retrato)];
  if (estilo === "arte") return urlsArte(p);
  if (estilo === "sprite") return [urlSpritePixel(p.idForma || p.id), urlSpritePixel(p.id)];
  return urlsRetrato(p);
}

// Con qué se recuerda el encuadre de cada uno (capa.ajustes): va con el Pokémon, no con su sitio, así que
// al cambiar el orden del equipo cada cual conserva el suyo
export const claveDeAjuste = (p) => (p ? (p.retrato ? `r${(p.especie || "").slice(0, 24)}` : `p${p.idForma || p.id}`) : "");

// ---------- Rejillas ----------

function celdas(zona, cuantas, columnasPedidas, separacion = 0, centrar = false) {
  const columnas = Math.max(1, Math.min(cuantas, Math.round(columnasPedidas) || cuantas));
  const filas = Math.max(1, Math.ceil(cuantas / columnas));
  const sep = Math.max(0, separacion || 0);
  const w = (zona.w - sep * (columnas - 1)) / columnas;
  const h = (zona.h - sep * (filas - 1)) / filas;
  const faltan = filas * columnas - cuantas;
  return Array.from({ length: cuantas }, (_, i) => {
    const fila = Math.floor(i / columnas);
    const corre = centrar && fila === filas - 1 ? (faltan * (w + sep)) / 2 : 0;
    return { x: zona.x + (i % columnas) * (w + sep) + corre, y: zona.y + fila * (h + sep), w, h };
  });
}

// Hexágonos juntos, como un panal: filas de «columnas», cada otra fila corrida medio hexágono (con una
// sola columna, en zigzag). Del tamaño que quepa, centrado en la capa.
function celdasPanal(zona, cuantas, columnasPedidas, separacion = 0) {
  const columnas = Math.max(1, Math.min(cuantas, Math.round(columnasPedidas) || cuantas));
  const filas = Math.max(1, Math.ceil(cuantas / columnas));
  const sep = Math.max(0, separacion || 0);
  const corre = filas > 1 ? 0.5 : 0;
  const r = Math.max(1, Math.min(
    (zona.w - sep * (columnas - 1 + corre)) / (Math.sqrt(3) * (columnas + corre)),
    (zona.h - sep * 0.866 * (filas - 1)) / (2 + 1.5 * (filas - 1))
  ));
  const w = Math.sqrt(3) * r;
  const h = 2 * r;
  const pasoX = w + sep;
  const pasoY = 1.5 * r + sep * 0.866;
  const x0 = zona.x + (zona.w - (columnas * w + (columnas - 1) * sep + corre * pasoX)) / 2;
  const y0 = zona.y + (zona.h - (h + (filas - 1) * pasoY)) / 2;
  return Array.from({ length: cuantas }, (_, i) => {
    const fila = Math.floor(i / columnas);
    return { x: x0 + (i % columnas) * pasoX + (fila % 2) * corre * pasoX, y: y0 + fila * pasoY, w, h };
  });
}

// El primero en grande y los demás en rejilla, a su lado (o debajo, si la capa es alta)
function celdasDestacado(zona, cuantas, separacion = 0) {
  const sep = Math.max(0, separacion || 0);
  if (cuantas < 2) return celdas(zona, cuantas, 1, sep);
  const tumbada = zona.w >= zona.h;
  const largo = tumbada ? zona.w : zona.h;
  const parte = Math.min(largo * 0.42, (tumbada ? zona.h : zona.w) * 1.25);
  const grande = tumbada ? { x: zona.x, y: zona.y, w: parte, h: zona.h } : { x: zona.x, y: zona.y, w: zona.w, h: parte };
  const resto = tumbada
    ? { x: zona.x + parte + sep, y: zona.y, w: zona.w - parte - sep, h: zona.h }
    : { x: zona.x, y: zona.y + parte + sep, w: zona.w, h: zona.h - parte - sep };
  return [grande, ...celdas(resto, cuantas - 1, mejorRejilla(cuantas - 1, resto.w, resto.h, 0.05, 0.9).columnas, sep, true)];
}

// Las columnas con las que las cosas salen más grandes (prop: ancho entre alto de cada una)
export function mejorRejilla(n, w, h, sep = 0.12, prop = 1) {
  let mejor = { columnas: 1, lado: 0 };
  for (let columnas = 1; columnas <= n; columnas++) {
    const filas = Math.ceil(n / columnas);
    const lado = Math.min(w / prop / (columnas + (columnas - 1) * sep), h / (filas + (filas - 1) * sep));
    if (lado > mejor.lado) mejor = { columnas, lado };
  }
  return mejor;
}

export const DISPOSICIONES = { rejilla: "Rejilla", panal: "Panal", zigzag: "Zigzag", escalera: "Escalera", abanico: "Abanico", destacado: "Uno grande" };

function cajasDe(capa, cuantas, zona = { x: 0, y: 0, w: capa.an, h: capa.al }) {
  // Los hexágonos de antes, sin «disposicion», iban siempre en panal
  const como = capa.disposicion || (capa.silueta === "hexagono" ? "panal" : "rejilla");
  if (como === "panal") return celdasPanal(zona, cuantas, capa.columnas, capa.separacion);
  if (como === "destacado") return celdasDestacado(zona, cuantas, capa.separacion);
  const columnas = Math.max(1, Math.min(cuantas, Math.round(capa.columnas) || cuantas));
  if (como === "zigzag") {
    const alto = columnas > 1;
    const mueve = alto ? (zona.h / Math.ceil(cuantas / columnas)) * 0.18 : zona.w * 0.14;
    const base = celdas(alto ? { ...zona, h: zona.h - mueve } : { ...zona, w: zona.w - mueve }, cuantas, columnas, capa.separacion, true);
    return base.map((celda, i) => (alto ? { ...celda, y: celda.y + ((i % columnas) % 2 ? mueve : 0) } : { ...celda, x: celda.x + (i % 2 ? mueve : 0) }));
  }
  if (como === "escalera") {
    const salto = (zona.h * 0.42) / Math.max(1, cuantas - 1);
    return celdas({ ...zona, h: zona.h * 0.58 }, cuantas, cuantas, capa.separacion).map((celda, i) => ({ ...celda, y: celda.y + salto * (cuantas - 1 - i) }));
  }
  if (como === "abanico") {
    // Como las cartas en la mano: giradas alrededor de un punto que queda por debajo
    const h = zona.h * 0.84;
    const w = Math.min(h * 0.74, (zona.w / cuantas) * 1.5);
    const total = Math.min(48, 8 * (cuantas - 1));
    const libre = zona.w - w - h * Math.sin((total * Math.PI) / 360);
    return Array.from({ length: cuantas }, (_, i) => {
      const k = cuantas > 1 ? i / (cuantas - 1) - 0.5 : 0;
      return { x: zona.x + (zona.w - w) / 2 + k * libre, y: zona.y + zona.h * 0.03 + 4 * k * k * zona.h * 0.12, w, h, giro: k * total };
    });
  }
  return celdas(zona, cuantas, columnas, capa.separacion, Boolean(capa.disposicion));
}

// ---------- Cajas ----------

const siluetaDe = (capa) => (existeForma(capa.silueta) ? capa.silueta : "tarjeta");
const RECTAS = new Set(["tarjeta", "pildora", "chaflan", "tecnica", "pixelada", "papel", "inclinada", "celo"]);

// Las que son más un dibujo que una caja
const DELANTE = new Set(["mancha", "salpicadura", "nube", "brochazo", ...Object.keys(FORMAS).filter((id) => FORMAS[id].grupo === "dibujos" || FORMAS[id].regular)]);

const meter = (zona, m) => ({ x: zona.x + m, y: zona.y + m, w: Math.max(1, zona.w - m * 2), h: Math.max(1, zona.h - m * 2) });

// Lo que queda libre dentro de una caja: lejos del borde y de lo que quite su forma
function dentroDe(capa, caja) {
  const silueta = siluetaDe(capa);
  const zona = interior(silueta, caja.x, caja.y, caja.w, caja.h);
  return meter(zona, margenDe(capa, caja.w, caja.h) * (RECTAS.has(silueta) ? 1 : 0.4));
}

const extraDe = (capa) => ({ imagen: capa.relleno === "imagen" && capa.fondoSrc ? pedirImagen([capa.fondoSrc]) : null });

// Con efectos por partes, las cajas van a su propio lienzo (./porPartes)
let lienzoDeCajas = null;

// La caja entera de una capa que lleva algo escrito (y lo que queda libre dentro)
function cajaDeCapa(ctx, capa, caja = { x: 0, y: 0, w: capa.an, h: capa.al }) {
  if (apuntados && (seVeElRelleno(capa) || seVeElBorde(capa))) apuntarCaja(caja, capa);
  cajaEntera(lienzoDeCajas || ctx, caja.x, caja.y, caja.w, caja.h, capa, extraDe(capa));
  return seVeElRelleno(capa) || seVeElBorde(capa) || capa.grosorBorde > 0 ? dentroDe(capa, caja) : { ...caja };
}

const apuntarCaja = (caja, capa, trozo = "", nombre = t("Caja")) => apuntar(nombre, caja, {
  tipo: "forma", relleno: rellenoDe(capa), acabado: acabadoDe(capa), textura: capa.textura || "", ...(trozo ? { trozo } : null)
}, { base: capa, parte: "caja" });

// La caja que lleva una imagen entre el relleno y el borde. Los efectos salen de las dos cosas juntas
function cajaPartida(ctx, capa, { x, y, w, h }, extra) {
  const ef = (capa.efectos || {}).caja;
  const relleno = (g) => pintarCaja(g, x, y, w, h, capa, extra);
  const borde = (g) => rematarCaja(g, x, y, w, h, capa, extra);
  const zona = agrandada({ x, y, w, h }, aireDeCaja(capa));
  return {
    pintar: () => conEfectos(ctx, ef, zona, capa, (g) => {
      relleno(g);
      if (seNotan(ef)) borde(g);
    }, relleno),
    rematar: () => conEfectos(ctx, ef && { ...ef, efSombra: false, efTrazo: false, efLuz: false }, zona, capa, borde)
  };
}

// ---------- Un Pokémon en su hueco ----------

function nombreDePokemon(p, capa) {
  if (capa.queNombre === "especie") return p.especie || p.nombre || "";
  return p.mote || p.especie || p.nombre || "";
}

function lineasDe(p, capa, idioma, t) {
  const lineas = [];
  const nivel = p.nivel ? `${NIVEL[idioma] || "Lv."} ${p.nivel}` : "";
  const juntos = capa.nivel && capa.nivelEn === "nombre" && nivel;
  if (capa.nombre) lineas.push({ que: "texto", texto: juntos ? `${nombreDePokemon(p, capa)}  ${p.nivel}` : nombreDePokemon(p, capa), t, alto: t * 1.12, conDatos: `${capa.queNombre === "especie" ? "{especie}" : "{nombre}"}${juntos ? "  {nivel}" : ""}` });
  if (capa.nivel && nivel && (!juntos || !capa.nombre) && capa.nivelEn !== "esquina") lineas.push({ que: "texto", texto: nivel, t: t * 0.78, alto: t * 0.92, conDatos: `${NIVEL[idioma] || "Lv."} {nivel}` });
  if (capa.verEtiqueta && p.etiqueta) lineas.push({ que: "texto", texto: p.etiqueta, t: t * 0.66, alto: t * 0.8, conDatos: "{etiqueta}" });
  if (capa.tipos && (p.tipos || []).length && capa.tiposEn !== "iconos") lineas.push({ que: "tipos", alto: t * 1.05 });
  return lineas;
}

const coloresDe = (cosa) => (cosa.tipos || [cosa.tipo]).map((tipo) => coloresTipo[tipo]).filter(Boolean);

// La letra (y su contorno) del color de sus tipos: liso, con luz o de uno a otro
function letraDeTipo(capa, [uno, dos]) {
  if (!uno || !(capa.letraTipo || capa.contornoTipo)) return capa;
  const salida = { ...capa };
  if (capa.letraTipo) {
    const conLuz = capa.letraTipo === "luz";
    salida.color = conLuz ? claro(uno, 0.45) : uno;
    salida.color2 = conLuz ? oscuro(uno, 0.2) : capa.letraTipo === "tipos" ? dos || oscuro(uno, 0.45) : "";
  }
  // (con la letra ya de ese color, el contorno va más oscuro: si no, no se distinguirían)
  if (capa.contornoTipo) salida.contorno = capa.letraTipo ? oscuro(uno, 0.6) : uno;
  return salida;
}

function chipsDeTipos(ctx, tipos, x, y, w, h, idioma, capa, alinear = "center") {
  const nombres = idioma === "es" ? TIPOS_ES : TIPOS_OTROS[idioma] || TIPOS_EN;
  const lista = (tipos || []).slice(0, 2);
  const sep = h * 0.2;
  const an = Math.min((w - sep * (lista.length - 1)) / lista.length, h * 3.9);
  let cx = alinear === "left" ? x : x + (w - (an * lista.length + sep * (lista.length - 1))) / 2;
  for (const tipo of lista) {
    ctx.beginPath();
    trazar(ctx, "pildora", cx, y + h * 0.08, an, h * 0.84);
    ctx.fillStyle = coloresTipo[tipo] || "#888888";
    ctx.fill();
    escribirLetra(ctx, nombres[tipo] || tipo, cx + h * 0.2, y + h * 0.08, an - h * 0.4, h * 0.84,
      { fuente: capa.fuente, fuentePropia: capa.fuentePropia, color: "#ffffff", contorno: "#000000", grosorContorno: Math.max(1, h * 0.1) }, h * 0.54, "center");
    cx += an + sep;
  }
}

// Los iconos de sus tipos, en redondo
function iconosDeTipos(ctx, tipos, x, y, lado, tumbados = false) {
  (tipos || []).slice(0, 2).forEach((tipo, i) => {
    const cx = x + (tumbados ? i * lado * 1.12 : 0);
    const cy = y + (tumbados ? 0 : i * lado * 1.12);
    ctx.beginPath();
    ctx.arc(cx + lado / 2, cy + lado / 2, lado / 2, 0, Math.PI * 2);
    ctx.fillStyle = coloresTipo[tipo] || "#888888";
    ctx.fill();
    ctx.lineWidth = Math.max(1, lado * 0.07);
    ctx.strokeStyle = "rgba(255, 255, 255, 0.85)";
    ctx.stroke();
    const img = pedirImagen([urlIconoTipo(tipo)]);
    if (img) ctx.drawImage(img, cx + lado * 0.2, cy + lado * 0.2, lado * 0.6, lado * 0.6);
  });
}

// Un numerito en una chapa (el nivel, en la esquina)
function chapa(ctx, texto, x, y, t, capa, fondo) {
  // (sin chapa detrás, con su letra de siempre)
  const c = esNada(fondo) ? { ...capa, relieve: 0, curva: 0 } : { ...capa, color: esClaro(fondo) ? "#201c1b" : "#ffffff", color2: "", contorno: "", contorno2: "", relieve: 0, curva: 0 };
  const w = medirTexto(ctx, texto, c, t) + t * 0.8;
  const h = t * 1.3;
  apuntarTrozo("nivel", { x: x - w, y, w, h: h + t * 0.1 }, capa);
  ctx.save();
  sombrear(ctx, "rgba(0, 0, 0, 0.4)", t * 0.2, 0, t * 0.08);
  ctx.beginPath();
  trazar(ctx, "pildora", x - w, y, w, h);
  ctx.fillStyle = fondo;
  ctx.fill();
  ctx.restore();
  escribirLetra(ctx, texto, x - w, y, w, h, c, t, "center");
}

// La marca de los caídos y de los líderes ya vencidos
function marcar(ctx, marca, caja, dentro, capa) {
  const lado = Math.min(caja.w, caja.h);
  if (marca === "aspa") {
    ctx.save();
    ctx.lineCap = "round";
    const m = lado * 0.3;
    const cx = dentro.x + dentro.w / 2;
    const cy = dentro.y + dentro.h / 2;
    for (const [grosor, color] of [[lado * 0.15, "rgba(20, 8, 8, 0.85)"], [lado * 0.09, "#e53935"]]) {
      ctx.lineWidth = grosor;
      ctx.strokeStyle = color;
      ctx.beginPath();
      ctx.moveTo(cx - m, cy - m);
      ctx.lineTo(cx + m, cy + m);
      ctx.moveTo(cx + m, cy - m);
      ctx.lineTo(cx - m, cy + m);
      ctx.stroke();
    }
    ctx.restore();
  } else if (marca === "tick") {
    const r = lado * 0.17;
    const cx = caja.x + caja.w - r * 1.15;
    const cy = caja.y + r * 1.15;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = "#2eb257";
    ctx.fill();
    ctx.lineWidth = r * 0.16;
    ctx.strokeStyle = "#ffffff";
    ctx.stroke();
    ctx.lineWidth = r * 0.3;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.42, cy + r * 0.04);
    ctx.lineTo(cx - r * 0.08, cy + r * 0.36);
    ctx.lineTo(cx + r * 0.46, cy - r * 0.32);
    ctx.stroke();
  } else if (marca === "cruz") {
    const t = lado * 0.26;
    pintarIcono(ctx, "cruz", caja.x + caja.w / 2 - t / 2, caja.y + lado * 0.05, t, "#f1ece6", { borde: "#201c1b", grosor: lado * 0.02 });
  } else if (marca === "rip") {
    const t = lado * 0.17;
    escribirLetra(ctx, "R.I.P.", dentro.x, caja.y + lado * 0.04, dentro.w, t * 1.3, { ...capa, contorno: "#201c1b", grosorContorno: t * 0.22, color: "#f1ece6", color2: "", curva: 0, relieve: 0 }, t, "center");
  }
}

// Lo que ocupa cada marca
function zonaDeMarca(marca, caja, dentro) {
  const lado = Math.min(caja.w, caja.h);
  if (marca === "aspa") return { x: dentro.x + dentro.w / 2 - lado * 0.38, y: dentro.y + dentro.h / 2 - lado * 0.38, w: lado * 0.76, h: lado * 0.76 };
  if (marca === "tick") return { x: caja.x + caja.w - lado * 0.38, y: caja.y, w: lado * 0.38, h: lado * 0.38 };
  if (marca === "cruz") return { x: caja.x + caja.w / 2 - lado * 0.16, y: caja.y + lado * 0.02, w: lado * 0.32, h: lado * 0.32 };
  return { x: dentro.x, y: caja.y + lado * 0.02, w: dentro.w, h: lado * 0.26 };
}

// (pieza: la suya, de ./piezas.js, con lo que lleve distinto de los demás)
function hueco(ctx, p, celda, capa, idioma, { pieza = null, piezas = null, ...mas } = {}) {
  const propio = pieza && pieza.propio;
  if (apuntados && deVarias(capa)) return apuntarSuelta(capa, propio, celda, mas.indice);
  if (!p && !capa.vacios) return;
  if (deVarias(capa)) apuntarPieza(piezas, pieza, celda);
  if (propio && propio.oculta) return;
  conEfectos(ctx, propio, agrandada(celda, Math.max(celda.w, celda.h) * 0.6), capa, (g) => pintarHueco(g, p, celda, conLoSuyo(capa, propio), idioma, mas));
}

// ¿Es una capa con todas sus piezas? (no una ya separada)
const deVarias = (capa) => tienePiezas(capa) && !(capa.solo >= 0);

// Cada una de sus piezas, en una capa: un Pokémon del equipo, o ella misma con solo esa
function apuntarSuelta(capa, propio, celda, indice) {
  // Las cartas giradas lo hacen sobre su pie; las capas, sobre su centro
  const a = ((celda.giro || 0) * Math.PI) / 180;
  const x = celda.x + (celda.h / 2) * Math.sin(a);
  const y = celda.y + (celda.h / 2) * (1 - Math.cos(a));
  const cual = capa.tipo === "equipo" ? { tipo: "pokemon", posicion: indice } : { tipo: capa.tipo, solo: indice, titulo: "" };
  apuntar("", { x, y, w: celda.w, h: celda.h }, { ...cual, disposicion: "rejilla" }, { base: conLoSuyo(capa, propio), entera: true, giro: celda.giro || 0 });
}

function apuntarPieza(piezas, pieza, celda) {
  if (piezas && pieza) piezas.push({ clave: pieza.clave, indice: pieza.indice, nombre: pieza.nombre, celda, giroCelda: celda.giro || 0 });
}

function pintarHueco(ctx, p, celda, capa, idioma, { muerto = false, hecho = false, indice = 0, sitios = null, soloSitio = false } = {}) {
  const { x, y, w, h } = celda;
  const silueta = siluetaDe(capa);
  const deAntes = capa.encuadre === "recortado";
  const encuadre = deAntes ? "cubrir" : capa.encuadre || "entero";
  const textoEn = deAntes ? "encima" : capa.textoEn || "dentro";
  const placa = textoEn === "encima" || textoEn === "lado" ? capa.placa || "" : "";
  const placaFuera = ["pildora", "brocha", "etiqueta"].includes(placa) && textoEn === "encima";
  let t = capa.tamano || 22;
  let lineas = p ? lineasDe(p, capa, idioma, t) : [];
  let altoTexto = lineas.reduce((suma, linea) => suma + linea.alto, 0);
  // Más texto del que cabe: más pequeño
  const cabe = h * (textoEn === "lado" ? 0.84 : 0.7);
  if (altoTexto > cabe) {
    t *= cabe / altoTexto;
    lineas = lineasDe(p, capa, idioma, t);
    altoTexto = cabe;
  }
  const hayTexto = lineas.length > 0;

  ctx.save();
  if (celda.giro) {
    ctx.translate(x + w / 2, y + h);
    ctx.rotate((celda.giro * Math.PI) / 180);
    ctx.translate(-x - w / 2, -y - h);
  }
  let caja = { x, y, w, h };
  if (hayTexto && textoEn === "debajo") caja = { x, y, w, h: Math.max(8, h - altoTexto - t * 0.18) };
  else if (hayTexto && placaFuera) caja = { x, y, w, h: Math.max(8, h - altoTexto * 0.45) };
  // El que asoma necesita sitio por arriba
  if (encuadre === "asoma") {
    const deja = caja.h * 0.2;
    caja = { ...caja, y: caja.y + deja, h: caja.h - deja };
  }
  if (silueta === "circulo") {
    const lado = Math.min(caja.w, caja.h);
    caja = { x: caja.x + (caja.w - lado) / 2, y: caja.y + (caja.h - lado) / 2, w: lado, h: lado };
  }
  const extra = { ...extraDe(capa), tipos: p ? (p.tipos || []).map((tipo) => coloresTipo[tipo]).filter(Boolean) : [] };
  const dentro = dentroDe(capa, caja);
  const partes = capa.efectos || {};
  // (la luz viene del mismo lado también en una carta girada)
  const girada = celda.giro ? { ...capa, giro: (capa.giro || 0) + celda.giro } : capa;
  const laCaja = cajaPartida(ctx, girada, caja, extra);

  if (!p) {
    if (!toca(capa, "caja")) return ctx.restore();
    ctx.globalAlpha *= 0.5;
    laCaja.pintar();
    const lado = Math.min(dentro.w, dentro.h) * 0.56;
    ctx.save();
    ctx.globalAlpha *= 0.4;
    pintarIcono(ctx, "pokeball", dentro.x + (dentro.w - lado) / 2, dentro.y + (dentro.h - lado) / 2, lado, esClaro(capa.fondo) && seVeElRelleno(capa) ? "#201c1b" : "#ffffff");
    ctx.restore();
    laCaja.rematar();
    return ctx.restore();
  }

  // Dónde va el texto
  const alLado = textoEn === "lado";
  const anchoFoto = alLado ? Math.min(caja.h * 1.05, caja.w * 0.46) : caja.w;
  let zonaTexto = { x: dentro.x, y: dentro.y + dentro.h - altoTexto, w: dentro.w };
  if (alLado) zonaTexto = { x: caja.x + anchoFoto + t * 0.35, y: caja.y + (caja.h - altoTexto) / 2, w: Math.max(4, dentro.x + dentro.w - (caja.x + anchoFoto) - t * 0.35) };
  else if (textoEn === "debajo") zonaTexto = { x, y: y + h - altoTexto, w };
  else if (textoEn === "arriba") zonaTexto = { x: dentro.x, y: dentro.y, w: dentro.w };
  else if (placaFuera) zonaTexto = { x: x + t * 0.5, y: caja.y + caja.h - altoTexto * 0.55, w: w - t };
  else if (placa === "banda") zonaTexto.y = Math.min(zonaTexto.y, caja.y + caja.h - grosorDe(capa, caja.w, caja.h) - altoTexto - t * 0.1);

  // La caja, la imagen y el borde. (Por separado, el borde va en su propia capa si algo le llega por encima)
  const conCaja = seVeElRelleno(capa) || seVeElBorde(capa);
  const conPlaca = hayTexto && ["sombra", "banda"].includes(placa) && !alLado && !(placa === "sombra" && esNada(capa.placaSombra || "#000000"));
  const bordeAparte = conCaja && (encuadre !== "entero" || conPlaca);
  const rematar = (trozo) => {
    if (toca(capa, trozo)) laCaja.rematar();
  };
  if (conCaja) apuntarTrozo("caja", caja, capa, "caja");
  if (toca(capa, "caja")) laCaja.pintar();
  const estilo = p.retrato ? "sprite" : capa.imagen;
  const img = pedirImagen(urlsDe(p, capa.imagen));
  const apagado = (muerto && capa.gris !== false) || (hecho && capa.hechos === "gris");
  const tenue = hecho && capa.hechos === "tenue";
  const asoma = encuadre === "asoma";
  const placaDentro = () => {
    if (!conPlaca || !toca(capa, "placa")) return;
    const sombra = capa.placaSombra || "#000000";
    ctx.save();
    ctx.beginPath();
    trazar(ctx, silueta, caja.x, caja.y, caja.w, caja.h, capa.radio, 0);
    ctx.clip();
    const arriba = zonaTexto.y - t * (placa === "banda" ? 0.08 : capa.placaAlto ?? 0.7);
    const desde = Math.max(caja.y, arriba);
    apuntarTrozo("placa", { x: caja.x, y: desde, w: caja.w, h: caja.y + caja.h - desde }, capa, "");
    if (placa === "banda") {
      ctx.globalAlpha *= capa.placaOpacidad ?? 1;
      ctx.fillStyle = capa.placaColor || "#141110";
    } else {
      const fuerza = capa.placaFuerza ?? 0.62;
      const tono = ctx.createLinearGradient(0, arriba, 0, zonaTexto.y + altoTexto);
      tono.addColorStop(0, conAlfa(sombra, 0));
      tono.addColorStop(0.6, conAlfa(sombra, (fuerza * 0.5) / 0.62));
      tono.addColorStop(1, conAlfa(sombra, fuerza));
      ctx.fillStyle = tono;
    }
    ctx.fillRect(caja.x, arriba, caja.w, caja.y + caja.h - arriba + 2);
    ctx.restore();
  };
  const ponerFoto = () => {
    if (!img || !toca(capa, "imagen")) return;
    const ajuste = (capa.ajustes || {})[claveDeAjuste(p)] || {};
    let zona = { ...caja, w: anchoFoto };
    let libre = alLado ? { ...dentro, w: Math.max(4, anchoFoto - (dentro.x - caja.x)) } : { ...dentro };
    if (hayTexto && !alLado && textoEn !== "debajo") {
      if (textoEn === "dentro") {
        const corta = zonaTexto.y - t * 0.05;
        zona = { ...zona, h: Math.max(4, corta - caja.y) };
        libre.h = Math.max(4, corta - dentro.y);
      } else if (textoEn === "arriba") {
        libre = { ...libre, y: libre.y + altoTexto, h: Math.max(4, libre.h - altoTexto) };
        if (encuadre === "entero") zona = { ...zona, y: zona.y + altoTexto, h: zona.h - altoTexto };
      } else if (!placaFuera) {
        // Encima: la imagen llega hasta abajo, pero la cara no se queda detrás del nombre
        libre.h = Math.max(4, libre.h - altoTexto * 0.7);
        if (placa === "banda") zona = { ...zona, h: Math.max(4, zonaTexto.y - caja.y + altoTexto * 0.35) };
      }
    }
    // El contorno de pegatina también tiene que caber
    if (encuadre === "entero" && capa.imgTrazo > 0) libre = meter(libre, Math.min(capa.imgTrazo, libre.w * 0.2, libre.h * 0.2));
    const sitio = encajar(img, encuadre, zona, libre, {
      zoom: (capa.zoom || 1) * (ajuste.zoom || 1), despX: (capa.despX || 0) + (ajuste.x || 0), despY: (capa.despY || 0) + (ajuste.y || 0),
      antes: deAntes || capa.encajeAntes || ajuste.antes
    });
    const giro = (capa.giroImagen || 0) + (ajuste.giro || 0);
    if (sitios) sitios.push({ indice, clave: claveDeAjuste(p), nombre: nombreDePokemon(p, capa), caja, zona, sitio, giro, img, giroCelda: celda.giro || 0, celda, pixel: ESTILOS_PIXEL.has(estilo), espejo: Boolean(capa.espejo) !== Boolean(ajuste.espejo) });
    if (soloSitio) return;
    const suelta = (asoma && DELANTE.has(silueta)) || (encuadre === "entero" && !seVeElRelleno(capa) && !seVeElBorde(capa) && !(capa.grosorBorde > 0 && !esNada(capa.borde)));
    apuntarImagen(img, sitio, giro, capa, { conCaja, suelta, seVe: loQueSeVe(giro ? zonaDeFoto(sitio, giro, caja) : sitio, caja, suelta, asoma) });
    if (capa.imagenEntera) return dibujarFoto(sitio, giro, ajuste); // (la tapa su caja: ./pintarOverlay)
    ctx.save();
    ctx.beginPath();
    if (suelta) {
      // Sin caja, o delante de una mancha o de un dibujo, no hay borde que lo corte: se ve entero
      ctx.rect(caja.x - caja.w, caja.y - caja.h, caja.w * 3, caja.h * 3);
      ctx.clip();
    } else if (asoma) {
      // Por abajo la corta la caja; por arriba, sale
      ctx.rect(caja.x - caja.w, caja.y - caja.h, caja.w * 3, caja.h * 1.5);
      ctx.save();
      ctx.clip();
      dibujarFoto(sitio, giro, ajuste);
      ctx.restore();
      ctx.beginPath();
      trazar(ctx, silueta, caja.x, caja.y, caja.w, caja.h, capa.radio, 0);
      ctx.clip();
      ctx.beginPath();
      ctx.rect(caja.x - caja.w, caja.y + caja.h * 0.5, caja.w * 3, caja.h);
      ctx.clip();
    } else {
      trazar(ctx, silueta, caja.x, caja.y, caja.w, caja.h, capa.radio, acabadoDe(capa) === "liso" ? 0 : Math.min(2, grosorDe(capa, caja.w, caja.h) * 0.5));
      ctx.clip();
    }
    dibujarFoto(sitio, giro, ajuste);
    ctx.restore();
  };
  const dibujarFoto = (sitio, giro, ajuste) => {
    if (tenue) ctx.globalAlpha *= 0.3;
    const opciones = {
      pixel: ESTILOS_PIXEL.has(estilo), giro, espejo: Boolean(capa.espejo) !== Boolean(ajuste.espejo),
      filtro: apagado ? "grayscale(1) brightness(0.72)" : "", trazo: capa.imgTrazo || 0, trazoColor: capa.imgTrazoColor || "#ffffff", sombra: capa.imgSombra
    };
    const poner = (g) => conEfectos(g, partes.imagen, capa.imagenEntera ? agrandada(loDibujado(img, sitio, giro, capa.imgTrazo || 0), 8) : zonaDeFoto(sitio, giro, caja), girada, (k) => ponerImagen(k, img, sitio, opciones));
    // Con el texto al lado, lo que se saldría hacia él (un ala, una cola) se desvanece antes de llegar
    if (!alLado || !hayTexto || capa.imagenEntera || sitio.x + sitio.w <= zonaTexto.x - t * 0.3) {
      poner(ctx);
      return;
    }
    const m = ctx.getTransform();
    const escala = Math.max(0.05, Math.hypot(m.a, m.b));
    const alto = caja.h * 1.5; // (el que asoma sale por arriba)
    const lienzo = lienzoDe(Math.ceil(caja.w * escala), Math.ceil(alto * escala));
    const g = lienzo.getContext("2d");
    g.scale(escala, escala);
    g.translate(-caja.x, -(caja.y + caja.h - alto));
    poner(g);
    const tono = g.createLinearGradient(zonaTexto.x - t * 1.1, 0, zonaTexto.x - t * 0.05, 0);
    tono.addColorStop(0, "#000000");
    tono.addColorStop(1, "rgba(0, 0, 0, 0)");
    g.globalCompositeOperation = "destination-in";
    g.fillStyle = tono;
    g.fillRect(caja.x, caja.y + caja.h - alto, caja.w, alto);
    ctx.drawImage(lienzo, caja.x, caja.y + caja.h - alto, lienzo.width / escala, lienzo.height / escala);
  };

  if (asoma) {
    rematar("caja");
    ponerFoto();
    placaDentro();
    if (!DELANTE.has(silueta)) {
      if (conCaja) apuntarTrozo("borde", { x: caja.x - 4, y: caja.y + caja.h * 0.5, w: caja.w + 8, h: caja.h * 0.5 + 4 }, capa, "caja");
      ctx.save();
      ctx.beginPath();
      ctx.rect(caja.x - 20, caja.y + caja.h * 0.5, caja.w + 40, caja.h);
      ctx.clip();
      rematar("borde");
      ctx.restore();
    }
  } else {
    ponerFoto();
    placaDentro();
    if (bordeAparte) apuntarTrozo("borde", caja, capa, "caja");
    rematar(bordeAparte ? "borde" : "caja");
  }

  // La marca de un caído o de un líder vencido. (Separada, su capa está aunque aún no le toque)
  const laMarca = capa.tipo === "caidos" ? capa.marca : capa.tipo === "lideres" && capa.cuales !== "pendientes" && ["aspa", "tick"].includes(capa.hechos) ? capa.hechos : "";
  if (laMarca) {
    apuntarTrozo("marca", zonaDeMarca(laMarca, caja, dentro), capa);
    if ((muerto || hecho) && toca(capa, "marca")) marcar(ctx, laMarca, caja, dentro, capa);
  }

  // La placa que sobresale por abajo
  if (hayTexto && placaFuera) {
    const ancho = Math.min(w, Math.max(...lineas.map((linea) => (linea.que === "texto" ? medirTexto(ctx, linea.texto, capa, linea.t) : linea.alto * 7))) + t * 1.1);
    const cx = x + (w - ancho) / 2;
    apuntarTrozo("placa", { x: cx - t * 0.4, y: zonaTexto.y - t * 0.2, w: ancho + t * 0.8, h: altoTexto + t * 0.4 }, capa, "");
    ctx.save();
    ctx.translate(x + w / 2, zonaTexto.y + altoTexto / 2);
    if (placa === "etiqueta") ctx.rotate(-0.05);
    ctx.translate(-x - w / 2, -zonaTexto.y - altoTexto / 2);
    ctx.beginPath();
    if (placa === "brocha") trazar(ctx, "brochazo", cx - t * 0.3, zonaTexto.y - t * 0.12, ancho + t * 0.6, altoTexto + t * 0.24);
    else trazar(ctx, placa === "pildora" ? "pildora" : "tarjeta", cx, zonaTexto.y, ancho, altoTexto, t * 0.15);
    ctx.globalAlpha *= capa.placaOpacidad ?? 1;
    ctx.fillStyle = capa.placaColor || "#141110";
    if (toca(capa, "placa")) ctx.fill();
    ctx.restore();
    zonaTexto = { x: cx + t * 0.4, y: zonaTexto.y, w: ancho - t * 0.8 };
  }

  const alinear = alLado ? "left" : capa.alinear || "center";
  const letra = letraDeTipo(capa, extra.tipos);
  const conTexto = !capa.trozo;
  const enEsquina = Math.max(12, Math.min(t * 1.25, dentro.w * 0.3));
  conEfectos(ctx, partes.letra, agrandada(celda, t), girada, (g) => {
    let cy = zonaTexto.y;
    for (const linea of lineas) {
      if (linea.que === "tipos") {
        apuntarTrozo("tipos", { x: zonaTexto.x, y: cy, w: zonaTexto.w, h: linea.alto }, capa);
        if (toca(capa, "tipos")) chipsDeTipos(g, p.tipos, zonaTexto.x, cy, zonaTexto.w, linea.alto, idioma, capa, alinear);
      } else if (conTexto) escribir(g, linea.texto, zonaTexto.x, cy, zonaTexto.w, linea.alto, { ...letra, grosorContorno: (capa.grosorContorno || 0) * (linea.t / t), parrafo: false }, linea.t, alinear, { texto: linea.conDatos, de: deCual(capa, indice) });
      cy += linea.alto;
    }
    if (capa.nivel && capa.nivelEn === "esquina" && p.nivel && toca(capa, "nivel")) chapa(g, String(p.nivel), dentro.x + dentro.w, dentro.y, t * 0.8, letra, capa.placaColor || oscuro(capa.fondo || "#504945", 0.4));
    if (capa.tipos && capa.tiposEn === "iconos" && (p.tipos || []).length && toca(capa, "tipos")) {
      apuntarTrozo("tipos", { x: dentro.x - 1, y: dentro.y - 1, w: enEsquina + 2, h: enEsquina * 2.12 + 2 }, capa);
      iconosDeTipos(g, p.tipos, dentro.x, dentro.y, enEsquina);
    }
  });
  ctx.restore();
}

// Lo que se ve de una imagen: entera, o hasta donde la corta su caja (la que asoma, por arriba sale)
function loQueSeVe(foto, caja, suelta, asoma) {
  if (suelta) return foto;
  const arriba = asoma ? Math.min(foto.y, caja.y) : Math.max(foto.y, caja.y);
  const x = asoma ? Math.min(caja.x, foto.x) : Math.max(caja.x, foto.x);
  const fin = asoma ? Math.max(caja.x + caja.w, foto.x + foto.w) : Math.min(caja.x + caja.w, foto.x + foto.w);
  return { x, y: arriba, w: fin - x, h: Math.min(caja.y + caja.h, foto.y + foto.h) - arriba };
}

// Lo que ocupa de verdad un dibujo ya colocado, sin el aire que traiga alrededor
function loDibujado(img, sitio, giro, contorno = 0) {
  const r = recorteDe(img);
  const [w, h] = [r.w * sitio.ex, r.h * sitio.ey];
  const a = (giro * Math.PI) / 180;
  const an = Math.abs(w * Math.cos(a)) + Math.abs(h * Math.sin(a));
  const al = Math.abs(w * Math.sin(a)) + Math.abs(h * Math.cos(a));
  return agrandada({ x: sitio.cx - an / 2, y: sitio.cy - al / 2, w: an, h: al }, contorno);
}

// Lo que ocupa una imagen dentro (y alrededor) de su hueco
function zonaDeFoto(sitio, giro, caja) {
  const r = Math.hypot(sitio.w, sitio.h) / 2;
  const [cx, cy] = [sitio.x + sitio.w / 2, sitio.y + sitio.h / 2];
  const suya = giro ? { x: cx - r - Math.abs(cx - sitio.cx), y: cy - r - Math.abs(cy - sitio.cy), w: (r + Math.abs(cx - sitio.cx)) * 2, h: (r + Math.abs(cy - sitio.cy)) * 2 } : sitio;
  const x = Math.max(suya.x, caja.x - caja.w);
  const y = Math.max(suya.y, caja.y - caja.h);
  return agrandada({ x, y, w: Math.max(1, Math.min(suya.x + suya.w, caja.x + caja.w * 2) - x), h: Math.max(1, Math.min(suya.y + suya.h, caja.y + caja.h * 2) - y) }, 8);
}

// El dibujito de una pieza, para elegirla en el panel: su cara (o su inicial) sobre el color de su caja
export function dibujarPieza(ctx, w, h, capa, { cosa, nombre, propio }) {
  const suya = conLoSuyo(capa, propio);
  const tipos = coloresDe(cosa);
  if (seVeElRelleno(suya)) {
    ctx.fillStyle = conAlfa(colorDeCaja(suya, { tipos }), suya.fondoOpacidad ?? 1);
    ctx.fillRect(0, 0, w, h);
  }
  if (capa.tipo === "jugadores") {
    escribir(ctx, (nombre || "?").slice(0, 2), 0, 0, w, h, { fuente: suya.fuente, fuentePropia: suya.fuentePropia, color: esNada(suya.color) ? "#ffffff" : suya.color, contorno: suya.contorno, grosorContorno: h * 0.08 }, h * 0.62, "center");
    return;
  }
  const deMedalla = capa.tipo === "medallas";
  const deLider = capa.tipo === "lideres";
  const img = pedirImagen(deMedalla ? [cosa.imagen] : deLider ? [imagenPermitida(cosa.imagen)] : urlsDe(cosa, suya.imagen));
  if (!img) return;
  const zona = deMedalla ? { x: w * 0.12, y: h * 0.12, w: w * 0.76, h: h * 0.76 } : { x: 0, y: 0, w, h };
  ponerImagen(ctx, img, encajar(img, deMedalla ? "entero" : "cara", zona, zona), { pixel: deMedalla || deLider || ESTILOS_PIXEL.has(suya.imagen) });
}

// ---------- Lo que dice cada dato ----------

export const CAMPOS = ["vidas", "victorias", "muertos", "capturados", "caja", "medallas", "nivelMax", "tope", "lider", "puesto", "proximo", "locke", "juego", "entrenador"];

export function valorDeCampo(campo, datos) {
  const d = datos || {};
  const equipo = d.equipo || [];
  const muertos = d.caidosTotal ?? (d.caidos || []).length;
  switch (campo) {
    case "vidas": return d.vidas ?? "–";
    case "victorias": return d.victorias ?? 0;
    case "muertos": return muertos;
    case "caja": return d.caja ?? 0;
    case "capturados": return equipo.length + (d.caja || 0) + muertos;
    case "medallas": {
      const lista = d.medallas || [];
      return `${lista.filter((m) => m.tiene).length}/${lista.length}`;
    }
    case "nivelMax": return equipo.reduce((max, p) => Math.max(max, p.nivel || 0), 0) || "–";
    case "tope": return d.tope || "–";
    case "lider": return (d.proximoLider && d.proximoLider.nombre) || d.proximo || "–";
    case "puesto": return d.puesto ? `${d.puesto}.º` : "–";
    case "proximo": return d.proximo || (d.proximoLider && d.proximoLider.nombre) || "";
    case "locke": return d.locke || "";
    case "juego": return d.juego || "";
    case "entrenador": return d.entrenador || "";
    default: return "";
  }
}

// Lo de uno en concreto (un Pokémon, un líder, un jugador...)
const LO_SUYO = {
  nombre: (cosa) => cosa.mote || cosa.especie || cosa.nombre, especie: (cosa) => cosa.especie || cosa.nombre, nivel: (cosa) => cosa.nivel, etiqueta: (cosa) => cosa.etiqueta,
  vidas: (cosa) => cosa.vidas, victorias: (cosa) => cosa.victorias, muertos: (cosa) => cosa.muertos
};
export const DATOS_SUYOS = { equipo: ["nombre", "especie", "nivel"], caidos: ["nombre", "especie", "nivel"], lideres: ["nombre", "nivel", "etiqueta"], proximo: ["nombre", "nivel"], jugadores: ["nombre", "vidas", "victorias", "muertos"] };

// En un texto, {vidas}, {medallas}, {entrenador}... se cambian por lo del locke. de: { tipo, solo... }, si es de
// uno de una lista (./piezas.js, listaDe): entonces {nombre}, {nivel}... son los suyos y, si no hay nadie ahí o
// no se sabe, no pone nada
export function rellenarTexto(texto, datos, de = null) {
  const [cosa] = de ? listaDe(de, datos) : [];
  let falta = false;
  const salida = String(texto || "").replace(/\{(\w+)\}/g, (todo, campo) => {
    if (de && (DATOS_SUYOS[de.tipo] || []).includes(campo)) {
      const valor = cosa ? LO_SUYO[campo](cosa) : "";
      if (valor === undefined || valor === null || valor === "") falta = true;
      return valor;
    }
    return CAMPOS.includes(campo) ? valorDeCampo(campo, datos) : todo;
  });
  return falta ? "" : salida;
}

// Lo que cuenta un dibujito que se enciende
const cuentaDe = (que, datos) => {
  const valor = que === "medallas" ? ((datos && datos.medallas) || []).filter((medalla) => medalla.tiene).length : valorDeCampo(que, datos);
  return valor === "∞" ? Infinity : Number(valor) || 0;
};

export const ICONO_DE_CAMPO = {
  vidas: "corazon", victorias: "corona", muertos: "calavera", capturados: "pokeball", caja: "pokeball", medallas: "escudo", nivelMax: "estrella",
  tope: "triangulo", lider: "rayo", puesto: "corona", proximo: "rayo", locke: "estrella", juego: "pokeball", entrenador: "estrella"
};

const letraDe = (capa, cambios) => ({ ...capa, curva: 0, relieve: 0, parrafo: false, ...cambios });
// El titulito de una pieza: del color de los titulitos y más fino
function titulito(ctx, texto, x, y, w, h, capa, tam, alinear = "center", conDatos = texto) {
  const t = tam;
  escribir(ctx, texto, x, y, w, h, letraDe(capa, { color: capa.colorTitulo || capa.color, color2: "", contorno2: "", ...("contornoTitulo" in capa ? { contorno: capa.contornoTitulo, grosorContorno: capa.contornoTitulo ? t * 0.18 : 0 } : { grosorContorno: Math.min(capa.grosorContorno || 0, t * 0.18) }) }), t, alinear, { texto: conDatos });
}

// ---------- Vidas ----------

// Lo que mide la fila en esa zona. suelta: si sobra ancho, los iconos se separan un poco para ocuparlo
function medidasDeFila(capa, zona, total, suelta = false) {
  const n = Math.max(1, Math.min(60, total));
  // La separación (en partes de lo que mide uno; por debajo de cero, unos encima de otros), si se ha elegido
  const elegida = typeof capa.aireIconos === "number";
  const aire = elegida ? Math.max(-0.8, capa.aireIconos) : 0.12;
  const columnas = capa.columnas > 0 ? Math.min(n, capa.columnas) : mejorRejilla(n, zona.w, zona.h, aire).columnas;
  const filas = Math.ceil(n / columnas);
  const lado = Math.min(zona.w / (columnas + (columnas - 1) * aire), zona.h / (filas + (filas - 1) * aire), capa.iconoMaximo || Infinity);
  const junto = lado * (1 + aire);
  const paso = suelta && !elegida && columnas > 1 ? Math.max(junto, Math.min(lado * 1.45, (zona.w - lado) / (columnas - 1))) : junto;
  return { n, columnas, filas, lado, paso, pasoY: junto, ancho: (columnas - 1) * paso + lado };
}

const nombreDeIcono = (id) => (FORMAS[id] || FORMAS.corazon).nombre;

function filaDeIconos(ctx, capa, zona, llenas, total, suelta = false) {
  const { n, columnas, filas, lado, paso: pasoX, pasoY: paso, ancho } = medidasDeFila(capa, zona, total, suelta);
  const alto = (filas - 1) * paso + lado;
  const x0 = capa.alinear === "left" ? zona.x : capa.alinear === "right" ? zona.x + zona.w - ancho : zona.x + (zona.w - ancho) / 2;
  const y0 = zona.y + (zona.h - alto) / 2;
  const borde = capa.contorno && capa.grosorContorno > 0 ? capa.contorno : "";
  for (let i = 0; i < n; i++) {
    ponerIcono(ctx, capa.icono, x0 + (i % columnas) * pasoX, y0 + Math.floor(i / columnas) * paso, lado, capa.colorLleno || "#e8483f", { borde, grosor: Math.min(lado * 0.05, 4) },
      { nombre: `${t(nombreDeIcono(capa.icono))} ${i + 1}`, llena: i < llenas, vacio: capa.colorVacio || "", cuenta: "vidas", desde: i + 1, rol: "vidas" });
  }
}

function iconoConNumero(ctx, capa, zona, numero) {
  const lado = Math.min(zona.w, zona.h);
  const x = zona.x + (zona.w - lado) / 2;
  const y = zona.y + (zona.h - lado) / 2;
  const borde = capa.contorno && capa.grosorContorno > 0 ? capa.contorno : oscuro(capa.colorLleno || "#e8483f", 0.55);
  ponerIcono(ctx, capa.icono, x, y, lado, capa.colorLleno || "#e8483f", { borde, grosor: Math.min(5, lado * 0.035) }, { nombre: t("{nombre} grande", { nombre: t(nombreDeIcono(capa.icono)) }), rol: "vidas" });
  const figura = existeForma(capa.icono) ? capa.icono : "corazon";
  // (la altura, el tamaño y el color se pueden elegir; más grande que el dibujo, el número se sale de él)
  const escala = capa.numeroEscala || 1;
  const baja = (lado * (capa.numeroY || 0)) / 100;
  let cabe;
  let tam;
  if (capa.encajeAntes && (baja || escala !== 1)) {
    // Colocado a mano cuando no se buscaba el hueco (hasta el 1-1-2027): como estaba
    const hueco = interior(figura, x, y, lado, lado);
    cabe = { x: x + lado * 0.08, y: hueco.y - lado * 0.08 + baja, w: lado * 0.84, h: hueco.h + lado * 0.16 };
    tam = Math.min(lado * 0.5, capa.tamanoNumero || Infinity) * escala;
    if (escala > 1) Object.assign(cabe, { x: cabe.x - (cabe.w * (escala - 1)) / 2, w: cabe.w * escala });
  } else {
    // En medio del hueco más grande que tenga esa figura para ese número, y del tamaño que quepa: lo que cuenta es lo
    // que ocupan las cifras con su contorno, no la caja de su letra. (En las muy finas, como el rayo, se queda en uno
    // que se lea, por encima del dibujo)
    const suya = letraDe(capa, { mayusculas: false });
    const cien = tintaDe(ctx, numero, suya, 100);
    const [an, al] = [(cien.w + 16) / 100, (cien.h + 16) / 100];
    const hueco = huecoPara(figura, an / al);
    const justo = Math.min((hueco.w * lado) / an, (hueco.h * lado) / al) * 0.9;
    tam = Math.min(Math.max(justo, Math.min(lado * 0.3, (lado * 0.84) / an)), lado * 0.5, capa.tamanoNumero || Infinity) * escala;
    const ancho = an * tam * 1.2;
    cabe = {
      x: x + (hueco.x + hueco.w / 2) * lado - (cien.dx * tam) / 100 - ancho / 2, w: ancho,
      y: y + (hueco.y + hueco.h / 2) * lado - (cien.dy * tam) / 100 - tam * 0.65 + baja, h: tam * 1.3
    };
  }
  const suyo = capa.numeroColor || (esClaro(capa.colorLleno) ? "#201c1b" : "#ffffff");
  const conOscuro = capa.numeroColor ? esClaro(suyo) || esNada(suyo) : !esClaro(capa.colorLleno);
  escribir(ctx, numero, cabe.x, cabe.y, cabe.w, cabe.h, letraDe(capa, { color: suyo, color2: "", contorno: conOscuro ? borde : "#ffffff", grosorContorno: tam * 0.16, mayusculas: false }), tam, "center", { nombre: t("overlay|Número"), texto: "{vidas}", rol: "numero" });
}

// (total a cero: vidas infinitas, la barra llena y sin rayas)
function barraDeVidas(ctx, capa, barra, vidas, total) {
  const r = barra.h / 2;
  const parte = total ? vidas / total : 1;
  ctx.beginPath();
  trazar(ctx, "tarjeta", barra.x, barra.y, barra.w, barra.h, r);
  ctx.fillStyle = capa.colorVacio || "#241f1d";
  ctx.fill();
  ctx.save();
  ctx.clip();
  const tono = ctx.createLinearGradient(0, barra.y, 0, barra.y + barra.h);
  const color = capa.colorLleno || "#e8483f";
  tono.addColorStop(0, mezclar(color, "#ffffff", 0.35));
  tono.addColorStop(0.5, color);
  tono.addColorStop(1, oscuro(color, 0.25));
  ctx.fillStyle = tono;
  ctx.fillRect(barra.x, barra.y, barra.w * parte, barra.h);
  if (total && total <= 40) {
    ctx.fillStyle = conAlfa(oscuro(capa.colorVacio || "#241f1d", 0.3), 0.8);
    for (let i = 1; i < total; i++) ctx.fillRect(barra.x + (barra.w * i) / total - 1.2, barra.y, 2.4, barra.h);
  }
  ctx.restore();
  ctx.beginPath();
  trazar(ctx, "tarjeta", barra.x, barra.y, barra.w, barra.h, r);
  ctx.lineWidth = Math.max(2, barra.h * 0.09);
  ctx.strokeStyle = capa.contorno || oscuro(color, 0.6);
  ctx.stroke();
}

// ---------- Cifras del marcador: el dibujito y su número ----------

// (de: de qué jugador son)
function cifras(ctx, lista, x, y, w, h, capa, t, alinear = "right", de = null) {
  const c = letraDe(capa, {});
  const sep = t * 0.55;
  const ancho = (tam) => lista.reduce((suma, { valor }) => suma + tam * 1.12 + medirTexto(ctx, valor, c, tam), 0) + (sep * tam / t) * (lista.length - 1);
  let tam = t;
  const pide = ancho(t);
  if (pide > w) tam = (t * w) / pide;
  let cx = alinear === "right" ? x + w - ancho(tam) : alinear === "left" ? x : x + (w - ancho(tam)) / 2;
  for (const { icono, color, valor, campo } of lista) {
    const lado = tam * 0.86;
    ponerIcono(ctx, icono, cx, y + (h - lado) / 2, lado, color, { borde: capa.contorno && capa.grosorContorno > 0 ? capa.contorno : "", grosor: tam * 0.05 }, { sinTema: campo !== "vidas" });
    const an = medirTexto(ctx, valor, c, tam);
    escribir(ctx, valor, cx + tam * 1.02, y, an + 4, h, { ...c, grosorContorno: (capa.grosorContorno || 0) * (tam / (capa.tamano || tam)) }, tam, "left", { texto: `{${campo}}`, de });
    cx += tam * 1.12 + an + (sep * tam) / t;
  }
}

const cifrasDe = (jugador, capa) => [
  capa.verVidas !== false && { icono: capa.icono || "corazon", color: capa.colorLleno || "#ff5d6c", valor: String(jugador.vidas), campo: "vidas" },
  capa.verVictorias !== false && { icono: "corona", color: "#ffc93c", valor: String(jugador.victorias), campo: "victorias" },
  capa.verMuertos && { icono: "calavera", color: "#e9e4dc", valor: String(jugador.muertos), campo: "muertos" }
].filter(Boolean);

// Una medalla en su sitio: las que faltan, transparentes o en gris. (Separada, es la misma capa con solo esa, sin
// caja: en «placa» ocupa el 92 % de su celda)
function ponerMedalla(ctx, medalla, x, y, w, h, capa, indice = -1) {
  if (apuntados && indice >= 0) {
    const mas = w * (1 / 0.9212 - 1);
    apuntar("", { x: x - mas / 2, y: y - mas / 2, w: w + mas, h: h + mas }, { tipo: "medallas", estilo: "placa", solo: indice, columnas: 1, ...SIN_CAJA }, { base: capa });
  }
  if (!medalla.tiene && capa.apagadas === "ocultas") return;
  const img = pedirImagen([medalla.imagen]);
  if (!img) return;
  ctx.save();
  if (!medalla.tiene) ctx.globalAlpha *= capa.apagadas === "gris" ? 0.55 : 0.22;
  const zona = { x, y, w, h };
  ponerImagen(ctx, img, encajar(img, "entero", zona, zona), { pixel: true, filtro: !medalla.tiene ? (capa.apagadas === "gris" ? "grayscale(1)" : capa.apagadas === "silueta" ? "brightness(0)" : "") : "" });
  ctx.restore();
}

// ---------- Cada tipo de capa ----------
//
// Todas en su sitio propio: de (0, 0) a (capa.an, capa.al)

// Dónde se apuntan las imágenes y las piezas, para elegirlas y encuadrarlas al editar
const dondeCaen = ({ sitios, piezas, soloSitio }) => ({ sitios, piezas, soloSitio });

// Cada jugador o cada medalla, con lo suyo y con sus efectos: dibujar(ctx, cosa, celda, capa)
function porPiezas(ctx, capa, datos, lasCeldas, { piezas }, dibujar) {
  piezasDe(capa, datos).forEach((pieza, i) => {
    const celda = lasCeldas[i];
    if (!celda) return;
    const { propio } = pieza;
    if (deVarias(capa)) {
      if (apuntados) return void apuntarSuelta(capa, propio, celda, i);
      apuntarPieza(piezas, pieza, celda);
    }
    if (propio && propio.oculta) return;
    const suya = conLoSuyo(capa, propio);
    const zona = agrandada(celda, aireDeCaja(suya));
    const conPartes = agrandada(zona, Math.max(0, ...Object.values(suya.efectos || {}).map(aireDeEfectos)));
    conEfectos(ctx, propio, conPartes, capa, (g) => porPartes(g, suya, zona, (k) => dibujar(k, pieza.cosa, celda, suya, pieza.indice)));
  });
}

const PINTAR = {
  // La imagen entera: tela de punta a punta (los huecos de pantallas y cámara la atraviesan)
  fondo(ctx, capa) {
    const { an, al } = capa;
    const textura = capa.textura || capa.estampado || "";
    const c = { ...capa, silueta: "tarjeta", textura, texturaOpacidad: capa.estampado && !capa.textura ? 0.5 : capa.texturaOpacidad };
    const acabado = acabadoDe(capa);
    pintarCaja(ctx, 0, 0, an, al, { ...c, acabado: acabado === "bordado" ? "liso" : acabado, bordado: false }, extraDe(capa));
    if (acabado !== "bordado") return rematarCaja(ctx, 0, 0, an, al, c);
    // Bordado: el satén y la costura, del grosor que pide algo tan grande
    const patron = seVeElRelleno(capa) && !esNada(capa.fondo2) && !esNada(capa.fondo) && saten(ctx);
    if (patron) {
      ctx.save();
      ctx.beginPath();
      trazar(ctx, "tarjeta", 0, 0, an, al, capa.radio);
      ctx.globalAlpha *= capa.fondoOpacidad ?? 1;
      ctx.fillStyle = patron;
      ctx.fill();
      ctx.restore();
    }
    return rematarCaja(ctx, 0, 0, an, al, c);
  },

  forma(ctx, capa) {
    apuntarCaja({ x: 0, y: 0, w: capa.an, h: capa.al }, capa, "", "");
    if (capa.trozo === "borde") rematarCaja(ctx, 0, 0, capa.an, capa.al, capa, extraDe(capa));
    else if (capa.trozo === "relleno") pintarCaja(ctx, 0, 0, capa.an, capa.al, capa, extraDe(capa));
    else cajaEntera(ctx, 0, 0, capa.an, capa.al, capa, extraDe(capa));
  },

  // Un dibujito que puede ir con un dato: encendido desde tantas vidas, medallas... (los corazones, al separarlos)
  icono(ctx, capa, datos) {
    const lado = Math.min(capa.an, capa.al);
    const color = !capa.cuenta || cuentaDe(capa.cuenta, datos) >= (capa.desde || 1) ? capa.colorLleno : capa.colorVacio;
    if (color) pintarIcono(ctx, capa.icono, (capa.an - lado) / 2, (capa.al - lado) / 2, lado, color, { borde: capa.contorno, grosor: capa.grosorContorno || 0 });
  },

  // El marco de la pantalla del juego o de la cámara (el hueco lo abre abrirHueco, antes de ponerlo)
  pantalla(ctx, capa) {
    pintarMarco(ctx, 0, 0, capa.an, capa.al, capa);
  },
  camara(ctx, capa) {
    pintarMarco(ctx, 0, 0, capa.an, capa.al, capa);
  },

  texto(ctx, entera, datos) {
    const [cosa] = entera.de ? listaDe(entera.de, datos) : [];
    const capa = cosa ? letraDeTipo(entera, coloresDe(cosa)) : entera;
    const texto = rellenarTexto(capa.texto, datos, capa.de);
    // Un letrero con un dato que aún no se sabe ({entrenador}, sin partida) no sale en blanco
    if (!texto.trim() && capa.texto) return;
    const zona = cajaDeCapa(ctx, capa);
    // Sin caja, lo que se separa es el propio texto: en líneas, en palabras o en letras
    if (apuntados && !apuntados.length) {
      for (const trozo of trozosDeTexto(ctx, capa.texto, (crudo) => rellenarTexto(crudo, datos, capa.de), zona.x, zona.y, zona.w, zona.h, capa)) {
        const { x, y, w, h, giro, ...cambios } = trozo;
        apuntar("", { x, y, w, h }, { tipo: "texto", ...cambios }, { base: capa, giro });
      }
      return;
    }
    escribir(ctx, texto, zona.x, zona.y, zona.w, zona.h, capa, undefined, undefined, { texto: capa.texto, de: capa.de });
  },

  dato(ctx, capa, datos) {
    const valor = String(valorDeCampo(capa.campo, datos));
    const estilo = capa.estilo || "texto";
    const { an, al } = capa;
    const t = capa.tamano || 28;
    const suValor = { texto: `{${capa.campo}}` };
    if (estilo === "etiqueta") {
      // El titulito, en su lengüeta de color; al lado, el valor
      const conTitulo = Boolean(capa.titulo);
      const g = lienzoDeCajas || ctx;
      apuntarTrozo("caja", { x: 0, y: 0, w: an, h: al }, capa, "caja");
      cajaEntera(g, 0, 0, an, al, capa, extraDe(capa));
      const corte = conTitulo ? Math.min(an * 0.62, medirTexto(ctx, capa.titulo, capa, t * 0.72) + al * 0.7) : 0;
      if (conTitulo) {
        const lengueta = capa.colorTitulo || "#ffc94d";
        g.save();
        g.beginPath();
        trazar(g, siluetaDe(capa), 0, 0, an, al, capa.radio, 0);
        g.clip();
        g.beginPath();
        g.moveTo(-2, -2);
        g.lineTo(corte + al * 0.1, -2);
        g.lineTo(corte - al * 0.1, al + 2);
        g.lineTo(-2, al + 2);
        g.closePath();
        g.fillStyle = lengueta;
        g.fill();
        g.restore();
        rematarCaja(g, 0, 0, an, al, capa);
        // (sin lengüeta, el titulito va como el valor)
        const suya = esNada(lengueta) ? {} : { color: esClaro(lengueta) ? "#201c1b" : "#ffffff", color2: "", contorno: "", contorno2: "" };
        if (!capa.trozo) escribir(ctx, capa.titulo, al * 0.2, 0, corte - al * 0.34, al, letraDe(capa, suya), t * 0.72, "center");
      }
      if (!capa.trozo) escribir(ctx, valor, corte + al * 0.14, 0, an - corte - al * 0.32, al, letraDe(capa, {}), t, "center", suValor);
      return;
    }
    const zona = cajaDeCapa(ctx, capa);
    if (estilo === "ficha") {
      const parte = capa.titulo ? 0.36 : 0;
      if (capa.titulo) titulito(ctx, capa.titulo, zona.x, zona.y, zona.w, zona.h * parte, capa, Math.min(t * 0.5, zona.h * parte * 0.86));
      escribir(ctx, valor, zona.x, zona.y + zona.h * parte, zona.w, zona.h * (1 - parte), capa, Math.min(t, zona.h * (1 - parte) * 0.98), "center", suValor);
      return;
    }
    if (estilo === "icono") {
      const lado = Math.min(zona.h * 0.86, zona.w * 0.42);
      const alto = Math.min(t, zona.h);
      const ancho = Math.min(zona.w - lado * 1.2, medirTexto(ctx, valor, capa, alto) + 6);
      const x0 = capa.alinear === "left" ? zona.x : zona.x + (zona.w - lado * 1.2 - ancho) / 2;
      ponerIcono(ctx, capa.icono || ICONO_DE_CAMPO[capa.campo], x0, zona.y + (zona.h - lado) / 2, lado, capa.colorTitulo || "#ffc94d", { borde: capa.grosorContorno > 0 ? capa.contorno : "", grosor: Math.min(4, lado * 0.05) }, { rol: "dibujo" });
      escribir(ctx, valor, x0 + lado * 1.2, zona.y, ancho, zona.h, letraDe(capa, {}), alto, "left", suValor);
      return;
    }
    if (estilo === "insignia") {
      const conTitulo = Boolean(capa.titulo);
      const alto = zona.h * (conTitulo ? 0.68 : 1);
      escribir(ctx, valor, zona.x, zona.y, zona.w, alto, letraDe(capa, {}), Math.min(t * 1.5, alto), "center", suValor);
      if (conTitulo) titulito(ctx, capa.titulo, zona.x, zona.y + alto * 0.98, zona.w, zona.h - alto, capa, Math.min(t * 0.5, (zona.h - alto) * 0.95));
      return;
    }
    const m = seVeElRelleno(capa) ? Math.min(an, al) * 0.06 : 0;
    escribir(ctx, `${capa.antes || ""}${valor}${capa.despues || ""}`, zona.x + m, zona.y, zona.w - m * 2, zona.h, capa, undefined, undefined, { texto: `${capa.antes || ""}{${capa.campo}}${capa.despues || ""}` });
  },

  // Las vidas que quedan: dibujitos, un número grande, las dos cosas, una barra o un texto
  vidas(ctx, capa, datos) {
    const infinitas = datos && datos.vidas === "∞";
    const vidas = infinitas ? 1 : Math.max(0, Number(datos && datos.vidas) || 0);
    const total = capa.maximo > 0 ? Math.max(capa.maximo, vidas) : Math.max(1, vidas, Number(datos && datos.vidasMax) || 0);
    const numero = infinitas ? "∞" : String(vidas);
    // (la barra, ya separada de lo demás: ella sola en toda la capa)
    if (capa.trozo === "barra") return barraDeVidas(ctx, capa, { x: 0, y: 0, w: capa.an, h: capa.al }, infinitas ? 0 : vidas, infinitas ? 0 : total);
    let zona = cajaDeCapa(ctx, capa);
    if (seVeElRelleno(capa)) zona = meter(zona, Math.min(zona.w, zona.h) * 0.07);
    const estilo = capa.estilo || "iconos";
    const t = capa.tamano || 28;
    if (estilo === "texto") {
      escribir(ctx, `${capa.titulo ? `${capa.titulo}: ` : ""}${numero}`, zona.x, zona.y, zona.w, zona.h, capa, undefined, undefined, { texto: `${capa.titulo ? `${capa.titulo}: ` : ""}{vidas}` });
      return undefined;
    }
    if (estilo === "marcador") {
      const lado = Math.min(zona.h, zona.w * 0.38);
      const hueco = zona.h * 0.16;
      const alto = capa.titulo ? Math.min(t * 1.1, zona.h * 0.34) : 0;
      const fila = { x: zona.x + lado + hueco, y: zona.y + alto, w: zona.w - lado - hueco, h: zona.h - alto };
      // El número y la fila, juntos en medio: si sobra sitio, que no se quede entre los dos
      const sobra = capa.titulo ? 0 : Math.max(0, fila.w - medidasDeFila(capa, fila, infinitas ? 1 : total, true).ancho);
      iconoConNumero(ctx, capa, { x: zona.x + sobra / 2, y: zona.y, w: lado, h: zona.h }, numero);
      if (capa.titulo) titulito(ctx, capa.titulo, fila.x, zona.y, fila.w, alto, capa, alto * 0.86);
      filaDeIconos(ctx, capa, { ...fila, x: fila.x + sobra / 2, w: fila.w - sobra }, infinitas ? 1 : vidas, infinitas ? 1 : total, true);
      return undefined;
    }
    const alto = capa.titulo ? Math.min(t * 1.1, zona.h * 0.3) : 0;
    if (capa.titulo) titulito(ctx, capa.titulo, zona.x, zona.y, zona.w, alto, capa, alto * 0.86);
    zona = { ...zona, y: zona.y + alto, h: zona.h - alto };
    if (estilo === "numero") iconoConNumero(ctx, capa, zona, numero);
    else if (estilo === "barra") {
      const lado = Math.min(zona.h, zona.w * 0.3);
      iconoConNumero(ctx, capa, { x: zona.x, y: zona.y, w: lado, h: zona.h }, numero);
      const barra = { x: zona.x + lado * 0.92, y: zona.y + zona.h * 0.24, w: zona.w - lado * 0.92, h: zona.h * 0.52 };
      apuntar("", barra, { tipo: "vidas", estilo: "barra", trozo: "barra", ...SIN_CAJA }, { base: capa });
      barraDeVidas(ctx, capa, barra, infinitas ? 0 : vidas, infinitas ? 0 : total);
    } else if (infinitas) iconoConNumero(ctx, capa, zona, numero);
    else filaDeIconos(ctx, capa, zona, vidas, total);
    return undefined;
  },

  // Una imagen suelta: con la forma, el fondo y el borde que se quiera
  imagen(ctx, capa, datos, idioma, opciones) {
    const caja = { x: 0, y: 0, w: capa.an, h: capa.al };
    const conCaja = seVeElRelleno(capa);
    const laCaja = cajaPartida(ctx, capa, caja, extraDe(capa));
    if (conCaja || seVeElBorde(capa)) laCaja.pintar();
    const img = capa.src ? pedirImagen([imagenPermitida(capa.src)]) : null;
    if (apuntados && img && (conCaja || seVeElBorde(capa))) {
      const entera = (capa.ajuste || "contener") === "contener";
      const sinBorde = entera || (!seVeElBorde(capa) && acabadoDe(capa) === "liso");
      apuntarCaja(caja, capa, sinBorde ? "" : "relleno");
      apuntar(t("Imagen"), entera && conCaja ? dentroDe(capa, caja) : caja, { tipo: "imagen", ...SIN_CAJA, silueta: siluetaDe(capa), radio: capa.radio || 0 }, { base: capa, parte: "imagen" });
      if (!sinBorde) apuntarCaja(caja, capa, "borde", t("Borde"));
      return;
    }
    if (!img) {
      if (!capa.src && opciones.muestras && !conCaja) {
        ctx.save();
        ctx.fillStyle = "rgba(255, 255, 255, 0.14)";
        ctx.strokeStyle = "rgba(255, 255, 255, 0.6)";
        ctx.setLineDash([10, 8]);
        ctx.lineWidth = 2;
        ctx.beginPath();
        trazar(ctx, siluetaDe(capa), 1, 1, capa.an - 2, capa.al - 2, capa.radio);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    } else {
      const encuadre = { contener: "entero" }[capa.ajuste || "contener"] || capa.ajuste;
      const sitio = encajar(img, encuadre, caja, conCaja ? dentroDe(capa, caja) : caja, { zoom: capa.zoom || 1, despX: capa.despX || 0, despY: capa.despY || 0, recortar: Boolean(capa.recorteAuto), antes: capa.encajeAntes });
      if (opciones.sitios) opciones.sitios.push({ indice: 0, clave: "", caja, zona: caja, sitio, giro: capa.giroImagen || 0, img, giroCelda: 0, celda: caja, pixel: capa.pixel, espejo: Boolean(capa.espejo) });
      const poner = () => conEfectos(ctx, (capa.efectos || {}).imagen, zonaDeFoto(sitio, capa.giroImagen || 0, caja), capa, (g) => ponerImagen(g, img, sitio, { pixel: capa.pixel, giro: capa.giroImagen || 0, espejo: capa.espejo, trazo: capa.imgTrazo || 0, trazoColor: capa.imgTrazoColor || "#ffffff" }));
      const recortada = conCaja || (capa.silueta && capa.silueta !== "tarjeta") || capa.radio > 0 || ["cubrir", "cara"].includes(encuadre) || (capa.zoom || 1) > 1;
      ctx.save();
      if (encuadre === "asoma") {
        ctx.save();
        ctx.beginPath();
        ctx.rect(-capa.an, -capa.al, capa.an * 3, capa.al * 1.5);
        ctx.clip();
        poner();
        ctx.restore();
        ctx.beginPath();
        ctx.rect(-capa.an, capa.al * 0.5, capa.an * 3, capa.al);
        ctx.clip();
      }
      if (recortada) {
        ctx.beginPath();
        trazar(ctx, siluetaDe(capa), 0, 0, capa.an, capa.al, capa.radio);
        ctx.clip();
      }
      poner();
      ctx.restore();
    }
    if (conCaja || seVeElBorde(capa) || capa.grosorBorde > 0) laCaja.rematar();
  },

  equipo(ctx, capa, datos, idioma, opciones) {
    const lista = piezasDe(capa, datos);
    cajasDe(capa, 6).forEach((celda, i) => hueco(ctx, lista[i] ? lista[i].cosa : null, celda, capa, idioma, { indice: i, pieza: lista[i], ...dondeCaen(opciones) }));
  },

  pokemon(ctx, capa, datos, idioma, opciones) {
    const equipo = (datos && datos.equipo) || [];
    hueco(ctx, equipo[capa.posicion || 0] || null, cajasDe({ ...capa, columnas: 1 }, 1)[0], capa, idioma, { indice: capa.posicion || 0, ...dondeCaen(opciones) });
  },

  // Los caídos: en rejilla, en lápidas (la rejilla, con esa forma), en lista o contados
  caidos(ctx, capa, datos, idioma, opciones) {
    const todos = (datos && datos.caidos) || [];
    const total = (datos && (datos.caidosTotal ?? todos.length)) || 0;
    const maximo = capa.solo >= 0 ? 1 : Math.max(1, Math.min(30, Math.round(capa.maximo) || 6));
    const lista = listaDe(capa, datos);
    const t = capa.tamano || 20;
    if (capa.estilo === "contador") {
      const zona = cajaDeCapa(ctx, capa);
      const tumbado = zona.w > zona.h * 1.3;
      const lado = tumbado ? Math.min(zona.h * 0.9, zona.w * 0.45) : Math.min(zona.w, zona.h * 0.52);
      // Tumbado, la calavera y el número van juntos, en el centro
      const cifra = Math.max(medirTexto(ctx, String(total), capa, Math.min(t * 2, zona.h * (capa.titulo ? 0.64 : 0.96))), capa.titulo ? medirTexto(ctx, capa.titulo, capa, Math.min(t * 0.8, zona.h * 0.29)) : 0) + t * 0.5;
      const corre = tumbado ? Math.max(0, (zona.w - lado * 1.15 - cifra) / 2) : 0;
      ponerIcono(ctx, "calavera", tumbado ? zona.x + corre : zona.x + (zona.w - lado) / 2, tumbado ? zona.y + (zona.h - lado) / 2 : zona.y, lado, capa.colorTitulo || "#f1ece6", { borde: capa.grosorContorno > 0 ? capa.contorno : "", grosor: Math.min(4, lado * 0.04) }, { sinTema: true });
      const resto = tumbado ? { x: zona.x + corre + lado * 1.15, y: zona.y, w: Math.min(cifra, zona.w - lado * 1.15), h: zona.h } : { x: zona.x, y: zona.y + lado, w: zona.w, h: zona.h - lado };
      const alto = capa.titulo ? resto.h * 0.34 : 0;
      escribir(ctx, String(total), resto.x, resto.y, resto.w, resto.h - alto, letraDe(capa, {}), Math.min(t * 2, (resto.h - alto) * 0.98), "center", { texto: "{muertos}" });
      if (capa.titulo) titulito(ctx, capa.titulo, resto.x, resto.y + resto.h - alto, resto.w, alto, capa, Math.min(t * 0.8, alto * 0.86));
      return;
    }
    if (capa.estilo === "lista") {
      const zona = cajaDeCapa(ctx, capa);
      let y = zona.y;
      if (capa.titulo) {
        titulito(ctx, `${capa.titulo} · ${total}`, zona.x, y, zona.w, t * 1.3, capa, t, "center", `${capa.titulo} · {muertos}`);
        y += t * 1.45;
      }
      // En una caja ancha, en varias columnas
      const cuantos = Math.max(1, Math.min(maximo, Math.max(lista.length, 4)));
      const { columnas } = mejorRejilla(cuantos, zona.w, zona.y + zona.h - y, 0, 4.6);
      const an = zona.w / columnas;
      const alto = Math.min(t * 2.4, (zona.y + zona.h - y) / Math.ceil(cuantos / columnas));
      // (al separarla, también los sitios que aún están libres: se llenarán con los que caigan)
      (apuntados ? Array.from({ length: cuantos }, (_, i) => lista[i] || null) : lista).forEach((p, i) => {
        const cy = y + Math.floor(i / columnas) * alto;
        const cx = zona.x + (i % columnas) * an;
        if (cy + alto > zona.y + zona.h + 1) return;
        const img = p && pedirImagen(urlsDe(p, capa.imagen));
        const cuadro = { x: cx, y: cy + alto * 0.05, w: alto * 0.9, h: alto * 0.9 };
        apuntar("", cuadro, {
          tipo: "caidos", estilo: "rejilla", disposicion: "rejilla", solo: i, titulo: "", vacios: false, marca: "", encuadre: "cubrir", nombre: false, nivel: false, tipos: false, ...SIN_CAJA, radio: Math.round(alto * 0.18)
        }, { base: capa });
        if (img) {
          ctx.save();
          ctx.beginPath();
          trazar(ctx, "tarjeta", cuadro.x, cuadro.y, cuadro.w, cuadro.h, alto * 0.18);
          ctx.clip();
          ponerImagen(ctx, img, encajar(img, "cubrir", cuadro, cuadro), { pixel: ESTILOS_PIXEL.has(capa.imagen), filtro: capa.gris !== false ? "grayscale(1) brightness(0.8)" : "" });
          ctx.restore();
        }
        escribir(ctx, p ? nombreDePokemon(p, capa) : "", cx + alto * 1.1, cy, an - alto * 1.25, alto, letraDe(letraDeTipo(capa, p ? coloresDe(p) : []), { grosorContorno: (capa.grosorContorno || 0) * 0.8 }), Math.min(t * 1.2, alto * 0.62), "left", { texto: capa.queNombre === "especie" ? "{especie}" : "{nombre}", de: deCual(capa, i) });
      });
      return;
    }
    let zona = { x: 0, y: 0, w: capa.an, h: capa.al };
    if (capa.titulo) {
      const alto = t * 1.35;
      conEfectos(ctx, (capa.efectos || {}).letra, { x: -t, y: -t, w: capa.an + t * 2, h: alto + t * 2 }, capa, (g) => titulito(g, `${capa.titulo} · ${total}`, 0, 0, capa.an, alto, capa, t, "center", `${capa.titulo} · {muertos}`));
      zona = { ...zona, y: alto, h: zona.h - alto };
    }
    const piezas = piezasDe(capa, datos);
    cajasDe(capa, maximo, zona).forEach((celda, i) => hueco(ctx, lista[i] || null, celda, capa, idioma, { muerto: true, indice: i, pieza: piezas[i], ...dondeCaen(opciones) }));
  },

  // Los líderes y el alto mando del juego, con los que ya has vencido marcados
  lideres(ctx, capa, datos, idioma, opciones) {
    const piezas = piezasDe(capa, datos);
    const lista = piezas.map((pieza) => pieza.cosa);
    if (!lista.length) return;
    // (solo a -1: la línea, sin nadie)
    if (capa.estilo === "linea" && !(capa.solo >= 0)) {
      apuntar(t("overlay|Línea"), { x: 0, y: 0, w: capa.an, h: capa.al }, { tipo: "lideres", solo: -1 }, { base: capa });
      const cajas = celdas({ x: 0, y: 0, w: capa.an, h: capa.al }, lista.length, lista.length, capa.separacion);
      const cy = capa.al / 2;
      const hasta = lista.findIndex((lider) => !lider.hecho);
      const centro = (i) => cajas[i].x + cajas[i].w / 2;
      for (const [fin, color] of [[lista.length - 1, capa.colorVacio || "#3f3836"], [hasta < 0 ? lista.length - 1 : hasta, capa.colorLleno || "#e8483f"]]) {
        ctx.beginPath();
        ctx.moveTo(centro(0), cy);
        ctx.lineTo(centro(fin), cy);
        ctx.lineWidth = Math.max(4, capa.al * 0.09);
        ctx.lineCap = "round";
        ctx.strokeStyle = color;
        ctx.stroke();
      }
    }
    if (capa.solo === -1) return;
    cajasDe({ ...capa, columnas: capa.estilo === "linea" ? lista.length : capa.columnas }, lista.length).forEach((celda, i) => {
      const lider = lista[i];
      hueco(ctx, { retrato: lider.imagen, especie: lider.nombre, nivel: lider.nivel, tipos: lider.tipo ? [lider.tipo] : [], etiqueta: lider.etiqueta }, celda, capa, idioma, { hecho: lider.hecho, indice: i, pieza: piezas[i], ...dondeCaen(opciones) });
    });
  },

  // El próximo combate importante: quién es y hasta qué nivel puedes llegar
  proximo(ctx, entera, datos, idioma, opciones) {
    const lider = (datos && datos.proximoLider) || { nombre: (datos && datos.proximo) || "–" };
    const tipos = lider.tipo && coloresTipo[lider.tipo] ? [coloresTipo[lider.tipo]] : [];
    const capa = letraDeTipo(entera, tipos);
    const img = lider.imagen ? pedirImagen([imagenPermitida(lider.imagen)]) : null;
    const t = capa.tamano || 26;
    const caja = { x: 0, y: 0, w: capa.an, h: capa.al };
    const partes = capa.efectos || {};
    const laCaja = cajaPartida(ctx, capa, caja, { ...extraDe(capa), tipos });
    const conCaja = seVeElRelleno(capa) || seVeElBorde(capa);
    // (por separado, el borde va en su propia capa si la imagen o la sombra le llegan por encima)
    const bordeAparte = conCaja && (capa.estilo === "poster" || (capa.estilo !== "linea" && (capa.encuadre || "entero") !== "entero"));
    const rematar = () => {
      if (bordeAparte) apuntarTrozo("borde", caja, capa, "caja");
      if (toca(capa, bordeAparte ? "borde" : "caja")) laCaja.rematar();
    };
    if (conCaja) apuntarTrozo("caja", caja, capa, "caja");
    if (toca(capa, "caja")) laCaja.pintar();
    const enLetra = (hacer) => {
      if (!capa.trozo) conEfectos(ctx, partes.letra, agrandada(caja, t), capa, hacer);
    };
    const de = { tipo: "proximo" };
    const topeConDatos = `${capa.textoTope || ""} ${NIVEL[idioma] || "Lv."} {nivel}`.trim();
    const zona = seVeElRelleno(capa) || seVeElBorde(capa) ? dentroDe(capa, caja) : caja;
    const tope = capa.verTope !== false && lider.nivel ? `${capa.textoTope || ""} ${NIVEL[idioma] || "Lv."} ${lider.nivel}`.trim() : "";
    const foto = (sitioFoto, encuadre) => {
      if (!img || !toca(capa, "imagen")) return;
      const sitio = encajar(img, encuadre, sitioFoto, sitioFoto, { zoom: capa.zoom || 1, despX: capa.despX || 0, despY: capa.despY || 0, antes: capa.encajeAntes });
      if (opciones.sitios) opciones.sitios.push({ indice: 0, clave: "", nombre: lider.nombre, caja, zona: sitioFoto, sitio, giro: 0, img, giroCelda: 0, celda: caja, pixel: true, espejo: Boolean(capa.espejo) });
      if (opciones.soloSitio) return;
      apuntarImagen(img, sitio, 0, capa, { conCaja, suelta: false, seVe: loQueSeVe(sitio, capa.estilo === "poster" ? caja : { ...caja, w: sitioFoto.x + sitioFoto.w + t * 0.15 }, false, false) });
      const poner = (zonaSuya) => conEfectos(ctx, partes.imagen, zonaSuya, capa, (g) => ponerImagen(g, img, sitio, { pixel: true, espejo: capa.espejo, trazo: capa.imgTrazo || 0, trazoColor: capa.imgTrazoColor || "#ffffff" }));
      if (capa.imagenEntera) return poner(agrandada(loDibujado(img, sitio, 0, capa.imgTrazo || 0), 8));
      ctx.save();
      ctx.beginPath();
      trazar(ctx, siluetaDe(capa), 0, 0, capa.an, capa.al, capa.radio);
      ctx.clip();
      // Al lado del texto, sin pisarlo
      if (capa.estilo !== "poster") {
        ctx.beginPath();
        ctx.rect(0, 0, sitioFoto.x + sitioFoto.w + t * 0.15, capa.al);
        ctx.clip();
      }
      poner(zonaDeFoto(sitio, 0, caja));
      ctx.restore();
    };
    if (capa.estilo === "poster") {
      const alto = t * (tope ? 1.95 : 1.15);
      const arriba = capa.titulo ? t * 0.85 : 0;
      foto({ x: zona.x, y: zona.y + arriba, w: zona.w, h: zona.h - alto * 0.72 - arriba }, capa.encuadre || "entero");
      ctx.save();
      ctx.beginPath();
      trazar(ctx, siluetaDe(capa), 0, 0, capa.an, capa.al, capa.radio);
      ctx.clip();
      const desde = zona.y + zona.h - alto - t * 0.5;
      const tono = ctx.createLinearGradient(0, desde, 0, desde + alto * 0.8);
      tono.addColorStop(0, "rgba(0, 0, 0, 0)");
      tono.addColorStop(1, "rgba(0, 0, 0, 0.66)");
      ctx.fillStyle = tono;
      apuntarTrozo("sombra", { x: 0, y: desde, w: capa.an, h: capa.al - desde }, capa, "");
      if (toca(capa, "sombra")) ctx.fillRect(0, desde, capa.an, capa.al - desde);
      ctx.restore();
      rematar();
      const suya = letraDe(capa, esClaro(capa.color) || esNada(capa.color) || capa.letraTipo ? {} : { color: "#ffffff", contorno: "#201c1b", grosorContorno: t * 0.14 });
      enLetra((g) => {
        if (capa.titulo) titulito(g, capa.titulo, zona.x, zona.y, zona.w, t * 0.85, capa, t * 0.62);
        escribir(g, lider.nombre, zona.x, zona.y + zona.h - alto, zona.w, t * 1.15, suya, t, "center", { texto: "{nombre}", de });
        if (tope) escribir(g, tope, zona.x, zona.y + zona.h - t * 0.8, zona.w, t * 0.8, { ...suya, grosorContorno: (suya.grosorContorno || 0) * 0.7 }, t * 0.66, "center", { texto: topeConDatos, de });
      });
      return;
    }
    const linea = capa.estilo === "linea";
    const lado = Math.min(zona.h, zona.w * 0.42);
    if (!linea) foto({ x: zona.x, y: zona.y, w: lado, h: zona.h }, capa.encuadre || "entero");
    else foto({ x: zona.x, y: zona.y, w: Math.min(lado, zona.h), h: zona.h }, "entero");
    rematar();
    const x = zona.x + (img ? lado + t * 0.3 : 0);
    const w = zona.x + zona.w - x;
    if (linea) {
      enLetra((g) => escribir(g, `${capa.titulo ? `${capa.titulo}: ` : ""}${lider.nombre}${tope ? ` · ${tope}` : ""}`, x, zona.y, w, zona.h, letraDe(capa, {}), Math.min(t, zona.h * 0.8), "left", { texto: `${capa.titulo ? `${capa.titulo}: ` : ""}{nombre}${tope ? ` · ${topeConDatos}` : ""}`, de }));
      return;
    }
    const filas = [capa.titulo && { alto: 0.62, titulo: true, texto: capa.titulo }, { alto: 1, texto: lider.nombre, conDatos: "{nombre}" }, tope && { alto: 0.68, texto: tope, conDatos: topeConDatos }].filter(Boolean);
    const suma = filas.reduce((total, fila) => total + fila.alto, 0) * 1.16;
    const tam = Math.min(t, zona.h / suma);
    enLetra((g) => {
      let y = zona.y + (zona.h - suma * tam) / 2;
      for (const fila of filas) {
        if (fila.titulo) titulito(g, fila.texto, x, y, w, fila.alto * tam * 1.16, capa, tam * 0.6, "left");
        else escribir(g, fila.texto, x, y, w, fila.alto * tam * 1.16, letraDe(capa, { grosorContorno: (capa.grosorContorno || 0) * fila.alto }), tam * fila.alto, "left", { texto: fila.conDatos, de });
        y += fila.alto * tam * 1.16;
      }
    });
  },

  // «estuche»: una caja con un hueco hundido para cada una; «huecos»: solo los huecos; «sueltas» (las de
  // antes, sin estilo): cada una en su recuadro; «placa»: juntas en una caja, sin huecos; «camino»: unidas
  // por una línea que se va llenando; «contador»: la última y cuántas llevas
  medallas(ctx, capa, datos, idioma, opciones) {
    const lista = listaDe(capa, datos);
    if (!lista.length) return;
    const estilo = capa.estilo || "sueltas";
    const tiene = lista.filter((medalla) => medalla.tiene).length;
    const ultimaDe = () => lista.slice().reverse().find((medalla) => medalla.tiene) || lista[0];
    const entera = { x: 0, y: 0, w: capa.an, h: capa.al };
    const una = capa.solo >= 0; // solo una, ya separada de las demás
    if (capa.trozo === "ultima") return ponerMedalla(ctx, ultimaDe(), 0, 0, capa.an, capa.al, capa);
    if (estilo === "sueltas") {
      porPiezas(ctx, capa, datos, celdas(entera, lista.length, capa.columnas, capa.separacion, true), opciones, (g, medalla, celda, suya, indice) => {
        if (!medalla.tiene && suya.apagadas === "ocultas") return;
        const lado = Math.min(celda.w, celda.h);
        const caja = siluetaDe(suya) === "tarjeta" ? celda : { x: celda.x + (celda.w - lado) / 2, y: celda.y + (celda.h - lado) / 2, w: lado, h: lado };
        const libre = cajaDeCapa(g, suya, caja);
        const s = Math.min(libre.w, libre.h) * (seVeElRelleno(suya) ? 0.86 : 1);
        ponerMedalla(g, medalla, libre.x + (libre.w - s) / 2, libre.y + (libre.h - s) / 2, s, s, suya, indice);
      });
      return undefined;
    }
    if (estilo === "contador") {
      const zona = cajaDeCapa(ctx, capa);
      const lado = Math.min(zona.h, zona.w * 0.45);
      const tam = Math.min((capa.tamano || 30) * 1.4, zona.h * 0.9);
      const cuenta = `${tiene}/${lista.length}`;
      const an = Math.min(zona.w - lado * 1.15, medirTexto(ctx, cuenta, capa, tam) + tam * 0.3);
      const x = zona.x + (zona.w - lado * 1.15 - an) / 2;
      apuntar("", { x, y: zona.y + (zona.h - lado) / 2, w: lado, h: lado }, { tipo: "medallas", trozo: "ultima", ...SIN_CAJA }, { base: capa });
      ponerMedalla(ctx, ultimaDe(), x, zona.y + (zona.h - lado) / 2, lado, lado, capa);
      escribir(ctx, cuenta, x + lado * 1.15, zona.y, an, zona.h, letraDe(capa, {}), tam, "center", { texto: "{medallas}" });
      return undefined;
    }
    if (estilo === "camino") {
      const zona = seVeElRelleno(capa) || seVeElBorde(capa) ? cajaDeCapa(ctx, capa) : entera;
      const tumbado = zona.w >= zona.h;
      const n = lista.length;
      const lado = Math.min(tumbado ? zona.h : zona.w, (tumbado ? zona.w : zona.h) / (n + (n - 1) * 0.12));
      const largo = (tumbado ? zona.w : zona.h) - lado;
      const centro = (i) => (tumbado ? [zona.x + lado / 2 + (largo * i) / Math.max(1, n - 1), zona.y + zona.h / 2] : [zona.x + zona.w / 2, zona.y + lado / 2 + (largo * i) / Math.max(1, n - 1)]);
      let ultima = -1;
      lista.forEach((medalla, i) => { if (medalla.tiene) ultima = i; });
      if (!una) apuntar(t("overlay|Línea"), zona, { tipo: "medallas", solo: -1, ...SIN_CAJA }, { base: capa });
      if (!una) for (const [fin, color] of [[n - 1, capa.colorVacio || "#241f1d"], [ultima, capa.colorLleno || "#ffc94d"]]) {
        if (fin < 0) continue;
        ctx.beginPath();
        ctx.moveTo(...centro(0));
        ctx.lineTo(...centro(fin));
        ctx.lineCap = "round";
        ctx.lineWidth = lado * 0.16;
        ctx.strokeStyle = color;
        ctx.stroke();
      }
      if (capa.solo === -1) return undefined;
      lista.forEach((medalla, i) => {
        const [cx, cy] = centro(i);
        if (!una) apuntar("", { x: cx - lado / 2, y: cy - lado / 2, w: lado, h: lado }, { tipo: "medallas", solo: i, ...SIN_CAJA }, { base: capa });
        ctx.beginPath();
        ctx.arc(cx, cy, lado / 2, 0, Math.PI * 2);
        ctx.fillStyle = medalla.tiene ? capa.colorLleno || "#ffc94d" : capa.colorVacio || "#241f1d";
        ctx.fill();
        ctx.beginPath();
        ctx.arc(cx, cy, lado * 0.42, 0, Math.PI * 2);
        ctx.fillStyle = medalla.tiene ? mezclar(capa.colorLleno || "#ffc94d", "#ffffff", 0.55) : mezclar(capa.colorVacio || "#241f1d", "#ffffff", 0.08);
        ctx.fill();
        const s = lado * 0.64;
        ponerMedalla(ctx, medalla, cx - s / 2, cy - s / 2, s, s, capa);
      });
      return undefined;
    }
    let zona = entera;
    if ((estilo === "estuche" || estilo === "placa") && !una) zona = cajaDeCapa(ctx, capa);
    const base = capa.fondo || "#504945";
    const columnas = capa.columnas > 0 ? capa.columnas : mejorRejilla(lista.length, zona.w, zona.h, 0.08).columnas;
    celdas(zona, lista.length, columnas, capa.separacion, true).forEach((celda, i) => {
      const lado = Math.min(celda.w, celda.h) * 0.98;
      const cx = celda.x + celda.w / 2;
      const cy = celda.y + celda.h / 2;
      if (!una) apuntar("", { x: cx - lado / 1.96, y: cy - lado / 1.96, w: lado / 0.98, h: lado / 0.98 }, { tipo: "medallas", solo: i, columnas: 1 }, { base: capa });
      if (estilo === "placa") return ponerMedalla(ctx, lista[i], cx - lado * 0.47, cy - lado * 0.47, lado * 0.94, lado * 0.94, capa);
      // El hueco, hundido: más oscuro, con sombra por arriba y un filo claro por abajo. Con el estuche
      // transparente quedan solo los huecos; con los huecos transparentes, solo las medallas
      if (esNada(base) && estilo === "huecos") {
        const s = lado * 0.94;
        return ponerMedalla(ctx, lista[i], cx - s / 2, cy - s / 2, s, s, capa);
      }
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, lado / 2, 0, Math.PI * 2);
      ctx.fillStyle = esNada(base) ? "rgba(0, 0, 0, 0.42)" : oscuro(base, esClaro(base) ? 0.16 : 0.42);
      ctx.fill();
      ctx.clip();
      ctx.beginPath();
      ctx.arc(cx, cy + lado * 0.08, lado / 2 + lado * 0.04, 0, Math.PI * 2);
      ctx.lineWidth = lado * 0.1;
      ctx.strokeStyle = `rgba(0, 0, 0, ${esClaro(base) ? 0.14 : 0.35})`;
      ctx.stroke();
      ctx.restore();
      ctx.beginPath();
      ctx.arc(cx, cy, lado / 2 - 0.75, Math.PI * 0.15, Math.PI * 0.85);
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = esNada(base) ? "rgba(255, 255, 255, 0.35)" : mezclar(base, "#ffffff", 0.3);
      ctx.stroke();
      const s = lado * 0.76;
      return ponerMedalla(ctx, lista[i], cx - s / 2, cy - s / 2, s, s, capa);
    });
    return undefined;
  },

  // El marcador del locke: una fila por jugador, una tarjeta para cada uno o cara a cara
  jugadores(ctx, capa, datos, idioma, opciones) {
    const lista = listaDe(capa, datos);
    if (!lista.length) return;
    const estilo = capa.estilo || "filas";
    const entera = { x: 0, y: 0, w: capa.an, h: capa.al };
    if (estilo === "versus" && lista.length >= 2) {
      const yo = lista.find((jugador) => jugador.yo) || lista[0];
      const otro = lista.find((jugador) => jugador !== yo);
      const zona = cajaDeCapa(ctx, capa);
      const medio = Math.min(zona.h * 0.9, zona.w * 0.2);
      const mitad = (zona.w - medio) / 2;
      const t = Math.min(capa.tamano || 26, zona.h * 0.42);
      [[yo, zona.x, "left"], [otro, zona.x + mitad + medio, "right"]].forEach(([jugador, x, lado]) => {
        const de = deCual(capa, lista.indexOf(jugador));
        escribir(ctx, jugador.nombre, x, zona.y, mitad, zona.h * 0.5, letraDe(capa, {}), t, lado, { texto: "{nombre}", de });
        cifras(ctx, cifrasDe(jugador, capa), x, zona.y + zona.h * 0.5, mitad, zona.h * 0.5, capa, t * 0.9, lado, de);
      });
      escribir(ctx, "VS", zona.x + mitad, zona.y, medio, zona.h, letraDe(capa, { color: capa.colorTitulo || "#ffc94d" }), medio * 0.6, "center");
      return;
    }
    if (estilo === "tarjetas") {
      porPiezas(ctx, capa, datos, celdas(entera, lista.length, capa.columnas > 0 ? capa.columnas : lista.length, capa.separacion, true), opciones, (g, jugador, celda, suya, indice) => {
        const zona = cajaDeCapa(g, suya, celda);
        const de = deCual(capa, indice);
        const t = Math.min(suya.tamano || 24, zona.h * 0.4);
        // (tú, del color de los títulos, si no se te ha puesto uno)
        escribir(g, jugador.nombre, zona.x, zona.y, zona.w, zona.h * 0.48, letraDe(suya, { color: jugador.yo && suya.color === capa.color ? suya.colorTitulo || suya.color : suya.color }), t, "center", { texto: "{nombre}", de });
        cifras(g, cifrasDe(jugador, suya), zona.x, zona.y + zona.h * 0.48, zona.w, zona.h * 0.52, suya, t, "center", de);
      });
      return;
    }
    porPiezas(ctx, capa, datos, celdas(entera, lista.length, 1, capa.separacion), opciones, (g, jugador, celda, suya, indice) => {
      const zona = cajaDeCapa(g, suya, celda);
      const de = deCual(capa, indice);
      const m = celda.h * 0.12;
      const t = Math.min(suya.tamano || 24, celda.h * 0.62);
      const datosDe = cifrasDe(jugador, suya);
      const anchoCifras = datosDe.length ? zona.w * Math.min(0.62, 0.2 * datosDe.length + 0.08) : 0;
      escribir(g, jugador.nombre, zona.x + m, celda.y, zona.w - m * 2 - anchoCifras, celda.h, letraDe(suya, {}), t, "left", { texto: "{nombre}", de });
      if (datosDe.length) cifras(g, datosDe, zona.x + zona.w - m - anchoCifras, celda.y, anchoCifras, celda.h, suya, t, "right", de);
    });
  },

  // Un aviso (./avisos.js) con su suceso ya puesto (enAviso): la imagen al lado del texto o, si la capa es más alta
  // que ancha, encima
  aviso(ctx, capa) {
    const { suceso } = capa;
    if (!suceso) return;
    const dePixel = suceso.que === "medalla" || suceso.que === "lider";
    const zona = cajaDeCapa(ctx, capa);
    const img = capa.verFoto === false ? null : pedirAviso(suceso, capa);
    const deLado = capa.an >= capa.al * 1.35;
    let tam = capa.tamano || 44;
    const titulo = letreroDe(capa, suceso.que, suceso.cosa);
    const altoDe = () => tam * (titulo ? 1.95 : 1.2);
    // (con la imagen encima, el texto se lleva como mucho la mitad)
    const cabe = zona.h * (img && !deLado ? 0.5 : 0.96);
    if (altoDe() > cabe) tam *= cabe / altoDe();
    const alto = altoDe();
    const aire = Math.min(zona.w, zona.h) * 0.06;
    let texto = { x: zona.x, y: zona.y + (zona.h - alto) / 2, w: zona.w };
    if (img) {
      const sitioFoto = deLado
        ? { x: zona.x + aire, y: zona.y + aire, w: Math.min(zona.h, zona.w * 0.4) - aire * 2, h: zona.h - aire * 2 }
        : { x: zona.x + aire, y: zona.y + aire, w: zona.w - aire * 2, h: zona.h - alto - aire * 2 };
      const sitio = encajar(img, "entero", sitioFoto, sitioFoto);
      ponerImagen(ctx, img, sitio, {
        pixel: dePixel || ESTILOS_PIXEL.has(capa.imagen), filtro: suceso.apagado ? "grayscale(1) brightness(0.85)" : "", trazo: capa.imgTrazo || 0, trazoColor: capa.imgTrazoColor || "#ffffff"
      });
      if (deLado) {
        const x = sitioFoto.x + sitioFoto.w + aire + tam * 0.2;
        texto = { ...texto, x, w: Math.max(4, zona.x + zona.w - x - aire) };
      } else texto.y = zona.y + zona.h - alto;
    }
    const lado = img && deLado ? "left" : "center";
    if (titulo) titulito(ctx, titulo, texto.x, texto.y, texto.w, tam * 0.75, capa, tam * 0.6, lado);
    escribir(ctx, nombreDeSuceso(suceso), texto.x, texto.y + (titulo ? tam * 0.75 : 0), texto.w, tam * 1.2, letraDe(capa, {}), tam, lado);
  },

  // Trazos a mano alzada: [{ c: color, g: grosor, p: "x,y,x,y...", b: si es goma }], en la medida de cuando
  // se dibujaron (anB × alB)
  dibujo(ctx, capa) {
    const ex = capa.an / (capa.anB || capa.an);
    const ey = capa.al / (capa.alB || capa.al);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    for (const trazo of capa.trazos || []) {
      const n = String(trazo.p || "").split(",").map(Number);
      if (n.length < 2) continue;
      ctx.save();
      ctx.scale(ex, ey);
      ctx.globalCompositeOperation = trazo.b ? "destination-out" : "source-over";
      ctx.globalAlpha *= trazo.a ?? 1;
      ctx.strokeStyle = trazo.c || "#ffffff";
      ctx.lineWidth = trazo.g || 8;
      ctx.beginPath();
      ctx.moveTo(n[0], n[1]);
      if (n.length < 5) ctx.lineTo(n[2] ?? n[0] + 0.01, n[3] ?? n[1]);
      else {
        let i = 2;
        for (; i < n.length - 2; i += 2) ctx.quadraticCurveTo(n[i], n[i + 1], (n[i] + n[i + 2]) / 2, (n[i + 1] + n[i + 3]) / 2);
        ctx.lineTo(n[i], n[i + 1]);
      }
      ctx.stroke();
      ctx.restore();
    }
  }
};

export const TIPOS_DE_CAPA = Object.keys(PINTAR);

// ---------- Avisos (./avisos.js) ----------

// La imagen de un aviso: el Pokémon, la medalla o el líder. (La página de OBS la pide antes de que salga)
export const pedirAviso = ({ que, cosa }, capa) => (que === "medalla" ? pedirImagen([cosa.imagen]) : pedirImagen(urlsDe(que === "lider" ? { retrato: cosa.imagen } : cosa, capa.imagen || "arte")));

// La capa «Avisos» tal como toca ahora: con lo que ha pasado y su movimiento, con uno de muestra o sin verse
function enAviso(capa, datos, { avisos = null, muestras = false, sinAvisos = false }, overlay) {
  if (avisos && avisos.has(capa.id)) {
    const puesto = avisos.get(capa.id);
    if (!puesto) return { ...capa, oculta: true };
    const movimiento = movimientoDe(capa, puesto, { ancho: overlay.ancho || 1920, alto: overlay.alto || 1080 });
    return { ...capa, suceso: { ...puesto.suceso, apagado: capa.gris !== false && estaApagado(puesto) }, movimiento };
  }
  const [suceso] = muestras && !sinAvisos ? sucesosDeMuestra(capa, datos) : [];
  return suceso ? { ...capa, suceso: { ...suceso, apagado: suceso.que === "muerte" && capa.gris !== false } } : { ...capa, oculta: true };
}

// Las chispas de una medalla nueva: salen de detrás de la caja hacia fuera
function pintarChispas(ctx, capa) {
  const { chispas } = capa.movimiento;
  const cuantas = 18;
  const [cx, cy] = [capa.x + capa.an / 2, capa.y + capa.al / 2];
  const lejos = 0.42 + 0.34 * (1 - (1 - chispas) ** 3);
  const lado = Math.max(14, Math.min(64, Math.min(capa.an, capa.al) * 0.3)) * (1 - chispas * 0.55);
  ctx.save();
  ctx.globalAlpha = (capa.opacidad ?? 1) * Math.min(1, (1 - chispas) * 1.8);
  for (let i = 0; i < cuantas; i++) {
    const a = (i / cuantas) * Math.PI * 2 + 0.17;
    const e = lejos * (i % 2 ? 1 : 1.18);
    const x = cx + Math.cos(a) * capa.an * e;
    const y = cy + Math.sin(a) * capa.al * e * 1.25;
    pintarIcono(ctx, "destello", x - lado / 2, y - lado / 2, lado, i % 2 ? "#ffffff" : capa.colorTitulo && !esNada(capa.colorTitulo) ? capa.colorTitulo : "#ffc94d");
  }
  ctx.restore();
}

// ---------- Efectos ----------

export const FUSIONES = {
  "": ["Normal", "source-over"], multiplicar: ["Multiplicar", "multiply"], trama: ["Trama", "screen"], superponer: ["Superponer", "overlay"],
  luzSuave: ["Luz suave", "soft-light"], luzFuerte: ["Luz fuerte", "hard-light"], oscurecer: ["Oscurecer", "darken"], aclarar: ["Aclarar", "lighten"],
  sumar: ["Añadir luz", "lighter"], sobreexponer: ["Sobreexponer", "color-dodge"], subexponer: ["Subexponer", "color-burn"],
  diferencia: ["Diferencia", "difference"], tono: ["Tono", "hue"], color: ["Color", "color"], luminosidad: ["Luminosidad", "luminosity"]
};

function filtroDe(capa, escala) {
  const partes = [];
  const parte = (prop, hacer) => { if (capa[prop]) partes.push(hacer(capa[prop])); };
  parte("fBrillo", (v) => `brightness(${1 + v / 100})`);
  parte("fContraste", (v) => `contrast(${1 + v / 100})`);
  parte("fSaturacion", (v) => `saturate(${1 + v / 100})`);
  parte("fTono", (v) => `hue-rotate(${v}deg)`);
  parte("fSepia", (v) => `sepia(${v / 100})`);
  parte("fInvertir", (v) => `invert(${v / 100})`);
  parte("fDesenfoque", (v) => `blur(${v * escala}px)`);
  return partes.join(" ");
}

// Dibuja algo con sus efectos (ef: ef... y f...): en un lienzo aparte y, ya con ellos, en su sitio. Sin
// ninguno, tal cual. zona: hasta dónde llega el dibujo; deCapa: la capa (la luz viene siempre del mismo lado,
// aunque esté girada); relleno: lo que se pone encima de los efectos, si no es lo mismo que los hace
function conEfectos(ctx, ef, zona, deCapa, dibujar, relleno = null) {
  if (!seNotan(ef)) {
    dibujar(ctx);
    return;
  }
  const { e, z } = enPixeles(ctx, agrandada(zona, aireDeEfectos(ef) + 4));
  const enLienzo = (hacer) => {
    const lienzo = lienzoDe(Math.ceil(z.w * e), Math.ceil(z.h * e));
    const g = lienzo.getContext("2d");
    g.scale(e, e);
    g.translate(-z.x, -z.y);
    hacer(g);
    return lienzo;
  };
  const salida = ponerEfectos(enLienzo(dibujar), { ...ef, giro: deCapa.giro || 0 }, e, relleno && enLienzo(relleno));
  ctx.save();
  const filtro = filtroDe(ef, e);
  if (filtro) ctx.filter = filtro;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(salida, z.x, z.y, salida.width / e, salida.height / e);
  ctx.restore();
}

// La escala a la que se está dibujando y la zona corrida a píxeles enteros: al ponerla luego en su sitio no
// se emborrona
function enPixeles(ctx, zona) {
  const m = ctx.getTransform();
  const e = Math.max(0.05, Math.hypot(m.a, m.b));
  if (Math.abs(m.b) > 0.0001) return { e, z: zona };
  const x = (Math.floor(m.e + zona.x * e) - m.e) / e;
  const y = (Math.floor(m.f + zona.y * e) - m.f) / e;
  return { e, z: { x, y, w: zona.x + zona.w - x, h: zona.y + zona.h - y } };
}

const seNotan = (ef) => Boolean(ef) && Boolean(llevaEfectos(ef) || filtroDe(ef, 1));
const agrandada = ({ x, y, w, h }, m) => ({ x: x - m, y: y - m, w: w + m * 2, h: h + m * 2 });

// La caja por un lado y lo de dentro por otro, cada cosa con sus efectos
function porPartes(ctx, capa, zona, dibujar) {
  const { caja, letra } = capa.efectos || {};
  if (!seNotan(caja) && !seNotan(letra)) {
    dibujar(ctx);
    return;
  }
  const { e, z } = enPixeles(ctx, zona);
  const [g, k] = [0, 1].map(() => {
    const uno = lienzoDe(Math.ceil(z.w * e), Math.ceil(z.h * e)).getContext("2d");
    uno.scale(e, e);
    uno.translate(-z.x, -z.y);
    return uno;
  });
  // Quien dibuja no sabe nada de esto: sus cajas van a g y lo demás, a k
  const antes = lienzoDeCajas;
  lienzoDeCajas = g;
  try {
    dibujar(k);
  } finally {
    lienzoDeCajas = antes;
  }
  for (const [ef, { canvas }] of [[caja, g], [letra, k]]) conEfectos(ctx, ef, z, capa, (c) => c.drawImage(canvas, z.x, z.y, canvas.width / e, canvas.height / e));
}

function lienzoDe(ancho, alto) {
  const lienzo = document.createElement("canvas");
  lienzo.width = Math.max(1, Math.min(8192, ancho));
  lienzo.height = Math.max(1, Math.min(8192, alto));
  return lienzo;
}

// La capa entera, de un solo color
function tenir(lienzo, color) {
  const otro = lienzoDe(lienzo.width, lienzo.height);
  const g = otro.getContext("2d");
  g.drawImage(lienzo, 0, 0);
  g.globalCompositeOperation = "source-in";
  g.fillStyle = color;
  g.fillRect(0, 0, otro.width, otro.height);
  return otro;
}

const llevaEfectos = (capa) => capa.efSombra || capa.efTrazo || capa.efLuz || capa.efTinte;

function tintar(lienzo, capa) {
  const { width, height } = lienzo;
  const g = lienzo.getContext("2d");
  g.save();
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = "source-atop";
  g.globalAlpha = capa.efTinteOpacidad ?? 0.5;
  if (capa.efTinteColor2) {
    const a = ((capa.efTinteAngulo ?? 90) * Math.PI) / 180;
    const r = (Math.abs(Math.cos(a)) * width + Math.abs(Math.sin(a)) * height) / 2;
    const color = capa.efTinteColor || "#ff5d6c";
    const tono = g.createLinearGradient(width / 2 - Math.cos(a) * r, height / 2 - Math.sin(a) * r, width / 2 + Math.cos(a) * r, height / 2 + Math.sin(a) * r);
    tono.addColorStop(0, haciaColor(color, capa.efTinteColor2));
    tono.addColorStop(1, haciaColor(capa.efTinteColor2, color));
    g.fillStyle = tono;
  } else g.fillStyle = capa.efTinteColor || "#ff5d6c";
  g.fillRect(0, 0, width, height);
  g.restore();
}

// encima: con qué se tapa el centro, si no es con el propio dibujo (./conEfectos)
function ponerEfectos(lienzo, capa, e, encima = null) {
  if (!llevaEfectos(capa)) return encima || lienzo;
  const { width, height } = lienzo;
  if (capa.efTinte) for (const uno of [lienzo, encima]) if (uno) tintar(uno, capa);
  if (!capa.efTrazo && !capa.efLuz && !capa.efSombra) return encima || lienzo;
  let cuerpo = lienzo;
  let contorno = null;
  if (capa.efTrazo) {
    cuerpo = lienzoDe(width, height);
    const g = cuerpo.getContext("2d");
    const silueta = tenir(lienzo, capa.efTrazoColor || "#ffffff");
    const r = Math.max(1, (capa.efTrazoGrosor ?? 6) * e);
    const vueltas = Math.max(16, Math.min(48, Math.round(r * 3)));
    for (let i = 0; i < vueltas; i++) g.drawImage(silueta, Math.cos((i / vueltas) * Math.PI * 2) * r, Math.sin((i / vueltas) * Math.PI * 2) * r);
    if (encima) {
      contorno = lienzoDe(width, height);
      contorno.getContext("2d").drawImage(cuerpo, 0, 0);
    }
    g.drawImage(lienzo, 0, 0);
  }
  const salida = lienzoDe(width, height);
  const g = salida.getContext("2d");
  // Solo la sombra: el cuerpo se dibuja fuera del lienzo
  const sombra = (color, difusion, dx, dy) => {
    g.save();
    g.shadowColor = color;
    g.shadowBlur = difusion * e;
    g.shadowOffsetX = width * 2 + dx * e;
    g.shadowOffsetY = dy * e;
    g.drawImage(cuerpo, -width * 2, 0);
    g.restore();
  };
  if (capa.efSombra) {
    // La luz viene siempre del mismo lado, aunque la capa esté girada
    const a = (((capa.efSombraAngulo ?? 90) - (capa.giro || 0)) * Math.PI) / 180;
    const d = capa.efSombraDistancia ?? 8;
    sombra(conAlfa(capa.efSombraColor || "#000000", capa.efSombraOpacidad ?? 0.5), capa.efSombraDifusion ?? 12, Math.cos(a) * d, Math.sin(a) * d);
  }
  if (capa.efLuz) {
    const vueltas = Math.max(1, Math.min(4, Math.round((capa.efLuzFuerza ?? 0.6) * 4)));
    for (let i = 0; i < vueltas; i++) sombra(capa.efLuzColor || "#7fe9ff", capa.efLuzTamano ?? 24, 0, 0);
  }
  if (contorno) g.drawImage(contorno, 0, 0);
  g.drawImage(encima || cuerpo, 0, 0);
  return salida;
}

// Lo que se salen los efectos de lo que los lleva
const aireDeEfectos = (ef) => (ef.efTrazo ? ef.efTrazoGrosor ?? 6 : 0)
  + (ef.efSombra ? (ef.efSombraDistancia ?? 8) + (ef.efSombraDifusion ?? 12) : 0)
  + (ef.efLuz ? (ef.efLuzTamano ?? 24) * 1.4 : 0)
  + (ef.fDesenfoque ? ef.fDesenfoque * 2 : 0);

// Lo que puede salirse una capa de su caja: adornos, brillos, contornos...
function aireDe(capa) {
  const { propios, ...sola } = capa;
  const deTodo = capa.efTrazo || capa.efSombra || capa.efLuz ? aireDeEfectos({ ...capa, fDesenfoque: 0 }) : 0;
  const conSuyo = (una) => aireDeCaja(una) + aireDeEfectos({ ...una, fDesenfoque: una.fDesenfoque || 0 }) + Math.max(0, ...Object.values(una.efectos || {}).map(aireDeEfectos));
  return Math.ceil(deTodo + Math.max(conSuyo(sinEfectos(sola)), ...Object.values(propios || {}).map((propio) => conSuyo(comoSeVe(sola, propio)))));
}
const sinEfectos = (capa) => comoSeVe(capa, {});

function aireDeCaja(capa) {
  let aire = 24;
  if (capa.adorno) aire = Math.max(aire, unidadDe(capa.an, capa.al, capa.adornoTamano) * 6);
  if (["equipo", "pokemon", "caidos", "lideres", "imagen"].includes(capa.tipo)) aire = Math.max(aire, Math.min(160, Math.min(capa.an, capa.al) * 0.3));
  if (acabadoDe(capa) === "neon") aire = Math.max(aire, (capa.grosorBorde || 3) * 14, (capa.grosor || 0) * 3);
  if (capa.tamano) aire = Math.max(aire, Math.min(120, capa.tamano * 0.6));
  if (capa.marco) aire = Math.max(aire, Math.min(200, Math.max(capa.marco.an - capa.marco.w, capa.marco.al - capa.marco.h) * Math.min(capa.an / capa.marco.w, capa.al / capa.marco.h)));
  return aire;
}

// Una imagen separada puede ser ahora de otro Pokémon que cuando se separó: cuánto se sale del sitio de aquel
function aireDeImagen(capa, datos, idioma) {
  const sitios = [];
  const ctx = lienzoDe(1, 1).getContext("2d");
  enSuMarco(ctx, capa, (g, suya) => PINTAR[capa.tipo](g, suya, datos, idioma, { muestras: false, sitios, soloSitio: true }));
  if (!sitios.length) return 0;
  const [{ img, sitio, giro }] = sitios;
  const { marco } = capa;
  const z = loDibujado(img, sitio, giro, capa.imgTrazo || 0);
  const fuera = Math.max(marco.x - z.x, marco.y - z.y, z.x + z.w - marco.x - marco.w, z.y + z.h - marco.y - marco.h, 0);
  return Math.min(1600, Math.ceil(fuera * Math.min(capa.an / marco.w, capa.al / marco.h)) + 2);
}

// ---------- Una capa, en su lienzo ----------

let vuelta = 0; // sube al llegar una imagen o una letra

// (girada, la sombra cambia de lado)
const conSombra = (cosa) => Boolean(cosa) && (Boolean(cosa.efSombra) || Object.values(cosa.efectos || {}).some(conSombra) || Object.values(cosa.propios || {}).some(conSombra));

function claveDe(capa) {
  const deGiro = conSombra(capa);
  let clave = "";
  for (const campo in capa) {
    if (["x", "y", "opacidad", "oculta", "fusion", "bloqueada", "nombreCapa", "grupo", "nombreGrupo", "voltearX", "voltearY", "recortada", "enCaja", "para", "colocadas", "rol", "tema", "movimiento"].includes(campo)) continue;
    if (campo === "giro" && !deGiro) continue;
    const valor = capa[campo];
    if (typeof valor === "string" && valor.length > 300) clave += `${campo}:${valor.length}:${valor.slice(-60)};`;
    else clave += `${campo}:${typeof valor === "object" ? JSON.stringify(valor) : valor};`;
  }
  return clave;
}

const SE_PARTEN = new Set(["texto", "dato", "vidas", "medallas", "jugadores", "caidos", "aviso"]);
const DEPENDEN = new Set(["icono", "equipo", "pokemon", "caidos", "medallas", "dato", "jugadores", "vidas", "lideres", "proximo", "texto"]);

// Un cacho de una capa (./apuntarTrozo) se pinta como si estuviera toda, y se queda con lo suyo
function enSuMarco(ctx, capa, pintar) {
  const { marco } = capa;
  if (!marco) return pintar(ctx, capa);
  const e = Math.min(capa.an / marco.w, capa.al / marco.h);
  ctx.save();
  ctx.translate((capa.an - marco.w * e) / 2, (capa.al - marco.h * e) / 2);
  ctx.scale(e, e);
  ctx.translate(-marco.x, -marco.y);
  pintar(ctx, { ...capa, an: marco.an, al: marco.al });
  return ctx.restore();
}

function dibujarCapa(capa, datos, idioma, opciones, escala) {
  const { cache } = opciones;
  let clave = "";
  if (cache) {
    clave = `${escala}|${idioma}|${opciones.muestras ? 1 : 0}|${DEPENDEN.has(capa.tipo) ? opciones.claveDatos : ""}|${claveDe(capa)}`;
    const guardada = cache.get(capa.id);
    if (guardada && guardada.clave === clave && (!guardada.incompleta || guardada.vuelta === vuelta)) return guardada;
  }
  const faltaban = imagenesEchadasEnFalta();
  const aire = aireDe(capa) + (capa.imagenEntera && capa.marco ? aireDeImagen(capa, datos, idioma) : 0);
  const lienzo = lienzoDe(Math.ceil((capa.an + aire * 2) * escala), Math.ceil((capa.al + aire * 2) * escala));
  const ctx = lienzo.getContext("2d");
  ctx.scale(escala, escala);
  ctx.translate(aire, aire);
  const sitios = [];
  const piezas = [];
  try {
    const nota = capa.trozo ? { sitios: [], piezas: [] } : { sitios, piezas }; // (un cacho suelto se mueve y se agranda como cualquier capa)
    const pintar = (g) => enSuMarco(g, capa, (k, suya) => PINTAR[capa.tipo](k, suya, datos, idioma, { ...opciones, ...nota }));
    // (las que tienen piezas o llevan una imagen lo hacen por su cuenta)
    if (SE_PARTEN.has(capa.tipo) && !tienePiezas(capa)) porPartes(ctx, capa, agrandada({ x: 0, y: 0, w: capa.an, h: capa.al }, aireDeCaja(capa)), pintar);
    else pintar(ctx);
    if (capa.adorno) pintarAdorno(ctx, capa.adorno, 0, 0, capa.an, capa.al, { color: capa.adornoColor, color2: capa.adornoColor2, tamano: capa.adornoTamano });
  } catch (error) {
    console.error("No se ha podido pintar una capa", capa.tipo, error);
  }
  const salida = { clave, lienzo: ponerEfectos(lienzo, capa, escala), aire, sitios, piezas, vuelta, incompleta: imagenesEchadasEnFalta() !== faltaban };
  if (cache) cache.set(capa.id, salida);
  return salida;
}

// Pone el origen en el centro de la capa, girada y volteada
function colocar(ctx, capa) {
  ctx.translate(capa.x + capa.an / 2, capa.y + capa.al / 2);
  if (capa.giro) ctx.rotate((capa.giro * Math.PI) / 180);
  if (capa.voltearX || capa.voltearY) ctx.scale(capa.voltearX ? -1 : 1, capa.voltearY ? -1 : 1);
}

function ponerCapa(ctx, capa, dibujo, escala, { fusion = true } = {}) {
  const { movimiento } = capa; // (un aviso, mientras entra o sale)
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, capa.opacidad ?? 1)) * (movimiento ? movimiento.alfa : 1);
  if (fusion && FUSIONES[capa.fusion]) ctx.globalCompositeOperation = FUSIONES[capa.fusion][1];
  const filtro = filtroDe(capa, escala);
  if (filtro) ctx.filter = filtro;
  if (movimiento) ctx.translate(movimiento.x, movimiento.y);
  colocar(ctx, capa);
  if (movimiento) {
    if (movimiento.giro) ctx.rotate((movimiento.giro * Math.PI) / 180);
    ctx.scale(movimiento.escala * (movimiento.estira || 0.001), movimiento.escala);
  }
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(dibujo.lienzo, -capa.an / 2 - dibujo.aire, -capa.al / 2 - dibujo.aire, dibujo.lienzo.width / escala, dibujo.lienzo.height / escala);
  ctx.restore();
}

// Pone el origen en la esquina de la caja de una imagen separada, en sus medidas de cuando era una capa entera
function enLaCaja(ctx, caja) {
  const { w, h } = caja.marco;
  const e = Math.min(caja.an / w, caja.al / h);
  colocar(ctx, caja);
  ctx.scale(e, e);
  ctx.translate(-w / 2, -h / 2);
}

// Con el texto al lado, la imagen se desvanece antes de llegar a él (./pintarHueco, dibujarFoto)
const conTextoAlLado = (capa) => capa.textoEn === "lado" && capa.tipo !== "proximo" && Boolean(capa.nombre || capa.nivel || capa.tipos);
function desvanecerHaciaElTexto(ctx, caja, capa) {
  const { w, h } = caja.marco;
  const t = capa.tamano || 22;
  const fin = Math.min(h * 1.05, w * 0.46) + t * 0.35;
  ctx.save();
  enLaCaja(ctx, caja);
  const tono = ctx.createLinearGradient(fin - t * 1.1, 0, fin - t * 0.05, 0);
  tono.addColorStop(0, "#000000");
  tono.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.globalCompositeOperation = "destination-in";
  ctx.fillStyle = tono;
  ctx.fillRect(-w * 20, -h * 20, w * 41, h * 41);
  ctx.restore();
}

// Lo que se pinte a partir de aquí, solo por dentro de la caja de una imagen separada. La que asoma la corta por
// abajo y, por arriba, sale: va en dos veces («arriba» y «abajo»)
function recortarASuCaja(ctx, caja, mitad) {
  const { w, h } = caja.marco;
  const como = ctx.getTransform();
  enLaCaja(ctx, caja);
  if (mitad !== "arriba") {
    ctx.beginPath();
    trazar(ctx, siluetaDe(caja), 0, 0, w, h, caja.radio, acabadoDe(caja) === "liso" ? 0 : Math.min(2, grosorDe(caja, w, h) * 0.5));
    ctx.clip();
  }
  if (mitad) {
    ctx.beginPath();
    if (mitad === "arriba") ctx.rect(-w, -h, w * 3, h * 1.5);
    else ctx.rect(-w, h * 0.5, w * 3, h);
    ctx.clip();
  }
  ctx.setTransform(como);
}

// El hueco de una pantalla o de la cámara: un recorte transparente, aunque debajo haya fondo (en OBS se ve lo
// que vaya detrás). Al editar también está vacío: solo se escribe encima qué va ahí.
const QUE_VA = () => ({ pantalla: t("Aquí se ve el juego"), segunda: t("Aquí se ve la segunda pantalla"), camara: t("Aquí se ve tu cámara") });
function abrirHueco(ctx, capa, muestras) {
  ctx.save();
  colocar(ctx, capa);
  ctx.translate(-capa.an / 2, -capa.al / 2);
  ctx.beginPath();
  trazarHueco(ctx, 0, 0, capa.an, capa.al, capa);
  ctx.globalCompositeOperation = "destination-out";
  ctx.fillStyle = "#000000";
  ctx.fill();
  if (muestras) {
    ctx.globalCompositeOperation = "source-over";
    const que = QUE_VA()[capa.rol] || QUE_VA()[capa.tipo];
    dibujoDeHueco(ctx, capa.an / 2, capa.al / 2, Math.min(capa.an, capa.al) * 0.16, capa.tipo, [que, t("(hueco transparente)")], capa.an * 0.8);
  }
  ctx.restore();
}

// ---------- El overlay entero ----------

const cerradas = new Set(["pantalla", "camara"]);

// Pinta el overlay en el lienzo. opciones:
//   muestras   al editar (y en las miniaturas), con un dibujo en los huecos de la pantalla y la cámara; en
//              OBS y en el PNG, transparentes
//   cache      un Map donde guardar el dibujo de cada capa (./crearPintor)
//   avisos     los que están saliendo (./avisos.js): id de la capa -> { suceso, ms, dura }. Sin ellos, las capas
//              de avisos no se ven o, con muestras, llevan uno de ejemplo (sinAvisos: ni eso)
export function pintarOverlay(ctx, overlay, datos, opciones = {}) {
  const { width, height } = ctx.canvas;
  const escala = width / (overlay.ancho || 1920);
  const idioma = overlay.idioma || "es";
  const puestas = encajeAlDia(overlay.capas || []);
  const capas = overlay.alDia ? puestas : imagenesAlDia(puestas, datos); // (en el editor ya lo están: ./estado.js)
  const op = { ...opciones, claveDatos: opciones.cache ? JSON.stringify(datos || null) : "" };
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, width, height);
  ctx.scale(escala, height / (overlay.alto || 1080));
  let base = null; // la última que no va recortada: a la que se recortan las siguientes
  for (const cruda of capas) {
    if (!PINTAR[cruda.tipo]) continue;
    const capa = cruda.tipo === "aviso" && !cruda.oculta ? enAviso(cruda, datos, opciones, overlay) : cruda;
    if (!capa.recortada) base = capa;
    if (capa.oculta || (capa.recortada && base && base.oculta)) continue;
    if (cerradas.has(capa.tipo)) abrirHueco(ctx, capa, opciones.muestras);
    const dibujo = dibujarCapa(capa, datos, idioma, op, escala);
    if (capa.movimiento && capa.movimiento.chispas >= 0) pintarChispas(ctx, capa);
    if (capa.recortada && base && base !== capa) {
      // Solo se ve donde hay algo de la de debajo
      const aparte = lienzoDe(width, height);
      const g = aparte.getContext("2d");
      g.scale(escala, escala);
      ponerCapa(g, { ...base, opacidad: 1 }, dibujarCapa(base, datos, idioma, op, escala), escala, { fusion: false });
      if (cerradas.has(base.tipo)) {
        g.save();
        colocar(g, base);
        g.translate(-base.an / 2, -base.al / 2);
        g.beginPath();
        trazar(g, siluetaDe(base), 0, 0, base.an, base.al, base.radio);
        g.fill();
        g.restore();
      }
      g.globalCompositeOperation = "source-in";
      const lleno = lienzoDe(width, height);
      const l = lleno.getContext("2d");
      l.scale(escala, escala);
      ponerCapa(l, capa, dibujo, escala, { fusion: false });
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.drawImage(lleno, 0, 0);
      ctx.save();
      if (FUSIONES[capa.fusion]) ctx.globalCompositeOperation = FUSIONES[capa.fusion][1];
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(aparte, 0, 0);
      ctx.restore();
    } else {
      const caja = capa.enCaja ? cajaSuya(capas, capa) : null;
      for (const mitad of caja && capa.encuadre === "asoma" ? ["arriba", "abajo"] : [""]) {
        ctx.save();
        if (caja) recortarASuCaja(ctx, caja, mitad);
        if (caja && conTextoAlLado(capa)) {
          const aparte = lienzoDe(width, height);
          const g = aparte.getContext("2d");
          g.scale(escala, escala);
          ponerCapa(g, capa, dibujo, escala, { fusion: false });
          desvanecerHaciaElTexto(g, caja, capa);
          if (FUSIONES[capa.fusion]) ctx.globalCompositeOperation = FUSIONES[capa.fusion][1];
          ctx.setTransform(1, 0, 0, 1, 0, 0);
          ctx.drawImage(aparte, 0, 0);
        } else ponerCapa(ctx, capa, dibujo, escala);
        ctx.restore();
      }
    }
  }
  ctx.restore();
}

// De qué está hecha una capa: lo que sale al separarla (ver «apuntados», arriba)
const NO_SE_SEPARAN = new Set(["fondo", "pantalla", "camara", "dibujo", "icono", "aviso"]);
export function elementosDe(capa, datos, idioma = "es") {
  if (!capa || !PINTAR[capa.tipo] || NO_SE_SEPARAN.has(capa.tipo) || capa.trozo || capa.solo === -1) return [];
  const ctx = lienzoDe(1, 1).getContext("2d");
  ctx.scale(0.05, 0.05);
  apuntados = [];
  try {
    PINTAR[capa.tipo](ctx, capa, datos, idioma, { muestras: false });
    if (capa.adorno && apuntados.length) {
      const { adorno, adornoColor = "", adornoColor2 = "", adornoTamano = 1 } = capa;
      apuntar(t("Adorno"), { x: 0, y: 0, w: capa.an, h: capa.al }, { tipo: "forma", ...SIN_CAJA, relleno: "ninguno", adorno, adornoColor, adornoColor2, adornoTamano }, { base: capa });
    }
    return apuntados;
  } catch (error) {
    console.error("No se ha podido separar una capa", capa.tipo, error);
    return [];
  } finally {
    apuntados = null;
  }
}

// Un pintor atado a un lienzo: guarda el dibujo de cada capa y repinta solo cuando llega una imagen o una
// letra que faltaba
export function crearPintor(canvas, opciones = {}) {
  const ctx = canvas.getContext("2d");
  const cache = new Map();
  let ultimo = null;
  let pedido = false;
  const pintarYa = () => {
    if (!ultimo) return;
    pintarOverlay(ctx, ultimo.overlay, ultimo.datos, { ...opciones, ...ultimo.mas, cache });
    if (opciones.alPintar) opciones.alPintar();
    // Las de capas que ya no están
    if (cache.size > ultimo.overlay.capas.length) {
      const quedan = new Set(ultimo.overlay.capas.map((capa) => capa.id));
      for (const id of cache.keys()) if (!quedan.has(id)) cache.delete(id);
    }
  };
  const repintar = () => {
    vuelta += 1;
    if (pedido || !ultimo) return;
    pedido = true;
    requestAnimationFrame(() => {
      pedido = false;
      pintarYa();
    });
  };
  const soltarImagen = alLlegarImagen(repintar);
  const soltarFuente = alLlegarFuente(() => {
    cache.clear();
    repintar();
  });
  return {
    pintar(overlay, datos, mas = {}) {
      ultimo = { overlay, datos, mas };
      pintarYa();
    },
    // Dónde ha caído cada imagen de una capa (para encuadrarlas a mano)
    sitiosDe: (id) => (cache.get(id) || { sitios: [] }).sitios,
    // Y dónde cada pieza: [{ clave, indice, nombre, celda, giroCelda }]
    piezasDe: (id) => (cache.get(id) || { piezas: [] }).piezas,
    // El dibujo de una capa, para su miniatura
    dibujoDe: (id) => cache.get(id) || null,
    olvidar: () => cache.clear(),
    soltar() {
      soltarImagen();
      soltarFuente();
      cache.clear();
      ultimo = null;
    }
  };
}

// El overlay en PNG, a su tamaño real. soloCapas: ids de las que se quieren (sin las demás)
export async function overlayEnPNG(overlay, datos, soloCapas = null) {
  await prepararFuentes(overlay);
  const cual = soloCapas ? { ...overlay, capas: overlay.capas.filter((capa) => soloCapas.includes(capa.id)) } : overlay;
  const canvas = document.createElement("canvas");
  canvas.width = overlay.ancho || 1920;
  canvas.height = overlay.alto || 1080;
  const ctx = canvas.getContext("2d");
  pintarOverlay(ctx, cual, datos); // pide las imágenes
  await esperarImagenes();
  pintarOverlay(ctx, cual, datos);
  return new Promise((resolver, rechazar) => {
    try {
      canvas.toBlob((blob) => (blob ? resolver(blob) : rechazar(new Error("sin PNG"))), "image/png");
    } catch (error) {
      rechazar(error);
    }
  });
}
