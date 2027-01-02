// Lo que comparten los juegos de «Juegos»: las especies con lo que hace falta para las pistas,
// el Pokémon del día, lo que llevas jugado hoy y el final de cada reto (sus Pokédólares).
//
// Lo jugado hoy se guarda en el navegador (no se sube: la jugada de verdad está en Firestore
// al terminar, ver js/comun/fichas.js):
//
//   localStorage «poketeams-juegos-v1»:
//     { dia, cuenta, silueta: { intentos: [numero], fin, acierto, fichas, bono }, pistas: {...},
//       eficaz: {...}, masomenos: {...} }
//   (de otro día o de otra cuenta, no vale y se empieza de cero).

import { leer, escribir } from "../comun/almacen.js";
import { sumarContador } from "../comun/contadores.js";
import { usuarioActual } from "../comun/nube.js";
import { cargarDatos, datos } from "../comun/datos.js";
import { cargarPokedex } from "../pokedex/datos.js";
import { hoy, azarDelDia, guardarJugada, jugadaDeHoy } from "../comun/fichas.js";
import { t } from "../comun/idioma.js";
import { icono } from "../comun/iconos.js";

const CLAVE = "poketeams-juegos-v1";
const URL_FAMILIAS = new URL("../../datos/familias.json", import.meta.url);
const ULTIMA_ESPECIE = 1025;

export const CLASES = {
  "": t("Normal"),
  bebe: t("Bebé"),
  legendario: t("Legendario"),
  singular: t("Singular")
};

// ---------- Especies ----------
//
// Una por especie (su forma normal), con el nombre en los dos idiomas (para buscar) y:
// { id, es, en, buscar, tipos, gen, total, bases, clase, etapa }. bases: [PS, At, Def, AtEsp,
// DefEsp, Vel]. etapa: 1 la que no viene de
// ninguna, 2 su evolución, 3 la siguiente (datos/familias.json: { especie: de la que viene }).

let especies = null;
let deQuienViene = {}; // datos/familias.json, cuando ha llegado

// { especie: especie de la que viene } (para «¿En qué evoluciona?»). Vacío hasta cargarEspecies().
export function familias() {
  return deQuienViene;
}

export function cargarEspecies() {
  especies ??= (async () => {
    const [tabla, familias] = await Promise.all([
      cargarPokedex(),
      fetch(URL_FAMILIAS).then((respuesta) => respuesta.json()).then((datos) => (deQuienViene = datos)),
      cargarDatos()
    ]);
    const nombres = new Map(datos.pokemon.map((especie) => [especie.id, especie]));
    const etapa = (numero) => {
      let cuantas = 1;
      for (let actual = numero; familias[actual] && cuantas < 4; actual = familias[actual]) cuantas++;
      return cuantas;
    };
    return tabla
      .filter((fila) => fila.forma === 0 && fila.numero <= ULTIMA_ESPECIE && nombres.has(fila.numero))
      .sort((una, otra) => una.numero - otra.numero)
      .map((fila) => ({
        ...nombres.get(fila.numero),
        tipos: fila.tipos,
        gen: fila.gen,
        total: fila.total,
        bases: fila.bases,
        retrato: fila.retrato, // su casilla en la hoja de retratos (js/pokedex/datos.js)
        clase: fila.clase || "",
        etapa: etapa(fila.numero)
      }));
  })();
  especies.catch(() => (especies = null)); // si falla, se reintenta
  return especies;
}

// El de hoy de ese juego: el mismo para todo el mundo
export function delDia(lista, juego) {
  const azar = azarDelDia(`${hoy()}|${juego}`);
  return lista[Math.floor(azar() * lista.length)];
}

// ---------- Lo jugado hoy ----------

function guardado() {
  const todo = leer(CLAVE, {}) || {};
  const cuenta = (usuarioActual() || {}).uid || "";
  return todo.dia === hoy() && todo.cuenta === cuenta ? todo : { dia: hoy(), cuenta };
}

export function estadoDe(juego) {
  return guardado()[juego] || { intentos: [] };
}

export function guardarEstado(juego, estado) {
  escribir(CLAVE, { ...guardado(), [juego]: estado });
  // Para las tarjetas de los retos (js/juegos/index.js)
  document.dispatchEvent(new CustomEvent("reto-cambiado", { detail: juego }));
}

