// ---------- Efectos de la ruleta (se compran en la Tienda, pestaña «Ruleta») ----------
//
// Se ven al girar la ruleta y al caer en una casilla. Todo se dibuja con código en un lienzo que se pone
// encima de la ruleta un momento (nada de imágenes). Con «menos movimiento» en el sistema, no salen.
//
// Cuál llevas puesto se guarda con las ruletas (poketeams-ruletas-v1, «efecto»): así va a tu cuenta.

import { leer, escribir } from "./almacen.js";
import { aroSVG, lucesSVG, centroMini } from "./formas-ruleta.js";

export const CLAVE_RULETAS = "poketeams-ruletas-v1";

// precio en Pokédólares. al: cuándo se ve: «cae» (al salir el resultado) o «gira» (mientras da vueltas) y al caer
export const EFECTOS_RULETA = [
  { id: "efecto-confeti", es: "Confeti", en: "Confetti", precio: 250, al: "cae" },
  { id: "efecto-burbujas", es: "Burbujas", en: "Bubbles", precio: 350, al: "cae" },
  { id: "efecto-monedas", es: "Lluvia de monedas", en: "Coin shower", precio: 550, al: "cae" },
  { id: "efecto-estrellas", es: "Lluvia de estrellas", en: "Star shower", precio: 300, al: "cae" },
  { id: "efecto-pokeballs", es: "Lluvia de Poké Balls", en: "Poké Ball rain", precio: 400, al: "cae" },
  { id: "efecto-chispas", es: "Chispas", en: "Sparks", precio: 450, al: "gira" },
  // (2026-12-10: era «Luces arcoíris», que solo cambiaba las bombillas; el mismo id, para quien ya lo tenía)
  { id: "efecto-arcoiris", es: "Arcoíris", en: "Rainbow", precio: 500, al: "cae" },
  { id: "efecto-fuegos", es: "Fuegos artificiales", en: "Fireworks", precio: 600, al: "cae" },
  // 2026-12-10
  { id: "efecto-petalos", es: "Pétalos de cerezo", en: "Cherry petals", precio: 400, al: "cae" },
  { id: "efecto-corazones", es: "Corazones", en: "Hearts", precio: 350, al: "cae" },
  { id: "efecto-nieve", es: "Nevada", en: "Snowfall", precio: 350, al: "cae" },
  { id: "efecto-huevos", es: "Eclosión", en: "Hatching", precio: 550, al: "cae" },
  { id: "efecto-notas", es: "Notas musicales", en: "Music notes", precio: 400, al: "cae" },
  { id: "efecto-shiny", es: "Destellos shiny", en: "Shiny sparkles", precio: 600, al: "cae" },
  { id: "efecto-onda", es: "Onda expansiva", en: "Shockwave", precio: 450, al: "cae" },
  { id: "efecto-globos", es: "Globos", en: "Balloons", precio: 400, al: "cae" },
  { id: "efecto-mariposas", es: "Mariposas", en: "Butterflies", precio: 500, al: "cae" },
  { id: "efecto-hojas", es: "Remolino de hojas", en: "Leaf whirl", precio: 500, al: "cae" }
];

export function efectoPuesto() {
  const valor = leer(CLAVE_RULETAS, null);
  return (valor && valor.efecto) || "";
}

export function ponerEfecto(id) {
  const valor = leer(CLAVE_RULETAS, null) || {};
  escribir(CLAVE_RULETAS, { ...valor, efecto: id || "" });
}

const sinMovimiento = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const COLORES = ["#ff5a5a", "#ffb84d", "#ffe14d", "#5fd068", "#4db8ff", "#a77dff", "#ff7ad9"];
const al = (lista) => lista[Math.floor(Math.random() * lista.length)];

// ---------- El lienzo ----------

// Un lienzo encima de «zona» que se quita solo cuando ya no queda nada que pintar. centro y radio: los de la
// rueda (rueda: el .ruleta-marco, o lo que tenga dentro la miniatura); si no, los de «zona». 2026-12-10: antes
// eran siempre los de «zona», que en la ruleta lleva también lo de debajo: por eso unos efectos salían del
// centro y otros desplazados
function circuloDeLaRueda(zona, rueda) {
  const marco = rueda && rueda.classList && (rueda.classList.contains("ruleta-marco") ? rueda : rueda.querySelector(".ruleta-marco"));
  if (marco) {
    const m = marco.getBoundingClientRect();
    return { x: m.left + m.width / 2, y: m.top + m.height / 2, r: (m.width / 2) * 0.99 };
  }
  const mini = (rueda || zona).querySelector && (rueda || zona).querySelector(".efecto-miniatura");
  if (mini) {
    // La miniatura (miniaturaRuleta): la rueda está en CX, CY de un dibujo de ANCHO × ALTO, encajado sin deformar
    const m = mini.getBoundingClientRect();
    const s = Math.min(m.width / ANCHO, m.height / ALTO);
    return { x: m.left + (m.width - ANCHO * s) / 2 + CX * s, y: m.top + (m.height - ALTO * s) / 2 + CY * s, r: 99 * ESCALA * s };
  }
  const caja = zona.getBoundingClientRect();
  return { x: caja.left + caja.width / 2, y: caja.top + caja.height / 2, r: Math.min(caja.width, caja.height) / 2 };
}

function lienzoSobre(zona, rueda = null) {
  const canvas = document.createElement("canvas");
  canvas.className = "efecto-ruleta";
  const caja = zona.getBoundingClientRect();
  const margen = 120;
  const escala = Math.min(2, window.devicePixelRatio || 1);
  Object.assign(canvas.style, {
    position: "fixed",
    left: `${caja.left - margen}px`,
    top: `${caja.top - margen}px`,
    width: `${caja.width + margen * 2}px`,
    height: `${caja.height + margen * 2}px`,
    pointerEvents: "none",
    zIndex: 50
  });
  canvas.width = Math.round((caja.width + margen * 2) * escala);
  canvas.height = Math.round((caja.height + margen * 2) * escala);
  // Dentro de una ventana (p. ej. editar perfil), en ella: si no, quedaría debajo y no se vería. Si la ventana
  // mueve lo «fixed» (con transform), se corrige con lo que se ha desviado.
  const ventana = zona.closest("dialog[open]");
  (ventana || document.body).appendChild(canvas);
  if (ventana) {
    const puesto = canvas.getBoundingClientRect();
    canvas.style.left = `${caja.left - margen - (puesto.left - (caja.left - margen))}px`;
    canvas.style.top = `${caja.top - margen - (puesto.top - (caja.top - margen))}px`;
  }
  const ctx = canvas.getContext("2d");
  ctx.scale(escala, escala);
  const circulo = circuloDeLaRueda(zona, rueda);
  return {
    canvas, ctx, ancho: caja.width + margen * 2, alto: caja.height + margen * 2,
    centro: { x: margen + circulo.x - caja.left, y: margen + circulo.y - caja.top }, radio: circulo.r
  };
}

// 2026-12-10 (pedido): TODO sale disparado desde detrás de la rueda. Lo que lleva «detras» se pinta recortado
// por fuera de la rueda (no se ve lo que queda encima de ella) hasta que sale del todo; desde entonces va por
// delante y hace lo suyo (caer, subir, mecerse...). «siempreDetras»: recortado siempre (las ondas)
const salio = (l, p) => Math.hypot(p.x - l.centro.x, p.y - l.centro.y) > l.radio + (p.tam || p.r || 8);

// Anima partículas hasta que se acaban o pasa «dura»; mover(p, dt) -> false si ya no está
function animar(lienzo, particulas, mover, pintar, dura = 4000, seguir = () => false) {
  const { ctx } = lienzo;
  const empezo = performance.now();
  let antes = empezo;
  const paso = (ahora) => {
    // (la hora del primer cuadro puede ser anterior a la de empezar: nunca hacia atrás. 2026-12-10: el arcoíris
    // salía un instante entero, rodeándolo todo)
    const dt = Math.max(0, Math.min(0.05, (ahora - antes) / 1000));
    antes = ahora;
    ctx.clearRect(0, 0, lienzo.ancho, lienzo.alto);
    let escondidas = false;
    for (let i = particulas.length - 1; i >= 0; i--) {
      const p = particulas[i];
      if (mover(p, dt) === false) {
        particulas.splice(i, 1);
        continue;
      }
      if (p.detras && !p.siempreDetras && salio(lienzo, p)) p.detras = false;
      if (p.detras) escondidas = true;
    }
    if (escondidas) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, lienzo.ancho, lienzo.alto);
      ctx.arc(lienzo.centro.x, lienzo.centro.y, lienzo.radio, 0, Math.PI * 2);
      ctx.clip("evenodd");
      for (const p of particulas) if (p.detras) pintar(ctx, p);
      ctx.restore();
    }
    for (const p of particulas) if (!p.detras) pintar(ctx, p);
    if ((particulas.length || seguir()) && ahora - empezo < dura) requestAnimationFrame(paso);
    else lienzo.canvas.remove();
  };
  requestAnimationFrame(paso);
}

const caer = (gravedad, rozamiento = 0.99) => (p, dt) => {
  p.vy += gravedad * dt;
  p.vx *= rozamiento;
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  p.giro += p.vgiro * dt;
  p.vida -= dt;
  return p.vida > 0;
};

// Un punto escondido detrás de la rueda (a «hondo» radios del centro) y su velocidad hacia fuera: en la
// dirección «a» (radianes; 0, a la derecha) y con fuerza «v»
function desdeDetras(l, a, v, hondo = 0.45 + Math.random() * 0.4) {
  return {
    x: l.centro.x + Math.cos(a) * l.radio * hondo, y: l.centro.y + Math.sin(a) * l.radio * hondo,
    vx: Math.cos(a) * v, vy: Math.sin(a) * v, detras: true
  };
}
const haciaArriba = (abre) => -Math.PI / 2 + (Math.random() - 0.5) * abre;
const alrededor = () => Math.random() * Math.PI * 2;

// Lo que sale disparado y luego hace otra cosa (subir, caer despacio): su velocidad se va acercando a la de
// después (vx2, vy2), y se mueve
function frenarHacia(p, dt, vx2, vy2, k = 2) {
  const t = Math.min(1, k * dt);
  p.vx += (vx2 - p.vx) * t;
  p.vy += (vy2 - p.vy) * t;
  p.x += p.vx * dt;
  p.y += p.vy * dt;
}

// De un sitio a otro, frenando al llegar (k de 0 a 1)
const llegar = (desde, hasta, k) => {
  const e = 1 - (1 - Math.min(1, k)) ** 3;
  return [desde.x + (hasta.x - desde.x) * e, desde.y + (hasta.y - desde.y) * e];
};

// ---------- Estilo parche (2026-12-10: como todo lo de la web) ----------
//
// Cada cosa es una pieza de tela: su color macizo, un borde del mismo color más oscuro, una costura de
// puntos por dentro si cabe (blanca; oscura en las piezas claras, que si no no se ve) y su canto: una sombra
// dura abajo, sin difuminar (sin brillos ni resplandores). forma(ctx, r) traza el camino, centrado en 0 0.

