// ---------- Overlays: las formas ----------
//
// Cualquier pieza de un overlay (la caja de un Pokémon, una medalla, un rótulo, la cámara, un recuadro)
// puede tener cualquiera de estas siluetas. Todas se dibujan dentro de una caja (x, y, w, h):
//
//   trazar(ctx, id, x, y, w, h, radio, dentro)
//     añade la silueta al trazo de ahora (sin beginPath: así se juntan dos para un marco). «radio»: lo
//     redondas que van las esquinas, en las que tienen; «dentro»: tantos píxeles hacia dentro.
//
//   hueco: [izquierda, arriba, derecha, abajo], qué parte de la caja queda libre para lo de dentro
//   grupo: «basicas» (geométricas), «cajas» (para meter cosas), «papel» (irregulares) o «dibujos» (para adornar)
//   regular: en su dibujito va igual de alta que de ancha; medida: [ancho, alto] con los que se añade

const DOS_PI = Math.PI * 2;

// Azar fijo: siempre el mismo borde para la misma forma
const ruido = (i, semilla = 1) => {
  const n = Math.sin(i * 127.1 + semilla * 311.7) * 43758.5453;
  return n - Math.floor(n);
};

// ---------- Ayudas ----------

function rectangulo(ctx, x, y, w, h, r) {
  const radio = Math.max(0, Math.min(r || 0, w / 2, h / 2));
  if (ctx.roundRect) ctx.roundRect(x, y, w, h, radio);
  else ctx.rect(x, y, w, h);
}

// Un polígono con las esquinas redondeadas; en cada una, lo que admitan sus dos lados
export function poligono(ctx, puntos, r = 0) {
  const n = puntos.length;
  if (r <= 0.5) {
    puntos.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
    ctx.closePath();
    return;
  }
  const largo = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const medio = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const [sx, sy] = medio(puntos[n - 1], puntos[0]);
  ctx.moveTo(sx, sy);
  for (let i = 0; i < n; i++) {
    const antes = puntos[(i + n - 1) % n];
    const p = puntos[i];
    const luego = puntos[(i + 1) % n];
    const lado = Math.min(largo(antes, p), largo(p, luego)) / 2;
    const coseno = ((antes[0] - p[0]) * (luego[0] - p[0]) + (antes[1] - p[1]) * (luego[1] - p[1])) / Math.max(0.001, largo(antes, p) * largo(p, luego));
    const angulo = Math.acos(Math.max(-1, Math.min(1, coseno)));
    const [mx, my] = medio(p, luego);
    ctx.arcTo(p[0], p[1], mx, my, Math.max(0, Math.min(r, lado * Math.tan(angulo / 2) * 0.98)));
    ctx.lineTo(mx, my);
  }
  ctx.closePath();
}

// Puntos de 0 a 1, a la caja
const enCaja = (puntos, x, y, w, h) => puntos.map(([px, py]) => [x + px * w, y + py * h]);
const deLados = (puntos) => (ctx, x, y, w, h, r) => poligono(ctx, enCaja(puntos, x, y, w, h), r);

// Órdenes de un dibujo de 0 a 1: ["M", x, y], ["L", x, y], ["C", ...6], ["Q", ...4], ["Z"]
const deCurvas = (ordenes) => (ctx, x, y, w, h) => {
  const X = (v) => x + v * w;
  const Y = (v) => y + v * h;
  for (const [que, ...v] of ordenes) {
    if (que === "M") ctx.moveTo(X(v[0]), Y(v[1]));
    else if (que === "L") ctx.lineTo(X(v[0]), Y(v[1]));
    else if (que === "Q") ctx.quadraticCurveTo(X(v[0]), Y(v[1]), X(v[2]), Y(v[3]));
    else if (que === "C") ctx.bezierCurveTo(X(v[0]), Y(v[1]), X(v[2]), Y(v[3]), X(v[4]), Y(v[5]));
    else ctx.closePath();
  }
};

const puntas = (cuantas, dentro, giro = 0) => Array.from({ length: cuantas * 2 }, (_, i) => {
  const a = (i * Math.PI) / cuantas - Math.PI / 2 + giro;
  const d = i % 2 ? dentro : 0.5;
  return [0.5 + Math.cos(a) * d, 0.5 + Math.sin(a) * d];
});

// ---------- Todas ----------

// Un hueco con la misma silueta, a una distancia del borde: lo de fuera hacia un lado y lo de dentro hacia el otro
const alReves = (puntos) => puntos.slice().reverse();
const esquinasDe = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];

