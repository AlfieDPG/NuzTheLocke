// ---------- Lucha: combates entre amigos (la pantalla) ----------
//
// Dos vistas dentro de la sección:
//   · La lista (el tablero): tu marcador con «Luchar», tus rivales, los combates en marcha, los retos,
//     los últimos combates, los pendientes de tus lockes y los de tus amigos para mirar.
//   · El combate: el campo con los dos Pokémon (sprites animados de la 5.ª gen y, en las fichas,
//     sus retratos de Mundo Misterioso), lo que pasa contado en frases, los botones para elegir y,
//     al lado, el registro de todos los turnos.
//
// El combate lo calcula el motor de Showdown en este navegador (js/lucha/combate.js) y aquí solo se
// mandan y se reciben las elecciones (js/comun/luchas.js, que explica el sello). El motor pesa: se
// descarga la primera vez que hace falta (al retar, aceptar o abrir un combate), no al entrar.
//
// Desde «Lockes», cada combate de un locke tiene «Lucha» para retar al rival en ese combate: al
// terminar, la victoria se suma sola en ese combate del locke (sumarVictoriaCombate).

import { esEspeciePropia, imagenPropia } from "../comun/propios.js";
import { icono } from "../comun/iconos.js";
import { escaparHTML } from "../comun/utilidades.js";
import { t, enIngles, conDecimal } from "../comun/idioma.js";
import { contarUnaVez } from "../comun/contadores.js";
import { usuarioActual, hayNube } from "../comun/nube.js";
import { claseMarcoDe, plantillaTituloDeUid, fondoVisual, fondoVisualDe, rgbDePerfil, saldo } from "../comun/fichas.js";
import { amigosAceptados, perfilesDeAmigos, alCambiarPerfilesAmigos, miPerfil } from "../comun/perfiles.js";
import { lockes, combatesDe, nombreCombate, estadoDe, lockePorId, sumarVictoriaCombate, alCambiarLockes } from "../comun/lockes.js";
import { generacionDeJuego } from "../comun/juegos.js";
import { juegoDeDatos } from "../randomizer/reglas.js";
import { misTorneos, torneoPorId, miPartido, alCambiarTorneos, torneosQueEsperan, apuntarCombate } from "../comun/torneos.js";
import { iniciarVentanaTorneos, abrirTorneos } from "./torneos.js";
import { elegirEquipo, carasDeEquipo, caraDePokemon } from "../comun/elegir-equipo.js";
import { pokemonParaCopia } from "../comun/pokemon.js";
import { pasteDelEquipo } from "../equipos/exportar.js";
import { confirmar, avisar } from "../comun/ventanas.js";
import { cargarDatos, datos as datosWeb, buscarPorNombreIngles } from "../comun/datos.js";
import { coloresTipo, iconoTipo, tiposEs } from "../comun/tipos.js";
import { imagenConRespaldo } from "../comun/imagenes.js";
import { pedirVariedad, descripcionAtaque } from "../comun/pokemon.js";
import { pedirJSON, URL_API } from "../comun/api.js";
import { filaStat } from "../comun/fichas-pokemon.js";
import { activarTooltips, actualizarTooltip, ocultarTooltip } from "../comun/tooltip.js";
import { deslizarElegidos, olvidarDeslizadores } from "../comun/deslizadores.js";
import {
  alCambiarLuchas, misLuchas, fallanLasLuchas, luchaPorId, ladoDe, rivalDe, meToca, retar, aceptarReto,
  borrarLucha, terminar, rendirse, escucharTurnos, apuntarEnTurno, sello, conSal, sinSal, pendienteDe, cancelarEleccion,
  guardarPendiente, ponerEspera, MAX_PASTE, terminarPorTiempo, ponerReloj, tiempoQueQueda, apuntarSinTiempo,
  SEGUNDOS_TURNO, MAX_SIN_TIEMPO, luchasParaMirar, APUESTAS, rechazarReto, sePuedeQuitar,
  puedoGanarPorAbandono, ganarPorAbandono, pideCancelar, pedirCancelar, noCancelar, aceptarCancelar
} from "../comun/luchas.js";
import {
  MAQUINA, SIN_CUENTA, practicaAMedias, practicaPorId, turnosDePractica, empezarPractica, repetirPractica, apuntarEnPractica, terminarPractica
} from "./practica.js";

// Pokédólares, con la moneda de la web
const moneda = (n) => `<span class="ficha-cifra"><span class="ficha-moneda"></span>${Number(n).toLocaleString()}</span>`;
const miSaldo = () => saldo(miPerfil() || {});
// La de las reglas de un locke: con «Más generaciones» en su randomizer, ninguna fija (se elige, como en Boundless Black 2)
const generacionDeLocke = (locke) => generacionDeJuego(juegoDeDatos(locke));

let seccion = null;
let vistaLista = null;
let vistaCombate = null;
let dialogoRetar = null;

const MAX_TERMINADAS = 20;

// El motor y lo que va con él: se descargan la primera vez que hacen falta
let modulos = null;

function cargarMotor() {
  if (!modulos) {
    modulos = Promise.all([
      import("./combate.js"), import("./textos.js"), import("./efectos.js"), import("./escenario.js"), import("./pixeles.js"), import("./maquina.js"), cargarDatos()
    ]).then(([combate, textos, efectos, escenario, pixeles, maquina]) => ({ ...combate, ...textos, ...efectos, ...escenario, ...pixeles, ...maquina }));
    modulos.catch(() => (modulos = null));
  }
  return modulos;
}

// ---------- Utilidades ----------

function yo() {
  const usuario = usuarioActual();
  return usuario ? usuario.uid : "";
}

// Dentro de un combate: el jugador desde el que se ve (yo; o, si solo miro, el amigo que juega)
function quienSoy() {
  return (abierto && abierto.mira) || yo();
}

// Dentro de un combate: yo (en una práctica sin haber entrado no hay uid de verdad)
const yoAqui = () => (abierto && abierto.lucha.practica ? abierto.mira : yo());

// Un combate por su id: de los de Firestore o la práctica de este navegador (./practica.js)
const buscarLucha = (id) => practicaPorId(id) || luchaPorId(id);

// Mirando un combate de amigos: desde el lado de uno de ellos (el primero que sea amigo mío)
function aQuienMiro(lucha) {
  const amigos = new Set(amigosAceptados().map((amistad) => amistad.otro));
  return lucha.jugadores.find((uid) => amigos.has(uid)) || lucha.jugadores[0];
}

function nombreEn(lucha, uid) {
  return (lucha.nombres || {})[uid] || t("Jugador");
}

// La foto de un jugador dentro de su círculo, con el marco que lleve (js/comun/fichas.js)
function fotoEn(lucha, uid, clase = "lucha-foto") {
  if (uid === MAQUINA) return `<span class="${clase} sin-foto maquina">${icono("consola")}</span>`;
  if (uid === SIN_CUENTA) return `<span class="${clase} sin-foto">${icono("persona")}</span>`;
  const foto = (lucha.fotos || {})[uid] || "";
  const letra = escaparHTML((nombreEn(lucha, uid)[0] || "?").toUpperCase());
  return `<span class="${clase} ${foto ? "" : "sin-foto"} ${claseMarcoDe(uid)}" data-perfil="${escaparHTML(uid)}" title="${t("Ver perfil")}">${
    foto ? `<img src="${escaparHTML(foto)}" alt="" referrerpolicy="no-referrer">` : letra
  }</span>`;
}

function carasEn(lucha, uid) {
  const caras = (lucha.caras || {})[uid];
  return caras && caras.length ? carasDeEquipo({ pokemon: caras }) : "";
}

const GEN_ORDINAL = ["", "1.ª", "2.ª", "3.ª", "4.ª", "5.ª", "6.ª", "7.ª", "8.ª", "9.ª"];

// Los juegos de cada generación, para elegir las reglas sin saberse los números
const JUEGOS_GEN = {
  1: "Rojo, Azul, Amarillo", 2: "Oro, Plata, Cristal", 3: "Rubí, Zafiro, Esmeralda, Rojo Fuego",
  4: "Diamante, Perla, Platino, HGSS", 5: "Negro, Blanco, Negro 2, Blanco 2", 6: "X, Y, ROZA",
  7: "Sol, Luna, USUL", 8: "Espada, Escudo", 9: "Escarlata, Púrpura"
};

function textoFormato(formato) {
  const gen = Number((/^gen(\d)/.exec(formato || "") || [])[1]) || 9;
  const variante = /bdsp|Dynamax Clause/.test(formato || "") ? ` · ${t("DBPR")}` : "";
  const sinTera = /Terastal Clause/.test(formato || "") ? ` · ${t("sin tera")}` : "";
  const dobles = /^gen\ddoubles/.test(formato || "") ? ` · ${t("Dobles")}` : "";
  return `${t("{n} gen", { n: GEN_ORDINAL[gen] })}${variante}${dobles}${sinTera}`;
}

function textoNivel(nivel) {
  return nivel === "50" ? t("Todos al 50") : t("Niveles del equipo");
}

function textoLocke(lucha) {
  if (!lucha.locke) return "";
  const locke = lockePorId(lucha.locke.id);
  return locke ? `${locke.nombre} · ${nombreCombate(locke, lucha.locke.combate)}` : "";
}

const esperar = (ms) => new Promise((cumplir) => setTimeout(cumplir, ms));

// ---------- La lista ----------
//
// Como «Jugar»: arriba y en grande, los combates en marcha (el primero, el que te toca); debajo, los
// retos (los que te mandan y los que esperan respuesta) y, al final, los terminados, con su resultado
// y la repetición. Cada jugador, con su foto y su marco, y su título junto al nombre: son premios de
// la web y se enseñan donde se pueda.

function nombreConTitulo(lucha, uid) {
  return `<span class="lucha-nombre">${escaparHTML(nombreEn(lucha, uid))}</span>${plantillaTituloDeUid(uid, "pequeno")}`;
}

function datosLucha(lucha) {
  const locke = textoLocke(lucha);
  return `${escaparHTML(textoFormato(lucha.formato))} · ${escaparHTML(textoNivel(lucha.nivel))}${locke ? ` · ${escaparHTML(locke)}` : ""}${lucha.apuesta ? ` · ${t("apuesta")} ${moneda(lucha.apuesta)}` : ""}`;
}

// ---------- El tablero (rediseño del 2026-11-20) ----------
//
// Tres columnas que llegan hasta abajo, de diseño fijo (lo que no cabe, en «Ver todos»):
//   · Izquierda: tu marcador (ganados, perdidos, % y los últimos 10) con «Luchar» abajo, y tus rivales
//     (tus amigos, con su fondo, su marco y su título, cómo vais y un botón para retarles).
//   · En medio: los combates en marcha (los dos, cada uno con su fondo, chocando en una raya en zigzag
//     con el «VS» encima), los retos y los últimos combates.
//   · Derecha: los combates pendientes de tus lockes y los de tus amigos para mirar.

const MAX_DUELOS = 2;
const MAX_RETOS = 2;
const MAX_RIVALES = 6;
const MAX_PENDIENTES = 3;
const HUECOS_MIRAR = 4;
const FORMA = 10;

const cuandoFue = (lucha) => Number(lucha.actualizado || lucha.creado || 0);
const perfilDe = (uid) => (uid === yo() ? miPerfil() : perfilesDeAmigos().get(uid)) || null;
const colorDe = (uid) => rgbDePerfil(perfilDe(uid));

function haceCuanto(ms) {
  const minutos = Math.max(0, Math.round((Date.now() - ms) / 60000));
  if (minutos < 1) return t("ahora mismo");
  if (minutos < 60) return t("hace {n} min", { n: minutos });
  const horas = Math.round(minutos / 60);
  if (horas < 24) return horas === 1 ? t("hace 1 hora") : t("hace {n} horas", { n: horas });
  const dias = Math.round(horas / 24);
  return dias === 1 ? t("hace 1 día") : t("hace {n} días", { n: dias });
}

// Desde cuándo espera el combate (lo último que se eligió)
function desdeCuando(lucha) {
  const desde = lucha.esperaDesde && typeof lucha.esperaDesde.toMillis === "function" ? lucha.esperaDesde.toMillis() : Number(lucha.esperaDesde || 0);
  return desde || cuandoFue(lucha);
}

// La foto de alguien sabiendo solo su uid (sus datos, de su perfil)
function fotoDeUid(uid, clase = "lucha-foto") {
  const perfil = perfilDe(uid);
  const foto = (perfil && perfil.foto) || "";
  const letra = escaparHTML((((perfil && perfil.nombre) || "?")[0] || "?").toUpperCase());
  return `<span class="${clase} ${foto ? "" : "sin-foto"} ${claseMarcoDe(uid)}" data-perfil="${escaparHTML(uid)}" title="${t("Ver perfil")}">${
    foto ? `<img src="${escaparHTML(foto)}" alt="" referrerpolicy="no-referrer">` : letra
  }</span>`;
}

const nombreDeUid = (uid) => {
  const perfil = perfilDe(uid);
  return (perfil && perfil.nombre) || t("Jugador");
};

const botonVerTodos = (que, n) => `<button type="button" class="lt-ver" data-ver="${que}">${t("Ver todos ({n})", { n })}${icono("derecha")}</button>`;

// Huecos vacíos (con borde de puntos) hasta completar «total»; el primero puede decir por qué
function conHuecos(llenos, total, vacio = "", clase = "lt-hueco") {
  const huecos = Array.from({ length: Math.max(0, total - llenos.length) }, (_, i) =>
    `<div class="${clase}">${!llenos.length && i === 0 ? vacio : ""}</div>`);
  return [...llenos.slice(0, total), ...huecos].join("");
}

// Un combate en marcha: cada uno en su mitad con su fondo; las dos chocan en una raya en zigzag con el
// «VS» encima y, debajo, desde cuándo espera en una tarjetita
function tarjetaEnMarcha(lucha) {
  const uid = yo();
  const rival = rivalDe(lucha, uid);
  const toca = meToca(lucha);
  // Si el otro pide cancelar, eso va primero (hay que contestarle)
  const pideElOtro = pideCancelar(lucha) === rival;
  const lado = (quien, clase) => {
    const fondo = fondoVisualDe(quien);
    return `
      <div class="lt-lado ${clase} ${fondo.clase}" style="${fondo.estilo}; --color-perfil: ${colorDe(quien)}">
        <span class="lt-velo"></span>
        <span class="lt-lado-quien">${fotoEn(lucha, quien)}<span class="lt-nombre">${nombreConTitulo(lucha, quien)}</span></span>
        ${carasEn(lucha, quien) || `<span class="lucha-sin-equipo">${t("Sin equipo")}</span>`}
      </div>`;
  };
  return `
    <article class="lt-duelo lucha-grande ${toca || pideElOtro ? "toca" : ""}" data-id="${escaparHTML(lucha.id)}">
      <div class="lt-duelo-cuerpo">
        ${lado(uid, "mio")}
        <div class="lt-suyo">${lado(rival, "suyo")}</div>
        <span class="lt-vs" aria-hidden="true"><span>VS</span></span>
        <span class="lt-turno" title="${t("Lo último que se eligió")}">${escaparHTML(haceCuanto(desdeCuando(lucha)))}</span>
      </div>
      <div class="lt-duelo-pie">
        <span class="lt-estado">${pideElOtro ? t("{nombre} quiere cancelar", { nombre: escaparHTML(nombreEn(lucha, rival)) })
          : toca ? t("Te toca") : t("Le toca a {nombre}", { nombre: escaparHTML(nombreEn(lucha, rival)) })}</span>
        <small class="lt-datos">${datosLucha(lucha)}${pideCancelar(lucha) === uid ? ` · ${t("has pedido cancelar")}` : ""}</small>
        ${puedoGanarPorAbandono(lucha) ? `<button type="button" class="boton-gris lucha-abandono" title="${t("Lleva más de dos días sin jugar")}">${icono("trofeo")} ${t("Terminar")}</button>` : ""}
        <button type="button" class="lucha-boton lucha-abrir">${icono("lucha")} ${pideElOtro ? t("Contestar") : toca ? t("Luchar") : t("Ver")}</button>
      </div>
    </article>`;
}

// Un reto o un combate terminado, en una fila
function filaLucha(lucha) {
  const uid = yo();
  const rival = rivalDe(lucha, uid);
  const recibido = lucha.estado === "reto" && lucha.jugadores[1] === uid;
  const enviado = lucha.estado === "reto" && lucha.jugadores[0] === uid;

  let estado = "";
  let botones = "";
  let clase = recibido ? "destacada" : "";
  if (recibido) {
    estado = `<span class="lucha-estado reto">${t("Te reta")}</span>`;
    botones = `
      <button type="button" class="boton-gris lucha-rechazar" title="${t("Rechazar")}" aria-label="${t("Rechazar")}">${icono("aspa")}</button>
      <button type="button" class="lucha-boton lucha-aceptar">${icono("visto")} ${t("Aceptar")}</button>`;
  } else if (enviado) {
    estado = `<span class="lucha-estado">${t("Esperando")}</span>`;
    botones = `<button type="button" class="boton-gris lucha-retirar">${t("Retirar")}</button>`;
  } else if (lucha.estado === "cancelado") {
    estado = `<span class="lucha-estado" title="${t("Nadie gana")}">${t("Cancelado")}</span>`;
    botones = `
      <button type="button" class="lt-icono lucha-abrir" title="${t("Ver repetición")}" aria-label="${t("Ver repetición")}">${icono("reanudar")}</button>
      <button type="button" class="lt-icono lucha-quitar" title="${t("Quitar de la lista")}" aria-label="${t("Quitar de la lista")}">${icono("papelera")}</button>`;
  } else {
    const gana = lucha.ganador === uid;
    const empate = lucha.ganador === "empate";
    clase = empate ? "" : gana ? "gana" : "pierde";
    const detalle = lucha.rendido ? (lucha.rendido === uid ? t("te rendiste") : t("se rindió"))
      : lucha.abandono ? (lucha.abandono === uid ? t("no jugaste") : t("no jugó")) : "";
    estado = `<span class="lucha-estado ${empate ? "" : gana ? "gana" : "pierde"}" title="${escaparHTML(detalle)}">${
      empate ? t("Empate") : gana ? t("Ganaste") : t("Perdiste")
    }</span>`;
    botones = `
      <button type="button" class="lt-icono lucha-abrir" title="${t("Ver repetición")}" aria-label="${t("Ver repetición")}">${icono("reanudar")}</button>
      <button type="button" class="lt-icono lucha-quitar" title="${t("Quitar de la lista")}" aria-label="${t("Quitar de la lista")}">${icono("papelera")}</button>`;
  }

  // El equipo del rival no se enseña hasta que empieza (no se elige con ventaja)
  const misCaras = carasEn(lucha, uid);
  const susCaras = lucha.estado === "reto" ? "" : carasEn(lucha, rival);
  const apuesta = lucha.apuesta && lucha.estado === "fin" && lucha.ganador !== "empate"
    ? ` · ${lucha.ganador === uid ? "+" : "−"}${moneda(lucha.apuesta)}` : "";

  return `
    <article class="lucha-fila lt-fila ${clase}" data-id="${escaparHTML(lucha.id)}">
      ${fotoEn(lucha, rival)}
      <div class="lucha-fila-texto">
        <div class="lucha-fila-nombre">${nombreConTitulo(lucha, rival)}</div>
        <small>${datosLucha(lucha)}${apuesta}${["fin", "cancelado"].includes(lucha.estado) ? ` · ${escaparHTML(haceCuanto(cuandoFue(lucha)))}` : ""}</small>
      </div>
      <div class="lucha-fila-equipos">
        ${misCaras || `<span class="lucha-sin-equipo">${t("Sin equipo")}</span>`}
        ${susCaras ? `<span class="lucha-vs">vs</span>${susCaras}` : recibido ? `<span class="lucha-sin-equipo">${t("Su equipo se ve al aceptar")}</span>` : ""}
      </div>
      ${estado}
      <div class="lucha-fila-botones">${botones}</div>
    </article>`;
}

// Un combate de amigos para mirar (en marcha) o ver su repetición, en pequeño
function filaMirar(lucha) {
  const [uno, otro] = lucha.jugadores;
  const enMarcha = lucha.estado === "jugando";
  return `
    <article class="lucha-fila lt-mini" data-id="${escaparHTML(lucha.id)}">
      <span class="lt-dos-fotos">${fotoEn(lucha, uno)}${fotoEn(lucha, otro)}</span>
      <span class="lt-mini-texto">
        <b>${escaparHTML(nombreEn(lucha, uno))} <span class="lucha-vs">vs</span> ${escaparHTML(nombreEn(lucha, otro))}</b>
        ${enMarcha
          ? `<span class="lt-en-vivo">${t("En marcha")}</span>`
          : `<small>${lucha.estado === "cancelado" ? t("Cancelado") : lucha.ganador === "empate" ? t("Empate") : t("Ganó {nombre}", { nombre: escaparHTML(nombreEn(lucha, lucha.ganador)) })} · ${escaparHTML(haceCuanto(cuandoFue(lucha)))}</small>`}
      </span>
      <button type="button" class="boton-gris lucha-abrir">${enMarcha ? t("Mirar") : t("Repetición")}</button>
    </article>`;
}

// ---- Tu marcador y tus rivales ----

function marcador(terminadas) {
  const uid = yo();
  const ganados = terminadas.filter((lucha) => lucha.ganador === uid).length;
  const perdidos = terminadas.filter((lucha) => lucha.ganador && lucha.ganador !== uid && lucha.ganador !== "empate").length;
  const porcentaje = ganados + perdidos ? Math.round((100 * ganados) / (ganados + perdidos)) : 0;
  // Los últimos 10, del más antiguo al más reciente (el último, a la derecha)
  const ultimos = terminadas.slice(0, FORMA).reverse();
  let racha = 0;
  for (let i = ultimos.length - 1; i >= 0 && ultimos[i].ganador === uid; i--) racha++;
  const casillas = Array.from({ length: FORMA }, (_, i) => {
    const lucha = ultimos[i];
    if (!lucha) return `<span class="lt-forma-hueco"></span>`;
    const [clase, letra] = lucha.ganador === uid ? ["g", t("forma|G")] : lucha.ganador === "empate" ? ["e", "="] : ["p", t("forma|P")];
    return `<span class="${clase}" title="${escaparHTML(nombreEn(lucha, rivalDe(lucha, uid)))}">${letra}</span>`;
  }).join("");
  return `
    <section class="lt-caja lt-marcador">
      <h3>${icono("trofeo")} ${t("Tu marcador")}</h3>
      <div class="lt-cifras">
        <span><b class="g">${ganados}</b><small>${t("Ganados")}</small></span>
        <span><b class="p">${perdidos}</b><small>${t("Perdidos")}</small></span>
        <span><b class="pc">${porcentaje} %</b><small>${t("Victorias")}</small></span>
      </div>
      <small class="lt-nota">${racha > 1 ? t("Los últimos 10 · racha de {n}", { n: racha }) : t("Los últimos 10")}</small>
      <div class="lt-forma">${casillas}</div>
    </section>`;
}

// Arriba (estilo Parches): el nombre de la sección en grande y, a su lado, «Luchar» y «Torneos»
function barraDeArriba(conBotones = true) {
  return `
    <div class="lt-barra">
      <h2 class="seccion-titulo">${icono("lucha")}<span>${t("Combates")}</span></h2>
      ${conBotones ? `
        <button type="button" class="lt-luchar lucha-retar">${icono("lucha")} ${t("Luchar")}</button>
        <button type="button" class="lt-torneos" title="${t("Torneos")}">${icono("trofeo")} ${t("Torneos")}${torneosQueEsperan() ? `<b class="lt-torneos-cuenta">${torneosQueEsperan()}</b>` : ""}</button>
        ${botonPracticar("lt-torneos")}` : ""}
    </div>`;
}

// Contra la máquina: si hay una práctica a medias, para seguirla
function botonPracticar(clase) {
  const aMedias = Boolean(practicaAMedias());
  return `<button type="button" class="${clase} lt-practicar" title="${t("Un combate contra la máquina. No cuenta para nada: es para probar tu equipo.")}">${icono("consola")} ${aMedias ? t("Seguir la práctica") : t("Practicar")}</button>`;
}

// Tus amigos, con cómo vais en los combates que siguen en la lista; primero con los que más has luchado
function rivales(terminadas) {
  const uid = yo();
  return amigosAceptados()
    .map((amistad) => amistad.otro)
    .map((otro) => {
      const juntos = terminadas.filter((lucha) => lucha.jugadores.includes(otro));
      return {
        uid: otro,
        mias: juntos.filter((lucha) => lucha.ganador === uid).length,
        suyas: juntos.filter((lucha) => lucha.ganador === otro).length,
        total: juntos.length,
        ultima: juntos.length ? cuandoFue(juntos[0]) : 0
      };
    })
    .sort((uno, otro) => otro.total - uno.total || otro.ultima - uno.ultima || nombreDeUid(uno.uid).localeCompare(nombreDeUid(otro.uid)));
}

