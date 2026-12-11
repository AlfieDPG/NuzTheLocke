// Sección «Tienda»: en qué se gastan los Pokédólares (rediseño del 2026-11-20).
//
//   · Dos pestañas: «Escaparate» (en el código, «probador») y «Huevos». A la derecha, tu saldo, con la «i» que explica de dónde sale cada
//     Pokédólar.
//   · Probador: arriba, cómo te verían los demás en los sitios de verdad (la portada de tu perfil, tu fila en la
//     lista de amigos y un mensaje del chat, y al lado de este, el color de tu perfil, que se elige ahí mismo y es
//     botón que lleva a ponérselo) y, a la derecha, el carrito (lo que vas a comprar, de cualquier tipo y cuantas
//     cosas quieras: 3 huecos y, con más, «+n», que abre la lista entera; lo que cuesta y «Comprar»).
//     Abajo, lo que hay: «De oferta hoy» (4 cosas al azar cada día con un 25 % menos), fondos, marcos y títulos.
//     Tocar algo te lo prueba y, si no es tuyo, lo mete en el carrito (o lo saca); comprar solo compra: ponérselo es en
//     «Editar perfil» → «Personalización» (js/perfil.js, con lo de js/comun/aspecto.js). Antes era el único sitio donde se
//     cambia el aspecto (Editar perfil lleva aquí): por eso están también los fondos y marcos de logros. Sin
//     «Sin fondo», «Sin marco»... (2026-12-10): volver a tocar lo que se ve te enseña cómo quedas sin ello. Los que no tienes llevan candado: te los pruebas, pero no te los pones.
//     (Los títulos son solo los de la Tienda: los logros ya no dan título.)
//   · «Huevos»: la colección de js/juegos/coleccion.js.
//   · En el probador, el estante «Efectos»: los de la ruleta (js/comun/efectos-ruleta.js). Van al carrito como lo
//     demás (al elegir uno sale en la ruleta de arriba, que gira) y, puesto, se guarda con tus ruletas (no en el perfil).
//     Los diseños de la ruleta, en el suyo, «Ruleta» (2026-12-10: antes iban juntos).
//
// Los Pokédólares (cómo se ganan, cómo se guardan, comprar, las ofertas) están en js/comun/fichas.js.

import { icono } from "../comun/iconos.js";
import { escaparHTML } from "../comun/utilidades.js";
import { usuarioActual, alCambiarSesion, hayNube } from "../comun/nube.js";
import { miPerfil, alCambiarMiPerfil, guardarMiPerfil } from "../comun/perfiles.js";
import {
  FONDOS, FONDOS_TIENDA, FONDOS_METAL, FONDOS_TIPO, FONDOS_EEVEE, FONDOS_REGION, claseFondo, estiloFondo, fondoDe, desbloqueado,
  requisito, requisitoCorto
} from "../comun/fondos.js";
import {
  saldo, fichasDeLogros, fichasDeJuegos, fichasDeLockes, fichasDeApuestas, PREMIOS_LOCKE, BONO_MAX, FICHAS_POR_NIVEL, MARCOS, TITULOS,
  loTiene, porPrecio, marcoDe, tieneMarco, claseMarco, claseTitulo, tituloDe, comprarYPoner, ofertasDeHoy, precioDeHoy, DESCUENTO,
  COLORES_PERFIL, COLOR_PERFIL_DEFECTO, colorElegido, rgbDePerfil
} from "../comun/fichas.js";
import { fichasDeRegalos } from "../comun/regalos.js";
import { NIVELES, LOGROS } from "../comun/logros.js";
import { confirmar, avisar } from "../comun/ventanas.js";
import { t, LOCALE, segunIdioma } from "../comun/idioma.js";
import { deslizarElegidos } from "../comun/deslizadores.js";
import { estadoGuardado, guardarEstado } from "../comun/recordar.js";
import { probarEfecto, miniaturaRuleta } from "../comun/efectos-ruleta.js";
import { cargarHoja } from "../comun/hojas.js";
import {
  SIN, TIPOS, articuloDe, tipoDe, esTuyo, conCandado, loQuePide, puestoDe, fotoDeMuestra, muestraDe
} from "../comun/aspecto.js";

const TIPO_DEL_ESTANTE = { fondos: "fondo", marcos: "marco", titulos: "titulo", ruleta: "diseno", efectos: "efecto" };
const HUECOS_CARRITO = 3;

const vista = document.getElementById("vista-tienda");
const pestanas = vista.querySelector(".tienda-pestanas");
const saldoCaja = vista.querySelector(".tienda-saldo");
const cuerpo = vista.querySelector(".tienda-cuerpo");

const PESTANAS = [
  { id: "probador", nombre: t("Escaparate") },
  { id: "huevos", nombre: t("Huevos") }
];
// Dentro del probador
// (2026-12-10: los diseños de la ruleta y sus efectos, cada uno en su estante)
const ESTANTES = ["ofertas", "fondos", "marcos", "titulos", "ruleta", "efectos"];
const POR_PAGINA = 18; // 6 x 3 (bajos y alargados, como se ven luego en la portada); con más, por páginas
const ORDENES = [
  { id: "barato", nombre: () => t("Más baratos primero") },
  { id: "caro", nombre: () => t("Más caros primero") },
  { id: "faltan", nombre: () => t("Los que no tienes") },
  { id: "tuyos", nombre: () => t("Los que tienes") }
];

