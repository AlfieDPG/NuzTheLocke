// ---------- Editor de overlays: el lienzo ----------
//
// Lo del medio: el overlay pintado (./pintar.js), con su zoom y su desplazamiento, y encima lo de editar:
// la selección con sus asas, las guías, las reglas y la cuadrícula. Aquí está lo que hace el ratón con cada
// herramienta:
//
//   mover        elegir (Mayús: varias), arrastrar, marco para elegir, agrandar y girar. Alt al arrastrar
//                duplica; Ctrl al arrastrar, sin imanes
//   mano         desplazar la vista (también con la barra espaciadora o el botón del medio)
//   texto, forma se arrastra el sitio (o un clic) y se crea
//   pincel, goma dibujo a mano alzada
//   cuentagotas  coge un color del dibujo
//   lupa         acercar (Alt: alejar)
//
// Con un equipo ya elegido, otro clic en uno de sus Pokémon lo elige solo a él: las opciones del panel pasan a
// ser las suyas (./piezas.js). Lo mismo los líderes, los caídos, el marcador y las medallas con caja.
//
// Doble clic en una imagen: el encuadre. Se arrastra para moverla dentro de su hueco, la rueda la agranda,
// el tirador la gira; un clic en otra del mismo equipo pasa a esa. Con Intro, Esc o un clic fuera, listo.
//
// Coordenadas: «punto» va en píxeles del overlay; «vista» dice dónde cae en la pantalla.

import {
  abierto, elegidas, alCambiar, avisa, redondo, capaDe, capasElegidas, capaElegida, delGrupo, sePuedeTocar, elegir, enVivo, apuntar, descartar, datosActuales, copia, cambiar, caben,
  pieza, piezaElegida, elegirPieza
} from "./estado.js";
import { cajaDe, cajaDeVarias, libres, escalarCapa, anadir, duplicar } from "./operaciones.js";
import { cajaSuya } from "./piezas.js";
import { TIPOS, capaNueva } from "./capas.js";
import { crearPintor, prepararFuentes } from "./pintar.js";
import { crearAvisador, sucesosDeMuestra } from "./avisos.js";
import { claro } from "./colores.js";
import { icono } from "../comun/iconos.js";
import { idioma, t } from "../comun/idioma.js";

const IMAN = 7; // píxeles de pantalla
const ZOOM_MIN = 0.05;
const ZOOM_MAX = 8;

let raiz = null;      // .ov-escenario
let observador = null;
let hoja = null;      // .ov-lienzo (el overlay)
let canvas = null;
let encima = null;    // lo de editar
let reglas = null;
let pintor = null;
const avisador = crearAvisador(); // los avisos animados que se están probando

export const vista = { zoom: 1, x: 0, y: 0, encajada: true };
export let herramienta = "mover";
export const ajustesVista = { fondo: "cuadros", cuadricula: false, paso: 40, reglas: false, imanes: true, ...leerLocal("nuzthelocke-overlays-vista", {}) };
// Con lo que dibujan el pincel y la forma
export const util = { color: "#ffffff", grosor: 12, alfa: 1, goma: 40, silueta: "tarjeta", ...leerLocal("nuzthelocke-overlays-util", {}) };

let guias = { x: [], y: [] };
let imanes = [];        // las que salen al arrastrar
let resaltada = [];     // ids, al pasar por la lista de capas
let gesto = null;
let conEspacio = false;
let encuadre = null;    // { id, clave, indice }
let vistaAntes = null;  // dónde se estaba mirando antes de acercarse a encuadrar
let pedirColor = null;  // a quién darle el color del cuentagotas

function leerLocal(clave, defecto) {
  try {
    return JSON.parse(localStorage.getItem(clave)) || defecto;
  } catch (error) {
    return defecto;
  }
}
function guardarLocal(clave, valor) {
  try {
    localStorage.setItem(clave, JSON.stringify(valor));
  } catch (error) {
    // sin sitio: vale para esta visita
  }
}

// ---------- Montar ----------

export function montarLienzo(escenario) {
  soltarLienzo();
  raiz = escenario;
  raiz.innerHTML = `
    <div class="ov-lienzo"><canvas></canvas></div>
    <div class="ov-encima"></div>
    <canvas class="ov-reglas" hidden></canvas>`;
  hoja = raiz.querySelector(".ov-lienzo");
  canvas = hoja.querySelector("canvas");
  encima = raiz.querySelector(".ov-encima");
  reglas = raiz.querySelector(".ov-reglas");
  // (también se repinta solo, al llegar una imagen: la lista de capas y el encuadre se enteran)
  pintor = crearPintor(canvas, { muestras: true, alPintar: () => avisa("pintado") });
  guias = leerLocal(`nuzthelocke-overlays-guias-${abierto.id}`, { x: [], y: [] });
  encuadre = null;
  vistaAntes = null;
  gesto = null;
  vista.encajada = true;
  raiz.addEventListener("pointerdown", alPulsar);
  raiz.addEventListener("pointermove", alMover);
  raiz.addEventListener("pointerup", alSoltar);
  raiz.addEventListener("pointercancel", alSoltar);
  raiz.addEventListener("dblclick", alDobleClic);
  raiz.addEventListener("wheel", alRodar, { passive: false });
  observador = new ResizeObserver(() => {
    if (!raiz || !abierto || !raiz.clientWidth) return;
    if (vista.encajada) encajar();
    else colocar();
  });
  observador.observe(raiz);
  prepararFuentes(abierto).then(() => pintor && repintar());
  encajar();
  ponerHerramienta("mover");
}

export function soltarLienzo() {
  if (pintor) pintor.soltar();
  avisador.parar();
  if (observador) observador.disconnect();
  pintor = null;
  observador = null;
  raiz = null;
}

alCambiar((que) => {
  if (!pintor || !abierto) return;
  if (que.has("pintado") && encuadre && !gesto) pintarEncima();
  if (que.has("tamano")) encajar();
  if (que.has("seleccion") && encuadre && !elegidas.includes(encuadre.id)) acabarEncuadre();
  if (que.has("dibujo") || que.has("tamano") || que.has("seleccion")) repintar();
  else if (que.has("pieza")) pintarEncima();
});

let pedido = false;
export function repintar() {
  if (pedido) return;
  pedido = true;
  requestAnimationFrame(() => {
    pedido = false;
    if (!pintor || !abierto) return;
    const probando = avisador.quedan();
    pintor.pintar({ ...abierto, idioma, alDia: true }, datosActuales(), probando ? { avisos: avisador.ahora(performance.now()) } : {});
    pintarEncima();
    if (probando) repintar();
  });
}

// Reproducir un aviso: sale como saldrá en el directo, con uno de cada cosa de las que avisa (o solo de «que»)
export function probarAvisos(capas, que = "") {
  avisador.parar();
  for (const capa of capas) if (capa.tipo === "aviso") avisador.lanzar([capa], sucesosDeMuestra(capa, datosActuales()).filter((suceso) => !que || suceso.que === que));
  repintar();
}

export const dibujoDe = (id) => (pintor ? pintor.dibujoDe(id) : null);
export const celdasDe = (id) => (pintor ? pintor.sitiosDe(id) : []);
export const piezasEn = (id) => (pintor ? pintor.piezasDe(id) : []);

// ---------- La vista ----------

const redondeoDe = (zoom) => {
  // De cerca se pinta a más resolución (hasta el doble), para que no salga borroso
  const pide = zoom * (window.devicePixelRatio || 1);
  return pide > 1.5 ? 2 : pide > 1.05 ? 1.5 : 1;
};

// (de paso, a media animación, sin cambiar la resolución: repintar todo en cada paso iría a tirones)
function colocar(dePaso = false) {
  const { ancho, alto } = abierto;
  const r = Math.min(redondeoDe(vista.zoom), 4096 / Math.max(ancho, alto));
  const w = Math.round(ancho * r);
  const h = Math.round(alto * r);
  if (!dePaso && (canvas.width !== w || canvas.height !== h)) {
    canvas.width = w;
    canvas.height = h;
    repintar();
  }
  Object.assign(hoja.style, { left: `${vista.x}px`, top: `${vista.y}px`, width: `${ancho * vista.zoom}px`, height: `${alto * vista.zoom}px` });
  pintarEncima();
  avisa("vista");
}

