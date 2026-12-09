// Juegos con amigos (sección «Juegos»): la columna del medio cuando eliges uno de «Con amigos» en la cartilla.
//
// Sin partida abierta, el «vestíbulo» de ese juego: cómo se juega, a qué amigo retar, las invitaciones que te han
// mandado, las partidas en marcha y las terminadas. Con una abierta, el juego (js/juegos/amigos-quien.js,
// amigos-cromos.js, amigos-siluetas.js, amigos-dibujo.js, amigos-eficaz.js, amigos-grito.js). Los datos y las reglas, en js/comun/juntos.js.
//
// Cada juego exporta:
//   NOMBRE, COMO (cómo se juega, una frase), ICONO
//   datosIniciales() -> datos de la partida al retar
//   montar(caja, partida, ctx) -> se llama cada vez que cambia la partida (el juego decide qué repinta)
//   soltar() -> al salir (timers, escuchas)
// ctx: { yo, otro, nombreDe(uid), especies, cambiar(cambios), seguro(hacer), terminar(ganador, cambios), azar() }

import { escaparHTML } from "../comun/utilidades.js";
import { icono } from "../comun/iconos.js";
import { usuarioActual } from "../comun/nube.js";
import { amigosAceptados, perfilesDeAmigos } from "../comun/perfiles.js";
import { confirmar, avisar } from "../comun/ventanas.js";
import { azarDelDia, claseMarco, marcoDe, fondoVisual, plantillaTituloDe, saldo } from "../comun/fichas.js";
import { miPerfil } from "../comun/perfiles.js";
import { t } from "../comun/idioma.js";
import { deslizarElegidos } from "../comun/deslizadores.js";
import {
  alCambiarJuntos, partidasJuntos, partidaJuntos, retarJuntos, aceptarJuntos, cambiarJuntos, cambiarJuntosSeguro,
  terminarJuntos, borrarJuntos, rendirseJuntos, otroDe, fallanJuntos, PREMIO_DIA, alCobrarPremio,
  rechazarJuntos, retirarJuntos, sePuedeQuitarJuntos
} from "../comun/juntos.js";

// Apuesta al retar (la misma para todos los «Retar» de la lista; se queda hasta que se cambie)
const APUESTAS_JUNTOS = [0, 50, 100, 250, 500];
let apuestaElegida = 0;
const miSaldo = () => saldo(miPerfil());
const moneda = (n) => `<span class="ficha-cifra"><span class="ficha-moneda"></span>${Number(n).toLocaleString()}</span>`;
import { cargarEspecies } from "./comun.js";

const MODULOS = {
  quien: () => import("./amigos-quien.js"),
  cromos: () => import("./amigos-cromos.js"),
  siluetas: () => import("./amigos-siluetas.js"),
  dibujo: () => import("./amigos-dibujo.js"),
  eficaz: () => import("./amigos-eficaz.js"),
  grito: () => import("./amigos-grito.js")
};

let caja = null;
let juego = ""; // el que se ve
let abierta = ""; // la partida abierta ("" = el vestíbulo)
let modulo = null;
let quitarOyente = null;
let ultimaPintada = null; // la partida tal y como se pintó la última vez (para no repintar si no cambia)
let premios = new Map(); // partida -> Pokédólares cobrados (para enseñarlo al final)
// Se ven 3 amigos y 3 terminadas; el cuarto hueco, «Ver más» (hasta cambiar de juego)
const CUANTOS_SE_VEN = 3;
let verMas = { amigos: false, terminadas: false };

alCobrarPremio((id, puntos) => {
  premios.set(id, puntos);
  if (abierta === id) pintar(true);
});

export const JUEGOS_AMIGOS = [
  { id: "quien", icono: "lupa" },
  { id: "cromos", icono: "estadisticas" },
  { id: "siluetas", icono: "rayo" },
  { id: "dibujo", icono: "lapiz" },
  { id: "eficaz", icono: "acelerar" },
  { id: "grito", icono: "sonido" }
];

const yo = () => (usuarioActual() || {}).uid || "";

// Lo que tengo pendiente en un juego (invitaciones y partidas en las que me toca), para la cartilla
export function pendientesDe(id) {
  const uid = yo();
  return partidasJuntos().filter((p) => p.juego === id && ((p.estado === "reto" && p.jugadores[1] === uid) || (p.estado === "jugando" && p.turno === uid))).length;
}

