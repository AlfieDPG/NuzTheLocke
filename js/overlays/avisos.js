// ---------- Overlays: los avisos animados ----------
//
// Una capa «Avisos» no se ve hasta que pasa algo en el locke (SUCESOS): cae un Pokémon, se gana una medalla, se
// captura uno... Entonces entra con su animación, se queda unos segundos y se va.
//
// La página de OBS (js/overlay.js) recibe los datos enteros cada vez que cambian: lo que ha pasado sale de
// compararlos con los de antes (sucesosEntre). Al abrirla no hay con qué comparar, así que no salta nada viejo.
//
//   suceso   { que: uno de SUCESOS, cosa }; cosa: el Pokémon, la medalla { imagen, nombre, numero } o el líder
//            { imagen, nombre }
//
// Las capturas y las evoluciones no se ven comparando los datos (solo llevan el equipo): las apunta la web al leer
// la partida, en «novedades» (./datos.js).
//
// Cada capa tiene su cola: si caen dos a la vez, salen uno detrás de otro. En el editor, la capa se ve siempre con
// uno de muestra, y la pestaña «Animaciones» (./animaciones.js) los reproduce como salen en el directo, o los manda
// a OBS para verlos allí («prueba», en los datos).

import { t } from "../comun/idioma.js";

const ENTRA = { salto: 520, deslizar: 520, caer: 820, golpe: 300, voltear: 720, abrir: 560, girar: 640, fundido: 400 }; // ms
const SALE = 380;
const DESCANSO = 260;      // entre un aviso y el siguiente
const SE_APAGA = 1100;     // cuándo pierde el color el que ha caído
const TIEMBLA = 420;
const CHISPAS = [280, 1380];
const MAX_SEGUIDOS = 3;

export const ANIMACIONES = {
  salto: "Un salto", deslizar: "Desde el borde", caer: "Cae de arriba", golpe: "De golpe", voltear: "Da la vuelta", abrir: "Se abre", girar: "Girando", fundido: "Aparece poco a poco"
};

// De qué avisa una capa: cada uno con su interruptor y su letrero (el que trae de serie). Los que no estaban al
// principio (nuevo) hay que encenderlos: en los overlays de antes no salen sin pedirlos
export const SUCESOS = {
  muerte: { nombre: "Cae un Pokémon", icono: "calavera", interruptor: "avisaMuerte", texto: "textoMuerte", deSerie: "Ha caído" },
  medalla: { nombre: "Ganas una medalla", icono: "estrella", interruptor: "avisaMedalla", texto: "textoMedalla", deSerie: "¡Medalla nueva!" },
  captura: { nombre: "Capturas un Pokémon", icono: "pokeball", interruptor: "avisaCaptura", texto: "textoCaptura", deSerie: "¡Capturado!", nuevo: true },
  evolucion: { nombre: "Evoluciona uno", icono: "potencial", interruptor: "avisaEvolucion", texto: "textoEvolucion", deSerie: "¡Ha evolucionado!", nuevo: true },
  lider: { nombre: "Ganas un combate importante", icono: "trofeo", interruptor: "avisaLider", texto: "textoLider", deSerie: "¡Combate ganado!", nuevo: true }
};
export const seAvisa = (capa, que) => (SUCESOS[que].nuevo ? capa[SUCESOS[que].interruptor] === true : capa[SUCESOS[que].interruptor] !== false);
// (en Alola no se gana una medalla: se supera una prueba. Solo cambia el letrero de serie, no el que haya escrito alguien)
export function letreroDe(capa, que, cosa = null) {
  const deSerie = t(SUCESOS[que].deSerie);
  const puesto = capa[SUCESOS[que].texto] ?? deSerie;
  return que === "medalla" && cosa && cosa.prueba && puesto === deSerie ? t("¡Prueba superada!") : puesto;
}

// ---------- Qué ha pasado ----------

// Con muchos de golpe no ha pasado nada ahora: se acaba de vincular la partida, o se ha cambiado de juego
const MUCHAS_MUERTES = 6;
const MUCHAS_MEDALLAS = 2;
const MUCHOS_LIDERES = 2;

const medallaDe = (medalla, i) => ({ que: "medalla", cosa: { imagen: medalla.imagen, nombre: medalla.nombre || "", numero: i + 1, ...(medalla.prueba ? { prueba: true } : {}) } });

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
  const [deAntes, deAhora] = [antes.lideres || [], ahora.lideres || []];
  if (deAntes.length === deAhora.length) {
    const vencidos = deAhora.filter((lider, i) => lider.hecho && !deAntes[i].hecho && lider.nombre === deAntes[i].nombre);
    if (vencidos.length <= MUCHOS_LIDERES) sucesos.push(...vencidos.map((cosa) => ({ que: "lider", cosa })));
  }
  const vistas = Math.max(0, ...(antes.novedades || []).map(({ cuando }) => cuando));
  for (const { que, cosa, cuando } of ahora.novedades || []) if (cuando > vistas && SUCESOS[que]) sucesos.push({ que, cosa });
  return sucesos;
}

