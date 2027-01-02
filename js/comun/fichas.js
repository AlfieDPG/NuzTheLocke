// ---------- Pokédólares ----------
//
// Los puntos de la web. Se ganan con los logros (según su nivel), con los retos del día de
// «Juegos» y terminando lockes (PREMIOS_LOCKE), y se gastan en la Tienda en cosas que solo se ven: fondos para la tarjeta, marcos
// para la foto y títulos. Nada que cambie los lockes.
//
// El saldo no se guarda: se calcula.
//   saldo = Pokédólares de tus logros + perfil.juegos.ganadas + los de tus lockes terminados
//           (perfil.premiosLockes) y los de la semana (perfil.semanas) + los regalos (regalos.js)
//           − lo pagado (perfil.compras)
//           − lo gastado en huevos + lo devuelto por repetidos (perfil.huevos, ver coleccion.js)
//           ± lo apostado en los combates (perfil.apuestas: { idLucha: -n apostado, 0 devuelto, +n ganado },
//             ver js/comun/luchas.js)
// Así cada logro da sus Pokédólares (también los conseguidos antes de que hubiera Pokédólares) sin
// apuntar nada más.
//
//   perfiles/{uid}.juegos   { ganadas, racha, dia, ultima, semana, semanales }: lo ganado
//                           jugando, los días seguidos, el último día jugado, la última jugada,
//                           y el lunes de esa semana con lo ganado en ella (la clasificación
//                           entre amigos sale de aquí: los perfiles de los amigos ya se leen)
//   perfiles/{uid}.compras  { idArticulo: Pokédólares pagados }
//   perfiles/{uid}.marco    el marco de la foto que lleva puesto
//   jugadas/{uid}_{juego}_{dia}  { uid, juego, dia, puntos, intentos, acierto, cuando }
//
// Cada reto terminado crea su jugada y sube «ganadas» en el mismo lote. Las reglas
// (firestore.rules, «Juegos») solo dejan una jugada por juego y día, del día de hoy, con
// PUNTOS_MAX como mucho, y que «ganadas» suba justo lo de esa jugada: no se puede repetir un
// reto ni apuntarse Pokédólares de más jugando. Las compras solo las comprueba la web.
//
// El día es el de España (Europe/Madrid) para todo el mundo: el reto cambia a medianoche
// de aquí y es el mismo para todos.

import { EFECTOS_RULETA, DISENOS_RULETA } from "./catalogo-ruleta.js";
import { usuarioActual, baseDeDatos } from "./nube.js";
import { miPerfil, guardarMiPerfil, perfilesDeAmigos } from "./perfiles.js";
import { LOGROS } from "./logros.js";
import { FONDOS_TIENDA, fondoDe, claseFondo, estiloFondo } from "./fondos.js";
import { fichasDeRegalos } from "./regalos.js";
import { tiposEs } from "./tipos.js";
import { t } from "./idioma.js";
import { hoy, azarDelDia, AL_AZAR, elDeHoy } from "./azar.js";

export { hoy, azarDelDia };

// Cada logro se consigue una sola vez: dan bastante (2026-12-17, pedido; antes 10, 25, 50 y 100). Como el saldo se
// calcula, también suben los de quien ya los tenía.
export const FICHAS_POR_NIVEL = { bronce: 50, plata: 150, oro: 400, platino: 1000 };

// Lo más que puede dar un reto (el mejor resultado y la racha más larga). Las reglas lo miran
// (firestore.rules, «puntos <= 160»): si se sube, hay que cambiarlo allí y publicarlas.
// (2026-11-06: todo al doble que antes, que era 70 con racha de 2 por día hasta 20.)
export const PUNTOS_MAX = 160;
// Lo que da cada reto, por 1,5 (2026-12-10: «que den un poco más»). Sin pasar de PUNTOS_MAX, así que las
// reglas no cambian
export const PREMIO_POR = 1.5;
export const BONO_POR_DIA = 4;
export const BONO_MAX = 40;

// ---------- Días ----------

function diaAntes(dia, cuantos = 1) {
  const fecha = new Date(`${dia}T12:00:00Z`);
  fecha.setUTCDate(fecha.getUTCDate() - cuantos);
  return fecha.toISOString().slice(0, 10);
}

// El lunes de la semana de ese día (la clasificación va de lunes a domingo)
export function lunesDe(dia) {
  const semana = new Date(`${dia}T12:00:00Z`).getUTCDay(); // 0 domingo ... 6 sábado
  return diaAntes(dia, (semana + 6) % 7);
}

// Los Pokédólares ganados jugando esta semana (0 si lo último que jugó es de otra semana)
export function fichasDeLaSemana(perfil) {
  const juegos = (perfil && perfil.juegos) || {};
  return juegos.semana === lunesDe(hoy()) ? Number(juegos.semanales) || 0 : 0;
}

// La racha que llevas: los días seguidos con algún reto jugado, contando hoy o ayer (si hoy
// aún no has jugado, no se ha roto)
export function rachaDe(perfil) {
  const juegos = (perfil && perfil.juegos) || {};
  const dia = hoy();
  return juegos.dia === dia || juegos.dia === diaAntes(dia) ? Number(juegos.racha) || 0 : 0;
}

function rachaTrasJugar(juegos, dia) {
  if (juegos.dia === dia) return Math.max(1, Number(juegos.racha) || 1);
  if (juegos.dia === diaAntes(dia)) return (Number(juegos.racha) || 0) + 1;
  return 1;
}

// Lo que suma la racha a cada reto: BONO_POR_DIA por cada día seguido después del primero, hasta BONO_MAX
export function bonoRacha(racha) {
  return Math.min(Math.max(racha - 1, 0) * BONO_POR_DIA, BONO_MAX);
}

// ---------- Saldo ----------

export function fichasDeLogros(perfil) {
  const tengo = (perfil && perfil.logros) || {};
  return LOGROS.reduce((suma, logro) => suma + (tengo[logro.id] ? FICHAS_POR_NIVEL[logro.nivel] || 0 : 0), 0);
}

// Por cada locke de «Lockes» terminado (con al menos dos jugando): el ganador 500, el 2.º 300, el
// 3.º 150 y el resto 50. Si nadie ganó, todos 50. Se apunta el puesto en el perfil
// (premiosLockes, js/comun/perfiles.js) y aquí se convierte: cambiar las cifras vale también
// para los ya apuntados.
export const PREMIOS_LOCKE = { 1: 500, 2: 300, 3: 150, resto: 50 };

export function premioDePuesto(puesto) {
  return PREMIOS_LOCKE[puesto] || PREMIOS_LOCKE.resto;
}

