// Sección «Pokédex»: tabla con las estadísticas base de todos los Pokémon y, a la derecha, la
// ficha del que se pulse (./ficha.js; en pantallas estrechas sale por encima de la tabla).
//
// Cada columna tiene un botón en su cabecera: la primera vez que se pulsa ordena de
// menor a mayor y, al volver a pulsarlo, de mayor a menor (el nombre, de la A a la Z
// y al revés). Al entrar, la tabla sale ordenada por número de Pokédex.
//
// Para añadir una columna basta con añadirla a COLUMNAS: la cabecera, las celdas y
// la ordenación salen solas.

import { cargarPokedex, RETRATOS, nombreDeFila, fotoDeFila } from "./datos.js";
import { cargarDatos } from "../comun/datos.js";
import { coloresTipo, tiposEs, iconoTipo } from "../comun/tipos.js";
import { quitarAcentos } from "../comun/utilidades.js";
import { prepararFicha, mostrarFicha, filaDeLaFicha } from "./ficha.js";
import { t, LOCALE, enIngles } from "../comun/idioma.js";
import { icono } from "../comun/iconos.js";
import { activarMenuMas } from "../comun/menu-mas.js";
import { irA, prepararSeccion } from "../navegacion.js";
import { abrirCapa, cerrarCapa } from "../comun/atras.js";
import { estadoGuardado, guardarEstado } from "../comun/recordar.js";

// "valor" es lo que se usa para ordenar. La columna de la foto no lo tiene, así que no se ordena.
// "corto": el título que se ve (con la ficha al lado no caben los largos, que van en el «title»)
const COLUMNAS = [
  { clave: "numero", titulo: t("Nº"), clase: "col-numero", valor: (p) => p.numero },
  { clave: "foto", titulo: "", clase: "col-foto" },
  { clave: "nombre", titulo: "Pokémon", clase: "col-nombre", valor: (p) => p.visible },
  { clave: "tipos", titulo: "", clase: "col-tipos" },
  { clave: "ps", titulo: t("stat|PS"), corto: t("corto|PS"), clase: "col-dato", valor: (p) => p.bases[0] },
  { clave: "ataque", titulo: t("stat|Ataque"), corto: t("corto|At."), clase: "col-dato", valor: (p) => p.bases[1] },
  { clave: "defensa", titulo: t("stat|Defensa"), corto: t("corto|Def."), clase: "col-dato", valor: (p) => p.bases[2] },
  { clave: "ataque-especial", titulo: t("stat|At. Esp."), corto: t("corto|AtE"), clase: "col-dato", valor: (p) => p.bases[3] },
  { clave: "defensa-especial", titulo: t("stat|Def. Esp."), corto: t("corto|DefE"), clase: "col-dato", valor: (p) => p.bases[4] },
  { clave: "velocidad", titulo: t("stat|Velocidad"), corto: t("corto|Vel."), clase: "col-dato", valor: (p) => p.bases[5] },
  { clave: "total", titulo: t("Total"), movil: t("corto|Tot."), clase: "col-dato col-total", valor: (p) => p.total }
];

const vista = document.getElementById("vista-pokedex");
const aviso = vista.querySelector(".pokedex-aviso");
const barra = vista.querySelector(".barra-pokedex");
const campoBuscar = vista.querySelector(".pokedex-buscar");
const cajaTipo = vista.querySelector(".pokedex-tipo");
const botonTipo = cajaTipo.querySelector(".menu-mas-boton");
const listaTipos = cajaTipo.querySelector(".pokedex-tipo-lista");
const cuentaEl = vista.querySelector(".pokedex-cuenta");
const botonFiltros = vista.querySelector(".pokedex-filtros-boton");
const panelFiltros = vista.querySelector(".pokedex-filtros");
const cuerpoVista = vista.querySelector(".pokedex-cuerpo");
const tabla = vista.querySelector(".tabla-pokedex");
const ficha = vista.querySelector(".pokedex-ficha");
const cabecera = tabla.querySelector("thead");
const cuerpo = tabla.querySelector("tbody");

