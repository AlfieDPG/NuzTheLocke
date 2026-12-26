// Sección «Ruleta»: una ruleta con las opciones que pongas (recompensas por ganar un
// combate, castigos, lo que sea). Al pulsar el centro gira y cae en una al azar.
//
//   · Puede haber varias, cada una con su nombre y sus opciones. Se cambia de una a otra (o se
//     crea otra) con la flecha pegada al nombre, que abre la lista.
//   · Las opciones se escriben a la derecha y la ruleta cambia según escribes.
//   · El resultado se elige ANTES de girar, con el azar del navegador (crypto), y la ruleta
//     simplemente gira hasta dejarlo bajo la flecha: todas las casillas tienen la misma
//     probabilidad.
//
//   · Con lockes en marcha, «Apuntar lo que salga en»: cada tirada va a la actividad del locke elegido, y la ven
//     los demás (quién, en qué ruleta y qué le ha salido). Lo elegido se queda en este navegador.
//
// Se guardan como los equipos (en el navegador y, con sesión, en tu cuenta).
//
//   localStorage «poketeams-ruletas-v1»:
//     { ruletas: [{ id, nombre, opciones: [{ texto, color? }], quitadas?: [{ opcion, sitio }] }], activa: id }
//   (color solo si se ha elegido uno; si no, va el de la paleta según su sitio. quitadas: las que se han quitado
//   al salir, en orden y con el sitio que tenían: «Resetear» las devuelve)

import { leer, escribir } from "../comun/almacen.js";
import { icono } from "../comun/iconos.js";
import { escaparHTML } from "../comun/utilidades.js";
import { sumarContador } from "../comun/contadores.js";
import { confirmar } from "../comun/ventanas.js";
import { t } from "../comun/idioma.js";
import { activarMenuMas } from "../comun/menu-mas.js";
import { cargarPokedex, nombreDeFila, archivoHoja, RETRATOS } from "../pokedex/datos.js";
import { cargarDatos, datos } from "../comun/datos.js";
import { activarAutocompletado, iconoPokemon, iconoObjeto } from "../comun/autocompletado.js";
import { imagenConRespaldo, urlsIconoObjeto } from "../comun/imagenes.js";
import { quitarAcentos } from "../comun/utilidades.js";
import { nombre as nombreEn } from "../comun/idioma.js";
import { girarCruz } from "../comun/logo.js";
import { efectoPuesto, disenoPuesto, datosDeDiseno, ponerDiseno as guardarDiseno, ponerEfecto as guardarEfecto,
  DISENOS_RULETA, EFECTOS_RULETA } from "../comun/catalogo-ruleta.js";
import { lanzarEfecto, miniaturaRuleta, probarEfecto } from "../comun/efectos-ruleta.js";
import { deslizarElegidos } from "../comun/deslizadores.js";
import { aroSVG, lucesSVG, centroDe, extrasDeDiseno } from "../comun/formas-ruleta.js";
import { miPerfil, alCambiarMiPerfil } from "../comun/perfiles.js";
import { loTiene, deLaRuleta } from "../comun/fichas.js";
import { AL_AZAR } from "../comun/azar.js";
import { usuarioActual } from "../comun/nube.js";
import { misLockes, estaEliminado, apuntarSuceso, alCambiarLockes } from "../comun/lockes.js";
import { recordar, recordado } from "../comun/recordar.js";

const CLAVE = "poketeams-ruletas-v1";
const CLAVE_LOCKE = "poketeams-ruleta-locke-v1"; // el id del locke en el que se apuntan las tiradas («» = en ninguno)
const MAX_RULETAS = 20;
const MAX_OPCIONES = 60;
const MAX_HISTORIAL = 8;
const MAX_CASILLAS = 20;

// Las casillas que ocupa una opción en la rueda (1 si no se ha tocado)
function casillasDe(opcion) {
  return Math.max(1, Math.min(MAX_CASILLAS, Math.floor(opcion.casillas) || 1));
}

// Con la que se empieza: recompensas típicas de un locke por ganar un combate importante
const DE_EJEMPLO = {
  nombre: t("Recompensas"),
  opciones: ["Objeto a elegir", "Revivir a un Pokémon", "Una vida extra", "Captura extra", "MT a elegir", "Nada"].map((opcion) => t(opcion))
};

// Las de ejemplo de antes: a quien las tenga tal cual (sin tocar), se le quitan esas dos
const EJEMPLO_ANTIGUO = [
  "Caramelo raro", "Objeto a elegir", "Revivir a un Pokémon", "Una vida extra",
  "Captura extra", "MT a elegir", "Cambiar de inicial", "Nada"
];

const COLORES = [
  "#e74c3c", "#f39c12", "#f1c40f", "#2ecc71", "#1abc9c",
  "#3498db", "#9b59b6", "#e84393", "#16a085", "#d35400"
];

// Las casillas llegan hasta RADIO; de ahí al borde (100), el aro con sus luces, que no gira.
// HUECO: lo que tapa el botón del centro (el 30 % del ancho de la rueda)
const RADIO = 84;
const HUECO = 30;
const LUCES = 24;

const vista = document.getElementById("vista-ruleta");
const listaRuletas = vista.querySelector(".ruleta-lista");
// Lo que gira es lo de dentro del SVG, no el SVG: un cuadrado girado se sale por las esquinas y
// la página cambiaba de tamaño (y salía y se iba la barra de scroll) mientras daba vueltas
const rueda = vista.querySelector(".ruleta-giro");
const botonGirar = vista.querySelector(".ruleta-girar");
const puntero = vista.querySelector(".ruleta-puntero");
const marco = vista.querySelector(".ruleta-marco");

// Las bombillas del aro, alternas (unas se encienden cuando se apagan las otras); su forma, la del diseño
const luces = vista.querySelector(".ruleta-luces");
const aroTodo = vista.querySelector(".ruleta-aro-todo");
luces.innerHTML = lucesSVG(null, { cuantas: LUCES });
// El logo del centro, para volver a él al quitar un diseño
const LOGO_CENTRO = vista.querySelector(".ruleta-girar").innerHTML;
const resultado = vista.querySelector(".ruleta-resultado");
const campoNombre = vista.querySelector(".ruleta-nombre");
const listaOpciones = vista.querySelector(".ruleta-opciones");
const campoNueva = vista.querySelector(".ruleta-nueva");
const cajaNueva = vista.querySelector(".ruleta-anadir");
const anadirTodo = vista.querySelector(".ruleta-anadir-todo");
let modoAnadir = "texto"; // "texto", "poke" u "objeto": lo que se añade
const botonResetear = vista.querySelector(".ruleta-resetear");
const cajaHistorial = vista.querySelector(".ruleta-historial-caja");
const historialLista = vista.querySelector(".ruleta-historial");
const cajaLocke = vista.querySelector(".ruleta-en-locke");

let rotacion = 0;      // grados que lleva girados la ruleta (se acumulan)
let girando = false;
let ganadora = null;   // casilla en la que ha caído la última vez (se resalta)
let trozoGanador = null; // y el trozo exacto (de tramos()) bajo la flecha: ese sale hacia fuera
let destelloPendiente = false; // el próximo repintado, con el destello de recién caída
let sentido = 1;       // 1, como las agujas del reloj; -1, al revés (si se arrastra hacia allí)
const historial = [];  // { texto, ruleta } de esta visita, la última primero

// ---------- Datos ----------