export async function montarAmigos(contenedor, id, idPartida = "") {
  soltarJuego();
  caja = contenedor;
  if (juego !== id) verMas = { amigos: false, terminadas: false };
  juego = id;
  abierta = idPartida;
  ultimaPintada = null;
  caja.innerHTML = `<p class="juego-cargando">${t("Cargando...")}</p>`;
  modulo = await MODULOS[id]();
  if (quitarOyente) quitarOyente();
  quitarOyente = alCambiarJuntos(() => {
    if (caja && caja.isConnected) pintar();
    else if (quitarOyente) {
      quitarOyente();
      quitarOyente = null;
      soltarJuego();
    }
  });
}

function soltarJuego() {
  if (modulo && modulo.soltar) modulo.soltar();
}

function nombreDe(partida, uid) {
  if (uid === yo()) return t("Tú");
  return (partida.nombres || {})[uid] || t("Alguien");
}

function amigos() {
  return amigosAceptados().map((amistad) => perfilesDeAmigos().get(amistad.otro)).filter(Boolean);
}

// ---------- Vestíbulo ----------

function plantillaFila(partida) {
  const uid = yo();
  const otro = otroDe(partida, uid);
  const quien = escaparHTML(nombreDe(partida, otro));
  let estado;
  let botones;
  const apuesta = partida.apuesta || 0;
  if (partida.estado === "rechazado") {
    estado = t("Rechazada");
    botones = "";
  } else if (partida.estado === "reto" && partida.jugadores[1] === uid) {
    const falta = apuesta > miSaldo();
    estado = apuesta ? `${t("Te invita")} · ${t("apuesta {n}", { n: moneda(apuesta) })}` : t("Te invita");
    botones = `<button class="juntos-aceptar" data-id="${partida.id}" ${falta ? `disabled title="${escaparHTML(t("No tienes suficientes Pokédólares"))}"` : ""}>${apuesta ? t("Jugar y apostar") : t("Jugar")}</button>
               <button class="juntos-rechazar" data-id="${partida.id}">${t("Rechazar")}</button>`;
  } else if (partida.estado === "reto") {
    estado = apuesta ? `${t("Esperando a que acepte")} · ${t("apuesta {n}", { n: moneda(apuesta) })}` : t("Esperando a que acepte");
    botones = `<button class="juntos-retirar" data-id="${partida.id}">${t("Retirar")}</button>`;
  } else if (partida.estado === "jugando") {
    estado = partida.turno === uid ? t("Te toca") : partida.turno ? t("Le toca") : t("En marcha");
    botones = `<button class="juntos-abrir" data-id="${partida.id}">${t("Abrir")}</button>`;
  } else {
    // Terminada: el resultado, en su chapa a la izquierda de «Ver» (como en «Combates»)
    const gana = partida.ganador === uid;
    const empate = partida.ganador === "empate";
    let resultado = empate ? t("Empate") : gana ? t("Ganaste") : t("Perdiste");
    if (apuesta && !empate) resultado += ` · ${gana ? "+" : "−"}${moneda(apuesta)}`;
    estado = "";
    botones = `<span class="juntos-resultado ${empate ? "" : gana ? "gana" : "pierde"}">${resultado}</span>
               <button class="juntos-abrir" data-id="${partida.id}">${t("Ver")}</button>
               ${sePuedeQuitarJuntos(partida) ? `<button class="juntos-borrar" data-id="${partida.id}" title="${t("Quitar de la lista")}">${icono("aspa")}</button>` : ""}`;
  }
  const clase = partida.estado === "fin" ? "" : partida.turno === uid || (partida.estado === "reto" && partida.jugadores[1] === uid) ? "me-toca" : "";
  return `
    <li class="juntos-fila ${clase}">
      <span class="juntos-fila-quien"><strong>${quien}</strong>${estado ? `<small>${estado}</small>` : ""}</span>
      <span class="juntos-fila-botones">${botones}</span>
    </li>`;
}

