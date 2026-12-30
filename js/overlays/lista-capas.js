// ---------- Editor de overlays: las capas (a la derecha) ----------
//
// Dos pestañas, Capas e Historial. En la lista, la de arriba es la que va encima (al revés que en el
// overlay). Cada fila: el ojo, su miniatura, el nombre (doble clic: cambiarlo) y el candado; los grupos se
// pliegan. Clic elige; con Ctrl se suma o se quita, y con Mayús, hasta ahí. Se arrastran para ordenarlas (o
// para meterlas en un grupo). Arriba, el modo de fusión y la opacidad de lo elegido.

import {
  abierto, elegidas, pasos, paso, alCambiar, capaDe, capasElegidas, delGrupo, elegir, enVivo, apuntar, irAPaso, nombreDeCapa
} from "./estado.js";
import { MAX_CAPAS } from "./capas.js";
import { FUSIONES } from "./pintar.js";
import { trozos, llevarA, poner, alternarOculta, alternarBloqueo, alternarRecorte, renombrar, renombrarGrupo, agrupar, duplicar, borrar } from "./operaciones.js";
import { dibujoDe, resaltar, probarAvisos } from "./lienzo.js";
import { icono } from "../comun/iconos.js";
import { escaparHTML } from "../comun/utilidades.js";
import { t } from "../comun/idioma.js";

let raiz = null;
let lista = null;
let acciones = {};
let pestana = "capas";
let firmaPuesta = "";
const plegados = new Set();
let ancla = "";     // desde dónde cuenta Mayús
let escribiendo = ""; // la fila a la que se le cambia el nombre

// ---------- Las filas ----------

function filas() {
  const salida = [];
  for (const trozo of trozos().reverse()) {
    if (!trozo.grupo) {
      salida.push({ capa: trozo.capas[0] });
      continue;
    }
    salida.push({ grupo: trozo.grupo, capas: trozo.capas });
    if (!plegados.has(trozo.grupo)) for (const capa of trozo.capas.slice().reverse()) salida.push({ capa, dentro: true });
  }
  return salida;
}

const boton = (clase, id, dibujo, titulo, extra = "") => `<button type="button" class="${clase}" ${id} title="${escaparHTML(titulo)}" aria-label="${escaparHTML(titulo)}" ${extra}>${icono(dibujo)}</button>`;

function filaHTML({ capa, grupo, capas, dentro }) {
  if (grupo) {
    const ocultas = capas.every((una) => una.oculta);
    const quietas = capas.every((una) => una.bloqueada);
    const cerrado = plegados.has(grupo);
    return `
      <li class="ov-capa ov-capa-grupo ${ocultas ? "oculta" : ""} ${capas.every((una) => elegidas.includes(una.id)) ? "elegida" : ""}" data-grupo="${escaparHTML(grupo)}" draggable="true">
        ${boton("ov-ver", "", ocultas ? "ojoTachado" : "ojo", ocultas ? t("Enseñar") : t("Ocultar"))}
        ${boton(`ov-plegar ${cerrado ? "cerrado" : ""}`, "", "abajo", cerrado ? t("Desplegar") : t("Plegar"))}
        ${icono("carpeta")}
        <span class="ov-capa-nombre">${escaparHTML(capas[0].nombreGrupo || t("Grupo"))}</span>
        ${boton(`ov-candado ${quietas ? "puesto" : ""}`, "", quietas ? "candado" : "candadoAbierto", quietas ? t("overlay|Desbloquear") : t("overlay|Bloquear"))}
      </li>`;
  }
  return `
    <li class="ov-capa ${elegidas.includes(capa.id) ? "elegida" : ""} ${capa.oculta ? "oculta" : ""} ${dentro ? "dentro" : ""} ${capa.recortada ? "recortada" : ""}" data-capa="${escaparHTML(capa.id)}" draggable="true">
      ${boton("ov-ver", "", capa.oculta ? "ojoTachado" : "ojo", capa.oculta ? t("Enseñar") : t("Ocultar"))}
      ${capa.recortada ? `<i class="ov-recorte" title="${t("Recortada a la capa de debajo")}"></i>` : ""}
      <canvas width="80" height="52"></canvas>
      <span class="ov-capa-nombre">${escaparHTML(nombreDeCapa(capa))}</span>
      ${capa.tipo === "aviso" ? boton("ov-tocar", "", "reanudar", t("Reproducir")) : ""}
      ${boton(`ov-candado ${capa.bloqueada ? "puesto" : ""}`, "", capa.bloqueada ? "candado" : "candadoAbierto", capa.bloqueada ? t("overlay|Desbloquear") : t("overlay|Bloquear"))}
    </li>`;
}

