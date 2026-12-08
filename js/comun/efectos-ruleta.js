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
  { id: "efecto-arcoiris", es: "Luces arcoíris", en: "Rainbow lights", precio: 500, al: "gira" },
  { id: "efecto-fuegos", es: "Fuegos artificiales", en: "Fireworks", precio: 600, al: "cae" }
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

// Un lienzo encima de «zona» (la ruleta) que se quita solo cuando ya no queda nada que pintar
function lienzoSobre(zona) {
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
  return { canvas, ctx, ancho: caja.width + margen * 2, alto: caja.height + margen * 2, centro: { x: margen + caja.width / 2, y: margen + caja.height / 2 }, radio: Math.min(caja.width, caja.height) / 2 };
}

// Anima partículas hasta que se acaban o pasa «dura»; mover(p, dt) -> false si ya no está
function animar(lienzo, particulas, mover, pintar, dura = 4000, seguir = () => false) {
  const empezo = performance.now();
  let antes = empezo;
  const paso = (ahora) => {
    const dt = Math.min(0.05, (ahora - antes) / 1000);
    antes = ahora;
    lienzo.ctx.clearRect(0, 0, lienzo.ancho, lienzo.alto);
    for (let i = particulas.length - 1; i >= 0; i--) {
      if (mover(particulas[i], dt) === false) particulas.splice(i, 1);
      else pintar(lienzo.ctx, particulas[i]);
    }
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

// ---------- Cada efecto ----------

function confeti(zona) {
  const l = lienzoSobre(zona);
  const particulas = Array.from({ length: 150 }, () => ({
    x: l.centro.x + (Math.random() - 0.5) * 40,
    y: l.centro.y - l.radio * 0.2,
    vx: (Math.random() - 0.5) * 900,
    vy: -300 - Math.random() * 600,
    giro: Math.random() * 6,
    vgiro: (Math.random() - 0.5) * 14,
    w: 6 + Math.random() * 6,
    h: 3 + Math.random() * 4,
    color: al(COLORES),
    vida: 2.5 + Math.random() * 1.2
  }));
  animar(l, particulas, caer(900, 0.985), (ctx, p) => {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.giro);
    ctx.globalAlpha = Math.min(1, p.vida);
    ctx.fillStyle = p.color;
    ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h * Math.abs(Math.cos(p.giro * 1.7)));
    ctx.restore();
  });
}

function estrella(ctx, r) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const radio = i % 2 ? r * 0.45 : r;
    const a = (Math.PI / 5) * i - Math.PI / 2;
    ctx.lineTo(Math.cos(a) * radio, Math.sin(a) * radio);
  }
  ctx.closePath();
}

function estrellas(zona) {
  const l = lienzoSobre(zona);
  const particulas = Array.from({ length: 60 }, () => {
    const a = Math.random() * Math.PI * 2;
    const v = 150 + Math.random() * 380;
    return { x: l.centro.x, y: l.centro.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120, giro: 0, vgiro: (Math.random() - 0.5) * 6, r: 5 + Math.random() * 7, color: al(["#ffe14d", "#fff3a6", "#ffd23f"]), vida: 1.6 + Math.random() };
  });
  animar(l, particulas, caer(260, 0.97), (ctx, p) => {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.giro);
    ctx.globalAlpha = Math.min(1, p.vida);
    ctx.shadowColor = p.color;
    ctx.shadowBlur = 10;
    ctx.fillStyle = p.color;
    estrella(ctx, p.r);
    ctx.fill();
    ctx.restore();
  });
}

function pokeball(ctx, r) {
  ctx.lineWidth = Math.max(1.5, r * 0.16);
  ctx.strokeStyle = "#1c1a19";
  ctx.beginPath();
  ctx.arc(0, 0, r, Math.PI, 0);
  ctx.fillStyle = "#e3350d";
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI);
  ctx.fillStyle = "#f4f4f4";
  ctx.fill();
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

function pokeballs(zona) {
  const l = lienzoSobre(zona);
  const particulas = Array.from({ length: 26 }, (_, i) => ({
    x: Math.random() * l.ancho,
    y: -30 - Math.random() * l.alto * 0.6 - i * 6,
    vx: (Math.random() - 0.5) * 60,
    vy: 120 + Math.random() * 120,
    giro: Math.random() * 6,
    vgiro: (Math.random() - 0.5) * 5,
    r: 9 + Math.random() * 9,
    vida: 4
  }));
  const suelo = l.alto - 20;
  animar(l, particulas, (p, dt) => {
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
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.giro);
    ctx.globalAlpha = Math.min(1, p.vida * 1.5);
    pokeball(ctx, p.r);
    ctx.restore();
  }, 4200);
}

