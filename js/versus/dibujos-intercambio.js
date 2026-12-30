// ---------- La escena del intercambio prodigioso, de tela ----------
//
// Los dibujos de ./intercambio.js, cosidos como los de la Tienda y la Ruleta: cada pieza, un retal con su satén (rayitas
// de hilo en diagonal), el borde de cordón (de su color, más oscuro) y su pespunte por dentro. HILOS lleva los rellenos y
// el filtro que hace del Pokémon una pegatina: va una vez en la escena, y lo demás lo usa por su id.

const rejilla = (id, lado, giro, claro, oscuro) => `
  <pattern id="${id}" width="${lado}" height="${lado}" patternUnits="userSpaceOnUse" patternTransform="rotate(${giro})">
    <rect width="${lado * 0.34}" height="${lado}" fill="#fff" opacity="${claro}"/><rect x="${lado * 0.5}" width="${lado * 0.28}" height="${lado}" opacity="${oscuro}"/>
  </pattern>`;

export const HILOS = `
  <svg class="trueque-hilos" width="0" height="0" aria-hidden="true">
    <defs>
      ${rejilla("trueque-saten", 4.4, 45, 0.15, 0.09)}
      ${rejilla("trueque-saten-otro", 4.4, -45, 0.16, 0.09)}
      ${rejilla("trueque-saten-bola", 2, 45, 0.18, 0.08)}
      <filter id="trueque-pegatina" x="-8%" y="-8%" width="116%" height="116%" color-interpolation-filters="sRGB">
        <feGaussianBlur in="SourceAlpha" stdDeviation="1.7"/>
        <feComponentTransfer result="silueta"><feFuncA type="linear" slope="14" intercept="-0.9"/></feComponentTransfer>
        <feFlood flood-color="#f4ead6"/>
        <feComposite in2="silueta" operator="in" result="borde"/>
        <feMerge><feMergeNode in="borde"/><feMergeNode in="SourceGraphic"/></feMerge>
      </filter>
    </defs>
  </svg>`;

// Un retal: su color, el satén, el cordón del borde (con sus puntadas apretadas) y nada más
const retal = (d, color, borde, { saten = "trueque-saten", grueso = 6 } = {}) => `
  <path d="${d}" fill="${color}"/><path d="${d}" fill="url(#${saten})"/>
  <path d="${d}" fill="none" stroke="${borde}" stroke-width="${grueso}" stroke-linejoin="round"/>
  <path d="${d}" fill="none" stroke="#fff" stroke-opacity="0.2" stroke-width="${grueso}" stroke-linejoin="round" stroke-dasharray="1.4 3"/>`;
const pespunte = (d, color, opacidad, grueso = 2) =>
  `<path d="${d}" fill="none" stroke="${color}" stroke-opacity="${opacidad}" stroke-width="${grueso}" stroke-linecap="round" stroke-dasharray="7 6"/>`;
const arco = (radio, y = 520) => `M${300 - radio} ${y}a${radio} ${radio} 0 0 1 ${radio * 2} 0z`;

// ---------- La Poké Ball ----------

export const BOLA = `
  <svg class="trueque-bola" viewBox="0 0 48 48" aria-hidden="true">
    <circle cx="24" cy="24" r="21.6" fill="#1b1338" opacity="0.35"/>
    <path d="M4 24a20 20 0 0 0 40 0z" fill="#f3ead8"/><path d="M4 24a20 20 0 0 1 40 0z" fill="#d9434d"/>
    <circle cx="24" cy="24" r="20" fill="url(#trueque-saten-bola)"/>
    <path d="M4 24a20 20 0 0 0 40 0" fill="none" stroke="#a5936f" stroke-width="3"/><path d="M4 24a20 20 0 0 1 40 0" fill="none" stroke="#8a222b" stroke-width="3"/>
    <circle cx="24" cy="24" r="20" fill="none" stroke="#fff" stroke-opacity="0.28" stroke-width="3" stroke-dasharray="0.8 1.7"/>
    <path d="M8.4 21a16 16 0 0 1 31.2 0" fill="none" stroke="#ffd9d2" stroke-width="1.2" stroke-linecap="round" stroke-dasharray="2.6 2.3"/>
    <path d="M8.4 27a16 16 0 0 0 31.2 0" fill="none" stroke="#a5936f" stroke-width="1.2" stroke-linecap="round" stroke-dasharray="2.6 2.3"/>
    <path d="M4.4 24h39.2" stroke="#3b2c55" stroke-width="4.4"/>
    <path d="M6 24h36" stroke="#a698c9" stroke-width="1" stroke-linecap="round" stroke-dasharray="2.2 2"/>
    <circle cx="24" cy="24" r="7.6" fill="#3b2c55"/>
    <circle cx="24" cy="24" r="5.6" fill="#fbf5e8" stroke="#cdbd9b" stroke-width="1.3"/>
    <path d="M22.3 22.3l3.4 3.4M25.7 22.3l-3.4 3.4" stroke="#d9434d" stroke-width="1.2" stroke-linecap="round"/>
  </svg>`;

