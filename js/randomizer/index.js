// ---------- Sección «Randomizer» ----------
//
// Arriba, la ROM y de dónde vienen las normas (sueltas, guardadas o de un locke). Debajo, a la
// izquierda, «Empezar con» (ajustes de un clic), las pestañas (Pokémon, iniciales, entrenadores...)
// con cuántas cosas cambian en cada una y sus tarjetas (encajadas en columnas, cada una bajo la más
// corta); a la derecha, «Lo que va a cambiar» (el resumen) y los botones de randomizar.
// Todo empieza «sin cambios». Desde un locke («Randomizar mi ROM») las normas son las del locke y no
// se tocan: elegir la ROM y randomizar.
//
// La ROM no sale nunca del navegador: se lee, se randomiza aquí y se descarga. Las de GBA y DS, además, con
// «Jugar»: sin descargar nada, pasa a ser una partida nueva de «Jugar» (js/jugar/partidas.js).
// Con «Más generaciones» (Negro 2 / Blanco 2), antes se le añade lo de las demás (./nuevos.js).
//
//   localStorage «poketeams-randomizer-v1»: { reglas } (las tuyas)
//   localStorage «poketeams-randomizer-semillas-v1»: { idLocke: semilla } (la tuya de cada
//     locke: volver a randomizar da la misma ROM)
//   localStorage «poketeams-randomizer-registro-v1»: si con la ROM se baja el registro (./registro.js)
//
// Las normas también se comparten con un código («Compartir» y «Pegar código»: ./reglas.js, codigoDeNormas).

import { escaparHTML } from "../comun/utilidades.js";
import { icono } from "../comun/iconos.js";
import { deslizarElegidos } from "../comun/deslizadores.js";
import { leer, escribir } from "../comun/almacen.js";
import { sumarContador } from "../comun/contadores.js";
import { lockePorId, misLockes } from "../comun/lockes.js";
import { JUEGOS } from "../comun/juegos.js";
import { datos, cargarDatos } from "../comun/datos.js";
import { preguntar, confirmar, avisar } from "../comun/ventanas.js";
import {
  completarReglas, hayAlgo, misReglas, apuntarHierbaDeMiRom, REGLAS_VACIAS, puedeIrConLosSalvajes, vaConLosSalvajes, CLAVE_MIAS as CLAVE, normasGuardadas, guardarNormas, borrarNormas, codigoDeNormas, normasDeCodigo, DE_LA_MEZCLA
} from "./reglas.js";
import { t, LOCALE, nombre as nombreDe } from "../comun/idioma.js";

// La última especie de cada juego (para elegir las iniciales a mano). Sin ROM ni locke, la del
// más nuevo: al randomizar, la que no exista en el juego sale al azar (randomizar.js)
const ULTIMA_ESPECIE = { frlg: 386, dp: 493, platino: 493, hgss: 493, bw: 649, b2w2: 649, boundless: 1025, xy: 721, oras: 721, sm: 802, usum: 807, bdsp: 493, swsh: 898 };
const ULTIMA_DE_TODAS = Math.max(...Object.values(ULTIMA_ESPECIE));

const CLAVE_SEMILLAS = "poketeams-randomizer-semillas-v1";
const CLAVE_REGISTRO = "poketeams-randomizer-registro-v1";

// Juego de js/comun/juegos.js por las tres primeras letras del código de la ROM (las de GBA: Rojo Fuego y Verde Hoja)
const JUEGO_DE_CODIGO = {
  IRE: "b2w2", IRD: "b2w2", IRB: "bw", IRA: "bw", IMW: "boundless", ADA: "dp", APA: "dp", CPU: "platino", IPK: "hgss", IPG: "hgss",
  BPR: "frlg", BPG: "frlg"
};
const GEN4 = ["dp", "platino", "hgss"];
// Juego de js/comun/juegos.js por el código de producto de un .3ds («CTR-P-EK2A»)
const JUEGO_DE_CODIGO_3DS = { EK: "xy", EC: "oras", BN: "sm", A2: "usum" };
// La generación de cada juego (las actualizaciones de datos son a las siguientes; Boundless Black 2 ya trae las de 9.ª)
const GENERACION_DE = { frlg: 3, dp: 4, platino: 4, hgss: 4, bw: 5, b2w2: 5, boundless: 9, xy: 6, oras: 6, sm: 7, usum: 7, bdsp: 8, swsh: 8 };
// Los de Switch (se elige su carpeta «romfs» y sale un .zip, un mod)
const SWITCH = ["swsh", "bdsp"];
// Lo que no tiene cada juego (no sale en su pestaña): no tienen tutores de ataques Negro y Blanco, Diamante y Perla,
// X e Y, y Sol y Luna
const SIN_PESTANAS = {};
const SIN_APARTADOS = { bw: ["tutores"], dp: ["tutores"], xy: ["tutores"], oras: [], sm: ["tutores"], usum: [], bdsp: ["tutores"] };

const PARECIDA_ALEATORIO = [["no", "Sin cambios"], ["parecida", "Fuerza parecida"], ["cualquiera", "Aleatorio"]];
// A quién: se marcan sueltos, ninguno es nadie
const QUIEN = [["lideres", "Líderes"], ["rivales", "Rivales"], ["normales", "Entrenadores"]];
const COMPAT = [["no", "Sin cambios"], ["aleatoria", "Aleatorio"], ["total", "Todos"]];
const ALEATORIO = [["no", "Sin cambios"], ["azar", "Aleatorio"]];
// Lo que se queda como está aunque se randomicen los salvajes, y por qué (se dice en la «i» de los dos apartados)
const SE_QUEDAN = {
  swsh: "Eternatus, Zacian y Zamazenta se quedan como están: si cambian, el juego se cuelga.",
  bdsp: "Mesprit, Cresselia y el Eevee que regala Bebe se quedan como están: no van con los demás datos del juego, sino dentro del programa.",
  xy: "Los Pokémon del Safari Amistad se quedan como están: no van con los demás salvajes del juego."
};
const SI_NO = [[false, "Sin cambios"], [true, "Aleatorio"]];
// Las mentas (objetos de la 8.ª generación que se añaden al juego): de momento, en Rojo Fuego / Verde Hoja, la 4.ª y la 5.ª generación, X / Y, Rubí Omega / Zafiro Alfa, Sol / Luna y Ultrasol / Ultraluna (en Espada / Escudo y
// Diamante Brillante / Perla Reluciente ya están)
const SIN_MENTAS = [...SWITCH, "boundless"];
// Megapiedras que llevan los entrenadores: solo en X / Y, Rubí Omega / Zafiro Alfa y Boundless Black 2
const SIN_MEGAS = ["frlg", "dp", "platino", "hgss", "bw", "b2w2", "sm", "usum", ...SWITCH];
// Solo Sol, Luna, Ultrasol y Ultraluna tienen tótems
const SIN_TOTEMS = ["frlg", "dp", "platino", "hgss", "bw", "b2w2", "boundless", "xy", "oras", ...SWITCH];
// Los Pokémon de la 6.ª a la 9.ª generación, solo en Negro 2 y Blanco 2
const SIN_NUEVOS = Object.keys(ULTIMA_ESPECIE).filter((j) => j !== "b2w2");
// Las generaciones a las que se puede actualizar (las de después del juego)
const GENERACIONES = (juego) => [
  [0, t("Sin cambios")], ...[5, 6, 7, 8, 9].filter((g) => g > (GENERACION_DE[juego] || 5)).map((g) => [g, t("{n}.ª generación", { n: g })])
];
// Multiplicador de niveles: se guarda lo que suben, en %
const MULTIPLICADOR = { tipo: "barra", min: 0, max: 100, paso: 5, formato: (v) => (v ? `×${(1 + v / 100).toLocaleString(LOCALE, { minimumFractionDigits: 2 })}` : t("Sin cambios")) };

