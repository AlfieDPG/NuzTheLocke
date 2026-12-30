// ---------- Overlays: los diseños para empezar ----------
//
// Cómo se reparte la pantalla. Todos siguen lo mismo: el juego, lo más grande que se pueda y con la forma
// de su consola; alrededor, columnas y tiras que llenan TODO lo que queda (ni un hueco más ancho que la
// separación); y lo que más se mira (equipo, vidas, cámara), pegado al juego. No llevan colores: los pone
// el tema (./temas.js).
//
// Una columna es una pila de bloques (bVidas, bEquipo, bCaidos...). Cada bloque dice lo mínimo y lo máximo
// que le sienta bien de alto; apilar() reparte lo que hay: si falta sitio, se van los menos importantes;
// si sobra, crecen los que pueden.
//
// Los apaisados se hacen a 1920 × 1080 y los verticales a 1080 × 1920; a otro tamaño, se escalan.

import { con, tituloDeCampo } from "./capas.js";
import { TEMAS, aplicarTema } from "./temas.js";
import { enLosPropios } from "./piezas.js";
import { t } from "../comun/idioma.js";

const M = 14; // del borde de la imagen a lo de dentro
const H = 12; // entre piezas

// ---------- Consolas ----------

export const CONSOLAS = {
  gba: { nombre: "GBA", pantallas: 1, arriba: 3 / 2 },
  switch: { nombre: "Switch", pantallas: 1, arriba: 16 / 9 },
  pc: { nombre: "PC (4:3)", pantallas: 1, arriba: 4 / 3 },
  gb: { nombre: "Game Boy", pantallas: 1, arriba: 10 / 9 },
  ds: { nombre: "DS", pantallas: 2, arriba: 4 / 3, abajo: 4 / 3 },
  "3ds": { nombre: "3DS", pantallas: 2, arriba: 5 / 3, abajo: 4 / 3 }
};
const CAMARA = 16 / 9;

// La consola de cada juego de la web (js/comun/juegos.js); los fangames, de PC
const CONSOLA_DE_JUEGO = {
  frlg: "gba", hgss: "ds", dp: "ds", platino: "ds", bw: "ds", b2w2: "ds", xy: "3ds", oras: "3ds", sm: "3ds", usum: "3ds",
  swsh: "switch", bdsp: "switch", anil: "pc", vitro: "pc", boundless: "ds"
};
export const consolaDeJuego = (juego) => CONSOLA_DE_JUEGO[juego] || "";
export const consolasDe = (pantallas) => Object.keys(CONSOLAS).filter((id) => CONSOLAS[id].pantallas === pantallas);

// ---------- Ayudas ----------

const redondo = Math.round;
const entre = (n, minimo, maximo) => Math.max(minimo, Math.min(maximo, n));
const caja = (x, y, an, al) => ({ x: redondo(x), y: redondo(y), an: redondo(an), al: redondo(al) });
let G = 14; // grosor de los marcos: el del tema con el que se va a ver (así los huecos salen clavados)

// Lo alto (o lo ancho) de un marco para que su hueco tenga la proporción pedida
const altoMarco = (an, prop) => (an - G * 2) / prop + G * 2;
const anchoMarco = (al, prop) => (al - G * 2) * prop + G * 2;

// Cuántas columnas y filas para que «n» cosas salgan lo más grandes posible (prop: ancho entre alto ideal)
function rejilla(n, an, al, prop = 1, sep = 8) {
  let mejor = { columnas: n, lado: 0 };
  for (let columnas = 1; columnas <= n; columnas++) {
    const filas = Math.ceil(n / columnas);
    if (filas * columnas - n >= columnas) continue;
    const w = (an - sep * (columnas - 1)) / columnas;
    const h = (al - sep * (filas - 1)) / filas;
    const lado = Math.min(w / prop, h) * (1 - (filas * columnas - n) * 0.04);
    if (lado > mejor.lado) mejor = { columnas, filas, lado };
  }
  return mejor;
}

