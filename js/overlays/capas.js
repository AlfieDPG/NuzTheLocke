// ---------- Overlays: las capas que se pueden poner y lo que se puede tocar de cada una ----------
//
// Cada tipo de capa (TIPOS[tipo]):
//   nombre, icono, grupo (dónde sale en «Añadir»: locke, hueco o dibujo)
//   nueva()       cómo empieza
//   variantes     maneras de enseñarlo: { nombre, cambios }. En el panel salen con su miniatura; al elegir
//                 una se aplican los cambios (los colores del tema se quedan)
//   opciones      las secciones del panel: [id, título, campos]; un campo es
//                 [propiedad, tipo de campo, opciones, cuándo sale (capa) => sí o no]
//
// En los colores, «vacio» es cómo se llama no elegir ninguno (Automático, Ninguno...) y «nada», que además
// puede ser transparente.
//
// Las secciones de caja, textura, letra, imagen y efectos se comparten entre tipos.

import { t } from "../comun/idioma.js";
import { ACABADOS, RELLENOS, RELLENOS_POKEMON, rellenoDe } from "./acabados.js";
import { ENCUADRES } from "./imagenes.js";
import { DISPOSICIONES, mejorRejilla } from "./pintar.js";
import { esNada } from "./colores.js";
import { ANIMACIONES } from "./avisos.js";

export const MAX_CAPAS = 60;
export const TAMANOS = [
  { ancho: 1920, alto: 1080 },
  { ancho: 2560, alto: 1440 },
  { ancho: 1280, alto: 720 },
  { ancho: 1080, alto: 1920 }
];

let contador = 0;
export function idNuevo() {
  contador += 1;
  return `c${Date.now().toString(36)}${contador.toString(36)}`;
}

// ---------- Cómo empieza cada cosa ----------

const TEXTO = {
  fuente: "baloo", tamano: 28, color: "#ffffff", color2: "", negrita: true, cursiva: false, mayusculas: false, espaciado: 0,
  contorno: "#1c1816", grosorContorno: 4, contorno2: "", grosorContorno2: 0, relieve: 0, relieveColor: "#000000", sombra: false, alinear: "center"
};
const CAJA = {
  silueta: "tarjeta", radio: 16, relleno: "color", fondo: "#3f3836", fondo2: "", angulo: 90, fondoOpacidad: 1,
  textura: "", texturaColor: "", texturaOpacidad: 1, texturaEscala: 1, acabado: "liso", borde: "", grosorBorde: 0
};
const SIN_CAJA = { ...CAJA, fondoOpacidad: 0 };
const MARCO = {
  silueta: "tarjeta", grosor: 16, radio: 18, colorMarco: "#4b4341", borde: "", grosorBorde: 0, acabado: "liso",
  textura: "", texturaColor: "", texturaOpacidad: 1, texturaEscala: 1, adorno: "", adornoColor: "", adornoColor2: "", adornoTamano: 1
};
const FOTO = { imagen: "arte", encuadre: "cubrir", encaje: 2, zoom: 1, despX: 0, despY: 0, giroImagen: 0, espejo: false, imgTrazo: 0, imgTrazoColor: "#ffffff", imgSombra: false };
const FICHA = { nombre: true, queNombre: "mote", nivel: true, nivelEn: "linea", tipos: false, tiposEn: "chips", textoEn: "encima", placa: "sombra", placaColor: "#1c1816" };
const VIDAS = { icono: "corazon", colorLleno: "#e8483f", colorVacio: "#241f1d" };

// ---------- Campos y secciones que se comparten ----------

const es = (prop, ...valores) => (capa) => valores.includes(capa[prop] ?? "");
const noEs = (prop, ...valores) => (capa) => !valores.includes(capa[prop] ?? "");
const lleva = (prop) => (capa) => Boolean(capa[prop]);
const conRelleno = (...cuales) => (capa) => cuales.includes(rellenoDe(capa));

