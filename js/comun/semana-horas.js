// ---------- Cuándo cambia el locke de la semana ----------
//
// Cada viernes a las 18:00, hora de España, se cierra uno y se abre el siguiente. No lo hace ningún servidor: los siguientes ya
// están guardados desde días antes (js/versus/ciclo-semana.js) y la web de cada uno no los enseña hasta que les llega la hora.
//
// El que abre un día concreto lleva esa fecha en «semana» y se creó antes de ella. El que el administrador crea a mano lleva la
// del mismo día en que lo crea, y está abierto desde el primer momento.

export const DIA_DE_CAMBIO = 5; // el viernes (domingo, 0)
export const HORA_DE_CAMBIO = 18;

const DIA = 86400000;
const fecha = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid" });
const hora = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Madrid", hour: "2-digit", hourCycle: "h23" });

export const diaEnEspaña = (ms) => fecha.format(ms);

// Las 18:00 de España de ese día («2027-01-08»), en milisegundos: una o dos horas menos en UTC, según sea invierno o verano
export function horaDelCambio(dia) {
  const enUtc = Date.parse(`${dia}T${String(HORA_DE_CAMBIO).padStart(2, "0")}:00:00Z`);
  return enUtc - (Number(hora.format(enUtc)) - HORA_DE_CAMBIO) * 3600000;
}

// Desde cuándo se puede jugar uno: 0, desde que se creó
export function cuandoAbre(dia, creado) {
  return /^\d{4}-\d{2}-\d{2}/.test(dia || "") && creado && diaEnEspaña(creado) < dia.slice(0, 10) ? horaDelCambio(dia.slice(0, 10)) : 0;
}

// ¿Es uno que aún no ha abierto? (solo los tiene el administrador)
export const esDeMasAdelante = (locke) => Boolean(locke.semana) && !locke.semana.includes("_") && cuandoAbre(locke.semana, locke.creado) > Date.now();

// Los próximos cambios, del más cercano al más lejano: ["2027-01-08", "2027-01-15"]
export function proximosCambios(cuantos, desde = Date.now()) {
  const dias = [];
  for (let ms = Date.parse(`${diaEnEspaña(desde)}T12:00:00Z`); dias.length < cuantos; ms += DIA) {
    const dia = new Date(ms).toISOString().slice(0, 10);
    if (new Date(ms).getUTCDay() === DIA_DE_CAMBIO && horaDelCambio(dia) > desde) dias.push(dia);
  }
  return dias;
}
