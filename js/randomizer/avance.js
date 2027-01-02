// ---------- La ventana con la barra mientras se randomiza ----------
//
// Una sola barra para todo: bajar lo de las demás generaciones, añadirlas, randomizar y guardar. A cada tramo le toca de
// barra lo que tarda (PESOS, en milisegundos, medidos en Chrome), y dentro de él se avanza según lo que lleva hecho.
//
//   const avance = abrirAvance(["mezclar", "randomizar", "guardar"]);
//   await avance.empezar();                              -> se ve ya, a cero
//   await avance.en("mezclar", 0.4);                     -> por dónde va ese tramo, de 0 a 1
//   await randomizarROM(bytes, reglas, semilla, { alAvanzar: avance.paso });
//   await avance.acabar();                               -> la llena y se cierra (si algo falla: avance.cerrar())
//
// «en» y «paso» sueltan un momento al navegador para que pinte: mientras se randomiza no puede hacer otra cosa. No esperan a
// que lo haga (cada espera a un fotograma son hasta 16 ms, y son muchas): si le toca pintar, pinta, y si no, se sigue.

import { esperar } from "../comun/ventanas.js";
import { t } from "../comun/idioma.js";

const PESOS = { bajar: 6000, mezclar: 4600, leer: 1500, preparar: 2500, randomizar: 700, montar: 1500, guardar: 400 };
const MINIMO = 600; // lo menos que se ve la ventana: en GBA se acaba en un momento
const CIERRE = 620; // lo que tarda la Poké Ball en cerrarse
const CADA = 40; // cada cuánto se suelta (ms)

const FRASES = {
  bajar: () => t("Descargando las demás generaciones (solo la primera vez)"),
  mezclar: () => t("Añadiendo las demás generaciones"),
  preparar: () => t("Leyendo la ROM"),
  leer: () => t("Leyendo la ROM"),
  pokemon: () => t("Cambiando los Pokémon"),
  salvajes: () => t("Repartiendo los salvajes"),
  entrenadores: () => t("Cambiando los entrenadores"),
  objetos: () => t("Repartiendo los objetos"),
  montar: () => t("Escribiendo la ROM"),
  guardar: () => t("Guardando la ROM")
};

// Los pasos de randomizarROM (./randomizar.js): por dónde va cada uno al empezar y qué se dice. Los demás, como el anterior
const PASOS = {
  leer: [0, "leer"],
  "datos de los ataques": [0.25, "pokemon"],
  "datos de los ataques al azar": [0.25, "pokemon"],
  "captura más fácil": [0.26, "pokemon"],
  "estadísticas de otra generación": [0.26, "pokemon"],
  estadísticas: [0.27, "pokemon"],
  "evoluciones al azar": [0.28, "pokemon"],
  evoluciones: [0.4, "pokemon"],
  tipos: [0.41, "pokemon"],
  habilidades: [0.42, "pokemon"],
  ataques: [0.43, "pokemon"],
  iniciales: [0.46, "pokemon"],
  estáticos: [0.49, "salvajes"],
  salvajes: [0.5, "salvajes"],
  "objetos de los salvajes": [0.57, "salvajes"],
  entrenadores: [0.58, "entrenadores"],
  "torres y torneos": [0.6, "entrenadores"],
  MT: [0.63, "objetos"],
  tutores: [0.65, "objetos"],
  "objetos del suelo": [0.68, "objetos"],
  tiendas: [0.69, "objetos"],
  precios: [0.7, "objetos"],
  escribir: [0.73, "montar"],
  textos: [0.85, "montar"]
};

const canal = new MessageChannel();
const soltar = () =>
  new Promise((seguir) => {
    canal.port1.onmessage = seguir;
    canal.port2.postMessage(0);
  });

// Que la ventana se vea ya (con el navegador tapado no hay fotogramas: ahí sigue sin esperarlos)
const pintado = () =>
  new Promise((seguir) => {
    const plazo = setTimeout(seguir, 60);
    requestAnimationFrame(() =>
      setTimeout(() => {
        clearTimeout(plazo);
        seguir();
      })
    );
  });

// Los bytes de un archivo (File), a trozos: tarda lo mismo o menos que de una vez, y se sabe por dónde va (de 0 a 1)
const TROZO = 16 << 20;
export async function leerArchivo(archivo, alAvanzar = () => {}) {
  const bytes = new Uint8Array(archivo.size);
  let siguiente = 0;
  let leidos = 0;
  const leer = async () => {
    while (siguiente < bytes.length) {
      const desde = siguiente;
      siguiente += TROZO;
      const trozo = new Uint8Array(await archivo.slice(desde, desde + TROZO).arrayBuffer());
      bytes.set(trozo, desde);
      leidos += trozo.length;
      alAvanzar(leidos / bytes.length);
    }
  };
  await Promise.all([leer(), leer(), leer()]);
  return bytes;
}

// tramos: los que va a tener, en orden
export function abrirAvance(tramos) {
  const espera = esperar(t("Randomizando..."), { barra: true });
  const total = tramos.reduce((suma, tramo) => suma + PESOS[tramo], 0);
  const abierta = performance.now();
  let ultima = 0;
  let paso = [0, "leer"];

  async function en(tramo, parte = 0, frase = tramo) {
    const antes = tramos.slice(0, tramos.indexOf(tramo)).reduce((suma, x) => suma + PESOS[x], 0);
    espera.avanzar((antes + PESOS[tramo] * Math.min(1, parte)) / total, FRASES[frase]());
    if (performance.now() - ultima < CADA) return;
    await soltar();
    ultima = performance.now();
  }

  return {
    en,
    async empezar() {
      await en(tramos[0], 0, "leer");
      await pintado();
    },
    paso: (nombre) => en("randomizar", ...(paso = PASOS[nombre] || paso)),
    async acabar() {
      espera.avanzar(1, t("¡Lista!"));
      await new Promise((seguir) => setTimeout(seguir, Math.max(CIERRE, MINIMO - (performance.now() - abierta))));
      espera.cerrar();
    },
    cerrar: espera.cerrar
  };
}