function filaRival(rival) {
  const perfil = perfilDe(rival.uid);
  const fondo = fondoVisual(perfil);
  const nombre = escaparHTML(nombreDeUid(rival.uid));
  return `
    <div class="lt-rival ${fondo.clase}" style="${fondo.estilo}; --color-perfil: ${rgbDePerfil(perfil)}">
      ${fotoDeUid(rival.uid)}
      <span class="lt-rival-quien"><b>${nombre}</b></span>
      <span class="lt-tanteo" title="${t("Victorias: tú – {nombre}", { nombre })}"><b class="g">${rival.mias}</b>–<b class="p">${rival.suyas}</b></span>
      <button type="button" class="lt-retar lucha-retar" data-rival="${escaparHTML(rival.uid)}" title="${t("Retar a {nombre}", { nombre })}" aria-label="${t("Retar a {nombre}", { nombre })}">${icono("lucha")}</button>
    </div>`;
}

// ---- Combates pendientes de tus lockes ----
//
// En cada locke abierto, el primer combate sin ganador, contra cada amigo que juega contigo y con el que
// no tienes ya un reto o un combate de ese combate en marcha

function combatesPendientes(todas) {
  const uid = yo();
  const amigos = new Set(amigosAceptados().map((amistad) => amistad.otro));
  const lista = [];
  for (const locke of lockes()) {
    if (locke.estado === "cerrado" || estadoDe(locke, uid) !== "aceptado") continue;
    const combate = combatesDe(locke).find((cada) => !((locke.resultados || {})[cada.id] || {}).ganador);
    if (!combate) continue;
    for (const otro of locke.jugadores || []) {
      if (otro === uid || !amigos.has(otro) || estadoDe(locke, otro) !== "aceptado") continue;
      const yaHay = todas.some((lucha) => ["reto", "jugando"].includes(lucha.estado) && lucha.locke && lucha.locke.id === locke.id
        && lucha.locke.combate === combate.id && lucha.jugadores.includes(otro));
      if (!yaHay) lista.push({ locke, combate, otro });
    }
  }
  return lista;
}

// Tu partido de cada torneo en marcha que aún no está jugándose
function partidosDeTorneo(todas) {
  const uid = yo();
  const lista = [];
  for (const torneo of misTorneos()) {
    const partido = miPartido(torneo);
    if (!partido) continue;
    const lucha = partido.lucha && todas.find((cada) => cada.id === partido.lucha);
    if (lucha && (lucha.estado === "reto" || lucha.estado === "jugando")) continue;
    lista.push({ torneo, partido, otro: partido.a === uid ? partido.b : partido.a });
  }
  return lista;
}

function filaTorneo({ torneo, partido, otro }) {
  const nombre = escaparHTML((torneo.nombres || {})[otro] || t("Jugador"));
  return `
    <div class="lt-mini">
      ${fotoEn(torneo, otro)}
      <span class="lt-mini-texto">
        <b>${t("Tú vs {nombre}", { nombre })}</b>
        <small>${icono("trofeo")} ${escaparHTML(torneo.nombre || t("Torneo"))}</small>
      </span>
      <button type="button" class="boton-gris lt-retar-suave lt-jugar-torneo" data-torneo="${escaparHTML(torneo.id)}" data-partido="${escaparHTML(partido.clave)}">${t("Jugar")}</button>
    </div>`;
}

function filaPendiente({ locke, combate, otro }) {
  const nombre = escaparHTML((locke.nombres || {})[otro] || nombreDeUid(otro));
  return `
    <div class="lt-mini">
      ${fotoDeUid(otro)}
      <span class="lt-mini-texto">
        <b>${t("Tú vs {nombre} · {combate}", { nombre, combate: escaparHTML(nombreCombate(locke, combate.id)) })}</b>
        <small>${escaparHTML(locke.nombre || "")}</small>
      </span>
      <button type="button" class="boton-gris lt-retar-suave lucha-retar" data-rival="${escaparHTML(otro)}" data-locke="${escaparHTML(locke.id)}" data-combate="${escaparHTML(combate.id)}">${t("Retar")}</button>
    </div>`;
}

const filaDePendiente = (pendiente) => (pendiente.torneo ? filaTorneo(pendiente) : filaPendiente(pendiente));

// ---- Pintar ----

// Lo que sale en «Ver todos» de cada cosa (se rellena al pintar)
let listasEnteras = {};

function pintarLista() {
  if (!vistaLista) return;
  if (!hayNube() || !usuarioActual()) {
    // Sin sesión: un bloque con su insignia y el botón de entrar (la ventana de siempre, la del panel lateral)
    vistaLista.innerHTML = `${barraDeArriba(false)}
      <div class="lucha-sin-sesion">
        ${icono("lucha")}
        <p>${t("Entra con tu cuenta para retar a tus amigos.")}</p>
        ${hayNube() ? `<button type="button" class="lucha-entrar">${icono("persona")} ${t("Iniciar sesión")}</button>` : ""}
        <p>${t("O practica contra la máquina: no hace falta cuenta.")}</p>
        ${botonPracticar("lucha-entrar gris")}
      </div>`;
    const entrar = vistaLista.querySelector(".lucha-entrar:not(.lt-practicar)");
    if (entrar) entrar.addEventListener("click", () => document.querySelector(".sesion-boton").click());
    return;
  }
  if (fallanLasLuchas()) {
    vistaLista.innerHTML = `<p class="lucha-aviso error">${
      fallanLasLuchas() === "permisos"
        ? t("Firebase no deja leer los combates. Falta publicar las reglas de Firestore.")
        : t("No se han podido cargar los combates.")
    }</p>`;
    return;
  }

  const uid = yo();
  const todas = misLuchas();
  const retos = todas
    .filter((lucha) => lucha.estado === "reto")
    .sort((una, otra) => Number(otra.jugadores[1] === uid) - Number(una.jugadores[1] === uid) || cuandoFue(otra) - cuandoFue(una));
  const enMarcha = todas
    .filter((lucha) => lucha.estado === "jugando")
    .sort((una, otra) => Number(meToca(otra)) - Number(meToca(una)) || desdeCuando(una) - desdeCuando(otra));
  // Arriba del todo, los que el otro pide cancelar (hay que contestarle)
  enMarcha.sort((una, otra) => Number(Boolean(pideCancelar(otra)) && pideCancelar(otra) !== uid) - Number(Boolean(pideCancelar(una)) && pideCancelar(una) !== uid));
  const terminadas = todas.filter((lucha) => lucha.estado === "fin").sort((una, otra) => cuandoFue(otra) - cuandoFue(una));
  // En «Últimos combates» también los cancelados (pero no cuentan para el marcador ni los rivales)
  const ultimas = todas.filter((lucha) => ["fin", "cancelado"].includes(lucha.estado)).sort((una, otra) => cuandoFue(otra) - cuandoFue(una));
  const deAmigos = luchasParaMirar()
    .sort((una, otra) => Number(otra.estado === "jugando") - Number(una.estado === "jugando") || cuandoFue(otra) - cuandoFue(una));
  const listaRivales = rivales(terminadas);
  const pendientes = [...partidosDeTorneo(todas), ...combatesPendientes(todas)];

  // En medio, lo de cada bloque según lo que haya: un combate en marcha ocupa como cuatro filas
  const duelos = enMarcha.slice(0, MAX_DUELOS);
  const retosVistos = retos.slice(0, MAX_RETOS);
  // (8: las cabeceras de color de los bloques, más altas que los títulos de antes, se comen una fila)
  const filasUltimos = Math.min(MAX_TERMINADAS, Math.max(2, 8 - 4 * Math.max(1, duelos.length) - retosVistos.length));

  listasEnteras = {
    marcha: { titulo: t("En marcha"), html: enMarcha.map(tarjetaEnMarcha).join("") },
    retos: { titulo: t("Retos"), html: retos.map(filaLucha).join("") },
    ultimos: { titulo: t("Últimos combates"), html: ultimas.map(filaLucha).join("") },
    rivales: { titulo: t("Rivales"), html: listaRivales.map(filaRival).join("") },
    pendientes: { titulo: t("Combates pendientes"), html: pendientes.map(filaDePendiente).join("") },
    mirar: { titulo: t("Para mirar"), html: deAmigos.map(filaMirar).join("") }
  };

  const cabeza = (titulo, n, que, cuantos, maximo, extra = "") =>
    `<h3>${titulo}${n ? ` <small>${n}</small>` : ""}${extra}${cuantos > maximo ? botonVerTodos(que, cuantos) : ""}</h3>`;
  const sinContestar = retos.filter((lucha) => lucha.jugadores[1] === uid).length;
  const textoSinContestar = sinContestar
    ? ` <small>${sinContestar === 1 ? t("1 sin contestar") : t("{n} sin contestar", { n: sinContestar })}</small>` : "";

  vistaLista.innerHTML = `
    ${barraDeArriba()}
    <div class="lt-tablero">
      <div class="lt-col">
        ${marcador(terminadas)}
        <section class="lt-caja lt-rivales">
          ${cabeza(t("Rivales"), 0, "rivales", listaRivales.length, MAX_RIVALES)}
          <div class="lt-rivales-lista">${conHuecos(listaRivales.map(filaRival), MAX_RIVALES, "", "lt-hueco lt-hueco-rival")}</div>
        </section>
      </div>

      <div class="lt-col lt-centro">
        ${cabeza(t("En marcha"), enMarcha.length, "marcha", enMarcha.length, MAX_DUELOS)}
        ${duelos.length ? duelos.map(tarjetaEnMarcha).join("") : `<div class="lt-hueco lt-hueco-duelo"></div>`}
        ${retos.length ? `${cabeza(t("Retos"), 0, "retos", retos.length, MAX_RETOS, textoSinContestar)}${retosVistos.map(filaLucha).join("")}` : ""}
        ${cabeza(t("Últimos combates"), 0, "ultimos", ultimas.length, filasUltimos)}
        ${conHuecos(ultimas.map(filaLucha), filasUltimos, "", "lt-hueco lt-hueco-fila")}
      </div>

      <div class="lt-col">
        <section class="lt-caja">
          ${cabeza(`${icono("espadas")} ${t("Combates pendientes")}`, 0, "pendientes", pendientes.length, MAX_PENDIENTES)}
          ${conHuecos(pendientes.map(filaDePendiente), MAX_PENDIENTES, "", "lt-hueco lt-hueco-mini")}
        </section>
        <section class="lt-caja lt-mirar">
          ${cabeza(t("Para mirar"), 0, "mirar", deAmigos.length, HUECOS_MIRAR)}
          ${conHuecos(deAmigos.map(filaMirar), HUECOS_MIRAR, "", "lt-hueco lt-hueco-mini")}
        </section>
      </div>
    </div>`;
}

// «Ver todos»: la lista entera en una ventana (lo que se pulsa dentro funciona igual que en la lista)
let dialogoTodo = null;

function abrirTodo(que) {
  const lista = listasEnteras[que];
  if (!lista || !dialogoTodo) return;
  dialogoTodo.querySelector(".lt-todo-titulo").textContent = lista.titulo;
  dialogoTodo.querySelector(".lt-todo-cuerpo").innerHTML = lista.html;
  dialogoTodo.showModal();
}

// ---------- Retar y aceptar ----------
//
// retando = { modo: "retar" | "aceptar" | "practicar", id (al aceptar), rival, locke: { id, combate } | null,
//             gen, nivel, equipo: { nombre, paste, caras } | null }
// Al practicar (contra la máquina), además: dificultad, rivalMaquina: "azar" | "mio", equipoMaquina (si es «mio»)

let retando = null;

function lockesEnComunCon(rival) {
  const uid = yo();
  return lockes().filter(
    (locke) => locke.estado !== "cerrado" && combatesDe(locke).length
      && estadoDe(locke, uid) === "aceptado" && estadoDe(locke, rival) === "aceptado"
  );
}

// El formato que toca: el del juego del locke o el de la generación elegida
function formatoActual(motor) {
  if (retando.modo === "aceptar") return luchaPorId(retando.id).formato;
  const torneo = retando.torneo && torneoPorId(retando.torneo.id);
  if (torneo) return motor.formatoDe(torneo.reglas.gen, "", torneo.reglas.vistaPrevia !== false, torneo.reglas.tera !== false);
  const locke = retando.locke && lockePorId(retando.locke.id);
  const gen = locke && generacionDeLocke(locke);
  return gen
    ? motor.formatoDeJuego(locke.juego, gen, retando.vistaPrevia, retando.dobles)
    : motor.formatoDe(retando.gen, "", retando.vistaPrevia, retando.tera, retando.dobles);
}

function textoProblema(problema) {
  const datos = { nombre: escaparHTML(problema.nombre), de: escaparHTML(problema.de || "") };
  if (problema.clave === "especie") return t("{nombre}: el motor no conoce este Pokémon, no luchará.", datos);
  if (problema.clave === "ataque") return t("{de}: se quita {nombre}, que el motor no conoce.", datos);
  return t("{nombre} no tiene ataques: usará Forcejeo.", datos);
}

async function pintarRetar() {
  const motor = await cargarMotor();
  const aceptando = retando.modo === "aceptar";
  const practicando = retando.modo === "practicar";
  const lucha = aceptando ? luchaPorId(retando.id) : null;
  const amigos = perfilesDeAmigos();
  const formato = formatoActual(motor);
  const deTorneo = !aceptando && retando.torneo ? torneoPorId(retando.torneo.id) : null;
  const nivel = aceptando ? lucha.nivel : deTorneo ? deTorneo.reglas.nivel : retando.nivel;

  // Rival
  let campoRival;
  if (practicando) {
    campoRival = campoRivalMaquina(motor, formato, nivel);
  } else if (deTorneo) {
    campoRival = `<div class="lucha-retar-rival">${fotoEn(deTorneo, retando.rival)} <strong>${escaparHTML(nombreEn(deTorneo, retando.rival))}</strong></div>`;
  } else if (aceptando) {
    campoRival = `<div class="lucha-retar-rival">${fotoEn(lucha, retando.rival)} <strong>${escaparHTML(nombreEn(lucha, retando.rival))}</strong></div>`;
  } else {
    const opciones = amigosAceptados()
      .map((amistad) => ({ uid: amistad.otro, perfil: amigos.get(amistad.otro) }))
      .filter(({ perfil }) => perfil)
      .sort((uno, otro) => (uno.perfil.mote || "").localeCompare(otro.perfil.mote || ""));
    campoRival = opciones.length
      ? `<select class="lucha-retar-amigo">
          <option value="">${t("Elige a un amigo")}</option>
          ${opciones.map(({ uid, perfil }) => `<option value="${escaparHTML(uid)}" ${uid === retando.rival ? "selected" : ""}>${escaparHTML(perfil.mote || perfil.nombre || "")}</option>`).join("")}
        </select>`
      : `<p class="lucha-vacio">${t("Aún no tienes amigos. Añade a alguien desde «Amigos» o el foro.")}</p>`;
  }

  // Combate de locke
  let campoLocke = "";
  if (aceptando) {
    const texto = textoLocke(lucha);
    campoLocke = texto ? `<p class="lucha-retar-dato">${icono("espadas")} ${escaparHTML(texto)}</p>` : "";
  } else if (practicando) {
    // Como en un locke tuyo: con las reglas de su juego, tu equipo de la partida y, si es random, los datos de tu ROM
    const mios = lockesParaPracticar();
    campoLocke = mios.length ? `
      <label>${t("Como en un locke")}
        <select class="lucha-retar-locke">
          <option value="">${t("Ninguno")}</option>
          ${mios.map((locke) => `<option value="${escaparHTML(locke.id)}|" ${retando.locke && retando.locke.id === locke.id ? "selected" : ""}>${escaparHTML(locke.nombre)}</option>`).join("")}
        </select>
      </label>` : "";
  } else if (retando.rival && !deTorneo) {
    const comunes = lockesEnComunCon(retando.rival);
    if (comunes.length) {
      const elegido = retando.locke ? `${retando.locke.id}|${retando.locke.combate}` : "";
      campoLocke = `
        <label>${t("Combate de un locke")}
          <select class="lucha-retar-locke">
            <option value="">${t("Ninguno: reto libre")}</option>
            ${comunes.map((locke) => combatesDe(locke).map((combate) => {
              const valor = `${locke.id}|${combate.id}`;
              return `<option value="${escaparHTML(valor)}" ${valor === elegido ? "selected" : ""}>${escaparHTML(`${locke.nombre} · ${nombreCombate(locke, combate.id)}`)}</option>`;
            }).join("")).join("")}
          </select>
        </label>`;
    }
  }

  // Reglas: las del juego del locke o una generación
  const locke = retando.locke && lockePorId(retando.locke.id);
  const genFija = aceptando || deTorneo || (locke && generacionDeLocke(locke));
  const campoReglas = deTorneo
    ? `<p class="lucha-retar-dato">${icono("trofeo")} ${escaparHTML(deTorneo.nombre || t("Torneo"))}</p>
       <p class="lucha-retar-dato">${icono("libro")} ${t("Reglas de la {formato}", { formato: escaparHTML(textoFormato(formato)) })} · ${escaparHTML(textoNivel(nivel))}${deTorneo.reglas.tiempo ? ` · ${t("{n} s por turno", { n: SEGUNDOS_TURNO })}` : ""}</p>`
    : genFija
    ? `<p class="lucha-retar-dato">${icono("libro")} ${t("Reglas de la {formato}", { formato: escaparHTML(textoFormato(formato)) })} · ${escaparHTML(textoNivel(nivel))}${aceptando && lucha.vistaPrevia === false ? ` · ${t("sin vista previa")}` : ""}${aceptando && lucha.tiempo ? ` · ${t("{n} s por turno", { n: SEGUNDOS_TURNO })}` : ""}${aceptando && lucha.mirar ? ` · ${t("lo pueden mirar vuestros amigos")}` : ""}</p>${aceptando && lucha.apuesta ? `
      <p class="lucha-retar-dato lucha-retar-apostado ${miSaldo() < lucha.apuesta ? "error" : ""}">${t("Apuesta")}: ${moneda(lucha.apuesta)} ${t("cada uno")}${miSaldo() < lucha.apuesta ? ` · ${t("no tienes suficientes (tienes {n})", { n: moneda(miSaldo()) })}` : ""}</p>` : ""}`
    : `
      <label>${t("Reglas")}
        <select class="lucha-retar-gen">
          ${motor.GENERACIONES.slice().reverse().map((gen) => `<option value="${gen}" ${gen === retando.gen ? "selected" : ""}>${t("{n} gen", { n: GEN_ORDINAL[gen] })} (${escaparHTML(JUEGOS_GEN[gen])})</option>`).join("")}
        </select>
      </label>`;
  const campo = (etiqueta, contenido, clase = "") => `<div class="lr-campo ${clase}"><span class="etiqueta-campo">${etiqueta}</span>${contenido}</div>`;
  const campoNivel = aceptando ? "" : deTorneo ? campo(t("Quién lo ve"), `
      <div class="lucha-retar-nivel">
        <button type="button" data-mirar="si" class="${retando.mirar ? "elegido" : ""}">${t("Amigos y los del torneo")}</button>
        <button type="button" data-mirar="no" class="${retando.mirar ? "" : "elegido"}">${t("Solo vosotros")}</button>
      </div>`) : [
    practicando ? campo(t("Dificultad"), `
      <div class="lucha-retar-nivel">
        ${motor.DIFICULTADES.map((una) => `<button type="button" data-dificultad="${una}" class="${retando.dificultad === una ? "elegido" : ""}">${TEXTOS_DIFICULTAD()[una]}</button>`).join("")}
      </div>`) : "",
    (genFija ? generacionDeLocke(locke) : retando.gen) >= motor.GEN_DOBLES ? campo(t("Combate"), `
      <div class="lucha-retar-nivel">
        <button type="button" data-dobles="no" class="${retando.dobles ? "" : "elegido"}">${t("Individual")}</button>
        <button type="button" data-dobles="si" class="${retando.dobles ? "elegido" : ""}">${t("Dobles")}</button>
      </div>`) : "",
    campo(t("Nivel"), `
      <div class="lucha-retar-nivel">
        <button type="button" data-nivel="tal" class="${nivel === "tal" ? "elegido" : ""}">${t("Niveles del equipo")}</button>
        <button type="button" data-nivel="50" class="${nivel === "50" ? "elegido" : ""}">${t("Todos al 50")}</button>
      </div>`),
    campo(t("Vista previa"), `
      <div class="lucha-retar-nivel">
        <button type="button" data-previa="si" class="${retando.vistaPrevia ? "elegido" : ""}">${t("Ver los equipos")}</button>
        <button type="button" data-previa="no" class="${retando.vistaPrevia ? "" : "elegido"}">${t("Sin vista previa")}</button>
      </div>`),
    practicando ? "" : campo(t("Tiempo"), `
      <div class="lucha-retar-nivel">
        <button type="button" data-tiempo="no" class="${retando.tiempo ? "" : "elegido"}">${t("Sin límite")}</button>
        <button type="button" data-tiempo="si" class="${retando.tiempo ? "elegido" : ""}">${t("1 minuto por turno")}</button>
      </div>`),
    practicando ? "" : campo(t("Quién lo ve"), `
      <div class="lucha-retar-nivel">
        <button type="button" data-mirar="si" class="${retando.mirar ? "elegido" : ""}">${t("Vuestros amigos")}</button>
        <button type="button" data-mirar="no" class="${retando.mirar ? "" : "elegido"}">${t("Solo vosotros")}</button>
      </div>`),
    !genFija && retando.gen === 9 ? campo(t("Teracristalización"), `
      <div class="lucha-retar-nivel">
        <button type="button" data-tera="si" class="${retando.tera ? "elegido" : ""}">${t("Con tera")}</button>
        <button type="button" data-tera="no" class="${retando.tera ? "" : "elegido"}">${t("Sin tera")}</button>
      </div>`) : "",
    practicando ? "" : campo(`${t("Apuesta")} <small class="lucha-retar-saldo">${t("tienes")} ${moneda(miSaldo())}</small>`, `
      <div class="lr-apuesta">
        <div class="lucha-retar-nivel lucha-retar-apuesta">
          ${APUESTAS.map((n) => `<button type="button" data-apuesta="${n}" class="${!retando.apuestaLibre && retando.apuesta === n ? "elegido" : ""}" ${n > miSaldo() ? "disabled" : ""}>${n ? moneda(n) : t("Sin apuesta")}</button>`).join("")}
          <label class="lucha-retar-otra">
            <span>${t("Personalizado")}:</span>
            <input class="lucha-apuesta-otra" type="number" min="1" max="${miSaldo()}" step="1" value="${retando.apuestaLibre && retando.apuesta ? retando.apuesta : ""}" ${miSaldo() < 1 ? "disabled" : ""} aria-label="${escaparHTML(t("¿Cuánto? (hasta {n})", { n: miSaldo() }))}">
            <span>${t("hasta {n}", { n: moneda(miSaldo()) })}</span>
          </label>
        </div>
        ${retando.apuesta ? `<p class="lucha-retar-ayuda">${t("Cada uno pone {n}. Quien gana se lleva los dos; en empate, cada uno recupera lo suyo.", { n: moneda(retando.apuesta) })}</p>` : ""}
      </div>`, "arriba")
  ].join("");
  const campoEscena = aceptando ? "" : `
    <span class="etiqueta-campo">${t("Escenario")}</span>
    <div class="lucha-retar-escenas">
      <button type="button" data-escena="" class="lucha-retar-escena aleatorio ${retando.escena ? "" : "elegido"}">
        <span class="lucha-retar-escena-muestra">${icono("mezclar")}</span>
        <span>${t("Aleatorio")}</span>
      </button>
      ${motor.NOMBRES_ESCENAS.map((escena) => `
        <button type="button" data-escena="${escena}" class="lucha-retar-escena ${retando.escena === escena ? "elegido" : ""}">
          <img class="lucha-retar-escena-muestra" src="${motor.miniaturaEscena(escena)}" alt="">
          <span>${escaparHTML(NOMBRES_ESCENA()[escena] || escena)}</span>
        </button>`).join("")}
    </div>`;

  // Equipo y lo que el motor le vaya a cambiar
  const revision = retando.equipo ? motor.revisarEquipo(retando.equipo.paste, formato, nivel) : null;
  const problemas = revision ? revision.problemas.map((p) => `<li>${textoProblema(p)}</li>`).join("") : "";
  const campoEquipo = `
    <span class="etiqueta-campo">${t("Tu equipo")}</span>
    <div class="lucha-retar-equipo">
      ${retando.equipo
        ? `<strong>${escaparHTML(retando.equipo.nombre)}</strong>${carasDeEquipo({ pokemon: retando.equipo.caras })}`
        : `<span class="lucha-sin-equipo">${t("Sin elegir")}</span>`}
      <button type="button" class="boton-gris lucha-retar-elegir">${icono("pokeball")} ${retando.equipo ? t("Cambiar") : t("Elegir equipo")}</button>
    </div>
    ${problemas ? `<ul class="lucha-retar-problemas">${problemas}</ul>` : ""}`;

  dialogoRetar.querySelector("h2").innerHTML = practicando
    ? `${icono("consola")} ${t("Practicar contra la máquina")}`
    : `${icono("lucha")} ${aceptando ? t("Aceptar el reto") : t("Retar a un amigo")}`;
  // A la izquierda quién, con qué reglas, con qué equipo y dónde; a la derecha, el resto de opciones
  const cuerpoRetar = dialogoRetar.querySelector(".lucha-retar-cuerpo");
  cuerpoRetar.classList.toggle("dos-columnas", !aceptando);
  cuerpoRetar.innerHTML = aceptando
    ? `${campoRival}${campoLocke}${campoReglas}${campoEquipo}`
    : `
      <div class="lr-col">
        <span class="etiqueta-campo">${t("Rival")}</span>
        ${campoRival}
        ${campoLocke}
        ${campoReglas}
        ${campoEquipo}
        ${campoEscena}
      </div>
      <div class="lr-col">${campoNivel}</div>`;
  const ok = dialogoRetar.querySelector(".lucha-retar-ok");
  ok.textContent = aceptando ? t("Aceptar y luchar") : practicando ? t("Empezar") : t("Retar");
  const faltan = practicando
    ? retando.rivalMaquina === "mio" && !(retando.equipoMaquina && motor.revisarEquipo(retando.equipoMaquina.paste, formato, nivel).vale)
    : aceptando ? (lucha && lucha.apuesta) > miSaldo() : retando.apuesta > miSaldo();
  ok.disabled = (!retando.rival && !practicando) || !revision || !revision.vale || faltan;
  // Lo elegido de cada opción se desliza desde donde estaba (js/comun/deslizadores.js)
  deslizarElegidos(dialogoRetar, ".lucha-retar-nivel");
}

