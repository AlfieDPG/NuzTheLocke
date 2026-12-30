// ---------- Blanco 2 / Negro 2 con más generaciones: dónde se consigue lo nuevo ----------
//
// Los objetos nuevos no están en ningún sitio del juego original. Para que la partida no dependa de que salgan por el suelo,
// los vende el segundo dependiente de los Centros Pokémon (el que en el juego vende Poké Balls raras y cartas), junto a lo
// suyo. Se reparten por el orden en que se llega a cada ciudad (TIENDAS). El que vende MT, las MT nuevas. Si las tiendas se
// randomizan, no: cada una vuelve a vender tantos como en el juego y lo nuevo sale al azar con lo demás (randomizarTiendas,
// en ./randomizar.js, y tiendas.suyos, en ./perfiles-gen5.js: si aquí cambian las tiendas, ahí también).
//
// En la ROM: a/2/8/2 tiene un archivo por tienda (sus objetos, u16), y a/2/8/3, cuántos vende cada una (u8; como mucho 45). El
// segundo dependiente de cada Centro abre la que dice su guion (el 2 de la zona: «fijar 0x8000 = tienda - 6»): comprobado en
// todos. El precio es el del objeto (a/0/2/4, u16 en decenas): a lo que el hack no pone precio, el de PRECIOS.

import { leerNarc, crearNarc } from "./rom-nds.js";
import { MEGAS_BOUNDLESS } from "./boundless.js";

const LISTAS = "a/2/8/2";
const CUANTOS = "a/2/8/3";
const OBJETOS = "a/0/2/4";
const MAXIMO = 45;

const rango = (desde, hasta) => Array.from({ length: hasta - desde + 1 }, (_, k) => desde + k);
// Las megapiedras de los Pokémon con estos números nacionales, por orden
const megapiedras = (desde, hasta) => MEGAS_BOUNDLESS.filter(([id]) => id >= desde && id <= hasta).sort(([a], [b]) => a - b).flatMap(([, suyas]) => suyas);

const EVOLUCION = [...rango(731, 741), ...rango(743, 748), 810, 817, 818];
const EQUIPABLES = [742, 803, 813, 814, 815, 816, 819, 820, 821, 822, ...rango(781, 798)]; // y los discos de Silvally
const MENTAS = rango(749, 769);
const ENTRENAMIENTO = [770, 771, 811, 812, 823, 824, ...MENTAS]; // cápsula y parche de habilidad, chapas...
const NECTARES = rango(806, 809);
const DE_FORMAS = [...rango(772, 780), 799, 800, 804, ...NECTARES, ...rango(881, 886)]; // (801, 802 y 805: los mismos, ya usados)
const MT = rango(1024, 1122);

const TIENDAS = new Map([
  [27, EVOLUCION], // Ciudad Engobe
  [30, megapiedras(1, 151)], // Pueblo Ocre
  [28, megapiedras(152, 386)], // Ciudad Hormigón
  [9, megapiedras(387, 721)], // Ciudad Porcelana
  [11, [...megapiedras(722, 1025), 1000]], // Ciudad Fayenza (y la Galette Luminalia)
  [31, EQUIPABLES], // Pueblo Chamota
  [18, ENTRENAMIENTO], // Pueblo Arenisca
  [14, DE_FORMAS], // Ciudad Caolín
  [10, MT.slice(0, 33)], // Ciudad Mayólica
  [12, MT.slice(33, 66)], // Ciudad Loza
  [17, MT.slice(66)] // Pueblo Ladrillo
]);

// En decenas de ₽ (los demás llevan el suyo: el del hack)
const PRECIOS = new Map([
  ...megapiedras(1, 1025).map((id) => [id, 1000]),
  ...DE_FORMAS.map((id) => [id, 1000]), ...NECTARES.map((id) => [id, 30]),
  ...MENTAS.map((id) => [id, 500]),
  [736, 220], [737, 300], [739, 300], [741, 300], [742, 400], [743, 300], [745, 160], [747, 300], [748, 300], [810, 300],
  [770, 3000], [771, 10000], [811, 5000], [812, 30000]
]);

// Lo suyo primero y, detrás, lo nuevo; las cartas, al final
const esCarta = (id) => id >= 137 && id <= 148;

// rom: la de la mezcla (RomNDS)
export function venderLoNuevo(rom) {
  const [listas, cuantos, objetos] = [LISTAS, CUANTOS, OBJETOS].map((ruta) => leerNarc(rom.archivo(ruta)));
  for (const [tienda, nuevos] of TIENDAS) {
    const lista = listas.archivos[tienda];
    const suyos = Array.from({ length: lista.length >> 1 }, (_, k) => lista[k * 2] | (lista[k * 2 + 1] << 8));
    const todos = [...suyos.filter((id) => !esCarta(id)), ...nuevos, ...suyos.filter(esCarta)];
    if (todos.length > MAXIMO) throw new Error(`La tienda ${tienda} no puede vender ${todos.length} objetos.`);
    listas.archivos[tienda] = new Uint8Array(todos.flatMap((id) => [id & 0xff, id >> 8]));
    cuantos.archivos[0][tienda] = todos.length;
  }
  for (const [id, precio] of PRECIOS) objetos.archivos[id].set([precio & 0xff, precio >> 8]);
  rom.cambiar(LISTAS, crearNarc(listas));
  rom.cambiar(CUANTOS, crearNarc(cuantos));
  rom.cambiar(OBJETOS, crearNarc(objetos));
}
