// ---------- Tutoriales: la primera vez que entras en cada sección ----------
//
// Bocadillos con una flecha que señalan, uno detrás de otro, lo importante de la sección (lo de
// alrededor se oscurece). «Siguiente» pasa al siguiente y «Saltar» los cierra; cada sección sale una
// sola vez (se recuerda en «poketeams-tutoriales-v1», que va también a tu cuenta). Se pueden volver a
// ver desde las preguntas frecuentes (el «?»): verTutorial.
//
// Los pasos van aquí, en los dos idiomas ({ es, en }), como las preguntas de js/ayuda.js. Cada paso
// señala un elemento (selector); si en ese momento no se ve (sin sesión, sin partidas...), se salta.
// Si no se ve ninguno, no cuenta como visto y saldrá otra vez más adelante.

import { leer, escribir } from "./almacen.js";
import { segunIdioma, t } from "./idioma.js";
import { escaparHTML } from "./utilidades.js";

const CLAVE = "poketeams-tutoriales-v1";
const ESPERA = 700; // ms tras abrir la sección (a que se pinte lo que llega después)

const p = (selector, es, en) => ({ selector, es, en });

const TUTORIALES = {
  lockes: [
    p("#nuevo-locke", "Crea un locke e invita a tus amigos: cada uno lleva sus vidas, sus victorias y su cementerio.", "Create a locke and invite your friends: each one keeps their lives, wins and graveyard."),
    p(".versus-lista .locke", "Cada locke es una tarjeta. En tu bloque puedes vincular tu partida: la web lee tu equipo, tus capturas y tus medallas cada vez que guardas.", "Each locke is a card. In your block you can link your save file: the site reads your team, catches and badges every time you save.")
  ],
  jugar: [
    p(".jugar-nueva-boton", "Crea una partida con tu ROM. Puedes randomizarla aquí mismo y unirla a un locke.", "Create a game with your ROM. You can randomize it right here and join it to a locke."),
    p(".jj-seguir", "Tu última partida, con su equipo y su locke. Pulsa «Seguir jugando» para volver.", "Your last game, with its team and locke. Click “Continue” to go back."),
    p(".jj-lado", "Tus otras partidas y los amigos que están jugando en directo.", "Your other games and the friends who are playing live.")
  ],
  lucha: [
    p(".lt-luchar", "Reta a un amigo a un combate con uno de tus equipos o con el de tu partida.", "Challenge a friend to a battle with one of your teams or your save file's."),
    p(".lt-torneos", "Organiza un torneo de 4 u 8 con tus amigos: cada partido es un combate y el cuadro avanza solo.", "Run a 4 or 8 player tournament with your friends: each match is a battle and the bracket moves on by itself."),
    p(".lt-barra .lt-practicar", "O practica contra la máquina: no cuenta para nada, es para probar tu equipo.", "Or practice against the computer: it doesn't count for anything, it's for trying out your team."),
    p(".lt-col.lt-centro", "Aquí salen tus combates en marcha y los retos que te mandan.", "Your ongoing battles and the challenges you get show up here.")
  ],
  rutas: [
    p("#vista-rutas .rutas-juegos", "Elige el juego: cada uno tiene sus rutas.", "Pick the game: each one has its own routes."),
    p(".rutas-lista", "Marca dónde ya has capturado. Con la partida vinculada, se marcan solas.", "Mark where you've already caught. With a linked save file, they're marked on their own.")
  ],
  levelcaps: [
    p("#vista-levelcaps .rutas-juegos", "Elige el juego para ver los combates importantes y su nivel máximo.", "Pick the game to see the important battles and their level cap."),
    p(".multiplicador", "Si juegas con otra dificultad, ajusta aquí cuánto se multiplica el nivel.", "If you play with another difficulty, adjust how much the level is multiplied here."),
    p(".caps-lista", "Marca los que ya has superado: el siguiente es tu tope de nivel.", "Mark the ones you've beaten: the next one is your level cap.")
  ],
  normas: [
    p(".normas", "Las normas del locke: usa las de siempre o haz tus propios conjuntos para tus amigos.", "The locke's rules: use the usual ones or make your own sets for your friends.")
  ],
  crear: [
    p(".buscador", "Busca un Pokémon y añádelo al equipo; luego elige sus ataques, habilidad, objeto y entrenamiento.", "Search for a Pokémon and add it to the team; then pick its moves, ability, item and training."),
    p("#analizar-equipo", "Analiza el equipo: su nota, su cobertura, sus puntos débiles y qué cambiar para mejorarlo.", "Analyze the team: its score, coverage, weaknesses and what to change to improve it."),
    p("#buscar-equipo", "Busca el mejor equipo con los Pokémon de la caja de tu locke.", "Find the best team with the Pokémon in your locke's box."),
    p("#guardar", "Guárdalo en «Mis equipos».", "Save it to “My teams”.")
  ],
  equipos: [
    p("#crear-equipo-nuevo", "Empieza un equipo nuevo.", "Start a new team."),
    p("#nuevo-grupo", "Ordena tus equipos en grupos (por juego, por locke...).", "Sort your teams into groups (by game, by locke...)."),
    p("#lista-equipos", "Pulsa un equipo para editarlo. Con el «⋯» lo copias, lo exportas o lo borras.", "Click a team to edit it. With “⋯” you can copy, export or delete it.")
  ],
  pokedex: [
    p(".pokedex-buscar", "Busca por nombre.", "Search by name."),
    p(".pokedex-filtros-boton", "Filtra por tipo, generación, estadísticas y más.", "Filter by type, generation, stats and more."),
    p(".tabla-pokedex", "Pulsa un Pokémon para ver su ficha: estadísticas, debilidades, evoluciones y ataques.", "Click a Pokémon to see its page: stats, weaknesses, evolutions and moves.")
  ],
  calculadora: [
    p(".calc-juego", "Elige el juego o uno de tus lockes: se calcula con sus reglas.", "Pick the game or one of your lockes: it uses its rules."),
    p('.calc-lado[data-lado="atacante"]', "El que ataca: su Pokémon, nivel, objeto, habilidad y entrenamiento.", "The attacker: its Pokémon, level, item, ability and training."),
    p('.calc-lado[data-lado="defensor"]', "El que recibe el golpe.", "The one taking the hit."),
    p(".calc-centro", "Aquí sale cuánto quita cada ataque y en cuántos golpes cae.", "Here you see how much each move does and how many hits it takes.")
  ],
  randomizer: [
    p(".random-elegir", "Elige tu ROM (o la carpeta del juego, en Switch). No sale de tu navegador.", "Pick your ROM (or the game's folder, on Switch). It never leaves your browser."),
    p(".random-opciones", "Elige qué se randomiza: Pokémon, tipos, ataques, entrenadores, objetos...", "Choose what gets randomized: Pokémon, types, moves, trainers, items..."),
    p(".random-acciones", "Y randomiza. Desde un locke, todos juegan con las mismas normas.", "And randomize. From a locke, everyone plays with the same rules.")
  ],
  ruleta: [
    p(".ruleta-zona", "Pulsa el centro para girar.", "Click the center to spin."),
    p(".ruleta-panel", "Escribe las opciones (premios, castigos...) y guarda varias ruletas.", "Write the options (rewards, punishments...) and keep several wheels."),
    p(".ruleta-estilo", "Con el lápiz cambias el diseño y el efecto de la ruleta (los consigues en la Tienda).", "With the pencil you change the wheel's design and effect (you get them in the Shop).")
  ],
  foro: [
    p(".foro-categorias", "Los temas del foro.", "The forum's topics."),
    p(".foro-nuevo", "Empieza un hilo: busca compañeros para un locke, pregunta o comparte.", "Start a thread: look for locke partners, ask or share."),
    p(".foro-buscar-caja", "Busca entre los hilos.", "Search the threads.")
  ],
  amigos: [
    p(".amigos-agregar-caja", "Añade a tus amigos por su nombre de usuario.", "Add your friends by their username."),
    p(".amigos-lista", "Pulsa a un amigo para ver su perfil, chatear, retarle o invitarle a un locke.", "Click a friend to see their profile, chat, challenge them or invite them to a locke.")
  ],
  juegos: [
    p(".retos-cartilla", "Los retos del día: cada uno da Pokédólares para la Tienda.", "Today's challenges: each one gives Pokédollars for the Shop."),
    p(".cartilla-amigos", "Y los juegos con amigos: reta a un amigo y, si queréis, apostad Pokédólares.", "And the games with friends: challenge a friend and, if you like, bet Pokédollars."),
    p(".retos-lado", "Cómo vais tú y tus amigos: hoy, esta semana o desde siempre.", "How you and your friends are doing: today, this week or all time.")
  ],
  tienda: [
    p(".tienda-pestanas", "Marcos, fondos y títulos para tu perfil.", "Frames, backgrounds and titles for your profile."),
    p(".tienda-saldo", "Tus Pokédólares: se ganan con los retos de «Juegos».", "Your Pokédollars: you earn them with the challenges in “Games”.")
  ],
  logros: [
    p(".logros-lista", "Los logros: se consiguen solos al usar la web y salen en tu perfil.", "Achievements: you get them just by using the site and they show on your profile.")
  ],
  overlays: [
    p(".ov-nuevo", "Crea un overlay para tus directos: tu equipo, medallas, vidas... que se ponen al día solos.", "Create an overlay for your streams: your team, badges, lives... that update on their own."),
    p(".ov-rejilla", "Pulsa uno para editarlo. Con el botón de directo sacas el enlace para OBS.", "Click one to edit it. The live button gives you the link for OBS.")
  ],
  // El editor de un overlay (lo abre js/overlays/index.js)
  "overlays-editor": [
    p(".ov-herramientas", "Las herramientas: mover, texto, formas, pincel, goma, cuentagotas... En el teclado de arriba tienes los atajos.", "The tools: move, text, shapes, brush, eraser, eyedropper... The keyboard button at the top lists the shortcuts."),
    p(".ov-panel", "Añade piezas del locke o tuyas, cambia las opciones de la capa elegida (cómo se enseña, su forma, su letra...) y prueba otros temas y diseños. En un equipo, arriba eliges si lo que tocas va a todos o solo a uno.", "Add pieces from the locke or your own, change the chosen layer's options (how it looks, its shape, its font...) and try other themes and layouts. In a team, choose at the top whether your changes go to everyone or just one."),
    p(".ov-escenario", "Arrastra para mover y tira de las esquinas para cambiar el tamaño. Doble clic en una imagen: la mueves y la agrandas dentro de su hueco; en lo demás, lo separa en elementos.", "Drag to move and pull the corners to resize. Double-click an image to move and enlarge it inside its frame; double-click anything else to split it into elements."),
    p(".ov-lado", "Las capas: arrástralas para ordenarlas, escóndelas o bloquéalas. En «Historial» vuelves a cualquier paso.", "The layers: drag them to reorder, hide them or lock them. “History” takes you back to any step."),
    p(".ov-barra-editor [data-hacer=\"obs\"]", "El enlace para OBS. Con la partida vinculada al locke, se pone al día cada vez que guardas.", "The link for OBS. With your save file linked to the locke, it updates every time you save.")
  ]
};

