// Level caps: nivel del Pokémon más alto de cada combate importante (primer combate, no revanchas).
// Fuentes: nuzlockeuniversity.ca (niveles) y WikiDex (nombres en español).
// aprox: true -> nivel sin verificar del todo (se muestra con «≈»).
// seccion: "..." -> el combate sale aparte, al final, bajo ese título (no cuenta para el level cap actual).
//
// Tipos: gimnasio, prueba (las de Alola, en lugar de gimnasios), alto-mando, campeon, historia (rival, jefes...),
// extra (después de la Liga)
//
// Dos marcas más (ver combatesDelJuego, al final):
//   opcional: "kanto" -> solo si se juega esa parte (Kanto en HeartGold / SoulSilver: es elección de cada uno)
//   libre: true       -> gimnasio que se puede hacer en cualquier orden (GS Vitro): su nivel no es suyo, sino el
//                        tope de cuántas medallas llevas (TOPES_LIBRES)
// tramo: "..."        -> título que sale en la lista antes de ese combate (como «Alto Mando»)
// otro: { version, nombre } -> en la otra versión del juego («luna»: Luna y Ultraluna) ese combate es contra otro
// zona: 4             -> niveles que la dificultad del juego suma en ese combate en Reto (en Fácil, los resta)

import { enIngles, idioma } from "../comun/idioma.js";
import { leer, escribir } from "../comun/almacen.js";
import { CLAVE_AJUSTES } from "../comun/claves-ajustes.js";

// Los textos traducidos, solo fuera del español (esto lo carga la web al entrar)
const [{ TEXTOS_EN, TEXTOS_OTROS }, { LUGARES_EN }] = enIngles
  ? await Promise.all([import("./textos-en.js"), import("../rutas/lugares-en.js")])
  : [{}, {}];

// Un nombre, lugar, etiqueta o apartado de un combate en el idioma de la web. Se guarda y se
// compara en español (las marcas, los retratos). Los escritos a mano salen tal cual.
export function textoDeCombate(texto) {
  if (!enIngles || !texto) return texto;
  const otros = TEXTOS_OTROS[idioma];
  if (otros) {
    if (otros[texto]) return otros[texto];
    const gimnasio = /^Gimnasio( \d+)?$/.exec(texto);
    if (gimnasio) return otros.gimnasio + (gimnasio[1] || "");
  }
  return TEXTOS_EN[texto] || LUGARES_EN[texto] || texto;
}

// La etiqueta como se enseña (con las campeonas, «Campeona»)
export function etiquetaDe(c) {
  return textoDeCombate(c.mujer && c.etiqueta === "Campeón" ? "Campeona" : c.etiqueta);
}

// Identifica el combate aunque se añadan otros a la lista más adelante.
// Incluye el lugar porque hay rivales que se repiten (Azul en la Ruta 22, en Ciudad Celeste...).
// Los personalizados llevan su propio id: así se pueden cambiar sin perder la marca. Los de la web, solo si se
// les ha corregido el nombre: su id es la clave de antes (NO cambiarlo: se perderían las marcas ya guardadas).
export function claveCombate(c) {
  return c.id || `${c.etiqueta}|${c.nombre}|${c.lugar || ""}`;
}