// Cuántas caben en una fila (o en dos) con la forma ideal
function lasQueCaben(an, al, prop, maximo, sep = 8) {
  const filas = al > 250 ? 2 : 1;
  const alto = (al - sep * (filas - 1)) / filas;
  const columnas = entre(redondo((an + sep) / (alto * prop + sep)), 2, Math.ceil(maximo / filas));
  return { columnas, maximo: Math.min(maximo, columnas * filas) };
}

const letra = (alto, parte = 0.17, minimo = 15, maximo = 34) => redondo(entre(alto * parte, minimo, maximo));

// ---------- Piezas sueltas ----------

const fondo = (an, al) => con("fondo", { x: 0, y: 0, an, al });
const pantalla = (r) => con("pantalla", { ...r, grosor: G });
const segunda = (r) => con("pantalla", { ...r, grosor: G, rol: "segunda" });

function equipoEn(r, columnas) {
  const filas = Math.ceil(6 / columnas);
  const h = (r.al - 10 * (filas - 1)) / filas;
  const w = (r.an - 10 * (columnas - 1)) / columnas;
  const tumbadas = w / h > 1.9; // fichas con el nombre al lado
  return con("equipo", {
    ...r, columnas, separacion: 10, tamano: tumbadas ? letra(h, 0.24, 15, 34) : letra(Math.min(h, w * 1.1), 0.15, 15, 32),
    ...(tumbadas ? { textoEn: "lado", nivelEn: "linea", tipos: h > 96 && w > 300, tiposEn: "chips", deLado: true } : { nivelEn: "nombre" })
  });
}

// ---------- Bloques de una columna ----------
//
// Cada uno: (ancho) => { min, max, peso, quitar, hacer(r) }. quitar: cuanto más alto, antes se va si no cabe
// (sin él, no se va nunca).