function nuevoId() {
  return `r${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

function guardado() {
  const valor = leer(CLAVE, null);
  const ruletas = (valor && Array.isArray(valor.ruletas) && valor.ruletas) || [];
  if (!ruletas.length) ruletas.push({ id: nuevoId(), nombre: DE_EJEMPLO.nombre, opciones: DE_EJEMPLO.opciones });
  // Antes las opciones eran solo el texto
  for (const ruleta of ruletas) {
    ruleta.opciones = (ruleta.opciones || []).map((opcion) => (typeof opcion === "string" ? { texto: opcion } : opcion));
    const textos = ruleta.opciones.map((opcion) => opcion.texto);
    if (textos.length === EJEMPLO_ANTIGUO.length && textos.every((texto, i) => texto === EJEMPLO_ANTIGUO[i])) {
      ruleta.opciones = ruleta.opciones.filter((opcion) => DE_EJEMPLO.opciones.includes(opcion.texto));
    }
  }
  const activa = ruletas.some((ruleta) => ruleta.id === (valor && valor.activa)) ? valor.activa : ruletas[0].id;
  return { ruletas, activa };
}

let estado = null;

function guardar() {
  // El efecto lo pone la Tienda: se conserva el que haya
  escribir(CLAVE, { ...estado, efecto: efectoPuesto(), diseno: disenoPuesto() });
}

// El efecto que llevas puesto, si lo tienes comprado (js/comun/efectos-ruleta.js)
function miEfecto() {
  return deLaRuleta(miPerfil(), EFECTOS_RULETA, efectoPuesto());
}

function actual() {
  return estado.ruletas.find((ruleta) => ruleta.id === estado.activa);
}

// Un número al azar en [0, 1) con el generador del navegador para cosas de seguridad: mejor
// repartido que Math.random
function azar() {
  return crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32;
}

// ---------- La ruleta (SVG) ----------
//
// Los ángulos se cuentan desde arriba y en el sentido de las agujas del reloj, que es donde
// está la flecha. La casilla i ocupa de i·s a (i+1)·s grados (s = 360 / casillas).

function punto(grados, radio) {
  const rad = (grados * Math.PI) / 180;
  return `${(radio * Math.sin(rad)).toFixed(2)} ${(-radio * Math.cos(rad)).toFixed(2)}`;
}

// El diseño que llevas puesto (comprado en la Tienda), o null: la ruleta de siempre. Para la muestra de
// «Personalización» se fuerza otro (disenoForzado; undefined = el tuyo)
let disenoForzado;
function miDiseno() {
  if (disenoForzado !== undefined) return disenoForzado;
  return datosDeDiseno(deLaRuleta(miPerfil(), DISENOS_RULETA, disenoPuesto()));
}

function colorDe(opciones, i) {
  if (opciones[i].color) return opciones[i].color;
  const paleta = (miDiseno() || {}).colores || COLORES;
  // Que la última no quede del mismo color que la primera, que están juntas
  const total = opciones.length;
  const indice = i === total - 1 && total % paleta.length === 1 ? 1 : i % paleta.length;
  return paleta[indice];
}

// El aro, su filo y las bombillas del diseño (css/ruleta.css, .ruleta-marco.con-diseno)
let disenoPintado = "";
function ponerDiseno() {
  const diseno = miDiseno();
  marco.classList.toggle("con-diseno", Boolean(diseno));
  // Las formas (aro, bombillas y centro: js/comun/formas-ruleta.js), solo si ha cambiado
  const id = (diseno && diseno.id) || "";
  marco.dataset.diseno = id; // para lo que va por fuera del aro (el humo del Espectral: css/ruleta.css)
  if (id !== disenoPintado) {
    disenoPintado = id;
    aroTodo.innerHTML = aroSVG(diseno);
    luces.innerHTML = lucesSVG(diseno, { cuantas: LUCES });
    // Lo que va fuera del dibujo (los planetas de Galaxia), justo después de la rueda
    marco.querySelectorAll(".ruleta-orbitas").forEach((viejo) => viejo.remove());
    marco.querySelector(".ruleta-rueda").insertAdjacentHTML("afterend", extrasDeDiseno(diseno));
    const centro = centroDe(diseno);
    botonGirar.innerHTML = centro ? centro.svg() : LOGO_CENTRO;
    for (const [variable, valor] of [["--ruleta-centro-fondo", centro && centro.fondo], ["--ruleta-centro-borde", centro && centro.borde]]) {
      if (valor) marco.style.setProperty(variable, valor);
      else marco.style.removeProperty(variable);
    }
  }
  for (const [variable, valor] of [["--ruleta-aro", diseno && diseno.aro], ["--ruleta-filo", diseno && diseno.filo], ["--ruleta-luz", diseno && diseno.luces], ["--ruleta-puntero", diseno && diseno.puntero]]) {
    if (valor) marco.style.setProperty(variable, valor);
    else marco.style.removeProperty(variable);
  }
}

// Texto oscuro sobre los colores claros, blanco sobre los oscuros
function textoSobre(color) {
  const canal = (j) => {
    const c = parseInt(color.slice(j, j + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  const luz = 0.2126 * canal(1) + 0.7152 * canal(3) + 0.0722 * canal(5);
  return luz > 0.35 ? "#1e1f2b" : "#fff";
}

function recortar(texto, caben) {
  return texto.length > caben ? `${texto.slice(0, Math.max(1, caben - 1))}…` : texto;
}

// Cada opción ocupa tantas casillas como diga (1 por defecto): más casillas, más probabilidad. Juntas,
// son un solo trozo más grande; separadas (opcion.separadas), son varios trozos del tamaño de una
// casilla, repartidos por la rueda (la probabilidad es la misma: es solo cómo se ve).
// Devuelve los trozos en orden, cada uno con su opción (i), cuántas casillas mide y sus ángulos.
function tramos(opciones) {
  const total = opciones.reduce((suma, opcion) => suma + casillasDe(opcion), 0);
  const trozos = [];
  opciones.forEach((opcion, i) => {
    const n = casillasDe(opcion);
    // Dónde cae cada trozo en la vuelta (de 0 a 1): las opciones en su orden y, las separadas,
    // con sus trozos a la misma distancia unos de otros
    // Tras «Mezclar», cada trozo va donde le tocó (opcion.huecos); si luego cambian sus casillas,
    // vuelve a lo de siempre
    const base = (i + 0.5) / opciones.length;
    const piezas = opcion.separadas && n > 1 ? n : 1;
    const huecos = Array.isArray(opcion.huecos) && opcion.huecos.length === piezas ? opcion.huecos : null;
    if (piezas > 1) for (let j = 0; j < n; j++) trozos.push({ i, casillas: 1, orden: huecos ? huecos[j] : (j + base) / n });
    else trozos.push({ i, casillas: n, orden: huecos ? huecos[0] : base });
  });
  trozos.sort((uno, otro) => uno.orden - otro.orden || uno.i - otro.i);
  let desde = 0;
  return trozos.map((trozo) => {
    const tamano = (trozo.casillas / total) * 360;
    const tramo = { i: trozo.i, casillas: trozo.casillas, desde, hasta: desde + tamano, tamano, medio: desde + tamano / 2 };
    desde += tamano;
    return tramo;
  });
}

// El dibujo de un objeto en la rueda, el mismo que en la lista (el de alta resolución): un <image>
// de SVG no prueba otra dirección si falla, así que se prueban aquí y se guarda la que carga
const urlDeObjeto = new Map(); // nombre en inglés -> la dirección que carga
let repintarAlParar = false;

function dibujoDeObjeto(en) {
  if (urlDeObjeto.has(en)) return urlDeObjeto.get(en);
  const urls = urlsIconoObjeto(en);
  urlDeObjeto.set(en, urls[0]);
  const probar = (n) => {
    const imagen = new Image();
    imagen.onerror = () => {
      if (n + 1 >= urls.length) return;
      urlDeObjeto.set(en, urls[n + 1]);
      if (girando) repintarAlParar = true;
      else pintarRueda();
      probar(n + 1);
    };
    imagen.src = urls[n];
  };
  probar(0);
  return urls[0];
}

// Un Pokémon (su retrato de la hoja de la Pokédex, recortado en círculo) o un objeto (su icono),
// dibujado dentro de la rueda. Siempre derecho: el dibujo gira al revés que la rueda (también
// mientras gira: enderezarDibujos), como las cabinas de una noria. El giro va en el atributo
// transform, sobre el 0 0 del grupo (el centro del dibujo). Con transform de CSS y «fill-box» se
// medía la hoja entera de retratos (la imagen de dentro, sin recortar) y los dibujos se salían.
function iconoEnRueda(icono, tramo, i) {
  const radio = (RADIO + HUECO) / 2 + 2;
  const cuerda = 2 * Math.PI * radio * (tramo.tamano / 360);
  const lado = Math.max(10, Math.min(28, cuerda * 0.85));
  const mitad = (lado / 2).toFixed(1);
  let dibujo = "";
  if (icono.tipo === "poke" && icono.retrato >= 0) {
    const porHoja = RETRATOS.columnas * RETRATOS.filasPorHoja;
    const dentro = icono.retrato % porHoja;
    const columna = dentro % RETRATOS.columnas;
    const fila = Math.floor(dentro / RETRATOS.columnas);
    dibujo = `<clipPath id="ruleta-recorte-${i}"><circle r="${mitad}"/></clipPath>
              <g clip-path="url(#ruleta-recorte-${i})">
                <svg x="-${mitad}" y="-${mitad}" width="${lado.toFixed(1)}" height="${lado.toFixed(1)}"
                     viewBox="${columna * RETRATOS.lado} ${fila * RETRATOS.lado} ${RETRATOS.lado} ${RETRATOS.lado}">
                  <image href="${archivoHoja(Math.floor(icono.retrato / porHoja))}" width="${RETRATOS.columnas * RETRATOS.lado}"
                         height="${RETRATOS.filasPorHoja * RETRATOS.lado}" style="image-rendering: pixelated"/>
                </svg>
              </g>
              <circle r="${mitad}" class="ruleta-ico-borde" stroke-width="${(lado * 0.024).toFixed(2)}"/>`;
  } else if (icono.tipo === "objeto" && icono.en) {
    dibujo = `<image href="${escaparHTML(dibujoDeObjeto(icono.en))}" x="-${mitad}" y="-${mitad}"
                     width="${lado.toFixed(1)}" height="${lado.toFixed(1)}"/>`;
  } else return "";
  const rad = (tramo.medio * Math.PI) / 180;
  const x = (radio * Math.sin(rad)).toFixed(2);
  const y = (-radio * Math.cos(rad)).toFixed(2);
  return `<g transform="translate(${x} ${y})"><g class="ruleta-ico-giro" transform="rotate(${(-rotacion % 360).toFixed(2)})">${dibujo}</g></g>`;
}

function pintarRueda() {
  if (!actual().opciones.length) {
    rotacion = 0; // que el texto salga derecho
    rueda.style.transition = "none";
    rueda.style.transform = "";
  }
  rueda.innerHTML = htmlRueda();
}

// Lo de dentro de la rueda (casillas, textos, iconos, clavijas), en SVG
function htmlRueda() {
  const opciones = actual().opciones;
  if (!opciones.length) {
    return `
      <circle r="${RADIO}" class="ruleta-vacia"/>
      <text class="ruleta-vacia-texto" y="-46" text-anchor="middle">${t("Añade opciones")}</text>`;
  }

  const partes = tramos(opciones);
  // Cada texto va del borde hacia el centro, hasta el botón. La letra, lo más grande que deje
  // el ancho de la casilla y, si el texto es largo, más pequeña para que quepa entero (hasta
  // un mínimo: de ahí para abajo, se corta).
  const largo = RADIO - 7 - HUECO - 2;
  const medidas = (texto, tramo) => {
    const tamanoMaximo = Math.min(10, ((2 * Math.PI * RADIO * 0.6 * (tramo.tamano / 360))) * 0.7);
    const tamano = Math.max(Math.min(4.5, tamanoMaximo), Math.min(tamanoMaximo, largo / (texto.length * 0.58)));
    return { tamano, caben: Math.floor(largo / (tamano * 0.58) + 0.01) }; // +0.01: que 12,9999 no se quede en 12
  };

  const conGanador = ganadora !== null && partes[trozoGanador] && partes[trozoGanador].i === ganadora;
  const destello = destelloPendiente && conGanador;
  destelloPendiente = false;
  const piezas = partes
    .map((tramo, k) => {
      const i = tramo.i;
      const { texto, icono: dibujo } = opciones[i];
      const { tamano, caben } = medidas(texto, tramo);
      const color = colorDe(opciones, i);
      const forma = partes.length === 1
        ? `<circle r="${RADIO}" fill="${color}"/>`
        : `<path d="M0 0 L${punto(tramo.desde, RADIO)} A${RADIO} ${RADIO} 0 ${tramo.tamano > 180 ? 1 : 0} 1 ${punto(tramo.hasta, RADIO)}Z" fill="${color}"/>`;
      // Luz cerca del centro y sombra en el borde, encima del color: va dentro de la casilla para
      // moverse con ella cuando sale hacia fuera
      const sombra = forma.replace(/fill="[^"]*"/, 'class="ruleta-volumen"');
      // Con icono (un Pokémon o un objeto), solo el dibujo; si no, el texto
      const dentro = dibujo
        ? iconoEnRueda(dibujo, tramo, k)
        : `<text transform="rotate(${(tramo.medio - 90).toFixed(2)})" x="${RADIO - 7}" y="0" text-anchor="end"
                dominant-baseline="central" font-size="${tamano.toFixed(1)}"
                fill="${textoSobre(color)}">${escaparHTML(recortar(texto, caben))}</text>`;
      // Si la opción está separada en varias casillas, solo se ilumina aquella en la que ha caído
      const gana = conGanador ? k === trozoGanador : ganadora === i;
      const clase = ganadora === null ? "" : gana ? "ganadora" : "apagada";
      // La que ha salido se separa un poco hacia fuera, hacia la flecha
      if (conGanador && k === trozoGanador && partes.length > 1) {
        const [sx, sy] = punto(tramo.medio, 5).split(" ");
        return `
          <g class="ruleta-casilla ${clase} ${destello ? "saliendo" : ""}" transform="translate(${sx} ${sy})"
             style="--sx: ${sx}px; --sy: ${sy}px">
            ${forma}
            ${sombra}
            ${dentro}
            ${destello ? chispas(tramo, color) : ""}
          </g>`;
      }
      return `
        <g class="ruleta-casilla ${clase}">
          ${forma}
          ${sombra}
          ${dentro}
        </g>`;
    });
  // La ganadora, encima de todo (si no, las de al lado la tapan al salirse)
  const ultima = conGanador && partes.length > 1 ? piezas.splice(trozoGanador, 1)[0] : "";
  return piezas.join("") + `<circle r="${RADIO}" class="ruleta-borde"/>` + clavijas(partes) + ultima;
}

// La ruleta tal cual (la que tienes abierta, con tus opciones) con un diseño: para «Personalización»
// (js/perfil.js). Quieta y sin lo que haya salido. Los degradados, con otro nombre (los de la de verdad
// están en una sección escondida).
export function ruletaDeMuestra(idDiseno) {
  if (!estado) estado = guardado();
  const antes = [disenoForzado, ganadora, trozoGanador, destelloPendiente, rotacion];
  disenoForzado = datosDeDiseno(idDiseno) || null;
  ganadora = null;
  trozoGanador = null;
  destelloPendiente = false;
  rotacion = 0;
  try {
    const diseno = disenoForzado;
    const centro = centroDe(diseno);
    const conOtroNombre = (html) => html.replace(/url\(#ruleta-/g, "url(#muestra-");
    const defs = vista.querySelector(".ruleta-rueda defs").innerHTML.replace(/id="ruleta-/g, 'id="muestra-');
    const dentro = htmlRueda().replace(/class="ruleta-volumen"/g, 'class="ruleta-volumen" style="fill: url(#muestra-volumen)"');
    const aro = aroSVG(diseno).replace('class="ruleta-aro"', 'class="ruleta-aro" style="fill: url(#muestra-aro-luz)"');
    const variables = diseno
      ? [["--ruleta-aro", diseno.aro], ["--ruleta-filo", diseno.filo], ["--ruleta-luz", diseno.luces], ["--ruleta-puntero", diseno.puntero],
        ["--ruleta-centro-fondo", centro && centro.fondo], ["--ruleta-centro-borde", centro && centro.borde]]
        .filter(([, valor]) => valor).map(([variable, valor]) => `${variable}: ${valor}`).join("; ")
      : "";
    return `
      <div class="ruleta-marco ruleta-muestra ${diseno ? "con-diseno" : ""}" data-diseno="${diseno ? diseno.id : ""}" style="${variables}">
        <span class="ruleta-puntero">${puntero.innerHTML}</span>
        <svg class="ruleta-rueda" viewBox="-100 -100 200 200" aria-hidden="true">
          <defs>${defs}</defs>
          <g>${conOtroNombre(aro)}</g>
          <g class="ruleta-luces">${lucesSVG(diseno, { cuantas: LUCES })}</g>
          <g class="ruleta-giro">${dentro}</g>
        </svg>
        ${extrasDeDiseno(diseno)}
        <span class="ruleta-girar">${centro ? centro.svg() : LOGO_CENTRO}</span>
      </div>`;
  } finally {
    [disenoForzado, ganadora, trozoGanador, destelloPendiente, rotacion] = antes;
  }
}

// Al caer: un fogonazo sobre la casilla y unas chispas de su color que saltan desde el borde
function chispas(tramo, color) {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return "";
  const forma = `<path class="ruleta-fogonazo" d="M0 0 L${punto(tramo.desde, RADIO)} A${RADIO} ${RADIO} 0 ${tramo.tamano > 180 ? 1 : 0} 1 ${punto(tramo.hasta, RADIO)}Z"/>`;
  const [ox, oy] = punto(tramo.medio, RADIO - 6).split(" ");
  const sueltas = Array.from({ length: 12 }, (_, j) => {
    const angulo = tramo.medio + (j / 11 - 0.5) * 110 + (azar() - 0.5) * 12;
    const lejos = 14 + azar() * 16;
    const [dx, dy] = punto(angulo, lejos).split(" ");
    return `<circle class="ruleta-chispa" cx="${ox}" cy="${oy}" r="${(1.2 + azar() * 1.4).toFixed(2)}"
                    fill="${j % 3 ? color : "#fff"}" style="--dx: ${dx}px; --dy: ${dy}px; animation-delay: ${(azar() * 0.08).toFixed(2)}s"/>`;
  }).join("");
  return forma + sueltas;
}