const gim = (n, nombre, lugar, nivel) => ({ tipo: "gimnasio", etiqueta: `Gimnasio ${n}`, nombre, lugar, nivel });
const am = (nombre, nivel, extra = {}) => ({ tipo: "alto-mando", etiqueta: "Alto Mando", nombre, nivel, ...extra });
// En Teselia, el de tipo Siniestro es Aza y el de tipo Lucha, Lotto (en inglés, Grimsley y Marshal). Hasta el
// 2027-01-01 salían como «Lotto» y «Marshal»: sus id son las claves de entonces
const aza = (nivel) => am("Aza", nivel, { id: "Alto Mando|Lotto|" });
const lotto = (nivel) => am("Lotto", nivel, { id: "Alto Mando|Marshal|" });
const campeon = (nombre, nivel, extra = {}) => ({ tipo: "campeon", etiqueta: "Campeón", nombre, nivel, ...extra });
// Una campeona: la etiqueta guardada sigue siendo «Campeón» (va en la clave de las marcas), pero se enseña «Campeona»
const campeona = (nombre, nivel, extra = {}) => campeon(nombre, nivel, { mujer: true, ...extra });
const historia = (etiqueta, nombre, nivel, extra = {}) => ({ tipo: "historia", etiqueta, nombre, nivel, ...extra });
// Las pruebas de Alola, con el nombre a secas (pedido el 2026-12-30). Antes salían «Kahuna Mayla» o «Lurantis
// dominante»: su id es la clave de entonces. antes: el nombre que tenía, si además era otro (Kaudan, «Hala»)
const prueba = (etiqueta, nombre, nivel, id) => ({ tipo: "prueba", etiqueta, nombre, nivel, id });
const kahuna = (etiqueta, nombre, nivel, antes = nombre) => prueba(etiqueta, nombre, nivel, `${etiqueta}|Kahuna ${antes}|`);
const dominante = (etiqueta, nombre, nivel, antes = nombre) => prueba(etiqueta, nombre, nivel, `${etiqueta}|${antes} dominante|`);
const extra = (etiqueta, nombre, nivel, lugar) => ({ tipo: "extra", etiqueta, nombre, nivel, lugar });
// El dominante de Liam: Gumshoos en Sol y Ultrasol, Raticate de Alola en Luna y Ultraluna
const deLiam = (nivel) => ({
  ...dominante("Prueba de Liam", "Gumshoos", nivel, "Gumshoos / Raticate"),
  otro: { version: "luna", nombre: "Raticate de Alola" }
});
// Un gimnasio en cualquier orden: su nivel lo pone combatesDelJuego
const libre = (nombre, lugar) => ({ tipo: "gimnasio", etiqueta: "Gimnasio", nombre, lugar, nivel: 0, libre: true });

// Los combates de zonas con esos niveles de dificultad
const enZona = (zona, ...combates) => combates.map((c) => ({ ...c, zona }));

// Los topes de los gimnasios en cualquier orden: el de la 1.ª medalla, la 2.ª... (los de HeartGold / SoulSilver,
// tal cual: Fredo, el 7.º, por debajo de Yasmina)
const TOPES_LIBRES = { vitro: [13, 17, 19, 25, 31, 35, 34, 41] };

// Diamante / Perla (en este orden de gimnasios: Brega y Mananti antes que Fantina)
const COMBATES_DP = [
  gim(1, "Roco", "Ciudad Pirita", 14),
  gim(2, "Gardenia", "Ciudad Vetusta", 22),
  gim(3, "Brega", "Ciudad Rocavelo", 30),
  gim(4, "Mananti", "Ciudad Pradera", 30),
  gim(5, "Fantina", "Ciudad Corazón", 36),
  gim(6, "Acerón", "Ciudad Canal", 39),
  gim(7, "Inverna", "Ciudad Puntaneva", 42),
  gim(8, "Lectro", "Ciudad Marina", 49),
  am("Alecrán", 57), am("Gaia", 59), am("Fausto", 61), am("Delos", 63),
  campeona("Cintia", 66)
];

// ---------- Juegos ----------

