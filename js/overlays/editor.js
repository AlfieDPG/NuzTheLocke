// ---------- Editor de overlays: la mesa de trabajo ----------
//
// Junta las piezas, como en un programa de dibujo:
//
//   arriba      volver, nombre, locke, deshacer y rehacer, Vista, PNG y OBS
//   izquierda   las herramientas y el panel (./panel.js: añadir, opciones, temas, diseños)
//   en medio    lo de la herramienta o de lo elegido, el lienzo (./lienzo.js) y, debajo, el zoom
//   derecha     las capas y el historial (./lista-capas.js)
//
// Aquí van también los atajos del teclado, el menú del botón derecho, pegar y soltar imágenes y el PNG.

import {
  abierto, elegidas, pasos, paso, guardado, alCambiar, avisa, abrir, cerrar, capasElegidas, capaElegida, piezaElegida, elegirPieza, sePuedeTocar, elegir, apuntar, deshacer, rehacer, guardarPendiente, programarGuardado,
  olvidarDatos, datosActuales, nombreDeCapa
} from "./estado.js";
import {
  libres, duplicar, borrar, borrarLoElegido, copiar, pegar, hayCopiadas, copiarEstilo, pegarEstilo, hayEstilo, ordenar, agrupar, desagrupar, alinear, repartir, voltear, llenarLienzo, mover, poner, alternarOculta, alternarBloqueo,
  alternarRecorte, sePuedeSeparar, separar
} from "./operaciones.js";
import { FORMAS } from "./formas.js";
import { overlayEnPNG } from "./pintar.js";
import {
  montarLienzo, soltarLienzo, vista, herramienta, ajustesVista, util, encajar, ponerZoom, escalonZoom, cambiarVista, cambiarUtil, ponerHerramienta, cogerColor, puntoDe, capaEn, conSuGrupo, cancelarGesto, teclaEspacio,
  sePuedeEncuadrar, empezarEncuadre, acabarEncuadre, encuadrando, siguienteEncuadre, infoEncuadre, ponerAjuste, quitarEncuadre, quitarGuias, hayGuias, repintar
} from "./lienzo.js";
import { montarPanel, irAPestana, escribirTexto, loArrastrado, ponerAnadido, actualizar } from "./panel.js";
import { montarCapas } from "./lista-capas.js";
import { gruposDeFormas, dibujoForma } from "./campos.js";
import { reproducir, avisoPuesto } from "./animaciones.js";
import { abrirMenu, abrirGaleria, cerrarFlotante, miniatura } from "./flotante.js";
import { cajaSuya } from "./piezas.js";
import { abrirColor } from "./selector-color.js";
import { abrirBiblioteca } from "./biblioteca.js";
import { meterArchivo, meterImagen } from "./subir.js";
import { yaNoExiste } from "../comun/lockes.js";
import { avisar } from "../comun/ventanas.js";
import { icono } from "../comun/iconos.js";
import { escaparHTML } from "../comun/utilidades.js";
import { idioma, t } from "../comun/idioma.js";

const HERRAMIENTAS = [
  ["mover", "cursor", "Mover", "V", "Clic: elegir · Mayús: varias · doble clic: encuadrar una imagen o separar lo demás"],
  ["mano", "mano", "Desplazar la vista", "H", "Arrastra para mover la vista. También, con la barra espaciadora"],
  ["texto", "texto", "Texto", "T", "Haz clic, o dibuja el sitio del texto"],
  ["forma", "formas", "overlay|Forma", "U", "Dibuja la forma. Con Mayús, igual de alta que de ancha"],
  ["pincel", "pincel", "Pincel", "B", "Dibuja a mano. Con Mayús, en línea recta"],
  ["goma", "goma", "Goma", "E", "Borra de tus dibujos a mano"],
  ["cuentagotas", "cuentagotas", "Cuentagotas", "I", "Coge un color del lienzo"],
  ["lupa", "lupa", "Zoom", "Z", "Clic: acercar · Alt y clic: alejar"]
];

let raiz = null;
let hacer = {};
let sinPaneles = false;

const el = (busca) => raiz.querySelector(busca);
const botonIcono = (que, dibujo, titulo, extra = "") => `<button type="button" class="ov-boton-icono" data-hacer="${que}" title="${escaparHTML(titulo)}" aria-label="${escaparHTML(titulo)}" ${extra}>${icono(dibujo)}</button>`;

// ---------- Abrir y cerrar ----------