// Una clavija en cada raya entre casillas, en el borde: las que hacen «tac» contra la flecha
function clavijas(partes) {
  if (partes.length < 2) return "";
  return partes
    .map((tramo) => {
      const [x, y] = punto(tramo.desde, RADIO - 3.2).split(" ");
      return `<circle class="ruleta-clavija" cx="${x}" cy="${y}" r="2.1"/>`;
    })
    .join("");
}

// ---------- Sonido ----------
//
// Un «tac» cada vez que una casilla pasa por la flecha (como en las de verdad: rápido al
// principio y cada vez más despacio) y un «tilín» al pararse. Hecho con Web Audio, sin
// archivos; el primer giro es una pulsación, así que el navegador deja sonar.

let audio = null;

function contextoAudio() {
  if (!audio) {
    const Contexto = window.AudioContext || window.webkitAudioContext;
    if (!Contexto) return null;
    audio = new Contexto();
  }
  if (audio.state === "suspended") audio.resume();
  return audio;
}

// Una nota corta: frecuencia de inicio y final, cuándo (segundos desde ya), cuánto dura y volumen
function nota(ctx, tipo, desde, hasta, cuando, dura, volumen) {
  const t = ctx.currentTime + cuando;
  const oscilador = ctx.createOscillator();
  const ganancia = ctx.createGain();
  oscilador.type = tipo;
  oscilador.frequency.setValueAtTime(desde, t);
  oscilador.frequency.exponentialRampToValueAtTime(hasta, t + dura);
  ganancia.gain.setValueAtTime(volumen, t);
  ganancia.gain.exponentialRampToValueAtTime(0.001, t + dura);
  oscilador.connect(ganancia).connect(ctx.destination);
  oscilador.start(t);
  oscilador.stop(t + dura + 0.02);
}

