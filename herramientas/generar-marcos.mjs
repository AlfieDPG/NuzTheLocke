// Dibuja los marcos de la foto que llevan un dibujo: los animados Jungla (una corona de hojas con
// lianas que cuelgan), Celestial (dos alas), Llamarada (un anillo de fuego, en cuatro fotogramas) y
// Escarcha (cristales de hielo y una tira de nieve), y los 18 de tipo de la Tienda (burbujas, llamas,
// una herradura...). Los guarda en img/marcos/<id>.svg (y <id>-delante.svg, lo que va encima de la
// foto). El CSS de los animados está a mano en css/juegos.css; el de los de tipo lo escribe este
// script en css/marcos-dibujo.css.
//
//   node herramientas/generar-marcos.mjs [carpeta-para-la-muestra] [ids,separados,por,comas]
//
// Cada marco es una lista de formas (elipses, polígonos y trazos) en un lienzo donde la foto es un
// círculo de radio 50. Con esa misma lista se escribe el SVG y, con una carpeta, unas muestras en PNG
// (con una foto gris encima y el aro del CSS debajo, como en la web) para mirarlos sin navegador.
// Todo dibujado por código: nada de imágenes de otros ni de IA.
//
// ESTILO DE TODOS (el de Celestial): colores lisos, sin brillos, sombras ni dos tonos para dar volumen;
// cada pieza con su borde del mismo color pero más oscuro.
//
// Para el CSS: el dibujo va en un ::after que mide ancho% × alto% de la foto (la foto mide 100) y
// se coloca con left = -(cx - 50)% y top = -(cy - 50)%. El script lo escribe al terminar.