let pestana = "probador";
let estante = "ofertas";
let orden = "barato";
let pagina = 0;
// Al recargar, donde estabas: la pestaña, el estante, el orden y la página (js/comun/recordar.js)
({ pestana, estante, orden, pagina } = estadoGuardado("tienda", { pestana, estante, orden, pagina }));
if (!PESTANAS.some((cada) => cada.id === pestana)) pestana = "probador";
if (!ESTANTES.includes(estante)) estante = "ofertas";
if (!Number.isInteger(pagina) || pagina < 0) pagina = 0;
let ocupado = false;
// El carrito: lo que vas a comprar, en el orden en que lo has cogido (de cualquier tipo y cuantos quieras).
// Aparte, lo que te pruebas: lo último que has tocado de cada tipo ({ fondo, marco, titulo, efecto }), que es
// lo que se ve arriba. La Tienda solo vende: ponérselo es en «Editar perfil» → «Personalización».
let carrito = [];
let probando = {};
// La ruleta de verdad (js/ruleta/index.js, ruletaDeMuestra) para verla arriba, con su hoja: se carga al
// pintar lo de arriba. Mientras, la miniatura
let moduloRuleta = null;
function cargarRuleta() {
  if (moduloRuleta) return;
  cargarHoja("ruleta").catch(() => {});
  import("../ruleta/index.js")
    .then((modulo) => {
      moduloRuleta = modulo;
      pintarArriba();
    })
    .catch((error) => console.error(error));
}

const numero = (n) => n.toLocaleString(LOCALE);
const moneda = (n) => `<span class="ficha-cifra"><span class="ficha-moneda"></span>${numero(n)}</span>`;

// ---------- Saldo ----------

// De dónde salen los tuyos: [[de qué, cuántos]] (solo lo que no es cero)
function desglose(perfil) {
  return [
    [t("logros"), fichasDeLogros(perfil)],
    [t("retos"), fichasDeJuegos(perfil)],
    [t("lockes"), fichasDeLockes(perfil)],
    [t("regalos"), fichasDeRegalos(perfil)],
    [t("apuestas"), fichasDeApuestas(perfil)]
  ].filter(([, cuanto]) => cuanto > 0);
}

function comoSeGanan() {
  const niveles = Object.entries(FICHAS_POR_NIVEL).map(([nivel, fichas]) => `${NIVELES[nivel]} ${fichas}`).join(" · ");
  const perfil = usuarioActual() ? miPerfil() : null;
  const tuyos = perfil ? desglose(perfil) : [];
  return [
    ...(tuyos.length ? [t("Los tuyos: {lista}.", { lista: tuyos.map(([de, cuanto]) => `${numero(cuanto)} ${de}`).join(" · ") })] : []),
    t("Cómo se ganan Pokédólares"),
    t("Con cada logro, según su nivel: {niveles}. También los que ya tenías.", { niveles }),
    t("Con los retos del día de «Juegos», según lo bien que te salgan, y con la racha: hasta {max} más por reto.", { max: BONO_MAX }),
    t("Terminando lockes con amigos en «Lockes»: el ganador {a}, el segundo {b}, el tercero {c} y el resto {d}. Si nadie gana, {d} cada uno.", {
      a: PREMIOS_LOCKE[1], b: PREMIOS_LOCKE[2], c: PREMIOS_LOCKE[3], d: PREMIOS_LOCKE.resto
    })
  ].join("\n\n");
}

// A la derecha de las pestañas
function pintarSaldo() {
  const perfil = usuarioActual() ? miPerfil() : null;
  saldoCaja.innerHTML = perfil
    ? `
      <div class="boton-ir tienda-saldo-cifra">
        <span class="ficha-moneda"></span>
        <strong>${numero(saldo(perfil))}</strong>
        <small class="boton-ir-texto">${t("Pokédólares")}</small>
        <button class="juegos-info" aria-label="${t("De dónde salen tus Pokédólares")}" title="${t("De dónde salen tus Pokédólares")}">i</button>
      </div>`
    : "";
}

// Lo que se ve arriba: lo último que has tocado de cada tipo (te lo pruebas) o, si nada, lo que llevas
function seVe(perfil, tipo) {
  return probando[tipo] || puestoDe(perfil, tipo);
}

