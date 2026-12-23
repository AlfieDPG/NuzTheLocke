// ---------- Efectos de la ruleta (se compran en la Tienda, pestaña «Ruleta») ----------
//
// Se ven al girar la ruleta y al caer en una casilla. Todo se dibuja con código en un lienzo que se pone
// encima de la ruleta un momento (nada de imágenes), con piezas de tela cosidas (js/comun/efectos-tela.js). Con
// «menos movimiento» en el sistema, no salen. Los nueve de 2026-12-23, en js/comun/efectos-ruleta-mas.js.
//
// Cuál llevas puesto se guarda con las ruletas (poketeams-ruletas-v1, «efecto»): así va a tu cuenta.

import { leer, escribir } from "./almacen.js";
import { aroSVG, lucesSVG, centroMini } from "./formas-ruleta.js";
import {
  ANCHO, ALTO, CX, CY, RADIO, ESCALA, COLORES, al, lienzoSobre, animar, caer, desdeDetras, haciaArriba, alrededor, frenarHacia, frena, muelle, llegar,
  oscuro, ponerCanto, quitarCanto, saten, pespunte, costura, parche, hilo, abultado, circulo, estrella, hojaCosida, lapizSVG
} from "./efectos-tela.js";
import { MAS } from "./efectos-ruleta-mas.js";

export const CLAVE_RULETAS = "poketeams-ruletas-v1";

// Por familias: con el mismo precio, lo que tiene que ver sale junto (porPrecio, fichas.js).
// precio en Pokédólares. al: cuándo se ve: «cae» (al salir el resultado) o «gira» (mientras da vueltas) y al caer
export const EFECTOS_RULETA = [
  { id: "efecto-confeti", es: "Confeti", en: "Confetti", precio: 350, al: "cae" },
  { id: "efecto-estrellas", es: "Lluvia de estrellas", en: "Star shower", precio: 400, al: "cae" },
  { id: "efecto-burbujas", es: "Burbujas", en: "Bubbles", precio: 450, al: "cae" },
  { id: "efecto-nieve", es: "Nevada", en: "Snowfall", precio: 450, al: "cae" },
  { id: "efecto-botones", es: "Botones", en: "Buttons", precio: 450, al: "cae" },
  { id: "efecto-corazones", es: "Corazones", en: "Hearts", precio: 450, al: "cae" },
  { id: "efecto-palomitas", es: "Palomitas", en: "Popcorn", precio: 450, al: "cae" },
  { id: "efecto-caramelos", es: "Caramelos raros", en: "Rare Candies", precio: 450, al: "cae" },
  { id: "efecto-pokeballs", es: "Lluvia de Poké Balls", en: "Poké Ball rain", precio: 550, al: "cae" },
  { id: "efecto-petalos", es: "Pétalos de cerezo", en: "Cherry petals", precio: 550, al: "cae" },
  { id: "efecto-globos", es: "Globos", en: "Balloons", precio: 550, al: "cae" },
  { id: "efecto-serpentinas", es: "Serpentinas", en: "Streamers", precio: 550, al: "cae" },
  { id: "efecto-notas", es: "Notas musicales", en: "Music notes", precio: 550, al: "cae" },
  { id: "efecto-cartas", es: "Baraja al aire", en: "Flying cards", precio: 550, al: "cae" },
  { id: "efecto-ovillos", es: "Ovillos de lana", en: "Yarn balls", precio: 550, al: "cae" },
  { id: "efecto-chispas", es: "Chispas", en: "Sparks", precio: 600, al: "gira" },
  { id: "efecto-onda", es: "Onda expansiva", en: "Shockwave", precio: 600, al: "cae" },
  { id: "efecto-fantasmas", es: "Fantasmas", en: "Ghosts", precio: 600, al: "cae" },
  { id: "efecto-murcielagos", es: "Murciélagos", en: "Bats", precio: 600, al: "cae" },
  { id: "efecto-cometas", es: "Cometas al viento", en: "Kites", precio: 600, al: "cae" },
  // (2026-12-10: era «Luces arcoíris», que solo cambiaba las bombillas; el mismo id, para quien ya lo tenía)
  { id: "efecto-arcoiris", es: "Arcoíris", en: "Rainbow", precio: 700, al: "cae" },
  { id: "efecto-mariposas", es: "Mariposas", en: "Butterflies", precio: 700, al: "cae" },
  { id: "efecto-hojas", es: "Remolino de hojas", en: "Leaf whirl", precio: 700, al: "cae" },
  { id: "efecto-aviones", es: "Aviones de papel", en: "Paper planes", precio: 700, al: "cae" },
  { id: "efecto-enredadera", es: "Enredadera en flor", en: "Blooming vine", precio: 700, al: "cae" },
  { id: "efecto-digletts", es: "Diglett curiosos", en: "Peeking Diglett", precio: 700, al: "cae" },
  { id: "efecto-monedas", es: "Lluvia de monedas", en: "Coin shower", precio: 750, al: "cae" },
  { id: "efecto-huevos", es: "Eclosión", en: "Hatching", precio: 750, al: "cae" },
  { id: "efecto-pintura", es: "Bombas de pintura", en: "Paint bombs", precio: 750, al: "cae" },
  { id: "efecto-wooloos", es: "Wooloo rodantes", en: "Rolling Wooloo", precio: 750, al: "cae" },
  { id: "efecto-cremallera", es: "Cremallera", en: "Zipper", precio: 750, al: "cae" },
  { id: "efecto-fuegos", es: "Fuegos artificiales", en: "Fireworks", precio: 800, al: "cae" },
  { id: "efecto-meteoritos", es: "Meteoritos", en: "Meteors", precio: 800, al: "cae" },
  { id: "efecto-rayos", es: "Relámpagos", en: "Lightning", precio: 800, al: "cae" },
  { id: "efecto-agujas", es: "Aguja e hilo", en: "Needle and thread", precio: 800, al: "cae" },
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

// ---------- Cada efecto ----------
//
// Todos salen disparados desde detrás de la rueda (desdeDetras; ver animar) y luego hacen lo suyo

// Un papelito, con su puntada por el medio (alto: el suyo de frente; h, el que se ve al girar)
function papelito(ctx, w, h, alto, color) {
  parche(ctx, (c) => {
    c.beginPath();
    c.rect(-w / 2, -h / 2, w, h);
  }, alto, color, { coser: false });
  if (h < alto * 0.45) return;
  ctx.beginPath();
  ctx.moveTo(-w * 0.36, 0);
  ctx.lineTo(w * 0.36, 0);
  pespunte(ctx, color, 9);
}

function confeti(zona, { rueda = null } = {}) {
  const l = lienzoSobre(zona, rueda);
  const particulas = Array.from({ length: 130 }, () => {
    const color = al(COLORES);
    const w = 11 + Math.random() * 7;
    return {
      ...desdeDetras(l, haciaArriba(Math.PI * 1.5), 450 + Math.random() * 550),
      giro: Math.random() * 6, vgiro: (Math.random() - 0.5) * 14,
      w, h: 7 + Math.random() * 4, tam: w, color, vida: 2.5 + Math.random() * 1.2
    };
  });
  animar(l, particulas, caer(900, 0.985), (ctx, p) => {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.giro);
    ctx.globalAlpha = Math.min(1, p.vida);
    papelito(ctx, p.w, Math.max(1, p.h * Math.abs(Math.cos(p.giro * 1.7))), p.h, p.color);
    ctx.restore();
  });
}

function estrellas(zona, { rueda = null } = {}) {
  const l = lienzoSobre(zona, rueda);
  const particulas = Array.from({ length: 60 }, () => {
    const p = desdeDetras(l, alrededor(), 300 + Math.random() * 380);
    p.vy -= 100;
    return { ...p, giro: 0, vgiro: (Math.random() - 0.5) * 6, r: 8 + Math.random() * 8, color: al(["#ffd23f", "#ffe14d", "#ffb84d"]), vida: 1.6 + Math.random() };
  });
  animar(l, particulas, caer(260, 0.97), (ctx, p) => {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.giro);
    ctx.globalAlpha = Math.min(1, p.vida);
    parche(ctx, estrella, p.r, p.color, { dentro: 0.6 });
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
  saten(ctx, "#e3350d");
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI);
  ctx.fillStyle = "#f4f4f4";
  ctx.fill();
  saten(ctx, "#f4f4f4");
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.7, Math.PI + 0.42, -0.42);
  pespunte(ctx, "#e3350d", r);
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.7, 0.42, Math.PI - 0.42);
  pespunte(ctx, "#f4f4f4", r);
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