// Las pestañas, y en cada una sus apartados. Cada apartado, sus campos, siempre a la vista: el
// primer valor de cada uno es «sin cambios». tipo: «opciones» (botones), «casilla» (sí o no),
// «lista» (desplegable), «barra» (deslizable) o «iniciales» (las tres, a mano). «hijos»: los que
// dependen de este, colgando debajo; se ven cuando «abre» lo dice. «si»: solo se muestra con
// eso. «ayuda»: lo que explica la «i» de al lado (solo en las que lo necesitan).
const PESTANAS = [
  {
    id: "pokemon", titulo: "Pokémon",
    apartados: [
      {
        id: "nuevos", titulo: "Más generaciones", icono: "mas",
        campos: [
          {
            k: "todo", tipo: "casilla", texto: "Pokémon, ataques, habilidades y objetos de la 6.ª a la 9.ª, con el tipo Hada", resumen: "Pokémon, ataques y habilidades de la 6.ª a la 9.ª", no: SIN_NUEVOS,
            ayuda: "Solo hace falta la ROM de tu juego\n\nAñade a Negro 2 y Blanco 2 los Pokémon de la 6.ª a la 9.ª generación, con sus formas y megaevoluciones, y sus ataques, habilidades y objetos, además del tipo Hada. Salen en lo que randomices, a partes iguales con los de siempre. La historia, los mapas, los entrenadores y los niveles son los de tu juego.\n\n· Megaevoluciones: no hace falta megaaro. Con la megapiedra puesta, el botón sale al elegir ataque.\n· Lo nuevo se compra al segundo dependiente de los Centros Pokémon. Los objetos para evolucionar, en Ciudad Engobe; las megapiedras, en Pueblo Ocre (1.ª generación), Ciudad Hormigón (2.ª y 3.ª), Ciudad Porcelana (4.ª a 6.ª) y Ciudad Fayenza (7.ª a 9.ª). Con «Tiendas especiales aleatorias», sale repartido al azar con todo lo demás.\n· Empieza una partida nueva: una que ya tengas sin esto no sirve.\n· La primera vez se descargan 73 MB.\n\nLo nuevo sale de Pokémon Boundless Black 2, un hack de magickappy hecho con el trabajo de muchos artistas. La web lo descarga de su página y lo prepara aquí, en tu navegador."
          }
        ]
      },
      {
        id: "stats", titulo: "Estadísticas", icono: "actividad",
        campos: [
          { k: "modo", tipo: "opciones", opciones: ALEATORIO, ayuda: "Cada Pokémon conserva la suma total de sus estadísticas base, pero repartida de otra forma entre PS, Ataque, Defensa, etc." },
          { k: "generacion", tipo: "lista", texto: "Actualizar a la generación", opciones: GENERACIONES, no: ["boundless"], ayuda: "Algunos Pokémon cambiaron sus estadísticas base en juegos posteriores. Con esta opción tienen las de la generación que elijas." }
        ]
      },
      {
        id: "tipos", titulo: "Tipos", icono: "etiqueta",
        campos: [
          {
            k: "modo", tipo: "opciones", opciones: ALEATORIO, abre: (r) => r.tipos.modo !== "no",
            hijos: [{ k: "familia", tipo: "casilla", texto: "Se mantienen al evolucionar" }]
          }
        ]
      },
      {
        id: "habilidades", titulo: "Habilidades", icono: "estrella",
        campos: [
          {
            k: "modo", tipo: "opciones", opciones: ALEATORIO, abre: (r) => r.habilidades.modo !== "no",
            hijos: [
              { k: "familia", tipo: "casilla", texto: "Se mantienen al evolucionar" },
              { k: "dos", tipo: "casilla", texto: "Todos los Pokémon tienen dos habilidades" },
              { k: "sinMalas", tipo: "casilla", texto: "Banear habilidades inútiles" }
            ]
          }
        ]
      },
      {
        id: "captura", titulo: "Captura", icono: "pokeball",
        campos: [
          {
            k: "minimo", tipo: "opciones", opciones: [[0, "Sin cambios"], [1, "Más fácil"], [2, "Mucho más fácil"], [3, "Máxima"]],
            ayuda: "Sube el ratio de captura de los Pokémon que lo tienen bajo, para que cueste menos atraparlos:\n\n· Más fácil: como mínimo, 100 (los legendarios, 50).\n· Mucho más fácil: como mínimo, 190 (los legendarios, 95).\n· Máxima: todos con 255, como un Caterpie.\n\nLos que ya eran fáciles de capturar no cambian."
          }
        ]
      },
      {
        id: "evoluciones", titulo: "Evoluciones", icono: "mega",
        campos: [
          { k: "modo", tipo: "opciones", opciones: ALEATORIO, ayuda: "Cada Pokémon evoluciona en otro distinto de fuerza parecida. Ninguna línea evolutiva pasa de tres fases." },
          { k: "dificiles", tipo: "casilla", texto: "Facilitar evoluciones complejas", ayuda: "Los Pokémon que evolucionan de forma difícil en un locke (por intercambio, amistad, sabiendo un ataque, en un lugar concreto…) también evolucionan al llegar a cierto nivel.\n\nLos que evolucionan por intercambio llevando un objeto también lo hacen subiendo de nivel con ese objeto equipado.\n\nLa forma original de evolucionar sigue funcionando, menos la de Leafeon y Glaceon: en vez de junto a su roca, con una piedra." },
          { k: "objetos", tipo: "casilla", texto: "Facilitar evoluciones por objeto", ayuda: "Los Pokémon que evolucionan con una piedra u otro objeto también evolucionan al llegar a cierto nivel, sin necesitar el objeto. El objeto sigue funcionando." },
          { k: "niveles", tipo: "casilla", texto: "Bajar niveles de evolución", ayuda: "Adelanta las evoluciones por nivel que llegan muy tarde. Como máximo:\n\n· Líneas de tres fases: nivel 24 para la primera evolución y 36 para la segunda (45 en los pseudolegendarios).\n· Líneas de dos fases: nivel 30 (36 si el Pokémon es fuerte)." }
        ]
      }
    ]
  },
  {
    id: "ataques", titulo: "Ataques",
    apartados: [
      {
        id: "movimientos", titulo: "Datos de los ataques", icono: "rayo",
        campos: [
          {
            k: "azar", tipo: "opciones", opciones: SI_NO, abre: (r) => r.movimientos.azar,
            ayuda: "Cambia al azar la potencia, la precisión y el tipo de los ataques (lo que marques).\n\n· Potencia: entre 40 y 120, y alguna vez hasta 150. En los de varios golpes, repartida entre ellos.\n· Precisión: la mitad de las veces, 100 %; si no, entre 60 % y 95 %.\n· Tipo: cualquiera de los del juego.\n\nLos de potencia fija o variable, los que nunca fallan y Forcejeo no cambian.",
            hijos: [
              { k: "potencia", tipo: "casilla", texto: "Potencia" },
              { k: "precision", tipo: "casilla", texto: "Precisión" },
              { k: "tipo", tipo: "casilla", texto: "Tipo" }
            ]
          },
          { k: "generacion", tipo: "lista", texto: "Actualizar a la generación", opciones: GENERACIONES, no: ["boundless"], ayuda: "Algunos ataques cambiaron de potencia, precisión, PP o tipo en juegos posteriores. Con esta opción tienen los de la generación que elijas." }
        ]
      },
      {
        id: "ataques", titulo: "Ataques que aprenden", icono: "libro",
        campos: [
          {
            k: "modo", tipo: "opciones", opciones: ALEATORIO, abre: (r) => r.ataques.modo !== "no",
            hijos: [
              { k: "deSuTipo", tipo: "casilla", texto: "Preferiblemente de su tipo" },
              { k: "tipo", tipo: "barra", texto: "Ataques de su tipo", min: 0, max: 100, paso: 5, formato: (v) => `${v} %`, si: (r) => r.ataques.deSuTipo },
              { k: "inicio", tipo: "lista", texto: "Número de ataques asegurados", opciones: [[0, "Sin cambios"], [1, "1"], [2, "2"], [3, "3"], [4, "4"]], ayuda: "Cuántos ataques sabe cada Pokémon como mínimo desde el nivel 1. Si tiene menos, se le añaden los que falten. El resto los sigue aprendiendo en los mismos niveles." },
              { k: "orden", tipo: "casilla", texto: "Ataques más fuertes en niveles más altos" }
            ]
          },
          {
            k: "sinMalos", tipo: "casilla", texto: "Banear ataques malos", si: (r) => r.ataques.modo !== "no" || r.mt.ataques || r.tutores.ataques,
            ayuda: "Los ataques al azar (los que aprenden, los de las MT y los de los tutores) nunca son de los que no sirven en un locke:\n\n· Los que no hacen nada: Salpicadura, Celebración, Teletransporte, Manos Juntas…\n· Los que solo valen en combates dobles: Refuerzo, Señuelo, Polvo Ira, Cede Paso…\n· Los que piden algo que casi nunca pasa: Ronquido, Come Sueños, Escupir, Tragar, Última Baza, Eructo…\n· Los que debilitan al que los usa: Autodestrucción, Explosión, Legado, Deseo Cura, Danza Lunar, Sacrificio. En un locke, eso es perderlo."
          }
        ]
      },
      {
        id: "mt", titulo: "MT", icono: "disco",
        campos: [
          // En Espada y Escudo, qué enseña cada MT va en el programa del juego (no se puede cambiar)
          { k: "ataques", tipo: "opciones", opciones: SI_NO, no: ["swsh"] },
          {
            k: "compat", tipo: "opciones", texto: "Quién las aprende", opciones: COMPAT, abre: (r) => r.mt.compat === "aleatoria",
            ayuda: "Con «Aleatorio», cada Pokémon tiene un 50 % de probabilidades de poder aprender cada MT. Con «Todos», todos pueden aprender todas.\n\nEn Espada y Escudo se aplica también a los DT.",
            hijos: [
              { k: "deSuTipo", tipo: "casilla", texto: "Más fácil si son de su tipo" },
              { k: "tipo", tipo: "barra", texto: "Las de su tipo", min: 50, max: 100, paso: 5, formato: (v) => `${v} %`, si: (r) => r.mt.deSuTipo }
            ]
          },
          { k: "mo", tipo: "casilla", texto: "Todos aprenden las MO", si: (r) => r.mt.compat !== "total", no: [...SWITCH, "sm", "usum"] }
        ]
      },
      {
        id: "tutores", titulo: "Tutores de ataques", icono: "persona",
        campos: [
          { k: "ataques", tipo: "opciones", opciones: SI_NO, no: ["swsh"] },
          {
            k: "compat", tipo: "opciones", texto: "Quién los aprende", opciones: COMPAT, abre: (r) => r.tutores.compat === "aleatoria",
            hijos: [
              { k: "deSuTipo", tipo: "casilla", texto: "Más fácil si son de su tipo" },
              { k: "tipo", tipo: "barra", texto: "Los de su tipo", min: 50, max: 100, paso: 5, formato: (v) => `${v} %`, si: (r) => r.tutores.deSuTipo }
            ]
          }
        ]
      }
    ]
  },
  {
    id: "especiales", titulo: "Iniciales y especiales",
    apartados: [
      {
        id: "iniciales", titulo: "Iniciales", icono: "pokeball",
        campos: [
          {
            k: "modo", tipo: "opciones", opciones: [["no", "Sin cambios"], ["cualquiera", "Aleatorio"], ["dos-evoluciones", "Con dos evoluciones"], ["elegidas", "Elegir"]],
            abre: (r) => r.iniciales.modo !== "no",
            hijos: [
              { k: "elegidas", tipo: "iniciales", texto: "Iniciales", si: (r) => r.iniciales.modo === "elegidas" },
              { k: "rivalInicial", tipo: "casilla", texto: "El rival lleva su inicial", ayuda: "El rival escoge la inicial nueva que tiene ventaja sobre la tuya y la va evolucionando a lo largo del juego, igual que en el original." }
            ]
          }
        ]
      },
      {
        id: "estaticos", titulo: "Estáticos", icono: "corona", seQuedan: SE_QUEDAN,
        ayuda: "Los legendarios y otros Pokémon que encuentras quietos en el mapa, y los que te regalan durante la historia. Si randomizas los salvajes, cambian con ellos; aquí puedes elegir otra cosa para estos.",
        campos: [
          { k: "modo", tipo: "opciones", opciones: PARECIDA_ALEATORIO },
          { k: "totems", tipo: "opciones", texto: "Tótems", opciones: PARECIDA_ALEATORIO, no: SIN_TOTEMS },
          { k: "aliados", tipo: "opciones", texto: "Aliados de los tótems", opciones: PARECIDA_ALEATORIO, no: SIN_TOTEMS },
          { k: "aura", tipo: "opciones", texto: "Aura de los tótems", opciones: ALEATORIO, no: SIN_TOTEMS }
        ]
      },
      {
        id: "intercambios", titulo: "Intercambios", icono: "intercambiar",
        ayuda: "El Pokémon que te dan en cada intercambio de la historia y el que te piden. Si randomizas los salvajes, cambian con ellos; aquí puedes elegir otra cosa para estos.",
        campos: [
          { k: "modo", tipo: "opciones", opciones: PARECIDA_ALEATORIO },
          { k: "objetos", tipo: "casilla", texto: "Objetos de los intercambios aleatorios" },
          { k: "ivs", tipo: "casilla", texto: "IVs de los intercambios aleatorios" }
        ]
      }
    ]
  },
  {
    id: "entrenadores", titulo: "Entrenadores",
    apartados: [
      {
        id: "entrenadores", titulo: "Pokémon de entrenadores", icono: "espadas",
        ayuda: "Los Pokémon de todos los combates contra entrenadores: los de la aventura y también los de las torres, los torneos y demás instalaciones del juego (la Torre Batalla, el Metro Batalla, el Pokémon World Tournament, Pokéwood, la Mansión Batalla, el Árbol de Combate...).",
        campos: [
          {
            k: "modo", tipo: "opciones", opciones: PARECIDA_ALEATORIO, abre: (r) => r.entrenadores.modo !== "no",
            hijos: [
              { k: "sinLegendarios", tipo: "casilla", texto: "Sin legendarios" },
              { k: "lideresTipo", tipo: "casilla", texto: "Líderes y Alto Mando de un tipo", ayuda: "Cada gimnasio (el líder y sus entrenadores), cada miembro del Alto Mando y el campeón usan Pokémon de un único tipo, elegido al azar." },
              {
                k: "megas", tipo: "casilla", texto: "Los que megaevolucionan, por otros que también", no: SIN_MEGAS,
                ayuda: "El Pokémon de un entrenador que lleva su megapiedra (para megaevolucionar en el combate) se cambia por otro que también megaevoluciona, y lleva la suya."
              }
            ]
          },
          { k: "nivel", texto: "Multiplicador de niveles", ...MULTIPLICADOR }
        ]
      },
      {
        id: "entrenadores", titulo: "Más Pokémon y objetos", icono: "mas",
        campos: [
          {
            k: "extras", tipo: "opciones", varias: true, texto: "Pokémon extra para", opciones: QUIEN, abre: (r) => r.entrenadores.extras.length > 0,
            ayuda: "Los entrenadores que elijas llevan más Pokémon, hasta un máximo de seis. El primer combate contra el rival no cambia, porque en ese momento solo tienes un Pokémon.",
            hijos: [{ k: "cuantos", tipo: "opciones", texto: "Cuántos se añaden", opciones: [[1, "1"], [2, "2"], [3, "3"], [4, "4"], [5, "5"]] }]
          },
          { k: "objetos", tipo: "opciones", varias: true, texto: "Añadir objetos a", opciones: QUIEN },
          {
            k: "evolucionados", tipo: "casilla", texto: "Evolucionados del todo", ayuda: "A partir del nivel que elijas, los entrenadores solo usan Pokémon en su última evolución.",
            abre: (r) => r.entrenadores.evolucionados,
            hijos: [{ k: "nivelEvolucionados", tipo: "barra", texto: "Desde el nivel", min: 10, max: 70, paso: 1, formato: (v) => t("Nivel {n}", { n: v }) }]
          }
        ]
      },
      {
        id: "entrenadores", titulo: "Combates", icono: "amigos",
        campos: [
          { k: "dobles", tipo: "casilla", texto: "Todos los combates dobles" },
          { k: "nombres", tipo: "casilla", texto: "Nombres de los entrenadores aleatorios" }
        ]
      }
    ]
  },
  {
    id: "salvajes", titulo: "Salvajes",
    apartados: [
      {
        id: "salvajes", titulo: "Pokémon salvajes", icono: "mapa", seQuedan: SE_QUEDAN,
        ayuda: "Todos los Pokémon que puedes conseguir: los de la hierba, las cuevas, el agua y la pesca, y también los legendarios y demás estáticos, los regalos, los huevos, los errantes, los tótems y los intercambios.\n\nSi quieres otra cosa para los estáticos, los tótems o los intercambios, elígela en «Iniciales y especiales».",
        campos: [
          {
            k: "modo", tipo: "opciones", opciones: PARECIDA_ALEATORIO, abre: (r) => r.salvajes.modo !== "no",
            hijos: [{ k: "sinLegendarios", tipo: "casilla", texto: "Sin legendarios" }]
          },
          { k: "nivel", texto: "Multiplicador de niveles", ...MULTIPLICADOR },
          {
            k: "unico", tipo: "casilla", texto: "Un solo Pokémon por zona en el campo", no: ["frlg", "dp", "platino", "hgss", "bw", "b2w2", "boundless", "xy", "oras", "sm", "usum", "bdsp"],
            ayuda: "En Espada y Escudo los Pokémon salvajes se ven por el campo, así que podrías elegir contra cuál luchar. Con esta opción, todos los que se ven en cada zona son de la misma especie, elegida al azar: te toca la que te toca.\n\nLos que salen de la hierba alta con «!» siguen siendo al azar entre los de la zona."
          },
          {
            k: "variedad", tipo: "casilla", texto: "Más variedad en cada zona",
            ayuda: "Normalmente cada Pokémon de una zona se cambia siempre por el mismo: si en la Ruta 201 solo hay Starly y Bidoof, solo verás dos Pokémon distintos. Con esta opción cada hueco de la hierba, el agua, etc. se sortea por separado, como en el Universal Pokémon Randomizer, y salen muchos más distintos."
          },
          { k: "objetos", tipo: "casilla", texto: "Objetos de los Pokémon salvajes aleatorios" },
          {
            k: "pueblos", tipo: "casilla", texto: "Hierba en los pueblos", no: ["frlg", "boundless", "sm", "usum", ...SWITCH],
            ayuda: "Añade una zona de hierba alta en los pueblos y ciudades que no tienen Pokémon salvajes; los que ya los tienen en el agua se quedan como están. No se ve a simple vista: solo asoman las hojas al pisarla. Cada pueblo tiene sus propios Pokémon, distintos de los de la ruta por la que se llega y con sus mismos niveles."
          }
        ]
      }
    ]
  },
  {
    id: "objetos", titulo: "Objetos",
    apartados: [
      {
        id: "objetos", titulo: "Objetos del suelo", icono: "objeto", ayuda: "Cambia los objetos que encuentras por el camino, también los ocultos. Donde había una MT aparece otra MT, y los objetos clave de la historia no se tocan.",
        campos: [
          { k: "suelo", tipo: "opciones", opciones: SI_NO },
          { k: "sinMalos", tipo: "casilla", texto: "Banear objetos inútiles", ayuda: "Quita los objetos que no sirven durante la aventura (cartas, pañuelos, objetos de colección…). No aparecen en el suelo, en las tiendas ni equipados en los Pokémon." }
        ]
      },
      {
        id: "objetos", titulo: "Tiendas", icono: "caja",
        campos: [
          {
            k: "tiendas", tipo: "casilla", texto: "Tiendas especiales aleatorias", ayuda: "Cambia lo que venden las tiendas especiales (todas menos la Tienda Pokémon normal). Donde se vendía una MT, se vende otra MT.",
            abre: (r) => r.objetos.tiendas,
            hijos: [{ k: "sinNormales", tipo: "casilla", texto: "Sin lo de las tiendas normales" }]
          },
          { k: "piedras", tipo: "casilla", texto: "Siempre hay piedras evolutivas" },
          { k: "caramelos", tipo: "casilla", texto: "Esenciales baratos", ayuda: "Caramelos Raros y Poké Balls a 10 ₽, y los Caramelos Raros, a la venta desde la primera tienda: en un locke se compran a montones." },
          { k: "precios", tipo: "casilla", texto: "Precios equilibrados" }
        ]
      },
      {
        id: "objetos", titulo: "Objetos de otras generaciones", icono: "estrella",
        campos: [
          {
            k: "mentas", tipo: "casilla", texto: "Mentas", no: SIN_MENTAS,
            ayuda: "Añade al juego las 21 mentas de Espada y Escudo: cambian la naturaleza de un Pokémon del equipo (se usan desde la Mochila, como un Caramelo Raro). En Rojo Fuego y Verde Hoja se venden todas en la 5.ª planta del Centro Comercial de Azulona, junto a las vitaminas, a 20.000 ₽ cada una; en Diamante, Perla, Platino, HeartGold, SoulSilver, Negro, Blanco, Negro 2, Blanco 2, X, Y, Rubí Omega, Zafiro Alfa, Sol, Luna, Ultrasol y Ultraluna, cada una aparece una vez por el camino, en el sitio de otro objeto. Si los objetos del suelo son aleatorios, además sale alguna más."
          }
        ]
      }
    ]
  },
  {
    id: "varios", titulo: "Varios",
    apartados: [
      {
        id: "varios", titulo: "Varios", icono: "pokedex",
        campos: [
          { k: "pokedex", tipo: "casilla", texto: "Pokédex Nacional desde el principio", no: [...GEN4, "boundless", "sm", "usum", ...SWITCH] },
          { k: "texto", tipo: "casilla", texto: "Texto instantáneo", no: [...GEN4, ...SWITCH] },
          {
            k: "bolsa", tipo: "casilla", texto: "Bolsa en los combates contra entrenadores", no: Object.keys(ULTIMA_ESPECIE).filter((j) => j !== "boundless"),
            ayuda: "Boundless Black 2 no deja usar la Bolsa en los combates contra entrenadores (ni contra los líderes) si la dificultad no es Fácil. Con esta opción se puede usar siempre, como en los demás juegos."
          }
        ]
      },
      // De Negro 2 / Blanco 2, y solo con «Más generaciones»: son del programa que llega con ellas (./mezcla-gen5.js), el
      // del juego no las tiene. Se guardan con ellas (./reglas.js, «nuevos»)
      {
        id: "nuevos", titulo: "Durante la aventura", icono: "mapa", falta: (r) => !puedenIrNuevos(r),
        campos: [
          { k: "seguidor", tipo: "casilla", texto: "El Pokémon te sigue por el mapa", no: SIN_NUEVOS, si: (r) => puedenIrNuevos(r), ayuda: "El primero de tu equipo va detrás de ti por el mapa, también en las casas y las cuevas. En las escenas de la historia en las que estorbaría se esconde, y vuelve al acabar." },
          { k: "tope", tipo: "casilla", texto: "Level caps por medallas", no: SIN_NUEVOS, si: (r) => puedenIrNuevos(r), ayuda: "Ningún Pokémon puede pasar del nivel del líder del siguiente gimnasio: 13 sin medallas, 18 con una y después 24, 30, 33, 39, 48 y 51. Con las ocho, 59, el de la campeona. En el tope, no gana experiencia y el Caramelo Raro no le hace nada.\n\nSi subes el nivel de los entrenadores, los topes suben igual. Al ganar la Liga se quitan." },
          { k: "recordar", tipo: "casilla", texto: "Recordar ataques desde el menú", no: SIN_NUEVOS, si: (r) => puedenIrNuevos(r), ayuda: "En el menú de cada Pokémon de tu equipo sale «Recordar»: vuelve a aprender, gratis y donde estés, cualquier ataque de los que ha podido aprender subiendo de nivel.\n\nSin esta opción se recuerdan como siempre: con quien lo hace en el juego, a cambio de una Escama Corazón." }
        ]
      }
    ]
  }
];