const DATOS = [
  {
    id: "frlg",
    combates: [
      gim(1, "Brock", "Ciudad Plateada", 14),
      gim(2, "Misty", "Ciudad Celeste", 21),
      gim(3, "Teniente Surge", "Ciudad Carmín", 24),
      gim(4, "Erika", "Ciudad Azulona", 29),
      gim(5, "Koga", "Ciudad Fucsia", 43),
      gim(6, "Sabrina", "Ciudad Azafrán", 43),
      gim(7, "Blaine", "Isla Canela", 47),
      gim(8, "Giovanni", "Ciudad Verde", 50),
      am("Lorelei", 54), am("Bruno", 56), am("Agatha", 58), am("Lance", 60),
      campeon("Azul", 63)
    ]
  },
  {
    // Pokémon Añil (fangame), dificultad Clásico. Fuente: guianil.pages.dev/combates
    id: "anil",
    combates: [
      gim(1, "Brock", "Ciudad Plateada", 14),
      gim(2, "Misty", "Ciudad Celeste", 23),
      gim(3, "Teniente Surge", "Ciudad Carmín", 30),
      gim(4, "Erika", "Ciudad Azulona", 39),
      gim(5, "Koga y Sachiko", "Ciudad Fucsia", 49),
      gim(6, "Sabrina", "Ciudad Azafrán", 54),
      gim(7, "Blaine", "Isla Canela", 59),
      gim(8, "Urano", "Ciudad Verde", 66),
      am("Lorelei", 70), am("Bruno", 71), am("Agatha", 72), am("Lance", 73),
      campeon("Azul", 75),
      // Líderes de gimnasio de otros juegos que aparecen por Kanto (salen aparte, al final)
      ...[
        historia("Hoenn", "Norman", 12, { lugar: "Museo de Ciudad Plateada" }),
        historia("Hoenn", "Candela", 22, { lugar: "Ruta 21" }),
        historia("Hoenn", "Alana", 27, { lugar: "Ruta 15" }),
        historia("Hoenn", "Erico", 37, { lugar: "Ciudad Azulona" }),
        historia("Hoenn", "Petra", 47, { lugar: "Ciudad Fucsia" }),
        historia("Hoenn", "Marcial", 52, { lugar: "Ciudad Azafrán" }),
        historia("Hoenn", "Plubio", 57, { lugar: "Isla Canela" }),
        historia("Hoenn", "Vito y Leti", 68, { lugar: "Ruta 25 Sur" })
      ].map((c) => ({ ...c, seccion: "Líderes de otras regiones" }))
    ]
  },
  {
    id: "hgss",
    combates: [
      gim(1, "Pegaso", "Ciudad Malva", 13),
      gim(2, "Antón", "Pueblo Azalea", 17),
      gim(3, "Blanca", "Ciudad Trigal", 19),
      gim(4, "Morti", "Ciudad Iris", 25),
      gim(5, "Aníbal", "Ciudad Orquídea", 31),
      gim(6, "Yasmina", "Ciudad Olivo", 35),
      gim(7, "Fredo", "Pueblo Caoba", 34),
      gim(8, "Débora", "Ciudad Endrino", 41),
      am("Mento", 42), am("Koga", 44), am("Bruno", 46), am("Karen", 47),
      campeon("Lance", 50),
      // Kanto, después de la Liga (opcional: cada uno elige si lo juega). Los siete primeros en cualquier
      // orden en el juego; aquí, en el más habitual. Blaine está en las Islas Espuma (el volcán explotó)
      ...[
        { ...gim(9, "Teniente Surge", "Ciudad Carmín", 53), tramo: "Kanto" },
        gim(10, "Sabrina", "Ciudad Azafrán", 55),
        gim(11, "Misty", "Ciudad Celeste", 54),
        gim(12, "Erika", "Ciudad Azulona", 56),
        gim(13, "Sachiko", "Ciudad Fucsia", 50),
        gim(14, "Brock", "Ciudad Plateada", 54),
        gim(15, "Blaine", "Islas Espuma", 59),
        gim(16, "Azul", "Ciudad Verde", 60),
        extra("Monte Plateado", "Rojo", 88, "Monte Plateado")
      ].map((c) => ({ ...c, opcional: "kanto" }))
    ]
  },
  {
    // Pokémon GS Vitro (fangame de PC). Los rivales se ajustan a tu equipo (salen al nivel de la media del tuyo y
    // su as, hasta 2 por encima de tu Pokémon más alto), así que aquí van los topes de HeartGold / SoulSilver
    // por cuántas medallas llevas: los gimnasios se hacen en cualquier orden (TOPES_LIBRES)
    id: "vitro",
    combates: [
      libre("Pegaso", "Ciudad Malva"),
      libre("Antón", "Pueblo Azalea"),
      libre("Blanca", "Ciudad Trigal"),
      libre("Morti", "Ciudad Iris"),
      libre("Aníbal", "Ciudad Orquídea"),
      libre("Yasmina", "Ciudad Olivo"),
      libre("Fredo", "Pueblo Caoba"),
      libre("Débora", "Ciudad Endrino"),
      am("Mento", 42), am("Koga", 44), am("Bruno", 46), am("Karen", 47),
      campeon("Lance", 50)
    ]
  },
  {
    id: "oras",
    combates: [
      gim(1, "Petra", "Ciudad Férrica", 14),
      gim(2, "Marcial", "Pueblo Azuliza", 16),
      gim(3, "Erico", "Ciudad Malvalona", 21),
      gim(4, "Candela", "Pueblo Lavacalda", 28),
      gim(5, "Norman", "Ciudad Petalia", 30),
      gim(6, "Alana", "Ciudad Arborada", 35),
      gim(7, "Vito y Leti", "Ciudad Algaria", 45),
      gim(8, "Plubio", "Arrecípolis", 46),
      am("Sixto", 52), am("Fátima", 53), am("Nívea", 54), am("Dracón", 55),
      campeon("Máximo", 59)
    ]
  },
  // Diamante Brillante / Perla Reluciente tienen los mismos niveles que Diamante / Perla
  { id: "dp", combates: COMBATES_DP },
  { id: "bdsp", combates: COMBATES_DP },
  {
    id: "platino",
    combates: [
      gim(1, "Roco", "Ciudad Pirita", 14),
      gim(2, "Gardenia", "Ciudad Vetusta", 22),
      gim(3, "Fantina", "Ciudad Corazón", 26),
      gim(4, "Brega", "Ciudad Rocavelo", 32),
      gim(5, "Mananti", "Ciudad Pradera", 37),
      gim(6, "Acerón", "Ciudad Canal", 41),
      gim(7, "Inverna", "Ciudad Puntaneva", 44),
      gim(8, "Lectro", "Ciudad Marina", 50),
      am("Alecrán", 53), am("Gaia", 55), am("Fausto", 57), am("Delos", 59),
      campeona("Cintia", 62)
    ]
  },
  {
    id: "bw",
    combates: [
      gim(1, "Millo / Maíz / Zeo", "Ciudad Gres", 14),
      gim(2, "Aloe", "Ciudad Esmalte", 20),
      gim(3, "Camus", "Ciudad Porcelana", 23),
      gim(4, "Camila", "Ciudad Mayólica", 27),
      gim(5, "Yakón", "Ciudad Fayenza", 31),
      gim(6, "Gerania", "Ciudad Loza", 35),
      gim(7, "Junco", "Ciudad Teja", 39),
      gim(8, "Lirio / Iris", "Ciudad Caolín", 43),
      am("Anís", 50), aza(50), am("Catleya", 50), lotto(50),
      historia("Castillo de N", "N", 52),
      historia("Castillo de N", "Ghechis", 54),
      extra("Después de la Liga", "Mirto (Campeón)", 77, "Liga Pokémon")
    ]
  },
  {
    id: "b2w2",
    combates: [
      gim(1, "Cheren", "Ciudad Engobe", 13),
      gim(2, "Hiedra", "Ciudad Hormigón", 18),
      gim(3, "Camus", "Ciudad Porcelana", 24),
      gim(4, "Camila", "Ciudad Mayólica", 30),
      gim(5, "Yakón", "Ciudad Fayenza", 33),
      gim(6, "Gerania", "Ciudad Loza", 39),
      gim(7, "Lirio", "Ciudad Caolín", 48),
      gim(8, "Ciprián", "Ciudad Marga", 51),
      am("Anís", 58), aza(58), am("Catleya", 58), lotto(58),
      campeona("Iris", 59)
    ]
  },
  {
    // Pokémon Boundless Black 2 (ROM hack de Negro 2). Los niveles, de los equipos de su ROM (v1.0.9; el as de cada
    // uno). El tope que pone el juego va por medallas (15, 21, 28, 34, 38, 45, 53, 58 y 74) y no cambia con la
    // dificultad; después de la Liga, ninguno. Johto llega después de la Liga, con sus líderes en el orden de sus
    // niveles, y Rojo en el Monte Plateado. Lo de enZona, de la cabecera de la zona de cada combate (a/0/1/2, los
    // 3 bits altos de +0x22)
    id: "boundless",
    combates: [
      ...enZona(1, gim(1, "Cheren", "Ciudad Engobe", 14), gim(2, "Hiedra", "Ciudad Hormigón", 20)),
      ...enZona(2, gim(3, "Camus", "Ciudad Porcelana", 27), gim(4, "Camila", "Ciudad Mayólica", 33)),
      ...enZona(3, gim(5, "Yakón", "Ciudad Fayenza", 37), gim(6, "Gerania", "Ciudad Loza", 44)),
      ...enZona(4,
        gim(7, "Lirio", "Ciudad Caolín", 53),
        gim(8, "Ciprián", "Ciudad Marga", 57),
        am("Anís", 72), aza(72), am("Catleya", 72), lotto(72),
        campeona("Iris", 74),
        { ...gim(9, "Aníbal", "Ciudad Orquídea", 82), tramo: "Johto" },
        gim(10, "Yasmina", "Ciudad Olivo", 83),
        gim(11, "Morti", "Ciudad Iris", 84),
        gim(12, "Pegaso", "Ciudad Malva", 84),
        gim(13, "Antón", "Pueblo Azalea", 89),
        gim(14, "Blanca", "Ciudad Trigal", 92),
        gim(15, "Fredo", "Pueblo Caoba", 93),
        gim(16, "Débora", "Ciudad Endrino", 93),
        am("Mento", 95), am("Koga", 96), am("Bruno", 97), am("Karen", 98),
        campeon("Lance", 99),
        extra("Monte Plateado", "Rojo", 103, "Monte Plateado"))
    ]
  },
  {
    id: "xy",
    combates: [
      gim(1, "Violeta", "Ciudad Novarte", 12),
      gim(2, "Lino", "Ciudad Relieve", 25),
      gim(3, "Corelia", "Ciudad Yantra", 32),
      gim(4, "Amaro", "Ciudad Témpera", 34),
      gim(5, "Lem", "Ciudad Luminalia", 37),
      gim(6, "Valeria", "Ciudad Romantis", 42),
      gim(7, "Ástrid", "Ciudad Fluxus", 48),
      gim(8, "Édel", "Ciudad Fractal", 59),
      am("Malva", 65), am("Tileo", 65), am("Narciso", 65), am("Drácena", 65),
      campeona("Dianta", 68)
    ]
  },
  // El orden de Alola, repasado el 2026-12-30 con las guías de WikiDex y Serebii. En Poni no es el mismo:
  //   · Sol / Luna: Hela, a la entrada del Cañón de Poni, y al fondo Kommo-o
  //   · Ultrasol / Ultraluna: Kommo-o, la prueba de Rika y, la última, Hela (en la Isla Exeggutor). Entre Kommo-o y Rika
  //     está Ultra Necrozma (nivel 60), que no sale: quitado el 2026-12-30 (pedido)
  // Al cambiarlo, cambiar también «gimnasios» en js/comun/medallas.js
  {
    id: "sm",
    combates: [
      deLiam(12),
      kahuna("Gran prueba (Melemele)", "Kaudan", 15, "Hala"),
      dominante("Prueba de Nereida", "Wishiwashi", 20),
      dominante("Prueba de Kiawe", "Salazzle", 22, "Salazzle / Marowak"),
      dominante("Prueba de Lulú", "Lurantis", 24),
      kahuna("Gran prueba (Akala)", "Mayla", 27),
      dominante("Prueba de Chris", "Vikavolt", 29),
      dominante("Prueba de Zarala", "Mimikyu", 33),
      kahuna("Gran prueba (Ula-Ula)", "Denio", 39),
      kahuna("Gran prueba (Poni)", "Hela", 48),
      dominante("Cañón de Poni", "Kommo-o", 45),
      am("Kaudan", 55, { aprox: true, id: "Alto Mando|Hala|" }), am("Mayla", 55, { aprox: true }),
      am("Zarala", 55, { aprox: true }), am("Kahili", 55, { aprox: true }),
      campeon("Kukui", 58, { aprox: true })
    ]
  },
  {
    id: "usum",
    combates: [
      deLiam(12),
      kahuna("Gran prueba (Melemele)", "Kaudan", 16, "Hala"),
      dominante("Prueba de Nereida", "Araquanid", 20),
      dominante("Prueba de Kiawe", "Marowak", 22),
      dominante("Prueba de Lulú", "Lurantis", 24),
      kahuna("Gran prueba (Akala)", "Mayla", 28),
      dominante("Prueba de Chris", "Togedemaru", 33),
      dominante("Prueba de Zarala", "Mimikyu", 35),
      kahuna("Gran prueba (Ula-Ula)", "Denio", 44),
      dominante("Cañón de Poni", "Kommo-o", 49),
      prueba("Prueba de Rika", "Ribombee", 55, "Prueba de Mina|Ribombee dominante|"),
      kahuna("Gran prueba (Poni)", "Hela", 54),
      // Aquí el primero es Lario, no Kaudan como en Sol / Luna (antes salía «Hala»: de ahí su id)
      am("Lario", 57, { id: "Alto Mando|Hala|" }), am("Mayla", 57), am("Zarala", 57), am("Kahili", 57),
      campeon("Tilo", 60)
    ]
  },
  {
    id: "swsh",
    combates: [
      gim(1, "Percy", "Pueblo Hoyuelo", 20),
      gim(2, "Cathy", "Pueblo Amura", 24),
      gim(3, "Naboru", "Ciudad Pistón", 27),
      gim(4, "Judith / Alistair", "Pueblo Ladera", 36),
      gim(5, "Sally", "Pueblo Plié", 38),
      gim(6, "Morris / Mel", "Pueblo Auriga", 42),
      gim(7, "Nerio", "Pueblo Crampón", 46),
      gim(8, "Roy", "Ciudad Artejo", 48),
      historia("Copa de Campeones", "Roxy", 49),
      historia("Copa de Campeones", "Paul", 49),
      historia("Copa de Campeones", "Berto", 53),
      historia("Copa de Campeones", "Cathy", 53),
      historia("Copa de Campeones", "Judith / Alistair", 54),
      historia("Copa de Campeones", "Roy", 55),
      campeon("Lionel", 65)
    ]
  }
];

