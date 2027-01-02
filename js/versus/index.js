// Sección «Lockes»: el marcador compartido de un locke.
//
// Creas un locke, le pones nombre, tipo, juego y vidas, y eliges a qué amigos invitas. Hasta
// que no aceptan (desde las notificaciones) salen marcados como pendientes. A partir de ahí
// todos veis el mismo marcador: si uno pierde una vida la quita y a los demás les cambia en
// pantalla al momento.
//
// Cada locke tiene el lápiz, que abre la misma ventana que «Nuevo locke» ya rellena, y (solo
// para quien lo creó) la papelera. En la ventana quien lo creó cambia los datos del principio
// o lo borra, y cualquiera de dentro puede meter a más gente o echar a quien no ha contestado.
//
// Aquí solo está la pantalla. Los datos y las escrituras están en js/comun/lockes.js.

import { icono } from "../comun/iconos.js";
import { escaparHTML, fechaLarga } from "../comun/utilidades.js";
import { claseMarcoDe, fondoVisualDe, plantillaTituloDeUid } from "../comun/fichas.js";
import { hayNube, usuarioActual } from "../comun/nube.js";
import { leer, escribir } from "../comun/almacen.js";
import { CLAVES_JUEGO, CLAVE_MULTIPLICADOR_CAPS, CLAVE_HIERBA_RUTAS } from "../comun/selector-juego.js";
import {
  plantillaCampoJuego, activarCamposJuego, leerCampoJuego, nombreJuego, juegoConDatos
} from "../comun/campo-juego.js";
import { irA } from "../navegacion.js";
import {
  rutasPropias, capsPropios, copiaRutasParaLocke, copiaCapsParaLocke
} from "../comun/personalizados.js";
import { iniciarCementerio, abrirCementerio, abrirMuerte, totalMuertos, retratoMuerto, nombreMuerto } from "./cementerio.js";
import { iniciarActividad, abrirActividad } from "./actividad.js";
import { iniciarCronica, abrirCronica } from "./cronica.js";
import { iniciarEvoluciones, abrirEvoluciones } from "./evoluciones.js";
import { iniciarSoulLink, abrirSoulLink, plantillaAvisosSoulLink, hayAvisosSoulLink, accionSoulLink } from "./soullink.js";
import {
  ID_GENERALES, NOMBRE_GENERALES, CONJUNTOS_HECHOS, ID_HECHO, conjuntos, copiaParaLocke, normasDeLocke, normasCompletas
} from "../comun/normas.js";
import {
  tiposDe, miPerfilOProvisional, fallaElPerfil, amigosAceptados, perfilesDe, fallaLasAmistades,
  colorDeTipo
} from "../comun/perfiles.js";
import {
  alCambiarLockes, misLockes, invitacionesALockes, estadoDe, fallaLosLockes, soyCreador,
  crearLocke, editarLocke, invitarALocke, quitarDeLocke, sePuedenCambiarVidas,
  cambiarNumero, borrarLocke, enlaceParaSeguir, lockePorId, nuevoIdCadena, vidasDeLaSiguienteEtapa, pokemonQuePasan,
  hayEtapaSiguiente, crearSiguienteEtapa, siguenEnLaCadena, sePuedeRepetir, numeroDeIntento, intentosDe, crearOtroIntento, estaEliminado, combatesDe, victoriasDe, medallasDe, cambiarMedallas,
  muertosDe, conKanto, puestosDe, puestoFinal, elegirLockeDeProgreso, aceptarLocke, rechazarLocke,
  APUESTAS_LOCKE, boteDe, cobraLaApuesta, sePuedeBorrarLocke, rendirseEnLocke, seHaRendido, equipoVisto
} from "../comun/lockes.js";
import { estaArchivado, archivarLocke, recuperarLocke, diasParado } from "../comun/archivo-lockes.js";
import { saldo } from "../comun/fichas.js";
import { alCambiarMiPerfil, miPerfil, guardarMiPerfil } from "../comun/perfiles.js";
import { nombreDeJuego } from "../comun/juegos.js";
import { montarPanel, mostrarPanel, ocultarPanel, filtrarPanel } from "./panel.js";
import { abrirCapa, cerrarCapa } from "../comun/atras.js";
import { kantoEnCaps, cambiarKantoEnCaps } from "../levelcaps/datos.js";
import { medallasDelLocke, marcarGimnasios, tienePruebas, rotuloDeMedallas, tituloDeMedalla } from "../comun/medallas.js";
import { partidaDe, sePuedeLeer } from "../partida/partidas.js";
import {
  iniciarCombates, plantillaCombates, plantillaRom, plantillaSalon, abrirCombate, abrirTerminar, abrirSalon,
  alternarRom
} from "./combates.js";
import { iniciarPartida, plantillaPartida, plantillaJugar, accionPartida } from "./partida.js";
import { REGLAS_ARBITRO, MONOTIPO_LIBRE, arbitroLimpio } from "../partida/arbitro.js";
import { TIPOS_ES } from "../comun/tipos.js";
import { completarReglas, hayAlgo, misReglas, normasGuardadas, resumenNormas, hierbaEnPueblos } from "../randomizer/reglas.js";
import { confirmar, avisar } from "../comun/ventanas.js";
import { campoNumero } from "../comun/numero.js";
import { caraDePokemon } from "../comun/elegir-equipo.js";
import { casillasDeEquipo } from "./casilla-poke.js";
import { t, LOCALE } from "../comun/idioma.js";
import { crearPestanas } from "../movil.js";
import { recordar, recordado, aTiempo } from "../comun/recordar.js";
import { abrirEnlaceInvitacion } from "./enlace-invitacion.js";
import { ponerAlDiaEnlace } from "../comun/invitaciones.js";
import { iniciarBuscar, abrirBuscar, abrirPlazas } from "./buscar.js";
import { MAX_JUGADORES, MAX_FRASE, buscarGente, dejarDeBuscar, miBusqueda, miAnuncio, sigueBuscando } from "../comun/busca-gente.js";
import { explicarFallo, faltanEnGrupo, miRol, miSilencio, soyAdministrador } from "../comun/foro.js";
import { TIPO_SEMANA, PLAZAS, PLAZAS_MAX, PREMIO, PREMIO_MAX, carasDeLaSemana, claveDe, esPlantilla, loMio, ofrecerSemana, plazasDe } from "../comun/semana.js";
import { abrirGestion, plantillaComoVan, plantillaPorRevisar, plantillaPremio } from "./semana.js";
import { PREPARADAS, preparadaPorId } from "./semanas-preparadas.js";
import { TEXTOS_ARBITRO } from "../partida/infracciones.js";
import { abrirPerfilDe } from "../perfil.js";
import { hoy } from "../comun/fichas.js";
import { alCambiarAvisosForo, solicitudesDe } from "../comun/avisos-foro.js";

let seccion = null;
let lista = null;
let aviso = null;
let dialogo = null;
let botonNuevo = null;
let botonBuscar = null; // «Buscar lockes» (./buscar.js)
let botonVolver = null; // «Lockes» (volver a la lista): en la barra, en el sitio de «Nuevo locke», con un locke abierto
let barra = null;      // la barra de arriba (el nombre, Nuevo locke, aviso, pestañas, vista)
let pestanasMovil = null; // «Partida | Actividad y chat» del móvil
let panelLocke = null; // el panel de la derecha de un locke abierto (js/versus/panel.js)

const VIDAS_POR_DEFECTO = 10;

let invitables = []; // perfiles que salen para invitar, para copiar su nombre y su foto
let elegidos = [];   // los que se van a meter al guardar (perfiles)
let conEnlace = false; // al crear: sacar también el enlace para que entre quien lo abra (./enlace-invitacion.js)
let dialogoElegir = null;
let editando = null; // id del locke que se está editando, o null si se está creando uno

// ---------- Pintar ----------
//
// Cada jugador tiene dos cifras con su etiqueta: Victorias (los combates ganados contra los
// demás) y Vidas. Los botones de +/- solo salen en TU bloque: las de los demás se ven pero
// no se tocan (y aunque alguien lo intentase a mano, las reglas de Firestore lo rechazan).

function botonesCifra(campo, editable, contenido, textoMenos, textoMas) {
  if (!editable) return `<span class="locke-valor">${contenido}</span>`;
  return `
    <button class="menos" data-campo="${campo}" aria-label="${textoMenos}" title="${textoMenos}">${icono("menos")}</button>
    <span class="locke-valor">${contenido}</span>
    <button class="mas" data-campo="${campo}" aria-label="${textoMas}" title="${textoMas}">${icono("mas")}</button>`;
}

// Con combates, las victorias son los combates ganados: no se suman a mano
function plantillaCifras(locke, uid, editable) {
  const victorias = victoriasDe(locke, uid);
  const victoriasAMano = editable && !combatesDe(locke).length;
  const vidas = locke.vidasIlimitadas ? "∞" : (locke.vidas || {})[uid] || 0;
  // En el de la semana cada uno juega solo: no hay combates que ganar
  const conVictorias = !locke.semana;

  // Fuera del locke (perdió la vida cero): las victorias se quedan como estaban y en las vidas,
  // una calavera. Solo le queda el «+», por si fue sin querer.
  if (estaEliminado(locke, uid)) {
    return `
      <div class="locke-cifras">
        ${conVictorias ? `<div class="locke-cifra victorias">
          <span class="locke-etiqueta">${icono("espadas")} ${t("Victorias")}</span>
          <div class="locke-numero marcador">${botonesCifra("marcador", false, victorias)}</div>
        </div>` : ""}
        <div class="locke-cifra vidas">
          <span class="locke-etiqueta">${icono("corazon")} ${t("Vidas")}</span>
          <div class="locke-numero vidas">
            <span class="locke-valor locke-sin-vidas">${icono("calavera")}</span>
            ${editable ? `<button class="mas" data-campo="vidas" aria-label="${t("Recuperar la vida cero")}" title="${t("Recuperar la vida cero")}">${icono("mas")}</button>` : ""}
          </div>
        </div>
      </div>`;
  }

  return `
    <div class="locke-cifras">
      ${conVictorias ? `<div class="locke-cifra victorias">
        <span class="locke-etiqueta">${icono("espadas")} ${t("Victorias")}</span>
        <div class="locke-numero marcador">
          ${botonesCifra("marcador", victoriasAMano, victorias, t("Quitar una victoria"), t("Sumar una victoria"))}
        </div>
      </div>` : ""}
      <div class="locke-cifra vidas ${locke.vidasIlimitadas ? "ilimitadas" : ""} ${vidas === 0 ? "vida-cero" : ""}">
        <span class="locke-etiqueta">${icono("corazon")} ${t("Vidas")}</span>
        <div class="locke-numero vidas">
          ${botonesCifra("vidas", editable && !locke.vidasIlimitadas, vidas, vidas === 0 ? t("Perder la vida cero") : t("Quitar una vida"), t("Sumar una vida"))}
        </div>
      </div>
    </div>`;
}

// Las medallas del juego del locke, apagadas hasta que se consiguen. Se encienden solas con la
// partida vinculada; en tu tarjeta, además, se pueden pulsar (si no la tienes vinculada). En Alola son las pruebas, y las
// tuyas se pueden pulsar también con el locke terminado
function versionDeMedallas(locke, uid) {
  const { version } = medallasDe(locke, uid);
  if (version || uid !== usuarioActual().uid) return version;
  return (partidaDe(locke.id) || {}).version || "";
}

function plantillaMedallas(locke, uid, editable) {
  const lista = medallasDelLocke(locke, versionDeMedallas(locke, uid));
  if (!lista.length) return "";
  const tiene = new Set(medallasDe(locke, uid).tiene);
  // Hasta 8, en una fila; las pruebas de Alola (11 o 12), en dos de seis; 16 (con Kanto), en dos de ocho
  const columnas = lista.length > 8 && lista.length <= 12 ? 6 : 8;
  const etiqueta = editable ? "button" : "span";
  const medallas = lista.map((m) => {
    const conseguida = tiene.has(m.indice);
    const titulo = escaparHTML(tituloDeMedalla(m, conseguida));
    return `
      <${etiqueta} class="locke-medalla ${conseguida ? "conseguida" : ""}" ${editable ? `type="button" data-medalla="${m.indice}"` : ""}
        title="${titulo}" aria-label="${titulo}"><img src="${escaparHTML(m.imagen)}" alt="" loading="lazy"></${etiqueta}>`;
  });
  return `
    <div class="locke-medallas ${lista.length > 8 ? "dos-filas" : ""}">
      <span class="locke-etiqueta">${icono("escudo")} ${rotuloDeMedallas(locke.juego)} · ${[...tiene].filter((i) => i < lista.length).length}/${lista.length}</span>
      <div class="locke-medallas-lista" style="--columnas: ${columnas}">${medallas.join("")}</div>
    </div>`;
}

// Pulsar una medalla de tu tarjeta: la consigues o la quitas, y su gimnasio en «Level caps» igual
function alternarMedalla(locke, indice) {
  const usuario = usuarioActual();
  const tiene = new Set(medallasDe(locke, usuario.uid).tiene);
  const conseguida = !tiene.has(indice);
  if (conseguida) tiene.add(indice);
  else tiene.delete(indice);
  const terminado = locke.estado === "cerrado";
  if (!terminado) marcarGimnasios(locke.juego, [indice], conseguida, locke.id);
  return cambiarMedallas(locke.id, [...tiene], versionDeMedallas(locke, usuario.uid), { terminado });
}

// En la ficha de los demás, donde en la tuya va la partida: el mismo recuadro del equipo pero
// con sus caídos (los últimos, con su cuenta), y a la derecha su actividad. Lo que se ve ya está
// en el cementerio, así que no destapa nada en un randomlocke. Con «Partidas a la vista» (visible,
// js/comun/lockes.js), su equipo, si tiene la partida vinculada.
const CAIDOS_VISIBLES = 6;

function plantillaCaidos(locke, uid) {
  const actividad = `<button class="locke-fila-lado locke-actividad-de" title="${t("Ver su actividad")}">${icono("actividad")}</button>`;
  const equipo = equipoVisto(locke, uid);
  if (equipo) {
    return `
    <div class="locke-partida locke-fila">
      <div class="locke-fila-ancho locke-fila-casillas" title="${t("Equipo de la partida")}">${casillasDeEquipo(equipo)}</div>
      ${actividad}
    </div>`;
  }
  const muertos = muertosDe(locke, uid);
  // Seis casillas como las de tu equipo: la primera, la calavera (gris si aún no ha muerto nadie),
  // y las otras cinco, sus últimas bajas (la última, primero)
  const ultimos = muertos.slice(-(CAIDOS_VISIBLES - 1)).reverse();
  const casillas = `<span class="locke-tarjeta-poke cuenta">${icono("calavera")}</span>` +
    Array.from({ length: CAIDOS_VISIBLES - 1 }, (_, i) =>
      ultimos[i]
        ? `<span class="locke-tarjeta-poke caido" title="${escaparHTML(nombreMuerto(ultimos[i]))}">${retratoMuerto(ultimos[i])}</span>`
        : `<span class="locke-tarjeta-poke hueco"></span>`
    ).join("");
  const caidos = muertos.length
    ? `<button class="locke-fila-ancho locke-fila-casillas locke-caidos" title="${t("Ver cementerio")} (${muertos.length})">${casillas}</button>`
    : `<div class="locke-fila-ancho locke-fila-casillas locke-caidos vacio" title="${t("Sin bajas")}">${casillas}</div>`;

  return `
    <div class="locke-partida locke-fila">
      ${caidos}
      ${actividad}
    </div>`;
}

// Quién va 1.º, 2.º y 3.º en un locke en marcha (puestosDe, js/comun/lockes.js): un galardón de oro,
// plata o bronce colgado del borde de arriba de su ficha, a la derecha: la cinta sale por detrás de
// la ficha y la medalla queda delante. La primera vez que se ve (y cada vez que alguien cambia de
// puesto) sale de detrás de la ficha y se pone delante. En el resumen, una medallita en la foto.
// El porqué, al pasar el ratón.
const PUESTOS = { 1: t("1.º"), 2: t("2.º"), 3: t("3.º") };
const vistos = new Map(); // `${locke}:${uid}` → el puesto que se enseñó: solo se anima lo nuevo

// «Va 1.º · victorias: 5 (en toda la cadena)»
function porQue(ranking, uid, puesto) {
  if (ranking.criterio === "vidas") return t("Va {puesto}: más vidas", { puesto });
  if (ranking.criterio === "bajas") return t("Va {puesto}: menos bajas", { puesto });
  return `${t("Va {puesto}", { puesto })} · ${t("victorias: {n}", { n: ranking.victorias[uid] })}${ranking.cadena ? ` ${t("(en toda la cadena)")}` : ""}`;
}