const TONOS = new Map();
function tono(color) {
  if (!TONOS.has(color)) {
    const n = parseInt(color.slice(1), 16);
    const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    TONOS.set(color, {
      oscuro: `rgb(${Math.round(r * 0.6)}, ${Math.round(g * 0.6)}, ${Math.round(b * 0.6)})`,
      claro: 0.2126 * r + 0.7152 * g + 0.0722 * b > 165
    });
  }
  return TONOS.get(color);
}
const oscuro = (color) => tono(color).oscuro;

// El canto no gira ni encoge con el lienzo (va en píxeles de verdad): se le pone lo que mide lo de abajo
function ponerCanto(ctx, r) {
  const m = ctx.getTransform();
  ctx.shadowColor = "rgba(0, 0, 0, 0.32)";
  ctx.shadowBlur = 0;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = Math.max(1, r * 0.14) * Math.hypot(m.c, m.d);
}
const quitarCanto = (ctx) => {
  ctx.shadowColor = "transparent";
};

function costura(ctx, forma, r, color, dentro = 0.66) {
  ctx.save();
  ctx.scale(dentro, dentro);
  forma(ctx, r);
  ctx.restore();
  const paso = Math.max(1.4, r * 0.2);
  ctx.setLineDash([paso, paso * 0.75]);
  ctx.lineWidth = Math.max(0.8, r * 0.075);
  ctx.strokeStyle = tono(color).claro ? "rgba(0, 0, 0, 0.3)" : "rgba(255, 255, 255, 0.78)";
  ctx.stroke();
  ctx.setLineDash([]);
}

function parche(ctx, forma, r, color, { borde = oscuro(color), coser = r >= 6, dentro = 0.66, canto = true } = {}) {
  forma(ctx, r);
  if (canto) ponerCanto(ctx, r);
  ctx.fillStyle = color;
  ctx.fill();
  quitarCanto(ctx);
  ctx.lineJoin = "round";
  ctx.lineWidth = Math.max(1.1, r * 0.16);
  ctx.strokeStyle = borde;
  ctx.stroke();
  if (coser) costura(ctx, forma, r, color, dentro);
}

// Una línea de hilo: su borde oscuro debajo y el color encima (chispas, copos, cuerdas, ondas)
function hilo(ctx, trazar, color, ancho, { borde = oscuro(color), canto = true } = {}) {
  trazar();
  if (canto) ponerCanto(ctx, ancho);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.strokeStyle = borde;
  ctx.lineWidth = ancho + 2.2;
  ctx.stroke();
  quitarCanto(ctx);
  ctx.strokeStyle = color;
  ctx.lineWidth = ancho;
  ctx.stroke();
}

const circulo = (ctx, r) => {
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
};

// ---------- Cada efecto ----------
//
// Todos salen disparados desde detrás de la rueda (desdeDetras; ver animar) y luego hacen lo suyo

function confeti(zona, { rueda = null } = {}) {
  const l = lienzoSobre(zona, rueda);
  const particulas = Array.from({ length: 150 }, () => {
    const color = al(COLORES);
    const w = 8 + Math.random() * 6;
    return {
      ...desdeDetras(l, haciaArriba(Math.PI * 1.5), 450 + Math.random() * 550),
      giro: Math.random() * 6, vgiro: (Math.random() - 0.5) * 14,
      w, h: 5 + Math.random() * 4, tam: w, color, borde: oscuro(color), vida: 2.5 + Math.random() * 1.2
    };
  });
  animar(l, particulas, caer(900, 0.985), (ctx, p) => {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.giro);
    ctx.globalAlpha = Math.min(1, p.vida);
    const h = Math.max(1, p.h * Math.abs(Math.cos(p.giro * 1.7)));
    parche(ctx, (c) => {
      c.beginPath();
      c.rect(-p.w / 2, -h / 2, p.w, h);
    }, p.h, p.color, { borde: p.borde, coser: false });
    ctx.restore();
  });
}

function estrella(ctx, r) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const radio = i % 2 ? r * 0.48 : r;
    const a = (Math.PI / 5) * i - Math.PI / 2;
    ctx.lineTo(Math.cos(a) * radio, Math.sin(a) * radio);
  }
  ctx.closePath();
}

function estrellas(zona, { rueda = null } = {}) {
  const l = lienzoSobre(zona, rueda);
  const particulas = Array.from({ length: 60 }, () => {
    const p = desdeDetras(l, alrededor(), 300 + Math.random() * 380);
    p.vy -= 100;
    return { ...p, giro: 0, vgiro: (Math.random() - 0.5) * 6, r: 6 + Math.random() * 8, color: al(["#ffd23f", "#ffe14d", "#ffb84d"]), vida: 1.6 + Math.random() };
  });
  animar(l, particulas, caer(260, 0.97), (ctx, p) => {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.giro);
    ctx.globalAlpha = Math.min(1, p.vida);
    parche(ctx, estrella, p.r, p.color, { coser: p.r >= 9, dentro: 0.6 });
    ctx.restore();
  });
}

// Una Poké Ball de tela: el rojo y el blanco, cada uno con su costura (la del blanco, oscura)
function pokeball(ctx, r) {
  circulo(ctx, r);
  ponerCanto(ctx, r);
  ctx.fillStyle = "#1c1a19";
  ctx.fill();
  quitarCanto(ctx);
  ctx.beginPath();
  ctx.arc(0, 0, r, Math.PI, 0);
  ctx.fillStyle = "#e3350d";
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI);
  ctx.fillStyle = "#f4f4f4";
  ctx.fill();
  if (r >= 8) {
    const paso = Math.max(1.4, r * 0.2);
    ctx.setLineDash([paso, paso * 0.75]);
    ctx.lineWidth = Math.max(0.8, r * 0.075);
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.72, Math.PI + 0.42, -0.42);
    ctx.strokeStyle = "rgba(255, 255, 255, 0.78)";
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.72, 0.42, Math.PI - 0.42);
    ctx.strokeStyle = "rgba(0, 0, 0, 0.3)";
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.lineWidth = Math.max(1.5, r * 0.16);
  ctx.strokeStyle = "#1c1a19";
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.moveTo(-r, 0);
  ctx.lineTo(r, 0);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.32, 0, Math.PI * 2);
  ctx.fillStyle = "#f4f4f4";
  ctx.fill();
  ctx.stroke();
}

// Poké Balls que saltan hacia arriba desde detrás de la ruleta, caen y botan abajo
function pokeballs(zona, { rueda = null } = {}) {
  const l = lienzoSobre(zona, rueda);
  const particulas = Array.from({ length: 22 }, (_, i) => ({
    ...desdeDetras(l, haciaArriba(2), 520 + Math.random() * 340),
    giro: Math.random() * 6, vgiro: (Math.random() - 0.5) * 5, r: 9 + Math.random() * 9, vida: 4, sale: i * 0.05
  }));
  const suelo = l.alto - 20;
  animar(l, particulas, (p, dt) => {
    if (p.sale > 0) { p.sale -= dt; return true; }
    p.vy += 700 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.giro += p.vgiro * dt;
    // Un bote al llegar abajo
    if (p.y > suelo - p.r && p.vy > 0) {
      p.y = suelo - p.r;
      p.vy *= -0.45;
      p.vgiro = p.vx / p.r;
    }
    p.vida -= dt;
    return p.vida > 0;
  }, (ctx, p) => {
    if (p.sale > 0) return;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.giro);
    ctx.globalAlpha = Math.min(1, p.vida * 1.5);
    pokeball(ctx, p.r);
    ctx.restore();
  }, 4800);
}

// Cohetes que salen de detrás de la ruleta, cada uno hacia su sitio alrededor, y estallan allí
function fuegos(zona, { rueda = null } = {}) {
  const l = lienzoSobre(zona, rueda);
  const particulas = [];
  const estallar = (x, y, color) => {
    const borde = oscuro(color);
    for (let i = 0; i < 56; i++) {
      const a = (Math.PI * 2 * i) / 56;
      const v = 140 + Math.random() * 160;
      particulas.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, giro: 0, vgiro: 0, color, borde, vida: 1.1 + Math.random() * 0.5, r: 3 });
    }
  };
  const sitios = [-140, -90, -40, 155, 25];
  let quedan = sitios.length;
  sitios.forEach((grados, i) => setTimeout(() => {
    const a = (grados * Math.PI) / 180;
    const p = desdeDetras(l, a, 0, 0.3);
    const d = l.radio * 1.4 + 20;
    particulas.push({ ...p, cohete: true, desde: { x: p.x, y: p.y }, hasta: { x: l.centro.x + Math.cos(a) * d, y: l.centro.y + Math.sin(a) * d }, a, t: 0, r: 3.5, tam: 14, color: al(COLORES) });
  }, i * 260));
  const chispa = caer(120, 0.96);
  animar(l, particulas, (p, dt) => {
    if (!p.cohete) return chispa(p, dt);
    p.t += dt / 0.45;
    [p.x, p.y] = llegar(p.desde, p.hasta, p.t);
    if (p.t < 1) return true;
    estallar(p.x, p.y, p.color);
    quedan--;
    return false;
  }, (ctx, p) => {
    if (p.cohete) {
      // El cohete y su estela
      ctx.globalAlpha = 1;
      hilo(ctx, () => {
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - Math.cos(p.a) * 14, p.y - Math.sin(p.a) * 14);
      }, "#fff3c4", 2, { borde: "#a8560a", canto: false });
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = p.color;
      ctx.fill();
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = oscuro(p.color);
      ctx.stroke();
      return;
    }
    ctx.globalAlpha = Math.max(0, Math.min(1, p.vida));
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fillStyle = p.color;
    ctx.fill();
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = p.borde;
    ctx.stroke();
  }, 4500, () => quedan > 0);
}

// Burbujas que salen de detrás de la ruleta (hacia arriba y los lados), luego suben meciéndose y explotan (unas
// gotitas que salen) al acabar su vida. Macizas, azul muy claro, con su brillo
const BURBUJA = "#c4ecff";
const BURBUJA_BORDE = "#3d8fc6";
function burbuja(ctx, r) {
  parche(ctx, circulo, r, BURBUJA, { borde: BURBUJA_BORDE, coser: r >= 8 });
  ctx.beginPath();
  ctx.arc(-r * 0.32, -r * 0.32, r * 0.3, Math.PI, Math.PI * 1.5);
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = Math.max(1.2, r * 0.15);
  ctx.lineCap = "round";
  ctx.stroke();
}

function burbujas(zona, { rueda = null } = {}) {
  const l = lienzoSobre(zona, rueda);
  const particulas = Array.from({ length: 45 }, (_, i) => ({
    ...desdeDetras(l, haciaArriba(Math.PI * 1.5), 170 + Math.random() * 170),
    sube: -(90 + Math.random() * 110), fase: Math.random() * 6,
    r: 5 + Math.random() * 11, vida: 2 + Math.random() * 1.8, explota: 0, sale: i * 0.025
  }));
  animar(l, particulas, (p, dt) => {
    if (p.sale > 0) { p.sale -= dt; return true; }
    if (p.vida > 0) {
      p.fase += 2.5 * dt;
      frenarHacia(p, dt, Math.sin(p.fase) * 30, p.sube, 2.2);
      p.vida -= dt;
      return true;
    }
    p.explota += dt * 5;
    return p.explota < 1;
  }, (ctx, p) => {
    if (p.sale > 0) return;
    ctx.save();
    ctx.translate(p.x, p.y);
    if (p.explota > 0) {
      ctx.globalAlpha = 1 - p.explota;
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * p.r * (1 + p.explota), Math.sin(a) * p.r * (1 + p.explota), 1.8, 0, Math.PI * 2);
        ctx.fillStyle = BURBUJA;
        ctx.fill();
        ctx.lineWidth = 1;
        ctx.strokeStyle = BURBUJA_BORDE;
        ctx.stroke();
      }
    } else burbuja(ctx, p.r);
    ctx.restore();
  }, 4800);
}

