// Sección «Rutas»: marcar los lugares donde ya se ha hecho la captura del Nuzlocke.
// Los lugares de cada juego están en ./datos.js.
//
// En «Personalizado» cada uno se hace los suyos (js/comun/personalizados.js). Con «Editar»
// la misma lista pasa a tener casillas: apartados con su título, lugares que se quitan con
// la X y se añaden escribiéndolos (con los de la web como sugerencia) o copiando de golpe
// los de un juego de la web.
//
// Con un locke elegido (el de «Progreso de» o el único abierto de ese juego), cada lugar enseña las
// caras (dos como mucho y un «+N») de los compañeros que ya han pasado por ahí; en rojo, los que
// lo intentaron y no consiguieron la captura. Sale de la actividad del locke («ha capturado en la
// Ruta 3», o «ruta-fallida», que no se ve en la lista), que no dice qué Pokémon: nadie ve lo que te
// ha tocado.
//
// «Solo pendientes» esconde los lugares ya marcados (con captura o sin ella). El que se marca con el
// filtro puesto sigue a la vista hasta que se cambia de juego o de filtro: si no, desaparecería bajo el
// dedo y no se podría apuntar qué salió ni corregirlo.

import { LUGARES, lugaresDelJuego, nombreDeLugar } from "./datos.js";
import { crearSelectorJuego, CLAVE_HIERBA_RUTAS } from "../comun/selector-juego.js";
import { leer, escribir } from "../comun/almacen.js";
import { quitarAcentos, escaparHTML } from "../comun/utilidades.js";
import { icono } from "../comun/iconos.js";
import { activarAutocompletado } from "../comun/autocompletado.js";
import { JUEGOS } from "../comun/juegos.js";
import {
  rutasPropias, lugaresDe, seccionesDeLaWeb, lugaresDeLaWeb, MAX_LUGARES
} from "../comun/personalizados.js";
import {
  apuntarEnLockesDelJuego, claveDeProgresoActual, alCambiarLockes, lockeDeProgreso, lockePorId, leerActividad, estadoDe
} from "../comun/lockes.js";
import { hierbaEnPueblos } from "../randomizer/reglas.js";
import { usuarioActual } from "../comun/nube.js";
import { crearFilaLockes, pintarFilaLockes, firmaLockes } from "../comun/progreso-lockes.js";
import { plantillaCaptura, marcarSinCaptura, abrirCaptura, iniciarCapturas, quitarCaptura, quitarCapturasDelJuego, capturaDe } from "./capturas.js";
import { confirmar, avisar } from "../comun/ventanas.js";
import { t } from "../comun/idioma.js";

// NO cambiar estas claves: si se cambian, se pierden las rutas marcadas
const CLAVE_MARCADAS = "poketeams-rutas-v2"; // { idJuego: ["rutas:Ruta 1", ...] }
const CLAVE_JUEGO = "poketeams-rutas-juego-v1";
const CLAVE_PENDIENTES = "poketeams-rutas-pendientes-v1"; // true: «Solo pendientes» (en este navegador)

// Apartados en el orden en que se muestran. Si un juego no tiene alguno (p. ej. postgame), no sale.
const APARTADOS = [
  { clave: "rutas", titulo: "Rutas" },
  { clave: "ciudades", titulo: "Ciudades y pueblos" },
  { clave: "postgame", titulo: "Postgame" },
  { clave: "eventos", titulo: "Pokémon de evento" }
];

// El icono de la cabecera de cada apartado (los propios de un juego, como las islas de Alola, el del mapa)
const ICONOS_APARTADO = { rutas: "mapa", ciudades: "casa", postgame: "estrella", eventos: "pokeball" };

const vista = document.getElementById("vista-rutas");
const selector = vista.querySelector(".selector-juego");
const barra = vista.querySelector(".barra-nuzlocke");
const lista = vista.querySelector(".rutas-lista");
const buscador = vista.querySelector(".rutas-buscar");
const botonPendientes = vista.querySelector(".rutas-pendientes");
const progreso = vista.querySelector(".rutas-progreso");
const editar = vista.querySelector(".juego-editar");

let juego = null;   // { id, nombre, region } (los propios llevan además sus secciones)
let lugares = null; // { rutas, ciudades, postgame, eventos } del juego actual
let usadas = new Set();
// Se vuelve a leer al abrir la sección: la partida vinculada a un locke también marca
// (js/partida/rutas.js)
let marcadas = leer(CLAVE_MARCADAS, {});
// Juegos con los pueblos con hierba del randomizer (los apunta un locke al abrir sus Rutas)
let hierba = leer(CLAVE_HIERBA_RUTAS, {}) || {};
let pueblosPuestos = false; // si la lista pintada los lleva

