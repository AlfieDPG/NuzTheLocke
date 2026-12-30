// ---------- Overlays: las texturas con escena ----------
//
// Las que no repiten un dibujito: llenan la pieza entera con un sitio (un escenario con sus focos, una pizarra
// escrita, un mapa antiguo, el horizonte de los ochenta...). Las junta con las demás ./texturas.js.
//
//   uno(ctx, x, y, w, h, s, color): «s», la escala; «color», el de la textura. El recorte y la transparencia
//   general ya vienen puestos.

import { azarDe, conAlfa, claro, oscuro } from "./colores.js";
import { trazar } from "./formas.js";

const DOS_PI = Math.PI * 2;

// Pintar algo más flojo que el resto, sin perder la transparencia de la textura
function flojo(ctx, cuanto, hacer) {
  const antes = ctx.globalAlpha;
  ctx.globalAlpha = antes * cuanto;
  hacer();
  ctx.globalAlpha = antes;
}
const poli = (ctx, puntos) => {
  ctx.beginPath();
  puntos.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
  ctx.closePath();
};
const linea = (ctx, puntos) => {
  ctx.beginPath();
  puntos.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
  ctx.stroke();
};

// ---------- El escenario: cortinas al fondo y focos que se cruzan ----------

export function focos(ctx, x, y, w, h, s, color) {
  const azar = azarDe(w, h, 41);
  // Los pliegues del telón
  const p = 74 * s;
  for (let px = x - p; px < x + w + p; px += p) {
    const an = p * (0.8 + azar() * 0.4);
    const pliegue = ctx.createLinearGradient(px, 0, px + an, 0);
    pliegue.addColorStop(0, "rgba(0, 0, 0, 0.3)");
    pliegue.addColorStop(0.45, "rgba(255, 255, 255, 0.12)");
    pliegue.addColorStop(1, "rgba(0, 0, 0, 0.3)");
    ctx.fillStyle = pliegue;
    ctx.fillRect(px, y, an, h);
  }
  // Los haces, de arriba abajo, y su charco de luz
  for (const [de, a, ancho] of [[0.06, 0.34, 0.17], [0.94, 0.6, 0.18], [0.36, 0.1, 0.14], [0.66, 0.9, 0.15]]) {
    const [x0, x1, r] = [x + w * de, x + w * a, w * ancho * 0.5];
    const haz = ctx.createLinearGradient(x0, y, x1, y + h);
    haz.addColorStop(0, conAlfa(claro(color, 0.6), 0.75));
    haz.addColorStop(1, conAlfa(color, 0.04));
    ctx.fillStyle = haz;
    poli(ctx, [[x0 - 9 * s, y], [x0 + 9 * s, y], [x1 + r, y + h * 0.94], [x1 - r, y + h * 0.94]]);
    ctx.fill();
    ctx.save();
    ctx.translate(x1, y + h * 0.94);
    ctx.scale(1, 0.24);
    const charco = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 1.15);
    charco.addColorStop(0, conAlfa(claro(color, 0.5), 0.7));
    charco.addColorStop(1, conAlfa(color, 0));
    ctx.fillStyle = charco;
    ctx.fillRect(-r * 1.2, -r * 1.2, r * 2.4, r * 2.4);
    ctx.restore();
  }
  // El brillo que flota
  ctx.fillStyle = claro(color, 0.7);
  for (let i = 0; i < (w * h) / (26000 * s * s); i++) {
    const r = (1 + azar() * 3.4) * s;
    flojo(ctx, 0.25 + azar() * 0.7, () => {
      ctx.beginPath();
      trazar(ctx, "destello", x + azar() * w, y + azar() * h, r * 3, r * 3);
      ctx.fill();
    });
  }
}

// ---------- La pizarra: borrones y apuntes de tiza ----------