function plantillaPuesto(locke, uid, resumen = false) {
  // Ya cerrado: el puesto con el que acabó (el ganador, con la corona bordada en vez del número)
  const cerrado = locke.estado === "cerrado";
  if (cerrado && resumen === true) return "";
  const ranking = cerrado ? null : puestosDe(locke);
  const puesto = cerrado ? puestoFinal(locke, uid) || (locke.ganador === uid ? 1 : 0) : ranking && ranking.puestos[uid];
  if (!puesto || puesto > 3) return "";
  const texto = escaparHTML(cerrado
    ? puesto === 1 ? t("Ganador") : t("Acabó {puesto}", { puesto: PUESTOS[puesto] })
    : porQue(ranking, uid, PUESTOS[puesto]));
  const marca = cerrado && puesto === 1 ? icono("corona") : puesto;
  if (resumen === true) return `<span class="locke-resumen-galardon puesto-${puesto}" data-puesto="${puesto}" title="${texto}" role="img" aria-label="${texto}"></span>`;
  const clave = `${locke.id}:${uid}`;
  const entra = vistos.get(clave) !== puesto ? "entra" : "";
  vistos.set(clave, puesto);
  const galardon = `
    <span class="locke-galardon-cinta puesto-${puesto} ${entra}" aria-hidden="true"></span>
    <span class="locke-galardon puesto-${puesto} ${entra}" title="${texto}" role="img" aria-label="${texto}">${marca}</span>`;
  // En el banner de la ficha (locke abierto): en la esquina, colgado del borde de arriba
  return resumen === "banner" ? `<span class="locke-puesto-banner">${galardon}</span>` : galardon;
}

function plantillaJugador(locke, uid) {
  const usuario = usuarioActual();
  const nombre = escaparHTML((locke.nombres || {})[uid] || t("Jugador"));
  const foto = (locke.fotos || {})[uid] || "";
  const cerrado = locke.estado === "cerrado";
  const gano = locke.ganador === uid;
  const pendiente = estadoDe(locke, uid) === "pendiente";
  const esMio = uid === usuario.uid;
  const eliminado = !gano && estaEliminado(locke, uid);

  return `
    <div class="locke-jugador ${gano ? "ganador" : ""} ${pendiente ? "pendiente" : ""} ${esMio ? "mio" : ""} ${eliminado ? "eliminado" : ""}"
         data-uid="${escaparHTML(uid)}">
      <div class="locke-persona ${fondoVisualDe(uid).clase}" style="${fondoVisualDe(uid).estilo}">
        <div class="locke-cara ${claseMarcoDe(uid)}" data-perfil="${escaparHTML(uid)}" title="${t("Ver perfil")}">
          ${foto ? `<img src="${escaparHTML(foto)}" alt="" referrerpolicy="no-referrer" data-respaldo="" data-quitar-si-falla>` : ""}
          ${eliminado ? `<span class="locke-cara-fuera">${icono("calavera")}</span>` : ""}
        </div>
        <div class="locke-nombre-caja">
          <div class="locke-nombre-fila">
            <span class="locke-quien">${nombre}${esMio ? ` <small>(${t("tú")})</small>` : ""}</span>
            ${eliminado ? `<span class="locke-eliminado">${t("Eliminado")}</span>` : ""}
          </div>
          ${plantillaTituloDeUid(uid, "pequeno")}
        </div>
        ${pendiente ? `<span class="locke-pendiente">${t("Sin contestar")}</span>` : ""}
        ${pendiente ? "" : plantillaPuesto(locke, uid, "banner")}
      </div>

      ${plantillaCifras(locke, uid, esMio && !cerrado)}
      ${pendiente ? "" : plantillaMedallas(locke, uid, esMio && (!cerrado || tienePruebas(locke.juego)) && !(locke.semana && sePuedeLeer(locke)))}
      <div class="locke-jugador-parte">
        ${esMio && !pendiente ? plantillaPartida(locke) : ""}
        ${!esMio && !pendiente && !cerrado && sePuedeLeer(locke) ? plantillaCaidos(locke, uid) : ""}
        ${cerrado && !pendiente ? plantillaSalon(locke, uid, esMio) : ""}
      </div>
      ${pendiente ? "" : `<div class="locke-jugador-rom">${plantillaRom(locke, uid, esMio && !cerrado && !eliminado)}${esMio ? plantillaJugar(locke) : ""}</div>`}
    </div>`;
}

// Atajos del pie: a sus Rutas y sus Level caps si es un juego de la web, a sus normas si tiene,
// a su cementerio y a su actividad
function plantillaAtajos(locke, arriba = false) {
  const normas = normasCompletas(normasDeLocke(locke)).length;

  const rutas = destinoDe(locke, "rutas");
  const caps = destinoDe(locke, "caps");
  const atajos = `
    ${rutas ? `<button class="locke-ir" data-ir="rutas" data-juego="${escaparHTML(rutas)}">${icono("mapa")} ${t("Rutas")}</button>` : ""}
    ${caps ? `<button class="locke-ir" data-ir="levelcaps" data-juego="${escaparHTML(caps)}">${icono("escudo")} Level caps</button>` : ""}`;

  const etiqueta = arriba ? "div" : "footer";
  return `
    <${etiqueta} class="locke-juego ${arriba ? "locke-atajos-arriba" : ""}">
      ${atajos}
      ${normas ? `<button class="locke-ir" data-ir="normas">${icono("libro")} ${t("Normas")} (${normas})</button>` : ""}
      <button class="locke-ir" data-ir="evoluciones" title="${t("Las evoluciones que cambia el randomizer en tu ROM")}">${icono("mega")} ${t("Evoluciones")}</button>
      ${locke.randomizer && locke.estado !== "cerrado" ? `<button class="locke-ir" data-ir="randomizer">${icono("mezclar")} ${t("Randomizar mi ROM")}</button>` : ""}
      <button class="locke-ir" data-ir="cementerio">${icono("calavera")} ${t("Cementerio")} (${totalMuertos(locke)})</button>
      ${locke.soulLink ? `<button class="locke-ir" data-ir="soullink" title="${t("Las capturas unidas de cada zona")}">${icono("enlace")} Soul Link</button>` : ""}
      ${locke.publico && !locke.semana ? `<button class="locke-ir" data-ir="seguir" title="${t("Copiar el enlace para seguidores")}">${icono("enlace")} ${t("Enlace")}</button>` : ""}
      ${locke.estado === "cerrado" ? `<button class="locke-ir" data-ir="cronica">${icono("trofeo")} ${t("Crónica")}</button>` : ""}
    </${etiqueta}>`;
}

// En uno tuyo que busca gente: cuántos faltan y, si alguien ha pedido plaza, cuántos (abre ./buscar.js, abrirPlazas)
function botonPlazas(locke) {
  const busqueda = soyCreador(locke) && miBusqueda("locke", locke.id);
  const piden = busqueda ? solicitudesDe(busqueda.id).length : 0;
  if (!busqueda || (!sigueBuscando(busqueda) && !piden)) return "";
  const faltan = faltanEnGrupo(busqueda);
  return `<button type="button" class="locke-publico locke-plazas ${piden ? "piden" : ""}">${icono("personaMas")} ${
    piden ? t("Quieren entrar ({n})", { n: piden }) : `${t("Busca gente")} · ${t(faltan === 1 ? "Falta 1" : "Faltan {n}", { n: faltan })}`}</button>`;
}

function plantillaLocke(locke, resumido = false, combatesAparte = false) {
  const cerrado = locke.estado === "cerrado";
  const tipo = locke.tipo || { nombre: "Locke", color: "#3498db" };
  const juego = nombreJuego(locke);

  // Cerrado sin ganador: nadie se pasó la ROM
  const resultado = !cerrado ? "" : locke.ganador
    ? `${icono("corona")} ${t("Ganó {nombre}", { nombre: escaparHTML((locke.nombres || {})[locke.ganador] || t("alguien")) })}`
    : `${icono("aspa")} ${t("Nadie ganó")}`;
  const fecha = cerrado && locke.fechaFin ? ` · ${escaparHTML(fechaLarga(locke.fechaFin))}` : "";

  // Un locke cerrado ya no se toca, salvo para que quien lo creó pueda borrarlo.
  // resumido: en la lista resumida, solo la franja de arriba (pulsándola se abre el locke)
  // (El de la semana, igual para todos: solo lo cambia el administrador, en el suyo)
  const puedeEditar = (!cerrado || soyCreador(locke)) && (!locke.semana || esPlantilla(locke));
  const publico = locke.publico && !locke.semana;
  // «Otro intento» con todas las letras cuando toca (terminado o perdido); mientras juegas, solo su icono
  const enJuego = !cerrado && !estaEliminado(locke, (usuarioActual() || {}).uid);
  const plegado = resumido;

  return `
    <article class="locke ${cerrado ? "cerrado" : "abierto"} ${plegado ? "plegado se-abre" : ""}" data-id="${escaparHTML(locke.id)}"
             style="--color-locke: ${colorDeTipo(tipo)}">
      <header class="locke-cabecera">
        <div class="locke-titular">
          <span class="locke-tipo">${escaparHTML(tipo.nombre)}</span>
          <h2 class="locke-titulo">${escaparHTML(locke.nombre)}</h2>
          ${juego || cerrado || publico || locke.semana || locke.visible || locke.soulLink || numeroDeIntento(locke) || botonPlazas(locke)
            ? `<div class="locke-meta">
                ${botonPlazas(locke)}
                ${esPlantilla(locke) && soyCreador(locke) ? `<button type="button" class="locke-publico locke-plazas locke-gestion-semana">${icono("campana")} ${t("Anunciar y enlace")}${plantillaPorRevisar(locke)}</button>` : ""}
                ${juego ? `<span class="locke-juego-nombre">${icono("mando")} ${escaparHTML(juego)}</span>` : ""}
                ${numeroDeIntento(locke) ? `<span class="locke-publico" title="${escaparHTML(tituloDeIntentos(locke))}">${icono("reanudar")} ${t("Intento {n}", { n: numeroDeIntento(locke) })}</span>` : ""}
                ${publico ? `<span class="locke-publico" title="${t("Cualquiera con el enlace puede verlo, sin cambiar nada")}">${icono("enlace")} ${t("Público")}</span>` : ""}
                ${locke.visible ? `<span class="locke-publico" title="${t("Todos veis el equipo y las capturas de los demás")}">${icono("ojo")} ${t("A la vista")}</span>` : ""}
                ${locke.soulLink ? `<span class="locke-publico" title="${t("Lo que capturáis en la misma zona queda unido: si muere uno, mueren todos")}">${icono("enlace")} Soul Link</span>` : ""}
                ${cerrado ? `<span class="locke-resultado ${locke.ganador ? "" : "sin-ganador"}">${resultado}${fecha}</span>` : ""}
                ${plantillaBote(locke)}
              </div>`
            : plantillaBote(locke) ? `<div class="locke-meta">${plantillaBote(locke)}</div>` : ""}
          ${combatesAparte ? plantillaAtajos(locke, true) : ""}
        </div>
        ${plantillaResumen(locke)}
        <div class="locke-acciones">
          ${sePuedeRepetir(locke) ? `<button class="locke-repetir ${enJuego ? "" : "con-texto"}" title="${t("Otro intento: empezar otra vez con todo igual")}">${icono("refrescar")} ${enJuego ? "" : t("Otro intento")}</button>` : ""}
          ${!cerrado && soyCreador(locke) ? `<button class="locke-terminar" title="${t("Terminar el locke")}">${icono("corona")} ${t("Terminar")}</button>` : ""}
          ${cerrado ? "" : estaArchivado(locke)
            ? `<button class="locke-recuperar" title="${t("Recuperar: vuelve a «En marcha»")}">${icono("reanudar")}</button>`
            : `<button class="locke-archivar" title="${t("Archivar: sale de «En marcha» sin borrarse")}">${icono("caja")}</button>`}
          ${puedoRendirme(locke) ? `<button class="locke-rendirse" title="${t("Rendirse: quedas fuera del locke")}">${icono("bandera")}</button>` : ""}
          ${puedeEditar ? `<button class="locke-editar" title="${t("Editar locke")}">${icono("lapiz")}</button>` : ""}
          ${soyCreador(locke) && sePuedeBorrarLocke(locke) ? `<button class="locke-borrar" title="${t("Borrar locke")}">${icono("papelera")}</button>` : ""}
        </div>
      </header>

      <div class="locke-cuerpo">
        ${/* la del locke de la semana ya se lee antes de apuntarse */ locke.descripcion && !locke.semana ? `<p class="locke-descripcion">${escaparHTML(locke.descripcion)}</p>` : ""}
        ${combatesAparte ? "" : plantillaCombates(locke)}
        ${plegado ? "" : plantillaAvisosSoulLink(locke)}

        <div class="locke-jugadores ${puestosDe(locke) || locke.ganador ? "con-galardones" : ""}">
          ${locke.jugadores.map((uid) => plantillaJugador(locke, uid)).join("")}
          ${plegado ? "" : plantillaPremio(locke)}
        </div>

        ${combatesAparte ? "" : plantillaAtajos(locke)}
      </div>
    </article>`;
}

// ---------- Lockes resumidos ----------
//
// Arriba a la derecha, el interruptor: tarjetas (plantillaTarjeta) o lista resumida (cada locke en su
// franja de color con lo básico de cada jugador). Pulsando cualquiera se abre el locke. Solo en este
// navegador.

const CLAVE_PLEGADOS = "poketeams-lockes-plegados-v1";

function plegados() {
  const guardado = leer(CLAVE_PLEGADOS, null) || {};
  return { resumidos: !!guardado.resumidos, distintos: Array.isArray(guardado.distintos) ? guardado.distintos : [] };
}

function plantillaResumen(locke) {
  const jugadores = locke.jugadores.filter((uid) => estadoDe(locke, uid) !== "pendiente");
  const varios = jugadores.length > 1;
  const cada = jugadores.map((uid) => {
    const nombre = escaparHTML((locke.nombres || {})[uid] || t("Jugador"));
    const foto = (locke.fotos || {})[uid] || "";
    const fuera = locke.ganador !== uid && estaEliminado(locke, uid);
    const vidas = fuera ? icono("calavera") : `${icono("corazon")} ${locke.vidasIlimitadas ? "∞" : (locke.vidas || {})[uid] || 0}`;
    const medallas = medallasDelLocke(locke, versionDeMedallas(locke, uid)).length;
    const tiene = medallas ? medallasDe(locke, uid).tiene.filter((i) => i < medallas).length : 0;
    return `
      <li class="locke-resumen-uno ${fuera ? "eliminado" : ""}" title="${nombre}">
        <span class="locke-resumen-cara ${claseMarcoDe(uid)}">
          ${foto ? `<img src="${escaparHTML(foto)}" alt="" referrerpolicy="no-referrer" data-quitar-si-falla>` : ""}
        </span>
        ${plantillaPuesto(locke, uid, true)}
        ${locke.ganador === uid ? `<span class="locke-resumen-corona">${icono("corona")}</span>` : ""}
        <span class="locke-resumen-dato">${vidas}</span>
        ${varios ? `<span class="locke-resumen-dato">${icono("espadas")} ${victoriasDe(locke, uid)}</span>` : ""}
        ${medallas ? `<span class="locke-resumen-dato">${icono("escudo")} ${tiene}/${medallas}</span>` : ""}
      </li>`;
  });
  return `<ul class="locke-resumen" aria-label="${t("Resumen")}">${cada.join("")}</ul>`;
}

// El interruptor: todos resumidos o todos detallados (los que iban al revés dejan de ir)
function aplicarModoLockes() {
  const { resumidos } = plegados();
  const interruptor = seccion.querySelector(".lockes-vista");
  interruptor.classList.toggle("resumidos", resumidos);
  for (const boton of interruptor.querySelectorAll("[data-modo]")) {
    const elegido = (boton.dataset.modo === "resumidos") === resumidos;
    boton.classList.toggle("elegido", elegido);
    boton.setAttribute("aria-pressed", elegido);
  }
}

function cambiarModoLockes(resumidos) {
  escribir(CLAVE_PLEGADOS, { resumidos, distintos: [] });
  aplicarModoLockes();
}

// ---------- Cadenas en la lista ----------
//
// Las etapas de una cadena salen juntas, en una sola tarjeta: arriba la cadena (etapas, vidas
// y lo que llevan) y debajo la etapa de ahora y, plegadas, las anteriores. La cadena ocupa el
// sitio de su etapa más nueva.

function agruparEnCadenas(lockes) {
  const vistas = new Set();
  const elementos = [];
  for (const locke of lockes) {
    if (!locke.cadena) {
      elementos.push({ locke });
      continue;
    }
    if (vistas.has(locke.cadena.id)) continue;
    vistas.add(locke.cadena.id);
    const etapas = lockes.filter((otro) => otro.cadena && otro.cadena.id === locke.cadena.id).sort((uno, otro) => uno.cadena.etapa - otro.cadena.etapa);
    elementos.push({ etapas });
  }
  return elementos;
}

const etapasAbiertas = new Set(); // etapas antiguas desplegadas (que no se plieguen al llegar un cambio)

function resultadoDeEtapa(locke) {
  if (locke.estado !== "cerrado") return t("En marcha");
  return locke.ganador ? t("Ganó {nombre}", { nombre: (locke.nombres || {})[locke.ganador] || t("alguien") }) : t("Nadie ganó");
}