const CAMPOS_TEXTURA = [
  ["textura", "textura"],
  ["texturaColor", "color", { vacio: "Automático" }, lleva("textura")],
  ["texturaOpacidad", "porcentaje", {}, lleva("textura")],
  ["texturaEscala", "deslizador", { min: 0.4, max: 4, paso: 0.1, por: 100, unidad: "%" }, lleva("textura")]
];
const camposCaja = (rellenos, conForma = true) => [
  ...(conForma ? [["silueta", "forma"], ["radio", "deslizador", { min: 0, max: 200 }, es("silueta", "", "tarjeta", "inclinada", "hexagono", "pixelada", "ticket", "etiqueta", "flecha", "bocadillo", "octogono", "chaflan", "tecnica")]] : []),
  ["relleno", "elegir", rellenos],
  ["fondo", "color", { nada: true }, (capa) => !["ninguno"].includes(rellenoDe(capa))],
  ["fondo2", "color", { vacio: "Automático", nada: true }, conRelleno("degradado", "radial", "pokeball")],
  ["angulo", "deslizador", { min: 0, max: 360, unidad: "°" }, conRelleno("degradado", "tiposTono")],
  ["fondoSrc", "archivo", {}, conRelleno("imagen")],
  ["fondoZoom", "deslizador", { min: 1, max: 4, paso: 0.05, por: 100, unidad: "%", defecto: 1 }, conRelleno("imagen")],
  ["fondoX", "deslizador", { min: -100, max: 100, unidad: "%", defecto: 0 }, conRelleno("imagen")],
  ["fondoY", "deslizador", { min: -100, max: 100, unidad: "%", defecto: 0 }, conRelleno("imagen")],
  ["fondoOpacidad", "porcentaje", {}, (capa) => rellenoDe(capa) !== "ninguno"],
  ["acabado", "acabado", ACABADOS],
  ["borde", "color", { vacio: "Automático", nada: true }, noEs("acabado", "bordado", "papel")],
  ["grosorBorde", "deslizador", { min: 0, max: 40 }, (capa) => !["bordado", "papel"].includes(capa.acabado) && !esNada(capa.borde)]
];
const S_CAJA = ["caja", "Caja", camposCaja(RELLENOS)];
const S_CAJA_POKEMON = ["caja", "Caja", camposCaja(RELLENOS_POKEMON)];
const S_TEXTURA = ["textura", "Textura", CAMPOS_TEXTURA];
const ACABADOS_LETRA = { "": "Liso", bordado: "Bordado" };
const S_LETRA = ["letra", "Letra", [
  ["fuente", "fuente"],
  ["fuentePropia", "texto", { ayuda: "El nombre de una letra instalada en tu ordenador" }, es("fuente", "propia")],
  ["tamano", "deslizador", { min: 6, max: 300 }],
  ["color", "color", { nada: true }],
  ["color2", "color", { vacio: "Sin degradado", nada: true }],
  ["estiloLetra", "botones", { negrita: ["negrita", "Negrita"], cursiva: ["cursiva", "Cursiva"], mayusculas: ["mayusculas", "Mayúsculas"], sombra: ["sombra", "Sombra"] }],
  ["contorno", "color", { vacio: "Ninguno" }],
  ["grosorContorno", "deslizador", { min: 0, max: 40, paso: 0.5 }, lleva("contorno")],
  ["contorno2", "color", { vacio: "Ninguno" }],
  ["grosorContorno2", "deslizador", { min: 0, max: 40, paso: 0.5 }, lleva("contorno2")],
  ["espaciado", "deslizador", { min: -10, max: 60, unidad: "%" }],
  ["acabadoLetra", "elegir", ACABADOS_LETRA]
]];
// La de quien tiene tipos (un Pokémon, un líder): la letra y su contorno también pueden ir del color de los suyos
const EN_SU_TIPO = {
  color: es("letraTipo", ""), color2: es("letraTipo", ""), contorno: (capa) => !capa.contornoTipo, grosorContorno: (capa) => Boolean(capa.contorno || capa.contornoTipo)
};
const conSusTipos = (campos) => campos.flatMap((campo) => {
  const [prop, tipo, opciones = {}, cuando] = campo;
  const suyo = EN_SU_TIPO[prop] ? [prop, tipo, opciones, EN_SU_TIPO[prop]] : [prop, tipo, opciones, cuando];
  if (prop === "color") return [["letraTipo", "elegir", { "": "El que elijas", liso: "Color de su tipo", luz: "Su tipo, con luz", tipos: "Degradado de sus tipos" }], suyo];
  if (prop === "contorno") return [["contornoTipo", "si"], suyo];
  return [suyo];
});
const S_LETRA_POKEMON = ["letra", "Letra", conSusTipos(S_LETRA[2])];
const S_LETRA_SUELTA = ["letra", "Letra", [
  ...S_LETRA[2],
  ["relieve", "deslizador", { min: 0, max: 40, defecto: 0 }],
  ["relieveColor", "color", {}, lleva("relieve")]
]];
// (el nombre de un Pokémon o de un líder, ya separado: también puede ir del color de su tipo)
const noTieneTipos = (capa) => !capa.de || capa.de.tipo === "jugadores";
const ALINEAR = ["alinear", "alinear"];
const S_MARCO = ["marco", "Marco", [
  ["silueta", "forma"],
  ["radio", "deslizador", { min: 0, max: 200 }],
  ["grosor", "deslizador", { min: 0, max: 80 }],
  ["colorMarco", "color", { nada: true }],
  ["acabado", "acabado", ACABADOS],
  ["borde", "color", { vacio: "Automático", nada: true }, noEs("acabado", "bordado", "papel")],
  ["grosorBorde", "deslizador", { min: 0, max: 20 }, es("acabado", "", "liso")]
]];
const S_ADORNO = ["adorno", "Adorno", [
  ["adorno", "adorno"],
  ["adornoColor", "color", { vacio: "El suyo" }, lleva("adorno")],
  ["adornoColor2", "color", { vacio: "El suyo" }, lleva("adorno")],
  ["adornoTamano", "deslizador", { min: 0.4, max: 3, paso: 0.05, por: 100, unidad: "%", defecto: 1 }, lleva("adorno")]
]];
const CAMPOS_ENCUADRE = [
  ["encuadre", "elegir", ENCUADRES],
  ["encuadrar", "encuadrar"],
  ["enCaja", "si", {}, lleva("imagenEntera")],
  ["zoom", "deslizador", { min: 0.3, max: 4, paso: 0.02, por: 100, unidad: "%", defecto: 1 }],
  ["despX", "deslizador", { min: -100, max: 100, unidad: "%", defecto: 0 }],
  ["despY", "deslizador", { min: -100, max: 100, unidad: "%", defecto: 0 }],
  ["giroImagen", "deslizador", { min: -180, max: 180, unidad: "°", defecto: 0 }],
  ["espejo", "si"]
];
const CAMPOS_PEGATINA = [
  ["imgTrazo", "deslizador", { min: 0, max: 20, defecto: 0 }],
  ["imgTrazoColor", "color", {}, lleva("imgTrazo")]
];
const IMAGEN_POKEMON = ["imagen", "elegir", { arte: "Arte oficial", retrato: "Mundo Misterioso", sprite: "Sprite" }];
const S_FOTO = ["foto", "Imagen", [IMAGEN_POKEMON, ...CAMPOS_ENCUADRE, ...CAMPOS_PEGATINA, ["imgSombra", "si"]]];
const CAMPOS_FICHA = [
  ["nombre", "si"],
  ["queNombre", "elegir", { mote: "Mote (o especie)", especie: "Especie" }, lleva("nombre")],
  ["nivel", "si"],
  ["nivelEn", "elegir", { linea: "Debajo del nombre", nombre: "Junto al nombre", esquina: "En una esquina" }, lleva("nivel")],
  ["tipos", "si"],
  ["tiposEn", "elegir", { chips: "Con su nombre", iconos: "Solo el icono" }, lleva("tipos")],
  ["textoEn", "elegir", { encima: "Sobre la imagen", dentro: "Debajo, dentro de la caja", debajo: "Debajo, fuera de la caja", arriba: "overlay|Arriba", lado: "Al lado" }]
];
const S_FICHA = ["ficha", "Nombre, nivel y tipos", CAMPOS_FICHA];
// Lo que va detrás del texto que está sobre la imagen (y de la chapa del nivel, en su esquina): aparte, porque
// es lo primero que se busca para dejar la letra flotando. placaSombra: el color del sombreado; los de las
// demás van en placaColor, que lo pone el tema
const sobreLaImagen = (...cuales) => (capa) => capa.textoEn === "encima" && cuales.includes(capa.placa || "");
const CON_COLOR = ["banda", "pildora", "etiqueta", "brocha"];
const nivelEnEsquina = (capa) => Boolean(capa.nivel) && capa.nivelEn === "esquina";
const S_DETRAS = ["detras", "Detrás del texto", [
  ["placa", "elegir", { "": "Sin nada detrás", sombra: "Sombreado", banda: "Banda", pildora: "Píldora", etiqueta: "Etiqueta", brocha: "Brochazo" }, es("textoEn", "encima")],
  ["placaSombra", "color", { defecto: "#000000", nada: true }, sobreLaImagen("sombra")],
  ["placaFuerza", "porcentaje", { defecto: 0.62 }, sobreLaImagen("sombra")],
  ["placaAlto", "deslizador", { min: 0, max: 6, paso: 0.05, por: 100, unidad: "%", defecto: 0.7 }, sobreLaImagen("sombra")],
  ["placaColor", "color", { nada: true }, (capa) => sobreLaImagen(...CON_COLOR)(capa) || nivelEnEsquina(capa)],
  ["placaOpacidad", "porcentaje", {}, sobreLaImagen(...CON_COLOR)]
], (capa) => (capa.textoEn === "encima" && Boolean(capa.nombre || capa.nivel || capa.tipos)) || nivelEnEsquina(capa)];
const columnas = (max, auto = false) => ["columnas", "deslizador", { min: auto ? 0 : 1, max, ...(auto ? { cero: "Solas" } : {}) }];
const SEPARACION = ["separacion", "deslizador", { min: 0, max: 100 }];
const DISPOSICION = ["disposicion", "elegir", DISPOSICIONES];

