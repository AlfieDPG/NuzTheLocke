// Soul Link: en los lockes que lo llevan encendido, lo que captura cada uno en la misma zona queda unido.
//
//   · Las parejas salen solas: cada uno sube al locke sus capturas de «Rutas» (a mano o de la partida
//     vinculada; js/comun/lockes.js, «Soul Link»), y aquí se juntan por zona.
//   · Si muere uno, a los demás les sale un aviso en el locke para apuntar también el suyo. Se propone:
//     nunca se apunta solo (cada uno solo toca su cementerio, y puede que la web case mal un muerto).
//   · Botón «Soul Link» del locke: la ventana con todas las parejas y cómo está cada una.
//
// Estado de una pareja: «rota» (ha muerto alguno), «perdida» (alguien no consiguió su captura en esa zona),
// «espera» (falta la de alguien) o «viva».

import { icono } from "../comun/iconos.js";
import { escaparHTML, quitarAcentos } from "../comun/utilidades.js";
import { leer, escribir } from "../comun/almacen.js";
import { usuarioActual } from "../comun/nube.js";
import { caraDePokemon } from "../comun/elegir-equipo.js";
import { lockePorId, estadoDe, estaEliminado, muertosDe, almasDe, alCambiarLockes } from "../comun/lockes.js";
import { nombreDeLugar } from "../rutas/datos.js";
import { abrirMuerte } from "./cementerio.js";
import { t, nombre as nombreDe } from "../comun/idioma.js";

// Avisos que has quitado con «Ahora no» (solo en este navegador): ["idLocke|zona"]
const CLAVE_QUITADOS = "poketeams-soullink-quitados-v1";
const MAX_QUITADOS = 200;

let dialogo = null;
let abierto = null; // id del locke de la ventana

// ---------- Qué muerto es el de cada zona ----------
//
// Un muerto apuntado desde aquí lleva su zona. Los demás (a mano, o de la caja de muertos de la partida) se
// casan con la captura del mismo mote o, sin mote que los contradiga, con la única de su línea evolutiva
// (una captura de Charmander que murió siendo Charizard). Si hay dudas, no se casa.

const URL_FAMILIAS = new URL("../../datos/familias.json", import.meta.url);
let familias = null; // { especie: la primera de su línea }
let pidiendo = null;

function pedirFamilias(alLlegar) {
  if (familias || pidiendo) return;
  pidiendo = fetch(URL_FAMILIAS)
    .then((respuesta) => (respuesta.ok ? respuesta.json() : null))
    .then((datos) => {
      familias = datos;
      if (datos) alLlegar();
    })
    .catch(() => {}) // sin red: solo se casan por la zona, el mote o la misma especie
    .finally(() => (pidiendo = null));
}

const raiz = (especie) => (familias && familias[especie]) || especie;
const limpio = (mote) => quitarAcentos(String(mote || "")).trim().toLowerCase();

function caidosPorZona(locke, uid) {
  const libres = new Map(Object.entries(almasDe(locke, uid)).filter(([, p]) => p));
  const caidos = new Map();
  let quedan = muertosDe(locke, uid);
  // Cada vuelta casa los que lo tienen claro con esa forma de mirar
  const casar = (zonasDe) => {
    quedan = quedan.filter((muerto) => {
      const zonas = zonasDe(muerto);
      if (zonas.length !== 1) return true;
      caidos.set(zonas[0], muerto);
      libres.delete(zonas[0]);
      return false;
    });
  };
  const zonas = (cumple) => [...libres].filter(([, p]) => cumple(p)).map(([zona]) => zona);
  casar((muerto) => (muerto.lugar && libres.has(muerto.lugar) ? [muerto.lugar] : []));
  casar((muerto) => (muerto.mote ? zonas((p) => p.mote && limpio(p.mote) === limpio(muerto.mote)) : []));
  casar((muerto) => zonas((p) => !(p.mote && muerto.mote) && raiz(p.id) === raiz(muerto.especie)));
  return caidos;
}

// ---------- Parejas ----------

const ORDEN = { viva: 0, espera: 1, perdida: 2, rota: 3 };

