// ---------- Overlays: los diseños para empezar ----------
//
// Cuatro por cada combinación de «Nuevo overlay»: una pantalla o dos, con cámara o sin ella. Cada uno es
// una imagen entera (la capa «fondo», de punta a punta) con los huecos de las pantallas y la cámara, que
// se quedan transparentes (en OBS, debajo va la captura del juego y la de la cámara).
//
// Los huecos tienen la forma de lo que va dentro: la pantalla, la de su consola (CONSOLAS: GBA 3:2,
// Switch 16:9, PC 4:3; DS 4:3 y 4:3; 3DS 5:3 y 4:3) y la cámara, 16:9. Con dos pantallas, la de abajo
// siempre más pequeña (casi todo pasa en la de arriba). Cada diseño pone los huecos lo más grandes que
// caben en su sitio y, alrededor, la información (en paneles o sobre el fondo).
//
// Todos a 1920 × 1080 (a 1280 × 720 se escalan) y sin colores: el tema los pone (./temas.js,
// aplicarTema). Dentro de un panel, 30 px de la tela al contenido (la costura queda en medio); sobre el
// fondo, 40 px del borde.

import { con } from "./capas.js";

const ANCHO = 1920;
const ALTO = 1080;
const M = 40;  // del borde del fondo a lo de dentro
const H = 28;  // entre piezas sobre el fondo
const P = 30;  // de la tela de un panel a lo de dentro
const S = 20;  // entre piezas dentro de un panel
const G = 18;  // grosor del marco de las pantallas y la cámara

// ---------- Consolas ----------

export const CONSOLAS = {
  gba: { nombre: "GBA", pantallas: 1, arriba: 3 / 2 },
  switch: { nombre: "Switch", pantallas: 1, arriba: 16 / 9 },
  pc: { nombre: "PC (4:3)", pantallas: 1, arriba: 4 / 3 },
  ds: { nombre: "DS", pantallas: 2, arriba: 4 / 3, abajo: 4 / 3 },
  "3ds": { nombre: "3DS", pantallas: 2, arriba: 5 / 3, abajo: 4 / 3 }
};
const CAMARA = 16 / 9;

// La consola de cada juego de la web (js/comun/juegos.js); los fangames, de PC
const CONSOLA_DE_JUEGO = {
  frlg: "gba", hgss: "ds", dp: "ds", platino: "ds", bw: "ds", b2w2: "ds", xy: "3ds", oras: "3ds", sm: "3ds", usum: "3ds",
  swsh: "switch", bdsp: "switch", anil: "pc", vitro: "pc", boundless: "ds"
};
export const consolaDeJuego = (juego) => CONSOLA_DE_JUEGO[juego] || "";
export const consolasDe = (pantallas) => Object.keys(CONSOLAS).filter((id) => CONSOLAS[id].pantallas === pantallas);

// ---------- Ayudas ----------

const redondo = (n) => Math.round(n);

// El marco (con su hueco de proporción «prop») más grande que cabe en la zona, pegado a donde diga
// «alinear» (izq, der, arr, aba; si no, centrado)
function encajar(zona, prop, alinear = "") {
  let w = zona.an - G * 2;
  let h = w / prop;
  if (h > zona.al - G * 2) {
    h = zona.al - G * 2;
    w = h * prop;
  }
  const an = redondo(w + G * 2);
  const al = redondo(h + G * 2);
  let x = zona.x + (zona.an - an) / 2;
  let y = zona.y + (zona.al - al) / 2;
  if (alinear.includes("izq")) x = zona.x;
  if (alinear.includes("der")) x = zona.x + zona.an - an;
  if (alinear.includes("arr")) y = zona.y;
  if (alinear.includes("aba")) y = zona.y + zona.al - al;
  return { x: redondo(x), y: redondo(y), an, al };
}

// Lo alto del hueco de una pantalla
const hueco = (marco) => marco.al - G * 2;

