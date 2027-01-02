// ---------- Texto de lo raro que se ve en una partida ----------
//
// Aparte de ./vigilante.js, que es quien lo ve, porque lo enseñan también el panel del premio y la ventana del administrador
// (js/versus/semana.js). Cada señal es «qué|dato|dato». No son una acusación: casi todas tienen explicación, y quien decide es
// el administrador.

import { t } from "../comun/idioma.js";

const MAX_SENALES = 24;
const MAX_DE_POKEMON = 4; // de cada clase (de otro entrenador, hechos con un programa)

// Sin repetir. De las capturas, solo la última; y de Pokémon, los primeros: con unos pocos ya se sabe lo que pasa
export function juntarSenales(antes, nuevas) {
  const que = (senal) => senal.split("|")[0];
  const conCapturas = nuevas.some((senal) => que(senal) === "capturas");
  const todas = [...new Set([...antes.filter((senal) => !conCapturas || que(senal) !== "capturas"), ...nuevas])];
  return todas.filter((senal, i) => !["ajeno", "cocinado"].includes(que(senal))
    || todas.slice(0, i).filter((otra) => que(otra) === que(senal)).length < MAX_DE_POKEMON).slice(0, MAX_SENALES);
}

// Para saber si ya se ha dado por buena: la de las vidas es la misma aunque cambien sus números
export const claveDeSenal = (senal) => (senal.startsWith("vidas|") ? "vidas" : senal);

export function textoSenal(senal) {
  const [que, uno = "", dos = ""] = String(senal).split("|");
  const n = Number(uno) || 0;
  const cuando = n === 0 ? t("antes de la primera medalla") : n === 1 ? t("con 1 medalla") : t("con {n} medallas", { n });
  switch (que) {
    case "combates":
      return n === 1 ? t("Hay una medalla nueva sin ningún combate contra un entrenador desde la última vez que se miró.")
        : dos === "0" ? t("Hay {n} medallas nuevas sin ningún combate contra un entrenador desde la última vez que se miró.", { n })
        : t("Hay {n} medallas nuevas y solo {combates} combates contra entrenadores desde la última vez que se miró.", { n, combates: dos });
    case "guardar":
      return t("Hay {n} medallas nuevas sin haber guardado entre una y otra.", { n });
    case "imposible":
      return n === 1 ? t("Una medalla ha llegado {segundos} segundos después de la anterior.", { segundos: dos })
        : t("Hay {n} medallas nuevas en {segundos} segundos.", { n, segundos: dos });
    case "cambiada":
      return t("El archivo ha cambiado sin guardar desde el juego ({cuando}): puede haberlo tocado otro programa.", { cuando });
    case "atras":
      return t("Ha vuelto a una partida guardada anterior ({cuando}).", { cuando });
    case "capturas":
      return t("Hay {n} Pokémon propios y el juego solo ha contado {capturas} capturas.", { n, capturas: dos });
    case "ajeno":
      return t("{pokemon} es de otro entrenador ({entrenador}).", { pokemon: uno, entrenador: dos });
    case "cocinado":
      return t("{pokemon} tiene unos datos que el juego no puede dar: parece hecho o cambiado con otro programa.", { pokemon: uno });
    case "vidas":
      return t("El juego ha contado {n} Pokémon debilitados y en el locke hay {quitadas}.", { n, quitadas: dos });
    default:
      return "";
  }
}
