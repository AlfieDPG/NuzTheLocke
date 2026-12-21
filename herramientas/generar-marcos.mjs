// Dibuja los marcos de la foto que llevan un dibujo: los animados Jungla (una corona de hojas con
// lianas que cuelgan), Celestial (dos alas), Llamarada (un anillo de fuego, en cuatro fotogramas) y
// Escarcha (cristales de hielo y una tira de nieve), y los 18 de tipo de la Tienda (burbujas, llamas,
// una herradura...). Los guarda en img/marcos/<id>.svg (y <id>-delante.svg, lo que va encima de la
// foto). El CSS de los animados está a mano en css/juegos.css; el de los de tipo lo escribe este
// script en css/marcos-dibujo.css.
//
//   node herramientas/generar-marcos.mjs [carpeta-para-la-muestra] [ids,separados,por,comas] [escala]
//
// Cada marco es una lista de formas (elipses, polígonos y trazos) en un lienzo donde la foto es un
// círculo de radio 50. Con esa misma lista se escribe el SVG y, con una carpeta, unas muestras en PNG
// (con una foto gris encima y el aro del CSS debajo, como en la web) para mirarlos sin navegador.
// Todo dibujado por código: nada de imágenes de otros ni de IA (salvo la Miltank de Abducción, calcada de su
// ilustración oficial: pedida por el usuario y acreditada en legal.html).
//
// ESTILO DE TODOS (el de Celestial): colores lisos, sin brillos, sombras ni dos tonos para dar volumen;
// cada pieza con su borde del mismo color pero más oscuro.
//
// Para el CSS: el dibujo va en un ::after que mide ancho% × alto% de la foto (la foto mide 100) y
// se coloca con left = -(cx - 50)% y top = -(cy - 50)%. El script lo escribe al terminar.

import { writeFileSync, mkdirSync } from "node:fs";
import { ponerQuietos } from "./svg-quietos.mjs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { png } from "./png.mjs";

const CARPETA = fileURLToPath(new URL("../img/marcos/", import.meta.url));

// Formas: { elipse: [cx, cy, rx, ry, giro], relleno, borde, grueso } y { trazo: [[x, y], ...], color, grueso }
const elipse = (cx, cy, rx, ry, giro, relleno, borde, grueso = 1.5) => ({ elipse: [cx, cy, rx, ry, giro], relleno, borde, grueso });
const trazo = (puntos, color, grueso) => ({ trazo: puntos, color, grueso });

// Lo de un lado, también al otro (para las alas)
const espejo = (formas, ancho) => formas.map((forma) => {
  if (forma.elipse) return { ...forma, elipse: [ancho - forma.elipse[0], forma.elipse[1], forma.elipse[2], forma.elipse[3], -forma.elipse[4]] };
  const clave = forma.poligono ? "poligono" : "trazo";
  return { ...forma, [clave]: forma[clave].map(([x, y]) => [ancho - x, y]) };
});
// Todo, movido (para poner los fotogramas de los animados uno al lado del otro)
const mover = (formas, dx, dy = 0) => formas.map((forma) => {
  if (forma.elipse) return { ...forma, elipse: [forma.elipse[0] + dx, forma.elipse[1] + dy, ...forma.elipse.slice(2)] };
  const clave = forma.poligono ? "poligono" : "trazo";
  const movida = { ...forma, [clave]: forma[clave].map(([x, y]) => [x + dx, y + dy]) };
  // (la costura de un polígono bordado, con él)
  if (forma.bordado?.costuraPuntos) movida.bordado = { ...forma.bordado, costuraPuntos: forma.bordado.costuraPuntos.map(([x, y]) => [x + dx, y + dy]) };
  return movida;
});
// Unos puntos, girados alrededor de (0, 0)
const girar = (puntos, grados) => puntos.map(([x, y]) => {
  const g = (grados * Math.PI) / 180;
  return [x * Math.cos(g) - y * Math.sin(g), x * Math.sin(g) + y * Math.cos(g)];
});
// Una línea quebrada, suavizada (cada vuelta corta las esquinas)
function alisar(puntos, vueltas = 3) {
  let linea = puntos;
  for (let v = 0; v < vueltas; v++) {
    const nueva = [linea[0]];
    for (let i = 0; i < linea.length - 1; i++) {
      const [[ax, ay], [bx, by]] = [linea[i], linea[i + 1]];
      nueva.push([ax * 0.75 + bx * 0.25, ay * 0.75 + by * 0.25], [ax * 0.25 + bx * 0.75, ay * 0.25 + by * 0.75]);
    }
    nueva.push(linea[linea.length - 1]);
    linea = nueva;
  }
  return linea;
}
// Una curva de a a b que tira hacia el punto de control (sin incluir a)
const curva = ([ax, ay], [bx, by], [qx, qy], pasos = 6) => Array.from({ length: pasos }, (_, k) => {
  const t = (k + 1) / pasos;
  return [(1 - t) ** 2 * ax + 2 * (1 - t) * t * qx + t * t * bx, (1 - t) ** 2 * ay + 2 * (1 - t) * t * qy + t * t * by];
});

// ---------- Celestial: dos alas, más altas que anchas ----------
//
// Cada ala: un abanico de plumas largas que nace a media altura, junto a la foto, y sube abriéndose
// hacia fuera (las de fuera, más cortas; las de dentro, por encima), cada una con su raquis; en la
// base, tres plumitas con el borde dorado.

function celestial() {
  const [ancho, alto, cx, cy] = [170, 120, 85, 66];
  const [rx0, ry0] = [130, 70]; // de donde nacen las plumas
  const pluma = (angulo, largo, ancho, relleno, borde) => {
    const g = (angulo * Math.PI) / 180;
    const [x, y] = [rx0 + Math.sin(g) * largo * 0.5, ry0 - Math.cos(g) * largo * 0.5];
    return [elipse(x, y, ancho, largo / 2, angulo, relleno, borde, 1.6),
      trazo([[rx0 + Math.sin(g) * largo * 0.2, ry0 - Math.cos(g) * largo * 0.2], [rx0 + Math.sin(g) * largo * 0.85, ry0 - Math.cos(g) * largo * 0.85]], "#d6e0f0", 1)];
  };
  const ala = [];
  for (const [angulo, largo] of [[64, 30], [46, 42], [29, 52], [13, 60], [-2, 66]]) ala.push(...pluma(angulo, largo, 6.5, "#ffffff", "#b8c6de"));
  for (const [angulo, largo] of [[68, 24], [44, 24], [20, 22]]) ala.push(pluma(angulo, largo, 6, "#fff8e6", "#e0c070")[0]);
  return { id: "celestial", ancho, alto, cx, cy, formas: [...ala, ...espejo(ala, ancho)] };
}

// ---------- Demoníaco: como Celestial, pero alas de murciélago ----------
//
// En el estilo de todos: colores lisos, sin sombras, y cada pieza con su borde del mismo color más oscuro.
// Cada ala: una membrana roja tendida entre los dedos (cuatro puntas afiladas y el borde de abajo en arcos
// hacia dentro), los huesos en rojo oscuro, una garra de hueso en el codo y, en la base, tres escamas
// afiladas de brasa (como las tres plumitas doradas de Celestial). Mismo lienzo, sitio y animación.

function demoniaco() {
  const [ancho, alto, cx, cy] = [170, 120, 85, 66];
  const raiz = [130, 64];
  const codo = [146, 22];
  const puntas = [[160, 4], [168, 32], [166, 60], [156, 84]];
  const dentro = [[150, 27], [155, 47], [149, 70]]; // hacia dónde se curva la membrana entre puntas
  const membrana = [[131, 82], [128, 50], [137, 32], codo, puntas[0]];
  for (let i = 0; i < puntas.length - 1; i++) membrana.push(...curva(puntas[i], puntas[i + 1], dentro[i], 7));
  membrana.push(...curva(puntas[3], [131, 82], [141, 82], 6));
  // Una escama afilada: base en (x, y), apuntando hacia fuera con ese giro
  const escama = (x, y, giro, largo, w) => poligono(
    girar([[-w, 0], [0, -largo], [w, 0], [0, w * 0.8]], giro).map(([dx, dy]) => [x + dx, y + dy]),
    "#ff8a3d", "#b5521c", 1.4
  );
  const ala = [
    poligono(membrana, "#b3212b", "#5e0f16", 1.6),
    // Los huesos: de la raíz al codo y del codo a cada punta (más oscuros, como el raquis de las plumas)
    trazo([raiz, [138, 40], codo], "#7a141d", 1.6),
    ...puntas.map((punta) => trazo([codo, punta], "#7a141d", 1.1)),
    // La garra del codo, de hueso
    poligono([[143, 22], [146, 11], [149.5, 22]], "#efe4cf", "#a8957a", 1.1),
    // Las escamas de la base
    escama(137, 66, 68, 13, 4.5),
    escama(135, 61, 44, 13, 4.5),
    escama(132, 58, 20, 12, 4.2)
  ];
  return { id: "demoniaco", ancho, alto, cx, cy, formas: [...ala, ...espejo(ala, ancho)] };
}

// ---------- Jungla: una corona de hojas arriba y lianas que cuelgan por los lados ----------

function jungla() {
  const [ancho, alto, cx, cy] = [150, 150, 75, 65];
  const formas = [];
  const enAro = (grados, r = 50) => [cx + Math.cos((grados * Math.PI) / 180) * r, cy + Math.sin((grados * Math.PI) / 180) * r];
  // Las lianas: de un punto del aro hacia abajo, ondulando y apartándose un poco
  const lianas = [[194, 132, -1], [210, 120, -1], [330, 124, 1], [346, 136, 1]];
  for (const [grados, hasta, lado] of lianas) {
    const [x0, y0] = enAro(grados, 50);
    const puntos = [];
    for (let y = y0; y <= hasta; y += 3) {
      const t = (y - y0) / (hasta - y0);
      puntos.push([x0 + lado * 8 * t + Math.sin(t * 7 + grados) * 2.5, y]);
    }
    formas.push(trazo(puntos, "#5e6e2a", 2.6));
    puntos.forEach(([x, y], i) => {
      if (i % 3 !== 1) return;
      const izquierda = (i / 3) % 2 < 1;
      formas.push(elipse(x + (izquierda ? -3 : 3), y, 2.6, 5.5, izquierda ? 40 : -40, "#4a9a40", "#24581f", 1));
    });
    const [xf, yf] = puntos[puntos.length - 1];
    formas.push(elipse(xf, yf + 2, 2.6, 5, 0, "#5fb04a", "#24581f", 1));
  }
  // La corona: hojas a lo largo de la mitad de arriba del aro, una más afuera y otra más adentro, y unas
  // flores; todo por DELANTE de la foto (pisa su borde: si fuera detrás, la foto taparía media hoja)
  const corona = [];
  for (let grados = 186, i = 0; grados <= 354; grados += 11, i++) {
    const [x, y] = enAro(grados, i % 2 ? 51 : 55);
    corona.push(elipse(x, y, 5, 9.5, grados + (i % 2 ? 12 : -12), i % 2 ? "#3f8f3a" : "#5fb04a", "#24581f", 1.2));
  }
  for (const grados of [236, 304]) {
    const [x, y] = enAro(grados, 55);
    corona.push(elipse(x, y, 3.6, 3.6, 0, "#ff6a8a", "#b8304a", 1));
    corona.push(elipse(x, y, 1.4, 1.4, 0, "#ffe060", "#c9a020", 0.5));
  }
  formas.push(...alante(corona));
  return { id: "jungla", ancho, alto, cx, cy, formas };
}

// ---------- Llamarada: un anillo de fuego con lenguas grandes que bailan ----------
//
// Cuatro fotogramas, en una tira uno al lado del otro (el CSS los va pasando): lenguas alrededor de
// la foto, casi igual de largas por todo el aro (algo más arriba) y torcidas hacia arriba por los lados, en tres capas
// (rojo, naranja y amarillo, cada una con su borde más oscuro) que crecen, menguan y se tuercen; y unas chispas que suben.

function llamarada() {
  const [ancho, alto, cx, cy] = [170, 170, 85, 88];
  const c = [cx, cy];
  const LENGUAS = 14;
  const lengua = (g, largo, abre, sesgo) => {
    const n = [Math.cos(rad(g)), Math.sin(rad(g))];
    const dir = [n[0], n[1] - 0.9 * (1 - Math.max(0, n[1]))];
    const [dx, dy] = dir.map((v) => v / Math.hypot(...dir));
    const base = polar(c, 49, g);
    const punta = [base[0] + dx * largo - dy * sesgo, base[1] + dy * largo + dx * sesgo];
    const [izquierda, derecha] = [polar(c, 49, g - abre), polar(c, 49, g + abre)];
    const tira = (p) => [p[0] + dx * largo * 0.6, p[1] + dy * largo * 0.6];
    return [izquierda, ...curva(izquierda, punta, tira(izquierda), 7), ...curva(punta, derecha, tira(derecha), 7)];
  };
  const fotogramas = [0, 1, 2, 3].map((f) => {
    const lenguas = Array.from({ length: LENGUAS }, (_, i) => {
      const g = 270 + (i * 360) / LENGUAS;
      const fase = i * 2.3 + (f * Math.PI) / 2;
      const largo = (22 + 5 * (1 - Math.sin(rad(g)))) * (i % 2 ? 0.75 : 1) * (1 + 0.16 * Math.sin(fase));
      return [g, largo, i % 2 ? 10 : 13, 5 * Math.cos(fase + i * 0.7)];
    });
    const capa = (escala, abre, relleno, borde, grueso) => lenguas.map(([g, largo, a, sesgo]) => poligono(lengua(g, largo * escala, a * abre, sesgo * escala), relleno, borde, grueso));
    const chispas = [210, 245, 280, 305, 330, 258].map((a, k) => {
      const paso = (f + k) % 4;
      const p = polar(c, 64 + (k % 2) * 6, a);
      return circulo([p[0] + Math.sin(paso + k) * 2, p[1] - paso * 5], 2.2 - paso * 0.3, "#ffe066", "#e8401c", 0.8);
    });
    return [
      arco(c, 53, 0, 360, "#7a1a08", 11.6),
      ...capa(1, 1, "#e8401c", "#7a1a08", 1.5),
      arco(c, 53, 0, 360, "#e8401c", 10),
      ...capa(0.66, 0.66, "#ff8c1a", "#c4560a", 1.2),
      arco(c, 51.5, 0, 360, "#ff8c1a", 5),
      ...capa(0.38, 0.42, "#ffd23a", "#c99a10", 1),
      arco(c, 50.5, 0, 360, "#ffd23a", 2.6),
      ...chispas
    ];
  });
  return { id: "llamarada", ancho, alto, cx, cy, fotogramas };
}

// ---------- Escarcha: una corona de cristales de hielo, copos y nieve que cae ----------
//
// El dibujo (quieto): el aro helado, racimos de cristales alrededor (de tres en tres, de un color liso
// con su borde más oscuro) y unos copos. Aparte, una tira de nieve (escarcha-nieve.svg, la mitad de alta) que el
// CSS repite hacia abajo y hace caer detrás de la foto; los copos que se salen por arriba o por abajo
// están también al otro lado, para que la tira empalme.

function escarcha() {
  const [ancho, alto, cx, cy] = [170, 170, 85, 85];
  const c = [cx, cy];
  const cristal = (g, inclina, largo, w) => {
    const pon = (puntos) => enAro(c, 53, g, girar(puntos, inclina));
    return [
      // Un color liso con su borde del mismo color más oscuro (el estilo de todos los marcos)
      poligono(pon([[-w, 3], [-w, -largo * 0.72], [0, -largo], [w, -largo * 0.72], [w, 3]]), "#c9efff", "#4f9cc8", 1.4)
    ];
  };
  const formas = [arco(c, 53, 0, 360, "#4f9cc8", 8.5), arco(c, 53, 0, 360, "#d8f6ff", 5.5)];
  for (let k = 0; k < 8; k++) {
    const g = 270 + k * 45;
    const [centro, lado] = k % 2 ? [16, 10] : [24, 15];
    formas.push(...cristal(g - 9, -24, lado, 2.8), ...cristal(g + 9, 24, lado, 2.8), ...cristal(g, 0, centro, 3.6));
  }
  for (const g of [292.5, 22.5, 112.5, 202.5]) {
    const p = polar(c, 74, g);
    const brazos = [0, 60, 120].map((a) => [polar(p, 4.5, a), polar(p, 4.5, a + 180)]);
    formas.push(...brazos.map((brazo) => trazo(brazo, "#2e7aa8", 3)), ...brazos.map((brazo) => trazo(brazo, "#ffffff", 1.5)));
  }
  const tira = alto / 2;
  const nieve = [];
  for (let k = 0; k < 16; k++) {
    const azar = (n) => ((Math.abs(Math.sin(k * 12.9898 + n * 78.233)) * 43758.5453) % 1);
    const [x, y, r] = [10 + azar(1) * (ancho - 20), azar(2) * tira, 1.2 + azar(3) * 1.3];
    for (const dy of [0, tira, -tira]) {
      if (dy === 0 || (dy > 0 ? y < r + 1 : y > tira - r - 1)) nieve.push(circulo([x, y + dy], r, "#ffffff", "#6ab4e0", 0.8));
    }
  }
  return { id: "escarcha", ancho, alto, cx, cy, formas, nieve: { ancho, alto: tira, formas: nieve } };
}


// ---------- Los cinco de 2026-12-10: Corona real, Sakura, Órbita, Espectro y Arcano ----------

// Corona real: un aro de oro con piedras engastadas y, arriba, por DELANTE de la foto, una corona de
// oro ladeada con sus perlas y sus gemas (el CSS la mece y hace brillar el aro)
function corona() {
  const [ancho, alto, cx, cy] = [150, 150, 75, 88];
  const c = [cx, cy];
  const formas = [arco(c, 53, 0, 360, "#8a6a12", 8.5), arco(c, 53, 0, 360, "#f2c230", 5.5)];
  const piedras = [["#e0294a", "#7a0a1e"], ["#2f6fe0", "#123a80"], ["#2fbf6a", "#126a34"]];
  [30, 90, 150, 210, 330].forEach((g, k) => {
    const [relleno, borde] = piedras[k % 3];
    formas.push(poligono(enAro(c, 53, g, [[0, -5.5], [4.2, 0], [0, 5.5], [-4.2, 0]]), relleno, borde, 1.2));
  });
  // La corona (dibujada recta, con la base en 0 0, y luego ladeada y puesta arriba)
  const sitio = ([x, y]) => {
    const [gx, gy] = girar([[x, y]], -10)[0];
    return [cx + 4 + gx, cy - 40 + gy];
  };
  const pieza = (puntos, relleno, borde, grueso = 1.4) => poligono(puntos.map(sitio), relleno, borde, grueso);
  const corona = [
    pieza([[-30, 0], [-34, -30], [-17, -15], [0, -38], [17, -15], [34, -30], [30, 0]], "#f6cf3a", "#8a6200", 1.6),
    pieza([[-31, 2], [31, 2], [31, -8], [-31, -8]], "#e0a818", "#7a5400", 1.4),
    ...[[-34, -30], [0, -38], [34, -30]].map(([x, y]) => circulo(sitio([x, y - 3]), 3.4, "#fff8ec", "#b8a68a", 1.1)),
    circulo(sitio([0, -3]), 3.4, "#e0294a", "#7a0a1e", 1.1),
    circulo(sitio([-17, -3]), 2.6, "#2f6fe0", "#123a80", 1),
    circulo(sitio([17, -3]), 2.6, "#2fbf6a", "#126a34", 1)
  ];
  formas.push(...alante(corona));
  return { id: "corona", ancho, alto, cx, cy, formas };
}

// Sakura: una rama de cerezo en flor que abraza la foto por arriba y la izquierda (algunas flores, por
// delante) y, aparte, una tira de pétalos (sakura-petalos.svg) que el CSS hace caer, como la nieve de Escarcha
function sakura() {
  const [ancho, alto, cx, cy] = [170, 170, 85, 85];
  const c = [cx, cy];
  const formas = [arco(c, 53, 0, 360, "#c2547a", 8.5), arco(c, 53, 0, 360, "#ffc4d8", 5.5)];
  const rama = alisar([150, 175, 200, 225, 250, 275, 300, 322].map((g, k) => polar(c, 64 + (k % 2) * 4, g)), 2);
  formas.push(trazo(rama, "#4a2e2a", 7.5), trazo(rama, "#9a6a58", 5));
  for (const [g, r] of [[178, 70], [232, 80], [300, 80]]) {
    const ramita = [polar(c, 65, g), polar(c, r, g + 7)];
    formas.push(trazo(ramita, "#4a2e2a", 4.4), trazo(ramita, "#9a6a58", 2.4));
  }
  const rosa = ["#ffb4cc", "#e8608a"];
  const blanca = ["#fff0f5", "#e8a0b8"];
  const flores = [[160, 64, 7.5, rosa], [195, 72, 9, blanca], [239, 80, 7, rosa], [262, 66, 9.5, rosa], [307, 80, 8, blanca], [322, 64, 7, rosa], [212, 61, 6, blanca], [185, 70, 6, rosa]];
  flores.forEach(([g, r, R, [petalo, borde]], k) => {
    const flor5 = flor(polar(c, r, g), R, k * 17, [petalo, borde]);
    formas.push(...(k % 3 === 1 ? alante(flor5) : flor5));
  });
  const tira = alto / 2;
  const petalos = [];
  for (let k = 0; k < 14; k++) {
    const azar = (n) => ((Math.abs(Math.sin(k * 12.9898 + n * 78.233)) * 43758.5453) % 1);
    const [x, y, giro] = [10 + azar(1) * (ancho - 20), azar(2) * tira, azar(3) * 180];
    for (const dy of [0, tira, -tira]) {
      if (dy === 0 || (dy > 0 ? y < 5 : y > tira - 5)) petalos.push(elipse(x, y + dy, 2.2, 3.6, giro, k % 3 ? "#ffb4cc" : "#fff0f5", "#c2547a", 0.8));
    }
  }
  return { id: "sakura", ancho, alto, cx, cy, formas, nieve: { ancho, alto: tira, formas: petalos } };
}

// Órbita: el aro de noche con estrellitas y, alrededor, una órbita de puntos con tres planetas (uno con
// anillo, otro rojo y otro azul con su luna) que el CSS hace girar alrededor de la foto
function orbita() {
  const [ancho, alto, cx, cy] = [180, 180, 90, 90];
  const c = [cx, cy];
  const formas = [arco(c, 53, 0, 360, "#14183a", 8.5), arco(c, 53, 0, 360, "#4b3d8f", 5.5)];
  const orbita = [];
  for (let g = 0; g <= 360; g += 4) orbita.push(polar(c, 72, g));
  formas.push({ ...trazo(orbita, "#c9c9ff", 1), discontinuo: true });
  // El de anillo (a la derecha)
  const p1 = polar(c, 72, 0);
  formas.push(
    elipse(p1[0], p1[1], 15, 4.2, -20, "#e0b060", "#8a6420", 1.4),
    circulo(p1, 9, "#f4d27a", "#a07a28", 1.4),
    poligono([...curva(polar(p1, 15, 160), polar(p1, 15, 340), polar(p1, 4, 250), 10), ...curva(polar(p1, 15, 340), polar(p1, 15, 160), polar(p1, 9, 250), 10)], "#e0b060", "#8a6420", 1.2)
  );
  // El rojo (abajo a la izquierda) y el azul con su luna (arriba a la izquierda)
  formas.push(circulo(polar(c, 72, 125), 7.5, "#e0604a", "#8a2a1a", 1.4));
  const p3 = polar(c, 72, 240);
  formas.push(circulo(p3, 8.5, "#4a9ae0", "#1a4a8a", 1.4), circulo(polar(p3, 13, 300), 3.2, "#e8e8f0", "#8a8aa0", 1));
  for (const g of [40, 80, 170, 200, 290, 330]) formas.push(poligono(enAro(c, 62, g, estrella4(0, 3.6, 1.3)), "#fff6a8", "#c9a020", 0.8));
  return { id: "orbita", ancho, alto, cx, cy, formas };
}

// Espectro: el aro morado con fuegos fatuos verdes alrededor y tres fantasmitas (a los lados y arriba)
// que el CSS hace flotar y parpadear
function espectro() {
  const [ancho, alto, cx, cy] = [180, 170, 90, 92];
  const c = [cx, cy];
  const formas = [arco(c, 53, 0, 360, "#2a1240", 8.5), arco(c, 53, 0, 360, "#8a4fe0", 5.5)];
  // Fuegos fatuos: llamitas verdes que salen del aro
  // Fuegos fatuos: gotas de fuego verde flotando alrededor, con la punta siempre hacia arriba y un
  // corazón más claro
  const gota = ([x, y], R) => {
    const puntos = [];
    for (let g = -25; g <= 205; g += 15) puntos.push(polar([x, y], R, g));
    puntos.push(...curva(polar([x, y], R, 205), [x + R * 0.25, y - R * 2.7], [x - R * 1.1, y - R * 1.2], 5));
    puntos.push(...curva([x + R * 0.25, y - R * 2.7], polar([x, y], R, -25), [x + R * 1.2, y - R * 1.1], 5).slice(0, -1));
    return puntos;
  };
  for (const g of [30, 65, 115, 150, 215, 325]) {
    const p = polar(c, 66, g);
    formas.push(poligono(gota(p, 4.6), "#3ee08a", "#14703a", 1.2), poligono(gota([p[0], p[1] + 1], 2), "#d8ffe8", "#3ee08a", 0.6));
  }
  // Un fantasmita: cabeza redonda, faldón con tres picos, ojos y boca
  const fantasma = ([x, y], R, giro) => {
    const contorno = [];
    for (let g = 180; g <= 360; g += 12) contorno.push(polar([x, y], R, g));
    contorno.push([x + R, y + R * 1.05], ...[[0.66, 0.75], [0.33, 1.05], [0, 0.75], [-0.33, 1.05], [-0.66, 0.75]].map(([dx, dy]) => [x + dx * R, y + dy * R]), [x - R, y + R * 1.05]);
    const gira = (p) => {
      const [gx, gy] = girar([[p[0] - x, p[1] - y]], giro)[0];
      return [x + gx, y + gy];
    };
    return [
      poligono(contorno.map(gira), "#f0e8ff", "#7a5aa8", 1.5),
      elipse(...gira([x - R * 0.36, y - R * 0.05]), R * 0.16, R * 0.24, giro, "#2a1240", "#2a1240", 0.5),
      elipse(...gira([x + R * 0.36, y - R * 0.05]), R * 0.16, R * 0.24, giro, "#2a1240", "#2a1240", 0.5),
      elipse(...gira([x, y + R * 0.4]), R * 0.2, R * 0.13, giro, "#8a4fe0", "#2a1240", 0.6)
    ].map((forma) => (forma.elipse && forma.elipse[2] < 3 ? { ...forma, sinBordar: true } : forma));
  };
  formas.push(...fantasma(polar(c, 71, 180), 12, -12), ...fantasma(polar(c, 71, 0), 12, 12), ...fantasma(polar(c, 68, 270), 10.5, 0));
  return { id: "espectro", ancho, alto, cx, cy, formas };
}

// Arcano: un círculo mágico alrededor de la foto (dos aros finos con runas entre ellos y un triángulo
// doble, como una estrella de seis puntas, por detrás) que el CSS hace girar despacio y brillar
function arcano() {
  const [ancho, alto, cx, cy] = [180, 180, 90, 90];
  const c = [cx, cy];
  const formas = [];
  for (const giro of [270, 90]) {
    const puntos = [0, 120, 240, 0].map((g) => polar(c, 80, g + giro));
    formas.push(trazo(puntos, "#3a2a8a", 3.4), trazo(puntos, "#9ad8ff", 1.6));
  }
  formas.push(arco(c, 53, 0, 360, "#2a1a6a", 8.5), arco(c, 53, 0, 360, "#6a4ae0", 5.5));
  for (const r of [64, 78]) formas.push(arco(c, r, 0, 360, "#2a1a6a", 3.2), arco(c, r, 0, 360, "#9ad8ff", 1.6));
  // Las runas: doce signos de trazos rectos entre los dos aros
  const RUNAS = [
    [[[0, -4], [0, 4]], [[0, -4], [3, -1]], [[0, 0], [3, -3]]],
    [[[-3, 4], [0, -4], [3, 4]], [[-1.5, 1], [1.5, 1]]],
    [[[-3, -4], [3, 4]], [[3, -4], [-3, 4]]],
    [[[0, -4], [0, 4]], [[-3, -2], [3, 2]]],
    [[[-3, -4], [-3, 4], [3, 4]], [[-3, 0], [2, 0]]],
    [[[0, -4], [3, 0], [0, 4], [-3, 0], [0, -4]]],
    [[[-3, -4], [3, -4], [-3, 4], [3, 4]]],
    [[[0, -4], [0, 4]], [[-3, -4], [0, -1], [3, -4]]]
  ];
  for (let k = 0; k < 12; k++) {
    const g = k * 30 + 15;
    for (const linea of RUNAS[k % RUNAS.length]) {
      const puntos = enAro(c, 71, g, linea);
      formas.push(trazo(puntos, "#2a1a6a", 2.6), trazo(puntos, "#e0f4ff", 1.2));
    }
  }
  return { id: "arcano", ancho, alto, cx, cy, formas };
}

// ---------- Los tres de después (2026-12-10): Tormenta, Arrecife y Fuegos artificiales ----------

// Un poco de azar que siempre sale igual
const azarDe = (k, n) => (Math.abs(Math.sin(k * 12.9898 + n * 78.233)) * 43758.5453) % 1;
const redondo = (v) => Math.round(v * 10) / 10;

// Tormenta: el aro gris azulado, una nube grande arriba, POR DELANTE de la foto y metida un poco en ella
// (2026-12-10: más arriba no se veía), y otra pequeña abajo a la izquierda, pegada al aro. Aparte, dos rayos que salen de la nube (tormenta-rayos.svg: el CSS los hace destellar a la
// vez que el aro) y una tira de lluvia que cae detrás de la foto (tormenta-lluvia.svg, como la nieve)
function tormenta() {
  const [ancho, alto, cx, cy] = [180, 180, 90, 98];
  const c = [cx, cy];
  // Una nube: varias bolas juntas; el contorno, desde su centro, hasta donde acaba la bola más lejana
  const nube = ([x, y], bolas, relleno, borde) => {
    const puntos = [];
    for (let k = 0; k < 120; k++) {
      const g = k * 3;
      const [dx, dy] = [Math.cos(rad(g)), Math.sin(rad(g))];
      let r = 0;
      for (const [bx, by, br] of bolas) {
        const b = bx * dx + by * dy;
        const disc = b * b - (bx * bx + by * by - br * br);
        if (disc >= 0) r = Math.max(r, b + Math.sqrt(disc));
      }
      puntos.push(polar([x, y], r, g));
    }
    return poligono(puntos, relleno, borde, 1.6);
  };
  const formas = [
    arco(c, 53, 0, 360, "#1c2240", 8.5), arco(c, 53, 0, 360, "#5a6a9a", 5.5),
    nube([46, 140], [[-12, 2, 9], [0, -5, 11], [12, 1, 9], [0, 5, 8]], "#4a5070", "#23263e")
  ];
  formas.push(...alante([
    nube([90, 46], [[-38, 6, 11], [-24, -2, 15], [-6, -12, 18], [14, -10, 17], [32, -1, 14], [44, 7, 9], [-12, 8, 13], [14, 8, 13]], "#6a7094", "#2c3050"),
    nube([84, 38], [[-10, 0, 8], [4, -4, 9], [16, 1, 6]], "#8a90b0", "#4a5070")
  ]));
  // Los rayos: un zigzag de rayo, dibujado hacia abajo, girado y puesto bajo la nube
  const RAYO = [[0, 0], [9, 0], [5, 11], [11, 11], [-3, 32], [1, 17], [-5, 17]];
  const rayo = ([x, y], giro, escala) => poligono(girar(RAYO.map(([a, b]) => [a * escala, b * escala]), giro).map(([a, b]) => [x + a, y + b]), "#ffe14d", "#a87a00", 1.4);
  const rayos = [rayo([52, 60], 22, 1.25), rayo([128, 58], -24, 1.1)];
  // La lluvia: gotas que caen desde la nube, cada una a su ritmo, y se apagan al llegar abajo (2026-12-10:
  // antes, una tira que se repetía y por fuera se difuminaba)
  const gotas = Array.from({ length: 22 }, (_, k) => {
    const [x, y] = [18 + azarDe(k, 1) * 150, 62 + azarDe(k, 2) * 46];
    return {
      clase: "gota",
      estilo: `animation-duration: ${redondo(0.8 + azarDe(k, 3) * 0.5)}s; animation-delay: ${redondo(-azarDe(k, 4) * 1.3)}s`,
      formas: [elipse(x, y, 1.1, 3.8, 14, "#a8d8ff", "#3a6a9a", 0.7)]
    };
  });
  const css = `.gota { animation: cae 1s linear infinite; }
    @keyframes cae { 0% { transform: translate(0, 0); opacity: 0; } 12% { opacity: 1; } 78% { opacity: 1; } 100% { transform: translate(-14px, 60px); opacity: 0; } }
    @media (prefers-reduced-motion: reduce) { .gota { animation: none; } }`;
  return { id: "tormenta", ancho, alto, cx, cy, formas, rayos: { ancho, alto, formas: rayos }, lluvia: { ancho, alto, grupos: gotas, css } };
}

// Arrecife: el aro turquesa, abajo un banco de arena con corales, algas, una anémona y una estrella de mar;
// aparte, tres peces (arrecife-peces.svg, que el CSS hace dar vueltas alrededor de la foto, por delante) y
// burbujas que suben (arrecife-burbujas.svg, cada una a su ritmo).
// 2026-12-10: lo de abajo, más arriba y más junto (el lienzo, 16 más bajo): en el chat (la foto pequeña en su
// tarjeta) se salía de la tarjeta. Ahora llega como mucho al 28 % de la foto por debajo de ella (con el canto)
function arrecife() {
  const [ancho, alto, cx, cy] = [180, 164, 90, 86];
  const c = [cx, cy];
  // Nada de suelo (2026-12-17, pedido): todo nace del propio aro y lo abraza, más espeso por abajo
  const formas = [];
  // Algas: salen del aro y lo siguen, ondeando, hacia arriba (lado: 1, por la izquierda; -1, por la derecha)
  const alga = (g, lado, abre, aleja, [color, borde], fase = 0) => {
    const puntos = alisar(Array.from({ length: 10 }, (_, k) => polar(c, 55 + (aleja * k) / 9 + (k ? 3.6 : 0) * Math.sin(k * 1.35 + fase), g + (lado * abre * k) / 9)), 2);
    return [trazo(puntos, borde, 6.4), trazo(puntos, color, 3.8)];
  };
  const VERDE = ["#4ec25a", "#1f6a2a"];
  const LIMA = ["#a2d84a", "#4a7414"];
  formas.push(...alga(150, 1, 62, 11, VERDE), ...alga(164, 1, 34, 13, LIMA, 1), ...alga(36, -1, 58, 11, VERDE, 2), ...alga(20, -1, 34, 13, LIMA));
  // Una pieza dibujada hacia fuera (y negativa = hacia fuera), puesta en el ángulo g del aro
  const pon = (g, puntos, e = 1) => enAro(c, 53, g, puntos.map(([x, y]) => [x * e, y * e]));
  const coral = (g, e, color, borde, puntas) => {
    const ramas = [[[0, 2], [0, -7], [4, -13], [3, -19]], [[0, -5], [-6, -10], [-8, -17]], [[1, -8], [10, -11], [12, -17]], [[-6, -10], [-13, -12]]].map((rama) => pon(g, alisar(rama, 1), e));
    return [...ramas.map((rama) => trazo(rama, borde, 7.4 * e)), ...ramas.map((rama) => trazo(rama, color, 4.4 * e)), ...ramas.map((rama) => circulo(rama[rama.length - 1], 2.9 * e, puntas, borde, 1))];
  };
  const anemona = (g, e) => [
    ...[-64, -42, -21, 0, 21, 42, 64].flatMap((giro, k) => {
      const brazo = pon(g, girar(alisar([[0, -2], [k % 2 ? 2 : -2, -8], [k % 2 ? -1.5 : 1.5, -14]], 2), giro), e);
      return [trazo(brazo, "#7a2a98", 5 * e), trazo(brazo, "#dc8cf2", 2.8 * e), circulo(brazo[brazo.length - 1], 2.2 * e, "#ffd6ff", "#7a2a98", 0.9)];
    }),
    poligono(suave(pon(g, [[-9, 3], [-8, -4], [0, -6], [8, -4], [9, 3], [0, 5]], e), 1), "#b05ad0", "#6a2a88", 1.4)
  ];
  const esponja = (g, e) => [[-6, 12, 3.6], [6.4, 10, 3.4], [0, 17, 4.2]].flatMap(([x, largo, r]) => {
    const [a, b] = [pon(g, [[x * 0.7, 2]], e)[0], pon(g, [[x, -largo]], e)[0]];
    return [trazo([a, b], "#a85408", (r * 2 + 2.6) * e), trazo([a, b], "#ffa63c", r * 2 * e), quieta(elipse(b[0], b[1], r * e * 0.9, r * e * 0.62, g + 90, "#7a3a04", "#a85408", 1))];
  });
  formas.push(...coral(124, 1, "#ff7a8a", "#a8304a", "#ffc4cc"), ...coral(16, 0.72, "#ff7a8a", "#a8304a", "#ffc4cc"), ...esponja(58, 0.95), ...anemona(38, 0.95), ...coral(80, 0.82, "#ffd24a", "#9a6a08", "#fff0b0"), ...anemona(146, 0.8), ...esponja(103, 0.82), ...coral(172, 0.66, "#ffd24a", "#9a6a08", "#fff0b0"));
  formas.push(arco(c, 53, 0, 360, "#0e4a6a", 8.8), arco(c, 53, 0, 360, "#2fb8c8", 5.8));
  // Delante, mordiendo el aro: la estrella de mar, una concha y piedrecitas
  const estrella = suave(estrellaEn(polar(c, 53, 92), 10.5, 8, 0.5), 1);
  const [vx, vy] = polar(c, 53, 64);
  const concha = [poligono(suave([[-7.4, -1], [-5.4, -6.6], [0, -8.4], [5.4, -6.6], [7.4, -1], [2.4, 5.4], [-2.4, 5.4]], 1).map(([x, y]) => [vx + x, vy + y]), "#ffd9e6", "#a84a72", 1.4), ...[-3.6, 0, 3.6].map((x) => quieta(trazo([[vx + x, vy - 5.6], [vx + x * 0.3, vy + 3.6]], "#d8789c", 1.1)))];
  const piedra = (g, r, color) => circulo(polar(c, 53, g), r, color, mezcla(color, "#000000", 0.5), 1.2);
  formas.push(...alante([
    piedra(112, 4.6, "#9ab4c0"), piedra(121, 3.4, "#c2d4dc"), piedra(48, 3.8, "#9ab4c0"), piedra(136, 4, "#ffb0bc"), piedra(30, 3, "#d8a8ec"),
    poligono(estrella, "#ff9a3a", "#a8480e", 1.5), ...[0, 72, 144, 216, 288].map((g) => quieta(circulo(polar(polar(c, 53, 92), 4.6, g - 82), 0.9, "#ffe0a8", "#ffe0a8", 0.1))), ...concha
  ]));
  // Los peces, en su propio lienzo (centrado en la foto, para girar alrededor de ella)
  const P = [90, 90];
  const pez = (g, cuerpo, borde, cola, raya) => {
    const [x, y] = polar(P, 70, g);
    const mira = g + 90; // hacia donde van al girar
    const E = 1.35; // de grande
    const pon = (puntos) => girar(puntos.map(([a, b]) => [a * E, b * E]), mira).map(([a, b]) => [x + a, y + b]);
    const piezas = [
      poligono(pon([[-5, 0], [-12, -5.5], [-10.5, 0], [-12, 5.5]]), cola, borde, 1.3),
      elipse(x, y, 8 * E, 4.8 * E, mira, cuerpo, borde, 1.4)
    ];
    if (raya) piezas.push(poligono(pon([[0.4, -4.6], [2.6, -4.4], [2.6, 4.4], [0.4, 4.6]]), "#ffffff", borde, 0.9));
    piezas.push({ ...circulo(pon([[4.2, -1.2]])[0], 1.4, "#1a1a1a", "#1a1a1a", 0.4), sinBordar: true });
    return piezas;
  };
  const peces = [
    ...pez(300, "#ff8a2a", "#a8480a", "#ff8a2a", true),
    ...pez(60, "#3a7ae0", "#14408a", "#ffd23a", false),
    ...pez(180, "#ffd23a", "#a8860a", "#ffd23a", false)
  ];
  // Las burbujas: salen de abajo, por los lados de la foto, suben meciéndose y se deshacen, cada una a su
  // ritmo (2026-12-10: antes, una tira que se repetía y por fuera se difuminaba)
  const burbujas = Array.from({ length: 12 }, (_, k) => {
    const lado = k % 2 ? 1 : -1;
    const [x, y] = [90 + lado * (56 + azarDe(k, 1) * 22), 118 + azarDe(k, 2) * 24];
    const r = 1.6 + azarDe(k, 3) * 2.2;
    return {
      clase: "burbuja",
      estilo: `animation-duration: ${redondo(3.2 + azarDe(k, 4) * 2)}s; animation-delay: ${redondo(-azarDe(k, 5) * 5)}s`,
      formas: [circulo([x, y], r, "#d8f6ff", "#4aa8c8", 0.8), { ...circulo([x - r * 0.35, y - r * 0.35], r * 0.3, "#ffffff", "#ffffff", 0.2), sinBordar: true }]
    };
  });
  const css = `.burbuja { animation: sube 4s ease-in-out infinite; }
    @keyframes sube { 0% { transform: translate(0, 0); opacity: 0; } 12% { opacity: 1; } 35% { transform: translate(4px, -30px); } 65% { transform: translate(-3px, -62px); } 82% { opacity: 1; } 100% { transform: translate(2px, -90px); opacity: 0; } }
    @media (prefers-reduced-motion: reduce) { .burbuja { animation: none; } }`;
  return { id: "arrecife", ancho, alto, cx, cy, formas, peces: { ancho: 180, alto: 180, cx: 90, cy: 90, formas: peces }, burbujas: { ancho, alto, grupos: burbujas, css } };
}