const fondo = () => con("fondo", { x: 0, y: 0, an: ANCHO, al: ALTO });
const pantalla = (r) => con("pantalla", { ...r, grosor: G, radio: 22 });
const camara = (r) => con("camara", { ...r, grosor: G, radio: 22 });
const panel = (x, y, an, al) => con("forma", { x, y, an, al, radio: 26, fondoOpacidad: 1 });
const dato = (x, y, an, al, campo, antes, tamano = 30) => con("dato", { x, y, an, al, campo, antes, fondoOpacidad: 1, radio: 14, tamano });
const tresDatos = (x, y, an, al, tamano = 28, sep = 12) => {
  const w = (an - sep * 2) / 3;
  return [["vidas", "♥ "], ["victorias", "★ "], ["muertos", "✝ "]].map(([campo, antes], i) => dato(redondo(x + i * (w + sep)), y, redondo(w), al, campo, antes, tamano));
};

// Cómo van los Pokémon del equipo
const PANAL = (columnas) => ({ silueta: "hexagono", imagen: "arte", encuadre: "recortado", degradado: true, columnas, separacion: 8, radio: 10, tamano: 18, nivel: false });
const TARJETAS = (columnas) => ({ silueta: "tarjeta", imagen: "arte", encuadre: "entero", degradado: true, columnas, separacion: 12, radio: 16, tamano: 18 });
const SPRITES = (columnas) => ({ silueta: "tarjeta", imagen: "sprite", encuadre: "entero", degradado: false, columnas, separacion: 12, radio: 16, tamano: 18 });
const CIRCULOS = (columnas) => ({ silueta: "circulo", imagen: "retrato", encuadre: "recortado", degradado: false, columnas, separacion: 14, tamano: 17, nivel: false });

// Lo alto del estuche de las medallas (8) en «columnas»
function altoEstuche(an, columnas) {
  const filas = Math.ceil(8 / columnas);
  const celda = Math.min(80, (an - 44 - 6 * (columnas - 1)) / columnas);
  return redondo(filas * celda + (filas - 1) * 6 + 44);
}

// ---------- Información, de arriba abajo ----------
//
// Lo que se pida, en este orden: nombre del locke, equipo, medallas (en «medallas» columnas), datos (en
// fila o en columna), marcador y caídos. Lo que no cabe se quita (primero los caídos, luego el marcador y
// el nombre); el equipo se queda con lo que sobra (sin equipo, todo va centrado a lo alto).

function pila(x, y, an, al, { equipo = null, nombre = true, medallas = 4, datos = "fila", marcador = false, caidos = 6 } = {}) {
  const piezas = [];
  if (nombre) piezas.push({ que: "nombre", alto: 56, quitar: 3 });
  if (equipo) piezas.push({ que: "equipo", alto: 220 });
  if (medallas) piezas.push({ que: "medallas", alto: altoEstuche(an, medallas) });
  if (datos === "fila") piezas.push({ que: "datos", alto: 60 });
  if (datos === "columna") piezas.push({ que: "vidas", alto: 64 }, { que: "victorias", alto: 64 }, { que: "muertos", alto: 64 });
  if (marcador) piezas.push({ que: "marcador", alto: 150, quitar: 2 });
  if (caidos) piezas.push({ que: "caidos", alto: Math.min(72, (an - 8 * (caidos - 1)) / caidos), quitar: 1 });
  const total = () => piezas.reduce((suma, pieza) => suma + pieza.alto, 0) + S * (piezas.length - 1);
  while (total() > al) {
    const quitable = piezas.filter((pieza) => pieza.quitar).sort((a, b) => a.quitar - b.quitar)[0];
    if (!quitable) break;
    piezas.splice(piezas.indexOf(quitable), 1);
  }
  // Si aún no cabe, se encogen el estuche y los datos
  for (const [que, minimo] of [["medallas", 64], ["datos", 44]]) {
    const pieza = piezas.find((cada) => cada.que === que);
    const exceso = total() - al;
    if (pieza && exceso > 0) pieza.alto -= Math.min(exceso, Math.max(0, pieza.alto - minimo));
  }
  const sobra = Math.max(0, al - total());
  const flexible = piezas.find((pieza) => pieza.que === "equipo");
  if (flexible) flexible.alto += sobra;
  let cy = y + (flexible ? 0 : sobra / 2);
  const capas = [];
  for (const pieza of piezas) {
    const r = { x, y: redondo(cy), an, al: redondo(pieza.alto) };
    if (pieza.que === "nombre") capas.push(con("dato", { ...r, campo: "locke", antes: "", fondoOpacidad: 0, tamano: 34 }));
    else if (pieza.que === "equipo") capas.push(con("equipo", { ...r, ...equipo }));
    else if (pieza.que === "medallas") capas.push(con("medallas", { ...r, columnas: medallas, estilo: "estuche", separacion: 6, radio: 18 }));
    else if (pieza.que === "datos") capas.push(...tresDatos(r.x, r.y, r.an, r.al));
    else if (pieza.que === "vidas") capas.push(dato(r.x, r.y, r.an, r.al, "vidas", "♥ ", 34));
    else if (pieza.que === "victorias") capas.push(dato(r.x, r.y, r.an, r.al, "victorias", "★ ", 34));
    else if (pieza.que === "muertos") capas.push(dato(r.x, r.y, r.an, r.al, "muertos", "✝ ", 34));
    else if (pieza.que === "marcador") capas.push(con("jugadores", { ...r, tamano: 22, radio: 12 }));
    else if (pieza.que === "caidos") capas.push(caidosEn(r, caidos, caidos));
    cy += pieza.alto + S;
  }
  return capas;
}

