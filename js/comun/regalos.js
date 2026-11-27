// ---------- Regalos de Pokédólares ----------
//
// Para celebrar algo con todo el mundo (p. ej. los 100 usuarios). La cantidad está aquí escrita (así
// nadie puede cambiársela y no hacen falta reglas nuevas); lo único que se guarda es que has
// canjeado cada regalo (cerrado su ventana), para que salga una sola vez (también entre dispositivos):
//
//   perfiles/{uid}.regalosVistos  { idRegalo: cuándo }
//
// Un regalo suma al saldo (saldo() en fichas.js) solo si lo has canjeado. Los ya pasados llevan
// «retirado»: su ventana no vuelve a salir (quien lo canjeó lo conserva; quien no, ya no lo tiene).
// Así, al entrar, solo sale el último y no una ventana tras otra.
//
// Para hacer otro regalo: retirar los de antes y añadir uno a REGALOS con un id nuevo (y sus textos
// en js/idiomas/en/juegos.js).

import { usuarioActual } from "./nube.js";
import { alCambiarMiPerfil, miPerfil, guardarMiPerfil } from "./perfiles.js";
import { t, LOCALE } from "./idioma.js";

export const REGALOS = [
  {
    id: "100-usuarios",
    pokedolares: 2000,
    titulo: "¡Ya somos más de 100!",
    // Antes de la cantidad
    texto: "¡Hola! Solo quería contaros que NuzTheLocke ya ha pasado de los 100 usuarios. ¡Gracias por usar la web!\n\nPara celebrarlo, os dejo un regalo a todos:",
    // Después de la cantidad
    despues: "Ya los tenéis en vuestro saldo: gastadlos en la Tienda o en huevos de la Colección, dentro de «Juegos».\n\nY una cosa más: si os gusta la web, pasádsela a vuestros amigos, a vuestro grupo de lockes o a quien sepáis que está jugando uno. Cuantos más seamos, más cosas podré ir añadiendo. ¡A por los 200!",
    firma: "Alfie",
    retirado: true
  },
  {
    // 2026-11: la web estuvo caída 24 horas
    id: "web-caida-2026-11",
    retirado: true,
    pokedolares: 1000,
    titulo: "¡La web vuelve a funcionar!",
    texto: "¡Hola! Durante las últimas 24 horas NuzTheLocke ha tenido problemas y no se podía entrar. Ya está todo arreglado y la web funciona como siempre: no os preocupéis, no se ha perdido nada.\n\nPor las molestias, os dejo un regalo a todos:",
    despues: "Ya los tenéis en vuestro saldo: gastadlos en la Tienda o en huevos de la Colección, dentro de «Juegos».\n\n¡Gracias por la paciencia!",
    firma: "Alfie"
  },
  {
    // 2026-11-27: el estilo «Parches» (y los tutoriales de cada sección)
    id: "parches-2026-11",
    pokedolares: 2000,
    titulo: "¡NuzTheLocke estrena estilo!",
    texto: "¡Hola! La web estrena estilo: ahora todo está hecho de parches cosidos, como los de una mochila, con sus costuras y su relieve. Junto con el logo nuevo, creo que le da a NuzTheLocke mucha personalidad. Espero que os guste tanto como a mí.\n\nTambién he metido tutoriales en cada sección: la primera vez que entréis en una, os explica cómo funciona, por si había algo que no terminaba de quedar claro.\n\nY sobre todo quería daros las gracias. No estoy haciendo ningún tipo de promoción y, aun así, cada día somos más. Es todo gracias al boca a boca y a que invitáis a vuestros amigos, y os estoy muy agradecido. Por eso, entre otras cosas, he hecho esta gran actualización, y voy a seguir currando para que la web mejore cada día.\n\nPara celebrarlo, os dejo un regalo a todos:",
    despues: "Pulsad «¡Canjear!» y se suman a vuestro saldo: gastadlos en la Tienda o en huevos de la Colección, dentro de «Juegos».\n\nSiento los fallos que dan algunas cosas, como el randomizer: tiene tantísimas combinaciones que no puedo probarlas todas, así que, de alguna forma, vosotros también sois mis beta testers. Si veis cualquier error o se os ocurre alguna mejora, contádmelo en el Foro o en el buzón de sugerencias de Inicio.\n\n¡Mil gracias por estar ahí!",
    boton: "¡Canjear!",
    firma: "Alfie"
  }
];

const parrafos = (texto) => t(texto).split(/\n\s*\n/).map((parrafo) => `<p>${parrafo}</p>`).join("");

// Lo que suman los regalos que ha canjeado
export function fichasDeRegalos(perfil) {
  const vistos = (perfil && perfil.regalosVistos) || {};
  return REGALOS.reduce((suma, regalo) => suma + (vistos[regalo.id] ? regalo.pokedolares : 0), 0);
}

// ---------- La ventana ----------

let enseñando = false;

function pendiente(perfil) {
  const vistos = (perfil && perfil.regalosVistos) || {};
  return REGALOS.find((regalo) => !regalo.retirado && !vistos[regalo.id]) || null;
}

function enseñar(regalo) {
  enseñando = true;
  const dialogo = document.createElement("dialog");
  // Ventana «Parches» (css/layout.css): el título en la cabecera de color y el resto, que se desplaza
  dialogo.className = "ventana-web ventana-parche regalo-ventana";
  dialogo.innerHTML = `
    <div class="ventana-desliza">
      <h2>${t(regalo.titulo)}</h2>
      <div class="ventana-texto regalo-antes">${parrafos(regalo.texto)}</div>
      <div class="regalo-cantidad">
        <span class="ficha-moneda grande"></span>
        <strong>+${regalo.pokedolares.toLocaleString(LOCALE)}</strong>
        <span>${t("Pokédólares")}</span>
      </div>
      <div class="ventana-texto regalo-despues">
        ${parrafos(regalo.despues)}
        ${regalo.firma ? `<p class="regalo-firma">— ${regalo.firma}</p>` : ""}
      </div>
    </div>
    <div class="dialogo-botones">
      <button type="button" class="ventana-aceptar">${t(regalo.boton || "¡Gracias!")}</button>
    </div>`;
  document.body.appendChild(dialogo);

  dialogo.querySelector("button").addEventListener("click", () => dialogo.close());
  dialogo.addEventListener("close", async () => {
    dialogo.remove();
    try {
      await guardarMiPerfil({ [`regalosVistos.${regalo.id}`]: Date.now() });
    } catch (error) {
      console.error(error); // saldrá otra vez la próxima vez que entre
    }
    enseñando = false;
    revisar(); // por si hay otro regalo detrás
  });
  dialogo.showModal();
}

// Con sesión, el perfil cargado y ya con mote (si no, está la ventana obligatoria del nombre)
function revisar() {
  const perfil = miPerfil();
  if (enseñando || !usuarioActual() || !perfil || !perfil.mote) return;
  const regalo = pendiente(perfil);
  if (regalo) enseñar(regalo);
}

export function iniciarRegalos() {
  alCambiarMiPerfil(revisar);
}