// acciones: { volver(), obs(id), alGuardado(id, cambios), alElegirLocke(id), lockes(el de este overlay) -> [{ id, nombre }] }
export function abrirEditor(donde, overlay, acciones) {
  raiz = donde;
  hacer = acciones;
  abrir(overlay, { alGuardado: acciones.alGuardado });
  raiz.classList.toggle("sin-paneles", (sinPaneles = false));
  raiz.innerHTML = `
    <div class="ov-barra-editor">
      <button type="button" class="boton-gris" data-hacer="volver">${icono("atras")} <span>${t("Overlays")}</span></button>
      <input class="ov-nombre" type="text" maxlength="80" value="${escaparHTML(abierto.nombre)}" aria-label="${t("Nombre")}">
      <label class="ov-locke-caja" title="${t("El locke del que salen los datos")}">${icono("enlace")}<select class="ov-locke" aria-label="${t("Locke")}"></select></label>
      <span class="ov-guardado" role="status"></span>
      <i class="ov-separa"></i>
      ${botonIcono("deshacer", "deshacer", `${t("Deshacer")} (Ctrl+Z)`)}
      ${botonIcono("rehacer", "deshacer", `${t("Rehacer")} (Ctrl+Y)`, 'data-volteado="1"')}
      <i class="ov-raya"></i>
      <button type="button" class="boton-gris" data-hacer="vista">${icono("ojo")} <span>${t("Vista")}</span></button>
      ${botonIcono("completa", "ampliar", `${t("Pantalla completa")} (F)`)}
      ${botonIcono("atajos", "teclado", `${t("Atajos del teclado")} (?)`)}
      <i class="ov-raya"></i>
      <button type="button" class="boton-gris" data-hacer="png">${icono("importar")} <span>PNG</span></button>
      <button type="button" class="boton-seccion" data-hacer="obs">${icono("directo")} <span>${t("Poner en OBS")}</span></button>
    </div>
    <div class="ov-mesa">
      <div class="ov-herramientas" role="toolbar" aria-label="${t("Herramientas")}">
        ${HERRAMIENTAS.map(([id, dibujo, nombre, tecla]) => `<button type="button" data-herramienta="${id}" title="${escaparHTML(t(nombre))} (${tecla})" aria-label="${escaparHTML(t(nombre))}">${icono(dibujo)}</button>`).join("")}
        <button type="button" class="ov-color-util" data-hacer="color-util" title="${t("Color del pincel y de las formas")}" aria-label="${t("Color del pincel y de las formas")}"><i></i></button>
      </div>
      <aside class="ov-panel ov-bloque"></aside>
      <div class="ov-centro">
        <div class="ov-contexto"></div>
        <div class="ov-escenario" tabindex="0"></div>
        <div class="ov-pie">
          <span class="ov-pista-herramienta"></span>
          <button type="button" class="ov-reproducir" data-hacer="reproducir" title="${t("Ver cómo saltan los avisos en el directo")}">${icono("reanudar")} <span>${t("Animaciones")}</span></button>
          ${botonIcono("alejar", "menos", `${t("Alejar")} (Ctrl+−)`)}
          <button type="button" class="ov-zoom" data-hacer="zoom" title="${t("Zoom")}"></button>
          ${botonIcono("acercar", "mas", `${t("Acercar")} (Ctrl++)`)}
          ${botonIcono("encajar", "encajar", `${t("Ver entero")} (Ctrl+0)`)}
        </div>
      </div>
      <aside class="ov-lado ov-bloque"></aside>
    </div>`;
  montarLienzo(el(".ov-escenario"));
  montarPanel(el(".ov-panel"), { biblioteca: elegirDeBiblioteca, conectar: abrirLockes });
  montarCapas(el(".ov-lado"), { menu: menuDeCapas, nueva: () => irAPestana("anadir"), opciones: (seccion) => irAPestana("opciones", seccion) });
  pintarLockes();
  pintarBarra();
  pintarContexto();
  pintarPie();
}

export function cerrarEditor() {
  if (!raiz) return;
  cerrarFlotante();
  ponerCompleta(false);
  cerrar();
  soltarLienzo();
  raiz.innerHTML = "";
  raiz = null;
}

export const editando = () => (raiz && abierto ? abierto.id : "");

// Ha llegado algo nuevo del locke o de la partida
export function datosNuevos() {
  olvidarDatos();
  if (!raiz || !abierto) return;
  // (si su locke se ha borrado mientras tanto, se queda sin él: guardarlo, lo guarda ./index.js)
  if (yaNoExiste(abierto.idLocke)) abierto.idLocke = "";
  pintarLockes();
  repintar();
  actualizar();
}

export function volverAVerse() {
  if (!raiz || !abierto) return;
  if (vista.encajada) encajar();
  datosNuevos();
}

// ---------- La barra de arriba ----------

function pintarLockes() {
  const lista = hacer.lockes(abierto.idLocke);
  const suyo = lista.some(({ id }) => id === abierto.idLocke) ? abierto.idLocke : "";
  el(".ov-locke").innerHTML = `<option value="">${t("Sin locke")}</option>${lista.map(({ id, nombre }) => `<option value="${escaparHTML(id)}">${escaparHTML(nombre || t("Locke"))}</option>`).join("")}`;
  el(".ov-locke").value = suyo;
}

function abrirLockes() {
  const select = el(".ov-locke");
  select.focus();
  try {
    select.showPicker();
  } catch (error) {
    // sin permiso para abrirlo solo: queda con el foco
  }
}