// La apuesta para los retos que mandes: las de un clic y otra cantidad (hasta lo que tienes)
function plantillaApuesta() {
  const tengo = miSaldo();
  if (apuestaElegida > tengo) apuestaElegida = 0;
  const fija = APUESTAS_JUNTOS.includes(apuestaElegida);
  // En una sola línea: el nombre (con lo que tienes) y, en su surco, las de un clic y otra cantidad
  return `
    <div class="juntos-apuesta">
      <span class="juntos-apuesta-nombre">${t("Apuesta")} <small>${t("tienes")} ${moneda(tengo)}</small></span>
      <div class="lucha-retar-nivel juntos-apuesta-opciones">
        ${APUESTAS_JUNTOS.map((n) => `<button type="button" data-apostar="${n}" class="${fija && apuestaElegida === n ? "elegido" : ""}" ${n > tengo ? "disabled" : ""}>${n ? moneda(n) : t("Sin apuesta")}</button>`).join("")}
        <input class="juntos-apuesta-cantidad ${fija ? "" : "elegida"}" type="number" min="1" max="${tengo}" step="1" value="${fija ? "" : apuestaElegida}" placeholder="${escaparHTML(t("Otra"))}" ${tengo < 1 ? "disabled" : ""} aria-label="${escaparHTML(t("¿Cuánto? (hasta {n})", { n: tengo }))}" title="${escaparHTML(t("¿Cuánto? (hasta {n})", { n: tengo }))}">
      </div>
    </div>`;
}

// El parche de la apuesta elegida se desliza (js/comun/deslizadores.js)
function deslizarApuesta() {
  if (caja) deslizarElegidos(caja, ".juntos-apuesta-opciones");
}

// Cuántas partidas has jugado con cada amigo (en todos los juegos): los que más, arriba
function partidasCon(uid) {
  return partidasJuntos().filter((p) => p.jugadores.includes(uid)).length;
}

// El cuarto hueco de una lista: «Ver más»; y, abierta, al final, «Ver menos»
function botonVerMas(cual, cuantos) {
  return `<li class="juntos-ver-mas"><button type="button" class="juntos-mas" data-mas="${cual}">${icono("abajo")} ${t("Ver más")} <small>+${cuantos}</small></button></li>`;
}

function botonVerMenos(cual) {
  return `<li class="juntos-ver-mas"><button type="button" class="juntos-mas juntos-menos" data-menos="${cual}">${icono("arriba")} ${t("Ver menos")}</button></li>`;
}

// Un amigo con su botón de retar (o de abrir, si ya tenéis una partida de este juego a medias)
function plantillaAmigo(perfil, lista) {
  const conEl = lista.find((p) => p.estado !== "fin" && p.jugadores.includes(perfil.uid));
  const foto = perfil.foto
    ? `<img src="${escaparHTML(perfil.foto)}" alt="" referrerpolicy="no-referrer">`
    : `<span>${escaparHTML((perfil.nombre || "?")[0].toUpperCase())}</span>`;
  // Con su foto, su marco, su título y su fondo, como en el resto de la web
  const fondo = fondoVisual(perfil);
  return `
    <li class="juntos-fila juntos-amigo ${fondo.clase}" style="${fondo.estilo}">
      <span class="clasificacion-foto juntos-foto ${claseMarco(marcoDe(perfil))}" data-perfil="${escaparHTML(perfil.uid)}" title="${t("Ver perfil")}">${foto}</span>
      <span class="juntos-fila-quien">
        <strong>${escaparHTML(perfil.nombre)}</strong>
        ${plantillaTituloDe(perfil, "pequeno")}
      </span>
      <span class="juntos-fila-botones">${conEl
        ? `<button class="juntos-abrir" data-id="${conEl.id}">${t("Abrir")}</button>`
        : `<button class="juntos-retar-a" data-uid="${escaparHTML(perfil.uid)}">${icono("dados")} ${t("Retar")}</button>`}</span>
    </li>`;
}