const caidosEn = (r, maximo, columnas) => con("caidos", { ...r, maximo, columnas, separacion: 8, silueta: "circulo", imagen: "retrato", encuadre: "recortado", radio: 10, nombre: false });

// La misma pila dentro de un panel
const columna = (x, y, an, al, opciones) => [panel(x, y, an, al), ...pila(x + P, y + P, an - P * 2, al - P * 2, opciones)];

// Una barra a lo ancho, en su panel: el equipo a la izquierda (la «parte» del ancho) y lo demás, en pila
function barra(x, y, an, al, { equipo, parte = 0.55, ...resto }) {
  const iw = an - P * 2;
  const we = redondo(iw * parte);
  return [
    panel(x, y, an, al),
    con("equipo", { x: x + P, y: y + P, an: we, al: al - P * 2, ...equipo }),
    ...pila(x + P + we + 30, y + P, iw - we - 30, al - P * 2, { medallas: 8, caidos: 0, ...resto })
  ];
}

// El mismo diseño, al otro lado (el fondo, entero, se queda igual; ♥ ★ ✝ siguen en ese orden)
function espejo(capas) {
  const otras = capas.map((capa) => (capa.tipo === "fondo" ? capa : { ...capa, x: ANCHO - capa.x - capa.an }));
  const fila = otras.filter((capa) => capa.tipo === "dato" && ["vidas", "victorias", "muertos"].includes(capa.campo));
  const xs = fila.map((capa) => capa.x).sort((a, b) => a - b);
  const orden = ["vidas", "victorias", "muertos"];
  fila.sort((a, b) => orden.indexOf(a.campo) - orden.indexOf(b.campo)).forEach((capa, i) => { capa.x = xs[i]; });
  return otras;
}

// El mismo diseño, con el equipo de otra forma
const conEquipo = (capas, estilo) => capas.map((capa) => (capa.tipo === "equipo" ? { ...capa, ...estilo } : capa));

// ---------- Una pantalla ----------

function unaDerecha(c) {
  const p = encajar({ x: M, y: M, an: 1392, al: ALTO - M * 2 }, c.arriba, "izq");
  const x = p.x + p.an + H;
  return [fondo(), pantalla(p), ...columna(x, M, ANCHO - M - x, ALTO - M * 2, { equipo: PANAL(2) })];
}

function unaAbajo(c) {
  const yb = ALTO - M - 222;
  const p = encajar({ x: 312, y: M, an: ANCHO - 312 * 2, al: yb - H - M }, c.arriba, "aba");
  const lado = 312 - H - M;
  return [
    fondo(),
    pantalla(p),
    // A los lados de la pantalla, sobre el fondo: los caídos y las medallas con el marcador
    dato(M, M, lado, 64, "muertos", "✝ ", 34),
    caidosEn({ x: M, y: M + 64 + H, an: lado, al: 380 }, 6, 2),
    ...pila(ANCHO - M - lado, M, lado, yb - H - M, { nombre: false, medallas: 2, datos: "", marcador: true, caidos: 0 }),
    ...barra(M, yb, ANCHO - M * 2, ALTO - M - yb, { equipo: SPRITES(6), parte: 0.6, medallas: 0 })
  ];
}

