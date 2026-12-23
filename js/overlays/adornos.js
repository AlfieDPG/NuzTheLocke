// ---------- Overlays: los adornos ----------
//
// Dibujos que pisan los bordes de una pieza (el marco del juego, la cámara, un recuadro...), como los
// de los marcos de foto: lianas, nieve amontonada, cinta adhesiva, remaches, cristales... Todos hechos
// por código, en colores lisos con su borde más oscuro.
//
//   pintarAdorno(ctx, id, x, y, w, h, { color, color2, tamano })
//     color y color2: solo los usan los que no tienen colores propios («conColor»). tamano: 1, el normal.

import { oscuro, claro, conAlfa, sombrear, azarDe as azarFijo } from "./colores.js";
import { trazar, poligono } from "./formas.js";
import { coser } from "./acabados.js";

const DOS_PI = Math.PI * 2;

// ---------- Los de siempre ----------

// Una forma lisa con su borde más oscuro (y, si es grande, su costura por el medio)
function pieza(ctx, trazar, relleno, borde, grosor) {
  trazar();
  ctx.fillStyle = relleno;
  ctx.fill();
  ctx.lineJoin = "round";
  ctx.lineWidth = grosor;
  ctx.strokeStyle = borde;
  ctx.stroke();
}

// Una hoja que apunta hacia «angulo» (0 = arriba), con su nervio cosido
function hoja(ctx, x, y, angulo, tam, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angulo);
  pieza(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(tam * 0.55, -tam * 0.35, tam * 0.45, -tam * 0.9, 0, -tam * 1.25);
    ctx.bezierCurveTo(-tam * 0.45, -tam * 0.9, -tam * 0.55, -tam * 0.35, 0, 0);
    ctx.closePath();
  }, color, "#1f4d1c", Math.max(1, tam * 0.12));
  ctx.beginPath();
  ctx.moveTo(0, -tam * 0.2);
  ctx.lineTo(0, -tam * 1.0);
  coser(ctx, Math.max(0.8, tam * 0.07), "rgba(255, 255, 255, 0.5)");
  ctx.restore();
}

function flor(ctx, x, y, r) {
  ctx.save();
  ctx.translate(x, y);
  for (let i = 0; i < 5; i++) {
    const a = (i * Math.PI * 2) / 5 - Math.PI / 2;
    pieza(ctx, () => {
      ctx.beginPath();
      ctx.arc(Math.cos(a) * r * 0.85, Math.sin(a) * r * 0.85, r * 0.62, 0, Math.PI * 2);
    }, "#ff8fbf", "#b8406f", Math.max(1, r * 0.14));
  }
  pieza(ctx, () => {
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.5, 0, Math.PI * 2);
  }, "#ffe14d", "#b8961e", Math.max(1, r * 0.12));
  ctx.restore();
}

// Un tallo ondulado de (x0, y0) a (x1, y1)
function tallo(ctx, puntos, ancho) {
  const trazar = () => {
    ctx.beginPath();
    puntos.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
  };
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  trazar();
  ctx.lineWidth = ancho + Math.max(2, ancho * 0.5);
  ctx.strokeStyle = "#1f4d1c";
  ctx.stroke();
  trazar();
  ctx.lineWidth = ancho;
  ctx.strokeStyle = "#3f9142";
  ctx.stroke();
}

const VERDES = ["#5bb84a", "#8bc34a", "#4a9a40"];

function bosque(ctx, x, y, w, h, u, azar) {
  // La liana de arriba, de punta a punta, con hojas a un lado y a otro y dos flores
  const puntos = [];
  const fase = azar() * 6;
  for (let px = x + u * 1.2; px <= x + w - u * 1.2; px += u * 0.5) {
    puntos.push([px, y + u * 0.25 + Math.sin(fase + (px - x) / (u * 2.2)) * u * 0.35]);
  }
  // Las que cuelgan, cerca de las esquinas
  const colgantes = [[x + u * 1.3, Math.min(h * 0.18, u * 5)], [x + w - u * 1.3, Math.min(h * 0.12, u * 3.5)]];
  for (const [cx, largo] of colgantes) {
    const tramo = [];
    for (let py = y; py <= y + largo; py += u * 0.5) tramo.push([cx + Math.sin((py - y) / (u * 1.6) + fase) * u * 0.25, py]);
    tallo(ctx, tramo, u * 0.26);
    tramo.forEach(([px, py], i) => {
      if (i < 2 || i % 3) return;
      const izquierda = (i / 3) % 2 < 1;
      hoja(ctx, px, py, izquierda ? -2.2 : 2.2, u * 0.75, VERDES[i % VERDES.length]);
    });
    const [fx, fy] = tramo[tramo.length - 1];
    hoja(ctx, fx, fy, Math.PI, u * 0.8, "#8bc34a");
  }
  tallo(ctx, puntos, u * 0.32);
  puntos.forEach(([px, py], i) => {
    if (i % 3 !== 1) return;
    const arriba = (i / 3) % 2 < 1;
    hoja(ctx, px, py, arriba ? -0.9 + azar() * 0.4 : Math.PI - 0.9 + azar() * 0.4, u * (0.8 + azar() * 0.25), VERDES[i % VERDES.length]);
  });
  for (const donde of [0.27, 0.71]) {
    const [px, py] = puntos[Math.floor((puntos.length - 1) * donde)] || [];
    if (px !== undefined) flor(ctx, px, py, u * 0.5);
  }
}

function estrella(ctx, x, y, r) {
  pieza(ctx, () => {
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4 - Math.PI / 2;
      const d = i % 2 ? r * 0.4 : r;
      ctx.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
    }
    ctx.closePath();
  }, "#ffe58a", "#b8912a", Math.max(1, r * 0.16));
}

