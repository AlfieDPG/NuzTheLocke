// Ventana «Crónica» de un locke terminado: el resumen de lo que ha sido, con una imagen para
// compartir. Se abre desde la tarjeta del locke, solo cuando está cerrado.
//
//   · Arriba el resultado y la duración; luego una ficha por jugador (cifras y equipo final),
//     unos destacados (el primero en morir, racha más larga sin muertes, día más negro, tipo que más muere) y la
//     cronología con los hitos de la actividad.
//   · «Descargar imagen» dibuja a mano (canvas) una tarjeta con lo mismo, sin cronología. Los
//     retratos solo salen si el navegador deja usarlos en el canvas; si no, la tarjeta va sin ellos.
//
// Los números están en js/comun/cronica.js.

import { icono } from "../comun/iconos.js";
import { escaparHTML, fechaLarga } from "../comun/utilidades.js";
import { cargarPokedex } from "../pokedex/datos.js";
import { tiposEs } from "../comun/tipos.js";
import { urlsRetrato } from "../comun/imagenes.js";
import { caraDePokemon } from "../comun/elegir-equipo.js";
import { nombreJuego } from "../comun/campo-juego.js";
import { colorDeTipo } from "../comun/perfiles.js";
import { claseMarcoDe, fondoVisualDe } from "../comun/fichas.js";
import { rotuloDeMedallas, tieneMedallas } from "../comun/medallas.js";
import { lockePorId, leerActividad, puestoFinal } from "../comun/lockes.js";
import { calcularCronica, textoDestacado } from "../comun/cronica.js";
import { nombreMuerto } from "./cementerio.js";
import { textoSuceso, iconoSuceso } from "./actividad.js";
import { sumarContador } from "../comun/contadores.js";
import { t, LOCALE } from "../comun/idioma.js";

const MAX_HITOS = 120;

let dialogo = null;
let actual = null; // { locke, datos } de la crónica abierta

// ---------- Datos ----------

let tiposDeEspecie = null;

async function tiposPorEspecie() {
  if (tiposDeEspecie) return tiposDeEspecie;
  const mapa = new Map();
  try {
    for (const fila of await cargarPokedex()) if (!fila.forma) mapa.set(fila.numero, fila.tipos || []);
  } catch (error) {
    // sin Pokédex, sin «tipo que más muere»
  }
  if (mapa.size) tiposDeEspecie = mapa;
  return mapa;
}

function fechaCorta(milisegundos) {
  return new Date(milisegundos).toLocaleDateString(LOCALE, { day: "numeric", month: "short" });
}

function fechaDe(milisegundos) {
  return new Date(milisegundos).toLocaleDateString(LOCALE, { day: "numeric", month: "long", year: "numeric" });
}

// ---------- Ventana ----------

function resultadoDe(locke) {
  if (!locke.ganador) return `${icono("aspa")} ${t("Nadie ganó")}`;
  return `${icono("corona")} ${t("Ganó {nombre}", { nombre: escaparHTML((locke.nombres || {})[locke.ganador] || t("alguien")) })}`;
}

// Las cifras de un jugador: [etiqueta, valor]
function cifrasDe(jugador, locke) {
  const cifras = [
    [t("Victorias"), jugador.victorias],
    [t("Muertos"), jugador.muertos],
    [t("Vidas"), jugador.vidas === null ? "∞" : `${jugador.vidas}/${jugador.vidasIniciales}`]
  ];
  if (jugador.supervivencia !== null) cifras.push([t("Supervivencia"), `${jugador.supervivencia}%`]);
  if (tieneMedallas(locke.juego)) cifras.push([rotuloDeMedallas(locke.juego), jugador.medallas]);
  cifras.push([t("ROM"), jugador.rom ? t("Pasada") : t("Sin pasar")]);
  if (jugador.infracciones) cifras.push([t("Avisos del árbitro"), jugador.infracciones]);
  return cifras;
}

// El puesto con el que acabó (1.º, 2.º, 3.º): la medalla bordada de su ficha del locke (css/versus.css,
// .locke-galardon); la del ganador, con la corona en vez del número
const PUESTOS = { 1: t("1.º"), 2: t("2.º"), 3: t("3.º") };