// Sin sesión no hay lockes que enseñar: qué son y el botón para entrar (en vez de la página
// en blanco). Sin nube, solo el aviso.
function plantillaSinSesion() {
  if (!hayNube()) return `<p class="versus-sin-nube">${t("Los lockes necesitan la nube: no están disponibles en esta versión de la web.")}</p>`;
  return `
    <div class="versus-sin-sesion">
      ${icono("espadas")}
      <h2>${t("Juega tus lockes con amigos")}</h2>
      <p>${t("Crea un locke, invita a tus amigos y llevad juntos las vidas, las muertes y los combates. También puedes vincular tu partida para seguirla al momento.")}</p>
      <button class="versus-entrar">${icono("persona")} ${t("Iniciar sesión")}</button>
    </div>`;
}

function plantillaCadena(etapas) {
  const ultima = etapas[etapas.length - 1];
  const cadena = ultima.cadena;
  const previa = etapas[etapas.length - 2];
  const llevan = previa ? pokemonQuePasan(previa) : {};
  const previstas = Math.max(cadena.total || 0, cadena.etapa);
  const tipo = ultima.tipo || { nombre: "Locke", color: "#3498db" };
  const usuario = usuarioActual();

  const pasos = Array.from({ length: previstas }, (_, i) => {
    const etapa = etapas.find((cada) => cada.cadena.etapa === i + 1);
    const estado = !etapa ? "futura" : etapa.estado === "cerrado" ? "hecha" : "actual";
    const nombre = (etapa && nombreJuego(etapa)) || t("Etapa {n}", { n: i + 1 });
    return `<li class="cadena-paso ${estado}" title="${escaparHTML(nombre)}"><i></i><span>${escaparHTML(nombre)}</span></li>`;
  }).join("");

  const jugadores = (ultima.jugadores || [])
    .filter((uid) => estadoDe(ultima, uid) === "aceptado")
    .map((uid) => {
      const eliminado = estaEliminado(ultima, uid);
      const vidas = ultima.vidasIlimitadas ? "∞" : Math.max(0, (ultima.vidas || {})[uid] || 0);
      return `
        <li class="cadena-jugador ${eliminado ? "eliminado" : ""}">
          <strong>${escaparHTML((ultima.nombres || {})[uid] || t("Jugador"))}</strong>
          <span class="cadena-vidas">${eliminado ? t("Eliminado") : `${icono("corazon")} ${vidas}`}</span>
          ${(llevan[uid] || []).length ? `<span class="cadena-llevan" title="${t("Vienen de la etapa anterior")}">${llevan[uid].map((p) => caraDePokemon(p)).join("")}</span>` : ""}
        </li>`;
    })
    .join("");

  // Qué toca ahora: crear la siguiente, esperar a quien la crea, o ya está
  let siguiente = "";
  if (ultima.estado === "cerrado") {
    if (hayEtapaSiguiente(ultima)) {
      siguiente = soyCreador(ultima) && siguenEnLaCadena(ultima).includes(usuario.uid)
        ? `<button class="cadena-siguiente" data-id="${escaparHTML(ultima.id)}">${icono("mas")} ${t("Siguiente etapa")}</button>`
        : `<span class="cadena-nota">${t("Quien creó la cadena crea la siguiente etapa.")}</span>`;
    } else {
      siguiente = `<span class="cadena-nota">${t(cadena.total && cadena.etapa >= cadena.total ? "¡Cadena completada!" : "Ya no sigue nadie en la cadena.")}</span>`;
    }
  }

  const detalle = etapas
    .slice()
    .reverse()
    .map((etapa, i) =>
      i === 0
        ? plantillaLocke(etapa)
        : `<details class="cadena-etapa" data-id="${escaparHTML(etapa.id)}" ${etapasAbiertas.has(etapa.id) ? "open" : ""}>
            <summary>${t("Etapa {n}", { n: etapa.cadena.etapa })} · ${escaparHTML(nombreJuego(etapa) || etapa.nombre)} · ${escaparHTML(resultadoDeEtapa(etapa))}</summary>
            ${plantillaLocke(etapa)}
          </details>`
    )
    .join("");

  return `
    <section class="cadena" style="--color-locke: ${colorDeTipo(tipo)}">
      <header class="cadena-cabecera">
        <div>
          <span class="locke-tipo">${t("Cadena de lockes")}</span>
          <h2 class="cadena-titulo">${escaparHTML(cadena.nombre || ultima.nombre)}</h2>
        </div>
        <span class="cadena-etapa-n">${cadena.total ? t("Etapa {n} de {total}", { n: cadena.etapa, total: cadena.total }) : t("Etapa {n}", { n: cadena.etapa })}</span>
      </header>
      <ol class="cadena-pasos">${pasos}</ol>
      <ul class="cadena-jugadores">${jugadores}</ul>
      ${siguiente ? `<div class="cadena-accion">${siguiente}</div>` : ""}
      <div class="cadena-etapas">${detalle}</div>
    </section>`;
}

// ---------- Siguiente etapa ----------

let dialogoEtapa = null;
let idEtapaPrevia = null;

function abrirEtapa(id) {
  const previo = lockePorId(id);
  if (!previo || !hayEtapaSiguiente(previo)) return;
  idEtapaPrevia = id;

  const cadena = previo.cadena;
  const numero = cadena.etapa + 1;
  const nombreEtapa = `${cadena.nombre || previo.nombre} · ${t("Etapa {n}", { n: numero })}`;
  const vidas = vidasDeLaSiguienteEtapa(previo);
  const llevan = pokemonQuePasan(previo);

  dialogoEtapa.querySelector(".etapa-titulo").textContent = t("Siguiente etapa");
  dialogoEtapa.querySelector(".etapa-ok").textContent = t("Crear etapa");
  dialogoEtapa.querySelector(".etapa-cuerpo").innerHTML = `
    <label class="campo-ancho">
      <span class="etiqueta-campo">${t("Nombre")}</span>
      <input class="etapa-nombre" type="text" maxlength="60" autocomplete="off" value="${escaparHTML(nombreEtapa)}">
    </label>
    <div class="etapa-juego">
      <span class="etiqueta-campo">${t("Juego de esta etapa")}</span>
      <div class="locke-campo-juego">${plantillaCampoJuego({})}</div>
    </div>
    <span class="etiqueta-campo">${t("Cómo empieza cada jugador")}</span>
    <ul class="etapa-jugadores">
      ${Object.entries(vidas)
        .map(
          ([uid, v]) => `
            <li>
              <strong>${escaparHTML((previo.nombres || {})[uid] || t("Jugador"))}</strong>
              <span>${previo.vidasIlimitadas ? "∞" : `${icono("corazon")} ${v.quedan}${v.suma ? ` + ${v.suma}` : ""} = ${v.total}`}</span>
              <span class="cadena-llevan">${(llevan[uid] || []).map((p) => caraDePokemon(p)).join("")}</span>
            </li>`
        )
        .join("")}
    </ul>
    <p class="locke-arbitro-ayuda">${t("Empiezan los que no están eliminados, sin tener que aceptar otra vez. Las normas se copian de la etapa anterior; las rutas, los level caps y el randomizer se ponen después, según el juego.")}</p>`;
  dialogoEtapa.querySelector(".etapa-error").textContent = "";
  dialogoEtapa.showModal();
}

// ---------- Otro intento ----------
//
// En la ventana de «Siguiente etapa»: se dice qué se copia, qué empieza de cero y, si el locke sigue
// abierto, que se cierra. Lo único que se puede cambiar es el nombre y si vuelven a jugar los demás.

let idIntentoPrevio = null;

// «Intento 1: 3 medallas, 5 bajas»: cómo fue cada intento de la serie (el title de «Intento 2»)
function tituloDeIntentos(locke) {
  const uid = usuarioActual().uid;
  return intentosDe(locke)
    .map((cada) => t("Intento {n}: {medallas} medallas, {bajas} bajas", {
      n: cada.intento || 1,
      medallas: medallasDe(cada, uid).tiene.length,
      bajas: muertosDe(cada, uid).length
    }))
    .join("\n");
}

function abrirIntento(id) {
  const previo = lockePorId(id);
  if (!previo || !sePuedeRepetir(previo)) return;
  idEtapaPrevia = null;
  idIntentoPrevio = id;
  const uid = usuarioActual().uid;
  const otros = (previo.jugadores || []).filter((cada) => cada !== uid && estadoDe(previo, cada) === "aceptado");
  const nombres = otros.map((cada) => (previo.nombres || {})[cada] || t("Jugador"));
  const numero = (previo.intento || 1) + 1;

  const notas = [
    t("Con el mismo juego, las mismas vidas y normas y todo lo demás igual."),
    juegoConDatos(previo) ? t("Rutas y Level caps empiezan de cero.") : "",
    previo.randomizer ? t("Al randomizar la ROM te saldrá otra distinta, con las mismas normas.") : "",
    previo.apuesta ? t("Se vuelve a apostar: {n} Pokédólares cada uno.", { n: previo.apuesta.toLocaleString(LOCALE) }) : "",
    previo.estado === "cerrado" ? "" : t("El de ahora se cierra sin ganador y se queda en «Terminados».")
  ].filter(Boolean);

  dialogoEtapa.querySelector(".etapa-titulo").textContent = t("Intento {n}", { n: numero });
  dialogoEtapa.querySelector(".etapa-ok").textContent = t("Empezar de nuevo");
  dialogoEtapa.querySelector(".etapa-cuerpo").innerHTML = `
    <label class="campo-ancho">
      <span class="etiqueta-campo">${t("Nombre")}</span>
      <input class="etapa-nombre" type="text" maxlength="60" autocomplete="off" value="${escaparHTML(previo.nombre)}">
    </label>
    ${otros.length ? `
      <label class="casilla-sesion intento-todos">
        <input class="interruptor" type="checkbox" checked>
        <span>${t("Invitar otra vez a {nombres}", { nombres: escaparHTML(new Intl.ListFormat(LOCALE).format(nombres)) })}</span>
      </label>` : ""}
    <ul class="intento-notas">${notas.map((nota) => `<li>${escaparHTML(nota)}</li>`).join("")}</ul>`;
  dialogoEtapa.querySelector(".etapa-error").textContent = "";
  dialogoEtapa.showModal();
}

async function crearIntento() {
  const previo = lockePorId(idIntentoPrevio);
  const error = dialogoEtapa.querySelector(".etapa-error");
  const nombre = dialogoEtapa.querySelector(".etapa-nombre").value.trim();
  if (!nombre) {
    error.textContent = t("Ponle un nombre.");
    return;
  }
  if (!previo) {
    dialogoEtapa.close();
    return;
  }
  if ((previo.apuesta || 0) > saldo(miPerfil() || {})) {
    error.textContent = t("No tienes tantos Pokédólares para apostar.");
    return;
  }
  const todos = dialogoEtapa.querySelector(".intento-todos input");
  const boton = dialogoEtapa.querySelector(".etapa-ok");
  boton.disabled = true;
  try {
    const nuevo = await crearOtroIntento(idIntentoPrevio, { nombre, conTodos: !todos || todos.checked });
    dialogoEtapa.close();
    verPestana("marcha");
    if (nuevo) abrirLocke(nuevo);
  } catch (fallo) {
    console.error(fallo);
    error.textContent = textoDeError(fallo, "crear el locke");
  } finally {
    boton.disabled = false;
  }
}

async function crearEtapa() {
  if (!idEtapaPrevia) return crearIntento();
  const error = dialogoEtapa.querySelector(".etapa-error");
  const nombre = dialogoEtapa.querySelector(".etapa-nombre").value.trim();
  if (!nombre) {
    error.textContent = t("Ponle un nombre.");
    return;
  }
  const { juego, juegoOtro } = leerCampoJuego(dialogoEtapa.querySelector(".campo-juego"));
  const boton = dialogoEtapa.querySelector(".etapa-ok");
  boton.disabled = true;
  try {
    await crearSiguienteEtapa(idEtapaPrevia, { nombre, juego, juegoOtro });
    dialogoEtapa.close();
  } catch (fallo) {
    console.error(fallo);
    error.textContent = textoDeError(fallo, "crear la etapa");
  } finally {
    boton.disabled = false;
  }
}

// ---------- La lista: tarjetas ----------
//
// Cada locke, una tarjeta pequeña: arriba su franja (tipo, nombre, juego y tu puesto) con el degradado
// del color del tipo; debajo las caras de quienes juegan (las que caben y «+N»), tus cifras, las medallas
// del juego, tu equipo (si tienes la partida vinculada) y tu próxima medalla. Al pulsarla se abre el locke entero.
// De una cadena, la tarjeta es la de su etapa de ahora. Los terminados van todos abajo, plegados.

const MAX_CARAS = 5; // (en el de la semana, que no lleva victorias, una más: CARAS, de js/comun/semana.js)

function caraJugador(locke, uid) {
  const foto = (locke.fotos || {})[uid] || "";
  const nombre = escaparHTML((locke.nombres || {})[uid] || t("Jugador"));
  return `<span class="locke-tarjeta-cara ${claseMarcoDe(uid)}" title="${nombre}">${foto ? `<img src="${escaparHTML(foto)}" alt="" referrerpolicy="no-referrer" data-quitar-si-falla>` : ""}</span>`;
}

// «Pokémon Diamante Brillante / Perla Reluciente» no cabe en la tarjeta: si tu partida vinculada dice
// cuál de las dos es, solo esa
function nombreJuegoCorto(locke) {
  const completo = nombreJuego(locke);
  const version = versionDeMedallas(locke, usuarioActual().uid);
  return typeof version === "string" && version && completo.includes(version) ? `Pokémon ${version}` : completo;
}

function plantillaTarjeta(locke, cadena = null) {
  const uid = usuarioActual().uid;
  const tipo = locke.tipo || { nombre: "Locke", color: "#3498db" };
  const juego = nombreJuegoCorto(locke);
  const cerrado = locke.estado === "cerrado";
  const jugadores = (locke.jugadores || []).filter((cada) => estadoDe(locke, cada) !== "pendiente");
  // En el de la semana, las caras de todos los apuntados (en el locke solo estoy yo)
  const semana = carasDeLaSemana(locke, () => !abiertoId && pintar());
  const caras = semana
    ? semana.gente.map((uno) => caraJugador({ nombres: { [uno.uid]: uno.nombre }, fotos: { [uno.uid]: uno.foto } }, uno.uid))
    : jugadores.slice(0, MAX_CARAS).map((cada) => caraJugador(locke, cada));
  const mas = (semana ? semana.total : jugadores.length) - caras.length;

  const ranking = !cerrado && jugadores.length > 1 ? puestosDe(locke) : null;
  const puesto = ranking && ranking.puestos[uid];
  const galardon = puesto && puesto <= 3
    ? `<span class="locke-tarjeta-puesto puesto-${puesto}" title="${escaparHTML(porQue(ranking, uid, PUESTOS[puesto]))}">
         <span class="locke-galardon-cinta puesto-${puesto}" aria-hidden="true"></span>
         <span class="locke-galardon puesto-${puesto}">${puesto}</span>
         <small>${t("de {n}", { n: jugadores.length })}</small>
       </span>`
    : "";

  const fuera = estaEliminado(locke, uid);
  const vidas = fuera ? icono("calavera") : locke.vidasIlimitadas ? "∞" : (locke.vidas || {})[uid] || 0;
  const delJuego = medallasDelLocke(locke, versionDeMedallas(locke, uid));
  const tiene = delJuego.length ? medallasDe(locke, uid).tiene.filter((i) => i < delJuego.length) : [];
  const proxima = delJuego.find((m) => !tiene.includes(m.indice));
  // Todas las del juego en fila, como dentro del locke: apagadas hasta conseguirlas. Las pruebas de Alola, que son once o
  // doce, con los cristales de pie: llenan el alto de una fila de ocho medallas en vez de quedarse pequeñas
  const medallas = delJuego.length
    ? `<div class="locke-tarjeta-medallas ${tienePruebas(locke.juego) ? "pruebas" : ""}" style="--medallas: ${delJuego.length}">${delJuego.map((m) => {
        const titulo = escaparHTML(tituloDeMedalla(m, tiene.includes(m.indice)));
        return `<span class="locke-medalla ${tiene.includes(m.indice) ? "conseguida" : ""}" title="${titulo}"><img src="${escaparHTML(m.imagen)}" alt="" loading="lazy"></span>`;
      }).join("")}</div>`
    : "";

  const partida = !cerrado ? partidaDe(locke.id) : null;
  const equipo = (partida && partida.equipo) || [];
  const huecos = casillasDeEquipo(equipo);

  // El pie lleva una sola cosa: quién ganó (y repetirlo), si sigues con él (lleva semanas parado o lo tienes
  // archivado), lo que te toca apuntar o tu próxima medalla
  let pie = "";
  const parado = diasParado(locke);
  const intento = numeroDeIntento(locke);
  if (cerrado) {
    pie = `<span class="locke-tarjeta-dice">${locke.ganador
      ? `${icono("corona")} ${t("Ganó {nombre}", { nombre: escaparHTML((locke.nombres || {})[locke.ganador] || t("alguien")) })}`
      : `${icono("aspa")} ${t("Nadie ganó")}`}</span>
      ${sePuedeRepetir(locke) ? `<button class="locke-tarjeta-boton locke-repetir" title="${t("Otro intento: empezar otra vez con todo igual")}">${icono("refrescar")} ${t("Otro intento")}</button>` : ""}`;
  } else if (estaArchivado(locke)) {
    pie = `<span class="locke-tarjeta-dice">${icono("caja")} ${t("Archivado")}</span>
      <button class="locke-tarjeta-boton locke-recuperar">${icono("reanudar")} ${t("Recuperar")}</button>`;
  } else if (parado) {
    pie = `<span class="locke-tarjeta-dice" title="${t("Parado desde hace {n} días", { n: parado })}">${icono("pausa")} ${t("¿Sigues con él?")}</span>
      <button class="locke-tarjeta-boton locke-sigo">${t("Sí")}</button>
      <button class="locke-tarjeta-boton locke-archivar" title="${t("Archivar: sale de «En marcha» sin borrarse")}">${icono("caja")} ${t("Archivar")}</button>`;
  } else if (hayAvisosSoulLink(locke)) {
    pie = `${icono("calavera")} ${t("Soul Link: te toca apuntar un muerto")}`;
  } else if (proxima) {
    pie = `<img class="locke-tarjeta-medalla" src="${escaparHTML(proxima.imagen)}" alt="" loading="lazy" data-quitar-si-falla> ${t("Próxima: {medalla}", { medalla: escaparHTML(proxima.nombre) })}`;
  } else if (delJuego.length) {
    pie = `${icono("visto")} ${tienePruebas(locke.juego) ? t("Todas las pruebas") : t("Todas las medallas")}`;
  }

  return `
    <article class="locke-tarjeta ${cerrado ? "cerrado" : ""}" data-id="${escaparHTML(locke.id)}" style="--color-locke: ${colorDeTipo(tipo)}"
             tabindex="0" role="button" aria-label="${t("Abrir {nombre}", { nombre: escaparHTML(locke.nombre) })}">
      <header class="locke-tarjeta-cabeza">
        <span class="locke-tipo">${escaparHTML([tipo.nombre, cadena && t("Etapa {n}", { n: cadena.etapa }), intento && t("Intento {n}", { n: intento })].filter(Boolean).join(" · "))}</span>
        <h3>${escaparHTML(locke.nombre)}</h3>
        ${juego ? `<span class="locke-juego-nombre" title="${escaparHTML(nombreJuego(locke))}">${icono("mando")} <span>${escaparHTML(juego)}</span></span>` : ""}
        ${galardon}
      </header>
      <div class="locke-tarjeta-cuerpo">
        <div class="locke-tarjeta-datos">
          <span class="locke-tarjeta-caras">
            ${caras.join("")}
            ${mas > 0 ? `<span class="locke-tarjeta-mas">+${mas}</span>` : ""}
          </span>
          <span class="locke-tarjeta-cifras">
            ${jugadores.length > 1 ? `<span class="victorias"><b>${victoriasDe(locke, uid)}</b><small>${t("Victorias")}</small></span>` : ""}
            <span class="vidas"><b>${vidas}</b><small>${t("Vidas")}</small></span>
          </span>
        </div>
        ${medallas}
        ${cerrado ? "" : `<div class="locke-tarjeta-equipo" title="${partida ? t("Equipo de la partida") : t("Sin vincular")}">${huecos}</div>`}
      </div>
      ${pie ? `<footer class="locke-tarjeta-pie">${pie}</footer>` : ""}
    </article>`;
}

