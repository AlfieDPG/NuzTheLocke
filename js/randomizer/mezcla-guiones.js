// ---------- La mezcla con Boundless Black 2: sus guiones ----------
//
// Los guiones de la ROM que sale de juntar las dos (./mezcla-gen5.js) son los de Negro 2 / Blanco 2, y el programa, el del
// hack, que usa unas variables que esos guiones no tocan:
//   0x5003   1: se puede megaevolucionar, con el botón del menú de ataques si se lleva la megapiedra (en el hack lo pone
//            Acromo, en la Ruta 4; la Piedra Activadora no se mira)
//   0x5004   El Pokémon que te sigue por el mapa: 0, se ve; 1, escondido; 2, sale sin animación (y pasa solo a 0)
//   0x5001   El nivel tope de después de la Liga: 100, ninguno
// Aquí se ponen: las megas, al empezar la partida; el tope, al ganar la Liga; y el Pokémon que te sigue, escondido desde el
// principio. Si se pide (ponerSeguidor), sale al recibir la inicial, y en las escenas en que estorba (se queda en medio y la
// escena espera a que ande) se esconde al empezar y vuelve al acabar: donde lo hace el hack.
//
// Una orden de más se mete cambiando las que hay en ese sitio por un salto a un trozo nuevo, al final del guion, que las hace,
// con la de más, y vuelve. Así no se mueve nada de lo demás. Sacado comparando los guiones de las dos ROM.

import { buscarConHuecos } from "./boundless.js";

const u16 = (b, i) => b[i] | (b[i + 1] << 8);
const sinEspacios = (hex) => hex.replace(/ /g, "");
const bytesDe = (hex) => sinEspacios(hex).match(/../g).map((x) => parseInt(x, 16));

// Las órdenes que se meten («fijar variable = valor»; y guardar y recuperar lo que valía, en la pila)
const CON_MEGAS = "2800 0350 0100";
const SEGUIDOR = "2800 0450"; // + el valor
const SEGUIDOR_LARGO = 6;
const ESCONDER = "0900 0450 2800 0450 0100";
const RECUPERAR = "0a00 0450";
const SIN_TOPE = "2800 0150 6400";
// Las que llevan una distancia (32 bits, desde el final de la orden): cuántos bytes hay antes
const CON_DISTANCIA = { 0x04: 2, 0x1e: 2, 0x64: 4 }; // llamar, saltar, mover a alguien
const SALTO = 0x1e;

// La casa del principio: la madre, al empezar («fijar 0x40A0 = 1»)
const CASA = { guion: 856, donde: "2800 a040 0100", largo: [6] };
// Cuando te dan la inicial, ya en el equipo. Este guion lo cambia también la Pokédex Nacional desde el principio (un parche que
// espera encontrarlo como es: ./juego-gen5.js), así que solo se toca si se pide que te siga, y después
const INICIAL = { guion: 854, donde: "2800 a140 0400 0500", largo: [6] };
const EN_LA_INICIAL = "2800 a140 0400 1e00"; // cómo queda detrás de lo que se mete
// Cuando se registra al equipo en el Hall de la Fama
const LIGA = { guion: 288, donde: "0300 0800 3c00 0004 0400 0000 0100 0000 3f00 4401", largo: [4, 12] };

// Las escenas en que se esconde: [guion, dónde se esconde, dónde vuelve]. De cada sitio: las órdenes que hay (con lo que las
// distingue detrás), lo que ocupa cada una de las que se cambian y, si no va delante de ellas, detrás de cuántas va
const ESCENAS = [
  [106, { donde: "9800 e903 0400 9d01 0000", largo: [6] }, { donde: "1e00 0600 0000 0400 0600 0000 3000 2f00 0200 2800 2480 0000", largo: [6] }],
  [192, { donde: "6400 ff00 0c01 0000 6400 0300", largo: [8] }, { donde: "2800 c340 0100 2300 ae09", largo: [6] }],
  [214, { donde: "2400 fd02 2400 bb02", largo: [4, 4] }, { donde: "2300 fd02 2300 bb02 2300 ee03", largo: [4, 4] }],
  [240, { donde: "2400 1a03 2300 1f03", largo: [4, 4] }, { donde: "2800 d640 0200 2800 2680", largo: [6] }],
  [870, { donde: "7500 4000 6400 ff00 bb02 0000", largo: [4, 8] }, { donde: "6400 0800 3302 0000", largo: [8] }],
  [892, { donde: "6400 1700 3701 0000", largo: [8] }, { donde: "2800 ab40 0300 2300 bf02", largo: [6] }],
  [892, { donde: "2400 fe09 9e00 0900 2080 0800 0100 1100 0100", largo: [4, 14] }, { donde: "2300 bd02 2300 be02", largo: [4, 4] }],
  [896, { donde: "6400 0900 1102 0000", largo: [8] }, { donde: "a800 2800 ac40 0600", largo: [2, 6] }],
  [1208, { donde: "2e00 3f01 4101 4301", largo: [2, 2, 2], tras: 1 }, { donde: "2800 7240 0200 3000 2f00 0200", largo: [6], tras: 1 }],
  [1231, { donde: "7500 4000 6400 ff00 8a01 0000", largo: [4, 8] }, { donde: "1e00 0600 0000 0400 cb00 0000", largo: [6] }],
  [1264, { donde: "a600 4705 0400 6c00 0000", largo: [4, 6] }, { donde: "0400 8e00 0000 0500", largo: [6], tras: 1 }]
];

