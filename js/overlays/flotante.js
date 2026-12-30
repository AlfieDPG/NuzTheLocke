// ---------- Editor de overlays: ventanitas flotantes, galerías y miniaturas ----------
//
//   abrirFlotante(ancla, { clase, html, ... })   una ventanita pegada a un botón (o a un punto { x, y });
//                                                se cierra al pulsar fuera, con Esc o al elegir
//   abrirGaleria(ancla, { grupos, elegido, alElegir })   una rejilla de dibujos para elegir uno
//   abrirMenu(ancla, opciones)                    un menú (el del botón derecho, el de «Vista»...)
//   miniatura(canvas, pintar)                     pinta un dibujito cuando se ve, y otra vez si le
//                                                faltaba alguna imagen o letra
//
// Van en la capa de arriba del navegador (popover), dentro del editor: así heredan sus colores y no las
// tapa ni las corta nada.

import { alLlegarImagen, imagenesEchadasEnFalta } from "./imagenes.js";
import { alLlegarFuente } from "./fuentes.js";
import { pintarOverlay } from "./pintar.js";
import { icono } from "../comun/iconos.js";
import { escaparHTML } from "../comun/utilidades.js";
import { idioma, t } from "../comun/idioma.js";

// ---------- Ventanitas ----------

let actual = null; // { caja, ancla, alCerrar }

export const hayFlotante = () => Boolean(actual);

export function cerrarFlotante() {
  if (!actual) return;
  const { caja, alCerrar } = actual;
  actual = null;
  caja.remove();
  if (alCerrar) alCerrar();
}

// Al lado de su botón, donde quepa entera
function colocar(caja, ancla, lado) {
  const r = ancla.getBoundingClientRect ? ancla.getBoundingClientRect() : { left: ancla.x, right: ancla.x, top: ancla.y, bottom: ancla.y, width: 0, height: 0 };
  const { offsetWidth: w, offsetHeight: h } = caja;
  const margen = 8;
  let x = r.left;
  let y = r.bottom + (r.height ? 6 : 0);
  if (lado === "derecha") [x, y] = [r.right + 8, r.top];
  if (lado === "izquierda") [x, y] = [r.left - w - 8, r.top];
  if (lado === "derecha" && x + w > innerWidth - margen) x = r.left - w - 8;
  if (lado === "izquierda" && x < margen) x = r.right + 8;
  if (!lado && y + h > innerHeight - margen && r.top - h - 6 > margen) y = r.top - h - 6;
  caja.style.left = `${Math.round(Math.max(margen, Math.min(x, innerWidth - w - margen)))}px`;
  caja.style.top = `${Math.round(Math.max(margen, Math.min(y, innerHeight - h - margen)))}px`;
}

export function abrirFlotante(ancla, { clase = "", html = "", lado = "", alCerrar = null } = {}) {
  // Volver a pulsar el mismo botón la cierra
  const misma = actual && actual.ancla === ancla;
  cerrarFlotante();
  if (misma) return null;
  const raiz = document.querySelector("#vista-overlays .ov-editor");
  const caja = document.createElement("div");
  caja.className = `ov-flotante ${clase}`;
  caja.innerHTML = html;
  if ("popover" in caja) caja.popover = "manual";
  raiz.append(caja);
  if (caja.showPopover) caja.showPopover();
  colocar(caja, ancla, lado);
  actual = { caja, ancla, alCerrar };
  return caja;
}

export function recolocarFlotante(lado = "") {
  if (actual) colocar(actual.caja, actual.ancla, lado);
}

document.addEventListener("pointerdown", (e) => {
  if (!actual || actual.caja.contains(e.target)) return;
  // (el botón que la abrió ya decide en su clic)
  if (actual.ancla.contains && actual.ancla.contains(e.target)) return;
  cerrarFlotante();
}, true);
document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape" || !actual) return;
  e.preventDefault();
  e.stopPropagation();
  cerrarFlotante();
}, true);
window.addEventListener("resize", cerrarFlotante);

// ---------- Menús ----------

// opciones: [{ texto, icono, atajo, hacer, no (apagada), marcada, peligro }] o null (una raya)
export function abrirMenu(ancla, opciones, lado = "") {
  const lista = opciones.filter((opcion, i, todas) => opcion !== null || (i > 0 && i < todas.length - 1 && todas[i - 1] !== null));
  const caja = abrirFlotante(ancla, {
    clase: "ov-menu", lado,
    html: lista.map((opcion, i) => (opcion === null
      ? "<hr>"
      : `<button type="button" data-i="${i}" class="${opcion.peligro ? "peligro" : ""}" ${opcion.no ? "disabled" : ""}>
          ${opcion.marcada === undefined ? icono(opcion.icono || "") : `<i class="ov-marca ${opcion.marcada ? "si" : ""}">${opcion.marcada ? icono("visto") : ""}</i>`}
          <span>${escaparHTML(opcion.texto)}</span>${opcion.atajo ? `<kbd>${escaparHTML(opcion.atajo)}</kbd>` : ""}
        </button>`)).join("")
  });
  if (!caja) return;
  caja.addEventListener("click", (e) => {
    const boton = e.target.closest("button[data-i]");
    if (!boton) return;
    cerrarFlotante();
    lista[Number(boton.dataset.i)].hacer();
  });
  caja.addEventListener("contextmenu", (e) => e.preventDefault());
}

// ---------- Miniaturas ----------

const queHacer = new Map();  // canvas -> pintar(ctx, ancho, alto)
const incompletas = new Set(); // las que se pintaron sin alguna imagen
const cola = new Set();
let trabajando = false;

