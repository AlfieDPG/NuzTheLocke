// «Grito a dos» con un amigo (ver js/juegos/amigos.js y la carrera de js/juegos/amigos-carrera.js): como
// «¿De quién es este grito?» (js/juegos/grito.js), pero a la vez y contra él. Los mismos RONDAS gritos para los
// dos, cada uno con cuatro nombres para elegir; suena solo al salir y se puede volver a escuchar. Gana quien más
// acierte y, si empatan, quien haya tardado menos en total.

import { escaparHTML } from "../comun/utilidades.js";
import { icono } from "../comun/iconos.js";
import { urlArte } from "../comun/imagenes.js";
import { t, nombre as nombreDe } from "../comun/idioma.js";
import { crearCarrera } from "./amigos-carrera.js";

export const NOMBRE = () => t("Grito a dos");
export const COMO = () => t("Los mismos 10 gritos para los dos, con cuatro nombres para elegir. Jugáis a la vez: gana quien más acierte y, si empatáis, quien haya tardado menos.");
const RONDAS = 10;
const OPCIONES = 4;
const URL_GRITOS = "https://raw.githubusercontent.com/PokeAPI/cries/main/cries/pokemon/latest/";

let audio = null;

function sonar(ronda, caja) {
  if (!audio) audio = new Audio();
  audio.src = `${URL_GRITOS}${ronda.objetivo.id}.ogg`;
  audio.currentTime = 0;
  const boton = caja && caja.querySelector(".grito-escuchar");
  audio.play().then(
    () => boton && boton.classList.add("sonando"),
    () => {} // sin haber tocado la página, el navegador no deja: ya lo pulsará
  );
  audio.onended = () => boton && boton.classList.remove("sonando");
}

// Cada ronda: { objetivo, opciones }. Las otras tres, mejor de la misma generación (que no sea tan fácil)
function armar(ctx) {
  const azar = ctx.azar();
  const usadas = new Set();
  const lista = [];
  const todas = ctx.especies;
  while (lista.length < RONDAS) {
    const objetivo = todas[Math.floor(azar() * todas.length)];
    if (usadas.has(objetivo.id)) continue;
    usadas.add(objetivo.id);
    const parecidas = todas.filter((e) => e.gen === objetivo.gen && e.id !== objetivo.id);
    const opciones = [objetivo];
    while (opciones.length < OPCIONES) {
      const otra = parecidas[Math.floor(azar() * parecidas.length)];
      if (!opciones.includes(otra)) opciones.push(otra);
    }
    for (let i = opciones.length - 1; i > 0; i--) {
      const j = Math.floor(azar() * (i + 1));
      [opciones[i], opciones[j]] = [opciones[j], opciones[i]];
    }
    lista.push({ objetivo, opciones });
  }
  return lista;
}

const carrera = crearCarrera({
  rondas: RONDAS,
  armar,
  rotulo: (n, total) => t("Grito {n} de {total}", { n, total }),
  pantalla: (ronda, revelando) => `
    <div class="silueta-pantalla carrera-grito ${revelando ? `revelando ${revelando.ok ? "bien" : "mal"}` : ""}">
      ${revelando
        ? `<img class="silueta-imagen revelada" src="${escaparHTML(urlArte({ id: ronda.objetivo.id }))}" alt="" draggable="false">
           <span class="silueta-nombre">${escaparHTML(nombreDe(ronda.objetivo))}</span>`
        : `<button class="grito-escuchar" type="button" data-volver-a-sonar>${icono("reanudar")}<span>${t("Escuchar")}</span></button>`}
    </div>`,
  botones: (ronda, revelando) => `
    <div class="siluetas-opciones">
      ${ronda.opciones.map((opcion) => {
        const clase = revelando ? (opcion === ronda.objetivo ? "buena" : String(opcion.id) === revelando.respuesta ? "mala" : "apagada") : "";
        return `<button class="siluetas-opcion ${clase}" data-respuesta="${opcion.id}" ${revelando ? "disabled" : ""}>${escaparHTML(nombreDe(opcion))}</button>`;
      }).join("")}
    </div>`,
  esBuena: (ronda, respuesta) => Number(respuesta) === ronda.objetivo.id,
  repaso: (ronda) => ({
    imagen: `<img src="${escaparHTML(urlArte({ id: ronda.objetivo.id }))}" alt="" draggable="false" loading="lazy">`,
    nombre: escaparHTML(nombreDe(ronda.objetivo))
  }),
  alMostrar: sonar
});

export const { datosIniciales, alAceptar, montar } = carrera;

// Al salir, que deje de sonar
export function soltar() {
  if (audio) audio.pause();
  carrera.soltar();
}
