// ---------- Overlays: los diseños para empezar ----------
//
// Cuatro por cada combinación de «Nuevo overlay»: una pantalla (GBA...) o dos (DS, 3DS), con cámara o
// sin ella. Todos a 1920 × 1080 (a 1280 × 720 se escalan). Las pantallas y la cámara son marcos con el
// hueco transparente (en OBS, debajo, va la captura del juego y la de la cámara). Salen sin colores: el
// tema los pone (./temas.js, aplicarTema).
//
// Los paneles dejan 30 px de la tela al contenido (la costura queda en medio, a la misma distancia).

import { con } from "./capas.js";

const panel = (x, y, an, al) => con("forma", { x, y, an, al, radio: 26, fondoOpacidad: 1 });
const pantalla = (x, y, an, al) => con("pantalla", { x, y, an, al });
const camara = (x, y, an, al) => con("camara", { x, y, an, al });
const equipo = (x, y, an, al, columnas, extra = {}) => con("equipo", { x, y, an, al, columnas, separacion: 10, radio: 14, tamano: 18, ...extra });
const medallas = (x, y, an, al, columnas) => con("medallas", { x, y, an, al, columnas, separacion: 6 });
const caidos = (x, y, an, al, maximo, columnas) => con("caidos", { x, y, an, al, maximo, columnas, separacion: 6, radio: 10 });
const marcador = (x, y, an, al) => con("jugadores", { x, y, an, al, tamano: 22, radio: 12 });
const dato = (x, y, an, al, campo, antes, tamano = 30) => con("dato", { x, y, an, al, campo, antes, fondoOpacidad: 0, tamano });
const nombreLocke = (x, y, an, al, tamano = 34) => dato(x, y, an, al, "locke", "", tamano);
// Vidas, victorias y caídos, uno al lado del otro
const tresDatos = (x, y, an, al, tamano = 28, sep = 9) => {
  const w = (an - sep * 2) / 3;
  return [["vidas", "♥ "], ["victorias", "★ "], ["muertos", "✝ "]].map(([campo, antes], i) => dato(x + i * (w + sep), y, w, al, campo, antes, tamano));
};

// El mismo diseño, al otro lado
const espejo = (capas) => capas.map((capa) => ({ ...capa, x: 1920 - capa.x - capa.an }));

// ---------- Una pantalla ----------

const unaDerecha = () => [
  pantalla(30, 60, 1440, 960),
  panel(1500, 30, 390, 1020),
  nombreLocke(1530, 64, 330, 64),
  equipo(1530, 148, 330, 570, 2),
  medallas(1530, 738, 330, 120, 4),
  ...tresDatos(1530, 876, 330, 60),
  caidos(1530, 956, 330, 60, 6, 6)
];

const unaAbajo = () => [
  pantalla(375, 30, 1170, 780),
  panel(30, 840, 1860, 210),
  equipo(60, 868, 940, 154, 6, { tamano: 16 }),
  medallas(1030, 876, 500, 64, 8),
  ...tresDatos(1030, 956, 500, 60),
  nombreLocke(1560, 876, 300, 64, 32),
  caidos(1560, 956, 300, 60, 5, 5)
];

const unaLados = () => [
  pantalla(330, 30, 1260, 840),
  panel(30, 30, 270, 1020),
  equipo(60, 60, 210, 960, 1),
  panel(1620, 30, 270, 1020),
  medallas(1650, 60, 210, 420, 2),
  marcador(1650, 500, 210, 170),
  dato(1650, 700, 210, 80, "vidas", "♥ ", 36),
  dato(1650, 800, 210, 80, "victorias", "★ ", 36),
  dato(1650, 900, 210, 80, "muertos", "✝ ", 36),
  panel(330, 900, 1260, 150),
  nombreLocke(360, 935, 400, 80, 40),
  caidos(790, 930, 770, 90, 8, 8)
];

// ---------- Una pantalla y cámara ----------

const unaCamDerecha = () => [
  pantalla(30, 60, 1440, 960),
  camara(1500, 30, 390, 292),
  panel(1500, 350, 390, 700),
  equipo(1530, 380, 330, 400, 2, { tamano: 16 }),
  medallas(1530, 800, 330, 110, 4),
  ...tresDatos(1530, 926, 330, 56)
];

const unaCamAbajo = () => [
  pantalla(30, 30, 1170, 780),
  camara(1230, 30, 660, 371),
  panel(1230, 430, 660, 380),
  nombreLocke(1260, 462, 600, 60),
  medallas(1260, 535, 600, 70, 8),
  ...tresDatos(1260, 622, 600, 60),
  caidos(1260, 700, 600, 76, 8, 8),
  panel(30, 840, 1860, 210),
  equipo(60, 868, 1800, 154, 6, { tamano: 20 })
];

const unaCamIzquierda = () => [
  pantalla(450, 60, 1440, 960),
  panel(30, 30, 390, 700),
  nombreLocke(60, 60, 330, 56, 32),
  equipo(60, 130, 330, 380, 2, { tamano: 16 }),
  medallas(60, 526, 330, 96, 4),
  ...tresDatos(60, 636, 330, 56),
  camara(30, 758, 390, 292)
];

