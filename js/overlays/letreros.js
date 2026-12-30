// ---------- Overlays: los letreros por capas ----------
//
// Rótulos ya montados con formas (./formas.js) y su texto: un rectángulo, encima una cinta, un marco, unos remaches...
// Cada trozo es una capa de verdad, todas en un grupo: se mueven juntas o, una a una, se cambian, se quitan o se les
// añaden más. Salen con los colores del tema del overlay y, si se cambia de tema, cambian con él.
//
//   LETREROS: [{ nombre, an, al, trozos }]; un trozo: [silueta o «texto», color, x, y, ancho, alto, más cambios]
//     color: base (el de los rótulos del tema), oscuro (el mismo, a la sombra), acento o claro
//
// Las x e y son las de la esquina, en la caja de an × al.

import { capaNueva, idNuevo } from "./capas.js";
import { vestir } from "./temas.js";
import { t } from "../comun/idioma.js";

const ROLES = { base: "letreroBase", oscuro: "letreroOscuro", acento: "letreroAcento", claro: "letreroClaro" };

// Una fila de bolitas iguales (remaches, bombillas)
const fila = (cuantas, color, x, y, paso, lado, abajo = 0) => Array.from({ length: cuantas }, (_, i) => ["circulo", color, x + paso * i * (abajo ? 0 : 1), y + abajo * i, lado, lado]);

