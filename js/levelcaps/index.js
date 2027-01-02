// Sección «Level caps»: combates importantes de cada juego con el nivel máximo permitido.
// Los combates de cada juego están en ./datos.js y sus retratos en ./retratos.js.
//
// En «Personalizado» cada uno se hace los suyos (js/comun/personalizados.js). Con «Editar»
// la misma lista pasa a tener casillas: título, nombre, lugar, nivel e imagen (un personaje
// de la web o una subida), y botones para moverlos, quitarlos y añadir más.

import {
  textoDeCombate, etiquetaDe, claveCombate, combatesDelJuego, kantoEnCaps, cambiarKantoEnCaps,
  DIFICULTADES, tieneDificultad, dificultadDeCaps, cambiarDificultadDeCaps, nivelDeCombate,
  cambiaConLaVersion, otraVersionDeCaps, cambiarOtraVersionDeCaps
} from "./datos.js";
import { retratoDeLaWeb } from "./retratos.js";
import { equipoDe } from "./equipos.js";
import { abrirElegirImagen } from "./elegir-imagen.js";
import { crearSelectorJuego, CLAVE_MULTIPLICADOR_CAPS } from "../comun/selector-juego.js";
import { leer, escribir, alCambiar } from "../comun/almacen.js";
import { CLAVE_AJUSTES } from "../comun/claves-ajustes.js";
import { deslizarElegidos } from "../comun/deslizadores.js";
import { imagenConRespaldo, urlsRetrato } from "../comun/imagenes.js";
import { estadoGuardado, guardarEstado } from "../comun/recordar.js";
import { escaparHTML } from "../comun/utilidades.js";
import { icono } from "../comun/iconos.js";
import { campoNumero } from "../comun/numero.js";
import { capsPropios, tipoDeCombate, MAX_COMBATES } from "../comun/personalizados.js";
import { apuntarEnLockesDelJuego, claveDeProgresoActual, lockeDeProgreso, lockePorId, versionJugada, alCambiarLockes } from "../comun/lockes.js";
import { crearFilaLockes, pintarFilaLockes, firmaLockes } from "../comun/progreso-lockes.js";
import { combatesDeMedallas, medallasDelJuego, rotuloDeMedallas } from "../comun/medallas.js";
import { confirmar, avisar } from "../comun/ventanas.js";
import { t } from "../comun/idioma.js";

function retrato(c, clase = "cap-retrato") {
  const url = juego.propio ? c.imagen : retratoDeLaWeb(juego.id, c.nombre);
  if (!url) return "";
  return imagenConRespaldo([url], `class="${clase}" alt="" loading="lazy" data-quitar-si-falla`);
}

// NO cambiar estas claves: si se cambian, se pierden los combates marcados como superados
const CLAVE_SUPERADOS = "poketeams-levelcaps-v2"; // { idJuego: [claveCombate, ...] }
const CLAVE_JUEGO = "poketeams-levelcaps-juego-v1";
const CLAVE_MULTIPLICADOR = CLAVE_MULTIPLICADOR_CAPS; // { idJuego: 1.5, ... }

// Multiplicador de nivel (randomizers que suben el nivel de los entrenadores)
const MULTIPLICADOR_MIN = 0.5;
const MULTIPLICADOR_MAX = 3;
const MULTIPLICADOR_PASO = 0.1;

const vista = document.getElementById("vista-levelcaps");
const selector = vista.querySelector(".selector-juego");
const barra = vista.querySelector(".barra-nuzlocke");
const resumen = vista.querySelector(".caps-resumen"); // el multiplicador y «Desmarcar todo» (van en la barra)
const arriba = vista.querySelector(".caps-arriba");    // el próximo combate y las medallas
const proximo = arriba.querySelector(".caps-proximo");
const medallasCaja = arriba.querySelector(".caps-medallas");
const lista = vista.querySelector(".caps-lista");
const valorMultiplicador = vista.querySelector(".multiplicador-valor");
const editar = vista.querySelector(".juego-editar");

let juego = null;
let combates = [];
let superados = new Set();
let multiplicador = 1;
let dificultad = "normal"; // la del juego, si la tiene (Boundless): ver ./datos.js
let version = "";           // la que se juega («Ultraluna»), si se sabe, en los juegos que cambian con ella
let otraVersion = false;    // si toca la segunda (Luna, Ultraluna): ver ./datos.js
const guardados = leer(CLAVE_SUPERADOS, {});
const multiplicadores = leer(CLAVE_MULTIPLICADOR, {});

let editando = false;       // la lista propia abierta, con casillas para cambiarla
let abrirEditando = false;  // la próxima lista que se abra, ya en modo editar (al crearla)
let callado = false;        // guardando desde el editor: no se vuelve a pintar (se perdería el foco)

// Nivel con el multiplicador y la dificultad aplicados
function nivel(c) {
  return nivelDeCombate(c, multiplicador);
}

function textoNivel(c) {
  return c.aprox ? `≈${nivel(c)}` : String(nivel(c));
}

function tituloNivel(c) {
  const partes = [];
  if (multiplicador !== 1 || c.suma) partes.push(t("Nivel original: {nivel}", { nivel: c.nivel }));
  if (c.aprox) partes.push(t("Nivel aproximado, sin verificar del todo"));
  return partes.length ? `title="${partes.join(". ")}"` : "";
}

function pintarMultiplicador() {
  // Con un decimal, salvo los de un randomizer (×1,05)
  const decimales = Math.abs(multiplicador * 10 - Math.round(multiplicador * 10)) < 1e-9 ? 1 : 2;
  valorMultiplicador.textContent = `×${multiplicador.toFixed(decimales)}`;
}

function cambiarMultiplicador(paso) {
  // Se redondea a un decimal para que no se acumulen errores (1.1 + 0.1 = 1.2000000000000002)
  const nuevo = Math.round((multiplicador + paso) * 10) / 10;
  multiplicador = Math.min(MULTIPLICADOR_MAX, Math.max(MULTIPLICADOR_MIN, nuevo));
  multiplicadores[juego.id] = multiplicador;
  escribir(CLAVE_MULTIPLICADOR, multiplicadores);
  pintarMultiplicador();
  pintarLista();
}

