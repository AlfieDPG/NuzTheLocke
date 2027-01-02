// ---------- Editor de overlays: lo que se hace con las capas ----------
//
// Añadir, duplicar, borrar, ordenar, agrupar, alinear, repartir, voltear, copiar y pegar (también solo el
// estilo), separar una capa en sus elementos, poner un tema... Todo pasa por cambiar() de ./estado.js: cada cosa
// es un paso del historial. Lo llaman la barra, los menús, los atajos y los paneles.

import {
  abierto, elegidas, copia, redondo, capaDe, capasElegidas, capaElegida, delGrupo, elegir, cambiar, caben, temaDelOverlay, nombreDeCapa, datosActuales, piezaElegida, elegirPieza
} from "./estado.js";
import { TIPOS, capaNueva, idNuevo, cambiosDe, opcionesDePieza, propsDeTipo } from "./capas.js";
import { comoSeVe, escribirEn, quitarLoSuyo, ponerATodas, enLosPropios, esEfecto, cajaSuya } from "./piezas.js";
import { elementosDe } from "./pintar.js";
import { TEMAS, vestir, variar } from "./temas.js";
import { FORMAS } from "./formas.js";
import { capasDeLetrero } from "./letreros.js";
import { idioma, t } from "../comun/idioma.js";

// ---------- Medidas ----------

// La caja recta que ocupa una capa (girada, la que la rodea)
export function cajaDe(capa) {
  if (!capa.giro) return { x: capa.x, y: capa.y, an: capa.an, al: capa.al };
  const a = (capa.giro * Math.PI) / 180;
  const an = Math.abs(capa.an * Math.cos(a)) + Math.abs(capa.al * Math.sin(a));
  const al = Math.abs(capa.an * Math.sin(a)) + Math.abs(capa.al * Math.cos(a));
  return { x: capa.x + (capa.an - an) / 2, y: capa.y + (capa.al - al) / 2, an, al };
}

export function cajaDeVarias(capas) {
  // (una imagen dentro de su caja no asoma: la medida la da la caja)
  const sueltas = capas.filter((capa) => !(capa.enCaja && capas.includes(cajaSuya(abierto.capas, capa))));
  const cajas = sueltas.map(cajaDe);
  const x = Math.min(...cajas.map((c) => c.x));
  const y = Math.min(...cajas.map((c) => c.y));
  return { x, y, an: Math.max(...cajas.map((c) => c.x + c.an)) - x, al: Math.max(...cajas.map((c) => c.y + c.al)) - y };
}

// Las elegidas que se dejan mover
export const libres = () => capasElegidas().filter((capa) => !capa.bloqueada);

// Lo que se agranda con la capa al escalarla entera
const CON_LA_CAPA = { tamano: 6, grosor: 0, radio: 0, separacion: 0, grosorBorde: 0, grosorContorno: 0, grosorContorno2: 0, relieve: 0, imgTrazo: 0 };
export function escalarCapa(capa, original, e) {
  if (capa.marco) return; // (un cacho de otra se agranda entero, con lo que lleve)
  const escalar = (nueva, antes) => {
    for (const [prop, minimo] of Object.entries(CON_LA_CAPA)) {
      if (typeof antes[prop] === "number" && antes[prop]) nueva[prop] = Math.max(minimo, Math.round(antes[prop] * e * 10) / 10);
    }
  };
  escalar(capa, original);
  enLosPropios(capa, original, escalar);
}

// ---------- Añadir ----------

// Dónde cae una nueva: en el centro del lienzo (o en «en») y sin salirse de él
function colocarNueva(capa, en) {
  const e = Math.min(1, (abierto.ancho * 0.96) / capa.an, (abierto.alto * 0.96) / capa.al);
  if (e < 1) {
    escalarCapa(capa, { ...capa }, e);
    capa.an = redondo(capa.an * e);
    capa.al = redondo(capa.al * e);
  }
  const centro = en || { x: abierto.ancho / 2, y: abierto.alto / 2 };
  capa.x = redondo(centro.x - capa.an / 2);
  capa.y = redondo(centro.y - capa.al / 2);
}

