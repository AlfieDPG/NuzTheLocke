// ---------- Las formas de cada diseño de la ruleta ----------
//
// Un diseño (DISENOS_RULETA en js/comun/efectos-ruleta.js) no solo cambia colores: también la forma del aro,
// de las bombillas y el botón del centro. Todo en las medidas de la ruleta de verdad (viewBox -100 -100 200
// 200: aro hasta 99, filo en 86.5, bombillas en 92.7, casillas hasta 84). La miniatura usa lo mismo, a escala.
//
//   forma.aro:    liso, doble, feston, pomos, cristal, llamas, estrellado, neon, rayos, enredadera, olas, caramelo,
//                 gemas, espectral, sakura, pixel, colmena, donut, galaxia (2026-12-10), dragon, navidad, reloj, pizza, fosil, circo, halloween, koi, tren (2026-12-16)
//   forma.luz:    bola, estrella, corazon, copo, llama, rombo, clavo, rayo, hoja, burbuja, caramelo, fantasma, diamante, flor,
//                 pixel, celda, ambar, maiz, loto, farol
//   el centro: siempre el logo de la web, con los colores de cada diseño (CENTROS, abajo)
//
// Las gemas se mueven a saltos: tres fotogramas que se turnan (.ruleta-fotograma, css/ruleta.css). Lo demás que se mueve
// (llamas, cristal, rayos, enredadera, olas, espectral, sakura...), suave (ver sus casos). En la miniatura, quietos ({ quieto: true }).
//
// Galaxia, Colmena, Dragón y Halloween llevan además planetas, abejas, dragones o murciélagos que dan vueltas por delante y por detrás de la rueda: van
// fuera del SVG, en HTML (extrasDeDiseno, al final).
//
// Para uno nuevo: se añade su caso aquí y se pone en su diseño.

const f = (n) => n.toFixed(2);
const enAngulo = (grados, radio) => {
  const rad = (grados * Math.PI) / 180;
  return [radio * Math.sin(rad), -radio * Math.cos(rad)];
};
const p = (grados, radio) => enAngulo(grados, radio).map(f).join(" ");

// Una estrella de n puntas (radio de fuera y de dentro), centrada en 0 0
function puntas(n, fuera, dentro, giro = 0) {
  return Array.from({ length: n * 2 }, (_, i) => p(giro + (i * 180) / n, i % 2 ? dentro : fuera)).join(" ");
}

// ---------- El aro ----------

// La de siempre (con sus clases: css/ruleta.css le da el degradado y el filo del color de la sección)
const ARO_CLASICO = `<circle r="99" class="ruleta-aro"/><circle r="86.5" class="ruleta-aro-filo"/>`;

// Tres fotogramas que se turnan (o, quieto, solo el primero)
function fotogramas(dibujar, quieto, clase) {
  if (quieto) return dibujar(0);
  return `<g class="${clase}">${[0, 1, 2].map((f) => `<g class="ruleta-fotograma f${f}">${dibujar(f)}</g>`).join("")}</g>`;
}

