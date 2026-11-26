// ---------- Las formas de cada diseño de la ruleta ----------
//
// Un diseño (DISENOS_RULETA en js/comun/efectos-ruleta.js) no solo cambia colores: también la forma del aro,
// de las bombillas y el botón del centro. Todo en las medidas de la ruleta de verdad (viewBox -100 -100 200
// 200: aro hasta 99, filo en 86.5, bombillas en 92.7, casillas hasta 84). La miniatura usa lo mismo, a escala.
//
//   forma.aro:    liso, doble, feston, pomos, cristal, llamas, estrellado, neon
//   forma.luz:    bola, estrella, corazon, copo, llama, rombo, clavo
//   forma.centro: logo (el de siempre), pokeball, flor, timon, copo, sol, luna, neon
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

export function aroSVG(diseno) {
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
    // Picos de hielo
    return `<circle r="94" fill="${aro}"/>
      <polygon points="${puntas(36, 99.6, 93.2)}" fill="${aro}" stroke="${filo}" stroke-width="1.1" stroke-linejoin="round"/>
      <polygon points="${puntas(36, 96.4, 93.2, 5)}" fill="${filo}" opacity="0.25"/>${filoDentro}`;
  }
  if (forma === "llamas") {
    // Lenguas de fuego alrededor (dos capas) y el aro debajo
    const capa = (n, base, alto, color, giro) => {
      let d = "";
      for (let i = 0; i < n; i++) {
        const a0 = giro + (i * 360) / n;
        const a1 = giro + ((i + 1) * 360) / n;
        const medio = (a0 + a1) / 2;
        d += `M${p(a0, base)}Q${p(a0 + (a1 - a0) * 0.2, base + alto * 0.6)} ${p(medio + (a1 - a0) * 0.25, base + alto)}Q${p(medio, base + alto * 0.4)} ${p(a1, base)}Z`;
      }
      return `<path d="${d}" fill="${color}"/>`;
    };
    const [rojo, naranja, amarillo] = diseno.colores;
    return `${capa(20, 92, 8, rojo, 0)}${capa(20, 92, 5.6, naranja, 9)}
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
  if (forma === "rombo") return `<polygon points="0 ${f(-r * 1.4)} ${f(r * 0.85)} 0 0 ${f(r * 1.4)} ${f(-r * 0.85)} 0"/>`;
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

// ---------- El centro (el botón de girar) ----------
//
// fondo y borde: los del botón (CSS); relleno: un color liso para la miniatura; dibujo: lo de dentro, en
// un 100×100. Lo que lleva «cruz» da un cuarto de vuelta al pasar el ratón (js/comun/logo.js, girarCruz).

const CENTROS = {
  pokeball: {
    fondo: "linear-gradient(#e3350d 0 45%, #1c1a19 45% 55%, #f4f4f4 55%)", borde: "#1c1a19", relleno: "#e3350d",
    dibujo: `<g class="cruz"><circle cx="50" cy="50" r="24" fill="#f4f4f4" stroke="#1c1a19" stroke-width="9"/><circle cx="50" cy="50" r="9" fill="none" stroke="#c9c9c9" stroke-width="3"/></g>`
  },
  flor: {
    fondo: "radial-gradient(circle at 40% 35%, #fffaf0, #f1e4d6)", borde: "#c9a27e", relleno: "#fff6e0",
    dibujo: `<g class="cruz">${["#ffb3ba", "#ffdfba", "#baffc9", "#bae1ff", "#d7baff", "#ffffba"].map((color, i) =>
      `<ellipse cx="50" cy="24" rx="13" ry="21" fill="${color}" stroke="#c9a27e" stroke-width="2" transform="rotate(${i * 60} 50 50)"/>`).join("")}</g>
      <circle cx="50" cy="50" r="13" fill="#ffd36b" stroke="#c9a27e" stroke-width="2.5"/>`
  },
  timon: {
    fondo: "radial-gradient(circle at 40% 35%, #a0522d, #6f4518 70%, #4a2c17)", borde: "#4a2c17", relleno: "#6f4518",
    dibujo: `<g class="cruz">${Array.from({ length: 8 }, (_, i) =>
      `<rect x="46" y="2" width="8" height="34" rx="3" fill="#e0b060" stroke="#4a2c17" stroke-width="2" transform="rotate(${i * 45} 50 50)"/>`).join("")}</g>
      <circle cx="50" cy="50" r="17" fill="#c68642" stroke="#4a2c17" stroke-width="4"/><circle cx="50" cy="50" r="6" fill="#e0b060"/>`
  },
  copo: {
    fondo: "radial-gradient(circle at 40% 35%, #ffffff, #c4efff 60%, #8fd3f4)", borde: "#2f6f8f", relleno: "#c4efff",
    dibujo: `<g class="cruz" stroke="#2f6f8f" stroke-width="5" stroke-linecap="round" fill="none">${Array.from({ length: 6 }, (_, i) =>
      `<g transform="rotate(${i * 60} 50 50)"><path d="M50 50V8"/><path d="M50 22l-10-10M50 22l10-10M50 36l-8-8M50 36l8-8"/></g>`).join("")}</g>`
  },
  sol: {
    fondo: "radial-gradient(circle at 45% 40%, #ffe08a, #ffb300 45%, #ff5a00)", borde: "#3a0d05", relleno: "#ff7a00",
    dibujo: `<g class="cruz">${Array.from({ length: 12 }, (_, i) =>
      `<polygon points="50,0 57,22 43,22" fill="${i % 2 ? "#ffd000" : "#ff3b1f"}" transform="rotate(${i * 30} 50 50)"/>`).join("")}</g>
      <circle cx="50" cy="50" r="24" fill="#ffd000" stroke="#d41f1f" stroke-width="3"/>`
  },
  luna: {
    fondo: "radial-gradient(circle at 40% 35%, #2e2a6b, #14183a 70%)", borde: "#c9c9ff", relleno: "#1b1f4b",
    dibujo: `<path d="M62 14a38 38 0 1 0 24 62a30 30 0 1 1 -24 -62z" fill="#fff6a8"/>
      <g class="cruz" fill="#fff6a8">${[[74, 26, 6], [84, 46, 4], [64, 44, 3.5]].map(([x, y, r]) =>
        `<polygon transform="translate(${x} ${y})" points="${puntas(4, r, r * 0.3)}"/>`).join("")}</g>`
  },
  neon: {
    fondo: "radial-gradient(circle, #1d1238, #120a24 70%)", borde: "#00f0ff", relleno: "#120a24",
    dibujo: `<circle cx="50" cy="50" r="38" fill="none" stroke="#ff2bd6" stroke-width="5" style="filter: drop-shadow(0 0 4px #ff2bd6)"/>
      <g class="cruz"><polygon points="40,30 72,50 40,70" fill="none" stroke="#00f0ff" stroke-width="5" stroke-linejoin="round" style="filter: drop-shadow(0 0 4px #00f0ff)"/></g>`
  }
};

// El centro del diseño, o null (el logo de siempre)
export function centroDe(diseno) {
  const forma = diseno && diseno.forma && diseno.forma.centro;
  return (forma && CENTROS[forma]) || null;
}