export function fichasDeLockes(perfil) {
  return Object.values((perfil && perfil.premiosLockes) || {}).reduce((suma, puesto) => suma + premioDePuesto(Number(puesto) || 0), 0)
    // Los del locke de la semana, con la cantidad que tuviera cada uno (js/comun/semana.js)
    + Object.values((perfil && perfil.semanas) || {}).reduce((suma, { premio }) => suma + (Number(premio) || 0), 0);
}

export function fichasDeJuegos(perfil) {
  return Number(((perfil && perfil.juegos) || {}).ganadas) || 0;
}

// Solo lo que sigue a la venta: si algo deja de venderse, lo pagado vuelve al saldo. También lo de los títulos que
// pasaron a ser de logros: quien compró alguno lo pierde hasta que consiga su logro (2026-12-17, pedido; ver tieneTitulo)
// y recupera su dinero. Salvo los marcos de tipo lisos: quien los compró se los queda, sin devolución.
export function gastadas(perfil) {
  const aLaVenta = new Set([...ARTICULOS, ...MARCOS.filter((marco) => marco.liso)].map((articulo) => articulo.id));
  return Object.entries((perfil && perfil.compras) || {})
    .filter(([id]) => aLaVenta.has(id))
    .reduce((suma, [, precio]) => suma + (Number(precio) || 0), 0);
}

// Los huevos de «Colección» (js/comun/coleccion.js): lo que se ha ido en ellos y lo que ha
// vuelto por repetidos
export function balanceHuevos(perfil) {
  const huevos = (perfil && perfil.huevos) || {};
  return (Number(huevos.devueltos) || 0) - (Number(huevos.gastados) || 0);
}

// Lo ganado (o perdido, si sale negativo) apostando en los combates
export function fichasDeApuestas(perfil) {
  return Object.values((perfil && perfil.apuestas) || {}).reduce((suma, n) => suma + (Number(n) || 0), 0);
}

export function saldo(perfil) {
  return Math.max(0, fichasDeLogros(perfil) + fichasDeJuegos(perfil) + fichasDeLockes(perfil) + fichasDeRegalos(perfil) - gastadas(perfil) + balanceHuevos(perfil) + fichasDeApuestas(perfil));
}

// ---------- Jugadas ----------

const idJugada = (uid, juego, dia) => `${uid}_${juego}_${dia}`;

// La jugada de hoy de ese juego, si ya la hay (p. ej. jugado en otro dispositivo), o null
export async function jugadaDeHoy(juego) {
  const usuario = usuarioActual();
  const acceso = baseDeDatos();
  if (!usuario || !acceso) return null;
  const { bd, fn } = acceso;
  const documento = await fn.getDoc(fn.doc(bd, "jugadas", idJugada(usuario.uid, juego, hoy())));
  return documento.exists() ? documento.data() : null;
}

// Apunta un reto terminado y suma sus Pokédólares (con el bono de la racha).
// detalle (opcional): lo jugado, en JSON, para ver los resultados en otro dispositivo.
// Devuelve { puntos, bono, racha }, o null sin sesión.
export async function guardarJugada(juego, { puntos, intentos, acierto, detalle }) {
  const usuario = usuarioActual();
  const acceso = baseDeDatos();
  const perfil = miPerfil();
  if (!usuario || !acceso || !perfil) return null;

  const { bd, fn } = acceso;
  const dia = hoy();
  const id = idJugada(usuario.uid, juego, dia);
  const antes = perfil.juegos || {};
  const racha = rachaTrasJugar(antes, dia);
  const base = Math.round(puntos * PREMIO_POR);
  const total = Math.min(base + bonoRacha(racha), PUNTOS_MAX);

  const semana = lunesDe(dia);
  const semanales = (antes.semana === semana ? Number(antes.semanales) || 0 : 0) + total;
  const apuntarla = (conDetalle) => {
    const lote = fn.writeBatch(bd);
    lote.set(fn.doc(bd, "jugadas", id), {
      uid: usuario.uid, juego, dia, puntos: total, intentos, acierto, cuando: fn.serverTimestamp(),
      ...(conDetalle ? { detalle } : {})
    });
    lote.update(fn.doc(bd, "perfiles", usuario.uid), {
      juegos: { ganadas: fichasDeJuegos(perfil) + total, racha, dia, ultima: id, semana, semanales }
    });
    return lote.commit();
  };
  try {
    await apuntarla(Boolean(detalle));
  } catch (error) {
    // Con las reglas de antes (sin «detalle») se rechaza: se apunta sin él, como siempre
    if (!detalle || error.code !== "permission-denied") throw error;
    await apuntarla(false);
  }
  return { puntos: total, bono: Math.max(0, total - base), racha };
}

// Al borrar la cuenta, después de borrar el perfil (las reglas solo dejan borrarlas entonces)
export async function borrarMisJugadas() {
  const usuario = usuarioActual();
  const { bd, fn } = baseDeDatos();
  const instantanea = await fn.getDocs(fn.query(fn.collection(bd, "jugadas"), fn.where("uid", "==", usuario.uid)));
  for (let i = 0; i < instantanea.docs.length; i += 400) {
    const lote = fn.writeBatch(bd);
    for (const documento of instantanea.docs.slice(i, i + 400)) lote.delete(documento.ref);
    await lote.commit();
  }
}

// ---------- Tienda ----------
//
// Los ids NO se cambian: son los que quedan guardados en perfil.compras (por eso algunos
// marcos de tipo tienen el nombre de antes: «marco-hoja» es el de Planta).
// Los fondos están en fondos.js (con los demás fondos); aquí, los marcos y los títulos.
//
// El precio va por lo elaborado que es, no por gustos: lo que es igual de trabajado cuesta
// lo mismo. La Tienda los enseña siempre del más barato al más caro.

// Marcos:
//   · De tipo con dibujo: uno por tipo, cada uno con lo suyo alrededor (burbujas, llamas, una
//     telaraña...) y sin movimiento: css/marcos-dibujo.css, de herramientas/generar-marcos.mjs.
//     Todos al mismo precio.
//   · Los animados (con movimiento), todos al mismo precio, más caro; menos los sencillos, que solo son un efecto alrededor (la
//     aurora), a medio camino.
//   · No se compran (ni salen en la Tienda: solo en «Personalización»): los de tipo lisos (borde y aro del color del tipo con un
//     brillo suave: css/juegos.css, .marco-de-tipo), que vienen con el logro de ese tipo (como su
//     fondo), y los de metal. Los lisos se vendían antes: quien compró alguno lo conserva.
// (2026-12-17, pedido: toda la Tienda, un poco más cara, que los logros dan ahora bastante más; antes 300 y 800)
const PRECIO_MARCO_DIBUJO = 400;
const PRECIO_MARCO_SENCILLO = 700;
const PRECIO_MARCO_ANIMADO = 1100;

