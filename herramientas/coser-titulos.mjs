// Los dibujos que asoman de los títulos (img/titulos), cosidos como su tarjeta: puntadas de satén y una costura a rayas con el
// hilo de la tarjeta (--placa-hilo), por dentro del borde en las zonas anchas y por el centro en las estrechas. Mira cada dibujo
// como se ve, en una cuadrícula, y lo que se mueve por separado lo cose por separado. No redibuja nada: lo que pone lleva
// «data-hilo» (y «data-sinhilo» las rayas de antes que la costura sustituye, escondidas), así que se quita igual de fácil.
//
//   node herramientas/coser-titulos.mjs              → los cose todos (si ya lo estaban, los descose y los vuelve a coser)
//   node herramientas/coser-titulos.mjs cola-mew     → solo esos
//   node herramientas/coser-titulos.mjs --quitar     → los deja como estaban, byte a byte
//
// Para retocar un dibujo a mano: quitar, cambiarlo y volver a coser. Uno nuevo: añadirlo a DIBUJOS.
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

/* ---------- Los dibujos, por su escala ----------
   Cuántos em mide en el título una unidad del dibujo: así el hilo sale igual de grueso en todos. No están los del fondo de la
   tarjeta (ya llevan encima su --hilo-satin-placa) ni lo que no es tela: niebla, agua, vapor, nieve, hielo, la pintura de Baddie... */
const DIBUJOS = [
  [0.0425, `abanico-dialga ala-charizard ala-hooh ala-lugia ala-lugia-izquierda ala-lunala ala-moltres ala-oro ala-palkia ala-palkia-perla ala-plata ala-real
    ala-reshiram ala-yveltal ala-zapdos ala-zekrom aleta-dialga amplificador antena-miraidon antorcha astas-xerneas bandera-rota bandolera-llena
    bola-bronce bola-dorada bola-fuego bola-plata bolsa-boutique bota-monte calavera-corona calendario-racha carrito-lleno casco-motero casco-obra
    cazamariposas cinta-concurso cola-dragon cola-eevee cola-espeon cola-flareon cola-glaceon cola-groudon cola-hooh cola-jolteon cola-kyogre cola-leafeon
    cola-mew cola-mewtwo cola-mimikyu cola-pikachu cola-sylveon cola-umbreon cola-vaporeon concha-canta copa-platino corazon-intocable cresta-articuno
    cresta-koraidon cristales-fila cristales-hielo cristales-pico cubone-llora cuchara-der cuchara-izq cuerpo-rayquaza-abajo cuerpo-rayquaza-arriba
    cuervo-luna destellos-plata escudo-pokedex esquis estrella-fugaz estrellas-titilan fantasma-torre filos-zacian frasco-hadas gengar-asoma geoda
    globo-terraqueo gorra gorro-nieve guitarra-electrica huella-gemas laurel-der laurel-izq lazo-grande llama-racha luna-estrellas lupa-sello maceta-brote
    mano-oro martillo-forja melena-punta melena-solgaleo mimikyu-asoma nido noria nudo-cinturon olla-curri orejas-mew orejas-pikachu pebetero pico
    piolet-cuerda piramides placas-zamazenta puntos-suspensivos ramita-brota regadera rocket-r saco-botin salvavidas shiny-1 shiny-2 sol-alba
    sombrero-serena tique-largo tirita tubo-clon tubo-escape ultima-pieza varita vasija-pala yunque`],
  [0.048, `arceus bola-espejos bolas-caidas cabeza-dragon calavera campana cana-pescar cima corazon-der corazon-izq mochila noria-pie pokedex-lente trebol-suerte
    vela`],
  [0.037, `barra-ps cola-rayquaza corona huevo impacto maleta-viaje mariposa-huida masterball pico-tetera`],
  [0.054, `confeti corriente-gracidea fichas pelos-psyduck tablas`],
  [0.062, `ciudad gemas hojas-arce monedas-caen`],
  [0.023, `cintas-jirachi flor-gracidea timon-dhelmise velas-proa`],
  [0.0066, `regirock regice registeel`],
  [0.032, `asa-tetera cuerno`],
  [0.027, `campana-viga tapa-polteageist`],
  [0.0087, `giratina`],
  [0.019, `cabeza-jirachi`],
  [0.1, `pixel-ball`],
];
// Solo con el satén: los pequeños del fondo de la tarjeta y los que ya van llenos de rayas por dentro
// El ala de Giratina se queda como en la primera tanda: con un satén fino y sin la costura clara, que era demasiado (pedido, 2026-12-23).
// Si ya está cosida, no se toca (si se descose, recuperarla del historial de git: al volver a coserla, el satén sale más grueso)
const SE_QUEDA = new Set(["giratina"]);
const SIN_COSTURA = new Set(["giratina", "regirock", "regice", "registeel", "ciudad", "gemas", "hojas-arce", "monedas-caen", "confeti", "tablas", "tique-largo", "vela"]);
const A_PUNTO_DE_CRUZ = new Set(["pixel-ball"]);
const MECHONES = new Set(["pelos-psyduck"]);   // (trazos negros que también llevan hilo)
const PESPUNTE = { "bola-espejos": "#f4f8ff" };   // (la costura, sobre las líneas que ya tiene)
const A_MANO = {   // (donde no cabe la costura, puesta a mano)
  "cola-rayquaza": `<path d="M0 30L2.3 31.6L4.6 33.2L6.9 34.8L9.2 36.3L11.6 37.8L14 39.2L16.4 40.7L18.8 42L21.4 43.2L24 44L26.8 44.2L29.6 44L32.3 43.3L34.8 42.1L37 40.3L38.6 38L39.9 35.5L41 33L41.8 30.3L42.3 27.5L42.6 24.8L43 22" fill="none" stroke="#fff" stroke-opacity=".34" stroke-width="6.4" stroke-dasharray="1.1 2.7"/><path d="M0.4 34.3L2.8 35.8L5.2 37.3L7.6 38.8L10.1 40.3L12.6 41.6L15 43L17.6 44.4L20.5 45.6L23.7 46.4L26.9 46.5L30 46.2L33 45.3L35.9 43.8L38.4 41.5L40.2 38.9L41.5 36.3L42.5 33.5L43.3 30.6L43.7 27.8L44 24.9L44.2 22.2" fill="none" stroke="#e6ffb0" stroke-width="1.9" stroke-dasharray="4.2 2.7"/><path d="M45.6 20.2L55 9.6L49 10M40.4 20L34 10.8L40.6 9.6" fill="none" stroke="#fff3d6" stroke-width="1.7" stroke-dasharray="3.4 2.2"/>`,
};

