// ---------- Volver a donde estabas al recargar (2026-12-11) ----------
//
// La sección ya va en la dirección (#tienda, #amigos...: js/navegacion.js). Esto guarda lo de dentro,
// en sessionStorage (solo esta pestaña del navegador, y se borra al cerrarla):
//
//   · recordar(clave, valor) / recordado(clave): para lo que lleve cada sección a mano (el amigo
//     elegido, el locke abierto...).
//   · vigilarSelector(fila, claveFila): para los selectores de opciones (pestañas en un surco, uno
//     .elegido o .activa). Lo llaman js/comun/deslizadores.js y js/comun/pestanas-deslizantes.js, así
//     que vale para todos los de la web sin tocar cada sección: al pulsar una opción se apunta y, al
//     recargar, la primera vez que se pinta esa fila se vuelve a pulsar la que estaba (si no lo está ya).
//     Solo los de las secciones (no los de las ventanas, que se abren de nuevas). Con data-sin-recordar, tampoco
//     (los que guardan lo suyo y pueden cambiar solos, como la dificultad de Level caps).

const CLAVE = "nuz-donde-estaba-v1";
const PLAZO = 15000; // pasado esto desde que carga la página, ya no se vuelve a nada (el usuario ya se ha movido)
const inicio = Date.now();

function leerTodo() {
  try {
    return JSON.parse(sessionStorage.getItem(CLAVE)) || {};
  } catch (error) {
    return {};
  }
}

function escribirTodo(todo) {
  try {
    sessionStorage.setItem(CLAVE, JSON.stringify(todo));
  } catch (error) {
    // sin sessionStorage, no se recuerda: no pasa nada
  }
}

export function recordar(clave, valor) {
  const todo = leerTodo();
  if (valor === undefined || valor === null || valor === "") delete todo[clave];
  else todo[clave] = valor;
  escribirTodo(todo);
}

export function recordado(clave) {
  return leerTodo()[clave] ?? null;
}

// ¿Está a tiempo de devolverte a donde estabas? (lo usan las secciones con lo suyo)
export function aTiempo() {
  return Date.now() - inicio < PLAZO;
}

// ---------- Selectores ----------

const yaVueltos = new Set(); // claves de filas ya devueltas (o tocadas) en esta carga

const elegidoEs = (boton) =>
  boton.classList.contains("elegido") || boton.classList.contains("activa") ||
  boton.getAttribute("aria-pressed") === "true" || boton.getAttribute("aria-selected") === "true";

// Cómo se reconoce una opción: por sus datos (data-pestana, data-vista...) o, si no lleva, por su orden
function identidad(boton, fila) {
  const datos = { ...boton.dataset };
  return Object.keys(datos).length ? { datos } : { orden: [...fila.querySelectorAll("button")].indexOf(boton) };
}

function buscar(fila, id) {
  const botones = [...fila.querySelectorAll("button")];
  if (id.datos) {
    const quiere = JSON.stringify(id.datos);
    return botones.find((boton) => JSON.stringify({ ...boton.dataset }) === quiere) || null;
  }
  return botones[id.orden] || null;
}

export function vigilarSelector(fila, claveFila) {
  if (!fila || "sinRecordar" in fila.dataset || fila.closest("dialog")) return;
  const seccion = fila.closest("main section[id]");
  if (!seccion) return;
  const clave = `sel:${seccion.id}:${claveFila}`;

  if (!fila.dataset.recordando) {
    fila.dataset.recordando = "1";
    // En la fase de captura: antes de que la sección atienda el clic, que suele volver a pintar la fila
    // entera (y el botón pulsado ya no estaría en ella)
    fila.addEventListener("click", (e) => {
      const boton = e.target.closest("button");
      if (!boton || !fila.contains(boton) || !e.isTrusted) return;
      yaVueltos.add(clave); // lo ha tocado el usuario: no se le devuelve a lo de antes
      recordar(clave, identidad(boton, fila));
    }, true);
  }

  if (yaVueltos.has(clave)) return;
  if (!aTiempo()) {
    yaVueltos.add(clave);
    return;
  }
  const guardado = recordado(clave);
  if (!guardado) {
    yaVueltos.add(clave);
    return;
  }
  const boton = buscar(fila, guardado);
  if (!boton) return; // aún no se ha pintado: se prueba la próxima vez
  yaVueltos.add(clave);
  if (!elegidoEs(boton) && !boton.disabled) setTimeout(() => boton.click());
}

// ---------- El estado de cada sección ----------
//
// Para lo que cada sección lleva en variables (la pestaña, el estante, el filtro, lo abierto...):
//   let { pestana, filtro } = estadoGuardado("tienda", { pestana: "probador", filtro: "" });  // al cargar
//   guardarEstado("tienda", { pestana, filtro });                                              // al pintar
// Lo guardado se mezcla con los valores por defecto (lo que falte, el de por defecto).

export function estadoGuardado(seccion, defectos) {
  const guardado = recordado(`estado:${seccion}`);
  return { ...defectos, ...(guardado && typeof guardado === "object" ? guardado : {}) };
}

export function guardarEstado(seccion, estado) {
  recordar(`estado:${seccion}`, estado);
}