const MARCO_DE_TIPO = {
  normal: "marco-normal", fire: "marco-brasa", water: "marco-burbuja", electric: "marco-rayo",
  grass: "marco-hoja", ice: "marco-hielo", fighting: "marco-lucha", poison: "marco-veneno",
  ground: "marco-tierra", flying: "marco-volador", psychic: "marco-psiquico", bug: "marco-bicho",
  rock: "marco-roca", ghost: "marco-sombra", dragon: "marco-dragon", dark: "marco-noche",
  steel: "marco-acero", fairy: "marco-hada"
};

// Los de tipo con dibujo: id marco-tipo-<tipo> y su nombre
const MARCO_DIBUJO = {
  normal: "Estrellas", fire: "Hoguera", water: "Gran burbuja", electric: "Voltio", grass: "Flores",
  ice: "Carámbanos", fighting: "Cinta de combate", poison: "Gotas de veneno", ground: "Tierra firme",
  flying: "Entre nubes", psychic: "Tercer ojo", bug: "Oruga", rock: "Pedregal", ghost: "Fantasmita",
  dragon: "Cuernos de dragón", dark: "Luna negra", steel: "Engranaje", fairy: "Alas de mariposa"
};

// Por familias, como todo el catálogo: ver porPrecio
export const MARCOS = [
  ...Object.entries(MARCO_DIBUJO).map(([tipo, nombre]) => ({ id: `marco-tipo-${tipo}`, nombre: t(nombre), tipo, dibujo: true, precio: PRECIO_MARCO_DIBUJO })),
  ...Object.entries(MARCO_DE_TIPO).map(([tipo, id]) => ({ id, nombre: tiposEs[tipo], tipo, liso: true, logro: `t-${tipo}` })),
  // Con dibujo, de ningún tipo: de comer y de adorno
  { id: "marco-huevofrito", nombre: t("Huevo frito"), dibujo: true, precio: PRECIO_MARCO_DIBUJO },
  { id: "marco-girasol", nombre: t("Girasol"), dibujo: true, precio: PRECIO_MARCO_DIBUJO },
  { id: "marco-cactus", nombre: t("Cactus"), dibujo: true, precio: PRECIO_MARCO_DIBUJO },
  { id: "marco-lacito", nombre: t("Lacito"), dibujo: true, precio: PRECIO_MARCO_DIBUJO },
  // Animados. Animales
  { id: "marco-gatito", nombre: t("Gatito"), precio: PRECIO_MARCO_ANIMADO },
  { id: "marco-perrito", nombre: t("Perrito"), precio: PRECIO_MARCO_ANIMADO },
  { id: "marco-panda", nombre: t("Panda"), precio: PRECIO_MARCO_ANIMADO },
  { id: "marco-ranita", nombre: t("Ranita"), precio: PRECIO_MARCO_ANIMADO },
  { id: "marco-panal", nombre: t("Panal"), precio: PRECIO_MARCO_ANIMADO },
  // Criaturas y mar
  { id: "marco-dragonoriental", nombre: t("Dragón enroscado"), precio: PRECIO_MARCO_ANIMADO },
  { id: "marco-kraken", nombre: t("Kraken"), precio: PRECIO_MARCO_ANIMADO },
  { id: "marco-arrecife", nombre: t("Arrecife"), precio: PRECIO_MARCO_ANIMADO },
  { id: "marco-koi", nombre: t("Carpas koi"), precio: PRECIO_MARCO_ANIMADO },
  { id: "marco-ojodebuey", nombre: t("Ojo de buey"), precio: PRECIO_MARCO_ANIMADO },
  // Plantas
  { id: "marco-sakura", nombre: t("Sakura"), precio: PRECIO_MARCO_ANIMADO },
  // El tiempo
  { id: "marco-arcoiris", nombre: t("Arcoíris"), precio: PRECIO_MARCO_ANIMADO },
  { id: "marco-chispazo", nombre: t("Chispazo"), precio: PRECIO_MARCO_ANIMADO },
  { id: "marco-heliolisk", nombre: t("Heliolisk"), precio: PRECIO_MARCO_ANIMADO },
  // Fuego y hielo
  { id: "marco-llamarada", nombre: t("Llamarada"), precio: PRECIO_MARCO_ANIMADO },
  { id: "marco-escarcha", nombre: t("Escarcha"), precio: PRECIO_MARCO_ANIMADO },
  // Espacio
  { id: "marco-estelar", nombre: t("Estelar"), precio: PRECIO_MARCO_ANIMADO },
  { id: "marco-orbita", nombre: t("Órbita"), precio: PRECIO_MARCO_ANIMADO },
  // («marco-noche» es el liso de Siniestro, arriba: con ese id repetido no se podía comprar, 2026-12-23)
  { id: "marco-nocheestrellada", nombre: t("Noche estrellada"), precio: PRECIO_MARCO_ANIMADO },
  { id: "marco-aurora", nombre: t("Aurora boreal"), precio: PRECIO_MARCO_SENCILLO },
  // Magia
  { id: "marco-aura", nombre: t("Aura"), precio: PRECIO_MARCO_ANIMADO },
  { id: "marco-arcano", nombre: t("Arcano"), precio: PRECIO_MARCO_ANIMADO },
  { id: "marco-espectro", nombre: t("Espectro"), precio: PRECIO_MARCO_ANIMADO },
  { id: "marco-celestial", nombre: t("Celestial"), precio: PRECIO_MARCO_ANIMADO },
  { id: "marco-demoniaco", nombre: t("Demoníaco"), precio: PRECIO_MARCO_ANIMADO },
  // De todo
  { id: "marco-latido", nombre: t("Latido"), precio: PRECIO_MARCO_ANIMADO },
  { id: "marco-atrapado", nombre: t("¡Atrapado!"), precio: PRECIO_MARCO_ANIMADO },
  { id: "marco-ditto", nombre: t("Ditto"), precio: PRECIO_MARCO_ANIMADO },
  { id: "marco-vinilo", nombre: t("Vinilo"), precio: PRECIO_MARCO_ANIMADO },
  { id: "marco-auriculares", nombre: t("Auriculares"), precio: PRECIO_MARCO_ANIMADO },
  // Fiestas
  { id: "marco-calabaza", nombre: t("Calabaza"), precio: PRECIO_MARCO_ANIMADO },
  { id: "marco-boladenieve", nombre: t("Bola de nieve"), precio: PRECIO_MARCO_ANIMADO },
  // Los de metal no se compran: vienen con los mismos logros que los fondos de metal
  // (25 logros, 75, 150 y todos: ver LOGROS_PARA_BRONCE, LOGROS_PARA_PLATA y LOGROS_PARA_ORO en logros.js)
  { id: "marco-bronce", nombre: t("Bronce"), logro: "m-25" },
  { id: "marco-plata", nombre: t("Plata"), logro: "m-30" },
  { id: "marco-dorado", nombre: t("Oro"), logro: "m-60" },
  { id: "marco-platino", nombre: t("Platino"), logro: "m-todos" }
];

