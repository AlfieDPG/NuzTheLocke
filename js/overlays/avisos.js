// ---------- Overlays: los avisos animados ----------
//
// Una capa «Avisos» no se ve hasta que pasa algo en el locke: cae un Pokémon o se gana una medalla. Entonces
// entra con su animación, se queda unos segundos y se va.
//
// La página de OBS (js/overlay.js) recibe los datos enteros cada vez que cambian: lo que ha pasado sale de
// compararlos con los de antes (sucesosEntre). Al abrirla no hay con qué comparar, así que no salta nada viejo.
//
//   suceso   { que: "muerte" | "medalla", cosa }; cosa: el Pokémon, o la medalla { imagen, nombre, numero }
//
// Cada capa tiene su cola: si caen dos a la vez, salen uno detrás de otro. En el editor, la capa se ve siempre
// con uno de muestra, y «Probar» los hace salir de verdad (./lienzo.js).

import { t } from "../comun/idioma.js";

const ENTRA = { salto: 520, deslizar: 520, caer: 820, fundido: 400 }; // ms
const SALE = 380;
const DESCANSO = 260;      // entre un aviso y el siguiente
const SE_APAGA = 1100;     // cuándo pierde el color el que ha caído
const TIEMBLA = 420;
const CHISPAS = [280, 1380];
const MAX_SEGUIDOS = 3;

export const ANIMACIONES = { salto: "Un salto", deslizar: "Desde el borde", caer: "Cae de arriba", fundido: "Aparece poco a poco" };

// ---------- Qué ha pasado ----------

// Con muchos de golpe no ha pasado nada ahora: se acaba de vincular la partida, o se ha cambiado de juego
const MUCHAS_MUERTES = 6;
const MUCHAS_MEDALLAS = 2;

const medallaDe = (medalla, i) => ({ que: "medalla", cosa: { imagen: medalla.imagen, nombre: medalla.nombre || "", numero: i + 1 } });

export function sucesosEntre(antes, ahora) {
  if (!antes || !ahora || antes.juego !== ahora.juego) return [];
  const sucesos = [];
  const muertes = (ahora.caidosTotal || 0) - (antes.caidosTotal || 0);
  if (muertes > 0 && muertes <= MUCHAS_MUERTES) {
    for (const cosa of (ahora.caidos || []).slice(-Math.min(muertes, MAX_SEGUIDOS))) sucesos.push({ que: "muerte", cosa });
  }
  const [viejas, nuevas] = [antes.medallas || [], ahora.medallas || []];
  if (viejas.length === nuevas.length) {
    const ganadas = nuevas.map(medallaDe).filter((suceso, i) => nuevas[i].tiene && !viejas[i].tiene);
    if (ganadas.length <= MUCHAS_MEDALLAS) sucesos.push(...ganadas);
  }
  return sucesos;
}

const leAvisa = (capa, { que }) => (que === "medalla" ? capa.avisaMedalla : capa.avisaMuerte) !== false;

// Los de muestra, para verlos al editar: el último que ha caído y la última medalla ganada
export function sucesosDeMuestra(capa, datos) {
  const caidos = (datos && datos.caidos) || [];
  const medallas = (datos && datos.medallas) || [];
  const ultima = Math.max(0, medallas.map((medalla) => Boolean(medalla.tiene)).lastIndexOf(true));
  return [
    { que: "muerte", cosa: caidos[caidos.length - 1] || { id: 25, especie: "Pikachu", mote: "" } },
    medallas.length ? medallaDe(medallas[ultima], ultima) : null
  ].filter((suceso) => suceso && leAvisa(capa, suceso));
}

export const nombreDeSuceso = ({ que, cosa }) => (que === "medalla" ? cosa.nombre || t("Medalla {n}", { n: cosa.numero || 1 }) : cosa.mote || cosa.especie || "");

// ---------- Las colas ----------

