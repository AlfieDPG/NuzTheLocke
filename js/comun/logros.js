// ---------- Logros ----------
//
// Cada logro se consigue solo, al hacer algo en la web: ganar lockes, perder Pokémon,
// guardar equipos, marcar rutas, crear normas... No hay que avisar desde cada sitio: se mira
// lo que ya hay guardado (equipos, lockes, cementerio, rutas, perfil...) cada vez que algo
// cambia, y los que se cumplen se apuntan. Así cuentan también las cosas hechas antes de que
// hubiera logros.
//
// Los conseguidos van en tu perfil (perfiles/{uid}.logros: { idLogro: fecha }), que es lo que
// pueden leer tus amigos en tu ficha. Por eso hace falta sesión para conseguirlos. Una vez
// conseguido no se pierde, aunque luego borres lo que lo dio.
//
// Lo que no deja rastro en ningún sitio (tirar de la ruleta, exportar un equipo...) se cuenta
// en js/comun/contadores.js.
//
// Para añadir uno: una entrada más en LOGROS. «valor» recibe el contexto (ver contexto()) y
// devuelve un número; se consigue al llegar a «meta» (1 si no se dice). NO cambiar los id: son
// los que están guardados en los perfiles.

import { leer, escribir, alCambiar } from "./almacen.js";
import { usuarioActual, alCambiarSesion, cuandoEsteSincronizado } from "./nube.js";
import {
  miPerfil, alCambiarMiPerfil, guardarMiPerfil, amigosAceptados, alCambiarAmistades, perfilesDeAmigos, alCambiarPerfilesAmigos
} from "./perfiles.js";
import { misLockes, estadoDe, alCambiarLockes, victoriasDe, combatesDe, estaEliminado } from "./lockes.js";
import { conjuntos } from "./normas.js";
import { REGIONES as REGIONES_DE_JUEGOS, regionDe } from "./juegos.js";
import { contadores, contarUnaVez, apuntarHecho } from "./contadores.js";
import { CLAVE_AJUSTES } from "./claves-ajustes.js";
import { icono } from "./iconos.js";
import { escaparHTML } from "./utilidades.js";
import { tiposEs, urlIconoTipo } from "./tipos.js";
import { generoDe } from "./pokemon.js";
import { registrados, TOTAL_ESPECIES } from "./registro.js";
import { t } from "./idioma.js";

export const NIVELES = {
  bronce: t("Bronce"),
  plata: t("Plata"),
  oro: t("Oro"),
  platino: t("Platino")
};

export const CATEGORIAS = [
  { id: "versus", nombre: "Lockes" },
  { id: "lucha", nombre: "Combates" },
  { id: "cementerio", nombre: "Cementerio" },
  { id: "equipos", nombre: "Equipos" },
  { id: "rutas", nombre: "Rutas y level caps" },
  { id: "personalizados", nombre: "A tu manera" },
  { id: "partida", nombre: "Partida y randomizer" },
  { id: "social", nombre: "Amigos y perfil" },
  { id: "comunidad", nombre: "Comunidad" },
  { id: "otros", nombre: "Otros" },
  { id: "pokedex", nombre: "Pokédex" },
  { id: "tipos", nombre: "Tipos" },
  { id: "retos", nombre: "Retos del día" },
  { id: "tienda", nombre: "Tienda" },
  { id: "coleccion", nombre: "Colección" },
  { id: "logros", nombre: "Logros" }
].map((categoria) => ({ ...categoria, nombre: t(categoria.nombre) }));

// ---------- Logros de tipo ----------
//
// Uno por tipo: 15 Pokémon distintos de ese tipo registrados (registro.js: en tus equipos, en las
// partidas vinculadas a tus lockes —equipo y cajas—, en «Rutas» o en tu cementerio). Cuenta la
// especie: una Mega no suma otra vez. Cada uno desbloquea el fondo de ese tipo para tu tarjeta de
// «Amigos» (ver fondos.js).

export const POKEMON_POR_TIPO = 15;

const NOMBRES_DE_TIPO = {
  normal: "Campista", fire: "Comefuego", water: "Maestro pescador", grass: "Jardinero",
  electric: "Guitarrista", ice: "Esquiador", fighting: "Maestro karateka", poison: "Motorista",
  ground: "Ruinamaníaco", flying: "Ornitólogo", psychic: "Mentalista",
  bug: "Cazabichos", rock: "Montañero", ghost: "Médium de Pueblo Lavanda", dragon: "Domadragón",
  dark: "Ladrón", steel: "Obrero", fairy: "Polvo de hadas"
};

// Los de logros que dan los fondos de bronce, plata y oro (el de platino, todos).
// (2026-12-17: antes, plata 25 y oro 50, sin bronce)
export const LOGROS_PARA_BRONCE = 25;
export const LOGROS_PARA_PLATA = 75;
export const LOGROS_PARA_ORO = 150;

// Los juegos con amigos (js/comun/juntos.js, que aquí no se puede importar: él importa fichas.js)
const JUEGOS_JUNTOS = ["quien", "cromos", "siluetas", "dibujo", "eficaz", "grito"];

const LOGROS_DE_TIPO = Object.keys(tiposEs).map((tipo) => ({
  id: `t-${tipo}`, categoria: "tipos", nivel: "plata", icono: "pokeball", tipo, fondo: `tipo-${tipo}`,
  nombre: NOMBRES_DE_TIPO[tipo],
  descripcion: t("Registra {n} Pokémon distintos de tipo {tipo}, en tus equipos o en tus partidas.", { n: POKEMON_POR_TIPO, tipo: tiposEs[tipo] }), traducido: true,
  valor: (c) => (c.especiesPorTipo.get(tipo) || new Set()).size, meta: POKEMON_POR_TIPO
}));

// ---------- Logros de la Pokédex ----------
//
// Registrar es haber tenido ese Pokémon alguna vez (registro.js): en tus equipos, en la
// partida de un locke, en una captura de «Rutas» o en tu cementerio. Cada Eeveelution
// registrada desbloquea su fondo para la tarjeta (fondos.js); las ocho, el de Eevee.

export const EEVEELUTIONS = [
  { especie: "vaporeon", numero: 134, nombre: "Vaporeon", logro: "Canto de sirena" },
  { especie: "jolteon", numero: 135, nombre: "Jolteon", logro: "Pelos de punta" },
  { especie: "flareon", numero: 136, nombre: "Flareon", logro: "Bola de fuego" },
  { especie: "espeon", numero: 196, nombre: "Espeon", logro: "Luz del alba" },
  { especie: "umbreon", numero: 197, nombre: "Umbreon", logro: "Luz de luna" },
  { especie: "leafeon", numero: 470, nombre: "Leafeon", logro: "Hoja nueva" },
  { especie: "glaceon", numero: 471, nombre: "Glaceon", logro: "Polvo de diamante" },
  { especie: "sylveon", numero: 700, nombre: "Sylveon", logro: "Lazo eterno" }
];

const LOGROS_DE_EEVEE = EEVEELUTIONS.map((eevee) => ({
  id: `x-${eevee.especie}`, categoria: "pokedex", nivel: "plata", icono: "pokedex", fondo: `eevee-${eevee.especie}`,
  nombre: eevee.logro, descripcion: t("Registra a {nombre}.", { nombre: eevee.nombre }), traducido: true,
  valor: (c) => c.registrados.has(eevee.numero)
}));

const cuantos = (lista, condicion) => lista.filter(condicion).length;

// Los combates ganados de un locke cuyo marcador es uno de esos («2-0», «3-0»...)
const combatesGanadosCon = (c, marcadores) =>
  c.lockes.reduce((suma, locke) => {
    const resultados = locke.resultados || {};
    return suma + cuantos(combatesDe(locke), (combate) => {
      const resultado = resultados[combate.id] || {};
      return resultado.ganador === c.yo && marcadores.includes(resultado.marcador);
    });
  }, 0);

// La racha más larga de lockes de Versus ganados seguidos (por la fecha en que se cerraron)
function mejorRacha(c) {
  const ordenados = [...c.terminados].sort((uno, otro) =>
    String(uno.fechaFin || "").localeCompare(String(otro.fechaFin || "")) || (uno.creado || 0) - (otro.creado || 0));
  let racha = 0;
  let mejor = 0;
  for (const locke of ordenados) {
    racha = locke.ganador === c.yo ? racha + 1 : 0;
    mejor = Math.max(mejor, racha);
  }
  return mejor;
}

// Las opciones de la ruleta de ejemplo (las de ahora y las de antes): una ruleta con solo esas
// no es «tuya»
const OPCIONES_DE_EJEMPLO = new Set([
  "Caramelo raro", "Objeto a elegir", "Revivir a un Pokémon", "Una vida extra",
  "Captura extra", "MT a elegir", "Cambiar de inicial", "Nada"
]);

const textoOpcion = (opcion) => String(typeof opcion === "string" ? opcion : (opcion && opcion.texto) || "").trim();

// Un participante de un locke apuntado en un palmarés: ¿eres tú? Por tu uid (los que se
// eligen de tus amigos lo llevan) o, en los de antes, por tu nombre
export function soyYo(participante, yo, perfil) {
  if (participante.uid) return participante.uid === yo;
  const nombre = String(participante.nombre || "").trim().toLowerCase();
  return Boolean(nombre) && [perfil.nombre, perfil.mote].some((mio) => String(mio || "").trim().toLowerCase() === nombre);
}

const evsDe = (poke) => ((poke.entreno && poke.entreno.evs) || []).reduce((suma, v) => suma + (Number(v) || 0), 0);

// Un locke apuntado a mano en tu palmarés: ¿era de vidas ilimitadas? Los de antes no lo
// llevan apuntado y se deduce de las vidas de los participantes (igual que en «Amigos»)
function apuntadoIlimitado(ganado) {
  if (typeof ganado.vidasIlimitadas === "boolean") return ganado.vidasIlimitadas;
  const participantes = ganado.participantes || [];
  return participantes.length > 0 && participantes.every((p) => p.vidas === null);
}

// Uno por región: pasarse un locke en ella (contexto: regiones, por el juego del locke). Cada uno da el título de su
// región (fichas.js). Cuentan también los de antes y los apuntados a mano
const NOMBRES_DE_REGION = {
  kanto: "OG de Kanto", johto: "Campanero de Johto", hoenn: "Náufrago de Hoenn", sinnoh: "Minero de Sinnoh",
  teselia: "Urbanita de Teselia", kalos: "Fashionista de Kalos", alola: "Baddie de Alola", galar: "Chef de curri de Galar",
  paldea: "Teracristal de Paldea"
};
const LOGROS_DE_REGION = REGIONES_DE_JUEGOS.filter((region) => region.id !== "fangames").map((region) => ({
  id: `v-region-${region.id}`, categoria: "versus", nivel: "plata", icono: "mapa", traducido: true,
  nombre: t(NOMBRES_DE_REGION[region.id]), descripcion: t("Pásate un locke en {region}.", { region: region.nombre }),
  valor: (c) => c.regiones.has(region.id)
}));

// ---------- Logros de «Juegos»: retos, Tienda y colección ----------
//
// Los retos se cuentan al terminar cada uno (contadores «retos», «acierto-<juego>»,
// «perfecto-<juego>» y «dias-completos»: js/juegos/comun.js); la racha y los Pokédólares de
// retos, del perfil; la Tienda, de perfil.compras; la colección, de colecciones/{uid} (ver
// contextoJuegos, más abajo).

const REGIONES = ["Kanto", "Johto", "Hoenn", "Sinnoh", "Teselia", "Kalos", "Alola", "Galar", "Paldea"];

// La colección entera de cada generación: de platino, con el fondo de los legendarios de esa región (fondos.js) y un
// título suyo (fichas.js). El logro se llama como su título
const NOMBRES_DE_COLECCION = [
  "Fuego, hielo y rayo", "Alas de oro y plata", "Duelo primigenio", "Amo del espacio-tiempo", "Verdad e ideales",
  "Vida y destrucción", "Eclipse total", "La espada y el escudo", "Paradoja viviente"
];

const LOGROS_DE_COLECCION_POR_GEN = REGIONES.map((region, i) => ({
  id: `c-gen-${i + 1}`, categoria: "coleccion", nivel: "platino", icono: "corona", fondo: `region-${region.toLowerCase()}`,
  nombre: NOMBRES_DE_COLECCION[i], traducido: true,
  descripcion: t("Ten en tu colección todos los Pokémon de la generación {n}.", { n: i + 1 }),
  valor: (c) => c.coleccion.genesCompletas.includes(i + 1)
}));