function noche(ctx, x, y, w, h, u, azar) {
  // La luna creciente, en la esquina de arriba a la derecha
  const r = u * 1.3;
  const cx = x + w - u * 1.5;
  const cy = y + u * 0.5;
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  const media = () => {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2, false);
    ctx.arc(cx + r * 0.5, cy - r * 0.25, r * 0.82, 0, Math.PI * 2, true);
  };
  media();
  ctx.fillStyle = "#ffe27a";
  ctx.fill();
  ctx.lineWidth = Math.max(2, r * 0.2);
  ctx.strokeStyle = "#b89a2e";
  ctx.stroke();
  ctx.restore();
  // Estrellas por los bordes de arriba y de abajo
  for (const [fila, desde, hasta] of [[y + u * 0.15, x + u * 1.5, x + w - u * 3.4], [y + h - u * 0.15, x + u * 1.5, x + w - u * 1.5]]) {
    for (let px = desde + azar() * u * 2; px < hasta; px += u * (4 + azar() * 3)) {
      estrella(ctx, px, fila + (azar() - 0.5) * u * 0.5, u * (0.4 + azar() * 0.35));
    }
  }
}

function llama(ctx, x, y, alto, ancho) {
  pieza(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(x - ancho, y);
    ctx.quadraticCurveTo(x - ancho, y - alto * 0.55, x, y - alto);
    ctx.quadraticCurveTo(x + ancho, y - alto * 0.55, x + ancho, y);
    ctx.closePath();
  }, "#ff7b2c", "#a3321a", Math.max(1, ancho * 0.22));
  ctx.beginPath();
  ctx.moveTo(x - ancho * 0.5, y);
  ctx.quadraticCurveTo(x - ancho * 0.5, y - alto * 0.3, x, y - alto * 0.55);
  ctx.quadraticCurveTo(x + ancho * 0.5, y - alto * 0.3, x + ancho * 0.5, y);
  ctx.closePath();
  ctx.fillStyle = "#ffd45c";
  ctx.fill();
}

function fuego(ctx, x, y, w, h, u, azar) {
  // Llamas que suben del borde de arriba, cerca de las dos esquinas
  const tramo = Math.min(w * 0.24, u * 12);
  for (const [desde, hasta] of [[x + u * 0.8, x + u * 0.8 + tramo], [x + w - u * 0.8 - tramo, x + w - u * 0.8]]) {
    const cuantas = Math.max(2, Math.round((hasta - desde) / (u * 1.1)));
    for (let i = 0; i <= cuantas; i++) {
      const px = desde + ((hasta - desde) * i) / cuantas;
      const centro = 1 - Math.abs(i / cuantas - 0.5) * 1.2;
      llama(ctx, px, y + u * 0.45, u * (0.8 + centro * 0.7 + azar() * 0.3), u * 0.5);
    }
  }
}

function burbuja(ctx, x, y, r) {
  pieza(ctx, () => {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
  }, "rgba(200, 235, 255, 0.35)", "#d4f0ff", Math.max(1, r * 0.16));
  ctx.beginPath();
  ctx.arc(x - r * 0.3, y - r * 0.3, r * 0.28, Math.PI, Math.PI * 1.6);
  ctx.lineWidth = Math.max(1, r * 0.14);
  ctx.strokeStyle = "#ffffff";
  ctx.stroke();
}

function mar(ctx, x, y, w, h, u, azar) {
  // Olas por el borde de abajo, de punta a punta
  const base = y + h - u * 0.15;
  const paso = u * 1.8;
  const cuantas = Math.max(1, Math.floor((w - u * 1.2) / paso));
  const empieza = x + (w - cuantas * paso) / 2;
  for (let i = 0; i < cuantas; i++) {
    const cx = empieza + paso * (i + 0.5);
    const r = paso * 0.55;
    pieza(ctx, () => {
      ctx.beginPath();
      ctx.moveTo(cx - r, base);
      ctx.bezierCurveTo(cx - r, base - r * 1.1, cx + r * 0.6, base - r * 1.25, cx + r * 0.75, base - r * 0.45);
      ctx.quadraticCurveTo(cx + r * 0.2, base - r * 0.7, cx + r * 0.05, base - r * 0.2);
      ctx.lineTo(cx + r, base);
      ctx.closePath();
    }, "#6cc6ee", "#1b5a85", Math.max(1, u * 0.14));
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.55, base - r * 0.55);
    ctx.quadraticCurveTo(cx - r * 0.1, base - r * 1.0, cx + r * 0.45, base - r * 0.8);
    coser(ctx, Math.max(1, u * 0.1), "rgba(255, 255, 255, 0.85)");
  }
  // Burbujas en la esquina de arriba a la derecha
  const bx = x + w - u * 1.4;
  const by = y + u * 1.2;
  [[0, 0, 0.7], [-1.3, 0.9, 0.45], [-0.4, 1.9, 0.35], [-2.1, -0.1, 0.3]].forEach(([dx, dy, r]) => burbuja(ctx, bx + dx * u, by + dy * u, r * u * (0.9 + azar() * 0.2)));
}

function copo(ctx, x, y, r) {
  ctx.save();
  ctx.translate(x, y);
  ctx.lineCap = "round";
  for (const [color, grosor] of [["#7fa6bd", r * 0.32], ["#ffffff", r * 0.18]]) {
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(1, grosor);
    for (let i = 0; i < 6; i++) {
      ctx.save();
      ctx.rotate((i * Math.PI) / 3);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -r);
      ctx.moveTo(0, -r * 0.6);
      ctx.lineTo(-r * 0.25, -r * 0.82);
      ctx.moveTo(0, -r * 0.6);
      ctx.lineTo(r * 0.25, -r * 0.82);
      ctx.stroke();
      ctx.restore();
    }
  }
  ctx.restore();
}