// Encima de la elegida (o de todo), con el tema del overlay
export function meterCapas(nombre, capas, { alFondo = false } = {}) {
  if (!caben(capas.length)) return false;
  cambiar(nombre, () => {
    const ultima = capasElegidas().pop();
    const donde = alFondo ? 0 : ultima && !ultima.grupo && ultima.tipo !== "fondo" ? abierto.capas.indexOf(ultima) + 1 : abierto.capas.length;
    abierto.capas.splice(donde, 0, ...capas);
  });
  elegir(capas.map((capa) => capa.id));
  return true;
}

// variante: una de TIPOS[tipo].variantes; cambios: lo que mande por encima; en: el punto del centro
export function anadir(tipo, { variante = null, cambios = {}, en = null, conTema = true } = {}) {
  let capa = capaNueva(tipo, 0, 0);
  if (conTema) capa = vestir(capa, temaDelOverlay());
  if (variante) capa = variar(capa, cambiosDe(variante, capa));
  // Una forma: con su medida, si la tiene, y para siempre (un tema no la cambia por otra)
  const { medida } = (tipo === "forma" && FORMAS[cambios.silueta]) || {};
  if (medida) [capa.an, capa.al] = medida;
  Object.assign(capa, cambios);
  if (tipo === "forma" && cambios.silueta) capa.suForma = true;
  if (tipo === "fondo") Object.assign(capa, { x: 0, y: 0, an: abierto.ancho, al: abierto.alto });
  else if (!("x" in cambios)) colocarNueva(capa, en);
  return meterCapas("Añadir", [capa], { alFondo: tipo === "fondo" }) ? capa : null;
}

// Un letrero (./letreros.js): sus capas, en un grupo
export function anadirLetrero(letrero, en = null) {
  const e = Math.min(1, (abierto.ancho * 0.9) / letrero.an, (abierto.alto * 0.9) / letrero.al);
  const capas = capasDeLetrero(letrero, temaDelOverlay(), en || { x: abierto.ancho / 2, y: abierto.alto / 2 });
  const { x, y, an, al } = cajaDeVarias(capas);
  if (e < 1) {
    for (const capa of capas) {
      const antes = { ...capa };
      escalarCapa(capa, antes, e);
      Object.assign(capa, { an: redondo(antes.an * e), al: redondo(antes.al * e), x: redondo(x + an / 2 + (antes.x - x - an / 2) * e), y: redondo(y + al / 2 + (antes.y - y - al / 2) * e) });
    }
  }
  return meterCapas("Añadir", capas);
}

// ---------- Duplicar, borrar, copiar y pegar ----------

// Copias con ids nuevos (y los grupos, también nuevos: si no, se mezclarían con los de antes)
function copiasDe(capas, corre = 0) {
  const grupos = {};
  return capas.map((capa) => {
    const otra = { ...copia(capa), id: idNuevo(), x: capa.x + corre, y: capa.y + corre };
    if (otra.grupo) otra.grupo = grupos[otra.grupo] ||= idNuevo();
    return otra;
  });
}

export function duplicar({ corre = 24, nombre = "Duplicar" } = {}) {
  const capas = capasElegidas();
  if (!capas.length || !caben(capas.length)) return [];
  const otras = copiasDe(capas, corre);
  cambiar(nombre, () => abierto.capas.splice(abierto.capas.indexOf(capas[capas.length - 1]) + 1, 0, ...otras));
  elegir(otras.map((capa) => capa.id));
  return otras;
}

export function borrar() {
  const fuera = new Set(libres().map((capa) => capa.id));
  if (!fuera.size) return;
  cambiar("Borrar", () => (abierto.capas = abierto.capas.filter((capa) => !fuera.has(capa.id))));
}

// Con una pieza elegida, «borrar» es quitar esa de la vista: no se borra el equipo entero
export function borrarLoElegido() {
  if (!piezaElegida()) return borrar();
  ocultarPieza(true);
  return elegirPieza("");
}

// ---------- Una sola pieza ----------

