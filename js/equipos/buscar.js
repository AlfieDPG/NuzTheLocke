// Ventana «Buscar equipo» (botón de «Crear equipo»): los mejores equipos con los Pokémon vivos
// de la caja de uno de tus lockes (./caja.js). A la izquierda, la caja: pulsando un Pokémon se
// ve su ficha en el panel de la derecha (ataques, habilidad, objeto, estadísticas y el porqué
// de su nota), y con los dos botoncitos de sus esquinas se deja fuera de la búsqueda o se fija
// (irá seguro). El resto lo elige buscarEquipos (./analisis.js). Cada equipo propuesto se puede ver
// analizado (con «Para mejorarlo») o pasar a «Crear equipo» con sus ataques, habilidad,
// objeto, naturaleza, EVs e IVs.
//
// Lo de la partida (y lo de leerla) se carga solo al abrir la ventana: pesa bastante.

import { reemplazarEquipo, hayCambiosSinGuardar } from "./estado.js";
import { analizarPokemon, buscarEquipos, palabraNota, mejorEvolucion, mejorasDe, alternativasEn } from "./analisis.js";
import { cargarContexto, mostrarAnalisis, colorNota, recordarMochila, iconoPotencial, listasDeMejoras, objetosHabituales } from "./analizar.js";
import { STATS, NATURALEZAS, entrenoDe, statsFinales } from "./entreno.js";
import { misLockes } from "../comun/lockes.js";
import { clave } from "../calculadora/danio.js";
import { reglasDelLocke, pokemonDelJuego, contextoDelJuego, textoDeReglas } from "../calculadora/generaciones.js";
import { leer, escribir } from "../comun/almacen.js";
import { pedirJSON, URL_API } from "../comun/api.js";
import { coloresTipo, tiposEs, iconoTipo } from "../comun/tipos.js";
import { icono } from "../comun/iconos.js";
import { imagenConRespaldo, urlsRetrato, urlsIconoObjeto } from "../comun/imagenes.js";
import { escaparHTML } from "../comun/tooltip.js";
import { confirmar, avisar } from "../comun/ventanas.js";
import { t, nombre } from "../comun/idioma.js";
import { campoNumero } from "../comun/numero.js";
import { queElegir, leerMTDelMod } from "../versus/leer-mod.js";
import { nivelTope } from "../partida/arbitro.js";
import { apuntarHecho } from "../comun/contadores.js";

// El último locke elegido, para la próxima vez
const CLAVE_LOCKE = "poketeams-buscar-locke-v1";
const MAX_FIJOS = 6;

// Lo que se puede dejar sin contar, como piden las normas de algunos combates (los EVs se
// ponen luego a todos, se juega con IVs perfectos, hay mentas...). Se recuerda para la próxima vez.
const CLAVE_AJUSTES = "poketeams-buscar-ajustes-v1";
const AJUSTES = [
  ["sinEvs", "Sin EVs", "Como si nadie tuviera EVs: para cuando las normas no los cuentan o se ponen luego"],
  ["ivsPerfectos", "IVs perfectos", "Como si todos tuvieran 31 en todo"],
  ["sinNaturaleza", "Naturaleza neutra", "Como si todos tuvieran una neutra: por las mentas, o si no cuenta"],
  ["mismoNivel", "Sin contar el nivel", "Como si todos tuvieran el nivel del más alto: para ver quién vale más aunque aún haya que entrenarlo"],
  ["clausulaObjetos", "Cláusula de objetos", "Sin repetir objeto en el equipo: si dos llevan el mismo, lo lleva al que más le sirve y el otro va sin objeto"]
];

// El level cap puesto a mano en cada locke: { idLocke: nivel }. Las evoluciones a más nivel no se recomiendan. Sin
// ponerlo, el de «Level caps» (o el nivel del más alto de la caja, si no se sabe o ya lo pasa)
const CLAVE_TOPES = "poketeams-buscar-topes-v1";

const topePuesto = () => (leer(CLAVE_TOPES, {}) || {})[actual.locke.id] || null;

function topeSolo() {
  let tope = null;
  try {
    tope = nivelTope(actual.locke);
  } catch (error) {
    console.error(error);
  }
  return Math.max(1, tope || 0, ...actual.caja.map((p) => p.entreno.nivel || 1));
}

function cambiarTope(texto) {
  const nivel = Math.round(Number(texto));
  const topes = { ...(leer(CLAVE_TOPES, {}) || {}) };
  if (nivel >= 1) topes[actual.locke.id] = Math.min(100, nivel);
  else delete topes[actual.locke.id];
  escribir(CLAVE_TOPES, topes);
  analizarCaja();
  pintar();
}

const dialogo = document.getElementById("dialogo-buscar-equipo");
const cuerpo = dialogo.querySelector(".buscar-cuerpo");

// Lo que se enseña: { locke, lockes, caja (los de la partida, tal cual), ajustes (AJUSTES: sí/no),
// candidatos (analizados con los ajustes, de más a menos nota), conDetalle,
// hayArchivo (vinculado pero sin permiso), mochila, contexto (el del análisis),
// reglas (las de su juego y, si está randomizada, su ROM: ../calculadora/generaciones.js),
// estados: Map(candidato -> "fijo" | "fuera"), elegido (el de la ficha de la derecha),
// resultados: [{ miembros, nota }] | null, alternativas: { propuesta, hueco, lista } | null (las
// que se ven para cambiar uno de un equipo propuesto) }
let actual = null;
let alUsar = () => {};
let alUsarFuera = () => {}; // lo de quien la abrió desde fuera de «Crear equipo» (abrirBuscar)

