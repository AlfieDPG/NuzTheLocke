// ---------- Overlays: las texturas ----------
//
// Dibujos que se repiten por dentro de una pieza (el fondo, un panel, la caja de un Pokémon, un marco):
// todas hechas por código, de un solo color y con la transparencia que se pida.
//
//   pintarTextura(ctx, id, x, y, w, h, { color, alfa, escala })
//     quien llama ya ha recortado la silueta (ctx.clip). «escala»: 1 es el tamaño normal.
//
// Tres clases: las que siguen una trama (puntos, rayas, hexágonos...), las de dibujitos sueltos, cada uno
// a su aire (hojas, estrellas, pétalos...: esparcir), y las que son una escena (./texturas-escenas.js).

import { azarDe, conAlfa } from "./colores.js";
import { trazar } from "./formas.js";
import { usarFuente } from "./fuentes.js";
import { focos, pizarron, mapa, horizonte, vidriera, gruta, escritorio, plano, recortes } from "./texturas-escenas.js";

const DOS_PI = Math.PI * 2;

// ---------- Dibujitos sueltos (centrados en 0, 0; de tamaño r) ----------

const conForma = (id, ancho = 1, alto = 1) => (ctx, r) => {
  ctx.beginPath();
  trazar(ctx, id, -r * ancho, -r * alto, r * 2 * ancho, r * 2 * alto);
  ctx.fill();
};