export function aroSVG(diseno, { quieto = false } = {}) {
  if (!diseno) return ARO_CLASICO;
  const { aro, filo } = diseno;
  const forma = (diseno.forma && diseno.forma.aro) || "liso";
  const filoDentro = `<circle r="86.5" fill="none" stroke="${filo}" stroke-width="1" opacity="0.6"/>`;
  const liso = `<circle r="99" fill="${aro}" stroke="${filo}" stroke-width="1.6"/>`;
  if (forma === "doble") {
    return `${liso}<circle r="95.6" fill="none" stroke="${filo}" stroke-width="1.1" opacity="0.8"/>
      <circle r="89.6" fill="none" stroke="${filo}" stroke-width="1.1" opacity="0.8"/>${filoDentro}`;
  }
  if (forma === "feston") {
    // El borde en ondas, como un pastel
    const n = 28;
    let d = `M${p(0, 95)}`;
    for (let i = 0; i < n; i++) {
      const a0 = (i * 360) / n;
      const a1 = ((i + 1) * 360) / n;
      d += `Q${p((a0 + a1) / 2, 103.5)} ${p(a1, 95)}`;
    }
    return `<path d="${d}Z" fill="${aro}" stroke="${filo}" stroke-width="1.6" stroke-linejoin="round"/>${filoDentro}`;
  }
  if (forma === "pomos") {
    // Un timón: el aro y sus 8 pomos
    const pomos = Array.from({ length: 8 }, (_, i) => {
      const [x, y] = enAngulo(i * 45, 95.6);
      return `<circle cx="${f(x)}" cy="${f(y)}" r="4.1" fill="${filo}" stroke="${aro}" stroke-width="1.2"/>`;
    }).join("");
    return `<circle r="96" fill="${aro}" stroke="${filo}" stroke-width="1.4"/>
      <circle r="91" fill="none" stroke="${filo}" stroke-width="0.6" opacity="0.4" stroke-dasharray="6 3"/>${pomos}${filoDentro}`;
  }
  if (forma === "cristal") {
    // Picos de hielo, cada uno por su cuenta: crecen y menguan despacio, cada uno a su tiempo (crujen), y
    // destellos de escarcha que se encienden y se apagan (css/ruleta.css: .ruleta-pico, .ruleta-destello).
    // Suave, sin fotogramas (2026-12-10: antes, tres fotogramas a saltos). Cada pico, dibujado hacia arriba
    // con la base en 0 0 y puesto en su sitio: así crece desde la base
    const ANCHO = 93.2 * Math.sin((2.5 * Math.PI) / 180);
    const picos = Array.from({ length: 36 }, (_, i) => {
      const grados = i * 10 + 5;
      const largo = 3.4 + 2.8 * ((Math.sin(i * 3.8) + 1) / 2);
      const pico = `<polygon points="${f(-ANCHO)} 0.6 0 ${f(-largo)} ${f(ANCHO)} 0.6" fill="${aro}"/>
        <polyline points="${f(-ANCHO)} 0 0 ${f(-largo)} ${f(ANCHO)} 0" fill="none" stroke="${filo}" stroke-width="1.1" stroke-linejoin="round"/>`;
      const anima = quieto ? pico : `<g class="ruleta-pico" style="animation-duration: ${f(2.2 + (i % 5) * 0.35)}s; animation-delay: ${f(-i * 0.47)}s">${pico}</g>`;
      return `<g transform="rotate(${grados}) translate(0 -93.2)">${anima}</g>`;
    }).join("");
    const destellos = Array.from({ length: 12 }, (_, k) => {
      const [x, y] = enAngulo(k * 30 + 11, 96.5);
      const estrella = `<polygon points="${puntas(4, 3.2, 0.7)}" fill="#ffffff"/>`;
      if (quieto) return k % 2 ? "" : `<g transform="translate(${f(x)} ${f(y)})">${estrella}</g>`;
      return `<g transform="translate(${f(x)} ${f(y)})"><g class="ruleta-destello" style="animation-delay: ${f(-k * 0.61)}s">${estrella}</g></g>`;
    }).join("");
    return `<circle r="94" fill="${aro}"/>${picos}
      <circle r="93.6" fill="${aro}" stroke="${filo}" stroke-width="0.8" stroke-opacity="0.5"/>
      <polygon points="${puntas(36, 96, 93.2, 5)}" fill="${filo}" opacity="0.25"/>${destellos}
      <circle r="90.5" fill="none" stroke="#e8fbff" stroke-width="2.2" opacity="0.35"/>${filoDentro}`;
  }
  if (forma === "llamas") {
    // Lenguas de fuego alrededor (dos capas) y el aro debajo. Cada lengua baila por su cuenta: se estira, se
    // encoge y se tuerce, cada una a su ritmo (css/ruleta.css: .ruleta-lengua). Suave, sin fotogramas
    // (2026-12-10: antes, tres a saltos). Cada lengua, dibujada hacia arriba con la base en 0 0 y puesta en su sitio
    const capa = (n, base, alto, color, giro, semilla) => Array.from({ length: n }, (_, i) => {
      const grados = giro + ((i + 0.5) * 360) / n;
      const medio = base * Math.sin(Math.PI / n);   // media base
      const largo = alto * (0.78 + 0.32 * ((Math.sin(i * 2.3 + semilla) + 1) / 2));
      const lengua = `<path d="M${f(-medio)} 0.8Q${f(-medio * 0.6)} ${f(-largo * 0.6)} ${f(medio * 0.12)} ${f(-largo)}Q${f(medio * 0.15)} ${f(-largo * 0.4)} ${f(medio)} 0.8Z" fill="${color}"/>`;
      const anima = quieto
        ? lengua
        : `<g class="ruleta-lengua" style="animation-duration: ${f(0.8 + ((i * 7 + semilla * 3) % 5) * 0.13)}s; animation-delay: ${f(-((i * 0.37 + semilla) % 1.3))}s">${lengua}</g>`;
      return `<g transform="rotate(${f(grados)}) translate(0 ${f(-base)})">${anima}</g>`;
    }).join("");
    const [rojo, naranja, amarillo] = diseno.colores;
    return `${capa(20, 91.5, 7.4, rojo, 0, 0)}${capa(20, 91.5, 5.2, naranja, 9, 1)}
      <circle r="92.5" fill="${aro}" stroke="${amarillo}" stroke-width="1"/>${filoDentro}`;
  }
  if (forma === "estrellado") {
    // Liso, con estrellitas entre las bombillas
    const estrellas = Array.from({ length: 24 }, (_, i) => {
      const [x, y] = enAngulo(i * 15, i % 2 ? 96.6 : 89);
      return `<polygon transform="translate(${f(x)} ${f(y)})" points="${puntas(4, 1.6, 0.45)}" fill="${filo}" opacity="0.85"/>`;
    }).join("");
    return `${liso}${estrellas}${filoDentro}`;
  }
  if (forma === "enredadera") {
    // Un tronco de madera con una liana que lo rodea y otras cuatro que cuelgan por abajo (en las esquinas del
    // dibujo, fuera de la rueda). Las hojas se mecen, las lianas colgantes se balancean y las flores se abren y
    // cierran, suave (css/ruleta.css: .ruleta-mece, .ruleta-cuelga, .ruleta-florece). Todo dentro del dibujo
    // (de -100 a 100): en el aro, base + largo de cada hoja ≤ 99, gire lo que gire.
    // mueve(clase, retraso, dibujo): el dibujo con su animación (quieto, tal cual)
    const mueve = (clase, retraso, dibujo) => (quieto ? dibujo : `<g class="${clase}" style="animation-delay: ${f(-retraso)}s">${dibujo}</g>`);
    const formaHoja = (tam, color) => `<path d="M0 0C${f(tam * 0.55)} ${f(-tam * 0.35)} ${f(tam * 0.45)} ${f(-tam * 0.9)} 0 ${f(-tam * 1.25)}C${f(-tam * 0.45)} ${f(-tam * 0.9)} ${f(-tam * 0.55)} ${f(-tam * 0.35)} 0 0Z" fill="${color}" stroke="#1f4d1c" stroke-width="0.5"/>`;
    const verde = (i) => (i % 3 ? "#5bb84a" : "#8bc34a");
    const formaFlor = (r) => `${Array.from({ length: 5 }, (_, i) => {
      const [px, py] = enAngulo(i * 72, r);
      return `<circle cx="${f(px)}" cy="${f(py)}" r="${f(r * 0.75)}" fill="#ff8fbf"/>`;
    }).join("")}<circle r="${f(r * 0.6)}" fill="#ffe14d"/>`;
    // La liana del aro: una onda que entra y sale
    const n = 12;
    let liana = `M${p(0, 94.5)}`;
    for (let i = 0; i < n; i++) {
      const a0 = (i * 360) / n;
      const a1 = ((i + 1) * 360) / n;
      liana += `Q${p(a0 + (a1 - a0) * 0.25, i % 2 ? 91.5 : 97.5)} ${p((a0 + a1) / 2, 94.5)}Q${p(a0 + (a1 - a0) * 0.75, i % 2 ? 97.5 : 91.5)} ${p(a1, 94.5)}`;
    }
    const hojas = Array.from({ length: 24 }, (_, i) => {
      const grados = i * 15 + 4;
      const [x, y] = enAngulo(grados, 92);
      return `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(grados + (i % 2 ? 70 : -70))})">${mueve("ruleta-mece", i * 0.37, formaHoja(5.6, verde(i)))}</g>`;
    }).join("");
    const flores = Array.from({ length: 6 }, (_, k) => {
      const [x, y] = enAngulo(k * 60 + 30, 93.5);
      return `<g transform="translate(${f(x)} ${f(y)})">${mueve("ruleta-florece", k * 0.55, formaFlor(2.8))}</g>`;
    }).join("");
    // Las que cuelgan: desde el aro, recta hacia abajo hasta y = 92 (con la última hoja, 98)
    const colgantes = [118, 140, 220, 242].map((grados, k) => {
      const [x, y] = enAngulo(grados, 96);
      const largo = 92 - y;
      const tallo = `M0 0C${f(2.5)} ${f(largo * 0.3)} ${f(-2.5)} ${f(largo * 0.65)} 0 ${f(largo)}`;
      const lado = Array.from({ length: Math.floor(largo / 7) }, (_, i) => {
        const ly = 5 + i * 7;
        return `<g transform="translate(0 ${f(ly)}) rotate(${i % 2 ? 125 : -125})">${formaHoja(4.4, verde(i + k))}</g>`;
      }).join("");
      const punta = `<g transform="translate(0 ${f(largo)}) rotate(180)">${formaHoja(4.4, "#8bc34a")}</g>`;
      return `<g transform="translate(${f(x)} ${f(y)})">${mueve("ruleta-cuelga", k * 0.8, `<path d="${tallo}" fill="none" stroke="#2f7d32" stroke-width="1.6" stroke-linecap="round"/>${lado}${punta}`)}</g>`;
    }).join("");
    return `${colgantes}<circle r="99" fill="${aro}" stroke="#2e1d12" stroke-width="1.4"/>
      <circle r="88.5" fill="none" stroke="#6b4a2f" stroke-width="0.8" stroke-dasharray="9 4 3 6" opacity="0.7"/>
      <path d="${liana}Z" fill="none" stroke="#2f7d32" stroke-width="2.4" stroke-linecap="round"/>
      ${hojas}${flores}${filoDentro}`;
  }
  if (forma === "rayos") {
    // Un cable amarillo alrededor y rayos que se le enroscan, en espiral, por delante y por detrás (lo de detrás
    // lo tapa el cable: solo asoma por fuera y por dentro), con el trazo roto y alguna rama.
    // 2026-12-10 (pedido): rayos por todo el cable a la vez y sin girar (antes, cuatro tandas que daban vueltas).
    // Doce rayos que se solapan un poco, cada uno quieto en su sitio y chisporroteando: tiene tres formas que se
    // turnan fundiéndose una en otra, cada rayo a su ritmo (.ruleta-chisporrotea; suave, sin saltos)
    const R = 92.7;                  // el medio del cable
    const ANCHO = 6.2;               // su grosor
    const VUELTA = 5.6;              // lo que se separan del medio los rayos al dar la vuelta
    const RAYOS = 12;
    const FORMAS = 3;
    const azar = (n) => {
      const x = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
      return x - Math.floor(x);
    };
    // Un rayo (k) en una de sus formas (v): { detras: [[puntos]], delante: [[puntos]] }
    const rayo = (k, v) => {
      const detras = [];
      const delante = [];
      const semilla = k * 7.31 + v * 31.7;
      const desde = k * (360 / RAYOS) - 7 + 8 * azar(semilla + 1);
      const largo = 40 + 9 * azar(semilla + 4);
      const paso = 360 / (15 + 6 * azar(semilla + 2));   // de fase, por grado de aro
      const fase0 = 360 * azar(semilla + 3);
      const n = Math.round(largo / 1.5);
      let tramo = [];
      let antes = null;
      for (let i = 0; i <= n; i++) {
        const grados = desde + (i * largo) / n;
        const fase = ((fase0 + (grados - desde) * paso) * Math.PI) / 180;
        // En las puntas, la espiral se cierra sobre el cable
        const abre = Math.max(0, Math.sin((Math.PI * i) / n)) ** 0.4;
        const radio = R + VUELTA * abre * Math.sin(fase) + (azar(semilla + 10 + i) - 0.5) * 2.2;
        const punto = p(grados, radio);
        const va = Math.cos(fase) > 0;
        if (antes !== null && va !== antes) {
          tramo.push(punto);
          (antes ? delante : detras).push(tramo);
          tramo = [];
        }
        tramo.push(punto);
        antes = va;
        // Una rama corta hacia fuera o hacia dentro, desde algún punto de delante
        if (va && i > 2 && i < n - 2 && azar(semilla + 50 + i) > 0.9) {
          const hacia = azar(semilla + 60 + i) > 0.5 ? 1 : -1;
          delante.push([0, 1, 2, 3].map((j) => p(grados + (j ? (azar(semilla + 70 + i + j) - 0.3) * 4 * j : 0), Math.min(99.4, Math.max(86, radio + hacia * j * 1.8)))));
        }
      }
      if (tramo.length > 1) (antes ? delante : detras).push(tramo);
      return { detras, delante };
    };
    const linea = (puntos, color, grosor, opacidad = 1) =>
      `<polyline points="${puntos.join(" ")}" fill="none" stroke="${color}" stroke-width="${grosor}" stroke-linejoin="round" stroke-linecap="round"${opacidad < 1 ? ` opacity="${opacidad}"` : ""}/>`;
    const pintaDetras = (tramos) => tramos.map((t) => linea(t, "#7fdcff", 2.4, 0.4) + linea(t, "#d8f6ff", 0.9, 0.75)).join("");
    const pintaDelante = (tramos) => tramos.map((t) => linea(t, "#4fb8ff", 3.2, 0.6) + linea(t, "#ffffff", 1.2)).join("");
    const formas = Array.from({ length: RAYOS }, (_, k) => Array.from({ length: FORMAS }, (_, v) => rayo(k, v)));
    // Lo de detrás o lo de delante de todos los rayos, cada uno con sus formas turnándose (lo de detrás y lo de
    // delante de un mismo rayo, al mismo ritmo). Quieta (o con «menos movimiento»), solo la primera forma
    const capa = (lado, pinta) => formas.map((cada, k) => {
      if (quieto) return pinta(cada[0][lado]);
      const dura = 0.6 + 0.4 * azar(k * 9.1);
      return cada.map((una, v) => `<g class="ruleta-chisporrotea${v ? "" : " primera"}" style="animation-duration: ${f(dura)}s; animation-delay: ${f(-(v * dura) / FORMAS)}s">${pinta(una[lado])}</g>`).join("");
    }).join("");
    return `<circle r="99" fill="${aro}" stroke="${filo}" stroke-width="1.2"/>
      ${capa("detras", pintaDetras)}
      <circle r="${R}" fill="none" stroke="#ffd60a" stroke-width="${ANCHO}"/>
      <circle r="${f(R + 1.2)}" fill="none" stroke="#fff3a0" stroke-width="1" opacity="0.8"/>
      <circle r="${f(R - ANCHO / 2)}" fill="none" stroke="#6a5200" stroke-width="0.8"/>
      <circle r="${f(R + ANCHO / 2)}" fill="none" stroke="#6a5200" stroke-width="0.8"/>
      ${capa("delante", pintaDelante)}${filoDentro}`;
  }
  if (forma === "olas") {
    // Dos mares: el de detrás (más oscuro, 18 olas) y el de delante (24 olas, con su espuma). Giran despacio
    // y sin saltos, cada uno a un lado (css/ruleta.css: .ruleta-mar-fondo, .ruleta-mar-frente): cada vuelta
    // de la animación gira justo una ola, así que al empezar otra vez no se nota
    const mar = (crestas, base, alto) => Array.from({ length: 240 }, (_, i) => {
      const grados = i * 1.5;
      const x = (grados * crestas * Math.PI) / 180;
      // la cresta, más aguda que el valle
      return p(grados, base + alto * (Math.sin(x) - 0.22 * Math.cos(2 * x)) / 1.1);
    }).join(" ");
    const gira = (clase, dibujo) => (quieto ? dibujo : `<g class="${clase}">${dibujo}</g>`);
    const espuma = Array.from({ length: 24 }, (_, i) => {
      // en lo alto de cada cresta (seno = 1: a un cuarto de ola)
      const grados = (i + 0.25) * 15;
      const [x, y] = enAngulo(grados, 95.6);
      return `<circle cx="${f(x)}" cy="${f(y)}" r="0.8" fill="#ffffff"/>`;
    }).join("");
    const fondo = `<polygon points="${mar(18, 96.2, 2.5)}" fill="#0f6f8a"/>`;
    const frente = `<polygon points="${mar(24, 94.2, 2.7)}" fill="${diseno.luces}"/>
      <polygon points="${mar(24, 94.2, 2.7)}" fill="none" stroke="#ffffff" stroke-width="1.1" stroke-linejoin="round" opacity="0.85"/>${espuma}`;
    return `<circle r="99" fill="${aro}"/>${gira("ruleta-mar-fondo", fondo)}${gira("ruleta-mar-frente", frente)}
      <circle r="90.4" fill="${aro}" stroke="${filo}" stroke-width="1"/>${filoDentro}`;
  }
  if (forma === "caramelo") {
    // Un bastón de caramelo doblado en aro: rayas en diagonal (quieto: es de las baratas)
    const rayas = Array.from({ length: 30 }, (_, i) => {
      const a = i * 12;
      return `<polygon points="${p(a, 99)} ${p(a + 5, 99)} ${p(a + 11, 87)} ${p(a + 6, 87)}" fill="${filo}"/>`;
    }).join("");
    return `<circle r="99" fill="${aro}"/>${rayas}
      <circle r="98.4" fill="none" stroke="#7a0f1a" stroke-width="1.4"/>
      <circle r="92.6" fill="none" stroke="#ffffff" stroke-width="2.4" opacity="0.35"/>
      <circle r="86.5" fill="none" stroke="#7a0f1a" stroke-width="1.4"/>`;
  }
  if (forma === "gemas") {
    // Oro labrado (con dos hileras de granitos) y ocho gemas talladas engastadas (rubí, esmeralda, zafiro,
    // amatista), cada una en su engaste con cuatro garras. La talla: la mesa (un octógono) en medio y,
    // alrededor, sus caras, más claras o más oscuras según les dé la luz (desde arriba a la izquierda, sea
    // cual sea el sitio de la gema). Un destello salta de una gema a otra
    const RADIO = 92.8;
    const TONOS = [
      ["#ffd0da", "#ff5a78", "#d81e44", "#7a0a22"],   // claro, medio, oscuro, contorno
      ["#c8ffe0", "#4fe08e", "#1a9a52", "#0a4a26"],
      ["#d0e2ff", "#5f9cff", "#2a5ad0", "#0d2470"],
      ["#f0d8ff", "#c07aff", "#8a34cc", "#401068"]
    ];
    const LUZ = 315;   // de dónde viene la luz (grados, como enAngulo)
    const octogono = (rx, ry, giro) => Array.from({ length: 8 }, (_, j) => {
      const a = ((j * 45 + giro) * Math.PI) / 180;
      return [rx * Math.sin(a), -ry * Math.cos(a)];
    });
    const xy = (punto) => punto.map(f).join(" ");
    const gema = (k) => {
      const giro = k * 45;
      const [claro, medio, oscuro, borde] = TONOS[k % 4];
      const fuera = octogono(3.5, 4.8, 0);
      const mesa = octogono(1.7, 2.4, 22.5);
      // Lo que le da la luz a una cara que mira hacia «grados» (en la gema): de -1 a 1
      const luz = (grados) => Math.cos(((grados + giro - LUZ) * Math.PI) / 180);
      const tono = (v) => (v > 0.45 ? claro : v < -0.35 ? oscuro : medio);
      const caras = fuera.map((_, j) => {
        const sig = (j + 1) % 8;
        const a = `<polygon points="${xy(fuera[j])} ${xy(fuera[sig])} ${xy(mesa[j])}" fill="${tono(luz(j * 45 + 22.5))}"/>`;
        const b = `<polygon points="${xy(mesa[j])} ${xy(mesa[sig])} ${xy(fuera[sig])}" fill="${tono(luz(j * 45 + 45) * 0.8)}"/>`;
        return a + b;
      }).join("");
      const garras = [45, 135, 225, 315].map((g) => {
        const a = (g * Math.PI) / 180;
        return `<circle cx="${f(4 * Math.sin(a))}" cy="${f(-5.3 * Math.cos(a))}" r="0.95" fill="#ffe27a" stroke="#5a3a04" stroke-width="0.5"/>`;
      }).join("");
      const [x, y] = enAngulo(giro, RADIO);
      return `<g transform="translate(${f(x)} ${f(y)}) rotate(${giro})">
        <ellipse rx="4.6" ry="5.9" fill="#a8780a" stroke="#5a3a04" stroke-width="0.9"/>
        ${caras}
        <polygon points="${mesa.map(xy).join(" ")}" fill="${medio}"/>
        <polygon points="${mesa.map(xy).join(" ")}" fill="#ffffff" opacity="0.28"/>
        <polygon points="${fuera.map(xy).join(" ")}" fill="none" stroke="${borde}" stroke-width="0.6" stroke-linejoin="round"/>
        ${garras}</g>
        <circle cx="${f(x - 1)}" cy="${f(y - 1.6)}" r="0.75" fill="#ffffff" opacity="0.9"/>`;
    };
    const granitos = (radio, cada) => Array.from({ length: 360 / cada }, (_, i) => {
      const [x, y] = enAngulo(i * cada, radio);
      return `<circle cx="${f(x)}" cy="${f(y)}" r="0.7" fill="#fff0a0" stroke="#7a5408" stroke-width="0.3"/>`;
    }).join("");
    const destello = (fot) => Array.from({ length: 2 }, (_, k) => {
      const [x, y] = enAngulo((fot * 3 + k * 4) * 45, RADIO);
      return `<polygon transform="translate(${f(x - 1.6)} ${f(y - 2.4)})" points="${puntas(4, 4.2, 0.8)}" fill="#ffffff"/>`;
    }).join("");
    return `<circle r="99" fill="${aro}" stroke="#6a4a08" stroke-width="1.6"/>
      <circle r="96.6" fill="none" stroke="#a8780a" stroke-width="0.6"/>
      <circle r="88.9" fill="none" stroke="#a8780a" stroke-width="0.6"/>
      ${granitos(97.8, 3)}${granitos(87.7, 3)}
      ${Array.from({ length: 8 }, (_, k) => gema(k)).join("")}${fotogramas(destello, quieto, "ruleta-gemas")}${filoDentro}`;
  }
  if (forma === "espectral") {
    // Niebla que se arrastra alrededor (dos capas de jirones, morada y verde, que dan la vuelta despacio, cada una
    // a un lado: .ruleta-niebla) y, entre la niebla, ocho pares de ojos que se abren, parpadean y se apagan, cada
    // uno a su tiempo (.ruleta-ojos). Todo dentro del aro: los jirones, hasta 98,5
    const azar = (n) => {
      const x = Math.sin(n * 91.345 + 12.1) * 24634.6345;
      return x - Math.floor(x);
    };
    const jirones = (n, color, opacidad, semilla) => Array.from({ length: n }, (_, i) => {
      const radio = 93 + 2.2 * azar(semilla + i);
      const tam = 3.2 + 2.2 * azar(semilla + i + 0.5);
      const [x, y] = enAngulo((i * 360) / n + 8 * azar(semilla + i + 0.3), radio);
      return `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(Math.min(tam * 1.5, 98.5 - radio + 2))}" ry="${f(Math.min(tam, 98.5 - radio))}" transform="rotate(${f((i * 360) / n)} ${f(x)} ${f(y)})" fill="${color}" opacity="${opacidad}"/>`;
    }).join("");
    const capa = (clase, dibujo) => (quieto ? dibujo : `<g class="ruleta-niebla ${clase}">${dibujo}</g>`);
    const ojo = (x) => `<path d="M${f(x - 1.5)} 0Q${f(x)} -1.35 ${f(x + 1.5)} 0Q${f(x)} 1.35 ${f(x - 1.5)} 0Z" fill="#e8ff7a"/>
      <ellipse cx="${f(x)}" rx="0.32" ry="0.9" fill="#1a0d2e"/>`;
    const ojos = Array.from({ length: 8 }, (_, k) => {
      const giro = k * 45;
      const [x, y] = enAngulo(giro, 93);
      const par = `${ojo(-2)}${ojo(2)}`;
      const anima = quieto ? par : `<g class="ruleta-ojos" style="animation-duration: ${f(5 + 3 * azar(k + 40))}s; animation-delay: ${f(-7 * azar(k + 20))}s">${par}</g>`;
      // los ojos, derechos aunque estén abajo (girados a lo largo del aro, pero nunca boca abajo)
      const derecho = giro > 90 && giro < 270 ? giro + 180 : giro;
      return `<g transform="translate(${f(x)} ${f(y)}) rotate(${derecho})">${anima}</g>`;
    }).join("");
    return `<circle r="99" fill="${aro}" stroke="#3a1f5a" stroke-width="1.4"/>
      ${capa("", jirones(22, "#9a6ad8", 0.22, 1))}${capa("otra", jirones(16, "#5fff9a", 0.13, 7))}
      <g style="filter: drop-shadow(0 0 1.6px #c8ff5f)">${ojos}</g>
      <circle r="88.4" fill="none" stroke="#5fff9a" stroke-width="0.6" opacity="0.5" stroke-dasharray="1.5 3"/>${filoDentro}`;
  }
  if (forma === "sakura") {
    // Una rama de cerezo doblada en aro (madera con su veta), con ocho flores abiertas entre las bombillas,
    // capullos y hojitas, y pétalos sueltos que el viento hace dar vueltas alrededor mientras revolotean
    // (css/ruleta.css: .ruleta-viento, que gira despacio, y .ruleta-revolotea, cada pétalo a su tiempo)
    const flor = (r, petalo, centro) => `${[0, 72, 144, 216, 288].map((g) => {
      const [x, y] = enAngulo(g, r * 0.58);
      return `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(r * 0.46)}" ry="${f(r * 0.62)}" transform="rotate(${g} ${f(x)} ${f(y)})" fill="${petalo}" stroke="#c2547a" stroke-width="0.5"/>`;
    }).join("")}<circle r="${f(r * 0.34)}" fill="${centro}"/>`;
    let veta = `M${p(0, 94)}`;
    for (let i = 0; i < 16; i++) {
      const [a0, a1] = [(i * 360) / 16, ((i + 1) * 360) / 16];
      veta += `Q${p((a0 + a1) / 2, i % 2 ? 91 : 97)} ${p(a1, 94)}`;
    }
    const flores = Array.from({ length: 8 }, (_, k) => {
      const [x, y] = enAngulo(k * 45, 93);
      return `<g transform="translate(${f(x)} ${f(y)}) rotate(${k * 45 + 17})">${flor(5.6, k % 2 ? "#fff0f5" : "#ffb4cc", "#e8608a")}</g>`;
    }).join("");
    const capullos = Array.from({ length: 16 }, (_, k) => {
      const grados = Math.floor(k / 2) * 45 + (k % 2 ? 30 : 15);
      const [x, y] = enAngulo(grados, k % 2 ? 97.2 : 88.6);
      const hoja = `<path d="M0 0C1.6 -1 1.4 -3 0 -4.4C-1.4 -3 -1.6 -1 0 0Z" fill="#7ac84a" stroke="#3f7a2a" stroke-width="0.4" transform="translate(${f(x)} ${f(y)}) rotate(${grados + (k % 2 ? 40 : 220)})"/>`;
      return k % 4 === 1 ? hoja : `<circle cx="${f(x)}" cy="${f(y)}" r="1.5" fill="#ff8fb3" stroke="#c2547a" stroke-width="0.4"/>`;
    }).join("");
    const petalos = Array.from({ length: 14 }, (_, k) => {
      const grados = k * (360 / 14) + 9 * Math.sin(k * 2.1);
      const [x, y] = enAngulo(grados, 89 + 8 * ((Math.sin(k * 1.7) + 1) / 2));
      const petalo = `<ellipse rx="1.5" ry="2.5" fill="${k % 3 ? "#ffb4cc" : "#fff0f5"}" stroke="#c2547a" stroke-width="0.35"/>`;
      const anima = quieto ? petalo : `<g class="ruleta-revolotea" style="animation-duration: ${f(1.8 + (k % 4) * 0.4)}s; animation-delay: ${f(-k * 0.43)}s">${petalo}</g>`;
      return `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(grados * 2.3)})">${anima}</g>`;
    }).join("");
    return `<circle r="99" fill="${aro}" stroke="#2e1d18" stroke-width="1.4"/>
      <path d="${veta}Z" fill="none" stroke="#8a5a48" stroke-width="1.3" opacity="0.8"/>
      <circle r="87.6" fill="none" stroke="#2e1d18" stroke-width="0.8" opacity="0.6"/>
      ${capullos}${flores}${quieto ? petalos : `<g class="ruleta-viento">${petalos}</g>`}${filoDentro}`;
  }
  if (forma === "pixel") {
    // Retro: el aro hecho de píxeles (cuadraditos de 4 en una rejilla, en dos verdes, como una consola portátil
    // antigua) y, por el borde de fuera, una ola de luz que lo recorre: cada píxel claro se enciende y se apaga
    // con un retraso según su sitio (.ruleta-pixel-luz), suave
    const LADO = 4;
    const [oscuro, medio, claro] = ["#0f380f", "#306230", diseno.filo];
    let fondo = "";
    let luces = "";
    for (let y = -100; y < 100; y += LADO) {
      for (let x = -100; x < 100; x += LADO) {
        const d = Math.hypot(x + LADO / 2, y + LADO / 2);
        if (d < 86.5 || d > 99) continue;
        const borde = d > 95.5 || d < 89.5;
        if (borde && d > 95.5) {
          const grados = (Math.atan2(x + LADO / 2, -(y + LADO / 2)) * 180) / Math.PI;
          const retraso = (((grados + 360) % 360) / 360) * 2.4;
          const pixel = `<rect x="${x}" y="${y}" width="${LADO}" height="${LADO}" fill="${claro}"/>`;
          fondo += `<rect x="${x}" y="${y}" width="${LADO}" height="${LADO}" fill="${medio}"/>`;
          luces += quieto ? ((x / LADO + y / LADO) % 3 ? "" : pixel) : `<g class="ruleta-pixel-luz" style="animation-delay: ${f(-2.4 + retraso)}s">${pixel}</g>`;
        } else fondo += `<rect x="${x}" y="${y}" width="${LADO}" height="${LADO}" fill="${borde ? medio : (x / LADO + y / LADO) % 2 ? oscuro : "#1d4a1d"}"/>`;
      }
    }
    return `<g shape-rendering="crispEdges">${fondo}${luces}</g>`;
  }
  if (forma === "colmena") {
    // Colmena (2026-12-10, en vez de Engranajes, que se parecía mucho a Madera): el aro es un panal, dos filas de
    // celdas hexagonales (casi todas llenas de miel, alguna vacía, y algunas con su brillo), miel que gotea
    // (abajo) y abejas que revolotean alrededor de la ruleta (extrasDeDiseno; en la miniatura, posadas)
    const azar = (n) => {
      const x = Math.sin(n * 91.345 + 4.1) * 24634.6345;
      return x - Math.floor(x);
    };
    const N = 96;
    // Una celda con la punta hacia fuera: en el sitio (grados, radio), de lado «lado»
    const celda = (grados, radio, lado, i) => {
      const a = (grados * Math.PI) / 180;
      const [ux, uy] = [Math.sin(a), -Math.cos(a)];   // hacia fuera
      const [tx, ty] = [Math.cos(a), Math.sin(a)];    // a lo largo del aro
      const [cx, cy] = [ux * radio, uy * radio];
      const esquina = (g, s) => {
        const b = (g * Math.PI) / 180;
        const [x, y] = [Math.sin(b) * s, Math.cos(b) * s];
        return `${f(cx + x * tx + y * ux)} ${f(cy + x * ty + y * uy)}`;
      };
      const tirada = azar(i);
      const color = tirada < 0.1 ? "#a8681a" : tirada < 0.3 ? "#ffc94a" : tirada < 0.4 ? "#e08a12" : "#f5b324";
      const hueco = Array.from({ length: 6 }, (_, j) => esquina(j * 60, lado * 0.86)).join(" ");
      const brillo = tirada >= 0.1 && azar(i + 0.5) > 0.6
        ? `<polyline points="${esquina(-60, lado * 0.55)} ${esquina(-30, lado * 0.62)} ${esquina(0, lado * 0.55)}" fill="none" stroke="#fff6c8" stroke-width="0.55" stroke-linecap="round"/>`
        : "";
      return `<polygon points="${hueco}" fill="${color}" stroke="#5a3410" stroke-width="0.45" stroke-linejoin="round"/>${brillo}`;
    };
    const panal = [
      ...Array.from({ length: N }, (_, i) => celda((i * 360) / N, 95.3, 3.6, i)),
      ...Array.from({ length: N }, (_, i) => celda(((i + 0.5) * 360) / N, 89.9, 3.4, i + 200))
    ].join("");
    // Una abeja de perfil, mirando hacia la derecha (hacia donde vuela: la vuelta va en el sentido del reloj)
    const ala = (x, giro) => `<ellipse cx="${x}" cy="-2.3" rx="1.5" ry="2.3" transform="rotate(${giro} ${x} -2.3)" fill="#ffffff" stroke="#7a8a9a" stroke-width="0.4"/>`;
    const alas = `${ala(-0.6, -18)}${ala(0.9, 14)}`;
    const abeja = `${alas}
      <path d="M-3.2 -0.4L-4.6 0.2L-3.2 0.8Z" fill="#2a1a0a"/>
      <ellipse rx="3.4" ry="2.4" fill="#ffd23f" stroke="#2a1a0a" stroke-width="0.6"/>
      <path d="M-0.7 -2.3V2.3M1.2 -2.15V2.15" stroke="#2a1a0a" stroke-width="1.1"/>
      <circle cx="3.5" cy="-0.3" r="1.6" fill="#2a1a0a"/><circle cx="4.1" cy="-0.8" r="0.45" fill="#ffffff"/>`;
    // En la miniatura (quieta), tres abejas posadas en el aro; en la de verdad vuelan alrededor de la ruleta,
    // por delante y por detrás, como los planetas de Galaxia (extrasDeDiseno, al final)
    const abejas = quieto ? [0, 130, 245].map((desde) => `<g transform="rotate(${desde}) translate(0 -93)">${abeja}</g>`).join("") : "";
    // La miel (2026-12-10, pedido: «como el líquido del título Baddie de Alola, pero miel»): una capa por el
    // borde de fuera, más gruesa abajo, de la que cuelgan goterones hacia abajo (caen por su peso), que se
    // estiran despacio; de los largos se suelta de vez en cuando una gota, que empieza escondida en la punta,
    // cae y se deshace (.ruleta-goteron, .ruleta-gota). Todo dentro del dibujo: los goterones van en las
    // esquinas de abajo, donde entre el aro y el borde del dibujo queda sitio. Con su borde más oscuro: primero
    // todo en oscuro y algo más gordo, luego la miel encima (así no se ve dónde se juntan capa y goterones)
    const MIEL = "#f5a812";
    const MIEL_BORDE = "#9a5a08";
    const grosor = (g) => 1.4 + 4.2 * Math.max(0, -Math.cos((g * Math.PI) / 180)) ** 1.3 + 0.5 * Math.sin((g * 9 * Math.PI) / 180);
    const capaMiel = `<path fill-rule="evenodd" d="M0 -99A99 99 0 1 1 0 99A99 99 0 1 1 0 -99Z${Array.from({ length: 120 }, (_, i) => `${i ? "L" : "M"}${p(i * 3, 99 - grosor(i * 3))}`).join("")}Z"/>`;
    const goterones = [[112, 3.2], [125, 2.8], [138, 3.4], [150, 2.6], [162, 2.4], [198, 2.4], [210, 2.8], [222, 3.4], [235, 2.6], [248, 3]].map(([g, ancho], k) => {
      const [x, y] = enAngulo(g, 98.2);
      const sitio = 98.5 - y; // lo que queda hasta el borde de abajo del dibujo
      const largo = Math.max(2.4, Math.min(13, sitio * 0.42) * (0.75 + 0.25 * azar(k + 900)));
      const cae = Math.min(18, (sitio - largo * 1.1) / 1.1 - 5); // hasta dónde cae la gota (estirado, sin salirse)
      return { x, y, ancho, largo, cae, k, gota: [1, 2, 7, 8].includes(k) && cae >= 6 };
    });
    const goteron = ({ ancho, largo }) => {
      const a = ancho / 2;
      const b = ancho * 0.62; // la bola de la punta
      return `<path d="M${f(-a)} -3V${f(largo - b)}A${f(b)} ${f(b)} 0 1 0 ${f(a)} ${f(largo - b)}V-3Z"/>`;
    };
    const estira = (k) => (quieto ? "" : ` class="ruleta-goteron" style="animation-duration: ${f(3 + azar(k + 950) * 1.6)}s; animation-delay: ${f(-azar(k + 960) * 4)}s"`);
    const gota = (g) => (quieto || !g.gota ? "" : `<g transform="translate(0 ${f(g.largo)})"><g class="ruleta-gota" style="--cae: ${f(g.cae)}px; animation-duration: ${f(3.6 + azar(g.k + 970) * 1.8)}s; animation-delay: ${f(-azar(g.k + 980) * 5)}s">
      <path d="M0 -2.2C0.8 -0.9 1.6 0 1.6 0.8A1.6 1.6 0 0 1 -1.6 0.8C-1.6 0 -0.8 -0.9 0 -2.2Z" fill="${MIEL}" stroke="${MIEL_BORDE}" stroke-width="0.6"/></g></g>`);
    const cadaGoteron = (dentro) => goterones.map((g) => `<g transform="translate(${f(g.x)} ${f(g.y)})"><g${estira(g.k)}>${dentro(g)}</g></g>`).join("");
    const brillo = (de, a) => `<path d="M${p(de, 97.3)}A97.3 97.3 0 0 1 ${p(a, 97.3)}" fill="none" stroke="#ffe08a" stroke-width="0.8" stroke-linecap="round"/>`;
    const miel = `<g fill="${MIEL_BORDE}" stroke="${MIEL_BORDE}" stroke-width="1.6" stroke-linejoin="round">${capaMiel}${cadaGoteron(goteron)}</g>
      <g fill="${MIEL}">${capaMiel}${cadaGoteron((g) => `${goteron(g)}<path d="M${f(-g.ancho * 0.18)} 0.5V${f(Math.max(0.6, g.largo * 0.6))}" stroke="#ffe08a" stroke-width="0.7" stroke-linecap="round"/>${gota(g)}`)}</g>
      ${brillo(128, 160)}${brillo(200, 232)}${brillo(300, 330)}`;
    return `<circle r="99" fill="#7a4a14" stroke="#3a200a" stroke-width="1.4"/>
      ${panal}${miel}${abejas}${filoDentro}`;
  }
  if (forma === "donut") {
    // Dónut: la masa tostada, el glaseado rosa con chorretones que caen hacia fuera, virutas de colores y un
    // brillo que da la vuelta despacio por encima del glaseado (.ruleta-viento)
    const azar = (n) => {
      const x = Math.sin(n * 45.164 + 9.7) * 31415.9265;
      return x - Math.floor(x);
    };
    let glaseado = "";
    for (let i = 0; i <= 180; i++) {
      const grados = i * 2;
      const chorreton = Math.max(0, Math.sin((grados * 9 * Math.PI) / 180) * 1.6 + Math.sin((grados * 4 * Math.PI) / 180) * 1.4 - 0.9);
      glaseado += `${i ? "L" : "M"}${p(grados, 95.4 + chorreton * 1.4)}`;
    }
    const virutas = Array.from({ length: 44 }, (_, i) => {
      const [x, y] = enAngulo(i * (360 / 44) + 4 * azar(i), 89.5 + 5 * azar(i + 0.4));
      const color = ["#ffffff", "#8fd8ff", "#ffe27a", "#7ad88a", "#c89bff", "#ff6a6a"][i % 6];
      return `<rect x="-1.3" y="-0.45" width="2.6" height="0.9" rx="0.45" fill="${color}" transform="translate(${f(x)} ${f(y)}) rotate(${f(azar(i + 0.7) * 180)})"/>`;
    }).join("");
    const brillo = `<path d="M${p(-30, 94)}A94 94 0 0 1 ${p(30, 94)}" fill="none" stroke="#ffffff" stroke-width="1.8" stroke-linecap="round" opacity="0.55"/>`;
    return `<circle r="99" fill="${aro}" stroke="#8a5a2a" stroke-width="1.4"/>
      <circle r="97.6" fill="none" stroke="#e8b87a" stroke-width="1" opacity="0.7"/>
      <path d="${glaseado}Z" fill="${diseno.filo}" stroke="#c2547a" stroke-width="0.9" stroke-linejoin="round"/>
      <circle r="88" fill="${diseno.filo}"/>
      ${virutas}${quieto ? brillo : `<g class="ruleta-viento" style="animation-duration: 14s">${brillo}</g>`}${filoDentro}`;
  }
  if (forma === "galaxia") {
    // Galaxia: el espacio, con una nebulosa de colores que gira despacio (dos capas, cada una a un lado:
    // .ruleta-niebla), un anillo de polvo de estrellas y estrellas que titilan, cada una a su tiempo (.ruleta-titila)
    const azar = (n) => {
      const x = Math.sin(n * 63.71 + 3.3) * 12543.234;
      return x - Math.floor(x);
    };
    const nube = (n, colores, semilla) => Array.from({ length: n }, (_, i) => {
      const radio = 92 + 4 * azar(semilla + i);
      const [x, y] = enAngulo((i * 360) / n + 10 * azar(semilla + i + 0.5), radio);
      return `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(5 + 4 * azar(semilla + i + 0.2))}" ry="${f(Math.min(3.4, 99 - radio))}" transform="rotate(${f((i * 360) / n)} ${f(x)} ${f(y)})" fill="${colores[i % colores.length]}" opacity="0.32"/>`;
    }).join("");
    const capa = (clase, dibujo) => (quieto ? dibujo : `<g class="ruleta-niebla ${clase}">${dibujo}</g>`);
    const estrellas = Array.from({ length: 22 }, (_, i) => {
      const [x, y] = enAngulo(i * (360 / 22) + 7 * azar(i + 9), 88.5 + 9.5 * azar(i + 7));
      const estrella = `<polygon points="${puntas(4, 1.6 + azar(i + 3), 0.4)}" fill="#ffffff"/>`;
      return `<g transform="translate(${f(x)} ${f(y)})">${quieto ? estrella : `<g class="ruleta-titila" style="animation-duration: ${f(1.6 + azar(i + 5) * 1.6)}s; animation-delay: ${f(-azar(i + 6) * 3)}s">${estrella}</g>`}</g>`;
    }).join("");
    return `<circle r="99" fill="${aro}" stroke="#3a2a6a" stroke-width="1.2"/>
      ${capa("", nube(18, ["#c050d0", "#5a7aff", "#8a3fa8"], 1))}${capa("otra", nube(14, ["#ff7ab8", "#4fd0ff"], 9))}
      ${capa("", `<circle r="93" fill="none" stroke="#c9a8ff" stroke-width="0.6" stroke-dasharray="0.6 2.4" opacity="0.8"/>`)}
      ${estrellas}${filoDentro}`;
  }
  if (forma === "dragon") {
    // Dragón (2026-12-16): el aro es su lomo, dos filas de escamas de jade que montan unas sobre otras, con la cresta de
    // púas por fuera y cuatro garras que agarran la rueda. Una ola de luz recorre las escamas (.ruleta-pixel-luz, cada
    // tramo a su tiempo). Además, dos dragones vuelan alrededor (extrasDeDiseno; en la miniatura, quietos al lado)
    const N = 60;                 // escamas por fila
    const PASO = 360 / N;
    const escama = (grados, base, alto) => {
      const medio = PASO * 0.52;
      return `M${p(grados - medio, base)}C${p(grados - medio, base + alto * 0.62)} ${p(grados - medio * 0.34, base + alto * 0.94)} ${p(grados, base + alto)}C${p(grados + medio * 0.34, base + alto * 0.94)} ${p(grados + medio, base + alto * 0.62)} ${p(grados + medio, base)}Z`;
    };
    // La fila de fuera va media escama girada, debajo de la de dentro
    const FILAS = [[89.8, 6, PASO / 2], [85.8, 6.2, 0]];
    const fila = ([base, alto, giro], tonos) => tonos.map((color, k) => {
      const d = Array.from({ length: N / 2 }, (_, i) => escama((i * 2 + k) * PASO + giro, base, alto)).join("");
      return `<path d="${d}" fill="${color}" stroke="#073028" stroke-width="0.7" stroke-linejoin="round"/>`;
    }).join("");
    const puas = Array.from({ length: 36 }, (_, i) => `M${p(i * 10 - 3.6, 93.6)}Q${p(i * 10 + 0.4, 96.2)} ${p(i * 10 + 2.8, 99.8)}Q${p(i * 10 + 4, 96.6)} ${p(i * 10 + 3.6, 93.6)}Z`).join("");
    const luz = quieto ? "" : Array.from({ length: N / 2 }, (_, i) => {
      const d = FILAS.map(([base, alto, giro], k) => escama((i * 2 + k) * PASO + giro, base, alto)).join("");
      return `<path class="ruleta-pixel-luz" style="animation-duration: 4.5s; animation-delay: ${f((i * 4.5) / (N / 2) - 4.5)}s" d="${d}" fill="#b8ffdc" stroke="#0f6b57" stroke-width="0.7"/>`;
    }).join("");
    const garras = [45, 135, 225, 315].map((g) => `<g transform="rotate(${g}) translate(0 -93)">
      <path d="M-8.4 -5.6Q0 -7.4 8.4 -5.6Q8.8 -1.8 6.2 -0.8Q4.6 -2.4 3 -0.4Q0 -2.4 -3 -0.4Q-4.6 -2.4 -6.2 -0.8Q-8.8 -1.8 -8.4 -5.6Z" fill="#2fae88" stroke="#073028" stroke-width="0.9" stroke-linejoin="round"/>
      ${[-5.6, 0, 5.6].map((x) => `<path d="M${f(x - 1.7)} -1.4Q${f(x - 1.3)} 3.4 ${f(x * 0.92)} 6.4Q${f(x + 1.5)} 3.2 ${f(x + 1.7)} -1.4Q${f(x)} -2.8 ${f(x - 1.7)} -1.4Z" fill="#fff2cf" stroke="#6a4410" stroke-width="0.8" stroke-linejoin="round"/>`).join("")}</g>`).join("");
    const posados = quieto ? `<g transform="translate(124 -50) scale(0.95)">${dragon("jade")}</g><g transform="translate(-124 62) scale(-0.8 0.8)">${dragon("oro")}</g>` : "";
    return `${posados}<path d="${puas}" fill="#ffb73a" stroke="#6a3a08" stroke-width="0.7" stroke-linejoin="round"/>
      <circle r="94.6" fill="${aro}" stroke="#073028" stroke-width="0.8"/>
      ${fila(FILAS[0], ["#1f8f70", "#27a07e"])}${fila(FILAS[1], ["#2fae88", "#3fc49a"])}${luz}
      <circle r="87" fill="none" stroke="${filo}" stroke-width="2"/><circle r="88.1" fill="none" stroke="#6a3a08" stroke-width="0.6"/>${garras}`;
  }
  if (forma === "navidad") {
    // Navidad (2026-12-16): una guirnalda de abeto con su cordón dorado, bolas que se balancean (.ruleta-mece), lucecitas de
    // colores que se encienden por turnos (.ruleta-titila), nieve cuajada por arriba y copos que caen por las
    // esquinas, por detrás de la rueda (.ruleta-nieva)
    const azar = (n) => {
      const x = Math.sin(n * 37.719 + 4.1) * 27183.117;
      return x - Math.floor(x);
    };
    const agujas = ["#1c6a38", "#2f8f4c", "#58b468"].map((color, k) => {
      const d = Array.from({ length: 150 }, (_, i) => {
        const g = (i * 360) / 150 + k * 0.8;
        const r0 = 89 + 6.4 * azar(i + k * 200);
        const largo = 3.4 + 1.8 * azar(i + k * 200 + 0.5);
        const r1 = Math.max(87.4, Math.min(98.6, r0 + (i % 2 ? 1 : -1) * largo * 0.75));
        return `M${p(g, r0)}L${p(g + 2.1, r1)}`;
      }).join("");
      return `<path d="${d}" fill="none" stroke="${color}" stroke-width="1.5" stroke-linecap="round"/>`;
    }).join("");
    let cordon = `M${p(0, 93)}`;
    for (let i = 0; i < 24; i++) cordon += `Q${p(i * 15 + 7.5, i % 2 ? 88.6 : 97)} ${p((i + 1) * 15, 93)}`;
    const BOLAS = [["#e8303c", "#8a0f1a", "#ffb0b0"], ["#f2c230", "#8a5c08", "#fff4c0"], ["#3f8fe8", "#143f7a", "#c4e2ff"], ["#c060d8", "#5a1c70", "#f0ccff"]];
    const bolas = Array.from({ length: 12 }, (_, k) => {
      const [color, borde, brillo] = BOLAS[k % 4];
      const bola = `<rect x="-1" y="-5.3" width="2" height="1.8" rx="0.4" fill="#ffe08a" stroke="#6a4a08" stroke-width="0.5"/>
        <circle r="3.9" fill="${color}" stroke="${borde}" stroke-width="0.9"/><path d="M-2.2 0.5Q0 1.7 2.2 0.5" fill="none" stroke="#ffffff" stroke-width="0.6" stroke-dasharray="0.9 0.6" opacity="0.8"/>
        <circle cx="-1.2" cy="-1.3" r="0.8" fill="${brillo}"/>`;
      const [x, y] = enAngulo(k * 30, 93.4);
      return `<g transform="translate(${f(x)} ${f(y)})">${quieto ? bola : `<g class="ruleta-mece" style="animation-delay: ${f(-k * 0.43)}s">${bola}</g>`}</g>`;
    }).join("");
    const lucecitas = Array.from({ length: 12 }, (_, k) => {
      const color = ["#ff6a6a", "#ffe14d", "#7affa0", "#7ad0ff"][k % 4];
      const [x, y] = enAngulo(k * 30 + 15, 93);
      const encendida = `<circle r="3.6" fill="${color}" opacity="0.4"/><circle r="1.9" fill="#ffffff"/>`;
      return `<g transform="translate(${f(x)} ${f(y)})"><circle r="2.1" fill="${color}" stroke="#0a2a15" stroke-width="0.6"/>${quieto ? encendida : `<g class="ruleta-titila" style="animation-duration: 2.4s; animation-delay: ${f(-(k % 4) * 0.6)}s">${encendida}</g>`}</g>`;
    }).join("");
    // La nieve de arriba: más gorda en lo alto y a nada en las puntas, con goterones por dentro
    const nieve = (desde, hasta, gordo, semilla) => {
      const fuera = [];
      const dentro = [];
      for (let i = 0; i <= 44; i++) {
        const t = i / 44;
        const g = desde + (hasta - desde) * t;
        const alto = Math.sin(Math.PI * t) ** 0.55;
        fuera.push(p(g, 97.6 + 2.2 * alto));
        dentro.unshift(p(g, 97.6 - gordo * alto * (0.62 + 0.38 * Math.sin(t * Math.PI * 11 + semilla))));
      }
      return `<polygon points="${[...fuera, ...dentro].join(" ")}" fill="#ffffff" stroke="#9cc0dc" stroke-width="0.8" stroke-linejoin="round"/>`;
    };
    const copos = Array.from({ length: 16 }, (_, k) => {
      const x = (k % 2 ? 1 : -1) * (72 + 25 * azar(k + 3));
      const r = 1.3 + 1.2 * azar(k + 60);
      const copo = `<circle r="${f(r)}" fill="#ffffff" stroke="#9cc0dc" stroke-width="0.5"/>`;
      if (quieto) return `<g transform="translate(${f(x)} ${f(((k % 4) < 2 ? -1 : 1) * (76 + 20 * azar(k + 30)))})">${copo}</g>`;
      return `<g transform="translate(${f(x)} 0)"><g class="ruleta-nieva" style="animation-duration: ${f(7 + 4 * azar(k + 90))}s; animation-delay: ${f(-11 * azar(k + 120))}s">${copo}</g></g>`;
    }).join("");
    return `${copos}<circle r="98.4" fill="${aro}" stroke="#0a2a15" stroke-width="1.4"/>${agujas}
      <path d="${cordon}" fill="none" stroke="#7a5208" stroke-width="2"/><path d="${cordon}" fill="none" stroke="${filo}" stroke-width="1.1"/>
      ${nieve(-68, 60, 6.6, 0.4)}${nieve(98, 122, 3.4, 1)}${nieve(232, 262, 3.8, 2)}${lucecitas}${bolas}
      <circle r="86.6" fill="none" stroke="#0a2a15" stroke-width="1.6"/>`;
  }
  if (forma === "reloj") {
    // Reloj antiguo (2026-12-16): bisel de latón, esfera de marfil con sus números romanos y sus minutos, la punta de la aguja,
    // que da la vuelta por el aro en un minuto, y engranajes que asoman por detrás del bisel, girando (.ruleta-viento)
    const LETRAS = { I: [2.1, "M1.05 0V6.4"], V: [4.2, "M0.4 0L2.1 6.4L3.8 0"], X: [4.2, "M0.4 0L3.8 6.4M3.8 0L0.4 6.4"] };
    const numero = (texto) => {
      const ancho = [...texto].reduce((suma, letra) => suma + LETRAS[letra][0], 0);
      let x = -ancho / 2;
      return [...texto].map((letra) => {
        const trazo = `<path transform="translate(${f(x)} -3.2)" d="${LETRAS[letra][1]}"/>`;
        x += LETRAS[letra][0];
        return trazo;
      }).join("");
    };
    const numeros = ["XII", "I", "II", "III", "IIII", "V", "VI", "VII", "VIII", "IX", "X", "XI"].map((texto, k) => {
      const [x, y] = enAngulo(k * 30, 91.6);
      return `<g transform="translate(${f(x)} ${f(y)}) rotate(${k * 30}) scale(1.08)">${numero(texto)}</g>`;
    }).join("");
    const minutos = (cada, r0, ancho) => `<path d="${Array.from({ length: 360 / cada }, (_, i) => `M${p(i * cada, r0)}L${p(i * cada, 96.6)}`).join("")}" stroke="#4a3010" stroke-width="${ancho}"/>`;
    const aguja = `<polygon points="${p(0, 97.4)} ${p(2.2, 91)} ${p(0, 86.6)} ${p(-2.2, 91)}" fill="#e03c34" stroke="#5a0f0c" stroke-width="0.8" stroke-linejoin="round"/>`;
    // Los engranajes, metidos detrás del bisel (2026-12-16, pedido: antes, sueltos en las esquinas): en cada diagonal, uno
    // grande del que asoma la mitad y, a cada lado, uno chico que engrana con él. Todos con el mismo tamaño de
    // diente y girando a la vez (cuantos más dientes, más despacio; los chicos, al revés): los dientes encajan siempre
    const DIENTE = 1.48;          // radio por cada diente
    const CENTRO = 0.3;           // dónde cae el medio del diente, en su paso
    const engranaje = (dientes, color) => {
      const r = dientes * DIENTE;
      const paso = 360 / dientes;
      const d = Array.from({ length: dientes }, (_, i) => `${i ? "L" : "M"}${p(i * paso, r - 1.8)}L${p((i + 0.14) * paso, r + 1.6)}L${p((i + 0.46) * paso, r + 1.6)}L${p((i + 0.6) * paso, r - 1.8)}`).join("");
      const agujeros = dientes > 8 ? [0, 60, 120, 180, 240, 300].map((a) => enAngulo(a, r * 0.46)).map(([x, y]) => `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r * 0.15)}" fill="#4a3010"/>`).join("") : "";
      return `<path d="${d}Z" fill="${color}" stroke="#4a3010" stroke-width="1" stroke-linejoin="round"/>
        <circle r="${f(r * 0.74)}" fill="none" stroke="#fff0c0" stroke-width="0.7" stroke-dasharray="1.6 1.2"/>${agujeros}
        <circle r="${f(Math.max(2, r * 0.16))}" fill="#4a3010"/>`;
    };
    const engranajes = [[45, 14, 1], [135, 15, -1], [225, 14, 1], [315, 13, -1]].map(([grados, dientes, hacia], k) => {
      const [LATON, COBRE] = k % 2 ? ["#b8763a", "#d8a440"] : ["#d8a440", "#b8763a"];
      const pone = ([x, y], giro, n, color, sentido) => {
        const rueda = engranaje(n, color);
        return `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(giro)})">${quieto ? rueda : `<g class="ruleta-viento" style="animation-duration: ${f(n * 1.3)}s${sentido < 0 ? "; animation-direction: reverse" : ""}">${rueda}</g>`}</g>`;
      };
      const LEJOS = 103;
      const CERCA = 99;
      const CHICO = 6;
      const grande = enAngulo(grados, LEJOS);
      const entreCentros = (dientes + CHICO) * DIENTE;
      const abre = (Math.acos((LEJOS ** 2 + CERCA ** 2 - entreCentros ** 2) / (2 * LEJOS * CERCA)) * 180) / Math.PI;
      const chicos = [-1, 1].map((lado) => {
        const centro = enAngulo(grados + lado * abre, CERCA);
        // Hacia dónde mira el chico desde el grande y, ahí, por dónde va el diente del grande: el hueco del chico, justo enfrente
        const hacia1 = (Math.atan2(centro[0] - grande[0], grande[1] - centro[1]) * 180) / Math.PI;
        const diente = (hacia1 * dientes) / 360 - CENTRO;
        return pone(centro, hacia1 + 180 - (360 / CHICO) * (CENTRO + 0.5 - diente), CHICO, COBRE, -hacia);
      }).join("");
      return chicos + pone(grande, 0, dientes, LATON, hacia);
    }).join("");
    // La sombra del bisel sobre ellos (solo ahí)
    const sombra = [45, 135, 225, 315].map((a) => `M${p(a - 23, 100)}A100 100 0 0 1 ${p(a + 23, 100)}`).join("");
    return `${engranajes}<path d="${sombra}" fill="none" stroke="#1a0f04" stroke-width="3.4" opacity="0.35"/><circle r="99" fill="${aro}" stroke="#4a3010" stroke-width="1.4"/>
      <circle r="97.9" fill="none" stroke="#ffe6a0" stroke-width="1.3" stroke-dasharray="1.4 1"/>
      <circle r="96.8" fill="#f9f0da" stroke="#4a3010" stroke-width="0.9"/>
      ${minutos(6, 95.5, 0.45)}${minutos(30, 95.2, 1.1)}
      <g fill="none" stroke="#3a2410" stroke-width="1.3" stroke-linecap="square" stroke-linejoin="miter">${numeros}</g>
      ${quieto ? `<g transform="rotate(50)">${aguja}</g>` : `<g class="ruleta-viento" style="animation-duration: 60s">${aguja}</g>`}
      <circle r="86.6" fill="none" stroke="#4a3010" stroke-width="3"/><circle r="86.6" fill="none" stroke="${filo}" stroke-width="1.6"/>`;
  }
  // ----- Las seis de 2026-12-16 (tercera tanda): pizza, fosil, circo, halloween, koi y tren -----
  // Algo puesto en el aro, en el ángulo g y a un radio: de pie, con la cabeza hacia fuera
  const enAro = (g, radio, dibujo) => `<g transform="rotate(${f(g)}) translate(0 ${f(-radio)})">${dibujo}</g>`;
  const azarFijo = (semilla) => (n) => {
    const x = Math.sin(n * 37.719 + semilla) * 27183.117;
    return x - Math.floor(x);
  };
  if (forma === "pizza") {
    // Pizza: el borde de masa tostada, el tomate, el queso que se derrite hacia dentro y, por el aro, pepperoni, albahaca,
    // aceitunas y champiñones
    const azar = azarFijo(2.3);
    const masa = Array.from({ length: 120 }, (_, i) => p(i * 3, 97.2 + 1.1 * Math.sin(i * 0.63) + 0.7 * Math.sin(i * 1.47))).join(" ");
    const tostado = Array.from({ length: 26 }, (_, i) => enAro(i * 13.8 + 5 * azar(i), 96.4, `<ellipse rx="${f(1.6 + 2.2 * azar(i + 40))}" ry="${f(0.7 + 0.5 * azar(i + 80))}"/>`)).join("");
    const queso = [...Array.from({ length: 180 }, (_, i) => p(i * 2, 91.6 + 1.3 * Math.sin(i * 0.49) + 0.8 * Math.sin(i * 1.05))), p(0, 91.6), p(0, 86.4), ...Array.from({ length: 60 }, (_, i) => p(-(i + 1) * 6, 86.4))].join(" ");
    const COSAS = [
      `<circle r="3.9" fill="#cf3f2c" stroke="#7a1810" stroke-width="0.9"/><circle r="2.7" fill="none" stroke="#ffb0a0" stroke-width="0.5" stroke-dasharray="1 0.8"/><circle cx="-1.2" cy="-0.9" r="0.6" fill="#8a2014"/><circle cx="1.3" cy="0.2" r="0.6" fill="#8a2014"/><circle cx="-0.2" cy="1.5" r="0.6" fill="#8a2014"/>`,
      `<path d="M-4.4 0.8C-2.6 -2.8 1.6 -3.4 4.6 -1.2C2.6 2.2 -1.6 3.2 -4.4 0.8Z" fill="#4fa83a" stroke="#1f5a1a" stroke-width="0.8" stroke-linejoin="round"/><path d="M-3.4 0.5Q0 -0.9 3.4 -0.9" fill="none" stroke="#1f5a1a" stroke-width="0.6"/>`,
      `<circle r="2.7" fill="#3a3440" stroke="#16121a" stroke-width="0.8"/><circle r="1.05" fill="#ffd25e" stroke="#16121a" stroke-width="0.6"/>`,
      `<path d="M-3.9 -0.3C-3.9 -3.2 3.9 -3.2 3.9 -0.3C3.9 1.1 1.5 0.9 1.3 0.8L1.5 3H-1.5L-1.3 0.8C-1.5 0.9 -3.9 1.1 -3.9 -0.3Z" fill="#fff6e4" stroke="#8a6a4a" stroke-width="0.8" stroke-linejoin="round"/><path d="M-2.3 -0.4Q0 -1.6 2.3 -0.4" fill="none" stroke="#c9a27e" stroke-width="0.6"/>`
    ];
    const cosas = Array.from({ length: 24 }, (_, k) => enAro(k * 15, 92.2, `<g transform="rotate(${Math.round(azar(k + 7) * 120 - 60)})">${COSAS[k % 4]}</g>`)).join("");
    return `<polygon points="${masa}" fill="${aro}" stroke="#7a4312" stroke-width="1.3" stroke-linejoin="round"/>
      <g fill="#b8702a">${tostado}</g><circle r="95" fill="none" stroke="#f6cf8a" stroke-width="0.8" stroke-dasharray="1.6 1.2"/>
      <circle r="90.4" fill="none" stroke="#8a1c10" stroke-width="7"/><circle r="90.4" fill="none" stroke="#de4a2e" stroke-width="5.6"/>
      <polygon points="${queso}" fill="${filo}" stroke="#c98a1a" stroke-width="0.7" stroke-linejoin="round"/>${cosas}
      <circle r="86.4" fill="none" stroke="#7a4312" stroke-width="1.6"/>`;
  }
  if (forma === "fosil") {
    // Fósil: un aro de roca con sus estratos y, incrustados, amonites, huesos, huellas y trilobites; las bombillas, de ámbar
    const azar = azarFijo(5.9);
    const roca = Array.from({ length: 72 }, (_, i) => p(i * 5 + 1.6 * azar(i), 96.6 + 2.3 * azar(i + 100))).join(" ");
    const estrato = (radio, onda, fase) => `M${Array.from({ length: 121 }, (_, i) => p(i * 3, radio + onda * Math.sin(i * 0.36 + fase) + onda * 0.6 * Math.sin(i * 0.16 + fase))).join("L")}Z`;
    const trazo = `stroke="#4e3519" stroke-width="0.9" stroke-linejoin="round" stroke-linecap="round"`;
    const HUESO = "#fbf1da";
    // La concha: una espiral que se abre, con sus costillas
    const vueltas = Array.from({ length: 46 }, (_, i) => {
      const a = i * 0.36;
      const r = 0.35 + i * 0.076;
      return [Math.cos(a) * r, Math.sin(a) * r];
    });
    const amonite = `<circle r="4.5" fill="${HUESO}" ${trazo}/><path d="M${vueltas.map(([x, y]) => `${f(x)} ${f(y)}`).join("L")}" fill="none" stroke="#8a6238" stroke-width="0.85" stroke-linecap="round"/>
      <path d="${Array.from({ length: 11 }, (_, i) => `M${p(i * 32.7, 3.1)}L${p(i * 32.7 + 9, 4.1)}`).join("")}" stroke="#8a6238" stroke-width="0.55" stroke-linecap="round"/>`;
    const hueso = `<path transform="rotate(24)" d="M-3.6 -0.9C-4.4 -2.7 -7 -1.8 -6 0C-7 1.8 -4.4 2.7 -3.6 0.9H3.6C4.4 2.7 7 1.8 6 0C7 -1.8 4.4 -2.7 3.6 -0.9Z" fill="${HUESO}" ${trazo}/>`;
    const huella = `<path d="M0 4.4C-1.7 4.2 -2.1 2.4 -1.5 0.9L-4.2 -1.8C-4.6 -2.9 -3.4 -3.4 -2.7 -2.7L-0.9 -0.7L-0.8 -4C-0.7 -5.1 0.7 -5.1 0.8 -4L0.9 -0.7L2.7 -2.7C3.4 -3.4 4.6 -2.9 4.2 -1.8L1.5 0.9C2.1 2.4 1.7 4.2 0 4.4Z" fill="#6e4d2a" stroke="#4e3519" stroke-width="0.7" stroke-linejoin="round"/>`;
    const trilobite = `<path d="M0 -4.7C2.9 -4.7 3.8 -2.4 3.2 0C2.9 2.4 1.5 4.8 0 4.8C-1.5 4.8 -2.9 2.4 -3.2 0C-3.8 -2.4 -2.9 -4.7 0 -4.7Z" fill="${HUESO}" ${trazo}/>
      <path d="M-3.2 -1.6Q0 -0.3 3.2 -1.6M-3.1 0.3Q0 1.5 3.1 0.3M-2.5 2Q0 3 2.5 2M-1 -1.1V4.2M1 -1.1V4.2" fill="none" stroke="#8a6238" stroke-width="0.55"/><circle cx="-1.4" cy="-2.8" r="0.55" fill="#4e3519"/><circle cx="1.4" cy="-2.8" r="0.55" fill="#4e3519"/>`;
    const FOSILES = [amonite, hueso, trilobite, huella];
    const fosiles = Array.from({ length: 24 }, (_, k) => enAro(k * 15, 92.6, FOSILES[(k + (k > 11 ? 1 : 0)) % 4])).join("");
    // Unas grietas, desde fuera
    const grietas = [22, 97, 143, 202, 262, 322].map((g) => `M${p(g, 98.4)}L${p(g + 1.2, 95.6)}L${p(g - 0.4, 93.4)}L${p(g + 1, 91)}M${p(g + 1.2, 95.6)}L${p(g + 3, 94.2)}`).join("");
    return `<polygon points="${roca}" fill="${aro}" stroke="#4e3519" stroke-width="1.4" stroke-linejoin="round"/>
      <path d="${estrato(95.4, 0.7, 0)}" fill="none" stroke="#d8b684" stroke-width="1.5"/><path d="${estrato(92.4, 0.8, 2)}" fill="none" stroke="#9a7446" stroke-width="2.2"/><path d="${estrato(89.4, 0.6, 4)}" fill="none" stroke="#e6cc9c" stroke-width="1.6"/>
      <path d="${grietas}" fill="none" stroke="#4e3519" stroke-width="0.8" stroke-linecap="round" stroke-linejoin="round"/>${fosiles}
      <circle r="86.6" fill="none" stroke="#4e3519" stroke-width="2.4"/><circle r="86.6" fill="none" stroke="${filo}" stroke-width="1" stroke-dasharray="2.4 1.6"/>`;
  }
  if (forma === "circo") {
    // Circo: la carpa a rayas alrededor, con su borde de ondas y sus estrellas; una luz que corre por la lona, y cuatro
    // banderines que ondean por detrás
    const lona = (k) => {
      const [a, b, c] = [k * 15 - 7.5, k * 15, k * 15 + 7.5];
      return `M${p(a, 87)}L${p(a, 95.8)}C${p(a + 0.6, 99.4)} ${p(b - 2.4, 99.6)} ${p(b, 99.2)}C${p(b + 2.4, 99.6)} ${p(c - 0.6, 99.4)} ${p(c, 95.8)}L${p(c, 87)}A87 87 0 0 0 ${p(a, 87)}Z`;
    };
    const rayas = Array.from({ length: 24 }, (_, k) => `<path d="${lona(k)}" fill="${k % 2 ? "#fff4dc" : "#e0313f"}" stroke="${k % 2 ? "#b89a6a" : "#7a0f1a"}" stroke-width="0.9" stroke-linejoin="round"/>`).join("");
    const puntadas = Array.from({ length: 24 }, (_, k) => `<path d="M${p(k * 15 - 5.6, 95.6)}Q${p(k * 15, 98.8)} ${p(k * 15 + 5.6, 95.6)}" stroke="${k % 2 ? "#c9a878" : "#ffb8bc"}"/>`).join("");
    const luz = quieto ? "" : Array.from({ length: 24 }, (_, k) => `<path class="ruleta-pixel-luz" style="animation-duration: 3.6s; animation-delay: ${f((k * 3.6) / 24 - 3.6)}s" d="${lona(k)}" fill="#fff3a0"/>`).join("");
    const adornos = Array.from({ length: 24 }, (_, k) => enAro(k * 15, 92, k % 2
      ? `<polygon points="0 -3 1.9 0 0 3 -1.9 0" fill="#2f6fd0" stroke="#14306a" stroke-width="0.7" stroke-linejoin="round"/>`
      : `<g${quieto ? "" : ` class="ruleta-florece" style="animation-duration: 1.8s; animation-delay: ${f(-(k % 4) * 0.45)}s"`}><polygon points="${puntas(5, 4.1, 1.9)}" fill="#ffd23f" stroke="#8a5c08" stroke-width="0.8" stroke-linejoin="round"/></g>`)).join("");
    const banderines = [[38, "#2f6fd0", "#14306a", 1], [56, "#ffd23f", "#8a5c08", 1], [-38, "#ffd23f", "#8a5c08", -1], [-56, "#2f6fd0", "#14306a", -1]].map(([g, color, borde, lado], k) => enAro(g, 96,
      `<path d="M0 0V-19" stroke="#5a3410" stroke-width="2.6" stroke-linecap="round"/><path d="M0 0V-19" stroke="#e0b060" stroke-width="1.2" stroke-linecap="round"/>
       <g transform="translate(0 -18)"><g${quieto ? "" : ` class="ruleta-mece" style="animation-duration: 1.4s; animation-delay: ${f(-k * 0.5)}s"`}><path d="M0 -0.4Q${lado * 5} -2 ${lado * 13} 3.6Q${lado * 6} 5 0 8Z" fill="${color}" stroke="${borde}" stroke-width="1" stroke-linejoin="round"/><path d="M${lado * 1.6} 1.2Q${lado * 5} 0.4 ${lado * 9} 3.2" fill="none" stroke="#ffffff" stroke-width="0.6" stroke-dasharray="1.2 0.9" opacity="0.8"/></g></g>
       <circle cy="-19.6" r="1.7" fill="#ffe680" stroke="#8a5c08" stroke-width="0.7"/>`)).join("");
    return `${banderines}${rayas}${luz}<g fill="none" stroke-width="0.6" stroke-dasharray="1.3 1">${puntadas}</g>${adornos}
      <circle r="87" fill="none" stroke="#7a4a08" stroke-width="2.8"/><circle r="87" fill="none" stroke="${filo}" stroke-width="1.5"/>`;
  }
  if (forma === "halloween") {
    // Halloween: un aro de noche con telarañas, calabazas que se encienden por turnos, arañitas que se descuelgan y la luna
    // asomando por detrás. Los murciélagos dan vueltas alrededor (extrasDeDiseno; en la miniatura, quietos al lado)
    const radios = Array.from({ length: 48 }, (_, i) => `M${p(i * 7.5, 87)}L${p(i * 7.5, 98)}`).join("");
    const tela = [90, 93.4, 96.8].map((r) => Array.from({ length: 48 }, (_, i) => `${i ? "" : `M${p(0, r)}`}Q${p(i * 7.5 + 3.75, r - 1.5)} ${p((i + 1) * 7.5, r)}`).join("")).join("");
    const calabaza = (k) => {
      const cara = `<path d="M-3 -1L-1.9 -2.8L-0.8 -1ZM0.8 -1L1.9 -2.8L3 -1ZM-3 0.6L-1.9 1.5L-1 0.8L0 1.7L1 0.8L1.9 1.5L3 0.6C2.4 3 -2.4 3 -3 0.6Z"`;
      return `<path d="M-0.8 -3.8C-0.8 -5.2 0 -5.8 1.6 -6L1.4 -4.8L0.9 -3.8Z" fill="#6a9a3a" stroke="#1f3a0c" stroke-width="0.6" stroke-linejoin="round"/>
        <ellipse cx="-2.9" rx="2.8" ry="3.9" fill="#f08420" stroke="#6a2a04" stroke-width="0.9"/><ellipse cx="2.9" rx="2.8" ry="3.9" fill="#f08420" stroke="#6a2a04" stroke-width="0.9"/><ellipse rx="2.9" ry="4.3" fill="#ff9c3a" stroke="#6a2a04" stroke-width="0.9"/>
        ${cara} fill="#4a1a04"/>${quieto ? `${cara} fill="#ffe14d"/>` : `<g class="ruleta-titila" style="animation-duration: 3.2s; animation-delay: ${f(-k * 0.8)}s">${cara} fill="#ffe14d"/></g>`}`;
    };
    const arana = (k) => {
      const patas = [-1, 1].map((l) => `M${l * 1.4} -0.6L${l * 3.4} -2.2L${l * 4.2} -0.6M${l * 1.6} 0.2L${l * 3.8} 0.2L${l * 4.4} 1.8M${l * 1.3} 1L${l * 3} 2.2L${l * 3.2} 3.8`).join("");
      const bicho = `<path d="M0 -5.6V-2" stroke="#d8c8f0" stroke-width="0.6"/><path d="${patas}" fill="none" stroke="#b6f06a" stroke-width="0.75" stroke-linecap="round" stroke-linejoin="round"/><circle r="2.1" fill="#7fc83a" stroke="#234a0c" stroke-width="0.8"/><circle cx="-0.8" cy="0.5" r="0.55" fill="#1a0f28"/><circle cx="0.8" cy="0.5" r="0.55" fill="#1a0f28"/>`;
      return `<g transform="rotate(180) scale(0.94)">${quieto ? bicho : `<g class="ruleta-mece" style="animation-delay: ${f(-k * 0.7)}s">${bicho}</g>`}</g>`;
    };
    const cosas = Array.from({ length: 12 }, (_, k) => enAro(k * 30, 92.6, k % 2 ? arana(k) : calabaza(k))).join("");
    const luna = `<g transform="translate(-79 -77)"><circle r="17" fill="#ffe9a8" stroke="#b8903a" stroke-width="1.4"/><circle r="14.4" fill="none" stroke="#b8903a" stroke-width="0.7" stroke-dasharray="1.7 1.3" opacity="0.6"/>
      <circle cx="-6" cy="-5" r="3" fill="#f0d080"/><circle cx="3" cy="-9" r="1.8" fill="#f0d080"/><circle cx="-9" cy="4" r="2" fill="#f0d080"/></g>`;
    const posados = quieto ? `<g transform="translate(124 -56) scale(1.5)">${MURCIELAGO_DIBUJO}</g><g transform="translate(-126 50) scale(1.2)">${MURCIELAGO_DIBUJO}</g>` : "";
    return `${luna}${posados}<circle r="99" fill="${aro}" stroke="#0f0718" stroke-width="1.6"/>
      <path d="${radios}${tela}" fill="none" stroke="#8a6cb8" stroke-width="0.7" stroke-linejoin="round"/>
      <circle r="98" fill="none" stroke="#ff8a1e" stroke-width="1.1" stroke-dasharray="3 1.8"/>${cosas}
      <circle r="86.6" fill="none" stroke="#0f0718" stroke-width="3"/><circle r="86.6" fill="none" stroke="${filo}" stroke-width="1.6"/>`;
  }
  if (forma === "koi") {
    // Estanque koi: un canal de agua con su borde de piedras; las carpas dan la vuelta nadando (cada tanda a su paso), por
    // debajo de los nenúfares, y unos juncos se mecen por detrás
    const azar = azarFijo(8.1);
    const piedras = Array.from({ length: 52 }, (_, i) => enAro((i * 360) / 52, 96.6, `<ellipse rx="${f(5 + 0.8 * azar(i))}" ry="${f(2.2 + 0.4 * azar(i + 60))}" fill="${["#a9b2b4", "#c6ccca", "#8d989c", "#b8b4a4"][Math.floor(azar(i + 120) * 4)]}" stroke="#4a5458" stroke-width="0.8"/>`)).join("");
    const ondas = (radio, n, desde) => Array.from({ length: n }, (_, i) => `M${p(desde + (i * 360) / n, radio)}Q${p(desde + (i * 360) / n + 2, radio - 1)} ${p(desde + (i * 360) / n + 4, radio)}T${p(desde + (i * 360) / n + 8, radio)}`).join("");
    // Una carpa de lado a lado (mira hacia donde gira: a la derecha, arriba del todo), con la cola y las aletas que se mueven
    const carpa = (color, mancha, borde, retraso) => `<g transform="scale(0.88)">
      <g transform="translate(-4.6 0)"><g${quieto ? "" : ` class="ruleta-mece" style="animation-duration: 0.9s; animation-delay: ${retraso}s"`}><path d="M1 0C-1.6 -0.6 -3.6 -2.8 -5.6 -2.6C-4.8 -1.2 -4.8 1.2 -5.6 2.6C-3.6 2.8 -1.6 0.6 1 0Z" fill="${mancha}" stroke="${borde}" stroke-width="0.7" stroke-linejoin="round"/></g></g>
      <path d="M2 -2C1.4 -3.8 0 -4.2 -1.4 -3.8L-0.6 -1.8ZM2 2C1.4 3.8 0 4.2 -1.4 3.8L-0.6 1.8Z" fill="${mancha}" stroke="${borde}" stroke-width="0.6" stroke-linejoin="round"/>
      <path d="M7 0C6.4 -2 3.6 -2.7 1 -2.5C-2 -2.2 -4 -0.9 -5 0C-4 0.9 -2 2.2 1 2.5C3.6 2.7 6.4 2 7 0Z" fill="${color}" stroke="${borde}" stroke-width="0.8"/>
      <path d="M3.6 -2.2C4.6 -1 4.4 1 3.4 1.6C2 1.4 1.8 -1.4 3.6 -2.2ZM-0.4 -1.9C0.8 -1.2 0.6 1.2 -0.8 1.8C-2.6 1.2 -2.6 -1 -0.4 -1.9Z" fill="${mancha}"/>
      <circle cx="5.2" cy="-1.2" r="0.45" fill="#1a1410"/><circle cx="5.2" cy="1.2" r="0.45" fill="#1a1410"/></g>`;
    const [BLANCA, NARANJA, ORO] = [["#fffaf0", "#f2602c", "#7a2a10"], ["#ff8a3a", "#fff4e0", "#7a2f08"], ["#ffd65a", "#f2a51c", "#7a5208"]];
    const tanda = (radio, desde, colores, dura) => {
      const peces = colores.map((color, k) => enAro(desde + (k * 360) / colores.length, radio, carpa(...color, f(-k * 0.23)))).join("");
      return quieto ? peces : `<g class="ruleta-viento" style="animation-duration: ${dura}s">${peces}</g>`;
    };
    const hoja = (giro) => `<g transform="rotate(${giro})"><path d="M0 0L2.6 -2.9A3.9 3.9 0 1 1 -0.8 -3.8Z" fill="#5fb04a" stroke="#1f5a24" stroke-width="0.8" stroke-linejoin="round"/><path d="M0 0L-3 1.2M0 0L0.6 3M0 0L3 1.2" stroke="#a8dc82" stroke-width="0.5" stroke-linecap="round"/></g>`;
    const nenufares = [0, 45, 75, 120, 165, 195, 240, 285, 330].map((g, k) => enAro(g, k % 2 ? 90.6 : 92, hoja(k * 77))).join("");
    const juncos = [-52, -45, -37, 36, 44, 53].map((g, k) => {
      const alto = [17, 24, 18, 19, 25, 16][k];
      const junco = `<path d="M0 2V${-alto}" stroke="#1f4a1c" stroke-width="2.2" stroke-linecap="round"/><path d="M0 2V${-alto}" stroke="#6fa83e" stroke-width="1.1" stroke-linecap="round"/><rect x="-1.8" y="${-alto - 1}" width="3.6" height="8.6" rx="1.8" fill="#8a5228" stroke="#3e2008" stroke-width="0.8"/><path d="M0 0Q${k % 2 ? 6 : -6} -6 ${k % 2 ? 7 : -7} -13" fill="none" stroke="#1f4a1c" stroke-width="2"/><path d="M0 0Q${k % 2 ? 6 : -6} -6 ${k % 2 ? 7 : -7} -13" fill="none" stroke="#8cc455" stroke-width="1"/>`;
      return enAro(g, 97, quieto ? junco : `<g class="ruleta-cuelga" style="animation-delay: ${f(-k * 0.8)}s">${junco}</g>`);
    }).join("");
    return `${juncos}<circle r="98.6" fill="#5a6468"/><circle r="95" fill="${aro}"/>
      <g fill="none" stroke="#7fd8d0" stroke-width="0.8" stroke-linecap="round"><path d="${ondas(93.6, 14, 0)}"/><path d="${ondas(90.6, 12, 13)}"/><path d="${ondas(88.4, 14, 6)}"/></g>
      ${tanda(91.5, 12, [BLANCA, NARANJA, ORO, NARANJA], 30)}${tanda(89.7, 52, [NARANJA, BLANCA, BLANCA], 43)}${piedras}${nenufares}
      <circle r="86.6" fill="none" stroke="#2a4a4c" stroke-width="2.6"/><circle r="86.6" fill="none" stroke="${filo}" stroke-width="1.3"/>`;
  }
  if (forma === "tren") {
    // Tren: la vía da la vuelta al aro, con su cielo, sus lomas y sus nubes; una locomotora con sus vagones la recorre
    // echando humo y pasa por dos túneles. Por fuera, en las esquinas, abetos, una casa, un molino y la estación
    const cielo = `<circle r="99" fill="${aro}" stroke="#2a1a10" stroke-width="1.4"/><circle r="97.4" fill="#aee2f6"/>`;
    const lomas = [...Array.from({ length: 180 }, (_, i) => p(i * 2, 92.2 + 1.6 * Math.sin(i * 0.28) + 1.1 * Math.sin(i * 0.63)))].join(" ");
    const nubes = [20, 64, 112, 158, 206, 244, 296, 340].map((g, k) => enAro(g, 95.2, `<path transform="scale(${k % 2 ? 0.8 : 1})" d="M-3.6 0.9C-5 0.6 -4.6 -1 -3.2 -0.8C-2.8 -2.3 -0.6 -2.3 -0.2 -1.2C0.8 -2.2 2.8 -1.6 2.6 -0.4C4.2 -0.5 4.2 0.9 3 0.9Z" fill="#ffffff" stroke="#7fb4cc" stroke-width="0.5"/>`)).join("");
    const traviesas = `<path d="${Array.from({ length: 90 }, (_, i) => `M${p(i * 4, 87.2)}L${p(i * 4, 89.4)}`).join("")}" stroke="#6a4420" stroke-width="1.7"/>`;
    const rueda = (x, r = 1.35) => `<circle cx="${x}" cy="${-r}" r="${r}" fill="#4a4450" stroke="#1c1820" stroke-width="0.6"/><circle cx="${x}" cy="${-r}" r="0.45" fill="#f0d080"/>`;
    const vagon = (color, borde, dentro) => `<path d="M-8.4 -1.9H-6.4M6.4 -1.9H8.4" stroke="#2a2430" stroke-width="1"/><path d="M-6.4 -6.6H6.4L5.8 -1.6H-5.8Z" fill="${color}" stroke="${borde}" stroke-width="0.8" stroke-linejoin="round"/>${dentro}${rueda(-3.6)}${rueda(3.6)}`;
    const carbon = `<path d="M-5.4 -6.6C-4.6 -8.4 -3 -7.8 -2.4 -8.4C-1 -9.2 0.4 -8 1.6 -8.6C3.4 -9 4.6 -8 5.4 -6.6Z" fill="#3a3540" stroke="#16121a" stroke-width="0.7" stroke-linejoin="round"/>`;
    const ventanas = (color) => [-4.2, -1.3, 1.6].map((x) => `<rect x="${x}" y="-5.5" width="2.2" height="2" rx="0.3" fill="#e8f8ff" stroke="${color}" stroke-width="0.4"/>`).join("");
    const techo = (color, borde) => `<path d="M-6.8 -6.4Q-6.4 -8 -5 -8H5Q6.4 -8 6.8 -6.4Z" fill="${color}" stroke="${borde}" stroke-width="0.7" stroke-linejoin="round"/>`;
    const humo = quieto ? `<g fill="#ffffff" stroke="#8a94a0" stroke-width="0.6"><circle cx="1.2" cy="-10" r="1.6"/><circle cx="-2" cy="-10.6" r="2.1"/></g>`
      : [0, 1, 2].map((k) => `<g transform="translate(3.6 -8.4)"><circle class="ruleta-humo" style="animation-delay: ${f(-k * 0.7)}s" r="2" fill="#ffffff" stroke="#8a94a0" stroke-width="0.6"/></g>`).join("");
    const locomotora = `${humo}<path d="M8.4 -1.2L6.4 -3.4V-1.2Z" fill="#ffd23f" stroke="#6a4a08" stroke-width="0.6" stroke-linejoin="round"/>
      <path d="M2.6 -6V-8.4H2L2.2 -9.4H5L5.2 -8.4H4.6V-6Z" fill="#3a3540" stroke="#16121a" stroke-width="0.6" stroke-linejoin="round"/>
      <rect x="-2.6" y="-6.4" width="9.4" height="4.6" rx="1.6" fill="#d8303c" stroke="#6a0c14" stroke-width="0.8"/><path d="M0.6 -6.2V-2M3.4 -6.2V-2" stroke="#ffd23f" stroke-width="0.7"/>
      <path d="M-7 -1.8V-8.4H-1.6V-1.8Z" fill="#b01e2c" stroke="#6a0c14" stroke-width="0.8" stroke-linejoin="round"/><rect x="-5.8" y="-7.2" width="3" height="2.4" rx="0.3" fill="#fff2b0" stroke="#6a0c14" stroke-width="0.4"/>
      <path d="M-7.9 -8.3H-0.8" stroke="#3a3540" stroke-width="1.3" stroke-linecap="round"/><circle cx="7" cy="-5.2" r="0.8" fill="#ffe680" stroke="#6a4a08" stroke-width="0.4"/>${rueda(-4.6, 1.9)}${rueda(0.4)}${rueda(4)}`;
    const VAGONES = [
      vagon("#4a5a70", "#1c2430", carbon), vagon("#2f8fd0", "#123f66", ventanas("#123f66") + techo("#f6f0e0", "#8a7a5a")),
      vagon("#f2b02c", "#7a5008", ventanas("#7a5008") + techo("#d8303c", "#6a0c14")), vagon("#4fa83a", "#1f5214", ventanas("#1f5214") + techo("#f6f0e0", "#8a7a5a"))
    ];
    const CADA = 10.4;
    const tren = enAro(0, 89.8, locomotora) + VAGONES.map((v, k) => enAro(-(k + 1) * CADA, 89.8, v)).join("");
    // Los túneles: un monte con su nieve que tapa la vía, y una boca de piedra a cada lado
    const tunel = [90, 270].map((g) => {
      const monte = [[-10, 88.4], [-9, 92], [-6.4, 93.4], [-4, 96.6], [-1.4, 96], [1.6, 98.8], [4, 96.4], [6.6, 94.4], [9, 92.4], [10, 88.4]];
      return `<polygon points="${monte.map(([a, r]) => p(g + a, r)).join(" ")}" fill="#8a7a6a" stroke="#3a2e24" stroke-width="1" stroke-linejoin="round"/>
        <polygon points="${[[-0.4, 96.7], [1.6, 98.8], [3.4, 97], [2.6, 96.2], [1.4, 96.9], [0.6, 95.9]].map(([a, r]) => p(g + a, r)).join(" ")}" fill="#ffffff" stroke="#9ab4c4" stroke-width="0.5" stroke-linejoin="round"/>
        <path d="M${p(g - 5.6, 92)}L${p(g - 4.2, 93.4)}M${p(g + 3.6, 93.2)}L${p(g + 5.4, 92)}M${p(g - 1, 92.6)}L${p(g + 0.8, 94)}" stroke="#5a4c40" stroke-width="0.8" stroke-linecap="round"/>
        ${[-10, 10].map((a) => enAro(g + a, 88.4, `<rect x="-1.5" y="-9" width="3" height="10" rx="1.2" fill="#c8bca8" stroke="#3a2e24" stroke-width="0.8"/><path d="M-1.4 -6H1.4M-1.4 -3H1.4" stroke="#3a2e24" stroke-width="0.5"/>`)).join("")}`;
    }).join("");
    const abeto = (x, e) => `<g transform="translate(${x} 1) scale(${e})"><path d="M0 1V-4" stroke="#5a3410" stroke-width="2.2"/>${[[-3, 6], [-7.4, 5], [-11.2, 3.8]].map(([y, w]) => `<path d="M${-w} ${y}L0 ${y - 7}L${w} ${y}Z" fill="#3f9a4e" stroke="#14461f" stroke-width="0.9" stroke-linejoin="round"/>`).join("")}</g>`;
    const casa = `<path d="M-6 1V-8H6V1Z" fill="#ffe6b8" stroke="#6a4420" stroke-width="0.9"/><path d="M-8 -7.4L0 -14.4L8 -7.4Z" fill="#d8504a" stroke="#6a1814" stroke-width="0.9" stroke-linejoin="round"/><rect x="-1.6" y="-4.6" width="3.4" height="5.6" fill="#8a5228" stroke="#4a2408" stroke-width="0.6"/><rect x="-4.8" y="-5.6" width="2.2" height="2.2" fill="#9fdcf6" stroke="#6a4420" stroke-width="0.5"/>`;
    const aspas = `<path d="M-0.9 0L-1.6 -10H1.6L0.9 0ZM0 -0.9L10 -1.6V1.6L0 0.9ZM-0.9 0L-1.6 10H1.6L0.9 0ZM0 -0.9L-10 -1.6V1.6L0 0.9Z" fill="#fffaf0" stroke="#6a5a40" stroke-width="0.7" stroke-linejoin="round"/><circle r="1.3" fill="#ffd23f" stroke="#6a4a08" stroke-width="0.6"/>`;
    const molino = `<path d="M-5 1L-3 -13H3L5 1Z" fill="#f2e2c4" stroke="#6a4a20" stroke-width="0.9" stroke-linejoin="round"/><path d="M-4 -12.6Q0 -18 4 -12.6Z" fill="#b8503a" stroke="#5a1c10" stroke-width="0.9" stroke-linejoin="round"/><g transform="translate(0 -12.4)">${quieto ? `<g transform="rotate(25)">${aspas}</g>` : `<g class="ruleta-viento" style="animation-duration: 7s">${aspas}</g>`}</g>`;
    const estacion = `<path d="M-9 1V-6.4H9V1Z" fill="#f6d8a0" stroke="#6a4420" stroke-width="0.9"/><path d="M-11 -6H11L8.4 -10H-8.4Z" fill="#3f7fb8" stroke="#14385a" stroke-width="0.9" stroke-linejoin="round"/><path d="M-3.4 -9.6V-15H3.4V-9.6Z" fill="#ffe6b8" stroke="#6a4420" stroke-width="0.8"/><path d="M-4.6 -14.6L0 -18.4L4.6 -14.6Z" fill="#d8504a" stroke="#6a1814" stroke-width="0.8" stroke-linejoin="round"/><circle cy="-12.2" r="1.9" fill="#ffffff" stroke="#4a2c10" stroke-width="0.6"/><path d="M0 -13.3V-12.2H0.9" fill="none" stroke="#4a2c10" stroke-width="0.5"/><rect x="-6.6" y="-4.4" width="3" height="5.2" fill="#8a5228"/><rect x="3" y="-4.4" width="3.6" height="2.6" fill="#9fdcf6" stroke="#6a4420" stroke-width="0.5"/>`;
    const pueblo = [[36, abeto(-3, 0.95) + abeto(5, 0.75)], [47, casa], [57, abeto(0, 0.85)], [128, abeto(0, 0.9)], [138, molino], [148, abeto(0, 0.75)], [215, abeto(0, 0.8)], [226, casa], [237, abeto(0, 0.9)], [306, abeto(0, 0.85)], [317, estacion], [328, abeto(1, 0.8)]]
      .map(([g, dibujo]) => enAro(g, 98, dibujo)).join("");
    return `${pueblo}${cielo}<polygon points="${lomas}" fill="#86cc6a" stroke="#3f8a34" stroke-width="0.8" stroke-linejoin="round"/>${nubes}
      <circle r="89.6" fill="#b89a6a" stroke="#6a5030" stroke-width="0.8"/>${traviesas}<circle r="89.7" fill="none" stroke="#3c4250" stroke-width="1.3"/><circle r="89.8" fill="none" stroke="#c8d0dc" stroke-width="0.6"/>
      ${quieto ? `<g transform="rotate(38)">${tren}</g>` : `<g class="ruleta-viento" style="animation-duration: 22s">${tren}</g>`}${tunel}
      <circle r="86.5" fill="none" stroke="#2a1a10" stroke-width="2.6"/><circle r="86.5" fill="none" stroke="${filo}" stroke-width="1.3"/>`;
  }
  if (forma === "neon") {
    // Tubos de luz
    const brillo = `style="filter: drop-shadow(0 0 2.5px ${filo})"`;
    return `<circle r="99" fill="${aro}"/>
      <circle r="97" fill="none" stroke="${filo}" stroke-width="1.5" ${brillo}/>
      <circle r="88.4" fill="none" stroke="${diseno.luces}" stroke-width="1.5" ${brillo}/>`;
  }
  return `${liso}${filoDentro}`;
}

