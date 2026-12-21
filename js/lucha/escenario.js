// ---------- Combates: el escenario del campo, en pixel art bordado ----------
//
// Un paisaje pintado píxel a píxel en un lienzo pequeño (180 de alto y el ancho que pida la forma del
// campo: 320 si es 16:9) y ampliado sin suavizar (css: image-rendering: pixelated), para que case con los
// sprites. Uno de seis: pradera, atardecer, noche, nieve, playa y cueva. Quien reta puede elegirlo
// (lucha.escena); si no, sale uno al azar, siempre el mismo en cada combate (se elige con su id). Sus
// detalles, colocados con un azar fijo: los dos jugadores lo ven igual. Las nubes van en otra capa, que se
// desplaza despacio.
//
// (2026-12-21, rehechos con el estilo de los fondos de la Tienda: herramientas/generar-fondos-pixel.mjs)
// Como si fuera de tela:
//   · Debajo, la tela: el cielo y el suelo con su punto (cada escenario, el suyo: TELAS) y el suelo en
//     franjas, como un patchwork, cosidas entre sí con un pespunte.
//   · Encima, lo demás bordado pieza a pieza (bordar): puntadas de satén en diagonal, contorno de hilo
//     oscuro, costura de puntos por dentro y una sombrita debajo.
//   · Las plataformas, parches: bordadas, con su costura alrededor y su canto.
//   · Lo medio transparente (el resplandor del sol, las estrellas, los copos) va estampado en la tela.
//
// Lo dibuja todo el código: nada de imágenes de otros ni hechas con IA.
//
// Las dos plataformas están en PUESTOS, y la pantalla (js/lucha/index.js) coloca con esos mismos números
// los pies de cada Pokémon, sus púas y sus pantallas: así siempre están encima de su plataforma.

// El ancho cambia con la forma del campo (se pone antes de pintar); el alto, no
let W = 320;
const H = 180;
const HORIZONTE = 74;
const ALTO_NUBES = 60; // la capa de las nubes: un tercio del campo (css/lucha.css, .lucha-nubes)

// ---------- Los seis ----------
//
// cielo: degradado de arriba abajo. suelo: las franjas, de lejos a cerca. tela: la del cielo y la del suelo.
// plataforma: [cara, canto, brillo]. Lo demás lo pinta cada uno a su manera (PAISAJES, abajo).

const ESCENAS = {
  pradera: {
    cielo: ["#4b9be0", "#66afea", "#8cc6f1", "#b9def6"], tela: ["media", "canale"],
    suelo: ["#98d474", "#86c663", "#74b653", "#63a646"],
    estampado: { motivo: ["a...a", ".a.a.", "..a.."], color: "#3f7e34", alfa: 0.08, paso: [16, 9] },
    plataforma: ["#a9dc80", "#4f8a3a", "#cdeea4"], nubes: ["#ffffff", "#eef4fb", "#c9dbee"]
  },
  atardecer: {
    cielo: ["#4c3474", "#8a4479", "#cf6466", "#f2955a", "#fbc77e"], tela: ["sarga", "espiga"],
    suelo: ["#ecbc6e", "#dea65a", "#cc904a", "#b97c3c"],
    estampado: { motivo: [".a.", "a.a", ".a.", "a.a", ".a."], color: "#8a5426", alfa: 0.08, paso: [14, 10] },
    plataforma: ["#f2cb8a", "#8c5832", "#ffe4ae"], nubes: ["#ffd9c2", "#f3a98e", "#c77686"]
  },
  noche: {
    cielo: ["#0a0e2c", "#121844", "#1c275a", "#2a3a74"], tela: ["arroz", "arroz"],
    suelo: ["#305a55", "#294e4a", "#224440", "#1c3835"],
    estampado: { motivo: [".a.", "aaa", ".a."], color: "#7ab0a4", alfa: 0.06, paso: [14, 9] },
    plataforma: ["#40706a", "#16302c", "#5e958a"], nubes: ["#6a78b4", "#525f9c", "#3c4884"]
  },
  nieve: {
    cielo: ["#87abd2", "#a1bfe0", "#bfd4ec", "#dde9f6"], tela: ["panal", "panal"],
    suelo: ["#f8fbfd", "#ebf2f9", "#dde8f3", "#cfdeed"], claro: "#8fa9c6",
    estampado: { motivo: ["a.a.a", ".aaa.", "aa.aa", ".aaa.", "a.a.a"], color: "#7f9ec4", alfa: 0.06, paso: [18, 11] },
    plataforma: ["#ffffff", "#8eaac8", "#ffffff"], nubes: ["#ffffff", "#eef4fb", "#c9dbee"]
  },
  playa: {
    cielo: ["#38a6e0", "#58b9ec", "#85cff3", "#bfe9fb"], tela: ["lino", "sarga"],
    suelo: ["#f8e8b6", "#f1da9f", "#e8cb8a", "#ddbc76"], claro: "#c9a465",
    estampado: { motivo: ["aa...", "..aa.", "....a"], color: "#b08a4a", alfa: 0.08, paso: [14, 8] },
    plataforma: ["#fcf0cc", "#be9455", "#fffbe8"], nubes: ["#ffffff", "#eef4fb", "#c9dbee"]
  },
  cueva: {
    cielo: ["#120d1a", "#1a1424", "#221a2e", "#2b2238"], tela: ["fieltro", "fieltro"],
    suelo: ["#4d415c", "#453953", "#3c3149", "#342a3f"],
    estampado: { motivo: [".a.", "a.a", ".a."], color: "#9a86c0", alfa: 0.07, paso: [14, 9] },
    plataforma: ["#726484", "#2a2234", "#9182a6"], nubes: null
  }
};

export const NOMBRES_ESCENAS = Object.keys(ESCENAS);

// Dónde está la plataforma de cada uno, en partes del campo: el centro (x, y) y el radio (rx, del ancho;
// ry, del alto). «pies»: dónde van los pies del Pokémon (un poco por debajo del centro de la plataforma).
export const PUESTOS = {
  suyo: { x: 0.7, y: 0.53, rx: 0.135, ry: 0.045 },
  mio: { x: 0.27, y: 0.86, rx: 0.19, ry: 0.075 }
};
for (const puesto of Object.values(PUESTOS)) puesto.pies = puesto.y + puesto.ry * 0.3;

// ---------- Azar ----------