function fuegos(zona) {
  const l = lienzoSobre(zona);
  const particulas = [];
  const estallar = (x, y) => {
    const color = al(COLORES);
    for (let i = 0; i < 70; i++) {
      const a = (Math.PI * 2 * i) / 70;
      const v = 140 + Math.random() * 160;
      particulas.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, giro: 0, vgiro: 0, color, vida: 1.1 + Math.random() * 0.5, r: 2.2 });
    }
  };
  const sitios = [[-0.55, -0.6], [0.6, -0.45], [0, -0.85], [-0.2, 0.55], [0.5, 0.5]];
  sitios.forEach(([dx, dy], i) => setTimeout(() => estallar(l.centro.x + dx * l.radio * 1.3, l.centro.y + dy * l.radio * 1.2), i * 260));
  let quedan = sitios.length;
  sitios.forEach((_, i) => setTimeout(() => quedan--, i * 260 + 10));
  animar(l, particulas, caer(120, 0.96), (ctx, p) => {
    ctx.globalAlpha = Math.max(0, Math.min(1, p.vida));
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }, 4500, () => quedan > 0);
}

// Burbujas que suben desde abajo, se mecen y explotan (un aro que se abre) al acabar su vida
function burbuja(ctx, r) {
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(170, 225, 255, 0.18)";
  ctx.fill();
  ctx.strokeStyle = "rgba(220, 245, 255, 0.85)";
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(-r * 0.35, -r * 0.35, r * 0.28, Math.PI, Math.PI * 1.5);
  ctx.strokeStyle = "rgba(255, 255, 255, 0.95)";
  ctx.lineWidth = Math.max(1.2, r * 0.14);
  ctx.lineCap = "round";
  ctx.stroke();
}

function burbujas(zona) {
  const l = lienzoSobre(zona);
  const particulas = Array.from({ length: 45 }, () => ({
    x: l.centro.x + (Math.random() - 0.5) * l.radio * 2.4,
    y: l.centro.y + l.radio + 40 + Math.random() * 120,
    vx: 0,
    vy: -90 - Math.random() * 110,
    giro: Math.random() * 6,
    vgiro: 2 + Math.random() * 2,
    r: 5 + Math.random() * 11,
    vida: 1.6 + Math.random() * 1.8,
    explota: 0
  }));
  animar(l, particulas, (p, dt) => {
    if (p.vida > 0) {
      p.giro += p.vgiro * dt;
      p.x += Math.sin(p.giro) * 30 * dt;
      p.y += p.vy * dt;
      p.vida -= dt;
      return true;
    }
    p.explota += dt * 5;
    return p.explota < 1;
  }, (ctx, p) => {
    ctx.save();
    ctx.translate(p.x, p.y);
    if (p.explota > 0) {
      // Al explotar: unas gotitas que salen hacia fuera
      ctx.globalAlpha = 1 - p.explota;
      ctx.fillStyle = "rgba(220, 245, 255, 0.95)";
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * p.r * (1 + p.explota), Math.sin(a) * p.r * (1 + p.explota), 1.4, 0, Math.PI * 2);
        ctx.fill();
      }
    } else burbuja(ctx, p.r);
    ctx.restore();
  }, 4500);
}

// Monedas doradas que saltan del centro y caen girando (se ven de canto al dar la vuelta)
function moneda(ctx, r, giro) {
  const ancho = Math.max(0.12, Math.abs(Math.cos(giro)));
  ctx.scale(ancho, 1);
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fillStyle = "#c9961a";
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.8, 0, Math.PI * 2);
  ctx.fillStyle = "#ffd23f";
  ctx.fill();
  ctx.strokeStyle = "#fff3a6";
  ctx.lineWidth = r * 0.14;
  ctx.beginPath();
  ctx.moveTo(-r * 0.25, -r * 0.4);
  ctx.lineTo(-r * 0.25, r * 0.4);
  ctx.moveTo(r * 0.25, -r * 0.4);
  ctx.lineTo(r * 0.25, r * 0.4);
  ctx.stroke();
}

function monedas(zona) {
  const l = lienzoSobre(zona);
  const particulas = Array.from({ length: 40 }, (_, i) => {
    const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.2;
    const v = 380 + Math.random() * 420;
    return { x: l.centro.x, y: l.centro.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, giro: Math.random() * 6, vgiro: 6 + Math.random() * 8, r: 7 + Math.random() * 4, vida: 2.4 + Math.random(), sale: i * 0.02 };
  });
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
    ctx.shadowColor = "#ffe14d";
    ctx.shadowBlur = 6;
    moneda(ctx, p.r, p.giro);
    ctx.restore();
  }, 4200);
}

