// Una carrera con un amigo (ver js/juegos/amigos.js): las mismas rondas para los dos (salen de la semilla) y se
// juega a la vez, cada uno a su ritmo. Es lo del «Duelo de siluetas» (js/juegos/amigos-siluetas.js) para los
// juegos que lo comparten: «Contrarreloj de tipos» (js/juegos/amigos-eficaz.js) y «Grito a dos»
// (js/juegos/amigos-grito.js).
//
// Se empieza a la vez: cada uno, al entrar, se apunta en «listos»; cuando están los dos, a cada uno le sale una
// cuenta atrás (3, 2, 1) y entonces empieza a contar su tiempo. Gana quien más acierte y, si empatan, quien haya
// tardado menos. Con «limite» (ms), cada uno tiene ese tiempo en total: cuando se le acaba, ya no responde más
// (se apunta en «acabados»).
//
//   datos: { respuestas: { uid: [{ ok, ms }] }, listos: { uid: true }, acabados: { uid: true } }
//
// crearCarrera(config) -> { datosIniciales, alAceptar, soltar, montar }. config:
//   rondas: cuántas; limite: ms en total (0: sin límite)
//   armar(ctx) -> [ronda]: las rondas (con ctx.azar(), igual en los dos)
//   rotulo(n, total): «Grito 3 de 10»
//   pantalla(ronda, revelando) -> HTML de la pregunta; botones(ronda, revelando) -> HTML de las respuestas
//     (cada una con data-respuesta); esBuena(ronda, respuesta)
//   repaso(ronda) -> { imagen (HTML), nombre }: cada ronda en el resumen del final
//   alMostrar(ronda, caja): al enseñar una pregunta nueva (el grito: que suene)

import { escaparHTML } from "../comun/utilidades.js";
import { icono } from "../comun/iconos.js";
import { avisar } from "../comun/ventanas.js";
import { t, LOCALE } from "../comun/idioma.js";

const REVELAR = 1100; // ms con la respuesta a la vista
const CUENTA = 3; // segundos de la cuenta atrás

const segundos = (ms) => (ms / 1000).toLocaleString(LOCALE, { maximumFractionDigits: 1 });

function resumen(respuestas = []) {
  return { aciertos: respuestas.filter((r) => r.ok).length, ms: respuestas.reduce((s, r) => s + (r.ms || 0), 0), hechas: respuestas.length };
}

