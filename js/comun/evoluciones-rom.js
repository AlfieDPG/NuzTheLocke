// ---------- Las evoluciones que cambia el randomizer, en palabras ----------
//
// El randomizer (js/randomizer/randomizar.js, cambiosDeEvoluciones) apunta qué evoluciones de la ROM
// han quedado distintas: "origen>destino|claves de antes|claves de ahora;..." (las claves, allí).
// Aquí se ponen en el idioma de la web, para el .txt que se descarga con la ROM y para el botón
// «Evoluciones» del locke (js/versus/evoluciones.js).

import { cargarDatos, datos, buscarPorNombreIngles } from "./datos.js";
import { OBJETOS_EN } from "../partida/datos-3ds.js";
import { t, nombre } from "./idioma.js";

// "1>2|n:16|n:14;..." -> [{ origen, destino, antes: ["n:16"], ahora: ["n:14"] }]
export function leerCambios(texto) {
  if (!texto || typeof texto !== "string") return [];
  return texto.split(";").map((entrada) => {
    const [especies = "", antes = "", ahora = ""] = entrada.split("|");
    const [origen, destino] = especies.split(">").map(Number);
    const lista = (x) => x.split(",").filter(Boolean);
    return { origen, destino, antes: lista(antes), ahora: lista(ahora) };
  }).filter((c) => c.origen > 0 && c.destino > 0);
}

const porId = new WeakMap();
function buscarId(lista, id) {
  if (!porId.has(lista)) porId.set(lista, new Map(lista.map((entrada) => [entrada.id, entrada])));
  return porId.get(lista).get(id) || null;
}

export function nombreEspecie(id) {
  const entrada = datos && buscarId(datos.pokemon, id);
  return entrada ? nombre(entrada) : `#${id}`;
}

function nombreAtaque(id) {
  const entrada = datos && buscarId(datos.ataques, id);
  return entrada ? nombre(entrada) : t("Ataque {n}", { n: id });
}

function nombreObjeto(id) {
  const ingles = OBJETOS_EN[id];
  const entrada = ingles && datos ? buscarPorNombreIngles(datos.objetos, ingles) : null;
  return entrada ? nombre(entrada) : ingles || t("Objeto {n}", { n: id });
}

// Una clave en palabras: «nivel 30», «Piedra Fuego», «intercambio llevando Roca del Rey»...
function textoClave(clave) {
  const [tipo, dato] = clave.split(":");
  const n = Number(dato) || 0;
  const conNivel = (texto) => (n ? t(texto, { n }) : t("subir de nivel"));
  switch (tipo) {
    case "n": return conNivel("nivel {n}");
    case "nm": return `${conNivel("nivel {n}")} ${t("(solo machos)")}`;
    case "nh": return `${conNivel("nivel {n}")} ${t("(solo hembras)")}`;
    case "ata": return `${conNivel("nivel {n}")} ${t("con más Ataque que Defensa")}`;
    case "def": return `${conNivel("nivel {n}")} ${t("con más Defensa que Ataque")}`;
    case "igual": return `${conNivel("nivel {n}")} ${t("con el mismo Ataque que Defensa")}`;
    case "dia": return `${conNivel("nivel {n}")} ${t("de día")}`;
    case "noche": return `${conNivel("nivel {n}")} ${t("de noche")}`;
    case "anochecer": return `${conNivel("nivel {n}")} ${t("al anochecer")}`;
    case "lluvia": return `${conNivel("nivel {n}")} ${t("con lluvia")}`;
    case "reves": return `${conNivel("nivel {n}")} ${t("con la consola boca abajo")}`;
    case "siniestro": return `${conNivel("nivel {n}")} ${t("con un Pokémon de tipo Siniestro en el equipo")}`;
    case "cumbre": return `${conNivel("nivel {n}")} ${t("en una cumbre")}`;
    case "shed": return `${conNivel("nivel {n}")} ${t("(con hueco en el equipo y una Poké Ball)")}`;
    case "am": return t("amistad");
    case "amd": return t("amistad de día");
    case "amn": return t("amistad de noche");
    case "i": return t("intercambio");
    case "io": return t("intercambio llevando {objeto}", { objeto: nombreObjeto(n) });
    case "ie": return t("intercambio por un Pokémon concreto");
    case "p": return nombreObjeto(n);
    case "pm": return `${nombreObjeto(n)} ${t("(solo machos)")}`;
    case "ph": return `${nombreObjeto(n)} ${t("(solo hembras)")}`;
    case "o": return t("subir de nivel llevando {objeto}", { objeto: nombreObjeto(n) });
    case "od": return t("subir de nivel de día llevando {objeto}", { objeto: nombreObjeto(n) });
    case "on": return t("subir de nivel de noche llevando {objeto}", { objeto: nombreObjeto(n) });
    case "b": return t("belleza");
    case "a": return t("subir de nivel sabiendo {ataque}", { ataque: nombreAtaque(n) });
    case "e": return t("subir de nivel con {pokemon} en el equipo", { pokemon: nombreEspecie(n) });
    case "magn": return t("subir de nivel en un lugar magnético");
    case "musgo": return t("subir de nivel junto a la Roca Musgo");
    case "hielo": return t("subir de nivel junto a la Roca Hielo");
    case "afecto": return t("subir de nivel con afecto sabiendo un ataque de tipo Hada");
    default: return t("forma especial");
  }
}