// ---------- Dificultad ----------
//
// Fácil, Normal o Reto, en los juegos que la tienen (Boundless), al lado de los juegos. Con la partida vinculada se
// pone sola al leerla, así que no se vuelve a la de antes al recargar (data-sin-recordar).

const selectorDificultad = document.createElement("div");
selectorDificultad.className = "caps-dificultad";
selectorDificultad.hidden = true;
selectorDificultad.dataset.sinRecordar = "";
selectorDificultad.setAttribute("role", "group");
selectorDificultad.setAttribute("aria-label", t("Dificultad"));
selectorDificultad.innerHTML = DIFICULTADES
  .map(([id, nombre]) => `<button type="button" data-dificultad="${id}">${escaparHTML(t(nombre))}</button>`).join("");

function pintarDificultad() {
  selectorDificultad.hidden = !juego || juego.propio || !tieneDificultad(juego.id);
  for (const boton of selectorDificultad.children) {
    const elegido = boton.dataset.dificultad === dificultad;
    boton.classList.toggle("elegido", elegido);
    boton.setAttribute("aria-pressed", elegido);
  }
  deslizarElegidos(barra, ".caps-dificultad");
}

// ---------- Medallas ----------
//
// Las del juego (js/comun/medallas.js), cada una con su gimnasio de la lista: se ven en
// color las de los gimnasios superados. En Alola, los cristales Z de las pruebas. Los personalizados no tienen.

let medallaDe = new Map(); // claveCombate -> { imagen, nombre }

function calcularMedallas() {
  medallaDe = new Map();
  if (!juego || juego.propio) return [];
  // La posición de cada medalla es la de su gimnasio en la lista tal cual (los de cualquier orden se mueven al
  // marcarlos) y solo cuentan los gimnasios que salen (sin Kanto, las de Kanto no)
  const gimnasios = combatesDeMedallas(juego.id);
  const salen = new Map(combates.map((c) => [claveCombate(c), c]));
  return medallasDelJuego(juego.id).map((medalla) => {
    const combate = gimnasios[medalla.gimnasio] && salen.get(claveCombate(gimnasios[medalla.gimnasio]));
    if (combate) medallaDe.set(claveCombate(combate), medalla);
    return { ...medalla, combate };
  });
}

function imagenMedalla(medalla, clase) {
  const nombre = escaparHTML(medalla.cristal || medalla.nombre);
  return `<img class="${clase} ${medalla.cristal ? "cristal" : ""}" src="${medalla.imagen}" alt="${nombre}" title="${nombre}" loading="lazy">`;
}

// ---------- Arriba: el próximo combate en grande y, a su lado, las medallas y el progreso ----------
//
// (Diseño «El próximo, en grande», elegido el 2026-11-27.) El próximo combate, en un parche grande del
// color de su tipo: su retrato, dónde es, su nombre, tu level cap y «Superado». A su lado, un bloque con
// las medallas del juego (en gris las que faltan) y el progreso. Sin medallas (los personalizados),
// solo el progreso.

function pintarResumen() {
  // Los combates de secciones aparte (p. ej. líderes de otras regiones) no cuentan
  const propios = combates.filter((c) => !c.seccion);
  const fuera = !propios.length || (juego.propio && editando);
  resumen.hidden = fuera;
  arriba.hidden = fuera;
  if (fuera) return;

  const hechos = propios.filter((c) => superados.has(claveCombate(c))).length;
  const siguiente = propios.find((c) => !superados.has(claveCombate(c)));
  pintarProximo(siguiente);

  const medallas = calcularMedallas().filter((m) => m.combate);
  medallasCaja.classList.toggle("sin-medallas", !medallas.length);
  medallasCaja.querySelector(".caps-medallas-cabeza").innerHTML = medallas.length
    ? `<h3>${icono("trofeo")} ${rotuloDeMedallas(juego.id)}</h3>`
    : `<h3>${icono("escudo")} ${t("Progreso")}</h3>`;
  const fila = medallasCaja.querySelector(".caps-medallas-fila");
  fila.style.setProperty("--columnas", medallas.length > 12 ? 8 : medallas.length > 8 ? 6 : 4);
  // Sin medallas, en su sitio la cuenta en grande
  fila.innerHTML = medallas.length
    ? medallas.map((m) => imagenMedalla(m, `caps-medalla-imagen ${superados.has(claveCombate(m.combate)) ? "ganada" : ""}`)).join("")
    : `<b class="caps-cuenta">${hechos}<small>/${propios.length}</small></b>`;
  medallasCaja.querySelector(".caps-progreso").innerHTML = `
    <div class="caps-progreso-texto">
      <span>${t("Progreso")}</span>
      <span>${t("{hechos} de {total} combates", { hechos, total: propios.length })}</span>
    </div>
    <div class="caps-pista"><i style="width: ${(hechos / propios.length) * 100}%"></i></div>`;
}

// ---------- El equipo del próximo combate ----------
//
// Lo que lleva el líder en el juego normal (./equipos.js), debajo de su nombre. En un randomlocke no sale nunca: no
// saber qué saca es parte de la gracia (pedido el 2027-01-01), y además no sería ese. Sin un locke de este juego no se
// sabe si la ROM es random: sale un botón para verlo.

// Lo elegido y lo ya destapado, mientras dure la pestaña: { vistos: { idJuego: true }, opciones: { "xy|inicial": "1" } }
const delEquipo = estadoGuardado("levelcaps-equipo", { vistos: {}, opciones: {} });
let especies = null; // js/comun/evoluciones-rom.js, con los nombres ya cargados