let pokemon = [];               // lista completa, en el orden en que se está mostrando
const filas = new Map();        // clave -> <tr> de los que ya se han visto, para no volver a crear las fotos
const porClave = new Map();     // clave -> su Pokémon
let ordenActual = "numero";
let descendente = false;

function mostrarAviso(texto) {
  aviso.textContent = texto;
  aviso.hidden = !texto;
}

function numeroDex(id) {
  return String(id).padStart(4, "0");
}

function chipTipo(tipo) {
  return `<span class="chip-tipo" style="background:${coloresTipo[tipo]}" title="${tiposEs[tipo]}">${iconoTipo(tipo)}</span>`;
}

function filaPokemon(p) {
  return `
    <tr data-clave="${p.clave}" tabindex="0">
      <td class="col-numero">${numeroDex(p.numero)}</td>
      <td class="col-foto">${fotoDeFila(p)}</td>
      <td class="col-nombre">${p.visible}</td>
      <td class="col-tipos">${p.tipos.map(chipTipo).join("")}</td>
      ${p.bases.map((base) => `<td class="col-dato">${base}</td>`).join("")}
      <td class="col-dato col-total">${p.total}</td>
    </tr>`;
}

function celdaCabecera(c) {
  if (!c.valor) return `<th class="${c.clase}"></th>`;

  const activa = c.clave === ordenActual;
  const flecha = activa ? (descendente ? "▼" : "▲") : "↕";
  const sentido = activa && descendente ? t("Ordenar de mayor a menor") : t("Ordenar de menor a mayor");

  return `
    <th class="${c.clase} ${activa ? "ordenada" : ""}">
      <button data-orden="${c.clave}" title="${c.corto ? `${c.titulo} · ` : ""}${sentido}">
        ${c.movil ? `<span class="titulo-largo">${c.titulo}</span><span class="titulo-corto">${c.movil}</span>` : c.corto || c.titulo}<span class="flecha">${flecha}</span>
      </button>
    </th>`;
}

function pintarCabecera() {
  cabecera.innerHTML = `<tr>${COLUMNAS.map(celdaCabecera).join("")}</tr>`;
}

// Las filas de estos Pokémon: las que faltan se crean (todas de una vez) y las demás son las de siempre
const molde = document.createElement("tbody");

function filasDe(lista) {
  const faltan = lista.filter((p) => !filas.has(p.clave));
  if (faltan.length) {
    molde.innerHTML = faltan.map(filaPokemon).join("");
    [...molde.children].forEach((fila, i) => filas.set(faltan[i].clave, fila));
  }
  return lista.map((p) => filas.get(p.clave));
}

// ---------- Por tandas ----------
//
// Con las más de mil filas en la página, abrir la sección tardaba (crearlas todas, y el navegador las colocaba
// cada vez que volvía a verse). Solo están las primeras POR_TANDA que pasan los filtros y, al acercarse al
// final, otra tanda; al volver a la sección (empieza arriba), otra vez solo la primera.
const POR_TANDA = 120;
let tope = POR_TANDA;
let hayMas = false;
const marcaFinal = document.createElement("div");
marcaFinal.className = "pokedex-final";
marcaFinal.setAttribute("aria-hidden", "true");
tabla.after(marcaFinal);

function cercaDelFinal() {
  return marcaFinal.getBoundingClientRect().top < window.innerHeight + 900;
}

function otraTanda() {
  while (hayMas && !vista.hidden && cercaDelFinal()) {
    tope += POR_TANDA;
    aplicarFiltros();
  }
}

new IntersectionObserver((entradas) => {
  if (entradas.some((entrada) => entrada.isIntersecting)) otraTanda();
}, { rootMargin: "0px 0px 900px 0px" }).observe(marcaFinal);

