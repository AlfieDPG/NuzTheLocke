// Lo común de los retos tipo test (grito.js, evolucion.js, intruso.js, region.js): unas cuantas rondas, cada una con
// una pregunta y cuatro Pokémon para elegir. Al responder se marca la buena (y la tuya, si no
// lo era) y al poco se pasa a la siguiente. Al final, la lista de todas las rondas.
//
//   crearTest({
//     juego, titulo, explicacion, porAcierto,
//     armar(especies, azar)  -> [{ buena: especie, opciones: [especie x4] }] (las rondas del día)
//     pregunta(ronda, i)     -> HTML de lo que se pregunta en esa ronda
//     alEntrar(ronda, caja)  -> (opcional) algo al enseñar la ronda (el grito: que suene)
//     explicar(ronda)        -> (opcional) HTML del porqué de la buena: sale al responder y en la lista
//     pausa                  -> (opcional) ms con la respuesta a la vista (si no, PAUSA)
//     cargar()               -> (opcional) promesa con lo que haga falta antes de armar
//     segundos               -> (opcional) contrarreloj, como Supereficaz: antes, «Empezar»; el
//                               reloj sigue aunque recargues y lo que quede sin responder, fallo
//   }) -> la función montar(contenedor) de ese reto
//
//   estado: { respuestas: [id], fin, ... } (ver comun.js)

import { escaparHTML } from "../comun/utilidades.js";
import { icono } from "../comun/iconos.js";
import { imagenConRespaldo, urlsRetrato } from "../comun/imagenes.js";
import { hoy, azarDelDia } from "../comun/fichas.js";
import { t, nombre as nombreDe } from "../comun/idioma.js";
import { cargarEspecies, estadoDe, guardarEstado, mirarSiYaJugado, terminar, plantillaFin, plantillaVeredicto } from "./comun.js";

const PAUSA = 900; // ms con la respuesta a la vista antes de pasar a la siguiente

// Mezcla una lista con el azar del día
export function mezclar(lista, azar) {
  const copia = lista.slice();
  for (let i = copia.length - 1; i > 0; i--) {
    const j = Math.floor(azar() * (i + 1));
    [copia[i], copia[j]] = [copia[j], copia[i]];
  }
  return copia;
}