const bCamara = () => (an) => {
  const alto = altoMarco(an, CAMARA);
  return {
    min: alto, max: alto * 1.2, peso: 0.6,
    hacer(r) {
      // El nombre, pisando el borde de abajo
      const w = Math.min(r.an * 0.66, 340);
      const h = entre(r.an * 0.1, 34, 52);
      return [
        con("camara", { ...r, grosor: G }),
        con("texto", { ...caja(r.x + (r.an - w) / 2, r.y + r.al - h * 0.62, w, h), texto: "{entrenador}", rol: "rotulo", fondoOpacidad: 1, tamano: redondo(h * 0.62), encima: true })
      ];
    }
  };
};
const bSegunda = (prop, maximo = 1) => (an) => {
  const alto = altoMarco(an * maximo, prop);
  return { min: alto, max: alto, peso: 0, hacer: (r) => [segunda(caja(r.x + (r.an - an * maximo) / 2, r.y, an * maximo, alto))] };
};
// La segunda pantalla con el equipo al lado: en una columna ancha, a todo el ancho no dejaría sitio a nada más
const bSegundaConEquipo = (prop) => (an) => {
  const w = redondo(an * 0.62);
  const alto = altoMarco(w, prop);
  return { min: alto, max: alto, peso: 0, hacer: (r) => [segunda(caja(r.x, r.y, w, r.al)), equipoEn(caja(r.x + w + H, r.y, r.an - w - H, r.al), 2)] };
};
const bEquipo = (columnas = 0) => (an) => {
  const cuantas = columnas || (an > 620 ? 3 : 2);
  const filas = Math.ceil(6 / cuantas);
  const w = (an - 10 * (cuantas - 1)) / cuantas;
  return { min: filas * Math.max(78, w * 0.42) + 10 * (filas - 1), max: filas * w * 1.15, peso: 5, hacer: (r) => [equipoEn(r, cuantas)] };
};
const bVidas = (titulo = false) => (an) => ({
  min: 84, max: entre(an * 0.34, 110, 170), peso: 1.4,
  hacer: (r) => [con("vidas", { ...r, estilo: "marcador", titulo: titulo ? t("Vidas") : "", tamano: letra(r.al, 0.22, 16, 30) })]
});
const bMedallas = () => (an) => {
  const filas = an > 520 ? 1 : 2;
  const columnas = 8 / filas;
  const lado = (an - 30) / columnas;
  return { min: Math.min(74, lado + 24) * filas * (filas > 1 ? 0.86 : 1), max: Math.min(104, lado + 26) * filas, peso: 1, quitar: 2, hacer: (r) => [con("medallas", { ...r, columnas: r.al < 100 ? 8 : 0, separacion: 6, estilo: "estuche" })] };
};
const bLideres = () => (an) => ({
  min: 96, max: an > 620 ? 250 : an * 0.56, peso: 2.2, quitar: 3,
  hacer(r) {
    const { columnas } = rejilla(8, r.an, r.al, 0.72);
    const filas = Math.ceil(8 / columnas);
    return [con("lideres", { ...r, columnas, maximo: 8, separacion: 8, tamano: letra(r.al / filas, 0.19, 13, 24) })];
  }
});
const bProximo = (cartel = false) => (an) => ({
  min: cartel ? an * 0.7 : 104, max: cartel ? an * 1.3 : entre(an * 0.4, 130, 210), peso: cartel ? 3.4 : 1.6, quitar: 4,
  hacer(r) {
    const poster = cartel || r.al > r.an * 0.62;
    return [con("proximo", { ...r, estilo: poster ? "poster" : "tarjeta", encuadre: poster ? "entero" : "cara", tamano: poster ? letra(r.an, 0.105, 20, 44) : letra(r.al, 0.3, 22, 48) })];
  }
});
const bCaidos = (titulo = true) => (an) => ({
  min: titulo ? 104 : 74, max: an > 620 ? 220 : an * 0.52, peso: 1.7, quitar: 5,
  hacer(r) {
    const tamano = letra(r.al, 0.14, 17, 26);
    const { columnas, maximo } = lasQueCaben(r.an, r.al - (titulo ? tamano * 1.35 : 0), 0.95, 16);
    return [con("caidos", { ...r, columnas, maximo, separacion: 8, titulo: titulo ? tituloDeCampo("muertos") : "", tamano, rol: "suelto" })];
  }
});
const bDatos = (campos, estilo = "ficha") => (an) => {
  const cuantos = Math.min(campos.length, an < 330 ? 2 : campos.length);
  return {
    min: 72, max: entre(an * 0.26, 96, 128), peso: 1, quitar: 6,
    hacer(r) {
      const w = (r.an - 10 * (cuantos - 1)) / cuantos;
      return campos.slice(0, cuantos).map((campo, i) => con("dato", { ...caja(r.x + i * (w + 10), r.y, w, r.al), campo, estilo, titulo: tituloDeCampo(campo), tamano: letra(r.al, 0.5, 26, 62) }));
    }
  };
};
const bMarcador = () => () => ({ min: 100, max: 170, peso: 1.2, quitar: 7, hacer: (r) => [con("jugadores", { ...r, estilo: "filas", tamano: letra(r.al, 0.22, 18, 30) })] });
const bNombre = () => () => ({ min: 52, max: 78, peso: 0.6, quitar: 8, hacer: (r) => [con("texto", { ...r, texto: "{locke}", rol: "titulo", tamano: letra(r.al, 0.66, 28, 54) })] });

// ---------- Repartir ----------

