// Pestaña «Intercambio» de la ventana «Partida» (js/versus/partida.js): el intercambio prodigioso. Das un Pokémon del
// equipo o de las cajas y en su sitio aparece otro al azar, del mismo nivel y con el objeto que llevaba el tuyo. Qué
// puede salir se elige (cualquiera, uno de su nivel, de primera etapa o de fuerza parecida) y lo calcula
// ./sorteo-intercambio.js; si el locke lleva monotipo o la norma de repetidos, se respetan solas. Los IVs y la naturaleza
// van siempre al azar; la habilidad y los ataques, si se pide (./azar-intercambio.js): de serie, sí en los lockes que los
// llevan al azar. Los dibujos de la escena, cosidos, en ./dibujos-intercambio.js.
//
// A diferencia de lo demás de la ventana, se guarda EN EL MOMENTO (con su copia de seguridad): si esperase al
// «Guardar» del final, bastaría con descartar los cambios para volver a tirar hasta que saliera el que se quiere.
// Mientras dura (intercambiando), la ventana no se repinta ni se cierra: pulsando la animación se salta al final.

import { icono } from "../comun/iconos.js";
import { escaparHTML } from "../comun/utilidades.js";
import { iconoTipo, coloresTipo, tiposEs, tiposEnGeneracion } from "../comun/tipos.js";
import { imagenConRespaldo, urlsArte, urlsRetrato, precargarImagen } from "../comun/imagenes.js";
import { caraDePokemon } from "../comun/elegir-equipo.js";
import { estadoGuardado, guardarEstado } from "../comun/recordar.js";
import { generacionDeJuego } from "../comun/juegos.js";
import { lockePorId } from "../comun/lockes.js";
import { usuarioActual } from "../comun/nube.js";
import { leerRandomizados, nivelesDelLocke } from "../comun/randomizados.js";
import { NOMBRE_GENERO, ICONO_GENERO } from "../comun/pokemon.js";
import { t, enIngles, delJuego, nombre as nombreEnIdioma } from "../comun/idioma.js";
import { completarReglas } from "../randomizer/reglas.js";
import { cargarPokedex, nombreDeFila } from "../pokedex/datos.js";
import { NATURALEZAS, STATS } from "../equipos/entreno.js";
import { tipoDelEquipo, MONOTIPO_LIBRE } from "../partida/arbitro.js";
import { cajasMuertosDe } from "../partida/partidas.js";
import { mirar, poner, llaveDe } from "../partida/huecos.js";
import { fuenteDe, lockeDeLaPartida, pedirPermiso } from "../partida/vinculo.js";
import {
  prepararDatos, hastaLimite, formasParaSorteo, datosEspecie, ataquesDeNivel, generoAlAzar, cargarInfoAtaque, infoAtaques, ataque, habilidad, objeto,
  nombreObjeto, nombreEspecie, nombreHuevo, cambiarHuecos, comprobarSitio, hayCambios, partidaDeTrabajo, guardarCambios, descartarCambios,
  leerPartidaSuelta
} from "./editor-comun.js";
import { MODOS, prepararSorteo, candidatos, cuantasEspecies, sortear } from "./sorteo-intercambio.js";
import { habilidadPorEspecie, habilidadesPosibles, ataquesPosibles, cuatroAtaques } from "./azar-intercambio.js";
import { HILOS, MUNDO, BOLA, LUZ } from "./dibujos-intercambio.js";

// De cada modo: cómo se llama, su icono y qué hace
const TEXTOS = {
  cualquiera: [t("intercambio|Cualquiera"), "dados", t("Cualquier Pokémon que haya en el juego.")],
  nivel: [t("Etapa acorde"), "potencial", t("Con la evolución que tendría a ese nivel: al 20, un Ivysaur; ni Bulbasaur ni Venusaur.")],
  primera: [t("Primera etapa"), "huevo", t("El primero de su línea, con toda la evolución por delante.")],
  fuerza: [t("Fuerza similar"), "espadas", t("Uno que en estadísticas base suma más o menos lo mismo.")]
};
const SHINY = 1 / 100; // bastante más que en los juegos, que para eso es un intercambio prodigioso
const OCULTA = 1 / 8; // con la habilidad oculta, donde la haya
const PLACAJE = 33;

// habilidad y ataques: si van al azar, [en un locke que no los lleva al azar, en uno que sí]. Lo que se cambie se recuerda en
// cada caso por separado: así, tocarlo en un randomlocke no lo cambia en los demás
const DE_SERIE = { modo: "cualquiera", legendarios: false, habilidad: [false, true], ataques: [false, true] };
const opciones = { ...DE_SERIE, ...estadoGuardado("intercambio", DE_SERIE) };
if (!MODOS.includes(opciones.modo)) opciones.modo = DE_SERIE.modo;

// Si eso («habilidad» o «ataques») va al azar con lo elegido
const alAzarEn = (cosa) => Boolean(contexto[cosa].length && opciones[cosa][Number(contexto.random[cosa])]);

