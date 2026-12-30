// ---------- Overlays: los adornos que convierten el marco en otra cosa ----------
//
// Una Pokédex, una consola de bolsillo, un cuaderno de anillas, un cartel de busca y captura, un ultraumbral, un
// puesto del Safari... Como los de ./adornos-escenas.js: cada uno, uno(ctx, x, y, w, h, u, azar, color, color2).

import { oscuro, claro, conAlfa } from "./colores.js";
import { trazar, poligono } from "./formas.js";
import { pieza, figura, enEsquinas } from "./adornos-base.js";

const DOS_PI = Math.PI * 2;
const disco = (ctx, x, y, r, color) => {
  ctx.beginPath();
  ctx.arc(x, y, Math.max(0.1, r), 0, DOS_PI);
  ctx.fillStyle = color;
  ctx.fill();
};
const caja = (ctx, x, y, w, h, r) => {
  ctx.beginPath();
  trazar(ctx, "tarjeta", x, y, w, h, r);
};
const camino = (ctx, puntos, cerrado = true) => {
  ctx.beginPath();
  puntos.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
  if (cerrado) ctx.closePath();
};

// ---------- Pokédex: la lente, las luces, la bisagra y los botones ----------

export function lente(ctx, x, y, w, h, u, azar, color) {
  const g = Math.max(1.6, u * 0.16);
  const tinta = "#1b1f24";
  const cuerpo = oscuro(color, 0.12);
  // La solapa de arriba, que baja en escalón como la de la carcasa
  const [an, al] = [Math.min(w * 0.46, u * 15), u * 2.3];
  pieza(ctx, () => camino(ctx, [[x - u * 0.9, y - u * 1.5], [x + an + u * 1.6, y - u * 1.5], [x + an, y + al * 0.35], [x + u * 5, y + al * 0.35], [x + u * 3.4, y + al], [x - u * 0.9, y + al]]), cuerpo, tinta, g);
  ctx.strokeStyle = conAlfa("#ffffff", 0.35);
  ctx.lineWidth = g * 0.8;
  camino(ctx, [[x - u * 0.55, y + al * 0.7], [x - u * 0.55, y - u * 1.15], [x + an + u * 0.9, y - u * 1.15]], false);
  ctx.stroke();
  // La lente azul
  const [cx, cy, r] = [x + u * 1.35, y + u * 0.35, u * 1.6];
  disco(ctx, cx, cy, r + g, tinta);
  disco(ctx, cx, cy, r, "#f4f1ec");
  disco(ctx, cx, cy, r * 0.8, tinta);
  const cristal = ctx.createRadialGradient(cx - r * 0.28, cy - r * 0.3, 0, cx, cy, r * 0.74);
  cristal.addColorStop(0, "#c9f3ff");
  cristal.addColorStop(0.4, "#3fb4f2");
  cristal.addColorStop(1, "#0c4f9e");
  disco(ctx, cx, cy, r * 0.72, cristal);
  ctx.save();
  ctx.translate(cx - r * 0.26, cy - r * 0.3);
  ctx.rotate(-0.7);
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 0.24, r * 0.13, 0, 0, DOS_PI);
  ctx.fillStyle = "rgba(255, 255, 255, 0.92)";
  ctx.fill();
  ctx.restore();
  // Las tres luces
  ["#ff5148", "#ffd23f", "#4fd46a"].forEach((tinte, i) => {
    const px = x + u * (4.3 + i * 1.6);
    const py = y - u * 0.35;
    const halo = ctx.createRadialGradient(px, py, 0, px, py, u * 1.1);
    halo.addColorStop(0, conAlfa(tinte, 0.7));
    halo.addColorStop(1, conAlfa(tinte, 0));
    disco(ctx, px, py, u * 1.1, halo);
    disco(ctx, px, py, u * 0.52, tinta);
    disco(ctx, px, py, u * 0.4, tinte);
    disco(ctx, px - u * 0.12, py - u * 0.14, u * 0.13, "rgba(255, 255, 255, 0.85)");
  });
  // El altavoz, el botón y la cruceta de abajo
  ctx.strokeStyle = tinta;
  ctx.lineWidth = u * 0.2;
  ctx.lineCap = "round";
  const py = y + h;
  ctx.beginPath();
  for (let i = 0; i < 5; i++) {
    ctx.moveTo(x + u * (1.3 + i * 0.62), py - u * 0.45);
    ctx.lineTo(x + u * (0.9 + i * 0.62), py + u * 0.4);
  }
  ctx.stroke();
  figura(ctx, "cruz", x + w - u * 0.9, py - u * 0.6, u * 2.5, u * 2.5, "#2b3138", tinta, g);
  disco(ctx, x + w - u * 0.9, py - u * 0.6, u * 0.3, "#4a535d");
  figura(ctx, "pildora", x + w - u * 5.2, py - u * 0.05, u * 1.9, u * 0.6, "#3fa7ff", tinta, g * 0.8);
  figura(ctx, "pildora", x + w - u * 3.1, py - u * 0.05, u * 1.3, u * 0.6, "#4fd46a", tinta, g * 0.8);
  // La bisagra, a la derecha
  for (const dy of [0.24, 0.62]) {
    const yy = y + h * dy;
    pieza(ctx, () => caja(ctx, x + w - u * 0.55, yy, u * 1.25, Math.min(h * 0.14, u * 3.6), u * 0.35), cuerpo, tinta, g);
    ctx.fillStyle = "rgba(255, 255, 255, 0.35)";
    ctx.fillRect(x + w - u * 0.3, yy + u * 0.4, u * 0.2, Math.min(h * 0.14, u * 3.6) - u * 0.8);
  }
}