function plantillaArticulo(articulo, perfil, ofertas) {
  const tipo = tipoDe(articulo.id);
  const tuyo = esTuyo(perfil, articulo);
  const candado = conCandado(perfil, articulo);
  const puesto = puestoDe(perfil, tipo) === articulo.id;
  const elegido = carrito.includes(articulo.id);
  const oferta = ofertas.includes(articulo.id);
  const precio = precioDeHoy(articulo);
  const [pide, pideCorto] = candado ? loQuePide(articulo) : ["", ""];
  let pie;
  if (puesto) pie = `<span class="tp-tuyo">${t("Puesto")}</span>`;
  else if (articulo.sin) pie = "";
  else if (tuyo) pie = `<span class="tp-tuyo">${t("Tuyo")}</span>`;
  else if (candado) pie = `<span class="tp-candado">${icono("candado")}${escaparHTML(pideCorto)}</span>`;
  else pie = `<span class="tp-precio ${perfil && saldo(perfil) < precio ? "no-llega" : ""}">${oferta ? `<s>${numero(articulo.precio)}</s>` : ""}${moneda(precio)}</span>`;
  return `
    <button class="tp-articulo ${elegido ? "elegido" : ""} ${puesto ? "puesto" : ""} ${candado ? "con-candado" : ""}" data-elegir="${escaparHTML(articulo.id)}"
            title="${escaparHTML(candado ? `${articulo.nombre} · ${pide}` : articulo.nombre)}">
      ${muestraDe(articulo, tipo, perfil)}
      ${candado ? `<span class="tp-candado-sobre">${icono("candado")}</span>` : ""}
      ${oferta && !tuyo ? `<span class="tp-descuento">−${Math.round(DESCUENTO * 100)} %</span>` : ""}
      <span class="tp-pie"><b>${escaparHTML(articulo.nombre)}</b>${pie}</span>
    </button>`;
}

// Lo que se compra (del más barato al más caro, o al revés) y al final los de logros. Sin los «Sin...»
// (2026-12-10): no se compran ni se ponen aquí; para verte sin algo, se vuelve a pulsar lo que se ve (elegir)
function articulosDelEstante(perfil) {
  const lista = (estante === "ofertas"
    ? ofertasDeHoy().map(articuloDe).filter(Boolean)
    : TIPOS[TIPO_DEL_ESTANTE[estante]].lista(perfil)).filter((articulo) => !articulo.sin);
  const grupo = (articulo) => (articulo.precio ? 1 : 2);
  const precio = (articulo) => precioDeHoy(articulo);
  const tuyo = (articulo) => (esTuyo(perfil, articulo) ? 1 : 0);
  const ordenada = lista.slice().sort((uno, otro) => grupo(uno) - grupo(otro) || (orden === "caro" ? precio(otro) - precio(uno) : precio(uno) - precio(otro)));
  if (orden === "faltan") ordenada.sort((uno, otro) => tuyo(uno) - tuyo(otro));
  if (orden === "tuyos") ordenada.sort((uno, otro) => tuyo(otro) - tuyo(uno));
  return ordenada;
}

// ---------- Cómo te verían ----------

function plantillaAsiTeVerian(perfil) {
  const fondo = articuloDe(seVe(perfil, "fondo")).sin ? "" : seVe(perfil, "fondo");
  const marco = articuloDe(seVe(perfil, "marco")).sin ? "" : seVe(perfil, "marco");
  const elegido = articuloDe(seVe(perfil, "titulo"));
  const titulo = elegido && !elegido.sin ? elegido : null;
  const placa = titulo ? `<span class="perfil-titulo ${claseTitulo(titulo)}">${escaparHTML(titulo.nombre)}</span>` : "";
  const placaChica = titulo ? `<span class="perfil-titulo ${claseTitulo(titulo)} pequeno">${escaparHTML(titulo.nombre)}</span>` : "";
  const visual = fondo ? { clase: `lleva-fondo ${claseFondo(fondo)}`, estilo: estiloFondo(fondo) } : { clase: "", estilo: "" };
  const color = rgbDePerfil(perfil);
  const nombre = escaparHTML(perfil.nombre || t("Jugador"));
  const frase = (perfil.sobreMi || "").trim();
  // «Probándotelo», donde se ve lo que te pruebas: en el perfil o en la ruleta
  const probandoPerfil = ["fondo", "marco", "titulo"].some((tipo) => tipo in probando);
  const probandoRuleta = ["diseno", "efecto"].some((tipo) => tipo in probando);
  return `
    <div class="tp-asi-perfil">
    <span class="tp-donde">${t("En tu perfil")}</span>
    <header class="amigo-portada tp-portada ${visual.clase}" style="--color-vista: ${color}; ${visual.estilo}">
      ${probandoPerfil ? `<span class="tp-probando">${t("Probándotelo")}</span>` : ""}
      <span class="perfil-ficha-foto amigo-portada-foto ${claseMarco(marco)}">${fotoDeMuestra(perfil, "perfil-foto")}</span>
      <div class="amigo-portada-quien">
        <h2 class="amigo-portada-nombre-solo">${nombre}</h2>
        <div class="amigo-portada-nombre">${placa}</div>
        <p class="amigo-portada-frase">${frase ? `«${escaparHTML(frase)}»` : ""}</p>
      </div>
    </header>
    <div class="tp-dos">
      <div>
        <span class="tp-donde">${t("En la lista de amigos")}</span>
        <div class="amigo-fila tp-fila ${visual.clase}" style="--color-vista: ${color}; ${visual.estilo}">
          <span class="jugador-foto ${claseMarco(marco)}" style="--foto: 2.7rem">${fotoDeMuestra(perfil)}</span>
          <span class="amigo-fila-quien"><b class="amigo-fila-nombre">${nombre}</b>${placaChica ? `<span class="amigo-fila-titulo">${placaChica}</span>` : ""}<span class="amigo-fila-estado"><span class="amigo-punto"></span>${t("Conectado")}</span></span>
          <span class="amigo-fila-marcador"><b>3 – 1</b><small>${t("contigo")}</small></span>
        </div>
      </div>
      <div>
        <span class="tp-donde">${t("En el chat")}</span>
        <div class="tp-mensaje">
          <span class="tienda-foto ${claseMarco(marco)}">${fotoDeMuestra(perfil)}</span>
          <span class="tp-mensaje-texto"><span><b>${nombre}</b>${placaChica}</span><p>${t("¿Alguien se apunta a un Soul Link este finde?")}</p></span>
        </div>
      </div>
      <div class="tp-personalizar">
        <span class="tp-donde">${t("Lo tuyo")}</span>
        <div class="tp-lo-tuyo">
          ${[["fondo", t("Fondos")], ["marco", t("Marcos")], ["titulo", t("Títulos")], ["ruleta", t("Ruleta")]].map(([tipo, nombre]) => {
            const lista = tipo === "ruleta" ? [...TIPOS.diseno.lista(perfil), ...TIPOS.efecto.lista(perfil)] : TIPOS[tipo].lista(perfil);
            const tuyos = lista.filter((articulo) => !articulo.sin && esTuyo(perfil, articulo)).length;
            return `<span><b>${tuyos}</b><small>${escaparHTML(nombre)}</small></span>`;
          }).join("")}
          <button class="tp-ir-personalizar" data-accion="personalizar" title="${t("Personalizar mi perfil")}" aria-label="${t("Personalizar mi perfil")}">${icono("lapiz")}</button>
        </div>
      </div>
    </div>
    </div>
    ${plantillaRuleta(perfil, probandoRuleta)}`;
}

