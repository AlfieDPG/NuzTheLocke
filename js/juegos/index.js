// Sección «Juegos»: los retos del día. (La Tienda y los huevos tienen su propia sección:
// js/tienda/index.js.)
//
// Tres columnas que llegan hasta abajo de la pantalla en el ordenador (en pantallas más estrechas, dos
// o una; css/juegos.css, «A toda la altura»):
//   · Izquierda, la cartilla de hoy: los diez retos, con un sello «+N» en los ya hechos y un
//     hueco de puntos en los que faltan; encima, la racha de la semana (los días jugados), y debajo,
//     «Compartir resultados» (js/juegos/compartir.js).
//   · En medio, el reto elegido (js/juegos/silueta.js, pistas.js, eficaz.js, masomenos.js,
//     grito.js, evolucion.js, tipos.js, intruso.js, region.js y locke.js; lo común en js/juegos/comun.js).
//   · Derecha, la clasificación con tus amigos (hoy, esta semana o siempre): los que quepan hasta
//     abajo y, si hay más, «Ver todos» al pie, que los abre en una ventana.
//
// Las Pokédólares (cómo se ganan y cómo se guardan) están en js/comun/fichas.js.

import { icono } from "../comun/iconos.js";
import { flechasIr } from "../comun/utilidades.js";
import { escaparHTML } from "../comun/utilidades.js";
import { usuarioActual, alCambiarSesion, baseDeDatos } from "../comun/nube.js";
import { miPerfil, alCambiarMiPerfil, amigosAceptados, perfilesDeAmigos, alCambiarPerfilesAmigos } from "../comun/perfiles.js";
import {
  saldo, rachaDe, bonoRacha, fichasDeJuegos, marcoDe, claseMarco, hoy, lunesDe, fichasDeLaSemana
} from "../comun/fichas.js";
import { t, LOCALE } from "../comun/idioma.js";
import { irA } from "../navegacion.js";
import { deslizarElegidos } from "../comun/deslizadores.js";
import { estadoDe } from "./comun.js";
import { compartirResultados } from "./compartir.js";
import { montarSilueta } from "./silueta.js";
import { montarPistas } from "./pistas.js";
import { montarEficaz } from "./eficaz.js";
import { montarMasOMenos } from "./masomenos.js";
import { montarLocke } from "./locke.js";
import { montarGrito } from "./grito.js";
import { montarEvolucion } from "./evolucion.js";
import { montarTipos } from "./tipos.js";
import { montarIntruso } from "./intruso.js";
import { montarRegion } from "./region.js";
import { JUEGOS_AMIGOS, montarAmigos, activarAmigos, pendientesDe } from "./amigos.js";
import { alCambiarJuntos, partidaJuntos, nombreJuegoJuntos } from "../comun/juntos.js";
import { crearDetalle, ES_MOVIL } from "../movil.js";
import { estadoGuardado, guardarEstado } from "../comun/recordar.js";

// Los juegos con amigos van en la cartilla como «amigos:quien»...
const esDeAmigos = (id) => String(id || "").startsWith("amigos:");
const juegoDeAmigos = (id) => String(id).slice(7);

const vista = document.getElementById("vista-juegos");
const cuerpo = vista.querySelector(".juegos-cuerpo");

const numero = (n) => n.toLocaleString(LOCALE);
const moneda = (n) => `<span class="ficha-cifra"><span class="ficha-moneda"></span>${numero(n)}</span>`;