const DIBUJITOS = {
  hojas(ctx, r) {
    ctx.beginPath();
    ctx.moveTo(0, r);
    ctx.bezierCurveTo(r * 0.8, r * 0.4, r * 0.7, -r * 0.5, 0, -r * 1.1);
    ctx.bezierCurveTo(-r * 0.7, -r * 0.5, -r * 0.8, r * 0.4, 0, r);
    ctx.fill();
  },
  estrellas(ctx, r, azar) {
    ctx.beginPath();
    if (azar() < 0.45) ctx.arc(0, 0, r * 0.26, 0, DOS_PI);
    else trazar(ctx, "destello", -r, -r, r * 2, r * 2);
    ctx.fill();
  },
  llamas: conForma("llama", 0.8, 1.05),
  olas(ctx, r, azar) {
    ctx.lineWidth = Math.max(1.5, r * 0.22);
    ctx.lineCap = "round";
    ctx.beginPath();
    if (azar() < 0.5) ctx.arc(0, 0, r * 0.7, 0, DOS_PI);
    else {
      ctx.moveTo(-r, 0);
      ctx.quadraticCurveTo(-r * 0.5, -r * 0.6, 0, 0);
      ctx.quadraticCurveTo(r * 0.5, r * 0.6, r, 0);
    }
    ctx.stroke();
  },
  copos(ctx, r) {
    ctx.lineWidth = Math.max(1.2, r * 0.14);
    ctx.lineCap = "round";
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      const p = (d, giro = 0) => [Math.cos(a + giro) * d, Math.sin(a + giro) * d];
      ctx.moveTo(0, 0);
      ctx.lineTo(...p(r));
      for (const giro of [-0.36, 0.36]) {
        ctx.moveTo(...p(r * 0.58));
        ctx.lineTo(...p(r * 0.88, giro));
      }
    }
    ctx.stroke();
  },
  petalos(ctx, r) {
    ctx.beginPath();
    ctx.moveTo(0, r);
    ctx.bezierCurveTo(-r * 0.95, r * 0.2, -r * 0.6, -r * 0.9, -r * 0.14, -r * 0.92);
    ctx.lineTo(0, -r * 0.66);
    ctx.lineTo(r * 0.14, -r * 0.92);
    ctx.bezierCurveTo(r * 0.6, -r * 0.9, r * 0.95, r * 0.2, 0, r);
    ctx.fill();
  },
  hibiscos(ctx, r) {
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      ctx.save();
      ctx.rotate((i * DOS_PI) / 5);
      ctx.moveTo(0, -r * 0.12);
      ctx.bezierCurveTo(-r * 0.62, -r * 0.4, -r * 0.5, -r * 1.08, 0, -r * 0.96);
      ctx.bezierCurveTo(r * 0.5, -r * 1.08, r * 0.62, -r * 0.4, 0, -r * 0.12);
      ctx.closePath();
      ctx.restore();
    }
    ctx.fill();
  },
  pokeballs: conForma("pokeball"),
  rayos: conForma("rayo", 0.75, 1),
  burbujas(ctx, r, azar) {
    const b = r * (0.4 + azar() * 0.6);
    ctx.lineWidth = Math.max(1.2, r * 0.12);
    ctx.beginPath();
    ctx.arc(0, 0, b, 0, DOS_PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, b * 0.62, Math.PI * 1.05, Math.PI * 1.45);
    ctx.stroke();
  },
  confeti(ctx, r, azar) {
    const que = azar();
    ctx.beginPath();
    if (que < 0.35) ctx.rect(-r * 0.7, -r * 0.22, r * 1.4, r * 0.44);
    else if (que < 0.65) trazar(ctx, "triangulo", -r * 0.5, -r * 0.5, r, r);
    else ctx.arc(0, 0, r * 0.36, 0, DOS_PI);
    ctx.fill();
  },
  // Signos inventados, como los grabados de unas ruinas
  glifos(ctx, r, azar) {
    ctx.lineWidth = Math.max(1.5, r * 0.2);
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.4, 0, DOS_PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.1, 0, DOS_PI);
    ctx.fill();
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      if (azar() < 0.55) continue;
      const a = (i * Math.PI) / 4;
      ctx.moveTo(Math.cos(a) * r * 0.4, Math.sin(a) * r * 0.4);
      ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      if (azar() < 0.4) ctx.lineTo(Math.cos(a + 0.5) * r, Math.sin(a + 0.5) * r);
    }
    ctx.stroke();
  },
  gotas: conForma("gota", 0.7, 1),
  corazones: conForma("corazon"),
  calaveras: conForma("calavera", 0.85, 1),
  manchas(ctx, r, azar) {
    ctx.beginPath();
    trazar(ctx, "salpicadura", -r, -r, r * 2, r * 2);
    ctx.fill();
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc((azar() - 0.5) * r * 3, (azar() - 0.5) * r * 3, r * (0.08 + azar() * 0.14), 0, DOS_PI);
      ctx.fill();
    }
  }
};

// Uno por casilla de una rejilla que no se ve, movido y girado: ni filas ni montones
function esparcir(dibujo, { lado = 110, tam = [0.14, 0.24], quedan = 0.68, giro = 1.2 } = {}) {
  return (ctx, x, y, w, h, s) => {
    const paso = Math.max(16, lado * s);
    const azar = azarDe(w, h, lado);
    for (let fy = y - paso / 2; fy < y + h; fy += paso) {
      for (let fx = x - paso / 2; fx < x + w; fx += paso) {
        const sale = azar() < quedan;
        const [ax, ay, ag, at] = [azar(), azar(), azar(), azar()];
        if (!sale) continue;
        ctx.save();
        ctx.translate(fx + ax * paso, fy + ay * paso);
        ctx.rotate((ag - 0.5) * giro * 2);
        dibujo(ctx, paso * (tam[0] + at * (tam[1] - tam[0])), azar);
        ctx.restore();
      }
    }
  };
}

// ---------- Tramas ----------

const lineas = (ctx, hacer, ancho) => {
  ctx.lineWidth = ancho;
  ctx.beginPath();
  hacer();
  ctx.stroke();
};