function comparar(columna) {
  return (a, b) => {
    const valorA = columna.valor(a);
    const valorB = columna.valor(b);
    const diferencia =
      typeof valorA === "string" ? valorA.localeCompare(valorB, LOCALE) : valorA - valorB;

    // Los empates (dos Pokémon con el mismo ataque) se deshacen por el id de PokeAPI, que
    // deja cada especie seguida de sus formas aunque se esté ordenando al revés
    return (descendente ? -diferencia : diferencia) || a.clave - b.clave;
  };
}

function ordenarPor(clave) {
  const columna = COLUMNAS.find((c) => c.clave === clave);
  if (!columna) return;

  // La misma columna otra vez le da la vuelta; una columna nueva empieza de menor a mayor
  if (clave === ordenActual) descendente = !descendente;
  else {
    ordenActual = clave;
    descendente = false;
  }

  pokemon.sort(comparar(columna));
  pintarCabecera();
  aplicarFiltros(); // las que se enseñan son las primeras del orden nuevo

  // La cabecera se vuelve a crear entera, así que hay que devolver el foco al botón
  // que se acaba de pulsar (si no, no se puede seguir ordenando con el teclado)
  cabecera.querySelector(`[data-orden="${clave}"]`).focus();
}

// ---------- Buscador y filtros ----------

let textoBuscado = "";
let tipoElegido = "";

// El panel de «Filtros» (para que no se llene la barra de desplegables): generación, formas y
// legendarios. Cada grupo, una fila de botones que se marcan y desmarcan (se pueden marcar
// varios: vale cualquiera de ellos, «1ª o 2ª»); el primero, «todos», los desmarca.
const FILTROS = [
  {
    clave: "gen",
    titulo: t("Generación"),
    opciones: [["", t("Todas")], ...[1, 2, 3, 4, 5, 6, 7, 8, 9].map((gen) => [String(gen), t("gen|{n}ª", { n: gen })])],
    pasa: (p, valor) => String(p.gen) === valor
  },
  {
    clave: "forma",
    titulo: t("Formas"),
    opciones: [["", t("Todas")], ["normal", t("Solo normales")], ["regional", t("Regionales")], ["mega", t("Megas")], ["otra", t("Otras formas")]],
    pasa: (p, valor) => claseDeForma(p) === valor
  },
  {
    clave: "clase",
    titulo: t("Clase"),
    opciones: [["", t("Todos")], ["legendario", t("Legendarios")], ["singular", t("Singulares")], ["bebe", t("Bebés")], ["comun", t("Ni legendarios ni singulares")]],
    pasa: (p, valor) => (valor === "comun" ? p.clase !== "legendario" && p.clase !== "singular" : p.clase === valor)
  }
];

// Los marcados de cada grupo (vacío: todos)
const filtros = { gen: new Set(), forma: new Set(), clase: new Set() };