const clave = () => filas().map(({ capa, grupo, capas }) => (grupo
  ? `g${grupo}${plegados.has(grupo) ? 1 : 0}${capas[0].nombreGrupo}${capas.map((una) => `${una.oculta ? 1 : 0}${una.bloqueada ? 1 : 0}`)}`
  : `${capa.id}${nombreDeCapa(capa)}${capa.oculta ? 1 : 0}${capa.bloqueada ? 1 : 0}${capa.recortada ? 1 : 0}${capa.grupo || ""}`)).join("|");

function pintarLista() {
  if (escribiendo) return;
  const ahora = clave();
  if (ahora !== firmaPuesta) {
    firmaPuesta = ahora;
    lista.innerHTML = filas().map(filaHTML).join("");
    dibujitos();
  }
  for (const fila of lista.children) {
    const suyas = fila.dataset.grupo ? delGrupo(fila.dataset.grupo) : [capaDe(fila.dataset.capa)];
    fila.classList.toggle("elegida", suyas.length > 0 && suyas.every((capa) => capa && elegidas.includes(capa.id)));
  }
  raiz.querySelector(".ov-cuantas").textContent = `${abierto.capas.length}/${MAX_CAPAS}`;
}

// La miniatura de cada capa: el dibujo que ya ha hecho el lienzo
const puestos = new WeakMap();
function dibujitos() {
  for (const canvas of lista.querySelectorAll("canvas")) {
    const capa = capaDe(canvas.parentElement.dataset.capa);
    const dibujo = capa && dibujoDe(capa.id);
    if (!dibujo || puestos.get(canvas) === dibujo) continue;
    puestos.set(canvas, dibujo);
    const ctx = canvas.getContext("2d");
    const e = dibujo.lienzo.width / (capa.an + dibujo.aire * 2);
    const margen = Math.min(dibujo.aire, Math.min(capa.an, capa.al) * 0.1);
    const [w, h] = [capa.an + margen * 2, capa.al + margen * 2];
    const f = Math.min(canvas.width / w, canvas.height / h);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(dibujo.lienzo, (dibujo.aire - margen) * e, (dibujo.aire - margen) * e, w * e, h * e, (canvas.width - w * f) / 2, (canvas.height - h * f) / 2, w * f, h * f);
  }
}

// ---------- Fusión y opacidad ----------

function pintarMezcla() {
  const capas = capasElegidas();
  const [capa] = capas;
  const caja = raiz.querySelector(".ov-mezcla");
  caja.classList.toggle("apagada", !capa);
  for (const el of caja.querySelectorAll("select, input")) el.disabled = !capa;
  caja.querySelector("select").value = (capa && capa.fusion) || "";
  const n = Math.round(((capa ? capa.opacidad : 1) ?? 1) * 100);
  for (const entrada of caja.querySelectorAll("input")) if (entrada !== document.activeElement || entrada.type === "range") entrada.value = n;
  for (const accion of raiz.querySelectorAll(".ov-pie-capas [data-hacer]")) accion.disabled = !capa && accion.dataset.hacer !== "nueva";
  raiz.querySelector('[data-hacer="agrupar"]').disabled = capas.length < 2;
}

// ---------- Historial ----------

function pintarHistorial() {
  const caja = raiz.querySelector(".ov-historial");
  caja.innerHTML = pasos.map(({ nombre }, i) => `<li><button type="button" data-paso="${i}" class="${i === paso ? "elegido" : i > paso ? "despues" : ""}">${escaparHTML(t(nombre.trim()))}</button></li>`).join("");
  const aqui = caja.querySelector(".elegido");
  if (aqui) aqui.scrollIntoView({ block: "nearest" });
}

function pintar() {
  raiz.dataset.pestana = pestana;
  for (const cada of raiz.querySelectorAll("[data-pestana]")) cada.classList.toggle("elegido", cada.dataset.pestana === pestana);
  if (pestana === "historial") pintarHistorial();
  else {
    pintarLista();
    pintarMezcla();
  }
}

alCambiar((que) => {
  if (!raiz || !abierto) return;
  if (que.has("capas") || que.has("seleccion") || que.has("historial") || que.has("panel")) pintar();
  if (que.has("pintado") && pestana === "capas") dibujitos();
  if (que.has("seleccion") && pestana === "capas") {
    const fila = lista.querySelector(".elegida");
    if (fila && !lista.matches(":hover")) fila.scrollIntoView({ block: "nearest" });
  }
});

// ---------- Montar ----------

