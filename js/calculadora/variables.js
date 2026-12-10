// Los ataques de potencia variable: la calculadora los calcula con la potencia que tendrían
// con los dos Pokémon tal y como están (velocidad, peso, PS, subidas...).
//
// Cada uno: { tipo, clase, contacto?, potencia(a, d) } con
//   a / d: { vel, peso (kg, o null si no se sabe), ps, psMax, etapas }

// Patada Baja y Hierba Lazo: por el peso del defensor
function porPesoRival(a, d) {
  if (d.peso == null) return null;
  return d.peso < 10 ? 20 : d.peso < 25 ? 40 : d.peso < 50 ? 60 : d.peso < 100 ? 80 : d.peso < 200 ? 100 : 120;
}

// Cuerpo Pesado y Golpe Calor: por lo que pesa el atacante frente al defensor
function porPesoRelativo(a, d) {
  if (a.peso == null || d.peso == null || !d.peso) return null;
  const r = a.peso / d.peso;
  return r >= 5 ? 120 : r >= 4 ? 100 : r >= 3 ? 80 : r >= 2 ? 60 : 40;
}

// Azote e Inversión: más fuertes cuantos menos PS le quedan
function porPocaVida(a) {
  const p = Math.floor((48 * a.ps) / a.psMax);
  return p <= 1 ? 200 : p <= 4 ? 150 : p <= 9 ? 100 : p <= 16 ? 80 : p <= 32 ? 40 : 20;
}

// Estallido y compañía: más fuertes cuantos más PS le quedan
const porVidaPropia = (maximo) => (a) => Math.max(1, Math.floor((maximo * a.ps) / a.psMax));
// Agarrón y compañía: por los PS que le quedan al defensor
const porVidaRival = (maximo) => (a, d) => Math.max(1, Math.floor((maximo * d.ps) / d.psMax));

const subidas = (etapas) => (etapas || []).reduce((suma, e) => suma + Math.max(0, e), 0);

export const VARIABLES = {
  486: { tipo: "electric", clase: "especial", potencia: (a, d) => {
    const r = d.vel ? Math.floor(a.vel / d.vel) : 4;
    return r >= 4 ? 150 : r >= 3 ? 120 : r >= 2 ? 80 : r >= 1 ? 60 : 40;
  } }, // Bola Voltio
  360: { tipo: "steel", clase: "fisico", contacto: true, potencia: (a, d) => Math.min(150, Math.floor((25 * d.vel) / Math.max(1, a.vel)) + 1) }, // Giro Bola
  67: { tipo: "fighting", clase: "fisico", contacto: true, potencia: porPesoRival }, // Patada Baja
  447: { tipo: "grass", clase: "especial", contacto: true, potencia: porPesoRival }, // Hierba Lazo
  484: { tipo: "steel", clase: "fisico", contacto: true, potencia: porPesoRelativo }, // Cuerpo Pesado
  535: { tipo: "fire", clase: "fisico", contacto: true, potencia: porPesoRelativo }, // Golpe Calor
  175: { tipo: "normal", clase: "fisico", contacto: true, potencia: porPocaVida }, // Azote
  179: { tipo: "fighting", clase: "fisico", contacto: true, potencia: porPocaVida }, // Inversión
  284: { tipo: "fire", clase: "especial", potencia: porVidaPropia(150) }, // Estallido
  323: { tipo: "water", clase: "especial", potencia: porVidaPropia(150) }, // Salpicar
  820: { tipo: "dragon", clase: "especial", potencia: porVidaPropia(150) }, // Dracoenergía
  462: { tipo: "normal", clase: "fisico", contacto: true, potencia: porVidaRival(120) }, // Agarrón
  378: { tipo: "normal", clase: "especial", contacto: true, potencia: porVidaRival(120) }, // Estrujón
  912: { tipo: "steel", clase: "fisico", contacto: true, potencia: porVidaRival(100) }, // Prensa Metálica
  216: { tipo: "normal", clase: "fisico", contacto: true, potencia: () => 102 }, // Retribución (amistad al máximo)
  218: { tipo: "normal", clase: "fisico", contacto: true, potencia: () => 102 }, // Frustración (amistad a 0)
  386: { tipo: "dark", clase: "fisico", contacto: true, potencia: (a, d) => Math.min(200, 60 + 20 * subidas(d.etapas)) }, // Castigo
  500: { tipo: "psychic", clase: "especial", potencia: (a) => 20 + 20 * subidas(a.etapas) }, // Poder Reserva
  681: { tipo: "dark", clase: "fisico", contacto: true, potencia: (a) => 20 + 20 * subidas(a.etapas) } // Chulería
};

const URL_RASGOS = new URL("../../datos/rasgos.json", import.meta.url);
let pesos = null; // especie -> kg (datos/rasgos.json: [color, sexo, huevos, altura, peso en hg...])

export async function cargarPesos() {
  if (pesos) return;
  try {
    const respuesta = await fetch(URL_RASGOS);
    const rasgos = respuesta.ok ? await respuesta.json() : {};
    pesos = new Map(Object.entries(rasgos).map(([especie, r]) => [Number(especie), r[4] / 10]));
  } catch (error) {
    pesos = new Map();
  }
}

export function pesoDe(especie) {
  return (pesos && pesos.get(especie)) ?? null;
}