/* ---------- Medidas, en em ---------- */
const CELDA = 0.018;   // la cuadrícula en la que se mira cada dibujo
const SATEN = { paso: 0.165, grueso: 0.055, minimo: 0.03 };
const COSTURA = { grueso: 0.078, raya: 0.18, hueco: 0.12, dentro: 0.115, ancha: 0.19, estrecha: 0.05, minimo: 0.28, detalle: 0.45 };

/* ---------- Colores ---------- */
const NOMBRES = { white: "#ffffff", black: "#000000", red: "#ff0000", gold: "#ffd700" };
function rgb(c) {
  c = NOMBRES[c] || c;
  let g = /^#([0-9a-f]{3})$/i.exec(c);
  if (g) return [...g[1]].map((x) => parseInt(x + x, 16));
  g = /^#([0-9a-f]{6})/i.exec(c);
  if (g) return [0, 2, 4].map((i) => parseInt(g[1].slice(i, i + 2), 16));
  g = /^rgba?\(([^)]+)\)/.exec(c);
  return g ? g[1].split(/[ ,/]+/).slice(0, 3).map(Number) : null;
}
const hex = (c) => "#" + c.map((x) => Math.round(Math.max(0, Math.min(255, x))).toString(16).padStart(2, "0")).join("");
const mezcla = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t);
const luz = (c) => (0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]) / 255;

// Un color, más oscuro sin perder su tono (con negro, el amarillo se iba a verde y el blanco, a gris sucio)
function oscuro(c, cuanto = 1) {
  const [r, g, b] = c, w = Math.max(-1, Math.min(1, (r - b) / 110));
  const f = g > r + 25 && g > b + 10 ? [0.42, 0.64, 0.46] : w > 0 ? [0.62 + 0.1 * w, 0.6 - 0.12 * w, 0.72 - 0.42 * w] : [0.58 + 0.2 * w, 0.62 + 0.04 * w, 0.8 - 0.02 * w];
  return c.map((x, i) => x * (1 - (1 - f[i]) * cuanto));
}
// La costura: hilo claro (a medias, el de la tarjeta) sobre lo oscuro y más oscuro que la pieza sobre lo claro
function hiloPara(col, tarjeta) {
  if (luz(col) > 0.6) return oscuro(col, 1.12);
  const propio = mezcla(col, [255, 250, 236], 0.76), h = tarjeta && rgb(tarjeta);
  return h && luz(h) - luz(col) > 0.24 ? mezcla(propio, h, 0.5) : propio;
}
// El satén: [color, opacidad]
function satenPara(col) {
  const l = luz(col);
  if (l > 0.6) return [hex(oscuro(col)), l > 0.85 ? 0.4 : 0.48];
  return ["#ffffff", l < 0.16 ? 0.17 : 0.28];
}

/* ---------- Geometría ---------- */
const UNO = [1, 0, 0, 1, 0, 0];
const por = (m, n) => [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3], m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]];
const lleva = (m, [x, y]) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
const escala = (m) => Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2]));
function matriz(t) {
  let m = UNO;
  for (const [, f, v] of (t || "").matchAll(/(\w+)\(([^)]*)\)/g)) {
    const n = v.trim().split(/[\s,]+/).map(Number), g = n[0] * Math.PI / 180;
    if (f === "translate") m = por(m, [1, 0, 0, 1, n[0], n[1] || 0]);
    if (f === "scale") m = por(m, [n[0], 0, 0, n[1] ?? n[0], 0, 0]);
    if (f === "matrix") m = por(m, n);
    if (f === "rotate") m = por(por(por(m, [1, 0, 0, 1, n[1] || 0, n[2] || 0]), [Math.cos(g), Math.sin(g), -Math.sin(g), Math.cos(g), 0, 0]), [1, 0, 0, 1, -(n[1] || 0), -(n[2] || 0)]);
  }
  return m;
}

// Un «d» → lista de trazados { p: [[x,y]...], cerrado }
function aplanar(d, paso) {
  const t = d.match(/[a-zA-Z]|-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?/g) || [];
  const o = [];
  let i = 0, c = "", x = 0, y = 0, sx = 0, sy = 0, cx = 0, cy = 0, ant = "", s = null;
  const n = () => parseFloat(t[i++]);
  const pon = (a, b) => { x = a; y = b; if (!s) { s = { p: [[sx, sy]], cerrado: false }; o.push(s); } s.p.push([a, b]); };
  const curva = (f, largo) => { const k = Math.max(3, Math.min(60, Math.ceil(largo / paso))); for (let j = 1; j <= k; j++) pon(...f(j / k)); };
  while (i < t.length) {
    if (/[a-zA-Z]/.test(t[i])) c = t[i++]; else if (c === "M") c = "L"; else if (c === "m") c = "l";
    const r = c === c.toLowerCase(), C = c.toUpperCase(), bx = r ? x : 0, by = r ? y : 0;
    if (C === "M") { x = bx + n(); y = by + n(); sx = x; sy = y; s = { p: [[x, y]], cerrado: false }; o.push(s); }
    else if (C === "L") pon(bx + n(), by + n());
    else if (C === "H") pon(bx + n(), y);
    else if (C === "V") pon(x, by + n());
    else if (C === "C" || C === "S") {
      const x0 = x, y0 = y; let x1, y1;
      if (C === "C") { x1 = bx + n(); y1 = by + n(); } else { const v = /[CS]/i.test(ant); x1 = v ? 2 * x - cx : x; y1 = v ? 2 * y - cy : y; }
      const x2 = bx + n(), y2 = by + n(), x3 = bx + n(), y3 = by + n();
      curva((k) => { const q = 1 - k; return [q * q * q * x0 + 3 * q * q * k * x1 + 3 * q * k * k * x2 + k * k * k * x3, q * q * q * y0 + 3 * q * q * k * y1 + 3 * q * k * k * y2 + k * k * k * y3]; },
        Math.hypot(x1 - x0, y1 - y0) + Math.hypot(x2 - x1, y2 - y1) + Math.hypot(x3 - x2, y3 - y2));
      cx = x2; cy = y2;
    } else if (C === "Q" || C === "T") {
      const x0 = x, y0 = y; let x1, y1;
      if (C === "Q") { x1 = bx + n(); y1 = by + n(); } else { const v = /[QT]/i.test(ant); x1 = v ? 2 * x - cx : x; y1 = v ? 2 * y - cy : y; }
      const x3 = bx + n(), y3 = by + n();
      curva((k) => { const q = 1 - k; return [q * q * x0 + 2 * q * k * x1 + k * k * x3, q * q * y0 + 2 * q * k * y1 + k * k * y3]; }, Math.hypot(x1 - x0, y1 - y0) + Math.hypot(x3 - x1, y3 - y1));
      cx = x1; cy = y1;
    } else if (C === "A") {
      let rx = Math.abs(n()), ry = Math.abs(n());
      const g = n() * Math.PI / 180, fa = n(), fs = n(), x0 = x, y0 = y, x3 = bx + n(), y3 = by + n();
      if (!rx || !ry || (x0 === x3 && y0 === y3)) { pon(x3, y3); ant = c; continue; }
      const co = Math.cos(g), se = Math.sin(g), dx = (x0 - x3) / 2, dy = (y0 - y3) / 2, u = co * dx + se * dy, v = -se * dx + co * dy;
      const la = (u * u) / (rx * rx) + (v * v) / (ry * ry);
      if (la > 1) { rx *= Math.sqrt(la); ry *= Math.sqrt(la); }
      const q = (fa === fs ? -1 : 1) * Math.sqrt(Math.max(0, (rx * rx * ry * ry - rx * rx * v * v - ry * ry * u * u) / (rx * rx * v * v + ry * ry * u * u)));
      const ux = q * rx * v / ry, vy = -q * ry * u / rx, mx = co * ux - se * vy + (x0 + x3) / 2, my = se * ux + co * vy + (y0 + y3) / 2;
      const a0 = Math.atan2((v - vy) / ry, (u - ux) / rx);
      let da = Math.atan2((-v - vy) / ry, (-u - ux) / rx) - a0;
      if (fs && da < 0) da += 2 * Math.PI;
      if (!fs && da > 0) da -= 2 * Math.PI;
      curva((k) => { const a = a0 + da * k, e = rx * Math.cos(a), f = ry * Math.sin(a); return [mx + co * e - se * f, my + se * e + co * f]; }, Math.abs(da) * Math.max(rx, ry));
    } else if (C === "Z") { if (s) s.cerrado = true; x = sx; y = sy; s = null; }
    else throw new Error("orden rara en un trazo: " + c);
    ant = c;
  }
  return o.filter((q) => q.p.length > 1);
}