export const FORMAS = {
  // Geométricas: para montar algo por capas (./letreros.js)
  rectangulo: { nombre: "Rectángulo", grupo: "basicas", hueco: [0, 0, 1, 1], trazo: (ctx, x, y, w, h) => poligono(ctx, esquinasDe(x, y, w, h), 0) },
  linea: { nombre: "overlay|Línea", grupo: "basicas", hueco: [0, 0, 1, 1], medida: [420, 12], muestra: 0.12, trazo: (ctx, x, y, w, h) => rectangulo(ctx, x, y, w, h, Math.min(w, h) / 2) },
  semicirculo: {
    nombre: "Semicírculo", grupo: "basicas", hueco: [0.16, 0.24, 0.84, 1], medida: [360, 180],
    trazo(ctx, x, y, w, h) {
      ctx.moveTo(x, y + h);
      ctx.ellipse(x + w / 2, y + h, w / 2, h, 0, Math.PI, DOS_PI);
      ctx.closePath();
    }
  },
  cuarto: {
    nombre: "Cuarto de círculo", grupo: "basicas", regular: true, hueco: [0.3, 0.3, 1, 1], medida: [260, 260],
    trazo(ctx, x, y, w, h) {
      ctx.moveTo(x + w, y + h);
      ctx.lineTo(x, y + h);
      ctx.ellipse(x + w, y + h, w, h, 0, Math.PI, Math.PI * 1.5);
      ctx.closePath();
    }
  },
  aro: {
    nombre: "Aro", grupo: "basicas", regular: true, hueco: [0.2, 0.2, 0.8, 0.8], medida: [280, 280],
    trazo(ctx, x, y, w, h) {
      const g = Math.min(w, h) * 0.07;
      ctx.moveTo(x + w, y + h / 2);
      ctx.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, DOS_PI);
      ctx.closePath();
      ctx.moveTo(x + w - g, y + h / 2);
      ctx.ellipse(x + w / 2, y + h / 2, w / 2 - g, h / 2 - g, 0, 0, DOS_PI, true);
      ctx.closePath();
    }
  },
  marcoFino: {
    nombre: "Marco fino", grupo: "basicas", hueco: [0.06, 0.08, 0.94, 0.92],
    trazo(ctx, x, y, w, h) {
      const g = Math.max(2, Math.min(w, h) * 0.035);
      poligono(ctx, esquinasDe(x, y, w, h), 0);
      poligono(ctx, alReves(esquinasDe(x + g, y + g, w - g * 2, h - g * 2)), 0);
    }
  },
  marcoGordo: {
    nombre: "Marco grueso", grupo: "basicas", hueco: [0.14, 0.14, 0.86, 0.86],
    trazo(ctx, x, y, w, h) {
      const g = Math.min(w, h) * 0.13;
      poligono(ctx, esquinasDe(x, y, w, h), 0);
      poligono(ctx, alReves(esquinasDe(x + g, y + g, w - g * 2, h - g * 2)), 0);
    }
  },
  trianguloRecto: { nombre: "Triángulo rectángulo", grupo: "basicas", regular: true, hueco: [0.08, 0.44, 0.6, 0.94], medida: [260, 260], trazo: deLados([[0, 0], [1, 1], [0, 1]]) },
  trapecio: { nombre: "Trapecio", grupo: "basicas", hueco: [0.16, 0, 0.84, 1], trazo: deLados([[0.18, 0], [0.82, 0], [1, 1], [0, 1]]) },
  pentagono: { nombre: "Pentágono", grupo: "basicas", regular: true, hueco: [0.18, 0.28, 0.82, 0.92], medida: [280, 270], trazo: deLados([[0.5, 0], [1, 0.38], [0.81, 1], [0.19, 1], [0, 0.38]]) },
  estrella4: { nombre: "Estrella de 4 puntas", grupo: "basicas", regular: true, hueco: [0.32, 0.32, 0.68, 0.68], medida: [260, 260], trazo: deLados(puntas(4, 0.19)) },
  estrella6: { nombre: "Estrella de 6 puntas", grupo: "basicas", regular: true, hueco: [0.26, 0.26, 0.74, 0.74], medida: [260, 260], trazo: deLados(puntas(6, 0.29)) },
  estrella8: { nombre: "Estrella de 8 puntas", grupo: "basicas", regular: true, hueco: [0.22, 0.22, 0.78, 0.78], medida: [260, 260], trazo: deLados(puntas(8, 0.36)) },
  flechaFina: {
    nombre: "Flecha fina", grupo: "basicas", hueco: [0.04, 0.3, 0.7, 0.7], medida: [420, 120],
    trazo(ctx, x, y, w, h) {
      const c = Math.min(h, w * 0.5);
      const [a, b] = [y + h * 0.34, y + h * 0.66];
      poligono(ctx, [[x, a], [x + w - c, a], [x + w - c, y], [x + w, y + h / 2], [x + w - c, y + h], [x + w - c, b], [x, b]], 0);
    }
  },
  flechaDoble: {
    nombre: "Flecha doble", grupo: "basicas", hueco: [0.24, 0.3, 0.76, 0.7], medida: [420, 120],
    trazo(ctx, x, y, w, h) {
      const c = Math.min(h, w * 0.35);
      const [a, b] = [y + h * 0.34, y + h * 0.66];
      poligono(ctx, [[x, y + h / 2], [x + c, y], [x + c, a], [x + w - c, a], [x + w - c, y], [x + w, y + h / 2], [x + w - c, y + h], [x + w - c, b], [x + c, b], [x + c, y + h]], 0);
    }
  },
  angulo: { nombre: "Punta", grupo: "basicas", regular: true, hueco: [0.3, 0.2, 0.7, 0.8], medida: [200, 260], trazo: deLados([[0, 0], [0.5, 0], [1, 0.5], [0.5, 1], [0, 1], [0.5, 0.5]]) },
  rayas: {
    nombre: "Rayas inclinadas", grupo: "basicas", hueco: [0.1, 0.1, 0.9, 0.9],
    trazo(ctx, x, y, w, h) {
      for (let i = 0; i < 3; i++) poligono(ctx, enCaja([[0.2 + i * 0.32, 0], [0.36 + i * 0.32, 0], [0.16 + i * 0.32, 1], [i * 0.32, 1]], x, y, w, h), 0);
    }
  },
  onda: {
    nombre: "Onda", grupo: "basicas", hueco: [0.02, 0.24, 0.98, 0.76], medida: [520, 150],
    trazo: deCurvas([["M", 0, 0.2], ["C", 0.2, -0.12, 0.3, -0.02, 0.5, 0.14], ["C", 0.7, 0.3, 0.82, 0.3, 1, 0.06], ["L", 1, 0.8], ["C", 0.8, 1.12, 0.7, 1.02, 0.5, 0.86], ["C", 0.3, 0.7, 0.18, 0.7, 0, 0.94], ["Z"]])
  },
  // Para meter cosas
  tarjeta: { nombre: "Tarjeta", grupo: "cajas", hueco: [0, 0, 1, 1], trazo: rectangulo },
  pildora: { nombre: "Píldora", grupo: "cajas", hueco: [0.06, 0, 0.94, 1], trazo: (ctx, x, y, w, h) => rectangulo(ctx, x, y, w, h, Math.min(w, h) / 2) },
  circulo: {
    nombre: "Círculo", grupo: "basicas", hueco: [0.14, 0.12, 0.86, 0.86], cuadrada: true,
    trazo(ctx, x, y, w, h) {
      const r = Math.min(w, h) / 2;
      ctx.moveTo(x + w / 2 + r, y + h / 2);
      ctx.arc(x + w / 2, y + h / 2, r, 0, DOS_PI);
      ctx.closePath();
    }
  },
  ovalo: {
    nombre: "Óvalo", grupo: "basicas", hueco: [0.14, 0.12, 0.86, 0.86],
    trazo(ctx, x, y, w, h) {
      ctx.moveTo(x + w, y + h / 2);
      ctx.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, DOS_PI);
      ctx.closePath();
    }
  },
  hexagono: { nombre: "Hexágono", grupo: "basicas", hueco: [0.12, 0.12, 0.88, 0.82], trazo: deLados([[0.5, 0], [1, 0.25], [1, 0.75], [0.5, 1], [0, 0.75], [0, 0.25]]) },
  hexagonoPlano: { nombre: "Hexágono tumbado", grupo: "basicas", hueco: [0.14, 0.06, 0.86, 0.94], trazo: deLados([[0.25, 0], [0.75, 0], [1, 0.5], [0.75, 1], [0.25, 1], [0, 0.5]]) },
  octogono: { nombre: "Octógono", grupo: "basicas", hueco: [0.1, 0.08, 0.9, 0.92], trazo: deLados([[0.29, 0], [0.71, 0], [1, 0.29], [1, 0.71], [0.71, 1], [0.29, 1], [0, 0.71], [0, 0.29]]) },
  rombo: { nombre: "Rombo", grupo: "basicas", hueco: [0.24, 0.2, 0.76, 0.78], trazo: deLados([[0.5, 0], [1, 0.5], [0.5, 1], [0, 0.5]]) },
  inclinada: {
    nombre: "Inclinada", grupo: "cajas", hueco: [0.1, 0, 0.9, 1],
    trazo(ctx, x, y, w, h, r) {
      const c = Math.min(h * 0.3, w * 0.22);
      poligono(ctx, [[x + c, y], [x + w, y], [x + w - c, y + h], [x, y + h]], r);
    }
  },
  chaflan: {
    nombre: "Esquinas cortadas", grupo: "cajas", hueco: [0.02, 0.02, 0.98, 0.98],
    // (en algo grande, como la pantalla del juego, el corte no crece: taparía juego; «radio» lo agranda)
    trazo(ctx, x, y, w, h, r) {
      const c = Math.min(Math.min(w, h) * 0.16, 26 + r);
      poligono(ctx, [[x + c, y], [x + w - c, y], [x + w, y + c], [x + w, y + h - c], [x + w - c, y + h], [x + c, y + h], [x, y + h - c], [x, y + c]], 0);
    }
  },
  tecnica: {
    nombre: "Técnica", grupo: "cajas", hueco: [0.02, 0.04, 0.98, 0.96],
    trazo(ctx, x, y, w, h, r) {
      const c = Math.min(Math.min(w, h) * 0.2, 30 + r);
      const m = Math.min(c * 0.4, w * 0.05);
      const largo = Math.min(w * 0.34, h * 1.4);
      poligono(ctx, [[x + c, y], [x + w - largo, y], [x + w - largo + m, y + m], [x + w, y + m], [x + w, y + h - c], [x + w - c, y + h], [x + largo, y + h], [x + largo - m, y + h - m], [x, y + h - m], [x, y + c]], 0);
    }
  },
  pixelada: {
    nombre: "Pixelada", grupo: "cajas", hueco: [0.03, 0.03, 0.97, 0.97],
    trazo(ctx, x, y, w, h, r) {
      const u = Math.max(2, Math.min(r || Math.min(w, h) * 0.06, Math.min(w, h) / 7));
      poligono(ctx, [
        [x + u * 2, y], [x + w - u * 2, y], [x + w - u * 2, y + u], [x + w - u, y + u], [x + w - u, y + u * 2], [x + w, y + u * 2],
        [x + w, y + h - u * 2], [x + w - u, y + h - u * 2], [x + w - u, y + h - u], [x + w - u * 2, y + h - u], [x + w - u * 2, y + h], [x + u * 2, y + h],
        [x + u * 2, y + h - u], [x + u, y + h - u], [x + u, y + h - u * 2], [x, y + h - u * 2], [x, y + u * 2], [x + u, y + u * 2], [x + u, y + u], [x + u * 2, y + u]
      ], 0);
    }
  },
  arco: {
    nombre: "Arco", grupo: "cajas", hueco: [0.06, 0.1, 0.94, 0.98],
    trazo(ctx, x, y, w, h) {
      const r = Math.min(w / 2, h * 0.6);
      ctx.moveTo(x, y + h);
      ctx.lineTo(x, y + r);
      ctx.ellipse(x + w / 2, y + r, w / 2, r, 0, Math.PI, DOS_PI);
      ctx.lineTo(x + w, y + h);
      ctx.closePath();
    }
  },
  lapida: {
    nombre: "Lápida", grupo: "cajas", hueco: [0.12, 0.1, 0.88, 0.94],
    trazo(ctx, x, y, w, h) {
      const s = w * 0.09;
      const r = Math.min((w - s * 2) / 2, h * 0.5);
      const pie = h * 0.1;
      ctx.moveTo(x, y + h);
      ctx.lineTo(x, y + h - pie);
      ctx.lineTo(x + s, y + h - pie);
      ctx.lineTo(x + s, y + r);
      ctx.ellipse(x + w / 2, y + r, w / 2 - s, r, 0, Math.PI, DOS_PI);
      ctx.lineTo(x + w - s, y + h - pie);
      ctx.lineTo(x + w, y + h - pie);
      ctx.lineTo(x + w, y + h);
      ctx.closePath();
    }
  },
  escudo: {
    nombre: "Escudo", grupo: "cajas", hueco: [0.1, 0.06, 0.9, 0.78],
    trazo: deCurvas([["M", 0, 0.08], ["Q", 0.28, 0.1, 0.5, 0], ["Q", 0.72, 0.1, 1, 0.08], ["L", 1, 0.5], ["C", 1, 0.78, 0.76, 0.92, 0.5, 1], ["C", 0.24, 0.92, 0, 0.78, 0, 0.5], ["Z"]])
  },
  ticket: {
    nombre: "Entrada", grupo: "cajas", hueco: [0.08, 0, 0.92, 1],
    trazo(ctx, x, y, w, h, r) {
      const b = Math.min(h * 0.16, w * 0.1);
      const e = Math.min(r || 0, (h - b * 2) / 2.2, w / 3);
      ctx.moveTo(x + e, y);
      ctx.lineTo(x + w - e, y);
      ctx.arcTo(x + w, y, x + w, y + e, e);
      ctx.lineTo(x + w, y + h / 2 - b);
      ctx.arc(x + w, y + h / 2, b, -Math.PI / 2, Math.PI / 2, true);
      ctx.lineTo(x + w, y + h - e);
      ctx.arcTo(x + w, y + h, x + w - e, y + h, e);
      ctx.lineTo(x + e, y + h);
      ctx.arcTo(x, y + h, x, y + h - e, e);
      ctx.lineTo(x, y + h / 2 + b);
      ctx.arc(x, y + h / 2, b, Math.PI / 2, -Math.PI / 2, true);
      ctx.lineTo(x, y + e);
      ctx.arcTo(x, y, x + e, y, e);
      ctx.closePath();
    }
  },
  etiqueta: {
    nombre: "Etiqueta", grupo: "cajas", hueco: [0.1, 0, 0.98, 1],
    trazo(ctx, x, y, w, h, r) {
      const c = Math.min(h * 0.5, w * 0.24);
      poligono(ctx, [[x + c, y], [x + w, y], [x + w, y + h], [x + c, y + h], [x, y + h / 2]], Math.min(r || 0, h * 0.2));
    }
  },
  flecha: {
    nombre: "Flecha", grupo: "cajas", hueco: [0.04, 0, 0.88, 1],
    trazo(ctx, x, y, w, h, r) {
      const c = Math.min(h * 0.5, w * 0.24);
      poligono(ctx, [[x, y], [x + w - c, y], [x + w, y + h / 2], [x + w - c, y + h], [x, y + h]], Math.min(r || 0, h * 0.2));
    }
  },
  cinta: {
    nombre: "Cinta", grupo: "cajas", hueco: [0.1, 0, 0.9, 1],
    trazo(ctx, x, y, w, h) {
      const c = Math.min(h * 0.42, w * 0.14);
      poligono(ctx, [[x, y], [x + w, y], [x + w - c, y + h / 2], [x + w, y + h], [x, y + h], [x + c, y + h / 2]], 0);
    }
  },
  cintaPlegada: {
    nombre: "Cinta curvada", grupo: "cajas", hueco: [0.12, 0.06, 0.88, 0.8],
    trazo: deCurvas([["M", 0, 0.3], ["Q", 0.08, 0.34, 0.16, 0.3], ["L", 0.16, 0.12], ["Q", 0.5, -0.1, 0.84, 0.12], ["L", 0.84, 0.3], ["Q", 0.92, 0.34, 1, 0.3], ["L", 0.94, 0.66], ["L", 1, 1], ["Q", 0.9, 1.02, 0.8, 0.94], ["L", 0.8, 0.82], ["Q", 0.5, 0.66, 0.2, 0.82], ["L", 0.2, 0.94], ["Q", 0.1, 1.02, 0, 1], ["L", 0.06, 0.66], ["Z"]])
  },
  etiquetaDoble: {
    nombre: "Cinta de dos colas", grupo: "cajas", hueco: [0.12, 0, 0.88, 1],
    trazo(ctx, x, y, w, h) {
      const c = Math.min(h * 0.45, w * 0.1);
      const corte = Math.min(w * 0.18, h * 1.6);
      for (const [a, b, d] of [[x, x + corte, c], [x + w, x + w - corte, -c]]) poligono(ctx, d > 0 ? [[a, y], [b, y], [b, y + h], [a, y + h], [a + d, y + h / 2]] : [[b, y], [a, y], [a + d, y + h / 2], [a, y + h], [b, y + h]], 0);
    }
  },
  bocadilloPensar: {
    nombre: "Pensamiento", grupo: "cajas", hueco: [0.14, 0.14, 0.86, 0.68],
    trazo(ctx, x, y, w, h) {
      FORMAS.nube.trazo(ctx, x, y - h * 0.02, w, h * 0.82);
      for (const [px, py, r] of [[0.26, 0.86, 0.055], [0.17, 0.96, 0.035]]) {
        ctx.moveTo(x + px * w + r * h, y + py * h);
        ctx.arc(x + px * w, y + py * h, r * h, 0, DOS_PI);
        ctx.closePath();
      }
    }
  },
  pendon: {
    nombre: "Pendón", grupo: "cajas", hueco: [0.06, 0.02, 0.94, 0.82],
    trazo(ctx, x, y, w, h) {
      const c = Math.min(w * 0.3, h * 0.16);
      poligono(ctx, [[x, y], [x + w, y], [x + w, y + h], [x + w / 2, y + h - c], [x, y + h]], 0);
    }
  },
  bocadillo: {
    nombre: "Bocadillo", grupo: "cajas", hueco: [0.05, 0.03, 0.95, 0.8],
    trazo(ctx, x, y, w, h, r) {
      const cola = h * 0.17;
      const b = y + h - cola;
      const e = Math.min(r || h * 0.18, (h - cola) / 2, w / 4);
      ctx.moveTo(x + e, y);
      ctx.lineTo(x + w - e, y);
      ctx.arcTo(x + w, y, x + w, y + e, e);
      ctx.lineTo(x + w, b - e);
      ctx.arcTo(x + w, b, x + w - e, b, e);
      ctx.lineTo(x + w * 0.4, b);
      ctx.lineTo(x + w * 0.2, y + h);
      ctx.lineTo(x + w * 0.24, b);
      ctx.lineTo(x + e, b);
      ctx.arcTo(x, b, x, b - e, e);
      ctx.lineTo(x, y + e);
      ctx.arcTo(x, y, x + e, y, e);
      ctx.closePath();
    }
  },

  // Irregulares
  papel: {
    nombre: "Papel roto", grupo: "papel", hueco: [0.03, 0.06, 0.97, 0.94],
    trazo(ctx, x, y, w, h) {
      const paso = Math.max(5, Math.min(w, h) * 0.07);
      const m = Math.min(w, h) * 0.05;
      const puntos = [];
      const lado = (cuantos, poner, semilla) => {
        for (let i = 0; i < cuantos; i++) poner(i / cuantos, ruido(i, semilla) * m);
      };
      lado(Math.max(4, Math.round(w / paso)), (t, d) => puntos.push([x + t * w, y + d]), 1);
      lado(Math.max(3, Math.round(h / paso / 1.6)), (t, d) => puntos.push([x + w - d * 0.6, y + t * h]), 2);
      lado(Math.max(4, Math.round(w / paso)), (t, d) => puntos.push([x + w - t * w, y + h - d]), 3);
      lado(Math.max(3, Math.round(h / paso / 1.6)), (t, d) => puntos.push([x + d * 0.6, y + h - t * h]), 4);
      poligono(ctx, puntos, 0);
    }
  },
  celo: {
    nombre: "Cinta adhesiva", grupo: "papel", hueco: [0.06, 0.04, 0.94, 0.96],
    trazo(ctx, x, y, w, h) {
      const n = Math.max(4, Math.round(h / 7));
      const m = Math.min(h * 0.12, w * 0.05);
      const puntos = [];
      for (let i = 0; i <= n; i++) puntos.push([x + (i % 2 ? m : 0), y + h - (i / n) * h]);
      for (let i = 0; i <= n; i++) puntos.push([x + w - (i % 2 ? m : 0), y + (i / n) * h]);
      poligono(ctx, puntos, 0);
    }
  },
  brochazo: {
    nombre: "Brochazo", grupo: "papel", hueco: [0.08, 0.14, 0.92, 0.86],
    trazo(ctx, x, y, w, h) {
      const puntos = [];
      const cerdas = 9;
      const arriba = 14;
      for (let i = 0; i <= arriba; i++) puntos.push([x + w * (0.05 + 0.9 * (i / arriba)), y + h * (0.05 + ruido(i, 7) * 0.09)]);
      for (let i = 0; i <= cerdas; i++) puntos.push([x + w * (1 - (i % 2 ? 0.05 + ruido(i, 8) * 0.07 : ruido(i, 9) * 0.03)), y + h * (0.1 + 0.8 * (i / cerdas))]);
      for (let i = 0; i <= arriba; i++) puntos.push([x + w * (0.95 - 0.9 * (i / arriba)), y + h * (0.95 - ruido(i, 10) * 0.09)]);
      for (let i = 0; i <= cerdas; i++) puntos.push([x + w * (i % 2 ? 0.05 + ruido(i, 11) * 0.06 : ruido(i, 12) * 0.03), y + h * (0.9 - 0.8 * (i / cerdas))]);
      poligono(ctx, puntos, Math.min(w, h) * 0.03);
    }
  },
  mancha: {
    nombre: "Mancha", grupo: "papel", hueco: [0.14, 0.14, 0.86, 0.86],
    trazo: deCurvas([["M", 0.5, 0.02], ["C", 0.72, -0.03, 0.84, 0.12, 0.92, 0.26], ["C", 1.04, 0.44, 1, 0.62, 0.9, 0.76], ["C", 0.8, 0.94, 0.66, 1, 0.48, 0.98], ["C", 0.28, 1, 0.12, 0.92, 0.06, 0.74], ["C", -0.03, 0.56, 0, 0.42, 0.08, 0.28], ["C", 0.16, 0.08, 0.32, 0.05, 0.5, 0.02], ["Z"]])
  },
  salpicadura: {
    nombre: "Salpicadura", grupo: "papel", hueco: [0.2, 0.2, 0.8, 0.8],
    trazo(ctx, x, y, w, h) {
      const puntos = Array.from({ length: 34 }, (_, i) => {
        const a = (i / 34) * DOS_PI - Math.PI / 2;
        const d = i % 2 ? 0.3 + ruido(i, 21) * 0.05 : 0.37 + ruido(i, 22) * 0.13;
        return [0.5 + Math.cos(a) * d, 0.5 + Math.sin(a) * d];
      });
      poligono(ctx, enCaja(puntos, x, y, w, h), Math.min(w, h) * 0.05);
      for (const [px, py, r] of [[0.08, 0.2, 0.035], [0.93, 0.14, 0.045], [0.96, 0.8, 0.03], [0.1, 0.88, 0.05]]) {
        const radio = r * Math.min(w, h);
        ctx.moveTo(x + px * w + radio, y + py * h);
        ctx.arc(x + px * w, y + py * h, radio, 0, DOS_PI);
        ctx.closePath();
      }
    }
  },
  nube: {
    nombre: "Nube", grupo: "papel", hueco: [0.14, 0.24, 0.86, 0.9],
    trazo: deCurvas([["M", 0.2, 0.96], ["C", 0.02, 0.98, -0.04, 0.72, 0.1, 0.62], ["C", 0, 0.38, 0.2, 0.24, 0.32, 0.32], ["C", 0.36, 0.02, 0.68, -0.04, 0.74, 0.26], ["C", 0.92, 0.18, 1.02, 0.42, 0.92, 0.58], ["C", 1.06, 0.7, 0.98, 0.98, 0.8, 0.96], ["Z"]])
  },

  // Para adornar (también valen de caja)
  corazon: {
    nombre: "Corazón", grupo: "dibujos", hueco: [0.18, 0.12, 0.82, 0.66],
    trazo: deCurvas([["M", 0.5, 0.97], ["C", 0.2, 0.74, 0, 0.55, 0, 0.31], ["C", 0, 0.12, 0.13, 0.03, 0.27, 0.03], ["C", 0.38, 0.03, 0.46, 0.09, 0.5, 0.19], ["C", 0.54, 0.09, 0.62, 0.03, 0.73, 0.03], ["C", 0.87, 0.03, 1, 0.12, 1, 0.31], ["C", 1, 0.55, 0.8, 0.74, 0.5, 0.97], ["Z"]])
  },
  corazonPixel: {
    nombre: "Corazón pixelado", grupo: "dibujos", hueco: [0.18, 0.12, 0.82, 0.66],
    trazo(ctx, x, y, w, h) {
      const p = [[1, 0], [3, 0], [3, 1], [4, 1], [4, 0], [6, 0], [6, 1], [7, 1], [7, 3], [6, 3], [6, 4], [5, 4], [5, 5], [4, 5], [4, 6], [3, 6], [3, 5], [2, 5], [2, 4], [1, 4], [1, 3], [0, 3], [0, 1], [1, 1]];
      poligono(ctx, enCaja(p.map(([a, b]) => [a / 7, b / 6]), x, y, w, h), 0);
    }
  },
  estrella: { nombre: "Estrella", grupo: "basicas", regular: true, hueco: [0.26, 0.28, 0.74, 0.74], trazo: (ctx, x, y, w, h, r) => poligono(ctx, enCaja(puntas(5, 0.225), x, y + h * 0.04, w, h), Math.min(r || Math.min(w, h) * 0.05, Math.min(w, h) * 0.08)) },
  destello: { nombre: "Destello", grupo: "dibujos", hueco: [0.34, 0.34, 0.66, 0.66], trazo: deCurvas([["M", 0.5, 0], ["Q", 0.54, 0.46, 1, 0.5], ["Q", 0.54, 0.54, 0.5, 1], ["Q", 0.46, 0.54, 0, 0.5], ["Q", 0.46, 0.46, 0.5, 0], ["Z"]]) },
  estallido: { nombre: "Estallido", grupo: "dibujos", hueco: [0.2, 0.2, 0.8, 0.8], trazo: (ctx, x, y, w, h) => poligono(ctx, enCaja(puntas(14, 0.4), x, y, w, h), 0) },
  sello: { nombre: "Sello", grupo: "dibujos", hueco: [0.16, 0.16, 0.84, 0.84], trazo: (ctx, x, y, w, h) => poligono(ctx, enCaja(puntas(18, 0.45), x, y, w, h), Math.min(w, h) * 0.03) },
  engranaje: {
    nombre: "Engranaje", grupo: "dibujos", hueco: [0.3, 0.3, 0.7, 0.7],
    trazo(ctx, x, y, w, h) {
      const dientes = 9;
      const puntos = [];
      for (let i = 0; i < dientes; i++) {
        for (const [d, r] of [[-0.3, 0.38], [-0.2, 0.5], [0.2, 0.5], [0.3, 0.38]]) {
          const a = ((i + d) / dientes) * DOS_PI - Math.PI / 2;
          puntos.push([0.5 + Math.cos(a) * r, 0.5 + Math.sin(a) * r]);
        }
      }
      poligono(ctx, enCaja(puntos, x, y, w, h), 0);
      ctx.moveTo(x + w * 0.66, y + h / 2);
      ctx.ellipse(x + w / 2, y + h / 2, w * 0.16, h * 0.16, 0, 0, DOS_PI, true);
      ctx.closePath();
    }
  },
  montana: { nombre: "Montaña", grupo: "dibujos", hueco: [0.24, 0.5, 0.76, 0.98], trazo: deLados([[0, 1], [0.34, 0.2], [0.44, 0.38], [0.62, 0], [1, 1]]) },
  sol: {
    nombre: "Sol", grupo: "dibujos", hueco: [0.3, 0.3, 0.7, 0.7],
    trazo(ctx, x, y, w, h) {
      ctx.moveTo(x + w * 0.78, y + h / 2);
      ctx.ellipse(x + w / 2, y + h / 2, w * 0.28, h * 0.28, 0, 0, DOS_PI);
      ctx.closePath();
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * DOS_PI - Math.PI / 2;
        const p = (d, r) => [0.5 + Math.cos(a + d) * r, 0.5 + Math.sin(a + d) * r];
        poligono(ctx, enCaja([p(-0.17, 0.33), p(0, 0.5), p(0.17, 0.33)], x, y, w, h), 0);
      }
    }
  },
  rayo: { nombre: "Rayo", grupo: "dibujos", hueco: [0.3, 0.2, 0.7, 0.7], trazo: deLados([[0.62, 0], [0.12, 0.56], [0.44, 0.56], [0.3, 1], [0.9, 0.38], [0.56, 0.38], [0.76, 0]]) },
  gota: { nombre: "Gota", grupo: "dibujos", hueco: [0.24, 0.4, 0.76, 0.9], trazo: deCurvas([["M", 0.5, 0], ["C", 0.6, 0.24, 0.9, 0.42, 0.9, 0.66], ["C", 0.9, 0.87, 0.72, 1, 0.5, 1], ["C", 0.28, 1, 0.1, 0.87, 0.1, 0.66], ["C", 0.1, 0.42, 0.4, 0.24, 0.5, 0], ["Z"]]) },
  llama: { nombre: "Llama", grupo: "dibujos", hueco: [0.24, 0.42, 0.76, 0.92], trazo: deCurvas([["M", 0.52, 0], ["C", 0.6, 0.2, 0.86, 0.3, 0.9, 0.58], ["C", 0.96, 0.84, 0.74, 1, 0.5, 1], ["C", 0.26, 1, 0.06, 0.86, 0.1, 0.6], ["C", 0.12, 0.44, 0.24, 0.38, 0.26, 0.22], ["C", 0.34, 0.3, 0.38, 0.38, 0.38, 0.46], ["C", 0.5, 0.36, 0.56, 0.18, 0.52, 0], ["Z"]]) },
  hoja: { nombre: "Hoja", grupo: "dibujos", hueco: [0.26, 0.26, 0.74, 0.74], trazo: deCurvas([["M", 0, 1], ["C", -0.02, 0.5, 0.16, 0.02, 1, 0], ["C", 0.98, 0.84, 0.5, 1.02, 0.14, 0.9], ["Q", 0.06, 0.94, 0, 1], ["Z"]]) },
  luna: { nombre: "Luna", grupo: "dibujos", hueco: [0.1, 0.24, 0.5, 0.76], trazo: deCurvas([["M", 0.72, 0.02], ["C", 0.34, 0.1, 0.3, 0.76, 0.94, 0.74], ["C", 0.78, 1.02, 0.4, 1.08, 0.18, 0.84], ["C", -0.1, 0.52, 0.06, -0.06, 0.72, 0.02], ["Z"]]) },
  corona: { nombre: "Corona", grupo: "dibujos", hueco: [0.14, 0.5, 0.86, 0.94], trazo: deLados([[0.08, 1], [0, 0.24], [0.27, 0.5], [0.5, 0], [0.73, 0.5], [1, 0.24], [0.92, 1]]) },
  triangulo: { nombre: "Triángulo", grupo: "basicas", regular: true, hueco: [0.28, 0.44, 0.72, 0.92], trazo: deLados([[0.5, 0], [1, 1], [0, 1]]) },
  cruz: { nombre: "Cruz", grupo: "dibujos", hueco: [0.34, 0.2, 0.66, 0.8], trazo: deLados([[0.36, 0], [0.64, 0], [0.64, 0.24], [0.94, 0.24], [0.94, 0.5], [0.64, 0.5], [0.64, 1], [0.36, 1], [0.36, 0.5], [0.06, 0.5], [0.06, 0.24], [0.36, 0.24]]) },
  mas: { nombre: "Botiquín", grupo: "dibujos", hueco: [0.2, 0.2, 0.8, 0.8], trazo: (ctx, x, y, w, h) => poligono(ctx, enCaja([[0.33, 0], [0.67, 0], [0.67, 0.33], [1, 0.33], [1, 0.67], [0.67, 0.67], [0.67, 1], [0.33, 1], [0.33, 0.67], [0, 0.67], [0, 0.33], [0.33, 0.33]], x, y, w, h), Math.min(w, h) * 0.05) },
  aspa: { nombre: "Aspa", grupo: "dibujos", hueco: [0.34, 0.34, 0.66, 0.66], trazo: deLados([[0.18, 0], [0.5, 0.32], [0.82, 0], [1, 0.18], [0.68, 0.5], [1, 0.82], [0.82, 1], [0.5, 0.68], [0.18, 1], [0, 0.82], [0.32, 0.5], [0, 0.18]]) },
  garras: {
    nombre: "Zarpazo", grupo: "dibujos", hueco: [0.2, 0.2, 0.8, 0.8],
    trazo(ctx, x, y, w, h) {
      for (const [a, b] of [[0.06, 0], [0.36, 0.05], [0.66, 0.12]]) {
        deCurvas([["M", a + 0.24, b], ["C", a + 0.24, 0.34, a + 0.14, 0.66, a - 0.06 + b, 0.98 - b], ["C", a + 0.02, 0.66, a + 0.08, 0.34, a + 0.24, b], ["Z"]])(ctx, x, y, w, h);
      }
    }
  },
  pokeball: {
    nombre: "Poké Ball", grupo: "dibujos", hueco: [0.14, 0.12, 0.86, 0.86], cuadrada: true,
    trazo(ctx, x, y, w, h) {
      // Las dos mitades y el botón, con la raya en medio al aire
      const r = Math.min(w, h) / 2;
      const cx = x + w / 2;
      const cy = y + h / 2;
      const a = Math.asin(0.1);
      const b = Math.asin(0.1 / 0.36);
      ctx.moveTo(cx - Math.cos(a) * r, cy - r * 0.1);
      ctx.arc(cx, cy, r, Math.PI + a, DOS_PI - a);
      ctx.lineTo(cx + Math.cos(b) * r * 0.36, cy - r * 0.1);
      ctx.arc(cx, cy, r * 0.36, -b, Math.PI + b, true);
      ctx.closePath();
      ctx.moveTo(cx + Math.cos(a) * r, cy + r * 0.1);
      ctx.arc(cx, cy, r, a, Math.PI - a);
      ctx.lineTo(cx - Math.cos(b) * r * 0.36, cy + r * 0.1);
      ctx.arc(cx, cy, r * 0.36, Math.PI - b, b, true);
      ctx.closePath();
      ctx.moveTo(cx + r * 0.2, cy);
      ctx.arc(cx, cy, r * 0.2, 0, DOS_PI);
      ctx.closePath();
    }
  },
  calavera: {
    nombre: "Calavera", grupo: "dibujos", hueco: [0.2, 0.2, 0.8, 0.7],
    trazo(ctx, x, y, w, h) {
      deCurvas([["M", 0.5, 0], ["C", 0.8, 0, 0.98, 0.2, 0.98, 0.45], ["C", 0.98, 0.6, 0.9, 0.7, 0.78, 0.76], ["L", 0.78, 0.92], ["Q", 0.78, 1, 0.7, 1], ["L", 0.3, 1], ["Q", 0.22, 1, 0.22, 0.92], ["L", 0.22, 0.76], ["C", 0.1, 0.7, 0.02, 0.6, 0.02, 0.45], ["C", 0.02, 0.2, 0.2, 0, 0.5, 0], ["Z"]])(ctx, x, y, w, h);
      // Los ojos y la nariz, al revés: agujeros
      for (const [px, py, rx, ry] of [[0.3, 0.46, 0.12, 0.13], [0.7, 0.46, 0.12, 0.13]]) {
        ctx.moveTo(x + (px + rx) * w, y + py * h);
        ctx.ellipse(x + px * w, y + py * h, rx * w, ry * h, 0, 0, DOS_PI, true);
        ctx.closePath();
      }
      ctx.moveTo(x + 0.5 * w, y + 0.6 * h);
      ctx.lineTo(x + 0.43 * w, y + 0.72 * h);
      ctx.lineTo(x + 0.57 * w, y + 0.72 * h);
      ctx.closePath();
    }
  }
};