// ---------- Las bombillas ----------

// La forma de una, centrada en 0 0 (con la punta hacia arriba: se gira para que mire hacia fuera)
function formaLuz(forma, r) {
  if (forma === "estrella") return `<polygon points="${puntas(5, r * 1.45, r * 0.6)}"/>`;
  if (forma === "copo") return `<polygon points="${puntas(6, r * 1.4, r * 0.45)}"/>`;
  if (forma === "corazon") {
    const s = r * 0.62;
    return `<path d="M0 ${f(s * 2)}C${f(-s * 3.2)} ${f(-s * 0.2)} ${f(-s * 1.4)} ${f(-s * 2.6)} 0 ${f(-s * 0.9)}C${f(s * 1.4)} ${f(-s * 2.6)} ${f(s * 3.2)} ${f(-s * 0.2)} 0 ${f(s * 2)}Z"/>`;
  }
  if (forma === "llama") return `<path d="M0 ${f(-r * 1.6)}C${f(r * 0.9)} ${f(-r * 0.4)} ${f(r * 1.1)} ${f(r * 0.4)} 0 ${f(r * 1.1)}C${f(-r * 1.1)} ${f(r * 0.4)} ${f(-r * 0.9)} ${f(-r * 0.4)} 0 ${f(-r * 1.6)}Z"/>`;
  if (forma === "hoja") return `<path d="M0 ${f(r * 1.4)}C${f(r * 1.3)} ${f(r * 0.4)} ${f(r * 1.1)} ${f(-r * 0.9)} 0 ${f(-r * 1.5)}C${f(-r * 1.1)} ${f(-r * 0.9)} ${f(-r * 1.3)} ${f(r * 0.4)} 0 ${f(r * 1.4)}Z"/>`;
  if (forma === "rayo") return `<polygon points="${f(r * 0.35)} ${f(-r * 1.6)} ${f(-r * 0.85)} ${f(r * 0.2)} ${f(-r * 0.05)} ${f(r * 0.2)} ${f(-r * 0.4)} ${f(r * 1.6)} ${f(r * 0.85)} ${f(-r * 0.25)} ${f(r * 0.05)} ${f(-r * 0.25)}"/>`;
  if (forma === "rombo") return `<polygon points="0 ${f(-r * 1.4)} ${f(r * 0.85)} 0 0 ${f(r * 1.4)} ${f(-r * 0.85)} 0"/>`;
  if (forma === "burbuja") {
    // Un aro (la pompa) con su brillo: se ve el color de detrás por dentro
    const fuera = r * 1.25;
    const dentro = r * 0.85;
    return `<path fill-rule="evenodd" d="M${f(-fuera)} 0A${f(fuera)} ${f(fuera)} 0 1 0 ${f(fuera)} 0A${f(fuera)} ${f(fuera)} 0 1 0 ${f(-fuera)} 0ZM${f(-dentro)} 0A${f(dentro)} ${f(dentro)} 0 1 1 ${f(dentro)} 0A${f(dentro)} ${f(dentro)} 0 1 1 ${f(-dentro)} 0Z"/>
      <circle cx="${f(-r * 0.35)}" cy="${f(-r * 0.35)}" r="${f(r * 0.32)}"/>`;
  }
  if (forma === "caramelo") {
    // Un caramelo envuelto, tumbado a lo largo del aro: el centro y las dos puntas del envoltorio
    return `<ellipse rx="${f(r * 0.95)}" ry="${f(r * 0.75)}"/>
      <polygon points="${f(-r * 0.7)} 0 ${f(-r * 1.8)} ${f(-r * 0.8)} ${f(-r * 1.8)} ${f(r * 0.8)}"/>
      <polygon points="${f(r * 0.7)} 0 ${f(r * 1.8)} ${f(-r * 0.8)} ${f(r * 1.8)} ${f(r * 0.8)}"/>`;
  }
  if (forma === "fantasma") {
    // Un fantasmita (cabeza redonda hacia fuera, bajo en picos) con los ojos huecos
    const ojo = (x) => `M${f(x - r * 0.24)} ${f(-r * 0.2)}a${f(r * 0.24)} ${f(r * 0.3)} 0 1 0 ${f(r * 0.48)} 0a${f(r * 0.24)} ${f(r * 0.3)} 0 1 0 ${f(-r * 0.48)} 0Z`;
    return `<path fill-rule="evenodd" d="M${f(-r)} ${f(r * 1.3)}V${f(-r * 0.3)}A${f(r)} ${f(r)} 0 0 1 ${f(r)} ${f(-r * 0.3)}V${f(r * 1.3)}L${f(r * 0.5)} ${f(r * 0.85)}L0 ${f(r * 1.3)}L${f(-r * 0.5)} ${f(r * 0.85)}Z${ojo(-r * 0.4)}${ojo(r * 0.4)}"/>`;
  }
  if (forma === "diamante") {
    // Una gema tallada: la mesa arriba y la punta hacia la rueda
    return `<polygon points="${f(-r * 0.6)} ${f(-r * 1.1)} ${f(r * 0.6)} ${f(-r * 1.1)} ${f(r * 1.15)} ${f(-r * 0.35)} 0 ${f(r * 1.4)} ${f(-r * 1.15)} ${f(-r * 0.35)}"/>`;
  }
  if (forma === "flor") {
    // Una flor de cerezo: cinco pétalos (del color de la bombilla) y el centro rosa fuerte
    return `${[0, 72, 144, 216, 288].map((g) => {
      const [x, y] = enAngulo(g, r * 0.62);
      return `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(r * 0.5)}" ry="${f(r * 0.66)}" transform="rotate(${g} ${f(x)} ${f(y)})"/>`;
    }).join("")}<circle r="${f(r * 0.38)}" fill="#e8608a"/>`;
  }
  if (forma === "pixel") return `<rect x="${f(-r * 0.9)}" y="${f(-r * 0.9)}" width="${f(r * 1.8)}" height="${f(r * 1.8)}" shape-rendering="crispEdges"/>`;
  if (forma === "celda") {
    // Una celda de panal: un hexágono con la punta hacia fuera
    return `<polygon points="${Array.from({ length: 6 }, (_, i) => p(i * 60, r * 1.3)).join(" ")}"/>`;
  }
  if (forma === "ambar") return `<path d="M0 ${f(-r * 1.5)}C${f(r * 0.7)} ${f(-r * 0.6)} ${f(r * 1.1)} ${f(r * 0.1)} ${f(r * 0.9)} ${f(r * 0.7)}C${f(r * 0.5)} ${f(r * 1.4)} ${f(-r * 0.5)} ${f(r * 1.4)} ${f(-r * 0.9)} ${f(r * 0.7)}C${f(-r * 1.1)} ${f(r * 0.1)} ${f(-r * 0.7)} ${f(-r * 0.6)} 0 ${f(-r * 1.5)}Z"/><path d="M${f(-r * 0.4)} ${f(r * 0.1)}V${f(r * 0.7)}" stroke="#fff4c8" stroke-width="${f(r * 0.24)}" stroke-linecap="round"/>`;
  if (forma === "maiz") {
    // Un caramelo de maíz: la punta blanca (hacia fuera), el medio naranja y la base amarilla
    const corte = (y) => f(((y + r * 1.5) / (r * 2.7)) * r * 1.15);
    const [y1, y2] = [-r * 0.5, r * 0.4];
    return `<path d="M0 ${f(-r * 1.5)}L${f(r * 1.15)} ${f(r * 1.2)}H${f(-r * 1.15)}Z" stroke-linejoin="round"/>
      <path d="M0 ${f(-r * 1.5)}L${corte(y2)} ${f(y2)}H-${corte(y2)}Z" fill="#ff8a1e" stroke="none"/><path d="M0 ${f(-r * 1.5)}L${corte(y1)} ${f(y1)}H-${corte(y1)}Z" fill="#ffffff" stroke="none"/>`;
  }
  if (forma === "loto") {
    const petalo = (g, largo) => `<ellipse cy="${f(-r * largo)}" rx="${f(r * 0.36)}" ry="${f(r * 0.62)}" transform="rotate(${g})"/>`;
    return `${[0, 60, 120, 180, 240, 300].map((g) => petalo(g, 0.62)).join("")}<circle r="${f(r * 0.36)}" fill="#ffd23f"/>`;
  }
  // (pegado al borde de fuera: por debajo pasa el tren)
  if (forma === "farol") return `<circle cy="${f(-r * 2.15)}" r="${f(r * 0.5)}"/>`;
  if (forma === "clavo") return `<rect x="${f(-r * 0.9)}" y="${f(-r * 0.9)}" width="${f(r * 1.8)}" height="${f(r * 1.8)}" rx="${f(r * 0.4)}"/>`;
  return `<circle r="${f(r)}"/>`;
}

// cuantas bombillas, a qué radio y de qué tamaño. Cada una lleva la clase «ruleta-luz» (y «impar» las
// alternas: css/ruleta.css las hace parpadear); en la miniatura van con su color (color(i)).
export function lucesSVG(diseno, { cuantas = 24, radio = 92.7, tamano = 2.6, color = null, clase = "ruleta-luz" } = {}) {
  const forma = (diseno && diseno.forma && diseno.forma.luz) || "bola";
  const dibujo = formaLuz(forma, tamano);
  return Array.from({ length: cuantas }, (_, i) => {
    const grados = (i + 0.5) * (360 / cuantas);
    const [x, y] = enAngulo(grados, radio);
    const relleno = color ? ` fill="${color(i)}"` : "";
    return `<g class="${clase} ${i % 2 ? "impar" : ""}" transform="translate(${f(x)} ${f(y)}) rotate(${f(grados)})"${relleno}>${dibujo}</g>`;
  }).join("");
}

// ---------- El centro (el botón de girar): siempre el logo de la web, con los colores del diseño ----------
//
// El logo (el mismo que el de la ruleta clásica, en index.html): la pieza de arriba, la de abajo y la cruz
// (la que da un cuarto de vuelta al pasar el ratón: js/comun/logo.js, girarCruz). Cada diseño le pone sus
// colores (un color o un degradado [de, a]) y los del botón: fondo y borde (CSS) y relleno (un color liso,
// para la miniatura).

const LOGO_ARRIBA = "M253.52,126.39c-8.45,0-15.32-6.87-15.32-15.32v-20.12c0-13.06-10.59-23.65-23.65-23.65h-20.12c-1.75,0-3.46-.29-5.07-.86-2.55-.9-5.22-1.35-7.89-1.35s-5.33.45-7.89,1.35c-1.62.57-3.32.86-5.07.86h-33.17c-1.75,0-3.46-.29-5.08-.86-2.55-.9-5.22-1.35-7.88-1.35s-5.33.45-7.88,1.35c-1.62.57-3.33.86-5.08.86h-20.12c-13.06,0-23.65,10.59-23.65,23.65v20.12c0,8.45-6.87,15.32-15.32,15.32H17.15c-8.45,0-15.32-6.87-15.32-15.32v-33.17c0-8.45,6.87-15.32,15.32-15.32h20.12c13.06,0,23.65-10.59,23.65-23.65v-20.12c0-8.45,6.87-15.32,15.32-15.32h33.17c1.75,0,3.46.29,5.08.86,2.55.9,5.22,1.35,7.88,1.35s5.33-.45,7.88-1.35c1.62-.57,3.33-.86,5.08-.86h33.17c1.75,0,3.46.29,5.07.86,2.55.9,5.22,1.35,7.89,1.35s5.33-.45,7.89-1.35c1.62-.57,3.32-.86,5.07-.86h33.17c8.45,0,15.32,6.87,15.32,15.32v20.13c0,13.06,10.59,23.65,23.65,23.65h20.12c8.45,0,15.32,6.87,15.32,15.32v33.17c0,8.45-6.87,15.32-15.32,15.32h-33.17Z";
const LOGO_ABAJO = "M194.27,303.53c-1.75,0-3.45-.29-5.07-.86-2.55-.9-5.21-1.35-7.87-1.35s-5.32.45-7.87,1.35c-1.62.57-3.32.86-5.07.86h-33.13c-1.75,0-3.45-.29-5.07-.86-2.55-.9-5.21-1.35-7.87-1.35s-5.32.45-7.87,1.35c-1.61.57-3.32.86-5.07.86h-33.13c-8.44,0-15.3-6.86-15.3-15.3v-20.09c0-13.04-10.57-23.62-23.62-23.62h-20.09c-8.44,0-15.3-6.86-15.3-15.3v-33.13c0-8.44,6.86-15.3,15.3-15.3h33.13c8.44,0,15.3,6.86,15.3,15.3v20.09c0,13.04,10.57,23.62,23.62,23.62h20.09c1.75,0,3.45.29,5.07.86,2.55.9,5.21,1.35,7.87,1.35s5.32-.45,7.87-1.35c1.61-.57,3.32-.86,5.07-.86h33.13c1.75,0,3.46.29,5.07.86,2.55.9,5.21,1.35,7.87,1.35s5.32-.45,7.87-1.35c1.61-.57,3.32-.86,5.07-.86h20.09c13.04,0,23.62-10.57,23.62-23.62v-20.09c0-8.44,6.86-15.3,15.3-15.3h33.13c8.44,0,15.3,6.86,15.3,15.3v33.13c0,8.44-6.86,15.3-15.3,15.3h-20.09c-13.04,0-23.62,10.57-23.62,23.62v20.09c0,8.44-6.86,15.3-15.3,15.3h-33.13Z";
const LOGO_CRUZ = "M87.77,197.5c-4.35-4.35-4.35-11.43,0-15.78l11.38-11.38c9.22-9.22,9.22-24.17,0-33.4l-11.38-11.38c-4.35-4.35-4.35-11.43,0-15.78l20.19-20.19c4.35-4.35,11.43-4.35,15.78,0l11.38,11.38c9.22,9.22,24.17,9.22,33.4,0l11.38-11.38c4.35-4.35,11.43-4.35,15.78,0l20.19,20.19c4.35,4.35,4.35,11.43,0,15.78l-11.38,11.38c-9.22,9.22-9.22,24.17,0,33.4l11.38,11.38c4.35,4.35,4.35,11.43,0,15.78l-20.19,20.19c-4.35,4.35-11.43,4.35-15.78,0l-11.38-11.38c-9.22-9.22-24.17-9.22-33.4,0l-11.38,11.38c-4.35,4.35-11.43,4.35-15.78,0l-20.19-20.19ZM168.52,134.36c-9.22-9.22-24.17-9.22-33.4,0l-2.57,2.57c-9.22,9.22-9.22,24.17,0,33.4l2.57,2.57c9.22,9.22,24.17,9.22,33.4,0l2.57-2.57c9.22-9.22,9.22-24.17,0-33.4l-2.57-2.57Z";

const CENTROS = {
  "ruleta-pastel": {
    fondo: "radial-gradient(circle at 40% 35%, #fffaf0, #f1e4d6)", borde: "#c9a27e", relleno: "#fff6e0",
    arriba: ["#ff9aa8", "#ffc58a"], abajo: ["#8fc8ff", "#c9a2ff"], cruz: ["#8fe8a8", "#ffe27a"]
  },
  "ruleta-madera": {
    fondo: "radial-gradient(circle at 40% 35%, #a0522d, #6f4518 70%, #4a2c17)", borde: "#4a2c17", relleno: "#6f4518",
    arriba: "#e0b060", abajo: "#f3dcae", cruz: "#fff1d6"
  },
  "ruleta-hielo": {
    fondo: "radial-gradient(circle at 40% 35%, #2f6f8f, #17425a 70%, #0f2a3a)", borde: "#0f2a3a", relleno: "#17425a",
    arriba: ["#6cc6f0", "#a9e4ff"], abajo: "#e8fbff", cruz: "#ffffff"
  },
  "ruleta-fuego": {
    fondo: "radial-gradient(circle at 45% 40%, #6a1a08, #3a0d05 70%)", borde: "#1c0602", relleno: "#3a0d05",
    arriba: ["#ff3b1f", "#ff8a00"], abajo: ["#ffd000", "#ffb300"], cruz: "#fff3c4"
  },
  "ruleta-noche": {
    fondo: "radial-gradient(circle at 40% 35%, #2e2a6b, #14183a 70%)", borde: "#0c0f26", relleno: "#1b1f4b",
    arriba: "#7a66d0", abajo: "#c9c9ff", cruz: "#fff6a8"
  },
  "ruleta-neon": {
    fondo: "radial-gradient(circle, #1d1238, #120a24 70%)", borde: "#00f0ff", relleno: "#120a24",
    arriba: "#ff2bd6", abajo: "#00f0ff", cruz: "#ffffff", brillo: true
  },
  "ruleta-planta": {
    fondo: "radial-gradient(circle at 40% 35%, #6b4a2f, #4a3220 70%, #2e1d12)", borde: "#2e1d12", relleno: "#4a3220",
    arriba: ["#5bb84a", "#a8d86a"], abajo: "#cfe8a0", cruz: "#ff8fbf"
  },
  "ruleta-oceano": {
    fondo: "radial-gradient(circle at 40% 35%, #14a3a8, #0b4f6c 70%, #06283d)", borde: "#06283d", relleno: "#0b4f6c",
    arriba: ["#3fd6c6", "#14a3a8"], abajo: "#f4dca0", cruz: "#ff8a6a"
  },
  "ruleta-caramelo": {
    fondo: "radial-gradient(circle at 40% 35%, #ffffff, #ffe4ea 70%, #f6c2cc)", borde: "#c41e3a", relleno: "#fff0f3",
    arriba: ["#e8304a", "#ff7a8a"], abajo: ["#6fd0a0", "#9fe8c4"], cruz: "#c41e3a"
  },
  "ruleta-espectral": {
    fondo: "radial-gradient(circle at 45% 40%, #3a1f5a, #1a0d2e 70%)", borde: "#0c0618", relleno: "#1a0d2e",
    arriba: ["#8a4fe0", "#c08aff"], abajo: ["#5fff9a", "#a8ffcc"], cruz: "#ffffff", brillo: true
  },
  "ruleta-tesoro": {
    fondo: "radial-gradient(circle at 40% 35%, #8a1a2a, #5a0d1a 70%, #3a0610)", borde: "#c9961a", relleno: "#5a0d1a",
    arriba: ["#fff0a0", "#e0a10c"], abajo: ["#ffd23f", "#c9961a"], cruz: "#e0294a"
  },
  "ruleta-sakura": {
    fondo: "radial-gradient(circle at 40% 35%, #fff0f5, #f7b8cc 70%, #e88aa8)", borde: "#5a3a30", relleno: "#ffe4ec",
    arriba: ["#c2547a", "#e8608a"], abajo: ["#8a5a48", "#5a3a30"], cruz: "#ffffff"
  },
  "ruleta-retro": {
    fondo: "radial-gradient(circle at 40% 35%, #4a7a2a, #306230 70%, #0f380f)", borde: "#0f380f", relleno: "#306230",
    arriba: "#9bbc0f", abajo: "#8bac0f", cruz: "#c4d86a"
  },
  "ruleta-colmena": {
    fondo: "radial-gradient(circle at 40% 35%, #ffd65a, #e08a12 70%, #8a5418)", borde: "#5a3410", relleno: "#e08a12",
    arriba: ["#fff0b0", "#ffd65a"], abajo: ["#4a3018", "#2a1a0a"], cruz: "#ffffff"
  },
  "ruleta-donut": {
    fondo: "radial-gradient(circle at 40% 35%, #fff0d6, #e8b87a 70%, #d9a066)", borde: "#8a5a2a", relleno: "#f3d3a3",
    arriba: ["#ff8fb8", "#ffb3d1"], abajo: ["#8fd8ff", "#5ab8e8"], cruz: "#c2547a"
  },
  "ruleta-galaxia": {
    fondo: "radial-gradient(circle at 45% 40%, #3a1f6b, #14103a 70%, #0a0a1f)", borde: "#05050f", relleno: "#14103a",
    arriba: ["#c9a8ff", "#8a3fa8"], abajo: ["#7fb8ff", "#3f5fb8"], cruz: "#ffffff", brillo: true
  },
  "ruleta-dragon": {
    fondo: "radial-gradient(circle at 40% 35%, #1f8f70, #0f5a48 70%, #073028)", borde: "#073028", relleno: "#0f5a48",
    arriba: ["#ffd23f", "#ff9a3a"], abajo: ["#7affc8", "#34b88e"], cruz: "#fff2cf"
  },
  "ruleta-navidad": {
    fondo: "radial-gradient(circle at 40% 35%, #d8303c, #a8182a 70%, #6a0c18)", borde: "#6a0c18", relleno: "#b81c2e",
    arriba: "#ffffff", abajo: ["#58b468", "#2f8f4c"], cruz: "#ffd65a"
  },
  "ruleta-reloj": {
    fondo: "radial-gradient(circle at 40% 35%, #fffaf0, #f3e6c8 70%, #d8c090)", borde: "#4a3010", relleno: "#f3e6c8",
    arriba: ["#d8a440", "#a8741c"], abajo: ["#34507a", "#1f2f4d"], cruz: "#7a2030"
  },
  "ruleta-pizza": {
    fondo: "radial-gradient(circle at 40% 35%, #ffe08a, #ffc84a 70%, #e0972a)", borde: "#7a4312", relleno: "#ffd25e",
    arriba: ["#e8553a", "#c8301e"], abajo: ["#5fb04a", "#3f8a34"], cruz: "#fff6e4"
  },
  "ruleta-fosil": {
    fondo: "radial-gradient(circle at 40% 35%, #d9b98a, #a8825a 70%, #7a5a34)", borde: "#4e3519", relleno: "#b89466",
    arriba: ["#fbf1da", "#e6cc9c"], abajo: ["#6e4d2a", "#4e3519"], cruz: "#ffb02e"
  },
  "ruleta-circo": {
    fondo: "radial-gradient(circle at 40% 35%, #fffaf0, #fff0d0 70%, #e8cc94)", borde: "#7a0f1a", relleno: "#fff4dc",
    arriba: ["#e8323e", "#b81c2c"], abajo: ["#3f7fe0", "#2458b0"], cruz: "#ffc21f"
  },
  "ruleta-halloween": {
    fondo: "radial-gradient(circle at 40% 35%, #4a2a6b, #2a1840 70%, #160a24)", borde: "#0f0718", relleno: "#2a1840",
    arriba: ["#ff9c3a", "#f07410"], abajo: ["#b6f06a", "#7fc83a"], cruz: "#ffe9a8"
  },
  "ruleta-koi": {
    fondo: "radial-gradient(circle at 40% 35%, #3fa8a4, #1f7a86 70%, #124e5a)", borde: "#123f48", relleno: "#1f7a86",
    arriba: ["#ff8a3a", "#f2602c"], abajo: "#fffaf0", cruz: "#ffb3cc"
  },
  "ruleta-tren": {
    fondo: "radial-gradient(circle at 40% 35%, #e0484f, #b01e2c 70%, #7a101c)", borde: "#3a0a10", relleno: "#b8242f",
    arriba: ["#ffd23f", "#f2a51c"], abajo: ["#fff2d0", "#f0d8a0"], cruz: "#3a3540"
  },
  "ruleta-trueno": {
    fondo: "radial-gradient(circle at 40% 35%, #3b4256, #1c1e2b 70%, #121420)", borde: "#0c0d16", relleno: "#262a38",
    arriba: ["#ffd60a", "#ffea70"], abajo: ["#7fdcff", "#4fb8ff"], cruz: "#ffffff", brillo: true
  }
};

// El SVG del logo con esos colores (los degradados, con un nombre propio: puede haber varios en la página)
let degradados = 0;
function logoSVG(colores, atributos = "") {
  const defs = [];
  const pinta = (color) => {
    if (!Array.isArray(color)) return color;
    const id = `logo-degradado-${++degradados}`;
    defs.push(`<linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${color[0]}"/><stop offset="1" stop-color="${color[1]}"/></linearGradient>`);
    return `url(#${id})`;
  };
  const [arriba, abajo, cruz] = [pinta(colores.arriba), pinta(colores.abajo), pinta(colores.cruz)];
  const brillo = colores.brillo ? ` style="filter: drop-shadow(0 0 10px ${Array.isArray(colores.arriba) ? colores.arriba[0] : colores.arriba})"` : "";
  return `<svg viewBox="0 0 304 306" ${atributos} aria-hidden="true"${brillo}>${defs.length ? `<defs>${defs.join("")}</defs>` : ""}
    <path fill="${arriba}" d="${LOGO_ARRIBA}"/><path fill="${abajo}" d="${LOGO_ABAJO}"/><path class="cruz" fill="${cruz}" d="${LOGO_CRUZ}"/></svg>`;
}

