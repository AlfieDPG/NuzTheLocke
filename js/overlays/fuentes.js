// ---------- Overlays: las letras ----------
//
// Las de la web (Baloo, Nunito, Blrrpix: css/base.css, o las de overlay.html) y, además, unas cuantas
// con más carácter para los temas (en fuentes/, con su licencia en OFL-overlays.txt). Estas se registran
// aquí con FontFace, así valen igual en el editor y en la página de OBS, y cada una solo se baja si
// algún texto la usa: usarFuente(id) la pide y, al llegar, avisa para repintar.
//
// «propia»: una de tu ordenador, por su nombre (OBS va en el mismo ordenador, así que también la tiene).

const archivo = (nombre) => new URL(`../../fuentes/${nombre}.woff2`, import.meta.url).href;

// familia: lo que va en ctx.font · archivo: si hay que bajarla · peso: el que tiene (negrita / normal)
export const FUENTES = {
  baloo: { nombre: "Baloo", familia: '"Baloo 2", system-ui, sans-serif', pesos: [500, 800] },
  nunito: { nombre: "Nunito", familia: '"Nunito", system-ui, sans-serif', pesos: [500, 900] },
  pixel: { nombre: "Pixel", familia: '"Blrrpix", monospace', pesos: [400, 400] },
  anton: { nombre: "Anton", familia: '"Anton", "Arial Narrow", sans-serif', archivo: "anton", propia: "Anton" },
  bangers: { nombre: "Bangers", familia: '"Bangers", fantasy', archivo: "bangers", propia: "Bangers" },
  bungee: { nombre: "Bungee", familia: '"Bungee", sans-serif', archivo: "bungee", propia: "Bungee" },
  titan: { nombre: "Titan One", familia: '"Titan One", sans-serif', archivo: "titan-one", propia: "Titan One" },
  lilita: { nombre: "Lilita One", familia: '"Lilita One", sans-serif', archivo: "lilita-one", propia: "Lilita One" },
  russo: { nombre: "Russo One", familia: '"Russo One", sans-serif', archivo: "russo-one", propia: "Russo One" },
  orbitron: { nombre: "Orbitron", familia: '"Orbitron", sans-serif', archivo: "orbitron", propia: "Orbitron" },
  arcade: { nombre: "Press Start 2P", familia: '"Press Start 2P", monospace', archivo: "press-start", propia: "Press Start 2P" },
  rotulador: { nombre: "Caveat Brush", familia: '"Caveat Brush", cursive', archivo: "caveat-brush", propia: "Caveat Brush" },
  terror: { nombre: "Creepster", familia: '"Creepster", fantasy', archivo: "creepster", propia: "Creepster" },
  cinzel: { nombre: "Cinzel", familia: '"Cinzel", serif', archivo: "cinzel", propia: "Cinzel" },
  pacifico: { nombre: "Pacifico", familia: '"Pacifico", cursive', archivo: "pacifico", propia: "Pacifico" },
  gruesa: { nombre: "Arial Black", familia: '"Arial Black", "Arial Bold", sans-serif', pesos: [500, 800] },
  normal: { nombre: "Arial", familia: "Arial, Helvetica, sans-serif", pesos: [400, 800] }
};

const pedidas = new Map(); // id -> promesa
const avisar = new Set();

// Quien quiera repintar cuando llegue una letra
export function alLlegarFuente(funcion) {
  avisar.add(funcion);
  return () => avisar.delete(funcion);
}

export function usarFuente(id) {
  const fuente = FUENTES[id];
  if (!fuente || !fuente.archivo || pedidas.has(id) || typeof FontFace === "undefined") return pedidas.get(id) || Promise.resolve();
  const cara = new FontFace(fuente.propia, `url("${archivo(fuente.archivo)}") format("woff2")`);
  const promesa = cara.load()
    .then((cargada) => {
      document.fonts.add(cargada);
      for (const funcion of avisar) funcion();
    })
    .catch((error) => console.error("No se ha podido cargar la letra", id, error));
  pedidas.set(id, promesa);
  return promesa;
}

// Las letras que usa un overlay (y las de siempre), listas
let deSiempre = null;
export function prepararFuentes(overlay = null) {
  if (!deSiempre) {
    deSiempre = document.fonts
      ? Promise.all(['800 20px "Baloo 2"', '900 20px "Nunito"', '400 20px "Blrrpix"'].map((f) => document.fonts.load(f).catch(() => null)))
      : Promise.resolve();
  }
  const ids = new Set();
  for (const capa of (overlay && overlay.capas) || []) {
    // (también las de los que llevan la suya)
    for (const cual of [capa, ...Object.values(capa.propios || {})]) for (const campo of ["fuente", "fuenteTitulo"]) if (cual[campo]) ids.add(cual[campo]);
  }
  return Promise.all([deSiempre, ...[...ids].map(usarFuente)]);
}

// Lo que va en ctx.font. c: { fuente, fuentePropia, negrita, cursiva }
export function fuenteCSS(c, tamano) {
  const cursiva = c.cursiva ? "italic " : "";
  const px = Math.max(4, tamano);
  if (c.fuente === "propia" && c.fuentePropia) {
    const limpia = String(c.fuentePropia).replace(/["\\;{}]/g, "").slice(0, 60);
    return `${cursiva}${c.negrita === false ? 400 : 700} ${px}px "${limpia}", "Baloo 2", sans-serif`;
  }
  const fuente = FUENTES[c.fuente] || FUENTES.baloo;
  if (fuente.archivo) usarFuente(c.fuente);
  const peso = fuente.pesos ? fuente.pesos[c.negrita === false ? 0 : 1] : 400;
  return `${cursiva}${peso} ${px}px ${fuente.familia}`;
}
