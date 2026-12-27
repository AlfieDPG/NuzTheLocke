// Prepara la web para publicarla: copia todo a publicar/ con el JS y el CSS minificados (sin
// comentarios ni espacios; el navegador baja menos y lo lee antes). Lo ejecuta GitHub Actions en
// cada push («npm run build», ver .github/workflows/publicar.yml); a mano no hace falta. Se sigue editando el código de siempre: esto
// solo cambia lo que se sirve.
//
// Además, en index.html, seguir.html y overlay.html se avisa de todos los módulos del arranque
// (<link rel="modulepreload">): así se piden todos a la vez en vez de uno tras otro según se van
// encontrando los import.
//
// Y se hacen las páginas de los level caps de cada juego (level-caps/platino.html...): la misma web, con su propio
// título para Google (js/comun/direcciones.js), y se apuntan en sitemap.xml.
//
// Para probarlo en el ordenador: npm install y luego npm run build (sale en publicar/).

import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, posix, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { transformSync } from "esbuild";
import { JUEGOS } from "../js/comun/juegos.js";
import { COMBATES, claveCombate, combatesDelJuego, etiquetaDe } from "../js/levelcaps/datos.js";
import { direccionDeLevelCaps, nombreLargo, tituloDeLevelCaps } from "../js/comun/direcciones.js";

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), "..");
const SALIDA = join(RAIZ, "publicar");

// Lo que no se publica: herramientas, notas y configuración
const FUERA = new Set([
  ".git", ".github", ".vscode", "node_modules", "publicar", "herramientas",
  "package.json", "package-lock.json", ".gitignore", "README.md", "LEEME-nube.md", "firestore.rules"
]);

// Ya vienen minificados (y con su licencia arriba, que hay que conservar)
const TAL_CUAL = new Set(["js/lucha/motor.js"]);

// Los módulos con los que arranca cada página (además de su <script type="module">). En index.html,
// Inicio: es la sección con la que se entra casi siempre.
const ARRANQUE = {
  "index.html": ["js/main.js", "js/inicio/index.js"],
  "seguir.html": ["js/seguir.js"],
  "overlay.html": ["js/overlay.js"]
};

let antes = 0;
let despues = 0;

function recorrer(carpeta) {
  for (const nombre of readdirSync(join(RAIZ, carpeta))) {
    const ruta = carpeta ? `${carpeta}/${nombre}` : nombre;
    if (!carpeta && FUERA.has(nombre)) continue;
    if (statSync(join(RAIZ, ruta)).isDirectory()) {
      recorrer(ruta);
      continue;
    }
    const destino = join(SALIDA, ruta);
    mkdirSync(dirname(destino), { recursive: true });
    const tipo = /\.(m?js|css)$/.exec(nombre)?.[1];
    if (!tipo || TAL_CUAL.has(ruta)) {
      cpSync(join(RAIZ, ruta), destino);
      continue;
    }
    const codigo = readFileSync(join(RAIZ, ruta), "utf8");
    let minificado;
    try {
      // Archivo por archivo, sin juntar nada: las rutas (import, import.meta.url, url() del CSS)
      // siguen valiendo igual
      minificado = transformSync(codigo, {
        loader: tipo === "css" ? "css" : "js",
        minify: true,
        legalComments: "none",
        charset: "utf8"
      }).code;
    } catch (error) {
      throw new Error(`No se ha podido minificar ${ruta}: ${error.message}`);
    }
    antes += codigo.length;
    despues += minificado.length;
    writeFileSync(destino, minificado);
  }
}

// Todos los módulos que importan (sin import(), que se bajan solo al hacer falta) los de entrada
function modulosDeArranque(entradas) {
  const vistos = new Set();
  const pendientes = [...entradas];
  const importes = /(?:^|[;\s])(?:import|export)\s*(?:[\w$*{}\s,]*?\s*from\s*)?["']([^"']+)["']/g;
  while (pendientes.length) {
    const archivo = pendientes.pop();
    if (vistos.has(archivo) || !existsSync(join(RAIZ, archivo))) continue;
    vistos.add(archivo);
    for (const [, destino] of readFileSync(join(RAIZ, archivo), "utf8").matchAll(importes)) {
      if (!destino.startsWith(".")) continue;
      pendientes.push(posix.normalize(posix.join(posix.dirname(archivo), destino)));
    }
  }
  return [...vistos];
}