let soloPendientes = leer(CLAVE_PENDIENTES, false) === true;
const recienTocadas = new Set(); // las marcadas con «Solo pendientes» puesto: siguen a la vista
let editando = false;       // la lista propia abierta, con casillas para cambiarla
let abrirEditando = false;  // la próxima lista que se abra, ya en modo editar (al crearla)
let callado = false;        // guardando desde el editor: no se vuelve a pintar (se perdería el foco)
let sinRepintar = false;    // un toque que pasa un lugar a «sin captura»: solo se repinta ese botón

function claveLugar(apartado, texto) {
  return `${apartado}:${texto}`;
}

// Apartados del juego actual: los suyos propios (p. ej. islas de Alola) o los normales
function apartadosDelJuego() {
  return (lugares.apartados || APARTADOS).filter((a) => (lugares[a.clave] || []).length > 0);
}

// Dónde va lo marcado del juego abierto: la clave del juego o, con varios lockes abiertos de ese
// juego, la del elegido (js/comun/lockes.js, «El progreso de Rutas y Level caps de cada locke»)
function claveGuardado() {
  return claveDeProgresoActual(juego.id, "rutasPropias");
}

let filaLockes = null;  // «Progreso de: [locke] [locke]», con varios lockes del mismo juego
let firmaPintada = "";  // los lockes que había al pintarla (si cambian, se repinta)

function guardar() {
  marcadas[claveGuardado()] = [...usadas];
  escribir(CLAVE_MARCADAS, marcadas);
}

// «18 de 83» y una barrita que se va llenando; y en la cabecera de cada apartado, los suyos («5 / 12»,
// con un ✓ si ya están todos)
function pintarProgreso() {
  const total = apartadosDelJuego().reduce((suma, a) => suma + lugares[a.clave].length, 0);
  const tanto = total ? Math.min(100, Math.round((usadas.size / total) * 100)) : 0;
  progreso.innerHTML = `
    <b>${usadas.size} <small>${t("de {n}", { n: total })}</small></b>
    <span class="rutas-pista" role="progressbar" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${usadas.size}"><span style="width: ${tanto}%"></span></span>`;
  for (const cuenta of lista.querySelectorAll(".rutas-grupo-cuenta")) {
    const apartado = cuenta.dataset.apartado;
    const delApartado = (lugares[apartado] || []).length;
    let hechas = 0;
    for (const clave of usadas) if (clave.startsWith(`${apartado}:`)) hechas++;
    const completo = delApartado > 0 && hechas >= delApartado;
    cuenta.classList.toggle("completo", completo);
    cuenta.innerHTML = `${completo ? icono("visto") : ""}${hechas} / ${delApartado}`;
  }
}

// ---------- Los compañeros del locke ----------

const CARAS_A_LA_VISTA = 2;
const CADUCA_CACHE = 2 * 60 * 1000;
const cacheCompaneros = new Map(); // idLocke -> { cuando, lugares: Map(lugar -> [uid]) }
let companeros = { idLocke: null, lugares: new Map() };
let lecturaCompaneros = 0;

function elLockeDeAqui() {
  const id = juego ? lockeDeProgreso(juego.id, "rutasPropias") : null;
  return id ? lockePorId(id) : null;
}

// ¿Salen los pueblos con hierba del randomizer? Los del locke elegido; sin él, los del último que los dejó puestos o los de tu ROM
function conPueblos() {
  const locke = juego && !juego.propio ? elLockeDeAqui() : null;
  return locke ? hierbaEnPueblos(locke) : Boolean(juego && (hierba[juego.id] || (hierba.deMiRom || {})[juego.id]));
}

// Las caras, solo si son de otro locke que el de ahora (o aún no se han leído)
function leerCompanerosSiCambia() {
  const aqui = elLockeDeAqui();
  if ((aqui ? aqui.id : null) !== companeros.idLocke) leerCompaneros().catch((error) => console.error(error));
}