export const LETREROS = [
  {
    nombre: "Cartel con cinta", an: 640, al: 250, trozos: [
      ["tarjeta", "oscuro", 30, 52, 580, 190, { radio: 26 }], ["tarjeta", "base", 40, 60, 560, 172, { radio: 20 }], ["marcoFino", "claro", 54, 74, 532, 144, { opacidad: 0.55 }],
      ["cintaPlegada", "oscuro", 70, 14, 500, 84], ["cinta", "acento", 116, 0, 408, 78], ["texto", "acento", 160, 8, 320, 62, { texto: "Nuzlocke", tamano: 40 }], ["texto", "base", 74, 104, 492, 104, { texto: "{locke}", tamano: 58 }]
    ]
  },
  {
    nombre: "Cinta plegada", an: 700, al: 150, trozos: [
      ["etiquetaDoble", "oscuro", 0, 38, 700, 104], ["trianguloRecto", "oscuro", 86, 110, 40, 32, { voltearX: true, voltearY: true }], ["trianguloRecto", "oscuro", 574, 110, 40, 32, { voltearY: true }],
      ["rectangulo", "base", 86, 6, 528, 104], ["linea", "claro", 100, 18, 500, 5, { opacidad: 0.6 }], ["linea", "claro", 100, 94, 500, 5, { opacidad: 0.6 }], ["texto", "base", 104, 16, 492, 84, { texto: "{entrenador}", tamano: 58 }]
    ]
  },
  {
    nombre: "Placa atornillada", an: 600, al: 170, trozos: [
      ["chaflan", "oscuro", 0, 6, 600, 164], ["chaflan", "base", 6, 0, 588, 158], ["marcoFino", "oscuro", 24, 18, 552, 122, { opacidad: 0.7 }],
      ...fila(2, "claro", 30, 24, 524, 16), ...fila(2, "claro", 30, 118, 524, 16), ["texto", "base", 66, 26, 468, 106, { texto: "{juego}", tamano: 52 }]
    ]
  },
  {
    nombre: "Marquesina", an: 680, al: 210, trozos: [
      ["tarjeta", "oscuro", 0, 0, 680, 210, { radio: 30 }], ["tarjeta", "base", 34, 34, 612, 142, { radio: 14 }],
      ...fila(11, "acento", 29, 9, 60, 18), ...fila(11, "acento", 29, 183, 60, 18), ...fila(3, "acento", 9, 55, 0, 18, 42), ...fila(3, "acento", 653, 55, 0, 18, 42),
      ["texto", "base", 50, 44, 580, 122, { texto: "{locke}", tamano: 72 }]
    ]
  },
  {
    nombre: "Insignia", an: 320, al: 330, trozos: [
      ["pendon", "oscuro", 74, 190, 66, 140, { giro: 14 }], ["pendon", "oscuro", 180, 190, 66, 140, { giro: -14 }], ["sello", "oscuro", 16, 0, 288, 288], ["circulo", "base", 40, 24, 240, 240],
      ["aro", "claro", 54, 38, 212, 212, { opacidad: 0.6 }], ["estrella", "acento", 130, 48, 60, 60], ["texto", "base", 62, 104, 196, 92, { texto: "{medallas}", tamano: 76 }], ["texto", "base", 76, 190, 168, 36, { texto: t("Medallas"), tamano: 26 }]
    ]
  },
  {
    nombre: "En dos pisos", an: 640, al: 200, trozos: [
      ["inclinada", "oscuro", 12, 14, 600, 118], ["inclinada", "base", 0, 0, 600, 118], ["inclinada", "acento", 150, 108, 470, 68], ["rayas", "claro", 520, 18, 74, 82, { opacidad: 0.35 }],
      ["texto", "base", 50, 8, 470, 102, { texto: "{entrenador}", tamano: 66 }], ["texto", "acento", 186, 114, 400, 56, { texto: "{juego}", tamano: 32 }]
    ]
  },
  {
    nombre: "Poste con flecha", an: 520, al: 330, trozos: [
      ["rectangulo", "oscuro", 226, 30, 40, 300], ["triangulo", "oscuro", 220, 0, 52, 34], ["flecha", "oscuro", 36, 58, 476, 104], ["flecha", "base", 28, 48, 476, 104],
      ["etiqueta", "oscuro", 8, 184, 400, 84], ["etiqueta", "acento", 0, 176, 400, 84], ["texto", "base", 48, 56, 380, 88, { texto: "{lider}", tamano: 50 }], ["texto", "acento", 58, 184, 326, 68, { texto: `${t("Tope")} {tope}`, tamano: 36 }]
    ]
  },
  {
    nombre: "Golpe de cómic", an: 460, al: 300, trozos: [
      ["estallido", "oscuro", 10, 12, 450, 288, { giro: 4 }], ["estallido", "acento", 0, 0, 450, 288, { giro: 4 }], ["estallido", "base", 52, 40, 346, 208, { giro: -4 }], ["texto", "base", 92, 86, 266, 116, { texto: "¡LOCKE!", tamano: 64, giro: -6 }]
    ]
  },
  {
    nombre: "Escudo con banda", an: 360, al: 320, trozos: [
      ["escudo", "oscuro", 50, 0, 260, 320], ["escudo", "base", 62, 12, 236, 294], ["corona", "acento", 146, 44, 68, 48], ["cintaPlegada", "oscuro", 0, 136, 360, 92], ["rectangulo", "acento", 34, 124, 292, 80],
      ["texto", "acento", 46, 130, 268, 68, { texto: "{entrenador}", tamano: 42 }], ["texto", "base", 110, 216, 140, 60, { texto: "{vidas}", tamano: 48 }]
    ]
  }
];

// Sus capas, ya vestidas con el tema y centradas en un punto
export function capasDeLetrero({ nombre, an, al, trozos }, tema, { x = an / 2, y = al / 2 } = {}) {
  const grupo = idNuevo();
  const [x0, y0] = [Math.round(x - an / 2), Math.round(y - al / 2)];
  return trozos.map(([silueta, color, tx, ty, tan, tal, cambios = {}]) => {
    const deTexto = silueta === "texto";
    const capa = capaNueva(deTexto ? "texto" : "forma", 0, 0, deTexto ? { rol: `${ROLES[color]}Texto` } : { rol: ROLES[color], silueta, radio: 0, suForma: true });
    Object.assign(capa, cambios);
    return { ...vestir(capa, tema), x: x0 + tx, y: y0 + ty, an: tan, al: tal, grupo, nombreGrupo: t(nombre) };
  });
}