// Un fuego artificial bordado: rayos de puntadas que salen del centro, largos y cortos, con un botón de tela en la punta
// de los largos. De «ini» a «k» (de 0 a 1): cuánto de cada rayo se ve; cae: lo que se van venciendo hacia abajo
function florDeFuego(ctx, r, ini, k, [uno, otro], cae = 0) {
  for (let i = 0; i < 18; i++) {
    const largo = i % 2 ? r * 0.6 : r;
    const a = (i / 18) * Math.PI * 2;
    const color = i % 2 ? otro : uno;
    const punto = (q) => [Math.cos(a) * largo * q, Math.sin(a) * largo * q + cae * q * q];
    if (k > ini + 0.02) hilo(ctx, () => {
      ctx.beginPath();
      ctx.moveTo(...punto(ini));
      for (let j = 1; j <= 5; j++) ctx.lineTo(...punto(ini + ((k - ini) * j) / 5));
    }, color, Math.max(2.4, r * 0.055), { raya: [r * 0.075, r * 0.045], desde: ini * largo });
    if (i % 2) continue;
    ctx.save();
    ctx.translate(...punto(k));
    parche(ctx, circulo, Math.max(4.4, r * 0.095), color, { dentro: 0.56 });
    ctx.restore();
  }
}
// El cohete, mirando a la derecha, y su estela hilvanada
function cohete(ctx, r, color) {
  hilo(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(-r * 1.2, 0);
    ctx.lineTo(-r * 3.6, 0);
  }, "#fff3c4", r * 0.3, { borde: "#a8560a", canto: false, raya: [r * 0.5, r * 0.3] });
  parche(ctx, (c, t) => {
    c.beginPath();
    c.moveTo(-t * 0.3, 0);
    c.lineTo(-t * 1.3, -t * 0.9);
    c.lineTo(-t * 1.05, 0);
    c.lineTo(-t * 1.3, t * 0.9);
    c.closePath();
  }, r, "#f4f4f4", { borde: "#6a6a7a", coser: false });
  parche(ctx, (c, t) => {
    c.beginPath();
    c.moveTo(-t, -t * 0.44);
    c.lineTo(t * 0.5, -t * 0.44);
    c.quadraticCurveTo(t * 1.25, -t * 0.3, t * 1.5, 0);
    c.quadraticCurveTo(t * 1.25, t * 0.3, t * 0.5, t * 0.44);
    c.lineTo(-t, t * 0.44);
    c.closePath();
  }, r, color, { coser: false });
  ctx.beginPath();
  ctx.moveTo(-r * 0.75, 0);
  ctx.lineTo(r * 1.1, 0);
  pespunte(ctx, color, r * 1.3);
}

// Cohetes que salen de detrás de la ruleta, cada uno hacia su sitio alrededor, y estallan allí en una flor bordada
// (2026-12-23: antes, puntos sueltos)
function fuegos(zona, { rueda = null } = {}) {
  const l = lienzoSobre(zona, rueda);
  const VUELO = 0.45;
  const DURA = 1.55;
  const parejas = [["#ff5a5a", "#ffe14d"], ["#4db8ff", "#ffffff"], ["#ff7ad9", "#ffd6f2"], ["#5fd068", "#ffe14d"], ["#a77dff", "#7fe0ff"], ["#ffb84d", "#ff5a5a"], ["#4fd8c4", "#ffffff"]];
  const particulas = [-140, -90, -38, 158, 24, -115, -62].map((grados, i) => {
    const a = (grados * Math.PI) / 180;
    const p = desdeDetras(l, a, 0, 0.3);
    const d = l.radio * (i > 4 ? 1.72 : 1.42) + 20;
    return {
      ...p, siempreDetras: true, desde: { x: p.x, y: p.y }, hasta: { x: l.centro.x + Math.cos(a) * d, y: l.centro.y + Math.sin(a) * d }, a,
      t: -i * 0.24, r: Math.max(42, Math.min(92, l.radio * (0.42 + Math.random() * 0.14))), colores: parejas[i], gira: Math.random()
    };
  });
  animar(l, particulas, (p, dt) => {
    p.t += dt;
    if (p.t < VUELO) [p.x, p.y] = llegar(p.desde, p.hasta, p.t / VUELO);
    else p.siempreDetras = p.detras = false;
    return p.t < VUELO + DURA;
  }, (ctx, p) => {
    if (p.t <= 0) return;
    ctx.save();
    ctx.translate(p.x, p.y);
    if (p.t < VUELO) {
      ctx.globalAlpha = 1;
      ctx.rotate(p.a);
      cohete(ctx, 10, p.colores[0]);
    } else {
      const t = p.t - VUELO;
      const cae = p.r * 0.34 * (t / DURA) ** 2;
      ctx.globalAlpha = Math.min(1, (DURA - t) * 3);
      ctx.translate(0, cae * 0.6);
      ctx.rotate(p.gira);
      florDeFuego(ctx, p.r, frena(Math.max(0, t - 0.4) / 1.1) * 0.94, frena(t / 0.5), p.colores, cae);
    }
    ctx.restore();
  }, 4500);
}

// Burbujas que salen de detrás de la ruleta (hacia arriba y los lados), luego suben meciéndose y explotan (unas
// gotitas que salen) al acabar su vida. Macizas, azul muy claro, con su brillo
const BURBUJA = "#c4ecff";
const BURBUJA_BORDE = "#3d8fc6";
function burbuja(ctx, r) {
  parche(ctx, circulo, r, BURBUJA, { borde: BURBUJA_BORDE, dentro: 0.7 });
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
    r: 7 + Math.random() * 11, vida: 2 + Math.random() * 1.8, explota: 0, sale: i * 0.025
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

// Chispas (2026-12-23, rehechas): la flecha saca chispas de la rueda como una piedra de afilar. Mientras gira, un chorro
// de puntadas al rojo sale de detrás de arriba hacia donde da la vuelta, se va enfriando y cada una se abre en ramitas;
// el borde de la rueda se calienta (un hilván que corre a su alrededor). Al caer, suelta todas las que le quedan
const CALIENTES = ["#fff6c2", "#ffe14d", "#ffa52e", "#ff5a2e"];
function puntadaCaliente(ctx, largo, ancho, color) {
  hilo(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-largo, 0);
  }, color, ancho, { borde: "#8a2f08", canto: false, raya: [largo * 0.3, 2] });
}
// Las ramitas en las que se abre: puntadas en abanico (k: de 0 a 1)
function ramitas(ctx, r, k, color) {
  for (let i = 0; i < 5; i++) {
    const a = (i - 2) * 0.62;
    hilo(ctx, () => {
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r * k * 0.5, Math.sin(a) * r * k * 0.5);
      ctx.lineTo(Math.cos(a) * r * (0.35 + k * 0.65), Math.sin(a) * r * (0.35 + k * 0.65));
    }, color, 2.2, { borde: "#8a2f08", canto: false });
  }
}
function hilvanCaliente(ctx, radio, calor, corre) {
  const color = CALIENTES[Math.min(3, Math.floor((1 - calor) * 4))];
  const raya = radio * 0.085;
  hilo(ctx, () => {
    ctx.beginPath();
    ctx.arc(0, 0, radio * 1.035, 0, Math.PI * 2);
  }, color, Math.max(2.6, radio * 0.028), { borde: "#8a2f08", canto: false, raya: [raya, raya * 0.7], desde: -corre * radio });
}

function chispas(zona, { mientras = null, rueda = null } = {}) {
  const l = lienzoSobre(zona, rueda);
  const { x, y } = l.centro;
  const particulas = [{ aro: true, detras: true, siempreDetras: true, x, y, calor: mientras ? 0 : 1, corre: 0 }];
  // Desde el borde, en el ángulo «a», hacia donde gira la rueda (y un poco hacia fuera)
  const soltar = (a, fuerza) => {
    const rumbo = a + Math.PI / 2 - 0.1 - Math.random() * 0.85;
    const v = (240 + Math.random() * 420) * fuerza;
    particulas.push({
      x: x + Math.cos(a) * l.radio * 0.93, y: y + Math.sin(a) * l.radio * 0.93, vx: Math.cos(rumbo) * v, vy: Math.sin(rumbo) * v,
      detras: true, tam: 4, giro: 0, vgiro: 0, vida: 0.45 + Math.random() * 0.55, dura: 1, ancho: 2.2 + Math.random() * 1.8, abre: Math.random() < 0.55
    });
    particulas[particulas.length - 1].dura = particulas[particulas.length - 1].vida;
  };
  let [ultima, girando] = [0, Boolean(mientras)];
  const seguir = () => {
    girando = mientras ? mientras() : false;
    const ahora = performance.now();
    if (girando && ahora - ultima > 34) {
      for (let i = 0; i < 5; i++) soltar(-Math.PI / 2 + (Math.random() - 0.5) * 0.24, 1);
      ultima = ahora;
    }
    return girando;
  };
  if (!mientras) for (let i = 0; i < 96; i++) soltar((i / 96) * Math.PI * 2, 0.95 + Math.random() * 0.25);
  const cae = caer(560, 0.982);
  animar(l, particulas, (p, dt) => {
    if (p.aro) {
      p.corre += dt * 2.6;
      p.calor = girando ? Math.min(1, p.calor + dt * 0.9) : p.calor - dt * 1.1;
      return girando || p.calor > 0;
    }
    if (p.rama !== undefined) return (p.rama += dt / 0.24) < 1;
    if (cae(p, dt)) return true;
    if (!p.abre || p.detras) return false;
    p.rama = 0;
    return true;
  }, (ctx, p) => {
    ctx.save();
    ctx.translate(p.x, p.y);
    if (p.aro) {
      ctx.globalAlpha = Math.max(0, Math.min(1, p.calor * 2));
      hilvanCaliente(ctx, l.radio, Math.max(0, p.calor), p.corre);
    } else {
      ctx.rotate(Math.atan2(p.vy, p.vx));
      if (p.rama !== undefined) {
        ctx.globalAlpha = 1 - p.rama * 0.6;
        ramitas(ctx, 13, p.rama, "#ffa52e");
      } else {
        const vieja = 1 - p.vida / p.dura;
        ctx.globalAlpha = 1;
        puntadaCaliente(ctx, Math.max(7, Math.min(30, Math.hypot(p.vx, p.vy) * 0.055)), p.ancho, CALIENTES[Math.min(3, Math.floor(vieja * 4))]);
      }
    }
    ctx.restore();
  }, mientras ? 9000 : 2500, seguir);
}

