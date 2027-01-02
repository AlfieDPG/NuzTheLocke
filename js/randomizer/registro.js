// ---------- El registro de una ROM randomizada ----------
//
// Si se pide («Con un registro»), con la ROM se baja un .txt con la semilla, el código de las normas y todo lo
// que ha cambiado: iniciales, estadísticas, tipos, ataques, salvajes, entrenadores, tiendas... Lleva spoilers.
//
// randomizar.js guarda cómo estaban los datos antes y cómo han quedado (fotoDe) y aquí se ponen en palabras. Es
// igual en todos los juegos: las zonas no llevan nombre (la ROM las numera), pero sí lo que salía antes en ellas.

import { cargarDatos, datos } from "../comun/datos.js";
import { tiposEs } from "../comun/tipos.js";
import { cambiosEnPalabras, lineaCambio, nombreEspecie, nombreAtaque, nombreObjeto, cargarFormas, cargarObjetosPropios } from "../comun/evoluciones-rom.js";
import { t, nombre } from "../comun/idioma.js";

const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const FLECHA = " → ";

let habilidades = null;
function nombreHabilidad(id) {
  if (!habilidades) habilidades = new Map(((datos && datos.habilidades) || []).map((entrada) => [entrada.id, entrada]));
  // (las propias de Boundless Black 2 están en la lista desde el 31000: ver js/partida/boundless.js)
  const entrada = habilidades.get(id) || habilidades.get(31000 + id);
  return entrada ? nombre(entrada) : `#${id}`;
}

const tipos = (lista) => lista.map((tipo) => tiposEs[tipo] || tipo).join("/");
const listaDeHabilidades = (lista) => [...new Set(lista.filter(Boolean))].map(nombreHabilidad).join(", ") || "–";
const listaDeObjetos = (lista) => lista.filter(Boolean).map(nombreObjeto).join(", ") || "–";
const nivelDe = (n) => (n ? ` ${t("Nv. {n}", { n })}` : "");

// ---------- Cada apartado: sus líneas ----------

function deIniciales({ antes, ahora }) {
  return antes.iniciales.map((id, i) => (id !== ahora.iniciales[i] ? `${nombreEspecie(id)}${FLECHA}${nombreEspecie(ahora.iniciales[i])}` : "")).filter(Boolean);
}

function dePokemon({ antes, ahora }) {
  const lineas = [];
  const mirar = (quien, a, b) => {
    const cambios = [];
    if (!igual(a.tipos, b.tipos)) cambios.push(`${tipos(a.tipos)}${FLECHA}${tipos(b.tipos)}`);
    if (!igual(a.stats, b.stats)) cambios.push(`${a.stats.join("/")}${FLECHA}${b.stats.join("/")}`);
    if (!igual(a.habilidades, b.habilidades)) cambios.push(`${listaDeHabilidades(a.habilidades)}${FLECHA}${listaDeHabilidades(b.habilidades)}`);
    if (!igual(a.objetos, b.objetos)) cambios.push(`${t("lleva")} ${listaDeObjetos(b.objetos)}`);
    if (a.captura !== b.captura) cambios.push(`${t("ratio de captura")} ${a.captura}${FLECHA}${b.captura}`);
    if (cambios.length) lineas.push(`${quien}: ${cambios.join(" · ")}`);
  };
  antes.especies.forEach((e, id) => e && ahora.especies[id] && mirar(nombreEspecie(id), e, ahora.especies[id]));
  antes.formas.forEach((f, i) => mirar(f.web ? nombreEspecie(f.web) : `${nombreEspecie(f.id)} (${t("forma {n}", { n: f.forma })})`, f, ahora.formas[i]));
  return lineas;
}

function deAprende({ antes, ahora }) {
  return ahora.aprende
    .map((lista, id) => (lista && !igual(lista, antes.aprende[id]) ? `${nombreEspecie(id)}: ${lista.map(([ataque, nivel]) => `${nivel} ${nombreAtaque(ataque)}`).join(", ")}` : ""))
    .filter(Boolean);
}

function deAtaques({ antes, ahora }) {
  const enTexto = ([tipo, potencia, precision, pp]) => `${tiposEs[tipo] || tipo} ${potencia || "–"}/${precision > 100 || !precision ? "–" : precision}/${pp}`;
  return antes.ataques.map((a, id) => (a && !igual(a, ahora.ataques[id]) ? `${nombreAtaque(id)}: ${enTexto(a)}${FLECHA}${enTexto(ahora.ataques[id])}` : "")).filter(Boolean);
}

const deLista = (como, antes, ahora) => (antes && ahora
  ? antes.map((ataque, i) => (ataque !== ahora[i] ? `${como(i)}: ${nombreAtaque(ataque)}${FLECHA}${nombreAtaque(ahora[i])}` : "")).filter(Boolean)
  : []);

