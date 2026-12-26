// Ventana «Análisis del equipo» (botón «Analizar» de «Crear equipo», y «Ver análisis» de
// «Buscar equipo»): la nota del equipo, lo que más conviene mirar, lo que más lo mejoraría,
// cada Pokémon con el porqué de su nota, la cobertura y los puntos débiles. Las cuentas están
// en ./analisis.js.

import { estado, guardarEquipo } from "./estado.js";
import { analizarPokemon, analizarEquipo, palabraNota, sugerirMejoras, mejorEvolucion, OBJETOS_HABITUALES, OBJETOS_DESDE } from "./analisis.js";
import { cargarPokedex, nombreDeFila } from "../pokedex/datos.js";
import { icono } from "../comun/iconos.js";
import { cargarAtaques } from "../calculadora/ataques.js";
import { clave } from "../calculadora/danio.js";
import { pokemonDelJuego, contextoDelJuego, textoDeReglas } from "../calculadora/generaciones.js";
import { juegoElegido, guardarJuegoElegido, reglasDe, plantillaJuego, valorDeLocke } from "../calculadora/elegir-juego.js";
import { datos } from "../comun/datos.js";
import { obtenerStats } from "../comun/pokemon.js";
import { coloresTipo, tiposEs, iconoTipo } from "../comun/tipos.js";
import { imagenConRespaldo, urlsRetrato, urlsIconoObjeto } from "../comun/imagenes.js";
import { escaparHTML } from "../comun/tooltip.js";
import { t, nombre, LOCALE } from "../comun/idioma.js";

import { formasRegionales } from "./evoluciones-juego.js";
import { apuntarHecho } from "../comun/contadores.js";

const dialogo = document.getElementById("dialogo-analisis");
const cuerpo = dialogo.querySelector(".analisis-cuerpo");

// Las sugerencias que se enseñan, como mucho
const MAX_MEJORAS = 6;
const MAX_MT = 3;
const MAX_LUEGO = 3; // de las de más adelante

// Para que no se queden sin consejo unos mientras otros tienen dos: primero el mejor de cada Pokémon (los ataques, hasta
// MAX_MT, por delante: siempre salen) y, si sobra sitio, los demás
function repartir(todas) {
  const mts = todas.filter((s) => s.que === "mt" || s.que === "nivel").slice(0, MAX_MT);
  const orden = [...mts, ...todas.filter((s) => !mts.includes(s))];
  const con = new Set();
  const primeros = orden.filter((s) => !con.has(s.poke) && con.add(s.poke));
  return [...primeros, ...orden.filter((s) => !primeros.includes(s))]
    .slice(0, MAX_MEJORAS)
    .sort((a, b) => b.sube - a.sube || b.subeEl - a.subeEl);
}

// Lo que se está enseñando: { miembros (analizados), mochila } (para las mejoras)
let mostrado = null;

// La última mochila leída de una partida («Buscar equipo», al pasar un equipo a «Crear equipo»):
// { objetos, nombre (del locke) }. Sin ella, se sugieren los objetos habituales.
let mochilaRecordada = null;

// aprende: qué ataques puede ponerse cada uno (./aprende.js) o null
// evoluciones: lo que hace falta para saber cuáles puede hacer: { juego (el del locke), evolucionesAzar, topeNivel,
// tengo, facil } (ver ./evoluciones-juego.js) y las reglas de su juego (../calculadora/generaciones.js)
// idLocke: el locke del que sale
export function recordarMochila(objetos, nombreLocke, aprende = null, evoluciones = {}, idLocke = "") {
  mochilaRecordada = { objetos, nombre: nombreLocke, aprende, evoluciones, idLocke };
  juegoDelAnalisis = null;
}

// El contexto del análisis con las reglas de un juego y lo de la partida de la que sale el equipo (si se sabe)
async function contextoCon(reglas, mochila) {
  const base = contextoDelJuego(await cargarContexto(), reglas);
  const suyo = (mochila && mochila.evoluciones) || {};
  return { ...base, ...suyo, juego: base.juego, gen: base.gen };
}