// El de la clásica (y la Poké Ball, que se queda igual), para la miniatura
const CLASICO = { relleno: "#2b2321", borde: "#1a1514", arriba: "#d65745", abajo: "#ffffff", cruz: "#ffffff" };

// El centro del diseño: { fondo, borde, relleno, svg(atributos) }, o null (el de siempre, el de index.html)
export function centroDe(diseno) {
  const colores = diseno && CENTROS[diseno.id];
  if (!colores) return null;
  return { ...colores, svg: (atributos) => logoSVG(colores, atributos) };
}

// Para la miniatura: el de cualquier diseño, también el de siempre
export function centroMini(diseno) {
  const colores = (diseno && CENTROS[diseno.id]) || CLASICO;
  return { relleno: colores.relleno, borde: colores.borde, svg: (atributos) => logoSVG(colores, atributos) };
}

// ---------- Lo que va fuera del dibujo: los planetas de Galaxia, las abejas de Colmena, los dragones de Dragón y los murciélagos de Halloween ----------
//
// Galaxia (2026-12-10, pedido): planetas que dan vueltas alrededor de la ruleta, pasando por delante de la rueda
// por abajo y por detrás por arriba. Van en HTML, junto a la rueda (en un SVG no se puede poner una cosa unas
// veces delante y otras detrás de otra): cada órbita es una elipse inclinada, hecha con dos movimientos suaves
// (de lado a lado y de arriba abajo, desfasados un cuarto de vuelta); se cambia de delante a detrás en las
// puntas de la elipse, que caen fuera de la rueda (css/ruleta.css, .ruleta-orbitas). De tela, como todo: color
// macizo, borde más oscuro y costura de puntos por dentro. Por delante, también por encima del botón del centro
// (2026-12-10, pedido). Colmena: abejas que revolotean igual (se dan la vuelta en las puntas de la elipse,
// suben y bajan y se desvían un poco, y baten las alas).
const PLANETAS = {
  anillos: `<svg viewBox="-26 -26 52 52" aria-hidden="true">
    <g transform="rotate(-16)"><path d="M-23 0A23 7 0 0 1 23 0" fill="none" stroke="#8a5a2a" stroke-width="5.2"/>
      <path d="M-23 0A23 7 0 0 1 23 0" fill="none" stroke="#f6deb0" stroke-width="3.2"/></g>
    <circle r="13" fill="#f08a3c"/>
    <path d="M-12.6 -3.6Q0 -0.6 12.6 -3.6M-11.6 5.8Q0 8.6 11.6 5.8" fill="none" stroke="#ffb46a" stroke-width="2.6"/>
    <circle r="13" fill="none" stroke="#8a3f12" stroke-width="2"/>
    <circle r="9.6" fill="none" stroke="rgba(255,255,255,0.8)" stroke-width="1" stroke-dasharray="2.2 1.7"/>
    <g transform="rotate(-16)"><path d="M-23 0A23 7 0 0 0 23 0" fill="none" stroke="#8a5a2a" stroke-width="5.2"/>
      <path d="M-23 0A23 7 0 0 0 23 0" fill="none" stroke="#f6deb0" stroke-width="3.2"/>
      <path d="M-20.5 0.8A20.5 5.6 0 0 0 20.5 0.8" fill="none" stroke="rgba(0,0,0,0.3)" stroke-width="0.7" stroke-dasharray="2 1.6"/></g>
  </svg>`,
  azul: `<svg viewBox="-16 -16 32 32" aria-hidden="true">
    <circle r="13" fill="#3f9ee8"/>
    <path d="M-9 -7.5C-5 -10 -1 -9 -1.5 -5.5C-2 -2.5 -6.5 -2 -7.5 1C-8.5 3.5 -11.5 2 -12 -1.5Z" fill="#6fcf7f" stroke="#2f7a3e" stroke-width="1"/>
    <path d="M3.5 1C7 -1 11 0.5 10.5 4.5C10 8 6 10.5 3 9C1 7.5 1 2.5 3.5 1Z" fill="#6fcf7f" stroke="#2f7a3e" stroke-width="1"/>
    <path d="M2 -11C5 -11.5 7.5 -9.5 6 -7.5C4.5 -6 1.5 -7.5 2 -11Z" fill="#ffffff" stroke="#9ab8d0" stroke-width="0.8"/>
    <circle r="13" fill="none" stroke="#1f5a8a" stroke-width="2"/>
    <circle r="9.6" fill="none" stroke="rgba(255,255,255,0.8)" stroke-width="1" stroke-dasharray="2.2 1.7"/>
  </svg>`,
  luna: `<svg viewBox="-16 -16 32 32" aria-hidden="true">
    <circle r="13" fill="#d8d0e6"/>
    <circle cx="-4" cy="-4" r="3.4" fill="#b8aed0" stroke="#7a7094" stroke-width="0.9"/>
    <circle cx="5" cy="2" r="2.4" fill="#b8aed0" stroke="#7a7094" stroke-width="0.9"/>
    <circle cx="-1.5" cy="6" r="1.8" fill="#b8aed0" stroke="#7a7094" stroke-width="0.9"/>
    <circle r="13" fill="none" stroke="#6a6084" stroke-width="2"/>
    <circle r="9.6" fill="none" stroke="rgba(0,0,0,0.3)" stroke-width="1" stroke-dasharray="2.2 1.7"/>
  </svg>`,
  roja: `<svg viewBox="-16 -16 32 32" aria-hidden="true">
    <circle r="13" fill="#e8504a"/>
    <path d="M-12.4 -3.8Q0 -1.2 12.4 -3.8M-12 4.6Q0 7.2 12 4.6" fill="none" stroke="#b8302e" stroke-width="2.4"/>
    <circle r="13" fill="none" stroke="#8a2420" stroke-width="2"/>
    <circle r="9.6" fill="none" stroke="rgba(255,255,255,0.8)" stroke-width="1" stroke-dasharray="2.2 1.7"/>
  </svg>`
};
// Una abeja de tela, mirando a la derecha (en la órbita se da la vuelta: .ruleta-abeja-mira)
const ABEJA = `<svg viewBox="-13 -13 26 26" aria-hidden="true">
    <g class="ruleta-abeja-alas">
      <ellipse cx="-2" cy="-6.4" rx="3.6" ry="5" transform="rotate(-20 -2 -6.4)" fill="#ffffff" stroke="#8a9aaa" stroke-width="1.1"/>
      <ellipse cx="2.5" cy="-6" rx="3.2" ry="4.6" transform="rotate(16 2.5 -6)" fill="#eef6ff" stroke="#8a9aaa" stroke-width="1.1"/>
    </g>
    <path d="M-8 -0.4L-11.4 0.9L-8 2.2Z" fill="#2a1a0a"/>
    <ellipse rx="8.6" ry="6" fill="#ffd23f"/>
    <path d="M-2.4 -5.8V5.8M2.1 -5.8V5.8" stroke="#2a1a0a" stroke-width="2.6"/>
    <ellipse rx="6.3" ry="3.9" fill="none" stroke="rgba(0,0,0,0.3)" stroke-width="0.6" stroke-dasharray="1.4 1.1"/>
    <ellipse rx="8.6" ry="6" fill="none" stroke="#9a6a00" stroke-width="1.3"/>
    <path d="M9.4 -4.2Q10 -8 12.2 -8.8M7.6 -4.4Q7.2 -8.2 8.8 -9.8" fill="none" stroke="#2a1a0a" stroke-width="0.9" stroke-linecap="round"/>
    <circle cx="8.6" cy="-0.8" r="4" fill="#2a1a0a"/><circle cx="10" cy="-2" r="1.1" fill="#ffffff"/>
  </svg>`;