// Noche de fuegos: el aro de noche con estrellitas (quieto, fuegos.svg) y cuatro fuegos alrededor (fuegos-
// estallidos.svg), que se animan por dentro, suaves: el cohete sube, estalla y se abre desde su centro y las
// chispas caen y se apagan. Los cuatro, a 0,4 s uno de otro (2026-12-10: antes, fotogramas a saltos)
function fuegos() {
  const [ancho, alto, cx, cy] = [180, 180, 90, 92];
  const c = [cx, cy];
  const base = [arco(c, 53, 0, 360, "#141838", 8.5), arco(c, 53, 0, 360, "#3a3f8f", 5.5)];
  for (const g of [100, 200, 280, 345, 60]) base.push(poligono(enAro(c, 62, g, estrella4(0, 3.2, 1.2)), "#fff6a8", "#c9a020", 0.8));
  const FUEGOS = [[230, 74, "#ff5aa8", "#8a1a50"], [312, 75, "#ffd23a", "#a87a00"], [22, 74, "#5ad8ff", "#1a6a9a"], [150, 74, "#8aff6a", "#2a8a1a"]];
  const linea = (puntos, color, oscuro, grueso) => [trazo(puntos, oscuro, grueso + 1.6), trazo(puntos, color, grueso)];
  const grupos = FUEGOS.flatMap(([g, r, color, oscuro], k) => {
    const [x, y] = polar(c, r, g);
    const estilo = `transform-origin: ${redondo(x)}px ${redondo(y)}px; animation-delay: ${redondo(-k * 0.4)}s`;
    return [
      { clase: "cohete", estilo, formas: [...linea([[x, y + 10], [x, y + 2]], color, oscuro, 1.5), circulo([x, y], 1.9, "#fff6d0", oscuro, 0.9)] },
      {
        clase: "estallido", estilo,
        formas: [
          ...Array.from({ length: 12 }, (_, j) => linea([polar([x, y], 5, j * 30), polar([x, y], 13, j * 30)], color, oscuro, 1.6)).flat(),
          ...Array.from({ length: 12 }, (_, j) => circulo(polar([x, y], 15.5, j * 30), 1.7, "#fff6d0", oscuro, 0.8))
        ]
      },
      { clase: "chispas", estilo, formas: Array.from({ length: 12 }, (_, j) => circulo(polar([x, y], 17, j * 30 + 15), 1.5, j % 2 ? "#fff6d0" : color, oscuro, 0.7)) }
    ];
  });
  const css = `.cohete { animation: cohete 1.6s linear infinite; }
    .estallido { animation: estallido 1.6s ease-out infinite; }
    .chispas { animation: chispas 1.6s ease-in infinite; }
    @keyframes cohete { 0% { transform: translateY(20px); opacity: 0; } 4% { opacity: 1; } 22% { transform: translateY(0); opacity: 1; } 25%, 100% { transform: translateY(0); opacity: 0; } }
    @keyframes estallido { 0%, 22% { transform: scale(0.1); opacity: 0; } 26% { transform: scale(0.3); opacity: 1; } 50% { transform: scale(1); opacity: 1; } 62%, 100% { transform: scale(1.12); opacity: 0; } }
    @keyframes chispas { 0%, 50% { transform: translateY(0); opacity: 0; } 56% { opacity: 1; } 92%, 100% { transform: translateY(8px); opacity: 0; } }
    @media (prefers-reduced-motion: reduce) { .cohete, .chispas { display: none; } .estallido { animation: none; } }`;
  return { id: "fuegos", ancho, alto, cx, cy, formas: base, estallidos: { ancho, alto, grupos, css } };
}

// ---------- Los cinco de 2026-12-16: Rosquilla y Lacito (quietos) y ¡Atrapado!, Corona navideña y Kraken ----------

// Una estrella de cinco puntas (la de arriba, recta) y un lazo con sus dos colas, puestos donde toque
const estrella5 = (centro, R, giro = 0) => Array.from({ length: 10 }, (_, k) => polar(centro, k % 2 ? R * 0.46 : R, -90 + giro + k * 36));
function lazo([x, y], escala, giro, relleno, borde) {
  const sitio = (puntos) => girar(puntos.map(([a, b]) => [a * escala, b * escala]), giro).map(([a, b]) => [x + a, y + b]);
  const orejas = [[2, -4], ...curva([2, -4], [25, -16], [11, -18]), ...curva([25, -16], [27, 9], [35, -5]), ...curva([27, 9], [2, 5], [15, 14])];
  const cola = [[0, 3], [19, 17], [12.5, 18.5], [11, 25], [-2, 8]];
  const otro = (puntos) => puntos.map(([a, b]) => [-a, b]);
  return [
    ...[cola, otro(cola), orejas, otro(orejas)].map((puntos) => poligono(sitio(puntos), relleno, borde, 1.6)),
    // El pliegue de cada oreja, y el nudo
    ...[[[7, -1], [17, -4]], [[7, 2], [16, 3.5]]].flatMap((pliegue) => [trazo(sitio(pliegue), borde, 1.3), trazo(sitio(otro(pliegue)), borde, 1.3)]),
    elipse(x, y, 5.4 * escala, 6.6 * escala, giro, relleno, borde, 1.6)
  ];
}

// Rosquilla: el marco ES una rosquilla, con su glaseado rosa de borde ondulado, sus fideos de colores y un
// mordisco arriba a la derecha. 2026-12-16 (pedido: se salía demasiado): más pequeña; a cambio, el glaseado de
// dentro va por DELANTE, encima del borde de la foto
function rosquilla() {
  const [ancho, alto, cx, cy] = [132, 132, 66, 66];
  const c = [cx, cy];
  const MORDISCO = [309, 321, 333].map((g) => polar([0, 0], 65.5, g));
  // Hasta dónde llega el mordisco en ese ángulo: lo más cerca que corta alguna de sus tres dentelladas
  const hasta = (g, radio, mas) => {
    const [dx, dy] = polar([0, 0], 1, g);
    return MORDISCO.reduce((r, [px, py]) => {
      const b = px * dx + py * dy;
      const disc = b * b - (px * px + py * py - (7 + mas) ** 2);
      return b < 0 || disc < 0 ? r : Math.min(r, b - Math.sqrt(disc));
    }, radio);
  };
  const capa = (radio, mas, relleno, borde) => poligono(Array.from({ length: 180 }, (_, k) => polar(c, hasta(k * 2, radio(k * 2), mas), k * 2)), relleno, borde, 1.6);
  const formas = [
    capa(() => 64, 0, "#e8b262", "#8a5a20"),
    capa((g) => 57.8 + 1.5 * Math.sin(rad(g * 9)) + 0.9 * Math.sin(rad(g * 5 + 40)), 1.6, "#ff8fc0", "#b8406e"),
    ...alante([{ ...arco(c, 44.6, 0, 360, "#b8406e", 2.6), sinBordar: true }, { ...arco(c, 48.6, 0, 360, "#ff8fc0", 6.6), bordado: { giro: 45, costura: null, hilo: "#ffffff" } }])
  ];
  const COLORES = [["#ffffff", "#b8406e"], ["#ffe14d", "#a87a00"], ["#6fd0ff", "#1f6a9a"], ["#8be070", "#2f7a2a"], ["#b78aff", "#5a2fa8"]];
  for (let k = 0; k < 24; k++) {
    const g = k * 15 + 4;
    const fuera = k % 2 === 1;
    if (fuera && g > 296 && g < 346) continue;
    const [x, y] = polar(c, fuera ? 53.8 : 49, g);
    const giro = g + 35 + azarDe(k, 3) * 110;
    const [relleno, borde] = COLORES[(k * 2) % 5];
    formas.push({ ...capsula(polar([x, y], 1.9, giro), polar([x, y], 1.9, giro + 180), 1.45, relleno, borde, 0.8), sinBordar: true, delante: true });
  }
  return { id: "rosquilla", color: "#ff8fc0", oscuro: null, ancho, alto, cx, cy, formas };
}

// Lacito: un aro rosa con puntilla blanca alrededor y, arriba a la derecha, un lazo grande por DELANTE de la foto
function lacito() {
  const [ancho, alto, cx, cy] = [160, 160, 78, 82];
  const c = [cx, cy];
  const formas = Array.from({ length: 24 }, (_, k) => circulo(polar(c, 60.5, k * 15), 7, "#ffffff", "#c77a9c", 1.3));
  formas.push(arco(c, 54, 0, 360, "#a8326a", 10), arco(c, 54, 0, 360, "#ff9ec8", 7));
  formas.push(...alante(lazo(polar(c, 54, 311), 0.98, 33, "#ff4f86", "#9a1648")));
  return { id: "lacito", color: "#ff9ec8", oscuro: "#a8326a", ancho, alto, cx, cy, formas };
}

// ¡Atrapado!: una Poké Ball con la foto de botón: media roja, media blanca, la banda y el aro negros. Se sacude tres
// veces y, al final, saltan tres estrellas, como al capturar. 2026-12-16 (pedido: se salía mucho): más pequeña, y
// entera por delante de la foto, comiéndole el borde; así la bola y las estrellas van en el mismo dibujo, a la vez
function atrapado() {
  const [ancho, alto, cx, cy] = [156, 156, 78, 78];
  const c = [cx, cy];
  const R = 65;
  const DENTRO = 48;
  const medio = (desde) => [
    ...Array.from({ length: 46 }, (_, k) => polar(c, R, desde + k * 4)),
    ...Array.from({ length: 46 }, (_, k) => polar(c, DENTRO, desde + 180 - k * 4))
  ];
  const bola = [
    poligono(medio(0), "#f7f3ee", "#5c5660", 2),
    poligono(medio(180), "#e8382e", "#74100c", 2)
  ];
  for (const lado of [-1, 1]) {
    const x = (dy) => cx + lado * Math.sqrt(R * R - dy * dy);
    bola.push(poligono([[cx + lado * 49, cy - 5.5], [x(5.5), cy - 5.5], [cx + lado * R, cy], [x(5.5), cy + 5.5], [cx + lado * 49, cy + 5.5]], "#34313c", "#121016", 1.8));
  }
  bola.push(arco(c, 48, 0, 360, "#121016", 9.4), arco(c, 48, 0, 360, "#34313c", 6.4));
  const estrellas = [[228, 64, 7.5, -14], [270, 66, 9.5, 0], [312, 64, 7.5, 14]].map(([g, r, tam, giro]) => poligono(estrella5(polar(c, r, g), tam, giro), "#ffe14d", "#a87a00", 1.6));
  const css = `.bola { transform-origin: ${cx}px ${cy}px; animation: sacude 4.2s ease-in-out infinite; }
    .estrellas { transform-origin: ${cx}px ${cy}px; animation: saltan 4.2s ease-out infinite; }
    @keyframes sacude {
      0%, 8%, 22%, 30%, 44%, 52%, 66%, 100% { transform: rotate(0deg); filter: none; }
      12%, 34%, 56% { transform: rotate(-15deg); }
      17%, 39%, 61% { transform: rotate(12deg); }
      70% { filter: brightness(0.6); }
      76% { filter: none; }
    }
    @keyframes saltan {
      0%, 71% { transform: scale(0.6); opacity: 0; }
      78% { transform: scale(1.06); opacity: 1; }
      83%, 94% { transform: scale(1); opacity: 1; }
      100% { transform: scale(1); opacity: 0; }
    }
    @media (prefers-reduced-motion: reduce) { .bola, .estrellas { animation: none; } }`;
  return { id: "atrapado", ancho, alto, cx, cy, css, grupos: [{ clase: "bola", estilo: "", formas: bola }, { clase: "estrellas", estilo: "", formas: estrellas }] };
}

// ---------- La segunda tanda de 2026-12-16: Girasol (quieto), Gatito, Ojo de buey y Vinilo ----------
// Pegados a la foto: lo que no cabe por fuera, por delante, encima de su borde

// Girasol: el marco ES un girasol, con la foto en medio: dos filas de pétalos y, encima del borde de la foto, el
// aro de pipas
function girasol() {
  const [ancho, alto, cx, cy] = [142, 142, 71, 71];
  const c = [cx, cy];
  const petalo = (g, largo, w, relleno, borde) => poligono(enAro(c, 51, g, alisar([[-w * 0.6, 2], [-w, -largo * 0.45], [-w * 0.55, -largo * 0.82], [0, -largo], [w * 0.55, -largo * 0.82], [w, -largo * 0.45], [w * 0.6, 2]], 2)), relleno, borde, 1.4);
  const formas = [
    ...Array.from({ length: 18 }, (_, k) => petalo(k * 20 + 10, 18, 7.6, "#f2a21c", "#8a4f08")),
    ...Array.from({ length: 18 }, (_, k) => petalo(k * 20, 16.5, 6.6, "#ffd23a", "#a86f08"))
  ];
  const pipas = [[46.2, 0], [51.8, 5]].flatMap(([r, desfase]) => Array.from({ length: 36 }, (_, k) => ({ ...elipse(...polar(c, r, k * 10 + desfase), 1.7, 1.15, k * 10 + desfase, "#d89a48", "#3a1f0a", 0.5), sinBordar: true })));
  formas.push(...alante([arco(c, 49, 0, 360, "#3a1f0a", 12.5), arco(c, 49, 0, 360, "#7a4a1e", 9.5), ...pipas]));
  return { id: "girasol", color: "#7a4a1e", oscuro: null, ancho, alto, cx, cy, formas };
}

// Gatito: el aro de pelo naranja con sus rayas, las orejas (que se mueven), la cola (que se balancea) y las dos
// patitas apoyadas en el borde de la foto, amasando por turnos. Orejas y cola, detrás (gatito.svg); lo demás, delante
function gatito() {
  const [ancho, alto, cx, cy] = [156, 148, 76, 82];
  const c = [cx, cy];
  const [PELO, BORDE, RAYA, ROSA, BLANCO, GRIS] = ["#f4a552", "#8a4514", "#c96a20", "#ffb3ac", "#fff5e8", "#9a7350"];
  const oreja = (g, lado, clase) => {
    const punta = alisar([[-21, 8], [-15, -11], [lado * 4, -29], [15, -11], [21, 8]], 2);
    const dentro = alisar([[-12, 2], [-8.5, -10], [lado * 3, -21], [8.5, -10], [12, 2]], 2);
    const [x, y] = polar(c, 52, g);
    return { clase, estilo: `transform-origin: ${redondo(x)}px ${redondo(y)}px`, formas: [poligono(enAro(c, 49, g, punta), PELO, BORDE, 1.8), poligono(enAro(c, 49, g, dentro), ROSA, "#c2605a", 1.2)] };
  };
  const cola = alisar([polar(c, 50, 58), polar(c, 62, 44), polar(c, 67, 26), polar(c, 63, 10), polar(c, 65, -4), polar(c, 72, -10)], 3);
  const punta = cola.slice(Math.round(cola.length * 0.78));
  const base = polar(c, 52, 55);
  const detras = [
    { clase: "cola", estilo: `transform-origin: ${redondo(base[0])}px ${redondo(base[1])}px`, formas: [trazo(cola, BORDE, 10.5), trazo(cola, PELO, 7.4), trazo(punta, BLANCO, 7.4)] },
    oreja(235, -1, "oreja"),
    oreja(305, 1, "oreja2")
  ];
  const rayas = [258, 270, 282].map((g, k) => [polar(c, 46.8, g), polar(c, k === 1 ? 55 : 53.5, g)]).concat([[173, 1], [186, 1], [-6, 1], [7, 1]].map(([g]) => [polar(c, 49, g), polar(c, 55, g)]));
  const aro = { clase: "aro", estilo: "", formas: [arco(c, 50.5, 0, 360, BORDE, 12), arco(c, 50.5, 0, 360, PELO, 9), ...rayas.map((puntos) => ({ ...trazo(puntos, RAYA, 3.6), sinBordar: true }))] };
  const patita = (g, clase) => {
    const [x, y] = polar(c, 49, g);
    return { clase, estilo: "", formas: [elipse(x, y, 11, 9, 0, BLANCO, GRIS, 1.7), ...[-3.6, 3.6].map((dx) => trazo([[x + dx, y - 7.6], [x + dx, y - 3]], GRIS, 1.5))] };
  };
  const css = `.cola { animation: cola 2.6s ease-in-out infinite alternate; }
    .oreja { animation: oreja 3.8s ease-in-out infinite; }
    .oreja2 { animation: oreja2 3.8s ease-in-out -1.5s infinite; }
    .pata { animation: amasa 1.5s ease-in-out infinite; }
    .pata2 { animation: amasa 1.5s ease-in-out -0.75s infinite; }
    @keyframes cola { from { transform: rotate(-7deg); } to { transform: rotate(6deg); } }
    @keyframes oreja { 0%, 78%, 100% { transform: rotate(0deg); } 84% { transform: rotate(-11deg); } 90% { transform: rotate(4deg); } }
    @keyframes oreja2 { 0%, 78%, 100% { transform: rotate(0deg); } 84% { transform: rotate(11deg); } 90% { transform: rotate(-4deg); } }
    @keyframes amasa { 0%, 55%, 100% { transform: translateY(0); } 28% { transform: translateY(-5px); } }
    @media (prefers-reduced-motion: reduce) { .cola, .oreja, .oreja2, .pata, .pata2 { animation: none; } }`;
  return { id: "gatito", ancho, alto, cx, cy, detras: { ancho, alto, css, grupos: detras }, delante: { ancho, alto, css, grupos: [aro, patita(112, "pata"), patita(68, "pata2")] } };
}

// Ojo de buey: la ventana redonda de un barco, de latón con sus tornillos, la bisagra y el cierre; dentro, por
// delante de la foto, el agua que se mece, un pez que va y viene y burbujas. Todo se mueve dentro del SVG
function ojodebuey() {
  const [ancho, alto, cx, cy] = [144, 136, 72, 68];
  const c = [cx, cy];
  const [LATON, BORDE, CLARO] = ["#dca640", "#6a4510", "#ffe29a"];
  // El agua: lo de abajo del círculo, con la superficie en ondas; se mece girando (así no se sale nunca del círculo)
  const agua = (nivel, onda, fase, color, borde) => {
    const arriba = [];
    for (let x = -47; x <= 47; x += 2) {
      const y = nivel + onda * Math.sin(x / 6.5 + fase);
      if (Math.hypot(x, y) < 47.5) arriba.push([cx + x, cy + y]);
    }
    const [a0, a1] = [arriba[0], arriba[arriba.length - 1]].map(([x, y]) => (Math.atan2(y - cy, x - cx) * 180) / Math.PI);
    const abajo = [];
    for (let g = a1; g < a0; g += 4) abajo.push(polar(c, 47.5, g));
    return [{ ...poligono([...arriba, ...abajo], color, color, 0.4), sinBordar: true }, { ...trazo(arriba, borde, 1.8), sinBordar: true }];
  };
  const [px, py] = [cx, cy + 32];
  const pez = [
    poligono(alisar([[px + 4, py], [px + 11, py - 5], [px + 9.5, py], [px + 11, py + 5], [px + 4, py]], 1), "#ff8a3a", "#8a3408", 1.2),
    elipse(px, py, 7, 4.6, 0, "#ff8a3a", "#8a3408", 1.3),
    { ...trazo([[px + 1, py - 3.6], [px + 1, py + 3.6]], "#ffffff", 2), sinBordar: true },
    { ...circulo([px - 4, py - 1], 1.1, "#2a1408", "#2a1408", 0.2), sinBordar: true }
  ];
  const burbujas = [[-16, 1.9, 0], [8, 2.5, -1.3], [21, 1.7, -2.2]].map(([x, r, retraso]) => ({
    clase: "burbuja", estilo: `animation-delay: ${retraso}s`, formas: [{ ...circulo([cx + x, cy + 41], r, "#e8f8ff", "#3f9bd8", 0.9), sinBordar: true }]
  }));
  const tornillos = Array.from({ length: 8 }, (_, k) => {
    const p = polar(c, 53.5, k * 45 + 22.5);
    const giro = k * 67;
    return [circulo(p, 3.9, CLARO, BORDE, 1.3), { ...trazo([polar(p, 2.2, giro), polar(p, 2.2, giro + 180)], BORDE, 1.2), sinBordar: true }];
  }).flat();
  const ventana = [
    capsula(polar(c, 63.5, 171), polar(c, 63.5, 189), 3.8, LATON, BORDE, 1.6),
    poligono([[cx + 58, cy - 4.5], [cx + 66, cy - 3.5], [cx + 66, cy + 3.5], [cx + 58, cy + 4.5]], LATON, BORDE, 1.6),
    circulo([cx + 66.5, cy], 4.2, CLARO, BORDE, 1.5),
    arco(c, 53.5, 0, 360, BORDE, 17), arco(c, 53.5, 0, 360, LATON, 14), { ...arco(c, 46.6, 0, 360, CLARO, 1.8), sinBordar: true },
    ...tornillos
  ];
  const css = `.agua, .agua2 { transform-origin: ${cx}px ${cy}px; animation: mece 4.4s ease-in-out infinite alternate; }
    .agua { opacity: 0.55; }
    .agua2 { opacity: 0.5; animation: mece2 3.6s ease-in-out infinite alternate; }
    .pez { transform-origin: ${px}px ${py}px; animation: nada 11s linear infinite; }
    .burbuja { opacity: 0; animation: sube 3.4s ease-in infinite; }
    @keyframes mece { from { transform: rotate(-6deg); } to { transform: rotate(6deg); } }
    @keyframes mece2 { from { transform: rotate(5deg); } to { transform: rotate(-7deg); } }
    @keyframes nada {
      0% { transform: translateX(50px); }
      46% { transform: translateX(-50px); }
      46.01% { transform: translateX(-50px) scaleX(-1); }
      92% { transform: translateX(50px) scaleX(-1); }
      92.01%, 100% { transform: translateX(50px); }
    }
    @keyframes sube { 0% { transform: translateY(0); opacity: 0; } 15%, 80% { opacity: 1; } 100% { transform: translateY(-20px); opacity: 0; } }
    @media (prefers-reduced-motion: reduce) { .agua, .agua2, .pez, .burbuja { animation: none; } }`;
  return {
    id: "ojodebuey", ancho, alto, cx, cy, css,
    grupos: [
      { clase: "agua", estilo: "", formas: agua(17, 2.4, 0, "#2f8fd6", "#bfe9ff") },
      { clase: "pez", estilo: "", formas: pez },
      ...burbujas,
      { clase: "agua2", estilo: "", formas: agua(21.5, 2.2, 2, "#5cc0f0", "#ffffff") },
      { clase: "ventana", estilo: "", formas: ventana }
    ]
  };
}

// Vinilo: la foto es la galleta de un disco que gira (los reflejos y las marcas de la galleta dan la vuelta), con el
// brazo del tocadiscos encima y notas que salen. Todo por delante de la foto: el disco, en un dibujo (vinilo-disco.svg)
// que gira el CSS de la web, y encima la costura (quieta), el brazo y las notas, que se mueven dentro del suyo
// (vinilo.svg). En el disco no va nada fino que no sea redondo (ni el rayado del hilo ni puntadas): al girar, esas
// rayitas avanzan media raya por fotograma y parece que va a saltos. Los surcos, enteros, no se notan girar
function vinilo() {
  const [ancho, alto, cx, cy] = [156, 146, 78, 78];
  const c = [cx, cy];
  const pasos = 13;
  const sector = (g, abre, r0, r1, color) => ({ ...poligono([...Array.from({ length: pasos }, (_, k) => polar(c, r1, g - abre + (2 * abre * k) / (pasos - 1))), ...Array.from({ length: pasos }, (_, k) => polar(c, r0, g + (abre - (2 * abre * k) / (pasos - 1)) * 0.8))], color, color, 0.3), sinBordar: true });
  // El brillo: dos abanicos enfrentados, con el centro más claro, como la luz en un disco de verdad
  const brillo = (g) => [sector(g, 27, 50.5, 65, "#3a3444"), sector(g, 16, 50.5, 65, "#564d66"), sector(g, 5.5, 50.5, 65, "#7d7290")];
  const disco = [
    arco(c, 56.5, 0, 360, "#0b090d", 20), arco(c, 56.5, 0, 360, "#26212d", 17),
    ...brillo(40), ...brillo(220),
    ...[52.2, 55, 57.8, 60.6, 63.4].map((r) => arco(c, r, 0, 360, "#16121b", 0.8)),
    arco(c, 47, 0, 360, "#6e0c1e", 6.6), arco(c, 47, 0, 360, "#f0405c", 4.4),
    ...[[0, 46], [90, 18], [180, 46], [270, 18]].map(([g, largo]) => arco(c, 47, g - largo / 2, g + largo / 2, "#ffe9c0", 2))
  ].map((forma) => ({ ...forma, sinBordar: true }));
  const costura = [{ ...arco(c, 64.4, 0, 360, "#a89cc4", 0.9), discontinuo: true }];
  const pivote = polar(c, 63, 317);
  const codo = [cx + 60, cy - 12];
  const aguja = polar(c, 55, 20);
  const brazo = [
    trazo([pivote, codo, aguja], "#3a3446", 6), { ...trazo([pivote, codo, aguja], "#e6e2f0", 3.2), sinBordar: true },
    poligono(girar([[-3.6, -5], [3.6, -5], [3, 6], [-3, 6]], 24).map(([x, y]) => [x + aguja[0], y + aguja[1]]), "#ffc93a", "#7a5408", 1.4),
    circulo(pivote, 8.4, "#cfc9dc", "#3a3446", 1.7), circulo(pivote, 3.4, "#f0405c", "#6e0c1e", 1.2)
  ];
  const nota = ([x, y], color, borde, retraso, clase) => ({
    clase, estilo: `animation-delay: ${retraso}s`,
    formas: [trazo([[x + 3.4, y], [x + 3.4, y - 13]], borde, 3.4), poligono(alisar([[x + 2, y - 14.5], [x + 10.5, y - 10.5], [x + 9.5, y - 4], [x + 8, y - 8], [x + 2, y - 9.5]], 1), color, borde, 1.2), { ...trazo([[x + 3.4, y], [x + 3.4, y - 12.4]], color, 1.5), sinBordar: true }, elipse(x, y, 4.8, 3.8, -18, color, borde, 1.4)]
  });
  const css = `.brazo { transform-origin: ${redondo(pivote[0])}px ${redondo(pivote[1])}px; animation: brazo 5s ease-in-out infinite; }
    .nota { opacity: 0; animation: nota 3.6s ease-out infinite; }
    @keyframes brazo { 0%, 100% { transform: rotate(-1deg); } 50% { transform: rotate(1.6deg); } }
    @keyframes nota {
      0% { transform: translate(8px, 10px) rotate(8deg); opacity: 0; }
      20%, 62% { opacity: 1; }
      50% { transform: translate(-2px, -2px) rotate(-8deg); }
      100% { transform: translate(-5px, -11px) rotate(6deg); opacity: 0; }
    }
    @media (prefers-reduced-motion: reduce) { .brazo, .nota { animation: none; } .nota { opacity: 1; } }`;
  return {
    id: "vinilo", ancho, alto, cx, cy, css,
    // (aparte y centrado en la foto: lo gira el CSS de la web, en la tarjeta gráfica, a todos los fotogramas)
    disco: { id: "vinilo-disco", ancho: 136, alto: 136, cx: 68, cy: 68, grupos: [{ clase: "disco", estilo: "", formas: mover(disco, 68 - cx, 68 - cy) }] },
    grupos: [{ clase: "costura", estilo: "", formas: costura }, { clase: "brazo", estilo: "", formas: brazo }, nota(polar(c, 64, 198), "#ff7aa8", "#8a1a4a", 0, "nota"), nota(polar(c, 60, 238), "#5ad0ff", "#14608a", -1.8, "nota")]
  };
}

// Corona navideña: una corona de abeto con bolas rojas y doradas, la estrella arriba y un lazo rojo abajo, los dos
// por delante de la foto; aparte, las luces (navidad-luces.svg), que se encienden por turnos dentro del SVG
function navidad() {
  const [ancho, alto, cx, cy] = [170, 170, 85, 88];
  const c = [cx, cy];
  const formas = [arco(c, 58, 0, 360, "#0f3d1c", 18)];
  // Las ramitas: hojas en punta, tumbadas a lo largo del aro, las de detrás hacia fuera y las de delante más juntas
  const hoja = (g, r, inclina, largo, w, relleno) => {
    const [x, y] = polar(c, r, g);
    return poligono(girar([[0, -w], [largo * 0.55, -w * 0.8], [largo, 0], [largo * 0.55, w * 0.8], [0, w]], g + 90 + inclina).map(([a, b]) => [x + a, y + b]), relleno, "#0f3d1c", 1.1);
  };
  for (let k = 0; k < 26; k++) formas.push(hoja((k * 360) / 26, 61, -38, 17, 3.4, k % 2 ? "#2a8040" : "#1f6a34"));
  for (let k = 0; k < 26; k++) formas.push(hoja((k * 360) / 26 + 7, 56, -12, 15, 3.2, k % 2 ? "#46a858" : "#36944a"));
  [[18, 63], [52, 59], [128, 59], [162, 63], [206, 61], [334, 61]].forEach(([g, r], k) => {
    formas.push(circulo(polar(c, r, g), 6.2, k % 2 ? "#f6c83c" : "#e2303a", k % 2 ? "#8a6410" : "#760c14", 1.5));
  });
  formas.push(...alante([
    ...lazo(polar(c, 56, 90), 0.72, 0, "#d8232f", "#6a0a12"),
    poligono(estrella5(polar(c, 60, 270), 14), "#ffdf4a", "#a87a00", 1.8)
  ]));
  const LUCES = ["#ffe14d", "#ff6a5a", "#6ad8ff", "#9aff7a"];
  const OSCUROS = ["#a87a00", "#8a1a14", "#1a6a9a", "#2a8a1a"];
  const luces = [2, 35, 70, 110, 145, 184, 224, 244, 296, 316, 352].map((g, k) => ({
    clase: "luz",
    estilo: `color: ${LUCES[k % 4]}; animation-delay: ${redondo(-(k % 3) * 0.8)}s`,
    formas: [{ ...circulo(polar(c, k % 2 ? 69 : 56.5, g), 3.1, LUCES[k % 4], OSCUROS[k % 4], 1), sinBordar: true }]
  }));
  const css = `.luz { animation: luce 2.4s ease-in-out infinite; }
    @keyframes luce { 0%, 100% { opacity: 1; filter: drop-shadow(0 0 3px currentColor); } 50% { opacity: 0.35; filter: none; } }
    @media (prefers-reduced-motion: reduce) { .luz { animation: none; } }`;
  return { id: "navidad", ancho, alto, cx, cy, formas, luces: { ancho, alto, grupos: luces, css } };
}

// Kraken: dos tentáculos grandes que salen de abajo y abrazan la foto por los lados, con la punta enroscada hacia
// fuera, y dos pequeños que se asoman por delante. Cada uno se mece desde su base, dentro del SVG (kraken.svg y
// kraken-delante.svg)
function kraken() {
  const [ancho, alto, cx, cy] = [180, 170, 90, 86];
  const c = [cx, cy];
  const [PIEL, BORDE, VENTOSA, BORDE_VENTOSA] = ["#b0468f", "#541444", "#ffc9e6", "#8f3a74"];
  // Un tentáculo: desde un punto y con un rumbo, avanza curvándose por tramos [largo, curva del principio, curva del
  // final] (grados por unidad) y se va afinando; las ventosas, por un lado
  const tentaculo = (inicio, rumbo, tramos, grueso, lado) => {
    const total = tramos.reduce((suma, [largo]) => suma + largo, 0);
    const medio = [];
    let [x, y, g, hecho] = [...inicio, rumbo, 0];
    for (const [largo, de, a] of tramos) {
      for (let s = 0; s < largo; s += 1) {
        const w = grueso * Math.max(0.16, (1 - hecho / total) ** 0.7);
        medio.push([x, y, g, w]);
        g += de + ((a - de) * s) / largo;
        [x, y] = [x + Math.cos(rad(g)), y + Math.sin(rad(g))];
        hecho += 1;
      }
    }
    const orilla = (signo) => medio.filter((_, k) => k % 3 === 0 || k === medio.length - 1).map(([px, py, pg, w]) => polar([px, py], w, pg + signo * 90));
    const [fx, fy, fg, fw] = medio[medio.length - 1];
    const ventosas = [];
    for (let s = 5; s < medio.length - 14;) {
      const [px, py, pg, w] = medio[s];
      ventosas.push({ ...circulo(polar([px, py], w * 0.42, pg + lado * 90), w * 0.36, VENTOSA, BORDE_VENTOSA, 0.9), sinBordar: true });
      s += Math.max(4, Math.round(w * 1.15));
    }
    const arranque = [120, 150, 180, 210, 240].map((a) => polar(inicio, medio[0][3], rumbo + a)); // redondo
    return [poligono([...orilla(-1), polar([fx, fy], fw, fg), ...orilla(1).reverse(), ...arranque], PIEL, BORDE, 1.7), ...ventosas];
  };
  const mece = (formas, [x, y], clase, retraso) => ({ clase, estilo: `transform-origin: ${redondo(x)}px ${redondo(y)}px; animation-delay: ${retraso}s`, formas });
  const aro = { clase: "aro", estilo: "", formas: [arco(c, 53, 0, 360, "#231038", 8.5), arco(c, 53, 0, 360, "#5a3a8a", 5.5)] };
  // Los grandes: siguen el aro desde abajo hacia arriba y se enroscan hacia fuera (el de la derecha, más corto)
  const base = polar(c, 61, 76);
  const base2 = polar(c, 61, 96);
  const grande = (desde, rumbo, abraza) => tentaculo(desde, rumbo, [[abraza, 0.94, 0.94], [16, 0.4, -2], [46, -3.5, -13]], 8.6, 1);
  // Los pequeños salen de detrás de los grandes (que les tapan el arranque): dos hacia dentro, por encima del borde
  // de la foto, y cuatro hacia fuera
  const chico = (g, rumbo, tramos, grueso, lado) => {
    const inicio = polar(c, 59, g);
    return [tentaculo(inicio, rumbo, tramos, grueso, lado), inicio];
  };
  const dentro = chico(122, -78, [[16, 1, 2], [32, 4, 15]], 6, -1);
  const fuera = chico(146, 168, [[14, 1, 2], [30, 3, 14]], 5.8, 1);
  const fuera2 = chico(188, 172, [[12, 1, 3], [26, 4, 15]], 5, 1);
  const deEspejo = ([formas, [x, y]]) => [espejo(formas, ancho), [ancho - x, y]];
  const css = `.t { animation: mece 2.8s ease-in-out infinite alternate; }
    .t2 { animation: mece2 2.8s ease-in-out infinite alternate; }
    .c { animation: asoma 2.2s ease-in-out infinite alternate; }
    .c2 { animation: asoma2 2.2s ease-in-out infinite alternate; }
    @keyframes mece { from { transform: rotate(-1.5deg); } to { transform: rotate(2.5deg); } }
    @keyframes mece2 { from { transform: rotate(1.5deg); } to { transform: rotate(-2.5deg); } }
    @keyframes asoma { from { transform: rotate(-8deg); } to { transform: rotate(7deg); } }
    @keyframes asoma2 { from { transform: rotate(8deg); } to { transform: rotate(-7deg); } }
    @media (prefers-reduced-motion: reduce) { .t, .t2, .c, .c2 { animation: none; } }`;
  return {
    id: "kraken", ancho, alto, cx, cy,
    detras: { ancho, alto, css, grupos: [aro, mece(...fuera, "c", -0.6), mece(...deEspejo(fuera), "c2", -1.6), mece(...fuera2, "c", -1.9), mece(...deEspejo(fuera2), "c2", -0.3)] },
    delante: {
      ancho, alto, css,
      grupos: [mece(...dentro, "c", 0), mece(...deEspejo(dentro), "c2", -1.1), mece(espejo(grande(polar(c, 61, 84), 174, 118), ancho), base2, "t2", -0.7), mece(grande(base, 166, 146), base, "t", 0)]
    }
  };
}