// Quién del locke elegido ya ha capturado en cada lugar (de su actividad). Se vuelve a pintar si hay algo.
async function leerCompaneros() {
  const locke = elLockeDeAqui();
  const yo = usuarioActual();
  const otros = locke && yo ? (locke.jugadores || []).filter((uid) => uid !== yo.uid && estadoDe(locke, uid) === "aceptado") : [];
  const esta = ++lecturaCompaneros;
  if (!otros.length) {
    const habia = companeros.idLocke !== null;
    companeros = { idLocke: null, lugares: new Map() };
    if (habia && juego && !editando) pintarLista();
    return;
  }
  let datos = cacheCompaneros.get(locke.id);
  if (!datos || Date.now() - datos.cuando > CADUCA_CACHE) {
    const sucesos = await leerActividad(locke.id, 1000);
    if (esta !== lecturaCompaneros) return;
    // Del más viejo al más nuevo: vale lo último que apuntó cada uno en cada lugar
    const lugares = new Map();
    for (const suceso of sucesos || []) {
      const tipos = ["ruta", "ruta-fallida"];
      if (!tipos.includes(suceso.tipo) || !suceso.detalle || suceso.uid === yo.uid || !otros.includes(suceso.uid)) continue;
      const quienes = lugares.get(suceso.detalle) || new Map();
      quienes.set(suceso.uid, suceso.tipo === "ruta-fallida");
      lugares.set(suceso.detalle, quienes);
    }
    datos = { cuando: Date.now(), lugares };
    if (sucesos) cacheCompaneros.set(locke.id, datos);
  }
  companeros = { idLocke: locke.id, lugares: datos.lugares };
  if (juego && !editando) pintarLista();
}

// Las caras de quienes del locke ya han pasado por ese lugar (sin decir qué cogieron); en rojo, quien
// lo intentó y no lo consiguió
function plantillaCompaneros(clave) {
  const lugar = companeros.lugares.get(lugarEntero(clave));
  const locke = lugar && lugar.size ? lockePorId(companeros.idLocke) : null;
  if (!locke) return "";
  const quienes = [...lugar.entries()].map(([uid, fallada]) => ({ uid, fallada, nombre: (locke.nombres || {})[uid] || t("Jugador") }));
  const titulo = quienes
    .map((q) => (q.fallada ? t("{nombre} no lo consiguió aquí", { nombre: q.nombre }) : t("{nombre} ya ha capturado aquí", { nombre: q.nombre })))
    .join("\n");
  const caras = quienes.slice(0, CARAS_A_LA_VISTA).map((q) => {
    const foto = (locke.fotos || {})[q.uid] || "";
    return `<span class="ruta-comp-cara ${q.fallada ? "fallada" : ""}">${foto
      ? `<img src="${escaparHTML(foto)}" alt="" referrerpolicy="no-referrer" data-quitar-si-falla>`
      : escaparHTML(((q.nombre || "?")[0] || "?").toUpperCase())}</span>`;
  });
  const mas = quienes.length - CARAS_A_LA_VISTA;
  return `<span class="ruta-companeros" title="${escaparHTML(titulo)}">${caras.join("")}${mas > 0 ? `<span class="ruta-comp-mas">+${mas}</span>` : ""}</span>`;
}

function botonLugar(apartado, texto) {
  const clave = claveLugar(apartado, texto);
  const usada = usadas.has(clave);

  // Eventos: "Lugar: detalle" -> lugar en negrita y detalle debajo. En los personalizados,
  // cualquier lugar escrito así (al copiar uno de la web, los eventos vienen así).
  // Todo escapado: los personalizados los escribe la gente.
  // (Se enseña en el idioma de la web; la clave y lo guardado, en español)
  const visible = nombreDeLugar(texto);
  const corte = apartado === "eventos" || juego.propio ? visible.indexOf(": ") : -1;
  const evento = apartado === "eventos" || corte > 0;
  const contenido = corte > 0
    ? `<span class="ruta-lugar">${escaparHTML(visible.slice(0, corte))}</span><span class="ruta-detalle">${escaparHTML(visible.slice(corte + 2))}</span>`
    : `<span class="ruta-lugar">${escaparHTML(visible)}</span>`;

  // Marcado: qué cogiste ahí (solo lo ves tú, ver ./capturas.js), con su retrato a la
  // izquierda y el mote debajo del lugar. Sin marcar, el hueco del retrato vacío: así la
  // tarjeta mide lo mismo y al marcarla no se mueve nada.
  const captura = usada ? capturaDe(claveGuardado(), clave) : null;
  // Sin captura («No la conseguí», ver ./capturas.js): una ✗ y «Sin captura» en vez del mote
  const fallada = Boolean(captura && captura.fallada);
  const mote = fallada
    ? `<span class="ruta-mote">${t("Sin captura")}</span>`
    : captura && captura.mote ? `<span class="ruta-mote">${escaparHTML(captura.mote)}</span>` : "";
  return `<button class="ruta ${evento ? "evento" : ""} ${usada ? "usada" : ""} ${fallada ? "fallada" : ""}" aria-pressed="${usada}"
    data-clave="${escaparHTML(clave)}" data-buscar="${escaparHTML(quitarAcentos(visible === texto ? texto : `${texto} ${visible}`))}">${
      usada ? plantillaCaptura(claveGuardado(), clave) : `<span class="ruta-hueco"></span>`
    }<span class="ruta-textos">${contenido}${mote}</span>${plantillaCompaneros(clave)}</button>`;
}

