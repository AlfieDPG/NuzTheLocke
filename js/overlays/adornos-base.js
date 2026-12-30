// ---------- Overlays: lo que comparten los adornos (./adornos.js y ./adornos-escenas.js) ----------

import { trazar } from "./formas.js";

// Una forma lisa con su borde más oscuro
export function pieza(ctx, trazo, relleno, borde, grosor) {
  trazo();
  ctx.fillStyle = relleno;
  ctx.fill();
  ctx.lineJoin = "round";
  ctx.lineWidth = grosor;
  ctx.strokeStyle = borde;
  ctx.stroke();
}

// Una forma de ./formas.js con su borde
export function figura(ctx, id, x, y, w, h, relleno, borde, grosor, giro = 0) {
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
export function enEsquinas(ctx, x, y, w, h, cuales, dibujar) {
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