// ---------- Los de 2026-12-10 ----------

// Un pétalo de cerezo (de alto 2r), con su muesca en la punta, y la flor entera
function petalo(ctx, r) {
  ctx.beginPath();
  ctx.moveTo(0, r);
  ctx.bezierCurveTo(r * 0.95, r * 0.4, r * 0.95, -r * 0.7, r * 0.3, -r);
  ctx.lineTo(0, -r * 0.66);
  ctx.lineTo(-r * 0.3, -r);
  ctx.bezierCurveTo(-r * 0.95, -r * 0.7, -r * 0.95, r * 0.4, 0, r);
  ctx.closePath();
}
function florDeCerezo(ctx, r, color) {
  for (let i = 0; i < 5; i++) {
    ctx.save();
    ctx.rotate((i / 5) * Math.PI * 2);
    ctx.translate(0, -r * 0.56);
    parche(ctx, petalo, r * 0.5, color, { borde: "#c4507a", dentro: 0.58 });
    ctx.restore();
  }
  parche(ctx, circulo, r * 0.22, "#ffe14d", { borde: "#c4507a", coser: false, canto: false });
}

// Pétalos de cerezo que salen de detrás de la ruleta en una ráfaga y luego caen meciéndose y dándose la vuelta
function petalos(zona, { rueda = null } = {}) {
  const l = lienzoSobre(zona, rueda);
  const particulas = Array.from({ length: 48 }, (_, i) => ({
    ...desdeDetras(l, haciaArriba(Math.PI * 1.4), 260 + Math.random() * 280),
    cae: 70 + Math.random() * 70, fase: Math.random() * 6, mece: 1.5 + Math.random() * 1.5,
    giro: Math.random() * 6, vgiro: (Math.random() - 0.5) * 3, r: 8 + Math.random() * 4.5, flor: i % 7 === 0,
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
    ctx.globalAlpha = Math.min(1, p.vida);
    if (p.flor) florDeCerezo(ctx, p.r * 1.7, p.color);
    else {
      ctx.scale(Math.cos(p.fase * 1.3), 1);
      parche(ctx, petalo, p.r, p.color, { borde: "#c4507a", dentro: 0.58 });
    }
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
    parche(ctx, corazon, p.r, p.color, { dentro: 0.6 });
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

// De hilo blanco, con su borde azulado y sus puntadas
function copoCosido(ctx, r) {
  hilo(ctx, () => copo(ctx, r), "#ffffff", Math.max(1.6, r * 0.24), { borde: "#6f9cc4" });
  copo(ctx, r);
  pespunte(ctx, "#ffffff", r, "#8fb8e0");
}

// Copos de nieve que salen de detrás de la ruleta en una ráfaga y luego caen despacio, girando: de hilo
// blanco con su borde azulado
function nieve(zona, { rueda = null } = {}) {
  const l = lienzoSobre(zona, rueda);
  const particulas = Array.from({ length: 60 }, (_, i) => ({
    ...desdeDetras(l, haciaArriba(Math.PI * 1.4), 240 + Math.random() * 260),
    cae: 50 + Math.random() * 60, fase: Math.random() * 6, giro: Math.random() * 6, vgiro: (Math.random() - 0.5) * 1.6,
    r: 6 + Math.random() * 7, vida: 5, sale: i * 0.012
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
    copoCosido(ctx, p.r);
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
          particulas.push({ x: p.x, y: p.y - p.r * 0.2, vx: Math.cos(a) * v, vy: Math.sin(a) * v, giro: 0, vgiro: (Math.random() - 0.5) * 6, r: 7 + Math.random() * 3, color: al(["#ffd23f", "#ffe14d", "#ff9fbf", "#8fd8ff"]), vida: 1 + Math.random() * 0.4, t: 0, sale: 0 });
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
      parche(ctx, estrella, p.r, p.color, { dentro: 0.6 });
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
  const palo = Math.max(2, r * 0.27);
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
  saten(ctx, color);
  // Las puntadas: por dentro de la cabeza, por el palito y por la barra
  ctx.beginPath();
  for (const [x, y] of doble ? [[0, 0], [1.4, -0.3]] : [[0, 0]]) {
    ctx.moveTo((x + 0.36 * Math.cos(-0.4)) * r, (y + 0.36 * Math.sin(-0.4)) * r);
    ctx.ellipse(x * r, y * r, r * 0.36, r * 0.22, -0.4, 0, Math.PI * 2);
  }
  ctx.moveTo(r * 0.55, -r * 0.5);
  ctx.lineTo(r * 0.55, -r * 1.9);
  if (doble) {
    ctx.moveTo(r * 1.95, -r * 0.8);
    ctx.lineTo(r * 1.95, -r * 2.2);
    ctx.moveTo(r * 0.6, -r * 2.11);
    ctx.lineTo(r * 1.9, -r * 2.39);
  }
  pespunte(ctx, color, r);
}

// Notas musicales que salen de detrás de la ruleta (hacia arriba y los lados) y luego suben bailando
function notas(zona, { rueda = null } = {}) {
  const l = lienzoSobre(zona, rueda);
  const particulas = Array.from({ length: 26 }, (_, i) => {
    const r = 9 + Math.random() * 4;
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
    const radio = i % 2 ? r * 0.38 : r;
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
    const r = 11 + Math.random() * 12;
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
    parche(ctx, destello, p.r, p.color, { dentro: 0.6 });
    ctx.restore();
  }, 3000);
}

// Un anillo de cinta, con sus dos hileras de puntadas y su satén atravesado
function anillo(ctx, radio, ancho, color) {
  const trazar = (d = 0) => {
    ctx.beginPath();
    ctx.arc(0, 0, radio + d, 0, Math.PI * 2);
  };
  hilo(ctx, () => trazar(), color, ancho);
  if (ancho < 5) return;
  trazar();
  ctx.lineCap = "butt";
  ctx.lineWidth = ancho;
  ctx.strokeStyle = "rgba(255, 255, 255, 0.2)";
  ctx.setLineDash([1.6, 3.4]);
  ctx.stroke();
  for (const lado of ancho > 9 ? [-1, 1] : [0]) {
    trazar(lado * ancho * 0.28);
    pespunte(ctx, color, 15);
  }
}

// Tres anillos que salen de detrás del borde de la ruleta hacia fuera y se apagan: cintas cosidas (siempre
// recortadas por la rueda: no se ven por encima de ella)
function onda(zona, { rueda = null } = {}) {
  const l = lienzoSobre(zona, rueda);
  const particulas = ["#4db8ff", "#a77dff", "#ff7ad9"].map((color, i) => ({ color, x: l.centro.x, y: l.centro.y, sale: i * 0.18, t: 0, dura: 1.1, detras: true, siempreDetras: true }));
  animar(l, particulas, (p, dt) => {
    if (p.sale > 0) { p.sale -= dt; return true; }
    p.t += dt;
    return p.t < p.dura;
  }, (ctx, p) => {
    if (p.sale > 0) return;
    const k = p.t / p.dura;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.globalAlpha = Math.min(1, (1 - k) * 1.4);
    anillo(ctx, l.radio * (0.97 + k * 0.9), 18 * (1 - k) + 4, p.color);
    ctx.restore();
  }, 2500);
}

// Un globo (sin el nudo): de alto ~2,1r
const globo = (ctx, r) => {
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 0.85, r * 1.05, 0, 0, Math.PI * 2);
};

function globoConCuerda(ctx, r, color, fase) {
  hilo(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(0, r * 1.15);
    ctx.quadraticCurveTo(Math.sin(fase * 2) * 6, r * 1.9, 0, r * 2.8);
  }, "#ffffff", 1.6, { borde: "#6a6a6a", canto: false, raya: [4, 1.6] });
  // El nudo y el globo, con su brillo
  ctx.beginPath();
  ctx.moveTo(-r * 0.18, r * 1.2);
  ctx.lineTo(r * 0.18, r * 1.2);
  ctx.lineTo(0, r * 0.98);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = oscuro(color);
  ctx.stroke();
  parche(ctx, globo, r, color, { dentro: 0.74 });
  ctx.fillStyle = "rgba(255, 255, 255, 0.75)";
  ctx.beginPath();
  ctx.ellipse(-r * 0.3, -r * 0.42, r * 0.11, r * 0.2, -0.5, 0, Math.PI * 2);
  ctx.fill();
}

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
    globoConCuerda(ctx, p.r, p.color, p.fase);
    ctx.restore();
  }, 5200);
}

// Una mariposa mirando hacia arriba (abre: de 0 a 1, cómo lleva las alas)
const alaDeAbajo = (ctx, r) => {
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 0.4, r * 0.32, 0.5, 0, Math.PI * 2);
};
const alaDeArriba = (ctx, r) => {
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 0.62, r * 0.47, -0.5, 0, Math.PI * 2);
};
function mariposa(ctx, r, color, abre) {
  for (const lado of [-1, 1]) {
    ctx.save();
    ctx.scale(lado * abre, 1);
    for (const [ala, x, y] of [[alaDeAbajo, 0.4, 0.38], [alaDeArriba, 0.55, -0.35]]) {
      ctx.save();
      ctx.translate(x * r, y * r);
      parche(ctx, ala, r, color, { dentro: 0.6 });
      ctx.restore();
    }
    ctx.restore();
  }
  ctx.fillStyle = "#2a1a1a";
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 0.12, r * 0.6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(0, -r * 0.4);
  ctx.lineTo(0, r * 0.45);
  pespunte(ctx, "#2a1a1a", r * 0.8);
}