export function crearAvisador() {
  let antes = null;          // { idLocke, datos }
  const colas = new Map();   // id de la capa -> [suceso]
  const puestos = new Map(); // id de la capa -> { suceso, desde, dura }

  const avisador = {
    // Lo que hay de nuevo en el overlay que acaba de llegar
    mirar(overlay) {
      const datos = overlay.datos || null;
      const deAntes = antes && antes.idLocke === (overlay.idLocke || "") ? antes.datos : null;
      antes = { idLocke: overlay.idLocke || "", datos };
      return sucesosEntre(deAntes, datos);
    },
    lanzar(capas, sucesos) {
      for (const capa of capas) {
        if (capa.tipo !== "aviso" || capa.oculta) continue;
        const suyos = sucesos.filter((suceso) => leAvisa(capa, suceso));
        if (suyos.length) colas.set(capa.id, [...(colas.get(capa.id) || []), ...suyos.map((suceso) => ({ suceso, dura: Math.max(1.5, Number(capa.segundos) || 6) * 1000 }))]);
      }
    },
    quedan: () => puestos.size > 0 || colas.size > 0,
    parar() {
      colas.clear();
      puestos.clear();
    },
    // Lo que toca enseñar en ese momento: id -> { suceso, ms, dura }, o null si esa capa está entre uno y otro
    ahora(momento) {
      const salida = new Map();
      for (const id of new Set([...puestos.keys(), ...colas.keys()])) {
        let puesto = puestos.get(id);
        if (puesto && momento - puesto.desde >= puesto.dura + DESCANSO) {
          puestos.delete(id);
          puesto = null;
        }
        if (!puesto) {
          const cola = colas.get(id) || [];
          const siguiente = cola.shift();
          if (!cola.length) colas.delete(id);
          if (!siguiente) continue;
          puesto = { ...siguiente, desde: momento };
          puestos.set(id, puesto);
        }
        const ms = Math.max(0, momento - puesto.desde);
        salida.set(id, ms < puesto.dura ? { suceso: puesto.suceso, ms, dura: puesto.dura } : null);
      }
      return salida;
    }
  };
  return avisador;
}

// ---------- Cómo se mueve ----------

const entre = (n) => Math.max(0, Math.min(1, n));
const frena = (n) => 1 - (1 - n) ** 3;
const conRebote = (n) => 1 + 2.7 * (n - 1) ** 3 + 1.7 * (n - 1) ** 2;
function bota(n) {
  if (n < 1 / 2.75) return 7.5625 * n * n;
  if (n < 2 / 2.75) return 7.5625 * (n - 1.5 / 2.75) ** 2 + 0.75;
  if (n < 2.5 / 2.75) return 7.5625 * (n - 2.25 / 2.75) ** 2 + 0.9375;
  return 7.5625 * (n - 2.625 / 2.75) ** 2 + 0.984375;
}

// Por dónde sale antes del borde: [x, y] hasta quedar fuera del todo
function haciaFuera(capa, { ancho, alto }) {
  const aire = 60;
  const lados = [[-(capa.x + capa.an + aire), 0], [ancho - capa.x + aire, 0], [0, -(capa.y + capa.al + aire)], [0, alto - capa.y + aire]];
  return lados.reduce((mejor, lado) => (Math.abs(lado[0] + lado[1]) < Math.abs(mejor[0] + mejor[1]) ? lado : mejor));
}

// { alfa, x, y, escala, chispas (de 0 a 1, o -1 si no hay) } en ese instante. overlay: { ancho, alto }
export function movimientoDe(capa, { suceso, ms, dura }, overlay) {
  const como = ANIMACIONES[capa.animacion] ? capa.animacion : "salto";
  const a = entre(ms / ENTRA[como]);
  const s = entre((dura - ms) / SALE);
  const salida = { alfa: 1, x: 0, y: 0, escala: 1, chispas: -1 };
  if (como === "deslizar") {
    const [x, y] = haciaFuera(capa, overlay);
    const lejos = 1 - Math.min(frena(a), frena(s));
    Object.assign(salida, { x: x * lejos, y: y * lejos });
  } else if (como === "caer") {
    Object.assign(salida, { y: -(capa.y + capa.al + 60) * (1 - bota(a)), alfa: s });
  } else if (como === "fundido") salida.alfa = Math.min(a, s);
  else Object.assign(salida, { escala: (0.35 + 0.65 * conRebote(a)) * (0.86 + 0.14 * s), alfa: Math.min(1, a * 2.4) * s });
  if (suceso.que === "muerte" && ms >= SE_APAGA && ms < SE_APAGA + TIEMBLA) {
    salida.x += Math.sin((ms - SE_APAGA) / 18) * Math.min(14, capa.al * 0.06) * (1 - (ms - SE_APAGA) / TIEMBLA);
  }
  if (suceso.que === "medalla" && ms > CHISPAS[0] && ms < CHISPAS[1]) salida.chispas = (ms - CHISPAS[0]) / (CHISPAS[1] - CHISPAS[0]);
  return salida;
}

export const estaApagado = ({ suceso, ms }) => suceso.que === "muerte" && ms >= SE_APAGA;