// «rutas:Ruta 3» -> «Ruta 3»; en los eventos, entero («Vieja Mansión: Rotom»). Es lo que se apunta
// en la actividad del locke y lo que se busca para las caras de los compañeros: con solo el lugar,
// el evento y la ruta del mismo sitio («Vieja Mansión») se confundían y marcar uno marcaba los dos.
function lugarEntero(clave) {
  return clave.slice(clave.indexOf(":") + 1);
}

// «rutas:Ruta 3» -> «Ruta 3»; en los eventos, solo el lugar («Lugar: detalle»)
function nombreDelLugar(clave) {
  const texto = clave.slice(clave.indexOf(":") + 1);
  const corte = texto.indexOf(": ");
  return corte > 0 ? texto.slice(0, corte) : texto;
}

function pintarLista() {
  buscador.hidden = editando;
  botonPendientes.hidden = editando;
  if (juego.propio && editando) {
    pintarEditor();
    pintarProgreso();
    return;
  }

  if (!apartadosDelJuego().length) {
    lista.innerHTML = `<p class="rutas-vacio">${t("Sin lugares.")}</p>`;
    pintarProgreso();
    return;
  }

  lista.innerHTML = apartadosDelJuego()
    .map(
      (a) => `
        <section class="rutas-grupo ${a.clave}">
          <h3>${icono(ICONOS_APARTADO[a.clave] || "mapa")}<span class="rutas-grupo-nombre">${escaparHTML(t(a.titulo))}</span><span class="rutas-grupo-cuenta" data-apartado="${escaparHTML(a.clave)}"></span></h3>
          <div class="rutas-botones ${a.clave}">${lugares[a.clave].map((texto) => botonLugar(a.clave, texto)).join("")}</div>
        </section>`
    )
    .join("");

  filtrar();
  pintarProgreso();
}

// Oculta los lugares que no coinciden con lo escrito en el buscador y, con «Solo pendientes», los marcados
function filtrar() {
  const texto = quitarAcentos(buscador.value.trim());

  for (const boton of lista.querySelectorAll(".ruta")) {
    const hecho = soloPendientes && usadas.has(boton.dataset.clave) && !recienTocadas.has(boton.dataset.clave);
    boton.hidden = hecho || (Boolean(texto) && !boton.dataset.buscar.includes(texto));
  }
  for (const grupo of lista.querySelectorAll(".rutas-grupo")) {
    grupo.hidden = !grupo.querySelector(".ruta:not([hidden])");
  }
  pintarSinResultado(Boolean(texto));
  ajustarAnchos();
}

// Si con el buscador o el filtro no queda ninguno a la vista, por qué
function pintarSinResultado(buscando) {
  const anterior = lista.querySelector(".rutas-nada");
  if (anterior) anterior.remove();
  if (!lista.querySelector(".rutas-grupo") || lista.querySelector(".rutas-grupo:not([hidden])")) return;
  const aviso = document.createElement("p");
  aviso.className = "rutas-vacio rutas-nada";
  aviso.textContent = !buscando
    ? t("No te queda ningún lugar pendiente.")
    : soloPendientes ? t("Ningún lugar pendiente coincide.") : t("Ningún lugar coincide.");
  lista.append(aviso);
}

function pintarBotonPendientes() {
  botonPendientes.setAttribute("aria-pressed", soloPendientes);
  botonPendientes.classList.toggle("activo", soloPendientes);
}

// ---------- Cada tarjeta, del ancho de su nombre ----------
//
// El nombre (y el detalle de los eventos, en la suya) va en una sola línea y cada tarjeta
// mide lo que su texto y el retrato (o su hueco); el CSS estira cada fila hasta llenar el
// ancho. Se mide sin estirar (clase rutas-midiendo) y se guarda en su flex-basis, para que
// marcar una no mueva nada. En «em»: la letra de la web cambia con la ventana y así crece con ella sin
// volver a medir. Si ni así cabe (un móvil muy estrecho), el CSS lo corta con «...».

