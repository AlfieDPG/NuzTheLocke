// ---------- Overlays: los temas bordados ----------
//
// Todo lo de un overlay va bordado, como el resto de la web: piezas de tela (satén) con reborde del
// mismo color más oscuro, canto y costura de puntos por dentro (a la misma distancia del borde que
// del contenido). Cada tema pone los colores de la tela y, en los paneles y marcos (las capas con
// «adorno»), su dibujo por los bordes, en colores lisos con su borde más oscuro, como los marcos de
// foto: Bosque, lianas y hojas (como el marco Jungla o la ruleta Enredadera); Noche, luna y estrellas;
// Fuego, llamas; Mar, olas y burbujas; Nieve, nieve encima y copos.
//
// Lo usan ./pintar.js (dibujo: el mismo en el editor, las miniaturas, el PNG y OBS) y el editor
// (aplicarTema: pone los colores de un tema a todas las capas).

export const TEMAS = {
  basico: { nombre: "Básico", tela: "#3b3634", pieza: "#504945", texto: "#ffffff", contorno: "#1c1816" },
  bosque: { nombre: "Bosque", tela: "#3d7535", pieza: "#5b9846", texto: "#ffffff", contorno: "#1b3a16" },
  noche: { nombre: "Noche", tela: "#2b2f63", pieza: "#444c8f", texto: "#ffffff", contorno: "#14163a" },
  fuego: { nombre: "Fuego", tela: "#8c2a1c", pieza: "#b8482c", texto: "#ffffff", contorno: "#3d0f08" },
  mar: { nombre: "Mar", tela: "#1e5b8a", pieza: "#2f7db3", texto: "#ffffff", contorno: "#0b2c45" },
  nieve: { nombre: "Nieve", tela: "#c4deed", pieza: "#eef7fc", texto: "#1d3f58", contorno: "#ffffff" }
};

// Las capas que llevan el dibujo del tema por los bordes
export const CON_ADORNO = new Set(["forma", "pantalla", "camara"]);

// ---------- Colores ----------

function rgb(color) {
  const limpio = /^#[0-9a-f]{6}$/i.test(color || "") ? color : "#000000";
  return [1, 3, 5].map((i) => parseInt(limpio.slice(i, i + 2), 16));
}

function mezclar(color, con, cuanto) {
  const a = rgb(color);
  const b = rgb(con);
  return `#${a.map((v, i) => Math.round(v + (b[i] - v) * cuanto).toString(16).padStart(2, "0")).join("")}`;
}

export const oscuro = (color, cuanto = 0.38) => mezclar(color, "#000000", cuanto);

function conAlfa(color, alfa) {
  const [r, g, b] = rgb(color);
  return `rgba(${r}, ${g}, ${b}, ${Math.max(0, Math.min(1, alfa))})`;
}

// La costura: clara en las telas oscuras y oscura en las claras (si no, no se ve)
function costuraPara(color) {
  const [r, g, b] = rgb(color);
  return (r * 0.299 + g * 0.587 + b * 0.114) / 255 > 0.62 ? "rgba(35, 60, 80, 0.5)" : "rgba(255, 255, 255, 0.5)";
}

// ---------- Ayudas ----------

// Un rectángulo redondeado (sin empezar un trazo nuevo: así se juntan dos para un marco)
function redondo(ctx, x, y, w, h, r) {
  const radio = Math.max(0, Math.min(r || 0, w / 2, h / 2));
  if (ctx.roundRect) ctx.roundRect(x, y, w, h, radio);
  else ctx.rect(x, y, w, h);
}

// El satén: rayitas en diagonal, muy suaves (como el hilo de la ruleta)
const patrones = new WeakMap();
function saten(ctx) {
  let patron = patrones.get(ctx);
  if (!patron && typeof document !== "undefined") {
    const tesela = document.createElement("canvas");
    tesela.width = 8;
    tesela.height = 8;
    const g = tesela.getContext("2d");
    g.lineWidth = 2;
    g.strokeStyle = "rgba(255, 255, 255, 0.08)";
    for (const desplazado of [-8, 0, 8]) {
      g.beginPath();
      g.moveTo(desplazado, 8);
      g.lineTo(desplazado + 8, 0);
      g.stroke();
    }
    g.strokeStyle = "rgba(0, 0, 0, 0.07)";
    for (const desplazado of [-4, 4, 12]) {
      g.beginPath();
      g.moveTo(desplazado - 8, 8);
      g.lineTo(desplazado, 0);
      g.stroke();
    }
    patron = ctx.createPattern(tesela, "repeat");
    patrones.set(ctx, patron);
  }
  return patron;
}