// El bote de la apuesta en la tarjeta: lo que hay y, si ya se sabe, quién se lo lleva
function plantillaBote(locke) {
  if (!locke.apuesta) return "";
  const quien = cobraLaApuesta(locke);
  const nombre = quien ? escaparHTML((locke.nombres || {})[quien] || t("Alguien")) : "";
  const titulo = t("Cada uno pone {n} al entrar; el ganador se lo lleva todo", { n: locke.apuesta.toLocaleString(LOCALE) });
  return `<span class="locke-bote" title="${titulo}">${t("Bote")} ${monedaLocke(boteDe(locke))}${quien ? ` · ${t("para {quien}", { quien: nombre })}` : ""}</span>`;
}

// Rendirse: los que juegan (ya dentro), con el locke abierto y sin haberse rendido ni estar fuera
function puedoRendirme(locke) {
  const usuario = usuarioActual();
  return Boolean(usuario && locke.estado !== "cerrado" && estadoDe(locke, usuario.uid) === "aceptado"
    && !seHaRendido(locke, usuario.uid) && !estaEliminado(locke, usuario.uid) && (locke.jugadores || []).length > 1);
}

const monedaLocke = (n) => `<span class="ficha-cifra"><span class="ficha-moneda"></span>${Number(n).toLocaleString(LOCALE)}</span>`;

// Invitaciones sin contestar, arriba de todo, con sus botones
function plantillaInvitaciones() {
  return invitacionesALockes()
    .map((locke) => {
      const creador = locke.creador;
      const nombre = escaparHTML((locke.nombres || {})[creador] || t("Alguien"));
      const juego = nombreJuego(locke);
      const datos = [escaparHTML((locke.tipo && locke.tipo.nombre) || "Locke"), juego ? escaparHTML(juego) : ""].filter(Boolean).join(" · ");
      // Con apuesta: se paga al unirse (sin saldo suficiente, no se puede)
      const apuesta = locke.apuesta || 0;
      const noLlega = apuesta > saldo(miPerfil() || {});
      const textoApuesta = apuesta
        ? `<span class="locke-invitacion-apuesta">${monedaLocke(apuesta)} ${t("de apuesta: el ganador se lo lleva todo")}${noLlega ? ` · <b>${t("no tienes bastantes Pokédólares")}</b>` : ""}</span>`
        : "";
      return `
        <div class="locke-invitacion" data-id="${escaparHTML(locke.id)}">
          ${caraJugador(locke, creador)}
          <p>${t("{quien} te invita a {locke}", { quien: `<b>${nombre}</b>`, locke: `<b>«${escaparHTML(locke.nombre)}»</b>` })} <span>· ${datos}</span>${textoApuesta}</p>
          <button class="locke-invitacion-no">${t("Rechazar")}</button>
          <button class="locke-invitacion-si" ${noLlega ? "disabled" : ""}>${apuesta ? t("Unirme y apostar") : t("Unirme")}</button>
        </div>`;
    })
    .join("");
}

// ---------- Un locke abierto ----------
//
// Al pulsar una tarjeta, el locke entero (o su cadena) a la izquierda y, a la derecha, su actividad y
// su chat (js/versus/panel.js). «Atrás» (o el botón «Lockes») vuelve a la lista.

let abiertoId = null;
const capaLocke = {
  abierta: () => Boolean(abiertoId),
  cerrar: () => {
    cerrarLocke(false);
    return true;
  }
};

function abrirLocke(id) {
  if (!lockePorId(id)) return;
  if (id !== abiertoId && pestanasMovil) pestanasMovil.elegir("partida");
  abiertoId = id;
  recordar("lockes:abierto", id);
  abrirCapa(capaLocke);
  pintar();
  window.scrollTo(0, 0);
}

function cerrarLocke(conHistorial = true) {
  if (!abiertoId) return;
  abiertoId = null;
  recordar("lockes:abierto", null);
  if (conHistorial) cerrarCapa(capaLocke);
  ocultarPanel();
  pintar();
}

function pintarAbierto(locke) {
  const elementos = agruparEnCadenas(misLockes());
  const suyo = elementos.find((elemento) => (elemento.etapas ? elemento.etapas.some((etapa) => etapa.id === locke.id) : elemento.locke.id === locke.id));
  seccion.classList.add("con-locke");
  // La barra sigue (el nombre de la sección arriba): «Lockes» para volver en vez de lo de la lista
  barra.hidden = false;
  botonNuevo.hidden = botonBuscar.hidden = true;
  botonVolver.hidden = false;
  pestanas.hidden = true;
  seccion.querySelector(".lockes-vista").hidden = true;
  lista.innerHTML = `
    ${suyo && suyo.etapas ? plantillaCadena(suyo.etapas) : plantillaLocke(locke, false, true)}
    ${suyo && suyo.etapas ? "" : `
      <section class="locke locke-aparte ${claveDe(locke) ? "locke-como-van" : ""}" data-id="${escaparHTML(locke.id)}">
        ${claveDe(locke) ? plantillaComoVan(locke, () => abiertoId === locke.id && pintar()) : `
          <h3>${icono("espadas")} ${t("Combates")}</h3>
          ${plantillaCombates(locke) || `<p class="locke-aparte-vacio">${t("Este juego no tiene combates entre vosotros.")}</p>`}`}
      </section>`}`;
  panelLocke.hidden = false;
  mostrarPanel(suyo && suyo.etapas ? suyo.etapas[suyo.etapas.length - 1].id : locke.id);
}

let pestanaVista = recordado("lockes:pestana") || "marcha"; // «marcha», «archivados» o «terminados» (al recargar, la de antes)
let pestanas = null;

function verPestana(cual) {
  pestanaVista = cual;
  recordar("lockes:pestana", cual === "marcha" ? null : cual);
}

// «En marcha / Archivados / Terminados»: el parche de la elegida es uno solo (el ::before de la fila, css/versus.css)
// y se desliza de una a otra, como el de tarjetas o filas. Las pestañas se vuelven a pintar, así que
// se le dice dónde y cuánto mide la elegida. La primera vez se pone sin deslizarse.
function colocarDeslizador() {
  const elegido = pestanas.querySelector(".elegido");
  if (!elegido || !elegido.offsetWidth) return;
  pestanas.style.setProperty("--x", `${elegido.offsetLeft}px`);
  pestanas.style.setProperty("--ancho", `${elegido.offsetWidth}px`);
  pestanas.classList.toggle("en-terminados", pestanaVista === "terminados");
  pestanas.classList.toggle("en-archivados", pestanaVista === "archivados");
  if (!pestanas.classList.contains("desliza")) requestAnimationFrame(() => pestanas.classList.add("desliza"));
}

function pintar() {
  seccion.classList.remove("con-locke");
  barra.hidden = false;
  botonVolver.hidden = true;
  pestanas.hidden = true;
  panelLocke.hidden = true;

  if (!hayNube() || !usuarioActual()) {
    lista.innerHTML = plantillaSinSesion();
    botonNuevo.hidden = botonBuscar.hidden = true;
    seccion.querySelector(".lockes-vista").hidden = true;
    aviso.textContent = "";
    return;
  }

  // Abierto (y sigue existiendo): solo ese
  if (abiertoId) {
    const locke = lockePorId(abiertoId);
    if (locke) {
      pintarAbierto(locke);
      return;
    }
    abiertoId = null;
    cerrarCapa(capaLocke);
    ocultarPanel();
  }

  botonNuevo.hidden = botonBuscar.hidden = false;

  const fallo = fallaLosLockes();
  const mios = misLockes();
  seccion.querySelector(".lockes-vista").hidden = !mios.length;

  const sinNada = !fallo && !mios.length && !invitacionesALockes().length;
  aviso.textContent = fallo || "";

  // Del más nuevo al más antiguo; los archivados y los terminados, cada uno en su pestaña
  const elementos = agruparEnCadenas([...mios].sort((uno, otro) => (otro.creado || 0) - (uno.creado || 0)));
  const ultimaDe = (elemento) => (elemento.etapas ? elemento.etapas[elemento.etapas.length - 1] : elemento.locke);
  const abiertos = elementos.filter((elemento) => ultimaDe(elemento).estado !== "cerrado");
  const archivados = abiertos.filter((elemento) => estaArchivado(ultimaDe(elemento)));
  const enMarcha = abiertos.filter((elemento) => !archivados.includes(elemento));
  const terminados = elementos.filter((elemento) => ultimaDe(elemento).estado === "cerrado");
  const { resumidos } = plegados();
  const pieza = (elemento) => {
    const locke = ultimaDe(elemento);
    return resumidos ? plantillaLocke(locke, true) : plantillaTarjeta(locke, elemento.etapas ? locke.cadena : null);
  };
  const clase = resumidos ? "lockes-filas" : "lockes-rejilla";

  // Las pestañas, en la barra de arriba: solo las que tienen algo (y si solo está «En marcha», ninguna)
  const listas = { marcha: enMarcha, archivados, terminados };
  if (!listas[pestanaVista] || !listas[pestanaVista].length) pestanaVista = "marcha";
  const pestana = (cual, texto) => cual !== "marcha" && !listas[cual].length ? "" : `
    <button class="${pestanaVista === cual ? "elegido" : ""}" data-pestana="${cual}" aria-pressed="${pestanaVista === cual}">${texto}</button>`;
  pestanas.hidden = !terminados.length && !archivados.length;
  pestanas.innerHTML =
    pestana("marcha", t("En marcha ({n})", { n: enMarcha.length })) +
    pestana("archivados", `${icono("caja")} ${t("Archivados ({n})", { n: archivados.length })}`) +
    pestana("terminados", `${icono("trofeo")} ${t("Terminados ({n})", { n: terminados.length })}`);
  colocarDeslizador();
  const visibles = listas[pestanaVista];

  // Sin ningún locke en marcha (aunque haya terminados): el aviso de «Aquí van tus lockes», con su botón
  const avisoNada = `
      <div class="lockes-nada">
        ${icono("libro")}
        <h3>${t("Aquí van tus lockes")}</h3>
        <ul>
          <li>${t("Un locke es una partida de Pokémon con normas: sola o con amigos, para ver quién llega más lejos.")}</li>
          <li>${t("Apuntas el equipo, las capturas y las bajas, y la web te dice quién va ganando.")}</li>
          <li>${t("Con amigos, cada uno juega lo suyo y los combates entre vosotros se juegan en «Combates».")}</li>
        </ul>
        <div class="lockes-nada-botones">
          <button type="button" class="lockes-nada-boton">${icono("mas")} ${t("Nuevo locke")}</button>
          <button type="button" class="lockes-buscar">${icono("lupa")} ${t("Buscar lockes")}</button>
        </div>
      </div>`;
  const conAviso = () => {
    const boton = lista.querySelector(".lockes-nada-boton");
    if (!boton) return;
    boton.addEventListener("click", () => botonNuevo.click());
    lista.querySelector(".lockes-buscar").addEventListener("click", abrirBuscar);
  };
  // Con el aviso en el centro, los botones de arriba sobran: salen cuando ya tienes alguno
  if (sinNada) {
    botonNuevo.hidden = botonBuscar.hidden = true;
    lista.innerHTML = avisoNada;
    conAviso();
    return;
  }

  const conAvisoNada = !visibles.length; // (solo puede pasar en «En marcha»)
  botonNuevo.hidden = botonBuscar.hidden = conAvisoNada;
  lista.innerHTML =
    plantillaInvitaciones() +
    (visibles.length ? `<div class="${clase}">${visibles.map(pieza).join("")}</div>` : conAvisoNada ? avisoNada : "");
  conAviso();
}

// ---------- Ventana de crear / editar ----------

// Si una de las casillas del diálogo no está (un index.html viejo en la caché del navegador
// junto a un JavaScript nuevo), se avisa en vez de reventar en silencio.
function campo(selector) {
  const elemento = dialogo.querySelector(selector);
  if (!elemento) throw new Error(`Falta ${selector} en index.html. Recarga con Ctrl+F5.`);
  return elemento;
}

// La casilla de Kanto solo sale con HeartGold / SoulSilver
function mostrarKanto() {
  const select = dialogo.querySelector(".locke-campo-juego .juego-select");
  campo(".locke-kanto").hidden = !select || select.value !== "hgss";
}

// ---------- Integrantes ----------
//
// Todos como etiquetas en una fila: los que ya están, los que vas a meter (con el estilo de
// «sin contestar») y al final una etiqueta «+» que abre la lista de tus amigos. A su lado, para quien lo creó,
// «Invitar con un enlace»: entra quien lo abra, sin ser amigos. En un locke nuevo se deja marcado y el enlace
// sale al crearlo.
//
// Con la X: quien creó el locke puede echar a cualquiera; los demás, solo a quien todavía
// no ha contestado (y con eso le desaparece la notificación).

function botonQuitar(clase, uid, titulo) {
  return `<button class="${clase}" data-uid="${escaparHTML(uid)}" title="${titulo}">${icono("aspa")}</button>`;
}

// Cada integrante, como una tarjetita: su foto (o su inicial), su nombre y qué es en el locke
function tarjetaIntegrante(nombre, foto, estado, clase, quitar = "") {
  const inicial = escaparHTML((nombre || "?").trim()[0] || "?").toUpperCase();
  return `
    <span class="locke-dentro-uno ${clase}">
      <span class="locke-dentro-cara" data-inicial="${inicial}">${foto ? `<img src="${escaparHTML(foto)}" alt="" referrerpolicy="no-referrer" data-respaldo="" data-quitar-si-falla>` : ""}</span>
      <span class="locke-dentro-datos">
        <b>${escaparHTML(nombre)}</b>
        <small>${estado}</small>
      </span>
      ${quitar}
    </span>`;
}