const LOGROS_DE_JUEGOS = [
  // ---------- Retos ----------
  { id: "j-primer-reto", categoria: "retos", nivel: "bronce", icono: "mando",
    nombre: "Calentando motores", descripcion: "Termina tu primer reto del día.",
    valor: (c) => c.contadores.retos || 0 },
  { id: "j-retos-25", categoria: "retos", nivel: "plata", icono: "mando",
    nombre: "Habitual", descripcion: "Termina 25 retos del día.",
    valor: (c) => c.contadores.retos || 0, meta: 25 },
  { id: "j-retos-100", categoria: "retos", nivel: "oro", icono: "mando",
    nombre: "Sin faltar a la cita", descripcion: "Termina 100 retos del día.",
    valor: (c) => c.contadores.retos || 0, meta: 100 },
  { id: "j-retos-500", categoria: "retos", nivel: "platino", icono: "mando",
    nombre: "Leyenda de los retos", descripcion: "Termina 500 retos del día.",
    valor: (c) => c.contadores.retos || 0, meta: 500 },
  { id: "j-pleno", categoria: "retos", nivel: "plata", icono: "calendario",
    nombre: "Pleno", descripcion: "Termina todos los retos de un mismo día.",
    valor: (c) => c.contadores["dias-completos"] || 0 },
  { id: "j-plenos-10", categoria: "retos", nivel: "oro", icono: "calendario",
    nombre: "Pleno de plenos", descripcion: "Termina todos los retos del día en 10 días distintos.",
    valor: (c) => c.contadores["dias-completos"] || 0, meta: 10 },
  { id: "j-racha-3", categoria: "retos", nivel: "bronce", icono: "rayo",
    nombre: "Constante", descripcion: "Juega los retos 3 días seguidos.",
    valor: (c) => c.juegos.racha, meta: 3 },
  { id: "j-racha-7", categoria: "retos", nivel: "plata", icono: "rayo",
    nombre: "Semana perfecta", descripcion: "Juega los retos 7 días seguidos.",
    valor: (c) => c.juegos.racha, meta: 7 },
  { id: "j-racha-30", categoria: "retos", nivel: "oro", icono: "rayo",
    nombre: "Racha imparable", descripcion: "Juega los retos 30 días seguidos.",
    valor: (c) => c.juegos.racha, meta: 30 },
  { id: "j-racha-100", categoria: "retos", nivel: "oro", icono: "rayo",
    nombre: "Cien días seguidos", descripcion: "Juega los retos 100 días seguidos.",
    valor: (c) => c.juegos.racha, meta: 100 },
  { id: "j-silueta", categoria: "retos", nivel: "plata", icono: "lupa",
    nombre: "Vista de lince", descripcion: "Acierta las cuatro siluetas del día a la primera.",
    valor: (c) => c.contadores["perfecto-silueta"] || 0 },
  { id: "j-pistas", categoria: "retos", nivel: "plata", icono: "pokedex",
    nombre: "Mente deductiva", descripcion: "Acierta «Adivínalo» en tres intentos o menos.",
    valor: (c) => c.contadores["perfecto-pistas"] || 0 },
  { id: "j-eficaz", categoria: "retos", nivel: "oro", icono: "rayo",
    nombre: "Sin un fallo", descripcion: "Acierta los 10 rivales de «Supereficaz».",
    valor: (c) => c.contadores["perfecto-eficaz"] || 0 },
  { id: "j-masomenos", categoria: "retos", nivel: "oro", icono: "estadisticas",
    nombre: "Calculadora andante", descripcion: "Acierta las 10 de «¿Más o menos?».",
    valor: (c) => c.contadores["perfecto-masomenos"] || 0 },
  { id: "j-grito", categoria: "retos", nivel: "plata", icono: "campana",
    nombre: "Oído fino", descripcion: "Acierta los 5 gritos de «¿De quién es este grito?».",
    valor: (c) => c.contadores["perfecto-grito"] || 0 },
  { id: "j-evolucion", categoria: "retos", nivel: "plata", icono: "intercambiar",
    nombre: "Experto en evoluciones", descripcion: "Acierta las 6 de «¿En qué evoluciona?».",
    valor: (c) => c.contadores["perfecto-evolucion"] || 0 },
  { id: "j-tipos", categoria: "retos", nivel: "plata", icono: "etiqueta",
    nombre: "Tabla de tipos andante", descripcion: "Acierta los 6 de «¿De qué tipo es?».",
    valor: (c) => c.contadores["perfecto-tipos"] || 0 },
  { id: "j-intruso", categoria: "retos", nivel: "plata", icono: "cuadricula",
    nombre: "Nada se te escapa", descripcion: "Encuentra los 5 intrusos de «El intruso».",
    valor: (c) => c.contadores["perfecto-intruso"] || 0 },
  { id: "j-region", categoria: "retos", nivel: "plata", icono: "mapa",
    nombre: "Profesor de geografía", descripcion: "Acierta las 6 de «¿De qué región es?».",
    valor: (c) => c.contadores["perfecto-region"] || 0 },
  { id: "j-locke-1", categoria: "retos", nivel: "bronce", icono: "espadas",
    nombre: "Líder derrotado", descripcion: "Gana un «Locke del día».",
    valor: (c) => c.contadores["acierto-locke"] || 0 },
  { id: "j-locke-10", categoria: "retos", nivel: "oro", icono: "espadas",
    nombre: "Azote de líderes", descripcion: "Gana 10 veces el «Locke del día».",
    valor: (c) => c.contadores["acierto-locke"] || 0, meta: 10 },
  { id: "j-locke-perfecto", categoria: "retos", nivel: "plata", icono: "escudo",
    nombre: "Equipo intacto", descripcion: "Gana un «Locke del día» sin que caiga ninguno de los tuyos.",
    valor: (c) => c.contadores["perfecto-locke"] || 0 },
  { id: "j-ganadas-500", categoria: "retos", nivel: "bronce", icono: "corona",
    nombre: "Primeros ahorros", descripcion: "Gana 500 Pokédólares con los retos.",
    valor: (c) => c.juegos.ganadas, meta: 500 },
  { id: "j-ganadas-2500", categoria: "retos", nivel: "plata", icono: "corona",
    nombre: "Hucha llena", descripcion: "Gana 2.500 Pokédólares con los retos.",
    valor: (c) => c.juegos.ganadas, meta: 2500 },
  { id: "j-ganadas-10000", categoria: "retos", nivel: "oro", icono: "corona",
    nombre: "Magnate", descripcion: "Gana 10.000 Pokédólares con los retos.",
    valor: (c) => c.juegos.ganadas, meta: 10000 },
  { id: "j-primero", categoria: "retos", nivel: "plata", icono: "trofeo",
    nombre: "En lo más alto", descripcion: "Ve el primero de la clasificación semanal (con al menos un amigo).",
    valor: (c) => c.juegos.primeroDeLaSemana },

  // ---------- Tienda ----------
  { id: "t-primera", categoria: "tienda", nivel: "bronce", icono: "caja",
    nombre: "De compras", descripcion: "Compra algo en la Tienda de «Juegos».",
    valor: (c) => c.tienda.compras },
  { id: "t-compras-10", categoria: "tienda", nivel: "plata", icono: "caja",
    nombre: "Cliente fiel", descripcion: "Compra 10 cosas en la Tienda.",
    valor: (c) => c.tienda.compras, meta: 10 },
  { id: "t-compras-25", categoria: "tienda", nivel: "oro", icono: "caja",
    nombre: "Cliente VIP", descripcion: "Compra 25 cosas en la Tienda.",
    valor: (c) => c.tienda.compras, meta: 25 },
  { id: "t-marcos-tipo", categoria: "tienda", nivel: "oro", icono: "persona",
    nombre: "Todos los colores", descripcion: "Consigue los 18 marcos de tipo.",
    valor: (c) => c.tienda.marcosDeTipo, meta: 18 },
  { id: "t-fondos", categoria: "tienda", nivel: "oro", icono: "imagen",
    nombre: "Decorador", descripcion: "Consigue todos los fondos de la Tienda.",
    valor: (c) => c.tienda.fondosTodos },
  { id: "t-titulos", categoria: "tienda", nivel: "oro", icono: "etiqueta",
    nombre: "Coleccionista de títulos", descripcion: "Consigue todos los títulos de la Tienda.",
    valor: (c) => c.tienda.titulosTodos },
  { id: "t-estelar", categoria: "tienda", nivel: "plata", icono: "estrella",
    nombre: "Brillo estelar", descripcion: "Consigue el marco Estelar.",
    valor: (c) => c.tienda.estelar },
  { id: "t-todo", categoria: "tienda", nivel: "platino", icono: "trofeo",
    nombre: "Lo tengo todo", descripcion: "Consigue todo lo que se vende en la Tienda.",
    valor: (c) => c.tienda.todo },

  // ---------- Colección ----------
  { id: "c-huevo", categoria: "coleccion", nivel: "bronce", icono: "huevo",
    nombre: "Primera eclosión", descripcion: "Abre tu primer huevo.",
    valor: (c) => c.contadores.huevos || 0 },
  { id: "c-diez", categoria: "coleccion", nivel: "bronce", icono: "huevo",
    nombre: "A lo grande", descripcion: "Abre 10 huevos de golpe.",
    valor: (c) => c.contadores["huevos-diez"] || 0 },
  { id: "c-huevos-100", categoria: "coleccion", nivel: "oro", icono: "huevo",
    nombre: "Criador Pokémon", descripcion: "Abre 100 huevos.",
    valor: (c) => c.contadores.huevos || 0, meta: 100 },
  { id: "c-50", categoria: "coleccion", nivel: "bronce", icono: "pokedex",
    nombre: "Criador", descripcion: "Ten 50 especies en tu colección.",
    valor: (c) => c.coleccion.especies, meta: 50 },
  { id: "c-250", categoria: "coleccion", nivel: "plata", icono: "pokedex",
    nombre: "Guardería llena", descripcion: "Ten 250 especies en tu colección.",
    valor: (c) => c.coleccion.especies, meta: 250 },
  { id: "c-500", categoria: "coleccion", nivel: "oro", icono: "pokedex",
    nombre: "Media colección", descripcion: "Ten 500 especies en tu colección.",
    valor: (c) => c.coleccion.especies, meta: 500 },
  { id: "c-todas", categoria: "coleccion", nivel: "platino", icono: "trofeo",
    nombre: "Gran coleccionista", descripcion: "Ten en tu colección todas las especies.",
    valor: (c) => c.coleccion.completa },
  ...LOGROS_DE_COLECCION_POR_GEN,
  { id: "c-shiny-1", categoria: "coleccion", nivel: "plata", icono: "estrella",
    nombre: "¡Brillante!", descripcion: "Consigue tu primer Pokémon shiny.",
    valor: (c) => c.coleccion.shiny },
  { id: "c-shiny-10", categoria: "coleccion", nivel: "oro", icono: "estrella",
    nombre: "Shiny Hunter", descripcion: "Ten 10 Pokémon shiny distintos en tu colección.",
    valor: (c) => c.coleccion.shiny, meta: 10 },
  { id: "c-shiny-25", categoria: "coleccion", nivel: "oro", icono: "estrella",
    nombre: "Cielo estrellado", descripcion: "Ten 25 Pokémon shiny distintos en tu colección.",
    valor: (c) => c.coleccion.shiny, meta: 25 },
  { id: "c-shiny-50", categoria: "coleccion", nivel: "platino", icono: "estrella",
    nombre: "Lluvia de estrellas", descripcion: "Ten 50 Pokémon shiny distintos en tu colección.",
    valor: (c) => c.coleccion.shiny, meta: 50 },
  { id: "c-legendario", categoria: "coleccion", nivel: "plata", icono: "corona",
    nombre: "Leyenda viva", descripcion: "Consigue un Pokémon legendario en tu colección.",
    valor: (c) => c.coleccion.legendarios },
  { id: "c-singular", categoria: "coleccion", nivel: "plata", icono: "corona",
    nombre: "Encuentro singular", descripcion: "Consigue un Pokémon singular en tu colección.",
    valor: (c) => c.coleccion.singulares }
];

