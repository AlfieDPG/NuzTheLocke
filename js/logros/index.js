// Sección «Logros»: todos los logros, por categorías, con los tuyos en color y lo que te falta
// para los demás (una barra en los que piden llegar a un número). Arriba, cuántos llevas. El buscador
// mira en la página abierta: el nombre, lo que pide y el título que da.
//
// Los logros, qué pide cada uno y cómo se apuntan están en js/comun/logros.js.

import { icono } from "../comun/iconos.js";
import { escaparHTML, fechaEntera, quitarAcentos } from "../comun/utilidades.js";
import { usuarioActual, alCambiarSesion, hayNube } from "../comun/nube.js";
import { alCambiarMiPerfil } from "../comun/perfiles.js";
import { LOGROS, CATEGORIAS, NIVELES, progreso, insignia, LOGROS_PARA_PLATA, LOGROS_PARA_ORO } from "../comun/logros.js";
import { FONDOS, claseFondo, estiloFondo } from "../comun/fondos.js";
import { FICHAS_POR_NIVEL, MARCOS, TITULOS, claseTitulo } from "../comun/fichas.js";
import { t } from "../comun/idioma.js";
import { deslizarElegidos } from "../comun/deslizadores.js";
import { crearDetalle } from "../movil.js";
import { estadoGuardado, guardarEstado } from "../comun/recordar.js";

const vista = document.getElementById("vista-logros");
const cabecera = vista.querySelector(".logros-cabecera");
const lista = vista.querySelector(".logros-lista");

const FILTROS = [
  { id: "todos", nombre: t("Todos") },
  { id: "conseguidos", nombre: t("Conseguidos") },
  { id: "pendientes", nombre: t("Por conseguir") }
];
// Los que dan algo para el perfil (un título, un fondo o un marco): su propia página en el índice, la segunda
const tituloDe = (logro) => TITULOS.find((cada) => cada.logro === logro.id);
const PREMIOS = {
  id: "premios",
  nombre: t("Con premio"),
  tiene: (logro) => Boolean(logro.fondo || tituloDe(logro) || MARCOS.some((marco) => marco.logro === logro.id))
};
// Primero los que dan título; luego, los demás, como van en la lista
const premiados = (filas) => {
  const suyas = filas.filter((cada) => PREMIOS.tiene(cada.logro));
  return [...suyas.filter((cada) => tituloDe(cada.logro)), ...suyas.filter((cada) => !tituloDe(cada.logro))];
};
const deCategoria = (filas, id) => (id === "todas" ? filas : id === PREMIOS.id ? premiados(filas) : filas.filter((cada) => cada.logro.categoria === id));
// «Te falta poco»: los que más cerca tienes, cada uno de una categoría distinta (si no, salían tres iguales de
// «captura tantos»). Solo los que ya has empezado y llevas, como poco, por la cuarta parte. Los que llenen una fila: tres
// o cuatro, según lo ancha que sea la página (ajustarCercanos)
const CERCANOS = 6;
function losMasCercanos() {
  const empezados = filas
    .filter((cada) => !cada.conseguido && cada.meta > 1 && cada.valor < cada.meta && cada.valor / cada.meta >= 0.25)
    .sort((uno, otro) => otro.valor / otro.meta - uno.valor / uno.meta || (uno.meta - uno.valor) - (otro.meta - otro.valor));
  const vistas = new Set();
  return empezados.filter(({ logro }) => !vistas.has(logro.categoria) && vistas.add(logro.categoria)).slice(0, CERCANOS);
}

function ajustarCercanos() {
  const rejilla = lista.querySelector(".logros-cercanos:not([hidden]) .logros-rejilla");
  if (!rejilla || !rejilla.offsetWidth) return;
  const columnas = getComputedStyle(rejilla).gridTemplateColumns.split(" ").length;
  const caben = columnas === 1 ? 3 : columnas === 2 ? 4 : columnas;
  [...rejilla.children].forEach((logro, i) => (logro.hidden = i >= caben));
}

const INDICE = [{ id: "todas", nombre: t("Todos los logros") }, PREMIOS, ...CATEGORIAS];

// Al recargar, el filtro y la categoría que tenías (js/comun/recordar.js)
let { filtro: filtroActual, categoria: categoriaActual } = estadoGuardado("logros", { filtro: "todos", categoria: "todas" });
if (!FILTROS.some((cada) => cada.id === filtroActual)) filtroActual = "todos";
if (!INDICE.some((cada) => cada.id === categoriaActual)) categoriaActual = "todas";
let detalleMovil = null;
let filas = [];
let vuelta = 0; // para quedarse solo con el último cálculo si se piden varios seguidos