// Un azar fijo a partir de un texto (el id del combate)
function azarFijo(texto) {
  let h = 2166136261;
  for (const letra of String(texto)) h = Math.imul(h ^ letra.charCodeAt(0), 16777619);
  return () => {
    h += 0x6d2b79f5;
    let x = h;
    x = Math.imul(x ^ (x >>> 15), x | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

export function escenaDe(id) {
  return NOMBRES_ESCENAS[Math.floor(azarFijo(id)() * NOMBRES_ESCENAS.length)];
}

// ---------- El lienzo ----------

// Trama de Bayer 4×4: para pasar de un color a otro sin degradado suave (como en los juegos)
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((n) => (n + 0.5) / 16);
const umbral = (x, y) => BAYER[(y & 3) * 4 + (x & 3)];

const colores = new Map();
const rgb = (c) => {
  if (typeof c !== "string") return c;
  if (!colores.has(c)) colores.set(c, [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)]);
  return colores.get(c);
};
const mezclar = (a, b, cuanto) => rgb(a).map((c, i) => Math.round(c + (rgb(b)[i] - c) * cuanto));

// poner(x, y, COSER): una puntada de la costura de la pieza (bordar la cose por dentro)
const COSER = "coser";

// Un lienzo de píxeles. envolver: lo que se sale por un lado entra por el otro (la tira de las nubes).
// alfa: lo opaco que queda (0…1). Lo medio transparente sobre lo macizo se mezcla con ello.
function lienzo(ancho, alto, envolver = false) {
  const datos = new Uint8ClampedArray(ancho * alto * 4);
  const costuras = new Uint8Array(ancho * alto);
  const poner = (x, y, color, alfa = 1) => {
    x = Math.round(x);
    y = Math.round(y);
    if (envolver) x = ((x % ancho) + ancho) % ancho;
    if (x < 0 || y < 0 || x >= ancho || y >= alto) return;
    const k = y * ancho + x;
    if (color === COSER) {
      costuras[k] = 1;
      return;
    }
    if (alfa >= 0.8) costuras[k] = 0; // (lo que se pinta encima tapa la costura de debajo)
    const i = k * 4;
    const [r, g, b] = rgb(color);
    if (alfa < 1 && datos[i + 3] >= 200) {
      datos[i] += (r - datos[i]) * alfa;
      datos[i + 1] += (g - datos[i + 1]) * alfa;
      datos[i + 2] += (b - datos[i + 2]) * alfa;
      return;
    }
    datos[i] = r;
    datos[i + 1] = g;
    datos[i + 2] = b;
    datos[i + 3] = Math.round(alfa * 255);
  };
  return { datos, costuras, poner, ancho, alto, envolver };
}

// Una capa encima de otra (la de abajo, opaca; la de encima, del mismo ancho y pegada arriba)
function encima(abajo, capa) {
  const a = abajo.datos;
  const c = capa.datos;
  for (let i = 0; i < c.length; i += 4) {
    const alfa = c[i + 3];
    if (!alfa) continue;
    const f = alfa / 255;
    for (let k = 0; k < 3; k++) a[i + k] += (c[i + k] - a[i + k]) * f;
  }
}

// Una capa aparte, se pinta, se borda y se pone encima
function capaBordada(base, pintar, opciones = {}, alto = H) {
  const capa = lienzo(base.ancho, alto, base.envolver);
  pintar(capa);
  bordar(capa, opciones);
  encima(base, capa);
}

// ---------- El bordado (como bordarDibujo de herramientas/generar-fondos-pixel.mjs) ----------
//
// Cada pieza maciza (lo casi opaco; lo medio transparente se queda estampado) con
//   · puntadas de satén: rayas en diagonal un poco más claras y más oscuras por dentro;
//   · un contorno de hilo por fuera, de su color más oscuro (contornoClaro: el de las piezas muy claras,
//     que oscurecido sale gris: azulado en la nieve);
//   · costura de puntos clara por dentro: la que apunta cada pieza al pintarse (poner(x, y, COSER)) y, lejos
//     de esa, a tres píxeles del borde en las piezas gruesas (sinCostura: solo la que apunte la pieza);
//   · y debajo, una sombrita: el bordado abulta sobre la tela.
// cortes: los lados del lienzo por los que la pieza sigue (las colinas por abajo): ahí ni contorno ni costura.
function bordar(l, { sinCostura = false, hilo = null, contornoClaro = null, cortes = {} } = {}) {
  const { datos, costuras, ancho, alto, envolver } = l;
  const MACIZO = 200;
  const dentro = (x, y) => {
    if (envolver) x = ((x % ancho) + ancho) % ancho;
    else if (x < 0 || x >= ancho) return null;
    if (y < 0 || y >= alto) return null;
    return y * ancho + x;
  };
  const macizo = (x, y) => {
    if (!envolver && (x < 0 || x >= ancho)) {
      if (!cortes[x < 0 ? "izquierda" : "derecha"]) return false;
      x = x < 0 ? 0 : ancho - 1;
    }
    if (y < 0 || y >= alto) {
      if (!cortes[y < 0 ? "arriba" : "abajo"]) return false;
      y = y < 0 ? 0 : alto - 1;
    }
    return datos[dentro(x, y) * 4 + 3] >= MACIZO;
  };
  const LADOS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  // Solo por donde hay algo (y lo de alrededor: el contorno y la sombra): casi todas las capas son pequeñas
  let [x0, x1, y0, y1] = [ancho, -1, alto, -1];
  for (let y = 0; y < alto; y++) {
    for (let x = 0; x < ancho; x++) {
      const k = y * ancho + x;
      if (!datos[k * 4 + 3] && !costuras[k]) continue;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    }
  }
  if (x1 < 0) return;
  [x0, x1, y0, y1] = envolver ? [0, ancho - 1, Math.max(0, y0 - 3), Math.min(alto - 1, y1 + 3)]
    : [Math.max(0, x0 - 3), Math.min(ancho - 1, x1 + 3), Math.max(0, y0 - 3), Math.min(alto - 1, y1 + 3)];
  // Distancia (a pasos) hasta lo que no es macizo
  const lejos = new Int16Array(ancho * alto);
  let cola = [];
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      if (!macizo(x, y)) continue;
      if (LADOS.some(([dx, dy]) => !macizo(x + dx, y + dy))) {
        lejos[y * ancho + x] = 1;
        cola.push(y * ancho + x);
      }
    }
  }
  while (cola.length) {
    const siguiente = [];
    for (const k of cola) {
      const x = k % ancho;
      const y = (k - x) / ancho;
      for (const [dx, dy] of LADOS) {
        const j = dentro(x + dx, y + dy);
        if (j === null || datos[j * 4 + 3] < MACIZO || lejos[j]) continue;
        lejos[j] = lejos[k] + 1;
        siguiente.push(j);
      }
    }
    cola = siguiente;
  }
  const cercaDeCostura = new Uint8Array(ancho * alto);
  for (let k = 0; k < costuras.length; k++) {
    if (!costuras[k]) continue;
    const x = k % ancho;
    const y = (k - x) / ancho;
    for (let dy = -3; dy <= 3; dy++) {
      for (let dx = -3; dx <= 3; dx++) {
        const j = dentro(x + dx, y + dy);
        if (j !== null) cercaDeCostura[j] = 1;
      }
    }
  }
  const antes = datos.slice();
  const hacia = (i, color, cuanto) => {
    for (let c = 0; c < 3; c++) datos[i + c] = antes[i + c] + (color[c] - antes[i + c]) * cuanto;
  };
  const BLANCO = [255, 255, 255];
  const NEGRO = [0, 0, 0];
  const colorHilo = hilo && rgb(hilo[0]);
  const claro = contornoClaro && rgb(contornoClaro);
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const k = y * ancho + x;
      const i = k * 4;
      const d = lejos[k];
      if (d) {
        // Costura: a 3 del borde, solo donde la pieza es gruesa (algo a 4 o más justo al lado)
        const gruesa = d === 3 && !sinCostura && LADOS.some(([dx, dy]) => {
          const j = dentro(x + dx, y + dy);
          return j !== null && lejos[j] >= 4;
        });
        const luz = 0.3 * antes[i] + 0.59 * antes[i + 1] + 0.11 * antes[i + 2];
        const coser = costuras[k] || (gruesa && !cercaDeCostura[k] && (x + y) % 2 === 0);
        if (coser && colorHilo) hacia(i, colorHilo, hilo[1]);
        else if (coser) hacia(i, luz > 200 ? NEGRO : BLANCO, luz > 200 ? 0.3 : luz < 90 ? 0.22 : 0.55);
        else if (d >= 2) {
          const raya = (((x - y) % 3) + 3) % 3;
          if (raya === 0) hacia(i, BLANCO, 0.16);
          else if (raya === 1) hacia(i, NEGRO, 0.08);
        }
        continue;
      }
      // Fuera de la pieza: el contorno (del color de la pieza de al lado, más oscuro) y la sombra debajo
      let vecina = null;
      for (const [dx, dy] of LADOS) {
        const j = dentro(x + dx, y + dy);
        if (j !== null && antes[j * 4 + 3] >= MACIZO) {
          vecina = j * 4;
          break;
        }
      }
      if (vecina !== null && antes[i + 3] < MACIZO) {
        const esClara = 0.3 * antes[vecina] + 0.59 * antes[vecina + 1] + 0.11 * antes[vecina + 2] > 200;
        for (let c = 0; c < 3; c++) datos[i + c] = claro && esClara ? claro[c] : antes[vecina + c] * 0.55;
        datos[i + 3] = 255;
        continue;
      }
      const arriba = dentro(x, y - 1);
      const arriba2 = dentro(x, y - 2);
      if (arriba !== null && arriba2 !== null && antes[i + 3] === 0 && antes[arriba * 4 + 3] === 0 && antes[arriba2 * 4 + 3] >= MACIZO) {
        datos[i] = 0;
        datos[i + 1] = 0;
        datos[i + 2] = 0;
        datos[i + 3] = 60;
      }
    }
  }
}

