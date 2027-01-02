// ---------- «Compartir resultados»: la imagen de los retos del día ----------
//
// El botón de debajo de los juegos (./index.js) abre una ventana con una imagen de los diez retos de hoy: en cada uno,
// un cuadradito por ronda (verde, acertada; rojo, fallada; amarillo, a medias), lo que has sacado y sus Pokédólares. Los
// que no has hecho salen también, en gris. No destripa nada: ni qué Pokémon era ni las respuestas.
//
// Lo de cada reto lo deja apuntado al acabar (./comun.js, terminar): estado.resumen = { marca, cuadros }, con cuadros de
// "bien", "casi", "mal" o "nada". (Si no está, por ser de otro sitio o de antes, sale solo que está hecho.)
//
// La ventana es la de js/comun/ventana-imagen.js y las piezas, las de js/comun/lienzo-parches.js.

import { icono } from "../comun/iconos.js";
import { usuarioActual } from "../comun/nube.js";
import { miPerfil } from "../comun/perfiles.js";
import { hoy, rachaDe } from "../comun/fichas.js";
import { t, LOCALE } from "../comun/idioma.js";
import {
  C, MARCA, FUENTE, mezcla, cargarImagen, rectanguloRedondo, parche, textoAjustado, conSombra, tejido, prepararLetras, moneda
} from "../comun/lienzo-parches.js";
import { abrirImagen } from "../comun/ventana-imagen.js";
import { estadoDe } from "./comun.js";

const ANCHO = 1600;
const MARGEN = 32;
const DENTRO = 44;
const HUECO = 20;
const COLOR = "#4cb65c"; // el de la sección
const ALTO_CABECERA = 156;
const ALTO_RETO = 128;
const COLORES = { bien: "#4cb65c", casi: "#e0ae2f", mal: "#cf4a3d" };

// Un icono de la web (js/comun/iconos.js) como imagen, de un color
function dibujoDeIcono(id, color) {
  const svg = icono(id).replace("<svg", `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" color="${color}"`);
  return cargarImagen([`data:image/svg+xml,${encodeURIComponent(svg)}`]);
}

const numero = (n) => Number(n || 0).toLocaleString(LOCALE);

async function dibujar(juegos) {
  const perfil = usuarioActual() ? miPerfil() : null;
  const lista = juegos.map((juego) => ({ ...juego, estado: estadoDe(juego.id) }));
  const hechos = lista.filter(({ estado }) => estado.fin);
  const ganados = hechos.reduce((suma, { estado }) => suma + (Number(estado.fichas) || 0), 0);
  const [foto, ...iconos] = await Promise.all([
    perfil && perfil.foto ? cargarImagen([perfil.foto]) : null,
    ...lista.map(({ icono: id, estado }) => dibujoDeIcono(id, estado.fin ? "#ffffff" : "#8a8683")),
    prepararLetras()
  ]);

  const filas = Math.ceil(lista.length / 2);
  const x0 = MARGEN + DENTRO;
  const ancho = ANCHO - 2 * x0;
  const alto = MARGEN + DENTRO + ALTO_CABECERA + 30 + filas * ALTO_RETO + (filas - 1) * HUECO + 78 + MARGEN;
  const lienzo = document.createElement("canvas");
  lienzo.width = ANCHO;
  lienzo.height = alto;
  const ctx = lienzo.getContext("2d");
  tejido(ctx, ANCHO, alto);
  parche(ctx, MARGEN, MARGEN, ANCHO - 2 * MARGEN, alto - 2 * MARGEN - 8, 36, {
    fondo: C.lona, reborde: "rgba(0, 0, 0, 0.25)", canto: 8, costura: "rgba(255, 255, 255, 0.18)", hueco: DENTRO / 2 - 1
  });

  let y = MARGEN + DENTRO;
  cabecera(ctx, { x: x0, y, ancho, perfil, foto, hechos: hechos.length, total: lista.length, ganados });
  y += ALTO_CABECERA + 30;

  const anchoReto = (ancho - HUECO) / 2;
  lista.forEach((juego, i) => ficha(ctx, juego, iconos[i], x0 + (i % 2) * (anchoReto + HUECO), y + Math.floor(i / 2) * (ALTO_RETO + HUECO), anchoReto));

  ctx.fillStyle = C.gris;
  ctx.textAlign = "right";
  ctx.font = `400 30px ${MARCA}`;
  ctx.fillText("nuzthelocke.es", x0 + ancho, alto - MARGEN - 42);
  ctx.textAlign = "left";
  return lienzo;
}