const APUNTES = [
  // Una Poké Ball a mano
  (ctx, r) => {
    ctx.beginPath();
    ctx.arc(0, 0, r, 0.1, DOS_PI + 0.02);
    ctx.moveTo(-r, r * 0.04);
    ctx.lineTo(-r * 0.3, 0);
    ctx.moveTo(r * 0.3, -r * 0.02);
    ctx.lineTo(r, r * 0.03);
    ctx.moveTo(r * 0.29, 0);
    ctx.arc(0, 0, r * 0.29, 0, DOS_PI);
    ctx.stroke();
  },
  // Agua > fuego > planta
  (ctx, r) => {
    for (const [i, forma] of ["gota", "llama", "hoja"].entries()) {
      const a = (i / 3) * DOS_PI - Math.PI / 2;
      ctx.beginPath();
      trazar(ctx, forma, Math.cos(a) * r - r * 0.3, Math.sin(a) * r - r * 0.34, r * 0.6, r * 0.68);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, r, a + 0.55, a + 1.5);
      ctx.stroke();
      const b = a + 1.5;
      linea(ctx, [[Math.cos(b - 0.2) * r * 0.86, Math.sin(b - 0.2) * r * 0.86], [Math.cos(b) * r, Math.sin(b) * r], [Math.cos(b - 0.16) * r * 1.16, Math.sin(b - 0.16) * r * 1.16]]);
    }
  },
  // Una cuenta de daño
  (ctx, r) => {
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `${r * 0.62}px "Caveat Brush", "Baloo 2", cursive`;
    ctx.fillText("60 × 1,5 × 2", 0, -r * 0.42);
    ctx.fillText("= 180", r * 0.24, r * 0.32);
    linea(ctx, [[-r * 0.2, r * 0.68], [r * 0.86, r * 0.6]]);
  },
  // Una gráfica de niveles
  (ctx, r) => {
    linea(ctx, [[-r, -r * 0.9], [-r, r * 0.8], [r * 1.1, r * 0.8]]);
    linea(ctx, [[-r * 0.8, r * 0.6], [-r * 0.4, r * 0.3], [-r * 0.05, r * 0.36], [r * 0.4, -r * 0.3], [r * 0.95, -r * 0.8]]);
    for (const [px, py] of [[-0.4, 0.3], [-0.05, 0.36], [0.4, -0.3]]) {
      ctx.beginPath();
      ctx.arc(px * r, py * r, r * 0.07, 0, DOS_PI);
      ctx.fill();
    }
  },
  // Una estrella de un trazo
  (ctx, r) => {
    linea(ctx, Array.from({ length: 6 }, (_, i) => [Math.cos(i * 2.513 - 1.571) * r * 0.8, Math.sin(i * 2.513 - 1.571) * r * 0.8]));
  },
  // Una espada tachando otra
  (ctx, r) => {
    for (const k of [-1, 1]) {
      linea(ctx, [[-r * 0.7 * k, r * 0.8], [r * 0.66 * k, -r * 0.74]]);
      linea(ctx, [[-r * 0.72 * k, r * 0.3], [-r * 0.2 * k, r * 0.72]]);
    }
  }
];
export function pizarron(ctx, x, y, w, h, s, color) {
  const azar = azarDe(w, h, 42);
  // Los borrones de pasar el borrador
  for (let i = 0; i < Math.max(4, (w * h) / (90000 * s * s)); i++) {
    const [px, py, r] = [x + azar() * w, y + azar() * h, (70 + azar() * 170) * s];
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate((azar() - 0.5) * 0.7);
    ctx.scale(1.8, 0.42);
    const mancha = ctx.createRadialGradient(0, 0, r * 0.2, 0, 0, r);
    mancha.addColorStop(0, conAlfa(color, 0.13));
    mancha.addColorStop(1, conAlfa(color, 0));
    ctx.fillStyle = mancha;
    ctx.fillRect(-r, -r, r * 2, r * 2);
    ctx.restore();
  }
  // Los apuntes, con el trazo que se rompe como la tiza
  const lado = 210 * s;
  let cual = Math.floor(azar() * APUNTES.length);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (let py = y + lado * 0.45; py < y + h + lado * 0.3; py += lado * 0.92) {
    for (let px = x + lado * 0.45; px < x + w + lado * 0.3; px += lado) {
      const [ax, ay, ag] = [azar(), azar(), azar()];
      const apunte = APUNTES[(cual += 1) % APUNTES.length];
      ctx.save();
      ctx.translate(px + (ax - 0.5) * lado * 0.4, py + (ay - 0.5) * lado * 0.36);
      ctx.rotate((ag - 0.5) * 0.4);
      ctx.fillStyle = color;
      ctx.strokeStyle = color;
      ctx.lineWidth = 3.4 * s;
      flojo(ctx, 0.62, () => apunte(ctx, lado * 0.24));
      ctx.lineWidth = 1.6 * s;
      ctx.setLineDash([5 * s, 3 * s, 2 * s, 2 * s]);
      ctx.translate(1.2 * s, 1.4 * s);
      flojo(ctx, 0.5, () => apunte(ctx, lado * 0.24));
      ctx.restore();
    }
  }
}