function pintarBarra() {
  const caja = el(".ov-guardado");
  caja.className = `ov-guardado ${guardado}`;
  caja.title = guardado === "guardado" ? t("Si está puesto en OBS, ya se ve el cambio") : "";
  caja.textContent = { guardando: t("Guardando…"), guardado: t("Guardado"), error: t("No se ha podido guardar") }[guardado] || "";
  el('[data-hacer="deshacer"]').disabled = paso === 0;
  el('[data-hacer="rehacer"]').disabled = paso >= pasos.length - 1;
}

function pintarPie() {
  el(".ov-zoom").textContent = `${Math.round(vista.zoom * 100)}%`;
  const [, , , , pista] = HERRAMIENTAS.find(([id]) => id === herramienta);
  const una = herramienta === "mover" && capaElegida();
  el(".ov-pista-herramienta").textContent = encuadrando() ? t("Arrastra la imagen dentro de su hueco; la rueda la agranda. Intro para terminar")
    : una && una.enCaja ? t("Arrástrala por dentro de su caja para colocarla. Si la sacas, se ve entera")
    : una && una.imagenEntera && cajaSuya(abierto.capas, una) ? t("Arrástrala hasta su caja para volver a meterla") : t(pista);
  for (const boton of raiz.querySelectorAll("[data-herramienta]")) boton.classList.toggle("elegido", boton.dataset.herramienta === herramienta);
  el(".ov-color-util i").style.background = util.color;
}

// ---------- La barra de encima del lienzo ----------

const deslizador = (que, nombre, min, max, paso1, valor, unidad = "") => `<label class="ov-contexto-campo">${escaparHTML(nombre)}<input type="range" data-ajuste="${que}" min="${min}" max="${max}" step="${paso1}" value="${valor}"><b>${valor}${unidad}</b></label>`;
const raya = '<i class="ov-raya"></i>';

function htmlContexto() {
  if (encuadrando()) {
    const info = infoEncuadre();
    if (!info) return "";
    return `
      <strong>${icono("recortar")} ${escaparHTML(info.nombre)}</strong>
      ${info.cuantos > 1 ? botonIcono("foto-antes", "atras", t("La anterior")) + botonIcono("foto-despues", "adelante", t("La siguiente")) : ""}
      ${deslizador("foto-zoom", t("Zoom"), 30, 400, 1, Math.round(info.zoom * 100), "%")}
      ${deslizador("foto-giro", t("overlay|Girar"), -180, 180, 1, Math.round(info.giro), "°")}
      ${botonIcono("foto-espejo", "voltearX", t("Mirar al otro lado"), info.espejo ? 'data-puesto="1"' : "")}
      ${botonIcono("foto-quitar", "refrescar", t("Como estaba"))}
      <i class="ov-separa"></i>
      <button type="button" class="boton-seccion" data-hacer="foto-hecho">${icono("visto")} ${t("Hecho")}</button>`;
  }
  const color = `<button type="button" class="ov-muestra-color" data-hacer="color-util" style="--c: ${util.color}" title="${t("Color")}" aria-label="${t("Color")}"></button>`;
  if (herramienta === "pincel") return `${color}${deslizador("grosor", t("Grosor"), 1, 120, 1, util.grosor)}${deslizador("alfa", t("Opacidad"), 5, 100, 1, Math.round(util.alfa * 100), "%")}`;
  if (herramienta === "goma") return deslizador("goma", t("Grosor"), 2, 200, 1, util.goma);
  if (herramienta === "forma") return `${color}<button type="button" class="ov-abre-galeria" data-hacer="forma-util"><canvas width="60" height="44"></canvas><span>${escaparHTML(t(FORMAS[util.silueta].nombre))}</span>${icono("abajo")}</button>`;
  if (herramienta === "cuentagotas") return color;
  const capas = capasElegidas();
  if (!capas.length) {
    return `<span class="ov-contexto-vacio">${t("Nada elegido")}</span><i class="ov-separa"></i>
      ${botonIcono("imanes", "iman", t("Imanes"), ajustesVista.imanes ? 'data-puesto="1"' : "")}${botonIcono("cuadricula", "cuadricula", t("Cuadrícula"), ajustesVista.cuadricula ? 'data-puesto="1"' : "")}`;
  }
  const [capa] = capas;
  const una = capas.length === 1;
  const suya = piezaElegida();
  return `
    <strong>${una ? escaparHTML(nombreDeCapa(capa)) : t("{n} capas", { n: capas.length })}${suya ? ` <small>› ${escaparHTML(suya.nombre || String(suya.indice + 1))}</small>` : ""}</strong>
    ${una && sePuedeEncuadrar(capa) ? `<button type="button" class="boton-gris" data-hacer="encuadrar">${icono("recortar")} ${t("Encuadrar")}</button>` : ""}
    ${una && capa.tipo === "aviso" ? `<button type="button" class="boton-gris" data-hacer="reproducir">${icono("reanudar")} ${t("Reproducir")}</button><button type="button" class="boton-gris" data-hacer="animaciones">${icono("ajustes")} ${t("Cuándo salta y cómo entra")}</button>` : ""}
    ${una && sePuedeSeparar(capa) ? `<button type="button" class="boton-gris" data-hacer="separar" title="${t("Cada cosa, en su propia capa")}">${icono("piezas")} ${t("Separar")}</button>` : ""}
    <i class="ov-separa"></i>
    <span class="ov-junto">
      ${botonIcono("al-izquierda", "alinearIzquierda", t("Alinear a la izquierda"))}${botonIcono("al-centroX", "alinearCentroX", t("Centrar a lo ancho"))}${botonIcono("al-derecha", "alinearDerecha", t("Alinear a la derecha"))}
      ${botonIcono("al-arriba", "alinearArriba", t("Alinear arriba"))}${botonIcono("al-centroY", "alinearCentroY", t("Centrar a lo alto"))}${botonIcono("al-abajo", "alinearAbajo", t("Alinear abajo"))}
    </span>
    ${capas.length > 2 ? `<span class="ov-junto">${botonIcono("repartir-x", "repartirX", t("Repartir a lo ancho"))}${botonIcono("repartir-y", "repartirY", t("Repartir a lo alto"))}</span>` : ""}
    ${raya}
    <span class="ov-junto">${botonIcono("voltear-x", "voltearX", t("Voltear a lo ancho"))}${botonIcono("voltear-y", "voltearY", t("Voltear a lo alto"))}</span>
    <span class="ov-junto">${botonIcono("encima", "arriba", `${t("Subir")} (Ctrl+])`)}${botonIcono("debajo", "abajo", `${t("Bajar")} (Ctrl+[)`)}</span>
    ${botonIcono("menu", "tresPuntos", t("overlay|Más"))}`;
}

