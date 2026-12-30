// ---------- Overlays: los adornos con escena ----------
//
// Los que no son un detalle en una esquina sino un marco entero: un telón con sus bombillas, una pizarra con sus
// tizas, un mapa enrollado, una vidriera, una mina... Los usan los temas de ./temas.js y, como los demás, se le pueden
// poner a cualquier pieza (./adornos.js los junta todos en ADORNOS).
//
//   uno(ctx, x, y, w, h, u, azar, color, color2): «u», lo que mide el trazo; «azar», siempre el mismo para la misma medida
//
// Lo que tapa del hueco es poco (un par de «u»): debajo va el juego o la cámara.

import { oscuro, claro, conAlfa } from "./colores.js";
import { trazar, poligono } from "./formas.js";
import { pieza, figura, enEsquinas } from "./adornos-base.js";

const DOS_PI = Math.PI * 2;

const camino = (ctx, puntos, cerrado = true) => {
  ctx.beginPath();
  puntos.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
  if (cerrado) ctx.closePath();
};
const disco = (ctx, x, y, r, color) => {
  ctx.beginPath();
  ctx.arc(x, y, Math.max(0.1, r), 0, DOS_PI);
  ctx.fillStyle = color;
  ctx.fill();
};
const tono = (ctx, x0, y0, x1, y1, ...paradas) => {
  const degradado = ctx.createLinearGradient(x0, y0, x1, y1);
  paradas.forEach((color, i) => degradado.addColorStop(i / (paradas.length - 1), color));
  return degradado;
};
// La sombra que echa algo de papel o de madera sobre lo de debajo
function conSombra(ctx, u, hacer, fuerza = 0.45) {
  ctx.save();
  // (la sombra de un lienzo no crece con su escala)
  const { a, b } = ctx.getTransform();
  const e = Math.hypot(a, b) || 1;
  ctx.shadowColor = `rgba(0, 0, 0, ${fuerza})`;
  ctx.shadowBlur = u * 0.55 * e;
  ctx.shadowOffsetY = u * 0.22 * e;
  hacer();
  ctx.restore();
}

// Tablas de madera: de (x, y) a lo largo de «largo», con su veta
function tabla(ctx, x, y, largo, grueso, color, azar, { deLado = false, borde = 0 } = {}) {
  ctx.save();
  ctx.translate(x, y);
  if (deLado) {
    ctx.rotate(Math.PI / 2);
    ctx.translate(0, -grueso);
  }
  ctx.beginPath();
  ctx.rect(0, 0, largo, grueso);
  ctx.fillStyle = tono(ctx, 0, 0, 0, grueso, claro(color, 0.22), color, oscuro(color, 0.28));
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.strokeStyle = conAlfa(oscuro(color, 0.5), 0.45);
  ctx.lineWidth = Math.max(0.8, grueso * 0.05);
  for (let i = 0; i < 4; i++) {
    const py = grueso * (0.16 + i * 0.23);
    ctx.beginPath();
    ctx.moveTo(0, py);
    for (let px = 0; px < largo; px += grueso * 3) ctx.quadraticCurveTo(px + grueso * 1.5, py + (azar() - 0.5) * grueso * 0.32, px + grueso * 3, py);
    ctx.stroke();
  }
  // (los nudos)
  for (let px = grueso * (2 + azar() * 6); px < largo; px += grueso * (9 + azar() * 10)) {
    ctx.beginPath();
    ctx.ellipse(px, grueso * (0.35 + azar() * 0.3), grueso * 0.42, grueso * 0.17, 0, 0, DOS_PI);
    ctx.stroke();
  }
  ctx.restore();
  ctx.lineWidth = borde || Math.max(1.5, grueso * 0.11);
  ctx.strokeStyle = oscuro(color, 0.62);
  ctx.strokeRect(0, 0, largo, grueso);
  ctx.restore();
}

// ---------- Gran concurso: el telón ----------