// ---------- El mapa antiguo: costas, rumbos y la ruta hasta la equis ----------

export function mapa(ctx, x, y, w, h, s, color) {
  const azar = azarDe(w, h, 43);
  const lado = Math.min(w, h);
  // Los rumbos, desde dos rosas de los vientos
  ctx.lineWidth = 1.1 * s;
  for (const [cx, cy] of [[x + w * 0.24, y + h * 0.66], [x + w * 0.8, y + h * 0.24]]) {
    flojo(ctx, 0.38, () => {
      ctx.beginPath();
      for (let i = 0; i < 16; i++) {
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos((i / 16) * DOS_PI) * (w + h), cy + Math.sin((i / 16) * DOS_PI) * (w + h));
      }
      ctx.stroke();
    });
  }
  // Las islas: su costa, el agua alrededor en líneas cada vez más flojas y sus montes
  const islas = Math.max(2, Math.min(7, Math.round((w * h) / (260000 * s * s))));
  const centros = [];
  for (let k = 0; k < islas; k++) {
    const cx = x + w * ((k + 0.5) / islas) + (azar() - 0.5) * w * 0.1;
    const cy = y + h * (k % 2 ? 0.26 + azar() * 0.14 : 0.62 + azar() * 0.16);
    const r = Math.min(lado * 0.24, 130 * s) * (0.75 + azar() * 0.5);
    const fase = [azar() * 6, azar() * 6, azar() * 6, azar() * 6];
    const costa = (d) => {
      ctx.beginPath();
      for (let i = 0; i <= 72; i++) {
        const a = (i / 72) * DOS_PI;
        const m = r * (1 + 0.2 * Math.sin(a * 2 + fase[0]) + 0.13 * Math.sin(a * 3 + fase[1]) + 0.07 * Math.sin(a * 7 + fase[2]) + 0.04 * Math.sin(a * 13 + fase[3])) + d;
        ctx.lineTo(cx + Math.cos(a) * m * 1.4, cy + Math.sin(a) * m * 0.9);
      }
      ctx.closePath();
    };
    costa(0);
    flojo(ctx, 0.2, () => ctx.fill());
    ctx.lineWidth = 3.2 * s;
    ctx.stroke();
    ctx.lineWidth = 1.5 * s;
    for (const [d, alfa] of [[8, 0.6], [17, 0.4], [28, 0.22]]) {
      costa(d * s);
      flojo(ctx, alfa, () => ctx.stroke());
    }
    for (let i = 0; i < 4; i++) {
      const [mx, my, t] = [cx + (i - 1.4) * r * 0.42, cy + (azar() - 0.6) * r * 0.4, r * (0.16 + azar() * 0.1)];
      ctx.lineWidth = 2.2 * s;
      linea(ctx, [[mx - t, my + t * 0.7], [mx, my - t * 0.8], [mx + t, my + t * 0.7]]);
      ctx.lineWidth = 1.3 * s;
      linea(ctx, [[mx + t * 0.16, my - t * 0.4], [mx + t * 0.4, my + t * 0.6]]);
      linea(ctx, [[mx + t * 0.36, my - t * 0.05], [mx + t * 0.62, my + t * 0.6]]);
    }
    centros.push([cx, cy + r * 0.42]);
  }
  // La ruta, a rayitas, y la equis donde acaba
  ctx.lineWidth = 5 * s;
  ctx.lineCap = "round";
  ctx.setLineDash([15 * s, 13 * s]);
  ctx.beginPath();
  centros.forEach(([px, py], i) => {
    if (!i) return ctx.moveTo(px, py);
    const [ax, ay] = centros[i - 1];
    ctx.bezierCurveTo(ax + (px - ax) * 0.3, ay + 90 * s, ax + (px - ax) * 0.7, py - 100 * s, px, py);
  });
  ctx.stroke();
  ctx.setLineDash([]);
  const [fx, fy] = centros[centros.length - 1];
  ctx.lineWidth = 9 * s;
  linea(ctx, [[fx - 17 * s, fy - 17 * s], [fx + 17 * s, fy + 17 * s]]);
  linea(ctx, [[fx + 17 * s, fy - 17 * s], [fx - 17 * s, fy + 17 * s]]);
}

