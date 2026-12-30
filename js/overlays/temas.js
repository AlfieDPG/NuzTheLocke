// ---------- Overlays: los temas ----------
//
// Un tema viste un overlay entero: la tela del fondo, los paneles, las cajas de los Pokémon y de los
// datos, los rótulos, los marcos de las pantallas y la cámara, las letras y los corazones de las vidas.
// No es solo un color: cada uno lleva sus texturas (./texturas.js), su acabado (./acabados.js), su letra
// (./fuentes.js), sus formas (./formas.js) y su adorno (./adornos.js).
//
//   tela     el fondo, de punta a punta
//   panel    los recuadros donde se agrupan cosas
//   pieza    datos, vidas, medallas, marcador... (por defecto, el panel)
//   celda    la caja de cada Pokémon, líder o caído (por defecto, la pieza)
//   rotulo   los letreros con nombre (la cámara, el locke...)
//   marco    pantallas y cámara; adorno: el de las dos; adornoPantalla: si el del juego es otro («» ninguno)
//   texto    la letra; cada caja puede llevar otro «color», «contorno» y «filo» (lo grueso del contorno,
//            en partes del tamaño de la letra) para lo que se escriba dentro
//   titulo   la letra de los textos grandes sueltos
//   acento   el color de los titulitos y las barras (una caja puede llevar el suyo)
//   vidas    { icono, lleno, vacio }
//
// aplicarTema(capas, id, { formas }) lo pone; con formas: false solo cambia colores, texturas y letras.

import { ADORNOS } from "./adornos.js";
import { esClaro, esNada, oscuro } from "./colores.js";
import { seVeElRelleno } from "./acabados.js";

const CAJA_LIMPIA = {
  relleno: "color", fondo: "", fondo2: "", angulo: 90, fondoOpacidad: 1, textura: "", texturaColor: "", texturaOpacidad: 1, texturaEscala: 1,
  acabado: "liso", borde: "", grosorBorde: 0
};
const NEGRO = "#141110";

export const GRUPOS_TEMA = { web: "De la web", lugares: "Sitios", estilos: "Estilos", mundo: "Del mundo Pokémon", sobrios: "Sobrios" };

