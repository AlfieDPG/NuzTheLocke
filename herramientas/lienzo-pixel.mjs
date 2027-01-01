// Lo común de los dibujos en pixel art bordados: el lienzo, las piezas sueltas (discos, montes, pinos, nubes...), las telas
// y el bordado. Lo usan generar-fondos-pixel.mjs (los fondos de la tarjeta) y generar-mensajes.mjs (las escenas de los
// mensajes de inicio). Todo dibujado por código.

// ---------- El lienzo ----------

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((n) => (n + 0.5) / 16);
export const umbral = (x, y) => BAYER[(y & 3) * 4 + (x & 3)];
export const rgb = (hex) => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
export const vuelta = (n, tope) => ((Math.round(n) % tope) + tope) % tope; // da la vuelta: así casa al repetirse

export function azarFijo(texto) {
  let h = 2166136261;
  for (const letra of texto) h = Math.imul(h ^ letra.charCodeAt(0), 16777619);
  return () => {
    h += 0x6d2b79f5;
    let x = h;
    x = Math.imul(x ^ (x >>> 15), x | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

// A lo ancho da la vuelta (menos en las capas con «recortar», las esquinas: ahí lo que se sale se
// pierde); a lo alto, solo en las capas que se repiten también hacia abajo
export function lienzo(ancho = 256, alto = 72, envolverAlto = false, envolverAncho = true, mezclar = false) {
  const datos = new Uint8Array(ancho * alto * 4);
  // Las puntadas de costura que apunta cada pieza (poner(x, y, COSER)): solo se cosen en los tejidos
  // (bordarDibujo), y van encima de lo que se pinte después
  const costuras = new Uint8Array(ancho * alto);
  // alfa: lo opaco que queda (0…1; si no se dice, del todo). Lo que se pinta encima tapa lo de debajo.
  const poner = (x, y, color, alfa = 1) => {
    y = envolverAlto ? vuelta(y, alto) : Math.round(y);
    if (y < 0 || y >= alto) return;
    if (!envolverAncho && (Math.round(x) < 0 || Math.round(x) >= ancho)) return;
    if (color === COSER) { costuras[y * ancho + vuelta(x, ancho)] = 1; return; }
    // (lo que se pinta encima tapa también la costura de debajo)
    if (alfa >= 0.8) costuras[y * ancho + vuelta(x, ancho)] = 0;
    const i = (y * ancho + vuelta(x, ancho)) * 4;
    const [r, g, b] = rgb(color);
    // (en los tejidos, lo medio transparente sobre lo macizo se mezcla con ello: si no, deja un
    // agujero en la pieza y el bordado lo rodea de contorno oscuro)
    if (mezclar && alfa < 1 && datos[i + 3] >= 200) {
      datos.set([r, g, b].map((c, k) => Math.round(datos[i + k] + (c - datos[i + k]) * alfa)), i);
      return;
    }
    datos.set([r, g, b, Math.round(alfa * 255)], i);
  };
  return { datos, costuras, poner, ancho, alto };
}

const COSER = "coser";

// ---------- Las piezas ----------

export function rect(l, x, y, ancho, alto, color, a) {
  for (let dy = 0; dy < alto; dy++) for (let dx = 0; dx < ancho; dx++) l.poner(x + dx, y + dy, color, a);
}

export function disco(l, cx, cy, r, color, a) {
  for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (x * x + y * y <= r * r + r * 0.6) l.poner(cx + x, cy + y, color, a);
}

// Una línea de un punto a otro, de un grosor
export function rayaEntre(l, [x0, y0], [x1, y1], color, grueso = 1, a = 1) {
  const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2));
  for (let k = 0; k <= n; k++) {
    const [x, y] = [x0 + ((x1 - x0) * k) / n, y0 + ((y1 - y0) * k) / n];
    for (let dx = 0; dx < grueso; dx++) for (let dy = 0; dy < grueso; dy++) l.poner(Math.round(x - (grueso - 1) / 2 + dx), Math.round(y - (grueso - 1) / 2 + dy), color, a);
  }
}

// Una silueta de montes o colinas. ondas: [vueltas a lo ancho, peso] (vueltas enteras: casa al
// repetirse). La ladera que mira a la izquierda, con el borde más claro (la luz viene de ahí).
// nieve: hasta qué altura llevan nieve las cumbres.
export function monte(l, azar, { base, alto, ondas, color, claro, a, hasta = l.alto, nieve = 0, colorNieve = ["#ffffff", "#dfe8f3"] }) {
  const fases = ondas.map(() => azar() * Math.PI * 2);
  const altura = (x) => base - alto * (0.5 + ondas.reduce((s, [k, p], i) => s + Math.sin((2 * Math.PI * k * x) / l.ancho + fases[i]) * p, 0));
  const tope = [];
  for (let x = 0; x < l.ancho; x++) {
    const y0 = Math.round(altura(x));
    tope.push(y0);
    const subiendo = altura(x + 1) < altura(x - 1);
    for (let y = y0; y < hasta; y++) {
      let c = y - y0 < 2 && subiendo ? claro : color;
      if (nieve && y < nieve && y - y0 < 7 - (y - y0 > 3 && umbral(x, y) > 0.5 ? 3 : 0)) c = colorNieve[subiendo ? 0 : 1];
      l.poner(x, y, c, a);
    }
  }
  return tope; // la altura en cada columna, para poner cosas encima
}

// (cosido: con una costura de arriba abajo por el medio, en los tejidos)
export function pino(l, x, y, alto, [oscuro, claro, nieve], a, nevado = false, cosido = false) {
  const tramo = Math.ceil(alto / 3);
  for (let fila = 0; fila < alto; fila++) {
    const ancho = Math.floor((fila % tramo) * 0.8 + fila / 3) + 1;
    const conNieve = nevado && fila % tramo < 1;
    for (let dx = -ancho; dx <= ancho; dx++) l.poner(x + dx, y - alto + fila, conNieve ? nieve : dx < 0 ? claro : oscuro, a);
  }
  l.poner(x, y, "#4a3424", a);
  l.poner(x, y + 1, "#4a3424", a);
  if (cosido && alto >= 8) coserEje(l, Array.from({ length: alto - 3 }, (_, k) => [x, y - alto + 2 + k]));
}

// Un dibujito escrito con letras: cada letra, un color (las que no están, transparentes)
export function mapa(l, x, y, filas, colores, a) {
  filas.forEach((fila, dy) => [...fila].forEach((c, dx) => {
    if (colores[c]) l.poner(x + dx, y + dy, colores[c], a);
  }));
}

// Un brillo con trama: más denso en el centro
export function brillo(l, cx, cy, r, color, fuerza, a) {
  for (let y = -r; y <= r; y++) {
    for (let x = -r; x <= r; x++) {
      const d = Math.sqrt(x * x + y * y) / r;
      if (d <= 1 && umbral(cx + x, cy + y) < fuerza * (1 - d)) l.poner(cx + x, cy + y, color, a);
    }
  }
}

// Copos: de un píxel (lejos), en cruz o de seis brazos (cerca)
export function copo(l, x, y, tam, a) {
  l.poner(x, y, "#ffffff", a);
  if (tam < 1) return;
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) l.poner(x + dx, y + dy, "#e6f0fa", a);
  if (tam < 2) return;
  for (const [dx, dy] of [[2, 0], [-2, 0], [0, 2], [0, -2]]) l.poner(x + dx, y + dy, "#ffffff", a);
  for (const [dx, dy] of [[1, 1], [-1, -1], [1, -1], [-1, 1]]) l.poner(x + dx, y + dy, "#cfe0f2", a);
}