// La flecha da un respingo al pasar cada clavija
function golpearPuntero() {
  puntero.classList.toggle("al-reves", sentido < 0);
  puntero.classList.remove("golpe");
  void puntero.offsetWidth; // para que la animación vuelva a empezar
  puntero.classList.add("golpe");
}

// Más grave cuanto más despacio va (intervalo: ms desde el «tac» anterior)
function tac(intervalo = 60) {
  golpearPuntero();
  const ctx = contextoAudio();
  if (!ctx) return;
  const altura = Math.max(0.42, Math.min(1, (70 / Math.max(25, intervalo)) ** 0.3));
  nota(ctx, "triangle", 1500 * altura, 500 * altura, 0, 0.035 + (1 - altura) * 0.03, 0.2);
}

function tilin() {
  const ctx = contextoAudio();
  if (!ctx) return;
  nota(ctx, "sine", 1046, 1040, 0, 0.35, 0.18);
  nota(ctx, "sine", 1568, 1560, 0.09, 0.5, 0.15);
}

// Lo girada que está la rueda ahora mismo (también a mitad de la animación), en grados
function gradosAhora() {
  const matriz = getComputedStyle(rueda).transform.match(/matrix\(([^,]+),([^,]+)/);
  return matriz ? (Math.atan2(Number(matriz[2]), Number(matriz[1])) * 180) / Math.PI : null;
}

// Cuenta las clavijas que pasan por la flecha: al pasar una, «tac» (como mucho uno cada 25 ms;
// si no, se emborrona). La misma para el giro y para cuando se arrastra con la mano
function contadorDeClavijas(total) {
  const paso = 360 / total;
  let anterior = null;
  let ultimo = performance.now();
  return (grados) => {
    if (grados === null) return;
    const bajoFlecha = Math.floor((((-grados % 360) + 360) % 360) / paso);
    const ahora = performance.now();
    if (anterior !== null && bajoFlecha !== anterior && ahora - ultimo > 25) {
      tac(ahora - ultimo);
      ultimo = ahora;
    }
    anterior = bajoFlecha;
  };
}

// Mientras gira, mira en cada fotograma qué casilla hay bajo la flecha
function sonarGiro(total) {
  const contar = contadorDeClavijas(total);
  const mirar = () => {
    if (!girando) return;
    contar(gradosAhora());
    requestAnimationFrame(mirar);
  };
  requestAnimationFrame(mirar);
}

// ---------- Girar ----------

// Los dibujos, al revés que la rueda en cada fotograma: se quedan derechos mientras gira
function enderezarDibujos() {
  const dibujos = [...rueda.querySelectorAll(".ruleta-ico-giro")];
  if (!dibujos.length) return;
  const paso = () => {
    if (!girando) return;
    const grados = gradosAhora();
    if (grados !== null) enderezarA(dibujos, grados);
    requestAnimationFrame(paso);
  };
  requestAnimationFrame(paso);
}

function enderezarA(dibujos, grados) {
  for (const dibujo of dibujos) dibujo.setAttribute("transform", `rotate(${(-grados).toFixed(2)})`);
}

function duracion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 1200 : 5500;
}

// fuerza: lo rápido que se ha soltado al arrastrar (grados por milisegundo, con su signo); sin
// ella (el botón o la tecla), un giro normal hacia la derecha. Solo cambia cuántas vueltas da y
// hacia dónde: lo que sale ya está sorteado antes
function girar(fuerza = null) {
  const opciones = actual().opciones;
  if (girando || !opciones.length) return;
  sentido = fuerza === null || fuerza >= 0 ? 1 : -1;
  const vueltas = fuerza === null
    ? 5 + Math.floor(azar() * 3)
    : Math.max(2, Math.min(10, Math.round(Math.abs(fuerza) * 4))) + Math.floor(azar() * 2);

  const total = opciones.length;
  const partes = tramos(opciones);
  // Cada casilla de la rueda tiene la misma probabilidad: se sortea entre todas (una opción con
  // más casillas tiene más posibilidades) y luego un punto dentro de esa opción
  const sorteo = azar() * partes.reduce((suma, tramo) => suma + tramo.casillas, 0);
  let acumulado = 0;
  let trozo = partes[partes.length - 1];
  for (const tramo of partes) {
    acumulado += tramo.casillas;
    if (sorteo < acumulado) {
      trozo = tramo;
      break;
    }
  }
  const casilla = trozo.i;
  // Un punto al azar dentro del trozo, sin pegarse a los bordes
  const angulo = trozo.desde + (0.12 + azar() * 0.76) * trozo.tamano;

  // Se repinta sin la ganadora de antes ANTES de cambiar «rotacion»: los dibujos salen derechos
  // para donde está la rueda ahora (luego los endereza enderezarDibujos)
  girando = true;
  ganadora = null;
  trozoGanador = partes.indexOf(trozo);
  const elegida = opciones[casilla];
  pintarRueda();

  // Para que ese punto quede arriba hay que girar hasta -angulo; más unas cuantas vueltas
  const ahora = ((rotacion % 360) + 360) % 360;
  const destino = (360 - angulo) % 360;
  rotacion += sentido > 0
    ? vueltas * 360 + ((destino - ahora + 360) % 360)
    : -(vueltas * 360 + ((ahora - destino + 360) % 360));
  resultado.classList.add("oculto");
  vista.classList.add("girando");
  marco.classList.remove("acabada");
  girarCruz(botonGirar.querySelector(".cruz"));
  botonGirar.disabled = true;
  for (const campo of vista.querySelectorAll(".ruleta-panel input, .ruleta-panel button")) campo.disabled = true;

  const tiempo = duracion();
  rueda.style.transition = `transform ${tiempo}ms cubic-bezier(0.12, 0.8, 0.18, 1)`;
  rueda.style.transform = `rotate(${rotacion}deg)`;
  enderezarDibujos();
  lanzarEfecto(miEfecto(), "gira", { zona: vista.querySelector(".ruleta-zona"), marco, mientras: () => girando });
  contextoAudio(); // en la misma pulsación, para que el navegador deje sonar
  sonarGiro(partes.length);
  setTimeout(() => terminar(casilla, elegida), tiempo + 80);
}

