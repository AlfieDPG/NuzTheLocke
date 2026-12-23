// ---------- Un overlay para OBS (overlay.html?o=ID) ----------
//
// Sin sesión: lee el overlay (sus capas y los datos que va apuntando la web de su dueño, ver
// js/overlays/datos.js) y lo repinta cada vez que cambia. Se añade en OBS como fuente
// «Navegador» con el tamaño del overlay (1920 × 1080, normalmente). El fondo es transparente.
//
// Está puesta en un directo: si falla la conexión, lo que se veía se queda como estaba, sin avisos encima, y
// se vuelve a intentar sola.

import { CONFIG_FIREBASE, hayConfiguracion } from "./comun/firebase-config.js";
import { activarAppCheck } from "./comun/appcheck.js";
import { crearPintor, prepararFuentes } from "./overlays/pintar.js";
import { t } from "./comun/idioma.js";

const VERSION_SDK = "11.3.1";
const BASE_SDK = `https://www.gstatic.com/firebasejs/${VERSION_SDK}/`;

const canvas = document.getElementById("overlay");
const estado = document.querySelector(".estado");
const pintor = crearPintor(canvas);
let vuelta = 0; // (si llegan dos cambios seguidos, se queda el último)
const REINTENTO = 10 * 1000;

function avisar(texto) {
  estado.textContent = texto;
}

async function iniciar() {
  const id = new URLSearchParams(location.search).get("o");
  if (!id || !hayConfiguracion()) return avisar(t("Este enlace no vale."));
  try {
    const [app, firestore] = await Promise.all([import(`${BASE_SDK}firebase-app.js`), import(`${BASE_SDK}firebase-firestore.js`), prepararFuentes()]);
    const aplicacion = app.initializeApp(CONFIG_FIREBASE, "overlay");
    await activarAppCheck(BASE_SDK, aplicacion);
    const bd = firestore.getFirestore(aplicacion);
    const escuchar = () => firestore.onSnapshot(
      firestore.doc(bd, "overlays", id),
      (instantanea) => {
        if (!instantanea.exists()) {
          // (sin conexión, al arrancar también dice que no existe)
          if (!(instantanea.metadata || {}).fromCache) avisar(t("Este overlay ya no existe."));
          return;
        }
        const overlay = instantanea.data();
        if (canvas.width !== overlay.ancho || canvas.height !== overlay.alto) {
          canvas.width = overlay.ancho || 1920;
          canvas.height = overlay.alto || 1080;
        }
        avisar("");
        // Con sus letras ya puestas: en directo no puede verse un momento con otra
        const esta = ++vuelta;
        prepararFuentes(overlay).then(() => {
          if (esta === vuelta) pintor.pintar(overlay, overlay.datos || null);
        });
      },
      (error) => {
        // Firestore deja de escuchar tras un error: hay que volver a pedirlo
        console.error(error);
        if (!vuelta) avisar(t("No se ha podido cargar el overlay."));
        setTimeout(escuchar, REINTENTO);
      }
    );
    escuchar();
  } catch (error) {
    console.error(error);
    avisar(t("No se ha podido cargar el overlay."));
    recargar();
  }
}

// Si no ha llegado ni a arrancar (OBS abierto antes de tener internet), se recarga en cuanto la haya: recargar
// sin ella dejaría en el directo la página de error del navegador
function recargar() {
  setTimeout(() => {
    fetch(location.href, { cache: "no-store" }).then((respuesta) => (respuesta.ok ? location.reload() : recargar())).catch(recargar);
  }, REINTENTO);
}

iniciar();
