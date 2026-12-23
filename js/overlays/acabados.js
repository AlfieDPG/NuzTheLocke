// ---------- Overlays: rellenos, acabados y marcos ----------
//
// Una caja (la de un Pokémon, un panel, un rótulo...) se pinta en dos veces, para que lo de dentro quede
// por debajo del borde:
//
//   pintarCaja(ctx, x, y, w, h, c)     el relleno (color, degradado, tipo, imagen...) y su textura
//   rematarCaja(ctx, x, y, w, h, c)    el borde, según el acabado
//
// c lleva lo que se toca en el editor:
//   silueta, radio               la forma (./formas.js)
//   relleno                      color | suave | degradado | radial | pokeball | imagen | ninguno
//                                y, del color de sus tipos: tipoLiso | tipo (con luz) | tiposTono | tipos
//   fondo, fondo2, angulo, fondoOpacidad
//   textura, texturaColor, texturaOpacidad, texturaEscala
//   acabado                      liso | bordado | comic | doble | neon | pixel | relieve | metal | cristal | papel | pegatina
//   borde, grosorBorde
//
// Cualquiera de sus colores puede ser transparente (NADA, en ./colores.js): el relleno sin borde, el borde
// sin relleno, o un degradado que se desvanece.
//
// Los overlays de antes no llevan «acabado» ni «relleno»: su «bordado» y su «degradado» valen igual.

import { trazar } from "./formas.js";
import { pintarTextura } from "./texturas.js";
import { mezclar, oscuro, claro, conAlfa, esClaro, esNada, sombrear } from "./colores.js";

export const ACABADOS = {
  liso: "Liso", bordado: "Bordado", comic: "Cómic", doble: "Doble línea", neon: "Neón", pixel: "Píxel",
  relieve: "Relieve", metal: "Metal", cristal: "Cristal", papel: "Papel", pegatina: "Pegatina"
};
export const RELLENOS = {
  color: "Color", degradado: "Degradado", radial: "Degradado redondo", suave: "Con luz", imagen: "Imagen", ninguno: "Sin relleno"
};
export const RELLENOS_POKEMON = {
  tipoLiso: "Color de su tipo", tipo: "Su tipo, con luz", tiposTono: "Degradado de sus tipos", tipos: "Sus dos tipos", ...RELLENOS, pokeball: "Poké Ball"
};
// Los del color de sus tipos, y el que se les parece con un color elegido a mano
export const DE_SU_TIPO = { tipoLiso: "color", tipo: "suave", tiposTono: "degradado", tipos: "suave" };

export const acabadoDe = (c) => (ACABADOS[c.acabado] ? c.acabado : c.bordado ? "bordado" : "liso");
export const rellenoDe = (c) => c.relleno || (c.degradado ? "suave" : "color");

// Un degradado con una de sus puntas transparente
const conDosColores = (c) => ["degradado", "radial"].includes(rellenoDe(c));
const seDesvanece = (c) => conDosColores(c) && Boolean(c.fondo2) && esNada(c.fondo) !== esNada(c.fondo2);

export function seVeElRelleno(c) {
  const relleno = rellenoDe(c);
  if (relleno === "ninguno" || (c.fondoOpacidad ?? 1) <= 0) return false;
  if (relleno === "imagen") return true;
  if (DE_SU_TIPO[relleno]) return !esNada(c.fondo);
  return Boolean(c.fondo) && (!esNada(c.fondo) || relleno === "pokeball" || seDesvanece(c));
}

// El borde, aunque no haya relleno. (Con la opacidad a cero se va la caja entera, como siempre: solo queda
// el borde liso que se haya puesto)
export function seVeElBorde(c) {
  const acabado = acabadoDe(c);
  if (esNada(c.borde)) return false;
  if (acabado === "liso") return Boolean(c.borde) && c.grosorBorde > 0;
  if (acabado === "bordado" || acabado === "papel" || seVeElRelleno(c)) return seVeElRelleno(c);
  if ((c.fondoOpacidad ?? 1) <= 0) return false;
  return acabado !== "relieve" || (Boolean(c.borde) && c.grosorBorde > 0);
}

