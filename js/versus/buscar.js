// ---------- «Buscar lockes» ----------
//
// Dos ventanas:
//   · La lista (abrirBuscar): arriba, el «Locke de la semana» si hay uno (./semana.js), que es de todos; debajo, los tuyos que
//     buscan gente y los lockes y torneos de los demás. En esos se pide plaza, con una frase si se quiere.
//   · Quién quiere entrar en uno tuyo (abrirPlazas): su ficha, lo que dice, y aceptar o no.
//
// Los datos, en js/comun/busca-gente.js. Un locke sale aquí al encender «Busca gente» en su ventana (./index.js).

import { icono } from "../comun/iconos.js";
import { escaparHTML } from "../comun/utilidades.js";
import { t, LOCALE } from "../comun/idioma.js";
import { usuarioActual } from "../comun/nube.js";
import { miPerfil, perfilesDe, lockesJugados } from "../comun/perfiles.js";
import { estaBloqueado } from "../comun/chat.js";
import { nombreJuego } from "../comun/campo-juego.js";
import {
  busquedaDe, cargarBusquedas, escucharHilo, escucharSolicitudes, explicarFallo, faltanEnGrupo, miSilencio, miSolicitud, pedirUnirme,
  retirarSolicitud
} from "../comun/foro.js";
import { dejarDeBuscar, misBusquedas, responderPlaza, sigueBuscando } from "../comun/busca-gente.js";
import { solicitudesDe, marcarHiloVisto } from "../comun/avisos-foro.js";
import { miLockeDe, plazasDe, quienesVan, semanaVigente } from "../comun/semana.js";
import { abrirSemana, cara, plantillaClasificacion, textoApuntados, textoVidas } from "./semana.js";
import { abrirPerfilDe } from "../perfil.js";

const yo = () => (usuarioActual() || {}).uid || "";
const textoFaltan = (n) => t(n === 1 ? "Falta 1" : "Faltan {n}", { n });

let alCrear = () => {};  // abrir «Nuevo locke» con «Busca gente» encendido
let alAbrir = () => {};  // abrir un locke

export function iniciarBuscar({ crear, abrir }) {
  alCrear = crear;
  alAbrir = abrir;
}

function ventana(id) {
  let dialogo = document.querySelector(`#${id}`);
  if (dialogo) return dialogo;
  dialogo = document.createElement("dialog");
  dialogo.id = id;
  dialogo.className = "dialogo-sesion ventana-parche dialogo-buscar";
  document.body.append(dialogo);
  return dialogo;
}

const botonNombre = (perfil) => `<button type="button" class="bl-nombre" data-perfil="${escaparHTML(perfil.uid)}">${escaparHTML(perfil.nombre || t("Jugador"))}</button>`;

// ---------- La lista ----------

let lista = null;         // los de los demás (null, aún no han llegado)
let perfiles = new Map(); // de quienes los han creado
let pedidas = new Map();  // id -> cómo está mi solicitud: "pendiente", "rechazada" o ""
let semana = null;        // el locke de la semana, { clave, plantilla, apuntados, caras, gente } (null: no hay, o aún no se sabe)
let juego = "";           // el filtro
let pidiendo = "";        // el que tiene abierta la casilla para escribir
let verSemana = false;    // «Ver cómo van», abierto
let fallo = "";

export function abrirBuscar() {
  const dialogo = ventana("dialogo-buscar-lockes");
  lista = semana = null;
  juego = pidiendo = fallo = "";
  verSemana = false;
  dialogo.onclick = (e) => alPulsar(e, dialogo);
  dialogo.onchange = (e) => {
    if (!e.target.matches(".bl-juego")) return;
    juego = e.target.value;
    pintar();
  };
  dialogo.onsubmit = (e) => {
    e.preventDefault();
    pedir(e.target.closest("[data-id]").dataset.id, e.target.querySelector("input").value);
  };
  pintar();
  if (!dialogo.open) dialogo.showModal();
  cargar();
}