export const TEMAS = {
  // ---------- De la web: tela bordada ----------
  basico: {
    nombre: "Parches", grupo: "web",
    tela: { fondo: "#2f2a28", acabado: "bordado" },
    panel: { fondo: "#3f3836", acabado: "bordado" },
    pieza: { fondo: "#5a524c", acabado: "bordado" },
    celda: { relleno: "tipo", fondo: "#5a524c", acabado: "bordado", encuadre: "cubrir", placa: "sombra" },
    rotulo: { fondo: "#c0483f", acabado: "bordado" },
    marco: { colorMarco: "#4b4341", acabado: "bordado", radio: 20 },
    texto: { fuente: "baloo", color: "#ffffff", contorno: "#1c1816", filo: 0.16 },
    acento: "#ffc94d", vidas: { icono: "corazon", lleno: "#e8483f", vacio: "#241f1d" }
  },
  bosque: {
    nombre: "Bosque", grupo: "web",
    tela: { relleno: "radial", fondo: "#3a7a32", fondo2: "#16331a", textura: "hojas", texturaColor: "#6cb04e", texturaOpacidad: 0.3, acabado: "bordado" },
    panel: { relleno: "degradado", fondo: "#3f7a37", fondo2: "#2a5a28", acabado: "bordado" },
    pieza: { fondo: "#2a5527", acabado: "bordado" },
    celda: { relleno: "degradado", fondo: "#9ccc65", fondo2: "#3f7a37", acabado: "bordado", silueta: "arco", encuadre: "cubrir", placa: "sombra" },
    rotulo: { fondo: "#7a5230", acabado: "bordado", silueta: "cinta" },
    marco: { colorMarco: "#6d4c2f", acabado: "bordado", radio: 22, adorno: "bosque" },
    texto: { fuente: "lilita", color: "#fffbe8", contorno: "#1b3a16", filo: 0.18 },
    acento: "#ffe066", vidas: { icono: "hoja", lleno: "#a5e35a", vacio: "#1b3a16" }
  },
  noche: {
    nombre: "Noche", grupo: "web",
    tela: { relleno: "degradado", fondo: "#2e3387", fondo2: "#0f1030", textura: "estrellas", texturaColor: "#ffeaa0", texturaOpacidad: 0.42, acabado: "bordado" },
    panel: { fondo: "#2b3166", acabado: "bordado" },
    pieza: { fondo: "#1c2050", acabado: "bordado" },
    celda: { relleno: "radial", fondo: "#6a76d6", fondo2: "#252a63", acabado: "bordado", silueta: "octogono", encuadre: "cubrir", placa: "sombra" },
    rotulo: { fondo: "#e8bd4a", acabado: "bordado", color: "#2a2050", contorno: "", filo: 0 },
    marco: { colorMarco: "#363e80", acabado: "bordado", radio: 22, adorno: "noche" },
    texto: { fuente: "baloo", color: "#ffffff", contorno: "#14163a", filo: 0.18 },
    acento: "#ffe27a", vidas: { icono: "estrella", lleno: "#ffe27a", vacio: "#14163a" }
  },
  fuego: {
    nombre: "Fuego", grupo: "web",
    tela: { relleno: "radial", fondo: "#c2411c", fondo2: "#3a0d08", textura: "llamas", texturaColor: "#ff9a3c", texturaOpacidad: 0.26, acabado: "bordado" },
    panel: { relleno: "degradado", fondo: "#8c2a1c", fondo2: "#5a160f", acabado: "bordado" },
    pieza: { fondo: "#4a120c", acabado: "bordado" },
    celda: { relleno: "degradado", fondo: "#ffb03a", fondo2: "#b8321c", acabado: "bordado", silueta: "chaflan", encuadre: "cubrir", placa: "sombra" },
    rotulo: { relleno: "degradado", fondo: "#ff9a2e", fondo2: "#d4401c", acabado: "bordado", silueta: "inclinada" },
    marco: { colorMarco: "#43190f", acabado: "bordado", radio: 20, adorno: "fuego" },
    texto: { fuente: "lilita", color: "#fff6e0", contorno: "#3d0f08", filo: 0.18 },
    acento: "#ffd45c", vidas: { icono: "llama", lleno: "#ff8a2c", vacio: "#2e0a06" }
  },
  mar: {
    nombre: "Mar", grupo: "web",
    tela: { relleno: "degradado", fondo: "#2f93c9", fondo2: "#0a2b4d", textura: "ondas", texturaColor: "#9be4ff", texturaOpacidad: 0.2, acabado: "bordado" },
    panel: { fondo: "#1e5b8a", acabado: "bordado" },
    pieza: { fondo: "#123f66", acabado: "bordado" },
    celda: { relleno: "degradado", fondo: "#a5ecff", fondo2: "#2f7db3", acabado: "bordado", radio: 34, encuadre: "cubrir", placa: "sombra" },
    rotulo: { fondo: "#d8bd85", acabado: "bordado", color: "#143a5a", contorno: "", filo: 0 },
    marco: { colorMarco: "#d8bd85", acabado: "bordado", radio: 24, adorno: "mar" },
    texto: { fuente: "baloo", color: "#ffffff", contorno: "#0b2c45", filo: 0.18 },
    acento: "#8fe6ff", vidas: { icono: "gota", lleno: "#6fd6ff", vacio: "#0b2c45" }
  },
  nieve: {
    nombre: "Nieve", grupo: "web",
    tela: { relleno: "degradado", fondo: "#d3eaf6", fondo2: "#7fb2d1", textura: "copos", texturaColor: "#ffffff", texturaOpacidad: 0.7, acabado: "bordado" },
    panel: { fondo: "#c4deed", acabado: "bordado", color: "#1d3f58" },
    pieza: { fondo: "#eef7fc", acabado: "bordado" },
    celda: { relleno: "degradado", fondo: "#ffffff", fondo2: "#a9d1e6", acabado: "bordado", radio: 26, encuadre: "cubrir", placa: "" },
    rotulo: { fondo: "#3d7ea6", acabado: "bordado", color: "#ffffff", contorno: "#1d3f58", filo: 0.14 },
    marco: { colorMarco: "#f6fbff", acabado: "bordado", radio: 22, adorno: "nieve" },
    texto: { fuente: "baloo", color: "#1d3f58", contorno: "#ffffff", filo: 0.18 },
    acento: "#2f86b8", vidas: { icono: "corazon", lleno: "#4aa8dd", vacio: "#bcd8e6" }
  },

  // ---------- Sitios ----------
  lavanda: {
    nombre: "Torre encantada", grupo: "lugares",
    tela: { relleno: "degradado", fondo: "#5b4a7d", fondo2: "#17122a", textura: "niebla", texturaColor: "#b9a4e6", texturaOpacidad: 0.55 },
    panel: { relleno: "degradado", fondo: "#4a3c68", fondo2: "#2a213f", acabado: "relieve", radio: 10 },
    pieza: { fondo: "#251d38", acabado: "doble", borde: "#7d6aa8", grosorBorde: 2, radio: 8 },
    celda: { relleno: "degradado", fondo: "#a99bc7", fondo2: "#443660", acabado: "relieve", silueta: "lapida", encuadre: "cubrir", placa: "sombra" },
    rotulo: { fondo: "#251d38", acabado: "doble", borde: "#b77bff", grosorBorde: 2, silueta: "chaflan" },
    marco: { colorMarco: "#5d5475", acabado: "relieve", radio: 12, grosor: 18, textura: "ladrillos", texturaColor: "#2b243c", texturaOpacidad: 0.5, texturaEscala: 0.5, adorno: "fantasmas" },
    texto: { fuente: "terror", color: "#efe6ff", contorno: "#1a1329", filo: 0.14 },
    acento: "#c89bff", vidas: { icono: "calavera", lleno: "#e9ddff", vacio: "#1a1329" }
  },
  mansion: {
    nombre: "Mansión abandonada", grupo: "lugares",
    tela: { relleno: "radial", fondo: "#4b2350", fondo2: "#150a1c", textura: "rombos", texturaColor: "#8a4a86", texturaOpacidad: 0.24 },
    panel: { fondo: "#2a1430", acabado: "doble", borde: "#d9822b", grosorBorde: 2, radio: 6 },
    pieza: { fondo: "#1c0d22", acabado: "doble", borde: "#8a4a86", grosorBorde: 2, radio: 6 },
    celda: { relleno: "radial", fondo: "#ef9a3a", fondo2: "#4b2350", acabado: "doble", borde: "#d9822b", grosorBorde: 2, silueta: "arco", encuadre: "cubrir", placa: "sombra" },
    rotulo: { fondo: "#d9822b", silueta: "pendon", acabado: "comic", borde: "#150a1c", color: "#1c0d22", contorno: "", filo: 0 },
    marco: { colorMarco: "#5a3420", borde: "#d9a05a", acabado: "doble", radio: 8, grosor: 20, textura: "cepillado", texturaColor: "#2a160c", texturaOpacidad: 0.6, adorno: "telarana" },
    texto: { fuente: "terror", color: "#ffd9a8", contorno: "#150a1c", filo: 0.14 },
    acento: "#ff9d3b", vidas: { icono: "calavera", lleno: "#ff9d3b", vacio: "#35183b" }
  },
  liga: {
    nombre: "Alto Mando", grupo: "lugares",
    tela: { relleno: "radial", fondo: "#7a1230", fondo2: "#1d0610", textura: "rombos", texturaColor: "#e0b04a", texturaOpacidad: 0.13 },
    panel: { relleno: "degradado", fondo: "#3d0c1c", fondo2: "#22060f", acabado: "doble", borde: "#e0b04a", grosorBorde: 3, radio: 6 },
    pieza: { fondo: "#22060f", acabado: "doble", borde: "#c79a3c", grosorBorde: 2, radio: 6 },
    celda: { relleno: "degradado", fondo: "#a8203f", fondo2: "#2b0813", acabado: "metal", borde: "#e0b04a", silueta: "escudo", encuadre: "cubrir", placa: "sombra" },
    rotulo: { relleno: "degradado", fondo: "#f0cd72", fondo2: "#b07d24", acabado: "liso", silueta: "cinta", color: "#3a0a16", contorno: "", filo: 0 },
    marco: { colorMarco: "#d2a344", acabado: "metal", radio: 6, grosor: 16, adorno: "esquinas", adornoColor: "#e0b04a", adornoColor2: "#b3122f" },
    texto: { fuente: "cinzel", color: "#ffeec4", contorno: "#1d0610", filo: 0.12 },
    acento: "#f0cd72", vidas: { icono: "corona", lleno: "#f0cd72", vacio: "#3d0c1c" }
  },
  ruinas: {
    nombre: "Ruinas del desierto", grupo: "lugares",
    tela: { relleno: "degradado", fondo: "#e0bd80", fondo2: "#9a6a37", textura: "glifos", texturaColor: "#6e4720", texturaOpacidad: 0.24 },
    panel: { fondo: "#c99c5c", acabado: "relieve", radio: 4, textura: "grano", texturaOpacidad: 0.3 },
    pieza: { fondo: "#7c5429", acabado: "relieve", radio: 4, color: "#ffeecb", contorno: "#3d2610", filo: 0.14 },
    celda: { relleno: "degradado", fondo: "#f0d59f", fondo2: "#a87842", acabado: "relieve", silueta: "chaflan", encuadre: "cubrir", placa: "sombra", color: "#ffeecb", contorno: "#3d2610", filo: 0.16 },
    rotulo: { fondo: "#2f8a86", acabado: "relieve", silueta: "chaflan", color: "#ffeecb", contorno: "#123c3a", filo: 0.12 },
    marco: { colorMarco: "#b98a4c", acabado: "relieve", radio: 4, grosor: 22, textura: "ladrillos", texturaColor: "#6e4720", texturaOpacidad: 0.5, texturaEscala: 0.5, adorno: "" },
    texto: { fuente: "cinzel", color: "#3d2610", contorno: "#f4dcae", filo: 0.12 },
    acento: "#35b5ad", vidas: { icono: "rombo", lleno: "#35b5ad", vacio: "#4a3014" }
  },
  central: {
    nombre: "Central eléctrica", grupo: "lugares",
    tela: { relleno: "degradado", fondo: "#3b3e46", fondo2: "#17181d", textura: "circuito", texturaColor: "#ffd83d", texturaOpacidad: 0.2 },
    panel: { fondo: "#24262d", acabado: "metal", borde: "#7b818c", silueta: "chaflan" },
    pieza: { fondo: "#15161a", borde: "#ffd83d", grosorBorde: 3, silueta: "chaflan" },
    celda: { relleno: "degradado", fondo: "#ffe04a", fondo2: "#c98a10", borde: "#15161a", grosorBorde: 5, silueta: "chaflan", encuadre: "cubrir", placa: "banda", placaColor: "#15161a" },
    rotulo: { fondo: "#ffd83d", textura: "peligro", texturaColor: "#e0b010", texturaOpacidad: 0.6, borde: "#15161a", grosorBorde: 4, silueta: "chaflan", color: "#15161a", contorno: "", filo: 0 },
    marco: { colorMarco: "#4a4e58", borde: "#ffd83d", acabado: "metal", silueta: "chaflan", radio: 4, grosor: 16, adorno: "rayos", adornoPantalla: "" },
    texto: { fuente: "russo", color: "#ffffff", contorno: "#15161a", filo: 0.14 },
    acento: "#ffd83d", vidas: { icono: "rayo", lleno: "#ffd83d", vacio: "#3b3e46" }
  },
  laboratorio: {
    nombre: "Laboratorio", grupo: "lugares",
    tela: { relleno: "degradado", fondo: "#f2f8fb", fondo2: "#bcd3df", textura: "hexagonos", texturaColor: "#7fb4cc", texturaOpacidad: 0.4 },
    panel: { fondo: "#ffffff", borde: "#8fb8ca", grosorBorde: 3, silueta: "tecnica" },
    pieza: { fondo: "#12394d", borde: "#38c6d9", grosorBorde: 3, silueta: "tecnica", color: "#dffaff", contorno: "", filo: 0 },
    celda: { relleno: "radial", fondo: "#e6fbff", fondo2: "#6fc0d6", borde: "#12394d", grosorBorde: 4, silueta: "tecnica", encuadre: "cubrir", placa: "banda", placaColor: "#12394d", color: "#ffffff", contorno: "", filo: 0 },
    rotulo: { fondo: "#e8553d", silueta: "tecnica", color: "#ffffff", contorno: "", filo: 0 },
    marco: { colorMarco: "#dce9ef", borde: "#12394d", grosorBorde: 3, silueta: "tecnica", radio: 0, grosor: 14, adorno: "hud", adornoColor: "#e8553d", adornoColor2: "#38c6d9" },
    texto: { fuente: "russo", color: "#12394d", contorno: "#ffffff", filo: 0.1 },
    acento: "#1fa3b8", vidas: { icono: "mas", lleno: "#e8553d", vacio: "#1d566f" }
  },
  centro: {
    nombre: "Centro Pokémon", grupo: "lugares",
    tela: { relleno: "degradado", fondo: "#ff8f86", fondo2: "#e2473f", textura: "pokeballs", texturaColor: "#ffffff", texturaOpacidad: 0.16 },
    panel: { fondo: "#fff7f1", acabado: "relieve", radio: 28, color: "#6b2622" },
    pieza: { fondo: "#ffffff", borde: "#ffb7ae", grosorBorde: 4, radio: 24, color: "#c73a33", contorno: "", filo: 0 },
    celda: { relleno: "degradado", fondo: "#ffffff", fondo2: "#ffc9c2", borde: "#ffffff", grosorBorde: 6, radio: 30, encuadre: "cubrir", placa: "pildora", placaColor: "#c73a33", color: "#ffffff", contorno: "", filo: 0 },
    rotulo: { fondo: "#ffffff", borde: "#c73a33", grosorBorde: 5, silueta: "pildora", color: "#c73a33", contorno: "", filo: 0 },
    marco: { colorMarco: "#fff7f1", acabado: "relieve", radio: 30, grosor: 18, adorno: "pokeball", adornoPantalla: "" },
    texto: { fuente: "baloo", color: "#ffffff", contorno: "#a62c26", filo: 0.18 },
    acento: "#ff6f64", vidas: { icono: "corazon", lleno: "#ff5a6b", vacio: "#ffd9d3" }
  },
  alola: {
    nombre: "Isla tropical", grupo: "lugares",
    tela: { relleno: "degradado", fondo: "#ffb057", fondo2: "#ef4f7f", textura: "hibiscos", texturaColor: "#ffe2a8", texturaOpacidad: 0.24 },
    panel: { fondo: "#fff3dd", radio: 26, color: "#7a2a4a" },
    pieza: { relleno: "degradado", fondo: "#16b3ae", fondo2: "#0b7f94", radio: 22, contorno: "#075566", filo: 0.12 },
    celda: { relleno: "degradado", fondo: "#7ff0e0", fondo2: "#16a3b0", borde: "#fff3dd", grosorBorde: 7, radio: 28, encuadre: "cubrir", placa: "banda", placaColor: "#ef4f7f" },
    rotulo: { fondo: "#ef4f7f", borde: "#fff3dd", grosorBorde: 5, silueta: "pildora" },
    marco: { colorMarco: "#fff3dd", textura: "zigzag", texturaColor: "#16b3ae", texturaOpacidad: 0.7, texturaEscala: 0.5, radio: 24, grosor: 20, adorno: "hibisco", adornoPantalla: "" },
    texto: { fuente: "lilita", color: "#ffffff", contorno: "#8a2250", filo: 0.16 },
    titulo: { fuente: "pacifico" },
    acento: "#ffe066", vidas: { icono: "corazon", lleno: "#ff5d73", vacio: "#0a5f70" }
  },
  safari: {
    nombre: "Zona Safari", grupo: "lugares",
    tela: { fondo: "#6f7a45", textura: "camuflaje", texturaColor: "#3f4a2a", texturaOpacidad: 0.75, texturaEscala: 1.4 },
    panel: { fondo: "#d9c79a", acabado: "papel", silueta: "papel", color: "#3b3520" },
    pieza: { fondo: "#e9dcb8", acabado: "papel", radio: 4, color: "#3b3520", contorno: "", filo: 0 },
    celda: { relleno: "degradado", fondo: "#c7d68f", fondo2: "#7e8f4e", borde: "#f4ecd2", grosorBorde: 9, radio: 4, encuadre: "cubrir", placa: "banda", placaColor: "#f4ecd2", color: "#3b3520", contorno: "", filo: 0 },
    rotulo: { fondo: "#a5522a", acabado: "relieve", silueta: "flecha", contorno: "", filo: 0 },
    marco: { colorMarco: "#8a6236", acabado: "relieve", textura: "cepillado", texturaColor: "#4e3216", texturaOpacidad: 0.7, radio: 10, grosor: 20, adorno: "acampada", adornoColor: "#c9a455", adornoColor2: "#5a3d1e" },
    texto: { fuente: "anton", color: "#fff8e2", contorno: "#2b3019", filo: 0.12 },
    acento: "#a5522a", vidas: { icono: "corazon", lleno: "#c4472f", vacio: "#b9a878" }
  },
  toxico: {
    nombre: "Ciénaga tóxica", grupo: "lugares",
    tela: { relleno: "radial", fondo: "#6a2d8f", fondo2: "#1b0b2b", textura: "burbujas", texturaColor: "#b6ff4a", texturaOpacidad: 0.26 },
    panel: { fondo: "#2c1242", borde: "#8fe03a", grosorBorde: 4, radio: 28 },
    pieza: { fondo: "#1b0b2b", borde: "#8fe03a", grosorBorde: 3, radio: 24 },
    celda: { relleno: "radial", fondo: "#c4ff5e", fondo2: "#4f9a1e", borde: "#1b0b2b", grosorBorde: 5, silueta: "mancha", encuadre: "asoma", placa: "pildora", placaColor: "#1b0b2b" },
    rotulo: { fondo: "#8fe03a", acabado: "comic", borde: "#1b0b2b", silueta: "pildora", color: "#1b0b2b", contorno: "", filo: 0 },
    marco: { colorMarco: "#4b1f69", borde: "#8fe03a", grosorBorde: 3, radio: 26, grosor: 16, adorno: "goteo", adornoColor: "#8fe03a" },
    texto: { fuente: "titan", color: "#efffd6", contorno: "#1b0b2b", filo: 0.18 },
    acento: "#b6ff4a", vidas: { icono: "gota", lleno: "#b6ff4a", vacio: "#3c1a57" }
  },
  concurso: {
    nombre: "Gran concurso", grupo: "lugares",
    tela: { relleno: "degradado", fondo: "#8f1330", fondo2: "#2c0414", textura: "focos", texturaColor: "#ffc766", texturaOpacidad: 0.8 },
    panel: { relleno: "degradado", fondo: "#5a0b22", fondo2: "#360515", acabado: "doble", borde: "#f4c64e", grosorBorde: 3, radio: 18 },
    pieza: { fondo: "#2c0414", acabado: "doble", borde: "#f4c64e", grosorBorde: 2, radio: 14 },
    celda: { relleno: "radial", fondo: "#ffe9b0", fondo2: "#c03352", textura: "sol", texturaColor: "#ffffff", texturaOpacidad: 0.24, acabado: "doble", borde: "#f4c64e", grosorBorde: 3, silueta: "arco", encuadre: "asoma", placa: "etiqueta", placaColor: "#7a0f2a", contorno: "", filo: 0 },
    rotulo: { relleno: "degradado", fondo: "#ffe08a", fondo2: "#e0a32e", silueta: "cinta", color: "#5a0b22", contorno: "", filo: 0 },
    marco: { colorMarco: "#7a0f2a", borde: "#f4c64e", acabado: "doble", radio: 10, grosor: 18, adorno: "telon", adornoColor: "#b3182f", adornoColor2: "#f4c64e" },
    texto: { fuente: "lilita", color: "#fff3d2", contorno: "#2c0414", filo: 0.16 },
    titulo: { fuente: "pacifico", color: "#ffd97a" },
    acento: "#ffd25e", vidas: { icono: "estrella", lleno: "#ffd25e", vacio: "#4a0a1c" }
  },
  gruta: {
    nombre: "Gruta minera", grupo: "lugares",
    tela: { relleno: "radial", fondo: "#7a5a44", fondo2: "#231711", textura: "gruta", texturaColor: "#48c8ff", texturaOpacidad: 0.85 },
    panel: { fondo: "#6b4526", acabado: "relieve", textura: "cepillado", texturaColor: "#2c190b", texturaOpacidad: 0.55, radio: 6 },
    pieza: { fondo: "#33221a", acabado: "metal", borde: "#8d959e", radio: 6 },
    celda: { relleno: "radial", fondo: "#ffc766", fondo2: "#4a2f20", textura: "facetas", texturaColor: "#2a180e", texturaOpacidad: 0.4, texturaEscala: 0.5, acabado: "relieve", silueta: "octogono", encuadre: "cubrir", placa: "sombra" },
    rotulo: { fondo: "#a06a38", acabado: "relieve", textura: "cepillado", texturaColor: "#3d2410", texturaOpacidad: 0.5, silueta: "flecha" },
    marco: { colorMarco: "#4a3325", acabado: "relieve", radio: 6, grosor: 16, adorno: "mina", adornoColor: "#8a5a30", adornoColor2: "#48c8ff" },
    texto: { fuente: "bungee", color: "#fff1d6", contorno: "#231711", filo: 0.16, escala: 0.88 },
    acento: "#ffb84d", vidas: { icono: "rombo", lleno: "#48c8ff", vacio: "#1b120d" }
  },
  metro: {
    nombre: "Metro Batalla", grupo: "lugares",
    tela: { relleno: "degradado", fondo: "#eef0f2", fondo2: "#cfd5db", textura: "plano", texturaColor: "#e5383b", texturaOpacidad: 0.5 },
    panel: { fondo: "#1c1f27", radio: 12 },
    pieza: { fondo: "#ffffff", borde: "#1c1f27", grosorBorde: 5, radio: 12, color: "#1c1f27", contorno: "", filo: 0, acento: "#c22b2e" },
    celda: { relleno: "tipo", fondo: "#2f9be8", borde: "#ffffff", grosorBorde: 6, radio: 60, encuadre: "asoma", placa: "banda", placaColor: "#1c1f27", contorno: "", filo: 0 },
    rotulo: { fondo: "#e5383b", borde: "#ffffff", grosorBorde: 4, silueta: "flecha", contorno: "", filo: 0 },
    marco: { colorMarco: "#ffffff", borde: "#1c1f27", grosorBorde: 4, radio: 14, grosor: 18, adorno: "metro", adornoColor: "#e5383b", adornoColor2: "#2f9be8" },
    texto: { fuente: "gruesa", color: "#ffffff", contorno: "#1c1f27", filo: 0.12 },
    acento: "#ff5a5d", vidas: { icono: "pokeball", lleno: "#e5383b", vacio: "#aab2bc" }
  },

  // ---------- Estilos ----------
  comic: {
    nombre: "Cómic", grupo: "estilos",
    tela: { fondo: "#ffcf33", textura: "semitono", texturaColor: "#ff7a1f", texturaOpacidad: 0.85, texturaEscala: 1.5 },
    panel: { fondo: "#ffffff", acabado: "comic", radio: 4, color: NEGRO },
    pieza: { fondo: "#2f9be8", acabado: "comic", radio: 4 },
    celda: { relleno: "tipo", fondo: "#ff4b3e", textura: "semitono", texturaColor: "#ffffff", texturaOpacidad: 0.4, acabado: "comic", radio: 4, encuadre: "cubrir", placa: "banda", placaColor: "#ffffff", color: NEGRO, contorno: "", filo: 0 },
    rotulo: { fondo: "#ff4b3e", acabado: "comic", silueta: "inclinada" },
    marco: { colorMarco: "#ffffff", borde: NEGRO, acabado: "comic", radio: 4, grosor: 14, adorno: "estallidos" },
    texto: { fuente: "bangers", color: "#ffffff", contorno: NEGRO, filo: 0.2 },
    acento: "#ffd22e", vidas: { icono: "corazon", lleno: "#ff4b3e", vacio: "#ffffff" }
  },
  arcade: {
    nombre: "Neón arcade", grupo: "estilos",
    tela: { relleno: "degradado", fondo: "#16062e", fondo2: "#43105f", textura: "perspectiva", texturaColor: "#ff3dcb", texturaOpacidad: 0.55 },
    panel: { fondo: "#12062a", fondoOpacidad: 0.82, acabado: "neon", borde: "#ff3dcb", silueta: "chaflan" },
    pieza: { fondo: "#0d0420", fondoOpacidad: 0.9, acabado: "neon", borde: "#37e6ff", silueta: "chaflan" },
    celda: { relleno: "degradado", fondo: "#37206b", fondo2: "#0d0420", acabado: "neon", borde: "#ff3dcb", silueta: "chaflan", encuadre: "cubrir", placa: "sombra", textura: "escaneo", texturaColor: "#000000", texturaOpacidad: 0.25 },
    rotulo: { fondo: "#0d0420", acabado: "neon", borde: "#ffe14d", silueta: "chaflan", color: "#ffe14d" },
    marco: { colorMarco: "#37e6ff", acabado: "neon", silueta: "chaflan", radio: 0, grosor: 14, adorno: "" },
    texto: { fuente: "orbitron", color: "#e8fbff", contorno: "#0d0420", filo: 0.12 },
    acento: "#37e6ff", vidas: { icono: "corazonPixel", lleno: "#ff3d8b", vacio: "#35185a" }
  },
  portatil: {
    nombre: "Consola de bolsillo", grupo: "estilos",
    tela: { fondo: "#8bac0f", textura: "cuadros", texturaColor: "#306230", texturaOpacidad: 0.24, texturaEscala: 0.7 },
    panel: { fondo: "#c4d64a", acabado: "pixel", borde: "#0f380f", silueta: "pixelada", radio: 5, color: "#0f380f" },
    pieza: { fondo: "#dbe88a", acabado: "pixel", borde: "#0f380f", silueta: "pixelada", radio: 5, color: "#0f380f", contorno: "", filo: 0 },
    celda: { fondo: "#e4efa0", textura: "escaneo", texturaColor: "#8bac0f", texturaOpacidad: 0.4, acabado: "pixel", borde: "#0f380f", silueta: "pixelada", radio: 5, encuadre: "entero", imagen: "sprite", placa: "", color: "#0f380f", contorno: "", filo: 0 },
    rotulo: { fondo: "#0f380f", silueta: "pixelada", radio: 5, color: "#dbe88a", contorno: "", filo: 0 },
    marco: { colorMarco: "#306230", borde: "#0f380f", acabado: "pixel", silueta: "pixelada", radio: 6, grosor: 18, adorno: "mandos", adornoColor: "#8bac0f", adornoColor2: "#9c2f5c" },
    texto: { fuente: "arcade", color: "#0f380f", contorno: "#dbe88a", filo: 0.16, escala: 0.72 },
    acento: "#306230", vidas: { icono: "corazonPixel", lleno: "#0f380f", vacio: "#a8c03a" }
  },
  cuaderno: {
    nombre: "Cuaderno", grupo: "estilos",
    tela: { fondo: "#fbf7ea", textura: "pauta", texturaColor: "#a9cbe4", texturaOpacidad: 0.9 },
    panel: { fondo: "#fff2b3", acabado: "papel", silueta: "papel", color: "#2b3a5c", contorno: "", filo: 0 },
    pieza: { fondo: "#ffffff", acabado: "papel", silueta: "papel", color: "#2b3a5c", contorno: "", filo: 0 },
    celda: { fondo: "#dff0ff", textura: "cuadros", texturaColor: "#a9cbe4", texturaEscala: 0.5, texturaOpacidad: 0.8, acabado: "papel", radio: 3, encuadre: "entero", placa: "", imgTrazo: 5, imgTrazoColor: "#ffffff", color: "#2b3a5c", contorno: "", filo: 0 },
    rotulo: { fondo: "#ff9eb1", silueta: "celo", fondoOpacidad: 0.92, color: "#2b3a5c", contorno: "", filo: 0 },
    marco: { colorMarco: "#ffffff", acabado: "papel", radio: 3, grosor: 18, adorno: "espiral", adornoColor: "#ffe27a", adornoColor2: "#4aa3df" },
    texto: { fuente: "rotulador", color: "#2b3a5c", contorno: "#fbf7ea", filo: 0.16, escala: 1.15 },
    acento: "#d8545a", vidas: { icono: "corazon", lleno: "#e0525e", vacio: "#e5dfcc" }
  },
  grafiti: {
    nombre: "Grafiti", grupo: "estilos",
    tela: { relleno: "degradado", fondo: "#5b5366", fondo2: "#2a2532", textura: "ladrillos", texturaColor: "#17131d", texturaOpacidad: 0.5 },
    panel: { fondo: "#17131d", fondoOpacidad: 0.88, silueta: "brochazo" },
    pieza: { fondo: "#17131d", silueta: "brochazo" },
    celda: { relleno: "tipo", fondo: "#27d3c3", silueta: "salpicadura", encuadre: "asoma", placa: "brocha", placaColor: "#17131d", imgTrazo: 6, imgTrazoColor: "#ffffff" },
    rotulo: { fondo: "#ff3d8b", silueta: "brochazo", contorno: "", filo: 0 },
    marco: { colorMarco: "#17131d", borde: "#ffffff", grosorBorde: 3, radio: 6, grosor: 14, adorno: "grafiti", adornoPantalla: "" },
    texto: { fuente: "bangers", color: "#ffffff", contorno: "#17131d", filo: 0.2 },
    titulo: { fuente: "rotulador", color: "#ffe14d" },
    acento: "#27d3c3", vidas: { icono: "corazon", lleno: "#ff3d8b", vacio: "#463c52" }
  },
  sakura: {
    nombre: "Cerezos", grupo: "estilos",
    tela: { relleno: "degradado", fondo: "#ffe3ec", fondo2: "#f3a5c0", textura: "petalos", texturaColor: "#ff86ae", texturaOpacidad: 0.4 },
    panel: { fondo: "#fff8f4", acabado: "doble", borde: "#c9466f", grosorBorde: 2, radio: 10, color: "#6d2740" },
    pieza: { fondo: "#c9466f", acabado: "doble", borde: "#ffd9e4", grosorBorde: 2, radio: 10, contorno: "", filo: 0, acento: "#ffe0ea" },
    celda: { relleno: "radial", fondo: "#fffaf5", fondo2: "#ffc0d3", textura: "ondas", texturaColor: "#f58fb0", texturaOpacidad: 0.4, texturaEscala: 0.7, acabado: "doble", borde: "#c9466f", grosorBorde: 2, silueta: "arco", encuadre: "cubrir", placa: "banda", placaColor: "#c9466f", contorno: "", filo: 0 },
    rotulo: { fondo: "#6d2740", acabado: "doble", borde: "#ffd9e4", grosorBorde: 2, radio: 6, color: "#ffe9f0", contorno: "", filo: 0 },
    marco: { colorMarco: "#6d3a34", borde: "#e8c7a0", acabado: "doble", radio: 8, grosor: 16, adorno: "sakura" },
    texto: { fuente: "lilita", color: "#ffffff", contorno: "#a03358", filo: 0.18 },
    acento: "#ff86ae", vidas: { icono: "corazon", lleno: "#ffc2d6", vacio: "#8f2f52" }
  },
  fiesta: {
    nombre: "Fiesta", grupo: "estilos",
    tela: { relleno: "degradado", angulo: 45, fondo: "#7a4dff", fondo2: "#ff5fa2", textura: "confeti", texturaColor: "#fff0a8", texturaOpacidad: 0.6 },
    panel: { fondo: "#ffffff", radio: 26, color: "#4a2a8a", contorno: "", filo: 0 },
    pieza: { fondo: "#4a2a8a", radio: 22, acabado: "relieve" },
    celda: { relleno: "tipo", fondo: "#4dabf7", textura: "sol", texturaColor: "#ffffff", texturaOpacidad: 0.22, borde: "#ffffff", grosorBorde: 7, radio: 24, encuadre: "asoma", placa: "pildora", placaColor: "#4a2a8a", contorno: "", filo: 0 },
    rotulo: { fondo: "#ffd43b", acabado: "relieve", silueta: "cinta", color: "#4a2a8a", contorno: "", filo: 0 },
    marco: { colorMarco: "#ffffff", acabado: "relieve", radio: 24, grosor: 16, adorno: "banderines", adornoColor: "#ffd43b", adornoColor2: "#22c1c3" },
    texto: { fuente: "titan", color: "#ffffff", contorno: "#4a2a8a", filo: 0.18 },
    acento: "#ffd43b", vidas: { icono: "corazon", lleno: "#ff5fa2", vacio: "#2f1a60" }
  },
  rocket: {
    nombre: "Equipo villano", grupo: "estilos",
    tela: { relleno: "degradado", angulo: 20, fondo: "#2a272e", fondo2: "#0e0d10", textura: "rayasAnchas", texturaColor: "#c8142a", texturaOpacidad: 0.5 },
    panel: { fondo: "#0e0d10", fondoOpacidad: 0.9, borde: "#c8142a", grosorBorde: 4, radio: 0 },
    pieza: { fondo: "#c8142a", silueta: "inclinada", contorno: "", filo: 0, acento: "#ffc9d0" },
    celda: { relleno: "degradado", fondo: "#e01f38", fondo2: "#4a0711", borde: "#f2eef0", grosorBorde: 4, silueta: "inclinada", encuadre: "cubrir", placa: "banda", placaColor: "#0e0d10", contorno: "", filo: 0 },
    rotulo: { fondo: "#f2eef0", silueta: "inclinada", color: "#0e0d10", contorno: "", filo: 0 },
    marco: { colorMarco: "#17151a", borde: "#c8142a", grosorBorde: 4, radio: 0, grosor: 16, adorno: "villano", adornoColor: "#c8142a", adornoColor2: "#f2eef0" },
    texto: { fuente: "anton", color: "#ffffff", contorno: "#0e0d10", filo: 0.12 },
    acento: "#ff4a5e", vidas: { icono: "corazon", lleno: "#ffffff", vacio: "#5c0914" }
  },
  pizarra: {
    nombre: "overlay|Pizarra", grupo: "estilos",
    tela: { relleno: "radial", fondo: "#2f6650", fondo2: "#1c4235", textura: "pizarron", texturaColor: "#f1f7ee", texturaOpacidad: 0.42 },
    panel: { fondo: "#245241", acabado: "relieve", borde: "#a86f3c", grosorBorde: 9, radio: 4 },
    pieza: { fondo: "#1a3c30", borde: "#eef5ea", grosorBorde: 3, radio: 10 },
    celda: { fondo: "#2a5c49", textura: "pizarron", texturaColor: "#f1f7ee", texturaOpacidad: 0.3, texturaEscala: 0.5, borde: "#eef5ea", grosorBorde: 4, radio: 12, encuadre: "entero", placa: "", imgTrazo: 5, imgTrazoColor: "#f7fbf4", contorno: "", filo: 0 },
    rotulo: { fondo: "#ffe27a", acabado: "papel", silueta: "papel", color: "#3b3320", contorno: "", filo: 0 },
    marco: { colorMarco: "#a86f3c", acabado: "relieve", radio: 3, grosor: 18, adorno: "pizarra", adornoColor: "#a86f3c" },
    texto: { fuente: "rotulador", color: "#f7fbf4", contorno: "#1a3c30", filo: 0.12, escala: 1.15 },
    acento: "#ffe27a", vidas: { icono: "corazon", lleno: "#ff9fb8", vacio: "#17342a" }
  },
  tesoro: {
    nombre: "Mapa del tesoro", grupo: "estilos",
    tela: { relleno: "radial", fondo: "#f1d9a3", fondo2: "#c0904c", textura: "mapa", texturaColor: "#6b3f1a", texturaOpacidad: 0.5 },
    panel: { relleno: "radial", fondo: "#f8e7bd", fondo2: "#dfbd7c", acabado: "papel", silueta: "papel", color: "#4a2a12", contorno: "", filo: 0 },
    pieza: { fondo: "#5a3418", acabado: "doble", borde: "#dcb46a", grosorBorde: 2, radio: 8, contorno: "#2a1608", filo: 0.12, acento: "#f2c96d" },
    celda: { relleno: "radial", fondo: "#fff3d0", fondo2: "#d2a45c", acabado: "doble", borde: "#5a3418", grosorBorde: 3, radio: 6, encuadre: "cubrir", placa: "banda", placaColor: "#5a3418", contorno: "", filo: 0 },
    rotulo: { fondo: "#b3262b", silueta: "cinta", color: "#fff0cf", contorno: "", filo: 0 },
    marco: { colorMarco: "#7a4a22", acabado: "relieve", textura: "cepillado", texturaColor: "#3d210c", texturaOpacidad: 0.6, radio: 4, grosor: 16, adorno: "pergamino", adornoColor: "#d8b06a", adornoColor2: "#b3262b" },
    texto: { fuente: "cinzel", color: "#fff3d6", contorno: "#4a2a12", filo: 0.14 },
    acento: "#b3262b", vidas: { icono: "rombo", lleno: "#e0483f", vacio: "#8c5c2c" }
  },
  ochenta: {
    nombre: "Ruta 80", grupo: "estilos",
    tela: { relleno: "degradado", fondo: "#1b0a4a", fondo2: "#a02c8e", textura: "horizonte", texturaColor: "#ff4fa8", texturaOpacidad: 1 },
    panel: { relleno: "degradado", fondo: "#2a0f63", fondo2: "#4d1478", fondoOpacidad: 0.88, borde: "#ff4fd0", grosorBorde: 3, radio: 12 },
    pieza: { fondo: "#170838", fondoOpacidad: 0.92, borde: "#38e1ff", grosorBorde: 3, radio: 10 },
    celda: { relleno: "degradado", fondo: "#ffb03d", fondo2: "#d62f9a", textura: "escaneo", texturaColor: "#3a0a5c", texturaOpacidad: 0.3, borde: "#38e1ff", grosorBorde: 4, radio: 14, encuadre: "asoma", placa: "sombra" },
    rotulo: { relleno: "degradado", angulo: 0, fondo: "#ff4fa8", fondo2: "#ff9d3d", silueta: "inclinada", contorno: "", filo: 0 },
    marco: { colorMarco: "#2a0f63", borde: "#ff4fd0", grosorBorde: 3, radio: 14, grosor: 14, adorno: "palmeras", adornoColor: "#ff4fd0", adornoColor2: "#38e1ff" },
    texto: { fuente: "russo", color: "#ffffff", contorno: "#170838", filo: 0.14 },
    titulo: { fuente: "pacifico", color: "#ff9de6" },
    acento: "#38e1ff", vidas: { icono: "sol", lleno: "#ffc24d", vacio: "#4d1478" }
  },
  papel: {
    nombre: "Papel recortado", grupo: "estilos",
    tela: { relleno: "degradado", fondo: "#7ec8e8", fondo2: "#d5eef3", textura: "recortes", texturaColor: "#5fae72", texturaOpacidad: 1 },
    panel: { fondo: "#fffaf0", acabado: "pegatina", radio: 22, color: "#2f5a4a" },
    pieza: { fondo: "#2f7a68", acabado: "pegatina", radio: 20, contorno: "", filo: 0, acento: "#ffd98a" },
    celda: { relleno: "tipo", fondo: "#ffcf70", acabado: "pegatina", silueta: "nube", encuadre: "asoma", placa: "pildora", placaColor: "#2f7a68", contorno: "", filo: 0 },
    rotulo: { fondo: "#ff8a5c", acabado: "pegatina", silueta: "cintaPlegada", contorno: "", filo: 0 },
    marco: { colorMarco: "#fffaf0", acabado: "papel", radio: 18, grosor: 20, adorno: "colinas", adornoColor: "#5fae72", adornoColor2: "#ff9f45" },
    texto: { fuente: "titan", color: "#ffffff", contorno: "#2f5a4a", filo: 0.16 },
    acento: "#ff8a5c", vidas: { icono: "sol", lleno: "#ff9f45", vacio: "#bcd7cd" }
  },
  vidriera: {
    nombre: "Vidriera", grupo: "estilos",
    tela: { fondo: "#1c1a26", textura: "vidriera", texturaColor: "#1c1a26", texturaOpacidad: 0.92 },
    panel: { relleno: "degradado", fondo: "#23305e", fondo2: "#141a38", fondoOpacidad: 0.93, acabado: "doble", borde: "#d9ab4a", grosorBorde: 3, silueta: "chaflan" },
    pieza: { fondo: "#12162e", acabado: "doble", borde: "#d9ab4a", grosorBorde: 2, radio: 8 },
    celda: { relleno: "tipo", fondo: "#2f8fdc", textura: "sol", texturaColor: "#ffffff", texturaOpacidad: 0.34, acabado: "cristal", borde: "#1c1a26", silueta: "arco", encuadre: "cubrir", placa: "sombra" },
    rotulo: { relleno: "degradado", fondo: "#c8283f", fondo2: "#7d1328", acabado: "doble", borde: "#f2c65c", grosorBorde: 2, silueta: "cinta" },
    marco: { colorMarco: "#1c1a26", borde: "#d9ab4a", acabado: "doble", radio: 6, grosor: 16, adorno: "vitral", adornoColor: "#1c1a26" },
    texto: { fuente: "cinzel", color: "#fff6dc", contorno: "#12162e", filo: 0.14 },
    acento: "#f6cf4a", vidas: { icono: "rombo", lleno: "#ff5a6e", vacio: "#2b2f52" }
  },

  // ---------- Del mundo Pokémon ----------
  pokedex: {
    nombre: "Pokédex", grupo: "mundo",
    tela: { relleno: "degradado", fondo: "#e8343c", fondo2: "#a3121c", textura: "grano", texturaOpacidad: 0.14, acabado: "liso" },
    panel: { fondo: "#c4202a", acabado: "relieve", radio: 18 },
    pieza: { fondo: "#20262b", acabado: "relieve", radio: 10, color: "#9dffb0", contorno: "", filo: 0 },
    celda: { relleno: "degradado", fondo: "#c8f4d0", fondo2: "#6fcf97", textura: "escaneo", texturaColor: "#2b7a4b", texturaOpacidad: 0.22, borde: "#20262b", grosorBorde: 7, radio: 10, encuadre: "cubrir", placa: "banda", placaColor: "#20262b", color: "#9dffb0", contorno: "", filo: 0 },
    rotulo: { fondo: "#20262b", radio: 8, borde: "#f4f1ec", grosorBorde: 3, color: "#ffffff", contorno: "", filo: 0 },
    marco: { colorMarco: "#e9e6e0", acabado: "relieve", silueta: "chaflan", radio: 12, grosor: 22, adorno: "lente", adornoColor: "#e8343c" },
    texto: { fuente: "pixel", color: "#ffffff", contorno: "#5c0a10", filo: 0.12, escala: 1.1 },
    acento: "#5cc8ff", vidas: { icono: "corazonPixel", lleno: "#ff5a5f", vacio: "#3c464d" }
  },
  dragon: {
    nombre: "Dragón", grupo: "mundo",
    tela: { relleno: "radial", fondo: "#1f6f6a", fondo2: "#071e22", textura: "escamas", texturaColor: "#4fd1b8", texturaOpacidad: 0.3 },
    panel: { relleno: "degradado", fondo: "#12403f", fondo2: "#0a2628", acabado: "metal", borde: "#b0873e", silueta: "octogono" },
    pieza: { fondo: "#0a2628", acabado: "metal", borde: "#b0873e", radio: 6 },
    celda: { relleno: "degradado", fondo: "#e2683c", fondo2: "#5c1420", textura: "escamas", texturaColor: "#ffb36b", texturaOpacidad: 0.3, texturaEscala: 0.7, acabado: "metal", borde: "#b0873e", silueta: "hexagonoPlano", encuadre: "cubrir", placa: "sombra" },
    rotulo: { relleno: "degradado", fondo: "#c23a2e", fondo2: "#6d1420", acabado: "metal", borde: "#b0873e", silueta: "hexagonoPlano" },
    marco: { colorMarco: "#a37a34", acabado: "metal", radio: 8, grosor: 16, adorno: "garras", adornoColor: "#7ff5dc", adornoPantalla: "" },
    texto: { fuente: "cinzel", color: "#f4ffe9", contorno: "#071e22", filo: 0.14 },
    acento: "#6ff0d3", vidas: { icono: "llama", lleno: "#ff7a3d", vacio: "#12403f" }
  },
  teracristal: {
    nombre: "Teracristal", grupo: "mundo",
    tela: { relleno: "degradado", angulo: 35, fondo: "#5b3fd6", fondo2: "#19c6d8", textura: "facetas", texturaColor: "#ffffff", texturaOpacidad: 0.3 },
    panel: { relleno: "degradado", angulo: 35, fondo: "#2c1f7a", fondo2: "#17618f", fondoOpacidad: 0.86, acabado: "cristal", silueta: "chaflan" },
    pieza: { fondo: "#231866", fondoOpacidad: 0.9, acabado: "cristal", silueta: "chaflan" },
    celda: { relleno: "tipo", fondo: "#8f7bff", textura: "facetas", texturaColor: "#ffffff", texturaOpacidad: 0.5, texturaEscala: 0.5, acabado: "cristal", silueta: "hexagono", encuadre: "asoma", placa: "sombra" },
    rotulo: { relleno: "degradado", angulo: 0, fondo: "#ff6fd0", fondo2: "#7b5cff", acabado: "cristal", silueta: "chaflan" },
    marco: { colorMarco: "#a9f1ff", acabado: "cristal", silueta: "chaflan", radio: 0, grosor: 16, textura: "facetas", texturaColor: "#ff9be8", texturaOpacidad: 0.8, texturaEscala: 0.6, adorno: "cristales" },
    texto: { fuente: "russo", color: "#ffffff", contorno: "#231866", filo: 0.14 },
    acento: "#8ff6ff", vidas: { icono: "rombo", lleno: "#8ff6ff", vacio: "#3b2c96" }
  },
  holo: {
    nombre: "Carta brillante", grupo: "mundo",
    tela: { relleno: "degradado", angulo: 45, fondo: "#f7d64a", fondo2: "#e59a1f", textura: "sol", texturaColor: "#fff6bf", texturaOpacidad: 0.5 },
    panel: { relleno: "degradado", angulo: 30, fondo: "#fff8dc", fondo2: "#f0dfa0", acabado: "doble", borde: "#a8780f", grosorBorde: 2, radio: 14, color: "#4a3206", contorno: "", filo: 0 },
    pieza: { fondo: "#4a3206", acabado: "doble", borde: "#f7d64a", grosorBorde: 2, radio: 12, contorno: "", filo: 0 },
    celda: { relleno: "tipo", fondo: "#77c3ff", textura: "estrellas", texturaColor: "#ffffff", texturaOpacidad: 0.75, texturaEscala: 0.6, acabado: "metal", borde: "#d9a42a", radio: 12, encuadre: "cubrir", placa: "banda", placaColor: "#fff3c4", color: "#4a3206", contorno: "", filo: 0 },
    rotulo: { relleno: "degradado", angulo: 0, fondo: "#ff8a5c", fondo2: "#d0418f", acabado: "doble", borde: "#fff3c4", grosorBorde: 2, silueta: "pildora", contorno: "", filo: 0 },
    marco: { colorMarco: "#d9a42a", acabado: "metal", radio: 16, grosor: 18, adorno: "destellos" },
    texto: { fuente: "anton", color: "#ffffff", contorno: "#5c3c05", filo: 0.14 },
    acento: "#ffd84d", vidas: { icono: "estrella", lleno: "#ffd84d", vacio: "#6e4e10" }
  },
  ultra: {
    nombre: "Ultraespacio", grupo: "mundo",
    tela: { relleno: "radial", fondo: "#5a2bd0", fondo2: "#060318", textura: "velocidad", texturaColor: "#8fe9ff", texturaOpacidad: 0.4 },
    panel: { fondo: "#0c0628", fondoOpacidad: 0.84, borde: "#7a5cff", grosorBorde: 3, silueta: "tecnica" },
    pieza: { fondo: "#0c0628", borde: "#8fe9ff", grosorBorde: 2, silueta: "tecnica" },
    celda: { relleno: "radial", fondo: "#c06bff", fondo2: "#1a0b4a", textura: "estrellas", texturaColor: "#ffffff", texturaOpacidad: 0.6, texturaEscala: 0.6, acabado: "neon", borde: "#8fe9ff", silueta: "hexagono", encuadre: "asoma", placa: "sombra" },
    rotulo: { relleno: "degradado", angulo: 0, fondo: "#8a4dff", fondo2: "#2bc4ff", silueta: "tecnica" },
    marco: { colorMarco: "#9a6bff", acabado: "neon", silueta: "tecnica", radio: 0, grosor: 14, adorno: "umbral", adornoColor: "#8fe9ff", adornoColor2: "#ff7ae0" },
    texto: { fuente: "orbitron", color: "#f2eaff", contorno: "#060318", filo: 0.14 },
    acento: "#8fe9ff", vidas: { icono: "destello", lleno: "#ffd0ff", vacio: "#2d1a6e" }
  },
  acero: {
    nombre: "Acero", grupo: "mundo",
    tela: { relleno: "degradado", fondo: "#8d97a5", fondo2: "#414954", textura: "cepillado", texturaColor: "#ffffff", texturaOpacidad: 0.22 },
    panel: { fondo: "#5c6673", acabado: "metal", borde: "#c3ccd8", silueta: "chaflan" },
    pieza: { fondo: "#2b323b", acabado: "metal", borde: "#9aa5b4", radio: 6 },
    celda: { relleno: "degradado", fondo: "#c9d3df", fondo2: "#6b7786", acabado: "metal", borde: "#c3ccd8", silueta: "octogono", encuadre: "cubrir", placa: "sombra" },
    rotulo: { fondo: "#e07b28", acabado: "metal", borde: "#c3ccd8", silueta: "chaflan" },
    marco: { colorMarco: "#9aa5b4", acabado: "metal", radio: 8, grosor: 20, adorno: "remaches", adornoColor: "#d7dee8" },
    texto: { fuente: "russo", color: "#ffffff", contorno: "#20262e", filo: 0.14 },
    acento: "#ffa24d", vidas: { icono: "corazon", lleno: "#ff8a3d", vacio: "#4a5562" }
  },
  pc: {
    nombre: "PC de las cajas", grupo: "mundo",
    tela: { fondo: "#1f8a8c", textura: "escritorio", texturaColor: "#f2c14e", texturaOpacidad: 0.7 },
    panel: { fondo: "#c9ccd6", acabado: "relieve", radio: 0, color: "#1b2036", contorno: "", filo: 0, acento: "#22409c" },
    pieza: { fondo: "#e6e8ee", acabado: "relieve", radio: 0, color: "#1b2036", contorno: "", filo: 0, acento: "#22409c" },
    celda: { fondo: "#ffffff", textura: "cuadros", texturaColor: "#9fb4e6", texturaEscala: 0.5, texturaOpacidad: 0.6, borde: "#262a38", grosorBorde: 4, radio: 0, encuadre: "entero", imagen: "sprite", placa: "banda", placaColor: "#2f5fd0", contorno: "", filo: 0 },
    rotulo: { relleno: "degradado", angulo: 0, fondo: "#22409c", fondo2: "#6f9df0", acabado: "relieve", radio: 0, contorno: "", filo: 0 },
    marco: { colorMarco: "#c9ccd6", acabado: "relieve", radio: 0, grosor: 16, adorno: "ventana", adornoColor: "#2f5fd0" },
    texto: { fuente: "pixel", color: "#ffffff", contorno: "#0f4a4c", filo: 0.14, escala: 1.1 },
    acento: "#ffe27a", vidas: { icono: "corazonPixel", lleno: "#e5383b", vacio: "#8a90a0" }
  },

  // ---------- Sobrios ----------
  limpio: {
    nombre: "Limpio oscuro", grupo: "sobrios",
    tela: { relleno: "degradado", fondo: "#1d2026", fondo2: "#121419" },
    panel: { fondo: "#272b33", radio: 14 },
    pieza: { fondo: "#272b33", radio: 12 },
    celda: { relleno: "degradado", fondo: "#39404c", fondo2: "#272b33", radio: 12, encuadre: "cubrir", placa: "sombra" },
    rotulo: { fondo: "#f2f4f8", radio: 10, color: "#121419" },
    marco: { colorMarco: "#39404c", radio: 14, grosor: 4, adorno: "" },
    texto: { fuente: "nunito", color: "#f2f4f8", contorno: "", filo: 0 },
    acento: "#7fb2ff", vidas: { icono: "corazon", lleno: "#ff5d6c", vacio: "#3d4450" }
  },
  claro: {
    nombre: "Limpio claro", grupo: "sobrios",
    tela: { relleno: "degradado", fondo: "#fafbfd", fondo2: "#e2e7ef" },
    panel: { fondo: "#ffffff", radio: 14, borde: "#d2d9e4", grosorBorde: 2 },
    pieza: { fondo: "#ffffff", radio: 12, borde: "#d2d9e4", grosorBorde: 2 },
    celda: { relleno: "degradado", fondo: "#ffffff", fondo2: "#dbe3ee", radio: 12, borde: "#d2d9e4", grosorBorde: 2, encuadre: "cubrir", placa: "banda", placaColor: "#ffffff" },
    rotulo: { fondo: "#26303f", radio: 10, color: "#ffffff" },
    marco: { colorMarco: "#26303f", radio: 14, grosor: 4, adorno: "" },
    texto: { fuente: "nunito", color: "#26303f", contorno: "", filo: 0 },
    acento: "#3f7bd9", vidas: { icono: "corazon", lleno: "#ee4b5e", vacio: "#d9e0ea" }
  },
  contraste: {
    nombre: "Blanco y negro", grupo: "sobrios",
    tela: { fondo: "#0f0f10", textura: "semitono", texturaColor: "#ffffff", texturaOpacidad: 0.1, texturaEscala: 1.6 },
    panel: { fondo: "#0f0f10", borde: "#ffffff", grosorBorde: 4, radio: 0 },
    pieza: { fondo: "#ffffff", radio: 0, color: "#0f0f10" },
    celda: { fondo: "#ffffff", radio: 0, borde: "#ffffff", grosorBorde: 5, encuadre: "cubrir", placa: "banda", placaColor: "#ffffff", color: "#0f0f10" },
    rotulo: { fondo: "#ffffff", radio: 0, color: "#0f0f10" },
    marco: { colorMarco: "#ffffff", radio: 0, grosor: 5, adorno: "" },
    texto: { fuente: "anton", color: "#ffffff", contorno: "", filo: 0 },
    acento: "#8f8f94", vidas: { icono: "corazon", lleno: "#0f0f10", vacio: "#cfcfd3" }
  },
  transparente: {
    nombre: "Sin fondo", grupo: "sobrios",
    tela: { relleno: "ninguno", fondo: "#1d2026" },
    panel: { fondo: "#0f1115", fondoOpacidad: 0.62, radio: 16 },
    pieza: { fondo: "#0f1115", fondoOpacidad: 0.7, radio: 14 },
    celda: { fondo: "#0f1115", fondoOpacidad: 0.55, radio: 14, encuadre: "asoma", placa: "" },
    rotulo: { fondo: "#0f1115", fondoOpacidad: 0.8, radio: 12 },
    marco: { colorMarco: "#0f1115", radio: 14, grosor: 5, adorno: "" },
    texto: { fuente: "baloo", color: "#ffffff", contorno: "#0f1115", filo: 0.18 },
    acento: "#ffd166", vidas: { icono: "corazon", lleno: "#ff5d6c", vacio: "#2a2e36" }
  }
};

