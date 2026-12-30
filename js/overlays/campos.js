// ---------- Editor de overlays: los mandos de cada opción ----------
//
// Cada tipo de campo de ./capas.js (deslizador, color, forma, textura, letra...) con su mando:
//
//   campoHTML(campo, capa, nombres)      cómo empieza
//   refrescarCampo(el, campo, capa)      poner su valor sin volver a hacerlo (al mover una capa, al deshacer)
//   activarCampos(raiz, { campoDe, capa, poner })   sus eventos: poner(campo, valor, final) llega muchas
//                                        veces mientras se arrastra (final: false) y una al soltar
//
// En los deslizadores, el nombre también vale: se arrastra a los lados para subir o bajar, y con doble clic
// vuelve a como empezó.
//
// Los colores que pueden ser transparentes llevan un botón de cuadritos: pone y quita. Y al tocar una sola
// pieza (un Pokémon de un equipo...), lo que ya es suyo lleva un punto que lo devuelve a lo de todos.

import { TIPOS } from "./capas.js";
import { FORMAS, GRUPOS_FORMA, trazar } from "./formas.js";
import { TEXTURAS, texturaDe, pintarTextura } from "./texturas.js";
import { ADORNOS, pintarAdorno } from "./adornos.js";
import { acabadoDe, rellenoDe, cajaEntera } from "./acabados.js";
import { FUENTES, usarFuente, fuenteCSS } from "./fuentes.js";
import { pintarIcono } from "./imagenes.js";
import { esClaro, esNada, NADA } from "./colores.js";
import { CAMPOS, DATOS_SUYOS } from "./pintar.js";
import { abrirGaleria, miniatura } from "./flotante.js";
import { abrirColor } from "./selector-color.js";
import { icono } from "../comun/iconos.js";
import { escaparHTML } from "../comun/utilidades.js";
import { t } from "../comun/idioma.js";

const NUMERICOS = { porcentaje: { min: 0, max: 1, paso: 0.01, por: 100, unidad: "%", defecto: 1 } };
const ajustesDe = ([, tipo, opciones = {}]) => (tipo === "porcentaje" ? { ...NUMERICOS.porcentaje, ...opciones } : opciones);
const esNumero = (tipo) => tipo === "deslizador" || tipo === "porcentaje";

// Lo que vale una opción que la capa no lleva puesta
export function valorDe(campo, capa) {
  const [prop, tipo] = campo;
  const valor = capa[prop];
  if (prop === "acabado") return acabadoDe(capa);
  if (prop === "relleno") return rellenoDe(capa);
  if (prop === "textura") return texturaDe(capa.textura || capa.estampado);
  if (valor !== undefined && valor !== null) return valor;
  const { defecto } = ajustesDe(campo);
  if (defecto !== undefined) return defecto;
  return esNumero(tipo) ? 0 : tipo === "si" ? false : "";
}

const deFabrica = (campo, capa) => {
  const nueva = TIPOS[capa.tipo] ? TIPOS[capa.tipo].nueva() : {};
  return campo[0] in nueva ? nueva[campo[0]] : ajustesDe(campo).defecto ?? 0;
};

const cifra = (n) => String(Math.round(n * 100) / 100);
const aVista = (campo, valor) => cifra((Number(valor) || 0) * (ajustesDe(campo).por || 1));

// ---------- Dibujitos ----------

const tinta = () => getComputedStyle(document.documentElement).getPropertyValue("--t-texto").trim() || "#f2f2f2";
const COLOR_SECCION = "#e65aaf";