export function telon(ctx, x, y, w, h, u, azar, color, color2) {
  const g = Math.max(1.5, u * 0.14);
  const [sombra, luz] = [oscuro(color, 0.55), claro(color, 0.28)];
  // Las bombillas de alrededor, encendidas una sí y una no
  const bombilla = (px, py, encendida) => {
    if (encendida) {
      const halo = ctx.createRadialGradient(px, py, 0, px, py, u * 1.25);
      halo.addColorStop(0, "rgba(255, 236, 160, 0.75)");
      halo.addColorStop(1, "rgba(255, 220, 120, 0)");
      disco(ctx, px, py, u * 1.25, halo);
    }
    disco(ctx, px, py, u * 0.36, oscuro(color2, 0.55));
    disco(ctx, px, py, u * 0.27, encendida ? "#fff6d0" : color2);
  };
  const m = u * 0.42;
  const [enLargo, enAlto] = [Math.max(2, Math.round(w / (u * 2.6))), Math.max(2, Math.round(h / (u * 2.6)))];
  for (let i = 0; i <= enLargo; i++) bombilla(x + m + ((w - m * 2) * i) / enLargo, y + h - m, i % 2 === 0);
  for (let i = 1; i < enAlto; i++) for (const px of [x + m, x + w - m]) bombilla(px, y + m + ((h - m * 2) * i) / enAlto, (i + enLargo) % 2 === 0);
  // Las cortinas de los lados, recogidas con su cordón
  const cae = Math.min(h * 0.62, u * 17);
  enEsquinas(ctx, x, y, w, h, ["ai", "ad"], () => {
    conSombra(ctx, u, () => pieza(ctx, () => {
      ctx.beginPath();
      ctx.moveTo(-u * 0.5, -u * 0.3);
      ctx.lineTo(u * 4.2, -u * 0.3);
      ctx.bezierCurveTo(u * 3.7, cae * 0.45, u * 1.9, cae * 0.62, u * 0.75, cae * 0.74);
      ctx.bezierCurveTo(u * 1.3, cae * 0.84, u * 1.5, cae * 0.92, u * 1.55, cae);
      ctx.lineTo(-u * 0.5, cae);
      ctx.closePath();
    }, tono(ctx, -u * 0.5, 0, u * 4, 0, sombra, color, luz, color, sombra), oscuro(color, 0.7), g));
    ctx.strokeStyle = conAlfa(sombra, 0.75);
    ctx.lineWidth = g * 1.3;
    for (const k of [0.8, 1.8, 2.9]) {
      ctx.beginPath();
      ctx.moveTo(u * k, 0);
      ctx.bezierCurveTo(u * k * 0.92, cae * 0.4, u * k * 0.5, cae * 0.6, u * 0.12 * k, cae * 0.72);
      ctx.stroke();
    }
    figura(ctx, "pildora", u * 0.2, cae * 0.74, u * 1.7, u * 0.55, color2, oscuro(color2, 0.55), g, -0.12);
    figura(ctx, "gota", u * 0.85, cae * 0.74 + u * 0.95, u * 0.6, u * 1.2, color2, oscuro(color2, 0.55), g);
  });
  // La de arriba: ondas de terciopelo con fleco dorado
  const ondas = Math.max(3, Math.round(w / (u * 6.4)));
  const an = (w + u) / ondas;
  for (let i = 0; i < ondas; i++) {
    const px = x - u * 0.5 + i * an;
    const alto = u * 2.1;
    conSombra(ctx, u, () => pieza(ctx, () => {
      ctx.beginPath();
      ctx.moveTo(px, y - u * 0.55);
      ctx.lineTo(px + an, y - u * 0.55);
      ctx.lineTo(px + an, y + u * 0.45);
      ctx.quadraticCurveTo(px + an / 2, y + alto * 1.7, px, y + u * 0.45);
      ctx.closePath();
    }, tono(ctx, 0, y - u * 0.5, 0, y + alto, luz, color, sombra), oscuro(color, 0.7), g), 0.35);
    ctx.strokeStyle = conAlfa(sombra, 0.6);
    ctx.lineWidth = g;
    for (const k of [0.3, 0.6]) {
      ctx.beginPath();
      ctx.moveTo(px + an * 0.06 * k, y - u * 0.2 + u * k * 0.4);
      ctx.quadraticCurveTo(px + an / 2, y + alto * 1.7 * k, px + an * (1 - 0.06 * k), y - u * 0.2 + u * k * 0.4);
      ctx.stroke();
    }
    ctx.strokeStyle = color2;
    ctx.lineWidth = u * 0.26;
    ctx.setLineDash([u * 0.16, u * 0.09]);
    ctx.beginPath();
    ctx.moveTo(px, y + u * 0.52);
    ctx.quadraticCurveTo(px + an / 2, y + alto * 1.7 + u * 0.1, px + an, y + u * 0.52);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  for (let i = 0; i <= ondas; i++) {
    const px = x - u * 0.5 + i * an;
    figura(ctx, "gota", px, y + u * 1.15, u * 0.62, u * 1.3, color2, oscuro(color2, 0.55), g);
    disco(ctx, px, y + u * 0.35, u * 0.36, color2);
  }
}

// ---------- Pizarra: el marco de madera, la repisa y las tizas ----------

export function pizarra(ctx, x, y, w, h, u, azar, color) {
  const b = u * 1.05;
  conSombra(ctx, u, () => {
    tabla(ctx, x - u * 0.2, y - u * 0.2, w + u * 0.4, b, color, azar);
    tabla(ctx, x - u * 0.2, y + h - b + u * 0.2, w + u * 0.4, b, color, azar);
  });
  tabla(ctx, x - u * 0.2, y + b - u * 0.2, h - b * 2 + u * 0.4, b, color, azar, { deLado: true });
  tabla(ctx, x + w - b + u * 0.2, y + b - u * 0.2, h - b * 2 + u * 0.4, b, color, azar, { deLado: true });
  for (const [px, py] of [[x, y], [x + w, y], [x, y + h], [x + w, y + h]]) {
    const [sx, sy] = [px > x ? -1 : 1, py > y ? -1 : 1];
    disco(ctx, px + sx * b * 0.36, py + sy * b * 0.36, u * 0.17, oscuro(color, 0.6));
    disco(ctx, px + sx * b * 0.33, py + sy * b * 0.32, u * 0.08, claro(color, 0.6));
  }
  // La repisa, con lo suyo
  const an = Math.min(w * 0.56, u * 17);
  const px = x + w - an - u * 2.2;
  const py = y + h - u * 0.15;
  const tiza = (tx, largo, tinte, giro) => {
    ctx.save();
    ctx.translate(tx, py - u * 0.36);
    ctx.rotate(giro);
    pieza(ctx, () => {
      ctx.beginPath();
      trazar(ctx, "tarjeta", 0, -u * 0.27, largo, u * 0.54, u * 0.16);
    }, tinte, oscuro(tinte, 0.42), Math.max(1.2, u * 0.1));
    ctx.fillStyle = "rgba(255, 255, 255, 0.5)";
    ctx.fillRect(u * 0.18, -u * 0.17, largo - u * 0.36, u * 0.12);
    ctx.restore();
  };
  tiza(px + u * 0.8, u * 2.1, "#ffffff", 0);
  tiza(px + u * 3.3, u * 1.5, "#ff9fb8", -0.05);
  tiza(px + u * 5.1, u * 1.9, "#ffe27a", 0.03);
  if (an > u * 12) {
    // El borrador
    const bx = px + an - u * 4.4;
    pieza(ctx, () => {
      ctx.beginPath();
      trazar(ctx, "tarjeta", bx, py - u * 1.35, u * 3.4, u * 0.8, u * 0.16);
    }, tono(ctx, 0, py - u * 1.35, 0, py - u * 0.6, "#e2574c", "#a93226"), "#5c1a13", Math.max(1.2, u * 0.1));
    ctx.fillStyle = "#efe9dc";
    ctx.fillRect(bx + u * 0.1, py - u * 0.58, u * 3.2, u * 0.46);
  }
  conSombra(ctx, u, () => tabla(ctx, px, py, an, u * 0.7, claro(color, 0.12), azar));
}

// ---------- Mapa del tesoro: pergamino enrollado, brújula y sello ----------

function brujula(ctx, cx, cy, r, color, papel) {
  disco(ctx, cx, cy, r, oscuro(color, 0.35));
  disco(ctx, cx, cy, r * 0.9, papel);
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(1, r * 0.05);
  for (const k of [0.78, 0.5]) {
    ctx.beginPath();
    ctx.arc(cx, cy, r * k, 0, DOS_PI);
    ctx.stroke();
  }
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * DOS_PI;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r * 0.78, cy + Math.sin(a) * r * 0.78);
    ctx.lineTo(cx + Math.cos(a) * r * (i % 4 ? 0.84 : 0.9), cy + Math.sin(a) * r * (i % 4 ? 0.84 : 0.9));
    ctx.stroke();
  }
  for (const [vueltas, largo, ancho] of [[Math.PI / 4, 0.55, 0.13], [0, 0.92, 0.17]]) {
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + vueltas - Math.PI / 2;
      const punta = [cx + Math.cos(a) * r * largo, cy + Math.sin(a) * r * largo];
      for (const lado of [-1, 1]) {
        const aLado = a + (lado * Math.PI) / 4;
        camino(ctx, [[cx, cy], [cx + Math.cos(aLado) * r * ancho * 1.4, cy + Math.sin(aLado) * r * ancho * 1.4], punta]);
        ctx.fillStyle = lado > 0 ? color : claro(papel, 0.4);
        ctx.fill();
        ctx.lineWidth = Math.max(0.8, r * 0.03);
        ctx.stroke();
      }
    }
  }
  disco(ctx, cx, cy, r * 0.09, "#c0392b");
}