// Un destello de cuatro puntas (grande: con las puntas largas)
export function destello(l, x, y, [color, centro], grande = false, a = 1) {
  mapa(l, x - (grande ? 2 : 1), y - (grande ? 2 : 1), grande
    ? ["..a..", "..a..", "aabaa", "..a..", "..a.."]
    : [".a.", "aba", ".a."], { a: color, b: centro }, a);
}

// Una nube esponjosa: bultos de tamaños distintos con la base plana (más grandes hacia el medio),
// la luz arriba a la izquierda y la sombra abajo
export function nubeEsponjosa(l, cx, base, ancho, [claro, medio, sombra], a = 1, semilla = cx * 7 + base) {
  const azar = azarFijo(`nube-${semilla}`);
  const bolas = [];
  for (let k = -ancho + 2; k <= ancho - 2; k += 3 + Math.floor(azar() * 3)) {
    const centro = 1 - Math.abs(k) / ancho;
    const r = Math.max(2, Math.round(2 + centro * ancho * 0.42 + azar() * 3));
    bolas.push([cx + k, base - r + 2, r]);
  }
  for (const [x, y, r] of bolas) disco(l, x, y, r, sombra, a);
  for (const [x, y, r] of bolas) disco(l, x - 1, y - 1, r - 1, medio, a);
  for (const [x, y, r] of bolas) if (r > 3) disco(l, x - 2, y - 2, r - 3, claro, a);
  for (let x = cx - ancho; x <= cx + ancho; x++) {
    l.poner(x, base + 1, sombra, a);
    l.poner(x, base, umbral(x, base) < 0.5 ? sombra : medio, a);
  }
  coserBolas(l, bolas.map(([x, y, r]) => [x - 0.5, y - 0.5, r - 0.5]), 2.2);
}