// ---------- Consola de bolsillo: los mandos, el cartucho y la batería ----------

export function mandos(ctx, x, y, w, h, u, azar, color, color2) {
  const p = Math.max(2, Math.round(u * 0.3)); // un píxel
  const tinta = oscuro(color, 0.72);
  const bloque = (px, py, an, al, tinte) => {
    ctx.fillStyle = tinte;
    ctx.fillRect(Math.round(px), Math.round(py), an * p, al * p);
  };
  // Un dibujo de píxeles, con el origen en su centro
  const pixeles = (cx, cy, filas, tintes) => {
    const [px, py] = [cx - (filas[0].length * p) / 2, cy - (filas.length * p) / 2];
    filas.forEach((fila, j) => [...fila].forEach((que, i) => tintes[que] && bloque(px + i * p, py + j * p, 1, 1, tintes[que])));
  };
  const tintes = { "#": tinta, o: color, "+": claro(color, 0.45), "-": oscuro(color, 0.32), r: color2, l: claro(color2, 0.5), s: oscuro(color2, 0.35) };
  // La cruceta
  pixeles(x + u * 1.4, y + h - u * 1.3, [
    "....#####....", "....#+oo#....", "....#+oo#....", "....#+oo#....", "#####+oo#####", "#++++oooooo-#", "#+oooo##ooo-#", "#oooooooooo-#", "#####ooo#####", "....#oo-#....", "....#oo-#....", "....#---#....", "....#####...."
  ], tintes);
  // Los dos botones
  const boton = ["..#####..", ".#llrrr#.", "#llrrrrr#", "#lrrrrrr#", "#rrrrrrs#", "#rrrrrrs#", "#rrrrrss#", ".#rssss#.", "..#####.."];
  pixeles(x + w - u * 0.5, y + h - u * 2.6, boton, tintes);
  pixeles(x + w - u * 3.5, y + h - u * 0.6, boton, tintes);
  // El altavoz, a rayas
  for (let i = 0; i < 5; i++) for (let k = 0; k < 6; k++) bloque(x + w - u * 9 + (i * 3 + k * 0.5) * p - (i * p), y + h - u * 0.9 + k * p - p, 1, 1, tinta);
  // La luz de la batería y sus rayitas
  bloque(x + p * 2, y + p * 1, 4, 4, tinta);
  bloque(x + p * 3, y + p * 2, 2, 2, color2);
  for (let i = 0; i < 3; i++) bloque(x + p * (8 + i * 2), y + p * (2 - (i % 2) * 0), 1, 2 + i, tinta);
  // El cartucho, que asoma por arriba
  const an = Math.min(Math.round((w * 0.3) / p), 34);
  const px = x + w - (an + 5) * p;
  bloque(px, y - p * 7, an, 9, tinta);
  bloque(px + p, y - p * 6, an - 2, 8, color);
  bloque(px + p, y - p * 6, an - 2, 1, tintes["+"]);
  for (let i = 0; i < 3; i++) bloque(px + p * 2, y - p * (4 - i * 2), 3, 1, tinta);
  for (let i = 0; i < 3; i++) bloque(px + p * (an - 5), y - p * (4 - i * 2), 3, 1, tinta);
  bloque(px + p * 7, y - p * 4, an - 14, 6, tinta);
  bloque(px + p * 8, y - p * 3, an - 16, 5, claro(color, 0.7));
  pixeles(px + (an * p) / 2, y - p * 0.5, ["#...#", "#####", "#o#o#", "#####", "#.#.#"], { "#": tinta, o: claro(color, 0.7) });
}