// Lo que miran los de arriba. La Tienda, la colección y la Pokédex se cargan aquí, al momento
// (import dinámico): así logros.js no las arrastra al cargar la web, y no se forma un ciclo
// (fichas.js y fondos.js ya importan este archivo).
async function contextoJuegos(perfil) {
  const juegos = perfil.juegos || {};
  const [{ MARCOS, TITULOS, ARTICULOS, loTiene, tieneMarco, fichasDeLaSemana }, { FONDOS_TIENDA }, { miColeccion, escucharColeccion }] =
    await Promise.all([import("./fichas.js"), import("./fondos.js"), import("./coleccion.js")]);

  // La clasificación de esta semana: ¿vas el primero, con algún amigo y con algo ganado?
  const mias = fichasDeLaSemana(perfil);
  const amigos = [...((perfilesDeAmigos() || new Map()).values())];
  const primeroDeLaSemana = mias > 0 && amigos.length > 0 && amigos.every((amigo) => fichasDeLaSemana(amigo) < mias);

  const tienda = {
    compras: Object.keys(perfil.compras || {}).filter((id) => [...ARTICULOS, ...TITULOS].some((articulo) => articulo.id === id)).length,
    marcosDeTipo: MARCOS.filter((marco) => marco.dibujo && marco.tipo && tieneMarco(perfil, marco)).length,
    fondosTodos: FONDOS_TIENDA.every((fondo) => loTiene(perfil, fondo.id)),
    titulosTodos: TITULOS.filter((titulo) => titulo.precio).every((titulo) => loTiene(perfil, titulo.id)),
    estelar: loTiene(perfil, "marco-estelar"),
    todo: ARTICULOS.every((articulo) => loTiene(perfil, articulo.id))
  };

  // La colección: se escucha desde aquí también (si no, solo se cargaría al abrir «Colección»)
  escucharColeccion();
  const mia = miColeccion();
  const coleccion = { especies: 0, shiny: 0, completa: false, genesCompletas: [], legendarios: 0, singulares: 0 };
  if (mia && (Object.keys(mia.especies).length || Object.keys(mia.shiny).length)) {
    const { cargarPokedex } = await import("../pokedex/datos.js");
    const todas = (await cargarPokedex()).filter((fila) => fila.forma === 0 && fila.numero <= TOTAL_ESPECIES);
    const tengo = (fila) => Boolean(mia.especies[fila.numero] || mia.shiny[fila.numero]);
    const mias = todas.filter(tengo);
    coleccion.especies = mias.length;
    coleccion.shiny = Object.keys(mia.shiny).length;
    coleccion.completa = mias.length >= todas.length;
    coleccion.genesCompletas = [1, 2, 3, 4, 5, 6, 7, 8, 9].filter((gen) => todas.filter((fila) => fila.gen === gen).every(tengo));
    coleccion.legendarios = mias.filter((fila) => fila.clase === "legendario").length;
    coleccion.singulares = mias.filter((fila) => fila.clase === "singular").length;
  }

  return {
    juegos: { racha: Number(juegos.racha) || 0, ganadas: Number(juegos.ganadas) || 0, primeroDeLaSemana },
    tienda,
    coleccion
  };
}

// Que se vuelvan a mirar cuando cambie la colección (se carga tarde: ver contextoJuegos)
function escucharColeccionParaLogros() {
  import("./coleccion.js")
    .then(({ alCambiarColeccion }) => alCambiarColeccion(programar))
    .catch((error) => console.error(error));
}