// ---------- Los nueve del 2026-12-16 (tercera tanda): Sandía, Huevo frito y Panda (quietos) y Dragón, Engranajes,
// Noria, Bola de nieve, Calabaza y Ovni (enteros por delante de la foto; se mueven por dentro) ----------

// Sandía: la foto, la pulpa: alrededor, la corteza con sus vetas, lo blanco y un aro rojo con sus pepitas
function sandia() {
  const [ancho, alto, cx, cy] = [138, 138, 69, 69];
  const c = [cx, cy];
  const formas = [arco(c, 59, 0, 360, "#164a1c", 12), arco(c, 59, 0, 360, "#4fae4a", 9.4)];
  // Las vetas oscuras de la corteza, en zigzag
  for (let k = 0; k < 14; k++) {
    const g = (k * 360) / 14;
    const ancha = k % 2 ? 4.6 : 6.2;
    formas.push({ ...poligono(alisar([polar(c, 55, g - ancha * 0.7), polar(c, 58, g - ancha), polar(c, 61, g - ancha * 0.5), polar(c, 63.4, g - ancha), polar(c, 63.4, g + ancha * 0.7), polar(c, 60.6, g + ancha), polar(c, 57.6, g + ancha * 0.5), polar(c, 55, g + ancha)], 1), "#267a30", "#1c5f26", 0.6), sinBordar: true });
  }
  const pipas = Array.from({ length: 18 }, (_, k) => {
    const g = k * 20 + 7;
    return { ...poligono(enAro(c, k % 2 ? 46.2 : 48.6, g, alisar([[0, -3.1], [1.7, 0.6], [0, 2.4], [-1.7, 0.6]], 2)), "#3a1a14", "#1c0a08", 0.5), sinBordar: true };
  });
  formas.push(...alante([arco(c, 53.6, 0, 360, "#eef7cf", 3.4), arco(c, 48, 0, 360, "#b0202e", 9.6), { ...arco(c, 48, 0, 360, "#ff5a5f", 8), bordado: { giro: 45, costura: null, hilo: "#ffffff" } }, ...pipas]));
  return { id: "sandia", color: "#4fae4a", oscuro: null, ancho, alto, cx, cy, formas };
}

// Huevo frito: la foto es la yema; alrededor, la clara con su puntilla tostada, y una loncha de beicon
function huevofrito() {
  const [ancho, alto, cx, cy] = [142, 142, 71, 70];
  const c = [cx, cy];
  const orilla = (mas) => alisar(Array.from({ length: 60 }, (_, k) => {
    const g = k * 6;
    return polar(c, 60.4 + mas + 2.6 * Math.sin(rad(g * 3 + 20)) + 1.7 * Math.sin(rad(g * 7 + 80)) + 0.9 * Math.sin(rad(g * 11)), g);
  }), 1);
  const formas = [poligono(orilla(1.4), "#e0a04a", "#8a5414", 1.5), poligono(orilla(-1), "#fffdf7", "#e6d3b0", 0.8)];
  for (const [g, r, tam] of [[152, 58.6, 2.1], [163, 60.6, 1.4], [206, 58.4, 1.7], [262, 59.6, 2.2], [274, 58, 1.3], [318, 59.4, 1.8], [100, 58.4, 1.5]]) {
    formas.push({ ...circulo(polar(c, r, g), tam, "#ffffff", "#d9c49c", 0.9), sinBordar: true });
  }
  // El beicon: tres tiras pegadas, en ondas, siguiendo el borde
  const tira = (r, color, grueso) => trazo(Array.from({ length: 45 }, (_, k) => polar(c, r + 2.1 * Math.sin(k * 0.56), 8 + k * 1.5)), color, grueso);
  const beicon = [{ ...tira(58.8, "#5e1410", 14), sinBordar: true }, tira(58.8, "#c8443a", 11.4), { ...tira(60.4, "#ffc2a8", 3), sinBordar: true }, { ...tira(55.6, "#ffc2a8", 2), sinBordar: true }];
  formas.push(...alante([
    arco(c, 49.4, 0, 360, "#b56a00", 9.6), { ...arco(c, 49.4, 0, 360, "#ffbe26", 7), bordado: { giro: 45, costura: "#fff3c8", hilo: "#ffffff" } },
    { ...arco(c, 49.4, 205, 240, "#fff6d8", 2.6), sinBordar: true }, { ...arco(c, 49.4, 250, 256, "#fff6d8", 2.6), sinBordar: true }, ...beicon
  ]));
  return { id: "huevofrito", color: "#ffbe26", oscuro: null, ancho, alto, cx, cy, formas };
}

// Panda (rehecho 2026-12-16, animado, como Gatito y Perrito; antes, quieto): el aro de pelo blanco con las orejas negras, que
// mueve; un brazo abraza la foto y el otro se lleva el bambú a la boca, soltando hojitas. Por detrás, entre las orejas, se asoma su cría
function panda() {
  const [ancho, alto, cx, cy] = [150, 160, 75, 90];
  const c = [cx, cy];
  const [PELO, NEGRO, BORDE, GRIS, ROSA, ROSA_B] = ["#fbf8f2", "#3a3742", "#17151c", "#6a6676", "#ffb3bd", "#a8505e"];
  const oreja = (lado, clase) => {
    const [x, y] = polar(c, 56, 270 + lado * 43);
    const base = polar(c, 44, 270 + lado * 43);
    return { clase, estilo: `transform-origin: ${redondo(base[0])}px ${redondo(base[1])}px`, formas: [circulo([x, y], 14.5, NEGRO, BORDE, 1.8), circulo(polar([x, y], 1.6, 90 - lado * 42), 8, GRIS, BORDE, 1.2)] };
  };
  // La cría: se asoma por encima del aro (que la tapa por abajo)
  const [kx, ky] = [cx, cy - 63];
  const K = 1.22; // de grande
  const ojo = (lado) => [
    quieta(elipse(kx + lado * 5.2 * K, ky + 1.2 * K, 4.4 * K, 3.5 * K, lado * 48, NEGRO, NEGRO, 0.1)),
    quieta(circulo([kx + lado * 4.7 * K, ky + 0.7 * K], 1.5 * K, "#ffffff", "#ffffff", 0.1))
  ];
  const cria = { clase: "cria", estilo: "", formas: [
    ...[-1, 1].flatMap((lado) => [quieta(circulo([kx + lado * 10.4 * K, ky - 8 * K], 5.2 * K, NEGRO, BORDE, 1.5)), quieta(circulo([kx + lado * 10.1 * K, ky - 7.5 * K], 2.2 * K, GRIS, GRIS, 0.1))]),
    elipse(kx, ky + K, 14.6 * K, 12.6 * K, 0, PELO, BORDE, 1.6),
    ...ojo(-1), ...ojo(1),
    quieta(elipse(kx, ky + 5.2 * K, 2.1 * K, 1.4 * K, 0, BORDE, BORDE, 0.1)),
    ...[-1, 1].map((lado) => quieta(elipse(kx + lado * 9.4 * K, ky + 5.6 * K, 2.2 * K, 1.5 * K, 0, ROSA, ROSA, 0.1)))
  ] };
  const parpado = { clase: "cria parpado", estilo: "", escondido: true, formas: [-1, 1].map((lado) => quieta(circulo([kx + lado * 4.7 * K, ky + 0.7 * K], 2 * K, NEGRO, NEGRO, 0.1))) };
  const garrita = (lado) => ({ clase: "garrita", estilo: "", formas: [quieta(elipse(cx + lado * 17, cy - 49.6, 5.8, 6.6, lado * -14, NEGRO, BORDE, 1.4)), ...[-2, 2].map((dx) => quieta(trazo([[cx + lado * 17 + dx, cy - 47.6], [cx + lado * 17 + dx, cy - 44.6]], GRIS, 1.1)))] });
  const punto = (lado, r, g) => polar(c, r, lado > 0 ? g : 180 - g);
  const brazo = (lado) => {
    const trozos = [20, 31, 42, 52, 61].map((g) => punto(lado, 51, g));
    return [trazo(trozos, BORDE, 16.6), trazo(trozos, NEGRO, 13.2)];
  };
  const palma = ([x, y]) => [
    circulo([x, y], 9.8, NEGRO, BORDE, 1.7), { ...elipse(x, y + 1.6, 4.2, 3.3, 0, ROSA, ROSA_B, 0.9), sinBordar: true },
    ...[-4.5, 0, 4.5].map((dx) => ({ ...circulo([x + dx, y - 4.5 - (dx ? 0 : 1.2)], 1.6, ROSA, ROSA_B, 0.6), sinBordar: true }))
  ];
  const manoIzq = punto(-1, 47, 64);
  const mano = punto(1, 47, 62);
  // El bambú: una caña gorda con sus nudos y sus hojas, que sigue la curva del aro
  const [ux, uy] = [0.6, -0.8];
  const cana = (d) => [mano[0] + d * ux, mano[1] + d * uy];
  const hoja = (d, giro, largo) => {
    const en = ([x, y]) => [x + cana(d)[0], y + cana(d)[1]];
    return [poligono(girar(alisar([[0, 0], [largo * 0.36, -largo * 0.23], [largo, 0], [largo * 0.36, largo * 0.23]], 2), giro).map(en), "#6fc04a", "#2c6a1c", 1.2), { ...trazo(girar([[largo * 0.14, 0], [largo * 0.74, 0]], giro).map(en), "#2c6a1c", 0.7), sinBordar: true }];
  };
  const bambu = [
    trazo([cana(-19), cana(36)], "#2c6a1c", 8.4), trazo([cana(-19), cana(36)], "#97d460", 5.6),
    ...[-10, 13, 25].map((d) => ({ ...trazo([[cana(d)[0] + uy * 3.4, cana(d)[1] - ux * 3.4], [cana(d)[0] - uy * 3.4, cana(d)[1] + ux * 3.4]], "#2c6a1c", 1.7), sinBordar: true })),
    ...hoja(35, -96, 15), ...hoja(34, -22, 16), ...hoja(24, 12, 14)
  ];
  const miga = (dx, dy, giro, k) => {
    const [x, y] = [cana(30)[0] + dx, cana(30)[1] + dy];
    return { clase: "miga", escondido: true, estilo: `transform-origin: ${redondo(x)}px ${redondo(y)}px; --t: ${redondo(k * 0.22)}s`, formas: [{ ...poligono(girar(alisar([[-3.6, 0], [0, -1.9], [3.6, 0], [0, 1.9]], 2), giro).map(([a, b]) => [a + x, b + y]), "#8fd45a", "#2c6a1c", 0.9), sinBordar: true }] };
  };
  const css = `.oreja { animation: oreja 4.8s ease-in-out infinite; }
    .oreja2 { animation: oreja2 4.8s ease-in-out -2.2s infinite; }
    .cria { animation: cria 6s ease-in-out infinite; }
    .parpado { opacity: 0; animation: cria 6s ease-in-out infinite, parpado 3s step-end infinite; }
    .palma { animation: palma 2.4s ease-in-out infinite; }
    .come { transform-origin: ${redondo(punto(1, 51, 24)[0])}px ${redondo(punto(1, 51, 24)[1])}px; animation: come 4.8s ease-in-out infinite; }
    .miga { opacity: 0; animation: miga 4.8s ease-in var(--t) infinite; }
    @keyframes oreja { 0%, 64%, 100% { transform: rotate(0deg); } 70% { transform: rotate(-11deg); } 76% { transform: rotate(5deg); } 82% { transform: rotate(-8deg); } 88% { transform: rotate(0deg); } }
    @keyframes oreja2 { 0%, 64%, 100% { transform: rotate(0deg); } 70% { transform: rotate(11deg); } 76% { transform: rotate(-5deg); } 82% { transform: rotate(8deg); } 88% { transform: rotate(0deg); } }
    @keyframes cria { 0%, 46%, 100% { transform: translateY(0); } 54%, 72% { transform: translateY(16px); } 80% { transform: translateY(-1.5px); } 86% { transform: translateY(0); } }
    @keyframes parpado { 0% { opacity: 0; } 38% { opacity: 1; } 42% { opacity: 0; } }
    @keyframes palma { 0%, 40%, 100% { transform: translateY(0); } 55% { transform: translateY(-4.5px); } 70% { transform: translateY(0); } 82% { transform: translateY(-4px); } }
    @keyframes come { 0%, 30%, 100% { transform: rotate(0deg); } 40% { transform: rotate(13deg); } 45% { transform: rotate(9deg); } 50% { transform: rotate(13deg); } 55% { transform: rotate(9deg); } 60% { transform: rotate(13deg); } 65% { transform: rotate(10deg); } 78% { transform: rotate(0deg); } }
    @keyframes miga { 0%, 42% { transform: translate(0, 0) rotate(0deg); opacity: 0; } 45% { opacity: 1; } 62% { opacity: 1; } 74%, 100% { transform: translate(-8px, 34px) rotate(160deg); opacity: 0; } }
    @media (prefers-reduced-motion: reduce) { .oreja, .oreja2, .cria, .parpado, .palma, .come, .miga { animation: none; } }`;
  const aro = { clase: "aro", estilo: "", formas: [arco(c, 48.8, 0, 360, "#6a6676", 12), { ...arco(c, 48.8, 0, 360, PELO, 9.4), bordado: { giro: 45, costura: "#c9c2b6", hilo: "#8a8494" } }] };
  return {
    id: "panda", ancho, alto, cx, cy,
    detras: { ancho, alto, css, grupos: [oreja(-1, "oreja"), oreja(1, "oreja2"), cria, parpado] },
    delante: { ancho, alto, css, grupos: [
      aro, garrita(-1), garrita(1),
      { clase: "brazo", estilo: "", formas: brazo(-1) }, { clase: "palma", estilo: "", formas: palma(manoIzq) },
      miga(0, 0, 20, 0), miga(5, 3, -40, 1), miga(-3, 5, 70, 2),
      { clase: "come", estilo: "", formas: [...brazo(1), ...bambu, ...palma(mano)] }
    ] }
  };
}

// Dragón: un dragón enroscado alrededor de la foto: el cuerpo con su vientre dorado y su cresta, las garras agarradas al
// borde y la cabeza arriba, por delante, que se mece, mueve los bigotes, parpadea y echa una llamarada
function dragonEnroscado() {
  const [ancho, alto, cx, cy] = [150, 150, 74, 82];
  const c = [cx, cy];
  const [PIEL, BORDE, ORO, FUEGO, FUEGO_BORDE] = ["#2aa884", "#0b4738", "#ffd98a", "#ff8a3a", "#9a3208"];
  const cresta = Array.from({ length: 23 }, (_, k) => {
    const g = -28 + k * 12.6;
    const t = Math.max(0.5, 1 - Math.max(0, k - 15) * 0.07);
    return poligono(enAro(c, 58.5, g, [[-4.6 * t, 1], [1.8 * t, -7.6 * t], [5 * t, 1]]), FUEGO, FUEGO_BORDE, 1.1);
  });
  // El cuerpo, de la cabeza (arriba a la derecha) a la cola, en el sentido de las agujas del reloj y afinándose al final
  const medio = (g) => (g < 190 ? 8 : 8 - ((g - 190) / 92) * 6.2);
  const lomo = (signo) => Array.from({ length: 78 }, (_, k) => -26 + k * 4).map((g) => polar(c, 54 + signo * medio(g), g));
  const cola = polar(c, 55, 288);
  const cuerpo = [
    poligono([...lomo(1), cola, ...lomo(-1).reverse()], PIEL, BORDE, 1.9),
    { ...arco(c, 49.2, -22, 196, "#b8862a", 4.6), sinBordar: true }, { ...arco(c, 49.2, -22, 196, ORO, 3), sinBordar: true },
    ...Array.from({ length: 21 }, (_, k) => ({ ...trazo([polar(c, 47.8, -16 + k * 10), polar(c, 50.6, -16 + k * 10)], "#b8862a", 0.9), sinBordar: true })),
    // Las escamas: medias lunas por el lomo
    ...Array.from({ length: 22 }, (_, k) => ({ ...arco(polar(c, 56.4, -12 + k * 10.4), 2.5, -12 + k * 10.4 - 160, -12 + k * 10.4 - 20, BORDE, 1.1), sinBordar: true }))
  ];
  const punta = poligono([polar(c, 55, 280), polar(c, 61, 283), polar(c, 59, 291), polar(c, 65, 298), polar(c, 55.5, 300), polar(c, 49, 296), polar(c, 52, 288)], FUEGO, FUEGO_BORDE, 1.3);
  const garra = (g) => {
    const [x, y] = polar(c, 48.5, g);
    const unas = [-34, 0, 34].map((de) => {
      const raiz = polar([x, y], 5.4, g + 180 + de);
      return { ...poligono([polar(raiz, 2.2, g + 90 + de), polar(raiz, 6.4, g + 180 + de), polar(raiz, 2.2, g - 90 + de)], "#fff6dc", "#7a6a3a", 0.9), sinBordar: true };
    });
    return [...unas, elipse(x, y, 6.4, 8.2, g, PIEL, BORDE, 1.6)];
  };
  // La cabeza, de perfil, mirando a la izquierda (0 0: donde se une al cuello)
  const [hx, hy] = polar(c, 54, -42);
  const E = 1.06;
  const sitio = (puntos) => girar(puntos.map(([x, y]) => [x * E, y * E]), 12).map(([x, y]) => [x + hx, y + hy]);
  const melena = poligono(sitio([[2, -11], [13, -20], [11, -11], [22, -12], [16, -4], [25, 1], [16, 4], [20, 12], [8, 11]]), FUEGO, FUEGO_BORDE, 1.5);
  const cuernos = [[[-1, -10], [2, -18], [9, -24], [7, -16], [6, -9]], [[5, -9], [9, -17], [18, -21], [13, -13], [11, -6]]].map((p) => poligono(sitio(alisar(p, 1)), "#ffd23f", "#8a6410", 1.3));
  const mandibula = poligono(sitio(alisar([[0, 5], [-12, 6], [-20, 7.5], [-19, 11], [-10, 12.5], [2, 11]], 2)), ORO, "#8a6410", 1.4);
  const cara = poligono(sitio(alisar([[13, -5], [6, -11], [-3, -11], [-9, -6], [-17, -7.5], [-23, -4], [-23.5, 2], [-18, 5.5], [-8, 5], [-1, 9], [7, 11], [13, 8]], 2)), PIEL, BORDE, 1.7);
  const [ojo, pupila, nariz] = [[-3.6, -4.4], [-4.4, -4.2], [-19.4, -3]].map((p) => sitio([p])[0]);
  const colmillos = [-15, -9.5].map((x) => ({ ...poligono(sitio([[x - 1.7, 4.8], [x, 9], [x + 1.7, 4.8]]), "#ffffff", "#7a6a3a", 0.7), sinBordar: true }));
  const cabeza = [
    melena, ...cuernos, mandibula, ...colmillos, cara,
    { ...circulo(ojo, 3.5, "#fff3a0", BORDE, 1.2), sinBordar: true }, { ...elipse(...pupila, 1, 2.4, 12, "#1a0f08", "#1a0f08", 0.2), sinBordar: true },
    { ...trazo(sitio([[-8, -8.6], [-3, -8.8], [1, -6.4]]), BORDE, 1.8), sinBordar: true }, { ...circulo(nariz, 1.1, BORDE, BORDE, 0.2), sinBordar: true }
  ];
  const parpado = [{ ...circulo(ojo, 3.9, PIEL, BORDE, 1), sinBordar: true, deVezEnCuando: true }];
  const boca = sitio([[-21, 6]])[0];
  const fuego = [["#e8432a", "#8a1a08", 1], [FUEGO, FUEGO_BORDE, 0.72], ["#ffe14d", "#b8860b", 0.42]].map(([color, borde, k]) => {
    const llama = alisar([[0, -2.6], [-9, -7.5], [-14, -4.5], [-24, -6], [-20, 0], [-25, 5], [-14, 4.6], [-9, 7], [0, 2.6]], 1).map(([x, y]) => [x * k, y * k]);
    return poligono(girar(llama, -4).map(([x, y]) => [x + boca[0], y + boca[1]]), color, borde, 1.1);
  });
  const css = `.cabeza, .parpado { transform-origin: ${redondo(hx)}px ${redondo(hy)}px; animation: mira 5s ease-in-out infinite; }
    .parpado { animation: mira 5s ease-in-out infinite, parpadea 5s linear infinite; opacity: 0; }
    .fuego { transform-origin: ${redondo(boca[0])}px ${redondo(boca[1])}px; animation: escupe 5s ease-out infinite; transform: scale(0); }
    .cola { transform-origin: ${redondo(cola[0])}px ${redondo(cola[1])}px; animation: cola 2.4s ease-in-out infinite alternate; }
    @keyframes mira { 0%, 100% { transform: rotate(0deg); } 30% { transform: rotate(4deg); } 60%, 78% { transform: rotate(-4deg); } }
    @keyframes parpadea { 0%, 22%, 27%, 100% { opacity: 0; } 23.5%, 25.5% { opacity: 1; } }
    @keyframes cola { from { transform: rotate(-9deg); } to { transform: rotate(8deg); } }
    @keyframes escupe { 0%, 60% { transform: scale(0); opacity: 1; } 66% { transform: scale(1.05); } 70% { transform: scale(0.9); } 75% { transform: scale(1.05); opacity: 1; } 82%, 100% { transform: translateX(-8px) scale(0.7); opacity: 0; } }
    @media (prefers-reduced-motion: reduce) { .cabeza, .parpado, .fuego, .cola { animation: none; } }`;
  return {
    id: "dragonoriental", ancho, alto, cx, cy, css,
    grupos: [
      { clase: "cola", estilo: "", formas: [punta] }, { clase: "cuerpo", estilo: "", formas: [...cresta, ...cuerpo, ...garra(28), ...garra(152)] },
      { clase: "fuego", estilo: "", formas: fuego }, { clase: "cabeza", estilo: "", formas: cabeza }, { clase: "parpado", estilo: "", formas: parpado, escondido: true }
    ]
  };
}

// Engranajes: un aro dentado que gira alrededor de la foto y cuatro ruedas pequeñas, en las esquinas, que engranan con él
// (giran al revés y más deprisa, en la proporción de sus dientes)
function engranajes() {
  const [ancho, alto, cx, cy] = [138, 138, 69, 69];
  const c = [cx, cy];
  const [DIENTES, CHICOS, R] = [36, 6, 58];
  const PASO = 360 / DIENTES;
  const r = (R * CHICOS) / DIENTES; // los radios, en la misma proporción que los dientes
  // Un diente en el ángulo g: de la base (pie) a la punta, en trapecio; «medio», su medio ancho en grados
  const diente = (centro, g, pie, cima, medio) => [polar(centro, pie, g - medio), polar(centro, cima, g - medio * 0.5), polar(centro, cima, g + medio * 0.5), polar(centro, pie, g + medio)];
  const [LATON, LATON_B] = ["#dba63e", "#6a4510"];
  const aro = [
    ...Array.from({ length: DIENTES }, (_, k) => ({ ...poligono(diente(c, k * PASO, 54, R + 2.6, PASO * 0.3), LATON, LATON_B, 1.5), sinBordar: true })),
    arco(c, 51, 0, 360, LATON_B, 10.4), arco(c, 51, 0, 360, LATON, 7.6),
    ...Array.from({ length: 12 }, (_, k) => ({ ...circulo(polar(c, 51, k * 30 + 15), 1.7, "#ffe9a8", LATON_B, 0.8), sinBordar: true }))
  ];
  const ruedas = [[-45, "#cf7440", "#5e2810"], [45, "#b4bcc8", "#454d5a"], [135, "#cf7440", "#5e2810"], [225, "#b4bcc8", "#454d5a"]].map(([g, color, borde], i) => {
    const centro = polar(c, R + r + 0.4, g);
    // El diente del aro más cercano al punto donde se tocan (a «de» grados de él): ahí, un hueco de la pequeña
    const de = Math.round(g / PASO) * PASO - g;
    const hueco = g + 180 - (de * DIENTES) / CHICOS;
    const puntos = Array.from({ length: CHICOS }, (_, k) => diente(centro, hueco + (k + 0.5) * (360 / CHICOS), r - 1.6, r + 2.4, (360 / CHICOS) * 0.33)).flat();
    return {
      clase: "rueda", estilo: `transform-origin: ${redondo(centro[0])}px ${redondo(centro[1])}px`,
      formas: [{ ...poligono(puntos, color, borde, 1.5), sinBordar: true }, { ...circulo(centro, 3.6, i % 2 ? "#ffd65a" : "#f0e6d0", borde, 1.3), sinBordar: true }, { ...circulo(centro, 0.9, borde, borde, 0.2), sinBordar: true }]
    };
  });
  const bisel = [{ ...arco(c, 45.8, 0, 360, "#3a2408", 3), sinBordar: true }, { ...arco(c, 45.8, 0, 360, "#f4d27a", 1.2), sinBordar: true }];
  const css = `.aro { transform-origin: ${cx}px ${cy}px; animation: gira 42s linear infinite; }
    .rueda { animation: alreves 7s linear infinite; }
    @keyframes gira { to { transform: rotate(360deg); } }
    @keyframes alreves { to { transform: rotate(-360deg); } }
    @media (prefers-reduced-motion: reduce) { .aro, .rueda { animation: none; } }`;
  return { id: "engranajes", ancho, alto, cx, cy, css, grupos: [...ruedas, { clase: "aro", estilo: "", formas: aro }, { clase: "bisel", estilo: "", formas: bisel }] };
}

// Noria: la foto es el eje de una noria: el aro con sus bombillas gira y las ocho cabinas dan la vuelta siempre derechas;
// las patas, abajo
function noria() {
  const [ancho, alto, cx, cy] = [148, 152, 74, 76];
  const c = [cx, cy];
  const R = 59;
  const aro = [
    // (2026-12-17, pedido: sin patas ni suelo; entre cabina y cabina, una estrella)
    ...Array.from({ length: 8 }, (_, k) => poligono(suave(estrellaEn(polar(c, 60.5, k * 45 + 22.5), 7.4, k * 45 + 112.5, 0.52), 1), "#ffe26a", "#8a6410", 1.3)),
    ...Array.from({ length: 8 }, (_, k) => ({ ...trazo([polar(c, 54, k * 45), polar(c, R - 1, k * 45)], "#7a1430", 4.4), sinBordar: true })),
    arco(c, 51.4, 0, 360, "#7a1430", 10.4), arco(c, 51.4, 0, 360, "#f2506a", 7.8)
  ];
  const luces = [0, 1].map((par) => ({
    clase: `luces luz${par}`, estilo: "",
    formas: Array.from({ length: 12 }, (_, k) => ({ ...circulo(polar(c, 51.4, k * 30 + par * 15 + 7.5), 1.9, "#fff0a0", "#a86a08", 0.8), sinBordar: true }))
  }));
  const COLORES = [["#ffd23f", "#8a6410"], ["#4db8ff", "#14558a"], ["#7bd86a", "#2a6a1c"], ["#ff8a3a", "#8a3a08"]];
  const cabinas = Array.from({ length: 8 }, (_, k) => {
    const [color, borde] = COLORES[k % 4];
    const g = (k * 360) / 8;
    return {
      clase: "cabina", estilo: `animation-delay: ${redondo(-(g / 360) * 24)}s`, muestra: polar([0, 0], R, g),
      formas: [
        poligono([[cx - 6.4, cy + 2.8], [cx + 6.4, cy + 2.8], [cx + 5.2, cy + 9.6], [cx - 5.2, cy + 9.6]], color, borde, 1.3),
        { ...poligono([[cx - 4.8, cy - 2.4], [cx + 4.8, cy - 2.4], [cx + 4.8, cy + 2.8], [cx - 4.8, cy + 2.8]], "#e8f6ff", borde, 1), sinBordar: true },
        poligono(alisar([[cx - 7.8, cy - 1.8], [cx - 4.8, cy - 6.4], [cx, cy - 8.2], [cx + 4.8, cy - 6.4], [cx + 7.8, cy - 1.8]], 1), color, borde, 1.3)
      ]
    };
  });
  const css = `.aro, .luces { transform-origin: ${cx}px ${cy}px; animation: gira 24s linear infinite; }
    .luz0 { animation: gira 24s linear infinite, luce 1.6s ease-in-out infinite alternate; }
    .luz1 { animation: gira 24s linear infinite, luce 1.6s ease-in-out -1.6s infinite alternate; }
    .cabina { transform-origin: ${cx}px ${cy}px; animation: lleva 24s linear infinite; }
    @keyframes gira { to { transform: rotate(360deg); } }
    @keyframes luce { from { opacity: 1; } to { opacity: 0.25; } }
    @keyframes lleva { from { transform: rotate(0deg) translateX(${R}px) rotate(0deg); } to { transform: rotate(360deg) translateX(${R}px) rotate(-360deg); } }
    @media (prefers-reduced-motion: reduce) { .aro, .luces { animation: none; } .cabina { animation-play-state: paused; } }`;
  return { id: "noria", ancho, alto, cx, cy, css, grupos: [{ clase: "aro", estilo: "", formas: aro }, ...luces, ...cabinas] };
}

// Bola de nieve: una bola de cristal que cuelga de su lazo, con la foto dentro, y, en ella, el suelo nevado con una casita y dos
// abetos, y los copos que caen
function boladenieve() {
  const [ancho, alto, cx, cy] = [140, 150, 70, 82];
  const c = [cx, cy];
  const dentro = (puntos) => puntos.map(([x, y]) => [cx + x, cy + y]);
  // El suelo: del borde de la bola a una loma
  const loma = Array.from({ length: 41 }, (_, k) => -40 + k * 2).map((x) => [x, 31 + 2.6 * Math.cos(x / 9) + (x * x) / 260]).filter(([x, y]) => Math.hypot(x, y) < 49.5);
  const [a0, a1] = [loma[0], loma[loma.length - 1]].map(([x, y]) => (Math.atan2(y, x) * 180) / Math.PI);
  const suelo = [...loma];
  for (let g = a1; g < a0; g += 5) suelo.push(polar([0, 0], 49.5, g));
  const abeto = (x, y, e) => [
    { ...poligono(dentro([[x - 1.6 * e, y - 3 * e], [x + 1.6 * e, y - 3 * e], [x + 1.6 * e, y + 1], [x - 1.6 * e, y + 1]]), "#8a5a30", "#4a2c12", 0.8), sinBordar: true },
    ...[[0, 7.4, 8], [-5, 6.2, 7.4], [-9.6, 4.6, 6.6]].map(([sube, w, h]) => poligono(dentro([[x - w * e, y - 3 * e + sube * e], [x, y - 3 * e + (sube - h) * e], [x + w * e, y - 3 * e + sube * e]]), "#3a9a54", "#14502a", 1.1)),
    { ...poligono(dentro([[x - 2.2 * e, y - 16.6 * e], [x, y - 19.8 * e], [x + 2.2 * e, y - 16.6 * e], [x, y - 15.4 * e]]), "#ffffff", "#9fc4d8", 0.5), sinBordar: true }
  ];
  const casa = [
    poligono(dentro([[-7, 23], [7, 23], [7, 35], [-7, 35]]), "#e8604a", "#7a2012", 1.2),
    { ...poligono(dentro([[4, 12], [7.4, 12], [7.4, 20], [4, 18]]), "#b8705a", "#5a2a1c", 0.9), sinBordar: true },
    poligono(dentro([[-10, 24], [0, 14], [10, 24]]), "#ffffff", "#7fa8bf", 1.3),
    { ...poligono(dentro([[-2, 28], [2, 28], [2, 35], [-2, 35]]), "#6a3a1a", "#3a1c08", 0.8), sinBordar: true }
  ];
  const ventanas = [-4.6, 4.6].map((x) => ({ ...poligono(dentro([[x - 1.5, 26.4], [x + 1.5, 26.4], [x + 1.5, 29.6], [x - 1.5, 29.6]]), "#ffe680", "#8a5a08", 0.7), sinBordar: true }));
  const copos = Array.from({ length: 15 }, (_, k) => {
    const x = -38 + ((k * 29) % 77);
    const arriba = -Math.sqrt(46 ** 2 - x * x) + 2;
    const cae = 33 + (x * x) / 260 - arriba;
    const dura = 4.4 + azarDe(k, 5) * 2.6;
    const va = 0.04 + azarDe(k, 3) * 0.86;
    return {
      clase: "copo", estilo: `--cae: ${redondo(cae)}px; --va: ${k % 2 ? 5 : -5}px; animation-duration: ${redondo(dura)}s; animation-delay: ${redondo(-va * dura)}s`, muestra: [0, cae * va],
      formas: [{ ...circulo([cx + x, cy + arriba], 1.3 + azarDe(k, 9) * 1.1, "#ffffff", "#8fb8d0", 0.6), sinBordar: true }]
    };
  });
  const cristal = [
    arco(c, 51.6, 0, 360, "#4a86a8", 7.8), { ...arco(c, 51.6, 0, 360, "#cdeeff", 5), bordado: { giro: 45, costura: "#6fa8c8", hilo: "#ffffff" } },
    { ...arco(c, 43, 206, 240, "#ffffff", 3.4), sinBordar: true }, { ...arco(c, 43, 249, 255, "#ffffff", 3.4), sinBordar: true }
  ];
  // (2026-12-17, pedido: sin peana; es una bola que cuelga, con su capuchón y su lazo, y la nieve abraza el cristal)
  const nieve = [[34, 4.6], [43, 6], [53, 7], [64, 7.6], [76, 8.2], [89, 8.8], [102, 8.2], [114, 7.6], [126, 7], [137, 5.8], [146, 4.6]].map(([g, r]) => polar(c, 53.5, g).concat(r));
  const copo = (g, r, e) => {
    const p = polar(c, r, g);
    const lineas = [0, 60, 120].map((a) => [polar(p, e, a + 8), polar(p, e, a + 188)]).concat([0, 60, 120, 180, 240, 300].flatMap((a) => [-1, 1].map((l) => [polar(p, e * 0.5, a + 8), polar(p, e * 0.86, a + 8 + l * 28)])));
    return [["#4a86a8", 3.2], ["#ffffff", 1.5]].flatMap(([color, grueso]) => lineas.map((linea) => quieta(trazo(linea, color, grueso))));
  };
  const peana = [
    ...masa(nieve.map(([x, y, r]) => bolita([x, y], r)), "#ffffff", "#7fa8bf", 1.5), ...costuraDeBolas(nieve, "#a8c8dc"),
    ...copo(8, 61, 7), ...copo(170, 61, 6), ...copo(318, 61, 5.4), ...copo(222, 61, 5)
  ];
  const lazada = (lado) => [
    poligono(suave([[1, -64], [12, -76], [23, -75], [24, -64], [14, -58], [3, -60]], 2).map(([x, y]) => [cx + lado * x, cy + y]), "#ee3d4c", "#7a1018", 1.6),
    quieta(trazo([[cx + lado * 6, cy - 64], [cx + lado * 17, cy - 68]], "#a81c2a", 1.6)),
    poligono([[2, -60], [13, -47], [18, -50], [20, -44], [10, -40], [0, -54]].map(([x, y]) => [cx + lado * x, cy + y]), "#d42c3c", "#7a1018", 1.5)
  ];
  const capuchon = [
    ...lazada(-1), ...lazada(1),
    poligono(suave([[-9, -50], [-8, -60], [8, -60], [9, -50]], 1).map(([x, y]) => [cx + x, cy + y]), "#ffd65a", "#8a6410", 1.5),
    circulo([cx, cy - 63], 5.8, "#ff6a74", "#7a1018", 1.5)
  ];
  const css = `.copo { animation: cae 6s linear infinite; }
    .ventanas { animation: luce 3s ease-in-out infinite alternate; }
    .lazo { transform-origin: 70px 22px; animation: lazo 3.4s ease-in-out infinite; }
    @keyframes lazo { 0%, 100% { transform: rotate(-3deg); } 50% { transform: rotate(3deg); } }
    @keyframes cae {
      0% { transform: translate(0, 0); opacity: 0; }
      8% { opacity: 1; }
      35% { transform: translate(var(--va), calc(var(--cae) * 0.35)); }
      70% { transform: translate(calc(var(--va) * -0.4), calc(var(--cae) * 0.7)); }
      92% { opacity: 1; }
      100% { transform: translate(0, var(--cae)); opacity: 0; }
    }
    @keyframes luce { from { opacity: 1; } to { opacity: 0.55; } }
    @media (prefers-reduced-motion: reduce) { .copo, .ventanas, .lazo { animation: none; } }`;
  return {
    id: "boladenieve", ancho, alto, cx, cy, css,
    grupos: [
      { clase: "suelo", estilo: "", formas: [poligono(dentro(suelo), "#ffffff", "#8fb8d0", 1.3), ...abeto(-20, 36, 0.95), ...abeto(21, 37, 1.1), ...casa] },
      { clase: "ventanas", estilo: "", formas: ventanas }, ...copos, { clase: "cristal", estilo: "", formas: cristal }, { clase: "nieve", estilo: "", formas: peana }, { clase: "lazo", estilo: "", formas: capuchon }
    ]
  };
}