// ---------- El horizonte de los ochenta: el sol a franjas, los montes y la rejilla ----------

export function horizonte(ctx, x, y, w, h, s, color) {
  const azar = azarDe(w, h, 44);
  const suelo = y + h * 0.66;
  ctx.fillStyle = "#ffffff";
  for (let i = 0; i < (w * h) / (15000 * s * s); i++) {
    const r = (0.6 + azar() * 1.5) * s;
    flojo(ctx, 0.3 + azar() * 0.6, () => ctx.fillRect(x + azar() * w, y + azar() * (suelo - y), r * 1.6, r * 1.6));
  }
  // El sol, cortado en franjas que se ensanchan hacia abajo
  const [cx, r] = [x + w * 0.5, Math.min(w * 0.24, h * 0.42)];
  const cy = suelo - r * 0.5;
  const halo = ctx.createRadialGradient(cx, cy, r * 0.7, cx, cy, r * 1.9);
  halo.addColorStop(0, conAlfa(color, 0.55));
  halo.addColorStop(1, conAlfa(color, 0));
  ctx.fillStyle = halo;
  ctx.fillRect(x, y, w, suelo - y);
  const brasa = ctx.createLinearGradient(0, cy - r, 0, suelo);
  brasa.addColorStop(0, "#fff08a");
  brasa.addColorStop(0.45, "#ffab3d");
  brasa.addColorStop(1, color);
  ctx.save();
  ctx.beginPath();
  const cortes = 7;
  ctx.rect(x, cy - r, w, r * 0.86);
  for (let i = 0; i < cortes; i++) {
    const de = cy - r * 0.14 + (r * 0.66 * i) / cortes;
    const alto = ((r * 0.66) / cortes) * (0.82 - i * 0.09);
    ctx.rect(x, de + ((r * 0.66) / cortes - alto), w, alto);
  }
  ctx.clip();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, DOS_PI);
  ctx.fillStyle = brasa;
  ctx.fill();
  ctx.restore();
  // Los montes, a contraluz y con su filo
  for (const lado of [-1, 1]) {
    const cima = [];
    const n = 9;
    for (let i = 0; i <= n; i++) {
      const lejos = i / n;
      cima.push([lado < 0 ? x + w * 0.42 * lejos : x + w - w * 0.42 * lejos, suelo - h * (i % 2 ? 0.05 : 0.12 + azar() * 0.12) * (1 - lejos * 0.9)]);
    }
    poli(ctx, [...cima, [lado < 0 ? x : x + w, suelo]]);
    ctx.fillStyle = "rgba(24, 6, 52, 0.94)";
    ctx.fill();
    ctx.strokeStyle = conAlfa(color, 0.8);
    ctx.lineWidth = 2 * s;
    linea(ctx, cima);
  }
  // El suelo, con su rejilla que se aleja
  const piso = ctx.createLinearGradient(0, suelo, 0, y + h);
  piso.addColorStop(0, conAlfa(color, 0.5));
  piso.addColorStop(0.2, "rgba(24, 6, 52, 0.85)");
  piso.addColorStop(1, "rgba(12, 2, 30, 0.95)");
  ctx.fillStyle = piso;
  ctx.fillRect(x, suelo, w, y + h - suelo);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, suelo, w, y + h - suelo);
  ctx.clip();
  for (const [grueso, tinte] of [[6 * s, conAlfa(color, 0.22)], [1.8 * s, claro(color, 0.45)]]) {
    ctx.lineWidth = grueso;
    ctx.strokeStyle = tinte;
    ctx.beginPath();
    for (let i = -22; i <= 22; i++) {
      ctx.moveTo(cx + i * w * 0.028, suelo);
      ctx.lineTo(cx + i * w * 0.2, y + h);
    }
    for (let i = 0; i < 12; i++) {
      const py = suelo + (y + h - suelo) * (i / 11) ** 2;
      ctx.moveTo(x, py);
      ctx.lineTo(x + w, py);
    }
    ctx.stroke();
  }
  ctx.restore();
}

