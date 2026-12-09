// ---------- Overlays: dibujar uno en un lienzo (canvas) ----------
//
// Lo mismo pinta el editor («Overlays»), la página que se pone en OBS (overlay.html), las
// miniaturas y el PNG que se descarga: así lo que ves al editar es lo que sale en el directo.
//
// Un overlay: { ancho, alto, capas: [capa], idioma } y, aparte, sus datos (los de tu partida y tu
// locke, que va apuntando la web: ver ./directo.js). Cada capa: { id, tipo, x, y, an, al,
// opacidad, oculta, ...lo suyo }; las de más abajo en la lista se pintan encima.
//
// Las imágenes de los Pokémon salen de las mismas direcciones que en el resto de la web (retratos
// de Mundo Misterioso, arte oficial o sprites de PokeAPI). Se piden con «crossOrigin» para que el
// lienzo se pueda descargar en PNG (GitHub las sirve con permiso para eso).

import { urlsRetrato, urlsArte, urlSpritePixel } from "../comun/imagenes.js";
import { coloresTipo, TIPOS_ES, TIPOS_EN, TIPOS_OTROS } from "../comun/tipos.js";
import { pintarParche, pintarMarco, pintarAdorno, CON_ADORNO } from "./temas.js";

// «Nv. 50» en cada idioma
const NIVEL = { es: "Nv.", en: "Lv.", fr: "N.", it: "Lv.", pt: "Nv." };

export const FUENTES = {
  baloo: '"Baloo 2", system-ui, sans-serif',
  nunito: '"Nunito", system-ui, sans-serif',
  pixel: '"Blrrpix", monospace',
  gruesa: '"Arial Black", "Arial Bold", sans-serif',
  normal: "Arial, Helvetica, sans-serif"
};

// ---------- Imágenes (con su respaldo y en caché) ----------

const imagenes = new Map(); // clave (las direcciones, juntas) -> { img, estado: "cargando" | "bien" | "mal" }
const avisar = new Set();   // pintores a los que avisar cuando llega una

function pedirImagen(urls) {
  const lista = urls.filter(Boolean);
  if (!lista.length) return null;
  const clave = lista.join("|");
  const ya = imagenes.get(clave);
  if (ya) return ya.estado === "bien" ? ya.img : null;
  const entrada = { img: null, estado: "cargando" };
  imagenes.set(clave, entrada);
  const probar = (i) => {
    if (i >= lista.length) {
      entrada.estado = "mal";
      return;
    }
    const img = new Image();
    // Las de la propia web (dataURL o relativas) no lo necesitan; las de fuera, sí, para el PNG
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
    const mirar = () => (!quedanImagenes() || Date.now() - empezo > maximo ? resolver() : setTimeout(mirar, 120));
    mirar();
  });
}

// Las fuentes de la web (las de css/base.css o las de overlay.html): hay que pedirlas antes de usarlas
let fuentesListas = null;
export function prepararFuentes() {
  if (!fuentesListas) {
    fuentesListas = document.fonts
      ? Promise.all(['700 20px "Baloo 2"', '800 20px "Nunito"', '400 20px "Blrrpix"'].map((f) => document.fonts.load(f).catch(() => null)))
      : Promise.resolve();
  }
  return fuentesListas;
}

// ---------- Las imágenes de un Pokémon según la capa ----------

const ESTILOS_PIXEL = new Set(["retrato", "sprite"]);

function urlsDe(p, estilo) {
  if (!p) return [];
  if (estilo === "arte") return urlsArte(p);
  if (estilo === "sprite") return [urlSpritePixel(p.idForma || p.id), urlSpritePixel(p.id)];
  return urlsRetrato(p);
}

// ---------- Ayudas de dibujo ----------

function rectangulo(ctx, x, y, w, h, r) {
  const radio = Math.max(0, Math.min(r || 0, w / 2, h / 2));
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x, y, w, h, radio);
  else ctx.rect(x, y, w, h);
}

// Un color «#rrggbb» con una opacidad aparte (0..1)
function conAlfa(color, alfa = 1) {
  const limpio = /^#[0-9a-f]{6}$/i.test(color || "") ? color : "#000000";
  const a = Math.round(Math.max(0, Math.min(1, alfa)) * 255).toString(16).padStart(2, "0");
  return `${limpio}${a}`;
}