// ---------- Lo que ya se ha visto ----------

function vistos() {
  return new Set(leer(CLAVE, []) || []);
}

function apuntarVisto(id) {
  const lista = vistos();
  lista.add(id);
  escribir(CLAVE, [...lista]);
}

export function hayTutorial(id) {
  return Boolean(TUTORIALES[id]);
}

// ---------- Enseñarlo ----------

let abierto = null; // { id, pasos, paso, capa, foco, bocadillo }

function visible(elemento) {
  if (!elemento) return false;
  const caja = elemento.getBoundingClientRect();
  return caja.width > 4 && caja.height > 4 && getComputedStyle(elemento).visibility !== "hidden";
}

function buscar(selector) {
  return [...document.querySelectorAll(selector)].find(visible) || null;
}

function cerrar(completo = true) {
  if (!abierto) return;
  if (completo) apuntarVisto(abierto.id);
  abierto.capa.remove();
  window.removeEventListener("resize", recolocar);
  window.removeEventListener("scroll", recolocar, true);
  document.removeEventListener("keydown", alTeclear, true);
  abierto = null;
}

function alTeclear(e) {
  if (!abierto) return;
  if (e.key === "Escape") {
    e.preventDefault();
    e.stopPropagation();
    cerrar();
  } else if (e.key === "Enter" || e.key === "ArrowRight") {
    e.preventDefault();
    e.stopPropagation();
    siguiente();
  }
}