// ---------- La tela ----------
//
// Su punto, repetido por todo lo que se diga: W y w, luz; K y k, sombra; «.», nada (las de la Tienda).
const TELAS = {
  media: ["wW..Kk", ".wWKk.", "k.WK.k", "Kk..kK"],
  arroz: ["Wk..", "kK..", "..Wk", "..kK"],
  canale: ["Ww.K", "Ww.K", "w..k"],
  lino: ["W.w.", ".k.K"],
  sarga: ["W.k.", ".W.k", "k.W.", ".k.W"],
  panal: ["..Ww..", ".k..W.", "k....w", "k....W", ".k..w.", "..kK.."],
  fieltro: ["w...k...", "..k...w.", ".w....k.", "....w...", "k.....w.", "...k....", ".w...k..", "......wk"],
  espiga: Array.from({ length: 4 }, (_, y) => Array.from({ length: 8 }, (_, x) => {
    const v = x < 4 ? (((x - y) % 4) + 4) % 4 : (x + y) % 4;
    return v === 0 ? "W" : v === 2 ? "k" : ".";
  }).join(""))
};
const LUZ_PUNTO = { W: ["#ffffff", 0.13], w: ["#ffffff", 0.06], K: ["#000000", 0.12], k: ["#000000", 0.06] };

function tejer(l, tela, y0, y1, fuerza = 1) {
  const patron = TELAS[tela];
  for (let y = Math.max(0, y0); y < Math.min(l.alto, y1); y++) {
    const fila = patron[y % patron.length];
    for (let x = 0; x < l.ancho; x++) {
      const punto = LUZ_PUNTO[fila[x % fila.length]];
      if (punto) l.poner(x, y, punto[0], punto[1] * fuerza);
    }
  }
}

// ---------- Piezas ----------

// Degradado vertical por bandas con trama entre una y otra
function degradado(l, y0, y1, lista) {
  const tonos = lista.map(rgb);
  for (let y = y0; y < y1; y++) {
    const t = ((y - y0) / Math.max(1, y1 - y0 - 1)) * (tonos.length - 1);
    const banda = Math.min(tonos.length - 2, Math.floor(t));
    const parte = t - banda;
    for (let x = 0; x < l.ancho; x++) l.poner(x, y, parte > umbral(x, y) ? tonos[banda + 1] : tonos[banda]);
  }
}

function disco(l, cx, cy, r, color, a = 1) {
  for (let y = -Math.ceil(r); y <= r; y++) for (let x = -Math.ceil(r); x <= r; x++) if (x * x + y * y <= r * r + r * 0.6) l.poner(cx + x, cy + y, color, a);
}

// Un resplandor estampado: puntos de trama, más densos cerca del centro
function resplandor(l, cx, cy, r0, r1, color, fuerza = 0.55) {
  for (let y = Math.floor(cy - r1); y <= cy + r1; y++) {
    for (let x = Math.floor(cx - r1); x <= cx + r1; x++) {
      const d = Math.hypot(x - cx, y - cy);
      if (d > r0 && d < r1 && (1 - (d - r0) / (r1 - r0)) * fuerza > umbral(x, y)) l.poner(x, y, color);
    }
  }
}

// La costura de unas bolas que se montan (nubes, copas, rocas): cada una, un arco a «dentro» píxeles de su
// borde, a trozos de dos puntadas, solo por donde no queda dentro de otra; las pequeñas, sin costura
function coserBolas(l, bolas, dentro = 2.2) {
  const hechas = new Set();
  bolas.forEach(([x, y, r], i) => {
    const rr = r - dentro;
    if (rr < 2) return;
    const n = Math.ceil(2 * Math.PI * rr * 1.5);
    let paso = 0;
    for (let k = 0; k < n; k++) {
      const ang = (2 * Math.PI * k) / n;
      const px = Math.round(x + Math.cos(ang) * rr);
      const py = Math.round(y + Math.sin(ang) * rr);
      const clave = `${px},${py}`;
      if (hechas.has(clave)) continue;
      hechas.add(clave);
      paso++;
      if (bolas.some(([ox, oy, or], j) => j !== i && Math.hypot(px - ox, py - oy) < or - dentro + 0.5)) continue;
      if (paso % 4 < 2) l.poner(px, py, COSER);
    }
  });
}

// Una costura por el medio de una pieza alargada: puntos de dos en dos
function coserEje(l, puntos) {
  puntos.forEach(([x, y], k) => {
    if (k % 4 < 2) l.poner(x, y, COSER);
  });
}

// Bolas montadas (copas, nubes, rocas): la sombra, el tono y la luz arriba a la izquierda, y su costura
function bolas(l, lista, [claro, medio, sombra], conCostura = true) {
  for (const [x, y, r] of lista) disco(l, x, y, r, sombra);
  for (const [x, y, r] of lista) disco(l, x - 1, y - 1, r - 1, medio);
  for (const [x, y, r] of lista) if (r > 3) disco(l, x - 2, y - 2, r - 3, claro);
  if (conCostura) coserBolas(l, lista.map(([x, y, r]) => [x - 0.5, y - 0.5, r - 0.5]));
}

// Una nube esponjosa: bultos de tamaños distintos con la base plana (más grandes hacia el medio)
function nube(l, azar, cx, base, ancho, tonos) {
  const lista = [];
  for (let k = -ancho + 2; k <= ancho - 2; k += 3 + Math.floor(azar() * 3)) {
    const centro = 1 - Math.abs(k) / ancho;
    const r = Math.max(2, Math.round(2 + centro * ancho * 0.42 + azar() * 3));
    lista.push([cx + k, base - r + 2, r]);
  }
  bolas(l, lista, tonos);
  for (let x = cx - ancho; x <= cx + ancho; x++) {
    l.poner(x, base + 1, tonos[2]);
    l.poner(x, base, umbral(x, base) < 0.5 ? tonos[2] : tonos[1]);
  }
}

// Una silueta de montes o colinas: el alto de cada columna con ondas ([vueltas en el ancho de 320, peso]);
// la ladera que mira a la izquierda, con el borde más claro (la luz viene de ahí). nieve: hasta qué altura
// llevan nieve las cumbres. Devuelve la altura de cada columna, para poner cosas encima.
function monte(l, azar, { base, alto, ondas, color, claro, nieve = 0, colorNieve = ["#ffffff", "#dde8f3"], hasta = l.alto }) {
  const fases = ondas.map(() => azar() * Math.PI * 2);
  const altura = (x) => base - alto * (0.5 + ondas.reduce((s, [k, p], i) => s + Math.sin((2 * Math.PI * k * x) / 320 + fases[i]) * p, 0));
  const tope = [];
  for (let x = 0; x < l.ancho; x++) {
    const y0 = Math.round(altura(x));
    tope.push(y0);
    const subiendo = altura(x + 1) < altura(x - 1);
    for (let y = y0; y < hasta; y++) {
      let c = y - y0 < 2 && subiendo ? claro : color;
      if (nieve && y < nieve && y - y0 < 7 - (y - y0 > 3 && umbral(x, y) > 0.5 ? 3 : 0)) c = colorNieve[subiendo ? 0 : 1];
      l.poner(x, y, c);
    }
  }
  return tope;
}