const FORMAS = new Set(["path", "circle", "ellipse", "rect", "polygon", "polyline", "line"]);
function contorno({ t, a }, paso) {
  const v = (k, x = 0) => (a[k] === undefined ? x : parseFloat(a[k]));
  if (t === "path") return a.d ? aplanar(a.d, paso) : [];
  if (t === "circle" || t === "ellipse") {
    const rx = v(t === "circle" ? "r" : "rx"), ry = v(t === "circle" ? "r" : "ry"), k = Math.max(16, Math.min(90, Math.ceil(6.3 * Math.max(rx, ry) / paso)));
    return [{ cerrado: true, p: Array.from({ length: k }, (_, i) => [v("cx") + rx * Math.cos(2 * Math.PI * i / k), v("cy") + ry * Math.sin(2 * Math.PI * i / k)]) }];
  }
  if (t === "line") return [{ cerrado: false, p: [[v("x1"), v("y1")], [v("x2"), v("y2")]] }];
  if (t === "polygon" || t === "polyline") {
    const n = a.points.trim().split(/[\s,]+/).map(Number), p = [];
    for (let i = 0; i + 1 < n.length; i += 2) p.push([n[i], n[i + 1]]);
    return [{ cerrado: t === "polygon", p }];
  }
  const x = v("x"), y = v("y"), w = v("width"), h = v("height"), r = Math.min(v("rx", v("ry")), w / 2, h / 2);
  return aplanar(r ? `M${x + r} ${y} H${x + w - r} A${r} ${r} 0 0 1 ${x + w} ${y + r} V${y + h - r} A${r} ${r} 0 0 1 ${x + w - r} ${y + h} H${x + r} A${r} ${r} 0 0 1 ${x} ${y + h - r} V${y + r} A${r} ${r} 0 0 1 ${x + r} ${y} Z` : `M${x} ${y} H${x + w} V${y + h} H${x} Z`, paso);
}

// Hacia dónde se alarga una pieza y cuánto (1: nada)
function eje(puntos) {
  let mx = 0, my = 0, a = 0, b = 0, c = 0;
  for (const [x, y] of puntos) { mx += x / puntos.length; my += y / puntos.length; }
  for (const [x, y] of puntos) { a += (x - mx) ** 2; b += (x - mx) * (y - my); c += (y - my) ** 2; }
  const m = (a + c) / 2, r = Math.hypot((a - c) / 2, b);
  return { angulo: Math.atan2(2 * b, a - c) / 2, largo: Math.sqrt((m + r) / Math.max(1e-6, m - r)) };
}
function podar(p, tol) {
  if (p.length < 3) return p;
  const a = p[0], b = p[p.length - 1], dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy;
  let m = 0, i = 0;
  for (let j = 1; j < p.length - 1; j++) {
    const t = l ? Math.max(0, Math.min(1, ((p[j][0] - a[0]) * dx + (p[j][1] - a[1]) * dy) / l)) : 0, d = Math.hypot(p[j][0] - a[0] - t * dx, p[j][1] - a[1] - t * dy);
    if (d > m) { m = d; i = j; }
  }
  return m <= tol ? [a, b] : [...podar(p.slice(0, i + 1), tol).slice(0, -1), ...podar(p.slice(i), tol)];
}
const medir = (p) => { let l = 0; for (let i = 1; i < p.length; i++) l += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); return l; };
function suavizar(p, r, cerrado) {
  const n = p.length;
  return p.map((c, i) => {
    let x = 0, y = 0, k = 0; const m = cerrado ? r : Math.min(r, i, n - 1 - i);
    for (let j = -m; j <= m; j++) { const q = p[(i + j + n) % n]; x += q[0]; y += q[1]; k++; }
    return [x / k, y / k];
  });
}