function apilar(x, y, an, al, bloques) {
  let piezas = bloques.filter(Boolean).map((bloque) => bloque(an));
  const suma = (campo) => piezas.reduce((total, pieza) => total + pieza[campo], 0) + H * (piezas.length - 1);
  while (piezas.length > 1 && suma("min") > al + 1) {
    const fuera = piezas.filter((pieza) => pieza.quitar).sort((a, b) => b.quitar - a.quitar)[0];
    if (!fuera) break;
    piezas = piezas.filter((pieza) => pieza !== fuera);
  }
  if (!piezas.length) return [];
  const altos = piezas.map((pieza) => pieza.min);
  let sobra = al - suma("min");
  if (sobra < 0) {
    // No cabe ni así: se encogen todas por igual
    const e = (al - H * (piezas.length - 1)) / piezas.reduce((total, pieza) => total + pieza.min, 0);
    altos.forEach((alto, i) => (altos[i] = alto * e));
  } else {
    // Lo que sobra, para las que aún pueden crecer; y si todas están a tope, para las que más pesan
    for (let vuelta = 0; vuelta < 12 && sobra > 0.5; vuelta++) {
      const crecen = piezas.map((pieza, i) => (altos[i] < pieza.max - 0.5 ? pieza.peso : 0));
      const total = crecen.reduce((a, b) => a + b, 0);
      if (!total) break;
      let usado = 0;
      crecen.forEach((peso, i) => {
        const mas = Math.min(piezas[i].max - altos[i], (sobra * peso) / total);
        if (peso) {
          altos[i] += mas;
          usado += mas;
        }
      });
      sobra -= usado;
    }
    if (sobra > 0.5) {
      const total = piezas.reduce((a, pieza) => a + pieza.peso, 0) || 1;
      piezas.forEach((pieza, i) => (altos[i] += (sobra * pieza.peso) / total));
    }
  }
  const capas = [];
  let cy = y;
  piezas.forEach((pieza, i) => {
    const hasta = i === piezas.length - 1 ? y + al : cy + altos[i];
    capas.push(...pieza.hacer(caja(x, cy, an, hasta - cy)));
    cy = hasta + H;
  });
  return capas;
}

// Varias pilas, una al lado de otra: [[parte del ancho, bloques]]
function enFila(x, y, an, al, partes) {
  const lista = partes.filter(Boolean);
  const total = lista.reduce((suma, [parte]) => suma + parte, 0);
  const libre = an - H * (lista.length - 1);
  const capas = [];
  let cx = x;
  for (const [parte, ...bloques] of lista) {
    const w = (libre * parte) / total;
    capas.push(...apilar(cx, y, w, al, bloques));
    cx += w + H;
  }
  return capas;
}

// Una columna: si es ancha, los bloques pequeños van de dos en dos
function columna(x, y, an, al, { arriba = [], pares = [], abajo = [] }) {
  if (an < 620) return apilar(x, y, an, al, [...arriba, ...pares.flat(), ...abajo]);
  const fila = (bloques) => (ancho) => {
    const w = (ancho - H * (bloques.length - 1)) / bloques.length;
    const medidas = bloques.map((bloque) => bloque(w));
    return {
      min: Math.max(...medidas.map((m) => m.min)), max: Math.max(...medidas.map((m) => m.max)), peso: Math.max(...medidas.map((m) => m.peso)), quitar: Math.min(...medidas.map((m) => m.quitar || 1)),
      hacer: (r) => enFila(r.x, r.y, r.an, r.al, bloques.map((bloque) => [1, bloque]))
    };
  };
  return apilar(x, y, an, al, [...arriba, ...pares.map((par) => (par.length > 1 ? fila(par) : par[0])), ...abajo]);
}

// El mismo diseño, al otro lado
const espejo = (capas, an) => capas.map((capa) => (capa.tipo === "fondo" ? capa : { ...capa, x: an - capa.x - capa.an }));

// Los rótulos que pisan otra pieza, los últimos
const ordenar = (capas) => [...capas.filter((capa) => !capa.encima), ...capas.filter((capa) => capa.encima)].map(({ encima, ...capa }) => capa);

// ---------- Apaisados: el juego y, alrededor, lo demás ----------

const AN = 1920;
const AL = 1080;
const LIBRE_AN = AN - M * 2;
const LIBRE_AL = AL - M * 2;

// Lo que lleva la columna, según haya cámara y segunda pantalla
const cabezaDe = (c, cam) => [cam && bCamara(), c.abajo && bSegunda(c.abajo)].filter(Boolean);