function plantillaIntegrantes(locke) {
  const cerrado = Boolean(locke && locke.estado === "cerrado");
  const yo = usuarioActual().uid;
  let html = "";

  if (locke) {
    const creador = soyCreador(locke);
    html += locke.jugadores
      .map((uid) => {
        const nombre = (locke.nombres || {})[uid] || t("Jugador");
        const pendiente = estadoDe(locke, uid) === "pendiente";
        const sePuedeQuitar = !cerrado && uid !== locke.creador && (creador || pendiente);
        const quitar = sePuedeQuitar
          ? botonQuitar("locke-quitar", uid, pendiente ? t("Quitar del locke") : t("Expulsar del locke"))
          : "";
        const estado = pendiente
          ? t("sin contestar")
          : uid === locke.creador ? (uid === yo ? `${t("tú")} · ${t("creador")}` : t("creador"))
          : uid === yo ? t("tú") : t("jugador");
        return tarjetaIntegrante(nombre, (locke.fotos || {})[uid], estado, pendiente ? "pendiente" : "", quitar);
      })
      .join("");
  } else {
    const mio = miPerfilOProvisional();
    html += tarjetaIntegrante((mio && mio.nombre) || t("Tú"), mio && mio.foto, `${t("tú")} · ${t("creador")}`, "");
  }

  html += elegidos
    .map((perfil) =>
      tarjetaIntegrante(perfil.nombre, perfil.foto, t("por añadir"), "pendiente", botonQuitar("locke-desmarcar", perfil.uid, t("No añadir")))
    )
    .join("");

  if (!cerrado) {
    html += `<button class="locke-dentro-uno pendiente locke-anadir" title="${t("Añadir gente")}">${icono("mas")} ${t("Añadir gente")}</button>`;
    if (!locke) {
      html += `<button type="button" class="locke-dentro-uno pendiente locke-anadir locke-con-enlace" aria-pressed="${conEnlace}"
        title="${t("Al crear el locke te sale un enlace: quien lo abra entra, aunque no seáis amigos")}">${icono(conEnlace ? "visto" : "enlace")} ${t("Invitar con un enlace")}</button>`;
    } else if (soyCreador(locke)) {
      html += `<button type="button" class="locke-dentro-uno pendiente locke-anadir locke-sacar-enlace"
        title="${t("Quien abra el enlace entra en el locke, aunque no seáis amigos")}">${icono("enlace")} ${t("Invitar con un enlace")}</button>`;
    }
  }
  return html;
}

function pintarIntegrantes(locke) {
  campo(".locke-dentro").innerHTML = plantillaIntegrantes(locke);
}

// Amigos que se pueden meter: los que no están ya dentro. Se piden al abrir la ventana.
async function cargarInvitables(locke) {
  const yaDentro = new Set(locke ? locke.jugadores : []);
  const fuera = amigosAceptados().filter((amistad) => !yaDentro.has(amistad.otro));
  invitables = fuera.length ? [...(await perfilesDe(fuera.map((amistad) => amistad.otro))).values()] : [];
}

async function quitarDesdeElDialogo(uid) {
  const locke = editando ? lockePorId(editando) : null;
  if (!locke) return;

  // A quien ya juega se le pregunta: pierde sus vidas y victorias en este locke
  if (estadoDe(locke, uid) !== "pendiente") {
    const nombre = (locke.nombres || {})[uid] || t("este jugador");
    if (!(await confirmar(`${t("¿Expulsar a {nombre} de «{locke}»?", { nombre, locke: locke.nombre })}\n\n${t("Perderá sus vidas y victorias en este locke.")}`))) return;
  }

  await quitarDeLocke(locke.id, uid);
  const actualizado = lockePorId(locke.id);
  pintarIntegrantes(actualizado);
  await cargarInvitables(actualizado); // el expulsado vuelve a poder invitarse
}

// ---------- Busca gente ----------
//
// Debajo de los integrantes, para quien lo crea: el locke sale en «Buscar lockes» hasta que se llena (js/comun/busca-gente.js).
// Con apuesta no se puede: nadie se juega Pokédólares con desconocidos.

function pintarBusca(locke, creador) {
  const caja = campo(".locke-busca");
  caja.hidden = !creador || Boolean(locke && locke.estado === "cerrado");
  const busqueda = locke && miBusqueda("locke", locke.id);
  const activa = sigueBuscando(busqueda);
  const caben = Math.max(1, MAX_JUGADORES - (locke ? locke.jugadores.length : 1));
  caja.innerHTML = `
    <div class="locke-extra">
      <span class="etiqueta-campo">${t("Busca gente")}</span>
      ${interruptorExtra("locke-buscar", t("Busca gente"), t("Sale en «Buscar lockes»"), activa, true)}
      <div class="locke-busca-campos">
        <label class="locke-busca-faltan"><span>${t("Faltan")}</span>${campoNumero(`<input id="locke-faltan" type="number" min="1" max="${caben}" value="${activa ? faltanEnGrupo(busqueda) : 1}">`)}</label>
        <label class="locke-busca-frase"><span>${t("Di algo (opcional)")}</span><input id="locke-frase" type="text" maxlength="${MAX_FRASE}" autocomplete="off" placeholder="${t("Por ejemplo: juego por las tardes")}" value="${escaparHTML(activa ? busqueda.texto : "")}"></label>
        <label class="locke-busca-foro"><input id="locke-anuncio" type="checkbox" ${activa && miAnuncio("locke", locke.id) ? "checked" : ""}> <span>${t("Publicar también un hilo en el foro")}</span></label>
      </div>
      <p class="locke-busca-nota"></p>
    </div>`;
  revisarBusca();
}

function revisarBusca() {
  const apuesta = campo("#locke-apuesta").value !== "0";
  const interruptor = campo("#locke-buscar");
  interruptor.disabled = apuesta;
  if (apuesta) interruptor.checked = false;
  campo(".locke-busca-campos").hidden = !interruptor.checked;
  campo(".locke-busca-nota").textContent = apuesta
    ? t("Con apuesta no se puede: nadie se juega Pokédólares con desconocidos.")
    : t("Sale en «Buscar lockes» y quien quiera te pide plaza. Tú decides quién entra.");
}

// { faltan, frase, anuncio } o null, si está apagado
function buscaElegida(nombre) {
  if (campo(".locke-busca").hidden || !campo("#locke-buscar").checked) return null;
  const casilla = campo("#locke-faltan");
  return {
    faltan: Math.max(1, Math.min(Number(casilla.max), Math.floor(Number(casilla.value)) || 1)),
    frase: campo("#locke-frase").value.trim(),
    anuncio: campo("#locke-anuncio").checked ? t("Busco gente: {nombre}", { nombre }).slice(0, 100) : ""
  };
}

// El locke ya está guardado: si esto falla, se dice y ya está
async function guardarBusca(locke, busca) {
  try {
    if (busca) await buscarGente("locke", locke, busca);
    else if (sigueBuscando(miBusqueda("locke", locke.id))) await dejarDeBuscar("locke", locke.id);
  } catch (error) {
    console.error("No se ha podido poner el locke en «Buscar lockes»", error);
    avisar(`${t("El locke está guardado, pero no ha podido salir en «Buscar lockes».")}\n\n${explicarFallo(error, await miSilencio())}`);
  }
}

// ---------- Locke de la semana ----------
//
// Solo el administrador: con el interruptor de arriba, el locke que crea es el de la semana, el que se ofrece a todo el mundo
// (js/comun/semana.js). Se queda en la ventana lo que es igual para todos; lo de jugar juntos (combates, apuesta,
// integrantes, soul link, cadena...) se quita. Al encenderlo se rellena con el siguiente de los preparados
// (./semanas-preparadas.js), que se puede cambiar por otro, retocar o dejar en blanco.

const SOLO_NORMAL = [
  ["#locke-tipo", "label"], [".campo-combates"], [".campo-apuesta"], [".campo-apuesta-otra"], [".locke-ayuda-apuesta"], [".locke-combates-nombres"],
  [".locke-combates-nombres + .locke-ayuda"], [".locke-dentro", ".locke-bloque"], [".locke-seguidores", ".locke-extra"], [".locke-visible", ".locke-extra"],
  [".locke-soullink", ".locke-extra"], [".locke-cadena", ".locke-extra"]
];

// Una vez, al arrancar: la caja del interruptor y qué se esconde al encenderlo
function prepararSemana() {
  const caja = document.createElement("div");
  caja.className = "locke-semana";
  caja.hidden = true;
  campo(".locke-dialogo-nota").after(caja);
  caja.addEventListener("change", (e) => {
    if (e.target.matches("#locke-semana-activo")) {
      const si = e.target.checked;
      ponerModoSemana(si);
      if (si || preparada) rellenarSemana(si ? PREPARADAS.find((cada) => !yaHechas().includes(cada.id)) : null);
    } else if (e.target.matches(".semana-preparado")) rellenarSemana(preparadaPorId(e.target.value));
  });
  for (const [selector, dentroDe] of SOLO_NORMAL) {
    const elemento = campo(selector);
    (dentroDe ? elemento.closest(dentroDe) : elemento).classList.add("solo-normal");
  }
}

const enModoSemana = () => dialogo.classList.contains("es-semana");

let preparada = null; // el preparado que se ha elegido, o null
const yaHechas = () => (miPerfil() || {}).semanasHechas || [];

// La ventana, con lo de ese preparado (o como estaba, sin él)
function rellenarSemana(cual) {
  preparada = cual || null;
  const datos = preparada || { nombre: "", descripcion: "", vidas: VIDAS_POR_DEFECTO, premio: PREMIO };
  campo("#locke-nombre").value = datos.nombre;
  campo("#locke-descripcion").value = datos.descripcion;
  campo(".locke-campo-juego").innerHTML = plantillaCampoJuego({ juego: datos.juego || "" });
  campo("#locke-kanto").checked = false;
  mostrarKanto();
  campo("#locke-infinitas").checked = campo("#locke-vidas").disabled = false;
  campo("#locke-vidas").value = datos.vidas;
  pintarNormas(preparada, true);
  pintarRandomizer(preparada, true);
  pintarArbitro(preparada, true);
  const elegir = campo(".semana-preparado");
  if (elegir) elegir.value = preparada ? preparada.id : "";
  campo("#semana-premio").value = datos.premio;
  campo(".locke-error").textContent = "";
}

const campoDeNumero = (id, texto, valor, { min, max, paso = 1 }) =>
  `<label><span>${texto}</span>${campoNumero(`<input id="${id}" type="number" min="${min}" max="${max}" step="${paso}" value="${valor}">`)}</label>`;

function elegirPreparado() {
  const hechas = yaHechas();
  const opcion = ({ id, nombre, juego, randomizer, conjunto }) =>
    `<option value="${id}">${escaparHTML([t(nombre), nombreDeJuego(juego), randomizer ? "Randomlocke" : (CONJUNTOS_HECHOS.find((hecho) => hecho.id === conjunto) || {}).nombre].filter(Boolean).join(" · "))}</option>`;
  const grupo = (texto, lista) => (lista.length ? `<optgroup label="${escaparHTML(texto)}">${lista.map(opcion).join("")}</optgroup>` : "");
  const quedan = PREPARADAS.filter((cada) => !hechas.includes(cada.id));
  return `
    <label class="campo-ancho">
      <span>${t("Uno preparado")}</span>
      <select class="semana-preparado">
        <option value="">${t("Ninguno: lo escribo yo")}</option>
        ${grupo(t("Sin usar ({n})", { n: quedan.length }), quedan)}
        ${grupo(t("Ya usados"), PREPARADAS.filter((cada) => hechas.includes(cada.id)))}
      </select>
    </label>`;
}

function pintarSemana(locke) {
  preparada = null;
  const caja = campo(".locke-semana");
  const plantilla = esPlantilla(locke);
  caja.hidden = !plantilla && (Boolean(locke) || !soyAdministrador());
  caja.innerHTML = caja.hidden ? "" : `
    <div class="locke-extra">
      <span class="etiqueta-campo">${icono("calendario")} ${t("Locke de la semana")}</span>
      ${plantilla ? "" : interruptorExtra("locke-semana-activo", t("Locke de la semana"), t("Solo lo ves tú"), false, true)}
      <p class="locke-busca-nota">${plantilla
        ? t("El nombre, la descripción y las normas se cambian también a quien ya lo juega. El juego, las vidas y el randomizer, no.")
        : t("Solo lo ves tú. Se ofrece a todo el mundo: cada uno lo juega en el suyo, con un chat y una clasificación para todos.")}</p>
      <div class="campos-locke semana-ajustes">
        ${plantilla ? "" : elegirPreparado()}
        ${campoDeNumero("semana-plazas", t("Plazas"), plazasDe(locke), { min: 1, max: PLAZAS_MAX })}
        ${campoDeNumero("semana-premio", t("Premio en Pokédólares"), plantilla ? locke.premio || 0 : PREMIO, { min: 0, max: PREMIO_MAX, paso: 100 })}
      </div>
      <p class="locke-busca-nota semana-ajustes-nota">${t("El premio se lo lleva cada uno que se lo pase con su partida vinculada. En los juegos que la web no sabe leer, va sin premio.")}</p>
    </div>`;
  ponerModoSemana(plantilla);
}

function ponerModoSemana(si) {
  const antes = enModoSemana();
  dialogo.classList.toggle("es-semana", si);
  if (si === antes) return;
  campo("#locke-vidas").closest(".locke-bloque").querySelector(".locke-bloque-titulo").textContent = si ? t("Vidas") : t("Vidas y combates");
  campo(".campo-descripcion > span").textContent = si ? t("Descripción: lo primero que se lee antes de apuntarse") : t("Descripción (opcional)");
  campo("#locke-descripcion").rows = si ? 5 : 3;
  if (si) campo(".locke-extras").open = true;
}

// Lo que ya no cambia en uno que está ofrecido: hay gente jugándolo
function fijarSemana() {
  for (const selector of [".juego-select", ".juego-otro", "#locke-kanto", "#locke-vidas", "#locke-infinitas", ".locke-randomizer-elegir"]) campo(selector).disabled = true;
}

// Recién creado: sale en «Buscar lockes» y se abre la ventana para anunciarlo
async function ofrecerRecienCreado(locke) {
  try {
    await ofrecerSemana(locke);
  } catch (error) {
    console.error("No se ha podido ofrecer el locke de la semana", error);
    await avisar(`${t("El locke está creado, pero aún no se ofrece a la gente.")}\n\n${explicarFallo(error, null)}`);
  }
  abrirLocke(locke.id);
  await abrirGestion(locke.id, true);
}

// ---------- Normas ----------
//
// Un desplegable: las generales, tus conjuntos y, al editar, el del locke si tú no lo tienes
// (para no perderlo al guardar). Solo quien lo creó lo cambia.

const SIN_NORMAS = "";
// (ID_HECHO, de js/comun/normas.js: las ya hechas, sin tener que crear antes un conjunto en «Normas»)
const LAS_DEL_LOCKE = "__locke";

function pintarNormas(locke, creador) {
  const delLocke = normasDeLocke(locke);
  const mios = conjuntos();
  const loTengo = delLocke && (delLocke.id === ID_GENERALES || String(delLocke.id).startsWith(ID_HECHO) || mios.some((conjunto) => conjunto.id === delLocke.id));

  let elegido = ID_GENERALES;
  if (delLocke) elegido = loTengo ? delLocke.id : LAS_DEL_LOCKE;
  // Un locke de antes de que hubiera normas: a quien lo creó se le proponen las generales
  else if (locke && !creador) elegido = SIN_NORMAS;

  const opcion = (valor, texto) =>
    `<option value="${escaparHTML(valor)}" ${valor === elegido ? "selected" : ""}>${escaparHTML(texto)}</option>`;

  campo(".locke-normas").innerHTML = `
    <select class="locke-normas-elegir" ${creador ? "" : "disabled"}>
      ${opcion(ID_GENERALES, NOMBRE_GENERALES)}
      ${mios.map((conjunto) => opcion(conjunto.id, conjunto.nombre)).join("")}
      <optgroup label="${t("Ya hechas")}">
        ${CONJUNTOS_HECHOS.filter((hecho) => hecho.normas.length && hecho.id !== "basico").map((hecho) => opcion(`${ID_HECHO}${hecho.id}`, hecho.nombre)).join("")}
      </optgroup>
      ${delLocke && !loTengo ? opcion(LAS_DEL_LOCKE, `${delLocke.nombre} (${t("la del locke")})`) : ""}
      ${opcion(SIN_NORMAS, t("Sin normas"))}
    </select>`;
}

// Lo que se guarda en el locke: la copia del conjunto elegido (o null)
function normasElegidas(locke) {
  const valor = campo(".locke-normas-elegir").value;
  if (valor === SIN_NORMAS) return null;
  if (valor === LAS_DEL_LOCKE) return normasDeLocke(locke);
  return copiaParaLocke(valor);
}

// ---------- Árbitro ----------
//
// Qué normas vigila la web en la partida vinculada de cada uno (js/partida/arbitro.js). Es
// opcional: viene apagado, y al encenderlo se eligen las normas. Solo quien crea el locke lo
// cambia.

