// ---------- Overlays: las capas que se pueden poner, sus opciones y las plantillas ----------
//
// Cada tipo de capa: cómo empieza (TIPOS[tipo].nueva) y qué se puede tocar en el panel de la
// derecha del editor (TIPOS[tipo].opciones: grupos de campos). Las opciones de texto, fondo e
// imagen se comparten entre tipos.

import { t } from "../comun/idioma.js";

export const MAX_CAPAS = 60;
export const TAMANOS = [
  { ancho: 1920, alto: 1080 },
  { ancho: 1280, alto: 720 },
  { ancho: 1080, alto: 1920 }
];

let contador = 0;
export function idNuevo() {
  contador += 1;
  return `c${Date.now().toString(36)}${contador.toString(36)}`;
}

const TEXTO = { fuente: "baloo", tamano: 28, color: "#ffffff", negrita: true, contorno: "#000000", grosorContorno: 5, sombra: false, alinear: "center" };
const CAJA = { fondo: "#141211", fondoOpacidad: 0.6, radio: 16, borde: "#ffffff", grosorBorde: 0 };

// Los campos de cada grupo: [propiedad, tipo de campo, opciones]
const G_TEXTO = ["Texto", [
  ["fuente", "elegir", { baloo: "Baloo", nunito: "Nunito", pixel: "Pixel", gruesa: "Arial Black", normal: "Arial" }],
  ["tamano", "numero", { min: 6, max: 300 }],
  ["color", "color"],
  ["negrita", "si"],
  ["contorno", "color"],
  ["grosorContorno", "numero", { min: 0, max: 40 }],
  ["sombra", "si"]
]];
const G_ALINEAR = ["alinear", "elegir", { left: "Izquierda", center: "Centro", right: "Derecha" }];
const G_FONDO = ["Fondo", [
  ["fondo", "color"],
  ["fondoOpacidad", "porcentaje"],
  ["radio", "numero", { min: 0, max: 400 }],
  ["borde", "color"],
  ["grosorBorde", "numero", { min: 0, max: 40 }]
]];
const IMAGEN_POKEMON = ["imagen", "elegir", { retrato: "Mundo Misterioso", arte: "Arte oficial", sprite: "Sprite" }];