function conModulos(html, entradas, pagina) {
  const scripts = new Set([...html.matchAll(/<script type="module" src="([^"]+)"/g)].map((m) => m[1]));
  const enlaces = modulosDeArranque(entradas)
    .filter((archivo) => !scripts.has(archivo))
    .map((archivo) => `<link rel="modulepreload" href="${archivo}">`)
    .join("");
  const primerScript = html.indexOf('<script type="module"');
  if (primerScript < 0) throw new Error(`${pagina}: no tiene <script type="module">`);
  return html.slice(0, primerScript) + enlaces + "\n  " + html.slice(primerScript);
}

function avisarModulos() {
  for (const [pagina, entradas] of Object.entries(ARRANQUE)) {
    const ruta = join(SALIDA, pagina);
    writeFileSync(ruta, conModulos(readFileSync(ruta, "utf8"), entradas, pagina));
  }
}

// ---------- Los level caps de cada juego, con su dirección ----------

const WEB = "https://www.nuzthelocke.es";

const escapar = (texto) => String(texto).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// Cambia un trozo del HTML que tiene que estar, una sola vez: si index.html cambia y ya no está, que falle la
// publicación en vez de salir quince páginas con el título de la portada
function cambiar(html, patron, nuevo, que) {
  const veces = html.match(new RegExp(patron.source, "g"));
  if (!veces || veces.length !== 1) throw new Error(`Páginas de level caps: ${que} sale ${veces ? veces.length : 0} veces en index.html`);
  return html.replace(patron, (_, ...grupos) => nuevo(grupos));
}

function paginaDeLevelCaps(html, juego, otros) {
  // Con todo superado, los gimnasios en cualquier orden (GS Vitro) salen cada uno con su tope
  const todos = new Set((COMBATES[juego.id] || []).map(claveCombate));
  const combates = combatesDelJuego(juego.id, todos, { conKanto: true });
  if (!combates.length) throw new Error(`Páginas de level caps: ${juego.id} no tiene combates`);
  const nombre = nombreLargo(juego);
  const titulo = tituloDeLevelCaps(juego);
  const primeros = combates.filter((c) => c.nombre).slice(0, 3).map((c) => `${c.nombre} ${c.nivel}`).join(", ");
  const descripcion = `Los level caps de ${nombre}: el nivel máximo antes de cada combate importante (${primeros}...). Márcalos según los superas, gratis y sin instalar nada.`;
  const direccion = WEB + direccionDeLevelCaps(juego.id);

  const atributo = (valor) => ([antes, despues]) => `${antes}${escapar(valor)}${despues}`;
  html = cambiar(html, /<meta charset="UTF-8">/, () => '<meta charset="UTF-8">\n  <base href="/">', "el charset");
  // En data-web, el título normal: el de la pestaña al irse a otra sección (js/comun/direcciones.js)
  html = cambiar(html, /<title>([^<]*)<\/title>/, ([deLaWeb]) => `<title data-web="${deLaWeb.replace(/"/g, "&quot;")}">${escapar(titulo)}</title>`, "el título");
  html = cambiar(html, /(<meta name="description" content=")[^"]*(">)/, atributo(descripcion), "la descripción");
  html = cambiar(html, /(<link rel="canonical" href=")[^"]*(">)/, atributo(direccion), "la dirección buena");
  html = cambiar(html, /(<meta property="og:title" content=")[^"]*(">)/, atributo(titulo), "og:title");
  html = cambiar(html, /(<meta property="og:description" content=")[^"]*(">)/, atributo(descripcion), "og:description");
  html = cambiar(html, /(<meta property="og:url" content=")[^"]*(">)/, atributo(direccion), "og:url");

  html = cambiar(html, /<html lang="es"/, () => '<html lang="es" data-idioma="es"', "<html>"); // js/comun/idioma.js

  // La lista ya escrita, para quien lea la página sin JavaScript (algunos buscadores). La web la cambia por la suya
  // al abrirse; mientras tanto la sección sigue escondida, como todas, para que no se vea pasar
  html = cambiar(html, /<\/head>/, () => "<noscript><style>#vista-levelcaps { display: block !important; }</style></noscript>\n</head>", "el final de <head>");
  const lista = combates.map((c) => {
    const donde = [etiquetaDe(c), c.lugar].filter(Boolean).join(", ");
    return `<li>${escapar(c.nombre || etiquetaDe(c))}${c.nombre ? ` (${escapar(donde)})` : ""}: nivel ${c.nivel}</li>`;
  }).join("");
  const enlaces = otros.map((otro) => `<a href="${direccionDeLevelCaps(otro.id)}">Level caps de ${escapar(nombreLargo(otro))}</a>`).join(" ");
  return cambiar(html, /<ol class="caps-lista"><\/ol>/,
    () => `<ol class="caps-lista"><li>Level caps de ${escapar(nombre)}</li>${lista}<li>${enlaces}</li></ol>`, "la lista de level caps");
}

function hacerLevelCaps() {
  const base = conModulos(readFileSync(join(RAIZ, "index.html"), "utf8"), ["js/main.js", "js/levelcaps/index.js"], "index.html");
  const direcciones = new Set();
  for (const juego of JUEGOS) {
    const direccion = direccionDeLevelCaps(juego.id);
    if (direcciones.has(direccion)) throw new Error(`Páginas de level caps: dos juegos con la dirección ${direccion}`);
    direcciones.add(direccion);
    const ruta = join(SALIDA, `${direccion}.html`);
    mkdirSync(dirname(ruta), { recursive: true });
    writeFileSync(ruta, paginaDeLevelCaps(base, juego, JUEGOS.filter((otro) => otro !== juego)));
  }
  const mapa = join(SALIDA, "sitemap.xml");
  const nuevas = [...direcciones].map((direccion) => `  <url><loc>${WEB}${direccion}</loc></url>\n`).join("");
  writeFileSync(mapa, readFileSync(mapa, "utf8").replace("</urlset>", `${nuevas}</urlset>`));
  return direcciones.size;
}

rmSync(SALIDA, { recursive: true, force: true });
recorrer("");
avisarModulos();
const paginas = hacerLevelCaps();
const kb = (n) => `${Math.round(n / 1024)} KB`;
console.log(`publicar/: JS y CSS de ${kb(antes)} a ${kb(despues)} (${relative(RAIZ, SALIDA)}), ${paginas} páginas de level caps`);