// Los retos, en el orden de la cartilla. «maximo»: los Pokédólares que da como mucho (sin la racha)
const JUEGOS = [
  { id: "silueta", nombre: t("¿Quién es ese Pokémon?"), icono: "lupa", maximo: 120, montar: montarSilueta },
  { id: "pistas", nombre: t("Adivínalo"), icono: "pokedex", maximo: 100, montar: montarPistas },
  { id: "eficaz", nombre: t("Supereficaz"), icono: "rayo", maximo: 100, montar: montarEficaz },
  { id: "masomenos", nombre: t("¿Más o menos?"), icono: "estadisticas", maximo: 100, montar: montarMasOMenos },
  { id: "grito", nombre: t("¿De quién es este grito?"), icono: "campana", maximo: 90, montar: montarGrito },
  { id: "evolucion", nombre: t("¿En qué evoluciona?"), icono: "intercambiar", maximo: 96, montar: montarEvolucion },
  { id: "tipos", nombre: t("¿De qué tipo es?"), icono: "etiqueta", maximo: 96, montar: montarTipos },
  { id: "intruso", nombre: t("El intruso"), icono: "cuadricula", maximo: 100, montar: montarIntruso },
  { id: "region", nombre: t("¿De qué región es?"), icono: "mapa", maximo: 96, montar: montarRegion },
  { id: "locke", nombre: t("Locke del día"), icono: "espadas", maximo: 120, montar: montarLocke }
];
let reto = estadoGuardado("juegos", { reto: null }).reto; // al recargar, el reto que tenías abierto (js/comun/recordar.js)

// ---------- La cartilla ----------

// Un día («2026-11-12») movido «cuantos» días
function moverDia(dia, cuantos) {
  const fecha = new Date(`${dia}T12:00:00Z`);
  fecha.setUTCDate(fecha.getUTCDate() + cuantos);
  return fecha.toISOString().slice(0, 10);
}

// La semana de lunes a domingo: los días de la racha que llevas, hoy y los que quedan
function plantillaSemana(perfil) {
  const dia = hoy();
  const lunes = lunesDe(dia);
  const juegos = (perfil && perfil.juegos) || {};
  const racha = rachaDe(perfil);
  const jugados = new Set(Array.from({ length: racha }, (_, i) => moverDia(juegos.dia, -i)));
  const letras = [t("dia|L"), t("dia|M"), t("dia|X"), t("dia|J"), t("dia|V"), t("dia|S"), t("dia|D")];
  return letras
    .map((letra, i) => {
      const cada = moverDia(lunes, i);
      const clase = [jugados.has(cada) ? "jugado" : "", cada === dia ? "hoy" : ""].join(" ");
      return `<span class="semana-dia ${clase}"><span></span>${letra}</span>`;
    })
    .join("");
}

function plantillaReto(juego) {
  const estado = estadoDe(juego.id);
  const clase = [estado.fin ? "hecho" : "", juego.id === reto ? "activo" : ""].join(" ");
  let marca;
  let detalle;
  if (estado.fin) {
    marca = estado.fichas != null ? `+${estado.fichas}` : icono("visto");
    detalle = estado.fichas != null ? t("Hecho") : t("Jugado");
  } else {
    marca = icono(juego.icono);
    detalle = juego.id === reto
      ? t("Jugando")
      : `<span class="ficha-moneda"></span>${t("hasta {n}", { n: juego.maximo })}`;
  }
  return `
    <button class="reto-fila ${clase} ${juego.id === reto ? "elegido" : ""}" data-reto="${juego.id}" ${juego.id === reto ? 'aria-current="true"' : ""}>
      <span class="reto-marca">${marca}</span>
      <span class="reto-texto"><strong>${juego.nombre}</strong><small>${detalle}</small></span>
    </button>`;
}

// Un juego con amigos en la cartilla: con cuántas cosas te esperan (invitaciones y partidas en las que te toca)
function plantillaRetoAmigos(juego) {
  const id = `amigos:${juego.id}`;
  const pendientes = usuarioActual() ? pendientesDe(juego.id) : 0;
  return `
    <button class="reto-fila ${id === reto ? "activo elegido" : ""}" data-reto="${id}" ${id === reto ? 'aria-current="true"' : ""}>
      <span class="reto-marca">${icono(juego.icono)}</span>
      <span class="reto-texto"><strong>${escaparHTML(nombreJuegoJuntos(juego.id))}</strong><small>${pendientes
        ? t(pendientes === 1 ? "{n} te espera" : "{n} te esperan", { n: pendientes })
        : id === reto ? t("Jugando") : t("Para dos")}</small></span>
      ${pendientes ? `<span class="reto-aviso">${pendientes}</span>` : ""}
    </button>`;
}

