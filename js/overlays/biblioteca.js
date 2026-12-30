// ---------- Editor de overlays: la biblioteca de imágenes ----------
//
// Las que ya usa la web, para ponerlas en una capa sin buscarlas: Pokémon (arte oficial, Mundo Misterioso o
// sprite), entrenadores, medallas, tipos y objetos. Todas se guardan como una dirección: no ocupan.
//
//   abrirBiblioteca(alElegir)   alElegir({ url, ancho, alto, pixel, nombre })

import { cargarEspecies } from "../juegos/comun.js";
import { medallasDelJuego } from "../comun/medallas.js";
import { JUEGOS } from "../comun/juegos.js";
import { tiposEs, urlIconoTipo, coloresTipo } from "../comun/tipos.js";
import { urlArte, urlsRetrato, urlSpritePixel } from "../comun/imagenes.js";
import { deslizarElegidos } from "../comun/deslizadores.js";
import { escaparHTML } from "../comun/utilidades.js";
import { nombre as nombreDe, t } from "../comun/idioma.js";

const PESTANAS = { pokemon: "Pokémon", entrenadores: "Entrenadores", medallas: "Medallas", tipos: "Tipos", objetos: "Objetos" };
const DIBUJOS = { arte: "Arte oficial", retrato: "Mundo Misterioso", sprite: "Sprite" };
const POR_TANDA = 72;

// Los de img/entrenadores, por regiones
const ENTRENADORES = ("brock misty ltsurge erika koga sabrina blaine giovanni janine lorelei-gen3 bruno agatha-gen3 lance blue red falkner bugsy whitney morty chuck jasmine pryce clair will karen "
  + "roxanne brawly wattson flannery norman winona tateandliza-gen6 wallace sidney phoebe-gen6 glacia drake-gen3 steven roark gardenia maylene crasherwake fantina byron candice volkner aaron bertha flint lucian cynthia "
  + "cilan lenora burgh elesa clay skyla brycen drayden iris cheren roxie marlon shauntal marshal grimsley caitlin alder n ghetsis viola grant korrina ramos clemont valerie olympia wulfric malva siebold wikstrom drasna diantha "
  + "hala olivia nanu hapu acerola kahili hau kukui milo nessa kabu bea opal gordie piers raihan leon hop bede marnie urano teacher").split(" ");
const NOMBRE_ENTRENADOR = { ltsurge: "Lt. Surge", crasherwake: "Crasher Wake", "tateandliza-gen6": "Tate & Liza", n: "N" };
const nombreEntrenador = (id) => NOMBRE_ENTRENADOR[id] || id.replace(/-gen\d$/, "").replace(/^./, (letra) => letra.toUpperCase());

const URL_OBJETOS = "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/items/";
const OBJETOS = ("poke-ball great-ball ultra-ball master-ball premier-ball luxury-ball heal-ball net-ball nest-ball dusk-ball quick-ball timer-ball repeat-ball dive-ball safari-ball cherish-ball friend-ball love-ball "
  + "level-ball lure-ball moon-ball heavy-ball fast-ball sport-ball dream-ball beast-ball rare-candy potion super-potion hyper-potion max-potion full-restore full-heal revive max-revive ether elixir antidote repel "
  + "escape-rope leftovers choice-band choice-scarf choice-specs life-orb focus-sash eviolite assault-vest rocky-helmet lucky-egg exp-share amulet-coin soothe-bell oran-berry sitrus-berry lum-berry cheri-berry "
  + "fire-stone water-stone thunder-stone leaf-stone moon-stone sun-stone dawn-stone dusk-stone shiny-stone ice-stone nugget pearl star-piece old-amber helix-fossil dome-fossil").split(" ");

let ventana = null;
let alElegir = null;
let pestana = "pokemon";
let dibujo = "arte";
let busca = "";
let cuantos = POR_TANDA;
let especies = null;