// Combates de cada juego por id (el mismo de js/comun/juegos.js), tal cual: las medallas
// (js/comun/medallas.js) van por su posición aquí
export const COMBATES = Object.fromEntries(DATOS.map((j) => [j.id, j.combates]));

// El nombre de ahora de uno apuntado en la actividad de un locke con el de antes («Kahuna Mayla» -> «Mayla»), que
// está en su id. Primero en su juego: «Hala» es Kaudan en Sol / Luna y Lario en Ultrasol / Ultraluna. Y, si cambia con
// la versión, el de la suya (version: la de la partida de quien lo ha vencido, si se sabe)
export function nombreDeAhora(nombre, idJuego, version = "") {
  // (el que se llama así ahora no es uno de antes: «Lotto» era como salía Aza)
  if ((COMBATES[idJuego] || []).some((c) => c.nombre === nombre && !c.otro)) return nombre;
  const combates = [idJuego, "sm", "usum"].flatMap((id) => COMBATES[id] || []);
  const combate = combates.find((c) => (c.id && c.id.split("|")[1] === nombre) || (c.otro && c.nombre === nombre));
  if (!combate) return nombre;
  return esDeLaOtra(combate, version) ? combate.otro.nombre : combate.nombre;
}

// ---------- La versión del juego (Sol o Luna, Ultrasol o Ultraluna) ----------
//
// Hay combates que cambian con ella (otro, arriba). Con la partida vinculada se sabe cuál es; si no, se elige en «Level
// caps» (de serie, la primera). Va con los ajustes, por clave de progreso, como la dificultad.