export const LOGROS = [
  // ---------- Versus ----------
  { id: "v-primer-locke", categoria: "versus", nivel: "bronce", icono: "espadas",
    nombre: "Primeros pasos", descripcion: "Juega tu primer locke.",
    valor: (c) => c.jugados },
  { id: "v-crear", categoria: "versus", nivel: "bronce", icono: "mas",
    nombre: "Anfitrión", descripcion: "Crea un locke.",
    valor: (c) => cuantos(c.lockes, (l) => l.creador === c.yo) },
  { id: "v-con-amigos", categoria: "versus", nivel: "bronce", icono: "amigos",
    nombre: "Cuantos más, mejor", descripcion: "Juega un locke con al menos un amigo.",
    valor: (c) => c.masJugadores >= 2 },
  { id: "v-cuatro", categoria: "versus", nivel: "plata", icono: "amigos",
    nombre: "Todos contra todos", descripcion: "Juega un locke de 4 jugadores o más.",
    valor: (c) => c.masJugadores, meta: 4 },
  { id: "v-terminar", categoria: "versus", nivel: "bronce", icono: "visto",
    nombre: "Hasta el final", descripcion: "Termina un locke.",
    valor: (c) => c.terminados.length + c.apuntados.length + c.participados.length },
  { id: "v-rom", categoria: "versus", nivel: "plata", icono: "mando",
    nombre: "Fin de la partida", descripcion: "Pásate la ROM de un locke.",
    valor: (c) => cuantos(c.lockes, (l) => (l.rom || {})[c.yo]) },
  { id: "v-ilimitadas", categoria: "versus", nivel: "bronce", icono: "corazon",
    nombre: "Sin presión", descripcion: "Juega un locke con vidas ilimitadas.",
    valor: (c) => cuantos(c.lockes, (l) => l.vidasIlimitadas) + cuantos([...c.apuntados, ...c.participados], apuntadoIlimitado) },
  { id: "v-jugar-5", categoria: "versus", nivel: "plata", icono: "espadas",
    nombre: "Veterano", descripcion: "Juega 5 lockes.",
    valor: (c) => c.jugados, meta: 5 },
  { id: "v-jugar-15", categoria: "versus", nivel: "oro", icono: "espadas",
    nombre: "Incansable", descripcion: "Juega 15 lockes.",
    valor: (c) => c.jugados, meta: 15 },
  { id: "v-jugar-30", categoria: "versus", nivel: "oro", icono: "espadas",
    nombre: "Una vida de lockes", descripcion: "Juega 30 lockes.",
    valor: (c) => c.jugados, meta: 30 },
  { id: "v-ganar-1", categoria: "versus", nivel: "bronce", icono: "corona",
    nombre: "¡Campeón!", descripcion: "Gana un locke.",
    valor: (c) => c.ganados },
  { id: "v-ganar-5", categoria: "versus", nivel: "plata", icono: "corona",
    nombre: "Leyenda en ciernes", descripcion: "Gana 5 lockes.",
    valor: (c) => c.ganados, meta: 5 },
  { id: "v-ganar-10", categoria: "versus", nivel: "oro", icono: "corona",
    nombre: "Leyenda", descripcion: "Gana 10 lockes.",
    valor: (c) => c.ganados, meta: 10 },
  { id: "v-ganar-25", categoria: "versus", nivel: "platino", icono: "trofeo",
    nombre: "Maestro Pokémon", descripcion: "Gana 25 lockes.",
    valor: (c) => c.ganados, meta: 25 },
  { id: "v-intocable", categoria: "versus", nivel: "oro", icono: "escudo",
    nombre: "Maestro Nuzlocke", descripcion: "Pásate la ROM de un locke sin perder ni una vida.",
    // Basta con marcar «Me he pasado la ROM» con todas las vidas (no hace falta ganar a los demás)
    valor: (c) => cuantos(c.lockes, (l) => ((l.rom || {})[c.yo]) && !l.vidasIlimitadas && (l.vidasIniciales || 0) > 0 && c.vidasDe(l) >= l.vidasIniciales) },
  { id: "v-limite", categoria: "versus", nivel: "plata", icono: "corazon",
    nombre: "Vivo con 1 PS", descripcion: "Gana un locke con una sola vida.",
    valor: (c) => cuantos(c.mios, (l) => !l.vidasIlimitadas && c.vidasDe(l) === 1) +
      cuantos(c.apuntados, (g) => !apuntadoIlimitado(g) && c.misVidasEn(g) === 1) },
  { id: "v-victorias-10", categoria: "versus", nivel: "bronce", icono: "espadas",
    nombre: "Luchador", descripcion: "Suma 10 victorias en tus lockes.",
    valor: (c) => c.victorias, meta: 10 },
  { id: "v-victorias-50", categoria: "versus", nivel: "plata", icono: "espadas",
    nombre: "Guerrero", descripcion: "Suma 50 victorias en tus lockes.",
    valor: (c) => c.victorias, meta: 50 },
  { id: "v-victorias-100", categoria: "versus", nivel: "oro", icono: "espadas",
    nombre: "Imparable", descripcion: "Suma 100 victorias en tus lockes.",
    valor: (c) => c.victorias, meta: 100 },
  { id: "v-victorias-250", categoria: "versus", nivel: "oro", icono: "espadas",
    nombre: "Máquina de ganar", descripcion: "Suma 250 victorias en tus lockes.",
    valor: (c) => c.victorias, meta: 250 },
  { id: "v-combates-crear", categoria: "versus", nivel: "bronce", icono: "espadas",
    nombre: "Al mejor de tres", descripcion: "Crea un locke con combates.",
    valor: (c) => cuantos(c.lockes, (l) => l.creador === c.yo && combatesDe(l).length > 0) },
  { id: "v-combate-ganar", categoria: "versus", nivel: "bronce", icono: "espadas",
    nombre: "Primera sangre", descripcion: "Gana un combate de un locke.",
    valor: (c) => c.lockes.reduce((suma, l) => suma + (combatesDe(l).length ? victoriasDe(l, c.yo) : 0), 0) },
  { id: "v-por-los-pelos", categoria: "versus", nivel: "bronce", icono: "corazon",
    nombre: "Por los pelos", descripcion: "Gana un combate en la última ronda (2-1 o 3-2).",
    valor: (c) => combatesGanadosCon(c, ["2-1", "3-2"]) },
  { id: "v-barrida", categoria: "versus", nivel: "plata", icono: "rayo",
    nombre: "Barrida", descripcion: "Gana un combate sin perder ni una ronda (2-0 o 3-0).",
    valor: (c) => combatesGanadosCon(c, ["2-0", "3-0"]) },
  { id: "v-eliminado", categoria: "versus", nivel: "bronce", icono: "calavera",
    nombre: "Game over", descripcion: "Pierde un locke al perder la vida cero.",
    valor: (c) => cuantos(c.lockes, (l) => estaEliminado(l, c.yo)) },
  { id: "v-ganar-cuatro", categoria: "versus", nivel: "oro", icono: "corona",
    nombre: "Último en pie", descripcion: "Gana un locke de 4 jugadores o más.",
    valor: (c) => cuantos(c.mios, (l) => c.jugadoresDe(l) >= 4) +
      cuantos(c.apuntados, (g) => (g.participantes || []).length >= 4) },
  { id: "v-racha", categoria: "versus", nivel: "oro", icono: "rayo",
    nombre: "En racha", descripcion: "Gana 3 lockes seguidos.",
    valor: (c) => mejorRacha(c), meta: 3 },
  { id: "v-salon", categoria: "versus", nivel: "bronce", icono: "trofeo",
    nombre: "Salón de la Fama", descripcion: "Apunta tu equipo final en un locke terminado.",
    valor: (c) => c.equiposFinales },
  { id: "v-salon-5", categoria: "versus", nivel: "plata", icono: "trofeo",
    nombre: "Galería de honor", descripcion: "Apunta tu equipo final en 5 lockes.",
    valor: (c) => c.equiposFinales, meta: 5 },
  { id: "v-alineacion", categoria: "versus", nivel: "bronce", icono: "pokeball",
    nombre: "Alineación", descripcion: "Apunta con qué equipo juegas un combate de un locke.",
    valor: (c) => c.combatesConEquipo },
  { id: "v-alineacion-10", categoria: "versus", nivel: "plata", icono: "pokeball",
    nombre: "Director técnico", descripcion: "Apunta tu equipo en 10 combates.",
    valor: (c) => c.combatesConEquipo, meta: 10 },
  { id: "v-cronica", categoria: "versus", nivel: "bronce", icono: "libro",
    nombre: "Para la posteridad", descripcion: "Mira la crónica de un locke.",
    valor: (c) => c.contadores.cronica || 0 },

  ...LOGROS_DE_REGION,
  { id: "v-regiones-5", categoria: "versus", nivel: "oro", icono: "mapa",
    nombre: "La vuelta al mundo", descripcion: "Pásate un locke en 5 regiones distintas.",
    valor: (c) => cuantos(LOGROS_DE_REGION, (logro) => logro.valor(c)), meta: 5 },

  // ---------- Combates (js/lucha) ----------
  // Se cuentan al terminar cada uno, una sola vez (contarTerminados, más abajo): así no se pierden al borrarlos.
  // «intacto» y «remontada», al ver el final (js/lucha/index.js), que es donde se sabe quién queda en pie.
  { id: "f-primero", categoria: "lucha", nivel: "bronce", icono: "lucha",
    nombre: "¡Al ataque!", descripcion: "Termina un combate contra un amigo en «Combates».",
    valor: (c) => c.contadores.luchas || 0 },
  { id: "f-ganar", categoria: "lucha", nivel: "bronce", icono: "lucha",
    nombre: "Sabor a victoria", descripcion: "Gana un combate contra un amigo.",
    valor: (c) => c.contadores["luchas-ganadas"] || 0 },
  { id: "f-ganar-10", categoria: "lucha", nivel: "plata", icono: "lucha",
    nombre: "Duelista", descripcion: "Gana 10 combates contra tus amigos.",
    valor: (c) => c.contadores["luchas-ganadas"] || 0, meta: 10 },
  { id: "f-ganar-50", categoria: "lucha", nivel: "oro", icono: "lucha",
    nombre: "Rey de la arena", descripcion: "Gana 50 combates contra tus amigos.",
    valor: (c) => c.contadores["luchas-ganadas"] || 0, meta: 50 },
  { id: "f-dobles", categoria: "lucha", nivel: "bronce", icono: "pokeball",
    nombre: "Dos mejor que uno", descripcion: "Termina un combate doble.",
    valor: (c) => c.contadores["luchas-dobles"] || 0 },
  { id: "f-intacto", categoria: "lucha", nivel: "plata", icono: "escudo",
    nombre: "Paliza", descripcion: "Gana un combate con 3 Pokémon o más sin que se debilite ninguno de los tuyos.",
    valor: (c) => c.contadores["luchas-intacto"] || 0 },
  { id: "f-remontada", categoria: "lucha", nivel: "oro", icono: "corazon",
    nombre: "Contra todo pronóstico", descripcion: "Gana un combate con 3 Pokémon o más cuando ya solo te queda uno en pie.",
    valor: (c) => c.contadores["luchas-remontada"] || 0 },
  { id: "f-apuesta", categoria: "lucha", nivel: "plata", icono: "dados",
    nombre: "Doble o nada", descripcion: "Gana un combate con apuesta.",
    valor: (c) => c.contadores["luchas-apuesta"] || 0 },
  { id: "f-torneo", categoria: "lucha", nivel: "bronce", icono: "bandera",
    nombre: "Cuadro de honor", descripcion: "Juega un torneo hasta el final.",
    valor: (c) => c.contadores.torneos || 0 },
  { id: "f-torneo-ganar", categoria: "lucha", nivel: "oro", icono: "trofeo",
    nombre: "Campeón del torneo", descripcion: "Gana un torneo.",
    valor: (c) => c.contadores["torneos-ganados"] || 0 },

  // ---------- Cementerio ----------
  { id: "c-primer-muerto", categoria: "cementerio", nivel: "bronce", icono: "calavera",
    nombre: "Descanse en paz", descripcion: "Pierde tu primer Pokémon.",
    valor: (c) => c.muertos.length },
  { id: "c-con-mote", categoria: "cementerio", nivel: "bronce", icono: "etiqueta",
    nombre: "Nunca te olvidaremos", descripcion: "Apunta en el cementerio a un Pokémon con mote.",
    valor: (c) => cuantos(c.muertos, (m) => m.mote) },
  { id: "c-muertos-10", categoria: "cementerio", nivel: "plata", icono: "calavera",
    nombre: "Cementerio lleno", descripcion: "Pierde 10 Pokémon.",
    valor: (c) => c.muertos.length, meta: 10 },
  { id: "c-muertos-50", categoria: "cementerio", nivel: "oro", icono: "calavera",
    nombre: "Sepulturero", descripcion: "Pierde 50 Pokémon.",
    valor: (c) => c.muertos.length, meta: 50 },
  { id: "c-masacre", categoria: "cementerio", nivel: "plata", icono: "calavera",
    nombre: "Masacre", descripcion: "Pierde 6 Pokémon en un mismo locke.",
    valor: (c) => Math.max(0, ...c.lockes.map((l) => c.muertosDe(l).length)), meta: 6 },
  { id: "c-ni-rasguno", categoria: "cementerio", nivel: "oro", icono: "estrella",
    nombre: "Ni un rasguño", descripcion: "Gana un locke sin ningún Pokémon en tu cementerio.",
    valor: (c) => cuantos(c.mios, (l) => c.muertosDe(l).length === 0) },
  { id: "c-muertos-100", categoria: "cementerio", nivel: "platino", icono: "calavera",
    nombre: "Valle de lágrimas", descripcion: "Pierde 100 Pokémon.",
    valor: (c) => c.muertos.length, meta: 100 },
  { id: "c-reaccion", categoria: "cementerio", nivel: "bronce", icono: "corazon",
    nombre: "Presentar respetos", descripcion: "Reacciona a la tumba de un Pokémon de un rival.",
    valor: (c) => c.lockes.reduce((suma, l) => {
      const mios = new Set(c.muertosDe(l).map((m) => m.id));
      return suma + cuantos(Object.entries(l.reacciones || {}), ([idMuerto, porPersona]) => !mios.has(idMuerto) && (porPersona || {})[c.yo]);
    }, 0) },
  { id: "c-llorado", categoria: "cementerio", nivel: "plata", icono: "corazon",
    nombre: "Llorado por todos", descripcion: "Que todos tus rivales reaccionen a la tumba de uno de tus Pokémon.",
    valor: (c) => c.lockes.reduce((suma, l) => {
      const rivales = c.rivalesDe(l);
      if (!rivales.length) return suma;
      return suma + cuantos(c.muertosDe(l), (m) => rivales.every((uid) => ((l.reacciones || {})[m.id] || {})[uid]));
    }, 0) },

  // ---------- Equipos ----------
  { id: "e-primero", categoria: "equipos", nivel: "bronce", icono: "pokeball",
    nombre: "Entrenador", descripcion: "Guarda tu primer equipo.",
    valor: (c) => c.equipos.length },
  { id: "e-cinco", categoria: "equipos", nivel: "plata", icono: "lista",
    nombre: "Estratega", descripcion: "Guarda 5 equipos.",
    valor: (c) => c.equipos.length, meta: 5 },
  { id: "e-quince", categoria: "equipos", nivel: "oro", icono: "lista",
    nombre: "Coleccionista", descripcion: "Guarda 15 equipos.",
    valor: (c) => c.equipos.length, meta: 15 },
  { id: "e-completo", categoria: "equipos", nivel: "bronce", icono: "pokeball",
    nombre: "Equipo al completo", descripcion: "Ten un equipo de 6 Pokémon, guardado o en la partida de un locke.",
    valor: (c) => c.equiposDeSeis.length },
  { id: "e-preparados", categoria: "equipos", nivel: "plata", icono: "espadas",
    nombre: "Bien preparados", descripcion: "Ten un equipo de 6 con 4 ataques cada uno, guardado o en la partida de un locke.",
    valor: (c) => cuantos(c.equiposDeSeis, (e) => e.pokemon.every((p) => (p.ataques || []).filter(Boolean).length === 4)) },
  { id: "e-equipados", categoria: "equipos", nivel: "plata", icono: "etiqueta",
    nombre: "Bien equipados", descripcion: "Ten un equipo de 6 con un objeto cada uno, guardado o en la partida de un locke.",
    valor: (c) => cuantos(c.equiposDeSeis, (e) => e.pokemon.every((p) => p.objeto)) },
  { id: "e-shiny", categoria: "equipos", nivel: "bronce", icono: "estrella",
    nombre: "Brillante", descripcion: "Ten un Pokémon variocolor en un equipo guardado o en la partida de un locke.",
    valor: (c) => cuantos(c.pokemonTuyos, (p) => p.shiny) },
  { id: "e-motes", categoria: "equipos", nivel: "bronce", icono: "lapiz",
    nombre: "Con nombre propio", descripcion: "Ten un equipo de 3 o más con mote todos, guardado o en la partida de un locke.",
    valor: (c) => cuantos(c.equiposTuyos, (e) => e.pokemon.length >= 3 && e.pokemon.every((p) => p.mote)) },
  { id: "e-monotipo", categoria: "equipos", nivel: "oro", icono: "escudo",
    nombre: "Monotipo", descripcion: "Ten un equipo de 6 que compartan un tipo, guardado o en la partida de un locke.",
    valor: (c) => cuantos(c.equiposDeSeis, (e) => (e.pokemon[0].tipos || []).some((tipo) => e.pokemon.every((p) => (p.tipos || []).includes(tipo)))) },
  { id: "e-forma", categoria: "equipos", nivel: "bronce", icono: "mapa",
    nombre: "Viajero regional", descripcion: "Ten un Pokémon de otra forma (Alola, Galar...) en un equipo guardado o en la partida de un locke.",
    valor: (c) => cuantos(c.pokemonTuyos, (p) => p.forma) },
  { id: "e-sin-repetir", categoria: "equipos", nivel: "plata", icono: "escudo",
    nombre: "Arcoíris", descripcion: "Ten un equipo de 6 sin ningún tipo repetido, guardado o en la partida de un locke.",
    valor: (c) => cuantos(c.equiposDeSeis, (e) => {
      const tipos = e.pokemon.flatMap((p) => p.tipos || []);
      return tipos.length > 0 && new Set(tipos).size === tipos.length;
    }) },
  { id: "e-entreno", categoria: "equipos", nivel: "bronce", icono: "actividad",
    nombre: "Entrenamiento especial", descripcion: "Guarda un equipo con un Pokémon con su nivel, naturaleza, EVs o IVs a medida.",
    valor: (c) => cuantos(c.pokemonGuardados, (p) => p.entreno) },
  { id: "e-competitivo", categoria: "equipos", nivel: "oro", icono: "trofeo",
    nombre: "Listo para competir", descripcion: "Guarda un equipo de 6 con habilidad, objeto, 4 ataques y todos los EVs repartidos en cada uno.",
    valor: (c) => cuantos(c.equiposDeSeis, (e) => e.pokemon.every((p) =>
      p.habilidad && p.objeto && (p.ataques || []).filter(Boolean).length === 4 && evsDe(p) >= 508)) },
  { id: "e-genero", categoria: "equipos", nivel: "bronce", icono: "persona",
    nombre: "¿Chico o chica?", descripcion: "Guarda un equipo eligiendo el género de un Pokémon.",
    valor: (c) => cuantos(c.pokemonGuardados, (p) => p.genero === "M" || p.genero === "F") },
  { id: "e-rivalidad", categoria: "equipos", nivel: "plata", icono: "persona",
    nombre: "Rivalidad", descripcion: "Ten un equipo de 6 Pokémon todos del mismo género, guardado o en la partida de un locke.",
    valor: (c) => cuantos(c.equiposDeSeis, (e) => ["M", "F"].some((g) => e.pokemon.every((p) => generoDe(p) === g))) },
  { id: "e-importar", categoria: "equipos", nivel: "bronce", icono: "importar",
    nombre: "Desde Showdown", descripcion: "Importa un equipo de Showdown.",
    valor: (c) => c.contadores.importar || 0 },
  { id: "e-exportar", categoria: "equipos", nivel: "bronce", icono: "copiar",
    nombre: "Rumbo a Showdown", descripcion: "Exporta un equipo.",
    valor: (c) => c.contadores.exportar || 0 },
  { id: "e-analizar", categoria: "equipos", nivel: "bronce", icono: "potencial",
    nombre: "Ojo clínico", descripcion: "Analiza un equipo.",
    valor: (c) => c.contadores.analizar || 0 },
  { id: "e-buscar", categoria: "equipos", nivel: "plata", icono: "lupa",
    nombre: "El equipo ideal", descripcion: "Usa un equipo de los que te propone «Buscar equipo».",
    valor: (c) => c.contadores["buscar-equipo"] || 0 },
  { id: "e-mudanza", categoria: "equipos", nivel: "bronce", icono: "importar",
    nombre: "Mudanza", descripcion: "Importa varios equipos a la vez (la copia de seguridad de Showdown).",
    valor: (c) => c.contadores["importar-varios"] || 0 },
  { id: "e-copia", categoria: "equipos", nivel: "bronce", icono: "copiar",
    nombre: "Copia de seguridad", descripcion: "Exporta todos tus equipos a la vez.",
    valor: (c) => c.contadores["exportar-todos"] || 0 },
  { id: "e-grupo", categoria: "equipos", nivel: "bronce", icono: "carpeta",
    nombre: "Bien ordenado", descripcion: "Mete un equipo en un grupo de «Mis equipos».",
    valor: (c) => c.equiposEnGrupos },
  { id: "e-grupos-10", categoria: "equipos", nivel: "plata", icono: "carpeta",
    nombre: "Archivador", descripcion: "Ten 10 equipos repartidos en 3 grupos o más.",
    valor: (c) => (c.gruposConEquipos >= 3 ? c.equiposEnGrupos : 0), meta: 10 },
  { id: "e-destacar", categoria: "equipos", nivel: "bronce", icono: "estrella",
    nombre: "Escaparate", descripcion: "Destaca un equipo en tu perfil.",
    valor: (c) => (c.perfil.escaparate || []).length },

  // ---------- Rutas y level caps ----------
  { id: "r-primera", categoria: "rutas", nivel: "bronce", icono: "mapa",
    nombre: "Primera captura", descripcion: "Marca tu primer lugar en «Rutas».",
    valor: (c) => c.lugaresMarcados },
  { id: "r-50", categoria: "rutas", nivel: "plata", icono: "mapa",
    nombre: "Explorador", descripcion: "Marca 50 lugares en «Rutas».",
    valor: (c) => c.lugaresMarcados, meta: 50 },
  { id: "r-150", categoria: "rutas", nivel: "oro", icono: "mapa",
    nombre: "Trotamundos", descripcion: "Marca 150 lugares en «Rutas».",
    valor: (c) => c.lugaresMarcados, meta: 150 },
  { id: "r-300", categoria: "rutas", nivel: "oro", icono: "mapa",
    nombre: "Hasta el último rincón", descripcion: "Marca 300 lugares en «Rutas».",
    valor: (c) => c.lugaresMarcados, meta: 300 },
  { id: "r-completo", categoria: "rutas", nivel: "oro", icono: "mapa",
    nombre: "Cartógrafo", descripcion: "Marca todos los lugares de un juego.",
    valor: (c) => c.juegosConTodasLasRutas },
  { id: "r-juegos-5", categoria: "rutas", nivel: "plata", icono: "mapa",
    nombre: "Mochilero", descripcion: "Marca lugares en 5 juegos distintos.",
    valor: (c) => c.juegosConRutas, meta: 5 },
  { id: "r-captura", categoria: "rutas", nivel: "bronce", icono: "pokeball",
    nombre: "Cuaderno de campo", descripcion: "Apunta qué capturaste en un lugar de «Rutas».",
    valor: (c) => c.capturasApuntadas },
  { id: "r-capturas-25", categoria: "rutas", nivel: "plata", icono: "pokeball",
    nombre: "Naturalista", descripcion: "Apunta 25 capturas en «Rutas».",
    valor: (c) => c.capturasApuntadas, meta: 25 },
  { id: "l-primero", categoria: "rutas", nivel: "bronce", icono: "escudo",
    nombre: "Primer combate", descripcion: "Supera tu primer combate en «Level caps».",
    valor: (c) => c.combatesSuperados },
  { id: "l-campeon", categoria: "rutas", nivel: "plata", icono: "corona",
    nombre: "Campeón de la Liga", descripcion: "Supera al Campeón de un juego en «Level caps».",
    valor: (c) => c.campeonesSuperados },
  { id: "l-50", categoria: "rutas", nivel: "plata", icono: "escudo",
    nombre: "Retador", descripcion: "Supera 50 combates en «Level caps».",
    valor: (c) => c.combatesSuperados, meta: 50 },
  { id: "l-campeones-3", categoria: "rutas", nivel: "oro", icono: "corona",
    nombre: "Campeón de campeones", descripcion: "Supera al Campeón de 3 juegos en «Level caps».",
    valor: (c) => c.campeonesSuperados, meta: 3 },
  { id: "l-completo", categoria: "rutas", nivel: "oro", icono: "escudo",
    nombre: "Sin dejar a nadie", descripcion: "Supera todos los combates de un juego.",
    valor: (c) => c.juegosConTodosLosCombates },
  { id: "l-multiplicador", categoria: "rutas", nivel: "bronce", icono: "actividad",
    nombre: "Subir el listón", descripcion: "Cambia el multiplicador de nivel en «Level caps».",
    valor: (c) => cuantos(Object.values(c.multiplicadores), (valor) => valor !== 1) },

  // ---------- Personalizados ----------
  { id: "p-normas", categoria: "personalizados", nivel: "bronce", icono: "libro",
    nombre: "Legislador", descripcion: "Crea un conjunto de normas.",
    valor: (c) => c.normas.length },
  { id: "p-normas-5", categoria: "personalizados", nivel: "plata", icono: "libro",
    nombre: "Código completo", descripcion: "Ten un conjunto con 5 normas o más.",
    valor: (c) => Math.max(0, ...c.normas.map((conjunto) => (conjunto.normas || []).length)), meta: 5 },
  { id: "p-rutas", categoria: "personalizados", nivel: "bronce", icono: "mapa",
    nombre: "Constructor de mundos", descripcion: "Crea unas rutas personalizadas.",
    valor: (c) => c.rutasPropias.length },
  { id: "p-caps", categoria: "personalizados", nivel: "bronce", icono: "escudo",
    nombre: "Diseñador de retos", descripcion: "Crea unos level caps personalizados.",
    valor: (c) => c.capsPropios.length },
  { id: "p-imagen", categoria: "personalizados", nivel: "bronce", icono: "imagen",
    nombre: "Artista", descripcion: "Ponle una imagen personalizada a un entrenador de tus level caps.",
    valor: (c) => cuantos(c.capsPropios.flatMap((lista) => lista.combates || []), (combate) => String(combate.imagen || "").startsWith("data:")) },
  { id: "p-ruleta", categoria: "personalizados", nivel: "bronce", icono: "ruleta",
    nombre: "Crupier", descripcion: "Haz una ruleta con tus propias opciones.",
    valor: (c) => cuantos(c.ruletas, (r) => {
      const textos = (r.opciones || []).map(textoOpcion).filter(Boolean);
      return textos.length >= 2 && textos.some((texto) => !OPCIONES_DE_EJEMPLO.has(texto));
    }) },
  { id: "p-tipo", categoria: "personalizados", nivel: "bronce", icono: "etiqueta",
    nombre: "A mi manera", descripcion: "Crea un tipo de locke propio.",
    valor: (c) => cuantos(c.perfil.tipos || [], (tipo) => tipo.id !== "locke") },
  { id: "p-locke", categoria: "personalizados", nivel: "plata", icono: "mando",
    nombre: "Fan game", descripcion: "Crea un locke con tus normas, rutas o level caps personalizados.",
    valor: (c) => cuantos(c.lockes, (l) => l.creador === c.yo && !l.semana && // el de la semana ya trae sus normas puestas
      ((l.normas && l.normas.id && l.normas.id !== "generales") || l.rutasPropias || l.capsPropios)) },

  // ---------- Partida y randomizer ----------
  { id: "z-vincular", categoria: "partida", nivel: "bronce", icono: "enlace",
    nombre: "Conexión establecida", descripcion: "Vincula la partida de un locke.",
    valor: (c) => c.partidas.length },
  { id: "z-juegos-3", categoria: "partida", nivel: "plata", icono: "mando",
    nombre: "De región en región", descripcion: "Vincula partidas de 3 juegos distintos.",
    valor: (c) => new Set(c.partidas.map((partida) => partida.juego)).size, meta: 3 },
  { id: "z-medalla", categoria: "partida", nivel: "bronce", icono: "escudo",
    nombre: "Primera medalla", descripcion: "Consigue una medalla en una partida vinculada.",
    valor: (c) => Math.max(0, ...c.partidas.map((partida) => partida.medallas)) },
  { id: "z-medallas-8", categoria: "partida", nivel: "oro", icono: "escudo",
    nombre: "Estuche completo", descripcion: "Consigue 8 medallas en una partida vinculada.",
    valor: (c) => Math.max(0, ...c.partidas.map((partida) => partida.medallas)), meta: 8 },
  { id: "z-cajas-30", categoria: "partida", nivel: "plata", icono: "caja",
    nombre: "Caja llena", descripcion: "Ten 30 Pokémon en una partida vinculada, contando el equipo y las cajas.",
    valor: (c) => Math.max(0, ...c.partidas.map((partida) => partida.pokemon.length)), meta: 30 },
  { id: "z-cajas-100", categoria: "partida", nivel: "oro", icono: "caja",
    nombre: "El PC de Bill", descripcion: "Ten 100 Pokémon entre todas tus partidas vinculadas.",
    valor: (c) => c.partidas.reduce((suma, partida) => suma + partida.pokemon.length, 0), meta: 100 },
  { id: "z-tipos", categoria: "partida", nivel: "oro", icono: "etiqueta",
    nombre: "De todo un poco", descripcion: "Ten Pokémon de los 18 tipos en una misma partida vinculada.",
    valor: (c) => Math.max(0, ...c.partidas.map((partida) => new Set(partida.pokemon.flatMap((p) => p.tipos)).size)), meta: 18 },
  { id: "z-legendario", categoria: "partida", nivel: "plata", icono: "corona",
    nombre: "Invitado de honor", descripcion: "Ten un Pokémon legendario en una partida vinculada.",
    valor: (c) => cuantos(c.partidas.flatMap((partida) => partida.pokemon), (p) => p.clase === "legendario") },
  { id: "z-shiny", categoria: "partida", nivel: "oro", icono: "estrella",
    nombre: "Brilla de verdad", descripcion: "Ten un Pokémon variocolor en una partida vinculada.",
    valor: (c) => cuantos(c.partidas.flatMap((partida) => partida.pokemon), (p) => p.shiny) },
  { id: "z-nivel-100", categoria: "partida", nivel: "oro", icono: "actividad",
    nombre: "Hasta el tope", descripcion: "Ten un Pokémon al nivel 100 en una partida vinculada.",
    valor: (c) => cuantos(c.partidas.flatMap((partida) => partida.pokemon), (p) => p.nivel >= 100) },
  { id: "z-copiar", categoria: "partida", nivel: "bronce", icono: "copiar",
    nombre: "Del juego a la web", descripcion: "Copia el equipo de tu partida a «Mis equipos».",
    valor: (c) => c.contadores["copiar-partida"] || 0 },
  { id: "z-editar", categoria: "partida", nivel: "bronce", icono: "lapiz",
    nombre: "Retoque", descripcion: "Guarda un cambio en tu partida vinculada desde la web.",
    valor: (c) => c.contadores["editar-partida"] || 0 },
  { id: "z-editar-10", categoria: "partida", nivel: "plata", icono: "lapiz",
    nombre: "Editor jefe", descripcion: "Guarda 10 veces cambios en tu partida.",
    valor: (c) => c.contadores["editar-partida"] || 0, meta: 10 },
  { id: "z-bolsa", categoria: "partida", nivel: "bronce", icono: "mochila",
    nombre: "Mochila llena", descripcion: "Cambia los objetos de la bolsa de tu partida.",
    valor: (c) => c.contadores["bolsa-partida"] || 0 },
  { id: "z-randomizar", categoria: "partida", nivel: "bronce", icono: "mezclar",
    nombre: "Dados cargados", descripcion: "Randomiza una ROM.",
    valor: (c) => c.contadores.randomizar || 0 },
  { id: "z-randomizar-locke", categoria: "partida", nivel: "bronce", icono: "mando",
    nombre: "Mismas reglas para todos", descripcion: "Randomiza tu ROM desde un locke.",
    valor: (c) => c.contadores["randomizar-locke"] || 0 },
  { id: "z-randomizar-10", categoria: "partida", nivel: "plata", icono: "mezclar",
    nombre: "Caos organizado", descripcion: "Randomiza 10 ROMs.",
    valor: (c) => c.contadores.randomizar || 0, meta: 10 },
  { id: "z-randomizar-50", categoria: "partida", nivel: "oro", icono: "mezclar",
    nombre: "Señor del caos", descripcion: "Randomiza 50 ROMs.",
    valor: (c) => c.contadores.randomizar || 0, meta: 50 },
  { id: "z-consolas", categoria: "partida", nivel: "oro", icono: "mando",
    nombre: "Multiconsola", descripcion: "Randomiza juegos de DS, 3DS y Switch.",
    valor: (c) => cuantos(["nds", "3ds", "switch"], (consola) => c.contadores[`randomizar-${consola}`]), meta: 3 },
  { id: "z-jugar", categoria: "partida", nivel: "bronce", icono: "consola",
    nombre: "Cartucho nuevo", descripcion: "Añade una partida en «Jugar».",
    valor: (c) => c.contadores["jugar-partida"] || 0 },

  // ---------- Amigos y perfil ----------
  { id: "s-amigo", categoria: "social", nivel: "bronce", icono: "amigos",
    nombre: "Compañero de viaje", descripcion: "Haz tu primer amigo.",
    valor: (c) => c.amigos },
  { id: "s-amigos-5", categoria: "social", nivel: "plata", icono: "amigos",
    nombre: "Popular", descripcion: "Ten 5 amigos.",
    valor: (c) => c.amigos, meta: 5 },
  { id: "s-amigos-10", categoria: "social", nivel: "oro", icono: "amigos",
    nombre: "Líder de grupo", descripcion: "Ten 10 amigos.",
    valor: (c) => c.amigos, meta: 10 },
  { id: "s-amigos-20", categoria: "social", nivel: "oro", icono: "amigos",
    nombre: "Alma de la fiesta", descripcion: "Ten 20 amigos.",
    valor: (c) => c.amigos, meta: 20 },
  { id: "s-avatar", categoria: "social", nivel: "bronce", icono: "persona",
    nombre: "Nueva imagen", descripcion: "Ponte un Pokémon o una foto tuya como foto de perfil.",
    valor: (c) => Boolean(c.perfil.avatar) },
  { id: "s-fondo", categoria: "social", nivel: "bronce", icono: "imagen",
    nombre: "De estreno", descripcion: "Ponle un fondo a tu tarjeta de «Amigos».",
    valor: (c) => Boolean(c.perfil.fondo) },
  { id: "s-titulo", categoria: "social", nivel: "bronce", icono: "estrella",
    nombre: "Con título", descripcion: "Ponte un título en tu perfil.",
    valor: (c) => Boolean(c.perfil.titulo) && !LOGROS.some((logro) => logro.id === c.perfil.titulo) },
  { id: "s-palmares", categoria: "social", nivel: "bronce", icono: "libro",
    nombre: "Memoria histórica", descripcion: "Apunta a mano en tu palmarés un locke de antes.",
    valor: (c) => c.apuntados.length },
  { id: "s-cronica", categoria: "social", nivel: "plata", icono: "libro",
    nombre: "Cronista", descripcion: "Apunta a mano los combates de un locke de tu palmarés, con quién ganó cada uno.",
    valor: (c) => cuantos(c.apuntados, (g) => (g.combates || []).some((combate) => combate.ganador)) },

  // ---------- Comunidad: foro, chat, juegos con amigos, directos y overlays ----------
  { id: "k-hilo", categoria: "comunidad", nivel: "bronce", icono: "mensaje",
    nombre: "Romper el hielo", descripcion: "Abre un hilo en el foro.",
    valor: (c) => c.contadores["foro-hilos"] || 0 },
  { id: "k-respuesta", categoria: "comunidad", nivel: "bronce", icono: "mensaje",
    nombre: "Yo opino que...", descripcion: "Responde en un hilo del foro.",
    valor: (c) => c.contadores["foro-respuestas"] || 0 },
  { id: "k-respuestas-25", categoria: "comunidad", nivel: "plata", icono: "mensaje",
    nombre: "Alma del foro", descripcion: "Escribe 25 respuestas en el foro.",
    valor: (c) => c.contadores["foro-respuestas"] || 0, meta: 25 },
  { id: "k-likes", categoria: "comunidad", nivel: "bronce", icono: "corazon",
    nombre: "Con cariño", descripcion: "Dale «Me gusta» a 10 mensajes del foro.",
    valor: (c) => c.contadores["foro-likes"] || 0, meta: 10 },
  { id: "k-voto", categoria: "comunidad", nivel: "bronce", icono: "estadisticas",
    nombre: "Tu voto cuenta", descripcion: "Vota en una encuesta del foro.",
    valor: (c) => c.contadores["foro-votos"] || 0 },
  { id: "k-chat", categoria: "comunidad", nivel: "bronce", icono: "enviar",
    nombre: "¿Estás por ahí?", descripcion: "Escribe a un amigo por el chat.",
    valor: (c) => c.contadores.chat || 0 },
  { id: "k-juntos", categoria: "comunidad", nivel: "bronce", icono: "dados",
    nombre: "¿Echamos una?", descripcion: "Termina una partida de los juegos con amigos.",
    valor: (c) => c.contadores.juntos || 0 },
  { id: "k-juntos-10", categoria: "comunidad", nivel: "plata", icono: "dados",
    nombre: "Pique sano", descripcion: "Gana 10 partidas de los juegos con amigos.",
    valor: (c) => c.contadores["juntos-ganadas"] || 0, meta: 10 },
  { id: "k-juntos-50", categoria: "comunidad", nivel: "oro", icono: "dados",
    nombre: "Nadie quiere jugar contigo", descripcion: "Gana 50 partidas de los juegos con amigos.",
    valor: (c) => c.contadores["juntos-ganadas"] || 0, meta: 50 },
  { id: "k-juntos-todos", categoria: "comunidad", nivel: "plata", icono: "cuadricula",
    nombre: "Noche de juegos", descripcion: "Termina una partida de cada uno de los juegos con amigos.",
    valor: (c) => cuantos(JUEGOS_JUNTOS, (juego) => c.contadores[`juntos-${juego}`]), meta: JUEGOS_JUNTOS.length },
  { id: "k-directo", categoria: "comunidad", nivel: "plata", icono: "directo",
    nombre: "En el aire", descripcion: "Emite en directo una partida de «Jugar».",
    valor: (c) => c.contadores.directo || 0 },
  { id: "k-mirar", categoria: "comunidad", nivel: "bronce", icono: "ojo",
    nombre: "En primera fila", descripcion: "Mira el directo de un amigo.",
    valor: (c) => c.contadores["ver-directo"] || 0 },
  { id: "k-overlay", categoria: "comunidad", nivel: "bronce", icono: "capas",
    nombre: "Todo listo para emitir", descripcion: "Crea un overlay.",
    valor: (c) => c.contadores.overlay || 0 },

  // ---------- Otros ----------
  { id: "o-ruleta", categoria: "otros", nivel: "bronce", icono: "ruleta",
    nombre: "Que decida la suerte", descripcion: "Tira de la ruleta.",
    valor: (c) => c.contadores.ruleta || 0 },
  { id: "o-ruleta-25", categoria: "otros", nivel: "plata", icono: "ruleta",
    nombre: "Jugador empedernido", descripcion: "Tira de la ruleta 25 veces.",
    valor: (c) => c.contadores.ruleta || 0, meta: 25 },
  { id: "o-evoluciones", categoria: "otros", nivel: "bronce", icono: "pokedex",
    nombre: "Investigador", descripcion: "Mira la línea evolutiva de un Pokémon en la Pokédex.",
    valor: (c) => c.contadores.evoluciones || 0 },
  { id: "o-evoluciones-25", categoria: "otros", nivel: "plata", icono: "pokedex",
    nombre: "Profesor Pokémon", descripcion: "Mira 25 líneas evolutivas en la Pokédex.",
    valor: (c) => c.contadores.evoluciones || 0, meta: 25 },
  { id: "o-ayuda", categoria: "otros", nivel: "bronce", icono: "libro",
    nombre: "Curioso", descripcion: "Lee las preguntas frecuentes.",
    valor: (c) => c.contadores.ayuda || 0 },
  { id: "o-calculo", categoria: "otros", nivel: "bronce", icono: "calculadora",
    nombre: "Haciendo números", descripcion: "Calcula el daño de un ataque en la calculadora.",
    valor: (c) => c.contadores.calculos || 0 },
  { id: "o-calculos-50", categoria: "otros", nivel: "plata", icono: "calculadora",
    nombre: "Analista de combate", descripcion: "Haz 50 cálculos distintos en la calculadora.",
    valor: (c) => c.contadores.calculos || 0, meta: 50 },
  { id: "o-ajustes", categoria: "otros", nivel: "bronce", icono: "ajustes",
    nombre: "Cambio de aires", descripcion: "Cambia el tema o el idioma de la web en los ajustes.",
    valor: (c) => Boolean(c.ajustes.tema || c.ajustes.idioma) },

  // ---------- Pokédex ----------
  { id: "x-25", categoria: "pokedex", nivel: "bronce", icono: "pokedex",
    nombre: "Primeras páginas", descripcion: "Registra 25 Pokémon distintos (tenerlos en un equipo, en la partida de un locke, en «Rutas» o en tu cementerio).",
    valor: (c) => c.registrados.size, meta: 25 },
  { id: "x-100", categoria: "pokedex", nivel: "plata", icono: "pokedex",
    nombre: "Pokédex en marcha", descripcion: "Registra 100 Pokémon distintos.",
    valor: (c) => c.registrados.size, meta: 100 },
  { id: "x-250", categoria: "pokedex", nivel: "plata", icono: "pokedex",
    nombre: "Bestiario", descripcion: "Registra 250 Pokémon distintos.",
    valor: (c) => c.registrados.size, meta: 250 },
  { id: "x-500", categoria: "pokedex", nivel: "oro", icono: "pokedex",
    nombre: "Media Pokédex", descripcion: "Registra 500 Pokémon distintos.",
    valor: (c) => c.registrados.size, meta: 500 },
  { id: "x-800", categoria: "pokedex", nivel: "oro", icono: "pokedex",
    nombre: "Enciclopedia andante", descripcion: "Registra 800 Pokémon distintos.",
    valor: (c) => c.registrados.size, meta: 800 },
  { id: "x-todos", categoria: "pokedex", nivel: "platino", icono: "pokeball",
    nombre: "Guardián de la Pokédex", descripcion: t("Registra los {n} Pokémon.", { n: TOTAL_ESPECIES }), traducido: true,
    valor: (c) => c.registrados.size, meta: TOTAL_ESPECIES },
  ...LOGROS_DE_EEVEE,
  { id: "x-eeveelutions", categoria: "pokedex", nivel: "oro", icono: "estrella", fondo: "eevee-eevee",
    nombre: "Ocho caminos", descripcion: "Registra las ocho evoluciones de Eevee.",
    valor: (c) => cuantos(EEVEELUTIONS, (eevee) => c.registrados.has(eevee.numero)), meta: EEVEELUTIONS.length },

  // ---------- Tipos ----------
  ...LOGROS_DE_TIPO,

  ...LOGROS_DE_JUEGOS,

  // ---------- Logros de logros (se miran los últimos, con los demás ya contados) ----------
  // Cada uno da un fondo y un marco de metal (fondos.js, fichas.js) y su título. Los id de plata y oro son los de antes
  // (pedían 30 y 60; luego, 25 y 50): así quien ya los tenía los conserva.
  { id: "m-25", categoria: "logros", nivel: "bronce", icono: "trofeo", fondo: "bronce",
    nombre: "Temple de bronce", descripcion: t("Consigue {n} logros.", { n: LOGROS_PARA_BRONCE }), traducido: true,
    valor: (c) => c.conseguidos, meta: LOGROS_PARA_BRONCE },
  { id: "m-30", categoria: "logros", nivel: "plata", icono: "trofeo", fondo: "plata",
    nombre: "Brillo de plata", descripcion: t("Consigue {n} logros.", { n: LOGROS_PARA_PLATA }), traducido: true,
    valor: (c) => c.conseguidos, meta: LOGROS_PARA_PLATA },
  { id: "m-60", categoria: "logros", nivel: "oro", icono: "trofeo", fondo: "oro",
    nombre: "Toque de oro", descripcion: t("Consigue {n} logros.", { n: LOGROS_PARA_ORO }), traducido: true,
    valor: (c) => c.conseguidos, meta: LOGROS_PARA_ORO },
  { id: "m-todos", categoria: "logros", nivel: "platino", icono: "trofeo", fondo: "platino",
    nombre: "Completista", descripcion: "Consigue todos los demás logros.",
    valor: (c) => c.conseguidos }
];