const nombreDe = (poke) => poke.mote || nombre(poke);

function mensaje(texto) {
  dialogo.classList.remove("con-caja");
  cuerpo.innerHTML = `<p class="analisis-mensaje">${texto}</p>`;
}

// Tus lockes con la partida leída alguna vez (en este navegador o, con sesión, en tu cuenta)
async function lockesConPartida() {
  const { partidaDe } = await import("../partida/partidas.js");
  return misLockes().filter((locke) => partidaDe(locke.id));
}

// idLocke: el locke con el que empezar (desde la ventana de la partida); si no, el de la última vez
async function abrir(idLocke) {
  dialogo.showModal();
  mensaje(t("Cargando tus lockes..."));
  try {
    const lockes = await lockesConPartida();
    if (!lockes.length) {
      actual = null;
      mensaje(t("Para buscar equipo hace falta la partida de un locke: en «Lockes», abre tu bloque y vincula el archivo de guardado (en Chrome o Edge) o léelo una vez."));
      return;
    }
    const guardado = typeof idLocke === "string" ? idLocke : leer(CLAVE_LOCKE, "");
    const locke = lockes.find((l) => l.id === guardado) || lockes[0];
    await cargarLocke(locke, lockes);
  } catch (error) {
    console.error(error);
    mensaje(t("No he podido leer la caja. Vuelve a probar en un momento."));
  }
}

// Lee la caja de un locke y analiza a todos. pedir: pedir permiso para leer el archivo (con un clic)
async function cargarLocke(locke, lockes, pedir = false) {
  escribir(CLAVE_LOCKE, locke.id);
  mensaje(t("Leyendo la caja de «{locke}»...", { locke: escaparHTML(locke.nombre) }));
  const [{ leerVinculado, hayVinculo }, { cajaDeLaPartida }] = await Promise.all([
    import("../partida/vinculo.js"),
    import("./caja.js")
  ]);
  const bytes = await leerVinculado(locke.id, pedir).catch(() => null);
  let caja;
  try {
    caja = await cajaDeLaPartida(locke, bytes);
  } catch (error) {
    console.error(error); // el emulador a mitad de guardar, por ejemplo: con lo guardado
    caja = await cajaDeLaPartida(locke, null);
  }
  const [contexto, reglas] = await Promise.all([cargarContexto(), reglasDelLocke(locke)]);
  actual = {
    locke,
    lockes,
    reglas,
    caja: caja.pokemon.map((p) => pokemonDelJuego(p, reglas)),
    ajustes: leer(CLAVE_AJUSTES, {}) || {},
    candidatos: [],
    conDetalle: caja.conDetalle,
    hayArchivo: !caja.conDetalle && (await hayVinculo(locke.id)),
    mochila: caja.mochila,
    aprende: caja.aprende,
    contexto: {
      ...contextoDelJuego(contexto, reglas),
      tengo: caja.mochila && new Set([...caja.mochila, ...caja.pokemon].filter((o) => o.objeto).map((o) => clave(o.objeto.en)))
    },
    estados: new Map(),
    elegido: null,
    resultados: null,
    alternativas: null
  };
  analizarCaja();
  pintar();
}

// Para la ventana del análisis, lo del locke que decide qué evoluciones se pueden hacer (./evoluciones-juego.js)
function evolucionesDelLocke() {
  const { juego, evolucionesAzar, topeNivel, tengo, facil } = actual.contexto;
  return { juego, evolucionesAzar, topeNivel, tengo, facil };
}

// El Pokémon como se analiza: con los ajustes, una copia con otro entreno (para «Usar este
// equipo» sigue yendo lo de la partida, en «partida»)
function conAjustes(p) {
  const { sinEvs, ivsPerfectos, sinNaturaleza, mismoNivel } = actual.ajustes;
  if (!sinEvs && !ivsPerfectos && !sinNaturaleza && !mismoNivel) return p;
  const entreno = { ...p.entreno };
  if (mismoNivel) entreno.nivel = Math.max(...actual.caja.map((otro) => otro.entreno.nivel || 1), entreno.nivel || 1);
  if (sinEvs) entreno.evs = [0, 0, 0, 0, 0, 0];
  if (ivsPerfectos) entreno.ivs = [31, 31, 31, 31, 31, 31];
  if (sinNaturaleza) delete entreno.naturaleza;
  return { ...p, entreno };
}

