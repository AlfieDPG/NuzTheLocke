// ---------- Torres, torneos y demás combates que van aparte ----------
//
// Los rivales que no están en la lista de entrenadores de la aventura: los del Metro Batalla, el Pokémon World Tournament,
// la Torre Batalla, la Mansión Batalla, el Árbol de Combate... De la 4.ª a la 7.ª generación son iguales: un paquete de fichas
// de 16 bytes, una por Pokémon, y otro con los entrenadores, cada uno con los números de las fichas de las que saca su equipo.
//
//   ficha:       u16 especie · u16 ×4 ataques · u8 puntos de esfuerzo · u8 naturaleza · u16 objeto · u16 forma
//   entrenador:  u16 clase · u16 cuántas · u16 × cuántas
//
// Cada motor los deja en datos.instalaciones (una lista de grupos) y randomizar.js los cambia (randomizarInstalaciones):
//   { nombre, nivel, pokemon: [{ especie, forma, ataques, objeto, ... }], equipos: [[qué Pokémon, ...]] }
// equipos: los que pueden salir juntos. El juego los sortea hasta que no se repite ninguno: si en una lista corta quedaran
// pocos distintos, no acabaría nunca.

import { leerNarc, crearNarc } from "./rom-nds.js";

const u16 = (b, i) => b[i] | (b[i + 1] << 8);
function poner16(b, i, v) {
  b[i] = v & 0xff;
  b[i + 1] = (v >> 8) & 0xff;
}

const TAM_FICHA = 16;
const NATURALEZAS = 25;
const ULTIMO_OBJETO = 1200; // (de sobra hasta la 7.ª generación: solo para reconocer las fichas)
const ULTIMA_FORMA = 40;
const MINIMO_FICHAS = 50;
const NIVEL = 50; // al que se combate en casi todas

const ataquesDe = (a) => [2, 4, 6, 8].map((i) => u16(a, i));

// ---------- Reconocerlos ----------

// ¿Es un paquete de fichas? Todas de 16 bytes y (casi) todas las que no están vacías, con lo que tiene que haber
export function sonFichas(archivos, { especieValida, ultimoAtaque }) {
  if (archivos.length < MINIMO_FICHAS || archivos.some((a) => a.length !== TAM_FICHA)) return false;
  const llenas = archivos.filter((a) => u16(a, 0));
  if (llenas.length < MINIMO_FICHAS) return false;
  const bien = (a) => {
    const ataques = ataquesDe(a);
    return especieValida(u16(a, 0)) && ataques[0] && ataques.every((id) => id <= ultimoAtaque) &&
      a[11] < NATURALEZAS && u16(a, 12) <= ULTIMO_OBJETO && u16(a, 14) <= ULTIMA_FORMA;
  };
  return llenas.filter(bien).length >= llenas.length * 0.97;
}

// ¿Es un paquete de entrenadores? (los archivos van alineados: pueden traer dos bytes de más; y alguno, estar vacío)
export function sonEntrenadores(archivos) {
  const sobra = (a) => a.length - 4 - u16(a, 2) * 2;
  return archivos.length > 1 && archivos.every((a) => a.length >= 4 && sobra(a) >= 0 && sobra(a) <= 2) &&
    archivos.filter((a) => u16(a, 2)).length >= archivos.length * 0.8;
}

const equipoDe = (a) => Array.from({ length: u16(a, 2) }, (_, k) => u16(a, 4 + k * 2));

// ---------- Leer y escribir un grupo ----------

// fichas: los archivos del paquete; entrenadores: los de los suyos (varios paquetes, si los comparten).
// Los números de especie del juego, pasados a los de la web (y al revés al escribir)
export function leerGrupo(nombre, fichas, entrenadores, delJuego = (id) => id) {
  return {
    nombre, nivel: NIVEL, fichas,
    pokemon: fichas.map((a) => ({ especie: delJuego(u16(a, 0)) || 0, forma: u16(a, 14), ataques: ataquesDe(a), objeto: u16(a, 12) })),
    equipos: entrenadores.flat().map(equipoDe).filter((equipo) => equipo.length && equipo.every((i) => i < fichas.length))
  };
}

// Las fichas que cambian: { número: bytes }
export function fichasNuevas(grupo, alJuego = (id) => id) {
  const nuevas = {};
  grupo.pokemon.forEach((p, i) => {
    if (!p.cambiado) return;
    const a = grupo.fichas[i].slice();
    if (p.especie) poner16(a, 0, alJuego(p.especie));
    p.ataques.forEach((id, k) => poner16(a, 2 + k * 2, id));
    poner16(a, 12, p.objeto);
    poner16(a, 14, p.forma);
    if (a.some((x, k) => x !== grupo.fichas[i][k])) nuevas[i] = a;
  });
  return nuevas;
}

// ---------- En las de DS ----------

// ¿Es un NARC con «basta(cuántos, tamaños)»? Solo mira sus cabeceras: hay cientos
function mirarNarc(rom, id, basta) {
  const [inicio, fin] = rom.sitio(id);
  const b = rom.bytes;
  if (fin - inicio < 0x20 || b[inicio] !== 0x4e || b[inicio + 1] !== 0x41 || b[inicio + 2] !== 0x52 || b[inicio + 3] !== 0x43) return false;
  const u32 = (i) => (b[i] | (b[i + 1] << 8) | (b[i + 2] << 16) | (b[i + 3] << 24)) >>> 0;
  const btaf = inicio + 0x10;
  const cuantos = u16(b, btaf + 8);
  if (btaf + 12 + cuantos * 8 > fin) return false;
  return basta(cuantos, (k) => u32(btaf + 12 + k * 8 + 4) - u32(btaf + 12 + k * 8));
}