function fondoDeCaja(ctx, x, y, w, h, c) {
  // Bordada (los temas): tela con reborde, canto y costura (./temas.js)
  if (c.bordado) {
    if (c.fondo && (c.fondoOpacidad ?? 1) > 0) pintarParche(ctx, x, y, w, h, c.radio, c.fondo, c.fondoOpacidad ?? 1);
    return;
  }
  if (c.fondo && (c.fondoOpacidad ?? 1) > 0) {
    rectangulo(ctx, x, y, w, h, c.radio);
    ctx.fillStyle = conAlfa(c.fondo, c.fondoOpacidad ?? 1);
    ctx.fill();
  }
  if (c.borde && c.grosorBorde > 0) {
    const g = c.grosorBorde;
    rectangulo(ctx, x + g / 2, y + g / 2, w - g, h - g, Math.max(0, (c.radio || 0) - g / 2));
    ctx.strokeStyle = c.borde;
    ctx.lineWidth = g;
    ctx.stroke();
  }
}

function fuenteDe(c, tamano) {
  return `${c.negrita === false ? 500 : 800} ${Math.max(6, tamano)}px ${FUENTES[c.fuente] || FUENTES.baloo}`;
}

// Texto en una caja: se encoge si no cabe a lo ancho, con contorno y sombra si se piden
function escribir(ctx, texto, x, y, w, h, c, tamano = c.tamano || 24, alinear = c.alinear || "center") {
  if (!texto) return;
  let t = tamano;
  ctx.font = fuenteDe(c, t);
  const ancho = ctx.measureText(texto).width;
  if (ancho > w && ancho > 0) {
    t = Math.max(6, Math.floor((t * w) / ancho));
    ctx.font = fuenteDe(c, t);
  }
  ctx.textAlign = alinear === "left" ? "left" : alinear === "right" ? "right" : "center";
  ctx.textBaseline = "middle";
  const tx = alinear === "left" ? x : alinear === "right" ? x + w : x + w / 2;
  // La línea base «middle» queda un poco alta con estas fuentes: se baja un pelo
  const ty = y + h / 2 + t * 0.06;
  ctx.save();
  if (c.sombra) {
    ctx.shadowColor = "rgba(0, 0, 0, 0.6)";
    ctx.shadowBlur = Math.max(2, t * 0.18);
    ctx.shadowOffsetY = Math.max(1, t * 0.06);
  }
  if (c.contorno && c.grosorContorno > 0) {
    ctx.lineJoin = "round";
    ctx.lineWidth = c.grosorContorno * (t / (c.tamano || t));
    ctx.strokeStyle = c.contorno;
    ctx.strokeText(texto, tx, ty);
    ctx.shadowColor = "transparent";
  }
  ctx.fillStyle = c.color || "#ffffff";
  ctx.fillText(texto, tx, ty);
  ctx.restore();
}

// Una imagen dentro de una caja, sin deformarla (salvo «estirar»)
function ponerImagen(ctx, img, x, y, w, h, { pixel = false, ajuste = "contener", filtro = "" } = {}) {
  if (!img || !img.naturalWidth) return;
  const iw = img.naturalWidth;
  const ih = img.naturalHeight;
  let dw = w;
  let dh = h;
  if (ajuste !== "estirar") {
    const escala = ajuste === "cubrir" ? Math.max(w / iw, h / ih) : Math.min(w / iw, h / ih);
    dw = iw * escala;
    dh = ih * escala;
  }
  ctx.save();
  ctx.imageSmoothingEnabled = !pixel;
  if (filtro) ctx.filter = filtro;
  if (ajuste === "cubrir") {
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
  }
  ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
  ctx.restore();
}

// ---------- Rejillas ----------

function celdas(capa, cuantas) {
  const columnas = Math.max(1, Math.min(cuantas, Math.round(capa.columnas) || cuantas));
  const filas = Math.max(1, Math.ceil(cuantas / columnas));
  const sep = Math.max(0, capa.separacion || 0);
  const w = (capa.an - sep * (columnas - 1)) / columnas;
  const h = (capa.al - sep * (filas - 1)) / filas;
  return Array.from({ length: cuantas }, (_, i) => ({
    x: capa.x + (i % columnas) * (w + sep),
    y: capa.y + Math.floor(i / columnas) * (h + sep),
    w,
    h
  }));
}

// ---------- Un Pokémon en su hueco ----------