// ---------- El bordado ----------

// La costura de unas bolas que se montan (nubes, rocas): cada una, un arco a «dentro» píxeles de su
// borde, a trozos de dos puntadas, solo por donde no queda dentro de otra; las pequeñas, sin costura
export function coserBolas(l, bolas, dentro) {
  const hechas = new Set();
  bolas.forEach(([x, y, r], i) => {
    const rr = r - dentro;
    if (rr < 2) return;
    const n = Math.ceil(2 * Math.PI * rr * 1.5);
    let paso = 0;
    for (let k = 0; k < n; k++) {
      const ang = (2 * Math.PI * k) / n;
      const [px, py] = [Math.round(x + Math.cos(ang) * rr), Math.round(y + Math.sin(ang) * rr)];
      const clave = `${px},${py}`;
      if (hechas.has(clave)) continue;
      hechas.add(clave);
      paso++;
      if (bolas.some(([ox, oy, or], j) => j !== i && Math.hypot(px - ox, py - oy) < or - dentro + 0.5)) continue;
      if (paso % 4 < 2) l.poner(px, py, COSER);
    }
  });
}

// Una costura por el medio de una pieza alargada: puntos de dos en dos entre (x0, y0) y (x1, y1)
export function coserEje(l, puntos) {
  puntos.forEach(([x, y], k) => { if (k % 4 < 2) l.poner(x, y, COSER); });
}

// Tejidos (2026-12-02: los sencillos de la Tienda, con «tejido» (su tela)), a juego con el estilo
// Parches de la web. Dos cosas:
//   · La tela: el punto de media (las «uves» del jersey) en la capa de más abajo, justo encima del
//     cielo, y suave (si no, en pequeño no se lee lo que va encima).
//   · Lo de encima, bordado pieza a pieza (bordarDibujo, al pintar cada capa): ver abajo.
//   · Cada fondo, su tela («tejido: "media"»...), para que no sean todos iguales:
//       media: punto de media (las uves del jersey)     arroz: punto de arroz (bultitos al tresbolillo)
//       canale: canalé (costillas de arriba abajo)      acolchado: rombos cosidos, como un edredón
//       cesta: tejido de cesta (tiras que se cruzan)    lino: tafetán fino
//       espiga: espiguilla (rayitas en uve tumbada)     canutillo: rayas tumbadas, como el mar
//       gofre: cuadritos en relieve (piqué de gofre)    ochos: trenzas de jersey
//       fieltro: motas sueltas, como el tapete             sarga: rayitas en diagonal
//       panal: celdillas                                  jaspeado: hebras sueltas, de grano grueso
//       (Eeveelutions: con una de grano fino no se veía el brillo de trama que sube del suelo)
//     W y w: luz; K y k: sombra; «.»: nada.
const PATRON_ACOLCHADO = Array.from({ length: 8 }, (_, y) => Array.from({ length: 8 }, (_, x) => {
  const enRaya = (x + y) % 8 === 0 || (x - y + 8) % 8 === 0;
  if (enRaya) return x % 2 ? "." : "W";
  return (x + y) % 8 === 1 || (x - y + 8) % 8 === 7 ? "k" : ".";
}).join(""));

// Espiga: rayitas en diagonal, a un lado hacia abajo y al otro hacia arriba
const PATRON_ESPIGA = Array.from({ length: 4 }, (_, y) => Array.from({ length: 8 }, (_, x) => {
  const v = x < 4 ? vuelta(x - y, 4) : vuelta(x + y, 4);
  return v === 0 ? "W" : v === 2 ? "k" : ".";
}).join(""));