function esRandom(locke) {
  if (locke.randomizer) return true;
  const normas = locke.normas || {};
  const textos = [locke.nombre, locke.tipo && locke.tipo.nombre, normas.nombre, ...(normas.lista || []).map((norma) => norma.nombre)];
  return textos.some((texto) => /random/i.test(texto || ""));
}

// "no" (random: nada), "boton" (no se sabe) o "si"
function comoVerEquipo() {
  if (juego.propio || multiplicador !== 1) return "no"; // (el multiplicador es cosa de los randomizers)
  const locke = lockePorId(lockeDeProgreso(juego.id, "capsPropios"));
  if (locke) return esRandom(locke) ? "no" : "si";
  return delEquipo.vistos[juego.id] ? "si" : "boton";
}

function plantillaEquipo(c) {
  const como = comoVerEquipo();
  const suyo = como === "no" ? null : equipoDe(juego.id, claveCombate(c));
  if (!suyo) return "";
  if (como === "boton") {
    return `<button type="button" class="caps-ver-equipo" title="${t("El del juego sin randomizar")}">${icono("pokeball")} ${t("Ver su equipo")}</button>`;
  }
  if (!especies) cargarEspecies();
  const nombreDe = (especie) => (especies ? especies.nombreEspecie(especie) : "");
  const guardada = delEquipo.opciones[`${juego.id}|${suyo.segun}`];
  const elegida = suyo.opciones.find((cada) => String(cada.id) === guardada) || suyo.opciones[0];
  const opciones = suyo.opciones.length < 2 ? "" : `
    <div class="caps-equipo-segun" role="group" aria-label="${suyo.segun === "inicial" ? t("Tu inicial") : t("Versión")}">
      <span>${suyo.segun === "inicial" ? t("Tu inicial") : t("Versión")}</span>
      ${suyo.opciones.map((cada) => `<button type="button" data-segun="${escaparHTML(`${juego.id}|${suyo.segun}`)}" data-opcion="${escaparHTML(String(cada.id))}"
        class="${cada === elegida ? "elegida" : ""}" aria-pressed="${cada === elegida}">${escaparHTML(typeof cada.id === "number" ? nombreDe(cada.id) : t(cada.id))}</button>`).join("")}
    </div>`;
  return `
    <div class="caps-equipo">
      ${opciones}
      <ol class="caps-equipo-fila">
        ${elegida.equipo.map(({ especie, nivel: suNivel }) => `
          <li title="${escaparHTML(nombreDe(especie))}">
            ${imagenConRespaldo(urlsRetrato(especies ? especies.retratoDe(especie) : { id: especie }), `alt="${escaparHTML(nombreDe(especie))}" data-quitar-si-falla`)}
            <b>${escaparHTML(nombreDe(especie))}</b>
            <span>${t("Nv. {nivel}", { nivel: nivel({ ...c, nivel: suNivel }) })}</span>
          </li>`).join("")}
      </ol>
    </div>`;
}

// Los nombres y las formas, la primera vez que hacen falta
let cargandoEspecies = null;
function cargarEspecies() {
  cargandoEspecies ??= Promise.all([import("../comun/evoluciones-rom.js"), import("../comun/datos.js").then((m) => m.cargarDatos())])
    .then(async ([modulo]) => {
      await modulo.cargarFormas();
      especies = modulo;
      if (juego && !vista.hidden) pintarResumen();
    })
    .catch((error) => {
      cargandoEspecies = null;
      console.error(error);
    });
}

// El parche del próximo combate (del color de su tipo). Con todo superado, lo dice.
function pintarProximo(c) {
  proximo.className = `caps-proximo ${c ? escaparHTML(c.tipo) : "terminado"}`;
  if (!c) {
    proximo.dataset.clave = "";
    proximo.innerHTML = `
      <span class="caps-proximo-fin">${icono("trofeo")}</span>
      <div class="caps-proximo-textos">
        <strong class="caps-proximo-nombre">${t("¡Has superado todos los combates de este juego!")}</strong>
      </div>`;
    return;
  }
  const clave = claveCombate(c);
  proximo.dataset.clave = clave;
  const donde = [etiquetaDe(c), c.lugar ? textoDeCombate(c.lugar) : ""].filter(Boolean).join(" · ");
  proximo.innerHTML = `
    ${retrato(c, "caps-proximo-retrato") || `<span class="caps-proximo-retrato hueco">${icono("escudo")}</span>`}
    <div class="caps-proximo-textos">
      <span class="caps-chapa">${c.libre ? t("Próximo gimnasio: el que elijas") : t("Próximo combate")}</span>
      ${donde ? `<span class="caps-proximo-donde">${escaparHTML(donde)}</span>` : ""}
      <strong class="caps-proximo-nombre">${escaparHTML(textoDeCombate(c.nombre || c.etiqueta))}</strong>
    </div>
    ${plantillaEquipo(c)}
    <div class="caps-proximo-cap">
      <span class="caps-leyenda">${t("Tu level cap")}</span>
      <b ${tituloNivel(c)}>${textoNivel(c)}</b>
      <button type="button" class="caps-superar" data-superar="${escaparHTML(clave)}">${icono("visto")} ${t("Superado")}</button>
    </div>`;
}

// ---------- Abajo: la ruta entera, en una fila ----------
//
// Cada tramo (Gimnasios, Alto Mando, Campeón, Kanto, una sección aparte...) con su cabecera pequeña de su
// color encima de sus combates; los tramos se reparten el ancho según cuántos combates llevan y, si no
// caben en una línea, pasan a la siguiente (y los combates de un tramo largo, también). Cada combate, una
// ficha: superado, en relieve con su insignia verde ✓; sin superar, un hueco hundido; el próximo, un
// parche de su color. Toda la ficha es la casilla de superado. Todo escapado: los personalizados los
// escribe la gente.