function nieve(ctx, x, y, w, h, u, azar) {
  // Nieve amontonada encima del borde de arriba: bolas que se juntan en una sola pieza
  const bolas = [];
  for (let px = x + u * 0.4; px <= x + w - u * 0.4; px += u * 0.85) bolas.push([px, y + u * 0.1, u * (0.5 + azar() * 0.35)]);
  for (const [color, extra] of [["#8fb3c8", Math.max(2, u * 0.24)], ["#ffffff", 0]]) {
    ctx.fillStyle = color;
    for (const [bx, by, r] of bolas) {
      ctx.beginPath();
      ctx.arc(bx, by, r + extra / 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Copos en las esquinas de abajo
  copo(ctx, x + u * 1.6, y + h - u * 1.4, u * 0.9);
  copo(ctx, x + u * 3.2, y + h - u * 0.7, u * 0.55);
  copo(ctx, x + w - u * 1.6, y + h - u * 1.3, u * 0.8);
}

// ---------- Los nuevos ----------

// Una forma de ./formas.js con su borde
function figura(ctx, id, x, y, w, h, relleno, borde, grosor, giro = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(giro);
  pieza(ctx, () => {
    ctx.beginPath();
    trazar(ctx, id, -w / 2, -h / 2, w, h, 0);
  }, relleno, borde, grosor);
  ctx.restore();
}

// Lo mismo en las esquinas que se digan: dibujar(ctx) con el origen en la esquina y hacia dentro en positivo
function enEsquinas(ctx, x, y, w, h, cuales, dibujar) {
  const todas = { ai: [x, y, 1, 1], ad: [x + w, y, -1, 1], bi: [x, y + h, 1, -1], bd: [x + w, y + h, -1, -1] };
  for (const cual of cuales) {
    const [px, py, sx, sy] = todas[cual];
    ctx.save();
    ctx.translate(px, py);
    ctx.scale(sx, sy);
    dibujar(ctx, cual);
    ctx.restore();
  }
}

// Cinta adhesiva en las esquinas, cada trozo a su aire
function cintas(ctx, x, y, w, h, u, azar, color) {
  for (const [px, py, giro] of [[x + u * 1.3, y + u * 1.1, -0.72], [x + w - u * 1.3, y + u * 1.1, 0.72], [x + u * 1.3, y + h - u * 1.1, 0.72], [x + w - u * 1.3, y + h - u * 1.1, -0.72]]) {
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(giro + (azar() - 0.5) * 0.2);
    const an = u * (5.4 + azar());
    const al = u * 1.9;
    ctx.beginPath();
    trazar(ctx, "celo", -an / 2, -al / 2, an, al);
    sombrear(ctx, "rgba(0, 0, 0, 0.3)", u * 0.4, 0, u * 0.14);
    ctx.fillStyle = conAlfa(color, 0.86);
    ctx.fill();
    ctx.shadowColor = "transparent";
    ctx.clip();
    ctx.fillStyle = "rgba(255, 255, 255, 0.24)";
    for (let i = -an / 2; i < an / 2; i += u * 0.9) ctx.fillRect(i, -al / 2, u * 0.36, al);
    ctx.restore();
  }
}

function rayos(ctx, x, y, w, h, u, azar, color) {
  const borde = oscuro(color, 0.55);
  for (const [px, py, t, giro] of [
    [x + w - u * 0.8, y + u * 1.2, 5.4, 0.22], [x + w - u * 4, y + u * 0.2, 3, -0.15],
    [x + u * 0.8, y + h - u * 1.2, 5.4, 0.22], [x + u * 4, y + h - u * 0.2, 3, 0.4]
  ]) figura(ctx, "rayo", px, py, u * t * 0.62, u * t, color, borde, Math.max(2, u * 0.26), giro);
  // Chispas
  ctx.strokeStyle = claro(color, 0.5);
  ctx.lineWidth = Math.max(1.5, u * 0.16);
  ctx.lineCap = "round";
  ctx.beginPath();
  for (const [cx, cy] of [[x + w - u * 0.8, y + u * 1.2], [x + u * 0.8, y + h - u * 1.2]]) {
    for (let i = 0; i < 9; i++) {
      const a = azar() * DOS_PI;
      const d = u * (3 + azar());
      ctx.moveTo(cx + Math.cos(a) * d, cy + Math.sin(a) * d);
      ctx.lineTo(cx + Math.cos(a) * (d + u * 0.8), cy + Math.sin(a) * (d + u * 0.8));
    }
  }
  ctx.stroke();
}

function florDeCerezo(ctx, x, y, r, giro, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(giro);
  for (let i = 0; i < 5; i++) {
    ctx.save();
    ctx.rotate((i * DOS_PI) / 5);
    pieza(ctx, () => {
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(-r * 0.75, -r * 0.35, -r * 0.5, -r * 1.05, -r * 0.12, -r);
      ctx.lineTo(0, -r * 0.8);
      ctx.lineTo(r * 0.12, -r);
      ctx.bezierCurveTo(r * 0.5, -r * 1.05, r * 0.75, -r * 0.35, 0, 0);
      ctx.closePath();
    }, color, "#c25f86", Math.max(1, r * 0.09));
    ctx.restore();
  }
  ctx.fillStyle = "#d4447a";
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.2, 0, DOS_PI);
  ctx.fill();
  ctx.restore();
}

// Una rama de cerezo que entra por una esquina y pétalos que caen
function sakura(ctx, x, y, w, h, u, azar) {
  const rama = (ox, oy, sx, largo) => {
    const p = (a, b) => [ox + a * u * sx, oy + b * u];
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    for (const [color, extra] of [["#43261f", u * 0.3], ["#7a4a3a", 0]]) {
      ctx.strokeStyle = color;
      for (const [grosor, ...puntos] of [[0.62, [-0.6, 1.4], [largo * 0.35, 0.1], [largo * 0.7, 0.5], [largo, -0.4]], [0.36, [largo * 0.3, 0.2], [largo * 0.42, 1.5], [largo * 0.5, 2.1]], [0.32, [largo * 0.66, 0.4], [largo * 0.8, 1.3], [largo * 0.92, 1.5]]]) {
        ctx.beginPath();
        ctx.lineWidth = grosor * u + extra;
        const [a, b, c, d] = puntos.map(([m, n]) => p(m, n));
        ctx.moveTo(...a);
        if (d) ctx.bezierCurveTo(...b, ...c, ...d);
        else ctx.quadraticCurveTo(...b, ...c);
        ctx.stroke();
      }
    }
    for (const [a, b, r] of [[0.4, 0.8, 1.15], [largo * 0.32, 0, 1], [largo * 0.5, 2.1, 0.95], [largo * 0.62, 0.2, 1.2], [largo * 0.92, 1.5, 0.8], [largo, -0.4, 0.95], [largo * 0.16, 0.9, 0.7]]) {
      florDeCerezo(ctx, ...p(a, b), u * r, azar() * 6, azar() < 0.5 ? "#ffc4d9" : "#ffdbe7");
    }
  };
  rama(x, y, 1, Math.min(13, (w / u) * 0.4));
  if (w > u * 26) rama(x + w, y + h - u * 0.6, -1, 8);
  for (let i = 0; i < 7; i++) {
    ctx.save();
    ctx.translate(x + w * (0.45 + azar() * 0.55), y + u * (azar() * 1.6 - 0.8));
    ctx.rotate(azar() * 6);
    ctx.fillStyle = "#ffb3cd";
    ctx.beginPath();
    trazar(ctx, "gota", -u * 0.22, -u * 0.34, u * 0.44, u * 0.68);
    ctx.fill();
    ctx.restore();
  }
}

// Racimos de cristales que crecen en dos esquinas
function cristales(ctx, x, y, w, h, u, azar, color, color2) {
  const uno = (px, py, giro, alto, ancho, tono) => {
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(giro);
    const a = ancho / 2;
    const cima = alto * 0.76;
    pieza(ctx, () => {
      ctx.beginPath();
      poligono(ctx, [[-a, 0], [-a, -cima], [0, -alto], [a, -cima], [a, 0], [0, ancho * 0.4]], 0);
    }, tono, oscuro(tono, 0.55), Math.max(1.5, u * 0.16));
    ctx.fillStyle = "rgba(255, 255, 255, 0.5)";
    ctx.beginPath();
    poligono(ctx, [[-a, 0], [-a, -cima], [0, -alto], [-a * 0.2, -cima], [-a * 0.2, ancho * 0.2]], 0);
    ctx.fill();
    ctx.fillStyle = conAlfa(oscuro(tono, 0.5), 0.35);
    ctx.beginPath();
    poligono(ctx, [[a, 0], [a, -cima], [a * 0.35, -cima * 0.94], [a * 0.35, ancho * 0.25]], 0);
    ctx.fill();
    ctx.restore();
  };
  enEsquinas(ctx, x, y, w, h, ["bi", "ad"], () => {
    // Dentro de la esquina, y crece hacia dentro: las puntas salen en abanico
    for (const [px, py, giro, alto, ancho, cual] of [
      [2.6, 0.2, 2.2, 3.4, 1.1, 1], [0.2, 2.6, 2.6, 3.4, 1.1, 0], [1.6, 0.4, 2.05, 5, 1.4, 0], [0.4, 1.6, 2.72, 5, 1.4, 1], [0.8, 0.8, 2.38, 6.4, 1.8, 0]
    ]) uno(px * u, py * u, giro, alto * u * (0.92 + azar() * 0.16), ancho * u, cual ? color2 : color);
  });
}

// Pintura (o baba) que gotea del borde de arriba
function goteo(ctx, x, y, w, h, u, azar, color) {
  const base = y + u * 0.7;
  const gotas = [];
  for (let px = x - u * 0.2; px < x + w - u;) {
    const an = u * (1.1 + azar() * 1.3);
    gotas.push([px, an, u * (azar() < 0.3 ? 1.8 + azar() * 1.8 : 0.4 + azar() * 1.1)]);
    px += an + u * 0.55;
  }
  pieza(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(x - u * 0.3, y - u * 0.35);
    ctx.lineTo(x - u * 0.3, base);
    for (const [px, an, largo] of gotas) {
      const r = an / 2;
      const hasta = Math.min(x + w + u * 0.3, px + an);
      ctx.lineTo(px, base);
      ctx.lineTo(px, base + largo);
      ctx.arc(px + r, base + largo, r, Math.PI, 0, true);
      ctx.lineTo(hasta, base + u * 0.25);
      ctx.quadraticCurveTo(px + an + u * 0.27, base - u * 0.2, px + an + u * 0.55, base + u * 0.1);
    }
    ctx.lineTo(x + w + u * 0.3, base);
    ctx.lineTo(x + w + u * 0.3, y - u * 0.35);
    ctx.closePath();
  }, color, oscuro(color, 0.5), Math.max(1.5, u * 0.2));
  ctx.fillStyle = "rgba(255, 255, 255, 0.55)";
  for (const [px, an, largo] of gotas) {
    ctx.beginPath();
    ctx.ellipse(px + an * 0.3, base + largo, an * 0.1, an * 0.24, 0, 0, DOS_PI);
    ctx.fill();
  }
}

// Remaches de metal a lo largo del borde
function remaches(ctx, x, y, w, h, u, azar, color) {
  const uno = (px, py) => {
    const r = u * 0.46;
    const tono = ctx.createRadialGradient(px - r * 0.3, py - r * 0.4, r * 0.1, px, py, r);
    tono.addColorStop(0, claro(color, 0.75));
    tono.addColorStop(0.6, color);
    tono.addColorStop(1, oscuro(color, 0.45));
    ctx.beginPath();
    ctx.arc(px, py + r * 0.22, r * 1.1, 0, DOS_PI);
    ctx.fillStyle = "rgba(0, 0, 0, 0.4)";
    ctx.fill();
    ctx.beginPath();
    ctx.arc(px, py, r, 0, DOS_PI);
    ctx.fillStyle = tono;
    ctx.fill();
  };
  const m = u * 0.5;
  const enLargo = Math.max(1, Math.round(w / (u * 9)));
  const enAlto = Math.max(1, Math.round(h / (u * 9)));
  for (let i = 0; i <= enLargo; i++) for (const py of [y + m, y + h - m]) uno(x + m + ((w - m * 2) * i) / enLargo, py);
  for (let i = 1; i < enAlto; i++) for (const px of [x + m, x + w - m]) uno(px, y + m + ((h - m * 2) * i) / enAlto);
}

// Cantoneras labradas
function esquinas(ctx, x, y, w, h, u, azar, color, color2) {
  enEsquinas(ctx, x, y, w, h, ["ai", "ad", "bi", "bd"], () => {
    const borde = oscuro(color, 0.6);
    const g = Math.max(1.5, u * 0.18);
    pieza(ctx, () => {
      ctx.beginPath();
      ctx.moveTo(-u * 0.5, -u * 0.5);
      ctx.lineTo(u * 5, -u * 0.5);
      ctx.quadraticCurveTo(u * 4.4, u * 0.5, u * 3.2, u * 0.6);
      ctx.bezierCurveTo(u * 2.6, u * 0.6, u * 2.6, u * 1.4, u * 1.9, u * 1.9);
      ctx.bezierCurveTo(u * 1.4, u * 2.6, u * 0.6, u * 2.6, u * 0.6, u * 3.2);
      ctx.quadraticCurveTo(u * 0.5, u * 4.4, -u * 0.5, u * 5);
      ctx.closePath();
    }, color, borde, g);
    ctx.strokeStyle = claro(color, 0.6);
    ctx.lineWidth = g * 0.8;
    ctx.beginPath();
    ctx.moveTo(u * 4.1, -u * 0.05);
    ctx.lineTo(-u * 0.05, -u * 0.05);
    ctx.lineTo(-u * 0.05, u * 4.1);
    ctx.stroke();
    figura(ctx, "rombo", u * 0.95, u * 0.95, u * 1.3, u * 1.3, color2, oscuro(color2, 0.55), g);
    ctx.fillStyle = "rgba(255, 255, 255, 0.7)";
    ctx.beginPath();
    ctx.arc(u * 0.78, u * 0.72, u * 0.14, 0, DOS_PI);
    ctx.fill();
  });
}

function garras(ctx, x, y, w, h, u, azar, color) {
  for (const [px, py, t, giro] of [[x + w - u * 1.4, y + u * 1.6, 6.4, 0.15], [x + u * 1.2, y + h - u * 1.4, 5, 0.1]]) {
    figura(ctx, "garras", px, py, u * t, u * t, color, oscuro(color, 0.72), Math.max(1.5, u * 0.16), giro);
  }
}

// Flores de hibisco con sus hojas en dos esquinas
function hibisco(ctx, x, y, w, h, u, azar, color, color2) {
  const una = (px, py, r, giro, tono) => {
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(giro);
    for (let i = 0; i < 5; i++) {
      ctx.save();
      ctx.rotate((i * DOS_PI) / 5);
      pieza(ctx, () => {
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.bezierCurveTo(-r * 0.8, -r * 0.35, -r * 0.62, -r * 1.12, -r * 0.08, -r);
        ctx.bezierCurveTo(r * 0.5, -r * 1.16, r * 0.82, -r * 0.4, 0, 0);
        ctx.closePath();
      }, tono, oscuro(tono, 0.5), Math.max(1.5, r * 0.08));
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.2);
      ctx.lineTo(0, -r * 0.72);
      ctx.lineWidth = Math.max(1, r * 0.06);
      ctx.strokeStyle = conAlfa(oscuro(tono, 0.4), 0.6);
      ctx.stroke();
      ctx.restore();
    }
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(r * 0.3, -r * 0.3, r * 0.42, -r * 0.74);
    ctx.lineWidth = r * 0.16;
    ctx.strokeStyle = "#ffe07a";
    ctx.stroke();
    ctx.fillStyle = "#ff9d3b";
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.arc(r * (0.4 + (i % 2) * 0.12), -r * (0.5 + i * 0.08), r * 0.07, 0, DOS_PI);
      ctx.fill();
    }
    ctx.restore();
  };
  enEsquinas(ctx, x, y, w, h, ["ai", "bd"], () => {
    for (const [px, py, giro, tam] of [[3.6, 0.4, 1.9, 3], [0.4, 3.6, 2.8, 3], [2.2, 0, 1.3, 2.6], [0, 2.2, 3.4, 2.6], [1.8, 1.8, 2.35, 3]]) hoja(ctx, px * u, py * u, giro, tam * u, VERDES[Math.floor(azar() * 3)]);
    una(u * 3.3, u * 0.7, u * 1.7, 0.6, color2);
    una(u * 0.8, u * 3.2, u * 1.5, 2, color2);
    una(u * 1.1, u * 1, u * 2.4, 0.2, color);
  });
}