const esDeLaOtra = (c, version) => Boolean(c.otro && version && version.toLowerCase().includes(c.otro.version));

export function cambiaConLaVersion(idJuego) {
  return (COMBATES[idJuego] || []).some((c) => c.otro);
}

// Si toca la otra versión. version: la de la partida («Ultraluna»), o "" si no se sabe
export function otraVersionDeCaps(idJuego, clave, version = "") {
  if (version) return (COMBATES[idJuego] || []).some((c) => esDeLaOtra(c, version));
  return cambiaConLaVersion(idJuego) && Boolean(((leer(CLAVE_AJUSTES, {}) || {}).otraVersionCaps || {})[clave]);
}

export function cambiarOtraVersionDeCaps(clave, si) {
  const ajustes = leer(CLAVE_AJUSTES, {}) || {};
  escribir(CLAVE_AJUSTES, { ...ajustes, otraVersionCaps: { ...ajustes.otraVersionCaps, [clave]: Boolean(si) } });
}

// Si en «Level caps» sale Kanto en HeartGold / SoulSilver. Va con los ajustes (se guarda en la cuenta); al
// crear un locke de HGSS se pone como se elija en él
export function kantoEnCaps() {
  return Boolean((leer(CLAVE_AJUSTES, {}) || {}).kantoHgss);
}