// Un pino de tres pisos (nevado: con nieve en cada piso), con su costura de arriba abajo
function pino(l, x, y, alto, [oscuro, claro, nieve], nevado = false) {
  const tramo = Math.ceil(alto / 3);
  for (let fila = 0; fila < alto; fila++) {
    const ancho = Math.floor((fila % tramo) * 0.8 + fila / 3) + 1;
    const conNieve = nevado && fila % tramo < 1;
    for (let dx = -ancho; dx <= ancho; dx++) l.poner(x + dx, y - alto + fila, conNieve ? nieve : dx < 0 ? claro : oscuro);
  }
  l.poner(x, y, "#4a3424");
  l.poner(x, y + 1, "#4a3424");
  if (alto >= 9) coserEje(l, Array.from({ length: alto - 4 }, (_, k) => [x, y - alto + 3 + k]));
}

// Un árbol de copa redonda: el tronco y unas bolas de hojas
function arbol(l, azar, x, y, tam, tonos, tronco = "#6a4a30") {
  const alto = Math.round(tam * 0.45);
  for (let k = 0; k < alto; k++) {
    l.poner(x, y - k, tronco);
    l.poner(x + 1, y - k, k % 3 ? tronco : "#4e3420");
  }
  const r = Math.max(3, Math.round(tam * 0.42));
  const cy = y - alto - r + 2;
  bolas(l, [
    [x - r * 0.75, cy + r * 0.35, Math.round(r * 0.7)],
    [x + 1 + r * 0.8, cy + r * 0.4, Math.round(r * 0.65)],
    [x + 0.5, cy - (azar() < 0.5 ? 1 : 0), r]
  ].map(([bx, by, br]) => [Math.round(bx), Math.round(by), br]), tonos);
}

// Una palmera: el tronco curvo (a un lado o al otro) y sus hojas colgando
function palmera(l, x, y, tam, [oscuro, claro, tronco], lado = 1) {
  for (let i = 0; i < tam; i++) {
    const tx = x + lado * Math.round(Math.sin(i / tam) * 4);
    l.poner(tx, y - i, i % 3 ? tronco : "#6a4a2a");
    l.poner(tx + 1, y - i, "#6a4a2a");
  }
  const cx = x + lado * 4;
  const cy = y - tam;
  for (const [dx, dy] of [[-1, 0.4], [1, 0.4], [-0.75, -0.3], [0.75, -0.3], [-0.2, -0.8], [0.3, -0.7]]) {
    for (let k = 1; k <= tam * 0.55; k++) {
      const caida = (k * k) / (tam * 1.1);
      l.poner(cx + dx * k, cy + dy * k + caida, k % 2 ? oscuro : claro);
      l.poner(cx + dx * k, cy + dy * k + caida + 1, oscuro);
    }
  }
  l.poner(cx, cy + 1, "#7a5230");
  l.poner(cx + 1, cy + 1, "#7a5230");
}

// Un cristal: un prisma que sube inclinado y acaba en punta, con la cara izquierda clara y su costura
function cristal(l, x, base, alto, ancho, inclina, [oscuro, medio, claro]) {
  const anchoEn = (k) => Math.max(0, Math.round(Math.min(ancho, ((alto - k) * ancho) / Math.max(1, ancho * 1.6))));
  const eje = [];
  for (let k = 0; k < alto; k++) {
    const w = anchoEn(k);
    const cx = Math.round(x + inclina * k);
    for (let j = -w; j <= w; j++) l.poner(cx + j, base - k, j < -w / 3 ? claro : j <= w / 3 ? medio : oscuro);
    if (k > 0 && k < alto - 3 && w >= 2) eje.push([cx, base - k]);
  }
  l.poner(Math.round(x + inclina * (alto - 2)), base - alto + 2, "#ffffff");
  coserEje(l, eje);
}

function racimo(l, x, base, escala, tonos) {
  for (const [dx, alto, ancho, inclina] of [[-7, 9, 2, -0.4], [6, 11, 2, 0.4], [-3, 15, 2, -0.15], [3, 13, 2, 0.18], [0, 20, 3, 0]]) {
    cristal(l, x + Math.round(dx * escala), base, Math.round(alto * escala), Math.max(1, Math.round(ancho * escala)), inclina, tonos);
  }
}

// Una estalactita que cuelga desde arriba (y0), con la cara izquierda clara y su costura
function estalactita(l, x, y0, largo, ancho, [oscuro, medio, claro]) {
  const eje = [];
  for (let k = 0; k < largo; k++) {
    const w = Math.round(ancho * (1 - k / largo) ** 0.8);
    for (let j = -w; j <= w; j++) l.poner(x + j, y0 + k, j < -w / 2 ? claro : j <= w / 3 ? medio : oscuro);
    if (k > 0 && k < largo - 2 && w >= 2) eje.push([x, y0 + k]);
  }
  coserEje(l, eje);
}

// Un destello de cuatro puntas, estampado
function destello(l, x, y, color, grande = false, a = 1) {
  const puntas = grande ? [[0, -2], [0, -1], [0, 1], [0, 2], [-2, 0], [-1, 0], [1, 0], [2, 0]] : [[0, -1], [0, 1], [-1, 0], [1, 0]];
  for (const [dx, dy] of puntas) l.poner(x + dx, y + dy, color, a * 0.85);
  l.poner(x, y, "#ffffff", a);
}

// Una crucecita de punto de cruz (las estrellas): «x» de tres por tres
function puntoDeCruz(l, x, y, color, a = 1) {
  for (const [dx, dy] of [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]]) l.poner(x + dx, y + dy, color, a);
}

// ---------- Lo propio de cada escenario ----------

// Una valla de madera de x0 a x1, con la base en y: postes cada seis y dos travesaños
function valla(l, x0, x1, y) {
  for (let x = x0; x <= x1; x++) {
    l.poner(x, y - 5, "#c8935a");
    l.poner(x, y - 4, "#9a6a3a");
    l.poner(x, y - 2, "#c8935a");
    l.poner(x, y - 1, "#9a6a3a");
  }
  for (let x = x0; x <= x1; x += 6) {
    for (let k = 0; k < 8; k++) {
      l.poner(x, y + 1 - k, k === 7 ? "#e0b07a" : "#b07e48");
      l.poner(x + 1, y + 1 - k, "#8a5a30");
    }
  }
}

