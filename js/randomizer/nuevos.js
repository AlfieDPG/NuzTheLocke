// ---------- Negro 2 / Blanco 2 con más generaciones: prepararla ----------
//
// La norma «nuevos» (./reglas.js) añade a Negro 2 / Blanco 2 los Pokémon, ataques, habilidades y objetos de la 6.ª a la 9.ª
// generación. Solo hace falta la ROM del juego: antes de randomizar, aquí se junta lo demás y se hace la mezcla
// (./mezcla-gen5.js).
//   · El parche de Pokémon Boundless Black 2, de la página de su autor: 73 MB, solo la primera vez (./mezcla-parche.js)
//   · datos/mezcla-boundless.bin, para que ese parche valga en cualquier Negro 2 o Blanco 2
//   · datos/mezcla-textos-IDIOMA.json, los nombres y descripciones de lo nuevo en el idioma de la ROM (./mezcla-textos.js)
//
// Una ROM que ya lo lleva se conoce por el título (./perfiles-gen5.js, esMezcla): es Negro 2 / Blanco 2, y no hay que
// prepararla otra vez. Lo usan la sección «Randomizer» y «Jugar».

const TEXTOS = (idioma) => `datos/mezcla-textos-${idioma}.json?v=1`;
const texto = (bytes, desde, hasta) => new TextDecoder("latin1").decode(bytes.subarray(desde, hasta)).replace(/\0.*$/, "");

// ¿Es una ROM ya junta? bytes: la cabecera, por lo menos
export const yaJunta = (bytes) => texto(bytes, 0x0c, 0x0f) === "IMW" && /^POKEMON [BW]2\+9$/.test(texto(bytes, 0, 12));

// Una ya junta (los bytes, que se cambian ahí mismo): le pone lo que le falte, si se hizo cuando la mezcla aún no lo llevaba
// (./mezcla-arreglos.js). Devuelve si ha cambiado algo
export async function repasarJunta(bytes) {
  const [{ RomNDS }, { repasarMezcla }] = await Promise.all([import("./rom-nds.js"), import("./mezcla-arreglos.js")]);
  return repasarMezcla(new RomNDS(bytes));
}

async function traerTextos(idioma) {
  const respuesta = await fetch(TEXTOS(idioma));
  if (!respuesta.ok) throw new Error("No se han podido cargar los datos de las demás generaciones.");
  return respuesta.json();
}

// Los tramos que va a tener su barra (./avance.js): bajar el parche, solo la primera vez
export const tramosDeJuntar = async () => ((await (await import("./mezcla-parche.js")).parcheGuardado()) ? ["mezclar"] : ["bajar", "mezclar"]);

// original: el archivo (File) de la ROM de cada uno. Devuelve los bytes de la que sale. alAvanzar("bajar" o "mezclar", de 0
// a 1): por dónde va (./avance.js)
export async function juntarRoms(original, alAvanzar = () => {}) {
  const [{ mezclar }, { traerParche, traerAdaptacion, guardarParche, NO_VALE }, { idiomaDeLaRom }, { RomPorTrozos }] = await Promise.all([
    import("./mezcla-gen5.js"), import("./mezcla-parche.js"), import("./mezcla-textos.js"), import("./rom-nds.js")
  ]);
  const suya = await RomPorTrozos.abrir(original);
  const idioma = /^IR[DE]/.test(suya.codigo) && idiomaDeLaRom(suya.codigo);
  if (!idioma) throw new Error(NO_VALE); // (antes de descargar nada)
  const [parche, adaptacion, textos] = await Promise.all([
    traerParche((parte) => alAvanzar("bajar", parte)),
    traerAdaptacion(), traerTextos(idioma)
  ]);
  const { bytes } = await mezclar(suya, { parche, adaptacion, textos }, (parte) => alAvanzar("mezclar", parte));
  setTimeout(guardarParche, 3000); // (ya con la ROM hecha)
  return bytes;
}