import { writeFileSync, mkdirSync } from "node:fs";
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
  const formas = [arco(c, 53, 0, 360, "#0e4a6a", 8.5), arco(c, 53, 0, 360, "#2fb8c8", 5.5)];
  // La arena
  formas.push(poligono([[18, 159], ...curva([18, 159], [90, 139], [42, 140], 8), ...curva([90, 139], [162, 159], [138, 140], 8)], "#f0d890", "#b89a50", 1.4));
  // Algas: un trazo que ondea hacia arriba (oscuro debajo y claro encima, como la rama de Sakura)
  const alga = ([x, y], largo, lado) => {
    const puntos = alisar(Array.from({ length: 7 }, (_, k) => [x + (k % 2 ? 5 : -5) * lado * (k ? 1 : 0), y - (k * largo) / 6]), 2);
    return [trazo(puntos, "#1f6a2a", 5.5), trazo(puntos, "#4ec25a", 3)];
  };
  formas.push(...alga([30, 152], 42, 1), ...alga([41, 156], 28, -1), ...alga([152, 151], 38, -1), ...alga([162, 156], 24, 1));
  // El coral (abajo a la derecha, junto a la foto): un tronco con ramas
  const rama = (puntos) => [trazo(puntos, "#a8304a", 6.5), trazo(puntos, "#ff7a8a", 3.8)];
  formas.push(
    ...rama([[130, 156], [130, 147], [137, 135]]),
    ...rama([[130, 152], [121, 143], [119, 134]]),
    ...rama([[131, 149], [141, 143], [146, 134]]),
    ...rama([[121, 143], [113, 139]])
  );
  for (const p of [[137, 135], [119, 134], [146, 134], [113, 139]]) formas.push(circulo(p, 2.6, "#ffb0bc", "#a8304a", 0.9));
  // La anémona (abajo a la izquierda): la base y sus tentáculos
  for (const g of [200, 225, 250, 275, 300, 325]) {
    const puntos = alisar([polar([58, 152], 4, g), polar([58, 152], 9, g - 8), polar([58, 152], 13, g + 4)], 2);
    formas.push(trazo(puntos, "#8a3aa8", 4), trazo(puntos, "#d07ae8", 2));
  }
  formas.push(elipse(58, 154, 9, 5, 0, "#b05ad0", "#6a2a88", 1.3));
  // La estrella de mar (abajo, en medio)
  const estrella = Array.from({ length: 10 }, (_, k) => polar([100, 150], k % 2 ? 3.6 : 8.4, -90 + k * 36 + 10));
  formas.push(poligono(estrella, "#ff9a3a", "#b8501a", 1.3));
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
  normal: { color: "#a8a77a", oscuro: "#5e5d40", dibujo(c) {
    return [...banda(c, "#c8c6a0", "#5e5d40"), ...[0, 45, 90, 135, 180, 225, 270, 315].map((g, i) => poligono(enAro(c, 55, g, estrella4(-5, i % 2 ? 5 : 8, i % 2 ? 1.8 : 2.6)), "#fff8d8", "#7a7850", 1.2))];
  } },
  fire: { color: "#ee8130", oscuro: "#8a3410", dibujo(c) {
    const llama = (alto, ancho) => [[-ancho, 2], [-ancho * 0.9, -alto * 0.45], [-ancho * 0.3, -alto * 0.75], [0, -alto], [ancho * 0.35, -alto * 0.7], [ancho * 0.9, -alto * 0.4], [ancho, 2]];
    const formas = [];
    Array.from({ length: 15 }, (_, i) => i * 24 + 6).forEach((g, i) => {
      const alto = i % 2 ? 11 : 17;
      formas.push(poligono(enAro(c, 54, g, llama(alto, 6)), "#f08030", "#a83010", 1.2));
      formas.push(poligono(enAro(c, 54, g, llama(alto * 0.6, 3.2)), "#ffd040", "#c99a10", 1));
    });
    return [...formas, ...banda(c, "#ee8130", "#8a3410")];
  } },
  water: { color: "#6390f0", oscuro: "#2a50a8", dibujo(c) {
    const burbujas = [[66, 208, 8], [76, 234, 5], [68, 300, 6.5], [63, 332, 4.5], [72, 18, 6], [67, 150, 7.5], [75, 118, 4.5], [63, 64, 5], [78, 272, 3.5]];
    return [
      arco(c, 53, 0, 360, "#2a70c0", 9), arco(c, 53, 0, 360, "#9ad8f8", 6),
      ...burbujas.map(([r, g, tam]) => circulo(polar(c, r, g), tam, "#d8f0ff", "#4a90d0", 1.2))
    ];
  } },
  // Diez relámpagos alrededor, con su zigzag de siempre (ancho junto al aro y en punta hacia fuera),
  // grandes y pequeños alternados y un poco torcidos
  electric: { color: "#f7d02c", oscuro: "#8a6a00", dibujo(c) {
    const RAYO = [[-2, 2], [8, 2], [2, -12], [8, -12], [-6, -32], [-2, -16], [-8, -16]];
    const rayos = Array.from({ length: 10 }, (_, i) => {
      const [escala, inclina] = [i % 2 ? 0.8 : 1.1, i % 2 ? -10 : 10];
      const pon = (puntos) => enAro(c, 52, 270 + i * 36, girar(puntos.map(([x, y]) => [x * escala, y * escala]), inclina));
      return [poligono(pon(RAYO), "#fff060", "#a88a00", 1.6)];
    });
    return [...rayos.flat(), ...banda(c, "#f7d02c", "#8a6a00")];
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
  ice: { color: "#96d9d6", oscuro: "#3a8a90", dibujo(c) {
    const pincho = (largo) => [[-3, 1], [0, -largo], [3, 1], [0, 3]];
    const formas = [0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((g, i) => poligono(enAro(c, 53, g, pincho(i % 2 ? 9 : 15)), "#e8fbff", "#4ab0c8", 1.1));
    const copo = polar(c, 66, 40);
    const brazos = [0, 60, 120].map((g) => [polar(copo, 5, g), polar(copo, 5, g + 180)]);
    formas.push(...brazos.map((brazo) => trazo(brazo, "#4ab0c8", 3)), ...brazos.map((brazo) => trazo(brazo, "#ffffff", 1.5)));
    return [...formas, ...banda(c, "#96d9d6", "#3a8a90")];
  } },
  fighting: { color: "#c22e28", oscuro: "#6a1410", dibujo(c) {
    // Los bordes de la cinta se curvan hacia abajo por los lados, como si rodeara la cabeza
    const borde = (y0) => {
      const puntos = [];
      for (let x = -56; x <= 56; x += 4) {
        const y = y0 + 0.006 * x * x;
        if (Math.hypot(x, y - c[1]) <= 55) puntos.push([c[0] + x, y]);
      }
      return puntos;
    };
    const arriba = borde(c[1] - 40);
    const abajo = borde(c[1] - 28);
    const nudo = [arriba[arriba.length - 1][0] - 1, (arriba[arriba.length - 1][1] + abajo[abajo.length - 1][1]) / 2];
    const mas = ([x, y]) => [nudo[0] + x, nudo[1] + y];
    return [
      ...banda(c, "#c22e28", "#6a1410"),
      ...alante([
        poligono([...arriba, ...abajo.reverse()], "#e2382f", "#6a1410", 1.4),
        poligono([mas([1, -4]), mas([14, -3]), mas([26, 2]), mas([25, 9]), mas([13, 5]), mas([0, 4])], "#e83a32", "#6a1410", 1.3),
        poligono([mas([-1, 2]), mas([8, 12]), mas([17, 22]), mas([11, 26]), mas([3, 15]), mas([-4, 5])], "#d83028", "#6a1410", 1.3),
        circulo(nudo, 5.5, "#c22e28", "#6a1410", 1.3)
      ])
    ];
  } },
  poison: { color: "#a33ea1", oscuro: "#5a1a58", dibujo(c) {
    const formas = [];
    for (const [g, largo] of [[60, 9], [80, 15], [99, 7], [117, 12]]) {
      formas.push(poligono([polar(c, 52, g - 4), polar(c, 52 + largo, g - 1.8), polar(c, 52 + largo, g + 1.8), polar(c, 52, g + 4)], "#c870c8", "#5a1a58", 1.1));
      formas.push(circulo(polar(c, 56 + largo, g), 4.6, "#c870c8", "#5a1a58", 1.2));
    }
    for (const [r, g, tam] of [[62, 220, 3.5], [67, 250, 2.2], [61, 300, 2.8], [68, 320, 2]]) formas.push(circulo(polar(c, r, g), tam, "#d898d8", "#5a1a58", 1));
    return [...formas, ...banda(c, "#a33ea1", "#5a1a58")];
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
  // Compacto: la gema arriba, medio metida en la foto, y dos vueltas de ondas pegadas al aro (cortas, con
  // huecos, la de fuera desfasada), sin pasar de la gema
  psychic: { color: "#f95587", oscuro: "#8a1a40", dibujo(c) {
    const gema = [[c[0], c[1] - 63], [c[0] + 8, c[1] - 51], [c[0], c[1] - 39], [c[0] - 8, c[1] - 51]];
    // Simétricas: las de dentro, a cada 45° (menos arriba, donde va la gema); las de fuera, entre ellas
    const ondas = [
      ...[-45, 0, 45, 90, 135, 180, 225].map((g) => [60.5, g - 15, g + 15, "#ff7aa8"]),
      ...[-22.5, 22.5, 67.5, 112.5, 157.5, 202.5].map((g) => [66.5, g - 10, g + 10, "#ffb4cf"])
    ];
    return [
      ...ondas.map(([r, de, a]) => arco(c, r, de, a, "#b02a50", 5)),
      ...ondas.map(([r, de, a, color]) => arco(c, r, de, a, color, 2.8)),
      ...banda(c, "#f95587", "#8a1a40"),
      ...alante([poligono(gema, "#ff5c7a", "#b02a50", 1.5)])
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
  // Una sábana de fantasma (la foto, su cara) con los bajos en ondas y dos brazos sencillos (dos
  // cilindros) levantados, como dando un susto
  ghost: { color: "#735797", oscuro: "#3e2a58", dibujo(c) {
    const puntos = [];
    for (let g = 180; g <= 360; g += 8) puntos.push(polar(c, 60, g));
    const [derecha, izquierda, abajo] = [c[0] + 60, c[0] - 60, c[1] + 60];
    puntos.push([derecha, abajo]);
    for (let x = derecha; x >= izquierda; x -= 2) puntos.push([x, abajo + 9 * Math.abs(Math.sin((Math.PI * (derecha - x)) / 30))]);
    puntos.push([izquierda, abajo]);
    const brazo = (lado) => [
      capsula([c[0] + lado * 50, c[1] + 16], [c[0] + lado * 72, c[1] - 13], 8, "#8a6aae", "#4e3670", 1.8)
    ];
    return [
      ...brazo(-1), ...brazo(1),
      poligono(puntos, "#8a6aae", "#4e3670", 1.8),
      arco(c, 53, 0, 360, "#735797", 4.5)
    ];
  } },
  // Compacto: dos cuernos de hueso arriba, que salen del aro y se curvan hacia fuera, y por los lados y
  // abajo una cresta de púas (detrás del aro: solo asoma la punta)
  dragon: { color: "#6f35fc", oscuro: "#3a1a8a", dibujo(c) {
    const [HUESO, BORDE_HUESO] = ["#f2e6c8", "#a8957a"];
    const cuerno = (g, lado) => {
      // Sale hacia arriba, ancho, y se curva hacia fuera hasta la punta
      const [b1, b2] = [polar(c, 51, g - 9), polar(c, 51, g + 9)];
      const punta = polar(c, 79, g + lado * 13);
      const fuera = lado < 0 ? b1 : b2;
      const dentro = lado < 0 ? b2 : b1;
      return poligono([fuera, ...curva(fuera, punta, polar(c, 74, g + lado * 1), 8), ...curva(punta, dentro, polar(c, 67, g - lado * 3), 8)], HUESO, BORDE_HUESO, 1.5);
    };
    const pua = (g, largo) => poligono(enAro(c, 53, g, [[-5, 2], [0, -largo], [5, 2]]), "#8a5cf4", "#4a2aa0", 1.3);
    return [
      ...[0, 22, 44, 66, 90, 114, 136, 158, 180].map((g, i) => pua(g, i % 2 ? 9 : 12)),
      ...banda(c, "#6f35fc", "#3a1a8a"),
      cuerno(244, -1), cuerno(296, 1)
    ];
  } },
  // Luna negra: el aro, de cielo de noche (morado oscuro); arriba a la derecha una luna creciente, por
  // delante de la foto (pisa su borde); y unas estrellas pequeñas sobre el aro
  dark: { color: "#4a3a6a", oscuro: "#241a38", dibujo(c) {
    const luna = polar(c, 57, 312);
    const estrellas = [[200, 3.4], [232, 2.6], [150, 3], [118, 2.4], [80, 3.2], [36, 2.4], [12, 3]].map(([g, tam]) => {
      const p = polar(c, 53, g);
      return poligono(estrella4(0, tam, tam * 0.4).map(([x, y]) => [p[0] + x, p[1] + y]), "#fff0b0", "#b8a050", 0.8);
    });
    return [
      ...banda(c, "#4a3a6a", "#241a38"),
      ...estrellas,
      ...alante([creciente(luna, 15, [-7, 6], 13, "#ddd6f0", "#8a7aa8")])
    ];
  } },
    steel: { color: "#b7b7ce", oscuro: "#5a5a70", dibujo(c) {
    const dientes = [];
    for (let k = 0; k < 16; k++) {
      const g = k * 22.5;
      dientes.push(polar(c, 53, g - 8), polar(c, 61, g - 5), polar(c, 61, g + 5), polar(c, 53, g + 8));
    }
    return [poligono(dientes, "#c8c8dc", "#5a5a70", 1.4), arco(c, 52, 0, 360, "#8a8aa0", 4), ...[45, 135, 225, 315].map((g) => circulo(polar(c, 56.5, g), 1.8, "#eeeef8", "#5a5a70", 0.8))];
  } },
  fairy: { color: "#d685ad", oscuro: "#8a3a6a", dibujo(c) {
    const ala = [
      elipse(c[0] + 58, c[1] - 20, 13, 20, 35, "#ffb8d8", "#c8508a", 1.6),
      elipse(c[0] + 55, c[1] + 18, 9, 13, -30, "#ffd0e4", "#c8508a", 1.6)
    ];
    return [...ala, ...espejo(ala, 2 * c[0]), ...banda(c, "#d685ad", "#8a3a6a")];
  } }
};

// El lienzo de cada uno (ancho, alto y el centro de la foto): lo justo para que quepa su dibujo
const LIENZO_TIPO = {
  fire: [144, 144, 72, 72], electric: [184, 184, 92, 92], fighting: [148, 140, 70, 70], poison: [140, 150, 70, 70],
  ghost: [176, 160, 88, 70], water: [170, 170, 85, 85], dragon: [148, 150, 74, 84], fairy: [170, 140, 85, 70], bug: [154, 154, 77, 82],
  dark: [150, 150, 75, 75], psychic: [146, 146, 73, 73], flying: [170, 170, 85, 85], rock: [154, 154, 77, 77], grass: [150, 150, 75, 75]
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
const todasDe = (parte) => parte.grupos.flatMap((grupo) => grupo.formas);
const MARCOS = [bordado(jungla()), bordado(celestial()), bordado(demoniaco()), ...NUEVOS, SAKURA, TORMENTA, ARRECIFE, ...MARCOS_TIPO];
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
    if (forma.elipse) meter(forma.elipse[0], forma.elipse[1], Math.max(forma.elipse[2], forma.elipse[3]) + forma.grueso / 2);
    else for (const [x, y] of forma.poligono || forma.trazo) meter(x, y, forma.grueso / 2);
  }
  return caja;
}
const conFotogramas = (marco, fotogramas) => fotogramas.map((formas) => ({ ...marco, formas }));
for (const marco of [...MARCOS, ...conFotogramas(LLAMARADA, LLAMARADA.fotogramas), FUEGOS, { ...FUEGOS, formas: todasDe(FUEGOS.estallidos) }, ESCARCHA,
  { ...TORMENTA, formas: TORMENTA.rayos.formas }, { ...ARRECIFE.peces, id: "arrecife-peces" }]) {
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
for (const marco of [jungla(), celestial(), demoniaco(), LLAMARADA, ESCARCHA, ...NUEVOS, SAKURA, TORMENTA, ARRECIFE, { ...ARRECIFE.peces, id: "arrecife-peces" }, FUEGOS]) {
  console.log(`marco-${marco.id}: width ${pct(marco.ancho)}; height ${pct(marco.alto)}; left ${pct(-(marco.cx - 50))}; top ${pct(-(marco.cy - 50))}`);
}

// El CSS de los de tipo (los de Jungla y Celestial, que se mueven, están a mano en css/juegos.css)
const css = [`/* Los marcos de tipo con dibujo (los de la Tienda; js/comun/fichas.js, MARCOS).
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
for (const marco of MARCOS_TIPO) {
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
  tormenta: ["#5a6a9a", "#1c2240"], arrecife: ["#2fb8c8", "#0e4a6a"], fuegos: ["#3a3f8f", "#141838"]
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
  for (const forma of marco.formas) if (forma.delante) color = colorEn(forma, x, y) || color;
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
    { ...FUEGOS, id: "fuegos-grande", formas: [...FUEGOS.formas, ...FUEGOS.estallidos.grupos.filter((grupo) => grupo.clase === "estallido").flatMap((grupo) => grupo.formas)] }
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
  rejilla(2, 1, ["#32302f"], "muestra-marcos.png");
  rejilla(0.48, 4, ["#32302f", "#f3eee4"], "muestra-marcos-real.png");
}