// ---------- Bordado (el de toda la web) ----------

// El satén: rayitas en diagonal, muy suaves
const patrones = new WeakMap();
export function saten(ctx) {
  let patron = patrones.get(ctx);
  if (!patron && typeof document !== "undefined") {
    const tesela = document.createElement("canvas");
    tesela.width = 8;
    tesela.height = 8;
    const g = tesela.getContext("2d");
    g.lineWidth = 2;
    for (const [color, desde] of [["rgba(255, 255, 255, 0.08)", 0], ["rgba(0, 0, 0, 0.07)", 4]]) {
      g.strokeStyle = color;
      for (const d of [-8, 0, 8]) {
        g.beginPath();
        g.moveTo(d + desde, 8);
        g.lineTo(d + desde + 8, 0);
        g.stroke();
      }
    }
    patron = ctx.createPattern(tesela, "repeat");
    patrones.set(ctx, patron);
  }
  return patron;
}

export function coser(ctx, hilo, color) {
  ctx.setLineDash([hilo * 4, hilo * 3]);
  ctx.lineCap = "round";
  ctx.lineWidth = hilo;
  ctx.strokeStyle = color;
  ctx.stroke();
  ctx.setLineDash([]);
}

// La costura: clara en las telas oscuras y oscura en las claras (si no, no se ve)
export const costuraPara = (color) => (esClaro(color) ? "rgba(35, 60, 80, 0.5)" : "rgba(255, 255, 255, 0.5)");

// Medidas de una pieza bordada según su tamaño (las pequeñas, con todo más fino)
export function medidas(w, h) {
  const m = Math.min(w, h);
  return {
    borde: Math.max(1.5, Math.min(5, m * 0.05)),
    hueco: Math.max(3, Math.min(11, m * 0.09)),
    hilo: Math.max(1, Math.min(2.5, m * 0.025))
  };
}

// Lo que mide el borde de una caja, y desde dónde puede empezar lo de dentro sin pisarlo
export function grosorDe(c, w, h) {
  const acabado = acabadoDe(c);
  const g = Math.max(0, c.grosorBorde || 0);
  if (acabado === "bordado") return medidas(w, h).borde;
  if (esNada(c.borde)) return 0;
  if (acabado === "comic") return g || Math.max(3, Math.min(8, Math.min(w, h) * 0.04));
  if (acabado === "doble") return g || 3;
  if (acabado === "neon") return g || 3;
  if (acabado === "pixel") return g || 5;
  if (acabado === "metal") return g || Math.max(4, Math.min(9, Math.min(w, h) * 0.045));
  if (acabado === "pegatina") return g || 6;
  if (acabado === "cristal") return g || 2;
  if (acabado === "papel") return 0;
  return g;
}

export function margenDe(c, w, h) {
  const acabado = acabadoDe(c);
  if (!seVeElRelleno(c) && !seVeElBorde(c) && !(acabado === "liso" && c.grosorBorde)) return 0;
  if (acabado === "bordado") return medidas(w, h).hueco * 1.7;
  if (acabado === "doble" && !esNada(c.borde)) return grosorDe(c, w, h) * 3 + 2;
  if (acabado === "papel") return Math.min(w, h) * 0.05;
  return grosorDe(c, w, h) + Math.min(6, Math.min(w, h) * 0.04);
}

// ---------- El relleno ----------

function degradado(ctx, x, y, w, h, angulo, color, color2, alfa, alfa2 = alfa) {
  const a = ((angulo ?? 90) * Math.PI) / 180;
  const largo = (Math.abs(Math.cos(a)) * w + Math.abs(Math.sin(a)) * h) / 2;
  const cx = x + w / 2;
  const cy = y + h / 2;
  const tono = ctx.createLinearGradient(cx - Math.cos(a) * largo, cy - Math.sin(a) * largo, cx + Math.cos(a) * largo, cy + Math.sin(a) * largo);
  tono.addColorStop(0, conAlfa(color, alfa));
  tono.addColorStop(1, conAlfa(color2, alfa2));
  return tono;
}