function pintarCartilla() {
  const caja = cuerpo.querySelector(".retos-cartilla");
  if (!caja) return;
  const perfil = usuarioActual() ? miPerfil() : null;
  const hechos = JUEGOS.filter((juego) => estadoDe(juego.id).fin).length;
  const racha = perfil ? rachaDe(perfil) : 0;
  const bono = bonoRacha(racha + 1);
  const fecha = new Date(`${hoy()}T12:00:00Z`).toLocaleDateString(LOCALE, { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
  caja.innerHTML = `
    <div class="cartilla-cabeza">
      <h2>${icono("calendario")} ${hechos === JUEGOS.length ? t("¡Todos hechos!") : t("Hoy, {n} de {total}", { n: hechos, total: JUEGOS.length })}</h2>
      <span class="juegos-nota">${escaparHTML(fecha)}</span>
    </div>
    ${perfil
      ? `<div class="cartilla-semana" aria-label="${t("Tu racha esta semana")}">${plantillaSemana(perfil)}</div>
         <p class="cartilla-racha ${racha ? "activa" : ""}">${icono("rayo")}<span>${racha
           ? `<b>${t(racha === 1 ? "{n} día seguido" : "{n} días seguidos", { n: racha })}</b> · ${t("+{n} en cada reto", { n: bono })}`
           : t("Juega hoy y mañana: la racha da Pokédólares extra")}</span></p>`
      : ""}
    <div class="cartilla-retos" data-fila="retos">${JUEGOS.map(plantillaReto).join("")}</div>
    <h3 class="cartilla-sub">${icono("dados")} ${t("Con amigos")}</h3>
    <div class="cartilla-retos cartilla-amigos" data-fila="amigos">${JUEGOS_AMIGOS.map(plantillaRetoAmigos).join("")}</div>
    <button type="button" class="juegos-compartir" ${hechos ? "" : `disabled title="${t("Haz al menos un reto de hoy")}"`}>${icono("imagen")} ${t("Compartir resultados")}</button>`;
  // El reto elegido: su parche se desliza de uno a otro (js/comun/deslizadores.js)
  deslizarElegidos(cuerpo, ".cartilla-retos");
}

// ---------- El reto ----------

let partidaPedida = ""; // la partida con amigos que hay que abrir (desde la campana)

async function pintarReto() {
  guardarEstado("juegos", { reto, modo });
  const caja = cuerpo.querySelector(".retos-juego");
  if (esDeAmigos(reto)) {
    caja.innerHTML = `<article class="juego juego-amigos"></article>`;
    const pedida = partidaPedida;
    partidaPedida = "";
    try {
      await montarAmigos(caja.querySelector(".juego"), juegoDeAmigos(reto), pedida);
    } catch (error) {
      console.error(error);
      caja.querySelector(".juego").innerHTML = `<p class="juego-cargando">${t("No se han podido cargar los juegos. Comprueba la conexión y vuelve a entrar.")}</p>`;
    }
    return;
  }
  const juego = JUEGOS.find((cada) => cada.id === reto);
  caja.innerHTML = `<article class="juego juego-${juego.id}"></article>`;
  try {
    await juego.montar(caja.querySelector(".juego"));
  } catch (error) {
    console.error(error);
    caja.querySelector(".juego").innerHTML = `<p class="juego-cargando">${t("No se han podido cargar los juegos. Comprueba la conexión y vuelve a entrar.")}</p>`;
  }
  pintarCartilla(); // por si ya estaba jugado en otro sitio
}

// En el móvil, la cartilla primero; al tocar un reto, el reto (con su clasificación debajo) ocupa la
// pantalla y «‹ Juegos» vuelve a la cartilla (js/movil.js)
let detalleMovil = null;

function elegirReto(id) {
  if (detalleMovil) detalleMovil.abrir();
  if (id === reto) return;
  reto = id;
  pintarCartilla();
  pintarReto();
  // En pantallas medianas el reto está debajo de la cartilla: se baja hasta él
  if (!ES_MOVIL.matches && matchMedia("(max-width: 1000px)").matches) {
    cuerpo.querySelector(".retos-juego").scrollIntoView({ behavior: "smooth", block: "start" });
  }
}

// ---------- Clasificación ----------
//
// Tú y tus amigos, por los Pokédólares ganados en los retos: los de hoy, los de esta semana (de lunes
// a domingo) o los de siempre. Los de la semana y los de siempre salen de los perfiles, que ya están
// cargados: no cuestan lecturas. Los de hoy no van sueltos en el perfil: ver «Lo de hoy», más abajo.

const MODOS = [
  { id: "hoy", nombre: t("clasificacion|Hoy"), cuenta: fichasDeHoy },
  { id: "semana", nombre: t("clasificacion|Semana"), cuenta: fichasDeLaSemana },
  { id: "general", nombre: t("clasificacion|Siempre"), cuenta: fichasDeJuegos }
];
const guardado = estadoGuardado("juegos", { modo: "semana" }).modo;
let modo = MODOS.some((cada) => cada.id === guardado) ? guardado : "semana";

function amigosConPerfil() {
  return amigosAceptados().map((amistad) => perfilesDeAmigos().get(amistad.otro)).filter(Boolean);
}

// ---- Lo de hoy ----
//
// La suma de sus jugadas de hoy (jugadas/{uid}_{juego}_{dia}; las reglas las dejan leer de una en una).
// Solo se leen con «Hoy» elegido y solo las de quien ha jugado hoy (perfil.juegos.dia), y las que
// falten se vuelven a mirar solo si sus Pokédólares han cambiado desde la última vez.

const JUGADAS_DEL_DIA = [...JUEGOS.map((juego) => juego.id), "amigos"]; // («amigos»: la primera que ganas cada día, js/comun/juntos.js)
const deHoy = new Map(); // uid -> { dia, ganadas, jugadas: Map(juego -> puntos), leyendo, listo }

const haJugadoHoy = (perfil) => ((perfil && perfil.juegos) || {}).dia === hoy();

// null mientras no se sabe
function fichasDeHoy(perfil) {
  if (!haJugadoHoy(perfil)) return 0;
  if (lunesDe(hoy()) === hoy()) return fichasDeLaSemana(perfil); // los lunes, lo de la semana es lo de hoy
  const suyo = deHoy.get(perfil.uid);
  if (!suyo || suyo.dia !== hoy() || !suyo.listo) return null;
  return [...suyo.jugadas.values()].reduce((suma, puntos) => suma + puntos, 0);
}

function leerHoyDe(perfil, { bd, fn }) {
  const dia = hoy();
  const ganadas = fichasDeJuegos(perfil);
  let suyo = deHoy.get(perfil.uid);
  if (!suyo || suyo.dia !== dia) deHoy.set(perfil.uid, (suyo = { dia, ganadas: null, jugadas: new Map(), leyendo: null, listo: false }));
  if (suyo.ganadas === ganadas) return suyo.leyendo;
  suyo.ganadas = ganadas;
  suyo.leyendo = Promise.all(
    JUGADAS_DEL_DIA.filter((juego) => !suyo.jugadas.has(juego)).map(async (juego) => {
      const documento = await fn.getDoc(fn.doc(bd, "jugadas", `${perfil.uid}_${juego}_${dia}`));
      if (documento.exists()) suyo.jugadas.set(juego, Number(documento.data().puntos) || 0);
    })
  )
    .then(() => (suyo.listo = true))
    .catch((error) => {
      console.error("No se ha podido leer lo de hoy de un amigo", error);
      suyo.ganadas = null; // la próxima vez se vuelve a intentar
    });
  return suyo.leyendo;
}

async function leerLoDeHoy() {
  const acceso = baseDeDatos();
  if (!acceso || lunesDe(hoy()) === hoy()) return;
  await Promise.all([miPerfil(), ...amigosConPerfil()].filter(haJugadoHoy).map((perfil) => leerHoyDe(perfil, acceso)));
}

// [{ perfil, fichas, puesto }] de más a menos (los empatados comparten puesto), o [] sin sesión. En «Hoy», los que
// aún no se saben (fichas: null) van detrás de los que sí y delante de los que no han jugado
function ranking() {
  const yo = usuarioActual() ? miPerfil() : null;
  if (!yo) return [];
  const { cuenta } = MODOS.find((cada) => cada.id === modo);
  const todos = [{ ...yo, mio: true }, ...amigosConPerfil()]
    .map((perfil) => ({ perfil, fichas: cuenta(perfil) }))
    .sort((uno, otro) =>
      (otro.fichas ?? 0.5) - (uno.fichas ?? 0.5) ||
      rachaDe(otro.perfil) - rachaDe(uno.perfil) ||
      uno.perfil.nombre.localeCompare(otro.perfil.nombre, LOCALE)
    );
  let puesto = 0;
  let anterior;
  return todos.map((cada, i) => {
    if (cada.fichas !== anterior) puesto = i + 1;
    anterior = cada.fichas;
    return { ...cada, puesto };
  });
}

function fotoDeMuestra(perfil) {
  return perfil && perfil.foto
    ? `<img src="${escaparHTML(perfil.foto)}" alt="" referrerpolicy="no-referrer">`
    : `<span>${escaparHTML(((perfil && perfil.nombre) || "?")[0].toUpperCase())}</span>`;
}

function plantillaFoto(perfil) {
  return `<span class="clasificacion-foto ${claseMarco(marcoDe(perfil))}" data-perfil="${escaparHTML(perfil.uid)}" title="${escaparHTML(perfil.nombre)}">${fotoDeMuestra(perfil)}</span>`;
}

function plantillaFilaRanking({ perfil, fichas, puesto }) {
  const racha = rachaDe(perfil);
  const sinJugar = modo === "hoy" && !fichas; // aún no ha jugado hoy (o no se sabe todavía): sin puesto
  return `
    <li class="clasificacion-fila ${perfil.mio ? "mia" : ""} ${puesto <= 3 && fichas ? `podio-${puesto}` : ""}">
      <span class="clasificacion-puesto">${sinJugar ? "–" : puesto}</span>
      ${plantillaFoto(perfil)}
      <span class="clasificacion-quien">
        <strong>${perfil.mio ? t("Tú") : escaparHTML(perfil.nombre)}</strong>
        ${racha > 1 ? `<small>${icono("rayo")} ${t("{n} días", { n: racha })}</small>` : ""}
      </span>
      ${sinJugar ? `<span class="clasificacion-aun-no">${fichas === null ? "…" : t("aún no")}</span>` : moneda(fichas)}
    </li>`;
}

// Con la columna de alto fijo (en el ordenador), los que quepan enteros hasta abajo del todo; con la
// página que baja (pantallas estrechas y móvil), estos. Tú siempre, en el último hueco si vas más
// abajo. Si no caben todos, «Ver todos (n)» al pie, que los abre en una ventana.
const COLUMNA_FIJA = matchMedia("(min-width: 1201px)");
const SIN_COLUMNA = 8;
const MINIMO = 3;

function recortarRanking(filas, caben) {
  if (filas.length <= caben) return filas;
  const arriba = filas.slice(0, caben);
  const mia = filas.find((fila) => fila.perfil.mio);
  return !mia || arriba.includes(mia) ? arriba : [...arriba.slice(0, -1), mia];
}

function plantillaClasificacion() {
  if (!usuarioActual() || !miPerfil()) {
    return `
      <section class="retos-caja">
        <h3>${icono("trofeo")} ${t("Compite con tus amigos")}</h3>
        <p class="juegos-nota">${t("Con sesión, cada reto suma Pokédólares y entras en la clasificación semanal con tus amigos.")}</p>
      </section>`;
  }
  return `
    <section class="retos-caja clasificacion-caja">
      <div class="retos-caja-cabeza"><h3>${icono("trofeo")} ${t("Clasificación")}</h3></div>
      <div class="segmentos-juegos" role="group" aria-label="${t("Qué Pokédólares contar")}">
        ${MODOS.map((cada) => `<button data-modo="${cada.id}" class="${cada.id === modo ? "activo elegido" : ""}">${cada.nombre}</button>`).join("")}
      </div>
      <ol class="clasificacion-lista"></ol>
      <button type="button" class="juegos-ver-todos" data-ver-clasificacion hidden></button>
    </section>`;
}

const listaPintada = new WeakMap(); // lista -> lo que tiene, para no volver a pintar lo mismo

function pintarFilas(lista, filas) {
  const html = filas.map(plantillaFilaRanking).join("");
  if (listaPintada.get(lista) === html) return;
  lista.innerHTML = html;
  listaPintada.set(lista, html);
}

// Rellena la clasificación con los que caben (al pintarla, al cambiar de tamaño y al llegar lo de hoy)
function ajustarClasificacion() {
  const caja = cuerpo.querySelector(".clasificacion-caja");
  if (!caja || !caja.offsetWidth) return;
  const lista = caja.querySelector(".clasificacion-lista");
  const verTodos = caja.querySelector(".juegos-ver-todos");
  const filas = ranking();
  if (!lista.children.length) pintarFilas(lista, filas.slice(0, 1)); // una, para medirla (todas miden lo mismo)
  const caben = () => {
    if (!COLUMNA_FIJA.matches) return SIN_COLUMNA;
    const hueco = parseFloat(getComputedStyle(lista).rowGap) || 0;
    return Math.max(MINIMO, Math.floor((lista.clientHeight + hueco + 0.5) / (lista.firstElementChild.offsetHeight + hueco)));
  };
  verTodos.hidden = true;
  let cuantas = caben();
  if (filas.length > cuantas) {
    verTodos.innerHTML = `${t("Ver todos ({n})", { n: filas.length })}${icono("derecha")}`;
    verTodos.hidden = false;
    cuantas = caben(); // con el botón queda menos sitio
  }
  pintarFilas(lista, recortarRanking(filas, cuantas));
  const dialogo = document.getElementById("dialogo-clasificacion");
  if (dialogo && dialogo.open) pintarFilas(dialogo.querySelector(".clasificacion-lista"), filas);
}

// «Ver todos»: la clasificación entera, en una ventana
function abrirClasificacion() {
  const dialogo = document.getElementById("dialogo-clasificacion");
  if (!dialogo) return;
  const { nombre } = MODOS.find((cada) => cada.id === modo);
  dialogo.querySelector(".clasificacion-titulo").innerHTML = `${icono("trofeo")} ${t("Clasificación")} · ${nombre}`;
  pintarFilas(dialogo.querySelector(".clasificacion-lista"), ranking());
  dialogo.showModal();
}

function pintarLado() {
  const caja = cuerpo.querySelector(".retos-lado");
  if (!caja) return;
  // Arriba del todo, el saldo que lleva a la Tienda (a lo ancho de la columna)
  caja.innerHTML = `<div class="juegos-arriba"></div>${plantillaClasificacion()}`;
  pintarArriba();
  ajustarClasificacion();
  deslizarElegidos(cuerpo, ".segmentos-juegos");
  if (modo === "hoy" && usuarioActual()) leerLoDeHoy().then(ajustarClasificacion);
}

// ---------- Sección ----------

function pintarArriba() {
  const caja = cuerpo.querySelector(".juegos-arriba");
  if (!caja) return;
  const perfil = usuarioActual() ? miPerfil() : null;
  // Tu saldo, en un botón de los colores de la Tienda que lleva a ella (flechas que avanzan al pasar el ratón)
  caja.innerHTML = perfil
    ? `<button class="boton-ir juegos-ir-tienda" title="${t("Gástalos en la Tienda")}">
        ${moneda(saldo(perfil))}<span class="boton-ir-texto">${t("Tienda")}</span>${flechasIr()}
      </button>`
    : "";
}

function pintarTodo() {
  if (reto && !JUEGOS.some((juego) => juego.id === reto) && !String(reto).startsWith("amigos:")) reto = null;
  if (!reto) reto = (JUEGOS.find((juego) => !estadoDe(juego.id).fin) || JUEGOS[0]).id;
  cuerpo.innerHTML = `
    <div class="retos-cuerpo">
      <aside class="retos-cartilla" aria-label="${t("Los retos de hoy")}"></aside>
      <div class="retos-juego"></div>
      <aside class="retos-lado"></aside>
    </div>`;
  pintarCartilla();
  pintarLado();
  pintarReto();
}

// Desde la campana: abre esa partida con amigos
export function abrirPartidaJuntos(id) {
  const partida = partidaJuntos(id);
  if (!partida) return;
  reto = `amigos:${partida.juego}`;
  partidaPedida = partida.estado === "reto" ? "" : id;
  pintarTodo();
  if (detalleMovil) detalleMovil.abrir();
}

function abrirPerfil(uid) {
  import("../perfil.js").then(({ abrirMiPerfil, abrirPerfilDe }) => {
    if (usuarioActual() && uid === usuarioActual().uid) abrirMiPerfil();
    else abrirPerfilDe(uid);
  });
}

export function iniciar() {
  // El nombre de la sección, arriba a la izquierda (css/layout.css)
  vista.insertAdjacentHTML("afterbegin", `<h2 class="seccion-titulo">${icono("mando")} ${t("Juegos")}</h2>`);
  detalleMovil = crearDetalle(vista, cuerpo, t("Juegos"));
  activarAmigos(cuerpo);
  // Al cambiar de tamaño, los parches de lo elegido, a su sitio, y los que quepan en la clasificación
  new ResizeObserver(() => {
    deslizarElegidos(cuerpo, ".cartilla-retos, .segmentos-juegos");
    ajustarClasificacion();
  }).observe(cuerpo);
  // Las invitaciones y los «te toca», en la cartilla
  alCambiarJuntos(() => {
    if (!vista.hidden) pintarCartilla();
  });
  cuerpo.addEventListener("click", (e) => {
    if (e.target.closest(".juegos-ir-tienda")) {
      irA("tienda");
    } else if (e.target.closest(".juegos-compartir")) {
      compartirResultados(JUEGOS);
    } else if (e.target.closest("[data-ver-clasificacion]")) {
      abrirClasificacion();
    } else if (e.target.closest("[data-modo]")) {
      modo = e.target.closest("[data-modo]").dataset.modo;
      guardarEstado("juegos", { reto, modo });
      pintarLado();
    } else if (e.target.closest("[data-perfil]")) {
      abrirPerfil(e.target.closest("[data-perfil]").dataset.perfil);
    } else {
      const fila = e.target.closest("[data-reto]");
      if (fila) elegirReto(fila.dataset.reto);
    }
  });
  // La ventana de «Ver todos» de la clasificación: Cerrar, y la foto de cada uno abre su perfil
  const dialogo = document.getElementById("dialogo-clasificacion");
  if (dialogo) {
    dialogo.addEventListener("click", (e) => {
      if (e.target.closest(".clasificacion-cerrar")) dialogo.close();
      const foto = e.target.closest("[data-perfil]");
      if (!foto) return;
      dialogo.close();
      abrirPerfil(foto.dataset.perfil);
    });
  }
  // «Volver a intentarlo» apuntó (o no) los Pokédólares de un reto: se vuelve a pintar
  document.addEventListener("reto-repintar", () => {
    if (!vista.hidden) pintarReto();
  });
  // Un reto terminado (o sus Pokédólares ya apuntados): la cartilla, al día (la clasificación, con el perfil)
  document.addEventListener("reto-cambiado", () => {
    if (!vista.hidden) pintarCartilla();
  });

  // El saldo, la racha y la clasificación, al día; el reto no se repinta (se perdería lo escrito)
  alCambiarMiPerfil(() => {
    if (vista.hidden) return;
    pintarArriba();
    pintarCartilla();
    pintarLado();
  });
  alCambiarPerfilesAmigos(() => {
    if (!vista.hidden) pintarLado();
  });
  // Otra cuenta: otros retos jugados
  alCambiarSesion(() => {
    deHoy.clear();
    if (!vista.hidden) pintarTodo();
  });
}

export function mostrar() {
  pintarTodo();
}