async function cargar() {
  cargarSemana().catch((error) => console.error("No se ha podido leer el locke de la semana", error));
  try {
    const todos = (await cargarBusquedas()).filter((hilo) => sigueBuscando(hilo) && hilo.uid !== yo() && !hilo.grupo.includes(yo()) && !estaBloqueado(hilo.uid));
    const [suyos, estados] = await Promise.all([
      perfilesDe([...new Set(todos.map((hilo) => hilo.uid))]),
      Promise.all(todos.map((hilo) => miSolicitud(hilo.id).catch(() => "")))
    ]);
    perfiles = suyos;
    pedidas = new Map(todos.map((hilo, i) => [hilo.id, estados[i]]));
    lista = todos;
  } catch (error) {
    console.error("No se han podido leer los lockes que buscan gente", error);
    lista = [];
    fallo = t("No se han podido cargar. Prueba de nuevo.");
  }
  pintar();
}

async function cargarSemana() {
  const ahora = await semanaVigente();
  if (!ahora) return;
  semana = { ...ahora, caras: [], gente: null };
  pintar();
  semana.caras = await quienesVan(ahora.clave, ahora.apuntados, 6);
  pintar();
}

function plantillaSemana() {
  if (!semana) return "";
  const { clave, plantilla, apuntados, caras, gente } = semana;
  const mio = miLockeDe(clave);
  const suyo = nombreJuego(plantilla);
  return `
    <article class="bl-fila bl-semana">
      <span class="bl-insignia">${icono("calendario")}</span>
      <div class="bl-datos">
        <span class="bl-etiqueta">${t("Locke de la semana")}</span>
        <h3>${escaparHTML(plantilla.nombre)}</h3>
        <p>${[suyo, plantilla.randomizer && "Randomlocke", textoVidas(plantilla)].filter(Boolean).map(escaparHTML).join(" · ")}${
          plantilla.premio ? ` · <span title="${t("Para cada uno que se lo pase")}"><span class="ficha-moneda"></span> ${plantilla.premio.toLocaleString(LOCALE)}</span>` : ""}</p>
        <span class="bl-semana-gente">
          ${apuntados.length
            ? `<span class="bl-caras">${caras.map((uno) => cara(uno)).join("")}</span>
               <button type="button" class="bl-ver-semana" aria-expanded="${verSemana}">${textoApuntados(apuntados.length, plantilla)} ${icono(verSemana ? "arriba" : "abajo")}</button>`
            : `<small>${t("Abierto a todos")}</small>`}
        </span>
      </div>
      <div class="bl-accion">
        ${mio
          ? `<button type="button" class="boton-gris" data-abrir="${escaparHTML(mio.id)}">${t("Abrir el mío")}</button>`
          : apuntados.length >= plazasDe(plantilla) ? `<button type="button" class="boton-gris bl-jugar">${t("Completo")}</button>`
          : `<button type="button" class="boton-seccion bl-jugar">${t("Ver y apuntarme")}</button>`}
      </div>
      ${verSemana && gente && gente.length ? plantillaClasificacion(gente, plantilla) : ""}
    </article>`;
}

function chips(hilo) {
  const suyo = nombreJuego(hilo);
  const torneo = busquedaDe(hilo.id).clase === "torneo";
  return `
    <span class="bl-chips">
      ${torneo ? `<span class="bl-chip">${icono("trofeo")} ${t("Torneo")}</span>` : ""}
      ${suyo ? `<span class="bl-chip">${icono("mando")} ${escaparHTML(suyo)}</span>` : ""}
      ${hilo.tipo && !torneo ? `<span class="bl-chip">${escaparHTML(hilo.tipo)}</span>` : ""}
      <span class="bl-chip faltan">${icono("personaMas")} ${textoFaltan(faltanEnGrupo(hilo))}</span>
    </span>`;
}

function plantillaMia(hilo) {
  const piden = solicitudesDe(hilo.id).length;
  return `
    <article class="bl-fila bl-mia" data-id="${escaparHTML(hilo.id)}">
      ${cara({ ...(miPerfil() || {}), uid: yo() }, "grande")}
      <div class="bl-datos">
        <h3>${escaparHTML(hilo.titulo)}</h3>
        ${chips(hilo)}
      </div>
      <div class="bl-accion">
        <button type="button" class="${piden ? "boton-seccion" : "boton-gris"} bl-plazas">${piden ? t("Quieren entrar ({n})", { n: piden }) : t("Es tuyo")}</button>
      </div>
    </article>`;
}