// Una imagen que llena la caja (la que ponga la persona de fondo)
function cubrirCon(ctx, img, x, y, w, h, c) {
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  if (!iw || !ih) return;
  const escala = Math.max(w / iw, h / ih) * Math.max(0.1, c.fondoZoom || 1);
  const dw = iw * escala;
  const dh = ih * escala;
  ctx.drawImage(img, x + (w - dw) / 2 + ((c.fondoX || 0) / 100) * w, y + (h - dh) / 2 + ((c.fondoY || 0) / 100) * h, dw, dh);
}

// El color que manda en una caja (para la costura, los bordes automáticos...)
export function colorDeCaja(c, extra = {}) {
  const relleno = rellenoDe(c);
  if (DE_SU_TIPO[relleno] && extra.tipos && extra.tipos[0]) return extra.tipos[0];
  return c.fondo || "#504945";
}

// Un degradado que se desvanece: todo opaco, con su textura y su acabado, y luego se borra poco a poco
function desvanecer(ctx, x, y, w, h, c) {
  const [desde, hasta] = esNada(c.fondo) ? [0, 1] : [1, 0];
  const negro = (alfa) => `rgba(0, 0, 0, ${alfa})`;
  let tono;
  if (rellenoDe(c) === "radial") {
    tono = ctx.createRadialGradient(x + w / 2, y + h * 0.45, 0, x + w / 2, y + h * 0.45, Math.hypot(w, h) / 2);
    tono.addColorStop(0, negro(desde));
    tono.addColorStop(1, negro(hasta));
  } else tono = degradado(ctx, x, y, w, h, c.angulo ?? 90, "#000000", "#000000", desde, hasta);
  ctx.globalCompositeOperation = "destination-in";
  ctx.fillStyle = tono;
  ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
}

// Con la silueta ya puesta en ctx (clip), rellena la caja entera
function rellenar(ctx, x, y, w, h, c, extra) {
  const alfa = c.fondoOpacidad ?? 1;
  const relleno = rellenoDe(c);
  const color = colorDeCaja(c, extra);
  const segundo = c.fondo2 || oscuro(color, 0.45);
  if (relleno === "ninguno") return;
  if (relleno === "degradado") ctx.fillStyle = degradado(ctx, x, y, w, h, c.angulo ?? 90, color, segundo, alfa);
  else if (relleno === "suave") ctx.fillStyle = degradado(ctx, x, y, w, h, 90, claro(color, 0.3), oscuro(color, 0.32), alfa);
  else if (relleno === "tipo") ctx.fillStyle = degradado(ctx, x, y, w, h, 90, claro(color, 0.22), oscuro(color, 0.4), alfa);
  else if (relleno === "tiposTono") ctx.fillStyle = degradado(ctx, x, y, w, h, c.angulo ?? 90, color, (extra.tipos && extra.tipos[1]) || oscuro(color, 0.45), alfa);
  else if (relleno === "radial") {
    const r = Math.hypot(w, h) / 2;
    const tono = ctx.createRadialGradient(x + w / 2, y + h * 0.45, 0, x + w / 2, y + h * 0.45, r);
    tono.addColorStop(0, conAlfa(color, alfa));
    tono.addColorStop(1, conAlfa(segundo, alfa));
    ctx.fillStyle = tono;
  } else ctx.fillStyle = conAlfa(color, alfa);
  ctx.fillRect(x - 1, y - 1, w + 2, h + 2);

  if (relleno === "tipos" && extra.tipos && extra.tipos[1]) {
    ctx.beginPath();
    ctx.moveTo(x + w * 0.72, y - 1);
    ctx.lineTo(x + w + 1, y - 1);
    ctx.lineTo(x + w + 1, y + h + 1);
    ctx.lineTo(x + w * 0.28, y + h + 1);
    ctx.closePath();
    ctx.fillStyle = conAlfa(extra.tipos[1], alfa);
    ctx.fill();
  }
  if (relleno === "pokeball") {
    const raya = Math.max(3, h * 0.07);
    const r = Math.min(w, h) * 0.15;
    ctx.fillStyle = conAlfa(c.fondo2 || "#f4f1ec", alfa);
    ctx.fillRect(x - 1, y + h / 2, w + 2, h / 2 + 1);
    ctx.fillStyle = conAlfa("#201c1b", alfa);
    ctx.fillRect(x - 1, y + h / 2 - raya / 2, w + 2, raya);
    for (const [radio, tono] of [[r, "#201c1b"], [r * 0.66, "#f4f1ec"]]) {
      ctx.beginPath();
      ctx.arc(x + w / 2, y + h / 2, radio, 0, Math.PI * 2);
      ctx.fillStyle = conAlfa(tono, alfa);
      ctx.fill();
    }
  }
  if (relleno === "imagen" && extra.imagen) {
    ctx.save();
    ctx.globalAlpha *= alfa;
    ctx.imageSmoothingQuality = "high";
    cubrirCon(ctx, extra.imagen, x, y, w, h, c);
    ctx.restore();
  }
}