// El parche de arriba: tu foto, «Retos del día» y la fecha; a la derecha, cuántos llevas y lo que te han dado
function cabecera(ctx, { x, y, ancho, perfil, foto, hechos, total, ganados }) {
  parche(ctx, x, y, ancho, ALTO_CABECERA, 26, { fondo: mezcla(COLOR, 86, "black"), reborde: mezcla(COLOR, 58, "black"), canto: 6, costura: "rgba(255, 255, 255, 0.45)", hueco: 11 });
  let xt = x + 42;
  if (perfil) {
    const r = 48;
    const [cx, cy] = [x + 42 + r, y + ALTO_CABECERA / 2];
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = mezcla(COLOR, 45, "black");
    ctx.fill();
    ctx.clip();
    if (foto) {
      const e = Math.max((2 * r) / foto.width, (2 * r) / foto.height);
      ctx.imageSmoothingEnabled = foto.width >= 90; // (las caras de Pokémon son de píxeles)
      ctx.drawImage(foto, cx - (foto.width * e) / 2, cy - (foto.height * e) / 2, foto.width * e, foto.height * e);
    } else {
      ctx.fillStyle = "#fff";
      ctx.font = `800 46px ${FUENTE}`;
      ctx.textAlign = "center";
      ctx.fillText((perfil.nombre || "?")[0].toUpperCase(), cx, cy + 16);
    }
    ctx.restore();
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
    xt += 2 * r + 28;
  }
  // Lo de la derecha primero, para saber cuánto queda para el título
  const derecha = x + ancho - 42;
  ctx.textAlign = "right";
  ctx.fillStyle = "#fff";
  ctx.font = `400 68px ${MARCA}`;
  const cuantos = `${hechos}/${total}`;
  const conMonedas = perfil && ganados > 0;
  conSombra(ctx, () => ctx.fillText(cuantos, derecha, y + (conMonedas ? 82 : 102)));
  let izquierda = derecha - ctx.measureText(cuantos).width;
  if (conMonedas) {
    ctx.font = `800 32px ${FUENTE}`;
    const texto = `+${numero(ganados)}`;
    conSombra(ctx, () => ctx.fillText(texto, derecha, y + 125));
    const w = ctx.measureText(texto).width;
    moneda(ctx, derecha - w - 44, y + 97, 34);
    izquierda = Math.min(izquierda, derecha - w - 44);
  }
  ctx.textAlign = "left";
  const cabe = izquierda - 30 - xt;
  conSombra(ctx, () => textoAjustado(ctx, t("Retos del día"), xt, y + 82, cabe, 400, 58, MARCA));
  const fecha = new Date(`${hoy()}T12:00:00Z`).toLocaleDateString(LOCALE, { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  const racha = perfil ? rachaDe(perfil) : 0;
  const debajo = [perfil ? perfil.nombre : "", fecha, racha > 1 ? t("{n} días seguidos", { n: racha }) : ""].filter(Boolean).join(" · ");
  conSombra(ctx, () => textoAjustado(ctx, debajo, xt, y + 124, cabe, 700, 29));
}

// Un reto: su icono, el nombre y sus cuadraditos; a la derecha, lo que has sacado
function ficha(ctx, { nombre, estado }, dibujo, x, y, ancho) {
  const { fin, acierto, fichas } = estado;
  const { marca = "", cuadros = [] } = estado.resumen || {};
  if (fin) parche(ctx, x, y, ancho, ALTO_RETO, 22, { fondo: C.tarjeta, canto: 5 });
  else parche(ctx, x, y, ancho, ALTO_RETO, 22, { fondo: C.hundido, canto: 0, costura: "rgba(255, 255, 255, 0.1)", hueco: 8 });

  // La insignia, como las de la web: dorada si lo has bordado
  const r = 40;
  const [cx, cy] = [x + 24 + r, y + ALTO_RETO / 2];
  const color = !fin ? "#3a3735" : acierto ? "#d4a72c" : COLOR;
  const circulo = (radio) => {
    ctx.beginPath();
    ctx.arc(cx, cy, radio, 0, Math.PI * 2);
  };
  ctx.fillStyle = color;
  circulo(r);
  ctx.fill();
  ctx.strokeStyle = mezcla(color, 62, "black");
  ctx.lineWidth = 6;
  circulo(r - 3);
  ctx.stroke();
  ctx.save();
  ctx.strokeStyle = `rgba(255, 255, 255, ${fin ? 0.55 : 0.16})`;
  ctx.lineWidth = 2.5;
  ctx.setLineDash([7, 5]);
  circulo(r - 9);
  ctx.stroke();
  ctx.restore();
  if (dibujo) ctx.drawImage(dibujo, cx - 20, cy - 20, 40, 40);

  // A la derecha: la marca y los Pokédólares
  const derecha = x + ancho - 26;
  let izquierda = derecha;
  ctx.textAlign = "right";
  if (fin) {
    const suya = marca || (cuadros.length ? (acierto ? t("Ganado") : t("Perdido")) : ""); // (sin su resumen, «Hecho», debajo del nombre)
    const conFichas = Number(fichas) > 0;
    ctx.fillStyle = acierto ? C.oroClaro : C.texto;
    ctx.font = `400 ${marca ? 46 : 32}px ${MARCA}`;
    ctx.fillText(suya, derecha, y + (conFichas ? 62 : 80));
    izquierda = derecha - ctx.measureText(suya).width;
    if (conFichas) {
      ctx.fillStyle = C.gris;
      ctx.font = `800 25px ${FUENTE}`;
      const texto = `+${numero(fichas)}`;
      const abajo = y + (suya ? 100 : 74);
      ctx.fillText(texto, derecha, abajo);
      const w = ctx.measureText(texto).width;
      moneda(ctx, derecha - w - 34, abajo - 21, 26);
      izquierda = Math.min(izquierda, derecha - w - 34);
    }
  }
  ctx.textAlign = "left";

  const xt = x + 24 + 2 * r + 24;
  ctx.fillStyle = fin ? C.texto : C.gris;
  textoAjustado(ctx, nombre, xt, y + 54, izquierda - 24 - xt, 800, 32);
  if (!fin || !cuadros.length) {
    ctx.fillStyle = C.gris;
    ctx.font = `600 25px ${FUENTE}`;
    ctx.fillText(fin ? t("Hecho") : t("Sin hacer"), xt, y + 92);
    return;
  }
  const lado = 30;
  cuadros.forEach((cada, i) => {
    const qx = xt + i * (lado + 8);
    const qy = y + 71;
    const suyo = COLORES[cada];
    ctx.fillStyle = suyo ? mezcla(suyo, 58, "black") : C.hundido;
    rectanguloRedondo(ctx, qx, qy, lado, lado, 8);
    ctx.fill();
    if (!suyo) return;
    ctx.fillStyle = suyo;
    rectanguloRedondo(ctx, qx + 3, qy + 3, lado - 6, lado - 6, 6);
    ctx.fill();
  });
}

// juegos: los retos de la cartilla, en su orden ([{ id, nombre, icono }])
export function compartirResultados(juegos) {
  return abrirImagen({
    titulo: t("Retos del día"), archivo: `retos-${hoy()}.png`, alt: t("Mis resultados en los retos del día"), dibujar: () => dibujar(juegos)
  });
}