function ajustarAnchos() {
  if (!lista.offsetWidth) return; // la sección está escondida: se hará al volver
  const sinMedir = [...lista.querySelectorAll(".ruta:not([hidden])")].filter((boton) => !boton.style.flexBasis);
  if (!sinMedir.length) return;
  lista.classList.add("rutas-midiendo");
  const anchos = sinMedir.map((boton) => boton.getBoundingClientRect().width / parseFloat(getComputedStyle(boton).fontSize));
  lista.classList.remove("rutas-midiendo");
  // + un pelín, que al redondear no se coma la última letra
  sinMedir.forEach((boton, i) => (boton.style.flexBasis = `${(anchos[i] + 0.1).toFixed(2)}em`));
}

// Las que estaban escondidas (otra sección abierta) se miden al volver
const vigilante = new ResizeObserver(() => {
  if (!editando) ajustarAnchos();
});

// ---------- Editor de los personalizados ----------
//
// Cada cambio se guarda al momento. Al escribir un título no se vuelve a pintar (callado),
// para no perder el foco; al añadir o quitar, sí.

function pintarEditor() {
  const secciones = juego.secciones || [];
  const total = secciones.reduce((suma, seccion) => suma + seccion.lugares.length, 0);
  const caben = total < MAX_LUGARES;

  lista.innerHTML = `
    <div class="rutas-editor-cabecera">
      <input class="rutas-ed-nombre" maxlength="40" placeholder="${t("Nombre")}" value="${escaparHTML(juego.nombre)}">
      <select class="rutas-ed-copiar" ${caben ? "" : "disabled"}>
        <option value="">${t("Copiar lugares de...")}</option>
        ${JUEGOS.filter((cada) => LUGARES[cada.id]).map((cada) => `<option value="${cada.id}">${escaparHTML(cada.nombre)}</option>`).join("")}
      </select>
      <button class="rutas-ed-borrar">${icono("papelera")} ${t("Borrar")}</button>
    </div>
    ${secciones
      .map(
        (seccion, indice) => `
          <section class="rutas-grupo rutas-ed-grupo" data-seccion="${indice}">
            <h3>
              <input class="rutas-ed-apartado" maxlength="40" placeholder="${t("Apartado")}" value="${escaparHTML(seccion.titulo)}">
              <button class="rutas-ed-quitar-apartado" title="${t("Quitar apartado")}">${icono("aspa")}</button>
            </h3>
            <div class="rutas-botones">
              ${seccion.lugares
                .map(
                  (lugar, posicion) => `
                    <span class="ruta-ed" data-lugar="${posicion}">
                      <span>${escaparHTML(nombreDeLugar(lugar))}</span>
                      <button class="ruta-ed-quitar" title="${t("Quitar")}">${icono("aspa")}</button>
                    </span>`
                )
                .join("")}
              ${caben ? `<span class="ruta-ed-nuevo-caja"><input class="ruta-ed-nuevo" maxlength="80" placeholder="${t("Añadir lugar...")}" autocomplete="off"></span>` : ""}
            </div>
          </section>`
      )
      .join("")}
    <button class="rutas-ed-anadir-apartado">${icono("mas")} ${t("Añadir apartado")}</button>`;

  // Sugerencias al escribir un lugar: los de todos los juegos de la web (con la misma lista
  // que el resto de buscadores)
  for (const campo of lista.querySelectorAll(".ruta-ed-nuevo")) {
    activarAutocompletado(campo, lugaresSugeridos(), (entrada) => {
      campo.value = entrada.es;
      anadirLugar(campo);
    }, { libre: true });
  }
}

let sugeridos = null;

function lugaresSugeridos() {
  if (!sugeridos) {
    sugeridos = lugaresDeLaWeb().map((lugar) => {
      const en = nombreDeLugar(lugar);
      return { es: lugar, en, buscar: quitarAcentos(`${lugar} ${en}`) };
    });
  }
  return sugeridos;
}

function guardarLista() {
  callado = true;
  rutasPropias.guardar({ id: juego.id, nombre: juego.nombre, secciones: juego.secciones });
  callado = false;
}

// Cambia una copia de las secciones, guarda y vuelve a pintar
function cambiarSecciones(cambio) {
  const secciones = (juego.secciones || []).map((seccion) => ({ ...seccion, lugares: [...seccion.lugares] }));
  cambio(secciones);
  juego.secciones = secciones;
  guardarLista();
  pintarLista();
}