let contextoPuesto = "";
function pintarContexto() {
  const html = htmlContexto();
  if (html === contextoPuesto && el(".ov-contexto").childElementCount) return;
  // Mientras se arrastra un deslizador de la barra, solo cambian sus números
  const activo = document.activeElement;
  if (activo && activo.dataset && activo.dataset.ajuste && el(".ov-contexto").contains(activo) && activo.matches(":active")) return;
  contextoPuesto = html;
  el(".ov-contexto").innerHTML = html;
  const canvas = el('.ov-contexto [data-hacer="forma-util"] canvas');
  if (canvas) miniatura(canvas, dibujoForma(util.silueta));
}

function alAjustar(e, final) {
  const { ajuste } = e.target.dataset;
  if (!ajuste) return;
  const n = Number(e.target.value);
  const cartel = e.target.nextElementSibling;
  if (cartel) cartel.textContent = `${n}${["alfa", "foto-zoom"].includes(ajuste) ? "%" : ajuste === "foto-giro" ? "°" : ""}`;
  if (ajuste === "foto-zoom") ponerAjuste({ zoom: n / 100 });
  else if (ajuste === "foto-giro") ponerAjuste({ giro: n });
  else cambiarUtil({ [ajuste]: ajuste === "alfa" ? n / 100 : n });
  if (final && ajuste.startsWith("foto")) apuntar("Encuadrar");
}

// ---------- Lo que hace cada botón ----------

const alinearComo = (como) => () => alinear(como);
const HACER = {
  volver: () => hacer.volver(),
  obs: () => {
    guardarPendiente();
    hacer.obs(abierto.id);
  },
  deshacer, rehacer,
  vista: (e, boton) => menuVista(boton),
  zoom: (e, boton) => menuZoom(boton),
  completa: () => ponerCompleta(!raiz.classList.contains("completo")),
  atajos: () => abrirAtajos(),
  png: (e, boton) => abrirMenu(boton, [
    { texto: t("El overlay entero"), icono: "imagen", hacer: () => descargarPNG() },
    { texto: t("Solo lo elegido"), icono: "capas", no: !elegidas.length, hacer: () => descargarPNG(true) }
  ]),
  // Con avisos, se reproducen; sin ellos, la pestaña donde se ponen
  reproducir: () => {
    if (!avisoPuesto()) irAPestana("animaciones");
    reproducir();
  },
  animaciones: () => irAPestana("animaciones"),
  alejar: () => escalonZoom(false),
  acercar: () => escalonZoom(true),
  encajar,
  "color-util": (e, boton) => abrirColor(boton, { valor: util.color, alCambiar: (color) => color && cambiarUtil({ color }), alCuentagotas: cogerColor }),
  "forma-util": (e, boton) => abrirGaleria(boton, { grupos: gruposDeFormas(), elegido: util.silueta, alElegir: (silueta) => cambiarUtil({ silueta }), ancho: 84, alto: 60, lado: "" }),
  imanes: () => cambiarVista({ imanes: !ajustesVista.imanes }),
  cuadricula: () => cambiarVista({ cuadricula: !ajustesVista.cuadricula }),
  encuadrar: () => encuadrarLaElegida(),
  separar: () => separar(capaElegida()),
  "al-izquierda": alinearComo("izquierda"), "al-centroX": alinearComo("centroX"), "al-derecha": alinearComo("derecha"),
  "al-arriba": alinearComo("arriba"), "al-centroY": alinearComo("centroY"), "al-abajo": alinearComo("abajo"),
  "repartir-x": () => repartir("x"), "repartir-y": () => repartir("y"),
  "voltear-x": () => voltear("x"), "voltear-y": () => voltear("y"),
  encima: () => ordenar("arriba"), debajo: () => ordenar("abajo"),
  menu: (e, boton) => abrirMenu(boton, opcionesDeCapas()),
  "foto-antes": () => siguienteEncuadre(-1), "foto-despues": () => siguienteEncuadre(1),
  "foto-espejo": () => {
    ponerAjuste({ espejo: !infoEncuadre().espejo });
    apuntar("Encuadrar");
  },
  "foto-quitar": quitarEncuadre,
  "foto-hecho": acabarEncuadre
};