function filaCombate(c, siguiente) {
  const clave = claveCombate(c);
  const hecho = superados.has(clave);
  const nombre = textoDeCombate(c.nombre || c.etiqueta);
  const donde = [etiquetaDe(c), c.lugar ? textoDeCombate(c.lugar) : ""].filter(Boolean).join(" · ");
  const medalla = medallaDe.get(clave);
  return `
    <li class="cap ${escaparHTML(c.tipo)} ${hecho ? "superado" : ""} ${siguiente ? "siguiente" : ""}" title="${escaparHTML(donde)}">
      <label>
        <input type="checkbox" data-clave="${escaparHTML(clave)}" ${hecho ? "checked" : ""} aria-label="${escaparHTML(nombre)}">
        ${retrato(c) || `<span class="cap-retrato"></span>`}
        <span class="cap-nombre">${escaparHTML(nombre)}</span>
        <span class="cap-nivel" ${tituloNivel(c)}>${t("Nv. {nivel}", { nivel: textoNivel(c) })}</span>
        <span class="cap-medalla">${medalla ? imagenMedalla(medalla, `cap-medalla-imagen ${hecho ? "ganada" : ""}`) : ""}</span>
      </label>
      ${c.otro && !version ? plantillaOtraVersion(c.otro.nombre) : ""}
    </li>`;
}

// El rival que cambia con la versión del juego (Gumshoos en Sol, Raticate de Alola en Luna): si no se sabe a cuál se juega
// (sin partida vinculada), un botón debajo de la medalla para cambiarlo por el otro
function plantillaOtraVersion(elOtro) {
  const texto = escaparHTML(t("Cambiar por {nombre}", { nombre: textoDeCombate(elOtro) }));
  return `<div class="cap-otro-hueco"><button type="button" class="cap-otro" data-otra-version title="${texto}" aria-label="${texto}">${icono("intercambiar")}</button></div>`;
}

function cambiarDeVersion() {
  otraVersion = !otraVersion;
  cambiarOtraVersionDeCaps(claveGuardado(), otraVersion);
  pintarLista();
  const boton = lista.querySelector("[data-otra-version]");
  if (!boton) return;
  boton.focus({ preventScroll: true });
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  // El retrato nuevo, como al darle la vuelta a una carta (y el del parche grande, si es el que toca)
  const ficha = boton.closest(".cap");
  const retratos = [ficha.querySelector(".cap-retrato"), ficha.classList.contains("siguiente") && proximo.querySelector(".caps-proximo-retrato")];
  for (const cada of retratos) if (cada) cada.animate([{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }], { duration: 220, easing: "ease-out" });
}

// El título de cada tramo: el suyo si lo tiene (Kanto) o el de su sección; si no, por el tipo de combate
// (los de la historia y los de después de la Liga, por su etiqueta: «Copa de Campeones», «Castillo de N»...)
const TITULOS_TIPO = { gimnasio: t("Gimnasios"), prueba: t("Pruebas"), "alto-mando": t("Alto Mando"), campeon: t("Campeón") };

function tituloDeTipo(c) {
  if (c.tipo === "campeon" && c.mujer) return t("Campeona");
  return TITULOS_TIPO[c.tipo] || etiquetaDe(c) || t("Combates");
}

// Los combates en tramos seguidos: [{ titulo, tipo, combates }]
function agrupar(lista) {
  const grupos = [];
  let tramo = null; // un tramo propio sigue hasta la siguiente sección
  for (const c of lista) {
    // (Kanto no: va en su propia fila, con las cabeceras de siempre: Gimnasios, Monte Plateado...)
    if (c.tramo && c.opcional !== "kanto") tramo = c.tramo;
    const titulo = c.seccion ? textoDeCombate(c.seccion) : tramo ? textoDeCombate(tramo) : tituloDeTipo(c);
    const ultimo = grupos[grupos.length - 1];
    if (ultimo && ultimo.titulo === titulo && !(c.tramo && c.opcional !== "kanto")) ultimo.combates.push(c);
    else grupos.push({ titulo, tipo: c.seccion ? "historia" : tramo ? "gimnasio" : c.tipo, combates: [c] });
  }
  return grupos;
}

function plantillaGrupo(grupo, siguiente) {
  const n = grupo.combates.length;
  return `
    <li class="caps-grupo ${escaparHTML(grupo.tipo)}" style="--n: ${Math.max(n, 1)}">
      <div class="caps-banda"><span class="caps-banda-nombre">${escaparHTML(grupo.titulo)}</span></div>
      <ol class="caps-fila">${grupo.combates.map((c) => filaCombate(c, c === siguiente)).join("")}</ol>
    </li>`;
}

// Kanto en HeartGold / SoulSilver (opcional): el interruptor de jugarlo, suelto debajo de la ruta (ocupa
// toda la línea, así lo de Kanto empieza en una nueva). Sin contenedor alrededor: él ya es una pieza
function plantillaOpcionKanto() {
  return `
    <li class="caps-kanto">
      <label class="caps-kanto-opcion">
        <span class="caps-kanto-nombre">${escaparHTML(textoDeCombate("Kanto"))}</span>
        <input type="checkbox" class="interruptor" data-opcional="kanto" ${kantoEnCaps() ? "checked" : ""}>
        ${t("Lo juego (opcional, después de la Liga)")}
      </label>
    </li>`;
}

// Un hueco invisible al final de una fila más corta que la de arriba: así sus fichas miden lo mismo
function relleno(n) {
  return n > 0 ? `<li class="caps-grupo caps-relleno" style="--n: ${n}" aria-hidden="true"></li>` : "";
}