const conPieza = (nombre, hacer) => {
  const pieza = piezaElegida();
  if (pieza) cambiar(pieza.nombre ? `${t(nombre)}: ${pieza.nombre}` : nombre, () => hacer(capaElegida(), pieza));
};
export const ocultarPieza = (si) => conPieza(si ? "Ocultar" : "Enseñar", (capa, pieza) => (si ? escribirEn(capa, { pieza }, { oculta: true }) : quitarLoSuyo(capa, pieza, "oculta")));
// (en una opción, en varias o en todas)
export const comoLosDemas = (props = "", parte = "") => conPieza("Como los demás", (capa, pieza) => [].concat(props).forEach((prop) => quitarLoSuyo(capa, pieza, prop, parte)));
export const paraTodos = () => conPieza("Poner a todos", ponerATodas);

let portapapeles = [];
let pegadas = 0;
export const hayCopiadas = () => portapapeles.length > 0;

export function copiar() {
  portapapeles = copia(capasElegidas());
  pegadas = 0;
  return portapapeles.length;
}

export function cortar() {
  if (copiar()) borrar();
}

export function pegar() {
  if (!portapapeles.length) return;
  pegadas += 1;
  meterCapas("Pegar", copiasDe(portapapeles, pegadas * 24));
}

// ---------- El estilo ----------

// Lo que NO es estilo: dónde está, qué es y qué cuenta
const NO_ESTILO = new Set([
  "id", "tipo", "propios", "x", "y", "an", "al", "giro", "oculta", "bloqueada", "nombreCapa", "grupo", "nombreGrupo", "recortada", "voltearX", "voltearY", "rol", "sinTema",
  "texto", "src", "campo", "titulo", "antes", "despues", "posicion", "maximo", "cuales", "columnas", "ajustes", "trazos", "anB", "alB", "zoom", "despX", "despY",
  "giroImagen", "espejo", "textoTope", "estilo", "disposicion", "tamano", "tamanoTema", "imagen", "solo", "trozo", "marco", "de", "cuenta", "desde",
  "encaje", "encajeAntes", "imagenEntera", "enCaja", "para", "colocadas"
]);
let estilo = null;
export const hayEstilo = () => Boolean(estilo);

export function copiarEstilo() {
  const capa = capaElegida();
  const pieza = piezaElegida();
  if (capa) estilo = Object.fromEntries(Object.entries(copia(pieza ? comoSeVe(capa, pieza.propio || {}) : capa)).filter(([prop]) => !NO_ESTILO.has(prop)));
}

export function pegarEstilo() {
  const capas = libres();
  if (!estilo || !capas.length) return;
  // En una pieza, solo lo que puede ser suyo
  if (piezaElegida()) {
    conPieza("Pegar estilo", (capa, pieza) => {
      const valen = opcionesDePieza(capa.tipo);
      escribirEn(capa, { pieza }, copia(Object.fromEntries(Object.entries(estilo).filter(([prop]) => valen.has(prop)))));
    });
    return;
  }
  cambiar("Pegar estilo", () => {
    for (const capa of capas) {
      const definicion = TIPOS[capa.tipo].nueva();
      // Solo lo que esa capa sabe usar (y los efectos y ajustes, que valen para todas)
      for (const [prop, valor] of Object.entries(estilo)) if (prop in definicion || prop in capa || /^(ef|f)[A-Z]/.test(prop) || ["efectos", "opacidad", "fusion"].includes(prop)) capa[prop] = copia(valor);
    }
  });
}

// Otra manera de enseñar lo mismo (o solo una de sus piezas)
export function ponerVariante(capas, variante) {
  if (piezaElegida()) {
    conPieza(variante.nombre, (capa, pieza) => {
      const antes = { ...comoSeVe(capa, pieza.propio || {}), tipo: "pokemon" };
      const despues = variar(antes, variante.cambios);
      const cambios = { ...variante.cambios };
      // (la letra puede cambiar de color según dónde quede)
      for (const prop of ["color", "contorno", "grosorContorno", "placaColor"]) if (despues[prop] !== antes[prop]) cambios[prop] = despues[prop];
      delete cambios.disposicion;
      escribirEn(capa, { pieza }, cambios);
    });
    return;
  }
  cambiar(variante.nombre, () => {
    for (const capa of capas) Object.assign(capa, variar(capa, cambiosDe(variante, capa)));
  });
}