// ---- Practicar contra la máquina ----

const TEXTOS_DIFICULTAD = () => ({ facil: t("dificultad|Fácil"), normal: t("dificultad|Normal"), dificil: t("dificultad|Difícil") });

// Mis lockes en marcha de un juego que la web conoce
function lockesParaPracticar() {
  const uid = yo();
  return uid ? lockes().filter((locke) => locke.estado !== "cerrado" && estadoDe(locke, uid) === "aceptado" && generacionDeJuego(locke.juego)) : [];
}

// Qué lleva la máquina: un equipo al azar a la medida del tuyo (se hace al empezar) o uno de los tuyos
function campoRivalMaquina(motor, formato, nivel) {
  const { rivalMaquina, equipoMaquina } = retando;
  const problemas = rivalMaquina === "mio" && equipoMaquina ? motor.revisarEquipo(equipoMaquina.paste, formato, nivel).problemas.map((p) => `<li>${textoProblema(p)}</li>`).join("") : "";
  return `
    <div class="lucha-retar-nivel">
      <button type="button" data-rival-maquina="azar" class="${rivalMaquina === "azar" ? "elegido" : ""}">${t("Equipo al azar")}</button>
      <button type="button" data-rival-maquina="mio" class="${rivalMaquina === "mio" ? "elegido" : ""}">${t("Uno de tus equipos")}</button>
    </div>
    ${rivalMaquina === "mio" ? `
      <div class="lucha-retar-equipo">
        ${equipoMaquina
          ? `<strong>${escaparHTML(equipoMaquina.nombre)}</strong>${carasDeEquipo({ pokemon: equipoMaquina.caras })}`
          : `<span class="lucha-sin-equipo">${t("Sin elegir")}</span>`}
        <button type="button" class="boton-gris lucha-retar-elegir" data-para="maquina">${icono("pokeball")} ${equipoMaquina ? t("Cambiar") : t("Elegir equipo")}</button>
      </div>
      ${problemas ? `<ul class="lucha-retar-problemas">${problemas}</ul>` : ""}`
    : `<p class="lucha-retar-ayuda">${t("Tantos Pokémon como tú, de tu nivel y de una fuerza parecida.")}</p>`}`;
}

// Lo que elegiste la última vez (mientras no se recargue la web)
let ultimaPractica = null;

function abrirPracticar() {
  const locke = lockesParaPracticar()[0];
  const { gen = 9, nivel = "tal", vistaPrevia = true, tera = true, dobles = false, escena = "", equipo = null, dificultad = "normal", rivalMaquina = "azar", equipoMaquina = null } = ultimaPractica || {};
  return abrirDialogoRetar({
    modo: "practicar", gen, nivel, vistaPrevia, tera, dobles, escena, equipo, dificultad, rivalMaquina, equipoMaquina,
    locke: ultimaPractica ? ultimaPractica.locke : locke ? { id: locke.id, combate: "" } : null
  });
}

async function empezarAPracticar(motor) {
  const formato = formatoActual(motor);
  const { equipo, nivel, vistaPrevia, escena, dificultad, locke } = retando;
  const perfil = miPerfil() || {};
  const uid = yo() || SIN_CUENTA;
  const rival = retando.rivalMaquina === "mio" ? retando.equipoMaquina : motor.equipoAlAzar(formato, { paste: equipo.paste, nivel, nombres: datosWeb.pokemon });
  const suyos = locke ? await Promise.all([equipo, rival].map((cada) => randomDelEquipo(motor, locke.id, cada.paste, formato))) : [];
  ultimaPractica = { ...retando };
  return empezarPractica({
    uid, nombre: perfil.mote || perfil.nombre || t("Tú"), foto: perfil.foto || "", nombreMaquina: t("La máquina"),
    equipo, rival, formato, nivel, vistaPrevia, escena, dificultad, motor: motor.VERSION,
    random: Object.fromEntries([[uid, suyos[0]], [MAQUINA, suyos[1]]].filter(([, suyo]) => suyo))
  });
}

// Los nombres de los escenarios (js/lucha/escenario.js)
const NOMBRES_ESCENA = () => ({
  pradera: t("Pradera"), atardecer: t("Atardecer"), noche: t("Noche"), nieve: t("Nieve"), playa: t("Playa"), cueva: t("Cueva")
});

async function abrirDialogoRetar(datos) {
  retando = { modo: "retar", id: "", rival: "", locke: null, gen: 9, nivel: "tal", vistaPrevia: true, tiempo: false, mirar: true, apuesta: 0, tera: true, dobles: false, escena: "", equipo: null, ...datos };
  dialogoRetar.querySelector(".lucha-retar-error").textContent = "";
  if (!dialogoRetar.open) olvidarDeslizadores(dialogoRetar);
  try {
    await pintarRetar();
  } catch (error) {
    console.error(error);
    avisar(t("No se ha podido cargar el motor de combate. Prueba de nuevo."));
    return;
  }
  if (!dialogoRetar.open) {
    dialogoRetar.showModal();
    deslizarElegidos(dialogoRetar, ".lucha-retar-nivel"); // cerrada no se podía medir
  }
}

// Desde «Lockes» (js/versus/combates.js): retar a alguien en un combate del locke
export function abrirRetar({ rival = "", locke = null } = {}) {
  return abrirDialogoRetar({ rival, locke });
}

function abrirAceptar(id) {
  const lucha = luchaPorId(id);
  if (!lucha) return;
  abrirDialogoRetar({ modo: "aceptar", id, rival: lucha.jugadores[0], locke: lucha.locke || null });
}

// Un Pokémon guardado con la imagen de una forma (una Mega, una regional) pero sin el nombre de su forma
// (equipos de antes, o si falló PokeAPI al crearlo) se exportaría como la forma normal: una Mega
// entraría sin megaevolucionar y podría hacerlo en el combate. El nombre se saca de su forma en PokeAPI.
async function conSuForma(p) {
  if (p.formaSlug || !p.idForma || p.idForma === p.id || p.imagenForma) return p;
  try {
    const variedad = await pedirJSON(`${URL_API}pokemon/${p.idForma}`);
    const especie = (variedad.species && variedad.species.name) || "";
    const slug = especie && variedad.name.startsWith(`${especie}-`) ? variedad.name.slice(especie.length + 1) : "";
    return slug ? { ...p, formaSlug: slug } : p;
  } catch (error) {
    return p;
  }
}

// El equipo elegido, listo para la lucha: { nombre, paste, caras }
async function equipoParaLucha(elegido) {
  let pokemon = (elegido.pokemon || []).filter((p) => !p.huevo);
  if (!elegido.deLaPartida) pokemon = await Promise.all(pokemon.map(conSuForma));
  let paste;
  if (elegido.deLaPartida) {
    const { pasteDeEquipo, prepararConversion } = await import("../partida/convertir.js");
    await prepararConversion();
    // Con los ataques y habilidades propios de Pokémon Añil: el motor los conoce (./propios.js)
    paste = pasteDeEquipo(pokemon, { conPropios: true });
  } else {
    paste = pasteDelEquipo(pokemon);
  }
  const caras = JSON.parse(JSON.stringify(pokemon.map(pokemonParaCopia)));
  return { nombre: elegido.nombre || t("Equipo"), paste: paste.slice(0, MAX_PASTE), caras };
}

async function elegirEquipoParaLucha(boton) {
  // En un combate de locke, primero el equipo de la partida vinculada (con todo: ataques, objetos...)
  let primero = null;
  if (retando.locke) {
    const { partidaDe } = await import("../partida/partidas.js");
    const partida = partidaDe(retando.locke.id);
    if (partida && partida.equipo.length) {
      primero = { nombre: t("Equipo de la partida"), pokemon: partida.equipo.filter((p) => !p.huevo), deLaPartida: true };
    }
  }
  const elegido = await elegirEquipo(boton, { completo: true, primero });
  if (!elegido) return;
  const equipo = await equipoParaLucha(elegido);
  if (boton.dataset.para === "maquina") retando.equipoMaquina = equipo;
  else retando.equipo = equipo;
  await pintarRetar();
}

// En un locke con randomizer: los tipos y estadísticas de mi ROM de las especies de mi equipo (solo esas).
// Si no los hay (no he randomizado desde la web o fallan las reglas), null: lucha con los del juego.
async function randomDelEquipo(motor, idLocke, paste, formato) {
  try {
    const { leerRandomizados } = await import("../comun/randomizados.js");
    const todos = await leerRandomizados(idLocke, yo());
    if (!todos) return null;
    const dex = motor.Dex.forGen(motor.genDe(formato));
    const mios = {};
    for (const set of motor.revisarEquipo(paste, formato).sets) {
      const especie = dex.species.get(set.species);
      const dato = todos[especie.num];
      if (!dato || (especie.forme && dato.formas === undefined)) continue;
      mios[especie.num] = `${dato.tipos.join("/")}|${dato.stats.join(",")}${dato.formas === undefined ? "" : `|${dato.formas}`}`;
    }
    return Object.keys(mios).length ? mios : null;
  } catch (error) {
    console.error("No se han podido leer los datos del randomizer", error);
    return null;
  }
}

async function enviarReto() {
  const error = dialogoRetar.querySelector(".lucha-retar-error");
  const ok = dialogoRetar.querySelector(".lucha-retar-ok");
  ok.disabled = true;
  error.textContent = "";
  try {
    const motor = await cargarMotor();
    if (retando.modo === "practicar") {
      const { id } = await empezarAPracticar(motor);
      dialogoRetar.close();
      abrirCombate(id);
      return;
    }
    if (retando.modo === "aceptar") {
      const lucha = luchaPorId(retando.id);
      const random = lucha && lucha.locke ? await randomDelEquipo(motor, lucha.locke.id, retando.equipo.paste, lucha.formato) : null;
      await aceptarReto(retando.id, retando.equipo, random);
      const id = retando.id;
      dialogoRetar.close();
      abrirCombate(id);
      return;
    }
    const perfil = perfilesDeAmigos().get(retando.rival) || {};
    const torneo = retando.torneo && torneoPorId(retando.torneo.id);
    const partido = torneo && miPartido(torneo);
    if (retando.torneo && (!partido || partido.clave !== retando.torneo.partido)) throw new Error("partido");
    const idLucha = await retar({
      rival: retando.rival,
      nombreRival: perfil.mote || perfil.nombre || (torneo ? (torneo.nombres || {})[retando.rival] : "") || "",
      fotoRival: perfil.foto || (torneo ? (torneo.fotos || {})[retando.rival] : "") || "",
      equipo: retando.equipo,
      formato: formatoActual(motor),
      nivel: torneo ? torneo.reglas.nivel : retando.nivel,
      vistaPrevia: torneo ? torneo.reglas.vistaPrevia !== false : retando.vistaPrevia,
      tiempo: torneo ? Boolean(torneo.reglas.tiempo) : retando.tiempo,
      mirar: retando.mirar,
      apuesta: torneo ? 0 : retando.apuesta,
      torneo: torneo ? { id: torneo.id, partido: partido.clave, jugadores: torneo.orden } : null,
      random: retando.locke ? await randomDelEquipo(motor, retando.locke.id, retando.equipo.paste, formatoActual(motor)) : null,
      escena: retando.escena,
      motor: motor.VERSION,
      locke: torneo ? null : retando.locke
    });
    if (torneo) await apuntarCombate(torneo.id, partido, idLucha);
    dialogoRetar.close();
  } catch (fallo) {
    console.error(fallo);
    error.textContent = fallo.message === "partido"
      ? t("Ese partido del torneo ya no está por jugar.")
      : fallo.code === "permission-denied"
      ? t("Firebase no lo deja. Puede que ya no seáis amigos, o que falten por publicar las reglas de Firestore.")
      : t("No se ha podido enviar. Prueba de nuevo.");
    ok.disabled = false;
  }
}

// ---------- El combate ----------
//
// abierto = { id, lado, combate, lector, vista, registro, cola, historia, efectos, ... } mientras se ve uno.
// «historia» guarda todos los sucesos desde el principio: con el combate acabado, la repetición
// (abierto.repeticion) los vuelve a aplicar hasta el turno que se quiera ver.
//
// La vista es lo que se sabe en cada momento de lo que se ve en el campo (lo que el motor cuenta,
// suceso a suceso): no se lee del motor, que ya va al final del turno mientras se anima.

let abierto = null;

const numeroDe = (lado) => (lado === "p1" ? 1 : 2);
const otroLado = (lado) => (lado === "p1" ? "p2" : "p1");

// Dobles: dos Pokémon de cada lado a la vez. Cada sitio del campo tiene su clave: «p1» en los
// individuales; «p1a» y «p1b» en los dobles (como los llama el motor). Las fichas, los sprites y los
// efectos (js/lucha/efectos.js) van por esa clave.
const SLOTS = "ab";

function sitio(lado, slot = 0) {
  return abierto && abierto.dobles ? `${lado}${SLOTS[slot] || "a"}` : lado;
}

function sitiosDe(lado) {
  return abierto && abierto.dobles ? [sitio(lado, 0), sitio(lado, 1)] : [lado];
}

const ladoDeSitio = (clave) => String(clave).slice(0, 2);
const slotDeSitio = (clave) => Math.max(0, SLOTS.indexOf(String(clave)[2] || "a"));

function activoEn(clave) {
  const lado = abierto.vista[ladoDeSitio(clave)];
  return (lado && lado.activos[slotDeSitio(clave)]) || null;
}

// El que está en el campo de un suceso ({ lado, nombre, slot }): en su sitio o, si se ha movido, donde esté
function activoDelSuceso(ladoVista, p) {
  if (!ladoVista || !p) return null;
  const { activos } = ladoVista;
  const enSuSitio = Number.isInteger(p.slot) ? activos[p.slot] : null;
  if (enSuSitio && enSuSitio.nombre === p.nombre) return enSuSitio;
  return activos.find((activo) => activo && activo.nombre === p.nombre) || null;
}

// La clave del sitio de un suceso (para animarlo donde está)
function sitioDeSuceso(p) {
  if (!p || !p.lado) return "";
  if (!abierto.dobles) return p.lado;
  const activo = activoDelSuceso(abierto.vista[p.lado], p);
  const slot = activo ? abierto.vista[p.lado].activos.indexOf(activo) : Number.isInteger(p.slot) ? p.slot : 0;
  return sitio(p.lado, slot);
}

const vivoEn = (clave) => {
  const activo = activoEn(clave);
  return Boolean(activo && !activo.debilitado);
};

function nuevaVista() {
  // activos: los que están en el campo, por su sitio (uno; dos en los dobles). condiciones: púas,
  // pantallas... de su lado ({ spikes: 2, reflect: 1 }); usados: mega, tera, zeta, dinamax (una vez por
  // combate); conocidos: lo que se ha visto de cada uno (ataques, habilidad, objeto)
  const lado = () => ({ activos: [], vistos: {}, condiciones: {}, usados: new Set(), conocidos: {} });
  return { p1: lado(), p2: lado(), clima: "", campo: new Set(), turno: 0, ganador: null };
}

function uidDe(lado) {
  return lado === "p1" ? abierto.lucha.jugadores[0] : abierto.lucha.jugadores[1];
}

function carasDe(lado) {
  return (abierto.lucha.caras || {})[uidDe(lado)] || [];
}

function retratoDe(lado, posicion) {
  const cara = carasDe(lado)[posicion];
  return cara ? caraDePokemon(cara, "lucha-retrato") : `<span class="lucha-retrato sin-cara"></span>`;
}

function dex() {
  const { Dex, genDe } = abierto.modulos;
  return Dex.forGen(genDe(abierto.combate.formato));
}

function conocidoDe(lado, nombrePokemon) {
  const conocidos = abierto.vista[lado].conocidos;
  // ataques: nombre (el del motor, en inglés) -> veces que lo ha usado gastando PP
  if (!conocidos[nombrePokemon]) conocidos[nombrePokemon] = { ataques: new Map(), habilidad: "", objeto: "" };
  return conocidos[nombrePokemon];
}

// ---------- Sprites ----------
//
// Todos con el mismo estilo: los animados en 3D de la carpeta «showdown» de PokeAPI (es el único que
// hay para todos los Pokémon y sus formas); si alguno falta, el fijo. De espaldas, el tuyo.
//
// Se ven a su tamaño, ampliado a saltos de medio en medio según lo ancho que sea el campo (640 px =
// tamaño real, como en los juegos de DS) y sin suavizar: así no se emborronan. El tuyo, algo más
// grande (está más cerca).

const URL_SPRITES = "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/";
const idsDeForma = new Map(); // "lucario-mega" -> id de PokeAPI (o null, si no lo tiene)

// Los de Leyendas: Arceus (Wyrdeer...Enamorus y las formas de Hisui): en PokeAPI son capturas del modelo 3D, sin
// el borde negro de los demás; los de Showdown («ani»), dibujados como el resto. sd: el nombre del dibujo en
// Showdown (spriteid del motor: «sneasler», «growlithe-hisui», «golisopod-mega»...).
const URL_SHOWDOWN = "https://play.pokemonshowdown.com/sprites/";
const esDeLeyendas = (num, sd) => (num >= 899 && num <= 905) || /-hisui$/.test(sd || "");

function urlsShowdown(sd, { shiny, espalda }) {
  const carpeta = (base) => `${base}${espalda ? "-back" : ""}`;
  const lista = [`${URL_SHOWDOWN}${carpeta("ani")}${shiny ? "-shiny" : ""}/${sd}.gif`];
  if (shiny) lista.push(`${URL_SHOWDOWN}${carpeta("ani")}/${sd}.gif`);
  return lista;
}

// Fijo de Showdown, del estilo de los animados (las megas nuevas de Leyendas: Z-A aún no tienen animado)
function urlsShowdownFijo(sd, { shiny, espalda }) {
  const carpeta = `gen5${espalda ? "-back" : ""}`;
  const lista = [`${URL_SHOWDOWN}${carpeta}${shiny ? "-shiny" : ""}/${sd}.png`];
  if (shiny) lista.push(`${URL_SHOWDOWN}${carpeta}/${sd}.png`);
  return lista;
}

function urlsSprite({ num, idForma, shiny, espalda, sd }) {
  // Los Pokémon propios de Pokémon Añil: sus dibujos animados del juego (js/comun/propios.js)
  if (esEspeciePropia(num)) {
    const tipo = espalda ? "espalda" : "";
    return [imagenPropia(num, { tipo, shiny, animada: true }), imagenPropia(num, { tipo, shiny }), imagenPropia(num, { tipo })];
  }
  const atras = espalda ? "back/" : "";
  const brillo = shiny ? "shiny/" : "";
  const id = idForma && idForma !== num ? idForma : num;
  const lista = [];
  if (sd && esDeLeyendas(num, sd)) lista.push(...urlsShowdown(sd, { shiny, espalda }));
  lista.push(`${URL_SPRITES}other/showdown/${atras}${brillo}${id}.gif`);
  if (brillo) lista.push(`${URL_SPRITES}other/showdown/${atras}${id}.gif`);
  // Si PokeAPI no lo tiene animado: el de Showdown (animado y, si no, fijo de su estilo) antes que los fijos de PokeAPI
  if (sd && !esDeLeyendas(num, sd)) lista.push(...urlsShowdown(sd, { shiny, espalda }));
  if (sd) lista.push(...urlsShowdownFijo(sd, { shiny, espalda }));
  lista.push(`${URL_SPRITES}${atras}${brillo}${id}.png`, `${URL_SPRITES}${atras}${id}.png`, `${URL_SPRITES}${atras}${num}.png`, `${URL_SPRITES}${num}.png`);
  return lista;
}

// Número y forma de un Pokémon del campo: si sigue siendo la especie con la que se metió en el equipo,
// la forma de su cara (las regionales); si ha cambiado en el combate (megaevolución), se busca esa forma
// en PokeAPI y se repinta al llegar.
function formaDe(activo, lado) {
  const { toID } = abierto.modulos;
  const especie = dex().species.get(activo.especie);
  const num = especie.num || 0;
  const set = abierto.combate.sets[lado].find((cada) => cada.posicion === activo.posicion);
  const cara = carasDe(lado)[activo.posicion];
  let idForma = null;
  if (set && cara && toID(set.species) === especie.id) idForma = cara.idForma || null;
  else if (especie.forme && !especie.isCosmeticForme) {
    const slug = especie.name.toLowerCase().replace(/[^a-z0-9-]/g, "");
    if (idsDeForma.has(slug)) idForma = idsDeForma.get(slug);
    else {
      idsDeForma.set(slug, null);
      pedirVariedad(slug)
        .then((variedad) => {
          idsDeForma.set(slug, variedad.id);
          if (abierto) pintarCampo({ sprites: true });
        })
        .catch(() => {});
    }
  }
  return { num, idForma, shiny: activo.shiny, sd: especie.spriteid || "" };
}

// Lo que se ve de él: si se ha transformado (Transformación, Impostor), el Pokémon en que se convirtió
function aspectoDe(activo, lado) {
  const forma = activo.transformado || formaDe(activo, lado);
  return { ...forma, espalda: lado === abierto.lado };
}

const ANCHO_REAL = 640;

function ajustarSprite(img) {
  const arena = img.closest(".lucha-arena");
  if (!arena || !img.naturalWidth) return;
  const enPrevia = Boolean(img.closest(".lucha-previa-sprite"));
  // En los dobles, los tuyos algo menos grandes: son dos en la misma plataforma
  const cercaMio = img.closest(".lucha-arena.dobles") ? 1.2 : 1.4;
  const cerca = enPrevia ? (img.closest(".mio") ? 1 : 0.75) : img.closest(".lucha-lado.mio") ? cercaMio : 1;
  const escala = Math.max(1, Math.round((arena.clientWidth / ANCHO_REAL) * cerca * 2) / 2);
  img.style.width = `${img.naturalWidth * escala}px`;
}

function spriteDe(clave, forzar = false) {
  const caja = vistaCombate.querySelector(`.lucha-sprite[data-lado="${clave}"]`);
  if (!caja) return;
  const lado = ladoDeSitio(clave);
  const activo = activoEn(clave);
  if (!activo) {
    caja.innerHTML = "";
    caja.dataset.clave = "";
    return;
  }
  const aspecto = aspectoDe(activo, lado);
  const quien = `${activo.nombre}|${aspecto.num}|${aspecto.idForma}|${aspecto.shiny}`;
  caja.classList.toggle("caido", activo.debilitado);
  caja.classList.toggle("tera", Boolean(activo.tera));
  caja.classList.toggle("dinamax", Boolean(activo.dinamax));
  const colorTera = coloresTipo[activo.tera] || "#7fd8ff";
  caja.style.setProperty("--tera", colorTera);
  if (activo.tera) caja.style.setProperty("--joya", `url("${abierto.modulos.urlJoya(colorTera)}")`);
  if (caja.dataset.clave === quien && !forzar) return;
  caja.dataset.clave = quien;
  caja.innerHTML = imagenConRespaldo(urlsSprite(aspecto), `alt="${escaparHTML(activo.nombre)}" draggable="false"`);
}

// ---------- Lo que se ve: aplicar cada suceso ----------