// Un dragón de tela volando, mirando a la derecha (Dragón: en la órbita se da la vuelta, como las abejas)
const DRAGONES = {
  jade: { cuerpo: "#34b88e", sombra: "#1f8f70", borde: "#073028", panza: "#ffe29a", ala: "#ff9a4a", ala2: "#e0702a", cuerno: "#fff2cf" },
  oro: { cuerpo: "#ffc23a", sombra: "#e0962a", borde: "#5a3206", panza: "#fff4d0", ala: "#e8504a", ala2: "#b8302e", cuerno: "#ffffff" }
};
function dragon(cual) {
  const { cuerpo, sombra, borde, panza, ala, ala2, cuerno } = DRAGONES[cual];
  const trazo = `stroke="${borde}" stroke-width="1.5" stroke-linejoin="round"`;
  const unAla = (color) => `<path d="M3 1C1 -7 -4 -14 -13 -17.5C-12.4 -14.4 -13.4 -12.4 -16 -11C-13.2 -9.4 -12.6 -7.4 -13.6 -4.6C-10.6 -4.8 -8.6 -3.6 -7.6 -0.6C-5 -1.8 -1 -1.4 3 1Z" fill="${color}" ${trazo}/>
    <path d="M1 -1C-3 -7 -7.6 -11 -11.6 -14.4M-0.6 -1.2C-5 -5.6 -9.6 -8.8 -13.4 -10.4M-2.4 -1.2C-5.6 -3 -8.6 -4 -11.6 -4.4" fill="none" stroke="${borde}" stroke-width="0.8" stroke-linecap="round"/>`;
  return `
    <g transform="translate(4 -1) rotate(16) scale(1.1)"><g class="ruleta-dragon-ala otra">${unAla(ala2)}</g></g>
    <path d="M-8 5C-14 10 -18 8 -20.4 3.4C-21.8 0.8 -24 0.4 -25.6 1.6L-27.4 -2.6L-21.6 -3.4C-18.6 -2.6 -17.6 0.4 -16.2 2.2C-14 5 -11 3.4 -8.6 0Z" fill="${sombra}" ${trazo}/>
    <path d="M-25 2.4L-29.6 3.6L-27.6 -3.6L-22.4 -5.4Z" fill="${ala}" ${trazo}/>
    <path d="M-5 10.4C-7 13 -6.4 15 -4 15H0.6C1.6 13.4 0.8 11.8 -0.4 10.6Z" fill="${sombra}" ${trazo}/>
    <path d="M5 9.6C4 12.4 4.8 14.4 7 14.4H11C11.6 12.8 10.8 11.4 9.4 10Z" fill="${cuerpo}" ${trazo}/>
    <path d="M-11 3.6C-10 -2.4 -4 -4 2 -3.2C6 -3 8 -6 10 -9.6L18.4 -4C17 2 14.6 11 3 12C-5 12.6 -12 10 -11 3.6Z" fill="${cuerpo}" ${trazo}/>
    <path d="M-5.6 9.8C0 12.4 8 11.4 12 6C14 3.2 15 0.4 15.6 -2.4L12.4 -3.6C11.4 1.4 8.4 5.6 3.4 7C0 8 -3.4 7.8 -5.6 9.8Z" fill="${panza}" stroke="${borde}" stroke-width="0.8"/>
    <path d="M-7.6 -1.8L-7 -5.4L-3.6 -3.4L-1.6 -6.6L1.2 -3.2" fill="${ala}" ${trazo}/>
    <path d="M9.6 -14.6C8 -18 5.6 -19.4 2.6 -19.4C4.6 -17 5 -14.6 7.6 -11.6Z" fill="${cuerno}" ${trazo}/>
    <path d="M8.6 -9C8 -14.4 12 -17.6 16.8 -16.8C19.6 -16.4 21 -14.6 23.4 -13.8C26.6 -12.8 27.6 -10 26 -7.6C24.4 -5.2 20.6 -4.4 16.8 -4.6C12 -4.8 9 -6 8.6 -9Z" fill="${cuerpo}" ${trazo}/>
    <path d="M14.4 -16.4C13.8 -19.6 12.2 -21.6 9.4 -22.6C10.6 -20 10.2 -17.8 11.4 -15.4Z" fill="${cuerno}" ${trazo}/>
    <path d="M18 -7.4C20.6 -6.8 23.4 -7.2 25.6 -8.8" fill="none" stroke="${borde}" stroke-width="1" stroke-linecap="round"/>
    <circle cx="16.8" cy="-11.8" r="2.4" fill="#ffffff" stroke="${borde}" stroke-width="0.9"/><circle cx="17.6" cy="-11.6" r="1.2" fill="#1a1410"/>
    <circle cx="24.6" cy="-11.4" r="0.7" fill="${borde}"/>
    <path d="M-7.6 4.4C-6.4 0.4 -1.6 -0.8 3.4 -0.2C7.6 0 10 -2.4 11.4 -5" fill="none" stroke="rgba(255,255,255,0.8)" stroke-width="0.8" stroke-dasharray="1.7 1.3"/>
    <g transform="translate(-1 1) scale(1.2)"><g class="ruleta-dragon-ala">${unAla(ala)}</g></g>`;
}
// Un murciélago de tela volando, de frente (Halloween): las alas baten (.ruleta-murci-ala)
const ALA_MURCI = `<path d="M1 -1.4Q6 -7.4 11.4 -6.2Q16.4 -3.6 17.4 3.4Q14 0 11.2 4.2Q8.6 0.2 5.6 5Q4 1.8 0.8 3.6Z" fill="#8a63d2" stroke="#2a1650" stroke-width="1.2" stroke-linejoin="round"/>
    <path d="M2 -0.6Q7 -4 11.4 -6.2M2.4 0.6Q7.4 0.2 11.2 4.2M2 1.2Q4.4 2 5.6 5" fill="none" stroke="#2a1650" stroke-width="0.6"/>`;