export function pergamino(ctx, x, y, w, h, u, azar, color, color2) {
  const tinta = oscuro(color, 0.68);
  const quemado = oscuro(color, 0.45);
  // Los bordes de los lados, mordidos y tostados
  for (const lado of [0, 1]) {
    const puntos = [];
    const trozos = Math.max(8, Math.round(h / (u * 1.3)));
    const pone = (i, d) => [lado ? x + w - d : x + d, y + (h * i) / trozos];
    for (let i = 0; i <= trozos; i++) puntos.push(pone(i, -u * (0.1 + azar() * 0.35)));
    for (let i = trozos; i >= 0; i--) puntos.push(pone(i, u * (0.75 + azar() * 0.45)));
    pieza(ctx, () => {
      ctx.beginPath();
      poligono(ctx, puntos, u * 0.2);
    }, tono(ctx, lado ? x + w : x, 0, lado ? x + w - u * 1.2 : x + u * 1.2, 0, quemado, color, claro(color, 0.25)), tinta, Math.max(1.4, u * 0.13));
  }
  // Los dos rollos
  for (const py of [y - u * 0.45, y + h - u * 0.85]) {
    const [px, an, al] = [x - u * 0.7, w + u * 1.4, u * 1.3];
    conSombra(ctx, u, () => pieza(ctx, () => {
      ctx.beginPath();
      trazar(ctx, "tarjeta", px, py, an, al, u * 0.3);
    }, tono(ctx, 0, py, 0, py + al, quemado, claro(color, 0.5), color, oscuro(color, 0.25), quemado), tinta, Math.max(1.4, u * 0.13)));
    ctx.strokeStyle = conAlfa(tinta, 0.35);
    ctx.lineWidth = Math.max(0.8, u * 0.07);
    for (let i = 0; i < w / (u * 5); i++) {
      const vx = px + u + azar() * (an - u * 4);
      const vy = py + al * (0.2 + azar() * 0.6);
      ctx.beginPath();
      ctx.moveTo(vx, vy);
      ctx.lineTo(vx + u * (0.8 + azar() * 2), vy);
      ctx.stroke();
    }
    for (const cx of [px + u * 0.1, px + an - u * 0.1]) {
      disco(ctx, cx, py + al / 2, u * 0.82, tinta);
      disco(ctx, cx, py + al / 2, u * 0.69, claro(color, 0.18));
      ctx.beginPath();
      for (let a = 0; a < DOS_PI * 2.2; a += 0.3) ctx.lineTo(cx + Math.cos(a) * u * 0.045 * a, py + al / 2 + Math.sin(a) * u * 0.045 * a);
      ctx.strokeStyle = tinta;
      ctx.lineWidth = Math.max(1, u * 0.11);
      ctx.stroke();
    }
  }
  brujula(ctx, x + w - u * 1.9, y + u * 1.9, u * 2.4, tinta, claro(color, 0.35));
  // El sello de lacre, con su Poké Ball
  const [sx, sy, r] = [x + u * 1.6, y + h - u * 1.1, u * 1.75];
  conSombra(ctx, u, () => {
    ctx.beginPath();
    for (let i = 0; i <= 22; i++) {
      const a = (i / 22) * DOS_PI;
      const d = r * (0.94 + 0.12 * Math.sin(i * 2.4) * Math.cos(i * 1.1));
      ctx.lineTo(sx + Math.cos(a) * d, sy + Math.sin(a) * d);
    }
    ctx.closePath();
    ctx.fillStyle = tono(ctx, sx - r, sy - r, sx + r, sy + r, claro(color2, 0.3), color2, oscuro(color2, 0.35));
    ctx.fill();
  });
  disco(ctx, sx, sy, r * 0.7, oscuro(color2, 0.25));
  ctx.beginPath();
  trazar(ctx, "pokeball", sx - r * 0.52, sy - r * 0.52, r * 1.04, r * 1.04);
  ctx.fillStyle = claro(color2, 0.28);
  ctx.fill();
}

// ---------- Ruta 80: palmeras a contraluz y luces ----------