function nombreDePokemon(p, capa) {
  if (!p) return "";
  if (capa.queNombre === "especie") return p.especie || p.nombre || "";
  return p.mote || p.especie || p.nombre || "";
}

function hueco(ctx, p, caja, capa, idioma, { muerto = false } = {}) {
  const { x, y, w, h } = caja;
  if (!p && !capa.vacios) return;
  ctx.save();
  if (!p) ctx.globalAlpha *= 0.45;
  fondoDeCaja(ctx, x, y, w, h, capa);
  ctx.restore();
  if (!p) return;

  const t = capa.tamano || 22;
  const filas = [];
  if (capa.nombre) filas.push({ que: "nombre", alto: t * 1.15 });
  if (capa.nivel && p.nivel) filas.push({ que: "nivel", alto: t * 0.95 });
  if (capa.tipos && (p.tipos || []).length) filas.push({ que: "tipos", alto: t * 1.05 });
  const relleno = Math.max(2, Math.min(w, h) * 0.06);
  const altoTexto = filas.reduce((suma, fila) => suma + fila.alto, 0);
  const altoImagen = Math.max(0, h - altoTexto - relleno * (filas.length ? 2.2 : 2));
  const img = pedirImagen(urlsDe(p, capa.imagen));
  const gris = muerto && capa.gris !== false;
  ponerImagen(ctx, img, x + relleno, y + relleno, w - relleno * 2, altoImagen, {
    pixel: ESTILOS_PIXEL.has(capa.imagen),
    filtro: gris ? "grayscale(1) brightness(0.7)" : ""
  });

  let cy = y + relleno + altoImagen + (filas.length ? relleno * 0.2 : 0);
  for (const fila of filas) {
    if (fila.que === "nombre") escribir(ctx, nombreDePokemon(p, capa), x + relleno, cy, w - relleno * 2, fila.alto, capa, t);
    else if (fila.que === "nivel") escribir(ctx, `${NIVEL[idioma] || "Lv."} ${p.nivel}`, x + relleno, cy, w - relleno * 2, fila.alto, capa, t * 0.78);
    else if (fila.que === "tipos") chipsDeTipos(ctx, p.tipos, x + relleno, cy, w - relleno * 2, fila.alto, idioma, capa);
    cy += fila.alto;
  }
}

function chipsDeTipos(ctx, tipos, x, y, w, h, idioma, capa) {
  const nombres = idioma === "es" ? TIPOS_ES : TIPOS_OTROS[idioma] || TIPOS_EN;
  const lista = (tipos || []).slice(0, 2);
  const sep = h * 0.25;
  const chipW = Math.min((w - sep * (lista.length - 1)) / lista.length, h * 4.2);
  let cx = x + (w - (chipW * lista.length + sep * (lista.length - 1))) / 2;
  for (const tipo of lista) {
    rectangulo(ctx, cx, y + h * 0.08, chipW, h * 0.84, h);
    ctx.fillStyle = coloresTipo[tipo] || "#888888";
    ctx.fill();
    escribir(ctx, nombres[tipo] || tipo, cx + h * 0.2, y + h * 0.08, chipW - h * 0.4, h * 0.84,
      { fuente: capa.fuente, negrita: true, color: "#ffffff", contorno: "#00000088", grosorContorno: Math.max(1, h * 0.12), tamano: h * 0.56 }, h * 0.56);
    cx += chipW + sep;
  }
}

// ---------- Lo que dice cada dato ----------

export const CAMPOS = ["vidas", "victorias", "muertos", "capturados", "caja", "medallas", "nivelMax", "puesto", "proximo", "locke", "juego", "entrenador"];

export function valorDeCampo(campo, datos) {
  const d = datos || {};
  const equipo = d.equipo || [];
  switch (campo) {
    case "vidas": return d.vidas ?? "–";
    case "victorias": return d.victorias ?? 0;
    case "muertos": return d.caidosTotal ?? (d.caidos || []).length;
    case "caja": return d.caja ?? 0;
    case "capturados": return equipo.length + (d.caja || 0) + (d.caidosTotal ?? (d.caidos || []).length);
    case "medallas": {
      const lista = d.medallas || [];
      return `${lista.filter((m) => m.tiene).length}/${lista.length}`;
    }
    case "nivelMax": return equipo.reduce((max, p) => Math.max(max, p.nivel || 0), 0) || "–";
    case "puesto": return d.puesto ? `${d.puesto}.º` : "–";
    case "proximo": return d.proximo || "";
    case "locke": return d.locke || "";
    case "juego": return d.juego || "";
    case "entrenador": return d.entrenador || "";
    default: return "";
  }
}