function claseDeForma(p) {
  if (p.normal || p.clave === p.numero) return "normal";
  if (/\((Alola|Galar|Hisui|Paldea)/.test(p.nombre)) return "regional";
  if (/\((Mega|Primigenia)/.test(p.nombre)) return "mega";
  return "otra";
}

function pasaFiltros(p) {
  if (tipoElegido && !p.tipos.includes(tipoElegido)) return false;
  const noPasa = (filtro) => {
    const marcados = filtros[filtro.clave];
    return marcados.size > 0 && ![...marcados].some((valor) => filtro.pasa(p, valor));
  };
  if (FILTROS.some(noPasa)) return false;
  return !textoBuscado || p.busqueda.includes(textoBuscado);
}

// Lo que se mueve (el panel de filtros), solo si no se ha pedido que no
const suave = () => !matchMedia("(prefers-reduced-motion: reduce)").matches;

// El panel de filtros se abre bajando poco a poco (y la tabla, con él) y se cierra igual.
// No se anima su alto: con eso la tabla entera (más de mil filas) se volvía a colocar en
// cada fotograma y daba tirones. El panel se pone o se quita de golpe y lo que se anima es
// solo un desplazamiento (transform), que no obliga a recolocar nada: la tabla sale desde
// donde estaba y el panel se descubre de arriba abajo.
let animacionesFiltros = [];

function desplegarFiltros(abrir) {
  botonFiltros.setAttribute("aria-expanded", String(abrir));
  botonFiltros.classList.toggle("abierto", abrir);
  for (const animacion of animacionesFiltros) animacion.cancel();
  animacionesFiltros = [];
  panelFiltros.hidden = false;
  if (!suave()) {
    panelFiltros.hidden = !abrir;
    medirFicha();
    return;
  }

  const alto = panelFiltros.offsetHeight + parseFloat(getComputedStyle(panelFiltros).marginTop);
  // Al cerrar, todo se queda en su sitio final (fill) hasta quitar el panel: si no, la tabla
  // volvería abajo un fotograma antes de que el panel se fuera
  const opciones = { duration: 220, easing: "ease-in-out", fill: abrir ? "none" : "forwards" };
  const abierto = { transform: "translateY(0)", clipPath: "inset(0 0 0 0)", opacity: 1 };
  const cerrado = { transform: `translateY(${-alto}px)`, clipPath: `inset(${alto}px 0 0 0)`, opacity: 0 };
  const panel = panelFiltros.animate(abrir ? [cerrado, abierto] : [abierto, cerrado], opciones);
  const debajo = cuerpoVista.animate(
    abrir ? [{ transform: `translateY(${-alto}px)` }, { transform: "translateY(0)" }] : [{ transform: "translateY(0)" }, { transform: `translateY(${-alto}px)` }],
    opciones
  );
  animacionesFiltros = [panel, debajo];
  debajo.finished.then(medirFicha, () => {});
  // Al cerrar, el panel se quita justo cuando la tabla ha llegado arriba: no se nota el cambio
  if (!abrir) {
    panel.onfinish = () => {
      panelFiltros.hidden = true;
      panel.cancel();
      debajo.cancel();
      animacionesFiltros = [];
      medirFicha();
    };
  }
}

// El desplegable de los tipos: el elegido en el botón y, en la lista, todos con su icono
function pintarTipo() {
  const opcion = (valor, nombre) => `
    <button data-tipo="${valor}" class="${valor === tipoElegido ? "elegido" : ""}" aria-pressed="${valor === tipoElegido}">
      ${valor ? chipTipo(valor) : `<span class="chip-tipo chip-todos"></span>`}${nombre}
    </button>`;
  listaTipos.innerHTML = opcion("", t("Todos los tipos")) + Object.keys(tiposEs).map((tipo) => opcion(tipo, tiposEs[tipo])).join("");
  botonTipo.innerHTML = `
    ${tipoElegido ? chipTipo(tipoElegido) : ""}
    <span class="pokedex-tipo-nombre">${tipoElegido ? tiposEs[tipoElegido] : t("Todos los tipos")}</span>
    ${icono("abajo")}`;
}

function pintarFiltros() {
  const activos = FILTROS.reduce((suma, filtro) => suma + filtros[filtro.clave].size, 0);
  panelFiltros.innerHTML =
    FILTROS.map(
      (filtro) => `
        <div class="pokedex-filtro">
          <span class="pokedex-filtro-titulo">${filtro.titulo}</span>
          <div class="pokedex-filtro-opciones">
            ${filtro.opciones
              .map(([valor, texto]) => {
                const marcados = filtros[filtro.clave];
                const activa = valor === "" ? marcados.size === 0 : marcados.has(valor);
                return `<button class="${activa ? "activa" : ""}" data-filtro="${filtro.clave}" data-valor="${valor}" aria-pressed="${activa}">${texto}</button>`;
              })
              .join("")}
          </div>
        </div>`
    ).join("") + (activos ? `<button class="pokedex-filtros-quitar">${t("Quitar filtros")}</button>` : "");
  botonFiltros.innerHTML = `${t("Filtros")}${activos ? ` <span class="pokedex-filtros-cuantos">${activos}</span>` : ""}`;
  botonFiltros.classList.toggle("con-filtros", activos > 0);
}

// Al recargar, donde estabas: el orden, el tipo, los filtros y el Pokémon de la ficha (js/comun/recordar.js)
let fichaGuardada = null;

function guardarPokedex() {
  const elegida = filaDeLaFicha();
  guardarEstado("pokedex", {
    orden: ordenActual,
    descendente,
    tipo: tipoElegido,
    filtros: Object.fromEntries(Object.entries(filtros).map(([clave, marcados]) => [clave, [...marcados]])),
    ficha: elegida ? elegida.clave : fichaGuardada
  });
}

function recuperarPokedex() {
  const guardado = estadoGuardado("pokedex", {});
  if (COLUMNAS.some((columna) => columna.clave === guardado.orden)) {
    ordenActual = guardado.orden;
    descendente = Boolean(guardado.descendente);
    if (ordenActual !== "numero" || descendente) pokemon.sort(comparar(COLUMNAS.find((columna) => columna.clave === ordenActual)));
  }
  if (typeof guardado.tipo === "string") tipoElegido = guardado.tipo;
  for (const filtro of FILTROS) {
    for (const valor of (guardado.filtros || {})[filtro.clave] || []) {
      if (filtro.opciones.some(([cada]) => String(cada) === String(valor))) filtros[filtro.clave].add(valor);
    }
  }
  fichaGuardada = Number.isFinite(guardado.ficha) ? guardado.ficha : null;
}

// Pone en la tabla las que tocan. Las filas son siempre las mismas (no se recargan las fotos) y las del principio
// que ya estén en su sitio no se tocan
function aplicarFiltros() {
  guardarPokedex();
  const pasan = pokemon.filter(pasaFiltros);
  const visibles = pasan.length;
  const nuevas = filasDe(pasan.slice(0, tope));
  let iguales = 0;
  while (iguales < nuevas.length && cuerpo.children[iguales] === nuevas[iguales]) iguales++;
  if (!iguales) cuerpo.replaceChildren(...nuevas);
  else {
    while (cuerpo.children.length > iguales) cuerpo.lastElementChild.remove();
    cuerpo.append(...nuevas.slice(iguales));
  }
  hayMas = visibles > tope;

  const cuenta = visibles === pokemon.length ? `${visibles} Pokémon` : t("{n} de {total}", { n: visibles, total: pokemon.length });
  cuentaEl.innerHTML = `${cuenta}${visibles ? `<span class="pokedex-pista"> · ${t("pulsa una fila para verlo a la derecha")}</span>` : ""}`;
  tabla.hidden = visibles === 0;
  // Sin ninguno, ni tabla ni ficha: solo el aviso
  cuerpoVista.hidden = visibles === 0;
  mostrarAviso(visibles === 0 ? t("Ningún Pokémon coincide con la búsqueda.") : "");
}

function prepararFiltros() {
  activarMenuMas(cajaTipo, "abajo");
  pintarTipo();

  campoBuscar.addEventListener("input", () => {
    textoBuscado = quitarAcentos(campoBuscar.value.trim());
    aplicarFiltros();
  });

  listaTipos.addEventListener("click", (e) => {
    const boton = e.target.closest("[data-tipo]");
    if (!boton) return;
    tipoElegido = boton.dataset.tipo;
    pintarTipo();
    aplicarFiltros();
  });

  // Abierto o cerrando: lo que diga el botón (el panel sigue a la vista mientras se cierra)
  botonFiltros.addEventListener("click", () => desplegarFiltros(botonFiltros.getAttribute("aria-expanded") !== "true"));

  panelFiltros.addEventListener("click", (e) => {
    const boton = e.target.closest("button");
    if (!boton) return;
    if (boton.classList.contains("pokedex-filtros-quitar")) {
      for (const filtro of FILTROS) filtros[filtro.clave].clear();
    } else if (boton.dataset.filtro) {
      const marcados = filtros[boton.dataset.filtro];
      const valor = boton.dataset.valor;
      if (!valor) marcados.clear();
      else if (marcados.has(valor)) marcados.delete(valor);
      else marcados.add(valor);
      // Todos los de un grupo marcados es lo mismo que ninguno
      const filtro = FILTROS.find((cada) => cada.clave === boton.dataset.filtro);
      if (marcados.size === filtro.opciones.length - 1) marcados.clear();
    } else return;
    pintarFiltros();
    aplicarFiltros();
  });

  pintarFiltros();
}

export async function iniciar() {
  // El nombre de la sección, arriba a la izquierda (estilo «Parches»)
  vista.insertAdjacentHTML("afterbegin", `<h2 class="seccion-titulo">${icono("pokedex")} ${t("Pokédex")}</h2>`);
  mostrarAviso(t("Cargando la Pokédex (solo tarda la primera vez)..."));

  try {
    pokemon = await cargarPokedex();
    // En inglés, los nombres de las especies (la tabla va en español)
    if (enIngles) await cargarDatos();
  } catch (error) {
    mostrarAviso(t("No he podido cargar la Pokédex. Revisa tu conexión y recarga la página."));
    throw error;
  }

  // Texto por el que se busca: nombre sin acentos y número, para poder buscar "25" o "pikachu"
  // (y en inglés, también por el nombre en inglés)
  for (const p of pokemon) {
    p.visible = nombreDeFila(p);
    p.busqueda = `${quitarAcentos(p.nombre)} ${p.visible === p.nombre ? "" : quitarAcentos(p.visible)} ${p.numero}`;
    porClave.set(p.clave, p);
  }

  // Medidas de las hojas de retratos, para que el CSS sepa dónde cae cada casilla
  vista.style.setProperty("--hoja-columnas", RETRATOS.columnas);
  vista.style.setProperty("--hoja-filas", RETRATOS.filasPorHoja);

  recuperarPokedex();
  pintarCabecera();
  prepararFiltros();
  aplicarFiltros();
  mostrarAviso("");
  barra.hidden = false;
  tabla.hidden = false;

  // Un solo oyente para los botones de todas las columnas
  cabecera.addEventListener("click", (e) => {
    const boton = e.target.closest("[data-orden]");
    if (boton) ordenarPor(boton.dataset.orden);
  });

  // Pulsar una fila (o Intro en ella): ese Pokémon, a la ficha
  cuerpo.addEventListener("click", (e) => {
    const fila = e.target.closest("tr[data-clave]");
    if (fila) elegir(Number(fila.dataset.clave), true);
  });
  cuerpo.addEventListener("keydown", (e) => {
    const fila = e.target.closest("tr[data-clave]");
    if (!fila) return;
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      elegir(Number(fila.dataset.clave), true);
    } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      // Arriba y abajo: a la fila de al lado
      e.preventDefault();
      const otra = e.key === "ArrowDown" ? fila.nextElementSibling : fila.previousElementSibling;
      if (otra) {
        otra.focus();
        if (!estrecha.matches) elegir(Number(otra.dataset.clave), false);
      }
    }
  });

  prepararFicha(ficha, {
    // Un Pokémon de la línea evolutiva: su forma si está en la tabla y si no, su especie
    alElegir: (clave, numero) => elegir(porClave.has(clave) ? clave : numero, false),
    alEquipo: async (fila) => {
      cerrarFicha();
      const modulo = await prepararSeccion("equipos");
      await irA("crear");
      await modulo.anadirDesdePokedex(fila);
    },
    aCalculadora: async (fila) => {
      cerrarFicha();
      const modulo = await prepararSeccion("calculadora");
      await irA("calculadora");
      modulo.ponerDesdePokedex(fila.clave);
    },
    alCerrar: cerrarFicha
  });

  // Con la ficha al lado, sale ya la del primero; en pantallas estrechas, al pulsar
  // (al recargar, la que tenías abierta)
  if (fichaGuardada !== null && porClave.has(fichaGuardada)) elegir(fichaGuardada, false);
  else if (!estrecha.matches && pokemon.length) elegir(pokemon[0].clave, false);
  fichaGuardada = null;
  medirFicha();
  window.addEventListener("resize", medirFicha);
}