// ---------- La vidriera: un sol de cristales de colores con su plomo ----------

export function vidriera(ctx, x, y, w, h, s, color) {
  const azar = azarDe(w, h, 45);
  const tintes = ["#c8283f", "#e88f1f", "#1f6fc0", "#218a58", "#6b38b8", "#c7447f", "#178fa3", "#e0b332"];
  const [cx, cy] = [x + w * 0.5, y + h * 0.46];
  const tope = Math.hypot(w, h) * 0.6;
  const plomo = 7 * s;
  let dentro = Math.min(w, h) * 0.1;
  let anillo = 0;
  ctx.lineJoin = "round";
  while (dentro < tope) {
    const fuera = dentro + Math.min(w, h) * (0.13 + anillo * 0.028);
    const n = 10 + anillo * 4;
    const giro = anillo % 2 ? Math.PI / n : 0;
    for (let i = 0; i < n; i++) {
      const [a, b] = [(i / n) * DOS_PI + giro, ((i + 1) / n) * DOS_PI + giro];
      const pico = fuera + (i % 2 ? 0 : Math.min(w, h) * 0.035);
      const tinte = tintes[(i * 3 + anillo * 5 + (azar() < 0.24 ? 1 : 0)) % tintes.length];
      const [c0, s0, c1, s1, cm, sm] = [Math.cos(a), Math.sin(a), Math.cos(b), Math.sin(b), Math.cos((a + b) / 2), Math.sin((a + b) / 2)];
      poli(ctx, [[cx + c0 * dentro, cy + s0 * dentro], [cx + c0 * fuera, cy + s0 * fuera], [cx + cm * pico, cy + sm * pico], [cx + c1 * fuera, cy + s1 * fuera], [cx + c1 * dentro, cy + s1 * dentro]]);
      const luz = ctx.createRadialGradient(cx + cm * dentro, cy + sm * dentro, 0, cx + cm * dentro, cy + sm * dentro, (fuera - dentro) * 1.8);
      luz.addColorStop(0, claro(tinte, 0.34 + azar() * 0.2));
      luz.addColorStop(1, oscuro(tinte, 0.18 + azar() * 0.3));
      ctx.fillStyle = luz;
      ctx.fill();
      ctx.lineWidth = plomo;
      ctx.strokeStyle = color;
      ctx.stroke();
    }
    dentro = fuera;
    anillo += 1;
  }
  // El centro: el sol
  const r = Math.min(w, h) * 0.1;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, DOS_PI);
  const sol = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
  sol.addColorStop(0, "#fffbe0");
  sol.addColorStop(1, "#f2b52e");
  ctx.fillStyle = sol;
  ctx.fill();
  ctx.lineWidth = plomo * 1.3;
  ctx.stroke();
}

