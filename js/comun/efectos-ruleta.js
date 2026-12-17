// ---------- Efectos de la ruleta (se compran en la Tienda, pestaña «Ruleta») ----------
//
// Se ven al girar la ruleta y al caer en una casilla. Todo se dibuja con código en un lienzo que se pone
// encima de la ruleta un momento (nada de imágenes). Con «menos movimiento» en el sistema, no salen.
//
// Cuál llevas puesto se guarda con las ruletas (poketeams-ruletas-v1, «efecto»): así va a tu cuenta.

import { leer, escribir } from "./almacen.js";
import { aroSVG, lucesSVG, centroMini } from "./formas-ruleta.js";

export const CLAVE_RULETAS = "poketeams-ruletas-v1";

// Por familias: con el mismo precio, lo que tiene que ver sale junto (porPrecio, fichas.js).
// precio en Pokédólares. al: cuándo se ve: «cae» (al salir el resultado) o «gira» (mientras da vueltas) y al caer
export const EFECTOS_RULETA = [
  { id: "efecto-confeti", es: "Confeti", en: "Confetti", precio: 350, al: "cae" },
  { id: "efecto-estrellas", es: "Lluvia de estrellas", en: "Star shower", precio: 400, al: "cae" },
  { id: "efecto-burbujas", es: "Burbujas", en: "Bubbles", precio: 450, al: "cae" },
  { id: "efecto-nieve", es: "Nevada", en: "Snowfall", precio: 450, al: "cae" },
  { id: "efecto-corazones", es: "Corazones", en: "Hearts", precio: 450, al: "cae" },
  { id: "efecto-palomitas", es: "Palomitas", en: "Popcorn", precio: 450, al: "cae" },
  { id: "efecto-pokeballs", es: "Lluvia de Poké Balls", en: "Poké Ball rain", precio: 550, al: "cae" },
  { id: "efecto-petalos", es: "Pétalos de cerezo", en: "Cherry petals", precio: 550, al: "cae" },
  { id: "efecto-globos", es: "Globos", en: "Balloons", precio: 550, al: "cae" },
  { id: "efecto-serpentinas", es: "Serpentinas", en: "Streamers", precio: 550, al: "cae" },
  { id: "efecto-notas", es: "Notas musicales", en: "Music notes", precio: 550, al: "cae" },
  { id: "efecto-cartas", es: "Baraja al aire", en: "Flying cards", precio: 550, al: "cae" },
  { id: "efecto-chispas", es: "Chispas", en: "Sparks", precio: 600, al: "gira" },
  { id: "efecto-onda", es: "Onda expansiva", en: "Shockwave", precio: 600, al: "cae" },
  { id: "efecto-fantasmas", es: "Fantasmas", en: "Ghosts", precio: 600, al: "cae" },
  { id: "efecto-murcielagos", es: "Murciélagos", en: "Bats", precio: 600, al: "cae" },
  // (2026-12-10: era «Luces arcoíris», que solo cambiaba las bombillas; el mismo id, para quien ya lo tenía)
  { id: "efecto-arcoiris", es: "Arcoíris", en: "Rainbow", precio: 700, al: "cae" },
  { id: "efecto-mariposas", es: "Mariposas", en: "Butterflies", precio: 700, al: "cae" },
  { id: "efecto-hojas", es: "Remolino de hojas", en: "Leaf whirl", precio: 700, al: "cae" },
  { id: "efecto-aviones", es: "Aviones de papel", en: "Paper planes", precio: 700, al: "cae" },
  { id: "efecto-monedas", es: "Lluvia de monedas", en: "Coin shower", precio: 750, al: "cae" },
  { id: "efecto-huevos", es: "Eclosión", en: "Hatching", precio: 750, al: "cae" },
  { id: "efecto-pintura", es: "Bombas de pintura", en: "Paint bombs", precio: 750, al: "cae" },
  { id: "efecto-fuegos", es: "Fuegos artificiales", en: "Fireworks", precio: 800, al: "cae" },
  { id: "efecto-meteoritos", es: "Meteoritos", en: "Meteors", precio: 800, al: "cae" },
  { id: "efecto-rayos", es: "Relámpagos", en: "Lightning", precio: 800, al: "cae" },
  { id: "efecto-shiny", es: "Destellos shiny", en: "Shiny sparkles", precio: 800, al: "cae" }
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

// ---------- Los nueve de 2026-12-16 ----------

// Una palomita: bultos desiguales (primero el borde de todos, con su canto), los pliegues y la cascarilla, abajo
const BULTOS = [[-0.42, -0.3, 0.6], [0.34, -0.52, 0.5], [0.72, 0.1, 0.38], [0.12, 0.2, 0.56], [-0.72, 0.34, 0.34], [-0.2, 0.62, 0.36]];
function palomita(ctx, r) {
  const trazar = () => {
    ctx.beginPath();
    for (const [x, y, k] of BULTOS) {
      ctx.moveTo((x + k) * r, y * r);
      ctx.arc(x * r, y * r, k * r, 0, Math.PI * 2);
    }
  };
  trazar();
  ponerCanto(ctx, r);
  ctx.lineWidth = Math.max(2.2, r * 0.3);
  ctx.strokeStyle = "#b98a3c";
  ctx.stroke();
  quitarCanto(ctx);
  trazar();
  ctx.fillStyle = "#fffaec";
  ctx.fill();
  // Un poco de mantequilla en un bulto, los pliegues y la cascarilla
  ctx.beginPath();
  ctx.arc(-r * 0.5, -r * 0.4, r * 0.3, 0, Math.PI * 2);
  ctx.fillStyle = "#ffe58f";
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(r * 0.02, -r * 0.5);
  ctx.quadraticCurveTo(r * 0.16, -r * 0.16, -r * 0.16, -r * 0.02);
  ctx.moveTo(r * 0.62, -r * 0.16);
  ctx.quadraticCurveTo(r * 0.36, -r * 0.02, r * 0.5, r * 0.28);
  ctx.moveTo(-r * 0.5, r * 0.22);
  ctx.quadraticCurveTo(-r * 0.24, r * 0.24, -r * 0.14, r * 0.46);
  ctx.lineWidth = Math.max(1, r * 0.13);
  ctx.strokeStyle = "#cfa052";
  ctx.lineCap = "round";
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(r * 0.1, r * 0.5, r * 0.24, r * 0.15, -0.4, 0, Math.PI * 2);
  ctx.fillStyle = "#c9761f";
  ctx.fill();
}

// Un grano de maíz (de alto 2r, la punta abajo)
function grano(ctx, r) {
  ctx.beginPath();
  ctx.moveTo(0, r);
  ctx.bezierCurveTo(-r * 0.5, r * 0.5, -r * 1.05, -r * 0.1, -r * 0.7, -r * 0.65);
  ctx.bezierCurveTo(-r * 0.4, -r, r * 0.4, -r, r * 0.7, -r * 0.65);
  ctx.bezierCurveTo(r * 1.05, -r * 0.1, r * 0.5, r * 0.5, 0, r);
  ctx.closePath();
}

// Palomitas: salen los granos de maíz y van reventando por el aire, cada uno con su salto
function palomitas(zona, { rueda = null } = {}) {
  const l = lienzoSobre(zona, rueda);
  const particulas = Array.from({ length: 72 }, () => ({
    ...desdeDetras(l, haciaArriba(Math.PI * 1.35), 330 + Math.random() * 400),
    giro: Math.random() * 6, vgiro: (Math.random() - 0.5) * 9, r: 9.5 + Math.random() * 4.5, tam: 14,
    revienta: 0.2 + Math.random() * 0.8, vida: 2.4 + Math.random()
  }));
  const cae = caer(760, 0.985);
  animar(l, particulas, (p, dt) => {
    const antes = p.revienta;
    p.revienta -= dt;
    if (antes > 0 && p.revienta <= 0) {
      p.vy -= 170 + Math.random() * 170;
      p.vx += (Math.random() - 0.5) * 240;
    }
    return cae(p, dt);
  }, (ctx, p) => {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.giro);
    ctx.globalAlpha = Math.min(1, p.vida);
    if (p.revienta > 0) parche(ctx, grano, p.r * 0.55, "#f2a93b", { coser: false });
    else {
      // Se abre de golpe, pasándose un poco
      const k = Math.min(1, -p.revienta / 0.18);
      const crece = 0.45 + 0.55 * k + Math.sin(k * Math.PI) * 0.35;
      ctx.scale(crece, crece);
      palomita(ctx, p.r);
    }
    ctx.restore();
  }, 4200);
}

