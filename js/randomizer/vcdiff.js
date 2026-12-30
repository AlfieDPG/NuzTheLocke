// ---------- VCDIFF: los parches «.xdelta» ----------
//
// Un parche dice cómo hacer un archivo a partir de otro: trozos nuevos, que lleva dentro, y trozos que se copian del de
// partida o de lo que ya se ha hecho (RFC 3284). Va por ventanas, y cada una tiene tres partes: los trozos nuevos, las
// instrucciones y las direcciones de lo que se copia. Aquí, lo que usan los parches de ROM: la tabla de instrucciones de
// siempre y sin otra compresión encima.

const NADA = 0;
const PONER = 1; // un trozo nuevo
const REPETIR = 2; // un byte, muchas veces
const COPIAR = 3;

// La tabla de siempre: cada código son una o dos instrucciones [cuál, largo (0: va detrás), modo de la dirección]
const TABLA = (() => {
  const filas = [[[REPETIR, 0, 0], [NADA, 0, 0]]];
  const una = (...i) => filas.push([i, [NADA, 0, 0]]);
  for (let largo = 0; largo <= 17; largo++) una(PONER, largo, 0);
  for (let modo = 0; modo < 9; modo++) {
    una(COPIAR, 0, modo);
    for (let largo = 4; largo <= 18; largo++) una(COPIAR, largo, modo);
  }
  for (let modo = 0; modo < 9; modo++) {
    for (let nuevos = 1; nuevos <= 4; nuevos++) {
      for (let copia = 4; copia <= (modo < 6 ? 6 : 4); copia++) filas.push([[PONER, nuevos, 0], [COPIAR, copia, modo]]);
    }
  }
  for (let modo = 0; modo < 9; modo++) filas.push([[COPIAR, 4, modo], [PONER, 1, 0]]);
  return Uint8Array.from(filas.flat(2));
})();

// Aplica el parche. origen: el archivo de partida; salida: donde se hace el nuevo (ya con su tamaño).
// alAcabarVentana(hecho): entre ventana y ventana, por si hay que dejar respirar al navegador.
// visitar(clase, destino, largo, desde): cada trozo («nuevo», «repetido», «origen» o «hecho»), para las herramientas
export async function aplicarParche(b, origen, salida, { alAcabarVentana = null, visitar = null } = {}) {
  if (b[0] !== 0xd6 || b[1] !== 0xc3 || b[2] !== 0xc4 || b[4] & 3) throw new Error("El parche no es de los que sabe leer la web.");
  let p = 5;
  const numero = () => {
    let v = 0;
    for (;;) {
      const x = b[p++];
      v = v * 128 + (x & 0x7f);
      if (!(x & 0x80)) return v;
    }
  };
  if (b[4] & 4) { // el nombre de los archivos
    const largo = numero();
    p += largo;
  }
  const cercanas = new Float64Array(4);
  const mismas = new Float64Array(768);
  let hecho = 0;

  while (p < b.length) {
    const tipo = b[p++];
    const largoOrigen = tipo & 3 ? numero() : 0;
    const desdeOrigen = tipo & 3 ? numero() : 0;
    if (tipo & 2) throw new Error("El parche no es de los que sabe leer la web.");
    const fin = numero() + p;
    const largo = numero();
    p++; // (sin otra compresión)
    const largoNuevos = numero();
    const largoInstrucciones = numero();
    numero();
    if (tipo & 4) p += 4;
    let nuevos = p;
    let instrucciones = p + largoNuevos;
    let direcciones = instrucciones + largoInstrucciones;
    const finInstrucciones = direcciones;
    let turno = 0;
    cercanas.fill(0);
    mismas.fill(0);
    let q = hecho;

    while (instrucciones < finInstrucciones) {
      const codigo = b[instrucciones++] * 6;
      for (let i = codigo; i < codigo + 6; i += 3) {
        const cual = TABLA[i];
        if (cual === NADA) continue;
        let cuanto = TABLA[i + 1];
        if (!cuanto) {
          p = instrucciones;
          cuanto = numero();
          instrucciones = p;
        }
        if (cual === PONER) {
          if (visitar) visitar("nuevo", q, cuanto, nuevos);
          if (cuanto < 32) for (let k = 0; k < cuanto; k++) salida[q + k] = b[nuevos + k];
          else salida.set(b.subarray(nuevos, nuevos + cuanto), q);
          nuevos += cuanto;
        } else if (cual === REPETIR) {
          if (visitar) visitar("repetido", q, cuanto, nuevos);
          salida.fill(b[nuevos++], q, q + cuanto);
        } else {
          const modo = TABLA[i + 2];
          let donde;
          if (modo < 6) {
            p = direcciones;
            const v = numero();
            direcciones = p;
            donde = modo === 0 ? v : modo === 1 ? largoOrigen + (q - hecho) - v : cercanas[modo - 2] + v;
          } else donde = mismas[(modo - 6) * 256 + b[direcciones++]];
          cercanas[turno] = donde;
          turno = (turno + 1) & 3;
          mismas[donde % 768] = donde;
          const deOrigen = donde < largoOrigen;
          const s = deOrigen ? desdeOrigen + donde : hecho + donde - largoOrigen;
          if (visitar) visitar(deOrigen ? "origen" : "hecho", q, cuanto, s);
          const de = deOrigen ? origen : salida;
          if (cuanto < 32) for (let k = 0; k < cuanto; k++) salida[q + k] = de[s + k];
          else if (deOrigen) salida.set(origen.subarray(s, s + cuanto), q);
          else if (s + cuanto <= q) salida.copyWithin(q, s, s + cuanto);
          else for (let k = 0; k < cuanto; k++) salida[q + k] = salida[s + k]; // (se pisa: es una repetición)
        }
        q += cuanto;
      }
    }
    if (q !== hecho + largo) throw new Error("El parche está estropeado.");
    hecho = q;
    p = fin;
    if (alAcabarVentana) await alAcabarVentana(hecho);
  }
  return hecho;
}