// Lo que se guarda solo aquí (cómo va el apunte de los Pokédólares) y no hace falta para ver los
// resultados en otro dispositivo
const SOLO_AQUI = ["fin", "fichas", "bono", "error", "reintentado", "otroSitio", "juego", "puntos"];
const MAX_DETALLE = 4000; // el tope de las reglas (firestore.rules, «jugadas»)

// Lo jugado, en JSON, para apuntarlo con la jugada (o nada, si no cabe)
function detalleDe(estado) {
  const copia = Object.fromEntries(Object.entries(estado).filter(([clave]) => !SOLO_AQUI.includes(clave)));
  const texto = JSON.stringify(copia);
  return texto.length <= MAX_DETALLE ? texto : "";
}

// Si ya lo jugaste hoy en otro dispositivo (con esta cuenta), lo da por terminado aquí también. Si la
// jugada trae lo jugado (detalle), se ven los resultados como allí; si no (las de antes), solo el aviso.
export async function mirarSiYaJugado(juego, estado) {
  if (estado.fin || !usuarioActual()) return false;
  const jugada = await jugadaDeHoy(juego);
  if (!jugada) return false;
  let detalle = null;
  try {
    detalle = jugada.detalle ? JSON.parse(jugada.detalle) : null;
  } catch {
    detalle = null;
  }
  if (detalle && typeof detalle === "object" && !Array.isArray(detalle)) {
    Object.assign(estado, detalle, { fin: true, acierto: jugada.acierto, fichas: jugada.puntos, juego });
    delete estado.otroSitio;
  } else {
    Object.assign(estado, { fin: true, acierto: jugada.acierto, fichas: jugada.puntos, otroSitio: true });
  }
  guardarEstado(juego, estado);
  return true;
}

// Los retos, en el orden de la cartilla. «maximo»: los Pokédólares que da como mucho (sin la racha)
export const RETOS = [
  { id: "silueta", nombre: t("¿Quién es ese Pokémon?"), icono: "lupa", maximo: 120 },
  { id: "pistas", nombre: t("Adivínalo"), icono: "pokedex", maximo: 100 },
  { id: "eficaz", nombre: t("Supereficaz"), icono: "rayo", maximo: 100 },
  { id: "masomenos", nombre: t("¿Más o menos?"), icono: "estadisticas", maximo: 100 },
  { id: "grito", nombre: t("¿De quién es este grito?"), icono: "campana", maximo: 90 },
  { id: "evolucion", nombre: t("¿En qué evoluciona?"), icono: "intercambiar", maximo: 96 },
  { id: "tipos", nombre: t("¿De qué tipo es?"), icono: "etiqueta", maximo: 96 },
  { id: "intruso", nombre: t("El intruso"), icono: "cuadricula", maximo: 100 },
  { id: "region", nombre: t("¿De qué región es?"), icono: "mapa", maximo: 96 },
  { id: "locke", nombre: t("Locke del día"), icono: "espadas", maximo: 120 }
];

// Para los logros (js/comun/logros.js, los de «Retos»): retos terminados, los acertados del todo
// (acierto) y los perfectos de cada juego (perfecto; si el juego no dice otra cosa, el acierto), y
// los días con todos los retos hechos
export const TODOS_LOS_RETOS = ["silueta", "pistas", "eficaz", "masomenos", "locke", "grito", "evolucion", "tipos", "intruso", "region"];

function contarParaLogros(juego, estado) {
  sumarContador("retos");
  if (estado.acierto) sumarContador(`acierto-${juego}`);
  if (estado.perfecto ?? estado.acierto) sumarContador(`perfecto-${juego}`);
  if (TODOS_LOS_RETOS.every((cada) => estadoDe(cada).fin)) sumarContador("dias-completos");
}

// Reto terminado: se apunta y, con sesión, se suman sus Pokédólares. resumen: { marca, cuadros }, lo que sale de él en
// la imagen de «Compartir resultados» (./compartir.js); va con lo jugado, así que también está en otro dispositivo
export async function terminar(juego, estado, puntos, resumen = null) {
  Object.assign(estado, { fin: true, juego, puntos }); // juego y puntos: por si hay que reintentarlo
  if (resumen) estado.resumen = resumen;
  guardarEstado(juego, estado);
  contarParaLogros(juego, estado);
  if (!usuarioActual()) return;
  await apuntar(juego, estado);
}