function parejasDe(locke) {
  const yo = usuarioActual().uid;
  const uids = locke.jugadores
    .filter((uid) => estadoDe(locke, uid) === "aceptado")
    .sort((uno, otro) => Number(otro === yo) - Number(uno === yo));
  const deCada = uids.map((uid) => ({ uid, almas: almasDe(locke, uid), caidos: caidosPorZona(locke, uid) }));
  const zonas = [...new Set(deCada.flatMap(({ almas }) => Object.keys(almas)))];
  const fuera = locke.estado === "cerrado" || estaEliminado(locke, yo);

  return zonas
    .map((zona) => {
      // alma: su Pokémon, 0 (no lo consiguió) o undefined (todavía nada)
      const unidos = deCada.map(({ uid, almas, caidos }) => ({ uid, alma: almas[zona], muerto: caidos.get(zona) || null }));
      const estado = unidos.some((u) => u.muerto) ? "rota"
        : unidos.some((u) => u.alma === 0) ? "perdida"
          : unidos.some((u) => !u.alma) ? "espera" : "viva";
      const mia = unidos.find((u) => u.uid === yo);
      const mioVivo = Boolean(mia && mia.alma && !mia.muerto && !fuera);
      return { zona, unidos, estado, mioVivo, meToca: mioVivo && estado === "rota" };
    })
    .sort((una, otra) => Number(otra.meToca) - Number(una.meToca) || ORDEN[una.estado] - ORDEN[otra.estado]);
}

const comoSeLlama = (p) => (p.mote ? `${p.mote} (${nombreDe(p)})` : nombreDe(p));
const nombreDeZona = (zona) => nombreDeLugar(zona);

// ---------- El aviso en el locke ----------

function quitados() {
  const lista = leer(CLAVE_QUITADOS, []);
  return Array.isArray(lista) ? lista : [];
}

function avisosDe(locke) {
  if (!locke.soulLink || locke.estado === "cerrado") return [];
  const vistos = new Set(quitados());
  return parejasDe(locke).filter((pareja) => pareja.meToca && !vistos.has(`${locke.id}|${pareja.zona}`));
}

// Para el pie de su tarjeta en la lista: hay algún muerto tuyo por apuntar
export const hayAvisosSoulLink = (locke) => avisosDe(locke).length > 0;

export function plantillaAvisosSoulLink(locke) {
  const avisos = avisosDe(locke);
  if (!avisos.length) return "";
  return `
    <div class="soullink-avisos">
      ${avisos.map(({ zona, unidos }) => {
        const caido = unidos.find((u) => u.muerto);
        const mio = unidos.find((u) => u.uid === usuarioActual().uid).alma;
        const texto = t("Ha muerto {suyo}, de {quien}. Está unido a {mio} por Soul Link ({zona}).", {
          suyo: `<b>${escaparHTML(comoSeLlama(caido.alma))}</b>`,
          quien: escaparHTML((locke.nombres || {})[caido.uid] || t("Alguien")),
          mio: `<b>${escaparHTML(comoSeLlama(mio))}</b>`,
          zona: escaparHTML(nombreDeZona(zona))
        });
        return `
          <div class="soullink-aviso" data-zona="${escaparHTML(zona)}">
            <span class="soullink-aviso-caras">${caraDePokemon(caido.alma, "soullink-cara caida")}${caraDePokemon(mio, "soullink-cara")}</span>
            <p>${texto}</p>
            <button class="soullink-apuntar">${icono("calavera")} ${t("Apuntarlo también")}</button>
            <button class="soullink-quitar">${t("Ahora no")}</button>
          </div>`;
      }).join("")}
    </div>`;
}

// Un botón de esos avisos. Devuelve si era suyo.
export function accionSoulLink(boton, id, repintar) {
  const aviso = boton.closest(".soullink-aviso");
  if (!aviso) return false;
  if (boton.classList.contains("soullink-apuntar")) apuntarMio(id, aviso.dataset.zona);
  else {
    escribir(CLAVE_QUITADOS, [...quitados(), `${id}|${aviso.dataset.zona}`].slice(-MAX_QUITADOS));
    repintar();
  }
  return true;
}

// La ventana de apuntar un muerto, con el tuyo de esa zona ya puesto
function apuntarMio(id, zona) {
  const mio = almasDe(lockePorId(id), usuarioActual().uid)[zona];
  if (mio) abrirMuerte(id, false, { ...mio, lugar: zona });
}