function aplicarSuceso(suceso) {
  const vista = abierto.vista;
  const lado = suceso.lado && vista[suceso.lado];
  const activo = lado ? activoDelSuceso(lado, suceso) : null;
  switch (suceso.tipo) {
    case "cambio":
      lado.activos[Number.isInteger(suceso.slot) ? suceso.slot : 0] = {
        nombre: suceso.nombre, especie: suceso.especie, nivel: suceso.nivel, genero: suceso.genero, shiny: suceso.shiny,
        ps: suceso.ps, psMax: suceso.psMax, estado: suceso.estado, cambios: {}, debilitado: false,
        posicion: abierto.combate.posicionDe(suceso.lado, suceso.nombre), tera: suceso.tera ? suceso.tera.toLowerCase() : ""
      };
      lado.vistos[suceso.nombre] = { ps: suceso.ps, psMax: suceso.psMax, estado: suceso.estado, debilitado: false };
      break;
    case "ps":
      if (activo) Object.assign(activo, { ps: suceso.ps, psMax: suceso.psMax || activo.psMax, estado: suceso.estado });
      if (lado.vistos[suceso.nombre]) Object.assign(lado.vistos[suceso.nombre], { ps: suceso.ps, estado: suceso.estado });
      break;
    case "debilitado":
      if (activo) Object.assign(activo, { ps: 0, debilitado: true });
      if (lado.vistos[suceso.nombre]) Object.assign(lado.vistos[suceso.nombre], { ps: 0, debilitado: true });
      break;
    case "estado":
      if (activo) activo.estado = suceso.estado;
      if (lado.vistos[suceso.nombre]) lado.vistos[suceso.nombre].estado = suceso.estado;
      break;
    case "cambios":
      aplicarCambios(suceso);
      break;
    case "forma":
      if (activo) activo.especie = suceso.especie;
      break;
    // En los dobles, uno se pasa al otro sitio de su lado (y el que estaba allí, al suyo)
    case "sitio": {
      const desde = activo ? lado.activos.indexOf(activo) : -1;
      const hasta = suceso.destino;
      if (desde >= 0 && hasta !== desde && hasta >= 0 && hasta < 3) [lado.activos[desde], lado.activos[hasta]] = [lado.activos[hasta] || null, lado.activos[desde]];
      break;
    }
    case "transforma": {
      const objetivo = suceso.objetivo && activoDelSuceso(vista[suceso.objetivo.lado], suceso.objetivo);
      if (activo && objetivo) {
        activo.transformado = formaDe(objetivo, suceso.objetivo.lado);
        activo.especieTransformado = objetivo.especie;
        activo.cambios = { ...objetivo.cambios };
        // Hasta que se retire es una copia del otro (habilidad, ataques, estadísticas): su bocadillo lo enseña
        activo.transformadoDe = { lado: suceso.objetivo.lado, posicion: objetivo.posicion };
        activo.usosTransformado = {};
      }
      break;
    }
    case "mega":
      if (suceso.usa) lado.usados.add(suceso.usa);
      break;
    case "tera":
      lado.usados.add("tera");
      if (activo) activo.tera = suceso.tera;
      break;
    case "zeta":
      lado.usados.add("zeta");
      break;
    case "dinamax":
      if (suceso.activo) lado.usados.add("dinamax");
      if (activo) activo.dinamax = suceso.activo;
      break;
    case "ataque": {
      // Transformado, usa los ataques copiados: no son suyos (no se apuntan como «vistos»)
      if (activo && activo.transformadoDe) {
        activo.usosTransformado[suceso.ataque] = (activo.usosTransformado[suceso.ataque] || 0) + (suceso.gastaPP === false ? 0 : 1);
        break;
      }
      const ataques = conocidoDe(suceso.lado, suceso.nombre).ataques;
      ataques.set(suceso.ataque, (ataques.get(suceso.ataque) || 0) + (suceso.gastaPP === false ? 0 : 1));
      break;
    }
    case "revela": {
      const conocido = conocidoDe(suceso.lado, suceso.nombre);
      if (suceso.habilidad) conocido.habilidad = suceso.habilidad;
      if ("objeto" in suceso) conocido.objeto = suceso.objeto;
      break;
    }
    case "lado":
      if (suceso.cambiarLados) [vista.p1.condiciones, vista.p2.condiciones] = [vista.p2.condiciones, vista.p1.condiciones];
      else if (suceso.activo) lado.condiciones[suceso.efecto] = (lado.condiciones[suceso.efecto] || 0) + 1;
      else delete lado.condiciones[suceso.efecto];
      break;
    case "campo":
      if (suceso.activo) {
        // Solo un campo (eléctrico, de hierba...) a la vez
        if (suceso.efecto.endsWith("terrain")) for (const efecto of [...vista.campo]) if (efecto.endsWith("terrain")) vista.campo.delete(efecto);
        vista.campo.add(suceso.efecto);
      } else vista.campo.delete(suceso.efecto);
      break;
    case "clima":
      vista.clima = suceso.clima;
      break;
    case "turno":
      vista.turno = suceso.n;
      abierto.registro.push({ turno: suceso.n });
      break;
    case "fin":
      vista.ganador = suceso.ganador;
      break;
    default:
      break;
  }
  if (suceso.texto) abierto.registro.push({ texto: suceso.texto, aviso: suceso.aviso, marcas: suceso.marcas });
}

function aplicarCambios(suceso) {
  const vista = abierto.vista;
  const activoDe = (p) => (p && vista[p.lado] ? activoDelSuceso(vista[p.lado], p) : null);
  if (suceso.intercambio) {
    const a = activoDe(suceso.intercambio.a);
    const b = activoDe(suceso.intercambio.b);
    if (!a || !b) return;
    const stats = suceso.intercambio.stats.length ? suceso.intercambio.stats : ["atk", "def", "spa", "spd", "spe", "accuracy", "evasion"];
    for (const stat of stats) [a.cambios[stat], b.cambios[stat]] = [b.cambios[stat] || 0, a.cambios[stat] || 0];
    return;
  }
  if (suceso.copia) {
    const a = activoDe(suceso.copia.a);
    const de = activoDe(suceso.copia.de);
    if (a && de) a.cambios = { ...de.cambios };
    return;
  }
  if (suceso.limpiar) {
    const cuales = suceso.todos ? [...vista.p1.activos, ...vista.p2.activos] : [activoDe(suceso)];
    for (const activo of cuales) if (activo) activo.cambios = {};
    return;
  }
  const activo = activoDe(suceso);
  if (!activo) return;
  const cambios = activo.cambios;
  if (suceso.invertir) for (const stat of Object.keys(cambios)) cambios[stat] = -cambios[stat];
  else if (suceso.quitarNegativos) for (const stat of Object.keys(cambios)) cambios[stat] = Math.max(0, cambios[stat]);
  else if (suceso.quitarPositivos) for (const stat of Object.keys(cambios)) cambios[stat] = Math.min(0, cambios[stat]);
  else {
    const antes = cambios[suceso.stat] || 0;
    const ahora = "fijo" in suceso ? suceso.fijo : antes + suceso.cuanto;
    cambios[suceso.stat] = Math.max(-6, Math.min(6, ahora));
  }
}

// ---------- Pintar el combate ----------

function claseBarra(parte) {
  return parte > 0.5 ? "alto" : parte > 0.2 ? "medio" : "bajo";
}

function chipEstado(estado) {
  const datos = abierto.modulos.ESTADOS[estado];
  return datos ? `<span class="lucha-chip-estado estado-${estado}" title="${escaparHTML(datos.largo)}">${escaparHTML(datos.corto)}</span>` : "";
}

function chipTera(tipo) {
  return tipo ? `<span class="lucha-chip-tera" style="--c: ${coloresTipo[tipo] || "#7fd8ff"}" title="${escaparHTML(t("Teracristalizado: tipo {tipo}", { tipo: tiposEs[tipo] || tipo }))}">${iconoTipo(tipo)} Tera</span>` : "";
}

function textoPS(lado, ps, psMax) {
  return lado === abierto.lado ? `${Math.round(ps)}/${psMax}` : `${Math.round(psMax ? (ps / psMax) * 100 : 0)} %`;
}

// La ficha de un lado se pinta entera solo al salir otro Pokémon; lo demás se cambia dentro, para
// que la barra de PS pueda bajar poco a poco.
function fichaVacia(clave) {
  const lado = ladoDeSitio(clave);
  const activo = activoEn(clave);
  const genero = activo.genero ? `<span class="lucha-genero ${activo.genero === "F" ? "hembra" : "macho"}">${icono(activo.genero === "F" ? "hembra" : "macho")}</span>` : "";
  return `
    <div class="lucha-ficha ${lado === abierto.lado ? "mia" : "suya"}" data-bocadillo="pokemon:${clave}">
      ${retratoDe(lado, activo.posicion)}
      <div class="lucha-ficha-datos">
        <div class="lucha-ficha-nombre"><strong>${escaparHTML(activo.nombre)}</strong>${genero}<small>${t("Nv.")} ${activo.nivel}</small><span class="lucha-ficha-estado"></span></div>
        <span class="lucha-ps"><span></span></span>
        <div class="lucha-ficha-pie"><span class="lucha-ps-texto"></span><span class="lucha-ficha-cambios"></span></div>
      </div>
    </div>`;
}

// Pone la barra y el número de PS. Con «animar», bajan (o suben) poco a poco; devuelve cuánto tarda.
function ponerPS(clave, animar) {
  const hueco = vistaCombate.querySelector(`.lucha-ficha-hueco[data-sitio="${clave}"]`);
  const ficha = hueco && hueco.querySelector(".lucha-ficha");
  const lado = ladoDeSitio(clave);
  const activo = activoEn(clave);
  if (!ficha || !activo) return 0;
  const barra = ficha.querySelector(".lucha-ps");
  const relleno = barra.querySelector("span");
  const texto = ficha.querySelector(".lucha-ps-texto");
  const psMax = activo.psMax || 1;
  const destino = activo.ps;
  const desde = ficha.dataset.ps === undefined ? destino : Number(ficha.dataset.ps);
  ficha.dataset.ps = String(destino);
  cancelAnimationFrame(Number(ficha.dataset.cuadro || 0));

  if (!animar || desde === destino || matchMedia("(prefers-reduced-motion: reduce)").matches) {
    relleno.style.transition = "none";
    relleno.style.width = `${(Math.max(0, destino) / psMax) * 100}%`;
    barra.className = `lucha-ps ${claseBarra(destino / psMax)}`;
    texto.textContent = textoPS(lado, destino, activo.psMax);
    return 0;
  }
  // Más tiempo cuanto más cambia: de 0,5 s (un rasguño) a 1,6 s (de lleno a vacío)
  const duracion = 500 + 1100 * Math.min(1, Math.abs(destino - desde) / psMax);
  const inicio = performance.now();
  const paso = (ahora) => {
    const t = Math.min(1, (ahora - inicio) / duracion);
    const valor = desde + (destino - desde) * t;
    relleno.style.transition = "none";
    relleno.style.width = `${(Math.max(0, valor) / psMax) * 100}%`;
    barra.className = `lucha-ps ${claseBarra(valor / psMax)}`;
    texto.textContent = textoPS(lado, valor, activo.psMax);
    if (t < 1) ficha.dataset.cuadro = String(requestAnimationFrame(paso));
  };
  ficha.dataset.cuadro = String(requestAnimationFrame(paso));
  return duracion;
}

function pintarFicha(clave) {
  const hueco = vistaCombate.querySelector(`.lucha-ficha-hueco[data-sitio="${clave}"]`);
  if (!hueco) return;
  const activo = activoEn(clave);
  const quien = activo ? `${activo.nombre}|${activo.posicion}` : "";
  if (hueco.dataset.clave !== quien) {
    hueco.dataset.clave = quien;
    hueco.innerHTML = activo ? fichaVacia(clave) : "";
  }
  if (!activo) return;
  const ficha = hueco.querySelector(".lucha-ficha");
  ficha.classList.toggle("debilitado", activo.debilitado);
  ficha.querySelector(".lucha-ficha-estado").innerHTML = chipEstado(activo.estado) + chipTera(activo.tera);
  ficha.querySelector(".lucha-ficha-cambios").innerHTML = Object.entries(activo.cambios)
    .filter(([, valor]) => valor)
    .map(([stat, valor]) => `<span class="lucha-chip-cambio ${valor > 0 ? "sube" : "baja"}">${escaparHTML(abierto.modulos.ESTADISTICAS_CORTAS[stat] || stat)} ${valor > 0 ? "+" : ""}${valor}</span>`)
    .join("");
  if (ficha.dataset.ps === undefined || !abierto.animandoPS) ponerPS(clave, false);
}

// Lo que hay en el lado de cada uno: púas, rocas, telaraña, pantallas, viento afín...
const TRAMPAS = ["spikes", "toxicspikes", "stealthrock", "stickyweb", "gmaxsteelsurge"];
const COLORES_PANTALLA = { reflect: "#ff8ad8", lightscreen: "#ffe066", auroraveil: "#7ff0ff", safeguard: "#7be495", mist: "#ffffff", luckychant: "#ffd166" };

// El color del escudo de cada ataque que protege
const COLORES_ESCUDO = {
  protect: "#7fe0ff", detect: "#ffe066", kingsshield: "#d7dce8", spikyshield: "#7bd36b", banefulbunker: "#b35ad6",
  obstruct: "#6a5a7a", silktrap: "#e8e0c0", maxguard: "#ff6b8a", burningbulwark: "#ff8a3d"
};

function pintarTrampas(lado) {
  const capa = vistaCombate.querySelector(`.lucha-lado[data-lado="${lado}"] .lucha-trampas`);
  if (!capa) return;
  const condiciones = abierto.vista[lado].condiciones;
  const piezas = [];
  const puas = (cuantas, clase) => {
    for (let i = 0; i < cuantas; i++) piezas.push(`<span class="lucha-pua ${clase}" style="--i: ${i}; --n: ${cuantas}; --fila: ${i % 2}"></span>`);
  };
  if (condiciones.spikes) puas(Math.min(3, condiciones.spikes) * 3, "puas");
  if (condiciones.toxicspikes) puas(Math.min(2, condiciones.toxicspikes) * 3, "toxicas");
  if (condiciones.stealthrock || condiciones.gmaxsteelsurge) {
    for (let i = 0; i < 4; i++) piezas.push(`<span class="lucha-roca ${condiciones.gmaxsteelsurge ? "acero" : ""}" style="--i: ${i}; --fila: ${i % 2}"></span>`);
  }
  if (condiciones.stickyweb) piezas.push(`<span class="lucha-telarana"></span>`);
  for (const [pantalla, color] of Object.entries(COLORES_PANTALLA)) {
    if (condiciones[pantalla]) piezas.push(`<span class="lucha-pantalla pantalla-${pantalla}" style="--c: ${color}; --trama: url('${abierto.modulos.urlTrama(color)}')"></span>`);
  }
  if (condiciones.tailwind) piezas.push(`<span class="lucha-viento"></span><span class="lucha-viento otra"></span>`);
  const clave = JSON.stringify(condiciones);
  if (capa.dataset.clave === clave) return;
  capa.dataset.clave = clave;
  capa.innerHTML = piezas.join("");
  // Y su nombre en una chapita bajo la ficha, para saber qué es cada cosa
  const nombres = Object.entries(condiciones).map(([efecto, n]) => {
    const ataque = dex().moves.get(efecto);
    const nombreEfecto = abierto.modulos.nombreAtaque(ataque.exists ? ataque.name : efecto);
    return `<span class="lucha-chip-lado ${TRAMPAS.includes(efecto) ? "trampa" : ""}">${escaparHTML(nombreEfecto)}${n > 1 && TRAMPAS.includes(efecto) ? ` ×${n}` : ""}</span>`;
  });
  vistaCombate.querySelector(`.lucha-lado[data-lado="${lado}"] .lucha-condiciones`).innerHTML = nombres.join("");
}

// ---------- La vista previa, en el campo ----------
//
// Antes de que salga nadie (con vista previa): los seis de cada uno en el campo, más pequeños y frente a
// frente. Los del rival, de cara, en fila junto a su plataforma; los tuyos, de espaldas, abajo. Cada uno
// con su bocadillo. Se quitan en cuanto sale el primero.
function pintarPrevia() {
  const capa = vistaCombate.querySelector(".lucha-previa-campo");
  if (!capa) return;
  const vista = abierto.vista;
  const toca = abierto.lucha.vistaPrevia !== false && !vista.p1.activos.some(Boolean) && !vista.p2.activos.some(Boolean) && !vista.turno;
  if (!toca) {
    if (capa.innerHTML) capa.innerHTML = "";
    return;
  }
  if (capa.innerHTML) return;
  const filas = [[otroLado(abierto.lado), "suyo"], [abierto.lado, "mio"]];
  capa.innerHTML = filas.map(([lado, clase]) => {
    const sets = abierto.combate.sets[lado];
    return sets.map((set, i) => {
      const especie = dex().species.get(set.species);
      const cara = carasDe(lado)[set.posicion] || {};
      const idForma = cara.id === especie.num ? cara.idForma : null;
      const urls = urlsSprite({ num: especie.num, idForma, shiny: Boolean(cara.shiny), espalda: lado === abierto.lado, sd: especie.spriteid || "" });
      // El rival, repartido por la mitad derecha a la altura de su plataforma; tú, por la izquierda, abajo.
      // En zigzag (uno más atrás, otro más delante) para que se vean todos.
      const x = clase === "suyo" ? 0.5 + ((i + 0.5) * 0.46) / sets.length : 0.03 + ((i + 0.5) * 0.52) / sets.length;
      const y = clase === "suyo" ? 0.53 - (i % 2) * 0.05 : 0.95 - (i % 2) * 0.07;
      return `<span class="lucha-previa-sprite ${clase}" data-bocadillo="hueco:${lado}:${set.posicion}"
        style="left: ${(x * 100).toFixed(2)}%; top: ${(y * 100).toFixed(2)}%; z-index: ${Math.round(y * 100)}; animation-delay: ${i * 80}ms">${
          imagenConRespaldo(urls, `alt="${escaparHTML(especie.name)}" draggable="false"`)
        }</span>`;
    }).join("");
  }).join("");
}

function pintarCampo({ sprites = false } = {}) {
  if (!abierto) return;
  for (const lado of ["p1", "p2"]) {
    for (const clave of sitiosDe(lado)) {
      pintarFicha(clave);
      spriteDe(clave, sprites);
    }
    pintarTrampas(lado);
  }
  pintarEquipos();
  pintarPrevia();
  const arena = vistaCombate.querySelector(".lucha-arena");
  arena.dataset.clima = abierto.vista.clima || "";
  arena.dataset.campo = [...abierto.vista.campo].join(" ");
  const clima = abierto.modulos.NOMBRE_CLIMA[abierto.vista.clima];
  const nombresCampo = [...abierto.vista.campo].map((efecto) => abierto.modulos.nombreAtaque(dex().moves.get(efecto).name || efecto));
  const etiqueta = vistaCombate.querySelector(".lucha-clima");
  const textoClima = [clima, ...nombresCampo].filter(Boolean).join(" · ");
  etiqueta.hidden = !textoClima;
  etiqueta.textContent = textoClima;
  vistaCombate.querySelector(".lucha-turno").textContent = abierto.vista.turno ? t("Turno {n}", { n: abierto.vista.turno }) : t("Antes de empezar");
}

// Una frase con sus marcas (js/lucha/textos.js) resaltadas: cada ataque del color de su tipo, las
// habilidades y los objetos con su propio estilo, y los Pokémon de cada lado en su color
function resaltar(texto, marcas = []) {
  const trozos = [];
  for (const marca of marcas) {
    // La primera vez que sale y que no pisa a otra marca
    let desde = 0;
    for (;;) {
      const i = texto.indexOf(marca.texto, desde);
      if (i < 0) break;
      const fin = i + marca.texto.length;
      if (!trozos.some((trozo) => i < trozo.fin && fin > trozo.i)) {
        trozos.push({ i, fin, marca });
        break;
      }
      desde = fin;
    }
  }
  trozos.sort((uno, otro) => uno.i - otro.i);
  let html = "";
  let hecho = 0;
  for (const { i, fin, marca } of trozos) {
    html += escaparHTML(texto.slice(hecho, i));
    const contenido = escaparHTML(texto.slice(i, fin));
    if (marca.clase === "ataque") {
      const ataque = dex().moves.get(marca.en);
      const tipo = ataque.exists ? ataque.type.toLowerCase() : "normal";
      html += `<span class="lucha-r-ataque" style="--c: ${coloresTipo[tipo] || "#888"}">${contenido}</span>`;
    } else {
      html += `<span class="lucha-r-${marca.clase}">${contenido}</span>`;
    }
    hecho = fin;
  }
  return html + escaparHTML(texto.slice(hecho));
}

function pintarRegistro() {
  const lista = vistaCombate.querySelector(".lucha-registro-lista");
  const enRepeticion = Boolean(abierto.repeticion);
  lista.innerHTML = abierto.registro
    .map((linea) => (linea.turno
      ? `<li class="turno">${enRepeticion
        ? `<button type="button" class="lucha-ir-turno" data-turno="${linea.turno}" title="${t("Ver este turno otra vez")}">${t("Turno {n}", { n: linea.turno })}</button>`
        : t("Turno {n}", { n: linea.turno })}</li>`
      : `<li class="${linea.aviso ? "lucha-linea-habilidad" : ""}">${resaltar(linea.texto, linea.marcas)}</li>`))
    .join("");
  lista.scrollTop = lista.scrollHeight;
}

function ponerMensaje(texto, marcas) {
  const caja = vistaCombate.querySelector(".lucha-mensaje");
  if (caja) caja.innerHTML = texto ? resaltar(texto, marcas) : "";
}

// ---------- Animaciones y sonidos de cada suceso ----------

const COLOR_ESTADO = { brn: "#ff7a3d", par: "#f5d33b", slp: "#a0a6c8", frz: "#8fe0f5", psn: "#b45ad1", tox: "#8f2fb0" };

function animar(clave, clase) {
  const caja = vistaCombate.querySelector(`.lucha-sprite[data-lado="${clave}"]`);
  if (!caja) return;
  caja.classList.remove(clase);
  void caja.offsetWidth; // para que vuelva a empezar si ya la tenía
  caja.classList.add(clase);
}

// Adónde va un ataque (claves de sitio). En los dobles, los que dan a varios van a todos los del otro lado.
function objetivosDelAtaque(suceso) {
  const otro = otroLado(suceso.lado);
  if (!abierto.dobles) return [suceso.objetivo || otro];
  if (suceso.varios) {
    const vivos = sitiosDe(otro).filter(vivoEn);
    if (vivos.length) return vivos;
  }
  if (suceso.objetivo) return [sitio(suceso.objetivo, suceso.objetivoSlot || 0)];
  return [sitiosDe(otro).find(vivoEn) || sitio(otro, 0)];
}

// Pinta y anima un suceso ya aplicado. antes: los PS que tenía (para el número que flota).
async function animarSuceso(suceso, antes) {
  const { efectos, modulos } = abierto;
  const { sonidos, grito } = modulos;
  if (suceso.texto) ponerMensaje(suceso.texto, suceso.marcas);
  const lado = suceso.lado;
  // donde: la clave de su sitio («p1»; en los dobles, «p1a» o «p1b»)
  const donde = sitioDeSuceso(suceso);
  const activo = lado ? activoDelSuceso(abierto.vista[lado], suceso) : null;

  // Protección y su familia: un escudo en pixel art, del color del ataque que lo ha puesto
  if (suceso.proteccion && lado) {
    const ultimo = modulos.idEfecto((abierto.ultimoAtaque || {})[donde] || "");
    const color = COLORES_ESCUDO[ultimo] || COLORES_ESCUDO[suceso.proteccion] || COLORES_ESCUDO.protect;
    efectos.escudo(donde, modulos.urlEscudo(color));
    sonidos.brillo();
    return esperar(950);
  }

  switch (suceso.tipo) {
    case "cambio": {
      pintarCampo();
      animar(donde, "sale");
      if (activo) grito(aspectoDe(activo, lado).num);
      return esperar(700);
    }
    case "sitio":
      pintarCampo();
      animar(donde, "sale");
      return esperar(suceso.texto ? 700 : 300);
    case "ataque": {
      abierto.fuerza = "normal";
      abierto.ultimoAtaque = { ...(abierto.ultimoAtaque || {}), [donde]: suceso.ataque };
      const ataque = dex().moves.get(suceso.ataque);
      const tipo = (ataque.type || "Normal").toLowerCase();
      efectos.rotulo(modulos.nombreAtaque(suceso.ataque), tipo);
      const aSiMismo = ["self", "allySide", "allies", "adjacentAllyOrSelf", "adjacentAlly"].includes(ataque.target);
      const contacto = Boolean(ataque.flags && ataque.flags.contact);
      if (ataque.category === "Physical" && contacto && !aSiMismo) animar(donde, "ataca");
      await esperar(250);
      // A uno o, en los dobles, a los dos del otro lado a la vez (Terremoto, Surf...)
      const objetivos = objetivosDelAtaque(suceso);
      await Promise.all(objetivos.map((objetivo) => efectos.ataque({ lado: donde, objetivo, tipo, categoria: ataque.category, contacto, aSiMismo })));
      return esperar(150);
    }
    case "eficacia":
      abierto.fuerza = suceso.valor > 1 ? "muy" : suceso.valor > 0 ? "poco" : "nada";
      if (suceso.valor === 0 && lado) efectos.numero(donde, t("Sin efecto"), "nada");
      return esperar(650);
    case "critico":
      abierto.fuerza = "critico";
      if (lado) efectos.numero(donde, t("¡Crítico!"), "critico");
      return esperar(600);
    case "ps": {
      abierto.animandoPS = true;
      pintarFicha(donde);
      const psMax = (activo && activo.psMax) || 1;
      const cambio = antes == null ? 0 : suceso.ps - antes;
      if (cambio < 0) {
        efectos.golpe(donde, suceso.danio && !suceso.texto ? abierto.fuerza || "normal" : "poco");
        animar(donde, "golpeado");
        efectos.numero(donde, `−${Math.max(1, Math.round((-cambio / psMax) * 100))} %`, "danio");
      } else if (cambio > 0) {
        sonidos.cura();
        efectos.aura(donde, "#7be495", { anillos: 2 });
        efectos.numero(donde, `+${Math.max(1, Math.round((cambio / psMax) * 100))} %`, "cura");
      }
      abierto.fuerza = "normal";
      const duracion = ponerPS(donde, true);
      await esperar(Math.max(duracion, suceso.texto ? 850 : 350));
      abierto.animandoPS = false;
      return undefined;
    }
    case "debilitado":
      if (activo) grito(aspectoDe(activo, lado).num, { grave: true });
      sonidos.debilitado();
      pintarCampo();
      return esperar(900);
    case "estado":
      pintarFicha(donde);
      if (suceso.estado) {
        sonidos.estado();
        efectos.aura(donde, COLOR_ESTADO[suceso.estado] || "#ffffff", { anillos: 2, sube: false });
      } else sonidos.cura();
      return esperar(800);
    case "cambios": {
      for (const clave of [...sitiosDe("p1"), ...sitiosDe("p2")]) pintarFicha(clave);
      const sube = suceso.cuanto > 0 || suceso.intercambio || suceso.copia || suceso.quitarNegativos;
      if (suceso.cuanto || suceso.intercambio || suceso.copia || suceso.invertir || suceso.quitarNegativos || suceso.quitarPositivos) {
        if (sube) sonidos.sube();
        else sonidos.baja();
        const quien = donde || (suceso.intercambio && sitioDeSuceso(suceso.intercambio.a)) || (suceso.copia && sitioDeSuceso(suceso.copia.a));
        if (quien) efectos.flechas(quien, sube, modulos.urlFlecha(sube));
      }
      return esperar(suceso.texto ? 850 : 200);
    }
    case "forma":
      sonidos.transformacion();
      pintarCampo();
      animar(donde, "sale");
      return esperar(400);
    case "mega":
    case "zeta":
      efectos.destello(donde, suceso.tipo === "zeta" ? "#ffe066" : "#ffffff");
      sonidos.brillo();
      return esperar(900);
    case "tera": {
      const color = coloresTipo[suceso.tera] || "#7fd8ff";
      sonidos.transformacion();
      efectos.destello(donde, color);
      efectos.cristales(donde, color);
      pintarCampo();
      return esperar(1100);
    }
    case "dinamax":
      sonidos.transformacion();
      if (suceso.activo) efectos.destello(donde, "#ff4f6d");
      pintarCampo();
      return esperar(900);
    case "transforma":
      sonidos.transformacion();
      efectos.destello(donde, "#d9b3ff");
      pintarCampo();
      animar(donde, "sale");
      return esperar(900);
    case "lado":
      sonidos.brillo();
      pintarCampo();
      return esperar(900);
    case "campo":
    case "clima":
      sonidos.brillo();
      pintarCampo();
      return esperar(suceso.texto ? 900 : 300);
    case "turno":
      pintarCampo();
      return esperar(250);
    case "fin": {
      const ganoYo = suceso.ganador === abierto.lado;
      if (ganoYo) sonidos.victoria();
      else if (suceso.ganador) sonidos.derrota();
      return esperar(400);
    }
    case "revela":
      return undefined;
    default:
      return suceso.texto ? esperar(850) : undefined;
  }
}