function plantillaVestibulo() {
  const uid = yo();
  if (!uid) return `<p class="juegos-nota">${t("Entra con tu cuenta para jugar con tus amigos.")}</p>`;
  const lista = partidasJuntos().filter((p) => p.juego === juego);
  const grupos = [
    { titulo: t("Invitaciones"), filas: lista.filter((p) => p.estado === "reto" && p.jugadores[1] === uid) },
    { titulo: t("En marcha"), filas: lista.filter((p) => p.estado === "jugando" || (p.estado === "reto" && p.jugadores[0] === uid)) },
    { titulo: t("Terminadas"), cual: "terminadas", filas: lista.filter((p) => p.estado === "fin") }
  ];
  const conAmigos = amigos().sort((uno, otro) => partidasCon(otro.uid) - partidasCon(uno.uid) || uno.nombre.localeCompare(otro.nombre));
  // Las listas largas: las 3 primeras y «Ver más»
  const recortar = (filas, cual, pintarla) => {
    if (filas.length <= CUANTOS_SE_VEN + 1) return filas.map(pintarla).join("");
    if (verMas[cual]) return filas.map(pintarla).join("") + botonVerMenos(cual);
    return filas.slice(0, CUANTOS_SE_VEN).map(pintarla).join("") + botonVerMas(cual, filas.length - CUANTOS_SE_VEN);
  };
  return `
    <p class="juntos-como">${modulo.COMO()}</p>
    ${conAmigos.length ? plantillaApuesta() : ""}
    ${conAmigos.length
      ? `<section class="juntos-grupo">
          <h3>${t("Tus amigos")}</h3>
          <ul class="juntos-lista juntos-amigos">${recortar(conAmigos, "amigos", (perfil) => plantillaAmigo(perfil, lista))}</ul>
        </section>`
      : `<p class="juegos-nota">${t("Añade amigos en «Amigos» para jugar con ellos.")}</p>`}
    ${fallanJuntos() === "permisos" ? `<p class="juegos-nota error">${t("No se pueden leer las partidas: faltan por publicar las reglas de Firestore.")}</p>` : ""}
    ${grupos.map((grupo) => grupo.filas.length
      ? `<section class="juntos-grupo"><h3>${grupo.titulo}</h3><ul class="juntos-lista">${grupo.cual ? recortar(grupo.filas, grupo.cual, plantillaFila) : grupo.filas.map(plantillaFila).join("")}</ul></section>`
      : "").join("")}`;
}

// ---------- Pintar ----------

function contexto(partida) {
  const uid = yo();
  return {
    yo: uid,
    otro: otroDe(partida, uid),
    nombreDe: (quien) => nombreDe(partida, quien),
    especies: null, // (las pone pintar)
    azar: () => azarDelDia(partida.semilla),
    cambiar: (cambios) => cambiarJuntos(partida.id, cambios),
    seguro: (hacer) => cambiarJuntosSeguro(partida.id, hacer),
    terminar: (ganador, cambios) => terminarJuntos(partida.id, ganador, cambios),
    premio: premios.get(partida.id) || 0
  };
}

function cabezaPartida(partida) {
  const uid = yo();
  const otro = otroDe(partida, uid);
  let estado;
  if (partida.estado === "fin") {
    estado = partida.ganador === uid ? t("¡Has ganado!") : partida.ganador === "empate" ? t("Empate") : t("Ha ganado {quien}", { quien: escaparHTML(nombreDe(partida, otro)) });
    if (partida.datos && partida.datos.rendido) estado += ` · ${partida.datos.rendido === uid ? t("te rendiste") : t("se rindió")}`;
    if (premios.get(partida.id)) estado += ` · <span class="ficha-moneda"></span>+${premios.get(partida.id)}`;
  } else if (partida.turno) {
    estado = partida.turno === uid ? `<b>${t("Te toca")}</b>` : t("Le toca a {quien}", { quien: escaparHTML(nombreDe(partida, otro)) });
  } else estado = t("Jugáis a la vez");
  return `
    <header class="juego-cabeza juntos-cabeza">
      <button class="juntos-volver boton-gris">${icono("atras")} ${t("Volver")}</button>
      <h2>${modulo.NOMBRE()}</h2>
      <span class="juntos-contra">${t("contra {quien}", { quien: `<b>${escaparHTML(nombreDe(partida, otro))}</b>` })}</span>
      <span class="juntos-estado ${partida.estado === "fin" ? "fin" : partida.turno === uid ? "me-toca" : ""}">${estado}</span>
      ${partida.estado === "jugando" ? `<button class="juntos-rendirse boton-gris">${icono("bandera")} ${t("Rendirse")}</button>` : ""}
    </header>`;
}