// Los textos de las pestañas, en el idioma de la web (las listas de opciones compartidas, una vez)
const opcionesTraducidas = new WeakSet();
function traducirConfig(cosa) {
  if (Array.isArray(cosa)) {
    cosa.forEach(traducirConfig);
    return;
  }
  if (!cosa || typeof cosa !== "object") return;
  for (const campo of ["titulo", "texto", "resumen", "ayuda"]) if (typeof cosa[campo] === "string") cosa[campo] = t(cosa[campo]);
  if (Array.isArray(cosa.opciones) && !opcionesTraducidas.has(cosa.opciones)) {
    opcionesTraducidas.add(cosa.opciones);
    for (const opcion of cosa.opciones) if (typeof opcion[1] === "string") opcion[1] = t(opcion[1]);
  }
  for (const hijo of [cosa.apartados, cosa.campos, cosa.hijos]) if (hijo) traducirConfig(hijo);
}
traducirConfig(PESTANAS);

let vista = null;
let mias = null; // reglas que se están editando (tuyas)
let guardada = null; // id de las normas guardadas que se están editando (null: las sueltas)
let idLocke = null; // con normas de un locke
let rom = null; // { archivo (File), juego, nombre, junta: ya lleva lo de las demás generaciones }
let trabajando = false;
let pestana = PESTANAS[0].id;

