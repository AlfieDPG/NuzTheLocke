// ---------- El móvil: barra de abajo y hoja de «Más» ----------
//
// En pantallas estrechas (css/movil.css) el panel lateral pasa a ser una barra fina arriba (logo,
// chat, campana y tu foto) y abajo sale .barra-movil con las secciones de más uso: Inicio, Lockes,
// Rutas, Level caps y «Más». «Más» abre el menú lateral entero (el mismo, con sus grupos, la sesión y
// el pie) como una hoja que sube desde abajo. Mientras está abierta, «Más» pasa a ser una aspa. Se
// cierra al elegir una sección, al tocar fuera, con esa aspa o con «Atrás» (js/comun/atras.js).
//
// La barra de abajo marca la sección abierta; si no es una de las suyas, marca «Más».

import { icono } from "./comun/iconos.js";
import { t } from "./comun/idioma.js";
import { irA } from "./navegacion.js";
import { abrirCapa, cerrarCapa } from "./comun/atras.js";
import { deslizarElegidos } from "./comun/deslizadores.js";

export const ES_MOVIL = matchMedia("(max-width: 760px)");

const barra = document.querySelector(".barra-movil");
const botonMas = barra.querySelector(".barra-movil-mas");
const lateral = document.querySelector(".barra-lateral");
const menu = lateral.querySelector(".menu-lateral");
const fondo = document.querySelector(".hoja-fondo");

const capa = {
  abierta: () => lateral.classList.contains("hoja-abierta"),
  cerrar: () => {
    pintarHoja(false);
    marcar();
    return true;
  }
};

function pintarHoja(abierta) {
  lateral.classList.toggle("hoja-abierta", abierta);
  document.documentElement.classList.toggle("hoja-menu-abierta", abierta);
  fondo.hidden = !abierta;
  botonMas.setAttribute("aria-expanded", String(abierta));
  botonMas.querySelector("svg").outerHTML = icono(abierta ? "aspa" : "menu");
}

export function abrirHoja() {
  if (capa.abierta()) return;
  for (const boton of barra.querySelectorAll(".activa")) boton.classList.remove("activa");
  pintarHoja(true);
  abrirCapa(capa);
}

export function cerrarHoja() {
  if (!capa.abierta()) return;
  pintarHoja(false);
  cerrarCapa(capa);
  marcar();
}

// Qué botón de la barra va marcado: el de la sección abierta, o «Más»
function marcar() {
  if (capa.abierta()) return; // con la hoja abierta, «Más» es la aspa
  const activa = menu.querySelector("[data-vista].activa");
  const vista = activa ? activa.dataset.vista : (location.hash.slice(1) || "inicio");
  let alguno = false;
  for (const boton of barra.querySelectorAll("[data-vista]")) {
    const es = boton.dataset.vista === vista;
    boton.classList.toggle("activa", es);
    alguno ||= es;
  }
  botonMas.classList.toggle("activa", !alguno);
  // «Más» con el color de la sección abierta (si es de las suyas). Solo donde se ve la barra: leer el color obliga a
  // calcular los estilos de la página en cada cambio de sección
  if (!alguno && activa && ES_MOVIL.matches) botonMas.style.setProperty("--color-boton", getComputedStyle(activa).getPropertyValue("--color-boton"));
  else botonMas.style.removeProperty("--color-boton");
}

// Las pestañas de cuaderno van en una fila que se desplaza de lado (css/movil.css): la elegida, a la vista
function centrarPestanas(fila, suave = false) {
  const activa = fila.querySelector(":scope > button:is(.activa, .elegido)");
  if (!activa || fila.scrollWidth <= fila.clientWidth) return;
  const izquierda = activa.offsetLeft - (fila.clientWidth - activa.offsetWidth) / 2;
  fila.scrollTo({ left: Math.max(0, izquierda), behavior: suave ? "smooth" : "auto" });
}

function centrarTodas() {
  if (!ES_MOVIL.matches) return;
  for (const fila of document.querySelectorAll("main > section:not([hidden]) :is(.selector-regiones, .selector-juegos)")) centrarPestanas(fila);
}

// ---------- Lista → detalle (2026-12-08) ----------
// En el móvil, las secciones de «lista y lo elegido al lado» (Amigos, Pokédex, Logros...) enseñan una
// cosa cada vez, como las apps: primero la lista; al tocar algo, lo elegido ocupa la pantalla con un
// botón «‹ Volver» arriba (el gesto o botón «Atrás» del móvil hace lo mismo, js/comun/atras.js).
// El cuerpo lleva la clase .con-detalle mientras se ve lo elegido; qué se esconde lo dice css/movil.css.
// El botón va delante del detalle, fuera de él: así no se lo lleva un repintado del detalle.
const detalles = new Set();

