// ---------- Las formas, por el número que les da cada juego ----------
//
// Lo usan la partida (js/partida/convertir.js), el editor y la lista de evoluciones del randomizer (js/randomizer/).

// Formas que importan (las que cambian el aspecto o los tipos), por el número que les da el
// juego: [id de PokeAPI, nombre en Showdown]. Las que no están (Vivillon, Pikachu con gorra,
// los dominantes...) salen como la normal.
const ALOLA = (id, ...otras) => Object.fromEntries([1, ...otras].map((n) => [n, [id, "Alola"]]));
const GALAR = (id) => ({ 1: [id, "Galar"] });
export const FORMAS = {
  19: ALOLA(10091), 20: ALOLA(10092, 2), 26: ALOLA(10100), 27: ALOLA(10101), 28: ALOLA(10102),
  37: ALOLA(10103), 38: ALOLA(10104), 50: ALOLA(10105), 51: ALOLA(10106), 52: { ...ALOLA(10107), 2: [10161, "Galar"] },
  53: ALOLA(10108), 74: ALOLA(10109), 75: ALOLA(10110), 76: ALOLA(10111), 88: ALOLA(10112),
  89: ALOLA(10113), 103: ALOLA(10114), 105: ALOLA(10115, 2),
  // Galar (Espada / Escudo)
  77: GALAR(10162), 78: GALAR(10163), 79: GALAR(10164), 80: { 2: [10165, "Galar"] }, 83: GALAR(10166),
  110: GALAR(10167), 122: GALAR(10168), 144: GALAR(10169), 145: GALAR(10170), 146: GALAR(10171),
  199: GALAR(10172), 222: GALAR(10173), 263: GALAR(10174), 264: GALAR(10175), 554: GALAR(10176),
  555: { 2: [10177, "Galar"], 3: [10178, "Galar-Zen"] }, 562: GALAR(10179), 618: GALAR(10180),
  849: { 1: [10184, "Low-Key"] },
  875: { 1: [10185, "Noice"] },
  876: { 1: [10186, "F"] },
  888: { 1: [10188, "Crowned"] },
  889: { 1: [10189, "Crowned"] },
  892: { 1: [10191, "Rapid-Strike"] },
  898: { 1: [10193, "Ice"], 2: [10194, "Shadow"] },
  386: { 1: [10001, "Attack"], 2: [10002, "Defense"], 3: [10003, "Speed"] },
  413: { 1: [10004, "Sandy"], 2: [10005, "Trash"] },
  479: { 1: [10008, "Heat"], 2: [10009, "Wash"], 3: [10010, "Frost"], 4: [10011, "Fan"], 5: [10012, "Mow"] },
  487: { 1: [10007, "Origin"] },
  492: { 1: [10006, "Sky"] },
  550: { 1: [10016, "Blue-Striped"] },
  641: { 1: [10019, "Therian"] },
  642: { 1: [10020, "Therian"] },
  645: { 1: [10021, "Therian"] },
  646: { 1: [10023, "White"], 2: [10022, "Black"] },
  647: { 1: [10024, "Resolute"] },
  670: { 5: [10061, "Eternal"] },
  678: { 1: [10025, "F"] },
  718: { 1: [10181, "10%"], 3: [10181, "10%"] },
  720: { 1: [10086, "Unbound"] },
  741: { 1: [10123, "Pom-Pom"], 2: [10124, "Pa'u"], 3: [10125, "Sensu"] },
  745: { 1: [10126, "Midnight"], 2: [10152, "Dusk"] },
  800: { 1: [10155, "Dusk-Mane"], 2: [10156, "Dawn-Wings"] }
};

// Las que solo hay en Boundless Black 2 (las de Hisui y Paldea...) o que allí llevan otro número
const HISUI = (id) => ({ 1: [id, "Hisui"] });
const FORMAS_BOUNDLESS = {
  80: GALAR(10165),
  58: HISUI(10229), 59: HISUI(10230), 100: HISUI(10231), 101: HISUI(10232), 157: HISUI(10233), 211: HISUI(10234),
  215: HISUI(10235), 503: HISUI(10236), 549: HISUI(10237), 570: HISUI(10238), 571: HISUI(10239), 628: HISUI(10240),
  705: HISUI(10241), 706: HISUI(10242), 713: HISUI(10243), 724: HISUI(10244),
  128: { 1: [10250, "Paldea-Combat"], 2: [10251, "Paldea-Blaze"], 3: [10252, "Paldea-Aqua"] },
  194: { 1: [10253, "Paldea"] },
  483: { 1: [10245, "Origin"] }, 484: { 1: [10246, "Origin"] },
  550: { ...FORMAS[550], 2: [10247, "White-Striped"] },
  901: { 1: [10272, "Bloodmoon"] }, 902: { 1: [10248, "F"] }, 905: { 1: [10249, "Therian"] }, 916: { 1: [10254, "F"] },
  1017: { 1: [10273, "Wellspring"], 2: [10274, "Hearthflame"], 3: [10275, "Cornerstone"] }
};

// [id de PokeAPI, nombre en Showdown] de una forma en ese juego (los de js/comun/juegos.js), o undefined
export function formaDeJuego(juego, especie, forma) {
  return ((juego === "boundless" && FORMAS_BOUNDLESS[especie]) || FORMAS[especie] || {})[forma];
}

// Todas las de una especie en ese juego: { número: [id de PokeAPI, nombre en Showdown] }
export function formasDeJuego(juego, especie) {
  return (juego === "boundless" && FORMAS_BOUNDLESS[especie]) || FORMAS[especie] || {};
}

// De un id de PokeAPI: { especie, showdown }, o null
export function formaPorId(id) {
  for (const tabla of [FORMAS, FORMAS_BOUNDLESS]) {
    for (const [especie, formas] of Object.entries(tabla)) {
      const forma = Object.values(formas).find(([suyo]) => suyo === id);
      if (forma) return { especie: Number(especie), showdown: forma[1] };
    }
  }
  return null;
}