const MURCIELAGO_DIBUJO = `<g><g class="ruleta-murci-ala">${ALA_MURCI}</g></g><g transform="scale(-1 1)"><g class="ruleta-murci-ala">${ALA_MURCI}</g></g>
    <path d="M-3.4 -2L-3.6 -8L-0.9 -4.9H0.9L3.6 -8L3.4 -2C4.2 3.4 2 6.4 0 6.8C-2 6.4 -4.2 3.4 -3.4 -2Z" fill="#a77dff" stroke="#2a1650" stroke-width="1.2" stroke-linejoin="round"/>
    <path d="M-2 -0.4C-2.4 3 -1 4.8 0 5C1 4.8 2.4 3 2 -0.4" fill="none" stroke="rgba(255,255,255,0.8)" stroke-width="0.5" stroke-dasharray="1 0.8"/>
    <circle cx="-1.4" cy="-1.8" r="1" fill="#ffe14d" stroke="#2a1650" stroke-width="0.4"/><circle cx="1.4" cy="-1.8" r="1" fill="#ffe14d" stroke="#2a1650" stroke-width="0.4"/>
    <path d="M-1.1 0.8L-0.7 2L-0.2 0.8ZM0.2 0.8L0.7 2L1.1 0.8Z" fill="#ffffff"/>`;