// Analiza (otra vez) a todos con los ajustes. Los fijos, los de fuera y el de la ficha siguen
// siéndolo; los equipos buscados ya no valen.
function analizarCaja() {
  actual.contexto.topeNivel = topePuesto() || topeSolo();
  const antes = new Map(actual.candidatos.map((m) => [m.original, m]));
  const candidatos = actual.caja.map((p) => {
    const m = { ...analizarPokemon(conAjustes(p), actual.contexto), original: p };
    // Con la cláusula de objetos, también cómo es sin su objeto (por si otro del equipo lleva el
    // mismo); para «Usar este equipo», sin él también en lo de la partida
    if (actual.ajustes.clausulaObjetos && p.objeto) {
      const sinObjeto = { ...conAjustes(p), objeto: null, partida: { ...p.partida, objeto: 0 } };
      m.sinObjeto = { ...analizarPokemon(sinObjeto, actual.contexto), original: p, conObjeto: m };
    }
    return m;
  });
  const nuevo = new Map(candidatos.map((m) => [m.original, m]));
  const estados = new Map();
  for (const [m, estado] of actual.estados) estados.set(nuevo.get(m.original), estado);
  actual.estados = estados;
  actual.elegido = actual.elegido && antes.has(actual.elegido.original) ? nuevo.get(actual.elegido.original) : null;
  actual.candidatos = candidatos.sort((a, b) => b.nota - a.nota);
  // Los que van por detrás en nivel (5 o más por debajo del más alto) y aun así ya están entre los 6
  // mejores: vale la pena subirlos (con «Sin contar el nivel» no se dice: ya se cuentan como el más alto)
  const masAlto = Math.max(1, ...actual.caja.map((p) => p.entreno.nivel || 1));
  const sexto = (actual.candidatos[Math.min(5, actual.candidatos.length - 1)] || { nota: 0 }).nota;
  for (const m of actual.candidatos) {
    m.evolucion = mejorEvolucion(m, actual.contexto);
    if (m.sinObjeto) m.sinObjeto.evolucion = mejorEvolucion(m.sinObjeto, actual.contexto);
    m.potencialNivel = !actual.ajustes.mismoNivel && (m.original.entreno.nivel || 1) <= masAlto - 5 && m.nota >= sexto;
  }
  actual.resultados = null;
  actual.alternativas = null;
}

function cambiarAjuste(id, valor) {
  actual.ajustes = { ...actual.ajustes, [id]: valor };
  escribir(CLAVE_AJUSTES, actual.ajustes);
  analizarCaja();
  pintar();
}

// ---------- La caja (a la izquierda) ----------

function textoFuente() {
  if (actual.conDetalle) return t("Leída del archivo de la partida: con habilidades, ataques, objetos, naturalezas, EVs e IVs.");
  if (actual.hayArchivo) {
    return `${t("Sin permiso para leer el archivo: del equipo se sabe todo, pero de las cajas solo la especie y el nivel.")}
      <button type="button" class="boton-gris buscar-leer">${icono("refrescar")} ${t("Leer el archivo")}</button>`;
  }
  return t("Sin el archivo de la partida en este navegador: del equipo se sabe todo, pero de las cajas solo la especie y el nivel. Para más, vincula la partida en tu bloque del locke (Chrome o Edge).");
}

// Si la ROM es randomizada y no se sabe qué ataques aprende cada uno: para leerla aquí mismo (como «Leer las MT de mi
// mod» de la bolsa: js/versus/leer-mod.js)
function textoRom() {
  if (!actual.aprende || !actual.aprende.falta) return "";
  const elegir = queElegir(actual.locke.juego);
  return ` ${t("No sé qué ataques puede aprender cada uno en tu ROM.")}
    <button type="button" class="boton-gris buscar-rom" title="${escaparHTML(elegir.texto)}">${icono("disco")} ${t("Leer mi ROM")}</button>
    <input type="file" class="buscar-rom-archivo" ${elegir.acepta ? `accept="${elegir.acepta}"` : ""} ${elegir.varios ? "multiple" : ""} hidden>`;
}

async function leerRom(archivos) {
  const { locke, lockes } = actual;
  mensaje(t("Leyendo..."));
  try {
    await leerMTDelMod(locke.id, locke.juego, archivos);
  } catch (error) {
    console.error(error);
    avisar(t(error.message || "No he podido leer las MT de ese archivo."));
  }
  await cargarLocke(locke, lockes);
}

// Un Pokémon de la caja: lo que se pulsa para ver su ficha y, en las esquinas de arriba,
// dejarlo fuera (izquierda) y fijarlo (derecha)
// Su nivel de verdad y, con «Sin contar el nivel», el que se usa para la nota
function textoNivel(m) {
  const real = (m.original || m.poke).entreno.nivel;
  const cuenta = m.poke.entreno.nivel;
  return real === cuenta ? t("Nv. {nivel}", { nivel: real }) : t("Nv. {nivel} (cuenta como {cuenta})", { nivel: real, cuenta });
}

function ficha(m, i) {
  const p = m.poke;
  const marca = actual.estados.get(m) || "";
  const nivel = t("Nv. {nivel}", { nivel: (m.original || p).entreno.nivel });
  return `
    <li class="buscar-ficha ${marca} ${m === actual.elegido ? "elegida" : ""}">
      <button type="button" class="buscar-ficha-ver" data-ficha="${i}" title="${escaparHTML(t("{nombre}: ver su ficha", { nombre: nombreDe(p) }))}">
        ${imagenConRespaldo(urlsRetrato(p), `class="buscar-retrato" alt="" draggable="false"`)}
        <span class="buscar-ficha-nombre">${escaparHTML(nombreDe(p))}</span>
        <span class="buscar-ficha-datos">${nivel} · <b style="color:${colorNota(m.nota)}">${Math.round(m.nota)}</b></span>
        ${iconoPotencial(m, { nivel: m.potencialNivel })}
      </button>
      <button type="button" class="buscar-dejar ${marca === "fuera" ? "activo" : ""}" data-fuera="${i}" aria-pressed="${marca === "fuera"}"
        title="${marca === "fuera" ? t("Fuera de la búsqueda (pulsa para que vuelva a contar)") : t("Dejarlo fuera de la búsqueda")}">${icono("aspa")}</button>
      <button type="button" class="buscar-fijar ${marca === "fijo" ? "activo" : ""}" data-fijar="${i}" aria-pressed="${marca === "fijo"}"
        title="${marca === "fijo" ? t("Fijo: irá seguro en el equipo (pulsa para quitarlo)") : t("Fijarlo: irá seguro en el equipo")}">${icono("candado")}</button>
    </li>`;
}