// ---------- Cuaderno: la espiral, el clip, una nota y garabatos a boli ----------

export function espiral(ctx, x, y, w, h, u, azar, color, color2) {
  const boli = "#2f4fb0";
  const g = Math.max(1.4, u * 0.13);
  // Las anillas de arriba
  const n = Math.max(6, Math.round(w / (u * 2.1)));
  for (let i = 0; i < n; i++) {
    const px = x + (w * (i + 0.5)) / n;
    disco(ctx, px, y + u * 0.55, u * 0.36, "#3d4250");
    ctx.lineCap = "round";
    for (const [grueso, tinte] of [[u * 0.42, "#4b5160"], [u * 0.26, "#aab2c2"], [u * 0.09, "#ffffff"]]) {
      ctx.lineWidth = grueso;
      ctx.strokeStyle = tinte;
      ctx.beginPath();
      ctx.moveTo(px, y + u * 0.5);
      ctx.bezierCurveTo(px - u * 0.75, y + u * 0.1, px - u * 0.6, y - u * 1.1, px + u * 0.08, y - u * 0.95);
      ctx.bezierCurveTo(px + u * 0.5, y - u * 0.85, px + u * 0.44, y - u * 0.35, px + u * 0.36, y - u * 0.2);
      ctx.stroke();
    }
  }
  // La nota adhesiva de la esquina, con su cinta
  ctx.save();
  ctx.translate(x + w - u * 0.9, y + h - u * 1.4);
  ctx.rotate(0.14);
  ctx.save();
  const { a, b } = ctx.getTransform();
  const e = Math.hypot(a, b) || 1;
  ctx.shadowColor = "rgba(0, 0, 0, 0.35)";
  ctx.shadowBlur = u * 0.5 * e;
  ctx.shadowOffsetY = u * 0.2 * e;
  camino(ctx, [[-u * 2.1, -u * 2], [u * 2, -u * 2], [u * 2, u * 1.2], [u * 1.1, u * 2], [-u * 2.1, u * 2]]);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.restore();
  camino(ctx, [[u * 2, u * 1.2], [u * 1.15, u * 1.15], [u * 1.1, u * 2]]);
  ctx.fillStyle = oscuro(color, 0.2);
  ctx.fill();
  // (dentro, una Poké Ball a boli)
  ctx.strokeStyle = boli;
  ctx.lineWidth = g * 1.2;
  ctx.beginPath();
  ctx.arc(-u * 0.05, u * 0.1, u * 1.15, 0.2, DOS_PI + 0.1);
  ctx.moveTo(-u * 1.2, u * 0.16);
  ctx.lineTo(-u * 0.4, u * 0.1);
  ctx.moveTo(u * 0.3, u * 0.08);
  ctx.lineTo(u * 1.1, u * 0.16);
  ctx.moveTo(u * 0.29, u * 0.1);
  ctx.arc(-u * 0.05, u * 0.1, u * 0.34, 0, DOS_PI);
  ctx.stroke();
  ctx.fillStyle = conAlfa("#ffffff", 0.6);
  ctx.fillRect(-u * 1, -u * 2.5, u * 2, u * 0.85);
  ctx.restore();
  // El clip
  ctx.save();
  ctx.translate(x + u * 0.5, y + h - u * 3.6);
  ctx.rotate(-0.24);
  for (const [grueso, tinte] of [[u * 0.4, oscuro(color2, 0.45)], [u * 0.2, claro(color2, 0.2)]]) {
    ctx.lineWidth = grueso;
    ctx.strokeStyle = tinte;
    ctx.beginPath();
    ctx.moveTo(-u * 0.35, u * 1.1);
    ctx.lineTo(-u * 0.35, -u * 0.6);
    ctx.arc(0, -u * 0.6, u * 0.35, Math.PI, 0);
    ctx.lineTo(u * 0.35, u * 1.6);
    ctx.arc(-u * 0.13, u * 1.6, u * 0.48, 0, Math.PI);
    ctx.lineTo(-u * 0.61, -u * 0.9);
    ctx.stroke();
  }
  ctx.restore();
  // Garabatos a boli: una estrella, una flecha con su vuelta y un subrayado
  ctx.strokeStyle = boli;
  ctx.lineWidth = g * 1.2;
  ctx.lineJoin = "round";
  camino(ctx, Array.from({ length: 6 }, (_, i) => [x + u * 1.5 + Math.cos(i * 2.513 - 1.4) * u * 0.95, y + h - u * 0.45 + Math.sin(i * 2.513 - 1.4) * u * 0.95]), false);
  ctx.stroke();
  ctx.strokeStyle = "#d8454f";
  ctx.beginPath();
  ctx.moveTo(x + u * 3.4, y + h - u * 0.2);
  ctx.bezierCurveTo(x + u * 5, y + h - u * 1.1, x + u * 5.4, y + h + u * 0.9, x + u * 4.5, y + h + u * 0.4);
  ctx.bezierCurveTo(x + u * 3.9, y + h - u * 0.1, x + u * 6, y + h - u * 0.7, x + u * 7.4, y + h - u * 0.25);
  ctx.moveTo(x + u * 6.7, y + h - u * 0.8);
  ctx.lineTo(x + u * 7.5, y + h - u * 0.25);
  ctx.lineTo(x + u * 6.8, y + h + u * 0.4);
  ctx.stroke();
}

