// ---------- Las formas de cada diseño de la ruleta ----------
//
// Un diseño (DISENOS_RULETA en js/comun/efectos-ruleta.js) no solo cambia colores: también la forma del aro,
// de las bombillas y el botón del centro. Todo en las medidas de la ruleta de verdad (viewBox -100 -100 200
// 200: aro hasta 99, filo en 86.5, bombillas en 92.7, casillas hasta 84). La miniatura usa lo mismo, a escala.
//
//   forma.aro:    liso, doble, feston, pomos, cristal, llamas, estrellado, neon, rayos, enredadera, olas, caramelo,
//                 gemas, espectral, sakura, pixel, colmena, donut, galaxia (2026-12-10)
//   forma.luz:    bola, estrella, corazon, copo, llama, rombo, clavo, rayo, hoja, burbuja, caramelo, fantasma, diamante, flor,
//                 pixel, celda
//   el centro: siempre el logo de la web, con los colores de cada diseño (CENTROS, abajo)
//
// Las gemas se mueven a saltos: tres fotogramas que se turnan (.ruleta-fotograma, css/ruleta.css). Lo demás que se mueve
// (llamas, cristal, rayos, enredadera, olas, espectral, sakura...), suave (ver sus casos). En la miniatura, quietos ({ quieto: true }).
//
// Galaxia y Colmena llevan además planetas o abejas que dan vueltas por delante y por detrás de la rueda: van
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

// ---------- Lo que va fuera del dibujo: los planetas de Galaxia y las abejas de Colmena ----------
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
  ]
};

const enOrbita = (que) => (que === "abeja"
  ? `<div class="ruleta-planeta ruleta-abeja"><div class="ruleta-abeja-mira"><div class="ruleta-abeja-deriva"><div class="ruleta-abeja-zumba">${ABEJA}</div></div></div></div>`
  : `<div class="ruleta-planeta">${PLANETAS[que]}</div>`);

export function extrasDeDiseno(diseno) {
  const lista = diseno && diseno.forma && ORBITAS[diseno.forma.aro];
  if (!lista) return "";
  return `<div class="ruleta-orbitas" aria-hidden="true">${lista.map(([que, vuelta, fase, inclina, ancho, alto, tam, alReves], k) =>
    `<div class="ruleta-orbita${alReves ? " al-reves" : ""}" style="--vuelta: ${vuelta}s; --fase: ${fase}s; --inclina: ${inclina}deg; --ancho: ${ancho}%; --alto: ${alto}%; --tam: ${tam}%; --k: ${k}">
      <div class="ruleta-orbita-x"><div class="ruleta-orbita-y">${enOrbita(que)}</div></div>
    </div>`).join("")}</div>`;
}