export function palmeras(ctx, x, y, w, h, u, azar, color, color2) {
  const palmera = (alto, inclina, tinte) => {
    ctx.fillStyle = tinte;
    ctx.beginPath();
    ctx.moveTo(-u * 0.42, 0);
    ctx.quadraticCurveTo(inclina * 0.25, -alto * 0.5, inclina - u * 0.12, -alto);
    ctx.lineTo(inclina + u * 0.14, -alto);
    ctx.quadraticCurveTo(inclina * 0.25 + u * 0.5, -alto * 0.5, u * 0.42, 0);
    ctx.closePath();
    ctx.fill();
    ctx.save();
    ctx.translate(inclina, -alto);
    for (const [a, largo] of [[-2.95, 3], [-2.45, 3.3], [-1.9, 2.7], [-1.2, 2.7], [-0.7, 3.3], [-0.2, 3], [0.25, 2.3], [2.9, 2.3]]) {
      const l = largo * u * (alto / (u * 7));
      const [dx, dy] = [Math.cos(a) * l, Math.sin(a) * l * 0.62];
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(dx * 0.5, dy - l * 0.32, dx, dy + l * 0.24);
      // (el borde de abajo, en flecos)
      for (let k = 5; k >= 0; k--) {
        const f = k / 6;
        const [bx, by] = [dx * f, (dy - l * 0.16) * f + l * 0.24 * f * f];
        ctx.lineTo(bx + dx * 0.03, by + l * 0.2 * (1 - f * 0.5));
        ctx.lineTo(bx, by + l * 0.05);
      }
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  };
  // El tubo de neón, por dentro del marco
  for (const [grueso, tinte] of [[u * 0.75, conAlfa(color, 0.25)], [u * 0.42, conAlfa(color, 0.5)], [u * 0.17, claro(color, 0.72)]]) {
    ctx.beginPath();
    trazar(ctx, "tarjeta", x + u * 0.42, y + u * 0.42, w - u * 0.84, h - u * 0.84, u * 0.8);
    ctx.lineWidth = grueso;
    ctx.strokeStyle = tinte;
    ctx.stroke();
  }
  const talla = Math.min(1, h / (u * 15));
  for (const [cual, alto, inclina] of [["bi", 8, 1.5], ["bi", 5.6, 2.5], ["bd", 6.6, 1.7]]) {
    enEsquinas(ctx, x, y, w, h, [cual], () => {
      ctx.scale(1, -1);
      ctx.translate(u * (inclina > 2 ? 1.5 : 0.1), u * 0.35);
      // Con su filo de luz por detrás
      ctx.save();
      ctx.translate(u * 0.16, -u * 0.1);
      palmera(alto * u * talla, inclina * u, color2);
      ctx.restore();
      palmera(alto * u * talla, inclina * u, "#1a0836");
    });
  }
}

// ---------- Vidriera: cristales emplomados y rosetones ----------

const JOYAS = ["#d8324a", "#f2a72e", "#2f8fdc", "#2ea66b", "#8a4fd6", "#e85fa0", "#25b7c4", "#f6cf4a"];
function cristalPlano(ctx, trazo, tinte, plomo, grosor) {
  trazo();
  ctx.fillStyle = claro(tinte, 0.3);
  ctx.fill();
  ctx.lineJoin = "round";
  ctx.lineWidth = grosor;
  ctx.strokeStyle = plomo;
  ctx.stroke();
}
export function vitral(ctx, x, y, w, h, u, azar, color) {
  const g = Math.max(1.8, u * 0.2);
  const b = u * 1.25;
  let cual = 0;
  // Los trozos de alrededor: cuadros torcidos, cada uno de un color y con su luz
  const banda = (largo, poner) => {
    const n = Math.max(2, Math.round(largo / (u * 2.3)));
    const cortes = Array.from({ length: n + 1 }, (_, i) => [i / n, (i && i < n ? (azar() - 0.5) * 0.34 : 0) / n, (i && i < n ? (azar() - 0.5) * 0.34 : 0) / n]);
    for (let i = 0; i < n; i++) {
      const [p, q] = [cortes[i], cortes[i + 1]];
      const puntos = [[p[0] + p[1], 0], [q[0] + q[1], 0], [q[0] + q[2], 1], [p[0] + p[2], 1]].map(([l, d]) => poner(l * largo, d * b));
      const tinte = JOYAS[(cual += 1 + Math.floor(azar() * 3)) % JOYAS.length];
      const [p0, p2] = [puntos[0], puntos[2]];
      pieza(ctx, () => camino(ctx, puntos), tono(ctx, ...p0, ...p2, claro(tinte, 0.45), tinte, oscuro(tinte, 0.3)), color, g);
      ctx.strokeStyle = "rgba(255, 255, 255, 0.4)";
      ctx.lineWidth = g * 0.45;
      ctx.beginPath();
      ctx.moveTo(p0[0] * 0.8 + p2[0] * 0.2, p0[1] * 0.8 + p2[1] * 0.2);
      ctx.lineTo(puntos[1][0] * 0.8 + puntos[3][0] * 0.2, puntos[1][1] * 0.8 + puntos[3][1] * 0.2);
      ctx.stroke();
    }
  };
  const o = u * 0.2;
  banda(w + o * 2, (l, d) => [x - o + l, y - o + d]);
  banda(w + o * 2, (l, d) => [x - o + l, y + h + o - d]);
  banda(h - b * 2 + o * 2, (l, d) => [x - o + d, y + b - o + l]);
  banda(h - b * 2 + o * 2, (l, d) => [x + w + o - d, y + b - o + l]);
  // Un rosetón en cada esquina de arriba y medio en el centro
  const roseton = (cx, cy, r) => {
    disco(ctx, cx, cy, r + g * 1.1, color);
    for (let i = 0; i < 8; i++) {
      const [a, z] = [(i / 8) * DOS_PI, ((i + 1) / 8) * DOS_PI];
      const tinte = i % 2 ? "#2f8fdc" : "#d8324a";
      cristalPlano(ctx, () => {
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * r * 0.36, cy + Math.sin(a) * r * 0.36);
        ctx.arc(cx, cy, r, a, z);
        ctx.lineTo(cx + Math.cos(z) * r * 0.36, cy + Math.sin(z) * r * 0.36);
        ctx.closePath();
      }, tinte, color, g);
      const m = (a + z) / 2;
      disco(ctx, cx + Math.cos(m) * r * 0.7, cy + Math.sin(m) * r * 0.7, r * 0.15, color);
      disco(ctx, cx + Math.cos(m) * r * 0.7, cy + Math.sin(m) * r * 0.7, r * 0.1, "#ffe9a0");
    }
    disco(ctx, cx, cy, r * 0.4, color);
    disco(ctx, cx, cy, r * 0.3, "#f6cf4a");
    disco(ctx, cx - r * 0.08, cy - r * 0.08, r * 0.12, "#fff7d6");
  };
  roseton(x + w / 2, y + u * 0.7, u * 2.2);
  for (const px of [x + u * 0.55, x + w - u * 0.55]) for (const py of [y + u * 0.55, y + h - u * 0.55]) roseton(px, py, u * 1.45);
}

// ---------- Gruta minera: vigas, farol y gemas ----------