function vistaEntera() {
  const margen = ajustesVista.reglas ? 34 : 18;
  const w = raiz.clientWidth;
  const h = raiz.clientHeight;
  const zoom = Math.max(ZOOM_MIN, Math.min((w - margen * 2) / abierto.ancho, (h - margen * 2) / abierto.alto, 2));
  return { zoom, x: (w - abierto.ancho * zoom) / 2, y: (h - abierto.alto * zoom) / 2, encajada: true };
}

export function encajar() {
  if (!raiz || !abierto || !raiz.clientWidth) return;
  cancelAnimationFrame(viaje);
  Object.assign(vista, vistaEntera());
  colocar();
}

// Ir a otra vista en un momento, sin saltos
let viaje = 0;
function irAVista(destino) {
  cancelAnimationFrame(viaje);
  const desde = { ...vista };
  const inicio = performance.now();
  const dura = matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 170;
  const llegar = (ahora) => {
    if (!raiz || !abierto) return;
    const k = dura ? Math.min(1, Math.max(0, ahora - inicio) / dura) : 1;
    if (k === 1) {
      Object.assign(vista, destino);
      colocar();
      return;
    }
    const s = 1 - (1 - k) ** 3;
    vista.zoom = desde.zoom * (destino.zoom / desde.zoom) ** s;
    // (x e y van a la par del zoom: si no, el centro daría un rodeo)
    const q = Math.abs(destino.zoom - desde.zoom) < 0.001 ? s : (vista.zoom - desde.zoom) / (destino.zoom - desde.zoom);
    vista.x = desde.x + (destino.x - desde.x) * q;
    vista.y = desde.y + (destino.y - desde.y) * q;
    vista.encajada = false;
    colocar(true);
    viaje = requestAnimationFrame(llegar);
  };
  if (dura) viaje = requestAnimationFrame(llegar);
  else llegar(inicio);
}

// Acercar a un punto de la pantalla (el que esté debajo se queda quieto)
export function ponerZoom(zoom, en = null) {
  cancelAnimationFrame(viaje);
  const nuevo = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, zoom));
  const p = en || { x: raiz.clientWidth / 2, y: raiz.clientHeight / 2 };
  const e = nuevo / vista.zoom;
  vista.x = p.x - (p.x - vista.x) * e;
  vista.y = p.y - (p.y - vista.y) * e;
  vista.zoom = nuevo;
  vista.encajada = false;
  colocar();
}

const ESCALONES = [0.05, 0.1, 0.15, 0.25, 0.33, 0.5, 0.67, 0.75, 1, 1.25, 1.5, 2, 3, 4, 6, 8];
export function escalonZoom(sube, en = null) {
  const siguiente = sube ? ESCALONES.find((z) => z > vista.zoom * 1.02) : ESCALONES.slice().reverse().find((z) => z < vista.zoom * 0.98);
  ponerZoom(siguiente || vista.zoom, en);
}

function correrVista(dx, dy) {
  cancelAnimationFrame(viaje);
  vista.x += dx;
  vista.y += dy;
  // Que no se pierda de vista
  const w = abierto.ancho * vista.zoom;
  const h = abierto.alto * vista.zoom;
  vista.x = Math.max(60 - w, Math.min(raiz.clientWidth - 60, vista.x));
  vista.y = Math.max(60 - h, Math.min(raiz.clientHeight - 60, vista.y));
  vista.encajada = false;
  colocar();
}

export function cambiarVista(cambios) {
  Object.assign(ajustesVista, cambios);
  guardarLocal("nuzthelocke-overlays-vista", ajustesVista);
  raiz.className = `ov-escenario fondo-${ajustesVista.fondo} herramienta-${herramienta}`;
  if ("reglas" in cambios && vista.encajada) encajar();
  pintarEncima();
  avisa("vista");
}

export function cambiarUtil(cambios) {
  Object.assign(util, cambios);
  guardarLocal("nuzthelocke-overlays-util", util);
  avisa("herramienta");
}

const enPantalla = (e) => {
  const r = raiz.getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top };
};
export const puntoDe = (e) => {
  const p = enPantalla(e);
  return { x: (p.x - vista.x) / vista.zoom, y: (p.y - vista.y) / vista.zoom };
};
export const centroVisible = () => {
  const x = (raiz.clientWidth / 2 - vista.x) / vista.zoom;
  const y = (raiz.clientHeight / 2 - vista.y) / vista.zoom;
  return { x: Math.max(0, Math.min(abierto.ancho, x)), y: Math.max(0, Math.min(abierto.alto, y)) };
};

export function ponerHerramienta(cual) {
  if (encuadre && cual !== "mover") acabarEncuadre();
  herramienta = cual;
  if (cual !== "cuentagotas") pedirColor = null;
  if (raiz) raiz.className = `ov-escenario fondo-${ajustesVista.fondo} herramienta-${cual}`;
  avisa("herramienta");
}

// Una vez: el siguiente clic en el lienzo da su color
export function cogerColor(funcion) {
  const antes = herramienta;
  ponerHerramienta("cuentagotas");
  pedirColor = (color) => {
    funcion(color);
    ponerHerramienta(antes === "cuentagotas" ? "mover" : antes);
  };
}

// ---------- Qué hay debajo del ratón ----------

const girado = (x, y, grados) => {
  const a = (grados * Math.PI) / 180;
  return { x: x * Math.cos(a) - y * Math.sin(a), y: x * Math.sin(a) + y * Math.cos(a) };
};

// Un punto del overlay, en el sitio propio de la capa: de (0, 0) a (an, al)
function dentroDeCapa(capa, p) {
  const c = girado(p.x - capa.x - capa.an / 2, p.y - capa.y - capa.al / 2, -(capa.giro || 0));
  return { x: (capa.voltearX ? -c.x : c.x) + capa.an / 2, y: (capa.voltearY ? -c.y : c.y) + capa.al / 2 };
}

const enSuCaja = (capa, p) => {
  const d = dentroDeCapa(capa, p);
  return d.x >= 0 && d.y >= 0 && d.x <= capa.an && d.y <= capa.al;
};

// Una imagen separada, dentro de su caja: lo que queda fuera no se ve, así que tampoco se coge por ahí. (La que
// asoma, por arriba sí sale)
const enElHueco = (caja, capa, p) => {
  const d = dentroDeCapa(caja, p);
  return d.x >= 0 && d.x <= caja.an && d.y <= caja.al && d.y >= (capa.encuadre === "asoma" ? -caja.al * 0.6 : 0);
};
const tapada = (capa, p) => {
  const caja = capa.enCaja && cajaSuya(abierto.capas, capa);
  return Boolean(caja) && !enElHueco(caja, capa, p);
};

// ¿Hay algo pintado ahí? (en los huecos entre los Pokémon de un equipo se coge lo de debajo)
function pintadaEn(capa, p) {
  if (["pantalla", "camara"].includes(capa.tipo)) return true;
  const dibujo = dibujoDe(capa.id);
  if (!dibujo) return true;
  const d = dentroDeCapa(capa, p);
  const e = dibujo.lienzo.width / (capa.an + dibujo.aire * 2);
  try {
    const lado = Math.max(1, Math.round((6 / vista.zoom) * e)); // un poco de margen: se apunta con el ratón
    const { data } = dibujo.lienzo.getContext("2d").getImageData(Math.round((d.x + dibujo.aire) * e - lado / 2), Math.round((d.y + dibujo.aire) * e - lado / 2), lado, lado);
    for (let i = 3; i < data.length; i += 4) if (data[i] > 24) return true;
    return false;
  } catch (error) {
    return true;
  }
}

export function capaEn(p) {
  const candidatas = abierto.capas.filter((capa) => sePuedeTocar(capa) && capa.tipo !== "fondo" && enSuCaja(capa, p) && !tapada(capa, p)).reverse();
  return candidatas.find((capa) => pintadaEn(capa, p)) || candidatas[0] || null;
}