// Estallidos de cómic
function estallidos(ctx, x, y, w, h, u, azar, color, color2) {
  const g = Math.max(2.5, u * 0.3);
  for (const [px, py, t] of [[x + w - u * 0.6, y + u * 0.6, 5.6], [x + u * 0.6, y + h - u * 0.6, 4.8]]) {
    figura(ctx, "estallido", px, py, u * t * 1.15, u * t, color, "#141110", g, 0.2);
    figura(ctx, "estallido", px, py, u * t * 0.72, u * t * 0.62, color2, "#141110", g * 0.7, -0.1);
  }
  ctx.strokeStyle = "#141110";
  ctx.lineCap = "round";
  ctx.lineWidth = g;
  ctx.beginPath();
  for (let i = 0; i < 3; i++) {
    ctx.moveTo(x + u * (0.5 + i * 0.95), y - u * 0.4);
    ctx.lineTo(x + u * (0.1 + i * 0.7), y - u * (1.5 - i * 0.22));
  }
  ctx.stroke();
}

// Fuegos fatuos
function fantasmas(ctx, x, y, w, h, u, azar, color) {
  for (const [px, py, t] of [[x + u * 1.1, y + h - u * 0.4, 1], [x + u * 3.6, y + h + u * 0.1, 0.6], [x + w - u * 1.1, y + u * 0.7, 0.9], [x + w - u * 3.6, y + u * 0.1, 0.55], [x + w * 0.56, y + u * 0.05, 0.42]]) {
    const r = u * 1.5 * t;
    const brillo = ctx.createRadialGradient(px, py, 0, px, py, r * 3);
    brillo.addColorStop(0, conAlfa(color, 0.6));
    brillo.addColorStop(1, conAlfa(color, 0));
    ctx.fillStyle = brillo;
    ctx.fillRect(px - r * 3, py - r * 3, r * 6, r * 6);
    ctx.save();
    ctx.translate(px, py);
    ctx.scale(azar() < 0.5 ? -1 : 1, 1);
    pieza(ctx, () => {
      ctx.beginPath();
      ctx.moveTo(-r * 0.86, r * 0.15);
      ctx.bezierCurveTo(-r, -r * 0.9, -r * 0.1, -r, r * 0.35, -r * 2);
      ctx.bezierCurveTo(r * 0.45, -r * 1.3, r * 1.1, -r * 0.7, r * 0.86, r * 0.2);
      ctx.bezierCurveTo(r * 0.7, r * 1.05, -r * 0.7, r * 1.05, -r * 0.86, r * 0.15);
      ctx.closePath();
    }, color, oscuro(color, 0.6), Math.max(1.5, r * 0.12));
    ctx.fillStyle = claro(color, 0.72);
    ctx.beginPath();
    ctx.ellipse(0, r * 0.2, r * 0.46, r * 0.5, 0, 0, DOS_PI);
    ctx.fill();
    ctx.fillStyle = oscuro(color, 0.8);
    for (const lado of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(lado * r * 0.2, r * 0.12, r * 0.085, r * 0.17, 0, 0, DOS_PI);
      ctx.fill();
    }
    ctx.restore();
  }
}