const sinTildes = (texto) => String(texto || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

const urlPokemon = (p) => (dibujo === "arte" ? urlArte({ id: p.id }) : dibujo === "retrato" ? urlsRetrato({ id: p.id })[0] : urlSpritePixel(p.id));

function cosas() {
  const filtra = (lista) => (busca ? lista.filter((cosa) => sinTildes(`${cosa.nombre} ${cosa.mas || ""}`).includes(sinTildes(busca))) : lista);
  if (pestana === "pokemon") {
    if (!especies) return null;
    return filtra(especies.map((p) => ({ nombre: nombreDe(p), mas: `${p.es || ""} ${p.en || ""} ${p.id}`, url: urlPokemon(p), pixel: dibujo !== "arte" })));
  }
  if (pestana === "entrenadores") return filtra(ENTRENADORES.map((id) => ({ nombre: nombreEntrenador(id), url: `img/entrenadores/${id}.png` })));
  if (pestana === "medallas") {
    const vistas = new Set();
    const lista = [];
    for (const juego of JUEGOS) {
      for (const { nombre, cristal, imagen } of medallasDelJuego(juego.id)) {
        if (vistas.has(imagen)) continue;
        vistas.add(imagen);
        lista.push({ nombre: cristal || nombre, mas: cristal ? nombre : "", url: imagen });
      }
    }
    return filtra(lista);
  }
  if (pestana === "tipos") return filtra(Object.keys(coloresTipo).map((tipo) => ({ nombre: tiposEs[tipo], url: urlIconoTipo(tipo).replace(new URL("./", document.baseURI).href, ""), fondo: coloresTipo[tipo], tipo })));
  return filtra(OBJETOS.map((id) => ({ nombre: id.split("-").map((parte) => parte.replace(/^./, (letra) => letra.toUpperCase())).join(" "), url: `${URL_OBJETOS}${id}.png`, pixel: true })));
}

const surco = (dato, opciones, elegido) => `<div class="ov-surco" data-fila="${dato}">${Object.entries(opciones).map(([id, nombre]) => `<button type="button" data-${dato}="${id}" class="${id === elegido ? "elegido" : ""}">${escaparHTML(t(nombre))}</button>`).join("")}</div>`;

function pintar() {
  ventana.querySelector(".ov-biblioteca-arriba").innerHTML = `
    ${surco("pestana", PESTANAS, pestana)}
    <div class="ov-biblioteca-busca">
      <input type="search" placeholder="${t("Buscar")}" value="${escaparHTML(busca)}" aria-label="${t("Buscar")}">
      ${pestana === "pokemon" ? surco("dibujo", DIBUJOS, dibujo) : ""}
    </div>`;
  deslizarElegidos(ventana, ".ov-surco");
  pintarCosas();
}

function pintarCosas() {
  const caja = ventana.querySelector(".ov-biblioteca-cosas");
  const lista = cosas();
  if (!lista) {
    caja.innerHTML = `<p class="ov-aviso">${t("Cargando…")}</p>`;
    return;
  }
  caja.className = `ov-biblioteca-cosas ${lista[0] && lista[0].pixel && dibujo === "sprite" ? "pixel" : ""}`;
  caja.innerHTML = lista.length
    ? lista.slice(0, cuantos).map((cosa, i) => `<button type="button" data-cosa="${i}" title="${escaparHTML(cosa.nombre)}"><span ${cosa.fondo ? `style="background: ${cosa.fondo}"` : ""}><img src="${escaparHTML(cosa.url)}" alt="" loading="lazy" crossorigin="anonymous"></span><small>${escaparHTML(cosa.nombre)}</small></button>`).join("")
    : `<p class="ov-aviso">${t("No hay nada con ese nombre.")}</p>`;
}

function activar() {
  ventana.addEventListener("click", (e) => {
    if (e.target.closest(".ov-biblioteca-cerrar")) return void ventana.close();
    const boton = e.target.closest("button");
    if (!boton) return;
    const { dataset: d } = boton;
    if (d.pestana) {
      pestana = d.pestana;
      busca = "";
    } else if (d.dibujo) dibujo = d.dibujo;
    if (d.pestana || d.dibujo) {
      cuantos = POR_TANDA;
      pintar();
      ventana.querySelector(".ventana-desliza").scrollTop = 0;
    }
    if (d.cosa !== undefined) elegirCosa(cosas()[d.cosa], boton.querySelector("img"));
  });
  ventana.addEventListener("input", (e) => {
    if (e.target.type !== "search") return;
    busca = e.target.value;
    cuantos = POR_TANDA;
    pintarCosas();
  });
  // Al llegar abajo, más
  ventana.querySelector(".ventana-desliza").addEventListener("scroll", (e) => {
    const { scrollTop, clientHeight, scrollHeight } = e.target;
    const lista = cosas();
    if (scrollTop + clientHeight < scrollHeight - 300 || !lista || cuantos >= lista.length) return;
    cuantos += POR_TANDA;
    pintarCosas();
  }, { passive: true });
}

function elegirCosa(cosa, img) {
  const cb = alElegir;
  ventana.close();
  // El icono de un tipo es blanco: va en una caja redonda de su color
  const conTipo = cosa.fondo ? { cambios: { silueta: "circulo", fondo: cosa.fondo, relleno: "color", fondoOpacidad: 1, zoom: 0.62 }, ancho: 200, alto: 200 } : null;
  cb({ url: cosa.url, nombre: cosa.nombre, pixel: Boolean(cosa.pixel) && dibujoPixel(), ancho: img.naturalWidth || 200, alto: img.naturalHeight || 200, ...conTipo });
}
const dibujoPixel = () => pestana !== "pokemon" || dibujo !== "arte";

export function abrirBiblioteca(alPoner) {
  if (!ventana) {
    ventana = document.querySelector("#dialogo-overlay-biblioteca");
    activar();
  }
  alElegir = alPoner;
  busca = "";
  cuantos = POR_TANDA;
  ventana.showModal();
  pintar();
  if (!especies) {
    cargarEspecies().then((lista) => {
      const vistas = new Set(); // (alguna especie viene dos veces)
      especies = lista.filter((p) => !vistas.has(p.id) && vistas.add(p.id));
      if (ventana.open && pestana === "pokemon") pintarCosas();
    }).catch((error) => {
      console.error(error);
      ventana.querySelector(".ov-biblioteca-cosas").innerHTML = `<p class="ov-aviso">${t("No se han podido cargar.")}</p>`;
    });
  }
}