async function apuntar(juego, estado) {
  try {
    const resultado = await guardarJugada(juego, {
      puntos: estado.puntos || 0,
      intentos: (estado.intentos || []).length,
      acierto: Boolean(estado.acierto),
      detalle: detalleDe(estado)
    });
    if (resultado) {
      Object.assign(estado, { fichas: resultado.puntos, bono: resultado.bono });
      delete estado.error;
    } else estado.error = true; // con sesión pero sin el perfil cargado
  } catch (error) {
    // Si sale «permission-denied», lo normal es que falte publicar las reglas de firestore.rules.
    // Puede que sí se apuntara y solo fallase la respuesta (sin conexión a medias): si la jugada
    // ya está, vale la de Firestore (las reglas no dejan apuntarla dos veces).
    const jugada = await jugadaDeHoy(juego).catch(() => null);
    if (jugada) {
      Object.assign(estado, { fichas: jugada.puntos, bono: 0 });
      delete estado.error;
    } else {
      console.error("No se ha podido apuntar la jugada", error);
      estado.error = true;
    }
  }
  guardarEstado(juego, estado);
}

// «Apuntarlos otra vez» (en el aviso de error de plantillaFin): NO vuelve a jugar el reto; se
// intenta apuntar otra vez la misma puntuación. Al acabar, la sección vuelve a pintar el reto
// (js/juegos/index.js); si vuelve a fallar, se dice (reintentado).
document.addEventListener("click", async (e) => {
  const boton = e.target.closest(".juego-reintentar");
  if (!boton || !usuarioActual()) return;
  boton.disabled = true;
  const juego = boton.dataset.juego;
  const estado = estadoDe(juego);
  await apuntar(juego, estado);
  if (estado.error) {
    estado.reintentado = true;
    guardarEstado(juego, estado);
  }
  document.dispatchEvent(new CustomEvent("reto-repintar"));
});

// El título del final en los de adivinar un Pokémon
export function tituloAdivinar(estado, solucion) {
  return estado.acierto ? t("¡Correcto! Era {nombre}.", { nombre: solucion }) : t("Era {nombre}.", { nombre: solucion });
}

// Lo de debajo del reto terminado: el título (ya escapado) y cuántos Pokédólares ha dado (o por qué no)
// Para animar el final solo la primera vez que sale (se vuelve a pintar al llegar los Pokédólares)
const finesVistos = new WeakSet();
const fichasVistas = new WeakSet();

// El sello «¡Correcto!» / «¡Fallaste!» que sale encima al responder (test, tipos)
export function plantillaVeredicto(bien) {
  return `<span class="juego-veredicto ${bien ? "bien" : "mal"}">${icono(bien ? "visto" : "aspa")} ${bien ? t("¡Correcto!") : t("¡Fallaste!")}</span>`;
}

export function plantillaFin(estado, titulo) {
  const entra = !finesVistos.has(estado);
  finesVistos.add(estado);
  const llegan = estado.fichas != null && !estado.otroSitio && !fichasVistas.has(estado);
  if (estado.fichas != null) fichasVistas.add(estado);
  let fichas = "";
  if (estado.otroSitio) fichas = t("Ya lo jugaste hoy en otro sitio: {n} Pokédólares.", { n: estado.fichas || 0 });
  else if (estado.error) {
    const aviso = estado.reintentado
      ? t("Siguen sin poder apuntarse. Prueba más tarde: tu resultado no se pierde.")
      : t("El reto ya cuenta, pero no se han podido apuntar los Pokédólares.");
    fichas = `${aviso}
      ${estado.juego ? `<button class="juego-reintentar" data-juego="${estado.juego}">${t("Apuntarlos otra vez")}</button>` : ""}`;
  }
  else if (!usuarioActual()) fichas = t("Inicia sesión antes de jugar para ganar Pokédólares.");
  else if (estado.fichas == null) fichas = t("Apuntando tus Pokédólares...");
  else {
    fichas = estado.bono
      ? t("+{n} Pokédólares ({bono} por la racha)", { n: estado.fichas, bono: estado.bono })
      : t("+{n} Pokédólares", { n: estado.fichas });
  }
  return `
    <div class="juego-fin ${estado.acierto ? "acierto" : "fallo"} ${entra ? "entra" : ""}">
      <strong>${titulo}</strong>
      ${fichas ? `<span class="juego-fin-fichas ${llegan ? "llega" : ""}"><span class="ficha-moneda"></span>${fichas}</span>` : ""}
      <small>${t("Mañana, otro reto.")}</small>
    </div>`;
}