function unaIzquierda(c) {
  const p = encajar({ x: ANCHO - M - 1392, y: M, an: 1392, al: ALTO - M * 2 }, c.arriba, "der");
  return [fondo(), pantalla(p), ...columna(M, M, p.x - H - M, ALTO - M * 2, { equipo: TARJETAS(2) })];
}

function unaLados(c) {
  const lado = 300;
  const zona = { x: M + lado + H, y: M, an: ANCHO - (M + lado + H) * 2, al: 870 };
  const p = encajar(zona, c.arriba, "arr");
  const yc = p.y + p.al + H;
  return [
    fondo(),
    pantalla(p),
    // A la izquierda, el equipo en zigzag, sobre el fondo; a la derecha, lo demás en su panel
    con("equipo", { x: M, y: M, an: lado, al: ALTO - M * 2, ...PANAL(1) }),
    ...columna(ANCHO - M - lado, M, lado, ALTO - M * 2, { medallas: 2, datos: "columna", marcador: true, caidos: 0 }),
    // Debajo de la pantalla, los caídos
    caidosEn({ x: zona.x, y: yc, an: zona.an, al: ALTO - M - yc }, 10, 10)
  ];
}

// ---------- Una pantalla y cámara ----------

function unaCamDerecha(c) {
  const p = encajar({ x: M, y: M, an: 1392, al: ALTO - M * 2 }, c.arriba, "izq");
  const x = p.x + p.an + H;
  const an = ANCHO - M - x;
  const cam = encajar({ x, y: M, an, al: 400 }, CAMARA, "arr");
  const y = cam.y + cam.al + H;
  return [fondo(), pantalla(p), camara(cam), ...columna(x, y, an, ALTO - M - y, { equipo: PANAL(2), medallas: 8, caidos: 0 })];
}

function unaCamAbajo(c) {
  const yb = ALTO - M - 212;
  const p = encajar({ x: M, y: M, an: 1290, al: yb - H - M }, c.arriba, "izq-arr");
  const x = p.x + p.an + H;
  const an = ANCHO - M - x;
  const cam = encajar({ x, y: M, an, al: 420 }, CAMARA, "arr");
  const y = cam.y + cam.al + H;
  return [
    fondo(),
    pantalla(p),
    camara(cam),
    ...columna(x, y, an, yb - H - y, { medallas: 8, caidos: 0 }),
    ...barra(M, yb, ANCHO - M * 2, ALTO - M - yb, { equipo: TARJETAS(6), parte: 0.62, nombre: false, medallas: 0, caidos: 8 })
  ];
}

function unaCamIzquierda(c) {
  const p = encajar({ x: ANCHO - M - 1392, y: M, an: 1392, al: ALTO - M * 2 }, c.arriba, "der");
  const an = p.x - H - M;
  const cam = encajar({ x: M, y: ALTO - M - 400, an, al: 400 }, CAMARA, "aba");
  return [fondo(), pantalla(p), camara(cam), ...columna(M, M, an, cam.y - H - M, { equipo: CIRCULOS(2), medallas: 8, caidos: 0 })];
}

function unaCamArriba(c) {
  const cam = encajar({ x: M, y: M, an: 560, al: 400 }, CAMARA, "arr");
  const x = M + 560 + H;
  const p = encajar({ x, y: M, an: ANCHO - M - x, al: 870 }, c.arriba, "arr-der");
  const y = cam.y + cam.al + H;
  const yc = p.y + p.al + H;
  return [
    fondo(),
    pantalla(p),
    camara(cam),
    ...columna(M, y, 560, ALTO - M - y, { equipo: PANAL(3), medallas: 8, caidos: 0 }),
    // Debajo de la pantalla, los caídos y el marcador, sobre el fondo
    caidosEn({ x, y: yc, an: 820, al: ALTO - M - yc }, 10, 10),
    con("jugadores", { x: x + 820 + H, y: yc, an: ANCHO - M - (x + 820 + H), al: ALTO - M - yc, tamano: 22, radio: 12 })
  ];
}