// ---------- Normas ----------

function reglasActuales() {
  if (idLocke) {
    const locke = lockePorId(idLocke);
    if (locke && locke.randomizer) return completarReglas(locke.randomizer.reglas);
  }
  return mias;
}

// Lo que se cambia se guarda solo: en las normas guardadas que estén elegidas o, si no, en las sueltas
function guardarMias() {
  if (guardada) guardarNormas(null, mias, guardada);
  else escribir(CLAVE, { reglas: mias });
}

// La barra de normas: de dónde vienen las que se ven (las sueltas, unas guardadas o las de un
// locke) y qué se puede hacer con ellas
function plantillaNormas() {
  const guardadas = normasGuardadas();
  const lockes = misLockes().filter((l) => l.randomizer);
  const elegida = idLocke ? `l:${idLocke}` : guardada ? `g:${guardada}` : "";
  const opcion = (valor, texto) => `<option value="${escaparHTML(valor)}" ${valor === elegida ? "selected" : ""}>${escaparHTML(texto)}</option>`;
  return `
    <div class="random-normas">
      <select class="random-normas-elegir" aria-label="${t("Normas")}">
        ${opcion("", t("Sin guardar"))}
        ${guardadas.length ? `<optgroup label="${t("Guardadas")}">${guardadas.map((n) => opcion(`g:${n.id}`, n.nombre)).join("")}</optgroup>` : ""}
        ${lockes.length ? `<optgroup label="${t("De un locke")}">${lockes.map((l) => opcion(`l:${l.id}`, l.nombre)).join("")}</optgroup>` : ""}
      </select>
      ${idLocke
        ? `<button class="random-boton-normas" data-normas="copiar">${t("Copiar a las mías")}</button>`
        : `<button class="random-boton-normas" data-normas="guardar">${guardada ? t("Guardar copia") : t("Guardar")}</button>
           ${guardada ? `<button class="random-boton-normas" data-normas="borrar">${t("Borrar")}</button>` : ""}`}
      <button class="random-boton-normas con-icono" data-normas="compartir" title="${t("Copia un código con estas normas, para que las ponga otra persona")}" ${hayAlgo(reglasActuales()) ? "" : "disabled"}>${icono("enlace")} ${t("Compartir")}</button>
      <button class="random-boton-normas con-icono" data-normas="pegar" title="${t("Pon las normas de un código que te hayan pasado")}">${icono("importar")} ${t("Pegar código")}</button>
    </div>`;
}

// Elegir de dónde vienen las normas
function elegirNormas(valor) {
  idLocke = null;
  guardada = null;
  if (valor.startsWith("l:")) idLocke = valor.slice(2);
  else if (valor.startsWith("g:")) {
    const n = normasGuardadas().find((x) => x.id === valor.slice(2));
    if (n) {
      guardada = n.id;
      mias = completarReglas(n.reglas);
    }
  } else mias = misReglas() || completarReglas();
  if (rom) revisarRom();
  else pintar();
}

async function accionNormas(que) {
  if (que === "guardar") {
    const nombre = await preguntar(t("Nombre para estas normas:"), "");
    if (!nombre || !nombre.trim()) return;
    guardada = guardarNormas(nombre.trim().slice(0, 40), mias);
    pintar();
  } else if (que === "borrar") {
    const n = normasGuardadas().find((x) => x.id === guardada);
    if (!n || !(await confirmar(t("¿Borrar las normas «{nombre}»?", { nombre: n.nombre })))) return;
    borrarNormas(guardada);
    guardada = null;
    mias = misReglas() || completarReglas();
    pintar();
  } else if (que === "copiar") {
    const locke = lockePorId(idLocke);
    if (!locke || !locke.randomizer) return;
    mias = completarReglas(locke.randomizer.reglas);
    ponerSueltas();
  } else if (que === "compartir") {
    const codigo = codigoDeNormas(reglasActuales());
    const { copiarAlPortapapeles } = await import("../equipos/exportar.js");
    if (await copiarAlPortapapeles(codigo)) avisar(t("Código copiado. Quien lo pegue en su Randomizer tendrá estas mismas normas (la ROM y la semilla no van en él)."));
    else await preguntar(t("Copia este código:"), codigo);
  } else if (que === "pegar") {
    const texto = await preguntar(t("Pega el código de las normas:"), "");
    if (!texto || !texto.trim()) return;
    const nuevas = normasDeCodigo(texto);
    if (!nuevas) return void avisar(t("Eso no es un código de normas. Empieza por «NTL1-»."));
    // (las guardadas con nombre no se tocan: pasan a ser las sueltas)
    if (hayAlgo(misReglas()) && !(await confirmar(t("¿Cambiar tus normas sin guardar por las del código?")))) return;
    mias = nuevas;
    ponerSueltas();
  }
}

// Lo que hay en «mias» pasa a ser las normas sueltas, y son las que se ven
function ponerSueltas() {
  idLocke = null;
  guardada = null;
  escribir(CLAVE, { reglas: mias });
  if (rom) revisarRom();
  else pintar();
}

// ---------- Empezar con: ajustes de un clic ----------
//
// Cada uno es un trozo de normas que se pone encima de «sin cambios». Lo que el juego de la ROM no
// tiene (campo «no») se deja como está. «elegido»: las normas de ahora son justo esas.

const AJUSTES_RAPIDOS = [
  {
    id: "clasico", titulo: "Randomlocke clásico", icono: "mezclar",
    reglas: {
      evoluciones: { dificiles: true },
      iniciales: { modo: "cualquiera" },
      estaticos: { modo: "parecida" },
      intercambios: { modo: "parecida" },
      entrenadores: { modo: "parecida", lideresTipo: true },
      salvajes: { modo: "parecida", variedad: true },
      objetos: { suelo: true, sinMalos: true, tiendas: true, mentas: true }
    }
  },
  {
    id: "salvajes", titulo: "Solo salvajes", icono: "mapa",
    reglas: { iniciales: { modo: "cualquiera" }, salvajes: { modo: "parecida", variedad: true }, estaticos: { modo: "parecida" } }
  },
  {
    // También cambian habilidades y ataques, pero con sentido: los de la misma familia comparten habilidades, los
    // ataques tiran a los de su tipo y van de flojos a fuertes, y nada de lo que toca es inútil
    id: "equilibrado", titulo: "Equilibrado", icono: "ajustes",
    reglas: {
      habilidades: { modo: "azar", familia: true, sinMalas: true },
      evoluciones: { dificiles: true, objetos: true },
      iniciales: { modo: "dos-evoluciones" },
      estaticos: { modo: "parecida", totems: "parecida", aliados: "parecida" },
      intercambios: { modo: "parecida" },
      ataques: { modo: "azar", deSuTipo: true, inicio: 2, orden: true, sinMalos: true },
      mt: { ataques: true, compat: "aleatoria", deSuTipo: true },
      tutores: { ataques: true, compat: "aleatoria", deSuTipo: true },
      entrenadores: { modo: "parecida", lideresTipo: true, megas: true },
      salvajes: { modo: "parecida", variedad: true },
      objetos: { suelo: true, sinMalos: true, tiendas: true, mentas: true }
    }
  },
  {
    id: "caos", titulo: "Caos total", icono: "rayo",
    reglas: {
      stats: { modo: "azar" }, tipos: { modo: "azar" }, habilidades: { modo: "azar" }, evoluciones: { modo: "azar", dificiles: true, objetos: true },
      iniciales: { modo: "cualquiera" }, estaticos: { modo: "cualquiera", totems: "cualquiera", aliados: "cualquiera", aura: "azar" },
      intercambios: { modo: "cualquiera" }, ataques: { modo: "azar", orden: true }, mt: { ataques: true, compat: "aleatoria" },
      tutores: { ataques: true, compat: "aleatoria" },
      entrenadores: { modo: "cualquiera", extras: ["lideres", "rivales"], cuantos: 2, objetos: ["lideres", "rivales", "normales"] },
      salvajes: { modo: "cualquiera", variedad: true, objetos: true }, objetos: { suelo: true, tiendas: true, mentas: true }
    }
  },
  { id: "nada", titulo: "Personalizado", icono: "deshacer", reglas: {} }
];

// Cada campo (y los que cuelgan de él) de un apartado, recursivo
function recorrerCampos(campos, hacer) {
  for (const c of campos) {
    hacer(c);
    if (c.hijos) recorrerCampos(c.hijos, hacer);
  }
}

// Las normas de ese ajuste rápido, sin lo que el juego de ahora no tiene
function reglasDeAjuste(ajuste) {
  const reglas = completarReglas();
  // (las generaciones que se añaden no son cosa del ajuste: se quedan como estén, menos al empezar de cero)
  if (ajuste.id !== "nada") reglas.nuevos = { ...reglasActuales().nuevos };
  for (const [apartado, valores] of Object.entries(ajuste.reglas)) Object.assign(reglas[apartado], JSON.parse(JSON.stringify(valores)));
  for (const p of PESTANAS) {
    for (const a of p.apartados) {
      const fuera = (SIN_APARTADOS[juegoActual()] || []).includes(a.id);
      recorrerCampos(a.campos, (c) => {
        if ((fuera || noLoTiene(c)) && c.k in reglas[a.id]) reglas[a.id][c.k] = JSON.parse(JSON.stringify(REGLAS_VACIAS[a.id][c.k]));
      });
    }
  }
  return reglas;
}