// Girar con la mano: se agarra la rueda, la sigue mientras se arrastra (con sus «tac») y, si se
// suelta con impulso, gira sola con esa fuerza y hacia ese lado. Soltada despacio, se queda ahí.
function activarArrastre() {
  const svg = vista.querySelector(".ruleta-rueda");
  let agarre = null;

  const anguloDe = (e) => {
    const caja = svg.getBoundingClientRect();
    return (Math.atan2(e.clientY - (caja.top + caja.height / 2), e.clientX - (caja.left + caja.width / 2)) * 180) / Math.PI;
  };

  svg.addEventListener("pointerdown", (e) => {
    if (girando || agarre || !actual().opciones.length || e.button > 0) return;
    e.preventDefault();
    svg.setPointerCapture(e.pointerId);
    contextoAudio(); // en la pulsación, para que luego suene
    if (ganadora !== null) {
      olvidarResultado();
      pintarRueda();
    }
    rueda.style.transition = "none";
    agarre = {
      id: e.pointerId,
      ultimo: anguloDe(e),
      girado: 0,
      base: rotacion,
      muestras: [{ t: performance.now(), g: 0 }],
      contar: contadorDeClavijas(tramos(actual().opciones).length),
      dibujos: [...rueda.querySelectorAll(".ruleta-ico-giro")]
    };
    svg.classList.add("agarrada");
  });

  svg.addEventListener("pointermove", (e) => {
    if (!agarre || e.pointerId !== agarre.id) return;
    const angulo = anguloDe(e);
    // Lo que se ha movido desde la última vez, sin saltos al pasar de 180 a -180
    const cambio = ((angulo - agarre.ultimo + 540) % 360) - 180;
    agarre.ultimo = angulo;
    agarre.girado += cambio;
    if (cambio) sentido = cambio > 0 ? 1 : -1;
    const ahora = performance.now();
    agarre.muestras.push({ t: ahora, g: agarre.girado });
    while (agarre.muestras.length > 2 && ahora - agarre.muestras[0].t > 120) agarre.muestras.shift();
    rotacion = agarre.base + agarre.girado;
    rueda.style.transform = `rotate(${rotacion}deg)`;
    enderezarA(agarre.dibujos, rotacion);
    agarre.contar(rotacion);
  });

  const soltar = (e) => {
    if (!agarre || e.pointerId !== agarre.id) return;
    const { muestras } = agarre;
    agarre = null;
    svg.classList.remove("agarrada");
    const ahora = performance.now();
    const primera = muestras[0];
    const ultima = muestras[muestras.length - 1];
    // Si se ha quedado quieto antes de soltar, no hay impulso
    const velocidad = ahora - ultima.t > 90 || ultima.t === primera.t ? 0 : (ultima.g - primera.g) / (ultima.t - primera.t);
    if (Math.abs(velocidad) > 0.35) girar(velocidad);
  };
  svg.addEventListener("pointerup", soltar);
  svg.addEventListener("pointercancel", soltar);
}

function terminar(casilla, elegida) {
  const texto = elegida.texto;
  girando = false;
  repintarAlParar = false;
  ganadora = casilla;
  destelloPendiente = true;
  vista.classList.remove("girando");
  // Las luces parpadean todas a la vez un momento (y el efecto que lleves)
  marco.classList.add("acabada");
  lanzarEfecto(miEfecto(), "cae", { zona: vista.querySelector(".ruleta-zona"), marco });
  setTimeout(() => marco.classList.remove("acabada"), 1800);
  botonGirar.disabled = false;
  for (const campo of vista.querySelectorAll(".ruleta-panel input, .ruleta-panel button")) campo.disabled = false;
  pintarOpciones(); // los que ya estaban apagados (menos de una casilla, «Resetear» sin nada que devolver) siguen así

  historial.unshift({ texto, ruleta: actual().nombre, color: colorDe(actual().opciones, casilla) });
  historial.splice(MAX_HISTORIAL);
  tilin();
  sumarContador("ruleta"); // para los logros
  const apuntadoEn = apuntarEnLocke(texto);

  pintarRueda();
  pintarHistorial();
  resultado.innerHTML = `
    <button class="ruleta-cerrar-resultado" title="${t("Cerrar")}" aria-label="${t("Cerrar")}">${icono("aspa")}</button>
    <span class="ruleta-resultado-etiqueta">${t("Ha salido")}</span>
    <strong class="ruleta-resultado-texto" style="--letras: ${texto.length + (elegida.icono ? 5 : 0)}">${iconoDeOpcion(elegida, "ruleta-ico-grande")}${escaparHTML(texto)}</strong>
    ${apuntadoEn ? `<small class="ruleta-apuntado">${icono("actividad")} ${t("Apuntado en «{locke}»", { locke: escaparHTML(apuntadoEn.nombre) })}</small>` : ""}
    <div class="ruleta-resultado-botones">
      <button class="ruleta-otra">${icono("ruleta")} ${t("Otra vez")}</button>
      <button class="ruleta-quitar-ganadora" data-casilla="${casilla}">${icono("papelera")} ${t("Quitarla de la ruleta")}</button>
    </div>`;
  resultado.classList.remove("oculto");
  // Oculto no desaparece (guarda su hueco, ver ruleta.css): la animación de salir, a mano
  resultado.style.animation = "none";
  void resultado.offsetWidth;
  resultado.style.animation = "";
}

// ---------- En un locke ----------

const lockesEnMarcha = () => {
  const usuario = usuarioActual();
  return usuario ? misLockes().filter((locke) => locke.estado !== "cerrado" && !estaEliminado(locke, usuario.uid)) : [];
};

const lockeElegido = () => lockesEnMarcha().find((locke) => locke.id === leer(CLAVE_LOCKE, "")) || null;

function pintarLockes() {
  const lockes = lockesEnMarcha();
  const elegido = lockeElegido();
  cajaLocke.hidden = !lockes.length;
  cajaLocke.querySelector("select").innerHTML =
    `<option value="">${t("Ningún locke")}</option>` +
    lockes.map((locke) => `<option value="${escaparHTML(locke.id)}" ${elegido === locke ? "selected" : ""}>${escaparHTML(locke.nombre)}</option>`).join("");
}

// La tirada, a la actividad del locke elegido («ruleta|lo que ha salido»: js/versus/actividad.js). Devuelve el locke.
function apuntarEnLocke(texto) {
  const locke = lockeElegido();
  if (!locke) return null;
  const sinBarra = (dato) => String(dato || "").replaceAll("|", "/");
  apuntarSuceso(locke.id, "ruleta", { detalle: `${sinBarra(actual().nombre)}|${sinBarra(texto)}` }).catch((error) => console.error(error));
  return locke;
}

// ---------- Opciones ----------

// El dibujo de una opción en la lista y en el resultado: el retrato del Pokémon o el icono del objeto
function iconoDeOpcion(opcion, clase = "") {
  const dibujo = opcion.icono;
  if (!dibujo) return "";
  if (dibujo.tipo === "poke" && dibujo.retrato >= 0) {
    const porHoja = RETRATOS.columnas * RETRATOS.filasPorHoja;
    const dentro = dibujo.retrato % porHoja;
    const columna = dentro % RETRATOS.columnas;
    const fila = Math.floor(dentro / RETRATOS.columnas);
    return `<span class="ruleta-ico ${clase}" style="background-image: url(${archivoHoja(Math.floor(dibujo.retrato / porHoja))});
      background-position: ${((columna / (RETRATOS.columnas - 1)) * 100).toFixed(3)}% ${((fila / (RETRATOS.filasPorHoja - 1)) * 100).toFixed(3)}%"></span>`;
  }
  if (dibujo.tipo === "objeto" && dibujo.en) {
    return `<span class="ruleta-ico ruleta-ico-objeto ${clase}">${imagenConRespaldo(urlsIconoObjeto(dibujo.en), `alt="" draggable="false"`)}</span>`;
  }
  return "";
}

function barajar(lista) {
  for (let i = lista.length - 1; i > 0; i--) {
    const j = Math.floor(azar() * (i + 1));
    [lista[i], lista[j]] = [lista[j], lista[i]];
  }
  return lista;
}

