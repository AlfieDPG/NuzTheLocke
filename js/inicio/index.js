// Sección «Inicio»: lo primero que se ve al entrar y al pulsar el logo.
//
//   · Arriba, el saludo y, a la derecha, las notificaciones sin contestar (abre la campana) y los
//     usuarios registrados (siempre en la esquina).
//   · «Hoy»: una franja con los retos de hoy, la racha, tu saldo y, si la hay, la última partida de
//     «Jugar» para seguir.
//   · Tus lockes en marcha (uno a la vista y «Ver todos»): pulsando uno se va a él en «Lockes».
//   · Novedades y avisos juntos: los avisos fijados («Ya lo he leído» los quita hasta que cambien)
//     y las novedades, tantas como quepan.
//   · A la derecha: los amigos conectados (cinco y «+N») y un cuadro para mandar sugerencias.
//
// Sin sesión, en vez de todo eso, la portada: qué es la web en una frase, «Crear un locke» e «Iniciar sesión»
// (igual de grandes) y, debajo, las secciones que se pueden probar sin cuenta.

import { totalDeAvisos, alCambiarAvisos } from "../avisos.js";
import { icono } from "../comun/iconos.js";
import { escaparHTML } from "../comun/utilidades.js";
import { marcoDe, claseMarco, claseMarcoDe } from "../comun/fichas.js";
import { t, segunIdioma, LOCALE } from "../comun/idioma.js";
import { hayNube, usuarioActual, alCambiarSesion, seSabeLaSesion } from "../comun/nube.js";
import { nombreJuegoJugado } from "../comun/campo-juego.js";
import { caraDePokemon } from "../comun/elegir-equipo.js";
import {
  miPerfil, alCambiarMiPerfil, amigosAceptados, solicitudesRecibidas, alCambiarAmistades,
  perfilesDeAmigos, alCambiarPerfilesAmigos, colorDeTipo, totalDeUsuarios, alCambiarTotalDeUsuarios, perfilesDe,
  seSabenLasAmistades
} from "../comun/perfiles.js";
import { estaConectado, alCambiarPresencia, conectadosAhora, escucharTodosLosConectados } from "../comun/presencia.js";
import { miRol } from "../comun/foro.js";
import {
  alCambiarLockes, misLockes, invitacionesALockes, estadoDe, estaEliminado, victoriasDe,
  seSabenLosLockes
} from "../comun/lockes.js";
import { estaArchivado } from "../comun/archivo-lockes.js";
import { irA } from "../navegacion.js";
import { medallasDelLocke, rotuloDeMedallas } from "../comun/medallas.js";
import { leer, escribir } from "../comun/almacen.js";
import { agrupar } from "../comun/agrupar.js";
import { saldo, rachaDe, bonoRacha, hoy, lunesDe } from "../comun/fichas.js";
import { estadoDe as estadoDeReto, TODOS_LOS_RETOS } from "../juegos/comun.js";
import { listaDePartidas } from "../jugar/partidas.js";

let seccion = null;

const MAX_LOCKES = 12; // los que se pintan; a la vista, los que caben (ajustarListas; el resto, en «Ver todos»)
const MAX_CARAS = 3; // las caras de jugadores en cada locke en marcha (si son más, «+n» en la última)
const NOVEDADES_MIN_FILAS = 2; // las filas de novedades que se respetan al dar sitio a más lockes
const AMIGOS_A_LA_VISTA = 5; // los conectados que salen; si hay más, un «+N»
const HUECOS_DE_AMIGOS = 5; // sin nadie conectado: las caras (apagadas) o los huecos que salen
const CLAVE_AVISOS_LEIDOS = "poketeams-avisos-leidos-v1";
const CLAVE_JUGAR = "poketeams-jugar-v1"; // lo que se le pide a «Jugar» al llegar (js/jugar/index.js)

// El número de registrados solo sale a partir de aquí (con pocos, queda peor que no ponerlo).
// Para esconderlo del todo, súbelo a un número que no se vaya a alcanzar.
const MINIMO_REGISTRADOS = 50;

// Página de donaciones (Ko-fi). Vacía, no sale el botón. Para activarlo: pon aquí tu enlace,
// p. ej. "https://ko-fi.com/tu_usuario".
const URL_DONAR = "";

// ---------- Avisos (los escribe el desarrollador; los ven todos) ----------
//
// AVISOS: un punto cada uno, con su icono (de js/comun/iconos.js) y un color en «r, g, b». El texto
// admite HTML (<b>, <a>...). Cada texto va en español (es) y en inglés (en); si falta el inglés,
// sale en español. Con sesión van fijados dentro de «Novedades y avisos» y «Ya lo he leído» los
// esconde hasta que cambie alguno (se recuerda en este navegador); sin sesión no salen.

const AVISOS = [
  {
    icono: "mezclar", color: "160, 205, 80",
    es: `El <b>Randomizer</b> funciona con ROMs de <b>GBA, NDS, 3DS y Switch</b>, y necesitas las tuyas.`,
    en: `The <b>Randomizer</b> works with <b>GBA, NDS, 3DS and Switch</b> ROMs, and you need your own.`
  },
  {
    icono: "enlace", color: "224, 90, 74",
    es: `Puedes <b>vincular tu partida</b> a un locke y se apunta todo solo.`,
    en: `You can <b>link your save file</b> to a locke and everything is recorded automatically.`
  },
  {
    icono: "ayuda", color: "106, 159, 224",
    es: `¿Dudas? Las <b>preguntas frecuentes</b> están en el <b>«?»</b> del menú (en el móvil, en «Más»).`,
    en: `Questions? The <b>FAQ</b> is under the <b>“?”</b> in the menu (on mobile, under “More”).`
  },
  {
    icono: "aviso", color: "240, 196, 60",
    es: `La web está en <b>desarrollo</b>: si algo falla, cuéntamelo en sugerencias.`,
    en: `The site is <b>in development</b>: if something breaks, tell me in the suggestions box.`
  }
];

// Una firma de los avisos: si cambian, vuelven a salir aunque se hayan marcado como leídos
function firmaAvisos() {
  const texto = AVISOS.map((aviso) => aviso.es).join("|");
  let h = 0;
  for (const letra of texto) h = (Math.imul(h, 31) + letra.charCodeAt(0)) | 0;
  return String(h);
}

const avisosLeidos = () => leer(CLAVE_AVISOS_LEIDOS, "") === firmaAvisos();

// ---------- Novedades ----------
//
// Lo último que ha salido. Se enseñan de la más nueva a la más vieja (se ordenan solas por fecha,
// abajo); las del mismo día, en el orden en que están aquí. Se lee de izquierda a derecha y fila a
// fila. En Inicio salen las que caben (ajustarListas) y todas en «Ver todas».
// Cada una lleva a su sección (vista) al pulsarla, con su icono y el color de esa sección. Mismo
// formato de textos que los avisos.