// ---------- Ventana ----------

const ESTADOS = {
  viva: ["enlace", t("Unidos")],
  espera: ["pausa", t("Falta alguien")],
  perdida: ["aspa", t("Sin captura")],
  rota: ["calavera", t("Rota")]
};

function plantillaUnido(locke, { uid, alma, muerto }) {
  const quien = escaparHTML((locke.nombres || {})[uid] || t("Jugador"));
  if (!alma) {
    const texto = alma === 0 ? t("No la consiguió") : t("Todavía nada");
    return `
      <div class="soullink-unido vacio">
        <span class="soullink-hueco">${icono(alma === 0 ? "aspa" : "pokeball")}</span>
        <span class="soullink-nombre">${texto}</span>
        <small>${quien}</small>
      </div>`;
  }
  return `
    <div class="soullink-unido ${muerto ? "muerto" : ""}">
      ${caraDePokemon(alma, "soullink-cara")}
      <span class="soullink-nombre">${escaparHTML(alma.mote || nombreDe(alma))}</span>
      <small>${quien}</small>
    </div>`;
}

function plantillaPareja(locke, { zona, unidos, estado, mioVivo, meToca }) {
  const [simbolo, texto] = ESTADOS[estado];
  return `
    <section class="soullink-pareja ${estado}" data-zona="${escaparHTML(zona)}">
      <header>
        <h3>${escaparHTML(nombreDeZona(zona))}</h3>
        <span class="soullink-estado">${icono(simbolo)} ${texto}</span>
      </header>
      <div class="soullink-unidos">${unidos.map((unido) => plantillaUnido(locke, unido)).join("")}</div>
      ${mioVivo ? `<button class="soullink-murio ${meToca ? "me-toca" : ""}">${icono("calavera")} ${meToca ? t("Apuntar también el mío") : t("El mío ha muerto")}</button>` : ""}
    </section>`;
}

function pintarVentana() {
  const locke = abierto ? lockePorId(abierto) : null;
  if (!locke || !locke.soulLink || !usuarioActual()) {
    if (dialogo.open) dialogo.close();
    return;
  }
  const parejas = parejasDe(locke);
  const cuantas = (estado) => parejas.filter((pareja) => pareja.estado === estado).length;
  dialogo.querySelector(".soullink-titulo").innerHTML = `${icono("enlace")} Soul Link · ${escaparHTML(locke.nombre)}`;
  dialogo.querySelector(".soullink-cuerpo").innerHTML = parejas.length
    ? `<p class="soullink-cuentas">${Object.keys(ORDEN).filter(cuantas).map((estado) => `<span class="${estado}">${icono(ESTADOS[estado][0])} ${ESTADOS[estado][1]}: <b>${cuantas(estado)}</b></span>`).join("")}</p>
       <div class="soullink-parejas">${parejas.map((pareja) => plantillaPareja(locke, pareja)).join("")}</div>`
    : `<p class="soullink-nada">${t("Todavía no hay ninguna pareja. Salen solas: marca en «Rutas» dónde capturas y qué te ha salido, o vincula tu partida.")}</p>`;
}

export function abrirSoulLink(id) {
  abierto = id;
  pintarVentana();
  if (!dialogo.open) dialogo.showModal();
}

export function iniciarSoulLink(repintar) {
  dialogo = document.querySelector("#dialogo-soullink");
  dialogo.querySelector(".soullink-cerrar").addEventListener("click", () => dialogo.close());
  dialogo.addEventListener("close", () => (abierto = null));
  dialogo.querySelector(".soullink-cuerpo").addEventListener("click", (e) => {
    if (e.target.closest(".soullink-murio")) apuntarMio(abierto, e.target.closest(".soullink-pareja").dataset.zona);
  });
  alCambiarLockes((lockes) => {
    if (dialogo.open) pintarVentana();
    // Las líneas evolutivas, solo si hay algún locke que las use
    if (lockes.some((locke) => locke.soulLink)) {
      pedirFamilias(() => {
        repintar();
        if (dialogo.open) pintarVentana();
      });
    }
  });
}
