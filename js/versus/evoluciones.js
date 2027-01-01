// Botón «Evoluciones» de los lockes (está en todos): una ventana con las evoluciones de tu ROM que no son como en el juego,
// porque las cambia el randomizer (facilitar evoluciones complejas o por objeto, bajar niveles, al azar).
//
// La lista la apunta el randomizer al randomizar desde el locke (js/comun/randomizados.js, evoluciones) y
// se pone en palabras con js/comun/evoluciones-rom.js. Si no son al azar, todas las ROM del locke las tienen
// iguales: si falta la tuya, se enseña la de otro jugador. Con la ROM randomizada fuera del locke, sin sus normas:
//   · Negro 2 / Blanco 2 con «Más generaciones»: se lee de la ROM con la que se juega (sacarDeLaMia)
//   · los demás de una sola ROM: de la original y las opciones que se marcaron (sacarDeRom)
//   · el resto: la de la última que se randomizó en este navegador, si la hay

import { evolucionesDelLocke, evolucionesDeMiRom, guardarEvoluciones } from "../comun/randomizados.js";
import { cambiosEnPalabras, textoEvoluciones, descargarTexto } from "../comun/evoluciones-rom.js";
import { completarReglas, conMasGeneraciones, DE_LA_MEZCLA } from "../randomizer/reglas.js";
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

// Juegos de una sola ROM (.gba / .nds) de los que se puede sacar la lista a mano: para quien randomizó fuera del
// locke (sección Randomizer suelta), se elige la ROM ORIGINAL y las opciones que marcó (ver sacarDeRom)
const DE_ROM = { frlg: ".gba", dp: ".nds", platino: ".nds", hgss: ".nds", bw: ".nds", b2w2: ".nds", boundless: ".nds" };

const algoCambia = (evoluciones) => evoluciones.split(";").some((x) => { const [, antes, ahora] = x.split("|"); return antes !== ahora; });

// Con «Más generaciones», la ROM original no tiene las evoluciones de la suya: se elige la que se juega, y ya está todo en ella
function formularioDeLaMia() {
  return `
    <form class="evoluciones-rom de-la-mia">
      <p class="evoluciones-aviso">${t("Elige la ROM con la que juegas (la randomizada, con más generaciones): la web lee sus evoluciones sin cambiar nada en ella, y la lista la verán también los demás del locke.")}</p>
      <div class="evoluciones-botones">
        <button type="button" class="evoluciones-boton evoluciones-elegir">${icono("disco")} <span>${t("Elegir mi ROM")} (.nds)</span></button>
        <input type="file" name="rom" accept=".nds" hidden>
      </div>
      <p class="evoluciones-aviso evoluciones-rom-estado" hidden></p>
    </form>`;
}

async function sacarDeLaMia(idLocke, formulario) {
  const locke = lockePorId(idLocke);
  const archivo = formulario.rom.files[0];
  if (!locke || !archivo) return;
  const estado = formulario.querySelector(".evoluciones-rom-estado");
  const boton = formulario.querySelector(".evoluciones-elegir");
  const falla = (texto) => {
    estado.textContent = texto;
    boton.disabled = false;
    formulario.rom.value = ""; // (para poder elegir otra vez la misma)
  };
  boton.disabled = true;
  estado.hidden = false;
  estado.textContent = t("Leyendo la ROM…");
  let leida;
  try {
    const { evolucionesDeLaMezcla } = await import("../randomizer/randomizar.js");
    leida = await evolucionesDeLaMezcla(new Uint8Array(await archivo.arrayBuffer()));
  } catch (error) {
    console.error("No se han podido leer las evoluciones de la ROM", error);
    falla(t("No he podido leer esa ROM. Elige la de Negro 2 o Blanco 2 con la que juegas (.nds)."));
    return;
  }
  if (!leida) {
    falla(t("Esa ROM no lleva más generaciones. Elige la que descargaste al randomizar, con la que juegas."));
    return;
  }
  try {
    await guardarEvoluciones(idLocke, locke.juego, leida.evoluciones);
  } catch (error) {
    console.warn("La lista de evoluciones, solo en este navegador", error); // (ya está apuntada en él)
  }
  if (abierto && abierto.idLocke === idLocke) await abrirEvoluciones(idLocke);
}

const formularioPara = (locke, reglas) => (conMasGeneraciones(locke) ? formularioDeLaMia() : formularioDeRom(locke, reglas));