// El juego con el que se analiza «Crear equipo» (../calculadora/elegir-juego.js): el elegido en la ventana, el del
// locke del que se trajo el equipo con «Buscar equipo» o el de la calculadora
let juegoDelAnalisis = null;

function juegoParaAnalizar() {
  if (juegoDelAnalisis !== null) return juegoDelAnalisis;
  return mochilaRecordada && mochilaRecordada.idLocke ? valorDeLocke(mochilaRecordada.idLocke) : juegoElegido();
}

const URL_NOTAS = new URL("../../datos/habilidades.json", import.meta.url);
const URL_FAMILIAS = new URL("../../datos/familias.json", import.meta.url);
const URL_NIVELES = new URL("../../datos/niveles-evolucion.json", import.meta.url);

// Lo que necesita el análisis además del equipo: se descarga la primera vez que se abre
let contexto = null;

let contextoListo = null; // el de cargarContexto, ya llegado (para lo que se pinta sin esperar)

// Lo que ganaría al evolucionar, como un icono con su explicación (para las fichas de aquí y de «Buscar equipo»)
export function iconoPotencial(m, { nivel = false } = {}) {
  // (en «Buscar equipo» ya viene hecho: m.evolucion)
  const evolucion = "evolucion" in m ? m.evolucion : contextoListo ? mejorEvolucion(m, contextoListo) : null;
  if (!evolucion && !nivel) return "";
  const textos = [];
  if (evolucion) {
    textos.push(t("Si evoluciona a {especie}, su nota sube de {antes} a {despues}", {
      especie: nombre(evolucion.poke), antes: Math.round(m.nota), despues: Math.round(evolucion.analisis.nota)
    }));
  }
  if (nivel) textos.push(t("Va por detrás en nivel, pero su nota ya es de las mejores de la caja: súbelo"));
  return `<span class="potencial" title="${escaparHTML(textos.join(". "))}" aria-label="${escaparHTML(textos.join(". "))}">${icono("potencial")}</span>`;
}

export function cargarContexto() {
  if (!contexto) {
    const json = (url) => fetch(url).then((respuesta) => (respuesta.ok ? respuesta.json() : Promise.reject(new Error(url))));
    // filas: la Pokédex, para ver lo que ganaría cada uno al evolucionar (mejorEvolucion)
    contexto = Promise.all([cargarAtaques(), json(URL_NOTAS), json(URL_FAMILIAS), cargarPokedex().catch(() => []), json(URL_NIVELES).catch(() => ({}))])
      .then(([ataques, notas, familias, pokedex, requisitos]) => {
        const filas = new Map(pokedex.map((fila) => [fila.clave, { id: fila.clave, numero: fila.numero, es: fila.nombre, en: nombreDeFila(fila, "en"), tipos: fila.tipos || [], bases: fila.bases }]));
        contextoListo = { ataques, notas, familias, filas, formas: formasRegionales(filas), requisitos, juego: null, gen: null };
        return contextoListo;
      });
    contexto.catch(() => (contexto = null));
  }
  return contexto;
}

function mensaje(texto) {
  cuerpo.innerHTML = `<p class="analisis-mensaje">${texto}</p>`;
}

let turno = 0; // para no pintar lo de un juego si mientras se ha elegido otro