// fase: "elegir", "cambiando" o "hecho". sitio: el del que se da («e2», «c4-17»). llegado: el que ha salido
const alPrincipio = (id = null) => ({ id, fase: "elegir", sitio: "", llegado: null, error: "" });
let estado = alPrincipio();
let partida = null; // la de la ventana, como se ve
let contexto = null; // lo del juego y del locke (prepararContexto)
let pintada = 0; // la última vez que se ha pedido pintar (si llega otra mientras se carga, la de antes no pinta)

export function intercambiando() {
  return estado.fase === "cambiando";
}

// Se ha pasado a otra pestaña: lo que estuviera cargando ya no se pinta, y al volver se empieza de cero
export function dejarIntercambio() {
  pintada++;
  estado = alPrincipio();
}

// Se ha cerrado la ventana: además, la próxima vez se vuelve a leer lo del locke
export function olvidarIntercambio() {
  dejarIntercambio();
  partida = null;
  contexto = null;
}

// ---------- Lo que hay en el juego y lo que manda el locke ----------

const pedir = (ruta) => fetch(new URL(ruta, import.meta.url)).then((r) => (r.ok ? r.json() : Promise.reject(new Error(ruta))));
let lineas = null; // promesa de [familias, { niveles }, { ataque: [tipo, clase] }]

function cargarLineas() {
  if (!lineas) {
    lineas = Promise.all([pedir("../../datos/familias.json"), pedir("../../datos/niveles-evolucion.json"), pedir("../../datos/tipos-ataques.json")]);
    lineas.catch(() => (lineas = null)); // si falla, se reintenta
  }
  return lineas;
}

const suma = (numeros) => numeros.reduce((total, n) => total + n, 0);

async function prepararContexto(id, juego) {
  const locke = lockePorId(lockeDeLaPartida(id)) || null;
  const usuario = usuarioActual();
  const conRom = Boolean(locke && locke.randomizer && usuario);
  const [pokedex, [familias, { niveles }, clases], , rom, ataquesRom] = await Promise.all([
    cargarPokedex(),
    cargarLineas(),
    prepararDatos(),
    // De tu ROM randomizada: los tipos y las estadísticas de cada uno, y los ataques que aprende
    conRom ? leerRandomizados(locke.id, usuario.uid).catch(() => null) : null,
    conRom ? nivelesDelLocke(locke.id).catch(() => null) : null
  ]);

  const gen = generacionDeJuego(juego);
  const normales = new Map(pokedex.filter((fila) => fila.normal).map((fila) => [fila.numero, fila]));
  const porClave = new Map(pokedex.map((fila) => [fila.clave, fila]));
  const tiposAhi = (tipos, idForma) => tiposEnGeneracion((tipos || []).filter(Boolean), gen, idForma);
  const filas = [];
  for (const entrada of hastaLimite("pokemon", juego)) {
    // (los propios de Pokémon Añil no están en la Pokédex: lo suyo va en la lista de nombres)
    const fila = normales.get(entrada.id) || porClave.get(entrada.id) || entrada;
    const suyo = (rom && rom[entrada.id]) || {};
    const bases = suyo.stats || fila.bases;
    const tipos = suyo.tipos || tiposAhi(fila.tipos, 0);
    if (!bases || !tipos.length) continue;
    const clase = fila.clase || "";
    filas.push({ especie: entrada.id, forma: 0, idForma: 0, region: "", tipos, total: suma(bases), clase, nombre: nombreEnIdioma(entrada), formaPMD: 0 });
    for (const { forma, idForma, region, fila: suya } of formasParaSorteo(entrada.id, juego)) {
      filas.push({
        especie: entrada.id, forma, idForma, region, tipos: tiposAhi(suya.tipos, idForma), total: suma(suya.bases), clase,
        nombre: nombreDeFila(suya), formaPMD: suya.forma
      });
    }
  }

  const reglas = completarReglas(locke && locke.randomizer ? locke.randomizer.reglas : {});
  const random = { tipos: reglas.tipos.modo !== "no", habilidad: reglas.habilidades.modo !== "no", ataques: reglas.ataques.modo !== "no" };
  return {
    id, juego, locke, ataquesRom, random,
    // Con los tipos al azar y sin saber cómo quedaron en tu ROM, la norma de monotipo no se puede cumplir
    seSabenLosTipos: !random.tipos || Boolean(rom),
    // Lo que puede tocar si se piden al azar (la habilidad, vacía en los juegos que no la dejan cambiar)
    habilidad: await habilidadesPosibles(juego, reglas.habilidades.sinMalas),
    ataques: await ataquesPosibles(juego, reglas.ataques.sinMalos),
    haceDanio: (idAtaque) => (clases[idAtaque] ? clases[idAtaque][1] > 1 : ataque(idAtaque).clase !== "estado"),
    // (Royaleon y Cefireon, los de Añil, son evoluciones de Eevee, y ese archivo no lo sabe)
    sorteo: prepararSorteo({ filas, familias: { ...familias, 20001: 133, 20002: 133 }, niveles }),
    filas: new Map(filas.map((f) => [`${f.especie}|${f.idForma}`, f]))
  };
}

const filaDe = (p) => (p.idForma && contexto.filas.get(`${p.id}|${p.idForma}`)) || contexto.filas.get(`${p.id}|0`) || { tipos: [], total: 0 };
// (Arceus y Silvally, del tipo de su tabla o su disco)
const tiposDe = (p) => (p.imagenForma && p.showdown ? [p.showdown] : filaDe(p).tipos);