// Monedas doradas que saltan desde detrás de la ruleta y caen girando (se ven de canto al dar la vuelta). La
// costura (oscura: es una pieza clara) hace de canto de la moneda
const MONEDA = "#f5c02e";
function moneda(ctx, r, giro) {
  const ancho = Math.max(0.12, Math.abs(Math.cos(giro)));
  ctx.scale(ancho, 1);
  parche(ctx, circulo, r, MONEDA, { borde: "#9a6a00", coser: false });
  if (ancho > 0.3) {
    costura(ctx, circulo, r, MONEDA, 0.7);
    ctx.strokeStyle = "#c48a0a";
    ctx.lineWidth = r * 0.16;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-r * 0.22, -r * 0.32);
    ctx.lineTo(-r * 0.22, r * 0.32);
    ctx.moveTo(r * 0.22, -r * 0.32);
    ctx.lineTo(r * 0.22, r * 0.32);
    ctx.stroke();
  }
}

function monedas(zona, { rueda = null } = {}) {
  const l = lienzoSobre(zona, rueda);
  const particulas = Array.from({ length: 40 }, (_, i) => ({
    ...desdeDetras(l, haciaArriba(2.2), 450 + Math.random() * 420),
    giro: Math.random() * 6, vgiro: 6 + Math.random() * 8, r: 8 + Math.random() * 4, vida: 2.4 + Math.random(), sale: i * 0.02
  }));
  const suelo = l.alto - 20;
  animar(l, particulas, (p, dt) => {
    if (p.sale > 0) {
      p.sale -= dt;
      return true;
    }
    p.vy += 900 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.giro += p.vgiro * dt;
    if (p.y > suelo - p.r && p.vy > 0) {
      p.y = suelo - p.r;
      p.vy *= -0.35;
      p.vx *= 0.6;
    }
    p.vida -= dt;
    return p.vida > 0;
  }, (ctx, p) => {
    if (p.sale > 0) return;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.globalAlpha = Math.min(1, p.vida * 1.5);
    moneda(ctx, p.r, p.giro);
    ctx.restore();
  }, 4200);
}

// Chispas que saltan de detrás del borde de arriba (donde está la flecha) mientras gira, y un chisporroteo al caer
function chispas(zona, { mientras = null, rueda = null } = {}) {
  const l = lienzoSobre(zona, rueda);
  const particulas = [];
  const soltar = (cuantas, fuerza = 1) => {
    for (let i = 0; i < cuantas; i++) {
      const p = desdeDetras(l, haciaArriba(1.4), (180 + Math.random() * 260) * fuerza, 0.8);
      p.vx += (Math.random() - 0.5) * 120;
      particulas.push({ ...p, giro: 0, vgiro: 0, tam: 16, color: al(["#ffe14d", "#ffb84d", "#fff6c2"]), vida: 0.6 + Math.random() * 0.5 });
    }
  };
  let ultima = 0;
  const seguir = () => {
    const sigue = mientras ? mientras() : false;
    const ahora = performance.now();
    if (sigue && ahora - ultima > 40) {
      soltar(4);
      ultima = ahora;
    }
    return sigue;
  };
  if (!mientras) soltar(60, 1.4);
  animar(l, particulas, caer(500, 0.98), (ctx, p) => {
    ctx.globalAlpha = Math.max(0, Math.min(1, p.vida * 2));
    hilo(ctx, () => {
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x - p.vx * 0.03, p.y - p.vy * 0.03);
    }, p.color, 2.2, { borde: "#a8560a", canto: false });
  }, mientras ? 9000 : 2500, seguir);
}

// ---------- Los de 2026-12-10 ----------

// Un pétalo (de alto 2r)
function petalo(ctx, r) {
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.quadraticCurveTo(r * 0.95, 0, 0, r);
  ctx.quadraticCurveTo(-r * 0.95, 0, 0, -r);
  ctx.closePath();
}

// Pétalos de cerezo que salen de detrás de la ruleta en una ráfaga y luego caen meciéndose y dándose la vuelta
function petalos(zona, { rueda = null } = {}) {
  const l = lienzoSobre(zona, rueda);
  const particulas = Array.from({ length: 55 }, (_, i) => ({
    ...desdeDetras(l, haciaArriba(Math.PI * 1.4), 260 + Math.random() * 280),
    cae: 70 + Math.random() * 70, fase: Math.random() * 6, mece: 1.5 + Math.random() * 1.5,
    giro: Math.random() * 6, vgiro: (Math.random() - 0.5) * 3, r: 5 + Math.random() * 4,
    color: al(["#ffb4cc", "#ffc8d8", "#ffe0ea", "#ff9fbf"]), vida: 4.5, sale: i * 0.012
  }));
  animar(l, particulas, (p, dt) => {
    if (p.sale > 0) { p.sale -= dt; return true; }
    p.fase += p.mece * dt;
    frenarHacia(p, dt, Math.sin(p.fase) * 45, p.cae, 1.6);
    p.giro += p.vgiro * dt;
    p.vida -= dt;
    return p.vida > 0 && p.y < l.alto + 20;
  }, (ctx, p) => {
    if (p.sale > 0) return;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.giro);
    ctx.scale(Math.cos(p.fase * 1.3), 1);
    ctx.globalAlpha = Math.min(1, p.vida);
    parche(ctx, petalo, p.r, p.color, { borde: "#c4507a", coser: false });
    ctx.restore();
  }, 5200);
}

// Un corazón (centrado, de alto 2r)
function corazon(ctx, r) {
  ctx.beginPath();
  ctx.moveTo(0, r * 0.95);
  ctx.bezierCurveTo(-r * 1.6, -r * 0.1, -r * 0.7, -r * 1.3, 0, -r * 0.45);
  ctx.bezierCurveTo(r * 0.7, -r * 1.3, r * 1.6, -r * 0.1, 0, r * 0.95);
  ctx.closePath();
}

// Corazones que salen de detrás de la ruleta (hacia arriba y los lados), luego suben meciéndose, laten y se desvanecen
function corazones(zona, { rueda = null } = {}) {
  const l = lienzoSobre(zona, rueda);
  const particulas = Array.from({ length: 34 }, (_, i) => {
    const r = 8 + Math.random() * 8;
    return {
      ...desdeDetras(l, haciaArriba(Math.PI * 1.5), 200 + Math.random() * 160),
      sube: -(90 + Math.random() * 110), fase: Math.random() * 6, r, tam: r * 1.3,
      color: al(["#ff4d7a", "#ff7aa8", "#f2608e", "#e8305a"]), vida: 2.2 + Math.random() * 1.2, sale: i * 0.03
    };
  });
  animar(l, particulas, (p, dt) => {
    if (p.sale > 0) { p.sale -= dt; return true; }
    p.fase += dt * 3;
    frenarHacia(p, dt, Math.sin(p.fase) * 30, p.sube, 2.2);
    p.vida -= dt;
    return p.vida > 0;
  }, (ctx, p) => {
    if (p.sale > 0) return;
    ctx.save();
    ctx.translate(p.x, p.y);
    const late = 1 + 0.12 * Math.sin(p.fase * 3);
    ctx.scale(late, late);
    ctx.globalAlpha = Math.min(1, p.vida);
    parche(ctx, corazon, p.r, p.color, { coser: p.r >= 9, dentro: 0.6 });
    ctx.restore();
  }, 4400);
}

// Un copo: seis brazos con sus ramitas
function copo(ctx, r) {
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    const [cx, cy] = [Math.cos(a), Math.sin(a)];
    ctx.moveTo(0, 0);
    ctx.lineTo(cx * r, cy * r);
    for (const lado of [-1, 1]) {
      const b = a + lado * 0.6;
      ctx.moveTo(cx * r * 0.55, cy * r * 0.55);
      ctx.lineTo(cx * r * 0.55 + Math.cos(b) * r * 0.35, cy * r * 0.55 + Math.sin(b) * r * 0.35);
    }
  }
}

// Copos de nieve que salen de detrás de la ruleta en una ráfaga y luego caen despacio, girando: de hilo
// blanco con su borde azulado
function nieve(zona, { rueda = null } = {}) {
  const l = lienzoSobre(zona, rueda);
  const particulas = Array.from({ length: 60 }, (_, i) => ({
    ...desdeDetras(l, haciaArriba(Math.PI * 1.4), 240 + Math.random() * 260),
    cae: 50 + Math.random() * 60, fase: Math.random() * 6, giro: Math.random() * 6, vgiro: (Math.random() - 0.5) * 1.6,
    r: 4 + Math.random() * 6, vida: 5, sale: i * 0.012
  }));
  animar(l, particulas, (p, dt) => {
    if (p.sale > 0) { p.sale -= dt; return true; }
    p.fase += dt;
    frenarHacia(p, dt, Math.sin(p.fase) * 18, p.cae, 1.4);
    p.giro += p.vgiro * dt;
    p.vida -= dt;
    return p.vida > 0 && p.y < l.alto + 20;
  }, (ctx, p) => {
    if (p.sale > 0) return;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.giro);
    ctx.globalAlpha = Math.min(1, p.vida);
    hilo(ctx, () => copo(ctx, p.r), "#ffffff", Math.max(1.2, p.r * 0.2), { borde: "#6f9cc4" });
    ctx.restore();
  }, 5800);
}

// Un huevo (de alto ~2,2r, la punta arriba) y sus motas
function huevo(ctx, r) {
  ctx.beginPath();
  ctx.moveTo(0, -r * 1.2);
  ctx.bezierCurveTo(r * 0.98, -r * 1.18, r * 1.08, r * 0.98, 0, r);
  ctx.bezierCurveTo(-r * 1.08, r * 0.98, -r * 0.98, -r * 1.18, 0, -r * 1.2);
  ctx.closePath();
}
const MOTAS = [[-0.34, -0.42, 0.22], [0.3, -0.05, 0.26], [-0.2, 0.42, 0.2], [0.38, 0.5, 0.14]];
const GRIETA = [[-0.85, -0.02], [-0.5, -0.3], [-0.2, 0.02], [0.12, -0.3], [0.45, 0.02], [0.85, -0.24]];
const HUEVO = "#fff4d6";
function huevoEntero(ctx, r, grieta) {
  parche(ctx, huevo, r, HUEVO, { borde: "#a88f55", dentro: 0.68 });
  for (const [x, y, t] of MOTAS) {
    ctx.save();
    ctx.translate(x * r, y * r);
    parche(ctx, circulo, r * t, "#6fcf7f", { borde: "#2f7a3e", coser: false, canto: false });
    ctx.restore();
  }
  if (grieta > 0) {
    // La grieta se va abriendo de izquierda a derecha
    const hasta = Math.max(2, Math.ceil(GRIETA.length * grieta));
    ctx.beginPath();
    GRIETA.slice(0, hasta).forEach(([x, y], k) => (k ? ctx.lineTo(x * r, y * r) : ctx.moveTo(x * r, y * r)));
    ctx.strokeStyle = "#5a4a2a";
    ctx.lineWidth = Math.max(1.2, r * 0.1);
    ctx.lineJoin = "round";
    ctx.stroke();
  }
}
// Media cáscara: el huevo recortado por la grieta (arriba o abajo)
function mediaCascara(ctx, r, arriba) {
  ctx.save();
  ctx.beginPath();
  GRIETA.forEach(([x, y], k) => (k ? ctx.lineTo(x * r, y * r) : ctx.moveTo(x * r, y * r)));
  const borde = (arriba ? -2 : 2) * r;
  ctx.lineTo(1.5 * r, GRIETA[GRIETA.length - 1][1] * r);
  ctx.lineTo(1.5 * r, borde);
  ctx.lineTo(-1.5 * r, borde);
  ctx.lineTo(-1.5 * r, GRIETA[0][1] * r);
  ctx.closePath();
  ctx.clip();
  huevoEntero(ctx, r, 0);
  ctx.restore();
}