// Nombres y descripciones, en el idioma de la web (las que llevan números ya lo están: traducido)
for (const logro of LOGROS) {
  logro.nombre = t(logro.nombre);
  if (!logro.traducido) logro.descripcion = t(logro.descripcion);
}

const DE_LOGROS = new Set(LOGROS.filter((logro) => logro.categoria === "logros").map((logro) => logro.id));
LOGROS.find((logro) => logro.id === "m-todos").meta = LOGROS.length - 1;

export function metaDe(logro) {
  return logro.meta || 1;
}

// ---------- Contexto: todo lo que miran los logros ----------

// Las rutas y los level caps de los juegos de la web solo se descargan aquí (para saber si
// un juego está completo)
async function contexto() {
  const usuario = usuarioActual();
  const perfil = miPerfil() || {};
  const deJuegos = usuario ? await contextoJuegos(perfil) : {
    juegos: { racha: 0, ganadas: 0, primeroDeLaSemana: false }, tienda: {}, coleccion: { genesCompletas: [] }
  };
  const yo = usuario ? usuario.uid : null;
  const [{ LUGARES }, datosCaps, pokedex] = await Promise.all([import("../rutas/datos.js"), import("../levelcaps/datos.js"), filasDePokedex()]);

  const lockes = yo ? misLockes() : [];
  const terminados = lockes.filter((locke) => locke.estado === "cerrado");
  const mios = terminados.filter((locke) => locke.ganador === yo); // los que he ganado
  const muertosDe = (locke) => ((locke.muertos || {})[yo]) || [];
  const jugadoresDe = (locke) => (locke.jugadores || []).filter((uid) => estadoDe(locke, uid) === "aceptado").length;

  // Los lockes de tu palmarés que no son de Versus: los que apuntaste a mano (los de antes de
  // la web). Cuentan como jugados y terminados, además de ganados. Los de Versus que ganas
  // también se copian ahí: esos ya están en «lockes» y no se cuentan dos veces.
  const deVersus = new Set(lockes.map((locke) => locke.id));
  const apuntados = (perfil.ganados || []).filter((ganado) => !deVersus.has(ganado.id));
  const misVidasEn = (ganado) => {
    const yoEn = (ganado.participantes || []).find((p) => soyYo(p, yo, perfil));
    return yoEn && typeof yoEn.vidas === "number" ? yoEn.vidas : null;
  };

  // Los que un amigo ha apuntado en su palmarés contigo de participante: también los has
  // jugado y terminado tú, aunque no los ganaras (cada uno una vez)
  const vistos = new Set([...deVersus, ...apuntados.map((ganado) => ganado.id)]);
  const participados = [];
  // Los que jugaste y no ganaste, ya apuntados en tu perfil (de la web, a mano o de un amigo)
  for (const perdido of perfil.perdidos || []) {
    if (vistos.has(perdido.id)) continue;
    vistos.add(perdido.id);
    participados.push(perdido);
  }
  for (const otro of (perfilesDeAmigos() || new Map()).values()) {
    for (const ganado of (otro && otro.ganados) || []) {
      if (vistos.has(ganado.id) || !(ganado.participantes || []).some((p) => soyYo(p, yo, perfil))) continue;
      vistos.add(ganado.id);
      participados.push(ganado);
    }
  }
  const deOtros = [...apuntados, ...participados];
  // Las regiones en las que te has pasado un locke: los que tienen marcada tu ROM, los terminados sin quedar eliminado y
  // los apuntados (ganados, o sin acabar a cero)
  const pasados = [
    ...lockes.filter((locke) => (locke.rom || {})[yo] || (locke.estado === "cerrado" && estadoDe(locke, yo) === "aceptado" && !estaEliminado(locke, yo))),
    ...apuntados,
    ...participados.filter((jugado) => apuntadoIlimitado(jugado) || misVidasEn(jugado) !== 0)
  ];
  const regiones = new Set(pasados.map(regionDe).filter(Boolean));

  const equipos = (leer("poketeams-equipos-v1", []) || []).filter((equipo) => Array.isArray(equipo.pokemon));
  // Las partidas vinculadas a tus lockes cuentan como los equipos: su equipo es uno más, y lo de las cajas también es tuyo
  const partidas = partidasVinculadas(pokedex);
  const equiposTuyos = [...equipos, ...partidas.map((partida) => ({ pokemon: partida.equipo })).filter((equipo) => equipo.pokemon.length)];
  const muertos = lockes.flatMap(muertosDe);
  const deRegistro = registrados(muertos);
  const rutasTodas = ((leer("poketeams-rutas-propias-v1", null) || {}).listas) || [];
  const capsTodos = ((leer("poketeams-levelcaps-propios-v1", null) || {}).listas) || [];
  // Qué se capturó en cada lugar: { idJuego: { lugar: captura } } (rutas/capturas.js)
  const capturas = leer("poketeams-capturas-v1", {}) || {};
  const ruletas = ((leer("poketeams-ruletas-v1", null) || {}).ruletas) || [];
  // Equipos en grupos de «Mis equipos» (los de grupos que existen)
  const grupos = new Set((leer("poketeams-grupos-v1", []) || []).map((grupo) => grupo.id));
  const enGrupos = equipos.filter((equipo) => grupos.has(equipo.grupo));

  return {
    ...deJuegos,
    yo,
    perfil,
    lockes,
    terminados,
    mios,
    muertosDe,
    jugadoresDe,
    // Los demás que juegan contigo un locke (los que han aceptado)
    rivalesDe: (locke) => (locke.jugadores || []).filter((uid) => uid !== yo && estadoDe(locke, uid) === "aceptado"),
    vidasDe: (locke) => (locke.vidas || {})[yo] || 0,
    apuntados,
    participados,
    // Equipos finales apuntados: en tus lockes (salón) y en los de amigos en los que sales
    equiposFinales: (perfil.salon || []).length + Object.values(perfil.equiposAjenos || {}).filter(Boolean).length,
    misVidasEn,
    jugados: lockes.length + deOtros.length,
    regiones,
    masJugadores: Math.max(0, ...lockes.map(jugadoresDe), ...deOtros.map((ganado) => (ganado.participantes || []).length)),
    muertos,
    ganados: (perfil.ganados || []).length,
    victorias: lockes.reduce((suma, locke) => suma + victoriasDe(locke, yo), 0),
    // Combates en los que has apuntado con qué equipo jugaste
    combatesConEquipo: lockes.reduce((suma, locke) => suma + Object.keys(((locke.equipos || {})[yo]) || {}).length, 0),
    equiposEnGrupos: enGrupos.length,
    gruposConEquipos: new Set(enGrupos.map((equipo) => equipo.grupo)).size,
    amigos: yo ? amigosAceptados().length : 0,
    equipos,
    equiposTuyos, // los guardados y los de tus partidas
    equiposDeSeis: equiposTuyos.filter((equipo) => equipo.pokemon.length === 6),
    pokemonGuardados: equipos.flatMap((equipo) => equipo.pokemon),
    pokemonTuyos: [...equipos.flatMap((equipo) => equipo.pokemon), ...partidas.flatMap((partida) => partida.pokemon)],
    especiesPorTipo: especiesPorTipo(equipos, partidas, deRegistro, pokedex),
    registrados: deRegistro,
    normas: conjuntos(),
    rutasPropias: rutasTodas.filter((lista) => !lista.recibido),
    capsPropios: capsTodos.filter((lista) => !lista.recibido),
    multiplicadores: leer("poketeams-levelcaps-multiplicador-v1", {}) || {},
    // Las «sin captura» (rutas/capturas.js) no cuentan
    capturasApuntadas: Object.values(capturas).reduce((suma, delJuego) => suma + Object.values(delJuego || {}).filter((captura) => captura && !captura.fallada).length, 0),
    ruletas,
    partidas, // las vinculadas ahora mismo a tus lockes (ver partidasVinculadas)
    ajustes: leer(CLAVE_AJUSTES, {}) || {},
    contadores: contadores(),
    ...progresoRutas(LUGARES, rutasTodas),
    ...progresoCaps(datosCaps, capsTodos)
  };
}