// Las opciones de facilitar (las de las normas del locke si las tiene; si no, las dos de facilitar marcadas)
function formularioDeRom(locke, reglas) {
  const marcada = (clave, siNo) => ((reglas ? reglas[clave] : siNo) ? "checked" : "");
  return `
    <form class="evoluciones-rom">
      <p class="evoluciones-aviso">${t("¿Randomizaste tu ROM fuera de este locke? Elige la ROM ORIGINAL (sin randomizar) y marca las opciones de evoluciones que usaste: la web saca la lista sin cambiar nada de tu ROM, y la verán también los demás del locke.")}</p>
      <p class="evoluciones-aviso">${t("Si la randomizaste antes del 31 de diciembre de 2026, Leafeon y Glaceon siguen evolucionando como en el juego original, diga lo que diga la lista.")}</p>
      ${locke.juego === "b2w2" ? `<p class="evoluciones-aviso">${t("¿Lleva más generaciones? Entonces elige la ROM con la que juegas: las opciones dan igual.")}</p>` : ""}
      <label class="evoluciones-opcion"><input type="checkbox" name="dificiles" ${marcada("dificiles", true)}> ${t("Facilitar evoluciones complejas")}</label>
      <label class="evoluciones-opcion"><input type="checkbox" name="objetos" ${marcada("objetos", true)}> ${t("Facilitar evoluciones por objeto")}</label>
      <label class="evoluciones-opcion"><input type="checkbox" name="niveles" ${marcada("niveles", false)}> ${t("Bajar niveles de evolución")}</label>
      <div class="evoluciones-botones">
        <button type="button" class="evoluciones-boton boton-gris evoluciones-elegir">${icono("disco")} <span>${t("Elegir la ROM original")} (${DE_ROM[locke.juego]})</span></button>
        <input type="file" name="rom" accept="${DE_ROM[locke.juego]}" hidden>
        <button type="submit" class="evoluciones-boton">${icono("mezclar")} ${t("Sacar la lista")}</button>
      </div>
      <p class="evoluciones-aviso evoluciones-rom-estado" hidden></p>
    </form>`;
}

async function sacarDeRom(idLocke, formulario) {
  const locke = lockePorId(idLocke);
  const archivo = formulario.rom.files[0];
  const estado = formulario.querySelector(".evoluciones-rom-estado");
  const boton = formulario.querySelector("button[type=submit]");
  if (!locke) return;
  if (!archivo) {
    estado.hidden = false;
    estado.textContent = t("Elige primero la ROM original.");
    return;
  }
  // (con «Más generaciones», aunque este navegador no lo sepa porque la partida se vinculó en otro)
  if (locke.juego === "b2w2") {
    const { evolucionesDeLaMezcla } = await import("../randomizer/randomizar.js");
    const leida = await archivo.arrayBuffer().then((x) => evolucionesDeLaMezcla(new Uint8Array(x))).catch(() => null);
    if (leida) {
      await guardarEvoluciones(idLocke, locke.juego, leida.evoluciones).catch((error) => console.warn("La lista de evoluciones, solo en este navegador", error));
      if (abierto && abierto.idLocke === idLocke) await abrirEvoluciones(idLocke);
      return;
    }
  }
  const opciones = { dificiles: formulario.dificiles.checked, objetos: formulario.objetos.checked, niveles: formulario.niveles.checked };
  if (!opciones.dificiles && !opciones.objetos && !opciones.niveles) {
    estado.hidden = false;
    estado.textContent = t("Marca al menos una opción.");
    return;
  }
  boton.disabled = true;
  estado.hidden = false;
  estado.textContent = t("Leyendo la ROM…");
  try {
    const { evolucionesFacilitadas } = await import("../randomizer/randomizar.js");
    const { evoluciones } = await evolucionesFacilitadas(new Uint8Array(await archivo.arrayBuffer()), opciones);
    if (!evoluciones || !algoCambia(evoluciones)) {
      // Sin nada que cambie: casi seguro que es una ROM ya randomizada
      estado.textContent = t("Con esa ROM no cambia ninguna evolución. ¿Seguro que es la original, sin randomizar?");
      boton.disabled = false;
      return;
    }
    await guardarEvoluciones(idLocke, locke.juego, evoluciones);
    if (abierto && abierto.idLocke === idLocke) await abrirEvoluciones(idLocke, opciones);
  } catch (error) {
    console.error("No se ha podido sacar la lista de evoluciones", error);
    estado.textContent = t("No he podido leer esa ROM. Elige la del juego, sin randomizar ({extension}).", { extension: DE_ROM[locke.juego] });
    boton.disabled = false;
  }
}

