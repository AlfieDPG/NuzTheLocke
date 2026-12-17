// ---------- El azar de cada día ----------
//
// Lo que cambia cada día (los retos, las ofertas de la Tienda y lo «Aleatorio» de la personalización) sale de la
// fecha: es lo mismo para quien lo mire, esté donde esté, sin guardarlo en ningún sitio.

const FORMATO = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid" });
let calculado = { minuto: -1, dia: "" }; // (se pregunta muchas veces al pintar: con una por minuto basta)

export function hoy() {
  const minuto = Math.floor(Date.now() / 60000);
  if (minuto !== calculado.minuto) calculado = { minuto, dia: FORMATO.format(new Date()) };
  return calculado.dia;
}

export function azarDelDia(semilla) {
  let h = 2166136261;
  for (const letra of semilla) h = Math.imul(h ^ letra.charCodeAt(0), 16777619);
  let estado = h >>> 0;
  return () => {
    estado = (estado + 0x6d2b79f5) >>> 0;
    let x = estado;
    x = Math.imul(x ^ (x >>> 15), x | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

// «Aleatorio»: lo que se guarda (en el perfil o con las ruletas) en vez de un artículo. Cada día te pone uno de los
// que tienes de ese tipo: tus amigos ven el mismo que tú
export const AL_AZAR = "azar";

// El de hoy de una lista: van saliendo todos, sin repetir hasta que han salido (al acabar, en otro orden)
export function elDeHoy(lista, semilla) {
  if (!lista.length) return null;
  const dia = Math.round(Date.parse(`${hoy()}T00:00:00Z`) / 86400000);
  const azar = azarDelDia(`${semilla}|${Math.floor(dia / lista.length)}`);
  const orden = [...lista].sort((a, b) => (a.id < b.id ? -1 : 1)); // (dé igual el orden del catálogo)
  for (let i = orden.length - 1; i > 0; i--) {
    const j = Math.floor(azar() * (i + 1));
    [orden[i], orden[j]] = [orden[j], orden[i]];
  }
  return orden[dia % lista.length];
}