// Huevos Pokémon que salen volando de detrás de la ruleta, cada uno a su sitio alrededor, se menean, se agrietan
// y se abren: la cáscara de arriba sale volando y del huevo salen estrellitas (2026-12-10: en vez de «Rayos»)
const VUELO = 0.4;
function huevos(zona, { rueda = null } = {}) {
  const l = lienzoSobre(zona, rueda);
  const particulas = Array.from({ length: 8 }, (_, i) => {
    const a = (i / 8) * Math.PI * 2 + (Math.random() - 0.5) * 0.5;
    const r = 11 + Math.random() * 5;
    const d = l.radio + r * 1.6 + Math.random() * l.radio * 0.2;
    const p = desdeDetras(l, a, 0, 0.4);
    return {
      ...p, huevo: true, desde: { x: p.x, y: p.y }, hasta: { x: l.centro.x + Math.cos(a) * d, y: l.centro.y + Math.sin(a) * d },
      r, tam: r * 1.3, t: 0, sale: i * 0.1 + Math.random() * 0.1, abre: VUELO + 1.3 + Math.random() * 0.35
    };
  });
  animar(l, particulas, (p, dt) => {
    if (p.sale > 0) { p.sale -= dt; return true; }
    p.t += dt;
    if (p.huevo) {
      if (p.t < VUELO + 0.05) [p.x, p.y] = llegar(p.desde, p.hasta, p.t / VUELO);
      if (p.t >= p.abre && !p.abierto) {
        p.abierto = true;
        p.vy = -260;
        p.vx = (Math.random() - 0.5) * 120;
        p.dy = 0;
        p.dx = 0;
        p.giro = 0;
        p.vgiro = (Math.random() - 0.5) * 10;
        for (let k = 0; k < 6; k++) {
          const a = -Math.PI / 2 + (k - 2.5) * 0.42;
          const v = 160 + Math.random() * 120;
          particulas.push({ x: p.x, y: p.y - p.r * 0.2, vx: Math.cos(a) * v, vy: Math.sin(a) * v, giro: 0, vgiro: (Math.random() - 0.5) * 6, r: 5 + Math.random() * 3, color: al(["#ffd23f", "#ffe14d", "#ff9fbf", "#8fd8ff"]), vida: 1 + Math.random() * 0.4, t: 0, sale: 0 });
        }
      }
      if (p.abierto) {
        p.vy += 700 * dt;
        p.dx += p.vx * dt;
        p.dy += p.vy * dt;
        p.giro += p.vgiro * dt;
      }
      return p.t < p.abre + 0.9;
    }
    // Una estrellita
    p.vy += 380 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.giro += p.vgiro * dt;
    p.vida -= dt;
    return p.vida > 0;
  }, (ctx, p) => {
    if (p.sale > 0) return;
    ctx.save();
    ctx.translate(p.x, p.y);
    if (!p.huevo) {
      ctx.rotate(p.giro);
      ctx.globalAlpha = Math.min(1, p.vida * 2);
      parche(ctx, estrella, p.r, p.color, { coser: false });
      ctx.restore();
      return;
    }
    if (!p.abierto) {
      // Al llegar, se menea cada vez más (sobre su base)
      const quieto = p.t - VUELO - 0.1;
      const menea = quieto > 0 ? Math.sin(quieto * 22) * Math.min(0.32, quieto * 0.32) : 0;
      ctx.translate(0, p.r);
      ctx.rotate(menea);
      ctx.translate(0, -p.r);
      huevoEntero(ctx, p.r, p.t > p.abre - 0.5 ? (p.t - (p.abre - 0.5)) / 0.45 : 0);
    } else {
      const queda = 1 - (p.t - p.abre) / 0.9;
      ctx.globalAlpha = Math.max(0, Math.min(1, queda * 2));
      mediaCascara(ctx, p.r, false);
      ctx.translate(p.dx, p.dy);
      ctx.rotate(p.giro);
      mediaCascara(ctx, p.r, true);
    }
    ctx.restore();
  }, 4600);
}

// Una nota (♪ o ♫): cabeza ovalada, palito y su banderita (o dos cabezas unidas), con su borde oscuro
function nota(ctx, r, doble, color) {
  const palo = Math.max(1.6, r * 0.2);
  const palos = (mas) => {
    ctx.lineWidth = palo + mas;
    ctx.beginPath();
    ctx.moveTo(r * 0.55, -r * 0.1);
    ctx.lineTo(r * 0.55, -r * 2.2);
    if (doble) {
      ctx.moveTo(r * 1.95, -r * 0.4);
      ctx.lineTo(r * 1.95, -r * 2.5);
      ctx.stroke();
      ctx.lineWidth = r * 0.42 + mas;
      ctx.beginPath();
      ctx.moveTo(r * 0.55, -r * 2.1);
      ctx.lineTo(r * 1.95, -r * 2.4);
    } else ctx.quadraticCurveTo(r * 1.5, -r * 1.6, r * 1.2, -r * 0.9);
    ctx.stroke();
  };
  const cabezas = () => {
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.62, r * 0.45, -0.4, 0, Math.PI * 2);
    if (doble) {
      ctx.moveTo(r * 1.4 + r * 0.62 * Math.cos(-0.4), -r * 0.3 + r * 0.62 * Math.sin(-0.4));
      ctx.ellipse(r * 1.4, -r * 0.3, r * 0.62, r * 0.45, -0.4, 0, Math.PI * 2);
    }
  };
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  // Primero el borde (con el canto), luego el color encima
  ponerCanto(ctx, r);
  ctx.strokeStyle = oscuro(color);
  palos(2.4);
  cabezas();
  ctx.lineWidth = 2.4;
  ctx.stroke();
  quitarCanto(ctx);
  ctx.strokeStyle = color;
  palos(0);
  ctx.fillStyle = color;
  cabezas();
  ctx.fill();
}

// Notas musicales que salen de detrás de la ruleta (hacia arriba y los lados) y luego suben bailando
function notas(zona, { rueda = null } = {}) {
  const l = lienzoSobre(zona, rueda);
  const particulas = Array.from({ length: 26 }, (_, i) => {
    const r = 7 + Math.random() * 4;
    return {
      ...desdeDetras(l, haciaArriba(Math.PI * 1.5), 170 + Math.random() * 120),
      sube: -(70 + Math.random() * 60), fase: Math.random() * 6, r, tam: r * 2.6,
      doble: Math.random() > 0.6, color: al(COLORES), vida: 2.4 + Math.random(), sale: i * 0.05
    };
  });
  animar(l, particulas, (p, dt) => {
    if (p.sale > 0) { p.sale -= dt; return true; }
    p.fase += dt * 4;
    frenarHacia(p, dt, Math.sin(p.fase) * 40, p.sube, 2);
    p.vida -= dt;
    return p.vida > 0;
  }, (ctx, p) => {
    if (p.sale > 0) return;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(Math.sin(p.fase) * 0.3);
    ctx.globalAlpha = Math.min(1, p.vida);
    nota(ctx, p.r, p.doble, p.color);
    ctx.restore();
  }, 4400);
}

// Un destello de cuatro puntas (como el de un shiny), algo gordito para que quepa su costura
function destello(ctx, r) {
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const radio = i % 2 ? r * 0.34 : r;
    const a = (Math.PI / 4) * i - Math.PI / 2;
    ctx.lineTo(Math.cos(a) * radio, Math.sin(a) * radio);
  }
  ctx.closePath();
}

// Destellos como los de un Pokémon shiny: salen de detrás de la ruleta en tandas, cada uno a su sitio
// alrededor, crecen girando y se van
function shiny(zona, { rueda = null } = {}) {
  const l = lienzoSobre(zona, rueda);
  const particulas = Array.from({ length: 36 }, (_, i) => {
    const a = alrededor();
    const r = 9 + Math.random() * 12;
    const d = l.radio + r + Math.random() * l.radio * 0.4;
    const p = desdeDetras(l, a, 0, 0.5);
    return {
      ...p, desde: { x: p.x, y: p.y }, hasta: { x: l.centro.x + Math.cos(a) * d, y: l.centro.y + Math.sin(a) * d },
      r, sale: Math.floor(i / 12) * 0.45 + Math.random() * 0.2, dura: 0.8, t: 0, color: al(["#fff38a", "#9fe4ff", "#ffb3e6", "#ffe14d"])
    };
  });
  animar(l, particulas, (p, dt) => {
    if (p.sale > 0) { p.sale -= dt; return true; }
    p.t += dt;
    [p.x, p.y] = llegar(p.desde, p.hasta, p.t / 0.3);
    return p.t < p.dura;
  }, (ctx, p) => {
    if (p.sale > 0) return;
    const k = 0.35 + 0.65 * Math.sin((p.t / p.dura) * Math.PI);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate((p.t / p.dura) * 1.2);
    ctx.scale(k, k);
    ctx.globalAlpha = Math.min(1, (p.dura - p.t) * 6);
    parche(ctx, destello, p.r, p.color, { coser: p.r >= 12, dentro: 0.6 });
    ctx.restore();
  }, 3000);
}

// Tres anillos que salen de detrás del borde de la ruleta hacia fuera y se apagan: cintas cosidas (siempre
// recortadas por la rueda: no se ven por encima de ella)
function onda(zona, { rueda = null } = {}) {
  const l = lienzoSobre(zona, rueda);
  const particulas = ["#4db8ff", "#a77dff", "#ff7ad9"].map((color, i) => ({ color, sale: i * 0.18, t: 0, dura: 1.1, detras: true, siempreDetras: true }));
  animar(l, particulas, (p, dt) => {
    if (p.sale > 0) { p.sale -= dt; return true; }
    p.t += dt;
    return p.t < p.dura;
  }, (ctx, p) => {
    if (p.sale > 0) return;
    const k = p.t / p.dura;
    const ancho = 12 * (1 - k) + 3;
    const trazar = () => {
      ctx.beginPath();
      ctx.arc(l.centro.x, l.centro.y, l.radio * (0.97 + k * 0.9), 0, Math.PI * 2);
    };
    ctx.save();
    ctx.globalAlpha = 1 - k;
    hilo(ctx, trazar, p.color, ancho);
    if (ancho > 6) {
      trazar();
      ctx.setLineDash([5, 4]);
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = "rgba(255, 255, 255, 0.78)";
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();
  }, 2500);
}

// Un globo (sin el nudo): de alto ~2,1r
const globo = (ctx, r) => {
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 0.85, r * 1.05, 0, 0, Math.PI * 2);
};