// Uno de un equipo propuesto: también abre su ficha
// m: uno de los candidatos o, con la cláusula de objetos, su análisis sin objeto (m.conObjeto: el
// candidato)
// En la esquina, el botón para ver con quién se podría cambiar (no en los fijos: esos los has
// elegido tú). propuesta y hueco: dónde está
function miniatura(m, fijos, propuesta, hueco) {
  const suyo = m.conObjeto || m;
  const i = actual.candidatos.indexOf(suyo);
  const abiertas = actual.alternativas && actual.alternativas.propuesta === propuesta && actual.alternativas.hueco === hueco;
  const sinObjeto = m.conObjeto
    ? `<span class="buscar-ficha-datos" title="${escaparHTML(t("Otro del equipo lleva {objeto}: con la cláusula de objetos, este va sin él", { objeto: nombre(suyo.poke.objeto) }))}">${t("Sin {objeto}", { objeto: escaparHTML(nombre(suyo.poke.objeto)) })}</span>`
    : "";
  return `
    <li>
      <button type="button" class="buscar-mini ${suyo === actual.elegido ? "elegida" : ""}" data-ficha="${i}"
        title="${escaparHTML(t("{nombre}: ver su ficha", { nombre: nombreDe(m.poke) }))}">
        ${imagenConRespaldo(urlsRetrato(m.poke), `class="buscar-retrato" alt="" draggable="false"`)}
        <span class="buscar-ficha-nombre">${escaparHTML(nombreDe(m.poke))}</span>
        <span class="buscar-ficha-datos">${t("Nv. {nivel}", { nivel: (m.original || m.poke).entreno.nivel })}</span>
        ${sinObjeto}
        ${fijos.has(suyo) ? `<span class="buscar-marca">${icono("candado")}</span>` : ""}
      </button>
      ${fijos.has(suyo) ? "" : `<button type="button" class="buscar-alternar ${abiertas ? "activo" : ""}" data-alternar="${propuesta}:${hueco}" aria-pressed="${abiertas}"
        title="${escaparHTML(t("Alternativas a {nombre}", { nombre: nombreDe(m.poke) }))}">${icono("intercambiar")}</button>`}
    </li>`;
}

// Debajo de un equipo propuesto: con quién se podría cambiar uno (los que mejor ocupan su hueco),
// con la nota que tendría el equipo; pulsando uno, se cambia
function pintarAlternativas(r, i) {
  const abiertas = actual.alternativas;
  if (!abiertas || abiertas.propuesta !== i) return "";
  const sale = r.miembros[abiertas.hueco];
  const filas = abiertas.lista.map((alt, k) => {
    const diferencia = Math.round(alt.nota) - Math.round(r.nota);
    return `
      <li>
        <button type="button" class="buscar-mini" data-cambiar="${k}" title="${escaparHTML(t("Cambiar a {sale} por {entra}", { sale: nombreDe(sale.poke), entra: nombreDe(alt.m.poke) }))}">
          ${imagenConRespaldo(urlsRetrato(alt.m.poke), `class="buscar-retrato" alt="" draggable="false"`)}
          <span class="buscar-ficha-nombre">${escaparHTML(nombreDe(alt.m.poke))}</span>
          <span class="buscar-ficha-datos">${t("Nv. {nivel}", { nivel: (alt.m.original || alt.m.poke).entreno.nivel })}</span>
          <span class="buscar-alternativa-nota"><b style="color:${colorNota(alt.nota)}">${Math.round(alt.nota)}</b>
            <small class="${diferencia < 0 ? "baja" : diferencia > 0 ? "sube" : ""}">${diferencia > 0 ? "+" : ""}${diferencia}</small></span>
        </button>
      </li>`;
  }).join("");
  return `
    <div class="buscar-alternativas">
      <h4>${t("En lugar de {nombre}", { nombre: escaparHTML(nombreDe(sale.poke)) })}</h4>
      ${filas
        ? `<ul class="buscar-alternativas-lista">${filas}</ul>`
        : `<p class="analisis-mensaje">${t("No queda nadie en la caja que pueda ocupar su hueco.")}</p>`}
    </div>`;
}

function propuesta(r, i) {
  const fijos = new Set([...actual.estados].filter(([, e]) => e === "fijo").map(([m]) => m));
  return `
    <li class="buscar-propuesta">
      <div class="analisis-nota">
        <span class="analisis-nota-numero" style="color:${colorNota(r.nota)}">${Math.round(r.nota)}</span>
        <span class="analisis-nota-palabra">${palabraNota(r.nota)}</span>
      </div>
      <ul class="buscar-propuesta-pokemon">${r.miembros.map((m, j) => miniatura(m, fijos, i, j)).join("")}</ul>
      <div class="buscar-propuesta-botones">
        <button type="button" class="boton-gris" data-ver="${i}">${icono("estadisticas")} ${t("Ver análisis")}</button>
        <button type="button" data-usar="${i}" class="boton-seccion">${t("Usar este equipo")}</button>
      </div>
      ${pintarAlternativas(r, i)}
    </li>`;
}