// Lo que tienen todas las capas
export const S_EFECTOS = ["efectos", "Efectos", [
  ["efSombra", "si"],
  ["efSombraColor", "color", { defecto: "#000000" }, lleva("efSombra")],
  ["efSombraOpacidad", "porcentaje", { defecto: 0.5 }, lleva("efSombra")],
  ["efSombraDistancia", "deslizador", { min: 0, max: 80, defecto: 8 }, lleva("efSombra")],
  ["efSombraDifusion", "deslizador", { min: 0, max: 80, defecto: 12 }, lleva("efSombra")],
  ["efSombraAngulo", "deslizador", { min: 0, max: 360, unidad: "°", defecto: 90 }, lleva("efSombra")],
  ["efTrazo", "si"],
  ["efTrazoColor", "color", { defecto: "#ffffff" }, lleva("efTrazo")],
  ["efTrazoGrosor", "deslizador", { min: 1, max: 40, defecto: 6 }, lleva("efTrazo")],
  ["efLuz", "si"],
  ["efLuzColor", "color", { defecto: "#7fe9ff" }, lleva("efLuz")],
  ["efLuzTamano", "deslizador", { min: 2, max: 100, defecto: 24 }, lleva("efLuz")],
  ["efLuzFuerza", "porcentaje", { defecto: 0.6 }, lleva("efLuz")],
  ["efTinte", "si"],
  ["efTinteColor", "color", { defecto: "#ff5d6c" }, lleva("efTinte")],
  ["efTinteColor2", "color", { vacio: "Sin degradado", nada: true }, lleva("efTinte")],
  ["efTinteAngulo", "deslizador", { min: 0, max: 360, unidad: "°", defecto: 90 }, (capa) => capa.efTinte && capa.efTinteColor2],
  ["efTinteOpacidad", "porcentaje", { defecto: 0.5 }, lleva("efTinte")]
]];
export const S_AJUSTES = ["ajustes", "Ajustes de imagen", [
  ["fBrillo", "deslizador", { min: -100, max: 100, defecto: 0 }],
  ["fContraste", "deslizador", { min: -100, max: 100, defecto: 0 }],
  ["fSaturacion", "deslizador", { min: -100, max: 100, defecto: 0 }],
  ["fTono", "deslizador", { min: -180, max: 180, unidad: "°", defecto: 0 }],
  ["fSepia", "deslizador", { min: 0, max: 100, unidad: "%", defecto: 0 }],
  ["fInvertir", "deslizador", { min: 0, max: 100, unidad: "%", defecto: 0 }],
  ["fDesenfoque", "deslizador", { min: 0, max: 60, defecto: 0 }]
]];

// ---------- Maneras de enseñar un Pokémon ----------

const V_POKEMON = [
  { nombre: "Llena la caja", cambios: { silueta: "tarjeta", encuadre: "cubrir", textoEn: "encima", placa: "sombra", nombre: true } },
  { nombre: "Con banda", cambios: { silueta: "tarjeta", encuadre: "cubrir", textoEn: "encima", placa: "banda", nombre: true } },
  { nombre: "Asoma", cambios: { silueta: "tarjeta", encuadre: "asoma", textoEn: "encima", placa: "pildora", nombre: true } },
  { nombre: "Retratos", cambios: { silueta: "tarjeta", imagen: "retrato", encuadre: "cubrir", textoEn: "debajo", placa: "", nombre: true } },
  { nombre: "Color de su tipo", cambios: { silueta: "tarjeta", relleno: "tipo", encuadre: "entero", textoEn: "encima", placa: "sombra", nombre: true } },
  { nombre: "Poké Ball", cambios: { silueta: "circulo", relleno: "pokeball", fondo: "#e23b3b", fondo2: "", encuadre: "entero", textoEn: "debajo", placa: "", nombre: true } },
  { nombre: "Pegatina", cambios: { fondoOpacidad: 0, grosorBorde: 0, acabado: "liso", bordado: false, encuadre: "entero", imgTrazo: 6, imgTrazoColor: "#ffffff", textoEn: "debajo", placa: "", nombre: true } },
  { nombre: "Suelto", cambios: { fondoOpacidad: 0, grosorBorde: 0, acabado: "liso", bordado: false, encuadre: "entero", imgTrazo: 0, textoEn: "debajo", placa: "", nombre: true } },
  { nombre: "Letra flotando", cambios: { silueta: "tarjeta", encuadre: "cubrir", textoEn: "encima", placa: "", nombre: true } }
];
// Las que llevan caja la vuelven a poner aunque vinieran de una que la quitaba
const conCajaPuesta = (lista) => lista.map((variante) => ({ ...variante, cambios: "fondoOpacidad" in variante.cambios ? variante.cambios : { fondoOpacidad: 1, imgTrazo: 0, ...variante.cambios } }));

// Lo que cambia una variante en esa capa. ideal: [cuántas cosas, ancho entre alto de cada una], para las que
// necesitan otras columnas; segun(capa): más cambios, según cómo sea la capa
export function cambiosDe({ cambios, ideal, segun }, capa) {
  if (segun) return { ...cambios, ...segun(capa) };
  if (!ideal) return cambios;
  const cuantas = capa.tipo === "equipo" ? ideal[0] : Math.min(ideal[0], capa.maximo || ideal[0]);
  return { ...cambios, columnas: mejorRejilla(cuantas, capa.an, capa.al, 0.05, ideal[1]).columnas };
}

const V_EQUIPO = conCajaPuesta([
  ...V_POKEMON,
  { nombre: "Fichas al lado", ideal: [6, 2.7], cambios: { disposicion: "rejilla", silueta: "tarjeta", encuadre: "cubrir", textoEn: "lado", placa: "", nombre: true, nivel: true, nivelEn: "linea", tipos: true, tiposEn: "chips" } },
  { nombre: "Panal", cambios: { disposicion: "panal", silueta: "hexagono", encuadre: "cubrir", textoEn: "encima", placa: "sombra", nombre: true } },
  { nombre: "Zigzag", cambios: { disposicion: "zigzag", silueta: "tarjeta", encuadre: "cubrir", textoEn: "encima", placa: "sombra", nombre: true } },
  { nombre: "Cartas en abanico", cambios: { disposicion: "abanico", silueta: "tarjeta", relleno: "tipo", encuadre: "cubrir", textoEn: "encima", placa: "banda", nombre: true } },
  { nombre: "Uno grande", cambios: { disposicion: "destacado", silueta: "tarjeta", encuadre: "cubrir", textoEn: "encima", placa: "sombra", nombre: true } }
]);

const CAMPOS_DE_DATO = {
  vidas: "Vidas", victorias: "Victorias", muertos: "Caídos", capturados: "Capturados", caja: "En la caja", medallas: "Medallas",
  nivelMax: "Nivel más alto", tope: "Tope de nivel", lider: "Próximo líder", puesto: "overlay|Puesto", proximo: "Próximo combate",
  locke: "Nombre del locke", juego: "Juego", entrenador: "Entrenador"
};
export const tituloDeCampo = (campo) => t(CAMPOS_DE_DATO[campo] || "Dato");
const ICONOS = {
  corazon: "Corazón", corazonPixel: "Corazón pixelado", pokeball: "Poké Ball", estrella: "Estrella", destello: "Destello", calavera: "Calavera", llama: "Llama",
  rayo: "Rayo", gota: "Gota", hoja: "Hoja", luna: "Luna", corona: "Corona", cruz: "Cruz", mas: "Botiquín", escudo: "Escudo", rombo: "Rombo", triangulo: "Triángulo", circulo: "Círculo"
};