// «Monotipo»: de qué tipo tiene que ser el equipo (o el que elija cada uno: el que más se repite en el suyo)
function selectorMonotipo(valor, creador) {
  const tipos = Object.entries(TIPOS_ES).map(([tipo, texto]) => [tipo, t(texto)]).sort((uno, otro) => uno[1].localeCompare(otro[1]));
  return `
    <select class="locke-monotipo" aria-label="${t("Tipo del monotipo")}" ${valor ? "" : "hidden"} ${creador ? "" : "disabled"}>
      ${[[MONOTIPO_LIBRE, t("El que elija cada uno")], ...tipos].map(([id, texto]) => `<option value="${id}" ${id === valor ? "selected" : ""}>${escaparHTML(texto)}</option>`).join("")}
    </select>`;
}

function pintarArbitro(locke, creador) {
  const activo = Boolean(locke && locke.arbitro);
  const activas = (locke && locke.arbitro) || {};
  // El interruptor, arriba a la derecha de su tarjeta (la explicación, al pasar el ratón); debajo,
  // encendido, una casilla por norma que se vigila
  const ayuda = t("Solo se vigila a quien vincule su partida, en los juegos que la web sabe leer. Si ve algo raro, lo apunta en la actividad del locke y los demás lo ven; quien lo recibe puede retirarlo si se ha equivocado.");
  campo(".locke-arbitro").innerHTML =
    `${interruptorExtra("locke-arbitro-activo", t("Activar el árbitro"), ayuda, activo, creador)}
    <div class="locke-arbitro-reglas" ${activo ? "" : "hidden"}>` +
    REGLAS_ARBITRO.map((regla) => {
      const [titulo, detalle] = TEXTOS_ARBITRO[regla];
      return `
        <label class="locke-arbitro-regla" title="${escaparHTML(detalle)}">
          <input type="checkbox" data-regla="${regla}" ${activas[regla] ? "checked" : ""} ${creador ? "" : "disabled"}>
          <span>${escaparHTML(titulo)}</span>
          ${regla === "monotipo" ? selectorMonotipo(activas.monotipo, creador) : ""}
        </label>`;
    }).join("") +
    `</div>`;
}

// El interruptor de cada extra (árbitro, seguidores, cadena): el texto, para los lectores de pantalla
function interruptorExtra(id, texto, ayuda, encendido, libre) {
  return `
    <label class="locke-extra-interruptor" title="${escaparHTML(ayuda)}">
      <span class="locke-extra-texto">${escaparHTML(texto)}</span>
      <input id="${id}" class="interruptor" type="checkbox" ${encendido ? "checked" : ""} ${libre ? "" : "disabled"}>
    </label>`;
}

function arbitroElegido() {
  if (!campo("#locke-arbitro-activo").checked) return null;
  const reglas = {};
  for (const casilla of campo(".locke-arbitro").querySelectorAll("input[data-regla]")) {
    reglas[casilla.dataset.regla] = casilla.checked;
  }
  if (reglas.monotipo) reglas.monotipo = campo(".locke-monotipo").value;
  return arbitroLimpio(reglas);
}

// ---------- Seguidores ----------
//
// Un enlace de solo lectura (seguir.html) para que cualquiera, sin cuenta, vea el marcador, el
// cementerio y la actividad: pensado para quien lo juega en directo. Lo enciende y apaga quien
// crea el locke; los demás jugadores lo ven marcado en la tarjeta y pueden copiar el enlace.

function pintarSeguidores(locke, creador) {
  const publico = Boolean(locke && locke.publico);
  const ayuda = t("Cualquiera con el enlace verá, sin cuenta, el marcador, el cementerio y la actividad, con los nombres y las fotos de todos los jugadores. No puede cambiar nada. Se apaga cuando quieras.");
  campo(".locke-seguidores").innerHTML = `
    ${interruptorExtra("locke-publico", t("Enlace público de solo lectura"), ayuda, publico, creador)}
    ${locke && publico ? `<div class="locke-enlace"><input readonly value="${escaparHTML(enlaceParaSeguir(locke.id))}"><button type="button" class="locke-enlace-copiar">${icono("copiar")} ${t("Copiar")}</button></div>` : ""}`;
}

// ---------- Partidas a la vista ----------
//
// Por defecto lo de cada uno es secreto (randomlockes). Encendido, todos ven el equipo de la partida
// vinculada de los demás y qué captura cada uno en la actividad (js/comun/lockes.js). Lo enciende y
// apaga quien crea el locke.

function pintarVisible(locke, creador) {
  const ayuda = t("Todos veréis el equipo de la partida vinculada de los demás en su ficha, y en la actividad qué Pokémon captura cada uno (no solo dónde). Apagado, eso es secreto: lo normal en un randomlocke.");
  campo(".locke-visible").innerHTML = interruptorExtra("locke-visible", t("Ver el equipo y las capturas de todos"), ayuda, Boolean(locke && locke.visible), creador);
}

// ---------- Soul Link ----------
//
// Lo que captura cada uno en la misma zona queda unido (js/versus/soullink.js). Para llevar las parejas, los
// demás tienen que ver qué has capturado: por eso es aparte y viene apagado.

function pintarSoulLink(locke, creador) {
  const ayuda = t("Lo que capture cada uno en la misma zona queda unido: si muere uno, la web avisa a los demás para que apunten también el suyo. Las parejas salen solas de lo que marcáis en «Rutas» o de la partida vinculada, así que todos veréis qué ha capturado cada uno.");
  campo(".locke-soullink").innerHTML = interruptorExtra("locke-soullink", t("Unir las capturas de la misma zona"), ayuda, Boolean(locke && locke.soulLink), creador);
}

async function copiarEnlace(id) {
  const enlace = enlaceParaSeguir(id);
  try {
    await navigator.clipboard.writeText(enlace);
    await avisar(t("Enlace copiado:\n{enlace}", { enlace }));
  } catch (error) {
    await avisar(enlace);
  }
}

// ---------- Cadena ----------
//
// Esta etapa es la primera (o una más) de una cadena de lockes: los números que cada grupo
// quiera (ver «Cadenas de lockes» en js/comun/lockes.js). Una vez empezada, no se deja de ser
// parte de ella desde una etapa que no es la primera.

function pintarCadena(locke, creador) {
  const cadena = locke && locke.cadena;
  const libre = creador && !(cadena && cadena.etapa > 1);
  const numero = (id, etiqueta, valor, maximo, ayuda = "") => `
    <label class="locke-cadena-campo">
      <span>${etiqueta}${ayuda ? ` <small>${ayuda}</small>` : ""}</span>
      ${campoNumero(`<input id="${id}" type="number" min="0" max="${maximo}" value="${valor}" ${creador ? "" : "disabled"}>`)}
    </label>`;

  const ayuda = t("Las vidas de este locke son las de la primera etapa. Al terminarlo, quien creó la cadena crea la siguiente: cada jugador empieza con las vidas que le sobran más las extra si se pasó la ROM, y se lleva los Pokémon que marque en su equipo final.");
  campo(".locke-cadena").innerHTML = `
    ${interruptorExtra("locke-cadena-activa", t("Este locke es una etapa de una cadena"), ayuda, cadena, libre)}
    <div class="locke-cadena-campos" ${cadena ? "" : "hidden"}>
      <label class="locke-cadena-campo locke-cadena-nombre">
        <span>${t("Nombre de la cadena")}</span>
        <input id="locke-cadena-nombre" type="text" maxlength="40" autocomplete="off" placeholder="Megalocke"
               value="${escaparHTML((cadena && cadena.nombre) || "")}" ${creador ? "" : "disabled"}>
      </label>
      ${numero("locke-cadena-extra", t("Vidas extra al pasarse la ROM de una etapa"), (cadena && cadena.vidasExtra) || 0, 99)}
      ${numero("locke-cadena-pasan", t("Pokémon que pasan a la siguiente etapa"), (cadena && cadena.pasan) || 0, 6)}
      ${numero("locke-cadena-total", t("Etapas previstas"), (cadena && cadena.total) || 0, 99, t("(0 = sin decir)"))}
    </div>`;
}

// Lo que se guarda en el locke: los números de la cadena, o null si no es de ninguna
function cadenaElegida(locke) {
  if (!campo("#locke-cadena-activa").checked) return null;
  const numero = (selector, maximo) => Math.max(0, Math.min(maximo, Math.floor(Number(campo(selector).value) || 0)));
  const antes = locke && locke.cadena;
  return {
    id: (antes && antes.id) || nuevoIdCadena(),
    nombre: campo("#locke-cadena-nombre").value.trim().slice(0, 40) || campo("#locke-nombre").value.trim(),
    etapa: (antes && antes.etapa) || 1,
    total: numero("#locke-cadena-total", 99),
    vidasExtra: numero("#locke-cadena-extra", 99),
    pasan: numero("#locke-cadena-pasan", 6)
  };
}

// ---------- Rutas y level caps ----------
//
// Igual que las normas: las del juego (las de la web, si es uno de la web) o unas
// personalizadas tuyas, de las que el locke se lleva una copia. Al editar, también la que ya
// tenga el locke si tú no la tienes. Solo quien lo creó lo cambia.

const DEL_JUEGO = "";
const PERSONALIZADOS = {
  rutas: { campo: "rutasPropias", almacen: rutasPropias, copia: copiaRutasParaLocke, hueco: ".locke-rutas" },
  caps: { campo: "capsPropios", almacen: capsPropios, copia: copiaCapsParaLocke, hueco: ".locke-caps" }
};

function pintarPersonalizado(tipo, locke, creador) {
  const { campo: clave, almacen, hueco } = PERSONALIZADOS[tipo];
  const delLocke = locke && locke[clave];
  const mios = almacen.listas().filter((lista) => !lista.recibido || (delLocke && lista.id === delLocke.id));
  const loTengo = delLocke && mios.some((lista) => lista.id === delLocke.id);
  const elegido = delLocke ? (loTengo ? delLocke.id : LAS_DEL_LOCKE) : DEL_JUEGO;

  const opcion = (valor, texto) =>
    `<option value="${escaparHTML(valor)}" ${valor === elegido ? "selected" : ""}>${escaparHTML(texto)}</option>`;

  campo(hueco).innerHTML = `
    <select class="locke-normas-elegir locke-${tipo}-elegir" ${creador ? "" : "disabled"}>
      ${opcion(DEL_JUEGO, t("Las del juego"))}
      ${mios.map((lista) => opcion(lista.id, lista.nombre)).join("")}
      ${delLocke && !loTengo ? opcion(LAS_DEL_LOCKE, `${delLocke.nombre} (${t("la del locke")})`) : ""}
    </select>`;
}

function personalizadoElegido(tipo, locke) {
  const { campo: clave, copia } = PERSONALIZADOS[tipo];
  const valor = campo(`.locke-${tipo}-elegir`).value;
  if (valor === DEL_JUEGO) return null;
  if (valor === LAS_DEL_LOCKE) return (locke && locke[clave]) || null;
  return copia(valor);
}

// ---------- Randomizer ----------
//
// Sin randomizer, unas normas guardadas con nombre, las sueltas de la sección «Randomizer» (y, al
// editar, las que ya lleve el locke). El locke se lleva una copia: { nombre, reglas }. Solo quien
// lo creó lo cambia; los demás las usan en «Randomizar mi ROM» (cada uno con su propio azar).

const SIN_RANDOMIZER = "";
const LAS_MIAS = "mias";
const GUARDADA = "guardada:";

function pintarRandomizer(locke, creador) {
  const delLocke = locke && locke.randomizer;
  const mias = misReglas();
  const elegido = delLocke ? LAS_DEL_LOCKE : SIN_RANDOMIZER;
  const opcion = (valor, texto) =>
    `<option value="${escaparHTML(valor)}" ${valor === elegido ? "selected" : ""}>${escaparHTML(texto)}</option>`;
  const guardadas = normasGuardadas();
  campo(".locke-randomizer").innerHTML = `
    <div class="locke-randomizer-fila">
      <select class="locke-normas-elegir locke-randomizer-elegir" ${creador ? "" : "disabled"}>
        ${opcion(SIN_RANDOMIZER, t("Sin randomizer"))}
        ${delLocke ? opcion(LAS_DEL_LOCKE, `${t("Las del locke")}${delLocke.nombre ? ` (${delLocke.nombre})` : ""}`) : ""}
        ${guardadas.map((n) => opcion(`${GUARDADA}${n.id}`, n.nombre)).join("")}
        ${mias && hayAlgo(mias) ? opcion(LAS_MIAS, t("Las sueltas de mi sección Randomizer")) : ""}
      </select>
      ${creador ? `<button type="button" class="locke-randomizer-editar">${icono("lapiz")} ${t("Preparar normas")}</button>` : ""}
    </div>
    <p class="locke-randomizer-resumen"></p>`;
  resumenRandomizer(locke);
}

// Lo que cambian las normas elegidas, en pocas palabras (para que quien crea el locke sepa qué
// está eligiendo)
function resumenRandomizer(locke) {
  const elegidas = randomizerElegido(locke);
  const texto = campo(".locke-randomizer-resumen");
  if (!texto) return;
  texto.textContent = elegidas ? t("Cambian: {cambios}.", { cambios: resumenNormas(elegidas.reglas) || t("nada") }) : "";
  texto.hidden = !elegidas;
}

function randomizerElegido(locke) {
  const valor = campo(".locke-randomizer-elegir").value;
  if (valor === SIN_RANDOMIZER) return null;
  if (valor === LAS_DEL_LOCKE) return (locke || preparada || {}).randomizer || null;
  if (valor === LAS_MIAS) return { nombre: t("Personalizadas"), reglas: misReglas() };
  if (valor.startsWith(GUARDADA)) {
    const n = normasGuardadas().find((x) => x.id === valor.slice(GUARDADA.length));
    return n ? { nombre: n.nombre, reglas: n.reglas } : null;
  }
  return null;
}
// «Randomizar mi ROM»: la sección con las normas del locke
async function irARandomizer(id) {
  const modulo = await import("../randomizer/index.js");
  modulo.usarLocke(id);
  irA("randomizer");
}

// Lo que abren los botones «Rutas» y «Level caps» de un locke: sus personalizados o, si no
// tiene, los de su juego (si es uno de la web). "" si nada.
function destinoDe(locke, tipo) {
  const propio = locke[PERSONALIZADOS[tipo].campo];
  if (propio) return propio.id;
  return juegoConDatos(locke) ? locke.juego : "";
}

// Botón «Normas» de un locke: se abre la sección con las suyas arriba
async function irANormas(id) {
  const modulo = await import("../normas/index.js");
  modulo.verNormasDeLocke(id);
  irA("normas");
}

// ---------- Ventana para elegir amigos ----------

function abrirElegirAmigos() {
  const yaElegidos = new Set(elegidos.map((perfil) => perfil.uid));
  const libres = invitables.filter((perfil) => !yaElegidos.has(perfil.uid));
  const cuerpo = dialogoElegir.querySelector(".elegir-lista");

  cuerpo.innerHTML = libres.length
    ? libres
        .sort((uno, otro) => uno.nombre.localeCompare(otro.nombre, LOCALE))
        .map(
          (perfil) => `
            <label class="locke-amigo">
              <input type="checkbox" value="${escaparHTML(perfil.uid)}">
              <span>${escaparHTML(perfil.nombre)}</span>
            </label>`
        )
        .join("")
    : `<p class="locke-sin-amigos">${
        amigosAceptados().length
          ? t("Ya están todos tus amigos.")
          : t("Todavía no tienes amigos. Agrégalos en «Amigos» y espera a que te acepten.")
      }</p>${!editando || soyCreador(lockePorId(editando))
        ? `<p class="locke-sin-amigos">${t("O usa «Invitar con un enlace»: entra quien lo abra, sin ser amigos.")}</p>`
        : ""}`;

  dialogoElegir.querySelector(".elegir-ok").disabled = !libres.length;
  dialogoElegir.showModal();
}

function anadirElegidos() {
  const marcados = new Set([...dialogoElegir.querySelectorAll("input:checked")].map((casilla) => casilla.value));
  elegidos.push(...invitables.filter((perfil) => marcados.has(perfil.uid)));
  dialogoElegir.close();
  pintarIntegrantes(editando ? lockePorId(editando) : null);
}

// ---------- Combates (en la ventana) ----------
//
// Cuántos tendrá el locke y, debajo, una casilla por combate para ponerle nombre («Tras la 3ª
// medalla», «Liga»...). Sin nombre sale «Combate 1», «Combate 2»...

const MAX_COMBATES = 12;

function pintarNombresCombates(nombres, editable) {
  campo(".locke-combates-nombres").innerHTML = nombres
    .map(
      (nombre, i) =>
        `<input class="locke-combate-nombre" type="text" maxlength="30" autocomplete="off" placeholder="${t("Combate {n}", { n: i + 1 })}"
                value="${escaparHTML(nombre)}" ${editable ? "" : "disabled"}>`
    )
    .join("");
}

function nombresCombatesDelDialogo() {
  return [...dialogo.querySelectorAll(".locke-combate-nombre")].map((casilla) => casilla.value.trim());
}

