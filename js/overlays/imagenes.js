// ---------- Overlays: las imágenes ----------
//
// Pedirlas (con sus respaldos y en caché) y encajarlas en su hueco. Los dibujos de Pokémon vienen con
// mucho aire alrededor (un sprite de 96 × 96 puede tener al Pokémon en 40 × 50): antes de ponerlos se
// mira qué parte está dibujada de verdad (recorteDe) y es ESA la que se ajusta a la caja. Así todos
// salen del mismo tamaño y centrados, sean arte oficial, retrato de Mundo Misterioso o sprite.
//
// Se piden con «crossOrigin» para poder descargar el PNG y mirar los píxeles (GitHub las sirve con
// permiso para eso).

import { FORMAS, trazar } from "./formas.js";
import { sombrear } from "./colores.js";

// ---------- Pedirlas ----------

const imagenes = new Map(); // clave (las direcciones, juntas) -> { img, estado: "cargando" | "bien" | "mal" }
const avisar = new Set();   // a quién avisar cuando llega una
let pendientes = 0;         // las que se han echado en falta (para saber si un dibujo está completo)

export function alLlegarImagen(funcion) {
  avisar.add(funcion);
  return () => avisar.delete(funcion);
}

export const imagenesEchadasEnFalta = () => pendientes;

export function pedirImagen(urls) {
  const lista = urls.filter(Boolean);
  if (!lista.length) return null;
  // (la clave de una foto metida en el overlay sería el archivo entero)
  const clave = lista.map((url) => (url.length > 400 ? `${url.length}:${url.slice(-160)}` : url)).join("|");
  const ya = imagenes.get(clave);
  if (ya) {
    if (ya.estado === "cargando") pendientes += 1;
    return ya.estado === "bien" ? ya.img : null;
  }
  const entrada = { img: null, estado: "cargando" };
  imagenes.set(clave, entrada);
  pendientes += 1;
  const probar = (i) => {
    if (i >= lista.length) {
      entrada.estado = "mal";
      for (const funcion of avisar) funcion();
      return;
    }
    const img = new Image();
    // Las de la propia web (dataURL o relativas) no lo necesitan; las de fuera, sí
    if (/^https?:/.test(lista[i])) img.crossOrigin = "anonymous";
    img.decoding = "async";
    img.onload = () => {
      entrada.img = img;
      entrada.estado = "bien";
      for (const funcion of avisar) funcion();
    };
    img.onerror = () => probar(i + 1);
    img.src = lista[i];
  };
  probar(0);
  return null;
}

// ¿Queda alguna por llegar? (para esperar antes de descargar el PNG)
export function quedanImagenes() {
  return [...imagenes.values()].some((entrada) => entrada.estado === "cargando");
}

export function esperarImagenes(maximo = 6000) {
  return new Promise((resolver) => {
    const empezo = Date.now();
    const mirar = () => (!quedanImagenes() || Date.now() - empezo > maximo ? resolver() : setTimeout(mirar, 80));
    mirar();
  });
}

// ---------- Qué parte está dibujada ----------

const recortes = new WeakMap();
const MUESTRA = 96;

// { x, y, w, h } en píxeles de la imagen; opaco: es una foto o un retrato con fondo (llena su cuadro);
// foco: { x, y }, por dónde cae la cabeza (el centro de lo de arriba)
export function recorteDe(img) {
  const ya = recortes.get(img);
  if (ya) return ya;
  // (los .svg sin tamaño propio dan 0)
  const iw = img.naturalWidth || img.width || 64;
  const ih = img.naturalHeight || img.height || 64;
  const entero = { x: 0, y: 0, w: iw, h: ih, opaco: true, foco: { x: iw / 2, y: ih * 0.3 } };
  let salida = entero;
  try {
    const e = Math.min(1, MUESTRA / Math.max(iw, ih));
    const w = Math.max(1, Math.round(iw * e));
    const h = Math.max(1, Math.round(ih * e));
    const lienzo = document.createElement("canvas");
    lienzo.width = w;
    lienzo.height = h;
    const ctx = lienzo.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(img, 0, 0, w, h);
    const { data } = ctx.getImageData(0, 0, w, h);
    let x0 = w;
    let y0 = h;
    let x1 = -1;
    let y1 = -1;
    let llenos = 0;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (data[(y * w + x) * 4 + 3] < 28) continue;
        llenos += 1;
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
    if (x1 >= 0) {
      const alto = y1 - y0 + 1;
      const ancho = x1 - x0 + 1;
      // El centro de lo que hay en el tercio de arriba: ahí suele estar la cabeza
      let suma = 0;
      let cuantos = 0;
      for (let y = y0; y < y0 + alto * 0.36; y++) {
        for (let x = x0; x <= x1; x++) {
          if (data[(y * w + x) * 4 + 3] < 28) continue;
          suma += x;
          cuantos += 1;
        }
      }
      const medio = x0 + ancho / 2;
      const cabeza = cuantos ? suma / cuantos : medio;
      salida = {
        x: x0 / e, y: y0 / e, w: ancho / e, h: alto / e,
        opaco: llenos / (ancho * alto) > 0.93 && ancho * alto > w * h * 0.8,
        foco: { x: (medio + (cabeza - medio) * 0.75) / e, y: (y0 + alto * 0.27) / e }
      };
    }
  } catch (error) {
    // Una de fuera sin permiso: se usa entera
  }
  recortes.set(img, salida);
  return salida;
}