export function ponerTema(id, { formas = true, soloElegidas = false } = {}) {
  if (!TEMAS[id]) return;
  const cuales = soloElegidas ? new Set(elegidas) : null;
  cambiar(`${t("Tema")}: ${t(TEMAS[id].nombre)}`, () => {
    abierto.capas = abierto.capas.map((capa) => (cuales && !cuales.has(capa.id) ? capa : vestir(capa, id, { formas })));
  });
}

// Otro diseño, con el tema que lleve
export function ponerDiseno(nombre, capas) {
  cambiar(`${t("Diseño")}: ${nombre}`, () => (abierto.capas = capas));
  elegir([]);
}

// ---------- El orden ----------
//
// Las capas de un grupo van siempre seguidas: al mover una suelta por encima de un grupo, lo salta entero.

// En trozos: cada capa suelta o cada grupo
export function trozos(capas = abierto.capas) {
  const salida = [];
  for (const capa of capas) {
    const ultimo = salida[salida.length - 1];
    if (capa.grupo && ultimo && ultimo.grupo === capa.grupo) ultimo.capas.push(capa);
    else salida.push({ grupo: capa.grupo || "", capas: [capa] });
  }
  return salida;
}

// a: "arriba", "abajo", "encima" (del todo) o "debajo" (del todo)
export function ordenar(a) {
  const mias = new Set(elegidas);
  if (!mias.size) return;
  const nombre = { arriba: "Subir", abajo: "Bajar", encima: "Traer al frente", debajo: "Enviar al fondo" }[a];
  // Una (o varias) de dentro de un grupo se mueven dentro de él
  const grupo = capasElegidas()[0].grupo;
  const dentro = grupo && capasElegidas().every((capa) => capa.grupo === grupo) && capasElegidas().length < delGrupo(grupo).length;
  const lista = dentro ? delGrupo(grupo).map((capa) => ({ capas: [capa] })) : trozos();
  const mio = (trozo) => trozo.capas.some((capa) => mias.has(capa.id));
  if (a === "encima" || a === "debajo") {
    const mios = lista.filter(mio);
    const otros = lista.filter((trozo) => !mio(trozo));
    // Nada queda por debajo del fondo
    const fondo = !dentro && a === "debajo" && otros[0] && otros[0].capas[0].tipo === "fondo" ? [otros.shift()] : [];
    lista.splice(0, lista.length, ...(a === "encima" ? [...otros, ...mios] : [...fondo, ...mios, ...otros]));
  } else if (a === "arriba") {
    for (let i = lista.length - 2; i >= 0; i--) if (mio(lista[i]) && !mio(lista[i + 1])) [lista[i], lista[i + 1]] = [lista[i + 1], lista[i]];
  } else {
    for (let i = 1; i < lista.length; i++) if (mio(lista[i]) && !mio(lista[i - 1])) [lista[i], lista[i - 1]] = [lista[i - 1], lista[i]];
  }
  const nuevas = lista.flatMap((trozo) => trozo.capas);
  cambiar(nombre, () => {
    if (!dentro) abierto.capas = nuevas;
    else {
      const donde = abierto.capas.findIndex((capa) => capa.grupo === grupo);
      abierto.capas.splice(donde, nuevas.length, ...nuevas);
    }
  });
}

// Soltar capas en la lista: ids delante o detrás de otra (en el orden del overlay). grupo: en cuál caen
export function llevarA(ids, idDestino, encima, grupo = "") {
  const mueve = new Set(ids);
  if (mueve.has(idDestino)) return;
  cambiar("overlay|Ordenar", () => {
    const quitadas = abierto.capas.filter((capa) => mueve.has(capa.id));
    const quedan = abierto.capas.filter((capa) => !mueve.has(capa.id));
    let donde = quedan.findIndex((capa) => capa.id === idDestino);
    const destino = quedan[donde];
    const nombreGrupo = grupo ? (quedan.find((capa) => capa.grupo === grupo) || {}).nombreGrupo : "";
    // Un grupo entero que se mueve sigue siendo el mismo grupo (y no se mete en otro)
    const enteros = quitadas.every((capa) => capa.grupo) && new Set(quitadas.map((capa) => capa.grupo)).size === 1 && !quedan.some((capa) => capa.grupo === quitadas[0].grupo);
    if (!enteros) {
      for (const capa of quitadas) {
        if (grupo) Object.assign(capa, { grupo, nombreGrupo });
        else {
          delete capa.grupo;
          delete capa.nombreGrupo;
        }
      }
    }
    // Junto a un grupo en el que no se entra: por fuera de él
    if (destino.grupo && (destino.grupo !== grupo || enteros)) {
      const suyas = quedan.map((capa, i) => (capa.grupo === destino.grupo ? i : -1)).filter((i) => i >= 0);
      donde = encima ? suyas[suyas.length - 1] : suyas[0];
    }
    quedan.splice(encima ? donde + 1 : donde, 0, ...quitadas);
    abierto.capas = quedan;
  }, { panel: false });
}