export const TELAS = {
  media: ["wW..Kk", ".wWKk.", "k.WK.k", "Kk..kK"],
  arroz: ["Wk..", "kK..", "..Wk", "..kK"],
  canale: ["Ww.K", "Ww.K", "w..k"],
  acolchado: PATRON_ACOLCHADO,
  cesta: ["WwwwWkWk", "kkkKwkwk", "WwwwWkWk", "kkkKwKwK", "WkWkWwww", "wkwkkkkK", "WkWkWwww", "wKwKkkkK"],
  lino: ["W.w.", ".k.K"],
  espiga: PATRON_ESPIGA,
  canutillo: ["wWWw....", "........", "....kKKk", "........"],
  gofre: ["w.w.w.", "......", "w....k", "......", "w....k", ".k.k.k"],
  ochos: ["k.W..W.k", "k..WW..k", "k..wW..k", "k.W..W.k", "kW....Wk", "kw....wk"],
  fieltro: ["w...k...", "..k...w.", ".w....k.", "....w...", "k.....w.", "...k....", ".w...k..", "......wk"],
  sarga: ["W.k.", ".W.k", "k.W.", ".k.W"],
  panal: ["..Ww..", ".k..W.", "k....w", "k....W", ".k..w.", "..kK.."],
  jaspeado: ["Ww.......k", "..........", "....kK....", "..........", ".......Ww.", "..........", "..Kk......", ".........."]
};