// Las filas de la Pokédex (js/pokedex/datos.js), por su clave: de ahí salen los tipos y si uno es legendario. Sin
// ellas (sin red la primera vez), un mapa vacío: los logros que las miran esperan a la próxima.
async function filasDePokedex() {
  try {
    const { cargarPokedex } = await import("../pokedex/datos.js");
    return new Map((await cargarPokedex()).map((fila) => [fila.clave, fila]));
  } catch (error) {
    console.error(error);
    return new Map();
  }
}

// Las partidas vinculadas a tus lockes (js/partida/partidas.js), con lo que miran los logros:
// { juego, medallas (cuántas), equipo, pokemon (el equipo y las cajas) }. Sin huevos ni los que has creado tú en la
// web. Cada lectura de la partida la guarda otra vez (y eso vuelve a mirar los logros): lo nuevo se va sumando solo.
function partidasVinculadas(pokedex) {
  return Object.values(leer("poketeams-partidas-v1", {}) || {}).filter(Boolean).map((partida) => {
    const creados = new Set(partida.creados || []);
    const suyos = (lista) => (lista || []).filter((p) => p && p.id && !p.huevo && !creados.has(p.llave)).map((p) => {
      const fila = pokedex.get(p.idForma) || pokedex.get(p.id) || {};
      return { ...p, forma: p.idForma && p.idForma !== p.id ? p.idForma : "", tipos: fila.tipos || [], clase: (pokedex.get(p.id) || {}).clase || "" };
    });
    const equipo = suyos(partida.equipo);
    return {
      juego: partida.juego,
      medallas: (partida.medallas || []).filter(Boolean).length,
      equipo,
      pokemon: [...equipo, ...(partida.cajas || []).flatMap((caja) => suyos(caja && caja.pokemon))]
    };
  });
}

