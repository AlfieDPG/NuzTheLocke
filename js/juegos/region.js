// «¿De qué región es?»: cada ronda pregunta por una región («¿Cuál es de Hoenn?») y salen cuatro Pokémon:
// solo uno es de allí (la región de la generación en que salió la especie). RONDAS rondas al día, las mismas
// para todo el mundo, cada una de una región distinta. Para que no sea tan fácil, los otros tres comparten
// algún tipo con el bueno y son de familias distintas (y de otras regiones). Al responder se dice de dónde
// es cada uno. Contrarreloj: SEGUNDOS para las seis (lo que quede sin responder, fallo).
//
// Pokédólares: 16 por acierto (96 si aciertas todos), más lo de la racha.

import { escaparHTML } from "../comun/utilidades.js";
import { icono } from "../comun/iconos.js";
import { t, nombre as nombreDe } from "../comun/idioma.js";
import { crearTest, mezclar } from "./test.js";
import { familias } from "./comun.js";

const RONDAS = 6;
const SEGUNDOS = 25;

// La región de cada generación
const REGIONES = {
  1: "Kanto", 2: "Johto", 3: "Hoenn", 4: "Sinnoh", 5: t("Teselia"), 6: "Kalos", 7: "Alola", 8: "Galar", 9: "Paldea"
};

function armarRondas(especies, azar) {
  const deQuien = familias();
  const raiz = (id) => {
    let actual = id;
    while (deQuien[actual]) actual = deQuien[actual];
    return Number(actual);
  };
  const regiones = mezclar(Object.keys(REGIONES).map(Number), azar).slice(0, RONDAS);
  const usados = new Set();
  return regiones.map((gen) => {
    const buena = mezclar(especies.filter((especie) => especie.gen === gen && !usados.has(especie.id)), azar)[0];
    // Tres de otras regiones, de familias distintas entre sí y de la buena; mejor si comparten algún tipo
    const familiasVistas = new Set([raiz(buena.id)]);
    const otros = [];
    const candidatos = mezclar(especies.filter((especie) => especie.gen !== gen && !usados.has(especie.id)), azar);
    const parecidos = candidatos.filter((especie) => especie.tipos.some((tipo) => buena.tipos.includes(tipo)));
    for (const especie of [...parecidos, ...candidatos]) {
      if (otros.length === 3) break;
      if (familiasVistas.has(raiz(especie.id)) || otros.some((otro) => otro.gen === especie.gen)) continue;
      familiasVistas.add(raiz(especie.id));
      otros.push(especie);
    }
    for (const especie of [buena, ...otros]) usados.add(especie.id);
    return { buena, gen, opciones: mezclar([buena, ...otros], azar) };
  });
}

export const montarRegion = crearTest({
  juego: "region",
  titulo: t("¿De qué región es?"),
  explicacion: t("Elige el Pokémon que salió por primera vez en esa región."),
  porAcierto: 16,
  segundos: SEGUNDOS,
  pausa: 1400,
  armar: armarRondas,
  pregunta: (ronda) => `
    <div class="intruso-pregunta">
      ${icono("mapa")}
      <strong>${t("¿Cuál es de {region}?", { region: REGIONES[ronda.gen] })}</strong>
    </div>`,
  explicar: (ronda) => escaparHTML(ronda.opciones
    .filter((especie) => especie.id !== ronda.buena.id)
    .map((especie) => `${nombreDe(especie)}: ${REGIONES[especie.gen]}`)
    .join(" · "))
});