export const TIPOS = {
  equipo: {
    nombre: "Equipo",
    icono: "pokeball",
    nueva: () => ({ an: 1080, al: 200, columnas: 6, separacion: 14, imagen: "retrato", nombre: true, nivel: true, tipos: false, vacios: true, queNombre: "mote", ...CAJA, ...TEXTO, tamano: 24 }),
    opciones: [
      ["Pokémon", [IMAGEN_POKEMON, ["columnas", "numero", { min: 1, max: 6 }], ["separacion", "numero", { min: 0, max: 200 }],
        ["nombre", "si"], ["queNombre", "elegir", { mote: "Mote (o especie)", especie: "Especie" }], ["nivel", "si"], ["tipos", "si"], ["vacios", "si"]]],
      G_FONDO, G_TEXTO
    ]
  },
  pokemon: {
    nombre: "Un Pokémon del equipo",
    icono: "estrella",
    nueva: () => ({ an: 200, al: 220, posicion: 0, imagen: "retrato", nombre: true, nivel: true, tipos: false, vacios: true, queNombre: "mote", ...CAJA, ...TEXTO, tamano: 24 }),
    opciones: [
      ["Pokémon", [["posicion", "elegir", { 0: "1.º", 1: "2.º", 2: "3.º", 3: "4.º", 4: "5.º", 5: "6.º" }], IMAGEN_POKEMON,
        ["nombre", "si"], ["queNombre", "elegir", { mote: "Mote (o especie)", especie: "Especie" }], ["nivel", "si"], ["tipos", "si"], ["vacios", "si"]]],
      G_FONDO, G_TEXTO
    ]
  },
  caidos: {
    nombre: "Caídos",
    icono: "calavera",
    nueva: () => ({ an: 640, al: 80, maximo: 8, columnas: 8, separacion: 6, imagen: "retrato", gris: true, nombre: false, nivel: false, tipos: false, vacios: false, queNombre: "mote", ...CAJA, fondoOpacidad: 0.4, radio: 10, ...TEXTO, tamano: 16 }),
    opciones: [
      ["Pokémon", [IMAGEN_POKEMON, ["maximo", "numero", { min: 1, max: 30 }], ["columnas", "numero", { min: 1, max: 30 }], ["separacion", "numero", { min: 0, max: 200 }],
        ["gris", "si"], ["nombre", "si"], ["vacios", "si"]]],
      G_FONDO, G_TEXTO
    ]
  },
  medallas: {
    nombre: "Medallas",
    icono: "escudo",
    nueva: () => ({ an: 560, al: 70, columnas: 8, separacion: 6, apagadas: "tenue", ...CAJA, fondoOpacidad: 0, radio: 10 }),
    opciones: [
      ["Medallas", [["columnas", "numero", { min: 1, max: 16 }], ["separacion", "numero", { min: 0, max: 200 }],
        ["apagadas", "elegir", { tenue: "Transparentes", gris: "En gris", ocultas: "Sin enseñar" }]]],
      G_FONDO
    ]
  },
  dato: {
    nombre: "Dato del locke",
    icono: "estadisticas",
    nueva: () => ({ an: 300, al: 70, campo: "vidas", antes: `${t("Vidas")}: `, despues: "", ...CAJA, ...TEXTO }),
    opciones: [
      ["Dato", [["campo", "elegir", {
        vidas: "Vidas", victorias: "Victorias", muertos: "Caídos", capturados: "Capturados", caja: "En la caja", medallas: "Medallas",
        nivelMax: "Nivel más alto", puesto: "Puesto", proximo: "Próximo combate", locke: "Nombre del locke", juego: "Juego", entrenador: "Entrenador"
      }], ["antes", "texto"], ["despues", "texto"], G_ALINEAR]],
      G_TEXTO, G_FONDO
    ]
  },
  jugadores: {
    nombre: "Marcador del locke",
    icono: "trofeo",
    nueva: () => ({ an: 420, al: 150, separacion: 8, verVidas: true, verVictorias: true, verMuertos: false, ...CAJA, ...TEXTO, tamano: 26 }),
    opciones: [
      ["Marcador", [["verVidas", "si"], ["verVictorias", "si"], ["verMuertos", "si"], ["separacion", "numero", { min: 0, max: 200 }]]],
      G_TEXTO, G_FONDO
    ]
  },
  texto: {
    nombre: "Texto",
    icono: "lapiz",
    nueva: () => ({ an: 420, al: 80, texto: t("Mi texto"), ...CAJA, fondoOpacidad: 0, ...TEXTO, tamano: 44 }),
    opciones: [["Texto", [["texto", "texto"], G_ALINEAR]], G_TEXTO, G_FONDO]
  },
  imagen: {
    nombre: "Imagen",
    icono: "imagen",
    nueva: () => ({ an: 400, al: 300, src: "", ajuste: "contener", radio: 0, pixel: false }),
    opciones: [["Imagen", [["src", "archivo"], ["ajuste", "elegir", { contener: "Entera", cubrir: "Llenar el hueco", estirar: "Estirar" }], ["radio", "numero", { min: 0, max: 400 }], ["pixel", "si"]]]]
  },
  forma: {
    nombre: "Recuadro",
    icono: "cuadricula",
    nueva: () => ({ an: 500, al: 260, ...CAJA }),
    opciones: [G_FONDO]
  }
};

// Los nombres de cada opción (para el panel)
export const NOMBRES_OPCION = () => ({
  imagen: t("Imagen"), columnas: t("Columnas"), separacion: t("Separación"), nombre: t("Nombre"), queNombre: t("Qué nombre"),
  nivel: t("Nivel"), tipos: t("Tipos"), vacios: t("Huecos vacíos"), posicion: t("Posición"), maximo: t("Cuántos"),
  gris: t("En gris"), apagadas: t("Las que faltan"), campo: t("Dato"), antes: t("Texto antes"), despues: t("Texto después"),
  alinear: t("Alinear"), verVidas: t("Vidas"), verVictorias: t("Victorias"), verMuertos: t("Caídos"), texto: t("Texto"),
  src: t("Archivo"), ajuste: t("Ajuste"), radio: t("Esquinas"), pixel: t("Pixel art"), fuente: t("Fuente"), tamano: t("Tamaño"),
  color: t("Color"), negrita: t("Negrita"), contorno: t("Contorno"), grosorContorno: t("Grosor del contorno"), sombra: t("Sombra"),
  fondo: t("Color de fondo"), fondoOpacidad: t("Opacidad del fondo"), borde: t("Borde"), grosorBorde: t("Grosor del borde")
});

export function capaNueva(tipo, x, y) {
  const definicion = TIPOS[tipo];
  const capa = { id: idNuevo(), tipo, x: 0, y: 0, opacidad: 1, oculta: false, ...definicion.nueva() };
  capa.x = Math.round(x - capa.an / 2);
  capa.y = Math.round(y - capa.al / 2);
  return capa;
}

