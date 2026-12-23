// ---------- Las herramientas de los efectos de la ruleta (js/comun/efectos-ruleta.js) ----------
//
// El lienzo que se pone encima de la ruleta, cómo se mueve lo que sale de ella y cómo se dibuja cada cosa: de tela
// y cosida. Y un «lápiz» que dibuja esas mismas piezas en SVG, para las miniaturas de la Tienda (lapizSVG).

// ---------- El azar y los colores ----------

export const COLORES = ["#ff5a5a", "#ffb84d", "#ffe14d", "#5fd068", "#4db8ff", "#a77dff", "#ff7ad9"];
export const al = (lista) => lista[Math.floor(Math.random() * lista.length)];

// ---------- La miniatura: un dibujo de ANCHO × ALTO con la rueda en CX, CY ----------

export const ANCHO = 120;
export const ALTO = 100;
export const CX = 60;
export const CY = 54;
export const RADIO = 30;
// La ruleta de verdad (sus medidas: js/comun/formas-ruleta.js), a escala
export const ESCALA = 0.36;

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

export function lienzoSobre(zona, rueda = null) {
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
export function animar(lienzo, particulas, mover, pintar, dura = 4000, seguir = () => false) {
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
    // (seguir se mira siempre: es quien suelta más mientras gira la rueda. 2026-12-23: solo se miraba al quedarse sin nada, y
    // las chispas salían a trompicones)
    const sigue = seguir();
    if ((particulas.length || sigue) && ahora - empezo < dura) requestAnimationFrame(paso);
    else lienzo.canvas.remove();
  };
  requestAnimationFrame(paso);
}

