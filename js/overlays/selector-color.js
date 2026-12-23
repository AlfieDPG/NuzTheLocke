// ---------- Editor de overlays: elegir un color ----------
//
// Una ventanita como la de los programas de dibujo: el cuadro (saturación y brillo), la barra del tono, el
// código, el cuentagotas y, a mano, los colores que ya usa el overlay, los de su tema y los últimos.
//
//   abrirColor(ancla, { valor, vacio, nada, alCambiar(color, final), alCuentagotas })
//
// alCambiar llega muchas veces mientras se arrastra (final: false) y una al soltar (final: true).
// vacio: el nombre de «sin color» (Ninguno, Automático...), si se puede quitar. nada: si puede ser transparente.

import { abrirFlotante } from "./flotante.js";
import { abierto, temaDelOverlay } from "./estado.js";
import { TEMAS } from "./temas.js";
import { rgb, NADA, esNada } from "./colores.js";
import { icono } from "../comun/iconos.js";
import { escaparHTML } from "../comun/utilidades.js";
import { t } from "../comun/idioma.js";

const ES_COLOR = /^#[0-9a-f]{6}$/i;

function aHSV(color) {
  const [r, g, b] = rgb(color).map((n) => n / 255);
  const max = Math.max(r, g, b);
  const d = max - Math.min(r, g, b);
  let h = 0;
  if (d) h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: (h * 60 + 360) % 360, s: max ? d / max : 0, v: max };
}

function deHSV({ h, s, v }) {
  const f = (n) => {
    const k = (n + h / 60) % 6;
    return Math.round((v - v * s * Math.max(0, Math.min(k, 4 - k, 1))) * 255).toString(16).padStart(2, "0");
  };
  return `#${f(5)}${f(3)}${f(1)}`;
}

// ---------- Los que hay a mano ----------

const recientes = [];
export function apuntarColor(color) {
  if (!ES_COLOR.test(color)) return;
  const i = recientes.indexOf(color.toLowerCase());
  if (i >= 0) recientes.splice(i, 1);
  recientes.unshift(color.toLowerCase());
  recientes.length = Math.min(recientes.length, 9);
}

// Todos los colores de un objeto (un tema o las capas), de más a menos usados
function coloresDe(cosa) {
  const cuenta = new Map();
  const mirar = (valor) => {
    if (typeof valor === "string") {
      if (ES_COLOR.test(valor)) cuenta.set(valor.toLowerCase(), (cuenta.get(valor.toLowerCase()) || 0) + 1);
    } else if (valor && typeof valor === "object") Object.values(valor).forEach(mirar);
  };
  mirar(cosa);
  return [...cuenta.keys()].sort((uno, otro) => cuenta.get(otro) - cuenta.get(uno));
}

const fila = (titulo, colores, valor) => (colores.length
  ? `<h6>${escaparHTML(titulo)}</h6><div class="ov-muestras">${colores.map((color) => `<button type="button" data-color="${color}" class="${color === String(valor).toLowerCase() ? "elegido" : ""}" style="--c: ${color}" title="${color.toUpperCase()}" aria-label="${color}"></button>`).join("")}</div>`
  : "");