// ---------- La gruta: pared de roca con vetas y gemas ----------

export function gruta(ctx, x, y, w, h, s, color) {
  const azar = azarDe(w, h, 46);
  const p = 128 * s;
  const n = Math.ceil(w / p) + 2;
  const m = Math.ceil(h / (p * 0.72)) + 2;
  const puntos = Array.from({ length: m + 1 }, (_, j) => Array.from({ length: n + 1 }, (__, i) => [x + (i - 1 + (j % 2) * 0.5 + (azar() - 0.5) * 0.55) * p, y + (j - 1 + (azar() - 0.5) * 0.5) * p * 0.72]));
  // Las piedras: cada una con su luz de arriba y su grieta alrededor
  for (let j = 0; j < m; j++) {
    for (let i = 0; i < n; i++) {
      const cara = [puntos[j][i], puntos[j][i + 1], puntos[j + 1][i + 1], puntos[j + 1][i]];
      const luz = azar();
      poli(ctx, cara);
      ctx.fillStyle = luz > 0.5 ? `rgba(255, 235, 205, ${(luz - 0.5) * 0.3})` : `rgba(0, 0, 0, ${(0.5 - luz) * 0.55})`;
      ctx.fill();
      ctx.strokeStyle = "rgba(0, 0, 0, 0.42)";
      ctx.lineWidth = 5 * s;
      ctx.stroke();
      ctx.strokeStyle = "rgba(255, 235, 205, 0.16)";
      ctx.lineWidth = 2.4 * s;
      linea(ctx, [[cara[3][0] + 5 * s, cara[3][1] - 5 * s], [cara[0][0] + 5 * s, cara[0][1] + 5 * s], [cara[1][0] - 5 * s, cara[1][1] + 5 * s]]);
    }
  }
  // Las gemas asomando, con su brillo
  const tintes = [color, "#ff5d8f", "#ffd24d", "#59d98c", color];
  for (let i = 0; i < Math.max(3, (w * h) / (62000 * s * s)); i++) {
    const [px, py, r, tinte] = [x + azar() * w, y + azar() * h, (9 + azar() * 13) * s, tintes[Math.floor(azar() * tintes.length)]];
    const halo = ctx.createRadialGradient(px, py, 0, px, py, r * 3.4);
    halo.addColorStop(0, conAlfa(tinte, 0.5));
    halo.addColorStop(1, conAlfa(tinte, 0));
    ctx.fillStyle = halo;
    ctx.fillRect(px - r * 3.4, py - r * 3.4, r * 6.8, r * 6.8);
    const lados = Array.from({ length: 6 }, (_, k) => [px + Math.cos((k / 6) * DOS_PI + i) * r, py + Math.sin((k / 6) * DOS_PI + i) * r * 0.9]);
    poli(ctx, lados);
    ctx.fillStyle = tinte;
    ctx.fill();
    ctx.lineWidth = 2.4 * s;
    ctx.strokeStyle = oscuro(tinte, 0.6);
    ctx.stroke();
    poli(ctx, [lados[3], lados[4], [px, py]]);
    ctx.fillStyle = "rgba(255, 255, 255, 0.6)";
    ctx.fill();
    poli(ctx, [lados[0], lados[1], [px, py]]);
    ctx.fillStyle = "rgba(0, 0, 0, 0.25)";
    ctx.fill();
  }
}

// ---------- El escritorio: iconos de píxeles sobre su trama ----------