// Chispas que saltan del borde de arriba (donde está la flecha) mientras gira, y un chisporroteo al caer
function chispas(zona, { mientras = null } = {}) {
  const l = lienzoSobre(zona);
  const particulas = [];
  const soltar = (cuantas, fuerza = 1) => {
    for (let i = 0; i < cuantas; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 1.4;
      const v = (180 + Math.random() * 260) * fuerza;
      particulas.push({
        x: l.centro.x + Math.cos(a) * l.radio * 0.95,
        y: l.centro.y + Math.sin(a) * l.radio * 0.95,
        vx: Math.cos(a) * v + (Math.random() - 0.5) * 120,
        vy: Math.sin(a) * v,
        giro: 0, vgiro: 0,
        color: al(["#ffe14d", "#ffb84d", "#fff6c2"]),
        vida: 0.5 + Math.random() * 0.5
      });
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
    ctx.strokeStyle = p.color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x - p.vx * 0.03, p.y - p.vy * 0.03);
    ctx.stroke();
  }, mientras ? 9000 : 2500, seguir);
}

// ---------- Lanzarlo ----------

// momento: «gira» (al empezar a girar; mientras() dice si sigue girando) o «cae». marco: el aro (para las luces)
export function lanzarEfecto(id, momento, { zona, marco = null, mientras = null } = {}) {
  if (!id || !zona || sinMovimiento()) return;
  if (id === "efecto-arcoiris") {
    if (!marco) return;
    if (momento === "gira") marco.classList.add("con-arcoiris");
    else {
      marco.classList.add("con-arcoiris", "arcoiris-final");
      setTimeout(() => marco.classList.remove("con-arcoiris", "arcoiris-final"), 1800);
    }
    return;
  }
  if (id === "efecto-chispas") {
    chispas(zona, momento === "gira" ? { mientras } : {});
    return;
  }
  if (momento !== "cae") return;
  if (id === "efecto-confeti") confeti(zona);
  else if (id === "efecto-estrellas") estrellas(zona);
  else if (id === "efecto-pokeballs") pokeballs(zona);
  else if (id === "efecto-fuegos") fuegos(zona);
  else if (id === "efecto-burbujas") burbujas(zona);
  else if (id === "efecto-monedas") monedas(zona);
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
    colores: ["#ffd60a", "#2b2d5c", "#ffea70", "#3a3f8f", "#ffc300", "#1f2147"], aro: "#15163a", filo: "#ffe14d", luces: "#fff6a8" , puntero: "#ffd60a",
    forma: { aro: "rayos", luz: "rayo" } },
  { id: "ruleta-planta", es: "Enredadera", en: "Overgrowth", precio: 650,
    colores: ["#3f9e3a", "#a8d86a", "#2f7d32", "#cfe8a0", "#5bb84a", "#8bc34a"], aro: "#4a3220", filo: "#7cc44f", luces: "#ffb3d1" , puntero: "#3f9e3a",
    forma: { aro: "enredadera", luz: "hoja" } }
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