// Mariposas que salen de detrás de la ruleta y se van volando, batiendo las alas
function mariposas(zona, { rueda = null } = {}) {
  const l = lienzoSobre(zona, rueda);
  const particulas = Array.from({ length: 14 }, (_, i) => {
    const a = alrededor();
    return {
      ...desdeDetras(l, a, 0, 0.55),
      rumbo: a, v: 90 + Math.random() * 70, aleteo: Math.random() * 6, r: 14 + Math.random() * 6,
      color: al(["#ffb84d", "#4db8ff", "#ff7ad9", "#a77dff", "#5fd068"]), vida: 3.2 + Math.random(), sale: i * 0.06
    };
  });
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
    mariposa(ctx, p.r, p.color, 0.25 + 0.75 * Math.abs(Math.sin(p.aleteo)));
    ctx.restore();
  }, 4800);
}

// Un remolino de hojas de otoño: salen de detrás de la ruleta dando vueltas a su alrededor, se van abriendo y
// subiendo, y se las lleva el viento (2026-12-10: en vez de «Cometa»)
function hojas(zona, { rueda = null } = {}) {
  const l = lienzoSobre(zona, rueda);
  const particulas = Array.from({ length: 42 }, (_, i) => {
    const r = 10 + Math.random() * 5;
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
    hojaCosida(ctx, p.r, p.color);
    ctx.restore();
  }, 4400);
}

// Una nube de tela, cosida por todo su contorno, centrada en 0 0 y de ancho ~2,3r
const NUBE = [[-0.62, 0.18, 0.52], [0, -0.12, 0.72], [0.6, 0.16, 0.56], [0.2, 0.34, 0.5], [-0.25, 0.36, 0.48]];
const nube = (ctx, r) => abultado(ctx, NUBE, r, "#ffffff", { borde: "#7f93b0", de: "#7fa6d8" });

// El arcoíris, hasta el ángulo a1: el canto de todo a la vez y cada banda (de fuera a dentro) con su satén y su costura
function arcoirisDeTela(ctx, x, y, dentro, ancho, a1) {
  const a0 = Math.PI;
  const fuera = dentro + ancho * ARCOIRIS.length;
  const banda = (rFuera, rDentro) => {
    ctx.beginPath();
    ctx.arc(x, y, rFuera, a0, a1);
    ctx.arc(x, y, rDentro, a1, a0, true);
    ctx.closePath();
  };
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
    saten(ctx, color);
    ctx.lineWidth = Math.max(1.4, ancho * 0.13);
    ctx.strokeStyle = oscuro(color);
    ctx.stroke();
    if (a1 - a0 < 0.1) return;
    ctx.beginPath();
    ctx.arc(x, y, rFuera - ancho / 2, a0 + 0.03, a1 - 0.03);
    pespunte(ctx, color, Math.max(9, ancho * 1.55));
  });
  return banda;
}