// Un molino de campo: la torre (más ancha abajo), el tejadillo y cuatro aspas en aspa
function molino(l, x, base, [oscuro, medio, claro, aspa]) {
  const alto = 20;
  for (let k = 0; k < alto; k++) {
    const w = Math.round(4 - (k / alto) * 2);
    for (let j = -w; j <= w; j++) l.poner(x + j, base - k, j < -w / 3 ? claro : j > w / 2 ? oscuro : medio);
  }
  for (let j = -4; j <= 4; j++) l.poner(x + j, base - alto, oscuro);
  for (let j = -3; j <= 3; j++) l.poner(x + j, base - alto - 1, oscuro);
  for (let j = -1; j <= 1; j++) l.poner(x + j, base - alto - 2, oscuro);
  l.poner(x, base - 3, oscuro); // la puerta
  l.poner(x, base - 4, oscuro);
  const cx = x;
  const cy = base - alto + 2;
  for (const [dx, dy] of [[1, -1], [-1, -1], [1, 1], [-1, 1]]) {
    for (let k = 2; k <= 11; k++) {
      l.poner(cx + dx * k, cy + dy * k, aspa);
      if (k > 3) l.poner(cx + dx * k + dx, cy + dy * k, k % 2 ? claro : aspa); // la tela del aspa
    }
  }
  disco(l, cx, cy, 1, oscuro);
}

// Una cabaña de troncos con la ventana encendida
function cabana(l, x, base) {
  for (let y = 0; y < 9; y++) for (let j = -8; j <= 8; j++) l.poner(x + j, base - y, y % 3 === 0 ? "#5a3a26" : j < -5 ? "#8a5e3e" : "#74503a");
  for (let k = 0; k < 8; k++) for (let j = -10 + k; j <= 10 - k; j++) l.poner(x + j, base - 9 - k, k === 0 ? "#2a2030" : j < 0 ? "#4e3a4e" : "#3a2c40");
  for (let y = 3; y <= 5; y++) for (let j = 2; j <= 5; j++) l.poner(x + j, base - y, (j === 3 || y === 4) && j !== 5 ? "#ffd86a" : "#ffb83a");
  for (let y = 0; y <= 5; y++) for (let j = -5; j <= -3; j++) l.poner(x + j, base - y, "#3e2a1e");
  rect(l, x + 5, base - 19, 2, 5, "#4a3a3e"); // la chimenea
}

// Un muñeco de nieve con su bufanda, sus ojos de carbón y la nariz de zanahoria
function munecoDeNieve(l, x, base) {
  bolas(l, [[x, base - 4, 5], [x, base - 11, 4], [x, base - 17, 3]], ["#ffffff", "#eef3fa", "#c6d4e6"], false);
  for (let j = -3; j <= 3; j++) l.poner(x + j, base - 14, j % 2 ? "#d83a3a" : "#ff5a50");
  l.poner(x + 3, base - 13, "#d83a3a");
  l.poner(x + 3, base - 12, "#ff5a50");
  l.poner(x - 1, base - 18, "#2a2a32");
  l.poner(x + 1, base - 18, "#2a2a32");
  l.poner(x + 2, base - 17, "#ff8a2a");
  l.poner(x + 3, base - 17, "#ff8a2a");
  for (const y of [base - 10, base - 7, base - 4]) l.poner(x, y, "#2a2a32");
  // Los brazos, de rama
  for (let k = 0; k < 5; k++) {
    l.poner(x - 4 - k, base - 11 - Math.floor(k / 2), "#6a4a30");
    l.poner(x + 4 + k, base - 11 - Math.floor(k / 2), "#6a4a30");
  }
}

// Una sombrilla de rayas clavada en la arena, con su toalla
function sombrilla(l, x, base) {
  for (let k = 0; k < 15; k++) l.poner(x, base - k, "#e8e0d0");
  for (let y = 0; y < 6; y++) {
    const w = Math.round(10 * Math.sqrt(1 - ((5 - y) / 6) ** 2));
    for (let j = -w; j <= w; j++) l.poner(x + j, base - 20 + y, Math.floor((j + 12) / 4) % 2 ? "#ff5a5a" : "#ffffff");
  }
  for (let j = -10; j <= 10; j += 2) l.poner(x + j, base - 14, "#d83a3a");
  for (let y = 0; y < 3; y++) for (let j = 3; j <= 14; j++) l.poner(x + j, base - y + 1, Math.floor(j / 2) % 2 ? "#4aa8e0" : "#ffffff");
}

function rect(l, x, y, ancho, alto, color) {
  for (let dy = 0; dy < alto; dy++) for (let dx = 0; dx < ancho; dx++) l.poner(x + dx, y + dy, color);
}

// ---------- El suelo: franjas cosidas ----------
//
// Cuatro franjas de lejos a cerca (más altas cuanto más cerca), con la raya entre una y otra ondulada; en cada
// raya, el doblez (un píxel más oscuro) y debajo un pespunte claro, a trozos de dos.
const PARTES_SUELO = [0.13, 0.22, 0.3, 0.35];

function suelo(l, azar, e) {
  const y0 = HORIZONTE + 2;
  const total = H - y0;
  const rayas = [];
  let acumulado = y0;
  PARTES_SUELO.slice(0, -1).forEach((parte) => {
    acumulado += parte * total;
    const centro = acumulado;
    const fase = azar() * Math.PI * 2;
    const vueltas = 1 + Math.floor(azar() * 2);
    const amplitud = 1 + (centro - y0) / 26;
    rayas.push((x) => Math.round(centro + Math.sin((2 * Math.PI * vueltas * x) / 320 + fase) * amplitud));
  });
  const tonos = e.suelo.map(rgb);
  for (let x = 0; x < l.ancho; x++) {
    const cortes = rayas.map((raya) => raya(x));
    for (let y = y0; y < H; y++) {
      let franja = cortes.findIndex((c) => y < c);
      if (franja < 0) franja = tonos.length - 1;
      l.poner(x, y, tonos[franja]);
    }
    // El horizonte: un doblez
    l.poner(x, y0, mezclar(tonos[0], "#000000", 0.18));
    cortes.forEach((c, n) => {
      l.poner(x, c, mezclar(tonos[n + 1], "#000000", 0.05));
      if (x % 4 < 2) l.poner(x, c + 2, mezclar(tonos[n + 1], "#ffffff", 0.2));
    });
  }
  tejer(l, e.tela[1], y0 + 1, H, 0.75);
  if (e.estampado) estampar(l, e.estampado, y0 + 4);
}

// El estampado del suelo: un motivo pequeño repetido a tresbolillo (cada fila, corrida medio paso), medio
// transparente, como el dibujo impreso de una tela. estampado: { motivo (filas: «a», el color; «.», nada),
// color, alfa, paso: [a lo ancho, a lo alto] }
function estampar(l, { motivo, color, alfa, paso: [px, py] }, y0) {
  const alto = motivo.length;
  const ancho = motivo[0].length;
  for (let fila = 0, y = y0; y < H; fila++, y += py) {
    for (let x = fila % 2 ? Math.round(px / 2) : 0; x < l.ancho + ancho; x += px) {
      motivo.forEach((linea, dy) => [...linea].forEach((c, dx) => {
        if (c === "a" && y + dy < H) l.poner(x + dx - Math.floor(ancho / 2), y + dy - Math.floor(alto / 2), color, alfa);
      }));
    }
  }
}

// ---------- Los paisajes ----------
//
// Lo de cada escenario entre el cielo y el suelo. Cada función recibe el lienzo de fondo (ya con el cielo y
// su tela), el azar y el escenario; pinta lo estampado en el fondo y lo bordado en capas (capaBordada).
// lejosDelRival(x): si se puede poner algo alto ahí sin que quede detrás del Pokémon del rival. El suelo, donde
// están los Pokémon, se queda limpio: lo de cada uno va en el horizonte o pegado a él.
const lejosDelRival = (x, margen = 4) => Math.abs(x - W * PUESTOS.suyo.x) > W * PUESTOS.suyo.rx + margen;
// Unos cuantos repartidos a lo ancho (con algo de azar), a partir de x0
const repartidos = (azar, cuantos, x0 = 0) => Array.from({ length: cuantos }, (_, i) => Math.round(x0 + ((i + 0.2 + azar() * 0.6) * W) / cuantos));

