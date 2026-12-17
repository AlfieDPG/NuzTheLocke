// Foro → pestaña «Moderación» (solo el administrador): los mensajes de inicio.
//
// La ventana que le sale a todo el mundo al entrar, con o sin Pokédólares de regalo. Aquí están los
// activos: verlos como los ve la gente, editarlos, quitarlos y crear nuevos. Los datos y la ventana están en
// js/comun/regalos.js.
//
// El bloque lo coloca js/foro/index.js (pintarModeracion); los moderadores siguen allí.

import { icono } from "../comun/iconos.js";
import { escaparHTML } from "../comun/utilidades.js";
import { campoNumero } from "../comun/numero.js";
import { confirmar, avisar } from "../comun/ventanas.js";
import { mensajesActivos, publicarMensaje, editarMensaje, textosParaEditar, quitarMensaje, enseñarMensaje, tituloDeMensaje, MAX_TITULO_MENSAJE, MAX_TEXTO_MENSAJE, MAX_REGALO } from "../comun/regalos.js";
import { t, LOCALE } from "../comun/idioma.js";

const cabecera = (simbolo, titulo, extra = "") =>
  `<header class="moderacion-cabecera">${icono(simbolo)}<h3>${titulo}</h3>${extra}</header>`;

// ---------- Mensajes de inicio ----------

function plantillaMensaje(mensaje) {
  const datos = [];
  if (mensaje.pokedolares) datos.push(`<span class="ficha-moneda"></span>${mensaje.pokedolares.toLocaleString(LOCALE)}`);
  if (mensaje.creado) datos.push(new Date(mensaje.creado).toLocaleDateString(LOCALE, { day: "numeric", month: "short" }));
  return `
    <article class="moderador" data-mensaje="${escaparHTML(mensaje.id)}">
      <div class="moderador-datos moderacion-mensaje">
        <strong>${escaparHTML(tituloDeMensaje(mensaje))}</strong>
        ${datos.length ? `<small>${datos.join(" · ")}</small>` : ""}
      </div>
      <button class="moderacion-boton" data-accion-mensaje="ver">${icono("ojo")}${t("Ver")}</button>
      <button class="moderacion-boton" data-accion-mensaje="editar">${icono("lapiz")}${t("Editar")}</button>
      <button class="moderador-quitar" data-accion-mensaje="quitar">${icono("aspa")}${t("Quitar")}</button>
    </article>`;
}

export async function pintarMensajesDeInicio(bloque) {
  const arriba = cabecera("campana", t("Mensajes de inicio"), `<button class="moderacion-nuevo" data-accion-mensaje="nuevo">${icono("mas")}${t("Nuevo")}</button>`);
  if (!bloque.childElementCount) bloque.innerHTML = `${arriba}<p class="foro-vacio">${t("Cargando...")}</p>`;

  let mensajes = [];
  try {
    mensajes = await mensajesActivos();
    bloque.innerHTML = arriba + (mensajes.length ? mensajes.map(plantillaMensaje).join("") : `<p class="foro-vacio">${t("Ninguno activo.")}</p>`);
  } catch (error) {
    console.error(error);
    bloque.innerHTML = `${arriba}<p class="foro-vacio">${t("No se han podido cargar los mensajes.")}</p>`;
  }

  bloque.onclick = async (e) => {
    const boton = e.target.closest("[data-accion-mensaje]");
    if (!boton) return;
    if (boton.dataset.accionMensaje === "nuevo") {
      abrirNuevoMensaje(() => pintarMensajesDeInicio(bloque));
      return;
    }
    const fila = boton.closest("[data-mensaje]");
    const mensaje = mensajes.find((cada) => cada.id === fila.dataset.mensaje);
    if (!mensaje) return;
    if (boton.dataset.accionMensaje === "ver") {
      enseñarMensaje(mensaje, { prueba: true });
      return;
    }
    if (boton.dataset.accionMensaje === "editar") {
      abrirEditarMensaje(mensaje, () => pintarMensajesDeInicio(bloque)).catch((error) => {
        console.error(error);
        avisar(t("No se ha podido hacer. Prueba de nuevo."));
      });
      return;
    }
    if (!(await confirmar(t("¿Quitar «{titulo}»?\n\nDeja de salirle a la gente. Quien ya tenga el regalo lo conserva.", { titulo: tituloDeMensaje(mensaje) }), { aceptar: t("Quitar") }))) return;
    try {
      await quitarMensaje(mensaje);
      await pintarMensajesDeInicio(bloque);
    } catch (error) {
      console.error(error);
      avisar(t("No se ha podido hacer. Prueba de nuevo."));
    }
  };
}

// ---------- Mensaje nuevo, o editar uno ----------

let dialogoNuevo = null;  // se crea la primera vez y se queda: si se cierra sin publicar, lo escrito sigue ahí
let alPublicar = null;