// A la derecha de todo lo demás, siempre (2026-12-10, pedido: antes, encima y solo en sus estantes): tu ruleta
// de verdad con el diseño que se ve, moviéndose. Un efecto, al tocarlo, sale en ella mientras gira
// (probarEnLaRuleta)
function plantillaRuleta(perfil, seEstaProbando) {
  cargarRuleta();
  const diseno = seVe(perfil, "diseno");
  const real = diseno && !articuloDe(diseno).sin ? diseno : "";
  return `
    <div class="tp-ruleta">
      <span class="tp-donde">${t("En tu ruleta")}</span>
      ${seEstaProbando ? `<span class="tp-probando">${t("Probándotelo")}</span>` : ""}
      <div class="tp-ruleta-rueda">${moduloRuleta ? moduloRuleta.ruletaDeMuestra(real) : miniaturaRuleta(real, "")}</div>
    </div>`;
}

let vueltasMuestra = 0;
function probarEnLaRuleta(id) {
  const panel = cuerpo.querySelector(".tp-ruleta");
  if (!panel) return false;
  const marco = panel.querySelector(".ruleta-marco");
  const giro = panel.querySelector(".ruleta-giro");
  if (giro && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
    vueltasMuestra += 720 + Math.round(Math.random() * 360);
    giro.getBoundingClientRect(); // recién pintada: que salga desde donde está
    giro.style.transition = "transform 1400ms cubic-bezier(0.12, 0.8, 0.18, 1)";
    giro.style.transform = `rotate(${vueltasMuestra}deg)`;
  }
  probarEfecto(id, panel, marco || panel);
  return true;
}

// ---------- El carrito ----------

const enCarrito = () => carrito.map(articuloDe).filter(Boolean);

// Lo que se cobra: lo que no es tuyo y se vende (lo demás no entra en el carrito, pero por si acaso)
function porComprar(perfil) {
  return enCarrito().filter((articulo) => !esTuyo(perfil, articulo) && articulo.precio);
}

function miniDe(articulo, perfil) {
  const tipo = tipoDe(articulo.id);
  const id = articulo.id;
  if (tipo === "fondo") return `<span class="tp-mini tienda-muestra ${claseFondo(id)}" style="${estiloFondo(id)}"></span>`;
  if (tipo === "marco") return `<span class="tp-mini"><span class="tienda-foto ${claseMarco(id)}">${fotoDeMuestra(perfil)}</span></span>`;
  if (tipo === "efecto" || tipo === "diseno") return `<span class="tp-mini tienda-muestra tienda-muestra-efecto">${tipo === "diseno" ? miniaturaRuleta(id, "") : miniaturaRuleta("", id)}</span>`;
  return `<span class="tp-mini"><span class="perfil-titulo ${claseTitulo(articulo)} pequeno">${escaparHTML(articulo.nombre)}</span></span>`;
}

function plantillaRanura(perfil, articulo, ofertas) {
  const tipo = tipoDe(articulo.id);
  const id = articulo.id;
  return `
    <div class="tp-ranura">
      ${miniDe(articulo, perfil)}
      <span class="tp-ranura-quien"><small>${TIPOS[tipo].nombre()}</small><b>${escaparHTML(articulo.nombre)}</b></span>
      <span class="tp-precio">${ofertas.includes(id) ? `<s>${numero(articulo.precio)}</s>` : ""}${moneda(precioDeHoy(articulo))}</span>
      <button class="tp-quitar" data-sacar="${escaparHTML(id)}" title="${t("Sacar del carrito")}" aria-label="${t("Sacar del carrito")}">${icono("aspa")}</button>
    </div>`;
}

