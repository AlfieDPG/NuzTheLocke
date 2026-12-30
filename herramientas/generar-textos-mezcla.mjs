// ---------- datos/mezcla-textos-{es,en,fr,it,de}.json: cómo se llama lo de «Más generaciones» ----------
//
// Los nombres y descripciones de los Pokémon, ataques, habilidades y objetos que se añaden a Negro 2 y Blanco 2, en los
// cinco idiomas del juego, para ponerlos detrás de los suyos (js/randomizer/mezcla-textos.js). Los oficiales, de los CSV de
// PokéAPI (github.com/PokeAPI/pokeapi, data/v2/csv); los demás, de herramientas/mezcla/: mensajes.mjs y habilidades.txt (los
// escritos para la web), cortas.txt (los oficiales que no caben, más cortos) y numeros.json (qué es cada número en el juego que sale, y lo que mide cada letra).
//
//   node herramientas/generar-textos-mezcla.mjs <carpeta con los CSV> [carpeta de salida]
//
// Lo que sale: { hada, archivos: { "n.º del archivo de a/0/0/2": { desde: cuántos textos tiene que tener el del juego,
// mas: [los que van detrás; un número, el mismo que ese], cambia: { n: texto } } }, altura, peso (de lo de detrás, en
// decímetros y hectogramos), formasDesde }. Comprueba que cada texto quepa en su sitio.

import { readFileSync, writeFileSync } from "node:fs";
import * as M from "./mezcla/mensajes.mjs";

const RAIZ = new URL("../", import.meta.url);
const deLaWeb = (ruta) => JSON.parse(readFileSync(new URL(ruta, RAIZ), "utf8"));
const [csv, salida = new URL("datos/", RAIZ).href] = process.argv.slice(2);
const { objetos, formas, normales, maquinas, anchos } = deLaWeb("herramientas/mezcla/numeros.json");
const juego = deLaWeb("datos/partida-boundless.json");
const { MEGAS_BOUNDLESS } = await import(new URL("js/randomizer/boundless.js", RAIZ));

const NUMERO_IDIOMA = { es: 7, en: 9, fr: 5, it: 8, de: 6 };

// ---------- Los CSV ----------

function* filas(nombre) {
  const s = readFileSync(`${csv}/${nombre}.csv`, "utf8");
  let campos = null;
  let fila = [];
  let campo = "";
  let dentro = false;
  for (let i = 0; i <= s.length; i++) {
    const c = s[i];
    if (dentro) {
      if (c === '"' && s[i + 1] === '"') campo += s[++i];
      else if (c === '"') dentro = false;
      else campo += c;
    } else if (c === '"') dentro = true;
    else if (c === "," || c === "\n" || c === undefined) {
      fila.push(campo.replace(/\r$/, ""));
      campo = "";
      if (c === ",") continue;
      if (!campos) campos = fila;
      else if (fila.length === campos.length) yield Object.fromEntries(campos.map((k, n) => [k, fila[n]]));
      fila = [];
    } else campo += c;
  }
}

const deIdioma = Object.fromEntries(Object.entries(NUMERO_IDIOMA).map(([idioma, n]) => [n, idioma]));
// (sin los guiones de partir palabras ni las letras que no tiene el juego)
const limpio = (s) => s.replace(/\u00ad\s?/g, "").replace(/\s+|\\n/g, " ").replace(/ {2,}/g, " ").replace(/℃/g, "°C").replace(/−/g, "-").replace(/[—–]/g, "―").replace(/ō/g, "o").trim();
const nombresDe = (archivo) => {
  const nombres = {};
  for (const f of filas(archivo)) {
    const idioma = deIdioma[f.local_language_id];
    if (idioma) (nombres[idioma] ||= new Map()).set(Number(Object.values(f)[0]), limpio(f.name ?? f.form_name));
  }
  return nombres;
};