// ---------- Equipo villano: chapa afilada, cinta de no pasar y marca de espray ----------

export function villano(ctx, x, y, w, h, u, azar, color, color2) {
  const g = Math.max(1.6, u * 0.16);
  const negro = "#0e0d10";
  // Las cuñas de las esquinas, como cuchillas
  enEsquinas(ctx, x, y, w, h, ["ai", "bd"], () => {
    pieza(ctx, () => camino(ctx, [[-u * 1.1, -u * 1.1], [u * 8.6, -u * 1.1], [u * 6.4, u * 0.6], [u * 2.6, u * 0.6], [u * 0.6, u * 2.6], [u * 0.6, u * 5.6], [-u * 1.1, u * 7.4]]), color, negro, g);
    pieza(ctx, () => camino(ctx, [[-u * 0.4, -u * 0.4], [u * 5.4, -u * 0.4], [u * 4.8, u * 0.1], [u * 2.2, u * 0.1], [u * 0.1, u * 2.2], [u * 0.1, u * 4.2], [-u * 0.4, u * 4.7]]), negro, negro, g * 0.4);
    ctx.fillStyle = color2;
    for (let i = 0; i < 3; i++) {
      camino(ctx, [[u * (6 + i * 0.86) - u * 0.2, -u * 0.8], [u * (6 + i * 0.86) + u * 0.26, -u * 0.8], [u * (5.4 + i * 0.86) + u * 0.1, u * 0.25], [u * (5.4 + i * 0.86) - u * 0.36, u * 0.25]]);
      ctx.fill();
    }
  });
  // La cinta de no pasar, cruzando la esquina de arriba a la derecha
  ctx.save();
  ctx.translate(x + w - u * 1.9, y + u * 1.9);
  ctx.rotate(Math.PI / 4);
  const [an, al] = [u * 8.6, u * 1.25];
  ctx.beginPath();
  poligono(ctx, [[-an / 2, -al / 2], [an / 2, -al / 2], [an / 2 - u * 0.3, 0], [an / 2 + u * 0.1, al / 2], [-an / 2, al / 2], [-an / 2 + u * 0.35, 0]], 0);
  ctx.fillStyle = color2;
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = negro;
  for (let i = -6; i < 7; i++) {
    camino(ctx, [[i * u * 1.5, al], [i * u * 1.5 + u * 0.75, al], [i * u * 1.5 + u * 2, -al], [i * u * 1.5 + u * 1.25, -al]]);
    ctx.fill();
  }
  ctx.restore();
  ctx.strokeStyle = negro;
  ctx.lineWidth = g;
  ctx.stroke();
  ctx.restore();
  // La marca de espray: una calavera en su círculo, con el goteo
  const [cx, cy, r] = [x + u * 1.2, y + h - u * 1.3, u * 2.1];
  ctx.fillStyle = conAlfa(color, 0.5);
  for (let i = 0; i < 46; i++) {
    const [a, d] = [azar() * DOS_PI, r * (0.95 + azar() * 0.55)];
    ctx.beginPath();
    ctx.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d, u * (0.05 + azar() * 0.1), 0, DOS_PI);
    ctx.fill();
  }
  ctx.strokeStyle = color;
  ctx.lineCap = "round";
  ctx.lineWidth = u * 0.5;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0.4, DOS_PI + 0.2);
  ctx.stroke();
  ctx.lineWidth = u * 0.24;
  ctx.beginPath();
  for (const [dx, largo] of [[-0.9, 1.5], [0.1, 1.1], [0.8, 1.9]]) {
    ctx.moveTo(cx + dx * u, cy + Math.sqrt(Math.max(0, r * r - (dx * u) ** 2)));
    ctx.lineTo(cx + dx * u, cy + r + largo * u * 0.7);
  }
  ctx.stroke();
  figura(ctx, "calavera", cx, cy, r * 1.25, r * 1.25, color2, negro, g);
}