async function pintar(forzar = false) {
  if (!caja || !modulo) return;
  if (!abierta) {
    ultimaPintada = null;
    caja.innerHTML = `
      <header class="juego-cabeza"><h2>${modulo.NOMBRE()}</h2></header>
      <div class="juntos-vestibulo">${plantillaVestibulo()}</div>`;
    deslizarApuesta();
    return;
  }
  const partida = partidaJuntos(abierta);
  if (!partida) {
    abierta = "";
    return pintar();
  }
  // Si no ha cambiado nada, no se toca (que no se pierda lo que se está haciendo)
  const firma = JSON.stringify([partida.estado, partida.turno, partida.datos, partida.ganador, premios.get(partida.id) || 0]);
  if (!forzar && ultimaPintada && ultimaPintada.id === partida.id && ultimaPintada.firma === firma) return;
  const primeraVez = !ultimaPintada || ultimaPintada.id !== partida.id;
  ultimaPintada = { id: partida.id, firma };
  if (primeraVez) {
    caja.innerHTML = `<div class="juntos-partida"><div class="juntos-cabeza-sitio"></div><div class="juntos-juego"></div></div>`;
  }
  caja.querySelector(".juntos-cabeza-sitio").innerHTML = cabezaPartida(partida);
  const ctx = contexto(partida);
  ctx.especies = await cargarEspecies();
  if (abierta !== partida.id) return;
  modulo.montar(caja.querySelector(".juntos-juego"), partida, ctx, primeraVez);
}

// ---------- Botones ----------

async function retar(boton) {
  const perfil = amigos().find((cada) => cada.uid === boton.dataset.uid);
  if (!perfil) return;
  boton.disabled = true;
  try {
    const apuesta = Math.min(apuestaElegida, miSaldo());
    const id = await retarJuntos(juego, perfil.uid, perfil.nombre, perfil.foto || "", modulo.datosIniciales(), apuesta);
    abierta = "";
    avisar(apuesta
      ? t("Invitación mandada a {quien}, con {n} de apuesta cada uno. La partida empieza cuando acepte.", { quien: perfil.nombre, n: apuesta })
      : t("Invitación mandada a {quien}. La partida empieza cuando acepte.", { quien: perfil.nombre }));
    return id;
  } catch (error) {
    console.error(error);
    avisar(error && error.code === "permission-denied"
      ? t("No se ha podido mandar la invitación. ¿Están publicadas las reglas de Firestore?")
      : t("No se ha podido mandar la invitación. Prueba otra vez en un rato."));
  } finally {
    boton.disabled = false;
  }
}

export function activarAmigos(contenedor) {
  contenedor.addEventListener("change", (e) => {
    if (!e.target.matches(".juntos-apuesta-cantidad")) return;
    apuestaElegida = Math.max(0, Math.min(miSaldo(), Math.floor(Number(e.target.value) || 0)));
    const opciones = caja && caja.querySelector(".juntos-apuesta");
    if (opciones) opciones.outerHTML = plantillaApuesta();
    deslizarApuesta();
  });
  contenedor.addEventListener("click", async (e) => {
    const boton = e.target.closest("button");
    if (!boton || !caja || !caja.contains(boton)) return;
    const id = boton.dataset.id;
    if (boton.dataset.apostar !== undefined) {
      apuestaElegida = Number(boton.dataset.apostar) || 0;
      const opciones = caja.querySelector(".juntos-apuesta");
      if (opciones) opciones.outerHTML = plantillaApuesta();
      deslizarApuesta();
      return;
    }
    if (boton.dataset.mas || boton.dataset.menos) {
      verMas[boton.dataset.mas || boton.dataset.menos] = Boolean(boton.dataset.mas);
      pintar(true);
      return;
    }
    try {
      if (boton.matches(".juntos-rechazar")) {
        boton.disabled = true;
        await rechazarJuntos(id);
      } else if (boton.matches(".juntos-retirar")) {
        boton.disabled = true;
        await retirarJuntos(id);
      } else if (boton.matches(".juntos-retar-a")) {
        await retar(boton);
      } else if (boton.matches(".juntos-aceptar")) {
        boton.disabled = true;
        const partida = partidaJuntos(id);
        await aceptarJuntos(id, modulo.alAceptar ? modulo.alAceptar(partida) : {});
        abierta = id;
        pintar(true);
      } else if (boton.matches(".juntos-abrir")) {
        abierta = id;
        pintar(true);
      } else if (boton.matches(".juntos-borrar")) {
        boton.disabled = true;
        await borrarJuntos(id);
      } else if (boton.matches(".juntos-volver")) {
        soltarJuego();
        abierta = "";
        pintar(true);
      } else if (boton.matches(".juntos-rendirse")) {
        if (await confirmar(t("¿Rendirte? Gana tu amigo."))) await rendirseJuntos(abierta);
      }
    } catch (error) {
      console.error(error);
      boton.disabled = false;
      avisar(t("No se ha podido guardar. Revisa la conexión y vuelve a probar."));
    }
  });
}
