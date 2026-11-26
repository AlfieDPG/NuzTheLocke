// ---------- Un overlay para OBS (overlay.html?o=ID) ----------
//
// Sin sesión: lee el overlay (sus capas y los datos que va apuntando la web de su dueño, ver
// js/overlays/datos.js) y lo repinta cada vez que cambia. Se añade en OBS como fuente
// «Navegador» con el tamaño del overlay (1920 × 1080, normalmente). El fondo es transparente.

import { CONFIG_FIREBASE, hayConfiguracion } from "./comun/firebase-config.js";
import { activarAppCheck } from "./comun/appcheck.js";
import { crearPintor, prepararFuentes } from "./overlays/pintar.js";
import { t } from "./comun/idioma.js";

const VERSION_SDK = "11.3.1";
const BASE_SDK = `https://www.gstatic.com/firebasejs/${VERSION_SDK}/`;

const canvas = document.getElementById("overlay");
const estado = document.querySelector(".estado");
const pintor = crearPintor(canvas);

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
    firestore.onSnapshot(
      firestore.doc(bd, "overlays", id),
      (instantanea) => {
        if (!instantanea.exists()) return avisar(t("Este overlay ya no existe."));
        const overlay = instantanea.data();
        if (canvas.width !== overlay.ancho || canvas.height !== overlay.alto) {
          canvas.width = overlay.ancho || 1920;
          canvas.height = overlay.alto || 1080;
        }
        avisar("");
        pintor.pintar(overlay, overlay.datos || null);
      },
      () => avisar(t("No se ha podido cargar el overlay."))
    );
  } catch (error) {
    console.error(error);
    avisar(t("No se ha podido cargar el overlay."));
  }
}

iniciar();