async function abrirAnalisis() {
  const esteTurno = ++turno;
  if (!dialogo.open) dialogo.showModal();
  mostrado = null;
  const equipo = estado.equipo.filter((p) => p.tipos && p.tipos.length);
  if (!equipo.length) {
    mensaje(t("Añade Pokémon al equipo para analizarlo."));
    return;
  }

  mensaje(t("Analizando..."));
  try {
    // Los añadidos antes de guardar las stats base: se descargan ahora
    const sinStats = equipo.filter((p) => !p.stats);
    if (sinStats.length) {
      await Promise.all(sinStats.map(async (p) => (p.stats = await obtenerStats(p))));
      guardarEquipo();
    }
    const valor = juegoParaAnalizar();
    const reglas = await reglasDe(valor);
    // (la mochila, los ataques que aprende y el level cap son de su locke: con otro juego, no valen)
    const mochila = mochilaRecordada && valor === valorDeLocke(mochilaRecordada.idLocke) ? mochilaRecordada : null;
    const contexto = await contextoCon(reglas, mochila);
    if (esteTurno !== turno) return;
    const miembros = equipo.map((p) => analizarPokemon(pokemonDelJuego(p, reglas), contexto));
    for (const m of miembros) m.evolucion = mejorEvolucion(m, contexto);
    mostrarAnalisis(miembros, mochila, { reglas, juego: valor });
  } catch (error) {
    console.error(error);
    if (esteTurno !== turno) return;
    mensaje(t("No he podido analizar el equipo. Revisa tu conexión y vuelve a probar."));
  }
}

// La ventana con unos Pokémon ya analizados (analizarPokemon). mochila: { objetos, nombre } de
// la partida de la que salen, para sugerir objetos que tienes (null: los habituales).
// opciones: { clausulaObjetos (no sugerir objetos repetidos), reglas (las del juego con las que se han analizado),
//   juego (el del desplegable; sin él, no se puede cambiar: solo se dice con qué reglas es) }
export function mostrarAnalisis(miembros, mochila = null, opciones = {}) {
  if (!dialogo.open) dialogo.showModal();
  mostrado = { miembros, mochila, opciones };
  const { reglas, juego } = opciones;
  const deQueJuego = juego !== undefined ? plantillaJuego(juego, reglas) : `<p class="analisis-explica">${escaparHTML(textoDeReglas(reglas))}</p>`;
  cuerpo.innerHTML = `<div class="analisis-juego">${deQueJuego}</div>${pintar(analizarEquipo(miembros))}`;
  cuerpo.scrollTop = 0;
  apuntarHecho("analizar");
  // Las mejoras tardan un poco más: se buscan con la ventana ya pintada
  setTimeout(() => pintarMejoras(miembros, mochila, opciones), 30);
}

// ---------- Para mejorarlo ----------

// Los objetos habituales, como los de la web ({ id, es, en }), por si no se sabe la mochila. gen: los que ya
// había en esa generación
export function objetosHabituales(gen = null) {
  const porClave = new Map(datos.objetos.map((o) => [clave(o.en), o]));
  return OBJETOS_HABITUALES.filter((en) => !gen || (OBJETOS_DESDE[en] || 0) <= gen).map((en) => ({ objeto: porClave.get(clave(en)) || { id: 0, es: en, en }, cantidad: 1, mochila: false }));
}

const decimal = (n) => n.toLocaleString(LOCALE, { maximumFractionDigits: 1 });

const nombreDeAtaque = (ataque) => `<b class="mejora-tipo" style="--color-tipo:${coloresTipo[ataque.tipo] || "#888"}">${ataque.tipo ? iconoTipo(ataque.tipo) : ""}${escaparHTML(nombre(ataque))}</b>`;

// «Paz Mental por MT35 (Lanzallamas)» (o por uno que aprende por nivel, o quitarlo)
function cambioDeAtaque(c) {
  const quita = `<b>${escaparHTML(nombre(c.quita))}</b>`;
  if (c.maquina) {
    const { nombre: mt } = c.maquina;
    return t("{quita} por {mt} ({ataque})", {
      quita, mt: `<b>${escaparHTML(mt ? nombre(mt) : t("la MT"))}</b>`,
      ataque: nombreDeAtaque(c.ataque)
    });
  }
  if (c.nivel) return t("{quita} por {ataque} (nivel {n})", { quita, ataque: nombreDeAtaque(c.ataque), n: c.nivel });
  return t("{quita} por otro ataque", { quita });
}