// tipo -> especies distintas (su número) de ese tipo que has tenido: en tus equipos y partidas de ahora (con los
// tipos de su forma) y todas las registradas (con los de la especie)
function especiesPorTipo(equipos, partidas, registradas, pokedex) {
  const porTipo = new Map();
  const apuntar = (numero, tipos) => {
    for (const tipo of tipos || []) {
      if (!porTipo.has(tipo)) porTipo.set(tipo, new Set());
      porTipo.get(tipo).add(numero);
    }
  };
  for (const p of [...equipos, ...partidas].flatMap((cada) => cada.pokemon)) if (p && p.id) apuntar(p.id, p.tipos);
  for (const numero of registradas) apuntar(numero, (pokedex.get(numero) || {}).tipos);
  return porTipo;
}

// Lugares marcados en total, en cuántos juegos hay alguno, y en cuántos están todos (de 10
// lugares para arriba, para que unas rutas propias de dos lugares no valgan)
function progresoRutas(LUGARES, rutasTodas) {
  const marcadas = leer("poketeams-rutas-v2", {}) || {};
  let lugaresMarcados = 0;
  let juegosConRutas = 0;
  let juegosConTodasLasRutas = 0;

  // (con varios lockes abiertos del mismo juego, cada uno va en «idJuego@idLocke»: ver js/comun/lockes.js)
  for (const [llave, claves] of Object.entries(marcadas)) {
    const idJuego = llave.split("@")[0];
    lugaresMarcados += (claves || []).length;
    if ((claves || []).length) juegosConRutas++;
    const textos = new Set((claves || []).map((clave) => clave.slice(clave.indexOf(":") + 1)));

    let lugares = [];
    const deLaWeb = LUGARES[idJuego];
    if (deLaWeb) {
      const apartados = deLaWeb.apartados || ["rutas", "ciudades", "postgame", "eventos"].map((clave) => ({ clave }));
      lugares = apartados.flatMap(({ clave }) => deLaWeb[clave] || []);
    } else {
      const propia = rutasTodas.find((lista) => lista.id === idJuego);
      if (propia) lugares = (propia.secciones || []).flatMap((seccion) => seccion.lugares || []);
    }
    if (lugares.length >= 10 && lugares.every((lugar) => textos.has(lugar))) juegosConTodasLasRutas++;
  }
  return { lugaresMarcados, juegosConRutas, juegosConTodasLasRutas };
}

// Combates superados en total, campeones superados y juegos con todos superados (de 8
// combates para arriba). Las claves son las de js/levelcaps/index.js (claveCombate).
function progresoCaps({ combatesDelJuego, kantoEnCaps }, capsTodos) {
  const superados = leer("poketeams-levelcaps-v2", {}) || {};
  let combatesSuperados = 0;
  let campeonesSuperados = 0;
  let juegosConTodosLosCombates = 0;

  for (const [llave, claves] of Object.entries(superados)) {
    const idJuego = llave.split("@")[0];
    const hechos = new Set(claves || []);
    combatesSuperados += hechos.size;

    const propio = capsTodos.find((lista) => lista.id === idJuego);
    const combates = (propio ? propio.combates : combatesDelJuego(idJuego, hechos, { conKanto: kantoEnCaps() })) || [];
    const clave = (c) => c.id || `${c.etiqueta}|${c.nombre}|${c.lugar || ""}`;

    if (combates.some((c) => c.tipo === "campeon" && hechos.has(clave(c)))) campeonesSuperados++;
    const principales = combates.filter((c) => !c.seccion && (c.etiqueta || c.nombre));
    if (principales.length >= 8 && principales.every((c) => hechos.has(clave(c)))) juegosConTodosLosCombates++;
  }
  return { combatesSuperados, campeonesSuperados, juegosConTodosLosCombates };
}