const CERCA = 2; // a cuántos archivos de las fichas están sus entrenadores (en unas, antes; en otras, después)

// Todos los grupos de fichas de la ROM, estén donde estén: cada juego (y cada hack) los lleva en un sitio, y buscándolos no
// se queda ninguno fuera. nombres: cómo se llama cada uno, por su ruta
export function instalacionesDS(rom, { especieValida, delJuego, ultimoAtaque, nombres = {} }) {
  const rutas = [...rom.rutas].filter(([, id]) => mirarNarc(rom, id, (cuantos, tam) => cuantos >= MINIMO_FICHAS && tam(0) === TAM_FICHA && tam(cuantos - 1) === TAM_FICHA));
  const entrenadores = new Map();
  const deEntrenadores = (ruta, id) => {
    if (!entrenadores.has(id)) {
      const parece = mirarNarc(rom, id, (cuantos, tam) => cuantos > 1 && tam(0) >= 6 && tam(0) % 2 === 0);
      const archivos = parece ? leerNarc(rom.archivo(ruta)).archivos : [];
      entrenadores.set(id, sonEntrenadores(archivos) ? archivos : null);
    }
    return entrenadores.get(id);
  };
  const grupos = [];
  for (const [ruta, id] of rutas) {
    const narc = leerNarc(rom.archivo(ruta));
    if (!sonFichas(narc.archivos, { especieValida, ultimoAtaque })) continue;
    const suyos = [...rom.rutas].filter(([, otro]) => otro !== id && Math.abs(otro - id) <= CERCA).map(([otra, otro]) => deEntrenadores(otra, otro)).filter(Boolean);
    grupos.push({ ...leerGrupo(nombres[ruta] || "", narc.archivos, suyos, delJuego), ruta, narc });
  }
  return grupos;
}

export function escribirInstalacionesDS(rom, grupos, alJuego) {
  for (const grupo of grupos || []) {
    if (!grupo.narc) continue;
    const nuevas = Object.entries(fichasNuevas(grupo, alJuego));
    if (!nuevas.length) continue;
    for (const [i, a] of nuevas) grupo.narc.archivos[i] = a;
    rom.cambiar(grupo.ruta, crearNarc(grupo.narc));
  }
}

// ---------- Pokéwood (Negro 2 y Blanco 2) ----------
//
// Un archivo por película: cuántos te dejan, 0, cuántos salen contra ti, 0 y 48 bytes por Pokémon: el que se ve, el que es
// (en el atrezo no coinciden: un robot, un OVNI... esos no se tocan), nivel, forma, género, naturaleza, habilidad, objeto y
// ataques. Los ataques se quedan: el guion de cada película va con ellos.
const PELICULAS = "a/2/7/2";
const TAM_ACTOR = 48;
const PELICULAS_MINIMO = 20;

export function leerPeliculas(rom, { especieValida, delJuego }) {
  if (!rom.rutas.has(PELICULAS)) return null;
  const narc = leerNarc(rom.archivo(PELICULAS));
  const bien = (a) => a.length >= 4 + TAM_ACTOR && a[1] === 0 && a[3] === 0 && a.length === 4 + (a[0] + a[2]) * TAM_ACTOR;
  if (narc.archivos.length < PELICULAS_MINIMO || !narc.archivos.every(bien)) return null;
  const grupo = { nombre: "Pokéwood", nivel: NIVEL, pokemon: [], equipos: [], ruta: PELICULAS, peliculas: narc };
  narc.archivos.forEach((a, archivo) => {
    const equipo = [];
    for (let pos = 4; pos < a.length; pos += TAM_ACTOR) {
      const especie = u16(a, pos);
      if (especie !== u16(a, pos + 2) || !especieValida(especie)) continue;
      equipo.push(grupo.pokemon.length);
      grupo.pokemon.push({
        especie: delJuego(especie), forma: u16(a, pos + 6), nivel: u16(a, pos + 4), objeto: u16(a, pos + 14), ataques: [8, 9, 10, 11].map((k) => u16(a, pos + k * 2)),
        fijos: true, archivo, pos
      });
    }
    grupo.equipos.push(equipo);
  });
  return grupo;
}

// generoDe(especie): 0 a 255, como en sus datos (254, siempre hembra; 255, sin género; 0, siempre macho)
export function escribirPeliculas(rom, grupo, { alJuego, generoDe }) {
  if (!grupo || !grupo.pokemon.some((p) => p.cambiado)) return;
  for (const p of grupo.pokemon) {
    if (!p.cambiado) continue;
    const a = grupo.peliculas.archivos[p.archivo];
    poner16(a, p.pos, alJuego(p.especie));
    poner16(a, p.pos + 2, alJuego(p.especie));
    poner16(a, p.pos + 6, 0);
    poner16(a, p.pos + 8, generoPosible(generoDe(p.especie), u16(a, p.pos + 8)));
    poner16(a, p.pos + 12, 0); // la primera habilidad: la segunda puede no tenerla
  }
  rom.cambiar(grupo.ruta, crearNarc(grupo.peliculas));
}

// Uno que esa especie pueda tener (0 macho, 1 hembra, 2 sin género): el que se pide, si puede
export function generoPosible(deLaEspecie, pedido) {
  if (deLaEspecie === 255) return 2;
  if (deLaEspecie === 254) return 1;
  if (deLaEspecie === 0) return 0;
  return pedido === 1 ? 1 : 0;
}