// Dónde empieza la ficha con la página arriba del todo: ahí se queda al bajar y mide hasta el
// final de la pantalla (css/pokedex.css). Cambia con la ventana y al abrir o cerrar los filtros.
// Las medidas van en la ficha, no en la sección: ahí obligaban a recalcular la tabla entera en cada fotograma al bajar.
let arribaFicha = 0;

function medirFicha() {
  if (vista.hidden || estrecha.matches) return;
  arribaFicha = cuerpoVista.getBoundingClientRect().top + window.scrollY;
  ficha.style.setProperty("--pdx-arriba", `${Math.round(arribaFicha)}px`);
  ajustarAltoFicha();
}

// Al bajar, la ficha sube con la tabla hasta quedarse pegada arriba (a PEGADA px) y crece con el sitio que
// queda libre: --pdx-visible es dónde empieza ahora (css/pokedex.css calcula su alto con eso)
const PEGADA = 10;
let ajustando = false;

function ajustarAltoFicha() {
  if (vista.hidden || estrecha.matches) return;
  const arriba = Math.max(PEGADA, arribaFicha - window.scrollY);
  ficha.style.setProperty("--pdx-visible", `${Math.round(arriba)}px`);
}

window.addEventListener("scroll", () => {
  if (ajustando) return;
  ajustando = true;
  requestAnimationFrame(() => {
    ajustando = false;
    ajustarAltoFicha();
  });
}, { passive: true });