/* ---------- La cuadrícula ---------- */
class Hoja {
  constructor(caja, celda) {
    this.c = celda; this.x0 = caja[0] - 3 * celda; this.y0 = caja[1] - 3 * celda;
    this.w = Math.ceil((caja[2] - caja[0]) / celda) + 6; this.h = Math.ceil((caja[3] - caja[1]) / celda) + 6;
    this.n = this.w * this.h;
  }
  punto(i) { return [this.x0 + (i % this.w + 0.5) * this.c, this.y0 + (Math.floor(i / this.w) + 0.5) * this.c]; }
  celda(x, y) { const i = Math.floor((x - this.x0) / this.c), j = Math.floor((y - this.y0) / this.c); return i < 0 || j < 0 || i >= this.w || j >= this.h ? -1 : j * this.w + i; }
  // Las celdas de dentro de unos trazados
  dentro(f, par, pinta) {
    for (let j = 0; j < this.h; j++) {
      const y = this.y0 + (j + 0.5) * this.c + 1e-7, cr = [];
      for (const { p } of f) for (let i = 0, l = p.length - 1; i < p.length; l = i++) { const a = p[l], b = p[i]; if ((a[1] <= y) !== (b[1] <= y)) cr.push([a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]), b[1] > a[1] ? 1 : -1]); }
      cr.sort((a, b) => a[0] - b[0]);
      let v = 0;
      for (let i = 0; i + 1 < cr.length; i++) {
        v += cr[i][1]; if (par ? i % 2 : v === 0) continue;
        const a = Math.max(0, Math.ceil((cr[i][0] - this.x0) / this.c - 0.5)), b = Math.min(this.w - 1, Math.floor((cr[i + 1][0] - this.x0) / this.c - 0.5));
        for (let x = a; x <= b; x++) pinta(j * this.w + x);
      }
    }
  }
  // Las que pisa un trazo
  trazo(f, medio, pinta) {
    const m = Math.max(medio, this.c * 0.6);
    for (const { p, cerrado } of f) for (let i = cerrado ? 0 : 1; i < p.length; i++) {
      const a = p[(i + p.length - 1) % p.length], b = p[i], dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy;
      const u0 = Math.max(0, Math.floor((Math.min(a[0], b[0]) - m - this.x0) / this.c)), u1 = Math.min(this.w - 1, Math.floor((Math.max(a[0], b[0]) + m - this.x0) / this.c));
      const v0 = Math.max(0, Math.floor((Math.min(a[1], b[1]) - m - this.y0) / this.c)), v1 = Math.min(this.h - 1, Math.floor((Math.max(a[1], b[1]) + m - this.y0) / this.c));
      for (let v = v0; v <= v1; v++) for (let u = u0; u <= u1; u++) {
        const x = this.x0 + (u + 0.5) * this.c, y = this.y0 + (v + 0.5) * this.c, t = l ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / l)) : 0;
        if ((x - a[0] - t * dx) ** 2 + (y - a[1] - t * dy) ** 2 <= m * m) pinta(v * this.w + u);
      }
    }
  }
  // Distancia de cada celda a la más cercana que cumple
  distancia(si) {
    const { w, h } = this, G = 1e12, f = new Float64Array(this.n), linea = (n, lee, pon) => {
      const v = new Int32Array(n), z = new Float64Array(n + 1), g = new Float64Array(n); for (let q = 0; q < n; q++) g[q] = lee(q);
      let k = 0; z[0] = -G; z[1] = G;
      for (let q = 1; q < n; q++) { let s; do { s = ((g[q] + q * q) - (g[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]); } while (s <= z[k] && --k >= 0); k++; v[k] = q; z[k] = s; z[k + 1] = G; }
      k = 0; for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; pon(q, (q - v[k]) ** 2 + g[v[k]]); }
    };
    for (let i = 0; i < this.n; i++) f[i] = si(i) ? 0 : 1e9;
    for (let x = 0; x < w; x++) linea(h, (q) => f[q * w + x], (q, d) => { f[q * w + x] = d; });
    for (let y = 0; y < h; y++) linea(w, (q) => f[y * w + q], (q, d) => { f[y * w + q] = d; });
    return f.map((d) => Math.sqrt(d) * this.c);
  }
  // Manchas de celdas que cumplen, pegadas entre sí
  manchas(si, ocho) {
    const { w } = this, v = new Uint8Array(this.n), o = [], ve = ocho ? [1, -1, w, -w, w + 1, w - 1, -w + 1, -w - 1] : [1, -1, w, -w];
    for (let i = 0; i < this.n; i++) {
      if (v[i] || !si(i)) continue;
      const m = [i]; v[i] = 1; let a = 1e9, b = 1e9, c = -1, d = -1;
      for (let q = 0; q < m.length; q++) {
        const u = m[q], x = u % w, y = (u - x) / w; a = Math.min(a, x); c = Math.max(c, x); b = Math.min(b, y); d = Math.max(d, y);
        for (const e of ve) { const z = u + e; if (z >= 0 && z < this.n && !v[z] && si(z)) { v[z] = 1; m.push(z); } }
      }
      o.push({ m, lado: (Math.max(c - a, d - b) + 1) * this.c });
    }
    return o;
  }
  // Las curvas de nivel de un campo: solo las de fuera, no las de los agujeros
  curvas(f, nivel) {
    const { w, h } = this, sig = new Map(), P = (x, y, l) => {
      const q = (a, b) => { const p = f[a], r = f[b]; return Math.max(0.02, Math.min(0.98, p === r ? 0.5 : (nivel - p) / (r - p))); }, i = y * w + x;
      return l === 0 ? [x + q(i, i + 1), y] : l === 1 ? [x + 1, y + q(i + 1, i + w + 1)] : l === 2 ? [x + q(i + w, i + w + 1), y + 1] : [x, y + q(i, i + w)];
    }, T = { 1: [[3, 0]], 2: [[0, 1]], 3: [[3, 1]], 4: [[1, 2]], 5: [[3, 2], [1, 0]], 6: [[0, 2]], 7: [[3, 2]], 8: [[2, 3]], 9: [[2, 0]], 10: [[0, 3], [2, 1]], 11: [[2, 1]], 12: [[1, 3]], 13: [[1, 0]], 14: [[0, 3]] };
    const clave = (x, y, l) => (l === 0 ? `h${x},${y}` : l === 1 ? `v${x + 1},${y}` : l === 2 ? `h${x},${y + 1}` : `v${x},${y}`);
    for (let y = 0; y < h - 1; y++) for (let x = 0; x < w - 1; x++) {
      const i = y * w + x, c = (f[i] >= nivel ? 1 : 0) + (f[i + 1] >= nivel ? 2 : 0) + (f[i + w + 1] >= nivel ? 4 : 0) + (f[i + w] >= nivel ? 8 : 0);
      for (const [a, b] of T[c] || []) sig.set(clave(x, y, a), { a: clave(x, y, b), p: P(x, y, a) });
    }
    const o = [];
    while (sig.size) {
      const ini = sig.keys().next().value, p = []; let k = ini;
      while (sig.has(k)) { const s = sig.get(k); sig.delete(k); p.push([this.x0 + (s.p[0] + 0.5) * this.c, this.y0 + (s.p[1] + 0.5) * this.c]); k = s.a; }
      let ar = 0; for (let i = 0, j = p.length - 1; i < p.length; j = i++) ar += p[j][0] * p[i][1] - p[i][0] * p[j][1];
      if (p.length > 6 && ar < 0) o.push(p);
    }
    return o;
  }
  // El hilo central de una mancha estrecha: se adelgaza hasta una celda y se sigue el camino más largo
  centro(m) {
    const { w } = this, si = new Uint8Array(this.n), V = [-w, -w + 1, 1, w + 1, w, w - 1, -1, -w - 1]; for (const i of m) si[i] = 1;
    let quedan = m.slice(), sigue = true;
    while (sigue) {
      sigue = false;
      for (const fase of [0, 1]) {
        const fuera = quedan.filter((i) => {
          const p = V.map((e) => si[i + e]); let b = 0, a = 0; for (let k = 0; k < 8; k++) { b += p[k]; if (!p[k] && p[(k + 1) % 8]) a++; }
          return b >= 2 && b <= 6 && a === 1 && (fase ? !(p[0] && p[2] && p[6]) && !(p[0] && p[4] && p[6]) : !(p[0] && p[2] && p[4]) && !(p[2] && p[4] && p[6]));
        });
        if (fuera.length) { sigue = true; for (const i of fuera) si[i] = 0; quedan = quedan.filter((i) => si[i]); }
      }
    }
    const lejos = (i) => { const de = new Map([[i, -1]]), q = [i]; for (let k = 0; k < q.length; k++) for (const e of V) if (si[q[k] + e] && !de.has(q[k] + e)) { de.set(q[k] + e, q[k]); q.push(q[k] + e); } const r = []; for (let k = q[q.length - 1]; k !== -1; k = de.get(k)) r.push(k); return r; };
    if (!quedan.length) return null;
    const puntas = quedan.filter((i) => V.reduce((s, e) => s + si[i + e], 0) === 1);
    if (!puntas.length && quedan.length > 12) {   // un aro
      const i = quedan[0], q = V.filter((e) => si[i + e]).map((e) => i + e); si[i] = 0; const r = lejos(q[0]); return { p: r.map((k) => this.punto(k)), cerrado: true };
    }
    return { p: lejos(lejos(puntas[0] ?? quedan[0])[0]).map((k) => this.punto(k)), cerrado: false };
  }
}