// ---------- Grupos ----------

export function agrupar() {
  const capas = capasElegidas();
  if (capas.length < 2) return;
  const grupo = idNuevo();
  const cuantos = new Set(abierto.capas.map((capa) => capa.grupo).filter(Boolean)).size;
  cambiar("Agrupar", () => {
    const mias = new Set(capas.map((capa) => capa.id));
    const ultima = abierto.capas.indexOf(capas[capas.length - 1]);
    const antes = abierto.capas.slice(0, ultima + 1).filter((capa) => !mias.has(capa.id));
    const despues = abierto.capas.slice(ultima + 1);
    for (const capa of capas) Object.assign(capa, { grupo, nombreGrupo: `${t("Grupo")} ${cuantos + 1}` });
    // Si la de encima estaba dentro de otro grupo, el nuevo se pone después de lo que quede de él
    const partido = antes.length && despues.length && antes[antes.length - 1].grupo && antes[antes.length - 1].grupo === despues[0].grupo ? despues[0].grupo : "";
    const resto = partido ? despues.filter((capa) => capa.grupo === partido) : [];
    abierto.capas = [...antes, ...resto, ...capas, ...despues.filter((capa) => !partido || capa.grupo !== partido)];
  });
}

export function desagrupar() {
  const grupos = new Set(capasElegidas().map((capa) => capa.grupo).filter(Boolean));
  if (!grupos.size) return;
  cambiar("Desagrupar", () => {
    for (const capa of abierto.capas) {
      if (!grupos.has(capa.grupo)) continue;
      delete capa.grupo;
      delete capa.nombreGrupo;
    }
  });
}

// ---------- Alinear, repartir, voltear ----------

// Un grupo entero elegido se mueve de una pieza
function bloques() {
  const capas = libres();
  const salida = [];
  for (const capa of capas) {
    const suyo = capa.grupo && delGrupo(capa.grupo).every((otra) => elegidas.includes(otra.id)) ? salida.find((b) => b.grupo === capa.grupo) : null;
    if (suyo) suyo.capas.push(capa);
    else salida.push({ grupo: capa.grupo || "", capas: [capa] });
  }
  return salida.map((bloque) => ({ ...bloque, caja: cajaDeVarias(bloque.capas) }));
}

const correr = (bloque, dx, dy) => {
  for (const capa of bloque.capas) {
    capa.x = redondo(capa.x + dx);
    capa.y = redondo(capa.y + dy);
  }
};

// Una sola, con el lienzo; varias, entre ellas
export function alinear(como) {
  const lista = bloques();
  if (!lista.length) return;
  const r = lista.length > 1 ? cajaDeVarias(lista.flatMap((bloque) => bloque.capas)) : { x: 0, y: 0, an: abierto.ancho, al: abierto.alto };
  cambiar("Alinear", () => {
    for (const bloque of lista) {
      const c = bloque.caja;
      const dx = { izquierda: r.x - c.x, centroX: r.x + r.an / 2 - c.x - c.an / 2, derecha: r.x + r.an - c.x - c.an }[como] || 0;
      const dy = { arriba: r.y - c.y, centroY: r.y + r.al / 2 - c.y - c.al / 2, abajo: r.y + r.al - c.y - c.al }[como] || 0;
      correr(bloque, dx, dy);
    }
  });
}