function gema(ctx, x, y, r, tinte) {
  const p = Array.from({ length: 6 }, (_, i) => [x + Math.cos((i / 6) * DOS_PI + 0.2) * r, y + Math.sin((i / 6) * DOS_PI + 0.2) * r * 0.92]);
  pieza(ctx, () => camino(ctx, p), tinte, oscuro(tinte, 0.6), Math.max(1.2, r * 0.13));
  for (let i = 0; i < 6; i++) {
    camino(ctx, [p[i], p[(i + 1) % 6], [x + (p[(i + 1) % 6][0] - x) * 0.45, y + (p[(i + 1) % 6][1] - y) * 0.45], [x + (p[i][0] - x) * 0.45, y + (p[i][1] - y) * 0.45]]);
    ctx.fillStyle = i > 2 && i < 5 ? "rgba(255, 255, 255, 0.55)" : i < 2 ? "rgba(0, 0, 0, 0.22)" : "rgba(255, 255, 255, 0.18)";
    ctx.fill();
  }
}
export function mina(ctx, x, y, w, h, u, azar, color, color2) {
  const g = Math.max(1.5, u * 0.14);
  const b = u * 1.35;
  // Los postes y la viga, que los pisa
  conSombra(ctx, u, () => {
    tabla(ctx, x - u * 0.35, y, h + u * 0.2, b, color, azar, { deLado: true });
    tabla(ctx, x + w - b + u * 0.35, y, h + u * 0.2, b, color, azar, { deLado: true });
  });
  tabla(ctx, x, y + h - u * 0.62, w, u * 0.8, oscuro(color, 0.2), azar);
  conSombra(ctx, u, () => tabla(ctx, x - u * 1.1, y - u * 0.5, w + u * 2.2, b * 1.12, claro(color, 0.08), azar));
  enEsquinas(ctx, x, y, w, h, ["ai", "ad"], () => {
    // La escuadra de hierro, con sus tornillos
    pieza(ctx, () => camino(ctx, [[-u * 0.45, -u * 0.35], [u * 3, -u * 0.35], [u * 3, u * 0.45], [u * 0.85, u * 0.45], [u * 0.85, u * 3], [-u * 0.2, u * 3], [-u * 0.45, u * 2.7]]), tono(ctx, 0, -u, u * 2, u * 3, "#9aa3ad", "#5c646e", "#3d444c"), "#22262b", g);
    for (const [px, py] of [[u * 2.45, u * 0.05], [u * 1.2, u * 0.05], [u * 0.3, u * 1.35], [u * 0.3, u * 2.45]]) {
      disco(ctx, px, py, u * 0.2, "#22262b");
      disco(ctx, px - u * 0.04, py - u * 0.05, u * 0.11, "#c8d0d8");
    }
  });
  // Las rocas de abajo, con gemas
  const rocas = (cx, vuelta) => {
    for (const [dx, dy, r, tinte] of [[0.2, 0, 1.9, "#6b5f58"], [2.5, 0.3, 1.35, "#584d47"], [1.35, -0.75, 1.3, "#7d7068"]]) {
      const [px, py] = [cx + dx * u * vuelta, y + h + dy * u - u * 0.35];
      const puntos = Array.from({ length: 9 }, (_, i) => [px + Math.cos((i / 9) * DOS_PI) * r * u * (0.85 + azar() * 0.28), py + Math.sin((i / 9) * DOS_PI) * r * u * (0.62 + azar() * 0.22)]);
      pieza(ctx, () => camino(ctx, puntos), tono(ctx, 0, py - r * u, 0, py + r * u, claro(tinte, 0.35), tinte, oscuro(tinte, 0.4)), "#261f1b", g);
    }
  };
  rocas(x, 1);
  rocas(x + w, -1);
  for (const [px, py, r, tinte] of [[0.4, -1.5, 0.95, color2], [2, -1, 0.7, "#ff5d8f"], [-0.4, 0.2, 0.62, "#ffd24d"]]) gema(ctx, x + px * u, y + h + py * u, r * u, tinte);
  for (const [px, py, r, tinte] of [[-0.6, -1.4, 0.8, "#59d98c"], [-2.2, -0.8, 0.95, color2]]) gema(ctx, x + w + px * u, y + h + py * u, r * u, tinte);
  // El farol, colgado de la viga
  const [fx, fy] = [x + w - u * 4.2, y + u * 1.05];
  const luz = ctx.createRadialGradient(fx, fy + u * 1.9, 0, fx, fy + u * 1.9, u * 5);
  luz.addColorStop(0, "rgba(255, 196, 84, 0.6)");
  luz.addColorStop(1, "rgba(255, 170, 60, 0)");
  disco(ctx, fx, fy + u * 1.9, u * 5, luz);
  ctx.strokeStyle = "#22262b";
  ctx.lineWidth = g * 1.3;
  ctx.beginPath();
  ctx.arc(fx, fy + u * 0.75, u * 0.55, Math.PI, 0);
  ctx.moveTo(fx, fy - u * 0.2);
  ctx.lineTo(fx, fy + u * 0.2);
  ctx.stroke();
  figura(ctx, "trapecio", fx, fy + u * 0.95, u * 1.5, u * 0.45, "#5c646e", "#22262b", g);
  pieza(ctx, () => {
    ctx.beginPath();
    trazar(ctx, "tarjeta", fx - u * 0.62, fy + u * 1.15, u * 1.24, u * 1.45, u * 0.3);
  }, tono(ctx, 0, fy + u * 1.1, 0, fy + u * 2.6, "#fff4c2", "#ffc24d", "#ff8a2b"), "#22262b", g);
  figura(ctx, "llama", fx, fy + u * 1.95, u * 0.5, u * 0.85, "#fffbe6", "#ff8a2b", g * 0.6);
  figura(ctx, "tarjeta", fx, fy + u * 2.75, u * 1.6, u * 0.36, "#5c646e", "#22262b", g);
}

// ---------- El PC de las cajas: una ventana de las de antes ----------