// Los guiones de la aventura, con lo que les hace falta: megas y nadie detrás. guiones: los archivos de a/0/5/6
export function prepararGuiones(guiones) {
  if (sitio(guiones[INICIAL.guion], INICIAL) < 0 || !meter(guiones, CASA, `${SEGUIDOR} 0100 ${CON_MEGAS}`, { alFinal: true })) {
    throw new Error("Esta ROM de Negro 2 o Blanco 2 está modificada: hace falta la original.");
  }
  if (!meter(guiones, LIGA, SIN_TOPE)) console.warn("Mezcla: no se ha encontrado el guion de la Liga.");
  for (const [guion, esconder, volver] of ESCENAS) {
    // (o las dos cosas, o ninguna: si no, se quedaría escondido)
    if (sitio(guiones[guion], esconder) < 0 || sitio(guiones[guion], volver) < 0) console.warn(`Mezcla: el guion ${guion} es distinto.`);
    else {
      meter(guiones, { guion, ...esconder }, ESCONDER);
      meter(guiones, { guion, ...volver }, RECUPERAR);
    }
  }
}

// El Pokémon que te sigue, en una ROM ya junta: que salga al recibir la inicial. false: no se puede
export function ponerSeguidor(guiones) {
  quitarSeguidor(guiones);
  const deCasa = enLaCasa(guiones);
  if (deCasa < 0) return false;
  const ya = loMetido(guiones);
  if (ya >= 0) guiones[INICIAL.guion][ya] = 2;
  else if (!meter(guiones, INICIAL, `${SEGUIDOR} 0200`)) return false;
  guiones[CASA.guion][deCasa] = 0;
  return true;
}

// Que no salga: como se queda al juntarlas
export function quitarSeguidor(guiones) {
  const deCasa = enLaCasa(guiones);
  if (deCasa >= 0) guiones[CASA.guion][deCasa] = 1;
  const guion = guiones[INICIAL.guion];
  const trozo = buscar(guion, `${SEGUIDOR} 0200 ${EN_LA_INICIAL}`);
  if (trozo < 0) {
    // (ya randomizada: las iniciales han cambiado lo de detrás y no se puede deshacer; lo que se metió, que lo deje escondido)
    const ya = loMetido(guiones);
    if (ya >= 0) guion[ya] = 1;
    return;
  }
  // Las órdenes, a su sitio: justo antes de a donde vuelve
  const orden = trozo + SEGUIDOR_LARGO;
  const vuelta = orden + INICIAL.largo[0] + 2;
  const tras = vuelta + 4 + (u16(guion, vuelta) | (u16(guion, vuelta + 2) << 16));
  guion.set(guion.slice(orden, orden + INICIAL.largo[0]), tras - INICIAL.largo[0]);
  guiones[INICIAL.guion] = guion.slice(0, trozo);
}

// Dónde va el valor que se le da al empezar la partida
function enLaCasa(guiones) {
  const i = buscar(guiones[CASA.guion], `${SEGUIDOR} ??00 ${CON_MEGAS}`);
  return i < 0 ? -1 : i + 4;
}

// El valor que se le da al recibir la inicial, si ya se metió: dónde está
function loMetido(guiones) {
  const i = buscar(guiones[INICIAL.guion], `${SEGUIDOR} ??00`);
  return i < 0 ? -1 : i + 4;
}

const buscar = (bytes, patron) => buscarConHuecos(bytes, sinEspacios(patron), 1);
const sitio = (bytes, { donde }) => buscar(bytes, donde);

// Mete unas órdenes delante de las de ese sitio (o detrás de las «tras» primeras; «alFinal», detrás de todas)
function meter(guiones, { guion, donde, largo, tras = 0 }, ordenes, { alFinal = false } = {}) {
  const viejo = guiones[guion];
  const desde = sitio(viejo, { donde });
  if (desde < 0) return false;
  const trozo = [];
  const poner32 = (v) => trozo.push(v & 0xff, (v >> 8) & 0xff, (v >> 16) & 0xff, (v >> 24) & 0xff);
  const saltar = (destino) => {
    trozo.push(SALTO, 0);
    poner32(destino - (viejo.length + trozo.length + 4));
  };
  let pos = desde;
  largo.forEach((cuanto, k) => {
    if (k === tras && !alFinal) trozo.push(...bytesDe(ordenes));
    const orden = viejo.subarray(pos, pos + cuanto);
    pos += cuanto;
    const antes = CON_DISTANCIA[u16(orden, 0)];
    if (!antes) trozo.push(...orden);
    else {
      const destino = pos + (u16(orden, antes) | (u16(orden, antes + 2) << 16));
      trozo.push(...orden.subarray(0, antes));
      poner32(destino - (viejo.length + trozo.length + 4));
    }
  });
  if (alFinal || tras >= largo.length) trozo.push(...bytesDe(ordenes));
  saltar(pos);

  const nuevo = new Uint8Array(viejo.length + trozo.length);
  nuevo.set(viejo);
  nuevo.set(trozo, viejo.length);
  const ida = viejo.length - (desde + 6);
  nuevo.set([SALTO, 0, ida & 0xff, (ida >> 8) & 0xff, (ida >> 16) & 0xff, (ida >> 24) & 0xff], desde);
  guiones[guion] = nuevo;
  return true;
}
