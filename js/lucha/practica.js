// ---------- Lucha: practicar contra la máquina (datos) ----------
//
// Una práctica es una lucha como las de js/comun/luchas.js (los mismos campos: la pantalla y el motor son los mismos),
// pero no sale de este navegador: ni Firestore, ni sellos, ni reloj, ni apuestas, ni cuenta para nada (marcador, lockes,
// logros). Por eso se puede jugar sin cuenta.
//
//   localStorage «poketeams-practica-v1»: { lucha, turnos: [{ e1, e2 }] }   // la que está a medias; solo una
//
// En «lucha», además: practica: true, dificultad. Tú eres siempre el primero (p1) y la máquina (./maquina.js), p2.
// Como en las de verdad, solo se guarda lo que se elige: al volver se rehace con la misma semilla.

import { leer, escribir } from "../comun/almacen.js";

const CLAVE = "poketeams-practica-v1";
export const MAQUINA = "maquina";
export const SIN_CUENTA = "invitado"; // tu «uid» en una práctica sin haber entrado

let actual; // { lucha, turnos } | null; undefined: sin mirar todavía

function practica() {
  if (actual === undefined) {
    const guardada = leer(CLAVE, null);
    actual = guardada && guardada.lucha && Array.isArray(guardada.turnos) ? guardada : null;
  }
  return actual;
}

function guardar() {
  escribir(CLAVE, actual && actual.lucha.estado === "jugando" ? actual : null);
}

// La que está a medias (para «Seguir la práctica»), o null
export function practicaAMedias() {
  const una = practica();
  return una && una.lucha.estado === "jugando" ? una.lucha : null;
}

export function practicaPorId(id) {
  const una = practica();
  return una && una.lucha.id === id ? una.lucha : null;
}

export const turnosDePractica = () => (practica() || { turnos: [] }).turnos;

const mediaSemilla = () => [...crypto.getRandomValues(new Uint16Array(4))];

// uid, nombre y foto: los tuyos. equipo y rival: { paste, caras }. random: { [uid]: ..., maquina: ... } (de un locke con
// randomizer: ver js/comun/luchas.js) o null
export function empezarPractica({ uid, nombre, foto = "", nombreMaquina, equipo, rival, formato, nivel, vistaPrevia, escena, dificultad, random = null, motor }) {
  const ahora = Date.now();
  actual = {
    lucha: {
      id: `practica-${ahora.toString(36)}`, practica: true, dificultad,
      jugadores: [uid, MAQUINA], nombres: { [uid]: nombre, [MAQUINA]: nombreMaquina }, fotos: { [uid]: foto },
      estado: "jugando", formato, nivel, vistaPrevia, escena, motor, random: random || {},
      semilla: { a: mediaSemilla(), b: mediaSemilla() },
      equipos: { [uid]: equipo.paste, [MAQUINA]: rival.paste }, caras: { [uid]: equipo.caras, [MAQUINA]: rival.caras },
      locke: null, creado: ahora, actualizado: ahora
    },
    turnos: []
  };
  guardar();
  return actual.lucha;
}

// Otra vez los mismos equipos y las mismas reglas, con otra semilla
export function repetirPractica() {
  const { lucha } = practica();
  const [uid] = lucha.jugadores;
  return empezarPractica({
    ...lucha, uid, nombre: lucha.nombres[uid], foto: lucha.fotos[uid], nombreMaquina: lucha.nombres[MAQUINA],
    equipo: { paste: lucha.equipos[uid], caras: lucha.caras[uid] }, rival: { paste: lucha.equipos[MAQUINA], caras: lucha.caras[MAQUINA] }
  });
}

// La elección de uno (1: tú, 2: la máquina) en el turno n
export function apuntarEnPractica(n, numero, eleccion) {
  const { turnos } = practica();
  turnos[n] = { ...turnos[n], [`e${numero}`]: eleccion };
  guardar();
}

// ganador: tu uid, MAQUINA o "empate". Ya no se guarda (la repetición se puede ver hasta que se salga de ella)
export function terminarPractica(ganador, rendido = "") {
  const una = practica();
  if (!una || una.lucha.estado !== "jugando") return;
  una.lucha = { ...una.lucha, estado: "fin", ganador, ...(rendido ? { rendido } : {}) };
  guardar();
}