const cara = (retrato) =>
  imagenConRespaldo([...urlsRetrato(retrato), urlSpritePixel(retrato.idForma)], `class="evo-cara" alt="" loading="lazy" data-quitar-si-falla`);

function plantillaCambio(c) {
  const como = {
    tambien: `<span class="evo-antes">${escaparHTML(c.textoAntes)}</span> <strong class="evo-tambien">${t("también")}</strong> <span class="evo-ahora">${escaparHTML(c.textoAhora)}</span>`,
    cambia: `<span class="evo-antes tachado">${escaparHTML(c.textoAntes)}</span> → <span class="evo-ahora">${escaparHTML(c.textoAhora)}</span>`,
    nueva: `<span class="evo-ahora">${escaparHTML(c.textoAhora)}</span> <span class="evo-nota">${t("(evolución nueva)")}</span>`,
    igual: `<span class="evo-ahora">${escaparHTML(c.textoAhora)}</span>`,
    quitada: `<span class="evo-antes tachado">${escaparHTML(c.textoAntes)}</span> <span class="evo-nota">${t("ya no evoluciona así")}</span>`
  }[c.tipo];
  return `
    <li class="evo-cambio evo-${c.tipo}" data-buscar="${escaparHTML(quitarAcentos(`${c.de} ${c.a}`).toLowerCase())}">
      <span class="evo-especies">${cara(c.retratos[0])}<span class="evo-nombre">${escaparHTML(c.de)}</span>
        <span class="evo-flecha">→</span>${cara(c.retratos[1])}<span class="evo-nombre">${escaparHTML(c.a)}</span></span>
      <span class="evo-como">${como}</span>
    </li>`;
}

function pintar(contenido) {
  dialogo.querySelector(".evoluciones-cuerpo").innerHTML = contenido;
}