// ---------- Los tipos ----------

export const GRUPOS_CAPA = { locke: "De tu locke", hueco: "Huecos", dibujo: "Dibujo" };

export const TIPOS = {
  equipo: {
    nombre: "Equipo", icono: "pokeball", grupo: "locke",
    nueva: () => ({ an: 1100, al: 190, columnas: 6, separacion: 10, disposicion: "rejilla", vacios: true, ajustes: {}, ...CAJA, ...TEXTO, ...FOTO, ...FICHA, tamano: 26 }),
    variantes: V_EQUIPO,
    opciones: [
      ["contenido", "Equipo", [DISPOSICION, columnas(6), SEPARACION, ["vacios", "si"]]],
      S_FOTO, S_FICHA, S_DETRAS, S_CAJA_POKEMON, S_TEXTURA, S_LETRA_POKEMON
    ]
  },
  pokemon: {
    nombre: "Un Pokémon del equipo", icono: "estrella", grupo: "locke",
    nueva: () => ({ an: 240, al: 260, posicion: 0, disposicion: "rejilla", vacios: true, ajustes: {}, ...CAJA, ...TEXTO, ...FOTO, ...FICHA, tamano: 28 }),
    variantes: conCajaPuesta(V_POKEMON),
    opciones: [
      ["contenido", "Pokémon", [["posicion", "elegir", { 0: "1.º", 1: "2.º", 2: "3.º", 3: "4.º", 4: "5.º", 5: "6.º" }], ["vacios", "si"]]],
      S_FOTO, S_FICHA, S_DETRAS, S_CAJA_POKEMON, S_TEXTURA, S_LETRA_POKEMON
    ]
  },
  vidas: {
    nombre: "Vidas", icono: "corazon", grupo: "locke",
    nueva: () => ({ an: 460, al: 130, estilo: "marcador", titulo: "", columnas: 0, maximo: 0, ...VIDAS, ...CAJA, ...TEXTO, colorTitulo: "#ffc94d", tamano: 30 }),
    variantes: [
      { nombre: "Número y corazones", cambios: { estilo: "marcador" } },
      { nombre: "Corazones", cambios: { estilo: "iconos" } },
      { nombre: "Corazones sin caja", cambios: { estilo: "iconos", fondoOpacidad: 0 } },
      { nombre: "Número grande", cambios: { estilo: "numero", fondoOpacidad: 0 } },
      { nombre: "Barra de vida", cambios: { estilo: "barra" } },
      // En letras hace falta decir de qué son; en las demás, ya lo dice el dibujo
      { nombre: "Texto", cambios: { estilo: "texto" }, segun: ({ an, al, titulo }) => ({ titulo: titulo || t("Vidas"), tamano: Math.round(Math.min(al * 0.5, an / 6)) }) }
    ].map((variante) => ({ segun: ({ titulo }) => ({ titulo: titulo === t("Vidas") ? "" : titulo || "" }), ...variante, cambios: { fondoOpacidad: 1, ...variante.cambios } })),
    opciones: [
      ["contenido", "Vidas", [
        ["icono", "icono", ICONOS], ["colorLleno", "color"], ["colorVacio", "color", { vacio: "No se ven" }],
        ["maximo", "deslizador", { min: 0, max: 60, cero: "Las del locke" }], columnas(20, true),
        ["aireIconos", "deslizador", { min: -0.6, max: 2, paso: 0.02, por: 100, unidad: "%", defecto: 0.12 }, es("estilo", "", "iconos", "marcador")],
        ["titulo", "texto"], ["colorTitulo", "color", {}, lleva("titulo")]
      ]],
      ["numero", "overlay|Número", [
        ["numeroY", "deslizador", { min: -60, max: 60, unidad: "%", defecto: 0 }], ["numeroEscala", "deslizador", { min: 0.2, max: 2.5, paso: 0.02, por: 100, unidad: "%", defecto: 1 }],
        ["numeroColor", "color", { vacio: "Automático", nada: true }]
      ], es("estilo", "marcador", "numero", "barra")],
      S_CAJA, S_TEXTURA, S_LETRA
    ]
  },
  medallas: {
    nombre: "Medallas", icono: "escudo", grupo: "locke",
    // (las de antes, sin estilo, son «sueltas»)
    nueva: () => ({ an: 620, al: 96, columnas: 8, separacion: 8, estilo: "estuche", apagadas: "tenue", ...CAJA, ...TEXTO, colorLleno: "#ffc94d", colorVacio: "#241f1d" }),
    variantes: [
      { nombre: "Estuche", cambios: { estilo: "estuche" } },
      { nombre: "Huecos", cambios: { estilo: "huecos" } },
      { nombre: "En una placa", cambios: { estilo: "placa" } },
      { nombre: "Una caja cada una", cambios: { estilo: "sueltas" } },
      { nombre: "Sin nada", cambios: { estilo: "sueltas", fondoOpacidad: 0, grosorBorde: 0, acabado: "liso", bordado: false } },
      { nombre: "Camino", cambios: { estilo: "camino", fondoOpacidad: 0 } },
      { nombre: "La última y cuántas", cambios: { estilo: "contador" } }
    ].map((variante) => ({ ...variante, cambios: { fondoOpacidad: 1, ...variante.cambios } })),
    opciones: [
      ["contenido", "Medallas", [
        columnas(18, true), SEPARACION, ["apagadas", "elegir", { tenue: "Transparentes", gris: "En gris", silueta: "En silueta", ocultas: "Sin enseñar" }],
        ["colorLleno", "color", { nada: true }, es("estilo", "camino")], ["colorVacio", "color", { nada: true }, es("estilo", "camino")]
      ]],
      S_CAJA, S_TEXTURA, ["letra", "Letra", S_LETRA[2], es("estilo", "contador")]
    ]
  },
  lideres: {
    nombre: "Líderes", icono: "corona", grupo: "locke",
    nueva: () => ({ an: 1100, al: 130, columnas: 8, separacion: 8, disposicion: "rejilla", maximo: 8, cuales: "todos", hechos: "aspa", estilo: "rejilla", ...CAJA, ...TEXTO, ...FOTO, ...FICHA, nombre: false, nivel: true, verEtiqueta: false, ...{ colorLleno: "#e8483f", colorVacio: "#3f3836" }, encuadre: "cara", tamano: 22 }),
    variantes: conCajaPuesta([
      { nombre: "Fila con aspas", cambios: { estilo: "rejilla", silueta: "tarjeta", encuadre: "cara", hechos: "aspa", textoEn: "encima", placa: "sombra", nivel: true, nombre: false } },
      { nombre: "Con su nombre", cambios: { estilo: "rejilla", silueta: "tarjeta", encuadre: "entero", hechos: "gris", textoEn: "encima", placa: "banda", nombre: true, nivel: true, nivelEn: "nombre" } },
      { nombre: "Círculos", cambios: { estilo: "rejilla", silueta: "circulo", encuadre: "cara", hechos: "tick", nombre: false, nivel: false } },
      { nombre: "Camino", cambios: { estilo: "linea", silueta: "circulo", encuadre: "cara", hechos: "gris", nombre: false, nivel: false } },
      { nombre: "Asoman", cambios: { estilo: "rejilla", silueta: "tarjeta", encuadre: "asoma", hechos: "tenue", nivel: true, nombre: false, textoEn: "encima", placa: "pildora" } },
      { nombre: "Fichas al lado", ideal: [8, 2.8], cambios: { estilo: "rejilla", silueta: "tarjeta", encuadre: "cara", hechos: "tick", textoEn: "lado", nombre: true, nivel: true, nivelEn: "linea", verEtiqueta: true } }
    ]),
    opciones: [
      ["contenido", "Líderes", [
        ["cuales", "elegir", { todos: "Todos", pendientes: "Los que quedan" }], ["maximo", "deslizador", { min: 1, max: 24 }],
        ["hechos", "elegir", { aspa: "Con un aspa", tick: "Con una marca verde", gris: "En gris", tenue: "Transparentes", nada: "Igual" }, es("cuales", "todos")],
        DISPOSICION, columnas(24), SEPARACION, ["verEtiqueta", "si"]
      ]],
      ["foto", "Imagen", [...CAMPOS_ENCUADRE, ...CAMPOS_PEGATINA]],
      ["ficha", "Nombre y nivel", CAMPOS_FICHA.filter(([prop]) => !["queNombre"].includes(prop))], S_DETRAS, S_CAJA_POKEMON, S_TEXTURA, S_LETRA_POKEMON
    ]
  },
  proximo: {
    nombre: "Próximo combate", icono: "rayo", grupo: "locke",
    nueva: () => ({ an: 420, al: 150, estilo: "tarjeta", titulo: t("Próximo combate"), textoTope: t("Tope"), verTope: true, encaje: 2, zoom: 1, despX: 0, despY: 0, espejo: false, imgTrazo: 0, imgTrazoColor: "#ffffff", encuadre: "entero", ...CAJA, ...TEXTO, colorTitulo: "#ffc94d", tamano: 34 }),
    variantes: [
      { nombre: "Tarjeta", cambios: { estilo: "tarjeta", encuadre: "entero" } },
      { nombre: "Tarjeta de cerca", cambios: { estilo: "tarjeta", encuadre: "cara" } },
      { nombre: "Cartel", cambios: { estilo: "poster", encuadre: "entero" } },
      { nombre: "Cartel de cerca", cambios: { estilo: "poster", encuadre: "cubrir" } },
      { nombre: "Una línea", cambios: { estilo: "linea" } }
    ],
    opciones: [
      ["contenido", "Próximo combate", [["titulo", "texto"], ["colorTitulo", "color", {}, lleva("titulo")], ["verTope", "si"], ["textoTope", "texto", {}, lleva("verTope")]]],
      ["foto", "Imagen", [...CAMPOS_ENCUADRE.filter(([prop]) => prop !== "giroImagen"), ...CAMPOS_PEGATINA]],
      S_CAJA_POKEMON, S_TEXTURA, S_LETRA_POKEMON
    ]
  },
  caidos: {
    nombre: "Caídos", icono: "calavera", grupo: "locke",
    nueva: () => ({ an: 620, al: 110, estilo: "rejilla", maximo: 8, columnas: 8, separacion: 8, disposicion: "rejilla", titulo: "", marca: "", gris: true, vacios: true, ajustes: {}, ...CAJA, ...TEXTO, ...FOTO, ...FICHA, nivel: false, nombre: false, colorTitulo: "#ffc94d", tamano: 18 }),
    variantes: conCajaPuesta([
      { nombre: "Rejilla", cambios: { estilo: "rejilla", silueta: "tarjeta", encuadre: "cubrir", marca: "", nombre: false, gris: true } },
      { nombre: "Cementerio", cambios: { estilo: "rejilla", silueta: "lapida", encuadre: "entero", marca: "rip", nombre: true, textoEn: "encima", placa: "", gris: true } },
      { nombre: "Tachados", cambios: { estilo: "rejilla", silueta: "tarjeta", encuadre: "cubrir", marca: "aspa", nombre: false, gris: true } },
      { nombre: "Con su mote", cambios: { estilo: "rejilla", silueta: "tarjeta", encuadre: "cubrir", marca: "", nombre: true, textoEn: "encima", placa: "banda", gris: true } },
      { nombre: "Círculos", cambios: { estilo: "rejilla", silueta: "circulo", encuadre: "cubrir", marca: "", nombre: false, gris: true } },
      { nombre: "Lista", cambios: { estilo: "lista", silueta: "tarjeta" } },
      { nombre: "Cuántos van", cambios: { estilo: "contador", silueta: "tarjeta" } }
    ]),
    opciones: [
      ["contenido", "Caídos", [
        ["maximo", "deslizador", { min: 1, max: 30 }, noEs("estilo", "contador")], [...DISPOSICION, es("estilo", "", "rejilla")], [...columnas(30), es("estilo", "", "rejilla")], [...SEPARACION, es("estilo", "", "rejilla")],
        ["gris", "si"], ["marca", "elegir", { "": "Ninguna", aspa: "Aspa", cruz: "Cruz", rip: "R.I.P." }, es("estilo", "", "rejilla")], ["vacios", "si", {}, es("estilo", "", "rejilla")],
        ["titulo", "texto"], ["colorTitulo", "color"]
      ]],
      S_FOTO, S_FICHA, S_DETRAS, S_CAJA_POKEMON, S_TEXTURA, S_LETRA_POKEMON
    ]
  },
  dato: {
    nombre: "Dato del locke", icono: "estadisticas", grupo: "locke",
    // (los de antes, sin estilo, son «texto»: antes + valor + después)
    nueva: () => ({ an: 220, al: 110, campo: "medallas", estilo: "ficha", titulo: tituloDeCampo("medallas"), antes: "", despues: "", icono: "", ...CAJA, ...TEXTO, colorTitulo: "#ffc94d", tamano: 50 }),
    variantes: [
      { nombre: "Ficha", cambios: { estilo: "ficha" } },
      { nombre: "Etiqueta", cambios: { estilo: "etiqueta" } },
      { nombre: "Con icono", cambios: { estilo: "icono" } },
      { nombre: "Insignia", cambios: { estilo: "insignia" } },
      { nombre: "Solo el texto", cambios: { estilo: "texto", fondoOpacidad: 0 } },
      { nombre: "Texto en su caja", cambios: { estilo: "texto" } }
    ].map((variante) => ({ ...variante, cambios: { fondoOpacidad: 1, ...variante.cambios } })),
    opciones: [
      ["contenido", "Dato", [
        ["campo", "elegir", CAMPOS_DE_DATO],
        ["titulo", "texto", {}, es("estilo", "ficha", "etiqueta", "insignia")], ["colorTitulo", "color", { nada: true }, es("estilo", "ficha", "etiqueta", "insignia", "icono")],
        ["icono", "icono", { "": "El suyo", ...ICONOS }, es("estilo", "icono")],
        ["antes", "texto", {}, es("estilo", "", "texto")], ["despues", "texto", {}, es("estilo", "", "texto")], [...ALINEAR, {}, es("estilo", "", "texto", "icono")]
      ]],
      S_CAJA, S_TEXTURA, S_LETRA
    ]
  },
  jugadores: {
    nombre: "Marcador del locke", icono: "trofeo", grupo: "locke",
    nueva: () => ({ an: 440, al: 150, estilo: "filas", columnas: 0, separacion: 8, verVidas: true, verVictorias: true, verMuertos: false, ...VIDAS, ...CAJA, ...TEXTO, colorTitulo: "#ffc94d", tamano: 28 }),
    variantes: [
      { nombre: "Filas", cambios: { estilo: "filas" } },
      { nombre: "Tarjetas", cambios: { estilo: "tarjetas" } },
      { nombre: "Cara a cara", cambios: { estilo: "versus" } }
    ],
    opciones: [
      ["contenido", "Marcador", [["verVidas", "si"], ["verVictorias", "si"], ["verMuertos", "si"], ["colorLleno", "color", {}, lleva("verVidas")], [...columnas(8, true), es("estilo", "tarjetas")], [...SEPARACION, noEs("estilo", "versus")]]],
      S_CAJA, S_TEXTURA, S_LETRA
    ]
  },

  // No se ve hasta que pasa algo (./avisos.js); al editar, con uno de muestra
  aviso: {
    nombre: "Avisos animados", icono: "campana", grupo: "locke",
    nueva: () => ({
      an: 620, al: 180, avisaMuerte: true, textoMuerte: t("Ha caído"), avisaMedalla: true, textoMedalla: t("¡Medalla nueva!"), animacion: "salto", segundos: 6, verFoto: true, gris: true,
      imagen: "arte", imgTrazo: 0, imgTrazoColor: "#ffffff", ...CAJA, ...TEXTO, colorTitulo: "#ffc94d", tamano: 58
    }),
    variantes: [
      { nombre: "Cartel", cambios: { fondoOpacidad: 1, silueta: "tarjeta", verFoto: true, imgTrazo: 0 } },
      { nombre: "Píldora", cambios: { fondoOpacidad: 1, silueta: "pildora", verFoto: true, imgTrazo: 0 } },
      { nombre: "Suelto", cambios: { fondoOpacidad: 0, grosorBorde: 0, acabado: "liso", bordado: false, verFoto: true, imgTrazo: 6 } },
      { nombre: "Cinta", cambios: { fondoOpacidad: 1, silueta: "cinta", verFoto: false, imgTrazo: 0 } }
    ],
    opciones: [
      ["contenido", "Avisos animados", [
        ["probar", "probar"],
        ["avisaMuerte", "si"], ["textoMuerte", "texto", {}, (capa) => capa.avisaMuerte !== false],
        ["avisaMedalla", "si"], ["textoMedalla", "texto", {}, (capa) => capa.avisaMedalla !== false],
        ["animacion", "elegir", ANIMACIONES], ["segundos", "deslizador", { min: 2, max: 20, defecto: 6 }], ["colorTitulo", "color"]
      ]],
      ["foto", "Imagen", [["verFoto", "si"], [...IMAGEN_POKEMON, lleva("verFoto")], ["gris", "si", {}, lleva("verFoto")], ["imgTrazo", "deslizador", { min: 0, max: 20, defecto: 0 }, lleva("verFoto")], ["imgTrazoColor", "color", {}, (capa) => capa.verFoto && capa.imgTrazo]]],
      S_CAJA, S_TEXTURA, S_LETRA
    ]
  },

  // ---------- Huecos ----------
  pantalla: {
    nombre: "Pantalla del juego", icono: "consola", grupo: "hueco",
    nueva: () => ({ an: 960, al: 640, ...MARCO }),
    opciones: [S_MARCO, S_TEXTURA, S_ADORNO]
  },
  camara: {
    nombre: "Cámara", icono: "camara", grupo: "hueco",
    nueva: () => ({ an: 480, al: 270, ...MARCO }),
    opciones: [S_MARCO, S_TEXTURA, S_ADORNO]
  },

  // ---------- Dibujo ----------
  texto: {
    nombre: "Texto", icono: "texto", grupo: "dibujo",
    nueva: () => ({ an: 520, al: 100, texto: t("Mi texto"), curva: 0, interlineado: 100, direccion: "", parrafo: false, ...SIN_CAJA, ...TEXTO, tamano: 64 }),
    variantes: [
      { nombre: "Suelto", cambios: { fondoOpacidad: 0, relieve: 0, contorno2: "", grosorContorno2: 0, curva: 0 } },
      { nombre: "Con canto", cambios: { fondoOpacidad: 0, relieve: 8, relieveColor: "#1c1816", contorno2: "", curva: 0 } },
      { nombre: "Doble contorno", cambios: { fondoOpacidad: 0, contorno2: "#ffffff", grosorContorno2: 6, relieve: 0, curva: 0 } },
      { nombre: "En arco", cambios: { fondoOpacidad: 0, curva: 35, relieve: 0 } },
      { nombre: "Letrero", cambios: { fondoOpacidad: 1, silueta: "tarjeta", curva: 0, relieve: 0 } },
      { nombre: "Cinta", cambios: { fondoOpacidad: 1, silueta: "cinta", curva: 0, relieve: 0 } },
      { nombre: "Bocadillo", cambios: { fondoOpacidad: 1, silueta: "bocadillo", curva: 0, relieve: 0 } }
    ],
    opciones: [
      ["contenido", "Texto", [["texto", "area", { datos: true }], ALINEAR, ["parrafo", "si"], ["direccion", "elegir", { "": "Normal", vertical: "Una letra debajo de otra" }],
        ["curva", "deslizador", { min: -100, max: 100, defecto: 0 }], ["interlineado", "deslizador", { min: 60, max: 220, unidad: "%", defecto: 100 }]]],
      [...S_LETRA_SUELTA, noTieneTipos], ["letra", "Letra", conSusTipos(S_LETRA_SUELTA[2]), (capa) => !noTieneTipos(capa)], S_CAJA, S_TEXTURA
    ]
  },
  forma: {
    nombre: "overlay|Forma", icono: "formas", grupo: "dibujo",
    nueva: () => ({ an: 420, al: 260, ...CAJA, adorno: "", adornoColor: "", adornoColor2: "", adornoTamano: 1 }),
    opciones: [S_CAJA, S_TEXTURA, S_ADORNO]
  },
  imagen: {
    nombre: "Imagen", icono: "imagen", grupo: "dibujo",
    nueva: () => ({ an: 400, al: 300, src: "", ajuste: "contener", recorteAuto: false, pixel: false, ...FOTO, ...SIN_CAJA, silueta: "tarjeta", radio: 0 }),
    opciones: [
      ["contenido", "Imagen", [
        ["src", "archivo", { biblioteca: true }], ["ajuste", "elegir", { contener: "Entera", cubrir: "Llena la caja", cara: "De cerca", asoma: "Asoma por arriba", estirar: "Estirar" }],
        ["recorteAuto", "si"], ...CAMPOS_ENCUADRE.slice(1), ["pixel", "si"], ...CAMPOS_PEGATINA
      ]],
      S_CAJA, S_TEXTURA
    ]
  },
  // Un dibujito suelto: siempre igual o encendido desde tantas vidas, medallas... Sale al separar (un corazón de
  // «Vidas», la corona del marcador)
  icono: {
    nombre: "Icono", icono: "corazon", grupo: "dibujo", alSeparar: true,
    nueva: () => ({ an: 64, al: 64, ...VIDAS, cuenta: "", desde: 1, contorno: "", grosorContorno: 0 }),
    opciones: [["contenido", "Icono", [
      ["icono", "icono", ICONOS], ["cuenta", "elegir", { "": "overlay|Siempre", vidas: "Con las vidas", medallas: "Con las medallas", victorias: "Con las victorias", muertos: "Con los caídos" }],
      ["desde", "deslizador", { min: 1, max: 30 }, lleva("cuenta")], ["colorLleno", "color", { nada: true }], ["colorVacio", "color", { vacio: "No se ven", nada: true }, lleva("cuenta")],
      ["contorno", "color", { vacio: "Ninguno" }], ["grosorContorno", "deslizador", { min: 0, max: 20, paso: 0.5 }, lleva("contorno")]
    ]]]
  },
  dibujo: {
    nombre: "Dibujo a mano", icono: "lapiz", grupo: "dibujo", soloPincel: true,
    nueva: () => ({ an: 400, al: 300, trazos: [] }),
    opciones: []
  },
  // La imagen entera, de punta a punta (va la primera: debajo de todo)
  fondo: {
    nombre: "Fondo", icono: "cuadricula", grupo: "dibujo",
    nueva: () => ({ an: 1920, al: 1080, ...CAJA, silueta: "tarjeta", radio: 0, fondo: "#2f2a28" }),
    opciones: [["caja", "Fondo", camposCaja(RELLENOS, false)], S_TEXTURA]
  }
};