// ---------- Cada tipo de capa ----------

const PINTAR = {
  forma(ctx, capa) {
    fondoDeCaja(ctx, capa.x, capa.y, capa.an, capa.al, capa);
  },

  // El marco de la pantalla del juego o de la cámara: el hueco, transparente (en OBS va debajo); al
  // editar, con un dibujo de lo que va ahí
  pantalla(ctx, capa, datos, idioma, opciones) {
    pintarMarco(ctx, capa.x, capa.y, capa.an, capa.al, {
      radio: capa.radio, grosor: capa.grosor, color: capa.colorMarco, bordado: capa.bordado !== false, muestra: opciones.muestras, que: capa.tipo
    });
  },

  camara(ctx, capa, datos, idioma, opciones) {
    PINTAR.pantalla(ctx, capa, datos, idioma, opciones);
  },

  texto(ctx, capa) {
    fondoDeCaja(ctx, capa.x, capa.y, capa.an, capa.al, capa);
    const margen = capa.fondo && (capa.fondoOpacidad ?? 1) > 0 ? Math.min(capa.an, capa.al) * 0.12 : 0;
    escribir(ctx, capa.texto || "", capa.x + margen, capa.y, capa.an - margen * 2, capa.al, capa);
  },

  dato(ctx, capa, datos) {
    fondoDeCaja(ctx, capa.x, capa.y, capa.an, capa.al, capa);
    const margen = capa.fondo && (capa.fondoOpacidad ?? 1) > 0 ? Math.min(capa.an, capa.al) * 0.12 : 0;
    const valor = valorDeCampo(capa.campo, datos);
    escribir(ctx, `${capa.antes || ""}${valor}${capa.despues || ""}`, capa.x + margen, capa.y, capa.an - margen * 2, capa.al, capa);
  },

  imagen(ctx, capa) {
    if (!capa.src) return;
    const img = pedirImagen([capa.src]);
    if (!img) return;
    ctx.save();
    if (capa.radio) {
      rectangulo(ctx, capa.x, capa.y, capa.an, capa.al, capa.radio);
      ctx.clip();
    }
    ponerImagen(ctx, img, capa.x, capa.y, capa.an, capa.al, { ajuste: capa.ajuste || "contener", pixel: capa.pixel });
    ctx.restore();
  },

  equipo(ctx, capa, datos, idioma) {
    const equipo = (datos && datos.equipo) || [];
    celdas(capa, 6).forEach((caja, i) => hueco(ctx, equipo[i] || null, caja, capa, idioma));
  },

  pokemon(ctx, capa, datos, idioma) {
    const equipo = (datos && datos.equipo) || [];
    hueco(ctx, equipo[capa.posicion || 0] || null, { x: capa.x, y: capa.y, w: capa.an, h: capa.al }, capa, idioma);
  },

  caidos(ctx, capa, datos, idioma) {
    const maximo = Math.max(1, Math.min(30, Math.round(capa.maximo) || 6));
    // Los últimos en caer, el más reciente primero
    const lista = ((datos && datos.caidos) || []).slice(-maximo).reverse();
    celdas(capa, maximo).forEach((caja, i) => hueco(ctx, lista[i] || null, caja, capa, idioma, { muerto: true }));
  },

  medallas(ctx, capa, datos) {
    const lista = (datos && datos.medallas) || [];
    if (!lista.length) return;
    celdas(capa, lista.length).forEach((caja, i) => {
      const medalla = lista[i];
      if (!medalla.tiene && capa.apagadas === "ocultas") return;
      fondoDeCaja(ctx, caja.x, caja.y, caja.w, caja.h, capa);
      const img = pedirImagen([medalla.imagen]);
      const margen = Math.min(caja.w, caja.h) * 0.12;
      ctx.save();
      if (!medalla.tiene) ctx.globalAlpha *= capa.apagadas === "gris" ? 0.55 : 0.22;
      ponerImagen(ctx, img, caja.x + margen, caja.y + margen, caja.w - margen * 2, caja.h - margen * 2, {
        pixel: true,
        filtro: !medalla.tiene && capa.apagadas === "gris" ? "grayscale(1)" : ""
      });
      ctx.restore();
    });
  },

  // El marcador del locke: una fila por jugador
  jugadores(ctx, capa, datos) {
    const lista = (datos && datos.jugadores) || [];
    if (!lista.length) return;
    const cajas = celdas({ ...capa, columnas: 1 }, lista.length);
    lista.forEach((jugador, i) => {
      const caja = cajas[i];
      fondoDeCaja(ctx, caja.x, caja.y, caja.w, caja.h, capa);
      const margen = caja.h * 0.25;
      const t = Math.min(capa.tamano || 24, caja.h * 0.6);
      const cifras = [
        capa.verVidas !== false ? `♥ ${jugador.vidas}` : "",
        capa.verVictorias !== false ? `★ ${jugador.victorias}` : "",
        capa.verMuertos ? `✝ ${jugador.muertos}` : ""
      ].filter(Boolean).join("   ");
      const anchoCifras = cifras ? caja.w * 0.45 : 0;
      escribir(ctx, jugador.nombre, caja.x + margen, caja.y, caja.w - margen * 2 - anchoCifras, caja.h, capa, t, "left");
      if (cifras) escribir(ctx, cifras, caja.x + caja.w - margen - anchoCifras, caja.y, anchoCifras, caja.h, capa, t, "right");
    });
  }
};