// Títulos: cada uno es una plaquita con su propio diseño (css/juegos.css, .titulo-<id>). El
// precio, por lo trabajado que está: sencillos (un color), detallados (degradados o dibujo),
// animados (con movimiento) y con adornos (animados y, además, con dibujos que asoman por fuera
// de la plaquita o con un fondo que se mueve: css/titulos-adornos.css). «nivel» solo da el color de respaldo (el de los
// títulos de logros).
// (2026-12-17, pedido: un poco más caros; antes 100, 250, 550 y 700)
const PRECIO_TITULO = { sencillo: 150, detallado: 350, animado: 750, adornado: 950 };

export const TITULOS = [
  // Por familias, como todo el catálogo: ver porPrecio
  // Sencillos. Entrenadores
  { id: "titulo-alma", nombre: t("Alma de entrenador"), nivel: "plata", acabado: "sencillo" },
  { id: "titulo-estratega", nombre: t("Estratega"), nivel: "plata", acabado: "sencillo" },
  { id: "titulo-pantalon", nombre: t("Fan del pantalón corto"), nivel: "bronce", acabado: "sencillo" },
  { id: "titulo-madrugador", nombre: t("Madrugador"), nivel: "bronce", acabado: "sencillo" },
  // De cómo se juega (2026-12-23)
  { id: "titulo-sinprisa", nombre: t("Sin prisa"), nivel: "bronce", acabado: "sencillo" },
  { id: "titulo-unamas", nombre: t("Una más y lo dejo"), nivel: "bronce", acabado: "sencillo" },
  { id: "titulo-dificil", nombre: t("Modo difícil"), nivel: "plata", acabado: "sencillo" },
  // De los retos
  { id: "titulo-ojo", nombre: t("Ojo de halcón"), nivel: "bronce", acabado: "sencillo" },
  { id: "titulo-detective", nombre: t("Detective Pokémon"), nivel: "bronce", acabado: "sencillo" },
  // Detallados. Entrenadores
  { id: "titulo-guay", nombre: t("Entrenador guay"), nivel: "plata", acabado: "detallado" },
  { id: "titulo-calle", nombre: t("Veterano de Calle Victoria"), nivel: "oro", acabado: "detallado" },
  { id: "titulo-montanero", nombre: t("Alpinista"), nivel: "plata", acabado: "detallado" },
  { id: "titulo-safari", nombre: t("Explorador del Safari"), nivel: "plata", acabado: "detallado" },
  // De los retos
  { id: "titulo-profesor", nombre: t("Profesor en prácticas"), nivel: "plata", acabado: "detallado" },
  { id: "titulo-tipos", nombre: t("Domador de tipos"), nivel: "oro", acabado: "detallado" },
  { id: "titulo-siluetas", nombre: t("Maestro de las siluetas"), nivel: "oro", acabado: "detallado" },
  // De suerte
  { id: "titulo-suerte", nombre: t("Suerte de novato"), nivel: "plata", acabado: "detallado" },
  { id: "titulo-casino", nombre: t("Habitual del Casino"), nivel: "plata", acabado: "detallado" },
  // De aficiones (2026-12-23)
  { id: "titulo-pintura", nombre: t("Alma de artista"), nivel: "plata", acabado: "detallado" },
  { id: "titulo-ritmo", nombre: t("Ritmo en las venas"), nivel: "plata", acabado: "detallado" },
  { id: "titulo-libros", nombre: t("Rata de biblioteca"), nivel: "plata", acabado: "detallado" },
  { id: "titulo-bayas", nombre: t("Cocina de bayas"), nivel: "plata", acabado: "detallado" },
  { id: "titulo-palomitas", nombre: t("Palomitas y partida"), nivel: "plata", acabado: "detallado" },
  { id: "titulo-retro", nombre: t("De la vieja escuela"), nivel: "plata", acabado: "detallado" },
  { id: "titulo-nubes", nombre: t("Con la cabeza en las nubes"), nivel: "plata", acabado: "detallado" },
  { id: "titulo-psyduck", nombre: t("Memoria de Psyduck"), nivel: "plata", acabado: "detallado", asoma: true },
  // Animados
  { id: "titulo-siesta", nombre: t("Siesta de Snorlax"), nivel: "oro", acabado: "animado" },
  { id: "titulo-missingno", nombre: t("MissingNo."), nivel: "platino", acabado: "animado" },
  // (2026-12-23)
  { id: "titulo-noctambulo", nombre: t("Noctámbulo"), nivel: "oro", acabado: "animado" },
  { id: "titulo-corazonhielo", nombre: t("Corazón de hielo"), nivel: "oro", acabado: "animado" },
  { id: "titulo-pareja", nombre: t("Pareja de baile"), nivel: "oro", acabado: "animado" },
  // Con adornos (quien compró alguno de los de antes a 800 lo conserva: se guarda lo que pagó). De suerte, como los de arriba
  { id: "titulo-leyenda", nombre: t("Leyenda del Casino"), nivel: "platino", acabado: "adornado" },
  // Personajes
  { id: "titulo-red", nombre: t("Entrenador legendario"), nivel: "oro", acabado: "adornado" },
  { id: "titulo-goat", nombre: t("GOAT"), nivel: "oro", acabado: "adornado" },
  { id: "titulo-rocket", nombre: t("Agente del Team Rocket"), nivel: "platino", acabado: "adornado" },
  // Pokémon: los de Kanto, los fantasmas y los legendarios (por regiones, y al final los de todos)
  { id: "titulo-charizard", nombre: t("Casi dragón"), nivel: "platino", acabado: "adornado" },
  { id: "titulo-gengar", nombre: t("Sombra risueña"), nivel: "platino", acabado: "adornado" },
  { id: "titulo-mimikyu", nombre: t("Detrás del disfraz"), nivel: "platino", acabado: "adornado" },
  { id: "titulo-mewtwo", nombre: t("Experimento genético"), nivel: "platino", acabado: "adornado" },
  { id: "titulo-hooh", nombre: t("Plumas del arcoíris"), nivel: "platino", acabado: "adornado" },
  { id: "titulo-lugia", nombre: t("Guardián de los mares"), nivel: "platino", acabado: "adornado" },
  { id: "titulo-rayquaza", nombre: t("Señor del cielo"), nivel: "platino", acabado: "adornado" },
  { id: "titulo-temporal", nombre: t("Viajero temporal"), nivel: "platino", acabado: "adornado" },
  { id: "titulo-espacial", nombre: t("Explorador espacial"), nivel: "platino", acabado: "adornado" },
  { id: "titulo-giratina", nombre: t("Rey del Inframundo"), nivel: "platino", acabado: "adornado" },
  { id: "titulo-arceus", nombre: t("Elegido de Arceus"), nivel: "platino", acabado: "adornado" },
  { id: "titulo-mew", nombre: t("Travieso como Mew"), nivel: "platino", acabado: "adornado" },
  { id: "titulo-leyendas", nombre: t("Cazador de leyendas"), nivel: "platino", acabado: "adornado" },
  // Los demás
  { id: "titulo-concurso", nombre: t("Estrella de Concurso"), nivel: "platino", acabado: "adornado" },
  { id: "titulo-almas", nombre: t("Alma gemela"), nivel: "platino", acabado: "adornado" },
  // (2026-12-23)
  { id: "titulo-gratitud", nombre: t("Gratitud de Shaymin"), nivel: "platino", acabado: "adornado" },
  { id: "titulo-polvoestrellas", nombre: t("Polvo de estrellas"), nivel: "platino", acabado: "adornado" },
  { id: "titulo-te", nombre: t("Hora del té"), nivel: "platino", acabado: "adornado" },
  { id: "titulo-vela", nombre: t("A toda vela"), nivel: "platino", acabado: "adornado" },
  // Los de logros (2026-12-16): no se venden, vienen con su logro. Quien compró alguno cuando se vendían ya no lo tiene por
  // eso y se le devuelve lo que pagó (ver gastadas). El logro se llama como su título (2026-12-17, pedido)
  // Los de platino: cada uno lleva el suyo
  { id: "titulo-ash", nombre: t("Maestro Pokémon"), nivel: "platino", acabado: "adornado", logro: "v-ganar-25" },
  { id: "titulo-coleccionista", nombre: t("Gran coleccionista"), nivel: "platino", acabado: "adornado", logro: "c-todas" },
  { id: "titulo-estrellas", nombre: t("Lluvia de estrellas"), nivel: "platino", acabado: "adornado", logro: "c-shiny-50" },
  { id: "titulo-guardian", nombre: t("Guardián de la Pokédex"), nivel: "platino", acabado: "adornado", logro: "x-todos" },
  { id: "titulo-lagrimas", nombre: t("Valle de lágrimas"), nivel: "platino", acabado: "adornado", logro: "c-muertos-100" },
  { id: "titulo-retos", nombre: t("Leyenda de los retos"), nivel: "platino", acabado: "adornado", logro: "j-retos-500" },
  { id: "titulo-todo", nombre: t("Lo tengo todo"), nivel: "platino", acabado: "adornado", logro: "t-todo" },
  { id: "titulo-completista", nombre: t("Completista"), nivel: "platino", acabado: "adornado", logro: "m-todos" },
  // Los de tener la colección entera de una generación: los legendarios del fondo que da el mismo logro
  { id: "titulo-aves", nombre: t("Fuego, hielo y rayo"), nivel: "platino", acabado: "adornado", logro: "c-gen-1" },
  { id: "titulo-alas", nombre: t("Alas de oro y plata"), nivel: "platino", acabado: "adornado", logro: "c-gen-2" },
  { id: "titulo-primigenio", nombre: t("Duelo primigenio"), nivel: "platino", acabado: "adornado", logro: "c-gen-3" },
  { id: "titulo-espaciotiempo", nombre: t("Amo del espacio-tiempo"), nivel: "platino", acabado: "adornado", logro: "c-gen-4" },
  { id: "titulo-ideales", nombre: t("Verdad e ideales"), nivel: "platino", acabado: "adornado", logro: "c-gen-5" },
  { id: "titulo-vida", nombre: t("Vida y destrucción"), nivel: "platino", acabado: "adornado", logro: "c-gen-6" },
  { id: "titulo-eclipse", nombre: t("Eclipse total"), nivel: "platino", acabado: "adornado", logro: "c-gen-7" },
  { id: "titulo-espada", nombre: t("La espada y el escudo"), nivel: "platino", acabado: "adornado", logro: "c-gen-8" },
  { id: "titulo-paradoja", nombre: t("Paradoja viviente"), nivel: "platino", acabado: "adornado", logro: "c-gen-9" },
  // Los otros dos de conseguir logros
  { id: "titulo-oro", nombre: t("Toque de oro"), nivel: "oro", acabado: "adornado", logro: "m-60" },
  { id: "titulo-plata", nombre: t("Brillo de plata"), nivel: "plata", acabado: "adornado", logro: "m-30" },
  { id: "titulo-bronce", nombre: t("Temple de bronce"), nivel: "bronce", acabado: "adornado", logro: "m-25" },
  // Los demás de lockes, partidas y colección
  { id: "titulo-nuzlocke", nombre: t("Maestro Nuzlocke"), nivel: "platino", acabado: "adornado", logro: "v-intocable" },
  { id: "titulo-unps", nombre: t("Vivo con 1 PS"), nivel: "oro", acabado: "adornado", logro: "v-limite" },
  { id: "titulo-ultimo", nombre: t("Último en pie"), nivel: "platino", acabado: "adornado", logro: "v-ganar-cuatro" },
  { id: "titulo-campeon", nombre: t("Campeón de la Liga"), nivel: "oro", acabado: "adornado", logro: "l-campeon" },
  { id: "titulo-trotamundos", nombre: t("Trotamundos"), nivel: "plata", acabado: "adornado", logro: "r-150" },
  { id: "titulo-racha", nombre: t("Racha imparable"), nivel: "oro", acabado: "adornado", logro: "j-racha-30" },
  { id: "titulo-shiny", nombre: t("Shiny Hunter"), nivel: "platino", acabado: "adornado", logro: "c-shiny-10" },
  { id: "titulo-criador", nombre: t("Criador Pokémon"), nivel: "oro", acabado: "adornado", logro: "c-huevos-100" },
  // Uno por región, al pasarse un locke en ella (Alola es el Baddie)
  { id: "titulo-kanto", nombre: t("OG de Kanto"), nivel: "oro", acabado: "adornado", logro: "v-region-kanto" },
  { id: "titulo-johto", nombre: t("Campanero de Johto"), nivel: "oro", acabado: "adornado", logro: "v-region-johto" },
  { id: "titulo-hoenn", nombre: t("Náufrago de Hoenn"), nivel: "platino", acabado: "adornado", logro: "v-region-hoenn" },
  { id: "titulo-sinnoh", nombre: t("Minero de Sinnoh"), nivel: "oro", acabado: "adornado", logro: "v-region-sinnoh" },
  { id: "titulo-teselia", nombre: t("Urbanita de Teselia"), nivel: "platino", acabado: "adornado", logro: "v-region-teselia" },
  { id: "titulo-kalos", nombre: t("Fashionista de Kalos"), nivel: "platino", acabado: "adornado", logro: "v-region-kalos" },
  { id: "titulo-baddie", nombre: t("Baddie de Alola"), nivel: "platino", acabado: "adornado", logro: "v-region-alola" },
  { id: "titulo-galar", nombre: t("Chef de curri de Galar"), nivel: "oro", acabado: "adornado", logro: "v-region-galar" },
  { id: "titulo-paldea", nombre: t("Teracristal de Paldea"), nivel: "platino", acabado: "adornado", logro: "v-region-paldea" },
  // Uno por tipo
  { id: "titulo-normal", nombre: t("Campista"), nivel: "oro", acabado: "adornado", logro: "t-normal" },
  { id: "titulo-fuego", nombre: t("Comefuego"), nivel: "oro", acabado: "adornado", logro: "t-fire" },
  { id: "titulo-pescador", nombre: t("Maestro pescador"), nivel: "oro", acabado: "adornado", logro: "t-water" },
  { id: "titulo-planta", nombre: t("Jardinero"), nivel: "oro", acabado: "adornado", logro: "t-grass" },
  { id: "titulo-electrico", nombre: t("Guitarrista"), nivel: "oro", acabado: "adornado", logro: "t-electric" },
  { id: "titulo-hielo", nombre: t("Esquiador"), nivel: "oro", acabado: "adornado", logro: "t-ice" },
  { id: "titulo-cinturon", nombre: t("Maestro karateka"), nivel: "oro", acabado: "adornado", logro: "t-fighting" },
  { id: "titulo-veneno", nombre: t("Motorista"), nivel: "oro", acabado: "adornado", logro: "t-poison" },
  { id: "titulo-tierra", nombre: t("Ruinamaníaco"), nivel: "oro", acabado: "adornado", logro: "t-ground" },
  { id: "titulo-volador", nombre: t("Ornitólogo"), nivel: "oro", acabado: "adornado", logro: "t-flying" },
  { id: "titulo-psiquico", nombre: t("Mentalista"), nivel: "oro", acabado: "adornado", logro: "t-psychic" },
  { id: "titulo-bichos", nombre: t("Cazabichos"), nivel: "bronce", acabado: "adornado", logro: "t-bug" },
  { id: "titulo-roca", nombre: t("Montañero"), nivel: "oro", acabado: "adornado", logro: "t-rock" },
  { id: "titulo-medium", nombre: t("Médium de Pueblo Lavanda"), nivel: "platino", acabado: "adornado", logro: "t-ghost" },
  { id: "titulo-domadragon", nombre: t("Domadragón"), nivel: "platino", acabado: "adornado", logro: "t-dragon" },
  { id: "titulo-siniestro", nombre: t("Ladrón"), nivel: "oro", acabado: "adornado", logro: "t-dark" },
  { id: "titulo-acero", nombre: t("Obrero"), nivel: "oro", acabado: "adornado", logro: "t-steel" },
  { id: "titulo-hada", nombre: t("Polvo de hadas"), nivel: "oro", acabado: "adornado", logro: "t-fairy" },
  // Eevee y sus evoluciones
  { id: "titulo-caminos", nombre: t("Ocho caminos"), nivel: "platino", acabado: "adornado", logro: "x-eeveelutions" },
  { id: "titulo-sirena", nombre: t("Canto de sirena"), nivel: "platino", acabado: "adornado", logro: "x-vaporeon" },
  { id: "titulo-pelos", nombre: t("Pelos de punta"), nivel: "platino", acabado: "adornado", logro: "x-jolteon" },
  { id: "titulo-bolafuego", nombre: t("Bola de fuego"), nivel: "platino", acabado: "adornado", logro: "x-flareon" },
  { id: "titulo-alba", nombre: t("Luz del alba"), nivel: "platino", acabado: "adornado", logro: "x-espeon" },
  { id: "titulo-luna", nombre: t("Luz de luna"), nivel: "platino", acabado: "adornado", logro: "x-umbreon" },
  { id: "titulo-hojanueva", nombre: t("Hoja nueva"), nivel: "platino", acabado: "adornado", logro: "x-leafeon" },
  { id: "titulo-diamante", nombre: t("Polvo de diamante"), nivel: "platino", acabado: "adornado", logro: "x-glaceon" },
  { id: "titulo-lazo", nombre: t("Lazo eterno"), nivel: "platino", acabado: "adornado", logro: "x-sylveon" }
].map((titulo) => (titulo.logro ? titulo : { ...titulo, precio: PRECIO_TITULO[titulo.acabado] }));