const dibujoForma = (id, color = tinta) => (ctx, w, h) => {
  const m = Math.min(w, h) * 0.12;
  const forma = FORMAS[id];
  const lado = Math.min(w, h) - m * 2;
  const an = forma.grupo === "dibujos" || forma.cuadrada || forma.regular ? lado : Math.min(w - m * 2, lado * 1.35);
  const al = lado * (forma.muestra || 1);
  ctx.beginPath();
  trazar(ctx, id, (w - an) / 2, (h - al) / 2, an, al, lado * 0.16);
  ctx.fillStyle = color();
  ctx.fill();
};
const dibujoTextura = (id, capa) => (ctx, w, h) => {
  const fondo = (!esNada(capa.fondo) && capa.fondo) || "#3f3836";
  ctx.fillStyle = fondo;
  ctx.fillRect(0, 0, w, h);
  if (id) pintarTextura(ctx, id, 0, 0, w, h, { color: capa.texturaColor || (esClaro(fondo) ? "#000000" : "#ffffff"), alfa: 0.55, escala: 0.62 });
};
const dibujoAdorno = (id, capa) => (ctx, w, h) => {
  // A la mitad: los adornos están pensados para piezas grandes
  ctx.save();
  ctx.scale(0.5, 0.5);
  const [an, al] = [w * 2, h * 2];
  const [mx, my] = [an * 0.15, al * 0.2];
  ctx.fillStyle = "#4a4543";
  ctx.beginPath();
  trazar(ctx, "tarjeta", mx, my, an - mx * 2, al - my * 2, 10);
  ctx.fill();
  if (id) pintarAdorno(ctx, id, mx, my, an - mx * 2, al - my * 2, { color: capa.adornoColor, color2: capa.adornoColor2, tamano: 1 });
  ctx.restore();
};
const dibujoAcabado = (id, capa) => (ctx, w, h) => {
  ctx.save();
  ctx.scale(0.6, 0.6);
  const [an, al] = [w / 0.6, h / 0.6];
  cajaEntera(ctx, an * 0.09, al * 0.13, an * 0.82, al * 0.72, {
    ...capa, silueta: "tarjeta", radio: 14, relleno: "color", fondo: [capa.fondo, capa.colorMarco].find((color) => color && !esNada(color)) || "#4a4543", borde: esNada(capa.borde) ? "" : capa.borde, fondoOpacidad: 1, textura: "", estampado: "", acabado: id, bordado: false, grosorBorde: capa.grosorBorde || 5
  }, {});
  ctx.restore();
};
const dibujoIcono = (id, capa) => (ctx, w, h) => {
  const lado = Math.min(w, h) * 0.72;
  if (id) pintarIcono(ctx, id, (w - lado) / 2, (h - lado) / 2, lado, capa.colorLleno || COLOR_SECCION);
};
const dibujoFuente = (id) => (ctx, w, h) => {
  ctx.fillStyle = tinta();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = fuenteCSS({ fuente: id, negrita: true }, h * 0.5);
  const texto = "Charizard 42";
  const ancho = ctx.measureText(texto).width;
  if (ancho > w * 0.92) ctx.font = fuenteCSS({ fuente: id, negrita: true }, (h * 0.5 * w * 0.92) / ancho);
  ctx.fillText(texto, w / 2, h * 0.54);
};

const enOpciones = (lista, pintar) => Object.entries(lista).map(([id, cosa]) => ({ id, nombre: typeof cosa === "string" ? cosa : cosa.nombre, pintar: pintar(id) }));
export const gruposDeFormas = () => Object.entries(GRUPOS_FORMA).map(([grupo, nombre]) => ({
  nombre, opciones: enOpciones(Object.fromEntries(Object.entries(FORMAS).filter(([, forma]) => forma.grupo === grupo)), (id) => dibujoForma(id))
}));
export { dibujoForma, dibujoFuente };

// Las que se abren en una galería: su dibujo, su nombre y sus grupos
const GALERIAS = {
  textura: {
    dibujo: dibujoTextura, nombre: (id) => (id ? TEXTURAS[id].nombre : "Sin textura"),
    grupos: (capa) => [{ opciones: [{ id: "", nombre: "Sin textura", pintar: dibujoTextura("", capa) }, ...enOpciones(TEXTURAS, (id) => dibujoTextura(id, capa))] }]
  },
  adorno: {
    dibujo: dibujoAdorno, nombre: (id) => (ADORNOS[id] ? ADORNOS[id].nombre : "Sin adorno"),
    grupos: (capa) => [{ opciones: [{ id: "", nombre: "Sin adorno", pintar: dibujoAdorno("", capa) }, ...enOpciones(ADORNOS, (id) => dibujoAdorno(id, capa))] }]
  },
  acabado: {
    dibujo: dibujoAcabado, nombre: (id, campo) => campo[2][id] || "Liso",
    grupos: (capa, campo) => [{ opciones: enOpciones(campo[2], (id) => dibujoAcabado(id, capa)) }]
  },
  icono: {
    dibujo: dibujoIcono, nombre: (id, campo) => campo[2][id] || "Corazón",
    grupos: (capa, campo) => [{ opciones: enOpciones(campo[2], (id) => dibujoIcono(id, capa)) }]
  },
  fuente: {
    dibujo: (id) => dibujoFuente(id), nombre: (id) => (id === "propia" ? "Una de tu ordenador" : (FUENTES[id] || FUENTES.baloo).nombre), columnas: 2, ancho: 260, alto: 56,
    grupos: () => [{ opciones: [...enOpciones(FUENTES, (id) => dibujoFuente(id)), { id: "propia", nombre: "Una de tu ordenador", pintar: dibujoFuente("normal") }] }]
  }
};