function siguiente() {
  if (!abierto) return;
  abierto.paso += 1;
  while (abierto.paso < abierto.pasos.length && !buscar(abierto.pasos[abierto.paso].selector)) abierto.paso += 1;
  if (abierto.paso >= abierto.pasos.length) cerrar();
  else pintarPaso(true);
}

function pintarPaso(desplazar = false) {
  const { pasos, paso, bocadillo } = abierto;
  const actual = pasos[paso];
  const elemento = buscar(actual.selector);
  if (!elemento) return siguiente();
  abierto.elemento = elemento;
  if (desplazar) elemento.scrollIntoView({ block: "nearest", inline: "nearest" });
  const ultimo = !pasos.slice(paso + 1).some((otro) => buscar(otro.selector));
  const cuantos = pasos.filter((otro) => buscar(otro.selector)).length;
  const posicion = pasos.slice(0, paso + 1).filter((otro) => buscar(otro.selector)).length;
  bocadillo.innerHTML = `
    <p>${escaparHTML(segunIdioma(actual.es, actual.en))}</p>
    <div class="tutorial-pie">
      <span class="tutorial-puntos">${Array.from({ length: cuantos }, (_, i) => `<i class="${i === posicion - 1 ? "activo" : ""}"></i>`).join("")}</span>
      ${ultimo ? "" : `<button type="button" class="tutorial-saltar">${t("Saltar")}</button>`}
      <button type="button" class="tutorial-siguiente">${ultimo ? t("Entendido") : t("Siguiente")}</button>
    </div>`;
  recolocar();
  bocadillo.querySelector(".tutorial-siguiente").focus({ preventScroll: true });
  return undefined;
}