// ---------- El mundo ----------

// Una estrella bordada: hilos que se cruzan en el centro
const estrella = ([x, y, r]) => [0, 45, 90, 135].map((giro) => {
  const largo = giro % 90 ? r * 0.55 : r;
  const [dx, dy] = [Math.cos((giro * Math.PI) / 180) * largo, Math.sin((giro * Math.PI) / 180) * largo].map((n) => Number(n.toFixed(1)));
  return `M${x - dx} ${y - dy}L${x + dx} ${y + dy}`;
}).join("");
const cruz = ([x, y]) => `M${x - 2.4} ${y - 2.4}l4.8 4.8M${x + 2.4} ${y - 2.4}l-4.8 4.8`;

// La gente conectada: botones cosidos
const boton = ([x, y]) => `
  <g transform="translate(${x} ${y})"><g class="trueque-boton">
    <circle r="7.4" fill="#ffd267" stroke="#9c6d16" stroke-width="2.6"/><circle r="4.6" fill="none" stroke="#d99f33" stroke-width="1"/>
    <path d="M-1.6-1.6l3.2 3.2M1.6-1.6l-3.2 3.2" stroke="#8a5c0e" stroke-width="1.5" stroke-linecap="round"/>
  </g></g>`;

const TIERRAS = [
  ["M92 262c4-34 34-52 62-54 22 0 26 16 44 18 20 4 26 18 14 36z", "M112 256c6-20 26-32 44-32 14 1 20 14 36 17"],
  ["M262 206c10-16 34-22 52-16 16 6 34-2 44 12 8 12-4 22-22 20-14-2-20 10-38 8-22-2-44-8-36-24z", "M276 210c8-8 24-12 36-7 14 5 24 0 34 5"],
  ["M408 262c-14-18-2-38 20-40 20 0 24-12 42-8 24 4 44 26 48 48z", "M424 254c-5-10 1-19 14-19 16 0 22-10 34-8 12 3 22 12 27 24"]
];

// La noche, dos retales por detrás del mundo, el mundo con sus tierras y, entre botón y botón, el hilo que los une mientras
// se busca a alguien
export const MUNDO = `
  <svg class="trueque-mundo" viewBox="0 0 600 260" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
    ${retal(arco(430), "#30235f", "#1a1236", { grueso: 4 })}${pespunte(arco(420), "#a998ee", 0.28)}
    ${retal(arco(389), "#3f2f7c", "#211743", { grueso: 4 })}${pespunte(arco(379), "#b9a9f5", 0.32)}
    <path d="${[[70, 44, 9], [188, 30, 6], [318, 44, 5], [452, 26, 8], [548, 74, 6]].map(estrella).join("")}" stroke="#f3e2b4" stroke-width="2" stroke-linecap="round"/>
    <path d="${[[34, 108], [122, 84], [236, 66], [262, 24], [382, 58], [404, 92], [500, 54], [566, 34], [512, 112], [152, 118]].map(cruz).join("")}" stroke="#8d7cd0" stroke-width="1.6" stroke-linecap="round"/>
    ${retal(arco(350), "#4b80cf", "#234780", { grueso: 7 })}${pespunte(arco(337), "#d6e8ff", 0.65)}
    ${pespunte("M300 184v80M196 206q-26 22-38 56M404 206q26 22 38 56", "#d6e8ff", 0.22, 1.6)}
    ${TIERRAS.map(([d, dentro]) => `${retal(d, "#5bb283", "#2a6a4a", { saten: "trueque-saten-otro", grueso: 4.6 })}${pespunte(dentro, "#d9f5df", 0.6, 1.8)}`).join("")}
    <path class="trueque-red" d="M146 236Q220 150 292 208Q322 190 348 244M292 208Q390 150 462 236M146 236Q188 262 226 250" fill="none" stroke="#fff0bf" stroke-width="2.2" stroke-linecap="round" stroke-dasharray="7 6"/>
    <g class="trueque-gente">${[[146, 236], [292, 208], [348, 244], [462, 236], [226, 250]].map(boton).join("")}</g>
  </svg>`;

// El fogonazo al abrirse: un retal en estrella
const rayos = (fuera, dentro) => Array.from({ length: 24 }, (_, i) => {
  const [r, g] = [i % 2 ? dentro : fuera, (i * Math.PI) / 12];
  return `${(r * Math.sin(g)).toFixed(1)} ${(-r * Math.cos(g)).toFixed(1)}`;
}).join(" ");
export const LUZ = `
  <svg class="trueque-luz" viewBox="-50 -50 100 100" aria-hidden="true">
    <polygon points="${rayos(49, 35)}" fill="#fffaf0" stroke="#f0d58a" stroke-width="2" stroke-linejoin="round"/>
    <polygon points="${rayos(41, 29)}" fill="none" stroke="#e6c069" stroke-width="1.4" stroke-dasharray="4 3" stroke-linejoin="round"/>
  </svg>`;