// Las formas de siempre, a mano; las demás, en su galería
const FORMAS_A_MANO = ["tarjeta", "pildora", "circulo", "hexagono", "rombo", "escudo", "octogono", "chaflan", "inclinada", "cinta", "nube"].filter((id) => FORMAS[id]);
const formasDe = (valor) => (FORMAS[valor] && !FORMAS_A_MANO.includes(valor) ? [...FORMAS_A_MANO.slice(0, -1), valor] : FORMAS_A_MANO);

// ---------- El HTML ----------

const interruptor = (activo, extra = "") => `<button type="button" class="ov-interruptor ${activo ? "activa" : ""}" aria-pressed="${Boolean(activo)}" ${extra}><i></i></button>`;
export { interruptor };

const ALINEAR = { left: ["textoIzquierda", "A la izquierda"], center: ["textoCentro", "En el centro"], right: ["textoDerecha", "A la derecha"] };
const LARGOS = new Set(["area", "forma", "archivo", "fuente", "encuadrar"]); // (el nombre, encima)

const nombreDeColor = (valor, vacio) => (esNada(valor) ? t("Transparente") : valor ? String(valor).toUpperCase() : t(vacio || "Ninguno"));
const muestraColor = (valor, { vacio, nada }) => `
  <button type="button" class="ov-muestra-color ${esNada(valor) ? "nada" : valor ? "" : "sin"}" style="--c: ${escaparHTML(valor || NADA)}" title="${t("Elegir color")}" aria-label="${t("Elegir color")}"></button>
  <span class="ov-color-valor">${escaparHTML(nombreDeColor(valor, vacio))}</span>
  ${nada ? `<button type="button" class="ov-nada ${esNada(valor) ? "elegido" : ""}" title="${t("Transparente")}" aria-label="${t("Transparente")}" aria-pressed="${esNada(valor)}"><i class="ov-cuadritos"></i></button>` : ""}
  ${vacio && valor ? quitarColor(vacio) : ""}`;
const quitarColor = (vacio) => `<button type="button" class="ov-sin-color" title="${escaparHTML(t(vacio))}" aria-label="${escaparHTML(t(vacio))}">${icono("aspa")}</button>`;

// El que había antes de ponerlo transparente, para volver a él
const antesDeNada = new Map();

