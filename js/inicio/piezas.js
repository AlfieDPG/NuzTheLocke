// ---------- Piezas de Inicio: el locke de la semana, los retos de hoy y el buzón ----------
//
// Cada una devuelve su HTML; las coloca ./index.js.

import { icono } from "../comun/iconos.js";
import { escaparHTML } from "../comun/utilidades.js";
import { t, LOCALE } from "../comun/idioma.js";
import { usuarioActual } from "../comun/nube.js";
import { miPerfil } from "../comun/perfiles.js";
import { nombreJuego } from "../comun/campo-juego.js";
import { saldo, rachaDe, bonoRacha, hoy, lunesDe, claseMarcoDe, PUNTOS_MAX } from "../comun/fichas.js";
import { estadoDe, RETOS } from "../juegos/comun.js";
import { semanaVigente, quienesVan, miLockeDe, plazasDe, revisionDe } from "../comun/semana.js";
import { escenaDeEstilo } from "../comun/estilos-mensaje.js";
import { cargarHoja } from "../comun/hojas.js";

const numero = (n) => n.toLocaleString(LOCALE);
const moneda = (n) => `<span class="ficha-moneda"></span>${numero(n)}`;

// ---------- El locke de la semana ----------

const CADA = 5 * 60 * 1000;
const MAX_GENTE = 20; // (se lee el perfil de cada uno)
let semana;           // undefined: aún no se sabe; null: ahora no hay ninguno; si no, { clave, plantilla, apuntados, cierra, gente }
let leida = { de: "", cuando: 0, pidiendo: false };

// Lo pide si hace falta y avisa al llegar
export function pedirSemana(alLlegar) {
  const { uid } = usuarioActual();
  if (leida.de !== uid) {
    semana = undefined;
    leida = { de: uid, cuando: 0, pidiendo: false };
  }
  const esta = leida;
  if (esta.pidiendo || Date.now() - esta.cuando < CADA) return;
  esta.pidiendo = true;
  (async () => {
    const ahora = await semanaVigente();
    return ahora && { ...ahora, gente: await quienesVan(ahora.clave, ahora.apuntados, MAX_GENTE) };
  })().catch((error) => {
    console.error("No se ha podido leer el locke de la semana", error);
    return semana || null;
  }).then((nueva) => {
    esta.pidiendo = false;
    esta.cuando = Date.now();
    if (leida !== esta) return;
    semana = nueva;
    alLlegar();
  });
}

const diaDe = (cierra) => new Date(cierra).toLocaleDateString(LOCALE, { weekday: "long", day: "numeric" });

function comoVa(uno, plantilla) {
  if (uno.estado === "pasado") return `${icono("trofeo")} ${t("Terminado")}`;
  if (uno.estado === "fuera") return `${icono("calavera")} ${t("Fuera")}`;
  if (uno.estado === "sinpartida" || uno.estado === "sinrandom") return t("Empezando");
  return `${uno.de ? `<span title="${t("Medallas")}">${icono("escudo")} ${uno.medallas || 0}/${uno.de}</span>` : ""}<span title="${t("Vidas")}">${icono("corazon")} ${plantilla.vidasIlimitadas ? "∞" : uno.vidas}</span>`;
}

export function plantillaSemana(cara) {
  if (semana === null) return "";
  cargarHoja("mensajes"); // los estilos del dibujo. Aquí y no al abrir Inicio: entonces aún no se sabe si hay sesión
  const titulo = `<h2>${icono("calendario")} ${t("Locke de la semana")}</h2>`;
  if (!semana) return `<section class="inicio-bloque inicio-semana cargando">${titulo}<div class="inicio-semana-escena"></div></section>`;

  const { clave, plantilla, apuntados, cierra, gente } = semana;
  const { uid } = usuarioActual();
  const mio = miLockeDe(clave);
  const plazas = plazasDe(plantilla);
  const lleno = !mio && apuntados.length >= plazas;
  const vistos = gente.filter((uno) => !revisionDe(clave, uno.uid).fuera);
  const datos = [nombreJuego(plantilla), plantilla.randomizer && "Randomlocke",
    plantilla.vidasIlimitadas ? t("Vidas ilimitadas") : t(plantilla.vidasIniciales === 1 ? "1 vida" : "{n} vidas", { n: plantilla.vidasIniciales || 0 })]
    .filter(Boolean).map((dato) => `<span>${escaparHTML(dato)}</span>`);
  if (plantilla.premio) datos.push(`<span class="inicio-semana-premio" title="${t("Para cada uno que se lo pase")}">${moneda(plantilla.premio)}</span>`);

  return `
    <section class="inicio-bloque inicio-semana">
      ${titulo}
      <div class="inicio-semana-escena">${escenaDeEstilo("semana")}</div>
      <div class="inicio-semana-datos">
        <strong>${escaparHTML(plantilla.nombre)}</strong>
        <p class="inicio-semana-chips">${datos.join("")}</p>
        ${plantilla.descripcion ? `<p class="inicio-semana-dice">${escaparHTML(plantilla.descripcion)}</p>` : ""}
      </div>
      <ol class="inicio-semana-lista" data-total="${Math.max(vistos.length, apuntados.length - (gente.length - vistos.length))}">${vistos.map((uno) => `
        <li class="${uno.uid === uid ? "yo" : ""}">
          ${cara(uno.nombre, uno.foto, `inicio-cara ${claseMarcoDe(uno.uid)}`)}
          <span class="inicio-semana-quien">
            <button class="inicio-semana-nombre" data-perfil="${escaparHTML(uno.uid)}" title="${escaparHTML(uno.nombre || "")}">${escaparHTML(uno.nombre || t("Jugador"))}</button>
            <span class="inicio-semana-como">${comoVa(uno, plantilla)}</span>
          </span>
        </li>`).join("")}
        <li class="inicio-semana-mas" hidden><button ${mio ? `class="inicio-semana-mio" data-locke="${escaparHTML(mio.id)}"` : 'class="inicio-buscar"'} title="${t("Ver todos")}"></button></li></ol>
      <div class="inicio-semana-pie">
        <span class="inicio-semana-cuantos">
          <span><b>${apuntados.length}</b> ${t("de {n} apuntados", { n: Math.max(plazas, apuntados.length) })}</span>
          ${cierra && !lleno ? `<small>${t(mio ? "Se puede entrar hasta el {dia}" : "Puedes apuntarte hasta el {dia}", { dia: diaDe(cierra) })}</small>` : ""}
        </span>
        ${mio ? `<button class="inicio-semana-mio" data-locke="${escaparHTML(mio.id)}">${t("Abrir mi locke")}${icono("derecha")}</button>`
          : `<button class="inicio-semana-ver" data-plantilla="${escaparHTML(plantilla.id)}">${lleno ? t("Completo") : `${icono("mas")} ${t("Apuntarme")}`}</button>`}
      </div>
    </section>`;
}