// Franjas de obra en dos esquinas y una placa
function peligro(ctx, x, y, w, h, u, azar, color) {
  enEsquinas(ctx, x, y, w, h, ["ai", "bd"], () => {
    const forma = () => {
      ctx.beginPath();
      poligono(ctx, [[-u * 0.4, -u * 0.4], [u * 8, -u * 0.4], [u * 6.7, u * 0.9], [u * 0.9, u * 0.9], [u * 0.9, u * 6.7], [-u * 0.4, u * 8]], 0);
    };
    pieza(ctx, forma, "#17151a", "#17151a", Math.max(2, u * 0.24));
    ctx.save();
    forma();
    ctx.clip();
    ctx.fillStyle = color;
    for (let i = -10; i < 12; i++) {
      ctx.beginPath();
      poligono(ctx, [[i * u * 1.5, -u], [i * u * 1.5 + u * 0.75, -u], [i * u * 1.5 + u * 0.75 - u * 10, u * 9], [i * u * 1.5 - u * 10, u * 9]], 0);
      ctx.fill();
    }
    ctx.restore();
  });
}

// Corchetes y marcas de visor
function hud(ctx, x, y, w, h, u, azar, color, color2) {
  const g = Math.max(2, u * 0.24);
  enEsquinas(ctx, x, y, w, h, ["ai", "ad", "bi", "bd"], (c, cual) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = g * 1.6;
    ctx.lineJoin = "miter";
    ctx.beginPath();
    ctx.moveTo(-u * 0.5, u * 4);
    ctx.lineTo(-u * 0.5, u * 0.9);
    ctx.lineTo(u * 0.9, -u * 0.5);
    ctx.lineTo(u * 4, -u * 0.5);
    ctx.stroke();
    ctx.fillStyle = color2;
    if (cual === "ad" || cual === "bi") for (let i = 0; i < 5; i++) ctx.fillRect(u * (5 + i * 0.75), -u * 0.7, u * 0.4, u * 0.42);
  });
  ctx.strokeStyle = conAlfa(color, 0.8);
  ctx.lineWidth = Math.max(1, g * 0.6);
  ctx.beginPath();
  for (let i = -5; i <= 5; i++) {
    const largo = i % 5 ? u * 0.4 : u * 0.8;
    ctx.moveTo(x + w / 2 + i * u * 0.8, y + h + u * 0.1);
    ctx.lineTo(x + w / 2 + i * u * 0.8, y + h + u * 0.1 + largo);
  }
  ctx.stroke();
}