export function ventana(ctx, x, y, w, h, u, azar, color) {
  const [gris, luz, sombra, negro] = ["#c9ccd6", "#ffffff", "#7f8494", "#262a38"];
  const g = Math.max(1.5, u * 0.13);
  // El biselado de alrededor
  const biselar = (px, py, an, al, hundido = false) => {
    ctx.lineWidth = g;
    ctx.lineJoin = "miter";
    for (const [tinte, puntos] of [[hundido ? sombra : luz, [[px, py + al], [px, py], [px + an, py]]], [hundido ? luz : sombra, [[px + an, py], [px + an, py + al], [px, py + al]]]]) {
      ctx.strokeStyle = tinte;
      camino(ctx, puntos, false);
      ctx.stroke();
    }
  };
  ctx.strokeStyle = negro;
  ctx.lineWidth = g;
  ctx.strokeRect(x - g * 0.5, y - g * 0.5, w + g, h + g);
  biselar(x + g, y + g, w - g * 2, h - g * 2);
  // La barra del título, con su icono y sus tres botones
  const al = u * 1.7;
  const by = y - u * 0.5;
  ctx.fillStyle = gris;
  ctx.fillRect(x, by, w, al + g * 2);
  ctx.strokeStyle = negro;
  ctx.strokeRect(x - g * 0.5, by - g * 0.5, w + g, al + g * 3);
  biselar(x + g, by + g, w - g * 2, al + g * 0.8);
  ctx.fillStyle = tono(ctx, x, 0, x + w, 0, oscuro(color, 0.25), color, claro(color, 0.45));
  ctx.fillRect(x + g * 2.2, by + g * 2.2, w - g * 4.4, al - g * 1.8);
  const lado = al - g * 3.4;
  const cy = by + g * 1.3 + al / 2;
  ctx.beginPath();
  trazar(ctx, "pokeball", x + g * 4, cy - lado * 0.42, lado * 0.84, lado * 0.84);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  // (las rayitas de la barra, hasta los botones)
  ctx.fillStyle = "rgba(255, 255, 255, 0.28)";
  for (let i = -1; i <= 1; i++) ctx.fillRect(x + lado * 1.6 + g * 4, cy + i * lado * 0.24, Math.max(0, w - lado * 1.6 - g * 9 - lado * 3.6), Math.max(1, u * 0.07));
  ["linea", "marco", "aspa"].forEach((que, i) => {
    const px = x + w - g * 3.4 - lado * (3 - i) - g * (2 - i) * 0.8;
    ctx.fillStyle = gris;
    ctx.fillRect(px, cy - lado / 2, lado, lado);
    biselar(px + g * 0.4, cy - lado / 2 + g * 0.4, lado - g * 0.8, lado - g * 0.8);
    ctx.strokeStyle = negro;
    ctx.fillStyle = negro;
    ctx.lineWidth = Math.max(1.4, u * 0.17);
    const m = lado * 0.3;
    ctx.beginPath();
    if (que === "linea") ctx.fillRect(px + m, cy + lado * 0.14, lado - m * 2, Math.max(1.5, u * 0.18));
    else if (que === "marco") {
      ctx.rect(px + m, cy - lado / 2 + m, lado - m * 2, lado - m * 2);
      ctx.stroke();
      ctx.fillRect(px + m, cy - lado / 2 + m, lado - m * 2, u * 0.26);
    } else {
      ctx.moveTo(px + m, cy - lado / 2 + m);
      ctx.lineTo(px + lado - m, cy + lado / 2 - m);
      ctx.moveTo(px + lado - m, cy - lado / 2 + m);
      ctx.lineTo(px + m, cy + lado / 2 - m);
      ctx.stroke();
    }
  });
  // El cursor, que pasaba por allí
  ctx.save();
  ctx.translate(x + w - u * 1.5, y + h - u * 2.1);
  ctx.scale(u * 0.17, u * 0.17);
  pieza(ctx, () => camino(ctx, [[0, 0], [0, 14], [3.4, 11], [5.8, 16.4], [8.2, 15.3], [5.8, 10.2], [10, 10]]), "#ffffff", "#11131c", 1.4);
  ctx.restore();
}

// ---------- Metro Batalla: la línea, con sus estaciones ----------

export function metro(ctx, x, y, w, h, u, azar, color, color2) {
  const g = Math.max(1.5, u * 0.15);
  const m = u * 0.45;
  const c = u * 2.4;
  // Dos líneas que rodean el marco y se separan en las esquinas
  const via = (d, corte) => [[x + m + d, y + h * 0.62], [x + m + d, y + corte + d], [x + corte + d, y + m + d], [x + w - corte - d, y + m + d], [x + w - m - d, y + corte + d], [x + w - m - d, y + h - corte - d], [x + w - corte - d, y + h - m - d], [x + w * 0.36, y + h - m - d]];
  const rutas = [[via(u * 0.62, c * 0.9), color2], [via(-u * 0.12, c), color]];
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (const [puntos, tinte] of rutas) {
    for (const [grueso, trazo] of [[u * 0.86, "#14161c"], [u * 0.56, tinte], [u * 0.14, conAlfa("#ffffff", 0.45)]]) {
      ctx.lineWidth = grueso;
      ctx.strokeStyle = trazo;
      camino(ctx, puntos, false);
      ctx.stroke();
    }
  }
  const estacion = (px, py, grande) => {
    const r = u * (grande ? 0.78 : 0.46);
    disco(ctx, px, py, r + g * 0.7, "#14161c");
    disco(ctx, px, py, r, "#ffffff");
    if (grande) {
      disco(ctx, px, py, r * 0.62, "#14161c");
      disco(ctx, px, py, r * 0.36, "#ffffff");
    }
  };
  const [principal] = rutas[1];
  for (let i = 0; i < principal.length - 1; i++) {
    const [a, b] = [principal[i], principal[i + 1]];
    const largo = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const n = Math.floor(largo / (u * 9));
    for (let k = 1; k <= n; k++) estacion(a[0] + ((b[0] - a[0]) * k) / (n + 1), a[1] + ((b[1] - a[1]) * k) / (n + 1), k === Math.ceil(n / 2) && n > 1);
  }
  estacion(...principal[0], true);
  estacion(...principal[principal.length - 1], true);
  // La señal redonda de la entrada
  const [sx, sy, r] = [x + u * 1.5, y + h - u * 1.3, u * 2];
  conSombra(ctx, u, () => disco(ctx, sx, sy, r, "#14161c"));
  disco(ctx, sx, sy, r * 0.88, "#ffffff");
  disco(ctx, sx, sy, r * 0.72, color);
  ctx.beginPath();
  trazar(ctx, "pokeball", sx - r * 0.48, sy - r * 0.48, r * 0.96, r * 0.96);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
}

// ---------- Recortes de papel: colinas, nubes y sol ----------