// ---------- Los retos de hoy, la racha y el saldo ----------

function moverDia(dia, cuantos) {
  const fecha = new Date(`${dia}T12:00:00Z`);
  fecha.setUTCDate(fecha.getUTCDate() + cuantos);
  return fecha.toISOString().slice(0, 10);
}

function diasDeLaSemana(perfil, racha) {
  const dia = hoy();
  const ultimo = (perfil && perfil.juegos && perfil.juegos.dia) || dia;
  const jugados = new Set(Array.from({ length: racha }, (_, i) => moverDia(ultimo, -i)));
  return [t("dia|L"), t("dia|M"), t("dia|X"), t("dia|J"), t("dia|V"), t("dia|S"), t("dia|D")].map((letra, i) => {
    const cada = moverDia(lunesDe(dia), i);
    return `<span class="${jugados.has(cada) ? "si" : ""} ${cada === dia ? "hoy-dia" : ""}">${letra}</span>`;
  }).join("");
}

export function plantillaRetos() {
  const perfil = miPerfil();
  const racha = rachaDe(perfil);
  const jugadoHoy = Boolean(perfil && perfil.juegos && perfil.juegos.dia === hoy());
  const bono = bonoRacha(jugadoHoy ? racha : racha + 1);
  const faltan = RETOS.filter((reto) => !estadoDe(reto.id).fin);
  const ganables = faltan.reduce((suma, reto) => suma + Math.min(PUNTOS_MAX, reto.maximo + bono), 0);
  const siguiente = faltan[0];

  const ficha = (reto) => {
    const estado = estadoDe(reto.id);
    const dice = estado.fin ? (estado.fichas ? `+${estado.fichas}` : t("Hecho")) : t("hasta {n}", { n: Math.min(PUNTOS_MAX, reto.maximo + bono) });
    return `
      <button class="inicio-reto ${estado.fin ? "hecho" : ""}" data-reto="${reto.id}" title="${escaparHTML(reto.nombre)}">
        <span class="inicio-insignia">${icono(estado.fin ? "visto" : reto.icono)}</span>
        <span class="inicio-reto-texto"><strong>${escaparHTML(reto.nombre)}</strong><small>${dice}</small></span>
      </button>`;
  };

  return `
    <section class="inicio-bloque inicio-retos">
      <h2>${icono("mando")} ${t("Juegos de hoy")}<span class="inicio-retos-van">${RETOS.length - faltan.length}/${RETOS.length}</span></h2>
      <div class="inicio-racha">
        <span class="inicio-hoy-rayo">${icono("rayo")}</span>
        <span class="inicio-racha-texto">
          <strong>${racha ? t(racha === 1 ? "{n} día de racha" : "{n} días de racha", { n: racha }) : t("Empieza tu racha")}</strong>
          <small>${jugadoHoy ? t("Hoy ya cuenta. Vuelve mañana.") : racha ? t("Juega hoy a uno para no perderla") : t("Un reto al día y cada vez ganas más")}</small>
        </span>
        <span class="inicio-hoy-semana" aria-hidden="true">${diasDeLaSemana(perfil, racha)}</span>
      </div>
      <div class="inicio-retos-lista">${RETOS.map(ficha).join("")}</div>
      <div class="inicio-gancho">
        ${siguiente
          ? `<span class="inicio-gancho-texto"><small>${t("Hoy aún puedes ganar")}</small><strong>${moneda(ganables)}</strong></span>
             <button class="inicio-principal inicio-jugar-reto" data-reto="${siguiente.id}">${icono("reanudar")} <span>${faltan.length === RETOS.length ? t("Jugar") : t("Seguir")}</span></button>`
          : `<span class="inicio-gancho-texto"><small>${t("Los diez hechos")}</small><strong>${t("¡Hasta mañana!")}</strong></span>
             <button class="inicio-principal" data-vista="juegos">${t("Ver")}${icono("derecha")}</button>`}
      </div>
      <div class="inicio-monedero">
        <span class="inicio-gancho-texto"><small>${t("Tu saldo")}</small><strong>${moneda(saldo(perfil))}</strong></span>
        <button class="inicio-ir-tienda" data-vista="tienda">${icono("tienda")} ${t("Ir a la Tienda")}</button>
      </div>
    </section>`;
}

// ---------- El buzón: las sugerencias, en una línea que abre su ventana ----------

export const plantillaBuzon = () => `
  <button class="inicio-buzon">${icono("sobre")}<span><b>${t("¿Una idea o un fallo?")}</b> ${t("Escríbeme")}</span>${icono("derecha")}</button>`;
