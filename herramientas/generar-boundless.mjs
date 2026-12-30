// Tablas de Pokémon Boundless Black 2 (ROM hack de Negro 2) para la web: datos/partida-boundless.json y
// datos/partida-boundless-aprende.json. Uso: node herramientas/generar-boundless.mjs "<ruta a la ROM .nds>"
//
// Todo sale de la ROM (la española; la última vez, el 30-12-2026, con la de 194 MT): a/0/0/2 (textos: 90 especies, 64 objetos, 109 lugares, 374 y 375
// habilidades, 403 ataques), a/0/1/6 (datos de cada especie), a/0/1/8 (ataques por nivel), a/0/2/1 (ataques) y
// a/0/2/4 (objetos). Cómo guarda el hack las cosas (sus números de especie, habilidades de más de 8 bits): de
// github.com/Volcano08/Boundless-Black-2-PKHeX (GPL), solo como documentación del formato.
//
//   especies:     número del hack -> nº Nacional (0: hueco vacío). Del 1 al 649, los mismos; del 710 en adelante,
//                 los nuevos, en otro orden (se casan por nombre: el del juego va cortado a 10 letras)
//   objetos:      número del hack -> el de la web (el del juego oficial, OBJETOS_EN). Hasta el 638, los de Negro 2;
//                 los demás, por nombre. Los que no existen en los juegos: PRIMER_OBJETO_PROPIO + número del hack
//   bolsillos:    número del hack -> bolsillo (0 objetos, 1 medicinas, 2 MT, 3 bayas, 4 clave; 255 ninguno)
//   objetosPropios: [{ id, es }] los que solo tiene el hack (megapiedras nuevas, MT101...)
//   habilidadesPropias: [{ id, es, descripcion }] las que solo tiene el hack (las del 400 en adelante): PRIMERA_HABILIDAD_PROPIA + número
//   ataques:      { id: pp } los que hay en el juego (los que no ha hecho, sin nombre)
//   datos:        { nacional: [hembra (octavos, -1 sin género), amistad, ciclos, ritmo (el de convertir.js), [bases, orden
//                 de la web], [habilidad 1, 2, oculta] (de la web)] }
//   lugares:      número -> nombre (del 0 al 153, los de Negro 2; 154-172, Monte Plateado, Ultraespacio...; 256-325, Johto)
import { readFileSync, writeFileSync } from "fs";

const WEB = "c:/Users/alfon/Documents/Proyectos/Pokelocke/";
const { RomNDS, leerNarc } = await import(`file:///${WEB}js/randomizer/rom-nds.js`);
const { leerTextos } = await import(`file:///${WEB}js/randomizer/textos-bw.js`);
const { OBJETOS_EN } = await import(`file:///${WEB}js/partida/datos-3ds.js`);

const PRIMER_OBJETO_PROPIO = 40000;
const PRIMERA_HABILIDAD_PROPIA = 31000;
const ULTIMA_HABILIDAD_OFICIAL = 314;
const ULTIMO_OBJETO_B2W2 = 638;

const rom = new RomNDS(new Uint8Array(readFileSync(process.argv[2])));
if (!rom.codigo.startsWith("IMW")) throw new Error(`No parece Boundless Black 2 (código ${rom.codigo}).`);
const narc = (ruta) => leerNarc(rom.archivo(ruta)).archivos;
const textos = narc("a/0/0/2");
const banco = (n) => leerTextos(textos[n]).entradas.map((e) => e.texto.replace(/\uFFFE/g, "\n").trim());
const nombres = JSON.parse(readFileSync(`${WEB}datos/nombres.json`, "utf8"));

const norm = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/♀/g, "f").replace(/♂/g, "m").replace(/[^a-z0-9]/g, "");
const hay = (s) => Boolean(norm(s)) && s !== "???";
const u16 = (b, i) => b[i] | (b[i + 1] << 8);
const subsecuencia = (corto, largo) => { let j = 0; for (const c of largo) if (c === corto[j]) j++; return j === corto.length; };

// ---------- Especies ----------
const nombresEsp = banco(90);
const especies = new Array(nombresEsp.length).fill(0);
for (let r = 1; r <= 649; r++) especies[r] = r;
{
  const libres = new Set(nombres.pokemon.filter((p) => p.id > 649 && p.id <= 1025).map((p) => p.id));
  const nombreWeb = new Map(nombres.pokemon.map((p) => [p.id, norm(p.es)]));
  const pendientes = [];
  for (let r = 650; r < nombresEsp.length; r++) {
    const k = norm(nombresEsp[r]);
    if (!k || r <= 709) continue; // 650-709: huevos y huecos sin usar
    const iguales = [...libres].filter((n) => nombreWeb.get(n) === k);
    if (iguales.length === 1) { especies[r] = iguales[0]; libres.delete(iguales[0]); } else pendientes.push(r);
  }
  for (const r of pendientes) {
    const k = norm(nombresEsp[r]);
    const posibles = [...libres].filter((n) => nombreWeb.get(n).slice(0, 3) === k.slice(0, 3) && subsecuencia(k, nombreWeb.get(n)));
    if (posibles.length !== 1) throw new Error(`Especie sin casar: ${nombresEsp[r]} (${r}): ${posibles}`);
    especies[r] = posibles[0];
    libres.delete(posibles[0]);
  }
  if (libres.size) console.log("Especies que no están en el hack:", [...libres].join(", "));
}
const crudoDe = new Map(especies.map((n, r) => [n, r]).filter(([n]) => n));