// ---------- Los que se pueden dar ----------

function sitioDe(texto) {
  if (texto.startsWith("e")) return { equipo: Number(texto.slice(1)) };
  const [caja, hueco] = texto.slice(1).split("-").map(Number);
  return { caja, hueco };
}

// [{ nombre, pokemon: [{ p, sitio }] }]: el equipo y las cajas, sin los huevos ni las cajas de muertos
function grupos() {
  const muertos = cajasMuertosDe(partida);
  const sinHuevos = (lista, sitio) => lista.map((p, i) => ({ p, sitio: sitio(p, i) })).filter(({ p }) => !p.huevo);
  return [
    { nombre: t("Equipo"), pokemon: sinHuevos(partida.equipo, (p, i) => `e${i}`) },
    ...partida.cajas.map((caja, c) => ({ nombre: caja.nombre, pokemon: muertos.includes(c) ? [] : sinHuevos(caja.pokemon, (p) => `c${c}-${p.hueco}`) }))
  ].filter((grupo) => grupo.pokemon.length);
}

const todos = () => grupos().flatMap((grupo) => grupo.pokemon);
const elegido = () => (todos().find(({ sitio }) => sitio === estado.sitio) || {}).p || null;

const especieDe = (p) => (enIngles && delJuego(p.nombreEn || p.en)) || p.nombre;
const nombreDe = (p) => p.mote || especieDe(p);

// Lo que puede salir a cambio de «dado», contando con las normas del locke: { lista, avisos (qué normas mandan) }
function posibles(dado) {
  const arbitro = (contexto.locke && contexto.locke.arbitro) || {};
  const otros = todos().filter(({ p }) => p !== dado);
  const avisos = [];
  let soloTipo = "";
  if (arbitro.monotipo && contexto.seSabenLosTipos) {
    const equipo = otros.filter(({ sitio }) => sitio.startsWith("e")).map(({ p }) => ({ p, tipos: tiposDe(p) }));
    soloTipo = arbitro.monotipo === MONOTIPO_LIBRE ? tipoDelEquipo(equipo) : arbitro.monotipo;
    if (soloTipo) avisos.push(t("Tu locke es monotipo: solo saldrán de tipo {tipo}.", { tipo: tiposEs[soloTipo] }));
  }
  const fuera = new Set();
  if (arbitro.repetidos) {
    for (const { p } of otros) fuera.add(contexto.sorteo.raiz(p.id));
    avisos.push(t("Tu locke no deja repetidos: no saldrá ninguno de una línea que ya tengas viva."));
  }
  const lista = candidatos(contexto.sorteo, {
    modo: opciones.modo, legendarios: opciones.legendarios, soloTipo, fuera, nivel: dado.nivel || 1,
    dado: { especie: dado.id, total: filaDe(dado).total }
  });
  return { lista, avisos };
}

// ---------- Pintar ----------

// Una pegatina: con su borde claro (el filtro de HILOS)
const arteDe = (p) =>
  `<span class="trueque-pegatina">${imagenConRespaldo([...new Set([...urlsArte(p), ...urlsRetrato(p)])], `class="trueque-arte" alt="${escaparHTML(nombreDe(p))}" draggable="false"`)}</span>`;
const brillos = (p) => (p.shiny ? `<span class="trueque-brillos" aria-hidden="true">${"<i></i>".repeat(8)}</span>` : "");
const enNegrita = (texto) => `<strong>${escaparHTML(texto)}</strong>`;

function escena(dado) {
  const { llegado } = estado;
  if (estado.fase === "hecho") {
    return `${HILOS}${MUNDO}
      <div class="trueque-centro">${arteDe(llegado)}${brillos(llegado)}${BOLA}</div>
      <p class="trueque-texto" role="status">${t("¡Ha llegado {nombre}! Cuídalo bien.", { nombre: enNegrita(llegado.nombre) })}</p>`;
  }
  return `${HILOS}${MUNDO}
    <div class="trueque-sitio tuyo ${dado ? "" : "vacio"}">${dado ? arteDe(dado) : `<span class="trueque-hueco">${icono("mas")}</span>`}</div>
    <div class="trueque-sitio otro">${BOLA}<span class="trueque-interrogante">?</span></div>
    <div class="trueque-centro"></div>
    <p class="trueque-texto" role="status">${dado ? t("¿Quién vendrá a cambio de {nombre}?", { nombre: enNegrita(nombreDe(dado)) }) : t("Elige a quién das.")}</p>`;
}

const insignia = (dibujo) => `<span class="trueque-insignia">${icono(dibujo)}</span>`;

// Lo que se puede encender: su insignia (del color de la pestaña si lo está), qué es, qué pasa y el interruptor
const opcion = (cual, dibujo, nombre, texto, puesta, sePuede = true) => `
  <label class="trueque-opcion ${puesta ? "puesta" : ""} ${sePuede ? "" : "no-hay"}">
    ${insignia(dibujo)}
    <span><strong>${nombre}</strong> <small>${texto}</small></span>
    <input type="checkbox" class="interruptor" data-opcion="${cual}" ${puesta ? "checked" : ""} ${sePuede ? "" : "disabled"}>
  </label>`;