// Las clases con las que se pinta un título (el de un logro o uno de la Tienda), donde salga
export function claseTitulo(titulo) {
  if (!titulo) return "";
  const tienda = titulo.id && titulo.id.startsWith("titulo-");
  // placa-bordada: los de hilo y costura (css/juegos.css, «bordados»)
  // placa-adornada: los que llevan algo que asoma por fuera, y su hueco (css/titulos-adornos.css); «asoma»: un detallado con algo así
  const bordada = tienda && ["sencillo", "detallado", "animado"].includes(titulo.acabado);
  return `nivel-${titulo.nivel} ${tienda ? `placa-tienda ${titulo.id}` : ""} ${bordada ? "placa-bordada" : ""} ${titulo.acabado === "adornado" || titulo.asoma ? "placa-adornada" : ""}`;
}

// Un título: comprado o, los de logro, SOLO con su logro (2026-12-17, pedido: aunque lo compraras cuando se vendían)
export function tieneTitulo(perfil, titulo) {
  return titulo.logro ? Boolean(((perfil && perfil.logros) || {})[titulo.logro]) : loTiene(perfil, titulo.id);
}

// El título que lleva alguien (perfil.titulo), solo si de verdad lo tiene. null si ninguno. (Antes los logros también daban título: quien llevaba uno se queda sin
// título; en su perfil sigue el id del logro, pero ya no vale.)
export function tituloDe(perfil) {
  const id = perfil && perfil.titulo;
  if (!id) return null;
  if (id === AL_AZAR) return elDeHoy(TITULOS.filter((cada) => tieneTitulo(perfil, cada)), `titulo|${perfil.uid}`);
  const suyo = TITULOS.find((cada) => cada.id === id);
  return suyo && tieneTitulo(perfil, suyo) ? suyo : null;
}