function pintarLista() {
  // Fuera del editor, la fila de fichas
  lista.classList.remove("caps-ruta");
  lista.classList.toggle("caps-tira", !(juego.propio && editando));
  if (juego.propio && editando) {
    pintarEditor();
    pintarResumen();
    return;
  }

  if (!combates.length) {
    lista.innerHTML = `<li class="caps-vacio">${t("Sin combates.")}</li>`;
    pintarResumen();
    return;
  }

  combates = visibles(); // los de cualquier orden cambian de sitio y de tope al marcarlos
  calcularMedallas(); // la de cada gimnasio, para su ficha y para el bloque de arriba

  // El que toca ahora
  const siguiente = combates.find((c) => !c.seccion && !superados.has(claveCombate(c)));

  // Primero los combates normales; en HeartGold / SoulSilver, el interruptor de Kanto y, si se juega, Kanto
  // en su propia fila (con las mismas cabeceras); y después, con su título, los de cada sección aparte
  const normales = combates.filter((c) => !c.seccion);
  const principales = normales.filter((c) => c.opcional !== "kanto");
  const deKanto = normales.filter((c) => c.opcional === "kanto");
  // Cada línea, su bloque (solo crecen a lo alto las de fichas; ver .caps-linea)
  const linea = (deEsta, extra = "") => deEsta.length
    ? `<li class="caps-linea"><ol class="caps-linea-fila">${agrupar(deEsta).map((grupo) => plantillaGrupo(grupo, siguiente)).join("")}${extra}</ol></li>`
    : "";
  let html = linea(principales);
  if (!juego.propio && juego.id === "hgss") {
    html += plantillaOpcionKanto() + linea(deKanto, relleno(principales.length - deKanto.length));
  }
  html += linea(combates.filter((c) => c.seccion));

  const nota = normales.some((c) => c.libre)
    ? `<li class="caps-nota">${t("Los gimnasios van en cualquier orden: tu tope depende de cuántas medallas llevas, no de qué líder elijas.")}</li>`
    : "";
  lista.innerHTML = nota + html;
  pintarResumen();
}

// ---------- Editor de los personalizados ----------
//
// Cada cambio se guarda al momento. Al escribir no se vuelve a pintar (callado), para no
// perder el foco; al mover, quitar o añadir, sí.

function filaEditor(c, indice, total) {
  const valor = (texto) => escaparHTML(texto || "");
  const imagen = c.imagen ? `<img src="${valor(c.imagen)}" alt="">` : icono("imagen");
  return `
    <li class="cap cap-editable ${valor(c.tipo)}" data-indice="${indice}">
      <button class="cap-ed-imagen ${c.imagen ? "con-imagen" : ""}" title="${t("Imagen")}">${imagen}</button>
      <div class="cap-ed-campos">
        <input class="cap-ed-etiqueta" data-campo="etiqueta" maxlength="40" placeholder="${t("Gimnasio 1")}" value="${valor(c.etiqueta)}">
        <input class="cap-ed-nombre" data-campo="nombre" maxlength="40" placeholder="${t("Nombre")}" value="${valor(c.nombre)}">
        <input class="cap-ed-lugar" data-campo="lugar" maxlength="40" placeholder="${t("Ciudad")}" value="${valor(c.lugar)}">
      </div>
      <label class="cap-ed-nivel">
        <span>${t("Nv.")}</span>
        ${campoNumero(`<input data-campo="nivel" type="number" min="1" max="100" value="${c.nivel}">`)}
      </label>
      <div class="cap-ed-acciones">
        <button class="cap-ed-subir" title="${t("Subir")}" ${indice === 0 ? "disabled" : ""}>${icono("arriba")}</button>
        <button class="cap-ed-bajar" title="${t("Bajar")}" ${indice === total - 1 ? "disabled" : ""}>${icono("abajo")}</button>
        <button class="cap-ed-quitar" title="${t("Quitar")}">${icono("aspa")}</button>
      </div>
    </li>`;
}

function pintarEditor() {
  const todos = juego.combates || [];
  lista.innerHTML = `
    <li class="caps-editor-cabecera">
      <input class="caps-ed-nombre" maxlength="40" placeholder="${t("Nombre")}" value="${escaparHTML(juego.nombre)}">
      <button class="caps-ed-borrar">${icono("papelera")} ${t("Borrar")}</button>
    </li>
    ${todos.map((c, indice) => filaEditor(c, indice, todos.length)).join("")}
    ${todos.length < MAX_COMBATES ? `<li><button class="caps-ed-anadir">${icono("mas")} ${t("Añadir combate")}</button></li>` : ""}`;
}

// Devuelve false si no se ha podido (no cabe)
function guardarLista() {
  callado = true;
  const ok = capsPropios.guardar({ id: juego.id, nombre: juego.nombre, combates: juego.combates });
  callado = false;
  return ok;
}

function cambiarCombates(cambio) {
  const todos = [...juego.combates];
  cambio(todos);
  juego.combates = todos;
  guardarLista();
  pintarLista();
}

function anadirCombate() {
  const ultimo = juego.combates[juego.combates.length - 1];
  cambiarCombates((todos) => todos.push({ etiqueta: "", nombre: "", lugar: "", nivel: ultimo ? ultimo.nivel : 10, imagen: "" }));
  const filas = lista.querySelectorAll(".cap-editable");
  if (filas.length) filas[filas.length - 1].querySelector(".cap-ed-etiqueta").focus();
}

function elegirImagen(indice) {
  abrirElegirImagen(Boolean(juego.combates[indice].imagen), (imagen, nombre) => {
    const combate = juego.combates[indice];
    const antes = { ...combate };
    combate.imagen = imagen;
    if (nombre && !combate.nombre) combate.nombre = nombre;
    if (!guardarLista()) {
      Object.assign(combate, antes);
      return false;
    }
    pintarLista();
    return true;
  });
}