function controles(dado) {
  const { avisos } = dado ? posibles(dado) : { avisos: [] };
  const { modo, legendarios } = opciones;
  const [habilidad, ataques] = [alAzarEn("habilidad"), alAzarEn("ataques")];
  const conRom = contexto.ataquesRom && !contexto.ataquesRom.original;
  return `
    <section class="trueque-apartado">
      <h3>${t("Quién puede venir")}</h3>
      <div class="trueque-modos" role="radiogroup" aria-label="${t("Quién puede venir")}">
        ${MODOS.map((id) => `<button class="trueque-modo ${id === modo ? "activo" : ""}" role="radio" aria-checked="${id === modo}" data-modo="${id}">${icono(TEXTOS[id][1])} <span>${TEXTOS[id][0]}</span></button>`).join("")}
      </div>
      <p class="trueque-explica">${TEXTOS[modo][2]}</p>
      ${opcion("legendarios", "corona", t("Con legendarios"), legendarios ? t("También pueden salir legendarios y singulares.") : t("No saldrá ninguno legendario ni singular."), legendarios)}
      ${avisos.map((aviso) => `<p class="trueque-norma">${icono("libro")} <span>${aviso}</span></p>`).join("")}
    </section>
    <section class="trueque-apartado">
      <h3>${t("Cómo llega")} <small>${t("Los IVs y la naturaleza, siempre al azar.")}</small></h3>
      <div class="trueque-opciones">
        ${contexto.habilidad.length
          ? opcion("habilidad", "estrella", t("Habilidad al azar"), habilidad ? t("Cualquiera de las que hay en el juego.") : t("Una de las suyas."), habilidad)
          : opcion("habilidad", "estrella", t("Habilidad al azar"), t("En este juego depende de la especie: no se puede cambiar."), false, false)}
        ${opcion("ataques", "rayo", t("Ataques al azar"), ataques ? t("Cuatro cualesquiera, con alguno que haga daño.") : conRom ? t("Los que sabría a su nivel en tu ROM.") : t("Los que sabría a su nivel."), ataques)}
      </div>
    </section>`;
}

function pie(dado) {
  if (estado.fase === "hecho") {
    return `
      <button class="trueque-otro">${icono("intercambiar")} <span>${t("Otro intercambio")}</span></button>
      <button class="trueque-editar">${icono("lapiz")} <span>${t("Ponerle mote o editarlo")}</span></button>`;
  }
  const cuantos = dado ? cuantasEspecies(posibles(dado).lista) : 0;
  const cuenta = !dado ? ""
    : !cuantos ? t("Con esto no puede salir ninguno: prueba con otra opción.")
    : t(cuantos === 1 ? "Solo puede salir {n} Pokémon." : "Puede salir cualquiera de {n} Pokémon.", { n: cuantos });
  return `
    ${estado.error ? `<p class="trueque-error" role="alert">${escaparHTML(estado.error)}</p>` : ""}
    <button class="trueque-dar" ${cuantos ? "" : "disabled"}>${icono("intercambiar")} <span>${dado ? t("Intercambiar a {nombre}", { nombre: escaparHTML(nombreDe(dado)) }) : t("Intercambiar")}</span></button>
    <p class="trueque-aviso">${cuenta ? `<strong>${cuenta}</strong> ` : ""}${fuenteDe(estado.id)
      ? t("Se guarda en el momento y el juego vuelve a empezar desde ahí; la partida de antes queda en «Copias».")
      : t("Se guarda en el momento, así que hazlo con el juego cerrado; la partida de antes queda en «Copias».")}</p>`;
}