function anadirLugar(campo) {
  const texto = campo.value.trim();
  if (!texto) return;
  const indice = Number(campo.closest(".rutas-ed-grupo").dataset.seccion);
  cambiarSecciones((secciones) => {
    if (!secciones[indice].lugares.includes(texto)) secciones[indice].lugares.push(texto);
  });
  const otra = lista.querySelector(`.rutas-ed-grupo[data-seccion="${indice}"] .ruta-ed-nuevo`);
  if (otra) otra.focus();
}

// Los apartados de un juego de la web: los que se llamen igual se juntan con los que ya hay
function copiarDe(idJuego) {
  cambiarSecciones((secciones) => {
    for (const deLaWeb of seccionesDeLaWeb(idJuego)) {
      const igual = secciones.find((seccion) => seccion.titulo.trim().toLowerCase() === deLaWeb.titulo.toLowerCase());
      if (igual) igual.lugares.push(...deLaWeb.lugares.filter((lugar) => !igual.lugares.includes(lugar)));
      else secciones.push(deLaWeb);
    }
  });
}

function activarEditor() {
  lista.addEventListener("input", (e) => {
    if (!juego || !juego.propio || !editando) return;
    if (e.target.classList.contains("rutas-ed-nombre")) {
      if (!e.target.value.trim()) return; // sin nombre no se guarda (al salir vuelve el de antes)
      juego.nombre = e.target.value;
      guardarLista();
    } else if (e.target.classList.contains("rutas-ed-apartado")) {
      const indice = Number(e.target.closest(".rutas-ed-grupo").dataset.seccion);
      juego.secciones[indice].titulo = e.target.value;
      guardarLista();
    }
  });

  lista.addEventListener("change", (e) => {
    if (!juego || !juego.propio || !editando) return;
    if (e.target.classList.contains("rutas-ed-nombre") && !e.target.value.trim()) {
      e.target.value = juego.nombre;
    } else if (e.target.classList.contains("rutas-ed-copiar") && e.target.value) {
      copiarDe(e.target.value);
    }
  });

  lista.addEventListener("keydown", (e) => {
    // (Con una sugerencia marcada, ya la ha elegido el autocompletado)
    if (e.key !== "Enter" || e.defaultPrevented || !e.target.classList.contains("ruta-ed-nuevo")) return;
    e.preventDefault();
    anadirLugar(e.target);
  });

  lista.addEventListener("click", async (e) => {
    if (!juego || !juego.propio || !editando) return;
    const boton = e.target.closest("button");
    if (!boton) return;

    if (boton.classList.contains("rutas-ed-borrar")) {
      if (!(await confirmar(t("¿Borrar «{nombre}»?", { nombre: juego.nombre })))) return;
      delete marcadas[juego.id];
      escribir(CLAVE_MARCADAS, marcadas);
      rutasPropias.borrar(juego.id);
      return;
    }
    if (boton.classList.contains("rutas-ed-anadir-apartado")) {
      cambiarSecciones((secciones) => secciones.push({ titulo: "", lugares: [] }));
      const titulos = lista.querySelectorAll(".rutas-ed-apartado");
      if (titulos.length) titulos[titulos.length - 1].focus();
      return;
    }

    const grupo = boton.closest(".rutas-ed-grupo");
    if (!grupo) return;
    const indice = Number(grupo.dataset.seccion);

    if (boton.classList.contains("rutas-ed-quitar-apartado")) {
      const seccion = juego.secciones[indice];
      if (seccion.lugares.length && !(await confirmar(t("¿Quitar «{nombre}» y sus {n} lugares?", { nombre: seccion.titulo || t("este apartado"), n: seccion.lugares.length })))) return;
      cambiarSecciones((secciones) => secciones.splice(indice, 1));
    } else if (boton.classList.contains("ruta-ed-quitar")) {
      const posicion = Number(boton.closest(".ruta-ed").dataset.lugar);
      cambiarSecciones((secciones) => secciones[indice].lugares.splice(posicion, 1));
    }
  });
}

// ---------- Arranque ----------