function pintarResultados() {
  if (!actual.resultados) return "";
  if (!actual.resultados.length) return `<p class="analisis-mensaje">${t("No queda nadie para buscar: quita alguno de «fuera».")}</p>`;
  return `
    <section class="analisis-seccion">
      <h3>${t("Los mejores equipos")}</h3>
      <ol class="buscar-propuestas">${actual.resultados.map(propuesta).join("")}</ol>
    </section>`;
}

function pintarPrincipal() {
  const fijos = [...actual.estados.values()].filter((e) => e === "fijo").length;
  const fuera = [...actual.estados.values()].filter((e) => e === "fuera").length;
  return `
    <div class="buscar-barra">
      <label class="buscar-elegir"><span>${t("La caja de")}</span>
        <select class="buscar-locke">
          ${actual.lockes.map((l) => `<option value="${escaparHTML(l.id)}" ${l.id === actual.locke.id ? "selected" : ""}>${escaparHTML(l.nombre)}</option>`).join("")}
        </select>
      </label>
      <p class="buscar-fuente">${textoFuente()}${textoRom()} ${escaparHTML(textoDeReglas(actual.reglas))}</p>
    </div>
    <fieldset class="buscar-ajustes">
      <legend>${t("Para todos")}</legend>
      ${AJUSTES.map(([id, texto, explica]) => `
        <label class="casilla-sesion" title="${t(explica)}">
          <input type="checkbox" data-ajuste="${id}" ${actual.ajustes[id] ? "checked" : ""}><span>${t(texto)}</span>
        </label>`).join("")}
      <label class="buscar-tope" title="${t("No se recomiendan las evoluciones a más nivel")}"><span>${t("Level cap")}</span>
        ${campoNumero(`<input type="number" data-tope min="1" max="100" value="${topePuesto() || ""}" placeholder="${topeSolo()}">`)}
      </label>
    </fieldset>
    <p class="analisis-explica">${t("Pulsa un Pokémon para ver su ficha. En sus esquinas, la ✕ lo deja fuera de la búsqueda y el candado lo fija (irá seguro en el equipo). La nota compara a cada uno con rivales de su nivel; con «Sin contar el nivel», todos como si tuvieran el del más alto.")}</p>
    ${actual.candidatos.length
      ? `<ul class="buscar-caja">${actual.candidatos.map(ficha).join("")}</ul>`
      : `<p class="analisis-mensaje">${t("No hay ningún Pokémon vivo en la caja de este locke.")}</p>`}
    <div class="buscar-acciones">
      <button type="button" class="boton-seccion buscar-buscar" ${actual.candidatos.length ? "" : "disabled"}>${icono("lupa")} ${t("Buscar los mejores equipos")}</button>
      <span class="buscar-cuenta">${t("{total} en la caja · {fijos} fijos · {fuera} fuera", { total: actual.candidatos.length, fijos, fuera })}</span>
    </div>
    <div class="buscar-resultados">${pintarResultados()}</div>`;
}

// ---------- La ficha (a la derecha) ----------

// Lo que no está en datos/ataques.json (los de estado y los de potencia variable): de PokeAPI,
// una vez por ataque
const infoAtaques = new Map(); // id -> promesa de { tipo, categoria, potencia }

function infoAtaque(id) {
  if (!infoAtaques.has(id)) {
    const promesa = pedirJSON(`${URL_API}move/${id}`).then((m) => ({
      tipo: m.type.name,
      categoria: { physical: "Físico", special: "Especial", status: "Estado" }[m.damage_class && m.damage_class.name] || "",
      potencia: m.power || null
    }));
    promesa.catch(() => infoAtaques.delete(id));
    infoAtaques.set(id, promesa);
  }
  return infoAtaques.get(id);
}

// Rojo (bajo) -> amarillo -> verde (alto), como las barras de las fichas de «Crear equipo»
function colorStat(valor) {
  const proporcion = Math.min(1, Math.max(0, (valor - 30) / 100));
  return `hsl(${Math.round(proporcion * 120)}, 70%, 45%)`;
}

// Un ataque como en las tarjetas de «Crear equipo»: del color de su tipo, con su categoría y
// potencia. Sin tipo (de estado): gris hasta que llega de PokeAPI.
function filaAtaque(a) {
  if (!a) return `<div class="ataque buscar-ataque-vacio">—</div>`;
  const fijo = actual.contexto.ataques.get(a.id);
  const tipo = (fijo && fijo.tipo) || a.tipo; // (el de su juego)
  const detalle = fijo ? `${t(fijo.clase === "fisico" ? "Físico" : "Especial")} · ${fijo.potencia}` : t(a.categoria || "");
  return `
    <div class="ataque ${tipo ? "" : "buscar-ataque-sin-tipo"}" data-ataque="${a.id}" style="${tipo ? `background:${coloresTipo[tipo]}` : ""}">
      ${tipo ? iconoTipo(tipo) : ""}
      <span class="ataque-nombre">${escaparHTML(nombre(a))}</span>
      <span class="ataque-tipo">${escaparHTML(detalle)}</span>
    </div>`;
}