// La pieza de una capa que hay en ese punto (las de encima, primero: las cartas de un abanico se tapan)
function piezaEn(capa, p) {
  const d = dentroDeCapa(capa, p);
  return piezasEn(capa.id).slice().reverse().find(({ celda: { x, y, w, h }, giroCelda }) => {
    let q = d;
    if (giroCelda) {
      const r = girado(d.x - x - w / 2, d.y - y - h, -giroCelda);
      q = { x: r.x + x + w / 2, y: r.y + y + h };
    }
    return q.x >= x && q.x <= x + w && q.y >= y && q.y <= y + h;
  });
}
// Antes de un doble clic (que es para encuadrar) no había que elegir ninguna: se vuelve a como estaba
const clics = { cuando: 0, pieza: "" };

// Al elegir una de un grupo se eligen todas
export const conSuGrupo = (capa) => (capa.grupo ? delGrupo(capa.grupo).filter(sePuedeTocar).map((otra) => otra.id) : [capa.id]);

// ---------- Imanes ----------

function objetivos(menos) {
  const x = [0, abierto.ancho / 2, abierto.ancho, ...guias.x];
  const y = [0, abierto.alto / 2, abierto.alto, ...guias.y];
  for (const capa of abierto.capas) {
    if (menos.has(capa.id) || capa.oculta || capa.tipo === "fondo" || capa.enCaja) continue;
    const c = cajaDe(capa);
    x.push(c.x, c.x + c.an / 2, c.x + c.an);
    y.push(c.y, c.y + c.al / 2, c.y + c.al);
  }
  return { x, y };
}

// Cuánto correr para que alguno de los puntos caiga en un objetivo (y en cuál)
function atraer(eje, puntos) {
  if (!gesto || !gesto.objetivos) return null;
  const tope = IMAN / vista.zoom;
  let mejor = null;
  const lista = ajustesVista.cuadricula ? [...gesto.objetivos[eje], ...puntos.map((p) => Math.round(p / ajustesVista.paso) * ajustesVista.paso)] : gesto.objetivos[eje];
  for (const punto of puntos) {
    for (const objetivo of lista) {
      const d = Math.abs(punto - objetivo);
      if (d <= tope && (!mejor || d < mejor.d)) mejor = { d, corre: objetivo - punto, valor: objetivo };
    }
  }
  if (mejor) imanes.push({ eje, valor: mejor.valor });
  return mejor;
}

const conImanes = (e) => ajustesVista.imanes && !(e.ctrlKey || e.metaKey);

// ---------- El ratón ----------

function alPulsar(e) {
  if (!abierto || (e.button !== 0 && e.button !== 1)) return;
  if (e.target.closest("button, input, select")) return;
  const p = puntoDe(e);
  const pantalla = enPantalla(e);
  const base = { inicio: p, pantalla, movido: false };
  raiz.focus({ preventScroll: true });
  const coger = (que) => {
    gesto = { ...base, ...que };
    raiz.setPointerCapture(e.pointerId);
    e.preventDefault();
  };

  if (e.button === 1 || conEspacio || herramienta === "mano") return coger({ tipo: "mano", x: vista.x, y: vista.y });

  // Las reglas: se saca una guía
  if (ajustesVista.reglas && (pantalla.x < 20 || pantalla.y < 20)) {
    const eje = pantalla.y < 20 ? "y" : "x";
    guias[eje].push(p[eje]);
    return coger({ tipo: "guia", eje, i: guias[eje].length - 1 });
  }
  const guia = e.target.closest(".ov-guia-propia");
  if (guia && herramienta === "mover") return coger({ tipo: "guia", eje: guia.dataset.eje, i: Number(guia.dataset.i) });

  if (herramienta === "cuentagotas") return coger({ tipo: "gotas" });
  if (herramienta === "lupa") return escalonZoom(!e.altKey, pantalla);
  if (herramienta === "pincel" || herramienta === "goma") return empezarTrazo(p, coger);
  if (herramienta === "forma" || herramienta === "texto") return coger({ tipo: "crear", que: herramienta });

  if (encuadre) return pulsarEncuadre(e, p, coger);

  const asa = e.target.closest("[data-asa]");
  if (asa) {
    const capas = libres();
    if (!capas.length) return undefined;
    const que = asa.dataset.asa;
    return coger({
      tipo: que === "girar" ? "girar" : "tamano", asa: que, capas: capas.map((capa) => capa.id), originales: copia(capas),
      caja: capas.length === 1 ? { x: capas[0].x, y: capas[0].y, an: capas[0].an, al: capas[0].al } : cajaDeVarias(capas), objetivos: objetivos(new Set(elegidas))
    });
  }

  const debajo = capaEn(p);
  if (e.shiftKey) {
    // Sumar o quitar de la selección
    if (debajo) {
      const suyas = conSuGrupo(debajo);
      elegir(suyas.every((id) => elegidas.includes(id)) ? elegidas.filter((id) => !suyas.includes(id)) : [...elegidas, ...suyas]);
    }
    return debajo ? undefined : coger({ tipo: "marco", suma: [...elegidas] });
  }
  // Si lo elegido está debajo del ratón, se sigue moviendo eso aunque haya otra cosa encima
  const mias = libres().filter((capa) => !capa.oculta && capa.tipo !== "fondo");
  const sobreMia = mias.some((capa) => enSuCaja(capa, p));
  let alSoltarElegir = null;
  if (!sobreMia) {
    if (!debajo) {
      elegir([]);
      return coger({ tipo: "marco", suma: [] });
    }
    elegir(conSuGrupo(debajo));
  } else if (debajo && !elegidas.includes(debajo.id)) alSoltarElegir = conSuGrupo(debajo);
  const capas = libres();
  if (!capas.length) return undefined;
  if (Date.now() - clics.cuando > 450) clics.pieza = pieza;
  clics.cuando = Date.now();
  // Una imagen separada, sola: por dentro de su caja se coloca; al sacarla o meterla con el ratón, sale o entra
  const [imagen] = capas;
  const hueco = capas.length === 1 && imagen.imagenEntera ? cajaSuya(abierto.capas, imagen) : null;
  return coger({ tipo: "mover", hueco, enHueco: Boolean(hueco) && enElHueco(hueco, imagen, p), alt: e.altKey, alSoltarElegir, yaElegida: sobreMia && elegidas.length === 1, capas: capas.map((capa) => capa.id), originales: copia(capas), caja: cajaDeVarias(capas), objetivos: objetivos(new Set(elegidas)) });
}

function alMover(e) {
  if (!gesto) return pasar(e);
  const p = puntoDe(e);
  const pantalla = enPantalla(e);
  if (!gesto.movido && Math.hypot(pantalla.x - gesto.pantalla.x, pantalla.y - gesto.pantalla.y) < 3 && !["pincel", "gotas"].includes(gesto.tipo)) return undefined;
  gesto.movido = true;
  imanes = [];
  return GESTOS[gesto.tipo].mover(e, p, pantalla);
}

function alSoltar(e) {
  if (!gesto) return;
  const g = gesto;
  const { soltar } = GESTOS[g.tipo];
  if (soltar) soltar(e, puntoDe(e));
  if (gesto === g) gesto = null;
  imanes = [];
  repintar();
}

// Esc a mitad de un gesto: como si nada
export function cancelarGesto() {
  if (!gesto) return false;
  gesto = null;
  imanes = [];
  descartar();
  return true;
}

let cursorEn = null;
function pasar(e) {
  // El redondel del pincel y de la goma
  if (herramienta === "pincel" || herramienta === "goma") {
    cursorEn = enPantalla(e);
    pintarEncima();
  } else cursorEn = null;
  if (ajustesVista.reglas) pintarReglas(enPantalla(e));
}