function puestoDe(jugador, locke) {
  const puesto = puestoFinal(locke, jugador.uid) || (jugador.gano ? 1 : 0);
  return puesto >= 1 && puesto <= 3 ? puesto : 0;
}

function medallaPuesto(jugador, locke) {
  const puesto = puestoDe(jugador, locke);
  if (!puesto) return "";
  const texto = escaparHTML(puesto === 1 ? t("Ganador") : t("Acabó {puesto}", { puesto: PUESTOS[puesto] }));
  return `
    <span class="locke-puesto-banner">
      <span class="locke-galardon-cinta puesto-${puesto}" aria-hidden="true"></span>
      <span class="locke-galardon puesto-${puesto}" title="${texto}" role="img" aria-label="${texto}">${puesto === 1 ? icono("corona") : puesto}</span>
    </span>`;
}

// Como su ficha del locke: arriba su banner (su fondo), con la foto en su marco y el nombre
function fichaJugador(jugador, locke) {
  const fondo = fondoVisualDe(jugador.uid);
  return `
    <section class="cronica-jugador ${jugador.gano ? "ganador" : ""} ${jugador.eliminado ? "eliminado" : ""}">
      <header class="cronica-banner ${fondo.clase}" style="${fondo.estilo}">
        <span class="cronica-foto ${claseMarcoDe(jugador.uid)}">${jugador.foto ? `<img src="${escaparHTML(jugador.foto)}" alt="" referrerpolicy="no-referrer" data-quitar-si-falla>` : ""}</span>
        <strong>${escaparHTML(jugador.nombre)}</strong>
        ${jugador.eliminado ? `<span class="cronica-fuera">${t("Eliminado")}</span>` : ""}
        ${medallaPuesto(jugador, locke)}
      </header>
      <dl class="cronica-cifras">
        ${cifrasDe(jugador, locke).map(([etiqueta, valor]) => `<div><dt>${escaparHTML(etiqueta)}</dt><dd>${escaparHTML(String(valor))}</dd></div>`).join("")}
      </dl>
      ${jugador.equipo.length
        ? `<div class="cronica-equipo">${jugador.equipo
            .map((p, i) => `<span class="cronica-cara ${i === jugador.mvp ? "mvp" : ""}">${caraDePokemon(p)}${i === jugador.mvp ? `<small>MVP</small>` : ""}</span>`)
            .join("")}</div>`
        : ""}
    </section>`;
}

function hitoHTML(suceso, locke) {
  const texto = textoSuceso(suceso, locke);
  if (!texto) return "";
  return `
    <div class="suceso suceso-${escaparHTML(suceso.tipo)} ${suceso.delta < 0 ? "resta" : ""}">
      <span class="suceso-icono">${iconoSuceso(suceso)}</span>
      <span class="suceso-cuerpo"><span class="suceso-texto">${texto}</span></span>
      <time class="suceso-cuando">${fechaCorta(suceso.cuando)}</time>
    </div>`;
}

