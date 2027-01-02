// Sección «Tienda»: en qué se gastan los Pokédólares (rediseño del 2026-11-20).
//
//   · Dos pestañas: «Escaparate» (en el código, «probador») y «Huevos». A la derecha, tu saldo, con la «i» que explica de dónde sale cada
//     Pokédólar.
//   · Probador: arriba, cómo te verían los demás en los sitios de verdad (la portada de tu perfil, tu fila en la
//     lista de amigos; 2026-12-16: sin el mensaje del chat, que era casi lo mismo; y al lado, lo que tienes, con el
//     botón que lleva a ponérselo) y, a la derecha, el carrito (lo que vas a comprar, de cualquier tipo y cuantas
//     cosas quieras: 3 huecos y, con más, «+n», que abre la lista entera; lo que cuesta y «Comprar»).
//     Abajo, lo que hay: «De oferta hoy» (4 cosas al azar cada día con un 25 % menos), fondos, marcos y títulos.
//     Tocar algo te lo prueba y, si no es tuyo, lo mete en el carrito (o lo saca); comprar solo compra: ponérselo es en
//     «Editar perfil» → «Personalización» (js/perfil.js, con lo de js/comun/aspecto.js). Antes era el único sitio donde se
//     cambia el aspecto (Editar perfil lleva aquí). Sin «Sin fondo», «Sin marco»... (2026-12-10): volver a tocar lo
//     que se ve te enseña cómo quedas sin ello.
//     Solo lo que se vende (2026-12-16): los fondos y marcos de logros están en «Personalización».
//   · «Huevos»: la colección de js/juegos/coleccion.js.
//   · En el probador, el estante «Efectos»: los de la ruleta (js/comun/efectos-ruleta.js). Van al carrito como lo
//     demás (al elegir uno sale en la ruleta de arriba, que gira) y, puesto, se guarda con tus ruletas (no en el perfil).
//     Los diseños de la ruleta, en el suyo, «Ruleta» (2026-12-10: antes iban juntos).
//
//   · Sin sesión se ve todo igual (y te lo pruebas), con un perfil de muestra; al comprar, se pide entrar.
//
// Los Pokédólares (cómo se ganan, cómo se guardan, comprar, las ofertas) están en js/comun/fichas.js.

import { icono } from "../comun/iconos.js";
import { escaparHTML } from "../comun/utilidades.js";
import { usuarioActual, alCambiarSesion, hayNube } from "../comun/nube.js";
import { miPerfil, alCambiarMiPerfil } from "../comun/perfiles.js";
import { claseFondo, estiloFondo } from "../comun/fondos.js";
import {
  saldo, fichasDeLogros, fichasDeJuegos, fichasDeLockes, fichasDeApuestas, PREMIOS_LOCKE, BONO_MAX, FICHAS_POR_NIVEL,
  claseMarco, claseTitulo, comprarYPoner, ofertasDeHoy, precioDeHoy, DESCUENTO, rgbDePerfil, nombreEnFila
} from "../comun/fichas.js";
import { fichasDeRegalos } from "../comun/regalos.js";
import { NIVELES } from "../comun/logros.js";
import { confirmar, avisar } from "../comun/ventanas.js";
import { t, LOCALE } from "../comun/idioma.js";
import { deslizarElegidos } from "../comun/deslizadores.js";
import { estadoGuardado, guardarEstado } from "../comun/recordar.js";
import { probarEfecto, miniaturaRuleta } from "../comun/efectos-ruleta.js";
import { cargarHoja } from "../comun/hojas.js";
import {
  SIN, TIPOS, articuloDe, tipoDe, esTuyo, puestoDe, fotoDeMuestra, muestraDe, plantillaLoTuyo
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

// Quién mira: tu perfil o, sin sesión, uno de muestra (sin nada comprado ni Pokédólares)
const INVITADO = { nombre: t("Tú"), foto: "" };
const quienMira = () => (usuarioActual() ? miPerfil() : INVITADO);
const entrar = () => document.querySelector(".sesion-boton").click();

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
    }),
    t("Pasándote el locke de la semana con tu partida vinculada. Cuando hay uno, está en «Buscar lockes», con su premio.")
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
  const puesto = puestoDe(perfil, tipo) === articulo.id;
  const elegido = carrito.includes(articulo.id);
  const oferta = ofertas.includes(articulo.id);
  const precio = precioDeHoy(articulo);
  let pie;
  if (puesto) pie = `<span class="tp-tuyo">${t("Puesto")}</span>`;
  else if (tuyo) pie = `<span class="tp-tuyo">${t("Tuyo")}</span>`;
  else pie = `<span class="tp-precio ${perfil && perfil !== INVITADO && saldo(perfil) < precio ? "no-llega" : ""}">${oferta ? `<s>${numero(articulo.precio)}</s>` : ""}${moneda(precio)}</span>`;
  return `
    <button class="tp-articulo ${elegido ? "elegido" : ""} ${puesto ? "puesto" : ""}" data-elegir="${escaparHTML(articulo.id)}" title="${escaparHTML(articulo.nombre)}">
      ${muestraDe(articulo, tipo, perfil)}
      ${oferta && !tuyo ? `<span class="tp-descuento">−${Math.round(DESCUENTO * 100)} %</span>` : ""}
      <span class="tp-pie"><b>${escaparHTML(articulo.nombre)}</b>${pie}</span>
    </button>`;
}