function plantillaCarrito(perfil, ofertas) {
  const dentro = enCarrito();
  const comprar = porComprar(perfil);
  const total = comprar.reduce((suma, articulo) => suma + precioDeHoy(articulo), 0);
  const faltan = total - saldo(perfil);
  // Hasta 3, cada uno en su hueco; con más, los 2 primeros y «+n», que abre la lista entera
  const vistos = dentro.length > HUECOS_CARRITO ? dentro.slice(0, HUECOS_CARRITO - 1) : dentro;
  const mas = dentro.length - vistos.length;
  const huecos = Array.from({ length: HUECOS_CARRITO - vistos.length - (mas ? 1 : 0) }, () => `<div class="tp-ranura tp-ranura-hueco"></div>`).join("");
  return `
    <h3>${icono("tienda")} ${t("Carrito")} ${dentro.length ? `<small>${dentro.length}</small>` : ""}</h3>
    ${vistos.map((articulo) => plantillaRanura(perfil, articulo, ofertas)).join("")}
    ${mas ? `<button class="tp-ranura tp-ranura-mas" data-accion="ver-carrito">+${mas}</button>` : ""}${huecos}
    <div class="tp-total">
      <span class="tp-cuenta">
        <b>${moneda(total)}</b>
        ${faltan > 0 ? `<small class="no-llega">${t("Te faltan {n}", { n: numero(faltan) })}</small>` : ""}
      </span>
      <button class="tp-vaciar" data-accion="vaciar" ${dentro.length ? "" : "disabled"}>${t("Vaciar")}</button>
      <button class="tp-comprar" data-accion="comprar" ${!comprar.length || faltan > 0 ? "disabled" : ""}>${
        comprar.length > 1 ? t("Comprar los {n}", { n: comprar.length }) : t("Comprar")}</button>
    </div>`;
}

// «+n»: todo el carrito en una ventana, para sacar lo que sobre
let dialogoCarrito = null;

function abrirCarrito() {
  const perfil = miPerfil();
  if (!perfil) return;
  if (!dialogoCarrito) {
    dialogoCarrito = document.createElement("dialog");
    dialogoCarrito.className = "dialogo-sesion dialogo-carrito ventana-parche";
    document.body.appendChild(dialogoCarrito);
    dialogoCarrito.addEventListener("click", (e) => {
      const caja = dialogoCarrito.getBoundingClientRect();
      if (e.target === dialogoCarrito && (e.clientX < caja.left || e.clientX > caja.right || e.clientY < caja.top || e.clientY > caja.bottom)) {
        dialogoCarrito.close();
        return;
      }
      const boton = e.target.closest("button");
      if (!boton) return;
      if (boton.dataset.sacar) {
        sacar(boton.dataset.sacar);
        if (carrito.length <= HUECOS_CARRITO) dialogoCarrito.close();
        else pintarVentanaCarrito();
      } else if (boton.dataset.accion === "comprar") {
        dialogoCarrito.close();
        comprarCarrito();
      } else if (boton.dataset.accion === "cerrar") dialogoCarrito.close();
    });
  }
  pintarVentanaCarrito();
  dialogoCarrito.showModal();
}

function pintarVentanaCarrito() {
  const perfil = miPerfil();
  const ofertas = ofertasDeHoy();
  const comprar = porComprar(perfil);
  const total = comprar.reduce((suma, articulo) => suma + precioDeHoy(articulo), 0);
  dialogoCarrito.style.setProperty("--color-vista", "200, 118, 74");
  dialogoCarrito.innerHTML = `
    <div class="ventana-desliza">
      <h2>${icono("tienda")} ${t("Carrito")}</h2>
      <div class="tp-carrito-entero">${enCarrito().map((articulo) => plantillaRanura(perfil, articulo, ofertas)).join("")}</div>
    </div>
    <div class="dialogo-botones">
      <span class="tp-cuenta"><b>${moneda(total)}</b></span>
      <button class="boton-gris" data-accion="cerrar">${t("Cerrar")}</button>
      <button class="tp-comprar" data-accion="comprar" ${!comprar.length || total > saldo(perfil) ? "disabled" : ""}>${
        comprar.length > 1 ? t("Comprar los {n}", { n: comprar.length }) : t("Comprar")}</button>
    </div>`;
}

// ---------- Pintar ----------

function pintarPestanas() {
  pestanas.innerHTML = PESTANAS.map(
    (cada) => `<button data-pestana="${cada.id}" class="${cada.id === pestana ? "activa elegido" : ""}">${cada.nombre}</button>`
  ).join("");
  // El parche de la elegida se desliza (js/comun/deslizadores.js)
  deslizarElegidos(vista, ".tienda-pestanas");
}