// Va sacando los sucesos de la cola, de uno en uno, con su animación. Al acabar, los botones.
async function reproducir() {
  if (abierto.reproduciendo) return;
  abierto.reproduciendo = true;
  const yoMismo = abierto;
  pintarAcciones();
  while (yoMismo === abierto && abierto.cola.length) {
    const suceso = abierto.cola.shift();
    const previo = suceso.tipo === "ps" && suceso.lado ? activoDelSuceso(abierto.vista[suceso.lado], suceso) : null;
    const antes = previo ? previo.ps : null;
    aplicarSuceso(suceso);
    if (abierto.rapido) continue;
    await animarSuceso(suceso, antes);
    if (yoMismo !== abierto) return;
    if (suceso.texto || suceso.tipo === "turno") pintarRegistro();
  }
  if (yoMismo !== abierto) return;
  abierto.reproduciendo = false;
  abierto.rapido = false;
  pintarCampo();
  pintarRegistro();
  pintarAcciones();
  // Ya se ha visto todo: empieza a correr el tiempo del turno (si va con tiempo y no lo ha puesto ya el otro)
  if (!abierto.espectador && !abierto.repeticion && abierto.lucha.estado === "jugando" && !abierto.combate.terminado && !abierto.perdioPorTiempo) {
    ponerReloj(abierto.id, abierto.combate.decisiones).catch((error) => console.error("No se ha podido poner el reloj", error));
  }
  // Repetición en marcha: el turno siguiente, después de una pausa
  const repeticion = abierto.repeticion;
  if (repeticion && repeticion.auto) {
    if (repeticion.actual >= repeticion.segmentos.length) {
      repeticion.auto = false;
      pintarAcciones();
    } else {
      setTimeout(() => {
        if (abierto === yoMismo && repeticion.auto && !abierto.reproduciendo) irATurno(repeticion.actual + 1, { animar: true });
      }, 600);
    }
  }
}

// ---------- Repetición (con el combate ya terminado) ----------
//
// Los sucesos se parten por turnos: el primer trozo es lo de antes del turno 1 (salen los primeros) y
// cada uno de los demás empieza con su «Turno N». «actual» es cuántos trozos están ya aplicados:
// ir atrás o saltar a uno vuelve a empezar desde cero y aplica de golpe hasta ahí; ir adelante anima
// el trozo siguiente.

// Se prepara con el combate ya entero; si la historia ha crecido desde entonces (al abrir uno terminado,
// los turnos llegan después), se vuelve a partir.
function prepararRepeticion() {
  if (abierto.repeticion && abierto.repeticion.largo === abierto.historia.length) return abierto.repeticion;
  const segmentos = [[]];
  for (const suceso of abierto.historia) {
    if (suceso.tipo === "turno") segmentos.push([suceso]);
    else segmentos[segmentos.length - 1].push(suceso);
  }
  abierto.repeticion = { segmentos, actual: segmentos.length, auto: false, largo: abierto.historia.length };
  pintarRegistro();
  return abierto.repeticion;
}

// controles: false mientras se arrastra la barra (repintarla la soltaría de la mano)
function irATurno(destino, { animar = false, controles = true } = {}) {
  const repeticion = abierto.repeticion;
  if (!repeticion) return;
  const total = repeticion.segmentos.length;
  destino = Math.max(0, Math.min(total, destino));
  // Lo que se estuviera animando se deja: se vuelve a pintar todo desde cero
  abierto.cola = [];
  abierto.vista = nuevaVista();
  abierto.registro = [];
  const hasta = animar ? destino - 1 : destino;
  for (const segmento of repeticion.segmentos.slice(0, hasta)) for (const suceso of segmento) aplicarSuceso(suceso);
  repeticion.actual = destino;
  abierto.animandoPS = false;
  ponerMensaje("");
  pintarCampo({ sprites: true });
  pintarRegistro();
  if (animar && destino > 0) {
    abierto.rapido = false;
    abierto.cola.push(...repeticion.segmentos[destino - 1]);
    reproducir();
  }
  if (controles) pintarAcciones();
  else {
    const texto = vistaCombate.querySelector(".lucha-rep-turno");
    if (texto) texto.textContent = textoTurnoRepeticion(repeticion);
  }
}

function textoTurnoRepeticion(repeticion) {
  const turnos = repeticion.segmentos.length - 1;
  const actual = repeticion.actual === 0 ? 0 : repeticion.actual - 1;
  return actual === 0 ? t("repeticion|Inicio") : t("Turno {n} de {total}", { n: actual, total: turnos });
}

function controlesRepeticion() {
  const repeticion = prepararRepeticion();
  const total = repeticion.segmentos.length;
  const boton = (accion, icono2, titulo, desactivado = false) =>
    `<button type="button" class="boton-gris lucha-rep-boton" data-rep="${accion}" title="${titulo}" ${desactivado ? "disabled" : ""}>${icono(icono2)}</button>`;
  return `
    <div class="lucha-repeticion">
      <span class="etiqueta-campo">${t("Repetición")}</span>
      <div class="lucha-rep-fila">
        ${boton("inicio", "principio", t("Al principio"), repeticion.actual === 0)}
        ${boton("atras", "atras", t("Turno anterior"), repeticion.actual === 0)}
        ${boton("auto", repeticion.auto ? "pausa" : "reanudar", repeticion.auto ? t("Pausa") : t("Reproducir"))}
        ${boton("adelante", "adelante", t("Turno siguiente"), repeticion.actual >= total)}
        ${boton("final", "final", t("Al final"), repeticion.actual >= total)}
        <input type="range" class="lucha-rep-barra" min="0" max="${total}" value="${repeticion.actual}" aria-label="${t("Turno")}">
        <span class="lucha-rep-turno">${textoTurnoRepeticion(repeticion)}</span>
      </div>
    </div>`;
}

function encolar(sucesos) {
  abierto.cola.push(...sucesos);
  abierto.historia.push(...sucesos);
}

// ---------- Avanzar con las elecciones que han llegado ----------

function turnoActual() {
  return abierto.turnos[abierto.combate.decisiones] || {};
}

// Mete en el motor todas las decisiones completas que haya y pone en la cola lo que pasa
async function avanzar() {
  if (abierto.avanzando) {
    abierto.otraVez = true;
    return;
  }
  abierto.avanzando = true;
  const yoMismo = abierto;
  try {
    do {
      abierto.otraVez = false;
      for (;;) {
        if (abierto.perdioPorTiempo) break;
        const necesitan = abierto.combate.necesitan();
        if (!necesitan.length) break;
        if (abierto.lucha.practica) elegirLaMaquina(necesitan);
        const turno = turnoActual();
        // Ya ha elegido (o se le ha acabado el tiempo y elige el motor)
        if (!necesitan.every((lado) => turno[`e${numeroDe(lado)}`] || turno[`t${numeroDe(lado)}`])) break;
        // Elegían los dos a la vez: cada elección tiene que casar con su sello
        if (necesitan.length === 2) {
          for (const lado of necesitan) {
            const n = numeroDe(lado);
            if (turno[`t${n}`]) continue;
            if (turno[`s${n}`] && (await sello(turno[`e${n}`])) !== turno[`s${n}`]) {
              if (yoMismo !== abierto) return;
              abierto.trampa = lado;
              pintarAcciones();
              return;
            }
          }
          if (yoMismo !== abierto) return;
        }
        // Sin tiempo: se dice en el registro y se cuenta (a la MAX_SIN_TIEMPO.ª seguida, pierde)
        let pierde = "";
        for (const lado of necesitan) {
          if (!turno[`t${numeroDe(lado)}`]) {
            abierto.sinTiempo[lado] = 0;
            continue;
          }
          abierto.sinTiempo[lado]++;
          const quien = lado === abierto.lado
            ? t("Se te ha acabado el tiempo ({n} de {max}): se elige solo.", { n: abierto.sinTiempo[lado], max: MAX_SIN_TIEMPO })
            : t("A {nombre} se le ha acabado el tiempo ({n} de {max}): se elige solo.", { nombre: nombreEn(abierto.lucha, uidDe(lado)), n: abierto.sinTiempo[lado], max: MAX_SIN_TIEMPO });
          encolar([{ tipo: "sin-tiempo", aviso: true, texto: quien }]);
          if (abierto.sinTiempo[lado] >= MAX_SIN_TIEMPO) pierde = lado;
        }
        if (pierde) {
          abierto.perdioPorTiempo = pierde;
          break;
        }
        abierto.combate.aplicar(Object.fromEntries(necesitan.map((lado) => {
          const k = numeroDe(lado);
          return [lado, turno[`t${k}`] ? "default" : sinSal(turno[`e${k}`])];
        })));
        encolar(abierto.lector.leer(abierto.combate.lineasNuevas()));
      }
      if (!abierto.espectador) await destaparSiToca();
      if (yoMismo !== abierto) return;
    } while (abierto.otraVez);
  } finally {
    if (yoMismo === abierto) abierto.avanzando = false;
  }
  if (yoMismo !== abierto) return;
  apuntarEsperaYFinal();
  if (abierto.primeraVez) {
    // Lo de antes de entrar, de golpe; se anima solo lo que llegue a partir de ahora
    abierto.primeraVez = false;
    abierto.rapido = true;
  }
  reproducir();
}

// En una práctica, la máquina elige cuando le toca: si elegíais los dos, después de ti (sin mirar qué has elegido)
function elegirLaMaquina(necesitan) {
  const { combate, lado, lucha } = abierto;
  const suyo = otroLado(lado);
  const turno = turnoActual();
  if (!necesitan.includes(suyo) || turno[`e${numeroDe(suyo)}`]) return;
  if (necesitan.includes(lado) && !turno[`e${numeroDe(lado)}`]) return;
  apuntarEnPractica(combate.decisiones, numeroDe(suyo), abierto.modulos.elegirPorMaquina(combate, suyo, lucha.dificultad));
  abierto.turnos = turnosDePractica();
}

// Mi elección sellada se destapa en cuanto está también el sello del otro
async function destaparSiToca() {
  const necesitan = abierto.combate.necesitan();
  if (necesitan.length !== 2) return;
  const turno = turnoActual();
  const mio = numeroDe(abierto.lado);
  const suyo = mio === 1 ? 2 : 1;
  if (!turno[`s${mio}`] || turno[`e${mio}`] || turno[`t${mio}`] || !(turno[`s${suyo}`] || turno[`t${suyo}`])) return;
  const pendiente = pendienteDe(abierto.id, abierto.combate.decisiones);
  if (!pendiente) {
    abierto.sinPendiente = true;
    return;
  }
  await apuntarEnTurno(abierto.id, abierto.combate.decisiones, `e${mio}`, pendiente);
}

// A quién le toca (para la lista y la campana) y, si ya ha acabado, apuntar el resultado
function apuntarEsperaYFinal() {
  const { combate, lucha, id } = abierto;
  if (lucha.estado !== "jugando" || abierto.espectador) return;
  if (lucha.practica) {
    if (combate.terminado) terminarPractica(combate.ganador ? uidDe(combate.ganador) : "empate");
    abierto.lucha = practicaPorId(id);
    return;
  }
  if (abierto.perdioPorTiempo) {
    if (abierto.finApuntado) return;
    abierto.finApuntado = true;
    const pierde = uidDe(abierto.perdioPorTiempo);
    const ganador = rivalDe(lucha, pierde);
    // Con apuesta, solo lo puede apuntar quien pierde (reglas): el otro espera
    if (lucha.apuesta && pierde !== yo()) return;
    terminarPorTiempo(id, pierde)
      .then((apuntado) => (apuntado && lucha.locke ? sumarVictoriaCombate(lucha.locke.id, lucha.locke.combate, ganador) : null))
      .catch((error) => console.error("No se ha podido apuntar el final de la lucha", error));
    return;
  }
  if (combate.terminado) {
    if (abierto.finApuntado) return;
    abierto.finApuntado = true;
    const ganador = combate.ganador ? uidDe(combate.ganador) : "empate";
    // Con apuesta, solo lo puede apuntar quien pierde (reglas): el otro espera a que lo vea
    if (lucha.apuesta && ganador === yo()) return;
    terminar(id, ganador)
      .then((apuntado) => {
        if (apuntado && lucha.locke && ganador !== "empate") return sumarVictoriaCombate(lucha.locke.id, lucha.locke.combate, ganador);
        return null;
      })
      .catch((error) => console.error("No se ha podido apuntar el final de la lucha", error));
    return;
  }
  const turno = turnoActual();
  const espera = combate.necesitan()
    .filter((lado) => !turno[`s${numeroDe(lado)}`] && !turno[`e${numeroDe(lado)}`] && !turno[`t${numeroDe(lado)}`])
    .map(uidDe);
  ponerEspera(id, espera).catch((error) => console.error("No se ha podido apuntar a quién le toca", error));
}

// ---------- Elegir ----------

async function elegir(eleccion) {
  if (!abierto || abierto.enviando || abierto.espectador) return;
  const { id, combate, lado } = abierto;
  // El motor tiene que aceptarla: si no, no se manda (antes se cambiaba en silencio por otra)
  if (!combate.valida(lado, eleccion)) {
    avisar(t("Esa elección no se puede hacer ahora."));
    abierto.especial = "";
    abierto.parcial = null;
    pintarAcciones();
    return;
  }
  const n = combate.decisiones;
  const mio = numeroDe(lado);
  if (abierto.lucha.practica) {
    abierto.especial = "";
    apuntarEnPractica(n, mio, eleccion);
    abierto.turnos = turnosDePractica();
    await avanzar();
    return;
  }
  if (turnoActual()[`t${mio}`]) return;
  const conSuSal = conSal(eleccion);
  abierto.enviando = true;
  abierto.especial = "";
  pintarAcciones();
  try {
    if (combate.necesitan().length === 2) {
      // A la vez que el otro: primero el sello; la elección, cuando esté también el suyo
      guardarPendiente(id, n, conSuSal);
      await apuntarEnTurno(id, n, `s${mio}`, await sello(conSuSal));
    } else {
      await apuntarEnTurno(id, n, `e${mio}`, conSuSal);
    }
  } catch (error) {
    console.error(error);
    if (abierto) abierto.parcial = null;
    avisar(t("No se ha podido mandar tu elección. Prueba de nuevo."));
  } finally {
    if (abierto && abierto.id === id) {
      abierto.enviando = false;
      pintarAcciones();
    }
  }
}

// Lo que he elegido, en palabras («move 2 terastallize» -> «Terremoto + Tera»), y el texto de su botón
// de cancelar. null si no se entiende (no debería pasar).
function textoEleccion(eleccion) {
  const peticion = abierto.combate.peticion(abierto.lado);
  if (!peticion) return null;
  // Dobles: «move 1 +2, switch 4», una por cada sitio
  const partes = eleccion.split(",").map((parte) => parte.trim());
  if (partes.length > 1) {
    const textos = partes.map((parte, slot) => (parte === "pass" ? "" : (textoParte(peticion, parte, slot) || {}).texto)).filter(Boolean);
    return textos.length ? { texto: textos.join(" · "), cancelar: t("Cancelar mi elección") } : null;
  }
  return textoParte(peticion, eleccion, 0);
}

// «move 2 +1 terastallize» -> { accion: "move", n: 1, objetivo: "+1", especial: "terastallize" }
function leerEleccion(eleccion) {
  const trozos = eleccion.trim().split(/\s+/);
  return {
    accion: trozos[0], numero: trozos[1] || "", n: Number(trozos[1]) - 1,
    objetivo: trozos.slice(2).find((trozo) => /^[+-]?\d$/.test(trozo)) || "",
    especial: trozos.slice(2).find((trozo) => /^[a-z]+$/.test(trozo)) || ""
  };
}

const nombreDeIdent = (ident) => String(ident || "").replace(/^p[12][a-c]?: /, "");

function textoParte(peticion, eleccion, slot) {
  const { accion, numero, n, objetivo, especial } = leerEleccion(eleccion);
  if (accion === "move") {
    const activa = (peticion.active || [])[slot] || {};
    const ataque = (activa.moves || [])[n];
    if (!ataque) return null;
    const zeta = especial === "zmove" ? (activa.canZMove || [])[n] : null;
    let nombre = abierto.modulos.nombreAtaque(zeta ? zeta.move : ataque.move);
    const extra = { mega: "Mega", ultra: t("Ultraexplosión"), dynamax: t("Dinamax"), terastallize: "Tera" }[especial];
    if (extra) nombre = `${nombre} + ${extra}`;
    // A quién: «+1» el primero del rival, «-2» tu segundo
    if (objetivo) {
      const lado = objetivo.startsWith("-") ? abierto.lado : otroLado(abierto.lado);
      const apuntado = abierto.vista[lado].activos[Math.abs(Number(objetivo)) - 1];
      if (apuntado) nombre = `${nombre} → ${apuntado.nombre}`;
    }
    return { texto: nombre, cancelar: t("Cancelar ataque") };
  }
  const nombrePokemon = (i) => nombreDeIdent((((peticion.side || {}).pokemon || [])[i] || {}).ident);
  if (accion === "switch") return { texto: t("cambiar a {nombre}", { nombre: nombrePokemon(n) }), cancelar: t("Cancelar cambio") };
  // «team 312456»: el primero es con quién empiezas (en los dobles, los dos primeros)
  if (accion === "team") {
    if (abierto.dobles && numero.length > 1) {
      return { texto: t("empezar con {nombre} y {otro}", { nombre: nombrePokemon(Number(numero[0]) - 1), otro: nombrePokemon(Number(numero[1]) - 1) }), cancelar: t("Cancelar mi elección") };
    }
    return { texto: t("empezar con {nombre}", { nombre: nombrePokemon(Number(numero[0]) - 1) }), cancelar: t("Cancelar mi elección") };
  }
  return null;
}

function botonAtaque(ataque, i, peticionActiva, slot = 0) {
  const motor = abierto.modulos;
  const datos = dex().moves.get(ataque.id);
  const tipo = (datos.type || "Normal").toLowerCase();
  const especial = abierto.especial;
  const zeta = especial === "zmove" ? (peticionActiva.canZMove || [])[i] : null;
  const desactivado = ataque.disabled || ataque.pp === 0 || (especial === "zmove" && !zeta);
  const nombreVisible = zeta ? zeta.move : ataque.move;
  const clase = datos.category === "Physical" ? t("Físico") : datos.category === "Special" ? t("Especial") : t("Estado");
  return `
    <button type="button" class="lucha-ataque" data-eleccion="move ${i + 1}" data-bocadillo="ataque:${i}:${slot}" style="--tipo: ${coloresTipo[tipo] || "#888"}" ${desactivado ? "disabled" : ""}>
      ${iconoTipo(tipo)}
      <strong>${escaparHTML(motor.nombreAtaque(nombreVisible))}</strong>
      <small>${escaparHTML(tiposEs[tipo] || tipo)} · ${escaparHTML(clase)}${datos.basePower > 1 ? ` · ${datos.basePower}` : ""}</small>
      <span class="lucha-pp">${ataque.pp ?? "-"}/${ataque.maxpp ?? "-"}</span>
    </button>`;
}

// Mis Pokémon para cambiar (o para elegir con quién empiezo)
function botonesEquipo(peticion, { vistaPrevia = false, atrapado = false, elegidos = [] } = {}) {
  return peticion.side.pokemon
    .map((pokemon, i) => {
      const nombrePokemon = nombreDeIdent(pokemon.ident);
      const posicion = abierto.combate.posicionDe(abierto.lado, nombrePokemon);
      const [ps, psMax] = String(pokemon.condition).split(" ")[0].split("/").map(Number);
      const estado = String(pokemon.condition).split(" ")[1] || "";
      const caido = estado === "fnt" || !ps;
      const nivel = (/, L(\d+)/.exec(pokemon.details) || [])[1] || 100;
      const elegido = elegidos.includes(i + 1);
      const desactivado = vistaPrevia ? elegido : pokemon.active || caido || atrapado;
      const parte = psMax ? ps / psMax : 0;
      return `
        <button type="button" class="lucha-cambio ${(pokemon.active && !vistaPrevia) || elegido ? "en-campo" : ""} ${caido ? "caido" : ""}"
          data-${vistaPrevia ? "primero" : "eleccion"}="${vistaPrevia ? i + 1 : `switch ${i + 1}`}" data-bocadillo="hueco:${abierto.lado}:${posicion}" ${desactivado ? "disabled" : ""}>
          ${retratoDe(abierto.lado, posicion)}
          <span class="lucha-cambio-datos">
            <strong>${escaparHTML(nombrePokemon)}</strong>
            <small>${t("Nv.")} ${nivel}${estado && estado !== "fnt" ? ` · ${escaparHTML((abierto.modulos.ESTADOS[estado] || {}).corto || estado)}` : ""}</small>
            ${vistaPrevia ? "" : `<span class="lucha-ps ${claseBarra(parte)}"><span style="width: ${(parte * 100).toFixed(1)}%"></span></span>`}
          </span>
          ${vistaPrevia
            ? `<span class="lucha-previa-tipos">${tiposVisibles(null, pokemon.details.split(",")[0], abierto.lado)
              .map((tipo) => `<span class="lucha-previa-tipo" style="--c: ${coloresTipo[tipo] || "#888"}" title="${escaparHTML(tiposEs[tipo] || tipo)}">${iconoTipo(tipo)}</span>`).join("")}</span>`
            : ""}
        </button>`;
    })
    .join("");
}