// Su plaquita, para ponerla junto a su nombre (Amigos, el foro, la clasificación...). «clase»:
// p. ej. «pequeno», para los sitios con poco hueco. "" si no lleva título.
export function plantillaTituloDe(perfil, clase = "") {
  const titulo = tituloDe(perfil);
  if (!titulo) return "";
  const nombre = String(titulo.nombre).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  return `<span class="perfil-titulo ${claseTitulo(titulo)} ${clase}" style="--letras: ${titulo.nombre.length}" title="${nombre}">${nombre}</span>`;
}

// El nombre en una fila de la lista de amigos (la de verdad y las muestras de la Tienda y de «Editar perfil»), con cómo
// está en un puntito a su derecha: verde, gris o, si juega, rojo (el texto, al pasar el ratón). 2026-12-16, pedido: en una
// línea aparte, el título no tenía sitio. El color del puntito, de la clase de la fila: on, off, vivo. Todo, ya escapado
export const nombreEnFila = (nombre, situacion) =>
  `<span class="amigo-fila-linea" title="${situacion}"><b class="amigo-fila-nombre">${nombre}</b><span class="amigo-punto" role="img" aria-label="${situacion}"></span></span>`;

// El color de cada perfil (perfil.color; se elige en el probador de la Tienda, js/tienda/index.js): el de su
// ficha, sus botones y sus apartados, se abra desde donde se abra. Son los colores de las
// secciones de la web; quien no elige ninguno, el de «Amigos». Gratis, como el «Sobre mí».
export const COLORES_PERFIL = [
  { id: "cereza", nombre: t("Cereza"), rgb: "196, 30, 58" },
  { id: "rojo", nombre: t("Rojo"), rgb: "231, 76, 60" },
  { id: "coral", nombre: t("Coral"), rgb: "255, 127, 100" },
  { id: "salmon", nombre: t("Salmón"), rgb: "250, 160, 140" },
  { id: "melocoton", nombre: t("Melocotón"), rgb: "255, 180, 120" },
  { id: "naranja", nombre: t("Naranja"), rgb: "240, 150, 60" },
  { id: "ocre", nombre: t("Ocre"), rgb: "190, 130, 40" },
  { id: "mostaza", nombre: t("Mostaza"), rgb: "214, 170, 40" },
  { id: "amarillo", nombre: t("Amarillo"), rgb: "241, 196, 15" },
  { id: "oro", nombre: t("Oro"), rgb: "212, 175, 55" },
  { id: "arena", nombre: t("Arena"), rgb: "205, 165, 100" },
  { id: "chocolate", nombre: t("Chocolate"), rgb: "150, 95, 60" },
  { id: "lima", nombre: t("Lima"), rgb: "160, 205, 80" },
  { id: "oliva", nombre: t("Oliva"), rgb: "128, 140, 50" },
  { id: "verde", nombre: t("Verde"), rgb: "76, 182, 92" },
  { id: "bosque", nombre: t("Bosque"), rgb: "40, 110, 60" },
  { id: "esmeralda", nombre: t("Esmeralda"), rgb: "30, 150, 100" },
  { id: "menta", nombre: t("Menta"), rgb: "110, 215, 170" },
  { id: "turquesa", nombre: t("Turquesa"), rgb: "0, 184, 169" },
  { id: "petroleo", nombre: t("Petróleo"), rgb: "20, 120, 135" },
  { id: "agua", nombre: t("Agua"), rgb: "130, 210, 235" },
  { id: "celeste", nombre: t("Celeste"), rgb: "80, 190, 215" },
  { id: "azul", nombre: t("Azul"), rgb: "64, 112, 214" },
  { id: "cobalto", nombre: t("Cobalto"), rgb: "30, 90, 200" },
  { id: "marino", nombre: t("Marino"), rgb: "40, 70, 150" },
  { id: "indigo", nombre: t("Índigo"), rgb: "90, 80, 200" },
  { id: "lavanda", nombre: t("Lavanda"), rgb: "180, 170, 240" },
  { id: "morado", nombre: t("Morado"), rgb: "155, 110, 230" },
  { id: "lila", nombre: t("Lila"), rgb: "196, 128, 214" },
  { id: "fucsia", nombre: t("Fucsia"), rgb: "220, 60, 180" },
  { id: "rosa", nombre: t("Rosa"), rgb: "232, 82, 110" },
  { id: "granate", nombre: t("Granate"), rgb: "186, 62, 102" },
  { id: "ciruela", nombre: t("Ciruela"), rgb: "120, 50, 120" },
  { id: "plata", nombre: t("Plata"), rgb: "170, 175, 185" },
  { id: "pizarra", nombre: t("Pizarra"), rgb: "110, 125, 145" },
  { id: "carbon", nombre: t("Carbón"), rgb: "70, 75, 85" }
];
export const COLOR_PERFIL_DEFECTO = "celeste";