function plantillaContenidoEstante(perfil, ofertas) {
  const lista = articulosDelEstante(perfil);
  const cuentan = lista.filter((articulo) => !articulo.sin);
  const tuyos = cuentan.filter((articulo) => esTuyo(perfil, articulo)).length;
  const paginas = Math.max(1, Math.ceil(lista.length / POR_PAGINA));
  pagina = Math.min(pagina, paginas - 1);
  const vistos = lista.slice(pagina * POR_PAGINA, (pagina + 1) * POR_PAGINA);
  // Las ofertas son siempre 12: dos filas, sin una tercera de huecos
  const huecos = Array.from({ length: estante === "ofertas" ? 0 : POR_PAGINA - vistos.length }, () => `<span class="tp-hueco"></span>`).join("");
  const herramientas = `
      <div class="tp-orden">
        <button class="tp-orden-boton" data-abrir-orden aria-haspopup="listbox" aria-expanded="false" title="${t("Ordenar")}">
          ${ORDENES.find((cada) => cada.id === orden).nombre()}${icono("abajo")}
        </button>
        <div class="tp-orden-lista" role="listbox" hidden>
          ${ORDENES.map((cada) => `<button role="option" data-orden="${cada.id}" class="${cada.id === orden ? "elegido" : ""}" aria-selected="${cada.id === orden}">${cada.nombre()}</button>`).join("")}
        </div>
      </div>
      ${paginas > 1 ? `
        <span class="tp-paginas">
          <button data-pagina="-1" ${pagina === 0 ? "disabled" : ""} aria-label="${t("Anterior")}">${icono("izquierda")}</button>
          <b>${pagina + 1}/${paginas}</b>
          <button data-pagina="1" ${pagina === paginas - 1 ? "disabled" : ""} aria-label="${t("Siguiente")}">${icono("derecha")}</button>
        </span>` : ""}
      <span class="tp-progreso"><small>${t("Tienes {n} de {total}", { n: tuyos, total: cuentan.length })}</small><span class="tp-barrita"><i style="width: ${cuentan.length ? Math.round((100 * tuyos) / cuentan.length) : 0}%"></i></span></span>`;
  const rejilla = `
    <div class="tp-rejilla ${estante === "marcos" ? "tp-rejilla-marcos" : ""} ${estante === "ruleta" || estante === "efectos" ? "tp-rejilla-ruleta" : ""} ${estante === "ofertas" ? "tp-rejilla-ofertas" : ""}">
      ${vistos.map((articulo) => plantillaArticulo(articulo, perfil, ofertas)).join("")}${huecos}
    </div>`;
  return { herramientas, rejilla };
}

// Una sola fila arriba: los estantes y, separados, ordenar, las páginas y, en la esquina, cuántos tienes
function plantillaEstante(perfil, ofertas) {
  const { herramientas, rejilla } = plantillaContenidoEstante(perfil, ofertas);
  const nombres = { ofertas: t("Ofertas del día de hoy"), fondos: t("Fondos"), marcos: t("Marcos"), titulos: t("Títulos"), ruleta: t("Ruleta"), efectos: t("Efectos") };
  return `
    <div class="tp-estante-cabeza">
      <div class="tp-segmentos" role="tablist">
        <span class="tp-indicador" aria-hidden="true"></span>
        ${ESTANTES.map((cada) => `<button data-estante="${cada}" class="${cada === estante ? "activo" : ""}">${nombres[cada]}</button>`).join("")}
      </div>
      <div class="tp-estante-herramientas">${herramientas}</div>
    </div>
    <div class="tp-estante-contenido">${rejilla}</div>`;
}

// El resalte de la pestaña elegida, debajo de ella (se desliza al cambiar: css/tienda.css, .tp-indicador)
function moverIndicador(sinTransicion = false) {
  const segmentos = cuerpo.querySelector(".tp-segmentos");
  const activo = segmentos && segmentos.querySelector("button.activo");
  if (!activo) return;
  const indicador = segmentos.querySelector(".tp-indicador");
  indicador.classList.toggle("sin-transicion", sinTransicion);
  indicador.style.left = `${activo.offsetLeft}px`;
  indicador.style.width = `${activo.offsetWidth}px`;
}

// Solo lo de dentro del estante (las pestañas se quedan, y así el resalte se desliza)
// Al recargar, donde estabas (js/comun/recordar.js): se apunta cada vez que se pinta algo
const apuntarDondeEstas = () => guardarEstado("tienda", { pestana, estante, orden, pagina });

function pintarEstante() {
  apuntarDondeEstas();
  const perfil = miPerfil();
  const caja = cuerpo.querySelector(".tp-estante-contenido");
  if (!perfil || !caja) return pintarCuerpo();
  for (const boton of cuerpo.querySelectorAll(".tp-segmentos [data-estante]")) boton.classList.toggle("activo", boton.dataset.estante === estante);
  moverIndicador();
  const { herramientas, rejilla: nueva } = plantillaContenidoEstante(perfil, ofertasDeHoy());
  caja.innerHTML = nueva;
  const barra = cuerpo.querySelector(".tp-estante-herramientas");
  if (barra) barra.innerHTML = herramientas;
  const rejilla = caja.querySelector(".tp-rejilla");
  rejilla.classList.remove("entra");
  void rejilla.offsetWidth;
  rejilla.classList.add("entra");
  return undefined;
}