// Megaevolucionar, Z, Dinamax y Tera: siempre los cuatro, en columna a la derecha de los ataques. Encendido
// el que se puede usar ahora (lo ofrece el motor y no se ha usado ya en el combate); los demás, apagados.
// La Ultraexplosión (Necrozma) va en el botón de la Mega.
function botonesEspeciales(activa, slot = 0) {
  const { usados, activos } = abierto.vista[abierto.lado];
  const activo = activos[slot];
  // En los dobles, lo que ya ha elegido el otro este turno (la mega, la tera... solo una vez)
  const ahora = new Set(abierto.dobles && abierto.parcial ? abierto.parcial.partes.flatMap((parte) => String(parte || "").split(" ")) : []);
  if (ahora.has("ultra")) ahora.add("mega");
  const yaMega = activo && dex().species.get(activo.especie).isMega;
  const tipoTera = String(activa.canTerastallize || "").toLowerCase();
  const ultra = Boolean(activa.canUltraBurst && !usados.has("ultra"));
  const opciones = [
    { valor: ultra ? "ultra" : "mega", texto: ultra ? t("Ultraexplosión") : t("Megaevolucionar"), corto: "Mega",
      puede: ultra || Boolean(activa.canMegaEvo && !usados.has("mega") && !yaMega) },
    { valor: "zmove", texto: t("Movimiento Z"), corto: "Z", puede: Boolean(activa.canZMove && !usados.has("zeta")) },
    { valor: "dynamax", texto: t("Dinamax"), corto: t("Dinamax"), puede: Boolean(activa.canDynamax && !usados.has("dinamax")) },
    { valor: "terastallize", texto: tipoTera ? t("Teracristalizar ({tipo})", { tipo: tiposEs[tipoTera] || tipoTera }) : t("Teracristalizar"),
      corto: "Tera", tipo: tipoTera, puede: Boolean(activa.canTerastallize && !usados.has("tera") && !(activo && activo.tera)) }
  ];
  for (const opcion of opciones) if (ahora.has(opcion.valor)) opcion.puede = false;
  if (abierto.especial && !opciones.some((opcion) => opcion.puede && opcion.valor === abierto.especial)) abierto.especial = "";
  return `<div class="lucha-especiales">${opciones
    .map((opcion) => `
      <button type="button" class="lucha-especial ${opcion.puede ? "" : "apagado"} ${abierto.especial === opcion.valor ? "elegido" : ""}"
        data-especial="${opcion.valor}" title="${escaparHTML(opcion.texto)}" ${opcion.puede ? "" : "disabled"}>
        ${opcion.tipo ? iconoTipo(opcion.tipo) : ""}<span>${escaparHTML(opcion.corto)}</span>
      </button>`)
    .join("")}</div>`;
}

// El panel «Cambiar» (bajo el registro): tu equipo en iconos para cambiar. Solo cuando toca elegir;
// «destacado» cuando cambiar es lo único que se puede hacer (tras un debilitado).
function pintarCambios(peticion, { atrapado = false, destacado = false, elegidos = [] } = {}) {
  const panel = vistaCombate.querySelector(".lucha-cambios");
  if (!panel) return;
  panel.hidden = !peticion;
  panel.classList.toggle("destacado", destacado);
  if (!peticion) return;
  panel.querySelector("h3").innerHTML = `${icono("intercambiar")} ${atrapado ? t("No puede huir ni cambiar") : t("lucha|Cambiar")}`;
  panel.querySelector(".lucha-cambios-mini").innerHTML = botonesCambioMini(peticion, { atrapado, elegidos });
}

// ---------- Cancelar el combate (los dos de acuerdo) ----------
//
// Arriba, «Cancelar» (pedirlo); si alguien lo ha pedido, encima de las acciones, el aviso: a quien lo pidió,
// que espera (y retirarlo); al otro, que decida. Se pinta también mientras se anima un turno.
function pintarCancelacion() {
  if (!abierto) return;
  const { lucha, combate } = abierto;
  const enJuego = !lucha.practica && lucha.estado === "jugando" && !combate.terminado && !abierto.espectador && !abierto.repeticion && !abierto.perdioPorTiempo;
  const quien = enJuego ? pideCancelar(lucha) : "";
  const boton = vistaCombate.querySelector(".lucha-pedir-cancelar");
  if (boton) boton.hidden = !enJuego || Boolean(quien);
  const caja = vistaCombate.querySelector(".lucha-cancelacion");
  if (!caja) return;
  const firma = quien ? `${quien}/${lucha.actualizado || ""}` : "";
  if (caja.dataset.firma === firma) return;
  caja.dataset.firma = firma;
  caja.hidden = !quien;
  if (!quien) {
    caja.innerHTML = "";
    return;
  }
  const rival = escaparHTML(nombreEn(lucha, rivalDe(lucha, yo())));
  caja.innerHTML = quien === yo()
    ? `<p>${t("Has pedido cancelar el combate. Esperando a que {nombre} conteste…", { nombre: rival })}</p>
       <button type="button" class="boton-gris lucha-no-cancelar">${t("Retirar")}</button>`
    : `<p><b>${t("{nombre} quiere cancelar el combate.", { nombre: rival })}</b> ${t("Si aceptas, se cancela para los dos y no gana nadie. Si no, se sigue jugando.")}</p>
       <button type="button" class="boton-gris lucha-no-cancelar">${t("Seguir jugando")}</button>
       <button type="button" class="lucha-boton lucha-si-cancelar">${icono("aspa")} ${t("Cancelar el combate")}</button>`;
}

// Los botones de cancelar: pedirlo, decir que no (o retirarlo) y decir que sí
async function alPulsarCancelacion(boton) {
  const { id, lucha } = abierto;
  const rival = nombreEn(lucha, rivalDe(lucha, yo()));
  if (boton.matches(".lucha-pedir-cancelar")
    && !(await confirmar(t("¿Pedir a {nombre} que cancelemos el combate? Si dice que sí, se cancela para los dos y no gana nadie; si dice que no, se sigue jugando.", { nombre: rival }), { aceptar: t("Pedirlo") }))) return;
  for (const cada of vistaCombate.querySelectorAll(".lucha-pedir-cancelar, .lucha-cancelacion button")) cada.disabled = true;
  try {
    if (boton.matches(".lucha-pedir-cancelar")) await pedirCancelar(id);
    else if (boton.matches(".lucha-no-cancelar")) await noCancelar(id);
    else if (!(await aceptarCancelar(id))) avisar(t("Ya no se puede cancelar: el combate ha terminado o ya no se pide."));
  } catch (error) {
    console.error(error);
    avisar(error.code === "permission-denied"
      ? t("No se ha podido (o faltan por publicar las reglas de Firestore).")
      : t("No se ha podido. Prueba de nuevo."));
  } finally {
    for (const cada of vistaCombate.querySelectorAll(".lucha-pedir-cancelar, .lucha-cancelacion button")) cada.disabled = false;
  }
}

// ---------- El tiempo del turno ----------

// El hueco del reloj (lo rellena ticReloj): solo en los combates con tiempo
function relojHTML() {
  return abierto && abierto.lucha.tiempo && !abierto.repeticion ? `<span class="lucha-reloj"></span>` : "";
}

function ticReloj() {
  if (!abierto || abierto.repeticion || abierto.lucha.estado !== "jugando" || abierto.perdioPorTiempo) return;
  const n = abierto.combate.decisiones;
  const queda = tiempoQueQueda(abierto.lucha, n);
  for (const reloj of vistaCombate.querySelectorAll(".lucha-reloj")) {
    if (queda === null) {
      reloj.textContent = "";
      continue;
    }
    const segundos = Math.max(0, Math.ceil(queda / 1000));
    reloj.textContent = `${Math.floor(segundos / 60)}:${String(segundos % 60).padStart(2, "0")}`;
    reloj.classList.toggle("poco", segundos <= 10);
  }
  // Pasado el tiempo (con un poco de margen por si los relojes no van iguales), se apunta a quien no ha
  // elegido; si las reglas aún no lo dejan, se vuelve a probar en un rato
  if (abierto.espectador || queda === null || queda > -1500 || abierto.reproduciendo || abierto.tiempoMandado === n || Date.now() < abierto.reintentoTiempo) return;
  const turno = turnoActual();
  const culpables = abierto.combate.necesitan().map(numeroDe).filter((k) => {
    const otro = k === 1 ? 2 : 1;
    return !turno[`e${k}`] && !turno[`t${k}`] && (!turno[`s${k}`] || turno[`s${otro}`]);
  });
  if (!culpables.length) return;
  abierto.tiempoMandado = n;
  const id = abierto.id;
  apuntarSinTiempo(id, n, culpables).catch((error) => {
    console.error("No se ha podido apuntar el tiempo agotado", error);
    if (abierto && abierto.id === id) {
      abierto.tiempoMandado = -1;
      abierto.reintentoTiempo = Date.now() + 3000;
    }
  });
}

function pintarAcciones() {
  if (!abierto) return;
  const caja = vistaCombate.querySelector(".lucha-acciones");
  pintarCambios(null);
  const { combate, lado, lucha } = abierto;
  const rival = nombreEn(lucha, rivalDe(lucha, quienSoy()));
  const boton = vistaCombate.querySelector(".lucha-rendirse");
  boton.hidden = lucha.estado !== "jugando" || combate.terminado || abierto.espectador;
  vistaCombate.querySelector(".lucha-abandono").hidden = boton.hidden || !puedoGanarPorAbandono(lucha);
  pintarCancelacion();

  if (abierto.trampa) {
    caja.innerHTML = `<p class="lucha-espera error">${t("La elección de {nombre} no casa con la que selló: el combate se ha parado.", {
      nombre: escaparHTML(abierto.trampa === lado ? t("tu lado") : rival)
    })}</p>`;
    return;
  }
  if (abierto.reproduciendo && !abierto.repeticion) {
    caja.innerHTML = `<p class="lucha-espera"><button type="button" class="boton-gris lucha-saltar">${t("Saltar")}</button></p>`;
    return;
  }

  // Abriendo uno: hasta que llegan los turnos, nada (si no, la repetición saldría sin ellos)
  if (abierto.primeraVez) {
    caja.innerHTML = `<p class="lucha-espera">${t("Cargando el combate...")}</p>`;
    return;
  }

  // Cancelado (los dos de acuerdo): no gana nadie
  if (lucha.estado === "cancelado") {
    const detalles = [
      lucha.cancelar && !abierto.espectador
        ? lucha.cancelar === yo()
          ? t("Lo pediste tú y {nombre} dijo que sí.", { nombre: escaparHTML(rival) })
          : t("Lo pidió {nombre} y dijiste que sí.", { nombre: escaparHTML(rival) })
        : "",
      lucha.apuesta && !abierto.espectador ? t("Cada uno recupera lo apostado ({n}).", { n: moneda(lucha.apuesta) }) : "",
      lucha.locke ? t("No cuenta para el locke: ese combate sigue pendiente.") : "",
      lucha.torneo ? t("No cuenta para el torneo: ese partido hay que volver a jugarlo.") : ""
    ].filter(Boolean);
    caja.innerHTML = `
      <div class="lucha-final">
        <strong>${t("Combate cancelado. No gana nadie.")}</strong>
        ${detalles.map((detalle) => `<small>${detalle}</small>`).join("")}
        <button type="button" class="boton-gris lucha-volver">${t("Volver a los combates")}</button>
      </div>
      ${controlesRepeticion()}`;
    return;
  }

  // Terminado (o rendido)
  if (combate.terminado || lucha.estado === "fin" || abierto.perdioPorTiempo) {
    const ganador = lucha.estado === "fin" ? lucha.ganador
      : abierto.perdioPorTiempo ? rivalDe(lucha, uidDe(abierto.perdioPorTiempo))
        : combate.ganador ? uidDe(combate.ganador) : "empate";
    const gano = ganador === yoAqui();
    // Para los logros (js/comun/logros.js): ganado en el campo (no por abandono) con todos en pie o con solo uno
    if (combate.terminado && gano && !abierto.espectador && !lucha.practica && combate.cuantos(lado) >= 3) {
      const enPie = combate.vivos(lado);
      if (enPie === combate.cuantos(lado)) contarUnaVez("intacto", [{ id: abierto.id }], () => ["luchas-intacto"]);
      if (enPie === 1) contarUnaVez("remontada", [{ id: abierto.id }], () => ["luchas-remontada"]);
    }
    const texto = ganador === "empate"
      ? t("¡Empate!")
      : lucha.practica
        ? gano ? t("¡Has ganado!") : t("Has perdido contra la máquina.")
      : abierto.espectador
        ? `${t("Gana {nombre}.", { nombre: escaparHTML(nombreEn(lucha, ganador)) })}${lucha.rendido ? ` ${t("({nombre} se rindió)", { nombre: escaparHTML(nombreEn(lucha, lucha.rendido)) })}` : lucha.porTiempo ? ` ${t("(a {nombre} se le acabó el tiempo)", { nombre: escaparHTML(nombreEn(lucha, lucha.porTiempo)) })}` : ""}`
      : lucha.abandono
        ? lucha.abandono === yo()
          ? t("Has perdido: llevabas más de dos días sin jugar. Gana {nombre}.", { nombre: escaparHTML(rival) })
          : t("¡Has ganado! {nombre} llevaba más de dos días sin jugar.", { nombre: escaparHTML(rival) })
      : lucha.porTiempo
        ? lucha.porTiempo === yo()
          ? t("Se te ha acabado el tiempo {n} veces seguidas. Gana {nombre}.", { n: MAX_SIN_TIEMPO, nombre: escaparHTML(rival) })
          : t("A {nombre} se le ha acabado el tiempo {n} veces seguidas. ¡Has ganado!", { n: MAX_SIN_TIEMPO, nombre: escaparHTML(rival) })
      : lucha.rendido
        ? lucha.rendido === yoAqui() ? t("Te has rendido. Gana {nombre}.", { nombre: escaparHTML(rival) }) : t("¡{nombre} se ha rendido! Has ganado.", { nombre: escaparHTML(rival) })
        : gano ? t("¡Has ganado!") : t("Has perdido. Gana {nombre}.", { nombre: escaparHTML(rival) });
    const locke = textoLocke(lucha);
    const apuesta = lucha.apuesta && ganador !== "empate" && !abierto.espectador
      ? gano
        ? lucha.estado === "fin"
          ? t("Te llevas {n}.", { n: moneda(lucha.apuesta * 2) })
          : t("Te llevas {n}: llegan cuando {nombre} vea el final.", { n: moneda(lucha.apuesta * 2), nombre: escaparHTML(rival) })
        : t("Pierdes lo apostado ({n}).", { n: moneda(lucha.apuesta) })
      : "";
    caja.innerHTML = `
      <div class="lucha-final ${ganador === "empate" || abierto.espectador ? "" : gano ? "gana" : "pierde"}">
        <strong>${texto}</strong>
        ${apuesta ? `<small class="lucha-final-apuesta">${apuesta}</small>` : ""}
        ${locke && ganador !== "empate" ? `<small>${t("Apuntado en el locke: {locke}", { locke: escaparHTML(locke) })}</small>` : ""}
        ${lucha.practica ? `
          <span class="lucha-final-botones">
            <button type="button" class="lucha-boton lucha-revancha">${icono("refrescar")} ${t("Revancha")}</button>
            <button type="button" class="boton-gris lucha-otra-practica">${icono("mezclar")} ${t("Otro rival")}</button>
            <button type="button" class="boton-gris lucha-volver">${t("Volver a los combates")}</button>
          </span>`
        : `<button type="button" class="boton-gris lucha-volver">${t("Volver a los combates")}</button>`}
      </div>
      ${controlesRepeticion()}`;
    return;
  }

  // Solo mirando: quién tiene que elegir, y nada que pulsar
  if (abierto.espectador) {
    const faltan = combate.necesitan().filter((cada) => {
      const k = numeroDe(cada);
      const turno = turnoActual();
      return !turno[`e${k}`] && !turno[`t${k}`];
    });
    const texto = faltan.length
      ? t("Estás mirando. Esperando a {nombre}...", { nombre: faltan.map((cada) => escaparHTML(nombreEn(lucha, uidDe(cada)))).join(", ") })
      : t("Estás mirando.");
    caja.innerHTML = `${relojHTML()}<p class="lucha-espera">${texto}</p>`;
    return;
  }

  const necesitan = combate.necesitan();
  const turno = turnoActual();
  const mio = numeroDe(lado);
  const yaElegi = turno[`s${mio}`] || turno[`e${mio}`] || turno[`t${mio}`];

  if (!necesitan.includes(lado) || yaElegi || abierto.enviando) {
    const texto = abierto.enviando
      ? t("Mandando...")
      : turno[`t${mio}`]
        ? t("Se te ha acabado el tiempo: se elige solo. Esperando a {nombre}...", { nombre: escaparHTML(rival) })
      : abierto.sinPendiente
        ? t("Elegiste desde otro sitio: sigue el combate desde allí para destapar tu elección.")
        : yaElegi && necesitan.length === 2
          ? t("Elección sellada. Esperando a {nombre}...", { nombre: escaparHTML(rival) })
          : t("Esperando a {nombre}...", { nombre: escaparHTML(rival) });
    // Sellada y el otro aún sin sellar: se puede cancelar. Se dice qué elegiste y el botón va bien a la vista.
    const suyo = mio === 1 ? 2 : 1;
    const cancelable = !abierto.enviando && necesitan.length === 2 && turno[`s${mio}`] && !turno[`e${mio}`] && !turno[`s${suyo}`];
    if (cancelable) {
      const pendiente = pendienteDe(abierto.id, combate.decisiones);
      const cual = pendiente ? textoEleccion(sinSal(pendiente)) : null;
      caja.innerHTML = `
        <div class="lucha-elegida">
          ${relojHTML()}
          <p>${cual
            ? `${t("Has elegido {eleccion}.", { eleccion: `<strong>${escaparHTML(cual.texto)}</strong>` })} ${t("Esperando a {nombre}...", { nombre: escaparHTML(rival) })}`
            : texto}</p>
          <button type="button" class="boton-gris lucha-cancelar-eleccion">${icono("deshacer")} ${cual ? cual.cancelar : t("Cancelar mi elección")}</button>
        </div>`;
      return;
    }
    const abandono = !abierto.espectador && puedoGanarPorAbandono(lucha)
      ? `<p class="lucha-espera">${t("{nombre} lleva más de dos días sin jugar: puedes terminar el combate (arriba, «Terminar»).", { nombre: escaparHTML(rival) })}</p>`
      : "";
    caja.innerHTML = `${relojHTML()}<p class="lucha-espera">${texto}</p>${abandono}`;
    return;
  }

  const peticion = combate.peticion(lado);
  if (!peticion) {
    caja.innerHTML = "";
    return;
  }
  if (abierto.dobles) {
    pintarAccionesDobles(caja, peticion);
    return;
  }

  // Antes de empezar: los dos equipos se ven en el campo (pintarPrevia); aquí, con quién sales
  if (peticion.teamPreview) {
    caja.innerHTML = `
      ${relojHTML()}
      <p class="lucha-pregunta">${t("Elige con quién empiezas")}</p>
      <div class="lucha-equipo">${botonesEquipo(peticion, { vistaPrevia: true })}</div>`;
    return;
  }

  // Tras un debilitado: solo cambiar (en el panel de la derecha, que se destaca)
  if (peticion.forceSwitch) {
    caja.innerHTML = `${relojHTML()}<p class="lucha-pregunta">${t("¿A quién sacas? Elígelo en «Cambiar».")}</p>`;
    pintarCambios(peticion, { destacado: true });
    return;
  }

  // Los ataques, con Mega, Z, Dinamax y Tera en columna a su derecha; cambiar va en su panel, bajo el registro
  const activa = (peticion.active || [])[0] || { moves: [] };
  const atrapado = Boolean(activa.trapped);
  caja.innerHTML = `
    <p class="lucha-pregunta">${relojHTML()} ${t("¿Qué hará {nombre}?", { nombre: escaparHTML((abierto.vista[lado].activos[0] || {}).nombre || "") })}</p>
    <div class="lucha-elegir">
      <div class="lucha-ataques">${activa.moves.map((ataque, i) => botonAtaque(ataque, i, activa)).join("")}</div>
      ${botonesEspeciales(activa)}
    </div>`;
  pintarCambios(peticion, { atrapado });
}

// ---------- Elegir en los dobles ----------
//
// Una elección por cada uno de tus dos Pokémon, de uno en uno (el de la izquierda y luego el de la
// derecha), y se mandan juntas: «move 1 +2, switch 4». abierto.parcial guarda lo elegido en este turno
// (se olvida al pasar al siguiente). Los ataques que van a uno solo preguntan a quién, si puede ir a más
// de uno: «+1»/«+2», los del rival; «-1»/«-2», los tuyos.

const APUNTAN = ["normal", "any", "adjacentFoe", "adjacentAlly", "adjacentAllyOrSelf"];

function parcialDobles() {
  const n = abierto.combate.decisiones;
  if (!abierto.parcial || abierto.parcial.n !== n) abierto.parcial = { n, partes: [], hechos: [], lideres: [], apuntando: null };
  return abierto.parcial;
}

// Los de tu banquillo que ya van a entrar este turno (no se pueden elegir dos veces)
const entranYa = (parcial) => parcial.partes.filter((parte) => parte && parte.startsWith("switch")).map((parte) => Number(parte.split(" ")[1]));

function libresParaEntrar(peticion, parcial) {
  const ya = entranYa(parcial);
  return peticion.side.pokemon.filter((pokemon, i) => !pokemon.active && !String(pokemon.condition).endsWith(" fnt") && !ya.includes(i + 1)).length;
}

// El primer sitio que falta por elegir; los que no tienen nada que elegir, «pass». -1: ya están todos.
function siguienteSlot(peticion, parcial) {
  for (let slot = 0; slot < abierto.combate.puestos; slot++) {
    if (parcial.partes[slot] !== undefined) continue;
    const pokemon = peticion.side.pokemon[slot];
    const activa = (peticion.active || [])[slot];
    const elige = peticion.forceSwitch
      ? Boolean(peticion.forceSwitch[slot]) && libresParaEntrar(peticion, parcial) > 0
      : Boolean(activa && pokemon && !String(pokemon.condition).endsWith(" fnt") && !activa.commanding);
    if (elige) return slot;
    parcial.partes[slot] = "pass";
  }
  return -1;
}

// A quién puede ir un ataque: [{ valor: "+1", lado, slot, activo }]. Vacío: no se elige.
function objetivosDe(peticion, slot, eleccion) {
  const { n, especial } = leerEleccion(eleccion);
  const activa = (peticion.active || [])[slot] || {};
  const activo = abierto.vista[abierto.lado].activos[slot];
  let alcance = ((activa.moves || [])[n] || {}).target;
  if (especial === "zmove") alcance = ((activa.canZMove || [])[n] || {}).target || alcance;
  else if ((especial === "dynamax" || (activo && activo.dinamax)) && activa.maxMoves) alcance = ((activa.maxMoves.maxMoves || [])[n] || {}).target || alcance;
  if (!APUNTAN.includes(alcance)) return [];
  const lista = [];
  const otro = otroLado(abierto.lado);
  if (alcance !== "adjacentAlly" && alcance !== "adjacentAllyOrSelf") {
    abierto.vista[otro].activos.forEach((suyo, i) => {
      if (suyo && !suyo.debilitado) lista.push({ valor: `+${i + 1}`, lado: otro, slot: i, activo: suyo });
    });
  }
  if (alcance !== "adjacentFoe") {
    abierto.vista[abierto.lado].activos.forEach((mio, i) => {
      if (!mio || mio.debilitado || (i === slot && alcance !== "adjacentAllyOrSelf")) return;
      lista.push({ valor: `-${i + 1}`, lado: abierto.lado, slot: i, activo: mio });
    });
  }
  // Sin nadie a quien apuntar, el motor pide uno igual (el ataque fallará)
  if (!lista.length) lista.push({ valor: alcance === "adjacentAlly" ? `-${slot === 0 ? 2 : 1}` : alcance === "adjacentAllyOrSelf" ? `-${slot + 1}` : "+1" });
  return lista;
}

function conObjetivo(eleccion, objetivo) {
  const [accion, numero, ...resto] = eleccion.split(" ");
  return [accion, numero, objetivo, ...resto].join(" ");
}

function elegirEnDobles(eleccion) {
  const peticion = abierto.combate.peticion(abierto.lado);
  if (!peticion) return undefined;
  const parcial = parcialDobles();
  const slot = siguienteSlot(peticion, parcial);
  if (slot < 0) return undefined;
  if (eleccion.startsWith("move")) {
    const objetivos = objetivosDe(peticion, slot, eleccion);
    if (objetivos.length > 1) {
      parcial.apuntando = { slot, eleccion, objetivos };
      pintarAcciones();
      return undefined;
    }
    if (objetivos.length === 1) eleccion = conObjetivo(eleccion, objetivos[0].valor);
  }
  return ponerParte(slot, eleccion);
}

function ponerParte(slot, eleccion) {
  const parcial = parcialDobles();
  parcial.partes[slot] = eleccion;
  parcial.hechos.push(slot);
  parcial.apuntando = null;
  abierto.especial = "";
  const peticion = abierto.combate.peticion(abierto.lado);
  if (siguienteSlot(peticion, parcial) >= 0) {
    pintarAcciones();
    return undefined;
  }
  return elegir(parcial.partes.join(", "));
}

// «Atrás»: deshace lo último (a quién iba el ataque, la elección del primero o un líder)
function atrasEnDobles() {
  const parcial = parcialDobles();
  if (parcial.apuntando) parcial.apuntando = null;
  else if (parcial.hechos.length) parcial.partes.length = parcial.hechos.pop();
  else parcial.lideres.pop();
  abierto.especial = "";
  pintarAcciones();
}