const NOVEDADES = [
  {
    fecha: "2027-01-02", vista: "lockes", icono: "lupa", color: "214, 88, 76",
    es: `<b>Buscar lockes</b>: ¿te falta gente? Enciende «Busca gente» al crear el tuyo y te pedirán plaza, o pídela tú en el de
      otro. Vale también para los torneos.`,
    en: `<b>Find lockes</b>: short on players? Turn on “Look for players” when you create yours and people will ask for a spot, or
      ask for one in someone else's. It works for tournaments too.`
  },
  // Guardada hasta que se lance el primer locke de la semana: entonces, quitarle las barras y ponerle la fecha de ese día
  // {
  //   fecha: "2027-01-02", vista: "lockes", icono: "calendario", color: "217, 138, 43",
  //   es: `<b>El locke de la semana</b>: un juego y unas normas iguales para todos, con chat y clasificación. Si te lo pasas con tu
  //     partida vinculada, te llevas <b>2000 Pokédólares</b>. Estará en «Buscar lockes».`,
  //   en: `<b>The locke of the week</b>: one game and one set of rules for everyone, with a chat and a leaderboard. Beat it with your
  //     save linked and you get <b>2000 Pokédollars</b>. You'll find it in “Find lockes”.`
  // },
  {
    fecha: "2027-01-01", vista: "lockes", icono: "deshacer", color: "214, 88, 76",
    es: `<b>Otro intento</b>: si pierdes un locke, empiézalo otra vez con todo igual y mira hasta dónde llegaste en cada uno.
      Y los que dejaste a medias se pueden <b>archivar</b> sin borrarlos.`,
    en: `<b>Another attempt</b>: if you lose a locke, start it again with everything the same and see how far you got each time.
      And the ones you left halfway can be <b>archived</b> without deleting them.`
  },
  {
    fecha: "2027-01-01", vista: "levelcaps", icono: "escudo", color: "0, 184, 169",
    es: `<b>Los equipos de los líderes</b> en Level caps: el próximo combate enseña sus Pokémon y su nivel. En los
      randomlockes no sale, para no estropear la sorpresa.`,
    en: `<b>Gym leaders' teams</b> in Level caps: the next battle shows their Pokémon and levels. In randomlockes it stays
      hidden, so the surprise isn't spoiled.`
  },
  {
    fecha: "2027-01-01", vista: "normas", icono: "libro", color: "205, 165, 100",
    es: `<b>Normas ya hechas</b>: empieza con las de un Clásico, un Hardcore, un Soul Link... y cambia lo que quieras. Y
      pásaselas a un amigo con un código.`,
    en: `<b>Ready-made rules</b>: start from a Classic, a Hardcore, a Soul Link... and change whatever you like. And give them
      to a friend with a code.`
  },
  {
    fecha: "2027-01-01", vista: "juegos", icono: "enviar", color: "76, 182, 92",
    es: `<b>Comparte tus resultados</b>: una imagen con cómo te ha ido en todos los retos del día, sin decir las respuestas.`,
    en: `<b>Share your results</b>: a picture with how you did in all of today's challenges, without giving away the answers.`
  },
  {
    fecha: "2027-01-01", vista: "equipos", icono: "imagen", color: "64, 112, 214",
    es: `<b>Tu equipo en una imagen</b>: con sus ataques, objetos y habilidades, para copiarla o descargarla.`,
    en: `<b>Your team as a picture</b>: with its moves, items and abilities, to copy or download.`
  },
  {
    fecha: "2027-01-01", vista: "calculadora", icono: "calculadora", color: "155, 110, 230",
    es: `<b>Campos, Trampa Rocas y púas</b> en la calculadora: cuánto pierde el rival solo por entrar y si así cae.`,
    en: `<b>Terrains, Stealth Rock and Spikes</b> in the calculator: how much the rival loses just by coming in and whether that
      finishes it.`
  },
  {
    fecha: "2027-01-01", vista: "overlays", icono: "capas", color: "230, 90, 175",
    es: `<b>Los overlays encuadran mejor</b>: los Pokémon y los líderes salen centrados y de un tamaño parecido, tengan la forma que tengan, y el
      número de vidas queda centrado en cualquier figura.`,
    en: `<b>Overlays frame better</b>: Pokémon and gym leaders come out centred and at a similar size, whatever their shape, and the number of
      lives is centred in any shape.`
  },
  {
    fecha: "2027-01-01", vista: "amigos", icono: "amigos", color: "80, 190, 215",
    es: `<b>A qué juegan tus amigos</b>: en los lockes de su ficha, los que tiene en marcha salen los primeros, con «En curso».`,
    en: `<b>What your friends are playing</b>: among the lockes on their card, the ones they have going come first, marked “In progress”.`
  },
  {
    fecha: "2026-12-30", vista: "randomizer", icono: "mega", color: "160, 205, 80",
    es: `<b>Más generaciones en Negro 2 y Blanco 2</b>: al randomizar, añade los Pokémon, ataques y habilidades de la 6.ª a
      la 9.ª, con megaevoluciones y tipo Hada. Solo hace falta la ROM de tu juego. También puede seguirte tu Pokémon
      por el mapa.`,
    en: `<b>More generations in Black 2 and White 2</b>: when randomizing, add the Pokémon, moves and abilities from
      generations 6 to 9, with Mega Evolutions and the Fairy type. You only need your game's ROM. Your Pokémon can also
      follow you on the map.`
  },
  {
    fecha: "2026-12-30", vista: "lockes", icono: "intercambiar", color: "214, 88, 76",
    es: `<b>Intercambio prodigioso</b> en tu partida: da un Pokémon y recibe otro al azar. Puede ser cualquiera, de fuerza
      similar o de primera etapa, y venir con la habilidad y los ataques también al azar.`,
    en: `<b>Wonder Trade</b> in your save: give a Pokémon and get a random one. It can be any of them, one of similar
      strength or a first stage, and its ability and moves can be random too.`
  },
  {
    fecha: "2026-12-30", vista: "overlays", icono: "capas", color: "230, 90, 175",
    es: `<b>Overlays con más vida</b>: una pestaña de animaciones para probarlas antes de emitir, estilos nuevos y más
      trabajados, y formas y letreros que se montan por capas.`,
    en: `<b>Livelier overlays</b>: an animations tab to try them before going live, new and more detailed styles, and
      shapes and signs built in layers.`
  },
  {
    fecha: "2026-12-30", vista: "lockes", icono: "bandera", color: "214, 88, 76",
    es: `<b>Las pruebas de Alola</b> en tus lockes de Sol / Luna y Ultrasol / Ultraluna, en el sitio de las medallas: con la
      partida vinculada se encienden solas y, si no, se marcan pulsándolas.`,
    en: `<b>Alola's trials</b> in your Sun / Moon and Ultra Sun / Ultra Moon lockes, where the badges go: with your save linked
      they light up on their own and, if not, click them to mark them.`
  },
  {
    fecha: "2026-12-27", vista: "lockes", icono: "enlace", color: "214, 88, 76",
    es: `<b>Invita con un enlace</b> a tus lockes: quien lo abra entra, aunque no seáis amigos y aunque todavía no tenga
      cuenta. Lo sacas al crear el locke o al editarlo.`,
    en: `<b>Invite with a link</b> to your lockes: whoever opens it joins, even if you aren't friends and even if they
      don't have an account yet. Get it when creating the locke or editing it.`
  },
  {
    fecha: "2026-12-26", vista: "lucha", icono: "consola", color: "196, 88, 34",
    es: `<b>Practica contra la máquina</b> en Combates: tres dificultades, con un equipo al azar o con uno de los
      tuyos, y con las reglas de tu locke. No cuenta para nada y no hace falta cuenta.`,
    en: `<b>Practice against the computer</b> in Battles: three difficulties, against a random team or one of
      yours, with your locke's rules. It doesn't count for anything and you don't need an account.`
  },
  {
    fecha: "2026-12-26", vista: "calculadora", icono: "calculadora", color: "155, 110, 230",
    es: `<b>Calculadora por juego</b>: elige el juego o uno de tus lockes y calcula con las reglas de su generación y,
      si está randomizada, con los Pokémon de tu ROM. También en «Analizar» y en «Buscar equipo».`,
    en: `<b>Calculator by game</b>: pick the game or one of your lockes and it uses that generation's rules and, if it's
      randomized, the Pokémon in your ROM. In “Analyse” and “Find a team” too.`
  },
  {
    fecha: "2026-12-26", vista: "lockes", icono: "enlace", color: "214, 88, 76",
    es: `<b>Soul Link</b> en los lockes: lo que capturáis en la misma zona queda unido y, si muere uno, la web avisa a
      los demás. El árbitro vigila ahora también el <b>monotipo</b>.`,
    en: `<b>Soul Link</b> in lockes: what you catch in the same area is linked and, if one dies, the site tells the
      others. The referee now watches <b>monotype</b> rules too.`
  },
  {
    fecha: "2026-12-26", vista: "randomizer", icono: "mezclar", color: "160, 205, 80",
    es: `<b>Randomizer</b>: comparte tus normas con un código y, si quieres, descarga con la ROM un registro con todo lo
      que ha cambiado.`,
    en: `<b>Randomizer</b>: share your rules with a code and, if you like, download a log of everything that has
      changed with the ROM.`
  },
  {
    fecha: "2026-12-26", vista: "overlays", icono: "campana", color: "230, 90, 175",
    es: `<b>Avisos animados</b> en Overlays: un cartel entra en tu directo cuando cae un Pokémon o ganas una medalla.`,
    en: `<b>Animated alerts</b> in Overlays: a banner enters your stream when a Pokémon falls or you win a badge.`
  },
  {
    fecha: "2026-12-26", vista: "overlays", icono: "encajar", color: "230, 90, 175",
    es: `<b>Overlays</b>: cada Pokémon se coloca solo con la cara hacia el centro de su hueco, y todos de un tamaño
      parecido. Y si separas su imagen, la mueves por dentro de la caja o la sacas entera.`,
    en: `<b>Overlays</b>: each Pokémon places itself with its face towards the centre of its frame, all of a similar
      size. And if you split its image, you can move it inside the box or take it out whole.`
  },
  {
    fecha: "2026-12-23", vista: "overlays", icono: "capas", color: "230, 90, 175",
    es: `El editor de <b>Overlays</b>, nuevo de arriba abajo: herramientas de dibujo, capas con efectos y
      máscaras, cada imagen se mueve dentro de su hueco y cada Pokémon del equipo puede tener su fondo y sus efectos.`,
    en: `The <b>Overlays</b> editor, rebuilt from top to bottom: drawing tools, layers with effects and masks,
      images you can move inside their frame, and a background and effects of its own for each Pokémon in your team.`
  },
  {
    fecha: "2026-12-23", vista: "overlays", icono: "paleta", color: "230, 90, 175",
    es: `<b>Overlays</b>: diseños para cada consola que aprovechan toda la pantalla, 32 temas y varias
      maneras de enseñar el equipo, las vidas, las medallas o el cementerio.`,
    en: `<b>Overlays</b>: layouts for each console that use the whole screen, 32 themes and several ways to
      show your team, lives, badges or graveyard.`
  },
  {
    fecha: "2026-12-15", vista: "randomizer", icono: "mezclar", color: "160, 205, 80",
    es: `<b>Randomizer de Boundless Black 2</b>: todo lo que trae el hack (Pokémon de la 1.ª a la 9.ª
      generación, sus objetos, sus MT nuevas, megapiedras y tiendas) se randomiza como lo demás.`,
    en: `<b>Boundless Black 2 Randomizer</b>: everything the hack adds (Pokémon from Gen 1 to 9, its items,
      its new TMs, Mega Stones and shops) is randomized like the rest.`
  },
  {
    fecha: "2026-12-15", vista: "randomizer", icono: "mochila", color: "160, 205, 80",
    es: `En Boundless Black 2 ya puedes usar la <b>Bolsa</b> contra entrenadores y líderes, aunque no
      juegues en Fácil (opción del Randomizer).`,
    en: `In Boundless Black 2 you can now use the <b>Bag</b> against trainers and gym leaders, even if you
      don't play on Easy (a Randomizer option).`
  },
  {
    fecha: "2026-12-15", vista: "randomizer", icono: "mega", color: "160, 205, 80",
    es: `<b>Randomizer</b>: el Pokémon de un entrenador que megaevoluciona se puede cambiar por otro que
      también megaevolucione, con su megapiedra (X / Y, Rubí Omega / Zafiro Alfa y Boundless).`,
    en: `<b>Randomizer</b>: a trainer's Pokémon that Mega Evolves can be swapped for another one that also
      Mega Evolves, with its Mega Stone (X / Y, Omega Ruby / Alpha Sapphire and Boundless).`
  },
  {
    fecha: "2026-12-15", vista: "lockes", icono: "bandera", color: "214, 88, 76",
    es: `Las tarjetas de <b>Lockes</b> enseñan todas las medallas del juego, encendidas las que ya tienes.`,
    en: `<b>Locke</b> cards show all the game's badges, lit up the ones you already have.`
  },
  {
    fecha: "2026-12-11", vista: "lockes", icono: "enlace", color: "214, 88, 76",
    es: `Nuevo juego: <b>Pokémon Boundless Black 2</b>. Vincula y edita tu partida, con sus rutas y sus
      level caps.`,
    en: `New game: <b>Pokémon Boundless Black 2</b>. Link and edit your save, with its routes and level
      caps.`
  },
  {
    fecha: "2026-12-11", vista: "inicio", icono: "refrescar", color: "231, 76, 60",
    es: `Al <b>recargar</b> la página vuelves a donde estabas: la misma pestaña, el mismo amigo, el mismo
      locke...`,
    en: `When you <b>reload</b> the page you're back where you were: the same tab, the same friend, the same
      locke...`
  },
  {
    fecha: "2026-12-11", vista: "lockes", icono: "imagen", color: "214, 88, 76",
    es: `La <b>crónica</b> de un locke terminado estrena imagen para compartir, bordada como la web.`,
    en: `A finished locke's <b>recap</b> has a new image to share, embroidered like the site.`
  },
  {
    fecha: "2026-12-10", vista: "tienda", icono: "tienda", color: "200, 118, 74",
    es: `<b>Tienda</b>: marcos animados nuevos (Corona real, Sakura, Órbita, Arrecife...), títulos de cada
      región y más diseños y efectos para la ruleta, cada cosa en su estante.`,
    en: `<b>Shop</b>: new animated frames (Royal crown, Sakura, Orbit, Reef...), titles for every region and
      more designs and effects for the wheel, each in its own shelf.`
  },
  {
    fecha: "2026-12-10", vista: "calculadora", icono: "calculadora", color: "155, 110, 230",
    es: `La <b>Calculadora</b> calcula los ataques de potencia variable (Patada Baja, Giro Bola, Azote,
      Estallido...) con cómo están los dos Pokémon.`,
    en: `The <b>Calculator</b> works out variable-power moves (Low Kick, Gyro Ball, Flail, Eruption...)
      from how both Pokémon are.`
  },
  {
    fecha: "2026-12-09", vista: "inicio", icono: "casa", color: "231, 76, 60",
    es: `La web, en <b>francés, italiano y portugués</b>.`,
    en: `The site, in <b>French, Italian and Portuguese</b>.`
  },
  {
    fecha: "2026-12-09", vista: "lucha", icono: "lucha", color: "196, 88, 34",
    es: `<b>Combates dobles</b> en «Combates».`,
    en: `<b>Double battles</b> in “Battles”.`
  },
  {
    fecha: "2026-12-09", vista: "juegos", icono: "mando", color: "76, 182, 92",
    es: `<b>Juegos con amigos</b> nuevos: Contrarreloj de tipos y Grito a dos.`,
    en: `New <b>games with friends</b>: Type time attack and Cry duel.`
  },
  {
    fecha: "2026-12-09", vista: "equipos", icono: "estrella", color: "64, 112, 214",
    es: `<b>Buscar equipo</b> y «Para mejorarlo», más listos: objetos y ataques que casan, otras opciones
      para cada Pokémon y solo evoluciones que existen en tu juego.`,
    en: `<b>Find a team</b> and “To improve it”, smarter: items and moves that fit together, other
      options for each Pokémon and only evolutions that exist in your game.`
  },
  {
    fecha: "2026-12-09", vista: "randomizer", icono: "mezclar", color: "160, 205, 80",
    es: `<b>Randomizer</b> con opciones nuevas: captura más fácil, banear ataques malos y datos de los
      ataques al azar (potencia, precisión y tipo).`,
    en: `<b>Randomizer</b> with new options: easier catching, ban bad moves and random move data (power,
      accuracy and type).`
  },
  {
    fecha: "2026-12-09", vista: "overlays", icono: "capas", color: "230, 90, 175",
    es: `<b>Overlays</b> con temas bordados: Bosque, Noche, Fuego, Mar y Nieve.`,
    en: `<b>Overlays</b> with embroidered themes: Forest, Night, Fire, Sea and Snow.`
  },
  {
    fecha: "2026-12-09", vista: "tienda", icono: "huevo", color: "200, 118, 74",
    es: `<b>Huevo shiny</b> en la Tienda: un shiny seguro, de uno que aún no tengas.`,
    en: `<b>Shiny egg</b> in the Shop: a guaranteed shiny, of one you don't have yet.`
  },
  {
    fecha: "2026-12-09", vista: "logros", icono: "trofeo", color: "241, 196, 15",
    es: `Logro nuevo, <b>Intocable</b>: pásate la ROM de un locke sin perder ni una vida.`,
    en: `New achievement, <b>Untouchable</b>: beat a locke's ROM without losing a single life.`
  },
  {
    fecha: "2026-12-08", vista: "inicio", icono: "casa", color: "231, 76, 60",
    es: `La web en el <b>móvil</b>, como una app: letra más grande, ventanas que salen desde abajo y
      listas que se abren en su propia pantalla.`,
    en: `The site on <b>mobile</b>, like an app: bigger text, windows that slide up from the bottom and
      lists that open on their own screen.`
  },
  {
    fecha: "2026-12-08", vista: "juegos", icono: "mando", color: "76, 182, 92",
    es: `Reto diario nuevo: <b>¿De qué región es?</b>`,
    en: `New daily challenge: <b>Which region is it from?</b>`
  },
  {
    fecha: "2026-12-03", vista: "tienda", icono: "tienda", color: "200, 118, 74",
    es: `Los fondos de la <b>Tienda</b>, bordados: cada uno con su tela y sus costuras.`,
    en: `The <b>Shop</b> backgrounds, embroidered: each with its own fabric and stitching.`
  },
  {
    fecha: "2026-12-02", vista: "tienda", icono: "estrella", color: "200, 118, 74",
    es: `Los marcos de foto y los títulos, <b>bordados</b>: con su hilo y su costura, a juego con la web.`,
    en: `Photo frames and titles, <b>embroidered</b>: with their thread and stitching, to match the site.`
  },
  {
    fecha: "2026-12-02", vista: "lockes", icono: "ojo", color: "214, 88, 76",
    es: `<b>Lockes</b> «A la vista»: si quien lo crea lo enciende, todos veis el equipo y
      las capturas de los demás.`,
    en: `<b>Lockes</b> “In the open”: if the creator turns it on, you all see each other's team and
      catches.`
  },
  {
    fecha: "2026-12-02", vista: "foro", icono: "mensaje", color: "196, 128, 214",
    es: `<b>Foro</b>: añade una imagen a tus respuestas, con el botón o pegándola.`,
    en: `<b>Forum</b>: add a picture to your replies, with the button or by pasting it.`
  },
  {
    fecha: "2026-11-26", vista: "lucha", icono: "trofeo", color: "196, 88, 34",
    es: `<b>Torneos</b> de 4 u 8 jugadores en «Combates».`,
    en: `<b>Tournaments</b> for 4 or 8 players in “Battles”.`
  },
  {
    fecha: "2026-11-26", vista: "foro", icono: "mensaje", color: "196, 128, 214",
    es: `<b>Foro</b>: me gusta, encuestas y etiquetas en los hilos.`,
    en: `<b>Forum</b>: likes, polls and tags in threads.`
  },
  {
    fecha: "2026-11-26", vista: "juegos", icono: "mando", color: "76, 182, 92",
    es: `<b>Juegos con amigos</b> con apuesta: jugaos Pokédólares.`,
    en: `<b>Games with friends</b> with a bet: play for Pokédollars.`
  },
  {
    fecha: "2026-11-26", vista: "equipos", icono: "potencial", color: "64, 112, 214",
    es: `En un randomlocke, el <b>analizador</b> marca los Pokémon con potencial (les falta nivel o
      evolucionar) y lee las MT de tu mod, también de 3DS y Switch.`,
    en: `In a randomlocke, the <b>analyzer</b> flags Pokémon with potential (they need levels or to evolve)
      and reads your mod's TMs, also from 3DS and Switch.`
  },
  {
    fecha: "2026-11-27", vista: "inicio", icono: "casa", color: "231, 76, 60",
    es: `La web estrena <b>estilo</b>: todo hecho de parches cosidos, como los de una mochila, con sus
      costuras y su relieve.`,
    en: `The site has a new <b>look</b>: everything made of sewn-on patches, like the ones on a backpack,
      with their stitching and relief.`
  },
  {
    fecha: "2026-11-27", vista: "inicio", icono: "ayuda", color: "231, 76, 60",
    es: `<b>Tutoriales</b> en cada sección: la primera vez que entras en una, te enseña cómo funciona.`,
    en: `<b>Tutorials</b> in every section: the first time you open one, it shows you how it works.`
  },
  {
    fecha: "2026-11-27", vista: "overlays", icono: "capas", color: "230, 90, 175",
    es: `Nueva sección <b>Overlays</b>: crea overlays para OBS con los datos de tu locke en directo.`,
    en: `New <b>Overlays</b> section: make OBS overlays with your locke's live data.`
  },
  {
    fecha: "2026-11-27", vista: "ruleta", icono: "ruleta", color: "240, 150, 60",
    es: `<b>Ruleta</b>: cambia su diseño y su efecto desde la propia ruleta, con el lápiz.`,
    en: `<b>Wheel</b>: change its design and effect right from the wheel, with the pencil.`
  },
  {
    fecha: "2026-11-27", vista: "levelcaps", icono: "escudo", color: "0, 184, 169",
    es: `<b>Level caps</b> renovado: el próximo combate resaltado y tu progreso, tus medallas y el
      multiplicador siempre a la vista.`,
    en: `Revamped <b>Level caps</b>: the next battle highlighted, and your progress, badges and multiplier
      always in sight.`
  },
  {
    fecha: "2026-11-27", vista: "amigos", icono: "amigos", color: "80, 190, 215",
    es: `La ficha de cada amigo en <b>Amigos</b>, más amplia: equipos más grandes, su colección entera y
      sus logros con el total.`,
    en: `Each friend's card in <b>Friends</b>, roomier: bigger teams, their whole collection and their
      achievements with the total.`
  },
  {
    fecha: "2026-11-27", vista: "juegos", icono: "mando", color: "76, 182, 92",
    es: `<b>Juegos con amigos</b>: arriba, los amigos con los que más juegas, y el resultado de cada
      partida a la vista.`,
    en: `<b>Games with friends</b>: the friends you play with most at the top, and each game's result in
      sight.`
  },
  {
    fecha: "2026-11-27", vista: "pokedex", icono: "pokedex", color: "232, 82, 110",
    es: `<b>Inicio</b> y la <b>Pokédex</b> se abren mucho más rápido.`,
    en: `<b>Home</b> and the <b>Pokédex</b> open much faster.`
  },
  {
    fecha: "2026-11-26", vista: "juegos", icono: "mando", color: "76, 182, 92",
    es: `<b>¿En qué evoluciona?</b> ahora es contrarreloj: 30 segundos para las 6 preguntas.`,
    en: `<b>What does it evolve into?</b> is now against the clock: 30 seconds for all 6 questions.`
  },
  {
    fecha: "2026-11-23", vista: "ruleta", icono: "ruleta", color: "240, 150, 60",
    es: `<b>Ruleta</b> nueva: con luces, clavijas y el logo en el centro. Gírala arrastrándola con el
      ratón o el dedo, o con Espacio.`,
    en: `New <b>Wheel</b>: with lights, pegs and the logo in the middle. Spin it by dragging it with your
      mouse or finger, or with Space.`
  },
  {
    fecha: "2026-11-20", vista: "inicio", icono: "casa", color: "231, 76, 60",
    es: `NuzTheLocke estrena <b>logo</b>.`,
    en: `NuzTheLocke has a new <b>logo</b>.`
  },
  {
    fecha: "2026-11-20", vista: "tienda", icono: "tienda", color: "200, 118, 74",
    es: `<b>Tienda</b> renovada: pruébate fondos, marcos, títulos y el color de tu perfil antes de
      comprarlos, y mira las ofertas del día.`,
    en: `Revamped <b>Shop</b>: try on backgrounds, frames, titles and your profile colour before buying
      them, and check the daily deals.`
  },
  {
    fecha: "2026-11-20", vista: "jugar", icono: "consola", color: "186, 62, 102",
    es: `<b>Jugar</b> renovado: tu última partida a lo grande, con tu equipo, tus cajas y tus caídos, y
      los amigos que emiten en directo.`,
    en: `Revamped <b>Play</b>: your latest game up front, with your team, boxes and fallen Pokémon, plus
      friends who are streaming live.`
  },
  {
    fecha: "2026-11-20", vista: "lucha", icono: "lucha", color: "196, 88, 34",
    es: `<b>Combates</b> renovado: tu marcador, tus rivales y los combates pendientes de tus lockes,
      todo a la vista.`,
    en: `Revamped <b>Battles</b>: your record, your rivals and the pending battles from your lockes, all
      in view.`
  },
  {
    fecha: "2026-11-19", vista: "juegos", icono: "mando", color: "76, 182, 92",
    es: `<b>Juegos con amigos</b>: ¿Quién es quién?, Cromos de estadísticas, Duelo de siluetas y Dibuja ese Pokémon.`,
    en: `<b>Games with friends</b>: Guess Who?, Stat cards, Silhouette duel and Draw that Pokémon.`
  },
  {
    fecha: "2026-11-19", vista: "lockes", icono: "bandera", color: "214, 88, 76",
    es: `<b>Lockes</b> con apuesta: al crearlo, apostad Pokédólares y el que gane se lleva el bote. Y si
      ya no puedes más, ríndete.`,
    en: `<b>Lockes</b> with a bet: when creating one, bet Pokédollars and the winner takes the pot. And if
      you can't go on, surrender.`
  },
  {
    fecha: "2026-11-19", vista: "randomizer", icono: "mezclar", color: "160, 205, 80",
    es: `En un randomlocke, la <b>bolsa</b> enseña las MT de verdad de tu ROM y el <b>analizador</b> te
      recomienda las que tienes.`,
    en: `In a randomlocke, the <b>bag</b> shows the real TMs from your ROM and the <b>analyzer</b>
      recommends the ones you have.`
  },
  {
    fecha: "2026-11-18", vista: "amigos", icono: "amigos", color: "80, 190, 215",
    es: `<b>Amigos</b> renovado: tu lista a un lado (quién está conectado y a qué juega) y, al otro, su
      perfil entero con vuestro cara a cara y los lockes que jugáis juntos.`,
    en: `Revamped <b>Friends</b>: your list on one side (who's online and what they're playing) and, on the
      other, their full profile with your head to head and the lockes you play together.`
  },
  {
    fecha: "2026-11-17", vista: "lucha", icono: "lucha", color: "196, 88, 34",
    es: `<b>Combates</b> con más opciones: apuesta Pokédólares, juega con tiempo por turno y mira los
      combates de tus amigos. En un randomlocke, cada Pokémon lucha con los tipos y estadísticas de tu ROM.`,
    en: `<b>Battles</b> get more options: bet Pokédollars, play with a turn timer and watch your friends'
      battles. In a randomlocke, each Pokémon fights with the types and stats from your ROM.`
  },
  {
    fecha: "2026-11-17", vista: "jugar", icono: "consola", color: "186, 62, 102",
    es: `Tus partidas de <b>Jugar</b> se guardan en tu cuenta: sigue en otro dispositivo eligiendo
      la ROM otra vez.`,
    en: `Your <b>Play</b> games are saved to your account: carry on on another device by choosing the
      ROM again.`
  },
  {
    fecha: "2026-11-18", vista: "ruleta", icono: "ruleta", color: "240, 150, 60",
    es: `<b>Ruleta</b>: añade Pokémon u objetos con su dibujo y dale a cada opción más casillas para
      que salga más.`,
    en: `<b>Wheel</b>: add Pokémon or items with their picture and give each option more slots so it
      comes up more often.`
  },
  {
    fecha: "2026-11-18", vista: "logros", icono: "trofeo", color: "241, 196, 15",
    es: `<b>Logros</b> en forma de álbum: un índice con lo que llevas de cada categoría.`,
    en: `<b>Achievements</b> as an album: an index with your progress in each category.`
  },
  {
    fecha: "2026-11-17", vista: "lockes", icono: "bandera", color: "214, 88, 76",
    es: `Editar la partida, con pestaña nueva de <b>Eventos</b>: cambia el dinero, los PB, las fichas o los vatios,
      activa la Pokédex Nacional o complétala entera, como en PKHeX.`,
    en: `Editing your save gets a new <b>Events</b> tab: change your money, BP, coins or watts, unlock
      the National Pokédex or complete it, like in PKHeX.`
  },
  {
    fecha: "2026-11-15", vista: "lockes", icono: "enlace", color: "214, 88, 76",
    es: `Nuevo juego: <b>Pokémon Añil</b>. Vincula y edita tu partida; sus Pokémon propios salen en la
      Pokédex y se pueden usar en «Combates».`,
    en: `New game: <b>Pokémon Añil</b>. Link and edit your save; its own Pokémon show up in the Pokédex
      and can be used in “Battles”.`
  },
  {
    fecha: "2026-11-13", vista: "lockes", icono: "espadas", color: "214, 88, 76",
    es: `<b>Lockes</b> renovados: tarjetas con las medallas de cada uno, invitaciones que se aceptan con un
      clic y un panel de actividad con <b>chat del locke</b>.`,
    en: `Revamped <b>Lockes</b>: cards with everyone's badges, invitations you accept in one click and an
      activity panel with a <b>locke chat</b>.`
  },
  {
    fecha: "2026-11-13", vista: "normas", icono: "libro", color: "205, 165, 100",
    es: `Nuevo creador de <b>Normas</b>: variantes (Hardcore, Monotipo, Wedlocke, Egglocke, Wonderlocke...),
      cláusulas y normas tuyas; el árbitro vigila las que puede.`,
    en: `New <b>Rules</b> builder: variants (Hardcore, Monotype, Wedlocke, Egglocke, Wonderlocke...), clauses
      and your own rules; the referee watches the ones it can.`
  },
  {
    fecha: "2026-11-15", vista: "pokedex", icono: "pokedex", color: "232, 82, 110",
    es: `La <b>Pokédex</b> tiene ficha: debilidades, evolución y los ataques que aprende (por nivel, MT, tutor
      o huevo), y desde ella, al equipo o a la calculadora.`,
    en: `The <b>Pokédex</b> has a details card: weaknesses, evolution and the moves it learns (by level, TM,
      tutor or egg), and from there, to your team or the calculator.`
  },
  {
    fecha: "2026-11-13", vista: "randomizer", icono: "mezclar", color: "160, 205, 80",
    es: `<b>Randomizer</b> renovado: empieza con un estilo (Randomlocke clásico, Solo salvajes, Caos total),
      revisa lo que va a cambiar antes de descargar y prueba «Esenciales baratos».`,
    en: `Revamped <b>Randomizer</b>: start from a style (Classic randomlocke, Wild only, Total chaos), check
      what will change before downloading and try “Cheap essentials”.`
  },
  {
    fecha: "2026-11-13", vista: "rutas", icono: "mapa", color: "82, 183, 136",
    es: `En <b>Rutas</b> ves en cada zona si tus compañeros del locke ya han capturado ahí (o lo intentaron).`,
    en: `In <b>Routes</b> you see in each area whether your locke partners have already caught there (or tried).`
  },
  {
    fecha: "2026-11-15", vista: "equipos", icono: "estrella", color: "64, 112, 214",
    es: `<b>Buscar equipo</b>: fija con el candado a los que quieres sí o sí, deja fuera a otros y compáralos
      «Sin contar el nivel».`,
    en: `<b>Find a team</b>: lock in the ones you want no matter what, leave others out and compare them
      “Ignore level”.`
  },
  {
    fecha: "2026-11-12", vista: "inicio", icono: "casa", color: "231, 76, 60",
    es: `La web, <b>adaptada al móvil</b>: las secciones de más uso en una barra abajo y el resto en «Más».
      «Atrás» ya no te saca de la web, y las preguntas frecuentes («?») tienen buscador.`,
    en: `The site, <b>adapted for mobile</b>: the most used sections in a bar at the bottom and the rest under
      “More”. “Back” no longer takes you out of the site, and the FAQ (“?”) has a search box.`
  },
  {
    fecha: "2026-11-12", vista: "foro", icono: "mensaje", color: "196, 128, 214",
    es: `<b>Foro</b> renovado: responde a un mensaje concreto (y a quien le respondas le llega a la
      campana), pide unirte a los grupos de «Busco compañeros» y silencia los hilos que no te interesen.`,
    en: `Revamped <b>Forum</b>: reply to a specific message (they get it in their bell), ask to join
      «Looking for players» groups and mute threads you don't care about.`
  },
  {
    fecha: "2026-11-12", vista: "tienda", icono: "tienda", color: "200, 118, 74",
    es: `La <b>Tienda</b> y los huevos tienen su propia sección. Y ahora terminar un locke da
      Pokédólares: 500 al ganador, 300 al segundo, 150 al tercero y 50 al resto (también los que ya acabaste).`,
    en: `The <b>Shop</b> and eggs have their own section. And finishing a locke now gives Pokédollars:
      500 to the winner, 300 to second, 150 to third and 50 to everyone else (also the ones you already finished).`
  },
  {
    fecha: "2026-11-02", vista: "lucha", icono: "lucha", color: "196, 88, 34",
    es: `Nueva sección <b>Combates</b>: reta a un amigo y combatid sin salir de la web,
      también en los combates de tus lockes.`,
    en: `New <b>Battles</b> section: challenge a friend and battle without leaving the
      site, also in your lockes' battles.`
  },
  {
    fecha: "2026-11-02", vista: "lockes", icono: "enlace", color: "214, 88, 76",
    es: `Nuevo juego: <b>Pokémon GS Vitro</b>. Vincula y edita tu partida, con sus rutas y sus
      level caps.`,
    en: `New game: <b>Pokémon GS Vitro</b>. Link and edit your save, with its routes and level
      caps.`
  },
  {
    fecha: "2026-10-29", vista: "jugar", icono: "consola", color: "186, 62, 102",
    es: `Nueva sección <b>Jugar</b>: juega a Rojo Fuego, Verde Hoja y los Pokémon de DS desde la web.
      Tu equipo y tus capturas se apuntan solos en el locke.`,
    en: `New <b>Play</b> section: play FireRed, LeafGreen and the DS Pokémon games in the browser.
      Your team and catches are recorded in your locke automatically.`
  },
  {
    fecha: "2026-10-26", vista: "foro", icono: "mensaje", color: "196, 128, 214",
    es: `Nueva sección <b>Foro</b>: busca compañeros para tu próximo locke, pide ayuda o charla, y
      habla en privado con tus amigos.`,
    en: `New <b>Forum</b> section: find partners for your next locke, ask for help or chat, and
      message your friends privately.`
  },
  {
    fecha: "2026-10-27", vista: "juegos", icono: "mando", color: "76, 182, 92",
    es: `Nueva sección <b>Juegos</b>: retos diarios (silueta, pistas, gritos...) que dan
      Pokédólares para la tienda y huevos para tu colección.`,
    en: `New <b>Games</b> section: daily challenges (silhouette, clues, cries...) that earn
      Pokédollars for the shop and eggs for your collection.`
  },
  {
    fecha: "2026-10-30", vista: "jugar", icono: "directo", color: "186, 62, 102",
    es: `<b>En directo</b>: emite tu partida de «Jugar» y tus amigos la ven con sonido y chat.`,
    en: `<b>Live</b>: stream your “Play” game and your friends watch it with sound and chat.`
  },
  {
    fecha: "2026-10-30", vista: "lockes", icono: "espadas", color: "214, 88, 76",
    es: `<b>Combates en Showdown</b>: en los combates de un locke, copia tu equipo y abre Showdown
      para retar a tu rival.`,
    en: `<b>Showdown battles</b>: in a locke's battles, copy your team and open Showdown to
      challenge your rival.`
  },
  {
    fecha: "2026-10-30", vista: "jugar", icono: "ajustes", color: "186, 62, 102",
    es: `«Jugar» renovado: velocidad, volumen, <b>cambiar teclas</b>, filtro de pantalla y cómo
      ver las dos pantallas de DS.`,
    en: `“Play” revamped: speed, volume, <b>key remapping</b>, screen filter and how to show the
      two DS screens.`
  },
  {
    fecha: "2026-10-29", vista: "randomizer", icono: "mezclar", color: "160, 205, 80",
    es: `<b>Randomizer de Rojo Fuego / Verde Hoja</b>, y «Randomizar y jugar» para empezar a jugar
      la ROM al momento.`,
    en: `<b>FireRed / LeafGreen Randomizer</b>, and “Randomize and play” to start playing the ROM
      right away.`
  }
];
// De la más nueva a la más vieja (sort es estable: las del mismo día quedan como están arriba)
NOVEDADES.sort((una, otra) => otra.fecha.localeCompare(una.fecha));