function pintar(locke, datos, hayActividad) {
  const juego = nombreJuego(locke);
  const cuerpo = dialogo.querySelector(".cronica-cuerpo");
  const frases = datos.destacados.map((destacado) => textoDestacado(destacado, nombreMuerto)).filter(Boolean);
  const hitos = datos.hitos.map((suceso) => hitoHTML(suceso, locke)).filter(Boolean);

  dialogo.querySelector(".cronica-titulo").innerHTML = `${icono("trofeo")} ${escaparHTML(locke.nombre)}`;
  cuerpo.innerHTML = `
    <p class="cronica-resumen">
      <span class="cronica-resultado ${locke.ganador ? "" : "sin-ganador"}">${resultadoDe(locke)}</span>
      <span>${[
        juego,
        datos.fin ? `${fechaDe(datos.inicio)} – ${fechaLarga(locke.fechaFin)}` : fechaDe(datos.inicio),
        t(datos.dias === 1 ? "{n} día" : "{n} días", { n: datos.dias }),
        t(datos.caidos === 1 ? "{n} Pokémon muerto" : "{n} Pokémon muertos", { n: datos.caidos })
      ].filter(Boolean).map(escaparHTML).join(" · ")}</span>
    </p>
    <div class="cronica-jugadores">${datos.jugadores.map((jugador) => fichaJugador(jugador, locke)).join("")}</div>
    ${frases.length ? `<h3>${t("Destacados")}</h3><ul class="cronica-destacados">${frases.map((frase) => `<li>${escaparHTML(frase)}</li>`).join("")}</ul>` : ""}
    <h3>${t("Cronología")}</h3>
    <div class="cronica-hitos">
      ${hayActividad
        ? hitos.slice(0, MAX_HITOS).join("") || `<p class="actividad-vacia">${t("Todavía no ha pasado nada.")}</p>`
        : `<p class="actividad-vacia">${t("No se ha podido cargar.")}</p>`}
    </div>`;
}

export async function abrirCronica(id) {
  const locke = lockePorId(id);
  if (!locke) return;
  actual = null;
  dialogo.querySelector(".cronica-titulo").innerHTML = `${icono("trofeo")} ${escaparHTML(locke.nombre)}`;
  dialogo.querySelector(".cronica-cuerpo").innerHTML = `<p class="actividad-vacia">${t("Preparando la crónica…")}</p>`;
  dialogo.querySelector(".cronica-imagen").disabled = true;
  dialogo.showModal();

  const [sucesos, tipos] = await Promise.all([leerActividad(id), tiposPorEspecie()]);
  if (!dialogo.open) return;
  const datos = calcularCronica(locke, sucesos || [], tipos, (tipo) => tiposEs[tipo] || tipo);
  actual = { locke, datos };
  pintar(locke, datos, sucesos !== null);
  dialogo.querySelector(".cronica-imagen").disabled = false;
  dialogo.querySelector(".cronica-compartir").hidden = !puedeCompartir();
  sumarContador("cronica");
}

// ---------- Imagen para compartir ----------

const ANCHO = 1080;
const FUENTE = '"Baloo 2", "Nunito", system-ui, sans-serif';
const MARCA = '"Blrrpix", "Baloo 2", system-ui, sans-serif';

// Los colores de la web en Atardecer (css/base.css): la imagen sale igual con cualquier tema
const C = {
  hundido: "#1c1a19",
  fondo: "#22201f",
  lona: "#2a2827",
  tarjeta: "#3e3b39",
  control: "#423f3e",
  texto: "#f2f2f2",
  gris: "#b5b2b0",
  oro: "#d4a72c",
  oroClaro: "#f1c40f",
  rojo: "#c0392b"
};

// Mezcla un color #rrggbb con blanco o negro (como color-mix de la web)
function mezcla(hex, porcentaje, con) {
  const n = parseInt(hex.slice(1), 16);
  const otro = con === "white" ? 255 : 0;
  const canal = (v) => Math.round((v * porcentaje + otro * (100 - porcentaje)) / 100);
  return `rgb(${canal(n >> 16)}, ${canal((n >> 8) & 255)}, ${canal(n & 255)})`;
}

// Un retrato, o null si no se puede (otra dirección, o el navegador no lo deja usar en el canvas)
function cargarImagen(urls) {
  const probar = (indice) =>
    new Promise((resolver) => {
      if (indice >= Math.min(urls.length, 2)) return resolver(null);
      const imagen = new Image();
      imagen.crossOrigin = "anonymous";
      const espera = setTimeout(() => resolver(probar(indice + 1)), 4000);
      imagen.onload = () => {
        clearTimeout(espera);
        resolver(imagen);
      };
      imagen.onerror = () => {
        clearTimeout(espera);
        resolver(probar(indice + 1));
      };
      imagen.src = urls[indice];
    });
  return probar(0);
}