function pintarAccionesDobles(caja, peticion) {
  const parcial = parcialDobles();
  const atras = (hay) => (hay ? `<button type="button" class="boton-gris lucha-atras-eleccion">${icono("deshacer")} ${t("Atrás")}</button>` : "");

  // Antes de empezar: los dos con los que sales
  if (peticion.teamPreview) {
    caja.innerHTML = `
      ${relojHTML()}
      <p class="lucha-pregunta">${parcial.lideres.length ? t("¿Y el segundo?") : t("Elige los dos con los que empiezas")}</p>
      <div class="lucha-equipo">${botonesEquipo(peticion, { vistaPrevia: true, elegidos: parcial.lideres })}</div>
      ${atras(parcial.lideres.length)}`;
    return;
  }

  // A quién va el ataque
  if (parcial.apuntando) {
    const { eleccion, objetivos, slot } = parcial.apuntando;
    const activa = (peticion.active || [])[slot] || {};
    const { n, especial } = leerEleccion(eleccion);
    const zeta = especial === "zmove" ? (activa.canZMove || [])[n] : null;
    const ataque = abierto.modulos.nombreAtaque(zeta ? zeta.move : ((activa.moves || [])[n] || {}).move || "");
    caja.innerHTML = `
      <p class="lucha-pregunta">${relojHTML()} ${t("¿A quién va {ataque}?", { ataque: escaparHTML(ataque) })}</p>
      <div class="lucha-equipo lucha-objetivos">${objetivos.map((objetivo) => {
        const suyo = objetivo.lado !== abierto.lado;
        const quien = suyo ? t("Rival") : objetivo.slot === slot ? t("Él mismo") : t("Compañero");
        return `
          <button type="button" class="lucha-cambio ${suyo ? "suyo" : "mio"}" data-objetivo="${objetivo.valor}" data-bocadillo="pokemon:${sitio(objetivo.lado, objetivo.slot)}">
            ${retratoDe(objetivo.lado, objetivo.activo.posicion)}
            <span class="lucha-cambio-datos">
              <strong>${escaparHTML(objetivo.activo.nombre)}</strong>
              <small>${escaparHTML(quien)}</small>
            </span>
          </button>`;
      }).join("")}</div>
      ${atras(true)}`;
    return;
  }

  const slot = siguienteSlot(peticion, parcial);
  if (slot < 0) {
    caja.innerHTML = atras(parcial.hechos.length > 0);
    return;
  }
  const nombre = nombreDeIdent((peticion.side.pokemon[slot] || {}).ident);
  const elegidos = entranYa(parcial);
  const hayAtras = parcial.hechos.length > 0;

  // Tras un debilitado: quién sale en su sitio
  if (peticion.forceSwitch) {
    caja.innerHTML = `${relojHTML()}<p class="lucha-pregunta">${t("¿A quién sacas en lugar de {nombre}? Elígelo en «Cambiar».", { nombre: escaparHTML(nombre) })}</p>${atras(hayAtras)}`;
    pintarCambios(peticion, { destacado: true, elegidos });
    return;
  }

  const activa = (peticion.active || [])[slot] || { moves: [] };
  caja.innerHTML = `
    <p class="lucha-pregunta">${relojHTML()} ${t("¿Qué hará {nombre}?", { nombre: escaparHTML(nombre) })}</p>
    <div class="lucha-elegir">
      <div class="lucha-ataques">${activa.moves.map((ataque, i) => botonAtaque(ataque, i, activa, slot)).join("")}</div>
      ${botonesEspeciales(activa, slot)}
    </div>
    ${atras(hayAtras)}`;
  pintarCambios(peticion, { atrapado: Boolean(activa.trapped), elegidos });
}

// Tus Pokémon para cambiar, en pequeño (su retrato, su vida y su estado; el resto, en su bocadillo).
// Sin «disabled» (los botones desactivados no avisan al pasar el ratón y no saldría el bocadillo):
// aria-disabled, y el clic lo mira.
function botonesCambioMini(peticion, { atrapado = false, elegidos = [] } = {}) {
  return peticion.side.pokemon
    .map((pokemon, i) => {
      const nombrePokemon = nombreDeIdent(pokemon.ident);
      const posicion = abierto.combate.posicionDe(abierto.lado, nombrePokemon);
      const [ps, psMax] = String(pokemon.condition).split(" ")[0].split("/").map(Number);
      const estado = String(pokemon.condition).split(" ")[1] || "";
      const caido = estado === "fnt" || !ps;
      const parte = psMax ? ps / psMax : 0;
      const desactivado = pokemon.active || caido || atrapado || elegidos.includes(i + 1);
      return `
        <button type="button" class="lucha-cambio-mini ${pokemon.active ? "en-campo" : ""} ${caido ? "caido" : ""}"
          data-eleccion="switch ${i + 1}" data-bocadillo="hueco:${abierto.lado}:${posicion}" aria-disabled="${desactivado}">
          ${retratoDe(abierto.lado, posicion)}
          <span class="lucha-ps ${claseBarra(parte)}"><span style="width: ${(parte * 100).toFixed(1)}%"></span></span>
          ${estado && estado !== "fnt" ? `<span class="lucha-hueco-estado estado-${estado}">${escaparHTML((abierto.modulos.ESTADOS[estado] || {}).corto || "")}</span>` : ""}
        </button>`;
    })
    .join("");
}

// ---------- Bocadillos: lo que sale al poner el ratón encima ----------
//
// Con las mismas fichas que «Crear equipo» (css/equipos.css: .ficha-stats con sus barras, .ataque del
// color de su tipo, .ficha-ataque, las debilidades de js/comun/fichas-pokemon.js):
//   · Un Pokémon tuyo: sus estadísticas de verdad, habilidad, objeto y sus ataques con los PP.
//   · Uno del rival: lo que se sabe (como en el juego): sus PS en %, su estado, entre qué valores puede
//     estar su velocidad, la habilidad y el objeto si se han visto, y los ataques que ha usado con los PP
//     que le quedarían (contando cuántas veces los ha usado). Sin stats base ni debilidades: era demasiado.
//   · Un ataque tuyo: tipo, categoría, potencia, precisión, PP, descripción y si es eficaz contra el
//     que tienes delante (sin decir cuánto le quitaría: eso es demasiada pista).

const descripciones = new Map(); // id de PokeAPI del ataque -> descripción (o promesa)

function nombreHabilidadDe(id) {
  const habilidad = dex().abilities.get(id);
  return habilidad.exists ? abierto.modulos.nombreHabilidad(habilidad.name) : "";
}

function nombreObjetoDe(id) {
  const objeto = dex().items.get(id);
  return objeto.exists ? abierto.modulos.nombreObjeto(objeto.name) : "";
}

// Los tipos que tiene ahora (teracristalizado, transformado...), en minúsculas («fire»)
// lado: de quién es (con randomizer, cada uno tiene sus tipos)
function tiposVisibles(activo, especieNombre, lado = "") {
  if (activo && activo.tera) return [activo.tera];
  const especie = dex().species.get((activo && (activo.especieTransformado || activo.especie)) || especieNombre || "");
  const random = lado && abierto.combate.datosRandom(lado, especie.name);
  if (random) return random.tipos;
  return (especie.types || []).map((tipo) => tipo.toLowerCase());
}

function chipsTipos(tipos) {
  return tipos.map((tipo) => `<span class="lucha-bocadillo-tipo" style="--c: ${coloresTipo[tipo] || "#888"}">${iconoTipo(tipo)} ${escaparHTML(tiposEs[tipo] || tipo)}</span>`).join("");
}

// La eficacia de un tipo de ataque contra unos tipos (0, 0.25, 0.5, 1, 2, 4)
function eficaciaContra(tipoAtaque, tipos) {
  const nombres = tipos.map((tipo) => tipo.charAt(0).toUpperCase() + tipo.slice(1));
  if (!dex().getImmunity(tipoAtaque, nombres)) return 0;
  return 2 ** dex().getEffectiveness(tipoAtaque, nombres);
}

// La velocidad que puede tener alguien sin saber su entrenamiento: de la peor a la mejor
function velocidadPosible(base, nivel) {
  const stat = (iv, ev, naturaleza) => Math.floor((Math.floor(((2 * base + iv + Math.floor(ev / 4)) * nivel) / 100) + 5) * naturaleza);
  return [stat(0, 0, 0.9), stat(31, 252, 1.1)];
}

// Lo que se sabe en este momento de un Pokémon de un equipo (por su posición en el equipo):
// { set, nombre (el del combate), visto, activo, conocido }
function datosDeHueco(lado, posicion) {
  const set = abierto.combate.sets[lado].find((cada) => cada.posicion === posicion);
  if (!set) return null;
  // El nombre con el que sale en el combate (el del motor: un «Tyranitar-Mega» sin mote es «Tyranitar»)
  const delMotor = pokemonDelMotor(lado, posicion);
  const nombre = delMotor ? delMotor.name : set.name || set.species;
  const vista = abierto.vista[lado];
  const activo = vista.activos.find((cada) => cada && cada.posicion === posicion) || null;
  return { set, nombre, visto: vista.vistos[nombre] || null, activo, conocido: conocidoDe(lado, nombre) };
}

// ¿Se puede saber qué Pokémon es? Los tuyos, siempre; los del rival, con vista previa o si ya han salido
function seConoce(lado, datos) {
  return lado === abierto.lado || abierto.lucha.vistaPrevia !== false || Boolean(datos.visto);
}

// El Pokémon del motor (el tuyo): sus estadísticas y sus PP de verdad
function pokemonDelMotor(lado, posicion) {
  return abierto.combate.motor[lado].pokemon.find((pokemon) => pokemon.set && pokemon.set.posicion === posicion) || null;
}

const STATS_ORDEN = ["hp", "atk", "def", "spa", "spd", "spe"];
const NOMBRES_STATS = () => [t("stat|PS"), t("stat|Ataque"), t("stat|Defensa"), t("stat|At. Esp."), t("stat|Def. Esp."), t("stat|Velocidad")];

function tarjetasAtaques(lista) {
  if (!lista.length) return "";
  return `<div class="ataques lucha-bocadillo-ataques">${lista.map(({ nombre: nombreAtaque, tipo, pp }) => `
    <div class="ataque" style="background:${coloresTipo[tipo] || "#888"}">
      ${iconoTipo(tipo)}
      <span class="ataque-nombre">${escaparHTML(nombreAtaque)}</span>
      ${pp ? `<span class="lucha-bocadillo-pp">${escaparHTML(pp)}</span>` : ""}
    </div>`).join("")}</div>`;
}

function bocadilloPokemon(lado, posicion) {
  const datos = datosDeHueco(lado, posicion);
  if (!datos || !seConoce(lado, datos)) return "";
  const { set, nombre, visto, activo, conocido } = datos;
  const mio = lado === abierto.lado;
  const especie = dex().species.get(activo && activo.especie ? activo.especie : set.species);
  const tipos = tiposVisibles(activo, especie.name, lado);
  const nivel = set.level || 100;
  // Del rival, el mote solo si ya ha salido
  const titulo = mio || visto ? nombre : especie.name;
  const cabecera = `
    <div class="ficha-titulo">${escaparHTML(titulo)}${titulo !== especie.name ? ` <small>(${escaparHTML(especie.name)})</small>` : ""}<small class="lucha-bocadillo-nivel">${t("Nv.")} ${nivel}</small></div>
    <div class="lucha-bocadillo-tipos">${chipsTipos(tipos)}</div>`;

  const estado = (visto && visto.estado) || (activo && activo.estado) || "";
  const caido = Boolean(visto && visto.debilitado);
  // Una mega solo tiene una habilidad: la de su dueño si va randomizada
  const random = abierto.combate.datosRandom(lado, especie.name);
  const deMega = especie.isMega ? (random && random.habilidad) || (especie.abilities || {})[0] || "" : "";

  if (activo && activo.transformadoDe) return bocadilloTransformado(lado, datos, estado);

  if (mio) {
    const motor = pokemonDelMotor(lado, posicion);
    const psMax = (visto && visto.psMax) || (motor && motor.maxhp) || 0;
    const ps = visto ? visto.ps : psMax;
    const stats = motor ? { hp: motor.maxhp, ...motor.storedStats } : null;
    const cambios = (activo && activo.cambios) || {};
    const filas = stats
      ? STATS_ORDEN.map((stat, i) => {
        const etapa = cambios[stat] || 0;
        const nombreStat = etapa ? `${NOMBRES_STATS()[i]} <em class="${etapa > 0 ? "sube" : "baja"}">${etapa > 0 ? "+" : ""}${etapa}</em>` : NOMBRES_STATS()[i];
        return filaStat(nombreStat, stats[stat], stat === "hp" ? 400 : 300, 40, 180);
      }).join("")
      : "";
    // PP: en la repetición, contados con lo visto; jugando, los del motor
    const enRepeticion = Boolean(abierto.repeticion);
    const ataques = (set.moves || []).map((nombreAtaque) => {
      const ataque = dex().moves.get(nombreAtaque);
      const hueco = motor && motor.baseMoveSlots ? motor.baseMoveSlots.find((cada) => cada.id === ataque.id) : null;
      const maximo = hueco ? hueco.maxpp : Math.floor((ataque.pp || 0) * 1.6);
      const usados = conocido.ataques.get(ataque.name) || 0;
      const quedan = enRepeticion || !hueco ? Math.max(0, maximo - usados) : hueco.pp;
      return { nombre: abierto.modulos.nombreAtaque(ataque.name), tipo: (ataque.type || "Normal").toLowerCase(), pp: `${quedan}/${maximo}` };
    });
    return `
      <div class="ficha ficha-stats lucha-bocadillo">
        ${cabecera}
        <p class="lucha-bocadillo-ps">${t("PS")}: <b>${caido ? t("Debilitado") : `${ps}/${psMax}`}</b> ${chipEstado(estado)}</p>
        ${filas}
        <p>${t("Habilidad")}: <b>${escaparHTML(nombreHabilidadDe(deMega || set.ability) || "—")}</b></p>
        <p>${t("Objeto")}: <b>${escaparHTML(nombreObjetoDe(set.item) || t("ninguno"))}</b></p>
        ${tarjetasAtaques(ataques)}
      </div>`;
  }

  // Del rival: lo que se ve
  const porcentaje = visto ? Math.round(visto.psMax ? (visto.ps / visto.psMax) * 100 : 0) : 100;
  const [lenta, rapida] = velocidadPosible(random ? random.stats[5] : especie.baseStats.spe, nivel);
  const posibles = (deMega ? [deMega] : Object.values(especie.abilities || {})).map((habilidad) => abierto.modulos.nombreHabilidad(habilidad));
  const ataques = [...conocido.ataques.entries()].map(([nombreAtaque, usos]) => {
    const ataque = dex().moves.get(nombreAtaque);
    const maximo = ataque.noPPBoosts ? ataque.pp : Math.floor((ataque.pp || 0) * 1.6);
    return { nombre: abierto.modulos.nombreAtaque(ataque.name), tipo: (ataque.type || "Normal").toLowerCase(), pp: `${Math.max(0, maximo - usos)}/${maximo}` };
  });
  return `
    <div class="ficha ficha-stats lucha-bocadillo">
      ${cabecera}
      <p class="lucha-bocadillo-ps">${t("PS")}: <b>${caido ? t("Debilitado") : `${porcentaje} %`}</b> ${chipEstado(estado)}</p>
      <p>${t("Velocidad: entre {min} y {max}", { min: lenta, max: rapida })}</p>
      <p>${t("Habilidad")}: <b>${escaparHTML(conocido.habilidad && !deMega ? abierto.modulos.nombreHabilidad(conocido.habilidad) : posibles.join(" / "))}</b>${conocido.habilidad || deMega ? "" : ` <small>(${t("sin ver")})</small>`}</p>
      <p>${t("Objeto")}: <b>${escaparHTML(conocido.objeto ? abierto.modulos.nombreObjeto(conocido.objeto) : t("sin ver"))}</b></p>
      ${ataques.length ? `<span class="lucha-bocadillo-etiqueta">${t("Ataques vistos")}</span>${tarjetasAtaques(ataques)}` : ""}
    </div>`;
}

// Transformado (Transformación, Impostor): hasta que se retire es una copia del otro. Se enseña lo copiado:
// sus tipos, su habilidad, sus estadísticas (menos los PS, que son los suyos) y sus ataques, con 5 PP cada
// uno, como en los juegos. Al saber cómo es el copiado, del rival también se sabe todo eso.
function bocadilloTransformado(lado, datos, estado) {
  const { set, nombre, visto, activo, conocido } = datos;
  const mio = lado === abierto.lado;
  const { lado: suLado, posicion: suPosicion } = activo.transformadoDe;
  const copiado = abierto.combate.sets[suLado].find((cada) => cada.posicion === suPosicion);
  const motorCopiado = pokemonDelMotor(suLado, suPosicion);
  const especieCopiada = dex().species.get(activo.especieTransformado || (copiado && copiado.species) || "");
  const tipos = tiposVisibles(activo, especieCopiada.name, suLado);
  const caido = Boolean(visto && visto.debilitado);
  const titulo = mio || visto ? nombre : dex().species.get(set.species).name;

  const ps = mio
    ? (visto ? `${visto.ps}/${visto.psMax}` : "—")
    : `${visto && visto.psMax ? Math.round((visto.ps / visto.psMax) * 100) : 100} %`;
  const cambios = activo.cambios || {};
  const filas = motorCopiado
    ? STATS_ORDEN.slice(1).map((stat, i) => {
      const etapa = cambios[stat] || 0;
      const nombreStat = etapa ? `${NOMBRES_STATS()[i + 1]} <em class="${etapa > 0 ? "sube" : "baja"}">${etapa > 0 ? "+" : ""}${etapa}</em>` : NOMBRES_STATS()[i + 1];
      return filaStat(nombreStat, motorCopiado.storedStats[stat], 300, 40, 180);
    }).join("")
    : "";
  const ataques = ((copiado && copiado.moves) || []).map((nombreAtaque) => {
    const ataque = dex().moves.get(nombreAtaque);
    const usados = activo.usosTransformado[ataque.name] || 0;
    return { nombre: abierto.modulos.nombreAtaque(ataque.name), tipo: (ataque.type || "Normal").toLowerCase(), pp: `${Math.max(0, 5 - usados)}/5` };
  });
  const objeto = mio
    ? nombreObjetoDe(set.item) || t("ninguno")
    : conocido.objeto ? abierto.modulos.nombreObjeto(conocido.objeto) : t("sin ver");

  return `
    <div class="ficha ficha-stats lucha-bocadillo">
      <div class="ficha-titulo">${escaparHTML(titulo)} <small>(${escaparHTML(t("transformado en {especie}", { especie: especieCopiada.name }))})</small><small class="lucha-bocadillo-nivel">${t("Nv.")} ${set.level || 100}</small></div>
      <div class="lucha-bocadillo-tipos">${chipsTipos(tipos)}</div>
      <p class="lucha-bocadillo-ps">${t("PS")}: <b>${caido ? t("Debilitado") : ps}</b> ${chipEstado(estado)}</p>
      ${filas}
      <p>${t("Habilidad")}: <b>${escaparHTML((copiado && nombreHabilidadDe(copiado.ability)) || "—")}</b></p>
      <p>${t("Objeto")}: <b>${escaparHTML(objeto)}</b></p>
      ${tarjetasAtaques(ataques)}
    </div>`;
}

// Un ataque tuyo, con la ficha de ataque de «Crear equipo» (del color de su tipo)
function bocadilloAtaque(indice, elemento, slot = 0) {
  const peticion = abierto.combate.peticion(abierto.lado);
  const activa = peticion && (peticion.active || [])[slot];
  const datos = activa && activa.moves[indice];
  if (!datos) return "";
  const ataque = dex().moves.get(datos.id);
  const tipo = (ataque.type || "Normal").toLowerCase();
  const categoria = ataque.category === "Physical" ? t("Físico") : ataque.category === "Special" ? t("Especial") : t("Estado");

  // Descripción: en inglés, la del motor; en español, la de PokeAPI (se trae la primera vez)
  let descripcion = enIngles ? ataque.shortDesc || ataque.desc || "" : "";
  if (!enIngles) {
    const entrada = datosWeb && buscarPorNombreIngles(datosWeb.ataques, ataque.name);
    const guardada = entrada && descripciones.get(entrada.id);
    if (typeof guardada === "string") descripcion = guardada;
    else if (entrada && !guardada) {
      descripciones.set(entrada.id, descripcionAtaque(entrada.id)
        .then((texto) => {
          descripciones.set(entrada.id, texto || "");
          actualizarTooltip(elemento, bocadilloAtaque(indice, elemento, slot));
        })
        .catch(() => descripciones.set(entrada.id, "")));
    }
  }

  // Si es eficaz contra el que tienes delante (no cuánto le quitaría); en los dobles, contra los dos
  const otro = otroLado(abierto.lado);
  const suyos = abierto.vista[otro].activos.filter((suyo) => suyo && !suyo.debilitado);
  const contra = ataque.category === "Status" ? "" : suyos.map((suyo) => {
    const efi = eficaciaContra(ataque.type, tiposVisibles(suyo, "", otro));
    const textoEfi = efi === 0
      ? t("No le afecta")
      : efi > 1 ? t("Muy eficaz (×{n})", { n: efi }) : efi < 1 ? t("Poco eficaz (×{n})", { n: conDecimal(efi) }) : t("Eficacia normal");
    return `<p class="lucha-bocadillo-contra">${t("Contra {nombre}", { nombre: escaparHTML(suyo.nombre) })}: <b>${textoEfi}</b></p>`;
  }).join("");

  return `
    <div class="ficha ficha-ataque lucha-bocadillo-ataque" style="background:${coloresTipo[tipo] || "#888"}">
      <div class="ficha-titulo">
        ${iconoTipo(tipo)}
        <span>${escaparHTML(abierto.modulos.nombreAtaque(ataque.name))}</span>
        <span class="ficha-tipo">${escaparHTML(tiposEs[tipo] || tipo)}</span>
      </div>
      ${descripcion ? `<p>${escaparHTML(descripcion)}</p>` : ""}
      <div class="ficha-datos">
        <span>${escaparHTML(categoria)}</span>
        <span>${t("Potencia")}: ${ataque.basePower > 1 ? ataque.basePower : "—"}</span>
        <span>${t("Precisión")}: ${ataque.accuracy === true ? "—" : `${ataque.accuracy}%`}</span>
        <span>PP: ${datos.pp ?? "-"}/${datos.maxpp ?? "-"}</span>
        ${ataque.priority ? `<span>${t("Prioridad")}: ${ataque.priority > 0 ? "+" : ""}${ataque.priority}</span>` : ""}
        ${ataque.flags && ataque.flags.contact ? `<span>${t("Contacto")}</span>` : ""}
      </div>
      ${contra}
    </div>`;
}

function contenidoBocadillo(elemento) {
  if (!abierto) return "";
  const [que, lado, valor] = String(elemento.dataset.bocadillo || "").split(":");
  try {
    if (que === "ataque") return bocadilloAtaque(Number(lado), elemento, Number(valor) || 0);
    if (que === "hueco") return bocadilloPokemon(lado, Number(valor));
    // El que está en el campo (su ficha o su sprite)
    if (que === "pokemon") {
      const activo = activoEn(lado);
      return activo ? bocadilloPokemon(ladoDeSitio(lado), activo.posicion) : "";
    }
  } catch (error) {
    console.error("No se ha podido pintar el bocadillo", error);
  }
  return "";
}

// ---------- Los dos equipos, siempre a la vista ----------
//
// Encima del campo: tus seis y los seis del rival, con su retrato, su vida y su estado. Los
// debilitados, en gris; el que está en el campo, con un aro. Los del rival que aún no se conocen
// (sin vista previa), con «?». Cada uno tiene su bocadillo.

function huecoDeEquipo(lado, posicion) {
  const datos = datosDeHueco(lado, posicion);
  if (!datos) return "";
  if (!seConoce(lado, datos)) return `<span class="lucha-hueco desconocido" title="${t("Aún no ha salido")}">?</span>`;
  const { visto, activo } = datos;
  const psMax = visto ? visto.psMax : 1;
  const parte = visto ? (visto.debilitado ? 0 : visto.ps / (psMax || 1)) : 1;
  const estado = visto && visto.estado;
  const clases = ["lucha-hueco", visto && visto.debilitado ? "caido" : "", activo ? "en-campo" : ""].join(" ");
  return `
    <span class="${clases}" data-bocadillo="hueco:${lado}:${posicion}">
      ${retratoDe(lado, posicion)}
      <span class="lucha-ps ${claseBarra(parte)}"><span style="width: ${(parte * 100).toFixed(1)}%"></span></span>
      ${estado ? `<span class="lucha-hueco-estado estado-${estado}">${escaparHTML((abierto.modulos.ESTADOS[estado] || {}).corto || "")}</span>` : ""}
    </span>`;
}

function pintarEquipos() {
  for (const lado of ["p1", "p2"]) {
    const caja = vistaCombate.querySelector(`.lucha-equipo-fila[data-lado="${lado}"] .lucha-huecos`);
    if (!caja) continue;
    const posiciones = abierto.combate.sets[lado].map((set) => set.posicion);
    const html = posiciones.map((posicion) => huecoDeEquipo(lado, posicion)).join("");
    if (caja.dataset.html === html) continue;
    caja.dataset.html = html;
    caja.innerHTML = html;
  }
}

// ---------- Abrir y cerrar un combate ----------