// Cada letra, un píxel: # el borde, o el relleno, + la luz, - la sombra
const ICONOS = [
  ["..####......", ".#oooo#.....", "#oooooo#####", "#++++++++++#", "#+ooooooooo#", "#+ooooooooo#", "#+ooooooooo#", "#+oooooooo-#", "#----------#", ".##########."],
  ["....####....", "..##oooo##..", ".#++oooooo#.", ".#+ooooooo#.", "#oooo##oooo#", "#####++#####", "#----##----#", ".#--------#.", ".#--------#.", "..##----##..", "....####...."],
  ["###########.", "#oo+++++o#o#", "#oo+++#+ooo#", "#oo+++#+ooo#", "#oo+++++ooo#", "#oooooooooo#", "#o++++++++o#", "#o+------+o#", "#o++++++++o#", "#o+------+o#", "############"],
  ["############", "#++++++++++#", "#+--------+#", "#+-oooo-o-+#", "#+-o--o-o-+#", "#+-oooo-o-+#", "#+--------+#", "#++++++++++#", "############", "...#oooo#...", ".##########."]
];
export function escritorio(ctx, x, y, w, h, s, color) {
  const azar = azarDe(w, h, 47);
  const punto = 4 * s;
  // La trama de fondo: un píxel sí y tres no
  flojo(ctx, 0.3, () => {
    ctx.beginPath();
    for (let py = y, fila = 0; py < y + h; py += punto * 2, fila++) for (let px = x + (fila % 2) * punto * 2; px < x + w; px += punto * 4) ctx.rect(px, py, punto, punto);
    ctx.fill();
  });
  const lado = 132 * s;
  const tintes = { "#": oscuro(color, 0.82), o: color, "+": claro(color, 0.72), "-": oscuro(color, 0.3) };
  for (let py = y + lado * 0.3; py < y + h; py += lado) {
    for (let px = x + lado * 0.3; px < x + w; px += lado) {
      const icono = ICONOS[Math.floor(azar() * ICONOS.length)];
      if (azar() < 0.3) continue;
      flojo(ctx, 0.85, () => {
        icono.forEach((fila, j) => [...fila].forEach((que, i) => {
          if (que === ".") return;
          ctx.fillStyle = tintes[que];
          ctx.fillRect(Math.round(px + i * punto), Math.round(py + j * punto), Math.ceil(punto), Math.ceil(punto));
        }));
        // (su nombre, en dos rayitas)
        ctx.fillStyle = tintes["+"];
        ctx.fillRect(px - punto, py + punto * 13, punto * (9 + Math.floor(azar() * 5)), punto);
        ctx.fillRect(px + punto * 2, py + punto * 15, punto * 7, punto);
      });
    }
  }
}

// ---------- El plano del metro ----------

export function plano(ctx, x, y, w, h, s, color) {
  const azar = azarDe(w, h, 48);
  const p = 96 * s;
  const tintes = [color, "#f5a623", "#2f9be8", "#34b36b", "#b45be0"];
  // Los azulejos de la pared
  ctx.lineWidth = 2 * s;
  ctx.strokeStyle = "rgba(0, 0, 0, 0.13)";
  ctx.beginPath();
  for (let py = y, fila = 0; py < y + h; py += p * 0.42, fila++) {
    ctx.moveTo(x, py);
    ctx.lineTo(x + w, py);
    for (let px = x + (fila % 2 ? p * 0.42 : 0); px < x + w; px += p * 0.84) {
      ctx.moveTo(px, py);
      ctx.lineTo(px, py + p * 0.42);
    }
  }
  ctx.stroke();
  // Cada línea va a lo largo y baja o sube en diagonal, como en los planos
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  const paradas = [];
  const lineas = Math.max(3, Math.min(8, Math.round(h / (p * 1.5))));
  for (let k = 0; k < lineas; k++) {
    let [px, py] = [x - p, y + h * ((k + 0.5) / lineas)];
    const ruta = [[px, py]];
    while (px < x + w + p) {
      const recto = p * (1 + Math.floor(azar() * 3));
      px += recto;
      ruta.push([px, py]);
      paradas.push([px - recto / 2, py]);
      const salto = p * (Math.floor(azar() * 3) - 1);
      if (!salto || py + salto < y + p * 0.3 || py + salto > y + h - p * 0.3) continue;
      px += Math.abs(salto);
      py += salto;
      ruta.push([px, py]);
    }
    ctx.lineWidth = 15 * s;
    ctx.strokeStyle = tintes[k % tintes.length];
    linea(ctx, ruta);
  }
  paradas.forEach(([px, py], i) => {
    const r = (i % 4 ? 8 : 13) * s;
    ctx.beginPath();
    ctx.arc(px, py, r, 0, DOS_PI);
    ctx.fillStyle = "#ffffff";
    ctx.fill();
    ctx.lineWidth = 4.5 * s;
    ctx.strokeStyle = "#1c1f27";
    ctx.stroke();
  });
}

