// ---------- Overlays: escribir ----------
//
// Un texto dentro de una caja, con lo que se toca en el editor:
//
//   fuente, fuentePropia, negrita, cursiva, mayusculas, tamano, espaciado (entre letras), interlineado
//   color y color2 (si lo lleva, degradado de arriba abajo). Transparente: letra hueca, solo el contorno
//   contorno y grosorContorno; contorno2 y grosorContorno2: otro por fuera
//   relieve y relieveColor: la letra con canto, como si tuviera fondo; sombra: difuminada
//   curva: de -100 a 100, en arco
//   acabadoLetra: «bordado», con el hilo en diagonal y, si el contorno da para ello, la costura por él
//
// Si no cabe a lo ancho, se encoge. Los saltos de línea valen; con «parrafo», además, se parte solo.

import { fuenteCSS } from "./fuentes.js";
import { sombrear, haciaColor, esNada } from "./colores.js";
import { costuraPara } from "./acabados.js";

// El hilo de una letra bordada: rayitas en diagonal, más marcadas que las de una caja (son piezas pequeñas)
const hilos = new WeakMap();
function hiloDe(ctx, t) {
  let patron = hilos.get(ctx);
  if (!patron) {
    const tesela = document.createElement("canvas");
    tesela.width = tesela.height = 8;
    const g = tesela.getContext("2d");
    g.lineWidth = 2;
    for (const [color, desde] of [["rgba(255, 255, 255, 0.3)", 0], ["rgba(0, 0, 0, 0.2)", 4]]) {
      g.strokeStyle = color;
      for (const d of [-8, 0, 8]) {
        g.beginPath();
        g.moveTo(d + desde, 8);
        g.lineTo(d + desde + 8, 0);
        g.stroke();
      }
    }
    patron = ctx.createPattern(tesela, "repeat");
    hilos.set(ctx, patron);
  }
  patron.setTransform(new DOMMatrix().scale(Math.max(0.45, t / 75)));
  return patron;
}

export function prepararLetra(ctx, c, tamano) {
  ctx.font = fuenteCSS(c, tamano);
  if ("letterSpacing" in ctx) ctx.letterSpacing = `${((c.espaciado || 0) * tamano) / 100}px`;
}

export function medirTexto(ctx, texto, c, tamano) {
  ctx.save();
  prepararLetra(ctx, c, tamano);
  const ancho = ctx.measureText(c.mayusculas ? String(texto).toUpperCase() : String(texto)).width;
  ctx.restore();
  return ancho;
}

// Lo que ocupa de verdad un texto de una línea, sin el aire de su letra: { w, h } y cuánto se aparta su centro de donde
// lo pone ./escribir centrado (que va por el avance y por lo que miden las mayúsculas): { dx, dy }
export function tintaDe(ctx, texto, c, tamano) {
  ctx.save();
  prepararLetra(ctx, c, tamano);
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  const m = ctx.measureText(texto);
  const alta = ctx.measureText("H").actualBoundingBoxAscent || tamano * 0.7;
  ctx.restore();
  const [izquierda, derecha] = [m.actualBoundingBoxLeft, m.actualBoundingBoxRight];
  const [arriba, abajo] = [m.actualBoundingBoxAscent, m.actualBoundingBoxDescent];
  return { w: izquierda + derecha, h: arriba + abajo, dx: (derecha - izquierda) / 2, dy: alta / 2 - (arriba - abajo) / 2 };
}

function enLineas(ctx, texto, ancho, partir) {
  const lineas = texto.split("\n");
  if (!partir) return lineas;
  const salida = [];
  for (const linea of lineas) {
    let actual = "";
    for (const palabra of linea.split(" ")) {
      const prueba = actual ? `${actual} ${palabra}` : palabra;
      if (actual && ctx.measureText(prueba).width > ancho) {
        salida.push(actual);
        actual = palabra;
      } else actual = prueba;
    }
    salida.push(actual);
  }
  return salida;
}