export function crearDetalle(cuerpo, detalle, titulo) {
  const boton = document.createElement("button");
  boton.type = "button";
  boton.className = "movil-volver";
  boton.innerHTML = `${icono("atras")}<span>${titulo}</span>`;
  cuerpo.insertBefore(boton, detalle);

  let bajadoLista = 0;
  const abierta = () => cuerpo.classList.contains("con-detalle");
  const capaDetalle = {
    abierta: () => abierta() && cuerpo.offsetParent !== null,
    cerrar: () => {
      cerrar();
      return true;
    }
  };

  function abrir() {
    if (!ES_MOVIL.matches) return;
    if (!abierta()) {
      bajadoLista = scrollY;
      cuerpo.classList.add("con-detalle");
      abrirCapa(capaDetalle);
    }
    scrollTo({ top: 0, behavior: "instant" });
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
      detalle.animate([{ opacity: 0, transform: "translateX(1rem)" }, { opacity: 1, transform: "none" }], { duration: 200, easing: "ease-out" });
    }
  }

  function cerrar() {
    if (!abierta()) return;
    cuerpo.classList.remove("con-detalle");
    cerrarCapa(capaDetalle);
    requestAnimationFrame(() => scrollTo({ top: bajadoLista, behavior: "instant" }));
  }

  boton.addEventListener("click", cerrar);
  const control = { abrir, cerrar, abierta, cuerpo };
  detalles.add(control);
  return control;
}

// ---------- Pestañas de paneles (2026-12-08) ----------
// Donde en el ordenador hay dos paneles a la vez (un locke y su actividad, un reto y su clasificación...),
// en el móvil se enseña uno y se cambia con unas pestañas: un surco con el parche de la elegida que se
// desliza (js/comun/deslizadores.js), como los filtros de Logros. La sección lleva data-ver-movil con la
// elegida; qué se esconde lo dice css/movil.css. Solo se ven en el móvil.
export function crearPestanas(seccion, antesDe, opciones, alCambiar) {
  const fila = document.createElement("div");
  fila.className = "movil-pestanas";
  fila.setAttribute("role", "group");
  fila.innerHTML = opciones
    .map((opcion) => `<button type="button" data-ver="${opcion.id}">${opcion.icono ? icono(opcion.icono) : ""}<span>${opcion.nombre}</span></button>`)
    .join("");
  antesDe.before(fila);

  function elegir(id) {
    seccion.dataset.verMovil = id;
    for (const boton of fila.querySelectorAll("button")) {
      const es = boton.dataset.ver === id;
      boton.classList.toggle("elegido", es);
      boton.setAttribute("aria-pressed", String(es));
    }
    requestAnimationFrame(() => deslizarElegidos(seccion, ".movil-pestanas"));
  }

  fila.addEventListener("click", (e) => {
    const boton = e.target.closest("[data-ver]");
    if (!boton || boton.classList.contains("elegido")) return;
    elegir(boton.dataset.ver);
    scrollTo({ top: 0, behavior: "instant" });
    if (alCambiar) alCambiar(boton.dataset.ver);
  });
  // Si se pintó sin verse (sección escondida) o cambia la letra, el parche a su sitio
  new ResizeObserver(() => deslizarElegidos(seccion, ".movil-pestanas")).observe(fila);
  elegir(opciones[0].id);
  return { elegir, fila };
}

// Al cambiar de sección o pasar a pantalla ancha, los detalles que ya no se ven, cerrados
function cerrarDetallesOcultos(todos = false) {
  for (const control of detalles) {
    if (control.abierta() && (todos || control.cuerpo.offsetParent === null)) control.cerrar();
  }
}

// ---------- Arrastrar una ventana hacia abajo para cerrarla ----------
// En el móvil las ventanas son hojas que suben desde abajo (css/movil.css). Se pueden bajar con el
// dedo desde su parte de arriba (la cabecera), si lo que se desplaza dentro está arriba del todo.
// Al soltar: si ha bajado bastante (o deprisa), se cierra como al pulsar fuera (un «cancel» que la
// ventana puede parar, js/main.js); si no, vuelve a su sitio.
const ZONA_ARRASTRE = 5; // rem desde arriba de la ventana

function seDesplazaArriba(desde, ventana) {
  for (let nodo = desde; nodo && nodo !== ventana; nodo = nodo.parentElement) {
    if (nodo.scrollHeight > nodo.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(nodo).overflowY)) {
      if (nodo.scrollTop > 0) return false;
    }
  }
  return true;
}