// Medidas de la pieza según su tamaño (las pequeñas, con todo más fino)
function medidas(w, h) {
  const m = Math.min(w, h);
  return {
    borde: Math.max(1.5, Math.min(5, m * 0.05)),
    hueco: Math.max(3, Math.min(11, m * 0.09)),
    hilo: Math.max(1, Math.min(2.5, m * 0.025))
  };
}

function coser(ctx, hilo, color) {
  ctx.setLineDash([hilo * 4, hilo * 3]);
  ctx.lineCap = "round";
  ctx.lineWidth = hilo;
  ctx.strokeStyle = color;
  ctx.stroke();
  ctx.setLineDash([]);
}

// Azar fijo (cada pieza, siempre el mismo dibujo)
function azarDe(x, y, w, h) {
  let s = (Math.round(x) * 73856093) ^ (Math.round(y) * 19349663) ^ (Math.round(w) * 83492791) ^ Math.round(h);
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------- Una pieza de tela ----------

export function pintarParche(ctx, x, y, w, h, radio, color, alfa = 1) {
  if (w <= 2 || h <= 2 || alfa <= 0) return;
  const { borde, hueco, hilo } = medidas(w, h);
  const r = radio || 0;
  ctx.save();
  // El canto (solo si la tela tapa: si no, se vería a través)
  if (alfa >= 0.95) {
    ctx.beginPath();
    redondo(ctx, x, y + Math.max(2, borde * 0.8), w, h, r);
    ctx.fillStyle = "rgba(0, 0, 0, 0.3)";
    ctx.fill();
  }
  ctx.beginPath();
  redondo(ctx, x, y, w, h, r);
  ctx.fillStyle = conAlfa(color, alfa);
  ctx.fill();
  const patron = saten(ctx);
  if (patron) {
    ctx.save();
    ctx.clip();
    ctx.globalAlpha *= alfa;
    ctx.fillStyle = patron;
    ctx.fillRect(x, y, w, h);
    ctx.restore();
  }
  ctx.beginPath();
  redondo(ctx, x + borde / 2, y + borde / 2, w - borde, h - borde, Math.max(0, r - borde / 2));
  ctx.lineWidth = borde;
  ctx.strokeStyle = conAlfa(oscuro(color), alfa);
  ctx.stroke();
  if (Math.min(w, h) > 26) {
    ctx.beginPath();
    redondo(ctx, x + hueco, y + hueco, w - hueco * 2, h - hueco * 2, Math.max(0, r - hueco));
    ctx.globalAlpha *= alfa;
    coser(ctx, hilo, costuraPara(color));
  }
  ctx.restore();
}

// ---------- El marco de una pantalla o de la cámara ----------
//
// Una banda de tela alrededor de un hueco que se queda transparente (en OBS, debajo va el juego o la
// cámara). En el editor y las miniaturas (muestra), el hueco se rellena con un dibujo de qué va ahí.

export function pintarMarco(ctx, x, y, w, h, { radio = 18, grosor = 18, color = "#3b3634", bordado = true, muestra = false, que = "pantalla", alfa = 1 } = {}) {
  if (w <= 4 || h <= 4) return;
  const g = Math.max(0, Math.min(grosor, Math.min(w, h) / 3));
  const ri = Math.max(0, radio - g);
  ctx.save();
  if (muestra) {
    ctx.beginPath();
    redondo(ctx, x + g, y + g, w - g * 2, h - g * 2, ri);
    ctx.fillStyle = "rgba(16, 14, 13, 0.55)";
    ctx.fill();
    dibujoDeHueco(ctx, x + w / 2, y + h / 2, Math.min(w, h) * 0.2, que);
  }
  if (g > 0) {
    const banda = (dy = 0) => {
      ctx.beginPath();
      redondo(ctx, x, y + dy, w, h, radio);
      redondo(ctx, x + g, y + g + dy, w - g * 2, h - g * 2, ri);
    };
    if (alfa >= 0.95) {
      banda(Math.max(2, g * 0.2));
      ctx.fillStyle = "rgba(0, 0, 0, 0.3)";
      ctx.fill("evenodd");
    }
    banda();
    ctx.fillStyle = conAlfa(color, alfa);
    ctx.fill("evenodd");
    if (bordado) {
      const patron = saten(ctx);
      if (patron) {
        ctx.save();
        ctx.clip("evenodd");
        ctx.globalAlpha *= alfa;
        ctx.fillStyle = patron;
        ctx.fillRect(x, y, w, h);
        ctx.restore();
      }
      // Los dos filos, más oscuros, y la costura por el medio de la banda
      const filo = Math.max(1.5, Math.min(5, g * 0.24));
      ctx.lineWidth = filo;
      ctx.strokeStyle = conAlfa(oscuro(color), alfa);
      ctx.beginPath();
      redondo(ctx, x + filo / 2, y + filo / 2, w - filo, h - filo, Math.max(0, radio - filo / 2));
      ctx.stroke();
      ctx.beginPath();
      redondo(ctx, x + g - filo / 2, y + g - filo / 2, w - g * 2 + filo, h - g * 2 + filo, ri + filo / 2);
      ctx.stroke();
      if (g >= 10) {
        ctx.beginPath();
        redondo(ctx, x + g / 2, y + g / 2, w - g, h - g, Math.max(0, radio - g / 2));
        ctx.globalAlpha *= alfa;
        coser(ctx, Math.max(1, Math.min(2.5, g * 0.12)), costuraPara(color));
      }
    }
  }
  ctx.restore();
}

// Qué va en el hueco (solo al editar): un mando o una cámara, en trazo claro
function dibujoDeHueco(ctx, cx, cy, s, que) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = "rgba(255, 255, 255, 0.4)";
  ctx.fillStyle = "rgba(255, 255, 255, 0.4)";
  ctx.lineWidth = Math.max(2, s * 0.08);
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  if (que === "camara") {
    ctx.beginPath();
    redondo(ctx, -s * 0.75, -s * 0.45, s * 1.15, s * 0.9, s * 0.14);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(s * 0.45, -s * 0.12);
    ctx.lineTo(s * 0.8, -s * 0.36);
    ctx.lineTo(s * 0.8, s * 0.36);
    ctx.lineTo(s * 0.45, s * 0.12);
    ctx.closePath();
    ctx.stroke();
  } else {
    ctx.beginPath();
    redondo(ctx, -s, -s * 0.55, s * 2, s * 1.1, s * 0.4);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-s * 0.62, 0);
    ctx.lineTo(-s * 0.22, 0);
    ctx.moveTo(-s * 0.42, -s * 0.2);
    ctx.lineTo(-s * 0.42, s * 0.2);
    ctx.stroke();
    for (const [px, py] of [[s * 0.38, s * 0.1], [s * 0.6, -s * 0.12]]) {
      ctx.beginPath();
      ctx.arc(px, py, s * 0.08, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

// ---------- Los adornos de cada tema ----------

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
  const colgantes = [[x + u * 1.3, Math.min(h * 0.32, u * 9)], [x + w - u * 1.3, Math.min(h * 0.22, u * 6)]];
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
      llama(ctx, px, y + u * 0.45, u * (1 + centro * 1.1 + azar() * 0.4), u * 0.5);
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

const ADORNOS = { bosque, noche, fuego, mar, nieve };

// El dibujo del tema por los bordes de una pieza (encima de todo, como lo que pisa el borde de un marco)
export function pintarAdorno(ctx, tema, x, y, w, h) {
  const dibujar = ADORNOS[tema];
  if (!dibujar || w < 40 || h < 40) return;
  const u = Math.max(8, Math.min(20, Math.min(w, h) * 0.045));
  ctx.save();
  ctx.setLineDash([]);
  try {
    dibujar(ctx, x, y, w, h, u, azarDe(x, y, w, h));
  } finally {
    ctx.restore();
  }
}

// ---------- Poner un tema a todas las capas ----------
//
// Paneles, pantallas y cámara: la tela del tema y su adorno; lo de dentro (Pokémon, marcador...): piezas
// de otro tono (una tarjeta nunca del color de su caja); los textos, del color del tema.

export function aplicarTema(capas, id) {
  const tema = TEMAS[id] || TEMAS.basico;
  const adorno = id === "basico" ? "" : id;
  return capas.map((capa) => {
    const nueva = { ...capa };
    if ("color" in nueva) {
      nueva.color = tema.texto;
      nueva.contorno = tema.contorno;
    }
    if (capa.tipo === "forma") Object.assign(nueva, { fondo: tema.tela, fondoOpacidad: 1, bordado: true, adorno, grosorBorde: 0 });
    else if (capa.tipo === "pantalla" || capa.tipo === "camara") Object.assign(nueva, { colorMarco: tema.tela, bordado: true, adorno });
    else if (["equipo", "pokemon", "caidos", "jugadores"].includes(capa.tipo)) Object.assign(nueva, { fondo: tema.pieza, fondoOpacidad: 1, bordado: true, grosorBorde: 0 });
    else if ("fondo" in nueva && (nueva.fondoOpacidad ?? 1) > 0) Object.assign(nueva, { fondo: tema.pieza, bordado: true, grosorBorde: 0 });
    return nueva;
  });
}