export function crearCarrera(config) {
  const { rondas: RONDAS, limite = 0 } = config;
  let caja = null;
  let actual = null;
  let ctxActual = null;
  let mostradaDesde = 0; // cuándo se enseñó la pregunta que toca (para el tiempo)
  let mostradaRonda = -1;
  let revelando = null; // { ronda, respuesta, ok }
  let cuenta = null; // { id, desde }: la cuenta atrás de esta partida
  let reloj = null; // con límite: la barra del tiempo
  let lista = null; // las rondas de la partida abierta
  let listaDe = "";
  const cuentaHecha = new Set();
  const apuntado = new Set();
  const acabando = new Set();
  const terminando = new Set();

  const rondasDe = (partida, ctx) => {
    if (listaDe !== partida.id || !lista) {
      lista = config.armar(ctx);
      listaDe = partida.id;
    }
    return lista;
  };

  // Lo que me queda de tiempo (con límite): el total menos lo gastado y lo que llevo en esta
  const meQueda = (mias) => (limite ? Math.max(0, limite - resumen(mias).ms - (mostradaRonda === mias.length ? performance.now() - mostradaDesde : 0)) : Infinity);

  function pararReloj() {
    clearInterval(reloj);
    reloj = null;
  }

  function datosIniciales() {
    return { respuestas: {} };
  }

  // Se juega a la vez: sin turno
  function alAceptar() {
    return { turno: "" };
  }

  function soltar() {
    caja = null;
    mostradaRonda = -1;
    revelando = null;
    cuenta = null;
    pararReloj();
  }

  // Se me ha acabado el tiempo: me apunto como acabado
  function seMeAcabo(partida, ctx) {
    if (acabando.has(partida.id)) return;
    acabando.add(partida.id);
    pararReloj();
    ctx.cambiar({ [`datos.acabados.${ctx.yo}`]: true }).catch((error) => {
      console.error(error);
      acabando.delete(partida.id);
    });
  }

  function montar(contenedor, partida, ctx) {
    caja = contenedor;
    actual = partida;
    ctxActual = ctx;
    const rondas = rondasDe(partida, ctx);
    const datos = partida.datos || {};
    const respuestas = datos.respuestas || {};
    const acabados = datos.acabados || {};
    const mias = respuestas[ctx.yo] || [];
    const suyas = respuestas[ctx.otro] || [];
    const yo = resumen(mias);
    const el = resumen(suyas);
    const fin = partida.estado === "fin";
    const heAcabado = yo.hechas >= RONDAS || Boolean(acabados[ctx.yo]) || acabando.has(partida.id);
    const haAcabado = el.hechas >= RONDAS || Boolean(acabados[ctx.otro]);

    // Los dos han acabado: el final (lo apunta el primero que lo ve)
    if (partida.estado === "jugando" && heAcabado && haAcabado && !terminando.has(partida.id) && (yo.hechas >= RONDAS || acabados[ctx.yo])) {
      terminando.add(partida.id);
      const ganador = yo.aciertos !== el.aciertos ? (yo.aciertos > el.aciertos ? ctx.yo : ctx.otro) : yo.ms !== el.ms ? (yo.ms < el.ms ? ctx.yo : ctx.otro) : "empate";
      ctx.terminar(ganador).catch((error) => {
        console.error(error);
        terminando.delete(partida.id);
      });
    }

    const tiempo = (r, hecho) => (limite ? `${r.hechas} · ${hecho ? t("fin") : `${segundos(Math.max(0, limite - r.ms))} s`}` : `${r.hechas}/${RONDAS} · ${segundos(r.ms)} s`);
    const marcador = `
      <div class="cromos-marcador">
        <span><b>${yo.aciertos}</b> ${t("Tú")} <small>${tiempo(yo, heAcabado)}</small></span>
        <span class="cromos-ronda">${fin ? t("Final") : !heAcabado ? config.rotulo(yo.hechas + 1, RONDAS) : t("Esperando a {quien}", { quien: escaparHTML(ctx.nombreDe(ctx.otro)) })}</span>
        <span>${escaparHTML(ctx.nombreDe(ctx.otro))} <b>${el.aciertos}</b> <small>${tiempo(el, haAcabado)}</small></span>
      </div>`;

    // Antes de la primera: los dos dentro y la cuenta atrás (si ya se ha empezado a jugar, no hace falta)
    const listos = datos.listos || {};
    if (partida.estado === "jugando" && !listos[ctx.yo] && !apuntado.has(partida.id)) {
      apuntado.add(partida.id);
      ctx.cambiar({ [`datos.listos.${ctx.yo}`]: true }).catch((error) => {
        console.error(error);
        apuntado.delete(partida.id);
      });
    }
    if (!fin && yo.hechas === 0 && !heAcabado && !cuentaHecha.has(partida.id)) {
      if (!(listos[ctx.yo] && listos[ctx.otro]) && !suyas.length) {
        caja.innerHTML = `
          <div class="siluetas">
            ${marcador}
            <div class="siluetas-espera">${icono("persona")}<b>${t("Esperando a que entre {quien}...", { quien: escaparHTML(ctx.nombreDe(ctx.otro)) })}</b><small>${t("Empezáis a la vez, con una cuenta atrás.")}</small></div>
          </div>`;
        return;
      }
      if (!cuenta || cuenta.id !== partida.id) {
        cuenta = { id: partida.id, desde: performance.now() };
        const tic = () => {
          if (!cuenta || cuenta.id !== partida.id) return;
          const quedan = CUENTA - Math.floor((performance.now() - cuenta.desde) / 1000);
          if (quedan <= 0) {
            cuentaHecha.add(partida.id);
            cuenta = null;
            mostradaRonda = -1; // el tiempo de la primera, desde ahora
          } else setTimeout(tic, 1000 - ((performance.now() - cuenta.desde) % 1000));
          if (caja && actual) montar(caja, actual, ctxActual);
        };
        setTimeout(tic, 1000);
      }
      const quedan = Math.max(1, CUENTA - Math.floor((performance.now() - cuenta.desde) / 1000));
      caja.innerHTML = `
        <div class="siluetas">
          ${marcador}
          <div class="siluetas-espera siluetas-cuenta"><span class="siluetas-numero" data-n="${quedan}">${quedan}</span><small>${t("¡Preparados!")}</small></div>
        </div>`;
      return;
    }

    // Ya he acabado (o se ha terminado): cómo nos ha ido en cada una
    if (fin || (heAcabado && !revelando)) {
      pararReloj();
      const jugadas = Math.max(mias.length, suyas.length, fin ? 1 : mias.length);
      caja.innerHTML = `
        <div class="siluetas">
          ${marcador}
          <ol class="siluetas-repaso siluetas-final">${rondas.slice(0, Math.min(RONDAS, jugadas)).map((ronda, i) => {
            // El más rápido de los que la han acertado, con su rayo
            const m = mias[i];
            const s2 = suyas[i];
            const rapido = m && m.ok && (!s2 || !s2.ok || m.ms < s2.ms) ? "yo" : s2 && s2.ok && (!m || !m.ok || s2.ms < m.ms) ? "otro" : "";
            const fila = (r, quien, nombre, pendiente) => `
              <small class="${r && r.ok ? "bien" : "mal"} ${rapido === quien ? "rapido" : ""}" ${rapido === quien ? `title="${t("El más rápido")}"` : ""}>
                ${r ? (r.ok ? icono("visto") : icono("aspa")) : pendiente} ${nombre}${r && r.ok ? ` · ${segundos(r.ms)} s` : ""}${rapido === quien ? ` ${icono("rayo")}` : ""}
              </small>`;
            const { imagen, nombre } = config.repaso(ronda);
            return `
            <li>
              ${imagen}
              <span>${nombre}</span>
              ${fila(m, "yo", t("tú"), "–")}
              ${fila(s2, "otro", escaparHTML(ctx.nombreDe(ctx.otro)), haAcabado || fin ? "–" : "…")}
            </li>`;
          }).join("")}</ol>
        </div>`;
      return;
    }

    const i = revelando ? revelando.ronda : yo.hechas;
    const ronda = rondas[i];
    const nueva = mostradaRonda !== i;
    if (nueva) {
      mostradaRonda = i;
      mostradaDesde = performance.now();
    }
    const parte = limite ? meQueda(mias) / limite : 0;
    caja.innerHTML = `
      <div class="siluetas carrera">
        ${marcador}
        ${limite ? `<div class="eficaz-reloj"><span style="width:${(parte * 100).toFixed(1)}%"></span></div>` : ""}
        ${config.pantalla(ronda, revelando)}
        ${config.botones(ronda, revelando)}
      </div>`;

    // Con límite: la barra baja y, al acabarse, ya no se responde
    if (limite && !revelando && !reloj) {
      reloj = setInterval(() => {
        if (!caja || !caja.isConnected || !actual) {
          pararReloj();
          return;
        }
        const ahora = ((((actual.datos || {}).respuestas) || {})[ctxActual.yo]) || [];
        const queda = meQueda(ahora);
        const barra = caja.querySelector(".eficaz-reloj span");
        if (barra) barra.style.width = `${((queda / limite) * 100).toFixed(1)}%`;
        if (!queda && !revelando) {
          seMeAcabo(actual, ctxActual);
          montar(caja, actual, ctxActual);
        }
      }, 200);
    }

    if (nueva && !revelando && config.alMostrar) config.alMostrar(ronda, caja);
    if (!caja.dataset.activo) {
      caja.dataset.activo = "1";
      caja.addEventListener("click", alPulsar);
    }
  }

  async function alPulsar(e) {
    if (e.target.closest("[data-volver-a-sonar]") && config.alMostrar && actual) {
      const mias = ((((actual.datos || {}).respuestas) || {})[ctxActual.yo]) || [];
      const ronda = rondasDe(actual, ctxActual)[mias.length];
      if (ronda) config.alMostrar(ronda, caja);
      return;
    }
    const boton = e.target.closest("[data-respuesta]");
    if (!boton || revelando || !actual || actual.estado !== "jugando") return;
    const partida = actual;
    const ctx = ctxActual;
    const rondas = rondasDe(partida, ctx);
    const mias = [...((((partida.datos || {}).respuestas) || {})[ctx.yo] || [])];
    const i = mias.length;
    if (i >= RONDAS || (((partida.datos || {}).acabados) || {})[ctx.yo]) return;
    // Sin tiempo: ya no vale
    if (limite && !meQueda(mias)) {
      seMeAcabo(partida, ctx);
      montar(caja, partida, ctx);
      return;
    }
    const respuesta = boton.dataset.respuesta;
    const ms = Math.round(performance.now() - mostradaDesde);
    const ok = config.esBuena(rondas[i], respuesta);
    mias.push({ ok, ms: limite ? Math.min(ms, Math.round(meQueda(mias.slice(0, i)) + ms)) : ms });
    revelando = { ronda: i, respuesta, ok };
    montar(caja, partida, ctx);
    try {
      await ctx.cambiar({ [`datos.respuestas.${ctx.yo}`]: mias });
    } catch (error) {
      console.error(error);
      avisar(t("No se ha podido guardar. Revisa la conexión y vuelve a probar."));
    }
    setTimeout(() => {
      revelando = null;
      if (caja && actual) montar(caja, actual, ctxActual);
    }, REVELAR);
  }

  return { datosIniciales, alAceptar, soltar, montar };
}