function encuadrarLaElegida() {
  const capa = capaElegida();
  if (sePuedeEncuadrar(capa)) empezarEncuadre(capa);
}

function elegirDeBiblioteca(capa, prop = "src") {
  abrirBiblioteca((imagen) => abierto && meterImagen(imagen, { capa, prop }));
}

function ponerCompleta(si) {
  if (!raiz || raiz.classList.contains("completo") === si) return;
  raiz.classList.toggle("completo", si);
  const pagina = document.documentElement;
  if (si && pagina.requestFullscreen) pagina.requestFullscreen().catch(() => {});
  else if (!si && document.fullscreenElement) document.exitFullscreen().catch(() => {});
}

async function descargarPNG(soloElegidas = false) {
  try {
    const blob = await overlayEnPNG({ ...abierto, idioma }, datosActuales(), soloElegidas ? [...elegidas] : null);
    const enlace = document.createElement("a");
    enlace.href = URL.createObjectURL(blob);
    enlace.download = `${(abierto.nombre || "overlay").replace(/[\\/:*?"<>|]+/g, "").trim() || "overlay"}.png`;
    enlace.click();
    setTimeout(() => URL.revokeObjectURL(enlace.href), 4000);
  } catch (error) {
    console.error(error);
    avisar(t("No se ha podido hacer el PNG."));
  }
}

// ---------- Menús ----------

function menuVista(boton) {
  const { imanes, cuadricula, reglas, paso: cada } = ajustesVista;
  abrirMenu(boton, [
    { texto: t("Imanes"), marcada: imanes, hacer: () => cambiarVista({ imanes: !imanes }) },
    { texto: t("Reglas y guías"), marcada: reglas, atajo: "R", hacer: () => cambiarVista({ reglas: !reglas }) },
    { texto: t("Cuadrícula"), marcada: cuadricula, atajo: "G", hacer: () => cambiarVista({ cuadricula: !cuadricula }) },
    ...[20, 40, 80, 120].map((n) => ({ texto: t("Cada {n} píxeles", { n }), marcada: cada === n, hacer: () => cambiarVista({ cuadricula: true, paso: n }) })),
    null,
    { texto: t("Quitar las guías"), icono: "aspa", no: !hayGuias(), hacer: quitarGuias },
    { texto: t("Esconder los paneles"), marcada: sinPaneles, atajo: t("Tab"), hacer: esconderPaneles }
  ]);
}

function menuZoom(boton) {
  abrirMenu(boton, [
    { texto: t("Ver entero"), icono: "encajar", atajo: "Ctrl+0", hacer: encajar },
    null,
    ...[0.5, 1, 2, 4].map((zoom) => ({ texto: `${zoom * 100}%`, icono: "lupa", hacer: () => ponerZoom(zoom) }))
  ]);
}

function esconderPaneles() {
  sinPaneles = !sinPaneles;
  raiz.classList.toggle("sin-paneles", sinPaneles);
}