// Los palos de la baraja (de alto ~2r)
function rombo(ctx, r) {
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.lineTo(r * 0.72, 0);
  ctx.lineTo(0, r);
  ctx.lineTo(-r * 0.72, 0);
  ctx.closePath();
}
function pica(ctx, r) {
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.bezierCurveTo(r * 0.5, -r * 0.35, r * 1.05, 0, r * 0.75, r * 0.45);
  ctx.bezierCurveTo(r * 0.55, r * 0.75, r * 0.2, r * 0.62, r * 0.1, r * 0.38);
  ctx.lineTo(r * 0.3, r);
  ctx.lineTo(-r * 0.3, r);
  ctx.lineTo(-r * 0.1, r * 0.38);
  ctx.bezierCurveTo(-r * 0.2, r * 0.62, -r * 0.55, r * 0.75, -r * 0.75, r * 0.45);
  ctx.bezierCurveTo(-r * 1.05, 0, -r * 0.5, -r * 0.35, 0, -r);
  ctx.closePath();
}
function trebol(ctx, r) {
  ctx.beginPath();
  for (const [x, y] of [[0, -0.5], [-0.46, 0.14], [0.46, 0.14]]) {
    ctx.moveTo((x + 0.42) * r, y * r);
    ctx.arc(x * r, y * r, r * 0.42, 0, Math.PI * 2);
  }
  ctx.moveTo(0, -r * 0.1);
  ctx.lineTo(r * 0.3, r);
  ctx.lineTo(-r * 0.3, r);
  ctx.closePath();
}
const naipe = (ctx, r) => {
  const [w, h, e] = [r * 0.72, r, r * 0.18];
  ctx.beginPath();
  ctx.moveTo(-w + e, -h);
  ctx.lineTo(w - e, -h);
  ctx.quadraticCurveTo(w, -h, w, -h + e);
  ctx.lineTo(w, h - e);
  ctx.quadraticCurveTo(w, h, w - e, h);
  ctx.lineTo(-w + e, h);
  ctx.quadraticCurveTo(-w, h, -w, h - e);
  ctx.lineTo(-w, -h + e);
  ctx.quadraticCurveTo(-w, -h, -w + e, -h);
  ctx.closePath();
};

// Baraja al aire: las cartas salen en abanico y caen planeando y dándose la vuelta (cara y dorso)
function cartas(zona, { rueda = null } = {}) {
  const l = lienzoSobre(zona, rueda);
  const palos = [[(ctx, r) => corazon(ctx, r), "#e0314a"], [rombo, "#e0314a"], [pica, "#2b2a33"], [trebol, "#2b2a33"]];
  const particulas = Array.from({ length: 34 }, (_, i) => ({
    ...desdeDetras(l, haciaArriba(Math.PI * 1.25), 420 + Math.random() * 430),
    giro: Math.random() * 6, vgiro: (Math.random() - 0.5) * 5, vuelta: Math.random() * 6, vvuelta: 5 + Math.random() * 5,
    vaiven: Math.random() * 6, palo: palos[i % 4], dorso: i % 2 ? "#3f6fd0" : "#c8343f",
    r: 14 + Math.random() * 4, tam: 18, vida: 2.8 + Math.random() * 0.8, sale: i * 0.012
  }));
  animar(l, particulas, (p, dt) => {
    if (p.sale > 0) { p.sale -= dt; return true; }
    p.vaiven += dt * 3.4;
    frenarHacia(p, dt, Math.sin(p.vaiven) * 90, 190, 1.9);
    p.giro += p.vgiro * dt;
    p.vgiro *= 0.985;
    p.vuelta += p.vvuelta * dt;
    p.vvuelta += (2.6 - p.vvuelta) * Math.min(1, dt);
    p.vida -= dt;
    return p.vida > 0;
  }, (ctx, p) => {
    if (p.sale > 0) return;
    const c = Math.cos(p.vuelta);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.giro);
    ctx.scale(Math.max(0.08, Math.abs(c)), 1);
    ctx.globalAlpha = Math.min(1, p.vida * 1.5);
    if (c > 0) {
      parche(ctx, naipe, p.r, "#fffdf6", { borde: "#a89f8c", coser: false });
      const [palo, color] = p.palo;
      ctx.fillStyle = color;
      palo(ctx, p.r * 0.46);
      ctx.fill();
      for (const lado of [-1, 1]) {
        ctx.save();
        ctx.translate(lado * p.r * 0.48, lado * p.r * 0.7);
        if (lado > 0) ctx.rotate(Math.PI);
        palo(ctx, p.r * 0.17);
        ctx.fill();
        ctx.restore();
      }
    } else {
      parche(ctx, naipe, p.r, p.dorso, { dentro: 0.76 });
      ctx.fillStyle = "#ffe9a8";
      rombo(ctx, p.r * 0.36);
      ctx.fill();
    }
    ctx.restore();
  }, 4600);
}

// Serpentinas: cintas rizadas que se desenrollan al salir de detrás de la rueda y caen despacio, meciéndose
function serpentinas(zona, { rueda = null } = {}) {
  const l = lienzoSobre(zona, rueda);
  const PASO = 5;
  const particulas = Array.from({ length: 15 }, (_, i) => {
    const a = -Math.PI / 2 + (i / 14 - 0.5) * Math.PI * 1.5 + (Math.random() - 0.5) * 0.14;
    const p = desdeDetras(l, a, 620 + Math.random() * 380, 0.72);
    return {
      ...p, siempreDetras: true, tira: [{ x: p.x, y: p.y, k: 0 }], k: 0, largo: 46 + Math.floor(Math.random() * 24),
      color: COLORES[i % COLORES.length], ancho: 4.5 + Math.random() * 1.8, rizo: 12 + Math.random() * 4, cae: 0,
      fase: Math.random() * 6, t: 0, vida: 2.9 + Math.random() * 0.6, sale: Math.random() * 0.18
    };
  });
  animar(l, particulas, (p, dt) => {
    if (p.sale > 0) { p.sale -= dt; return true; }
    p.t += dt;
    p.vida -= dt;
    frenarHacia(p, dt, 0, 60, 2.6);
    // La punta va dejando cinta, siempre igual de tensa, y toda ella cae poco a poco
    let ultimo = p.tira[p.tira.length - 1];
    let d = Math.hypot(p.x - ultimo.x, p.y - ultimo.y);
    while (d > PASO) {
      p.k += 1;
      ultimo = { x: ultimo.x + ((p.x - ultimo.x) / d) * PASO, y: ultimo.y + ((p.y - ultimo.y) / d) * PASO, k: p.k };
      p.tira.push(ultimo);
      d = Math.hypot(p.x - ultimo.x, p.y - ultimo.y);
    }
    if (p.tira.length > p.largo) p.tira.splice(0, p.tira.length - p.largo);
    if (p.t > 0.7) p.cae = Math.min(150, p.cae + 150 * dt);
    for (const punto of p.tira) {
      punto.y += p.cae * dt;
      punto.x += Math.sin(p.t * 3 + punto.k * 0.12 + p.fase) * p.cae * 0.22 * dt;
    }
    p.y += p.cae * dt;
    return p.vida > 0;
  }, (ctx, p) => {
    if (p.sale > 0 || p.tira.length < 4) return;
    ctx.save();
    ctx.globalAlpha = Math.min(1, p.vida * 1.4);
    const puntos = p.tira.map((punto, i) => {
      const [a, b] = [p.tira[Math.max(0, i - 1)], p.tira[Math.min(p.tira.length - 1, i + 1)]];
      const largo = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      // El rizo: cada punto da vueltas alrededor del camino, como un muelle
      const g = punto.k * 0.62 + p.fase + p.t * 2;
      const [u, v] = [(b.x - a.x) / largo, (b.y - a.y) / largo];
      const [lado, fondo] = [Math.sin(g) * p.rizo, Math.cos(g) * p.rizo];
      return [punto.x - v * lado + u * fondo, punto.y + u * lado + v * fondo];
    });
    const trazar = () => {
      ctx.beginPath();
      ctx.moveTo(...puntos[0]);
      for (let i = 1; i < puntos.length - 1; i++) {
        ctx.quadraticCurveTo(...puntos[i], (puntos[i][0] + puntos[i + 1][0]) / 2, (puntos[i][1] + puntos[i + 1][1]) / 2);
      }
      ctx.lineTo(...puntos[puntos.length - 1]);
    };
    hilo(ctx, trazar, p.color, p.ancho);
    // La costura, por el medio de la cinta
    trazar();
    ctx.setLineDash([4, 4]);
    ctx.lineCap = "butt";
    ctx.lineWidth = 1.1;
    ctx.strokeStyle = tono(p.color).claro ? "rgba(0, 0, 0, 0.3)" : "rgba(255, 255, 255, 0.78)";
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }, 4200);
}

// Un fantasmita de sábana: la cabeza redonda y el bajo de ondas (se mueven con «onda»)
const sabana = (onda) => (ctx, r) => {
  ctx.beginPath();
  ctx.moveTo(-r * 0.8, r * 0.8);
  ctx.bezierCurveTo(-r * 0.95, -r * 0.2, -r * 0.85, -r, 0, -r);
  ctx.bezierCurveTo(r * 0.85, -r, r * 0.95, -r * 0.2, r * 0.8, r * 0.8);
  for (let i = 0; i < 4; i++) {
    const [x0, x1] = [0.8 - i * 0.4, 0.4 - i * 0.4];
    const sube = i % 2 ? 0.62 : 1.25;
    ctx.quadraticCurveTo(((x0 + x1) / 2) * r, (sube + Math.sin(onda + i * 1.4) * 0.14) * r, x1 * r, (0.86 + Math.sin(onda + i) * 0.06) * r);
  }
  ctx.closePath();
};