export const GRUPOS_FORMA = { basicas: "Geométricas", cajas: "overlay|Cajas", papel: "Irregulares", dibujos: "Dibujos" };
export const existeForma = (id) => Object.prototype.hasOwnProperty.call(FORMAS, id);

export function trazar(ctx, id, x, y, w, h, radio = 0, dentro = 0) {
  const forma = existeForma(id) ? FORMAS[id] : FORMAS.tarjeta;
  // En los hexágonos, los lados inclinados piden un poco más de arriba y de abajo para que la banda sea igual
  const dy = id === "hexagono" ? dentro * 1.1547 : dentro;
  const dx = id === "hexagonoPlano" || id === "rombo" ? dentro * 1.1547 : dentro;
  if (w - dx * 2 <= 0 || h - dy * 2 <= 0) return;
  forma.trazo(ctx, x + dx, y + dy, w - dx * 2, h - dy * 2, Math.max(0, (radio || 0) - (id === "pixelada" ? 0 : dentro)));
}

// Dónde va lo de dentro de una forma
export function interior(id, x, y, w, h) {
  const [l, t, r, b] = (existeForma(id) ? FORMAS[id] : FORMAS.tarjeta).hueco;
  if (existeForma(id) && FORMAS[id].cuadrada) {
    const lado = Math.min(w, h);
    const x0 = x + (w - lado) / 2;
    const y0 = y + (h - lado) / 2;
    return { x: x0 + l * lado, y: y0 + t * lado, w: (r - l) * lado, h: (b - t) * lado };
  }
  return { x: x + l * w, y: y + t * h, w: (r - l) * w, h: (b - t) * h };
}