// Las descripciones, de la más nueva a la más vieja (sin las de relleno, que son la misma para muchos)
const descripcionesDe = (archivo) => {
  const textos = Object.fromEntries(M.IDIOMAS.map((idioma) => [idioma, new Map()]));
  const veces = new Map();
  for (const f of filas(archivo)) {
    const idioma = deIdioma[f.language_id];
    if (!idioma) continue;
    const id = Number(Object.values(f)[0]);
    const texto = limpio(f.flavor_text);
    if (!texto || texto.includes("[VAR")) continue;
    const suyos = textos[idioma].get(id) || [];
    suyos.push([Number(f.version_group_id || f.version_id), texto]);
    textos[idioma].set(id, suyos);
    const clave = `${idioma}${texto}`;
    veces.set(clave, (veces.get(clave) || new Set()).add(id));
  }
  for (const idioma of M.IDIOMAS) {
    for (const [id, suyos] of textos[idioma]) {
      textos[idioma].set(id, suyos.filter(([, s]) => veces.get(`${idioma}${s}`).size < 15).sort((a, b) => b[0] - a[0]).map(([, s]) => s));
    }
  }
  return textos;
};

const pokemon = nombresDe("pokemon_species_names");
const ataques = nombresDe("move_names");
const habilidades = nombresDe("ability_names");
const nombresObjetos = nombresDe("item_names");
const nombresFormas = nombresDe("pokemon_form_names");
const tipos = nombresDe("type_names");
const naturalezas = nombresDe("nature_names");
const deAtaques = descripcionesDe("move_flavor_text");
const deHabilidades = descripcionesDe("ability_flavor_text");
const deObjetos = descripcionesDe("item_flavor_text");
const dePokemon = descripcionesDe("pokemon_species_flavor_text");

const generos = {};
for (const f of filas("pokemon_species_names")) {
  const idioma = deIdioma[f.local_language_id];
  if (idioma) (generos[idioma] ||= new Map()).set(Number(f.pokemon_species_id), f.genus);
}
const medidas = new Map([...filas("pokemon")].map((f) => [Number(f.id), [Number(f.height), Number(f.weight)]]));
const formaDe = new Map([...filas("pokemon_forms")].map((f) => [f.identifier, { id: Number(f.id), pokemon: Number(f.pokemon_id) }]));
const enIngles = new Map([...nombresObjetos.en].map(([id, nombre]) => [nombre, id]).reverse());

// ---------- Escribir ----------

const LINEA = "\uFFFE";
const codigo = (...n) => String.fromCharCode(0xf000, ...n);
const PAGINA = codigo(0xbe01, 0);
const SUBE = codigo(0xbe00, 0);
const HUECOS = { P: codigo(0x102, 1, 0), A: codigo(0x107, 1, 1), O: codigo(0x109, 1, 1), H: codigo(0x106, 1, 1), E: codigo(0x10d, 1, 1) };
const ANCHO_HUECO = { [HUECOS.P]: 60, [HUECOS.A]: 90, [HUECOS.O]: 100, [HUECOS.H]: 90, [HUECOS.E]: 90 }; // (los más largos)
const EN_COMBATE = 232;
const HABLADO = 228;

const medir = (s) => {
  let ancho = 0;
  for (const [hueco, suyo] of Object.entries(ANCHO_HUECO)) {
    ancho += (s.split(hueco).length - 1) * suyo;
    s = s.replaceAll(hueco, "");
  }
  return [...s].reduce((suma, c) => suma + (anchos[c] ?? 6), ancho);
};

// En líneas de «ancho» puntos (el espacio de delante de ! ? : ; en francés no se parte)
function partir(texto, ancho) {
  const lineas = [];
  let linea = "";
  for (const palabra of texto.replace(/ (?=[!?:;»])/g, "\u00a0").split(" ")) {
    const seguida = linea ? `${linea} ${palabra}` : palabra;
    if (linea && medir(seguida) > ancho) {
      lineas.push(linea);
      linea = palabra;
    } else linea = seguida;
  }
  return [...lineas, linea].map((l) => l.replaceAll("\u00a0", " "));
}

