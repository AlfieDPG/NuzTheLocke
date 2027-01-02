// ---------- Los diseños de los mensajes de inicio ----------
//
// Cómo se ve la ventana de un mensaje (js/comun/regalos.js). Se elige al escribirlo, en Foro → Moderación, y se guarda en
// «estilo» (sin nada, el normal). Cada diseño tiene:
//
//   capas    la escena de arriba, de atrás a delante: cada una es un <i class="capa-...">; su dibujo, su sitio y cómo se
//            mueve están en css/mensajes.css. En la ventana y, a la mitad de tamaño, en la miniatura de «Moderación»
//   adornos  lo que va por fuera de la ventana, sobre su borde (HTML)
//   regalo   lo que lleva la cantidad de regalo, además de la moneda y la cifra (HTML)
//
// Para añadir otro (Halloween...):
//   1. Sus dibujos, en herramientas/generar-mensajes.mjs (ESCENAS), y ejecutarlo: salen en img/mensajes/.
//   2. Aquí, su entrada, con el mismo id.
//   3. En css/mensajes.css, sus colores (.mensaje-<id>) y sus capas (.mensaje-escena-<id>).
//   4. Su nombre, en js/idiomas/*/foro.js.

import { t, LOCALE } from "./idioma.js";

const ESTILOS = [
  {
    // Correo Pelipper: un sobre de correo aéreo, con su sello y su matasellos, y Pelipper repartiendo cartas
    id: "normal",
    nombre: t("Normal"),
    capas: ["tela", "nubes-lejos", "islas", "mar", "carta carta-1", "carta carta-2", "carta carta-3", "pelipper", "nubes-cerca"],
    adornos: (mensaje) => selloDeCorreos(mensaje)
  },
  {
    // El locke de la semana: Gengar contra Nidorino, como en la intro del primer juego, con la Liga al fondo
    id: "semana",
    nombre: t("Locke de la semana"),
    capas: ["tela", "sol", "nubes-lejos", "montes", "campo", "sombra", "sombra sombra-2", "gengar", "nidorino", "choque", "hierba"],
    adornos: () => `<i class="adorno-bola"></i><i class="adorno-bola"></i>`
  },
  {
    // Navidad: Delibird reparte regalos por la chimenea, con fuegos artificiales; la ventana, con nieve y una guirnalda de luces
    id: "navidad",
    nombre: t("Navidad"),
    capas: [
      "tela", "estrellas", "fuego fuego-oro", "fuego fuego-rosa", "fuego fuego-menta", "nieve-lejos", "pueblo", "arbol", "luces luces-0", "luces luces-1",
      "tejado", "chispas", "chimenea-dentro", "regalo regalo-1", "regalo regalo-2", "chimenea", "delibird", "nieve-pies", "nieve-cerca"
    ],
    adornos: () => `<i class="adorno-guirnalda"><b></b><b></b></i><i class="adorno-nieve"></i>`,
    regalo: `<i class="regalo-lazo"></i>`
  }
];

export const ESTILOS_MENSAJE = ESTILOS.map(({ id, nombre }) => ({ id, nombre }));
export const ESTILO_NORMAL = "normal";

// El de ese id; si no lo hay (uno quitado, o una versión vieja de la web), el normal
const estiloDe = (id) => ESTILOS.find((estilo) => estilo.id === id) || ESTILOS[0];

export const nombreDeEstilo = (id) => estiloDe(id).nombre;
export const claseDeEstilo = (id) => `mensaje-${estiloDe(id).id}`;
export const adornosDeEstilo = (mensaje) => estiloDe(mensaje.estilo).adornos(mensaje);
export const regaloDeEstilo = (id) => estiloDe(id).regalo || "";

export function escenaDeEstilo(id) {
  const estilo = estiloDe(id);
  return `<div class="mensaje-escena mensaje-escena-${estilo.id}" aria-hidden="true">${estilo.capas.map((capa) => `<i class="${capa.replace(/[^ ]+/g, "capa-$&")}"></i>`).join("")}</div>`;
}

