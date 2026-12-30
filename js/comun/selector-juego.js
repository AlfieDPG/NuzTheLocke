import { REGIONES, JUEGOS } from "./juegos.js";
import { t } from "./idioma.js";
import { leer, escribir } from "./almacen.js";
import { escaparHTML } from "./utilidades.js";
import { deslizarElegidos } from "./deslizadores.js";
import { cambiarPaginaDeJuego } from "./direcciones.js";

// Pestañas de región y, debajo, los juegos de esa región (solo salen las regiones con juegos).
// Al final, «Personalizado»: las listas propias de la sección (js/comun/personalizados.js) y
// un botón para crear otra.
//
//   propios: { almacen, alNuevo, juegosEn? }  -> almacen es rutasPropias o capsPropios; juegosEn: dónde van
//   los juegos de la región, si no es debajo de las regiones (Rutas: en su barra)
//
// Recuerda la última elección en claveGuardado.
// Llama a alElegir(juego) al empezar y cada vez que cambia el juego (también si cambia la
// lista propia que está abierta). En «Personalizado» sin ninguna lista, alElegir(null).
//
// Devuelve { elegirPorId }: para abrir la sección ya en un juego concreto desde fuera (los
// botones de Rutas y Level caps de un locke en «Lockes»).

export const REGION_PROPIOS = "propios";

export function crearSelectorJuego(contenedor, claveGuardado, alElegir, propios) {
  const regiones = [
    ...REGIONES.filter((r) => JUEGOS.some((j) => j.region === r.id)),
    { id: REGION_PROPIOS, nombre: t("Personalizado") }
  ];

  function todos() {
    return [
      ...JUEGOS,
      ...propios.almacen.listas().map((lista) => ({ ...lista, region: REGION_PROPIOS, propio: true }))
    ];
  }

  const juegosEn = propios.juegosEn || null;
  let actual = todos().find((j) => j.id === leer(claveGuardado, null)) || JUEGOS[0];
  let region = actual.region;

  function pintar() {
    const deLaRegion = todos().filter((j) => j.region === region);
    const idActual = actual ? actual.id : null;

    const htmlRegiones = `
      <div class="selector-regiones">
        ${regiones
          .map((r) => `<button data-region="${r.id}" class="${r.id === region ? "activa elegido" : ""} ${r.id === REGION_PROPIOS ? "region-propios" : ""}">${r.nombre}</button>`)
          .join("")}
      </div>`;
    const htmlJuegos = `
      <div class="selector-juegos">
        ${deLaRegion
          .map((j) => `<button data-juego="${escaparHTML(j.id)}" class="${j.id === idActual ? "activo elegido" : ""}">${escaparHTML(j.nombre)}</button>`)
          .join("")}
        ${region === REGION_PROPIOS ? `<button class="juego-nuevo">+ ${t("Nuevo")}</button>` : ""}
      </div>
    `;
    if (juegosEn) {
      contenedor.innerHTML = htmlRegiones;
      juegosEn.innerHTML = htmlJuegos;
    } else contenedor.innerHTML = htmlRegiones + htmlJuegos;
    // En las secciones ya en estilo «Parches» (Rutas), lo elegido de cada fila se desliza (css de la sección)
    deslizar();
  }

  function deslizar() {
    deslizarElegidos(contenedor, ".selector-regiones, .selector-juegos");
    if (juegosEn) deslizarElegidos(juegosEn, ".selector-juegos");
  }

  function elegir(juego) {
    if (!juego) return;
    region = juego.region;
    if (actual && juego.id === actual.id) {
      pintar();
      return;
    }
    actual = juego;
    escribir(claveGuardado, juego.id);
    cambiarPaginaDeJuego(juego.id);
    pintar();
    alElegir(juego);
  }

  // «Personalizado» sin ninguna lista: la pestaña sola, con el botón de crear
  function quedarseSinNada() {
    region = REGION_PROPIOS;
    actual = null;
    pintar();
    alElegir(null);
  }

  // Un solo oyente para todos los botones (y el mismo en los juegos, si van aparte)
  const alPulsar = (e) => {
    const boton = e.target.closest("button");
    if (!boton) return;
    if (boton.classList.contains("juego-nuevo")) {
      propios.alNuevo();
      return;
    }
    if (boton.dataset.region) {
      const primero = todos().find((j) => j.region === boton.dataset.region);
      if (primero) elegir(primero);
      else quedarseSinNada();
    }
    if (boton.dataset.juego) elegir(todos().find((j) => j.id === boton.dataset.juego));
  };
  contenedor.addEventListener("click", alPulsar);
  if (juegosEn) juegosEn.addEventListener("click", alPulsar);

  // Si cambia la lista propia abierta, se vuelve a pintar; si se borra, a la primera que
  // quede (o a la pestaña vacía)
  propios.almacen.alCambiar(() => {
    if (!actual || !actual.propio) {
      pintar();
      return;
    }
    const ahora = todos().find((j) => j.id === actual.id);
    if (ahora) {
      actual = ahora;
      pintar();
      alElegir(actual);
      return;
    }
    const otra = todos().find((j) => j.region === REGION_PROPIOS);
    if (otra) elegir(otra);
    else quedarseSinNada();
  });

  pintar();
  alElegir(actual);
  // Al volver a la sección (escondida, no se puede medir) o si las filas cambian de ancho: el parche, a su sitio
  const vigia = new ResizeObserver(deslizar);
  vigia.observe(contenedor);
  if (juegosEn) vigia.observe(juegosEn);

  return {
    elegirPorId(id) {
      elegir(todos().find((j) => j.id === id));
    }
  };
}

// Para saltar a Rutas o Level caps en un juego: se deja apuntado y la sección lo lee al
// abrirse (mostrar). Así funciona tanto si la sección ya estaba cargada como si no.
export const CLAVES_JUEGO = {
  rutas: "poketeams-rutas-juego-v1",
  levelcaps: "poketeams-levelcaps-juego-v1"
};

// Multiplicador de nivel de cada juego en Level caps: { idJuego: 1.5, ... }. Un locke con
// randomizer lo deja puesto al abrir sus Level caps (el de sus normas: todos los mismos).
export const CLAVE_MULTIPLICADOR_CAPS = "poketeams-levelcaps-multiplicador-v1";

// Juegos que en Rutas llevan los pueblos con hierba del randomizer: { idJuego: true, deMiRom: { idJuego: sí/no } }.
// Un locke lo deja puesto (o lo quita) al abrir sus Rutas. deMiRom: si la llevaba la última ROM de ese juego que se
// randomizó fuera de un locke (la apunta js/randomizer/reglas.js, y vale para los lockes sin normas de randomizer).
export const CLAVE_HIERBA_RUTAS = "poketeams-rutas-hierba-v1";