function fechaNovedad(fecha) {
  const [anio, mes, dia] = fecha.split("-").map(Number);
  return new Date(anio, mes - 1, dia).toLocaleDateString(LOCALE, { day: "numeric", month: "short" });
}

// En Inicio, sin la fecha (dos líneas como mucho); en «Ver todas», con ella
function plantillaNovedad(novedad, conFecha = false) {
  return `
    <li>
      <button class="inicio-novedad" data-vista="${novedad.vista}" style="--color-aviso: ${novedad.color}">
        <span class="inicio-aviso-icono">${icono(novedad.icono)}</span>
        <span class="inicio-novedad-texto">
          ${conFecha ? `<span class="inicio-novedad-fecha">${fechaNovedad(novedad.fecha)}</span>` : ""}
          ${segunIdioma(novedad.es, novedad.en)}
        </span>
      </button>
    </li>`;
}

// Novedades y avisos, juntos: los avisos fijados arriba y, debajo, las novedades en rejilla
function plantillaNovedades() {
  const fijados = AVISOS.length && !avisosLeidos()
    ? `<div class="inicio-fijado">
         <div class="inicio-fijado-cabeza">
           ${icono("chincheta")} ${t("PARA TENER EN CUENTA")}
           <button class="inicio-leido">${t("Ya lo he leído")}</button>
         </div>
         <ul class="inicio-fijado-lista">${AVISOS.map(
           (aviso) => `
             <li style="--color-aviso: ${aviso.color}">
               <span class="inicio-aviso-icono">${icono(aviso.icono)}</span>
               <span>${segunIdioma(aviso.es, aviso.en)}</span>
             </li>`
         ).join("")}</ul>
       </div>`
    : "";
  if (!NOVEDADES.length && !fijados) return "";
  return `
    <section class="inicio-bloque inicio-novedades">
      <h2>
        ${icono("estrella")} ${t("Novedades y avisos")}
        ${NOVEDADES.length ? `<button class="inicio-ver-todo inicio-novedades-todas">${t("Ver todas ({n})", { n: NOVEDADES.length })}${icono("derecha")}</button>` : ""}
      </h2>
      ${fijados}
      <ul class="inicio-novedades-lista" data-max-movil="3">${NOVEDADES.map((novedad) => plantillaNovedad(novedad)).join("")}</ul>
    </section>`;
}

