// Dibuja en pixel art, bordadas como los fondos de la tarjeta, las escenas de los mensajes de inicio (la ventana de
// js/comun/regalos.js): una por diseño de js/comun/estilos-mensaje.js. Guarda cada capa en img/mensajes/ (<diseño>-<capa>.png);
// dónde va cada una y cómo se mueve está en css/mensajes.css.
//
//   node herramientas/generar-mensajes.mjs
//
// Las capas anchas miden ANCHO (la escena las centra y corta lo que sobre) o dan la vuelta (las que se deslizan). Las que
// cambian de dibujo llevan sus dibujos uno al lado del otro.
//
// Para un diseño nuevo: sus capas aquí abajo, en ESCENAS, y seguir los pasos de js/comun/estilos-mensaje.js.

import { mkdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import {
  azarFijo, bordado, bordarDibujo, brillo, copo, coserEje, destello, disco, lienzo, LUZ_PUNTO, mapa, monte, nubeEsponjosa, pino, rayaEntre, rect, TELAS, umbral
} from "./lienzo-pixel.mjs";
import { png } from "./png.mjs";
import { COLORES_DELIBIRD, COLORES_GENGAR, COLORES_NIDORINO, COLORES_PELIPPER, DELIBIRD, GENGAR, NIDORINO, PELIPPER } from "./sprites-mensajes.mjs";

const CARPETA = fileURLToPath(new URL("../img/mensajes/", import.meta.url));
const ANCHO = 420;
const MEDIO = ANCHO / 2;

// ---------- Herramientas ----------

// Lo que pinte «pintar», pasado a otro lienzo corrido (dx, dy): para los dibujos que van uno al lado del otro
const corrido = (l, dx, dy = 0) => ({ ...l, poner: (x, y, color, a) => l.poner(x + dx, y + dy, color, a) });

// Varios dibujos en fila, cada uno en su casilla de ancho × alto y bordado aparte
function tira(n, ancho, alto, pintar, opciones = {}) {
  const l = lienzo(ancho * n, alto, false, false);
  for (let k = 0; k < n; k++) {
    const t = lienzo(ancho, alto, false, false, true);
    pintar(t, k);
    if (!opciones.sinBordar) bordarDibujo(t.datos, t.costuras, ancho, alto, opciones);
    for (let y = 0; y < alto; y++) l.datos.set(t.datos.subarray(y * ancho * 4, (y + 1) * ancho * 4), (y * ancho * n + k * ancho) * 4);
  }
  return l;
}

// El sprite sin su contorno de fuera (lo hace el bordado, del color de cada pieza)
function sinContorno(filas, oscuros) {
  const hay = (x, y) => ((filas[y] || "")[x] || ".") !== ".";
  return filas.map((fila, y) => [...fila].map((c, x) => (oscuros.includes(c) && (!hay(x - 1, y) || !hay(x + 1, y) || !hay(x, y - 1) || !hay(x, y + 1)) ? "." : c)).join(""));
}

// Una carta: el sobre crema, con su solapa y su lacre; ladeada lo que se diga (en radianes)
function carta(l, cx, cy, angulo, tam = 1) {
  const [w, h] = [8 * tam, 5.4 * tam];
  const [c, s] = [Math.cos(angulo), Math.sin(angulo)];
  const R = Math.ceil(w + 2);
  for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) {
    const u = x * c + y * s;
    const v = -x * s + y * c;
    if (Math.abs(u) > w || Math.abs(v) > h) continue;
    // La solapa: las dos diagonales desde las esquinas de arriba hasta el centro
    const solapa = -h + (1 - Math.abs(u) / w) * h * 1.25;
    const color = Math.hypot(u, v - h * 0.1) < 2 * tam ? "#d8323c" : Math.abs(v - solapa) < 0.62 ? "#c9a46a" : v < solapa ? "#fff8e4" : v > h * 0.55 ? "#ecd9b0" : "#fbeecb";
    l.poner(cx + x, cy + y, color);
  }
}

// Un regalo: la caja, la cinta y el lazo
function regalo(l, cx, base, [w, h], [color, sombra, cinta]) {
  rect(l, cx - w, base - h, w * 2 + 1, h, color);
  rect(l, cx + Math.round(w * 0.45), base - h, w - Math.round(w * 0.45) + 1, h, sombra);
  rect(l, cx - w - 1, base - h - 2, w * 2 + 3, 3, color);
  rect(l, cx - w - 1, base - h, w * 2 + 3, 1, sombra);
  rect(l, cx - 1, base - h - 2, 2, h + 2, cinta);
  for (const lado of [-1, 1]) mapa(l, cx - 1 + (lado > 0 ? 1 : -3), base - h - 5, lado > 0 ? ["aa.", "..a", "aa."] : [".aa", "a..", ".aa"], { a: cinta });
}

// Una casa del pueblo, nevada y con las ventanas encendidas. ventanas: [x, y] desde su esquina de arriba
function casa(l, x, base, ancho, alto, tejado, [pared, sombra], ventanas, { chimenea = false } = {}) {
  rect(l, x, base - alto, ancho, alto, pared);
  rect(l, x + Math.round(ancho * 0.72), base - alto, ancho - Math.round(ancho * 0.72), alto, sombra);
  if (chimenea) {
    rect(l, x + ancho - 7, base - alto - tejado - 1, 4, tejado, sombra);
    rect(l, x + ancho - 8, base - alto - tejado - 2, 6, 2, "#ffffff");
  }
  for (let k = 0; k <= tejado; k++) {
    const w = (ancho / 2 + 2) * (k / tejado);
    for (let dx = -Math.round(w); dx <= Math.round(w); dx++) l.poner(x + ancho / 2 + dx, base - alto - tejado + k, k > tejado - 2 ? "#cfe2f6" : dx < -w * 0.2 ? "#ffffff" : "#eaf3fd");
  }
  for (const [vx, vy, vw = 3, vh = 4] of ventanas) {
    rect(l, x + vx, base - alto + vy, vw, vh, "#ffd765");
    rect(l, x + vx, base - alto + vy, vw, 1, "#fff2b0");
  }
}