export const existeTema = (id) => Object.prototype.hasOwnProperty.call(TEMAS, id);

// ---------- Ponerlo ----------

const FORMA_DE_CAJA = new Set(["silueta", "radio"]);
const DE_CELDA = new Set(["encuadre", "placa", "placaColor", "imgTrazo", "imgTrazoColor", "imagen"]);
const DE_TEXTO = new Set(["color", "contorno", "filo", "acento"]);

// Lo de una caja del tema que va a la capa: colores y acabado y, si se pide, la forma
function ropa(caja, formas) {
  const salida = { ...CAJA_LIMPIA, bordado: caja.acabado === "bordado", degradado: false };
  for (const [clave, valor] of Object.entries(caja)) {
    if (DE_TEXTO.has(clave) || DE_CELDA.has(clave) || (FORMA_DE_CAJA.has(clave) && !formas)) continue;
    salida[clave] = valor;
  }
  if (formas) {
    salida.silueta = caja.silueta || "tarjeta";
    salida.radio = caja.radio ?? 16;
  }
  return salida;
}

// La letra: la del tema, con los colores de la caja donde va escrita
function letra(capa, tema, caja, esTitulo = false) {
  const base = { ...tema.texto, ...(esTitulo ? tema.titulo : null) };
  const color = (caja && caja.color) || base.color;
  const contorno = caja && "contorno" in caja ? caja.contorno : base.contorno;
  const filo = caja && "filo" in caja ? caja.filo : base.filo;
  // Las letras muy anchas o muy finas van a otro tamaño: se guarda el pedido para volver a él
  const pedido = capa.tamanoTema ? capa.tamano / capa.tamanoTema : capa.tamano;
  const escala = base.escala || 1;
  const salida = { ...("letraTipo" in capa ? { letraTipo: "" } : null), ...("contornoTipo" in capa ? { contornoTipo: false } : null), fuente: base.fuente, color, color2: "", contorno: contorno || "#000000", grosorContorno: contorno && filo ? Math.max(1, Math.round(pedido * escala * filo * 10) / 10) : 0 };
  if (capa.tamano) Object.assign(salida, { tamano: Math.round(pedido * escala * 10) / 10, tamanoTema: escala === 1 ? 0 : escala });
  return salida;
}