// ---------- Dos pantallas ----------
//
// La de abajo, como mucho «parte» de alta que la de arriba (y lo que quepa)

function abajoDe(arriba, zona, prop, parte, alinear = "arr") {
  const al = Math.min(zona.al, hueco(arriba) * parte + G * 2);
  const y = alinear.includes("aba") ? zona.y + zona.al - al : zona.y;
  return encajar({ ...zona, y, al }, prop, alinear);
}

// Las dos, una encima de otra, centradas a lo alto en la franja del medio
function dosApiladas(c, x, an) {
  const arriba = encajar({ x, y: M, an, al: 600 }, c.arriba, "arr");
  const yb = arriba.y + arriba.al + H;
  const abajo = abajoDe(arriba, { x, y: yb, an, al: ALTO - M - yb }, c.abajo, 0.62);
  const baja = redondo((ALTO - M * 2 - (abajo.y + abajo.al - M)) / 2);
  return [{ ...arriba, y: arriba.y + baja }, { ...abajo, y: abajo.y + baja }];
}

function dosVertical(c) {
  const lado = 470;
  const [arriba, abajo] = dosApiladas(c, M + lado + H, ANCHO - (M + lado + H) * 2);
  return [
    fondo(),
    pantalla(arriba),
    pantalla(abajo),
    ...columna(M, M, lado, ALTO - M * 2, { equipo: PANAL(2), medallas: 0, datos: "", caidos: 0 }),
    ...columna(ANCHO - M - lado, M, lado, ALTO - M * 2, { nombre: false, medallas: 2, datos: "columna", marcador: true, caidos: 6 })
  ];
}

function dosGrande(c) {
  const arriba = encajar({ x: M, y: M, an: 1310, al: ALTO - M * 2 }, c.arriba, "izq");
  const x = arriba.x + arriba.an + H;
  const an = ANCHO - M - x;
  const abajo = abajoDe(arriba, { x, y: M, an, al: 600 }, c.abajo, 0.45);
  const y = abajo.y + abajo.al + H;
  return [fondo(), pantalla(arriba), pantalla(abajo), ...columna(x, y, an, ALTO - M - y, { equipo: SPRITES(3), medallas: 8, caidos: 0 })];
}

function dosLado(c) {
  const yb = ALTO - M - 200;
  const arriba = encajar({ x: M, y: M, an: 1130, al: yb - H - M }, c.arriba, "izq-aba");
  const x = arriba.x + arriba.an + H;
  const an = ANCHO - M - x;
  const abajo = abajoDe(arriba, { x, y: M, an, al: arriba.y + arriba.al - M }, c.abajo, 0.62, "izq-aba");
  return [
    fondo(),
    pantalla(arriba),
    pantalla(abajo),
    ...columna(x, M, an, abajo.y - H - M, { medallas: 8, caidos: 0, datos: "" }),
    ...barra(M, yb, ANCHO - M * 2, ALTO - M - yb, { equipo: PANAL(6), parte: 0.5, nombre: false, medallas: 0, caidos: 8 })
  ];
}

// ---------- Dos pantallas y cámara ----------

function dosCamVertical(c) {
  const lado = 470;
  const [arriba, abajo] = dosApiladas(c, M + lado + H, ANCHO - (M + lado + H) * 2);
  const x = ANCHO - M - lado;
  const cam = encajar({ x, y: M, an: lado, al: 400 }, CAMARA, "arr");
  const y = cam.y + cam.al + H;
  return [
    fondo(),
    pantalla(arriba),
    pantalla(abajo),
    camara(cam),
    ...columna(M, M, lado, ALTO - M * 2, { equipo: PANAL(2), medallas: 0, datos: "", caidos: 0 }),
    ...columna(x, y, lado, ALTO - M - y, { nombre: false, medallas: 4, marcador: true, caidos: 6 })
  ];
}