const fallos = [];
const avisos = [];
function encajar(texto, ancho, cuantas, donde) {
  const lineas = partir(texto, ancho);
  if (lineas.length > cuantas || lineas.some((l) => medir(l) > ancho)) fallos.push(`${donde}: no cabe «${lineas.join(" / ")}»`);
  return lineas.join(LINEA);
}
const enFrases = (texto) => texto.match(/.+?(?:[.!?…]+(?=\s+[\p{Lu}¡¿«“„]|$)|$)/gu).map((s) => s.trim()).filter(Boolean);

// Las que están escritas más cortas (cortas.txt): { "es|ataque|593": texto }
const cortas = Object.fromEntries(readFileSync(new URL("herramientas/mezcla/cortas.txt", RAIZ), "utf8").trim().split(/\r?\n/).map((l) => [l.slice(0, l.lastIndexOf("|")), l.slice(l.lastIndexOf("|") + 1)]));

// La primera que quepa (de la más nueva a la más vieja); si no cabe ninguna, la corta, o las primeras frases que quepan
function laQueQuepa(textos, ancho, cuantas, donde, corta) {
  const cabe = (s) => {
    const lineas = partir(s, ancho);
    return lineas.length <= cuantas && lineas.every((l) => medir(l) <= ancho);
  };
  if (!textos?.length) {
    fallos.push(`${donde}: sin descripción`);
    return "";
  }
  let entera = textos.find(cabe) || (corta in cortas && cabe(cortas[corta]) ? cortas[corta] : null);
  for (let n = 4; !entera && n > 0; n--) entera = textos.map((s) => enFrases(s).slice(0, n).join(" ")).find(cabe);
  if (!entera) fallos.push(`${donde}: no cabe «${textos[0]}»`);
  return partir(entera || "", ancho).join(LINEA);
}

// Lo que dice alguien: cada frase, en su página (de dos líneas; las que pasan, subiendo)
const hablar = (frases) =>
  frases.map((frase) => partir(frase, HABLADO).reduce((s, linea, k) => s + (k ? (k > 1 ? SUBE : "") + LINEA : "") + linea, "") + PAGINA).join(LINEA);
// (las frases seguidas que caben juntas en una página, juntas)
const enPaginas = (texto) =>
  enFrases(texto).reduce((paginas, frase) => {
    const juntas = paginas.length ? `${paginas.at(-1)} ${frase}` : frase;
    if (paginas.length && partir(juntas, HABLADO).length <= 2) paginas[paginas.length - 1] = juntas;
    else paginas.push(frase);
    return paginas;
  }, []);

function limite(nombre, letras, ancho, donde) {
  if ([...nombre].length > letras || medir(nombre) > ancho) fallos.push(`${donde}: «${nombre}» es demasiado largo (${[...nombre].length}, ${medir(nombre)})`);
  return nombre;
}
const seguidos = (desde, hasta, dame) => Array.from({ length: hasta - desde }, (_, k) => dame(desde + k));

// ---------- Debilidades (de la 6.ª en adelante) ----------