// ---------- Lo que va a cambiar ----------

// La frase de una opción que no está «sin cambios» (o que va con los salvajes)
function frase(a, c, valor, conSalvajes) {
  const nombre = c.resumen || c.texto || a.titulo;
  if (conSalvajes) return `${nombre}: ${t("Como los salvajes")}`;
  const opciones = typeof c.opciones === "function" ? c.opciones(juegoActual()) : c.opciones;
  const etiqueta = (v) => ((opciones || []).find(([x]) => x === v) || [])[1];
  if (c.tipo === "casilla") return valor ? nombre : `${nombre}: ${t("no")}`;
  if (c.tipo === "barra") return `${nombre}: ${c.formato(valor)}`;
  if (c.tipo === "iniciales") return nombre;
  if (c.tipo === "opciones" && c.varias) return `${nombre}: ${(valor || []).map(etiqueta).filter(Boolean).join(", ")}`;
  const texto = etiqueta(valor);
  return texto ? `${nombre}: ${texto}` : nombre;
}

// Por pestaña, las frases de lo que ya no está «sin cambios» (solo lo que se ve para este juego)
function cambiosDe(reglas) {
  const salida = [];
  for (const p of PESTANAS.filter(pestanaVisible)) {
    const lineas = [];
    for (const a of p.apartados.filter(apartadoVisible)) {
      const mirar = (campos) => {
        for (const c of campos) {
          if (noLoTiene(c) || (c.si && !c.si(reglas))) continue;
          const valor = reglas[a.id][c.k];
          const conSalvajes = vaConLosSalvajes(reglas, a.id, c.k);
          if (conSalvajes || JSON.stringify(valor) !== JSON.stringify(REGLAS_VACIAS[a.id][c.k])) lineas.push(frase(a, c, valor, conSalvajes));
          if (c.hijos && c.abre && c.abre(reglas)) mirar(c.hijos);
        }
      };
      mirar(a.campos);
    }
    if (lineas.length) salida.push({ pestana: p, lineas });
  }
  return salida;
}

function plantillaLado(reglas) {
  const cambios = cambiosDe(reglas);
  return `
    <aside class="random-lado">
      <h2>${icono("lista")} ${t("Lo que va a cambiar")}</h2>
      <div class="random-resumen ventana-desliza">
        ${cambios.length
          ? cambios.map(({ pestana: p, lineas }) => `
              <div class="random-grupo">
                <span class="random-grupo-titulo">${escaparHTML(p.titulo)} · <b>${lineas.length}</b></span>
                <ul>${lineas.map((l) => `<li>${escaparHTML(l)}</li>`).join("")}</ul>
              </div>`).join("")
          : `<p class="random-sin">${t("Todo está sin cambios: la ROM saldría igual que la del juego.")}</p>`}
      </div>
      ${plantillaRegistro()}
      <div class="random-acciones">
        ${rom && !rom.es3DS && !rom.carpeta ? `<button class="random-jugar" ${!rom.error && !trabajando && hayAlgo(reglas) ? "" : "disabled"} title="${t("Randomizar y jugar aquí mismo, sin descargar nada")}">${icono("consola")} ${t("Jugar")}</button>` : ""}
        <button class="random-ir" ${rom && !rom.error && !trabajando && hayAlgo(reglas) ? "" : "disabled"} title="${hayAlgo(reglas) ? "" : t("Cambia algo primero")}">${icono("mezclar")} ${t("Randomizar")}</button>
      </div>
    </aside>`;
}

// Con la ROM, un .txt con todo lo que ha cambiado y la semilla (./registro.js). Con él a la vista, también se puede
// poner una semilla: la de otro registro, para repetir su ROM. (Desde un locke es siempre la suya)
let semillaPuesta = "";
const conRegistro = () => Boolean(leer(CLAVE_REGISTRO, false));
function plantillaRegistro() {
  const si = conRegistro();
  const que = t("Con un registro de los cambios");
  return `
    <div class="random-registro">
      <div class="random-fila">
        <span class="random-nombre">${que}${botonInfo(t("Con la ROM se descarga un archivo de texto con la semilla y todo lo que ha cambiado: iniciales, tipos, estadísticas, ataques, salvajes, entrenadores, tiendas... Lleva spoilers: ábrelo solo si quieres saberlo."))}</span>
        <button class="random-interruptor ${si ? "activa" : ""}" role="switch" aria-checked="${si}" aria-label="${que}" data-registro="${!si}"><i></i></button>
      </div>
      ${si && !idLocke ? `
        <label class="random-fila"><span class="random-nombre">${t("Semilla")}</span>
          <input class="random-semilla" type="text" maxlength="40" spellcheck="false" autocomplete="off" placeholder="${t("Al azar")}" value="${escaparHTML(semillaPuesta)}"></label>` : ""}
    </div>`;
}

// ---------- Pintar ----------

// Las tres iniciales a mano: un desplegable por cada una, con todas las especies
function plantillaIniciales(a, c, valor, dis) {
  const lista = (datos && datos.pokemon) || [];
  const locke = idLocke ? lockePorId(idLocke) : null;
  const juego = (rom && !rom.error && rom.juego) || (locke && locke.juego);
  const ultima = conNuevos() ? ULTIMA_ESPECIE.boundless : ULTIMA_ESPECIE[juego] || ULTIMA_DE_TODAS;
  const especies = lista.filter((p) => p.id <= ultima).sort((x, y) => x.id - y.id);
  return `<div class="random-iniciales">${[0, 1, 2]
    .map((i) => `
      <select data-apartado="${a.id}" data-campo="${c.k}" data-indice="${i}" ${dis}>
        <option value="0">${t("Aleatoria")}</option>
        ${especies.map((p) => `<option value="${p.id}" ${Number(valor[i]) === p.id ? "selected" : ""}>${escaparHTML(nombreDe(p))}</option>`).join("")}
      </select>`)
    .join("")}</div>`;
}

// Los que cuelgan de un campo, sangrados y con su línea. Siempre a la vista (apagados mientras no
// se pueden usar): si salieran al elegir, la tarjeta crecería y todo lo de debajo se movería.
function plantillaHijos(a, c, reglas, bloqueado, apagado = false) {
  if (!c.hijos) return "";
  const cerrado = apagado || !c.abre(reglas);
  const filas = c.hijos.map((h) => plantillaFila(a, h, reglas, bloqueado, cerrado)).join("");
  return filas ? `<div class="random-hijos">${filas}</div>` : "";
}

// El juego para el que se ve el randomizer: el de la ROM elegida o, si no hay, el del locke
function juegoActual() {
  if (rom && rom.juego) return rom.juego;
  const locke = idLocke ? lockePorId(idLocke) : null;
  return (locke && locke.juego) || "";
}

// ¿Con lo de la 6.ª a la 9.ª generación? Porque lo digan las normas o porque la ROM ya lo lleve
const conNuevos = () => juegoActual() === "b2w2" && (Boolean(rom && rom.junta) || reglasActuales().nuevos.todo);
// Las opciones que van con ellas (en «Varios»): también sin haber elegido aún el juego
const puedenIrNuevos = (r) => conNuevos() || (!juegoActual() && r.nuevos.todo);

// «no»: los juegos que no tienen esa opción. Un apartado sin ninguna que se
// vea no sale; una pestaña sin apartados, tampoco
const noLoTiene = (c) => Boolean(c.no && c.no.includes(juegoActual()));
const apartadoVisible = (a) => !(SIN_APARTADOS[juegoActual()] || []).includes(a.id) && a.campos.some((c) => !noLoTiene(c));
const pestanaVisible = (p) => !(SIN_PESTANAS[juegoActual()] || []).includes(p.id) && p.apartados.some(apartadoVisible);

// La «i» de las opciones que necesitan explicación: al pulsarla, una ventana con el texto
function botonInfo(texto) {
  return texto ? `<button class="random-info" data-info="${escaparHTML(texto)}" aria-label="${t("Qué es esto")}" title="${t("Qué es esto")}">i</button>` : "";
}

// Una fila: el nombre a la izquierda y el control a la derecha; debajo, lo que cuelga de ella.
// La que aún no se puede usar («si» o lo que la abre, sin marcar) sale igual, apagada.
function plantillaFila(a, c, reglas, bloqueado, apagado = false) {
  if (noLoTiene(c)) return "";
  const apagada = apagado || Boolean(c.si && !c.si(reglas));
  return `
    <div class="random-fila ${apagada ? "apagada" : ""}">
      <span class="random-nombre">${escaparHTML(c.texto || "")}${botonInfo(c.ayuda)}</span>
      ${plantillaControl(a, c, reglas, bloqueado || apagada)}
    </div>
    ${plantillaHijos(a, c, reglas, bloqueado, apagada)}`;
}

function plantillaControl(a, c, reglas, bloqueado) {
  const valor = reglas[a.id][c.k];
  const dis = bloqueado ? "disabled" : "";
  const dato = `data-apartado="${a.id}" data-campo="${c.k}"`;
  if (c.tipo === "iniciales") return plantillaIniciales(a, c, valor, dis);
  // Un número: barra deslizable, con lo que vale al lado
  if (c.tipo === "barra") {
    return `
      <label class="random-barra-valor">
        <output>${escaparHTML(c.formato(valor))}</output>
        <input type="range" min="${c.min}" max="${c.max}" step="${c.paso}" value="${valor}" ${dato} ${dis}>
      </label>`;
  }
  // Sí o no: un interruptor
  if (c.tipo === "casilla") {
    return `<button class="random-interruptor ${valor ? "activa" : ""}" role="switch" aria-checked="${Boolean(valor)}" aria-label="${escaparHTML(c.texto)}" ${dato} data-valor="${!valor}" ${dis}><i></i></button>`;
  }
  // Varias opciones que se marcan sueltas (varias: el valor es la lista de las marcadas): cada
  // botón lleva la lista que queda al pulsarlo
  if (c.tipo === "opciones" && c.varias) {
    const marcadas = valor || [];
    const alPulsar = (v) => c.opciones.map(([x]) => x).filter((x) => (x === v) !== marcadas.includes(x));
    return `<div class="random-segmentado varias" title="${escaparHTML(c.ayuda || "")}">${c.opciones
      .map(([v, t]) => `<button class="${marcadas.includes(v) ? "activa" : ""}" aria-pressed="${marcadas.includes(v)}" ${dato} data-valor="${escaparHTML(JSON.stringify(alPulsar(v)))}" ${dis}>${escaparHTML(t)}</button>`)
      .join("")}</div>`;
  }
  // Varias opciones: botones pegados, siempre en una fila (en pantallas estrechas, en columna)
  if (c.tipo === "opciones") {
    // (el parche de la elegida se desliza: js/comun/deslizadores.js, con data-fila para reconocer la fila)
    // (con los salvajes al azar, lo de «sin cambios» es ir con ellos)
    const conSalvajes = puedeIrConLosSalvajes(reglas, a.id, c.k);
    return `<div class="random-segmentado unico" data-fila="${a.id}.${c.k}" title="${escaparHTML(c.ayuda || "")}">${c.opciones
      .map(([v, texto]) => `<button class="${v === valor ? "activa elegido" : ""}" ${dato} data-valor="${escaparHTML(JSON.stringify(v))}" ${dis}>${escaparHTML(conSalvajes && v === "no" ? t("Como los salvajes") : texto)}</button>`)
      .join("")}</div>`;
  }
  const opciones = typeof c.opciones === "function" ? c.opciones(rom && rom.juego) : c.opciones;
  return `<select class="random-desplegable" ${dato} ${dis}>${opciones.map(([v, t]) => `<option value="${escaparHTML(JSON.stringify(v))}" ${v === valor ? "selected" : ""}>${escaparHTML(t)}</option>`).join("")}</select>`;
}