// Cada trozo de la rueda (los de las opciones separadas, uno a uno, como si fueran opciones
// distintas) a un sitio al azar. Se prueba varias veces y se queda la primera vuelta sin dos
// iguales pegadas (la rueda es redonda: el último toca al primero); si no puede ser, la que
// tenga menos
function mezclarCasillas(opciones) {
  const fichas = opciones.flatMap((opcion, i) => Array(opcion.separadas && casillasDe(opcion) > 1 ? casillasDe(opcion) : 1).fill(i));
  let mejor = null;
  let pegadas = Infinity;
  for (let intento = 0; intento < 300 && pegadas > 0; intento++) {
    const prueba = barajar([...fichas]);
    const juntas = prueba.length < 2 ? 0 : prueba.filter((i, k) => i === prueba[(k + 1) % prueba.length]).length;
    if (juntas < pegadas) {
      mejor = prueba;
      pegadas = juntas;
    }
  }
  opciones.forEach((opcion) => (opcion.huecos = []));
  mejor.forEach((i, k) => opciones[i].huecos.push((k + 0.5) / mejor.length));
}

// Juntas (un trozo grande) o separadas (varios del tamaño de una): solo cambia cómo se ve
function botonSeparar(opcion) {
  const separadas = Boolean(opcion.separadas);
  const titulo = separadas ? t("Separadas: varias casillas iguales. Pulsa para juntarlas en una") : t("Juntas: una casilla más grande. Pulsa para separarlas en varias iguales");
  const dibujo = separadas
    ? `<svg viewBox="0 0 16 10" aria-hidden="true"><rect x="0.5" y="1" width="6.5" height="8" rx="1.2"/><rect x="9" y="1" width="6.5" height="8" rx="1.2"/></svg>`
    : `<svg viewBox="0 0 16 10" aria-hidden="true"><rect x="0.5" y="1" width="15" height="8" rx="1.2"/></svg>`;
  return `<button class="ruleta-separar ${separadas ? "separadas" : ""}" title="${titulo}" aria-label="${titulo}" aria-pressed="${separadas}" ${casillasDe(opcion) <= 1 ? "disabled" : ""}>${dibujo}</button>`;
}

function pintarOpciones() {
  const opciones = actual().opciones;
  const total = opciones.reduce((suma, opcion) => suma + casillasDe(opcion), 0);
  const cabecera = opciones.length
    ? `<div class="ruleta-cabecera-lista"><span>${t("Opción")}</span><span title="${t("Cuántas casillas ocupa en la rueda: más casillas, más probabilidad")}">${t("Casillas")}</span><span>${t("Prob.")}</span></div>`
    : "";
  listaOpciones.innerHTML =
    cabecera +
    opciones
      .map(
        (opcion, i) => `
        <div class="ruleta-opcion" data-indice="${i}">
          <label class="ruleta-color" title="${t("Cambiar el color")}" style="background:${colorDe(opciones, i)}">
            <input type="color" class="ruleta-elegir-color" value="${colorDe(opciones, i)}">
          </label>
          ${opcion.color ? `<button class="ruleta-color-quitar" title="${t("Quitar el color elegido")}" aria-label="${t("Quitar el color elegido")}">${icono("aspa")}</button>` : ""}
          ${iconoDeOpcion(opcion)}
          <input type="text" class="ruleta-texto" maxlength="40" autocomplete="off" value="${escaparHTML(opcion.texto)}">
          <span class="ruleta-casillas" title="${t("Cuántas casillas ocupa en la rueda: más casillas, más probabilidad")}">
            <button class="ruleta-menos" aria-label="${t("Una casilla menos")}" ${casillasDe(opcion) <= 1 ? "disabled" : ""}>−</button>
            <b>${casillasDe(opcion)}</b>
            <button class="ruleta-mas" aria-label="${t("Una casilla más")}" ${casillasDe(opcion) >= MAX_CASILLAS ? "disabled" : ""}>+</button>
            ${botonSeparar(opcion)}
          </span>
          <span class="ruleta-prob">${Math.round((casillasDe(opcion) / total) * 100)}%</span>
          <button class="ruleta-quitar" title="${t("Quitar")}">${icono("aspa")}</button>
        </div>`
      )
      .join("");
  anadirTodo.hidden = opciones.length >= MAX_OPCIONES;
  botonResetear.disabled = !(actual().quitadas || []).length;
}

// La lista de la flecha: tus ruletas (la de ahora, marcada) y, debajo, «Nueva ruleta»
function pintarLista() {
  const cuantas = (n) => (n === 1 ? t("1 opción") : t("{n} opciones", { n }));
  listaRuletas.innerHTML =
    estado.ruletas
      .map(
        (ruleta) => `
          <button data-ruleta="${escaparHTML(ruleta.id)}" class="${ruleta.id === estado.activa ? "elegida" : ""}">
            ${ruleta.id === estado.activa ? icono("visto") : icono("ruleta")}
            <span class="ruleta-lista-nombre">${escaparHTML(ruleta.nombre || t("Sin nombre"))}</span>
            <small>${cuantas(ruleta.opciones.length)}</small>
          </button>`
      )
      .join("") +
    (estado.ruletas.length < MAX_RULETAS ? `<button class="ruleta-nueva-ruleta">${icono("mas")} ${t("Nueva ruleta")}</button>` : "");
}

function pintarHistorial() {
  cajaHistorial.hidden = !historial.length;
  historialLista.innerHTML = historial
    .map((tirada) => `<li><span class="ruleta-historial-punto" style="background: ${escaparHTML(tirada.color || "transparent")}"></span><strong>${escaparHTML(tirada.texto)}</strong> <small>${escaparHTML(tirada.ruleta)}</small></li>`)
    .join("");
}

// Al cambiar de ruleta o sus opciones, lo que había salido ya no vale (las casillas se mueven)
function olvidarResultado() {
  ganadora = null;
  trozoGanador = null;
  resultado.classList.add("oculto");
}

function pintarTodo() {
  campoNombre.value = actual().nombre;
  pintarLista();
  pintarOpciones();
  pintarRueda();
}

// Añade una opción: de texto (lo escrito) o con dibujo (un Pokémon o un objeto elegidos en el buscador)
function anadirOpcion(nueva = null) {
  const opciones = actual().opciones;
  if (opciones.length >= MAX_OPCIONES) return;
  if (nueva && nueva.texto) {
    opciones.push(nueva);
  } else {
    const texto = campoNueva.value.trim();
    if (!texto) return;
    opciones.push({ texto });
    campoNueva.value = "";
  }
  guardar();
  olvidarResultado();
  pintarOpciones();
  pintarRueda();
  if (!nueva && modoAnadir === "texto") campoNueva.focus();
}

function quitarOpcion(indice) {
  actual().opciones.splice(indice, 1);
  guardar();
  olvidarResultado();
  pintarOpciones();
  pintarRueda();
}

// Quitar la que ha salido (para eliminatorias): se guarda aparte, con su sitio, para poder volver a ponerla
// (2026-12-17, pedido). Quitarla de la lista con la ✕ es borrarla del todo.
function apartarOpcion(indice) {
  const ruleta = actual();
  const opcion = ruleta.opciones[indice];
  if (!opcion) return;
  ruleta.quitadas = [...(ruleta.quitadas || []), { opcion, sitio: indice }];
  quitarOpcion(indice);
}

// «Resetear»: las que se han ido quitando, cada una a su sitio (de la última a la primera: así quedan como estaban)
function resetear() {
  const ruleta = actual();
  if (girando || !(ruleta.quitadas || []).length) return;
  for (const { opcion, sitio } of ruleta.quitadas.slice().reverse()) ruleta.opciones.splice(Math.min(sitio, ruleta.opciones.length), 0, opcion);
  delete ruleta.quitadas;
  guardar();
  olvidarResultado();
  pintarOpciones();
  pintarRueda();
}

// ---------- Añadir un Pokémon o un objeto ----------
//
// Con dibujo: el retrato de Mundo Misterioso del Pokémon o el icono del objeto, en la rueda y en la
// lista. Los buscadores se preparan la primera vez que se usan (cargan la Pokédex y los objetos).

const buscadoresListos = new Set();

