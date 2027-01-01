// ---------- Las habilidades y los ataques que no salen al azar ----------
//
// Lo mismo para el randomizer (./randomizar.js y el motor de cada juego) y para el intercambio prodigioso
// (js/versus/azar-intercambio.js): con sus números oficiales (los de la web).

const rango = (desde, hasta) => Array.from({ length: hasta - desde + 1 }, (_, k) => desde + k);

// Habilidades que nunca salen: Superguarda y las que solo funcionan en un Pokémon (Predicción,
// Multitipo, Modo Daruma). Don Floral sí: sin cambiar de forma, sube igual Ataque y Def. Esp. con sol
export const HABILIDADES_NUNCA = new Set([25, 59, 121, 161]);
// Las inútiles: Ausente, Inicio Lento, Flaqueza, Zoquete, Rezagado, Recogemiel, Fuga, Iluminación,
// Más, Menos, Alma Cura, Compiescolta, Telepatía. De las de después, las que tampoco hacen nada en un combate individual:
// Simbiosis, Batería, Receptor, Reacción Química, Recogebolas, Fuente Energía, Medicina Extraña, Unísono, Hospitalidad
export const HABILIDADES_MALAS = new Set([
  54, 112, 129, 103, 100, 118, 50, 35, 57, 58, 131, 132, 140, 180, 217, 222, 223, 237, 249, 261, 294, 299
]);
// Forcejeo y los que solo existen en combate: los movimientos Z (7.ª) y los Maxiataques (8.ª, al dinamaxizarse)
export const ATAQUES_MALOS = new Set([165, ...rango(622, 658), ...rango(695, 703), 719, ...rango(723, 728), 743, ...rango(757, 774)]);
// Los que fallan si no los usa su dueño: Cerco Dimensión (Hoopa desatado) y Rueda Aural (Morpeko). Donde se puede quitar eso
// del programa, salen y los usa cualquiera (abrirExclusivos, en ./boundless.js); donde no, fuera
export const ATAQUES_EXCLUSIVOS = [621, 783];
// «Banear ataques malos»: los que no sirven en un locke. Los que no hacen nada (Salpicadura, Celebración, Teletransporte...),
// los que solo valen en dobles (Refuerzo, Señuelo, Cede Paso...), los que piden algo que casi nunca se da (Ronquido, Come
// Sueños, Escupir, Última Baza, Eructo...) y los que debilitan al que los usa (Autodestrucción, Explosión, Legado, Deseo
// Cura, Danza Lunar, Sacrificio, Bruma Explosiva): en un locke, eso es perderlo
export const ATAQUES_INUTILES = new Set([
  100, 117, 120, 138, 150, 153, 171, 173, 193, 255, 256, 262, 266, 270, 316, 357, 361, 363, 387, 445, 461, 476, 485, 495,
  502, 511, 515, 516, 562, 597, 603, 606, 607, 671, 689, 752, 777, 802, 811
]);

// Las que además no salen en cada juego: las de una sola especie (cambian de forma o no hacen nada en otra)
const DE_UNA_ESPECIE_7 = [176, 197, 208, 209, 210, 211, 225]; // Cambio Táctico, Escudo Limitado, Banco, Disfraz, Fuerte Afecto, Agrupamiento, Sistema Alfa
const DE_UNA_ESPECIE_8 = [...DE_UNA_ESPECIE_7, 241, 248, 258, 266, 267]; // Tragamisil, Cara de Hielo, Mutapetito y Unidad Ecuestre
// Las de la 9.ª: Cambio Heroico, Comandar, Evocarrecuerdos, Teracambio, Teracaparazón y Teraformación 0 (Comandar y
// Evocarrecuerdos, Boundless Black 2 ni las tiene)
const DE_UNA_ESPECIE_9 = [...DE_UNA_ESPECIE_8, 278, 279, 303, 304, 305, 306];
export const HABILIDADES_NUNCA_EN = {
  xy: [176],
  oras: [176, 189, 190, 191], // y las del clima primigenio (solo Groudon, Kyogre y Rayquaza)
  sm: DE_UNA_ESPECIE_7,
  usum: [...DE_UNA_ESPECIE_7, 232, 233],
  swsh: DE_UNA_ESPECIE_8,
  bdsp: DE_UNA_ESPECIE_8,
  boundless: DE_UNA_ESPECIE_9,
  anil: DE_UNA_ESPECIE_9
};
// Brecha Negra: desde la 7.ª generación solo la puede usar Darkrai
export const ATAQUES_NUNCA_EN = { sm: [464], usum: [464], bdsp: [464] };
// En Boundless Black 2, hasta la 307 (Títere Tóxico) las oficiales; después, las suyas
export const ULTIMA_HABILIDAD_BOUNDLESS = 307;