const GESTOS = {
  mano: {
    mover(e, p, pantalla) {
      vista.x = gesto.x;
      vista.y = gesto.y;
      correrVista(pantalla.x - gesto.pantalla.x, pantalla.y - gesto.pantalla.y);
    }
  },

  guia: {
    mover(e, p) {
      guias[gesto.eje][gesto.i] = redondo(p[gesto.eje]);
      pintarEncima();
    },
    soltar(e, p) {
      // Sacada del lienzo, se quita
      const mide = gesto.eje === "x" ? abierto.ancho : abierto.alto;
      if (!gesto.movido || p[gesto.eje] < 0 || p[gesto.eje] > mide) guias[gesto.eje].splice(gesto.i, 1);
      guardarLocal(`nuzthelocke-overlays-guias-${abierto.id}`, guias);
    }
  },

  gotas: {
    mover() {},
    soltar(e, p) {
      const color = colorEn(p);
      if (!color) return;
      if (pedirColor) pedirColor(color);
      else cambiarUtil({ color });
    }
  },

  marco: {
    mover(e, p) {
      const r = { x: Math.min(p.x, gesto.inicio.x), y: Math.min(p.y, gesto.inicio.y), an: Math.abs(p.x - gesto.inicio.x), al: Math.abs(p.y - gesto.inicio.y) };
      gesto.marco = r;
      const tocadas = abierto.capas.filter((capa) => {
        if (!sePuedeTocar(capa) || capa.tipo === "fondo") return false;
        const c = cajaDe(capa);
        return c.x < r.x + r.an && c.x + c.an > r.x && c.y < r.y + r.al && c.y + c.al > r.y;
      });
      elegir([...gesto.suma, ...tocadas.flatMap(conSuGrupo)]);
      pintarEncima();
    }
  },

  mover: {
    mover(e, p) {
      // Con Alt, se queda una copia donde estaba
      if (gesto.alt && !gesto.copiada) {
        gesto.copiada = true;
        const otras = duplicar({ corre: 0 });
        if (otras.length) gesto.capas = otras.filter((capa) => !capa.bloqueada).map((capa) => capa.id);
        gesto.objetivos = objetivos(new Set(elegidas));
      }
      let dx = p.x - gesto.inicio.x;
      let dy = p.y - gesto.inicio.y;
      // Mayús: recto
      if (e.shiftKey) Math.abs(dx) > Math.abs(dy) ? (dy = 0) : (dx = 0);
      const imagen = gesto.hueco && capaDe(gesto.capas[0]);
      if (imagen) {
        const ahora = enElHueco(gesto.hueco, imagen, p);
        if (ahora !== gesto.enHueco) imagen.enCaja = ahora;
        gesto.enHueco = ahora;
      }
      // (dentro de su caja va suelta: ahí se coloca a ojo)
      if (conImanes(e) && !(imagen && imagen.enCaja)) {
        const { x, y, an, al } = gesto.caja;
        const enX = dx || !e.shiftKey ? atraer("x", [x + dx, x + dx + an / 2, x + dx + an]) : null;
        const enY = dy || !e.shiftKey ? atraer("y", [y + dy, y + dy + al / 2, y + dy + al]) : null;
        if (enX) dx += enX.corre;
        if (enY) dy += enY.corre;
      }
      gesto.capas.forEach((id, i) => {
        const capa = capaDe(id);
        if (capa) Object.assign(capa, { x: gesto.originales[i].x + dx, y: gesto.originales[i].y + dy });
      });
      gesto.letrero = `${redondo(gesto.caja.x + dx)}, ${redondo(gesto.caja.y + dy)}`;
      enVivo();
    },
    soltar() {
      if (!gesto.movido) {
        if (gesto.alSoltarElegir) elegir(gesto.alSoltarElegir);
        else if (gesto.yaElegida) elegirPieza((piezaEn(capaElegida(), gesto.inicio) || { clave: "" }).clave);
        return;
      }
      dejarEnteras(gesto.capas);
      gesto = null;
      apuntar("Mover ");
    }
  },

  tamano: {
    mover: (e, p) => agrandar(e, p),
    soltar() {
      if (!gesto.movido) return;
      dejarEnteras(gesto.capas);
      gesto = null;
      apuntar("Cambiar el tamaño");
    }
  },

  girar: {
    mover(e, p) {
      const { caja } = gesto;
      const c = { x: caja.x + caja.an / 2, y: caja.y + caja.al / 2 };
      const angulo = (q) => (Math.atan2(q.y - c.y, q.x - c.x) * 180) / Math.PI;
      let mas = angulo(p) - angulo(gesto.inicio);
      if (gesto.capas.length === 1) {
        let giro = (gesto.originales[0].giro || 0) + mas;
        if (e.shiftKey) giro = Math.round(giro / 15) * 15;
        // Recto y en cruz, con imán
        else if (conImanes(e)) for (const recto of [-360, -270, -180, -90, 0, 90, 180, 270, 360]) if (Math.abs(giro - recto) < 3) giro = recto;
        mas = giro - (gesto.originales[0].giro || 0);
      } else if (e.shiftKey) mas = Math.round(mas / 15) * 15;
      gesto.capas.forEach((id, i) => {
        const o = gesto.originales[i];
        const capa = capaDe(id);
        const r = girado(o.x + o.an / 2 - c.x, o.y + o.al / 2 - c.y, mas);
        capa.x = c.x + r.x - o.an / 2;
        capa.y = c.y + r.y - o.al / 2;
        const giro = Math.round((((((o.giro || 0) + mas + 180) % 360) + 360) % 360) - 180);
        if (giro) capa.giro = giro;
        else delete capa.giro;
      });
      gesto.letrero = `${gesto.capas.length === 1 ? capaDe(gesto.capas[0]).giro || 0 : redondo(mas)}°`;
      enVivo();
    },
    soltar() {
      if (!gesto.movido) return;
      dejarEnteras(gesto.capas);
      gesto = null;
      apuntar("overlay|Girar");
    }
  },

  // Texto y formas: se dibuja su sitio
  crear: {
    mover(e, p) {
      let an = p.x - gesto.inicio.x;
      let al = p.y - gesto.inicio.y;
      if (e.shiftKey) {
        const lado = Math.max(Math.abs(an), Math.abs(al));
        an = Math.sign(an || 1) * lado;
        al = Math.sign(al || 1) * lado;
      }
      gesto.marco = { x: Math.min(gesto.inicio.x, gesto.inicio.x + an), y: Math.min(gesto.inicio.y, gesto.inicio.y + al), an: Math.abs(an), al: Math.abs(al) };
      gesto.letrero = `${redondo(gesto.marco.an)} × ${redondo(gesto.marco.al)}`;
      pintarEncima();
    },
    soltar(e, p) {
      const { que, marco } = gesto;
      const vale = marco && marco.an > 12 && marco.al > 12;
      const sitio = vale ? { x: redondo(marco.x), y: redondo(marco.y), an: redondo(marco.an), al: redondo(marco.al) } : {};
      gesto = null;
      if (que === "forma") anadir("forma", { conTema: false, cambios: { silueta: util.silueta, fondo: util.color, relleno: "color", ...sitio }, en: p });
      else {
        const capa = anadir("texto", { cambios: { ...sitio, ...(vale ? { tamano: Math.max(12, redondo(marco.al * 0.62)) } : {}) }, en: p });
        if (capa) avisa("escribir");
      }
      ponerHerramienta("mover");
    }
  },

  pincel: {
    mover(e, p) {
      cursorEn = enPantalla(e);
      const ultimo = gesto.puntos[gesto.puntos.length - 1];
      let q = p;
      // Mayús: en línea recta
      if (e.shiftKey) {
        gesto.puntos.length = 1;
        q = Math.abs(p.x - gesto.inicio.x) > Math.abs(p.y - gesto.inicio.y) ? { x: p.x, y: gesto.inicio.y } : { x: gesto.inicio.x, y: p.y };
      } else if (Math.hypot(p.x - ultimo.x, p.y - ultimo.y) < 2.5 / vista.zoom) return;
      gesto.puntos.push(q);
      ponerTrazo();
    },
    soltar() {
      ponerTrazo(true);
      gesto = null;
      apuntar(herramienta === "goma" ? "Goma" : "Pincel");
    }
  },

  // Dentro del encuadre
  foto: {
    mover(e, p) {
      const { capa, sitio } = datosDeEncuadre() || {};
      if (!capa) return;
      const antes = dentroDeCapa(capa, gesto.inicio);
      const ahora = dentroDeCapa(capa, p);
      const d = girado(ahora.x - antes.x, ahora.y - antes.y, -(sitio.giroCelda || 0));
      ponerAjuste({ x: gesto.ajuste.x + (d.x / sitio.zona.w) * 100, y: gesto.ajuste.y + (d.y / sitio.zona.h) * 100 });
    },
    soltar: () => gesto.movido && apuntar("Encuadrar")
  },
  "foto-zoom": {
    mover(e, p) {
      const { centro } = gesto;
      const { zoom, x, y } = gesto.ajuste;
      const nuevo = Math.max(0.1, Math.min(8, (zoom * Math.hypot(p.x - centro.x, p.y - centro.y)) / Math.max(1, Math.hypot(gesto.inicio.x - centro.x, gesto.inicio.y - centro.y))));
      // Tirando de una esquina, lo que se queda quieto es el centro de la imagen, no el del hueco
      const { sitio, zona } = gesto.lugar;
      const base = (eje, lado, suyo) => ((sitio[`c${eje}`] - sitio.pivote[eje]) / lado) * 100 - suyo;
      ponerAjuste({ zoom: nuevo, x: x + base("x", zona.w, x) * (1 - nuevo / zoom), y: y + base("y", zona.h, y) * (1 - nuevo / zoom) });
    },
    soltar: () => gesto.movido && apuntar("Encuadrar")
  },
  "foto-giro": {
    mover(e, p) {
      const { centro, inicio } = gesto;
      const mas = ((Math.atan2(p.y - centro.y, p.x - centro.x) - Math.atan2(inicio.y - centro.y, inicio.x - centro.x)) * 180) / Math.PI;
      let giro = gesto.ajuste.giro + mas;
      if (e.shiftKey) giro = Math.round(giro / 15) * 15;
      ponerAjuste({ giro: Math.round(((((giro + 180) % 360) + 360) % 360) - 180) });
    },
    soltar: () => gesto.movido && apuntar("Encuadrar")
  }
};