// El juego arriba, el equipo debajo a su mismo ancho y una columna con lo demás
function equipoAbajo(c, cam) {
  // La tira del equipo, de lo que haga falta para que la columna salga de un ancho útil
  const ideal = c.abajo && c.arriba < 1.5 ? 560 : cam ? 450 : 400;
  let tira = 168;
  for (; tira < 236; tira += 4) if (LIBRE_AN - H - anchoMarco(LIBRE_AL - H - tira, c.arriba) >= ideal) break;
  let al = LIBRE_AL - H - tira;
  let an = anchoMarco(al, c.arriba);
  if (LIBRE_AN - H - an < 330) {
    an = LIBRE_AN - H - 330;
    al = altoMarco(an, c.arriba);
  }
  const x = M + an + H;
  const w = LIBRE_AN - H - an;
  return [
    pantalla(caja(M, M, an, al)),
    equipoEn(caja(M, M + al + H, an, LIBRE_AL - H - al), 6),
    ...columna(x, M, w, LIBRE_AL, {
      arriba: [...cabezaDe(c, cam), bVidas()],
      pares: [[bProximo(!cam && !c.abajo && w < 620), bCaidos()], [bLideres(), bMedallas()]]
    })
  ];
}

// El juego casi entero de alto y el equipo en la columna, de dos en dos
function equipoEnColumna(c, cam) {
  let w = cam || c.abajo ? 470 : 430;
  let an = LIBRE_AN - H - w;
  let al = altoMarco(an, c.arriba);
  if (al > LIBRE_AL - 60) {
    al = LIBRE_AL;
    an = anchoMarco(al, c.arriba);
    w = LIBRE_AN - H - an;
  }
  const debajo = LIBRE_AL - al - H;
  const tira = debajo > 170
    ? enFila(M, M + al + H, an, debajo, [[3, bLideres()], [2, bCaidos()]])
    : debajo > 50 ? enFila(M, M + al + H, an, debajo, [[3, bMedallas()], [1.6, bVidas()]]) : [];
  return [
    pantalla(caja(M, M, an, al)),
    ...tira,
    ...columna(M + an + H, M, w, LIBRE_AL, {
      arriba: [...cabezaDe(c, cam), (debajo <= 50 || debajo > 170) && bVidas()].filter(Boolean),
      pares: [[bEquipo(c.abajo && cam ? 3 : 2)], [bProximo()]], abajo: debajo > 50 ? [] : [bMedallas()]
    })
  ];
}

// El equipo en vertical a la izquierda, el juego en medio y la columna a la derecha
function equipoEnVertical(c, cam) {
  const izquierda = c.arriba > 1.7 ? 236 : 270;
  let derecha = c.abajo ? 420 : cam ? 380 : 330;
  let an = LIBRE_AN - H * 2 - izquierda - derecha;
  let al = altoMarco(an, c.arriba);
  if (al > LIBRE_AL - 100) {
    al = LIBRE_AL - 100 - H;
    an = anchoMarco(al, c.arriba);
    derecha = LIBRE_AN - H * 2 - izquierda - an;
  }
  const x = M + izquierda + H;
  const debajo = LIBRE_AL - al - H;
  const tira = debajo > 280
    ? apilar(x, M + al + H, an, debajo, [bLideres(), bCaidos(false)])
    : debajo > 150 ? enFila(x, M + al + H, an, debajo, [[3, bLideres()], [2, bCaidos()]]) : enFila(x, M + al + H, an, debajo, [[1, bMedallas()], [0.62, bCaidos(false)]]);
  return [
    equipoEn(caja(M, M, izquierda, LIBRE_AL), 1),
    pantalla(caja(x, M, an, al)),
    ...tira,
    ...apilar(x + an + H, M, derecha, LIBRE_AL, [...cabezaDe(c, cam), bVidas(), bProximo(!c.abajo), debajo > 150 && bMedallas(), bDatos(["tope", "capturados"])])
  ];
}