// ---------- Las escenas ----------

const NIEVE = ["#ffffff", "#e2effb", "#bcd8f2"];

const ESCENAS = {
  // El normal: Pelipper, el cartero de Mundo misterioso, vuela sobre el mar repartiendo cartas
  normal: {
    tela: "sarga",
    capas: {
      // Las nubes del fondo y las de delante: dan la vuelta
      "nubes-lejos": () => {
        const l = lienzo(420, 84);
        for (const [x, y, r] of [[38, 30, 15], [128, 16, 10], [206, 44, 13], [292, 22, 16], [376, 52, 11]]) nubeEsponjosa(l, x, y, r, ["#ffffff", "#eef7ff", "#cbe2f6"]);
        bordarDibujo(l.datos, l.costuras, l.ancho, l.alto, { envolverX: true, sinCostura: true, contornoClaro: "#9cc4ea" });
        return l;
      },
      "nubes-cerca": () => {
        const l = lienzo(560, 46);
        for (const [x, y, r] of [[60, 42, 26], [104, 44, 18], [262, 43, 30], [318, 44, 20], [452, 42, 24]]) nubeEsponjosa(l, x, y, r, ["#ffffff", "#f5faff", "#d6e8f8"]);
        bordarDibujo(l.datos, l.costuras, l.ancho, l.alto, { envolverX: true, sinCostura: true, contornoClaro: "#8dbbe6", cortes: { abajo: true } });
        return l;
      },
      // El mar, con sus crestas cosidas y los brillos del sol
      mar: () => {
        const l = lienzo(420, 30);
        const azar = azarFijo("normal-mar");
        for (let y = 0; y < 30; y++) for (let x = 0; x < 420; x++) {
          const t = y / 30;
          l.poner(x, y, y === 0 ? "#bff0f4" : umbral(x, y) < t * 1.5 - 0.2 ? "#1f86c8" : "#37a5dc");
        }
        for (let i = 0; i < 62; i++) {
          const [x, y] = [Math.floor(azar() * 420), 3 + Math.floor(azar() * 26)];
          const largo = 3 + Math.floor((y / 30) * 7);
          for (let k = 0; k < largo; k++) l.poner(x + k, y + (k === 0 || k === largo - 1 ? 1 : 0), i % 3 ? "#8fdcf2" : "#ffffff");
        }
        return l;
      },
      // Las islas: la de la casa del tejado rojo, la del faro y dos peñascos
      islas: () => {
        const l = lienzo(560, 52);
        const isla = (cx, media, alto) => {
          for (let dx = -media; dx <= media; dx++) {
            const u = dx / media;
            const h = Math.round(alto * (1 - u * u) ** 0.7);
            for (let k = 0; k < h; k++) l.poner(cx + dx, 51 - k, k < 3 ? "#f6dfa4" : k >= h - 2 && u < 0.3 ? "#b4e07c" : u > 0.5 ? "#5fa94e" : "#7cc35c");
          }
        };
        const palmera = (x, y, alto, lado) => {
          for (let k = 0; k < alto; k++) rect(l, x + Math.round(((lado * k * k) / alto) * 0.35), y - k, 2, 1, k % 3 ? "#a8763e" : "#7c5226");
          const [cx, cy] = [x + Math.round(lado * alto * 0.35), y - alto];
          for (const [a, largo] of [[-2.9, 8], [-2.2, 7], [-1.5, 6], [-0.9, 7], [-0.2, 8], [0.5, 6], [2.6, 6]]) {
            for (let k = 0; k <= largo; k++) { const caida = (k * k) / 14; rect(l, cx + Math.round(Math.cos(a) * k), cy + Math.round(Math.sin(a) * k + caida), 2, 2, k % 2 ? "#2f8a3c" : "#55b548"); }
          }
        };
        isla(84, 46, 15);
        palmera(58, 38, 19, -1);
        palmera(112, 39, 15, 1);
        // La casa
        rect(l, 76, 24, 18, 14, "#fff3d8");
        rect(l, 89, 24, 5, 14, "#e6cfa2");
        for (let k = 0; k < 9; k++) rect(l, 85 - 4 - k, 15 + k, 9 + k * 2, 1, k % 3 === 2 ? "#b93a34" : "#e0554a");
        rect(l, 82, 30, 5, 8, "#8a5a34");
        rect(l, 77, 28, 3, 4, "#7ad0f0");
        // El faro
        isla(338, 32, 11);
        for (let k = 0; k < 27; k++) { const m = 4 + Math.round(((27 - k) / 27) * -1.4 + 1.2); rect(l, 338 - m, 14 + k, m * 2 + 1, 1, Math.floor(k / 6) % 2 ? "#e0554a" : "#fff8ea"); rect(l, 338 + m - 1, 14 + k, 2, 1, Math.floor(k / 6) % 2 ? "#b93a34" : "#dccfb4"); }
        rect(l, 332, 12, 13, 2, "#3a5a80");
        rect(l, 335, 6, 7, 6, "#ffe27a");
        for (let k = 0; k < 4; k++) rect(l, 338 - 1 - k, 2 + k, 3 + k * 2, 1, "#e0554a");
        isla(210, 12, 6);
        isla(470, 18, 9);
        palmera(470, 43, 13, 1);
        bordarDibujo(l.datos, l.costuras, l.ancho, l.alto, { envolverX: true, cortes: { abajo: true }, sinCostura: true });
        return l;
      },
      // Pelipper: las alas arriba, a media altura, bajando y abajo; con una carta cogida en el pico (por delante del ala
      // de detrás y por detrás del pico)
      pelipper: () => tira(4, 104, 72, (t, k) => {
        const filas = sinContorno(PELIPPER[k], "wkeg");
        const cabeza = [0, 0, -2, -2][k]; // (lo que sube la cabeza en cada uno: la carta va con ella)
        bordado(t, (b) => {
          const pintar = (cuales) => filas.forEach((fila, y) => [...fila].forEach((c, x) => { if (c !== "." && cuales(c, x)) b.poner(4 + x, 5 + y, COLORES_PELIPPER[c]); }));
          pintar(() => true);
          carta(b, 4 + 13, 5 + 19 + cabeza, -0.42, 1.15);
          pintar((c, x) => x >= 15 && x < 50 && "ghijlm".includes(c));
        });
      }, { sinBordar: true }),
      // Las cartas que se le vuelan: cuatro posturas
      carta: () => tira(4, 24, 24, (t, k) => carta(t, 11.5, 11.5, [-0.5, -0.1, 0.35, 0.05][k], 1), { sinCostura: true })
    }
  },

  // El locke de la semana: el combate con el que empezaba el primer juego, Gengar contra Nidorino, en un claro al atardecer;
  // al fondo, las montañas y la Liga, que es adonde hay que llegar
  semana: {
    tela: "sarga",
    capas: {
      sol: () => {
        const l = lienzo(150, 96, false, false);
        brillo(l, 75, 74, 73, "#ffd98a", 0.85, 0.5);
        disco(l, 75, 74, 31, "#ffe7a0");
        disco(l, 75, 74, 27, "#fff3c8");
        return l;
      },
      "nubes-lejos": () => {
        const l = lienzo(420, 60);
        for (const [x, y, r] of [[40, 30, 17], [150, 17, 11], [236, 40, 14], [330, 22, 18]]) nubeEsponjosa(l, x, y, r, ["#fff0d8", "#ffcfa8", "#f09a8a"]);
        bordarDibujo(l.datos, l.costuras, l.ancho, l.alto, { envolverX: true, sinCostura: true, contornoClaro: "#d9716c" });
        return l;
      },
      // Dos filas de montañas y, en lo alto de la de delante, la Liga con sus banderas
      montes: () => {
        const l = lienzo(ANCHO, 92);
        const azar = azarFijo("semana-montes");
        monte(l, azar, { base: 50, alto: 34, ondas: [[3, 0.2], [7, 0.16], [13, 0.08]], color: "#a8588c", claro: "#d98aa4" });
        monte(l, azar, { base: 66, alto: 22, ondas: [[2, 0.22], [5, 0.15], [11, 0.1]], color: "#74417c", claro: "#a8628f" });
        // La loma de la Liga y el camino que sube
        for (let dx = -44; dx <= 44; dx++) {
          const h = Math.round(38 * (1 - (dx / 45) ** 2) ** 0.8);
          for (let k = 0; k < h; k++) l.poner(MEDIO + dx, 91 - k, k >= h - 2 ? "#a8628f" : dx > 14 ? "#5c3268" : "#693a74");
        }
        const [pared, sombra, tejado, luz] = ["#f6dcc0", "#cfa29a", "#c8404a", "#ffe27a"];
        const suelo = 55;
        rect(l, MEDIO - 20, suelo - 13, 41, 14, pared);
        rect(l, MEDIO + 10, suelo - 13, 11, 14, sombra);
        rect(l, MEDIO - 9, suelo - 20, 19, 21, pared);
        rect(l, MEDIO + 5, suelo - 20, 5, 21, sombra);
        for (let k = 0; k < 9; k++) rect(l, MEDIO - 1 - Math.round(k * 1.4), suelo - 29 + k, 3 + Math.round(k * 1.4) * 2, 1, k > 6 ? "#8f2836" : tejado);
        for (const x of [-20, 14]) {
          rect(l, MEDIO + x, suelo - 20, 7, 21, x < 0 ? pared : sombra);
          for (let k = 0; k < 6; k++) rect(l, MEDIO + x + 3 - Math.round(k * 0.8), suelo - 26 + k, 1 + Math.round(k * 0.8) * 2, 1, tejado);
          rect(l, MEDIO + x + 2, suelo - 14, 3, 5, luz);
        }
        rect(l, MEDIO - 3, suelo - 8, 7, 9, "#5a2a40");
        rect(l, MEDIO - 2, suelo - 7, 5, 8, luz);
        disco(l, MEDIO, suelo - 15, 2, "#c8404a");
        for (let y = suelo + 1; y < 92; y++) {
          const x = MEDIO + Math.round(Math.sin((y - suelo) / 5) * 5);
          rect(l, x - 2 - ((y - suelo) >> 4), y, 4 + ((y - suelo) >> 3), 1, "#e0a58c");
        }
        for (let x = 4; x < ANCHO; x += 11) if (Math.abs(x - MEDIO) > 48) pino(l, x, 84 + (x % 6), 14 + ((x * 7) % 12), ["#3c2f5c", "#4f3f72", "#ffffff"], 1, false, true);
        bordarDibujo(l.datos, l.costuras, l.ancho, l.alto, { sinCostura: true, cortes: { abajo: true, izquierda: true, derecha: true } });
        return l;
      },
      // El claro: la hierba y el ruedo de tierra, con la línea y el círculo de una Poké Ball
      campo: () => {
        const l = lienzo(ANCHO, 48);
        const azar = azarFijo("semana-campo");
        for (let x = 0; x < ANCHO; x++) {
          const cima = 3 + Math.round(Math.sin(x / 17) * 1.4 + Math.sin(x / 6) * 0.8);
          for (let y = cima; y < 48; y++) l.poner(x, y, y < cima + 2 ? "#c6d862" : umbral(x, y) < (y - 6) / 52 ? "#4f8f46" : "#6fae4c");
        }
        const [rx, ry, cy] = [150, 17, 27];
        for (let y = -ry - 1; y <= ry + 1; y++) for (let x = -rx - 2; x <= rx + 2; x++) {
          const d = Math.hypot(x / rx, y / ry);
          if (d > 1) { if (d < 1.03 || (Math.hypot(x / rx, (y - 1) / ry) <= 1)) l.poner(MEDIO + x, cy + y, "#a8693e"); continue; }
          const c = Math.hypot(x / 34, y / 6);
          const raya = d > 0.93 && d < 0.965 || (c > 0.86 && c <= 1.06) || (Math.abs(y) < 1 && c > 1 && d < 0.95);
          l.poner(MEDIO + x, cy + y, raya ? "#fff4dc" : umbral(x + 400, y + 40) < 0.16 + (y / ry) * 0.14 ? "#cf9058" : "#e2ac6e");
        }
        for (let i = 0; i < 46; i++) {
          const x = Math.floor(azar() * ANCHO);
          const y = 9 + Math.floor(azar() * 36);
          if (Math.hypot((x - MEDIO) / (rx + 6), (y - cy) / (ry + 3)) < 1) continue;
          for (const [dx, dy] of [[-1, 0], [0, -1], [0, 0], [1, 0], [2, -1]]) l.poner(x + dx, y + dy, i % 2 ? "#a4cf58" : "#3d7a3c");
        }
        return l;
      },
      sombra: () => {
        const l = lienzo(58, 10, false, false);
        for (let y = 0; y < 10; y++) for (let x = 0; x < 58; x++) if (Math.hypot((x - 28.5) / 28, (y - 4.5) / 4.5) < 1) l.poner(x, y, "#3a1c2c", 0.42);
        return l;
      },
      // Cada uno: dos de espera, el de coger impulso y el de atacar
      gengar: () => tira(4, 86, 74, (t, k) => bordado(t, (b) => mapa(b, 6, 6, sinContorno(GENGAR[k], "a"), COLORES_GENGAR)), { sinBordar: true }),
      nidorino: () => tira(4, 64, 68, (t, k) => bordado(t, (b) => mapa(b, 6, 6, sinContorno(NIDORINO[k], "a"), COLORES_NIDORINO)), { sinBordar: true }),
      // El choque: el fogonazo, la estrella y las chispas que salen
      choque: () => tira(5, 92, 80, (t, k) => {
        const azar = azarFijo("semana-choque");
        const [cx, cy] = [46, 40];
        if (k < 4) brillo(t, cx, cy, [20, 38, 32, 20][k], "#fff0a0", [1.2, 1, 0.7, 0.4][k], 0.6);
        const R = [13, 31, 25, 0, 0][k];
        for (let y = -40; y < 40 && R; y++) for (let x = -46; x < 46; x++) {
          const a = Math.atan2(y, x);
          const punta = Math.abs(Math.cos(a * 5 + 0.5)) ** 2.4;
          const borde = R * (0.4 + 0.6 * punta * (0.8 + 0.2 * Math.cos(a * 2)));
          const r = Math.hypot(x, y);
          if (r <= borde && !(k === 2 && r < borde * 0.42)) t.poner(cx + x, cy + y, r < borde * 0.5 ? "#ffffff" : r < borde * 0.78 ? "#ffe45c" : "#ff8a2e");
        }
        for (let i = 0; i < 16; i++) {
          const a = (i / 16) * Math.PI * 2 + azar() * 0.3;
          const r = [0, 24, 34, 40, 43][k] * (0.65 + azar() * 0.35);
          if (k) destello(t, Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r * 0.85 + [0, 0, 0, 2, 5][k]), [["#ffd24a", "#ffffff"], ["#ff7a4a", "#fff0c0"], ["#c48aff", "#ffffff"]][i % 3], k < 4 && i % 3 === 0, k === 4 ? 0.7 : 1);
        }
      }, { sinBordar: true }),
      // La hierba alta de delante, la de los encuentros: da la vuelta
      hierba: () => {
        const l = lienzo(ANCHO, 24);
        const azar = azarFijo("semana-hierba");
        for (const [n, alto, pie, oscuro, claro] of [[70, 15, 21, "#2f6b3a", "#46904a"], [64, 11, 24, "#3f8a44", "#7cc454"]]) {
          for (let i = 0; i < n; i++) {
            const x = Math.round((i / n) * ANCHO + azar() * 3);
            for (const [lado, largo] of [[-1, 0.72], [1, 0.8], [0, 1]]) {
              const h = alto * largo * (0.8 + azar() * 0.35);
              for (let k = 0; k < h; k++) {
                const ancho = k < h * 0.6 ? 2 : 1;
                rect(l, x + Math.round(lado * (k / h) ** 1.6 * 5), pie - k, ancho, 1, lado < 0 || k > h * 0.75 ? claro : oscuro);
              }
            }
          }
        }
        rect(l, 0, 20, ANCHO, 4, "#3f8a44");
        bordarDibujo(l.datos, l.costuras, l.ancho, l.alto, { envolverX: true, sinCostura: true, cortes: { abajo: true } });
        return l;
      },
      // Lo que adorna la ventana por fuera: la Poké Ball del borde
      bola: () => {
        const l = lienzo(40, 40, false, false, true);
        for (let y = -16; y <= 16; y++) for (let x = -16; x <= 16; x++) {
          const r = Math.hypot(x, y);
          if (r > 16.3) continue;
          const c = Math.hypot(x, y);
          l.poner(20 + x, 20 + y, c < 3.2 ? "#ffffff" : c < 5.6 ? "#3a2430" : Math.abs(y) < 2 ? "#3a2430" : y < 0 ? (Math.hypot(x + 6, y + 8) < 3.4 ? "#ffb0a8" : x - y * 0.4 > 12 ? "#a81f30" : "#e0384a") : x + y * 0.6 > 13 ? "#c9b8b0" : "#fbf3e8");
        }
        bordarDibujo(l.datos, l.costuras, l.ancho, l.alto, { sinCostura: true });
        return l;
      }
    }
  },

  // Navidad: Delibird, en un tejado nevado, echa los regalos por la chimenea; detrás, el pueblo de noche y los fuegos artificiales
  navidad: {
    tela: "media",
    capas: {
      estrellas: () => {
        const l = lienzo(ANCHO, 96);
        const azar = azarFijo("navidad-estrellas");
        for (let i = 0; i < 46; i++) {
          const [x, y] = [Math.floor(azar() * ANCHO), Math.floor(azar() * 90)];
          if (i % 9 === 0) destello(l, x, y, ["#9cb8f0", "#ffffff"]);
          else l.poner(x, y, i % 3 ? "#a8bdf0" : "#ffffff", i % 2 ? 0.8 : 1);
        }
        return l;
      },
      // Los fuegos artificiales, a puntadas: sube la chispa, se abre y se va deshaciendo. Seis dibujos de cada color
      ...Object.fromEntries([["oro", ["#fff6c8", "#ffd24a", "#ff9a3a"]], ["rosa", ["#ffe6f4", "#ff8ac4", "#e0508c"]], ["menta", ["#eafff4", "#7af0c0", "#3ab4d8"]]].map(([nombre, [claro, medio, fuera]]) => [`fuego-${nombre}`, () => tira(6, 72, 72, (t, k) => {
        const c = 36;
        if (k === 0) {
          for (let y = 0; y < 22; y++) t.poner(c + (y % 6 < 3 ? 0 : 1), c + 4 + y, y < 3 ? claro : medio, 1 - y / 26);
          return;
        }
        const R = [0, 9, 19, 28, 32, 34][k];
        brillo(t, c, c, Math.min(34, R + 6), medio, [0, 0.9, 0.55, 0.34, 0.16, 0][k], 0.45);
        for (const [n, hasta, giro] of [[16, 1, 0], [12, 0.62, 0.2], [8, 0.3, 0]]) {
          for (let i = 0; i < n; i++) {
            const a = (i / n) * Math.PI * 2 + giro;
            const desde = [0, 0.15, 0.3, 0.52, 0.74, 0.9][k];
            for (let r = R * hasta * desde; r <= R * hasta; r += 0.5) {
              const puntada = Math.floor(r) % 5;
              if (puntada > (k < 4 ? 2 : 1)) continue; // (a puntadas)
              const cae = ((r / 34) ** 2) * [0, 0, 0, 1.5, 4, 7][k];
              const f = r / (R * hasta);
              t.poner(c + Math.cos(a) * r, c + Math.sin(a) * r + cae, f > 0.72 ? (k > 3 ? fuera : claro) : f > 0.4 ? medio : fuera, k === 5 ? 0.6 : 1);
            }
          }
        }
        if (k < 3) disco(t, c, c, 3 - k, "#ffffff");
      }, { sinBordar: true })])),
      // El pueblo, lejos: las lomas nevadas, las casas y la torre del reloj, que da las doce
      pueblo: () => {
        const l = lienzo(ANCHO, 92);
        for (let x = 0; x < ANCHO; x++) {
          const cima = 50 + Math.round(Math.sin(x / 31) * 4 + Math.sin(x / 13 + 1) * 1.5);
          for (let y = cima; y < 92; y++) l.poner(x, y, y < cima + 2 ? "#a9c4ee" : "#7f9fd8");
        }
        const PARED = [["#a8643c", "#84482a"], ["#8a5a86", "#6a4068"], ["#4f7aa8", "#3a5c86"], ["#b0774a", "#8a5834"]];
        casa(l, 62, 58, 20, 12, 10, PARED[0], [[3, 4], [9, 4]], { chimenea: true });
        casa(l, 84, 62, 16, 11, 8, PARED[2], [[3, 4], [9, 4]]);
        casa(l, 132, 60, 18, 12, 9, PARED[3], [[3, 4], [8, 4]], { chimenea: true });
        casa(l, 262, 60, 18, 12, 9, PARED[1], [[3, 4], [9, 4]]);
        casa(l, 284, 63, 22, 13, 10, PARED[0], [[4, 5], [11, 5]], { chimenea: true });
        casa(l, 352, 61, 20, 12, 9, PARED[2], [[4, 4], [10, 4]]);
        // La torre
        const tx = 108;
        rect(l, tx, 20, 17, 42, "#9a7a5c");
        rect(l, tx + 12, 20, 5, 42, "#7a5c42");
        rect(l, tx - 2, 18, 21, 3, "#ffffff");
        for (let k = 0; k < 16; k++) { const w = Math.round((k / 15) * 9); rect(l, tx + 8 - w, 2 + k, w * 2 + 1, 1, "#3d5f96"); rect(l, tx + 8 - w, 2 + k, Math.max(1, Math.round(w * 0.7)), 1, k > 12 ? "#ffffff" : "#eaf3fd"); }
        l.poner(tx + 8, 1, "#ffd24a");
        l.poner(tx + 8, 0, "#ffd24a");
        disco(l, tx + 8, 30, 6, "#ffe9a0");
        disco(l, tx + 8, 30, 5, "#fffbe6");
        rayaEntre(l, [tx + 8, 30], [tx + 8, 26], "#3a2a22");
        l.poner(tx + 9, 27, "#3a2a22");
        for (const [dx, dy] of [[0, -5], [5, 0], [0, 5], [-5, 0]]) l.poner(tx + 8 + dx, 30 + dy, "#b8860c");
        for (const [vx, vy] of [[3, 41], [9, 41], [3, 50], [9, 50]]) rect(l, tx + vx, vy, 3, 5, "#ffd765");
        for (let x = 2; x < ANCHO; x += 13) if (x < 56 || x > 384 || (x > 154 && x < 258)) pino(l, x, 62 + (x % 5), 13 + ((x * 7) % 9), ["#2f5a8c", "#3f6c9e", "#eaf6ff"], 1, true, true);
        for (let x = 0; x < ANCHO; x++) {
          const cima = 60 + Math.round(Math.sin(x / 22 + 2) * 2.4 + Math.sin(x / 9) * 1);
          for (let y = cima; y < 92; y++) l.poner(x, y, y < cima + 2 ? "#ffffff" : umbral(x, y) < (y - cima) / 30 ? "#a9c8ec" : "#d3e5f8");
        }
        bordarDibujo(l.datos, l.costuras, l.ancho, l.alto, { sinCostura: true, contornoClaro: "#6f93cc", cortes: { abajo: true, izquierda: true, derecha: true } });
        return l;
      },
      // El árbol grande y los de al lado, nevados, con sus bolas; las luces, aparte (dos turnos)
      arbol: () => {
        const l = lienzo(112, 96, false, false);
        pino(l, 20, 93, 24, ["#1f6a4a", "#2f8a5c", "#ffffff"], 1, true, true);
        pino(l, 98, 93, 34, ["#1f6a4a", "#2f8a5c", "#ffffff"], 1, true, true);
        abeto(l);
        bordarDibujo(l.datos, l.costuras, l.ancho, l.alto, { sinCostura: true, cortes: { abajo: true }, contornoClaro: "#7fa8d8" });
        // La estrella, encima
        const t = lienzo(112, 96, false, false, true);
        mapa(t, 53, 4, [".....a.....", ".....a.....", "....aba....", "....aba....", "aaaabbbaaaa", ".aabbbbbaa.", "..abbbbba..", "..abbbbba..", ".aabaaabaa.", ".aa.....aa."], { a: "#ffc62e", b: "#fff0a0" });
        bordarDibujo(t.datos, t.costuras, t.ancho, t.alto, { sinCostura: true });
        encima(l, t);
        return l;
      },
      ...Object.fromEntries([0, 1].map((turno) => [`luces-${turno}`, () => {
        const l = lienzo(112, 96, false, false);
        LUCES.forEach(([x, y], i) => {
          if (i % 2 !== turno) return;
          const color = ["#ff6a6a", "#ffe14d", "#7ad0ff", "#8affb0"][(i >> 1) % 4];
          brillo(l, x, y, 5, color, 1.1, 0.55);
          l.poner(x, y, "#ffffff");
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) l.poner(x + dx, y + dy, color);
        });
        return l;
      }])),
      // El tejado, a lo ancho: la nieve gorda y, debajo, las tejas
      tejado: () => {
        const l = lienzo(190, 40, false, false);
        for (let y = 10; y < 40; y++) {
          const [x0, x1] = [Math.round(12 - (y - 10) * 0.35), Math.round(178 + (y - 10) * 0.35)];
          for (let x = x0; x <= x1; x++) {
            const fila = Math.floor((y - 10) / 5);
            const junta = (x + (fila % 2) * 5) % 10 === 0 || (y - 10) % 5 === 4;
            l.poner(x, y, junta ? "#7c2c34" : (x + (fila % 2) * 5) % 10 < 4 ? "#c9525a" : "#b2424c");
          }
        }
        const colgante = (x) => 5 + Math.round(Math.sin(x / 7) * 2.4 + Math.sin(x / 3.3 + 1) * 1.6);
        for (let x = 7; x < 184; x++) {
          const borde = Math.min(1, Math.min(x - 6, 184 - x) / 8);
          const cima = 9 - Math.round(borde * (5 + Math.sin(x / 19) * 1.5));
          const pie = 11 + Math.round(colgante(x) * borde);
          for (let y = cima; y <= pie; y++) l.poner(x, y, y < cima + 3 ? NIEVE[0] : y > pie - 2 ? NIEVE[2] : NIEVE[1]);
        }
        bordarDibujo(l.datos, l.costuras, l.ancho, l.alto, { sinCostura: true, contornoClaro: "#7aa6dc", cortes: { abajo: true } });
        return l;
      },
      // La nieve que le tapa los pies a Delibird (y el pie de la chimenea)
      "nieve-pies": () => {
        const l = lienzo(150, 10, false, false);
        for (let x = 2; x < 148; x++) {
          const u = (x - 75) / 73;
          const cima = 3 + Math.round(u * u * 5 + Math.sin(x / 6) * 1 + Math.sin(x / 2.7) * 0.5);
          for (let y = Math.max(0, cima); y < 10; y++) l.poner(x, y, y < cima + 2 ? NIEVE[0] : NIEVE[1]);
        }
        bordarDibujo(l.datos, l.costuras, l.ancho, l.alto, { sinCostura: true, contornoClaro: "#a9c8ea", cortes: { abajo: true } });
        return l;
      },
      // La chimenea: por dentro (detrás del regalo que cae) y por delante
      "chimenea-dentro": () => {
        const l = lienzo(32, 44, false, false);
        rect(l, 4, 7, 24, 6, "#3a1a20");
        return l;
      },
      chimenea: () => {
        const l = lienzo(32, 44, false, false);
        for (let y = 10; y < 44; y++) for (let x = 5; x < 27; x++) {
          const fila = Math.floor((y - 10) / 4);
          const junta = (y - 10) % 4 === 3 || (x + (fila % 2) * 4) % 8 === 0;
          l.poner(x, y, junta ? "#e2b8a4" : x > 20 ? "#9c4a3c" : x < 9 ? "#d47a62" : "#bf6250");
        }
        for (let x = 2; x < 30; x++) {
          const cae = 10 + Math.round(1.6 + Math.sin(x / 2.4) * 1.5);
          for (let y = 9; y <= cae + 1; y++) l.poner(x, y, y < 11 ? NIEVE[0] : NIEVE[1]);
        }
        bordarDibujo(l.datos, l.costuras, l.ancho, l.alto, { sinCostura: true, contornoClaro: "#8ab2e0", cortes: { abajo: true } });
        return l;
      },
      // Lo que sale de la chimenea cuando cae un regalo: estrellas y copos que suben y se abren
      chispas: () => tira(5, 56, 48, (t, k) => {
        const azar = azarFijo("navidad-chispas");
        brillo(t, 28, 46, [10, 18, 16, 12, 0][k] || 1, "#ffd76a", [0.9, 0.8, 0.5, 0.3, 0][k], 0.6);
        for (let i = 0; i < 13; i++) {
          const a = -Math.PI / 2 + (azar() - 0.5) * 1.9;
          const v = 0.55 + azar() * 0.45;
          const r = [6, 20, 32, 39, 42][k] * v;
          const color = [["#ffd24a", "#fffbe0"], ["#ff8a8a", "#ffffff"], ["#8ad8ff", "#ffffff"], ["#8affb8", "#ffffff"]][i % 4];
          const [x, y] = [Math.round(28 + Math.cos(a) * r), Math.round(44 + Math.sin(a) * r + [0, 0, 1, 5, 10][k])];
          if (k === 4) { if (i % 2) t.poner(x, y, color[0], 0.8); } else destello(t, x, y, color, k > 0 && i % 4 === 0);
        }
      }, { sinBordar: true }),
      // Delibird: de pie, encogido para coger impulso, y otra vez de pie
      delibird: () => tira(5, 60, 62, (t, k) => {
        const filas = sinContorno(DELIBIRD[k], "kwbc");
        bordado(t, (b) => mapa(b, 6, 6, filas, COLORES_DELIBIRD));
      }, { sinBordar: true }),
      regalos: () => tira(3, 24, 24, (t, k) => regalo(t, 12, 20, [[6, 9], [7, 8], [5, 10]][k], [["#3f9fe8", "#2b78c0", "#ffe27a"], ["#ffd24a", "#dca024", "#e0384a"], ["#58c46c", "#379a4c", "#ffffff"]][k]), { sinCostura: true }),
      // Lo que adorna la ventana por fuera: la nieve cuajada en el borde de arriba (las dos puntas y el trozo que se repite)...
      ...Object.fromEntries([["izquierda", 40], ["medio", 126], ["derecha", 40]].map(([trozo, ancho]) => [`borde-${trozo}`, () => {
        const medio = trozo === "medio";
        const l = lienzo(ancho, 22, false, medio);
        for (let x = 0; x < ancho; x++) {
          // (las ondas, de vueltas enteras en 126: así casan el trozo consigo mismo y con las puntas)
          const g = ((trozo === "izquierda" ? x - ancho : x) * 2 * Math.PI) / 126;
          const lejos = medio ? 1 : Math.min(1, (trozo === "izquierda" ? x : ancho - 1 - x) / 22);
          const alto = Math.sqrt(1 - (1 - lejos) ** 2);
          const cima = 10 - Math.round(alto * (6 + Math.sin(g * 2) * 1.6 + Math.sin(g * 5) * 0.7));
          const pie = 11 + Math.round(alto * (3 + Math.sin(g * 6 + 1) * 2.2 + Math.sin(g * 11) * 1.4));
          for (let y = cima; y <= pie; y++) l.poner(x, y, y < cima + 3 ? NIEVE[0] : y > pie - 2 ? NIEVE[2] : NIEVE[1]);
        }
        bordarDibujo(l.datos, l.costuras, l.ancho, l.alto, { envolverX: medio, sinCostura: true, contornoClaro: "#7aa6dc", cortes: { izquierda: trozo === "derecha", derecha: trozo === "izquierda" } });
        return l;
      }])),
      // ...la guirnalda de abeto, en ondas, con sus bolas y las luces en dos turnos...
      guirnalda: () => {
        const l = lienzo(84, 30);
        const azar = azarFijo("navidad-guirnalda");
        for (const [color, grueso] of [["#1a5f3a", 3.4], ["#257a4a", 2.6], ["#37995e", 1.6]]) {
          for (let i = 0; i < 150; i++) {
            const x = (i / 150) * 84;
            const [a, r] = [azar() * Math.PI * 2, grueso + azar() * 1.6];
            rayaEntre(l, [x, onda(x)], [x + Math.cos(a) * r, onda(x) + Math.sin(a) * r], color);
          }
        }
        for (const [x, color, luz] of [[10, "#e8384a", "#ffb0b4"], [42, "#ffc62e", "#fff2b0"], [74, "#4a9cf0", "#cfe6ff"]]) {
          const y = Math.round(onda(x)) + 5;
          rect(l, x - 1, y - 4, 2, 2, "#ffe08a");
          disco(l, x, y, 3, color);
          l.poner(x - 1, y - 1, luz);
          l.poner(x - 2, y, luz);
        }
        bordarDibujo(l.datos, l.costuras, l.ancho, l.alto, { envolverX: true, sinCostura: true });
        return l;
      },
      ...Object.fromEntries([0, 1].map((turno) => [`guirnalda-luces-${turno}`, () => {
        const l = lienzo(84, 30);
        [[2, "#ffe14d"], [18, "#7ad0ff"], [26, "#ff7a7a"], [34, "#8affb0"], [50, "#ff7a7a"], [58, "#ffe14d"], [66, "#8affb0"], [82, "#ff7a7a"]].forEach(([x, color], i) => {
          if (i % 2 !== turno) return;
          const y = Math.round(onda(x)) + 2;
          brillo(l, x, y, 6, color, 1.1, 0.6);
          disco(l, x, y, 1, color);
          l.poner(x, y, "#ffffff");
        });
        return l;
      }])),
      // ...el lazo del regalo y el acebo del título
      lazo: () => {
        const l = lienzo(54, 34, false, false, true);
        const [rojo, luz, sombra] = ["#e0384a", "#ff7480", "#a81f30"];
        for (const lado of [-1, 1]) {
          // Las puntas que cuelgan y el lóbulo, con su hueco
          for (let k = 0; k < 17; k++) for (let v = -3; v <= 3; v++) if (!(k > 13 && Math.abs(v) < k - 13)) l.poner(27 + lado * (3 + k * 0.62 + v * 0.8), 15 + k - v * 0.3 * lado * lado, v * lado > 1 ? sombra : rojo);
          for (let y = -10; y <= 10; y++) for (let x = 0; x <= 22; x++) {
            const u = (x - 11.5) / 11.5;
            const h = 9.5 * Math.sqrt(Math.max(0, 1 - Math.max(0, u) ** 2 * 1)) * Math.min(1, 0.28 + x / 11);
            if (Math.abs(y) > h) continue;
            const hueco = ((x - 13) / 5.5) ** 2 + (y / 4) ** 2 < 1;
            l.poner(27 + lado * x, 12 + y - Math.round(x * 0.12), hueco ? sombra : y < -h * 0.45 ? luz : y > h * 0.6 ? sombra : rojo);
          }
        }
        for (let y = -5; y <= 5; y++) for (let x = -4; x <= 4; x++) if (Math.abs(x) + Math.abs(y) < 8) l.poner(27 + x, 12 + y, y < -2 ? luz : x > 2 ? sombra : "#f04c5c");
        bordarDibujo(l.datos, l.costuras, l.ancho, l.alto, { sinCostura: true });
        return l;
      },
      acebo: () => {
        const l = lienzo(40, 30, false, false, true);
        for (const [a, largo] of [[Math.PI * 0.97, 18], [Math.PI * 0.03, 18], [-Math.PI * 0.5, 13]]) {
          const [ux, uy] = [Math.cos(a), Math.sin(a)];
          for (let y = -24; y <= 24; y++) for (let x = -24; x <= 24; x++) {
            const [u, v] = [x * ux + y * uy, -x * uy + y * ux];
            if (u < 0 || u > largo) continue;
            const ancho = Math.max(0, Math.sin((Math.PI * u) / largo)) ** 0.7 * 5.6 * (0.72 + 0.28 * Math.abs(Math.cos((u / largo) * Math.PI * 3)));
            if (Math.abs(v) > ancho) continue;
            l.poner(20 + x, 19 + y, Math.abs(v) < 0.6 ? "#9fe0a4" : v < 0 ? "#3aa05e" : "#22784a");
          }
        }
        for (const [x, y] of [[17, 20], [23, 20], [20, 24]]) { disco(l, x, y, 3, "#e0384a"); disco(l, x + 1, y + 1, 1, "#b8263a"); l.poner(x - 1, y - 1, "#ffc4c8"); }
        bordarDibujo(l.datos, l.costuras, l.ancho, l.alto, { sinCostura: true });
        return l;
      },
      "nieve-lejos": () => {
        const l = lienzo(140, 110, true);
        const azar = azarFijo("navidad-nieve-lejos");
        for (let i = 0; i < 34; i++) copo(l, Math.floor(azar() * 140), Math.floor(azar() * 110), i % 4 === 0 ? 1 : 0, 0.75);
        return l;
      },
      "nieve-cerca": () => {
        const l = lienzo(210, 110, true);
        const azar = azarFijo("navidad-nieve-cerca");
        for (let i = 0; i < 17; i++) copo(l, Math.floor(azar() * 210), Math.floor(azar() * 110), i % 3 === 0 ? 2 : 1, 0.95);
        return l;
      }
    }
  }
};