// Solo lo que se vende, del más barato al más caro, o al revés (2026-12-16: los de logros, en «Personalización»).
// Sin los «Sin...» (2026-12-10): para verte sin algo, se vuelve a pulsar lo que se ve (elegir)
function articulosDelEstante(perfil) {
  const lista = (estante === "ofertas"
    ? ofertasDeHoy().map(articuloDe).filter(Boolean)
    : TIPOS[TIPO_DEL_ESTANTE[estante]].lista(perfil)).filter((articulo) => !articulo.sin && articulo.precio);
  // Por el precio del catálogo, no por el de hoy (2026-12-17, pedido): así lo rebajado no se separa de su familia
  const precio = (articulo) => (estante === "ofertas" ? precioDeHoy(articulo) : articulo.precio);
  const tuyo = (articulo) => (esTuyo(perfil, articulo) ? 1 : 0);
  const ordenada = lista.slice().sort((uno, otro) => (orden === "caro" ? precio(otro) - precio(uno) : precio(uno) - precio(otro)));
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
  const placaChica = titulo ? `<span class="perfil-titulo ${claseTitulo(titulo)} pequeno" style="--letras: ${titulo.nombre.length}">${escaparHTML(titulo.nombre)}</span>` : "";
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
        <div class="amigo-fila tp-fila on ${visual.clase}" style="--color-vista: ${color}; ${visual.estilo}">
          <span class="jugador-foto ${claseMarco(marco)}" style="--foto: 2.7rem">${fotoDeMuestra(perfil)}</span>
          <span class="amigo-fila-quien">${nombreEnFila(nombre, t("Conectado"))}${placaChica ? `<span class="amigo-fila-titulo">${placaChica}</span>` : ""}</span>
          <span class="amigo-fila-marcador"><b>3 – 1</b><small>${t("contigo")}</small></span>
        </div>
      </div>
      ${perfil === INVITADO ? `<p class="tp-invitado">${t("Pruébate lo que quieras. Con una cuenta ganas Pokédólares con los logros, los retos del día y los lockes.")}</p>` : `
      <div class="tp-personalizar">
        <span class="tp-donde">${t("Lo tuyo")}</span>
        <div class="tp-lo-tuyo">
          ${plantillaLoTuyo(perfil)}
          <button class="tp-ir-personalizar" data-accion="personalizar" title="${t("Personalizar mi perfil")}" aria-label="${t("Personalizar mi perfil")}">${icono("lapiz")}</button>
        </div>
      </div>`}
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
  const invitado = perfil === INVITADO;
  const faltan = invitado ? 0 : total - saldo(perfil);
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
      ${invitado && hayNube() ? `<button class="tp-comprar" data-accion="entrar">${t("Iniciar sesión")}</button>` : `
      <button class="tp-comprar" data-accion="comprar" ${invitado || !comprar.length || faltan > 0 ? "disabled" : ""}>${
        comprar.length > 1 ? t("Comprar los {n}", { n: comprar.length }) : t("Comprar")}</button>`}
    </div>`;
}

// «+n»: todo el carrito en una ventana, para sacar lo que sobre
let dialogoCarrito = null;

function abrirCarrito() {
  const perfil = quienMira();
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
        if (usuarioActual()) comprarCarrito();
        else entrar();
      } else if (boton.dataset.accion === "cerrar") dialogoCarrito.close();
    });
  }
  pintarVentanaCarrito();
  dialogoCarrito.showModal();
}

function pintarVentanaCarrito() {
  const perfil = quienMira();
  const invitado = perfil === INVITADO;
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
      <button class="tp-comprar" data-accion="comprar" ${invitado ? (hayNube() ? "" : "disabled") : !comprar.length || total > saldo(perfil) ? "disabled" : ""}>${
        invitado ? t("Iniciar sesión") : comprar.length > 1 ? t("Comprar los {n}", { n: comprar.length }) : t("Comprar")}</button>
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

// Los que no se venden (vienen con un logro) no salen en el estante: un botón con cuántos tienes lleva a ellos
function plantillaDeLogros(perfil) {
  if (!["fondos", "marcos", "titulos"].includes(estante)) return "";
  const deLogros = TIPOS[TIPO_DEL_ESTANTE[estante]].lista(perfil).filter((articulo) => !articulo.sin && !articulo.precio);
  const tuyos = deLogros.filter((articulo) => esTuyo(perfil, articulo)).length;
  return `<button class="tp-orden-boton tp-de-logros" data-de-logros title="${t("Los que se consiguen con logros")}">${icono("trofeo")} ${t("Con logros")} <b>${tuyos}/${deLogros.length}</b></button>`;
}

function plantillaContenidoEstante(perfil, ofertas) {
  const lista = articulosDelEstante(perfil);
  const tuyos = lista.filter((articulo) => esTuyo(perfil, articulo)).length;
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
      ${plantillaDeLogros(perfil)}
      ${paginas > 1 ? `
        <span class="tp-paginas">
          <button data-pagina="-1" ${pagina === 0 ? "disabled" : ""} aria-label="${t("Anterior")}">${icono("izquierda")}</button>
          <b>${pagina + 1}/${paginas}</b>
          <button data-pagina="1" ${pagina === paginas - 1 ? "disabled" : ""} aria-label="${t("Siguiente")}">${icono("derecha")}</button>
        </span>` : ""}
      <span class="tp-progreso"><small>${t("Tienes {n} de {total}", { n: tuyos, total: lista.length })}</small><span class="tp-barrita"><i style="width: ${lista.length ? Math.round((100 * tuyos) / lista.length) : 0}%"></i></span></span>`;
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

async function verLosDeLogros() {
  const [{ irA: irASeccion }, { abrirPremios }] = await Promise.all([import("../navegacion.js"), import("../logros/index.js")]);
  await irASeccion("logros");
  abrirPremios();
}

// Solo lo de dentro del estante (las pestañas se quedan, y así el resalte se desliza)
// Al recargar, donde estabas (js/comun/recordar.js): se apunta cada vez que se pinta algo
const apuntarDondeEstas = () => guardarEstado("tienda", { pestana, estante, orden, pagina });

function pintarEstante() {
  apuntarDondeEstas();
  const perfil = quienMira();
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
  const perfil = quienMira();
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
  const perfil = quienMira();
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
  // Con sesión pero con el perfil todavía de camino: al llegar se vuelve a pintar (alCambiarMiPerfil)
  if (!perfil) {
    cuerpo.innerHTML = `<p class="juego-cargando">${t("Cargando...")}</p>`;
    return;
  }
  // Lo que metiste en el carrito sin sesión y resulta que ya era tuyo, fuera
  if (!ocupado) carrito = carrito.filter((id) => articuloDe(id) && !esTuyo(perfil, articuloDe(id)));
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
  const perfil = quienMira();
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
  const boton = cuerpo.querySelector("[data-abrir-orden]");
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

  if (boton.hasAttribute("data-de-logros")) {
    verLosDeLogros();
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
  } else if (boton.dataset.accion === "entrar") entrar();
  else if (boton.dataset.accion === "comprar") comprarCarrito();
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
  // Al cambiar de cuenta, el carrito empieza de cero; al entrar desde sin sesión, se queda lo que habías metido
  let uidAntes = "";
  alCambiarSesion((usuario) => {
    const uid = usuario ? usuario.uid : "";
    if (uidAntes && uidAntes !== uid) {
      carrito = [];
      probando = {};
    }
    uidAntes = uid;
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
  const perfil = quienMira();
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