function opcionesDeCapas() {
  const capas = capasElegidas();
  const ids = [...elegidas];
  const [capa] = capas;
  const una = capas.length === 1;
  const hay = capas.length > 0;
  if (!hay) {
    return [
      { texto: t("Pegar"), icono: "importar", atajo: "Ctrl+V", no: !hayCopiadas(), hacer: pegar },
      { texto: t("Elegir todo"), icono: "capas", atajo: "Ctrl+A", hacer: elegirTodo },
      null,
      { texto: t("Ver entero"), icono: "encajar", atajo: "Ctrl+0", hacer: encajar }
    ];
  }
  const enGrupo = capas.some((cada) => cada.grupo);
  return [
    ...(una && sePuedeEncuadrar(capa) ? [{ texto: t("Encuadrar la imagen"), icono: "recortar", atajo: t("Intro"), hacer: encuadrarLaElegida }] : []),
    ...(una && sePuedeSeparar(capa) ? [{ texto: t("Separar en elementos"), icono: "piezas", hacer: HACER.separar }] : []),
    null,
    { texto: t("Copiar"), icono: "copiar", atajo: "Ctrl+C", hacer: copiar },
    { texto: t("Pegar"), icono: "importar", atajo: "Ctrl+V", no: !hayCopiadas(), hacer: pegar },
    { texto: t("Duplicar"), icono: "copiar", atajo: "Ctrl+D", hacer: () => duplicar() },
    { texto: t("Copiar el estilo"), icono: "pincel", atajo: "Ctrl+Alt+C", no: !una, hacer: copiarEstilo },
    { texto: t("Pegar el estilo"), icono: "pincel", atajo: "Ctrl+Alt+V", no: !hayEstilo(), hacer: pegarEstilo },
    null,
    { texto: t("Traer al frente"), icono: "arriba", atajo: `Ctrl+${t("Mayús")}+]`, hacer: () => ordenar("encima") },
    { texto: t("Enviar al fondo"), icono: "abajo", atajo: `Ctrl+${t("Mayús")}+[`, hacer: () => ordenar("debajo") },
    null,
    { texto: t("Agrupar"), icono: "carpeta", atajo: "Ctrl+G", no: capas.length < 2, hacer: agrupar },
    { texto: t("Desagrupar"), icono: "carpeta", atajo: `Ctrl+${t("Mayús")}+G`, no: !enGrupo, hacer: desagrupar },
    { texto: t("Máscara de recorte"), marcada: capas.every((cada) => cada.recortada), atajo: "Ctrl+Alt+G", hacer: alternarRecorte },
    { texto: t("Llenar el lienzo"), icono: "ampliar", hacer: llenarLienzo },
    null,
    { texto: t("Ocultar"), marcada: capas.every((cada) => cada.oculta), hacer: () => alternarOculta(ids) },
    { texto: t("overlay|Bloquear"), marcada: capas.every((cada) => cada.bloqueada), atajo: "Ctrl+L", hacer: () => alternarBloqueo(ids) },
    { texto: t("Guardar en PNG"), icono: "imagen", hacer: () => descargarPNG(true) },
    { texto: t("Borrar"), icono: "papelera", atajo: t("Supr"), peligro: true, no: !libres().length, hacer: borrarLoElegido }
  ];
}

function menuDeCapas(e) {
  abrirMenu({ x: e.clientX, y: e.clientY }, opcionesDeCapas());
}

const elegirTodo = () => elegir(abierto.capas.filter((capa) => sePuedeTocar(capa) && capa.tipo !== "fondo").map((capa) => capa.id));

// ---------- Atajos ----------

const ATAJOS = () => [
  [t("Herramientas"), HERRAMIENTAS.map(([, , nombre, tecla]) => [tecla, t(nombre)])],
  [t("Capas"), [
    ["Ctrl+S", t("Guardar ya (también se guarda solo)")], ["Ctrl+Z · Ctrl+Y", t("Deshacer y rehacer")], ["Ctrl+C · Ctrl+X · Ctrl+V", t("Copiar, cortar y pegar (también imágenes)")], ["Ctrl+D", t("Duplicar")], [t("Alt y arrastrar"), t("Mover una copia")],
    ["Ctrl+Alt+C · Ctrl+Alt+V", t("Copiar y pegar solo el estilo")], ["Ctrl+G · Ctrl+Mayús+G", t("Agrupar y desagrupar")], ["Ctrl+Alt+G", t("Máscara de recorte")], ["Ctrl+] · Ctrl+[", t("Subir y bajar")],
    ["Ctrl+L", t("overlay|Bloquear")], ["Ctrl+A · Esc", t("Elegir todo · nada")], [t("Supr"), t("Borrar")], ["1 … 9, 0", t("Opacidad: 10 % … 90 %, 100 %")]
  ]],
  [t("Al mover y agrandar"), [
    [t("Flechas"), t("Mover un píxel (con Mayús, diez)")], [t("Mayús"), t("En línea recta; al agrandar, en proporción; al girar, de 15 en 15")], ["Alt", t("Al agrandar, desde el centro")], ["Ctrl", t("Sin imanes")]
  ]],
  [t("Vista"), [
    [t("Rueda"), t("Subir y bajar; con Mayús, a los lados; con Ctrl, zoom")], ["Ctrl+0", t("Ver entero")], ["R · G", t("Reglas y cuadrícula")], [t("Tab"), t("Esconder los paneles")], ["F", t("Pantalla completa")]
  ]]
];

function abrirAtajos() {
  const ventana = document.querySelector("#dialogo-overlay-atajos");
  ventana.querySelector(".ov-atajos").innerHTML = ATAJOS().map(([titulo, lista]) => `<section><h3>${escaparHTML(titulo)}</h3><dl>${lista.map(([tecla, que]) => `<div><dt>${tecla.split(" · ").map((una) => `<kbd>${escaparHTML(una.replace("+Mayús", `+${t("Mayús")}`))}</kbd>`).join(" ")}</dt><dd>${escaparHTML(que)}</dd></div>`).join("")}</dl></section>`).join("");
  ventana.showModal();
}

const enUnCampo = (e) => e.target.closest && e.target.closest("textarea, select, [contenteditable], input:not([type=range])");
const activo = () => raiz && abierto && !raiz.hidden && !raiz.closest("[hidden]") && !document.querySelector("dialog[open]");