// El sello de la esquina, con el logo, y su matasellos con el día del mensaje
function selloDeCorreos(mensaje) {
  const dia = new Date(mensaje.creado || Date.now());
  const fecha = dia.toLocaleDateString(LOCALE, { day: "numeric", month: "short" }).replace(/\./g, "").toUpperCase();
  return `
    <span class="adorno-sello"><img src="img/icono-180.png" alt=""></span>
    <svg class="adorno-matasellos" viewBox="0 0 150 64">
      <circle cx="32" cy="32" r="29"/><circle cx="32" cy="32" r="18.5"/>
      <path id="matasellos-arco" d="M9.5 32a22.5 22.5 0 0 1 45 0" stroke="none"/>
      <text class="matasellos-vuelta"><textPath href="#matasellos-arco" startOffset="50%" text-anchor="middle">NUZTHELOCKE</textPath></text>
      <text x="32" y="31" text-anchor="middle">${fecha}</text><text x="32" y="42" text-anchor="middle">${dia.getFullYear()}</text>
      ${[14, 23, 32, 41, 50].map((y) => `<path d="M64 ${y}q7 -6 14 0t14 0t14 0t14 0t14 0"/>`).join("")}
    </svg>`;
}

// Se cumple con los dibujos del diseño ya descargados (o al pasar «tope» ms): sin esto, la primera vez, con una conexión
// lenta, la escena salía a trozos. Salen de la propia hoja (img/mensajes/<id>-*.png), que ya tiene que estar cargada.
export function dibujosListos(id, tope = 2500) {
  const enlace = document.querySelector('link[rel="stylesheet"][href="css/mensajes.css"]');
  const reglas = enlace && enlace.sheet ? [...enlace.sheet.cssRules].map((regla) => regla.cssText).join("\n") : "";
  const dibujo = new RegExp(`img/mensajes/${estiloDe(id).id}-[\\w-]+\\.png`, "g");
  const descargas = [...new Set(reglas.match(dibujo))].map((ruta) => {
    const imagen = new Image();
    imagen.src = ruta;
    return imagen.decode().catch(() => {});
  });
  return Promise.race([Promise.all(descargas), new Promise((cumplir) => setTimeout(cumplir, tope))]);
}

// ---------- Al canjear el regalo ----------
//
// La moneda salta y de la cantidad sale un montón de monedas; se cumple cuando ya se puede cerrar la ventana
export function celebrarCanje(dialogo) {
  const cantidad = dialogo.querySelector(".regalo-cantidad");
  if (!cantidad || matchMedia("(prefers-reduced-motion: reduce)").matches) return Promise.resolve();
  cantidad.classList.add("canjeado");
  const caja = cantidad.getBoundingClientRect();
  const ventana = dialogo.getBoundingClientRect();
  const monedas = document.createElement("div");
  monedas.className = "regalo-monedas";
  monedas.setAttribute("aria-hidden", "true");
  dialogo.append(monedas);
  for (let i = 0; i < 26; i++) {
    const moneda = document.createElement("span");
    moneda.className = "ficha-moneda";
    const desde = 0.5 + (Math.random() - 0.5) * 0.5;
    const lado = (desde - 0.5) * 2 + (Math.random() - 0.5) * 0.9;
    moneda.style.left = `${caja.left - ventana.left + caja.width * desde}px`;
    moneda.style.top = `${caja.top - ventana.top + caja.height * 0.4}px`;
    monedas.append(moneda);
    const alto = 130 + Math.random() * 190;
    const ancho = lado * 210;
    const giro = (Math.random() - 0.5) * 720;
    const tam = 0.8 + Math.random() * 0.8;
    moneda.animate([
      { transform: `translate(-50%, 0) scale(0.3)`, opacity: 1, easing: "cubic-bezier(0.15, 0.7, 0.4, 1)" },
      { transform: `translate(calc(-50% + ${ancho * 0.55}px), ${-alto}px) rotate(${giro * 0.5}deg) scale(${tam})`, opacity: 1, offset: 0.45, easing: "cubic-bezier(0.5, 0, 0.9, 0.5)" },
      { transform: `translate(calc(-50% + ${ancho}px), ${140 + Math.random() * 120}px) rotate(${giro}deg) scale(${tam})`, opacity: 0 }
    ], { duration: 900 + Math.random() * 300, delay: Math.random() * 140, fill: "both" });
  }
  return new Promise((cumplir) => setTimeout(cumplir, 1050));
}