function plantillaDeOtro(hilo) {
  const suyo = perfiles.get(hilo.uid) || { uid: hilo.uid, nombre: t("Jugador") };
  const estado = pedidas.get(hilo.id);
  const accion = estado === "pendiente"
    ? `<small>${t("Plaza pedida")}</small><button type="button" class="boton-gris bl-retirar">${t("Retirar")}</button>`
    : estado === "rechazada" ? `<small>${t("Esta vez no ha podido ser")}</small>`
    : pidiendo === hilo.id ? "" : `<button type="button" class="boton-seccion bl-pedir">${t("Pedir plaza")}</button>`;
  return `
    <article class="bl-fila" data-id="${escaparHTML(hilo.id)}">
      ${cara(suyo, "grande")}
      <div class="bl-datos">
        <h3>${escaparHTML(hilo.titulo)}</h3>
        <span class="bl-de">${t("de {quien}", { quien: botonNombre(suyo) })}</span>
        ${hilo.texto ? `<p>«${escaparHTML(hilo.texto)}»</p>` : ""}
        ${chips(hilo)}
      </div>
      <div class="bl-accion">${accion}</div>
      ${pidiendo === hilo.id ? `
        <form class="bl-mensaje">
          <input type="text" maxlength="300" autocomplete="off" placeholder="${t("Cuéntale algo: cuándo juegas, qué has jugado… (opcional)")}" aria-label="${t("Mensaje")}">
          <button type="button" class="boton-gris bl-no-pedir">${t("Cancelar")}</button>
          <button type="submit" class="boton-seccion">${t("Pedir plaza")}</button>
        </form>` : ""}
    </article>`;
}

function pintar() {
  const dialogo = ventana("dialogo-buscar-lockes");
  const mias = misBusquedas();
  const suyos = lista || [];
  const juegos = [...new Map(suyos.map((hilo) => [nombreJuego(hilo), nombreJuego(hilo)])).keys()].filter(Boolean).sort((uno, otro) => uno.localeCompare(otro));
  if (juego && !juegos.includes(juego)) juego = "";
  const visibles = suyos.filter((hilo) => !juego || nombreJuego(hilo) === juego);

  // Lo que se esté escribiendo y por dónde se va, igual que estaba
  const antes = dialogo.querySelector(".bl-mensaje input");
  const escrito = antes ? antes.value : "";
  const foco = antes && document.activeElement === antes;
  const caja = dialogo.querySelector(".ventana-desliza");
  const altura = caja ? caja.scrollTop : 0;

  dialogo.innerHTML = `
    <div class="ventana-desliza">
      <h2>${icono("lupa")} ${t("Buscar lockes")}</h2>
      ${plantillaSemana()}
      <div class="bl-cabeza">
        <h3>${t("Buscan gente")}</h3>
        ${juegos.length > 1 ? `<select class="bl-juego" aria-label="${t("Juego")}"><option value="">${t("Cualquier juego")}</option>${juegos.map((nombre) => `<option ${nombre === juego ? "selected" : ""}>${escaparHTML(nombre)}</option>`).join("")}</select>` : ""}
      </div>
      <div class="bl-lista">
        ${juego ? "" : mias.map(plantillaMia).join("")}
        ${visibles.map(plantillaDeOtro).join("")}
        ${!lista ? `<p class="bl-nada">${t("Buscando...")}</p>` : ""}
        ${lista && !visibles.length && !mias.length ? `<p class="bl-nada">${fallo || t("Ahora mismo nadie más busca gente. Crea tu locke, enciende «Busca gente» y saldrá aquí.")}</p>` : ""}
      </div>
      <p class="bl-error" role="status"></p>
    </div>
    <div class="dialogo-botones">
      <button type="button" class="boton-gris boton-izquierda bl-crear">${icono("mas")} ${t("Crear uno que busque gente")}</button>
      <button type="button" class="boton-gris bl-cerrar">${t("Cerrar")}</button>
    </div>`;

  dialogo.querySelector(".ventana-desliza").scrollTop = altura;
  const ahora = dialogo.querySelector(".bl-mensaje input");
  if (ahora && antes) {
    ahora.value = escrito;
    if (foco) ahora.focus();
  }
}