// opcionesHechas: las que se acaban de marcar al sacar la lista de la ROM (para el .txt)
export async function abrirEvoluciones(idLocke, opcionesHechas = null) {
  const locke = lockePorId(idLocke);
  const reglas = reglasEvoluciones(locke) || opcionesHechas;
  if (!dialogo || !locke) return;
  abierto = { idLocke, texto: "", reglas };
  dialogo.querySelector(".evoluciones-titulo").innerHTML = `${icono("mega")} ${t("Evoluciones")} · ${escaparHTML(locke.nombre)}`;
  dialogo.querySelector(".evoluciones-buscar").value = "";
  dialogo.querySelector(".evoluciones-descargar").hidden = true;
  pintar(`<p class="evoluciones-aviso">${t("Cargando…")}</p>`);
  if (!dialogo.open) dialogo.showModal();

  // (al azar, cada ROM tiene las suyas: solo vale la tuya)
  const alAzar = reglas && reglas.modo && reglas.modo !== "no";
  const deLaMia = conMasGeneraciones(locke);
  let guardadas = await evolucionesDelLocke(idLocke, !alAzar);
  if (!abierto || abierto.idLocke !== idLocke) return;
  if (!guardadas && !locke.randomizer) {
    const texto = evolucionesDeMiRom(deLaMia ? DE_LA_MEZCLA : locke.juego);
    if (texto) guardadas = { texto, mia: true, deFuera: true };
  }
  if (!guardadas) {
    if (!locke.randomizer && !DE_ROM[locke.juego]) {
      pintar(`<p class="evoluciones-aviso">${t("Este locke no tiene normas de randomizer: los Pokémon evolucionan como en el juego. Si randomizas tu ROM en «Randomizer» con este navegador, la lista de lo que cambia saldrá aquí.")}</p>`);
      return;
    }
    // Al azar, cada ROM es distinta: solo sirve randomizar desde el locke (o leer la que se juega)
    if (!deLaMia && (alAzar || !DE_ROM[locke.juego])) {
      pintar(`<p class="evoluciones-aviso">${t("Aún no hay lista: randomiza tu ROM desde este locke («Randomizar mi ROM») y aparecerá aquí. Si ya la randomizaste antes de que existiera esta lista, vuelve a hacerlo: con la misma semilla sale la misma ROM.")}</p>`);
      return;
    }
    pintar(formularioPara(locke, reglas));
    return;
  }
  const cambios = await cambiosEnPalabras(guardadas.texto);
  if (!abierto || abierto.idLocke !== idLocke) return;
  // «Volver a sacarla»: si se marcaron mal las opciones, si la lista es de otro o si ha cambiado la ROM
  const otraVez = deLaMia ? t("¿Has cambiado de ROM? Leer la tuya") : guardadas.mia && !guardadas.deFuera ? t("¿Opciones mal marcadas? Volver a sacarla") : t("¿No es la de tu ROM? Sacarla de la tuya");
  const rehacer = deLaMia || (!locke.randomizer && DE_ROM[locke.juego])
    ? `<div class="evoluciones-botones"><button type="button" class="evoluciones-boton boton-gris evoluciones-rehacer">${icono("refrescar")} ${otraVez}</button></div>` : "";
  if (!cambios.length) {
    pintar(`<p class="evoluciones-aviso">${t("En esta ROM todas las evoluciones son como en el juego original.")}</p>${rehacer}`);
    return;
  }
  abierto.texto = guardadas.texto;
  dialogo.querySelector(".evoluciones-descargar").hidden = false;
  const deQuien = guardadas.deFuera ? t("Es la lista de la última ROM de este juego que randomizaste en este navegador.")
    : guardadas.mia ? ""
    : locke.randomizer ? t("Es la lista de la ROM de otro jugador: con estas normas, las evoluciones son las mismas en todas.")
    : t("Es la lista de la ROM de otro jugador: si la tuya lleva otras opciones, puede ser distinta.");
  const deOtro = deQuien ? `<p class="evoluciones-aviso">${deQuien}</p>` : "";
  pintar(`
    ${deOtro}
    <p class="evoluciones-intro">${t("Lo que no sale aquí evoluciona como siempre. Con «también», la forma de siempre sigue funcionando.")} (${cambios.length})</p>
    <ul class="evoluciones-lista">${cambios.map(plantillaCambio).join("")}</ul>
    <p class="evoluciones-aviso evoluciones-nada" hidden>${t("Ninguna con ese nombre.")}</p>
    ${rehacer}`);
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
  dialogo.addEventListener("submit", (e) => {
    const formulario = e.target.closest(".evoluciones-rom");
    if (!formulario || !abierto) return;
    e.preventDefault();
    if (!formulario.matches(".de-la-mia")) sacarDeRom(abierto.idLocke, formulario);
  });
  // El botón de elegir la ROM abre el selector de archivos (escondido); al elegirla, sale su nombre en el botón
  dialogo.addEventListener("click", (e) => {
    const elegir = e.target.closest(".evoluciones-elegir");
    if (elegir) elegir.closest("form").rom.click();
  });
  dialogo.addEventListener("change", (e) => {
    if (e.target.name !== "rom" || !e.target.files[0]) return;
    const formulario = e.target.closest("form");
    formulario.querySelector(".evoluciones-elegir span").textContent = e.target.files[0].name;
    formulario.querySelector(".evoluciones-rom-estado").hidden = true;
    if (formulario.matches(".de-la-mia") && abierto) sacarDeLaMia(abierto.idLocke, formulario); // (no hay nada más que marcar)
  });
  // «Volver a sacarla» (si se marcaron mal las opciones): el formulario otra vez
  dialogo.addEventListener("click", (e) => {
    if (!e.target.closest(".evoluciones-rehacer") || !abierto) return;
    const locke = lockePorId(abierto.idLocke);
    if (!locke) return;
    dialogo.querySelector(".evoluciones-descargar").hidden = true;
    pintar(formularioPara(locke, abierto.reglas));
  });
  dialogo.querySelector(".evoluciones-descargar").addEventListener("click", async () => {
    if (!abierto || !abierto.texto) return;
    const locke = lockePorId(abierto.idLocke);
    const nombre = (locke && locke.nombre) || "locke";
    const texto = await textoEvoluciones(abierto.texto, nombre, abierto.reglas);
    descargarTexto(texto, `${nombre.replace(/[\\/:*?"<>|]/g, "")} (${t("evoluciones")}).txt`);
  });
}