export const LUZ_PUNTO = { W: ["#ffffff", 0.13], w: ["#ffffff", 0.06], K: ["#000000", 0.12], k: ["#000000", 0.06] };
// Bordar un dibujo: cada pieza maciza (lo casi opaco; lo medio transparente, como el estampado, se
// queda impreso en la tela) con
//   · puntadas de satén: rayas en diagonal un poco más claras y más oscuras por dentro;
//   · un contorno de hilo por fuera, de su color más oscuro;
//   · costura de puntos clara por dentro: la que apunta cada pieza al pintarse (poner(x, y, COSER): cada
//     bola de una nube, el eje de un cristal o de una estalactita...); lejos de esas, una a
//     dos píxeles del borde en las piezas gruesas (en las pequeñas no cabe);
//   · y debajo, una sombrita: el bordado abulta sobre la tela.
//   (sinCostura: la capa, sin la costura de siempre; solo la que apunte ella. hilo: [color, cuánto] de
//   la costura, si no va la de siempre: más oscura en las cajas de madera de la Guarida Rocket, azul
//   claro en la nieve. contornoClaro: el color del contorno de las piezas muy claras, si no es su
//   color oscurecido, que en lo blanco sale gris: azul claro en la nieve)
//   cortes: los lados del lienzo que caen en el borde de la tarjeta (cortesDe). Lo que toca uno sigue
//   por fuera (la arena, la hierba, una Poké Ball cortada): ahí no termina la pieza, así que no lleva
//   costura (2026-12-03, pedido: era una raya recta de puntos que no seguía el contorno de nada)
export function bordarDibujo(datos, costuras, ancho, alto, { envolverX = false, envolverY = false, sinCostura = false, hilo = null, contornoClaro = null, cortes = {} } = {}) {
  const MACIZO = 200;
  const dentro = (x, y) => {
    if (envolverX) x = vuelta(x, ancho); else if (x < 0 || x >= ancho) return null;
    if (envolverY) y = vuelta(y, alto); else if (y < 0 || y >= alto) return null;
    return (y * ancho + x) * 4;
  };
  const macizo = (x, y) => {
    if (!envolverX && (x < 0 || x >= ancho)) {
      if (!cortes[x < 0 ? "izquierda" : "derecha"]) return false;
      x = x < 0 ? 0 : ancho - 1;
    }
    if (!envolverY && (y < 0 || y >= alto)) {
      if (!cortes[y < 0 ? "arriba" : "abajo"]) return false;
      y = y < 0 ? 0 : alto - 1;
    }
    return datos[dentro(x, y) + 3] >= MACIZO;
  };
  // Distancia (a pasos) hasta lo que no es macizo
  const lejos = new Int16Array(ancho * alto);
  let cola = [];
  for (let y = 0; y < alto; y++) for (let x = 0; x < ancho; x++) {
    if (!macizo(x, y)) continue;
    if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => !macizo(x + dx, y + dy))) { lejos[y * ancho + x] = 1; cola.push([x, y]); }
  }
  while (cola.length) {
    const siguiente = [];
    for (const [x, y] of cola) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const i = dentro(x + dx, y + dy);
      if (i === null || datos[i + 3] < MACIZO) continue;
      const k = i / 4;
      if (!lejos[k]) { lejos[k] = lejos[(dentro(x, y)) / 4] + 1; siguiente.push([(x + dx + ancho) % ancho, (y + dy + alto) % alto]); }
    }
    cola = siguiente;
  }
  const cercaDeCostura = new Uint8Array(ancho * alto);
  for (let y = 0; y < alto; y++) for (let x = 0; x < ancho; x++) {
    if (!costuras[y * ancho + x]) continue;
    for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
      const j = dentro(x + dx, y + dy);
      if (j !== null) cercaDeCostura[j / 4] = 1;
    }
  }
  const antes = datos.slice();
  const mezcla = (i, hacia, cuanto) => { for (let c = 0; c < 3; c++) datos[i + c] = Math.round(antes[i + c] + (hacia - antes[i + c]) * cuanto); };
  for (let y = 0; y < alto; y++) for (let x = 0; x < ancho; x++) {
    const i = (y * ancho + x) * 4;
    const d = lejos[y * ancho + x];
    if (d) {
      // Costura: a 3 del borde, solo donde la pieza es gruesa (algo a 4 o más justo al lado)
      const gruesa = d === 3 && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => {
        const j = dentro(x + dx, y + dy);
        return j !== null && lejos[j / 4] >= 4;
      });
      // (en las piezas muy claras, el hilo de la costura, más oscuro: si no, no se ve; en las muy
      // oscuras, como las rocas de Magma, apenas más claro: si no, destaca demasiado)
      const luz = 0.3 * antes[i] + 0.59 * antes[i + 1] + 0.11 * antes[i + 2];
      const coser = costuras[y * ancho + x] || (gruesa && !sinCostura && !cercaDeCostura[y * ancho + x] && (x + y) % 2 === 0);
      if (coser && hilo) for (let c = 0; c < 3; c++) datos[i + c] = Math.round(antes[i + c] + (rgb(hilo[0])[c] - antes[i + c]) * hilo[1]);
      else if (coser) mezcla(i, luz > 200 ? 0 : 255, luz > 200 ? 0.3 : luz < 90 ? 0.2 : 0.55);
      else if (d >= 2) {
        const raya = vuelta(x - y, 3);
        if (raya === 0) mezcla(i, 255, 0.16);
        else if (raya === 1) mezcla(i, 0, 0.08);
      }
      continue;
    }
    // Fuera de la pieza: el contorno (del color de la pieza de al lado, más oscuro) y la sombra debajo
    const vecina = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => dentro(x + dx, y + dy)).find((j) => j !== null && antes[j + 3] >= MACIZO);
    if (vecina !== undefined && antes[i + 3] < MACIZO) {
      const clara = 0.3 * antes[vecina] + 0.59 * antes[vecina + 1] + 0.11 * antes[vecina + 2] > 200;
      for (let c = 0; c < 3; c++) datos[i + c] = contornoClaro && clara ? rgb(contornoClaro)[c] : Math.round(antes[vecina + c] * 0.55);
      datos[i + 3] = 255;
      continue;
    }
    const arriba = dentro(x, y - 1);
    const arriba2 = dentro(x, y - 2);
    if (arriba !== null && arriba2 !== null && antes[i + 3] === 0 && antes[arriba + 3] === 0 && antes[arriba2 + 3] >= MACIZO) {
      datos.set([0, 0, 0, 60], i);
    }
  }
}

// Un Pokémon bordado (2026-12-17, pedido: sin el borde blanco de pegatina que llevaban; cosido a la tela,
// como lo demás): lo que pinte «dibujar» (en un lienzo aparte), bordado, con su contorno de hilo y su sombrita.
// ladeo(y): cuántos píxeles se corre cada fila, ya bordada (para menearse sin deformar la cara). La capa va con
// sinBordar: se borda aquí.
export function bordado(l, dibujar, ladeo = () => 0) {
  const t = lienzo(l.ancho, l.alto, false, false, true);
  dibujar(t);
  bordarDibujo(t.datos, t.costuras, t.ancho, t.alto, { sinCostura: t.sinCostura });
  const { ancho, alto } = l;
  for (let y = 0; y < alto; y++) {
    const corre = Math.round(ladeo(y));
    for (let x = Math.max(0, corre); x < Math.min(ancho, ancho + corre); x++) {
      const i = (y * ancho + x - corre) * 4;
      if (t.datos[i + 3]) l.poner(x, y, `#${[...t.datos.subarray(i, i + 3)].map((c) => c.toString(16).padStart(2, "0")).join("")}`, t.datos[i + 3] / 255);
    }
  }
}