// «Ver todas»: una ventana con la lista entera (se crea la primera vez)
function abrirNovedades() {
  let dialogo = document.querySelector("#dialogo-novedades");
  if (!dialogo) {
    dialogo = document.createElement("dialog");
    dialogo.id = "dialogo-novedades";
    dialogo.className = "dialogo-sesion ventana-parche";
    document.body.append(dialogo);
    dialogo.addEventListener("click", (e) => {
      if (e.target.closest(".novedades-cerrar")) return dialogo.close();
      const destino = e.target.closest("[data-vista]");
      if (destino) {
        dialogo.close();
        irA(destino.dataset.vista);
      }
    });
  }
  // El título baja con la lista (no se queda fijo arriba); los botones, siempre a la vista
  dialogo.innerHTML = `
    <div class="ventana-desliza">
      <h2>${icono("estrella")} ${t("Novedades")}</h2>
      <ul class="inicio-novedades-lista">${NOVEDADES.map((novedad) => plantillaNovedad(novedad, true)).join("")}</ul>
    </div>
    <div class="dialogo-botones"><button class="boton-gris novedades-cerrar">${t("Cerrar")}</button></div>`;
  dialogo.showModal();
}

// ---------- La portada (sin sesión) ----------

// Lo que se puede probar sin cuenta, con el icono y el color de su sección; pulsando uno se va a ella.
// Solo las que van enteras sin iniciar sesión (Overlays, por ejemplo, la pide); el resto ya están en el menú
const SECCIONES = [
  { vista: "randomizer", icono: "mezclar", color: "160, 205, 80", nombre: "Randomizer",
    texto: "Randomiza tu ROM de GBA, DS, 3DS o Switch." },
  { vista: "jugar", icono: "consola", color: "186, 62, 102", nombre: "Jugar",
    texto: "Juega a Rojo Fuego, Verde Hoja y los de DS desde la web." },
  { vista: "levelcaps", icono: "escudo", color: "0, 184, 169", nombre: "Level caps",
    texto: "El nivel máximo antes de cada combate importante." },
  { vista: "rutas", icono: "mapa", color: "82, 183, 136", nombre: "Rutas",
    texto: "Marca dónde ya has hecho la captura en cada juego." },
  { vista: "calculadora", icono: "calculadora", color: "155, 110, 230", nombre: "Calculadora",
    texto: "Cuánto daño hace cada ataque y en cuántos golpes cae." },
  { vista: "pokedex", icono: "pokedex", color: "232, 82, 110", nombre: "Pokédex",
    texto: "Las estadísticas base de todos los Pokémon." },
  { vista: "ruleta", icono: "ruleta", color: "240, 150, 60", nombre: "Ruleta",
    texto: "Premios o castigos: que decida la suerte." }
];