export function iniciar() {
  // Arriba, el nombre de la sección y, a su lado, las regiones (debajo, los juegos de la región)
  const arriba = document.createElement("div");
  arriba.className = "rutas-arriba";
  arriba.innerHTML = `<h2 class="seccion-titulo">${icono("mapa")} ${escaparHTML(t("Rutas"))}</h2>`;
  selector.before(arriba);
  arriba.append(selector);
  // Los juegos de la región, en la barra (debajo de las regiones dejaban un hueco a la izquierda)
  const juegosEn = document.createElement("div");
  juegosEn.className = "rutas-juegos";
  barra.prepend(juegosEn);

  // Con varios lockes abiertos del mismo juego: de cuál es lo que se ve. Elegir otro lo vuelve a pintar,
  // y también si cambian tus lockes (uno nuevo, uno que se cierra...)
  filaLockes = crearFilaLockes(lista, () => juego && elegirJuego(juego, true));
  alCambiarLockes(() => {
    if (!juego || editando || vista.hidden) return;
    if (firmaLockes(juego.id, "rutasPropias") !== firmaPintada) elegirJuego(juego, true);
    // La firma solo cambia con dos o más lockes del juego: con uno, al llegar los lockes (al entrar
    // en la web ya en «Rutas») no cambiaba y nunca se leían las caras de los compañeros
    else leerCompanerosSiCambia();
  });

  // Un solo oyente para todos los botones de lugar
  lista.addEventListener("click", (e) => {
    const boton = e.target.closest(".ruta");
    if (!boton) return;
    const clave = boton.dataset.clave;

    // La captura de un lugar marcado: se apunta, no se desmarca
    if (e.target.closest(".ruta-captura")) {
      abrirCaptura(claveGuardado(), clave, nombreDeLugar(nombreDelLugar(clave)));
      return;
    }

    // Cada toque, un paso: vacío -> capturado -> sin captura -> vacío
    const antes = usadas.has(clave) ? capturaDe(claveGuardado(), clave) : null;
    let paso;
    if (!usadas.has(clave)) {
      usadas.add(clave);
      paso = "marcada";
    } else if (!(antes && antes.fallada)) {
      paso = "fallada";
      sinRepintar = true; // (lo repinta este botón solo, sin mover los demás)
      marcarSinCaptura(claveGuardado(), clave);
      sinRepintar = false;
    } else {
      usadas.delete(clave);
      quitarCaptura(claveGuardado(), clave);
      paso = "vacia";
    }
    const apartado = clave.slice(0, clave.indexOf(":"));
    const ancho = boton.style.flexBasis;
    boton.outerHTML = botonLugar(apartado, clave.slice(clave.indexOf(":") + 1));
    const nuevo = lista.querySelector(`.ruta[data-clave="${CSS.escape(clave)}"]`);
    nuevo.style.flexBasis = ancho;
    // Cada paso, con un saltito (css/nuzlocke.css, .recien)
    nuevo.classList.add("recien");
    recienTocadas.add(clave);
    guardar();
    pintarProgreso();

    // A la actividad de tus lockes de este juego («ha capturado en la Ruta 3»; el «sin captura» lo apunta
    // iniciarCapturas, más abajo)
    if (paso !== "fallada") apuntarEnLockesDelJuego("rutasPropias", juego.id, "ruta", lugarEntero(clave), usadas.has(clave))
      .catch((error) => console.error(error));
  });

  activarEditor();
  // Al apuntar una captura: si es un «No la conseguí» (o se arregla uno), también a la actividad del locke,
  // para que los compañeros vean ahí tu cara en rojo (o ya normal)
  iniciarCapturas((clave, ahora, antes) => {
    if (juego && !editando && !sinRepintar) pintarLista();
    if (!clave || !juego) return;
    const tipo = ahora === "fallada" ? "ruta-fallida" : ahora === "capturada" && antes === "fallada" ? "ruta" : null;
    // Qué cogiste: solo lo ven los lockes con «Partidas a la vista» (js/comun/lockes.js); en esos, al
    // decirlo en un lugar recién marcado, se cambia su «ha capturado en...» por uno que dice qué
    const pokemon = ahora === "capturada" ? capturaDe(claveGuardado(), clave) : null;
    if (tipo) apuntarEnLockesDelJuego("rutasPropias", juego.id, tipo, lugarEntero(clave), true, null, { pokemon }).catch((error) => console.error(error));
    else if (pokemon && antes !== "capturada") {
      apuntarEnLockesDelJuego("rutasPropias", juego.id, "ruta", lugarEntero(clave), true, null, { pokemon, soloVisibles: true }).catch((error) => console.error(error));
    }
  });

  buscador.addEventListener("input", filtrar);
  pintarBotonPendientes();
  botonPendientes.addEventListener("click", () => {
    soloPendientes = !soloPendientes;
    escribir(CLAVE_PENDIENTES, soloPendientes);
    recienTocadas.clear();
    pintarBotonPendientes();
    filtrar();
  });
  vigilante.observe(lista);

  vista.querySelector(".rutas-reiniciar").addEventListener("click", async () => {
    if (usadas.size === 0) return;
    if (!(await confirmar(t("¿Desmarcar todos los lugares de {juego}?", { juego: juego.nombre })))) return;
    usadas.clear();
    quitarCapturasDelJuego(claveGuardado());
    guardar();
    pintarLista();
  });

  editar.addEventListener("click", () => {
    editando = !editando;
    pintarBotonEditar();
    elegirJuego(juego, true);
  });

  selectorJuego = crearSelectorJuego(selector, CLAVE_JUEGO, elegirJuego, {
    almacen: rutasPropias,
    juegosEn,
    alNuevo() {
      const nueva = rutasPropias.crear(t("Nuevo juego"));
      if (!nueva) {
        avisar(t("Has llegado al máximo de listas personalizadas."));
        return;
      }
      rutasPropias.guardar({ ...nueva, secciones: [{ titulo: t("Rutas"), lugares: [] }] });
      abrirEditando = true;
      selectorJuego.elegirPorId(nueva.id);
      const nombre = lista.querySelector(".rutas-ed-nombre");
      if (nombre) nombre.select();
    }
  });
}

