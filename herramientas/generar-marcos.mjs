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
// brazo del tocadiscos encima y notas que salen. Todo por delante, dentro del SVG
function vinilo() {
  const [ancho, alto, cx, cy] = [156, 146, 78, 78];
  const c = [cx, cy];
  const sector = (g, abre, r0, r1, color) => ({ ...poligono([...Array.from({ length: 7 }, (_, k) => polar(c, r1, g - abre + (k * abre) / 3)), ...Array.from({ length: 7 }, (_, k) => polar(c, r0, g + (abre - (k * abre) / 3) * 0.8))], color, color, 0.3), sinBordar: true });
  const disco = [
    arco(c, 56.5, 0, 360, "#0b090d", 20), arco(c, 56.5, 0, 360, "#26212d", 17),
    sector(40, 11, 50, 64.6, "#544c62"), sector(220, 11, 50, 64.6, "#544c62"), sector(126, 5, 50, 64.6, "#3f3849"), sector(306, 5, 50, 64.6, "#3f3849"),
    ...[53, 60.5].map((r) => ({ ...arco(c, r, 0, 360, "#0f0c12", 0.9), sinBordar: true })),
    { ...arco(c, 56.5, 0, 360, "#8a80a0", 0.9), discontinuo: true },
    arco(c, 47, 0, 360, "#6e0c1e", 6.6), { ...arco(c, 47, 0, 360, "#f0405c", 4.4), sinBordar: true },
    ...[0, 120, 240].map((g) => ({ ...arco(c, 47, g, g + 24, "#ffe9c0", 2), sinBordar: true }))
  ];
  disco[0].sinBordar = true;
  disco[1] = { ...disco[1], bordado: { giro: 45, costura: null, hilo: "#6a6078" } };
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
  const css = `.disco { transform-origin: ${cx}px ${cy}px; animation: gira 5s linear infinite; }
    .brazo { transform-origin: ${redondo(pivote[0])}px ${redondo(pivote[1])}px; animation: brazo 5s ease-in-out infinite; }
    .nota { opacity: 0; animation: nota 3.6s ease-out infinite; }
    @keyframes gira { to { transform: rotate(360deg); } }
    @keyframes brazo { 0%, 100% { transform: rotate(-1deg); } 50% { transform: rotate(1.6deg); } }
    @keyframes nota {
      0% { transform: translate(8px, 10px) rotate(8deg); opacity: 0; }
      20%, 62% { opacity: 1; }
      50% { transform: translate(-2px, -2px) rotate(-8deg); }
      100% { transform: translate(-5px, -11px) rotate(6deg); opacity: 0; }
    }
    @media (prefers-reduced-motion: reduce) { .disco, .brazo, .nota { animation: none; } .nota { opacity: 1; } }`;
  return {
    id: "vinilo", ancho, alto, cx, cy, css,
    grupos: [{ clase: "disco", estilo: "", formas: disco }, { clase: "brazo", estilo: "", formas: brazo }, nota(polar(c, 64, 198), "#ff7aa8", "#8a1a4a", 0, "nota"), nota(polar(c, 60, 238), "#5ad0ff", "#14608a", -1.8, "nota")]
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

// Panda: el aro de pelo blanco, las orejas negras, los brazos que abrazan la foto por abajo y su caña de bambú
function panda() {
  const [ancho, alto, cx, cy] = [142, 146, 71, 78];
  const c = [cx, cy];
  const [NEGRO, BORDE, GRIS] = ["#3a3742", "#17151c", "#6a6676"];
  const formas = [];
  for (const g of [229, 311]) {
    const [x, y] = polar(c, 59, g);
    formas.push(circulo([x, y], 14.5, NEGRO, BORDE, 1.8), circulo(polar([x, y], 1.6, g + 180), 8, GRIS, BORDE, 1.2));
  }
  const brazo = (lado) => {
    const punto = (r, g) => polar(c, r, lado > 0 ? g : 180 - g);
    const mano = punto(49.5, 68);
    const trozos = [22, 34, 46, 57, 66].map((g) => punto(54, g));
    return [
      trazo(trozos, BORDE, 18), trazo(trozos, NEGRO, 14.6),
      circulo(mano, 9.6, NEGRO, BORDE, 1.7), { ...elipse(mano[0], mano[1] + 1.6, 4.1, 3.2, 0, "#ffb3bd", "#a8505e", 0.9), sinBordar: true },
      ...[-4.4, 0, 4.4].map((dx) => ({ ...circulo([mano[0] + dx, mano[1] - 4.4 - (dx ? 0 : 1.2)], 1.5, "#ffb3bd", "#a8505e", 0.6), sinBordar: true }))
    ];
  };
  // El bambú: una caña con sus nudos y tres hojas, sujeta con la mano derecha
  const [bx, by] = polar(c, 49.5, 68);
  const cana = (d) => [bx + d * 0.5, by - d * 0.87];
  const hoja = (d, giro, largo) => poligono(girar(alisar([[0, 0], [largo * 0.4, -largo * 0.2], [largo, 0], [largo * 0.4, largo * 0.2]], 2), giro).map(([x, y]) => [x + cana(d)[0], y + cana(d)[1]]), "#6fc04a", "#2c6a1c", 1.1);
  const bambu = [
    trazo([cana(-17), cana(31)], "#2c6a1c", 7.6), trazo([cana(-17), cana(31)], "#97d460", 4.8),
    ...[-7, 12, 22].map((d) => ({ ...trazo([[cana(d)[0] - 2.9, cana(d)[1] - 1.7], [cana(d)[0] + 2.9, cana(d)[1] + 1.7]], "#2c6a1c", 1.5), sinBordar: true })),
    hoja(30, -98, 14), hoja(29, -32, 13), hoja(21, -150, 12)
  ];
  formas.push(...alante([
    arco(c, 51.4, 0, 360, "#6a6676", 13), { ...arco(c, 51.4, 0, 360, "#fbf8f2", 10.4), bordado: { giro: 45, costura: "#c9c2b6", hilo: "#8a8494" } },
    ...brazo(-1), ...bambu, ...brazo(1)
  ]));
  return { id: "panda", color: "#fbf8f2", oscuro: null, ancho, alto, cx, cy, formas };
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
  const bigote = (puntos) => [["#9a3208", 2.8], ["#ffb04d", 1.5]].map(([color, grueso]) => ({ ...trazo(sitio(alisar(puntos, 2)), color, grueso), sinBordar: true }));
  const raiz = sitio([[-20, 2]])[0];
  const bigotes = [...bigote([[-20, 2], [-26, 9], [-24, 17], [-30, 22]]), ...bigote([[-21, 0], [-29, 0], [-33, -7], [-39, -6]])];
  const boca = sitio([[-21, 6]])[0];
  const fuego = [["#e8432a", "#8a1a08", 1], [FUEGO, FUEGO_BORDE, 0.72], ["#ffe14d", "#b8860b", 0.42]].map(([color, borde, k]) => {
    const llama = alisar([[0, -2.6], [-9, -7.5], [-14, -4.5], [-24, -6], [-20, 0], [-25, 5], [-14, 4.6], [-9, 7], [0, 2.6]], 1).map(([x, y]) => [x * k, y * k]);
    return poligono(girar(llama, -4).map(([x, y]) => [x + boca[0], y + boca[1]]), color, borde, 1.1);
  });
  const css = `.cabeza, .parpado { transform-origin: ${redondo(hx)}px ${redondo(hy)}px; animation: mira 5s ease-in-out infinite; }
    .parpado { animation: mira 5s ease-in-out infinite, parpadea 5s linear infinite; opacity: 0; }
    .bigotes { transform-origin: ${redondo(raiz[0])}px ${redondo(raiz[1])}px; animation: ondea 2.2s ease-in-out infinite alternate; }
    .fuego { transform-origin: ${redondo(boca[0])}px ${redondo(boca[1])}px; animation: escupe 5s ease-out infinite; transform: scale(0); }
    .cola { transform-origin: ${redondo(cola[0])}px ${redondo(cola[1])}px; animation: cola 2.4s ease-in-out infinite alternate; }
    @keyframes mira { 0%, 100% { transform: rotate(0deg); } 30% { transform: rotate(4deg); } 60%, 78% { transform: rotate(-4deg); } }
    @keyframes parpadea { 0%, 22%, 27%, 100% { opacity: 0; } 23.5%, 25.5% { opacity: 1; } }
    @keyframes ondea { from { transform: rotate(-7deg); } to { transform: rotate(9deg); } }
    @keyframes cola { from { transform: rotate(-9deg); } to { transform: rotate(8deg); } }
    @keyframes escupe { 0%, 60% { transform: scale(0); opacity: 1; } 66% { transform: scale(1.05); } 70% { transform: scale(0.9); } 75% { transform: scale(1.05); opacity: 1; } 82%, 100% { transform: translateX(-8px) scale(0.7); opacity: 0; } }
    @media (prefers-reduced-motion: reduce) { .cabeza, .bigotes, .parpado, .fuego, .cola { animation: none; } }`;
  return {
    id: "dragonoriental", ancho, alto, cx, cy, css,
    grupos: [
      { clase: "cola", estilo: "", formas: [punta] }, { clase: "cuerpo", estilo: "", formas: [...cresta, ...cuerpo, ...garra(28), ...garra(152)] },
      { clase: "fuego", estilo: "", formas: fuego }, { clase: "bigotes", estilo: "", formas: bigotes }, { clase: "cabeza", estilo: "", formas: cabeza }, { clase: "parpado", estilo: "", formas: parpado, escondido: true }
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
  const patas = [-1, 1].flatMap((lado) => ["#3a2350", "#8a6ab8"].map((color, k) => trazo([[cx + lado * 30, cy + 40], [cx + lado * 41, cy + 70]], color, k ? 4.4 : 7)));
  patas.push(poligono([[cx - 50, cy + 67], [cx + 50, cy + 67], [cx + 53, cy + 73.5], [cx - 53, cy + 73.5]], "#8a6ab8", "#3a2350", 1.5));
  const aro = [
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
  return { id: "noria", ancho, alto, cx, cy, css, grupos: [{ clase: "patas", estilo: "", formas: patas }, { clase: "aro", estilo: "", formas: aro }, ...luces, ...cabinas] };
}

// Bola de nieve: el cristal alrededor de la foto, la peana de madera y, dentro, el suelo nevado con una casita y dos
// abetos, y los copos que caen
function boladenieve() {
  const [ancho, alto, cx, cy] = [132, 142, 66, 64];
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
  const peana = [
    poligono(dentro(alisar([[-35, 44], [-39, 47], [-39, 53], [39, 53], [39, 47], [35, 44]], 1)), "#b8743a", "#5a3010", 1.5),
    poligono(dentro([[-42, 53], [42, 53], [47, 69], [-47, 69]]), "#9a5a2a", "#5a3010", 1.7),
    poligono(dentro(alisar([[-19, 57.4], [19, 57.4], [19, 65], [-19, 65]], 1)), "#ffd65a", "#8a6410", 1.2),
    { ...poligono(estrella5([cx, cy + 61.3], 3), "#8a6410", "#8a6410", 0.2), sinBordar: true }
  ];
  const css = `.copo { animation: cae 6s linear infinite; }
    .ventanas { animation: luce 3s ease-in-out infinite alternate; }
    @keyframes cae {
      0% { transform: translate(0, 0); opacity: 0; }
      8% { opacity: 1; }
      35% { transform: translate(var(--va), calc(var(--cae) * 0.35)); }
      70% { transform: translate(calc(var(--va) * -0.4), calc(var(--cae) * 0.7)); }
      92% { opacity: 1; }
      100% { transform: translate(0, var(--cae)); opacity: 0; }
    }
    @keyframes luce { from { opacity: 1; } to { opacity: 0.55; } }
    @media (prefers-reduced-motion: reduce) { .copo, .ventanas { animation: none; } }`;
  return {
    id: "boladenieve", ancho, alto, cx, cy, css,
    grupos: [
      { clase: "suelo", estilo: "", formas: [poligono(dentro(suelo), "#ffffff", "#8fb8d0", 1.3), ...abeto(-20, 36, 0.95), ...abeto(21, 37, 1.1), ...casa] },
      { clase: "ventanas", estilo: "", formas: ventanas }, ...copos, { clase: "cristal", estilo: "", formas: cristal }, { clase: "peana", estilo: "", formas: peana }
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

// Ovni: un platillo encima de la foto, con sus luces, que sube y baja; el rayo ilumina la foto y se lleva una vaca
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
  const [vx, vy] = [cx, cy + 28];
  const v = (puntos) => puntos.map(([a, b]) => [vx + a, vy + b]);
  const [BLANCO, MANCHA, ROSA, ROSA_B] = ["#fffaf2", "#4a4048", "#ffb3bd", "#a8505e"];
  const vaca = [
    ...[-6, -2.6, 3, 6.4].map((dx) => ({ ...poligono(v([[dx - 1.3, 3], [dx + 1.3, 3], [dx + 1, 9], [dx - 1, 9]]), BLANCO, MANCHA, 0.9), sinBordar: true })),
    { ...trazo(v(alisar([[9, -1], [13, -3], [12.6, 3]], 2)), MANCHA, 1.4), sinBordar: true },
    poligono(v(alisar([[-9, -3], [-6, -5.4], [7, -5.4], [10, -3], [10, 3], [7, 5.6], [-7, 5.6], [-9.6, 3]], 1)), BLANCO, MANCHA, 1.3),
    { ...poligono(v(alisar([[-1, -5], [5, -5], [6, -1], [2, 1.4], [-1.6, -1]], 2)), MANCHA, MANCHA, 0.2), sinBordar: true }, { ...circulo([vx + 7.2, vy + 2.4], 1.9, MANCHA, MANCHA, 0.2), sinBordar: true },
    { ...elipse(vx + 2.4, vy + 5.6, 2.4, 1.6, 0, ROSA, ROSA_B, 0.8), sinBordar: true },
    ...[-1, 1].map((l) => ({ ...poligono(v([[-11 + l * 3.4, -7], [-11 + l * 7, -8.6], [-11 + l * 4.4, -4.6]]), MANCHA, "#2a2228", 0.6), sinBordar: true })),
    elipse(vx - 11, vy - 4, 4.6, 5, 0, BLANCO, MANCHA, 1.2), { ...elipse(vx - 11, vy - 1.2, 3.8, 2.6, 0, ROSA, ROSA_B, 0.9), sinBordar: true },
    ...[-12.7, -9.3].map((dx) => ({ ...circulo([vx + dx, vy - 5.2], 0.9, "#1c161a", "#1c161a", 0.1), sinBordar: true }))
  ];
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
    .vaca { transform-origin: ${cx}px ${redondo(vy)}px; animation: abduce 7.2s ease-in-out infinite; }
    @keyframes flota { 0%, 100% { transform: translateY(1.5px) rotate(-2.5deg); } 50% { transform: translateY(-2.5px) rotate(2.5deg); } }
    @keyframes luce { from { opacity: 1; } to { opacity: 0.3; } }
    @keyframes rayo { from { opacity: 0.2; } to { opacity: 0.42; } }
    @keyframes abduce { 0%, 100% { transform: translateY(0) rotate(0deg); } 25% { transform: translateY(-5px) rotate(-12deg); } 50% { transform: translateY(-9px) rotate(8deg); } 75% { transform: translateY(-4px) rotate(14deg); } }
    @media (prefers-reduced-motion: reduce) { .plato, .luz, .rayo, .vaca { animation: none; } }`;
  return {
    id: "ovni", ancho, alto, cx, cy, css,
    grupos: [{ clase: "rayo", estilo: "", formas: rayo, tenue: true }, { clase: "aro", estilo: "", formas: aro }, { clase: "suelo", estilo: "", formas: suelo }, { clase: "vaca", estilo: "", formas: vaca }, { clase: "plato", estilo: "", formas: plato }, ...luces]
  };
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
const DELANTEROS = [atrapado(), ojodebuey(), vinilo(), dragonEnroscado(), engranajes(), noria(), boladenieve(), calabaza(), ovni()].map((marco) => bordarGrupos(marco, [marco.cx, marco.cy]));
const QUIETOS = [bordado(rosquilla()), bordado(lacito()), bordado(girasol()), bordado(sandia()), bordado(huevofrito()), bordado(panda())];
// (muestra: lo que mueve el CSS a esos grupos, p. ej. las cabinas de Noria, para verlos en su sitio; tenue: transparente;
// escondido: solo se ve un momento, p. ej. el párpado de Dragón)
const todasDe = (parte) => parte.grupos.filter((grupo) => !grupo.escondido)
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
  ...[KRAKEN, GATITO].map((marco) => ({ ...marco, formas: [...todasDe(marco.detras), ...todasDe(marco.delante)] })), ...DELANTEROS.map((marco) => ({ ...marco, formas: todasDe(marco) }))]) {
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
for (const marco of [KRAKEN, GATITO]) {
  writeFileSync(join(CARPETA, `${marco.id}.svg`), svg(marco.detras));
  writeFileSync(join(CARPETA, `${marco.id}-delante.svg`), svg(marco.delante));
}
for (const marco of DELANTEROS) writeFileSync(join(CARPETA, `${marco.id}.svg`), svg(marco));
for (const marco of [...DELANTEROS, GATITO, NAVIDAD, KRAKEN, jungla(), celestial(), demoniaco(), LLAMARADA, ESCARCHA, ...NUEVOS, SAKURA, TORMENTA, ARRECIFE, { ...ARRECIFE.peces, id: "arrecife-peces" }, FUEGOS]) {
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
  gatito: ["#f4a552", "#8a4514"], ojodebuey: ["#dca640", "#6a4510"], vinilo: ["#26212d", "#0b090d"],
  dragonoriental: ["#2aa884"], engranajes: ["#6a4510"], noria: ["#f2506a"],
  boladenieve: ["#cdeeff"], calabaza: ["#ef7d1a"], ovni: ["#3b3478"]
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
    ...[KRAKEN, GATITO].map((marco) => ({ ...marco, formas: [...todasDe(marco.detras), ...alante(todasDe(marco.delante))] })),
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
  rejilla(2, 1, ["#32302f"], "muestra-marcos.png");
  rejilla(0.48, 4, ["#32302f", "#f3eee4"], "muestra-marcos-real.png");
}