export function abrirColor(ancla, { valor = "", vacio = "", nada = false, alCambiar, alCuentagotas = null, lado = "derecha" }) {
  let hsv = aHSV(ES_COLOR.test(valor) ? valor : "#ffffff");
  let puesto = valor;
  const caja = abrirFlotante(ancla, {
    clase: "ov-selector-color", lado,
    alCerrar: () => apuntarColor(puesto),
    html: `
      <div class="ov-cuadro" tabindex="0" role="slider" aria-label="${t("Saturación y brillo")}"><i></i></div>
      <input type="range" class="ov-tono" min="0" max="360" step="1" value="${Math.round(hsv.h)}" aria-label="${t("Tono")}">
      <div class="ov-codigo">
        <span class="ov-muestra-grande ${esNada(valor) ? "nada" : ""}"></span>
        <input type="text" maxlength="7" spellcheck="false" aria-label="${t("Código del color")}">
        <button type="button" class="ov-boton-icono" data-gotas title="${t("Cuentagotas")}" aria-label="${t("Cuentagotas")}">${icono("cuentagotas")}</button>
      </div>
      ${vacio || nada ? `<div class="ov-sin-elegir">
        ${nada ? `<button type="button" class="boton-gris ov-color-nada"><i class="ov-cuadritos"></i> ${t("Transparente")}</button>` : ""}
        ${vacio ? `<button type="button" class="boton-gris ov-color-vacio">${escaparHTML(vacio)}</button>` : ""}
      </div>` : ""}
      ${fila(t("Los de este overlay"), coloresDe(abierto.capas.map(({ src, fondoSrc, trazos, ...capa }) => capa)).slice(0, 18), valor)}
      ${fila(t("Los del tema"), coloresDe(TEMAS[temaDelOverlay()] || {}).slice(0, 18), valor)}
      ${fila(t("Últimos"), recientes, valor)}`
  });
  if (!caja) return;
  const cuadro = caja.querySelector(".ov-cuadro");
  const punto = cuadro.querySelector("i");
  const tono = caja.querySelector(".ov-tono");
  const codigo = caja.querySelector(".ov-codigo input");
  const muestra = caja.querySelector(".ov-muestra-grande");

  const pintar = () => {
    const color = deHSV(hsv);
    const hay = Boolean(puesto) && !esNada(puesto);
    if (hay) muestra.classList.remove("nada");
    cuadro.style.setProperty("--tono", hsv.h);
    punto.style.left = `${hsv.s * 100}%`;
    punto.style.top = `${(1 - hsv.v) * 100}%`;
    punto.style.background = color;
    if (hay) muestra.style.setProperty("--c", color);
    if (document.activeElement !== codigo) codigo.value = hay ? color.toUpperCase() : "";
  };
  const mandar = (final) => {
    puesto = deHSV(hsv);
    pintar();
    alCambiar(puesto, final);
  };
  const ponerColor = (color) => {
    hsv = aHSV(color);
    tono.value = Math.round(hsv.h);
    mandar(true);
  };
  pintar();

  const enCuadro = (e) => {
    const r = cuadro.getBoundingClientRect();
    hsv = { ...hsv, s: Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)), v: Math.max(0, Math.min(1, 1 - (e.clientY - r.top) / r.height)) };
  };
  cuadro.addEventListener("pointerdown", (e) => {
    cuadro.setPointerCapture(e.pointerId);
    enCuadro(e);
    mandar(false);
  });
  cuadro.addEventListener("pointermove", (e) => {
    if (!cuadro.hasPointerCapture(e.pointerId)) return;
    enCuadro(e);
    mandar(false);
  });
  cuadro.addEventListener("pointerup", () => mandar(true));
  cuadro.addEventListener("keydown", (e) => {
    const [ds, dv] = { ArrowLeft: [-0.02, 0], ArrowRight: [0.02, 0], ArrowUp: [0, 0.02], ArrowDown: [0, -0.02] }[e.key] || [];
    if (ds === undefined) return;
    e.preventDefault();
    e.stopPropagation();
    hsv = { ...hsv, s: Math.max(0, Math.min(1, hsv.s + ds)), v: Math.max(0, Math.min(1, hsv.v + dv)) };
    mandar(true);
  });
  tono.addEventListener("input", () => {
    hsv = { ...hsv, h: Number(tono.value) % 360 };
    mandar(false);
  });
  tono.addEventListener("change", () => mandar(true));
  codigo.addEventListener("input", () => {
    const escrito = codigo.value.trim().replace(/^#?/, "#");
    const entero = /^#[0-9a-f]{3}$/i.test(escrito) ? escrito.replace(/[0-9a-f]/gi, "$&$&") : escrito;
    if (ES_COLOR.test(entero)) ponerColor(entero.toLowerCase());
  });
  caja.addEventListener("click", async (e) => {
    const boton = e.target.closest("button");
    if (!boton) return;
    if (boton.dataset.color) {
      ponerColor(boton.dataset.color);
      for (const otro of caja.querySelectorAll(".ov-muestras .elegido")) otro.classList.remove("elegido");
      boton.classList.add("elegido");
    } else if (boton.matches(".ov-color-vacio, .ov-color-nada")) {
      puesto = boton.classList.contains("ov-color-nada") ? NADA : "";
      alCambiar(puesto, true);
      codigo.value = "";
      muestra.style.removeProperty("--c");
      muestra.classList.toggle("nada", esNada(puesto));
    } else if ("gotas" in boton.dataset) {
      // El del navegador coge colores de toda la pantalla; si no lo hay, el del lienzo
      if (window.EyeDropper) {
        try {
          const { sRGBHex } = await new window.EyeDropper().open();
          ponerColor(sRGBHex.toLowerCase());
        } catch (error) {
          // se ha cancelado
        }
      } else if (alCuentagotas) alCuentagotas((color) => alCambiar(color, true));
    }
  });
}