// El buscador: siempre el mismo elemento, que se vuelve a poner en cada página que se pinta (así no
// pierde lo escrito ni el foco)
const buscador = document.createElement("input");
buscador.className = "logros-buscar";
buscador.type = "search";
buscador.placeholder = t("Buscar logro...");
buscador.setAttribute("aria-label", t("Buscar logro..."));

// Esconde los que no coinciden con lo escrito, y las categorías que se quedan vacías
function filtrarTexto() {
  const texto = quitarAcentos(buscador.value.trim());
  const pagina = lista.querySelector(".logros-pagina");
  if (!pagina) return;
  for (const logro of pagina.querySelectorAll(".logro")) logro.hidden = Boolean(texto) && !logro.dataset.buscar.includes(texto);
  for (const grupo of pagina.querySelectorAll(".logros-grupo")) grupo.hidden = !grupo.querySelector(".logro:not([hidden])");
  // (al buscar, «Te falta poco» se quita: los suyos salen ya en su categoría)
  const cercanos = pagina.querySelector(".logros-cercanos");
  if (cercanos) cercanos.hidden = Boolean(texto);
  ajustarCercanos();
  const nada = Boolean(texto) && !pagina.querySelector(".logros-grupo:not([hidden]) .logro:not([hidden]), .logros-pagina > .logros-rejilla .logro:not([hidden])");
  pagina.querySelector(".logros-sin-resultado").hidden = !nada;
  const vacio = pagina.querySelector(".logros-vacio:not(.logros-sin-resultado)");
  if (vacio) vacio.hidden = nada;
}


function plantillaLogro({ logro, valor, meta, conseguido }) {
  let pie = "";
  if (conseguido) pie = `<small class="logro-fecha">${icono("visto")} ${escaparHTML(fechaEntera(new Date(conseguido)))}</small>`;
  else if (meta > 1) {
    const hecho = Math.min(valor, meta);
    pie = `
      <div class="logro-barra"><span style="width:${Math.round((hecho / meta) * 100)}%"></span></div>
      <small class="logro-cuenta">${hecho} / ${meta}</small>`;
  }

  // Los que dan un fondo para la tarjeta: una muestra pequeña de ese fondo; y los de tipo, además,
  // el marco liso de ese tipo (una plaquita con el borde de su color)
  const fondo = FONDOS.find((cada) => cada.id === logro.fondo);
  const marco = MARCOS.find((cada) => cada.logro === logro.id && cada.liso);
  const premio = (fondo
    ? `<span class="logro-premio ${claseFondo(fondo.id)}" style="${estiloFondo(fondo.id)}"
             title="${t("Da el fondo «{nombre}» para tu tarjeta", { nombre: escaparHTML(fondo.nombre) })}">${t("Fondo")}</span>`
    : "") + (marco
    ? `<span class="logro-premio logro-premio-marco ${marco.id}" title="${t("Da el marco «{nombre}» para tu foto", { nombre: escaparHTML(marco.nombre) })}">${t("Marco")}</span>`
    : "");

  // Los que dan un título: su plaquita, entera, en su propia fila (es lo que anima a ir a por él)
  const titulo = tituloDe(logro);

  return `
    <article class="logro ${escaparHTML(logro.nivel)} ${conseguido ? "conseguido" : ""} ${titulo ? "con-titulo" : ""}"
             data-buscar="${escaparHTML(quitarAcentos(`${logro.nombre} ${logro.descripcion} ${titulo ? titulo.nombre : ""}`))}">
      ${insignia(logro, Boolean(conseguido))}
      <div class="logro-texto">
        <strong title="${escaparHTML(logro.nombre)}">${escaparHTML(logro.nombre)}</strong>
        <span class="logro-descripcion">${escaparHTML(logro.descripcion)}</span>
        <div class="logro-pie">${pie}</div>
      </div>
      <!-- A la derecha, cada uno a la altura de lo de su fila (css/logros.css): el nivel junto al
           nombre, el fondo o marco que da junto a la descripción y los Pokédólares junto a la barra
           o la fecha -->
      <div class="logro-lado">
        <span class="logro-nivel">${NIVELES[logro.nivel]}</span>
        <span class="logro-premios">${premio}</span>
        <span class="logro-fichas" title="${t("Pokédólares para la Tienda de «Juegos»")}"><span class="ficha-moneda"></span>${FICHAS_POR_NIVEL[logro.nivel] || 0}</span>
      </div>
      ${titulo ? `<div class="logro-titulo" title="${t("Da el título «{nombre}»", { nombre: escaparHTML(titulo.nombre) })}"><span class="perfil-titulo ${claseTitulo(titulo)}">${escaparHTML(titulo.nombre)}</span></div>` : ""}
    </article>`;
}