// Cómo se llama cada tipo de zona, por el nombre que le da cada motor
const ZONAS = [
  [/especial|swayGrass/, "hierba que se mueve"], [/hierba-(alta|doble)/, "hierba alta"], [/^hierba|ground|tairyo|^day$|^night$/, "hierba"], [/flores/, "flores"],
  [/surf|^agua(-0)?$|water/, "surf"], [/pesca|vieja|buena|super|agua-|boro|ii_mons|sugoi/, "pesca"], [/roca/, "Golpe Roca"], [/enjambre/, "enjambre"], [/incursion/, "incursiones"], [/subsuelo/, "subsuelo"]
];
const nombreDeZona = (zona) => t((ZONAS.find(([patron]) => patron.test(zona)) || [])[1] || "otros");

function deSalvajes({ antes, ahora }) {
  const lineas = [];
  antes.salvajes.forEach((area, i) => {
    const deAhora = ahora.salvajes[i];
    const porZona = new Map(); // tipo de zona -> Set de «X Nv. 3-5 → Y»
    area.forEach(({ zona, huecos }, z) => {
      huecos.forEach(([especie, min, max], h) => {
        const nuevo = deAhora && deAhora[z] && deAhora[z].huecos[h];
        if (!nuevo || !especie || igual([especie, min, max], nuevo)) return;
        const niveles = (a, b) => nivelDe(a && b && a !== b ? `${a}-${b}` : a || b);
        const suyas = porZona.get(nombreDeZona(zona)) || new Set();
        suyas.add(`${nombreEspecie(especie)}${niveles(min, max)}${FLECHA}${nombreEspecie(nuevo[0])}${min === nuevo[1] && max === nuevo[2] ? "" : niveles(nuevo[1], nuevo[2])}`);
        porZona.set(nombreDeZona(zona), suyas);
      });
    });
    for (const [zona, suyas] of porZona) lineas.push(`${t("Zona {n}", { n: i + 1 })} · ${zona}: ${[...suyas].join(", ")}`);
  });
  const claros = antes.claros.map((id, i) => (id && id !== ahora.claros[i] ? `${nombreEspecie(id)}${FLECHA}${nombreEspecie(ahora.claros[i])}` : "")).filter(Boolean);
  if (claros.length) lineas.push(`${t("Claros ocultos")}: ${[...new Set(claros)].join(", ")}`);
  return lineas;
}

function deEstaticos({ ahora }) {
  const estaticos = ahora.estaticos.filter((e) => e.de && e.a && e.de !== e.a).map((e) => `${nombreEspecie(e.de)}${nivelDe(e.nivel)}${FLECHA}${nombreEspecie(e.a)}`);
  const totems = ahora.totems.filter((e) => e.a && e.de !== e.a).map((e) => `${t("Tótem")}: ${nombreEspecie(e.de)}${FLECHA}${nombreEspecie(e.a)}`);
  return [...new Set([...estaticos, ...totems])];
}

function deIntercambios({ antes, ahora }) {
  const enTexto = (x) => t("das {pide} y te dan {da}", { pide: nombreEspecie(x.pide), da: nombreEspecie(x.da) }) + (x.objeto ? ` (${nombreObjeto(x.objeto)})` : "");
  return antes.intercambios.map((x, i) => (igual(x, ahora.intercambios[i]) ? "" : `${enTexto(x)}${FLECHA}${enTexto(ahora.intercambios[i])}`)).filter(Boolean);
}