function activarEditor() {
  lista.addEventListener("input", (e) => {
    if (!juego || !juego.propio || !editando) return;

    if (e.target.classList.contains("caps-ed-nombre")) {
      if (!e.target.value.trim()) return; // sin nombre no se guarda (al salir vuelve el de antes)
      juego.nombre = e.target.value;
      guardarLista();
      return;
    }

    const campo = e.target.dataset.campo;
    const fila = e.target.closest(".cap-editable");
    if (!campo || !fila) return;
    const combate = juego.combates[Number(fila.dataset.indice)];
    combate[campo] = campo === "nivel" ? Number(e.target.value) || 1 : e.target.value;
    if (campo === "etiqueta") {
      fila.classList.remove(combate.tipo);
      combate.tipo = tipoDeCombate(combate.etiqueta);
      fila.classList.add(combate.tipo);
    }
    guardarLista();
    combates = visibles();
    pintarResumen();
  });

  // Al salir de la casilla: el nivel dentro de 1-100 y el nombre de la lista, nunca vacío
  lista.addEventListener("change", (e) => {
    if (!juego || !juego.propio || !editando) return;
    if (e.target.dataset.campo === "nivel") {
      e.target.value = Math.max(1, Math.min(100, Math.round(Number(e.target.value) || 1)));
    }
    if (e.target.classList.contains("caps-ed-nombre") && !e.target.value.trim()) {
      e.target.value = juego.nombre;
    }
  });

  lista.addEventListener("click", async (e) => {
    if (!juego || !juego.propio || !editando) return;
    const boton = e.target.closest("button");
    if (!boton) return;

    if (boton.classList.contains("caps-ed-anadir")) {
      anadirCombate();
      return;
    }
    if (boton.classList.contains("caps-ed-borrar")) {
      if (!(await confirmar(t("¿Borrar «{nombre}»?", { nombre: juego.nombre })))) return;
      delete guardados[juego.id];
      delete multiplicadores[juego.id];
      escribir(CLAVE_SUPERADOS, guardados);
      escribir(CLAVE_MULTIPLICADOR, multiplicadores);
      capsPropios.borrar(juego.id);
      return;
    }

    const fila = boton.closest(".cap-editable");
    if (!fila) return;
    const indice = Number(fila.dataset.indice);

    if (boton.classList.contains("cap-ed-imagen")) elegirImagen(indice);
    else if (boton.classList.contains("cap-ed-quitar")) cambiarCombates((todos) => todos.splice(indice, 1));
    else if (boton.classList.contains("cap-ed-subir") || boton.classList.contains("cap-ed-bajar")) {
      const otro = indice + (boton.classList.contains("cap-ed-subir") ? -1 : 1);
      cambiarCombates((todos) => ([todos[indice], todos[otro]] = [todos[otro], todos[indice]]));
      lista.querySelector(`.cap-editable[data-indice="${otro}"] .${boton.classList[0]}`)?.focus();
    }
  });
}

// ---------- Al marcar un combate, que se vea el cambio ----------
//
// Se vuelve a pintar todo, así que antes se apunta cómo estaba (el alto de cada fila, la barra
// de progreso, dónde estaba el marco del próximo combate y qué medallas había) y después se
// anima de eso a lo nuevo: el marco baja deslizándose al siguiente mientras su fila se abre y la
// del anterior se cierra, la barra avanza y la medalla ganada se colorea.

function fotoAntes() {
  const filas = new Map();
  for (const casilla of lista.querySelectorAll("input[data-clave]")) {
    filas.set(casilla.dataset.clave, casilla.closest(".cap").offsetHeight);
  }
  const pista = arriba.querySelector(".caps-pista i");
  const medallas = new Map([...arriba.querySelectorAll(".caps-medalla-imagen")].map((m) => [m.title, m.classList.contains("ganada")]));
  const siguiente = lista.querySelector(".cap.siguiente");
  return { filas, ancho: pista ? pista.style.width : "", medallas, marco: siguiente && medirFila(siguiente), proximo: proximo.dataset.clave || "" };
}

function medirFila(fila) {
  return { arriba: fila.offsetTop, izquierda: fila.offsetLeft, alto: fila.offsetHeight, ancho: fila.offsetWidth };
}

// Una copia del marco (su fondo y su sombra) viaja de donde estaba al nuevo próximo combate,
// siguiéndolo fotograma a fotograma mientras su fila cambia de alto. Mientras, la fila nueva no
// pinta el suyo (.marco-llegando)
function moverMarco(desde, fila, duracion) {
  const estilo = getComputedStyle(fila);
  const marco = document.createElement("li");
  marco.className = "caps-marco";
  marco.setAttribute("aria-hidden", "true");
  marco.style.background = estilo.backgroundColor;
  marco.style.boxShadow = estilo.boxShadow;
  marco.style.borderRadius = estilo.borderRadius;
  lista.prepend(marco); // primero: las filas se pintan por encima
  fila.classList.add("marco-llegando");

  const inicio = performance.now();
  const suavizar = (x) => (x < 0.5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2);
  const mezclar = (a, b, x) => a + (b - a) * x;
  const paso = (ahora) => {
    const avance = Math.min(1, (ahora - inicio) / duracion);
    if (!marco.isConnected || avance >= 1) {
      marco.remove();
      fila.classList.remove("marco-llegando");
      return;
    }
    const x = suavizar(avance);
    const hasta = medirFila(fila);
    marco.style.top = `${mezclar(desde.arriba, hasta.arriba, x)}px`;
    marco.style.left = `${mezclar(desde.izquierda, hasta.izquierda, x)}px`;
    marco.style.height = `${mezclar(desde.alto, hasta.alto, x)}px`;
    marco.style.width = `${mezclar(desde.ancho, hasta.ancho, x)}px`;
    requestAnimationFrame(paso);
  };
  paso(inicio);
}