export const TIPOS_DE_CAPA = Object.keys(PINTAR);

// ---------- El overlay entero ----------

// Pinta el overlay en el lienzo (que ya mide ancho × alto). opciones.muestras: al editar (y en las
// miniaturas), con un dibujo en los huecos de la pantalla y la cámara; en OBS y en el PNG, transparentes.
export function pintarOverlay(ctx, overlay, datos, opciones = {}) {
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.scale(ctx.canvas.width / (overlay.ancho || 1920), ctx.canvas.height / (overlay.alto || 1080));
  for (const capa of overlay.capas || []) {
    const pintar = PINTAR[capa.tipo];
    if (!pintar || capa.oculta) continue;
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, capa.opacidad ?? 1));
    try {
      pintar(ctx, capa, datos, overlay.idioma || "es", opciones);
    } catch (error) {
      console.error("No se ha podido pintar una capa", capa.tipo, error);
    }
    ctx.restore();
  }
  // Los adornos de los temas, encima de todo (pisan el borde, como en los marcos de foto)
  for (const capa of overlay.capas || []) {
    if (capa.oculta || !capa.adorno || !CON_ADORNO.has(capa.tipo)) continue;
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, capa.opacidad ?? 1));
    try {
      pintarAdorno(ctx, capa.adorno, capa.x, capa.y, capa.an, capa.al);
    } catch (error) {
      console.error("No se ha podido pintar un adorno", capa.adorno, error);
    }
    ctx.restore();
  }
  ctx.restore();
}

// Un pintor atado a un lienzo: repinta solo cuando llega una imagen que faltaba
export function crearPintor(canvas, opciones = {}) {
  const ctx = canvas.getContext("2d");
  let ultimo = null;
  let pedido = false;
  const repintar = () => {
    if (pedido || !ultimo) return;
    pedido = true;
    requestAnimationFrame(() => {
      pedido = false;
      if (ultimo) pintarOverlay(ctx, ultimo.overlay, ultimo.datos, opciones);
    });
  };
  avisar.add(repintar);
  return {
    pintar(overlay, datos) {
      ultimo = { overlay, datos };
      pintarOverlay(ctx, overlay, datos, opciones);
    },
    soltar() {
      avisar.delete(repintar);
      ultimo = null;
    }
  };
}

// El overlay en PNG, a su tamaño real
export async function overlayEnPNG(overlay, datos) {
  await prepararFuentes();
  const canvas = document.createElement("canvas");
  canvas.width = overlay.ancho || 1920;
  canvas.height = overlay.alto || 1080;
  const ctx = canvas.getContext("2d");
  pintarOverlay(ctx, overlay, datos); // pide las imágenes
  await esperarImagenes();
  pintarOverlay(ctx, overlay, datos);
  return new Promise((resolver, rechazar) => {
    try {
      canvas.toBlob((blob) => (blob ? resolver(blob) : rechazar(new Error("sin PNG"))), "image/png");
    } catch (error) {
      rechazar(error);
    }
  });
}