export function pintarCaja(ctx, x, y, w, h, c, extra = {}) {
  if (w <= 2 || h <= 2) return;
  const forma = c.silueta || "tarjeta";
  const alfa = c.fondoOpacidad ?? 1;
  const acabado = acabadoDe(c);
  const seVe = seVeElRelleno(c);
  const seBorra = seDesvanece(c);
  const color = seBorra && esNada(c.fondo) ? c.fondo2 : colorDeCaja(c, extra);
  // (lo que va por detrás se vería a través de un relleno que deja ver)
  const tapa = alfa >= 0.95 && !seBorra && !(rellenoDe(c) === "pokeball" && (esNada(c.fondo) || esNada(c.fondo2)));
  const silueta = (dx = 0, dy = 0, dentro = 0) => {
    ctx.beginPath();
    trazar(ctx, forma, x + dx, y + dy, w, h, c.radio, dentro);
  };
  ctx.save();
  if (seVe) {
    // Lo que va por detrás: el canto, la sombra dura del cómic, el papel blanco de la pegatina...
    if (tapa) {
      const g = grosorDe(c, w, h);
      if (acabado === "bordado") {
        silueta(0, Math.max(2, g * 0.8));
        ctx.fillStyle = "rgba(0, 0, 0, 0.3)";
        ctx.fill();
      } else if (acabado === "comic") {
        silueta(g * 1.3, g * 1.3);
        ctx.fillStyle = c.borde || "#141110";
        ctx.fill();
        ctx.lineJoin = "round";
        ctx.lineWidth = g;
        ctx.strokeStyle = c.borde || "#141110";
        ctx.stroke();
      } else if (acabado === "relieve") {
        silueta(0, Math.max(3, Math.min(10, h * 0.07)));
        ctx.fillStyle = oscuro(color, 0.5);
        ctx.fill();
      } else if (acabado === "pegatina") {
        ctx.save();
        sombrear(ctx, "rgba(0, 0, 0, 0.45)", g * 1.4, 0, g * 0.5);
        silueta();
        ctx.lineJoin = "round";
        ctx.lineWidth = g * 2;
        ctx.strokeStyle = c.borde || "#ffffff";
        ctx.stroke();
        ctx.restore();
      } else if (acabado === "papel") {
        ctx.save();
        sombrear(ctx, "rgba(0, 0, 0, 0.42)", Math.min(16, Math.min(w, h) * 0.1), 0, Math.min(6, Math.min(w, h) * 0.04));
        silueta();
        ctx.fillStyle = color;
        ctx.fill();
        ctx.restore();
      }
    }
    const porDentro = (g, k) => {
      rellenar(g, x, y, w, h, k, extra);
      if (c.textura) {
        pintarTextura(g, c.textura, x, y, w, h, {
          color: c.texturaColor || (esClaro(color) ? oscuro(color, 0.18) : claro(color, 0.16)), alfa: (c.texturaOpacidad ?? 1) * alfa, escala: c.texturaEscala || 1
        });
      }
      if (acabado === "bordado") {
        const patron = saten(g);
        if (patron) {
          g.globalAlpha *= alfa;
          g.fillStyle = patron;
          g.fillRect(x, y, w, h);
        }
      } else if (acabado === "papel") {
        pintarTextura(g, "grano", x, y, w, h, { alfa: 0.16 * alfa });
      } else if (acabado === "metal") {
        const tono = g.createLinearGradient(x, y, x + w * 0.35, y + h);
        for (const [donde, a, blanco] of [[0, 0.32, 1], [0.32, 0.02, 1], [0.5, 0.24, 1], [0.54, 0.03, 0], [1, 0.32, 0]]) tono.addColorStop(donde, blanco ? `rgba(255,255,255,${a})` : `rgba(0,0,0,${a})`);
        g.globalAlpha *= alfa;
        g.fillStyle = tono;
        g.fillRect(x, y, w, h);
      } else if (acabado === "cristal") {
        const tono = g.createLinearGradient(x, y, x, y + h);
        tono.addColorStop(0, "rgba(255,255,255,0.34)");
        tono.addColorStop(0.48, "rgba(255,255,255,0.08)");
        tono.addColorStop(0.5, "rgba(255,255,255,0)");
        tono.addColorStop(1, "rgba(255,255,255,0.1)");
        g.fillStyle = tono;
        g.fillRect(x, y, w, h);
      }
    };
    ctx.save();
    silueta();
    ctx.clip();
    if (!seBorra) porDentro(ctx, c);
    else {
      const m = ctx.getTransform();
      const e = Math.max(0.05, Math.hypot(m.a, m.b));
      const lienzo = document.createElement("canvas");
      lienzo.width = Math.max(1, Math.min(8192, Math.ceil(w * e)));
      lienzo.height = Math.max(1, Math.min(8192, Math.ceil(h * e)));
      const g = lienzo.getContext("2d");
      g.scale(lienzo.width / w, lienzo.height / h);
      g.translate(-x, -y);
      g.save();
      porDentro(g, { ...c, fondo: color, fondo2: color });
      g.restore();
      desvanecer(g, x, y, w, h, c);
      ctx.drawImage(lienzo, x, y, w, h);
    }
    ctx.restore();
  }
  ctx.restore();
}