const PAISAJES = {
  pradera(fondo, azar, e) {
    const sol = { x: Math.round(W * 0.84), y: 21, r: 10 };
    resplandor(fondo, sol.x, sol.y, sol.r + 1, sol.r * 2.8, "#fff3b0", 0.5);
    capaBordada(fondo, (l) => {
      disco(l, sol.x, sol.y, sol.r, "#f2b632");
      disco(l, sol.x - 1, sol.y - 1, sol.r - 1, "#ffd54f");
      disco(l, sol.x - 3, sol.y - 3, sol.r - 5, "#fff1a6");
      coserBolas(l, [[sol.x - 0.5, sol.y - 0.5, sol.r - 0.5]]);
    }, { sinCostura: true });
    capaBordada(fondo, (l) => monte(l, azar, { base: HORIZONTE - 8, alto: 34, ondas: [[1.1, 0.35], [2.4, 0.2], [5.3, 0.06]], color: "#8fb2d4", claro: "#b0cbe6", nieve: HORIZONTE - 30 }), { cortes: { abajo: true } }, HORIZONTE + 2);
    let tope = [];
    capaBordada(fondo, (l) => {
      tope = monte(l, azar, { base: HORIZONTE + 4, alto: 14, ondas: [[0.8, 0.4], [1.9, 0.25]], color: "#5c9f4c", claro: "#7fbf62" });
    }, { cortes: { abajo: true } }, HORIZONTE + 2);
    capaBordada(fondo, (l) => {
      for (const x of repartidos(azar, Math.round(W / 26))) {
        if (!lejosDelRival(x, 10)) continue;
        const tam = 12 + Math.floor(azar() * 8);
        arbol(l, azar, x, Math.min(HORIZONTE + 1, tope[Math.max(0, Math.min(W - 1, x))] + 4), tam, ["#7cc061", "#4d9445", "#2f6a34"]);
      }
    }, {}, HORIZONTE + 3);
    // Una valla, a la izquierda, ya en la hierba
    capaBordada(fondo, (l) => valla(l, 2, Math.round(W * 0.3), HORIZONTE + 9), { sinCostura: true });
  },
  atardecer(fondo, azar) {
    const sol = { x: Math.round(W * 0.24), y: HORIZONTE - 18, r: 17 };
    resplandor(fondo, sol.x, sol.y, sol.r + 1, sol.r * 2.4, "#ffd08a", 0.6);
    // Bandadas de pájaros, a lo lejos
    for (let i = 0; i < 3; i++) {
      const bx = Math.round(W * (0.42 + i * 0.13) + azar() * 20);
      const by = 12 + Math.floor(azar() * 20);
      for (const [dx, dy] of [[-2, -1], [-1, 0], [0, 1], [1, 0], [2, -1]]) fondo.poner(bx + dx, by + dy, "#4a2848");
      for (const [dx, dy] of [[-1, -1], [0, 0], [1, -1]]) fondo.poner(bx + 6 + dx, by + 4 + dy, "#4a2848");
    }
    capaBordada(fondo, (l) => {
      disco(l, sol.x, sol.y, sol.r, "#f0803a");
      disco(l, sol.x - 1, sol.y - 1, sol.r - 1, "#ffad4f");
      disco(l, sol.x - 3, sol.y - 3, sol.r - 6, "#ffd98a");
      coserBolas(l, [[sol.x - 0.5, sol.y - 0.5, sol.r - 0.5]]);
    }, { sinCostura: true });
    capaBordada(fondo, (l) => monte(l, azar, { base: HORIZONTE - 4, alto: 30, ondas: [[0.9, 0.35], [2.2, 0.22], [4.7, 0.07]], color: "#b75f78", claro: "#d27d8c" }), { cortes: { abajo: true } }, HORIZONTE + 2);
    let tope = [];
    capaBordada(fondo, (l) => {
      tope = monte(l, azar, { base: HORIZONTE + 4, alto: 13, ondas: [[1.3, 0.4], [3.1, 0.2]], color: "#7c3d62", claro: "#9a527a" });
    }, { cortes: { abajo: true } }, HORIZONTE + 2);
    // Un molino, a la derecha, recortado contra el cielo (sin pinos alrededor: se perdía entre ellos)
    const xMolino = Math.round(W * 0.93);
    capaBordada(fondo, (l) => {
      for (const x of repartidos(azar, Math.round(W / 16))) {
        if (!lejosDelRival(x, 8) || Math.abs(x - xMolino) < 16) continue;
        pino(l, x, Math.min(HORIZONTE + 1, tope[Math.max(0, Math.min(W - 1, x))] + 5), 11 + Math.floor(azar() * 9), ["#3a2140", "#55305a", "#000000"]);
      }
    }, {}, HORIZONTE + 3);
    capaBordada(fondo, (l) => molino(l, xMolino, Math.min(HORIZONTE + 2, tope[Math.min(W - 1, xMolino)] + 6), ["#5a2a4c", "#7e4466", "#a0607e", "#4a2040"]), { sinCostura: true }, HORIZONTE + 3);
  },
  noche(fondo, azar) {
    // Estrellas: crucecitas de punto de cruz y alguna con destello
    for (let i = 0; i < W / 5; i++) {
      const x = Math.floor(azar() * W);
      const y = 2 + Math.floor(azar() * (HORIZONTE - 22));
      if (i % 7 === 0) destello(fondo, x, y, "#c9d4ff", i % 14 === 0);
      else if (i % 3 === 0) puntoDeCruz(fondo, x, y, i % 2 ? "#fff6c8" : "#c9d4ff", 0.9);
      else fondo.poner(x, y, "#aab8f0", 0.8);
    }
    const luna = { x: Math.round(W * 0.8), y: 22, r: 10 };
    resplandor(fondo, luna.x, luna.y, luna.r + 1, luna.r * 2.6, "#8a9ae0", 0.5);
    capaBordada(fondo, (l) => {
      for (let y = -luna.r; y <= luna.r; y++) {
        for (let x = -luna.r; x <= luna.r; x++) {
          if (x * x + y * y > luna.r * luna.r) continue;
          if ((x - luna.r * 0.55) ** 2 + (y + luna.r * 0.3) ** 2 <= (luna.r * 0.85) ** 2) continue;
          l.poner(luna.x + x, luna.y + y, x + y > luna.r * 0.1 ? "#e6d080" : "#fff2b8");
        }
      }
    }, { hilo: ["#8a7a40", 0.5] });
    capaBordada(fondo, (l) => monte(l, azar, { base: HORIZONTE - 6, alto: 30, ondas: [[1, 0.35], [2.6, 0.2], [5.5, 0.06]], color: "#2c3870", claro: "#3e4c8c" }), { cortes: { abajo: true } }, HORIZONTE + 2);
    let tope = [];
    capaBordada(fondo, (l) => {
      tope = monte(l, azar, { base: HORIZONTE + 4, alto: 12, ondas: [[0.9, 0.4], [2.1, 0.25]], color: "#1c3d48", claro: "#27525e" });
    }, { cortes: { abajo: true } }, HORIZONTE + 2);
    capaBordada(fondo, (l) => {
      for (const x of repartidos(azar, Math.round(W / 13))) {
        if (!lejosDelRival(x, 8) || Math.abs(x - W * 0.12) < 9) continue; // (ni delante de la cabaña)
        pino(l, x, Math.min(HORIZONTE + 1, tope[Math.max(0, Math.min(W - 1, x))] + 5), 12 + Math.floor(azar() * 10), ["#0f2632", "#1a3a48", "#000000"]);
      }
    }, {}, HORIZONTE + 3);
    // Una cabaña entre los pinos, con la ventana encendida (su luz: noche_encima)
    capaBordada(fondo, (l) => cabana(l, Math.round(W * 0.12), HORIZONTE + 6), { sinCostura: true });
  },
  // La luz de la ventana y las luciérnagas, entre los pinos (encima de todo: brillan)
  noche_encima(fondo, azar) {
    resplandor(fondo, Math.round(W * 0.12) + 4, HORIZONTE + 2, 2.5, 7, "#ffe08a", 0.22);
    for (let i = 0; i < W / 30; i++) {
      const x = Math.floor(azar() * W);
      const y = HORIZONTE - 14 + Math.floor(azar() * 16);
      if (!lejosDelRival(x, 6)) continue;
      resplandor(fondo, x, y, 0.5, 4, "#d8ff7a", 0.45);
      fondo.poner(x, y, "#f4ffb0");
    }
  },

  nieve(fondo, azar, e) {
    // Copos cayendo, estampados
    for (let i = 0; i < W / 8; i++) {
      const x = Math.floor(azar() * W);
      const y = Math.floor(azar() * (HORIZONTE - 8));
      if (i % 5 === 0) destello(fondo, x, y, "#ffffff", false, 0.9);
      else fondo.poner(x, y, "#ffffff", 0.85);
    }
    const sol = { x: Math.round(W * 0.18), y: 19, r: 8 };
    resplandor(fondo, sol.x, sol.y, sol.r + 1, sol.r * 2.6, "#ffffff", 0.5);
    capaBordada(fondo, (l) => {
      disco(l, sol.x, sol.y, sol.r, "#f6e6a8");
      disco(l, sol.x - 1, sol.y - 1, sol.r - 2, "#fff8dc");
    }, { contornoClaro: e.claro, hilo: ["#c8a050", 0.4] });
    capaBordada(fondo, (l) => monte(l, azar, { base: HORIZONTE - 6, alto: 36, ondas: [[1, 0.35], [2.3, 0.22], [5.1, 0.07]], color: "#93abc6", claro: "#b2c6dc", nieve: HORIZONTE - 22 }), { cortes: { abajo: true }, contornoClaro: e.claro, hilo: ["#6a8cb4", 0.45] }, HORIZONTE + 2);
    let tope = [];
    capaBordada(fondo, (l) => {
      tope = monte(l, azar, { base: HORIZONTE + 4, alto: 12, ondas: [[0.8, 0.4], [2, 0.25]], color: "#e3ecf6", claro: "#ffffff" });
    }, { cortes: { abajo: true }, contornoClaro: e.claro, hilo: ["#6a8cb4", 0.45] }, HORIZONTE + 2);
    capaBordada(fondo, (l) => {
      for (const x of repartidos(azar, Math.round(W / 17))) {
        if (!lejosDelRival(x, 8)) continue;
        pino(l, x, Math.min(HORIZONTE + 1, tope[Math.max(0, Math.min(W - 1, x))] + 5), 12 + Math.floor(azar() * 9), ["#2c5654", "#3e6e6a", "#ffffff"], true);
      }
    }, { contornoClaro: e.claro }, HORIZONTE + 3);
    // Un muñeco de nieve, a la izquierda
    capaBordada(fondo, (l) => munecoDeNieve(l, Math.round(W * 0.09), HORIZONTE + 12), { sinCostura: true, contornoClaro: e.claro });
  },
  playa(fondo, azar, e) {
    const sol = { x: Math.round(W * 0.86), y: 19, r: 9 };
    resplandor(fondo, sol.x, sol.y, sol.r + 1, sol.r * 2.8, "#fff6b0", 0.5);
    capaBordada(fondo, (l) => {
      disco(l, sol.x, sol.y, sol.r, "#f2b632");
      disco(l, sol.x - 1, sol.y - 1, sol.r - 1, "#ffd54f");
      disco(l, sol.x - 3, sol.y - 3, sol.r - 5, "#fff1a6");
      coserBolas(l, [[sol.x - 0.5, sol.y - 0.5, sol.r - 0.5]]);
    }, { sinCostura: true });
    // El mar: una pieza de lejos (oscuro) a cerca (claro), con las olas a rayas; y una isla a lo lejos
    capaBordada(fondo, (l) => {
      degradado(l, HORIZONTE - 15, HORIZONTE + 3, ["#1a78b0", "#2592c4", "#3cacd6", "#64c6e4"]);
      for (let i = 0; i < W / 4; i++) {
        const x = Math.floor(azar() * W);
        const y = HORIZONTE - 13 + Math.floor(azar() * 15);
        const largo = 2 + Math.floor(azar() * 4);
        for (let k = 0; k < largo; k++) l.poner(x + k, y, "#c8f0ff", 0.55);
      }
    }, { cortes: { abajo: true, izquierda: true, derecha: true }, sinCostura: true }, HORIZONTE + 2);
    // Una isla a lo lejos: arena, una loma verde y dos palmeras
    const isla = Math.round(W * (0.34 + azar() * 0.1));
    const orillaIsla = HORIZONTE - 11;
    capaBordada(fondo, (l) => {
      for (let x = -20; x <= 20; x++) {
        const alto = Math.round(8 * Math.cos((x / 21) * (Math.PI / 2)) ** 0.7);
        for (let y = 0; y < alto; y++) l.poner(isla + x, orillaIsla - y, y < 2 ? "#f2dc9e" : y >= alto - 2 && x < 0 ? "#7cc062" : "#4e9446");
      }
      palmera(l, isla - 6, orillaIsla - 6, 12, ["#2f7a44", "#4f9e58", "#8a6440"], -1);
      palmera(l, isla + 5, orillaIsla - 7, 10, ["#2f7a44", "#4f9e58", "#8a6440"], 1);
    });
    // La orilla: la espuma en ondas
    capaBordada(fondo, (l) => {
      for (let x = 0; x < W; x++) {
        const y = HORIZONTE + 2 + Math.round(Math.sin(x / 5) * 1.2);
        l.poner(x, y, "#ffffff");
        l.poner(x, y + 1, (x >> 2) % 2 ? "#ffffff" : "#e2f4fb");
      }
    }, { contornoClaro: "#8ccbe0", cortes: { izquierda: true, derecha: true } });
    // Palmeras grandes a los lados
    capaBordada(fondo, (l) => {
      const xs = [Math.round(W * 0.04), Math.round(W * 0.13), Math.round(W * 0.96)];
      xs.forEach((x, n) => palmera(l, x, HORIZONTE + 6 + (n === 1 ? 2 : 0), 24 + Math.floor(azar() * 8) - (n === 1 ? 6 : 0), ["#2f7a44", "#4f9e58", "#8a6440"], x > W / 2 ? -1 : 1));
    }, { cortes: { izquierda: true, derecha: true } });
    // Una sombrilla con su toalla, a la derecha
    capaBordada(fondo, (l) => sombrilla(l, Math.round(W * 0.92), HORIZONTE + 15), { sinCostura: true });
    void e;
  },
  cueva(fondo, azar) {
    // El techo: estalactitas de todos los tamaños
    capaBordada(fondo, (l) => {
      for (let x = 0; x < W; x++) l.poner(x, 0, "#3a2e4a");
      let x = Math.floor(azar() * 6);
      while (x < W) {
        estalactita(l, x, 0, 6 + Math.floor(azar() * (azar() < 0.2 ? 28 : 14)), 2 + Math.floor(azar() * 4), ["#2c2238", "#41345a", "#5a4a76"]);
        x += 6 + Math.floor(azar() * 9);
      }
    }, { cortes: { arriba: true, izquierda: true, derecha: true } });
    // La pared del fondo, en dos capas de roca
    capaBordada(fondo, (l) => monte(l, azar, { base: HORIZONTE - 6, alto: 26, ondas: [[1.4, 0.3], [3.3, 0.22], [7, 0.1]], color: "#2e2440", claro: "#3e3256" }), { cortes: { abajo: true } }, HORIZONTE + 2);
    const tonos = [["#2a6f90", "#46b8e0", "#c8f2ff"], ["#6a3aa0", "#9a6ad8", "#e6cfff"], ["#2a8a70", "#4ed0a8", "#c8ffe8"]];
    const sitiosCristal = repartidos(azar, Math.max(3, Math.round(W / 70))).filter((x) => lejosDelRival(x, 12));
    for (const x of sitiosCristal) resplandor(fondo, x, HORIZONTE - 4, 2, 20, "#6a5a9a", 0.5);
    capaBordada(fondo, (l) => monte(l, azar, { base: HORIZONTE + 4, alto: 12, ondas: [[1.1, 0.4], [2.7, 0.25]], color: "#3b3050", claro: "#4c3f66" }), { cortes: { abajo: true } }, HORIZONTE + 2);
    capaBordada(fondo, (l) => {
      sitiosCristal.forEach((x, n) => racimo(l, x, HORIZONTE + 1, 0.8 + azar() * 0.4, tonos[n % tonos.length]));
    }, { sinCostura: true }, HORIZONTE + 3);
  },
};