export function crearTest(config) {
  let caja = null;
  let rondas = [];
  let estado = null;
  let mostrando = null; // la respuesta recién dada, mientras se ve
  let reloj = null;
  let cierre = null; // lo que devuelve terminar() al acabar
  const conReloj = Boolean(config.segundos);
  const quedaTiempo = () => Math.max(0, config.segundos * 1000 - (Date.now() - estado.inicio));

  const aciertos = () => estado.respuestas.filter((id, i) => rondas[i] && id === rondas[i].buena.id).length;

  function plantillaOpcion(especie, ronda, respuesta) {
    let clase = "";
    if (respuesta != null) {
      if (especie.id === ronda.buena.id) clase = "buena";
      else if (especie.id === respuesta) clase = "mala";
    }
    return `
      <button class="test-opcion ${clase}" data-id="${especie.id}" ${respuesta != null ? "disabled" : ""}>
        ${imagenConRespaldo(urlsRetrato({ id: especie.id }), `alt="" data-quitar-si-falla`)}
        <span>${escaparHTML(nombreDe(especie))}</span>
      </button>`;
  }

  function plantillaResumen() {
    return `<ol class="test-resumen">${rondas
      .map((ronda, i) => {
        const bien = estado.respuestas[i] === ronda.buena.id;
        const porque = config.explicar ? `<small>${config.explicar(ronda)}</small>` : "";
        return `
          <li class="${bien ? "bien" : "mal"}">
            ${imagenConRespaldo(urlsRetrato({ id: ronda.buena.id }), `alt="" data-quitar-si-falla`)}
            <span>${escaparHTML(nombreDe(ronda.buena))}${porque}</span>
            ${icono(bien ? "visto" : "aspa")}
          </li>`;
      })
      .join("")}</ol>`;
  }

  function pintar() {
    const marcador = rondas.map((ronda, i) => {
      const id = estado.respuestas[i];
      const clase = id == null ? "" : id === ronda.buena.id ? "acierto" : "fallo";
      const nuevo = mostrando && mostrando.ronda === i ? "nuevo" : "";
      return `<span class="juego-intento ${clase} ${nuevo}"></span>`;
    }).join("");

    let medio;
    if (estado.otroSitio) medio = plantillaFin(estado, t("Ya lo jugaste hoy."));
    else if (estado.fin && !mostrando) {
      medio = plantillaResumen() + plantillaFin(estado, t("{n} de {total} aciertos.", { n: aciertos(), total: rondas.length }));
    } else if (conReloj && !estado.inicio) {
      // Antes de empezar: la explicación en grande, en medio del reto
      medio = `
        <div class="juego-intro">
          ${icono("rayo")}
          <p class="juego-explicacion">${config.explicacion} ${t("Tienes {segundos} segundos.", { segundos: config.segundos })}</p>
          <button class="juego-empezar">${t("Empezar")}</button>
        </div>`;
    } else {
      // La ronda en juego o, un momento, la recién respondida
      const i = mostrando ? mostrando.ronda : estado.respuestas.length;
      const ronda = rondas[i];
      const respuesta = mostrando ? mostrando.id : null;
      // Al entrar la ronda, lo de dentro aparece; al responder, el sello y la buena (o la tuya) se mueven
      const barra = conReloj
        ? `<div class="eficaz-reloj"><span style="width:${(quedaTiempo() / (config.segundos * 1000)) * 100}%"></span></div>`
        : "";
      medio = `${barra}
        <div class="test-cuerpo ${mostrando ? "respondida" : "entra"}">
          <div class="test-pregunta">
            <span class="test-ronda">${t("Pregunta {n} de {total}", { n: i + 1, total: rondas.length })}</span>
            ${mostrando ? plantillaVeredicto(respuesta === ronda.buena.id) : ""}
            ${config.pregunta(ronda, i)}
            ${mostrando && config.explicar ? `<p class="test-explicacion">${config.explicar(ronda)}</p>` : ""}
          </div>
          <div class="test-opciones">${ronda.opciones.map((especie) => plantillaOpcion(especie, ronda, respuesta)).join("")}</div>
        </div>`;
    }

    caja.innerHTML = `
      <header class="juego-cabeza">
        <h2>${config.titulo}</h2>
        <span class="juego-intentos">${marcador}</span>
      </header>
      ${(estado.fin && !mostrando) || (conReloj && !estado.inicio) ? "" : `<p class="juego-explicacion">${config.explicacion}</p>`}
      ${medio}`;

    const empezar = caja.querySelector(".juego-empezar");
    if (empezar) {
      empezar.addEventListener("click", () => {
        estado.inicio = Date.now();
        guardarEstado(config.juego, estado);
        seguir();
      });
    }
    for (const boton of caja.querySelectorAll(".test-opcion:not(:disabled)")) {
      boton.addEventListener("click", () => responder(Number(boton.dataset.id)));
    }
    if (!estado.fin && !mostrando && config.alEntrar && (!conReloj || estado.inicio)) config.alEntrar(rondas[estado.respuestas.length], caja);
  }

  // Lo que se apunta al acabar (todas respondidas o sin tiempo): lo no respondido, fallo
  function cerrar() {
    clearInterval(reloj);
    const bien = aciertos();
    estado.intentos = estado.respuestas.slice();
    estado.acierto = bien === rondas.length;
    const cuadros = rondas.map((ronda, k) => (estado.respuestas[k] === ronda.buena.id ? "🟩" : "🟥")).join("");
    estado.resumen = `${config.titulo} ${cuadros} ${bien}/${rondas.length}`;
    cierre = terminar(config.juego, estado, bien * config.porAcierto);
    return cierre;
  }

  // Se acaba el tiempo: si hay una respuesta a la vista, ya repinta responder() al quitarla
  async function sinTiempo() {
    if (estado.fin) return;
    const apuntando = cerrar();
    if (mostrando) return;
    pintar();
    await apuntando;
    if (caja.isConnected) pintar();
  }

  // El reloj: la barra baja y, al acabarse, se termina con lo que haya
  function seguir() {
    clearInterval(reloj);
    if (!quedaTiempo()) {
      sinTiempo();
      return;
    }
    pintar();
    reloj = setInterval(() => {
      if (!caja.isConnected) {
        clearInterval(reloj);
        return;
      }
      const barra = caja.querySelector(".eficaz-reloj span");
      if (barra) barra.style.width = `${(quedaTiempo() / (config.segundos * 1000)) * 100}%`;
      if (!quedaTiempo()) sinTiempo();
    }, 200);
  }

  async function responder(id) {
    if (estado.fin || mostrando) return;
    if (conReloj && (!estado.inicio || !quedaTiempo())) {
      if (estado.inicio) sinTiempo();
      return;
    }
    const i = estado.respuestas.length;
    estado.respuestas.push(id);
    mostrando = { ronda: i, id };
    const terminado = estado.respuestas.length >= rondas.length;
    let apuntando = null;
    if (terminado) {
      apuntando = cerrar();
    } else {
      guardarEstado(config.juego, estado);
    }
    pintar();
    await new Promise((listo) => setTimeout(listo, config.pausa || PAUSA));
    mostrando = null;
    if (!caja.isConnected) return;
    pintar();
    // Si el tiempo se ha acabado mientras se veía la respuesta, cerrar() ya está en marcha
    if (!apuntando && estado.fin) apuntando = cierre;
    if (apuntando) {
      await apuntando;
      if (caja.isConnected) pintar();
    }
  }

  return async function montar(contenedor) {
    caja = contenedor;
    mostrando = null;
    clearInterval(reloj);
    caja.innerHTML = `<p class="juego-cargando">${t("Cargando...")}</p>`;
    const [especies] = await Promise.all([cargarEspecies(), config.cargar && config.cargar()]);
    rondas = config.armar(especies, azarDelDia(`${hoy()}|${config.juego}`));
    estado = estadoDe(config.juego);
    if (!estado.respuestas) estado.respuestas = [];
    pintar();
    if (await mirarSiYaJugado(config.juego, estado).catch(() => false)) pintar();
    else if (conReloj && estado.inicio && !estado.fin) seguir();
  };
}