// El trofeo del total, del metal que llevas: plata desde 75, oro desde 150 y platino con todos (lo mismo que los
// fondos); hasta entonces, bronce
function nivelDelTotal(conseguidos) {
  if (conseguidos >= LOGROS.length) return "platino";
  if (conseguidos >= LOGROS_PARA_ORO) return "oro";
  if (conseguidos >= LOGROS_PARA_PLATA) return "plata";
  return "bronce";
}

function pintar() {
  const conseguidos = filas.filter((cada) => cada.conseguido).length;
  const conSesion = Boolean(usuarioActual());

  cabecera.innerHTML = `
    ${insignia({ nivel: nivelDelTotal(conseguidos), icono: "trofeo" })}
    <div class="logros-total">
      <strong>${conseguidos} <small>/ ${LOGROS.length}</small></strong>
      <div class="logro-barra grande"><span style="width:${Math.round((conseguidos / LOGROS.length) * 100)}%"></span></div>
      ${conSesion ? "" : `<span class="logros-aviso">${hayNube() ? t("Inicia sesión para ir consiguiendo logros.") : ""}</span>`}
    </div>
    <div class="logros-niveles">
      ${Object.entries(NIVELES)
        .map(([nivel, nombre]) => {
          const delNivel = filas.filter((cada) => cada.logro.nivel === nivel);
          return `<span class="logros-nivel ${nivel}">${insignia({ nivel, icono: "estrella" })} ${nombre} <strong>${delNivel.filter((cada) => cada.conseguido).length}/${delNivel.length}</strong></span>`;
        })
        .join("")}
    </div>`;

  // Todos, conseguidos o por conseguir: tres botoncitos en la cabeza de la página
  // y, a su lado, el buscador (se pone al final, abajo)
  const filtros = `
    <div class="logros-barra">
      <div class="logros-filtros" role="group" aria-label="${t("Qué logros ver")}">
        ${FILTROS.map(
          (cada) => `<button data-filtro="${cada.id}" class="${cada.id === filtroActual ? "activa elegido" : ""}" aria-pressed="${cada.id === filtroActual}">${cada.nombre}</button>`
        ).join("")}
      </div>
    </div>
    <p class="logros-vacio logros-sin-resultado" hidden>${t("Ningún logro coincide.")}${
      categoriaActual === "todas" && filtroActual === "todos" ? "" : ` <button type="button" class="logros-buscar-todos">${t("Buscar en todos")}</button>`
    }</p>`;

  const pasa = (cada) =>
    filtroActual === "todos" || (filtroActual === "conseguidos" ? Boolean(cada.conseguido) : !cada.conseguido);

  const hechosDe = (suyas) => suyas.filter((cada) => cada.conseguido).length;
  const porcentaje = (hechos, total) => Math.round((hechos / Math.max(1, total)) * 100);

  // El índice del álbum: cada categoría con lo que llevas
  const indice = INDICE
    .map((categoria) => {
      const suyas = deCategoria(filas, categoria.id);
      const hechos = hechosDe(suyas);
      return `
        <button class="logros-cat ${categoria.id === categoriaActual ? "activa elegido" : ""}" data-categoria="${escaparHTML(categoria.id)}">
          <b>${escaparHTML(categoria.nombre)}</b>
          <span class="logros-cat-cuenta ${hechos === suyas.length ? "lleno" : ""}">${hechos}/${suyas.length}</span>
          <span class="logro-barra"><span style="width:${porcentaje(hechos, suyas.length)}%"></span></span>
        </button>`;
    })
    .join("");

  const vacio = `<p class="logros-vacio">${filtroActual === "conseguidos" ? t("Todavía ninguno.") : t("¡Los tienes todos!")}</p>`;
  let pagina;
  if (categoriaActual === "todas") {
    // Todas, una categoría debajo de otra; lo primero, los que están a punto de caer
    const cercanos = usuarioActual() && filtroActual !== "conseguidos" ? losMasCercanos() : [];
    pagina = `
      <div class="logros-pagina-cabeza">
        <h2>${icono("trofeo")} ${t("Todos los logros")}</h2>
        <span class="logros-chip">${t("{hechos} de {total}", { hechos: conseguidos, total: filas.length })}</span>
      </div>
      ${filtros}
      ${cercanos.length
        ? `<section class="logros-grupo logros-cercanos">
            <h3>${t("Te falta poco")}</h3>
            <div class="logros-rejilla">${cercanos.map(plantillaLogro).join("")}</div>
          </section>`
        : ""}` +
      (CATEGORIAS.map((categoria) => {
        const suyas = filas.filter((cada) => cada.logro.categoria === categoria.id);
        const visibles = suyas.filter(pasa);
        if (!visibles.length) return "";
        return `
          <section class="logros-grupo">
            <h3>${escaparHTML(categoria.nombre)} <small>${hechosDe(suyas)}/${suyas.length}</small></h3>
            <div class="logros-rejilla">${visibles.map(plantillaLogro).join("")}</div>
          </section>`;
      }).join("") || vacio);
  } else {
    // Una sola: su nombre, lo que llevas y lo que te falta, y sus logros
    const categoria = INDICE.find((cada) => cada.id === categoriaActual) || CATEGORIAS[0];
    const suyas = deCategoria(filas, categoria.id);
    const visibles = suyas.filter(pasa);
    pagina = `
      <div class="logros-pagina-cabeza">
        <h2>${icono("trofeo")} ${escaparHTML(categoria.nombre)}</h2>
        <span class="logros-chip">${t("{hechos} de {total}", { hechos: hechosDe(suyas), total: suyas.length })}</span>
      </div>
      ${filtros}
      ${visibles.length ? `<div class="logros-rejilla">${visibles.map(plantillaLogro).join("")}</div>` : vacio}`;
  }

  const escribiendo = document.activeElement === buscador;
  lista.innerHTML = `
    <div class="logros-cuerpo">
      <nav class="logros-indice" aria-label="${t("Categorías de logros")}"><div class="logros-indice-lista ventana-desliza">${indice}</div></nav>
      <section class="logros-pagina">${pagina}</section>
    </div>`;
  lista.querySelector(".logros-barra").append(buscador);
  if (escribiendo) buscador.focus();
  filtrarTexto();
  // El índice y Todos / Conseguidos / Por conseguir: el parche de lo elegido se desliza
  deslizarElegidos(lista, ".logros-indice-lista, .logros-filtros");
  guardarEstado("logros", { filtro: filtroActual, categoria: categoriaActual });
}