const TIPOS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18]; // por orden: el del juego y el de PokéAPI
const EFICACIA = {
  1: { 6: 0.5, 8: 0, 9: 0.5 }, 2: { 1: 2, 3: 0.5, 4: 0.5, 6: 2, 7: 0.5, 8: 0, 9: 2, 14: 0.5, 15: 2, 17: 2, 18: 0.5 }, 3: { 2: 2, 6: 0.5, 7: 2, 9: 0.5, 12: 2, 13: 0.5 },
  4: { 4: 0.5, 5: 0.5, 6: 0.5, 8: 0.5, 9: 0, 12: 2, 18: 2 }, 5: { 3: 0, 4: 2, 6: 2, 7: 0.5, 9: 2, 10: 2, 12: 0.5, 13: 2 }, 6: { 2: 0.5, 3: 2, 5: 0.5, 7: 2, 9: 0.5, 10: 2, 15: 2 },
  7: { 2: 0.5, 3: 0.5, 4: 0.5, 8: 0.5, 9: 0.5, 10: 0.5, 12: 2, 14: 2, 17: 2, 18: 0.5 }, 8: { 1: 0, 8: 2, 14: 2, 17: 0.5 }, 9: { 6: 2, 9: 0.5, 10: 0.5, 11: 0.5, 13: 0.5, 15: 2, 18: 2 },
  10: { 6: 0.5, 7: 2, 9: 2, 10: 0.5, 11: 0.5, 12: 2, 15: 2, 16: 0.5 }, 11: { 5: 2, 6: 2, 10: 2, 11: 0.5, 12: 0.5, 16: 0.5 }, 12: { 3: 0.5, 4: 0.5, 5: 2, 6: 2, 7: 0.5, 9: 0.5, 10: 0.5, 11: 2, 12: 0.5, 16: 0.5 },
  13: { 3: 2, 5: 0, 11: 2, 12: 0.5, 13: 0.5, 16: 0.5 }, 14: { 2: 2, 4: 2, 9: 0.5, 14: 0.5, 17: 0 }, 15: { 3: 2, 5: 2, 9: 0.5, 10: 0.5, 11: 0.5, 12: 2, 15: 0.5, 16: 2 },
  16: { 9: 0.5, 16: 2, 18: 0 }, 17: { 2: 0.5, 8: 2, 14: 2, 17: 0.5, 18: 0.5 }, 18: { 2: 2, 4: 0.5, 9: 0.5, 10: 0.5, 16: 2, 17: 2 }
};
const debilesDe = (...suyos) => TIPOS.filter((ataque) => [...new Set(suyos)].reduce((v, t) => v * (EFICACIA[ataque][t] ?? 1), 1) > 1);

// ---------- Cada idioma ----------

const MT = { es: ["MT", "MO"], en: ["TM", "HM"], fr: ["CT", "CS"], it: ["MT", "MN"], de: ["TM", "VM"] };
const propiosDeLaWeb = new Map(juego.objetosPropios.map((o) => [o.id - 40000, o.es]));
const megas = new Map(MEGAS_BOUNDLESS.flatMap(([especie, piedras]) => piedras.map((piedra) => [piedra, especie])));
const habilidadesCortas = new Map(readFileSync(new URL("herramientas/mezcla/habilidades.txt", RAIZ), "utf8").trim().split(/\r?\n/).map((l) => [Number(l.split("|")[0]), l.split("|").slice(1)]));
const NUEVAS = [710, 1086]; // sus números en el juego
const nacional = (r) => juego.especies[r];
// Las que llevan a otro ataque con el mismo nombre de siempre: su descripción de hoy
const ATAQUES_AL_DIA = [229, 432];