function ruedaSVG(diseno, lucesArcoiris) {
  const d = diseno || CLASICA;
  const cuantas = d.colores.length >= 6 ? d.colores.length : 8;
  const casillas = Array.from({ length: cuantas }, (_, i) => {
    const a0 = (i / cuantas) * 360;
    const a1 = ((i + 1) / cuantas) * 360;
    return `<path d="M0 0L${pt(a0, CASILLAS_REAL)}A${CASILLAS_REAL} ${CASILLAS_REAL} 0 0 1 ${pt(a1, CASILLAS_REAL)}Z" fill="${d.colores[i % d.colores.length]}" stroke="rgba(255,255,255,0.45)" stroke-width="0.8"/>`;
  }).join("");
  const luz = (i) => (lucesArcoiris ? ARCOIRIS[i % ARCOIRIS.length] : d.luces || (i % 2 ? "#ffd98a" : "#fff3c4"));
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

function estrellaSVG(x, y, r, color) {
  const puntas = Array.from({ length: 10 }, (_, i) => {
    const radio = i % 2 ? r * 0.45 : r;
    const a = (Math.PI / 5) * i - Math.PI / 2;
    return `${f(x + Math.cos(a) * radio)},${f(y + Math.sin(a) * radio)}`;
  }).join(" ");
  return `<polygon points="${puntas}" fill="${color}"/>`;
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
      return `<rect x="${f(x)}" y="${f(y)}" width="${f(3 + azar() * 3)}" height="${f(1.6 + azar() * 1.6)}" fill="${COLORES[Math.floor(azar() * COLORES.length)]}" transform="rotate(${f(azar() * 180)} ${f(x)} ${f(y)})"/>`;
    }).join("");
  }
  if (id === "efecto-estrellas") {
    return Array.from({ length: 12 }, () => {
      const [x, y] = fuera();
      return estrellaSVG(x, y, 2.5 + azar() * 3, azar() > 0.5 ? "#ffe14d" : "#fff3a6");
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
      return `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="rgba(170,225,255,0.25)" stroke="#d6f2ff" stroke-width="0.8"/>
        <path d="M${f(x - r * 0.6)} ${f(y - r * 0.1)}A${f(r * 0.6)} ${f(r * 0.6)} 0 0 1 ${f(x - r * 0.1)} ${f(y - r * 0.6)}" fill="none" stroke="#ffffff" stroke-width="0.8" stroke-linecap="round"/>`;
    }).join("");
  }
  if (id === "efecto-monedas") {
    return Array.from({ length: 9 }, () => {
      const [x, y] = fuera();
      const r = 3 + azar() * 2;
      const ancho = 0.35 + azar() * 0.65;
      return `<g transform="translate(${f(x)} ${f(y)}) scale(${f(ancho)} 1)">
        <circle r="${f(r)}" fill="#c9961a"/><circle r="${f(r * 0.78)}" fill="#ffd23f"/>
        <path d="M${f(-r * 0.25)} ${f(-r * 0.4)}V${f(r * 0.4)}M${f(r * 0.25)} ${f(-r * 0.4)}V${f(r * 0.4)}" stroke="#fff3a6" stroke-width="${f(r * 0.16)}"/></g>`;
    }).join("");
  }
  if (id === "efecto-chispas") {
    return Array.from({ length: 16 }, () => {
      const a = -Math.PI / 2 + (azar() - 0.5) * 2.6;
      const desde = RADIO + 8 + azar() * 3;
      const largo = 5 + azar() * 10;
      return `<path d="M${f(CX + Math.cos(a) * desde)} ${f(CY + Math.sin(a) * desde)}L${f(CX + Math.cos(a) * (desde + largo))} ${f(CY + Math.sin(a) * (desde + largo))}" stroke="${azar() > 0.5 ? "#ffe14d" : "#ffb84d"}" stroke-width="1.4" stroke-linecap="round"/>`;
    }).join("");
  }
  if (id === "efecto-arcoiris") {
    return ARCOIRIS.map((color, i) => `<circle cx="${CX}" cy="${CY}" r="${RADIO + 10 + i * 1.5}" fill="none" stroke="${color}" stroke-width="1.3" opacity="0.6"/>`).join("");
  }
  if (id === "efecto-fuegos") {
    return [[16, 18, "#ff7ad9"], [104, 16, "#4db8ff"], [106, 86, "#ffe14d"], [14, 84, "#5fd068"]].map(([x, y, color]) =>
      Array.from({ length: 10 }, (_, i) => {
        const a = (i / 10) * Math.PI * 2;
        return `<path d="M${f(x + Math.cos(a) * 2.5)} ${f(y + Math.sin(a) * 2.5)}L${f(x + Math.cos(a) * 9)} ${f(y + Math.sin(a) * 9)}" stroke="${color}" stroke-width="1.2" stroke-linecap="round"/><circle cx="${f(x + Math.cos(a) * 10.5)}" cy="${f(y + Math.sin(a) * 10.5)}" r="0.8" fill="${color}"/>`;
      }).join("")).join("");
  }
  return "";
}

// diseno: id de DISENOS_RULETA ("" la clásica); efecto: id de EFECTOS_RULETA ("" ninguno)
export function miniaturaRuleta(diseno = "", efecto = "") {
  const arcoiris = efecto === "efecto-arcoiris";
  return `<svg class="efecto-miniatura" viewBox="0 0 ${ANCHO} ${ALTO}" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
    ${arcoiris ? decoradoSVG(efecto) : ""}
    ${ruedaSVG(datosDeDiseno(diseno), arcoiris)}
    ${arcoiris ? "" : decoradoSVG(efecto)}
  </svg>`;
}

// La de un efecto (con la ruleta clásica)
export function miniaturaEfecto(id) {
  return miniaturaRuleta("", id);
}