function plantillaBienvenida() {
  return `
    <section class="inicio-bloque inicio-bienvenida">
      <div class="inicio-bienvenida-texto">
        <h2>${t("Randomiza, juega y lleva tu locke solo o con amigos, sin instalar nada")}</h2>
        <p>${t(`Todo lo que necesitas para jugar <b>Nuzlockes</b> (y cualquier otro locke) en un solo
          sitio: tus equipos, las rutas, los level caps, una calculadora de daño, un randomizer…
          y lockes compartidos con tus amigos.`)}</p>
        ${hayNube()
          ? `<div class="inicio-bienvenida-botones">
              <button class="inicio-crear-locke">${icono("mas")} ${t("Crear un locke")}</button>
              <button class="inicio-entrar">${icono("persona")} ${t("Iniciar sesión")}</button>
            </div>
            <p class="inicio-bienvenida-cuenta">${t("Es gratis. Con cuenta tienes los lockes con amigos y tus equipos guardados en la nube.")}</p>`
          : ""}
      </div>
    </section>
    <section class="inicio-bloque inicio-sin-cuenta">
      <h2>${icono("rayo")} ${t("Pruébalo sin cuenta")}</h2>
      <div class="inicio-secciones">
        ${SECCIONES.map(
          (cada) => `
            <button class="inicio-seccion" data-vista="${cada.vista}" title="${t(cada.texto)}" style="--color-seccion: ${cada.color}">
              <span class="inicio-insignia" aria-hidden="true">${icono(cada.icono)}</span>
              <span class="inicio-seccion-datos">
                <strong>${t(cada.nombre)}</strong>
                <span>${t(cada.texto)}</span>
              </span>
            </button>`
        ).join("")}
      </div>
    </section>`;
}

// ---------- Pintar ----------

function conSesion() {
  return hayNube() && Boolean(usuarioActual());
}

// Sin sesión (y ya se sabe que no la hay, para que no salga un momento la bienvenida al entrar)
function invitado() {
  return !conSesion() && (!hayNube() || seSabeLaSesion());
}

function lockesEnMarcha() {
  return misLockes()
    .filter((locke) => locke.estado !== "cerrado" && !estaArchivado(locke))
    .sort((uno, otro) => (otro.actualizado || 0) - (uno.actualizado || 0));
}

function amigosConectados() {
  const perfiles = perfilesDeAmigos();
  return amigosAceptados()
    .map((amistad) => perfiles.get(amistad.otro))
    .filter((perfil) => perfil && estaConectado(perfil.uid))
    .sort((uno, otro) => (uno.nombre || "").localeCompare(otro.nombre || "", LOCALE));
}

function cara(nombre, foto, clase = "inicio-cara") {
  const inicial = escaparHTML(((nombre || "?").trim()[0] || "?").toUpperCase());
  return foto
    ? `<span class="${clase}"><img src="${escaparHTML(foto)}" alt="" referrerpolicy="no-referrer" data-respaldo="" data-quitar-si-falla></span>`
    : `<span class="${clase} sin-foto">${inicial}</span>`;
}

// El símbolo del logo del menú (index.html), en grande
function simboloDelSaludo() {
  const dibujo = document.querySelector(".logo svg").cloneNode(true);
  dibujo.setAttribute("class", "inicio-logo");
  // Por si se copia a medio giro
  const cruz = dibujo.querySelector(".cruz");
  cruz.removeAttribute("transform");
  delete cruz.dataset.girando;
  return dibujo.outerHTML;
}

function plantillaCabecera() {
  const perfil = miPerfil();
  const nombre = conSesion() ? (perfil && perfil.nombre) || "" : "";
  // Lo mismo que la campana (js/avisos.js): sin lo que hayas marcado como visto
  const pendientes = conSesion() ? totalDeAvisos() : 0;

  // A la derecha, con o sin sesión, cuánta gente se ha registrado (si ya hay un número que enseñar)
  const total = totalDeUsuarios();
  const usuarios = total !== null && total >= MINIMO_REGISTRADOS
    ? `<div class="inicio-usuarios" title="${t("Usuarios registrados")}">
         <b>${total.toLocaleString(LOCALE)}</b><span>${t("usuarios")}</span>
       </div>`
    : "";

  // Solo el administrador: quién tiene la web abierta ahora mismo, a la izquierda de los usuarios
  const conectados = conSesion() && soyAdmin ? bloqueConectados() : "";

  // Al lado, un botón discreto para ayudar a pagar los servidores
  const donar = URL_DONAR
    ? `<a class="inicio-donar" href="${URL_DONAR}" target="_blank" rel="noopener"
          title="${t("NuzTheLocke es gratis y sin anuncios. Si te gusta, puedes ayudar a pagar los servidores.")}">
         ${icono("corazon")}<span><b>${t("Apoyar la web")}</b><small>${t("ayuda con los servidores")}</small></span>
       </a>`
    : "";

  // Con sesión, un vistazo: cuántos lockes en marcha y cuántos amigos conectados
  let vistazo = "";
  if (conSesion()) {
    const lockes = lockesEnMarcha().length;
    const amigos = amigosConectados().length;
    vistazo = `
      <p class="inicio-resumen">
        <span><b>${lockes}</b> ${t(lockes === 1 ? "locke en marcha" : "lockes en marcha")}</span>
        <span class="${amigos ? "en-linea" : ""}"><b>${amigos}</b> ${t(amigos === 1 ? "amigo conectado" : "amigos conectados")}</span>
      </p>`;
  }

  return `
    <header class="inicio-cabecera">
      ${simboloDelSaludo()}
      <div class="inicio-saludo">
        <h1>${nombre ? t("Hola, {nombre}", { nombre: escaparHTML(nombre) }) : `<span class="logo-texto" role="img" aria-label="NuzTheLocke"></span>`}</h1>
        ${vistazo}
      </div>
      ${pendientes
        ? `<button class="inicio-avisos">${icono("campana")} ${t(pendientes === 1 ? "{n} notificación" : "{n} notificaciones", { n: pendientes })}</button>`
        : ""}
      ${donar}
      ${conectados}
      ${usuarios}
    </header>`;
}

