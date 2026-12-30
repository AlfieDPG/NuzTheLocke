// ---------- Editor de overlays: la pestaña «Animaciones» ----------
//
// Los avisos animados (./avisos.js), en un solo sitio: reproducirlos como saldrán en el directo (todos o uno a uno),
// de qué avisan, qué pone, cómo entran y cuánto se quedan. Va por la capa de avisos elegida o, sin ninguna, por la
// primera que haya; sin capa de avisos, enseña qué es y la pone.
//
// Aquí solo se elige: el sitio y el aspecto del aviso son los de cualquier otra capa («Opciones»).

import { abierto, elegidas, elegir, enVivo, apuntar, cambiar, datosActuales, guardarPendiente, temaDelOverlay } from "./estado.js";
import { ANIMACIONES, SUCESOS, seAvisa, letreroDe, sucesosDeMuestra } from "./avisos.js";
import { capaNueva } from "./capas.js";
import { sitioDeAviso } from "./disenos.js";
import { vestir } from "./temas.js";
import { pintarOverlay } from "./pintar.js";
import { interruptor } from "./campos.js";
import { miniatura } from "./flotante.js";
import { probarAvisos } from "./lienzo.js";
import { anadir } from "./operaciones.js";
import { probarEnOBS } from "./datos.js";
import { avisar } from "../comun/ventanas.js";
import { icono } from "../comun/iconos.js";
import { escaparHTML } from "../comun/utilidades.js";
import { idioma, t } from "../comun/idioma.js";

const DURA_MUESTRA = 2600; // ms de cada vuelta de un dibujito
// Quietos, cada uno a medio entrar: si no, serían todos iguales
const A_MEDIAS = { salto: 90, deslizar: 110, caer: 170, golpe: 110, voltear: 330, abrir: 105, girar: 175, fundido: 170 };

export const capasDeAviso = () => (abierto ? abierto.capas.filter((capa) => capa.tipo === "aviso") : []);
export const avisoPuesto = () => capasDeAviso().find((capa) => elegidas.includes(capa.id)) || capasDeAviso()[0] || null;

// Reproducir lo que haya (una capa oculta no saldría: se enseña)
export function reproducir(que = "") {
  const capa = avisoPuesto();
  if (!capa) return;
  if (capa.oculta) cambiar("Enseñar", () => (capa.oculta = false));
  probarAvisos([capa], que);
}

// ---------- Dibujar ----------

const animacionDe = (capa) => (ANIMACIONES[capa.animacion] ? capa.animacion : "salto");

export function firmaAnimaciones() {
  const capa = avisoPuesto();
  return capa ? `${capasDeAviso().map(({ id }) => id)}|${capa.id}|${animacionDe(capa)}|${Object.keys(SUCESOS).map((que) => seAvisa(capa, que))}` : "";
}

const htmlSuceso = (capa, que) => {
  const { nombre, icono: dibujo } = SUCESOS[que];
  const si = seAvisa(capa, que);
  return `
    <div class="ov-suceso ${si ? "" : "apagado"}" data-suceso="${que}">
      <button type="button" class="ov-tocar" data-hacer="anim-uno" title="${t("Reproducir")}" aria-label="${escaparHTML(`${t("Reproducir")}: ${t(nombre)}`)}" ${si ? "" : "disabled"}>${icono("reanudar")}</button>
      <span class="ov-suceso-nombre">${icono(dibujo)} ${escaparHTML(t(nombre))}</span>
      ${interruptor(si, `data-hacer="anim-suceso" aria-label="${escaparHTML(t(nombre))}"`)}
      ${si ? `<input type="text" maxlength="60" data-letrero="${que}" value="${escaparHTML(letreroDe(capa, que))}" aria-label="${escaparHTML(t("Qué dice"))}">` : ""}
    </div>`;
};

export function htmlAnimaciones() {
  const cabeza = `<h4>${icono("reanudar")} ${t("Animaciones")}</h4>`;
  const capas = capasDeAviso();
  const capa = avisoPuesto();
  if (!capa) {
    return `${cabeza}
      <div class="ov-anim-vacia">
        <canvas width="520" height="292" data-anim-muestra></canvas>
        <p>${t("Un cartel que salta solo en tu directo cuando pasa algo en la partida: cae un Pokémon, ganas una medalla, capturas uno nuevo...")}</p>
        <button type="button" class="boton-seccion" data-hacer="anim-poner">${icono("mas")} ${t("Ponerlo en mi overlay")}</button>
      </div>`;
  }
  return `${cabeza}
    <div class="ov-anim-tocar">
      <button type="button" class="boton-seccion" data-hacer="anim-todo">${icono("reanudar")} ${t("Reproducir")}</button>
      <button type="button" class="boton-gris" data-hacer="anim-obs" title="${t("Sale en tu OBS como si acabara de pasar")}">${icono("directo")} ${t("Probar en OBS")}</button>
    </div>
    ${capas.length > 1 ? `<div class="ov-partes" role="group" aria-label="${t("Avisos animados")}">${capas.map(({ id }, i) => `<button type="button" data-aviso="${escaparHTML(id)}" class="${id === capa.id ? "elegido" : ""}">${t("Aviso {n}", { n: i + 1 })}</button>`).join("")}</div>` : ""}
    <h5>${t("Cuándo salta")}</h5>
    <div class="ov-sucesos">${Object.keys(SUCESOS).map((que) => htmlSuceso(capa, que)).join("")}</div>
    <h5>${t("Cómo entra")}</h5>
    <div class="ov-minis dos">
      ${Object.entries(ANIMACIONES).map(([id, nombre]) => `<button type="button" class="ov-mini ov-anim ${id === animacionDe(capa) ? "elegido" : ""}" data-animacion="${id}"><canvas width="256" height="120"></canvas><span>${escaparHTML(t(nombre))}</span></button>`).join("")}
    </div>
    <div class="ov-suelto ov-anim-dura">
      <label class="ov-campo"><span class="ov-campo-nombre">${t("Cuánto se queda")}</span><span class="ov-deslizador"><input type="range" min="2" max="20" step="0.5" data-anim-dura value="${capa.segundos || 6}"><b>${segundosDe(capa)}</b></span></label>
    </div>
    <button type="button" class="boton-gris ov-anim-aspecto" data-hacer="anim-aspecto">${icono("paleta")} ${t("Cambiar su aspecto")}</button>
    <p class="ov-pista">${t("En el directo no se ve nada hasta que pasa algo en tu locke. Arrástralo en el lienzo para elegir dónde sale.")}</p>`;
}
const segundosDe = (capa) => `${String(capa.segundos || 6).replace(".", ",")} s`;