export function cambiarKantoEnCaps(si) {
  escribir(CLAVE_AJUSTES, { ...(leer(CLAVE_AJUSTES, {}) || {}), kantoHgss: Boolean(si) });
}

// ---------- La dificultad del juego (Boundless Black 2) ----------
//
// En Reto, los Pokémon de los entrenadores suben tantos niveles como diga la zona (zona, arriba); en Fácil, los
// bajan. Con la partida vinculada se pone sola (js/partida/partidas.js); si no, se elige en «Level caps». Va con
// los ajustes (se guarda en la cuenta), por clave de progreso: cada locke del mismo juego, la suya.

export const DIFICULTADES = [["facil", "Fácil"], ["normal", "Normal"], ["reto", "Reto"]];
const SUMA_DIFICULTAD = { facil: -1, normal: 0, reto: 1 };

export function tieneDificultad(idJuego) {
  return (COMBATES[idJuego] || []).some((c) => c.zona);
}

// clave: la de js/comun/lockes.js, claveDeProgreso
export function dificultadDeCaps(clave) {
  const dificultad = ((leer(CLAVE_AJUSTES, {}) || {}).dificultadCaps || {})[clave];
  return dificultad in SUMA_DIFICULTAD ? dificultad : "normal";
}

export function cambiarDificultadDeCaps(clave, dificultad) {
  if (!(dificultad in SUMA_DIFICULTAD) || dificultadDeCaps(clave) === dificultad) return;
  const ajustes = leer(CLAVE_AJUSTES, {}) || {};
  escribir(CLAVE_AJUSTES, { ...ajustes, dificultadCaps: { ...ajustes.dificultadCaps, [clave]: dificultad } });
}