// hacer: { menu(evento), nueva(), opciones() }
export function montarCapas(el, hacer) {
  raiz = el;
  acciones = hacer;
  firmaPuesta = "";
  escribiendo = "";
  raiz.innerHTML = `
    <div class="ov-pestanas"><button type="button" data-pestana="capas">${icono("capas")}<span>${t("Capas")}</span><small class="ov-cuantas"></small></button><button type="button" data-pestana="historial">${icono("historial")}<span>${t("Historial")}</span></button></div>
    <div class="ov-mezcla">
      <select aria-label="${t("Fusión")}" title="${t("Fusión")}">${Object.entries(FUSIONES).map(([id, [nombre]]) => `<option value="${id}">${escaparHTML(t(nombre))}</option>`).join("")}</select>
      <label title="${t("Opacidad")}"><input type="range" min="0" max="100" aria-label="${t("Opacidad")}"><input type="number" min="0" max="100" aria-label="${t("Opacidad")}"><i>%</i></label>
    </div>
    <ul class="ov-capas ventana-desliza"></ul>
    <ol class="ov-historial ventana-desliza"></ol>
    <div class="ov-pie-capas">
      ${boton("", 'data-hacer="recorte"', "mascara", t("Máscara de recorte"))}
      ${boton("", 'data-hacer="agrupar"', "carpetaMas", `${t("Agrupar")} (Ctrl+G)`)}
      ${boton("", 'data-hacer="efectos"', "varita", t("Efectos"))}
      ${boton("", 'data-hacer="duplicar"', "copiar", `${t("Duplicar")} (Ctrl+D)`)}
      ${boton("", 'data-hacer="nueva"', "mas", t("Añadir"))}
      ${boton("", 'data-hacer="borrar"', "papelera", `${t("Borrar")} (${t("Supr")})`)}
    </div>`;
  lista = raiz.querySelector(".ov-capas");
  activar();
  pintar();
}

const HACER = {
  recorte: alternarRecorte, agrupar, duplicar: () => duplicar(), borrar,
  nueva: () => acciones.nueva(), efectos: () => acciones.opciones("efectos")
};

const idsDe = (fila) => (fila.dataset.grupo ? delGrupo(fila.dataset.grupo).map((capa) => capa.id) : [fila.dataset.capa]);

function elegirFila(fila, e) {
  const ids = idsDe(fila);
  if (e.ctrlKey || e.metaKey) elegir(ids.every((id) => elegidas.includes(id)) ? elegidas.filter((id) => !ids.includes(id)) : [...elegidas, ...ids]);
  else if (e.shiftKey && ancla) {
    const todas = [...lista.children];
    const desde = todas.findIndex((otra) => idsDe(otra).includes(ancla));
    const hasta = todas.indexOf(fila);
    if (desde >= 0) elegir(todas.slice(Math.min(desde, hasta), Math.max(desde, hasta) + 1).flatMap(idsDe));
    return;
  } else elegir(ids);
  ancla = ids[0];
}

function escribirNombre(fila) {
  const nombre = fila.querySelector(".ov-capa-nombre");
  const entrada = document.createElement("input");
  entrada.type = "text";
  entrada.maxLength = 60;
  entrada.value = nombre.textContent;
  entrada.className = "ov-capa-entrada";
  escribiendo = fila.dataset.grupo || fila.dataset.capa;
  fila.draggable = false;
  nombre.replaceWith(entrada);
  entrada.focus();
  entrada.select();
  let hecho = false;
  const acabar = (vale) => {
    if (hecho) return;
    hecho = true;
    const cual = escribiendo;
    escribiendo = "";
    firmaPuesta = "";
    if (vale && fila.dataset.grupo) renombrarGrupo(cual, entrada.value);
    else if (vale) renombrar(cual, entrada.value);
    pintar();
  };
  entrada.addEventListener("blur", () => acabar(true));
  entrada.addEventListener("keydown", (e) => {
    e.stopPropagation();
    if (e.key === "Enter") acabar(true);
    if (e.key === "Escape") acabar(false);
  });
}