// El que lleva (solo si es uno de la lista); "" si no ha elegido
export function colorElegido(perfil) {
  const id = perfil && perfil.color;
  return COLORES_PERFIL.some((color) => color.id === id) ? id : "";
}

// Sus «R, G, B», para --color-vista
export function rgbDePerfil(perfil) {
  const id = colorElegido(perfil) || COLOR_PERFIL_DEFECTO;
  return COLORES_PERFIL.find((color) => color.id === id).rgb;
}

// El color de alguien en los chats (js/chat.js y el panel de Lockes): la cabecera de su conversación y sus mensajes.
// Vacío si no ha elegido ninguno (entonces, lo de siempre: css/chat.css). La letra, blanca; en los colores claros
// (amarillo, menta, melocotón...) no se leería: oscura y sin sombra. Van como en css/chat.css: al 85 % con negro
export function colorEnChat(perfil) {
  if (!colorElegido(perfil)) return { clase: "", estilo: "" };
  const rgb = rgbDePerfil(perfil);
  const [r, g, b] = rgb.split(",").map((canal) => {
    const parte = (Number(canal) * 0.85) / 255;
    return parte <= 0.04045 ? parte / 12.92 : ((parte + 0.055) / 1.055) ** 2.4;
  });
  const contrasteDelBlanco = 1.05 / (0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05);
  const letra = contrasteDelBlanco < 3 ? " --persona-letra: #22201f; --persona-sombra: none;" : "";
  return { clase: "de-color", estilo: `--persona: ${rgb};${letra}` };
}

// Del más barato al más caro (los que no se compran, al final). Con el mismo precio se quedan en el orden del catálogo, y
// los catálogos van por familias (2026-12-16, pedido): lo que tiene que ver sale junto (los animales, los legendarios,
// las regiones...). Lo nuevo se pone al lado de los suyos, no al final
export function porPrecio(lista) {
  return lista.slice().sort((uno, otro) => (uno.precio || Infinity) - (otro.precio || Infinity));
}

// Lo que se compra (los marcos y títulos de logros, no)
export const ARTICULOS = [...FONDOS_TIENDA, ...MARCOS.filter((marco) => marco.precio), ...TITULOS.filter((titulo) => titulo.precio), ...EFECTOS_RULETA, ...DISENOS_RULETA];