function crearDialogo(editando = null) {
  const dialogo = document.createElement("dialog");
  dialogo.className = "dialogo-foro ventana-parche dialogo-mensaje-inicio";
  const campos = (clase) => `
    <label class="foro-campo"><span>${t("Título")}</span><input class="mensaje-titulo${clase}" type="text" maxlength="${MAX_TITULO_MENSAJE}"></label>
    <label class="foro-campo"><span>${t("Mensaje")}</span><textarea class="mensaje-texto${clase}" rows="7" maxlength="${MAX_TEXTO_MENSAJE}"></textarea></label>`;
  dialogo.innerHTML = `
    <div class="ventana-desliza">
      <h2>${editando ? t("Editar mensaje de inicio") : t("Nuevo mensaje de inicio")}</h2>
      ${campos("")}
      <label class="foro-campo mensaje-regalo"><span>${t("Pokédólares de regalo")}</span>${campoNumero(`<input class="mensaje-cantidad" type="number" min="0" max="${MAX_REGALO}" step="100" value="0">`)}</label>
      <label class="foro-casilla"><input type="checkbox" class="interruptor mensaje-ingles"> ${t("También en inglés")}</label>
      <div class="mensaje-en" lang="en" hidden>${campos("-en")}</div>
      <p class="mensaje-error foro-error"></p>
    </div>
    <div class="dialogo-botones">
      <button type="button" class="mensaje-cancelar boton-gris">${t("Cancelar")}</button>
      <button type="button" class="mensaje-ver boton-gris">${t("Ver")}</button>
      <button type="button" class="mensaje-publicar boton-seccion">${editando ? t("Guardar cambios") : t("Publicar")}</button>
    </div>`;
  document.body.appendChild(dialogo);

  dialogo.querySelector(".mensaje-ingles").addEventListener("change", (e) => {
    dialogo.querySelector(".mensaje-en").hidden = !e.target.checked;
  });
  dialogo.querySelector(".mensaje-cancelar").addEventListener("click", () => dialogo.close());
  dialogo.querySelector(".mensaje-ver").addEventListener("click", () => {
    const datos = leerDialogo(dialogo);
    if (datos) enseñarMensaje({ ...datos, id: "", deLaNube: true, firma: "Alfie" }, { prueba: true });
  });
  dialogo.querySelector(".mensaje-publicar").addEventListener("click", () => (editando ? guardarEditado(dialogo, editando) : publicar()));
  return dialogo;
}

// Lo escrito, o null (y por qué) si falta algo
function leerDialogo(dialogo) {
  const error = dialogo.querySelector(".mensaje-error");
  const valor = (clase) => dialogo.querySelector(clase).value.replace(/\r\n?/g, "\n").trim();
  const enIngles = dialogo.querySelector(".mensaje-ingles").checked;
  const datos = {
    titulo: valor(".mensaje-titulo"),
    texto: valor(".mensaje-texto"),
    tituloEn: enIngles ? valor(".mensaje-titulo-en") : "",
    textoEn: enIngles ? valor(".mensaje-texto-en") : "",
    pokedolares: Number(dialogo.querySelector(".mensaje-cantidad").value || 0)
  };
  error.textContent = "";
  if (!datos.titulo || !datos.texto || (enIngles && (!datos.tituloEn || !datos.textoEn))) error.textContent = t("Faltan el título o el mensaje.");
  else if (!Number.isInteger(datos.pokedolares) || datos.pokedolares < 0 || datos.pokedolares > MAX_REGALO) {
    error.textContent = t("El regalo tiene que ser un número entero, de 0 a {n}.", { n: MAX_REGALO.toLocaleString(LOCALE) });
  }
  return error.textContent ? null : datos;
}

async function publicar() {
  const dialogo = dialogoNuevo;
  const datos = leerDialogo(dialogo);
  if (!datos) return;
  const pregunta = datos.pokedolares
    ? t("¿Publicar «{titulo}»?\n\nLe saldrá a todo el mundo al entrar, con {n} Pokédólares.", { titulo: datos.titulo, n: datos.pokedolares.toLocaleString(LOCALE) })
    : t("¿Publicar «{titulo}»?\n\nLe saldrá a todo el mundo al entrar.", { titulo: datos.titulo });
  if (!(await confirmar(pregunta, { aceptar: t("Publicar") }))) return;

  const boton = dialogo.querySelector(".mensaje-publicar");
  boton.disabled = true;
  try {
    await publicarMensaje(datos);
    dialogo.close();
    dialogo.remove(); // el siguiente, en blanco
    dialogoNuevo = null;
    if (alPublicar) alPublicar();
  } catch (error) {
    console.error(error);
    dialogo.querySelector(".mensaje-error").textContent = t("No se ha podido publicar. Prueba de nuevo.");
    boton.disabled = false;
  }
}

function abrirNuevoMensaje(funcion) {
  alPublicar = funcion;
  if (!dialogoNuevo) dialogoNuevo = crearDialogo();
  dialogoNuevo.showModal();
}

// Con lo suyo ya escrito. En su propia ventana: lo que hubiera a medias en la de «Nuevo» sigue allí
async function abrirEditarMensaje(mensaje, alGuardar) {
  const textos = await textosParaEditar(mensaje);
  const dialogo = crearDialogo({ mensaje, alGuardar });
  const poner = (clase, valor) => { dialogo.querySelector(clase).value = valor; };
  poner(".mensaje-titulo", textos.titulo);
  poner(".mensaje-texto", textos.texto);
  poner(".mensaje-titulo-en", textos.tituloEn);
  poner(".mensaje-texto-en", textos.textoEn);
  poner(".mensaje-cantidad", textos.pokedolares);
  const enIngles = Boolean(textos.tituloEn || textos.textoEn);
  dialogo.querySelector(".mensaje-ingles").checked = enIngles;
  dialogo.querySelector(".mensaje-en").hidden = !enIngles;
  dialogo.addEventListener("close", () => dialogo.remove());
  dialogo.showModal();
}

async function guardarEditado(dialogo, { mensaje, alGuardar }) {
  const datos = leerDialogo(dialogo);
  if (!datos) return;
  const boton = dialogo.querySelector(".mensaje-publicar");
  boton.disabled = true;
  try {
    await editarMensaje(mensaje, datos);
    dialogo.close();
    alGuardar();
  } catch (error) {
    console.error(error);
    dialogo.querySelector(".mensaje-error").textContent = t("No se ha podido hacer. Prueba de nuevo.");
    boton.disabled = false;
  }
}