// Calabaza: una calabaza de Halloween con la foto dentro: los gajos, el rabo con su hoja, los ojos y la sonrisa, que se
// encienden como con una vela, y dos murciélagos que aletean
function calabaza() {
  const [ancho, alto, cx, cy] = [150, 146, 75, 78];
  const c = [cx, cy];
  const GAJOS = 10;
  const gajo = (k) => {
    const medio = 180 / GAJOS;
    const g = 270 + (k * 360) / GAJOS;
    const fuera = Array.from({ length: 13 }, (_, i) => -1 + i / 6).map((t) => polar(c, 59 + 4.4 * Math.sqrt(Math.max(0, 1 - t * t * 0.96)), g + t * medio));
    const dentro = Array.from({ length: 7 }, (_, i) => 1 - i / 3).map((t) => polar(c, 46.5, g + t * medio));
    return poligono([...fuera, ...dentro], k % 2 ? "#ef7d1a" : "#ff9a34", "#8a3a06", 1.7);
  };
  const zarcillo = alisar([[cx + 5, cy - 62], [cx + 16, cy - 70], [cx + 23, cy - 62], [cx + 17, cy - 58], [cx + 15, cy - 64]], 3);
  const rabo = [
    poligono(alisar([[cx - 6, cy - 59], [cx - 4, cy - 68], [cx + 3, cy - 75], [cx + 9, cy - 72], [cx + 5, cy - 66], [cx + 7, cy - 59]], 1), "#6a9a3a", "#2c5214", 1.5),
    trazo(zarcillo, "#2c5214", 3), { ...trazo(zarcillo, "#8cc04e", 1.5), sinBordar: true },
    poligono(alisar([[cx - 5, cy - 61], [cx - 12, cy - 70], [cx - 20, cy - 68], [cx - 25, cy - 61], [cx - 17, cy - 59], [cx - 12, cy - 55]], 1), "#8cc04e", "#2c5214", 1.4)
  ];
  // Los ojos (arriba) y la sonrisa dentada (abajo), recortados en los gajos
  const boca = Array.from({ length: 25 }, (_, k) => 42 + k * 4);
  const cara = [
    ...[222, 318].map((g) => poligono(enAro(c, 54.4, g, [[-7, 4], [0, -6.4], [7, 4]]), "#ffe14d", "#6a2404", 1.6)),
    poligono([...boca.map((g, k) => polar(c, [0, 1].includes(k % 6) && k > 2 && k < 22 ? 55.6 : 60, g)), ...boca.map((g, k) => polar(c, [3, 4].includes(k % 6) && k > 2 && k < 22 ? 54.6 : 50.4, g)).reverse()], "#ffe14d", "#6a2404", 1.5)
  ].map((forma) => ({ ...forma, sinBordar: true }));
  const vela = [{ ...arco(c, 46.6, 0, 360, "#6a2404", 4.6), sinBordar: true }, { ...arco(c, 46.6, 0, 360, "#ffc83a", 2.4), sinBordar: true }];
  const murcielago = ([x, y], e, clase, giro) => {
    const en = (puntos) => girar(puntos.map(([a, b]) => [a * e, b * e]), giro).map(([a, b]) => [x + a, y + b]);
    const ala = [[0.5, -1.5], [6, -7.5], [12, -6], [17, 3], [13.5, 0], [11, 4], [8.2, 0.2], [5.4, 4.6], [3.6, 1.6], [0.5, 3.4]];
    return {
      clase, estilo: `transform-origin: ${redondo(x)}px ${redondo(y)}px`,
      formas: [
        poligono(en(ala), "#8a63d2", "#2a1650", 1.1), poligono(en(ala.map(([a, b]) => [-a, b])), "#8a63d2", "#2a1650", 1.1),
        poligono(en([[-3.2, -1], [-3.2, -7], [-0.8, -4.2], [0.8, -4.2], [3.2, -7], [3.2, -1], [2.2, 4.4], [0, 6], [-2.2, 4.4]]), "#8a63d2", "#2a1650", 1),
        ...[-1.3, 1.3].map((dx) => circulo(en([[dx, -1]])[0], 0.8 * e, "#ffe14d", "#ffe14d", 0.1))
      ].map((forma) => ({ ...forma, sinBordar: true }))
    };
  };
  const css = `.cara, .vela { animation: vela 2.7s ease-in-out infinite; }
    .m1 { animation: vuela 3.4s ease-in-out infinite alternate, aletea 0.5s ease-in-out infinite alternate; }
    .m2 { animation: vuela2 2.9s ease-in-out infinite alternate, aletea 0.44s ease-in-out infinite alternate; }
    @keyframes vela { 0%, 100% { filter: brightness(1); } 18% { filter: brightness(0.8); } 30% { filter: brightness(1.12); } 46% { filter: brightness(0.72); } 64% { filter: brightness(1.1); } 82% { filter: brightness(0.86); } }
    @keyframes vuela { from { translate: 0 2px; } to { translate: -3px -5px; } }
    @keyframes vuela2 { from { translate: 0 -5px; } to { translate: 3px 3px; } }
    @keyframes aletea { from { transform: scaleX(1); } to { transform: scaleX(0.62); } }
    @media (prefers-reduced-motion: reduce) { .cara, .vela, .m1, .m2 { animation: none; } }`;
  return {
    id: "calabaza", ancho, alto, cx, cy, css,
    grupos: [
      { clase: "rabo", estilo: "", formas: rabo }, { clase: "gajos", estilo: "", formas: [5, 4, 6, 3, 7, 2, 8, 1, 9, 0].map(gajo) }, { clase: "cara", estilo: "", formas: cara }, { clase: "vela", estilo: "", formas: vela },
      murcielago([cx - 54, cy - 48], 0.86, "m1", -12), murcielago([cx + 55, cy - 45], 0.78, "m2", 12)
    ]
  };
}

// Ovni: un platillo encima de la foto, con sus luces, que sube y baja; el rayo ilumina la foto y se lleva a una Miltank (pedida por el usuario)
function ovni() {
  const [ancho, alto, cx, cy] = [144, 144, 72, 80];
  const c = [cx, cy];
  const aro = [
    arco(c, 51.6, 0, 360, "#14102e", 8.4), arco(c, 51.6, 0, 360, "#3b3478", 5.6),
    ...[[12, 1.5], [38, 1], [140, 1.2], [172, 1.6], [196, 1], [345, 1.1]].map(([g, r]) => ({ ...circulo(polar(c, 51.6, g), r, "#fff6b0", "#fff6b0", 0.1), sinBordar: true }))
  ];
  // El prado: lo de abajo del círculo
  const loma = Array.from({ length: 47 }, (_, k) => -46 + k * 2).map((x) => [x, 36 + 1.6 * Math.sin(x / 7) + (x * x) / 300]).filter(([x, y]) => Math.hypot(x, y) < 55);
  const [a0, a1] = [loma[0], loma[loma.length - 1]].map(([x, y]) => (Math.atan2(y, x) * 180) / Math.PI);
  const prado = loma.map(([x, y]) => [cx + x, cy + y]);
  for (let g = a1; g < a0; g += 4) prado.push(polar(c, 56.5, g));
  const suelo = [poligono(prado, "#5cb84a", "#1f5a20", 1.6), ...[-27, -14, 17, 29].map((x, k) => ({ ...trazo([[cx + x - 1.6, cy + 44 + (k % 2) * 3], [cx + x, cy + 41 + (k % 2) * 3], [cx + x + 1.6, cy + 44 + (k % 2) * 3]], "#1f5a20", 1.2), sinBordar: true }))];
  const rayo = [{ ...poligono([[cx - 15, cy - 44], [cx + 15, cy - 44], [cx + 31, cy + 37], [cx - 31, cy + 37]], "#c8ffb0", "#eaffd8", 0.8), sinBordar: true }];
  const vaca = miltank(cx, cy + 21, 1.1);
  const [ox, oy] = [cx, cy - 51];
  const plato = [
    poligono(Array.from({ length: 19 }, (_, k) => [ox + 17 * Math.cos(rad(180 + k * 10)), oy - 3 + 18 * Math.sin(rad(180 + k * 10))]), "#a8f0ff", "#1f6a8a", 1.6),
    // El marciano, dentro de la cúpula
    { ...elipse(ox, oy - 8.5, 5.4, 6.6, 0, "#7bdc5a", "#2a6a1c", 1.1), sinBordar: true }, ...[-1, 1].map((l) => ({ ...elipse(ox + l * 2.3, oy - 9, 1.3, 2.1, l * 18, "#14200e", "#14200e", 0.1), sinBordar: true })),
    { ...trazo([[ox - 10, oy - 14], [ox - 12.4, oy - 9]], "#ffffff", 1.8), sinBordar: true },
    elipse(ox, oy + 5.4, 18, 5, 0, "#6a6f9a", "#23264a", 1.5),
    elipse(ox, oy, 40, 8.6, 0, "#c3c8e0", "#3c4070", 1.8), { ...elipse(ox, oy - 2.4, 24, 3.6, 0, "#e6e9f6", "#8a90b8", 0.8), sinBordar: true }
  ];
  const LUZ = ["#ff5a6e", "#ffe14d", "#5affc8"];
  const luces = [-31, -20, -8, 8, 20, 31].map((dx, k) => ({
    clase: "plato luz", estilo: `--t: ${redondo(-k * 0.3)}s`,
    formas: [{ ...circulo([ox + dx, oy + 4.6 - (dx * dx) / 290], 2.2, LUZ[k % 3], "#23264a", 0.9), sinBordar: true }]
  }));
  const css = `.plato { transform-origin: ${redondo(ox)}px ${redondo(oy)}px; animation: flota 3.6s ease-in-out infinite; }
    .luz { animation: flota 3.6s ease-in-out infinite, luce 0.9s ease-in-out var(--t) infinite alternate; }
    .rayo { opacity: 0.3; animation: rayo 1.8s ease-in-out infinite alternate; }
    .vaca { transform-origin: ${cx}px ${cy + 21}px; animation: abduce 7.2s ease-in-out infinite; }
    @keyframes flota { 0%, 100% { transform: translateY(1.5px) rotate(-2.5deg); } 50% { transform: translateY(-2.5px) rotate(2.5deg); } }
    @keyframes luce { from { opacity: 1; } to { opacity: 0.3; } }
    @keyframes rayo { from { opacity: 0.2; } to { opacity: 0.42; } }
    @keyframes abduce { 0%, 100% { transform: translateY(2px) rotate(-4deg); } 25% { transform: translateY(-3px) rotate(-11deg); } 50% { transform: translateY(-7px) rotate(2deg); } 75% { transform: translateY(-3px) rotate(10deg); } }
    @media (prefers-reduced-motion: reduce) { .plato, .luz, .rayo, .vaca { animation: none; } }`;
  return {
    id: "ovni", ancho, alto, cx, cy, css,
    grupos: [{ clase: "rayo", estilo: "", formas: rayo, tenue: true }, { clase: "aro", estilo: "", formas: aro }, { clase: "suelo", estilo: "", formas: suelo }, { clase: "vaca", estilo: "", formas: vaca }, { clase: "plato", estilo: "", formas: plato }, ...luces]
  };
}

// La Miltank de Abducción: calcada en piezas lisas de su dibujo oficial (PokeAPI/sprites, artwork 241; acreditado en
// legal.html), con su ribete de parche. (x, y): su centro; e: escala (1: 36 de alto)
function miltank(x, y, e = 1) {
  const K = 0.0398 * e;
  const s = ([px, py]) => [x + (px - 415) * K, y + (py - 490) * K];
  const [ROSA, ROSA_B, NEGRO, NEGRO_B, CREMA, CREMA_B] = ["#f9a8b2", "#8a3a52", "#45404f", "#1d1824", "#f8e9a6", "#96803a"];
  const pieza = (puntos, color, borde, vueltas = 2) => ({ puntos: alisar([...puntos, puntos[0]], vueltas).map(s), color, borde });
  const ovalo = (px, py, rx, ry, giro, color, borde, grueso = 0.5) => { const [a, b] = s([px, py]); return { ...elipse(a, b, rx * K, ry * K, giro, color, borde, grueso), sinBordar: true }; };
  const cola = alisar([[430, 830], [405, 892], [345, 926], [255, 918], [175, 876], [112, 812]], 3).map(s);
  const grandes = [
    pieza([[460, 300], [530, 272], [560, 285], [580, 305], [560, 350], [528, 415], [480, 420]], ROSA, ROSA_B),
    pieza([[516, 272], [530, 232], [550, 250], [576, 230], [590, 262], [588, 292], [578, 312], [552, 286]], NEGRO, NEGRO_B, 1),
    pieza([[620, 500], [690, 516], [742, 565], [735, 640], [744, 692], [705, 738], [665, 762], [600, 770], [560, 600]], ROSA, ROSA_B),
    pieza([[738, 575], [752, 552], [776, 590], [802, 564], [812, 600], [802, 655], [782, 686], [760, 696], [736, 690], [724, 660], [722, 620]], NEGRO, NEGRO_B, 1),
    pieza([[130, 264], [200, 300], [270, 390], [440, 420], [530, 406], [605, 450], [664, 540], [684, 650], [644, 762], [560, 816], [480, 836], [335, 852], [272, 830], [236, 790], [212, 730], [196, 660], [172, 585], [158, 500], [155, 440], [108, 385], [74, 320]], ROSA, ROSA_B),
    pieza([[36, 268], [75, 262], [92, 228], [130, 258], [134, 285], [124, 308], [98, 324], [74, 324], [60, 300]], NEGRO, NEGRO_B, 1),
    pieza([[240, 108], [330, 98], [395, 128], [416, 160], [424, 340], [462, 382], [454, 420], [430, 436], [388, 436], [330, 420], [266, 388], [220, 324], [158, 270], [176, 210], [198, 150]], NEGRO, NEGRO_B),
    pieza([[76, 62], [95, 52], [152, 58], [200, 76], [246, 106], [228, 138], [198, 160], [148, 142], [106, 110]], NEGRO, NEGRO_B),
    pieza([[360, 104], [408, 50], [444, 30], [454, 65], [448, 98], [428, 134], [400, 162], [376, 128]], NEGRO, NEGRO_B),
    pieza([[226, 104], [239, 64], [270, 98], [248, 112]], "#ffffff", "#7a7486", 0),
    pieza([[334, 102], [359, 66], [376, 100]], "#ffffff", "#7a7486", 0)
  ];
  const dentro = [
    pieza([[346, 582], [368, 500], [410, 456], [480, 430], [548, 434], [602, 456], [654, 510], [678, 570], [686, 625], [670, 708], [638, 762], [566, 810], [500, 816], [430, 800], [400, 700]], CREMA, CREMA_B),
    pieza([[200, 650], [232, 590], [285, 562], [345, 578], [395, 635], [424, 710], [428, 778], [404, 830], [335, 854], [272, 830], [236, 790], [212, 730]], ROSA, ROSA_B),
    pieza([[264, 655], [286, 640], [302, 660], [326, 630], [350, 655], [362, 690], [358, 720], [343, 740], [320, 746], [296, 734], [274, 702]], NEGRO, NEGRO_B, 1),
    pieza([[238, 215], [248, 175], [275, 145], [300, 134], [332, 140], [354, 168], [376, 188], [394, 168], [406, 154], [416, 188], [458, 208], [478, 228], [486, 252], [478, 284], [452, 324], [420, 352], [370, 368], [332, 364], [288, 347], [252, 320], [238, 290]], ROSA, ROSA_B),
    pieza([[338, 112], [360, 98], [380, 128], [382, 156], [362, 152], [344, 136]], ROSA, ROSA_B, 1),
    pieza([[112, 100], [150, 99], [190, 122], [162, 140], [122, 118]], CREMA, CREMA_B, 1)
  ];
  const aro = (color, grueso) => [{ ...trazo(cola, color, 2.2 * e + grueso), sinBordar: true }, ...grandes.map((p) => ({ ...poligono(p.puntos, color, color, grueso * 2), sinBordar: true })), { ...circulo(s([104, 798]), 54 * K, color, color, grueso * 2), sinBordar: true }];
  const pinta = (p) => ({ ...poligono(p.puntos, p.color, p.borde, 0.7), bordado: { giro: p.color === ROSA ? 45 : -30, costura: null, hilo: "#ffffff" } });
  return [
    ...aro("#8a3a52", 0.75),
    { ...trazo(cola, CREMA_B, 2.2 * e), sinBordar: true }, { ...trazo(cola, CREMA, 1.2 * e), sinBordar: true },
    { ...circulo(s([104, 798]), 54 * K, NEGRO, NEGRO_B, 0.7), sinBordar: true },
    ...grandes.map(pinta), ...dentro.map(pinta),
    ovalo(461, 499, 24, 45, 0, ROSA, ROSA_B, 0.6), ovalo(520, 600, 27, 44, 14, ROSA, ROSA_B, 0.6), ovalo(626, 468, 26, 42, 14, ROSA, ROSA_B, 0.6), ovalo(662, 592, 23, 40, 52, ROSA, ROSA_B, 0.6),
    // La cara: el ojo, el morro y la boca abierta
    ovalo(300, 190, 29, 41, 4, "#ffffff", "#1d1824", 0.5), ovalo(313, 193, 16, 31, 4, "#2f6fb8", "#1d1824", 0.35), ovalo(314, 198, 8, 20, 4, "#1d1824", "#1d1824", 0.1), ovalo(307, 176, 7, 9, 0, "#ffffff", "#ffffff", 0.1),
    ovalo(432, 209, 29, 20, 6, NEGRO, NEGRO_B, 0.5),
    { ...poligono(alisar([[328, 264], [365, 280], [405, 280], [440, 266], [428, 308], [402, 342], [370, 348], [344, 328]], 1).map(s), "#a02c3e", "#5a1220", 0.5), sinBordar: true },
    ovalo(374, 328, 24, 13, 8, "#ff9a90", "#ff9a90", 0.1)
  ];
}

// Perrito: el aro de pelo blanco con sus manchas marrones, las orejas caídas (una la levanta de vez en cuando), la cola,
// que menea deprisa, las dos patitas en el borde de la foto y el collar rojo con su chapa. Orejas y cola, detrás
function perrito() {
  const [ancho, alto, cx, cy] = [156, 148, 78, 76];
  const c = [cx, cy];
  const [PELO, BORDE, MANCHA, MANCHA_B, ROJO, ROJO_B] = ["#fff3df", "#8a6a4a", "#b8713a", "#5e3212", "#e8434c", "#7a1018"];
  const oreja = (lado, clase) => {
    // Nace arriba, se dobla y cuelga por fuera del aro
    const [x, y] = polar(c, 50, 270 + lado * 36);
    const hoja = alisar([[-13, 10], [-11, -7], [2, -13], [15, -10], [25, 2], [30, 18], [28, 31], [20, 37], [11, 31], [5, 18]], 3).map(([a, b]) => [x + lado * a, y + b]);
    const dentro = alisar([[11, 2], [18, 8], [22, 19], [20, 28], [15, 24], [11, 14]], 2).map(([a, b]) => [x + lado * a, y + b]);
    return { clase, estilo: `transform-origin: ${redondo(x)}px ${redondo(y - 4)}px`, formas: [poligono(hoja, MANCHA, MANCHA_B, 1.8), { ...poligono(dentro, "#8f4f22", "#8f4f22", 0.4), sinBordar: true }] };
  };
  const cola = alisar([polar(c, 48, 38), polar(c, 60, 32), polar(c, 68, 22), polar(c, 71, 8), polar(c, 68, -4)], 3);
  const base = polar(c, 50, 37);
  const detras = [{ clase: "cola", estilo: `transform-origin: ${redondo(base[0])}px ${redondo(base[1])}px`, formas: [trazo(cola, MANCHA_B, 11.5), trazo(cola, MANCHA, 8.2), trazo(cola.slice(Math.round(cola.length * 0.7)), PELO, 8.2)] }];
  const mancha = (desde, hasta) => ({ ...arco(c, 50.5, desde, hasta, MANCHA, 9), sinBordar: true });
  const aro = { clase: "aro", estilo: "", formas: [
    arco(c, 50.5, 0, 360, BORDE, 12), arco(c, 50.5, 0, 360, PELO, 9), mancha(284, 344), mancha(168, 200),
    ...[[218, 2], [232, 1.5], [14, 1.8], [350, 0]].filter(([, r]) => r).map(([g, r]) => ({ ...circulo(polar(c, 50.5, g), r, MANCHA, MANCHA, 0.2), sinBordar: true })),
    // El collar, abajo
    arco(c, 50.5, 50, 130, ROJO_B, 12), arco(c, 50.5, 50, 130, ROJO, 8.6)
  ] };
  const patita = (g, clase) => {
    const [x, y] = polar(c, 47, g);
    return { clase, estilo: "", formas: [elipse(x, y, 11, 9, 0, PELO, BORDE, 1.7), ...[-3.6, 3.6].map((dx) => trazo([[x + dx, y + 1.6], [x + dx, y + 6.6]], BORDE, 1.5))] };
  };
  const [hx, hy] = polar(c, 62, 90);
  const hueso = [[-4.2, -1.2], [-5.4, -2.8], [-3.2, -3.4], [-2.4, -1.2], [2.4, -1.2], [3.2, -3.4], [5.4, -2.8], [4.2, 0], [5.4, 2.8], [3.2, 3.4], [2.4, 1.2], [-2.4, 1.2], [-3.2, 3.4], [-5.4, 2.8], [-4.2, 0]].map(([a, b]) => [hx + a * 0.9, hy + b * 0.9]);
  const chapa = { clase: "chapa", estilo: `transform-origin: ${cx}px ${redondo(cy + 54)}px`, formas: [{ ...circulo([cx, cy + 54.5], 2.6, "#ffe08a", "#7a5408", 1.2), sinBordar: true }, circulo([hx, hy], 8.2, "#ffc93a", "#7a5408", 1.6), { ...poligono(hueso, "#fffaf0", "#7a5408", 0.8), sinBordar: true }] };
  const css = `.cola { animation: cola 0.42s ease-in-out infinite alternate; }
    .oreja { animation: oreja 4.4s ease-in-out infinite; }
    .oreja2 { animation: oreja2 4.4s ease-in-out -1.9s infinite; }
    .pata { animation: salta 1.7s ease-in-out infinite; }
    .pata2 { animation: salta 1.7s ease-in-out -0.85s infinite; }
    .chapa { animation: chapa 0.84s ease-in-out infinite alternate; }
    @keyframes cola { from { transform: rotate(-9deg); } to { transform: rotate(9deg); } }
    @keyframes oreja { 0%, 70%, 100% { transform: rotate(0deg); } 77% { transform: rotate(16deg); } 84% { transform: rotate(-3deg); } 91% { transform: rotate(8deg); } }
    @keyframes oreja2 { 0%, 70%, 100% { transform: rotate(0deg); } 77% { transform: rotate(-16deg); } 84% { transform: rotate(3deg); } 91% { transform: rotate(-8deg); } }
    @keyframes salta { 0%, 55%, 100% { transform: translateY(0); } 28% { transform: translateY(-4.5px); } }
    @keyframes chapa { from { transform: rotate(-8deg); } to { transform: rotate(8deg); } }
    @media (prefers-reduced-motion: reduce) { .cola, .oreja, .oreja2, .pata, .pata2, .chapa { animation: none; } }`;
  return {
    id: "perrito", ancho, alto, cx, cy,
    detras: { ancho, alto, css, grupos: detras },
    delante: { ancho, alto, css, grupos: [aro, oreja(-1, "oreja"), oreja(1, "oreja2"), chapa, patita(143, "pata"), patita(37, "pata2")] }
  };
}

// Arcoíris (rehecho 2026-12-16; antes, cinco aros finos): el arco de verdad, de nube a nube por encima de la foto, con unos
// destellos que lo recorren, uno tras otro. De la nube izquierda llueve y, por detrás de la otra, sale el sol, que gira
function arcoiris() {
  const [ancho, alto, cx, cy] = [166, 150, 83, 78];
  const c = [cx, cy];
  const bola = (bolas, [x, y]) => Array.from({ length: 120 }, (_, k) => {
    const [dx, dy] = [Math.cos(rad(k * 3)), Math.sin(rad(k * 3))];
    let r = 0;
    for (const [bx, by, br] of bolas) {
      const b = bx * dx + by * dy;
      const disc = b * b - (bx * bx + by * by - br * br);
      if (disc >= 0) r = Math.max(r, b + Math.sqrt(disc));
    }
    return polar([x, y], r, k * 3);
  });
  const COLORES = ["#8a5ae0", "#3f9cf0", "#4cc35c", "#ffd83a", "#ff9430", "#f2453f"]; // de dentro a fuera
  const [R0, PASO] = [50.6, 3];
  const arcoDe = (desde, hasta, colores) => colores.map((color, k) => ({ ...arco(c, R0 + k * PASO, desde, hasta, color, PASO + 0.3), sinBordar: true }));
  const medio = R0 + 2.5 * PASO;
  const suelo = [{ ...arco(c, 51.4, 10, 170, "#1f5f92", 8.4), sinBordar: true }, arco(c, 51.4, 10, 170, "#8ed4ff", 5.6)];
  const puente = [
    { ...arco(c, medio, 160, 380, "#3b1f5e", 6 * PASO + 3.4), sinBordar: true }, ...arcoDe(160, 380, COLORES),
    // Costuras: una por el verde-amarillo, como en los demás
    { ...arco(c, R0 + 1.5 * PASO, 168, 372, "#ffffff", 0.7), discontinuo: true }, { ...arco(c, R0 + 3.5 * PASO, 168, 372, "#ffffff", 0.7), discontinuo: true }
  ];
  // (2026-12-17, pedido: el reflejo blanco que lo recorría quedaba mal)
  const recorre = [[186, 3.6, 4], [203, 1.4, 5.4], [220, 4.2, 4.4], [237, 2, 6], [254, 4.4, 4.6], [271, 1.6, 6.2], [288, 3.8, 4.6], [305, 1.8, 5.6], [322, 4.2, 4.4], [339, 2.2, 5]].map(([g, banda, e], k) => {
    const [x, y] = polar(c, R0 + banda * PASO, g);
    return { clase: "recorre", estilo: `transform-origin: ${redondo(x)}px ${redondo(y)}px; --t: ${redondo(k * 0.19 - 4)}s`, formas: [quieta(poligono(Array.from({ length: 8 }, (_, i) => polar([x, y], i % 2 ? e * 0.3 : e, i * 45 - 90)), "#ffffff", "#ffffff", 0.3))] };
  });
  const [sx, sy] = [cx + 64, cy + 5];
  const sol = [
    poligono(Array.from({ length: 24 }, (_, k) => polar([sx, sy], k % 2 ? 11.6 : 17.4, k * 15)), "#ffb52e", "#8a4a06", 1.5),
    circulo([sx, sy], 10.4, "#ffe14d", "#8a4a06", 1.4)
  ];
  const nubes = [
    { en: [cx - 53, cy + 26], bolas: [[-15, 5, 8], [-6, -3, 11], [7, -5, 12], [17, 4, 9], [1, 7, 9]] },
    { en: [cx + 53, cy + 26], bolas: [[-17, 4, 9], [-7, -5, 12], [6, -3, 11], [15, 5, 8], [-1, 7, 9]] }
  ].map(({ en, bolas }) => [poligono(bola(bolas, en), "#ffffff", "#5f86b8", 1.8), ...costuraDeBolas(bolas.map(([x, y, r]) => [en[0] + x, en[1] + y, r]), "#9ab8d8")].map((forma) => (forma.poligono ? { ...forma, sinBordar: true } : forma)));
  // La cara de la nube del sol
  const [fx, fy] = [cx + 53, cy + 27];
  const cara = [
    ...[-5.6, 5.6].flatMap((dx) => [circulo([fx + dx, fy], 1.7, "#23355a", "#23355a", 0.1), elipse(fx + dx * 1.7, fy + 3.2, 2.2, 1.4, 0, "#ffb3cd", "#ffb3cd", 0.1)]),
    trazo(alisar([[fx - 2.4, fy + 1.8], [fx, fy + 4.2], [fx + 2.4, fy + 1.8]], 2), "#23355a", 1.3)
  ].map((forma) => ({ ...forma, sinBordar: true }));
  const gota = (x, y, k) => ({ clase: "gota", estilo: `--t: ${redondo(-k * 0.55)}s`, formas: [{ ...poligono(alisar([[x, y - 5], [x + 2.7, y + 0.4], [x + 1.7, y + 3.2], [x - 1.7, y + 3.2], [x - 2.7, y + 0.4], [x, y - 5]], 2), "#5ab8ff", "#1c5a94", 1), sinBordar: true }] });
  const brillo = (g, r, e, k) => {
    const [x, y] = polar(c, r, g);
    return { clase: "brillo", estilo: `transform-origin: ${redondo(x)}px ${redondo(y)}px; --t: ${redondo(-k * 0.8)}s`, formas: [{ ...poligono(Array.from({ length: 8 }, (_, i) => polar([x, y], i % 2 ? e * 0.36 : e, i * 45 - 90)), "#fffbe0", "#b07a1a", 1), sinBordar: true }] };
  };
  const css = `.recorre { opacity: 0; animation: recorre 4s ease-in-out var(--t) infinite; }
    .sol { transform-origin: ${sx}px ${sy}px; animation: sol 14s linear infinite; }
    .nube { animation: nube 4.2s ease-in-out infinite; }
    .nube2 { animation: nube 4.2s ease-in-out -2.1s infinite; }
    .gota { animation: gota 1.65s ease-in var(--t) infinite; }
    .brillo { animation: brillo 2.4s ease-in-out var(--t) infinite; }
    @keyframes recorre { 0%, 26%, 100% { transform: scale(0) rotate(0deg); opacity: 0; } 12% { transform: scale(1) rotate(45deg); opacity: 1; } }
    @keyframes sol { to { transform: rotate(360deg); } }
    @keyframes nube { 0%, 100% { transform: translateX(-1.6px); } 50% { transform: translateX(1.6px); } }
    @keyframes gota { 0% { transform: translateY(-12px); opacity: 0; } 20%, 70% { opacity: 1; } 100% { transform: translateY(9px); opacity: 0; } }
    @keyframes brillo { 0%, 100% { transform: scale(0.2) rotate(0deg); opacity: 0; } 50% { transform: scale(1) rotate(45deg); opacity: 1; } }
    @media (prefers-reduced-motion: reduce) { .recorre, .sol, .nube, .nube2, .gota, .brillo { animation: none; } }`;
  return {
    id: "arcoiris", ancho, alto, cx, cy, css,
    grupos: [
      { clase: "suelo", estilo: "", formas: suelo }, { clase: "puente", estilo: "", formas: puente }, ...recorre, { clase: "sol", estilo: "", formas: sol },
      brillo(232, 69, 6, 0), brillo(288, 70, 7, 1), brillo(326, 69, 5, 2),
      ...[[-64, 47], [-53, 50], [-42, 53]].map(([x, y], k) => gota(cx + x, cy + y, k)),
      { clase: "nube", estilo: "", formas: nubes[0] }, { clase: "nube2", estilo: "", formas: [...nubes[1], ...cara] }
    ]
  };
}

// Latido (rehecho 2026-12-16; antes, el contorno de un corazón detrás de la foto): un collar de corazones, del rojo de
// abajo al rosa claro de arriba. Late el grande y el latido sube por los dos lados, de corazón en corazón
function latido() {
  const [ancho, alto, cx, cy] = [152, 156, 76, 73];
  const c = [cx, cy];
  const corazon = ([x, y], e, giro, relleno, borde, grueso) => poligono(girar([
    [0, 1], ...curva([0, 1], [-0.98, -0.2], [-0.62, 0.6], 7), ...curva([-0.98, -0.2], [-0.52, -0.82], [-1.06, -0.8], 6), ...curva([-0.52, -0.82], [0, -0.42], [-0.12, -0.84], 5),
    ...curva([0, -0.42], [0.52, -0.82], [0.12, -0.84], 5), ...curva([0.52, -0.82], [0.98, -0.2], [1.06, -0.8], 6), ...curva([0.98, -0.2], [0, 1], [0.62, 0.6], 7).slice(0, -1)
  ].map(([a, b]) => [a * e, b * e]), giro).map(([a, b]) => [x + a, y + b]), relleno, borde, grueso);
  const aro = [{ ...arco(c, 51, 0, 360, "#7a0f34", 8), sinBordar: true }, arco(c, 51, 0, 360, "#ff5a86", 5)];
  const tono = (t) => [mezcla("#ee2c50", "#ffc9dc", t), mezcla("#6e0a24", "#b8406e", t)];
  const PASOS = [34, 59, 82, 103, 122.5, 141, 160, 180];
  const chicos = PASOS.flatMap((a, k) => (a === 180 ? [1] : [-1, 1]).map((lado) => {
    const t = (k + 1) / PASOS.length;
    const p = polar(c, 55.5 - t * 1.5, 90 + lado * a);
    const [relleno, borde] = tono(t);
    return { clase: "chico", estilo: `transform-origin: ${redondo(p[0])}px ${redondo(p[1])}px; animation-delay: ${redondo((k + 1) * 0.1)}s`, formas: [corazon(p, 11.6 - t * 3.2, -lado * Math.sin(rad(a)) * 16, relleno, borde, 1.5)] };
  }));
  const [gx, gy] = [cx, cy + 53];
  const [rojo, granate] = tono(0);
  const grande = [
    corazon([gx, gy], 21, 0, rojo, granate, 2),
    { ...trazo(alisar([[gx - 13.6, gy - 8], [gx - 12.4, gy - 12.4], [gx - 8, gy - 13.4]], 2), "#ffc9d6", 2.4), sinBordar: true }
  ];
  const sube = (x, y, e, k) => ({ clase: "sube", estilo: `transform-origin: ${x}px ${y}px; animation-delay: ${k}s`, formas: [corazon([x, y], e, k ? 14 : -14, "#ff8fb0", "#a02050", 1.2)] });
  const css = `.grande { transform-origin: ${gx}px ${gy}px; animation: pumpum 1.8s ease-in-out infinite; }
    .chico { animation: pum 1.8s ease-in-out infinite backwards; }
    .sube { opacity: 0; animation: sube 3.6s ease-out infinite backwards; }
    @keyframes pumpum { 0%, 44%, 100% { transform: scale(1); } 9% { transform: scale(1.17); } 19% { transform: scale(0.97); } 29% { transform: scale(1.1); } }
    @keyframes pum { 0%, 34%, 100% { transform: scale(1); } 13% { transform: scale(1.36); } 24% { transform: scale(0.94); } }
    @keyframes sube { 0% { transform: translateY(14px) scale(0.3); opacity: 0; } 25%, 60% { opacity: 1; } 100% { transform: translateY(-16px) scale(1.1); opacity: 0; } }
    @media (prefers-reduced-motion: reduce) { .grande, .chico, .sube { animation: none; } }`;
  return {
    id: "latido", ancho, alto, cx, cy, css,
    grupos: [{ clase: "aro", estilo: "", formas: aro }, sube(cx - 46, cy + 56, 5.4, 0), sube(cx + 46, cy + 56, 5.4, 1.8), ...[...chicos].reverse(), { clase: "grande", estilo: "", formas: grande }]
  };
}

// Chispazo (rehecho 2026-12-16; antes, zigzags blancos de lado a lado de la foto): un anillo de corriente en zigzag, que
// cambia de forma tres veces (como la electricidad de los dibujos animados), tres rayos clavados en él y los calambres,
// que saltan por encima de la foto
function chispazo() {
  const [ancho, alto, cx, cy] = [164, 164, 82, 82];
  const c = [cx, cy];
  const [AMARILLO, BORDE] = ["#ffd21f", "#6e4300"];
  const aro = [{ ...arco(c, 51.4, 0, 360, "#14183c", 8.6), sinBordar: true }, { ...arco(c, 51.4, 0, 360, "#2f3a86", 5.8), sinBordar: true }];
  const corriente = (f) => {
    const vuelta = (n, dentro, fuera, gira) => {
      const puntos = Array.from({ length: n * 2 }, (_, k) => polar(c, (k % 2 ? dentro : fuera) + (azarDe(k, f + gira) - 0.5) * 7, gira + (k * 180) / n + (azarDe(k, f + 9 + gira) - 0.5) * 8));
      return [...puntos, puntos[0], puntos[1]];
    };
    const [a, b] = [vuelta(15, 49.5, 61, 4), vuelta(13, 47.5, 56.5, 11)];
    return [trazo(b, "#1f5fd0", 4.4), trazo(b, "#c4f1ff", 2), trazo(a, BORDE, 6.4), trazo(a, AMARILLO, 3.6), trazo(a, "#fff6b8", 1.1)].map((forma) => ({ ...forma, sinBordar: true }));
  };
  const aros = [0, 1, 2].map((f) => ({ clase: `f f${f}`, estilo: "", formas: corriente(f), escondido: f > 0 }));
  // Un calambre: de un punto del aro a otro, en zigzag y metiéndose en la foto
  const calambre = (desde, hasta, hondo, k) => {
    const N = 9;
    const puntos = Array.from({ length: N + 1 }, (_, i) => {
      const t = i / N;
      const lado = i === 0 || i === N ? 0 : (i % 2 ? 1 : -1) * (2.6 + azarDe(i, k) * 2.4);
      return polar(c, 51 - hondo * Math.sin(Math.PI * t) + lado, desde + (hasta - desde) * t);
    });
    return { clase: "calambre", estilo: `--t: ${redondo(-k * 0.7)}s`, formas: [{ ...trazo(puntos, "#1f5fd0", 4.2), sinBordar: true }, { ...trazo(puntos, "#d8f6ff", 2), sinBordar: true }] };
  };
  const RAYO = [[2, -19], [12, -19], [5.4, -5.4], [13, -5.4], [-7.4, 19], [-2.4, 2.4], [-10.4, 2.4]];
  // La costura, calcando el zigzag entero: encoger se salta las puntas cerradas y cruzaba el rayo por el medio
  const dentro = RAYO.map((v, i) => {
    const normal = ([ax, ay], [bx, by]) => [-(by - ay) / Math.hypot(bx - ax, by - ay), (bx - ax) / Math.hypot(bx - ax, by - ay)];
    const [a, b] = [normal(RAYO[(i + RAYO.length - 1) % RAYO.length], v), normal(v, RAYO[(i + 1) % RAYO.length])];
    const k = 2.5 / (1 + a[0] * b[0] + a[1] * b[1]);
    return [v[0] + (a[0] + b[0]) * k, v[1] + (a[1] + b[1]) * k];
  });
  const rayo = (g, r, e, giro, k) => {
    const [x, y] = polar(c, r, g);
    const pon = (puntos) => girar(puntos.map(([a, b]) => [a * e, b * e]), giro).map(([a, b]) => [x + a, y + b]);
    return { clase: "rayo", estilo: `transform-origin: ${redondo(x)}px ${redondo(y)}px; --t: ${redondo(-k * 0.6)}s`, formas: [{ ...poligono(pon(RAYO), k === 1 ? "#ffbe2e" : "#ffe14d", BORDE, 2.2), bordado: { giro: 45, costura: "#a8680a", escala: 0.75, costuraPuntos: pon(dentro), hilo: "#ffffff" } }] };
  };
  const chispa = (g, r, e, k) => {
    const [x, y] = polar(c, r, g);
    return { clase: "chispa", estilo: `transform-origin: ${redondo(x)}px ${redondo(y)}px; --t: ${redondo(-k * 0.45)}s`, formas: [{ ...poligono(Array.from({ length: 8 }, (_, i) => polar([x, y], i % 2 ? e * 0.34 : e, i * 45 + 20)), "#eafcff", "#1f5fd0", 1), sinBordar: true }] };
  };
  const css = `.f { animation: f 0.48s step-end infinite; }
    .f1 { opacity: 0; animation-delay: -0.32s; }
    .f2 { opacity: 0; animation-delay: -0.16s; }
    .calambre { animation: calambre 2.8s linear var(--t) infinite; }
    .rayo { animation: rayo 1.8s ease-in-out var(--t) infinite; }
    .chispa { animation: chispa 1.35s ease-out var(--t) infinite; }
    @keyframes f { 0% { opacity: 1; } 33.4%, 100% { opacity: 0; } }
    @keyframes calambre { 0%, 100% { opacity: 0; } 3%, 9% { opacity: 1; } 12% { opacity: 0.3; } 15%, 22% { opacity: 1; } 28% { opacity: 0; } }
    @keyframes rayo { 0%, 60%, 100% { transform: scale(1) rotate(0deg); } 68% { transform: scale(1.14) rotate(-5deg); } 76% { transform: scale(1.08) rotate(5deg); } 84% { transform: scale(1.12) rotate(-3deg); } }
    @keyframes chispa { 0% { transform: scale(0.2); opacity: 1; } 60% { transform: scale(1) rotate(40deg); opacity: 1; } 100% { transform: scale(0.3) rotate(80deg); opacity: 0; } }
    @media (prefers-reduced-motion: reduce) { .f, .calambre, .rayo, .chispa { animation: none; } .f0 { opacity: 1; } }`;
  return {
    id: "chispazo", ancho, alto, cx, cy, css,
    grupos: [
      { clase: "aro", estilo: "", formas: aro }, ...aros, calambre(150, 246, 13, 0), calambre(318, 398, 13, 1), calambre(72, 130, 11, 2),
      rayo(312, 58, 1.18, 14, 0), rayo(148, 59, 1.06, 10, 1), rayo(52, 58, 0.86, 6, 2),
      chispa(204, 70, 6, 0), chispa(262, 70, 5, 1), chispa(14, 70, 5.4, 2)
    ]
  };
}