// El mismo hueco entre todas
export function repartir(eje) {
  const [pos, lado] = eje === "x" ? ["x", "an"] : ["y", "al"];
  const lista = bloques().sort((uno, otro) => uno.caja[pos] - otro.caja[pos]);
  if (lista.length < 3) return;
  const fin = Math.max(...lista.map(({ caja }) => caja[pos] + caja[lado]));
  const ocupa = lista.reduce((suma, { caja }) => suma + caja[lado], 0);
  const hueco = (fin - lista[0].caja[pos] - ocupa) / (lista.length - 1);
  cambiar("Repartir", () => {
    let va = lista[0].caja[pos];
    for (const bloque of lista) {
      const d = va - bloque.caja[pos];
      correr(bloque, eje === "x" ? d : 0, eje === "x" ? 0 : d);
      va += bloque.caja[lado] + hueco;
    }
  });
}

export function voltear(eje) {
  const capas = libres();
  if (!capas.length) return;
  const caja = cajaDeVarias(capas);
  const prop = eje === "x" ? "voltearX" : "voltearY";
  cambiar("Voltear", () => {
    for (const capa of capas) {
      capa[prop] = !capa[prop];
      if (capa.giro) capa.giro = -capa.giro;
      // Varias: también cambian de lado entre ellas
      if (capas.length > 1) {
        if (eje === "x") capa.x = redondo(caja.x * 2 + caja.an - capa.x - capa.an);
        else capa.y = redondo(caja.y * 2 + caja.al - capa.y - capa.al);
      }
    }
  });
}

export function llenarLienzo() {
  const capas = libres();
  if (!capas.length) return;
  cambiar("Llenar el lienzo", () => {
    for (const capa of capas) Object.assign(capa, { x: 0, y: 0, an: abierto.ancho, al: abierto.alto, giro: 0 });
  });
}

export function mover(dx, dy) {
  const capas = libres();
  if (!capas.length) return;
  cambiar("Mover", () => {
    for (const capa of capas) {
      capa.x += dx;
      capa.y += dy;
    }
  });
}

// ---------- Ver, bloquear, recortar, nombre ----------

export function poner(nombre, ids, cambios) {
  cambiar(nombre, () => {
    for (const id of ids) Object.assign(capaDe(id) || {}, cambios);
  });
}

export function alternar(prop, ids, nombres) {
  const capas = ids.map(capaDe).filter(Boolean);
  if (!capas.length) return;
  const pone = !capas.every((capa) => capa[prop]);
  poner(pone ? nombres[0] : nombres[1], ids, { [prop]: pone });
}
export const alternarOculta = (ids) => alternar("oculta", ids, ["Ocultar", "Enseñar"]);
export const alternarBloqueo = (ids) => alternar("bloqueada", ids, ["overlay|Bloquear", "overlay|Desbloquear"]);

// Máscara de recorte: solo se ve donde haya algo de la de debajo (la primera de abajo no tiene a quién)
export function alternarRecorte() {
  const ids = capasElegidas().filter((capa) => abierto.capas.indexOf(capa) > 0).map((capa) => capa.id);
  alternar("recortada", ids, ["Crear máscara de recorte", "Soltar máscara de recorte"]);
}

export function renombrar(id, nombre) {
  const capa = capaDe(id);
  if (!capa) return;
  const limpio = nombre.trim().slice(0, 60);
  cambiar("Cambiar el nombre", () => {
    if (limpio && limpio !== nombreDeCapa({ ...capa, nombreCapa: "" })) capa.nombreCapa = limpio;
    else delete capa.nombreCapa;
  });
}

export function renombrarGrupo(grupo, nombre) {
  const limpio = nombre.trim().slice(0, 60);
  if (limpio) cambiar("Cambiar el nombre", () => delGrupo(grupo).forEach((capa) => (capa.nombreGrupo = limpio)));
}

// ---------- Separar ----------
//
// Una capa, en las cosas de las que está hecha, cada una en la suya y todas en un grupo: un equipo, en sus
// Pokémon; un Pokémon, en su caja, su imagen, su nombre...; las vidas, en la caja, el número y cada corazón; un
// texto, en líneas, palabras o letras. Se ve igual y sigue conectado al locke (un corazón se apaga al perder esa
// vida), pero ya se mueve, se agranda o se cambia cada cosa por su cuenta. Qué hay lo dice el pintor
// (./pintar.js, elementosDe).