// ¿Algo de esta tarjeta (o de lo que cuelga) no está sin cambios?
function tarjetaCambiada(a, reglas) {
  const claves = [];
  const juntar = (campos) => campos.forEach((c) => (claves.push(c.k), c.hijos && juntar(c.hijos)));
  juntar(a.campos);
  return claves.some((k) => vaConLosSalvajes(reglas, a.id, k) || JSON.stringify(reglas[a.id][k]) !== JSON.stringify(REGLAS_VACIAS[a.id][k]));
}

// Lo de «Varios» que no se puede usar sin «Más generaciones»: se dice, y se encienden desde ahí
function plantillaFalta(bloqueado) {
  return `
    <p class="random-falta">${t("Hace falta «Más generaciones».")}
      ${bloqueado ? "" : `<button class="random-boton-normas" data-apartado="nuevos" data-campo="todo" data-valor="true">${t("Encender")}</button>`}
    </p>`;
}

// Una tarjeta por apartado. Si el primer campo son opciones sin nombre, es la principal: va en la
// cabecera, al lado del título, y lo que cuelga de ella, justo debajo. Los demás, una fila cada uno.
function plantillaApartado(a, reglas, bloqueado, clave) {
  const [primero, ...resto] = a.campos;
  // (si el juego no la tiene, no hay principal: sale como fila, y la fila no se pinta)
  const principal = primero.tipo === "opciones" && !primero.texto && !noLoTiene(primero) ? primero : null;
  const filas = (principal ? resto : a.campos).map((c) => plantillaFila(a, c, reglas, bloqueado)).join("");
  // La explicación del apartado, lo que se queda como está en este juego y la de su opción principal, juntas en la «i» del título
  const seQuedan = a.seQuedan && a.seQuedan[juegoActual()];
  const ayuda = [a.ayuda, seQuedan && t(seQuedan), principal && principal.ayuda].filter(Boolean).join("\n\n");
  return `
    <section class="random-tarjeta ${tarjetaCambiada(a, reglas) ? "encendida" : ""}" data-tarjeta="${clave}">
      <header>
        <h3><span class="random-insignia">${icono(a.icono)}</span> ${escaparHTML(a.titulo)}${botonInfo(ayuda)}</h3>
        ${principal ? plantillaControl(a, principal, reglas, bloqueado) : ""}
      </header>
      ${principal ? plantillaHijos(a, principal, reglas, bloqueado) : ""}
      ${a.falta && a.falta(reglas) ? plantillaFalta(bloqueado) : ""}
      ${filas}
    </section>`;
}

function pintar() {
  const locke = idLocke ? lockePorId(idLocke) : null;
  if (idLocke && !(locke && locke.randomizer)) idLocke = null;
  const reglas = reglasActuales();
  const bloqueado = Boolean(idLocke);
  const visibles = PESTANAS.filter(pestanaVisible);
  const actual = visibles.find((p) => p.id === pestana) || visibles[0];

  // Cada pestaña lleva cuántas cosas cambian en ella
  const cuentas = new Map(cambiosDe(reglas).map(({ pestana: p, lineas }) => [p.id, lineas.length]));
  const rapido = (a) => {
    const reglasA = reglasDeAjuste(a);
    const cuantos = a.id === "nada" ? "" : cambiosDe({ ...reglasA, nuevos: REGLAS_VACIAS.nuevos }).reduce((suma, c) => suma + c.lineas.length, 0);
    const elegido = JSON.stringify(completarReglas(reglas)) === JSON.stringify(reglasA);
    return `<button class="random-rapido ${elegido ? "elegido" : ""}" data-rapido="${a.id}" ${bloqueado ? "disabled" : ""}>${icono(a.icono)}${escaparHTML(t(a.titulo))}${cuantos ? `<small>${cuantos}</small>` : ""}</button>`;
  };
  const bajada = vista.querySelector(".random-resumen")?.scrollTop || 0;
  vista.innerHTML = `
    <div class="random-cabecera">
      <div class="random-barra">
        <h2 class="seccion-titulo">${icono("mezclar")} ${t("Randomizer")}</h2>
        <button class="random-elegir">${icono("subir")} ${rom ? t("Otra ROM") : t("Elegir ROM")}</button>
        <button class="random-elegir-carpeta" title="${t("Los de Switch: la carpeta «romfs» sacada desde el emulador")}">${icono("carpeta")} ${t("Elegir carpeta")}</button>
        <button class="random-ayuda" title="${t("Qué elegir en cada consola y qué hacer con lo que sale")}" aria-label="${t("Ayuda")}">?</button>
        <span class="random-rom ${rom && rom.error ? "con-error" : ""}">${rom ? escaparHTML(rom.error || `${rom.nombre} · ${rom.archivo.name}`) : ""}</span>
      </div>
      ${plantillaNormas()}
    </div>
    <span class="random-estado"></span>
    <div class="random-cuerpo">
      <div class="random-izq">
        <div class="random-rapidos">
          <span>${t("EMPEZAR CON")}</span>
          <div class="random-rapidos-opciones">${AJUSTES_RAPIDOS.map(rapido).join("")}</div>
        </div>
        <section class="random-opciones">
          <nav class="random-subpestanas" aria-label="${t("Apartados del Randomizer")}">
            ${visibles.map((p) => `<button data-pestana="${p.id}" class="${p.id === actual.id ? "activa elegido" : ""}">${escaparHTML(p.titulo)}${cuentas.get(p.id) ? `<b>${cuentas.get(p.id)}</b>` : ""}</button>`).join("")}
          </nav>
          <div class="random-tarjetas">${actual.apartados.filter(apartadoVisible).map((a, i) => plantillaApartado(a, reglas, bloqueado, `${actual.id}.${i}`)).join("")}</div>
        </section>
      </div>
      ${plantillaLado(reglas)}
    </div>
    <input class="random-archivo" type="file" accept=".nds,.3ds,.gba" hidden>
    <input class="random-carpeta" type="file" webkitdirectory hidden>`;
  empaquetar();
  medirLado();
  vista.querySelector(".random-resumen").scrollTop = bajada; // (al cambiar algo, la lista se queda por donde iba)
}

// Las tarjetas, encajadas como piezas: en tantas columnas como quepan, cada una bajo la columna más corta
// (en vez de filas con huecos cuando una es más baja que la de al lado). Se mide con las tarjetas ya
// en su ancho de columna. El reparto se recuerda (por pestaña, tarjetas y columnas): al cambiar
// opciones, ninguna tarjeta salta a otra columna.
const ANCHO_TARJETA = 25; // rem
const repartos = new Map();

// «Lo que va a cambiar» ocupa siempre justo lo que queda de pantalla, y se desplaza solo su lista: arriba del todo tiene
// encima la barra de la sección y al bajar, no (css/randomizer.css, --lado-arriba)
function medirLado() {
  const lado = vista && vista.querySelector(".random-lado");
  if (lado && lado.offsetParent) lado.style.setProperty("--lado-arriba", `${Math.max(0, lado.getBoundingClientRect().top)}px`);
}

// Los selectores (pestañas, «Empezar con» y las opciones de una sola): su parche de lo elegido se desliza
function deslizar() {
  deslizarElegidos(vista, ".random-subpestanas, .random-rapidos-opciones, .random-segmentado.unico");
}

function empaquetar() {
  encajar();
  deslizar();
}

function encajar() {
  const contenedor = vista && vista.querySelector(".random-tarjetas");
  if (!contenedor || !contenedor.offsetWidth) return;
  // (en su orden de siempre: al cambiar el ancho, ya están repartidas por columnas)
  const orden = (tarjeta) => Number(tarjeta.dataset.tarjeta.split(".").pop());
  const tarjetas = [...contenedor.querySelectorAll(".random-tarjeta")].sort((x, y) => orden(x) - orden(y));
  for (const tarjeta of tarjetas) contenedor.append(tarjeta);
  contenedor.querySelectorAll(".random-columna").forEach((columna) => columna.remove());

  const estilo = getComputedStyle(contenedor);
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
  const hueco = parseFloat(estilo.columnGap) || 0;
  const util = contenedor.clientWidth - parseFloat(estilo.paddingLeft) - parseFloat(estilo.paddingRight);
  const columnas = Math.max(1, Math.min(tarjetas.length, Math.floor((util + hueco) / (ANCHO_TARJETA * rem + hueco))));
  contenedor.style.setProperty("--columnas", columnas);
  if (columnas < 2) return;

  // La primera vez, con las tarjetas sueltas en la rejilla de ese ancho, se miden y se reparten
  const clave = `${columnas}|${tarjetas.map((tarjeta) => tarjeta.dataset.tarjeta).join(",")}`;
  if (!repartos.has(clave)) {
    const alturas = tarjetas.map((tarjeta) => tarjeta.offsetHeight);
    const llevan = new Array(columnas).fill(0);
    repartos.set(clave, alturas.map((alto) => {
      const mas = llevan.indexOf(Math.min(...llevan));
      llevan[mas] += alto + hueco;
      return mas;
    }));
  }
  const cajas = Array.from({ length: columnas }, () => {
    const columna = document.createElement("div");
    columna.className = "random-columna";
    return columna;
  });
  repartos.get(clave).forEach((mas, i) => cajas[mas].append(tarjetas[i]));
  contenedor.append(...cajas);
}
// ---------- ROM ----------