// El hueco iluminado sobre el elemento y el bocadillo al lado (debajo si cabe; si no, encima)
function recolocar() {
  if (!abierto || !abierto.elemento) return;
  const { foco, bocadillo, elemento } = abierto;
  const caja = elemento.getBoundingClientRect();
  const margen = 6;
  Object.assign(foco.style, {
    left: `${caja.left - margen}px`,
    top: `${caja.top - margen}px`,
    width: `${caja.width + margen * 2}px`,
    height: `${caja.height + margen * 2}px`
  });
  const ancho = bocadillo.offsetWidth;
  const alto = bocadillo.offsetHeight;
  const separacion = 16;
  const borde = 12;
  const abajo = caja.bottom + separacion + alto < window.innerHeight - borde;
  const arriba = caja.top - separacion - alto > borde;
  // Si no cabe ni encima ni debajo (un elemento muy alto), dentro de él, arriba
  const lado = abajo ? "abajo" : arriba ? "arriba" : "dentro";
  const top = lado === "abajo" ? caja.bottom + separacion : lado === "arriba" ? caja.top - separacion - alto : Math.max(borde, caja.top + separacion);
  const centro = caja.left + caja.width / 2;
  const left = Math.max(borde, Math.min(window.innerWidth - ancho - borde, centro - ancho / 2));
  bocadillo.dataset.lado = lado;
  bocadillo.style.left = `${left}px`;
  bocadillo.style.top = `${top}px`;
  bocadillo.style.setProperty("--flecha", `${Math.max(18, Math.min(ancho - 18, centro - left))}px`);
}

function enseñar(id, pasos) {
  cerrar(false);
  const capa = document.createElement("div");
  capa.className = "tutorial";
  capa.innerHTML = `<div class="tutorial-foco"></div><div class="tutorial-bocadillo" role="dialog" aria-live="polite"></div>`;
  // Dentro de la ventana abierta, si la hay (si no, quedaría debajo de ella)
  (document.querySelector("dialog[open]") || document.body).appendChild(capa);
  abierto = { id, pasos, paso: pasos.findIndex((paso) => buscar(paso.selector)), capa, foco: capa.querySelector(".tutorial-foco"), bocadillo: capa.querySelector(".tutorial-bocadillo") };
  capa.addEventListener("click", (e) => {
    if (e.target.closest(".tutorial-siguiente")) siguiente();
    else if (e.target.closest(".tutorial-saltar")) cerrar();
  });
  window.addEventListener("resize", recolocar);
  window.addEventListener("scroll", recolocar, true);
  document.addEventListener("keydown", alTeclear, true);
  pintarPaso(true);
}

// Al abrir una vista (js/navegacion.js) o una pantalla con su propio tutorial («overlays-editor»)
export function alAbrir(id) {
  const pasos = TUTORIALES[id];
  if (!pasos || vistos().has(id)) return;
  setTimeout(() => {
    if (abierto || vistos().has(id)) return;
    // Con una ventana abierta no se interrumpe (saldrá la próxima vez)
    if (document.querySelector("dialog[open]")) return;
    const vista = id === "overlays-editor" ? document.querySelector("#vista-overlays") : document.querySelector(`#vista-${id}`);
    if (vista && vista.hidden) return;
    if (!pasos.some((paso) => buscar(paso.selector))) return;
    enseñar(id, pasos);
  }, ESPERA);
}

// Volver a verlo (desde las preguntas frecuentes)
export function verTutorial(id) {
  const pasos = TUTORIALES[id];
  if (!pasos || !pasos.some((paso) => buscar(paso.selector))) return false;
  enseñar(id, pasos);
  return true;
}
