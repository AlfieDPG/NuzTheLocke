// ---------- Overlays: cuentas con colores («#rrggbb») y azar fijo ----------
//
// Un color también puede ser NADA: transparente. No es lo mismo que «» (sin elegir: el automático o el de
// serie). Vale tal cual en un lienzo, y lo que salga de mezclarlo u oscurecerlo tampoco se ve.

export const NADA = "transparent";
export const esNada = (color) => color === NADA;

export function rgb(color) {
  const limpio = /^#[0-9a-f]{6}$/i.test(color || "") ? color : "#000000";
  return [1, 3, 5].map((i) => parseInt(limpio.slice(i, i + 2), 16));
}

export function mezclar(color, con, cuanto) {
  if (esNada(color)) return NADA;
  const a = rgb(color);
  const b = rgb(con);
  return `#${a.map((v, i) => Math.round(v + (b[i] - v) * cuanto).toString(16).padStart(2, "0")).join("")}`;
}

export const oscuro = (color, cuanto = 0.38) => mezclar(color, "#000000", cuanto);
export const claro = (color, cuanto = 0.3) => mezclar(color, "#ffffff", cuanto);

export function conAlfa(color, alfa = 1) {
  if (esNada(color)) return "rgba(0, 0, 0, 0)";
  const [r, g, b] = rgb(color);
  return `rgba(${r}, ${g}, ${b}, ${Math.max(0, Math.min(1, alfa))})`;
}

// Para un degradado: lo transparente, del color al que va (si no, pasaría por el negro)
export const haciaColor = (color, otro) => (esNada(color) ? conAlfa(otro, 0) : color);

export const luz = (color) => {
  const [r, g, b] = rgb(color);
  return (r * 0.299 + g * 0.587 + b * 0.114) / 255;
};
export const esClaro = (color) => luz(color) > 0.62;

// La sombra de lo que se pinte ahora. El lienzo no la encoge con lo demás: se hace aquí
export function sombrear(ctx, color, difusion = 0, dx = 0, dy = 0) {
  const m = ctx.getTransform ? ctx.getTransform() : { a: 1, b: 0 };
  const e = Math.hypot(m.a, m.b) || 1;
  ctx.shadowColor = color;
  ctx.shadowBlur = difusion * e;
  ctx.shadowOffsetX = dx * e;
  ctx.shadowOffsetY = dy * e;
}

// Azar fijo: con la misma semilla, siempre la misma serie
export function azarDe(...numeros) {
  let s = numeros.reduce((suma, n, i) => suma ^ Math.imul(Math.round(n) + 1, [73856093, 19349663, 83492791, 39916801][i % 4]), 2654435);
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