const leAvisa = (capa, { que }) => Boolean(SUCESOS[que]) && seAvisa(capa, que);

// Los de muestra, para verlos al editar: el último que ha caído, la última medalla ganada, los del equipo...
export function sucesosDeMuestra(capa, datos) {
  const { caidos = [], medallas = [], equipo = [], lideres = [] } = datos || {};
  const pikachu = { id: 25, especie: "Pikachu", mote: "" };
  const ultima = Math.max(0, medallas.map((medalla) => Boolean(medalla.tiene)).lastIndexOf(true));
  const lider = lideres.filter(({ hecho }) => hecho).pop() || lideres[0];
  return [
    { que: "muerte", cosa: caidos[caidos.length - 1] || pikachu },
    medallas.length ? medallaDe(medallas[ultima], ultima) : null,
    { que: "captura", cosa: equipo[equipo.length - 1] || pikachu },
    { que: "evolucion", cosa: equipo[0] || pikachu },
    lider ? { que: "lider", cosa: lider } : null
  ].filter((suceso) => suceso && leAvisa(capa, suceso));
}

export const nombreDeSuceso = ({ que, cosa }) => (que === "medalla" ? cosa.nombre || t("Medalla {n}", { n: cosa.numero || 1 }) : que === "lider" ? cosa.nombre || "" : cosa.mote || cosa.especie || "");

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

// { alfa, x, y, escala, estira (a lo ancho), giro (grados), chispas (de 0 a 1, o -1 si no hay) } en ese instante.
// overlay: { ancho, alto }
export function movimientoDe(capa, { suceso, ms, dura }, overlay) {
  const como = ANIMACIONES[capa.animacion] ? capa.animacion : "salto";
  const a = entre(ms / ENTRA[como]);
  const s = entre((dura - ms) / SALE);
  const salida = { alfa: 1, x: 0, y: 0, escala: 1, estira: 1, giro: 0, chispas: -1 };
  if (como === "deslizar") {
    const [x, y] = haciaFuera(capa, overlay);
    const lejos = 1 - Math.min(frena(a), frena(s));
    Object.assign(salida, { x: x * lejos, y: y * lejos });
  } else if (como === "caer") {
    Object.assign(salida, { y: -(capa.y + capa.al + 60) * (1 - bota(a)), alfa: s });
  } else if (como === "golpe") {
    // Llega de muy cerca y, al dar, tiembla
    const tras = ms - ENTRA.golpe;
    Object.assign(salida, { escala: (1 + 1.9 * (1 - a) ** 2) * (0.9 + 0.1 * s), alfa: Math.min(1, a * 1.6) * s });
    if (tras > 0 && tras < 320) salida.x = Math.sin(tras / 16) * Math.min(18, capa.al * 0.08) * (1 - tras / 320);
  } else if (como === "voltear") Object.assign(salida, { estira: Math.cos((1 - frena(a)) * Math.PI * 1.5) * Math.max(0.02, frena(s)), alfa: Math.min(1, a * 4) });
  else if (como === "abrir") Object.assign(salida, { estira: Math.max(0.01, conRebote(a) * frena(s)), alfa: Math.min(1, a * 4) });
  else if (como === "girar") Object.assign(salida, { giro: -220 * (1 - frena(a)), escala: Math.max(0.01, frena(a)) * (0.7 + 0.3 * s), alfa: Math.min(1, a * 2.4) * s });
  else if (como === "fundido") salida.alfa = Math.min(a, s);
  else Object.assign(salida, { escala: (0.35 + 0.65 * conRebote(a)) * (0.86 + 0.14 * s), alfa: Math.min(1, a * 2.4) * s });
  if (suceso.que === "muerte" && ms >= SE_APAGA && ms < SE_APAGA + TIEMBLA) {
    salida.x += Math.sin((ms - SE_APAGA) / 18) * Math.min(14, capa.al * 0.06) * (1 - (ms - SE_APAGA) / TIEMBLA);
  }
  if (suceso.que !== "muerte" && ms > CHISPAS[0] && ms < CHISPAS[1]) salida.chispas = (ms - CHISPAS[0]) / (CHISPAS[1] - CHISPAS[0]);
  return salida;
}

export const estaApagado = ({ suceso, ms }) => suceso.que === "muerte" && ms >= SE_APAGA;
