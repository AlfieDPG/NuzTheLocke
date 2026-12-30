// ---------- Ventanas de aviso y pregunta con el estilo de la web ----------
//
// En lugar de confirm(), alert() y prompt() del navegador (que salen con su propio aspecto),
// un <dialog> como los demás de la web. Devuelven una promesa:
//
//   if (!(await confirmar("¿Borrar «X»?"))) return;   -> true / false
//   await avisar("No se ha podido guardar.");          -> cuando se cierra
//   const texto = await preguntar("¿Cuántos?", "5");   -> lo escrito, o null si se cancela
//   const espera = esperar("Descargando...");          -> sin botones: espera.decir(texto) y, al acabar, espera.cerrar()
//   const espera = esperar("Randomizando...", { barra: true });   -> además, espera.avanzar(de 0 a 1, "por dónde va")
//
// El texto puede llevar saltos de línea: una línea en blanco separa párrafos. Si la pregunta
// empieza por un verbo («¿Borrar…», «¿Quitar…») el botón lo lleva, y si es de los que no
// tienen vuelta atrás, va en rojo. En inglés, igual con «Delete…?», «Remove…?»...

import { escaparHTML } from "./utilidades.js";
import { t, enIngles } from "./idioma.js";

const PELIGROSOS = [
  "borrar", "quitar", "expulsar", "desvincular", "descartar", "vaciar", "desmarcar", "cerrar",
  "delete", "remove", "kick", "unlink", "discard", "clear", "uncheck", "close"
];

// En inglés no hay «¿» ni infinitivo en -r: los verbos que pueden ir en el botón
const VERBOS_EN = new Set([
  ...PELIGROSOS.slice(8), "leave", "end", "finish", "reset", "save", "open", "replace", "restore",
  "overwrite", "send", "accept", "reject", "cancel", "change", "apply", "start", "link", "copy", "import"
]);

function parrafos(texto) {
  return String(texto)
    .split(/\n\s*\n/)
    .map((parrafo) => `<p>${escaparHTML(parrafo).replace(/\n/g, "<br>")}</p>`)
    .join("");
}

// El verbo con el que empieza la pregunta («¿Borrar el equipo?» -> «Borrar»)
function verboDe(texto) {
  if (enIngles) {
    const palabra = (/^\s*([A-Za-z]+)[^?]*\?/.exec(String(texto)) || [])[1];
    return palabra && VERBOS_EN.has(palabra.toLowerCase()) ? palabra[0].toUpperCase() + palabra.slice(1).toLowerCase() : null;
  }
  const encontrado = /^¿\s*([A-Za-zÁÉÍÓÚáéíóúñÑ]+)/.exec(String(texto));
  if (!encontrado) return null;
  const verbo = encontrado[1];
  return /r$/i.test(verbo) ? verbo[0].toUpperCase() + verbo.slice(1).toLowerCase() : null;
}

// Estilo «Parches» (css/layout.css, .ventana-parche): el primer párrafo (la pregunta o el aviso) va en la
// cabecera de color; el resto, debajo. Se desplaza todo junto, cabecera incluida.
function abrir({ texto, botones, campo }) {
  return new Promise((resolver) => {
    const dialogo = document.createElement("dialog");
    dialogo.className = "ventana-web ventana-pregunta ventana-parche";
    const [primero, ...resto] = String(texto).split(/\n\s*\n/);
    dialogo.innerHTML = `
      <div class="ventana-desliza">
        <h2>${escaparHTML(primero).replace(/\n/g, "<br>")}</h2>
        ${resto.length ? `<div class="ventana-texto">${parrafos(resto.join("\n\n"))}</div>` : ""}
        ${campo ? `<input class="ventana-campo" type="text" value="${escaparHTML(campo.valor || "")}" autocomplete="off">` : ""}
      </div>
      <div class="dialogo-botones">
        ${botones.map((boton, i) => `<button type="button" class="${boton.clase}" data-i="${i}">${escaparHTML(boton.texto)}</button>`).join("")}
      </div>`;
    document.body.appendChild(dialogo);

    let respuesta = botones.find((boton) => boton.cancelar)?.valor ?? null;
    const entrada = dialogo.querySelector(".ventana-campo");

    const cerrar = (valor) => {
      respuesta = valor;
      dialogo.close();
    };

    dialogo.addEventListener("click", (e) => {
      const boton = e.target.closest("button[data-i]");
      if (!boton) return;
      const elegido = botones[Number(boton.dataset.i)];
      cerrar(elegido.campo && entrada ? entrada.value : elegido.valor);
    });
    if (entrada) {
      entrada.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          cerrar(entrada.value);
        }
      });
    }
    // Escape: lo mismo que Cancelar (el <dialog> ya se cierra solo)
    dialogo.addEventListener("close", () => {
      dialogo.remove();
      resolver(respuesta);
    });

    dialogo.showModal();
    if (entrada) {
      entrada.focus();
      entrada.select();
    } else {
      // En las peligrosas, el foco en Cancelar: que un Enter sin mirar no borre nada
      const peligro = dialogo.querySelector(".ventana-peligro");
      (peligro ? dialogo.querySelector(".ventana-cancelar") : dialogo.querySelector(".dialogo-botones button:last-child")).focus();
    }
  });
}

export function confirmar(texto, opciones = {}) {
  const verbo = opciones.aceptar || verboDe(texto) || t("Aceptar");
  const peligro = opciones.peligro ?? PELIGROSOS.includes(verbo.toLowerCase());
  return abrir({
    texto,
    botones: [
      { texto: opciones.cancelar || t("Cancelar"), clase: "ventana-cancelar", valor: false, cancelar: true },
      { texto: verbo, clase: peligro ? "ventana-peligro" : "ventana-aceptar", valor: true }
    ]
  }).then(Boolean);
}