// locke: el que se edita; sin él, uno nuevo
async function abrirDialogo(locke = null) {
  // Lo primero, abrir. Pase lo que pase después, el botón nunca puede quedarse sin
  // hacer nada: si algo falla, se ve el motivo dentro del diálogo.
  if (!dialogo.open) dialogo.showModal();

  editando = locke ? locke.id : null;
  const creador = !locke || soyCreador(locke);
  const cerrado = Boolean(locke && locke.estado === "cerrado");
  invitables = [];

  const error = campo(".locke-error");
  // Si el perfil no ha cargado se tira del nombre y la foto de Google y de los tipos de
  // siempre: así al menos se puede rellenar el formulario y ver qué pasa al crear.
  const mio = miPerfilOProvisional();
  error.textContent = fallaElPerfil() || fallaLasAmistades();

  campo(".locke-dialogo-titulo").textContent = locke ? t("Editar locke") : t("Nuevo locke");
  campo("#locke-crear").textContent = locke ? t("Guardar") : t("Crear locke");
  campo("#locke-crear").hidden = cerrado && !creador;
  campo("#locke-borrar").hidden = !locke || !creador || !sePuedeBorrarLocke(locke);

  // Los tipos: los míos, más el del locke si ya no lo tengo (para no perderlo al guardar)
  const tipos = tiposDe(mio).slice();
  if (locke && locke.tipo && !tipos.some((t) => t.id === locke.tipo.id)) tipos.push(locke.tipo);
  const tipoElegido = locke && locke.tipo ? locke.tipo.id : tipos[0].id;
  campo("#locke-tipo").innerHTML = tipos
    .map(
      (tipo) =>
        `<option value="${escaparHTML(tipo.id)}" ${tipo.id === tipoElegido ? "selected" : ""}>${escaparHTML(tipo.nombre)}</option>`
    )
    .join("");

  // Reglas y extras: plegadas al crear (son opcionales); al editar, abiertas
  campo(".locke-extras").open = Boolean(locke);

  campo("#locke-nombre").value = locke ? locke.nombre : "";
  campo("#locke-descripcion").value = locke ? locke.descripcion || "" : "";
  campo(".locke-campo-juego").innerHTML = plantillaCampoJuego(locke || {});
  // Kanto en HeartGold / SoulSilver: al crear, como esté en «Level caps»
  campo("#locke-kanto").checked = locke ? conKanto(locke) : kantoEnCaps();
  campo("#locke-kanto").disabled = !creador;
  mostrarKanto();
  campo("#locke-infinitas").checked = Boolean(locke && locke.vidasIlimitadas);
  campo("#locke-vidas").value = locke && !locke.vidasIlimitadas ? locke.vidasIniciales : VIDAS_POR_DEFECTO;

  // Lo que no es del creador, apagado. Las vidas, además, solo antes de que empiece nadie.
  const vidasLibres = !locke || (creador && sePuedenCambiarVidas(locke));
  for (const selector of ["#locke-nombre", "#locke-descripcion", "#locke-tipo", ".juego-select", ".juego-otro"]) {
    campo(selector).disabled = !creador;
  }
  campo("#locke-infinitas").disabled = !vidasLibres;
  campo("#locke-vidas").disabled = !vidasLibres || campo("#locke-infinitas").checked;
  campo(".campo-vidas").title = vidasLibres ? "" : t("Ya hay gente jugando: sus vidas solo las cambia cada uno.");

  // La apuesta: solo al crear (luego se queda la que hay), y nunca más de lo que tienes
  const tengo = saldo(miPerfil() || {});
  const apuestaActual = locke ? locke.apuesta || 0 : 0;
  const libre = !APUESTAS_LOCKE.includes(apuestaActual);
  campo("#locke-apuesta").innerHTML = APUESTAS_LOCKE
    .map((n) => `<option value="${n}" ${!libre && n === apuestaActual ? "selected" : ""} ${!locke && n > tengo ? "disabled" : ""}>${n ? t("{n} Pokédólares", { n: n.toLocaleString(LOCALE) }) : t("Sin apuesta")}</option>`)
    .join("") + `<option value="otra" ${libre ? "selected" : ""} ${!locke && tengo < 1 ? "disabled" : ""}>${t("Otra cantidad")}</option>`;
  campo("#locke-apuesta").disabled = Boolean(locke);
  campo("#locke-apuesta-otra").value = libre ? apuestaActual : "";
  campo("#locke-apuesta-otra").max = String(Math.max(1, tengo));
  campo("#locke-apuesta-otra").disabled = Boolean(locke);
  campo(".campo-apuesta-otra").hidden = !libre;
  campo(".campo-apuesta").title = locke ? t("La apuesta solo se elige al crear el locke.") : t("Tienes {n} Pokédólares.", { n: tengo.toLocaleString(LOCALE) });

  const combates = locke ? combatesDe(locke) : [];
  const combatesLibres = creador && !cerrado;
  campo("#locke-combates").value = combates.length;
  campo("#locke-combates").disabled = !combatesLibres;
  pintarNombresCombates(combates.map((combate) => combate.nombre || ""), combatesLibres);

  // Ventana recién abierta: nadie elegido todavía
  elegidos = [];
  conEnlace = false;
  pintarIntegrantes(locke);
  pintarBusca(locke, creador);
  pintarNormas(locke, creador);
  pintarPersonalizado("rutas", locke, creador);
  pintarPersonalizado("caps", locke, creador);
  pintarRandomizer(locke, creador);
  pintarArbitro(locke, creador);
  pintarSeguidores(locke, creador);
  pintarVisible(locke, creador);
  pintarSoulLink(locke, creador);
  pintarCadena(locke, creador);
  pintarSemana(locke);
  if (esPlantilla(locke)) fijarSemana();
  // (La primera vez aún no se sabe si soy el administrador)
  miRol().then(() => soyAdministrador() && !locke && dialogo.open && !editando && campo(".locke-semana").hidden && pintarSemana(null));
  if (!locke) campo("#locke-nombre").focus();
  if (!cerrado) await cargarInvitables(locke);
}

// «Retar a un locke» desde el perfil de un amigo: la ventana de «Nuevo locke» con él ya
// puesto para invitarlo
export async function retarA(uid) {
  await abrirDialogo(null);
  const perfil = invitables.find((cada) => cada.uid === uid);
  if (perfil && !elegidos.some((cada) => cada.uid === uid)) {
    elegidos.push(perfil);
    pintarIntegrantes(null);
  }
}

// La ventana de «Nuevo locke», desde fuera (la portada: js/invitacion.js)
export function nuevoLocke() {
  botonNuevo.click();
}

// La misma, con «Busca gente» ya encendido
async function nuevoQueBusca() {
  await abrirDialogo(null);
  campo("#locke-buscar").checked = true;
  revisarBusca();
}

// «Buscar lockes», desde fuera (el foro)
export function abrirBuscarLockes() {
  abrirBuscar();
}

// Abrir un locke concreto (desde «Amigos»: los que jugáis juntos)
export function abrirElLocke(id) {
  abrirLocke(id);
}

async function guardar() {
  const mio = miPerfilOProvisional();
  const usuario = usuarioActual();
  const error = dialogo.querySelector(".locke-error");
  const locke = editando ? lockePorId(editando) : null;

  const nombre = dialogo.querySelector("#locke-nombre").value.trim();
  const descripcion = dialogo.querySelector("#locke-descripcion").value.trim();
  const vidasIlimitadas = dialogo.querySelector("#locke-infinitas").checked;
  const vidas = Math.max(0, Math.min(999, Number(dialogo.querySelector("#locke-vidas").value) || 0));
  const idTipo = dialogo.querySelector("#locke-tipo").value;
  const tipos = tiposDe(mio).concat(locke && locke.tipo ? [locke.tipo] : []);
  const semana = enModoSemana();
  const tipo = semana ? TIPO_SEMANA : tipos.find((cada) => cada.id === idTipo) || tipos[0];
  const { juego, juegoOtro } = leerCampoJuego(dialogo.querySelector(".campo-juego"));
  const normas = normasElegidas(locke);
  const rutasPropias = personalizadoElegido("rutas", locke);
  const capsPropios = personalizadoElegido("caps", locke);
  const randomizer = randomizerElegido(locke);
  const arbitro = arbitroElegido();
  // (El de la semana, público: se leen sus normas antes de entrar)
  const publico = semana || campo("#locke-publico").checked;
  const visible = !semana && campo("#locke-visible").checked;
  const soulLink = !semana && campo("#locke-soullink").checked;
  const cadena = semana ? null : cadenaElegida(locke);
  const combates = semana ? [] : nombresCombatesDelDialogo();
  const kanto = juego === "hgss" && campo("#locke-kanto").checked;
  const busca = semana ? null : buscaElegida(nombre);

  // Lo único imprescindible es el nombre: un locke para ti solo también vale
  if (!nombre) {
    error.textContent = t("Ponle un nombre.");
    dialogo.querySelector("#locke-nombre").focus();
    return;
  }

  const entre = (selector, min, max) => Math.max(min, Math.min(max, Math.floor(Number(campo(selector).value) || 0)));
  const plazas = semana ? entre("#semana-plazas", 1, PLAZAS_MAX) : 0;
  const premio = semana && sePuedeLeer({ juego }) ? entre("#semana-premio", 0, PREMIO_MAX) : 0;

  if (semana && !juego && !juegoOtro) {
    error.textContent = t("Elige el juego.");
    dialogo.querySelector(".juego-select").focus();
    return;
  }

  const nuevos = semana ? [] : elegidos.slice();

  if (!locke) {
    const nombres = { [usuario.uid]: mio.nombre };
    const fotos = { [usuario.uid]: mio.foto || "" };
    for (const perfil of nuevos) {
      nombres[perfil.uid] = perfil.nombre;
      fotos[perfil.uid] = perfil.foto || "";
    }

    const otra = !semana && campo("#locke-apuesta").value === "otra";
    const apuesta = semana ? 0 : otra ? Math.floor(Number(campo("#locke-apuesta-otra").value) || 0) : Number(campo("#locke-apuesta").value) || 0;
    if (otra && apuesta < 1) {
      error.textContent = t("Pon cuántos Pokédólares quieres apostar.");
      campo("#locke-apuesta-otra").focus();
      return;
    }
    if (apuesta > saldo(miPerfil() || {})) {
      error.textContent = t("No tienes tantos Pokédólares para apostar.");
      return;
    }
    const nuevo = await crearLocke({
      nombre, descripcion, tipo, juego, juegoOtro, vidas, vidasIlimitadas, normas, rutasPropias, capsPropios, randomizer,
      arbitro, publico, visible, soulLink, cadena, combates, invitados: nuevos.map((perfil) => perfil.uid), nombres, fotos, kanto, apuesta,
      semana: semana ? hoy() : "", plazas, premio
    });
    // «Level caps» de HGSS, con Kanto o sin él como este locke
    if (juego === "hgss") cambiarKantoEnCaps(kanto);
    if (semana) {
      dialogo.close();
      const { id: usada } = preparada || {};
      if (usada && !yaHechas().includes(usada)) {
        guardarMiPerfil({ semanasHechas: [...yaHechas(), usada] }).catch((fallo) => console.error("No se ha podido apuntar que ese preparado ya está usado", fallo));
      }
      await ofrecerRecienCreado({ id: nuevo, semana: hoy(), nombre, juego, juegoOtro });
      return;
    }
    if (busca) await guardarBusca({ id: nuevo, nombre, juego, juegoOtro, tipo: tipo.nombre }, busca);
    if (conEnlace) {
      dialogo.close();
      abrirEnlaceInvitacion(nuevo, nombre);
      return;
    }
  } else {
    // Si se acaban de cambiar las vidas de partida, los invitados entran ya con las nuevas
    const vidasNuevas = soyCreador(locke) && sePuedenCambiarVidas(locke) ? (vidasIlimitadas ? 0 : vidas) : undefined;

    if (soyCreador(locke)) {
      await editarLocke(locke.id, {
        nombre, descripcion, tipo, juego, juegoOtro, vidas, vidasIlimitadas, normas, rutasPropias, capsPropios, randomizer,
        arbitro, publico, visible, soulLink, cadena, combates, kanto, plazas, premio
      });
      if (juego === "hgss" && kanto !== conKanto(locke)) cambiarKantoEnCaps(kanto);
      // Si tiene enlace para entrar, que enseñe el nombre y el juego nuevos
      ponerAlDiaEnlace(locke.id).catch((fallo) => console.error("No se ha podido poner al día el enlace del locke", fallo));
      if (!semana) await guardarBusca({ id: locke.id, nombre, juego, juegoOtro, tipo: tipo.nombre }, busca);
    }
    // Invitar va aparte: lo puede hacer cualquiera de dentro, no solo el creador
    if (nuevos.length) await invitarALocke(locke.id, nuevos, vidasNuevas);
  }

  dialogo.close();
}

// (Del de la semana, cada uno borra el suyo)
function preguntarSiBorra(locke) {
  const quePasa = esPlantilla(locke) ? t("Ya no se podrá apuntar nadie. Los que lo juegan siguen con el suyo, su chat y su clasificación.")
    : locke.semana ? t("Dejas de salir en la clasificación.") : t("Lo pierden todos los que juegan.");
  return confirmar(`${t("¿Borrar «{nombre}»?", { nombre: locke.nombre })}\n\n${quePasa}`);
}

async function borrarDesdeElDialogo() {
  const locke = editando ? lockePorId(editando) : null;
  if (!locke || !(await preguntarSiBorra(locke))) return;

  await borrarLocke(locke.id);
  dialogo.close();
}

// Atajos del locke a Rutas o Level caps: se deja apuntado el juego y se abre la sección,
// que al mostrarse lo lee (ver mostrar() en js/rutas y js/levelcaps).
function irAlJuego(seccionDestino, idJuego, locke) {
  escribir(CLAVES_JUEGO[seccionDestino], idJuego);
  // Con varios lockes abiertos de ese juego, Rutas y Level caps enseñan el progreso de este
  if (locke) elegirLockeDeProgreso(idJuego, locke.id);
  // Level caps de un locke con randomizer: el multiplicador de niveles de sus normas, el mismo
  // para todos (sale de las normas del locke, no de la ROM de cada uno)
  if (seccionDestino === "levelcaps" && locke && locke.randomizer) {
    const subida = Number(completarReglas(locke.randomizer.reglas).entrenadores.nivel) || 0;
    const multiplicadores = leer(CLAVE_MULTIPLICADOR_CAPS, {}) || {};
    if (subida) multiplicadores[idJuego] = 1 + subida / 100;
    else delete multiplicadores[idJuego];
    escribir(CLAVE_MULTIPLICADOR_CAPS, multiplicadores);
  }
  // Rutas de un locke: con «Hierba en los pueblos» en sus normas, esos pueblos salen también
  if (seccionDestino === "rutas" && locke) {
    const conHierba = hierbaEnPueblos(locke);
    const juegos = leer(CLAVE_HIERBA_RUTAS, {}) || {};
    if (conHierba) juegos[idJuego] = true;
    else delete juegos[idJuego];
    escribir(CLAVE_HIERBA_RUTAS, juegos);
  }
  irA(seccionDestino);
}

function textoDeError(error, que) {
  return error && error.code === "permission-denied"
    ? t("Firebase no deja {que}. Falta publicar las reglas de Firestore.", { que: t(que) })
    : t("No se ha podido {que}. Inténtalo otra vez.", { que: t(que) });
}

// ---------- Arranque ----------