function rectanguloRedondo(ctx, x, y, ancho, alto, radio) {
  ctx.beginPath();
  ctx.moveTo(x + radio, y);
  ctx.arcTo(x + ancho, y, x + ancho, y + alto, radio);
  ctx.arcTo(x + ancho, y + alto, x, y + alto, radio);
  ctx.arcTo(x, y + alto, x, y, radio);
  ctx.arcTo(x, y, x + ancho, y, radio);
  ctx.closePath();
}

// Un parche como los de la web: canto abajo, relleno, reborde por dentro y costura de puntos
function parche(ctx, x, y, ancho, alto, radio, { fondo, reborde = null, canto = 6, costura = null, hueco = 12 }) {
  if (canto) {
    ctx.fillStyle = "rgba(0, 0, 0, 0.35)";
    rectanguloRedondo(ctx, x, y + canto, ancho, alto, radio);
    ctx.fill();
  }
  ctx.fillStyle = fondo;
  rectanguloRedondo(ctx, x, y, ancho, alto, radio);
  ctx.fill();
  if (reborde) {
    ctx.strokeStyle = reborde;
    ctx.lineWidth = 6;
    rectanguloRedondo(ctx, x + 3, y + 3, ancho - 6, alto - 6, Math.max(2, radio - 3));
    ctx.stroke();
  }
  if (costura) {
    ctx.save();
    ctx.strokeStyle = costura;
    ctx.lineWidth = 3;
    ctx.setLineDash([10, 8]);
    rectanguloRedondo(ctx, x + hueco, y + hueco, ancho - 2 * hueco, alto - 2 * hueco, Math.max(2, radio - hueco));
    ctx.stroke();
    ctx.restore();
  }
}

// Reduce la letra hasta que el texto cabe en el ancho
function textoAjustado(ctx, texto, x, y, anchoMax, peso, tamano, familia = FUENTE) {
  let letra = tamano;
  do {
    ctx.font = `${peso} ${letra}px ${familia}`;
    letra -= 2;
  } while (ctx.measureText(texto).width > anchoMax && letra > 14);
  ctx.fillText(texto, x, y);
}

function conSombra(ctx, pintar) {
  ctx.save();
  ctx.shadowColor = "rgba(0, 0, 0, 0.55)";
  ctx.shadowOffsetY = 3;
  ctx.shadowBlur = 4;
  pintar();
  ctx.restore();
}

// El fondo tejido de la página: el color y unas hebras finas en las dos direcciones
function tejido(ctx, ancho, alto) {
  ctx.fillStyle = C.hundido;
  ctx.fillRect(0, 0, ancho, alto);
  ctx.fillStyle = "rgba(255, 255, 255, 0.025)";
  for (let y = 0; y < alto; y += 6) ctx.fillRect(0, y, ancho, 2);
  ctx.fillStyle = "rgba(0, 0, 0, 0.18)";
  for (let x = 0; x < ancho; x += 6) ctx.fillRect(x, 0, 2, alto);
}

const MARGEN = 40;       // de la imagen a la lona
const DENTRO = 44;       // de la lona al contenido (con la costura en medio)
const COLUMNAS_CIFRAS = 4;

// La medalla bordada del puesto, como la de las fichas (css/versus.css, .puesto-1/2/3): la cinta en V
// por detrás, el círculo con su aro, el hilo en diagonal, la costura de puntos y el número (o la corona)
const MEDALLAS = {
  1: { bordado: "#e9b318", aro: "#9a6a08", hilo: "#fff3c4", tinta: "#4a2e00", cinta: "#d43a3a", raya: "#ffe2a8" },
  2: { bordado: "#c3cbd8", aro: "#5f6979", hilo: "#ffffff", tinta: "#232933", cinta: "#3566c4", raya: "#e2ebff" },
  3: { bordado: "#cd8044", aro: "#6e3c18", hilo: "#ffe0bc", tinta: "#2e1404", cinta: "#2e8a4c", raya: "#dff4cf" }
};