// Los ataques que llegan de PokeAPI, en su sitio (si sigue enseñándose el mismo)
function completarAtaques(m) {
  for (const a of m.poke.ataques || []) {
    if (!a || a.tipo || actual.contexto.ataques.has(a.id)) continue;
    infoAtaque(a.id)
      .then((info) => {
        const fila = actual && actual.elegido === m && cuerpo.querySelector(`.buscar-lado [data-ataque="${a.id}"]`);
        if (!fila) return;
        fila.classList.remove("buscar-ataque-sin-tipo");
        fila.style.background = coloresTipo[info.tipo];
        fila.insertAdjacentHTML("afterbegin", iconoTipo(info.tipo));
        fila.querySelector(".ataque-tipo").textContent = info.potencia ? `${t(info.categoria)} · ${info.potencia}` : t(info.categoria);
      })
      .catch(() => {});
  }
}

function filaStat(i, base, final, entreno, conDetalle, nat) {
  const flecha = nat && nat.sube === i ? " ↑" : nat && nat.baja === i ? " ↓" : "";
  return `
    <div class="buscar-stat">
      <span class="buscar-stat-nombre">${STATS[i]}${flecha}</span>
      <span class="analisis-barra-fondo"><i style="width:${Math.min(100, (base / 180) * 100)}%;background:${colorStat(base)}"></i></span>
      <span class="buscar-stat-valor" title="${t("Base {base}", { base })}">${final}</span>
      ${conDetalle ? `<span class="buscar-stat-extra">${t("IV {iv} · EV {ev}", { iv: entreno.ivs[i], ev: entreno.evs[i] })}</span>` : ""}
    </div>`;
}

// Sus mejoras, calculadas la primera vez que se abre su ficha
function pintarMejorasDe(m) {
  if (!m.poke.conDetalle) return "";
  return `<h4>${t("Para mejorarlo")}</h4><div class="buscar-lado-mejoras">${m.mejoras
    ? listasDeMejoras(m.mejoras.ahora, m.mejoras.luego)
    : `<p class="analisis-mensaje">${t("Buscando mejoras...")}</p>`}</div>`;
}

// (puede que haya que descargar qué MT aprende: se pinta cuando llega, si sigue enseñándose el mismo)
async function completarMejoras(m) {
  if (!m.poke.conDetalle || m.mejoras) return;
  const { contexto, mochila, aprende } = actual;
  try {
    if (aprende) await aprende.preparar([m.poke]);
    m.mejoras = mejorasDe(m, contexto, mochila || objetosHabituales(contexto.gen), { puede: aprende && aprende.puede });
  } catch (error) {
    console.error(error);
  }
  const caja = actual && actual.elegido === m && cuerpo.querySelector(".buscar-lado-mejoras");
  if (!caja) return;
  caja.innerHTML = m.mejoras ? listasDeMejoras(m.mejoras.ahora, m.mejoras.luego) : `<p class="analisis-mensaje">${t("No he podido buscar mejoras.")}</p>`;
}

function pintarFicha() {
  const m = actual.elegido;
  if (!m) {
    return `<p class="buscar-lado-reposo">${t("Pulsa un Pokémon para ver su ficha: ataques, habilidad, objeto, estadísticas y el porqué de su nota.")}</p>`;
  }
  const p = m.poke;
  const entreno = entrenoDe(p);
  const nat = p.conDetalle && p.entreno.naturaleza ? NATURALEZAS.find((n) => n.id === p.entreno.naturaleza) : null;
  const finales = statsFinales(p) || p.stats;
  const chips = (p.tipos || [])
    .map((tipo) => `<span class="chip" style="background:${coloresTipo[tipo]}">${iconoTipo(tipo)} ${tiposEs[tipo]}</span>`)
    .join("");
  const objeto = p.objeto
    ? `${imagenConRespaldo(urlsIconoObjeto(p.objeto.en), `class="icono-objeto" alt="" data-quitar-si-falla`)}
       <span class="ataque-tipo">${t("Objeto")}</span><span class="ataque-nombre">${escaparHTML(nombre(p.objeto))}</span>`
    : `<span class="ataque-tipo">${t("Objeto")}</span><span class="ataque-nombre">${t("Sin objeto")}</span>`;
  const notas = m.notas
    .map((n) => `<li class="${n.bien === true ? "bien" : n.bien === false ? "mal" : ""}">${escaparHTML(n.texto)}</li>`)
    .join("");

  return `
    <button type="button" class="buscar-lado-cerrar" data-cerrar-ficha title="${t("Cerrar")}" aria-label="${t("Cerrar")}">${icono("aspa")}</button>
    <div class="buscar-lado-cabeza">
      ${imagenConRespaldo(urlsRetrato(p), `class="buscar-lado-retrato" alt="" draggable="false"`)}
      <div class="buscar-lado-nombre">
        <h3>${escaparHTML(nombreDe(p))}${iconoPotencial(m, { nivel: m.potencialNivel })}</h3>
        <span>${p.mote ? `${escaparHTML(nombre(p))} · ` : ""}${textoNivel(m)}${nat ? ` · ${escaparHTML(nombre(nat))}` : ""}</span>
        <div class="chips">${chips}</div>
      </div>
      <div class="analisis-nota">
        <span class="analisis-nota-numero" style="color:${colorNota(m.nota)}">${Math.round(m.nota)}</span>
        <span class="analisis-nota-palabra">${palabraNota(m.nota)}</span>
      </div>
    </div>
    <div class="analisis-barras">
      ${barra(t("stat|Ataque"), m.ataque)}
      ${barra(t("Aguante"), m.aguante)}
      ${barra(t("stat|Velocidad"), m.velocidad)}
    </div>
    ${p.conDetalle
      ? `<div class="buscar-lado-cosas">
           <div class="ataque habilidad"><span class="ataque-tipo">${t("Habilidad")}</span><span class="ataque-nombre">${p.habilidad ? escaparHTML(nombre(p.habilidad)) : "—"}</span></div>
           <div class="ataque objeto">${objeto}</div>
         </div>
         <div class="buscar-lado-ataques">${[0, 1, 2, 3].map((j) => filaAtaque((p.ataques || [])[j])).join("")}</div>`
      : `<p class="analisis-explica">${t("De este solo se sabe la especie y el nivel: lee el archivo de la partida para ver sus ataques, habilidad, objeto, IVs y EVs.")}</p>`}
    ${pintarMejorasDe(m)}
    <h4>${t("Estadísticas")}</h4>
    <div class="buscar-lado-stats">${p.stats.map((base, i) => filaStat(i, base, finales[i], entreno, p.conDetalle, nat)).join("")}</div>
    ${notas ? `<h4>${t("El porqué de su nota")}</h4><ul class="analisis-notas">${notas}</ul>` : ""}`;
}