// Salpicones de espray con chorretones
function grafiti(ctx, x, y, w, h, u, azar, color, color2) {
  const manchon = (px, py, r, tono) => {
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(azar() * 6);
    ctx.fillStyle = tono;
    ctx.beginPath();
    trazar(ctx, "salpicadura", -r, -r, r * 2, r * 2);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = tono;
    for (let i = 0; i < 16; i++) {
      const a = azar() * DOS_PI;
      const d = r * (1 + azar() * 0.9);
      ctx.beginPath();
      ctx.arc(px + Math.cos(a) * d, py + Math.sin(a) * d, r * (0.02 + azar() * 0.07), 0, DOS_PI);
      ctx.fill();
    }
    for (const dx of [-0.35, 0.05, 0.4]) {
      const largo = r * (0.8 + azar() * 1.5);
      ctx.beginPath();
      ctx.roundRect(px + dx * r - r * 0.05, py, r * 0.1, largo, r * 0.05);
      ctx.arc(px + dx * r, py + largo, r * 0.09, 0, DOS_PI);
      ctx.fill();
    }
  };
  manchon(x + u * 1.4, y + u * 1, u * 3, color);
  manchon(x + w - u * 1.4, y + h - u * 1.6, u * 2.6, color2);
  // Una corona a rotulador
  ctx.save();
  ctx.translate(x + w - u * 3, y - u * 0.1);
  ctx.rotate(0.12);
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = Math.max(2.5, u * 0.36);
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.beginPath();
  [[-2, 0.8], [-2.3, -1.2], [-1, 0], [0, -1.7], [1, 0], [2.3, -1.3], [2, 0.8], [-2.1, 0.9]].forEach(([a, b], i) => (i ? ctx.lineTo(a * u, b * u) : ctx.moveTo(a * u, b * u)));
  ctx.stroke();
  ctx.restore();
}