// ---------- Encajarla ----------
//
// encuadre:
//   entero   cabe entera en «dentro» (lo que queda libre en la caja)
//   cubrir   llena la caja: se sale por donde sobre, dejando ver la cabeza
//   cara     más cerca todavía, centrada en la cabeza
//   asoma    con los pies en la caja y la cabeza por fuera
//   estirar  deformada a la caja (las imágenes sueltas)
//
// Devuelve dónde va la imagen ENTERA: { x, y, w, h } (y el centro de lo dibujado, para girarla)

export const ENCUADRES = { cubrir: "Llena la caja", entero: "Entera", cara: "De cerca", asoma: "Asoma por arriba" };

export function encajar(img, encuadre, caja, dentro, { zoom = 1, despX = 0, despY = 0, recortar = true } = {}) {
  const iw = img.naturalWidth || img.width || 64;
  const ih = img.naturalHeight || img.height || 64;
  const r = recortar ? recorteDe(img) : { x: 0, y: 0, w: iw, h: ih, opaco: true, foco: { x: iw / 2, y: ih / 2 } };
  let e; // con zoom 1
  let cx; // dónde cae el centro de lo dibujado
  let cy;
  let pivote = { x: caja.x + caja.w / 2, y: caja.y + caja.h / 2 }; // el punto que el zoom deja quieto
  let modo = encuadre;
  if (r.opaco && (modo === "asoma" || modo === "cara")) modo = "cubrir";
  if (modo === "estirar") {
    const an = caja.w * zoom;
    const al = caja.h * zoom;
    const x = caja.x + (caja.w - an) / 2 + (despX / 100) * caja.w;
    const y = caja.y + (caja.h - al) / 2 + (despY / 100) * caja.h;
    return { x, y, w: an, h: al, cx: x + an / 2, cy: y + al / 2, ex: an / iw, ey: al / ih, pivote };
  }
  if (modo === "cubrir") {
    const llenar = Math.max(caja.w / r.w, caja.h / r.h);
    const caber = Math.min(caja.w / r.w, caja.h / r.h);
    // Los muy largos o muy finos no se amplían sin fin: mejor un poco de fondo que solo un trozo de ala
    e = r.opaco ? llenar : Math.min(llenar * 1.02, caber * 1.8);
    cx = caja.x + caja.w / 2;
    if (r.w * e > caja.w) {
      const sobra = (r.w * e - caja.w) / 2;
      cx += Math.max(-sobra, Math.min(sobra, (r.x + r.w / 2 - r.foco.x) * e));
    }
    if (r.opaco) cy = caja.y + caja.h / 2;
    else if (r.h * e > caja.h * 0.96) cy = caja.y + caja.h * 0.05 + (r.h * e) / 2;
    else cy = caja.y + caja.h * 0.97 - (r.h * e) / 2;
  } else if (modo === "cara") {
    e = Math.min(Math.max(caja.w / r.w, caja.h / r.h) * 1.35, Math.min(caja.w / r.w, caja.h / r.h) * 2.6);
    pivote = { x: pivote.x, y: caja.y + caja.h * 0.42 };
    cx = caja.x + caja.w / 2 + (r.x + r.w / 2 - r.foco.x) * e;
    cy = caja.y + caja.h * 0.42 + (r.y + r.h / 2 - r.foco.y) * e;
  } else if (modo === "asoma") {
    e = Math.min((caja.h * 1.22) / r.h, (caja.w * 1.16) / r.w);
    pivote = { x: pivote.x, y: caja.y + caja.h * 0.96 }; // los pies, en su sitio
    cx = caja.x + caja.w / 2;
    cy = caja.y + caja.h * 0.96 - (r.h * e) / 2;
  } else {
    e = Math.min(dentro.w / r.w, dentro.h / r.h);
    cx = dentro.x + dentro.w / 2;
    cy = dentro.y + dentro.h / 2;
    pivote = { x: cx, y: cy };
  }
  e *= zoom;
  cx = pivote.x + (cx - pivote.x) * zoom + (despX / 100) * caja.w;
  cy = pivote.y + (cy - pivote.y) * zoom + (despY / 100) * caja.h;
  return { x: cx - (r.x + r.w / 2) * e, y: cy - (r.y + r.h / 2) * e, w: iw * e, h: ih * e, cx, cy, ex: e, ey: e, pivote };
}

