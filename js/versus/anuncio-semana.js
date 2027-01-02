// ---------- El mensaje de inicio que anuncia el locke de la semana ----------
//
// Ya escrito, en español y en inglés. Corto a propósito: qué toca, qué se gana y dónde se apunta uno. Las normas y los pasos no
// van aquí: están en la ventana de «Ver y apuntarme» y dentro del propio locke. El del primero presenta además la novedad.

import { nombreJuego } from "../comun/campo-juego.js";
import { JUEGOS } from "../comun/juegos.js";
import { plazasDe } from "../comun/semana.js";
import { nombreEnIngles } from "./semanas-preparadas.js";

export async function textosDelAnuncio(locke, primero) {
  const { default: en } = await import("../idiomas/en/index.js");
  const suyo = JUEGOS.find((juego) => juego.id === locke.juego);
  const juego = (idioma) => (suyo ? suyo[idioma] : nombreJuego(locke));
  const vidas = locke.vidasIniciales || 0;
  const { premio } = locke;
  const [conVidas, conVidasEn] = locke.vidasIlimitadas ? ["con vidas ilimitadas", "with unlimited lives"]
    : vidas === 1 ? ["con una sola vida", "with a single life"] : [`con ${vidas} vidas`, `with ${vidas} lives`];
  const descripcion = locke.descripcion || "";
  const descripcionEn = en[descripcion] || "";
  // El juego, solo si no lo dice ya la descripción
  const ficha = (nombre, texto, con) => [nombre && !nombre.split(" / ").some((cada) => texto.includes(cada)) ? nombre : "", con].filter(Boolean).join(", ");
  const juntar = (lista) => lista.filter(Boolean).join("\n\n");
  return {
    titulo: primero ? "¡Estrenamos el locke de la semana!" : "¡Nuevo locke de la semana!",
    tituloEn: primero ? "Our first locke of the week!" : "New locke of the week!",
    texto: juntar([
      primero ? "¡Hola! A partir de ahora, cada viernes habrá un locke nuevo para todos. Cada uno lo juega en su partida y vemos quién llega más lejos."
        : "¡Hola! Se acabó la semana, toca locke nuevo.",
      `${primero ? "Empezamos con" : "Esta vez,"} «${locke.nombre}» (${ficha(juego("es"), descripcion, conVidas)}). ${descripcion}`.trim(),
      premio ? `Si os lo pasáis, os lleváis ${premio} Pokédólares. Y son para todos, no solo para el primero.` : "",
      primero ? `Hay ${plazasDe(locke)} plazas. Dadle a «Ver y apuntarme» y ahí tenéis las normas y los pasos. Dentro hay un chat, así que lo mismo hasta conocéis gente para jugar más lockes.`
        : "¿Seguís con el de la semana pasada? Tranquilos, podéis terminarlo igual y llevaros su premio.",
      primero ? "Y otra cosa nueva: con «Buscar lockes», en la sección Lockes, podéis encontrar compañeros para los vuestros o pedir plaza en los de otros." : "",
      "¡Nos vemos dentro!"
    ]),
    textoEn: juntar([
      primero ? "Hi! From now on, there'll be a new locke for everyone every Friday. We each play it on our own save and see who gets the furthest."
        : "Hi! The week's over, so it's time for a new locke.",
      `${primero ? "We're starting with" : "This time,"} “${nombreEnIngles(locke.nombre)}” (${ficha(juego("en"), descripcionEn, conVidasEn)}). ${descripcionEn}`.trim(),
      premio ? `Beat it and you get ${premio} Pokédollars. And that's for everyone, not just the first one.` : "",
      primero ? `There are ${plazasDe(locke)} spots. Press “See it and join” for the rules and the steps. There's a chat inside, so you might even meet people to play more lockes with.`
        : "Still playing last week's? Don't worry, you can finish it all the same and get its prize.",
      primero ? "And another new thing: with “Find lockes”, in the Lockes section, you can find players for yours or ask for a spot in someone else's." : "",
      "See you inside!"
    ])
  };
}