function alTeclear(e) {
  if (!activo()) return;
  const control = e.ctrlKey || e.metaKey;
  const tecla = e.key.toLowerCase();
  // Se guarda solo, pero hay costumbre (y sin esto el navegador ofrece guardar la página)
  if (control && tecla === "s" && !e.altKey) {
    e.preventDefault();
    return void guardarPendiente();
  }
  if (enUnCampo(e)) {
    if (e.key === "Escape") e.target.blur();
    return;
  }
  const con = (que) => {
    e.preventDefault();
    que();
  };
  if (control) {
    if (tecla === "z") return void con(e.shiftKey ? rehacer : deshacer);
    if (tecla === "y") return void con(rehacer);
    if (tecla === "d") return void con(() => duplicar());
    if (tecla === "a") return void con(elegirTodo);
    if (tecla === "l") return void (elegidas.length && con(() => alternarBloqueo([...elegidas])));
    if (tecla === "g") return void con(e.altKey ? alternarRecorte : e.shiftKey ? desagrupar : agrupar);
    if (e.altKey && tecla === "c") return void con(copiarEstilo);
    if (e.altKey && tecla === "v") return void con(pegarEstilo);
    if (["+", "=", "-"].includes(e.key)) return void con(() => escalonZoom(e.key !== "-"));
    if (tecla === "0") return void con(encajar);
    // (en el teclado español, los corchetes van con AltGr, que también es Ctrl+Alt)
    if (["]", "}", "["].includes(e.key) || ["BracketRight", "BracketLeft"].includes(e.code)) {
      const sube = e.key === "]" || e.key === "}" || (e.key !== "[" && e.code === "BracketRight");
      return void con(() => ordenar(e.shiftKey ? (sube ? "encima" : "debajo") : sube ? "arriba" : "abajo"));
    }
    return;
  }
  if (e.key === " ") {
    // (sobre un botón con el foco, la barra lo pulsa)
    if (e.target.closest("button")) return;
    return void con(() => teclaEspacio(true));
  }
  if (e.altKey) return;
  if (e.key === "Escape") {
    if (cancelarGesto()) return;
    if (encuadrando()) acabarEncuadre();
    else if (herramienta !== "mover") ponerHerramienta("mover");
    else if (piezaElegida()) elegirPieza("");
    else elegir([]);
    return;
  }
  if (e.key === "Enter" && !e.target.closest("button")) {
    if (encuadrando()) return void con(acabarEncuadre);
    const capa = capaElegida();
    if (capa && capa.tipo === "texto") return void con(escribirTexto);
    return void con(encuadrarLaElegida);
  }
  if (e.key === "Delete" || e.key === "Backspace") return void con(borrarLoElegido);
  if (e.key === "Tab" && !e.target.closest("button, input")) return void con(esconderPaneles);
  const flecha = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
  if (flecha) {
    if (e.target.matches("input[type=range]")) return;
    const salto = e.shiftKey ? 10 : 1;
    if (encuadrando()) {
      return void con(() => {
        const info = infoEncuadre();
        ponerAjuste({ x: info.x + flecha[0] * salto, y: info.y + flecha[1] * salto });
        apuntar("Encuadrar");
      });
    }
    return void (elegidas.length && con(() => mover(flecha[0] * salto, flecha[1] * salto)));
  }
  if (/^\d$/.test(e.key) && elegidas.length) return void con(() => poner("Opacidad", [...elegidas], { opacidad: e.key === "0" ? 1 : Number(e.key) / 10 }));
  if (e.key === "?") return void con(abrirAtajos);
  if (e.shiftKey) return;
  const cual = HERRAMIENTAS.find(([, , , letra]) => letra.toLowerCase() === tecla);
  if (cual) return void con(() => ponerHerramienta(cual[0]));
  if (tecla === "r") return void con(() => cambiarVista({ reglas: !ajustesVista.reglas }));
  if (tecla === "g") return void con(() => cambiarVista({ cuadricula: !ajustesVista.cuadricula }));
  if (tecla === "f") return void con(HACER.completa);
  if (herramienta === "pincel" || herramienta === "goma") {
    const prop = herramienta === "goma" ? "goma" : "grosor";
    if (tecla === "+" || tecla === "-") con(() => cambiarUtil({ [prop]: Math.max(1, Math.min(200, Math.round(util[prop] * (tecla === "+" ? 1.2 : 0.83)) + (tecla === "+" ? 1 : 0))) }));
  }
}

// ---------- Pegar y soltar ----------

const imagenesDe = (datos) => [...((datos && datos.files) || [])].filter((archivo) => archivo.type.startsWith("image/"));