// ---------- Noche estrellada, Astronauta, Ranita, Carpas koi, Ditto, Panal, Auriculares y Cactus (2026-12-17) ----------

// Un aro de contorno libre: el radio de fuera (y el de dentro), un número o una función del ángulo. El hilo va en el
// relleno, los bordes aparte (así no se ve la juntura) y, si se pide, una costura a ese radio
function anillo(c, fuera, dentro, relleno, borde, { grueso = 1.8, giro = 45, hilo = "#ffffff", costura = null, en = 0 } = {}) {
  const de = (r) => Array.from({ length: 121 }, (_, k) => polar(c, typeof r === "function" ? r(k * 3) : r, k * 3));
  const [f, d] = [de(fuera), de(dentro)];
  return [
    { ...poligono([...f, ...[...d].reverse()], relleno, relleno, 0.1), bordado: { giro, costura: null, hilo } },
    quieta(trazo(f, borde, grueso)), quieta(trazo(d, borde, grueso)),
    ...(costura ? [{ ...trazo(de(en), costura, COSTURA.grueso), discontinuo: true }] : [])
  ];
}
// Un radio que pasa suave por unos puntos [ángulo, radio] puestos alrededor (para los contornos blandos)
const contorno = (puntos) => {
  const lista = [...puntos].sort((a, b) => a[0] - b[0]);
  const total = lista.length;
  return (g0) => {
    const g = ((g0 % 360) + 360) % 360;
    let i = lista.findIndex(([a], k) => a <= g && (k + 1 < total ? lista[k + 1][0] : 999) > g);
    if (i < 0) i = total - 1;
    const p = [-1, 0, 1, 2].map((d) => lista[(i + d + total) % total]);
    const largo = (p[2][0] - p[1][0] + 360) % 360;
    const t = ((g - p[1][0] + 360) % 360) / largo;
    const [a, b, d, e] = p.map(([, r]) => r);
    return 0.5 * (2 * b + (d - a) * t + (2 * a - 5 * b + 4 * d - e) * t * t + (3 * b - a - 3 * d + e) * t * t * t);
  };
};
const enPunto = ([x, y]) => `transform-origin: ${redondo(x)}px ${redondo(y)}px`;

// Noche estrellada: el cuadro de Van Gogh, como su ruleta. El aro ES el cielo: pinceladas que corren alrededor, cada fila a
// su paso, con dos remolinos, la luna y las estrellas con sus halos; a la izquierda, el ciprés; abajo, el pueblo encendido
function noche() {
  const [ancho, alto, cx, cy] = [148, 144, 76, 74];
  const c = [cx, cy];
  const en = (x, y) => [cx + x, cy + y];
  const [TINTA, CIELO] = ["#0f1c4e", "#2450a4"];
  const cielo = [arco(c, 53.8, 0, 360, TINTA, 16), { ...arco(c, 53.8, 0, 360, CIELO, 13.2), bordado: { giro: 45, costura: null, hilo: "#ffffff" } }];
  const fila = (clase, r, trozos, colores) => {
    const formas = [];
    for (let g = 0, k = 0; g < 354; k++) {
      const largo = trozos[k % trozos.length];
      formas.push(quieta(arco(c, r, g, Math.min(g + largo, 355), colores[k % colores.length], 2.2)));
      g += largo + 6;
    }
    return { clase, estilo: "", formas };
  };
  // Un astro: su disco de cielo y, alrededor del centro, un anillo de pinceladas doradas que gira
  const astro = (g, rr, r, dura, centro) => {
    const p = polar(c, rr, g);
    const trozos = r > 9 ? 9 : 7;
    return [
      { clase: "quieto", estilo: "", formas: [quieta(circulo(p, r, "#3f74c8", TINTA, 1.4))] },
      { clase: "gira", estilo: `${enPunto(p)}; animation-duration: ${dura}s`, formas: Array.from({ length: trozos }, (_, k) => quieta(trazo([0, 0.25, 0.5, 0.75, 1].map((t) => polar(p, r * 0.73, (k + t * 0.5) * (360 / trozos))), k % 2 ? "#f6e6a0" : "#ffd84a", r * 0.24))) },
      { clase: "quieto", estilo: "", formas: centro(p) }
    ];
  };
  const estrella = (g, rr, r, dura) => astro(g, rr, r, dura, (p) => [quieta(circulo(p, r * 0.4, "#fff6c8", "#e8a02c", 1.1))]);
  const luna = astro(319, 58.5, 13.4, 22, (p) => [quieta(circulo(p, 7.2, "#ffe26a", "#8a4a08", 1.2)), quieta(creciente(p, 7.2, [3.4, -2.2], 6.2, "#f2922a", "#8a4a08"))]);
  // Un remolino: dos brazos que se enroscan, girando despacio
  const remolino = (g, rr, r, lado, dura) => {
    const p = polar(c, rr, g);
    const brazo = (giro) => Array.from({ length: 20 }, (_, k) => polar(p, 1 + (r - 3) * (k / 19), giro + lado * k * 21));
    return [
      { clase: "quieto", estilo: "", formas: [quieta(circulo(p, r, "#2f5fb8", TINTA, 1.4))] },
      { clase: lado > 0 ? "gira" : "gira alreves", estilo: `${enPunto(p)}; animation-duration: ${dura}s`, formas: [0, 180].flatMap((giro) => [quieta(trazo(brazo(giro), TINTA, r * 0.36)), quieta(trazo(brazo(giro), giro ? "#8fc0ea" : "#f6e6a0", r * 0.22))]) }
    ];
  };
  // El ciprés, pegado al aro, y el pueblo en sus lomas
  const cipres = [
    poligono(suave([[-45, 57], [-54, 49], [-60, 41], [-62, 31], [-68, 23], [-66, 12], [-70, 2], [-66, -8], [-67, -18], [-61, -36], [-57, -20], [-58, -9], [-52, 1], [-53, 11], [-46, 20], [-46, 29], [-38, 38], [-34, 52]].map((p) => en(...p)), 2), "#2a6a44", "#08180f", 1.6),
    ...[[[-50, 44], [-57, 26], [-58, 10]], [[-60, 6], [-62, -6], [-61, -20]], [[-43, 46], [-49, 32], [-51, 20]]].map((p) => quieta(trazo(alisar(p.map((q) => en(...q)), 2), "#7abf5e", 1.9)))
  ];
  const matita = [poligono(suave([[-34, 55], [-37, 45], [-34, 37], [-32, 24], [-28, 36], [-27, 46], [-24, 55]].map((p) => en(...p)), 2), "#2a6a44", "#08180f", 1.4), quieta(trazo([en(-31, 48), en(-32, 34)], "#7abf5e", 1.6))];
  const casa = (x, y, w, h, tejado) => [
    quieta(poligono([en(x, y + 6), en(x, y - h), en(x + w, y - h), en(x + w, y + 6)], "#5a82c8", "#0a1234", 1.3)),
    poligono([en(x - 1.6, y - h + 0.4), en(x + w / 2, y - h - 6), en(x + w + 1.6, y - h + 0.4)], tejado, "#0a1234", 1.3)
  ];
  const pueblo = [
    ...casa(-19, 45, 11, 5.4, "#e08a3a"), ...casa(14, 45, 11, 5.4, "#c8643a"), ...casa(27, 41, 10, 4.6, "#e08a3a"),
    quieta(poligono([en(-3.6, 52), en(-3.6, 35), en(4.6, 35), en(4.6, 52)], "#7aa0e0", "#0a1234", 1.3)), poligono([en(-5.4, 35.4), en(0.5, 21), en(6.4, 35.4)], "#3a5aa8", "#0a1234", 1.3)
  ];
  const loma = (cima, color, desde, hasta) => {
    const fuera = [];
    for (let g = desde; g <= hasta; g += 3) fuera.push(polar(c, 62, g));
    return poligono([...cima.map((p) => en(...p)), ...fuera], color, "#0a2030", 1.6);
  };
  const lomas = [
    loma(alisar([[-35, 52], [-24, 47.5], [-12, 47], [0, 49], [14, 48], [26, 43.5], [36, 38], [44, 34], [52.5, 33]], 2), "#2f7a6a", 32, 124),
    loma(alisar([[-36, 51], [-22, 52], [-8, 55], [8, 56.5], [24, 55.5], [32, 53]], 2), "#1f5a5e", 59, 125)
  ];
  const ventanas = [[-16.4, 41.4], [-10.6, 41.4], [0.5, 40.4], [16.8, 41.4], [22.2, 41.4], [32, 38]].map(([x, y], k) => ({
    clase: "ventana", estilo: `animation-delay: ${redondo(-k * 1.7)}s`, formas: [quieta(poligono([en(x - 1.3, y - 1.6), en(x + 1.3, y - 1.6), en(x + 1.3, y + 1.8), en(x - 1.3, y + 1.8)], "#ffe26a", "#ffe26a", 0.3))]
  }));
  const css = `.f1, .f2, .f3 { transform-origin: ${cx}px ${cy}px; animation: gira 70s linear infinite; }
    .f2 { animation: gira 100s linear infinite reverse; }
    .f3 { animation-duration: 52s; }
    .gira { animation: gira 20s linear infinite; }
    .alreves { animation-direction: reverse; }
    .ventana { animation: luz 6.4s ease-in-out infinite; }
    @keyframes gira { to { transform: rotate(360deg); } }
    @keyframes luz { 0%, 62%, 100% { opacity: 1; } 74%, 84% { opacity: 0.25; } }
    @media (prefers-reduced-motion: reduce) { .f1, .f2, .f3, .gira, .alreves, .ventana { animation: none; } }`;
  return {
    id: "noche", ancho, alto, cx, cy, css,
    grupos: [
      { clase: "cielo", estilo: "", formas: cielo },
      fila("f1", 49.4, [9, 16, 12, 21], ["#8fc0ea", "#5f9fe0", "#8fc0ea"]), fila("f2", 53.8, [14, 8, 20], ["#5f9fe0", "#f6e6a0", "#3f86dc", "#8fc0ea"]), fila("f3", 58.2, [18, 10, 13, 7], ["#8fc0ea", "#3f86dc", "#bfe0f8"]),
      ...remolino(282, 59, 8.4, -1, 17), ...remolino(257, 57, 12.6, 1, 26),
      ...estrella(221, 57, 7.4, 13), ...luna, ...estrella(350, 57.4, 7.8, 15), ...estrella(15, 56.6, 6, 11),
      { clase: "pueblo", estilo: "", formas: [...pueblo, ...lomas] }, ...ventanas, { clase: "cipres", estilo: "", formas: [...matita, ...cipres] }
    ]
  };
}

// Astronauta: la foto, dentro del casco. El visor con su aro dorado, los auriculares a los lados, la antena que parpadea,
// el cuello del traje con sus mandos y un cohete que da vueltas alrededor
function astronauta() {
  const [ancho, alto, cx, cy] = [156, 156, 78, 78];
  const c = [cx, cy];
  const en = (x, y) => [cx + x, cy + y];
  const [BLANCO, GRIS] = ["#f4f6fb", "#5a6488"];
  const antena = [quieta(trazo([polar(c, 58, 311), polar(c, 70, 311)], GRIS, 4.6)), quieta(trazo([polar(c, 58, 311), polar(c, 70, 311)], "#b4bfd8", 2))];
  const oido = (l) => [
    poligono(suave([[l * 55, -13], [l * 64, -13], [l * 68, -9], [l * 68, 9], [l * 64, 13], [l * 55, 13]].map((p) => en(...p)), 1), "#8e9bc0", "#3a4468", 1.6),
    circulo(en(l * 61.5, 0), 5, "#ff7a2f", "#8a3208", 1.4)
  ];
  const casco = [
    ...anillo(c, contorno([[0, 61], [45, 61], [90, 60], [135, 61], [180, 61], [225, 62.5], [270, 63], [315, 62.5]]), 46, BLANCO, GRIS, { hilo: "#aab4d0", costura: "#93a0c6", en: 59 }),
    // Las dos rayas de arriba
    ...[[261, 267], [273, 279]].map(([a, b]) => poligono([polar(c, 51, a), polar(c, 51, b), polar(c, 62.9, b), polar(c, 62.9, a)], "#ff7a2f", "#8a3208", 1.4)),
    { ...arco(c, 49, 0, 360, "#7a4e08", 7.4), sinBordar: true }, arco(c, 49, 0, 360, "#f6c244", 4.8)
  ];
  const cuello = [];
  for (let g = 42; g <= 138; g += 4) cuello.push(polar(c, 69, g));
  for (let g = 138; g >= 42; g -= 4) cuello.push(polar(c, 55.4, g));
  const traje = [
    poligono(suave(cuello, 1), "#4a6fd0", "#1c2c68", 1.8),
    ...[51, 63, 117, 129].map((g) => quieta(trazo([polar(c, 57.6, g), polar(c, 66.8, g)], "#1c2c68", 1.6))),
    poligono(suave(enAro(c, 62.4, 90, [[-13, -5], [13, -5], [13, 5], [-13, 5]]), 1), "#dfe5f4", "#3a4468", 1.4)
  ];
  const MANDOS = [["#ff4a5e", "#7a1020"], ["#ffd23f", "#8a6410"], ["#4be08a", "#12603a"]];
  const mandos = [80.4, 90, 99.6].map((g, k) => ({ clase: "luz", estilo: `animation-delay: ${redondo(-k * 0.6)}s`, formas: [quieta(circulo(polar(c, 62.4, g), 2.5, ...MANDOS[k], 1))] }));
  const brillo = [quieta(arco(c, 40.5, 196, 232, "#ffffff", 4.4)), quieta(circulo(polar(c, 40.5, 243), 2.3, "#ffffff", "#ffffff", 0.1))];
  const lucecitas = [[238, 69.5, 4.6, 0], [204, 70, 3.8, -1.1], [336, 70.5, 4.4, -2], [24, 70.5, 3.6, -0.6]].map(([g, r, t, retraso]) => {
    const p = polar(c, r, g);
    return { clase: "estrella", estilo: `${enPunto(p)}; animation-delay: ${retraso}s`, formas: [quieta(poligono(Array.from({ length: 8 }, (_, k) => polar(p, k % 2 ? t * 0.38 : t, k * 45 - 90)), "#fff2a8", "#b8860b", 0.9))] };
  });
  // El cohete, volando en el sentido del reloj (la punta, por delante)
  const cohete = (puntos) => enAro(c, 69.5, 186, puntos);
  const nave = [
    ...[[-13, 1.9], [-18.6, 1.5], [-23.4, 1.1]].map(([x, r]) => quieta(circulo(cohete([[x, 0.2]])[0], r, "#ffe8c0", "#e0902a", 0.8))),
    quieta(poligono(cohete([[-5.5, -2.4], [-9, -2.6], [-8, -0.9], [-12.4, 0], [-8, 0.9], [-9, 2.6], [-5.5, 2.4]]), "#ffb52e", "#b8480c", 1.1)),
    quieta(poligono(cohete([[-1.5, -3], [-5, -6.4], [-7.4, -6.2], [-5.6, 0], [-7.4, 6.2], [-5, 6.4], [-1.5, 3]]), "#ff4a5e", "#7a1020", 1.2)),
    quieta(poligono(suave(cohete([[-6, -3.2], [2, -4.4], [8, -2.4], [11.6, 0], [8, 2.4], [2, 4.4], [-6, 3.2]]), 1), "#ffffff", "#4a5478", 1.3)),
    quieta(poligono(suave(cohete([[5.4, -3.6], [8.4, -2.4], [11.6, 0], [8.4, 2.4], [5.4, 3.6]]), 1), "#ff4a5e", "#7a1020", 1.1)),
    quieta(circulo(cohete([[1.4, 0]])[0], 1.9, "#5ac8f5", "#1a5a8a", 1))
  ];
  const css = `.antena { animation: luz 1.5s steps(1) infinite; }
    .luz { animation: pulsa 1.8s ease-in-out infinite; }
    .brillo { opacity: 0.75; }
    .estrella { animation: titila 2.6s ease-in-out infinite; }
    .nave { transform-origin: ${cx}px ${cy}px; animation: orbita 16s linear infinite; }
    @keyframes luz { 0%, 100% { opacity: 1; } 50% { opacity: 0.25; } }
    @keyframes pulsa { 0%, 100% { opacity: 1; } 50% { opacity: 0.35; } }
    @keyframes titila { 0%, 100% { transform: scale(1); } 50% { transform: scale(0.45) rotate(45deg); } }
    @keyframes orbita { to { transform: rotate(360deg); } }
    @media (prefers-reduced-motion: reduce) { .antena, .luz, .estrella, .nave { animation: none; } }`;
  return {
    id: "astronauta", ancho, alto, cx, cy, css,
    grupos: [
      ...lucecitas, { clase: "palo", estilo: "", formas: antena }, { clase: "antena", estilo: "", formas: [quieta(circulo(polar(c, 71.4, 311), 4, "#ff4a5e", "#7a1020", 1.3))] },
      { clase: "casco", estilo: "", formas: [...oido(-1), ...oido(1), ...traje, ...casco] }, ...mandos, { clase: "brillo", estilo: "", formas: brillo }, { clase: "nave", estilo: "", formas: nave }
    ]
  };
}

// Ranita: el aro ES la rana, con sus ojos saltones, las ancas y las manitas agarradas a la foto. Sigue con la mirada a una
// mosca y, cuando le pasa por encima... lengüetazo
function ranita() {
  const [ancho, alto, cx, cy] = [148, 158, 74, 90];
  const c = [cx, cy];
  const en = (x, y) => [cx + x, cy + y];
  const [VERDE, BORDE, CLARO] = ["#62c04a", "#235a18", "#d6f29a"];
  const pie = (x, y, giro, e, dedos) => {
    const puntas = dedos.map(([g, l]) => girar([[0, -l * e]], giro + g)[0]).map(([a, b]) => [x + a, y + b]);
    const piezas = [bolita([x, y], 4.4 * e), ...puntas.flatMap((p) => [gorda([[x, y], p], 3.6 * e), bolita(p, 2.9 * e)])];
    return masa(piezas, "#8ad85e", BORDE, 1.5);
  };
  const ancas = [-1, 1].flatMap((l) => [elipse(cx + l * 49, cy + 33, 13.5, 21, l * 38, VERDE, BORDE, 1.8), ...pie(cx + l * 47, cy + 51, l * 152, 1.1, [[-42, 9], [0, 10.5], [42, 9]])]);
  const OJO = [24, -57];
  const cuerpo = [
    ...[-1, 1].map((l) => quieta(circulo(en(l * OJO[0], OJO[1]), 14, BORDE, BORDE, 1.8))),
    arco(c, 53.6, 0, 360, BORDE, 16.4), { ...arco(c, 53.6, 0, 360, VERDE, 13), bordado: { giro: 45, costura: null, hilo: "#ffffff" } },
    { ...arco(c, 53.6, -36, 216, "#ffffff", COSTURA.grueso), discontinuo: true },
    ...[-1, 1].map((l) => ({ ...circulo(en(l * OJO[0], OJO[1]), 13.1, VERDE, VERDE, 0.1), bordado: { giro: 45, costura: null, hilo: "#ffffff" } })),
    // La barriga, más clara
    ...[[BORDE, 9.6], [CLARO, 7]].map(([color, grueso], k) => ({ ...arco(c, 51.4, 46, 134, color, grueso), ...(k ? { bordado: { giro: 45, costura: "#8ab048", hilo: "#8ab048" } } : { sinBordar: true }) })),
    ...[-1, 1].map((l) => quieta(elipse(cx + l * 40.5, cy - 35.5, 5.4, 3.5, l * 48, "#ff9db0", "#ff9db0", 0.1))),
    quieta(trazo(alisar([polar(c, 57.6, 238), polar(c, 51.6, 247), polar(c, 49.6, 260), polar(c, 49.2, 270), polar(c, 49.6, 280), polar(c, 51.6, 293), polar(c, 57.6, 302)], 2), BORDE, 2.2)),
    ...[-4, 4].map((g) => quieta(circulo(polar(c, 56.4, 270 + g), 0.9, BORDE, BORDE, 0.2))),
    ...[-1, 1].map((l) => quieta(circulo(en(l * OJO[0], OJO[1]), 9.6, "#ffffff", BORDE, 1.5)))
  ];
  const pupilas = [-1, 1].flatMap((l) => [quieta(circulo(en(l * OJO[0], OJO[1]), 5.8, "#1c1a24", "#1c1a24", 0.2)), quieta(circulo(en(l * OJO[0] - 2, OJO[1] - 2.2), 1.9, "#ffffff", "#ffffff", 0.1))]);
  const parpados = [-1, 1].flatMap((l) => [quieta(circulo(en(l * OJO[0], OJO[1]), 9.6, "#8ad85e", BORDE, 1.5)), quieta(trazo([-6, -3, 0, 3, 6].map((x) => en(l * OJO[0] + x, OJO[1] + 3 - (x * x) / 14)), BORDE, 2))]);
  const manos = [-1, 1].flatMap((l) => pie(cx + l * 27, cy + 49, l * -24, 1.15, [[-40, 8.6], [0, 10], [40, 8.6]]));
  // La mosca (parada, encima de la cabeza) y la lengua, que sube entre los ojos
  const mosca = en(0, -78);
  const alas = [-1, 1].map((l) => quieta(elipse(mosca[0] + l * 4.4, mosca[1] - 3.4, 4.4, 2.4, l * -32, "#d8f2ff", "#4a7a9a", 0.9)));
  const bicho = [quieta(elipse(mosca[0], mosca[1], 4, 3.6, 0, "#4a3a6a", "#1a1030", 1.1)), ...[-1.5, 1.5].map((dx) => quieta(circulo([mosca[0] + dx, mosca[1] - 0.8], 1.1, "#ff5a6e", "#ff5a6e", 0.1)))];
  const lengua = [quieta(trazo([en(0, -50), en(0, -75)], "#8a1f3e", 7)), quieta(circulo(en(0, -76), 4.6, "#ff7a98", "#8a1f3e", 1.4)), quieta(trazo([en(0, -50), en(0, -75)], "#ff7a98", 4.2))];
  const css = `.mosca, .alas { animation: vuela 8s ease-in-out infinite; }
    .alas { transform-origin: ${mosca[0]}px ${mosca[1]}px; animation: vuela 8s ease-in-out infinite, aletea 0.16s linear infinite alternate; }
    .pupilas { animation: mira 8s ease-in-out infinite; }
    .parpados { opacity: 0; animation: guino 8s steps(1) infinite; }
    .lengua { transform: scaleY(0); transform-origin: ${cx}px ${cy - 50}px; animation: lengua 8s linear infinite; }
    .manos { transform-origin: ${cx}px ${cy + 49}px; animation: aprieta 2.6s ease-in-out infinite alternate; }
    @keyframes vuela {
      0% { translate: -46px 22px; opacity: 0; } 5% { translate: -44px 12px; opacity: 1; } 18% { translate: -30px 3px; } 28% { translate: -8px 9px; } 40% { translate: 28px 2px; }
      50% { translate: 46px 12px; } 60% { translate: 26px 4px; } 70% { translate: 2px 0; } 82% { translate: 0 0; opacity: 1; } 83%, 100% { translate: 0 0; opacity: 0; }
    }
    @keyframes aletea { from { transform: scaleY(1); } to { transform: scaleY(0.35); } }
    @keyframes mira { 0%, 5% { transform: translate(-3.2px, -0.6px); } 18% { transform: translate(-2.6px, -2.2px); } 28% { transform: translate(-1px, -2.4px); } 40% { transform: translate(2.6px, -2.2px); } 50% { transform: translate(3.2px, -0.8px); } 60% { transform: translate(2.4px, -2.2px); } 70%, 84% { transform: translate(0, -2.8px); } 90%, 100% { transform: translate(0, 0); } }
    @keyframes guino { 0%, 33% { opacity: 0; } 34%, 36% { opacity: 1; } 37%, 86% { opacity: 0; } 87%, 94% { opacity: 1; } 95% { opacity: 0; } }
    @keyframes lengua { 0%, 79% { transform: scaleY(0); } 81.6%, 83% { transform: scaleY(1); } 86%, 100% { transform: scaleY(0); } }
    @keyframes aprieta { from { transform: none; } to { transform: scale(1.05, 0.95); } }
    @media (prefers-reduced-motion: reduce) { .mosca, .alas, .pupilas, .parpados, .lengua, .manos { animation: none; } }`;
  return {
    id: "ranita", ancho, alto, cx, cy, css,
    grupos: [
      { clase: "ancas", estilo: "", formas: ancas }, { clase: "cuerpo", estilo: "", formas: cuerpo }, { clase: "pupilas", estilo: "", formas: pupilas }, { clase: "parpados", estilo: "", formas: parpados, escondido: true },
      { clase: "manos", estilo: "", formas: manos }, { clase: "lengua", estilo: "", formas: lengua, escondido: true }, { clase: "alas", estilo: "", formas: alas }, { clase: "mosca", estilo: "", formas: bicho }
    ]
  };
}

// Carpas koi: el aro ES el estanque, y dos carpas nadan alrededor, una detrás de otra, por debajo de los nenúfares
function koi() {
  const [ancho, alto, cx, cy] = [144, 144, 72, 72];
  const c = [cx, cy];
  const R = 54.6;
  const agua = [arco(c, R, 0, 360, "#0c3f5e", 17), { ...arco(c, R, 0, 360, "#2a93bd", 14), bordado: { giro: 45, costura: null, hilo: "#ffffff" } }];
  const ondas = [[20, 50, 24], [70, 59.4, 18], [104, 50.4, 20], [152, 58.6, 22], [196, 50, 18], [236, 59.2, 24], [288, 50.2, 22], [332, 59, 16]].map(([g, r, l]) => quieta(arco(c, r, g, g + l, "#8fe0f0", 1.5)));
  // Una carpa: la cabeza en el ángulo g0 y el cuerpo hacia atrás, ondulando; u va de 0 (boca) a 1 (cola) y t, de lado a lado
  const LARGO = 84;
  const ANCHO = [[0, 1.4], [0.012, 3.1], [0.05, 5], [0.14, 6.9], [0.28, 7.6], [0.45, 6.9], [0.65, 4.9], [0.84, 2.9], [1, 2]];
  const anchoEn = (u) => {
    const i = Math.max(0, ANCHO.findIndex(([, ], k) => k + 1 < ANCHO.length && ANCHO[k + 1][0] >= u));
    const [[a, x], [b, y]] = [ANCHO[i], ANCHO[i + 1]];
    return x + ((y - x) * (u - a)) / (b - a);
  };
  const carpa = (g0, [cuerpo, borde, mancha, bordeMancha, aleta], manchas, clase) => {
    const en = (u, t) => polar(c, R + t + 1.8 * Math.sin(u * 6.6), g0 - u * LARGO);
    // Una mancha: de u a u y de lado a lado (a y b, de -1 a 1), con los bordes redondeados
    const trozo = (desde, hasta, a = -1, b = 1) => {
      const us = Array.from({ length: 9 }, (_, k) => desde + ((hasta - desde) * k) / 8);
      const medio = (a + b) / 2;
      const redonda = (k) => Math.sqrt(1 - Math.abs(k / 4 - 1) ** 3 * 0.8);
      const lado = (hacia) => us.map((u, k) => en(u, anchoEn(u) * 0.92 * (medio + (hacia - medio) * redonda(k))));
      return [...lado(b), ...lado(a).reverse()];
    };
    const perfil = [0, 0.012, 0.028, ...Array.from({ length: 24 }, (_, k) => 0.05 + (k * 0.95) / 23)];
    const cola = suave([[0.94, -1.6], [1.06, -4.4], [1.2, -8.4], [1.36, -9.4], [1.25, -4], [1.2, 0], [1.3, 4.4], [1.42, 8.8], [1.22, 8.6], [1.07, 4.6], [0.94, 1.6]].map(([u, t]) => en(u, t)), 2);
    const aletas = (u, e) => [-1, 1].map((l) => quieta(poligono(suave([[u, 5.4], [u + 0.05, 9.4], [u + 0.14, 12.2 * e], [u + 0.18, 10.4 * e], [u + 0.14, 5]].map(([a, t]) => en(a, t * l)), 2), aleta, borde, 1.2)));
    return [
      { clase: `nada ${clase}cola`, estilo: "", formas: [quieta(poligono(cola, aleta, borde, 1.3)), ...[[[1.02, -1.4], [1.14, -4.2], [1.26, -6.8]], [[1.02, 1.4], [1.16, 4.6], [1.3, 7]]].map((p) => quieta(trazo(p.map(([u, t]) => en(u, t)), mancha, 1.4)))], base: en(0.96, 0) },
      {
        clase: "nada", estilo: "", formas: [
          ...aletas(0.22, 1), ...aletas(0.62, 0.62),
          quieta(poligono([...perfil.map((u) => en(u, anchoEn(u))), ...perfil.map((u) => en(u, -anchoEn(u))).reverse()], cuerpo, borde, 1.5)),
          ...manchas.map((m) => quieta(poligono(suave(trozo(...m), 1), mancha, bordeMancha, 0.9))),
          quieta(trazo([0.36, 0.44, 0.52, 0.6].map((u) => en(u, 0)), bordeMancha, 1.7)),
          ...[-1, 1].map((l) => quieta(circulo(en(0.085, l * 4), 1.5, "#14101c", "#ffffff", 0.7)))
        ]
      }
    ];
  };
  const blanca = carpa(330, ["#fffaf2", "#7a3018", "#ff5a2e", "#b0301a", "#ffe2cc"], [[0.06, 0.2, -0.7, 0.7], [0.3, 0.52, -1, 0.7], [0.64, 0.82]], "a");
  const dorada = carpa(150, ["#ffb52e", "#7a3a06", "#2e2840", "#171226", "#ffd98a"], [[0.17, 0.32, -0.2, 1], [0.4, 0.56, -1, 0.3], [0.68, 0.84]], "b");
  // Los nenúfares, quietos, por encima; el grande, con su flor
  const hoja = (g, r, t, giro) => {
    const p = polar(c, r, g);
    const borde = Array.from({ length: 29 }, (_, k) => polar(p, t, giro + 22 + k * 11.3));
    return [poligono([p, ...borde], "#4cae4e", "#1a5a24", 1.5), ...[70, 130, 190, 250, 305].map((a) => quieta(trazo([polar(p, t * 0.22, giro + a), polar(p, t * 0.66, giro + a)], "#1a5a24", 1)))];
  };
  const pF = polar(c, 58, 218);
  const loto = [
    ...[[-62, 8], [62, 8], [-34, 9.6], [34, 9.6], [0, 10.4]].map(([g, l]) => poligono(suave(girar([[0, 1], [-3.4, -l * 0.45], [0, -l], [3.4, -l * 0.45]], g).map(([x, y]) => [pF[0] + x, pF[1] + 3.4 + y]), 2), g ? (Math.abs(g) > 50 ? "#ff8fc0" : "#ffaad0") : "#ffd0e6", "#a83a72", 1.2)),
    quieta(elipse(pF[0], pF[1] + 2.6, 3.2, 1.8, 0, "#ffd84a", "#a86a08", 0.9))
  ];
  const planta = (g, r, t, giro, retraso, mas = []) => ({ clase: "planta", estilo: `${enPunto(polar(c, r, g))}; animation-delay: ${retraso}s`, formas: [...hoja(g, r, t, giro), ...mas] });
  const gotas = [[128, 54, 0], [300, 56, -2.2], [60, 52, -3.6]].map(([g, r, retraso]) => {
    const p = polar(c, r, g);
    return { clase: "onda", estilo: `${enPunto(p)}; animation-delay: ${retraso}s`, escondido: true, formas: [quieta(trazo(Array.from({ length: 25 }, (_, k) => polar(p, 5.4, k * 15)), "#d8f6ff", 1.2))] };
  });
  const colea = ({ base: [bx, by] }, nombre) => {
    const [x, y] = [redondo(bx - cx), redondo(by - cy)];
    const cae = (g) => `transform: translate(${x}px, ${y}px) rotate(${g}deg) translate(${-x}px, ${-y}px)`;
    return `@keyframes ${nombre} { from { ${cae(-9)}; } to { ${cae(9)}; } }`;
  };
  const css = `.nada { transform-origin: ${cx}px ${cy}px; animation: nada 22s linear infinite; }
    .acola { animation: nada 22s linear infinite, colea 0.9s ease-in-out infinite alternate; }
    .bcola { animation: nada 22s linear infinite, coleb 1s ease-in-out infinite alternate; }
    .planta { animation: mece 4.4s ease-in-out infinite alternate; }
    .onda { opacity: 0; animation: onda 5s ease-out infinite; }
    @keyframes nada { to { rotate: 360deg; } }
    ${colea(blanca[0], "colea")}
    ${colea(dorada[0], "coleb")}
    @keyframes mece { from { transform: rotate(-7deg); } to { transform: rotate(7deg); } }
    @keyframes onda { 0% { opacity: 0; transform: scale(0.2); } 8% { opacity: 0.9; } 36%, 100% { opacity: 0; transform: scale(1.35); } }
    @media (prefers-reduced-motion: reduce) { .nada, .acola, .bcola, .planta, .onda { animation: none; } }`;
  return {
    id: "koi", ancho, alto, cx, cy, css,
    grupos: [{ clase: "agua", estilo: "", formas: [...agua, ...ondas] }, ...gotas, ...blanca, ...dorada, planta(204, 58, 7.2, 150, -1.4), planta(220, 58, 10.6, 20, 0, loto), planta(44, 58.6, 9, 250, -2.6), planta(95, 59, 5.8, 110, -0.7)]
  };
}

// Ditto: el aro ES Ditto, blando, con su cara de siempre (de su ilustración oficial). Cada pocos segundos se transforma en
// Pikachu... con la misma cara
function ditto() {
  const [ancho, alto, cx, cy] = [156, 154, 78, 80];
  const c = [cx, cy];
  const en = (x, y) => [cx + x, cy + y];
  const [LILA, BORDE, OSCURO] = ["#c9b0e4", "#553a7c", "#a88cce"];
  const R = contorno([[2, 62], [14, 59], [28, 64], [44, 71], [58, 66], [74, 61], [92, 62], [108, 62], [124, 67], [138, 72], [152, 67], [166, 60], [180, 61], [194, 67], [206, 70], [218, 64], [232, 62], [246, 68], [256, 70], [268, 67.4], [280, 68], [291, 71], [302, 67], [316, 61], [332, 63], [344, 69], [354, 68]]);
  const moco = anillo(c, R, 46, LILA, BORDE);
  const faldon = (() => {
    const arriba = [];
    for (let g = 14; g <= 166; g += 4) arriba.push(polar(c, 55.6 + 2.2 * Math.sin(rad(g * 5.2)) + 1.2 * Math.sin(rad(g * 3 + 40)), g));
    const abajo = [];
    for (let g = 166; g >= 14; g -= 4) abajo.push(polar(c, R(g) - 0.9, g));
    return [{ ...poligono([...arriba, ...abajo], OSCURO, OSCURO, 0.1), bordado: { giro: 45, costura: null, hilo: "#ffffff" } }];
  })();
  const costura = { ...trazo(Array.from({ length: 121 }, (_, k) => polar(c, R(k * 3) - 2.8, k * 3)), "#ffffff", COSTURA.grueso), discontinuo: true };
  const brillos = [[252, 66.4], [290, 67.4], [205, 66]].map(([g, r]) => quieta(elipse(...polar(c, r - 2.4, g), 2.6, 1.5, g + 90, "#f3e8ff", "#f3e8ff", 0.1)));
  const cara = (tinta) => [
    ...[[-9.4, -61.4], [10.2, -60.4]].map((p) => quieta(elipse(...en(...p), 1.9, 2.3, 0, tinta, tinta, 0.2))),
    quieta(trazo(alisar([en(-13.6, -56.4), en(-9, -52.8), en(0, -51), en(9, -51), en(14.4, -53.2)], 2), tinta, 4.2)), quieta(trazo(alisar([en(-12.6, -55.8), en(-8.6, -52.8), en(0, -51), en(9, -51), en(13.4, -52.8)], 2), "#d88a8a", 1.5))
  ];
  // El Pikachu de mentira
  const [AMARILLO, MARRON] = ["#ffd93a", "#7a4a0c"];
  const oreja = (l) => {
    const m = (lista) => lista.map(([x, y]) => en(l * x, y));
    return [poligono(suave(m([[16, -58], [27, -69], [42, -76], [55, -78.6], [55, -73], [47, -62], [32, -50]]), 1), AMARILLO, MARRON, 1.7), quieta(poligono(suave(m([[41, -75.4], [55, -78.6], [55, -73], [48.6, -64.6], [45.4, -70]]), 1), "#2c2430", "#171018", 1.1))];
  };
  const cola = [
    poligono([en(49, 34), en(58, 26), en(56.4, 20), en(66, 12), en(63, 4), en(75, -8), en(76, 12), en(68.6, 16), en(71, 24), en(62, 30), en(63, 36), en(53, 43)], AMARILLO, MARRON, 1.7),
    quieta(poligono([en(49, 34), en(55.4, 28.4), en(59.6, 38), en(53, 43)], "#a8682a", MARRON, 1.2))
  ];
  const pikachu = [
    ...cola, ...oreja(-1), ...oreja(1), ...anillo(c, contorno([[0, 60], [45, 63], [90, 61], [135, 63], [180, 60], [225, 62], [270, 67], [315, 62]]), 46, AMARILLO, MARRON, { hilo: "#c88a18", costura: "#c88a18", en: 57.4 }),
    ...[-1, 1].map((l) => circulo(en(l * 35, -41.5), 6.2, "#f2503c", "#8a1c10", 1.3)), ...cara("#33202a")
  ];
  // El tirón de en medio: una nube de moco que tapa el cambio
  const nube = masa(Array.from({ length: 18 }, (_, k) => bolita(polar(c, 56 + (k % 3) * 1.6, k * 20), 9.4 + (k % 2) * 1.8)), "#e2d2f6", BORDE, 1.6);
  const css = `.ditto, .pikachu, .nube { transform-origin: ${cx}px ${cy}px; }
    .ditto { animation: sale 11s linear infinite, blando 2.4s ease-in-out infinite alternate; }
    .pikachu { opacity: 0; animation: entra 11s linear infinite, blando 2.4s ease-in-out infinite alternate; }
    .nube { opacity: 0; animation: cambia 11s linear infinite; }
    @keyframes blando { from { scale: 1.015 0.985; } to { scale: 0.985 1.02; } }
    @keyframes sale { 0%, 52% { opacity: 1; } 52.6%, 93% { opacity: 0; } 93.6%, 100% { opacity: 1; } }
    @keyframes entra { 0%, 52% { opacity: 0; } 52.6%, 93% { opacity: 1; } 93.6%, 100% { opacity: 0; } }
    @keyframes cambia { 0%, 49% { opacity: 0; transform: scale(0.94); } 50.4% { opacity: 1; } 52.4% { opacity: 1; transform: scale(1.04); } 55.4% { opacity: 0; transform: scale(0.97); } 55.5%, 90% { opacity: 0; transform: scale(0.94); } 91.4% { opacity: 1; } 93.4% { opacity: 1; transform: scale(1.04); } 96.4%, 100% { opacity: 0; transform: scale(0.97); } }
    @media (prefers-reduced-motion: reduce) { .ditto, .pikachu, .nube { animation: none; } }`;
  return {
    id: "ditto", ancho, alto, cx, cy, css,
    grupos: [
      { clase: "ditto", estilo: "", formas: [moco[0], ...faldon, ...moco.slice(1), costura, ...brillos, ...cara("#2c1c3a")] },
      { clase: "pikachu", estilo: "", formas: pikachu, escondido: true }, { clase: "nube", estilo: "", formas: nube, escondido: true }
    ]
  };
}