// Los pies del Pokémon y sus trampas, en su plataforma del escenario (PUESTOS, js/lucha/escenario.js)
function ladoHTML(lado, clase) {
  const p = abierto.modulos.PUESTOS[clase];
  const porciento = (n) => `${(n * 100).toFixed(2)}%`;
  const claves = sitiosDe(lado);
  // En los dobles, los dos en la misma plataforma: tu primero a la izquierda; el del rival, a la derecha
  // (está de cara)
  const separar = (slot) => (claves.length < 2 ? 0 : (slot === 0 ? -1 : 1) * (clase === "mio" ? 1 : -1) * p.rx * 0.6);
  return `
    <div class="lucha-lado ${clase}" data-lado="${lado}">
      <div class="lucha-ficha-columna">
        <div class="lucha-fichas">${claves.map((clave) => `<div class="lucha-ficha-hueco" data-sitio="${clave}"></div>`).join("")}</div>
        <div class="lucha-condiciones"></div>
      </div>
      <div class="lucha-trampas" style="left: ${porciento(p.x - p.rx)}; width: ${porciento(2 * p.rx)}; top: ${porciento(p.y - p.ry)}; height: ${porciento(2 * p.ry)}"></div>
      ${claves.map((clave, slot) => `<div class="lucha-sprite" data-lado="${clave}" data-bocadillo="pokemon:${clave}" style="left: ${porciento(p.x + separar(slot))}; top: ${porciento(p.pies)}"></div>`).join("")}
    </div>`;
}

function esqueletoCombate(lucha) {
  const soy = quienSoy();
  const rival = rivalDe(lucha, soy);
  const locke = textoLocke(lucha);
  const miLado = ladoDe(lucha, soy);
  return `
    <div class="lucha-cabeza">
      <button type="button" class="boton-gris lucha-volver">${icono("atras")} ${t("Combates")}</button>
      <div class="lucha-cabeza-jugadores">
        ${fotoEn(lucha, soy)}<strong>${escaparHTML(nombreEn(lucha, soy))}</strong>
        <span class="lucha-vs">vs</span>
        <strong>${escaparHTML(nombreEn(lucha, rival))}</strong>${fotoEn(lucha, rival)}
      </div>
      <small class="lucha-cabeza-datos">${escaparHTML(textoFormato(lucha.formato))} · ${escaparHTML(textoNivel(lucha.nivel))}${locke ? ` · ${escaparHTML(locke)}` : ""}${lucha.practica ? ` · ${escaparHTML(TEXTOS_DIFICULTAD()[lucha.dificultad] || "")}` : ""}</small>
      <button type="button" class="boton-gris lucha-sonido" title="${t("Sonido")}"></button>
      <button type="button" class="boton-gris lucha-abandono" hidden title="${t("Lleva más de dos días sin jugar")}">${icono("trofeo")} ${t("Terminar")}</button>
      <button type="button" class="boton-gris lucha-pedir-cancelar" hidden title="${t("Si tu rival está de acuerdo, se cancela y no gana nadie")}">${icono("aspa")} ${t("Cancelar")}</button>
      <button type="button" class="boton-gris lucha-rendirse" hidden>${icono("bandera")} ${t("Rendirse")}</button>
    </div>
    <div class="lucha-cuerpo">
      <div class="lucha-principal">
        <div class="lucha-equipos-barra">
          <div class="lucha-equipo-fila mio" data-lado="${miLado}">
            <span class="lucha-equipo-nombre">${escaparHTML(nombreEn(lucha, soy))}</span>
            <div class="lucha-huecos"></div>
          </div>
          <div class="lucha-equipo-fila suyo" data-lado="${otroLado(miLado)}">
            <div class="lucha-huecos"></div>
            <span class="lucha-equipo-nombre">${escaparHTML(nombreEn(lucha, rival))}</span>
          </div>
        </div>
        <div class="lucha-arena ${abierto.dobles ? "dobles" : ""}">
          <canvas class="lucha-escena" aria-hidden="true"></canvas>
          <canvas class="lucha-nubes" aria-hidden="true"></canvas>
          <div class="lucha-campo-capa"></div>
          <div class="lucha-tiempo"></div>
          <span class="lucha-turno"></span>
          <span class="lucha-clima" hidden></span>
          ${ladoHTML(otroLado(miLado), "suyo")}
          ${ladoHTML(miLado, "mio")}
          <div class="lucha-previa-campo"></div>
          <div class="lucha-efectos"></div>
        </div>
        <div class="lucha-cancelacion" hidden></div>
        <div class="lucha-acciones"></div>
      </div>
      <aside class="lucha-lateral">
        <div class="lucha-registro">
          <h3>${icono("lista")} ${t("Registro")}</h3>
          <ol class="lucha-registro-lista"></ol>
        </div>
        <section class="lucha-cambios" hidden>
          <h3></h3>
          <div class="lucha-cambios-mini"></div>
        </section>
      </aside>
    </div>`;
}

// Los dibujitos en pixel art (js/lucha/pixeles.js) van como variables del campo, y --px es el tamaño de un
// píxel del escenario (180 de alto): con él, las púas, las rocas o la joya tera tienen píxeles del mismo
// tamaño que el paisaje
function ponerPixeles(arena, motor) {
  arena.style.setProperty("--px", String(Math.max(1, arena.clientHeight / 180)));
  if (arena.dataset.pixeles) return;
  arena.dataset.pixeles = "1";
  arena.style.setProperty("--px-pua", `url("${motor.urlPua(false)}")`);
  arena.style.setProperty("--px-pua-toxica", `url("${motor.urlPua(true)}")`);
  arena.style.setProperty("--px-roca", `url("${motor.urlRoca(false)}")`);
  arena.style.setProperty("--px-roca-acero", `url("${motor.urlRoca(true)}")`);
  arena.style.setProperty("--px-telarana", `url("${motor.urlTelarana()}")`);
}

function pintarBotonSonido() {
  const boton = vistaCombate.querySelector(".lucha-sonido");
  if (!boton || !abierto) return;
  const con = abierto.modulos.haySonido();
  boton.innerHTML = icono(con ? "sonido" : "silencio");
  boton.title = con ? t("Quitar el sonido") : t("Poner el sonido");
}

// También sin combate abierto (si no se pudo preparar): vuelve a la lista
function cerrarCombate() {
  if (abierto && abierto.dejar) abierto.dejar();
  if (abierto && abierto.observador) abierto.observador.disconnect();
  if (abierto && abierto.reloj) clearInterval(abierto.reloj);
  abierto = null;
  ocultarTooltip();
  vistaCombate.hidden = true;
  vistaCombate.innerHTML = "";
  vistaLista.hidden = false;
  pintarLista();
}

async function abrirCombate(id) {
  const lucha = buscarLucha(id);
  if (!lucha || lucha.estado === "reto") return;
  cerrarCombate();
  vistaLista.hidden = true;
  vistaCombate.hidden = false;
  vistaCombate.innerHTML = `<p class="lucha-aviso">${t("Cargando el motor de combate...")}</p>`;

  let motor;
  try {
    motor = await cargarMotor();
  } catch (error) {
    console.error(error);
    vistaCombate.innerHTML = `<p class="lucha-aviso error">${t("No se ha podido cargar el motor de combate. Prueba de nuevo.")}</p>`;
    return;
  }
  const actual = buscarLucha(id);
  if (!actual || vistaCombate.hidden) return;

  const espectador = !actual.practica && !actual.jugadores.includes(yo());
  const mira = actual.practica ? actual.jugadores[0] : espectador ? aQuienMiro(actual) : yo();
  const lado = ladoDe(actual, mira);
  let combate;
  try {
    combate = new motor.Combate(actual);
  } catch (error) {
    console.error(error);
    vistaCombate.innerHTML = `<p class="lucha-aviso error">${t("No se ha podido preparar el combate (algún equipo no vale para el motor).")}</p>
      <button type="button" class="boton-gris lucha-volver">${t("Volver a los combates")}</button>`;
    return;
  }

  abierto = {
    id, lucha: actual, lado, combate, modulos: motor,
    espectador, mira, dobles: Boolean(combate.dobles), parcial: null,
    lector: motor.crearLector({ miLado: lado, nombreRival: nombreEn(actual, rivalDe(actual, mira)) }),
    vista: nuevaVista(), registro: [], cola: [], historia: [], turnos: [], repeticion: null,
    primeraVez: true, rapido: false, reproduciendo: false, avanzando: false, enviando: false, especial: "", fuerza: "normal",
    sinTiempo: { p1: 0, p2: 0 }, perdioPorTiempo: "", tiempoMandado: -1, reintentoTiempo: 0
  };
  abierto.reloj = setInterval(ticReloj, 500);
  vistaCombate.innerHTML = esqueletoCombate(actual);
  const arena = vistaCombate.querySelector(".lucha-arena");
  motor.pintarEscena(arena, actual.id, actual.escena);
  ponerPixeles(arena, motor);
  abierto.efectos = motor.crearEfectos(arena);
  // Si cambia el tamaño del campo, los sprites se ajustan y el escenario se vuelve a pintar con su forma (este,
  // cuando se deja de cambiar: bordado tarda un poco, y mientras tanto el de antes se estira)
  let cuadro = 0;
  let espera = 0;
  const observador = new ResizeObserver(() => {
    cancelAnimationFrame(cuadro);
    cuadro = requestAnimationFrame(() => {
      ponerPixeles(arena, motor);
      for (const img of arena.querySelectorAll(".lucha-sprite img, .lucha-previa-sprite img")) ajustarSprite(img);
    });
    clearTimeout(espera);
    espera = setTimeout(() => {
      if (arena.isConnected) motor.pintarEscena(arena, actual.id, actual.escena);
    }, 150);
  });
  observador.observe(arena);
  abierto.observador = observador;
  pintarBotonSonido();
  if (motor.versionDistinta(actual)) {
    avisar(t("Este combate empezó con otra versión del motor: puede que no se pueda seguir."));
  }
  encolar(abierto.lector.leer(combate.lineasNuevas()));
  pintarCampo();
  pintarAcciones();

  if (actual.practica) {
    abierto.turnos = turnosDePractica();
    avanzar().catch((error) => console.error(error));
    return;
  }

  const esta = abierto;
  abierto.dejar = escucharTurnos(
    id,
    (turnos) => {
      if (esta !== abierto) return;
      abierto.turnos = turnos;
      avanzar().catch((error) => console.error(error));
    },
    (error) => {
      console.error("No se pueden leer los turnos", error);
      if (esta === abierto) avisar(t("No se pueden leer los turnos de este combate."));
    }
  );
}

// La lucha abierta ha cambiado en Firestore (el otro se ha rendido, la han borrado...)
function alCambiarLaAbierta() {
  if (!abierto || abierto.lucha.practica) return;
  const lucha = luchaPorId(abierto.id);
  if (!lucha) {
    cerrarCombate();
    return;
  }
  abierto.lucha = lucha;
  if (!abierto.reproduciendo) pintarAcciones();
  else pintarCancelacion();
}

// ---------- Botones ----------

async function alPulsarLista(e) {
  const fila = e.target.closest(".lucha-fila, .lucha-grande");
  const id = fila && fila.dataset.id;
  const ver = e.target.closest("[data-ver]");
  if (ver) return abrirTodo(ver.dataset.ver);
  if (e.target.closest(".lt-practicar")) {
    const aMedias = practicaAMedias();
    return aMedias ? abrirCombate(aMedias.id) : abrirPracticar();
  }
  if (e.target.closest(".lt-torneos")) return abrirTorneos();
  const deTorneo = e.target.closest(".lt-jugar-torneo");
  if (deTorneo) {
    if (dialogoTodo && dialogoTodo.open) dialogoTodo.close();
    const torneo = torneoPorId(deTorneo.dataset.torneo);
    const partido = torneo && miPartido(torneo);
    if (partido) jugarPartido(torneo, partido);
    return undefined;
  }
  const retarA = e.target.closest(".lucha-retar");
  if (retarA) {
    if (dialogoTodo && dialogoTodo.open) dialogoTodo.close();
    const { rival = "", locke = "", combate = "" } = retarA.dataset;
    return abrirDialogoRetar({ rival, locke: locke ? { id: locke, combate } : null });
  }
  if (!id) return;
  if (dialogoTodo && dialogoTodo.open && e.target.closest("button")) dialogoTodo.close();
  if (e.target.closest(".lucha-aceptar")) return abrirAceptar(id);
  if (e.target.closest(".lucha-abrir")) return abrirCombate(id);
  if (e.target.closest(".lucha-abandono")) return pedirAbandono(id);
  const rechazar = e.target.closest(".lucha-rechazar, .lucha-retirar, .lucha-quitar");
  if (rechazar) {
    const pregunta = rechazar.matches(".lucha-rechazar")
      ? t("¿Rechazar el reto?")
      : rechazar.matches(".lucha-retirar") ? t("¿Retirar el reto?") : t("¿Quitar este combate de la lista? Se quita para los dos.");
    const lucha = luchaPorId(id);
    if (rechazar.matches(".lucha-quitar") && lucha && !sePuedeQuitar(lucha)) {
      avisar(t("Todavía no se ha pagado la apuesta. Se puede quitar en cuanto se cobre (al abrirla quien ganó)."));
      return;
    }
    if (!(await confirmar(pregunta, { aceptar: rechazar.matches(".lucha-quitar") ? t("Quitar") : rechazar.matches(".lucha-rechazar") ? t("Rechazar") : t("Retirar") }))) return;
    (rechazar.matches(".lucha-rechazar") ? rechazarReto(id) : borrarLucha(id)).catch((error) => {
      console.error(error);
      avisar(t("No se ha podido. Prueba de nuevo."));
    });
  }
  return undefined;
}

// Terminar (y ganar) porque el otro lleva más de dos días sin jugar (si es de un locke, suma la victoria)
async function pedirAbandono(id) {
  const lucha = luchaPorId(id);
  if (!puedoGanarPorAbandono(lucha)) return;
  const rival = nombreEn(lucha, rivalDe(lucha, yo()));
  if (!(await confirmar(t("¿Terminar el combate? {nombre} lleva más de dos días sin jugar: lo ganas tú.", { nombre: rival }), { aceptar: t("Terminar") }))) return;
  try {
    const apuntado = await ganarPorAbandono(id);
    if (apuntado && lucha.locke) await sumarVictoriaCombate(lucha.locke.id, lucha.locke.combate, yo());
  } catch (error) {
    console.error(error);
    avisar(error.code === "permission-denied"
      ? t("Todavía no se puede (o faltan por publicar las reglas de Firestore).")
      : t("No se ha podido. Prueba de nuevo."));
  }
}

async function alPulsarCombate(e) {
  if (e.target.closest(".lucha-volver")) return cerrarCombate();
  if (e.target.closest(".lucha-abandono") && abierto) return pedirAbandono(abierto.id);
  if (!abierto) return undefined;
  if (e.target.closest(".lucha-revancha")) return abrirCombate(repetirPractica().id);
  if (e.target.closest(".lucha-otra-practica")) return abrirPracticar();
  if (e.target.closest(".lucha-saltar")) {
    abierto.rapido = true;
    return undefined;
  }
  const rep = e.target.closest("[data-rep]");
  if (rep && abierto.repeticion) {
    const repeticion = abierto.repeticion;
    const accion = rep.dataset.rep;
    if (accion === "auto") {
      repeticion.auto = !repeticion.auto;
      if (repeticion.auto) irATurno(repeticion.actual >= repeticion.segmentos.length ? 1 : repeticion.actual + 1, { animar: true });
      else pintarAcciones();
      return undefined;
    }
    repeticion.auto = false;
    if (accion === "inicio") irATurno(0);
    else if (accion === "atras") irATurno(repeticion.actual - 1);
    else if (accion === "adelante") irATurno(repeticion.actual + 1, { animar: true });
    else if (accion === "final") irATurno(repeticion.segmentos.length);
    return undefined;
  }
  const irTurno = e.target.closest(".lucha-ir-turno");
  if (irTurno && abierto.repeticion) {
    abierto.repeticion.auto = false;
    // El trozo de ese turno es el número del turno: se ve animado desde el final del anterior
    irATurno(Number(irTurno.dataset.turno) + 1, { animar: true });
    return undefined;
  }
  if (e.target.closest(".lucha-sonido")) {
    abierto.modulos.ponerSonido(!abierto.modulos.haySonido());
    pintarBotonSonido();
    return undefined;
  }
  if (e.target.closest(".lucha-atras-eleccion")) return atrasEnDobles();
  const objetivo = e.target.closest("[data-objetivo]");
  if (objetivo && abierto.dobles && abierto.parcial && abierto.parcial.apuntando) {
    ocultarTooltip();
    const { slot, eleccion } = abierto.parcial.apuntando;
    return ponerParte(slot, conObjetivo(eleccion, objetivo.dataset.objetivo));
  }
  if (e.target.closest(".lucha-cancelar-eleccion")) {
    const { id, combate, lado } = abierto;
    abierto.parcial = null;
    try {
      await cancelarEleccion(id, combate.decisiones, `s${numeroDe(lado)}`);
    } catch (error) {
      console.error(error);
      // Lo normal: el rival acababa de elegir y ya no se puede
      avisar(t("Ya no se puede cancelar: tu rival acaba de elegir."));
    }
    return undefined;
  }
  const cancelacion = e.target.closest(".lucha-pedir-cancelar, .lucha-no-cancelar, .lucha-si-cancelar");
  if (cancelacion && !cancelacion.disabled) return alPulsarCancelacion(cancelacion);
  if (e.target.closest(".lucha-rendirse")) {
    const { id, lucha } = abierto;
    if (!(await confirmar(t("¿Rendirte? El combate lo gana tu rival."), { aceptar: t("Rendirse"), peligro: true }))) return undefined;
    if (lucha.practica) {
      terminarPractica(MAQUINA, lucha.jugadores[0]);
      if (abierto && abierto.id === id) {
        abierto.lucha = practicaPorId(id);
        pintarAcciones();
      }
      return undefined;
    }
    try {
      const ganador = await rendirse(id);
      if (ganador && lucha.locke) await sumarVictoriaCombate(lucha.locke.id, lucha.locke.combate, ganador);
    } catch (error) {
      console.error(error);
      avisar(t("No se ha podido. Prueba de nuevo."));
    }
    return undefined;
  }
  const especial = e.target.closest("[data-especial]");
  if (especial) {
    abierto.especial = abierto.especial === especial.dataset.especial ? "" : especial.dataset.especial;
    pintarAcciones();
    return undefined;
  }
  const primero = e.target.closest("[data-primero]");
  if (primero && !primero.disabled) {
    ocultarTooltip();
    const total = abierto.combate.peticion(abierto.lado).side.pokemon.length;
    const lider = Number(primero.dataset.primero);
    // En los dobles salen dos: se eligen de uno en uno
    let lideres = [lider];
    if (abierto.dobles) {
      const parcial = parcialDobles();
      if (!parcial.lideres.includes(lider)) parcial.lideres.push(lider);
      if (parcial.lideres.length < Math.min(2, total)) return pintarAcciones();
      lideres = parcial.lideres;
    }
    const orden = [...lideres, ...Array.from({ length: total }, (_, i) => i + 1).filter((n) => !lideres.includes(n))];
    return elegir(`team ${orden.join("")}`);
  }
  const opcion = e.target.closest("[data-eleccion]");
  if (opcion && !opcion.disabled && opcion.getAttribute("aria-disabled") !== "true") {
    ocultarTooltip();
    let eleccion = opcion.dataset.eleccion;
    if (eleccion.startsWith("move") && abierto.especial) eleccion += ` ${abierto.especial}`;
    return abierto.dobles ? elegirEnDobles(eleccion) : elegir(eleccion);
  }
  return undefined;
}

function alPulsarRetar(e) {
  if (e.target.closest(".lucha-retar-cancelar")) return dialogoRetar.close();
  if (e.target.closest(".lucha-retar-ok")) return enviarReto();
  const elegirBoton = e.target.closest(".lucha-retar-elegir");
  if (elegirBoton) return elegirEquipoParaLucha(elegirBoton).catch((error) => console.error(error));
  const nivel = e.target.closest("[data-nivel]");
  if (nivel) {
    retando.nivel = nivel.dataset.nivel;
    return pintarRetar();
  }
  const dificultad = e.target.closest("[data-dificultad]");
  if (dificultad) {
    retando.dificultad = dificultad.dataset.dificultad;
    return pintarRetar();
  }
  const rivalMaquina = e.target.closest("[data-rival-maquina]");
  if (rivalMaquina) {
    retando.rivalMaquina = rivalMaquina.dataset.rivalMaquina;
    return pintarRetar();
  }
  const previa = e.target.closest("[data-previa]");
  if (previa) {
    retando.vistaPrevia = previa.dataset.previa === "si";
    return pintarRetar();
  }
  const apuesta = e.target.closest("[data-apuesta]");
  if (apuesta && !apuesta.disabled) {
    retando.apuestaLibre = false;
    retando.apuesta = Number(apuesta.dataset.apuesta) || 0;
    return pintarRetar();
  }
  const mirar = e.target.closest("[data-mirar]");
  if (mirar) {
    retando.mirar = mirar.dataset.mirar === "si";
    return pintarRetar();
  }
  const tiempo = e.target.closest("[data-tiempo]");
  if (tiempo) {
    retando.tiempo = tiempo.dataset.tiempo === "si";
    return pintarRetar();
  }
  const dobles = e.target.closest("[data-dobles]");
  if (dobles) {
    retando.dobles = dobles.dataset.dobles === "si";
    return pintarRetar();
  }
  const tera = e.target.closest("[data-tera]");
  if (tera) {
    retando.tera = tera.dataset.tera === "si";
    return pintarRetar();
  }
  const escena = e.target.closest("[data-escena]");
  if (escena) {
    retando.escena = escena.dataset.escena;
    return pintarRetar();
  }
  return undefined;
}

function alCambiarRetar(e) {
  if (e.target.matches(".lucha-retar-amigo")) {
    retando.rival = e.target.value;
    retando.locke = null;
  } else if (e.target.matches(".lucha-retar-locke")) {
    const [id, combate] = e.target.value.split("|");
    retando.locke = id ? { id, combate } : null;
  } else if (e.target.matches(".lucha-retar-gen")) {
    retando.gen = Number(e.target.value) || 9;
  } else if (e.target.matches(".lucha-apuesta-otra")) {
    // Lo que quieras, entero, hasta lo que tienes
    retando.apuesta = Math.max(0, Math.min(miSaldo(), Math.floor(Number(e.target.value) || 0)));
    retando.apuestaLibre = retando.apuesta > 0;
  } else return;
  pintarRetar();
}

// ---------- Desde la campana ----------

export function abrirLucha(id) {
  const lucha = luchaPorId(id);
  if (!lucha) return;
  if (lucha.estado === "reto" && lucha.jugadores[1] === yo()) abrirAceptar(id);
  else abrirCombate(id);
}

// ---------- Arranque ----------

// Un partido de torneo: la ventana de retar con el rival y las reglas del torneo
function jugarPartido(torneo, partido) {
  const rival = partido.a === yo() ? partido.b : partido.a;
  return abrirDialogoRetar({ rival, torneo: { id: torneo.id, partido: partido.clave }, mirar: true });
}

export function iniciar() {
  seccion = document.querySelector("#vista-lucha");
  vistaLista = seccion.querySelector(".lucha-inicio");
  vistaCombate = seccion.querySelector(".lucha-combate");
  dialogoRetar = document.querySelector("#dialogo-lucha-retar");
  dialogoTodo = document.querySelector("#dialogo-lucha-todo");
  dialogoTodo.addEventListener("click", (e) => {
    if (e.target.closest(".lt-todo-cerrar")) return dialogoTodo.close();
    alPulsarLista(e).catch((error) => console.error(error));
    return undefined;
  });

  vistaLista.addEventListener("click", (e) => {
    alPulsarLista(e).catch((error) => console.error(error));
  });
  vistaCombate.addEventListener("click", (e) => {
    alPulsarCombate(e).catch((error) => console.error(error));
  });
  activarTooltips(vistaCombate, "[data-bocadillo]", contenidoBocadillo, () => 250);
  // Cada sprite, a su tamaño en cuanto carga
  vistaCombate.addEventListener("load", (e) => {
    if (e.target instanceof HTMLImageElement && e.target.closest(".lucha-sprite, .lucha-previa-sprite")) ajustarSprite(e.target);
  }, true);
  vistaCombate.addEventListener("input", (e) => {
    if (!e.target.matches(".lucha-rep-barra") || !abierto || !abierto.repeticion) return;
    abierto.repeticion.auto = false;
    irATurno(Number(e.target.value), { controles: false });
  });
  vistaCombate.addEventListener("change", (e) => {
    if (e.target.matches(".lucha-rep-barra") && abierto && abierto.repeticion) pintarAcciones();
  });
  dialogoRetar.addEventListener("click", alPulsarRetar);
  dialogoRetar.addEventListener("change", alCambiarRetar);

  // Torneos: la ventana (./torneos.js) y lo que cambia en el tablero (tu partido, el número del botón)
  iniciarVentanaTorneos({
    jugar: jugarPartido,
    ver: (id) => {
      const lucha = luchaPorId(id);
      if (lucha && lucha.estado === "reto" && lucha.jugadores[1] === yo()) abrirAceptar(id);
      else abrirCombate(id);
    }
  });
  alCambiarTorneos(() => {
    if (!vistaLista.hidden && !seccion.hidden && !abierto) pintarLista();
  });

  alCambiarLuchas(() => {
    if (abierto) alCambiarLaAbierta();
    if (!vistaLista.hidden) pintarLista();
  });
  alCambiarPerfilesAmigos(() => {
    if (!vistaLista.hidden) pintarLista();
  });
  // Los combates pendientes salen de los lockes
  alCambiarLockes(() => {
    if (!vistaLista.hidden && !seccion.hidden) pintarLista();
  });
}

export function mostrar() {
  if (!abierto) pintarLista();
}