// Todas las pasadas de un texto (de detrás adelante): dibujar(que) con «stroke» o «fill»
function pasadas(ctx, c, t, relacion, alto, cy, dibujar) {
  const g1 = c.contorno ? (c.grosorContorno || 0) * relacion : 0;
  const g2 = c.contorno2 ? (c.grosorContorno2 || 0) * relacion : 0;
  const relieve = (c.relieve || 0) * relacion;
  const bordado = c.acabadoLetra === "bordado" && !esNada(c.color);
  ctx.lineJoin = "round";
  ctx.miterLimit = 2;
  const conSombra = () => {
    if (!c.sombra) return;
    sombrear(ctx, "rgba(0, 0, 0, 0.6)", Math.max(2, t * 0.18), 0, Math.max(1, t * 0.06));
  };
  const sinSombra = () => (ctx.shadowColor = "transparent");
  conSombra();
  if (relieve > 0) {
    ctx.save();
    ctx.fillStyle = c.relieveColor || c.contorno || "#000000";
    ctx.strokeStyle = ctx.fillStyle;
    const pasos = Math.max(1, Math.round(relieve));
    for (let i = pasos; i >= 1; i--) {
      ctx.save();
      ctx.translate(0, (relieve * i) / pasos);
      if (g1 + g2 > 0) {
        ctx.lineWidth = (g1 + g2 * 2);
        dibujar("stroke");
      }
      dibujar("fill");
      ctx.restore();
      sinSombra();
    }
    ctx.restore();
    sinSombra();
  }
  if (g2 > 0) {
    ctx.lineWidth = g1 + g2 * 2;
    ctx.strokeStyle = c.contorno2;
    dibujar("stroke");
    sinSombra();
  }
  if (g1 > 0) {
    ctx.lineWidth = g1;
    ctx.strokeStyle = c.contorno;
    dibujar("stroke");
    sinSombra();
    // Las puntadas, por el medio del contorno: una raya ancha a trozos y, encima, el contorno otra vez, más fino
    // (así no se cuelan por dentro, donde se pisan los trazos de una misma letra)
    if (bordado && g1 > 4 && !esNada(c.contorno)) {
      ctx.save();
      ctx.lineCap = "butt";
      ctx.setLineDash([g1 * 0.75, g1 * 0.5]);
      ctx.lineWidth = g1 * 0.66;
      ctx.strokeStyle = costuraPara(c.contorno);
      dibujar("stroke");
      ctx.setLineDash([]);
      ctx.lineWidth = g1 * 0.36;
      ctx.strokeStyle = c.contorno;
      dibujar("stroke");
      ctx.restore();
    }
  }
  if (c.color2) {
    const tono = ctx.createLinearGradient(0, cy - alto / 2, 0, cy + alto / 2);
    const color = c.color || "#ffffff";
    tono.addColorStop(0.08, haciaColor(color, c.color2));
    tono.addColorStop(0.92, haciaColor(c.color2, color));
    ctx.fillStyle = tono;
  } else ctx.fillStyle = c.color || "#ffffff";
  dibujar("fill");
  if (bordado) {
    sinSombra();
    ctx.fillStyle = hiloDe(ctx, t);
    dibujar("fill");
  }
}

// En arco: el tamaño con el que cabe y por dónde va
function medirArco(ctx, texto, x, y, w, h, c, tamano) {
  const angulo = (Math.max(-100, Math.min(100, c.curva)) / 100) * Math.PI * 1.1;
  const letras = [...texto];
  let t = tamano;
  let anchos;
  let total;
  let radio;
  let flecha;
  for (let vuelta = 0; vuelta < 3; vuelta++) {
    prepararLetra(ctx, c, t);
    anchos = letras.map((letra) => ctx.measureText(letra).width);
    total = anchos.reduce((suma, ancho) => suma + ancho, 0) || 1;
    radio = total / Math.abs(angulo);
    const mitad = Math.min(Math.PI, Math.abs(angulo)) / 2;
    const cuerda = 2 * (radio + t / 2) * Math.sin(mitad);
    flecha = radio * (1 - Math.cos(Math.abs(angulo) / 2));
    const cabe = Math.min(1, w / cuerda, h / (flecha + t));
    if (cabe >= 0.995) break;
    t *= cabe;
  }
  const signo = Math.sign(angulo);
  const cx = x + w / 2;
  const cy = y + h / 2 + (signo * (radio - flecha / 2));
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  let a = -Math.abs(angulo) / 2;
  return {
    t,
    sitios: letras.map((letra, i) => {
      const medio = a + anchos[i] / 2 / radio;
      a += anchos[i] / radio;
      return { letra, ancho: anchos[i], x: cx + Math.sin(medio) * radio, y: cy - signo * Math.cos(medio) * radio, giro: signo * medio };
    })
  };
}