// Panal: el aro ES un panal de abejas, con la miel que chorrea desde arriba y tres abejas alrededor
function panal() {
  const [ancho, alto, cx, cy] = [154, 150, 77, 76];
  const c = [cx, cy];
  const en = (x, y) => [cx + x, cy + y];
  const S = 8.3;
  const [dx, dy] = [Math.sqrt(3) * S, 1.5 * S];
  // Un hexágono, sin pasar de un radio hacia la foto
  const fuera = ([x, y], r) => (Math.hypot(x - cx, y - cy) < r ? polar(c, r, (Math.atan2(y - cy, x - cx) * 180) / Math.PI) : [x, y]);
  const hexagono = (p, s, r) => Array.from({ length: 6 }, (_, k) => [polar(p, s, k * 60 - 90), polar(p, s, k * 60 - 30)]).flatMap(([a, b]) => Array.from({ length: 5 }, (_, i) => fuera([a[0] + ((b[0] - a[0]) * i) / 5, a[1] + ((b[1] - a[1]) * i) / 5], r)));
  const celdas = [];
  for (let j = -6; j <= 6; j++) {
    for (let i = -6; i <= 6; i++) {
      const p = [cx + (i + (j & 1 ? 0.5 : 0)) * dx + 2, cy + j * dy + 1];
      const d = Math.hypot(p[0] - cx, p[1] - cy);
      if (d < 45 || d > 62.4) continue;
      const suerte = azarDe(i * 7 + j * 13 + 200, 5);
      const [miel, borde] = suerte < 0.42 ? ["#ffcf3f", "#a8660a"] : suerte < 0.74 ? ["#a85f0c", "#6a3604"] : ["#ffe9a0", "#b8800f"];
      celdas.push({ d, formas: [poligono(hexagono(p, S, 47), "#f2a42a", "#7a4206", 1.6), ...(d > 48 ? [quieta(poligono(hexagono(p, S * 0.6, 50), miel, borde, 1))] : [])] });
    }
  }
  const aro = [quieta(arco(c, 48, 0, 360, "#7a4206", 5.4)), quieta(arco(c, 48, 0, 360, "#ffc83a", 2.8))];
  // La miel: un charco arriba y sus gotas, que se estiran. Primero todos los bordes y luego los rellenos, para que sea una pieza
  const [MIEL, MIEL_B] = ["#ffb01e", "#8a4a04"];
  const charco = [];
  for (let g = 206; g <= 338; g += 3) charco.push(polar(c, 56.4 + 1.2 * Math.sin(rad(g * 6)), g));
  const GOTAS = [[214, 25, 4.4], [232, 14, 3.8], [250, 21, 4.8], [270, 10, 3.6], [287, 17, 4.6], [306, 11, 3.8], [327, 24, 4.8]];
  const chorro = ([g, largo, r], mas) => {
    const [x, y] = polar(c, 54, g);
    const color = mas ? MIEL_B : MIEL;
    return [quieta(trazo([[x, y], [x, y + largo - r]], color, r * 1.7 + mas * 2)), quieta(circulo([x, y + largo - r], r + mas, color, color, 0.1))];
  };
  const gotas = (mas) => GOTAS.map((gota, k) => ({ clase: "gota", estilo: `${enPunto(polar(c, 54, gota[0]))}; animation-delay: ${redondo(-k * 0.83)}s`, formas: chorro(gota, mas) }));
  const brillos = [0, 2, 4, 6].map((k) => GOTAS[k]).map(([g, largo, r]) => {
    const [x, y] = polar(c, 54, g);
    return quieta(trazo([[x - r * 0.35, y + largo - r * 2.2], [x - r * 0.35, y + largo - r * 1.1]], "#fff0b0", 1.8));
  });
  // Una abeja mirando a la derecha (lado -1, a la izquierda)
  const abeja = ([x, y], e, lado, giro, retraso, vuelo) => {
    const p = (lista) => girar(lista.map(([a, b]) => [a * e * lado, b * e]), giro * lado).map(([a, b]) => [x + a, y + b]);
    const uno = (a, b) => p([[a, b]])[0];
    const ala = (a, b, rx, ry, g) => quieta(elipse(...uno(a, b), rx * e, ry * e, (g + giro) * lado, "#dff4ff", "#4a7a9a", 1));
    const oval = Array.from({ length: 24 }, (_, k) => [8.4 * Math.cos(rad(k * 15)), 6 * Math.sin(rad(k * 15))]);
    const raya = (a) => quieta(trazo(p([-1, -0.6, 0, 0.6, 1].map((t) => [a + (1 - t * t) * -0.9, t * 5.6 * Math.sqrt(1 - (a / 8.4) ** 2)])), "#3a2410", 2.5 * e));
    return [
      { clase: `alas ${vuelo}`, estilo: `${enPunto(uno(-0.5, -4.6))}; --r: ${retraso}s`, formas: [ala(-4, -9, 3, 5.4, -28), ala(1.6, -9.6, 3.2, 6, 14)] },
      {
        clase: vuelo, estilo: `--r: ${retraso}s`, formas: [
          quieta(poligono(p([[-7.4, -1.6], [-11.6, 0.4], [-7.4, 1.8]]), "#3a2410", "#3a2410", 0.6)), ...[[4.6, -5], [7, -4.4]].map(([a, b], k) => quieta(trazo(p([[a, b], [a + 1.6 + k, b - 3.6]]), "#3a2410", 1.3 * e))),
          poligono(p(oval), "#ffd23a", "#5a3a08", 1.4), raya(-3.6), raya(0.4), quieta(circulo(uno(5, -0.8), 1.15 * e, "#2a1608", "#2a1608", 0.1)), quieta(circulo(uno(4, 1.9), 1.2 * e, "#ff9a7a", "#ff9a7a", 0.1))
        ]
      }
    ];
  };
  const css = `.gota { animation: chorrea 5.2s ease-in-out infinite; }
    .v1 { animation: v1 5.4s ease-in-out var(--r) infinite alternate; }
    .v2 { animation: v2 4.6s ease-in-out var(--r) infinite alternate; }
    .v3 { animation: v3 6s ease-in-out var(--r) infinite alternate; }
    .alas.v1 { animation: v1 5.4s ease-in-out var(--r) infinite alternate, aletea 0.14s linear infinite alternate; }
    .alas.v2 { animation: v2 4.6s ease-in-out var(--r) infinite alternate, aletea 0.15s linear infinite alternate; }
    .alas.v3 { animation: v3 6s ease-in-out var(--r) infinite alternate, aletea 0.13s linear infinite alternate; }
    @keyframes chorrea { 0%, 100% { transform: scaleY(0.82); } 55% { transform: scaleY(1.12); } }
    @keyframes v1 { 0% { translate: -2px 4px; } 35% { translate: 2px -2px; } 70% { translate: -1px -7px; } 100% { translate: 4px -3px; } }
    @keyframes v2 { 0% { translate: 2px -5px; } 40% { translate: -3px 1px; } 75% { translate: 1px 6px; } 100% { translate: -3px 2px; } }
    @keyframes v3 { 0% { translate: -8px 1px; } 45% { translate: 0 -3px; } 100% { translate: 8px 2px; } }
    @keyframes aletea { from { transform: scaleX(1); } to { transform: scaleX(0.5); } }
    @media (prefers-reduced-motion: reduce) { .gota, .v1, .v2, .v3, .alas.v1, .alas.v2, .alas.v3 { animation: none; } }`;
  return {
    id: "panal", ancho, alto, cx, cy, css,
    grupos: [
      { clase: "celdas", estilo: "", formas: [...celdas.sort((a, b) => b.d - a.d).flatMap((celda) => celda.formas), ...aro] },
      { clase: "charco", estilo: "", formas: [quieta(trazo(charco, MIEL_B, 19))] }, ...gotas(1.5),
      { clase: "charco", estilo: "", formas: [{ ...trazo(charco, MIEL, 16), bordado: { giro: 45, costura: "#ffffff", hilo: "#ffffff" } }] }, ...gotas(0), { clase: "charco", estilo: "", formas: brillos },
      ...abeja(en(-62, 24), 0.95, 1, -14, 0, "v1"), ...abeja(en(62, -14), 1.05, -1, -8, -2, "v2"), ...abeja(en(22, 60), 0.85, 1, 4, -1, "v3")
    ]
  };
}

// Auriculares: la foto lleva los cascos puestos. La diadema por arriba, las almohadillas a los lados con su luz, el micro y,
// por abajo, las barras del sonido, que suben y bajan
function auriculares() {
  const [ancho, alto, cx, cy] = [156, 148, 78, 74];
  const c = [cx, cy];
  const en = (x, y) => [cx + x, cy + y];
  const [VIOLETA, TINTA, ROSA] = ["#7c4fe0", "#22104e", "#ff6fae"];
  const aro = [quieta(arco(c, 50.6, 0, 360, "#140d2a", 9)), arco(c, 50.6, 0, 360, "#3a2a78", 6.2)];
  const barras = Array.from({ length: 13 }, (_, k) => {
    const g = 42 + k * 8;
    const largo = [6, 9, 7, 11, 13, 9, 12, 14, 10, 13, 8, 10, 6][k];
    const color = k < 6 ? mezcla("#37d8f0", "#8a5af5", k / 6) : mezcla("#8a5af5", "#ff6fae", (k - 6) / 6);
    return {
      clase: "barra", estilo: `--g: ${g}deg; ${enPunto(polar(c, 55.4, g))}; animation-duration: ${redondo(0.7 + azarDe(k, 11) * 0.7)}s; animation-delay: ${redondo(-azarDe(k, 4) * 2)}s`,
      formas: [quieta(capsula(polar(c, 56.4, g), polar(c, 53.6 + largo, g), 3.1, color, mezcla(color, "#0a0420", 0.62), 1.3))]
    };
  });
  const diadema = [
    quieta(arco(c, 62, 196, 344, TINTA, 12.4)), { ...arco(c, 62, 196, 344, VIOLETA, 9.2), bordado: { giro: 45, costura: "#ffffff", hilo: "#ffffff" } },
    quieta(arco(c, 54.6, 244, 296, "#7a1a4c", 8)), arco(c, 54.6, 244, 296, ROSA, 5.2)
  ];
  const casco = (l) => {
    const m = (lista) => lista.map(([x, y]) => en(l * x, y));
    return [
      poligono(suave(m([[56, -26], [63, -26], [63, -12], [56, -12]]), 1), "#c9cfe8", "#3a3f68", 1.5),
      poligono(suave(m([[57, -19], [65, -19], [72, -13], [73, 0], [72, 13], [65, 19], [57, 19]]), 2), VIOLETA, TINTA, 1.8),
      poligono(suave(m([[46, -17], [56, -20], [59, -17], [59, 17], [56, 20], [46, 17], [44.6, 0]]), 2), ROSA, "#7a1a4c", 1.7)
    ];
  };
  const luces = [-1, 1].map((l) => ({ clase: "led", estilo: l < 0 ? "" : "animation-delay: -0.8s", formas: [quieta(capsula(en(l * 65.8, -6.4), en(l * 65.8, 6.4), 2.5, "#4be8ff", "#0c5a78", 1.2))] }));
  const brazo = alisar([en(-60, 15), en(-57.4, 27), en(-48, 37), en(-37, 39.6)], 3);
  const micro = [quieta(trazo(brazo, TINTA, 6)), quieta(trazo(brazo, "#c9cfe8", 3)), poligono(suave(girar([[-7, -4], [5, -4.6], [8, 0], [5, 4.6], [-7, 4]], 4).map(([x, y]) => en(-32 + x, 40 + y)), 2), "#4a4270", "#140d2a", 1.6)];
  // Las ondas que salen de cada lado
  const ondas = [0, 1].flatMap((k) => [-1, 1].map((l) => ({
    clase: `onda${l < 0 ? " izq" : ""}`, estilo: `animation-delay: ${redondo(-k * 0.7)}s`, escondido: true,
    formas: [quieta(trazo([-32, -16, 0, 16, 32].map((a) => en(l * (59 + 17 * Math.cos(rad(a))), 17 * Math.sin(rad(a)))), "#4be8ff", 2.2))]
  })));
  const css = `.barra { animation: suena 1s ease-in-out infinite alternate; }
    .led { animation: late 1.6s ease-in-out infinite; }
    .on { animation: late 1.2s steps(1) infinite; }
    .onda { opacity: 0; animation: onda 1.4s ease-out infinite; }
    .izq { animation-name: izq; }
    @keyframes suena { from { transform: rotate(var(--g)) scaleX(0.45) rotate(calc(var(--g) * -1)); } to { transform: rotate(var(--g)) scaleX(1.12) rotate(calc(var(--g) * -1)); } }
    @keyframes late { 0%, 100% { opacity: 1; } 50% { opacity: 0.3; } }
    @keyframes onda { 0% { opacity: 0; transform: translateX(-5px); } 25% { opacity: 0.9; } 100% { opacity: 0; transform: translateX(1px); } }
    @keyframes izq { 0% { opacity: 0; transform: translateX(5px); } 25% { opacity: 0.9; } 100% { opacity: 0; transform: translateX(-1px); } }
    @media (prefers-reduced-motion: reduce) { .barra, .led, .on, .onda, .izq { animation: none; } }`;
  return {
    id: "auriculares", ancho, alto, cx, cy, css,
    grupos: [
      ...ondas, ...barras, { clase: "aro", estilo: "", formas: [...aro, ...diadema] }, { clase: "cascos", estilo: "", formas: [...casco(-1), ...casco(1), ...micro] }, ...luces,
      { clase: "on", estilo: "", formas: [quieta(circulo(en(-34.6, 39.8), 1.5, "#ff4a5e", "#ff4a5e", 0.1))] }
    ]
  };
}

// ---------- Heliolisk (2026-12-21, pedido) ----------
//
// Sin Heliolisk (pedido: «que tenga que ver con él, pero que no salga él»): la foto es su cabeza y el aro, su capucha
// negra con su collar de pinchitos naranjas alrededor. De vez en cuando despliega la gorguera, como en sus cartas (las
// que pasó el usuario): un disco negro alrededor de la cabeza con dieciséis pinchos naranjas. Son los MISMOS pinchos
// del collar (pedido: nada de fundidos, que parecían otros): la corona gira mientras cada pincho crece y el disco sale
// de debajo de la capucha; abierta, se carga de sol (se enciende de amarillo claro, a ratos) y saltan chispas entre los
// pinchos, y se pliega girando de vuelta. Quieta, abierta.
function heliolisk() {
  const [ancho, alto, cx, cy] = [172, 172, 86, 86];
  const c = [cx, cy];
  const [NEGRO, NEGRO_B, CAPUCHA, NARANJA, TOSTADO] = ["#3a3940", "#17151b", "#5a5962", "#f2892c", "#8a3a06"];
  const [CLARO, CLARO_B, ENCENDIDO, ENCENDIDO_B] = ["#fff1b8", "#d89a2a", "#ffcf3a", "#b8620a"];
  const VUELTA = 7;
  // La gorguera: los pinchos, por detrás del disco (asoman por su borde), y el disco; apagada (negra) y, encima, la
  // misma encendida. Abierta, cada pincho va de 63 a 82 del centro. Plegada (el collar), encoge a 0,42 hacia un punto
  // de su eje a 50,1: queda de 55,5 (debajo de la capucha) a 63,5. Cada uno lleva en --x, --y ese punto (desde el
  // centro de la foto) y en --mx, --my, lo contrario: así se encoge hacia él y a la vez gira con todos alrededor de la
  // foto. El giro, 45°: dos pinchos justos, plegada queda igual
  const N = 16;
  const [ENCOGE, EJE, GIRO] = [0.42, 50.1, 45];
  const pinchos = Array.from({ length: N }, (_, k) => {
    const g = (k * 360) / N - 90;
    const pincho = (relleno, borde) => [poligono([polar(c, 63, g - 10), polar(c, 82, g), polar(c, 63, g + 10)], relleno, borde, 1.1)];
    const [x, y] = polar([0, 0], EJE, g).map(redondo);
    const estilo = `--x: ${x}px; --y: ${y}px; --mx: ${-x}px; --my: ${-y}px`;
    return { apagado: { clase: "pincho", estilo, formas: pincho(NARANJA, TOSTADO) }, encendido: { clase: "pincho luz", estilo, escondido: true, formas: pincho(ENCENDIDO, ENCENDIDO_B) } };
  });
  // El disco, liso (sin la costura de la capucha, que con las dos parecía un neumático; y con las puntadas cruzadas con
  // las de ella: iguales, las dos bandas parecían una sola, torcida). Plegado, a 0,87, cabe entero debajo de la
  // capucha (de 48,9 a 58,6): no tapa la foto
  const disco = (relleno, borde) => [quieta(arco(c, 61.75, 0, 360, borde, 11.1)), { ...arco(c, 61.75, 0, 360, relleno, 9.5), bordado: { giro: -45, costura: null, hilo: "#ffffff" } }];
  // La capucha, siempre
  const aro = [quieta(arco(c, 53.2, 0, 360, NEGRO_B, 9.6)), arco(c, 53.2, 0, 360, CAPUCHA, 7)];
  // Las chispas: rayitos que salen hacia fuera por los huecos entre los pinchos
  const rayito = (g, e) => {
    const [x, y] = polar(c, 75, g);
    const puntos = girar([[0, -4], [1.6, -1], [-1.2, 0.6], [0.8, 4]].map(([a, b]) => [a * e, b * e]), g + 90).map(([a, b]) => [x + a, y + b]);
    return [quieta(trazo(puntos, TOSTADO, 3.2)), quieta(trazo(puntos, "#fff27a", 1.5))];
  };
  const hueco = (k) => ((k + 0.5) * 360) / N - 90;
  const chispas = [[1, 1.4, 0], [6, 1.3, 0.15], [11, 1.4, 0.3], [4, 1.2, 0.45], [13, 1.3, 0.1], [8, 1.2, 0.25]].map(([k, e, t]) => (
    { clase: "chispa", estilo: `animation-delay: ${redondo(t)}s`, escondido: true, formas: rayito(hueco(k), e) }
  ));
  // (se abre de 34% a 48% de la vuelta y se pliega de 80% a 92%; abierta, se carga y echa chispas)
  const pinchoEn = (giro, e) => `transform: rotate(${giro}deg) translate(var(--x), var(--y)) scale(${e}) translate(var(--mx), var(--my));`;
  const css = `.pincho, .disco { transform-origin: ${cx}px ${cy}px; }
    .pincho { animation: crece ${VUELTA}s ease-in-out infinite backwards; }
    .disco { animation: sale ${VUELTA}s ease-in-out infinite backwards; }
    .luz { opacity: 0; }
    .pincho.luz { animation: crece ${VUELTA}s ease-in-out infinite backwards, carga ${VUELTA}s linear infinite backwards; }
    .disco.luz { animation: sale ${VUELTA}s ease-in-out infinite backwards, carga ${VUELTA}s linear infinite backwards; }
    .chispa { opacity: 0; animation: chispa ${VUELTA}s linear infinite backwards; }
    @keyframes crece { 0%, 34%, 92%, 100% { ${pinchoEn(-GIRO, ENCOGE)} } 44% { ${pinchoEn(3, 1.04)} } 48%, 80% { ${pinchoEn(0, 1)} } }
    @keyframes sale { 0%, 34%, 92%, 100% { transform: scale(0.87); } 44% { transform: scale(1.03); } 48%, 80% { transform: scale(1); } }
    @keyframes carga { 0%, 48%, 80%, 100% { opacity: 0; } 52% { opacity: 0.9; } 56% { opacity: 0.45; } 60% { opacity: 0.95; } 65% { opacity: 0.5; } 70% { opacity: 0.9; } 76% { opacity: 0.35; } }
    @keyframes chispa { 0%, 52%, 69%, 100% { opacity: 0; } 54%, 57% { opacity: 1; } 59% { opacity: 0.2; } 61%, 66% { opacity: 1; } }
    @media (prefers-reduced-motion: reduce) { .pincho, .disco, .chispa { animation: none; } }`;
  return {
    id: "heliolisk", ancho, alto, cx, cy, css,
    grupos: [
      ...pinchos.map((pincho) => pincho.apagado), ...pinchos.map((pincho) => pincho.encendido),
      { clase: "disco", estilo: "", formas: disco(NEGRO, NEGRO_B) }, { clase: "disco luz", estilo: "", escondido: true, formas: disco(CLARO, CLARO_B) },
      { clase: "aro", estilo: "", formas: aro }, ...chispas
    ]
  };
}

// Cactus (quieto): el aro ES el cactus, con sus costillas, sus pinchos, dos brazos y las flores en lo alto
function cactus() {
  const [ancho, alto, cx, cy] = [156, 140, 78, 74];
  const c = [cx, cy];
  const en = (x, y) => [cx + x, cy + y];
  const [VERDE, BORDE, COSTILLA] = ["#4fae5a", "#174a24", "#2f8440"];
  const brazos = [alisar([en(-52, 14), en(-64, 14), en(-69, 8), en(-69, -22)], 2), alisar([en(48, 30), en(62, 30), en(68, 24), en(68, 0)], 2)];
  const aro = (color, grueso) => arco(c, 54.6, 0, 360, color, grueso);
  const hilo = { giro: 45, costura: null, hilo: "#ffffff" };
  const cuerpo = [
    ...brazos.map((p) => quieta(trazo(p, BORDE, 14))), quieta(aro(BORDE, 18.4)),
    ...brazos.map((p) => ({ ...trazo(p, VERDE, 10.6), bordado: hilo })), { ...aro(VERDE, 15), bordado: hilo },
    ...[51.8, 58].map((r) => quieta(arco(c, r, 0, 360, COSTILLA, 1.5))), ...brazos.map((p) => quieta(trazo(p.slice(4), COSTILLA, 1.5)))
  ];
  const pincho = ([x, y], g, t = 2.5) => [-34, 34].map((a) => quieta(trazo([[x, y], polar([x, y], t, g + a)], "#fff6d8", 1.2)));
  const pinchos = [
    ...Array.from({ length: 15 }, (_, k) => k * 24 + 6).flatMap((g) => pincho(polar(c, 54.6, g), g)),
    ...Array.from({ length: 15 }, (_, k) => k * 24 + 18).filter((g) => g < 238 || g > 306).flatMap((g) => pincho(polar(c, 60.4, g), g, 3)),
    ...[-18, -6, 5].flatMap((y) => [...pincho(en(-66, y), 0, 2.2), ...pincho(en(-72, y - 5), 180, 2.2)]), ...[4, 16].flatMap((y) => [...pincho(en(65, y), 180, 2.2), ...pincho(en(71, y - 4), 0, 2.2)])
  ];
  const [FUCSIA, ROSA, NARANJA] = [["#ff5a9c", "#8a1248"], ["#ffa3c8", "#a83a68"], ["#ff9a3c", "#9a4408"]];
  const capullo = ([x, y], giro, [color, borde]) => poligono(suave(girar([[-3.4, 2], [-3.6, -4], [0, -8.6], [3.6, -4], [3.4, 2]], giro).map(([a, b]) => [x + a, y + b]), 2), color, borde, 1.3);
  const flores = [
    capullo(polar(c, 63, 247), -22, FUCSIA), ...flor(polar(c, 62, 291), 7.4, 10, NARANJA), ...flor(polar(c, 61.6, 270), 10.6, -90, FUCSIA),
    ...flor(en(-69, -27), 6.4, -90, ROSA), capullo(en(68, -5), 8, NARANJA)
  ];
  return { id: "cactus", color: VERDE, oscuro: null, ancho, alto, cx, cy, formas: [...cuerpo, ...pinchos, ...flores, ...alante([quieta(arco(c, 47.6, 0, 360, BORDE, 2.6)), { ...arco(c, 50.6, 0, 360, VERDE, 4.6), bordado: hilo }])] };
}

// ---------- Los de tipo ----------
//
// Uno por tipo, sin movimiento: el aro del color del tipo y, alrededor, algo suyo (burbujas,
// llamas, una telaraña, alas de mariposa...). Los de un solo color (sin dibujo) son otros: los dan
// los logros de tipo (css/juegos.css, .marco-de-tipo). Ángulos: 0 a la derecha, 90 abajo, 270 arriba.

const rad = (g) => (g * Math.PI) / 180;
const polar = ([cx, cy], r, g) => [cx + Math.cos(rad(g)) * r, cy + Math.sin(rad(g)) * r];
const arco = (centro, r, desde, hasta, color, grueso) => {
  const puntos = [];
  for (let g = desde; g <= hasta + 0.01; g += 4) puntos.push(polar(centro, r, g));
  return trazo(puntos, color, grueso);
};
const poligono = (puntos, relleno, borde, grueso = 1.2) => ({ poligono: puntos, relleno, borde, grueso });
// Lo que va por DELANTE de la foto (la cinta de Lucha, las nubes de Volador...): va en otro SVG, en un
// ::before encima de la imagen
const alante = (formas) => formas.map((forma) => ({ ...forma, delante: true }));
const circulo = ([x, y], r, relleno, borde, grueso = 1) => elipse(x, y, r, r, 0, relleno, borde, grueso);
// Una forma dibujada «hacia arriba» (y negativa = hacia fuera del aro) y puesta en el aro, en el ángulo g
const enAro = (centro, r, g, puntos) => puntos.map(([x, y]) => {
  const a = rad(g + 90);
  const [px, py] = [x, y - r];
  return [centro[0] + px * Math.cos(a) - py * Math.sin(a), centro[1] + px * Math.sin(a) + py * Math.cos(a)];
});
// El aro: el color del tipo sobre un borde más oscuro
const banda = (centro, color, oscuro) => [arco(centro, 53, 0, 360, oscuro, 7), arco(centro, 53, 0, 360, color, 4.5)];
const estrella4 = (y, grande, chica) => Array.from({ length: 8 }, (_, k) => {
  const r = k % 2 ? chica : grande;
  return [Math.cos(rad(k * 45 - 90)) * r, y + Math.sin(rad(k * 45 - 90)) * r];
});

// ---------- Ayudas de los de tipo rehechos (2026-12-17) ----------

// Un contorno cerrado, suavizado (cada vuelta corta todas las esquinas)
const suave = (puntos, vueltas = 2) => {
  let lista = puntos;
  for (let v = 0; v < vueltas; v++) {
    lista = lista.flatMap(([ax, ay], i) => {
      const [bx, by] = lista[(i + 1) % lista.length];
      return [[ax * 0.75 + bx * 0.25, ay * 0.75 + by * 0.25], [ax * 0.25 + bx * 0.75, ay * 0.25 + by * 0.75]];
    });
  }
  return lista;
};
const quieta = (forma) => ({ ...forma, sinBordar: true });
// Varias piezas (bolas y trazos gordos) fundidas en una: primero todas en el color del borde, más grandes, y luego en el suyo
const masa = (piezas, relleno, borde, grueso = 1.5) => [[borde, grueso], [relleno, 0]].flatMap(([color, mas]) => piezas.map((pieza) => quieta(pieza.elipse
  ? circulo([pieza.elipse[0], pieza.elipse[1]], pieza.elipse[2] + mas, color, color, 0.1)
  : trazo(pieza.trazo, color, pieza.grueso + mas * 2))));
const gorda = (puntos, grueso) => trazo(puntos, "", grueso);
const bolita = ([x, y], r) => elipse(x, y, r, r, 0, "", "", 0);
// Una burbuja con su brillo
const burbuja = (p, r, relleno, borde) => [circulo(p, r, relleno, borde, 1.2), quieta(elipse(p[0] - r * 0.32, p[1] - r * 0.36, r * 0.3, r * 0.2, -40, "#ffffff", "#ffffff", 0.1))];
const estrellaEn = ([x, y], r, giro = 0, f = 0.5) => Array.from({ length: 10 }, (_, k) => polar([x, y], k % 2 ? r * f : r, -90 + giro + k * 36));

// Un color entre dos (t = 0, el primero; 1, el segundo)
const mezcla = (a, b, t) => "#" + [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, "0")).join("");
// Un cilindro con las puntas redondas, de un punto a otro (los brazos de la sábana)
function capsula([x1, y1], [x2, y2], r, relleno, borde, grueso) {
  const g = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI;
  const puntos = [];
  for (let a = g + 90; a <= g + 270; a += 15) puntos.push(polar([x1, y1], r, a));
  for (let a = g - 90; a <= g + 90; a += 15) puntos.push(polar([x2, y2], r, a));
  return poligono(puntos, relleno, borde, grueso);
}

// Una roca: un contorno irregular (más largo que ancho, girado) de un color liso, con su borde del
// mismo color más oscuro. Siempre la misma para la misma semilla.
function roca([x, y], largo, ancho, giro, semilla, tono) {
  const azar = (k) => ((Math.abs(Math.sin(semilla * 12.9898 + k * 78.233)) * 43758.5453) % 1);
  const LADOS = 8;
  const contorno = Array.from({ length: LADOS }, (_, k) => {
    const a = (k + (azar(k) - 0.5) * 0.6) * ((2 * Math.PI) / LADOS);
    const f = 0.82 + 0.18 * azar(k + 20);
    const [lx, ly] = [Math.cos(a) * largo * f, Math.sin(a) * ancho * f];
    return [x + lx * Math.cos(rad(giro)) - ly * Math.sin(rad(giro)), y + lx * Math.sin(rad(giro)) + ly * Math.cos(rad(giro))];
  });
  return [poligono(contorno, tono, mezcla(tono, "#000000", 0.55), 1.6)];
}

// Bordado (2026-11-27, Flores): la pieza, de hilo. Puntadas de satén en la dirección «giro» (rayitas
// claras a lo largo de su eje x, ver svg y colorEn) o, con «nudos», puntitos (nudos franceses); y, si
// cabe, una costura de puntos por dentro del borde: blanca, o del borde aclarado si la pieza ya es clara
const luz = (hex) => { const [r, g, b] = rgbDe(hex); return 0.299 * r + 0.587 * g + 0.114 * b; };
const rgbDe = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const HILO = { periodo: 2.6, grueso: 1.1, luz: 0.24 };
const NUDO = { periodo: 2.4, r: 0.65, luz: 0.38 };
// dentro: a cuánto del borde va la costura; minimo: lo que tiene que quedar dentro de ella (elipses: el
// radio pequeño; polígonos: 2 × área / perímetro, el radio de lo que cabe dentro); trazos: desde «trazo»
// de grueso, la costura va por el medio
// radioMinimo: con menos, sin costura (ver escalaCostura)
const COSTURA = { dentro: 1.9, grueso: 0.9, trazo: 2, hueco: 1.5, minimo: 2.4, radioMinimo: 2.4, anchoTrazo: 4.5 };
const HILO_TRAZO = 2.5; // los trazos más finos, sin hilo (raquis, brillos)
// El hilo de una pieza y con cuánta fuerza se pinta (el de color, más: ya va apagado)
const hiloDe = (bordado) => {
  const color = bordado.hilo || "#ffffff";
  return [color, color === "#ffffff" ? { hilo: HILO.luz, nudo: NUDO.luz } : { hilo: 0.45, nudo: 0.6 }];
};

// El contorno de un polígono, metido «d» hacia dentro (en las esquinas muy cerradas se salta el
// vértice: la costura las corta)
function encoger(puntos, d) {
  const lista = puntos.filter((p, i) => Math.hypot(p[0] - puntos[(i + 1) % puntos.length][0], p[1] - puntos[(i + 1) % puntos.length][1]) > 0.01);
  let s = 0;
  lista.forEach(([x, y], i) => { const [x2, y2] = lista[(i + 1) % lista.length]; s += x * y2 - x2 * y; });
  const signo = Math.sign(s) || 1;
  const normal = ([ax, ay], [bx, by]) => { const l = Math.hypot(bx - ax, by - ay); return [(signo * -(by - ay)) / l, (signo * (bx - ax)) / l]; };
  const fuera = [];
  lista.forEach((v, i) => {
    const n1 = normal(lista[(i - 1 + lista.length) % lista.length], v);
    const n2 = normal(v, lista[(i + 1) % lista.length]);
    const k = 1 + n1[0] * n2[0] + n1[1] * n2[1];
    if (k >= 0.35) fuera.push([v[0] + (d * (n1[0] + n2[0])) / k, v[1] + (d * (n1[1] + n2[1])) / k]);
  });
  return fuera;
}
function radioDentro(puntos) {
  let [area, perimetro] = [0, 0];
  puntos.forEach(([x, y], i) => {
    const [x2, y2] = puntos[(i + 1) % puntos.length];
    area += x * y2 - x2 * y;
    perimetro += Math.hypot(x2 - x, y2 - y);
  });
  return Math.abs(area) / perimetro;
}

// El color del hilo: blanco; en las piezas muy claras (blancas, crema) no se vería, y va de un gris del
// color de su borde (o el que se le dé)
function colorHilo(relleno, borde, propio) {
  if (propio) return propio;
  if (luz(relleno) <= 215) return "#ffffff";
  return borde && luz(borde) < 200 ? mezcla(borde, relleno, 0.35) : mezcla(relleno, "#4a5a78", 0.45);
}

function bordar(forma, giro, nudos = false, conCostura = true, hilo = null) {
  if (forma.trazo) {
    const costura = conCostura && forma.grueso >= COSTURA.anchoTrazo ? (luz(forma.color) > 200 ? mezcla(forma.color, "#000000", 0.35) : "#ffffff") : null;
    return { ...forma, bordado: { giro: Math.round(giro), costura, hilo: colorHilo(forma.color, null, hilo) } };
  }
  const costura = luz(forma.relleno) > 200 ? mezcla(forma.borde, "#ffffff", 0.3) : "#ffffff";
  const bordado = { giro: Math.round(giro), nudos, costura: conCostura ? costura : null, hilo: colorHilo(forma.relleno, forma.borde, hilo) };
  // Todas las piezas llevan costura (2026-11-28: «a todas»), las pequeñas con una más pequeña y más
  // pegada al borde; solo las diminutas (ojos, puntitos) se quedan sin ella
  const radio = forma.elipse ? Math.min(forma.elipse[2], forma.elipse[3]) : radioDentro(forma.poligono);
  bordado.escala = escalaCostura(radio);
  if (!bordado.escala) bordado.costura = null;
  if (forma.poligono && bordado.costura) {
    bordado.costuraPuntos = encoger(forma.poligono, medidas(bordado.escala).dentro);
    if (bordado.costuraPuntos.length < 3) bordado.costura = null;
  }
  return { ...forma, bordado };
}

// Lo grande que va la costura de una pieza según lo que cabe dentro (1: la de siempre; hasta 0,5)
function escalaCostura(radio) {
  return radio < COSTURA.radioMinimo ? null : Math.min(1, Math.max(0.5, radio / (COSTURA.dentro + COSTURA.minimo)));
}
const medidas = (escala = 1) => ({
  dentro: COSTURA.dentro * escala,
  grueso: COSTURA.grueso * Math.max(escala, 0.75),
  trazo: COSTURA.trazo * escala,
  hueco: COSTURA.hueco * escala
});

// La costura de una pieza hecha de bolas que se pisan (una nube): por dentro de su contorno, a
// COSTURA.dentro. Son los trozos de cada bola (encogida) que no caen dentro de ninguna otra; uno o
// varios trazos de puntos
function costuraDeBolas(bolas, color) {
  const d = COSTURA.dentro;
  const chicas = bolas.map(([x, y, r]) => [x, y, r - d]).filter(([, , r]) => r > 0.8);
  const trazos = [];
  chicas.forEach(([x, y, r], i) => {
    const PASO = 6;
    const fuera = Array.from({ length: 360 / PASO }, (_, k) => {
      const p = polar([x, y], r, k * PASO);
      return { p, libre: chicas.every(([ox, oy, or], j) => j === i || Math.hypot(p[0] - ox, p[1] - oy) > or) };
    });
    // Empezando en un punto tapado, para que ningún trozo quede partido en dos por el 0°
    const inicio = fuera.findIndex((punto) => !punto.libre);
    if (inicio < 0) { trazos.push([...fuera.map((punto) => punto.p), fuera[0].p]); return; }
    let actual = [];
    for (let k = 1; k <= fuera.length; k++) {
      const punto = fuera[(inicio + k) % fuera.length];
      if (punto.libre) actual.push(punto.p);
      else if (actual.length) { trazos.push(actual); actual = []; }
    }
  });
  return trazos.filter((puntos) => puntos.length >= 2).map((puntos) => ({ ...trazo(puntos, color, COSTURA.grueso), discontinuo: true }));
}