// Por dónde va la guirnalda de la ventana
const onda = (x) => 8 + Math.sin(((((x % 42) + 42) % 42) / 42) * Math.PI) * 9;

// El abeto de Navidad: cinco pisos de ramas que se montan, cada uno con su borde de nieve, y las bolas
const PISOS = [[22, 10, 18], [34, 16, 20], [48, 23, 22], [63, 30, 24], [79, 37, 26]]; // [dónde acaba, medio ancho, alto]
function abeto(l) {
  const cx = 58;
  rect(l, cx - 3, 78, 7, 18, "#6a4424");
  for (const [pie, media, alto] of [...PISOS].reverse()) {
    for (let k = 0; k < alto; k++) {
      const w = (k / (alto - 1)) ** 1.15 * media;
      for (let dx = -Math.round(w); dx <= Math.round(w); dx++) {
        const onda = Math.round(Math.abs(Math.sin((dx + media) / 3.1)) * 2);
        if (k > alto - 1 - onda) continue;
        const nieve = k > alto - 4 - onda || (k > alto - 6 - onda && dx < 0 && Math.abs(dx) > w * 0.55);
        l.poner(cx + dx, pie - alto + k + 1, nieve ? (dx < 0 ? "#ffffff" : "#dcebfa") : dx < -w * 0.25 ? "#37995e" : dx < w * 0.45 ? "#257a4a" : "#1a5f3a");
      }
    }
  }
  coserEje(l, Array.from({ length: 60 }, (_, k) => [cx, 18 + k]));
  for (const [x, y, color, luz] of [[52, 30, "#e8384a", "#ffb0b4"], [65, 42, "#ffc62e", "#fff2b0"], [46, 44, "#4a9cf0", "#cfe6ff"], [58, 54, "#e8384a", "#ffb0b4"], [74, 58, "#4a9cf0", "#cfe6ff"], [40, 60, "#ffc62e", "#fff2b0"], [52, 70, "#4a9cf0", "#cfe6ff"], [68, 72, "#e8384a", "#ffb0b4"], [82, 74, "#ffc62e", "#fff2b0"], [34, 74, "#e8384a", "#ffb0b4"]]) {
    disco(l, x, y, 2, color);
    l.poner(x - 1, y - 1, luz);
  }
}
const LUCES = [[58, 22], [51, 38], [62, 34], [70, 48], [55, 47], [44, 54], [66, 62], [49, 62], [78, 66], [60, 77], [38, 67], [43, 77], [75, 78], [88, 77]];