async function elegirRom(archivo) {
  rom = { archivo, nombre: "", juego: "", error: "" };
  if (/\.(nsp|xci|nsz|xcz)$/i.test(archivo.name)) {
    rom.error = t("Los juegos de Switch van cifrados: hay que sacar su carpeta «romfs» desde el emulador y elegirla con «Elegir carpeta» (mira el «?»).");
    pintar();
    return;
  }
  try {
    // La cabecera basta para saber qué juego es
    const cabecera = new Uint8Array(await archivo.slice(0, 0x200).arrayBuffer());
    let juego;
    if (new TextDecoder("latin1").decode(cabecera.subarray(0x100, 0x104)) === "NCSD") {
      // Un .3ds: el código del juego está en la cabecera de su primera partición
      const inicio = new DataView(cabecera.buffer).getUint32(0x120, true) * 0x200;
      const particion = new Uint8Array(await archivo.slice(inicio, inicio + 0x200).arrayBuffer());
      const producto = new TextDecoder("latin1").decode(particion.subarray(0x150, 0x160));
      juego = JUEGO_DE_CODIGO_3DS[producto.slice(6, 8)];
      rom.es3DS = true;
      if (juego && !(particion[0x188 + 7] & 4)) {
        rom.error = t("Ese .3ds está cifrado: hace falta uno descifrado.");
      }
    } else if (cabecera[0xb2] === 0x96) {
      // Una ROM de GBA: el código va en 0xAC
      juego = JUEGO_DE_CODIGO[new TextDecoder("latin1").decode(cabecera.subarray(0xac, 0xaf))];
      rom.esGBA = true;
    } else {
      const codigo = new TextDecoder("latin1").decode(cabecera.subarray(0x0c, 0x10));
      juego = JUEGO_DE_CODIGO[codigo.slice(0, 3)];
      // La que sale con «Más generaciones» lleva el código de Boundless, pero es Negro 2 / Blanco 2
      if (juego === "boundless" && (await import("./nuevos.js")).yaJunta(cabecera)) {
        juego = "b2w2";
        rom.junta = true;
      }
    }
    if (!juego) {
      rom.error = t("Este juego todavía no se puede randomizar (de momento, Rojo Fuego y Verde Hoja y los de DS, 3DS y Switch).");
    } else {
      rom.juego = juego;
      rom.nombre = (JUEGOS.find((j) => j.id === juego) || {}).nombre || juego;
      const locke = idLocke ? lockePorId(idLocke) : null;
      if (locke && locke.juego && locke.juego !== juego) {
        const delLocke = (JUEGOS.find((j) => j.id === locke.juego) || {}).nombre || locke.juego;
        rom.error = t("Esa ROM es de {rom} y el locke, de {locke}.", { rom: rom.nombre, locke: delLocke });
      }
    }
  } catch (error) {
    console.error(error);
    rom.error = t("No se ha podido leer el archivo.");
  }
  pintar();
}

// La ROM ya elegida, otra vez (han cambiado las normas o el locke: puede no valer para este)
function revisarRom() {
  if (rom && rom.carpeta) elegirCarpeta(rom.archivos);
  else if (rom) elegirRom(rom.archivo);
}

// Los de Switch: la carpeta «romfs» sacada desde el emulador (ver el «?»). archivos: los File del
// <input webkitdirectory>, con su ruta dentro de la carpeta elegida (webkitRelativePath)
const ROMFS = {
  swsh: "bin/pml/personal/personal_total.bin",
  bdsp: "Data/StreamingAssets/AssetAssistant/Pml/personal_masterdatas"
};
// Los que ya se saben randomizar
const ROMFS_LISTOS = ["swsh", "bdsp"];

// Antes de abrir el selector, lo que va a pasar (el navegador pregunta con su propia ventana si se «suben» los
// archivos: no se puede cambiar, pero sí avisar antes con una ventana de la web). Solo la primera vez
const CLAVE_AVISO_CARPETA = "poketeams-randomizer-aviso-carpeta-v1";
async function elegirCarpetaConAviso() {
  if (!leer(CLAVE_AVISO_CARPETA, false)) {
    const seguir = await confirmar(
      `${t("Elige la carpeta «romfs» del juego (la que sacaste desde el emulador).")}\n\n` +
      `${t("Después, el navegador te preguntará con su propia ventana si quieres «subir» los archivos a esta web. Acepta: no se sube nada, la web los lee aquí mismo, en tu ordenador.")}\n\n` +
      t("Si es una carpeta grande, puede tardar unos segundos en aparecer."),
      { aceptar: t("Elegir carpeta"), cancelar: t("Cancelar") }
    );
    if (!seguir) return;
    escribir(CLAVE_AVISO_CARPETA, true);
  }
  vista.querySelector(".random-carpeta").click();
}

function elegirCarpeta(archivos) {
  const nombreCarpeta = (archivos[0].webkitRelativePath || "").split("/")[0] || "romfs";
  rom = { archivos, archivo: { name: nombreCarpeta }, carpeta: true, nombre: "", juego: "", error: "" };
  // La ruta de cada uno dentro del romfs (se haya elegido la carpeta «romfs» o la de encima)
  const rutas = new Map();
  for (const a of archivos) {
    const partes = a.webkitRelativePath.split("/").slice(1);
    const romfs = partes.indexOf("romfs");
    rutas.set((romfs >= 0 ? partes.slice(romfs + 1) : partes).join("/"), a);
  }
  rom.rutas = rutas;
  const juego = Object.keys(ROMFS).find((id) => rutas.has(ROMFS[id]));
  if (!juego) {
    rom.error = t("Esa carpeta no es el «romfs» de un juego que se sepa randomizar (mira el «?»).");
  } else {
    rom.juego = juego;
    rom.nombre = (JUEGOS.find((j) => j.id === juego) || {}).nombre || juego;
    if (!ROMFS_LISTOS.includes(juego)) rom.error = t("Todavía no se puede randomizar este juego.");
    const locke = idLocke ? lockePorId(idLocke) : null;
    if (locke && locke.juego && locke.juego !== juego) {
      const delLocke = (JUEGOS.find((j) => j.id === locke.juego) || {}).nombre || locke.juego;
      rom.error = t("Esa carpeta es de {rom} y el locke, de {locke}.", { rom: rom.nombre, locke: delLocke });
    }
  }
  pintar();
}

const modulos = {};

function semillaPara() {
  const { nuevaSemilla } = modulos.azar;
  if (!idLocke) return (conRegistro() && semillaPuesta.trim()) || nuevaSemilla();
  const semillas = leer(CLAVE_SEMILLAS, {}) || {};
  if (!semillas[idLocke]) {
    semillas[idLocke] = nuevaSemilla();
    escribir(CLAVE_SEMILLAS, semillas);
  }
  return semillas[idLocke];
}

// Desde un locke: los tipos y estadísticas que han quedado, para sus combates (js/comun/randomizados.js).
// Si falla (sin sesión, sin reglas publicadas), los combates usan los del juego y ya está.
function apuntarParaLuchas(resultado) {
  if (!idLocke && resultado && rom && rom.juego) {
    const juego = conNuevos() ? DE_LA_MEZCLA : rom.juego;
    import("../comun/randomizados.js").then(({ recordarEvolucionesDeMiRom }) => recordarEvolucionesDeMiRom(juego, resultado.evoluciones)).catch(() => {});
  }
  if (idLocke && resultado) {
    const suyo = idLocke;
    import("../partida/premio.js").then(({ heRandomizado }) => heRandomizado(suyo)).catch((error) => console.error("No se ha podido apuntar que la ROM está randomizada", error));
  }
  if (!idLocke || !resultado || (!resultado.especies && !resultado.mt)) return;
  import("../comun/randomizados.js")
    .then(({ guardarRandomizados }) => guardarRandomizados(idLocke, rom && rom.juego, resultado.especies, resultado.mt, resultado.niveles, resultado.evoluciones ?? null))
    .catch((error) => {
      console.error("No se han podido apuntar los datos del randomizer para los combates", error);
      // Que se sepa: sin esto, la bolsa y el analizador del locke no conocen las MT de tu ROM
      avisar(t("La ROM está randomizada, pero no se han podido guardar sus MT, tipos y estadísticas en el locke (¿sin conexión o con las reglas de Firestore sin publicar?). Vuelve a randomizar más tarde: con la misma semilla sale la misma ROM."));
    });
}

// Junto a la ROM, «… (evoluciones).txt» con las evoluciones que han cambiado (js/comun/evoluciones-rom.js).
// Si falla, la ROM ya está bajada: solo se avisa en la consola
async function descargarEvoluciones(resultado, nombreRom) {
  if (!resultado || !resultado.evoluciones) return;
  try {
    const { textoEvoluciones, descargarTexto } = await import("../comun/evoluciones-rom.js");
    const texto = await textoEvoluciones(resultado.evoluciones, (rom && rom.nombre) || resultado.juego || "", reglasActuales().evoluciones);
    if (!texto) return;
    // (un momento después de la ROM: algunos navegadores no dejan dos descargas en el mismo instante)
    await new Promise((resolver) => setTimeout(resolver, 400));
    descargarTexto(texto, `${nombreRom.replace(/\.[^.]+$/, "")} (${t("evoluciones")}).txt`);
  } catch (error) {
    console.error("No se ha podido preparar la lista de evoluciones", error);
  }
}

// El registro entero, si se ha pedido (lleva también las evoluciones). Devuelve si se ha bajado
async function descargarRegistro(resultado, nombreRom, semilla) {
  if (!resultado || !resultado.registro) return false;
  try {
    const [{ textoDeRegistro }, { descargarTexto }] = await Promise.all([import("./registro.js"), import("../comun/evoluciones-rom.js")]);
    const reglas = reglasActuales();
    const texto = await textoDeRegistro({
      registro: resultado.registro, evoluciones: resultado.evoluciones, juego: (rom && rom.nombre) || resultado.juego || "", semilla, codigo: codigoDeNormas(reglas),
      opciones: cambiosDe(reglas).map(({ pestana: p, lineas }) => ({ titulo: p.titulo, lineas }))
    });
    await new Promise((resolver) => setTimeout(resolver, 400));
    descargarTexto(texto, `${nombreRom.replace(/\.[^.]+$/, "")} (${t("registro")}).txt`);
    return true;
  } catch (error) {
    console.error("No se ha podido preparar el registro", error);
    return false;
  }
}

// jugar: las de GBA, a una partida nueva de «Jugar» en lugar de descargarla
// Fuera de un locke, «Rutas» solo puede saber por aquí que esta ROM tiene hierba en los pueblos
function apuntarLaHierba() {
  if (!idLocke && rom.juego) apuntarHierbaDeMiRom(rom.juego, reglasActuales());
}