// Un instante de una animación en su dibujito: la capa de verdad, en pequeño, como si el dibujito fuera la pantalla
function pintarInstante(ctx, w, h, capa, animacion, suceso, ms) {
  const e = Math.min((w * 0.84) / capa.an, (h * 0.66) / capa.al);
  const [ancho, alto] = [w / e, h / e];
  const suya = { ...capa, id: "muestra", animacion, x: (ancho - capa.an) / 2, y: (alto - capa.al) / 2, giro: 0, oculta: false, recortada: false };
  const avisos = new Map([["muestra", { suceso, ms, dura: DURA_MUESTRA }]]);
  pintarOverlay(ctx, { ancho, alto, idioma, capas: [suya] }, datosActuales(), { avisos });
}

let moviendo = null; // el dibujito que se está moviendo
function mover(canvas, capa, animacion, suceso) {
  const turno = (moviendo = {});
  const desde = performance.now();
  const paso = (ahora) => {
    if (moviendo !== turno || !canvas.isConnected) return;
    const ms = (ahora - desde) % (DURA_MUESTRA + 260);
    pintarInstante(canvas.getContext("2d"), canvas.width, canvas.height, capa, animacion, suceso, ms < DURA_MUESTRA ? ms : DURA_MUESTRA - 1);
    requestAnimationFrame(paso);
  };
  requestAnimationFrame(paso);
}
function parar(canvas, pintarQuieto) {
  moviendo = null;
  miniatura(canvas, pintarQuieto);
}

export function dibujarAnimaciones(cuerpo) {
  moviendo = null;
  const puesta = avisoPuesto();
  const capa = puesta || vestir(capaNueva("aviso", 0, 0), temaDelOverlay());
  const [suceso] = sucesosDeMuestra(capa, datosActuales());
  if (!suceso) return;
  const muestra = cuerpo.querySelector("[data-anim-muestra]");
  if (muestra) mover(muestra, capa, "salto", suceso);
  for (const boton of cuerpo.querySelectorAll("[data-animacion]")) {
    const canvas = boton.querySelector("canvas");
    const { animacion } = boton.dataset;
    const quieto = (ctx, w, h) => pintarInstante(ctx, w, h, capa, animacion, suceso, A_MEDIAS[animacion]);
    miniatura(canvas, quieto);
    boton.addEventListener("pointerenter", () => mover(canvas, capa, animacion, suceso));
    boton.addEventListener("pointerleave", () => parar(canvas, quieto));
  }
}

// ---------- Lo que se toca ----------

async function enOBS(boton) {
  boton.disabled = true;
  try {
    // (con lo último ya guardado: OBS enseña lo que hay en la nube)
    await guardarPendiente();
    await probarEnOBS(abierto.id, [avisoPuesto()], datosActuales());
  } catch (error) {
    console.error(error);
    avisar(t("No se ha podido mandar a OBS."));
  } finally {
    setTimeout(() => (boton.disabled = false), 1500);
  }
}

// ir(pestaña, sección): cambiar de pestaña en el panel
export const accionesAnimaciones = (ir) => ({
  "anim-poner": () => {
    if (anadir("aviso", { en: sitioDeAviso(abierto.capas) })) reproducir();
  },
  "anim-todo": () => reproducir(),
  "anim-obs": enOBS,
  "anim-uno": (boton) => reproducir(boton.closest("[data-suceso]").dataset.suceso),
  "anim-suceso": (boton) => {
    const { suceso } = boton.closest("[data-suceso]").dataset;
    const capa = avisoPuesto();
    const si = !seAvisa(capa, suceso);
    cambiar(t(SUCESOS[suceso].nombre), () => (capa[SUCESOS[suceso].interruptor] = si));
    if (si) reproducir(suceso);
  },
  "anim-aspecto": () => {
    elegir([avisoPuesto().id]);
    ir("opciones", "caja");
  }
});

export function elegirAnimacion(animacion) {
  const capa = avisoPuesto();
  cambiar("Cómo entra", () => (capa.animacion = animacion));
  reproducir(seAvisa(capa, "muerte") ? "muerte" : "");
}

export function escribirAnimacion(el, final) {
  const capa = avisoPuesto();
  if (!capa) return;
  if (el.dataset.letrero) capa[SUCESOS[el.dataset.letrero].texto] = el.value;
  else {
    capa.segundos = Number(el.value);
    el.nextElementSibling.textContent = segundosDe(capa);
  }
  if (final) apuntar(el.dataset.letrero ? "Qué dice" : "Cuánto se queda");
  else enVivo();
}