export function colinas(ctx, x, y, w, h, u, azar, color, color2) {
  const borde = (tinte) => claro(tinte, 0.35);
  // El sol, tres círculos de papel uno encima de otro
  const [sx, sy] = [x + w - u * 1.4, y + u * 1.3];
  for (const [r, tinte] of [[3, "#ffe9b0"], [2.3, "#ffd166"], [1.55, color2]]) {
    conSombra(ctx, u, () => {
      ctx.beginPath();
      if (r > 2.5) trazar(ctx, "sello", sx - r * u, sy - r * u, r * u * 2, r * u * 2);
      else ctx.arc(sx, sy, r * u, 0, DOS_PI);
      ctx.fillStyle = tinte;
      ctx.fill();
    }, 0.32);
  }
  for (const [px, py, an, tinte] of [[x + u * 2.2, y + u * 1.05, 6.4, "#ffffff"], [x + u * 6.4, y + u * 0.35, 4.2, "#f1f7fb"], [x + w - u * 5.3, y + u * 2, 4.2, "#ffffff"]]) {
    conSombra(ctx, u, () => {
      ctx.beginPath();
      trazar(ctx, "nube", px - (an * u) / 2, py - an * u * 0.26, an * u, an * u * 0.52);
      ctx.fillStyle = tinte;
      ctx.fill();
    }, 0.3);
  }
  // Las colinas: cada hoja, más oscura y más baja que la de detrás
  [[2.35, 0.5, claro(color, 0.42)], [1.6, 0.42, claro(color, 0.12)], [0.85, 0.3, oscuro(color, 0.22)]].forEach(([alto, onda, tinte], k) => {
    const n = Math.max(3, Math.round(w / (u * (9 - k * 1.5))));
    const cima = (i) => y + h - u * (alto + (azar() - 0.3) * onda * 2.2);
    conSombra(ctx, u, () => {
      ctx.beginPath();
      ctx.moveTo(x - u * 0.4, y + h + u * 0.4);
      let [px, py] = [x - u * 0.4, cima(0)];
      ctx.lineTo(px, py);
      for (let i = 1; i <= n; i++) {
        const [nx, ny] = [x - u * 0.4 + ((w + u * 0.8) * i) / n, cima(i)];
        ctx.bezierCurveTo((px + nx) / 2, py, (px + nx) / 2, ny, nx, ny);
        [px, py] = [nx, ny];
      }
      ctx.lineTo(x + w + u * 0.4, y + h + u * 0.4);
      ctx.closePath();
      ctx.fillStyle = tinte;
      ctx.fill();
    }, 0.38);
    ctx.lineWidth = Math.max(1, u * 0.08);
    ctx.strokeStyle = conAlfa(borde(tinte), 0.7);
    ctx.stroke();
    if (k !== 1) return;
    // Los árboles, entre la segunda y la primera
    for (const ax of [0.06, 0.1, 0.16, 0.83, 0.9, 0.95]) {
      const [tx, ty, t] = [x + w * ax, y + h - u * 0.7, u * (1.7 + azar() * 1.1)];
      conSombra(ctx, u, () => {
        ctx.fillStyle = oscuro(color, 0.38);
        ctx.beginPath();
        for (const [d, a] of [[0, 1], [0.32, 0.82], [0.62, 0.6]]) trazar(ctx, "triangulo", tx - (t * a) / 2.4, ty - t * (d + 0.62), (t * a) / 1.2, t * 0.62);
        ctx.fill();
      }, 0.3);
    }
  });
}

// ---------- Cómic: el golpe, con su onomatopeya ----------

function golpe(ctx, cx, cy, r, azar, giro, { color, color2, texto }) {
  const puntas = 15;
  const estrella = (radio, dentro, semilla) => Array.from({ length: puntas * 2 }, (_, i) => {
    const a = (i / (puntas * 2)) * DOS_PI + giro;
    const d = i % 2 ? dentro : 0.82 + (((i * 37 + semilla * 13) % 17) / 17) * 0.36;
    return [cx + Math.cos(a) * radio * d * 1.18, cy + Math.sin(a) * radio * d * 0.92];
  });
  const g = Math.max(2, r * 0.075);
  const tinta = "#141110";
  ctx.lineJoin = "miter";
  ctx.miterLimit = 6;
  // La sombra maciza, el estallido de fuera y el de dentro con su semitono
  camino(ctx, estrella(r, 0.66, 3).map(([px, py]) => [px + r * 0.1, py + r * 0.12]));
  ctx.fillStyle = tinta;
  ctx.fill();
  camino(ctx, estrella(r, 0.66, 3));
  ctx.fillStyle = color;
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = conAlfa(color2, 0.8);
  const paso = r * 0.17;
  for (let fila = -9; fila <= 9; fila++) {
    for (let k = -9; k <= 9; k++) {
      const [px, py] = [cx + (k + (fila % 2 ? 0.5 : 0)) * paso, cy + fila * paso * 0.87];
      const lejos = Math.hypot(px - cx, py - cy) / r;
      if (lejos > 0.45) disco(ctx, px, py, paso * 0.46 * Math.min(1, (lejos - 0.45) * 1.7), conAlfa(color2, 0.85));
    }
  }
  ctx.restore();
  camino(ctx, estrella(r, 0.66, 3));
  ctx.lineWidth = g;
  ctx.strokeStyle = tinta;
  ctx.stroke();
  camino(ctx, estrella(r * 0.66, 0.74, 8));
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  ctx.lineWidth = g * 0.7;
  ctx.stroke();
  // Las letras, de la más pequeña a la más grande
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-0.16);
  const tam = (r * 1.42) / Math.max(3, texto.length);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  [...texto].forEach((letra, i) => {
    const px = (i - (texto.length - 1) / 2) * tam * 0.84;
    ctx.font = `800 ${tam * (1.42 + (i % 2 ? 0.16 : 0))}px "Bangers", "Anton", Impact, sans-serif`;
    ctx.lineWidth = g * 1.5;
    ctx.lineJoin = "round";
    ctx.strokeStyle = tinta;
    ctx.strokeText(letra, px, (i % 2 ? -0.05 : 0.05) * r);
    ctx.fillStyle = color2;
    ctx.fillText(letra, px, (i % 2 ? -0.05 : 0.05) * r);
  });
  ctx.restore();
}
export function estallidos(ctx, x, y, w, h, u, azar, color, color2) {
  const tinta = "#141110";
  // Líneas de acción que salen de cada golpe por fuera, cada vez más finas
  const lineas = (cx, cy, r, desde, hasta) => {
    ctx.fillStyle = tinta;
    for (let i = 0; i < 9; i++) {
      const a = desde + ((hasta - desde) * i) / 8;
      const [d0, d1] = [r * (1.28 + (i % 2) * 0.12), r * (1.62 + (i % 3) * 0.2)];
      const an = 0.03;
      camino(ctx, [[cx + Math.cos(a - an) * d0, cy + Math.sin(a - an) * d0], [cx + Math.cos(a) * d1, cy + Math.sin(a) * d1], [cx + Math.cos(a + an) * d0, cy + Math.sin(a + an) * d0]]);
      ctx.fill();
    }
  };
  const [ax, ay, ar] = [x + w - u * 2.7, y + u * 2.1, u * 3.1];
  const [bx, by, br] = [x + u * 2.2, y + h - u * 1.8, u * 2.7];
  lineas(ax, ay, ar, Math.PI * 0.62, Math.PI * 1.08);
  lineas(bx, by, br, -Math.PI * 0.42, Math.PI * 0.02);
  golpe(ctx, ax, ay, ar, azar, 0.1, { color, color2, texto: "POW!" });
  golpe(ctx, bx, by, br, azar, 0.3, { color: color2, color2: color, texto: "BAM!" });
}