function dosCamGrande(c) {
  const yb = ALTO - M - 190;
  const arriba = encajar({ x: M, y: M, an: 1290, al: yb - H - M }, c.arriba, "izq-arr");
  const x = arriba.x + arriba.an + H;
  const an = ANCHO - M - x;
  const abajo = abajoDe(arriba, { x, y: M, an, al: 600 }, c.abajo, 0.5);
  const cam = encajar({ x, y: abajo.y + abajo.al + H, an, al: Math.min(340, yb - H - (abajo.y + abajo.al + H)) }, CAMARA, "arr");
  return [
    fondo(),
    pantalla(arriba),
    pantalla(abajo),
    camara(cam),
    ...barra(M, yb, ANCHO - M * 2, ALTO - M - yb, { equipo: TARJETAS(6), parte: 0.52, nombre: false, medallas: 8, datos: "fila" })
  ];
}

function dosCamLado(c) {
  const yb = ALTO - M - 200;
  const arriba = encajar({ x: M, y: M, an: 1100, al: yb - H - M }, c.arriba, "izq-aba");
  const x = arriba.x + arriba.an + H;
  const an = ANCHO - M - x;
  const abajo = abajoDe(arriba, { x, y: M, an, al: arriba.y + arriba.al - M }, c.abajo, 0.6, "izq-aba");
  const cam = encajar({ x, y: M, an, al: abajo.y - H - M }, CAMARA, "izq-arr");
  return [
    fondo(),
    pantalla(arriba),
    pantalla(abajo),
    camara(cam),
    ...barra(M, yb, ANCHO - M * 2, ALTO - M - yb, { equipo: CIRCULOS(6), parte: 0.5, nombre: false, medallas: 8, datos: "fila" })
  ];
}

function dosCamGrandeCamara(c) {
  const cam = encajar({ x: M, y: M, an: 1100, al: 700 }, CAMARA, "izq-arr");
  const x = M + 1100 + H;
  const an = ANCHO - M - x;
  const arriba = encajar({ x, y: M, an, al: 560 }, c.arriba, "arr");
  const yb = arriba.y + arriba.al + H;
  const abajo = abajoDe(arriba, { x, y: yb, an, al: ALTO - M - yb }, c.abajo, 0.62);
  const y = cam.y + cam.al + H;
  return [
    fondo(),
    camara(cam),
    pantalla(arriba),
    pantalla(abajo),
    ...barra(M, y, 1100, ALTO - M - y, { equipo: PANAL(3), parte: 0.5, nombre: true, medallas: 8, datos: "fila" })
  ];
}

// ---------- Todos ----------
// La clave: «pantallas-cámara» (1 o 2; «si» o «no»). Cada uno, una función de la consola.

export const DISENOS = {
  "1-no": [
    { nombre: "Panel a la derecha", capas: unaDerecha },
    { nombre: "Barra abajo", capas: unaAbajo },
    { nombre: "Panel a la izquierda", capas: unaIzquierda },
    { nombre: "Paneles a los lados", capas: unaLados }
  ],
  "1-si": [
    { nombre: "Panel a la derecha", capas: unaCamDerecha },
    { nombre: "Cámara y barra abajo", capas: unaCamAbajo },
    { nombre: "Panel a la izquierda", capas: unaCamIzquierda },
    { nombre: "Cámara arriba a la izquierda", capas: unaCamArriba }
  ],
  "2-no": [
    { nombre: "Una encima de otra", capas: dosVertical },
    { nombre: "Grande y pequeña", capas: dosGrande },
    { nombre: "Una al lado de otra", capas: dosLado },
    { nombre: "Grande y pequeña, al revés", capas: (c) => conEquipo(espejo(dosGrande(c)), PANAL(3)) }
  ],
  "2-si": [
    { nombre: "Una encima de otra", capas: dosCamVertical },
    { nombre: "Grande y pequeña", capas: dosCamGrande },
    { nombre: "Una al lado de otra", capas: dosCamLado },
    { nombre: "Cámara grande", capas: dosCamGrandeCamara }
  ]
};

export const claveDiseno = (pantallas, conCamara) => `${pantallas}-${conCamara ? "si" : "no"}`;