function activar() {
  raiz.onclick = (e) => {
    const pulsado = e.target.closest("button");
    if (pulsado && pulsado.dataset.pestana) {
      pestana = pulsado.dataset.pestana;
      pintar();
      return;
    }
    if (pulsado && pulsado.dataset.paso) return void irAPaso(Number(pulsado.dataset.paso));
    if (pulsado && pulsado.dataset.hacer) return void HACER[pulsado.dataset.hacer]();
    const fila = e.target.closest(".ov-capa");
    if (!fila || e.target.closest("input")) return;
    if (!pulsado) elegirFila(fila, e);
    else if (pulsado.classList.contains("ov-ver")) alternarOculta(idsDe(fila));
    else if (pulsado.classList.contains("ov-candado")) alternarBloqueo(idsDe(fila));
    else if (pulsado.classList.contains("ov-tocar")) probarAvisos([capaDe(fila.dataset.capa)]);
    else if (pulsado.classList.contains("ov-plegar")) {
      if (!plegados.delete(fila.dataset.grupo)) plegados.add(fila.dataset.grupo);
      pintarLista();
    }
  };
  raiz.ondblclick = (e) => {
    const fila = e.target.closest(".ov-capa");
    if (!fila || e.target.closest("button, input")) return;
    if (e.target.closest(".ov-capa-nombre")) escribirNombre(fila);
    else acciones.opciones("");
  };
  raiz.oncontextmenu = (e) => {
    const fila = e.target.closest(".ov-capa");
    if (!fila || e.target.closest("input")) return;
    e.preventDefault();
    if (!idsDe(fila).every((id) => elegidas.includes(id))) elegir(idsDe(fila));
    acciones.menu(e);
  };
  // Al pasar por una fila, se marca en el lienzo
  lista.onmouseover = (e) => {
    const fila = e.target.closest(".ov-capa");
    resaltar(fila ? idsDe(fila) : []);
  };
  lista.onmouseleave = () => resaltar([]);

  const mezcla = raiz.querySelector(".ov-mezcla");
  mezcla.addEventListener("input", (e) => {
    if (e.target.matches("select") || e.target.value === "") return;
    const n = Math.max(0, Math.min(100, Number(e.target.value))) / 100;
    for (const capa of capasElegidas()) capa.opacidad = n;
    for (const otra of mezcla.querySelectorAll("input")) if (otra !== e.target) otra.value = Math.round(n * 100);
    enVivo();
  });
  mezcla.addEventListener("change", (e) => {
    if (e.target.matches("select")) poner("Fusión", elegidas, { fusion: e.target.value });
    else apuntar("Opacidad");
  });

  arrastrarFilas();
}

// ---------- Ordenarlas arrastrando ----------

function arrastrarFilas() {
  let mueve = [];
  let destino = null; // { fila, como: "encima" | "debajo" | "dentro" }
  const limpiar = () => {
    for (const fila of lista.querySelectorAll(".soltar-encima, .soltar-debajo, .soltar-dentro, .arrastrando")) fila.classList.remove("soltar-encima", "soltar-debajo", "soltar-dentro", "arrastrando");
  };
  lista.addEventListener("dragstart", (e) => {
    const fila = e.target.closest(".ov-capa");
    if (!fila) return;
    // Las elegidas, todas a la vez; una sin elegir, ella sola
    const ids = idsDe(fila);
    mueve = ids.every((id) => elegidas.includes(id)) ? [...elegidas] : ids;
    if (mueve === ids) elegir(ids);
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", mueve.join());
    requestAnimationFrame(() => {
      for (const otra of lista.children) otra.classList.toggle("arrastrando", idsDe(otra).every((id) => mueve.includes(id)));
    });
  });
  lista.addEventListener("dragover", (e) => {
    if (!mueve.length) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    const fila = e.target.closest(".ov-capa") || lista.lastElementChild;
    const r = fila.getBoundingClientRect();
    const mitad = e.clientY < r.top + r.height / 2 ? "encima" : "debajo";
    const como = fila.dataset.grupo && mitad === "debajo" ? "dentro" : mitad;
    destino = idsDe(fila).every((id) => mueve.includes(id)) ? null : { fila, como };
    for (const otra of lista.children) for (const cual of ["encima", "debajo", "dentro"]) otra.classList.toggle(`soltar-${cual}`, Boolean(destino) && otra === fila && como === cual);
  });
  lista.addEventListener("drop", (e) => {
    e.preventDefault();
    const a = destino;
    const ids = mueve;
    mueve = [];
    destino = null;
    limpiar();
    if (!a) return;
    const { fila, como } = a;
    if (fila.dataset.grupo) {
      // Encima del grupo, por fuera; en su mitad de abajo, dentro (el primero)
      const suyas = delGrupo(fila.dataset.grupo).filter((capa) => !ids.includes(capa.id));
      if (suyas.length) llevarA(ids, suyas[suyas.length - 1].id, true, como === "dentro" ? fila.dataset.grupo : "");
      return;
    }
    const capa = capaDe(fila.dataset.capa);
    if (capa) llevarA(ids, capa.id, como === "encima", capa.grupo || "");
  });
  lista.addEventListener("dragend", () => {
    mueve = [];
    destino = null;
    limpiar();
  });
}