// Bloques sueltos, como si el borde se deshiciera en píxeles
function pixeles(ctx, x, y, w, h, u, azar, color, color2) {
  const p = Math.max(5, Math.round(u * 0.8));
  enEsquinas(ctx, x, y, w, h, ["ad", "bi"], () => {
    for (let i = -1; i < 9; i++) {
      for (let j = -1; j < 9; j++) {
        const cerca = i + j;
        if (Math.min(i, j) > 1 || azar() > 1.05 - cerca * 0.12) continue;
        ctx.fillStyle = [color, color2, claro(color, 0.4)][Math.floor(azar() * 3)];
        ctx.fillRect(i * p, j * p, p, p);
      }
    }
  });
}

function telarana(ctx, x, y, w, h, u, azar, color) {
  const tejer = (r) => {
    const hilos = 6;
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(1.2, u * 0.12);
    ctx.lineCap = "round";
    ctx.beginPath();
    const punto = (i, d) => {
      const a = (i / (hilos - 1)) * (Math.PI / 2);
      return [Math.cos(a) * d - u * 0.2, Math.sin(a) * d - u * 0.2];
    };
    for (let i = 0; i < hilos; i++) {
      ctx.moveTo(-u * 0.2, -u * 0.2);
      ctx.lineTo(...punto(i, r * (i % 2 ? 0.92 : 1.06)));
    }
    for (let v = 1; v <= 5; v++) {
      const d = (r * v) / 5.4;
      ctx.moveTo(...punto(0, d));
      for (let i = 1; i < hilos; i++) ctx.quadraticCurveTo(...punto(i - 0.5, d * 0.82), ...punto(i, d));
    }
    ctx.stroke();
  };
  enEsquinas(ctx, x, y, w, h, ["ad"], () => tejer(u * 8));
  enEsquinas(ctx, x, y, w, h, ["bi"], () => tejer(u * 5));
  // Y su araña, colgando
  const ax = x + w - u * 6.4;
  const ay = y + u * 4.2;
  ctx.beginPath();
  ctx.moveTo(ax, y);
  ctx.lineTo(ax, ay);
  ctx.strokeStyle = color;
  ctx.stroke();
  ctx.lineWidth = Math.max(1.5, u * 0.14);
  ctx.strokeStyle = "#16111c";
  ctx.beginPath();
  for (const lado of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      ctx.moveTo(ax, ay + u * 0.3);
      ctx.quadraticCurveTo(ax + lado * u * (0.8 + i * 0.06), ay + u * (i * 0.32 - 0.6), ax + lado * u * (1.1 - i * 0.08), ay + u * (i * 0.52 - 0.1));
    }
  }
  ctx.stroke();
  ctx.fillStyle = "#16111c";
  ctx.beginPath();
  ctx.ellipse(ax, ay + u * 0.55, u * 0.52, u * 0.6, 0, 0, DOS_PI);
  ctx.arc(ax, ay - u * 0.02, u * 0.32, 0, DOS_PI);
  ctx.fill();
}

function pokeball(ctx, x, y, w, h, u) {
  const una = (cx, cy, r, giro) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(giro);
    const g = r * 0.14;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, DOS_PI);
    ctx.fillStyle = "#f4f1ec";
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, 0, r, Math.PI, 0);
    ctx.fillStyle = "#e23b3b";
    ctx.fill();
    ctx.fillStyle = "rgba(255, 255, 255, 0.35)";
    ctx.beginPath();
    ctx.ellipse(-r * 0.42, -r * 0.52, r * 0.24, r * 0.13, -0.7, 0, DOS_PI);
    ctx.fill();
    ctx.strokeStyle = "#201c1b";
    ctx.lineWidth = g;
    ctx.beginPath();
    ctx.moveTo(-r, 0);
    ctx.lineTo(r, 0);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, DOS_PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.3, 0, DOS_PI);
    ctx.fillStyle = "#ffffff";
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  };
  una(x + w - u * 0.6, y + h - u * 0.6, u * 1.9, -0.35);
  una(x + u * 0.5, y + u * 0.5, u * 1.4, 0.3);
}

