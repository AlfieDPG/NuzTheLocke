// ---------- La imagen de un equipo, para compartirla ----------
//
// «Imagen para compartir» (en cada equipo de «Mis equipos» y en el menú «⋯» de «Crear equipo»): una ventana con el
// equipo dibujado en un canvas, para copiarla, descargarla o, en el móvil, mandarla. De cada Pokémon, su arte, su
// nombre, sus tipos, su objeto, su habilidad y sus ataques; lo que no tenga ninguno del equipo no sale.
//
// Las piezas (el parche, la letra, el fondo tejido) son las de la imagen de la Crónica: js/comun/lienzo-parches.js. La
// ventana, la de js/comun/ventana-imagen.js.

import { urlsArte, urlsRetrato, urlsIconoObjeto } from "../comun/imagenes.js";
import { textoForma } from "../comun/pokemon.js";
import { coloresTipo, tiposEs } from "../comun/tipos.js";
import { naturaleza } from "./entreno.js";
import { t, nombre } from "../comun/idioma.js";
import {
  C, MARCA, FUENTE, mezcla, cargarImagen, rectanguloRedondo, parche, textoAjustado, conSombra, tejido, prepararLetras
} from "../comun/lienzo-parches.js";
import { abrirImagen } from "../comun/ventana-imagen.js";

const ANCHO = 1600;
const MARGEN = 32;
const DENTRO = 44;
const COLOR = "#4070d6"; // el de la sección
const HUECO = 24;
const ALTO_CABECERA = 128;
const ALTO_ARTE = 236;
const ALTO_LINEA = 50;
const ALTO_ATAQUE = 50;

const ataquesDe = (poke) => (poke.ataques || []).filter(Boolean);
const nivelDe = (poke) => (poke.entreno && poke.entreno.nivel) || 0;

async function dibujar(equipo, titulo) {
  await prepararLetras();
  const pokemon = equipo.slice(0, 6);
  const columnas = pokemon.length === 1 ? 1 : pokemon.length === 2 || pokemon.length === 4 ? 2 : 3;
  const filas = Math.ceil(pokemon.length / columnas);
  const x0 = MARGEN + DENTRO;
  const ancho = ANCHO - 2 * x0;
  const anchoFicha = Math.min(620, (ancho - (columnas - 1) * HUECO) / columnas);
  // Lo que llevan: si no hay de algo en todo el equipo, no se le guarda sitio
  const hayObjetos = pokemon.some((p) => p.objeto);
  const hayHabilidades = pokemon.some((p) => p.habilidad);
  const hayAtaques = pokemon.some((p) => ataquesDe(p).length);
  const altoFicha = 20 + ALTO_ARTE + (hayHabilidades || hayObjetos ? ALTO_LINEA * (Number(hayHabilidades) + Number(hayObjetos)) + 8 : 0) + (hayAtaques ? ALTO_ATAQUE * 2 + 22 : 0) + 16;
  const alto = MARGEN + DENTRO + ALTO_CABECERA + 34 + filas * altoFicha + (filas - 1) * HUECO + 78 + MARGEN;

  const [artes, objetos] = await Promise.all([
    Promise.all(pokemon.map((p) => cargarImagen([...urlsArte(p).slice(0, 1), ...urlsRetrato(p).slice(-1)]))),
    Promise.all(pokemon.map((p) => (p.objeto ? cargarImagen(urlsIconoObjeto(p.objeto.en).slice(-1)) : null)))
  ]);

  const lienzo = document.createElement("canvas");
  lienzo.width = ANCHO;
  lienzo.height = alto;
  const ctx = lienzo.getContext("2d");
  tejido(ctx, ANCHO, alto);
  parche(ctx, MARGEN, MARGEN, ANCHO - 2 * MARGEN, alto - 2 * MARGEN - 8, 36, {
    fondo: C.lona, reborde: "rgba(0, 0, 0, 0.25)", canto: 8, costura: "rgba(255, 255, 255, 0.18)", hueco: DENTRO / 2 - 1
  });

  // El nombre del equipo, en su parche
  let y = MARGEN + DENTRO;
  parche(ctx, x0, y, ancho, ALTO_CABECERA, 26, { fondo: mezcla(COLOR, 88, "black"), reborde: mezcla(COLOR, 60, "black"), canto: 6, costura: "rgba(255, 255, 255, 0.45)", hueco: 11 });
  ctx.fillStyle = "#fff";
  ctx.textAlign = "left";
  conSombra(ctx, () => textoAjustado(ctx, titulo, x0 + 42, y + 83, ancho - 84, 400, 58, MARCA));
  y += ALTO_CABECERA + 34;

  const anchoFila = (cuantos) => cuantos * anchoFicha + (cuantos - 1) * HUECO;
  pokemon.forEach((p, i) => {
    const fila = Math.floor(i / columnas);
    const enEsta = Math.min(columnas, pokemon.length - fila * columnas); // la última fila, si no se llena, centrada
    const x = x0 + (ancho - anchoFila(enEsta)) / 2 + (i % columnas) * (anchoFicha + HUECO);
    ficha(ctx, p, artes[i], objetos[i], { x, y: y + fila * (altoFicha + HUECO), ancho: anchoFicha, alto: altoFicha, hayObjetos, hayHabilidades, hayAtaques });
  });

  ctx.fillStyle = C.gris;
  ctx.textAlign = "right";
  ctx.font = `400 30px ${MARCA}`;
  ctx.fillText("nuzthelocke.es", x0 + ancho, alto - MARGEN - 42);
  ctx.textAlign = "left";
  return lienzo;
}

