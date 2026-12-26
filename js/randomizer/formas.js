// ---------- Las otras formas: megas, regionales, Deoxys, Rotom... ----------
//
// En todos los juegos, los datos de las formas (estadísticas, tipos, habilidades, ataques que aprenden, MT...) van en
// entradas propias, detrás de las especies: la de una forma k (1, 2...) es la primera de su especie + k - 1. Se randomizan
// con las mismas normas que las especies (randomizarFormas, en ./randomizar.js). Aquí, lo común a todos los motores.
//
// datos.formas: una lista aparte (datos.especies va por número nacional y lo usa media web), con lo mismo que una especie y
//   id       el número nacional de su especie
//   forma    cuál es (1, 2...)
//   entrada  su número en los datos del juego
//   aprende  sus ataques por nivel, [[ataque, nivel]] (los de las especies van en datos.aprende)

// sitio(id) -> [primera entrada, cuántas formas con la normal]; leer(entrada, id) -> sus datos (o null si no están en el
// juego); vale(entrada): que no sea la de una especie
export function montarFormas(especies, { sitio, leer, vale }) {
  const formas = [];
  const vistas = new Set();
  for (const e of especies) {
    if (!e) continue;
    const [primera, cuantas] = sitio(e.id);
    if (!primera) continue;
    for (let forma = 1; forma < cuantas; forma++) {
      const entrada = primera + forma - 1;
      if (vistas.has(entrada) || !vale(entrada)) continue;
      const datos = leer(entrada, e.id);
      if (!datos) continue;
      vistas.add(entrada);
      formas.push({ ...datos, id: e.id, forma, entrada, previa: 0 });
    }
  }
  return formas;
}

const MAS_DE_MEGA = 80;
const sumar = (lista) => lista.reduce((total, n) => total + n, 0);
const iguales = (a, b) => a.length === b.length && Array.prototype.every.call(a, (v, i) => (Array.isArray(v) ? iguales(v, b[i]) : v === b[i]));
const evosDe = (e) => e.evoluciones.map((evo) => [evo.metodo, evo.dato, evo.especie, evo.forma || 0]);

// A qué forma lleva una evolución de «e» (una especie o una forma). Según el juego (perfil.evoForma), la tabla de evoluciones:
//   sin decirlo    conserva la que tenga (hasta la 6.ª generación)
//   "directa"      dice cuál es; 255 (o -1), la que tenga (desde la 7.ª)
//   "masUno"       dice cuál es, más uno; 0, la que tenga (Boundless Black 2)
// Si la especie ha cambiado, la forma de antes no vale: se escribe la normal donde se puede decir
export function formaDestino(datos, e, evo) {
  const propia = e.entrada ? e.forma : 0;
  const { evoForma } = datos.perfil;
  if (!evoForma) return propia;
  if (evo.especie !== evo.especieOriginal) return 0;
  if (evoForma === "masUno") return evo.forma ? evo.forma - 1 : propia;
  return evo.forma === 255 || evo.forma === -1 ? propia : evo.forma || 0;
}

// Quién evoluciona a cada forma (previaDe: una especie u otra forma: Vulpix de Alola -> Ninetales de Alola)
export function previasDeFormas(datos) {
  const porSitio = new Map(datos.formas.map((f) => [`${f.id}/${f.forma}`, f]));
  for (const f of datos.formas) f.previaDe = null;
  for (const e of [...datos.formas, ...datos.especies]) {
    if (!e) continue;
    for (const evo of e.evoluciones) {
      const f = porSitio.get(`${evo.especie}/${formaDestino(datos, e, evo)}`);
      if (f && f !== e && !f.previaDe) f.previaDe = e;
    }
  }
}

// Antes de cambiar nada: qué tiene cada forma igual que su especie (como) y cuáles son megas
export function prepararFormas(datos) {
  if (!datos.formas) datos.formas = [];
  previasDeFormas(datos);
  const conMega = datos.perfil.megaevolucionan || new Set(datos.perfil.megas ? datos.perfil.megas.keys() : []);
  for (const f of datos.formas) {
    const e = datos.especies[f.id];
    f.como = {
      stats: iguales(f.stats, e.stats), ps: f.stats[0] === e.stats[0],
      tipos: iguales(f.tipos, e.tipos), ranuras: f.tipos.map((tipo, k) => tipo === e.tipos[k]),
      habilidades: iguales(f.habilidades, e.habilidades), objetos: iguales(f.objetos, e.objetos),
      mt: iguales(f.mt, e.mt), tutor: iguales(f.tutor, e.tutor), aprende: iguales(f.aprende, datos.aprende[f.id] || []),
      evoluciones: iguales(evosDe(f), evosDe(e))
    };
    // (en Boundless las megas llevan en sus datos las habilidades de su especie; en los demás juegos, una sola. Y todas
    // suman unos 100 puntos más que su especie: así se conocen aunque la ROM ya venga randomizada)
    const [uno, dos, oculta] = f.habilidades;
    const unaSola = (!dos || dos === uno) && (!oculta || oculta === uno);
    f.mega = conMega.has(f.id) && !f.previaDe && (unaSola || f.como.habilidades || sumar(f.stats) >= sumar(e.stats) + MAS_DE_MEGA);
  }
}

// Las formas, cada una detrás de la que evoluciona a ella (para lo que se hereda)
export function formasEnOrden(datos) {
  const lista = [];
  const vistas = new Set();
  const meter = (f) => {
    if (vistas.has(f)) return;
    vistas.add(f);
    if (f.previaDe && f.previaDe.entrada) meter(f.previaDe);
    lista.push(f);
  };
  datos.formas.forEach(meter);
  return lista;
}