function arrastrarVentanas() {
  let ventana = null;
  let y0 = 0;
  let x0 = 0;
  let t0 = 0;
  let bajado = 0;
  let activo = false;

  const soltar = (cerrar) => {
    const v = ventana;
    ventana = null;
    activo = false;
    if (!v) return;
    v.style.transition = "transform 0.2s ease-out";
    if (cerrar) {
      v.style.transform = "translateY(100%)";
      setTimeout(() => {
        if (v.open) v.close();
        v.style.transform = "";
        v.style.transition = "";
        v.classList.remove("arrastrando");
      }, 190);
    } else {
      v.style.transform = "";
      setTimeout(() => {
        v.style.transition = "";
        v.classList.remove("arrastrando");
      }, 210);
    }
  };

  document.addEventListener("touchstart", (e) => {
    ventana = null;
    if (!ES_MOVIL.matches || e.touches.length !== 1) return;
    const v = e.target.closest("dialog[open]");
    if (!v || v.classList.contains("foro-visor") || !v.matches(":modal")) return;
    if (e.target.closest("input, textarea, select, [contenteditable], [draggable='true']")) return;
    const toque = e.touches[0];
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
    if (toque.clientY - v.getBoundingClientRect().top > ZONA_ARRASTRE * rem) return;
    if (!seDesplazaArriba(e.target, v)) return;
    ventana = v;
    y0 = toque.clientY;
    x0 = toque.clientX;
    t0 = performance.now();
    bajado = 0;
  }, { passive: true });

  document.addEventListener("touchmove", (e) => {
    if (!ventana) return;
    const toque = e.touches[0];
    const dy = toque.clientY - y0;
    const dx = toque.clientX - x0;
    if (!activo) {
      if (Math.abs(dx) > 12 && Math.abs(dx) > dy) return void (ventana = null);
      if (dy < 8) return;
      activo = true;
      ventana.classList.add("arrastrando");
      ventana.style.transition = "none";
    }
    e.preventDefault();
    bajado = Math.max(0, dy);
    ventana.style.transform = `translateY(${bajado}px)`;
  }, { passive: false });

  const alSoltar = () => {
    if (!ventana) return;
    if (!activo) return void (ventana = null);
    const deprisa = bajado / Math.max(1, performance.now() - t0) > 0.6;
    const cerrar = bajado > Math.min(140, ventana.offsetHeight * 0.3) || (deprisa && bajado > 50);
    if (!cerrar) return soltar(false);
    // Como al pulsar fuera: la ventana puede negarse (obligatorias, cambios sin guardar...)
    const cancelar = new Event("cancel", { cancelable: true });
    soltar(ventana.dispatchEvent(cancelar) && ventana.open);
  };
  document.addEventListener("touchend", alSoltar);
  document.addEventListener("touchcancel", () => soltar(false));
}

export function iniciarMovil() {
  arrastrarVentanas();

  for (const boton of barra.querySelectorAll("[data-icono]")) {
    const texto = boton === botonMas ? t("menu|Más") : boton.textContent.trim();
    boton.innerHTML = `${icono(boton.dataset.icono)}<span>${texto}</span>`;
  }

  barra.addEventListener("click", (e) => {
    const boton = e.target.closest("button");
    if (!boton) return;
    if (boton === botonMas) return capa.abierta() ? cerrarHoja() : abrirHoja();
    cerrarHoja();
    irA(boton.dataset.vista);
  });

  // Elegir una sección, las preguntas frecuentes o los ajustes cierra la hoja. En captura: antes de que
  // se abra la sección o la ventana, para que el historial quede en orden (js/comun/atras.js)
  lateral.addEventListener("click", (e) => {
    if (e.target.closest(".menu-lateral [data-vista], .pie-lateral button, .enlace-legal")) cerrarHoja();
  }, true);
  fondo.addEventListener("click", cerrarHoja);

  // La sección abierta, siempre al día (el menú lateral es quien sabe cuál es)
  new MutationObserver(() => {
    marcar();
    requestAnimationFrame(centrarTodas);
    requestAnimationFrame(() => cerrarDetallesOcultos());
  }).observe(menu, { subtree: true, attributes: true, attributeFilter: ["class"] });
  // (Inicio no está en el menú: también al cambiar la dirección, y al cargar la página)
  addEventListener("popstate", () => requestAnimationFrame(centrarTodas));
  setTimeout(centrarTodas, 800);

  document.addEventListener("click", (e) => {
    if (!ES_MOVIL.matches) return;
    const pestana = e.target.closest(":is(.selector-regiones, .selector-juegos) > button");
    // (la fila se suele volver a pintar al cambiar de pestaña: se buscan otra vez)
    if (pestana) setTimeout(centrarTodas, 60);
  });
  marcar();

  // Al pasar a pantalla ancha, nada de hoja; al volver a estrecha, el botón de la barra con su color
  ES_MOVIL.addEventListener("change", () => {
    if (ES_MOVIL.matches) {
      marcar();
      return;
    }
    cerrarHoja();
    cerrarDetallesOcultos(true);
  });
}