// Un arcoíris de tela que sale de detrás de la ruleta al caer: se va dibujando de izquierda a derecha por
// encima de la rueda, con una nube en cada pie (la de la derecha, cuando llega el arcoíris), le pasa un
// brillo por encima, salen unos destellos y se desvanece (2026-12-10: antes, «Luces arcoíris», que solo cambiaba el color de las bombillas y en muchos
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
      return { destello: true, t: 0, x: l.centro.x + Math.cos(a) * d, y: l.centro.y + Math.sin(a) * d, r: Math.max(9, ancho * 1.5), sale: 1.15 + k * 0.14, color: ["#ffffff", "#fff38a", "#ffffff", "#9fe4ff"][k] };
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
        parche(ctx, destello, p.r, p.color, { dentro: 0.6 });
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
    const banda = arcoirisDeTela(ctx, x, y, dentro, ancho, a1);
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
  abultado(ctx, BULTOS, r, "#fffaec", { borde: "#b98a3c", de: "#d6a04a", filo: Math.max(2.2, r * 0.3) });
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
  pespunte(ctx, "#fffaec", r, "#c08a34");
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
  const particulas = Array.from({ length: 62 }, () => ({
    ...desdeDetras(l, haciaArriba(Math.PI * 1.35), 330 + Math.random() * 400),
    giro: Math.random() * 6, vgiro: (Math.random() - 0.5) * 9, r: 11 + Math.random() * 5, tam: 15,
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
    if (p.revienta > 0) parche(ctx, grano, p.r * 0.62, "#f2a93b", { dentro: 0.6 });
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

const PALOS = [[corazon, "#e0314a"], [rombo, "#e0314a"], [pica, "#2b2a33"], [trebol, "#2b2a33"]];
// Una carta: con su palo (y uno pequeño en dos esquinas) o, si lleva color de dorso, por detrás
function carta(ctx, r, [palo, color], dorso = null) {
  if (dorso) {
    parche(ctx, naipe, r, dorso, { dentro: 0.76 });
    ctx.save();
    parche(ctx, rombo, r * 0.42, "#ffe9a8", { borde: "#a8660a", canto: false, dentro: 0.56 });
    ctx.restore();
    return;
  }
  parche(ctx, naipe, r, "#fffdf6", { borde: "#8f866f", coser: false });
  costura(ctx, naipe, r, "#fffdf6", 0.84);
  ctx.fillStyle = color;
  palo(ctx, r * 0.42);
  ctx.fill();
  saten(ctx, color);
  for (const lado of [-1, 1]) {
    ctx.save();
    ctx.translate(lado * r * 0.36, lado * r * 0.56);
    if (lado > 0) ctx.rotate(Math.PI);
    palo(ctx, r * 0.16);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.restore();
  }
}

// Baraja al aire: las cartas salen en abanico y caen planeando y dándose la vuelta (cara y dorso)
function cartas(zona, { rueda = null } = {}) {
  const l = lienzoSobre(zona, rueda);
  const particulas = Array.from({ length: 34 }, (_, i) => ({
    ...desdeDetras(l, haciaArriba(Math.PI * 1.25), 420 + Math.random() * 430),
    giro: Math.random() * 6, vgiro: (Math.random() - 0.5) * 5, vuelta: Math.random() * 6, vvuelta: 5 + Math.random() * 5,
    vaiven: Math.random() * 6, palo: PALOS[i % 4], dorso: i % 2 ? "#3f6fd0" : "#c8343f",
    r: 17 + Math.random() * 5, tam: 20, vida: 2.8 + Math.random() * 0.8, sale: i * 0.012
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
    carta(ctx, p.r, p.palo, c > 0 ? null : p.dorso);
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
      color: COLORES[i % COLORES.length], ancho: 6 + Math.random() * 2, rizo: 12 + Math.random() * 4, cae: 0,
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
    pespunte(ctx, p.color, 16);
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

function fantasma(ctx, r, color, onda, susto) {
  parche(ctx, sabana(onda), r, color, { borde: "#6a5a96", dentro: 0.8 });
  ctx.fillStyle = "#3a2f5c";
  for (const lado of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(lado * r * 0.3, -r * 0.28, r * 0.13, r * 0.2, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.ellipse(0, r * 0.14, r * (susto ? 0.17 : 0.12), r * (susto ? 0.24 : 0.1), 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#ff9dbb";
  for (const lado of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(lado * r * 0.48, 0, r * 0.12, r * 0.08, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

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
    fantasma(ctx, p.r, p.color, p.onda, p.susto);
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

// El murciélago entero (bate: de -1 a 1, cómo lleva las alas)
function murcielago(ctx, r, color, bate) {
  for (const lado of [-1, 1]) {
    ctx.save();
    ctx.scale(lado * (0.78 + 0.22 * bate), 1);
    ctx.rotate(bate * 0.5);
    parche(ctx, alaMurcielago, r, color, { dentro: "filo" });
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
  }, r, color, { coser: false });
  ctx.beginPath();
  ctx.moveTo(-r * 0.2, r * 0.12);
  ctx.quadraticCurveTo(0, r * 0.7, r * 0.2, r * 0.12);
  pespunte(ctx, color, r);
  ctx.fillStyle = "#ffe14d";
  for (const lado of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(lado * r * 0.16, -r * 0.14, Math.max(1, r * 0.1), 0, Math.PI * 2);
    ctx.fill();
  }
}

// Murciélagos: una bandada que sale de golpe y se va aleteando, cada uno por su lado
function murcielagos(zona, { rueda = null } = {}) {
  const l = lienzoSobre(zona, rueda);
  const particulas = Array.from({ length: 26 }, (_, i) => {
    const a = alrededor();
    const r = 15 + Math.random() * 7;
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
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(Math.cos(p.rumbo) * 0.35);
    ctx.globalAlpha = Math.min(1, p.vida * 1.6);
    murcielago(ctx, p.r, p.color, Math.sin(p.aleteo));
    ctx.restore();
  }, 4200);
}

// Un avión de papel mirando a la derecha: el ala de atrás, la quilla y el ala de delante
function avion(ctx, r, color) {
  const pieza = (puntos, suyo, coser) => parche(ctx, (c) => {
    c.beginPath();
    puntos.forEach(([x, y]) => c.lineTo(x * r, y * r));
    c.closePath();
  }, r * 0.8, suyo, { borde: "#6f7f94", coser, dentro: "filo" });
  pieza([[1.25, 0.05], [-0.6, 0.02], [-0.5, 0.72]], "#b4c1d0", false);
  pieza([[1.25, 0.05], [-0.6, 0.02], [-0.95, 0.5]], "#dfe6ee", false);
  pieza([[1.25, 0.05], [-1.1, -0.95], [-0.6, 0.02]], color, true);
  ctx.beginPath();
  ctx.moveTo(-r * 0.62, r * 0.26);
  ctx.lineTo(r * 0.6, r * 0.12);
  pespunte(ctx, "#dfe6ee", r * 0.8);
}

// Aviones de papel: salen volando, hacen un rizo en el aire y se van, dejando su estela de puntos
function aviones(zona, { rueda = null } = {}) {
  const l = lienzoSobre(zona, rueda);
  const particulas = Array.from({ length: 13 }, (_, i) => {
    const a = -Math.PI / 2 + (i / 12 - 0.5) * Math.PI * 1.7 + (Math.random() - 0.5) * 0.2;
    return {
      ...desdeDetras(l, a, 0, 0.6), rumbo: a, v: 250 + Math.random() * 90, r: 19 + Math.random() * 6, tam: 23, estela: [], d: 0,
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
    // La estela, a puntadas
    p.estela.forEach((punto, i) => {
      const otro = p.estela[i + 1];
      if (punto.n % 2 || !otro) return;
      ctx.globalAlpha = queda * Math.min(1, punto.vida * 1.6);
      hilo(ctx, () => {
        ctx.beginPath();
        ctx.moveTo(punto.x, punto.y);
        ctx.lineTo(otro.x, otro.y);
      }, "#a9cbf0", 2.2, { borde: "#4f78a6", canto: false });
    });
    ctx.globalAlpha = queda;
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rumbo);
    // Visto de lado un poco desde arriba: el ala de atrás, la quilla y el ala de delante. Nunca boca abajo
    ctx.scale(1, Math.cos(p.rumbo) < 0 ? -1 : 1);
    avion(ctx, r, p.color);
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

const unPegote = (azar) => ({
  forma: mancha(Array.from({ length: 16 }, (_, k) => (k % 2 ? 0.78 + azar() * 0.12 : 1 + azar() ** 2 * 0.75))),
  gotas: Array.from({ length: 6 }, () => ({ a: azar() * Math.PI * 2, d: 1.35 + azar() * 0.75, r: 0.13 + azar() * 0.13 })),
  chorros: [-0.42, 0.08, 0.5].map((x) => ({ x, largo: 0.5 + azar() * 1.15, w: 0.13 + azar() * 0.07 }))
});
// El pegote estampado: los chorros y la mancha, de una pieza (primero el borde de todo y luego el relleno), con su satén y
// su costura: por dentro de la mancha y a lo largo de cada chorro. k: cuánto han salido las gotas; baja: los chorros
function pegote(ctx, r, p, crece, k, baja) {
  const hondo = (c) => (0.5 + c.largo * baja) * r;
  const chorros = () => {
    for (const c of p.chorros) {
      const largo = hondo(c);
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
  ctx.beginPath();
  for (const c of p.chorros) {
    if (hondo(c) < r * 0.9) continue;
    ctx.moveTo(c.x * r, r * 0.74);
    ctx.lineTo(c.x * r, hondo(c));
  }
  pespunte(ctx, p.color, r * 0.7);
  ctx.scale(crece, crece);
  p.forma(ctx, r);
  ctx.fillStyle = p.color;
  ctx.fill();
  saten(ctx, p.color);
  costura(ctx, p.forma, r, p.color, 0.72);
  // El brillo de la pintura fresca
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.42, Math.PI * 1.05, Math.PI * 1.5);
  ctx.lineWidth = Math.max(1.6, r * 0.13);
  ctx.lineCap = "round";
  ctx.strokeStyle = "rgba(255, 255, 255, 0.8)";
  ctx.stroke();
}

// Bombas de pintura: salen los pegotes, se estampan alrededor de la rueda salpicando y chorrean
function pintura(zona, { rueda = null } = {}) {
  const l = lienzoSobre(zona, rueda);
  const VUELA = 0.34;
  const particulas = Array.from({ length: 20 }, (_, i) => {
    const a = (i / 20) * Math.PI * 2 + (Math.random() - 0.5) * 0.3;
    const d = l.radio * (1.22 + Math.random() * 0.42);
    const r = 17 + Math.random() * 12;
    return {
      a, r, tam: 8, detras: true, t: -Math.random() * 0.65, color: COLORES[(i * 3) % COLORES.length],
      desde: { x: l.centro.x + Math.cos(a) * l.radio * 0.6, y: l.centro.y + Math.sin(a) * l.radio * 0.6 },
      hasta: { x: l.centro.x + Math.cos(a) * d, y: l.centro.y + Math.sin(a) * d }, x: l.centro.x, y: l.centro.y,
      ...unPegote(Math.random), dura: 2.6 + Math.random() * 0.4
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
      parche(ctx, circulo, r * 0.5, p.color, { dentro: 0.6 });
      ctx.restore();
      return;
    }
    const t = p.t - VUELA;
    const k = Math.min(1, t / 0.16);
    const crece = 0.35 + 0.65 * k + Math.sin(k * Math.PI) * 0.22;
    ctx.globalAlpha = Math.min(1, (p.dura - p.t) * 2);
    pegote(ctx, r, p, crece, k, 1 - (1 - Math.min(1, Math.max(0, t - 0.15) / 1.5)) ** 2);
    ctx.restore();
  }, 4200);
}

// Un relámpago (de largo r hacia arriba, el pie en 0 0), con sus dientes
const RELAMPAGO = [[-0.09, 0.06], [-0.015, -0.36], [-0.155, -0.4], [0.01, -0.74], [-0.065, -0.78], [0.07, -1], [0.06, -0.66], [0.13, -0.62], [0.07, -0.3], [0.15, -0.26], [0.11, 0.06]];
const RELAMPAGO_MEDIO = [[0.01, 0], [0.06, -0.3], [-0.045, -0.375], [0.045, -0.64], [0.05, -0.68], [-0.005, -0.765], [0.05, -0.9]];
function relampago(ctx, r) {
  ctx.beginPath();
  for (const [x, y] of RELAMPAGO) ctx.lineTo(x * r * 1.35, y * r);
  ctx.closePath();
}
// De tela, con su costura en zigzag por el medio
function rayoCosido(ctx, largo, color, borde) {
  const gordo = Math.max(12, largo * 0.13);
  parche(ctx, (c) => relampago(c, largo), gordo, color, { borde, coser: false });
  ctx.beginPath();
  for (const [x, y] of RELAMPAGO_MEDIO) ctx.lineTo(x * largo * 1.35, y * largo);
  ctx.lineJoin = "round";
  pespunte(ctx, color, gordo * 1.15);
}

// Relámpagos: salen de detrás de la rueda en tres tandas, de golpe, y parpadean (2026-12-23, pedido: sin las estrellitas
// que soltaban de la punta, que eso ya lo hace «Destellos shiny»)
function rayos(zona, { rueda = null } = {}) {
  const l = lienzoSobre(zona, rueda);
  const particulas = [];
  for (let tanda = 0; tanda < 3; tanda++) {
    const gira = Math.random() * 2;
    for (let i = 0; i < 7; i++) {
      const azul = i % 3 === 2;
      particulas.push({
        x: l.centro.x, y: l.centro.y, detras: true, siempreDetras: true, a: gira + (i / 7) * Math.PI * 2 + (Math.random() - 0.5) * 0.35,
        largo: l.radio * (0.62 + Math.random() * 0.4), lado: Math.random() < 0.5 ? -1 : 1, t: -tanda * 0.5 - Math.random() * 0.24,
        color: azul ? "#8fd6ff" : "#ffe14d", borde: azul ? "#2f7fb5" : "#b8860b", dura: 0.85
      });
    }
  }
  animar(l, particulas, (p, dt) => {
    p.t += dt;
    return p.t < p.dura;
  }, (ctx, p) => {
    if (p.t <= 0) return;
    ctx.save();
    // Un parpadeo suave al llegar y, luego, se va
    ctx.globalAlpha = Math.min(1, (p.dura - p.t) * 3.2) * (0.8 + 0.2 * Math.cos(Math.max(0, p.t - 0.16) * 34));
    ctx.translate(p.x, p.y);
    ctx.rotate(p.a + Math.PI / 2);
    ctx.translate(0, -l.radio * 0.94);
    ctx.scale(p.lado, 1);
    // Crece de golpe desde la rueda, pasándose un poco
    const k = Math.min(1, p.t / 0.15);
    rayoCosido(ctx, p.largo * (k + Math.sin(k * Math.PI) * 0.18), p.color, p.borde);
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

// La piedra con su cola de fuego, las dos cosidas (rumbo: hacia dónde va)
function meteorito(ctx, r, forma, rumbo, onda, giro) {
  ctx.save();
  ctx.rotate(rumbo);
  parche(ctx, colaDeFuego(4.4, 1.12, onda), r, "#e8432a", { dentro: "filo" });
  parche(ctx, colaDeFuego(3, 0.72, onda + 2), r, "#ff8a2b", { coser: false, canto: false });
  parche(ctx, colaDeFuego(2, 0.46, onda + 4), r, "#ffd84d", { coser: false, canto: false });
  ctx.restore();
  ctx.save();
  ctx.rotate(giro);
  parche(ctx, forma, r, "#86644f", { dentro: 0.76, canto: false });
  // Los cráteres
  ctx.fillStyle = "#5c4033";
  for (const [x, y, k] of [[-0.25, -0.2, 0.2], [0.3, 0.05, 0.14], [-0.05, 0.36, 0.12]]) {
    ctx.beginPath();
    ctx.arc(x * r, y * r, k * r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// Meteoritos: piedras ardiendo que salen disparadas hacia arriba, caen en arco con su cola de fuego y revientan
function meteoritos(zona, { rueda = null } = {}) {
  const l = lienzoSobre(zona, rueda);
  const radios = () => Array.from({ length: 9 }, () => 0.82 + Math.random() * 0.3);
  const particulas = Array.from({ length: 15 }, (_, i) => {
    const a = -Math.PI / 2 + (i / 14 - 0.5) * Math.PI * 1.2 + (Math.random() - 0.5) * 0.2;
    const r = 12 + Math.random() * 7;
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
      particulas.push({ trozo: true, x: p.x, y: p.y, vx: Math.cos(b) * v, vy: Math.sin(b) * v - 90, r: p.r * (0.34 + Math.random() * 0.2), forma: piedra(radios().slice(0, 6)), giro: 0, vgiro: (Math.random() - 0.5) * 14, vida: 0.75 + Math.random() * 0.3 });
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
        }, r * g, color, { coser: g === 1, canto: g === 1, dentro: 0.84 });
      }
      ctx.restore();
      return;
    }
    ctx.globalAlpha = p.trozo ? Math.min(1, p.vida * 3) : 1;
    if (p.trozo) {
      ctx.rotate(p.giro);
      parche(ctx, p.forma, p.r, "#86644f", { dentro: 0.62 });
    } else meteorito(ctx, p.r, p.forma, Math.atan2(p.vy, p.vx), p.onda, p.giro);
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
  const lanza = EFECTOS[id] || (MAS[id] && MAS[id].lanza);
  if (lanza) lanza(zona, { rueda });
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
  { id: "ruleta-sandia", es: "Sandía", en: "Watermelon", precio: 400,
    colores: ["#f2505c", "#ffd9d4", "#4fae4c", "#ff8a86", "#f0fad0", "#2f8a40"], aro: "#4fae4c", filo: "#f0fad0", luces: "#fff0b0" , puntero: "#f2505c",
    forma: { aro: "sandia", luz: "pepita", radioLuz: 93.4, tamanoLuz: 0.8, sinLuz: [[34, 86]] } },
  { id: "ruleta-caramelo", es: "Bastón de caramelo", en: "Candy cane", precio: 450,
    colores: ["#e8304a", "#ffffff", "#6fd0a0", "#ffffff", "#ff7a8a", "#ffffff"], aro: "#ffffff", filo: "#e0283e", luces: "#3fbf90" , puntero: "#e8304a",
    forma: { aro: "caramelo", luz: "caramelo" } },
  { id: "ruleta-arcoiris", es: "Arcoíris", en: "Rainbow", precio: 450,
    colores: ["#f2505a", "#ff9a3c", "#ffd84a", "#6cc85a", "#4ab8e8", "#a468d8"], aro: "#5a78dc", filo: "#ffffff", luces: "#fffbe0" , puntero: "#ffd84a",
    forma: { aro: "arcoiris", luz: "estrella", radioLuz: 91.6, tamanoLuz: 0.9, sinLuz: [[104, 256], [284, 312]] } },
  { id: "ruleta-costura", es: "Costurero", en: "Sewing box", precio: 550,
    colores: ["#ff9ac0", "#fff0d8", "#6accd0", "#ffd866", "#a890f0", "#ffb890"], aro: "#ffd866", filo: "#ffd8e8", luces: "#ffeef6" , puntero: "#e8434c",
    forma: { aro: "costura", luz: "boton", radioLuz: 91.4, tamanoLuz: 0.86, sinLuz: [[125, 294], [304, 325], [20, 54]] } },
  { id: "ruleta-pizza", es: "Pizza", en: "Pizza", precio: 550,
    colores: ["#ffd25e", "#e8553a", "#fff0c0", "#6fb04a", "#ffb13a", "#c93a2a"], aro: "#dd9c46", filo: "#ffd668", luces: "#ff5a45" , puntero: "#e8553a",
    forma: { aro: "pizza", luz: "pepperoni", radioLuz: 91.6 } },
  { id: "ruleta-ficha", es: "Ficha de casino", en: "Casino chip", precio: 600,
    colores: ["#d02a3a", "#fff6e4", "#2a2430", "#f2b83a", "#2f7a48", "#fff6e4"], aro: "#d02a3a", filo: "#ffe08a", luces: "#ffe48a" , puntero: "#f2b83a",
    forma: { aro: "ficha", luz: "bola", radioLuz: 92.4, tamanoLuz: 0.8, sinLuz: [[43, 47], [88, 92], [133, 137], [178, 182], [223, 227], [268, 272], [313, 317]] } },
  { id: "ruleta-donut", es: "Dónut", en: "Donut", precio: 600,
    colores: ["#ff8fb8", "#fff0d6", "#8fd8ff", "#ffe27a", "#c89bff", "#ffb07a"], aro: "#d9a066", filo: "#ff8fb8", luces: "#fff3a8" , puntero: "#ff8fb8",
    forma: { aro: "donut", luz: "estrella", radioLuz: 91, tamanoLuz: 0.9 } },
  { id: "ruleta-retro", es: "Retro", en: "Retro", precio: 600,
    colores: ["#9bbc0f", "#306230", "#8bac0f", "#0f380f", "#c4d86a", "#4a7a2a"], aro: "#0f380f", filo: "#9bbc0f", luces: "#2f5a1e" , puntero: "#8bac0f",
    forma: { aro: "pixel", luz: "pixel", radioLuz: 92.6, tamanoLuz: 0.42 } },
  { id: "ruleta-noche", es: "Noche estrellada", en: "Starry night", precio: 600,
    colores: ["#1f3f8f", "#f2c53d", "#3f74c8", "#16285f", "#8fc0ea", "#e8962c"], aro: "#16285f", filo: "#f2c53d", luces: "#fff6a8" , puntero: "#f2c53d",
    forma: { aro: "nocturna", luz: "estrella", tamanoLuz: 0.72, sinLuz: [[102, 142], [222, 294], [306, 342]] } },
  { id: "ruleta-reloj", es: "Reloj antiguo", en: "Antique clock", precio: 600,
    colores: ["#f3e6c8", "#1f2f4d", "#c9962f", "#7a2030", "#e0cfa4", "#34507a"], aro: "#c08c30", filo: "#e8c060", luces: "#e09a24" , puntero: "#34507a",
    forma: { aro: "reloj", luz: "rombo" } },
  { id: "ruleta-fosil", es: "Yacimiento fósil", en: "Fossil dig", precio: 600,
    colores: ["#e8b46a", "#8a4f2c", "#fbeccb", "#c9773f", "#4f8f7c", "#e09a4a"], aro: "#c98a54", filo: "#f6dca8", luces: "#ffb02e" , puntero: "#ffb02e",
    forma: { aro: "fosil", luz: "ambar", radioLuz: 99.6, tamanoLuz: 0.75, sinLuz: [[27, 47]] } },
  { id: "ruleta-neon", es: "Neón", en: "Neon", precio: 700,
    colores: ["#ff3fc0", "#2a1a5e", "#1fe8ff", "#3a1a6e", "#ffe23a", "#1c2a6e"], aro: "#140b2a", filo: "#1fe8ff", luces: "#ffffff" , puntero: "#ff3fc0",
    forma: { aro: "neon", luz: "rombo", tamanoLuz: 0.62 } },
  { id: "ruleta-kecleon", es: "Kecleon escondido", en: "Hidden Kecleon", precio: 700,
    colores: ["#a4e06a", "#fff4b8", "#e0567c", "#6fb04a", "#ffd75a", "#d8f8a8"], aro: "#a4e06a", filo: "#d8f8a8", luces: "#fff0a8" , puntero: "#e0567c",
    forma: { aro: "kecleon", luz: "rombo", radioLuz: 88.4, tamanoLuz: 0.54, sinLuz: [[274, 292], [298, 334], [338, 356], [96, 114], [156, 174]] } },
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
  { id: "ruleta-farolillos", es: "Noche de farolillos", en: "Lantern night", precio: 800,
    colores: ["#e8402f", "#2a1f5e", "#ffb03a", "#4a2a80", "#ff8ab0", "#fff0c4"], aro: "#a81e34", filo: "#ffcf5a", luces: "#ffe9a0" , puntero: "#ffb03a",
    forma: { aro: "farolillos", luz: "bola", radioLuz: 92.2, tamanoLuz: 0.72 } },
  { id: "ruleta-gatito", es: "Gatito", en: "Kitten", precio: 900,
    colores: ["#f4a552", "#fff5e8", "#ff9fa6", "#ffd98a", "#c96a20", "#ffe3cc"], aro: "#f4a552", filo: "#ffe0b8", luces: "#fff5e8" , puntero: "#ff7f9c",
    forma: { aro: "gatito", luz: "huella", radioLuz: 93, tamanoLuz: 0.9, sinLuz: [[155, 179], [186, 210]] } },
  { id: "ruleta-meowstic", es: "Dúo Meowstic", en: "Meowstic duo", precio: 900,
    colores: ["#3f62b4", "#fbfaff", "#f06ac0", "#8a6cf0", "#8ae0f8", "#4a2f90"], aro: "#33206a", filo: "#ff9ae0", luces: "#ffffff" , puntero: "#ff6ac8",
    forma: { aro: "meowstic", luz: "rombo", radioLuz: 92.1, tamanoLuz: 0.66 } },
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
    forma: { aro: "koi", luz: "loto", radioLuz: 97, tamanoLuz: 0.85, sinLuz: [[194, 222]] } },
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
    forma: { aro: "tren", luz: "farol", sinLuz: [[26, 68]] } },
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

// Lo de alrededor de la rueda, según el efecto: sus mismas piezas, dibujadas con el lápiz de SVG (2026-12-23: antes era
// una copia aparte de cada una, sin coser). pinta(i): la de cada sitio; van a mitad de tamaño
const SITIOS = [[16, 19], [104, 18], [12, 54], [108, 56], [19, 87], [101, 86], [42, 9], [80, 8]];
const MINIS = {
  "efecto-confeti": (c, pon, azar, fuera) => {
    for (let i = 0; i < 22; i++) pon(...fuera(), 0.5, azar() * 3, () => papelito(c, 13 + azar() * 5, 9, 9, COLORES[i % 7]));
  },
  "efecto-estrellas": (c, pon, azar) => {
    SITIOS.forEach(([x, y], i) => pon(x, y, 0.5, azar() - 0.5, () => parche(c, estrella, i > 5 ? 11 : 17, i % 2 ? "#ffd23f" : "#ffb84d", { dentro: 0.6 })));
  },
  "efecto-pokeballs": (c, pon, azar) => SITIOS.forEach(([x, y], i) => pon(x, y, 0.5, azar() * 2 - 1, () => pokeball(c, i > 5 ? 11 : 16))),
  "efecto-burbujas": (c, pon) => [...SITIOS, [27, 35], [94, 34], [30, 76], [92, 74]].forEach(([x, y], i) => pon(x, y, 0.5, 0, () => burbuja(c, i > 7 ? 7 : i > 5 ? 11 : 15))),
  "efecto-monedas": (c, pon, azar) => SITIOS.forEach(([x, y], i) => pon(x, y, 0.5, azar() - 0.5, () => moneda(c, i > 5 ? 12 : 16, [0.3, 0.9, 1.2, 0.2, 0.7, 0.1, 0.4, 1][i]))),
  "efecto-chispas": (c, pon, azar) => {
    pon(CX, CY, 0.4, 0, () => hilvanCaliente(c, 92, 0.7, 0.2));
    // El chorro, desde arriba hacia la derecha, y las ramitas del final
    for (let i = 0; i < 15; i++) {
      const a = -0.95 + i * 0.105;
      const d = 9 + ((i * 7) % 5) * 7.5;
      const [x, y] = [CX + 5 + Math.cos(a) * d * 1.25, CY - 39 + Math.sin(a) * d * 0.75 + (d * d) / 190];
      if (Math.hypot(x - CX, y - CY) < 40 || y < 4) continue;
      pon(x, y, 0.5, a + d / 70, () => (d > 32 ? ramitas(c, 13, 0.9, "#ffa52e") : puntadaCaliente(c, 15 + azar() * 6, 3.4, CALIENTES[Math.min(3, Math.floor(d / 11))])));
    }
    for (const g of [100, 135, 170, 205, 240, 275, 310, 340]) {
      const q = (g * Math.PI) / 180;
      pon(CX + Math.sin(q) * 44, CY - Math.cos(q) * 44, 0.5, q - 0.35, () => puntadaCaliente(c, 15, 3.2, CALIENTES[(g / 5) % 4 | 0]));
    }
  },
  "efecto-arcoiris": (c, pon) => {
    pon(CX, CY, 0.4, 0, () => arcoirisDeTela(c, 0, 0, 92, 6.2, Math.PI * 2));
    for (const lado of [-1, 1]) pon(CX + lado * 44, CY + 3, 0.5, 0, () => nube(c, 14));
  },
  "efecto-petalos": (c, pon, azar) => {
    SITIOS.forEach(([x, y], i) => pon(x, y, 0.5, azar() * 6, () => (i === 0 || i === 3 || i === 4 ? florDeCerezo(c, 19, "#ffb4cc") : parche(c, petalo, 13, i % 2 ? "#ffc8d8" : "#ff9fbf", { borde: "#c4507a", dentro: 0.58 }))));
    for (const [x, y] of [[29, 33], [92, 35], [32, 80], [90, 76]]) pon(x, y, 0.5, azar() * 6, () => parche(c, petalo, 11, "#ffb4cc", { borde: "#c4507a", dentro: 0.58 }));
  },
  "efecto-corazones": (c, pon, azar) => SITIOS.forEach(([x, y], i) => pon(x, y, 0.5, azar() - 0.5, () => parche(c, corazon, i > 5 ? 10 : 15, i % 2 ? "#ff4d7a" : "#ff7aa8", { dentro: 0.6 }))),
  "efecto-nieve": (c, pon, azar) => [...SITIOS, [27, 35], [94, 34], [30, 76], [92, 74]].forEach(([x, y], i) => pon(x, y, 0.5, azar(), () => copoCosido(c, i > 7 ? 7 : i > 5 ? 10 : 15))),
  "efecto-huevos": (c, pon) => {
    [[17, 24, 18, -0.2, 0], [103, 22, 17, 0.2, 1], [15, 80, 17, 0.15, 1], [105, 80, 18, -0.1, 0]].forEach(([x, y, r, giro, grieta]) => pon(x, y, 0.5, giro, () => huevoEntero(c, r, grieta)));
    [[78, 9], [88, 5], [42, 8]].forEach(([x, y], i) => pon(x, y, 0.5, i, () => parche(c, estrella, 8, ["#ffd23f", "#8fd8ff", "#ff9fbf"][i], { dentro: 0.6 })));
  },
  "efecto-notas": (c, pon) => SITIOS.forEach(([x, y], i) => pon(x - (i % 2 ? 4 : 1), y + 6, 0.5, (i % 3) * 0.2 - 0.2, () => nota(c, i > 5 ? 7 : 10, i % 2 === 1, COLORES[(i * 2) % 7]))),
  "efecto-shiny": (c, pon, azar) => SITIOS.forEach(([x, y], i) => pon(x, y, 0.5, azar() * 0.6, () => parche(c, destello, i > 5 ? 12 : 20, ["#fff38a", "#9fe4ff", "#ffb3e6"][i % 3], { dentro: 0.6 }))),
  "efecto-onda": (c, pon) => pon(CX, CY, 0.4, 0, () => ["#ff7ad9", "#a77dff", "#4db8ff"].forEach((color, i) => anillo(c, 138 - i * 19, 7 + i * 2.4, color))),
  "efecto-globos": (c, pon) => [[16, 16], [104, 15], [11, 52], [109, 53], [24, 76], [97, 76]].forEach(([x, y], i) => pon(x, y, 0.5, (i % 2 ? 1 : -1) * 0.12, () => globoConCuerda(c, i > 3 ? 13 : 16, COLORES[(i * 2) % 7], i))),
  "efecto-mariposas": (c, pon) => SITIOS.slice(0, 7).forEach(([x, y], i) => pon(x, y, 0.5, (i % 2 ? 1 : -1) * 0.35, () => mariposa(c, i > 5 ? 12 : 17, ["#ffb84d", "#4db8ff", "#ff7ad9", "#a77dff"][i % 4], 1))),
  "efecto-hojas": (c, pon) => {
    // El remolino: hojas dando la vuelta alrededor de la rueda, cada vez más lejos
    for (let i = 0; i < 13; i++) {
      const a = -Math.PI / 2 + i * 0.5;
      const d = RADIO + 11 + i * 0.75;
      pon(CX + Math.cos(a) * d, CY + Math.sin(a) * d, 0.5, a + Math.PI, () => hojaCosida(c, 10 + (i % 3), ["#e8662a", "#f2a531", "#c8402a", "#9bc53d", "#e0891e"][i % 5]));
    }
  },
  "efecto-palomitas": (c, pon, azar) => {
    SITIOS.forEach(([x, y], i) => pon(x, y, 0.5, azar() * 6, () => palomita(c, i > 5 ? 9 : 13)));
    for (const [x, y] of [[29, 33], [92, 35], [32, 80], [90, 76]]) pon(x, y, 0.5, azar() * 6, () => parche(c, grano, 8, "#f2a93b", { dentro: 0.6 }));
  },
  "efecto-cartas": (c, pon) => [[17, 22, -0.4], [40, 10, -0.15], [82, 10, 0.2], [104, 24, 0.5], [12, 60, 0.2], [108, 62, -0.28], [23, 87, 0.5], [98, 87, -0.5]]
    .forEach(([x, y, giro], i) => pon(x, y, 0.5, giro, () => carta(c, i === 1 || i === 2 ? 14 : 18, PALOS[i % 4], [1, 4, 7].includes(i) ? (i === 4 ? "#3f6fd0" : "#c8343f") : null))),
  "efecto-serpentinas": (c, pon) => [-76, -48, -18, 14, 44, 74, 112, -114].forEach((g, i) => pon(CX, CY, 0.5, 0, () => {
    // Las cintas, saliendo de detrás de la rueda, rizadas
    const a = ((g - 90) * Math.PI) / 180;
    const trazar = () => {
      c.beginPath();
      for (let k = 0; k < 34; k++) {
        const d = 78 + k * (Math.abs(g) > 100 ? 1 : 1.24) + Math.cos(k * 0.62 + i) * 6;
        const onda = Math.sin(k * 0.62 + i) * 6;
        c.lineTo(Math.cos(a) * d - Math.sin(a) * onda, Math.sin(a) * d + Math.cos(a) * onda);
      }
    };
    hilo(c, trazar, COLORES[i % 7], 4.6);
    trazar();
    pespunte(c, COLORES[i % 7], 13);
  })),
  "efecto-fantasmas": (c, pon) => [[17, 20, 20, -0.17, "#f6f2ff"], [103, 19, 21, 0.17, "#dccbff"], [12, 55, 14, 0.1, "#ffd9ec"], [108, 55, 14, -0.1, "#c9f4e4"], [21, 86, 18, 0.14, "#c9f4e4"], [100, 86, 19, -0.14, "#ffd9ec"]].forEach(([x, y, r, giro, color], i) => pon(x, y, 0.5, giro, () => fantasma(c, r, color, i, i % 3 === 0))),
  "efecto-murcielagos": (c, pon) => [[18, 20, 14, -0.2], [102, 18, 14, 0.24], [13, 56, 10, 0.17], [108, 55, 10, -0.17], [20, 86, 13, 0.14], [100, 87, 13, -0.2]].forEach(([x, y, r, giro], i) => pon(x, y, 0.5, giro, () => murcielago(c, r, ["#8a63d2", "#a77dff", "#6f5bb8"][i % 3], 0.5))),
  "efecto-aviones": (c, pon) => {
    [["M27 29C18 22 10 30 14 36C19 43 28 32 22 22", 18, 14, -2, -1, "#ffffff"], ["M92 27C98 17 108 22 105 29C101 37 92 25 99 14", 102, 11, -0.9, 1, "#ffe9a8"], ["M29 72C22 76 20 80 18 83", 15, 88, 2.2, -1, "#ffd3e0"], ["M91 74C97 77 100 80 103 82", 107, 87, 0.7, 1, "#cfe6ff"]].forEach(([estela, x, y, giro, lado, color]) => {
      const puntos = estela.match(/-?[\d.]+/g).map(Number);
      pon(0, 0, 1, 0, () => hilo(c, () => {
        c.beginPath();
        c.moveTo(puntos[0], puntos[1]);
        for (let i = 2; i < puntos.length; i += 6) c.bezierCurveTo(...puntos.slice(i, i + 6));
      }, "#a9cbf0", 1, { borde: "#4f78a6", canto: false, raya: [1.6, 2.2] }));
      pon(x, y, 0.5, giro, () => { c.scale(1, lado); avion(c, 15, color); });
    });
  },
  "efecto-pintura": (c, pon, azar) => [[17, 20, 15], [44, 8, 8], [102, 18, 16], [109, 54, 11], [11, 58, 11], [23, 84, 14], [98, 82, 15]].forEach(([x, y, r], i) => pon(x, y, 0.5, 0, () => pegote(c, r, { ...unPegote(azar), color: COLORES[(i * 3) % 7] }, 1, 1, 0.75))),
  "efecto-rayos": (c, pon) => [-128, -82, -46, -14, 22, 52, 86, 130].forEach((g, i) => pon(CX, CY, 0.5, (g * Math.PI) / 180, () => {
    const azul = i % 3 === 2;
    c.translate(0, -72);
    rayoCosido(c, [38, 44, 42, 32, 33, 44, 44, 38][i], azul ? "#8fd6ff" : "#ffe14d", azul ? "#2f7fb5" : "#b8860b");
  })),
  "efecto-meteoritos": (c, pon) => [[18, 26, 12, -2.2], [102, 23, 13, -0.9], [14, 80, 11, 2.1], [106, 82, 12, 1.1]].forEach(([x, y, r, rumbo], i) => pon(x, y, 0.5, 0, () => meteorito(c, r, piedra([1, 0.86, 1.06, 0.9, 1.02, 0.84, 1.05, 0.92, 0.98]), rumbo, i, i))),
  "efecto-fuegos": (c, pon) => [[17, 19, ["#ff7ad9", "#ffffff"]], [103, 18, ["#4db8ff", "#ffe14d"]], [104, 84, ["#ffb84d", "#ff5a5a"]], [16, 84, ["#5fd068", "#ffe14d"]]].forEach(([x, y, colores]) => pon(x, y, 0.4, 0, () => florDeFuego(c, 42, 0.16, 0.92, colores)))
};

function decoradoSVG(id) {
  const c = lapizSVG();
  const azar = azarFijo(id);
  const fuera = () => {
    // Un punto que no caiga encima de la rueda
    for (let intento = 0; intento < 200; intento++) {
      const x = 5 + azar() * (ANCHO - 10);
      const y = 5 + azar() * (ALTO - 10);
      if (Math.hypot(x - CX, y - CY) > RADIO + 12) return [x, y];
    }
    return [6, 6];
  };
  // Algo en su sitio, a su tamaño y girado
  const pon = (x, y, escala, giro, pinta) => {
    c.save();
    c.translate(x, y);
    c.rotate(giro);
    c.scale(escala, escala);
    pinta();
    c.restore();
  };
  pon.dentro = (x, y, giro, pinta) => pon(x, y, 1, giro, pinta);
  const mini = MINIS[id] || (MAS[id] && MAS[id].mini);
  if (mini) mini(c, pon, azar, fuera);
  return c.svg();
}

// diseno: id de DISENOS_RULETA ("" la clásica); efecto: id de EFECTOS_RULETA ("" ninguno)
export function miniaturaRuleta(diseno = "", efecto = "") {
  // Lo que sale de detrás de la rueda y se queda pegado a ella, detrás; lo demás, delante
  const detras = ["efecto-arcoiris", "efecto-chispas", "efecto-meteoritos"].includes(efecto) || Boolean(MAS[efecto] && MAS[efecto].detras);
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