// ---------- De una sola pieza (un Pokémon de un equipo, un líder...: ver ./piezas.js) ----------
//
// Las mismas opciones que para todas, menos cómo se reparten, y menos el encuadre, que se hace a mano y ya va
// con cada una
const NO_DE_PIEZA = new Set(["zoom", "despX", "despY", "giroImagen", "espejo"]);
export const seccionesDePieza = (tipo) => TIPOS[tipo].opciones
  .filter(([id]) => id !== "contenido")
  .map(([id, titulo, campos, cuando]) => [id, titulo, campos.filter(([prop]) => !NO_DE_PIEZA.has(prop)), cuando]);

export function opcionesDePieza(tipo) {
  const props = new Set(["efectos"]);
  for (const [, , campos] of [...seccionesDePieza(tipo), S_EFECTOS, S_AJUSTES]) {
    for (const [prop, clase, opciones] of campos) for (const una of clase === "botones" ? Object.keys(opciones) : [prop]) props.add(una);
  }
  return props;
}

// ---------- De un cacho, o de una sola pieza ya separada (./operaciones.js, separar) ----------
//
// Las opciones de su tipo que le tocan a ese cacho
const DE_TROZO = { caja: ["caja", "textura"], borde: ["caja", "textura"], relleno: ["caja", "textura"], imagen: ["foto"], placa: ["detras"], nivel: ["detras", "letra"] };
const CONTENIDO_DE_TROZO = { imagen: ["gris"], marca: ["marca", "hechos"], barra: ["colorLleno", "colorVacio", "maximo"], ultima: ["apagadas"] };
const DE_REPARTO = new Set(["disposicion", "columnas", "separacion", "maximo", "cuales", "titulo", "colorTitulo"]);
const COLORES_DE_LINEA = ["contenido", "overlay|Línea", [["colorLleno", "color", { nada: true }], ["colorVacio", "color", { nada: true }]]];