const unir = (claves) => claves.map(textoClave).join(` ${t("o")} `);

// Cada cambio, listo para enseñar: { origen, destino, de, a, nombre ("Golbat → Crobat"), tipo, antes, ahora }
//   tipo: "tambien" (lo de antes sigue y se suma algo), "cambia", "nueva" o "quitada"
//   antes / ahora: en palabras («amistad», «nivel 37»); en «tambien», ahora es solo lo que se suma
export async function cambiosEnPalabras(texto) {
  const cambios = leerCambios(texto);
  if (!cambios.length) return [];
  await cargarDatos();
  return cambios.map((c) => {
    const sumadas = c.ahora.filter((clave) => !c.antes.includes(clave));
    const sigue = c.antes.length && c.antes.every((clave) => c.ahora.includes(clave));
    const tipo = !c.antes.length ? "nueva" : !c.ahora.length ? "quitada" : sigue ? "tambien" : "cambia";
    const de = nombreEspecie(c.origen);
    const a = nombreEspecie(c.destino);
    return {
      ...c, de, a, nombre: `${de} → ${a}`, tipo,
      textoAntes: unir(c.antes),
      textoAhora: unir(tipo === "tambien" ? sumadas : c.ahora)
    };
  });
}

// Una línea de texto plano: «Golbat → Crobat: amistad; también nivel 37»
export function lineaCambio(c) {
  if (c.tipo === "nueva") return `${c.nombre}: ${c.textoAhora} ${t("(evolución nueva)")}`;
  if (c.tipo === "quitada") return `${c.nombre}: ${t("ya no evoluciona (antes: {antes})", { antes: c.textoAntes })}`;
  if (c.tipo === "tambien") return `${c.nombre}: ${c.textoAntes}; ${t("también")} ${c.textoAhora}`;
  return `${c.nombre}: ${c.textoAntes} → ${c.textoAhora}`;
}

// El .txt entero. juego: su nombre; reglas: las de las evoluciones (js/randomizer/reglas.js)
export async function textoEvoluciones(texto, juego = "", reglas = null) {
  const cambios = await cambiosEnPalabras(texto);
  if (!cambios.length) return "";
  const opciones = reglas
    ? [
        reglas.modo && reglas.modo !== "no" ? t("Evoluciones aleatorias") : "",
        reglas.dificiles ? t("Facilitar evoluciones complejas") : "",
        reglas.objetos ? t("Facilitar evoluciones por objeto") : "",
        reglas.niveles ? t("Bajar niveles de evolución") : ""
      ].filter(Boolean)
    : [];
  const lineas = [
    juego ? t("Evoluciones cambiadas · {juego}", { juego }) : t("Evoluciones cambiadas"),
    "NuzTheLocke",
    "",
    ...(opciones.length ? [`${t("Opciones")}: ${opciones.join(", ")}`] : []),
    t("Lo que no sale aquí evoluciona como siempre. Con «también», la forma de siempre sigue funcionando."),
    "",
    ...cambios.map(lineaCambio)
  ];
  return lineas.join("\r\n") + "\r\n";
}

// Descarga el .txt (con BOM: así el Bloc de notas viejo no estropea las tildes ni las flechas)
export function descargarTexto(texto, archivo) {
  const enlace = document.createElement("a");
  enlace.href = URL.createObjectURL(new Blob(["\uFEFF", texto], { type: "text/plain;charset=utf-8" }));
  enlace.download = archivo;
  enlace.click();
  setTimeout(() => URL.revokeObjectURL(enlace.href), 60000);
}