// Fantasmas: se asoman de detrás de la rueda, suben haciendo eses y se desvanecen
function fantasmas(zona, { rueda = null } = {}) {
  const l = lienzoSobre(zona, rueda);
  const particulas = Array.from({ length: 16 }, (_, i) => {
    const r = 14 + Math.random() * 9;
    return {
      ...desdeDetras(l, (i / 16) * Math.PI * 2 + Math.random() * 0.3, 330 + Math.random() * 200, 0.6), r, tam: r,
      color: ["#f6f2ff", "#dccbff", "#c9f4e4", "#ffd9ec"][i % 4], fase: Math.random() * 6, sube: 60 + Math.random() * 60,
      onda: Math.random() * 6, susto: i % 3 === 0, t: 0, vida: 2.9 + Math.random() * 0.8, sale: ((i * 7) % 16) * 0.035
    };
  });
  animar(l, particulas, (p, dt) => {
    if (p.sale > 0) { p.sale -= dt; return true; }
    p.t += dt;
    p.onda += dt * 6;
    frenarHacia(p, dt, Math.cos(p.t * 2.6 + p.fase) * 80, -p.sube, 1.7);
    p.vida -= dt;
    return p.vida > 0;
  }, (ctx, p) => {
    if (p.sale > 0) return;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(Math.sin(p.t * 2.6 + p.fase) * 0.2);
    ctx.globalAlpha = Math.min(1, p.vida * 1.1) * 0.94;
    parche(ctx, sabana(p.onda), p.r, p.color, { borde: "#6a5a96", dentro: 0.8 });
    // La cara
    ctx.fillStyle = "#3a2f5c";
    for (const lado of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(lado * p.r * 0.3, -p.r * 0.28, p.r * 0.13, p.r * 0.2, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.beginPath();
    ctx.ellipse(0, p.r * 0.14, p.r * (p.susto ? 0.17 : 0.12), p.r * (p.susto ? 0.24 : 0.1), 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ff9dbb";
    for (const lado of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(lado * p.r * 0.52, 0, p.r * 0.13, p.r * 0.08, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }, 5200);
}

// El ala derecha de un murciélago, abierta (la otra, del revés): dos dedos y el borde en arcos
function alaMurcielago(ctx, r) {
  ctx.beginPath();
  ctx.moveTo(r * 0.1, -r * 0.15);
  ctx.quadraticCurveTo(r * 0.6, -r * 0.75, r * 1.15, -r * 0.62);
  ctx.quadraticCurveTo(r * 1.65, -r * 0.35, r * 1.75, r * 0.35);
  ctx.quadraticCurveTo(r * 1.4, -r * 0.02, r * 1.12, r * 0.42);
  ctx.quadraticCurveTo(r * 0.86, 0, r * 0.56, r * 0.5);
  ctx.quadraticCurveTo(r * 0.4, r * 0.16, r * 0.08, r * 0.36);
  ctx.closePath();
}

// Murciélagos: una bandada que sale de golpe y se va aleteando, cada uno por su lado
function murcielagos(zona, { rueda = null } = {}) {
  const l = lienzoSobre(zona, rueda);
  const particulas = Array.from({ length: 26 }, (_, i) => {
    const a = alrededor();
    const r = 12 + Math.random() * 7;
    return {
      ...desdeDetras(l, a, 0, 0.7), rumbo: a, v: 190 + Math.random() * 150, r, tam: r * 1.7, aleteo: Math.random() * 6,
      tuerce: (Math.random() - 0.5) * 2.4, color: al(["#8a63d2", "#6f5bb8", "#a77dff", "#7a4fc0"]), vida: 2 + Math.random() * 0.9, sale: i * 0.022
    };
  });
  animar(l, particulas, (p, dt) => {
    if (p.sale > 0) { p.sale -= dt; return true; }
    p.aleteo += dt * 17;
    p.rumbo += (p.tuerce + Math.sin(p.aleteo * 0.16) * 2.2) * dt;
    p.x += Math.cos(p.rumbo) * p.v * dt;
    p.y += Math.sin(p.rumbo) * p.v * dt - 55 * dt + Math.cos(p.aleteo) * 34 * dt;
    p.vida -= dt;
    return p.vida > 0;
  }, (ctx, p) => {
    if (p.sale > 0) return;
    const { r } = p;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(Math.cos(p.rumbo) * 0.35);
    ctx.globalAlpha = Math.min(1, p.vida * 1.6);
    const borde = oscuro(p.color);
    const bate = Math.sin(p.aleteo);
    for (const lado of [-1, 1]) {
      ctx.save();
      ctx.scale(lado * (0.78 + 0.22 * bate), 1);
      ctx.rotate(bate * 0.5);
      parche(ctx, alaMurcielago, r, p.color, { borde, coser: false });
      ctx.restore();
    }
    // El cuerpo, con sus orejas, y los ojos amarillos
    parche(ctx, (c) => {
      c.beginPath();
      c.moveTo(-r * 0.36, -r * 0.2);
      c.lineTo(-r * 0.34, -r * 0.78);
      c.lineTo(-r * 0.08, -r * 0.46);
      c.lineTo(r * 0.08, -r * 0.46);
      c.lineTo(r * 0.34, -r * 0.78);
      c.lineTo(r * 0.36, -r * 0.2);
      c.bezierCurveTo(r * 0.42, r * 0.35, r * 0.2, r * 0.66, 0, r * 0.7);
      c.bezierCurveTo(-r * 0.2, r * 0.66, -r * 0.42, r * 0.35, -r * 0.36, -r * 0.2);
      c.closePath();
    }, r, p.color, { borde, coser: false });
    ctx.fillStyle = "#ffe14d";
    for (const lado of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(lado * r * 0.16, -r * 0.14, Math.max(1, r * 0.1), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }, 4200);
}

// Aviones de papel: salen volando, hacen un rizo en el aire y se van, dejando su estela de puntos
function aviones(zona, { rueda = null } = {}) {
  const l = lienzoSobre(zona, rueda);
  const particulas = Array.from({ length: 13 }, (_, i) => {
    const a = -Math.PI / 2 + (i / 12 - 0.5) * Math.PI * 1.7 + (Math.random() - 0.5) * 0.2;
    return {
      ...desdeDetras(l, a, 0, 0.6), rumbo: a, v: 250 + Math.random() * 90, r: 16 + Math.random() * 6, tam: 20, estela: [], d: 0,
      color: al(["#ffffff", "#ffffff", "#ffe9a8", "#cfe6ff", "#ffd3e0"]), lado: Math.cos(a) < 0 ? -1 : 1,
      riza: 0.5 + Math.random() * 0.5, t: 0, vida: 3 + Math.random() * 0.4, sale: i * 0.05
    };
  });
  animar(l, particulas, (p, dt) => {
    if (p.sale > 0) { p.sale -= dt; return true; }
    p.t += dt;
    // El rizo: una vuelta entera en un segundo; luego, se endereza hacia arriba y afuera
    if (p.t > p.riza && p.t < p.riza + 1) p.rumbo -= p.lado * Math.PI * 2 * dt;
    else p.rumbo += Math.sin(p.t * 3 + p.r) * 0.5 * dt;
    p.x += Math.cos(p.rumbo) * p.v * dt;
    p.y += Math.sin(p.rumbo) * p.v * dt;
    p.d += p.v * dt;
    if (p.d > 9) {
      p.d = 0;
      if (!p.detras) p.estela.push({ x: p.x - Math.cos(p.rumbo) * p.r, y: p.y - Math.sin(p.rumbo) * p.r, vida: 0.9, n: p.n = (p.n || 0) + 1 });
    }
    for (const punto of p.estela) punto.vida -= dt;
    while (p.estela.length && p.estela[0].vida <= 0) p.estela.shift();
    p.vida -= dt;
    return p.vida > 0;
  }, (ctx, p) => {
    if (p.sale > 0) return;
    const { r } = p;
    const queda = Math.min(1, p.vida * 1.8);
    ctx.save();
    p.estela.forEach((punto) => {
      if (punto.n % 2) return;
      ctx.globalAlpha = queda * Math.min(1, punto.vida * 1.6);
      ctx.beginPath();
      ctx.arc(punto.x, punto.y, 1.9, 0, Math.PI * 2);
      ctx.fillStyle = "#8fb8e6";
      ctx.fill();
      ctx.lineWidth = 1;
      ctx.strokeStyle = "#4f78a6";
      ctx.stroke();
    });
    ctx.globalAlpha = queda;
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rumbo);
    // Visto de lado un poco desde arriba: el ala de atrás, la quilla y el ala de delante. Nunca boca abajo
    ctx.scale(1, Math.cos(p.rumbo) < 0 ? -1 : 1);
    const pieza = (puntos, color) => parche(ctx, (c) => {
      c.beginPath();
      puntos.forEach(([x, y]) => c.lineTo(x * r, y * r));
      c.closePath();
    }, r, color, { borde: "#6f7f94", coser: false });
    pieza([[1.25, 0.05], [-0.6, 0.02], [-0.5, 0.72]], "#b4c1d0");
    pieza([[1.25, 0.05], [-0.6, 0.02], [-0.95, 0.5]], "#dfe6ee");
    pieza([[1.25, 0.05], [-1.1, -0.95], [-0.6, 0.02]], p.color);
    ctx.restore();
  }, 4400);
}

// Una mancha de pintura: siempre la misma para cada semilla (los bultos, más o menos salidos)
const mancha = (bultos) => (ctx, r) => {
  const n = bultos.length;
  const punto = (i) => {
    const a = (i / n) * Math.PI * 2;
    return [Math.cos(a) * r * bultos[i % n], Math.sin(a) * r * bultos[i % n]];
  };
  ctx.beginPath();
  const [ax, ay] = punto(0);
  const [bx, by] = punto(n - 1);
  ctx.moveTo((ax + bx) / 2, (ay + by) / 2);
  for (let i = 0; i < n; i++) {
    const [x0, y0] = punto(i);
    const [x1, y1] = punto((i + 1) % n);
    ctx.quadraticCurveTo(x0, y0, (x0 + x1) / 2, (y0 + y1) / 2);
  }
  ctx.closePath();
};

// Bombas de pintura: salen los pegotes, se estampan alrededor de la rueda salpicando y chorrean
function pintura(zona, { rueda = null } = {}) {
  const l = lienzoSobre(zona, rueda);
  const VUELA = 0.34;
  const particulas = Array.from({ length: 20 }, (_, i) => {
    const a = (i / 20) * Math.PI * 2 + (Math.random() - 0.5) * 0.3;
    const d = l.radio * (1.22 + Math.random() * 0.42);
    const r = 15 + Math.random() * 12;
    return {
      a, r, tam: 8, detras: true, t: -Math.random() * 0.65, color: COLORES[(i * 3) % COLORES.length],
      desde: { x: l.centro.x + Math.cos(a) * l.radio * 0.6, y: l.centro.y + Math.sin(a) * l.radio * 0.6 },
      hasta: { x: l.centro.x + Math.cos(a) * d, y: l.centro.y + Math.sin(a) * d }, x: l.centro.x, y: l.centro.y,
      forma: mancha(Array.from({ length: 16 }, (_, k) => (k % 2 ? 0.78 + Math.random() * 0.12 : 1 + Math.random() ** 2 * 0.75))),
      gotas: Array.from({ length: 6 }, () => ({ a: alrededor(), d: 1.35 + Math.random() * 0.75, r: 0.1 + Math.random() * 0.13 })),
      chorros: [-0.42, 0.08, 0.5].map((x) => ({ x, largo: 0.5 + Math.random() * 1.15, w: 0.12 + Math.random() * 0.07 })), dura: 2.6 + Math.random() * 0.4
    };
  });
  animar(l, particulas, (p, dt) => {
    p.t += dt;
    const k = Math.max(0, Math.min(1, p.t / VUELA));
    p.x = p.desde.x + (p.hasta.x - p.desde.x) * k;
    p.y = p.desde.y + (p.hasta.y - p.desde.y) * k;
    return p.t < p.dura;
  }, (ctx, p) => {
    if (p.t <= 0) return;
    const { r } = p;
    ctx.save();
    ctx.translate(p.x, p.y);
    if (p.t < VUELA) {
      // El pegote, estirado hacia donde va
      ctx.rotate(p.a);
      ctx.scale(1.5, 0.85);
      parche(ctx, circulo, r * 0.45, p.color, { coser: false });
      ctx.restore();
      return;
    }
    const t = p.t - VUELA;
    const k = Math.min(1, t / 0.16);
    const crece = 0.35 + 0.65 * k + Math.sin(k * Math.PI) * 0.22;
    ctx.globalAlpha = Math.min(1, (p.dura - p.t) * 2);
    // Los chorros y la mancha, de una pieza: primero el borde de todo, y luego el relleno
    const baja = 1 - (1 - Math.min(1, Math.max(0, t - 0.15) / 1.5)) ** 2;
    const chorros = () => {
      for (const c of p.chorros) {
        const largo = (0.5 + c.largo * baja) * r;
        ctx.beginPath();
        ctx.moveTo((c.x - c.w) * r, 0);
        ctx.lineTo((c.x - c.w * 0.8) * r, largo);
        ctx.arc(c.x * r, largo, c.w * r * 1.15, Math.PI * 0.95, Math.PI * 0.05, true);
        ctx.lineTo((c.x + c.w) * r, 0);
        ctx.closePath();
        ctx.stroke();
        ctx.fill();
      }
    };
    const gotas = () => {
      for (const g of p.gotas) {
        const d = r * (0.6 + (g.d - 0.6) * k);
        ctx.beginPath();
        ctx.arc(Math.cos(g.a) * d, Math.sin(g.a) * d, g.r * r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fill();
      }
    };
    const borde = oscuro(p.color);
    ctx.lineJoin = "round";
    ctx.lineWidth = 3.2;
    ctx.strokeStyle = borde;
    ctx.fillStyle = borde;
    ponerCanto(ctx, r * 0.5);
    chorros();
    gotas();
    ctx.save();
    ctx.scale(crece, crece);
    p.forma(ctx, r);
    ctx.lineWidth = 3.6;
    ctx.stroke();
    ctx.restore();
    quitarCanto(ctx);
    ctx.lineWidth = 0.1;
    ctx.strokeStyle = p.color;
    ctx.fillStyle = p.color;
    chorros();
    gotas();
    ctx.scale(crece, crece);
    p.forma(ctx, r);
    ctx.fill();
    // El brillo de la pintura fresca
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.52, Math.PI * 1.05, Math.PI * 1.5);
    ctx.lineWidth = Math.max(1.6, r * 0.13);
    ctx.lineCap = "round";
    ctx.strokeStyle = "rgba(255, 255, 255, 0.75)";
    ctx.stroke();
    ctx.restore();
  }, 4200);
}

// Un relámpago (de largo r hacia arriba, el pie en 0 0), con sus dientes
const RELAMPAGO = [[-0.09, 0.06], [-0.015, -0.36], [-0.155, -0.4], [0.01, -0.74], [-0.065, -0.78], [0.07, -1], [0.06, -0.66], [0.13, -0.62], [0.07, -0.3], [0.15, -0.26], [0.11, 0.06]];
function relampago(ctx, r) {
  ctx.beginPath();
  for (const [x, y] of RELAMPAGO) ctx.lineTo(x * r, y * r);
  ctx.closePath();
}

// Relámpagos: salen de detrás de la rueda en tres tandas, de golpe, parpadean y saltan chispas de la punta
function rayos(zona, { rueda = null } = {}) {
  const l = lienzoSobre(zona, rueda);
  const { x, y } = l.centro;
  const particulas = [];
  for (let tanda = 0; tanda < 3; tanda++) {
    const gira = Math.random() * 2;
    for (let i = 0; i < 7; i++) {
      const a = gira + (i / 7) * Math.PI * 2 + (Math.random() - 0.5) * 0.35;
      const largo = l.radio * (0.6 + Math.random() * 0.4);
      const azul = i % 3 === 2;
      particulas.push({
        x, y, detras: true, siempreDetras: true, a, largo, lado: Math.random() < 0.5 ? -1 : 1, t: -tanda * 0.5 - Math.random() * 0.24,
        color: azul ? "#8fd6ff" : "#ffe14d", borde: azul ? "#2f7fb5" : "#b8860b", dura: 0.85
      });
      const d = l.radio * 0.94 + largo;
      for (let k = 0; k < 4; k++) {
        const b = a + (Math.random() - 0.5) * 2.4;
        const v = 130 + Math.random() * 190;
        particulas.push({ chispa: true, x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, vx: Math.cos(b) * v, vy: Math.sin(b) * v, giro: 0, vgiro: 0, r: 6 + Math.random() * 4, vida: 0.75, espera: tanda * 0.5 + 0.2 + Math.random() * 0.1 });
      }
    }
  }
  const cae = caer(420, 0.97);
  animar(l, particulas, (p, dt) => {
    if (p.chispa) {
      if (p.espera > 0) { p.espera -= dt; return true; }
      return cae(p, dt);
    }
    p.t += dt;
    return p.t < p.dura;
  }, (ctx, p) => {
    if (p.chispa ? p.espera > 0 : p.t <= 0) return;
    ctx.save();
    if (p.chispa) {
      ctx.translate(p.x, p.y);
      ctx.globalAlpha = Math.min(1, p.vida * 2.5);
      parche(ctx, destello, p.r, "#fff3a0", { borde: "#b88a10", coser: false });
      ctx.restore();
      return;
    }
    // Un parpadeo suave al llegar y, luego, se va
    ctx.globalAlpha = Math.min(1, (p.dura - p.t) * 3.2) * (0.8 + 0.2 * Math.cos(Math.max(0, p.t - 0.16) * 34));
    ctx.translate(p.x, p.y);
    ctx.rotate(p.a + Math.PI / 2);
    ctx.translate(0, -l.radio * 0.94);
    // Crece de golpe desde la rueda, pasándose un poco
    const k = Math.min(1, p.t / 0.15);
    const crece = k + Math.sin(k * Math.PI) * 0.18;
    const forma = (c) => relampago(c, p.largo * crece);
    ctx.scale(p.lado, 1);
    parche(ctx, forma, 14, p.color, { borde: p.borde, coser: false });
    ctx.restore();
  }, 3200);
}

// Una piedra (siempre la misma para cada lista de radios) y la cola de fuego (de largo r hacia la izquierda)
const piedra = (radios) => (ctx, r) => {
  ctx.beginPath();
  radios.forEach((k, i) => {
    const a = (i / radios.length) * Math.PI * 2;
    ctx.lineTo(Math.cos(a) * r * k, Math.sin(a) * r * k);
  });
  ctx.closePath();
};
const colaDeFuego = (largo, ancho, onda) => (ctx, r) => {
  const w = r * ancho;
  ctx.beginPath();
  ctx.moveTo(r * 0.5 * ancho, -w);
  ctx.quadraticCurveTo(-r * largo * 0.45, -w * (1.15 + Math.sin(onda) * 0.15), -r * largo * 0.82, -w * 0.75 + Math.sin(onda) * r * 0.12);
  ctx.quadraticCurveTo(-r * largo * 0.6, -w * 0.3, -r * largo, Math.sin(onda + 1) * r * 0.2);
  ctx.quadraticCurveTo(-r * largo * 0.6, w * 0.3, -r * largo * 0.74, w * 0.8 + Math.cos(onda) * r * 0.12);
  ctx.quadraticCurveTo(-r * largo * 0.4, w * (1.15 + Math.cos(onda) * 0.15), r * 0.5 * ancho, w);
  ctx.closePath();
};

// Meteoritos: piedras ardiendo que salen disparadas hacia arriba, caen en arco con su cola de fuego y revientan
function meteoritos(zona, { rueda = null } = {}) {
  const l = lienzoSobre(zona, rueda);
  const radios = () => Array.from({ length: 9 }, () => 0.82 + Math.random() * 0.3);
  const particulas = Array.from({ length: 15 }, (_, i) => {
    const a = -Math.PI / 2 + (i / 14 - 0.5) * Math.PI * 1.2 + (Math.random() - 0.5) * 0.2;
    const r = 10 + Math.random() * 7;
    return {
      ...desdeDetras(l, a, 400 + Math.random() * 230, 0.6), r, tam: r, forma: piedra(radios()), giro: Math.random() * 6, vgiro: 3 + Math.random() * 4,
      onda: Math.random() * 6, vida: 1.5 + Math.random() * 0.75, sale: i * 0.07
    };
  });
  const cae = caer(620, 0.995);
  animar(l, particulas, (p, dt) => {
    if (p.sale > 0) { p.sale -= dt; return true; }
    if (p.estalla !== undefined) {
      p.estalla += dt;
      return p.estalla < 0.55;
    }
    p.onda = (p.onda || 0) + dt * 22;
    if (cae(p, dt)) return true;
    if (p.trozo) return false;
    // Revienta: un fogonazo y los trozos
    p.estalla = 0;
    for (let k = 0; k < 6; k++) {
      const b = alrededor();
      const v = 120 + Math.random() * 170;
      particulas.push({ trozo: true, x: p.x, y: p.y, vx: Math.cos(b) * v, vy: Math.sin(b) * v - 90, r: p.r * (0.24 + Math.random() * 0.2), forma: piedra(radios().slice(0, 6)), giro: 0, vgiro: (Math.random() - 0.5) * 14, vida: 0.75 + Math.random() * 0.3 });
    }
    return true;
  }, (ctx, p) => {
    if (p.sale > 0) return;
    ctx.save();
    ctx.translate(p.x, p.y);
    if (p.estalla !== undefined) {
      // El fogonazo: crece desde el centro y se apaga
      const k = p.estalla / 0.55;
      const r = p.r * (0.9 + 2 * (1 - (1 - k) ** 3));
      ctx.globalAlpha = Math.min(1, (1 - k) * 1.7);
      ctx.rotate(0.3);
      for (const [color, g] of [["#e8432a", 1], ["#ff8a2b", 0.72], ["#ffd84d", 0.44]]) {
        parche(ctx, (c, t) => {
          c.beginPath();
          for (let i = 0; i < 20; i++) {
            const a = (i / 20) * Math.PI * 2;
            const d = t * (i % 2 ? 0.66 : 1);
            c.lineTo(Math.cos(a) * d, Math.sin(a) * d);
          }
          c.closePath();
        }, r * g, color, { coser: false, canto: g === 1 });
      }
      ctx.restore();
      return;
    }
    ctx.globalAlpha = p.trozo ? Math.min(1, p.vida * 3) : 1;
    if (!p.trozo) {
      ctx.save();
      ctx.rotate(Math.atan2(p.vy, p.vx));
      parche(ctx, colaDeFuego(4.4, 1.12, p.onda), p.r, "#e8432a", { coser: false });
      parche(ctx, colaDeFuego(3.2, 0.82, p.onda + 2), p.r, "#ff8a2b", { coser: false, canto: false });
      parche(ctx, colaDeFuego(2, 0.52, p.onda + 4), p.r, "#ffd84d", { coser: false, canto: false });
      ctx.restore();
    }
    ctx.rotate(p.giro);
    parche(ctx, p.forma, p.r, "#86644f", { coser: p.r >= 9, dentro: 0.74, canto: Boolean(p.trozo) });
    if (!p.trozo) {
      // Los cráteres
      ctx.fillStyle = "#5c4033";
      for (const [x, y, k] of [[-0.25, -0.2, 0.2], [0.3, 0.05, 0.14], [-0.05, 0.36, 0.12]]) {
        ctx.beginPath();
        ctx.arc(x * p.r, y * p.r, k * p.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }, 4600);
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
    "efecto-mariposas": mariposas, "efecto-hojas": hojas, "efecto-palomitas": palomitas, "efecto-cartas": cartas,
    "efecto-serpentinas": serpentinas, "efecto-fantasmas": fantasmas, "efecto-murcielagos": murcielagos, "efecto-aviones": aviones,
    "efecto-pintura": pintura, "efecto-rayos": rayos, "efecto-meteoritos": meteoritos };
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
  { id: "ruleta-pokeball", es: "Poké Ball", en: "Poké Ball", precio: 400,
    colores: ["#ee3b2e", "#fbfaf7", "#c9241c", "#e4e2ec"], aro: "#1c1a19", filo: "#f4f4f4", luces: "#ffc72e" , puntero: "#ee3b2e",
    forma: { aro: "bolas", luz: "bola", tamanoLuz: 0.8, sinLuz: [[36, 54], [126, 144], [216, 234], [306, 324]] } },
  { id: "ruleta-pastel", es: "Pastel", en: "Pastel", precio: 400,
    colores: ["#ffb3ba", "#ffdfba", "#ffffba", "#baffc9", "#bae1ff", "#d7baff"], aro: "#fffaf2", filo: "#94689c", luces: "#ff8fb4", puntero: "#ffb3ba",
    forma: { aro: "feston", luz: "corazon", radioLuz: 91.2, tamanoLuz: 0.94 } },
  { id: "ruleta-caramelo", es: "Bastón de caramelo", en: "Candy cane", precio: 450,
    colores: ["#e8304a", "#ffffff", "#6fd0a0", "#ffffff", "#ff7a8a", "#ffffff"], aro: "#ffffff", filo: "#e0283e", luces: "#3fbf90" , puntero: "#e8304a",
    forma: { aro: "caramelo", luz: "caramelo" } },
  { id: "ruleta-pizza", es: "Pizza", en: "Pizza", precio: 550,
    colores: ["#ffd25e", "#e8553a", "#fff0c0", "#6fb04a", "#ffb13a", "#c93a2a"], aro: "#dd9c46", filo: "#ffd668", luces: "#ff5a45" , puntero: "#e8553a",
    forma: { aro: "pizza", luz: "pepperoni", radioLuz: 91.6 } },
  { id: "ruleta-donut", es: "Dónut", en: "Donut", precio: 600,
    colores: ["#ff8fb8", "#fff0d6", "#8fd8ff", "#ffe27a", "#c89bff", "#ffb07a"], aro: "#d9a066", filo: "#ff8fb8", luces: "#fff3a8" , puntero: "#ff8fb8",
    forma: { aro: "donut", luz: "estrella", radioLuz: 91, tamanoLuz: 0.9 } },
  { id: "ruleta-retro", es: "Retro", en: "Retro", precio: 600,
    colores: ["#9bbc0f", "#306230", "#8bac0f", "#0f380f", "#c4d86a", "#4a7a2a"], aro: "#0f380f", filo: "#9bbc0f", luces: "#2f5a1e" , puntero: "#8bac0f",
    forma: { aro: "pixel", luz: "pixel", radioLuz: 92.6, tamanoLuz: 0.42 } },
  { id: "ruleta-noche", es: "Noche estrellada", en: "Starry night", precio: 600,
    colores: ["#1f3f8f", "#f2c53d", "#3f74c8", "#16285f", "#8fc0ea", "#e8962c"], aro: "#16285f", filo: "#f2c53d", luces: "#fff6a8" , puntero: "#f2c53d",
    forma: { aro: "nocturna", luz: "estrella", tamanoLuz: 0.72 } },
  { id: "ruleta-reloj", es: "Reloj antiguo", en: "Antique clock", precio: 600,
    colores: ["#f3e6c8", "#1f2f4d", "#c9962f", "#7a2030", "#e0cfa4", "#34507a"], aro: "#c08c30", filo: "#e8c060", luces: "#e09a24" , puntero: "#34507a",
    forma: { aro: "reloj", luz: "rombo" } },
  { id: "ruleta-fosil", es: "Yacimiento fósil", en: "Fossil dig", precio: 600,
    colores: ["#e8b46a", "#8a4f2c", "#fbeccb", "#c9773f", "#4f8f7c", "#e09a4a"], aro: "#c98a54", filo: "#f6dca8", luces: "#ffb02e" , puntero: "#ffb02e",
    forma: { aro: "fosil", luz: "ambar", radioLuz: 99.6, tamanoLuz: 0.75, sinLuz: [[27, 47]] } },
  { id: "ruleta-neon", es: "Neón", en: "Neon", precio: 700,
    colores: ["#ff3fc0", "#2a1a5e", "#1fe8ff", "#3a1a6e", "#ffe23a", "#1c2a6e"], aro: "#140b2a", filo: "#1fe8ff", luces: "#ffffff" , puntero: "#ff3fc0",
    forma: { aro: "neon", luz: "rombo", tamanoLuz: 0.62, sinLuz: [[36, 54], [126, 144], [216, 234], [306, 324]] } },
  { id: "ruleta-circo", es: "Circo", en: "Circus", precio: 750,
    colores: ["#e0313f", "#fff4dc", "#2f6fd0", "#ffd23f", "#b81c2c", "#ffe9b8"], aro: "#e0313f", filo: "#ffd23f", luces: "#fff3a0" , puntero: "#2f6fd0",
    forma: { aro: "circo", luz: "bola" } },
  { id: "ruleta-oceano", es: "Océano", en: "Ocean", precio: 800,
    colores: ["#0b4f6c", "#14a3a8", "#f4dca0", "#1f6fb8", "#3fd6c6", "#ff8a6a"], aro: "#06283d", filo: "#bff6f0", luces: "#b4f6f0", puntero: "#14a3a8",
    forma: { aro: "olas", luz: "burbuja", radioLuz: 89.6, tamanoLuz: 0.62 } },
  { id: "ruleta-hielo", es: "Hielo", en: "Ice", precio: 800,
    colores: ["#dff6ff", "#a9e4ff", "#6cc6f0", "#c4efff", "#8fd3f4", "#4fb3e0"], aro: "#2f6f8f", filo: "#e8fbff", luces: "#4aa8e0" , puntero: "#6cc6f0",
    forma: { aro: "cristal", luz: "copo", radioLuz: 91.2, tamanoLuz: 0.9 } },
  { id: "ruleta-otono", es: "Otoño", en: "Autumn", precio: 800,
    colores: ["#f2a51e", "#a82a30", "#fbe6bc", "#dc5a24", "#8a5a2e", "#93a03a"], aro: "#6a3d1c", filo: "#f2b84a", luces: "#ffc34a" , puntero: "#dc4424",
    forma: { aro: "otono", luz: "bellota", tamanoLuz: 0.95 } },
  { id: "ruleta-sakura", es: "Sakura", en: "Sakura", precio: 800,
    colores: ["#ffc4d8", "#fff0f5", "#ff9fbf", "#fde2ea", "#f78fb3", "#ffe4ec"], aro: "#5a3a30", filo: "#ffc4d8", luces: "#fff0f5" , puntero: "#f78fb3",
    forma: { aro: "sakura", luz: "flor", radioLuz: 90.4, tamanoLuz: 0.8, sinLuz: [[276, 338], [40, 70], [105, 145], [198, 220], [232, 250]] } },
  { id: "ruleta-gatito", es: "Gatito", en: "Kitten", precio: 900,
    colores: ["#f4a552", "#fff5e8", "#ff9fa6", "#ffd98a", "#c96a20", "#ffe3cc"], aro: "#f4a552", filo: "#ffe0b8", luces: "#fff5e8" , puntero: "#ff7f9c",
    forma: { aro: "gatito", luz: "huella", radioLuz: 93, tamanoLuz: 0.9, sinLuz: [[155, 179], [186, 210]] } },
  { id: "ruleta-perrito", es: "Perrito", en: "Puppy", precio: 900,
    colores: ["#e8434c", "#fff3df", "#b8713a", "#ffd36a", "#8fd0ee", "#f2d9b0"], aro: "#fff3df", filo: "#ffe8c8", luces: "#ffd36a" , puntero: "#e8434c",
    forma: { aro: "perrito", luz: "hueso", radioLuz: 92.6, tamanoLuz: 0.8, sinLuz: [[18, 72], [147, 171], [191, 215], [288, 342]] } },
  { id: "ruleta-fuego", es: "Fuego", en: "Fire", precio: 900,
    colores: ["#ff3b1f", "#ff7a00", "#ffb300", "#d41f1f", "#ff5a00", "#ffd000"], aro: "#3a0d05", filo: "#ffb300", luces: "#ffe08a" , puntero: "#ff7a00",
    forma: { aro: "llamas", luz: "llama", radioLuz: 90, tamanoLuz: 0.8 } },
  { id: "ruleta-trueno", es: "Tormenta eléctrica", en: "Thunderstorm", precio: 900,
    colores: ["#ffd60a", "#3b4256", "#ffe873", "#4fb8ff", "#ffb700", "#262a38"], aro: "#1c1e2b", filo: "#ffe14d", luces: "#fff6a8" , puntero: "#ffd60a",
    forma: { aro: "rayos", luz: "rayo" } },
  { id: "ruleta-planta", es: "Enredadera", en: "Overgrowth", precio: 900,
    colores: ["#3f9e3a", "#a8d86a", "#2f7d32", "#cfe8a0", "#5bb84a", "#8bc34a"], aro: "#4a3220", filo: "#7cc44f", luces: "#ffb3d1" , puntero: "#3f9e3a",
    forma: { aro: "enredadera", luz: "hoja" } },
  { id: "ruleta-colmena", es: "Colmena", en: "Beehive", precio: 900,
    colores: ["#f5b324", "#4a3018", "#ffd65a", "#e08a12", "#fff0b0", "#6b4520"], aro: "#5a3410", filo: "#ffd65a", luces: "#ffe9a0" , puntero: "#f5b324",
    forma: { aro: "colmena", luz: "celda" } },
  { id: "ruleta-koi", es: "Estanque de koi", en: "Koi pond", precio: 900,
    colores: ["#2f9a94", "#fff4e4", "#ff7a3a", "#1f6a78", "#ffd9b8", "#7cc4a8"], aro: "#1f7a86", filo: "#bfeee6", luces: "#ffb3cc" , puntero: "#ff7a3a",
    forma: { aro: "koi", luz: "loto", radioLuz: 97, tamanoLuz: 0.85 } },
  { id: "ruleta-dragon", es: "Dragón", en: "Dragon", precio: 900,
    colores: ["#1f8f70", "#ffc23a", "#0f5a48", "#e8604a", "#5fd0a4", "#fff0c4"], aro: "#0c4a3c", filo: "#ffc23a", luces: "#ffe08a" , puntero: "#ff8a3a",
    forma: { aro: "dragon", luz: "llama" } },
  { id: "ruleta-galaxia", es: "Galaxia", en: "Galaxy", precio: 900,
    colores: ["#2a1b5e", "#5b2a86", "#1b3a6b", "#8a3fa8", "#13204a", "#3f5fb8"], aro: "#0a0a1f", filo: "#c9a8ff", luces: "#ffffff" , puntero: "#8a3fa8",
    forma: { aro: "galaxia", luz: "bola" } },
  { id: "ruleta-timon", es: "Timón pirata", en: "Pirate helm", precio: 900,
    colores: ["#1f5a7a", "#f2ddb0", "#c8402e", "#2f9aa0", "#8a4f2a", "#ffd27a"], aro: "#9c5a2a", filo: "#ffe9a8", luces: "#ffe08a" , puntero: "#b4508f",
    forma: { aro: "timon", luz: "bola", radioLuz: 92, tamanoLuz: 0.7, sinLuz: [[35, 55], [86, 106], [154, 174], [186, 214], [238, 268], [290, 312]] } },
  { id: "ruleta-tren", es: "Trenecito", en: "Little train", precio: 900,
    colores: ["#d8303c", "#ffe6b8", "#2f8fd0", "#f2b02c", "#4fa83a", "#fff4dc"], aro: "#8a5228", filo: "#f2c25a", luces: "#ffe680" , puntero: "#d8303c",
    forma: { aro: "tren", luz: "farol" } },
  { id: "ruleta-espectral", es: "Espectral", en: "Spectral", precio: 900,
    colores: ["#8a4fe0", "#5fff9a", "#c08aff", "#2a1a40", "#4a2a78", "#1a0d2e"], aro: "#1a0d2e", filo: "#5fff9a", luces: "#d8fff0" , puntero: "#8a4fe0",
    forma: { aro: "espectral", luz: "fantasma" } },
  { id: "ruleta-halloween", es: "Halloween", en: "Halloween", precio: 900,
    colores: ["#ff8a1e", "#3a2252", "#7fb83a", "#1f1630", "#ffb84a", "#6a3fa0"], aro: "#2f1c48", filo: "#ff8a1e", luces: "#ffd23f" , puntero: "#ff8a1e",
    forma: { aro: "halloween", luz: "maiz" } },
  { id: "ruleta-navidad", es: "Navidad", en: "Christmas", precio: 900,
    colores: ["#d8283a", "#fbf4ea", "#1f7a42", "#f2c230", "#a8182a", "#8fd09a"], aro: "#17552e", filo: "#ffd65a", luces: "#ffe680" , puntero: "#d8283a",
    forma: { aro: "navidad", luz: "estrella" } }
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
  // (sin las capas de hilo: en pequeño no se ven, y en la Tienda hay muchas a la vez)
  const aro = diseno ? aroSVG(diseno, { quieto: true }).replace(/<(?:path|circle|ellipse|polygon|rect)[^>]*fill="url\(#hilo-aro-\d+\)"[^>]*\/>/g, "") : `<circle r="99" fill="${CLASICA.aro}" stroke="${CLASICA.filo}" stroke-width="2.4"/>`;
  // El centro: el logo de la web, con los colores del diseño (como el botón de girar de verdad)
  const centro = centroMini(diseno);
  // La flecha, de tela como la de verdad: su borde más oscuro y la costura
  const flecha = (diseno && diseno.puntero) || "#d65745";
  const medio = `<circle r="28" fill="${centro.relleno}" stroke="${centro.borde}" stroke-width="3.5"/>
       <circle r="24" fill="none" stroke="${centro.hilo}" stroke-width="1" stroke-dasharray="2.4 2.1" stroke-linecap="round"/>
       ${centro.svg('x="-17.4" y="-17.5" width="34.8" height="35"')}`;
  return `
    <g transform="translate(${CX} ${CY}) scale(${ESCALA})">
      ${aro}
      ${lucesSVG(diseno, { cuantas: 16, tamano: 4.2, color: luz, clase: "mini-luz" })}
      ${casillas}
      <circle r="${CASILLAS_REAL}" fill="none" stroke="rgba(0,0,0,0.4)" stroke-width="1.6"/>
      ${medio}
      <g transform="translate(-10 -108) scale(0.5)" stroke-linejoin="round">
        <path d="M20 50 L6.5 21 A15 15 0 1 1 33.5 21 Z" fill="${flecha}" stroke="${oscuro(flecha)}" stroke-width="3"/>
        <path d="M20 40L10.3 19.2A10.8 10.8 0 1 1 29.7 19.2Z" fill="none" stroke="rgba(255,255,255,0.75)" stroke-width="1.8" stroke-dasharray="3 2.4" stroke-linecap="round"/>
      </g>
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
  // ----- Los nueve de 2026-12-16 -----
  if (id === "efecto-palomitas") {
    return Array.from({ length: 12 }, (_, i) => {
      const [x, y] = fuera();
      if (i % 4 === 3) return `<path transform="translate(${f(x)} ${f(y)}) rotate(${f(azar() * 360)})" d="M0 2C-1 1 -2.1 -.2 -1.4 -1.3C-.8 -2 .8 -2 1.4 -1.3C2.1 -.2 1 1 0 2Z" fill="#f2a93b" ${bordeSVG("#f2a93b", 0.5)}/>`;
      const r = 3.1 + azar() * 1.4;
      const bultos = (extra) => BULTOS.map(([bx, by, k]) => `<circle cx="${f(bx * r)}" cy="${f(by * r)}" r="${f(k * r + extra)}"/>`).join("");
      return `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(azar() * 360)})"><g fill="#b98a3c">${bultos(0.6)}</g><g fill="#fffaec">${bultos(0)}</g><circle cx="${f(-r * 0.5)}" cy="${f(-r * 0.4)}" r="${f(r * 0.28)}" fill="#ffe58f"/><path d="M0 ${f(-r * 0.5)}Q${f(r * 0.16)} ${f(-r * 0.16)} ${f(-r * 0.16)} 0M${f(r * 0.62)} ${f(-r * 0.16)}Q${f(r * 0.36)} 0 ${f(r * 0.5)} ${f(r * 0.28)}" fill="none" stroke="#cfa052" stroke-width="0.5" stroke-linecap="round"/><ellipse cx="${f(r * 0.1)}" cy="${f(r * 0.5)}" rx="${f(r * 0.26)}" ry="${f(r * 0.16)}" fill="#c9761f"/></g>`;
    }).join("");
  }
  if (id === "efecto-cartas") {
    return [[17, 26, -24, 0], [34, 10, -8, 1], [88, 11, 14, 2], [104, 30, 28, 3], [12, 60, 12, 1], [108, 62, -16, 0], [22, 88, 30, 2], [98, 88, -28, 4]].map(([x, y, giro, cual]) => {
      const dorso = cual === 4 || cual === 1;
      const color = dorso ? (cual === 1 ? "#3f6fd0" : "#c8343f") : "#fffdf6";
      const palo = cual === 2 ? `<path d="M0 -2.6L1.9 0L0 2.6L-1.9 0Z" fill="#e0314a"/>`
        : cual === 3 ? `<path d="M0 -2.6C1.2 -1 2.6 -.1 1.9 1.1C1.4 1.9 .6 1.6 .3 1L.8 2.5H-.8L-.3 1C-.6 1.6 -1.4 1.9 -1.9 1.1C-2.6 -.1 -1.2 -1 0 -2.6Z" fill="#2b2a33"/>`
          : `<path d="M0 2.4C-3.8 -.2 -1.8 -3 0 -1.1C1.8 -3 3.8 -.2 0 2.4Z" fill="#e0314a"/>`;
      return `<g transform="translate(${x} ${y}) rotate(${giro})"><rect x="-4" y="-5.6" width="8" height="11.2" rx="1.1" fill="${color}" stroke="${dorso ? oscuro(color) : "#a89f8c"}" stroke-width="0.7"/>${dorso ? `<rect x="-2.9" y="-4.5" width="5.8" height="9" rx="0.6" ${COSTURA_SVG}/><path d="M0 -2L1.4 0L0 2L-1.4 0Z" fill="#ffe9a8"/>` : palo}</g>`;
    }).join("");
  }
  if (id === "efecto-serpentinas") {
    // Las cintas, saliendo de detrás de la rueda, rizadas
    return [-76, -48, -18, 14, 44, 74, 112, -114].map((g, i) => {
      const a = ((g - 90) * Math.PI) / 180;
      const color = COLORES[i % COLORES.length];
      const puntos = Array.from({ length: 34 }, (_, k) => {
        const d = RADIO + 9 + k * (Math.abs(g) > 100 ? 0.5 : 0.62) + Math.cos(k * 0.62 + i) * 2.6;
        const onda = Math.sin(k * 0.62 + i) * 2.6;
        return `${f(CX + Math.cos(a) * d - Math.sin(a) * onda)},${f(CY + Math.sin(a) * d + Math.cos(a) * onda)}`;
      }).join(" ");
      return `<polyline points="${puntos}" fill="none" stroke="${oscuro(color)}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/><polyline points="${puntos}" fill="none" stroke="${color}" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>`;
    }).join("");
  }
  if (id === "efecto-fantasmas") {
    return [[17, 24, 7, -10, "#f6f2ff"], [103, 22, 7.6, 10, "#dccbff"], [13, 72, 6, 8, "#c9f4e4"], [107, 74, 6.6, -8, "#ffd9ec"], [60, 7, 5, 0, "#f6f2ff"]].map(([x, y, r, giro, color]) =>
      `<g transform="translate(${x} ${y}) rotate(${giro}) scale(${f(r / 10)})"><path d="M-8 8C-9.5 -2 -8.5 -10 0 -10C8.5 -10 9.5 -2 8 8Q6 13 4 8.6Q2 6 0 8.6Q-2 13 -4 8.6Q-6 6 -8 8Z" fill="${color}" stroke="#6a5a96" stroke-width="1.3" stroke-linejoin="round"/>
        <g fill="#3a2f5c"><ellipse cx="-3" cy="-2.8" rx="1.4" ry="2.1"/><ellipse cx="3" cy="-2.8" rx="1.4" ry="2.1"/><ellipse cy="1.8" rx="1.4" ry="1.5"/></g><g fill="#ff9dbb"><ellipse cx="-5.4" cy="0.4" rx="1.3" ry="0.9"/><ellipse cx="5.4" cy="0.4" rx="1.3" ry="0.9"/></g></g>`).join("");
  }
  if (id === "efecto-murcielagos") {
    return [[17, 20, 5.4, -12], [101, 17, 5.8, 14], [40, 8, 3.6, 6], [11, 54, 4, 10], [109, 52, 4.2, -10], [20, 86, 5, 8], [100, 87, 5.2, -12]].map(([x, y, r, giro], i) => {
      const color = ["#8a63d2", "#a77dff", "#6f5bb8"][i % 3];
      const ala = "M1 -1.5Q6 -7.5 11.5 -6.2Q16.5 -3.5 17.5 3.5Q14 -.2 11.2 4.2Q8.6 0 5.6 5Q4 1.6 .8 3.6Z";
      return `<g transform="translate(${x} ${y}) rotate(${giro}) scale(${f(r / 10)})" fill="${color}" stroke="${oscuro(color)}" stroke-width="1.4" stroke-linejoin="round"><path d="${ala}"/><path d="${ala}" transform="scale(-1 1)"/><path d="M-3.6 -2L-3.4 -7.8L-.8 -4.6H.8L3.4 -7.8L3.6 -2C4.2 3.5 2 6.6 0 7C-2 6.6 -4.2 3.5 -3.6 -2Z"/><g fill="#ffe14d" stroke="none"><circle cx="-1.6" cy="-1.4" r="1.1"/><circle cx="1.6" cy="-1.4" r="1.1"/></g></g>`;
    }).join("");
  }
  if (id === "efecto-aviones") {
    const avion = (x, y, r, giro, color, lado) => `<g transform="translate(${x} ${y}) rotate(${giro}) scale(${f(r / 10)} ${f((lado * r) / 10)})" stroke="#6f7f94" stroke-width="1.2" stroke-linejoin="round"><path d="M12.5 .5L-6 .2L-5 7.2Z" fill="#b4c1d0"/><path d="M12.5 .5L-6 .2L-9.5 5Z" fill="#dfe6ee"/><path d="M12.5 .5L-11 -9.5L-6 .2Z" fill="${color}"/></g>`;
    const estela = (d) => `<path d="${d}" fill="none" stroke="#4f78a6" stroke-width="1.5" stroke-linecap="round" stroke-dasharray="0 3"/><path d="${d}" fill="none" stroke="#a9cbf0" stroke-width="0.9" stroke-linecap="round" stroke-dasharray="0 3"/>`;
    return estela("M27 29C18 22 10 30 14 36C19 43 28 32 22 22") + avion(19, 14, 6.4, -112, "#ffffff", -1)
      + estela("M92 27C98 17 108 22 105 29C101 37 92 25 99 14") + avion(103, 9, 6, -52, "#ffe9a8", 1)
      + estela("M27 76C20 80 18 82 16 86") + avion(12, 92, 5.2, 126, "#ffd3e0", -1)
      + estela("M93 78C99 80 102 82 105 85") + avion(110, 90, 5.4, 42, "#cfe6ff", 1);
  }
  if (id === "efecto-pintura") {
    return [[18, 22, 7.4, 0], [44, 8, 4.4, 4], [102, 20, 8, 1], [109, 56, 5, 2], [11, 60, 5.4, 3], [24, 86, 6.6, 5], [98, 84, 7.2, 6]].map(([x, y, r, c]) => {
      const color = COLORES[c];
      const bultos = Array.from({ length: 14 }, (_, k) => (k % 2 ? 0.8 : 1 + azar() ** 2 * 0.7));
      const punto = (i) => {
        const a = (i / 14) * Math.PI * 2;
        return [Math.cos(a) * r * bultos[i % 14], Math.sin(a) * r * bultos[i % 14]];
      };
      const medio = (i) => punto(i).map((v, j) => (v + punto(i + 1)[j]) / 2);
      const d = `M${medio(13).map(f).join(" ")}${bultos.map((_, i) => `Q${punto(i).map(f).join(" ")} ${medio(i).map(f).join(" ")}`).join("")}Z`;
      const gotas = [0.7, 2.4, 4.1, 5.5].map((a) => `<circle cx="${f(Math.cos(a) * r * 1.45)}" cy="${f(Math.sin(a) * r * 1.3)}" r="${f(r * (0.1 + azar() * 0.1))}"/>`).join("");
      const chorros = `<path d="M${f(-r * 0.35)} 0V${f(r * 1.2)}M${f(r * 0.3)} 0V${f(r * 1.5)}" stroke-linecap="round"`;
      return `<g transform="translate(${x} ${y})"><g fill="${oscuro(color)}" stroke="${oscuro(color)}" stroke-width="1.3" stroke-linejoin="round">${chorros} stroke-width="${f(r * 0.3 + 1.2)}"/><path d="${d}"/>${gotas}</g><g fill="${color}">${chorros} stroke="${color}" stroke-width="${f(r * 0.3)}"/><path d="${d}"/>${gotas}</g><path d="M${f(-r * 0.5)} ${f(-r * 0.08)}A${f(r * 0.52)} ${f(r * 0.52)} 0 0 1 ${f(-r * 0.05)} ${f(-r * 0.5)}" fill="none" stroke="#ffffff" stroke-width="${f(r * 0.14)}" stroke-linecap="round" opacity="0.75"/></g>`;
    }).join("");
  }
  if (id === "efecto-rayos") {
    return [-128, -82, -46, -14, 22, 52, 86, 130].map((g, i) => {
      const color = i % 3 === 2 ? "#8fd6ff" : "#ffe14d";
      const borde = i % 3 === 2 ? "#2f7fb5" : "#b8860b";
      const largo = [17, 21, 20, 15, 16, 21, 21, 17][i];
      const base = `M-1.7 0L-.3 ${f(-largo * 0.36)}L-3 ${f(-largo * 0.4)}L.2 ${f(-largo * 0.74)}L-1.3 ${f(-largo * 0.78)}L1.4 ${-largo}L1.2 ${f(-largo * 0.66)}L2.6 ${f(-largo * 0.62)}L1.4 ${f(-largo * 0.3)}L3 ${f(-largo * 0.26)}L2 0Z`;
      return `<path transform="translate(${CX} ${CY}) rotate(${g}) translate(0 ${-(RADIO + 7)})" d="${base}" fill="${color}" stroke="${borde}" stroke-width="0.8" stroke-linejoin="round"/>`;
    }).join("");
  }
  if (id === "efecto-meteoritos") {
    return [[17, 26, 4.4, -125], [103, 22, 5, -50], [60, 5.5, 3.2, -8], [13, 82, 4.2, 118], [107, 84, 4.6, 62]].map(([x, y, r, giro]) => {
      const cola = (largo, ancho, color) => `<path d="M${f(r * 0.4)} ${f(-r * ancho)}Q${f(-r * largo * 0.45)} ${f(-r * ancho * 1.2)} ${f(-r * largo * 0.82)} ${f(-r * ancho * 0.7)}Q${f(-r * largo * 0.6)} ${f(-r * ancho * 0.3)} ${f(-r * largo)} 0Q${f(-r * largo * 0.6)} ${f(r * ancho * 0.3)} ${f(-r * largo * 0.74)} ${f(r * ancho * 0.8)}Q${f(-r * largo * 0.4)} ${f(r * ancho * 1.2)} ${f(r * 0.4)} ${f(r * ancho)}Z" fill="${color}" ${bordeSVG(color, 0.6)}/>`;
      const borde = [1, 0.86, 1.06, 0.9, 1.02, 0.84, 1.05, 0.92, 0.98].map((k, i) => `${f(Math.cos((i / 9) * Math.PI * 2) * r * k)},${f(Math.sin((i / 9) * Math.PI * 2) * r * k)}`).join(" ");
      return `<g transform="translate(${x} ${y}) rotate(${giro})">${cola(3.6, 1.1, "#e8432a")}${cola(2.6, 0.8, "#ff8a2b")}${cola(1.7, 0.5, "#ffd84d")}<polygon points="${borde}" fill="#86644f" ${bordeSVG("#86644f", 0.8)}/><g fill="#5c4033"><circle cx="${f(-r * 0.25)}" cy="${f(-r * 0.2)}" r="${f(r * 0.2)}"/><circle cx="${f(r * 0.32)}" cy="${f(r * 0.1)}" r="${f(r * 0.14)}"/></g></g>`;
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