export function seccionesDeCapa(capa) {
  const { opciones } = TIPOS[capa.tipo];
  if (capa.solo === -1) return [COLORES_DE_LINEA];
  const quedan = (filtro) => opciones.map(([id, titulo, campos, cuando]) => [id, titulo, campos.filter(([prop]) => filtro(id, prop)), cuando]).filter(([, , campos]) => campos.length);
  if (capa.trozo && capa.tipo !== "forma") {
    const suyos = new Set(["posicion", ...(CONTENIDO_DE_TROZO[capa.trozo] || []), ...(capa.tipo === "dato" ? ["colorTitulo"] : [])]);
    return quedan((id, prop) => (id === "contenido" ? suyos.has(prop) : (DE_TROZO[capa.trozo] || []).includes(id) && prop !== "encuadrar"));
  }
  return capa.solo >= 0 ? quedan((id, prop) => id !== "contenido" || !DE_REPARTO.has(prop)) : opciones;
}

// Las propiedades que usa un tipo: al pasar algo de uno a otro, solo se lleva esas
export function propsDeTipo(tipo) {
  const props = new Set([...Object.keys(TIPOS[tipo].nueva()), "tema", "sinTema", "tamanoTema"]);
  for (const [, , campos] of TIPOS[tipo].opciones) for (const [prop, clase, opciones] of campos) for (const una of clase === "botones" ? Object.keys(opciones) : [prop]) props.add(una);
  return props;
}