function alSoltarEncima(e) {
  const escenario = e.target.closest(".ov-escenario");
  if (!escenario) return;
  e.preventDefault();
  escenario.classList.remove("soltar");
  const p = puntoDe(e);
  const pieza = loArrastrado();
  if (pieza) return void ponerAnadido(pieza, p);
  const archivos = imagenesDe(e.dataTransfer);
  // Sobre una capa de imagen vacía, dentro de ella
  const debajo = capaEn(p);
  const hueco = archivos.length === 1 && debajo && debajo.tipo === "imagen" && !debajo.src ? debajo : null;
  archivos.reduce((antes, archivo, i) => antes.then(() => meterArchivo(archivo, hueco ? { capa: hueco } : { en: { x: p.x + i * 30, y: p.y + i * 30 } })), Promise.resolve());
}

// ---------- Eventos ----------

export function activarEditor(donde) {
  donde.addEventListener("click", (e) => {
    const boton = e.target.closest("button");
    if (!boton || !raiz || !abierto) return;
    if (boton.dataset.herramienta) return void ponerHerramienta(boton.dataset.herramienta);
    // (los del panel y los de las capas tienen los suyos)
    // (y si al pulsarlo se ha rehecho su panel, ya no está en ninguno)
    if (!boton.dataset.hacer || !boton.isConnected || boton.closest(".ov-panel, .ov-lado, .ov-flotante")) return;
    HACER[boton.dataset.hacer](e, boton);
  });
  donde.addEventListener("input", (e) => {
    if (!abierto) return;
    if (e.target.matches(".ov-nombre")) {
      abierto.nombre = e.target.value.slice(0, 80);
      programarGuardado();
    } else alAjustar(e, false);
  });
  donde.addEventListener("change", (e) => {
    if (!abierto) return;
    if (e.target.matches(".ov-locke")) {
      abierto.idLocke = e.target.value;
      hacer.alElegirLocke(abierto.id, abierto.idLocke);
      olvidarDatos();
      avisa("dibujo", "panel", "capas"); // (las capas de texto se llaman como lo que ponen)
    } else alAjustar(e, true);
  });
  donde.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && e.target.matches(".ov-nombre")) e.target.blur();
  });

  // El botón derecho en el lienzo: el menú de lo que haya debajo
  donde.addEventListener("contextmenu", (e) => {
    if (!e.target.closest(".ov-escenario")) return;
    e.preventDefault();
    if (encuadrando()) acabarEncuadre();
    const debajo = capaEn(puntoDe(e));
    if (!debajo) elegir([]);
    else if (!elegidas.includes(debajo.id)) elegir(conSuGrupo(debajo));
    menuDeCapas(e);
  });

  donde.addEventListener("dragover", (e) => {
    const escenario = e.target.closest(".ov-escenario");
    if (!escenario || !(loArrastrado() || [...e.dataTransfer.types].includes("Files"))) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = "copy";
    escenario.classList.add("soltar");
  });
  donde.addEventListener("dragleave", (e) => {
    if (e.target.classList && e.target.classList.contains("ov-escenario")) e.target.classList.remove("soltar");
  });
  donde.addEventListener("drop", alSoltarEncima);

  document.addEventListener("keydown", alTeclear);
  document.addEventListener("keyup", (e) => {
    if (e.key === " ") teclaEspacio(false);
  });
  // Copiar, cortar y pegar: los del navegador, para que valgan también las imágenes de fuera
  const alPortapapeles = (corta) => (e) => {
    if (!activo() || enUnCampo(e) || !elegidas.length || String(getSelection())) return;
    e.preventDefault();
    e.clipboardData.setData("text/plain", capasElegidas().map(nombreDeCapa).join("\n"));
    copiar();
    if (corta) borrar();
  };
  document.addEventListener("copy", alPortapapeles(false));
  document.addEventListener("cut", alPortapapeles(true));
  document.addEventListener("paste", (e) => {
    if (!activo() || enUnCampo(e)) return;
    const archivos = imagenesDe(e.clipboardData);
    if (!archivos.length && !hayCopiadas()) return;
    e.preventDefault();
    if (archivos.length) meterArchivo(archivos[0]);
    else pegar();
  });
  document.addEventListener("fullscreenchange", () => {
    if (!document.fullscreenElement && raiz) raiz.classList.remove("completo");
  });
  window.addEventListener("beforeunload", guardarPendiente);
  const atajos = document.querySelector("#dialogo-overlay-atajos");
  if (atajos) atajos.addEventListener("click", (e) => e.target.closest(".ov-atajos-cerrar") && atajos.close());
}

alCambiar((que) => {
  if (!raiz || !abierto) return;
  if (que.has("guardado") || que.has("historial")) pintarBarra();
  if (["seleccion", "pieza", "capas", "herramienta", "encuadre", "dibujo", "vista"].some((cual) => que.has(cual))) pintarContexto();
  if (["vista", "herramienta", "encuadre", "seleccion", "historial"].some((cual) => que.has(cual))) pintarPie();
  if (que.has("pintado") && !encuadrando()) pintarContexto();
  if (que.has("escribir")) escribirTexto();
  if (que.has("biblioteca")) elegirDeBiblioteca(capaElegida());
  if (que.has("separar")) separar(capaElegida());
  if (que.has("sin-dibujo")) avisar(t("La goma borra de los dibujos hechos a mano, y aquí no hay ninguno debajo."));
});