// El nivel de un combate de combatesDelJuego: el del juego por el multiplicador del randomizer (que cambia el equipo)
// y, encima, lo que sume o reste la dificultad (que lo hace el juego al empezar el combate). Entre 1 y 100
export function nivelDeCombate(c, multiplicador = 1) {
  return Math.max(1, Math.min(100, Math.round(c.nivel * multiplicador) + (c.suma || 0)));
}

// Los combates de un juego tal y como cuentan ahora, para saber el próximo y su tope:
//   · sin conKanto, fuera los de Kanto de HeartGold / SoulSilver
//   · los gimnasios en cualquier orden (libre): primero los ya superados, cada uno con el tope de su
//     medalla (el 1.º, 13; el 2.º, 17...), y después los que faltan, todos con el de la siguiente
//     medalla: vayas al que vayas, ese es tu tope
//   · con otra dificultad, «suma»: los niveles que cambia en cada uno (ver nivelDeCombate)
//   · con otraVersion, los que cambian con ella, con el nombre de esa (y en «otro», el de la primera)
// superados: claves (claveCombate) de los combates superados
export function combatesDelJuego(idJuego, superados = new Set(), { conKanto = false, dificultad = "normal", otraVersion = false } = {}) {
  const signo = SUMA_DIFICULTAD[dificultad] || 0;
  const lista = (COMBATES[idJuego] || [])
    .filter((c) => conKanto || c.opcional !== "kanto")
    .map((c) => (signo && c.zona ? { ...c, suma: signo * c.zona } : c))
    .map((c) => (otraVersion && c.otro ? { ...c, nombre: c.otro.nombre, otro: { ...c.otro, nombre: c.nombre } } : c));
  const topes = TOPES_LIBRES[idJuego];
  if (!topes) return lista;
  const libres = lista.filter((c) => c.libre);
  const hechos = libres.filter((c) => superados.has(claveCombate(c)));
  const faltan = libres.filter((c) => !superados.has(claveCombate(c)));
  const tope = (i) => topes[Math.min(i, topes.length - 1)];
  const enOrden = [...hechos.map((c, i) => ({ ...c, nivel: tope(i) })), ...faltan.map((c) => ({ ...c, nivel: tope(hechos.length) }))];
  let i = 0;
  return lista.map((c) => (c.libre ? enOrden[i++] : c));
}