function animarCambio(antes) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const suave = { duration: 320, easing: "ease-in-out" };

  // Solo el alto de las filas que cambian: las de debajo se mueven solas con ellas
  for (const casilla of lista.querySelectorAll("input[data-clave]")) {
    const fila = casilla.closest(".cap");
    const altoAntes = antes.filas.get(casilla.dataset.clave);
    if (altoAntes === undefined || Math.abs(altoAntes - fila.offsetHeight) < 1) continue;
    fila.style.overflow = "hidden";
    fila.animate([{ height: `${altoAntes}px` }, { height: `${fila.offsetHeight}px` }], suave).onfinish = () => {
      fila.style.overflow = "";
    };
  }

  const siguiente = lista.querySelector(".cap.siguiente");
  if (antes.marco && siguiente && Math.abs(antes.marco.arriba - siguiente.offsetTop) > 1) moverMarco(antes.marco, siguiente, suave.duration);

  const pista = arriba.querySelector(".caps-pista i");
  if (pista && antes.ancho && antes.ancho !== pista.style.width) {
    pista.animate([{ width: antes.ancho }, { width: pista.style.width }], suave);
  }

  // El parche grande se queda (cambia de color poco a poco, css) y lo de dentro entra suave
  if ((proximo.dataset.clave || "") !== antes.proximo) {
    for (const parte of proximo.children) {
      parte.animate([{ opacity: 0, transform: "translateY(6px)" }, { opacity: 1, transform: "none" }], { duration: 280, easing: "ease-out" });
    }
  }

  // La medalla recién ganada pasa de gris a su color con un saltito; la que se pierde, a gris
  for (const medalla of arriba.querySelectorAll(".caps-medalla-imagen")) {
    const ganada = medalla.classList.contains("ganada");
    if (!antes.medallas.has(medalla.title) || antes.medallas.get(medalla.title) === ganada) continue;
    if (ganada) {
      medalla.animate(
        [
          { filter: "grayscale(1) opacity(0.35)", transform: "scale(1)" },
          { filter: "grayscale(0) opacity(1)", transform: "scale(1.3)", offset: 0.55 },
          { transform: "scale(1)" }
        ],
        { duration: 550, easing: "ease-out" }
      );
    } else {
      medalla.animate([{ filter: "grayscale(0) opacity(1)" }, {}], { duration: 300, easing: "ease-out" });
    }
  }
}

// ---------- Arranque ----------

// Dónde van los superados del juego abierto: la clave del juego o, con varios lockes abiertos de ese
// juego, la del elegido (js/comun/lockes.js, «El progreso de Rutas y Level caps de cada locke»)
function claveGuardado() {
  return claveDeProgresoActual(juego.id, "capsPropios");
}

let filaLockes = null;
let firmaPintada = "";

export function iniciar() {
  // Como en Rutas: arriba, el nombre de la sección y, a su lado, las regiones; los juegos de la región,
  // en la barra (un bloque pegajoso con el progreso, las medallas, el multiplicador y los botones)
  const arriba = document.createElement("div");
  arriba.className = "rutas-arriba";
  arriba.innerHTML = `<h2 class="seccion-titulo">${icono("escudo")} ${escaparHTML(t("Level caps"))}</h2>`;
  selector.before(arriba);
  arriba.append(selector);
  const juegosEn = document.createElement("div");
  juegosEn.className = "rutas-juegos";
  barra.prepend(juegosEn);
  const hueco = document.createElement("span");
  hueco.className = "caps-barra-hueco";
  barra.append(selectorDificultad, hueco, resumen, editar);

  selectorDificultad.addEventListener("click", (e) => {
    const boton = e.target.closest("[data-dificultad]");
    if (!boton || !juego || boton.dataset.dificultad === dificultad) return;
    dificultad = boton.dataset.dificultad;
    cambiarDificultadDeCaps(claveGuardado(), dificultad);
    pintarDificultad();
    pintarLista();
  });
  // Al volver a la sección (escondida no se puede medir): el parche del elegido, a su sitio
  new ResizeObserver(() => deslizarElegidos(barra, ".caps-dificultad")).observe(selectorDificultad);

  // Con la sección abierta, al leerse la partida vinculada: sus medallas y su dificultad
  alCambiar((clave) => {
    if ((clave === CLAVE_SUPERADOS || clave === CLAVE_AJUSTES) && !vista.hidden) ponerAlDia();
  });

  // Con varios lockes abiertos del mismo juego: de cuál es lo que se ve (ver js/rutas/index.js). En la
  // barra, al lado de los juegos
  filaLockes = crearFilaLockes(hueco, () => juego && elegirJuego(juego));
  alCambiarLockes(() => {
    if (!juego || editando || vista.hidden || firmaLockes(juego.id, "capsPropios") === firmaPintada) {
      if (!vista.hidden) ponerAlDia(); // la versión de una partida recién vinculada llega con el locke
      return;
    }
    elegirJuego(juego);
  });

  // Un solo oyente para todas las casillas
  lista.addEventListener("change", (e) => {
    if (e.target.matches("input[data-opcional='kanto']")) {
      cambiarKantoEnCaps(e.target.checked);
      pintarLista();
      return;
    }
    const casilla = e.target.closest("input[data-clave]");
    if (casilla) marcar(casilla.dataset.clave, casilla.checked);
  });

  lista.addEventListener("click", (e) => {
    if (e.target.closest("[data-otra-version]")) cambiarDeVersion();
  });

  // «Superado» del próximo combate: lo mismo que marcar su ficha
  proximo.addEventListener("click", (e) => {
    const boton = e.target.closest("[data-superar]");
    if (boton) marcar(boton.dataset.superar, true);
    // Destapar su equipo, o el de otra inicial u otra versión
    const opcion = e.target.closest("[data-opcion]");
    if (opcion) delEquipo.opciones[opcion.dataset.segun] = opcion.dataset.opcion;
    else if (e.target.closest(".caps-ver-equipo")) delEquipo.vistos[juego.id] = true;
    else return;
    guardarEstado("levelcaps-equipo", delEquipo);
    pintarResumen();
    if (opcion) proximo.querySelector(`[data-opcion="${CSS.escape(opcion.dataset.opcion)}"]`)?.focus({ preventScroll: true });
  });

  function marcar(clave, hecho) {
    if (hecho) superados.add(clave);
    else superados.delete(clave);

    // Lo de los otros juegos, como esté ahora (las medallas de una partida marcan desde fuera)
    Object.assign(guardados, leer(CLAVE_SUPERADOS, {}) || {});
    guardados[claveGuardado()] = [...superados];
    escribir(CLAVE_SUPERADOS, guardados);
    const antes = fotoAntes();
    pintarLista(); // cambia quién es el próximo, el progreso y las medallas
    animarCambio(antes);

    // A la actividad de tus lockes de este juego («ha vencido a Brock»)
    const combate = combates.find((c) => claveCombate(c) === clave);
    const quien = combate ? combate.nombre || combate.etiqueta : "";
    if (quien) {
      apuntarEnLockesDelJuego("capsPropios", juego.id, "cap", quien, hecho).catch((error) => console.error(error));
    }
  }

  activarEditor();

  vista.querySelector(".caps-reiniciar").addEventListener("click", async () => {
    if (superados.size === 0) return;
    if (!(await confirmar(t("¿Desmarcar todos los combates de {juego}?", { juego: juego.nombre })))) return;
    superados.clear();
    guardados[claveGuardado()] = [];
    escribir(CLAVE_SUPERADOS, guardados);
    pintarLista();
  });

  vista.querySelector(".multiplicador-menos").addEventListener("click", () => cambiarMultiplicador(-MULTIPLICADOR_PASO));
  vista.querySelector(".multiplicador-mas").addEventListener("click", () => cambiarMultiplicador(MULTIPLICADOR_PASO));

  editar.addEventListener("click", () => {
    editando = !editando;
    pintarBotonEditar();
    pintarLista();
  });

  selectorJuego = crearSelectorJuego(selector, CLAVE_JUEGO, elegirJuego, {
    almacen: capsPropios,
    juegosEn,
    alNuevo() {
      const nueva = capsPropios.crear(t("Nuevo juego"));
      if (!nueva) {
        avisar(t("Has llegado al máximo de listas personalizadas."));
        return;
      }
      abrirEditando = true;
      selectorJuego.elegirPorId(nueva.id);
      const nombre = lista.querySelector(".caps-ed-nombre");
      if (nombre) nombre.select();
    }
  });
}