export const caer = (gravedad, rozamiento = 0.99) => (p, dt) => {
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
export function desdeDetras(l, a, v, hondo = 0.45 + Math.random() * 0.4) {
  return {
    x: l.centro.x + Math.cos(a) * l.radio * hondo, y: l.centro.y + Math.sin(a) * l.radio * hondo,
    vx: Math.cos(a) * v, vy: Math.sin(a) * v, detras: true
  };
}
export const haciaArriba = (abre) => -Math.PI / 2 + (Math.random() - 0.5) * abre;
export const alrededor = () => Math.random() * Math.PI * 2;

// Lo que sale disparado y luego hace otra cosa (subir, caer despacio): su velocidad se va acercando a la de
// después (vx2, vy2), y se mueve
export function frenarHacia(p, dt, vx2, vy2, k = 2) {
  const t = Math.min(1, k * dt);
  p.vx += (vx2 - p.vx) * t;
  p.vy += (vy2 - p.vy) * t;
  p.x += p.vx * dt;
  p.y += p.vy * dt;
}

// De 0 a 1, frenando al llegar; y lo mismo pasándose un poco, como un muelle
export const frena = (k) => 1 - (1 - Math.max(0, Math.min(1, k))) ** 3;
export const muelle = (k) => { const q = Math.max(0, Math.min(1, k)) - 1; return 1 + 2.7 * q ** 3 + 1.7 * q ** 2; };

// De un sitio a otro, frenando al llegar (k de 0 a 1)
export const llegar = (desde, hasta, k) => [desde.x + (hasta.x - desde.x) * frena(k), desde.y + (hasta.y - desde.y) * frena(k)];

// ---------- De tela y cosido (como todo lo de la web) ----------
//
// Cada cosa es una pieza de tela: su color macizo con las puntadas de satén (las rayitas en diagonal de las
// tarjetas de los títulos), un borde del mismo color más oscuro, una costura a rayas por dentro (blanca; del mismo
// color, oscuro, en las piezas claras) y su canto: una sombra dura abajo, sin difuminar. forma(ctx, r) traza el
// camino, centrado en 0 0. 2026-12-23 (pedido): TODAS las piezas van cosidas; antes muchas no, y la costura de las
// demás casi no se veía. Un efecto nuevo: con estas mismas piezas.

const TONOS = new Map();
export function tono(color) {
  if (!TONOS.has(color)) {
    const n = parseInt(color.slice(1), 16);
    const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    const claro = 0.2126 * r + 0.7152 * g + 0.0722 * b > 165;
    const mas = (k) => `rgb(${Math.round(r * k)}, ${Math.round(g * k)}, ${Math.round(b * k)})`;
    TONOS.set(color, { oscuro: mas(0.6), claro, hilo: claro ? mas(0.55) : "rgba(255, 255, 255, 0.92)" });
  }
  return TONOS.get(color);
}
export const oscuro = (color) => tono(color).oscuro;

// El canto no gira ni encoge con el lienzo (va en píxeles de verdad): se le pone lo que mide lo de abajo
export function ponerCanto(ctx, r) {
  if (ctx.sinCanto) return;
  const m = ctx.getTransform();
  ctx.shadowColor = "rgba(0, 0, 0, 0.32)";
  ctx.shadowBlur = 0;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = Math.max(1, r * 0.14) * Math.hypot(m.c, m.d);
}
export const quitarCanto = (ctx) => {
  ctx.shadowColor = "transparent";
};

// El satén: rayitas en diagonal, una cada 4 píxeles, que giran con la pieza. Se repite una muestra (cuesta lo mismo
// que rellenar de un color)
const muestras = {};
function muestraDeSaten(ctx, claro) {
  const cual = claro ? "oscuras" : "claras";
  if (!muestras[cual]) {
    const tela = document.createElement("canvas");
    tela.width = tela.height = 12;
    const c = tela.getContext("2d");
    c.strokeStyle = claro ? "rgba(70, 40, 10, 0.17)" : "rgba(255, 255, 255, 0.27)";
    c.lineWidth = 2.6;
    c.beginPath();
    for (const x of [-12, 0, 12]) {
      c.moveTo(x - 3, 15);
      c.lineTo(x + 15, -3);
    }
    c.stroke();
    const patron = ctx.createPattern(tela, "repeat");
    patron.setTransform(new DOMMatrix().scale(0.42));
    muestras[cual] = patron;
  }
  return muestras[cual];
}
// Rellena de satén el camino que haya trazado (en las miniaturas, no: no se vería)
export function saten(ctx, color) {
  if (ctx.lapiz) return;
  ctx.fillStyle = muestraDeSaten(ctx, tono(color).claro);
  ctx.fill();
}

// Cose a rayas el camino que haya trazado. r: lo que mide la pieza (manda en lo gordo que es el hilo)
export function pespunte(ctx, color, r, de = null) {
  const paso = Math.max(1.9, r * 0.23);
  ctx.setLineDash([paso, paso * 0.72]);
  ctx.lineCap = "butt";
  ctx.lineWidth = Math.max(1, r * 0.095);
  ctx.strokeStyle = de || tono(color).hilo;
  ctx.stroke();
  ctx.setLineDash([]);
}

export function costura(ctx, forma, r, color, dentro = 0.66) {
  ctx.save();
  ctx.scale(dentro, dentro);
  forma(ctx, r);
  ctx.restore();
  pespunte(ctx, color, r);
}

// La costura pegada al borde, para las formas que no se pueden encoger hacia su centro (alas, rayos, llamas): se cose
// el propio borde, por dentro, y se tapa con un dobladillo la mitad que toca al filo
function dobladillo(ctx, forma, r, color) {
  const [filo, sitio, hilo] = [Math.max(1.1, r * 0.16) / 2, Math.max(1.5, r * 0.11), Math.max(1, r * 0.085)];
  const paso = Math.max(1.9, r * 0.23);
  ctx.save();
  forma(ctx, r);
  ctx.clip();
  forma(ctx, r);
  ctx.lineCap = "butt";
  ctx.lineJoin = "round";
  ctx.setLineDash([paso, paso * 0.72]);
  ctx.lineWidth = 2 * (filo + sitio + hilo);
  ctx.strokeStyle = tono(color).hilo;
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.lineWidth = 2 * (filo + sitio);
  ctx.strokeStyle = color;
  ctx.stroke();
  ctx.restore();
}

// dentro: a cuánto de su tamaño va la costura; «filo», pegada al borde (dobladillo)
export function parche(ctx, forma, r, color, { borde = oscuro(color), coser = r >= 5, dentro = 0.66, canto = true, tela = r >= 4 } = {}) {
  forma(ctx, r);
  if (canto) ponerCanto(ctx, r);
  ctx.fillStyle = color;
  ctx.fill();
  quitarCanto(ctx);
  if (tela) saten(ctx, color);
  if (coser && dentro === "filo") {
    dobladillo(ctx, forma, r, color);
    forma(ctx, r);
  }
  ctx.lineJoin = "round";
  ctx.lineWidth = Math.max(1.1, r * 0.16);
  ctx.strokeStyle = borde;
  ctx.stroke();
  if (coser && dentro !== "filo") costura(ctx, forma, r, color, dentro);
}

// Una línea de hilo: su borde oscuro debajo y el color encima (chispas, copos, cuerdas, ondas). raya: a puntadas, de
// ese largo y con ese hueco (redondeadas: el hueco se come lo que mide de ancho)
export function hilo(ctx, trazar, color, ancho, { borde = oscuro(color), canto = true, raya = null, desde = 0 } = {}) {
  trazar();
  if (canto) ponerCanto(ctx, ancho);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  if (raya) {
    ctx.setLineDash([raya[0], raya[1] + ancho]);
    ctx.lineDashOffset = desde;
  }
  ctx.strokeStyle = borde;
  ctx.lineWidth = ancho + 2.2;
  ctx.stroke();
  quitarCanto(ctx);
  ctx.strokeStyle = color;
  ctx.lineWidth = ancho;
  ctx.stroke();
  if (raya) {
    ctx.setLineDash([]);
    ctx.lineDashOffset = 0;
  }
}

// Una pieza de bultos (nubes, palomitas, lana): el borde de todos, el relleno encima para que no se vean las rayas de
// dentro y la costura, que sigue el contorno. bultos: [x, y, radio] de cada uno, en radios
export function abultado(ctx, bultos, r, color, { borde = oscuro(color), de = null, filo = Math.max(2.2, r * 0.18), tela = true } = {}) {
  const trazar = (menos = 0) => {
    ctx.beginPath();
    for (const [x, y, k] of bultos) {
      const radio = Math.max(0.1, k * r - menos);
      ctx.moveTo(x * r + radio, y * r);
      ctx.arc(x * r, y * r, radio, 0, Math.PI * 2);
    }
  };
  const [sitio, ancho] = [Math.max(1.8, r * 0.13), Math.max(1, r * 0.085)];
  trazar();
  ponerCanto(ctx, r * 0.6);
  ctx.lineWidth = filo;
  ctx.strokeStyle = borde;
  ctx.stroke();
  quitarCanto(ctx);
  trazar();
  ctx.fillStyle = color;
  ctx.fill();
  trazar(sitio);
  pespunte(ctx, color, ancho / 0.095, de);
  trazar(sitio + ancho * 0.6);
  ctx.fillStyle = color;
  ctx.fill();
  if (!tela) return;
  trazar();
  saten(ctx, color);
}

// Lo que se repite mucho (hojas, dientes, ovejas): se pinta una vez aparte y luego solo se estampa, que cuesta mucho menos.
// clave: cuál es (con su tamaño); medio: lo que ocupa del centro a un lado; r: para su canto
const sellos = new Map();
export function estampar(ctx, clave, medio, r, pinta) {
  if (ctx.lapiz) {
    pinta(ctx);
    return;
  }
  let sello = sellos.get(clave);
  if (!sello) {
    if (sellos.size > 60) sellos.clear();
    sello = document.createElement("canvas");
    sello.width = sello.height = Math.ceil(medio * 4);
    const c = sello.getContext("2d");
    c.sinCanto = true;
    c.scale(2, 2);
    c.translate(medio, medio);
    pinta(c);
    sellos.set(clave, sello);
  }
  if (r) ponerCanto(ctx, r);
  ctx.drawImage(sello, -medio, -medio, medio * 2, medio * 2);
  if (r) quitarCanto(ctx);
}

// ---------- Formas ----------

export const circulo = (ctx, r) => {
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
};
export const poligono = (puntos) => (ctx, r) => {
  ctx.beginPath();
  for (const [x, y] of puntos) ctx.lineTo(x * r, y * r);
  ctx.closePath();
};
export function estrella(ctx, r) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const radio = i % 2 ? r * 0.5 : r;
    const a = (Math.PI / 5) * i - Math.PI / 2;
    ctx.lineTo(Math.cos(a) * radio, Math.sin(a) * radio);
  }
  ctx.closePath();
}
// Una hoja (de alto 2r, la punta arriba) y, cosida, con su nervio de hilo
export function hoja(ctx, r) {
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.bezierCurveTo(r * 0.75, -r * 0.55, r * 0.7, r * 0.5, 0, r);
  ctx.bezierCurveTo(-r * 0.7, r * 0.5, -r * 0.75, -r * 0.55, 0, -r);
  ctx.closePath();
}
export function hojaCosida(ctx, r, color, rabo = true) {
  parche(ctx, hoja, r, color, { coser: false });
  if (rabo) {
    ctx.beginPath();
    ctx.moveTo(0, r * 0.9);
    ctx.lineTo(0, r * 1.4);
    ctx.lineWidth = Math.max(1.2, r * 0.16);
    ctx.strokeStyle = oscuro(color);
    ctx.lineCap = "round";
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(0, -r * 0.66);
  ctx.lineTo(0, r * 0.8);
  for (const y of [-0.12, 0.3]) for (const lado of [-1, 1]) {
    ctx.moveTo(0, (y + 0.16) * r);
    ctx.lineTo(lado * r * 0.3, (y - 0.1) * r);
  }
  pespunte(ctx, color, r);
}

// ---------- El lápiz de SVG ----------
//
// Hace lo mismo que el lienzo con las órdenes que usan las piezas, pero apunta el dibujo en SVG: así las miniaturas
// (js/comun/efectos-ruleta.js, decoradoSVG) son las mismas piezas del efecto, cosidas igual, y no una copia aparte.
// Sin el canto ni el satén: en pequeño no se ven

let recortes = 0;
const n1 = (n) => String(Math.round(n * 100) / 100).replace(/^(-?)0\./, "$1.");
const n2 = (n) => String(Math.round(n * 10) / 10).replace(/^(-?)0\./, "$1.");
export function lapizSVG() {
  let m = [1, 0, 0, 1, 0, 0];
  let d = "";
  let hay = false;
  let ultimo = null;
  let recorte = "";
  const pila = [];
  const piezas = [];
  const guarda = ["fillStyle", "strokeStyle", "lineWidth", "lineCap", "lineJoin", "globalAlpha", "raya"];
  const p = (x, y) => `${n2(m[0] * x + m[2] * y + m[4])} ${n2(m[1] * x + m[3] * y + m[5])}`;
  const por = (a, b, c, e, x, y) => { m = [m[0] * a + m[2] * b, m[1] * a + m[3] * b, m[0] * c + m[2] * e, m[1] * c + m[3] * e, m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]]; };
  const escala = () => Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2])) || 0.01;
  const ir = (x, y) => { d += `${hay ? "L" : "M"}${p(x, y)}`; hay = true; };
  const pon = (que, clave) => {
    const alfa = c.globalAlpha < 1 ? ` opacity="${n1(c.globalAlpha)}"` : "";
    // El relleno y el borde de lo mismo, en una sola pieza
    if (clave === "stroke" && ultimo && ultimo.d === d && !ultimo.stroke && ultimo.alfa === alfa && ultimo.recorte === recorte) ultimo.stroke = que;
    else piezas.push(ultimo = { d, alfa, recorte, [clave]: que });
  };
  const c = {
    lapiz: true, fillStyle: "#000", strokeStyle: "#000", lineWidth: 1, lineCap: "butt", lineJoin: "miter", globalAlpha: 1, raya: [], lineDashOffset: 0,
    getTransform: () => ({ a: m[0], b: m[1], c: m[2], d: m[3] }),
    save: () => { pila.push([m, recorte, guarda.map((k) => c[k])]); },
    restore: () => { let suyas; [m, recorte, suyas] = pila.pop(); guarda.forEach((k, i) => { c[k] = suyas[i]; }); },
    translate: (x, y) => por(1, 0, 0, 1, x, y),
    rotate: (a) => por(Math.cos(a), Math.sin(a), -Math.sin(a), Math.cos(a), 0, 0),
    scale: (x, y) => por(x, 0, 0, y, 0, 0),
    beginPath: () => { d = ""; hay = false; },
    moveTo: (x, y) => { d += `M${p(x, y)}`; hay = true; },
    lineTo: ir,
    quadraticCurveTo: (a, b, x, y) => { d += `Q${p(a, b)} ${p(x, y)}`; },
    bezierCurveTo: (a, b, e, g, x, y) => { d += `C${p(a, b)} ${p(e, g)} ${p(x, y)}`; },
    closePath: () => { d += "Z"; },
    rect: (x, y, w, h) => { d += `M${p(x, y)}L${p(x + w, y)}L${p(x + w, y + h)}L${p(x, y + h)}Z`; hay = true; },
    arc: (x, y, r, a, b, alReves) => c.ellipse(x, y, r, r, 0, a, b, alReves),
    ellipse: (x, y, rx, ry, giro, a, b, alReves = false) => {
      const vuelta = Math.PI * 2;
      let abre = b - a;
      if (alReves) abre = abre > 0 ? (abre % vuelta) - vuelta : Math.max(abre, -vuelta);
      else if (abre < 0) abre = (abre % vuelta) + vuelta;
      else abre = Math.min(abre, vuelta);
      const trozos = Math.max(1, Math.ceil(Math.abs(abre) / (Math.PI / 2) - 0.001));
      const [co, se] = [Math.cos(giro), Math.sin(giro)];
      const en = (u, v) => [x + u * rx * co - v * ry * se, y + u * rx * se + v * ry * co];
      const k = (4 / 3) * Math.tan(abre / trozos / 4);
      ir(...en(Math.cos(a), Math.sin(a)));
      // Un arco de círculo, si no está estirado: con su orden de SVG (ocupa mucho menos)
      if (rx === ry && Math.abs(Math.hypot(m[0], m[1]) - Math.hypot(m[2], m[3])) < 0.001) {
        const [suyo, sentido] = [n1(rx * escala()), (abre > 0) === (m[0] * m[3] - m[1] * m[2] > 0) ? 1 : 0];
        for (const t of [a + abre / 2, a + abre]) d += `A${suyo} ${suyo} 0 0 ${sentido} ${p(...en(Math.cos(t), Math.sin(t)))}`;
        return;
      }
      for (let i = 0; i < trozos; i++) {
        const [s, t] = [a + (abre * i) / trozos, a + (abre * (i + 1)) / trozos];
        c.bezierCurveTo(...en(Math.cos(s) - k * Math.sin(s), Math.sin(s) + k * Math.cos(s)), ...en(Math.cos(t) + k * Math.sin(t), Math.sin(t) - k * Math.cos(t)), ...en(Math.cos(t), Math.sin(t)));
      }
    },
    setLineDash: (raya) => { c.raya = raya; },
    clip: () => { const id = `recorte-${++recortes}`; piezas.push({ clip: `<clipPath id="${id}"><path d="${d}"/></clipPath>` }); recorte = ` clip-path="url(#${id})"`; },
    fill: () => pon(c.fillStyle, "fill"),
    stroke: () => {
      const e = escala();
      const raya = c.raya.length ? ` stroke-dasharray="${c.raya.map((x) => n1(x * e)).join(" ")}"` : "";
      pon(`stroke="${c.strokeStyle}" stroke-width="${n1(c.lineWidth * e)}"${c.lineCap === "round" ? ` stroke-linecap="round"` : ""}${c.lineJoin === "round" ? ` stroke-linejoin="round"` : ""}${raya}`, "stroke");
    },
    svg: () => piezas.map((z) => z.clip || `<path d="${z.d}" fill="${z.fill || "none"}"${z.stroke ? ` ${z.stroke}` : ""}${z.alfa}${z.recorte}/>`).join("")
  };
  return c;
}