// Una barra arriba con el nombre, las medallas y las vidas; debajo, el juego y la columna con el equipo
function conCabecera(c, cam) {
  const barra = 92;
  const alto = LIBRE_AL - barra - H;
  const y = M + barra + H;
  let al = alto;
  let an = anchoMarco(al, c.arriba);
  const minimo = cam || c.abajo ? 440 : 400;
  if (LIBRE_AN - H - an < minimo) {
    an = LIBRE_AN - H - minimo;
    al = altoMarco(an, c.arriba);
    if (alto - al < 80) {
      al = alto - 84 - H;
      an = anchoMarco(al, c.arriba);
    }
  }
  const w = LIBRE_AN - H - an;
  const debajo = alto - al - H;
  const juntas = c.abajo && cam && w > 560;
  return [
    ...enFila(M, M, LIBRE_AN, barra, [[1.15, bNombre()], [1.7, bMedallas()], [1.05, bVidas()]]),
    // La columna, a la izquierda: así la cámara no queda siempre en el mismo lado
    ...(juntas
      ? apilar(M, y, w, alto, [bCamara(), bSegundaConEquipo(c.abajo), bProximo(), bCaidos()])
      : columna(M, y, w, alto, { arriba: cabezaDe(c, cam), pares: [[bEquipo(c.abajo && cam ? 3 : 2)], [bProximo(), debajo <= 60 && bCaidos()].filter(Boolean)] })),
    pantalla(caja(M + w + H, y, an, al)),
    ...(debajo > 60 ? enFila(M + w + H, y + al + H, an, debajo, [[3, bLideres()], [1.7, bCaidos(debajo > 110)]]) : [])
  ];
}

// El juego a pantalla completa y lo demás encima, pegado a los bordes
function sobreElJuego(c, cam) {
  const an = Math.min(AN, AL * c.arriba);
  const todo = an >= AN - 40;
  const lateral = AN - an;
  const x = todo ? 0 : AN - an;
  const w = todo ? 0 : lateral - H - M;
  const capas = [con("pantalla", { ...caja(x, 0, an, AL), grosor: 0, radio: 0, sinTema: true })];
  // Queda una tira estrecha: ahí, el equipo en vertical; lo demás, encima del juego
  if (!todo && lateral < 260) {
    const an2 = 340;
    const pila = [cam && bCamara(), c.abajo && bSegunda(c.abajo)].filter(Boolean);
    const alPila = pila.reduce((suma, bloque) => suma + bloque(an2).min + H, -H);
    return [
      ...capas,
      equipoEn(caja(12, M, lateral - 24, LIBRE_AL), 1),
      con("vidas", { ...caja(x + M, M, 330, 96), estilo: "marcador", tamano: 24 }),
      con("proximo", { ...caja(AN - M - an2, M, an2, 116), estilo: "tarjeta", encuadre: "cara", tamano: 28 }),
      con("medallas", { ...caja(x + M, AL - M - 72, 560, 72), columnas: 8, estilo: "sueltas", fondoOpacidad: 0, separacion: 6 }),
      ...(pila.length ? apilar(AN - M - an2, AL - M - alPila, an2, alPila, pila) : [])
    ];
  }
  if (todo) {
    const tira = 1180;
    return [
      ...capas,
      equipoEn(caja(cam ? M : (AN - tira) / 2, AL - M - 150, tira, 150), 6),
      con("vidas", { ...caja(M, M, 330, 96), estilo: "marcador", tamano: 24 }),
      con("medallas", { ...caja(AN / 2 - 290, M, 580, 72), columnas: 8, estilo: "sueltas", fondoOpacidad: 0, separacion: 6 }),
      con("proximo", { ...caja(AN - M - 360, M, 360, 116), estilo: "tarjeta", tamano: 28 }),
      ...(cam ? apilar(AN - M - 430, AL - M - altoMarco(430, CAMARA), 430, altoMarco(430, CAMARA), [bCamara()]) : [])
    ];
  }
  // Con sitio a un lado, todo ahí y el juego limpio
  return [...capas, ...columna(M, M, w, LIBRE_AL, { arriba: [...cabezaDe(c, cam), bVidas()], pares: [[bEquipo(w < 340 && !c.abajo ? 2 : 0)], [bMedallas(), bProximo()]] })];
}