// Todas las piezas de un marco, bordadas (las que ya lo están, como vienen). Las puntadas: en las piezas
// redondas, hacia fuera del centro de la foto; en las alargadas, de lado a lado; en los polígonos, de
// través respecto al aro; en los trazos, en diagonal. Un trazo tapado por otro igual encima (el borde
// oscuro de un aro) no lleva costura: no se vería
function bordarTodo(formas, [cx, cy]) {
  const angulo = ([x, y]) => (Math.atan2(y - cy, x - cx) * 180) / Math.PI;
  const centroDe = (puntos) => puntos.reduce(([sx, sy], [x, y]) => [sx + x / puntos.length, sy + y / puntos.length], [0, 0]);
  return formas.map((forma, i) => {
    if (forma.bordado || forma.sinBordar || forma.discontinuo) return forma;
    if (forma.elipse) {
      const [x, y, rx, ry, giro] = forma.elipse;
      return bordar(forma, Math.abs(rx - ry) < 0.01 ? Math.round(angulo([x, y]) / 15) * 15 : giro);
    }
    if (forma.poligono) return bordar(forma, Math.round((angulo(centroDe(forma.poligono)) + 90) / 15) * 15);
    if (forma.grueso < HILO_TRAZO) return forma;
    const [a, b] = [forma.trazo[0], forma.trazo[forma.trazo.length - 1]];
    const tapado = formas.slice(i + 1).some((otra) => otra.trazo && otra.trazo.length === forma.trazo.length
      && Math.hypot(otra.trazo[0][0] - a[0], otra.trazo[0][1] - a[1]) < 0.01
      && Math.hypot(otra.trazo[otra.trazo.length - 1][0] - b[0], otra.trazo[otra.trazo.length - 1][1] - b[1]) < 0.01);
    return bordar(forma, 45, false, !tapado);
  });
}

// Una flor: de cinco pétalos redondos o una margarita, con su centro. Bordada: cada pétalo con las
// puntadas hacia fuera (las de la margarita, de lado a lado) y el centro de nudos
function flor([x, y], R, giro, [petalo, borde, forma]) {
  const formas = [];
  if (forma === "margarita") {
    for (let k = 0; k < 11; k++) {
      const g = giro + (k * 360) / 11;
      const p = polar([x, y], R * 0.56, g);
      formas.push(bordar(elipse(p[0], p[1], R * 0.21, R * 0.46, g - 90, petalo, borde, 1.2), g - 90));
    }
  } else {
    for (let k = 0; k < 5; k++) formas.push(bordar(circulo(polar([x, y], R * 0.5, giro + k * 72), R * 0.5, petalo, borde, 1.4), giro + k * 72));
  }
  const centro = petalo === "#ffd84a" ? "#f08a30" : "#ffd040";
  formas.push(bordar(circulo([x, y], R * 0.27, centro, mezcla(centro, "#000000", 0.38), 1.1), 0, true));
  return formas;
}

// Una luna creciente: el círculo grande menos otro desplazado
function creciente(centro, r, [dx, dy], rCorte, relleno, borde) {
  const corte = [centro[0] + dx, centro[1] + dy];
  const fuera = [];
  const dentro = [];
  for (let g = 0; g < 360; g += 6) {
    const p = polar(centro, r, g);
    if (Math.hypot(p[0] - corte[0], p[1] - corte[1]) > rCorte) fuera.push([g, p]);
    const q = polar(corte, rCorte, g);
    if (Math.hypot(q[0] - centro[0], q[1] - centro[1]) < r) dentro.push([g, q]);
  }
  // Cada arco seguido, empezando después de su hueco
  const seguido = (lista) => {
    const i = lista.findIndex(([g], k) => k > 0 && g - lista[k - 1][0] > 6);
    return (i > 0 ? [...lista.slice(i), ...lista.slice(0, i)] : lista).map(([, p]) => p);
  };
  return poligono([...seguido(fuera), ...seguido(dentro).reverse()], relleno, borde, 1.2);
}

const TIPOS = {
  // Estrellas de peluche: dos racimos, uno arriba a la derecha y otro abajo a la izquierda, y unas sueltas
  normal: { color: "#d8c896", oscuro: "#7a6a3e", dibujo(c) {
    const [ORO, ORO_B, NATA, NATA_B, ARENA, ARENA_B] = ["#ffd75a", "#8a6210", "#fff6dc", "#9a8650", "#e0bd84", "#7d5c2c"];
    const pon = (r, g, tam, giro, color, borde) => poligono(suave(estrellaEn(polar(c, r, g), tam, giro, 0.54), 1), color, borde, 1.5);
    return [
      ...banda(c, "#efe2b8", "#7a6a3e"),
      ...alante([
        pon(58, 268, 6, -14, ARENA, ARENA_B), pon(60, 348, 7, 20, ARENA, ARENA_B), pon(58, 287, 9, 12, NATA, NATA_B), pon(60, 333, 10, -16, NATA, NATA_B), pon(58, 310, 16, 10, ORO, ORO_B),
        pon(58, 88, 6, 8, ARENA, ARENA_B), pon(60, 170, 6.5, -12, ARENA, ARENA_B), pon(58, 108, 8.6, -10, NATA, NATA_B), pon(60, 153, 9, 16, NATA, NATA_B), pon(58, 131, 14, -12, ORO, ORO_B),
        pon(54, 34, 6, 12, ORO, ORO_B), pon(54, 218, 6.6, -8, ORO, ORO_B), pon(55, 62, 3.8, 0, NATA, NATA_B), pon(55, 10, 4, 8, NATA, NATA_B), pon(55, 195, 3.8, 0, NATA, NATA_B), pon(55, 242, 4, 0, NATA, NATA_B)
      ])
    ];
  } },
  // Hoguera, Gran burbuja y Voltio (2026-12-17): la MISMA idea de siempre, mejor hecha (pedido: no cambiar el concepto, mejorar lo
  // que hay). Aquí, las quince llamas alrededor, ahora con su lengua, tres tonos, otra fila detrás y alguna chispa
  fire: { color: "#ee8130", oscuro: "#8a3410", dibujo(c) {
    // Una llama con la lengua torcida y, las grandes, otra lengüecita a un lado
    const llama = (g, r, alto, ancho, lado, relleno, borde, grueso, doble) => {
      const izquierda = doble ? [[-1.1, -0.14 * alto], [-1.16, -0.34 * alto], [-1.42, -0.66 * alto], [-1.42, -0.66 * alto], [-0.86, -0.5 * alto], [-0.6, -0.46 * alto]] : [[-1.1, -0.16 * alto], [-1.02, -0.4 * alto], [-0.66, -0.56 * alto]];
      const puntos = [[-0.8, 3], ...izquierda, [-0.46, -0.72 * alto], [0.62, -1.03 * alto], [0.62, -1.03 * alto], [0.4, -0.78 * alto], [0.7, -0.6 * alto], [1.1, -0.4 * alto], [1.08, -0.16 * alto], [0.8, 3]];
      return poligono(suave(enAro(c, r, g, puntos.map(([x, y]) => [x * ancho * lado, y])), 2), relleno, borde, grueso);
    };
    const giros = Array.from({ length: 15 }, (_, i) => i * 24 + 6);
    return [
      ...giros.flatMap((g, i) => [quieta(llama(g + 12, 53, i % 3 ? 14 : 17, 5.4, 1, "#d8431c", "#7a1c08", 1.4)), quieta(llama(g + 12, 53, i % 3 ? 8 : 10, 2.8, 1, "#f06a24", "#f06a24", 0.1))]),
      ...giros.flatMap((g, i) => {
        const alto = i % 2 ? 16 : 22;
        return [llama(g, 53, alto, 7, 1, "#ff7a24", "#8f2608", 1.5, i % 2 === 0), quieta(llama(g, 53, alto * 0.66, 4.2, 1, "#ffb42e", "#ffb42e", 0.1)), quieta(llama(g, 53, alto * 0.4, 2.4, 1, "#fff0a0", "#fff0a0", 0.1))];
      }),
      ...[0, 3, 5, 8, 10, 14].map((k, i) => { const p = polar(c, 74 - (i % 2) * 1.6, k * 24 + 19); return quieta(poligono([0, 90, 180, 270].map((a, n) => polar(p, n % 2 ? 1.4 : 2.4, a - 90)), "#ffd65a", "#c2540c", 0.8)); }),
      ...banda(c, "#ee8130", "#8a3410"), quieta(arco(c, 51.6, 0, 360, "#ffc24a", 1.3))
    ];
  } },
  // El aro de agua con sus burbujas alrededor: ahora muchas más, de todos los tamaños y arracimadas, cada una con su brillo, su
  // sombra y el reflejo rosa del jabón; y el aro, de cristal
  water: { color: "#6390f0", oscuro: "#2a50a8", dibujo(c) {
    const pompa = ([r, g, tam]) => {
      const p = polar(c, r, g);
      const base = circulo(p, tam, "#c2ebff", "#2f7cc4", tam > 5 ? 1.5 : 1.2);
      if (tam < 4.2) return [quieta(base), quieta(arco(p, tam * 0.5, 195, 262, "#ffffff", tam * 0.32))];
      return [
        tam > 7 ? base : quieta(base),
        quieta(arco(p, tam * 0.68, 2, 92, "#78c2f2", tam * 0.24)), quieta(arco(p, tam * 0.68, 108, 158, "#ffbfe6", tam * 0.2)),
        quieta(arco(p, tam * 0.62, 196, 254, "#ffffff", tam * 0.26)), quieta(circulo(polar(p, tam * 0.62, 282), tam * 0.11, "#ffffff", "#ffffff", 0.1))
      ];
    };
    const burbujas = [
      [73, 138, 3.8], [74, 164, 3.4], [61, 171, 6], [64, 128, 6.6], [63, 150, 11],
      [74, 200, 3.4], [75, 226, 4.4], [61, 194, 5], [62, 232, 6.4], [63, 212, 10],
      [72, 252, 3], [60, 251, 4.2], [74, 286, 3.8], [75, 312, 4], [62, 282, 6], [61, 266, 4.6], [63, 300, 9.4],
      [72, 334, 3.2], [61, 322, 5.8], [61, 341, 4.6], [73, 357, 3.6], [74, 26, 4], [61, 355, 5.4], [61, 33, 6], [63, 13, 9.8],
      [59, 49, 4], [72, 77, 3.4], [61, 86, 5], [62, 67, 7.6], [60, 103, 4.8], [72, 106, 3], [60, 115, 3.8]
    ];
    return [
      arco(c, 53, 0, 360, "#1f5fae", 9.4), arco(c, 53, 0, 360, "#8fd4f8", 6.4), quieta(arco(c, 51.4, 0, 360, "#5fb4ea", 1.6)), ...[[196, 246], [256, 264], [300, 322], [20, 44]].map(([a, b]) => quieta(arco(c, 54.6, a, b, "#ffffff", 1.6))),
      ...burbujas.flatMap(pompa),
      ...alante([[49, 139, 3.6], [47.6, 224, 3], [49, 24, 3.4], [47.6, 78, 2.6], [48.4, 290, 3]].flatMap(pompa))
    ];
  } },
  // Los diez relámpagos de siempre alrededor, con su zigzag (ancho junto al aro y en punta hacia fuera), grandes y pequeños y un
  // poco torcidos: ahora con su canto de ámbar y su luz, una chispa entre cada dos y la corriente, que corre por el aro
  electric: { color: "#f7d02c", oscuro: "#8a6a00", dibujo(c) {
    const RAYO = [[-2.6, 2], [8.6, 2], [3, -11.4], [9, -11.4], [-5.4, -33], [-2, -16.4], [-8.4, -16.4]];
    const LUZ = [[-0.6, 1], [4.4, 1], [-1, -13.4], [4.4, -13.4], [-2.6, -24], [0.4, -14.6], [-5.6, -14.6]];
    const rayos = Array.from({ length: 10 }, (_, i) => {
      const [escala, inclina] = [i % 2 ? 0.76 : 1.02, i % 2 ? -10 : 10];
      const pon = (puntos) => enAro(c, 52, 270 + i * 36, girar(puntos.map(([x, y]) => [x * escala, y * escala]), inclina));
      return [poligono(pon(RAYO), "#ffc21f", "#7a5200", 1.8), quieta(poligono(pon(LUZ), "#fff27a", "#fff27a", 0.6)), quieta(trazo(pon([[-5.4, -15.4], [-1.2, -15.4]]), "#ffffff", 1.2)), quieta(trazo(pon([[0.2, -12], [3.4, -3]]), "#ffffff", 1.2))];
    });
    const chispas = Array.from({ length: 10 }, (_, i) => quieta(poligono(enAro(c, 52, 288 + i * 36, estrella4(i % 2 ? -17 : -14, i % 2 ? 5.6 : 4.4, 1.5)), "#fffbe0", "#a07400", 1)));
    const corriente = Array.from({ length: 61 }, (_, i) => polar(c, i % 2 ? 51.8 : 54.6, i * 6));
    return [...chispas, ...rayos.flat(), arco(c, 53, 0, 360, "#7a5200", 8.4), arco(c, 53, 0, 360, "#f7c41c", 5.8), quieta(trazo(corriente, "#fffbe0", 1.2))];
  } },
  // Todo el aro, de flores grandes (delante, pisando el borde de la foto) y, detrás, otras pequeñas
  // en los huecos; sin hojas (el aro del CSS, rosa, solo asoma entre ellas)
  grass: { color: "#f383b0", oscuro: "#a8406e", dibujo(c) {
    const ROSA = ["#ff8fbf", "#b8406e"];
    const BLANCA = ["#ffffff", "#9a8aa8"];
    const AMARILLA = ["#ffd84a", "#b07a10"];
    const LILA = ["#c9a2f2", "#6a48a8"];
    const CORAL = ["#ff7a6a", "#a8342a"];
    const CELESTE = ["#8ccaff", "#3a6ab0"];
    const grandes = [ROSA, [...BLANCA, "margarita"], AMARILLA, LILA, CORAL, [...BLANCA, "margarita"], CELESTE, ROSA, [...BLANCA, "margarita"], AMARILLA, LILA, CORAL];
    const chicas = [BLANCA, ROSA, AMARILLA, LILA];
    return [
      ...Array.from({ length: 12 }, (_, i) => flor(polar(c, 63, i * 30 + 15), 7, i * 23, chicas[i % 4])).flat(),
      ...alante(grandes.flatMap((colores, i) => flor(polar(c, 57, i * 30), 13.5, i * 41, colores)))
    ];
  } },
  // Nieve encima y carámbanos colgando: los de fuera, del aro; los de dentro, asomando por arriba sobre la foto
  ice: { color: "#a8e4f6", oscuro: "#2f7ea6", dibujo(c) {
    const carambano = (g, r, ancho, largo) => {
      const [x, y] = polar(c, r, g);
      return [poligono(suave([[x - ancho, y - 2], [x - ancho * 0.72, y + largo * 0.42], [x - ancho * 0.1, y + largo], [x + ancho * 0.2, y + largo], [x + ancho * 0.76, y + largo * 0.38], [x + ancho, y - 2]], 1), "#c8f0ff", "#3a8ab8", 1.3),
        quieta(trazo([[x - ancho * 0.36, y + largo * 0.12], [x - ancho * 0.2, y + largo * 0.5]], "#ffffff", 1.2))];
    };
    const nieve = [[204, 5], [213, 7], [224, 8.4], [237, 9], [250, 8.4], [262, 9.4], [275, 8.6], [288, 9.6], [301, 8.4], [313, 9], [326, 7.4], [336, 5.4]].map(([g, r]) => bolita(polar(c, 56, g), r));
    const copo = (p, r) => {
      const brazos = [0, 60, 120].map((g) => [polar(p, r, g + 10), polar(p, r, g + 190)]);
      const ramas = [0, 60, 120, 180, 240, 300].flatMap((g) => [-1, 1].map((l) => [polar(p, r * 0.5, g + 10), polar(p, r * 0.86, g + 10 + l * 26)]));
      return [["#2f7ea6", 3.6], ["#ffffff", 1.7]].flatMap(([color, grueso]) => [...brazos, ...ramas].map((linea) => quieta(trazo(linea, color, grueso))));
    };
    return [
      ...[[12, 5, 13], [28, 5.4, 17], [46, 4.6, 12], [62, 5.4, 18], [78, 4.4, 11], [93, 5.8, 19], [108, 4.4, 11], [121, 5.2, 16], [137, 4.6, 12], [153, 5.4, 17], [169, 5, 13]].flatMap(([g, ancho, largo]) => carambano(g, 53, ancho, largo)),
      arco(c, 53, 0, 360, "#2f7ea6", 8.8), arco(c, 53, 0, 360, "#a8e4f6", 6),
      ...alante([
        ...[[228, 3.4, 10], [243, 4, 14], [258, 3.2, 9], [274, 4, 12], [291, 3.4, 9], [306, 4, 14], [319, 3, 9]].flatMap(([g, ancho, largo]) => carambano(g, 50, ancho, largo)),
        ...masa(nieve, "#ffffff", "#6aa8cc", 1.5), { ...arco(c, 57, 208, 332, "#a4cce2", 0.9), discontinuo: true },
        ...copo(polar(c, 62, 28), 8.4), ...copo(polar(c, 61, 156), 6.4)
      ])
    ];
  } },
  // La cinta de la frente, con su nudo y las dos puntas al viento
  fighting: { color: "#c22e28", oscuro: "#6a1410", dibujo(c) {
    // Los bordes de la cinta se curvan hacia abajo por los lados, como si rodeara la cabeza
    const borde = (y0) => {
      const puntos = [];
      for (let x = -56; x <= 56; x += 4) {
        const y = y0 + 0.006 * x * x;
        if (Math.hypot(x, y - c[1]) <= 56) puntos.push([c[0] + x, y]);
      }
      return puntos;
    };
    const arriba = borde(c[1] - 42);
    const abajo = borde(c[1] - 28);
    const nudo = [arriba[arriba.length - 1][0] - 1, (arriba[arriba.length - 1][1] + abajo[abajo.length - 1][1]) / 2];
    const punta = (puntos, color) => poligono(suave(puntos, 1).map(([x, y]) => [nudo[0] + x, nudo[1] + y]), color, "#6a1410", 1.5);
    const medio = arriba.map(([x, y], i) => [x, (y + abajo[Math.min(i, abajo.length - 1)][1]) / 2]).filter(([x]) => Math.abs(x - c[0]) < 12);
    return [
      ...banda(c, "#c22e28", "#6a1410"),
      ...alante([
        punta([[-4, 1], [3, -3], [10, 8], [12, 20], [20, 32], [13, 31], [8, 38], [3, 24], [2, 13]], "#c42a24"),
        punta([[0, -5], [10, -8], [19, -2], [29, -8], [26, -1], [31, 5], [19, 8], [9, 3], [0, 5]], "#f04a3c"),
        poligono([...arriba, ...abajo.slice().reverse()], "#e2382f", "#6a1410", 1.5),
        // La chapa de la cinta, en el medio
        poligono(suave([[medio[0][0], medio[0][1] - 5.6], [medio[medio.length - 1][0], medio[medio.length - 1][1] - 5.6], [medio[medio.length - 1][0], medio[medio.length - 1][1] + 5.6], [medio[0][0], medio[0][1] + 5.6]], 1), "#ffd75a", "#8a5a08", 1.3),
        quieta(poligono(estrellaEn([c[0], c[1] - 34.6], 4.4, 0, 0.46), "#b0301c", "#7a1a0c", 0.6)),
        circulo(nudo, 6.4, "#d8352c", "#6a1410", 1.5)
      ])
    ];
  } },
  // Veneno espeso que rebosa el aro: chorrea por dentro y por fuera, con burbujas
  poison: { color: "#b455c8", oscuro: "#4e1a5e", dibujo(c) {
    const [COLOR, BORDE, CLARO] = ["#b455c8", "#4e1a5e", "#e6a6f2"];
    const chorro = (g, r, largo, ancho) => {
      const [x, y] = polar(c, r, g);
      return [gorda([[x, y], [x, y + largo]], ancho), bolita([x, y + largo], ancho * 0.72)];
    };
    const aro = gorda(arco(c, 54, 0, 360, "", 1).trazo, 9.5);
    const bultos = [[206, 6], [226, 7.4], [248, 6.4], [270, 8], [293, 6.6], [314, 7.6], [334, 6], [0, 5], [180, 5], [24, 5], [156, 5]].map(([g, r]) => bolita(polar(c, 56, g), r));
    const fuera = [[22, 56, 9, 5], [42, 55, 16, 6], [60, 55, 8, 5], [78, 54, 19, 6.4], [97, 54, 10, 5], [114, 55, 17, 6], [134, 55, 9, 5], [154, 56, 14, 6]].flatMap((d) => chorro(...d));
    const dentro = [[232, 51, 12, 5], [250, 50, 20, 6], [268, 50, 9, 4.6], [286, 50, 15, 5.6], [304, 51, 8, 4.6]].flatMap((d) => chorro(...d));
    const gota = ([x, y], e) => poligono(suave([[0, -5.6], [2.8, -0.4], [2.6, 2.6], [0, 4.2], [-2.6, 2.6], [-2.8, -0.4]], 1).map(([a, b]) => [x + a * e, y + b * e]), COLOR, BORDE, 1.2);
    return [
      ...alante([
        ...masa([...fuera, aro, ...bultos, ...dentro], COLOR, BORDE, 1.6),
        { ...arco(c, 55, 0, 360, "#f4d0fa", 0.9), discontinuo: true },
        // El brillo del pringue
        quieta(arco(c, 59.5, 218, 240, CLARO, 2.6)), quieta(arco(c, 59.5, 246, 250, CLARO, 2.6)), quieta(arco(c, 59.5, 300, 316, CLARO, 2.4)),
        ...burbuja(polar(c, 60, 276), 5.6, "#d88ae6", BORDE), ...burbuja(polar(c, 65, 262), 3.4, "#d88ae6", BORDE), ...burbuja(polar(c, 59, 200), 4.4, "#d88ae6", BORDE), ...burbuja(polar(c, 60, 338), 5, "#d88ae6", BORDE), ...burbuja(polar(c, 68, 330), 3, "#d88ae6", BORDE), ...burbuja(polar(c, 68, 212), 2.8, "#d88ae6", BORDE),
        gota([c[0] + 12, c[1] + 78], 0.9), gota([c[0] - 37, c[1] + 66], 0.8)
      ])
    ];
  } },
  // El marco ES una herradura, abierta por abajo, delante de la foto (pisa un poco su borde): más
  // ancha arriba, con la ranura y sus clavos a los lados (en la punta, no). Entre los talones queda el borde de la foto, fino y marrón (sin aro).
  ground: { color: "#5a3a12", oscuro: null, dibujo(c) {
    const [desde, hasta] = [132, 408]; // de la punta izquierda de abajo, por arriba, a la derecha (48 + 360)
    const exterior = (g) => 62 + 3.5 * Math.max(0, Math.cos(rad(g - 270)));
    const herradura = (de, a, dentro, fuera) => {
      const puntos = [];
      for (let g = de; g <= a + 0.01; g += 3) puntos.push(polar(c, fuera(g), g));
      for (let g = a; g >= de - 0.01; g -= 3) puntos.push(polar(c, dentro, g));
      return puntos;
    };
    // Los clavos: la cabeza redonda, de metal
    const clavo = (g) => [circulo(polar(c, 57, g), 3, "#dfe2ea", "#7a7e8a", 1.2)];
    return alante([
      poligono(herradura(desde, hasta, 46, exterior), "#d9b25a", "#8a6420", 1.6),
      arco(c, 57, desde + 14, hasta - 14, "#a37b30", 3),
      ...[152, 174, 196, 218, 322, 344, 366, 388].flatMap(clavo)
    ]);
  } },
  // Nubes apretadas, unas encima de otras, de media altura hasta abajo y dos pequeñas arriba a los lados,
  // cada una de su forma y su tamaño, y todas por DELANTE de la foto (pisan su borde). Sin huecos entre ellas. Cada nube, de bolas con un solo
  // contorno (blanco liso con su borde azulado); las de más abajo, por delante de las de arriba.
  flying: { color: "#7ec8f0", oscuro: "#2a78b8", dibujo(c) {
    const FORMAS = {
      ancha: [[-13, 2, 5], [-7, -2, 6.5], [0, -4, 7.5], [7, -2, 6.5], [13, 2, 5], [-5, 3, 5.5], [5, 3, 5.5]],
      alta: [[-7, 2, 6], [0, -5, 8.5], [7, 1, 6.5], [0, 3, 6.5], [-3, -1, 6]],
      chica: [[-6, 1, 4.5], [0, -2, 6], [6, 1, 4.5], [0, 2, 4.5]],
      larga: [[-15, 2, 4.5], [-9, -1, 6], [-2, -4, 7], [5, -2, 6.5], [11, 0, 5.5], [16, 2, 4], [-6, 3, 5], [6, 3, 5]]
    };
    const nube = ([g, r, forma, s, girada]) => {
      const p = polar(c, r, g);
      const bolas = FORMAS[forma].map(([dx, dy, radio]) => [p[0] + (girada ? -dx : dx) * s, p[1] + dy * s, radio * s]);
      // Bordadas: sin hilo (en blanco no se veía y a rayas quedaba pesado) y con una sola costura gris por
      // dentro del contorno de toda la nube (no una por bola: se cruzarían)
      return [
        ...bolas.map(([x, y, radio]) => ({ ...circulo([x, y], radio + 1.3, "#9ab8d8", "#9ab8d8", 0.1), sinBordar: true })),
        ...bolas.map(([x, y, radio]) => ({ ...circulo([x, y], radio, "#ffffff", "#ffffff", 0.1), sinBordar: true })),
        ...costuraDeBolas(bolas, "#9ab8d8")
      ];
    };
    return [
      ...banda(c, "#7ec8f0", "#2a78b8"),
      ...alante([
        // Las de los huecos (más afuera y más pequeñas: detrás de las demás) y las dos de arriba
        ...[[218, 60, "chica", 0.9], [322, 60, "chica", 0.9, true], [205, 64, "chica", 0.85, true], [335, 64, "chica", 0.85],
          [26, 67, "chica", 0.9, true], [154, 67, "chica", 0.9], [48, 66, "chica", 0.95], [132, 66, "chica", 0.95, true], [76, 65, "chica", 0.9, true], [104, 65, "chica", 0.9]
        ].flatMap(nube),
        ...[
          [-8, 62, "chica", 1.2], [188, 62, "chica", 1.1, true], [14, 63, "alta", 1.1], [166, 63, "alta", 1.05, true],
          [36, 63, "ancha", 1], [144, 63, "larga", 0.9, true], [60, 61, "alta", 1, true], [120, 61, "ancha", 1.05]
        ].flatMap(nube),
        ...nube([90, 55, "larga", 1.05])
      ])
    ];
  } },
  // Dos ondas que se trenzan alrededor del aro y, arriba, el tercer ojo
  psychic: { color: "#ff6a9c", oscuro: "#7a1a4a", dibujo(c) {
    const [ROSA, ROSA_B, LILA, LILA_B] = ["#ff6a9c", "#8a1a48", "#b48af6", "#4a2a96"];
    const VUELTAS = 9;
    const onda = (signo, desde = 0, hasta = 360) => Array.from({ length: Math.round((hasta - desde) / 2) + 1 }, (_, k) => { const g = desde + k * 2; return polar(c, 57 + signo * 5.4 * Math.cos(rad(g * VUELTAS)), g); });
    const cinta = (puntos, color, borde) => [quieta(trazo(puntos, borde, 8)), trazo(puntos, color, 5.2)];
    // Se cruzan cada 10°: en uno de cada dos cruces, la rosa pasa por encima
    const PASO = 180 / VUELTAS;
    const encima = Array.from({ length: VUELTAS }, (_, k) => onda(1, 5 + (PASO / 2) * (4 * k + 1) - 6 - 5, 5 + (PASO / 2) * (4 * k + 1) + 6 - 5));
    const [ox, oy] = polar(c, 55, 270);
    const ojo = (a, b) => suave([[-a, 0], [-a * 0.5, -b], [a * 0.5, -b], [a, 0], [a * 0.5, b], [-a * 0.5, b]], 2).map(([x, y]) => [ox + x, oy + y]);
    const gema = (g, r) => { const [x, y] = polar(c, 57, g); return poligono([[x, y - r], [x + r * 0.72, y], [x, y + r], [x - r * 0.72, y]], "#ffe26a", "#8a6410", 1.3); };
    return [
      ...alante([
        ...cinta(onda(1), ROSA, ROSA_B), ...cinta(onda(-1), LILA, LILA_B), ...encima.flatMap((trozo) => [quieta({ ...trazo(trozo, ROSA_B, 8), sinBordar: true }), quieta(trazo(trozo, ROSA, 5.2))]),
        ...[-1, 0, 1].map((k) => quieta(trazo([[ox + k * 9, oy - 11 + Math.abs(k) * 2], [ox + k * 13, oy - 18 + Math.abs(k) * 3.4]], LILA_B, 2.8))),
        poligono(ojo(21, 15), "#ffffff", LILA_B, 2), circulo([ox, oy], 7.8, ROSA, ROSA_B, 1.4), quieta(circulo([ox, oy], 3.6, "#3a1440", "#3a1440", 0.2)), quieta(circulo([ox - 2.4, oy - 2.6], 1.9, "#ffffff", "#ffffff", 0.1)),
        gema(30, 7), gema(150, 7), gema(90, 8.6)
      ])
    ];
  } },
  // Una oruga: el aro, de segmentos redondos (por delante de la foto: pisan su borde) con sus patitas por
  // fuera, y arriba su cabeza, un poco metida en la foto, con los ojos y dos antenas, una hacia cada lado
  bug: { color: "#a6b91a", oscuro: "#5a6a10", dibujo(c) {
    const [VERDE, BORDE] = ["#b4c832", "#5a6a10"];
    const cabeza = polar(c, 50, 270);
    const segmentos = Array.from({ length: 19 }, (_, i) => circulo(polar(c, 56, 288 + i * 18), i % 2 ? 8.2 : 8.8, i % 2 ? "#a6b91a" : VERDE, BORDE, 1.4));
    // Una patita por segmento (menos los dos de junto a la cabeza): un palito hacia fuera, con su borde
    const patas = Array.from({ length: 15 }, (_, i) => {
      const g = 288 + (i + 2) * 18;
      const linea = [polar(c, 61, g), polar(c, 68, g + 4)];
      return [trazo(linea, BORDE, 4.2), trazo(linea, "#c4d640", 2)];
    }).flat();
    const antena = (lado) => {
      const desde = [cabeza[0] + lado * 4, cabeza[1] - 8];
      const hasta = [cabeza[0] + lado * 16, cabeza[1] - 25];
      const linea = [desde, ...curva(desde, hasta, [cabeza[0] + lado * 3, cabeza[1] - 22], 6)];
      return [trazo(linea, BORDE, 3.6), trazo(linea, VERDE, 1.6), circulo(hasta, 3.2, VERDE, BORDE, 1.3)];
    };
    return alante([
      ...patas,
      ...segmentos,
      ...antena(-1), ...antena(1),
      circulo(cabeza, 11.5, "#c4d640", BORDE, 1.6),
      circulo([cabeza[0] - 4.2, cabeza[1] - 1.5], 2.1, "#2a3008", "#2a3008", 0.3),
      circulo([cabeza[0] + 4.2, cabeza[1] - 1.5], 2.1, "#2a3008", "#2a3008", 0.3)
    ]);
  } },
  // Todo el aro, de rocas de distintos tamaños: unas grandes delante (pisando el borde de la
  // foto) y otras más pequeñas detrás, en los huecos. Sin aro: el del CSS, oscuro, solo asoma entre
  // ellas, como una grieta.
  rock: { color: "#4a3e2c", oscuro: "#2e261a", dibujo(c) {
    const TONOS = ["#a8987a", "#968a72", "#b2a486", "#8c8478", "#a09070"];
    const detras = Array.from({ length: 16 }, (_, i) => {
      const g = i * 22.5 + 11 + ((i * 7) % 5) - 2;
      return roca(polar(c, 58.5, g), 11 + (i % 3), 9.5, g + 90 + ((i * 13) % 20) - 10, i + 31, TONOS[(i + 2) % 5]);
    }).flat();
    const delante = Array.from({ length: 11 }, (_, i) => {
      const g = i * (360 / 11) + ((i * 11) % 7) - 3;
      return roca(polar(c, 56, g), [17, 14, 16, 13.5][i % 4], [12, 10.5, 11.5, 10][i % 4], g + 90 + ((i * 17) % 24) - 12, i + 1, TONOS[i % 5]);
    }).flat();
    // En los huecos que quedan por fuera, entre las grandes, unas pequeñas (detrás de todo)
    const huecos = Array.from({ length: 11 }, (_, i) => {
      const g = (i + 0.5) * (360 / 11) + ((i * 5) % 6) - 3;
      return roca(polar(c, 64, g), 8.5 + (i % 2) * 1.5, 7, g + 90 + ((i * 19) % 30) - 15, i + 61, TONOS[(i + 3) % 5]);
    }).flat();
    return [...huecos, ...detras, ...alante(delante)];
  } },
  // Una sábana de fantasma (la foto, su cara), con las mangas levantadas como dando un susto, los bajos en ondas y dos
  // fuegos fatuos
  ghost: { color: "#8a6aae", oscuro: "#3e2a58", dibujo(c) {
    const puntos = [];
    for (let g = 180; g <= 360; g += 8) puntos.push(polar(c, 60, g));
    const [derecha, izquierda, abajo] = [c[0] + 60, c[0] - 60, c[1] + 58];
    const bajos = [];
    for (let x = derecha; x >= izquierda; x -= 2) bajos.push([x, abajo + 5 + 7 * Math.cos(((derecha - x) / 24) * Math.PI)]);
    puntos.push([derecha, c[1] + 30], ...bajos, [izquierda, c[1] + 30]);
    const manga = (lado) => poligono(suave([[48, 22], [60, 16], [66, 2], [66, -14], [73, -19], [80, -13], [82, 2], [76, 20], [64, 34], [50, 40]], 2).map(([x, y]) => [c[0] + lado * x, c[1] + y]), "#a588cc", "#3e2a58", 1.8);
    const fuego = (x, y, e, lado) => [["#6ae0d8", "#14605e", 1], ["#e0fff6", "#e0fff6", 0.5]].map(([color, borde, k]) => {
      const forma = poligono(suave([[0, 8], [-6.4, 4], [-6, -3], [-2, -6], [-3.4, -14], [3, -9], [6.4, -2], [5.6, 4]], 2).map(([a, b]) => [x + a * e * k * lado, y + 2 * e * (1 - k) + b * e * k]), color, borde, 1.3);
      return k < 1 ? quieta(forma) : forma;
    });
    return [
      manga(-1), manga(1),
      poligono(puntos, "#a588cc", "#3e2a58", 1.9),
      arco(c, 53, 0, 360, "#3e2a58", 8), arco(c, 53, 0, 360, "#8a6aae", 5),
      ...alante([...fuego(c[0] - 50, c[1] - 47, 1.05, 1), ...fuego(c[0] + 52, c[1] - 44, 0.9, -1)])
    ];
  } },
  // Escamas alrededor, dos cuernos grandes con sus anillos, aletas de membrana a los lados y la cresta por abajo
  dragon: { color: "#7a45f2", oscuro: "#2e1478", dibujo(c) {
    const [HUESO, HUESO_B, MORADO, BORDE, LILA] = ["#ffe9c0", "#8a6a3a", "#7a45f2", "#2e1478", "#c3a2ff"];
    const cuerno = (lado) => {
      const en = ([x, y]) => [c[0] + lado * x, c[1] + y];
      const fuera = [[48, -25], ...curva([48, -25], [53, -80], [78, -48], 10)];
      const dentro = [...curva([53, -80], [27, -44], [56, -52], 10)];
      const anillo = (i, a) => quieta(trazo([fuera[i], dentro[a]].map(en), HUESO_B, 1.2));
      return [poligono([...fuera, ...dentro].map(en), HUESO, HUESO_B, 1.7), anillo(2, 7), anillo(4, 5), anillo(6, 3)];
    };
    const aleta = (lado) => {
      const en = ([x, y]) => [c[0] + lado * x, c[1] + y];
      const puntas = [[79, -27], [84, 0], [75, 25]];
      return [
        poligono([[50, -16], puntas[0], ...curva(puntas[0], puntas[1], [70, -12], 5), ...curva(puntas[1], puntas[2], [69, 10], 5), ...curva(puntas[2], [48, 22], [60, 15], 5)].map(en), LILA, BORDE, 1.6),
        ...puntas.map((p, k) => quieta(trazo([[50, -13 + k * 14], p].map(en), BORDE, 4))), ...puntas.map((p, k) => quieta(trazo([[50, -13 + k * 14], [p[0] - 1.4, p[1] * 0.97]].map(en), MORADO, 1.8)))
      ];
    };
    const pua = (g, largo) => poligono(enAro(c, 55, g, [[-6, 2], [-1.5, -largo * 0.6], [2.5, -largo], [3, -largo * 0.5], [6, 2]]), LILA, BORDE, 1.4);
    const escamas = Array.from({ length: 26 }, (_, i) => {
      const g = 270 + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * (360 / 26);
      return [Math.abs(((g - 270 + 540) % 360) - 180), poligono(enAro(c, 54, g, suave([[-8.4, 3], [-7.6, -5.6], [-2.4, -8.4], [3, -11.6], [7.6, -5.6], [8.4, 3], [0, 6.4]], 1)), i % 4 < 2 ? MORADO : "#9164ff", BORDE, 1.3)];
    }).sort((a, b) => b[0] - a[0]).map(([, forma]) => forma);
    return [
      ...aleta(-1), ...aleta(1), ...[40, 57, 74, 90, 106, 123, 140].map((g, i) => pua(g, [10, 12, 15, 17, 15, 12, 10][i])),
      ...alante([...escamas, ...cuerno(-1), ...cuerno(1)])
    ];
  } },
  // Una luna grande que abraza la foto por la izquierda, estrellas que cuelgan de hilos y un par de nubes de noche
  dark: { color: "#3e3168", oscuro: "#17102c", dibujo(c) {
    const [LUNA, LUNA_B, ORO, ORO_B] = ["#e9e0ff", "#6a5a98", "#ffdf6a", "#8a6410"];
    // Creciente: entre el círculo de fuera y otro corrido hacia arriba a la derecha
    const [desde, hasta] = [52, 246];
    const por = Array.from({ length: 40 }, (_, k) => k / 39);
    const luna = [
      ...por.map((t) => polar(c, 53 + 13.5 * Math.sin(Math.PI * t) ** 0.8, desde + (hasta - desde) * t)),
      ...por.slice().reverse().map((t) => polar(c, 53 - 8.5 * Math.sin(Math.PI * t) ** 0.8, desde + (hasta - desde) * t))
    ];
    const crater = (g, r, tam) => quieta(circulo(polar(c, r, g), tam, "#cbbdf0", "#a898d4", 0.9));
    const cuelga = (g, largo, tam) => {
      const [x, y] = polar(c, 54, g);
      return [quieta(trazo([[x, y], [x, y + largo - tam]], ORO_B, 1.1)), poligono(suave(estrellaEn([x, y + largo], tam, 0, 0.5), 1), ORO, ORO_B, 1.3)];
    };
    const nube = (x, y, e, lado) => {
      const bolas = [[-11, 2, 5], [-4, -2, 7], [4, -3, 6.6], [11, 1, 5], [0, 3, 5.4]].map(([a, b, r]) => [x + lado * a * e, y + b * e, r * e]);
      return [...masa(bolas.map(([a, b, r]) => bolita([a, b], r)), "#6a57a8", "#17102c", 1.5), ...costuraDeBolas(bolas, "#b4a2ea")];
    };
    return [
      arco(c, 53, 0, 360, "#17102c", 8.8), arco(c, 53, 0, 360, "#3e3168", 6),
      ...[[262, 2.8], [352, 3], [28, 2.6]].map(([g, r]) => { const p = polar(c, 53, g); return quieta(poligono(estrella4(0, r, r * 0.4).map(([x, y]) => [p[0] + x, p[1] + y]), "#ffffff", "#ffffff", 0.2)); }),
      ...alante([
        poligono(luna, LUNA, LUNA_B, 1.7), crater(150, 57, 4), crater(166, 49, 2.6), crater(124, 52, 3), crater(184, 58, 2.4), crater(106, 58, 2.2),
        ...cuelga(292, 20, 6.4), ...cuelga(314, 33, 8), ...cuelga(335, 8.6, 5),
        ...nube(c[0] + 45, c[1] + 40, 1.15, 1), ...nube(c[0] - 14, c[1] - 57, 0.86, -1)
      ])
    ];
  } },
  // Un engranaje macizo, de placas atornilladas, y Un engranaje macizo, de placas atornilladas (2026-12-17: sin la ruedecita de latón, pedido)
  steel: { color: "#aab6cc", oscuro: "#3a4458", dibujo(c) {
    const [ACERO, CLARO, BORDE] = ["#aab6cc", "#d6deec", "#3a4458"];
    const rueda = (p, dientes, dentro, fuera, medio, giro = 0) => Array.from({ length: dientes }, (_, k) => {
      const g = giro + (k * 360) / dientes;
      const [a, b] = [(360 / dientes) * 0.36, (360 / dientes) * 0.2];
      return [polar(p, dentro, g - a), polar(p, fuera, g - b), polar(p, fuera, g + b), polar(p, dentro, g + a)];
    }).flat().map((q) => q);
    const tornillo = (g, i) => {
      const p = polar(c, 52.4, g);
      return [poligono(Array.from({ length: 6 }, (_, k) => polar(p, 4, k * 60 + i * 17)), CLARO, BORDE, 1.2), quieta(trazo([polar(p, 2, i * 40), polar(p, 2, i * 40 + 180)], BORDE, 1.2))];
    };
    return [
      poligono(rueda(c, 14, 57, 66.5, 0, 6), CLARO, BORDE, 1.8),
      ...alante([
        arco(c, 52.4, 0, 360, BORDE, 13.4), arco(c, 52.4, 0, 360, ACERO, 10.4),
        ...Array.from({ length: 8 }, (_, k) => quieta(trazo([polar(c, 47, k * 45 + 22), polar(c, 57.6, k * 45 + 22)], BORDE, 1.5))),
        ...[200, 290].map((g) => quieta(arco(c, 55.2, g, g + 26, "#f2f6fc", 1.7))),
        ...[45, 90, 135, 180, 225, 270, 315, 0].flatMap(tornillo)
      ])
    ];
  } },
  // Alas de mariposa de verdad, con sus celdas y sus lunares, antenas rizadas y unos brillos
  fairy: { color: "#f49ac4", oscuro: "#8a2a64", dibujo(c) {
    const [ROSA, BORDE, CLARO, LILA, ORO] = ["#ff86ba", "#8a2a64", "#ffd3e6", "#c99cf6", "#ffe27a"];
    const ala = (lado) => {
      const E = 0.72; // de grandes (2026-12-17, pedido: más pequeñas, que quepan)
      const aqui = ([x, y]) => [c[0] + lado * (46 + (x - 46) * E), c[1] + y * E];
      const en = (puntos, vueltas = 2) => suave(puntos, vueltas).map(aqui);
      const lunar = (x, y, r, color = "#ffffff") => quieta(circulo(aqui([x, y]), r * E, color, color, 0.1));
      return [
        poligono(en([[46, 14], [66, 8], [80, 22], [78, 40], [66, 50], [62, 60], [52, 52], [40, 40]]), LILA, BORDE, 1.8),
        poligono(en([[52, 20], [64, 16], [72, 25], [70, 36], [60, 42], [50, 34]]), "#e8d0ff", BORDE, 1),
        poligono(en([[40, -34], [54, -56], [74, -62], [86, -50], [85, -30], [78, -14], [68, 4], [48, 12]]), ROSA, BORDE, 1.9),
        poligono(en([[53, -28], [61, -44], [71, -48], [76, -40], [72, -30], [60, -22]]), CLARO, BORDE, 1), poligono(en([[54, -16], [70, -22], [73, -14], [64, -2], [54, 2]]), CLARO, BORDE, 1),
        lunar(80.5, -46, 1.9), lunar(81, -37, 1.6), lunar(78.4, -27, 1.5), lunar(68.6, 46, 1.5), lunar(73, 37.5, 1.4), lunar(62.4, 29, 3.6, ORO), lunar(67, -38, 3, ORO)
      ];
    };
    const antena = (lado) => {
      const puntos = [[6, -54], ...curva([6, -54], [18, -69], [7, -67], 7), ...curva([18, -69], [20.6, -63.6], [24, -69], 4), ...curva([20.6, -63.6], [16.6, -65], [18.4, -62], 3)].map(([x, y]) => [c[0] + lado * x, c[1] + y]);
      return [quieta(trazo(puntos, BORDE, 4.6)), quieta(trazo(puntos, "#ffb6d6", 2.2))];
    };
    const brillo = (x, y, r) => quieta(poligono(Array.from({ length: 8 }, (_, k) => polar([c[0] + x, c[1] + y], k % 2 ? r * 0.34 : r, k * 45 - 90)), "#fff6c8", "#a87a1a", 0.9));
    return [
      ...ala(-1), ...ala(1), ...antena(-1), ...antena(1),
      ...banda(c, "#f49ac4", BORDE),
      ...alante([brillo(-38, 40, 5.4), brillo(42, -36, 5), brillo(-30, -46, 3.8)])
    ];
  } }
};

