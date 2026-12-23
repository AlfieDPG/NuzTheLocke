// ---------- Editor de overlays: meter imágenes ----------
//
// Las de un archivo (subidas, pegadas o arrastradas) se guardan dentro del overlay, así que se encogen hasta
// que quepan; las de la biblioteca (./biblioteca.js) son una dirección.
//
//   meterArchivo(archivo, { capa, prop, en })
//   meterImagen({ url, ancho, alto, pixel, nombre, cambios }, { capa, prop, en })
//
// Con capa, va a esa opción suya (src o fondoSrc), o a la de una de sus piezas (pieza: su clave); sin ella, a
// una capa nueva (en el punto «en»).

import { abierto, cambiar, cabe, descartar, redondo, datosActuales } from "./estado.js";
import { anadir } from "./operaciones.js";
import { piezasDe, escribirEn } from "./piezas.js";
import { avisar } from "../comun/ventanas.js";
import { t } from "../comun/idioma.js";

const LADOS = [1600, 1280, 960, 640, 420]; // se prueba de mayor a menor hasta que cabe

function abrirImagen(archivo) {
  return new Promise((resolver, rechazar) => {
    const url = URL.createObjectURL(archivo);
    const img = new Image();
    img.onload = () => {
      resolver(img);
      setTimeout(() => URL.revokeObjectURL(url), 10000);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      rechazar(new Error(t("Esa imagen no se puede abrir.")));
    };
    img.src = url;
  });
}

function reducida(img, maximo) {
  const an = img.naturalWidth || 512; // (un SVG puede no decir lo que mide)
  const al = img.naturalHeight || 512;
  const e = Math.min(1, maximo / Math.max(an, al));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(an * e));
  canvas.height = Math.max(1, Math.round(al * e));
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingEnabled = e < 1;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  let url = canvas.toDataURL("image/webp", 0.86);
  if (!url.startsWith("data:image/webp")) url = canvas.toDataURL("image/png");
  return { url, ancho: canvas.width, alto: canvas.height };
}

export function meterImagen({ url, ancho = 400, alto = 400, pixel = false, nombre = "", cambios = {} }, { capa = null, prop = "src", en = null, pieza = "" } = {}) {
  if (capa) {
    cambiar("Imagen", () => {
      if (prop === "fondoSrc") {
        const suya = pieza ? piezasDe(capa, datosActuales()).find((una) => una.clave === pieza) : null;
        escribirEn(capa, { pieza: suya }, { fondoSrc: url, relleno: "imagen", fondoZoom: 1, fondoX: 0, fondoY: 0 });
        return;
      }
      capa[prop] = url;
      Object.assign(capa, { pixel, zoom: 1, despX: 0, despY: 0, giroImagen: 0 });
      // Sin caja a la vista, la capa toma la forma de la imagen; con ella, se queda como está
      const conCaja = (capa.fondoOpacidad ?? 1) > 0 || (capa.silueta || "tarjeta") !== "tarjeta" || capa.grosorBorde;
      if (!conCaja) {
        const centro = capa.y + capa.al / 2;
        capa.al = Math.max(10, redondo((capa.an * alto) / ancho));
        capa.y = redondo(centro - capa.al / 2);
      }
    });
    return capa;
  }
  const e = Math.min((abierto.ancho * 0.5) / ancho, (abierto.alto * 0.6) / alto, pixel ? 6 : 1);
  return anadir("imagen", { en, cambios: { src: url, pixel, an: Math.max(16, redondo(ancho * e)), al: Math.max(16, redondo(alto * e)), ...(nombre ? { nombreCapa: nombre.slice(0, 60) } : {}), ...cambios } });
}

export async function meterArchivo(archivo, donde = {}) {
  try {
    const img = await abrirImagen(archivo);
    const nombre = donde.capa ? "" : String(archivo.name || "").replace(/\.[a-z0-9]+$/i, "");
    for (const lado of LADOS) {
      const imagen = reducida(img, lado);
      if (!abierto) return;
      // ¿Cabe? Se mira con lo que ya hay
      const { prop = "src", pieza = "" } = donde;
      const capa = pieza ? null : donde.capa; // (en una pieza, lo que hubiera cuenta: no se sabe si otra lo usa)
      const antes = capa ? String(capa[prop] || "") : "";
      if (imagen.url.length > 700 * 1024 && lado > LADOS[LADOS.length - 1]) continue;
      const sonda = { id: "sonda", src: imagen.url };
      abierto.capas.push(sonda);
      if (capa) capa[prop] = "";
      const entra = cabe();
      abierto.capas.splice(abierto.capas.indexOf(sonda), 1);
      if (capa) capa[prop] = antes;
      if (!entra) continue;
      meterImagen({ ...imagen, nombre }, donde);
      return;
    }
    avisar(t("No cabe: el overlay ocuparía demasiado. Quita otra imagen o usa una más pequeña."));
  } catch (error) {
    console.error(error);
    if (abierto) descartar();
    avisar(error.message || t("Esa imagen no se puede abrir."));
  }
}