// ---------- El borde ----------

export function rematarCaja(ctx, x, y, w, h, c, extra = {}) {
  if (w <= 2 || h <= 2) return;
  const forma = c.silueta || "tarjeta";
  const acabado = acabadoDe(c);
  const alfa = c.fondoOpacidad ?? 1;
  const seVe = seVeElRelleno(c);
  const g = grosorDe(c, w, h);
  const deCaja = seDesvanece(c) && esNada(c.fondo) ? c.fondo2 : colorDeCaja(c, extra);
  const color = esNada(deCaja) ? "#504945" : deCaja; // (para el borde automático)
  // Sin borde, de los acabados queda el volumen
  if (esNada(c.borde) && !["bordado", "relieve", "pixel"].includes(acabado)) return;
  if (!seVe && !seVeElBorde(c) && (esNada(c.fondo) || rellenoDe(c) === "ninguno")) return;
  const silueta = (dentro = 0) => {
    ctx.beginPath();
    trazar(ctx, forma, x, y, w, h, c.radio, dentro);
  };
  const trazo = (dentro, ancho, tono) => {
    silueta(dentro);
    ctx.lineWidth = ancho;
    ctx.strokeStyle = tono;
    ctx.stroke();
  };
  ctx.save();
  ctx.lineJoin = "round";
  if (acabado === "liso") {
    if (c.borde && g > 0) {
      ctx.lineJoin = "miter";
      trazo(g / 2, g, c.borde);
    }
  } else if (acabado === "bordado") {
    if (seVe) {
      const { borde, hueco, hilo } = medidas(w, h);
      trazo(borde / 2, borde, conAlfa(oscuro(color), alfa));
      if (Math.min(w, h) > 26) {
        silueta(hueco);
        ctx.globalAlpha *= alfa;
        coser(ctx, hilo, costuraPara(color));
      }
    }
  } else if (acabado === "comic") {
    trazo(0, g, c.borde || "#141110");
  } else if (acabado === "doble") {
    trazo(g / 2, g, c.borde || claro(color, 0.5));
    trazo(g * 2.6, Math.max(1, g * 0.45), c.borde || claro(color, 0.5));
  } else if (acabado === "neon") {
    const tono = c.borde || "#4df3ff";
    ctx.save();
    sombrear(ctx, tono, g * 6);
    trazo(g / 2, g, tono);
    sombrear(ctx, tono, g * 2.5);
    trazo(g / 2, g, tono);
    ctx.restore();
    trazo(g / 2, Math.max(1, g * 0.4), "rgba(255, 255, 255, 0.9)");
  } else if (acabado === "pixel" || acabado === "relieve") {
    // La luz arriba a la izquierda y la sombra abajo a la derecha: el mismo trazo, corrido y recortado
    ctx.save();
    silueta();
    ctx.clip();
    if (!seVe && (esNada(c.fondo) || rellenoDe(c) === "ninguno")) ctx.globalAlpha = 0; // (sin relleno, sin volumen)
    const p = acabado === "pixel" ? g || 5 : Math.max(2, Math.min(5, Math.min(w, h) * 0.035));
    ctx.lineJoin = "miter";
    for (const [d, tono] of [[1, "rgba(255, 255, 255, 0.34)"], [-1, "rgba(0, 0, 0, 0.32)"]]) {
      ctx.save();
      ctx.translate(d * p * (acabado === "pixel" ? 1 : 0.35), d * p);
      silueta(acabado === "pixel" ? p * 0.5 : 0);
      ctx.lineWidth = p * 1.1;
      ctx.strokeStyle = tono;
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
    if (acabado === "pixel") {
      ctx.lineJoin = "miter";
      if (g > 0) trazo(g / 2, g, c.borde || oscuro(color, 0.6));
    } else if (c.borde && c.grosorBorde > 0 && g > 0) trazo(g / 2, g, c.borde);
  } else if (acabado === "metal") {
    const base = c.borde || "#b9c0cb";
    const tono = ctx.createLinearGradient(x, y, x + w, y + h);
    [[0, claro(base, 0.75)], [0.2, base], [0.4, oscuro(base, 0.45)], [0.55, claro(base, 0.6)], [0.75, oscuro(base, 0.3)], [1, claro(base, 0.35)]].forEach(([donde, t]) => tono.addColorStop(donde, t));
    trazo(g / 2, g, tono);
    trazo(0, Math.max(1, g * 0.18), oscuro(base, 0.72));
    trazo(g, Math.max(1, g * 0.18), oscuro(base, 0.72));
  } else if (acabado === "cristal") {
    trazo(g / 2, g, conAlfa(c.borde || "#ffffff", 0.7));
  } else if (acabado === "pegatina" && (!seVe || seDesvanece(c)) && seVeElBorde(c)) {
    trazo(0, g, c.borde || "#ffffff"); // (con relleno, el papel va por detrás)
  }
  ctx.restore();
}

// Las dos a la vez, sin nada dentro
export function cajaEntera(ctx, x, y, w, h, c, extra) {
  pintarCaja(ctx, x, y, w, h, c, extra);
  if (seVeElRelleno(c) || seVeElBorde(c)) rematarCaja(ctx, x, y, w, h, c, extra);
}

// ---------- El marco de una pantalla o de la cámara ----------
//
// Una banda alrededor de un hueco transparente, también a través de lo que haya debajo (en OBS, debajo va
// el juego o la cámara). El hueco lo abre ./pintar.js (abrirHueco) antes de poner el marco.

export function trazarHueco(ctx, x, y, w, h, c) {
  const g = Math.max(0, Math.min(c.grosor || 0, Math.min(w, h) / 3));
  trazar(ctx, c.silueta || "tarjeta", x, y, w, h, c.radio, g);
}

export function pintarMarco(ctx, x, y, w, h, c) {
  const g = Math.max(0, Math.min(c.grosor || 0, Math.min(w, h) / 3));
  if (g <= 0) return;
  const forma = c.silueta || "tarjeta";
  const color = c.colorMarco || "#3b3634";
  const segundo = c.borde || "";
  const acabado = acabadoDe(c);
  const linea = (dentro) => {
    ctx.beginPath();
    trazar(ctx, forma, x, y, w, h, c.radio, dentro);
  };
  const banda = (dx = 0, dy = 0) => {
    ctx.beginPath();
    trazar(ctx, forma, x + dx, y + dy, w, h, c.radio, 0);
    trazar(ctx, forma, x + dx, y + dy, w, h, c.radio, g);
  };
  const trazo = (dentro, ancho, tono) => {
    linea(dentro);
    ctx.lineWidth = ancho;
    ctx.strokeStyle = tono;
    ctx.stroke();
  };
  ctx.save();
  ctx.lineJoin = "round";

  // La banda transparente: solo sus filos, si se les ha puesto color
  if (esNada(color)) {
    const filo = c.grosorBorde > 0 ? c.grosorBorde : Math.max(2, g * 0.16);
    if (segundo && !esNada(segundo)) {
      trazo(filo / 2, filo, segundo);
      trazo(g, filo, segundo);
    }
    ctx.restore();
    return;
  }

  if (acabado === "neon") {
    // Un tubo encendido sobre una banda oscura
    const tubo = Math.max(2.5, g * 0.26);
    banda();
    ctx.fillStyle = "rgba(8, 5, 20, 0.55)";
    ctx.fill("evenodd");
    ctx.save();
    for (const luz of [g * 1.6, g * 0.7]) {
      sombrear(ctx, color, luz);
      trazo(g * 0.5, tubo, color);
    }
    ctx.restore();
    trazo(g * 0.5, tubo * 0.38, "rgba(255, 255, 255, 0.92)");
    if (segundo) trazo(g - 1, 2, segundo);
    ctx.restore();
    return;
  }

  // Lo de detrás
  if (acabado === "bordado") {
    banda(0, Math.max(2, g * 0.2));
    ctx.fillStyle = "rgba(0, 0, 0, 0.3)";
    ctx.fill("evenodd");
  } else if (acabado === "papel") {
    sombrear(ctx, "rgba(0, 0, 0, 0.45)", 14, 0, 5);
  } else if (acabado === "comic") {
    linea(0);
    ctx.lineWidth = Math.max(4, g * 0.5);
    ctx.strokeStyle = segundo || "#141110";
    ctx.stroke();
  }

  banda();
  if (acabado === "metal") {
    const tono = ctx.createLinearGradient(x, y, x + w, y + h);
    for (let i = 0; i <= 12; i++) tono.addColorStop(i / 12, [claro(color, 0.7), color, oscuro(color, 0.4), color][i % 4]);
    ctx.fillStyle = tono;
  } else ctx.fillStyle = acabado === "cristal" ? conAlfa(color, 0.5) : color;
  ctx.fill("evenodd");
  ctx.shadowColor = "transparent";
  if (c.textura) {
    ctx.save();
    ctx.clip("evenodd");
    pintarTextura(ctx, c.textura, x, y, w, h, { color: c.texturaColor || oscuro(color, 0.3), alfa: c.texturaOpacidad ?? 1, escala: c.texturaEscala || 1 });
    ctx.restore();
  }

  if (acabado === "bordado") {
    const patron = saten(ctx);
    if (patron) {
      ctx.save();
      banda();
      ctx.clip("evenodd");
      ctx.fillStyle = patron;
      ctx.fillRect(x, y, w, h);
      ctx.restore();
    }
    const filo = Math.max(1.5, Math.min(5, g * 0.24));
    trazo(filo / 2, filo, oscuro(color));
    trazo(g - filo / 2, filo, oscuro(color));
    if (g >= 10) {
      linea(g / 2);
      coser(ctx, Math.max(1, Math.min(2.5, g * 0.12)), costuraPara(color));
    }
  } else if (acabado === "comic") {
    const t = Math.max(3, g * 0.28);
    trazo(g, t, segundo || "#141110");
  } else if (acabado === "doble") {
    const t = Math.max(2, g * 0.16);
    trazo(t / 2, t, segundo || claro(color, 0.55));
    trazo(g - t / 2, t, segundo || claro(color, 0.55));
  } else if (acabado === "pixel") {
    const t = Math.max(3, g * 0.3);
    ctx.lineJoin = "miter";
    trazo(t * 1.5, t, claro(color, 0.4));
    trazo(g - t * 1.5, t, oscuro(color, 0.3));
    trazo(t / 2, t, segundo || oscuro(color, 0.7));
    trazo(g - t / 2, t, segundo || oscuro(color, 0.7));
  } else if (acabado === "relieve" || acabado === "metal") {
    trazo(1, 2, claro(color, 0.5));
    trazo(g - 1, 2.5, oscuro(color, 0.6));
    if (segundo) trazo(g / 2, Math.max(2, g * 0.18), segundo);
  } else if (acabado === "cristal" && !esNada(segundo)) {
    trazo(1, 2, "rgba(255, 255, 255, 0.85)");
    trazo(g - 1, 2, "rgba(255, 255, 255, 0.55)");
  } else if (acabado === "pegatina") {
    trazo(0, Math.max(4, g * 0.5), segundo || "#ffffff");
  } else if (segundo && c.grosorBorde > 0) {
    trazo(c.grosorBorde / 2, c.grosorBorde, segundo);
    trazo(g, c.grosorBorde, segundo);
  }
  ctx.restore();
}

// Qué va en el hueco (solo al editar): un mando o una cámara y dos líneas de texto, en claro con el filo
// oscuro para que se lean sobre cualquier fondo de la vista
export function dibujoDeHueco(ctx, cx, cy, s, que, lineas = [], ancho = 0) {
  // (en las miniaturas no se leería)
  const letra = (peso, cuerpo) => `${peso} ${cuerpo}px "Nunito", system-ui, sans-serif`;
  let cuerpo = s * 0.42;
  ctx.save();
  ctx.font = letra(800, cuerpo);
  cuerpo *= Math.min(1, ancho / Math.max(1, ...lineas.map((linea) => ctx.measureText(linea).width)));
  const m = ctx.getTransform();
  const conTexto = lineas.length > 0 && cuerpo * Math.hypot(m.a, m.b) >= 8;
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.lineJoin = "round";
  if (conTexto) {
    cy -= cuerpo * 1.2;
    lineas.forEach((linea, i) => {
      ctx.font = letra(i ? 600 : 800, i ? cuerpo * 0.78 : cuerpo);
      ctx.lineWidth = cuerpo * 0.26;
      ctx.strokeStyle = "rgba(0, 0, 0, 0.6)";
      ctx.fillStyle = i ? "rgba(255, 255, 255, 0.8)" : "#ffffff";
      const y = cy + s * 0.72 + cuerpo * (1 + i * 1.1);
      ctx.strokeText(linea, cx, y);
      ctx.fillText(linea, cx, y);
    });
  }
  ctx.restore();
  for (const [color, grosor] of [["rgba(0, 0, 0, 0.6)", 0.16], ["rgba(255, 255, 255, 0.9)", 0.08]]) iconoDeHueco(ctx, cx, cy, s, que, color, Math.max(grosor * 25, s * grosor));
}

function iconoDeHueco(ctx, cx, cy, s, que, color, grosor) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = grosor;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.beginPath();
  if (que === "camara") {
    ctx.roundRect(-s * 0.75, -s * 0.45, s * 1.15, s * 0.9, s * 0.14);
    ctx.moveTo(s * 0.45, -s * 0.12);
    ctx.lineTo(s * 0.8, -s * 0.36);
    ctx.lineTo(s * 0.8, s * 0.36);
    ctx.lineTo(s * 0.45, s * 0.12);
    ctx.closePath();
    ctx.stroke();
  } else {
    ctx.roundRect(-s, -s * 0.55, s * 2, s * 1.1, s * 0.4);
    ctx.moveTo(-s * 0.62, 0);
    ctx.lineTo(-s * 0.22, 0);
    ctx.moveTo(-s * 0.42, -s * 0.2);
    ctx.lineTo(-s * 0.42, s * 0.2);
    ctx.stroke();
    for (const [px, py] of [[s * 0.38, s * 0.1], [s * 0.6, -s * 0.12]]) {
      ctx.beginPath();
      ctx.arc(px, py, s * 0.04 + grosor / 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

export { mezclar };
