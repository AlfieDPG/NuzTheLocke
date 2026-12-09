// «Contrarreloj de tipos» con un amigo (ver js/juegos/amigos.js y la carrera de js/juegos/amigos-carrera.js):
// como «Supereficaz» (js/juegos/eficaz.js), pero a la vez y contra él. Los mismos rivales para los dos y
// SEGUNDOS para cada uno: a cada rival, el tipo de ataque que más daño le hace (de cuatro, solo uno es el mejor).
// Gana quien más acierte en su tiempo y, si empatan, quien haya tardado menos.

import { escaparHTML } from "../comun/utilidades.js";
import { imagenConRespaldo, urlsRetrato } from "../comun/imagenes.js";
import { tiposEs, iconoTipo, coloresTipo } from "../comun/tipos.js";
import { TIPOS, multiplicador } from "../comun/efectividad.js";
import { t, nombre as nombreDe } from "../comun/idioma.js";
import { crearCarrera } from "./amigos-carrera.js";

export const NOMBRE = () => t("Contrarreloj de tipos");
export const COMO = () => t("Los mismos rivales para los dos y {n} segundos para cada uno: elige el tipo de ataque que más daño le hace a cada rival. Jugáis a la vez: gana quien más acierte.", { n: SEGUNDOS });
const SEGUNDOS = 40;
const RONDAS = 30; // más de las que da tiempo a contestar

const chapa = (tipo) => `<span class="eficaz-tipo" style="--color-tipo: ${coloresTipo[tipo]}">${iconoTipo(tipo)}${escaparHTML(tiposEs[tipo])}</span>`;

// Cada ronda: { rival, opciones: [tipo x4], buena }. Los otros tres hacen menos daño que la buena.
function armar(ctx) {
  const azar = ctx.azar();
  const elegir = (lista) => lista[Math.floor(azar() * lista.length)];
  const especies = ctx.especies.filter((e) => e.tipos && e.tipos.length);
  return Array.from({ length: RONDAS }, () => {
    const rival = elegir(especies);
    const danos = Object.fromEntries(TIPOS.map((tipo) => [tipo, multiplicador(tipo, rival.tipos)]));
    const maximo = Math.max(...Object.values(danos));
    const buena = elegir(TIPOS.filter((tipo) => danos[tipo] === maximo));
    const peores = TIPOS.filter((tipo) => danos[tipo] < maximo);
    const otras = [];
    while (otras.length < 3) {
      const tipo = elegir(peores);
      if (!otras.includes(tipo)) otras.push(tipo);
    }
    const opciones = [buena, ...otras];
    for (let i = opciones.length - 1; i > 0; i--) {
      const j = Math.floor(azar() * (i + 1));
      [opciones[i], opciones[j]] = [opciones[j], opciones[i]];
    }
    return { rival, opciones, buena };
  });
}

const carrera = crearCarrera({
  rondas: RONDAS,
  limite: SEGUNDOS * 1000,
  armar,
  rotulo: (n) => t("Rival {n}", { n }),
  pantalla: (ronda) => `
    <div class="eficaz-rival">
      ${imagenConRespaldo(urlsRetrato({ id: ronda.rival.id }), `alt="" data-quitar-si-falla`)}
      <div>
        <strong>${escaparHTML(nombreDe(ronda.rival))}</strong>
        <span class="eficaz-tipos">${ronda.rival.tipos.map(chapa).join("")}</span>
      </div>
    </div>`,
  botones: (ronda, revelando) => `
    <div class="siluetas-opciones">
      ${ronda.opciones.map((tipo) => {
        const clase = revelando ? (tipo === ronda.buena ? "buena" : tipo === revelando.respuesta ? "mala" : "apagada") : "";
        return `<button class="siluetas-opcion carrera-tipo ${clase}" data-respuesta="${tipo}" style="--color-tipo: ${coloresTipo[tipo]}" ${revelando ? "disabled" : ""}>${iconoTipo(tipo)}${escaparHTML(tiposEs[tipo])}</button>`;
      }).join("")}
    </div>`,
  esBuena: (ronda, tipo) => tipo === ronda.buena,
  repaso: (ronda) => ({
    imagen: imagenConRespaldo(urlsRetrato({ id: ronda.rival.id }), `alt="" data-quitar-si-falla`),
    nombre: `${escaparHTML(nombreDe(ronda.rival))} ${chapa(ronda.buena)}`
  })
});

export const { datosIniciales, alAceptar, soltar, montar } = carrera;