// El lienzo de cada uno (ancho, alto y el centro de la foto): lo justo para que quepa su dibujo
const LIENZO_TIPO = {
  normal: [152, 152, 76, 76], fire: [156, 156, 78, 78], water: [170, 170, 85, 85], electric: [184, 184, 92, 92], grass: [150, 150, 75, 75], ice: [148, 150, 74, 72],
  fighting: [160, 140, 70, 70], poison: [148, 162, 74, 74], flying: [170, 170, 85, 85], psychic: [140, 148, 70, 78], bug: [154, 154, 77, 82], rock: [154, 154, 77, 77],
  ghost: [172, 148, 86, 74], dragon: [176, 164, 88, 86], dark: [140, 148, 70, 74], steel: [154, 154, 74, 74], fairy: [154, 136, 77, 74]
};
const MARCOS_TIPO = Object.entries(TIPOS).map(([tipo, datos]) => {
  const [ancho, alto, cx, cy] = LIENZO_TIPO[tipo] || [140, 140, 70, 70];
  return { id: `tipo-${tipo}`, tipo, color: datos.color, oscuro: datos.oscuro, ancho, alto, cx, cy, formas: bordarTodo(datos.dibujo([cx, cy]), [cx, cy]) };
});

// Celestial y Demoníaco, bordados también (2026-11-27)
const bordado = (marco) => ({ ...marco, formas: bordarTodo(marco.formas, [marco.cx, marco.cy]) });
// Jungla y Llamarada (cada fotograma), también (2026-11-28)
// Los cinco de 2026-12-10 (Sakura, con su tira de pétalos aparte, como Escarcha)
const NUEVOS = [bordado(corona()), bordado(orbita()), bordado(espectro()), bordado(arcano())];
const SAKURA = (() => {
  const marco = sakura();
  return { ...marco, formas: bordarTodo(marco.formas, [marco.cx, marco.cy]), nieve: { ...marco.nieve, formas: bordarTodo(marco.nieve.formas, [marco.cx, marco.cy]) } };
})();
// Los tres de después: Tormenta (con sus rayos y su lluvia), Arrecife (con sus peces y sus burbujas) y Fuegos
// artificiales (en fotogramas, como Llamarada)
const conPartes = (marco, partes) => {
  const hecho = bordado(marco);
  for (const parte of partes) hecho[parte] = { ...marco[parte], formas: bordarTodo(marco[parte].formas, [marco.cx, marco.cy]) };
  return hecho;
};
// (los que se animan por dentro: cada grupo, bordado aparte)
const bordarGrupos = (parte, centro) => ({ ...parte, grupos: parte.grupos.map((grupo) => ({ ...grupo, formas: bordarTodo(grupo.formas, centro) })) });
const TORMENTA = (() => {
  const marco = conPartes(tormenta(), ["rayos"]);
  return { ...marco, lluvia: bordarGrupos(marco.lluvia, [marco.cx, marco.cy]) };
})();
const ARRECIFE = (() => {
  const marco = bordado(arrecife());
  return { ...marco, peces: { ...marco.peces, formas: bordarTodo(marco.peces.formas, [marco.peces.cx, marco.peces.cy]) }, burbujas: bordarGrupos(marco.burbujas, [marco.cx, marco.cy]) };
})();
const FUEGOS = (() => {
  const marco = bordado(fuegos());
  return { ...marco, estallidos: bordarGrupos(marco.estallidos, [marco.cx, marco.cy]) };
})();
// Los de 2026-12-16: Corona navideña (con sus luces) y Kraken y Gatito (dos partes que se animan por dentro); los que
// van enteros por delante de la foto, en un solo dibujo que se anima por dentro (¡Atrapado!, Ojo de buey y Vinilo); y
// los quietos, que van con los de tipo (mismo precio y mismo CSS, marcos-dibujo.css)
const NAVIDAD = bordado(navidad());
const enDosPartes = (marco) => {
  const centro = [marco.cx, marco.cy];
  return { ...marco, detras: bordarGrupos(marco.detras, centro), delante: bordarGrupos(marco.delante, centro) };
};
const KRAKEN = enDosPartes(kraken());
const GATITO = enDosPartes(gatito());
const PERRITO = enDosPartes(perrito());
const PANDA = enDosPartes(panda());
const DELANTEROS = [atrapado(), ojodebuey(), vinilo(), dragonEnroscado(), engranajes(), noria(), boladenieve(), calabaza(), ovni(), arcoiris(), latido(), chispazo(), noche(), astronauta(), ranita(), koi(), ditto(), panal(), auriculares(), heliolisk()].map((marco) => ({ ...bordarGrupos(marco, [marco.cx, marco.cy]), ...(marco.disco && { disco: bordarGrupos(marco.disco, [marco.disco.cx, marco.disco.cy]) }) }));
const QUIETOS = [bordado(rosquilla()), bordado(lacito()), bordado(girasol()), bordado(sandia()), bordado(huevofrito()), bordado(cactus())];
// (muestra: lo que mueve el CSS a esos grupos, p. ej. las cabinas de Noria, para verlos en su sitio; tenue: transparente;
// escondido: solo se ve un momento, p. ej. el párpado de Dragón)
const todasDe = (parte) => [...(parte.disco ? mover(todasDe(parte.disco), parte.cx - parte.disco.cx, parte.cy - parte.disco.cy) : []), ...deGrupos(parte)];
const deGrupos = (parte) => parte.grupos.filter((grupo) => !grupo.escondido)
  .flatMap((grupo) => (grupo.muestra ? mover(grupo.formas, ...grupo.muestra) : grupo.formas).map((forma) => (grupo.tenue ? { ...forma, tenue: true } : forma)));
const MARCOS = [bordado(jungla()), bordado(celestial()), bordado(demoniaco()), ...NUEVOS, SAKURA, TORMENTA, ARRECIFE, NAVIDAD, ...MARCOS_TIPO, ...QUIETOS];
const LLAMARADA = (() => {
  const marco = llamarada();
  return { ...marco, fotogramas: marco.fotogramas.map((formas) => bordarTodo(formas, [marco.cx, marco.cy])) };
})();
// Escarcha, también: los cristales y la nieve que cae (2026-11-28)
const ESCARCHA = (() => {
  const marco = escarcha();
  return { ...marco, formas: bordarTodo(marco.formas, [marco.cx, marco.cy]), nieve: { ...marco.nieve, formas: bordarTodo(marco.nieve.formas, [marco.cx, marco.cy]) } };
})();

// Lo que se sale del lienzo se cortaría: aviso
function limites(formas) {
  const caja = [Infinity, Infinity, -Infinity, -Infinity];
  const meter = (x, y, m) => {
    [caja[0], caja[1], caja[2], caja[3]] = [Math.min(caja[0], x - m), Math.min(caja[1], y - m), Math.max(caja[2], x + m), Math.max(caja[3], y + m)];
  };
  for (const forma of formas) {
    if (forma.elipse) {
      // (sin girar, cada radio por su lado)
      const [x, y, rx, ry, giro] = forma.elipse;
      const m = forma.grueso / 2;
      const [mx, my] = giro % 180 ? [Math.max(rx, ry), Math.max(rx, ry)] : [rx, ry];
      meter(x - mx, y - my, m);
      meter(x + mx, y + my, m);
    }
    else for (const [x, y] of forma.poligono || forma.trazo) meter(x, y, forma.grueso / 2);
  }
  return caja;
}
const conFotogramas = (marco, fotogramas) => fotogramas.map((formas) => ({ ...marco, formas }));
for (const marco of [...MARCOS, ...conFotogramas(LLAMARADA, LLAMARADA.fotogramas), FUEGOS, { ...FUEGOS, formas: todasDe(FUEGOS.estallidos) }, ESCARCHA,
  { ...TORMENTA, formas: TORMENTA.rayos.formas }, { ...ARRECIFE.peces, id: "arrecife-peces" }, { ...NAVIDAD, formas: todasDe(NAVIDAD.luces) },
  ...[KRAKEN, GATITO, PERRITO, PANDA].map((marco) => ({ ...marco, formas: [...todasDe(marco.detras), ...todasDe(marco.delante)] })), ...DELANTEROS.map((marco) => ({ ...marco, formas: todasDe(marco) }))]) {
  const [x0, y0, x1, y1] = limites(marco.formas);
  if (x0 < 0 || y0 < 0 || x1 > marco.ancho || y1 > marco.alto) console.warn(`¡${marco.id} se sale del lienzo! ${[x0, y0, x1, y1].map((v) => Math.round(v)).join(", ")} (lienzo ${marco.ancho}×${marco.alto})`);
}

// ---------- SVG ----------

const n = (v) => Math.round(v * 10) / 10;
// Los atributos de una costura de puntos, a su escala
const puntadasDe = (escala) => {
  const m = medidas(escala);
  return `stroke-width="${n(m.grueso * 100) / 100}" stroke-dasharray="${n(m.trazo)} ${n(m.hueco)}" stroke-linecap="round"`;
};

function svg(marco, delante = false) {
  // Los rellenos de hilo que hagan falta (uno por dirección de las puntadas, y el de nudos)
  const patrones = new Map();
  let recortes = 0;
  const patron = (bordado) => {
    const [color, fuerza] = hiloDe(bordado);
    const id = (bordado.nudos ? "nudos" : `hilo${bordado.giro}`) + (color === "#ffffff" ? "" : color.slice(1));
    if (!patrones.has(id)) {
      patrones.set(id, bordado.nudos
        ? `<pattern id="${id}" patternUnits="userSpaceOnUse" width="${NUDO.periodo}" height="${NUDO.periodo}"><circle cx="${NUDO.periodo / 2}" cy="${NUDO.periodo / 2}" r="${NUDO.r}" fill="${color}" fill-opacity="${fuerza.nudo}"/></pattern>`
        : `<pattern id="${id}" patternUnits="userSpaceOnUse" width="6" height="${HILO.periodo}" patternTransform="rotate(${bordado.giro})"><rect width="6" height="${HILO.grueso}" fill="${color}" fill-opacity="${fuerza.hilo}"/></pattern>`);
    }
    return id;
  };
  const pintar = (formas) => formas.filter((forma) => Boolean(forma.delante) === delante).map((forma) => {
    if (forma.elipse) {
      const [cx, cy, rx, ry, giro] = forma.elipse.map(n);
      const pieza = `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" transform="rotate(${giro} ${cx} ${cy})" fill="${forma.relleno}" stroke="${forma.borde}" stroke-width="${forma.grueso}"/>`;
      if (!forma.bordado) return pieza;
      // El hilo, solo dentro del borde; la costura, si cabe
      const m = forma.grueso / 2;
      const hilo = `<ellipse cx="${cx}" cy="${cy}" rx="${n(rx - m)}" ry="${n(ry - m)}" transform="rotate(${giro} ${cx} ${cy})" fill="url(#${patron(forma.bordado)})"/>`;
      const d = medidas(forma.bordado.escala).dentro;
      const costura = forma.bordado.costura
        ? `<ellipse cx="${cx}" cy="${cy}" rx="${n(rx - d)}" ry="${n(ry - d)}" transform="rotate(${giro} ${cx} ${cy})" fill="none" stroke="${forma.bordado.costura}" ${puntadasDe(forma.bordado.escala)}/>`
        : "";
      return pieza + hilo + costura;
    }
    const puntosDe = (lista) => lista.map(([x, y]) => `${n(x)},${n(y)}`).join(" ");
    const puntadas = puntadasDe(forma.bordado?.escala || 1);
    if (forma.poligono) {
      const puntos = puntosDe(forma.poligono);
      if (!forma.bordado) return `<polygon points="${puntos}" fill="${forma.relleno}" stroke="${forma.borde}" stroke-width="${forma.grueso}" stroke-linejoin="round"/>`;
      // Bordado: el relleno, el hilo, la costura (recortada a la pieza) y el borde encima de todo
      // (la forma, una sola vez en <defs>, y las capas con <use>: así no se repiten sus puntos)
      const id = `p${++recortes}`;
      let costura = "";
      if (forma.bordado.costura) {
        costura = `<clipPath id="c${id}"><use href="#${id}"/></clipPath><polygon points="${puntosDe(forma.bordado.costuraPuntos)}" clip-path="url(#c${id})" fill="none" stroke="${forma.bordado.costura}" ${puntadas} stroke-linejoin="round"/>`;
      }
      return `<defs><polygon id="${id}" points="${puntos}"/></defs><use href="#${id}" fill="${forma.relleno}"/><use href="#${id}" fill="url(#${patron(forma.bordado)})"/>${costura}`
        + `<use href="#${id}" fill="none" stroke="${forma.borde}" stroke-width="${forma.grueso}" stroke-linejoin="round"/>`;
    }
    const puntos = puntosDe(forma.trazo);
    // (los de puntos: una costura suelta, como la de las nubes)
    if (forma.discontinuo) return `<polyline points="${puntos}" fill="none" stroke="${forma.color}" ${puntadas} stroke-linejoin="round"/>`;
    const linea = `<polyline points="${puntos}" fill="none" stroke="${forma.color}" stroke-width="${forma.grueso}" stroke-linecap="round" stroke-linejoin="round"/>`;
    if (!forma.bordado) return linea;
    // Bordado: el hilo por encima del mismo trazo y, si es ancho, la costura por el medio
    return linea + `<polyline points="${puntos}" fill="none" stroke="url(#${patron(forma.bordado)})" stroke-width="${forma.grueso}" stroke-linecap="round" stroke-linejoin="round"/>`
      + (forma.bordado.costura ? `<polyline points="${puntos}" fill="none" stroke="${forma.bordado.costura}" ${puntadas} stroke-linejoin="round"/>` : "");
  }).join("");
  // Una tira de fotogramas (Llamarada): cada uno en su <g> movido, no con los puntos movidos, para que
  // el hilo quede en el mismo sitio de la pieza en todos (si no, las rayas saltarían al animarse)
  // Unos grupos que se animan por dentro (con su clase y su style; el CSS, en marco.css): las gotas de
  // Tormenta, las burbujas de Arrecife y los fuegos de Noche de fuegos (2026-12-10)
  const partes = marco.tira
    ? marco.tira.map((formas, k) => `<g transform="translate(${k * marco.anchoFotograma} 0)">${pintar(formas)}</g>`)
    : marco.grupos
      ? marco.grupos.map((grupo) => `<g class="${grupo.clase}" style="${grupo.estilo}">${pintar(grupo.formas)}</g>`)
      : [pintar(marco.formas)];
  const defs = patrones.size ? `<defs>${[...patrones.values()].join("")}</defs>` : "";
  const estilo = marco.css ? `<style>${marco.css}</style>` : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${marco.ancho} ${marco.alto}">${estilo}${defs}${partes.join("")}</svg>\n`;
}

const pct = (v) => `${n(v)}%`;
mkdirSync(CARPETA, { recursive: true });
const tieneDelante = (marco) => marco.formas.some((forma) => forma.delante);
for (const marco of MARCOS) {
  writeFileSync(join(CARPETA, `${marco.id}.svg`), svg(marco));
  if (tieneDelante(marco)) writeFileSync(join(CARPETA, `${marco.id}-delante.svg`), svg(marco, true));
}
// Llamarada: los fotogramas en una tira; Escarcha: el dibujo y la tira de nieve
writeFileSync(join(CARPETA, "llamarada.svg"), svg({ ancho: LLAMARADA.ancho * LLAMARADA.fotogramas.length, alto: LLAMARADA.alto, anchoFotograma: LLAMARADA.ancho, tira: LLAMARADA.fotogramas }));
writeFileSync(join(CARPETA, "escarcha.svg"), svg(ESCARCHA));
writeFileSync(join(CARPETA, "escarcha-nieve.svg"), svg(ESCARCHA.nieve));
writeFileSync(join(CARPETA, "sakura-petalos.svg"), svg(SAKURA.nieve));
writeFileSync(join(CARPETA, "tormenta-rayos.svg"), svg(TORMENTA.rayos));
writeFileSync(join(CARPETA, "tormenta-lluvia.svg"), svg(TORMENTA.lluvia));
writeFileSync(join(CARPETA, "arrecife-peces.svg"), svg(ARRECIFE.peces));
writeFileSync(join(CARPETA, "arrecife-burbujas.svg"), svg(ARRECIFE.burbujas));
writeFileSync(join(CARPETA, "fuegos.svg"), svg(FUEGOS));
writeFileSync(join(CARPETA, "fuegos-estallidos.svg"), svg(FUEGOS.estallidos));
writeFileSync(join(CARPETA, "navidad-luces.svg"), svg(NAVIDAD.luces));
for (const marco of [KRAKEN, GATITO, PERRITO, PANDA]) {
  writeFileSync(join(CARPETA, `${marco.id}.svg`), svg(marco.detras));
  writeFileSync(join(CARPETA, `${marco.id}-delante.svg`), svg(marco.delante));
}
for (const marco of DELANTEROS) {
  writeFileSync(join(CARPETA, `${marco.id}.svg`), svg(marco));
  if (marco.disco) writeFileSync(join(CARPETA, `${marco.disco.id}.svg`), svg(marco.disco));
}
ponerQuietos(CARPETA); // (los animados, también con su versión quieta: «#quieto»)
for (const marco of [...DELANTEROS, GATITO, PERRITO, PANDA, NAVIDAD, KRAKEN, jungla(), celestial(), demoniaco(), LLAMARADA, ESCARCHA, ...NUEVOS, SAKURA, TORMENTA, ARRECIFE, { ...ARRECIFE.peces, id: "arrecife-peces" }, FUEGOS]) {
  console.log(`marco-${marco.id}: width ${pct(marco.ancho)}; height ${pct(marco.alto)}; left ${pct(-(marco.cx - 50))}; top ${pct(-(marco.cy - 50))}`);
}

// El CSS de los de tipo (los de Jungla y Celestial, que se mueven, están a mano en css/juegos.css)
const css = [`/* Los marcos quietos con dibujo: los de tipo, Rosquilla, Lacito, Girasol, Sandía, Huevo frito y Panda (los de la Tienda; js/comun/fichas.js, MARCOS).
   GENERADO por herramientas/generar-marcos.mjs: no se toca a mano, se cambia allí y se vuelve a
   ejecutar. El dibujo (img/marcos/tipo-*.svg) va en un ::after DETRÁS de la foto, como en Jungla y
   Celestial; la foto deja de recortar y se redondea la imagen. En las fotos que son un <img> suelto
   (chat, barra lateral) no hay ::after: ahí queda el aro del color del tipo. */

.con-marco.marco-dibujo {
  position: relative;
  overflow: visible !important;
  isolation: isolate;
}

.con-marco.marco-dibujo > * {
  border-radius: 50%;
}

.con-marco.marco-dibujo::after {
  content: "";
  position: absolute;
  z-index: -1;
  pointer-events: none;
  background: center / 100% 100% no-repeat;
}
`];
for (const marco of [...MARCOS_TIPO, ...QUIETOS]) {
  css.push(`.con-marco.marco-${marco.id} {
  border-color: ${marco.color} !important;
  box-shadow: ${marco.oscuro ? `0 0 0 calc(var(--g) * 2) ${marco.oscuro}` : "none"};
}

.con-marco.marco-${marco.id}::after {
  left: ${pct(-(marco.cx - 50))};
  top: ${pct(-(marco.cy - 50))};
  width: ${pct(marco.ancho)};
  height: ${pct(marco.alto)};
  background-image: url("../img/marcos/${marco.id}.svg");
}
`);
  // Lo de delante, en un ::before ENCIMA de la foto (en algunas fotos el ::before enseñaba la
  // inicial cuando la imagen no carga: con estos marcos, esa inicial no sale)
  if (tieneDelante(marco)) {
    css.push(`.con-marco.marco-${marco.id}::before {
  content: "";
  position: absolute;
  z-index: 1;
  inset: auto;
  left: ${pct(-(marco.cx - 50))};
  top: ${pct(-(marco.cy - 50))};
  width: ${pct(marco.ancho)};
  height: ${pct(marco.alto)};
  background: url("../img/marcos/${marco.id}-delante.svg") center / 100% 100% no-repeat;
  pointer-events: none;
}
`);
  }
}
const ARCHIVO_CSS = fileURLToPath(new URL("../css/marcos-dibujo.css", import.meta.url));
writeFileSync(ARCHIVO_CSS, css.join("\n"));
console.log(`CSS en ${ARCHIVO_CSS}`);

// ---------- La muestra ----------

const rgb = (hex) => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];

function dentroDe(puntos, x, y) {
  let dentro = false;
  for (let i = 0, j = puntos.length - 1; i < puntos.length; j = i++) {
    const [[xi, yi], [xj, yj]] = [puntos[i], puntos[j]];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) dentro = !dentro;
  }
  return dentro;
}

function cercaDe(puntos, x, y, r, cerrado = false) {
  const lista = cerrado ? [...puntos, puntos[0]] : puntos;
  for (let i = 1; i < lista.length; i++) {
    const [[x1, y1], [x2, y2]] = [lista[i - 1], lista[i]];
    const largo = (x2 - x1) ** 2 + (y2 - y1) ** 2 || 1;
    const t = Math.max(0, Math.min(1, ((x - x1) * (x2 - x1) + (y - y1) * (y2 - y1)) / largo));
    if ((x - x1 - t * (x2 - x1)) ** 2 + (y - y1 - t * (y2 - y1)) ** 2 <= r * r) return true;
  }
  return false;
}

function colorEn(forma, x, y) {
  if (forma.elipse) {
    const [cx, cy, rx, ry, giro] = forma.elipse;
    const g = rad(giro);
    const [dx, dy] = [x - cx, y - cy];
    const lx = dx * Math.cos(g) + dy * Math.sin(g);
    const ly = -dx * Math.sin(g) + dy * Math.cos(g);
    const dentro = (mas) => (lx / (rx + mas)) ** 2 + (ly / (ry + mas)) ** 2 <= 1;
    if (!dentro(forma.grueso / 2)) return null;
    if (!dentro(-forma.grueso / 2)) return forma.borde;
    if (!forma.bordado) return forma.relleno;
    // Bordada: la costura (si cabe), y si no el hilo encima del relleno (como en svg)
    const { dentro: d, grueso } = medidas(forma.bordado.escala);
    if (forma.bordado.costura && dentro(-d + grueso / 2) && !dentro(-d - grueso / 2)) {
      const largo = Math.atan2(ly / (ry - d), lx / (rx - d)) * ((rx + ry) / 2 - d);
      if (puntada(largo, forma.bordado.escala)) return forma.bordado.costura;
    }
    return hiloEn(forma.bordado, forma.relleno, x, y);
  }
  if (forma.poligono) {
    if (cercaDe(forma.poligono, x, y, forma.grueso / 2, true)) return forma.borde;
    if (!dentroDe(forma.poligono, x, y)) return null;
    if (!forma.bordado) return forma.relleno;
    if (forma.bordado.costura) {
      const largo = posicionEn(forma.bordado.costuraPuntos, x, y, medidas(forma.bordado.escala).grueso / 2, true);
      if (largo !== null && puntada(largo, forma.bordado.escala)) return forma.bordado.costura;
    }
    return hiloEn(forma.bordado, forma.relleno, x, y);
  }
  if (forma.discontinuo) {
    const largo = posicionEn(forma.trazo, x, y, forma.grueso / 2);
    return largo !== null && puntada(largo) ? forma.color : null;
  }
  if (!cercaDe(forma.trazo, x, y, forma.grueso / 2)) return null;
  if (!forma.bordado) return forma.color;
  if (forma.bordado.costura) {
    const largo = posicionEn(forma.trazo, x, y, COSTURA.grueso / 2);
    if (largo !== null && puntada(largo)) return forma.bordado.costura;
  }
  return hiloEn(forma.bordado, forma.color, x, y);
}

// Bordados, en la muestra: si en ese punto de la costura hay puntada (y no hueco), y el hilo o los nudos
const puntada = (largo, escala = 1) => {
  const { trazo, hueco } = medidas(escala);
  const p = trazo + hueco;
  return ((largo % p) + p) % p < trazo;
};
function hiloEn(bordado, color, x, y) {
  const resto = (v, p) => ((v % p) + p) % p;
  const [hilo, fuerza] = hiloDe(bordado);
  if (bordado.nudos) {
    const p = NUDO.periodo;
    return Math.hypot(resto(x, p) - p / 2, resto(y, p) - p / 2) <= NUDO.r ? mezcla(color, hilo, fuerza.nudo) : color;
  }
  const g = rad(bordado.giro);
  return resto(-x * Math.sin(g) + y * Math.cos(g), HILO.periodo) < HILO.grueso ? mezcla(color, hilo, fuerza.hilo) : color;
}
// Si (x, y) está a menos de r de la línea, a qué largo de ella (desde su primer punto); si no, null
function posicionEn(puntos, x, y, r, cerrado = false) {
  const lista = cerrado ? [...puntos, puntos[0]] : puntos;
  let recorrido = 0;
  for (let i = 1; i < lista.length; i++) {
    const [[x1, y1], [x2, y2]] = [lista[i - 1], lista[i]];
    const largo = Math.hypot(x2 - x1, y2 - y1) || 1e-9;
    const t = Math.max(0, Math.min(1, ((x - x1) * (x2 - x1) + (y - y1) * (y2 - y1)) / (largo * largo)));
    if ((x - x1 - t * (x2 - x1)) ** 2 + (y - y1 - t * (y2 - y1)) ** 2 <= r * r) return recorrido + t * largo;
    recorrido += largo;
  }
  return null;
}

// Lo que se ve en un punto, de abajo arriba como en la web: el aro del CSS (el borde de la foto y su
// sombra, que se pintan DEBAJO del ::after: aquí, con los gruesos de la Tienda, 3px y 2px en una foto
// de 48px), el dibujo de detrás, la foto y lo de delante
const ARO_CSS = {
  jungla: ["#3f8f3a", "#24581f"], celestial: ["#fff3c4", "#d8b04a"], demoniaco: ["#ff6a3d", "#5a0a12"], llamarada: ["#ffb347", "#c2321b"], escarcha: ["#bfefff", "#3a8ab8"],
  corona: ["#f2c230", "#8a6a12"], sakura: ["#ffc4d8", "#c2547a"], orbita: ["#4b3d8f", "#14183a"], espectro: ["#8a4fe0", "#2a1240"], arcano: ["#6a4ae0", "#2a1a6a"],
  tormenta: ["#5a6a9a", "#1c2240"], arrecife: ["#2fb8c8", "#0e4a6a"], fuegos: ["#3a3f8f", "#141838"],
  atrapado: ["#34313c", "#121016"], navidad: ["#2a8040", "#0f3d1c"], kraken: ["#5a3a8a", "#231038"],
  gatito: ["#f4a552", "#8a4514"], perrito: ["#fff3df"], panda: ["#fbf8f2"], ojodebuey: ["#dca640", "#6a4510"], vinilo: ["#26212d", "#0b090d"],
  dragonoriental: ["#2aa884"], engranajes: ["#6a4510"], noria: ["#f2506a"],
  boladenieve: ["#cdeeff"], calabaza: ["#ef7d1a"], ovni: ["#3b3478"],
  arcoiris: ["#8ed4ff"], latido: ["#ff5a86"], chispazo: ["#2f3a86"],
  noche: ["#2450a4"], astronauta: ["#f4f6fb"], ranita: ["#62c04a"], koi: ["#2a93bd"], ditto: ["#c9b0e4"], panal: ["#f2a42a"], auriculares: ["#3a2a78"],
  heliolisk: ["#55545c"]
};
const [BORDE_CSS, SOMBRA_CSS] = [6, 4];
function colorDe(marco, x, y, fondo) {
  let color = fondo;
  const [borde, sombra] = marco.color ? [marco.color, marco.oscuro] : ARO_CSS[marco.id.replace(/-\d+$/, "")] || [];
  const r = Math.hypot(x - marco.cx, y - marco.cy);
  if (borde && r <= 50 + BORDE_CSS) color = borde;
  else if (sombra && r <= 50 + BORDE_CSS + SOMBRA_CSS) color = sombra;
  for (const forma of marco.formas) if (!forma.delante) color = colorEn(forma, x, y) || color;
  if (r <= 50) color = "#7a7a88"; // la foto, encima
  for (const forma of marco.formas) {
    const pinta = forma.delante && colorEn(forma, x, y);
    if (pinta) color = forma.tenue ? mezcla(color, pinta, 0.3) : pinta;
  }
  return color;
}

// Una rejilla de 5 por fila sobre el color de las tarjetas del tema Atardecer: a ×2
// (muestra-marcos.png) y a su tamaño en la Tienda, sobre las tarjetas de Atardecer y de Claro
// (muestra-marcos-real.png, con cada píxel de 4×4 puntos). Con un tercer argumento (ids separados por
// comas, p. ej. tipo-rock,tipo-ground), solo esos.
const carpetaMuestra = process.argv[2];
if (carpetaMuestra) {
  // Llamarada, cada fotograma; Escarcha, con la nieve por encima (como en el CSS)
  const todos = [
    ...MARCOS,
    ...LLAMARADA.fotogramas.map((formas, k) => ({ ...LLAMARADA, id: `llamarada-${k}`, formas })),
    { ...ESCARCHA, formas: [...ESCARCHA.formas, ...ESCARCHA.nieve.formas, ...mover(ESCARCHA.nieve.formas, 0, ESCARCHA.nieve.alto)] },
    // Tormenta, con la lluvia y los rayos; Arrecife, con las burbujas y los peces (su lienzo, centrado en la foto)
    { ...TORMENTA, id: "tormenta-con-rayos", formas: [...todasDe(TORMENTA.lluvia), ...TORMENTA.formas, ...TORMENTA.rayos.formas.map((forma) => ({ ...forma, delante: true }))] },
    { ...ARRECIFE, id: "arrecife-con-peces", formas: [...ARRECIFE.formas, ...todasDe(ARRECIFE.burbujas), ...mover(ARRECIFE.peces.formas, ARRECIFE.cx - 90, ARRECIFE.cy - 90).map((forma) => ({ ...forma, delante: true }))] },
    { ...FUEGOS, id: "fuegos-grande", formas: [...FUEGOS.formas, ...FUEGOS.estallidos.grupos.filter((grupo) => grupo.clase === "estallido").flatMap((grupo) => grupo.formas)] },
    // Corona navideña, con las luces; Kraken y Gatito, enteros; y los que van por delante (el agua de Ojo de buey, opaca)
    { ...NAVIDAD, id: "navidad-con-luces", formas: [...NAVIDAD.formas, ...todasDe(NAVIDAD.luces)] },
    ...[KRAKEN, GATITO, PERRITO, PANDA].map((marco) => ({ ...marco, formas: [...todasDe(marco.detras), ...alante(todasDe(marco.delante))] })),
    ...DELANTEROS.map((marco) => ({ ...marco, formas: alante(todasDe(marco)) }))
  ];
  const lista = process.argv[3] ? todos.filter((marco) => process.argv[3].split(",").some((id) => marco.id.startsWith(id))) : todos;
  const CELDA = 180;
  const rejilla = (escala, puntos, fondos, archivo) => {
    const POR_FILA = Math.min(5, lista.length);
    const lado = Math.round(CELDA * escala);
    const anchoTotal = lado * POR_FILA * fondos.length;
    const altoTotal = lado * Math.ceil(lista.length / POR_FILA);
    const datos = new Uint8Array(anchoTotal * altoTotal * 4);
    fondos.forEach((fondo, f) => lista.forEach((marco, k) => {
      const [x0, y0] = [(f * POR_FILA + (k % POR_FILA)) * lado, Math.floor(k / POR_FILA) * lado];
      const [ox, oy] = [(CELDA - marco.ancho) / 2, (CELDA - marco.alto) / 2];
      for (let py = 0; py < lado; py++) {
        for (let px = 0; px < lado; px++) {
          const suma = [0, 0, 0];
          for (let sy = 0; sy < puntos; sy++) {
            for (let sx = 0; sx < puntos; sx++) {
              const [x, y] = [(px + (sx + 0.5) / puntos) / escala - ox, (py + (sy + 0.5) / puntos) / escala - oy];
              rgb(colorDe(marco, x, y, fondo)).forEach((v, i) => { suma[i] += v; });
            }
          }
          datos.set([...suma.map((v) => Math.round(v / (puntos * puntos))), 255], ((y0 + py) * anchoTotal + x0 + px) * 4);
        }
      }
    }));
    writeFileSync(join(carpetaMuestra, archivo), png(anchoTotal, altoTotal, datos));
    console.log(`Muestra en ${join(carpetaMuestra, archivo)}`);
  };
  rejilla(Number(process.argv[4]) || 2, 1, ["#32302f"], "muestra-marcos.png");
  // (a otra escala, para mirar un detalle: solo esa)
  if (!process.argv[4]) rejilla(0.48, 4, ["#32302f", "#f3eee4"], "muestra-marcos-real.png");
}