// ---------- Habilidades ----------
const nombresHab = banco(374);
const descripcionesHab = banco(375);
const habilidadesPropias = [];
const habilidadWeb = (r) => (r <= ULTIMA_HABILIDAD_OFICIAL ? r : PRIMERA_HABILIDAD_PROPIA + r);
for (let r = ULTIMA_HABILIDAD_OFICIAL + 1; r < nombresHab.length; r++) {
  if (hay(nombresHab[r]) && !/^-+$/.test(nombresHab[r])) habilidadesPropias.push({ id: habilidadWeb(r), es: nombresHab[r], descripcion: (descripcionesHab[r] || "").replace(/\s+/g, " ") });
}

// ---------- Ataques ----------
const nombresAta = banco(403);
const datosAta = narc("a/0/2/1");
const ataques = {};
nombresAta.forEach((nombre, id) => { if (id && hay(nombre) && !/^-+$/.test(nombre) && datosAta[id]) ataques[id] = datosAta[id][5] || 1; });

// ---------- Objetos ----------
const nombresObj = banco(64);
const datosObj = narc("a/0/2/4");
const indiceEn = new Map();
OBJETOS_EN.forEach((en, i) => { if (en && !indiceEn.has(norm(en))) indiceEn.set(norm(en), i); });
const enDeEs = new Map(nombres.objetos.map((o) => [norm(o.es), o.en]));
const objetos = new Array(nombresObj.length).fill(0);
const bolsillos = new Array(nombresObj.length).fill(255);
const objetosPropios = [];
for (let r = 1; r < nombresObj.length; r++) {
  if (!hay(nombresObj[r])) continue;
  bolsillos[r] = datosObj[r] ? (u16(datosObj[r], 8) >> 7) & 0xf : 255;
  if (r <= ULTIMO_OBJETO_B2W2 && OBJETOS_EN[r]) { objetos[r] = r; continue; }
  const en = enDeEs.get(norm(nombresObj[r]));
  const indice = en && indiceEn.get(norm(en));
  if (indice) objetos[r] = indice;
  else {
    objetos[r] = PRIMER_OBJETO_PROPIO + r;
    objetosPropios.push({ id: objetos[r], es: nombresObj[r] });
  }
}
// Dos del hack con el mismo objeto de la web: el segundo, propio (para que se pueda escribir de vuelta)
{
  const vistos = new Set();
  for (let r = 1; r < objetos.length; r++) {
    if (!objetos[r]) continue;
    if (vistos.has(objetos[r])) { objetos[r] = PRIMER_OBJETO_PROPIO + r; objetosPropios.push({ id: objetos[r], es: nombresObj[r] }); }
    vistos.add(objetos[r]);
  }
}

// ---------- Especies: datos y ataques por nivel ----------
const personal = narc("a/0/1/6");
const nivel = narc("a/0/1/8");
const RITMO = { 0: 2, 1: 5, 2: 6, 3: 4, 4: 3, 5: 1 };
const hembra = (g) => (g === 255 ? -1 : g === 0 ? 0 : g === 254 ? 8 : Math.round((g + 1) / 32));
const datos = {};
const aprende = {};
for (const [nacional, r] of crudoDe) {
  const p = personal[r];
  const marca = p[0x39] === 0x42 && p[0x3a] === 0x32 && p[0x3b] === 1; // «B2» 1: habilidades de 16 bits
  const hab = [0, 1, 2].map((s) => habilidadWeb(p[0x18 + s] | (marca ? p[0x35 + s] << 8 : 0)));
  datos[nacional] = [hembra(p[0x12]), p[0x14], p[0x13], RITMO[p[0x15]] || 2, [p[0], p[1], p[2], p[4], p[5], p[3]], hab];
  const lista = [];
  const l = nivel[r] || [];
  for (let i = 0; i + 3 < l.length; i += 4) {
    const ataque = u16(l, i), nv = u16(l, i + 2);
    if (ataque === 0xffff && nv === 0xffff) break;
    lista.push([ataque, nv]);
  }
  aprende[nacional] = lista;
}

// ---------- Lugares ----------
// Sin los que no son sitios: el 3 (texto «<entrenador> de <mote>», con códigos de control) y las rayas del 0 y el 138
const lugares = banco(109).map((nombre, i) => (i === 3 || /^[－-]+$/.test(nombre) || /[\u0000-\u001f\u0100-\u017f]/.test(nombre) ? "" : nombre));

const salida = {
  version: rom.titulo, especies, objetos, bolsillos, objetosPropios, habilidadesPropias, ataques, datos, lugares
};
writeFileSync(`${WEB}datos/partida-boundless.json`, JSON.stringify(salida));
writeFileSync(`${WEB}datos/partida-boundless-aprende.json`, JSON.stringify(aprende));
console.log(
  `especies ${crudoDe.size}, objetos ${objetos.filter(Boolean).length} (propios ${objetosPropios.length}), ` +
  `habilidades propias ${habilidadesPropias.length}, ataques ${Object.keys(ataques).length}, lugares ${lugares.filter(Boolean).length}`
);