// Una barra de 0 a 100, como las del análisis
function barra(etiqueta, nota) {
  return `
    <div class="analisis-barra">
      <span class="analisis-barra-nombre">${etiqueta}</span>
      <span class="analisis-barra-fondo"><i style="width:${Math.round(nota)}%;background:${colorNota(nota)}"></i></span>
      <span class="analisis-barra-valor">${Math.round(nota)}</span>
    </div>`;
}

// ---------- Pintar ----------

function pintar() {
  const antes = cuerpo.querySelector(".buscar-principal");
  const scroll = antes ? antes.scrollTop : 0;
  dialogo.classList.add("con-caja");
  cuerpo.innerHTML = `
    <div class="buscar-rejilla ${actual.elegido ? "con-ficha" : ""}">
      <div class="buscar-principal">${pintarPrincipal()}</div>
      <aside class="buscar-lado">${pintarFicha()}</aside>
    </div>`;
  cuerpo.querySelector(".buscar-principal").scrollTop = scroll;
  if (actual.elegido) {
    completarAtaques(actual.elegido);
    completarMejoras(actual.elegido);
  }
}

// Solo la ficha y la marca del elegido (la caja no se vuelve a pintar: no se mueve)
function verFicha(m) {
  actual.elegido = m;
  for (const marcado of cuerpo.querySelectorAll(".elegida")) marcado.classList.remove("elegida");
  const i = actual.candidatos.indexOf(m);
  for (const boton of cuerpo.querySelectorAll(`[data-ficha="${i}"]`)) boton.closest(".buscar-ficha, .buscar-mini")?.classList.add("elegida");
  cuerpo.querySelector(".buscar-rejilla").classList.toggle("con-ficha", Boolean(m));
  const lado = cuerpo.querySelector(".buscar-lado");
  lado.innerHTML = pintarFicha();
  lado.scrollTop = 0;
  if (m) {
    completarAtaques(m);
    completarMejoras(m);
  }
}

// Fijo o fuera: el mismo botón otra vez lo quita
async function marcar(m, estado) {
  if (actual.estados.get(m) === estado) {
    actual.estados.delete(m);
  } else {
    const fijos = [...actual.estados.values()].filter((e) => e === "fijo").length;
    if (estado === "fijo" && fijos >= MAX_FIJOS) {
      await avisar(t("Ya hay 6 fijos: quita alguno antes."));
      return;
    }
    actual.estados.set(m, estado);
  }
  actual.resultados = null; // ya no valen
  actual.alternativas = null;
  pintar();
}

// Las alternativas a uno de un equipo propuesto (el mismo botón otra vez las cierra)
function verAlternativas(propuesta, hueco) {
  const abiertas = actual.alternativas;
  if (abiertas && abiertas.propuesta === propuesta && abiertas.hueco === hueco) {
    actual.alternativas = null;
  } else {
    const r = actual.resultados[propuesta];
    const libres = actual.candidatos.filter((m) => actual.estados.get(m) !== "fuera");
    const lista = alternativasEn(r.miembros, hueco, libres, { clausulaObjetos: Boolean(actual.ajustes.clausulaObjetos) });
    actual.alternativas = { propuesta, hueco, lista };
  }
  pintar();
}

// Cambia uno del equipo propuesto por la alternativa k (la propuesta se queda en su sitio)
function cambiarPorAlternativa(k) {
  const { propuesta, lista } = actual.alternativas;
  const alt = lista[k];
  actual.resultados[propuesta] = { miembros: alt.miembros, nota: alt.nota };
  actual.alternativas = null;
  pintar();
}

async function buscar(boton) {
  boton.disabled = true;
  boton.innerHTML = `${icono("lupa")} ${t("Buscando...")}`;
  // Que se vea el «Buscando...» antes de ponerse a hacer cuentas
  await new Promise((resolver) => setTimeout(resolver, 30));
  const fijos = actual.candidatos.filter((m) => actual.estados.get(m) === "fijo");
  const libres = actual.candidatos.filter((m) => !actual.estados.get(m));
  actual.resultados = buscarEquipos(fijos, libres, { clausulaObjetos: Boolean(actual.ajustes.clausulaObjetos) });
  actual.alternativas = null;
  pintar();
  cuerpo.querySelector(".buscar-resultados").scrollIntoView({ behavior: "smooth", block: "start" });
}

