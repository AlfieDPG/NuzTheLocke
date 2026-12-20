// Botón «Evoluciones» de un locke con randomizer que las cambia (facilitar evoluciones complejas o por
// objeto, bajar niveles, al azar): una ventana con las evoluciones de tu ROM que no son como en el juego.
//
// La lista la apunta el randomizer al randomizar desde el locke (js/comun/randomizados.js, evoluciones) y
// se pone en palabras con js/comun/evoluciones-rom.js. Si no son al azar, todas las ROM del locke las tienen
// iguales: si falta la tuya, se enseña la de otro jugador.

import { evolucionesDelLocke } from "../comun/randomizados.js";
import { cambiosEnPalabras, textoEvoluciones, descargarTexto } from "../comun/evoluciones-rom.js";
import { completarReglas } from "../randomizer/reglas.js";
import { lockePorId } from "../comun/lockes.js";
import { icono } from "../comun/iconos.js";
import { imagenConRespaldo, urlsRetrato, urlSpritePixel } from "../comun/imagenes.js";
import { escaparHTML, quitarAcentos } from "../comun/utilidades.js";
import { t } from "../comun/idioma.js";

let dialogo = null;
let abierto = null; // { idLocke, texto, reglas }

// Las normas de evoluciones del randomizer del locke, si cambian alguna (si no, null)
function reglasEvoluciones(locke) {
  if (!locke || !locke.randomizer) return null;
  const r = completarReglas(locke.randomizer.reglas).evoluciones;
  return (r.modo && r.modo !== "no") || r.dificiles || r.objetos || r.niveles ? r : null;
}

export function lockeCambiaEvoluciones(locke) {
  return Boolean(reglasEvoluciones(locke));
}

const cara = (id) =>
  imagenConRespaldo([...urlsRetrato({ id, idForma: id }), urlSpritePixel(id)], `class="evo-cara" alt="" loading="lazy" data-quitar-si-falla`);

function plantillaCambio(c) {
  const como = {
    tambien: `<span class="evo-antes">${escaparHTML(c.textoAntes)}</span> <strong class="evo-tambien">${t("también")}</strong> <span class="evo-ahora">${escaparHTML(c.textoAhora)}</span>`,
    cambia: `<span class="evo-antes tachado">${escaparHTML(c.textoAntes)}</span> → <span class="evo-ahora">${escaparHTML(c.textoAhora)}</span>`,
    nueva: `<span class="evo-ahora">${escaparHTML(c.textoAhora)}</span> <span class="evo-nota">${t("(evolución nueva)")}</span>`,
    quitada: `<span class="evo-antes tachado">${escaparHTML(c.textoAntes)}</span> <span class="evo-nota">${t("ya no evoluciona así")}</span>`
  }[c.tipo];
  return `
    <li class="evo-cambio evo-${c.tipo}" data-buscar="${escaparHTML(quitarAcentos(`${c.de} ${c.a}`).toLowerCase())}">
      <span class="evo-especies">${cara(c.origen)}<span class="evo-nombre">${escaparHTML(c.de)}</span>
        <span class="evo-flecha">→</span>${cara(c.destino)}<span class="evo-nombre">${escaparHTML(c.a)}</span></span>
      <span class="evo-como">${como}</span>
    </li>`;
}

function pintar(contenido) {
  dialogo.querySelector(".evoluciones-cuerpo").innerHTML = contenido;
}

export async function abrirEvoluciones(idLocke) {
  const locke = lockePorId(idLocke);
  const reglas = reglasEvoluciones(locke);
  if (!dialogo || !locke) return;
  abierto = { idLocke, texto: "", reglas };
  dialogo.querySelector(".evoluciones-titulo").innerHTML = `${icono("mega")} ${t("Evoluciones")} · ${escaparHTML(locke.nombre)}`;
  dialogo.querySelector(".evoluciones-buscar").value = "";
  dialogo.querySelector(".evoluciones-descargar").hidden = true;
  pintar(`<p class="evoluciones-aviso">${t("Cargando…")}</p>`);
  if (!dialogo.open) dialogo.showModal();

  // (al azar, cada ROM tiene las suyas: solo vale la tuya)
  const alAzar = reglas && reglas.modo && reglas.modo !== "no";
  const guardadas = await evolucionesDelLocke(idLocke, !alAzar);
  if (!abierto || abierto.idLocke !== idLocke) return;
  if (!guardadas) {
    pintar(`<p class="evoluciones-aviso">${t("Aún no hay lista: randomiza tu ROM desde este locke («Randomizar mi ROM») y aparecerá aquí. Si ya la randomizaste antes de que existiera esta lista, vuelve a hacerlo: con la misma semilla sale la misma ROM.")}</p>`);
    return;
  }
  const cambios = await cambiosEnPalabras(guardadas.texto);
  if (!abierto || abierto.idLocke !== idLocke) return;
  if (!cambios.length) {
    pintar(`<p class="evoluciones-aviso">${t("En esta ROM todas las evoluciones son como en el juego original.")}</p>`);
    return;
  }
  abierto.texto = guardadas.texto;
  dialogo.querySelector(".evoluciones-descargar").hidden = false;
  const deOtro = guardadas.mia ? "" : `<p class="evoluciones-aviso">${t("Es la lista de la ROM de otro jugador: con estas normas, las evoluciones son las mismas en todas.")}</p>`;
  pintar(`
    ${deOtro}
    <p class="evoluciones-intro">${t("Lo que no sale aquí evoluciona como siempre. Con «también», la forma de siempre sigue funcionando.")} (${cambios.length})</p>
    <ul class="evoluciones-lista">${cambios.map(plantillaCambio).join("")}</ul>
    <p class="evoluciones-aviso evoluciones-nada" hidden>${t("Ninguna con ese nombre.")}</p>`);
}

function filtrar() {
  const buscado = quitarAcentos(dialogo.querySelector(".evoluciones-buscar").value.trim()).toLowerCase();
  let alguna = false;
  for (const fila of dialogo.querySelectorAll(".evo-cambio")) {
    const sale = !buscado || fila.dataset.buscar.includes(buscado);
    fila.hidden = !sale;
    alguna ||= sale;
  }
  const nada = dialogo.querySelector(".evoluciones-nada");
  if (nada) nada.hidden = alguna;
}

export function iniciarEvoluciones() {
  dialogo = document.querySelector("#dialogo-evoluciones");
  if (!dialogo) return;
  dialogo.querySelector(".evoluciones-cerrar").addEventListener("click", () => dialogo.close());
  dialogo.addEventListener("close", () => (abierto = null));
  dialogo.querySelector(".evoluciones-buscar").addEventListener("input", filtrar);
  dialogo.querySelector(".evoluciones-descargar").addEventListener("click", async () => {
    if (!abierto || !abierto.texto) return;
    const locke = lockePorId(abierto.idLocke);
    const nombre = (locke && locke.nombre) || "locke";
    const texto = await textoEvoluciones(abierto.texto, nombre, abierto.reglas);
    descargarTexto(texto, `${nombre.replace(/[\\/:*?"<>|]/g, "")} (${t("evoluciones")}).txt`);
  });
}