const MANDOS = {
  elegir: (campo, valor) => `<select>${Object.entries(campo[2]).map(([id, nombre]) => `<option value="${escaparHTML(id)}" ${String(valor) === id ? "selected" : ""}>${escaparHTML(t(nombre))}</option>`).join("")}</select>`,
  si: (campo, valor, capa, etiqueta) => interruptor(valor, `aria-label="${etiqueta}"`),
  color: (campo, valor) => `<span class="ov-color">${muestraColor(valor, campo[2] || {})}</span>`,
  texto: (campo, valor) => `<input type="text" maxlength="200" value="${escaparHTML(valor || "")}">`,
  area: (campo, valor, capa) => `
    <textarea maxlength="600" rows="2" spellcheck="false">${escaparHTML(valor || "")}</textarea>
    ${(campo[2] || {}).datos ? `<select class="ov-meter-dato" aria-label="${t("Meter un dato del locke")}"><option value="">${t("Meter un dato del locke")}</option>${datosParaMeter(capa)}</select>` : ""}`,
  archivo: (campo, valor) => `
    <span class="ov-archivo">
      <span class="ov-archivo-foto ${valor ? "" : "sin"}" ${valor ? `style="background-image: url(&quot;${escaparHTML(String(valor).replace(/["\\]/g, ""))}&quot;)"` : ""}></span>
      <button type="button" class="boton-gris" data-hacer="subir">${icono("subir")} ${t("overlay|Subir")}</button>
      ${(campo[2] || {}).biblioteca ? `<button type="button" class="boton-gris" data-hacer="biblioteca">${icono("imagen")} ${t("Biblioteca")}</button>` : ""}
      <input type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml" hidden>
    </span>`,
  botones: (campo, valor, capa) => `<span class="ov-pulsables">${Object.entries(campo[2]).map(([prop, [dibujo, nombre]]) => `<button type="button" data-alterna="${prop}" class="${capa[prop] ? "elegido" : ""}" title="${escaparHTML(t(nombre))}" aria-label="${escaparHTML(t(nombre))}">${icono(dibujo)}</button>`).join("")}</span>`,
  alinear: (campo, valor) => `<span class="ov-pulsables">${Object.entries(ALINEAR).map(([id, [dibujo, nombre]]) => `<button type="button" data-valor="${id}" class="${(valor || "center") === id ? "elegido" : ""}" title="${escaparHTML(t(nombre))}" aria-label="${escaparHTML(t(nombre))}">${icono(dibujo)}</button>`).join("")}</span>`,
  encuadrar: () => `<button type="button" class="boton-gris" data-hacer="encuadrar">${icono("recortar")} ${t("Encuadrar a mano")}</button>`,
  probar: () => `<span class="ov-pulsables"><button type="button" class="boton-gris" data-hacer="probar">${icono("reanudar")} ${t("Reproducir")}</button><button type="button" class="boton-gris" data-hacer="animaciones" title="${t("Cuándo salta y cómo entra")}">${icono("ajustes")}</button></span>`,
  forma: (campo, valor) => `
    <span class="ov-formas">
      ${formasDe(valor || "tarjeta").map((id) => `<button type="button" data-valor="${id}" class="${(valor || "tarjeta") === id ? "elegido" : ""}" title="${escaparHTML(t(FORMAS[id].nombre))}" aria-label="${escaparHTML(t(FORMAS[id].nombre))}"><canvas width="60" height="48"></canvas></button>`).join("")}
      <button type="button" data-hacer="galeria" title="${t("Todas las formas")}" aria-label="${t("Todas las formas")}">${icono("tresPuntos")}</button>
    </span>`
};
// (en el nombre de un Pokémon, de un líder... ya separado, primero lo suyo)
function datosParaMeter(capa) {
  const suyos = capa.de ? DATOS_SUYOS[capa.de.tipo] || [] : [];
  const lista = (datos) => datos.map((dato) => `<option value="${dato}">${escaparHTML(t(NOMBRES_DATO[dato] || dato))}</option>`).join("");
  const delLocke = lista(CAMPOS.filter((dato) => !suyos.includes(dato)));
  return suyos.length ? `<optgroup label="${escaparHTML(t("Lo suyo"))}">${lista(suyos)}</optgroup><optgroup label="${escaparHTML(t("De tu locke"))}">${delLocke}</optgroup>` : delLocke;
}
const NOMBRES_DATO = {
  nombre: "Nombre", especie: "Especie", nivel: "Nivel", etiqueta: "Qué es cada uno",
  vidas: "Vidas", victorias: "Victorias", muertos: "Caídos", capturados: "Capturados", caja: "En la caja", medallas: "Medallas",
  nivelMax: "Nivel más alto", tope: "Tope de nivel", lider: "Próximo líder", puesto: "overlay|Puesto", proximo: "Próximo combate",
  locke: "Nombre del locke", juego: "Juego", entrenador: "Entrenador"
};
const conGaleria = (campo, valor) => {
  const { nombre } = GALERIAS[campo[1]];
  return `<button type="button" class="ov-abre-galeria" data-hacer="galeria"><canvas width="${campo[1] === "fuente" ? 260 : 72}" height="${campo[1] === "fuente" ? 52 : 44}" data-letra="1"></canvas>${campo[1] === "fuente" ? "" : `<span>${escaparHTML(t(nombre(valor, campo)))}</span>`}${icono("abajo")}</button>`;
};

const conNumero = (campo, valor) => {
  const { min = 0, max = 100, paso = 1, por = 1, unidad = "" } = ajustesDe(campo);
  const vista = aVista(campo, valor);
  // El número admite más que el deslizador (menos en porcentajes y ángulos)
  const tope = unidad ? max * por : max * por * 5;
  return `
    <span class="ov-deslizador">
      <input type="range" min="${min * por}" max="${max * por}" step="${paso * por}" value="${vista}" tabindex="-1">
      <input type="number" min="${min * por}" max="${tope}" step="${paso * por}" value="${vista}">${unidad ? `<i>${unidad}</i>` : ""}
    </span>`;
};

const ceroDe = (campo, valor) => {
  const { cero } = ajustesDe(campo);
  return cero && !Number(valor) ? `<small>${escaparHTML(t(cero))}</small>` : "<small></small>";
};

// dePieza: se está tocando una sola pieza
export function campoHTML(campo, capa, nombres, dePieza = false) {
  const [prop, tipo] = campo;
  const valor = valorDe(campo, capa);
  const etiqueta = escaparHTML(nombres[prop] || prop);
  const mando = esNumero(tipo) ? conNumero(campo, valor) : GALERIAS[tipo] ? conGaleria(campo, valor) : (MANDOS[tipo] || (() => ""))(campo, valor, capa, etiqueta);
  return `
    <div class="ov-campo campo-${tipo} ${LARGOS.has(tipo) ? "largo" : ""}" data-campo="${prop}">
      <span class="ov-campo-nombre ${esNumero(tipo) ? "se-arrastra" : ""}" ${esNumero(tipo) ? `title="${t("Arrastra a los lados para cambiarlo; doble clic, como estaba")}"` : ""}>${etiqueta}${dePieza ? `<button type="button" class="ov-suyo" data-hacer="quitar-suyo" title="${t("Solo de este. Pulsa para que vuelva a ir como los demás")}" aria-label="${t("Como los demás")}"></button>` : ""}${esNumero(tipo) ? ceroDe(campo, valor) : ""}</span>
      ${mando}
    </div>`;
}

// ---------- Poner el valor en su sitio ----------

export function refrescarCampo(el, campo, capa) {
  const [, tipo, opciones = {}] = campo;
  const valor = valorDe(campo, capa);
  const activo = document.activeElement;
  if (esNumero(tipo)) {
    const vista = aVista(campo, valor);
    for (const entrada of el.querySelectorAll("input")) if (entrada !== activo || entrada.type === "range") entrada.value = vista;
    const cero = el.querySelector("small");
    if (cero) cero.outerHTML = ceroDe(campo, valor);
  } else if (tipo === "texto" || tipo === "area") {
    const entrada = el.querySelector("input, textarea");
    if (entrada !== activo && entrada.value !== String(valor || "")) entrada.value = valor || "";
  } else if (tipo === "elegir") el.querySelector("select").value = String(valor);
  else if (tipo === "si") {
    const boton = el.querySelector(".ov-interruptor");
    boton.classList.toggle("activa", Boolean(valor));
    boton.setAttribute("aria-pressed", String(Boolean(valor)));
  } else if (tipo === "color") {
    const caja = el.querySelector(".ov-color");
    // (la muestra es el ancla de la ventanita de color: no se cambia por otra)
    const muestra = caja.querySelector(".ov-muestra-color");
    muestra.style.setProperty("--c", valor || "transparent");
    muestra.classList.toggle("sin", !valor);
    muestra.classList.toggle("nada", esNada(valor));
    caja.querySelector(".ov-color-valor").textContent = nombreDeColor(valor, opciones.vacio);
    const nada = caja.querySelector(".ov-nada");
    if (nada) {
      nada.classList.toggle("elegido", esNada(valor));
      nada.setAttribute("aria-pressed", String(esNada(valor)));
    }
    const quitar = caja.querySelector(".ov-sin-color");
    if (quitar && !valor) quitar.remove();
    if (!quitar && valor && opciones.vacio) caja.insertAdjacentHTML("beforeend", quitarColor(opciones.vacio));
  } else if (tipo === "botones") {
    for (const boton of el.querySelectorAll("[data-alterna]")) boton.classList.toggle("elegido", Boolean(capa[boton.dataset.alterna]));
  } else if (tipo === "alinear") {
    for (const boton of el.querySelectorAll("[data-valor]")) boton.classList.toggle("elegido", boton.dataset.valor === (valor || "center"));
  } else if (tipo === "forma") {
    const puesta = valor || "tarjeta";
    if (!el.querySelector(`[data-valor="${puesta}"]`)) {
      el.querySelector(".ov-formas").outerHTML = MANDOS.forma(campo, valor);
      pintarCampo(el, campo, capa);
    }
    for (const boton of el.querySelectorAll("[data-valor]")) boton.classList.toggle("elegido", boton.dataset.valor === puesta);
  } else if (tipo === "archivo") {
    const foto = el.querySelector(".ov-archivo-foto");
    foto.classList.toggle("sin", !valor);
    foto.style.backgroundImage = valor ? `url("${String(valor).replace(/["\\]/g, "")}")` : "";
  } else if (GALERIAS[tipo]) {
    const nombre = el.querySelector(".ov-abre-galeria span:not(.icono)");
    if (nombre && tipo !== "fuente") nombre.textContent = t(GALERIAS[tipo].nombre(valor, campo));
    pintarCampo(el, campo, capa);
  }
}