// Un contorno alrededor de lo dibujado, como una pegatina: el mismo dibujo, de un color, corrido en corro
const contornos = new Map();
export function siluetaDe(img, w, h, color) {
  const ancho = Math.max(1, Math.round(w));
  const alto = Math.max(1, Math.round(h));
  const clave = `${(img.src || "").slice(-120)}|${ancho}|${alto}|${color}`;
  let lienzo = contornos.get(clave);
  if (!lienzo) {
    lienzo = document.createElement("canvas");
    lienzo.width = ancho;
    lienzo.height = alto;
    const g = lienzo.getContext("2d");
    g.drawImage(img, 0, 0, ancho, alto);
    g.globalCompositeOperation = "source-in";
    g.fillStyle = color;
    g.fillRect(0, 0, ancho, alto);
    if (contornos.size > 80) contornos.delete(contornos.keys().next().value);
    contornos.set(clave, lienzo);
  }
  return lienzo;
}

// La pone donde diga encajar(), con su giro, su espejo, su filtro y su contorno
export function ponerImagen(ctx, img, sitio, { pixel = false, giro = 0, espejo = false, filtro = "", trazo = 0, trazoColor = "#ffffff", sombra = false } = {}) {
  ctx.save();
  // Los de píxeles, nítidos al ampliarlos (al reducirlos, suaves: si no, se comen líneas)
  ctx.imageSmoothingEnabled = !(pixel && sitio.ex >= 1);
  ctx.imageSmoothingQuality = "high";
  if (giro || espejo) {
    ctx.translate(sitio.cx, sitio.cy);
    ctx.rotate((giro * Math.PI) / 180);
    if (espejo) ctx.scale(-1, 1);
    ctx.translate(-sitio.cx, -sitio.cy);
  }
  if (trazo > 0) {
    const silueta = siluetaDe(img, sitio.w, sitio.h, trazoColor);
    const vueltas = trazo > 6 ? 24 : 16;
    for (let i = 0; i < vueltas; i++) {
      const a = (i / vueltas) * Math.PI * 2;
      ctx.drawImage(silueta, sitio.x + Math.cos(a) * trazo, sitio.y + Math.sin(a) * trazo, sitio.w, sitio.h);
    }
  }
  if (sombra) {
    sombrear(ctx, "rgba(0, 0, 0, 0.5)", Math.max(4, sitio.h * 0.05), 0, Math.max(2, sitio.h * 0.03));
  }
  if (filtro) ctx.filter = filtro;
  ctx.drawImage(img, sitio.x, sitio.y, sitio.w, sitio.h);
  ctx.restore();
}

// ---------- Iconos (los dibujos de ./formas.js) ----------

export function pintarIcono(ctx, id, x, y, lado, color, { borde = "", grosor = 0 } = {}) {
  const forma = FORMAS[id] ? id : "corazon";
  ctx.beginPath();
  trazar(ctx, forma, x, y, lado, lado);
  if (grosor > 0 && borde) {
    ctx.lineJoin = "round";
    ctx.lineWidth = grosor * 2;
    ctx.strokeStyle = borde;
    ctx.stroke();
  }
  ctx.fillStyle = color;
  ctx.fill();
}