// Pasa el equipo a «Crear equipo», con todo lo que se sabe de cada uno (como «Copiar a Mis
// equipos» de la partida: un paste de Showdown que se importa)
async function usar(r, boton) {
  if (hayCambiosSinGuardar()) {
    const seguro = await confirmar(t("Tienes cambios sin guardar en el equipo de «Crear equipo». ¿Cambiarlo por este de todas formas?"), {
      aceptar: t("Cambiar"), peligro: true
    });
    if (!seguro) return;
  }
  boton.disabled = true;
  boton.textContent = t("Pasando...");
  try {
    const [{ pasteDeEquipo, prepararConversion }, { pokemonDePaste }] = await Promise.all([
      import("../partida/convertir.js"),
      import("./importar.js")
    ]);
    await prepararConversion();
    const { pokemon, problemas } = await pokemonDePaste(pasteDeEquipo(r.miembros.map((m) => m.poke.partida)));
    reemplazarEquipo(pokemon, actual.locke.nombre, null);
    recordarMochila(actual.mochila, actual.locke.nombre, actual.aprende, evolucionesDelLocke(), actual.locke.id);
    dialogo.close();
    apuntarHecho("buscar-equipo");
    alUsar(problemas);
    alUsarFuera();
    alUsarFuera = () => {};
  } catch (error) {
    console.error(error);
    boton.disabled = false;
    boton.textContent = t("Usar este equipo");
    avisar(t("No he podido pasar el equipo a «Crear equipo». Revisa tu conexión y vuelve a probar."));
  }
}

// Desde fuera de «Crear equipo» (la ventana de la partida de un locke), ya con ese locke.
// alAlUsar(): el equipo elegido ya está en «Crear equipo» (además de lo de iniciarBuscar)
export function abrirBuscar(idLocke, alAlUsar = () => {}) {
  alUsarFuera = alAlUsar;
  abrir(idLocke);
}

// alAlUsar(problemas): el equipo ya está en «Crear equipo» (problemas: lo que no se reconoció)
export function iniciarBuscar(alAlUsar) {
  alUsar = alAlUsar;
  document.getElementById("buscar-equipo").addEventListener("click", () => {
    alUsarFuera = () => {};
    abrir();
  });
  document.getElementById("buscar-equipo-cerrar").addEventListener("click", () => dialogo.close());

  cuerpo.addEventListener("click", (e) => {
    if (!actual) return;
    const boton = e.target.closest("button");
    if (!boton) return;
    const candidato = (clave) => actual.candidatos[Number(boton.dataset[clave])];
    if (boton.dataset.ficha !== undefined) verFicha(candidato("ficha"));
    else if (boton.dataset.fijar !== undefined) marcar(candidato("fijar"), "fijo");
    else if (boton.dataset.fuera !== undefined) marcar(candidato("fuera"), "fuera");
    else if (boton.dataset.cerrarFicha !== undefined) verFicha(null);
    else if (boton.dataset.alternar !== undefined) {
      const [propuesta, hueco] = boton.dataset.alternar.split(":").map(Number);
      verAlternativas(propuesta, hueco);
    } else if (boton.dataset.cambiar !== undefined) cambiarPorAlternativa(Number(boton.dataset.cambiar));
    else if (boton.matches(".buscar-buscar")) buscar(boton);
    else if (boton.matches(".buscar-rom")) cuerpo.querySelector(".buscar-rom-archivo").click();
    else if (boton.matches(".buscar-leer")) {
      cargarLocke(actual.locke, actual.lockes, true).catch((error) => {
        console.error(error);
        mensaje(t("No he podido leer la caja. Vuelve a probar en un momento."));
      });
    } else if (boton.dataset.ver !== undefined) {
      const r = actual.resultados[Number(boton.dataset.ver)];
      mostrarAnalisis(r.miembros, actual.mochila ? {
        objetos: actual.mochila, nombre: actual.locke.nombre, aprende: actual.aprende,
        evoluciones: evolucionesDelLocke()
      } : { objetos: null, aprende: actual.aprende, evoluciones: evolucionesDelLocke() }, {
        clausulaObjetos: Boolean(actual.ajustes.clausulaObjetos),
        reglas: actual.reglas
      });
    } else if (boton.dataset.usar !== undefined) usar(actual.resultados[Number(boton.dataset.usar)], boton);
  });

  cuerpo.addEventListener("change", (e) => {
    if (actual && e.target.dataset.ajuste) cambiarAjuste(e.target.dataset.ajuste, e.target.checked);
    if (actual && e.target.matches(".buscar-rom-archivo") && e.target.files.length) {
      leerRom([...e.target.files]).catch((error) => {
        console.error(error);
        mensaje(t("No he podido leer la caja. Vuelve a probar en un momento."));
      });
      return;
    }
    if (actual && e.target.dataset.tope !== undefined) cambiarTope(e.target.value);
    if (!actual || !e.target.matches(".buscar-locke")) return;
    const locke = actual.lockes.find((l) => l.id === e.target.value);
    if (locke) {
      cargarLocke(locke, actual.lockes).catch((error) => {
        console.error(error);
        mensaje(t("No he podido leer la caja. Vuelve a probar en un momento."));
      });
    }
  });
}