// Un objeto por su clave, con su icono
function conObjeto(k) {
  const o = datos.objetos.find((otro) => clave(otro.en) === k) || { es: k, en: k };
  return `${imagenConRespaldo(urlsIconoObjeto(o.en), `class="mejora-icono" alt="" data-quitar-si-falla`)}${escaparHTML(nombre(o))}`;
}

// Una fila: el retrato de quién, qué cambiar (con el icono del objeto o del tipo) y lo que sube
// su nota (grande) y la del equipo (pequeño). En la ficha de «Buscar equipo» (sin «sube»), solo el cambio y su nota
function filaMejora(s) {
  const solo = s.sube === undefined;
  let texto;
  if (s.que === "objeto") {
    const icono = imagenConRespaldo(urlsIconoObjeto(s.objeto.en), `class="mejora-icono" alt="" data-quitar-si-falla`);
    const datosObjeto = { objeto: `<b>${icono}${escaparHTML(nombre(s.objeto))}</b>` };
    texto = s.mochila ? t("Ponle {objeto} (lo tienes en la mochila)", datosObjeto) : t("Ponle {objeto}, si lo tienes", datosObjeto);
    // Con un objeto Elección o el Chaleco, sus ataques de estado no sirven: en su lugar, ataques
    if (s.cambia && s.cambia.length) texto += ` ${t("y cambia {cambios}", { cambios: s.cambia.map(cambioDeAtaque).join(", ") })}`;
  } else if (s.que === "evolucion") {
    const especie = `<b>${escaparHTML(nombre(s.evolucion))}</b>`;
    const objeto = s.objeto && `<b>${conObjeto(s.objeto)}</b>`;
    if (s.nivel) texto = t("Al nivel {n} evoluciona a {especie}", { especie, n: s.nivel });
    else if (!objeto) texto = t("Evoluciónalo a {especie}", { especie });
    else if (s.loTengo) texto = t("Evoluciónalo a {especie} con {objeto}", { especie, objeto });
    else texto = t("Si consigues {objeto}, evoluciona a {especie}", { especie, objeto });
  } else if (s.que === "nivel") {
    const datosNivel = { n: s.nivel, ataque: nombreDeAtaque(s.ataque), quita: s.quita ? `<b>${escaparHTML(nombre(s.quita))}</b>` : "" };
    if (s.sabe) texto = s.quita ? t("Que recuerde {ataque} (nivel {n}) en lugar de {quita}", datosNivel) : t("Que recuerde {ataque} (nivel {n}) en un hueco libre", datosNivel);
    else texto = s.quita ? t("Al nivel {n} aprende {ataque}: en lugar de {quita}", datosNivel) : t("Al nivel {n} aprende {ataque}: en un hueco libre", datosNivel);
  } else if (s.que === "mt") {
    const { ataque, nombre: mt } = s.maquina;
    const disco = ataque.tipo ? `<img class="mejora-icono" alt="" src="https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/items/tm-${ataque.tipo}.png" data-quitar-si-falla>` : "";
    const datosMT = {
      mt: `<b>${disco}${escaparHTML(mt ? nombre(mt) : t("la MT"))}</b>`,
      ataque: nombreDeAtaque(ataque),
      quita: s.quita ? `<b>${escaparHTML(nombre(s.quita))}</b>` : ""
    };
    texto = s.quita
      ? t("Enséñale {mt} ({ataque}) en lugar de {quita}", datosMT)
      : t("Enséñale {mt} ({ataque}) en un hueco libre", datosMT);
  } else {
    const datosAtaque = {
      clase: s.clase === "fisico" ? t("ataque|físico") : t("ataque|especial"),
      tipo: `<b class="mejora-tipo" style="--color-tipo:${coloresTipo[s.tipo]}">${iconoTipo(s.tipo)}${tiposEs[s.tipo]}</b>`,
      ataque: s.quita ? `<b>${escaparHTML(nombre(s.quita))}</b>` : ""
    };
    texto = s.quita
      ? t("Un ataque {clase} de tipo {tipo} en lugar de {ataque}", datosAtaque)
      : t("Un ataque {clase} de tipo {tipo} en un hueco libre", datosAtaque);
  }
  return `
    <li class="mejora ${solo ? "sola" : ""}">
      ${solo ? "" : imagenConRespaldo(urlsRetrato(s.poke), `class="mejora-retrato" alt="" draggable="false"`)}
      <span class="mejora-texto">
        ${solo ? "" : `<span class="mejora-quien">${escaparHTML(nombreDe(s.poke))}</span>`}
        <span>${texto}</span>
      </span>
      <span class="mejora-sube" title="${solo ? t("Lo que sube su nota") : t("Lo que sube su nota y la del equipo")}">
        <b>+${Math.max(0, Math.round(s.subeEl))}</b>
        ${solo ? "" : `<small>${t("equipo +{n}", { n: decimal(s.sube) })}</small>`}
      </span>
    </li>`;
}