function ficha(ctx, p, arte, objeto, { x, y, ancho, alto, hayObjetos, hayHabilidades, hayAtaques }) {
  const tipos = (p.tipos || []).filter((tipo) => coloresTipo[tipo]);
  const color = coloresTipo[tipos[0]] || COLOR;
  parche(ctx, x, y, ancho, alto, 24, { fondo: C.tarjeta, canto: 5 });

  // El arte, sobre una pieza del color de su tipo
  const lado = ALTO_ARTE - 16;
  ctx.fillStyle = mezcla(color, 62, "black");
  rectanguloRedondo(ctx, x + 16, y + 16, lado, lado, 18);
  ctx.fill();
  if (arte) {
    const escala = Math.min((lado - 16) / arte.width, (lado - 16) / arte.height);
    const [w, h] = [arte.width * escala, arte.height * escala];
    ctx.save();
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(arte, x + 16 + (lado - w) / 2, y + 16 + (lado - h) / 2, w, h);
    ctx.restore();
  }

  // A su derecha: el mote (y debajo qué es), su nivel y sus tipos
  const xt = x + 16 + lado + 20;
  const anchoTexto = x + ancho - 20 - xt;
  const especie = nombre(p);
  const forma = textoForma(p);
  ctx.fillStyle = C.texto;
  textoAjustado(ctx, p.mote || especie, xt, y + 60, anchoTexto, 800, 34);
  const detalle = [p.mote ? especie : "", forma].filter(Boolean).join(" · ");
  const naturalezaSuya = p.entreno && p.entreno.naturaleza && naturaleza(p.entreno.naturaleza);
  const linea2 = [nivelDe(p) ? t("Nv. {nivel}", { nivel: nivelDe(p) }) : "", naturalezaSuya ? naturalezaSuya.nombre || nombre(naturalezaSuya) : ""].filter(Boolean).join(" · ");
  ctx.fillStyle = C.gris;
  let yt = y + 60;
  for (const linea of [detalle, linea2].filter(Boolean)) textoAjustado(ctx, linea, xt, (yt += 32), anchoTexto, 600, 23);
  yt += 20;
  for (const tipo of tipos) {
    const letrero = String(tiposEs[tipo]).toUpperCase();
    ctx.font = `800 20px ${FUENTE}`;
    const w = Math.min(anchoTexto, ctx.measureText(letrero).width + 30);
    parche(ctx, xt, yt, w, 34, 10, { fondo: coloresTipo[tipo], canto: 3 });
    ctx.fillStyle = "#fff";
    conSombra(ctx, () => textoAjustado(ctx, letrero, xt + 15, yt + 24, w - 30, 800, 20));
    yt += 44;
  }

  // Debajo, a todo lo ancho: la habilidad, el objeto y los ataques
  let yl = y + 16 + ALTO_ARTE;
  const renglon = (rotulo, valor, dibujo = null) => {
    ctx.fillStyle = C.gris;
    ctx.font = `800 18px ${FUENTE}`;
    ctx.fillText(rotulo.toUpperCase(), x + 24, yl + 31);
    const xv = x + 24 + Math.max(132, ctx.measureText(rotulo.toUpperCase()).width + 16);
    if (dibujo) {
      const e = Math.min(38 / dibujo.width, 38 / dibujo.height);
      ctx.drawImage(dibujo, xv - 4, yl + 24 - (dibujo.height * e) / 2, dibujo.width * e, dibujo.height * e);
    }
    const sangria = dibujo ? 42 : 0;
    ctx.fillStyle = valor ? C.texto : C.gris;
    textoAjustado(ctx, valor || "—", xv + sangria, yl + 32, x + ancho - 20 - xv - sangria, 700, 25);
    yl += ALTO_LINEA;
  };
  if (hayHabilidades) renglon(t("Habilidad"), p.habilidad ? nombre(p.habilidad) : "");
  if (hayObjetos) renglon(t("Objeto"), p.objeto ? nombre(p.objeto) : "", objeto);
  if (hayAtaques) {
    yl += 8;
    const suyos = ataquesDe(p);
    const w = (ancho - 32 - 10) / 2;
    for (let k = 0; k < 4; k++) {
      const ataque = suyos[k];
      const ax = x + 16 + (k % 2) * (w + 10);
      const ay = yl + Math.floor(k / 2) * (ALTO_ATAQUE + 6);
      ctx.fillStyle = ataque ? mezcla(coloresTipo[ataque.tipo] || "#777777", 72, "black") : C.hundido;
      rectanguloRedondo(ctx, ax, ay, w, ALTO_ATAQUE - 2, 12);
      ctx.fill();
      if (!ataque) continue;
      ctx.fillStyle = "#fff";
      conSombra(ctx, () => textoAjustado(ctx, nombre(ataque), ax + 16, ay + 33, w - 32, 700, 24));
    }
  }
}

const nombreDeArchivo = (titulo) =>
  `equipo-${titulo.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-|-$/g, "").toLowerCase() || "pokemon"}.png`;

// La ventana, con la imagen y qué hacer con ella
export function abrirImagenEquipo(equipo, titulo) {
  if (!equipo.length) return;
  const suTitulo = (titulo || "").trim() || t("Mi equipo");
  abrirImagen({ titulo: suTitulo, archivo: nombreDeArchivo(suTitulo), alt: t("El equipo «{nombre}»", { nombre: suTitulo }), dibujar: () => dibujar(equipo, suTitulo) });
}