async function calcular() {
  const esta = ++vuelta;
  // Sin sesión no se apunta nada: se enseña lo que llevas, pero ninguno conseguido
  const calculadas = await progreso(usuarioActual() ? undefined : {});
  if (esta !== vuelta) return;
  filas = calculadas;
  pintar();
}

function recalcular() {
  if (!vista.hidden) calcular().catch((error) => console.error(error));
}

// En el móvil, al pintarla aún estaba escondida: el parche de Todos / Conseguidos... se mide ya a la vista
function abrirPagina() {
  detalleMovil.abrir();
  deslizarElegidos(lista, ".logros-filtros");
}

export function iniciar() {
  // El nombre de la sección, arriba a la izquierda (css/layout.css)
  vista.insertAdjacentHTML("afterbegin", `<h2 class="seccion-titulo">${icono("trofeo")} ${t("Logros")}</h2>`);
  // En el móvil, el índice primero; al tocar una categoría, su página con «‹ Logros» (js/movil.js)
  detalleMovil = crearDetalle(vista, lista, t("Logros"));
  buscador.addEventListener("input", filtrarTexto);
  new ResizeObserver(ajustarCercanos).observe(lista);
  // Una categoría del índice, o todos / conseguidos / por conseguir
  lista.addEventListener("click", (e) => {
    if (e.target.closest(".logros-buscar-todos")) {
      categoriaActual = "todas";
      filtroActual = "todos";
      pintar();
      buscador.focus();
      return;
    }
    const boton = e.target.closest("[data-filtro]");
    if (boton) {
      filtroActual = boton.dataset.filtro;
      pintar();
      return;
    }
    const categoria = e.target.closest("[data-categoria]");
    if (!categoria) return;
    categoriaActual = categoria.dataset.categoria;
    pintar();
    abrirPagina();
  });

  alCambiarMiPerfil(recalcular);
  alCambiarSesion(recalcular);
}

// Desde fuera (la Tienda, «Personalización»): en «Con premio»
export function abrirPremios() {
  buscador.value = "";
  categoriaActual = PREMIOS.id;
  filtroActual = "todos";
  if (filas.length) pintar();
  if (detalleMovil) abrirPagina();
}

export function mostrar() {
  calcular().catch((error) => console.error(error));
}