// Globos de colores que salen de detrás de la ruleta y luego suben meciéndose, con su cuerda
function globos(zona, { rueda = null } = {}) {
  const l = lienzoSobre(zona, rueda);
  const particulas = Array.from({ length: 16 }, (_, i) => {
    const r = 13 + Math.random() * 8;
    return {
      ...desdeDetras(l, haciaArriba(Math.PI * 1.3), 240 + Math.random() * 160),
      sube: -(110 + Math.random() * 80), fase: Math.random() * 6, r, tam: r * 2.9,
      color: al(COLORES), vida: 4.2, sale: i * 0.06
    };
  });
  animar(l, particulas, (p, dt) => {
    if (p.sale > 0) { p.sale -= dt; return true; }
    p.fase += dt * 1.6;
    frenarHacia(p, dt, Math.sin(p.fase) * 20, p.sube, 1.8);
    p.vida -= dt;
    return p.vida > 0 && p.y > -p.r * 4;
  }, (ctx, p) => {
    if (p.sale > 0) return;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(Math.sin(p.fase) * 0.12);
    ctx.globalAlpha = Math.min(1, p.vida);
    // La cuerda
    hilo(ctx, () => {
      ctx.beginPath();
      ctx.moveTo(0, p.r * 1.15);
      ctx.quadraticCurveTo(Math.sin(p.fase * 2) * 6, p.r * 1.9, 0, p.r * 2.8);
    }, "#ffffff", 1.2, { borde: "#6a6a6a", canto: false });
    // El nudo y el globo, con su brillo
    const borde = oscuro(p.color);
    ctx.beginPath();
    ctx.moveTo(-p.r * 0.18, p.r * 1.2);
    ctx.lineTo(p.r * 0.18, p.r * 1.2);
    ctx.lineTo(0, p.r * 0.98);
    ctx.closePath();
    ctx.fillStyle = p.color;
    ctx.fill();
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = borde;
    ctx.stroke();
    parche(ctx, globo, p.r, p.color, { borde, dentro: 0.7 });
    ctx.fillStyle = "rgba(255, 255, 255, 0.7)";
    ctx.beginPath();
    ctx.ellipse(-p.r * 0.36, -p.r * 0.46, p.r * 0.12, p.r * 0.22, -0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }, 5200);
}

// Mariposas que salen de detrás de la ruleta y se van volando, batiendo las alas
function mariposas(zona, { rueda = null } = {}) {
  const l = lienzoSobre(zona, rueda);
  const particulas = Array.from({ length: 14 }, (_, i) => {
    const a = alrededor();
    return {
      ...desdeDetras(l, a, 0, 0.55),
      rumbo: a, v: 90 + Math.random() * 70, aleteo: Math.random() * 6, r: 10 + Math.random() * 5,
      color: al(["#ffb84d", "#4db8ff", "#ff7ad9", "#a77dff", "#5fd068"]), vida: 3.2 + Math.random(), sale: i * 0.06
    };
  });
  const alaAbajo = (ctx, r) => {
    ctx.beginPath();
    ctx.ellipse(r * 0.4, r * 0.35, r * 0.38, r * 0.3, 0.5, 0, Math.PI * 2);
  };
  const alaArriba = (ctx, r) => {
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.6, r * 0.45, -0.5, 0, Math.PI * 2);
  };
  animar(l, particulas, (p, dt) => {
    if (p.sale > 0) { p.sale -= dt; return true; }
    p.aleteo += dt * 22;
    p.rumbo += Math.sin(p.aleteo * 0.13) * dt * 1.4;
    p.x += Math.cos(p.rumbo) * p.v * dt;
    p.y += Math.sin(p.rumbo) * p.v * dt - 20 * dt;
    p.vida -= dt;
    return p.vida > 0;
  }, (ctx, p) => {
    if (p.sale > 0) return;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rumbo + Math.PI / 2);
    ctx.globalAlpha = Math.min(1, p.vida);
    const abre = 0.25 + 0.75 * Math.abs(Math.sin(p.aleteo));
    const borde = oscuro(p.color);
    for (const lado of [-1, 1]) {
      ctx.save();
      ctx.scale(lado * abre, 1);
      parche(ctx, alaAbajo, p.r, p.color, { borde, coser: false });
      ctx.save();
      ctx.translate(p.r * 0.55, -p.r * 0.35);
      parche(ctx, alaArriba, p.r, p.color, { borde, coser: p.r >= 11, dentro: 0.62 });
      ctx.restore();
      ctx.restore();
    }
    ctx.fillStyle = "#2a1a1a";
    ctx.beginPath();
    ctx.ellipse(0, 0, p.r * 0.12, p.r * 0.58, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }, 4800);
}

// Una hoja (de alto 2r, la punta arriba)
function hoja(ctx, r) {
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.bezierCurveTo(r * 0.75, -r * 0.55, r * 0.7, r * 0.5, 0, r);
  ctx.bezierCurveTo(-r * 0.7, r * 0.5, -r * 0.75, -r * 0.55, 0, -r);
  ctx.closePath();
}

// Un remolino de hojas de otoño: salen de detrás de la ruleta dando vueltas a su alrededor, se van abriendo y
// subiendo, y se las lleva el viento (2026-12-10: en vez de «Cometa»)
function hojas(zona, { rueda = null } = {}) {
  const l = lienzoSobre(zona, rueda);
  const particulas = Array.from({ length: 42 }, (_, i) => {
    const r = 7 + Math.random() * 4;
    const [angulo, d] = [alrededor(), l.radio * (0.7 + Math.random() * 0.2)];
    return {
      x: l.centro.x + Math.cos(angulo) * d, y: l.centro.y + Math.sin(angulo) * d, detras: true, angulo, d,
      va: 2.6 + Math.random() * 1.6, abre: 40 + Math.random() * 40, sube: 0, vsube: 25 + Math.random() * 45,
      aleteo: Math.random() * 6, r, tam: r * 1.4,
      color: al(["#e8662a", "#f2a531", "#c8402a", "#9bc53d", "#e0891e"]), vida: 2.6 + Math.random() * 0.8, sale: i * 0.025
    };
  });
  animar(l, particulas, (p, dt) => {
    if (p.sale > 0) { p.sale -= dt; return true; }
    p.angulo += p.va * dt;
    p.d += p.abre * dt;
    p.abre += 50 * dt;
    p.sube += p.vsube * dt;
    p.aleteo += dt * 7;
    p.x = l.centro.x + Math.cos(p.angulo) * p.d;
    p.y = l.centro.y + Math.sin(p.angulo) * p.d - p.sube;
    p.vida -= dt;
    return p.vida > 0;
  }, (ctx, p) => {
    if (p.sale > 0) return;
    ctx.save();
    ctx.translate(p.x, p.y);
    // Mirando hacia donde va (la vuelta) y dándose la vuelta al volar
    ctx.rotate(p.angulo + Math.PI + Math.sin(p.aleteo) * 0.4);
    ctx.scale(Math.cos(p.aleteo * 0.7), 1);
    ctx.globalAlpha = Math.min(1, p.vida * 1.5);
    const borde = oscuro(p.color);
    parche(ctx, hoja, p.r, p.color, { borde, coser: false });
    // El nervio
    ctx.beginPath();
    ctx.moveTo(0, -p.r * 0.7);
    ctx.lineTo(0, p.r * 1.35);
    ctx.lineWidth = Math.max(1, p.r * 0.12);
    ctx.strokeStyle = borde;
    ctx.lineCap = "round";
    ctx.stroke();
    ctx.restore();
  }, 4400);
}

// Una nube de tela (varias bolas: primero el borde de todas, con su canto, y luego el relleno encima, para que
// no se vean las rayas de dentro), centrada en 0 0 y de ancho ~2,3r
function nube(ctx, r) {
  const bolas = [[-0.62, 0.18, 0.52], [0, -0.12, 0.72], [0.6, 0.16, 0.56], [0.2, 0.34, 0.5], [-0.25, 0.36, 0.48]];
  const trazar = () => {
    ctx.beginPath();
    for (const [x, y, k] of bolas) {
      ctx.moveTo((x + k) * r, y * r);
      ctx.arc(x * r, y * r, k * r, 0, Math.PI * 2);
    }
  };
  trazar();
  ponerCanto(ctx, r * 0.6);
  ctx.lineWidth = Math.max(2.4, r * 0.16);
  ctx.strokeStyle = "#9aa8b8";
  ctx.stroke();
  quitarCanto(ctx);
  trazar();
  ctx.fillStyle = "#ffffff";
  ctx.fill();
}