async function alPulsar(e, dialogo) {
  const boton = e.target.closest("button");
  if (!boton) return;
  const fila = boton.closest("[data-id]");
  const id = fila ? fila.dataset.id : "";
  if (boton.dataset.perfil) abrirPerfilDe(boton.dataset.perfil);
  else if (boton.matches(".bl-cerrar")) dialogo.close();
  else if (boton.matches(".bl-crear")) {
    dialogo.close();
    alCrear();
  } else if (boton.matches(".bl-ver-semana")) {
    verSemana = !verSemana;
    pintar();
    if (verSemana && !semana.gente) {
      semana.gente = await quienesVan(semana.clave, semana.apuntados).catch(() => semana.caras);
      pintar();
    }
  } else if (boton.dataset.abrir) {
    dialogo.close();
    alAbrir(boton.dataset.abrir);
  } else if (boton.matches(".bl-plazas")) abrirPlazas(id);
  else if (boton.matches(".bl-pedir, .bl-no-pedir")) {
    pidiendo = boton.matches(".bl-pedir") ? id : "";
    pintar();
    const casilla = dialogo.querySelector(".bl-mensaje input");
    if (casilla) casilla.focus();
  } else if (boton.matches(".bl-retirar")) {
    boton.disabled = true;
    await intentar(dialogo, boton, async () => {
      await retirarSolicitud(id);
      pedidas.set(id, "");
      pintar();
    });
  } else if (boton.matches(".bl-jugar")) {
    boton.disabled = true;
    await intentar(dialogo, boton, () => abrirSemana(semana.plantilla.id));
    boton.disabled = false;
  }
}

async function pedir(id, mensaje) {
  const dialogo = ventana("dialogo-buscar-lockes");
  const boton = dialogo.querySelector(".bl-mensaje [type=submit]");
  boton.disabled = true;
  await intentar(dialogo, boton, async () => {
    await pedirUnirme(id, mensaje);
    pedidas.set(id, "pendiente");
    pidiendo = "";
    pintar();
  });
}

async function intentar(dialogo, boton, funcion) {
  dialogo.querySelector(".bl-error").textContent = "";
  try {
    await funcion();
  } catch (problema) {
    console.error(problema);
    boton.disabled = false;
    dialogo.querySelector(".bl-error").textContent = problema.message === "no-cabe" ? t("Ya no cabe nadie más, o ha terminado.") : explicarFallo(problema, await miSilencio());
  }
}

// ---------- Quién quiere entrar en uno mío ----------

let dejarDeEscuchar = [];