// En las celdas, el color de la letra depende de dónde vaya: sobre su placa, sobre la caja o fuera
const CON_PLACA = new Set(["banda", "pildora", "etiqueta", "brocha"]);
function letraDeCelda(capa, tema, celda, placa) {
  const donde = capa.textoEn || "dentro";
  if (donde === "debajo") return letra(capa, tema, null);
  if (!CON_PLACA.has(celda.placa) || (donde === "encima" && CON_PLACA.has(placa))) return letra(capa, tema, celda);
  const clara = celda.relleno !== "tipo" && celda.fondo && esClaro(celda.fondo);
  return letra(capa, tema, clara ? { ...celda, color: "#201c1b", contorno: "", filo: 0 } : { ...celda, color: "#ffffff", contorno: "#201c1b", filo: 0.17 });
}

// Con una caja que se ve: no la han quitado (sin relleno, transparente o con la opacidad a cero)
const conCajaPuesta = (capa) => (capa.fondoOpacidad ?? 1) > 0 && capa.relleno !== "ninguno" && (!esNada(capa.fondo) || seVeElRelleno(capa));

// (lo que lleve cada Pokémon distinto de los demás se queda como está: se ha puesto a mano)
export function vestir(capa, id, { formas = true } = {}) {
  const tema = existeTema(id) ? TEMAS[id] : TEMAS.basico;
  const pieza = tema.pieza || tema.panel;
  const celda = { ...(tema.celda || pieza) };
  const nueva = { ...capa };
  const { tipo } = capa;
  if (capa.sinTema) return nueva;
  nueva.tema = existeTema(id) ? id : "basico";
  if (capa.trozo) formas = false; // (con otra forma, un cacho ya no encajaría con los demás)

  // Un corazón suelto, como los de «Vidas»; los demás dibujitos, del color de los títulos
  if (tipo === "icono") {
    const lleno = capa.rol === "dibujo" ? tema.acento : tema.vidas.lleno;
    return Object.assign(nueva, {
      colorLleno: lleno, colorVacio: capa.colorVacio ? tema.vidas.vacio : "", contorno: capa.contorno ? oscuro(lleno, 0.55) : "", ...(formas && capa.rol === "vidas" ? { icono: tema.vidas.icono } : null)
    });
  }

  if (tipo === "fondo") return Object.assign(nueva, ropa(tema.tela, false), { estampado: "" });
  if (tipo === "pantalla" || tipo === "camara") {
    const { silueta, radio, grosor, ...resto } = tema.marco;
    Object.assign(nueva, { textura: "", texturaColor: "", texturaOpacidad: 1, texturaEscala: 1, borde: "", grosorBorde: 0, acabado: "liso", adornoColor: "", adornoColor2: "" }, resto);
    nueva.bordado = nueva.acabado === "bordado";
    delete nueva.adornoPantalla;
    const adorno = capa.rol === "segunda" ? "" : tipo === "pantalla" && "adornoPantalla" in tema.marco ? tema.marco.adornoPantalla : tema.marco.adorno;
    nueva.adorno = adorno || "";
    nueva.adornoTamano = tipo === "pantalla" ? 0.85 : 1;
    if (adorno !== tema.marco.adorno) Object.assign(nueva, { adornoColor: "", adornoColor2: "" });
    if (formas) {
      Object.assign(nueva, { silueta: silueta || "tarjeta", radio: radio ?? 18, grosor: grosor || 14 });
      // Con otro grosor, el hueco se queda como está (ahí va el juego): lo que cambia es el marco
      const mas = nueva.grosor - (capa.grosor || 0);
      if (mas) Object.assign(nueva, { x: capa.x - mas, y: capa.y - mas, an: capa.an + mas * 2, al: capa.al + mas * 2 });
    }
    return nueva;
  }

  // Los trozos de un letrero (./letreros.js): cada uno con su color del tema y su forma, que es la que lo monta
  if (String(capa.rol || "").startsWith("letrero")) {
    const deTexto = tipo === "texto";
    const papel = capa.rol.slice(7).replace("Texto", "");
    const rotulo = !esNada(tema.rotulo.fondo) && tema.rotulo.fondo ? tema.rotulo.fondo : tema.panel.fondo || "#3f3836";
    const plano = { Oscuro: oscuro(rotulo, 0.5), Acento: tema.acento, Claro: "#fff6e0" }[papel];
    if (!deTexto) return Object.assign(nueva, plano ? { ...CAJA_LIMPIA, bordado: false, degradado: false, fondo: plano } : { ...ropa({ ...tema.rotulo, fondo: rotulo }, false), fondoOpacidad: 1 });
    const claro = plano && esClaro(plano);
    return Object.assign(nueva, letra(capa, tema, plano ? { color: claro ? "#201c1b" : "#ffffff", contorno: claro ? "" : oscuro(plano, 0.55), filo: claro ? 0 : 0.14 } : tema.rotulo, capa.tamano >= 40));
  }

  if (tipo === "texto") {
    const conCaja = (capa.rol === "rotulo" && !esNada(capa.fondo)) || (capa.fondo && conCajaPuesta(capa));
    const caja = capa.rol === "rotulo" ? tema.rotulo : pieza;
    if (conCaja) Object.assign(nueva, ropa(caja, formas));
    const sobrePanel = capa.rol === "enPanel" ? tema.panel : null;
    // El número de un corazón, claro u oscuro según su color
    if (capa.rol === "numero") {
      const claro = esClaro(tema.vidas.lleno);
      return Object.assign(nueva, letra(capa, tema, { color: claro ? "#201c1b" : "#ffffff", contorno: claro ? "#ffffff" : oscuro(tema.vidas.lleno, 0.55), filo: 0.16 }));
    }
    return Object.assign(nueva, letra(capa, tema, conCaja ? caja : sobrePanel, capa.rol === "titulo"));
  }

  if (tipo === "forma") {
    if (capa.rol === "dibujo") return Object.assign(nueva, { fondo: tema.acento, relleno: "color", textura: "", acabado: "liso", bordado: false });
    return Object.assign(nueva, ropa(capa.rol === "rotulo" ? tema.rotulo : tema.panel, formas && !capa.suForma)); // (suForma: la ha elegido él)
  }

  if (["equipo", "pokemon", "caidos", "lideres"].includes(tipo)) {
    const suya = ropa(celda, formas);
    Object.assign(nueva, suya, letraDeCelda(capa, tema, celda, formas ? celda.placa : capa.placa), { imgTrazo: celda.imgTrazo || 0, imgTrazoColor: celda.imgTrazoColor || "#ffffff" });
    // Los líderes y los caídos no tienen «su tipo» siempre a mano: con el color de la caja se ven bien
    nueva.placaColor = celda.placaColor || celda.fondo;
    if (formas) {
      Object.assign(nueva, { encuadre: celda.encuadre || "cubrir", placa: celda.placa || "" });
      if (celda.imagen && tipo !== "lideres") nueva.imagen = celda.imagen;
    }
  } else if ("fondo" in capa) {
    const conCaja = conCajaPuesta(capa);
    // Una imagen sin caja se queda con su forma: el tema no le corta las esquinas
    if (!conCaja && tipo === "imagen") return nueva;
    const { fondoOpacidad, relleno, fondo } = capa;
    Object.assign(nueva, ropa(pieza, formas), "color" in capa ? letra(capa, tema, conCaja ? pieza : capa.rol === "enPanel" ? tema.panel : null) : null);
    if (!conCaja) Object.assign(nueva, { fondoOpacidad, relleno: relleno || "color" }, esNada(fondo) ? { fondo } : null);
  } else if ("color" in capa) Object.assign(nueva, letra(capa, tema, null));

  if ("colorTitulo" in capa) {
    nueva.colorTitulo = pieza.acento || tema.acento;
    // El título de los caídos va sobre la tela, no en una caja
    if (tipo === "caidos") Object.assign(nueva, { colorTitulo: tema.texto.color, contornoTitulo: tema.texto.contorno || "" });
  }
  if ("acento" in capa) nueva.acento = tema.acento;
  if ("colorLleno" in capa) Object.assign(nueva, { colorLleno: tema.vidas.lleno, colorVacio: tema.vidas.vacio });
  if ("icono" in capa && tipo === "vidas" && formas) nueva.icono = tema.vidas.icono;
  return nueva;
}

// Otra manera de enseñar lo mismo (./capas.js): si la letra sigue siendo la del tema, se ajusta al sitio nuevo
export function variar(capa, cambios) {
  const nueva = { ...capa, ...cambios };
  if (!existeTema(capa.tema) || capa.sinTema) return nueva;
  const antes = vestir(capa, capa.tema, { formas: false });
  const despues = vestir(nueva, capa.tema, { formas: false });
  for (const clave of ["color", "contorno", "grosorContorno", "placaColor"]) if (!(clave in cambios) && capa[clave] === antes[clave]) nueva[clave] = despues[clave];
  return nueva;
}

export const aplicarTema = (capas, id, opciones) => capas.map((capa) => vestir(capa, id, opciones));

export { ADORNOS };