// Cada letra en su sitio y girada
function enArco(ctx, texto, x, y, w, h, c, tamano) {
  const { t, sitios } = medirArco(ctx, texto, x, y, w, h, c, tamano);
  pasadas(ctx, c, t, t / tamano, t, 0, (que) => {
    for (const { letra, x: lx, y: ly, giro } of sitios) {
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(giro);
      if (que === "stroke") ctx.strokeText(letra, 0, t * 0.05);
      else ctx.fillText(letra, 0, t * 0.05);
      ctx.restore();
    }
  });
}

const enCurva = (c) => Boolean(c.curva) && Math.abs(c.curva) >= 3;

// Cómo queda un texto recto en su caja: el tamaño con el que cabe, sus líneas y dónde se apoya cada una
function componer(ctx, texto, x, y, w, h, c, tamano, alinear) {
  if (c.direccion === "vertical") texto = [...texto.replace(/\n/g, " ")].join("\n");
  let t = tamano;
  const interlinea = (c.interlineado || 100) / 100 * (c.direccion === "vertical" ? 0.95 : 1.08);
  prepararLetra(ctx, c, t);
  // El contorno también ocupa
  const aire = c.contorno ? (c.grosorContorno || 0) * 0.5 : 0;
  const libre = Math.max(4, w - aire * 2);
  let lineas = enLineas(ctx, texto, libre, c.parrafo);
  let ancho = Math.max(...lineas.map((linea) => ctx.measureText(linea).width));
  for (let vuelta = 0; vuelta < 6; vuelta++) {
    const cabe = Math.min(1, libre / Math.max(1, ancho), lineas.length > 1 ? h / (lineas.length * t * interlinea) : 1);
    if (cabe >= 0.995) break;
    t = Math.max(4, t * (c.parrafo ? Math.max(cabe, 0.9) : cabe));
    prepararLetra(ctx, c, t);
    lineas = enLineas(ctx, texto, libre, c.parrafo);
    ancho = Math.max(...lineas.map((linea) => ctx.measureText(linea).width));
  }
  ctx.textAlign = alinear === "left" ? "left" : alinear === "right" ? "right" : "center";
  ctx.textBaseline = "alphabetic";
  const tx = alinear === "left" ? x + aire : alinear === "right" ? x + w - aire : x + w / 2;
  // Centrado de verdad: por lo que miden las mayúsculas de esa letra, no por su caja (cada una trae la suya)
  const m = ctx.measureText("H");
  const alta = m.actualBoundingBoxAscent || t * 0.7;
  const paso = t * interlinea;
  const base = y + h / 2 - ((lineas.length - 1) * paso) / 2 + alta / 2;
  return { t, lineas, tx, base, paso, alta, aire };
}