async function prepararBuscador(modo) {
  if (buscadoresListos.has(modo)) return;
  buscadoresListos.add(modo);
  const campo = vista.querySelector(`.ruleta-buscar[data-buscar="${modo}"] input`);
  campo.placeholder = modo === "poke" ? t("Buscar Pokémon...") : t("Buscar objeto...");

  if (modo === "poke") {
    const pokedex = await cargarPokedex();
    const lista = pokedex
      .filter((fila) => fila.retrato >= 0)
      .map((fila) => {
        const en = nombreDeFila(fila, "en");
        return { es: fila.nombre, en, buscar: quitarAcentos(`${fila.nombre} ${en} ${fila.numero}`), fila };
      });
    activarAutocompletado(campo, lista, (entrada) => {
      campo.value = "";
      anadirOpcion({ texto: nombreEn(entrada), icono: { tipo: "poke", retrato: entrada.fila.retrato } });
    }, { icono: iconoPokemon });
  } else {
    await cargarDatos();
    activarAutocompletado(campo, datos.objetos, (entrada) => {
      campo.value = "";
      anadirOpcion({ texto: nombreEn(entrada), icono: { tipo: "objeto", en: entrada.en } });
    }, { icono: iconoObjeto });
  }
}

async function cambiarModo(modo) {
  modoAnadir = modo;
  recordar("ruleta:modo", modo);
  for (const boton of vista.querySelectorAll(".ruleta-anadir-tipos button")) {
    boton.classList.toggle("elegido", boton.dataset.tipo === modo);
  }
  deslizarElegidos(vista, ".ruleta-anadir-tipos");
  cajaNueva.hidden = modo !== "texto";
  for (const caja of vista.querySelectorAll(".ruleta-buscar")) caja.hidden = caja.dataset.buscar !== modo;
  if (modo === "texto") {
    campoNueva.focus();
    return;
  }
  try {
    await prepararBuscador(modo);
  } catch (error) {
    console.error(error);
    buscadoresListos.delete(modo);
    return;
  }
  vista.querySelector(`.ruleta-buscar[data-buscar="${modo}"] input`).focus();
}

// ---------- El estilo: el diseño y el efecto de la ruleta ----------
//
// Al lado del nombre, un desplegable con lo que tienes comprado en la Tienda (y la ruleta clásica y sin
// efecto, o «Aleatorio»: cada día, uno de los tuyos): se cambia aquí mismo, sin ir al perfil. Se queda abierto para poder elegir los dos; el efecto
// se prueba al elegirlo.

const cajaEstilo = vista.querySelector(".ruleta-estilo");
const listaEstilos = vista.querySelector(".ruleta-estilos");

// Las muestras son ochenta ruletas pequeñas, y dibujarlas todas al abrir tardaba un cuarto de segundo: se dibujan las
// que se ven (y unas pocas más por cada lado) y las demás, al llegar a ellas. Aquí, los huecos que faltan
let sinDibujar = new Map(); // hueco -> función que da su dibujo

function dibujarMuestras() {
  if (!sinDibujar.size) return;
  const caja = listaEstilos.getBoundingClientRect();
  const tocan = [...sinDibujar.keys()].filter((hueco) => {
    const { top, bottom } = hueco.getBoundingClientRect();
    return bottom > caja.top - 200 && top < caja.bottom + 200;
  });
  for (const hueco of tocan) {
    hueco.innerHTML = sinDibujar.get(hueco)();
    sinDibujar.delete(hueco);
  }
}

function pintarEstilos() {
  // Siempre a la vista: lo que no tienes sale con su candado (se compra en la Tienda)
  const perfil = miPerfil();
  const diseno = miDiseno();
  const idDiseno = (diseno && diseno.id) || "";
  const disenoAlAzar = disenoPuesto() === AL_AZAR;
  const efectoAlAzar = efectoPuesto() === AL_AZAR;
  const efecto = miEfecto();
  const disenoElegido = disenoAlAzar ? AL_AZAR : idDiseno;
  const efectoElegido = efectoAlAzar ? AL_AZAR : efecto;
  const dibujos = []; // en el orden en que salen
  const opcion = (dato, id, dibujo, texto, puesta, tuya = true) => dibujos.push(dibujo) && `
    <button data-sigue-abierto data-${dato}="${id}" class="${puesta ? "elegida" : ""} ${tuya ? "" : "sin-comprar"}" aria-pressed="${puesta}" ${tuya ? "" : `disabled title="${escaparHTML(t("En la Tienda"))}"`}>
      <span class="ruleta-estilo-muestra"></span>
      <span class="ruleta-lista-nombre">${escaparHTML(texto)}</span>
      ${puesta ? icono("visto") : tuya ? "" : icono("candado")}
    </button>`;
  // «Aleatorio», con al menos dos entre los que elegir
  const alAzar = (dato, lista, elegido) => (elegido || lista.filter((cada) => loTiene(perfil, cada.id)).length > 1
    ? opcion(dato, AL_AZAR, () => icono("dados"), t("Aleatorio"), elegido)
    : "");
  listaEstilos.innerHTML = `
    <span class="ruleta-estilos-titulo">${t("Diseño")}</span>
    ${opcion("diseno", "", () => miniaturaRuleta(""), t("Ruleta clásica"), !disenoElegido)}
    ${alAzar("diseno", DISENOS_RULETA, disenoAlAzar)}
    ${DISENOS_RULETA.map((cada) => opcion("diseno", cada.id, () => miniaturaRuleta(cada.id), nombreEn(cada), cada.id === disenoElegido, loTiene(perfil, cada.id))).join("")}
    <span class="ruleta-estilos-titulo">${t("Efecto")}</span>
    ${opcion("efecto", "", () => miniaturaRuleta(idDiseno), t("Sin efecto"), !efectoElegido)}
    ${alAzar("efecto", EFECTOS_RULETA, efectoAlAzar)}
    ${EFECTOS_RULETA.map((cada) => opcion("efecto", cada.id, () => miniaturaRuleta(idDiseno, cada.id), nombreEn(cada), cada.id === efectoElegido, loTiene(perfil, cada.id))).join("")}
    <button class="ruleta-a-tienda">${icono("tienda")} ${t("Más en la Tienda")}</button>`;
  sinDibujar = new Map([...listaEstilos.querySelectorAll(".ruleta-estilo-muestra")].map((hueco, i) => [hueco, dibujos[i]]));
  dibujarMuestras();
}

function activarEstilos() {
  const boton = cajaEstilo.querySelector(".ruleta-aspecto");
  boton.title = t("Estilo de la ruleta");
  boton.setAttribute("aria-label", boton.title);
  activarMenuMas(cajaEstilo, "lapiz"); // un lápiz: se entiende mejor que es para cambiarla
  // Se pinta al abrirlo (activarMenuMas ya lo ha abierto o cerrado): son ochenta ruletas pequeñas, y pintarlas todas al
  // entrar era casi todo lo que tardaba la sección
  boton.addEventListener("click", () => {
    if (!listaEstilos.hidden) pintarEstilos();
  });
  listaEstilos.addEventListener("scroll", dibujarMuestras, { passive: true });
  listaEstilos.addEventListener("click", (e) => {
    const opcion = e.target.closest("button");
    if (!opcion || girando) return;
    if (opcion.classList.contains("ruleta-a-tienda")) {
      import("../navegacion.js").then(({ irA }) => irA("tienda")).catch((error) => console.error(error));
      return;
    }
    if ("diseno" in opcion.dataset) {
      guardarDiseno(opcion.dataset.diseno);
      ponerDiseno();
      pintarOpciones();
      pintarRueda();
    } else if ("efecto" in opcion.dataset) {
      guardarEfecto(opcion.dataset.efecto);
      if (miEfecto()) probarEfecto(miEfecto(), vista.querySelector(".ruleta-zona"), marco);
    } else return;
    // Después de este clic: si se repinta ya, el «pulsar fuera» del desplegable (js/comun/menu-mas.js) ve el
    // botón ya quitado y lo cierra
    requestAnimationFrame(pintarEstilos);
  });
}

// ---------- Arranque ----------