async function randomizar(jugar = false) {
  if (!rom || rom.error || trabajando) return;
  trabajando = true;
  pintar();
  const estado = () => vista.querySelector(".random-estado");
  let avance = null;
  try {
    const { abrirAvance, leerArchivo } = await import("./avance.js");
    if (!modulos.azar) {
      [modulos.azar, modulos.randomizar] = await Promise.all([import("./azar.js"), import("./randomizar.js")]);
    }
    let bytes;
    let nombre;
    let resultado = null;
    const semilla = semillaPara();
    const extras = { conRegistro: conRegistro(), alAvanzar: (paso) => avance.paso(paso) };
    if (rom.es3DS) {
      avance = abrirAvance(["preparar", "randomizar", "montar", "guardar"]);
      await avance.empezar();
      // Un .3ds no se carga entero: se leen los archivos que hacen falta y el .3ds nuevo se monta con trozos del original
      const { Rom3DS, lectorDeArchivo, Sesion3DS } = await import("./rom-3ds.js");
      const juego3DS = await import("./juego-3ds.js");
      const sesion = new Sesion3DS(await new Rom3DS(lectorDeArchivo(rom.archivo)).abrir());
      await juego3DS.prepararRom(sesion);
      resultado = await modulos.randomizar.randomizarROM(sesion, reglasActuales(), semilla, extras);
      apuntarParaLuchas(resultado);
      apuntarLaHierba();
      await avance.en("montar");
      const nuevo = await sesion.construirRom();
      nombre = rom.archivo.name.replace(/(\.3ds)?$/i, " (random).3ds");
      const piezas = nuevo.partes.map((x) => (x.rango ? rom.archivo.slice(x.rango.desde, x.rango.desde + x.rango.tam) : x));
      bytes = new Blob(piezas, { type: "application/octet-stream" });
    } else if (rom.carpeta) {
      // Switch: de la carpeta «romfs» se leen solo los archivos que hacen falta; sale un .zip con los cambiados (un mod)
      const { SesionSwitch } = await import("./rom-switch.js");
      const motor = await import(rom.juego === "bdsp" ? "./juego-bdsp.js" : "./juego-swsh.js");
      const sesion = new SesionSwitch(rom.rutas, rom.juego, rom.nombre);
      avance = abrirAvance(["preparar", "randomizar", "montar", "guardar"]);
      await avance.empezar();
      await motor.prepararRom(sesion);
      resultado = await modulos.randomizar.randomizarROM(sesion, reglasActuales(), semilla, extras);
      apuntarParaLuchas(resultado);
      await avance.en("montar");
      bytes = sesion.zip();
      nombre = `${rom.nombre.replace(/\s*\/\s*/g, " y ")} (random).zip`;
    } else {
      const nuevos = conNuevos() && !rom.junta ? await import("./nuevos.js") : null;
      avance = abrirAvance([...(nuevos ? await nuevos.tramosDeJuntar() : ["leer"]), "randomizar", "guardar"]);
      await avance.empezar();
      bytes = nuevos ? await nuevos.juntarRoms(rom.archivo, avance.en) : await leerArchivo(rom.archivo, (parte) => avance.en("leer", parte));
      resultado = await modulos.randomizar.randomizarROM(bytes, reglasActuales(), semilla, extras);
      apuntarParaLuchas(resultado);
      apuntarLaHierba();
      await avance.en("guardar");
      if (jugar) {
        const { crearPartida } = await import("../jugar/partidas.js");
        const extension = rom.esGBA ? "gba" : "nds";
        const archivo = rom.archivo.name.replace(/(\.(gba|nds))?$/i, ` (random).${extension}`);
        const locke = idLocke ? lockePorId(idLocke) : null;
        const id = await crearPartida({
          nombre: locke ? locke.nombre : archivo.replace(/\.(gba|nds)$/i, ""), consola: extension, juego: rom.juego,
          idLocke: locke && locke.juego === rom.juego ? idLocke : "", archivo, bytes, randomizada: true,
          random: { semilla, reglas: reglasActuales() }
        });
        sumarContador("randomizar");
        if (idLocke) sumarContador("randomizar-locke");
        sumarContador(`randomizar-${extension}`);
        await descargarRegistro(resultado, archivo, semilla);
        await avance.acabar();
        trabajando = false;
        pintar();
        // La misma clave que CLAVE_ELEGIDO de js/jugar/index.js: «Jugar» la abre y empieza
        escribir("poketeams-jugar-v1", { partida: id });
        const { irA } = await import("../navegacion.js");
        irA("jugar");
        return;
      }
      nombre = rom.esGBA ? rom.archivo.name.replace(/(\.gba)?$/i, " (random).gba") : rom.archivo.name.replace(/(\.nds)?$/i, " (random).nds");
    }
    const enlace = document.createElement("a");
    enlace.href = URL.createObjectURL(new Blob([bytes], { type: "application/octet-stream" }));
    enlace.download = nombre;
    enlace.click();
    setTimeout(() => URL.revokeObjectURL(enlace.href), 60000);
    // Con ella, un .txt: el registro o, sin él, las evoluciones que han cambiado (si las cambia alguna opción)
    if (!(await descargarRegistro(resultado, nombre, semilla))) await descargarEvoluciones(resultado, nombre);
    // Para los logros: cuántas, desde un locke y de qué consola
    sumarContador("randomizar");
    if (idLocke) sumarContador("randomizar-locke");
    sumarContador(`randomizar-${rom.es3DS ? "3ds" : rom.carpeta ? "switch" : rom.esGBA ? "gba" : "nds"}`);
    await avance.acabar();
    trabajando = false;
    pintar();
    estado().textContent = t("Lista: {nombre}", { nombre });
  } catch (error) {
    console.error(error);
    if (avance) avance.cerrar();
    trabajando = false;
    pintar();
    estado().textContent = t(error.message || "No se ha podido randomizar.");
    estado().classList.add("con-error");
  }
}

// ---------- Arranque ----------

// El campo de la pestaña que se ve, por su apartado y su clave (también los que cuelgan)
function buscarCampo(apartado, clave) {
  const actual = PESTANAS.find((p) => p.id === pestana) || PESTANAS[0];
  const buscar = (campos) => {
    for (const c of campos) {
      if (c.k === clave) return c;
      const hijo = c.hijos && buscar(c.hijos);
      if (hijo) return hijo;
    }
    return null;
  };
  for (const a of actual.apartados) {
    const c = a.id === apartado && buscar(a.campos);
    if (c) return c;
  }
  return null;
}

async function aplicarRapido(id) {
  const ajuste = AJUSTES_RAPIDOS.find((a) => a.id === id);
  if (!ajuste || idLocke) return;
  // Con algo ya elegido, antes se avisa: se pierde lo de ahora
  if (hayAlgo(mias) && !(await confirmar(t("¿Empezar con «{nombre}»? Se cambia lo que has elegido ahora.", { nombre: t(ajuste.titulo) }), { aceptar: t("Empezar") }))) return;
  mias = reglasDeAjuste(ajuste);
  guardarMias();
  pintar();
}

function cambiar(apartado, campo, valor) {
  mias[apartado][campo] = valor;
  // Sin las demás generaciones, tampoco lo que va con ellas (salvo que la ROM ya las lleve)
  if (apartado === "nuevos" && campo === "todo" && !valor && !(rom && rom.junta)) mias.nuevos = { ...REGLAS_VACIAS.nuevos };
  guardarMias();
  pintar();
}

export function iniciar() {
  vista = document.querySelector("#vista-randomizer");
  mias = misReglas() || completarReglas();

  vista.addEventListener("click", (e) => {
    const boton = e.target.closest("button");
    if (!boton || boton.disabled) return;
    if (boton.classList.contains("random-info")) avisar(boton.dataset.info);
    else if (boton.dataset.pestana) {
      pestana = boton.dataset.pestana;
      pintar();
    } else if (boton.dataset.campo) cambiar(boton.dataset.apartado, boton.dataset.campo, JSON.parse(boton.dataset.valor));
    else if (boton.classList.contains("random-elegir")) vista.querySelector(".random-archivo").click();
    else if (boton.classList.contains("random-elegir-carpeta")) elegirCarpetaConAviso();
    else if (boton.classList.contains("random-ayuda")) document.querySelector("#dialogo-ayuda-rom").showModal();
    else if (boton.classList.contains("random-ir")) randomizar();
    else if (boton.classList.contains("random-jugar")) randomizar(true);
    else if (boton.dataset.normas) accionNormas(boton.dataset.normas);
    else if (boton.dataset.rapido) aplicarRapido(boton.dataset.rapido);
    else if (boton.dataset.registro) {
      escribir(CLAVE_REGISTRO, boton.dataset.registro === "true");
      pintar();
    }
  });

  vista.addEventListener("change", (e) => {
    if (e.target.matches(".random-archivo") && e.target.files[0]) elegirRom(e.target.files[0]);
    else if (e.target.matches(".random-carpeta") && e.target.files.length) elegirCarpeta([...e.target.files]);
    else if (e.target.matches(".random-normas-elegir")) elegirNormas(e.target.value);
    else if (e.target.matches("select[data-indice]")) {
      const { apartado, campo, indice } = e.target.dataset;
      const lista = mias[apartado][campo].slice();
      lista[Number(indice)] = Number(e.target.value);
      cambiar(apartado, campo, lista);
    } else if (e.target.matches("select[data-campo], input[type=range][data-campo]")) {
      cambiar(e.target.dataset.apartado, e.target.dataset.campo, JSON.parse(e.target.value));
    }
  });

  // Mientras se arrastra una barra, su valor al lado (se guarda al soltar)
  vista.addEventListener("input", (e) => {
    if (e.target.matches(".random-semilla")) semillaPuesta = e.target.value;
    if (!e.target.matches("input[type=range][data-campo]")) return;
    const campo = buscarCampo(e.target.dataset.apartado, e.target.dataset.campo);
    const salida = e.target.parentElement.querySelector("output");
    if (campo && salida) salida.textContent = campo.formato(Number(e.target.value));
  });

  const ayuda = document.querySelector("#dialogo-ayuda-rom");
  ayuda.querySelector(".ayuda-rom-cerrar").addEventListener("click", () => ayuda.close());

  // Al cambiar el ancho, las tarjetas se vuelven a encajar
  let anchoAntes = 0;
  addEventListener("scroll", medirLado, { passive: true });
  addEventListener("resize", medirLado);
  new ResizeObserver(() => {
    if (Math.abs(vista.clientWidth - anchoAntes) < 2) return;
    anchoAntes = vista.clientWidth;
    empaquetar();
  }).observe(vista);

  // Los nombres de los Pokémon, para elegir las iniciales a mano
  cargarDatos().then(() => vista.isConnected && pintar()).catch(() => {});
}

export function mostrar() {
  pintar();
}

// Desde el botón «Randomizar mi ROM» de un locke: sus normas
export function usarLocke(id) {
  idLocke = id;
  guardada = null;
  revisarRom();
}

