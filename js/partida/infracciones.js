// ---------- Texto de los avisos del árbitro ----------
//
// Aparte de ./arbitro.js (que es grande) porque lo usan también la campana de notificaciones,
// que carga al entrar en la web. Un aviso es un suceso «infraccion» de la actividad de un locke
// con el «detalle» «regla|dato|dato...»:
//   nivel: Pokémon|nivel|level cap · captura: Pokémon|zona · motes: (sin nombre) · repetidos: Pokémon|el primero de su línea
//   monotipo: Pokémon|tipo|«libre» si el tipo lo elige cada uno (es el de la mayoría de su equipo)

import { nombreDeLugar } from "../rutas/datos.js";
import { tiposEs } from "../comun/tipos.js";
import { t } from "../comun/idioma.js";

// Cada norma que puede vigilar: su nombre y qué se avisa
export const TEXTOS_ARBITRO = {
  nivel: [t("Level cap"), t("Un Pokémon del equipo por encima del level cap")],
  captura: [t("Una captura por zona"), t("Una segunda captura en una zona que ya tenía")],
  motes: [t("Motes"), t("Un Pokémon sin mote")],
  repetidos: [t("Duplicados"), t("Un repetido en el equipo mientras el primero de su línea sigue vivo")],
  monotipo: [t("Monotipo"), t("Un Pokémon del equipo que no es del tipo elegido")]
};

// Lo que ha pasado, en una frase. «formato» se aplica a cada dato (en la actividad y la campana
// escapa el texto y lo pone en negrita).
export function textoInfraccion(detalle, formato = (dato) => dato) {
  const [regla, uno, dos, tres] = String(detalle || "").split("|");
  const pokemon = formato(uno || "");
  switch (regla) {
    case "nivel":
      return t("{pokemon} (nv. {nivel}) está por encima del level cap ({cap})", { pokemon, nivel: formato(dos), cap: formato(tres) });
    case "captura":
      return t("{pokemon} es una segunda captura en {lugar}", { pokemon, lugar: formato(nombreDeLugar(dos || "")) });
    case "motes":
      return t("Un Pokémon no tiene mote");
    case "repetidos":
      return t("{pokemon} está en el equipo y es repetido de {primero}, que sigue vivo", { pokemon, primero: formato(dos) });
    case "monotipo": {
      const tipo = formato(tiposEs[dos] || dos || "");
      return tres === "libre"
        ? t("{pokemon} no es de tipo {tipo}, como el resto de su equipo", { pokemon, tipo })
        : t("{pokemon} está en el equipo y no es de tipo {tipo}", { pokemon, tipo });
    }
    default:
      return "";
  }
}