const MURCIELAGO = `<svg viewBox="-19 -13 38 26" aria-hidden="true">${MURCIELAGO_DIBUJO}</svg>`;
// Los que van a su aire por la órbita (revolotean y se dan la vuelta): abejas, murciélagos y dragones
const VOLADORES = { abeja: () => ABEJA, murcielago: () => MURCIELAGO };
const DRAGON = (cual) => `<svg viewBox="-30 -26 60 52" aria-hidden="true">${dragon(cual)}</svg>`;

// lo que va, segundos por vuelta, cuánto va adelantado, inclinación, ancho y alto de la elipse y tamaño (lo
// ancho, en % del marco: la punta de la elipse menos medio planeta, siempre más que 49,5 %, fuera de la rueda)
const ORBITAS = {
  galaxia: [
    ["anillos", 19, 0, -12, 61, 15, 17, false],
    ["azul", 13, 4.5, 20, 57, 23, 9, true],
    ["luna", 9, 2, -34, 54, 10, 6, false],
    ["roja", 24, 15, 6, 59, 30, 7, true]
  ],
  colmena: [
    ["abeja", 9, 0, -10, 58, 26, 9, false],
    ["abeja", 7, 3, 24, 56, 17, 8, true],
    ["abeja", 11.5, 6.5, -30, 61, 33, 8.5, false]
  ],
  dragon: [
    ["jade", 13, 0, -14, 61, 20, 19, false],
    ["oro", 17, 7, 18, 59, 31, 14, true]
  ],
  halloween: [
    ["murcielago", 10, 0, -14, 59, 22, 15, false],
    ["murcielago", 7.5, 3, 22, 57, 30, 11, true],
    ["murcielago", 13, 6.5, -32, 61, 17, 12, false]
  ]
};