function dibujarMedalla(ctx, cx, cy, r, puesto) {
  const m = MEDALLAS[puesto];
  // La cinta: dos tiras que suben desde el centro, abiertas en V
  for (const giro of [-26, 26]) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate((giro * Math.PI) / 180);
    const ancho = r * 0.85;
    ctx.fillStyle = m.cinta;
    ctx.fillRect(-ancho / 2, -r * 3, ancho, r * 3);
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = m.raya;
    ctx.fillRect(-ancho * 0.08, -r * 3, ancho * 0.16, r * 3);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = m.raya;
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 5]);
    for (const lado of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo((lado * ancho) / 2 - lado * 5, -r * 3);
      ctx.lineTo((lado * ancho) / 2 - lado * 5, 0);
      ctx.stroke();
    }
    ctx.restore();
  }
  // El círculo: sombra y canto, color, aro
  ctx.save();
  ctx.shadowColor = "rgba(0, 0, 0, 0.35)";
  ctx.shadowBlur = 8;
  ctx.shadowOffsetY = 4;
  ctx.fillStyle = m.bordado;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  // El hilo de satén, en diagonal
  ctx.strokeStyle = "rgba(255, 255, 255, 0.16)";
  ctx.lineWidth = 1.5;
  for (let d = -2 * r; d < 2 * r; d += 6) {
    ctx.beginPath();
    ctx.moveTo(cx + d - r, cy - r);
    ctx.lineTo(cx + d + r, cy + r);
    ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = m.aro;
  ctx.lineWidth = r * 0.15;
  ctx.beginPath();
  ctx.arc(cx, cy, r - ctx.lineWidth / 2, 0, Math.PI * 2);
  ctx.stroke();
  ctx.save();
  ctx.strokeStyle = m.hilo;
  ctx.lineWidth = 2.5;
  ctx.setLineDash([5, 4]);
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.68, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
  // Dentro: la corona del ganador o el número
  ctx.fillStyle = m.tinta;
  if (puesto === 1) {
    const s = r / 36;
    ctx.beginPath();
    ctx.moveTo(cx - 17 * s, cy + 6 * s);
    ctx.lineTo(cx - 19 * s, cy - 12 * s);
    ctx.lineTo(cx - 9 * s, cy - 3 * s);
    ctx.lineTo(cx, cy - 16 * s);
    ctx.lineTo(cx + 9 * s, cy - 3 * s);
    ctx.lineTo(cx + 19 * s, cy - 12 * s);
    ctx.lineTo(cx + 17 * s, cy + 6 * s);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(cx - 17 * s, cy + 9 * s, 34 * s, 6 * s);
  } else {
    ctx.textAlign = "center";
    ctx.font = `800 ${Math.round(r * 1.05)}px ${FUENTE}`;
    ctx.fillText(String(puesto), cx, cy + r * 0.37);
    ctx.textAlign = "left";
  }
}

function altoJugador(jugador, locke) {
  const filas = Math.ceil(cifrasDe(jugador, locke).length / COLUMNAS_CIFRAS);
  return 112 + 28 + filas * 92 + (filas - 1) * 12 + (jugador.equipo.length ? 28 + 112 : 0) + 30;
}