// Un arcoíris de tela que sale de detrás de la ruleta al caer: se va dibujando de izquierda a derecha por
// encima de la rueda, con una nube en cada pie (la de la derecha, cuando llega el arcoíris), le pasa un
// brillo por encima, salen unos destellos y se desvanece. Cada banda, su color con su borde y su
// costura (2026-12-10: antes, «Luces arcoíris», que solo cambiaba el color de las bombillas y en muchos
// diseños apenas se notaba)
function arcoiris(zona, { rueda = null } = {}) {
  const l = lienzoSobre(zona, rueda);
  const dentro = l.radio * 1.04;
  const ancho = (l.radio * 0.5) / ARCOIRIS.length;
  const fuera = dentro + ancho * ARCOIRIS.length;
  const DURA = 3;
  const DIBUJA = 0.7; // lo que tarda en dibujarse
  const particulas = [
    { arco: true, t: 0, detras: true, siempreDetras: true },
    ...[-1, 1].map((lado) => ({ t: 0, x: l.centro.x + lado * (dentro + fuera) / 2, y: l.centro.y + ancho * 0.6, r: l.radio * 0.24, sale: lado < 0 ? 0.1 : DIBUJA - 0.08 })),
    // Los destellos, por encima del arcoíris, cuando ya le ha pasado el brillo
    ...[0.18, 0.42, 0.63, 0.86].map((donde, k) => {
      const a = Math.PI + Math.PI * donde;
      const d = dentro + ancho * (1 + ((k * 2.3) % 4));
      return { destello: true, t: 0, x: l.centro.x + Math.cos(a) * d, y: l.centro.y + Math.sin(a) * d, r: Math.max(6, ancho * 1.3), sale: 1.15 + k * 0.14, color: ["#ffffff", "#fff38a", "#ffffff", "#9fe4ff"][k] };
    })
  ];
  const queda = (t) => Math.max(0, Math.min(1, (DURA - t) / 0.6));
  animar(l, particulas, (p, dt) => {
    p.t += dt;
    return p.t < DURA;
  }, (ctx, p) => {
    ctx.save();
    ctx.globalAlpha = queda(p.t);
    if (p.destello) {
      // Crece girando y se va
      const k = Math.min(1, Math.max(0, (p.t - p.sale) / 0.6));
      if (k > 0 && k < 1) {
        ctx.translate(p.x, p.y);
        ctx.rotate(k * 1.4);
        ctx.scale(Math.sin(k * Math.PI), Math.sin(k * Math.PI));
        parche(ctx, destello, p.r, p.color, { coser: false });
      }
      ctx.restore();
      return;
    }
    if (!p.arco) {
      // La nube: sale de golpe (crece pasándose un poco)
      const k = Math.min(1, Math.max(0, (p.t - p.sale) / 0.3));
      const crece = 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2;
      if (crece > 0.01) {
        ctx.translate(p.x, p.y);
        ctx.scale(crece, crece);
        nube(ctx, p.r);
      }
      ctx.restore();
      return;
    }
    const { x, y } = l.centro;
    const a0 = Math.PI;
    const a1 = Math.PI + Math.PI * (1 - (1 - Math.min(1, Math.max(0, p.t) / DIBUJA)) ** 3);
    if (a1 - a0 < 0.01) {
      ctx.restore();
      return;
    }
    const banda = (rFuera, rDentro) => {
      ctx.beginPath();
      ctx.arc(x, y, rFuera, a0, a1);
      ctx.arc(x, y, rDentro, a1, a0, true);
      ctx.closePath();
    };
    // El canto, de todo el arcoíris a la vez; luego cada banda (de fuera a dentro)
    banda(fuera, dentro);
    ponerCanto(ctx, ancho * 2);
    ctx.fillStyle = ARCOIRIS[0];
    ctx.fill();
    quitarCanto(ctx);
    ctx.lineJoin = "round";
    ARCOIRIS.forEach((color, i) => {
      const rFuera = fuera - i * ancho;
      banda(rFuera, rFuera - ancho);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.lineWidth = 1.4;
      ctx.strokeStyle = oscuro(color);
      ctx.stroke();
      if (ancho >= 7 && a1 - a0 > 0.2) {
        ctx.beginPath();
        ctx.arc(x, y, rFuera - ancho / 2, a0 + 0.06, a1 - 0.06);
        ctx.setLineDash([4, 3]);
        ctx.lineWidth = 1.1;
        ctx.strokeStyle = tono(color).claro ? "rgba(0, 0, 0, 0.3)" : "rgba(255, 255, 255, 0.78)";
        ctx.stroke();
        ctx.setLineDash([]);
      }
    });
    // El brillo: una franja blanca que recorre el arcoíris de izquierda a derecha, solo por encima de él
    const brillo = (p.t - 0.85) / 0.6;
    if (brillo > 0 && brillo < 1) {
      const centro = Math.PI + Math.PI * brillo;
      banda(fuera - 0.7, dentro + 0.7);
      ctx.clip();
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.arc(x, y, fuera + 2, centro - 0.09, centro + 0.09);
      ctx.closePath();
      ctx.fillStyle = "rgba(255, 255, 255, 0.6)";
      ctx.fill();
    }
    ctx.restore();
  }, 3600);
}

// ---------- Lanzarlo ----------

// momento: «gira» (al empezar a girar; mientras() dice si sigue girando) o «cae». marco: el aro (para las luces)
export function lanzarEfecto(id, momento, { zona, marco = null, mientras = null } = {}) {
  if (!id || !zona || sinMovimiento()) return;
  // La rueda (marco): de detrás de ella sale todo
  const rueda = marco;
  if (id === "efecto-chispas") {
    chispas(zona, momento === "gira" ? { mientras, rueda } : { rueda });
    return;
  }
  if (momento !== "cae") return;
  const EFECTOS = { "efecto-arcoiris": arcoiris, "efecto-confeti": confeti, "efecto-estrellas": estrellas, "efecto-pokeballs": pokeballs, "efecto-fuegos": fuegos,
    "efecto-burbujas": burbujas, "efecto-monedas": monedas, "efecto-petalos": petalos, "efecto-corazones": corazones, "efecto-nieve": nieve,
    "efecto-huevos": huevos, "efecto-notas": notas, "efecto-shiny": shiny, "efecto-onda": onda, "efecto-globos": globos,
    "efecto-mariposas": mariposas, "efecto-hojas": hojas };
  if (EFECTOS[id]) EFECTOS[id](zona, { rueda });
}

// Una muestra para la Tienda (en su tarjeta, sobre «zona»)
export function probarEfecto(id, zona, marco = null) {
  const def = EFECTOS_RULETA.find((cada) => cada.id === id);
  if (!def) return;
  if (def.al === "gira") {
    const hasta = performance.now() + 1400;
    lanzarEfecto(id, "gira", { zona, marco, mientras: () => performance.now() < hasta });
    setTimeout(() => lanzarEfecto(id, "cae", { zona, marco }), 1400);
  } else lanzarEfecto(id, "cae", { zona, marco });
}

// ---------- Diseños de la ruleta (también se compran en la Tienda, estante «Ruleta») ----------
//
// Cambian los colores de las casillas (las que tienen un color elegido a mano lo conservan), el aro, su filo, las
// bombillas, la flecha (puntero) y también las formas: del aro, de las bombillas y del centro (forma: ver
// js/comun/formas-ruleta.js). Sin ninguno, la ruleta de siempre («Ruleta clásica»).

export const DISENOS_RULETA = [
  { id: "ruleta-pokeball", es: "Poké Ball", en: "Poké Ball", precio: 300,
    colores: ["#e3350d", "#f4f4f4"], aro: "#1c1a19", filo: "#f4f4f4", luces: "#ffffff" , puntero: "#e3350d",
    forma: { aro: "doble", luz: "bola" } },
  { id: "ruleta-pastel", es: "Pastel", en: "Pastel", precio: 300,
    colores: ["#ffb3ba", "#ffdfba", "#ffffba", "#baffc9", "#bae1ff", "#d7baff"], aro: "#f1e4d6", filo: "#c9a27e", luces: "#fff6e0" , puntero: "#ffb3ba",
    forma: { aro: "feston", luz: "corazon" } },
  { id: "ruleta-madera", es: "Madera", en: "Wood", precio: 350,
    colores: ["#8b5a2b", "#c68642", "#a0522d", "#deb887", "#6f4518", "#d2a679"], aro: "#4a2c17", filo: "#e0b060", luces: "#ffd98a" , puntero: "#c68642",
    forma: { aro: "pomos", luz: "clavo" } },
  { id: "ruleta-hielo", es: "Hielo", en: "Ice", precio: 600,
    colores: ["#dff6ff", "#a9e4ff", "#6cc6f0", "#c4efff", "#8fd3f4", "#4fb3e0"], aro: "#2f6f8f", filo: "#e8fbff", luces: "#c8f4ff" , puntero: "#6cc6f0",
    forma: { aro: "cristal", luz: "copo" } },
  { id: "ruleta-fuego", es: "Fuego", en: "Fire", precio: 650,
    colores: ["#ff3b1f", "#ff7a00", "#ffb300", "#d41f1f", "#ff5a00", "#ffd000"], aro: "#3a0d05", filo: "#ffb300", luces: "#ffe08a" , puntero: "#ff7a00",
    forma: { aro: "llamas", luz: "llama" } },
  { id: "ruleta-noche", es: "Noche estrellada", en: "Starry night", precio: 450,
    colores: ["#1b1f4b", "#2e2a6b", "#4b3d8f", "#1f3b73", "#5d4aa8", "#14305c"], aro: "#0c0f26", filo: "#c9c9ff", luces: "#fff6a8" , puntero: "#5d4aa8",
    forma: { aro: "estrellado", luz: "estrella" } },
  { id: "ruleta-neon", es: "Neón", en: "Neon", precio: 500,
    colores: ["#ff2bd6", "#00f0ff", "#7dff3a", "#ffe600", "#ff6a00", "#8a5cff"], aro: "#120a24", filo: "#00f0ff", luces: "#ff2bd6" , puntero: "#00f0ff",
    forma: { aro: "neon", luz: "rombo" } },
  { id: "ruleta-trueno", es: "Tormenta eléctrica", en: "Thunderstorm", precio: 650,
    colores: ["#ffd60a", "#3b4256", "#ffe873", "#4fb8ff", "#ffb700", "#262a38"], aro: "#1c1e2b", filo: "#ffe14d", luces: "#fff6a8" , puntero: "#ffd60a",
    forma: { aro: "rayos", luz: "rayo" } },
  { id: "ruleta-planta", es: "Enredadera", en: "Overgrowth", precio: 650,
    colores: ["#3f9e3a", "#a8d86a", "#2f7d32", "#cfe8a0", "#5bb84a", "#8bc34a"], aro: "#4a3220", filo: "#7cc44f", luces: "#ffb3d1" , puntero: "#3f9e3a",
    forma: { aro: "enredadera", luz: "hoja" } },
  // 2026-12-10
  { id: "ruleta-oceano", es: "Océano", en: "Ocean", precio: 600,
    colores: ["#0b4f6c", "#14a3a8", "#f4dca0", "#1f6fb8", "#3fd6c6", "#ff8a6a"], aro: "#06283d", filo: "#bff6f0", luces: "#3fd6c6" , puntero: "#14a3a8",
    forma: { aro: "olas", luz: "burbuja" } },
  { id: "ruleta-caramelo", es: "Bastón de caramelo", en: "Candy cane", precio: 350,
    colores: ["#e8304a", "#ffffff", "#6fd0a0", "#ffffff", "#ff7a8a", "#ffffff"], aro: "#ffffff", filo: "#e0283e", luces: "#ff5a6e" , puntero: "#e8304a",
    forma: { aro: "caramelo", luz: "caramelo" } },
  { id: "ruleta-espectral", es: "Espectral", en: "Spectral", precio: 650,
    colores: ["#8a4fe0", "#5fff9a", "#c08aff", "#2a1a40", "#4a2a78", "#1a0d2e"], aro: "#1a0d2e", filo: "#5fff9a", luces: "#d8fff0" , puntero: "#8a4fe0",
    forma: { aro: "espectral", luz: "fantasma" } },
  { id: "ruleta-tesoro", es: "Tesoro real", en: "Royal treasure", precio: 650,
    colores: ["#8a1a2a", "#e0b040", "#5a0d1a", "#f4d27a", "#a8203a", "#c9961a"], aro: "#d8a82a", filo: "#fff0a0", luces: "#fff6c8" , puntero: "#e0294a",
    forma: { aro: "gemas", luz: "diamante" } },
  { id: "ruleta-sakura", es: "Sakura", en: "Sakura", precio: 600,
    colores: ["#ffc4d8", "#fff0f5", "#ff9fbf", "#fde2ea", "#f78fb3", "#ffe4ec"], aro: "#5a3a30", filo: "#ffc4d8", luces: "#fff0f5" , puntero: "#f78fb3",
    forma: { aro: "sakura", luz: "flor" } },
  { id: "ruleta-retro", es: "Retro", en: "Retro", precio: 450,
    colores: ["#9bbc0f", "#306230", "#8bac0f", "#0f380f", "#c4d86a", "#4a7a2a"], aro: "#0f380f", filo: "#9bbc0f", luces: "#c4d86a" , puntero: "#8bac0f",
    forma: { aro: "pixel", luz: "pixel" } },
  { id: "ruleta-colmena", es: "Colmena", en: "Beehive", precio: 650,
    colores: ["#f5b324", "#4a3018", "#ffd65a", "#e08a12", "#fff0b0", "#6b4520"], aro: "#5a3410", filo: "#ffd65a", luces: "#ffe9a0" , puntero: "#f5b324",
    forma: { aro: "colmena", luz: "celda" } },
  { id: "ruleta-donut", es: "Dónut", en: "Donut", precio: 450,
    colores: ["#ff8fb8", "#fff0d6", "#8fd8ff", "#ffe27a", "#c89bff", "#ffb07a"], aro: "#d9a066", filo: "#ff8fb8", luces: "#ffffff" , puntero: "#ff8fb8",
    forma: { aro: "donut", luz: "bola" } },
  { id: "ruleta-galaxia", es: "Galaxia", en: "Galaxy", precio: 650,
    colores: ["#2a1b5e", "#5b2a86", "#1b3a6b", "#8a3fa8", "#13204a", "#3f5fb8"], aro: "#0a0a1f", filo: "#c9a8ff", luces: "#ffffff" , puntero: "#8a3fa8",
    forma: { aro: "galaxia", luz: "bola" } }
];