const dejarEnteras = (ids) => {
  for (const id of ids) {
    const capa = capaDe(id);
    if (capa) for (const prop of ["x", "y", "an", "al"]) capa[prop] = redondo(capa[prop]);
  }
};

// Las asas. Una capa girada se agranda en su propia dirección, con el lado contrario quieto
function agrandar(e, p) {
  const { asa, caja, originales, capas } = gesto;
  const una = capas.length === 1;
  const giro = una ? originales[0].giro || 0 : 0;
  const esquina = asa.length === 2;
  const tipo = una ? originales[0].tipo : "";
  // Las imágenes y los textos, por las esquinas, no se deforman (Mayús, al revés); varias a la vez, tampoco
  const deSerie = esquina && (!una || ["imagen", "texto", "dibujo"].includes(tipo));
  const recta = esquina && (e.shiftKey ? !deSerie : deSerie);
  const d = girado(p.x - gesto.inicio.x, p.y - gesto.inicio.y, -giro);
  const lx = asa.includes("e") ? 1 : asa.includes("w") ? -1 : 0;
  const ly = asa.includes("s") ? 1 : asa.includes("n") ? -1 : 0;
  // Alt: desde el centro
  const doble = e.altKey ? 2 : 1;
  let an = Math.max(8, caja.an + d.x * lx * doble);
  let al = Math.max(8, caja.al + d.y * ly * doble);
  if (conImanes(e) && !giro && doble === 1) {
    if (lx) {
      const borde = lx > 0 ? caja.x + an : caja.x + caja.an - an;
      const iman = atraer("x", [borde]);
      if (iman) an = Math.max(8, an + iman.corre * lx);
    }
    if (ly && !recta) {
      const borde = ly > 0 ? caja.y + al : caja.y + caja.al - al;
      const iman = atraer("y", [borde]);
      if (iman) al = Math.max(8, al + iman.corre * ly);
    }
  }
  if (recta) {
    const en = Math.max(an / caja.an, al / caja.al);
    an = caja.an * en;
    al = caja.al * en;
  }
  // El centro nuevo: el lado contrario no se mueve
  const corre = doble === 2 ? { x: 0, y: 0 } : girado(((an - caja.an) / 2) * lx, ((al - caja.al) / 2) * ly, giro);
  const cx = caja.x + caja.an / 2 + corre.x;
  const cy = caja.y + caja.al / 2 + corre.y;
  const ex = an / caja.an;
  const ey = al / caja.al;
  capas.forEach((id, i) => {
    const o = originales[i];
    const capa = capaDe(id);
    if (una) Object.assign(capa, { an, al, x: cx - an / 2, y: cy - al / 2 });
    else {
      // Las giradas crecen por igual: si no, se torcerían
      const e2 = o.giro ? Math.sqrt(ex * ey) : 0;
      const w = o.an * (e2 || ex);
      const h = o.al * (e2 || ey);
      const ox = cx - an / 2 + (o.x + o.an / 2 - caja.x) * ex;
      const oy = cy - al / 2 + (o.y + o.al / 2 - caja.y) * ey;
      Object.assign(capa, { an: w, al: h, x: ox - w / 2, y: oy - h / 2 });
    }
    // Con la capa crece su letra: varias a la vez, o un texto por la esquina
    if (!una || (tipo === "texto" && esquina)) escalarCapa(capa, o, una ? Math.min(ex, ey) : Math.sqrt(ex * ey));
  });
  gesto.letrero = `${redondo(an)} × ${redondo(al)}`;
  enVivo();
}

function colorEn(p) {
  try {
    const e = canvas.width / abierto.ancho;
    const [r, g, b, a] = canvas.getContext("2d").getImageData(Math.floor(p.x * e), Math.floor(p.y * e), 1, 1).data;
    return a < 8 ? "" : `#${[r, g, b].map((n) => n.toString(16).padStart(2, "0")).join("")}`;
  } catch (error) {
    return "";
  }
}

// ---------- Pincel y goma ----------

// Se dibuja en la capa de dibujo elegida o, si no lo es, en una nueva encima de todo
function empezarTrazo(p, coger) {
  const goma = herramienta === "goma";
  let capa = capaElegida();
  const sirve = (una) => una && una.tipo === "dibujo" && !una.giro && !una.voltearX && !una.voltearY && !una.bloqueada && !una.oculta;
  if (!sirve(capa)) capa = goma ? abierto.capas.slice().reverse().find((una) => sirve(una) && enSuCaja(una, p)) : null;
  if (!capa) {
    if (goma) return avisa("sin-dibujo");
    capa = Object.assign(capaNueva("dibujo", p.x, p.y), { x: redondo(p.x), y: redondo(p.y), an: 1, al: 1, trazos: [] });
    if (!caben()) return undefined;
    abierto.capas.push(capa); // (el paso se apunta al soltar)
  }
  elegir([capa.id]);
  const ex = capa.an / (capa.anB || capa.an);
  const ey = capa.al / (capa.alB || capa.al);
  // Los que ya había, en píxeles del overlay
  const previos = (capa.trazos || []).map((trazo) => ({
    ...trazo, g: (trazo.g || 8) * Math.sqrt(ex * ey),
    n: String(trazo.p).split(",").map((v, i) => (i % 2 ? capa.y + Number(v) * ey : capa.x + Number(v) * ex))
  }));
  coger({ tipo: "pincel", id: capa.id, previos, puntos: [p] });
  gesto.movido = true;
  return ponerTrazo();
}