async function dibujarImagen({ locke, datos }) {
  try {
    await Promise.all([
      document.fonts.load(`700 40px "Baloo 2"`),
      document.fonts.load(`400 28px "Nunito"`),
      document.fonts.load(`40px "Blrrpix"`)
    ]);
  } catch (error) {
    // sin las letras de la web, sale con las del sistema
  }

  const color = colorDeTipo(locke.tipo);
  const cabecera = mezcla(color, 85, "black");
  const frases = datos.destacados.map((destacado) => textoDestacado(destacado, nombreMuerto)).filter(Boolean).slice(0, 4);
  const x0 = MARGEN + DENTRO;
  const ancho = ANCHO - 2 * x0;

  const altoCabecera = 250;
  const altoJugadores = datos.jugadores.reduce((suma, jugador) => suma + altoJugador(jugador, locke) + 30, 0);
  const altoDestacados = frases.length ? 70 + frases.length * 80 : 0;
  const alto = MARGEN + DENTRO + altoCabecera + 40 + altoJugadores + altoDestacados + 90 + DENTRO + MARGEN;

  // Los retratos del equipo final, a la vez
  const retratos = await Promise.all(
    datos.jugadores.map((jugador) => Promise.all(jugador.equipo.slice(0, 6).map((p) => cargarImagen(urlsRetrato(p)))))
  );

  const lienzo = document.createElement("canvas");
  lienzo.width = ANCHO;
  lienzo.height = alto;
  const ctx = lienzo.getContext("2d");
  ctx.textBaseline = "alphabetic";

  // La página tejida y encima la lona con su costura gris
  tejido(ctx, ANCHO, alto);
  parche(ctx, MARGEN, MARGEN, ANCHO - 2 * MARGEN, alto - 2 * MARGEN - 8, 36, {
    fondo: C.lona, reborde: "rgba(0, 0, 0, 0.25)", canto: 8, costura: "rgba(255, 255, 255, 0.18)", hueco: DENTRO / 2 - 1
  });

  // La cabecera: parche del color del tipo de locke, con su costura blanca
  let y = MARGEN + DENTRO;
  parche(ctx, x0, y, ancho, altoCabecera, 26, { fondo: cabecera, reborde: mezcla(color, 60, "black"), canto: 6, costura: "rgba(255, 255, 255, 0.45)", hueco: 11 });
  ctx.fillStyle = mezcla(color, 75, "white");
  ctx.font = `800 26px ${FUENTE}`;
  conSombra(ctx, () => ctx.fillText(String((locke.tipo && locke.tipo.nombre) || "Locke").toUpperCase(), x0 + 40, y + 64));
  ctx.fillStyle = "#fff";
  conSombra(ctx, () => textoAjustado(ctx, locke.nombre, x0 + 40, y + 132, ancho - 80, 400, 56, MARCA));
  ctx.fillStyle = "rgba(255, 255, 255, 0.85)";
  const meta = [
    nombreJuego(locke),
    datos.fin ? fechaLarga(locke.fechaFin) : fechaDe(datos.inicio),
    t(datos.dias === 1 ? "{n} día" : "{n} días", { n: datos.dias }),
    t(datos.caidos === 1 ? "{n} Pokémon muerto" : "{n} Pokémon muertos", { n: datos.caidos })
  ].filter(Boolean).join(" · ");
  conSombra(ctx, () => textoAjustado(ctx, meta, x0 + 40, y + 178, ancho - 80, 600, 26));

  // El resultado, en una pieza en relieve dentro de la cabecera (oro si hay ganador)
  const ganador = locke.ganador
    ? `♛  ${t("Ganó {nombre}", { nombre: (locke.nombres || {})[locke.ganador] || t("alguien") })}`
    : t("Nadie ganó");
  ctx.font = `800 26px ${FUENTE}`;
  const anchoResultado = Math.min(ancho - 80, ctx.measureText(ganador).width + 44);
  parche(ctx, x0 + 34, y + 194, anchoResultado, 40, 12, {
    fondo: locke.ganador ? C.oro : C.control, reborde: locke.ganador ? "#9a6a08" : "rgba(0, 0, 0, 0.3)", canto: 4
  });
  ctx.fillStyle = locke.ganador ? "#2e1c00" : C.texto;
  textoAjustado(ctx, ganador, x0 + 56, y + 223, anchoResultado - 44, 800, 24);
  y += altoCabecera + 40;

  // Una tarjeta por jugador: maciza, con su franja de arriba, cifras en huecos hundidos y el equipo
  datos.jugadores.forEach((jugador, i) => {
    const h = altoJugador(jugador, locke);
    parche(ctx, x0, y, ancho, h, 24, { fondo: C.tarjeta, canto: 5 });

    // La franja de arriba, como el banner de su ficha
    ctx.save();
    rectanguloRedondo(ctx, x0, y, ancho, h, 24);
    ctx.clip();
    ctx.fillStyle = jugador.gano ? mezcla("#d4a72c", 70, "black") : C.control;
    ctx.fillRect(x0, y, ancho, 112);
    ctx.restore();

    // La insignia con la inicial (o la corona del ganador)
    const cx = x0 + 70;
    const cy = y + 56;
    ctx.fillStyle = jugador.gano ? C.oro : color;
    ctx.beginPath();
    ctx.arc(cx, cy, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = jugador.gano ? "#9a6a08" : mezcla(color, 55, "black");
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.save();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.6)";
    ctx.lineWidth = 2.5;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.arc(cx, cy, 26, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = "#fff";
    ctx.textAlign = "center";
    ctx.font = `800 34px ${FUENTE}`;
    conSombra(ctx, () => ctx.fillText((jugador.nombre || "?").trim().charAt(0).toUpperCase(), cx, cy + 12));
    ctx.textAlign = "left";

    ctx.fillStyle = "#fff";
    conSombra(ctx, () => textoAjustado(ctx, jugador.nombre, x0 + 124, y + 70, ancho - 340, 800, 40));
    // A la derecha, la medalla de su puesto (con su cinta) y, a su izquierda, «Eliminado»
    const puesto = puestoDe(jugador, locke);
    let derecha = x0 + ancho - 30;
    if (puesto) {
      ctx.save();
      rectanguloRedondo(ctx, x0, y, ancho, h, 24);
      ctx.clip();
      dibujarMedalla(ctx, derecha - 36, y + 58, 36, puesto);
      ctx.restore();
      derecha -= 72 + 18;
    }
    if (jugador.eliminado) {
      const etiqueta = t("Eliminado");
      ctx.font = `800 22px ${FUENTE}`;
      const anchoEtiqueta = ctx.measureText(etiqueta).width + 32;
      parche(ctx, derecha - anchoEtiqueta, y + 36, anchoEtiqueta, 40, 12, { fondo: C.rojo, reborde: "rgba(0, 0, 0, 0.3)", canto: 4 });
      ctx.fillStyle = "#fff";
      ctx.fillText(etiqueta, derecha - anchoEtiqueta + 16, y + 64);
    }

    // Las cifras, en huecos hundidos
    const cifras = cifrasDe(jugador, locke);
    const anchoCifra = (ancho - 60 - (COLUMNAS_CIFRAS - 1) * 12) / COLUMNAS_CIFRAS;
    cifras.forEach(([etiqueta, valor], j) => {
      const cxCifra = x0 + 30 + (j % COLUMNAS_CIFRAS) * (anchoCifra + 12);
      const cyCifra = y + 140 + Math.floor(j / COLUMNAS_CIFRAS) * 104;
      ctx.fillStyle = C.hundido;
      rectanguloRedondo(ctx, cxCifra, cyCifra, anchoCifra, 92, 16);
      ctx.fill();
      ctx.fillStyle = "rgba(0, 0, 0, 0.35)";
      ctx.fillRect(cxCifra + 14, cyCifra, anchoCifra - 28, 4);
      ctx.fillStyle = C.gris;
      textoAjustado(ctx, String(etiqueta).toUpperCase(), cxCifra + 18, cyCifra + 34, anchoCifra - 36, 800, 18);
      ctx.fillStyle = C.texto;
      textoAjustado(ctx, String(valor), cxCifra + 18, cyCifra + 76, anchoCifra - 36, 800, 36);
    });

    // El equipo final: retratos con aro blanco; el MVP, con aro de oro
    const filas = Math.ceil(cifras.length / COLUMNAS_CIFRAS);
    const arriba = y + 140 + filas * 92 + (filas - 1) * 12 + 28;
    retratos[i].forEach((imagen, j) => {
      const x = x0 + 36 + j * 132;
      const mvp = j === jugador.mvp;
      ctx.fillStyle = C.lona;
      rectanguloRedondo(ctx, x, arriba, 106, 106, 20);
      ctx.fill();
      if (imagen) {
        ctx.save();
        rectanguloRedondo(ctx, x, arriba, 106, 106, 20);
        ctx.clip();
        ctx.drawImage(imagen, x, arriba, 106, 106);
        ctx.restore();
      }
      ctx.strokeStyle = mvp ? C.oro : "rgba(255, 255, 255, 0.85)";
      ctx.lineWidth = 4;
      rectanguloRedondo(ctx, x - 2, arriba - 2, 110, 110, 22);
      ctx.stroke();
      if (mvp) {
        parche(ctx, x + 50, arriba + 84, 62, 30, 10, { fondo: C.oro, canto: 3 });
        ctx.fillStyle = "#2e1c00";
        ctx.font = `800 20px ${FUENTE}`;
        ctx.fillText("MVP", x + 60, arriba + 106);
      }
    });

    // Reborde de oro del ganador, por encima de todo
    if (jugador.gano) {
      ctx.strokeStyle = C.oro;
      ctx.lineWidth = 5;
      rectanguloRedondo(ctx, x0 + 2.5, y + 2.5, ancho - 5, h - 5, 22);
      ctx.stroke();
    }
    y += h + 30;
  });

  // Destacados: el título en la letra de la marca y cada frase en su tarjeta
  if (frases.length) {
    ctx.fillStyle = C.texto;
    textoAjustado(ctx, t("Destacados"), x0, y + 40, ancho, 400, 34, MARCA);
    frases.forEach((frase, i) => {
      const fy = y + 66 + i * 80;
      parche(ctx, x0, fy, ancho, 64, 18, { fondo: C.tarjeta, canto: 4 });
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x0 + 34, fy + 32, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = C.texto;
      textoAjustado(ctx, frase, x0 + 60, fy + 41, ancho - 84, 600, 26);
    });
    y += altoDestacados;
  }

  // La firma: NuzTheLocke en la letra del logo
  ctx.fillStyle = C.gris;
  ctx.textAlign = "right";
  ctx.font = `400 30px ${MARCA}`;
  ctx.fillText("NuzTheLocke", x0 + ancho, alto - MARGEN - DENTRO - 18);
  ctx.textAlign = "left";
  return lienzo;
}

function aBlob(lienzo) {
  return new Promise((resolver) => lienzo.toBlob(resolver, "image/png"));
}

function nombreDeArchivo(locke) {
  const base = locke.nombre.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-|-$/g, "").toLowerCase();
  return `cronica-${base || "locke"}.png`;
}