// ---------- Ofertas del día ----------
// Cada día, unos cuantos artículos de cada clase al azar con un DESCUENTO: los mismos para todos (la semilla es
// el día) y cambian a medianoche. Se paga lo de hoy y eso es lo que queda apuntado en «compras». Fondos 4,
// marcos 3, títulos 3 y ruleta 2 (hay pocos): 12, las dos filas del estante.
const OFERTAS_POR_CLASE = [4, 3, 3, 2];
export const DESCUENTO = 0.25;

let ofertasCalculadas = { dia: "", ids: [] };

export function ofertasDeHoy() {
  const dia = hoy();
  if (ofertasCalculadas.dia === dia) return ofertasCalculadas.ids;
  const azar = azarDelDia(`${dia}|tienda`);
  const ids = [];
  const clases = [FONDOS_TIENDA, MARCOS.filter((marco) => marco.precio), TITULOS.filter((titulo) => titulo.precio), [...DISENOS_RULETA, ...EFECTOS_RULETA]];
  for (const [n, clase] of clases.entries()) {
    const quedan = clase.slice();
    for (let i = 0; i < OFERTAS_POR_CLASE[n] && quedan.length; i++) ids.push(quedan.splice(Math.floor(azar() * quedan.length), 1)[0].id);
  }
  ofertasCalculadas = { dia, ids };
  return ids;
}

// Lo que cuesta hoy (con la oferta, redondeado de 5 en 5)
export function precioDeHoy(articulo) {
  if (!articulo || !articulo.precio) return 0;
  return ofertasDeHoy().includes(articulo.id) ? Math.round((articulo.precio * (1 - DESCUENTO)) / 5) * 5 : articulo.precio;
}

export function loTiene(perfil, id) {
  return Boolean(((perfil && perfil.compras) || {})[id]);
}

// El diseño o el efecto que lleva tu ruleta (lista: todos los de ese tipo; id: el guardado con las ruletas). "" si
// ninguno o si no lo tienes
export function deLaRuleta(perfil, lista, id) {
  if (id !== AL_AZAR) return id && loTiene(perfil, id) ? id : "";
  const suyos = lista.filter((cada) => loTiene(perfil, cada.id));
  return suyos.length ? elDeHoy(suyos, `${suyos[0].id.split("-")[0]}|${perfil.uid}`).id : "";
}

// Un marco: comprado o, los de logro, con su logro (los de tipo lisos, también si se compraron antes)
export function tieneMarco(perfil, marco) {
  if (!marco.logro) return loTiene(perfil, marco.id);
  return Boolean(((perfil && perfil.logros) || {})[marco.logro]) || Boolean(marco.liso && loTiene(perfil, marco.id));
}

// El marco que lleva puesto ("" si ninguno o si no lo tiene)
export function marcoDe(perfil) {
  if (perfil && perfil.marco === AL_AZAR) {
    const hoyToca = elDeHoy(MARCOS.filter((cada) => tieneMarco(perfil, cada)), `marco|${perfil.uid}`);
    return hoyToca ? hoyToca.id : "";
  }
  const marco = MARCOS.find((cada) => cada.id === (perfil && perfil.marco));
  return marco && tieneMarco(perfil, marco) ? marco.id : "";
}

export function claseMarco(id) {
  if (!id) return "";
  const marco = MARCOS.find((cada) => cada.id === id);
  if (marco && marco.dibujo) return `con-marco marco-dibujo ${id}`;
  return marco && marco.liso ? `con-marco marco-de-tipo ${id}` : `con-marco ${id}`;
}

// El marco y el fondo de alguien sabiendo solo su uid (foros, lockes, cementerio, chat...):
// salen de los perfiles que la web ya tiene (el tuyo y los de tus amigos, al día) o de los que
// se han leído en otro sitio y se han apuntado con apuntarMarco (los autores del foro). Si no
// se sabe, sin marco ni fondo.
const perfilesDeOtros = new Map(); // uid -> perfil

export function apuntarMarco(perfil) {
  if (perfil && perfil.uid) perfilesDeOtros.set(perfil.uid, perfil);
}

function perfilConocido(uid) {
  const usuario = usuarioActual();
  if (usuario && uid === usuario.uid) return miPerfil();
  return perfilesDeAmigos().get(uid) || perfilesDeOtros.get(uid) || null;
}

export function colorEnChatDe(uid) {
  return colorEnChat(perfilConocido(uid));
}

export function claseMarcoDe(uid) {
  const perfil = perfilConocido(uid);
  return claseMarco(perfil ? marcoDe(perfil) : "");
}

// Su fondo (el de su tarjeta de «Amigos»), para ponerlo en un trozo de otra cosa: la cabecera
// de su ficha en un locke, la ficha del foro, el cara a cara de «Amigos»... Devuelve la clase
// (con «lleva-fondo», que es la que dibuja: css/amigos.css y css/juegos.css) y el estilo.
export function fondoVisual(perfil) {
  const id = perfil ? fondoDe(perfil) : "";
  return id ? { clase: `lleva-fondo ${claseFondo(id)}`, estilo: estiloFondo(id) } : { clase: "", estilo: "" };
}

export function fondoVisualDe(uid) {
  return fondoVisual(perfilConocido(uid));
}

// Su título (la plaquita de plantillaTituloDe), sabiendo solo su uid: en las fichas de un locke
export function plantillaTituloDeUid(uid, clase = "") {
  return plantillaTituloDe(perfilConocido(uid), clase);
}

// Compra un artículo si llegan los Pokédólares. Devuelve "" si ha ido bien, o por qué no.
export async function comprar(id) {
  const perfil = miPerfil();
  const articulo = ARTICULOS.find((cada) => cada.id === id);
  if (!perfil || !articulo) return t("Inicia sesión para usar la Tienda.");
  if (loTiene(perfil, id)) return "";
  const precio = precioDeHoy(articulo);
  if (saldo(perfil) < precio) return t("No tienes Pokédólares suficientes.");
  await guardarMiPerfil({ [`compras.${id}`]: precio });
  return "";
}

// El carrito del probador: compra lo que no tengas de «ids» y, en la misma escritura, te pone «ponerse»
// ({ fondo, marco, titulo }). Devuelve "" si ha ido bien, o por qué no.
export async function comprarYPoner(ids, ponerse = {}) {
  const perfil = miPerfil();
  if (!perfil) return t("Inicia sesión para usar la Tienda.");
  const cambios = {};
  let total = 0;
  for (const id of ids) {
    const articulo = ARTICULOS.find((cada) => cada.id === id);
    if (!articulo || loTiene(perfil, id)) continue;
    const precio = precioDeHoy(articulo);
    total += precio;
    cambios[`compras.${id}`] = precio;
  }
  if (saldo(perfil) < total) return t("No tienes Pokédólares suficientes.");
  Object.assign(cambios, ponerse);
  if (Object.keys(cambios).length) await guardarMiPerfil(cambios);
  return "";
}