// ---------- Dónde cabe un número dentro de un dibujo ----------

// El hueco más grande, de esa proporción (ancho entre alto), que cabe en un dibujo cuadrado de lado 1 sin salirse de
// él: { x, y, w, h }, con el centro donde va el número. Si hay varios casi iguales, el más centrado a la vista (en el
// corazón, algo por encima del medio; en la gota, por debajo). Los agujeros (los ojos de la calavera) no cuentan
const huecos = new Map();
const LADO = 72;
const COMO = { pokeball: "circulo" }; // (la raya del medio la parte en dos)
let lienzoDeHuecos = null;

export function huecoPara(id, proporcion) {
  const figura = COMO[id] || id;
  const p = Math.round(Math.max(0.3, Math.min(5, proporcion)) * 20) / 20;
  const clave = `${figura}|${p}`;
  if (huecos.has(clave)) return huecos.get(clave);
  lienzoDeHuecos ||= Object.assign(document.createElement("canvas"), { width: LADO, height: LADO });
  const ctx = lienzoDeHuecos.getContext("2d", { willReadFrequently: true });
  ctx.clearRect(0, 0, LADO, LADO);
  ctx.beginPath();
  trazar(ctx, figura, 0, 0, LADO, LADO);
  ctx.fill();
  const { data } = ctx.getImageData(0, 0, LADO, LADO);
  // Lo de fuera: a lo que se llega desde el borde sin pisar el dibujo
  const an = LADO + 2;
  const fuera = new Uint8Array(an * an);
  const cola = [0];
  fuera[0] = 1;
  while (cola.length) {
    const i = cola.pop();
    const x = i % an;
    const y = (i - x) / an;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const [a, b] = [x + dx, y + dy];
      if (a < 0 || b < 0 || a >= an || b >= an || fuera[b * an + a]) continue;
      const suelo = a < 1 || b < 1 || a > LADO || b > LADO || data[((b - 1) * LADO + a - 1) * 4 + 3] < 128;
      if (!suelo) continue;
      fuera[b * an + a] = 1;
      cola.push(b * an + a);
    }
  }
  // Cuánto hay fuera en cada rectángulo, sumado de antemano; y el centro de lo de dentro
  const suma = new Int32Array((LADO + 1) * (LADO + 1));
  let [cx, cy, n] = [0, 0, 0];
  for (let y = 0; y < LADO; y++) {
    for (let x = 0; x < LADO; x++) {
      const vacio = fuera[(y + 1) * an + x + 1];
      if (!vacio) [cx, cy, n] = [cx + x + 0.5, cy + y + 0.5, n + 1];
      suma[(y + 1) * (LADO + 1) + x + 1] = vacio + suma[y * (LADO + 1) + x + 1] + suma[(y + 1) * (LADO + 1) + x] - suma[y * (LADO + 1) + x];
    }
  }
  const dentro = (x0, y0, x1, y1) => x0 >= 0 && y0 >= 0 && x1 <= LADO && y1 <= LADO
    && !(suma[y1 * (LADO + 1) + x1] - suma[y0 * (LADO + 1) + x1] - suma[y1 * (LADO + 1) + x0] + suma[y0 * (LADO + 1) + x0]);
  const caben = [];
  let mejor = 0;
  for (let y = 1; y < LADO; y++) {
    for (let x = 1; x < LADO; x++) {
      let alto = 0; // (la mitad)
      while (dentro(Math.floor(x - (alto + 0.5) * p), Math.floor(y - alto - 0.5), Math.ceil(x + (alto + 0.5) * p), Math.ceil(y + alto + 0.5))) alto += 0.5;
      if (alto > 0) caben.push([x, y, alto]);
      mejor = Math.max(mejor, alto);
    }
  }
  [cx, cy] = [cx / Math.max(1, n), cy / Math.max(1, n)];
  let elegido = [LADO / 2, LADO / 2, LADO * 0.2];
  let cerca = Infinity;
  for (const uno of caben) {
    const lejos = Math.hypot(uno[0] - cx, uno[1] - cy);
    if (uno[2] >= mejor * 0.93 && lejos < cerca) [elegido, cerca] = [uno, lejos];
  }
  const [x, y, alto] = elegido.map((cuanto) => cuanto / LADO);
  const hueco = { x: x - alto * p, y: y - alto, w: alto * p * 2, h: alto * 2 };
  huecos.set(clave, hueco);
  return hueco;
}