function puedeCompartir() {
  try {
    return Boolean(navigator.canShare && navigator.canShare({ files: [new File([""], "cronica.png", { type: "image/png" })] }));
  } catch (error) {
    return false;
  }
}

async function crearImagen(compartir) {
  if (!actual) return;
  const botones = dialogo.querySelectorAll(".cronica-imagen, .cronica-compartir");
  for (const boton of botones) boton.disabled = true;
  try {
    const blob = await aBlob(await dibujarImagen(actual));
    if (!blob) return;
    const archivo = nombreDeArchivo(actual.locke);
    if (compartir) {
      await navigator.share({ files: [new File([blob], archivo, { type: "image/png" })], title: actual.locke.nombre });
    } else {
      const enlace = document.createElement("a");
      enlace.href = URL.createObjectURL(blob);
      enlace.download = archivo;
      enlace.click();
      setTimeout(() => URL.revokeObjectURL(enlace.href), 10000);
    }
  } catch (error) {
    // quien compartía ha cancelado
    if (!error || error.name !== "AbortError") console.error(error);
  } finally {
    for (const boton of botones) boton.disabled = false;
  }
}

export function iniciarCronica() {
  dialogo = document.querySelector("#dialogo-cronica");
  dialogo.querySelector(".cronica-cerrar").addEventListener("click", () => dialogo.close());
  dialogo.querySelector(".cronica-imagen").innerHTML = `${icono("imagen")} ${escaparHTML(t("Descargar imagen"))}`;
  dialogo.querySelector(".cronica-compartir").innerHTML = `${icono("enviar")} ${escaparHTML(t("Compartir"))}`;
  dialogo.querySelector(".cronica-imagen").addEventListener("click", () => crearImagen(false));
  dialogo.querySelector(".cronica-compartir").addEventListener("click", () => crearImagen(true));
  dialogo.addEventListener("close", () => {
    actual = null;
  });
}