function pintarUna(canvas) {
  const pintar = queHacer.get(canvas);
  if (!pintar) return;
  if (!canvas.isConnected) {
    queHacer.delete(canvas);
    incompletas.delete(canvas);
    return;
  }
  const antes = imagenesEchadasEnFalta();
  const ctx = canvas.getContext("2d");
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  try {
    pintar(ctx, canvas.width, canvas.height);
  } catch (error) {
    console.error("No se ha podido pintar una miniatura", error);
  }
  if (imagenesEchadasEnFalta() !== antes) incompletas.add(canvas);
  else incompletas.delete(canvas);
}

// De poco en poco, para no parar el editor
function trabajar() {
  const hasta = performance.now() + 10;
  for (const canvas of cola) {
    cola.delete(canvas);
    pintarUna(canvas);
    if (performance.now() > hasta) break;
  }
  if (cola.size) requestAnimationFrame(trabajar);
  else trabajando = false;
}

function encolar(canvas) {
  cola.add(canvas);
  if (trabajando) return;
  trabajando = true;
  requestAnimationFrame(trabajar);
}

const vigia = typeof IntersectionObserver === "undefined" ? null : new IntersectionObserver((entradas) => {
  for (const entrada of entradas) {
    if (!entrada.isIntersecting) continue;
    vigia.unobserve(entrada.target);
    encolar(entrada.target);
  }
}, { rootMargin: "120px" });

export function miniatura(canvas, pintar) {
  if (!canvas) return;
  queHacer.set(canvas, pintar);
  if (vigia) vigia.observe(canvas);
  else encolar(canvas);
}

let aviso = null;
const otraVez = () => {
  if (aviso || !incompletas.size) return;
  aviso = setTimeout(() => {
    aviso = null;
    for (const canvas of incompletas) encolar(canvas);
  }, 120);
};
alLlegarImagen(otraVez);
alLlegarFuente(() => {
  // Una letra que llega cambia las que ya estaban pintadas con la de respaldo
  for (const canvas of queHacer.keys()) if (canvas.isConnected && canvas.dataset.letra) incompletas.add(canvas);
  otraVez();
});

// Una capa sola en su dibujito. Las muy anchas o muy altas (una tira de seis Pokémon) no salen enteras: se ve
// el principio, a un tamaño que se entienda
export function pintarCapaSola(ctx, w, h, capa, datos) {
  const aire = Math.min(capa.an, capa.al) * 0.07;
  const forma = w / h;
  const entera = Math.max(capa.an + aire * 2, (capa.al + aire * 2) * forma);
  const lados = (capa.an + aire * 2) / (capa.al + aire * 2) / forma;
  const trozo = lados >= 1 ? (capa.al + aire * 2) * forma : capa.an + aire * 2; // lo que se ve si llena el dibujito
  const ancho = ["texto", "vidas", "dato"].includes(capa.tipo) || Math.max(lados, 1 / lados) <= 2.6 ? entera : trozo * 1.45;
  const alto = ancho / forma;
  const x = capa.an + aire * 2 > ancho ? aire : (ancho - capa.an) / 2;
  const y = capa.al + aire * 2 > alto ? aire : (alto - capa.al) / 2;
  const sola = { ...capa, x, y, giro: 0, opacidad: 1, oculta: false, recortada: false, fusion: "" };
  pintarOverlay(ctx, { ancho, alto, capas: [sola], idioma }, datos, { muestras: true });
}
export function pintarEntero(ctx, w, h, overlay, datos) {
  const e = Math.min(w / overlay.ancho, h / overlay.alto);
  const lienzo = document.createElement("canvas");
  lienzo.width = Math.max(1, Math.round(overlay.ancho * e));
  lienzo.height = Math.max(1, Math.round(overlay.alto * e));
  pintarOverlay(lienzo.getContext("2d"), { ...overlay, idioma }, datos, { muestras: true, sinAvisos: true });
  ctx.drawImage(lienzo, (w - lienzo.width) / 2, (h - lienzo.height) / 2);
}

// ---------- Galerías ----------

// grupos: [{ nombre, opciones: [{ id, nombre, pintar(ctx, w, h) }] }]; ancho y alto, los del dibujito
export function abrirGaleria(ancla, { grupos, elegido = "", alElegir, columnas = 5, ancho = 96, alto = 64, lado = "derecha", clase = "" }) {
  const caja = abrirFlotante(ancla, {
    clase: `ov-galeria ${clase}`, lado,
    html: grupos.map((grupo, g) => `
      ${grupo.nombre ? `<h6>${escaparHTML(t(grupo.nombre))}</h6>` : ""}
      <div class="ov-galeria-rejilla" style="--columnas: ${columnas}">
        ${grupo.opciones.map((opcion, i) => `
          <button type="button" data-g="${g}" data-i="${i}" class="${opcion.id === elegido ? "elegido" : ""}" title="${escaparHTML(t(opcion.nombre))}">
            <canvas width="${ancho}" height="${alto}" data-letra="1"></canvas><span>${escaparHTML(t(opcion.nombre))}</span>
          </button>`).join("")}
      </div>`).join("")
  });
  if (!caja) return;
  for (const boton of caja.querySelectorAll("button[data-g]")) miniatura(boton.querySelector("canvas"), grupos[boton.dataset.g].opciones[boton.dataset.i].pintar);
  const puesto = caja.querySelector(".elegido");
  if (puesto) puesto.scrollIntoView({ block: "center" });
  caja.addEventListener("click", (e) => {
    const boton = e.target.closest("button[data-g]");
    if (!boton) return;
    for (const otro of caja.querySelectorAll(".elegido")) otro.classList.remove("elegido");
    boton.classList.add("elegido");
    alElegir(grupos[boton.dataset.g].opciones[boton.dataset.i].id);
  });
}
