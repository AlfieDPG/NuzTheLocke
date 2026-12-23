// ---------- Muestras quietas ----------
//
// Los marcos y los títulos se mueven por dentro: sus dibujos son SVG animados puestos de fondo, y a esos el CSS no los
// puede parar. Con decenas a la vista («Personalización»), cada uno se volvía a pintar en cada fotograma y todo iba a
// tirones. Cada SVG animado tiene su versión quieta en el mismo archivo, pedido con «#quieto»
// (herramientas/svg-quietos.mjs). Aquí se hace, una vez, una hoja de estilos con las mismas reglas de los marcos y los
// títulos pero con el dibujo quieto, y solo para:
//
//   .se-mueve-al-pasar   una muestra: quieta hasta que pasas por encima (o la eliges: .elegido)
//   .todo-quieto         todo lo de dentro (la página, detrás de «Editar perfil»)
//
// Se piden con «?quieto» delante: con la misma dirección, Chrome y Edge usan un solo dibujo para las dos, y la quieta
// dejaba a la que se mueve clavada en su primer instante (en «Cazador de leyendas», con los tres Regis escondidos).
//
// Las animaciones del CSS (los fondos, lo que gira) se paran con esas mismas clases en css/perfil.css.

const DIBUJO = /url\("?([^")]*img\/(?:marcos|titulos)\/[^")#]+\.svg)"?\)/g;
let hecha = false;

function reglasQuietas(lista, hoja, salen) {
  for (const regla of lista) {
    if (!regla.selectorText) {
      // Las de dentro de un @media (si toca) o un @supports
      const vale = !regla.media || matchMedia(regla.media.mediaText).matches;
      if (regla.cssRules && vale && regla.type !== CSSRule.KEYFRAMES_RULE) reglasQuietas(regla.cssRules, hoja, salen);
      continue;
    }
    const imagen = regla.style.backgroundImage;
    if (!imagen || !imagen.includes(".svg")) continue;
    const quieta = imagen.replace(DIBUJO, (_, ruta) => `url("${new URL(ruta, hoja.href || document.baseURI).href}?quieto#quieto")`);
    if (quieta !== imagen) salen.push(`${regla.selectorText} { background-image: ${quieta}; }`);
  }
}

export function prepararMuestrasQuietas() {
  if (hecha || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  hecha = true;
  const salen = [];
  for (const hoja of document.styleSheets) {
    try {
      reglasQuietas(hoja.cssRules, hoja, salen);
    } catch {
      // (una hoja de fuera: no se deja leer)
    }
  }
  const estilo = document.createElement("style");
  estilo.textContent = `:is(.se-mueve-al-pasar:not(:hover, :focus-visible, .elegido), .todo-quieto) {\n${salen.join("\n")}\n}`;
  document.head.append(estilo);
}