// Los nombres de cada opción (para el panel)
export const NOMBRES_OPCION = () => ({
  imagen: t("Dibujo"), columnas: t("Columnas"), separacion: t("Separación"), disposicion: t("Colocación"), nombre: t("Nombre"), queNombre: t("Qué nombre"),
  nivel: t("Nivel"), nivelEn: t("Dónde el nivel"), tipos: t("Tipos"), tiposEn: t("Cómo los tipos"), textoEn: t("Dónde el texto"), placa: t("Estilo"), placaColor: t("Color de detrás"), placaSombra: t("Color"), placaFuerza: t("Fuerza"), placaAlto: t("Altura"), placaOpacidad: t("Opacidad"),
  vacios: t("Huecos vacíos"), posicion: t("Posición"), maximo: t("Cuántos"), gris: t("En gris"), marca: t("Marca"), apagadas: t("Las que faltan"),
  campo: t("Dato"), antes: t("Texto antes"), despues: t("Texto después"), titulo: t("Título"), colorTitulo: t("Color del título"), icono: t("Icono"),
  colorLleno: t("Color"), colorVacio: t("Color de las que faltan"), cuales: t("Cuáles"), hechos: t("Los vencidos"), verEtiqueta: t("Qué es cada uno"),
  verTope: t("Tope de nivel"), textoTope: t("Texto del tope"), alinear: t("Alinear"), verVidas: t("Vidas"), verVictorias: t("Victorias"), verMuertos: t("Caídos"),
  texto: t("Texto"), parrafo: t("Partir en líneas"), direccion: t("Dirección"), curva: t("Arco"), interlineado: t("Entre líneas"), espaciado: t("Entre letras"),
  src: t("Imagen"), ajuste: t("Encuadre"), recorteAuto: t("Recortar lo transparente"), pixel: t("Pixel art"),
  encuadre: t("Encuadre"), encuadrar: t("A mano"), enCaja: t("Solo dentro de su caja"), zoom: t("Zoom"), despX: t("Izquierda y derecha"), despY: t("Arriba y abajo"), giroImagen: t("Girar la imagen"), espejo: t("Mirar al otro lado"),
  imgTrazo: t("Contorno de pegatina"), imgTrazoColor: t("Color de la pegatina"), imgSombra: t("Sombra de la imagen"),
  avisaMuerte: t("Al caer un Pokémon"), textoMuerte: t("Qué dice"), avisaMedalla: t("Al ganar una medalla"), textoMedalla: t("Qué dice"), animacion: t("Cómo entra"), segundos: t("Segundos"),
  verFoto: t("Con imagen"), probar: t("Verlo en marcha"),
  cuenta: t("Se enciende"), desde: t("A partir de"), aireIconos: t("Entre uno y otro"), numeroY: t("Altura"), numeroEscala: t("Tamaño"), numeroColor: t("Color"),
  fuente: t("Letra"), fuentePropia: t("Tu letra"), tamano: t("Tamaño"), color: t("Color"), color2: t("Segundo color"), estiloLetra: t("Estilo"),
  contorno: t("Contorno"), grosorContorno: t("Grosor del contorno"), contorno2: t("Contorno de fuera"), grosorContorno2: t("Grosor del de fuera"),
  relieve: t("Canto"), relieveColor: t("Color del canto"), letraTipo: t("Color de la letra"), contornoTipo: t("Contorno de su tipo"), acabadoLetra: t("Acabado"),
  silueta: t("overlay|Forma"), radio: t("Esquinas"), relleno: t("Relleno"), fondo: t("Color"), fondo2: t("Segundo color"), angulo: t("Ángulo"), fondoOpacidad: t("Opacidad"),
  fondoSrc: t("Imagen"), fondoZoom: t("Zoom"), fondoX: t("Izquierda y derecha"), fondoY: t("Arriba y abajo"),
  acabado: t("Acabado"), borde: t("Color del borde"), grosorBorde: t("Grosor del borde"),
  textura: t("Textura"), texturaColor: t("Color"), texturaOpacidad: t("Opacidad"), texturaEscala: t("Tamaño"),
  grosor: t("Grosor del marco"), colorMarco: t("Color del marco"), adorno: t("Adorno"), adornoColor: t("Color"), adornoColor2: t("Segundo color"), adornoTamano: t("Tamaño"),
  efSombra: t("Sombra"), efSombraColor: t("Color"), efSombraOpacidad: t("Opacidad"), efSombraDistancia: t("Distancia"), efSombraDifusion: t("Difuminado"), efSombraAngulo: t("Ángulo"),
  efTrazo: t("Contorno"), efTrazoColor: t("Color"), efTrazoGrosor: t("Grosor"),
  efLuz: t("Resplandor"), efLuzColor: t("Color"), efLuzTamano: t("Tamaño"), efLuzFuerza: t("Fuerza"),
  efTinte: t("Tinte"), efTinteColor: t("Color"), efTinteColor2: t("Segundo color"), efTinteAngulo: t("Ángulo"), efTinteOpacidad: t("Opacidad"),
  fBrillo: t("Brillo"), fContraste: t("Contraste"), fSaturacion: t("Saturación"), fTono: t("Tono"), fSepia: t("Sepia"), fInvertir: t("Invertir"), fDesenfoque: t("Desenfoque")
});