// Un lienzo encima de otro del mismo tamaño
function encima(l, t) {
  for (let i = 0; i < t.datos.length; i += 4) {
    const a = t.datos[i + 3] / 255;
    if (!a) continue;
    if (a === 1 || !l.datos[i + 3]) l.datos.set(t.datos.subarray(i, i + 4), i);
    else for (let c = 0; c < 3; c++) l.datos[i + c] = Math.round(l.datos[i + c] * (1 - a) + t.datos[i + c] * a);
  }
}

// ---------- A los archivos ----------

mkdirSync(CARPETA, { recursive: true });
let cuantos = 0;
const guardar = (nombre, l) => {
  writeFileSync(join(CARPETA, `${nombre}.png`), png(l.ancho, l.alto, l.datos));
  cuantos++;
};
for (const [id, { tela, capas }] of Object.entries(ESCENAS)) {
  for (const [nombre, hacer] of Object.entries(capas)) guardar(`${id}-${nombre}`, hacer());
  const patron = TELAS[tela];
  const l = lienzo(patron[0].length, patron.length);
  patron.forEach((fila, y) => [...fila].forEach((c, x) => { if (LUZ_PUNTO[c]) l.poner(x, y, ...LUZ_PUNTO[c]); }));
  guardar(`${id}-tela`, l);
}
console.log(`${cuantos} dibujos en ${CARPETA}`);
