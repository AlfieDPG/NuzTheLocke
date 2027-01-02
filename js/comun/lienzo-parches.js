// ---------- Dibujar en un canvas con el aspecto de la web ----------
//
// Las piezas de las imágenes para compartir: la de la Crónica de un locke (js/versus/cronica.js), la de un equipo
// (js/equipos/imagen.js) y la de los retos del día (js/juegos/compartir.js). Parches con su canto y su costura, la letra de la marca, el fondo tejido y los retratos.

export const FUENTE = '"Baloo 2", "Nunito", system-ui, sans-serif';
export const MARCA = '"Blrrpix", "Baloo 2", system-ui, sans-serif';

// Los colores de la web en Atardecer (css/base.css): la imagen sale igual con cualquier tema
export const C = {
  hundido: "#1c1a19",
  fondo: "#22201f",
  lona: "#2a2827",
  tarjeta: "#3e3b39",
  control: "#423f3e",
  texto: "#f2f2f2",
  gris: "#b5b2b0",
  oro: "#d4a72c",
  oroClaro: "#f1c40f",
  rojo: "#c0392b"
};

// Mezcla un color #rrggbb con blanco o negro (como color-mix de la web)
export function mezcla(hex, porcentaje, con) {
  const n = parseInt(hex.slice(1), 16);
  const otro = con === "white" ? 255 : 0;
  const canal = (v) => Math.round((v * porcentaje + otro * (100 - porcentaje)) / 100);
  return `rgb(${canal(n >> 16)}, ${canal((n >> 8) & 255)}, ${canal(n & 255)})`;
}

// Un retrato, o null si no se puede (otra dirección, o el navegador no lo deja usar en el canvas)
export function cargarImagen(urls) {
  const probar = (indice) =>
    new Promise((resolver) => {
      if (indice >= Math.min(urls.length, 2)) return resolver(null);
      const imagen = new Image();
      imagen.crossOrigin = "anonymous";
      const espera = setTimeout(() => resolver(probar(indice + 1)), 4000);
      imagen.onload = () => {
        clearTimeout(espera);
        resolver(imagen);
      };
      imagen.onerror = () => {
        clearTimeout(espera);
        resolver(probar(indice + 1));
      };
      imagen.src = urls[indice];
    });
  return probar(0);
}

export function rectanguloRedondo(ctx, x, y, ancho, alto, radio) {
  ctx.beginPath();
  ctx.moveTo(x + radio, y);
  ctx.arcTo(x + ancho, y, x + ancho, y + alto, radio);
  ctx.arcTo(x + ancho, y + alto, x, y + alto, radio);
  ctx.arcTo(x, y + alto, x, y, radio);
  ctx.arcTo(x, y, x + ancho, y, radio);
  ctx.closePath();
}

// Un parche como los de la web: canto abajo, relleno, reborde por dentro y costura de puntos
export function parche(ctx, x, y, ancho, alto, radio, { fondo, reborde = null, canto = 6, costura = null, hueco = 12 }) {
  if (canto) {
    ctx.fillStyle = "rgba(0, 0, 0, 0.35)";
    rectanguloRedondo(ctx, x, y + canto, ancho, alto, radio);
    ctx.fill();
  }
  ctx.fillStyle = fondo;
  rectanguloRedondo(ctx, x, y, ancho, alto, radio);
  ctx.fill();
  if (reborde) {
    ctx.strokeStyle = reborde;
    ctx.lineWidth = 6;
    rectanguloRedondo(ctx, x + 3, y + 3, ancho - 6, alto - 6, Math.max(2, radio - 3));
    ctx.stroke();
  }
  if (costura) {
    ctx.save();
    ctx.strokeStyle = costura;
    ctx.lineWidth = 3;
    ctx.setLineDash([10, 8]);
    rectanguloRedondo(ctx, x + hueco, y + hueco, ancho - 2 * hueco, alto - 2 * hueco, Math.max(2, radio - hueco));
    ctx.stroke();
    ctx.restore();
  }
}

// Reduce la letra hasta que el texto cabe en el ancho
export function textoAjustado(ctx, texto, x, y, anchoMax, peso, tamano, familia = FUENTE) {
  let letra = tamano;
  do {
    ctx.font = `${peso} ${letra}px ${familia}`;
    letra -= 2;
  } while (ctx.measureText(texto).width > anchoMax && letra > 14);
  ctx.fillText(texto, x, y);
}

export function conSombra(ctx, pintar) {
  ctx.save();
  ctx.shadowColor = "rgba(0, 0, 0, 0.55)";
  ctx.shadowOffsetY = 3;
  ctx.shadowBlur = 4;
  pintar();
  ctx.restore();
}

// Un Pokédólar, como el de la web (css/juegos.css, .ficha-moneda)
export function moneda(ctx, x, y, lado) {
  const e = lado / 32;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(e, e);
  const circulo = (cy, r) => {
    ctx.beginPath();
    ctx.arc(16, cy, r, 0, Math.PI * 2);
  };
  ctx.fillStyle = "rgba(0, 0, 0, 0.35)";
  circulo(17.2, 14.8);
  ctx.fill();
  ctx.fillStyle = "#eab22e";
  ctx.strokeStyle = "#93670f";
  ctx.lineWidth = 2.8;
  circulo(15.4, 13.6);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = "#fff6d2";
  ctx.lineWidth = 1.3;
  ctx.setLineDash([2.9, 2]);
  circulo(15.4, 10.9);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = "#5a3b06";
  ctx.lineWidth = 2.8;
  ctx.lineCap = ctx.lineJoin = "round";
  ctx.stroke(new Path2D("M13.4 22.4V8.6h4a3.9 3.9 0 0 1 0 7.8h-6.6M10.8 19.6h6.4"));
  ctx.restore();
}

// El fondo tejido de la página: el color y unas hebras finas en las dos direcciones
export function tejido(ctx, ancho, alto) {
  ctx.fillStyle = C.hundido;
  ctx.fillRect(0, 0, ancho, alto);
  ctx.fillStyle = "rgba(255, 255, 255, 0.025)";
  for (let y = 0; y < alto; y += 6) ctx.fillRect(0, y, ancho, 2);
  ctx.fillStyle = "rgba(0, 0, 0, 0.18)";
  for (let x = 0; x < ancho; x += 6) ctx.fillRect(x, 0, 2, alto);
}

// Las letras de la web, listas para el canvas (sin ellas, sale con las del sistema)
export async function prepararLetras() {
  try {
    await Promise.all([
      document.fonts.load(`700 40px "Baloo 2"`),
      document.fonts.load(`400 28px "Nunito"`),
      document.fonts.load(`40px "Blrrpix"`)
    ]);
  } catch (error) {
    // sin las letras de la web, sale con las del sistema
  }
}

export function aBlob(lienzo) {
  return new Promise((resolver) => lienzo.toBlob(resolver, "image/png"));
}

export function descargarBlob(blob, archivo) {
  const enlace = document.createElement("a");
  enlace.href = URL.createObjectURL(blob);
  enlace.download = archivo;
  enlace.click();
  setTimeout(() => URL.revokeObjectURL(enlace.href), 10000);
}