// ---------- Dos pantallas, una encima de otra ----------

function apiladas(c, cam) {
  const al1 = redondo(LIBRE_AL * 0.6);
  const an = anchoMarco(al1, c.arriba);
  const al2 = LIBRE_AL - al1 - H;
  const an2 = anchoMarco(al2, c.abajo);
  const lado = (LIBRE_AN - an - H * 2) / 2;
  const x = M + lado + H;
  const y2 = M + al1 + H;
  return [
    ...apilar(M, M, lado, LIBRE_AL, [cam && bCamara(), bVidas(), bProximo(!cam), bCaidos(), bMarcador()]),
    pantalla(caja(x, M, an, al1)),
    segunda(caja(x, y2, an2, al2)),
    ...apilar(x + an2 + H, y2, an - an2 - H, al2, [bMedallas(), bDatos(["tope", "capturados"]), bDatos(["muertos", "victorias"])]),
    ...apilar(x + an + H, M, lado, LIBRE_AL, [bNombre(), bEquipo(2), bLideres()])
  ];
}

// ---------- Verticales (móvil) ----------

const VAN = 1080;
const VAL = 1920;

function verticalJuegoArriba(c, cam) {
  const an = VAN - M * 2;
  const al = altoMarco(an, c.arriba);
  const bloques = [bVidas(), bEquipo(3), (ancho) => {
    const dentro = [bProximo()(ancho / 2), bCaidos()(ancho / 2)];
    return { min: 120, max: 210, peso: 1.6, quitar: 3, hacer: (r) => enFila(r.x, r.y, r.an, r.al, [[1, () => dentro[0]], [1, () => dentro[1]]]) };
  }, bMedallas()];
  const cabeza = [];
  let y = M + al + H;
  if (c.abajo) {
    const w = cam ? an * 0.46 : an * 0.5;
    const h = altoMarco(w, c.abajo);
    cabeza.push(segunda(caja(M, y, w, h)), ...apilar(M + w + H, y, an - w - H, h, cam ? [bCamara(), bVidas()] : [bVidas(), bMedallas(), bProximo()]));
    y += h + H;
    if (cam) bloques.shift();
    else bloques.splice(0, 4, bEquipo(3), bLideres(), bCaidos());
  } else if (cam) bloques.splice(1, 0, bCamara());
  return [pantalla(caja(M, M, an, al)), ...cabeza, ...apilar(M, y, an, VAL - M - y, bloques)];
}

function verticalCamaraArriba(c, cam) {
  const an = VAN - M * 2;
  const capas = cam ? apilar(M, M, an, altoMarco(an, CAMARA), [bCamara()]) : apilar(M, M, an, 210, [bNombre(), bMedallas()]);
  const y = M + (cam ? altoMarco(an, CAMARA) : 210) + H;
  const al = altoMarco(an, c.arriba);
  const resto = y + al + H;
  const queda = VAL - M - resto;
  if (!c.abajo) return [...capas, pantalla(caja(M, y, an, al)), ...apilar(M, resto, an, queda, [(ancho) => ({ ...bEquipo(6)(ancho), min: 150, max: 230 }), bVidas(), bLideres(), cam ? bMedallas() : bCaidos()])];
  const w = Math.min(an * 0.56, anchoMarco(queda, c.abajo));
  const h = altoMarco(w, c.abajo);
  return [
    ...capas, pantalla(caja(M, y, an, al)), segunda(caja(M, resto, w, h)),
    ...apilar(M + w + H, resto, an - w - H, h, [bVidas(), bEquipo(2)]),
    ...(queda - h - H > 60 ? apilar(M, resto + h + H, an, queda - h - H, [cam ? bMedallas() : bLideres(), bCaidos()]) : [])
  ];
}

// ---------- Todos ----------