// Lo que se puede hacer ya y, debajo, lo de más adelante (también en la ficha de «Buscar equipo»)
export function listasDeMejoras(ahora, luego) {
  const lista = (sugerencias) => `<ul class="analisis-mejoras-lista">${sugerencias.map((s) => filaMejora(s)).join("")}</ul>`;
  return `${ahora.length ? lista(ahora) : `<p class="analisis-bien">${t("No veo ningún cambio sencillo que lo mejore.")}</p>`}
    ${luego.length ? `<h4 class="mejoras-luego">${t("Más adelante")}</h4>${lista(luego)}` : ""}`;
}

async function pintarMejoras(miembros, mochila, opciones = {}) {
  const caja = cuerpo.querySelector(".analisis-mejoras");
  if (!caja || !mostrado || mostrado.miembros !== miembros) return;
  try {
    const aprende = (mochila && mochila.aprende) || null;
    if (aprende) await aprende.preparar(miembros.map((m) => m.poke));
    const contexto = await contextoCon(opciones.reglas, mochila);
    const { ahora, luego } = sugerirMejoras(miembros, contexto, (mochila && mochila.objetos) || objetosHabituales(contexto.gen), { ...opciones, puede: aprende && aprende.puede });
    if (!mostrado || mostrado.miembros !== miembros) return; // mientras, se ha abierto otro
    const deDonde = mochila && mochila.objetos
      ? t("Los objetos, de la mochila de «{locke}».", { locke: escaparHTML(mochila.nombre) })
      : t("Sin la mochila de la partida, los objetos habituales.");
    const deAtaques = aprende && aprende.falta ? ` ${t("Para saber qué ataques puede ponerse cada uno, pulsa «Leer mi ROM» en «Buscar equipo».")}` : "";
    caja.innerHTML = `${listasDeMejoras(repartir(ahora), luego.slice(0, MAX_LUEGO))}
      <p class="analisis-explica">${deDonde}${deAtaques}</p>`;
  } catch (error) {
    console.error(error);
    caja.innerHTML = `<p class="analisis-mensaje">${t("No he podido buscar mejoras.")}</p>`;
  }
}

// ---------- Piezas ----------

// Rojo (20 o menos) -> amarillo -> verde (80 o más), como las barras de las fichas
export function colorNota(nota) {
  const proporcion = Math.min(1, Math.max(0, (nota - 20) / 60));
  return `hsl(${Math.round(proporcion * 120)}, 65%, 45%)`;
}

function barra(etiqueta, nota) {
  return `
    <div class="analisis-barra">
      <span class="analisis-barra-nombre">${etiqueta}</span>
      <span class="analisis-barra-fondo"><i style="width:${Math.round(nota)}%;background:${colorNota(nota)}"></i></span>
      <span class="analisis-barra-valor">${Math.round(nota)}</span>
    </div>`;
}

function seccion(titulo, contenido) {
  return `<section class="analisis-seccion"><h3>${titulo}</h3>${contenido}</section>`;
}