// Por debajo de este ancho la ficha no cabe al lado: sale por encima de la tabla (css/pokedex.css)
const estrecha = matchMedia("(max-width: 1100px)");

function elegir(clave, conRaton) {
  const p = porClave.get(clave);
  if (!p) return;
  const antes = filaDeLaFicha();
  if (antes && filas.get(antes.clave)) filas.get(antes.clave).classList.remove("elegida");
  const [fila] = filasDe([p]);
  // Desde la línea evolutiva de otro, y la tabla no lo tiene (el buscador o los filtros lo dejan fuera): su fila
  // sale debajo de la de ese otro, para comparar las estadísticas. Se va al buscar o filtrar otra cosa
  const filaAntes = antes && filas.get(antes.clave);
  if (!fila.isConnected && filaAntes && filaAntes.isConnected) filaAntes.after(fila);
  fila.classList.add("elegida");
  fichaGuardada = clave;
  if (estrecha.matches) {
    vista.classList.add("con-ficha");
    document.documentElement.classList.add("pokedex-ficha-abierta");
    abrirCapa(capaFicha);
  } else if (!conRaton) {
    // Desde la línea evolutiva o con las flechas: que la fila se vea
    fila.scrollIntoView({ block: "nearest" });
  }
  mostrarFicha(p);
  guardarPokedex();
}

// En pantallas estrechas la ficha tapa la tabla: «Atrás» (o el gesto de volver del móvil) la cierra
// y vuelve a la tabla, en vez de irse de la sección (js/comun/atras.js)
const capaFicha = {
  abierta: () => vista.classList.contains("con-ficha") && !vista.hidden,
  cerrar: () => {
    cerrarFicha();
    return true;
  }
};

function cerrarFicha() {
  vista.classList.remove("con-ficha");
  document.documentElement.classList.remove("pokedex-ficha-abierta");
  cerrarCapa(capaFicha);
}

// Escape cierra la ficha cuando va por encima
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && vista.classList.contains("con-ficha")) cerrarFicha();
});

export function mostrar() {
  // la tabla se mantiene como se dejó (con el orden que eligiera el usuario), pero solo con la
  // primera tanda a la vista (la sección empieza arriba)
  if (pokemon.length && tope > POR_TANDA) {
    tope = POR_TANDA;
    aplicarFiltros();
  }
  requestAnimationFrame(medirFicha);
  requestAnimationFrame(otraTanda);
}