const unaCamArriba = () => [
  camara(30, 30, 540, 304),
  pantalla(600, 30, 1290, 860),
  panel(30, 364, 540, 686),
  nombreLocke(60, 398, 480, 60),
  equipo(60, 474, 480, 330, 3, { tamano: 16 }),
  medallas(60, 822, 480, 60, 8),
  ...tresDatos(60, 900, 480, 60),
  panel(600, 920, 1290, 130),
  caidos(630, 950, 760, 70, 10, 10),
  marcador(1420, 950, 440, 70)
];

// ---------- Dos pantallas ----------

const dosVertical = () => [
  pantalla(628, 30, 664, 498),
  pantalla(628, 552, 664, 498),
  panel(30, 30, 568, 1020),
  nombreLocke(60, 64, 508, 64, 36),
  equipo(60, 150, 508, 870, 2, { tamano: 20 }),
  panel(1322, 30, 568, 1020),
  medallas(1352, 64, 508, 220, 4),
  marcador(1352, 310, 508, 230),
  dato(1352, 570, 508, 80, "vidas", "♥ ", 40),
  dato(1352, 660, 508, 80, "victorias", "★ ", 40),
  dato(1352, 750, 508, 80, "muertos", "✝ ", 40),
  caidos(1352, 850, 508, 170, 6, 3)
];

const dosGrande = () => [
  pantalla(30, 60, 1280, 960),
  pantalla(1340, 30, 550, 412),
  panel(1340, 472, 550, 578),
  nombreLocke(1370, 506, 490, 60),
  equipo(1370, 582, 490, 290, 3, { tamano: 16 }),
  medallas(1370, 890, 490, 56, 8),
  ...tresDatos(1370, 958, 490, 56)
];

const dosLado = () => [
  pantalla(30, 30, 900, 675),
  pantalla(990, 30, 900, 675),
  panel(30, 735, 1860, 315),
  equipo(60, 765, 1080, 255, 6, { tamano: 20 }),
  medallas(1170, 772, 690, 76, 8),
  ...tresDatos(1170, 866, 690, 64, 30),
  caidos(1170, 948, 690, 72, 9, 9)
];

// ---------- Dos pantallas y cámara ----------

const dosCamVertical = () => [
  pantalla(628, 30, 664, 498),
  pantalla(628, 552, 664, 498),
  panel(30, 30, 568, 1020),
  nombreLocke(60, 64, 508, 64, 36),
  equipo(60, 150, 508, 870, 2, { tamano: 20 }),
  camara(1322, 30, 568, 426),
  panel(1322, 486, 568, 564),
  medallas(1352, 520, 508, 140, 4),
  ...tresDatos(1352, 680, 508, 64, 30),
  marcador(1352, 764, 508, 120),
  caidos(1352, 904, 508, 112, 6, 6)
];

const dosCamGrande = () => [
  pantalla(30, 60, 1280, 960),
  pantalla(1340, 30, 550, 412),
  camara(1340, 472, 550, 309),
  panel(1340, 811, 550, 239),
  equipo(1370, 841, 490, 112, 6, { tamano: 14, nombre: false }),
  medallas(1370, 968, 300, 48, 8),
  dato(1690, 966, 170, 54, "vidas", "♥ ", 30)
];

const dosCamLado = () => [
  pantalla(30, 30, 900, 675),
  pantalla(990, 30, 900, 675),
  camara(30, 735, 420, 315),
  panel(480, 735, 1410, 315),
  equipo(510, 765, 840, 255, 6, { tamano: 16 }),
  medallas(1380, 772, 480, 60, 8),
  ...tresDatos(1380, 850, 480, 60),
  caidos(1380, 932, 480, 88, 6, 6)
];

const dosCamGrandeCamara = () => [
  pantalla(30, 30, 664, 498),
  pantalla(30, 552, 664, 498),
  camara(724, 30, 1166, 656),
  panel(724, 716, 1166, 334),
  equipo(754, 746, 760, 274, 6, { tamano: 18 }),
  nombreLocke(1544, 750, 316, 56, 30),
  medallas(1544, 820, 316, 100, 4),
  ...tresDatos(1544, 940, 316, 60, 26, 8)
];

// ---------- Todos ----------
// La clave: «pantallas-cámara» (1 o 2; «si» o «no»)

export const DISENOS = {
  "1-no": [
    { nombre: "Panel a la derecha", capas: unaDerecha },
    { nombre: "Barra abajo", capas: unaAbajo },
    { nombre: "Panel a la izquierda", capas: () => espejo(unaDerecha()) },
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
    { nombre: "Grande y pequeña, al revés", capas: () => espejo(dosGrande()) }
  ],
  "2-si": [
    { nombre: "Una encima de otra", capas: dosCamVertical },
    { nombre: "Grande y pequeña", capas: dosCamGrande },
    { nombre: "Una al lado de otra", capas: dosCamLado },
    { nombre: "Cámara grande", capas: dosCamGrandeCamara }
  ]
};

export const claveDiseno = (pantallas, conCamara) => `${pantallas}-${conCamara ? "si" : "no"}`;