const CLASICA = { colores: ["#e74c3c", "#f39c12", "#f1c40f", "#2ecc71", "#3498db", "#9b59b6", "#e84393", "#d35400"], aro: "#3a2418", filo: "#c9963f", luces: "" };

export function disenoPuesto() {
  const valor = leer(CLAVE_RULETAS, null);
  return (valor && valor.diseno) || "";
}

export function ponerDiseno(id) {
  const valor = leer(CLAVE_RULETAS, null) || {};
  escribir(CLAVE_RULETAS, { ...valor, diseno: id || "" });
}

export function datosDeDiseno(id) {
  return DISENOS_RULETA.find((cada) => cada.id === id) || null;
}

// ---------- La miniatura (Tienda y Personalización) ----------
//
// Una ruleta pequeña como la de «Ruleta» (casillas, aro, bombillas, flecha y el centro), con su diseño y, si lo
// hay, el efecto dibujado alrededor, quieto. En SVG, casi cuadrada, para que no se deforme.

const ANCHO = 120;
const ALTO = 100;
const CX = 60;
const CY = 54;
const RADIO = 30;
const ARCOIRIS = ["#ff5a5a", "#ffb84d", "#ffe14d", "#5fd068", "#4db8ff", "#a77dff"];

// Siempre los mismos «al azar» para cada efecto (así la miniatura no cambia al repintar)
function azarFijo(semilla) {
  let s = 0;
  for (const letra of semilla) s = (s * 31 + letra.charCodeAt(0)) >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const f = (n) => n.toFixed(1);

// La ruleta de verdad (sus medidas: js/comun/formas-ruleta.js), a escala
const ESCALA = 0.36;
const CASILLAS_REAL = 84;
const pt = (grados, radio) => {
  const rad = (grados * Math.PI) / 180;
  return `${f(radio * Math.sin(rad))} ${f(-radio * Math.cos(rad))}`;
};

function ruedaSVG(diseno) {
  const d = diseno || CLASICA;
  const cuantas = d.colores.length >= 6 ? d.colores.length : 8;
  const casillas = Array.from({ length: cuantas }, (_, i) => {
    const a0 = (i / cuantas) * 360;
    const a1 = ((i + 1) / cuantas) * 360;
    return `<path d="M0 0L${pt(a0, CASILLAS_REAL)}A${CASILLAS_REAL} ${CASILLAS_REAL} 0 0 1 ${pt(a1, CASILLAS_REAL)}Z" fill="${d.colores[i % d.colores.length]}" stroke="rgba(255,255,255,0.45)" stroke-width="0.8"/>`;
  }).join("");
  const luz = (i) => d.luces || (i % 2 ? "#ffd98a" : "#fff3c4");
  const aro = diseno ? aroSVG(diseno, { quieto: true }) : `<circle r="99" fill="${CLASICA.aro}" stroke="${CLASICA.filo}" stroke-width="2.4"/>`;
  // El centro: el logo de la web, con los colores del diseño (como el botón de girar de verdad)
  const centro = centroMini(diseno);
  const medio = `<circle r="28" fill="${centro.relleno}" stroke="${centro.borde}" stroke-width="3.5"/>
       ${centro.svg('x="-17.4" y="-17.5" width="34.8" height="35"')}`;
  return `
    <g transform="translate(${CX} ${CY}) scale(${ESCALA})">
      ${aro}
      ${lucesSVG(diseno, { cuantas: 16, tamano: 4.2, color: luz, clase: "mini-luz" })}
      ${casillas}
      <circle r="${CASILLAS_REAL}" fill="none" stroke="rgba(0,0,0,0.4)" stroke-width="1.6"/>
      ${medio}
      <path transform="translate(-10 -108) scale(0.5)" d="M20 50 L6.5 21 A15 15 0 1 1 33.5 21 Z" fill="${(diseno && diseno.puntero) || "#d65745"}" stroke="#1c1a19" stroke-width="3" stroke-linejoin="round"/>
    </g>`;
}

// En las miniaturas, cada cosa también de tela: su borde más oscuro (y una costura en las grandes)
const bordeSVG = (color, ancho = 0.7) => `stroke="${oscuro(color)}" stroke-width="${ancho}" stroke-linejoin="round"`;
const COSTURA_SVG = `fill="none" stroke="rgba(255,255,255,0.8)" stroke-width="0.35" stroke-dasharray="0.9 0.7"`;

function estrellaSVG(x, y, r, color) {
  const puntas = Array.from({ length: 10 }, (_, i) => {
    const radio = i % 2 ? r * 0.48 : r;
    const a = (Math.PI / 5) * i - Math.PI / 2;
    return `${f(x + Math.cos(a) * radio)},${f(y + Math.sin(a) * radio)}`;
  }).join(" ");
  return `<polygon points="${puntas}" fill="${color}" ${bordeSVG(color)}/>`;
}

function pokeballSVG(x, y, r, giro) {
  return `
    <g transform="translate(${f(x)} ${f(y)}) rotate(${f(giro)})">
      <path d="M${-r} 0A${r} ${r} 0 0 1 ${r} 0Z" fill="#e3350d"/>
      <path d="M${-r} 0A${r} ${r} 0 0 0 ${r} 0Z" fill="#f4f4f4"/>
      <circle r="${r}" fill="none" stroke="#1c1a19" stroke-width="${f(r * 0.18)}"/>
      <path d="M${-r} 0H${r}" stroke="#1c1a19" stroke-width="${f(r * 0.18)}"/>
      <circle r="${f(r * 0.32)}" fill="#f4f4f4" stroke="#1c1a19" stroke-width="${f(r * 0.16)}"/>
    </g>`;
}

// Lo de alrededor de la rueda, según el efecto
function decoradoSVG(id) {
  const azar = azarFijo(id);
  const fuera = () => {
    // Un punto que no caiga encima de la rueda
    for (let intento = 0; intento < 200; intento++) {
      const x = 5 + azar() * (ANCHO - 10);
      const y = 5 + azar() * (ALTO - 10);
      if (Math.hypot(x - CX, y - CY) > RADIO + 10) return [x, y];
    }
    return [6, 6];
  };
  if (id === "efecto-confeti") {
    return Array.from({ length: 22 }, () => {
      const [x, y] = fuera();
      const color = COLORES[Math.floor(azar() * COLORES.length)];
      return `<rect x="${f(x)}" y="${f(y)}" width="${f(3.5 + azar() * 3)}" height="${f(2 + azar() * 1.6)}" fill="${color}" ${bordeSVG(color, 0.5)} transform="rotate(${f(azar() * 180)} ${f(x)} ${f(y)})"/>`;
    }).join("");
  }
  if (id === "efecto-estrellas") {
    return Array.from({ length: 12 }, () => {
      const [x, y] = fuera();
      return estrellaSVG(x, y, 2.8 + azar() * 3, azar() > 0.5 ? "#ffd23f" : "#ffb84d");
    }).join("");
  }
  if (id === "efecto-pokeballs") {
    return Array.from({ length: 7 }, () => {
      const [x, y] = fuera();
      return pokeballSVG(x, y, 3.5 + azar() * 2.5, azar() * 360);
    }).join("");
  }
  if (id === "efecto-burbujas") {
    return Array.from({ length: 11 }, () => {
      const [x, y] = fuera();
      const r = 2.5 + azar() * 4;
      return `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="${BURBUJA}" stroke="${BURBUJA_BORDE}" stroke-width="0.7"/>
        <path d="M${f(x - r * 0.6)} ${f(y - r * 0.1)}A${f(r * 0.6)} ${f(r * 0.6)} 0 0 1 ${f(x - r * 0.1)} ${f(y - r * 0.6)}" fill="none" stroke="#ffffff" stroke-width="0.8" stroke-linecap="round"/>`;
    }).join("");
  }
  if (id === "efecto-monedas") {
    return Array.from({ length: 9 }, () => {
      const [x, y] = fuera();
      const r = 3.2 + azar() * 2;
      const ancho = 0.35 + azar() * 0.65;
      return `<g transform="translate(${f(x)} ${f(y)}) scale(${f(ancho)} 1)">
        <circle r="${f(r)}" fill="${MONEDA}" stroke="#9a6a00" stroke-width="0.7"/>
        <circle r="${f(r * 0.7)}" fill="none" stroke="rgba(0,0,0,0.3)" stroke-width="0.35" stroke-dasharray="0.9 0.7"/>
        <path d="M${f(-r * 0.22)} ${f(-r * 0.32)}V${f(r * 0.32)}M${f(r * 0.22)} ${f(-r * 0.32)}V${f(r * 0.32)}" stroke="#c48a0a" stroke-width="${f(r * 0.16)}"/></g>`;
    }).join("");
  }
  if (id === "efecto-chispas") {
    return Array.from({ length: 16 }, () => {
      const a = -Math.PI / 2 + (azar() - 0.5) * 2.6;
      const desde = RADIO + 8 + azar() * 3;
      const largo = 5 + azar() * 10;
      const d = `M${f(CX + Math.cos(a) * desde)} ${f(CY + Math.sin(a) * desde)}L${f(CX + Math.cos(a) * (desde + largo))} ${f(CY + Math.sin(a) * (desde + largo))}`;
      return `<path d="${d}" stroke="#a8560a" stroke-width="2.4" stroke-linecap="round"/><path d="${d}" stroke="${azar() > 0.5 ? "#ffe14d" : "#ffb84d"}" stroke-width="1.3" stroke-linecap="round"/>`;
    }).join("");
  }
  if (id === "efecto-arcoiris") {
    // El arcoíris por encima de la rueda, con una nube en cada pie
    const ancho = 2.1;
    const bandas = ARCOIRIS.map((color, i) => {
      const [fuera, dentro] = [50 - i * ancho, 50 - (i + 1) * ancho];
      return `<path d="M${f(CX - fuera)} ${CY}A${f(fuera)} ${f(fuera)} 0 0 1 ${f(CX + fuera)} ${CY}L${f(CX + dentro)} ${CY}A${f(dentro)} ${f(dentro)} 0 0 0 ${f(CX - dentro)} ${CY}Z" fill="${color}" ${bordeSVG(color, 0.4)}/>`;
    }).join("");
    const nubes = [-1, 1].map((lado) => {
      const bolas = [[-0.62, 0.18, 0.52], [0, -0.12, 0.72], [0.6, 0.16, 0.56], [0.2, 0.34, 0.5], [-0.25, 0.36, 0.48]]
        .map(([x, y, k]) => [CX + lado * 43.6 + x * 6, CY + 1.5 + y * 6, k * 6]);
      return bolas.map(([x, y, r]) => `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="none" stroke="#9aa8b8" stroke-width="1.4"/>`).join("")
        + bolas.map(([x, y, r]) => `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="#ffffff"/>`).join("");
    }).join("");
    return bandas + nubes;
  }
  if (id === "efecto-petalos") {
    return Array.from({ length: 14 }, () => {
      const [x, y] = fuera();
      return `<ellipse cx="${f(x)}" cy="${f(y)}" rx="1.7" ry="2.9" fill="${azar() > 0.4 ? "#ffb4cc" : "#ffe0ea"}" stroke="#c4507a" stroke-width="0.5" transform="rotate(${f(azar() * 180)} ${f(x)} ${f(y)})"/>`;
    }).join("");
  }
  if (id === "efecto-corazones") {
    return Array.from({ length: 10 }, () => {
      const [x, y] = fuera();
      const r = 2.8 + azar() * 2;
      const color = azar() > 0.5 ? "#ff4d7a" : "#f2608e";
      const d = (k) => `M${f(x)} ${f(y + r * k)}C${f(x - r * 1.6 * k)} ${f(y - r * 0.1 * k)} ${f(x - r * 0.7 * k)} ${f(y - r * 1.3 * k)} ${f(x)} ${f(y - r * 0.45 * k)}C${f(x + r * 0.7 * k)} ${f(y - r * 1.3 * k)} ${f(x + r * 1.6 * k)} ${f(y - r * 0.1 * k)} ${f(x)} ${f(y + r * k)}Z`;
      return `<path d="${d(1)}" fill="${color}" ${bordeSVG(color)}/>${r > 4 ? `<path d="${d(0.6)}" ${COSTURA_SVG}/>` : ""}`;
    }).join("");
  }
  if (id === "efecto-nieve") {
    return Array.from({ length: 12 }, () => {
      const [x, y] = fuera();
      const r = 2 + azar() * 2.5;
      const brazos = [0, 60, 120].map((g) => {
        const a = (g * Math.PI) / 180;
        return `M${f(x - Math.cos(a) * r)} ${f(y - Math.sin(a) * r)}L${f(x + Math.cos(a) * r)} ${f(y + Math.sin(a) * r)}`;
      }).join("");
      return `<path d="${brazos}" stroke="#6f9cc4" stroke-width="1.7" stroke-linecap="round"/><path d="${brazos}" stroke="#ffffff" stroke-width="0.8" stroke-linecap="round"/>`;
    }).join("");
  }
  if (id === "efecto-huevos") {
    return [[18, 30, 5, -12], [100, 26, 4.6, 10], [16, 80, 4.4, 8], [104, 78, 5.2, -6]].map(([x, y, r, giro], k) => {
      const huevo = `M0 ${f(-r * 1.2)}C${f(r * 0.98)} ${f(-r * 1.18)} ${f(r * 1.08)} ${f(r * 0.98)} 0 ${f(r)}C${f(-r * 1.08)} ${f(r * 0.98)} ${f(-r * 0.98)} ${f(-r * 1.18)} 0 ${f(-r * 1.2)}Z`;
      const motas = MOTAS.slice(0, 3).map(([mx, my, t]) => `<circle cx="${f(mx * r)}" cy="${f(my * r)}" r="${f(t * r)}" fill="#6fcf7f" stroke="#2f7a3e" stroke-width="0.4"/>`).join("");
      const grieta = k % 2 ? `<polyline points="${GRIETA.map(([gx, gy]) => `${f(gx * r)},${f(gy * r)}`).join(" ")}" fill="none" stroke="#5a4a2a" stroke-width="0.6" stroke-linejoin="round"/>` : "";
      return `<g transform="translate(${x} ${y}) rotate(${giro})"><path d="${huevo}" fill="${HUEVO}" stroke="#a88f55" stroke-width="0.7"/>${motas}${grieta}</g>`;
    }).join("") + [[100, 14], [108, 19], [92, 17]].map(([x, y]) => estrellaSVG(x, y, 1.8, "#ffd23f")).join("");
  }
  if (id === "efecto-notas") {
    return Array.from({ length: 8 }, () => {
      const [x, y] = fuera();
      const color = COLORES[Math.floor(azar() * COLORES.length)];
      const palo = `M${f(x + 1.7)} ${f(y - 0.3)}V${f(y - 7)}Q${f(x + 5)} ${f(y - 5)} ${f(x + 4)} ${f(y - 3)}`;
      return `<path d="${palo}" fill="none" stroke="${oscuro(color)}" stroke-width="1.8" stroke-linecap="round"/><ellipse cx="${f(x)}" cy="${f(y)}" rx="2" ry="1.4" transform="rotate(-25 ${f(x)} ${f(y)})" fill="${color}" ${bordeSVG(color)}/><path d="${palo}" fill="none" stroke="${color}" stroke-width="0.9" stroke-linecap="round"/>`;
    }).join("");
  }
  if (id === "efecto-shiny") {
    return Array.from({ length: 9 }, () => {
      const [x, y] = fuera();
      const r = 2.8 + azar() * 4;
      const color = azar() > 0.5 ? "#fff38a" : "#9fe4ff";
      const puntos = Array.from({ length: 8 }, (_, i) => {
        const radio = i % 2 ? r * 0.34 : r;
        const a = (Math.PI / 4) * i - Math.PI / 2;
        return `${f(x + Math.cos(a) * radio)},${f(y + Math.sin(a) * radio)}`;
      }).join(" ");
      return `<polygon points="${puntos}" fill="${color}" ${bordeSVG(color)}/>`;
    }).join("");
  }
  if (id === "efecto-onda") {
    return ["#4db8ff", "#a77dff", "#ff7ad9"].map((color, i) => {
      const r = RADIO + 8 + i * 7;
      const ancho = 3 - i * 0.7;
      return `<circle cx="${CX}" cy="${CY}" r="${r}" fill="none" stroke="${oscuro(color)}" stroke-width="${f(ancho + 1.2)}"/>
        <circle cx="${CX}" cy="${CY}" r="${r}" fill="none" stroke="${color}" stroke-width="${f(ancho)}"/>
        ${i ? "" : `<circle cx="${CX}" cy="${CY}" r="${r}" ${COSTURA_SVG}/>`}`;
    }).join("");
  }
  if (id === "efecto-globos") {
    return Array.from({ length: 6 }, () => {
      const [x, y] = fuera();
      const r = 3.8 + azar() * 2;
      const color = COLORES[Math.floor(azar() * COLORES.length)];
      return `<path d="M${f(x)} ${f(y + r * 1.1)}q2 3 0 6" fill="none" stroke="#6a6a6a" stroke-width="0.6"/><ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(r * 0.85)}" ry="${f(r * 1.05)}" fill="${color}" ${bordeSVG(color)}/>${r > 4.6 ? `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(r * 0.6)}" ry="${f(r * 0.74)}" ${COSTURA_SVG}/>` : ""}`;
    }).join("");
  }
  if (id === "efecto-mariposas") {
    return Array.from({ length: 6 }, () => {
      const [x, y] = fuera();
      const r = 3.2 + azar() * 1.5;
      const color = ["#ffb84d", "#4db8ff", "#ff7ad9", "#a77dff"][Math.floor(azar() * 4)];
      const ala = (cx, cy, rx, ry) => `<ellipse cx="${f(cx)}" cy="${f(cy)}" rx="${f(rx)}" ry="${f(ry)}" fill="${color}" ${bordeSVG(color, 0.5)}/>`;
      return `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(azar() * 60 - 30)})">${ala(-r * 0.4, r * 0.35, r * 0.38, r * 0.3)}${ala(r * 0.4, r * 0.35, r * 0.38, r * 0.3)}${ala(-r * 0.55, -r * 0.3, r * 0.6, r * 0.45)}${ala(r * 0.55, -r * 0.3, r * 0.6, r * 0.45)}<ellipse rx="${f(r * 0.12)}" ry="${f(r * 0.58)}" fill="#2a1a1a"/></g>`;
    }).join("");
  }
  if (id === "efecto-hojas") {
    // El remolino: hojas dando la vuelta alrededor de la rueda, cada vez más lejos
    return Array.from({ length: 12 }, (_, i) => {
      const a = -Math.PI / 2 + i * 0.52;
      const d = RADIO + 7 + i * 0.9;
      const [x, y] = [CX + Math.cos(a) * d, CY + Math.sin(a) * d];
      const r = 2.6 + azar() * 1.2;
      const color = ["#e8662a", "#f2a531", "#c8402a", "#9bc53d", "#e0891e"][i % 5];
      const hoja = `M0 ${f(-r)}C${f(r * 0.75)} ${f(-r * 0.55)} ${f(r * 0.7)} ${f(r * 0.5)} 0 ${f(r)}C${f(-r * 0.7)} ${f(r * 0.5)} ${f(-r * 0.75)} ${f(-r * 0.55)} 0 ${f(-r)}Z`;
      return `<g transform="translate(${f(x)} ${f(y)}) rotate(${f((a * 180) / Math.PI + 180)})"><path d="${hoja}" fill="${color}" ${bordeSVG(color, 0.5)}/><path d="M0 ${f(-r * 0.7)}V${f(r * 1.35)}" stroke="${oscuro(color)}" stroke-width="0.45" stroke-linecap="round"/></g>`;
    }).join("");
  }
  if (id === "efecto-fuegos") {
    return [[16, 18, "#ff7ad9"], [104, 16, "#4db8ff"], [106, 86, "#ffe14d"], [14, 84, "#5fd068"]].map(([x, y, color]) =>
      Array.from({ length: 10 }, (_, i) => {
        const a = (i / 10) * Math.PI * 2;
        return `<circle cx="${f(x + Math.cos(a) * 5)}" cy="${f(y + Math.sin(a) * 5)}" r="0.9" fill="${color}" ${bordeSVG(color, 0.4)}/><circle cx="${f(x + Math.cos(a) * 9.5)}" cy="${f(y + Math.sin(a) * 9.5)}" r="1.3" fill="${color}" ${bordeSVG(color, 0.5)}/>`;
      }).join("")).join("");
  }
  return "";
}

// diseno: id de DISENOS_RULETA ("" la clásica); efecto: id de EFECTOS_RULETA ("" ninguno)
export function miniaturaRuleta(diseno = "", efecto = "") {
  // El arcoíris, detrás de la rueda (de ahí sale); lo demás, delante
  const detras = efecto === "efecto-arcoiris";
  return `<svg class="efecto-miniatura" viewBox="0 0 ${ANCHO} ${ALTO}" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
    ${detras ? decoradoSVG(efecto) : ""}
    ${ruedaSVG(datosDeDiseno(diseno))}
    ${detras ? "" : decoradoSVG(efecto)}
  </svg>`;
}

// La de un efecto (con la ruleta clásica)
export function miniaturaEfecto(id) {
  return miniaturaRuleta("", id);
}