// Lo de arriba (cómo te verían y el carrito), sin tocar el estante
function pintarArriba() {
  const perfil = miPerfil();
  const asi = cuerpo.querySelector(".tp-asi");
  const caja = cuerpo.querySelector(".tp-carrito");
  if (!perfil || !asi || !caja) return pintarCuerpo();
  const ofertas = ofertasDeHoy();
  asi.innerHTML = plantillaAsiTeVerian(perfil);
  caja.innerHTML = plantillaCarrito(perfil, ofertas);
  // Lo elegido, marcado en el estante
  for (const boton of cuerpo.querySelectorAll(".tp-estante [data-elegir]")) {
    boton.classList.toggle("elegido", carrito.includes(boton.dataset.elegir));
  }
  return undefined;
}

function pintarCuerpo() {
  apuntarDondeEstas();
  const perfil = usuarioActual() ? miPerfil() : null;
  cuerpo.classList.toggle("es-probador", pestana === "probador");
  if (pestana === "huevos") {
    cuerpo.innerHTML = `<div class="tienda-principal"><div class="coleccion"></div></div>`;
    import("../juegos/coleccion.js")
      .then(({ montarColeccion }) => montarColeccion(cuerpo.querySelector(".coleccion")))
      .catch((error) => {
        console.error(error);
        cuerpo.querySelector(".tienda-principal").innerHTML = `<p class="juego-cargando">${t("No se ha podido cargar la colección. Comprueba la conexión y vuelve a entrar.")}</p>`;
      });
    return;
  }
  if (!perfil) {
    // Sin sesión: un bloque con su insignia (css/layout.css) y el botón de entrar
    cuerpo.innerHTML = `
      <div class="tienda-sin-sesion">
        ${icono("tienda")}
        <p>${t("Inicia sesión para comprar.")}</p>
        ${hayNube() ? `<button type="button" class="tienda-entrar">${icono("persona")} ${t("Iniciar sesión")}</button>` : ""}
      </div>`;
    return;
  }
  const ofertas = ofertasDeHoy();
  cuerpo.innerHTML = `
    <div class="tp-probador">
      <section class="tp-caja tp-asi">${plantillaAsiTeVerian(perfil)}</section>
      <section class="tp-caja tp-carrito">${plantillaCarrito(perfil, ofertas)}</section>
      <section class="tp-caja tp-estante">${plantillaEstante(perfil, ofertas)}</section>
    </div>`;
  moverIndicador(true);
}

function pintarTodo() {
  pintarPestanas();
  pintarSaldo();
  pintarCuerpo();
}

// Tocar algo: te lo pruebas (se ve arriba y, un efecto, encima de su tarjeta); si se vende y no es tuyo, además
// entra en el carrito. Tocar lo que ya se ve (también lo que llevas puesto): te ves sin él (y sale del carrito).
function elegir(id) {
  const perfil = miPerfil();
  const articulo = articuloDe(id);
  if (!articulo) return;
  const tipo = tipoDe(id);
  const sePuedeComprar = !articulo.sin && articulo.precio && !esTuyo(perfil, articulo);
  if (seVe(perfil, tipo) === id) {
    carrito = carrito.filter((cada) => cada !== id);
    if (puestoDe(perfil, tipo) === SIN[tipo].id) delete probando[tipo];
    else probando[tipo] = SIN[tipo].id;
  } else {
    if (sePuedeComprar && !carrito.includes(id)) carrito.push(id);
    if (puestoDe(perfil, tipo) === id) delete probando[tipo];
    else probando[tipo] = id;
  }
  pintarArriba();
  if (tipo === "efecto" && !articulo.sin && probando.efecto === id && !probarEnLaRuleta(id)) {
    const tarjeta = [...cuerpo.querySelectorAll("[data-elegir]")].find((boton) => boton.dataset.elegir === id);
    const muestra = tarjeta && tarjeta.querySelector(".tienda-muestra");
    if (muestra) probarEfecto(id, muestra, muestra);
  }
}

function sacar(id) {
  carrito = carrito.filter((cada) => cada !== id);
  for (const [tipo, cada] of Object.entries(probando)) if (cada === id) delete probando[tipo];
  pintarArriba();
}

// Ir a ponérselo: «Editar perfil» → «Personalización»
function irAPersonalizar() {
  import("../perfil.js")
    .then(({ abrirPersonalizacion }) => abrirPersonalizacion())
    .catch((error) => console.error(error));
}