export function capaNueva(tipo, x, y, cambios = {}) {
  const capa = { id: idNuevo(), tipo, x: 0, y: 0, opacidad: 1, oculta: false, ...TIPOS[tipo].nueva(), ...cambios };
  capa.x = Math.round(x - capa.an / 2);
  capa.y = Math.round(y - capa.al / 2);
  return capa;
}

// ---------- Para los diseños de ./disenos.js ----------

export function con(tipo, cambios) {
  return { id: idNuevo(), tipo, opacidad: 1, oculta: false, ...TIPOS[tipo].nueva(), ...cambios };
}

// ---------- Datos de ejemplo (sin partida vinculada todavía) ----------

const URL_MEDALLAS = "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/badges/";

let ejemplo = null;
export function datosDeEjemplo() {
  if (ejemplo) return ejemplo;
  const p = (id, especie, mote, nivel, tipos) => ({ id, especie, mote, nivel, tipos });
  const lider = (nombre, archivo, nivel, tipo, i) => ({ nombre, imagen: `img/entrenadores/${archivo}.png`, nivel, tipo, etiqueta: t("Líder {n}", { n: i + 1 }), hecho: i < 5 });
  const lideres = [
    ["Brock", "brock", 14, "rock"], ["Misty", "misty", 21, "water"], ["Lt. Surge", "ltsurge", 24, "electric"], ["Erika", "erika", 29, "grass"],
    ["Koga", "koga", 43, "poison"], ["Sabrina", "sabrina", 43, "psychic"], ["Blaine", "blaine", 47, "fire"], ["Giovanni", "giovanni", 50, "ground"]
  ].map((datos, i) => lider(...datos, i));
  ejemplo = {
    ejemplo: true,
    entrenador: "Rojo",
    juego: t("Pokémon Rojo Fuego"),
    locke: t("Mi locke"),
    equipo: [
      p(6, "Charizard", "Chispas", 42, ["fire", "flying"]),
      p(94, "Gengar", "Sombra", 41, ["ghost", "poison"]),
      p(131, "Lapras", "Nessie", 42, ["water", "ice"]),
      p(65, "Alakazam", "Merlín", 40, ["psychic"]),
      p(112, "Rhydon", "Roca", 42, ["ground", "rock"]),
      p(143, "Snorlax", "Siesta", 41, ["normal"])
    ],
    caja: 14,
    caidos: [p(16, "Pidgey", "Pío", 12, ["normal", "flying"]), p(19, "Rattata", "Colmillo", 9, ["normal"]), p(25, "Pikachu", "Chispa", 22, ["electric"]), p(41, "Zubat", "Vlad", 18, ["poison", "flying"]), p(74, "Geodude", "Canto", 20, ["rock", "ground"])],
    caidosTotal: 5,
    medallas: [1, 2, 3, 4, 5, 6, 7, 8].map((n, i) => ({ imagen: `${URL_MEDALLAS}${n}.png`, tiene: i < 5 })),
    lideres,
    proximoLider: lideres[5],
    tope: 43,
    vidas: 7,
    vidasMax: 10,
    victorias: 4,
    puesto: 1,
    proximo: "Sabrina",
    jugadores: [
      { nombre: "Rojo", vidas: 7, victorias: 4, muertos: 5, yo: true },
      { nombre: "Azul", vidas: 5, victorias: 3, muertos: 7 }
    ]
  };
  return ejemplo;
}