// Los dibujitos de un mando recién puesto
export function pintarCampo(el, campo, capa) {
  const [, tipo] = campo;
  if (tipo === "forma") {
    for (const boton of el.querySelectorAll("[data-valor]")) miniatura(boton.querySelector("canvas"), dibujoForma(boton.dataset.valor, () => (boton.classList.contains("elegido") ? "#ffffff" : tinta())));
  } else if (GALERIAS[tipo]) {
    const valor = valorDe(campo, capa);
    if (tipo === "fuente") usarFuente(valor);
    miniatura(el.querySelector("canvas"), GALERIAS[tipo].dibujo(tipo === "fuente" && valor === "propia" ? "normal" : valor, capa));
  }
}

// ---------- Los eventos ----------

// campoDe(el): el campo de ese mando; capa(): de la que se enseñan los valores; hacer: { subir(archivo, campo),
// biblioteca(campo), encuadrar(), probar(), cuentagotas(funcion), comoLosDemas(campo): true si era cosa suya }
export function activarCampos(raiz, { campoDe, capa, poner, hacer }) {
  const de = (e) => {
    const el = e.target.closest(".ov-campo[data-campo]");
    return el && raiz.contains(el) ? { el, campo: campoDe(el) } : {};
  };

  raiz.addEventListener("input", (e) => {
    const { el, campo } = de(e);
    if (!campo || e.target.matches("select, [type=file]")) return;
    if (esNumero(campo[1])) {
      if (e.target.value === "") return;
      const { min = 0, por = 1 } = ajustesDe(campo);
      const tope = Number(e.target.max);
      const n = Math.max(min * por, Math.min(tope, Number(e.target.value)));
      for (const otra of el.querySelectorAll("input")) if (otra !== e.target) otra.value = cifra(n);
      poner(campo, n / por, false);
    } else poner(campo, e.target.value, false);
  });

  raiz.addEventListener("change", (e) => {
    const { el, campo } = de(e);
    if (!campo) return;
    if (e.target.type === "file") {
      const [archivo] = e.target.files || [];
      e.target.value = "";
      if (archivo) hacer.subir(archivo, campo);
    } else if (e.target.classList.contains("ov-meter-dato")) {
      const area = el.querySelector("textarea");
      const meter = `{${e.target.value}}`;
      e.target.value = "";
      const en = area.selectionStart ?? area.value.length;
      area.setRangeText(meter, en, area.selectionEnd ?? en, "end");
      poner(campo, area.value, true);
    } else if (e.target.matches("select")) {
      // (los números se guardan como números: la posición de un Pokémon)
      poner(campo, campo[0] === "posicion" ? Number(e.target.value) : e.target.value, true);
    } else if (esNumero(campo[1])) poner(campo, valorDe(campo, capa()), true);
    else poner(campo, e.target.value, true);
  });

  raiz.addEventListener("click", (e) => {
    const boton = e.target.closest("button");
    const { el, campo } = de(e);
    if (!boton || !campo) return;
    const [prop, tipo, opciones = {}] = campo;
    const valor = valorDe(campo, capa());
    if (boton.dataset.hacer === "quitar-suyo") hacer.comoLosDemas(campo);
    else if (tipo === "si") poner(campo, !valor, true);
    else if (boton.classList.contains("ov-sin-color")) poner(campo, "", true);
    else if (boton.classList.contains("ov-nada")) {
      const clave = `${capa().id}|${prop}`;
      if (!esNada(valor)) antesDeNada.set(clave, valor);
      poner(campo, esNada(valor) ? antesDeNada.get(clave) ?? (deFabrica(campo, capa()) || "") : NADA, true, prop, esNada(valor));
    } else if (tipo === "color") {
      abrirColor(boton, { valor, vacio: opciones.vacio ? t(opciones.vacio) : "", nada: opciones.nada, alCambiar: (color, final) => poner(campo, color, final), alCuentagotas: hacer.cuentagotas });
    } else if (boton.dataset.alterna) poner([boton.dataset.alterna, "si"], !capa()[boton.dataset.alterna], true, prop);
    else if (boton.dataset.valor) poner(campo, boton.dataset.valor, true);
    else if (boton.dataset.hacer === "subir") el.querySelector("[type=file]").click();
    else if (boton.dataset.hacer === "biblioteca") hacer.biblioteca(campo);
    else if (boton.dataset.hacer === "encuadrar") hacer.encuadrar();
    else if (boton.dataset.hacer === "probar") hacer.probar();
    else if (boton.dataset.hacer === "animaciones") hacer.animaciones();
    else if (boton.dataset.hacer === "galeria") {
      const alElegir = (id) => poner(campo, id, true);
      if (tipo === "forma") abrirGaleria(boton, { grupos: gruposDeFormas(), elegido: valor || "tarjeta", alElegir, ancho: 84, alto: 60 });
      else {
        const galeria = GALERIAS[tipo];
        abrirGaleria(boton, { grupos: galeria.grupos(capa(), campo), elegido: valor, alElegir, columnas: galeria.columnas, ancho: galeria.ancho, alto: galeria.alto });
      }
    }
  });

  // El nombre de un deslizador: arrastrar para cambiarlo, doble clic para volver
  let arrastre = null;
  raiz.addEventListener("pointerdown", (e) => {
    const nombre = e.target.closest(".se-arrastra");
    const { campo } = de(e);
    if (!nombre || !campo || e.button !== 0 || e.target.closest("button")) return;
    arrastre = { campo, x: e.clientX, valor: Number(valorDe(campo, capa())) || 0, movido: false };
    nombre.setPointerCapture(e.pointerId);
  });
  raiz.addEventListener("pointermove", (e) => {
    if (!arrastre) return;
    const dx = e.clientX - arrastre.x;
    if (!arrastre.movido && Math.abs(dx) < 3) return;
    arrastre.movido = true;
    const { min = 0, max = 100, paso = 1 } = ajustesDe(arrastre.campo);
    const salto = Math.max(paso, (max - min) / 240) * (e.shiftKey ? 4 : 1);
    const n = Math.max(min, Math.min(max, arrastre.valor + Math.round((dx * salto) / paso) * paso));
    poner(arrastre.campo, Math.round(n * 1000) / 1000, false);
  });
  const soltar = () => {
    if (arrastre && arrastre.movido) poner(arrastre.campo, valorDe(arrastre.campo, capa()), true);
    arrastre = null;
  };
  raiz.addEventListener("pointerup", soltar);
  raiz.addEventListener("pointercancel", soltar);
  raiz.addEventListener("dblclick", (e) => {
    const { campo } = de(e);
    if (campo && e.target.closest(".se-arrastra") && !e.target.closest("button") && !hacer.comoLosDemas(campo)) poner(campo, deFabrica(campo, capa()), true);
  });
}