// Cada logro con lo que lleva: { logro, valor, meta, conseguido (fecha o null) }.
// tengo: los que ya están apuntados en el perfil ({ id: fecha }).
export async function progreso(tengo = (miPerfil() || {}).logros || {}) {
  const ctx = await contexto();
  const filas = LOGROS.filter((logro) => !DE_LOGROS.has(logro.id)).map((logro) => fila(logro, ctx, tengo));
  ctx.conseguidos = filas.filter(hecho).length;

  // Los de logros, de menos a más: cada uno que se cumple cuenta ya para el siguiente
  const deLogros = LOGROS.filter((logro) => DE_LOGROS.has(logro.id)).sort((uno, otro) => metaDe(uno) - metaDe(otro));
  for (const logro of deLogros) {
    const suya = fila(logro, ctx, tengo);
    filas.push(suya);
    if (hecho(suya)) ctx.conseguidos++;
  }
  return filas;
}

const hecho = (cada) => Boolean(cada.conseguido) || cada.valor >= cada.meta;

function fila(logro, ctx, tengo) {
  let valor = 0;
  try {
    valor = Number(logro.valor(ctx)) || 0;
  } catch (error) {
    console.error(`No se ha podido mirar el logro ${logro.id}`, error);
  }
  return { logro, valor, meta: metaDe(logro), conseguido: tengo[logro.id] || null };
}

// ---------- Apuntar los nuevos ----------

const ESPERA = 1500; // ms tras el último cambio (para no mirar diez veces seguidas)
let temporizador = null;
let revisando = false;
let otraVez = false;

// Los combates, los juegos con amigos y los torneos que han terminado, cada uno una sola vez (y así siguen contando
// aunque luego se borren). Con import dinámico: no se cargan hasta que hacen falta y no se forma un ciclo.
async function contarTerminados(yo) {
  await apuntarDeAntes(yo);
  const [{ misLuchas }, { partidasJuntos }, { misTorneos }] =
    await Promise.all([import("./luchas.js"), import("./juntos.js"), import("./torneos.js")]);
  const acabados = (lista) => lista.filter((cada) => cada.estado === "fin" && (cada.jugadores || []).includes(yo));

  contarUnaVez("luchas", acabados(misLuchas()), (lucha) => [
    "luchas",
    lucha.ganador === yo && "luchas-ganadas",
    lucha.ganador === yo && lucha.apuesta > 0 && "luchas-apuesta",
    /^gen\d+doubles/.test(lucha.formato || "") && "luchas-dobles"
  ]);
  contarUnaVez("juntos", acabados(partidasJuntos()), (partida) => [
    "juntos", `juntos-${partida.juego}`, partida.ganador === yo && "juntos-ganadas"
  ]);
  contarUnaVez("torneos", acabados(misTorneos()).filter((torneo) => (torneo.orden || []).includes(yo)), (torneo) => [
    "torneos", torneo.ganador === yo && "torneos-ganados"
  ]);
}

// Las partidas de «Jugar» y los overlays que ya tenías antes de que hubiera logros de eso
async function apuntarDeAntes(yo) {
  if (!contadores()["jugar-partida"]) {
    const { listaDePartidas } = await import("../jugar/partidas.js");
    if ((await listaDePartidas()).length) apuntarHecho("jugar-partida");
  }
  // (los overlays que recuerda este navegador: js/overlays/datos.js)
  if ((localStorage.getItem(`nuzthelocke-overlays-${yo}`) || "[]") !== "[]") apuntarHecho("overlay");
}

function escucharTerminados() {
  Promise.all([import("./luchas.js"), import("./juntos.js"), import("./torneos.js")])
    .then(([{ alCambiarLuchas }, { alCambiarJuntos }, { alCambiarTorneos }]) => {
      alCambiarLuchas(programar);
      alCambiarJuntos(programar);
      alCambiarTorneos(programar);
    })
    .catch((error) => console.error(error));
}

function programar() {
  clearTimeout(temporizador);
  temporizador = setTimeout(() => revisar().catch((error) => console.error("No se han podido mirar los logros", error)), ESPERA);
}

async function revisar() {
  if (revisando) {
    otraVez = true;
    return;
  }
  revisando = true;
  try {
    await cuandoEsteSincronizado(); // si no, se miraría lo del navegador antes de juntarlo con la cuenta
    const perfil = miPerfil();
    if (!usuarioActual() || !perfil) return;

    await contarTerminados(usuarioActual().uid);
    const tengo = perfil.logros || {};
    const nuevos = (await progreso(tengo)).filter((cada) => !cada.conseguido && hecho(cada)).map((cada) => cada.logro);
    if (nuevos.length) {
      const ahora = Date.now();
      await guardarMiPerfil(Object.fromEntries(nuevos.map((logro) => [`logros.${logro.id}`, ahora])));
    }
    const titulos = await titulosSinAvisar([...Object.keys(tengo), ...nuevos.map((logro) => logro.id)]);
    if (nuevos.length || titulos.length) anunciar(nuevos, titulos);
  } finally {
    revisando = false;
    if (otraVez) {
      otraVez = false;
      programar();
    }
  }
}

// Los títulos que dan los logros que tienes y que aún no te hemos enseñado: cada uno se avisa una sola vez (también si
// tenías el logro de antes de que diera título).
const CLAVE_TITULOS = "poketeams-titulos-avisados-v1";

async function titulosSinAvisar(conseguidos) {
  const { TITULOS } = await import("./fichas.js");
  const avisados = leer(CLAVE_TITULOS, []) || [];
  const nuevos = TITULOS.filter((titulo) => titulo.logro && conseguidos.includes(titulo.logro) && !avisados.includes(titulo.id));
  if (nuevos.length) escribir(CLAVE_TITULOS, [...avisados, ...nuevos.map((titulo) => titulo.id)]);
  return nuevos;
}

export function iniciarLogros() {
  alCambiarSesion(programar);
  escucharColeccionParaLogros();
  escucharTerminados();
  alCambiarMiPerfil(programar);
  alCambiarLockes(programar);
  alCambiarAmistades(programar);
  alCambiarPerfilesAmigos(programar); // sus palmarés: los lockes en los que sales tú
  alCambiar(programar); // equipos, rutas, normas, contadores...
}

// ---------- Aviso en pantalla ----------
//
// Abajo a la derecha, unos segundos. Si llegan muchos de golpe (la primera vez, con todo lo
// que ya habías hecho), uno solo que lo resume. Pulsándolo se abre «Logros».

let caja = null;

// Los de tipo, con el icono del tipo
export function insignia(logro, conseguido = true) {
  const dibujo = !conseguido
    ? icono("candado")
    : logro.tipo
      ? `<span class="icono icono-tipo-insignia" style="--icono: url(${urlIconoTipo(logro.tipo)})"></span>`
      : icono(logro.icono);
  return `<span class="logro-insignia ${escaparHTML(logro.nivel)} ${conseguido ? "" : "bloqueado"}">${dibujo}</span>`;
}

// Una fanfarria cortita, de consola antigua, hecha por el navegador (sin archivos). Solo deja
// sonar después de que se haya tocado la página: por eso se prepara tras el primer clic o tecla. Un rato después, no en
// el mismo clic: abrir el sonido tarda hasta un cuarto de segundo, y el primer clic de cada visita se quedaba parado.
let audio = null;
let tocada = false;
const TOQUES = ["pointerdown", "keydown"];

function prepararAudio() {
  const Contexto = window.AudioContext || window.webkitAudioContext;
  if (!audio && Contexto) audio = new Contexto();
}

function alTocar() {
  if (!tocada) {
    tocada = true;
    setTimeout(() => ("requestIdleCallback" in window ? requestIdleCallback(prepararAudio) : prepararAudio()), 1500);
  } else if (audio && audio.state === "running") {
    for (const evento of TOQUES) removeEventListener(evento, alTocar, true);
  } else if (audio) audio.resume().catch(() => {}); // (Safari solo lo deja arrancar dentro de un clic: el siguiente)
}
for (const evento of TOQUES) addEventListener(evento, alTocar, true);

function sonar() {
  if (tocada) prepararAudio(); // (si el logro llega antes que el rato)
  if (!audio) return;
  if (audio.state === "suspended") audio.resume().catch(() => {});
  const inicio = audio.currentTime + 0.03;
  const notas = [[784, 0], [1047, 0.09], [1319, 0.18], [1568, 0.27]]; // sol, do, mi, sol
  notas.forEach(([frecuencia, cuando], i) => {
    const t = inicio + cuando;
    const dura = i === notas.length - 1 ? 0.5 : 0.12;
    const onda = audio.createOscillator();
    const volumen = audio.createGain();
    onda.type = "square";
    onda.frequency.value = frecuencia;
    volumen.gain.setValueAtTime(0.0001, t);
    volumen.gain.exponentialRampToValueAtTime(0.05, t + 0.01);
    volumen.gain.exponentialRampToValueAtTime(0.0001, t + dura);
    onda.connect(volumen).connect(audio.destination);
    onda.start(t);
    onda.stop(t + dura + 0.02);
  });
}

async function irALogros() {
  const { irA } = await import("../navegacion.js");
  irA("logros");
}

// logros: los nuevos. titulos: los títulos que se han ganado con ellos; cada uno lleva su propio aviso, con su plaquita
// y «Ponérmelo» (su logro no se repite en otro)
async function anunciar(logros, titulos = []) {
  const { claseTitulo } = await import("./fichas.js");
  try {
    sonar();
  } catch (error) {
    console.error(error);
  }
  if (!caja) {
    caja = document.createElement("div");
    caja.className = "avisos-logro";
    document.body.appendChild(caja);
  }

  const conTitulo = titulos.length > 3 ? [] : titulos;
  const sueltos = logros.filter((logro) => !conTitulo.some((titulo) => titulo.logro === logro.id));
  const deTitulos = titulos.length > 3
    ? [{ dura: 9000, html: `${insignia({ nivel: "platino", icono: "trofeo" })}<span><small>${t("¡Títulos conseguidos!")}</small><strong>${t("{n} títulos nuevos", { n: titulos.length })}</strong></span>` }]
    : conTitulo.map((titulo) => {
        const suyo = LOGROS.find((logro) => logro.id === titulo.logro);
        return {
          dura: 12000,
          titulo,
          html: `${insignia(suyo)}<span><small>${t("¡Título conseguido!")}</small><strong>${escaparHTML(suyo.nombre)}</strong></span>
            <span class="aviso-titulo"><span class="perfil-titulo ${claseTitulo(titulo)}">${escaparHTML(titulo.nombre)}</span><button class="aviso-poner">${t("Ponérmelo")}</button></span>`
        };
      });
  const avisos = [
    ...(sueltos.length > 3
      ? [{ html: `${insignia({ nivel: "oro", icono: "trofeo" })}<span><small>${t("¡Logros conseguidos!")}</small><strong>${t("{n} logros nuevos", { n: sueltos.length })}</strong></span>` }]
      : sueltos.map((logro) => ({ html: `${insignia(logro)}<span><small>${t("¡Logro conseguido!")}</small><strong>${escaparHTML(logro.nombre)}</strong></span>` }))),
    ...deTitulos
  ];

  avisos.forEach(({ html, titulo, dura = 5000 }, i) => {
    const aviso = document.createElement("div");
    aviso.className = `aviso-logro ${titulo ? "con-titulo" : ""}`;
    aviso.setAttribute("role", "button");
    aviso.tabIndex = 0;
    aviso.innerHTML = html;
    const pulsar = async (e) => {
      const poner = e.target.closest(".aviso-poner");
      if (!poner) {
        aviso.remove();
        return irALogros();
      }
      poner.disabled = true;
      try {
        await guardarMiPerfil({ titulo: titulo.id });
        poner.textContent = t("Puesto");
        setTimeout(() => aviso.classList.add("saliendo"), 1200);
        setTimeout(() => aviso.remove(), 1800);
      } catch (error) {
        console.error(error);
        poner.disabled = false;
      }
      return undefined;
    };
    aviso.addEventListener("click", pulsar);
    aviso.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && e.target === aviso) pulsar(e);
    });
    setTimeout(() => caja.appendChild(aviso), i * 400);
    setTimeout(() => aviso.classList.add("saliendo"), dura + i * 400);
    setTimeout(() => aviso.remove(), dura + 600 + i * 400);
  });
}