// Una plataforma: un parche ovalado con su canto debajo, la luz arriba y su costura alrededor
function plataforma(l, cx, cy, rx, ry, [cara, canto, brillo]) {
  const grueso = Math.max(2, Math.round(ry * 0.3));
  for (let y = -ry - 1; y <= ry + grueso; y++) {
    for (let x = -rx - 1; x <= rx + 1; x++) {
      const d = (x * x) / (rx * rx) + (y * y) / (ry * ry);
      const dCanto = (x * x) / (rx * rx) + ((y - grueso) * (y - grueso)) / (ry * ry);
      if (d <= 1) {
        const luz = y < -ry * 0.35 && x < rx * 0.4 && d > 0.45 && d - 0.45 > umbral(cx + x, cy + y) * 0.5;
        l.poner(cx + x, cy + y, luz ? brillo : cara);
      } else if (dCanto <= 1 && y > 0) l.poner(cx + x, cy + y, canto);
    }
  }
  // La costura, a dos o tres píxeles del borde
  const crx = rx - 3;
  const cry = Math.max(2, ry - 2.5);
  const n = Math.ceil(2 * Math.PI * Math.max(crx, cry) * 1.3);
  const hechas = new Set();
  let paso = 0;
  for (let k = 0; k < n; k++) {
    const ang = (2 * Math.PI * k) / n;
    const px = Math.round(cx + Math.cos(ang) * crx);
    const py = Math.round(cy + Math.sin(ang) * cry);
    if (hechas.has(`${px},${py}`)) continue;
    hechas.add(`${px},${py}`);
    if (paso++ % 4 < 2) l.poner(px, py, COSER);
  }
}