export function iniciar() {
  estado = guardado();
  // El perfil (lo comprado) puede llegar después: entonces se pone el diseño
  alCambiarMiPerfil(() => {
    if (!listaEstilos.hidden) pintarEstilos();
    if (vista.hidden || girando) return;
    ponerDiseno();
    pintarTodo();
  });
  // El nombre de la sección, arriba a la izquierda (css/layout.css)
  vista.insertAdjacentHTML("afterbegin", `<h2 class="seccion-titulo">${icono("ruleta")} ${t("Ruleta")}</h2>`);
  vista.querySelector(".ruleta-borrar").innerHTML = icono("papelera");
  vista.querySelector(".ruleta-borrar").setAttribute("aria-label", t("Borrar esta ruleta"));
  cajaHistorial.querySelector("h3").insertAdjacentHTML("afterbegin", `${icono("lista")} `);
  activarEstilos();
  vista.querySelector(".ruleta-mezclar").innerHTML = `${icono("mezclar")} ${t("Mezclar")}`;
  vista.querySelector(".ruleta-vaciar").innerHTML = `${icono("papelera")} ${t("Vaciar")}`;
  botonResetear.innerHTML = `${icono("refrescar")} ${t("Resetear")}`;
  botonResetear.title = t("Volver a poner las que has quitado");
  vista.querySelector(".ruleta-anadir-boton").insertAdjacentHTML("afterbegin", `${icono("mas")} `);
  activarMenuMas(vista.querySelector(".ruleta-elegir"), "abajo");

  botonGirar.addEventListener("click", () => girar());
  activarArrastre();

  // Espacio o Intro giran, si no se está escribiendo ni encima de un botón (que ya hace lo suyo)
  document.addEventListener("keydown", (e) => {
    if (vista.hidden || (e.key !== " " && e.key !== "Enter") || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.target.closest("input, textarea, select, button, a, [contenteditable], dialog")) return;
    if (document.querySelector("dialog[open]")) return;
    e.preventDefault();
    girar();
  });
  botonGirar.addEventListener("mouseenter", () => { if (!girando) girarCruz(botonGirar.querySelector(".cruz")); });

  listaRuletas.addEventListener("click", (e) => {
    if (girando) return;
    const boton = e.target.closest("button");
    if (!boton) return;
    if (boton.classList.contains("ruleta-nueva-ruleta")) {
      const nueva = { id: nuevoId(), nombre: t("Ruleta {n}", { n: estado.ruletas.length + 1 }), opciones: [] };
      estado.ruletas.push(nueva);
      estado.activa = nueva.id;
    } else if (boton.dataset.ruleta) {
      estado.activa = boton.dataset.ruleta;
    } else return;
    guardar();
    olvidarResultado();
    pintarTodo();
    // Una nueva: el nombre ya elegido, para escribir el suyo encima
    if (!actual().opciones.length) {
      campoNombre.focus();
      campoNombre.select();
    }
  });

  campoNombre.addEventListener("input", () => {
    actual().nombre = campoNombre.value.trim() || t("Sin nombre");
    guardar();
    pintarLista();
  });

  vista.querySelector(".ruleta-borrar").addEventListener("click", async () => {
    if (!(await confirmar(t("¿Borrar la ruleta «{nombre}»?", { nombre: actual().nombre })))) return;
    estado.ruletas = estado.ruletas.filter((ruleta) => ruleta.id !== estado.activa);
    if (!estado.ruletas.length) estado.ruletas.push({ id: nuevoId(), nombre: t("Ruleta"), opciones: [] });
    estado.activa = estado.ruletas[0].id;
    guardar();
    olvidarResultado();
    pintarTodo();
  });

  // Cambiar el texto de una opción: la ruleta cambia según se escribe
  listaOpciones.addEventListener("input", (e) => {
    const fila = e.target.closest(".ruleta-opcion");
    if (!fila) return;
    const opcion = actual().opciones[Number(fila.dataset.indice)];
    if (e.target.classList.contains("ruleta-elegir-color")) {
      opcion.color = e.target.value;
      e.target.parentElement.style.background = opcion.color;
      guardar();
      pintarRueda(); // el color no mueve casillas: lo que ha salido sigue valiendo
      return;
    }
    opcion.texto = e.target.value;
    guardar();
    olvidarResultado();
    pintarRueda();
  });

  // Al salir, una opción vacía se quita
  listaOpciones.addEventListener("change", (e) => {
    const fila = e.target.closest(".ruleta-opcion");
    if (fila && e.target.classList.contains("ruleta-texto") && !e.target.value.trim()) quitarOpcion(Number(fila.dataset.indice));
  });

  listaOpciones.addEventListener("click", (e) => {
    // Quitar el color elegido a mano: vuelve al de la paleta (la del diseño, si llevas uno)
    const sinColor = e.target.closest(".ruleta-color-quitar");
    if (sinColor) {
      delete actual().opciones[Number(sinColor.closest(".ruleta-opcion").dataset.indice)].color;
      guardar();
      pintarOpciones();
      pintarRueda();
      return;
    }
    const boton = e.target.closest(".ruleta-quitar");
    if (boton) {
      quitarOpcion(Number(boton.closest(".ruleta-opcion").dataset.indice));
      return;
    }
    // Juntar o separar sus casillas
    const separar = e.target.closest(".ruleta-separar");
    if (separar) {
      const opcion = actual().opciones[Number(separar.closest(".ruleta-opcion").dataset.indice)];
      opcion.separadas = !opcion.separadas;
      guardar();
      olvidarResultado();
      pintarOpciones();
      pintarRueda();
      return;
    }
    // Más o menos casillas: cambia el trozo de la rueda y la probabilidad de todas
    const cambio = e.target.closest(".ruleta-menos, .ruleta-mas");
    if (!cambio) return;
    const opcion = actual().opciones[Number(cambio.closest(".ruleta-opcion").dataset.indice)];
    opcion.casillas = Math.max(1, Math.min(MAX_CASILLAS, casillasDe(opcion) + (cambio.classList.contains("ruleta-mas") ? 1 : -1)));
    guardar();
    olvidarResultado();
    pintarOpciones();
    pintarRueda();
  });

  // Lo que se añade: texto, un Pokémon (su retrato) o un objeto (su icono)
  const botonesTipo = vista.querySelectorAll(".ruleta-anadir-tipos button");
  botonesTipo[0].textContent = t("Texto");
  botonesTipo[1].textContent = t("Pokémon");
  botonesTipo[2].textContent = t("Objeto");
  for (const boton of botonesTipo) boton.addEventListener("click", () => cambiarModo(boton.dataset.tipo));
  // El parche de lo elegido (se desliza): en cuanto se vea la sección, ya con su ancho
  new ResizeObserver(() => deslizarElegidos(vista, ".ruleta-anadir-tipos")).observe(vista.querySelector(".ruleta-anadir-tipos"));
  // Al recargar, lo que estabas añadiendo (js/comun/recordar.js)
  const modoDeAntes = recordado("ruleta:modo");
  if (modoDeAntes && modoDeAntes !== modoAnadir && [...botonesTipo].some((boton) => boton.dataset.tipo === modoDeAntes)) cambiarModo(modoDeAntes);

  campoNueva.addEventListener("keydown", (e) => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    anadirOpcion();
  });
  campoNueva.addEventListener("blur", anadirOpcion);
  vista.querySelector(".ruleta-anadir-boton").addEventListener("click", anadirOpcion);

  botonResetear.addEventListener("click", resetear);

  vista.querySelector(".ruleta-mezclar").addEventListener("click", () => {
    const opciones = actual().opciones;
    barajar(opciones);
    mezclarCasillas(opciones);
    guardar();
    olvidarResultado();
    pintarOpciones();
    pintarRueda();
  });

  vista.querySelector(".ruleta-vaciar").addEventListener("click", async () => {
    if (!actual().opciones.length || !(await confirmar(t("¿Quitar todas las opciones de esta ruleta?")))) return;
    actual().opciones = [];
    delete actual().quitadas;
    guardar();
    olvidarResultado();
    pintarOpciones();
    pintarRueda();
  });

  cajaLocke.querySelector("select").addEventListener("change", (e) => escribir(CLAVE_LOCKE, e.target.value));
  alCambiarLockes(pintarLockes);

  resultado.addEventListener("click", (e) => {
    if (e.target.closest(".ruleta-otra")) girar();
    // Cerrar: la ruleta como antes de tirar (sin la ganadora resaltada), sin tirar ni quitar nada
    if (e.target.closest(".ruleta-cerrar-resultado")) {
      olvidarResultado();
      pintarRueda();
    }
    const quitar = e.target.closest(".ruleta-quitar-ganadora");
    if (quitar) apartarOpcion(Number(quitar.dataset.casilla));
  });

  pintarTodo();
}

export function mostrar() {
  // Si ha cambiado en otro sitio (otra pestaña, la nube), se vuelve a leer; girando no se toca
  if (girando) return;
  estado = guardado();
  ponerDiseno();
  pintarTodo();
}