function rayasDe(paso, grueso, inclinacion = 1) {
  return (ctx, x, y, w, h, s) => {
    const p = paso * s;
    lineas(ctx, () => {
      // Se pasan por arriba y por abajo: si no, se vería el corte de la punta
      for (let i = x - h * inclinacion - p * 2; i < x + w + p * 2; i += p) {
        ctx.moveTo(i - p * inclinacion, y + h + p);
        ctx.lineTo(i + (h + p) * inclinacion, y - p);
      }
    }, p * grueso);
  };
}

let teselaGrano = null;
function grano() {
  if (!teselaGrano && typeof document !== "undefined") {
    teselaGrano = document.createElement("canvas");
    teselaGrano.width = 160;
    teselaGrano.height = 160;
    const g = teselaGrano.getContext("2d");
    const datos = g.createImageData(160, 160);
    const azar = azarDe(5, 9);
    for (let i = 0; i < datos.data.length; i += 4) {
      const v = azar() < 0.5 ? 0 : 255;
      datos.data[i] = datos.data[i + 1] = datos.data[i + 2] = v;
      datos.data[i + 3] = azar() * 70;
    }
    g.putImageData(datos, 0, 0);
  }
  return teselaGrano;
}

export const TEXTURAS = {
  puntos: {
    nombre: "Lunares", pintar(ctx, x, y, w, h, s) {
      const p = 28 * s;
      ctx.beginPath();
      let fila = 0;
      for (let fy = y; fy < y + h + p; fy += p * 0.866, fila++) {
        for (let fx = x + (fila % 2 ? p / 2 : 0); fx < x + w + p; fx += p) {
          ctx.moveTo(fx + p * 0.2, fy);
          ctx.arc(fx, fy, p * 0.2, 0, DOS_PI);
        }
      }
      ctx.fill();
    }
  },
  semitono: {
    nombre: "Semitono", pintar(ctx, x, y, w, h, s) {
      // Puntos de imprenta: grandes en una esquina y nada en la contraria
      const p = 15 * s;
      ctx.beginPath();
      let fila = 0;
      for (let fy = y; fy < y + h + p; fy += p * 0.5, fila++) {
        for (let fx = x + (fila % 2 ? p / 2 : 0); fx < x + w + p; fx += p) {
          const t = ((fx - x) / w) * 0.45 + ((fy - y) / h) * 0.75 - 0.18;
          const r = p * 0.38 * Math.max(0, Math.min(1, t));
          if (r < 0.5) continue;
          ctx.moveTo(fx + r, fy);
          ctx.arc(fx, fy, r, 0, DOS_PI);
        }
      }
      ctx.fill();
    }
  },
  cuadros: {
    nombre: "Cuadrícula", pintar(ctx, x, y, w, h, s) {
      const p = 48 * s;
      lineas(ctx, () => {
        for (let i = x + p / 2; i < x + w; i += p) { ctx.moveTo(i, y); ctx.lineTo(i, y + h); }
        for (let i = y + p / 2; i < y + h; i += p) { ctx.moveTo(x, i); ctx.lineTo(x + w, i); }
      }, 2 * s);
      ctx.globalAlpha *= 0.5;
      lineas(ctx, () => {
        for (let i = x + p / 2 - p; i < x + w; i += p / 4) { ctx.moveTo(i, y); ctx.lineTo(i, y + h); }
        for (let i = y + p / 2 - p; i < y + h; i += p / 4) { ctx.moveTo(x, i); ctx.lineTo(x + w, i); }
      }, 0.8 * s);
    }
  },
  ajedrez: {
    nombre: "Ajedrez", pintar(ctx, x, y, w, h, s) {
      const p = 40 * s;
      ctx.beginPath();
      for (let j = 0; j * p < h; j++) for (let i = j % 2; i * p < w; i += 2) ctx.rect(x + i * p, y + j * p, p, p);
      ctx.fill();
    }
  },
  rayas: { nombre: "Rayas", pintar: rayasDe(26, 0.42) },
  rayasAnchas: { nombre: "Franjas", pintar: rayasDe(150, 0.5, 0.6) },
  peligro: { nombre: "Peligro", pintar: rayasDe(56, 0.5) },
  escaneo: {
    nombre: "Pantalla antigua", pintar(ctx, x, y, w, h, s) {
      const p = Math.max(3, 5 * s);
      ctx.beginPath();
      for (let i = y; i < y + h; i += p) ctx.rect(x, i, w, p * 0.42);
      ctx.fill();
    }
  },
  pauta: {
    nombre: "Cuaderno", pintar(ctx, x, y, w, h, s) {
      const p = 34 * s;
      lineas(ctx, () => {
        for (let i = y + p; i < y + h; i += p) { ctx.moveTo(x, i); ctx.lineTo(x + w, i); }
      }, 1.8 * s);
      if (w > 500) {
        ctx.save();
        ctx.strokeStyle = "#d8545a";
        lineas(ctx, () => { ctx.moveTo(x + 74 * s, y); ctx.lineTo(x + 74 * s, y + h); }, 2.4 * s);
        ctx.restore();
      }
    }
  },
  sol: {
    nombre: "Rayos de sol", pintar(ctx, x, y, w, h, s) {
      const cx = x + w / 2;
      const cy = y + h * 0.55;
      const r = Math.hypot(w, h);
      const n = Math.max(6, Math.round(18 / s));
      ctx.beginPath();
      for (let i = 0; i < n; i++) {
        const a = (i * DOS_PI) / n - 0.1;
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
        ctx.lineTo(cx + Math.cos(a + Math.PI / n) * r, cy + Math.sin(a + Math.PI / n) * r);
        ctx.closePath();
      }
      ctx.fill();
    }
  },
  velocidad: {
    nombre: "Líneas de acción", pintar(ctx, x, y, w, h, s) {
      const azar = azarDe(w, h, 3);
      const cx = x + w / 2;
      const cy = y + h / 2;
      const r = Math.hypot(w, h) * 0.6;
      ctx.beginPath();
      const n = Math.round(130 / s);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * DOS_PI + azar() * 0.02;
        const dentro = r * (0.48 + azar() * 0.34);
        const g = 0.004 + azar() * 0.012;
        ctx.moveTo(cx + Math.cos(a) * dentro, cy + Math.sin(a) * dentro);
        ctx.lineTo(cx + Math.cos(a - g) * r * 1.2, cy + Math.sin(a - g) * r * 1.2);
        ctx.lineTo(cx + Math.cos(a + g) * r * 1.2, cy + Math.sin(a + g) * r * 1.2);
        ctx.closePath();
      }
      ctx.fill();
    }
  },
  hexagonos: {
    nombre: "Panal", pintar(ctx, x, y, w, h, s) {
      const r = 34 * s;
      const px = Math.sqrt(3) * r;
      const azar = azarDe(w, h, 6);
      let fila = 0;
      for (let fy = y; fy < y + h + r * 2; fy += r * 1.5, fila++) {
        for (let fx = x + (fila % 2 ? px / 2 : 0); fx < x + w + px; fx += px) {
          ctx.beginPath();
          trazar(ctx, "hexagono", fx - px / 2, fy - r, px, r * 2, 0, r * 0.07);
          const que = azar();
          ctx.save();
          if (que < 0.12) {
            ctx.globalAlpha *= 0.55;
            ctx.fill();
          }
          ctx.lineWidth = Math.max(1, r * 0.06);
          ctx.stroke();
          ctx.restore();
        }
      }
    }
  },
  facetas: {
    nombre: "Facetas", pintar(ctx, x, y, w, h, s) {
      const p = 120 * s;
      const azar = azarDe(w, h, 7);
      const n = Math.ceil(w / p) + 2;
      const m = Math.ceil(h / p) + 2;
      const puntos = Array.from({ length: m + 1 }, (_, j) => Array.from({ length: n + 1 }, (__, i) => [x + (i - 1 + (azar() - 0.5) * 0.75) * p, y + (j - 1 + (azar() - 0.5) * 0.75) * p]));
      const alfa = ctx.globalAlpha;
      for (let j = 0; j < m; j++) {
        for (let i = 0; i < n; i++) {
          const [a, b, c, d] = [puntos[j][i], puntos[j][i + 1], puntos[j + 1][i + 1], puntos[j + 1][i]];
          for (const cara of azar() < 0.5 ? [[a, b, c], [a, c, d]] : [[a, b, d], [b, c, d]]) {
            ctx.globalAlpha = alfa * azar();
            ctx.beginPath();
            cara.forEach(([px, py], k) => (k ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
            ctx.closePath();
            ctx.fill();
          }
        }
      }
      ctx.globalAlpha = alfa;
    }
  },
  escamas: {
    nombre: "Escamas", pintar(ctx, x, y, w, h, s) {
      const r = 30 * s;
      ctx.lineWidth = Math.max(1.5, r * 0.12);
      let fila = 0;
      ctx.beginPath();
      for (let fy = y; fy < y + h + r * 2; fy += r, fila++) {
        for (let fx = x + (fila % 2 ? r : 0) - r; fx < x + w + r; fx += r * 2) {
          ctx.moveTo(fx + r, fy - r);
          ctx.quadraticCurveTo(fx + r, fy + r * 0.3, fx, fy + r * 0.62);
          ctx.quadraticCurveTo(fx - r, fy + r * 0.3, fx - r, fy - r);
          ctx.moveTo(fx, fy - r * 0.2);
          ctx.lineTo(fx, fy + r * 0.24);
        }
      }
      ctx.stroke();
    }
  },
  ondas: {
    nombre: "Ondas japonesas", pintar(ctx, x, y, w, h, s) {
      const r = 46 * s;
      ctx.lineWidth = Math.max(1.5, r * 0.07);
      let fila = 0;
      for (let fy = y - r * 0.2; fy < y + h + r; fy += r / 2, fila++) {
        for (let fx = x + (fila % 2 ? r : 0) - r; fx < x + w + r; fx += r * 2) {
          for (const parte of [0.98, 0.66, 0.34]) {
            // Solo el trozo que no taparían las de la fila de debajo
            const a = Math.acos(Math.min(1, 0.5 / parte)) * (parte > 0.6 ? 1 : 0);
            ctx.beginPath();
            ctx.arc(fx, fy + r * 0.5, r * parte, Math.PI + (Math.PI / 2 - a) * (parte > 0.6 ? 0.34 : 0.1), DOS_PI - (Math.PI / 2 - a) * (parte > 0.6 ? 0.34 : 0.1));
            ctx.stroke();
          }
        }
      }
    }
  },
  ladrillos: {
    nombre: "Ladrillos", pintar(ctx, x, y, w, h, s) {
      const an = 92 * s;
      const al = 40 * s;
      const azar = azarDe(w, h, 8);
      lineas(ctx, () => {
        let fila = 0;
        for (let fy = y; fy < y + h; fy += al, fila++) {
          ctx.moveTo(x, fy);
          ctx.lineTo(x + w, fy);
          for (let fx = x + (fila % 2 ? an / 2 : 0); fx < x + w; fx += an) { ctx.moveTo(fx, fy); ctx.lineTo(fx, fy + al); }
        }
      }, 4 * s);
      const alfa = ctx.globalAlpha;
      let fila = 0;
      for (let fy = y; fy < y + h; fy += al, fila++) {
        for (let fx = x + (fila % 2 ? an / 2 : 0) - an; fx < x + w; fx += an) {
          ctx.globalAlpha = alfa * azar() * 0.45;
          ctx.fillRect(fx, fy, an, al);
        }
      }
      ctx.globalAlpha = alfa;
    }
  },
  perspectiva: {
    nombre: "Rejilla en perspectiva", pintar(ctx, x, y, w, h, s) {
      const suelo = y + h * 0.46;
      const cx = x + w / 2;
      const fondo = y + h - suelo;
      ctx.lineWidth = 2.2 * s;
      ctx.beginPath();
      for (let i = 0; i < 15; i++) {
        const py = suelo + fondo * Math.pow(i / 14, 2.1);
        ctx.moveTo(x, py);
        ctx.lineTo(x + w, py);
      }
      for (let i = -22; i <= 22; i++) {
        ctx.moveTo(cx + i * w * 0.028, suelo);
        ctx.lineTo(cx + i * w * 0.17, y + h);
      }
      ctx.stroke();
      const cielo = ctx.createLinearGradient(0, y, 0, suelo);
      cielo.addColorStop(0, "rgba(0,0,0,0)");
      cielo.addColorStop(1, ctx.strokeStyle);
      ctx.fillStyle = cielo;
      ctx.globalAlpha *= 0.5;
      ctx.fillRect(x, y, w, suelo - y);
    }
  },
  circuito: {
    nombre: "Circuito", pintar(ctx, x, y, w, h, s) {
      const p = 34 * s;
      const azar = azarDe(w, h, 10);
      ctx.lineWidth = 2.6 * s;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      const cuantos = Math.max(5, Math.round((w * h) / (p * p * 11)));
      for (let k = 0; k < cuantos; k++) {
        let px = x + Math.round((azar() * w) / p) * p;
        let py = y + Math.round((azar() * h) / p) * p;
        let dir = Math.floor(azar() * 8);
        ctx.beginPath();
        ctx.arc(px, py, p * 0.13, 0, DOS_PI);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(px, py);
        const tramos = 2 + Math.floor(azar() * 3);
        for (let i = 0; i < tramos; i++) {
          const largo = 1 + Math.floor(azar() * 4);
          const a = (dir * Math.PI) / 4;
          px += Math.round(Math.cos(a)) * largo * p;
          py += Math.round(Math.sin(a)) * largo * p;
          ctx.lineTo(px, py);
          dir = (dir + (azar() < 0.5 ? 1 : 7)) % 8;
        }
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(px, py, p * 0.2, 0, DOS_PI);
        ctx.stroke();
      }
    }
  },
  niebla: {
    nombre: "Niebla", pintar(ctx, x, y, w, h, s, color) {
      const azar = azarDe(w, h, 11);
      const n = Math.max(5, Math.round(16 / s));
      for (let i = 0; i < n; i++) {
        const r = Math.max(w, h) * (0.1 + azar() * 0.16) * s;
        const px = x + azar() * w;
        const py = y + h * (0.25 + azar() * 0.8);
        const tono = ctx.createRadialGradient(px, py, 0, px, py, r);
        tono.addColorStop(0, conAlfa(color, 0.55));
        tono.addColorStop(1, conAlfa(color, 0));
        ctx.fillStyle = tono;
        ctx.save();
        ctx.translate(px, py);
        ctx.scale(1.9, 0.7);
        ctx.translate(-px, -py);
        ctx.fillRect(px - r, py - r, r * 2, r * 2);
        ctx.restore();
      }
    }
  },
  curvas: {
    nombre: "Curvas de nivel", pintar(ctx, x, y, w, h, s) {
      const azar = azarDe(w, h, 12);
      ctx.lineWidth = 2 * s;
      const montes = Math.max(3, Math.round((w * h) / (420000 * s)));
      for (let k = 0; k < montes; k++) {
        const cx = x + azar() * w;
        const cy = y + azar() * h;
        const fase = [azar() * 6, azar() * 6, azar() * 6];
        for (let anillo = 1; anillo < 9; anillo++) {
          const r = anillo * 30 * s;
          ctx.beginPath();
          for (let i = 0; i <= 60; i++) {
            const a = (i / 60) * DOS_PI;
            const d = r * (1 + 0.16 * Math.sin(a * 2 + fase[0]) + 0.1 * Math.sin(a * 3 + fase[1]) + 0.05 * Math.sin(a * 5 + fase[2]));
            ctx.lineTo(cx + Math.cos(a) * d * 1.35, cy + Math.sin(a) * d);
          }
          ctx.closePath();
          ctx.stroke();
        }
      }
    }
  },
  zigzag: {
    nombre: "Zigzag", pintar(ctx, x, y, w, h, s) {
      const p = 44 * s;
      ctx.lineJoin = "miter";
      lineas(ctx, () => {
        for (let fy = y - p; fy < y + h + p; fy += p * 0.9) {
          ctx.moveTo(x - p, fy);
          for (let i = 0; i * (p / 2) < w + p * 2; i++) ctx.lineTo(x - p + (i * p) / 2, fy + (i % 2 ? p * 0.42 : 0));
        }
      }, p * 0.2);
    }
  },
  rombos: {
    nombre: "Rombos", pintar(ctx, x, y, w, h, s) {
      const an = 74 * s;
      const al = 112 * s;
      ctx.beginPath();
      let fila = 0;
      for (let fy = y - al / 2; fy < y + h + al; fy += al / 2, fila++) {
        if (fila % 2) continue;
        for (let fx = x; fx < x + w + an; fx += an) trazar(ctx, "rombo", fx - an / 2, fy, an, al);
      }
      ctx.fill();
      lineas(ctx, () => {
        for (let i = x - h * 2; i < x + w + h * 2; i += an) {
          ctx.moveTo(i, y);
          ctx.lineTo(i + (h * an) / al, y + h);
          ctx.moveTo(i, y);
          ctx.lineTo(i - (h * an) / al, y + h);
        }
      }, 1.4 * s);
    }
  },
  camuflaje: {
    nombre: "Camuflaje", pintar(ctx, x, y, w, h, s) {
      const azar = azarDe(w, h, 13);
      const alfa = ctx.globalAlpha;
      for (let capa = 0; capa < 2; capa++) {
        ctx.globalAlpha = alfa * (capa ? 1 : 0.5);
        const n = Math.max(3, Math.round((w * h) / (26000 * s * s)));
        ctx.beginPath();
        for (let i = 0; i < n; i++) {
          const r = (50 + azar() * 60) * s;
          ctx.save();
          ctx.translate(x + azar() * w, y + azar() * h);
          ctx.rotate(azar() * 6);
          trazar(ctx, "mancha", -r, -r * 0.45, r * 2, r * 0.9);
          ctx.restore();
        }
        ctx.fill();
      }
      ctx.globalAlpha = alfa;
    }
  },
  cepillado: {
    nombre: "Metal cepillado", pintar(ctx, x, y, w, h, s) {
      const azar = azarDe(w, h, 14);
      const alfa = ctx.globalAlpha;
      for (let fy = y; fy < y + h; fy += 2 * s) {
        ctx.globalAlpha = alfa * azar() * 0.7;
        ctx.fillRect(x, fy, w, 1.2 * s);
      }
      ctx.globalAlpha = alfa;
    }
  },
  grano: {
    nombre: "Grano", pintar(ctx, x, y, w, h, s) {
      const tesela = grano();
      if (!tesela) return;
      const patron = ctx.createPattern(tesela, "repeat");
      if (patron.setTransform) patron.setTransform(new DOMMatrix().scale(1.4 * s));
      ctx.fillStyle = patron;
      ctx.fillRect(x, y, w, h);
    }
  },
  estrellas: { nombre: "Estrellas", pintar: esparcir(DIBUJITOS.estrellas, { lado: 74, tam: [0.06, 0.24], quedan: 0.74 }) },
  hojas: { nombre: "Hojas", pintar: esparcir(DIBUJITOS.hojas, { giro: 3 }) },
  petalos: { nombre: "Pétalos", pintar: esparcir(DIBUJITOS.petalos, { lado: 92, tam: [0.1, 0.2], giro: 3 }) },
  hibiscos: { nombre: "Hibiscos", pintar: esparcir(DIBUJITOS.hibiscos, { lado: 190, tam: [0.2, 0.36], quedan: 0.8, giro: 3 }) },
  llamas: { nombre: "Llamas", pintar: esparcir(DIBUJITOS.llamas, { giro: 0.3 }) },
  olas: { nombre: "Olas y burbujas", pintar: esparcir(DIBUJITOS.olas, { giro: 0.3 }) },
  burbujas: { nombre: "Burbujas", pintar: esparcir(DIBUJITOS.burbujas, { lado: 84, tam: [0.12, 0.34] }) },
  copos: { nombre: "Copos", pintar: esparcir(DIBUJITOS.copos, { tam: [0.12, 0.27] }) },
  rayos: { nombre: "Rayos", pintar: esparcir(DIBUJITOS.rayos, { lado: 120, tam: [0.16, 0.3], giro: 0.5 }) },
  pokeballs: { nombre: "Poké Balls", pintar: esparcir(DIBUJITOS.pokeballs, { lado: 130, tam: [0.2, 0.3], giro: 0.7 }) },
  gotas: { nombre: "Gotas", pintar: esparcir(DIBUJITOS.gotas, { giro: 0.12 }) },
  corazones: { nombre: "Corazones", pintar: esparcir(DIBUJITOS.corazones, { tam: [0.12, 0.24], giro: 0.4 }) },
  calaveras: { nombre: "Calaveras", pintar: esparcir(DIBUJITOS.calaveras, { lado: 130, tam: [0.14, 0.22], giro: 0.4 }) },
  glifos: { nombre: "Grabados", pintar: esparcir(DIBUJITOS.glifos, { lado: 104, tam: [0.2, 0.27], quedan: 0.86, giro: 0.1 }) },
  manchas: { nombre: "Salpicaduras", pintar: esparcir(DIBUJITOS.manchas, { lado: 230, tam: [0.16, 0.36], quedan: 0.75, giro: 3 }) },
  confeti: { nombre: "Confeti", pintar: esparcir(DIBUJITOS.confeti, { lado: 62, tam: [0.12, 0.24], giro: 3 }) },
  focos: { nombre: "overlay|Escenario", pintar: focos },
  pizarron: { nombre: "Apuntes de tiza", pintar: pizarron, fuente: "rotulador" },
  mapa: { nombre: "Mapa antiguo", pintar: mapa },
  horizonte: { nombre: "Horizonte", pintar: horizonte },
  vidriera: { nombre: "Cristales emplomados", pintar: vidriera },
  gruta: { nombre: "Roca y gemas", pintar: gruta },
  escritorio: { nombre: "Iconos de PC", pintar: escritorio },
  plano: { nombre: "Plano de metro", pintar: plano },
  recortes: { nombre: "Paisaje de papel", pintar: recortes }
};

// Los estampados de los overlays de antes
const DE_ANTES = { bosque: "hojas", noche: "estrellas", fuego: "llamas", mar: "olas", nieve: "copos" };
export const texturaDe = (id) => (TEXTURAS[id] ? id : DE_ANTES[id] || "");

export function pintarTextura(ctx, id, x, y, w, h, { color = "#ffffff", alfa = 1, escala = 1 } = {}) {
  const textura = TEXTURAS[texturaDe(id)];
  if (!textura || alfa <= 0 || w <= 1 || h <= 1) return;
  if (textura.fuente) usarFuente(textura.fuente);
  ctx.save();
  ctx.globalAlpha *= Math.max(0, Math.min(1, alfa));
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  try {
    textura.pintar(ctx, x, y, w, h, Math.max(0.4, Math.min(6, escala || 1)), color);
  } finally {
    ctx.restore();
  }
}