// ---------- Conectados ahora (solo el administrador) ----------
//
// Cuántos tienen la web abierta y sus caras (MAX_CONECTADOS y, si hay más, un «+n»). Al pulsar, una
// ventana con todos. Los perfiles que no son de amigos se leen una vez y se guardan aquí.

const MAX_CONECTADOS = 3;
let perfilesConectados = [];
let soyAdmin = false;
let rolDe = "";
const perfilesVistos = new Map();
const pidiendo = new Set();

function mirarSiSoyAdmin() {
  const usuario = usuarioActual();
  const uid = usuario ? usuario.uid : "";
  if (uid === rolDe) {
    if (soyAdmin) escucharTodosLosConectados();
    return;
  }
  rolDe = uid;
  soyAdmin = false;
  if (!uid) return;
  miRol()
    .then((rol) => {
      if (rolDe !== uid || rol !== "admin") return;
      soyAdmin = true;
      escucharTodosLosConectados();
      pintar();
    })
    .catch(() => {});
}

function bloqueConectados() {
  const uids = conectadosAhora();
  const faltan = uids.filter((uid) => !perfilesVistos.has(uid) && !perfilesDeAmigos().has(uid) && !pidiendo.has(uid));
  if (faltan.length) {
    faltan.forEach((uid) => pidiendo.add(uid));
    perfilesDe(faltan)
      .then((mapa) => {
        for (const [uid, perfil] of mapa) perfilesVistos.set(uid, perfil);
        pintar();
      })
      .catch(() => {})
      .finally(() => faltan.forEach((uid) => pidiendo.delete(uid)));
  }
  const perfiles = uids.map((uid) => perfilesDeAmigos().get(uid) || perfilesVistos.get(uid) || { uid, nombre: "" });
  perfilesConectados = perfiles;
  const sobran = Math.max(0, perfiles.length - MAX_CONECTADOS);
  const vistos = perfiles.slice(0, MAX_CONECTADOS);
  return `
    <button class="inicio-usuarios inicio-conectados" ${perfiles.length ? "" : "disabled"} title="${t(perfiles.length ? "Ver todos los conectados" : "Nadie conectado")}">
      <b>${uids.length.toLocaleString(LOCALE)}</b><span>${t(uids.length === 1 ? "conectado" : "conectados")}</span>
      <span class="inicio-conectados-caras">${vistos.map((perfil) => cara(perfil.nombre, perfil.foto, `inicio-cara ${claseMarcoDe(perfil.uid)}`)).join("")}${sobran ? `<span class="inicio-cara inicio-cara-mas">+${sobran}</span>` : ""}</span>
    </button>`;
}

// La lista de todos los conectados, en una ventana (se crea la primera vez). Cada uno abre su perfil
// (data-perfil, js/main.js)
function abrirConectados() {
  let dialogo = document.querySelector("#dialogo-conectados");
  if (!dialogo) {
    dialogo = document.createElement("dialog");
    dialogo.id = "dialogo-conectados";
    dialogo.className = "dialogo-sesion ventana-parche";
    document.body.append(dialogo);
    dialogo.addEventListener("click", (e) => {
      if (e.target === dialogo || e.target.closest(".conectados-cerrar")) dialogo.close();
    });
  }
  dialogo.innerHTML = `
    <div class="ventana-desliza">
      <h2>${icono("amigos")} ${t("Conectados ahora")} (${perfilesConectados.length.toLocaleString(LOCALE)})</h2>
      <ul class="conectados-lista">${perfilesConectados.map((perfil) => `
        <li><button data-perfil="${escaparHTML(perfil.uid)}" title="${t("Ver perfil")}">${cara(perfil.nombre, perfil.foto, `inicio-cara ${claseMarcoDe(perfil.uid)}`)}<span>${escaparHTML(perfil.nombre || "?")}</span>${icono("derecha")}</button></li>`).join("")}
      </ul>
    </div>
    <div class="dialogo-botones"><button class="boton-gris conectados-cerrar">${t("Cerrar")}</button></div>`;
  dialogo.showModal();
}

// Las caras de los jugadores de un locke, con su marco. Caben MAX_CARAS: si son más, salen las
// primeras (tú, la primera) y un «+n» en el último hueco. El hueco mide siempre lo mismo (css/inicio.css).
function carasDelLocke(locke, jugadores) {
  const sobran = jugadores.length > MAX_CARAS ? jugadores.length - (MAX_CARAS - 1) : 0;
  const vistas = sobran ? jugadores.slice(0, MAX_CARAS - 1) : jugadores;
  return vistas.map((cada) => cara((locke.nombres || {})[cada], (locke.fotos || {})[cada], `inicio-cara ${claseMarcoDe(cada)}`)).join("")
    + (sobran ? `<span class="inicio-cara inicio-cara-mas" title="${escaparHTML(jugadores.slice(MAX_CARAS - 1).map((cada) => (locke.nombres || {})[cada] || "?").join(", "))}">+${sobran}</span>` : "");
}

function plantillaLocke(locke) {
  const uid = usuarioActual().uid;
  const tipo = locke.tipo || { nombre: "Locke", color: "#3498db" };
  const juego = nombreJuegoJugado(locke, uid);
  const jugadores = (locke.jugadores || []).filter((cada) => estadoDe(locke, cada) === "aceptado");
  // El tuyo, el primero
  jugadores.sort((uno, otro) => (otro === uid) - (uno === uid));

  const vidas = locke.vidasIlimitadas ? "∞" : (locke.vidas || {})[uid] || 0;
  const fuera = estaEliminado(locke, uid);
  const medallas = (locke.medallas || {})[uid] || {};
  const delJuego = medallasDelLocke(locke, medallas.version).length;
  const conseguidas = (medallas.tiene || []).filter((i) => i < delJuego).length;

  return `
    <button class="inicio-locke" data-id="${escaparHTML(locke.id)}" style="--color-locke: ${colorDeTipo(tipo)}">
      <span class="inicio-insignia" aria-hidden="true">${icono("espadas")}</span>
      <span class="inicio-locke-datos">
        <span class="inicio-locke-tipo">${escaparHTML(tipo.nombre)}</span>
        <strong class="inicio-locke-nombre">${escaparHTML(locke.nombre)}</strong>
        ${juego ? `<span class="inicio-locke-juego">${escaparHTML(juego)}</span>` : ""}
      </span>
      <span class="inicio-locke-caras">
        ${carasDelLocke(locke, jugadores)}
      </span>
      <span class="inicio-locke-cifras">
        <span class="inicio-cifra victorias"><b>${victoriasDe(locke, uid)}</b><small>${t("Victorias")}</small></span>
        <span class="inicio-cifra vidas ${fuera ? "fuera" : ""}"><b>${fuera ? icono("calavera") : vidas}</b><small>${t("Vidas")}</small></span>
        ${delJuego ? `<span class="inicio-cifra medallas"><b>${conseguidas}/${delJuego}</b><small>${rotuloDeMedallas(locke.juego)}</small></span>` : ""}
      </span>
    </button>`;
}

// Sin lockes en marcha: una tarjeta como las suyas, hundida, que invita a crear uno. Hasta que llega la lista
// no se sabe si hay: ocupa su sitio sin verse, para que no parpadee
function plantillaSinLockes() {
  const primero = !misLockes().length;
  return `
    <div class="inicio-nada inicio-nada-locke ${seSabenLosLockes() ? "" : "cargando"}">
      <span class="inicio-insignia" aria-hidden="true">${icono("libro")}</span>
      <div class="inicio-nada-texto">
        <strong>${primero ? t("Empieza tu primer locke") : t("¿Listo para el siguiente locke?")}</strong>
        <p>${t("Elige el juego y las normas, juégalo por tu cuenta o con amigos y apunta aquí cómo va.")}</p>
      </div>
      <div class="inicio-pie"><button class="inicio-nuevo inicio-principal">${icono("mas")} ${t("Nuevo locke")}</button></div>
    </div>`;
}

function plantillaLockes() {
  const enMarcha = lockesEnMarcha();

  return `
    <section class="inicio-bloque inicio-lockes inicio-enlace" data-ir="lockes">
      <h2>
        ${icono("espadas")} ${t("Lockes en marcha")}
        ${enMarcha.length ? `<button class="inicio-ver-todo inicio-ver-resto" data-vista="lockes" hidden></button>` : ""}
      </h2>
      ${enMarcha.length
        ? `<div class="inicio-lista" data-total="${enMarcha.length}" data-modo="mas">${enMarcha.slice(0, MAX_LOCKES).map(plantillaLocke).join("")}</div>`
        : plantillaSinLockes()}
    </section>`;
}

// Nadie conectado. Con amigos, sus caras apagadas (cada una abre su perfil); sin amigos, los huecos donde irían
// y el botón para agregarlos
function plantillaSinConectados() {
  const conAmigos = amigosAceptados().length > 0;
  const perfiles = amigosAceptados().map((amistad) => perfilesDeAmigos().get(amistad.otro)).filter(Boolean);
  const caras = conAmigos
    ? perfiles
        .slice(0, HUECOS_DE_AMIGOS)
        .map((perfil) => `
          <button class="inicio-nada-cara" data-perfil="${escaparHTML(perfil.uid)}" title="${escaparHTML(perfil.nombre || t("Amigo"))}" aria-label="${escaparHTML(perfil.nombre || t("Amigo"))}">
            ${cara(perfil.nombre, perfil.foto, `inicio-cara grande ${claseMarco(marcoDe(perfil))}`)}
          </button>`)
        .join("")
    : `<span class="inicio-nada-hueco" aria-hidden="true">${icono("persona")}</span>`.repeat(HUECOS_DE_AMIGOS);
  return `
    <div class="inicio-nada inicio-nada-amigos ${seSabenLasAmistades() ? "" : "cargando"}">
      <div class="inicio-nada-texto">
        <strong>${conAmigos ? t("Ahora no hay nadie conectado") : t("Juega con tus amigos")}</strong>
        ${conAmigos ? "" : `<p>${t("Agrégalos para hacer lockes juntos y ver aquí quién está conectado.")}</p>`}
      </div>
      <div class="inicio-nada-fila">
        <div class="inicio-nada-caras">${caras}</div>
        <div class="inicio-pie">${conAmigos
          ? `<button class="inicio-principal" data-vista="amigos">${icono("amigos")} ${t("Ver amigos")}</button>`
          : `<button class="inicio-agregar inicio-principal">${icono("agregarAmigos")} ${t("Agregar amigos")}</button>`}</div>
      </div>
    </div>`;
}