// ---------- Recortes de papel: el cielo por capas y las colinas ----------

export function recortes(ctx, x, y, w, h, s, color) {
  const azar = azarDe(w, h, 49);
  // (la sombra de un lienzo no crece con su escala)
  const { a, b } = ctx.getTransform();
  const e = (Math.hypot(a, b) || 1) * s;
  ctx.shadowColor = "rgba(0, 20, 40, 0.34)";
  ctx.shadowBlur = 15 * e;
  ctx.shadowOffsetY = 5 * e;
  // Arcos de cielo desde el sol
  const [cx, cy] = [x + w * 0.72, y + h * 0.3];
  for (let i = 5; i >= 1; i--) {
    ctx.beginPath();
    ctx.arc(cx, cy, Math.min(w, h) * (0.12 + i * 0.15), 0, DOS_PI);
    ctx.fillStyle = conAlfa("#ffffff", 0.13);
    ctx.shadowColor = "transparent";
    ctx.fill();
  }
  ctx.shadowColor = "rgba(0, 20, 40, 0.34)";
  ctx.beginPath();
  ctx.arc(cx, cy, Math.min(w, h) * 0.13, 0, DOS_PI);
  ctx.fillStyle = "#ffe08a";
  ctx.fill();
  // Nubes de papel
  for (let i = 0; i < Math.max(3, w / (330 * s)); i++) {
    const an = (150 + azar() * 170) * s;
    ctx.beginPath();
    trazar(ctx, "nube", x + azar() * w - an / 2, y + h * (0.06 + azar() * 0.4), an, an * 0.5);
    ctx.fillStyle = "#ffffff";
    ctx.fill();
  }
  // Las colinas, de la más lejana a la más cercana, con sus pinos
  const capas = 5;
  for (let k = 0; k < capas; k++) {
    const tinte = k < 2 ? claro(color, 0.5 - k * 0.22) : oscuro(color, (k - 2) * 0.2);
    const base = y + h * (0.52 + k * 0.11);
    const [f0, f1, ola] = [azar() * 6, azar() * 6, h * (0.075 - k * 0.006)];
    const cima = (px) => base + Math.sin(((px - x) / w) * (5 + k * 1.7) + f0) * ola + Math.sin(((px - x) / w) * (11 + k * 2) + f1) * ola * 0.35;
    if (k) {
      ctx.fillStyle = oscuro(tinte, 0.16);
      for (let i = 0; i < w / (170 * s); i++) {
        const [px, t] = [x + azar() * w, (30 + azar() * 34) * s * (0.6 + k * 0.2)];
        ctx.beginPath();
        for (const [d, an] of [[0, 1], [0.34, 0.8], [0.66, 0.56]]) trazar(ctx, "triangulo", px - (t * an) / 2, cima(px) - t * (d + 0.62), t * an, t * 0.68);
        ctx.fill();
      }
    }
    ctx.beginPath();
    ctx.moveTo(x - 20, y + h + 20);
    for (let px = x - 20; px <= x + w + 20; px += 12 * s) ctx.lineTo(px, cima(px));
    ctx.lineTo(x + w + 20, y + h + 20);
    ctx.closePath();
    ctx.fillStyle = tinte;
    ctx.fill();
  }
}