// Un texto en trozos, para separarlo: sus líneas; si es una sola, sus palabras; y si es una, sus letras.
//   crudo        como se ha escrito, con sus {datos} (que no se parten)
//   ver(crudo)   con los datos ya puestos
// Cada uno: { texto, x, y, w, h, giro (en grados) y lo que cambia de su letra }
export function trozosDeTexto(ctx, crudo, ver, x, y, w, h, c, tamano = c.tamano || 24, alinear = c.alinear || "center") {
  const poner = (texto) => (c.mayusculas ? ver(texto).toUpperCase() : ver(texto));
  const entero = poner(crudo);
  if (!entero.trim()) return [];
  const conDatos = /\{\w+\}/.test(crudo);
  const trozo = (texto, cx, cy, ancho, t, giro = 0) => {
    const enProporcion = (prop) => Math.round((c[prop] || 0) * (t / tamano) * 10) / 10;
    const letra = { grosorContorno: enProporcion("grosorContorno"), grosorContorno2: enProporcion("grosorContorno2"), relieve: enProporcion("relieve") };
    const an = ancho + letra.grosorContorno + t * 0.16;
    return { texto, x: cx - an / 2, y: cy - t * 0.65, w: an, h: t * 1.3, giro, tamano: Math.round(t * 10) / 10, ...letra, curva: 0, direccion: "", parrafo: false, alinear: "center" };
  };
  ctx.save();
  try {
    if (enCurva(c)) {
      if (conDatos) return [];
      const { t, sitios } = medirArco(ctx, entero.replace(/\n/g, " "), x, y, w, h, c, tamano);
      const m = ctx.measureText("H");
      const baja = t * 0.05 + (m.actualBoundingBoxDescent - m.actualBoundingBoxAscent) / 2;
      return sitios.filter(({ letra }) => letra.trim()).map(({ letra, ancho, x: lx, y: ly, giro }) => trozo(letra, lx - Math.sin(giro) * baja, ly + Math.cos(giro) * baja, ancho, t, (giro * 180) / Math.PI));
    }
    const { t, lineas, tx, base, paso, alta } = componer(ctx, entero, x, y, w, h, c, tamano, alinear);
    const mide = (texto) => ctx.measureText(texto).width;
    if (lineas.length > 1) {
      // (partidas solas, o una letra por línea: las que han salido)
      const suyas = c.parrafo || c.direccion === "vertical" ? (conDatos ? [] : lineas) : crudo.split("\n");
      if (suyas.length !== lineas.length) return [];
      return suyas.map((texto, i) => ({ ...trozo(texto, x + w / 2, base + i * paso - alta / 2, 0, t), x, w, alinear })).filter(({ texto }) => texto.trim());
    }
    const palabras = crudo.split(" ");
    const enPalabras = palabras.filter((palabra) => palabra.trim()).length > 1;
    if (!enPalabras && conDatos) return [];
    const partes = enPalabras ? palabras : [...crudo];
    const inicio = alinear === "left" ? tx : alinear === "right" ? tx - mide(entero) : tx - mide(entero) / 2;
    return partes.map((parte, i) => {
      const antes = partes.slice(0, i).map((otra) => poner(otra) + (enPalabras ? " " : "")).join("");
      const ancho = mide(poner(parte));
      return trozo(parte, inicio + mide(antes) + ancho / 2, base - alta / 2, ancho, t);
    }).filter(({ texto }) => texto.trim());
  } finally {
    ctx.restore();
  }
}

export function escribir(ctx, dato, x, y, w, h, c, tamano = c.tamano || 24, alinear = c.alinear || "center") {
  let texto = String(dato ?? "");
  if (!texto.trim() || w <= 2 || h <= 2) return;
  if (c.mayusculas) texto = texto.toUpperCase();
  ctx.save();
  if (enCurva(c)) {
    enArco(ctx, texto.replace(/\n/g, " "), x, y, w, h, c, tamano);
    ctx.restore();
    return;
  }
  const { t, lineas, tx, base, paso, alta } = componer(ctx, texto, x, y, w, h, c, tamano, alinear);
  const alto = (lineas.length - 1) * paso + alta;
  pasadas(ctx, c, t, t / tamano, alto * 1.1, y + h / 2, (que) => {
    lineas.forEach((linea, i) => {
      if (que === "stroke") ctx.strokeText(linea, tx, base + i * paso);
      else ctx.fillText(linea, tx, base + i * paso);
    });
  });
  ctx.restore();
}