let selectorJuego = null;

// Los personalizados sin título ni nombre (recién añadidos) no salen fuera del editor
function visibles() {
  if (!juego) return [];
  if (!juego.propio) return combatesDelJuego(juego.id, superados, { conKanto: kantoEnCaps(), dificultad, otraVersion });
  return (juego.combates || []).filter((c) => c.etiqueta || c.nombre);
}

function pintarBotonEditar() {
  editar.hidden = !juego || !juego.propio;
  editar.textContent = editando ? t("Listo") : t("Editar");
  editar.classList.toggle("activo", editando);
}

function elegirJuego(nuevo) {
  const mismo = Boolean(juego && nuevo && juego.id === nuevo.id);
  juego = nuevo;
  if (callado) {
    combates = visibles();
    return;
  }

  if (!mismo) editando = abrirEditando;
  abrirEditando = false;

  // Sin juego («Personalizado» sin listas): de la barra, solo los juegos (con «+ Nuevo»)
  barra.classList.toggle("sin-juego", !juego);
  pintarBotonEditar();
  if (!juego) {
    if (filaLockes) pintarFilaLockes(filaLockes, null);
    lista.innerHTML = "";
    resumen.hidden = true;
    arriba.hidden = true;
    return;
  }

  firmaPintada = firmaLockes(juego.id, "capsPropios");
  if (filaLockes) pintarFilaLockes(filaLockes, juego.id, "capsPropios");
  superados = new Set(guardados[claveGuardado()] || []);
  dificultad = dificultadGuardada();
  leerVersion();
  pintarDificultad();
  combates = visibles();
  multiplicador = multiplicadores[juego.id] || 1;
  pintarMultiplicador();
  pintarLista();
}

function dificultadGuardada() {
  return juego && !juego.propio && tieneDificultad(juego.id) ? dificultadDeCaps(claveGuardado()) : "normal";
}

// La versión del locke que se ve, si se sabe, y si toca la segunda. Devuelve si ha cambiado algo
function leerVersion() {
  const cambia = Boolean(juego && !juego.propio && cambiaConLaVersion(juego.id));
  const locke = cambia ? lockePorId(lockeDeProgreso(juego.id, "capsPropios")) : null;
  const nueva = locke ? versionJugada(locke) : "";
  const otra = cambia && otraVersionDeCaps(juego.id, claveGuardado(), nueva);
  const distinta = nueva !== version || otra !== otraVersion;
  version = nueva;
  otraVersion = otra;
  return distinta;
}

// Una partida vinculada puede haber marcado gimnasios (sus medallas) y cambiado la dificultad desde fuera
function leerGuardados() {
  for (const clave of Object.keys(guardados)) delete guardados[clave];
  Object.assign(guardados, leer(CLAVE_SUPERADOS, {}) || {});
}

function ponerAlDia() {
  leerGuardados();
  if (!juego || editando) return;
  const ahora = guardados[claveGuardado()] || [];
  const otros = ahora.length !== superados.size || ahora.some((clave) => !superados.has(clave));
  const otra = dificultadGuardada() !== dificultad;
  const otroRival = leerVersion();
  if (!otros && !otra && !otroRival) return;
  superados = new Set(ahora);
  dificultad = dificultadGuardada();
  pintarDificultad();
  pintarLista();
}

export function mostrar() {
  leerGuardados();
  // Si se ha llegado desde un locke de «Lockes», el juego viene apuntado en CLAVE_JUEGO.
  // Si es el mismo que ya había, no hace nada.
  selectorJuego.elegirPorId(leer(CLAVE_JUEGO, null));
  ponerAlDia();
  // Un locke con randomizer puede haber cambiado el multiplicador desde fuera
  for (const clave of Object.keys(multiplicadores)) delete multiplicadores[clave];
  Object.assign(multiplicadores, leer(CLAVE_MULTIPLICADOR, {}));
  const impuesto = juego && (multiplicadores[juego.id] || 1);
  if (juego && impuesto !== multiplicador) {
    multiplicador = impuesto;
    pintarMultiplicador();
    pintarLista();
  }
}