function ficha(p) {
  const dado = `<span class="trueque-dado" title="${t("intercambio|Al azar")}">${icono("dados")}</span>`;
  const dato = (nombre, valor, alAzar) => (valor ? `<div><dt>${nombre}${alAzar ? dado : ""}</dt><dd>${escaparHTML(valor)}</dd></div>` : "");
  return `
    <div class="trueque-ficha" style="--color-tipo: ${coloresTipo[p.tipos[0]]}">
      <header>
        <h3>${escaparHTML(p.nombre)}</h3>
        ${p.genero ? `<span class="trueque-genero genero-${p.genero}" title="${NOMBRE_GENERO[p.genero]}">${icono(ICONO_GENERO[p.genero])}</span>` : ""}
        ${p.shiny ? `<span class="trueque-genero shiny" title="Shiny">★</span>` : ""}
        <small>${t("Nv. {nivel}", { nivel: p.nivel })}</small>
        <span class="trueque-tipos">${p.tipos.map((tipo) => `<span class="marca-tipo" style="background:${coloresTipo[tipo]}">${iconoTipo(tipo)} ${tiposEs[tipo]}</span>`).join("")}</span>
      </header>
      <dl class="trueque-datos">
        ${dato(t("Habilidad"), p.habilidad, p.habilidadAlAzar)}${dato(t("Naturaleza"), p.naturaleza, true)}${dato(t("Objeto"), p.objeto)}
      </dl>
      <h4>${t("IVs")}${dado}</h4>
      <dl class="trueque-ivs">${p.ivs.map((iv, i) => `<div class="${iv === 31 ? "perfecto" : ""}"><dt>${STATS[i]}</dt><dd>${iv}</dd></div>`).join("")}</dl>
      <h4>${t("Ataques")}${p.ataquesAlAzar ? dado : ""}</h4>
      <ul class="trueque-ataques">${p.ataques.map((a) => `<li style="--color-tipo: ${coloresTipo[a.tipo] || "#777"}"><i>${iconoTipo(a.tipo)}</i> ${escaparHTML(a.nombre)}</li>`).join("")}</ul>
    </div>`;
}

function fichaDeLaLista({ p, sitio }) {
  const marcado = sitio === (estado.fase === "hecho" ? estado.llegado.sitio : estado.sitio);
  const titulo = p.mote ? `${p.mote} (${especieDe(p)})` : especieDe(p);
  return `
    <button class="partida-ficha ${marcado ? "editando" : ""}" data-dar="${sitio}" aria-pressed="${marcado}" title="${escaparHTML(titulo)}">
      ${caraDePokemon(p, "partida-cara")}
      <span class="partida-ficha-nombre">${escaparHTML(nombreDe(p))}</span>
      <small>${t("Nv. {nivel}", { nivel: p.nivel })}</small>
    </button>`;
}

function plantilla() {
  const dado = estado.fase === "hecho" ? null : elegido();
  const suyos = grupos();
  return `
    <div class="trueque">
      <div class="trueque-lista">
        ${suyos.map((grupo) => `
          <section class="partida-caja">
            <h3>${escaparHTML(grupo.nombre)} <small>${grupo.pokemon.length}</small></h3>
            <div class="partida-pokemon">${grupo.pokemon.map(fichaDeLaLista).join("")}</div>
          </section>`).join("")}
        <p class="trueque-nota">${suyos.length ? t("Los huevos y los de las cajas de muertos no se pueden dar.") : t("No tienes a nadie para intercambiar.")}</p>
      </div>
      <section class="trueque-panel">
        <div class="trueque-escena ${estado.fase}">${escena(dado)}</div>
        <div class="trueque-controles">${estado.fase === "hecho" ? ficha(estado.llegado) : controles(dado)}</div>
        <div class="trueque-pie">${pie(dado)}</div>
      </section>
    </div>`;
}

// Hasta que la imagen no está entera no se enseña (a medio cargar, el cordón bordaría solo el trozo que hay): al que ha
// llegado se le ve mientras en su Poké Ball
function esperarArte(zona) {
  for (const imagen of zona.querySelectorAll(".trueque-arte")) {
    if (imagen.complete && imagen.naturalWidth) continue;
    imagen.parentElement.classList.add("cargando");
    imagen.addEventListener("load", () => imagen.parentElement.classList.remove("cargando"), { once: true });
  }
}

// Vuelve a pintar sin que las dos columnas salten arriba
function repintar(contenedor) {
  const columnas = [".trueque-lista", ".trueque-controles"];
  const antes = columnas.map((clase) => (contenedor.querySelector(clase) || {}).scrollTop || 0);
  contenedor.innerHTML = plantilla();
  esperarArte(contenedor);
  columnas.forEach((clase, i) => (contenedor.querySelector(clase).scrollTop = antes[i]));
}

// vista: la partida con los cambios sin guardar, como la pinta la ventana
export async function pintarIntercambio(contenedor, id, vista) {
  if (intercambiando()) return;
  const esta = ++pintada;
  if (estado.id !== id) estado = alPrincipio(id);
  if (!contexto || contexto.id !== id || contexto.juego !== vista.juego) {
    if (!contenedor.querySelector(".trueque")) contenedor.innerHTML = `<p class="bolsa-vacio">${t("Cargando...")}</p>`;
    await partidaDeTrabajo(id); // carga lo que haga falta de su juego (las tablas de los fangames)
    const nuevo = await prepararContexto(id, vista.juego);
    if (esta !== pintada) return;
    contexto = nuevo;
  }
  partida = vista;
  if (estado.sitio && !elegido()) estado.sitio = "";
  repintar(contenedor);
}

// ---------- El cambio ----------

const alAzar = (lista) => lista[Math.floor(Math.random() * lista.length)];
const hasta = (n) => Math.floor(Math.random() * (n + 1));

// Al azar, si se ha pedido; si no, los que tendría un salvaje de su nivel: los de tu ROM, si se saben, o los del juego
async function ataquesDe(fila, nivel, aprende) {
  const rom = contexto.ataquesRom;
  const deLaRom = rom && !rom.original && !fila.forma ? rom.de(fila.especie).map(([id, n]) => ({ id, nivel: n })) : [];
  const lista = (deLaRom.length ? deLaRom : aprende).filter((a) => a.id).sort((a, b) => a.nivel - b.nivel);
  const ids = alAzarEn("ataques") ? cuatroAtaques(contexto.ataques, contexto.haceDanio) : ataquesDeNivel(lista, nivel);
  if (!ids.length) ids.push(lista.length ? lista[0].id : PLACAJE); // a ese nivel aún no sabe nada: el primero que aprende
  await Promise.all(ids.map((id) => cargarInfoAtaque(id)));
  const ataques = ids.map((id) => ({ id, pp: infoAtaques.get(id).pp, masPP: 0 }));
  while (ataques.length < 4) ataques.push({ id: 0, pp: 0, masPP: 0 });
  return ataques;
}

// Las cartas llevan dentro lo escrito, que va con cada Pokémon: el nuevo no la puede heredar
const esCarta = (id, juego) => /\bMail\b/.test((objeto(id, juego) || {}).en || "");

// Saca uno, lo crea y lo pone en el sitio del que se da, ya guardado en la partida. Devuelve lo que hace falta para
// enseñarlo
async function cambiar(id, dado) {
  // Lo que hubiera sin guardar va antes: así, si lo de después falla, no se lo lleva por delante
  if (hayCambios(id)) {
    await guardarCambios(id);
    if (fuenteDe(id)) await leerPartidaSuelta(id);
  }
  const { juego } = contexto;
  const fila = sortear(posibles(dado).lista);
  if (!fila) throw new Error(t("Con esto no puede salir ninguno: prueba con otra opción."));
  const nivel = Math.max(1, dado.nivel || 1);
  const datos = await datosEspecie(fila.especie, fila.forma, juego);
  const ataques = await ataquesDe(fila, nivel, datos.aprende);
  const normales = datos.habilidades.filter((h) => h.num !== 4);
  const ocultas = datos.habilidades.filter((h) => h.num === 4);
  const suya = alAzar(ocultas.length && (!normales.length || Math.random() < OCULTA) ? ocultas : normales) || { id: 0, num: 1 };
  // (al azar, en el mismo hueco que la suya: así, al evolucionar, le toca la que le tocaría)
  const conHabilidad = alAzarEn("habilidad");
  const hab = conHabilidad ? { ...habilidad(alAzar(contexto.habilidad)), num: suya.num } : suya;
  const editable = {
    especie: fila.especie, forma: fila.forma, genero: generoAlAzar(datos.generoRatio), mote: "", shiny: Math.random() < SHINY, objeto: 0,
    habilidad: hab.id, numHabilidad: hab.num, naturaleza: hasta(NATURALEZAS.length - 1), nivel,
    evs: [0, 0, 0, 0, 0, 0], ivs: Array.from({ length: 6 }, () => hasta(31)), amistad: datos.felicidad ?? 70, ataques
  };

  const sitio = sitioDe(estado.sitio);
  // (en la actividad no se dice cuál: los demás no tienen por qué saberlo)
  await cambiarHuecos(id, (h) => {
    comprobarSitio(h, sitio, dado.llave);
    const pk = h.formato.pokemon;
    const llevaba = pk.leerEditable(mirar(h, sitio)).objeto || 0;
    editable.objeto = esCarta(llevaba, juego) ? 0 : llevaba;
    const entrenador = h.formato.entrenadorDe(h.bytes);
    const crudo = pk.crearPokemon(entrenador, editable, {
      base: datos.bases, generoRatio: datos.generoRatio,
      nombreEspecie: nombreEspecie(fila.especie, entrenador.idioma), nombreHuevo: nombreHuevo(entrenador.idioma)
    });
    poner(h, sitio, crudo);
    const llaves = [llaveDe(crudo)];
    return { metidos: llaves, creados: llaves };
  }, t("intercambio prodigioso"));
  try {
    await guardarCambios(id);
  } catch (error) {
    // Si no se ha escrito, como si no hubiera pasado nada; si ya estaba escrito (ha fallado apuntarlo en la actividad), vale
    if (hayCambios(id)) {
      descartarCambios();
      throw error;
    }
    console.error(error);
  }
  if (fuenteDe(id)) await leerPartidaSuelta(id);

  return {
    id: fila.especie, idForma: fila.idForma || undefined, formaPMD: fila.formaPMD, difGenero: datos.difGenero,
    nombre: fila.nombre, tipos: fila.tipos, genero: editable.genero, shiny: editable.shiny, nivel, sitio: estado.sitio,
    // (si va con la especie y en tu ROM están al azar, no se sabe cuál es)
    habilidad: habilidadPorEspecie(juego) && contexto.random.habilidad ? t("La que tenga en tu ROM") : hab.id ? nombreEnIdioma(hab) : "",
    habilidadAlAzar: conHabilidad, naturaleza: nombreEnIdioma(NATURALEZAS[editable.naturaleza]), ivs: editable.ivs,
    objeto: editable.objeto ? nombreObjeto(editable.objeto, juego) : "",
    ataquesAlAzar: alAzarEn("ataques"),
    ataques: ataques.filter((a) => a.id).map((a) => ({ nombre: nombreEnIdioma(ataque(a.id)), tipo: infoAtaques.get(a.id).tipo }))
  };
}

// ---------- La animación ----------
//
// El tuyo se mete en su Poké Ball y se va por encima del mundo mientras otra viene hacia ti, cada una dejando su hilván. La
// que viene espera a que el cambio esté guardado de verdad: si falla, no llega nadie. Pulsándola, se salta al final.

let saltar = () => {};

// cambio: la promesa de cambiar(). Devuelve el que ha llegado, cuando ya se ve
async function animar(contenedor, cambio) {
  const zona = contenedor.querySelector(".trueque-escena");
  const texto = zona.querySelector(".trueque-texto");
  const [tuyo, otro, centro] = [".tuyo", ".otro", ".trueque-centro"].map((clase) => zona.querySelector(clase));
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
    texto.textContent = t("Buscando a alguien con quien cambiar…");
    return cambio;
  }

  let saltado = false;
  const vivas = new Set();
  const seSalta = new Promise((resolver) => {
    saltar = () => {
      saltado = true;
      for (const animacion of vivas) animacion.finish();
      resolver();
    };
  });
  const espera = (ms) => (saltado ? null : Promise.race([new Promise((resolver) => setTimeout(resolver, ms)), seSalta]));
  // (con un tope: en una pestaña del navegador que no se ve, las animaciones se quedan paradas)
  const mover = (elemento, fotogramas, duration, easing = "ease-in-out") => {
    if (saltado) return null;
    const animacion = elemento.animate(fotogramas, { duration, easing, fill: "forwards" });
    vivas.add(animacion);
    return Promise.race([animacion.finished.catch(() => {}), espera(duration + 400)]).then(() => vivas.delete(animacion));
  };
  const centroDe = (elemento) => [elemento.offsetLeft + elemento.offsetWidth / 2, elemento.offsetTop + elemento.offsetHeight / 2];
  const en = ([x, y], escala, giro = 0) => `translate(${x}px, ${y}px) translate(-50%, -50%) scale(${escala}) rotate(${giro}deg)`;
  // Por el aire de un punto a otro: lo alto del arco, cómo cambia de tamaño y las vueltas que da
  const arco = ([x1, y1], [x2, y2], alto, [desde, a], vueltas) =>
    Array.from({ length: 17 }, (_, i) => {
      const k = i / 16;
      return { transform: en([x1 + (x2 - x1) * k, y1 + (y2 - y1) * k - 4 * alto * k * (1 - k)], desde + (a - desde) * k, vueltas * 360 * k) };
    });
  // El hilván que deja la bola por ese mismo arco: cada puntada sale cuando pasa por encima (con los mismos tiempos que ella)
  const hilvan = ([x1, y1], [x2, y2], alto, duration, easing) => {
    if (saltado) return;
    for (let k = 0.05; k < 0.97; k += 0.075) {
      const puntada = document.createElement("i");
      puntada.className = "trueque-puntada";
      const giro = Math.atan2(y2 - y1 - 4 * alto * (1 - 2 * k), x2 - x1);
      puntada.style.transform = `translate(${x1 + (x2 - x1) * k}px, ${y1 + (y2 - y1) * k - 4 * alto * k * (1 - k)}px) translate(-50%, -50%) rotate(${giro}rad)`;
      zona.insertBefore(puntada, texto);
      mover(puntada, [{ opacity: 0 }, { opacity: 0, offset: k }, { opacity: 0.85, offset: Math.min(1, k + 0.02) }, { opacity: 0.85 }], duration, easing);
    }
  };
  // Y se descose, puntada a puntada
  const descoser = () => zona.querySelectorAll(".trueque-puntada").forEach((puntada, i) => {
    const quitar = mover(puntada, [{ opacity: 0.85, offset: 0 }, { opacity: 0.85, offset: Math.min(0.9, i * 0.06) }, { opacity: 0, offset: 1 }], 520);
    if (quitar) quitar.then(() => puntada.remove());
    else puntada.remove();
  });
  const bola = (sitio) => {
    const nueva = document.createElement("span");
    nueva.className = "trueque-vuela";
    nueva.innerHTML = BOLA;
    nueva.style.transform = en(sitio, 0);
    zona.insertBefore(nueva, texto);
    return nueva;
  };

  const aqui = centroDe(tuyo);
  const medio = centroDe(centro);
  const lejos = [zona.offsetWidth + 40, aqui[1]]; // fuera de la escena, por la derecha
  let fallo = null;
  let llegado = null;
  const listo = cambio.then((quien) => (llegado = quien), (error) => (fallo = error));

  // 1. A la bola
  zona.classList.add("en-viaje");
  texto.textContent = t("¡Adiós, {nombre}!", { nombre: nombreDe(elegido()) });
  mover(otro, [{ opacity: 1 }, { opacity: 0 }], 300);
  await mover(tuyo.querySelector(".trueque-arte"), [
    { transform: "scale(1)", filter: "brightness(1)" }, { transform: "scale(1.06)", filter: "brightness(4) saturate(0)", offset: 0.4 },
    { transform: "scale(0)", filter: "brightness(8) saturate(0)" }
  ], 620, "ease-in");
  const mia = bola(aqui);
  await mover(mia, [{ transform: en(aqui, 0) }, { transform: en(aqui, 1.15), offset: 0.6 }, { transform: en(aqui, 1) }], 260, "ease-out");
  await espera(280);

  // 2. De viaje
  texto.textContent = t("Buscando a alguien con quien cambiar…");
  hilvan(aqui, lejos, zona.offsetHeight * 0.3, 1100, "ease-in");
  await mover(mia, arco(aqui, lejos, zona.offsetHeight * 0.3, [1, 0.5], 2), 1100, "ease-in");
  mia.remove();
  await Promise.all([listo, espera(600)]);
  zona.classList.remove("en-viaje");
  descoser();
  if (fallo) throw fallo;

  // 3. Llega la otra, bota, se mueve y se abre
  const [arte] = urlsArte(llegado);
  precargarImagen(arte);
  const suya = bola(lejos);
  hilvan(lejos, medio, zona.offsetHeight * 0.34, 1000, "ease-in");
  await mover(suya, arco(lejos, medio, zona.offsetHeight * 0.34, [0.5, 1.25], -2), 1000, "ease-in");
  descoser();
  await mover(suya, [0, 26, 0, 9, 0].map((alto) => ({ transform: en([medio[0], medio[1] - alto], 1.25) })), 520);
  texto.textContent = t("Se está abriendo…");
  await mover(suya.firstElementChild, [0, -13, 13, -13, 13, 0].map((giro) => ({ transform: `rotate(${giro}deg)` })), 640);
  if (!saltado) await Promise.race([precargarImagen(arte), espera(6000)]);
  suya.remove();
  centro.innerHTML = `${LUZ}${arteDe(llegado)}${brillos(llegado)}`;
  esperarArte(centro);
  mover(centro.querySelector(".trueque-luz"), [{ transform: "scale(0.2)", opacity: 1 }, { transform: "scale(1.2)", opacity: 1, offset: 0.55 }, { transform: "scale(1.55)", opacity: 0 }], 700, "ease-out");
  await mover(centro.querySelector(".trueque-arte"), [
    { transform: "scale(0.1)", filter: "brightness(8) saturate(0)" }, { transform: "scale(1.1)", filter: "brightness(5) saturate(0)", offset: 0.5 },
    { transform: "scale(1)", filter: "brightness(1)" }
  ], 820, "ease-out");
  return llegado;
}

async function intercambiar(contenedor, alTerminar) {
  const { id } = estado;
  const dado = elegido();
  if (!dado || intercambiando()) return;
  estado.error = "";
  estado.fase = "cambiando"; // ya desde aquí: que otra pulsación no empiece otro
  const cabecera = contenedor.closest("dialog").querySelector(".partida-cabecera");
  cabecera.inert = true; // ni otra pestaña, ni «Copias», ni desvincular a mitad
  try {
    if (!fuenteDe(id)) await pedirPermiso(id); // nada más pulsar: pasado un rato, el navegador ya no lo pide
    contenedor.querySelector(".trueque").classList.add("cambiando");
    contenedor.querySelector(".trueque-controles").scrollTop = 0;
    for (const control of contenedor.querySelectorAll("button, input")) control.disabled = true;
    estado.llegado = await animar(contenedor, cambiar(id, dado));
    estado.fase = "hecho";
  } catch (error) {
    estado.fase = "elegir";
    if (!error || error.name !== "AbortError") {
      console.error(error);
      estado.error = t((error && error.message) || "No se ha podido guardar.");
    }
  }
  saltar = () => {};
  cabecera.inert = false;
  alTerminar();
}

// ---------- Eventos ----------

// alTerminar(): repintar la ventana, que ha estado quieta mientras tanto. alEditar(sitio): abrir ese en el editor
export function activarIntercambio(contenedor, { alTerminar, alEditar }) {
  const cambiarOpcion = (foco) => {
    guardarEstado("intercambio", opciones);
    repintar(contenedor);
    contenedor.querySelector(foco).focus({ preventScroll: true });
  };
  contenedor.addEventListener("click", (e) => {
    if (!contenedor.querySelector(".trueque")) return;
    if (intercambiando()) {
      if (e.target.closest(".trueque-escena")) saltar();
      return;
    }
    const dar = e.target.closest("[data-dar]");
    const otroModo = e.target.closest(".trueque-modo");
    if (dar) {
      const repetido = estado.fase === "elegir" && estado.sitio === dar.dataset.dar;
      estado = { ...alPrincipio(estado.id), sitio: repetido ? "" : dar.dataset.dar };
      repintar(contenedor);
      // En una columna, la escena queda arriba del todo: que se vea a quién se ha elegido
      if (!repetido && contenedor.scrollTop) contenedor.scrollTo({ top: 0, behavior: "smooth" });
    } else if (otroModo) {
      opciones.modo = otroModo.dataset.modo;
      cambiarOpcion(".trueque-modo.activo");
    } else if (e.target.closest(".trueque-dar")) {
      intercambiar(contenedor, alTerminar);
    } else if (e.target.closest(".trueque-editar")) {
      alEditar(sitioDe(estado.llegado.sitio));
    } else if (e.target.closest(".trueque-otro")) {
      estado = alPrincipio(estado.id);
      repintar(contenedor);
    }
  });
  contenedor.addEventListener("change", (e) => {
    const cual = e.target.dataset.opcion;
    if (!cual || !e.target.closest(".trueque")) return;
    if (cual === "legendarios") opciones.legendarios = e.target.checked;
    else opciones[cual] = opciones[cual].map((puesta, i) => (i === Number(contexto.random[cual]) ? e.target.checked : puesta));
    cambiarOpcion(`[data-opcion="${cual}"]`);
  });
}