// ---------- Plantillas para empezar ----------

function con(tipo, cambios) {
  return { id: idNuevo(), tipo, opacidad: 1, oculta: false, ...TIPOS[tipo].nueva(), ...cambios };
}

export const PLANTILLAS = {
  vacio: { nombre: "Vacío", capas: () => [] },
  abajo: {
    nombre: "Equipo abajo",
    capas: () => [
      con("forma", { x: 0, y: 900, an: 1920, al: 180, radio: 0, fondoOpacidad: 0.55 }),
      con("equipo", { x: 40, y: 912, an: 1100, al: 156, fondoOpacidad: 0.5, tamano: 20 }),
      con("medallas", { x: 1180, y: 925, an: 700, al: 70 }),
      con("dato", { x: 1180, y: 1000, an: 220, al: 56, campo: "vidas", antes: `♥ `, fondoOpacidad: 0, tamano: 34 }),
      con("dato", { x: 1420, y: 1000, an: 220, al: 56, campo: "victorias", antes: `★ `, fondoOpacidad: 0, tamano: 34 }),
      con("dato", { x: 1660, y: 1000, an: 220, al: 56, campo: "muertos", antes: `✝ `, fondoOpacidad: 0, tamano: 34 })
    ]
  },
  lado: {
    nombre: "Panel a la derecha",
    capas: () => [
      con("forma", { x: 1500, y: 0, an: 420, al: 1080, radio: 0, fondoOpacidad: 0.6 }),
      con("dato", { x: 1520, y: 20, an: 380, al: 70, campo: "locke", antes: "", fondoOpacidad: 0, tamano: 40 }),
      con("equipo", { x: 1520, y: 110, an: 380, al: 560, columnas: 2, tamano: 22, fondoOpacidad: 0.45 }),
      con("medallas", { x: 1520, y: 690, an: 380, al: 96, columnas: 4 }),
      con("jugadores", { x: 1520, y: 806, an: 380, al: 140, tamano: 24 }),
      con("caidos", { x: 1520, y: 966, an: 380, al: 90, maximo: 6, columnas: 6 })
    ]
  },
  arriba: {
    nombre: "Barra arriba",
    capas: () => [
      con("forma", { x: 0, y: 0, an: 1920, al: 110, radio: 0, fondoOpacidad: 0.55 }),
      con("dato", { x: 30, y: 20, an: 420, al: 70, campo: "locke", antes: "", alinear: "left", fondoOpacidad: 0, tamano: 40 }),
      con("equipo", { x: 480, y: 10, an: 640, al: 90, tamano: 14, nombre: false, nivel: true, fondoOpacidad: 0.4 }),
      con("medallas", { x: 1150, y: 22, an: 460, al: 66 }),
      con("dato", { x: 1640, y: 20, an: 250, al: 70, campo: "vidas", antes: `♥ `, fondoOpacidad: 0, tamano: 40 })
    ]
  }
};

// ---------- Datos de ejemplo (sin partida vinculada todavía) ----------

const MEDALLAS_EJEMPLO = [1, 2, 3, 4, 5, 6, 7, 8];
const URL_MEDALLAS = "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/badges/";

export function datosDeEjemplo() {
  const p = (id, especie, mote, nivel, tipos) => ({ id, especie, mote, nivel, tipos });
  return {
    ejemplo: true,
    entrenador: "Rojo",
    juego: "Pokémon Rojo Fuego",
    locke: t("Mi locke"),
    equipo: [
      p(6, "Charizard", "Chispas", 48, ["fire", "flying"]),
      p(94, "Gengar", "", 46, ["ghost", "poison"]),
      p(131, "Lapras", "Nessie", 45, ["water", "ice"]),
      p(65, "Alakazam", "", 44, ["psychic"]),
      p(112, "Rhydon", "Roca", 45, ["ground", "rock"]),
      p(143, "Snorlax", "", 47, ["normal"])
    ],
    caja: 14,
    caidos: [p(16, "Pidgey", "Pío", 12), p(19, "Rattata", "", 9), p(25, "Pikachu", "Chispa", 22)],
    caidosTotal: 3,
    medallas: MEDALLAS_EJEMPLO.map((n, i) => ({ imagen: `${URL_MEDALLAS}${n}.png`, tiene: i < 5 })),
    vidas: 3,
    victorias: 4,
    puesto: 1,
    proximo: "Sabrina",
    jugadores: [
      { nombre: "Rojo", vidas: 3, victorias: 4, muertos: 3, yo: true },
      { nombre: "Azul", vidas: 2, victorias: 3, muertos: 5 }
    ]
  };
}