// Menos puntos sin que se note (Ramer-Douglas-Peucker)
function aligerar(puntos, tope) {
  if (puntos.length < 3) return puntos;
  const [a, b] = [puntos[0], puntos[puntos.length - 1]];
  const largo = Math.hypot(b.x - a.x, b.y - a.y);
  let lejos = 0;
  let cual = 0;
  for (let i = 1; i < puntos.length - 1; i++) {
    const q = puntos[i];
    const d = largo ? Math.abs((b.x - a.x) * (a.y - q.y) - (a.x - q.x) * (b.y - a.y)) / largo : Math.hypot(q.x - a.x, q.y - a.y);
    if (d > lejos) [lejos, cual] = [d, i];
  }
  if (lejos <= tope) return [a, b];
  return [...aligerar(puntos.slice(0, cual + 1), tope).slice(0, -1), ...aligerar(puntos.slice(cual), tope)];
}

function ponerTrazo(final = false) {
  const capa = capaDe(gesto.id);
  if (!capa) return;
  const goma = herramienta === "goma";
  const puntos = final ? aligerar(gesto.puntos, 0.7 / Math.min(1, vista.zoom)) : gesto.puntos;
  const nuevo = { c: util.color, g: goma ? util.goma : util.grosor, a: goma ? 1 : util.alfa, b: goma, n: puntos.flatMap((q) => [q.x, q.y]) };
  const todos = [...gesto.previos, nuevo];
  // La capa, justo lo que ocupan los trazos (la goma no la agranda)
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const { n, g, b } of todos) {
    if (b) continue;
    for (let i = 0; i < n.length; i += 2) {
      x0 = Math.min(x0, n[i] - g / 2);
      x1 = Math.max(x1, n[i] + g / 2);
      y0 = Math.min(y0, n[i + 1] - g / 2);
      y1 = Math.max(y1, n[i + 1] + g / 2);
    }
  }
  if (x1 < x0) return;
  const caja = { x: Math.floor(x0), y: Math.floor(y0), an: Math.max(2, Math.ceil(x1 - Math.floor(x0))), al: Math.max(2, Math.ceil(y1 - Math.floor(y0))) };
  Object.assign(capa, caja, {
    anB: caja.an, alB: caja.al,
    trazos: todos.map(({ n, c, g, a, b }) => ({ c, g: Math.round(g * 10) / 10, a: a ?? 1, b: Boolean(b), p: n.map((v, i) => Math.round((v - (i % 2 ? caja.y : caja.x)) * 10) / 10).join(",") }))
  });
  enVivo();
}

// ---------- Encuadrar una imagen dentro de su hueco ----------

const CON_IMAGEN = new Set(["equipo", "pokemon", "caidos", "lideres", "proximo", "imagen"]);
export const sePuedeEncuadrar = (capa) => Boolean(capa) && CON_IMAGEN.has(capa.tipo) && celdasDe(capa.id).length > 0;
export const encuadrando = () => encuadre;

function datosDeEncuadre() {
  const capa = encuadre && capaDe(encuadre.id);
  if (!capa) return null;
  const sitios = celdasDe(capa.id);
  const sitio = sitios.find((uno) => uno.clave === encuadre.clave && (uno.indice === encuadre.indice || !encuadre.clave)) || sitios.find((uno) => uno.clave === encuadre.clave);
  return sitio ? { capa, sitio, sitios } : null;
}

// Dónde se guarda: en la capa (una imagen, el próximo combate) o en los ajustes de ese Pokémon
export function ajusteActual() {
  const capa = encuadre && capaDe(encuadre.id);
  if (!capa) return null;
  if (!encuadre.clave) return { zoom: capa.zoom || 1, x: capa.despX || 0, y: capa.despY || 0, giro: capa.giroImagen || 0, espejo: Boolean(capa.espejo) };
  const suyo = (capa.ajustes || {})[encuadre.clave] || {};
  return { zoom: suyo.zoom || 1, x: suyo.x || 0, y: suyo.y || 0, giro: suyo.giro || 0, espejo: Boolean(suyo.espejo) };
}

const dosCifras = (n) => Math.round(n * 100) / 100;

export function ponerAjuste(cambios) {
  const capa = encuadre && capaDe(encuadre.id);
  if (!capa) return;
  const antes = ajusteActual();
  const a = { ...antes, ...cambios };
  // Solo el zoom: lo que hay en medio del hueco se queda en medio
  if ("zoom" in cambios && !("x" in cambios)) {
    a.x = (antes.x * a.zoom) / antes.zoom;
    a.y = (antes.y * a.zoom) / antes.zoom;
  }
  const limpio = { zoom: dosCifras(a.zoom), x: dosCifras(a.x), y: dosCifras(a.y), giro: redondo(a.giro), espejo: a.espejo };
  const igual = limpio.zoom === 1 && !limpio.x && !limpio.y && !limpio.giro && !limpio.espejo;
  if (!encuadre.clave) {
    Object.assign(capa, { zoom: limpio.zoom, despX: limpio.x, despY: limpio.y, giroImagen: limpio.giro, espejo: limpio.espejo });
    if (igual) delete capa.encajeAntes;
  } else {
    capa.ajustes = { ...(capa.ajustes || {}) };
    const { antes: como } = capa.ajustes[encuadre.clave] || {}; // (./piezas.js, encajeAlDia)
    if (como) limpio.antes = como;
    if (igual) delete capa.ajustes[encuadre.clave];
    else capa.ajustes[encuadre.clave] = limpio;
  }
  enVivo();
}

export function empezarEncuadre(capa, p = null) {
  const sitios = celdasDe(capa.id);
  if (!sitios.length) return;
  const suya = piezaElegida();
  let cual = (suya && sitios.find((uno) => uno.indice === suya.indice)) || sitios[0];
  if (p) {
    const d = dentroDeCapa(capa, p);
    cual = sitios.find(({ caja }) => d.x >= caja.x && d.x <= caja.x + caja.w && d.y >= caja.y && d.y <= caja.y + caja.h) || cual;
  }
  elegir([capa.id]);
  encuadre = { id: capa.id, clave: cual.clave, indice: cual.indice };
  seguirEncuadre();
  ponerHerramienta("mover");
  acercarse(capa, cual);
  repintar();
  avisa("encuadre");
}

// Si se estaba tocando una sola pieza, las opciones van con la que se encuadra
function seguirEncuadre() {
  const otra = piezaElegida() && piezasEn(encuadre.id).find((una) => una.indice === encuadre.indice);
  if (otra) elegirPieza(otra.clave);
}

// Un hueco pequeño se ve de cerca mientras se encuadra; al acabar, se vuelve adonde se estaba
function acercarse(capa, sitio, siempre = false) {
  const { caja: hueco } = sitio;
  const cabe = Math.min(raiz.clientWidth, raiz.clientHeight);
  const lado = Math.max(hueco.w, hueco.h);
  if (!siempre && lado * vista.zoom > cabe * 0.34) return;
  vistaAntes ||= { ...vista };
  const zoom = Math.max(vista.zoom, Math.min(4, (cabe * 0.44) / lado));
  const centro = enOverlay(capa, sitio, hueco.x + hueco.w / 2, hueco.y + hueco.h / 2);
  irAVista({ zoom, x: raiz.clientWidth / 2 - centro.x * zoom, y: raiz.clientHeight / 2 - centro.y * zoom, encajada: false });
}

export function acabarEncuadre() {
  if (!encuadre) return;
  encuadre = null;
  if (vistaAntes && raiz) irAVista(vistaAntes.encajada ? vistaEntera() : vistaAntes);
  vistaAntes = null;
  repintar();
  avisa("encuadre");
}

export function siguienteEncuadre(paso) {
  const datos = datosDeEncuadre();
  if (!datos || datos.sitios.length < 2) return;
  const i = datos.sitios.indexOf(datos.sitio);
  const otro = datos.sitios[(i + paso + datos.sitios.length) % datos.sitios.length];
  encuadre = { id: datos.capa.id, clave: otro.clave, indice: otro.indice };
  seguirEncuadre();
  if (vistaAntes) acercarse(datos.capa, otro, true);
  repintar();
  avisa("encuadre");
}