const nombreDe = (poke) => poke.mote || nombre(poke);

// ---------- La ventana ----------

// En pantallas anchas, todo de un vistazo: a la izquierda, arriba, la nota y, a su lado, lo que
// más conviene mirar; debajo, a todo el ancho, «Para mejorarlo» (en varias columnas, para no
// dejar huecos) y los Pokémon. A la derecha, en dos columnas tan altas como eso, la cobertura y
// los puntos débiles de los 18 tipos (cada tipo, en la misma fila en las dos, para leerlas
// como una tabla: lo que les hacéis y lo que os hacen)
function pintar(a) {
  return `
    <div class="analisis-rejilla">
      <div class="analisis-principal">
        <div class="analisis-arriba">
          <div>${cabecera(a)}</div>
          ${seccion(
            t("Lo que más conviene mirar"),
            a.avisos.length
              ? `<ul class="analisis-avisos">${a.avisos.map((aviso) => `<li class="${aviso.grave ? "grave" : ""}">${escaparHTML(aviso.texto)}</li>`).join("")}</ul>`
              : `<p class="analisis-bien">${t("Nada grave a la vista.")}</p>`
          )}
        </div>
        ${seccion(t("Para mejorarlo"), `<div class="analisis-mejoras"><p class="analisis-mensaje">${t("Buscando mejoras...")}</p></div>`)}
        ${seccion(t("Cada Pokémon"), `<ul class="analisis-miembros">${a.miembros.map(miembro).join("")}</ul>`)}
      </div>
      <div class="analisis-tablas">
        ${tabla(
          t("Cobertura"),
          t("Cuánta vida le quita vuestro mejor ataque a un Pokémon normalito de cada tipo."),
          a.cobertura.map(filaCobertura)
        )}
        ${tabla(
          t("Puntos débiles"),
          t("Cuántos son débiles a los ataques de cada tipo y cuántos los aguantan."),
          a.defensa.map((d) => filaDefensa(d, a.miembros.length))
        )}
      </div>
    </div>
  `;
}

function tabla(titulo, explicacion, filas) {
  return `
    <section class="analisis-tabla">
      <h3>${titulo}</h3>
      <p class="analisis-explica">${explicacion}</p>
      <div class="analisis-tabla-caja"><ul class="analisis-filas">${filas.join("")}</ul></div>
    </section>`;
}

function cabecera(a) {
  const { partes } = a;
  const faltan = 6 - a.miembros.length;
  return `
    <div class="analisis-cabecera">
      <div class="analisis-nota">
        <span class="analisis-nota-numero" style="color:${colorNota(a.nota)}">${Math.round(a.nota)}</span>
        <span class="analisis-nota-palabra">${palabraNota(a.nota)}</span>
      </div>
      <div class="analisis-barras">
        ${barra(t("Pokémon"), partes.miembros)}
        ${barra(t("Cobertura"), partes.cobertura)}
        ${barra(t("Defensa"), partes.defensa)}
        ${barra(t("Equilibrio"), partes.equilibrio)}
      </div>
    </div>
    <p class="analisis-explica">
      ${t("Una guía para pensar el equipo, no la última palabra. Todo se compara con un Pokémon normalito de su mismo nivel (80 en todas las estadísticas base), que sacaría un 50.")}
      ${faltan > 0 ? t("Faltan {n} Pokémon: la nota cuenta solo los que hay.", { n: faltan }) : ""}
    </p>`;
}