// Comprar lo del carrito (no se pone: eso, en la personalización del perfil)
async function comprarCarrito() {
  const perfil = miPerfil();
  if (!perfil || ocupado) return;
  const comprar = porComprar(perfil);
  if (!comprar.length) return;
  const total = comprar.reduce((suma, articulo) => suma + precioDeHoy(articulo), 0);
  const lista = comprar.map((articulo) => `«${articulo.nombre}»`).join(", ");
  if (!(await confirmar(t("¿Comprar {lista} por {n} Pokédólares?", { lista, n: numero(total) }), { aceptar: t("Comprar") }))) return;
  ocupado = true;
  let comprado = false;
  try {
    const fallo = await comprarYPoner(comprar.map((articulo) => articulo.id), {});
    if (fallo) await avisar(fallo);
    else {
      comprado = true;
      carrito = [];
    }
  } catch (error) {
    console.error(error);
    await avisar(t("No se ha podido guardar. Prueba otra vez."));
  } finally {
    ocupado = false;
    pintarCuerpo();
  }
  if (comprado && (await confirmar(t("¡Comprado! Ya es tuyo. ¿Te lo pones ahora?"), { aceptar: t("Personalizar mi perfil"), cancelar: t("Ahora no") }))) {
    irAPersonalizar();
  }
}

function abrirOrden(si) {
  const lista = cuerpo.querySelector(".tp-orden-lista");
  const boton = cuerpo.querySelector(".tp-orden-boton");
  if (!lista || !boton) return;
  lista.hidden = !si;
  boton.setAttribute("aria-expanded", String(si));
}

function alPulsar(e) {
  if (e.target.closest(".juegos-info:not(.coleccion-info)")) {
    avisar(comoSeGanan());
    return;
  }
  const boton = e.target.closest("button");
  if (!boton) return;
  if (boton.classList.contains("tienda-entrar")) {
    document.querySelector(".sesion-boton").click();
    return;
  }
  if (boton.hasAttribute("data-abrir-orden")) {
    abrirOrden(cuerpo.querySelector(".tp-orden-lista").hidden);
    return;
  }
  if (boton.dataset.orden) {
    orden = boton.dataset.orden;
    pagina = 0;
    pintarEstante();
    return;
  }
  if (boton.dataset.estante) {
    if (boton.dataset.estante === estante) return;
    estante = boton.dataset.estante;
    pagina = 0;
    pintarEstante();
  } else if (boton.dataset.pagina) {
    pagina += Number(boton.dataset.pagina);
    pintarEstante();
  } else if (boton.dataset.elegir) elegir(boton.dataset.elegir);
  else if (boton.dataset.sacar) sacar(boton.dataset.sacar);
  else if (boton.dataset.accion === "vaciar") {
    carrito = [];
    probando = {};
    pintarArriba();
  } else if (boton.dataset.accion === "comprar") comprarCarrito();
  else if (boton.dataset.accion === "ver-carrito") abrirCarrito();
  else if (boton.dataset.accion === "personalizar") irAPersonalizar();
}

export function iniciar() {
  // El nombre de la sección, arriba a la izquierda (css/layout.css); a su lado, las pestañas
  vista.insertAdjacentHTML("afterbegin", `<h2 class="seccion-titulo">${icono("tienda")} ${t("Tienda")}</h2>`);
  new ResizeObserver(() => deslizarElegidos(vista, ".tienda-pestanas")).observe(pestanas);
  saldoCaja.addEventListener("click", (e) => {
    if (e.target.closest(".juegos-info")) avisar(comoSeGanan());
  });
  pestanas.addEventListener("click", (e) => {
    const boton = e.target.closest("[data-pestana]");
    if (!boton || boton.dataset.pestana === pestana) return;
    pestana = boton.dataset.pestana;
    pintarPestanas();
    pintarCuerpo();
  });
  cuerpo.addEventListener("click", alPulsar);
  // El desplegable de ordenar se cierra al pulsar fuera o con Escape
  document.addEventListener("click", (e) => {
    if (!e.target.closest(".tp-orden")) abrirOrden(false);
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") abrirOrden(false);
  });
  window.addEventListener("resize", () => moverIndicador(true));

  alCambiarMiPerfil(() => {
    if (vista.hidden) return;
    pintarSaldo();
    if (pestana !== "probador") return;
    if (cuerpo.querySelector(".tp-estante-contenido")) {
      pintarArriba();
      pintarEstante();
    } else pintarCuerpo();
  });
  alCambiarSesion(() => {
    carrito = [];
    probando = {};
    if (!vista.hidden) pintarTodo();
  });
}

// mostrar(vista, opciones): desde fuera se puede abrir en una pestaña («huevos») o en un estante del probador
// («fondos», «marcos», «titulos», «ofertas»)
function irA(id) {
  if (PESTANAS.some((cada) => cada.id === id)) pestana = id;
  else if (ESTANTES.includes(id)) {
    pestana = "probador";
    estante = id;
    pagina = 0;
  }
}

export function mostrar(_vista, opciones = {}) {
  if (opciones && opciones.pestana) irA(opciones.pestana);
  pintarTodo();
}

// Desde «Personalización»: lo probado va al carrito (si se vende y no es tuyo) y se ve puesto
export function llevarAlCarrito(ids) {
  const perfil = miPerfil();
  pestana = "probador";
  for (const id of ids) {
    const articulo = articuloDe(id);
    if (!articulo) continue;
    probando[tipoDe(id)] = id;
    if (articulo.precio && !esTuyo(perfil, articulo) && !carrito.includes(id)) carrito.push(id);
  }
  if (!vista.hidden) pintarTodo();
}

export function abrirPestana(id) {
  irA(id);
  if (!vista.hidden) pintarTodo();
}