// ---------- Ultraespacio: el umbral que se abre alrededor ----------

export function umbral(ctx, x, y, w, h, u, azar, color, color2) {
  // Los arcos de energía, que rodean el marco sin llegar a cerrarse
  const anillo = (d, desde, cuanto, grueso, tinte) => {
    const [an, al, r] = [w + d * 2, h + d * 2, u * 2.4 + d];
    const largo = (an + al) * 2 - r * 1.717;
    ctx.save();
    ctx.setLineDash([largo * cuanto, largo * (1 - cuanto)]);
    ctx.lineDashOffset = -largo * desde;
    ctx.lineCap = "round";
    for (const [k, alfa] of [[3.4, 0.16], [2, 0.3], [1, 1]]) {
      caja(ctx, x - d, y - d, an, al, r);
      ctx.lineWidth = grueso * k;
      ctx.strokeStyle = k === 1 ? claro(tinte, 0.45) : conAlfa(tinte, alfa);
      ctx.stroke();
    }
    ctx.restore();
  };
  anillo(u * 0.2, 0.02, 0.3, u * 0.24, color);
  anillo(u * 0.75, 0.4, 0.2, u * 0.16, color2);
  anillo(u * 0.2, 0.55, 0.32, u * 0.24, color2);
  anillo(u * 0.9, 0.86, 0.17, u * 0.16, color);
  // Los dos vórtices de las esquinas
  const vortice = (cx, cy, r, gira) => {
    const fondo = ctx.createRadialGradient(cx, cy, 0, cx, cy, r * 1.5);
    fondo.addColorStop(0, "#ffffff");
    fondo.addColorStop(0.16, claro(color, 0.5));
    fondo.addColorStop(0.42, conAlfa(color2, 0.85));
    fondo.addColorStop(0.7, conAlfa("#2a0f7a", 0.7));
    fondo.addColorStop(1, conAlfa("#2a0f7a", 0));
    disco(ctx, cx, cy, r * 1.5, fondo);
    ctx.lineCap = "round";
    for (let b = 0; b < 5; b++) {
      ctx.beginPath();
      for (let i = 0; i <= 22; i++) {
        const t = i / 22;
        const a = gira * (t * 3.4 + (b / 5) * DOS_PI);
        ctx.lineTo(cx + Math.cos(a) * r * 1.22 * t, cy + Math.sin(a) * r * 1.22 * t * 0.86);
      }
      ctx.strokeStyle = b % 2 ? conAlfa(claro(color, 0.4), 0.9) : conAlfa(claro(color2, 0.4), 0.9);
      ctx.lineWidth = u * 0.17;
      ctx.stroke();
    }
    disco(ctx, cx, cy, r * 0.2, "#ffffff");
  };
  vortice(x + w - u * 0.8, y + u * 0.8, u * 2.5, 1);
  vortice(x + u * 0.7, y + h - u * 0.7, u * 2.1, -1);
  // Esquirlas que se lleva
  for (const [px, py, t, giro, tinte] of [
    [x + w - u * 4.6, y - u * 0.2, 1.5, 0.5, color], [x + w - u * 6.6, y + u * 0.6, 0.9, 1.4, color2], [x + w + u * 0.2, y + u * 4.8, 1.4, 2.2, color2],
    [x + u * 4.2, y + h + u * 0.1, 1.4, 2.6, color], [x + u * 6, y + h - u * 0.6, 0.8, 0.8, color2], [x - u * 0.1, y + h - u * 4.4, 1.2, 1.1, color],
    [x + u * 0.4, y + u * 0.6, 1.5, 0.3, color2], [x + w - u * 0.5, y + h - u * 0.5, 1.5, 1.9, color]
  ]) {
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(giro);
    pieza(ctx, () => camino(ctx, [[0, -t * u * 0.75], [t * u * 0.4, 0], [0, t * u * 0.75], [-t * u * 0.4, 0]]), claro(tinte, 0.25), "#1a0b4a", Math.max(1.2, u * 0.12));
    camino(ctx, [[0, -t * u * 0.75], [0, t * u * 0.75], [-t * u * 0.4, 0]]);
    ctx.fillStyle = "rgba(255, 255, 255, 0.55)";
    ctx.fill();
    ctx.restore();
  }
}