const GRUPOS = { lideres: "líder", rivales: "rival" };
function deEntrenadores({ antes, ahora, nombres }) {
  const lineas = [];
  // (los ataques, solo los que lleva puestos a mano: los demás salen de los que aprende)
  const enTexto = (p) => `${nombreEspecie(p.especie)}${nivelDe(p.nivel)}${p.objeto ? ` @ ${nombreObjeto(p.objeto)}` : ""}${p.ataques.length ? ` [${p.ataques.map(nombreAtaque).join(", ")}]` : ""}`;
  antes.entrenadores.forEach((uno, i) => {
    const deAhora = ahora.entrenadores[i];
    if (!deAhora || igual(uno.pokemon, deAhora.pokemon)) return;
    const suyo = String((nombres && nombres[uno.indice]) || "").replace(/[^\p{L}\p{N} .,'’&-]/gu, "").trim();
    lineas.push(`#${uno.indice}${suyo ? ` ${suyo}` : ""}${GRUPOS[uno.grupo] ? ` (${t(GRUPOS[uno.grupo])})` : ""}`);
    lineas.push(`   ${t("antes")}: ${uno.pokemon.map(enTexto).join(", ")}`);
    lineas.push(`   ${t("ahora")}: ${deAhora.pokemon.map(enTexto).join(", ")}`);
  });
  return lineas;
}

// Las torres, los torneos y demás (./instalaciones.js): de cada uno, los Pokémon que pueden salir y por cuáles
function deInstalaciones({ antes, ahora }) {
  const porNombre = new Map();
  (antes.instalaciones || []).forEach((grupo, i) => {
    const suyos = porNombre.get(grupo.nombre) || new Set();
    const deAhora = (ahora.instalaciones[i] || { pokemon: [] }).pokemon;
    grupo.pokemon.forEach((id, k) => id && deAhora[k] && id !== deAhora[k] && suyos.add(`${nombreEspecie(id)}${FLECHA}${nombreEspecie(deAhora[k])}`));
    porNombre.set(grupo.nombre, suyos);
  });
  return [...porNombre].filter(([, suyos]) => suyos.size).map(([de, suyos]) => `${t(de)}: ${[...suyos].join(", ")}`);
}

function deTiendas({ antes, ahora }) {
  return antes.tiendas
    .map((lista, i) => (igual(lista, ahora.tiendas[i]) ? "" : `${t("Tienda {n}", { n: i + 1 })}: ${listaDeObjetos(lista)}${FLECHA}${listaDeObjetos(ahora.tiendas[i] || [])}`))
    .filter(Boolean);
}

const deSuelo = ({ antes, ahora }) => antes.suelo.map((id, i) => (id && id !== ahora.suelo[i] ? `${nombreObjeto(id)}${FLECHA}${nombreObjeto(ahora.suelo[i])}` : "")).filter(Boolean);

function dePrecios({ antes, ahora }) {
  return antes.precios.map((precio, id) => (id && precio !== ahora.precios[id] ? `${nombreObjeto(id)}: ${precio}${FLECHA}${ahora.precios[id]} ₽` : "")).filter(Boolean);
}

// ---------- El .txt ----------

// registro: { antes, ahora, nombres } de randomizar.js; opciones: [{ titulo, lineas }], lo elegido, en palabras
export async function textoDeRegistro({ registro, evoluciones, juego, semilla, codigo, opciones }) {
  await cargarDatos();
  await cargarFormas();
  await cargarObjetosPropios([registro.antes, registro.ahora].flatMap((foto) => [...foto.suelo, ...foto.tiendas.flat()]));
  const seccion = (titulo, lineas) => (lineas.length ? ["", `===== ${titulo} (${lineas.length}) =====`, ...lineas] : []);
  const entrenadores = deEntrenadores(registro);
  const lineas = [
    `${t("Registro del randomizer")} · ${juego}`,
    "NuzTheLocke",
    "",
    `${t("Semilla")}: ${semilla}`,
    `${t("Código de las normas")}: ${codigo}`,
    t("Con la misma ROM, la misma semilla y las mismas normas sale otra vez lo mismo."),
    "",
    `${t("Opciones")}:`,
    ...opciones.flatMap(({ titulo, lineas: suyas }) => suyas.map((linea) => `  ${titulo} · ${linea}`)),
    ...seccion(t("Iniciales"), deIniciales(registro)),
    ...seccion(t("Pokémon: tipos, estadísticas (PS/Ataque/Defensa/At. Esp./Def. Esp./Velocidad), habilidades y objetos"), dePokemon(registro)),
    ...seccion(t("Evoluciones"), (await cambiosEnPalabras(evoluciones)).map(lineaCambio)),
    ...seccion(t("Ataques que aprenden"), deAprende(registro)),
    ...seccion(t("Datos de los ataques (tipo, potencia/precisión/PP)"), deAtaques(registro)),
    ...seccion(t("MT"), deLista((i) => `${t("MT")}${String(i + 1).padStart(2, "0")}`, registro.antes.mt, registro.ahora.mt)),
    ...seccion(t("Tutores"), deLista((i) => t("Tutor {n}", { n: i + 1 }), registro.antes.tutor, registro.ahora.tutor)),
    ...seccion(t("Salvajes, por zonas (el juego las numera: se reconocen por lo que salía antes)"), deSalvajes(registro)),
    ...seccion(t("Estáticos y regalos"), deEstaticos(registro)),
    ...seccion(t("Intercambios"), deIntercambios(registro)),
    ...(entrenadores.length ? ["", `===== ${t("Entrenadores")} (${entrenadores.length / 3}) =====`, ...entrenadores] : []),
    ...seccion(t("Torres, torneos y demás combates"), deInstalaciones(registro)),
    ...seccion(t("Tiendas"), deTiendas(registro)),
    ...seccion(t("Objetos del suelo"), deSuelo(registro)),
    ...seccion(t("Precios"), dePrecios(registro))
  ];
  return lineas.join("\r\n") + "\r\n";
}