function pulsarEncuadre(e, p, coger) {
  const datos = datosDeEncuadre();
  if (!datos) return acabarEncuadre();
  const { capa, sitio, sitios } = datos;
  const asa = e.target.closest("[data-foto]");
  const comun = { ajuste: ajusteActual(), lugar: sitio, centro: enOverlay(capa, sitio, sitio.sitio.cx, sitio.sitio.cy) };
  if (asa) return coger({ tipo: asa.dataset.foto === "girar" ? "foto-giro" : "foto-zoom", ...comun });
  const d = dentroDeCapa(capa, p);
  const en = ({ x, y, w, h }) => d.x >= x && d.x <= x + w && d.y >= y && d.y <= y + h;
  if (en(sitio.caja)) return coger({ tipo: "foto", ...comun });
  const otro = sitios.find((uno) => en(uno.caja));
  if (otro) {
    encuadre = { id: capa.id, clave: otro.clave, indice: otro.indice };
    seguirEncuadre();
    repintar();
    avisa("encuadre");
    return coger({ tipo: "foto", ...comun, ajuste: ajusteActual(), centro: enOverlay(capa, otro, otro.sitio.cx, otro.sitio.cy) });
  }
  if (en(sitio.sitio)) return coger({ tipo: "foto", ...comun });
  return acabarEncuadre();
}

// Un punto de una celda (que puede ir girada, como las cartas), en el overlay
function enOverlay(capa, { celda, giroCelda }, x, y) {
  let q = { x, y };
  if (giroCelda) {
    const pie = { x: celda.x + celda.w / 2, y: celda.y + celda.h };
    const r = girado(x - pie.x, y - pie.y, giroCelda);
    q = { x: pie.x + r.x, y: pie.y + r.y };
  }
  const dx = (q.x - capa.an / 2) * (capa.voltearX ? -1 : 1);
  const dy = (q.y - capa.al / 2) * (capa.voltearY ? -1 : 1);
  const r = girado(dx, dy, capa.giro || 0);
  return { x: capa.x + capa.an / 2 + r.x, y: capa.y + capa.al / 2 + r.y };
}

function alDobleClic(e) {
  if (herramienta !== "mover" || encuadre || e.target.closest("button, [data-asa]")) return;
  const p = puntoDe(e);
  const mia = capaElegida();
  const capa = mia && enSuCaja(mia, p) ? mia : capaEn(p);
  if (!capa) return;
  // Dentro de un grupo, primero se elige la capa suelta
  if (capa.grupo && elegidas.length > 1) return elegir([capa.id]);
  elegir([capa.id]);
  if (sePuedeEncuadrar(capa)) {
    if (Date.now() - clics.cuando < 900) elegirPieza(clics.pieza);
    return empezarEncuadre(capa, p);
  }
  if (capa.tipo === "imagen" && !capa.src) return avisa("biblioteca");
  if (capa.tipo === "texto") return avisa("escribir");
  return avisa("separar");
}

let guardarRueda = null;
function alRodar(e) {
  e.preventDefault();
  if (encuadre && !e.ctrlKey && !e.metaKey) {
    ponerAjuste({ zoom: Math.max(0.1, Math.min(8, ajusteActual().zoom * Math.exp(-e.deltaY * 0.0012))) });
    clearTimeout(guardarRueda);
    guardarRueda = setTimeout(() => apuntar("Encuadrar"), 400);
    return;
  }
  if (e.ctrlKey || e.metaKey || e.altKey) return ponerZoom(vista.zoom * Math.exp(-(e.deltaY || e.deltaX) * 0.0016), enPantalla(e));
  const linea = e.deltaMode === 1 ? 18 : 1;
  if (e.shiftKey && !e.deltaX) return correrVista(-e.deltaY * linea, 0);
  return correrVista(-e.deltaX * linea, -e.deltaY * linea);
}

export function teclaEspacio(baja) {
  conEspacio = baja;
  if (raiz) raiz.classList.toggle("con-espacio", baja);
}

// ---------- Lo de encima: selección, guías, encuadre ----------

const ASAS = ["nw", "n", "ne", "e", "se", "s", "sw", "w"];

export function resaltar(ids) {
  if (ids.join() === resaltada.join()) return;
  resaltada = ids;
  pintarEncima();
}

const caja = (c, clase, dentro = "", giro = 0) => {
  const z = vista.zoom;
  return `<div class="${clase}" style="left:${vista.x + c.x * z}px;top:${vista.y + c.y * z}px;width:${c.an * z}px;height:${c.al * z}px${giro ? `;transform:rotate(${giro}deg)` : ""}">${dentro}</div>`;
};

function pintarEncima() {
  if (!encima || !abierto) return;
  const z = vista.zoom;
  const trozos = [];
  if (ajustesVista.cuadricula && z * ajustesVista.paso > 4) {
    trozos.push(`<div class="ov-cuadricula" style="left:${vista.x}px;top:${vista.y}px;width:${abierto.ancho * z}px;height:${abierto.alto * z}px;background-size:${ajustesVista.paso * z}px ${ajustesVista.paso * z}px"></div>`);
  }
  for (const eje of ["x", "y"]) {
    guias[eje].forEach((valor, i) => trozos.push(`<i class="ov-guia-propia ${eje}" data-eje="${eje}" data-i="${i}" style="${eje === "x" ? "left" : "top"}:${vista[eje] + valor * z}px"></i>`));
  }
  for (const id of resaltada) {
    const capa = capaDe(id);
    if (capa && !elegidas.includes(id)) trozos.push(caja(capa, "ov-resalte", "", capa.giro));
  }
  if (encuadre) trozos.push(pintarEncuadre());
  else {
    const capas = capasElegidas();
    const quieta = gesto && gesto.tipo === "mover" && gesto.movido;
    // En una muy pequeña, los tiradores van por fuera: si no, la taparían y no habría de dónde cogerla
    const chica = (w, h) => (Math.min(w, h) * z < 40 ? "chica" : "");
    const asas = (bloqueada, w, h) => {
      if (bloqueada || quieta || ["pincel", "goma"].includes(herramienta)) return "";
      // (y donde no caben los de los lados, solo las esquinas)
      const cuales = ASAS.filter((asa) => asa.length === 2 || ((asa === "n" || asa === "s" ? w : h) * z > 44));
      return `<span class="ov-asa-giro" data-asa="girar" title="${t("overlay|Girar")}"></span>${cuales.map((asa) => `<span class="ov-asa" data-asa="${asa}"></span>`).join("")}`;
    };
    if (capas.length === 1) {
      const [capa] = capas;
      const suya = pieza && piezasEn(capa.id).find((una) => una.clave === pieza);
      trozos.push(caja(capa, `ov-seleccion ${capa.bloqueada ? "bloqueada" : ""} ${suya ? "con-pieza" : ""} ${chica(capa.an, capa.al)}`, asas(capa.bloqueada, capa.an, capa.al), capa.giro));
      if (suya) {
        // (por su centro: así vale en una capa girada o volteada y en una carta del abanico)
        const { celda: { x, y, w, h }, giroCelda } = suya;
        const m = enOverlay(capa, suya, x + w / 2, y + h / 2);
        const sentido = Boolean(capa.voltearX) === Boolean(capa.voltearY) ? 1 : -1;
        trozos.push(caja({ x: m.x - w / 2, y: m.y - h / 2, an: w, al: h }, "ov-pieza-elegida", "", (capa.giro || 0) + sentido * giroCelda));
      }
    } else if (capas.length) {
      for (const capa of capas) trozos.push(caja(capa, "ov-seleccion fina", "", capa.giro));
      const sueltas = capas.filter((capa) => !capa.bloqueada);
      if (sueltas.length) {
        const c = cajaDeVarias(sueltas);
        trozos.push(caja(c, `ov-seleccion ${chica(c.an, c.al)}`, asas(false, c.an, c.al)));
      }
    }
  }
  for (const iman of imanes) trozos.push(`<i class="ov-guia ${iman.eje}" style="${iman.eje === "x" ? "left" : "top"}:${vista[iman.eje] + iman.valor * z}px"></i>`);
  if (gesto && gesto.marco) trozos.push(caja(gesto.marco, "ov-marco"));
  if (gesto && gesto.letrero) {
    const c = gesto.marco || (capasElegidas().length ? cajaDeVarias(capasElegidas()) : null);
    if (c) trozos.push(`<b class="ov-letrero" style="left:${vista.x + (c.x + c.an / 2) * z}px;top:${vista.y + (c.y + c.al) * z + 10}px">${gesto.letrero}</b>`);
  }
  if (cursorEn && ["pincel", "goma"].includes(herramienta)) {
    const lado = Math.max(3, (herramienta === "goma" ? util.goma : util.grosor) * z);
    trozos.push(`<i class="ov-punta" style="left:${cursorEn.x}px;top:${cursorEn.y}px;width:${lado}px;height:${lado}px;--c:${herramienta === "goma" ? "transparent" : claro(util.color, 0)}"></i>`);
  }
  encima.innerHTML = trozos.join("");
  if (encuadre) ponerFantasma();
  pintarReglas();
}