const losElementos = (capa) => (capa ? elementosDe(capa, datosActuales(), idioma) : []);
export const sePuedeSeparar = (capa) => losElementos(capa).length > 1;

// La sombra, el contorno y el resplandor salen de la silueta: con caja, los de la capa entera se quedan en ella
const DE_SILUETA = /^ef(Sombra|Trazo|Luz)/;
const sinSilueta = (efectos) => Object.fromEntries(Object.entries(efectos || {}).filter(([prop]) => !DE_SILUETA.test(prop)));

function comoCapa(capa, elemento, conCaja) {
  const { nombre, x, y, an, al, giro = 0, cambios, parte, entera = false } = elemento;
  const { tipo } = cambios;
  const base = elemento.base || capa;
  const valen = entera || tipo === base.tipo ? null : propsDeTipo(tipo);
  const { propios, nombreCapa, rol, adorno, efectos, ...hereda } = base;
  const nueva = { ...(valen ? Object.fromEntries(Object.entries(hereda).filter(([prop]) => valen.has(prop))) : hereda), ...cambios };
  if (entera) {
    if (efectos) nueva.efectos = efectos;
    if (tipo === "pokemon") for (const prop of ["columnas", "separacion"]) delete nueva[prop];
  } else {
    for (const prop of Object.keys(nueva)) if (esEfecto(prop)) delete nueva[prop];
    const deTodo = Object.fromEntries(Object.entries(capa).filter(([prop]) => esEfecto(prop)));
    const suyos = (capa.efectos || {})[parte];
    const deBorde = cambios.trozo === "borde";
    Object.assign(nueva, conCaja && (parte !== "caja" || deBorde) ? sinSilueta(deTodo) : deTodo, deBorde ? sinSilueta(suyos) : suyos);
  }
  if (tipo === "texto" && !("rol" in cambios)) nueva.rol = tipo === capa.tipo && !conCaja ? rol : conCaja ? "enPanel" : "";
  if (nombre) nueva.nombreCapa = nombre;

  // En enteros, sin moverse del lado en el que se apoya lo escrito
  const w = Math.max(1, Math.ceil(an - 0.01));
  const h = Math.max(1, Math.ceil(al - 0.01));
  const lado = tipo === "texto" ? nueva.alinear : "center";
  const dx = (lado === "left" ? x + w / 2 : lado === "right" ? x + an - w / 2 : x + an / 2) - capa.an / 2;
  const dy = y + al / 2 - capa.al / 2;
  // Dentro de una capa girada o volteada, alrededor de su centro
  const [vx, vy] = [capa.voltearX ? -1 : 1, capa.voltearY ? -1 : 1];
  const a = ((capa.giro || 0) * Math.PI) / 180;
  const cx = capa.x + capa.an / 2 + dx * vx * Math.cos(a) - dy * vy * Math.sin(a);
  const cy = capa.y + capa.al / 2 + dx * vx * Math.sin(a) + dy * vy * Math.cos(a);
  const suGiro = Math.round(((capa.giro || 0) + giro * vx * vy) * 10) / 10;
  Object.assign(nueva, { id: idNuevo(), x: redondo(cx - w / 2), y: redondo(cy - h / 2), an: w, al: h, giro: suGiro, opacidad: capa.opacidad ?? 1, oculta: Boolean(entera ? base.oculta : capa.oculta) });
  for (const prop of ["fusion", "recortada", "voltearX", "voltearY"]) if (capa[prop]) nueva[prop] = capa[prop];
  return copia(nueva);
}

export function separar(capa) {
  const elementos = losElementos(capa);
  if (elementos.length < 2 || !caben(elementos.length - 1)) return;
  const conCaja = elementos.some(({ parte }) => parte === "caja");
  const grupo = { grupo: capa.grupo || idNuevo(), nombreGrupo: (capa.grupo && capa.nombreGrupo) || nombreDeCapa(capa) };
  const nuevas = elementos.map((elemento) => ({ ...comoCapa(capa, elemento, conCaja), ...grupo }));
  cambiar("Separar", () => abierto.capas.splice(abierto.capas.indexOf(capa), 1, ...nuevas));
  elegir(nuevas.map((nueva) => nueva.id));
}