/* ---------- El SVG ---------- */
const APARTE = new Set(["clipPath", "mask", "pattern", "linearGradient", "radialGradient", "filter", "marker", "defs", "symbol"]);
function arbol(svg) {
  const raiz = { t: "#", a: {}, hijos: [] }, pila = [raiz];
  for (const m of svg.matchAll(/<!--[\s\S]*?-->|<style[\s\S]*?<\/style>|<(\/?)([\w:]+)((?:\s+[\w:-]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>/g)) {
    if (!m[2]) continue;
    if (m[1]) { pila.pop().fin = m.index + m[0].length; continue; }
    const a = {}; for (const [, k, v] of m[3].matchAll(/([\w:-]+)\s*=\s*"([^"]*)"/g)) a[k] = v;
    const padre = pila[pila.length - 1], n = { t: m[2], a, hijos: [], padre, ini: m.index, fin: m.index + m[0].length };
    padre.hijos.push(n); if (!m[4]) pila.push(n);
  }
  return raiz.hijos[0];
}
const suyo = (n, k) => n.a[k] ?? (n.a.style && new RegExp(`(?:^|;)\\s*${k}\\s*:\\s*([^;]+)`).exec(n.a.style)?.[1].trim());

function coser(svg, k, opciones = {}) {
  if (opciones.cruz) return puntoDeCruz(svg);
  const raiz = arbol(svg), pon = [], ids = {}, dec = Math.max(0, Math.ceil(-Math.log10(0.008 / k)));
  const todos = []; (function ver(n) { todos.push(n); if (n.a.id) ids[n.a.id] = n; n.hijos.forEach(ver); })(raiz);
  const conFiltro = [...svg.matchAll(/\.([\w-]+)[^{}]*\{[^}]*filter:/g)].map((m) => m[1]);
  const seMueve = (n) => n.a.class !== undefined || /transform|animation|offset/.test(n.a.style || "");
  const degradado = (id) => { const c = todos.filter((n) => n.t === "stop" && n.padre.a.id === id).map((n) => rgb(suyo(n, "stop-color") || "#000")); return c.length ? c[0].map((_, i) => c.reduce((s, q) => s + q[i], 0) / c.length) : null; };
  const color = (v) => { const g = v && /^url\(#([^)]+)\)/.exec(v); return !v || v === "none" || v === "transparent" ? null : g ? degradado(g[1]) : rgb(v); };
  const num = (x, e = 1) => { const s = String(+(x).toFixed(e === 1 ? dec : dec + 1)); return s.replace(/^(-?)0\./, "$1."); };

  // Las formas de un nodo, puestas donde se ven (con los <use> y los grupos deshechos)
  function formas(n, M, hereda, recorte, o) {
    if (APARTE.has(n.t) || n.t === "style") return o;
    const mira = (q) => suyo(n, q) ?? hereda(q), m = por(M, matriz(n.a.transform)), op = parseFloat(suyo(n, "opacity") ?? 1);
    const cl = /url\(#([^)]+)\)/.exec(n.a["clip-path"] || ""); if (cl && ids[cl[1]]) recorte = [...recorte, ids[cl[1]].hijos.flatMap((h) => formas(h, m, () => undefined, [], [])).flatMap((q) => q.f)];
    const sig = (q) => (q === "opacity" ? (hereda("opacity") ?? 1) * op : mira(q));
    if (n.a.filter || (n.a.class || "").split(" ").some((c) => conFiltro.includes(c))) return o;
    if (n.t === "use") { const r = ids[(n.a.href || n.a["xlink:href"] || "").slice(1)]; if (r) formas(r, por(m, [1, 0, 0, 1, parseFloat(n.a.x || 0), parseFloat(n.a.y || 0)]), sig, recorte, o); return o; }
    if (!FORMAS.has(n.t)) { n.hijos.forEach((h) => formas(h, m, sig, recorte, o)); return o; }
    const e = escala(m), f = contorno(n, 0.04 / k / e).map((t) => ({ cerrado: t.cerrado, p: t.p.map((q) => lleva(m, q)) }));
    const alfa = (hereda("opacity") ?? 1) * op, trans = (v) => { const g = /^rgba\(.*?([\d.]+)\)$/.exec(v || ""); return g ? +g[1] : 1; };
    const re = mira("fill") ?? "#000", bo = mira("stroke");
    if (f.length) o.push({ n, f, m, recorte, relleno: n.t !== "line" && alfa * trans(re) * parseFloat(mira("fill-opacity") ?? 1) >= 0.5 ? color(re) : null, trazo: alfa * trans(bo) >= 0.5 ? color(bo) : null, ancho: parseFloat(mira("stroke-width") ?? 1) * e, rayas: mira("stroke-dasharray") && mira("stroke-dasharray") !== "none", par: mira("fill-rule") === "evenodd" });
    return o;
  }

  // Un tramo: formas seguidas que van juntas. «despues»: lo que se pinta luego encima
  function tramo(fs, despues, fin, envuelve, sinCostura) {
    const con = fs.filter((q) => q.relleno || (q.trazo && q.ancho * k >= 0.13)); if (!con.length) return;
    let a = 1e9, b = 1e9, c = -1e9, d = -1e9;
    for (const q of con) for (const { p } of q.f) for (const [x, y] of p) { a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x); d = Math.max(d, y); }
    if (Math.max(c - a, d - b) * k < 0.22) return;
    const H = new Hoja([a, b, c, d], CELDA / k), top = new Int16Array(H.n), brillo = new Uint8Array(H.n), RAYA = -1, viejas = []; let texto = "", fuera = null;
    const conRecorte = (q, fn) => { if (!q.recorte.length) return fn; const ms = q.recorte.map((r) => { const v = new Uint8Array(H.n); H.dentro(r, false, (i) => { v[i] = 1; }); return v; }); return (i) => { if (ms.every((v) => v[i])) fn(i); }; };
    fs.forEach((q, id) => {
      if (q.relleno) H.dentro(q.f, q.par, conRecorte(q, (i) => { top[i] = id + 1; brillo[i] = 0; }));
      if (!q.trazo) return;
      const fino = q.ancho * k < 0.13;
      if (q.rayas && fino) { viejas.push(q); return; }
      if (!q.relleno && fino) {   // una línea de dentro: oscura, separa; clara, es un brillo
        const abajo = q.f.flatMap(({ p }) => p).map(([x, y]) => top[H.celda(x, y)]).filter((t) => t > 0).map((t) => luz(fs[t - 1].relleno || fs[t - 1].trazo)), media = abajo.reduce((s, x) => s + x, 0) / (abajo.length || 1);
        if (!abajo.length || luz(q.trazo) > media - 0.1) { H.trazo(q.f, q.ancho / 2, conRecorte(q, (i) => { if (top[i] > 0) brillo[i] = 1; })); return; }
      }
      H.trazo(q.f, q.ancho / 2, conRecorte(q, (i) => { top[i] = RAYA; brillo[i] = 0; }));
    });
    for (const q of despues) { if (q.relleno) H.dentro(q.f, q.par, conRecorte(q, (i) => { if (top[i]) top[i] = RAYA; })); if (q.trazo && !q.rayas) { const l = luz(q.trazo) < 0.45 || q.relleno; if (l) H.trazo(q.f, q.ancho / 2, conRecorte(q, (i) => { if (top[i]) top[i] = RAYA; })); } }

    // ---- satén: cada forma, en lo que se ve de ella
    const area = new Map(), hilos = new Map(); for (const t of top) if (t > 0) area.set(t, (area.get(t) || 0) + 1);
    for (const [t, cuantas] of area) {
      const q = fs[t - 1], col = q.relleno, ar = cuantas * (H.c * k) ** 2; if (!col || ar < SATEN.minimo || (luz(col) < 0.2 && ar < 0.35)) continue;   // (ni ojos ni bocas)
      const pts = q.f.flatMap(({ p }) => p), e = eje(pts), ang = e.largo > 1.7 ? e.angulo + Math.PI / 2 - 0.45 : -Math.PI / 4, co = Math.cos(ang), se = Math.sin(ang), paso = SATEN.paso / k, s = H.c * 0.7;
      let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9; for (const [x, y] of pts) { const u = x * co + y * se, v = -x * se + y * co; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
      const [tono, op] = satenPara(col), clave = `${tono}|${op}`; let dd = hilos.get(clave) || "";
      for (let j = Math.ceil(v0 / paso - 0.5); (j + 0.5) * paso < v1; j++) {
        const v = (j + 0.5) * paso; let ini = null, falta = 0, ult = 0;
        const corta = () => { if (ini !== null && ult - ini > 0.07 / k) dd += `M${num(ini * co - v * se)} ${num(ini * se + v * co)}l${num((ult - ini) * co)} ${num((ult - ini) * se)}`; ini = null; };
        for (let u = u0; u <= u1 + s; u += s) { const i = H.celda(u * co - v * se, u * se + v * co); if (i >= 0 && top[i] === t && !brillo[i]) { ini ??= u; ult = u; falta = 0; } else if (ini !== null && ++falta > 1) corta(); }
        corta();
      }
      if (dd) hilos.set(clave, dd);
    }
    for (const [clave, dd] of hilos) { const [tono, op] = clave.split("|"); texto += `<path d="${dd}" fill="none" stroke="${tono}" stroke-opacity="${op}" stroke-width="${num(SATEN.grueso / k, 2)}" stroke-linecap="butt" stroke-dasharray="none"/>`; }

    // ---- costura
    if (!sinCostura) {
      // Los detalles pequeños de dentro (ojos, botones, marcas) no cortan la costura: solo la interrumpen
      const evita = new Uint8Array(H.n), pega = (m) => m.some((i) => [1, -1, H.w, -H.w].some((e) => top[i + e] === 0)), peque = (m) => m.lado * k < COSTURA.detalle;
      const manchasZona = H.manchas((i) => top[i] > 0), sueltas = manchasZona.filter((z) => peque(z) && !pega(z.m)), lineas = H.manchas((i) => top[i] === RAYA, true).filter((z) => peque(z) && !pega(z.m));
      if (manchasZona.length > sueltas.length) { for (const z of lineas) for (const i of z.m) { evita[i] = 1; top[i] = 32000; } for (const z of sueltas) if (lineas.some((l) => l.m.some((i) => [1, -1, H.w, -H.w].some((e) => z.m.includes(i + e))))) for (const i of z.m) evita[i] = 1; }
      const zona = (i) => top[i] > 0, lejos = H.distancia((i) => !zona(i)), deEvita = evita.some(Boolean) ? H.distancia((i) => evita[i]) : null, libre = (x, y) => !deEvita || deEvita[H.celda(x, y)] > 0.06 / k;
      const hilera = (p, cerrado) => {
        // la parte de encima de los detalles, fuera
        let trozos = [{ p, cerrado }];
        if (!p.every(([x, y]) => libre(x, y))) { const cero = p.findIndex(([x, y]) => !libre(x, y)), g = cerrado ? [...p.slice(cero), ...p.slice(0, cero)] : p; trozos = []; let ac = null; for (const q of g) { if (libre(...q)) { if (!ac) trozos.push({ p: ac = [], cerrado: false }); ac.push(q); } else ac = null; } }
        for (const t of trozos) {
          const l = medir(t.cerrado ? [...t.p, t.p[0]] : t.p); if (l * k < (t.cerrado ? 0.75 : COSTURA.minimo)) continue;
          let r = 0, g = 0, bb = 0, nn = 0; for (const [x, y] of t.p) { const v = top[H.celda(x, y)], q = v > 0 && v < 32000 && fs[v - 1].relleno; if (q) { r += q[0]; g += q[1]; bb += q[2]; nn++; } }
          if (nn < t.p.length * 0.5) continue;
          const hiloDeAqui = hex(hiloPara([r / nn, g / nn, bb / nn], opciones.hilo)), fina = t.cerrado && l * k < 1.3 ? 0.62 : 1, hu = t.cerrado ? 0 : COSTURA.hueco / k, per = fina * (COSTURA.raya + COSTURA.hueco) / k, v = Math.max(1, Math.round((l + hu) / per)), pe = (l + hu) / v, s = podar(t.cerrado ? [...t.p, t.p[0]] : t.p, 0.011 / k);
          texto += `<path d="M${s.map(([x, y]) => num(x) + " " + num(y)).join("L")}" fill="none" stroke="${hex(fina < 1 ? mezcla(rgb(hiloDeAqui), [r / nn, g / nn, bb / nn], 0.42) : rgb(hiloDeAqui))}" stroke-width="${num(COSTURA.grueso * (fina < 1 ? 0.8 : 1) / k, 2)}" stroke-linecap="butt" stroke-dasharray="${num(pe * COSTURA.raya / (COSTURA.raya + COSTURA.hueco), 2)} ${num(pe * COSTURA.hueco / (COSTURA.raya + COSTURA.hueco), 2)}"/>`;
          for (const q of viejas) if (!q.n.quitada && q.n.a["stroke-dasharray"]) { const z = q.f.flatMap((e) => e.p); if (z.filter(([x, y]) => top[H.celda(x, y)] > 0 && t.p.some((e) => Math.hypot(e[0] - x, e[1] - y) < 0.4 / k)).length > z.length * 0.6) { q.n.quitada = true; pon.push([q.n.ini + 1 + q.n.t.length, ' data-sinhilo="" display="none"', 0]); } }
        }
      };
      // Lo ancho (donde cabe un círculo de radio «ancha»): por dentro del borde. Lo estrecho: por el centro
      const nucleo = new Uint8Array(H.n); let hay = false; for (let i = 0; i < H.n; i++) if (lejos[i] >= COSTURA.ancha / k) { nucleo[i] = 1; hay = true; }
      const aNucleo = hay ? H.distancia((i) => nucleo[i]) : null, ancho = (i, de = 0) => hay && aNucleo[i] <= (COSTURA.ancha + de) / k;
      if (hay) { const campo = lejos.map((v, i) => (ancho(i) ? v : 0)); for (const p of H.curvas(campo, COSTURA.dentro / k)) if (medir(p) * k > 0.7) hilera(suavizar(p, 3, true), true); }
      for (const z of H.manchas((i) => zona(i) && !ancho(i, 0.05))) {
        let mayor = 0; for (const i of z.m) mayor = Math.max(mayor, lejos[i]);
        if (mayor < COSTURA.estrecha / k || z.lado * k < COSTURA.minimo) continue;
        const l = H.centro(z.m); if (!l || medir(l.p) * k < COSTURA.minimo + (l.cerrado ? 0 : 0.08)) continue;
        let p = suavizar(l.p, 6, l.cerrado); if (!l.cerrado) { const q = Math.round(0.05 / k / H.c); p = p.slice(q, p.length - q).filter(([x, y]) => lejos[H.celda(x, y)] > 0.035 / k); }
        if (p.length > 5) hilera(p, l.cerrado);
      }
    }
    if (texto) pon.push([fin, envuelve(texto), 1]);
  }

  // Cada grupo que se mueve, por su cuenta (lo que se le cose se mueve con él)
  const suelto = (n) => !seMueve(n) && n.hijos.every(suelto);
  function contexto(n) {
    const hijos = n.hijos.filter((h) => !APARTE.has(h.t) && h.t !== "style"), heredaDe = (de) => (q) => { let r; for (let m = de; m && r === undefined && m.t !== "#"; m = m.padre) if (q !== "opacity") r = suyo(m, q); return r; }, her = heredaDe(n);
    const lista = hijos.map((h) => ({ h, junto: suelto(h), fs: suelto(h) || FORMAS.has(h.t) ? formas(h, UNO, her, [], []) : [] }));
    const abre = `<g data-hilo="">`, cajaDe = (fs) => { const p = fs.flatMap((q) => q.f).flatMap((q) => q.p); return [Math.min(...p.map((q) => q[0])), Math.min(...p.map((q) => q[1])), Math.max(...p.map((q) => q[0])), Math.max(...p.map((q) => q[1]))]; };
    // un brillo que se enciende encima de otra pieza (sin borde, con su animación y casi tan grande): lo cosido va después de él
    const brilloDe = (x, fs) => { if (x.junto || !FORMAS.has(x.h.t) || !x.fs.length || x.fs[0].trazo || !fs.length) return false; const a = cajaDe(x.fs); return fs.some((q) => { const b = cajaDe([q]); return a[0] >= b[0] - 0.05 / k && a[1] >= b[1] - 0.05 / k && a[2] <= b[2] + 0.05 / k && a[3] <= b[3] + 0.05 / k && (a[2] - a[0]) * (a[3] - a[1]) > 0.6 * (b[2] - b[0]) * (b[3] - b[1]); }); };
    for (let i = 0; i < lista.length; i++) {
      const x = lista[i];
      if (x.hecho) continue;
      if (x.junto) {
        const fs = []; let j = i, fin = x.h.fin;
        for (; j < lista.length && (lista[j].junto || brilloDe(lista[j], fs)); j++) { if (lista[j].junto) fs.push(...lista[j].fs); else lista[j].hecho = true; fin = lista[j].h.fin; }
        tramo(fs, lista.slice(j).filter((y) => !y.hecho).flatMap((y) => y.fs), fin, (t) => `${abre}${t}</g>`, opciones.sinCostura); cordones(fs, n);
        i = j - 1;
      } else if (FORMAS.has(x.h.t)) {
        const at = ["class", "style", "transform", "clip-path", "opacity"].filter((q) => x.h.a[q] !== undefined).map((q) => ` ${q}="${x.h.a[q]}"`).join("");
        const fs = formas({ ...x.h, a: { ...x.h.a, transform: undefined, "clip-path": undefined } }, UNO, her, [], []); if (!fs.length) continue;
        let fin = x.h.fin, j = i + 1; while (j < lista.length && brilloDe(lista[j], x.fs)) { lista[j].hecho = true; fin = lista[j].h.fin; j++; }
        const mudo = svg.slice(x.h.ini, x.h.ini + 1 + x.h.t.length) + ["d", "cx", "cy", "r", "rx", "ry", "x", "y", "width", "height", "points"].filter((q) => x.h.a[q] !== undefined).map((q) => ` ${q}="${x.h.a[q]}"`).join("") + ` fill="none" stroke="none"/>`;   // (su misma caja, para que gire por el mismo sitio)
        tramo(fs, x.h.a.transform ? [] : lista.slice(j).filter((y) => !y.hecho).flatMap((y) => y.fs), fin, (t) => `<g data-hilo=""${at}>${/transform-box/.test(svg) ? mudo : ""}${t}</g>`, opciones.sinCostura);
      } else contexto(x.h);
    }
  }
  // Los cordones (trazos gruesos sin relleno): puntadas de lado a lado y una hilera por el centro
  function cordones(fs) {
    fs.forEach((q, i) => {
      const conBorde = () => fs.slice(0, i).some((o) => !o.relleno && o.trazo && o.ancho > q.ancho && luz(o.trazo) < luz(q.trazo) - 0.15 && JSON.stringify(o.n.a.d || [o.n.a.cx, o.n.a.cy, o.n.a.r]) === JSON.stringify(q.n.a.d || [q.n.a.cx, q.n.a.cy, q.n.a.r]));
      if (q.relleno || !q.trazo || q.rayas || q.ancho * k < 0.055 || (q.ancho * k < 0.13 && !conBorde()) || (luz(q.trazo) < 0.28 && !opciones.mechon) || q.n.hecho) return;
      const forma = JSON.stringify(q.n.a.d || [q.n.a.cx, q.n.a.cy, q.n.a.r, q.n.a.points]); if (fs.slice(i + 1).some((o) => !o.relleno && o.trazo && !o.rayas && JSON.stringify(o.n.a.d || [o.n.a.cx, o.n.a.cy, o.n.a.r, o.n.a.points]) === forma && o.ancho * k >= 0.05)) return;
      q.n.hecho = true; const e = escala(q.m), [tono, op] = satenPara(q.trazo), n = q.n, geo = Object.entries(n.a).filter(([z]) => /^(d|cx|cy|r|rx|ry|points|x1|x2|y1|y2|transform|clip-path)$/.test(z)).map(([z, v]) => ` ${z}="${v}"`).join(""), K = k * e;
      let t = `<${n.t}${geo} fill="none" stroke="${tono}" stroke-opacity="${op}" stroke-width="${num(q.ancho / e, 2)}" stroke-linecap="butt" stroke-dasharray="${num(0.06 / K, 2)} ${num(0.13 / K, 2)}" stroke-dashoffset="${num(-0.07 / K, 2)}"/>`;
      if (q.ancho * k >= 0.17 && medir(q.f[0].p) * k > 0.4) t += `<${n.t}${geo} fill="none" stroke="${hex(hiloPara(q.trazo, opciones.hilo))}" stroke-width="${num(Math.min(COSTURA.grueso, q.ancho * k * 0.36) / K, 2)}" stroke-linecap="butt" stroke-dasharray="${num(COSTURA.raya / K, 2)} ${num(COSTURA.hueco / K, 2)}" stroke-dashoffset="${num(-0.08 / K, 2)}"/>`;
      pon.push([n.fin, `<g data-hilo="">${t}</g>`, 0]);
    });
  }
  contexto(raiz);
  // Líneas de costura sobre las que ya separan sus piezas (los espejitos de la bola del Concurso)
  if (opciones.pespunte) for (const n of todos) if (n.t === "path" && suyo(n, "fill") === "none" && n.a["stroke-width"] && !n.a["stroke-dasharray"] && luz(rgb(n.a.stroke) || [255, 255, 255]) < 0.5 && !n.a.class) pon.push([n.fin, `<g data-hilo=""><path d="${n.a.d}" fill="none" stroke="${opciones.pespunte}" stroke-width="${num(0.05 / k, 2)}" stroke-dasharray="${num(0.12 / k, 2)} ${num(0.09 / k, 2)}"/></g>`, 0]);
  if (opciones.mano) pon.push([svg.lastIndexOf("</svg>"), `<g data-hilo="">${opciones.mano}</g>`, 1]);
  pon.sort((a, b) => b[0] - a[0] || b[2] - a[2]);
  let s = svg; for (const [i, t] of pon) s = s.slice(0, i) + t + s.slice(i);
  return s;
}

// Los dibujos de píxeles, a punto de cruz: una equis en cada uno
const CRUZ = `<defs data-hilo=""><pattern id="cruz" width="1" height="1" patternUnits="userSpaceOnUse"><path d="M0 0H1V1H0Z" fill="none" stroke="#000" stroke-opacity=".5" stroke-width=".2"/><path d="M.14 .86L.86 .14" stroke="#000" stroke-opacity=".3" stroke-width=".26"/><path d="M.14 .14L.86 .86" stroke="#fff" stroke-opacity=".55" stroke-width=".26"/></pattern></defs>`;
const puntoDeCruz = (svg) => svg.replace("</svg>", `${CRUZ}<g data-hilo="">${[...svg.matchAll(/<(?:rect|path)[^>]*\/>/g)].map(([x]) => x.replace(/ (?:fill|stroke|stroke-width|class)="[^"]*"/g, "").replace(/^<(\w+)/, '<$1 fill="url(#cruz)"')).join("")}</g></svg>`);

const descoser = (svg) => svg.replaceAll(' data-sinhilo="" display="none"', "").replace(/<(defs|g) data-hilo=""[^>]*>.*?<\/\1>/g, "").replace(/<[a-z]+ data-hilo="" [^>]*\/>/g, "");

// El hilo de la tarjeta donde sale cada dibujo (css/titulos-adornos.css)
const css = readFileSync("css/titulos-adornos.css", "utf8") + readFileSync("css/juegos.css", "utf8");
const reglas = [...css.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/([^{}]+)\{([^{}]*)\}/g)];
function hiloDe(nombre) {
  const regla = reglas.find(([, , cuerpo]) => cuerpo.includes(`titulos/${nombre}.svg`)), titulo = regla && /\.titulo-[\w-]+/.exec(regla[1]);
  const suya = titulo && reglas.find(([, quien, cuerpo]) => quien.trim() === `.perfil-titulo${titulo[0]}` && cuerpo.includes("--placa-hilo:"));
  return suya && /--placa-hilo:\s*([^;]+)/.exec(suya[2])[1];
}

const pedido = process.argv.slice(2), quitar = pedido.includes("--quitar"), cuales = pedido.filter((x) => !x.startsWith("--"));
let cuantos = 0;
for (const [escala, nombres] of DIBUJOS) for (const nombre of nombres.split(/\s+/)) {
  if (cuales.length && !cuales.includes(nombre)) continue;
  const archivo = join("img/titulos", nombre + ".svg"), antes = readFileSync(archivo, "utf8"), limpio = descoser(antes);
  if (!quitar && SE_QUEDA.has(nombre) && antes !== limpio) continue;
  const ahora = quitar ? limpio : coser(limpio, escala, { hilo: hiloDe(nombre), sinCostura: SIN_COSTURA.has(nombre), cruz: A_PUNTO_DE_CRUZ.has(nombre), mechon: MECHONES.has(nombre), pespunte: PESPUNTE[nombre], mano: A_MANO[nombre] });
  if (descoser(ahora) !== limpio) throw new Error(`${nombre}: no se podría descoser`);
  if (ahora !== antes) { writeFileSync(archivo, ahora); cuantos++; }
}
console.log(`${cuantos} ${quitar ? "descosidos" : "cosidos"}`);