let selectorJuego = null;

function pintarBotonEditar() {
  editar.hidden = !juego || !juego.propio;
  editar.textContent = editando ? t("Listo") : t("Editar");
  editar.classList.toggle("activo", editando);
}

// seguir: es el mismo juego y se vuelve a pintar (al entrar o salir de «Editar»)
function elegirJuego(nuevo, seguir = false) {
  const mismo = Boolean(juego && nuevo && juego.id === nuevo.id);
  juego = nuevo;
  if (callado) {
    lugares = lugaresDe(juego);
    return;
  }

  if (!mismo) editando = abrirEditando;
  if (!mismo) recienTocadas.clear();
  abrirEditando = false;

  // Sin juego («Personalizado» sin listas): de la barra, solo los juegos (con «+ Nuevo»)
  barra.classList.toggle("sin-juego", !juego);
  pintarBotonEditar();
  if (!juego) {
    if (filaLockes) pintarFilaLockes(filaLockes, null);
    lista.innerHTML = "";
    return;
  }

  pueblosPuestos = conPueblos();
  lugares = juego.propio ? lugaresDe(juego) : lugaresDelJuego(juego.id, pueblosPuestos);

  // Solo cuentan las marcas de lugares que siguen existiendo. Si un lugar ha cambiado de
  // apartado (p. ej. de «rutas» a «postgame»), su marca se conserva.
  const porTexto = new Map();
  for (const a of apartadosDelJuego()) {
    for (const texto of lugares[a.clave]) porTexto.set(texto, claveLugar(a.clave, texto));
  }
  firmaPintada = firmaLockes(juego.id, "rutasPropias");
  if (filaLockes) pintarFilaLockes(filaLockes, juego.id, "rutasPropias");
  usadas = new Set();
  for (const clave of marcadas[claveGuardado()] || []) {
    const texto = clave.slice(clave.indexOf(":") + 1);
    if (porTexto.has(texto)) usadas.add(porTexto.get(texto));
  }

  if (!mismo || !seguir) buscador.value = "";
  // Las caras de otro locke no valen para este (hasta que llegue la actividad del nuevo)
  const aqui = elLockeDeAqui();
  if (companeros.idLocke !== (aqui ? aqui.id : null)) companeros = { idLocke: null, lugares: new Map() };
  pintarLista();
  if (!editando) leerCompaneros().catch((error) => console.error(error));
}

export function mostrar() {
  recienTocadas.clear();
  if (juego && !editando && soloPendientes) filtrar();
  // Si se ha llegado desde un locke de «Lockes», el juego viene apuntado en CLAVE_JUEGO.
  // Si es el mismo que ya había, no hace nada.
  const antes = JSON.stringify([marcadas, hierba, pueblosPuestos]);
  marcadas = leer(CLAVE_MARCADAS, {}) || {};
  hierba = leer(CLAVE_HIERBA_RUTAS, {}) || {};
  const id = leer(CLAVE_JUEGO, null);
  selectorJuego.elegirPorId(id);
  // Mismo juego, pero con marcas nuevas (o los pueblos con hierba) desde fuera: se vuelve a pintar
  if (juego && !editando && JSON.stringify([marcadas, hierba, conPueblos()]) !== antes) elegirJuego(juego, true);
  // Las caras de los compañeros: si los lockes llegaron con la sección escondida, aún no estaban;
  // y si ya estaban, al volver se leen de nuevo (lo que hayan marcado mientras tanto)
  else if (juego && !editando) leerCompaneros().catch((error) => console.error(error));
}