for (const [n, idioma] of M.IDIOMAS.entries()) {
  const de = (lista) => lista[n];
  const elAtaque = (id) => M.ATAQUES_CORTOS[idioma]?.[id] || ataques[idioma].get(id);
  const laHabilidad = (id) => M.HABILIDADES_PROPIAS[id]?.[n] || habilidades[idioma].get(id);
  const elObjeto = (nombre) => {
    const id = enIngles.get(nombre);
    if (!id || !nombresObjetos[idioma].get(id)) fallos.push(`${idioma}: no hay objeto «${nombre}»`);
    return nombresObjetos[idioma].get(id) || nombre;
  };
  const rellenar = (s, mas = {}) =>
    s.replace(/\{(\w+)(?::([^}]+))?\}/g, (todo, que, cual) => {
      if (que === "ataque") return ataques[idioma].get(Number(cual));
      if (que === "habilidad") return laHabilidad(Number(cual));
      if (que === "objeto") return elObjeto(cual);
      return mas[que] ?? HUECOS[que] ?? fallos.push(`${idioma}: ${todo}`);
    });
  const mayuscula = (s) => s.replace(/^([¡¿]?)(\p{Ll})/u, (_, a, b) => a + b.toUpperCase());
  const enumerar = (lista) => lista.join(", ").replace(/, ([^,]+)$/, `${M.DEBILIDADES[idioma].y}$1`);

  // Combate
  const combate = M.COMBATE.map((c, k) => encajar(rellenar(de(c)), EN_COMBATE, 2, `${idioma} combate ${k}`));
  const deCadaUno = M.DE_CADA_UNO.flatMap((c, k) =>
    M.QUIEN[idioma].map((quien) => {
      const junto = (M.JUNTAR[idioma] || []).reduce((s, [a, b]) => s.replaceAll(a, b), rellenar(de(c), { S: rellenar(quien) }));
      return encajar(mayuscula(junto), EN_COMBATE, 2, `${idioma} de cada uno ${k}`);
    })
  );

  // Objetos
  const objeto = (id) => {
    if (id >= 1024 && id < 1024 + maquinas.length - 1) return [`${MT[idioma][0]}${id - 928}`, maquina(id - 1024)];
    if (id === 1178) return [`${MT[idioma][1]}07`, maquina(maquinas.length - 1)];
    const propio = M.OBJETOS_PROPIOS[id];
    const oficial = objetos[id];
    let nombre = propio ? de(propio) : oficial ? nombresObjetos[idioma].get(oficial) : null;
    if (!nombre && megas.has(id)) {
      const suya = pokemon[idioma].get(megas.get(id));
      nombre = idioma === "es" ? propiosDeLaWeb.get(id) : de(M.PIEDRA_G).replace("{X}", suya);
    }
    if (!nombre) return ["???", ""];
    let descripcion;
    if (megas.has(id)) descripcion = encajar(de(M.DE_MEGAPIEDRA).replace("{X}", pokemon[idioma].get(megas.get(id))), 216, 3, `${idioma} megapiedra ${id}`);
    else if (M.NATURALEZAS[id - M.PRIMERA_MENTA]) descripcion = encajar(de(M.DE_MENTA).replace("{N}", naturalezas[idioma].get(M.NATURALEZAS[id - M.PRIMERA_MENTA])), 216, 3, `${idioma} menta ${id}`);
    else if (M.DESCRIPCIONES_PROPIAS[id]) descripcion = encajar(de(M.DESCRIPCIONES_PROPIAS[id]), 216, 3, `${idioma} objeto ${id}`);
    else descripcion = laQueQuepa(deObjetos[idioma].get(oficial), 216, 3, `${idioma} objeto ${id} ${nombre}`, `${idioma}|objeto|${id}`);
    return [limite(nombre, 20, 115, `${idioma} objeto ${id}`), descripcion];
  };
  const maquina = (k) => laQueQuepa(deAtaques[idioma].get(maquinas[k]), 216, 3, `${idioma} máquina ${k} (${elAtaque(maquinas[k])})`, `${idioma}|ataque|${maquinas[k]}`);
  const losObjetos = seguidos(639, 1179, objeto);

  // Pokémon
  const elPokemon = (r) => limite(M.POKEMON_CORTOS[idioma][nacional(r)] || pokemon[idioma].get(nacional(r)), 10, 62, `${idioma} Pokémon ${nacional(r)}`);
  const especies = seguidos(...NUEVAS, (r) => r);
  const lineaDe = new Map(especies.map((r) => [nacional(r), r]).reverse());
  // (en qué línea está ya lo de la especie de una forma: las de siempre, por su número; las nuevas, detrás)
  const deLaForma = (desde) => formas.map(([especie]) => (especie < 650 ? especie : desde + lineaDe.get(especie) - NUEVAS[0]));
  const laCategoria = (id) => {
    const suya = M.CATEGORIAS_CORTAS[idioma]?.[id] || generos[idioma].get(id);
    return idioma === "de" && !suya.includes("Pokémon") ? `${suya}-Pokémon` : suya; // (a alguna le falta)
  };
  const nombreForma = ([, cual]) => {
    const mano = Object.entries(M.NOMBRES_FORMAS).find(([fin]) => cual.endsWith(fin))?.[1];
    const nombre = typeof mano === "string" ? rellenar(`{${mano}}`) : mano ? de(mano) : nombresFormas[idioma].get(formaDe.get(cual).id);
    if (!nombre) fallos.push(`${idioma}: la forma ${cual} no tiene nombre`);
    return limite(nombre || "", 21, 118, `${idioma} forma ${cual}`);
  };
  const meteorito = nombresFormas[idioma].get(formaDe.get("minior-red-meteor").id);

  // Habilidades
  const lasHabilidades = seguidos(165, 414, (id) => (id < 315 || M.HABILIDADES_PROPIAS[id] ? id : null));
  const corta = (id) => (id ? encajar(habilidadesCortas.get(id)[n], 143, 2, `${idioma} habilidad ${id}`) : "");
  const larga = (id) => (id ? hablar([`${laHabilidad(id)}...`, ...enPaginas(deHabilidades[idioma].get(id)?.[0] ?? habilidadesCortas.get(id)[n])]) : "");

  // Evoluciones
  const C = M.COMO_EVOLUCIONA[idioma];
  const como = ([cual, que, cuando]) => {
    const con = cual === "nivel" ? que : cual === "ataque" ? ataques[idioma].get(que) : que && elObjeto(que);
    return C[cual].replace("{Q}", con) + (cuando ? C[cuando] : "");
  };
  const evoluciones = M.EVOLUCIONES.map((e) => {
    if (!Array.isArray(e[0])) return hablar([C.una.replace("{C}", como(e))]);
    const quien = (x) => (typeof x === "string" ? C.hisui.replace("{X}", pokemon[idioma].get(Number(x.slice(1)))) : pokemon[idioma].get(x));
    return hablar([C.varias.replace("{N}", C.numeros[e.length]), ...e.map(([x, suya]) => C.cada.replace("{X}", quien(x)).replace("{C}", como(suya)))]);
  });

  // Debilidades: cada tipo, él solo y con los que van detrás
  const D = M.DEBILIDADES[idioma];
  const tipo = (id) => tipos[idioma].get(id);
  const debilidades = TIPOS.flatMap((a) =>
    TIPOS.filter((b) => b >= a).map((b) => {
      const suyas = debilesDe(a, b).map(tipo);
      const quien = a === b ? D.uno.replace("{X}", tipo(a)) : D.dos.replace("{X}", tipo(a)).replace("{Y}", tipo(b));
      return hablar([idioma === "en" ? quien.replace(/^A (?=[AEIOU])/, "An ") : quien, suyas.length ? D.debil.replace("{L}", enumerar(suyas)) : D.nada]);
    })
  );

  // Ataques
  const hayAtaque = (id) => id in juego.ataques;
  const nombreAtaque = (id) => (hayAtaque(id) ? limite(elAtaque(id), 16, 96, `${idioma} ataque ${id}`) : "-----");
  const deAtaque = (id) => (hayAtaque(id) ? laQueQuepa(deAtaques[idioma].get(id), EN_COMBATE, 3, `${idioma} ataque ${id} ${elAtaque(id)}`, `${idioma}|ataque|${id}`) : "");

  const vacias = (k) => Array(k).fill("");
  const nombresPokemon = [...vacias(23), ...especies.map(elPokemon)];
  const archivos = {
    17: { desde: 221, mas: combate },
    18: { desde: 1159, mas: deCadaUno },
    19: { desde: 201, mas: [...vacias(20), ...combate] },
    63: {
      desde: 639,
      mas: losObjetos.map(([, descripcion]) => descripcion),
      cambia: {
        431: encajar(de(M.DEXNAV), 216, 3, `${idioma} DexNav`),
        534: laQueQuepa(deObjetos[idioma].get(enIngles.get("Red Orb")), 216, 3, `${idioma} 534`),
        535: laQueQuepa(deObjetos[idioma].get(enIngles.get("Blue Orb")), 216, 3, `${idioma} 535`)
      }
    },
    64: { desde: 639, mas: losObjetos.map(([nombre]) => nombre), cambia: { 431: "DexNav" } },
    90: { desde: 687, mas: nombresPokemon },
    178: {
      desde: 192,
      mas: [
        ...M.NATURALEZAS.map((id) => encajar(rellenar(de(M.NATURALEZA), { N: naturalezas[idioma].get(id) }), HABLADO, 2, `${idioma} naturaleza ${id}`)),
        ...M.DE_OBJETOS.map((c, k) => encajar(rellenar(de(c)), HABLADO, 2, `${idioma} de objetos ${k}`))
      ]
    },
    365: { desde: 34, mas: [`${codigo(0xff00, 1, 2)}DexNav${codigo(0xff00, 1, 0)}`] },
    374: { desde: 165, mas: lasHabilidades.map((id) => (id ? limite(laHabilidad(id), 16, 96, `${idioma} habilidad ${id}`) : "--")) },
    375: { desde: 165, mas: lasHabilidades.map(corta) },
    376: { desde: 942, mas: vacias(45) },
    395: { desde: 66, mas: evoluciones },
    396: { desde: 166, mas: lasHabilidades.slice(1).map(larga), cambia: { 165: larga(165) } },
    397: { desde: 153, mas: debilidades.slice(153), cambia: Object.fromEntries(debilidades.slice(0, 153).entries()) },
    398: { desde: 17, mas: [tipo(18)] },
    402: { desde: 560, mas: seguidos(560, 920, deAtaque), cambia: Object.fromEntries(ATAQUES_AL_DIA.map((id) => [id, deAtaque(id)])) },
    403: { desde: 560, mas: seguidos(560, 920, nombreAtaque) },
    442: { desde: 733, mas: [...especies.map((r) => laQueQuepa(dePokemon[idioma].get(nacional(r)), 222, 3, `${idioma} Pokédex ${nacional(r)}`, `${idioma}|pokedex|${nacional(r)}`)), ...deLaForma(733)] },
    450: { desde: 733, mas: [...seguidos(733, 1109, (k) => (k === 951 ? meteorito : normales.includes(k) ? de(M.NORMAL) : "")), ...formas.map(nombreForma)] },
    464: { desde: 650, mas: [...especies.map((r) => encajar(laCategoria(nacional(r)), 124, 1, `${idioma} categoría ${nacional(r)}`)), ...deLaForma(650)] }
  };
  avisos.push(`${idioma}: ${archivos[442].mas.filter((s) => typeof s === "string").length} de la Pokédex, ${losObjetos.filter(([s]) => s !== "???").length} objetos, ${losObjetos.filter(([s, d]) => s !== "???" && !d).length} sin descripción`);

  const medida = (k) => [...especies.map((r) => medidas.get(nacional(r))[k]), ...formas.map(([, cual]) => medidas.get(formaDe.get(cual).pokemon)[k])];
  const texto = JSON.stringify({ hada: M.ICONO_HADA[idioma], archivos, altura: medida(0), peso: medida(1) });
  const raras = new Set([...texto.replace(/[\uf000-\uf0ff]../g, "")].filter((c) => !(c in anchos) && c !== LINEA && c > "\u007e"));
  if (raras.size) fallos.push(`${idioma}: letras que no tiene el juego: ${[...raras].join(" ")}`);
  const destino = /^file:/.test(salida) ? new URL(`mezcla-textos-${idioma}.json`, salida) : `${salida}/mezcla-textos-${idioma}.json`;
  writeFileSync(destino, texto + "\n");
}

console.log(avisos.join("\n"));
console.log(fallos.length ? `${fallos.length} FALLOS:\n${fallos.join("\n")}` : "Todo cabe.");