// Banderines de fiesta colgados del borde de arriba
function banderines(ctx, x, y, w, h, u, azar, color, color2) {
  const tramos = Math.max(1, Math.round(w / (u * 26)));
  const an = w / tramos;
  for (let t = 0; t < tramos; t++) {
    const x0 = x + t * an;
    const caida = Math.min(u * 2.4, an * 0.1);
    const en = (k) => [x0 + an * k, y + 4 * caida * k * (1 - k)];
    const n = Math.max(4, Math.round(an / (u * 2.4)));
    for (let i = 0; i < n; i++) {
      const [ax, ay] = en((i + 0.1) / n);
      const [bx, by] = en((i + 0.9) / n);
      pieza(ctx, () => {
        ctx.beginPath();
        poligono(ctx, [[ax, ay], [bx, by], [(ax + bx) / 2, (ay + by) / 2 + u * 2.1]], u * 0.12);
      }, [color, color2, "#ffffff"][i % 3], "rgba(30, 20, 30, 0.55)", Math.max(1.2, u * 0.12));
    }
    ctx.beginPath();
    ctx.moveTo(...en(0));
    ctx.quadraticCurveTo(x0 + an / 2, y + caida * 2, ...en(1));
    ctx.lineWidth = Math.max(1.5, u * 0.18);
    ctx.strokeStyle = "#f7efe4";
    ctx.stroke();
  }
}

// Cuatro destellos, como de algo recién abrillantado
function destellos(ctx, x, y, w, h, u, azar, color) {
  for (const [px, py, t] of [[x + w - u * 0.7, y + u * 0.8, 4], [x + w - u * 3.4, y - u * 0.1, 1.9], [x + u * 0.7, y + h - u * 0.8, 3.4], [x + u * 3.2, y + h, 1.7], [x + u * 0.6, y + u * 0.7, 2.2]]) {
    const brillo = ctx.createRadialGradient(px, py, 0, px, py, u * t * 0.7);
    brillo.addColorStop(0, conAlfa(color, 0.7));
    brillo.addColorStop(1, conAlfa(color, 0));
    ctx.fillStyle = brillo;
    ctx.fillRect(px - u * t, py - u * t, u * t * 2, u * t * 2);
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    trazar(ctx, "destello", px - (u * t) / 2, py - (u * t) / 2, u * t, u * t);
    ctx.fill();
  }
}

// ---------- Todos ----------

export const ADORNOS = {
  bosque: { nombre: "Lianas", pintar: bosque },
  sakura: { nombre: "Cerezo", pintar: sakura },
  hibisco: { nombre: "Hibiscos", pintar: hibisco, colores: ["#ff5d73", "#ffd166"] },
  noche: { nombre: "Luna y estrellas", pintar: noche },
  destellos: { nombre: "Destellos", pintar: destellos, colores: ["#ffffff"] },
  fuego: { nombre: "Llamas", pintar: fuego },
  mar: { nombre: "Olas", pintar: mar },
  nieve: { nombre: "Nieve", pintar: nieve },
  cristales: { nombre: "Cristales", pintar: cristales, colores: ["#7fe0ff", "#c79bff"] },
  rayos: { nombre: "Rayos", pintar: rayos, colores: ["#ffd83d"] },
  esquinas: { nombre: "Cantoneras", pintar: esquinas, colores: ["#e0b04a", "#c8323c"] },
  remaches: { nombre: "Remaches", pintar: remaches, colores: ["#b9c0cb"] },
  peligro: { nombre: "Franjas de obra", pintar: peligro, colores: ["#ffc928"] },
  hud: { nombre: "Visor", pintar: hud, colores: ["#5cf2ff", "#ff5ca8"] },
  pixeles: { nombre: "Píxeles", pintar: pixeles, colores: ["#58d68d", "#2e86c1"] },
  cintas: { nombre: "Cinta adhesiva", pintar: cintas, colores: ["#f3d47c"] },
  estallidos: { nombre: "Estallidos", pintar: estallidos, colores: ["#ffd22e", "#ff4b3e"] },
  grafiti: { nombre: "Espray", pintar: grafiti, colores: ["#ff3d8b", "#27d3c3"] },
  goteo: { nombre: "Goteo", pintar: goteo, colores: ["#9b4dff"] },
  fantasmas: { nombre: "Fuegos fatuos", pintar: fantasmas, colores: ["#b77bff"] },
  telarana: { nombre: "Telaraña", pintar: telarana, colores: ["#d9d3e6"] },
  garras: { nombre: "Zarpazos", pintar: garras, colores: ["#d9342b"] },
  pokeball: { nombre: "Poké Balls", pintar: pokeball },
  banderines: { nombre: "Banderines", pintar: banderines, colores: ["#ff6b6b", "#4dabf7"] }
};

// Lo que mide el trazo de un adorno (y, con él, lo que puede salirse de la pieza)
export const unidadDe = (w, h, tamano = 1) => Math.max(8, Math.min(20, Math.min(w, h) * 0.045)) * Math.max(0.4, Math.min(4, tamano || 1));

export function pintarAdorno(ctx, id, x, y, w, h, { color = "", color2 = "", tamano = 1 } = {}) {
  const adorno = ADORNOS[id];
  if (!adorno || w < 40 || h < 40) return;
  const [c1, c2] = adorno.colores || [];
  ctx.save();
  ctx.setLineDash([]);
  try {
    adorno.pintar(ctx, x, y, w, h, unidadDe(w, h, tamano), azarFijo(w, h, 5), color || c1, color2 || c2 || color || c1);
  } finally {
    ctx.restore();
  }
}