export function avisar(texto) {
  return abrir({
    texto,
    botones: [{ texto: t("Vale"), clase: "ventana-aceptar", valor: undefined, cancelar: true }]
  }).then(() => undefined);
}

// La Poké Ball de tela que va en la punta de la barra, cosida como las demás de la web (satén, cordón y pespunte)
const BOLA = `
  <span class="ventana-bola"><svg viewBox="0 0 48 48" aria-hidden="true">
    <pattern id="ventana-bola-saten" width="2" height="2" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 1h2" stroke="#fff" stroke-width="0.7" opacity="0.2"/></pattern>
    <path d="M3 24a21 21 0 0 0 42 0z" fill="#f6eedd"/><path d="M3 24a21 21 0 0 1 42 0z" fill="#d65745"/>
    <circle cx="24" cy="24" r="21" fill="url(#ventana-bola-saten)"/>
    <path d="M4.5 24a19.5 19.5 0 0 0 39 0" fill="none" stroke="#b09d78" stroke-width="3"/><path d="M4.5 24a19.5 19.5 0 0 1 39 0" fill="none" stroke="#8a2d22" stroke-width="3"/>
    <circle cx="24" cy="24" r="19.5" fill="none" stroke="#fff" stroke-opacity="0.28" stroke-width="3" stroke-dasharray="0.8 1.7"/>
    <path d="M9 20.4a15.4 15.4 0 0 1 30 0" fill="none" stroke="#ffd9d2" stroke-width="1.5" stroke-linecap="round" stroke-dasharray="2.8 2.6"/>
    <path d="M9 27.6a15.4 15.4 0 0 0 30 0" fill="none" stroke="#a5936f" stroke-width="1.5" stroke-linecap="round" stroke-dasharray="2.8 2.6"/>
    <path d="M4 24h40" stroke="#2b2628" stroke-width="4.8"/>
    <circle cx="24" cy="24" r="8.4" fill="#2b2628"/><circle cx="24" cy="24" r="5.6" fill="#fffaf0"/>
  </svg></span>`;
// Al acabar: tres estrellas bordadas (hilos que se cruzan)
const ESTRELLAS = `<svg class="ventana-estrellas" viewBox="-24 -24 48 48" aria-hidden="true">${'<path d="M0-7.4V7.4M-7.4 0H7.4M-3.8-3.8L3.8 3.8M3.8-3.8L-3.8 3.8"/>'.repeat(3)}</svg>`;

// Deja de rodar: acaba la vuelta que lleva a medias y se queda derecha
function enderezar(bola) {
  const giro = new DOMMatrix(getComputedStyle(bola).transform);
  const grados = (Math.atan2(giro.b, giro.a) * 180) / Math.PI;
  bola.style.animation = "none";
  if (bola.animate) bola.animate([{ transform: `rotate(${grados < 0 ? grados : grados - 360}deg)` }, { transform: "none" }], { duration: 240, easing: "ease-out" });
}

// Mientras se hace algo que tarda y no se puede tocar nada. Con barra: true, debajo va una barra que se llena según lo que
// lleva hecho (nunca hacia atrás; llena del todo, la Poké Ball se cierra) y, a su lado, qué está haciendo
export function esperar(texto, { barra = false } = {}) {
  const dialogo = document.createElement("dialog");
  dialogo.className = "ventana-web ventana-pregunta ventana-parche";
  dialogo.innerHTML = `
    <div class="ventana-desliza">
      <h2 role="status">${escaparHTML(texto)}</h2>
      ${barra ? `
        <div class="ventana-avance">
          <p class="ventana-avance-fila"><span class="ventana-avance-que"></span><b class="ventana-avance-cuanto">0 %</b></p>
          <div class="ventana-barra" role="progressbar" aria-label="${escaparHTML(texto)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0">
            <span class="ventana-barra-hueco"><i></i></span>
            <span class="ventana-barra-punta">${BOLA}${ESTRELLAS}</span>
          </div>
        </div>` : ""}
    </div>`;
  let van = 0;
  dialogo.addEventListener("cancel", (e) => e.preventDefault());
  dialogo.addEventListener("close", () => dialogo.remove());
  document.body.appendChild(dialogo);
  dialogo.showModal();
  return {
    decir: (frase) => (dialogo.querySelector("h2").textContent = frase),
    avanzar(parte, que) {
      if (!barra) return;
      van = Math.max(van, Math.min(1, parte || 0));
      const cuanto = Math.floor(van * 100);
      const fila = dialogo.querySelector(".ventana-barra");
      fila.style.setProperty("--van", van);
      fila.setAttribute("aria-valuenow", cuanto);
      if (van === 1 && !fila.classList.contains("ventana-barra-llena")) {
        fila.classList.add("ventana-barra-llena");
        enderezar(fila.querySelector(".ventana-bola svg"));
      }
      dialogo.querySelector(".ventana-avance-cuanto").textContent = `${cuanto} %`;
      if (que) dialogo.querySelector(".ventana-avance-que").textContent = que;
    },
    cerrar: () => dialogo.close()
  };
}

export function preguntar(texto, valor = "") {
  return abrir({
    texto,
    campo: { valor },
    botones: [
      { texto: t("Cancelar"), clase: "ventana-cancelar", valor: null, cancelar: true },
      { texto: t("Aceptar"), clase: "ventana-aceptar", campo: true }
    ]
  });
}