function miembro(m) {
  const poke = m.poke;
  const retrato = imagenConRespaldo(urlsRetrato(poke), `class="analisis-retrato" alt="" draggable="false"`);
  const notas = m.notas
    .map((n) => `<li class="${n.bien === true ? "bien" : n.bien === false ? "mal" : ""}">${escaparHTML(n.texto)}</li>`)
    .join("");
  return `
    <li class="analisis-miembro">
      ${retrato}
      <div class="analisis-miembro-datos">
        <div class="analisis-miembro-cabeza">
          <strong>${escaparHTML(nombreDe(poke))}${iconoPotencial(m)}</strong>
          <span class="analisis-miembro-nota" style="color:${colorNota(m.nota)}">${Math.round(m.nota)} · ${palabraNota(m.nota)}</span>
        </div>
        <div class="analisis-barras">
          ${barra(t("stat|Ataque"), m.ataque)}
          ${barra(t("Aguante"), m.aguante)}
          ${barra(t("stat|Velocidad"), m.velocidad)}
        </div>
        ${notas ? `<ul class="analisis-notas">${notas}</ul>` : ""}
      </div>
    </li>`;
}

// Una fila por tipo, igual en las dos tablas: la capa de color y el icono del tipo, su nombre
// y lo de esa tabla
function fila(tipo, clase, titulo, contenido) {
  return `
    <li class="analisis-fila ${clase}" style="--color-tipo:${coloresTipo[tipo]}" title="${escaparHTML(titulo)}">
      ${iconoTipo(tipo)}
      <span class="fila-tipo">${tiposEs[tipo]}</span>
      ${contenido}
    </li>`;
}

// Cobertura: quién le hace más daño y cuánto (verde si mucho, rojo si poco)
function filaCobertura(c) {
  const tipo = tiposEs[c.tipo];
  const porcentaje = Math.round(c.porcentaje);
  const titulo = c.quien
    ? t("{tipo}: {quien} con {ataque} le quita un {porcentaje} % de vida", {
        tipo, quien: nombreDe(c.quien.poke), ataque: c.golpe.nombre, porcentaje
      })
    : t("{tipo}: nadie le hace daño", { tipo });
  return fila(c.tipo, `cobertura ${c.nivel}`, titulo, `
    <span class="fila-detalle">${c.quien ? escaparHTML(nombreDe(c.quien.poke)) : "—"}</span>
    <span class="fila-valor">${t("{n} %", { n: porcentaje })}</span>`);
}

// Puntos débiles: cuántos son débiles y cuántos lo aguantan (resisten o son inmunes, también
// por la habilidad: con Levitación no es débil a Tierra). Rojo si tumba a 3 o más (o a 2 y
// nadie lo aguanta), naranja si a 2.
function filaDefensa({ tipo, debiles, aguantan }, miembros) {
  const gravedad = debiles >= 3 || (debiles >= 2 && !aguantan) ? "critico" : debiles >= 2 ? "aviso" : "";
  const titulo = t("{tipo}: {debiles} de {miembros} son débiles y {aguantan} lo aguantan (lo resisten o son inmunes)", {
    tipo: tiposEs[tipo], debiles, miembros, aguantan
  });
  const cuantosDebiles = debiles === 1 ? t("1 débil") : t("{n} débiles", { n: debiles });
  const cuantosAguantan = aguantan === 1 ? t("1 aguanta") : t("{n} aguantan", { n: aguantan });
  return fila(tipo, `defensa ${gravedad} ${debiles ? "" : "sin-debiles"} ${debiles && !aguantan ? "sin-aguante" : ""}`, titulo, `
    <span class="fila-detalle"><b class="defensa-debiles">${cuantosDebiles}</b> · <span class="defensa-aguantan">${cuantosAguantan}</span></span>
    <span class="defensa-barra"><i style="width:${(debiles / miembros) * 100}%"></i></span>`);
}

// ---------- Arranque ----------

export function iniciarAnalisis() {
  document.getElementById("analizar-equipo").addEventListener("click", abrirAnalisis);
  cuerpo.addEventListener("change", (e) => {
    if (!e.target.closest(".elige-juego")) return;
    juegoDelAnalisis = e.target.value;
    guardarJuegoElegido(e.target.value);
    abrirAnalisis();
  });
  document.getElementById("analisis-cerrar").addEventListener("click", () => dialogo.close());
}