function plantillaAmigos() {
  const conectados = amigosConectados();
  const resto = conectados.length - AMIGOS_A_LA_VISTA;

  return `
    <section class="inicio-bloque inicio-amigos inicio-enlace" data-ir="amigos">
      <h2>${icono("amigos")} ${t("Conectados")}</h2>
      ${conectados.length
        ? `<div class="inicio-amigos-lista">${conectados
            .slice(0, AMIGOS_A_LA_VISTA)
            .map(
              (perfil) => `
                <button class="inicio-amigo" data-perfil="${escaparHTML(perfil.uid)}" title="${t("Ver perfil")}">
                  ${cara(perfil.nombre, perfil.foto, `inicio-cara grande ${claseMarco(marcoDe(perfil))}`)}
                  <span>${escaparHTML(perfil.nombre || t("Amigo"))}</span>
                </button>`
            )
            .join("")}${resto > 0
            ? `<button class="inicio-amigo inicio-amigos-mas" data-vista="amigos" title="${t("Ver todos")}"><span class="inicio-mas-gente">+${resto}</span></button>`
            : ""}</div>`
        : plantillaSinConectados()}
    </section>`;
}

// ---------- Hoy ----------

function moverDia(dia, cuantos) {
  const fecha = new Date(`${dia}T12:00:00Z`);
  fecha.setUTCDate(fecha.getUTCDate() + cuantos);
  return fecha.toISOString().slice(0, 10);
}

const numero = (n) => n.toLocaleString(LOCALE);

// La última partida de «Jugar» (se lee de IndexedDB, así que llega algo después de pintar)
let ultimaPartida = null;

function cuando(fecha) {
  const minutos = Math.round((Date.now() - fecha) / 60000);
  if (minutos < 1) return t("ahora mismo");
  if (minutos < 60) return t("hace {n} min", { n: minutos });
  const horas = Math.round(minutos / 60);
  if (horas < 24) return horas === 1 ? t("hace 1 hora") : t("hace {n} horas", { n: horas });
  return new Date(fecha).toLocaleDateString(LOCALE, { day: "numeric", month: "short" });
}

async function leerUltimaPartida() {
  let nueva = null;
  try {
    const p = (await listaDePartidas()).find((cada) => cada.jugada);
    if (p) {
      const { portadaDe } = await import("../jugar/portadas.js");
      nueva = { id: p.id, nombre: p.nombre, jugada: p.jugada, especie: portadaDe(p, null).especie };
    }
  } catch (error) {
    console.error(error);
  }
  const igual = (nueva && nueva.id) === (ultimaPartida && ultimaPartida.id) && (nueva && nueva.jugada) === (ultimaPartida && ultimaPartida.jugada);
  ultimaPartida = nueva;
  if (!igual) pintar();
}

function plantillaHoy() {
  const perfil = miPerfil();
  const hechos = TODOS_LOS_RETOS.filter((juego) => estadoDeReto(juego).fin).length;
  const racha = rachaDe(perfil);
  const bono = bonoRacha(racha + 1);

  // La semana de lunes a domingo: los días de la racha, hoy y los que quedan
  const dia = hoy();
  const lunes = lunesDe(dia);
  const ultimoDia = (perfil && perfil.juegos && perfil.juegos.dia) || dia;
  const jugados = new Set(Array.from({ length: racha }, (_, i) => moverDia(ultimoDia, -i)));
  const letras = [t("dia|L"), t("dia|M"), t("dia|X"), t("dia|J"), t("dia|V"), t("dia|S"), t("dia|D")];
  const semana = letras
    .map((letra, i) => {
      const cada = moverDia(lunes, i);
      return `<span class="${cada === dia ? "hoy-dia" : jugados.has(cada) ? "si" : ""}">${letra}</span>`;
    })
    .join("");

  const sellos = TODOS_LOS_RETOS.map((_, i) => `<span class="${i < hechos ? "ok" : ""}"></span>`).join("");

  const partida = ultimaPartida
    ? `<div class="inicio-hoy-parte inicio-hoy-partida">
         <span class="inicio-hoy-portada">${caraDePokemon({ id: ultimaPartida.especie, nombre: "" })}</span>
         <span class="inicio-hoy-texto">
           <span class="inicio-hoy-etiqueta">${t("Seguir jugando")}</span>
           <strong>${escaparHTML(ultimaPartida.nombre)}</strong>
           <span class="inicio-hoy-nota">${cuando(ultimaPartida.jugada)}</span>
         </span>
         <button class="inicio-hoy-boton continuar" data-partida="${escaparHTML(ultimaPartida.id)}">${icono("reanudar")} ${t("Continuar")}</button>
       </div>`
    : "";

  return `
    <section class="inicio-hoy ${ultimaPartida ? "" : "sin-partida"}" aria-label="${t("Hoy")}">
      <div class="inicio-hoy-parte">
        <span class="inicio-hoy-texto">
          <span class="inicio-hoy-etiqueta">${t("Retos de hoy")}</span>
          <span class="inicio-hoy-grande">${hechos} <small>${t("de {n}", { n: TODOS_LOS_RETOS.length })}</small></span>
        </span>
        <span class="inicio-hoy-sellos" aria-hidden="true">${sellos}</span>
        <button class="inicio-hoy-boton seguir" data-vista="juegos">${hechos === TODOS_LOS_RETOS.length ? t("Ver") : t("Seguir")}${icono("derecha")}</button>
      </div>
      <div class="inicio-hoy-parte">
        <span class="inicio-hoy-rayo">${icono("rayo")}</span>
        <span class="inicio-hoy-texto">
          <span class="inicio-hoy-etiqueta">${bono ? t("Racha · +{n} por reto", { n: bono }) : t("Racha")}</span>
          <span class="inicio-hoy-grande">${t(racha === 1 ? "{n} día" : "{n} días", { n: racha })}</span>
          <span class="inicio-hoy-semana" aria-hidden="true">${semana}</span>
        </span>
      </div>
      <div class="inicio-hoy-parte">
        <span class="inicio-hoy-texto">
          <span class="inicio-hoy-etiqueta">${t("Tu saldo")}</span>
          <span class="inicio-hoy-grande"><span class="ficha-cifra"><span class="ficha-moneda"></span>${numero(saldo(perfil))}</span></span>
        </span>
        <button class="inicio-hoy-ir" data-vista="tienda" aria-label="${t("Ir a la Tienda")}" title="${t("Ir a la Tienda")}">${icono("tienda")}${icono("derecha")}</button>
      </div>
      ${partida}
    </section>`;
}

// Sugerencias: un cuadro de texto que se guarda en Firestore y lee el administrador en la pestaña
// «Sugerencias» del foro (js/comun/sugerencias.js)
function plantillaSugerencias() {
  return `
    <section class="inicio-bloque inicio-sugerencias">
      <h2>${icono("sobre")} ${t("Enviar sugerencia")}</h2>
      <p class="inicio-nota">${t("¿Una idea, un fallo o cualquier comentario sobre la web? ¡Escríbeme!")}</p>
      <form class="sugerencias-form">
        <textarea class="sugerencias-texto" rows="4" maxlength="3000"
          placeholder="${t("Escribe aquí tu comentario o sugerencia…")}" required></textarea>
        <div class="inicio-pie">
          <span class="sugerencias-aviso" role="status"></span>
          <button type="submit" class="inicio-principal">${icono("enviar")} ${t("Enviar")}</button>
        </div>
      </form>
    </section>`;
}

// Lo que hay pintado: los trozos con su HTML. Al llegar algo nuevo (alguien se conecta, un perfil...) solo se
// cambian los trozos que ya no son iguales: repintarla entera cada vez dejaba la web parada unos segundos al entrar
let pintado = null;

function pintar() {
  if (seccion.hidden) return;

  const dentro = conSesion();
  const trozos = dentro
    ? {
        cabecera: plantillaCabecera(),
        hoy: plantillaHoy(),
        lockes: plantillaLockes(),
        novedades: plantillaNovedades(),
        amigos: plantillaAmigos(),
        sugerencias: plantillaSugerencias()
      }
    : { cabecera: plantillaCabecera() };
  const forma = `${dentro}|${invitado()}|${Object.keys(trozos).filter((cual) => trozos[cual]).join()}`;

  if (pintado && pintado.forma === forma) {
    const cambian = Object.keys(trozos).filter((cual) => trozos[cual] !== pintado.trozos[cual]);
    for (const cual of cambian) seccion.querySelector(`.inicio-${cual}`).outerHTML = trozos[cual];
    pintado = { forma, trozos };
    if (cambian.length) ajustarListas();
    return;
  }
  pintado = { forma, trozos };

  // Que no se pierda lo que estabas escribiendo
  const cuadro = seccion.querySelector(".sugerencias-texto");
  const borrador = cuadro ? cuadro.value : "";
  const escribiendo = cuadro && document.activeElement === cuadro;
  const seleccion = escribiendo ? [cuadro.selectionStart, cuadro.selectionEnd] : null;
  const aviso = seccion.querySelector(".sugerencias-aviso");
  const avisoAntes = aviso ? aviso.outerHTML : "";

  // Con o sin sesión, la pantalla justa: sin scroll (css/inicio.css, «Con sesión, sin scroll»)
  seccion.classList.add("inicio-fijo");
  seccion.classList.toggle("inicio-invitado", invitado());
  seccion.innerHTML = `
    ${trozos.cabecera}
    ${invitado() ? plantillaBienvenida() : ""}
    ${dentro
      ? `${trozos.hoy}
         <div class="inicio-columnas">
           <div class="inicio-lado inicio-izq">${trozos.lockes}${trozos.novedades}</div>
           <div class="inicio-lado">${trozos.amigos}${trozos.sugerencias}</div>
         </div>`
      : ""}`;

  // (Sin sesión no hay sugerencias)
  const nuevo = seccion.querySelector(".sugerencias-texto");
  if (nuevo) {
    nuevo.value = borrador;
    if (seleccion) {
      nuevo.focus();
      nuevo.setSelectionRange(...seleccion);
    }
    if (avisoAntes) seccion.querySelector(".sugerencias-aviso").outerHTML = avisoAntes;
    seccion.querySelector(".sugerencias-form button").disabled = enviando;
  }
  ajustarListas();
}