// ---------- Teracristal: racimos tallados que crecen de las esquinas ----------

function prisma(ctx, x, y, giro, alto, ancho, tinte, otro) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(giro);
  const a = ancho / 2;
  const cima = alto * 0.74;
  // Cuatro caras: cada una con su luz, y la punta tallada aparte
  const caras = [
    [[[-a, 0], [-a, -cima], [-a * 0.36, -cima * 0.94], [-a * 0.36, 0]], tono(ctx, 0, -cima, 0, 0, claro(tinte, 0.75), claro(tinte, 0.3), tinte)],
    [[[-a * 0.36, 0], [-a * 0.36, -cima * 0.94], [a * 0.42, -cima * 0.94], [a * 0.42, 0]], tono(ctx, 0, -cima, 0, 0, claro(otro, 0.55), tinte, oscuro(tinte, 0.18))],
    [[[a * 0.42, 0], [a * 0.42, -cima * 0.94], [a, -cima], [a, 0]], tono(ctx, 0, -cima, 0, 0, otro, oscuro(tinte, 0.3), oscuro(otro, 0.45))],
    [[[-a, -cima], [a * 0.08, -alto], [-a * 0.36, -cima * 0.94]], claro(tinte, 0.86)],
    [[[-a * 0.36, -cima * 0.94], [a * 0.08, -alto], [a * 0.42, -cima * 0.94]], claro(otro, 0.42)],
    [[[a * 0.42, -cima * 0.94], [a * 0.08, -alto], [a, -cima]], oscuro(otro, 0.12)]
  ];
  for (const [puntos, relleno] of caras) {
    camino(ctx, puntos);
    ctx.fillStyle = relleno;
    ctx.fill();
  }
  // Los cantos con luz y el perfil
  ctx.lineJoin = "round";
  ctx.strokeStyle = "rgba(255, 255, 255, 0.75)";
  ctx.lineWidth = Math.max(0.8, ancho * 0.045);
  ctx.beginPath();
  ctx.moveTo(-a * 0.36, 0);
  ctx.lineTo(-a * 0.36, -cima * 0.94);
  ctx.lineTo(a * 0.08, -alto);
  ctx.moveTo(-a * 0.36, -cima * 0.94);
  ctx.lineTo(a * 0.42, -cima * 0.94);
  ctx.stroke();
  ctx.strokeStyle = "rgba(255, 255, 255, 0.4)";
  ctx.lineWidth = ancho * 0.09;
  ctx.beginPath();
  ctx.moveTo(-a * 0.7, -cima * 0.3);
  ctx.lineTo(-a * 0.7, -cima * 0.78);
  ctx.stroke();
  camino(ctx, [[-a, 0], [-a, -cima], [a * 0.08, -alto], [a, -cima], [a, 0]], false);
  ctx.strokeStyle = oscuro(otro, 0.6);
  ctx.lineWidth = Math.max(1.4, ancho * 0.09);
  ctx.stroke();
  ctx.restore();
}
export function cristales(ctx, x, y, w, h, u, azar, color, color2) {
  const rosa = "#ff8fe0";
  const racimo = (cx, cy, hacia, talla, lista) => {
    const halo = ctx.createRadialGradient(cx, cy, 0, cx, cy, u * 6 * talla);
    halo.addColorStop(0, conAlfa(color, 0.6));
    halo.addColorStop(0.5, conAlfa(color2, 0.25));
    halo.addColorStop(1, conAlfa(color2, 0));
    disco(ctx, cx, cy, u * 6 * talla, halo);
    for (const [giro, alto, ancho, tinte, otro, dx] of lista) {
      prisma(ctx, cx + Math.cos(hacia) * dx * u * talla, cy + Math.sin(hacia) * dx * u * talla, hacia + giro, alto * u * talla * (0.94 + azar() * 0.12), ancho * u * talla, tinte, otro);
    }
  };
  // De detrás hacia delante: los finos en abanico y el grande en medio
  const grande = [
    [-1.12, 3.4, 1, color2, rosa, -0.6], [1.12, 3.4, 1, color, color2, 0.6], [-0.78, 5, 1.35, color, color2, -0.7], [0.8, 4.8, 1.3, rosa, color2, 0.7],
    [-0.38, 6.4, 1.6, rosa, color2, -0.5], [0.4, 6, 1.5, color2, color, 0.6], [0, 7.6, 2, color, color2, 0], [-0.62, 2.6, 1.2, color, rosa, 0.2], [0.6, 2.4, 1.1, color2, color, -0.2]
  ];
  racimo(x + w - u * 0.3, y + u * 0.3, -Math.PI * 0.75, 0.78, grande);
  racimo(x + u * 0.3, y + h - u * 0.3, Math.PI * 0.25, 0.92, grande);
  racimo(x + w - u * 0.2, y + h - u * 0.2, -Math.PI * 0.25, 0.5, grande.slice(2));
  // Esquirlas sueltas por el borde y destellos
  for (const [px, py, giro] of [[x + w * 0.34, y + u * 0.3, Math.PI], [x + w * 0.62, y + h - u * 0.3, 0], [x + u * 0.3, y + h * 0.32, Math.PI / 2], [x + w - u * 0.3, y + h * 0.6, -Math.PI / 2]]) {
    for (const [d, alto] of [[-0.75, 1.3], [0.7, 1.1], [0, 2]]) {
      const desvio = [Math.cos(giro) * d * u, Math.sin(giro) * d * u];
      prisma(ctx, px + desvio[0], py + desvio[1], giro + d * 0.5, alto * u, u * 0.62, d > 0 ? color2 : color, rosa);
    }
  }
  ctx.fillStyle = "#ffffff";
  for (const [px, py, t] of [[x + u * 4.6, y + h - u * 5, 1.3], [x + w - u * 4.4, y + u * 4.6, 1.1], [x + u * 0.8, y + u * 0.8, 1.5], [x + u * 2.2, y + u * 0.3, 0.7]]) {
    ctx.beginPath();
    trazar(ctx, "destello", px - (t * u) / 2, py - (t * u) / 2, t * u, t * u);
    ctx.fill();
  }
}