const APAISADOS = [
  { id: "abajo", nombre: "Equipo abajo", hacer: equipoAbajo },
  { id: "columna", nombre: "Equipo en la columna", hacer: equipoEnColumna },
  { id: "vertical", nombre: "Equipo en vertical", hacer: equipoEnVertical },
  { id: "cabecera", nombre: "Con cabecera", hacer: conCabecera },
  { id: "apiladas", nombre: "Una pantalla sobre otra", hacer: apiladas, dos: true },
  { id: "abajo-espejo", nombre: "Equipo abajo, al otro lado", hacer: (c, cam) => espejo(equipoAbajo(c, cam), AN) },
  { id: "encima", nombre: "Juego a lo grande", hacer: sobreElJuego }
];
const VERTICALES = [
  { id: "v-juego", nombre: "El juego arriba", hacer: verticalJuegoArriba },
  { id: "v-camara", nombre: "La cámara arriba", hacer: verticalCamaraArriba }
];

// Los avisos animados (./avisos.js) van en todos, donde menos molestan: arriba, en el centro de la pantalla del juego
export function sitioDeAviso(capas, alto = 180) {
  const juego = capas.find((capa) => capa.tipo === "pantalla");
  return juego ? { x: juego.x + juego.an / 2, y: juego.y + Math.min(juego.al / 2, alto / 2 + juego.al * 0.07) } : null;
}
function conAvisos(capas) {
  const sitio = sitioDeAviso(capas);
  if (!sitio) return capas;
  const [an, al] = [580, 168];
  return [...capas, con("aviso", { ...caja(sitio.x - an / 2, sitio.y - al / 2, an, al), tamano: 54 })];
}

// Los que hay para una combinación; cada uno, con capas(grosor de los marcos)
export function disenosPara({ consola = "gba", camara = true, vertical = false }) {
  const c = CONSOLAS[consola] || CONSOLAS.gba;
  const [an, al] = vertical ? [VAN, VAL] : [AN, AL];
  const lista = (vertical ? VERTICALES : APAISADOS).filter((diseno) => !diseno.dos || c.abajo);
  return [
    ...lista.map(({ id, nombre, hacer }) => ({
      id, nombre,
      capas(grosor = 14) {
        G = grosor;
        return conAvisos(ordenar([fondo(an, al), ...hacer(c, camara)]));
      }
    })),
    { id: "vacio", nombre: "overlay|Vacío", capas: () => [fondo(an, al)] }
  ];
}

export const BASE = { apaisado: { ancho: AN, alto: AL }, vertical: { ancho: VAN, alto: VAL } };

// A otro tamaño: las capas y lo que va con ellas (letra, bordes, esquinas...), en proporción
const CON_LA_CAPA = { tamano: 6, grosor: 0, radio: 0, separacion: 0, grosorBorde: 0, grosorContorno: 0, grosorContorno2: 0, relieve: 0, imgTrazo: 0 };
export function escalarCapas(capas, ex, ey = ex) {
  if (ex === 1 && ey === 1) return capas;
  const e = Math.min(ex, ey);
  return capas.map((capa) => {
    const nueva = { ...capa, x: redondo(capa.x * ex), y: redondo(capa.y * ey), an: Math.max(8, redondo(capa.an * ex)), al: Math.max(8, redondo(capa.al * ey)) };
    const escalar = (una) => {
      for (const [prop, minimo] of Object.entries(CON_LA_CAPA)) if (una[prop]) una[prop] = Math.max(minimo, redondo(una[prop] * e * 10) / 10);
    };
    if (capa.marco) return nueva; // (un cacho de otra se agranda entero)
    escalar(nueva);
    enLosPropios(nueva, capa, escalar);
    return nueva;
  });
}

// Un diseño ya vestido con su tema y al tamaño del lienzo
export function capasDeDiseno(diseno, { ancho, alto, tema = "basico" }) {
  const base = alto > ancho ? BASE.vertical : BASE.apaisado;
  const { marco = {} } = TEMAS[tema] || {};
  return escalarCapas(aplicarTema(diseno.capas(marco.grosor || 14), tema), ancho / base.ancho, alto / base.alto);
}