export function abrirPlazas(id) {
  const dialogo = ventana("dialogo-plazas");
  const { clase, id: suyo } = busquedaDe(id);
  let busqueda;              // (undefined, aún no ha llegado; null, ya no está)
  let piden = null;
  let gente = new Map();
  const ocupados = new Set();

  const pintarPlazas = () => {
    const faltan = busqueda ? faltanEnGrupo(busqueda) : 0;
    const buscando = sigueBuscando(busqueda);
    const filas = (piden || []).map((cada) => {
      const perfil = gente.get(cada.uid) || { uid: cada.uid, nombre: "" };
      const jugados = lockesJugados(perfil).length;
      const ganados = (perfil.ganados || []).length;
      return `
        <article class="bl-fila" data-uid="${escaparHTML(cada.uid)}">
          ${cara(perfil, "grande")}
          <div class="bl-datos">
            <h3>${botonNombre(perfil)}</h3>
            <span class="bl-de">${t(jugados === 1 ? "{n} locke" : "{n} lockes", { n: jugados })} · ${t(ganados === 1 ? "{n} ganado" : "{n} ganados", { n: ganados })}</span>
            ${cada.mensaje ? `<p>«${escaparHTML(cada.mensaje)}»</p>` : ""}
          </div>
          <div class="bl-accion bl-accion-doble">
            <button type="button" class="boton-gris bl-no" ${ocupados.has(cada.uid) ? "disabled" : ""}>${t("Rechazar")}</button>
            <button type="button" class="boton-seccion bl-si" ${ocupados.has(cada.uid) || !faltan ? "disabled" : ""}>${t("plaza|Aceptar")}</button>
          </div>
        </article>`;
    });
    const titulo = busqueda ? busqueda.titulo : "";
    dialogo.innerHTML = `
      <div class="ventana-desliza">
        <h2>${icono("personaMas")} ${t("Quieren entrar")}</h2>
        <p class="bl-sub"><b>${escaparHTML(titulo)}</b> ${busqueda ? `· ${buscando ? textoFaltan(faltan) : t("Ya no busca gente")}` : ""}</p>
        <div class="bl-lista">
          ${filas.join("")}
          ${piden && !filas.length ? `<p class="bl-nada">${buscando ? t("Nadie ha pedido plaza todavía. Te avisará la campana.") : t("No queda nadie por contestar.")}</p>` : ""}
        </div>
        <p class="bl-nota">${clase === "locke" ? t("A quien aceptes entra ya en el locke, aunque no seáis amigos. Pulsa su nombre para ver su perfil.") : t("A quien aceptes entra ya en el torneo, aunque no seáis amigos. Pulsa su nombre para ver su perfil.")}</p>
        <p class="bl-error" role="status"></p>
      </div>
      <div class="dialogo-botones">
        ${buscando ? `<button type="button" class="boton-gris boton-izquierda bl-parar">${t("Dejar de buscar")}</button>` : ""}
        <button type="button" class="boton-seccion bl-listo">${t("Listo")}</button>
      </div>`;
  };

  dialogo.onclick = async (e) => {
    const boton = e.target.closest("button");
    if (!boton) return;
    if (boton.dataset.perfil) abrirPerfilDe(boton.dataset.perfil);
    else if (boton.matches(".bl-listo")) dialogo.close();
    else if (boton.matches(".bl-parar")) {
      boton.disabled = true;
      await intentar(dialogo, boton, () => dejarDeBuscar(clase, suyo));
    } else if (boton.matches(".bl-si, .bl-no")) {
      const { uid } = boton.closest("[data-uid]").dataset;
      ocupados.add(uid);
      pintarPlazas();
      await intentar(dialogo, boton, () => responderPlaza(busqueda, uid, boton.matches(".bl-si")));
      ocupados.delete(uid);
      // Si ha fallado, que se pueda volver a pulsar (y el motivo, a la vista)
      for (const cada of dialogo.querySelectorAll(`[data-uid="${CSS.escape(uid)}"] .bl-accion button`)) cada.disabled = false;
    }
  };
  dialogo.onclose = () => {
    for (const dejar of dejarDeEscuchar) dejar();
    dejarDeEscuchar = [];
    const otra = document.querySelector("#dialogo-buscar-lockes");
    if (otra && otra.open) pintar();
  };

  for (const dejar of dejarDeEscuchar) dejar();
  const alFallar = (error) => console.error("No se han podido leer las solicitudes", error);
  dejarDeEscuchar = [
    escucharHilo(id, (hilo) => {
      busqueda = hilo;
      pintarPlazas();
    }, alFallar),
    escucharSolicitudes(id, async (todas) => {
      const pendientes = todas.filter((cada) => cada.estado === "pendiente" && !estaBloqueado(cada.uid));
      const faltan = pendientes.map((cada) => cada.uid).filter((uid) => !gente.has(uid));
      if (faltan.length) gente = new Map([...gente, ...(await perfilesDe(faltan).catch(() => new Map()))]);
      piden = pendientes;
      pintarPlazas();
      marcarHiloVisto(id); // ya las has visto: fuera de la campana
    }, alFallar)
  ];
  pintarPlazas();
  if (!dialogo.open) dialogo.showModal();
}