// La imagen entera, medio transparente, por donde el hueco no la enseña (también fuera del overlay)
const fantasma = document.createElement("canvas");
let fantasmaDe = "";
fantasma.className = "ov-fantasma";
function ponerFantasma() {
  const marco = encima.querySelector(".ov-encuadre-foto");
  const datos = marco && datosDeEncuadre();
  if (!datos) return;
  const { capa, sitio: { img, sitio, caja: hueco, giro, espejo, pixel } } = datos;
  const w = img.naturalWidth || img.width || 512;
  const h = img.naturalHeight || img.height || 512;
  const clave = `${img.src || ""}|${espejo}`;
  if (clave !== fantasmaDe || !img.src) {
    fantasmaDe = clave;
    fantasma.width = w;
    fantasma.height = h;
    const ctx = fantasma.getContext("2d");
    if (espejo) ctx.setTransform(-1, 0, 0, 1, w, 0);
    ctx.drawImage(img, 0, 0, w, h);
  }
  // El hueco, en las medidas de la imagen (que puede ir girada): ahí ya se ve la de verdad
  const z = vista.zoom;
  const esquinas = [[0, 0], [hueco.w, 0], [hueco.w, hueco.h], [0, hueco.h]].map(([x, y]) => {
    const p = girado(hueco.x + x - sitio.cx, hueco.y + y - sitio.cy, -giro);
    return `${((sitio.cx + p.x - sitio.x) * z).toFixed(1)} ${((sitio.cy + p.y - sitio.y) * z).toFixed(1)}`;
  });
  fantasma.style.clipPath = `path(evenodd, "M0 0H${sitio.w * z}V${sitio.h * z}H0ZM${esquinas.join("L")}Z")`;
  fantasma.style.imageRendering = pixel ? "pixelated" : "";
  fantasma.style.transform = `scale(${capa.voltearX ? -1 : 1}, ${capa.voltearY ? -1 : 1})`;
  marco.prepend(fantasma);
}

function pintarEncuadre() {
  const datos = datosDeEncuadre();
  if (!datos) return "";
  const { capa, sitio, sitios } = datos;
  const sentido = Boolean(capa.voltearX) === Boolean(capa.voltearY) ? 1 : -1; // volteada, gira al revés
  const cuadro = (c, clase, dentro = "", giro = 0, centro = null) => {
    // Cada caja, por su centro: así vale para capas y celdas giradas
    const m = enOverlay(capa, sitio, centro ? centro.x : c.x + c.w / 2, centro ? centro.y : c.y + c.h / 2);
    return caja({ x: m.x - c.w / 2, y: m.y - c.h / 2, an: c.w, al: c.h }, clase, dentro, (capa.giro || 0) + sentido * ((sitio.giroCelda || 0) + giro));
  };
  const { x, y, w, h, cx, cy } = sitio.sitio;
  const foto = girado(x + w / 2 - cx, y + h / 2 - cy, sitio.giro);
  const otros = sitios.filter((uno) => uno !== sitio && !uno.giroCelda).map((uno) => cuadro(uno.caja, "ov-encuadre-otro")).join("");
  return `${otros}
    ${cuadro({ x, y, w, h }, "ov-encuadre-foto", `<span class="ov-asa-giro" data-foto="girar"></span>${["nw", "ne", "se", "sw"].map((asa) => `<span class="ov-asa" data-asa-foto="${asa}" data-foto="zoom"></span>`).join("")}`, sitio.giro, { x: cx + foto.x, y: cy + foto.y })}
    ${cuadro(sitio.caja, "ov-encuadre-hueco")}`;
}

// Quién se está encuadrando y cuántos hay (para la barrita de abajo)
export function infoEncuadre() {
  const datos = datosDeEncuadre();
  if (!datos) return null;
  return { nombre: datos.sitio.nombre || t("Imagen"), cuantos: datos.sitios.length, ...ajusteActual() };
}

// ---------- Reglas ----------

function pintarReglas(raton = null) {
  reglas.hidden = !ajustesVista.reglas;
  if (!ajustesVista.reglas) return;
  const w = raiz.clientWidth;
  const h = raiz.clientHeight;
  const r = window.devicePixelRatio || 1;
  if (reglas.width !== Math.round(w * r) || reglas.height !== Math.round(h * r)) {
    reglas.width = Math.round(w * r);
    reglas.height = Math.round(h * r);
  }
  const estilo = getComputedStyle(raiz);
  const ctx = reglas.getContext("2d");
  ctx.setTransform(r, 0, 0, r, 0, 0);
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = estilo.getPropertyValue("--t-fondo-2") || "#2a2827";
  ctx.fillRect(0, 0, w, 20);
  ctx.fillRect(0, 0, 20, h);
  ctx.strokeStyle = ctx.fillStyle = estilo.getPropertyValue("--t-gris") || "#a19d9b";
  ctx.lineWidth = 1;
  ctx.font = "9px system-ui, sans-serif";
  const paso = [5, 10, 20, 50, 100, 200, 500, 1000].find((n) => n * vista.zoom >= 48) || 2000;
  ctx.beginPath();
  for (const [largo, desde] of [[w, vista.x], [h, vista.y]]) {
    const enX = largo === w && desde === vista.x;
    for (let v = Math.floor((20 - desde) / vista.zoom / paso) * paso; v * vista.zoom + desde < largo; v += paso / 5) {
      const s = Math.round(v * vista.zoom + desde) + 0.5;
      if (s < 20) continue;
      const grande = Math.abs(v / paso - Math.round(v / paso)) < 0.01;
      const corta = grande ? 6 : 14;
      if (enX) {
        ctx.moveTo(s, corta);
        ctx.lineTo(s, 20);
        if (grande) ctx.fillText(String(Math.round(v)), s + 3, 10);
      } else {
        ctx.moveTo(corta, s);
        ctx.lineTo(20, s);
        if (grande) {
          ctx.save();
          ctx.translate(10, s + 3);
          ctx.rotate(Math.PI / 2);
          ctx.fillText(String(Math.round(v)), 0, 0);
          ctx.restore();
        }
      }
    }
  }
  ctx.stroke();
  if (raton) {
    ctx.strokeStyle = "#ff3df0";
    ctx.beginPath();
    ctx.moveTo(raton.x, 0);
    ctx.lineTo(raton.x, 20);
    ctx.moveTo(0, raton.y);
    ctx.lineTo(20, raton.y);
    ctx.stroke();
  }
}

export function quitarGuias() {
  guias = { x: [], y: [] };
  guardarLocal(`nuzthelocke-overlays-guias-${abierto.id}`, guias);
  pintarEncima();
}
export const hayGuias = () => guias.x.length + guias.y.length > 0;

// Lo que un tipo de capa puede llevar dentro (para el menú)
export const tieneImagen = (capa) => CON_IMAGEN.has(capa.tipo) && Boolean(TIPOS[capa.tipo]);

export function quitarEncuadre() {
  if (encuadre) cambiar("Quitar el encuadre", () => ponerAjuste({ zoom: 1, x: 0, y: 0, giro: 0, espejo: false }), { panel: true });
}