export function iniciar() {
  seccion = document.querySelector("#vista-lockes");
  lista = seccion.querySelector(".versus-lista");
  barra = seccion.querySelector(".barra-versus");
  // La lista y, a su derecha, el panel de un locke abierto: juntos en una rejilla
  const columnas = document.createElement("div");
  columnas.className = "versus-columnas";
  lista.before(columnas);
  columnas.append(lista);
  panelLocke = document.createElement("aside");
  panelLocke.className = "locke-panel";
  panelLocke.hidden = true;
  columnas.append(panelLocke);
  montarPanel(panelLocke);
  // En el móvil, el locke abierto y su actividad y chat no caben a la vez: dos pestañas (js/movil.js)
  pestanasMovil = crearPestanas(seccion, columnas, [
    { id: "partida", nombre: t("Partida"), icono: "espadas" },
    { id: "panel", nombre: t("Actividad y chat"), icono: "mensaje" }
  ]);
  aviso = seccion.querySelector(".versus-aviso");
  // Pestañas «En marcha / Archivados / Terminados», a la izquierda del botón de cómo verlos
  pestanas = document.createElement("div");
  pestanas.className = "lockes-pestanas";
  pestanas.setAttribute("role", "group");
  pestanas.setAttribute("aria-label", t("Qué lockes ver"));
  pestanas.hidden = true;
  seccion.querySelector(".lockes-vista").before(pestanas);
  // Si se pintaron sin verse (la sección escondida) o cambia la letra, se vuelve a medir el parche
  if ("ResizeObserver" in window) new ResizeObserver(() => colocarDeslizador()).observe(pestanas);
  pestanas.addEventListener("click", (e) => {
    const boton = e.target.closest("[data-pestana]");
    if (!boton) return;
    verPestana(boton.dataset.pestana);
    pintar();
  });
  botonNuevo = seccion.querySelector("#nuevo-locke");
  dialogo = document.querySelector("#dialogo-nuevo-locke");
  dialogoElegir = document.querySelector("#dialogo-elegir-amigos");

  prepararSemana();

  const alFallar = (error) => {
    console.error(error);
    aviso.textContent = t("No se ha podido guardar el cambio.");
  };
  iniciarCementerio(alFallar);
  iniciarEvoluciones();
  iniciarSoulLink(pintar);
  iniciarActividad();
  iniciarCronica();
  iniciarCombates(alFallar);
  iniciarPartida(pintar, (texto) => (aviso.textContent = texto));

  dialogoElegir.querySelector(".elegir-ok").addEventListener("click", anadirElegidos);
  dialogoElegir.querySelector(".elegir-cancelar").addEventListener("click", () => dialogoElegir.close());

  const abrir = (locke) => {
    abrirDialogo(locke).catch((error) => {
      console.error(error);
      // Se dice en los dos sitios: dentro del diálogo si llegó a abrirse, y debajo del
      // botón por si no.
      const texto = error && error.message ? error.message : t("No se ha podido abrir.");
      const hueco = dialogo.querySelector(".locke-error");
      if (hueco) hueco.textContent = texto;
      aviso.textContent = texto;
    });
  };

  // El nombre de la sección, arriba a la izquierda y en grande (estilo Parches, css/layout.css)
  barra.insertAdjacentHTML("afterbegin", `<h2 class="seccion-titulo">${icono("espadas")}<span>${t("Lockes")}</span></h2>`);
  botonNuevo.innerHTML = `${icono("mas")} ${t("Nuevo locke")}`;
  botonNuevo.addEventListener("click", () => abrir(null));
  botonBuscar = document.createElement("button");
  botonBuscar.type = "button";
  botonBuscar.className = "lockes-buscar";
  botonBuscar.innerHTML = `${icono("lupa")} ${t("Buscar lockes")}`;
  botonBuscar.addEventListener("click", abrirBuscar);
  iniciarBuscar({ crear: () => nuevoQueBusca().catch((error) => console.error(error)), abrir: abrirLocke });
  botonVolver = document.createElement("button");
  botonVolver.className = "lockes-volver";
  botonVolver.hidden = true;
  botonVolver.innerHTML = `${icono("izquierda")} ${t("Lockes")}`;
  botonVolver.addEventListener("click", () => cerrarLocke());
  botonNuevo.after(botonBuscar, botonVolver);

  for (const boton of seccion.querySelectorAll(".lockes-vista [data-modo]")) {
    boton.innerHTML = icono(boton.dataset.modo);
    boton.addEventListener("click", () => {
      cambiarModoLockes(boton.dataset.modo === "resumidos");
      pintar();
    });
  }
  aplicarModoLockes();

  dialogo.querySelector("#locke-cancelar").addEventListener("click", () => dialogo.close());
  activarCamposJuego(dialogo);
  dialogo.querySelector(".locke-campo-juego").addEventListener("change", mostrarKanto);

  // Randomizer: el resumen sigue a lo elegido; «Preparar normas» lleva a la sección para
  // montarlas y guardarlas con nombre (luego salen aquí)
  dialogo.querySelector(".locke-randomizer").addEventListener("change", (e) => {
    if (e.target.matches(".locke-randomizer-elegir")) resumenRandomizer(editando ? lockePorId(editando) : null);
  });
  dialogo.querySelector(".locke-arbitro").addEventListener("change", (e) => {
    if (e.target.dataset.regla === "monotipo") dialogo.querySelector(".locke-monotipo").hidden = !e.target.checked;
    if (e.target.id !== "locke-arbitro-activo") return;
    const reglas = dialogo.querySelector(".locke-arbitro-reglas");
    reglas.hidden = !e.target.checked;
    // Al encenderlo por primera vez, con todas las normas puestas (se quitan las que no se quieran), menos
    // «Monotipo», que solo es de los lockes que se juegan así
    const casillas = [...reglas.querySelectorAll("input[data-regla]:not([data-regla='monotipo'])")];
    if (e.target.checked && !casillas.some((casilla) => casilla.checked)) for (const casilla of casillas) casilla.checked = true;
  });
  dialogo.querySelector(".locke-cadena").addEventListener("change", (e) => {
    if (e.target.id === "locke-cadena-activa") dialogo.querySelector(".locke-cadena-campos").hidden = !e.target.checked;
  });
  dialogo.querySelector(".locke-seguidores").addEventListener("click", (e) => {
    if (e.target.closest(".locke-enlace-copiar") && editando) copiarEnlace(editando);
  });
  dialogo.querySelector(".locke-randomizer").addEventListener("click", async (e) => {
    if (!e.target.closest(".locke-randomizer-editar")) return;
    dialogo.close();
    const modulo = await import("../randomizer/index.js");
    modulo.usarLocke(null);
    irA("randomizer");
  });

  // Con vidas ilimitadas el número no pinta nada
  dialogo.querySelector("#locke-infinitas").addEventListener("change", (e) => {
    dialogo.querySelector("#locke-vidas").disabled = e.target.checked;
  });

  // Al cambiar cuántos combates, salen o se van sus casillas (lo escrito se conserva)
  dialogo.querySelector("#locke-combates").addEventListener("input", (e) => {
    const cuantos = Math.max(0, Math.min(MAX_COMBATES, Math.floor(Number(e.target.value) || 0)));
    const nombres = nombresCombatesDelDialogo();
    pintarNombresCombates(Array.from({ length: cuantos }, (_, i) => nombres[i] || ""), true);
  });

  // Enter en el nombre guarda, como en el resto de la web
  dialogo.querySelector("#locke-nombre").addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      dialogo.querySelector("#locke-crear").click();
    }
  });

  dialogo.querySelector("#locke-crear").addEventListener("click", () => {
    dialogo.querySelector(".locke-error").textContent = "";
    guardar().catch((error) => {
      console.error(error);
      dialogo.querySelector(".locke-error").textContent = textoDeError(error, editando ? "guardar los cambios" : "crear el locke");
    });
  });

  // «Otra cantidad»: aparece la casilla para escribirla
  dialogo.querySelector("#locke-apuesta").addEventListener("change", (e) => {
    const otra = e.target.value === "otra";
    dialogo.querySelector(".campo-apuesta-otra").hidden = !otra;
    if (otra) dialogo.querySelector("#locke-apuesta-otra").focus();
    revisarBusca();
  });
  dialogo.querySelector(".locke-busca").addEventListener("change", (e) => {
    if (e.target.id === "locke-buscar") revisarBusca();
  });
  dialogo.querySelector("#locke-borrar").addEventListener("click", () => {
    borrarDesdeElDialogo().catch((error) => {
      console.error(error);
      dialogo.querySelector(".locke-error").textContent = textoDeError(error, "borrar el locke");
    });
  });

  dialogo.querySelector(".locke-dentro").addEventListener("click", (e) => {
    // «Invitar con un enlace»: al crear, se marca; en uno ya creado, sale el enlace
    if (e.target.closest(".locke-con-enlace")) {
      conEnlace = !conEnlace;
      pintarIntegrantes(null);
      dialogo.querySelector(".locke-con-enlace").focus();
      return;
    }
    if (e.target.closest(".locke-sacar-enlace")) {
      abrirEnlaceInvitacion(editando);
      return;
    }

    // «+»: la lista de amigos para elegir
    if (e.target.closest(".locke-anadir")) {
      e.preventDefault();
      abrirElegirAmigos();
      return;
    }

    // X de alguien que aún no se ha guardado: solo se quita de la lista
    const desmarcar = e.target.closest(".locke-desmarcar");
    if (desmarcar) {
      e.preventDefault();
      elegidos = elegidos.filter((perfil) => perfil.uid !== desmarcar.dataset.uid);
      pintarIntegrantes(editando ? lockePorId(editando) : null);
      return;
    }

    const boton = e.target.closest(".locke-quitar");
    if (!boton) return;
    e.preventDefault();
    boton.disabled = true;
    quitarDesdeElDialogo(boton.dataset.uid).catch((error) => {
      console.error(error);
      boton.disabled = false;
      dialogo.querySelector(".locke-error").textContent = textoDeError(error, "quitar a esa persona");
    });
  });

  dialogoEtapa = document.querySelector("#dialogo-etapa");
  activarCamposJuego(dialogoEtapa);
  dialogoEtapa.querySelector(".etapa-cancelar").addEventListener("click", () => dialogoEtapa.close());
  dialogoEtapa.querySelector(".etapa-ok").addEventListener("click", crearEtapa);
  // Las etapas antiguas desplegadas se recuerdan: al llegar un cambio se vuelve a pintar todo
  lista.addEventListener(
    "toggle",
    (e) => {
      const etapa = e.target.closest && e.target.closest(".cadena-etapa");
      if (!etapa) return;
      if (etapa.open) etapasAbiertas.add(etapa.dataset.id);
      else etapasAbiertas.delete(etapa.dataset.id);
    },
    true
  );

  lista.addEventListener("keydown", (e) => {
    const tarjeta = e.target.closest(".locke-tarjeta");
    if (tarjeta && !e.target.closest("button") && (e.key === "Enter" || e.key === " ")) {
      e.preventDefault();
      abrirLocke(tarjeta.dataset.id);
    }
  });

  lista.addEventListener("click", async (e) => {
    // Sin sesión: abre la ventana de entrar de siempre (la del panel lateral)
    if (e.target.closest(".versus-entrar")) {
      document.querySelector(".sesion-boton").click();
      return;
    }
    const siguienteEtapa = e.target.closest(".cadena-siguiente");
    if (siguienteEtapa) {
      abrirEtapa(siguienteEtapa.dataset.id);
      return;
    }
    if (e.target.closest(".lockes-volver")) {
      cerrarLocke();
      return;
    }
    const invitacion = e.target.closest(".locke-invitacion");
    if (invitacion && e.target.closest("button")) {
      for (const cada of invitacion.querySelectorAll("button")) cada.disabled = true;
      const si = Boolean(e.target.closest(".locke-invitacion-si"));
      (si ? aceptarLocke(invitacion.dataset.id) : rechazarLocke(invitacion.dataset.id)).catch((error) => {
        console.error(error);
        for (const cada of invitacion.querySelectorAll("button")) cada.disabled = false;
        aviso.textContent = t("No se ha podido guardar el cambio.");
      });
      return;
    }
    // Repetir, archivar y recuperar: en la tarjeta, en la fila y en el locke abierto
    const gestion = e.target.closest(".locke-repetir, .locke-archivar, .locke-recuperar, .locke-sigo");
    if (gestion) {
      const suId = gestion.closest("[data-id]").dataset.id;
      if (gestion.classList.contains("locke-repetir")) {
        abrirIntento(suId);
        return;
      }
      if (gestion.classList.contains("locke-archivar")) archivarLocke(suId);
      else recuperarLocke(suId);
      pintar();
      return;
    }
    // Una tarjeta (o una fila de la lista resumida): se abre el locke
    const paraAbrir = e.target.closest(".locke-tarjeta, .locke.se-abre");
    if (paraAbrir && !(paraAbrir.matches(".locke.se-abre") && e.target.closest("button, a, .locke-cara, .locke-resumen-cara"))) {
      abrirLocke(paraAbrir.dataset.id);
      return;
    }

    const tarjeta = e.target.closest(".locke");
    const boton = e.target.closest("button");
    if (!tarjeta || !boton) return;


    const id = tarjeta.dataset.id;
    const jugador = e.target.closest(".locke-jugador");
    const locke = lockePorId(id);
    if (!locke) return;

    let tarea = null;

    if (accionPartida(boton, id)) return;
    if (accionSoulLink(boton, id, pintar)) return;
    if (boton.classList.contains("locke-gestion-semana")) {
      abrirGestion(id).catch((error) => {
        console.error(error);
        avisar(t("No se ha podido abrir."));
      });
      return;
    }
    if (boton.matches(".bl-nombre[data-perfil]")) {
      abrirPerfilDe(boton.dataset.perfil);
      return;
    }
    if (boton.classList.contains("locke-plazas")) {
      abrirPlazas(miBusqueda("locke", id).id);
      return;
    }
    if (boton.classList.contains("locke-caidos")) {
      abrirCementerio(id);
      return;
    }
    if (boton.classList.contains("locke-actividad-de")) {
      // Con el locke abierto, el panel de la derecha pasa a ser solo lo suyo
      if (abiertoId) filtrarPanel(jugador.dataset.uid);
      else abrirActividad(id, jugador.dataset.uid);
      return;
    }
    if (boton.classList.contains("locke-ir") && boton.dataset.ir === "normas") {
      tarea = irANormas(id);
    } else if (boton.classList.contains("locke-ir") && boton.dataset.ir === "cementerio") {
      abrirCementerio(id);
    } else if (boton.classList.contains("locke-ir") && boton.dataset.ir === "soullink") {
      abrirSoulLink(id);
    } else if (boton.classList.contains("locke-ir") && boton.dataset.ir === "evoluciones") {
      abrirEvoluciones(id).catch((error) => console.error("No se han podido enseñar las evoluciones", error));
    } else if (boton.classList.contains("locke-ir") && boton.dataset.ir === "randomizer") {
      tarea = irARandomizer(id);
    } else if (boton.classList.contains("locke-ir") && boton.dataset.ir === "actividad") {
      abrirActividad(id);
    } else if (boton.classList.contains("locke-ir") && boton.dataset.ir === "chat") {
      // El chat se descarga la primera vez que se abre
      tarea = import("../chat.js").then((modulo) => modulo.abrirChatLocke(id));
    } else if (boton.classList.contains("locke-ir") && boton.dataset.ir === "cronica") {
      abrirCronica(id);
    } else if (boton.classList.contains("locke-ir") && boton.dataset.ir === "seguir") {
      copiarEnlace(id);
    } else if (boton.classList.contains("locke-ir")) {
      // Unos personalizados que no tienes (o borraste): se apuntan antes de abrirlos
      const personalizado = PERSONALIZADOS[boton.dataset.ir === "rutas" ? "rutas" : "caps"];
      if (locke[personalizado.campo]) personalizado.almacen.recibirDeLocke(locke[personalizado.campo], true);
      irAlJuego(boton.dataset.ir, boton.dataset.juego, locke);
    } else if (boton.classList.contains("locke-editar")) {
      abrir(locke);
    } else if (boton.classList.contains("locke-borrar")) {
      if (await preguntarSiBorra(locke)) tarea = borrarLocke(id);
    } else if (boton.classList.contains("locke-terminar")) {
      abrirTerminar(id);
    } else if (boton.classList.contains("locke-rendirse")) {
      const conApuesta = locke.apuesta ? `\n\n${t("Pierdes lo apostado. Si solo queda uno de los que apostaron, se lo lleva todo.")}` : "";
      if (await confirmar(`${t("¿Rendirte en «{nombre}»?", { nombre: locke.nombre })}\n\n${t("Quedas fuera del locke y no se puede deshacer.")}${conApuesta}`)) tarea = rendirseEnLocke(id);
    } else if (boton.classList.contains("locke-combate")) {
      abrirCombate(id, boton.dataset.combate);
    } else if (boton.classList.contains("locke-medalla")) {
      tarea = alternarMedalla(locke, Number(boton.dataset.medalla));
    } else if (boton.classList.contains("locke-rom")) {
      alternarRom(id);
    } else if (boton.classList.contains("locke-salon-poner") || boton.classList.contains("locke-salon-cambiar")) {
      abrirSalon(id);
    } else if (boton.classList.contains("mas")) {
      tarea = cambiarNumero(id, jugador.dataset.uid, boton.dataset.campo, 1);
    } else if (boton.classList.contains("menos") && boton.dataset.campo === "vidas") {
      abrirMuerte(id, true); // quién ha muerto (opcional) y quita la vida
    } else if (boton.classList.contains("menos")) {
      tarea = cambiarNumero(id, jugador.dataset.uid, boton.dataset.campo, -1);
    }

    if (tarea) {
      tarea.catch((error) => {
        console.error(error);
        aviso.textContent = t("No se ha podido guardar el cambio.");
      });
    }
  });

  // Alguien pide plaza en uno tuyo (o deja de buscar): su botón, al día
  let plazas = "";
  alCambiarAvisosForo(() => {
    const ahora = misLockes().map(botonPlazas).join("");
    if (ahora === plazas) return;
    plazas = ahora;
    if (abiertoId) pintar();
  });

  // En el de la semana, lo que llevo del premio está en mi perfil
  let miSemana = "";
  alCambiarMiPerfil(() => {
    const locke = abiertoId && lockePorId(abiertoId);
    const ahora = locke && locke.semana ? JSON.stringify(loMio(claveDe(locke))) : "";
    if (ahora === miSemana) return;
    miSemana = ahora;
    if (ahora) pintar();
  });
  alCambiarLockes(() => {
    // Al recargar con un locke abierto, de vuelta a él en cuanto llegan los lockes
    const deAntes = recordado("lockes:abierto");
    if (deAntes && !abiertoId && aTiempo() && lockePorId(deAntes)) {
      abrirLocke(deAntes);
      return;
    }
    pintar();
    // Con la ventana de editar abierta, los integrantes también al día (alguien acepta,
    // alguien sale...)
    const locke = dialogo.open && editando ? lockePorId(editando) : null;
    if (locke) {
      pintarIntegrantes(locke);
      cargarInvitables(locke).catch((error) => console.error(error));
    }
  });
}

export function mostrar() {
  pintar();
}
