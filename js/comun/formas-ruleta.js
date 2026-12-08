// ---------- Las formas de cada diseño de la ruleta ----------
//
// Un diseño (DISENOS_RULETA en js/comun/efectos-ruleta.js) no solo cambia colores: también la forma del aro,
// de las bombillas y el botón del centro. Todo en las medidas de la ruleta de verdad (viewBox -100 -100 200
// 200: aro hasta 99, filo en 86.5, bombillas en 92.7, casillas hasta 84). La miniatura usa lo mismo, a escala.
//
//   forma.aro:    liso, doble, feston, pomos, cristal, llamas, estrellado, neon, rayos, enredadera
//   forma.luz:    bola, estrella, corazon, copo, llama, rombo, clavo, rayo, hoja
//   el centro: siempre el logo de la web, con los colores de cada diseño (CENTROS, abajo)
//
// Llamas, cristal y rayos se mueven (la enredadera, suave: ver su caso): tres fotogramas que se turnan (.ruleta-fotograma, css/ruleta.css). En la
// miniatura, quietos ({ quieto: true }: solo el primero).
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
    // Picos de hielo que crujen (crecen y menguan un poco) y destellos de escarcha que van y vienen
    const pico = (i, fot) => 96.6 + 2.8 * ((Math.sin(i * 1.9 + fot * 2.2) + 1) / 2);
    const corona = (fot) => {
      const puntos = Array.from({ length: 72 }, (_, i) => p(i * 5, i % 2 ? 93.2 : pico(i, fot))).join(" ");
      const destellos = Array.from({ length: 6 }, (_, k) => {
        const [x, y] = enAngulo(k * 60 + fot * 23 + 11, 96.5);
        return `<polygon transform="translate(${f(x)} ${f(y)})" points="${puntas(4, 3.2, 0.7)}" fill="#ffffff"/>`;
      }).join("");
      return `<polygon points="${puntos}" fill="${aro}" stroke="${filo}" stroke-width="1.1" stroke-linejoin="round"/>
        <polygon points="${puntas(36, 96, 93.2, 5)}" fill="${filo}" opacity="0.25"/>${destellos}`;
    };
    return `<circle r="94" fill="${aro}"/>${fotogramas(corona, quieto, "ruleta-escarcha")}
      <circle r="90.5" fill="none" stroke="#e8fbff" stroke-width="2.2" opacity="0.35"/>${filoDentro}`;
  }
  if (forma === "llamas") {
    // Lenguas de fuego alrededor (dos capas) y el aro debajo
    const capa = (n, base, alto, color, giro, fot = 0) => {
      let d = "";
      for (let i = 0; i < n; i++) {
        const a0 = giro + (i * 360) / n;
        const a1 = giro + ((i + 1) * 360) / n;
        const medio = (a0 + a1) / 2;
        const largo = alto * (0.78 + 0.32 * ((Math.sin(i * 2.3 + fot * 2.1) + 1) / 2));
        const tuerce = (a1 - a0) * 0.28 * Math.cos(i * 0.7 + fot * 2.1);
        d += `M${p(a0, base)}Q${p(a0 + (a1 - a0) * 0.2, base + largo * 0.6)} ${p(medio + tuerce, base + largo)}Q${p(medio, base + largo * 0.4)} ${p(a1, base)}Z`;
      }
      return `<path d="${d}" fill="${color}"/>`;
    };
    const [rojo, naranja, amarillo] = diseno.colores;
    // Cada fotograma, las lenguas con otro largo y torcidas a otro lado: el fuego baila
    const llamas = (fot) => `${capa(20, 91.5, 7.4, rojo, 0, fot)}${capa(20, 91.5, 5.2, naranja, 9, fot)}`;
    return `${fotogramas(llamas, quieto, "ruleta-llamas")}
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
    // Rayos que recorren el aro en zigzag y saltan a otro sitio en cada fotograma, con chispas hacia fuera
    const rayos = (fot) => Array.from({ length: 5 }, (_, k) => {
      const desde = k * 72 + fot * 29 + 14 * Math.sin(k * 3.1 + fot);
      const tramos = 7;
      const puntos = Array.from({ length: tramos + 1 }, (_, i) => {
        const salto = Math.sin(i * 2.7 + k * 1.3 + fot * 4.1);
        return p(desde + i * 5.5, i % 2 ? 91 + 2 * salto : 96.5 + 2 * salto);
      }).join(" ");
      const [x, y] = enAngulo(desde + tramos * 2.75, 100);
      const [x2, y2] = enAngulo(desde + tramos * 2.75 + 3 * Math.sin(k + fot), 106);
      return `<polyline points="${puntos}" fill="none" stroke="#ffffff" stroke-width="2.6" stroke-linejoin="round" opacity="0.55"/>
        <polyline points="${puntos}" fill="none" stroke="${filo}" stroke-width="1.3" stroke-linejoin="round"/>
        <path d="M${f(x)} ${f(y)}L${f(x2)} ${f(y2)}" stroke="${filo}" stroke-width="1.1" stroke-linecap="round"/>`;
    }).join("");
    const brillo = `style="filter: drop-shadow(0 0 2px ${filo})"`;
    return `<circle r="99" fill="${aro}" stroke="${filo}" stroke-width="1.2"/>
      <circle r="94" fill="none" stroke="#3a3f8f" stroke-width="5" opacity="0.6"/>
      <g ${brillo}>${fotogramas(rayos, quieto, "ruleta-rayos")}</g>${filoDentro}`;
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
  "ruleta-trueno": {
    fondo: "radial-gradient(circle at 40% 35%, #3a3f8f, #1f2147 70%, #15163a)", borde: "#0b0c22", relleno: "#1f2147",
    arriba: ["#ffd60a", "#ffea70"], abajo: "#fff6a8", cruz: "#ffffff", brillo: true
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