const enOrbita = (que) => (VOLADORES[que] || DRAGONES[que]
  ? `<div class="ruleta-planeta ruleta-abeja${DRAGONES[que] ? " ruleta-dragon" : ""}"><div class="ruleta-abeja-mira"><div class="ruleta-abeja-deriva"><div class="ruleta-abeja-zumba">${DRAGONES[que] ? DRAGON(que) : VOLADORES[que]()}</div></div></div></div>`
  : `<div class="ruleta-planeta">${PLANETAS[que]}</div>`);

export function extrasDeDiseno(diseno) {
  const lista = diseno && diseno.forma && ORBITAS[diseno.forma.aro];
  if (!lista) return "";
  return `<div class="ruleta-orbitas" aria-hidden="true">${lista.map(([que, vuelta, fase, inclina, ancho, alto, tam, alReves], k) =>
    `<div class="ruleta-orbita${alReves ? " al-reves" : ""}" style="--vuelta: ${vuelta}s; --fase: ${fase}s; --inclina: ${inclina}deg; --ancho: ${ancho}%; --alto: ${alto}%; --tam: ${tam}%; --k: ${k}">
      <div class="ruleta-orbita-x"><div class="ruleta-orbita-y">${enOrbita(que)}</div></div>
    </div>`).join("")}</div>`;
}