function pintarFondo(id, nombre) {
  const e = ESCENAS[nombre];
  const azar = azarFijo(`${id}-detalles`);
  const fondo = lienzo(W, H);

  // La tela: el cielo con su punto, y el suelo en franjas cosidas
  degradado(fondo, 0, HORIZONTE + 3, e.cielo);
  tejer(fondo, e.tela[0], 0, HORIZONTE + 3, 0.9);
  suelo(fondo, azar, e);

  // Lo de cada escenario
  PAISAJES[nombre](fondo, azar, e);

  // Las plataformas de los dos Pokémon
  const claras = 0.3 * rgb(e.plataforma[0])[0] + 0.59 * rgb(e.plataforma[0])[1] + 0.11 * rgb(e.plataforma[0])[2] > 200;
  capaBordada(fondo, (l) => {
    for (const p of [PUESTOS.suyo, PUESTOS.mio]) plataforma(l, Math.round(W * p.x), Math.round(H * p.y), Math.round(W * p.rx), Math.round(H * p.ry), e.plataforma);
  }, { sinCostura: true, contornoClaro: claras ? e.plataforma[1] : null, hilo: claras ? [e.plataforma[1], 0.55] : null });

  if (PAISAJES[`${nombre}_encima`]) PAISAJES[`${nombre}_encima`](fondo, azar, e);
  for (let i = 3; i < fondo.datos.length; i += 4) fondo.datos[i] = 255;
  return fondo;
}

// Las nubes: una tira el doble de ancha (dos veces lo mismo) que se desplaza sin que se note el corte
function pintarNubes(id, nombre) {
  const e = ESCENAS[nombre];
  const l = lienzo(W * 2, ALTO_NUBES, true);
  if (!e.nubes) return l;
  const azar = azarFijo(`${id}-nubes`);
  const cuantas = Math.max(3, Math.round(W / 64));
  const sitios = Array.from({ length: cuantas }, (_, i) => [
    Math.floor(((i + 0.15 + azar() * 0.7) * W) / cuantas), 14 + Math.floor(azar() * 22), 8 + Math.floor(azar() * 7), `${id}-${i}`
  ]);
  for (let copia = 0; copia < 2; copia++) {
    for (const [cx, base, ancho, semilla] of sitios) nube(l, azarFijo(semilla), cx + copia * W, base, ancho, e.nubes);
  }
  bordar(l, { sinCostura: true, contornoClaro: nombre === "noche" ? null : "#9bb8d8" });
  return l;
}

// Una miniatura de cada escenario, para elegirlo al retar (data:, se pinta una vez)
const miniaturas = new Map();

export function miniaturaEscena(nombre) {
  if (!miniaturas.has(nombre)) {
    const canvas = document.createElement("canvas");
    volcar(canvas, pixelesDeEscena("muestra", nombre, 320).fondo);
    miniaturas.set(nombre, canvas.toDataURL());
  }
  return miniaturas.get(nombre);
}

function volcar(canvas, l) {
  canvas.width = l.ancho;
  canvas.height = l.alto;
  canvas.getContext("2d").putImageData(new ImageData(l.datos, l.ancho, l.alto), 0, 0);
}

// Los píxeles de un escenario, sin pintarlos (también para probarlo fuera del navegador)
export function pixelesDeEscena(id, nombre = escenaDe(id), ancho = 320) {
  W = ancho;
  return { fondo: pintarFondo(id, nombre), nubes: pintarNubes(id, nombre) };
}

// Pinta el escenario en los dos lienzos del campo (.lucha-escena y .lucha-nubes)
// con el ancho que pida la forma del campo (si no ha cambiado desde la última vez, no hace nada).
// elegida: la que eligió quien retó ("" o nada: una al azar)
export function pintarEscena(arena, id, elegida = "") {
  const nombre = ESCENAS[elegida] ? elegida : escenaDe(id);
  const ancho = arena.clientHeight ? Math.max(200, Math.min(900, Math.round((H * arena.clientWidth) / arena.clientHeight))) : 320;
  if (arena.dataset.escena === nombre && Number(arena.dataset.anchoEscena) === ancho) return;
  arena.dataset.escena = nombre;
  arena.dataset.anchoEscena = String(ancho);
  const { fondo, nubes } = pixelesDeEscena(id, nombre, ancho);
  const lienzoFondo = arena.querySelector(".lucha-escena");
  const lienzoNubes = arena.querySelector(".lucha-nubes");
  if (lienzoFondo) volcar(lienzoFondo, fondo);
  if (lienzoNubes) {
    volcar(lienzoNubes, nubes);
    lienzoNubes.hidden = !ESCENAS[nombre].nubes;
  }
}