// ---------- Zona Safari: cañas atadas, hojas grandes, huellas y la Safari Ball ----------

export function acampada(ctx, x, y, w, h, u, azar, color, color2) {
  const g = Math.max(1.5, u * 0.14);
  const tinta = oscuro(color, 0.66);
  // Una caña de bambú de punta a punta, con sus nudos
  const cana = (x0, y0, largo, deLado) => {
    ctx.save();
    ctx.translate(x0, y0);
    if (deLado) ctx.rotate(Math.PI / 2);
    const gr = u * 0.82;
    const tono = ctx.createLinearGradient(0, -gr / 2, 0, gr / 2);
    tono.addColorStop(0, claro(color, 0.5));
    tono.addColorStop(0.5, color);
    tono.addColorStop(1, oscuro(color, 0.34));
    pieza(ctx, () => caja(ctx, 0, -gr / 2, largo, gr, gr * 0.4), tono, tinta, g);
    for (let d = u * (1.6 + azar() * 2); d < largo - u; d += u * (3.4 + azar() * 1.4)) {
      pieza(ctx, () => caja(ctx, d, -gr * 0.62, u * 0.28, gr * 1.24, u * 0.12), claro(color, 0.3), tinta, g * 0.8);
    }
    ctx.restore();
  };
  cana(x - u * 1.5, y + u * 0.1, w + u * 3, false);
  cana(x - u * 1.5, y + h - u * 0.1, w + u * 3, false);
  cana(x + u * 0.1, y - u * 1.5, h + u * 3, true);
  cana(x + w - u * 0.1, y - u * 1.5, h + u * 3, true);
  // Las cuerdas que las atan
  for (const [px, py] of [[x, y], [x + w, y], [x, y + h], [x + w, y + h]]) {
    for (const giro of [Math.PI / 4, -Math.PI / 4]) {
      for (const d of [-0.26, 0, 0.26]) {
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(giro);
        pieza(ctx, () => caja(ctx, -u * 0.86, d * u - u * 0.13, u * 1.72, u * 0.26, u * 0.13), "#e6d3a2", "#6d5426", g * 0.7);
        ctx.restore();
      }
    }
  }
  // Las hojas de costilla, en dos esquinas
  const hoja = (px, py, giro, t, tinte) => {
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(giro);
    const [a, l] = [t * 0.62, t];
    pieza(ctx, () => {
      ctx.beginPath();
      ctx.moveTo(0, 0);
      const borde = [[0.55, -0.1], [0.98, -0.34], [0.5, -0.4], [1.06, -0.62], [0.46, -0.62], [0.86, -0.88], [0.34, -0.82]];
      for (const [bx, by] of borde) ctx.lineTo(bx * a, by * l);
      ctx.lineTo(0, -l * 1.1);
      for (const [bx, by] of borde.slice().reverse()) ctx.lineTo(-bx * a, by * l);
      ctx.closePath();
    }, tinte, oscuro(tinte, 0.58), g);
    ctx.strokeStyle = claro(tinte, 0.35);
    ctx.lineWidth = g * 0.9;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -l * 0.98);
    for (const by of [0.26, 0.5, 0.72]) {
      ctx.moveTo(-a * 0.55, -l * (by + 0.1));
      ctx.lineTo(0, -l * by);
      ctx.lineTo(a * 0.55, -l * (by + 0.1));
    }
    ctx.stroke();
    ctx.restore();
  };
  enEsquinas(ctx, x, y, w, h, ["ad", "bi"], () => {
    hoja(u * 1.2, u * 0.4, 1.95, u * 4.6, "#3f7d3a");
    hoja(u * 0.4, u * 1.2, 2.75, u * 4.2, "#5a9a45");
    hoja(u * 0.4, u * 0.4, 2.35, u * 4.4, "#2f6a35");
  });
  // La Safari Ball, colgando de la esquina de arriba
  const [cx, cy, r] = [x + w - u * 1.1, y + u * 1.1, u * 1.5];
  disco(ctx, cx, cy, r + g * 0.7, "#23281a");
  disco(ctx, cx, cy, r, "#f1ead2");
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, Math.PI, 0);
  ctx.clip();
  disco(ctx, cx, cy, r, "#6f8b3f");
  ctx.fillStyle = "#3f5a27";
  for (const [dx, dy, t] of [[-0.5, -0.6, 0.34], [0.3, -0.75, 0.3], [0.62, -0.3, 0.26], [-0.8, -0.18, 0.24], [0, -0.32, 0.2]]) {
    ctx.beginPath();
    ctx.ellipse(cx + dx * r, cy + dy * r, t * r, t * r * 0.7, 0.4, 0, DOS_PI);
    ctx.fill();
  }
  ctx.restore();
  ctx.fillStyle = "#23281a";
  ctx.fillRect(cx - r, cy - r * 0.09, r * 2, r * 0.18);
  disco(ctx, cx, cy, r * 0.34, "#23281a");
  disco(ctx, cx, cy, r * 0.21, "#f1ead2");
  // Las huellas que pasan por abajo
  ctx.fillStyle = conAlfa(color2, 0.9);
  for (let i = 0; i < 4; i++) {
    const [px, py] = [x + w - u * (3.4 + i * 2.3), y + h - u * (i % 2 ? 0.75 : -0.55)];
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(-Math.PI / 2 + (i % 2 ? 0.14 : -0.14));
    ctx.beginPath();
    ctx.ellipse(0, u * 0.14, u * 0.4, u * 0.33, 0, 0, DOS_PI);
    for (const [dx, dy] of [[-0.42, -0.24], [-0.15, -0.46], [0.15, -0.46], [0.42, -0.24]]) {
      ctx.moveTo(dx * u + u * 0.13, dy * u);
      ctx.ellipse(dx * u, dy * u, u * 0.13, u * 0.18, 0, 0, DOS_PI);
    }
    ctx.fill();
    ctx.restore();
  }
}