// Nada de desplazarse dentro de las tarjetas: cada lista enseña las que caben ENTERAS en su hueco
// (el que le deja la pantalla) y esconde el resto; el botón de «Ver todos» (a la derecha del título)
// cuenta las que faltan. En el móvil (la sección baja entera, sin alto fijo) se enseñan todas las
// pintadas (las novedades, solo unas pocas: data-max-movil).
//
// A la izquierda, lockes y novedades se reparten el alto: las novedades en rejilla, con filas
// enteras. Se enseñan todos los lockes que caben mientras las novedades conserven sus
// NOVEDADES_MIN_FILAS filas; con un solo locke (o al marcar los avisos como leídos), las novedades
// se llevan el sitio que sobra y enseñan más filas.
const PANTALLA_FIJA = window.matchMedia("(min-width: 761px)");

const mostrarSolo = (elementos, n) => elementos.forEach((elemento, i) => {
  if (elemento.hidden !== i >= n) elemento.hidden = i >= n;
});

function esconderLosQueNoCaben(lista) {
  const elementos = [...lista.children];
  mostrarSolo(elementos, elementos.length);
  let visibles = elementos.length;
  if (!PANTALLA_FIJA.matches) {
    const tope = Number(lista.dataset.maxMovil);
    if (tope && visibles > tope) {
      visibles = tope;
      mostrarSolo(elementos, visibles);
    }
    return visibles;
  }
  // Cuántas caben. Esconder y volver a medir recoloca la página cada vez, así que primero se calcula, midiendo
  // una sola vez con todas a la vista, y luego se comprueba (y se corrige de una en una, si hiciera falta)
  const cabe = () => lista.scrollHeight <= lista.clientHeight + 1;
  if (!cabe()) {
    const alto = lista.getBoundingClientRect().top + lista.clientTop + lista.clientHeight + 1;
    visibles = elementos.findIndex((elemento) => elemento.getBoundingClientRect().bottom > alto);
    if (visibles < 0) visibles = elementos.length - 1;
    mostrarSolo(elementos, visibles);
    if (cabe()) {
      while (visibles < elementos.length - 1) {
        mostrarSolo(elementos, visibles + 1);
        if (!cabe()) break;
        visibles++;
      }
    } else {
      while (visibles > 0 && !cabe()) mostrarSolo(elementos, --visibles);
    }
    mostrarSolo(elementos, visibles);
  }
  // En rejilla, filas enteras (que no quede una fila a medias)
  const columnas = getComputedStyle(lista).gridTemplateColumns.split(" ").length;
  if (lista.classList.contains("inicio-novedades-lista") && columnas > 1 && visibles > columnas) {
    visibles -= visibles % columnas;
    mostrarSolo(elementos, visibles);
  }
  return visibles;
}

function textoVerTodos(lista, visibles) {
  const boton = lista.closest(".inicio-bloque").querySelector(".inicio-ver-resto");
  if (!boton) return;
  const total = Number(lista.dataset.total) || lista.children.length;
  const faltan = total - visibles;
  boton.hidden = faltan <= 0;
  boton.innerHTML = (lista.dataset.modo === "mas" && visibles
    ? t("Ver todos ({n} más)", { n: faltan })
    : t("Ver todos ({n})", { n: total })) + icono("derecha");
}

function ajustarListas() {
  if (!seccion || seccion.hidden) return;
  const lockes = seccion.querySelector(".inicio-lockes .inicio-lista");
  const novedades = seccion.querySelector(".inicio-novedades .inicio-novedades-lista");

  for (const lista of seccion.querySelectorAll(".inicio-lista, .inicio-amigos-lista, .inicio-novedades-lista")) {
    if (lista === lockes || lista === novedades) continue;
    textoVerTodos(lista, esconderLosQueNoCaben(lista));
  }

  if (!lockes) {
    if (novedades) esconderLosQueNoCaben(novedades);
    return;
  }
  const hijos = [...lockes.children];
  mostrarSolo(hijos, hijos.length);
  if (!PANTALLA_FIJA.matches) {
    if (novedades) esconderLosQueNoCaben(novedades);
    textoVerTodos(lockes, hijos.length);
    return;
  }
  // Los más lockes con los que las novedades conservan sus filas (o caben todas), por mitades. Las novedades se
  // miden una vez, todas a la vista: lo que ocupan no cambia con los lockes, solo el hueco que les dejan
  let necesitan = 0;
  if (novedades) {
    const tarjetas = [...novedades.children];
    mostrarSolo(tarjetas, tarjetas.length);
    const columnas = getComputedStyle(novedades).gridTemplateColumns.split(" ").length;
    const ultima = tarjetas[Math.min(tarjetas.length, NOVEDADES_MIN_FILAS * columnas) - 1];
    necesitan = ultima ? ultima.getBoundingClientRect().bottom - novedades.getBoundingClientRect().top - novedades.clientTop : 0;
  }
  const vale = (n) => {
    mostrarSolo(hijos, n);
    return necesitan <= novedades.clientHeight + 1;
  };
  let visibles = hijos.length;
  if (novedades && visibles > 1 && !vale(visibles)) {
    let bien = 1;
    let mal = visibles;
    while (mal - bien > 1) {
      const medio = (bien + mal) >> 1;
      if (vale(medio)) bien = medio;
      else mal = medio;
    }
    visibles = bien;
  }
  mostrarSolo(hijos, visibles);
  if (novedades) esconderLosQueNoCaben(novedades);
  textoVerTodos(lockes, visibles);
}

// ---------- Enviar una sugerencia ----------

let enviando = false;

function avisoSugerencia(texto, clase = "") {
  const aviso = seccion.querySelector(".sugerencias-aviso");
  if (!aviso) return;
  aviso.className = `sugerencias-aviso ${clase}`;
  aviso.textContent = texto;
}

async function enviarSugerencia() {
  const cuadro = seccion.querySelector(".sugerencias-texto");
  const texto = cuadro.value.trim();
  if (!texto || enviando) return;

  enviando = true;
  seccion.querySelector(".sugerencias-form button").disabled = true;
  avisoSugerencia(t("Enviando…"));

  try {
    const { enviarSugerencia: guardar } = await import("../comun/sugerencias.js");
    await guardar(texto, conSesion() ? (miPerfil() && miPerfil().nombre) || "" : "");
    seccion.querySelector(".sugerencias-texto").value = "";
    avisoSugerencia(t("¡Gracias! Mensaje enviado."), "ok");
  } catch (error) {
    console.error(error);
    avisoSugerencia(t("No se pudo enviar. Inténtalo más tarde."), "error");
  } finally {
    enviando = false;
    const boton = seccion.querySelector(".sugerencias-form button");
    if (boton) boton.disabled = false;
  }
}

// ---------- Ir a un sitio ----------

// A «Lockes» y, si está en la lista, hasta ese locke (se ilumina un momento)
async function irAlLocke(id) {
  await irA("lockes");
  const tarjeta = document.querySelector(`#vista-lockes .locke[data-id="${CSS.escape(id)}"]`);
  if (!tarjeta) return;
  tarjeta.scrollIntoView({ behavior: "smooth", block: "center" });
  tarjeta.classList.remove("resaltado");
  void tarjeta.offsetWidth; // para que la animación vuelva a empezar
  tarjeta.classList.add("resaltado");
}

async function nuevoLocke() {
  await irA("lockes");
  // No vale pulsar solo si se ve: sin lockes, el de la barra está escondido
  const { nuevoLocke: abrirNuevo } = await import("../versus/index.js");
  abrirNuevo();
}

// A «Amigos», con la ventana de agregar abierta
async function agregarAmigos() {
  await irA("amigos");
  const boton = document.querySelector("#vista-amigos .amigos-agregar");
  if (boton) boton.click();
}

// ---------- Arranque ----------

export function iniciar() {
  seccion = document.querySelector("#vista-inicio");

  seccion.addEventListener("click", (e) => {
    if (e.target.closest(".inicio-novedades-todas")) return abrirNovedades();
    if (e.target.closest(".inicio-leido")) {
      escribir(CLAVE_AVISOS_LEIDOS, firmaAvisos());
      return pintar();
    }
    const continuar = e.target.closest(".inicio-hoy-boton.continuar");
    if (continuar) {
      escribir(CLAVE_JUGAR, { partida: continuar.dataset.partida });
      return irA("jugar");
    }
    const locke = e.target.closest(".inicio-locke");
    if (locke) return irAlLocke(locke.dataset.id);
    const destino = e.target.closest("[data-vista]");
    if (destino) return irA(destino.dataset.vista);
    if (e.target.closest(".inicio-nuevo")) return nuevoLocke();
    if (e.target.closest(".inicio-agregar")) return agregarAmigos();
    if (e.target.closest(".inicio-conectados")) return abrirConectados();
    if (e.target.closest(".inicio-avisos")) return document.querySelector(".avisos-boton:not(.chat-boton)").click();
    // «Crear un locke» de la portada: pide cuenta y, al tenerla, abre la ventana de «Nuevo locke»
    if (e.target.closest(".inicio-crear-locke")) {
      return import("../invitacion.js").then((modulo) => modulo.crearLockeSinCuenta()).catch((error) => console.error(error));
    }
    if (e.target.closest(".inicio-entrar")) return document.querySelector(".sesion-boton").click();
    // El resto de un bloque (Lockes, Conectados) lleva a su sección
    const bloque = e.target.closest("[data-ir]");
    if (bloque && !e.target.closest("button, a")) return irA(bloque.dataset.ir);
  });

  seccion.addEventListener("submit", (e) => {
    if (!e.target.matches(".sugerencias-form")) return;
    e.preventDefault();
    enviarSugerencia();
  });

  // Todo en vivo: se repinta solo mientras se ve (y una sola vez con lo que llegue junto)
  const repintar = agrupar(pintar);
  alCambiarSesion(() => {
    mirarSiSoyAdmin();
    repintar();
  });
  alCambiarMiPerfil(repintar);
  alCambiarLockes(repintar);
  alCambiarAmistades(repintar);
  // Si cambia el número de la campana (vistos, foro, combates...), la cabecera también
  let ultimoTotal = -1;
  alCambiarAvisos((total) => {
    if (total === ultimoTotal) return;
    ultimoTotal = total;
    repintar();
  });
  alCambiarPerfilesAmigos(repintar);
  alCambiarPresencia(repintar);
  alCambiarTotalDeUsuarios(repintar);
  // Un reto terminado cambia «Hoy» (el mismo aviso que usa la sección Juegos)
  document.addEventListener("reto-cambiado", repintar);

  // Al cambiar el tamaño de la ventana (o cuando llegan las letras) cambia lo que cabe
  let esperando = false;
  const reajustar = () => {
    if (esperando) return;
    esperando = true;
    requestAnimationFrame(() => {
      esperando = false;
      ajustarListas();
    });
  };
  window.addEventListener("resize", reajustar);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(reajustar);
}

export function mostrar() {
  mirarSiSoyAdmin();
  pintar();
  leerUltimaPartida();
  requestAnimationFrame(ajustarListas); // por si la sección acaba de aparecer
}