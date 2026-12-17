// ---------- Las formas de cada diseño de la ruleta ----------
//
// Un diseño (DISENOS_RULETA en js/comun/efectos-ruleta.js) no solo cambia colores: también la forma del aro,
// de las bombillas y el botón del centro. Todo en las medidas de la ruleta de verdad (viewBox -100 -100 200
// 200: aro hasta 99, filo en 86.5, bombillas en 92.7, casillas hasta 84). La miniatura usa lo mismo, a escala.
//
//   forma.aro:    liso, doble, feston, otono, cristal, llamas, bolas, nocturna, neon, rayos, enredadera, olas, caramelo,
//                 espectral, sakura, pixel, colmena, donut, galaxia (2026-12-10), dragon, navidad, reloj, pizza, fosil, circo, halloween, koi, tren (2026-12-16), gatito, perrito, timon (2026-12-17)
//   forma.luz:    bola, estrella, corazon, copo, llama, rombo, bellota, rayo, hoja, burbuja, caramelo, fantasma, flor,
//                 pixel, celda, ambar, maiz, loto, farol, pepperoni, huella, hueso
//   el centro: siempre el logo de la web, con los colores de cada diseño (CENTROS, abajo)
//
// Lo que se mueve
// (llamas, cristal, rayos, enredadera, olas, espectral, sakura...), suave (ver sus casos). En la miniatura, quietos ({ quieto: true }).
//
// Galaxia, Colmena, Dragón y Halloween llevan además planetas, abejas, dragones o murciélagos que dan vueltas por delante y por detrás de la rueda: van
// fuera del SVG, en HTML (extrasDeDiseno, al final).
//
// Para uno nuevo: se añade su caso aquí y se pone en su diseño.

const f = (n) => n.toFixed(2);
const enAngulo = (grados, radio) => {
  const rad = (grados * Math.PI) / 180;
  return [radio * Math.sin(rad), -radio * Math.cos(rad)];
};
const p = (grados, radio) => enAngulo(grados, radio).map(f).join(" ");

// Una estrella de n puntas (radio de fuera y de dentro), centrada en 0 0
function puntas(n, fuera, dentro, giro = 0) {
  return Array.from({ length: n * 2 }, (_, i) => p(giro + (i * 180) / n, i % 2 ? dentro : fuera)).join(" ");
}

// ---------- El aro ----------

// La de siempre (con sus clases: css/ruleta.css le da el degradado y el filo del color de la sección)
const ARO_CLASICO = `<circle r="99" class="ruleta-aro"/><circle r="92.7" class="ruleta-aro-hilo"/><circle r="97" class="ruleta-aro-costura"/><circle r="86.5" class="ruleta-aro-filo"/>`;

let hilosHechos = 0;
export function aroSVG(diseno, { quieto = false } = {}) {
  if (!diseno) return ARO_CLASICO;
  const { aro, filo } = diseno;
  const forma = (diseno.forma && diseno.forma.aro) || "liso";
  const filoDentro = `<circle r="86.5" fill="none" stroke="${filo}" stroke-width="1" opacity="0.6"/>`;
  const liso = `<circle r="99" fill="${aro}" stroke="${filo}" stroke-width="1.6"/>`;
  // Algo puesto en el aro, en el ángulo g y a un radio: de pie, con la cabeza hacia fuera
  const enAro = (g, radio, dibujo) => `<g transform="rotate(${f(g)}) translate(0 ${f(-radio)})">${dibujo}</g>`;
  const azarFijo = (semilla) => (n) => {
    const x = Math.sin(n * 37.719 + semilla) * 27183.117;
    return x - Math.floor(x);
  };
  // Algo puesto en x, y (a escala e y girado)
  const enXY = (x, y, dibujo, e = 1, giro = 0) => `<g transform="translate(${x} ${y}) rotate(${giro}) scale(${e})">${dibujo}</g>`;
  // Algo que se mueve con una de las clases de css/ruleta.css (en la miniatura, quieto)
  const vivo = (clase, dibujo, segundos = 3, antes = 0) => (quieto ? dibujo : `<g class="${clase}" style="animation-duration: ${f(segundos)}s; animation-delay: ${f(-antes)}s">${dibujo}</g>`);
  const mezclar = (a, b, k) => `#${[1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - k) + parseInt(b.slice(i, i + 2), 16) * k).toString(16).padStart(2, "0")).join("")}`;
  // ---- Bordado, como los marcos y los títulos (2026-12-17): satén (rayitas de hilo), costura de puntos por dentro y canto de hilo
  // Un relleno de hilo, en la dirección «giro» (se pone encima del color de la pieza). Sus patrones van en defsHilo(), que se
  // llama AL FINAL, cuando ya están todos pedidos (cada aro, con sus nombres: puede haber varios en la página)
  const hilos = new Map();
  const hilo = (giro = 45, color = "#ffffff") => {
    const clave = `${giro} ${color}`;
    if (!hilos.has(clave)) hilos.set(clave, `hilo-aro-${++hilosHechos}`);
    return `url(#${hilos.get(clave)})`;
  };
  const defsHilo = () => `<defs>${[...hilos].map(([clave, id]) => {
    const [giro, color] = clave.split(" ");
    return `<pattern id="${id}" patternUnits="userSpaceOnUse" width="6" height="1.6" patternTransform="rotate(${giro})"><rect width="6" height="0.7" fill="${color}" fill-opacity="${color === "#ffffff" ? 0.27 : 0.42}"/></pattern>`;
  }).join("")}</defs>`;
  // El satén de un aro entero (hilos de dentro afuera) y un canto de hilo (el borde, con sus puntadas apretadas)
  const saten = (r, ancho, color = "#ffffff", fuerza = 0.27) => `<circle r="${r}" fill="none" stroke="${color}" stroke-width="${ancho}" stroke-dasharray="0.7 0.9" opacity="${fuerza}"/>`;
  const canto = (r, ancho, color) => `<circle r="${r}" fill="none" stroke="${color}" stroke-width="${ancho}"/>${saten(r, ancho, "#ffffff", 0.2)}`;
  const PUNTADAS = `fill="none" stroke-width="0.9" stroke-dasharray="2 2" stroke-linecap="round" stroke-linejoin="round"`;
  // La costura de un aro entero; el hilo de un trazo (ramas, cables, estratos), con rayitas a lo ancho; una pieza cosida (su
  // color con el borde más oscuro, el hilo encima y, si la lleva, la costura por dentro); y el borde de dentro, el de las casillas
  const cosido = (r, color) => `<circle r="${r}" stroke="${color}" ${PUNTADAS}/>`;
  const torcido = (d, ancho, fuerza = 0.28, color = "#ffffff") => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${ancho}" stroke-dasharray="0.7 0.9" opacity="${fuerza}"/>`;
  const tela = (d, color, borde, { giro = 45, ancho = 1.2, tono, dentro = "", clara = "#ffffff" } = {}) => `<path d="${d}" fill="${color}" stroke="${borde}" stroke-width="${ancho}" stroke-linejoin="round"/><path d="${d}" fill="${hilo(giro, tono)}"/>${dentro ? `<path d="${dentro}" stroke="${clara}" ${PUNTADAS}/>` : ""}`;
  const borde = (r, color, claro = filo) => `${canto(r, 2.8, color)}${cosido(r, claro)}`;
  // Una curva que pasa por todos los puntos (cerrada o no)
  const curva = (q, cierra = false) => {
    const en = (i) => (cierra ? q[(i + q.length) % q.length] : q[Math.max(0, Math.min(q.length - 1, i))]);
    const tramos = Array.from({ length: cierra ? q.length : q.length - 1 }, (_, i) => {
      const [a, b, c, d] = [en(i - 1), en(i), en(i + 1), en(i + 2)];
      return `C${f(b[0] + (c[0] - a[0]) / 6)} ${f(b[1] + (c[1] - a[1]) / 6)} ${f(c[0] - (d[0] - b[0]) / 6)} ${f(c[1] - (d[1] - b[1]) / 6)} ${f(c[0])} ${f(c[1])}`;
    }).join("");
    return `M${f(q[0][0])} ${f(q[0][1])}${tramos}${cierra ? "Z" : ""}`;
  };
  if (forma === "doble") {
    return `${liso}<circle r="95.6" fill="none" stroke="${filo}" stroke-width="1.1" opacity="0.8"/>
      <circle r="89.6" fill="none" stroke="${filo}" stroke-width="1.1" opacity="0.8"/>${filoDentro}`;
  }
  if (forma === "feston") {
    // Pastel (rehecha 2026-12-17: antes, un borde de ondas liso y corazones): el mismo festón, ahora con cada onda de un color
    // del arcoíris pastel, y su puntilla. Bordada (2026-12-17): cada onda, un parche de satén con su costura; el lazo crema,
    // cosido por los dos lados, y, por dentro, nudos franceses. Nada por fuera (pedido)
    const ARCO = ["#ffaec4", "#ffcfa6", "#fff0a6", "#b8f2c8", "#b4defe", "#d6bcff"];
    const OSCUROS = ["#b8567a", "#b87840", "#ab9436", "#4f9c6c", "#4d86b8", "#8460bc"];
    const entre = (tonos, g) => {
      const k = ((((g % 360) + 360) % 360) / 360) * 6;
      const i = Math.floor(k) % 6;
      return mezclar(tonos[i], tonos[(i + 1) % 6], k - Math.floor(k));
    };
    const ondas = Array.from({ length: 36 }, (_, i) => i * 10);
    const onda = (g) => enAro(g, 91.2, `<circle r="9.4" fill="${entre(ARCO, g)}" stroke="${entre(OSCUROS, g)}" stroke-width="1.5"/><circle r="8.6" fill="${hilo(90)}"/><circle r="6.7" stroke="${mezclar(entre(OSCUROS, g), "#ffffff", 0.82)}" ${PUNTADAS}/>`);
    const nudos = Array.from({ length: 72 }, (_, i) => { const [x, y] = enAngulo(i * 5 + 2.5, 86.4); return `<circle cx="${f(x)}" cy="${f(y)}" r="1.5" fill="#ffd2e2" stroke="#c9779a" stroke-width="0.6"/>`; }).join("");
    const ondasSVG = ondas.map(onda).join("");
    return `${ondasSVG}<circle r="90.2" fill="none" stroke="#a77bb0" stroke-width="9.4"/><circle r="90.2" fill="none" stroke="#fff6e8" stroke-width="7"/>${saten(90.2, 7, "#d9b994", 0.34)}
      <circle r="92.5" stroke="#e58fb0" ${PUNTADAS}/><circle r="88.1" stroke="#e58fb0" ${PUNTADAS}/><circle r="85" fill="none" stroke="#a77bb0" stroke-width="1.4"/>${nudos}${defsHilo()}`;
  }
  if (forma === "cristal") {
    // Hielo (rehecha 2026-12-17, pedido: los cristales, como los del marco Escarcha, generar-marcos.mjs): prismas lisos, de un
    // color con su borde más oscuro, su hilo y su costura, en racimos de tres (el de en medio, más largo), cada racimo de su
    // tamaño; en los huecos, un cristal suelto o un copo
    const azar = azarFijo(2.9);
    const N = "#4f9cc8";
    const TONOS = ["#c9efff", "#e4f8ff", "#b4e4fa"];
    const prisma = (w, h, tono) => {
      const d = `M${f(-w)} 3V${f(-h * 0.74)}L0 ${f(-h)}L${f(w)} ${f(-h * 0.74)}V3`;
      return `${tela(d, TONOS[tono], N, { giro: 0, ancho: 1.8 })}${h > 8 ? `<path d="M${f(-w + 1.7)} 0V${f(-h * 0.74 + 0.7)}L0 ${f(-h + 2.4)}L${f(w - 1.7)} ${f(-h * 0.74 + 0.7)}V0" stroke="#6ab4dc" ${PUNTADAS}/>` : ""}`;
    };
    const copo = (r) => {
      const brazos = [0, 60, 120, 180, 240, 300].map((g) => `M0 0L${p(g, r)}M${p(g, r * 0.56)}L${p(g + 24, r * 0.92)}M${p(g, r * 0.56)}L${p(g - 24, r * 0.92)}`).join("");
      return `<path d="${brazos}" fill="none" stroke="#2e7aa8" stroke-width="3" stroke-linecap="round"/><path d="${brazos}" fill="none" stroke="#ffffff" stroke-width="1.3" stroke-linecap="round"/>`;
    };
    const enRad = (g) => (g * Math.PI) / 180;
    const tope = (g) => 108.5 / Math.max(Math.abs(Math.sin(enRad(g))), Math.abs(Math.cos(enRad(g)))) - 92;
    const CUANTOS = 15;
    const racimos = Array.from({ length: CUANTOS }, (_, i) => {
      const g = ((i + 0.22 * (azar(i) - 0.5)) * 360) / CUANTOS + 4;
      const h = Math.min(tope(g), [27, 17, 22][i % 3] + 6 * azar(i + 20));
      const w = 3.2 + h * 0.05;
      const lado = (s) => { const alto = h * (0.56 + 0.16 * azar(i * 2 + s + 41)); return enAro(g + s * (4.6 + 0.4 * azar(i + 9)), 92, `<g transform="rotate(${f(s * (20 + 8 * azar(i + 60 + s)))})">${prisma(w * 0.8, alto, 2)}</g>`); };
      const centro = prisma(w, h, i % 2);
      return lado(-1) + lado(1) + enAro(g, 92, i % 4 ? centro : vivo("ruleta-pico", centro, 3 + azar(i) * 1.6, azar(i + 3) * 4));
    }).join("");
    const huecos = [0, 1].map((copos) => Array.from({ length: CUANTOS }, (_, i) => {
      if (i % 2 !== copos) return "";
      const g = ((i + 0.5) * 360) / CUANTOS + 4;
      return i % 2 ? enXY(...enAngulo(g, Math.min(104 + 6 * azar(i + 12), tope(g) + 87)).map(f), copo(3.8 + 1.4 * azar(i + 31)), 1, f(40 * azar(i))) : enAro(g, 92, prisma(2.6, 8.4 + 2 * azar(i + 5), 2));
    }).join(""));
    const destellos = [[26, 106, 3.4], [97, 104, 3], [143, 112, 4], [212, 108, 3.4], [251, 104, 3], [318, 113, 4]]
      .map(([g, r, t], k) => enXY(...enAngulo(g, r).map(f), vivo("ruleta-destello", `<polygon points="${puntas(4, t, t * 0.2)}" fill="#ffffff"/>`, 3.6, k * 0.6))).join("");
    return `${huecos[0]}${racimos}${huecos[1]}<circle r="91.6" fill="none" stroke="${N}" stroke-width="13"/><circle r="91.8" fill="none" stroke="#d8f6ff" stroke-width="9.8"/>${saten(91.8, 9.8, "#5aa8d4", 0.3)}${cosido(95, "#6ab4dc")}
      ${borde(86.2, "#2f7ea6", "#e8fbff")}${destellos}${defsHilo()}`;
  }
  if (forma === "gatito" || forma === "perrito") {
    // Gatito y Perrito (2026-12-17): el aro es el propio animal, como en sus marcos (generar-marcos.mjs): las orejas arriba, las
    // patitas abajo y la cola, que se menea, en la esquina de abajo a la derecha; a la izquierda, su juguete
    const gato = forma === "gatito";
    const [PELO, N, MANCHA, BLANCO, GRIS] = gato ? ["#f4a552", "#8a4514", "#c96a20", "#fff5e8", "#8a6240"] : ["#fff3df", "#7a5636", "#b8713a", "#fff3df", "#7a5636"];
    const arco = (a, b, r) => `M${p(a, r)}A${r} ${r} 0 ${b - a > 180 ? 1 : 0} 1 ${p(b, r)}`;
    const linea = (d, color, ancho, extra = "") => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${ancho}" stroke-linejoin="round" ${extra}/>`;
    // La cola: nace detrás del aro y se menea desde ahí (la punta, blanca)
    const rabo = (puntos, desde, ancho, color, oscuro, segundos) => {
      const [bx, by] = enAngulo(...puntos[0]);
      const q = puntos.map(([g, r]) => enAngulo(g, r)).map(([x, y]) => [x - bx, y - by]);
      const [todo, fin] = [curva(q), curva(q.slice(desde))];
      return enXY(f(bx), f(by), vivo("ruleta-menea", `<g stroke-linecap="round">${linea(todo, oscuro, ancho)}${linea(todo, color, ancho - 4)}${linea(fin, BLANCO, ancho - 4)}</g>${torcido(todo, ancho - 4, 0.3)}<path d="${todo}" stroke="${gato ? "#fff0d8" : "#ffe2c0"}" ${PUNTADAS}/>`, segundos));
    };
    // Una patita que asoma por fuera del aro, con sus dedos
    const pata = (g, antes) => enAro(g, 97.4, vivo("ruleta-amasa", `<ellipse rx="13.4" ry="10.4" fill="${BLANCO}" stroke="${GRIS}" stroke-width="2.2"/><ellipse rx="12.3" ry="9.3" fill="${hilo(0, "#c9a888")}"/><ellipse rx="10.4" ry="7.4" stroke="#c9a888" ${PUNTADAS}/><path d="M-4.6 -9.4V-3.8M4.6 -9.4V-3.8" stroke="${GRIS}" stroke-width="2" stroke-linecap="round"/>`, 1.7, antes));
    const pelaje = `<circle r="91.8" fill="none" stroke="${N}" stroke-width="14.6"/><circle r="91.8" fill="none" stroke="${PELO}" stroke-width="11.4"/>`;
    if (gato) {
      const oreja = (g, s, antes) => enAro(g, 88, vivo("ruleta-orejea", `${tela(curva([[-29, 8], [-25, -8], [s * 5 - 13, -30], [s * 7, -44], [s * 5 + 11, -30], [25, -8], [29, 8]]) + "Z", PELO, N, { giro: 60, ancho: 2.4, dentro: curva([[-24.8, 4], [-21, -9], [s * 5 - 9.6, -28.4], [s * 6.6, -38.6], [s * 5 + 7.8, -28.4], [21, -9], [24.8, 4]]), clara: "#fff0d8" })}${tela(curva([[-16, 2], [-11.6, -12], [s * 5, -29], [12, -12], [16, 2]]) + "Z", "#ffb3ac", "#c2605a", { giro: 60, ancho: 1.6 })}`, 4.2, antes));
      // Las rayas del pelo, de tres en tres y en pico, por fuera del aro
      const rayas = [[-9, 0.8], [0, 1.1], [9, 0.8], [62, 0.8], [69, 1], [76, 0.8], [93, 0.7], [101, 1], [109, 0.8], [246, 0.8], [254, 1.1], [262, 0.9], [281, 0.8], [288, 1], [295, 0.7], [139, 0.8], [147, 0.9]]
        .map(([g, e]) => `<path d="M${p(g - 2.3 * e, 97.6)}L${p(g, 97.6 - 9.6 * e)}L${p(g + 2.3 * e, 97.6)}Z" fill="${MANCHA}"/>`).join("");
      // El ovillo, que rueda, y su hebra, que se va por el aro esquivando las huellas (las luces, cada 15°)
      const hebra = `M${Array.from({ length: 58 }, (_, i) => p(224 + i * 1.6, i < 4 ? 104 - i * 3.4 : 92.2 - 5 * Math.cos(((224 + i * 1.6 - 7.5) * 24 * Math.PI) / 180))).join("L")}`;
      const ovillo = enXY(...enAngulo(222, 113).map(f), vivo("ruleta-rueda-poco", `<circle r="12" fill="#ff7f9c" stroke="#a8284a" stroke-width="2.2"/><circle r="11" fill="${hilo(30)}"/><path d="M-10.6 -3.4C-4 -8 4 -8 10.6 -3.4M-11.6 1.6C-4 -3 4 -3 11.6 1.6M-10 6.4C-4 2 2 2 6 4.6" fill="none" stroke="#a8284a" stroke-width="1.1"/><path d="M-5.6 10.2C-8 3 -6 -5 -0.4 -11.2M0.6 11.4C-1.6 4 0.4 -4 6.4 -9.8M6.6 9.4C5.6 4.4 7 0 10.6 -4" stroke="#ffd6e0" ${PUNTADAS}/>`, 3.4));
      return `${rabo([[156, 92], [149, 106], [139, 117], [128, 121], [118, 116], [111, 107.5], [105, 105]], 5, 17, PELO, N, 2.6)}${oreja(-37, -1, 0)}${oreja(37, 1, 1.7)}${pelaje}${rayas}${saten(91.8, 11.4)}${cosido(89, "#fff0d8")}
      <g stroke-linecap="round">${linea(hebra, "#a8284a", 3.6)}${linea(hebra, "#ff7f9c", 2)}</g>${torcido(hebra, 2, 0.4)}${borde(85.8, N, "#ffe0b8")}${ovillo}${pata(167, 0)}${pata(198, 0.85)}${defsHilo()}`;
    }
    const [M2, ROJO, ROJO2] = ["#5e3212", "#e8434c", "#7a1018"];
    // Nace arriba, se dobla y cuelga por fuera del aro
    const oreja = (s, antes) => {
      const hoja = (q) => curva(q.map(([x, y]) => [s * x, y]), true);
      return enXY(...enAngulo(s * 33, 99).map(f), vivo("ruleta-orejea", `${tela(hoja([[-18, 6], [-16, -9], [1, -15], [20, -12], [36, 3], [45, 26], [43, 46], [32, 56], [21, 47], [17, 30], [9, 13]]), MANCHA, M2, { giro: s * 35, ancho: 2.4, dentro: hoja([[-13.4, 2.6], [-11.6, -6], [2, -10.6], [18, -7.8], [32, 6], [40.4, 27], [38.6, 43.4], [31.6, 50.8], [25, 44], [21.4, 28], [12.4, 9]]), clara: "#f4cfa0" })}<path d="${hoja([[20, 8], [29, 18], [33.4, 32], [30.4, 42], [27.6, 35], [25, 21]])}" fill="#8f4f22"/>`, 4.6, antes));
    };
    const manchas = [[-12, 14], [66, 104], [252, 274]].map(([a, b]) => `<g stroke-linecap="round">${linea(arco(a, b, 91.8), MANCHA, 11.4)}</g>`).join("") + [[119, 2.2], [124.6, 1.5], [240, 2], [284, 1.6], [289, 2.4]].map(([g, r]) => { const [x, y] = enAngulo(g, 92.6); return `<circle cx="${f(x)}" cy="${f(y)}" r="${r}" fill="${MANCHA}"/>`; }).join("");
    const collar = `${linea(arco(137, 226, 91.8), ROJO2, 15.4)}${linea(arco(137.8, 225.2, 91.8), ROJO, 11.8)}${torcido(arco(137.8, 225.2, 91.8), 11.8, 0.26)}<path d="${arco(139, 224, 95.6)}${arco(139, 224, 88.2)}" stroke="#ffd0c8" ${PUNTADAS}/>`;
    const chapa = enXY(0, 94, vivo("ruleta-menea", `<circle r="3.2" fill="#ffe08a" stroke="#7a5408" stroke-width="1.4"/><circle cy="7.6" r="8.6" fill="#ffc93a" stroke="#7a5408" stroke-width="2"/><circle cy="7.6" r="7.6" fill="${hilo(30)}"/><path transform="translate(0 7.6)" d="M-2.6 -1.2H2.6C2.2 -3.6 5.2 -4 5.4 -1.8C7 -1.4 7 1.4 5.4 1.8C5.2 4 2.2 3.6 2.6 1.2H-2.6C-2.2 3.6 -5.2 4 -5.4 1.8C-7 1.4 -7 -1.4 -5.4 -1.8C-5.2 -4 -2.2 -3.6 -2.6 -1.2Z" fill="#fffaf0" stroke="#7a5408" stroke-width="0.9"/>`, 1.2));
    // La pelota de tenis, que bota
    const pelota = enXY(...enAngulo(223, 112.6).map(f), vivo("ruleta-bota", `<circle r="11" fill="#cfe84a" stroke="#5a7410" stroke-width="2.2"/><circle r="10" fill="${hilo(45)}"/><path d="M-9.6 -4.6C-3.6 -4 -1 2 -3.8 9.4M9.6 4.6C3.6 4 1 -2 3.8 -9.4" fill="none" stroke="#5a7410" stroke-width="3.2"/><path d="M-9.6 -4.6C-3.6 -4 -1 2 -3.8 9.4M9.6 4.6C3.6 4 1 -2 3.8 -9.4" fill="none" stroke="#ffffff" stroke-width="1.7"/>`, 1.9));
    return `${rabo([[129, 92], [130, 106], [128, 117], [122, 121], [116, 117]], 3, 17.5, MANCHA, M2, 0.9)}${pelaje}${manchas}${saten(91.8, 11.4, "#c9a070", 0.34)}${cosido(89, "#c9a070")}${collar}${borde(85.8, N, "#ffe8c8")}${chapa}${pelota}${pata(159, 0)}${pata(203, 0.85)}${oreja(-1, 0)}${oreja(1, 2.1)}${defsHilo()}`;
  }
  if (forma === "llamas") {
    // Fuego (2026-12-17, pedido: más como el marco Hoguera, generar-marcos.mjs; antes, como Llamarada): llamas redondas con la
    // lengua torcida (las grandes, con otra lengüecita a un lado), el corazón amarillo y, entre ellas, otras rojas que asoman por
    // detrás; el aro, liso, con su costura, y chispas
    const azar = azarFijo(6.1);
    const enRad = (g) => (g * Math.PI) / 180;
    const tope = (g) => 111 / Math.max(Math.abs(Math.sin(enRad(g))), Math.abs(Math.cos(enRad(g)))) - 89;
    // Una llama de alto a y medio ancho w; m: lo que se mete hacia dentro (la costura)
    const llama = (a, w, doble, m = 0) => {
      const q = (x, y) => [x * (w - m), -y * (a - m * 1.6) + (y > 0 ? -m * 0.2 : 0)];
      const izquierda = doble
        ? curva([[-0.8 * w + m, 3], q(-1.12, 0.14), q(-1.16, 0.36), q(-1.46, 0.7)]) + curva([q(-1.46, 0.7), q(-0.9, 0.52), q(-0.62, 0.5), q(-0.4, 0.74), q(0.62, 1.04)]).replace(/^M[^C]+/, "")
        : curva([[-0.8 * w + m, 3], q(-1.12, 0.17), q(-1.02, 0.42), q(-0.5, 0.68), q(0.62, 1.04)]);
      return izquierda + curva([q(0.62, 1.04), q(0.46, 0.8), q(0.74, 0.6), q(1.1, 0.4), q(1.08, 0.16), [0.8 * w - m, 3]]).replace(/^M[^C]+/, "");
    };
    const pon = (g, dibujo, i, cada, semilla) => enAro(g, 89, i % cada ? dibujo : vivo("ruleta-lengua", dibujo, 1 + azar(i + semilla) * 0.6, azar(i + semilla + 8) * 2));
    const detras = Array.from({ length: 24 }, (_, i) => {
      const g = i * 15 + 1 + 2 * (azar(i) - 0.5);
      const a = Math.min(tope(g), 18 + 7 * azar(i + 30));
      return pon(g, `<path d="${llama(a, 6.2)}" fill="#d8431c" stroke="#7a1c08" stroke-width="1.9" stroke-linejoin="round"/><path d="${llama(a, 6.2)}" fill="${hilo(0)}"/><path d="${llama(a * 0.6, 3.3)}" fill="#f06a24"/>`, i, 4, 3);
    }).join("");
    const delante = Array.from({ length: 24 }, (_, i) => {
      const g = i * 15 + 7.5;
      const grande = [1, 0, 1, 0, 0, 1, 0][i % 7];
      const a = Math.min(tope(g), (grande ? 25 : 19) + 5 * azar(i + 12));
      const w = a * 0.24 + (grande ? 2.8 : 2.2);
      return pon(g, `<path d="${llama(a, w, grande)}" fill="#ff7a24" stroke="#8f2608" stroke-width="2" stroke-linejoin="round"/><path d="${llama(a, w, grande)}" fill="${hilo(0)}"/><path d="${llama(a * 0.68, w * 0.6)}" fill="#ffb42e"/><path d="${llama(a * 0.42, w * 0.35)}" fill="#fff0a0"/><path d="${llama(a, w, grande, 1.9)}" stroke="#fff0d8" ${PUNTADAS}/>`, i, 2, 50);
    }).join("");
    const chispas = [[15, 113, 2.4], [40, 121, 3], [61, 117, 2.4], [104, 113, 2.4], [131, 124, 3], [166, 113, 2.4], [197, 112, 2.8], [219, 122, 2.4], [256, 113, 2.4], [303, 119, 3], [326, 122, 2.4]]
      .map(([g, r, t], k) => enXY(...enAngulo(g, r).map(f), vivo("ruleta-brasa", `<path d="M0 ${-t}L${f(t * 0.58)} 0L0 ${t}L${f(-t * 0.58)} 0Z" fill="#ffd65a" stroke="#c2540c" stroke-width="1" stroke-linejoin="round"/>`, 2.2 + (k % 3) * 0.5, k * 0.47))).join("");
    return `${detras}${delante}<circle r="89.6" fill="none" stroke="#8a3410" stroke-width="11"/><circle r="89.8" fill="none" stroke="#ee8130" stroke-width="7.6"/>${saten(89.8, 7.6)}<circle r="87.4" fill="none" stroke="#ffc24a" stroke-width="2"/>${cosido(92, "#fff0d8")}
      ${borde(85.6, "#8a3410", "#ffd27a")}${chispas}${defsHilo()}`;
  }
  if (forma === "enredadera") {
    // Enredadera (rehecha 2026-12-17: antes, un tronco liso con una liana): tres ramas trenzadas, con sus hojas y unos hibiscos
    // de distintos tamaños, sin orden, y lianas que cuelgan. Nada más (pedido: ni bichos ni cosas en las esquinas)
    const N = "#12300f";
    const azar = azarFijo(5.3);
    const VERDES = [["#4fae3c", "#1c4f14"], ["#8acb42", "#39610f"], ["#2f8a48", "#0d3f20"], ["#b4dc58", "#54720f"], ["#3c9c5c", "#114a28"]];
    const HOJAS = [
      ["M0 0C4.4 -2.4 5 -7.4 0 -13C-5 -7.4 -4.4 -2.4 0 0Z", "M0 1.4V-10M0 -4L2.4 -6M0 -4L-2.4 -6"],
      ["M0 0C-2.4 -0.4 -6 0.4 -6.6 -2.4C-7.4 -5 -5.4 -6 -4.6 -6.4C-5.4 -9 -2.4 -9.4 0 -12.6C2.4 -9.4 5.4 -9 4.6 -6.4C5.4 -6 7.4 -5 6.6 -2.4C6 0.4 2.4 -0.4 0 0Z", "M0 1.4V-9.4M0 -2L4.2 -3.6M0 -2L-4.2 -3.6"],
    ];
    const COSER = `fill="none" stroke-width="0.9" stroke-dasharray="1.7 1.5"`;
    const hoja = (clase, [color, borde], e) => `<g transform="scale(${f(e)})" stroke="${borde}"><path d="${HOJAS[clase][0]}" fill="${color}" stroke-width="${f(1 / e)}"/><path d="${HOJAS[clase][0]}" fill="${hilo(60)}" stroke="none"/><path d="${HOJAS[clase][1]}" ${COSER} stroke="${mezclar(color, "#ffffff", 0.62)}"/></g>`;
    const follaje = Array.from({ length: 44 }, (_, i) => {
      const g = (i * 360) / 44 + (azar(i) - 0.5) * 6;
      const fuera = i % 2;
      const dibujo = hoja(azar(i * 3) > 0.5 ? 1 : 0, VERDES[Math.floor(azar(i * 5) * 4.99)], 0.7 + 0.42 * azar(i + 9));
      const [x, y] = enAngulo(g, fuera ? 94.6 : 89.4);
      return `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(g + (fuera ? 52 : 112) * (azar(i + 33) > 0.5 ? 1 : -1) + (azar(i + 70) - 0.5) * 30)})">${i % 5 ? dibujo : vivo("ruleta-mece", dibujo, 2.6 + azar(i) * 1.6, azar(i + 5) * 4)}</g>`;
    }).join("");
    const trenza = [0, 1, 2].map((k) => `M${Array.from({ length: 72 }, (_, i) => p(i * 5, 92.6 + 3 * Math.sin((i * Math.PI) / 4 + (k * 2 * Math.PI) / 3))).join("L")}Z`);
    const hibisco = ([color, oscuro, claro]) => `${[0, 72, 144, 216, 288].map((g) => `<path transform="rotate(${g})" d="M0 0C-6.6 -2 -8 -9.6 -3.6 -12.4C-2.4 -13.2 -1 -11.8 0 -12.4C1 -11.8 2.4 -13.2 3.6 -12.4C8 -9.6 6.6 -2 0 0Z" fill="${color}" stroke="${oscuro}" stroke-width="1.1"/><path transform="rotate(${g})" d="M0 -3.4V-10M-1.6 -4L-3.6 -9M1.6 -4L3.6 -9" stroke="${claro}" ${COSER}/>`).join("")}<circle r="3.2" fill="${oscuro}"/><path d="M0 0L5.6 -6.4" stroke="#fff0a0" stroke-width="2"/><circle cx="5.8" cy="-6.6" r="1.6" fill="#ffd23a"/>`;
    const [ROSA, CORAL, CREMA] = [["#ff7ab0", "#8a1a50", "#ffd0e2"], ["#ff8a52", "#8a2c08", "#ffe0b0"], ["#fff0c8", "#a8843a", "#ffc27a"]];
    const flores = [[33, 95, 0.78, ROSA], [43.5, 90.6, 0.5, CREMA], [101, 94, 0.56, CORAL], [163, 92, 0.6, CREMA], [172.6, 96, 0.84, ROSA], [228, 93, 0.52, CORAL], [287, 95, 0.72, CORAL], [297, 90.4, 0.48, ROSA], [344, 93, 0.54, CREMA]]
      .map(([g, r, e, color], k) => enXY(...enAngulo(g, r).map(f), k % 2 ? hibisco(color) : vivo("ruleta-florece", hibisco(color), 4, k * 0.7), e, k * 37)).join("");
    const colgantes = [[76, 15], [119, 24], [131, 14], [207, 12], [243, 27], [262, 16]].map(([grados, largo], k) => {
      const tallo = `M0 0C2.5 ${f(largo * 0.3)} -2.5 ${f(largo * 0.65)} 0 ${largo}`;
      const lado = Array.from({ length: Math.floor(largo / 6) }, (_, i) => `<g transform="translate(0 ${4 + i * 6}) rotate(${i % 2 ? 118 : -118})">${hoja(1, VERDES[(i + k) % 5], 0.56)}</g>`).join("");
      return enXY(...enAngulo(grados, 96.4).map(f), vivo("ruleta-cuelga", `<path d="${tallo}" fill="none" stroke="${N}" stroke-width="2.6"/><path d="${tallo}" fill="none" stroke="#5aa83a" stroke-width="1.3"/>${lado}<g transform="translate(0 ${largo}) rotate(180)">${hoja(0, VERDES[1], 0.54)}</g>`, 3.2, k * 0.8));
    }).join("");
    return `<g stroke-linejoin="round" stroke-linecap="round">${colgantes}<circle r="92.6" fill="none" stroke="${N}" stroke-width="13.4"/><circle r="92.6" fill="none" stroke="#3a2a18" stroke-width="10.8"/>${saten(92.6, 10.8, "#c9a070", 0.3)}
      ${trenza.map((d, k) => `<path d="${d}" fill="none" stroke="${N}" stroke-width="4"/><path d="${d}" fill="none" stroke="${["#4a8a34", "#8a6238", "#6aa844"][k]}" stroke-width="2.4"/><g stroke-linecap="butt">${torcido(d, 2.4, 0.4)}</g>`).join("")}${follaje}${flores}${canto(85.8, 2, N)}</g>${defsHilo()}`;
  }
  if (forma === "rayos") {
    // Un cable amarillo alrededor y rayos que se le enroscan, en espiral, por delante y por detrás (lo de detrás
    // lo tapa el cable: solo asoma por fuera y por dentro), con el trazo roto y alguna rama.
    // 2026-12-10 (pedido): rayos por todo el cable a la vez y sin girar (antes, cuatro tandas que daban vueltas).
    // Doce rayos que se solapan un poco, cada uno quieto en su sitio y chisporroteando: tiene tres formas que se
    // turnan fundiéndose una en otra, cada rayo a su ritmo (.ruleta-chisporrotea; suave, sin saltos)
    const R = 92.7;                  // el medio del cable
    const ANCHO = 6.2;               // su grosor
    const VUELTA = 5.6;              // lo que se separan del medio los rayos al dar la vuelta
    const RAYOS = 12;
    const FORMAS = 3;
    const azar = (n) => {
      const x = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
      return x - Math.floor(x);
    };
    // Un rayo (k) en una de sus formas (v): { detras: [[puntos]], delante: [[puntos]] }
    const rayo = (k, v) => {
      const detras = [];
      const delante = [];
      const semilla = k * 7.31 + v * 31.7;
      const desde = k * (360 / RAYOS) - 7 + 8 * azar(semilla + 1);
      const largo = 40 + 9 * azar(semilla + 4);
      const paso = 360 / (15 + 6 * azar(semilla + 2));   // de fase, por grado de aro
      const fase0 = 360 * azar(semilla + 3);
      const n = Math.round(largo / 1.5);
      let tramo = [];
      let antes = null;
      for (let i = 0; i <= n; i++) {
        const grados = desde + (i * largo) / n;
        const fase = ((fase0 + (grados - desde) * paso) * Math.PI) / 180;
        // En las puntas, la espiral se cierra sobre el cable
        const abre = Math.max(0, Math.sin((Math.PI * i) / n)) ** 0.4;
        const radio = R + VUELTA * abre * Math.sin(fase) + (azar(semilla + 10 + i) - 0.5) * 2.2;
        const punto = p(grados, radio);
        const va = Math.cos(fase) > 0;
        if (antes !== null && va !== antes) {
          tramo.push(punto);
          (antes ? delante : detras).push(tramo);
          tramo = [];
        }
        tramo.push(punto);
        antes = va;
        // Una rama corta hacia fuera o hacia dentro, desde algún punto de delante
        if (va && i > 2 && i < n - 2 && azar(semilla + 50 + i) > 0.9) {
          const hacia = azar(semilla + 60 + i) > 0.5 ? 1 : -1;
          delante.push([0, 1, 2, 3].map((j) => p(grados + (j ? (azar(semilla + 70 + i + j) - 0.3) * 4 * j : 0), Math.min(99.4, Math.max(86, radio + hacia * j * 1.8)))));
        }
      }
      if (tramo.length > 1) (antes ? delante : detras).push(tramo);
      return { detras, delante };
    };
    const linea = (puntos, color, grosor, opacidad = 1) =>
      `<polyline points="${puntos.join(" ")}" fill="none" stroke="${color}" stroke-width="${grosor}" stroke-linejoin="round" stroke-linecap="round"${opacidad < 1 ? ` opacity="${opacidad}"` : ""}/>`;
    const pintaDetras = (tramos) => tramos.map((t) => linea(t, "#2a6aa8", 2.4, 0.9) + linea(t, "#a8e4ff", 1)).join("");
    const pintaDelante = (tramos) => tramos.map((t) => linea(t, "#2f8fe0", 3, 0.95) + linea(t, "#eafaff", 1.3)).join("");
    const formas = Array.from({ length: RAYOS }, (_, k) => Array.from({ length: FORMAS }, (_, v) => rayo(k, v)));
    // Lo de detrás o lo de delante de todos los rayos, cada uno con sus formas turnándose (lo de detrás y lo de
    // delante de un mismo rayo, al mismo ritmo). Quieta (o con «menos movimiento»), solo la primera forma
    const capa = (lado, pinta) => formas.map((cada, k) => {
      if (quieto) return pinta(cada[0][lado]);
      const dura = 0.6 + 0.4 * azar(k * 9.1);
      return cada.map((una, v) => `<g class="ruleta-chisporrotea${v ? "" : " primera"}" style="animation-duration: ${f(dura)}s; animation-delay: ${f(-(v * dura) / FORMAS)}s">${pinta(una[lado])}</g>`).join("");
    }).join("");
    return `<circle r="99" fill="${aro}"/>${saten(92.6, 12.6, "#8fa0d8", 0.24)}${canto(98.4, 1.8, "#a8860a")}
      ${capa("detras", pintaDetras)}
      <circle r="${R}" fill="none" stroke="#ffd60a" stroke-width="${ANCHO}"/>
      ${saten(R, ANCHO, "#ffffff", 0.45)}${cosido(R, "#a87c00")}
      <circle r="${f(R - ANCHO / 2)}" fill="none" stroke="#6a5200" stroke-width="1.2"/>
      <circle r="${f(R + ANCHO / 2)}" fill="none" stroke="#6a5200" stroke-width="1.2"/>
      ${capa("delante", pintaDelante)}${borde(86.4, "#0c0d16")}${defsHilo()}`;
  }
  if (forma === "olas") {
    // Océano (2026-12-17, con más mar): las olas de siempre, ahora con su cresta que se enrosca y su espuma, cada una de un tamaño,
    // en dos mares que van a su aire, cada uno a un lado; y burbujas. Nada más (pedido: solo agua)
    const N = "#04212f";
    // n olas desiguales alrededor (las más anchas, más altas). lado -1: rompen hacia el otro lado
    const mar = (n, semilla, bajas, altas, lado) => {
      const azar = azarFijo(semilla);
      const anchos = Array.from({ length: n }, (_, i) => 0.6 + 0.8 * azar(i));
      const todo = anchos.reduce((a, b) => a + b, 0);
      let g = 0;
      return anchos.map((a) => {
        const w = (a * 360) / todo;
        const ola = { g: lado * g, w: lado * w, h: bajas + ((altas - bajas) * (a - 0.6)) / 0.8 };
        g += w;
        return ola;
      });
    };
    const en = (o, r) => (a, b) => p(o.g + a * o.w, r + b * o.h);
    const agua = (olas, r) => `M${p(0, r)}${olas.map((o) => { const q = en(o, r); return `C${q(0.35, 0.12)} ${q(0.46, 1.02)} ${q(0.76, 1)}C${q(1, 0.98)} ${q(1.08, 0.5)} ${q(0.97, 0.34)}C${q(0.95, 0.64)} ${q(0.82, 0.62)} ${q(0.79, 0.38)}C${q(0.77, 0.1)} ${q(0.9, 0)} ${q(1, 0)}`; }).join("")}Z`;
    const cresta = (olas, r) => olas.map((o) => { const q = en(o, r); return `M${q(0.2, 0.2)}C${q(0.38, 0.5)} ${q(0.5, 1.02)} ${q(0.76, 1)}C${q(1, 0.98)} ${q(1.08, 0.5)} ${q(0.97, 0.34)}`; }).join("");
    const cuerpo = (olas, r) => olas.map((o) => { const q = en(o, r); return `M${q(0.34, 0.1)}C${q(0.5, 0.3)} ${q(0.56, 0.74)} ${q(0.74, 0.72)}`; }).join("");
    const gotas = (olas, r) => olas.map((o) => [[1.02, 0.2, 0.9], [0.9, 0.16, 0.6], ...(o.h > 9 ? [[1.06, 1, 0.9], [0.94, 1.2, 0.6]] : [])].map(([a, b, t]) => { const [x, y] = en(o, r)(a, b).split(" "); return `<circle cx="${x}" cy="${y}" r="${t}"/>`; }).join("")).join("");
    const gira = (dibujo, s, reves) => (quieto ? dibujo : `<g class="ruleta-viento" style="animation-duration: ${s}s${reves ? "; animation-direction: reverse" : ""}">${dibujo}</g>`);
    const fondo = mar(17, 3.7, 8, 15, -1);
    const frente = mar(21, 8.2, 6.6, 12.6, 1);
    const reflejos = Array.from({ length: 20 }, (_, i) => { const g = i * 18 + 6 * (i % 3); const r = 88.4 + (i % 4) * 1.1; return `M${p(g, r)}Q${p(g + 1.6, r + 0.9)} ${p(g + 3.2, r)}T${p(g + 6.4, r)}`; }).join("");
    const burbujas = [[19, 92], [71, 94], [84, 91], [139, 93.6], [197, 92], [251, 94], [263, 91.4], [318, 93]].map(([g, r], k) => enXY(...enAngulo(g, r).map(f), vivo("ruleta-burbuja", `<circle r="${[1.9, 1.3, 2.2, 1.5][k % 4]}" fill="#bff6f0" fill-opacity="0.35" stroke="#e4fffb" stroke-width="0.7"/><circle cx="-0.5" cy="-0.6" r="0.4" fill="#ffffff"/>`, 3, k * 0.45))).join("");
    const [mar1, mar2] = [agua(fondo, 91), agua(frente, 90)];
    return `${gira(`${tela(mar1, "#0d5c8c", N, { giro: 30, ancho: 1.6 })}<path d="${cresta(fondo, 90.6)}" stroke="#7fdcee" ${PUNTADAS}/>`, 150, true)}
      ${gira(`${tela(mar2, "#1fa0c0", N, { giro: -30, ancho: 1.4 })}<path d="${cuerpo(frente, 90)}" stroke="#bff6f0" ${PUNTADAS}/><path d="${cresta(frente, 89.6)}" fill="none" stroke="#f2fffc" stroke-width="2.2" stroke-linecap="round"/><path d="${cresta(frente, 89.6)}" stroke="#7fc8d4" ${PUNTADAS}/><g fill="#f2fffc">${gotas(frente, 90)}</g>`, 110)}
      <circle r="90" fill="none" stroke="#1480a8" stroke-width="5"/><circle r="89" fill="none" stroke="#0f6590" stroke-width="5"/><circle r="87.6" fill="none" stroke="#0b4c74" stroke-width="3.4"/>${saten(89.4, 6.4, "#bff6f0", 0.3)}<path d="${reflejos}" stroke="#9feef0" ${PUNTADAS}/>
      ${burbujas}${borde(86.2, N)}${defsHilo()}`;
  }
  if (forma === "caramelo") {
    // Bastón de caramelo (rehecha 2026-12-17: antes, rayas planas y quietas): el bastón, con sus rayas rojas, que van girando
    // despacio, y, detrás, unos caramelos de menta de distintos tamaños, sin orden. Bordado: cada raya roja, de satén y cosida por
    // el medio; entre ellas, una hilera de puntadas rosas; el canto, de hilo granate
    const [R, B, M, H] = [filo, "#8a1220", "#5fd0a4", "#fff6f2"];
    const curva = (g, dentro = 86.5, fuera = 99) => `M${p(g, fuera)}Q${p(g + 1, 93)} ${p(g + 9, dentro)}`;
    const raya = (g, ancho) => `<path d="${curva(g)}L${p(g + 9 + ancho, 86.5)}Q${p(g + 1 + ancho, 93)} ${p(g + ancho, 99)}Z" fill="${R}" stroke="#a8182c" stroke-width="0.7" stroke-linejoin="round"/>`;
    const rayas = `${Array.from({ length: 24 }, (_, i) => raya(i * 15, 6.8)).join("")}${saten(92.7, 12)}
      <path d="${Array.from({ length: 24 }, (_, i) => curva(i * 15 + 3.4, 88.6, 96.8)).join("")}" stroke="#ffd9dc" ${PUNTADAS}/><path d="${Array.from({ length: 24 }, (_, i) => curva(i * 15 + 10.9, 88.4, 97)).join("")}" stroke="#f08a9c" ${PUNTADAS}/>`;
    // Un caramelo redondo: brazos curvos, uno de cada color, que giran; y su costura
    const menta = (g, radio, r, color, oscuro, vuelta) => {
      const giro = Array.from({ length: 8 }, (_, i) => { const a = i * 45; return `<path d="M0 0Q${p(a - 40, r * 0.62)} ${p(a, r)}A${r} ${r} 0 0 1 ${p(a + 45, r)}Q${p(a + 5, r * 0.62)} 0 0Z" fill="${i % 2 ? H : color}"/>`; }).join("");
      return enXY(...enAngulo(g, radio).map(f), `<circle r="${f(r + 1.3)}" fill="${oscuro}"/>${vivo("ruleta-viento", giro, vuelta)}<circle r="${r}" fill="${hilo(45, oscuro)}" opacity="0.6"/><circle r="${f(r * 0.74)}" stroke="${mezclar(oscuro, color, 0.45)}" ${PUNTADAS}/>`);
    };
    const ROSA = ["#ff7a94", "#8a1c38"], MENTA = [M, "#14604a"], ROJO = [R, B];
    const mentas = [[15, 101, 4.8, ROSA, 9], [27, 104, 9.4, ROJO, 16], [40.5, 102.4, 6, MENTA, 11], [98, 100, 6.2, ROSA, 12], [163, 100.6, 4.8, ROJO, 10], [226, 102.4, 5, ROJO, 10], [240, 103.4, 10, MENTA, 18], [256, 100.8, 5.4, ROSA, 13], [336, 101.6, 5.4, MENTA, 9]]
      .map(([g, radio, r, color, s]) => menta(g, radio, r, ...color, s)).join("");
    return `${mentas}<circle r="99" fill="${H}"/>${quieto ? rayas : `<g class="ruleta-rayas" style="animation-duration: 7s">${rayas}</g>`}
      ${canto(98.6, 2.4, B)}${canto(86.6, 2.2, B)}${defsHilo()}`;
  }
  if (forma === "timon") {
    // Timón pirata (2026-12-17, en lugar de Tesoro real): un timón de barco, con sus ocho cabillas torneadas, las duelas y las
    // bandas de latón, un cabo enrollado y un kraken que lo agarra con tres tentáculos, cada uno de su tamaño: el grande se
    // enrosca por el aro, unas veces por delante y otras por detrás
    const N = "#3a1c0c";
    const [M1, M2, M3] = ["#b8713a", "#9c5a2a", "#d08a4c"];
    const [LATON, LATON2] = ["#f2c04a", "#7a4a08"];
    const cabilla = (g) => enAro(g, 92, `${tela("M-4.6 0L-3.6 -8C-3.4 -9.4 -5 -10 -5 -12C-6 -16.4 -5.4 -20.6 -3.6 -23.2C-2 -25.6 2 -25.6 3.6 -23.2C5.4 -20.6 6 -16.4 5 -12C5 -10 3.4 -9.4 3.6 -8L4.6 0Z", M1, N, { giro: 0, ancho: 2.1, tono: "#ffe0b0" })}<path d="M0 -12.6V-21.6" stroke="#ffe0b0" ${PUNTADAS}/><path d="M-5.2 -11.4H5.2" stroke="${LATON2}" stroke-width="4" stroke-linecap="round"/><path d="M-5 -11.4H5" stroke="${LATON}" stroke-width="1.9" stroke-linecap="round"/>`);
    const CABILLAS = Array.from({ length: 8 }, (_, i) => i * 45 + 22.5);
    const arcoDe = (a, b, r) => `M${p(a, r)}A${r} ${r} 0 0 1 ${p(b, r)}`;
    // Las duelas, con su veta cosida, y el refuerzo de latón donde entra cada cabilla
    const duelas = CABILLAS.map((g, i) => `<path d="${arcoDe(g, g + 45, 91.8)}" fill="none" stroke="${[M1, M3, M2][i % 3]}" stroke-width="11"/><path d="${arcoDe(g + 8, g + 37, 94)}${arcoDe(g + 11, g + 30, 90.6)}" stroke="${["#f0c08a", "#ffe0b0", "#d89a5c"][i % 3]}" ${PUNTADAS}/>`).join("");
    const refuerzos = CABILLAS.map((g) => enAro(g, 91.8, `<path d="M-6.4 -7H6.4V6H-6.4Z" fill="${LATON}" stroke="${LATON2}" stroke-width="1.8" stroke-linejoin="round"/><path d="M-6.4 -7H6.4V6H-6.4Z" fill="${hilo(45)}"/><circle cx="-3.4" r="1.2" cy="-0.4" fill="${LATON2}"/><circle cx="3.4" cy="-0.4" r="1.2" fill="${LATON2}"/>`)).join("");
    // El cabo: unas vueltas alrededor del aro y la punta, que cuelga
    const vueltas = (g, n) => Array.from({ length: n }, (_, i) => enAro(g + (i - (n - 1) / 2) * 3.3, 91.8, `<path d="M-1.6 7.4C-3.4 3 3.4 -3 1.6 -8.4" fill="none" stroke="#6a4a1c" stroke-width="6" stroke-linecap="round"/><path d="M-1.6 7.4C-3.4 3 3.4 -3 1.6 -8.4" fill="none" stroke="#ecd29a" stroke-width="3.6" stroke-linecap="round"/>${torcido("M-1.6 7.4C-3.4 3 3.4 -3 1.6 -8.4", 3.6, 0.55, "#a87c3a")}`)).join("");
    const soga = (d) => `<path d="${d}" fill="none" stroke="#6a4a1c" stroke-width="5.4" stroke-linecap="round"/><path d="${d}" fill="none" stroke="#ecd29a" stroke-width="3.2" stroke-linecap="round"/>${torcido(d, 3.2, 0.55, "#a87c3a")}`;
    const cabo = enXY(...enAngulo(50, 99).map(f), vivo("ruleta-cuelga", `${soga("M0 0C11 -6 20 4 15 12C11 18 3 14 7 8C11 3 20 10 18 22")}<path d="M16 21.4L20.4 22.4M17.4 22L15.6 28M18 22V29M18.8 22L21 27.6" stroke="#6a4a1c" stroke-width="1.8" stroke-linecap="round"/>`, 3.4)) + vueltas(45, 5);
    // Un tentáculo: por dónde va (centros), lo gordo que es al nacer y de qué lado lleva las ventosas; se pide a trozos (de un
    // punto a otro), para que unos vayan por delante del aro y otros por detrás: solo llevan borde a los lados
    const [T, TB, TC] = ["#b4508f", "#5a1048", "#ffc4e4"];
    const PASOS = 3;
    const tentaculo = (centros, gordo, s) => {
      const q = [];
      centros.slice(0, -1).forEach((b, i) => {
        const [a, c, d] = [centros[Math.max(0, i - 1)], centros[i + 1], centros[Math.min(centros.length - 1, i + 2)]];
        for (let k = 0; k < PASOS; k++) { const t = k / PASOS; q.push([0, 1].map((e) => 0.5 * (2 * b[e] + (c[e] - a[e]) * t + (2 * a[e] - 5 * b[e] + 4 * c[e] - d[e]) * t * t + (3 * b[e] - a[e] - 3 * c[e] + d[e]) * t * t * t))); }
      });
      q.push(centros[centros.length - 1]);
      const n = q.length - 1;
      const medio = (i) => gordo + (0.9 - gordo) * (i / n) ** 1.1;
      const al = (i, k) => {
        const [a, b] = [q[Math.max(0, i - 1)], q[Math.min(n, i + 1)]];
        const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        return [q[i][0] - ((b[1] - a[1]) / l) * k * medio(i), q[i][1] + ((b[0] - a[0]) / l) * k * medio(i)];
      };
      return (desde = 0, hasta = centros.length - 1) => {
        const todos = Array.from({ length: (hasta - desde) * PASOS + 1 }, (_, i) => desde * PASOS + i);
        const lado = (k) => todos.map((i) => al(i, k));
        const [uno, otro] = [curva(lado(1)), curva(lado(-1))];
        const d = `${uno}L${curva(lado(-1).reverse()).slice(1)}Z`;
        const ventosas = todos.filter((i) => i < n - 1).map((i) => { const [x, y] = al(i, 0.44 * s); const r = Math.max(0.6, medio(i) * 0.31); return `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="${TC}" stroke="${TB}" stroke-width="${f(Math.min(1, r * 0.5))}"/>`; }).join("");
        return `<path d="${d}" fill="${T}"/><path d="${d}" fill="${hilo(20)}"/><path d="${uno}${otro}" fill="none" stroke="${TB}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><path d="${curva(todos.filter((i) => i < n - 2).map((i) => al(i, -0.5 * s)))}" stroke="#ffd8ee" ${PUNTADAS}/>${ventosas}`;
      };
    };
    // Lo que termina enroscado: sigue por donde iba y da vueltas (s: hacia dónde), cada vez más cerrado
    const conRizo = (lista, R, vueltas, s) => {
      const q = lista.map(([g, r]) => enAngulo(g, r));
      const [a, b] = q.slice(-2);
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const c = [b[0] - (s * R * (b[1] - a[1])) / l, b[1] + (s * R * (b[0] - a[0])) / l];
      const pasos = Math.round(vueltas * 8);
      return [...q, ...Array.from({ length: pasos }, (_, i) => {
        const t = (s * (i + 1) * Math.PI) / 4;
        const k = 1 - (0.84 * (i + 1)) / pasos;
        const [x, y] = [(b[0] - c[0]) * k, (b[1] - c[1]) * k];
        return [c[0] + x * Math.cos(t) - y * Math.sin(t), c[1] + x * Math.sin(t) + y * Math.cos(t)];
      })];
    };
    const enrosca = (g0, g1, vueltas) => Array.from({ length: vueltas * 8 + 1 }, (_, i) => [g0 + ((g1 - g0) * i) / (vueltas * 8), 91.4 - 13.4 * Math.cos((i * Math.PI) / 4)]);
    const grande = tentaculo(conRizo([...enrosca(186, 292, 2), [297, 84], [302, 95], [307, 107], [312, 117]], 11, 1.5, 1), 8, 1);
    const suelto = (centros, gordo, s, segundos, antes) => {
      const [bx, by] = centros[0];
      return enXY(f(bx), f(by), vivo("ruleta-agarra", tentaculo(centros.map(([x, y]) => [x - bx, y - by]), gordo, s)(), segundos, antes));
    };
    const mediano = suelto(conRizo([[174, 74], [168, 86], [161, 98], [152, 108], [144, 116]], 10.5, 1.5, -1), 6.6, -1, 4.2, 1.4);
    const chico = suelto(conRizo([[104, 76], [100, 88], [95, 98], [90, 103.5]], 5.4, 1.3, -1), 4.6, -1, 3.6, 0.6);
    return `${CABILLAS.map(cabilla).join("")}${grande(4, 8)}${grande(12, 16)}<circle r="91.8" fill="none" stroke="${N}" stroke-width="14.6"/>${duelas}${saten(91.8, 11, "#ffe0b0", 0.2)}<circle r="97.6" fill="none" stroke="${LATON2}" stroke-width="3.6"/><circle r="97.6" fill="none" stroke="${LATON}" stroke-width="1.9"/>${refuerzos}${borde(85.8, LATON2, "#ffe9a8")}
      ${cabo}${grande(0, 4)}${grande(8, 12)}${grande(16)}${mediano}${chico}${defsHilo()}`;
  }
  if (forma === "espectral") {
    // Niebla que se arrastra alrededor (dos capas de jirones, morada y verde, que dan la vuelta despacio, cada una
    // a un lado: .ruleta-niebla) y, entre la niebla, ocho pares de ojos que se abren, parpadean y se apagan, cada
    // uno a su tiempo (.ruleta-ojos). Todo dentro del aro: los jirones, hasta 98,5
    const azar = (n) => {
      const x = Math.sin(n * 91.345 + 12.1) * 24634.6345;
      return x - Math.floor(x);
    };
    const jirones = (n, color, opacidad, semilla) => Array.from({ length: n }, (_, i) => {
      const radio = 93 + 2.2 * azar(semilla + i);
      const tam = 3.2 + 2.2 * azar(semilla + i + 0.5);
      const [x, y] = enAngulo((i * 360) / n + 8 * azar(semilla + i + 0.3), radio);
      return `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(Math.min(tam * 1.5, 98.5 - radio + 2))}" ry="${f(Math.min(tam, 98.5 - radio))}" transform="rotate(${f((i * 360) / n)} ${f(x)} ${f(y)})" fill="${color}" fill-opacity="${opacidad}" stroke="${color}" stroke-opacity="${f(opacidad * 2.2)}" stroke-width="0.8" stroke-dasharray="1.8 1.6" stroke-linecap="round"/>`;
    }).join("");
    const capa = (clase, dibujo) => (quieto ? dibujo : `<g class="ruleta-niebla ${clase}">${dibujo}</g>`);
    const ojo = (x) => `<path d="M${f(x - 1.5)} 0Q${f(x)} -1.35 ${f(x + 1.5)} 0Q${f(x)} 1.35 ${f(x - 1.5)} 0Z" fill="#e8ff7a"/>
      <ellipse cx="${f(x)}" rx="0.32" ry="0.9" fill="#1a0d2e"/>`;
    const ojos = Array.from({ length: 8 }, (_, k) => {
      const giro = k * 45;
      const [x, y] = enAngulo(giro, 93);
      const par = `${ojo(-2)}${ojo(2)}`;
      const anima = quieto ? par : `<g class="ruleta-ojos" style="animation-duration: ${f(5 + 3 * azar(k + 40))}s; animation-delay: ${f(-7 * azar(k + 20))}s">${par}</g>`;
      // los ojos, derechos aunque estén abajo (girados a lo largo del aro, pero nunca boca abajo)
      const derecho = giro > 90 && giro < 270 ? giro + 180 : giro;
      return `<g transform="translate(${f(x)} ${f(y)}) rotate(${derecho})">${anima}</g>`;
    }).join("");
    return `<circle r="99" fill="${aro}"/>${saten(92.6, 12.8, "#a070e0", 0.3)}${canto(98.4, 2, "#4a2a78")}
      ${capa("", jirones(22, "#9a6ad8", 0.22, 1))}${capa("otra", jirones(16, "#5fff9a", 0.13, 7))}
      <g style="filter: drop-shadow(0 0 1.6px #c8ff5f)">${ojos}</g>
      ${cosido(88.8, "#3fbf78")}${borde(86.2, "#0c0618")}${defsHilo()}`;
  }
  if (forma === "sakura") {
    // Sakura (rehecha 2026-12-17, pedido: «se ha quedado anticuada»; antes, un aro marrón con una flor cada 45°): como su marco, un
    // aro rosa con dos ramas de cerezo que lo rodean, entran y salen y echan ramitas; las flores, con su muesca y sus estambres,
    // en racimos desiguales, con capullos y hojas tiernas; y los pétalos, que se sueltan
    const azar = azarFijo(4.7);
    const [N, MADERA] = ["#4a2e2a", "#9a6a58"];
    const enRad = (g) => (g * Math.PI) / 180;
    // Una rama que se va afinando: desde, hasta (grados), por dónde va (radio) y su grueso
    const radioDe = (g) => 95.4 + 3.4 * Math.sin(enRad(g * 5 + 40)) + 1.8 * Math.sin(enRad(g * 11));
    const rama = (a, b, grueso) => {
      const n = Math.round(Math.abs(b - a) / 4);
      const lado = (s) => Array.from({ length: n + 1 }, (_, i) => { const g = a + ((b - a) * i) / n; return enAngulo(g, radioDe(g) + s * (grueso * (1 - 0.72 * (i / n)) * (0.92 + 0.16 * azar(i)))); });
      return curva([...lado(1), ...lado(-1).reverse()], true);
    };
    const ramas = [[206, 418, 4.6], [196, 72, 4]].map(([a, b, grueso]) => {
      const centro = curva(Array.from({ length: 34 }, (_, i) => { const g = a + ((b - a) * (i + 0.6)) / 34.6; return enAngulo(g, radioDe(g)); }));
      return `${tela(rama(a, b, grueso), MADERA, N, { giro: 30, ancho: 1.9 })}<path d="${centro}" stroke="#d8a890" ${PUNTADAS}/>`;
    }).join("");
    const capullo = (giro = 0, e = 1) => `<g transform="rotate(${giro}) scale(${e})"><path d="M0 2.4V-1" stroke="#6a8a2c" stroke-width="2.2" stroke-linecap="round"/><path d="M0 0C-3.6 -1 -3.2 -5.8 0 -7.8C3.2 -5.8 3.6 -1 0 0Z" fill="#ff8fb3" stroke="#a83a64" stroke-width="1.3"/><path d="M0 -1V-6" stroke="#ffe0ea" ${PUNTADAS}/></g>`;
    const hojita = (giro, e = 1) => `<g transform="rotate(${giro}) scale(${e})">${tela("M0 0C4 -2 4.4 -7 0 -11.4C-4.4 -7 -4 -2 0 0Z", "#a8d86a", "#4a6a1c", { giro: 60, ancho: 1.2 })}<path d="M0 -1V-9" stroke="#f4ffd8" ${PUNTADAS}/></g>`;
    // Una ramita: nace en la rama, con un capullo en la punta y lo que lleve a media altura (capullo u hoja)
    const ramita = ([g, giro, largo, dobla, lleva], k) => enAro(g, radioDe(g), vivo("ruleta-cuelga", `<g transform="rotate(${giro})">${["4", "1.9"].map((ancho, n) => `<path d="M0 0Q${dobla} ${f(-largo * 0.5)} 0 ${-largo}" fill="none" stroke="${n ? MADERA : N}" stroke-width="${ancho}" stroke-linecap="round"/>`).join("")}<g transform="translate(${f(dobla * 0.5)} ${f(-largo * 0.5)})">${lleva > 0 ? hojita(58, 0.86) : lleva < 0 ? hojita(-58, 0.86) : capullo(dobla > 0 ? 48 : -48, 0.8)}</g><g transform="translate(0 ${-largo})">${capullo(-giro * 0.4)}</g></g>`, 3.2, k * 0.6));
    const ramitas = [[228, -40, 14, 3, 1], [254, 52, 9, -2, -1], [301, -4, 22, 4, 0], [317, 24, 22, -4, 1], [343, 50, 10, 2, -1], [24, 44, 12, -3, 1], [46, 8, 24, 4, 0], [97, -48, 10, -2, 1], [121, -18, 18, 4, -1], [152, 26, 17, 3, 0], [170, -52, 10, 2, 1]].map(ramita).join("");
    const hojas = [[235, 1, 200], [262, 1, 40], [287, 1, 210], [333, 1, 40], [10, 1, 40], [66, 1, 60], [84, 1, -50], [131, 1, 100], [160, -1, 210], [189, 1, 60], [209, 1, -60]]
      .map(([g, s, giro], k) => enAro(g, radioDe(g) + s * 2, k % 2 ? hojita(giro > 90 ? giro - 160 : giro, 0.8 + 0.2 * azar(k)) : vivo("ruleta-mece", hojita(giro > 90 ? giro - 160 : giro, 0.9), 3.4, k * 0.5))).join("");
    const ROSA = ["#ffb4cc", "#c2547a", "#e8608a"];
    const BLANCA = ["#fff0f5", "#cf7896", "#f08ab0"];
    const FUERTE = ["#ff8fb3", "#a83a64", "#d84a7c"];
    // Una flor: cinco pétalos con su muesca, los estambres (puntadas con su botón) y el centro
    const flor = (r, [petalo, oscuro, medio]) => {
      const giros = [0, 72, 144, 216, 288];
      const petalos = giros.map((g) => {
        const v = (x, y) => { const [a, b] = [Math.cos(enRad(g)), Math.sin(enRad(g))]; return `${((x * a - y * b) * r).toFixed(1)} ${((x * b + y * a) * r).toFixed(1)}`; };
        return `M0 0C${v(-0.5, -0.16)} ${v(-0.66, -0.72)} ${v(-0.28, -1)}L${v(0, -0.82)}L${v(0.28, -1)}C${v(0.66, -0.72)} ${v(0.5, -0.16)} 0 0Z`;
      }).join("");
      return `<path d="${petalos}" fill="${petalo}" stroke="${oscuro}" stroke-width="1.3" stroke-linejoin="round"/><path d="${petalos}" fill="${hilo(60, medio)}"/><path d="${giros.map((g) => `M${p(g + 36, r * 0.14)}L${p(g + 36, r * 0.5)}`).join("")}" stroke="${oscuro}" stroke-width="0.8"/>${giros.map((g) => `<circle cx="${f(enAngulo(g + 36, r * 0.56)[0])}" cy="${f(enAngulo(g + 36, r * 0.56)[1])}" r="${f(r * 0.08)}" fill="#ffd84a"/>`).join("")}<circle r="${f(r * 0.2)}" fill="${medio}" stroke="${oscuro}" stroke-width="0.9"/>`;
    };
    // Los racimos: uno grande arriba a la izquierda, otro a la derecha, otro abajo y flores sueltas
    const flores = [[282, 97, 7.4, BLANCA], [291, 102, 9.4, ROSA], [309, 110, 10.6, ROSA], [300, 97, 8.6, BLANCA], [313, 97, 7.6, FUERTE], [321, 103, 8.6, BLANCA], [332, 97, 7.2, ROSA],
      [352, 98, 6.6, FUERTE], [21, 99, 7.6, ROSA], [63, 99, 8.4, BLANCA], [72, 99, 6.6, ROSA], [41, 106, 8.8, FUERTE], [50, 98, 7, ROSA],
      [109, 99, 7, FUERTE], [127, 103, 9.2, BLANCA], [136, 110, 9.6, ROSA], [142, 97, 7.6, FUERTE], [176, 98, 7, BLANCA], [195, 95, 7.6, FUERTE],
      [204, 98, 8.6, ROSA], [214, 100, 7, BLANCA], [237, 100, 7.6, FUERTE], [246, 98, 8.2, ROSA], [267, 98, 6.6, ROSA]]
      .map(([g, r, t, tono], k) => enXY(...enAngulo(g, r).map(f), k % 3 ? flor(t, tono) : vivo("ruleta-florece-poco", flor(t, tono), 3.6, k * 0.5), 1, (k * 31) % 72)).join("");
    const sueltos = Array.from({ length: 12 }, (_, k) => {
      const g = k * 30 + 18 * azar(k + 3);
      const petalo = `<path d="M0 2.6C-2.6 1.4 -2.4 -2 -0.9 -2.8L0 -2L0.9 -2.8C2.4 -2 2.6 1.4 0 2.6Z" fill="${k % 3 ? "#ffb4cc" : "#fff0f5"}" stroke="#b03a68" stroke-width="0.9"/>`;
      return enXY(...enAngulo(g, 103 + 7 * azar(k + 20)).map(f), vivo("ruleta-revolotea", petalo, 1.8 + (k % 4) * 0.4, k * 0.43), 1, f(g * 2.3));
    }).join("");
    return `${ramitas}<circle r="91.6" fill="none" stroke="#c2547a" stroke-width="13.6"/><circle r="91.6" fill="none" stroke="#ffc4d8" stroke-width="10.2"/>${saten(91.6, 10.2, "#ffffff", 0.4)}${cosido(89, "#e8608a")}
      ${borde(85.8, "#a83a64", "#ffe4ec")}${hojas}${ramas}${flores}${quieto ? sueltos : `<g class="ruleta-viento">${sueltos}</g>`}${defsHilo()}`;
  }
  if (forma === "otono") {
    // Otoño (2026-12-17, en vez de Madera): el aro es una corona de hojas que cambian de color según dan la vuelta, del verde al
    // granate, sobre una rama trenzada. Nada más (pedido: sin ardilla, setas ni esquinas): por fuera asoman hojas más grandes, cada
    // una de su tamaño y sin orden. Algunas se mecen y otras, sueltas, se las lleva el viento alrededor (css/ruleta.css:
    // .ruleta-mece, .ruleta-viento y .ruleta-revolotea)
    const N = "#3a1c0c";
    const TONOS = [[0, "#f2a51e", "#8a4e08"], [60, "#f07a1c", "#8a3608"], [125, "#dc4424", "#741808"], [180, "#a82a30", "#4e0c14"], [235, "#d85a24", "#74240a"], [285, "#b8a832", "#5a4e0c"], [325, "#7f9a34", "#34480e"], [360, "#f2a51e", "#8a4e08"]];
    const tono = (g) => {
      const a = ((g % 360) + 360) % 360;
      const i = Math.max(0, TONOS.findIndex(([desde]) => desde > a) - 1);
      const k = (a - TONOS[i][0]) / (TONOS[i + 1][0] - TONOS[i][0]);
      return [mezclar(TONOS[i][1], TONOS[i + 1][1], k), mezclar(TONOS[i][2], TONOS[i + 1][2], k)];
    };
    const azar = (n) => { const x = Math.sin(n * 47.13 + 1.7) * 24634.63; return x - Math.floor(x); };
    // Las hojas, con el rabito en 0 y la punta hacia arriba: de arce, de roble y de haya
    const media = (puntos) => `M${[...puntos, ...puntos.slice(1, -1).reverse().map(([x, y]) => [-x, y])].map(([x, y]) => `${x} ${y}`).join("L")}Z`;
    const ARCE = media([[0, -1.6], [3.4, -0.6], [3, -2.2], [6.4, -3.8], [5.4, -4.8], [6.8, -7.4], [4.6, -6.9], [4, -8], [2.2, -5.8], [3, -9.4], [1.7, -8.9], [0, -12]]);
    const ROBLE = "M0 -0.8C2.4 -0.8 2.8 -2.4 2 -3.2C4.6 -3.2 4.8 -5.4 3 -6C5.2 -6.4 4.8 -8.8 2.8 -8.8C4 -10.6 1.8 -12.4 0 -12.2C-1.8 -12.4 -4 -10.6 -2.8 -8.8C-4.8 -8.8 -5.2 -6.4 -3 -6C-4.8 -5.4 -4.6 -3.2 -2 -3.2C-2.8 -2.4 -2.4 -0.8 0 -0.8Z";
    const HAYA = "M0 -0.4C4 -2 5 -6.6 0 -12C-5 -6.6 -4 -2 0 -0.4Z";
    const FORMAS = [[ARCE, "M0 1.6V-9.6M0 -3.6L4.6 -5.8M0 -3.6L-4.6 -5.8"], [ROBLE, "M0 1.6V-10.4M0 -4L2.6 -5M0 -4L-2.6 -5M0 -7L2.6 -8M0 -7L-2.6 -8"], [HAYA, "M0 1.6V-10M0 -4L2.4 -6M0 -4L-2.4 -6M0 -7L1.8 -8.8M0 -7L-1.8 -8.8"]];
    const hoja = (clase, [color, borde], e) => {
      const [contorno_, nervios] = FORMAS[clase];
      return `<g transform="scale(${f(e)})" stroke="${borde}"><path d="${contorno_}" fill="${color}" stroke-width="${f(1 / e)}"/><path d="${contorno_}" fill="${hilo(60)}" stroke="none"/><path d="${nervios}" fill="none" stroke="${mezclar(color, "#fff6d0", 0.66)}" stroke-width="0.8" stroke-dasharray="1.7 1.5"/></g>`;
    };
    const corona = (cuantas, radio, e, giro, desfase, meneo) => Array.from({ length: cuantas }, (_, i) => {
      const g = (i * 360) / cuantas + desfase + (azar(i + desfase) - 0.5) * 5;
      const [x, y] = enAngulo(g, radio);
      const dibujo = hoja(Math.floor(azar(i * 3 + desfase) * 2.99), tono(g + (azar(i + 40) - 0.5) * 44), e * (0.88 + 0.24 * azar(i + 9)));
      return `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(g + giro + (azar(i + 70) - 0.5) * 30)})">${!quieto && i % meneo === 0 ? `<g class="ruleta-mece" style="animation-duration: ${f(2.6 + azar(i) * 1.6)}s; animation-delay: ${f(-azar(i + 5) * 4)}s">${dibujo}</g>` : dibujo}</g>`;
    }).join("");
    // Las de fuera: más grandes a ratos (dos ondas que no casan, para que no se vea el truco)
    const fuera = Array.from({ length: 46 }, (_, i) => {
      const g = ((i + 0.7 * azar(i + 300)) * 360) / 46;
      const racha = 0.5 + (Math.sin(((5 * g + 70) * Math.PI) / 180) + Math.sin(((8 * g + 200) * Math.PI) / 180)) / 4;
      const [x, y] = enAngulo(g, 93);
      const dibujo = hoja(Math.floor(azar(i + 320) * 2.99), tono(g + (azar(i + 340) - 0.5) * 60), 0.86 + 0.34 * racha + 0.2 * azar(i + 360));
      return `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(g + (azar(i + 380) - 0.5) * 84)})">${i % 5 ? dibujo : vivo("ruleta-mece", dibujo, 2.8 + azar(i) * 1.6, azar(i + 5) * 4)}</g>`;
    }).join("");
    const sueltas = Array.from({ length: 9 }, (_, k) => {
      const g = k * 40 + azar(k) * 16;
      const [x, y] = enAngulo(g, 91 + 4 * azar(k + 3));
      const dibujo = hoja(k % 3, tono(g + 120 + k * 50), 0.52);
      return `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(g * 2.3)})">${quieto ? dibujo : `<g class="ruleta-revolotea" style="animation-duration: ${f(2 + (k % 4) * 0.45)}s; animation-delay: ${f(-k * 0.5)}s">${dibujo}</g>`}</g>`;
    }).join("");
    const trenza = [0, 1].map((k) => `M${Array.from({ length: 73 }, (_, i) => p(i * 5, 92.6 + 2.6 * Math.sin((i * Math.PI) / 3 + k * Math.PI))).join("L")}Z`);
    return `<g stroke-linejoin="round" stroke-linecap="round">${fuera}
      <circle r="92.6" fill="none" stroke="${N}" stroke-width="13.4"/><circle r="92.6" fill="none" stroke="#6a3d1c" stroke-width="10.8"/>${saten(92.6, 10.8, "#e0a868", 0.3)}${trenza.map((d, k) => `<path d="${d}" fill="none" stroke="${N}" stroke-width="4"/><path d="${d}" fill="none" stroke="${k ? "#a86a34" : "#8a5226"}" stroke-width="2.4"/><g stroke-linecap="butt">${torcido(d, 2.4, 0.4)}</g>`).join("")}
      ${corona(30, 88, 1.16, 66, 2, 5)}${corona(30, 92.6, 1.2, -64, 8, 4)}
      ${quieto ? sueltas : `<g class="ruleta-viento" style="animation-duration: 46s">${sueltas}</g>`}${canto(85.8, 2, N)}</g>${defsHilo()}`;
  }
  if (forma === "pixel") {
    // Retro (2026-12-16, rehecha): la pantalla de una consola portátil antigua. El aro es de píxeles de verdad (todo en la
    // misma rejilla de 4) y por la pantalla, dando la vuelta, corre una serpiente que se come los puntos (las bombillas);
    // por fuera, abajo, la cruceta y los dos botones. La serpiente es un solo trazo de puntadas (.ruleta-serpiente): avanza
    // de casilla en casilla, como en el juego
    const L = 4;
    const [NEGRO, OSCURO, MEDIO, PANTALLA, CLARA] = ["#0f2a0f", "#1d4a1d", "#4a7a2a", "#9bbc0f", "#c4d86a"];
    const capas = {};
    const casilla = (color, x, y) => { capas[color] = `${capas[color] || ""}M${x} ${y}h${L}v${L}h${-L}z`; };
    for (let y = -104; y < 104; y += L) {
      for (let x = -104; x < 104; x += L) {
        const d = Math.hypot(x + L / 2, y + L / 2);
        if (d < 84.6 || d > 100.4) continue;
        const luz = y + L / 2 < -(x + L / 2) * 0.4; // de dónde da la luz: arriba a la izquierda
        if (d > 96.6) casilla(d > 98.9 ? NEGRO : luz ? MEDIO : OSCURO, x, y);
        else if (d < 88.4) casilla(luz ? OSCURO : MEDIO, x, y);
        else casilla((x / L + y / L) % 2 ? PANTALLA : "#a6c61c", x, y);
      }
    }
    // El camino de la serpiente: de casilla en casilla, sin diagonales, por el centro de la pantalla
    const camino = [];
    for (let g = 0; g < 360; g += 0.5) {
      const [x, y] = enAngulo(g, 92.6).map((v) => Math.floor(v / L) * L + L / 2);
      const ultima = camino[camino.length - 1];
      if (ultima && ultima[0] === x && ultima[1] === y) continue;
      if (ultima && ultima[0] !== x && ultima[1] !== y) {
        const una = [x, ultima[1]], otra = [ultima[0], y];
        camino.push(Math.abs(Math.hypot(...una) - 92.6) < Math.abs(Math.hypot(...otra) - 92.6) ? una : otra);
      }
      camino.push([x, y]);
    }
    const n = camino.length;
    const d = `M${camino.map((punto) => punto.join(" ")).join("L")}Z`;
    // Dos serpientes, una enfrente de otra; delante, la cabeza, más clara, con su ojo
    const mitad = (n / 2) * L;
    const cuerpo = (largo, color, ancho, desfase) => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${ancho}" stroke-linejoin="miter" stroke-dasharray="${largo} ${mitad - largo}" stroke-dashoffset="${desfase}"${quieto ? "" : ` class="ruleta-serpiente" style="--desde: ${desfase}px; --hasta: ${desfase - mitad}px; animation-timing-function: steps(${n / 2})"`}/>`;
    const serpiente = `${cuerpo(13 * L, NEGRO, L, 0)}${cuerpo(2, CLARA, 2, -(12 * L + 1))}`;
    const dibujo = (filas, x0, y0, colores) => filas.map((fila, j) => [...fila].map((c, i) => (colores[c] ? `<rect x="${x0 + i * L}" y="${y0 + j * L}" width="${L}" height="${L}" fill="${colores[c]}"/>` : "")).join("")).join("");
    const cruceta = dibujo(["..nnn..", "..nan..", "nnnanbn", "naaaaan", "nnnannn", "..nan..", "..nnn.."], -100, 68, { n: NEGRO, a: "#5a6660", b: NEGRO });
    const boton = (x, y) => dibujo([".nnn.", "nrrRn", "nrrrn", "nrrrn", ".nnn."], x, y, { n: NEGRO, r: "#b03a5e", R: "#f2a0b8" });
    // Bordado a punto de cruz (2026-12-17): encima de todo, una equis de hilo en cada píxel
    const equis = `hilo-aro-${++hilosHechos}`;
    const aCuadros = (dibujo_) => [...dibujo_.matchAll(/x="(-?\d+)" y="(-?\d+)"/g)].map(([, x, y]) => `M${x} ${y}h${L}v${L}h${-L}z`).join("");
    const controles = `${cruceta}${boton(80, 60)}${boton(64, 80)}`;
    return `<defs><pattern id="${equis}" patternUnits="userSpaceOnUse" width="${L}" height="${L}"><path d="M0.7 0.7L3.3 3.3M3.3 0.7L0.7 3.3" fill="none" stroke="#f2ffb8" stroke-width="0.85" stroke-linecap="round" stroke-opacity="0.34"/></pattern></defs>
      <g shape-rendering="crispEdges">${controles}${Object.entries(capas).map(([color, trazo]) => `<path d="${trazo}" fill="${color}"/>`).join("")}${serpiente}</g><path d="${aCuadros(controles)}${Object.values(capas).join("")}" fill="url(#${equis})"/>`;
  }
  if (forma === "colmena") {
    // Colmena (2026-12-10, en vez de Engranajes, que se parecía mucho a Madera): el aro es un panal, dos filas de
    // celdas hexagonales (casi todas llenas de miel, alguna vacía, y algunas con su brillo), miel que gotea
    // (abajo) y abejas que revolotean alrededor de la ruleta (extrasDeDiseno; en la miniatura, posadas)
    const azar = (n) => {
      const x = Math.sin(n * 91.345 + 4.1) * 24634.6345;
      return x - Math.floor(x);
    };
    const N = 96;
    // Una celda con la punta hacia fuera: en el sitio (grados, radio), de lado «lado»
    const celda = (grados, radio, lado, i) => {
      const a = (grados * Math.PI) / 180;
      const [ux, uy] = [Math.sin(a), -Math.cos(a)];   // hacia fuera
      const [tx, ty] = [Math.cos(a), Math.sin(a)];    // a lo largo del aro
      const [cx, cy] = [ux * radio, uy * radio];
      const esquina = (g, s) => {
        const b = (g * Math.PI) / 180;
        const [x, y] = [Math.sin(b) * s, Math.cos(b) * s];
        return `${f(cx + x * tx + y * ux)} ${f(cy + x * ty + y * uy)}`;
      };
      const tirada = azar(i);
      const color = tirada < 0.1 ? "#a8681a" : tirada < 0.3 ? "#ffc94a" : tirada < 0.4 ? "#e08a12" : "#f5b324";
      const hueco = Array.from({ length: 6 }, (_, j) => esquina(j * 60, lado * 0.86)).join(" ");
      const brillo = tirada >= 0.1 && azar(i + 0.5) > 0.6
        ? `<polyline points="${esquina(-60, lado * 0.55)} ${esquina(-30, lado * 0.62)} ${esquina(0, lado * 0.55)}" fill="none" stroke="#fff6c8" stroke-width="0.8" stroke-linecap="round" stroke-dasharray="1.3 1.1"/>`
        : "";
      return `<polygon points="${hueco}" fill="${color}" stroke="#5a3410" stroke-width="0.7" stroke-linejoin="round"/>${brillo}`;
    };
    const panal = [
      ...Array.from({ length: N }, (_, i) => celda((i * 360) / N, 95.3, 3.6, i)),
      ...Array.from({ length: N }, (_, i) => celda(((i + 0.5) * 360) / N, 89.9, 3.4, i + 200))
    ].join("");
    // Una abeja de perfil, mirando hacia la derecha (hacia donde vuela: la vuelta va en el sentido del reloj)
    const ala = (x, giro) => `<ellipse cx="${x}" cy="-2.3" rx="1.5" ry="2.3" transform="rotate(${giro} ${x} -2.3)" fill="#ffffff" stroke="#7a8a9a" stroke-width="0.4"/>`;
    const alas = `${ala(-0.6, -18)}${ala(0.9, 14)}`;
    const abeja = `${alas}
      <path d="M-3.2 -0.4L-4.6 0.2L-3.2 0.8Z" fill="#2a1a0a"/>
      <ellipse rx="3.4" ry="2.4" fill="#ffd23f" stroke="#2a1a0a" stroke-width="0.6"/>
      <path d="M-0.7 -2.3V2.3M1.2 -2.15V2.15" stroke="#2a1a0a" stroke-width="1.1"/>
      <circle cx="3.5" cy="-0.3" r="1.6" fill="#2a1a0a"/><circle cx="4.1" cy="-0.8" r="0.45" fill="#ffffff"/>`;
    // En la miniatura (quieta), tres abejas posadas en el aro; en la de verdad vuelan alrededor de la ruleta,
    // por delante y por detrás, como los planetas de Galaxia (extrasDeDiseno, al final)
    const abejas = quieto ? [0, 130, 245].map((desde) => `<g transform="rotate(${desde}) translate(0 -93)">${abeja}</g>`).join("") : "";
    // La miel (2026-12-10, pedido: «como el líquido del título Baddie de Alola, pero miel»): una capa por el
    // borde de fuera, más gruesa abajo, de la que cuelgan goterones hacia abajo (caen por su peso), que se
    // estiran despacio; de los largos se suelta de vez en cuando una gota, que empieza escondida en la punta,
    // cae y se deshace (.ruleta-goteron, .ruleta-gota). Todo dentro del dibujo: los goterones van en las
    // esquinas de abajo, donde entre el aro y el borde del dibujo queda sitio. Con su borde más oscuro: primero
    // todo en oscuro y algo más gordo, luego la miel encima (así no se ve dónde se juntan capa y goterones)
    const MIEL = "#f5a812";
    const MIEL_BORDE = "#9a5a08";
    const grosor = (g) => 1.4 + 4.2 * Math.max(0, -Math.cos((g * Math.PI) / 180)) ** 1.3 + 0.5 * Math.sin((g * 9 * Math.PI) / 180);
    const capaMiel = `<path fill-rule="evenodd" d="M0 -99A99 99 0 1 1 0 99A99 99 0 1 1 0 -99Z${Array.from({ length: 120 }, (_, i) => `${i ? "L" : "M"}${p(i * 3, 99 - grosor(i * 3))}`).join("")}Z"/>`;
    const goterones = [[112, 3.2], [125, 2.8], [138, 3.4], [150, 2.6], [162, 2.4], [198, 2.4], [210, 2.8], [222, 3.4], [235, 2.6], [248, 3]].map(([g, ancho], k) => {
      const [x, y] = enAngulo(g, 98.2);
      const sitio = 98.5 - y; // lo que queda hasta el borde de abajo del dibujo
      const largo = Math.max(2.4, Math.min(13, sitio * 0.42) * (0.75 + 0.25 * azar(k + 900)));
      const cae = Math.min(18, (sitio - largo * 1.1) / 1.1 - 5); // hasta dónde cae la gota (estirado, sin salirse)
      return { x, y, ancho, largo, cae, k, gota: [1, 2, 7, 8].includes(k) && cae >= 6 };
    });
    const goteron = ({ ancho, largo }) => {
      const a = ancho / 2;
      const b = ancho * 0.62; // la bola de la punta
      return `<path d="M${f(-a)} -3V${f(largo - b)}A${f(b)} ${f(b)} 0 1 0 ${f(a)} ${f(largo - b)}V-3Z"/>`;
    };
    const estira = (k) => (quieto ? "" : ` class="ruleta-goteron" style="animation-duration: ${f(3 + azar(k + 950) * 1.6)}s; animation-delay: ${f(-azar(k + 960) * 4)}s"`);
    const gota = (g) => (quieto || !g.gota ? "" : `<g transform="translate(0 ${f(g.largo)})"><g class="ruleta-gota" style="--cae: ${f(g.cae)}px; animation-duration: ${f(3.6 + azar(g.k + 970) * 1.8)}s; animation-delay: ${f(-azar(g.k + 980) * 5)}s">
      <path d="M0 -2.2C0.8 -0.9 1.6 0 1.6 0.8A1.6 1.6 0 0 1 -1.6 0.8C-1.6 0 -0.8 -0.9 0 -2.2Z" fill="${MIEL}" stroke="${MIEL_BORDE}" stroke-width="0.6"/></g></g>`);
    const cadaGoteron = (dentro) => goterones.map((g) => `<g transform="translate(${f(g.x)} ${f(g.y)})"><g${estira(g.k)}>${dentro(g)}</g></g>`).join("");
    const brillo = (de, a) => `<path d="M${p(de, 97.3)}A97.3 97.3 0 0 1 ${p(a, 97.3)}" stroke="#fff0b0" ${PUNTADAS}/>`;
    const miel = `<g fill="${MIEL_BORDE}" stroke="${MIEL_BORDE}" stroke-width="1.6" stroke-linejoin="round">${capaMiel}${cadaGoteron(goteron)}</g>
      <g fill="${MIEL}">${capaMiel}<g fill="${hilo(20)}">${capaMiel}</g>${cadaGoteron((g) => `${goteron(g)}<path d="M${f(-g.ancho * 0.18)} 0.5V${f(Math.max(0.6, g.largo * 0.6))}" stroke="#fff0b0" stroke-width="0.9" stroke-linecap="round" stroke-dasharray="1.6 1.6"/>${gota(g)}`)}</g>
      ${brillo(128, 160)}${brillo(200, 232)}${brillo(300, 330)}`;
    return `<circle r="99" fill="#7a4a14" stroke="#3a200a" stroke-width="1.4"/>
      ${panal}${saten(92.4, 12, "#fff0b8", 0.34)}${miel}${abejas}${borde(86.2, "#3a200a")}${defsHilo()}`;
  }
  if (forma === "donut") {
    // Dónut (2026-12-17, mejorada): la rosquilla de siempre, con su glaseado de chorretones, sus virutas y su mordisco, brillos, y,
    // por detrás, otras rosquillas de distintos tamaños y sabores, sin orden
    const azar = azarFijo(9.7);
    const [BORDE, MIGA, N] = ["#8a4f1e", "#ffe2a8", "#4a2410"];
    const M = 112; // dónde está el mordisco
    const bocados = [[M - 5.8, 102.6, 5.2], [M, 100.2, 6], [M + 6, 102.4, 5.2]];
    const distancia = (g) => Math.abs(((g - M + 540) % 360) - 180);
    const GIROS = Array.from({ length: 361 }, (_, g) => g).filter((g) => g % 3 === 0 || distancia(g) < 13);
    const contorno_ = (radio, extra) => GIROS.map((g) => {
      let r = radio(g);
      for (const [bg, br, bt] of bocados) {
        const [x, y] = enAngulo(bg, br);
        for (let k = 0; k < 40 && Math.hypot(enAngulo(g, r)[0] - x, enAngulo(g, r)[1] - y) < bt + extra; k++) r -= 0.4;
      }
      return p(g, Math.max(87, r));
    }).join("L");
    const gota = (g) => Math.max(0, Math.sin(((g + 12) * 11 * Math.PI) / 180) * 1.1 + Math.sin(((g + 24) * 5 * Math.PI) / 180) * 0.9 - 0.35) * 2.3;
    const glaseado = (baja) => contorno_((g) => 94.2 - baja + gota(g), 2.2);
    const COLORES = [["#ffffff", "#c9a8b8"], ["#6ccbff", "#1f6a9a"], ["#ffe14d", "#a87a08"], ["#74dd86", "#1f7a3a"], ["#b98aff", "#5a2aa0"]];
    const viruta = ([color, borde_], giro, e = 1) => `<rect x="${f(-2.3 * e)}" y="${f(-e)}" width="${f(4.6 * e)}" height="${f(2 * e)}" rx="${e}" fill="${color}" stroke="${borde_}" stroke-width="0.45" transform="rotate(${giro})"/>`;
    const virutas = Array.from({ length: 52 }, (_, i) => i * 7 + 2.4 * azar(i)).filter((g) => distancia(g) > 12 && g < 358).map((g, i) => enAro(g, i % 2 ? 94.2 - 1.2 * azar(i + 50) : 88.8 + 1.2 * azar(i + 50), viruta(COLORES[i % 5], Math.round(azar(i + 90) * 180)))).join("");
    const brillo = [[-36, -10, 1.7], [-5, 0, 1.7], [80, 92, 1.4], [150, 176, 1.5], [262, 280, 1.5]].map(([a, b, ancho]) => `<path d="M${p(a, 93)}A93 93 0 0 1 ${p(b, 93)}" fill="none" stroke="#ffffff" stroke-width="${ancho}" stroke-linecap="round" stroke-dasharray="3 2.4" opacity="0.9"/>`).join("");
    const chispas = [[24, 91], [100, 93], [186, 90], [244, 93], [318, 92]].map(([g, r], k) => enXY(...enAngulo(g, r).map(f), vivo("ruleta-titila", `<polygon points="${puntas(4, 3.4, 0.9)}" fill="#ffffff"/>`, 3, k * 0.8))).join("");
    // Una rosquilla pequeña, con su glaseado de ondas
    const rosquilla = (color, oscuro, claro, adorno) => `<circle r="19" fill="#e0a458" stroke="${N}" stroke-width="1.5"/><path d="M-17 4A17.6 17.6 0 0 0 17 4A18 18 0 0 1 -17 4Z" fill="#b8742e"/>
      <path d="M${Array.from({ length: 61 }, (_, i) => p(i * 6, 15.4 + 1.5 * Math.sin((i * 6 * 7 * Math.PI) / 180))).join("L")}Z" fill="${color}" stroke="${oscuro}" stroke-width="1.1" stroke-linejoin="round"/><circle r="18.2" fill="${hilo(45)}"/><circle r="12.2" fill="none" stroke="${claro}" stroke-width="1.5" stroke-dasharray="3.4 3" stroke-linecap="round"/>${adorno}<circle r="5.4" fill="#b8742e" stroke="${N}" stroke-width="1.3"/><circle r="3.8" cy="0.8" fill="#4a2818"/>`;
    const trocitos = Array.from({ length: 12 }, (_, i) => enXY(...enAngulo(i * 30 + 8, i % 2 ? 12.2 : 9).map(f), viruta(COLORES[i % 5], Math.round(azar(i + 7) * 180), 0.78))).join("");
    const rayitas = `<path d="M-12 -7L-5.4 -12.6M-13.6 -1L-3 -10M-13 5L-7 0M6 -12L12 -7M7 -7L13.6 -2M-9 10L-5.4 7M1 -8.4L5 -12.8M7 2.4L13.4 5M4 8L11 10M-2 8.6L2 13.4" stroke="#fff4e0" stroke-width="1.5" stroke-linecap="round"/>`;
    const migas = [[M - 11, 101.4, 1.5], [M - 15, 104, 1], [M + 11, 102, 1.6], [M + 15, 105, 1.1]].map(([g, r, t], i) => enAro(g, r, `<circle r="${t}" fill="${i % 2 ? aro : MIGA}" stroke="${BORDE}" stroke-width="0.6"/>`)).join("");
    const SABORES = [["#7a3f1c", "#3a1a0a", "#c08a5a", rayitas], ["#8fd8ff", "#2f7aa8", "#ffffff", trocitos], ["#fff0d0", "#b08848", "#ffffff", trocitos], ["#c6a2ff", "#6a3ab0", "#f0e2ff", rayitas]];
    const sueltas = [[13, 100.4, 0.32, 3], [25.5, 103.6, 0.6, 0], [39, 102.6, 0.42, 2], [79, 99.6, 0.34, 1], [157, 101, 0.46, 3], [169, 100, 0.32, 0], [227, 103, 0.4, 1], [241, 103.6, 0.66, 2], [308, 103, 0.5, 1]]
      .map(([g, r, e, sabor], k) => enXY(...enAngulo(g, r).map(f), rosquilla(...SABORES[sabor]), e, k * 50)).join("");
    return `${sueltas}
      <path d="M${contorno_(() => 99.4, 0)}Z" fill="${MIGA}" stroke="${N}" stroke-width="1.7" stroke-linejoin="round"/>
      <path d="M${contorno_(() => 98.6, 1.4)}Z" fill="#b8742e"/><path d="M${contorno_(() => 97.4, 1.4)}Z" fill="${aro}"/><path d="M${contorno_(() => 96.3, 1.8)}Z" fill="#f2c98c"/><path d="M${contorno_(() => 98.2, 1.4)}Z" fill="${hilo(45)}"/><path d="M${contorno_(() => 96.6, 2.6)}Z" stroke="#a8682c" ${PUNTADAS}/>
      <path d="M${glaseado(-0.9)}Z" fill="#b8446c" stroke="#b8446c" stroke-width="0.8" stroke-linejoin="round"/><path d="M${glaseado(0)}Z" fill="${filo}" stroke="#b8446c" stroke-width="0.7" stroke-linejoin="round"/><path d="M${glaseado(0.2)}Z" fill="${hilo(-45)}"/><path d="M${glaseado(1.7)}Z" stroke="#ffe4ee" ${PUNTADAS}/>
      ${virutas}${brillo}${chispas}${migas}${canto(86.2, 2.8, "#a8385e")}${cosido(86.2, "#ffc8dc")}${defsHilo()}`;
  }
  if (forma === "galaxia") {
    // Galaxia: el espacio, con una nebulosa de colores que gira despacio (dos capas, cada una a un lado:
    // .ruleta-niebla), un anillo de polvo de estrellas y estrellas que titilan, cada una a su tiempo (.ruleta-titila)
    const azar = (n) => {
      const x = Math.sin(n * 63.71 + 3.3) * 12543.234;
      return x - Math.floor(x);
    };
    const nube = (n, colores, semilla) => Array.from({ length: n }, (_, i) => {
      const radio = 92 + 4 * azar(semilla + i);
      const [x, y] = enAngulo((i * 360) / n + 10 * azar(semilla + i + 0.5), radio);
      return `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(5 + 4 * azar(semilla + i + 0.2))}" ry="${f(Math.min(3.4, 99 - radio))}" transform="rotate(${f((i * 360) / n)} ${f(x)} ${f(y)})" fill="${colores[i % colores.length]}" fill-opacity="0.34" stroke="${colores[i % colores.length]}" stroke-opacity="0.85" stroke-width="0.8" stroke-dasharray="1.8 1.6" stroke-linecap="round"/>`;
    }).join("");
    const capa = (clase, dibujo) => (quieto ? dibujo : `<g class="ruleta-niebla ${clase}">${dibujo}</g>`);
    const estrellas = Array.from({ length: 22 }, (_, i) => {
      const [x, y] = enAngulo(i * (360 / 22) + 7 * azar(i + 9), 88.5 + 9.5 * azar(i + 7));
      const estrella = `<polygon points="${puntas(4, 1.6 + azar(i + 3), 0.4)}" fill="#ffffff"/>`;
      return `<g transform="translate(${f(x)} ${f(y)})">${quieto ? estrella : `<g class="ruleta-titila" style="animation-duration: ${f(1.6 + azar(i + 5) * 1.6)}s; animation-delay: ${f(-azar(i + 6) * 3)}s">${estrella}</g>`}</g>`;
    }).join("");
    return `<circle r="99" fill="${aro}"/>${saten(92.6, 12.8, "#8a7ae0", 0.3)}${canto(98.4, 2, "#4a388a")}
      ${capa("", nube(18, ["#c050d0", "#5a7aff", "#8a3fa8"], 1))}${capa("otra", nube(14, ["#ff7ab8", "#4fd0ff"], 9))}
      ${capa("", `<circle r="93" fill="none" stroke="#c9a8ff" stroke-width="0.6" stroke-dasharray="0.6 2.4" opacity="0.8"/>`)}
      ${estrellas}${borde(86.2, "#05050f")}${defsHilo()}`;
  }
  if (forma === "dragon") {
    // Dragón (2026-12-16): el aro es su lomo, dos filas de escamas de jade que montan unas sobre otras, con la cresta de
    // púas por fuera y cuatro garras que agarran la rueda. Una ola de luz recorre las escamas (.ruleta-pixel-luz, cada
    // tramo a su tiempo). Además, dos dragones vuelan alrededor (extrasDeDiseno; en la miniatura, quietos al lado)
    const N = 60;                 // escamas por fila
    const PASO = 360 / N;
    const escama = (grados, base, alto) => {
      const medio = PASO * 0.52;
      return `M${p(grados - medio, base)}C${p(grados - medio, base + alto * 0.62)} ${p(grados - medio * 0.34, base + alto * 0.94)} ${p(grados, base + alto)}C${p(grados + medio * 0.34, base + alto * 0.94)} ${p(grados + medio, base + alto * 0.62)} ${p(grados + medio, base)}Z`;
    };
    // La fila de fuera va media escama girada, debajo de la de dentro
    const FILAS = [[89.8, 6, PASO / 2], [85.8, 6.2, 0]];
    const fila = ([base, alto, giro], tonos) => tonos.map((color, k) => {
      const d = Array.from({ length: N / 2 }, (_, i) => escama((i * 2 + k) * PASO + giro, base, alto)).join("");
      return `<path d="${d}" fill="${color}" stroke="#073028" stroke-width="0.7" stroke-linejoin="round"/>`;
    }).join("");
    const pespunte = ([base, alto, giro], color) => `<path d="${Array.from({ length: N }, (_, i) => { const g = i * PASO + giro; return `M${p(g - 1.7, base + alto * 0.5)}Q${p(g - 1, base + alto * 0.8)} ${p(g, base + alto * 0.82)}Q${p(g + 1, base + alto * 0.8)} ${p(g + 1.7, base + alto * 0.5)}`; }).join("")}" fill="none" stroke="${color}" stroke-width="0.7" stroke-dasharray="1.3 1" stroke-linecap="round"/>`;
    const puas = Array.from({ length: 36 }, (_, i) => `M${p(i * 10 - 3.6, 93.6)}Q${p(i * 10 + 0.4, 96.2)} ${p(i * 10 + 2.8, 99.8)}Q${p(i * 10 + 4, 96.6)} ${p(i * 10 + 3.6, 93.6)}Z`).join("");
    const luz = quieto ? "" : Array.from({ length: N / 2 }, (_, i) => {
      const d = FILAS.map(([base, alto, giro], k) => escama((i * 2 + k) * PASO + giro, base, alto)).join("");
      return `<path class="ruleta-pixel-luz" style="animation-duration: 4.5s; animation-delay: ${f((i * 4.5) / (N / 2) - 4.5)}s" d="${d}" fill="#b8ffdc" stroke="#0f6b57" stroke-width="0.7"/>`;
    }).join("");
    const garras = [45, 135, 225, 315].map((g) => `<g transform="rotate(${g}) translate(0 -93)">
      <path d="M-8.4 -5.6Q0 -7.4 8.4 -5.6Q8.8 -1.8 6.2 -0.8Q4.6 -2.4 3 -0.4Q0 -2.4 -3 -0.4Q-4.6 -2.4 -6.2 -0.8Q-8.8 -1.8 -8.4 -5.6Z" fill="#2fae88" stroke="#073028" stroke-width="0.9" stroke-linejoin="round"/><path d="M-7 -4.4Q0 -6 7 -4.4" stroke="#c8ffe6" ${PUNTADAS}/>
      ${[-5.6, 0, 5.6].map((x) => `<path d="M${f(x - 1.7)} -1.4Q${f(x - 1.3)} 3.4 ${f(x * 0.92)} 6.4Q${f(x + 1.5)} 3.2 ${f(x + 1.7)} -1.4Q${f(x)} -2.8 ${f(x - 1.7)} -1.4Z" fill="#fff2cf" stroke="#6a4410" stroke-width="0.8" stroke-linejoin="round"/>`).join("")}</g>`).join("");
    const posados = quieto ? `<g transform="translate(124 -50) scale(0.95)">${dragon("jade")}</g><g transform="translate(-124 62) scale(-0.8 0.8)">${dragon("oro")}</g>` : "";
    return `${posados}${tela(puas, "#ffb73a", "#6a3a08", { giro: 30, ancho: 0.9 })}
      <circle r="94.6" fill="${aro}" stroke="#073028" stroke-width="0.8"/>
      ${fila(FILAS[0], ["#1f8f70", "#27a07e"])}${pespunte(FILAS[0], "#8fe8c4")}${fila(FILAS[1], ["#2fae88", "#3fc49a"])}${pespunte(FILAS[1], "#c8ffe6")}${saten(90.2, 7.6, "#ffffff", 0.2)}${luz}
      ${canto(86.6, 3, "#8a5208")}${cosido(86.6, "#ffe08a")}${garras}${defsHilo()}`;
  }
  if (forma === "navidad") {
    // Navidad (2026-12-16): una guirnalda de abeto con su cordón dorado, bolas que se balancean (.ruleta-mece), lucecitas de
    // colores que se encienden por turnos (.ruleta-titila), nieve cuajada por arriba y copos que caen por las
    // esquinas, por detrás de la rueda (.ruleta-nieva)
    const azar = (n) => {
      const x = Math.sin(n * 37.719 + 4.1) * 27183.117;
      return x - Math.floor(x);
    };
    const agujas = ["#1c6a38", "#2f8f4c", "#58b468"].map((color, k) => {
      const d = Array.from({ length: 150 }, (_, i) => {
        const g = (i * 360) / 150 + k * 0.8;
        const r0 = 89 + 6.4 * azar(i + k * 200);
        const largo = 3.4 + 1.8 * azar(i + k * 200 + 0.5);
        const r1 = Math.max(87.4, Math.min(98.6, r0 + (i % 2 ? 1 : -1) * largo * 0.75));
        return `M${p(g, r0)}L${p(g + 2.1, r1)}`;
      }).join("");
      return `<path d="${d}" fill="none" stroke="${color}" stroke-width="1.5" stroke-linecap="round"/>`;
    }).join("");
    let cordon = `M${p(0, 93)}`;
    for (let i = 0; i < 24; i++) cordon += `Q${p(i * 15 + 7.5, i % 2 ? 88.6 : 97)} ${p((i + 1) * 15, 93)}`;
    const BOLAS = [["#e8303c", "#8a0f1a", "#ffb0b0"], ["#f2c230", "#8a5c08", "#fff4c0"], ["#3f8fe8", "#143f7a", "#c4e2ff"], ["#c060d8", "#5a1c70", "#f0ccff"]];
    const bolas = Array.from({ length: 12 }, (_, k) => {
      const [color, oscuro, brillo] = BOLAS[k % 4];
      const bola = `<rect x="-1" y="-5.3" width="2" height="1.8" rx="0.4" fill="#ffe08a" stroke="#6a4a08" stroke-width="0.5"/>
        <circle r="4.2" fill="${color}" stroke="${oscuro}" stroke-width="1.1"/><circle r="4" fill="${hilo(45)}"/><circle r="2.6" fill="none" stroke="${brillo}" stroke-width="0.8" stroke-dasharray="1.5 1.2" stroke-linecap="round"/>`;
      const [x, y] = enAngulo(k * 30, 93.4);
      return `<g transform="translate(${f(x)} ${f(y)})">${quieto ? bola : `<g class="ruleta-mece" style="animation-delay: ${f(-k * 0.43)}s">${bola}</g>`}</g>`;
    }).join("");
    const lucecitas = Array.from({ length: 12 }, (_, k) => {
      const color = ["#ff6a6a", "#ffe14d", "#7affa0", "#7ad0ff"][k % 4];
      const [x, y] = enAngulo(k * 30 + 15, 93);
      const encendida = `<circle r="3.6" fill="${color}" opacity="0.4"/><circle r="1.9" fill="#ffffff"/>`;
      return `<g transform="translate(${f(x)} ${f(y)})"><circle r="2.1" fill="${color}" stroke="#0a2a15" stroke-width="0.6"/>${quieto ? encendida : `<g class="ruleta-titila" style="animation-duration: 2.4s; animation-delay: ${f(-(k % 4) * 0.6)}s">${encendida}</g>`}</g>`;
    }).join("");
    // La nieve de arriba: más gorda en lo alto y a nada en las puntas, con goterones por dentro
    const nieve = (desde, hasta, gordo, semilla) => {
      const fuera = [];
      const dentro = [];
      for (let i = 0; i <= 44; i++) {
        const t = i / 44;
        const g = desde + (hasta - desde) * t;
        const alto = Math.sin(Math.PI * t) ** 0.55;
        fuera.push(p(g, 97.6 + 2.2 * alto));
        dentro.unshift(p(g, 97.6 - gordo * alto * (0.62 + 0.38 * Math.sin(t * Math.PI * 11 + semilla))));
      }
      return tela(`M${[...fuera, ...dentro].join("L")}Z`, "#ffffff", "#7aa8cc", { ancho: 1, tono: "#8fc0e0" });
    };
    const copos = Array.from({ length: 16 }, (_, k) => {
      const x = (k % 2 ? 1 : -1) * (72 + 25 * azar(k + 3));
      const r = 1.3 + 1.2 * azar(k + 60);
      const copo = `<circle r="${f(r)}" fill="#ffffff" stroke="#9cc0dc" stroke-width="0.5"/>`;
      if (quieto) return `<g transform="translate(${f(x)} ${f(((k % 4) < 2 ? -1 : 1) * (76 + 20 * azar(k + 30)))})">${copo}</g>`;
      return `<g transform="translate(${f(x)} 0)"><g class="ruleta-nieva" style="animation-duration: ${f(7 + 4 * azar(k + 90))}s; animation-delay: ${f(-11 * azar(k + 120))}s">${copo}</g></g>`;
    }).join("");
    return `${copos}<circle r="98.4" fill="${aro}" stroke="#0a2a15" stroke-width="1.4"/>${saten(92.4, 12, "#8fe0a8", 0.26)}${agujas}
      <path d="${cordon}" fill="none" stroke="#7a5208" stroke-width="2"/><path d="${cordon}" fill="none" stroke="${filo}" stroke-width="1.5"/>${torcido(cordon, 1.5, 0.5, "#8a5c08")}
      ${nieve(-68, 60, 6.6, 0.4)}${nieve(98, 122, 3.4, 1)}${nieve(232, 262, 3.8, 2)}${lucecitas}${bolas}
      ${borde(86.4, "#0a2a15")}${defsHilo()}`;
  }
  if (forma === "reloj") {
    // Reloj antiguo (2026-12-16): bisel de latón, esfera de marfil con sus números romanos y sus minutos, la punta de la aguja,
    // que da la vuelta por el aro en un minuto, y engranajes que asoman por detrás del bisel, girando (.ruleta-viento)
    const LETRAS = { I: [2.1, "M1.05 0V6.4"], V: [4.2, "M0.4 0L2.1 6.4L3.8 0"], X: [4.2, "M0.4 0L3.8 6.4M3.8 0L0.4 6.4"] };
    const numero = (texto) => {
      const ancho = [...texto].reduce((suma, letra) => suma + LETRAS[letra][0], 0);
      let x = -ancho / 2;
      return [...texto].map((letra) => {
        const trazo = `<path transform="translate(${f(x)} -3.2)" d="${LETRAS[letra][1]}"/>`;
        x += LETRAS[letra][0];
        return trazo;
      }).join("");
    };
    const numeros = ["XII", "I", "II", "III", "IIII", "V", "VI", "VII", "VIII", "IX", "X", "XI"].map((texto, k) => {
      const [x, y] = enAngulo(k * 30, 91.6);
      return `<g transform="translate(${f(x)} ${f(y)}) rotate(${k * 30}) scale(1.08)">${numero(texto)}</g>`;
    }).join("");
    const minutos = (cada, r0, ancho) => `<path d="${Array.from({ length: 360 / cada }, (_, i) => `M${p(i * cada, r0)}L${p(i * cada, 96.6)}`).join("")}" stroke="#4a3010" stroke-width="${ancho}"/>`;
    const aguja = `<polygon points="${p(0, 97.4)} ${p(2.2, 91)} ${p(0, 86.6)} ${p(-2.2, 91)}" fill="#e03c34" stroke="#5a0f0c" stroke-width="0.8" stroke-linejoin="round"/>`;
    // Los engranajes, metidos detrás del bisel (2026-12-16, pedido: antes, sueltos en las esquinas): en cada diagonal, uno
    // grande del que asoma la mitad y, a cada lado, uno chico que engrana con él. Todos con el mismo tamaño de
    // diente y girando a la vez (cuantos más dientes, más despacio; los chicos, al revés): los dientes encajan siempre
    const DIENTE = 1.48;          // radio por cada diente
    const CENTRO = 0.3;           // dónde cae el medio del diente, en su paso
    const engranaje = (dientes, color) => {
      const r = dientes * DIENTE;
      const paso = 360 / dientes;
      const d = Array.from({ length: dientes }, (_, i) => `${i ? "L" : "M"}${p(i * paso, r - 1.8)}L${p((i + 0.14) * paso, r + 1.6)}L${p((i + 0.46) * paso, r + 1.6)}L${p((i + 0.6) * paso, r - 1.8)}`).join("");
      const agujeros = dientes > 8 ? [0, 60, 120, 180, 240, 300].map((a) => enAngulo(a, r * 0.46)).map(([x, y]) => `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r * 0.15)}" fill="#4a3010"/>`).join("") : "";
      return `${tela(`${d}Z`, color, "#4a3010", { ancho: 1.2 })}
        <circle r="${f(r * 0.74)}" stroke="#fff0c0" ${PUNTADAS}/>${agujeros}
        <circle r="${f(Math.max(2, r * 0.16))}" fill="#4a3010"/>`;
    };
    const engranajes = [[45, 14, 1], [135, 15, -1], [225, 14, 1], [315, 13, -1]].map(([grados, dientes, hacia], k) => {
      const [LATON, COBRE] = k % 2 ? ["#b8763a", "#d8a440"] : ["#d8a440", "#b8763a"];
      const pone = ([x, y], giro, n, color, sentido) => {
        const rueda = engranaje(n, color);
        return `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(giro)})">${quieto ? rueda : `<g class="ruleta-viento" style="animation-duration: ${f(n * 1.3)}s${sentido < 0 ? "; animation-direction: reverse" : ""}">${rueda}</g>`}</g>`;
      };
      const LEJOS = 103;
      const CERCA = 99;
      const CHICO = 6;
      const grande = enAngulo(grados, LEJOS);
      const entreCentros = (dientes + CHICO) * DIENTE;
      const abre = (Math.acos((LEJOS ** 2 + CERCA ** 2 - entreCentros ** 2) / (2 * LEJOS * CERCA)) * 180) / Math.PI;
      const chicos = [-1, 1].map((lado) => {
        const centro = enAngulo(grados + lado * abre, CERCA);
        // Hacia dónde mira el chico desde el grande y, ahí, por dónde va el diente del grande: el hueco del chico, justo enfrente
        const hacia1 = (Math.atan2(centro[0] - grande[0], grande[1] - centro[1]) * 180) / Math.PI;
        const diente = (hacia1 * dientes) / 360 - CENTRO;
        return pone(centro, hacia1 + 180 - (360 / CHICO) * (CENTRO + 0.5 - diente), CHICO, COBRE, -hacia);
      }).join("");
      return chicos + pone(grande, 0, dientes, LATON, hacia);
    }).join("");
    // La sombra del bisel sobre ellos (solo ahí)
    const sombra = [45, 135, 225, 315].map((a) => `M${p(a - 23, 100)}A100 100 0 0 1 ${p(a + 23, 100)}`).join("");
    return `${engranajes}<path d="${sombra}" fill="none" stroke="#1a0f04" stroke-width="3.4" opacity="0.35"/><circle r="99.6" fill="#4a3010"/><circle r="98.8" fill="${aro}"/>${saten(97.7, 2.2, "#fff0c0", 0.7)}
      <circle r="96.6" fill="#f9f0da" stroke="#4a3010" stroke-width="1"/>${saten(91.6, 9.4, "#c9a468", 0.34)}
      ${minutos(6, 95.3, 0.6)}${minutos(30, 95.2, 1.1)}
      <g fill="none" stroke="#3a2410" stroke-width="1.3" stroke-linecap="square" stroke-linejoin="miter">${numeros}</g>
      ${quieto ? `<g transform="rotate(50)">${aguja}</g>` : `<g class="ruleta-viento" style="animation-duration: 60s">${aguja}</g>`}
      ${borde(86.6, "#4a3010")}${defsHilo()}`;
  }
  // ----- Las seis de 2026-12-16 (tercera tanda): pizza, fosil, circo, halloween, koi y tren -----
  if (forma === "pizza") {
    // Pizza (2026-12-16, rehecha): el borde, gordo y con burbujas tostadas; el tomate, el queso que se derrama por encima del
    // borde, el pepperoni (las bombillas) y, entre ellos, albahaca, aceitunas y champiñones. Echa humo por los dos lados de arriba.
    // Bordada (2026-12-17): masa y queso de satén, cosidos, y cada cosa de encima, un parche con su costura
    const azar = azarFijo(2.3);
    const [BORDE, QUESO2] = ["#8a5018", "#c98a1a"];
    const masa = (menos) => Array.from({ length: 180 }, (_, i) => p(i * 2, 98.6 - menos + 1.1 * Math.abs(Math.sin(i * 0.31 + 0.6)) + 0.5 * Math.sin(i * 0.97))).join(" ");
    const burbujas = Array.from({ length: 15 }, (_, i) => enAro(i * 24 + 9 * azar(i), 97, `<ellipse rx="${f(2.2 + 1.6 * azar(i + 40))}" ry="${f(1.1 + 0.4 * azar(i + 80))}" fill="${azar(i + 60) > 0.6 ? "#a05a22" : "#c07c34"}" stroke="${BORDE}" stroke-width="0.6"/>`)).join("");
    const derrame = (g) => Math.max(0, Math.sin((g * 9 * Math.PI) / 180 + 0.4) + 0.8 * Math.sin((g * 4 * Math.PI) / 180 + 1.2) - 0.35) * 3.7;
    const bordeQueso = (g, menos = 0) => 93.4 - menos + 0.5 * Math.sin(g * 0.4) + derrame(g);
    const queso = [...Array.from({ length: 180 }, (_, g) => p(g * 2, bordeQueso(g * 2))), p(0, 93.4), p(0, 86.4), ...Array.from({ length: 60 }, (_, i) => p(-(i + 1) * 6, 86.4))].join(" ");
    const HOJA = `<path d="M-6 1.2C-3.6 -3.8 2.2 -4.8 6.2 -1.6C3.4 3 -2.2 4.4 -6 1.2Z" fill="#57b03e" stroke="#1f5a1a" stroke-width="1" stroke-linejoin="round"/><path d="M-6 1.2C-3.6 -3.8 2.2 -4.8 6.2 -1.6C3.4 3 -2.2 4.4 -6 1.2Z" fill="${hilo(60)}"/><path d="M-4 0.6Q0 -1.2 4.4 -1.3" stroke="#d2f5b8" ${PUNTADAS}/>`;
    const ACEITUNA = `<circle r="3.3" fill="#4a4354" stroke="#1c1820" stroke-width="1"/><circle r="2.35" stroke="#b8aec8" stroke-width="0.6" fill="none" stroke-dasharray="1.1 1" stroke-linecap="round"/><circle r="1.25" fill="#ffd25e" stroke="#1c1820" stroke-width="0.7"/>`;
    const SOMBRERO = "M-4.8 -0.4C-4.8 -4.2 4.8 -4.2 4.8 -0.4C4.8 1.3 1.9 1.1 1.6 1L1.9 3.6H-1.9L-1.6 1C-1.9 1.1 -4.8 1.3 -4.8 -0.4Z";
    const SETA = `<path d="${SOMBRERO}" fill="#fff2dc" stroke="#8a6a4a" stroke-width="1" stroke-linejoin="round"/><path d="${SOMBRERO}" fill="${hilo(90, "#d8b48a")}"/><path d="M-3.2 -0.9Q0 -2.6 3.2 -0.9" stroke="#a8825a" ${PUNTADAS}/>`;
    const cosas = Array.from({ length: 24 }, (_, k) => k).filter((k) => k % 2 === 0 || k % 6 === 3).map((k) => enAro(k * 15, 91.4 + (k % 4 ? 1.4 : 0), `<g transform="rotate(${Math.round(azar(k + 7) * 110 - 55)})">${k % 6 === 3 ? ACEITUNA : [HOJA, ACEITUNA, SETA][(k / 2) % 3]}</g>`)).join("");
    // El humo que sale, a los dos lados del puntero: un cordón blanco, cosido por el medio
    const voluta = ([x, y, e], k) => enXY(x, y, vivo("ruleta-vapor", `<g opacity="0.9"><path d="M0 6C-5 2 5 -2 0 -7C-3.4 -10.6 1.6 -13 1 -16" fill="none" stroke="#fff6e8" stroke-width="3" stroke-linecap="round"/><path d="M0 5.4C-5 1.8 5 -2 0 -7C-3.4 -10.6 1.6 -13 1 -15.4" stroke="#c9b8a4" ${PUNTADAS}/></g>`, 3.3, k * 1.1), e);
    const humo = [[40, -91, 0.7], [54, -84, 0.84], [67, -74, 0.66], [-38, -91, 0.76], [-53, -84, 0.66], [-67, -75, 0.84]].map(voluta).join("");
    const cosido = Array.from({ length: 121 }, (_, i) => p(i * 3, bordeQueso(i * 3, 1.9))).join("L");
    return `${humo}<polygon points="${masa(0)}" fill="${BORDE}"/><polygon points="${masa(1.4)}" fill="${aro}"/>${saten(95.4, 6)}${burbujas}<circle r="95.7" stroke="#fff0cc" ${PUNTADAS}/>
      <circle r="90.6" fill="none" stroke="#8a1c10" stroke-width="7.6"/><circle r="90.6" fill="none" stroke="#e04c30" stroke-width="6.2"/>${saten(92.6, 2.4)}
      <polygon points="${queso}" fill="${filo}" stroke="${QUESO2}" stroke-width="1.1" stroke-linejoin="round"/>${saten(89.6, 6.2, "#ffffff", 0.42)}<path d="M${cosido}" stroke="#d8921e" ${PUNTADAS}/>${cosas}
      ${canto(86.4, 2, BORDE)}${defsHilo()}`;
  }
  if (forma === "fosil") {
    // Yacimiento fósil (2026-12-16, rehecho): media rueda la llena el esqueleto de un dinosaurio tumbado en la roca, con su
    // calavera (arriba a la derecha, abre y cierra la boca), el cuello, las costillas, las patas y la cola; la otra media, lo
    // demás que sale al excavar: amonites, un trilobites, un nido, huellas, una hoja y un hueso. Por fuera, el pico, la pala,
    // la brocha y unos helechos. Las bombillas, gotas de ámbar, en el borde
    const azar = azarFijo(5.9);
    const [HUESO, BORDE, SOMBRA] = ["#fff3d8", "#4e3016", "#d9bd8a"];
    const roca = Array.from({ length: 80 }, (_, i) => p(i * 4.5 + 1.2 * azar(i), 99.2 + 1.5 * azar(i + 100))).join(" ");
    const estrato = (radio, onda, fase) => `M${Array.from({ length: 121 }, (_, i) => p(i * 3, radio + onda * Math.sin(i * 0.36 + fase) + onda * 0.6 * Math.sin(i * 0.16 + fase))).join("L")}Z`;
    // Todo el esqueleto va en trazos de un solo tono con su borde debajo: así las piezas se juntan como un dibujo, no a trocitos.
    // Un punto: lo que se aparta de la columna hacia delante (a) y hacia fuera (h), en el ángulo g
    const EJE = 95;
    const en = (g, a, h) => p(g + (a / EJE) * 57.3, EJE + h);
    const trazos = []; // [camino, grueso]
    const marcas = []; // entre vértebra y vértebra, una raya suave
    for (let g = 30; g > -136;) {
      const t = (30 - g) / 166; // 0, en la nuca; 1, la punta de la cola
      const e = t < 0.12 ? 0.8 + t * 2.4 : t < 0.46 ? 1.08 : Math.max(0.36, 1.08 - ((t - 0.46) / 0.54) * 0.78);
      const alto = -0.6 * Math.sin(Math.PI * Math.min(1, t * 1.6)); // la espalda, un poco arqueada
      trazos.push([`M${en(g, -1 * e, alto)}L${en(g, 1 * e, alto)}`, 3 * e]);
      trazos.push([`M${en(g, -0.2 * e, alto + 1.2 * e)}L${en(g, -1.5 * e, alto + (t > 0.12 && t < 0.5 ? 4 : 3.1) * e)}`, 1.5 * e]);
      if (t > 0.5) trazos.push([`M${en(g, -0.2 * e, alto - 1.2 * e)}L${en(g, -1.2 * e, alto - 2.7 * e)}`, 1.1 * e]);
      marcas.push(`M${en(g, -2.25 * e, alto + 1.1 * e)}L${en(g, -2.25 * e, alto - 1.1 * e)}`);
      g -= ((4.5 * e) / EJE) * 57.3;
    }
    // Las costillas (de más a menos largas), el hombro con su bracito, la cadera y la pata doblada, con sus garras
    for (let k = 0; k < 6; k++) {
      const g = 3 - k * 4.6;
      const largo = [6.4, 7.6, 8, 7.8, 6.8, 5][k];
      trazos.push([`M${en(g, 0, -1)}Q${en(g, 3, -largo * 0.55)} ${en(g, -0.6, -largo)}`, 1.5]);
    }
    trazos.push([`M${en(9.4, 1, -0.6)}L${en(9.4, -1.6, -4)}L${en(9.4, 2.4, -6)}`, 1.5], [`M${en(9.4, 2.4, -6)}L${en(9.4, 4.4, -5)}M${en(9.4, 2.4, -6)}L${en(9.4, 4.2, -7)}`, 1]);
    trazos.push([`M${en(-29, 3, 0.4)}L${en(-29, -4, -0.6)}`, 4], [`M${en(-29, 0, -0.6)}L${en(-29, 6.6, -2.6)}`, 2.3], [`M${en(-29, 6.6, -2.6)}L${en(-29, -1.4, -6.6)}`, 1.7], [`M${en(-29, -1.4, -6.6)}L${en(-29, 4.6, -7.8)}`, 1.3]);
    const pasada = (color, mas) => trazos.map(([d, grueso]) => `<path d="${d}" stroke="${color}" stroke-width="${f(grueso + mas)}"/>`).join("");
    const esqueleto = `<g fill="none" stroke-linecap="round" stroke-linejoin="round">${pasada(BORDE, 1.7)}${pasada(HUESO, 0)}<path d="${marcas.join("")}" stroke="#b8915a" stroke-width="0.7"/></g>`;
    // La calavera: de perfil, mirando hacia donde gira la rueda; con sus huecos (la sien, el ojo, el del hocico y la nariz)
    const diente = (x, y, largo, ancho = 1.7) => `M${f(x)} ${f(y)}Q${f(x + ancho * 0.2)} ${f(y + largo * 0.6)} ${f(x + ancho * 0.25)} ${f(y + largo)}Q${f(x + ancho)} ${f(y + largo * 0.5)} ${f(x + ancho)} ${f(y)}Z`;
    const BLANCO = `fill="#ffffff" stroke="${BORDE}" stroke-width="0.6" stroke-linejoin="round"`;
    const mandibula = `<path d="${[[6, -2], [8.6, -2.6], [11.2, -2], [13.8, -2.8], [16.4, -2.2]].map(([x, largo]) => diente(x, 1.2, largo)).join("")}" ${BLANCO}/>
      <path d="M-2.4 -1.6C-0.6 1.4 2.6 1.6 6 1.2C11 0.8 16.6 1 20.6 -0.6C22.6 -0.2 22.4 2.6 20 3.8C15 6.2 5 6.4 0.4 4C-1.8 2.8 -3.4 0 -2.4 -1.6Z" fill="${HUESO}" stroke="${BORDE}" stroke-width="1.2" stroke-linejoin="round"/><path d="M1.4 3.4C6 4.6 14 4.4 18.6 3" fill="none" stroke="${SOMBRA}" stroke-width="0.9" stroke-linecap="round"/>`;
    const calavera = enAro(35, 96.4, `<g transform="rotate(4) scale(0.8)"><g transform="translate(-6.6 5.4) rotate(13)">${quieto ? mandibula : `<g class="ruleta-mece" style="animation-duration: 2.6s">${mandibula}</g>`}</g>
      <path d="${[[-0.4, 2.6], [2.2, 3.8], [4.8, 3], [7.4, 4.2], [10, 3], [12.4, 3.4]].map(([x, largo]) => diente(x, 1.8, largo)).join("")}" ${BLANCO}/>
      <path d="M-10.6 1.6C-13 -3.4 -11.4 -9.6 -5.8 -11C-3 -11.8 -0.6 -11.4 1 -9.8C2.4 -10.4 4.4 -10.2 5.4 -8.8C9.4 -8.8 13.6 -7.2 15.6 -4.6C17 -2.6 16.8 0.4 15.2 2.2C11 3 4 2.6 -1.4 2.8C-2.8 3.2 -3 5.2 -4.8 6C-7.4 6.8 -9.8 4.6 -10.6 1.6Z" fill="${HUESO}" stroke="${BORDE}" stroke-width="1.3" stroke-linejoin="round"/>
      <path d="M-9.4 0.8C-7.8 3.6 -5.4 3.6 -4 1.6M2 1C7 1.2 11 1.2 14.6 0.4" fill="none" stroke="${SOMBRA}" stroke-width="1" stroke-linecap="round"/>
      <path d="M-8.6 -4.8C-8 -7 -6.2 -7 -6 -4.6C-5.8 -2 -6.4 -0.4 -7.4 -0.6C-8.6 -0.8 -9 -3 -8.6 -4.8Z" fill="${BORDE}"/><path d="M-3.4 -5.8C-3.2 -8.2 1 -8.2 1 -5.6C1 -3.6 -0.2 -3 -0.6 -1.6C-1.2 -0.6 -2 -1 -2.2 -2.2C-2.6 -3.4 -3.6 -4 -3.4 -5.8Z" fill="${BORDE}"/>
      <path d="M3.4 -2.2C3.2 -5 5.4 -6.6 7.8 -5.6C9.6 -4.8 10.2 -3 9.4 -1.8C7.8 -0.8 4.6 -0.6 3.4 -2.2Z" fill="${BORDE}"/><ellipse cx="13" cy="-3.8" rx="1.4" ry="1" transform="rotate(24 13 -3.8)" fill="${BORDE}"/></g>`);
    // Lo demás: cada cosa, metida en la piedra (con su hueco oscuro detrás)
    const hueco = (rx, ry) => `<ellipse rx="${rx + 1.6}" ry="${ry + 1.4}" fill="#5e3a1e"/>`;
    const amonite = (r, color, claro) => `${hueco(r, r)}<circle r="${r}" fill="${color}" stroke="${BORDE}" stroke-width="1.1"/><circle r="${r}" fill="${hilo(45)}"/><path d="M${f(r * 0.98)} 0C${f(r * 0.98)} ${f(r * 1.02)} ${f(-r * 0.74)} ${f(r * 0.94)} ${f(-r * 0.7)} 0C${f(-r * 0.66)} ${f(-r * 0.68)} ${f(r * 0.5)} ${f(-r * 0.62)} ${f(r * 0.48)} ${f(r * 0.04)}C${f(r * 0.46)} ${f(r * 0.5)} ${f(-r * 0.26)} ${f(r * 0.42)} ${f(-r * 0.2)} 0" fill="none" stroke="${BORDE}" stroke-width="0.9" stroke-linecap="round"/><path d="${Array.from({ length: 13 }, (_, i) => `M${p(i * 26, r * 0.72)}L${p(i * 26 + 7, r * 0.93)}`).join("")}" stroke="${claro}" stroke-width="0.8" stroke-linecap="round"/>`;
    const trilobites = `${hueco(7, 4.6)}${tela("M-7.4 0C-7.4 -4.4 -4.4 -5.2 -2.6 -5C2 -4.6 7.4 -3.4 7.4 0C7.4 3.4 2 4.6 -2.6 5C-4.4 5.2 -7.4 4.4 -7.4 0Z", "#a9b08a", BORDE, { giro: 0, ancho: 1.1 })}<path d="M-2.8 -4.8Q-1 0 -2.8 4.8M0 -4.6Q1.4 0 0 4.6M2.4 -4Q3.6 0 2.4 4M4.6 -3Q5.4 0 4.6 3" fill="none" stroke="${BORDE}" stroke-width="0.8"/><path d="M-6.8 -1.5H7M-6.8 1.5H7" stroke="${BORDE}" stroke-width="0.6"/><circle cx="-4.9" cy="-2.9" r="0.8" fill="${BORDE}"/><circle cx="-4.9" cy="2.9" r="0.8" fill="${BORDE}"/>`;
    const huevo = (x, y, giro, roto) => `<g transform="translate(${x} ${y}) rotate(${giro})">${tela("M0 -4.6C2.6 -4.6 3.7 -1 3.7 0.9C3.7 3 2.1 4.2 0 4.2C-2.1 4.2 -3.7 3 -3.7 0.9C-3.7 -1 -2.6 -4.6 0 -4.6Z", "#f2e2c0", BORDE, { ancho: 1, tono: "#c9a468" })}${roto ? `<path d="M-3.4 -0.6L-1.6 0.8L-0.4 -1L1 0.8L3.4 -0.8" fill="none" stroke="${BORDE}" stroke-width="0.8" stroke-linejoin="round"/>` : `<circle cx="-1.2" cy="-1" r="0.6" fill="#b98a52"/><circle cx="1.2" cy="0.8" r="0.8" fill="#b98a52"/><circle cx="0.8" cy="-2.6" r="0.5" fill="#b98a52"/>`}</g>`;
    const nido = `<ellipse cy="2.4" rx="11.6" ry="4.6" fill="#5e3a1e"/>${huevo(-6, 0.2, -14)}${huevo(6, 0.4, 13)}${huevo(0, -0.6, 2, true)}<path d="M-11 2.6Q0 7.6 11 2.6M-9.4 4.4Q0 8.2 9.4 4.4" fill="none" stroke="#c98a4a" stroke-width="1.3" stroke-linecap="round"/>`;
    const huella = `<path d="M-1.8 3.6C-2.6 1.6 -1.8 0.4 -4.4 -1.6C-6 -2.8 -5.2 -4.6 -3.6 -3.8C-2 -3 -1.6 -1.6 -1 -1.4C-1.2 -3 -1 -5.6 0 -6.4C1 -5.6 1.2 -3 1 -1.4C1.6 -1.6 2 -3 3.6 -3.8C5.2 -4.6 6 -2.8 4.4 -1.6C1.8 0.4 2.6 1.6 1.8 3.6C1.2 4.6 -1.2 4.6 -1.8 3.6Z" fill="#4e2f16" stroke="#e8b878" stroke-width="0.6" stroke-linejoin="round"/>`;
    const hoja = `${hueco(8, 3.4)}${tela("M-8 0C-4 -4 4 -4 8 0C4 4 -4 4 -8 0Z", "#8fae6a", BORDE, { giro: 60, ancho: 1 })}<path d="M-7.4 0H7.4M-4.4 0L-2.6 -2.4M-4.4 0L-2.6 2.4M-1 0L0.8 -2.8M-1 0L0.8 2.8M2.4 0L4 -2.2M2.4 0L4 2.2" stroke="${BORDE}" stroke-width="0.7" stroke-linecap="round"/>`;
    const hueso = (largo) => { const d = `M${-largo} -1.4A1 1 0 0 1 ${-largo + 0.4} 1.4M${largo} -1.4A1 1 0 0 0 ${largo - 0.4} 1.4M${-largo} 0H${largo}`; return `<g fill="none" stroke-linecap="round"><path d="${d}" stroke="${BORDE}" stroke-width="4.6"/><path d="${d}" stroke="${HUESO}" stroke-width="2.8"/><path d="M${-largo + 1} 0H${largo - 1}" stroke="#c9a468" ${PUNTADAS}/></g>`; };
    const restos = [[66, 93, 8, amonite(6, "#e09a5a", "#ffe0a8")], [84, 92.6, -12, trilobites], [101, 93, 78, huella], [110, 91.4, 98, huella], [119, 93.4, 80, huella], [135, 92.8, -8, hoja], [152, 93, 12, hueso(5.4)], [171, 91.8, 0, nido], [192, 93.6, -20, amonite(4.4, "#c9ab7a", "#fff0cc")], [207, 92.6, 10, trilobites], [219, 93.6, 30, amonite(3.4, "#e09a5a", "#ffe0a8")]]
      .map(([g, r, giro, dibujo]) => enAro(g, r, `<g transform="rotate(${giro})">${dibujo}</g>`)).join("");
    // Por fuera: las herramientas (arriba) y los helechos (abajo)
    const mango = (largo) => `<path d="M0 6V${-largo}" stroke="#4a2a10" stroke-width="3.6" stroke-linecap="round"/><path d="M0 6V${-largo}" stroke="#c98a4a" stroke-width="1.9" stroke-linecap="round"/>${torcido(`M0 6V${-largo}`, 1.9, 0.45)}`;
    const METAL = ["#b8c4cc", "#3a464e"];
    const pico = enAro(-40, 99, `<g transform="rotate(-10)">${mango(19)}${tela("M-13 -14C-8 -20 -3.4 -21.6 0 -21.6C3.4 -21.6 8 -20 13 -14C7.6 -16.8 4 -17.2 0 -17.2C-4 -17.2 -7.6 -16.8 -13 -14Z", ...METAL, { giro: 90, dentro: "M-8.6 -17.6C-4 -19.8 4 -19.8 8.6 -17.6" })}</g>`);
    const pala = enAro(-53, 99, `<g transform="rotate(8)">${mango(13)}${tela("M-4 -12H4C4.6 -17 3.2 -21 0 -23.6C-3.2 -21 -4.6 -17 -4 -12Z", ...METAL, { dentro: "M0 -13.6V-20", clara: "#ffffff" })}</g>`);
    const brocha = enAro(52, 99, `<g transform="rotate(8)">${mango(10)}<path d="M-3.2 -9.6H3.2V-13.4H-3.2Z" fill="#e0a83e" stroke="#5a3a08" stroke-width="1" stroke-linejoin="round"/><path d="M-3.2 -13.4C-3.8 -16.8 -3.2 -19.6 -1.8 -21.8L-0.6 -19.8L0.6 -22.2L1.8 -19.8C3.2 -18.4 3.6 -16 3.2 -13.4Z" fill="#8a5a34" stroke="#3e2208" stroke-width="1" stroke-linejoin="round"/><path d="M-1.6 -14.4V-19M1.6 -14.4V-18" stroke="#d8a878" ${PUNTADAS}/></g>`);
    const helecho = (alto, giro, retraso) => {
      const hojas = Array.from({ length: 6 }, (_, i) => { const [y, l] = [-3 - i * (alto / 7), 6.8 - i * 0.9]; return `M0 ${f(y)}Q${f(l * 0.7)} ${f(y - 2.6)} ${f(l)} ${f(y + 0.4)}Q${f(l * 0.5)} ${f(y + 1.8)} 0 ${f(y + 1.2)}ZM0 ${f(y)}Q${f(-l * 0.7)} ${f(y - 2.6)} ${f(-l)} ${f(y + 0.4)}Q${f(-l * 0.5)} ${f(y + 1.8)} 0 ${f(y + 1.2)}Z`; }).join("");
      const planta = `<path d="M0 4V${-alto}" stroke="#1f4a24" stroke-width="2" stroke-linecap="round"/>${tela(hojas, "#5fae5a", "#1f4a24", { giro: 20, ancho: 0.8 })}`;
      return `<g transform="rotate(${giro})">${quieto ? planta : `<g class="ruleta-cuelga" style="animation-delay: ${retraso}s">${planta}</g>`}</g>`;
    };
    const helechos = [[129, 17, -16, 0], [135, 22, 2, -1.1], [141, 16, 18, -2], [220, 15, -18, -0.6], [226, 21, 0, -1.6], [232, 17, 16, -2.6]].map(([g, alto, giro, r]) => enAro(g, 98, helecho(alto, giro, r))).join("");
    const grietas = [[58, 1], [93, -1], [128, 1], [161, -1], [183, 1], [229, -1]].map(([g, s]) => `M${p(g, 99)}L${p(g + s * 1.4, 96.6)}L${p(g - s * 0.4, 95)}L${p(g + s * 1.2, 92.6)}`).join("");
    return `${helechos}${pico}${pala}${brocha}<polygon points="${roca}" fill="${aro}" stroke="${BORDE}" stroke-width="1.6" stroke-linejoin="round"/><path d="${estrato(97.4, 0.6, 0)}" stroke="#ffe0a8" ${PUNTADAS}/><path d="${estrato(93.6, 0.8, 2)}" fill="none" stroke="#a5683a" stroke-width="4.6"/><path d="${estrato(89.4, 0.6, 4)}" fill="none" stroke="#85502e" stroke-width="5.4"/>${saten(92.6, 12, "#ffd8a0", 0.3)}<path d="${estrato(91.6, 0.7, 3)}" stroke="#d89a5c" ${PUNTADAS}/>
      <g fill="#e8b878">${Array.from({ length: 34 }, (_, i) => enAro(i * 10.6 + 5 * azar(i + 300), 88.4 + 10 * azar(i + 340), `<ellipse rx="${f(0.6 + 0.6 * azar(i + 380))}" ry="0.5"/>`)).join("")}</g>
      <path d="${grietas}" fill="none" stroke="#5e3a1e" stroke-width="0.9" stroke-linecap="round" stroke-linejoin="round"/>${restos}${esqueleto}${calavera}
      ${borde(86.4, BORDE)}${defsHilo()}`;
  }
  if (forma === "circo") {
    // Circo: la carpa a rayas alrededor, con su borde de ondas y sus estrellas; una luz que corre por la lona, y cuatro
    // banderines que ondean por detrás
    const lona = (k) => {
      const [a, b, c] = [k * 15 - 7.5, k * 15, k * 15 + 7.5];
      return `M${p(a, 87)}L${p(a, 95.8)}C${p(a + 0.6, 99.4)} ${p(b - 2.4, 99.6)} ${p(b, 99.2)}C${p(b + 2.4, 99.6)} ${p(c - 0.6, 99.4)} ${p(c, 95.8)}L${p(c, 87)}A87 87 0 0 0 ${p(a, 87)}Z`;
    };
    const rayas = Array.from({ length: 24 }, (_, k) => `<path d="${lona(k)}" fill="${k % 2 ? "#fff4dc" : "#e0313f"}" stroke="${k % 2 ? "#b89a6a" : "#7a0f1a"}" stroke-width="0.9" stroke-linejoin="round"/>`).join("");
    const puntadas = Array.from({ length: 24 }, (_, k) => `<path d="M${p(k * 15 - 5.6, 95.6)}Q${p(k * 15, 98.8)} ${p(k * 15 + 5.6, 95.6)}" stroke="${k % 2 ? "#c9985a" : "#ffd0d2"}"/>`).join("");
    const luz = quieto ? "" : Array.from({ length: 24 }, (_, k) => `<path class="ruleta-pixel-luz" style="animation-duration: 3.6s; animation-delay: ${f((k * 3.6) / 24 - 3.6)}s" d="${lona(k)}" fill="#fff3a0"/>`).join("");
    const adornos = Array.from({ length: 24 }, (_, k) => enAro(k * 15, 92, k % 2
      ? `<polygon points="0 -3.4 2.2 0 0 3.4 -2.2 0" fill="#2f6fd0" stroke="#14306a" stroke-width="0.9" stroke-linejoin="round"/><polygon points="0 -3.4 2.2 0 0 3.4 -2.2 0" fill="${hilo(0)}"/>`
      : `<g${quieto ? "" : ` class="ruleta-florece" style="animation-duration: 1.8s; animation-delay: ${f(-(k % 4) * 0.45)}s"`}><polygon points="${puntas(5, 4.1, 1.9)}" fill="#ffd23f" stroke="#8a5c08" stroke-width="1" stroke-linejoin="round"/><polygon points="${puntas(5, 4.1, 1.9)}" fill="${hilo(45)}"/></g>`)).join("");
    const banderines = [[38, "#2f6fd0", "#14306a", 1], [56, "#ffd23f", "#8a5c08", 1], [-38, "#ffd23f", "#8a5c08", -1], [-56, "#2f6fd0", "#14306a", -1]].map(([g, color, oscuro, lado], k) => enAro(g, 96,
      `<path d="M0 0V-19" stroke="#5a3410" stroke-width="2.6" stroke-linecap="round"/><path d="M0 0V-19" stroke="#e0b060" stroke-width="1.2" stroke-linecap="round"/>
       <g transform="translate(0 -18)"><g${quieto ? "" : ` class="ruleta-mece" style="animation-duration: 1.4s; animation-delay: ${f(-k * 0.5)}s"`}>${tela(`M0 -0.4Q${lado * 5} -2 ${lado * 13} 3.6Q${lado * 6} 5 0 8Z`, color, oscuro, { giro: 20, ancho: 1.2, dentro: `M${lado * 1.4} 1.4Q${lado * 5} 0.4 ${lado * 10} 3.4Q${lado * 5} 4 ${lado * 1.4} 6` })}</g></g>
       <circle cy="-19.6" r="1.7" fill="#ffe680" stroke="#8a5c08" stroke-width="0.7"/>`)).join("");
    return `${banderines}${rayas}${luz}${saten(91.2, 8.6, "#ffffff", 0.26)}<g ${PUNTADAS}>${puntadas}</g>${adornos}
      ${canto(86.8, 3, "#8a5c08")}${cosido(86.8, "#fff0a0")}${defsHilo()}`;
  }
  if (forma === "halloween") {
    // Halloween: un aro de noche con telarañas, calabazas que se encienden por turnos, arañitas que se descuelgan y la luna
    // asomando por detrás. Los murciélagos dan vueltas alrededor (extrasDeDiseno; en la miniatura, quietos al lado)
    const radios = Array.from({ length: 48 }, (_, i) => `M${p(i * 7.5, 87)}L${p(i * 7.5, 98)}`).join("");
    const tela = [90, 93.4, 96.8].map((r) => Array.from({ length: 48 }, (_, i) => `${i ? "" : `M${p(0, r)}`}Q${p(i * 7.5 + 3.75, r - 1.5)} ${p((i + 1) * 7.5, r)}`).join("")).join("");
    const calabaza = (k) => {
      const cara = `<path d="M-3 -1L-1.9 -2.8L-0.8 -1ZM0.8 -1L1.9 -2.8L3 -1ZM-3 0.6L-1.9 1.5L-1 0.8L0 1.7L1 0.8L1.9 1.5L3 0.6C2.4 3 -2.4 3 -3 0.6Z"`;
      return `<path d="M-0.8 -3.8C-0.8 -5.2 0 -5.8 1.6 -6L1.4 -4.8L0.9 -3.8Z" fill="#6a9a3a" stroke="#1f3a0c" stroke-width="0.6" stroke-linejoin="round"/>
        <ellipse cx="-2.9" rx="2.8" ry="3.9" fill="#f08420" stroke="#6a2a04" stroke-width="0.9"/><ellipse cx="2.9" rx="2.8" ry="3.9" fill="#f08420" stroke="#6a2a04" stroke-width="0.9"/><ellipse rx="2.9" ry="4.3" fill="#ff9c3a" stroke="#6a2a04" stroke-width="0.9"/><ellipse rx="5.4" ry="3.9" fill="${hilo(90)}"/>
        ${cara} fill="#4a1a04"/>${quieto ? `${cara} fill="#ffe14d"/>` : `<g class="ruleta-titila" style="animation-duration: 3.2s; animation-delay: ${f(-k * 0.8)}s">${cara} fill="#ffe14d"/></g>`}`;
    };
    const arana = (k) => {
      const patas = [-1, 1].map((l) => `M${l * 1.4} -0.6L${l * 3.4} -2.2L${l * 4.2} -0.6M${l * 1.6} 0.2L${l * 3.8} 0.2L${l * 4.4} 1.8M${l * 1.3} 1L${l * 3} 2.2L${l * 3.2} 3.8`).join("");
      const bicho = `<path d="M0 -5.6V-2" stroke="#d8c8f0" stroke-width="0.6"/><path d="${patas}" fill="none" stroke="#b6f06a" stroke-width="0.75" stroke-linecap="round" stroke-linejoin="round"/><circle r="2.3" fill="#7fc83a" stroke="#234a0c" stroke-width="0.9"/><circle r="2.2" fill="${hilo(45)}"/><circle cx="-0.8" cy="0.5" r="0.55" fill="#1a0f28"/><circle cx="0.8" cy="0.5" r="0.55" fill="#1a0f28"/>`;
      return `<g transform="rotate(180) scale(0.94)">${quieto ? bicho : `<g class="ruleta-mece" style="animation-delay: ${f(-k * 0.7)}s">${bicho}</g>`}</g>`;
    };
    const cosas = Array.from({ length: 12 }, (_, k) => enAro(k * 30, 92.6, k % 2 ? arana(k) : calabaza(k))).join("");
    const luna = `<g transform="translate(-79 -77)"><circle r="17" fill="#ffe9a8" stroke="#b8903a" stroke-width="1.4"/><circle r="16.4" fill="${hilo(45, "#e0b860")}"/><circle r="13.8" stroke="#b8903a" ${PUNTADAS}/>
      <circle cx="-6" cy="-5" r="3" fill="#f0d080"/><circle cx="3" cy="-9" r="1.8" fill="#f0d080"/><circle cx="-9" cy="4" r="2" fill="#f0d080"/></g>`;
    const posados = quieto ? `<g transform="translate(124 -56) scale(1.5)">${MURCIELAGO_DIBUJO}</g><g transform="translate(-126 50) scale(1.2)">${MURCIELAGO_DIBUJO}</g>` : "";
    return `${luna}${posados}<circle r="99" fill="${aro}"/>${saten(92.6, 12.8, "#a07ad8", 0.28)}${canto(98.6, 1.8, "#0f0718")}
      <path d="${radios}${tela}" fill="none" stroke="#a888d8" stroke-width="0.7" stroke-linejoin="round" stroke-dasharray="1.7 0.8"/>
      ${cosido(97.4, "#ff9a3a")}${cosas}
      ${borde(86.4, "#0f0718")}${defsHilo()}`;
  }
  if (forma === "koi") {
    // Estanque koi: el aro es el agua (del tamaño de los demás: 2026-12-16, se había ido de ancho), con sus piedras en la
    // orilla de fuera; las carpas dan la vuelta nadando, con su sombra en el fondo, y los nenúfares flotan entre las piedras.
    // Por detrás, en las esquinas, juncos
    const azar = azarFijo(8.1);
    const piedra = (g, radio, rx, ry, k) => enAro(g, radio, `<ellipse rx="${f(rx)}" ry="${f(ry)}" fill="${["#a9b2b4", "#c6ccca", "#8d989c", "#b8b4a4", "#9aa69a"][Math.floor(azar(k + 120) * 5)]}" stroke="#4a5458" stroke-width="1"/><path d="M${f(-rx * 0.66)} 0H${f(rx * 0.66)}" stroke="#f2f6f2" ${PUNTADAS}/>`);
    const piedras = Array.from({ length: 52 }, (_, i) => piedra((i * 360) / 52 + 1.6 * azar(i + 30), 98.7 + 0.5 * azar(i + 200), 4.8 + 1.5 * azar(i), 1.7 + 0.5 * azar(i + 60), i)).join("");
    const ondas = (radio, n, desde) => Array.from({ length: n }, (_, i) => `M${p(desde + (i * 360) / n, radio)}Q${p(desde + (i * 360) / n + 2, radio - 1.1)} ${p(desde + (i * 360) / n + 4, radio)}T${p(desde + (i * 360) / n + 8, radio)}`).join("");
    // Una carpa vista desde arriba (mira hacia donde gira: a la derecha, arriba del todo), con la cola y las aletas que se mueven
    const carpa = (color, mancha, oscuro, retraso) => {
      const cola = `<path d="M1 0C-1.6 -0.6 -3.6 -2.8 -5.6 -2.6C-4.8 -1.2 -4.8 1.2 -5.6 2.6C-3.6 2.8 -1.6 0.6 1 0Z" fill="${mancha}" stroke="${oscuro}" stroke-width="0.8" stroke-linejoin="round"/>`;
      return `<g transform="scale(1.1)"><ellipse cx="0.2" cy="1.2" rx="7" ry="2.5" fill="#0c4450" opacity="0.4"/>
      <g transform="translate(-4.6 0)"><g${quieto ? "" : ` class="ruleta-mece" style="animation-duration: 0.9s; animation-delay: ${retraso}s"`}>${cola}</g></g>
      <path d="M2 -2C1.4 -3.8 0 -4.2 -1.4 -3.8L-0.6 -1.8ZM2 2C1.4 3.8 0 4.2 -1.4 3.8L-0.6 1.8Z" fill="${mancha}" stroke="${oscuro}" stroke-width="0.8" stroke-linejoin="round"/>
      <path d="M7 0C6.4 -2 3.6 -2.7 1 -2.5C-2 -2.2 -4 -0.9 -5 0C-4 0.9 -2 2.2 1 2.5C3.6 2.7 6.4 2 7 0Z" fill="${color}" stroke="${oscuro}" stroke-width="0.9"/>
      <path d="M3.6 -2.2C4.6 -1 4.4 1 3.4 1.6C2 1.4 1.8 -1.4 3.6 -2.2ZM-0.4 -1.9C0.8 -1.2 0.6 1.2 -0.8 1.8C-2.6 1.2 -2.6 -1 -0.4 -1.9Z" fill="${mancha}"/><path d="M7 0C6.4 -2 3.6 -2.7 1 -2.5C-2 -2.2 -4 -0.9 -5 0C-4 0.9 -2 2.2 1 2.5C3.6 2.7 6.4 2 7 0Z" fill="${hilo(70)}"/>
      <circle cx="5.2" cy="-1.2" r="0.45" fill="#1a1410"/><circle cx="5.2" cy="1.2" r="0.45" fill="#1a1410"/></g>`;
    };
    const [BLANCA, NARANJA, ORO] = [["#fffaf0", "#f2602c", "#7a2a10"], ["#ff8a3a", "#fff4e0", "#7a2f08"], ["#ffd65a", "#f2a51c", "#7a5208"]];
    const peces = [[20, BLANCA], [72, NARANJA], [118, ORO], [176, BLANCA], [226, NARANJA], [270, BLANCA], [322, ORO]].map(([g, color], k) => enAro(g, 91.6 + (k % 2 ? 0.7 : -0.5), carpa(...color, f(-k * 0.23)))).join("");
    const hoja = (giro, e) => `<g transform="rotate(${giro}) scale(${e})">${tela("M0 0L2.6 -2.9A3.9 3.9 0 1 1 -0.8 -3.8Z", "#5fb04a", "#1f5a24", { giro: 20, ancho: 1 })}<path d="M0 0L-3 1.2M0 0L0.6 3M0 0L3 1.2" stroke="#d8f5b0" stroke-width="0.7" stroke-dasharray="1.2 0.8" stroke-linecap="round"/></g>`;
    const nenufares = [[8, 95.6, 0.95], [67, 95.8, 0.9], [112, 95.6, 1], [172, 95.8, 0.85], [203, 95.6, 1], [248, 95.8, 0.9], [308, 95.6, 1]].map(([g, r, e], k) => enAro(g, r, hoja(k * 77, e))).join("");
    const juncos = [-51, -45, -38, 39, 45, 52].map((g, k) => {
      const alto = [14, 20, 15, 16, 21, 14][k];
      const junco = `<path d="M0 2V${-alto}" stroke="#1f4a1c" stroke-width="2.2" stroke-linecap="round"/><path d="M0 2V${-alto}" stroke="#6fa83e" stroke-width="1.1" stroke-linecap="round"/><rect x="-1.8" y="${-alto - 1}" width="3.6" height="8.6" rx="1.8" fill="#8a5228" stroke="#3e2008" stroke-width="1"/><path d="M0 ${-alto + 0.4}V${-alto + 6.4}" stroke="#e0a870" ${PUNTADAS}/><path d="M0 0Q${k % 2 ? 6 : -6} -6 ${k % 2 ? 7 : -7} -13" fill="none" stroke="#1f4a1c" stroke-width="2"/><path d="M0 0Q${k % 2 ? 6 : -6} -6 ${k % 2 ? 7 : -7} -13" fill="none" stroke="#8cc455" stroke-width="1"/>`;
      return enAro(g, 97, quieto ? junco : `<g class="ruleta-cuelga" style="animation-delay: ${f(-k * 0.8)}s">${junco}</g>`);
    }).join("");
    return `${juncos}<circle r="99.4" fill="#5a6468"/><circle r="98" fill="${aro}"/><circle r="92" fill="none" stroke="#2b96a0" stroke-width="6.4"/>${saten(92, 11, "#bfeee6", 0.28)}
      <g stroke="#a8f0e8" ${PUNTADAS}><path d="${ondas(95.4, 8, 0)}"/><path d="${ondas(89, 9, 20)}"/></g>
      ${quieto ? peces : `<g class="ruleta-viento" style="animation-duration: 34s">${peces}</g>`}${piedras}${nenufares}
      ${borde(86.4, "#123f48")}${defsHilo()}`;
  }
  if (forma === "tren") {
    // Tren: la vía da la vuelta al aro, con su cielo, sus lomas y sus nubes; una locomotora con sus vagones la recorre
    // echando humo y pasa por dos túneles. Por fuera, en las esquinas, abetos, una casa, un molino y la estación
    const cielo = `<circle r="99" fill="${aro}" stroke="#2a1a10" stroke-width="1.4"/><circle r="97.4" fill="#aee2f6"/>${saten(94.6, 5.6, "#ffffff", 0.4)}`;
    const lomas = [...Array.from({ length: 180 }, (_, i) => p(i * 2, 92.2 + 1.6 * Math.sin(i * 0.28) + 1.1 * Math.sin(i * 0.63)))].join(" ");
    const nubes = [20, 64, 112, 158, 206, 244, 296, 340].map((g, k) => enAro(g, 95.2, `<path transform="scale(${k % 2 ? 0.8 : 1})" d="M-3.6 0.9C-5 0.6 -4.6 -1 -3.2 -0.8C-2.8 -2.3 -0.6 -2.3 -0.2 -1.2C0.8 -2.2 2.8 -1.6 2.6 -0.4C4.2 -0.5 4.2 0.9 3 0.9Z" fill="#ffffff" stroke="#5f9cb8" stroke-width="0.8"/><path transform="scale(${k % 2 ? 0.8 : 1})" d="M-3 0H2.4" stroke="#8fc4dc" ${PUNTADAS}/>`)).join("");
    const traviesas = `<path d="${Array.from({ length: 90 }, (_, i) => `M${p(i * 4, 87.2)}L${p(i * 4, 89.4)}`).join("")}" stroke="#6a4420" stroke-width="1.7"/>`;
    const rueda = (x, r = 1.35) => `<circle cx="${x}" cy="${-r}" r="${r}" fill="#4a4450" stroke="#1c1820" stroke-width="0.6"/><circle cx="${x}" cy="${-r}" r="0.45" fill="#f0d080"/>`;
    const vagon = (color, oscuro, dentro) => `<path d="M-8.4 -1.9H-6.4M6.4 -1.9H8.4" stroke="#2a2430" stroke-width="1"/>${tela("M-6.4 -6.6H6.4L5.8 -1.6H-5.8Z", color, oscuro, { giro: 90, ancho: 0.9, dentro: "M-4.8 -2.6H4.8" })}${dentro}${rueda(-3.6)}${rueda(3.6)}`;
    const carbon = `<path d="M-5.4 -6.6C-4.6 -8.4 -3 -7.8 -2.4 -8.4C-1 -9.2 0.4 -8 1.6 -8.6C3.4 -9 4.6 -8 5.4 -6.6Z" fill="#3a3540" stroke="#16121a" stroke-width="0.7" stroke-linejoin="round"/>`;
    const ventanas = (color) => [-4.2, -1.3, 1.6].map((x) => `<rect x="${x}" y="-5.5" width="2.2" height="2" rx="0.3" fill="#e8f8ff" stroke="${color}" stroke-width="0.4"/>`).join("");
    const techo = (color, borde) => `<path d="M-6.8 -6.4Q-6.4 -8 -5 -8H5Q6.4 -8 6.8 -6.4Z" fill="${color}" stroke="${borde}" stroke-width="0.7" stroke-linejoin="round"/>`;
    const humo = quieto ? `<g fill="#ffffff" stroke="#8a94a0" stroke-width="0.6"><circle cx="1.2" cy="-10" r="1.6"/><circle cx="-2" cy="-10.6" r="2.1"/></g>`
      : [0, 1, 2].map((k) => `<g transform="translate(3.6 -8.4)"><circle class="ruleta-humo" style="animation-delay: ${f(-k * 0.7)}s" r="2" fill="#ffffff" stroke="#8a94a0" stroke-width="0.6"/></g>`).join("");
    const locomotora = `${humo}<path d="M8.4 -1.2L6.4 -3.4V-1.2Z" fill="#ffd23f" stroke="#6a4a08" stroke-width="0.6" stroke-linejoin="round"/>
      <path d="M2.6 -6V-8.4H2L2.2 -9.4H5L5.2 -8.4H4.6V-6Z" fill="#3a3540" stroke="#16121a" stroke-width="0.6" stroke-linejoin="round"/>
      <rect x="-2.6" y="-6.4" width="9.4" height="4.6" rx="1.6" fill="#d8303c" stroke="#6a0c14" stroke-width="0.9"/><rect x="-2.6" y="-6.4" width="9.4" height="4.6" rx="1.6" fill="${hilo(90)}"/><path d="M0.6 -6.2V-2M3.4 -6.2V-2" stroke="#ffd23f" stroke-width="0.7"/>
      ${tela("M-7 -1.8V-8.4H-1.6V-1.8Z", "#b01e2c", "#6a0c14", { giro: 0, ancho: 0.9 })}<rect x="-5.8" y="-7.2" width="3" height="2.4" rx="0.3" fill="#fff2b0" stroke="#6a0c14" stroke-width="0.4"/>
      <path d="M-7.9 -8.3H-0.8" stroke="#3a3540" stroke-width="1.3" stroke-linecap="round"/><circle cx="7" cy="-5.2" r="0.8" fill="#ffe680" stroke="#6a4a08" stroke-width="0.4"/>${rueda(-4.6, 1.9)}${rueda(0.4)}${rueda(4)}`;
    const VAGONES = [
      vagon("#4a5a70", "#1c2430", carbon), vagon("#2f8fd0", "#123f66", ventanas("#123f66") + techo("#f6f0e0", "#8a7a5a")),
      vagon("#f2b02c", "#7a5008", ventanas("#7a5008") + techo("#d8303c", "#6a0c14")), vagon("#4fa83a", "#1f5214", ventanas("#1f5214") + techo("#f6f0e0", "#8a7a5a"))
    ];
    const CADA = 10.4;
    const tren = enAro(0, 89.8, locomotora) + VAGONES.map((v, k) => enAro(-(k + 1) * CADA, 89.8, v)).join("");
    // Los túneles: un monte con su nieve que tapa la vía, y una boca de piedra a cada lado
    const tunel = [90, 270].map((g) => {
      const monte = [[-10, 88.4], [-9, 92], [-6.4, 93.4], [-4, 96.6], [-1.4, 96], [1.6, 98.8], [4, 96.4], [6.6, 94.4], [9, 92.4], [10, 88.4]];
      return `${tela(`M${monte.map(([a, r]) => p(g + a, r)).join("L")}Z`, "#8a7a6a", "#3a2e24", { giro: 30 })}
        <polygon points="${[[-0.4, 96.7], [1.6, 98.8], [3.4, 97], [2.6, 96.2], [1.4, 96.9], [0.6, 95.9]].map(([a, r]) => p(g + a, r)).join(" ")}" fill="#ffffff" stroke="#9ab4c4" stroke-width="0.5" stroke-linejoin="round"/>
        <path d="M${p(g - 5.6, 92)}L${p(g - 4.2, 93.4)}M${p(g + 3.6, 93.2)}L${p(g + 5.4, 92)}M${p(g - 1, 92.6)}L${p(g + 0.8, 94)}" stroke="#e0d0b8" ${PUNTADAS}/>
        ${[-10, 10].map((a) => enAro(g + a, 88.4, `<rect x="-1.5" y="-9" width="3" height="10" rx="1.2" fill="#c8bca8" stroke="#3a2e24" stroke-width="0.8"/><path d="M-1.4 -6H1.4M-1.4 -3H1.4" stroke="#3a2e24" stroke-width="0.5"/>`)).join("")}`;
    }).join("");
    const abeto = (x, e) => `<g transform="translate(${x} 1) scale(${e})"><path d="M0 1V-4" stroke="#5a3410" stroke-width="2.2"/>${[[-3, 6], [-7.4, 5], [-11.2, 3.8]].map(([y, w]) => tela(`M${-w} ${y}L0 ${y - 7}L${w} ${y}Z`, "#3f9a4e", "#14461f", { giro: 60, ancho: 1.1, dentro: `M${-w + 2.2} ${y - 1.4}H${w - 2.2}`, clara: "#b8f0b0" })).join("")}</g>`;
    const casa = `${tela("M-6 1V-8H6V1Z", "#ffe6b8", "#6a4420", { tono: "#d8a868" })}${tela("M-8 -7.4L0 -14.4L8 -7.4Z", "#d8504a", "#6a1814", { giro: 90, dentro: "M-4.8 -8.8H4.8" })}<rect x="-1.6" y="-4.6" width="3.4" height="5.6" fill="#8a5228" stroke="#4a2408" stroke-width="0.6"/><rect x="-4.8" y="-5.6" width="2.2" height="2.2" fill="#9fdcf6" stroke="#6a4420" stroke-width="0.5"/>`;
    const aspas = `<path d="M-0.9 0L-1.6 -10H1.6L0.9 0ZM0 -0.9L10 -1.6V1.6L0 0.9ZM-0.9 0L-1.6 10H1.6L0.9 0ZM0 -0.9L-10 -1.6V1.6L0 0.9Z" fill="#fffaf0" stroke="#6a5a40" stroke-width="0.7" stroke-linejoin="round"/><circle r="1.3" fill="#ffd23f" stroke="#6a4a08" stroke-width="0.6"/>`;
    const molino = `${tela("M-5 1L-3 -13H3L5 1Z", "#f2e2c4", "#6a4a20", { tono: "#c9a468", dentro: "M-3.2 -1.4H3.2M-2.6 -6H2.6", clara: "#b88a4a" })}${tela("M-4 -12.6Q0 -18 4 -12.6Z", "#b8503a", "#5a1c10", { giro: 90 })}<g transform="translate(0 -12.4)">${quieto ? `<g transform="rotate(25)">${aspas}</g>` : `<g class="ruleta-viento" style="animation-duration: 7s">${aspas}</g>`}</g>`;
    const estacion = `${tela("M-9 1V-6.4H9V1Z", "#f6d8a0", "#6a4420", { tono: "#c98f48" })}${tela("M-11 -6H11L8.4 -10H-8.4Z", "#3f7fb8", "#14385a", { giro: 90, dentro: "M-8 -7.6H8" })}<path d="M-3.4 -9.6V-15H3.4V-9.6Z" fill="#ffe6b8" stroke="#6a4420" stroke-width="0.8"/><path d="M-4.6 -14.6L0 -18.4L4.6 -14.6Z" fill="#d8504a" stroke="#6a1814" stroke-width="0.8" stroke-linejoin="round"/><circle cy="-12.2" r="1.9" fill="#ffffff" stroke="#4a2c10" stroke-width="0.6"/><path d="M0 -13.3V-12.2H0.9" fill="none" stroke="#4a2c10" stroke-width="0.5"/><rect x="-6.6" y="-4.4" width="3" height="5.2" fill="#8a5228"/><rect x="3" y="-4.4" width="3.6" height="2.6" fill="#9fdcf6" stroke="#6a4420" stroke-width="0.5"/>`;
    const pueblo = [[36, abeto(-3, 0.95) + abeto(5, 0.75)], [47, casa], [57, abeto(0, 0.85)], [128, abeto(0, 0.9)], [138, molino], [148, abeto(0, 0.75)], [215, abeto(0, 0.8)], [226, casa], [237, abeto(0, 0.9)], [306, abeto(0, 0.85)], [317, estacion], [328, abeto(1, 0.8)]]
      .map(([g, dibujo]) => enAro(g, 98, dibujo)).join("");
    return `${pueblo}${cielo}<polygon points="${lomas}" fill="#86cc6a" stroke="#3f8a34" stroke-width="1" stroke-linejoin="round"/>${saten(91.4, 3.4, "#e8ffd0", 0.4)}${nubes}
      <circle r="89.6" fill="#b89a6a" stroke="#6a5030" stroke-width="0.8"/>${saten(88.4, 2.4, "#fff0cc", 0.3)}${traviesas}<circle r="89.7" fill="none" stroke="#3c4250" stroke-width="1.3"/>${cosido(89.7, "#d8e0ec")}
      ${quieto ? `<g transform="rotate(38)">${tren}</g>` : `<g class="ruleta-viento" style="animation-duration: 22s">${tren}</g>`}${tunel}
      ${borde(86.4, "#2a1a10")}${defsHilo()}`;
  }
  // Un borde que se hincha con suavidad en las cuatro esquinas, de una sola pieza con el aro (Poké Ball y Neón; 2026-12-17: los
  // adornos de las esquinas, integrados y no pegados). El cuadrante k (0 = arriba a la derecha), a ese radio y con ese alto
  const hinchado = (d, alto, ancho, caida) => alto * Math.exp(-((Math.abs(d) / ancho) ** caida));
  const cuadrante = (k, radio, alto, { ancho = 12.4, caida = 2, margen = 0 } = {}) => {
    const c = 45 + k * 90;
    const puntos = Array.from({ length: 19 }, (_, i) => -27 + i * 3).map((d) => enAngulo(c + d, radio + hinchado(d, alto, ancho, caida)));
    const entre = puntos.slice(1, -1).map(([x, y], i) => `Q${f(x)} ${f(y)} ${f((x + puntos[i + 2][0]) / 2)} ${f((y + puntos[i + 2][1]) / 2)}`).join("");
    const arco = (hasta) => `A${radio} ${radio} 0 0 1 ${hasta}`;
    return `${p(c - 45 + margen, radio)}${arco(p(c - 27, radio))}L${puntos[0].map(f).join(" ")}${entre}L${puntos[18].map(f).join(" ")}${arco(p(c + 45 - margen, radio))}`;
  };
  const contorno = (radio, alto, forma_) => `M${[0, 1, 2, 3].map((k) => cuadrante(k, radio, alto, forma_)).join("L")}Z`;
  if (forma === "bolas") {
    // Poké Ball (rehecha 2026-12-17): el aro entero es una Poké Ball estirada (por dentro, la mitad blanca; la banda negra; por
    // fuera, la tapa) y en cada esquina la tapa se abomba y es la de una Ball distinta: Poké, Super, Ultra y Master, con su
    // dibujo y su botón sobre la banda. Los botones se encienden y saltan estrellas por turnos (css/ruleta.css: .ruleta-capturado).
    // Bordada: cada tapa, de satén, con su costura todo alrededor; los dibujos, parches cosidos; la banda y el canto, de hilo negro
    const N = "#24202b";
    const parche = (d, color, oscuro, giro, dentro, clara) => `<path d="${d}" fill="${color}" stroke="${oscuro}" stroke-width="1.5" stroke-linejoin="round"/><path d="${d}" fill="${hilo(giro)}"/><path d="${dentro}" stroke="${clara}" ${PUNTADAS}/>`;
    const punto = (x) => `<g transform="translate(${x} -11.8)"><circle r="5.2" fill="#ff7ac0" stroke="#a82a70" stroke-width="1.4"/><circle r="4.5" fill="${hilo(20)}"/><circle r="3" stroke="#ffe0f0" ${PUNTADAS}/></g>`;
    const LETRA = "M-4.6 -10.6V-20.6L0 -15L4.6 -20.6V-10.6";
    const TAPAS = [
      ["#3f82e4", "#123f86", "#d8e8ff", `${parche("M6 -27L15.4 -21.6L13.6 -2L5 -7.4Z", "#f04438", "#96160e", 0, "M7.6 -23.8L13.4 -20.4L12.1 -5.6L6.9 -8.8Z", "#ffd8d2")}${parche("M-6 -27L-15.4 -21.6L-13.6 -2L-5 -7.4Z", "#f04438", "#96160e", 0, "M-7.6 -23.8L-13.4 -20.4L-12.1 -5.6L-6.9 -8.8Z", "#ffd8d2")}`],
      ["#4a4756", "#14121a", "#b8b4c8", parche("M-13.6 -22.4L-7.4 -25.6V-19H7.4V-25.6L13.6 -22.4V-1H7.4V-12.6H-7.4V-1H-13.6Z", "#ffd23a", "#946004", 0, "M-10.6 -2.8V-21.4M10.6 -2.8V-21.4M-7.4 -15.8H7.4", "#fff8d8")],
      ["#8a50d6", "#431a82", "#ecdcff", `${punto(-13.8)}${punto(13.8)}<path d="${LETRA}" fill="none" stroke="#431a82" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/><path d="${LETRA}" fill="none" stroke="#ffffff" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/><path d="${LETRA}" stroke="#b49ad8" ${PUNTADAS}/>`],
      ["#f04438", "#96160e", "#ffdcd6", `<path d="M-15 -8.4C-14.4 -14.6 -10.4 -19 -4.6 -21" fill="none" stroke="#ffffff" stroke-width="3.6" stroke-linecap="round"/><path d="M-15 -8.4C-14.4 -14.6 -10.4 -19 -4.6 -21" stroke="#e08a80" ${PUNTADAS}/><circle cx="0.8" cy="-22" r="1.8" fill="#ffffff"/>`]
    ];
    const tapas = TAPAS.map(([color, oscuro, clara, dibujo], k) => `<path d="M0 0L${cuadrante(k, 99, 23)}Z" fill="${color}"/><path d="M0 0L${cuadrante(k, 99, 23)}Z" fill="${hilo(k % 2 ? 45 : -45)}"/><path d="M${cuadrante(k, 98, 22.6)}" fill="none" stroke="${oscuro}" stroke-width="2.2"/>
      <path d="M${cuadrante(k, 95.8, 21.4, { margen: 5.4 })}" stroke="${clara}" ${PUNTADAS}/>${enAro(45 + k * 90, 92.2, dibujo)}`).join("");
    const turno = (k) => `style="animation-delay: ${f(-k * 1.5)}s"`;
    const botones = TAPAS.map((_, k) => {
      const estrellas = [[-17, -28, 2.8], [0, -35, 3.6], [17, -28, 2.8]].map(([x, y, r]) => `<polygon transform="translate(${x} ${y})" points="${puntas(5, r, r * 0.45)}" fill="#ffe14d" stroke="#8a5a08" stroke-width="0.7" stroke-linejoin="round"/>`).join("");
      return enAro(45 + k * 90, 92.4, `<circle r="7.2" fill="${N}"/><circle r="5.2" fill="#fbf8f2"/><circle r="5.2" fill="${hilo(45, "#b8b2c4")}"/><circle r="3.9" stroke="#8f889e" ${PUNTADAS}/><circle r="2.2" fill="#ffffff" stroke="${N}" stroke-width="0.9"/>${quieto ? "" : `<circle class="ruleta-ventana" r="1.8" fill="#ff5a4a" style="animation-duration: 6s; animation-delay: ${f(-k * 1.5)}s"/><g class="ruleta-capturado" ${turno(k)}>${estrellas}</g>`}`);
    }).join("");
    // Los broches negros donde se juntan las cuatro tapas
    const broches = [0, 90, 180, 270].map((g) => enAro(g, 92.4, `<rect x="-4.8" y="-7.2" width="9.6" height="13.2" rx="1.8" fill="${N}"/><rect x="-3.2" y="-5.6" width="6.4" height="10" rx="0.9" stroke="#8f889e" ${PUNTADAS}/><circle r="1.9" fill="#fbf8f2"/>`)).join("");
    return `${tapas}<circle r="91.4" fill="#fbf8f2"/>${saten(88.8, 5, "#b8b2c4", 0.5)}<circle r="89.2" stroke="#a49db4" ${PUNTADAS}/>${canto(92.5, 3, N)}<path d="${contorno(99.4, 23)}" fill="none" stroke="${N}" stroke-width="1.6" stroke-linejoin="round"/>${canto(86.6, 2.4, N)}${broches}${botones}${defsHilo()}`;
  }
  if (forma === "nocturna") {
    // Noche estrellada (rehecha 2026-12-17: antes, estrellitas sueltas en un aro liso): el cuadro de Van Gogh. El cielo son
    // pinceladas que corren alrededor, cada fila a su paso, con remolinos y estrellas que giran; en las esquinas, el
    // pueblo con sus cipreses y las ventanas encendidas, la luna, el lucero y un remolino
    const pincelada = (r, color, grueso, trozos, dura, alReves) => {
      const aro = `<circle r="${r}" fill="none" stroke="${color}" stroke-width="${grueso}" stroke-linecap="round" stroke-dasharray="${trozos}"/>`;
      return quieto ? aro : `<g class="ruleta-viento" style="animation-duration: ${dura}s${alReves ? "; animation-direction: reverse" : ""}">${aro}</g>`;
    };
    const gira = (dura, dibujo, alReves) => (quieto ? dibujo : `<g class="ruleta-viento" style="animation-duration: ${dura}s${alReves ? "; animation-direction: reverse" : ""}">${dibujo}</g>`);
    // Un astro: el centro y, alrededor, anillos de pinceladas
    const astro = (r, centro, anillos) => anillos.map(([k, color, grueso, n], i) => gira(14 + i * 7, `<circle r="${f(r * k)}" fill="none" stroke="${color}" stroke-width="${f(r * grueso)}" stroke-linecap="round" stroke-dasharray="${f(((2 * Math.PI * r * k) / n) * 0.6)} ${f(((2 * Math.PI * r * k) / n) * 0.4)}"/>`, i % 2)).join("") + centro;
    const enXY = (x, y, dibujo) => `<g transform="translate(${f(x)} ${f(y)})">${dibujo}</g>`;
    const estrella = (g, radio, r) => enXY(...enAngulo(g, radio), `<circle r="${f(r * 1.5)}" fill="#2f5fb8"/>${astro(r, `<circle r="${f(r * 0.52)}" fill="#fff6c8" stroke="#e8a02c" stroke-width="${f(r * 0.16)}"/><circle r="${f(r * 0.5)}" fill="${hilo(45, "#e8a02c")}"/>`, [[0.94, "#ffd84a", 0.3, 8], [1.36, "#f6e6a0", 0.22, 11]])}`);
    const remolino = (g, r, lado) => enXY(...enAngulo(g, 93), `<g transform="rotate(${g}) scale(${lado} 1)">${[["#0f1c4e", 3.4], ["#bfe0f8", 1.7]].map(([color, grueso]) => `<path d="M${f(-r * 2.3)} ${f(r * 0.5)}C${f(-r * 1.4)} ${f(-r * 0.2)} ${f(-r)} ${f(-r * 0.95)} 0 ${f(-r * 0.95)}C${f(r * 1.2)} ${f(-r * 0.95)} ${f(r * 1.2)} ${f(r * 0.85)} 0 ${f(r * 0.85)}C${f(-r * 0.85)} ${f(r * 0.85)} ${f(-r * 0.8)} ${f(-r * 0.35)} ${f(r * 0.05)} ${f(-r * 0.3)}C${f(r * 0.5)} ${f(-r * 0.25)} ${f(r * 0.4)} ${f(r * 0.25)} ${f(r * 0.05)} ${f(r * 0.2)}" fill="none" stroke="${color}" stroke-width="${grueso}" stroke-linecap="round"/>`).join("")}</g>`);
    const cielo = (r) => `<circle r="${r}" fill="#2f5fb8" stroke="#0f1c4e" stroke-width="1.4"/><circle r="${r}" fill="${hilo(-45)}"/>`;
    const luna = enXY(74, -74, `${cielo(20)}${astro(11, "", [[1.6, "#8fc0ea", 0.16, 13], [1.34, "#f6e6a0", 0.2, 12], [1.08, "#ffd84a", 0.22, 10]])}<circle r="10" fill="#ffe26a"/><circle r="10" fill="${hilo(45)}"/><path d="M3.6 -9.2A9.8 9.8 0 1 0 8.8 4.4A7.8 7.8 0 1 1 3.6 -9.2Z" fill="#f2922a" stroke="#8a4a08" stroke-width="1" stroke-linejoin="round"/><path d="M-6.6 -2.4A7.4 7.4 0 0 0 -2 6.2" fill="none" stroke="#fff0b8" stroke-width="1.3" stroke-linecap="round" stroke-dasharray="2.4 1.8"/>`);
    const lucero = enXY(-75, 75, `${cielo(17)}${astro(9.6, `<circle r="5.4" fill="#fffbe0" stroke="#e8a02c" stroke-width="1.4"/>`, [[1.46, "#8fc0ea", 0.18, 12], [1.14, "#f6e6a0", 0.22, 11], [0.82, "#ffd84a", 0.22, 9]])}`);
    // El remolino grande: dos brazos que se enroscan, girando despacio
    const BRAZO = "M0 0C3.4 -3.6 8.6 -1.6 7.8 3.4C6.8 9.6 -2.6 11.4 -8 6.6C-14.6 0.6 -11.4 -10.6 -3 -13.6";
    const brazos = [0, 180].map((g) => `<g transform="rotate(${g})">${[["#0f1c4e", 4.4], [g ? "#8fc0ea" : "#f6e6a0", 2.6]].map(([color, grueso]) => `<path d="${BRAZO}" fill="none" stroke="${color}" stroke-width="${grueso}" stroke-linecap="round"/>`).join("")}</g>`).join("");
    const galaxia = enXY(75, 75, `${cielo(18)}${gira(26, brazos, true)}<circle r="2.6" fill="#fffbe0" stroke="#e8a02c" stroke-width="1"/>`);
    const ventana = (x, y, k, alta = 2.6) => `<rect x="${x}" y="${y}" width="2.4" height="${alta}" fill="#8a6a2a"/><rect${quieto ? "" : ` class="ruleta-ventana" style="animation-delay: ${f(-k * 1.3)}s"`} x="${x}" y="${y}" width="2.4" height="${alta}" fill="#ffe26a"/>`;
    const casa = (x, y, ancho, alto, tejado, k) => `${tela(`M${x} ${y}V${y - alto}H${x + ancho}V${y}Z`, "#4a6fb8", "#0a1234")}${tela(`M${x - 1.4} ${y - alto + 0.4}L${x + ancho / 2} ${y - alto - 5.4}L${x + ancho + 1.4} ${y - alto + 0.4}Z`, tejado, "#0a1234", { giro: 90 })}${ventana(x + 1.5, y - alto + 2, k)}${ventana(x + ancho - 3.9, y - alto + 2, k + 2)}`;
    // El pueblo, en su loma, con la torre de la iglesia y los cipreses: crece hacia fuera, como todo lo demás
    const cipres = (x, e) => `<g transform="translate(${x} 1) scale(${e})"><path d="M-6 2C-9 -4 -6 -9 -6 -14C-5 -20 -4 -25 -0.6 -33C1 -27 3 -23 3 -18C6 -13 5 -9 7 -5C8 -1 7 1 6 2Z" fill="#2a6a44" stroke="#08180f" stroke-width="1.3" stroke-linejoin="round"/><path d="M-3 0C-4 -7 -2 -12 -2 -18M2 0C3 -6 0 -11 0 -24" fill="none" stroke="#7abf5e" stroke-width="1.4" stroke-linecap="round" stroke-dasharray="5 2.4"/></g>`;
    const pueblo = enAro(315, 98, `${tela("M-36 5C-28 -2 -16 -6 0 -6C16 -6 28 -2 36 5Z", "#2a5a8a", "#0a1234", { giro: 20, dentro: "M-28 1.6C-20 -2.4 -12 -4 0 -4C12 -4 20 -2.4 28 1.6", clara: "#8fc0ea" })}${cipres(-17, 0.78)}${tela("M-4 -3V-18H4V-3Z", "#5a82c8", "#0a1234")}${tela("M-5.2 -17.4L0 -33L5.2 -17.4Z", "#27407e", "#0a1234", { giro: 90, dentro: "M0 -19V-28", clara: "#8fa8e0" })}${ventana(-1.2, -14.6, 0, 3.6)}
      ${casa(-13, -1, 9.6, 8, "#d8783a", 1)}${casa(5, -1, 10, 8, "#b8603a", 4)}${cipres(21, 0.5)}`);
    return `${lucero}${luna}${galaxia}${pueblo}<circle r="99" fill="#16285f"/>${saten(92.6, 12.8, "#6a8ee0", 0.3)}${canto(98.6, 1.8, "#0a1234")}
      ${pincelada(97, "#3a6fc8", 2, "9 3.2 5 3 13 3.4", 90)}${pincelada(94.4, "#8fc0ea", 1.7, "6 4 11 4.4 4 3.6", 70)}${pincelada(91.9, "#2f5fb8", 2, "12 3.4 6 3", 110, true)}${pincelada(89.4, "#5f9fe0", 1.7, "5 3.6 9 4 7 3.4", 80)}
      ${remolino(285, 4.6, 1)}${remolino(75, 4.6, -1)}${remolino(195, 4.2, 1)}
      ${[[0, 93, 3.6], [30, 92.6, 3.4], [105, 93, 4], [165, 92.6, 4], [255, 93, 4], [330, 92.6, 3.6]].map((d) => estrella(...d)).join("")}
      ${borde(86.4, "#0a1234", "#f2c53d")}${defsHilo()}`;
  }
  if (forma === "neon") {
    // Neón (rehecha 2026-12-17): un letrero de una pieza. El propio aro se hincha en las esquinas y el tubo cian de fuera lo sigue;
    // dentro de cada curva, entre los dos tubos, un dibujo de neón que parpadea a su aire, y la luz corre por todo el borde
    const [ROSA, CIAN, LIMA, SOL, VIOLETA, MANDARINA] = ["#ff3fc0", "#1fe8ff", "#8dff4a", "#ffe23a", "#a06cff", "#ff8a2a"];
    const tubo = (d, color, w = 1.7) => [[3.4, 0.18, color], [2.1, 0.4, color], [1, 1, color], [0.36, 1, "#ffffff"]]
      .map(([k, opaco, tono]) => `<path d="${d}" fill="none" stroke="${tono}" stroke-width="${f(w * k)}" stroke-linecap="round" stroke-linejoin="round"${opaco < 1 ? ` opacity="${opaco}"` : ""}/>`).join("");
    const arcoA = (r, a0, a1) => `M${p(a0, r)}A${r} ${r} 0 0 1 ${p(a1, r)}`;
    // Un dibujo de neón, derecho, en el hueco de su esquina
    const rotulo = (x, y, k, dibujo) => `<g transform="translate(${x} ${y}) scale(0.85)">${quieto ? dibujo : `<g class="ruleta-rotulo" style="animation-delay: ${f(-k * 1.7)}s; animation-duration: ${f(6 + k * 1.1)}s">${dibujo}</g>`}</g>`;
    const pokeball = tubo("M-11.4 0A11.4 11.4 0 0 1 11.4 0", ROSA) + tubo("M-11.4 2.6A11.4 11.4 0 0 0 11.4 2.6", "#e8f0ff") + tubo("M-11 1.3H-4.6M4.6 1.3H11", CIAN, 1.5) + tubo("M-3.6 1.3A3.6 3.6 0 1 1 3.6 1.3A3.6 3.6 0 1 1 -3.6 1.3", CIAN, 1.5);
    const rayo = tubo("M3.6 -13L-7.6 1.6H-0.8L-3.8 12.6L8 -2.8H1.2Z", SOL, 1.9);
    const palmera = tubo("M-1.6 12.6C0.6 6 1 1 -0.6 -4", MANDARINA, 2) + tubo("M-0.6 -4C-4 -9.4 -10 -8.6 -12.4 -3.2M-0.6 -4C-5 -5 -9 -1.4 -9.6 3.6M-0.6 -4C3 -10.4 9 -9.8 12 -4.4M-0.6 -4C4.4 -5.4 8.6 -1.8 9.2 3.2M-0.6 -4C-1 -8.4 1 -11.4 4 -12.6", LIMA, 1.5) + tubo("M-8.6 13H8.6", CIAN, 1.4);
    const fantasma = tubo("M-8.6 11.4V-2A8.6 9.4 0 0 1 8.6 -2V11.4L5.7 8.4L2.9 11.4L0 8.4L-2.9 11.4L-5.7 8.4Z", VIOLETA, 1.8) + tubo("M-3.2 -3.4V-0.6M3.2 -3.4V-0.6", "#ffffff", 1.8) + tubo("M-2.6 3.6Q0 5.8 2.6 3.6", ROSA, 1.2);
    const CURVA = { ancho: 13.6, caida: 3 };
    // La luz que corre por un tubo: dos trozos que avanzan por el propio trazo (css/ruleta.css: .ruleta-recorre)
    const rafaga = (d, color, largo, dura, alReves) => (quieto ? "" : [[5, color, 0.4], [2.2, "#ffffff", 1]].map(([grueso, tono, opaco]) => `<path class="ruleta-recorre" d="${d}" pathLength="100" fill="none" stroke="${tono}" stroke-width="${grueso}" stroke-linecap="round" stroke-dasharray="${largo} ${50 - largo}" opacity="${opaco}" style="animation-duration: ${dura}s${alReves ? "; animation-direction: reverse" : ""}"/>`).join(""));
    const aroEntero = (r) => `M0 ${-r}A${r} ${r} 0 0 1 0 ${r}A${r} ${r} 0 0 1 0 ${-r}`;
    const casquillo = (g, r) => enAro(g, r, `<rect x="-0.9" y="-1.6" width="1.8" height="3.2" rx="0.5" fill="#d8d0f0" stroke="#0a0618" stroke-width="0.5"/>`);
    // Los tubos del aro, partidos en tramos con sus casquillos, como los de verdad
    const tramos = (r, color, partes, giro) => Array.from({ length: partes }, (_, i) => {
      const [a0, a1] = [giro + (i * 360) / partes + 1.6, giro + ((i + 1) * 360) / partes - 1.6];
      return tubo(arcoA(r, a0, a1), color, 1.8) + [a0, a1].map((g) => casquillo(g, r)).join("");
    }).join("");
    const flechas = [90, 270].map((g) => enAro(g, 92.8, [[2.4, MANDARINA], [-1, SOL]].map(([y, color], k) => (quieto ? tubo(`M-2.8 ${y - 1.4}L0 ${y + 1.4}L2.8 ${y - 1.4}`, color, 1.1) : `<g class="ruleta-ventana" style="animation-duration: 1.4s; animation-delay: ${f(-k * 0.5)}s">${tubo(`M-2.8 ${y - 1.4}L0 ${y + 1.4}L2.8 ${y - 1.4}`, color, 1.1)}</g>`)).join(""))).join("");
    const fuera = [0, 1, 2, 3].map((k) => tubo(`M${cuadrante(k, 96.6, 23.6, { ...CURVA, margen: 1.6 })}`, CIAN, 1.8) + [k * 90 + 1.6, k * 90 + 88.4].map((g) => casquillo(g, 96.6)).join("")).join("");
    const letrero = contorno(99.4, 24, CURVA);
    return `${tela(letrero, "#1a0f36", "#0a0618", { ancho: 1.8, tono: "#6a4ab8" })}<circle r="92.7" fill="none" stroke="#2a1a52" stroke-width="5.4"/>${saten(92.7, 5.4, "#9a7ae8", 0.34)}
      ${[0, 1, 2, 3].map((k) => `<path d="M${cuadrante(k, 92.7, 22.4, { ...CURVA, margen: 13 })}" fill="#241548" stroke="#7a5ad0" stroke-width="0.9" stroke-dasharray="2 2" stroke-linecap="round"/>`).join("")}
      ${fuera}${tramos(88.6, ROSA, 8, 0)}${flechas}${rafaga(contorno(96.6, 23.6, CURVA), CIAN, 4, 6)}${rafaga(aroEntero(88.6), ROSA, 3.4, 7, true)}
      ${rotulo(-74.4, -75, 0, pokeball)}${rotulo(74, -74, 1, rayo)}${rotulo(74, 73, 2, palmera)}${rotulo(-74.4, 73.4, 3, fantasma)}
      ${canto(86, 2.2, "#0a0618")}${defsHilo()}`;
  }
  return `${liso}${filoDentro}`;
}

// ---------- Las bombillas ----------

// La forma de una, centrada en 0 0 (con la punta hacia arriba: se gira para que mire hacia fuera)
function formaLuz(forma, r) {
  if (forma === "estrella") return `<polygon points="${puntas(5, r * 1.45, r * 0.6)}"/>`;
  if (forma === "copo") return `<polygon points="${puntas(6, r * 1.4, r * 0.45)}"/>`;
  if (forma === "corazon") {
    const s = r * 0.62;
    return `<path d="M0 ${f(s * 2)}C${f(-s * 3.2)} ${f(-s * 0.2)} ${f(-s * 1.4)} ${f(-s * 2.6)} 0 ${f(-s * 0.9)}C${f(s * 1.4)} ${f(-s * 2.6)} ${f(s * 3.2)} ${f(-s * 0.2)} 0 ${f(s * 2)}Z"/>`;
  }
  if (forma === "llama") return `<path d="M0 ${f(-r * 1.6)}C${f(r * 0.9)} ${f(-r * 0.4)} ${f(r * 1.1)} ${f(r * 0.4)} 0 ${f(r * 1.1)}C${f(-r * 1.1)} ${f(r * 0.4)} ${f(-r * 0.9)} ${f(-r * 0.4)} 0 ${f(-r * 1.6)}Z"/>`;
  if (forma === "hoja") return `<path d="M0 ${f(r * 1.4)}C${f(r * 1.3)} ${f(r * 0.4)} ${f(r * 1.1)} ${f(-r * 0.9)} 0 ${f(-r * 1.5)}C${f(-r * 1.1)} ${f(-r * 0.9)} ${f(-r * 1.3)} ${f(r * 0.4)} 0 ${f(r * 1.4)}Z"/>`;
  if (forma === "rayo") return `<polygon points="${f(r * 0.35)} ${f(-r * 1.6)} ${f(-r * 0.85)} ${f(r * 0.2)} ${f(-r * 0.05)} ${f(r * 0.2)} ${f(-r * 0.4)} ${f(r * 1.6)} ${f(r * 0.85)} ${f(-r * 0.25)} ${f(r * 0.05)} ${f(-r * 0.25)}"/>`;
  if (forma === "rombo") return `<polygon points="0 ${f(-r * 1.4)} ${f(r * 0.85)} 0 0 ${f(r * 1.4)} ${f(-r * 0.85)} 0"/>`;
  if (forma === "burbuja") {
    // Un aro (la pompa) con su brillo: se ve el color de detrás por dentro
    const fuera = r * 1.25;
    const dentro = r * 0.85;
    return `<path fill-rule="evenodd" d="M${f(-fuera)} 0A${f(fuera)} ${f(fuera)} 0 1 0 ${f(fuera)} 0A${f(fuera)} ${f(fuera)} 0 1 0 ${f(-fuera)} 0ZM${f(-dentro)} 0A${f(dentro)} ${f(dentro)} 0 1 1 ${f(dentro)} 0A${f(dentro)} ${f(dentro)} 0 1 1 ${f(-dentro)} 0Z"/>
      <circle cx="${f(-r * 0.35)}" cy="${f(-r * 0.35)}" r="${f(r * 0.32)}"/>`;
  }
  if (forma === "caramelo") {
    // Un caramelo envuelto, tumbado a lo largo del aro: el centro y las dos puntas del envoltorio
    return `<ellipse rx="${f(r * 0.95)}" ry="${f(r * 0.75)}"/>
      <polygon points="${f(-r * 0.7)} 0 ${f(-r * 1.8)} ${f(-r * 0.8)} ${f(-r * 1.8)} ${f(r * 0.8)}"/>
      <polygon points="${f(r * 0.7)} 0 ${f(r * 1.8)} ${f(-r * 0.8)} ${f(r * 1.8)} ${f(r * 0.8)}"/>`;
  }
  if (forma === "fantasma") {
    // Un fantasmita (cabeza redonda hacia fuera, bajo en picos) con los ojos huecos
    const ojo = (x) => `M${f(x - r * 0.24)} ${f(-r * 0.2)}a${f(r * 0.24)} ${f(r * 0.3)} 0 1 0 ${f(r * 0.48)} 0a${f(r * 0.24)} ${f(r * 0.3)} 0 1 0 ${f(-r * 0.48)} 0Z`;
    return `<path fill-rule="evenodd" d="M${f(-r)} ${f(r * 1.3)}V${f(-r * 0.3)}A${f(r)} ${f(r)} 0 0 1 ${f(r)} ${f(-r * 0.3)}V${f(r * 1.3)}L${f(r * 0.5)} ${f(r * 0.85)}L0 ${f(r * 1.3)}L${f(-r * 0.5)} ${f(r * 0.85)}Z${ojo(-r * 0.4)}${ojo(r * 0.4)}"/>`;
  }
  if (forma === "bellota") {
    // Una bellota tumbada hacia la rueda: el fruto (del color de la bombilla) y su caperuza
    return `<path d="M${f(-r * 0.8)} ${f(-r * 0.1)}C${f(-r * 0.8)} ${f(r * 0.9)} ${f(-r * 0.3)} ${f(r * 1.2)} 0 ${f(r * 1.5)}C${f(r * 0.3)} ${f(r * 1.2)} ${f(r * 0.8)} ${f(r * 0.9)} ${f(r * 0.8)} ${f(-r * 0.1)}Z" stroke="#4a1c08" stroke-width="0.6"/><path d="M${f(-r)} 0C${f(-r)} ${f(-r * 1.1)} ${f(r)} ${f(-r * 1.1)} ${f(r)} 0Q0 ${f(r * 0.4)} ${f(-r)} 0Z" fill="#7a4520" stroke="#3a1c0c" stroke-width="0.6"/>`;
  }
  if (forma === "huella") {
    // La huella de una patita: la almohadilla y los cuatro dedos
    return `<path d="M0 ${f(-r * 0.15)}C${f(r * 0.7)} ${f(-r * 0.15)} ${f(r * 1.25)} ${f(r * 0.6)} ${f(r * 0.95)} ${f(r * 1.1)}C${f(r * 0.65)} ${f(r * 1.5)} ${f(r * 0.3)} ${f(r * 1.15)} 0 ${f(r * 1.15)}C${f(-r * 0.3)} ${f(r * 1.15)} ${f(-r * 0.65)} ${f(r * 1.5)} ${f(-r * 0.95)} ${f(r * 1.1)}C${f(-r * 1.25)} ${f(r * 0.6)} ${f(-r * 0.7)} ${f(-r * 0.15)} 0 ${f(-r * 0.15)}Z"/>${[[-1.15, -0.2, -24], [-0.45, -1, -8], [0.45, -1, 8], [1.15, -0.2, 24]].map(([x, y, g]) => `<ellipse cx="${f(x * r)}" cy="${f(y * r)}" rx="${f(r * 0.36)}" ry="${f(r * 0.5)}" transform="rotate(${g} ${f(x * r)} ${f(y * r)})"/>`).join("")}`;
  }
  if (forma === "hueso") {
    // Un hueso, tumbado a lo largo del aro
    const v = (x, y) => `${f(x * r)} ${f(y * r)}`;
    return `<path d="M${v(-0.9, -0.38)}L${v(0.9, -0.38)}C${v(0.7, -1.2)} ${v(1.7, -1.35)} ${v(1.75, -0.55)}C${v(2.3, -0.4)} ${v(2.3, 0.4)} ${v(1.75, 0.55)}C${v(1.7, 1.35)} ${v(0.7, 1.2)} ${v(0.9, 0.38)}L${v(-0.9, 0.38)}C${v(-0.7, 1.2)} ${v(-1.7, 1.35)} ${v(-1.75, 0.55)}C${v(-2.3, 0.4)} ${v(-2.3, -0.4)} ${v(-1.75, -0.55)}C${v(-1.7, -1.35)} ${v(-0.7, -1.2)} ${v(-0.9, -0.38)}Z"/>`;
  }
  if (forma === "flor") {
    // Una flor de cerezo: cinco pétalos (del color de la bombilla) y el centro rosa fuerte
    return `${[0, 72, 144, 216, 288].map((g) => {
      const [x, y] = enAngulo(g, r * 0.62);
      return `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(r * 0.5)}" ry="${f(r * 0.66)}" transform="rotate(${g} ${f(x)} ${f(y)})"/>`;
    }).join("")}<circle r="${f(r * 0.38)}" fill="#e8608a"/>`;
  }
  if (forma === "pixel") return `<rect x="${f(-r * 0.9)}" y="${f(-r * 0.9)}" width="${f(r * 1.8)}" height="${f(r * 1.8)}" shape-rendering="crispEdges"/>`;
  if (forma === "celda") {
    // Una celda de panal: un hexágono con la punta hacia fuera
    return `<polygon points="${Array.from({ length: 6 }, (_, i) => p(i * 60, r * 1.3)).join(" ")}"/>`;
  }
  if (forma === "pepperoni") {
    // Una rodaja: el borde más oscuro y sus motas
    return `<circle r="${f(r * 1.45)}" stroke="#7a1810" stroke-width="${f(r * 0.34)}"/><circle r="${f(r * 1.05)}" fill="none" stroke="#ffd0c0" stroke-width="${f(r * 0.16)}" stroke-dasharray="${f(r * 0.4)} ${f(r * 0.34)}"/>
      <g fill="#8a2014"><circle cx="${f(-r * 0.45)}" cy="${f(-r * 0.35)}" r="${f(r * 0.22)}"/><circle cx="${f(r * 0.5)}" cy="${f(r * 0.05)}" r="${f(r * 0.22)}"/><circle cx="${f(-r * 0.1)}" cy="${f(r * 0.55)}" r="${f(r * 0.22)}"/></g>`;
  }
  if (forma === "ambar") return `<path d="M0 ${f(-r * 1.5)}C${f(r * 0.7)} ${f(-r * 0.6)} ${f(r * 1.1)} ${f(r * 0.1)} ${f(r * 0.9)} ${f(r * 0.7)}C${f(r * 0.5)} ${f(r * 1.4)} ${f(-r * 0.5)} ${f(r * 1.4)} ${f(-r * 0.9)} ${f(r * 0.7)}C${f(-r * 1.1)} ${f(r * 0.1)} ${f(-r * 0.7)} ${f(-r * 0.6)} 0 ${f(-r * 1.5)}Z"/><path d="M${f(-r * 0.4)} ${f(r * 0.1)}V${f(r * 0.7)}" stroke="#fff4c8" stroke-width="${f(r * 0.24)}" stroke-linecap="round"/>`;
  if (forma === "maiz") {
    // Un caramelo de maíz: la punta blanca (hacia fuera), el medio naranja y la base amarilla
    const corte = (y) => f(((y + r * 1.5) / (r * 2.7)) * r * 1.15);
    const [y1, y2] = [-r * 0.5, r * 0.4];
    return `<path d="M0 ${f(-r * 1.5)}L${f(r * 1.15)} ${f(r * 1.2)}H${f(-r * 1.15)}Z" stroke-linejoin="round"/>
      <path d="M0 ${f(-r * 1.5)}L${corte(y2)} ${f(y2)}H-${corte(y2)}Z" fill="#ff8a1e" stroke="none"/><path d="M0 ${f(-r * 1.5)}L${corte(y1)} ${f(y1)}H-${corte(y1)}Z" fill="#ffffff" stroke="none"/>`;
  }
  if (forma === "loto") {
    const petalo = (g, largo) => `<ellipse cy="${f(-r * largo)}" rx="${f(r * 0.36)}" ry="${f(r * 0.62)}" transform="rotate(${g})"/>`;
    return `${[0, 60, 120, 180, 240, 300].map((g) => petalo(g, 0.62)).join("")}<circle r="${f(r * 0.36)}" fill="#ffd23f"/>`;
  }
  // (pegado al borde de fuera: por debajo pasa el tren)
  if (forma === "farol") return `<circle cy="${f(-r * 2.15)}" r="${f(r * 0.5)}"/>`;
  return `<circle r="${f(r)}"/>`;
}

// cuantas bombillas, a qué radio y de qué tamaño. Cada una lleva la clase «ruleta-luz» (y «impar» las
// alternas: css/ruleta.css las hace parpadear); en la miniatura van con su color (color(i)).
export function lucesSVG(diseno, { cuantas = 24, radio = diseno?.forma?.radioLuz || 92.7, tamano = 2.6, color = null, clase = "ruleta-luz" } = {}) {
  const forma = (diseno && diseno.forma && diseno.forma.luz) || "bola";
  const dibujo = formaLuz(forma, tamano * (diseno?.forma?.tamanoLuz || 1));
  // Las de píxel (Retro), derechas y en la rejilla de 4 de su aro
  const enRejilla = (v) => Math.floor(v / 4) * 4 + 2;
  const huecos = diseno?.forma?.sinLuz || [];
  return Array.from({ length: cuantas }, (_, i) => {
    const grados = (i + 0.5) * (360 / cuantas);
    // (donde el dibujo del aro no las quiere: la calavera del Fósil, los rótulos de Neón...)
    if (huecos.some(([desde, hasta]) => grados > desde && grados < hasta)) return "";
    const [x, y] = forma === "pixel" ? enAngulo(grados, radio).map(enRejilla) : enAngulo(grados, radio);
    const relleno = color ? ` fill="${color(i)}"` : "";
    return `<g class="${clase} ${i % 2 ? "impar" : ""}" transform="translate(${f(x)} ${f(y)})${forma === "pixel" ? "" : ` rotate(${f(grados)})`}"${relleno}>${dibujo}</g>`;
  }).join("");
}

// ---------- El centro (el botón de girar): siempre el logo de la web, con los colores del diseño ----------
//
// El logo (el mismo que el de la ruleta clásica, en index.html): la pieza de arriba, la de abajo y la cruz
// (la que da un cuarto de vuelta al pasar el ratón: js/comun/logo.js, girarCruz). Cada diseño le pone sus
// colores (un color o un degradado [de, a]) y los del botón: fondo y borde (CSS) y relleno (un color liso,
// para la miniatura).

const LOGO_ARRIBA = "M253.52,126.39c-8.45,0-15.32-6.87-15.32-15.32v-20.12c0-13.06-10.59-23.65-23.65-23.65h-20.12c-1.75,0-3.46-.29-5.07-.86-2.55-.9-5.22-1.35-7.89-1.35s-5.33.45-7.89,1.35c-1.62.57-3.32.86-5.07.86h-33.17c-1.75,0-3.46-.29-5.08-.86-2.55-.9-5.22-1.35-7.88-1.35s-5.33.45-7.88,1.35c-1.62.57-3.33.86-5.08.86h-20.12c-13.06,0-23.65,10.59-23.65,23.65v20.12c0,8.45-6.87,15.32-15.32,15.32H17.15c-8.45,0-15.32-6.87-15.32-15.32v-33.17c0-8.45,6.87-15.32,15.32-15.32h20.12c13.06,0,23.65-10.59,23.65-23.65v-20.12c0-8.45,6.87-15.32,15.32-15.32h33.17c1.75,0,3.46.29,5.08.86,2.55.9,5.22,1.35,7.88,1.35s5.33-.45,7.88-1.35c1.62-.57,3.33-.86,5.08-.86h33.17c1.75,0,3.46.29,5.07.86,2.55.9,5.22,1.35,7.89,1.35s5.33-.45,7.89-1.35c1.62-.57,3.32-.86,5.07-.86h33.17c8.45,0,15.32,6.87,15.32,15.32v20.13c0,13.06,10.59,23.65,23.65,23.65h20.12c8.45,0,15.32,6.87,15.32,15.32v33.17c0,8.45-6.87,15.32-15.32,15.32h-33.17Z";
const LOGO_ABAJO = "M194.27,303.53c-1.75,0-3.45-.29-5.07-.86-2.55-.9-5.21-1.35-7.87-1.35s-5.32.45-7.87,1.35c-1.62.57-3.32.86-5.07.86h-33.13c-1.75,0-3.45-.29-5.07-.86-2.55-.9-5.21-1.35-7.87-1.35s-5.32.45-7.87,1.35c-1.61.57-3.32.86-5.07.86h-33.13c-8.44,0-15.3-6.86-15.3-15.3v-20.09c0-13.04-10.57-23.62-23.62-23.62h-20.09c-8.44,0-15.3-6.86-15.3-15.3v-33.13c0-8.44,6.86-15.3,15.3-15.3h33.13c8.44,0,15.3,6.86,15.3,15.3v20.09c0,13.04,10.57,23.62,23.62,23.62h20.09c1.75,0,3.45.29,5.07.86,2.55.9,5.21,1.35,7.87,1.35s5.32-.45,7.87-1.35c1.61-.57,3.32-.86,5.07-.86h33.13c1.75,0,3.46.29,5.07.86,2.55.9,5.21,1.35,7.87,1.35s5.32-.45,7.87-1.35c1.61-.57,3.32-.86,5.07-.86h20.09c13.04,0,23.62-10.57,23.62-23.62v-20.09c0-8.44,6.86-15.3,15.3-15.3h33.13c8.44,0,15.3,6.86,15.3,15.3v33.13c0,8.44-6.86,15.3-15.3,15.3h-20.09c-13.04,0-23.62,10.57-23.62,23.62v20.09c0,8.44-6.86,15.3-15.3,15.3h-33.13Z";
const LOGO_CRUZ = "M87.77,197.5c-4.35-4.35-4.35-11.43,0-15.78l11.38-11.38c9.22-9.22,9.22-24.17,0-33.4l-11.38-11.38c-4.35-4.35-4.35-11.43,0-15.78l20.19-20.19c4.35-4.35,11.43-4.35,15.78,0l11.38,11.38c9.22,9.22,24.17,9.22,33.4,0l11.38-11.38c4.35-4.35,11.43-4.35,15.78,0l20.19,20.19c4.35,4.35,4.35,11.43,0,15.78l-11.38,11.38c-9.22,9.22-9.22,24.17,0,33.4l11.38,11.38c4.35,4.35,4.35,11.43,0,15.78l-20.19,20.19c-4.35,4.35-11.43,4.35-15.78,0l-11.38-11.38c-9.22-9.22-24.17-9.22-33.4,0l-11.38,11.38c-4.35,4.35-11.43,4.35-15.78,0l-20.19-20.19ZM168.52,134.36c-9.22-9.22-24.17-9.22-33.4,0l-2.57,2.57c-9.22,9.22-9.22,24.17,0,33.4l2.57,2.57c9.22,9.22,24.17,9.22,33.4,0l2.57-2.57c9.22-9.22,9.22-24.17,0-33.4l-2.57-2.57Z";

const CENTROS = {
  "ruleta-pokeball": {
    fondo: "radial-gradient(circle at 40% 35%, #ffffff, #f0eef4 60%, #cfccda)", borde: "#1d1a22", relleno: "#f6f4f8",
    arriba: ["#ff5a48", "#d42a22"], abajo: ["#5a5666", "#34303c"], cruz: "#1d1a22"
  },
  "ruleta-pastel": {
    fondo: "radial-gradient(circle at 40% 35%, #fffaf0, #f1e4d6)", borde: "#c9a27e", relleno: "#fff6e0",
    arriba: ["#ff9aa8", "#ffc58a"], abajo: ["#8fc8ff", "#c9a2ff"], cruz: ["#8fe8a8", "#ffe27a"]
  },
  "ruleta-otono": {
    fondo: "radial-gradient(circle at 40% 35%, #f6b03c, #d8601e 70%, #8a3210)", borde: "#4a1c08", relleno: "#d8601e",
    arriba: ["#ffe08a", "#ffc23a"], abajo: ["#fff3d8", "#f6d8a0"], cruz: "#fffaf0"
  },
  "ruleta-gatito": {
    fondo: "radial-gradient(circle at 40% 35%, #ffc987, #f4a552 70%, #d98432)", borde: "#8a4514", relleno: "#f4a552",
    arriba: ["#ffb3ac", "#ff8f98"], abajo: ["#fff5e8", "#ffe2c0"], cruz: "#ffffff"
  },
  "ruleta-perrito": {
    fondo: "radial-gradient(circle at 40% 35%, #fffaf0, #fff0d8 70%, #ecd2a8)", borde: "#7a5636", relleno: "#fff0d8",
    arriba: ["#e8434c", "#c42a38"], abajo: ["#c98248", "#a8602c"], cruz: "#ffffff"
  },
  "ruleta-hielo": {
    fondo: "radial-gradient(circle at 40% 35%, #2f6f8f, #17425a 70%, #0f2a3a)", borde: "#0f2a3a", relleno: "#17425a",
    arriba: ["#6cc6f0", "#a9e4ff"], abajo: "#e8fbff", cruz: "#ffffff"
  },
  "ruleta-fuego": {
    fondo: "radial-gradient(circle at 45% 40%, #6a1a08, #3a0d05 70%)", borde: "#1c0602", relleno: "#3a0d05",
    arriba: ["#ff3b1f", "#ff8a00"], abajo: ["#ffd000", "#ffb300"], cruz: "#fff3c4"
  },
  "ruleta-noche": {
    fondo: "radial-gradient(circle at 40% 35%, #2f5fb8, #16285f 70%)", borde: "#0a1234", relleno: "#1f3f8f",
    arriba: ["#ffe26a", "#f2a52c"], abajo: ["#bfe0f8", "#5f9fe0"], cruz: "#fffbe0"
  },
  "ruleta-neon": {
    fondo: "radial-gradient(circle, #1d1238, #120a24 70%)", borde: "#00f0ff", relleno: "#120a24",
    arriba: "#ff2bd6", abajo: "#00f0ff", cruz: "#ffffff", brillo: true
  },
  "ruleta-planta": {
    fondo: "radial-gradient(circle at 40% 35%, #6b4a2f, #4a3220 70%, #2e1d12)", borde: "#2e1d12", relleno: "#4a3220",
    arriba: ["#5bb84a", "#a8d86a"], abajo: "#cfe8a0", cruz: "#ff8fbf"
  },
  "ruleta-oceano": {
    fondo: "radial-gradient(circle at 40% 35%, #14a3a8, #0b4f6c 70%, #06283d)", borde: "#06283d", relleno: "#0b4f6c",
    arriba: ["#3fd6c6", "#14a3a8"], abajo: "#f4dca0", cruz: "#ff8a6a"
  },
  "ruleta-caramelo": {
    fondo: "radial-gradient(circle at 40% 35%, #ffffff, #ffe4ea 70%, #f6c2cc)", borde: "#c41e3a", relleno: "#fff0f3",
    arriba: ["#e8304a", "#ff7a8a"], abajo: ["#6fd0a0", "#9fe8c4"], cruz: "#c41e3a"
  },
  "ruleta-espectral": {
    fondo: "radial-gradient(circle at 45% 40%, #3a1f5a, #1a0d2e 70%)", borde: "#0c0618", relleno: "#1a0d2e",
    arriba: ["#8a4fe0", "#c08aff"], abajo: ["#5fff9a", "#a8ffcc"], cruz: "#ffffff", brillo: true
  },
  "ruleta-timon": {
    fondo: "radial-gradient(circle at 40% 35%, #d08a4c, #9c5a2a 70%, #6e3a16)", borde: "#3a1c0c", relleno: "#9c5a2a",
    arriba: ["#ffe08a", "#f2c04a"], abajo: ["#ff9fd0", "#d06aa8"], cruz: "#fff6dc"
  },
  "ruleta-sakura": {
    fondo: "radial-gradient(circle at 40% 35%, #fff0f5, #f7b8cc 70%, #e88aa8)", borde: "#5a3a30", relleno: "#ffe4ec",
    arriba: ["#c2547a", "#e8608a"], abajo: ["#8a5a48", "#5a3a30"], cruz: "#ffffff"
  },
  "ruleta-retro": {
    fondo: "radial-gradient(circle at 40% 35%, #4a7a2a, #306230 70%, #0f380f)", borde: "#0f380f", relleno: "#306230",
    arriba: "#9bbc0f", abajo: "#8bac0f", cruz: "#c4d86a"
  },
  "ruleta-colmena": {
    fondo: "radial-gradient(circle at 40% 35%, #ffd65a, #e08a12 70%, #8a5418)", borde: "#5a3410", relleno: "#e08a12",
    arriba: ["#fff0b0", "#ffd65a"], abajo: ["#4a3018", "#2a1a0a"], cruz: "#ffffff"
  },
  "ruleta-donut": {
    fondo: "radial-gradient(circle at 40% 35%, #fff0d6, #e8b87a 70%, #d9a066)", borde: "#8a5a2a", relleno: "#f3d3a3",
    arriba: ["#ff8fb8", "#ffb3d1"], abajo: ["#8fd8ff", "#5ab8e8"], cruz: "#c2547a"
  },
  "ruleta-galaxia": {
    fondo: "radial-gradient(circle at 45% 40%, #3a1f6b, #14103a 70%, #0a0a1f)", borde: "#05050f", relleno: "#14103a",
    arriba: ["#c9a8ff", "#8a3fa8"], abajo: ["#7fb8ff", "#3f5fb8"], cruz: "#ffffff", brillo: true
  },
  "ruleta-dragon": {
    fondo: "radial-gradient(circle at 40% 35%, #1f8f70, #0f5a48 70%, #073028)", borde: "#073028", relleno: "#0f5a48",
    arriba: ["#ffd23f", "#ff9a3a"], abajo: ["#7affc8", "#34b88e"], cruz: "#fff2cf"
  },
  "ruleta-navidad": {
    fondo: "radial-gradient(circle at 40% 35%, #d8303c, #a8182a 70%, #6a0c18)", borde: "#6a0c18", relleno: "#b81c2e",
    arriba: "#ffffff", abajo: ["#58b468", "#2f8f4c"], cruz: "#ffd65a"
  },
  "ruleta-reloj": {
    fondo: "radial-gradient(circle at 40% 35%, #fffaf0, #f3e6c8 70%, #d8c090)", borde: "#4a3010", relleno: "#f3e6c8",
    arriba: ["#d8a440", "#a8741c"], abajo: ["#34507a", "#1f2f4d"], cruz: "#7a2030"
  },
  "ruleta-pizza": {
    fondo: "radial-gradient(circle at 40% 35%, #ffe08a, #ffc84a 70%, #e0972a)", borde: "#7a4312", relleno: "#ffd25e",
    arriba: ["#e8553a", "#c8301e"], abajo: ["#5fb04a", "#3f8a34"], cruz: "#fff6e4"
  },
  "ruleta-fosil": {
    fondo: "radial-gradient(circle at 40% 35%, #d9b98a, #a8825a 70%, #7a5a34)", borde: "#4e3519", relleno: "#b89466",
    arriba: ["#fbf1da", "#e6cc9c"], abajo: ["#6e4d2a", "#4e3519"], cruz: "#ffb02e"
  },
  "ruleta-circo": {
    fondo: "radial-gradient(circle at 40% 35%, #fffaf0, #fff0d0 70%, #e8cc94)", borde: "#7a0f1a", relleno: "#fff4dc",
    arriba: ["#e8323e", "#b81c2c"], abajo: ["#3f7fe0", "#2458b0"], cruz: "#ffc21f"
  },
  "ruleta-halloween": {
    fondo: "radial-gradient(circle at 40% 35%, #4a2a6b, #2a1840 70%, #160a24)", borde: "#0f0718", relleno: "#2a1840",
    arriba: ["#ff9c3a", "#f07410"], abajo: ["#b6f06a", "#7fc83a"], cruz: "#ffe9a8"
  },
  "ruleta-koi": {
    fondo: "radial-gradient(circle at 40% 35%, #3fa8a4, #1f7a86 70%, #124e5a)", borde: "#123f48", relleno: "#1f7a86",
    arriba: ["#ff8a3a", "#f2602c"], abajo: "#fffaf0", cruz: "#ffb3cc"
  },
  "ruleta-tren": {
    fondo: "radial-gradient(circle at 40% 35%, #e0484f, #b01e2c 70%, #7a101c)", borde: "#3a0a10", relleno: "#b8242f",
    arriba: ["#ffd23f", "#f2a51c"], abajo: ["#fff2d0", "#f0d8a0"], cruz: "#3a3540"
  },
  "ruleta-trueno": {
    fondo: "radial-gradient(circle at 40% 35%, #3b4256, #1c1e2b 70%, #121420)", borde: "#0c0d16", relleno: "#262a38",
    arriba: ["#ffd60a", "#ffea70"], abajo: ["#7fdcff", "#4fb8ff"], cruz: "#ffffff", brillo: true
  }
};

// El SVG del logo con esos colores (los degradados, con un nombre propio: puede haber varios en la página)
let degradados = 0;
function logoSVG(colores, atributos = "") {
  const defs = [];
  const pinta = (color) => {
    if (!Array.isArray(color)) return color;
    const id = `logo-degradado-${++degradados}`;
    defs.push(`<linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${color[0]}"/><stop offset="1" stop-color="${color[1]}"/></linearGradient>`);
    return `url(#${id})`;
  };
  const [arriba, abajo, cruz] = [pinta(colores.arriba), pinta(colores.abajo), pinta(colores.cruz)];
  const brillo = colores.brillo ? ` style="filter: drop-shadow(0 0 10px ${Array.isArray(colores.arriba) ? colores.arriba[0] : colores.arriba})"` : "";
  return `<svg viewBox="0 0 304 306" ${atributos} aria-hidden="true"${brillo}>${defs.length ? `<defs>${defs.join("")}</defs>` : ""}
    <path fill="${arriba}" d="${LOGO_ARRIBA}"/><path fill="${abajo}" d="${LOGO_ABAJO}"/><path class="cruz" fill="${cruz}" d="${LOGO_CRUZ}"/></svg>`;
}

// El de la clásica (y la Poké Ball, que se queda igual), para la miniatura
const CLASICO = { relleno: "#2b2321", borde: "#1a1514", arriba: "#d65745", abajo: "#ffffff", cruz: "#ffffff" };

// El centro del diseño: { fondo, borde, relleno, svg(atributos) }, o null (el de siempre, el de index.html)
export function centroDe(diseno) {
  const colores = diseno && CENTROS[diseno.id];
  if (!colores) return null;
  return { ...colores, svg: (atributos) => logoSVG(colores, atributos) };
}

// Para la miniatura: el de cualquier diseño, también el de siempre
export function centroMini(diseno) {
  const colores = (diseno && CENTROS[diseno.id]) || CLASICO;
  // La costura del botón: el color de su borde, aclarado (como en css/ruleta.css, .ruleta-girar::before)
  const hilo = `#${[1, 3, 5].map((i) => Math.round(parseInt(colores.borde.slice(i, i + 2), 16) * 0.6 + 102).toString(16).padStart(2, "0")).join("")}`;
  return { relleno: colores.relleno, borde: colores.borde, hilo, svg: (atributos) => logoSVG(colores, atributos) };
}

// ---------- Lo que va fuera del dibujo: los planetas de Galaxia, las abejas de Colmena, los dragones de Dragón y los murciélagos de Halloween ----------
//
// Galaxia (2026-12-10, pedido): planetas que dan vueltas alrededor de la ruleta, pasando por delante de la rueda
// por abajo y por detrás por arriba. Van en HTML, junto a la rueda (en un SVG no se puede poner una cosa unas
// veces delante y otras detrás de otra): cada órbita es una elipse inclinada, hecha con dos movimientos suaves
// (de lado a lado y de arriba abajo, desfasados un cuarto de vuelta); se cambia de delante a detrás en las
// puntas de la elipse, que caen fuera de la rueda (css/ruleta.css, .ruleta-orbitas). De tela, como todo: color
// macizo, borde más oscuro y costura de puntos por dentro. Por delante, también por encima del botón del centro
// (2026-12-10, pedido). Colmena: abejas que revolotean igual (se dan la vuelta en las puntas de la elipse,
// suben y bajan y se desvían un poco, y baten las alas).
const PLANETAS = {
  anillos: `<svg viewBox="-26 -26 52 52" aria-hidden="true">
    <g transform="rotate(-16)"><path d="M-23 0A23 7 0 0 1 23 0" fill="none" stroke="#8a5a2a" stroke-width="5.2"/>
      <path d="M-23 0A23 7 0 0 1 23 0" fill="none" stroke="#f6deb0" stroke-width="3.2"/></g>
    <circle r="13" fill="#f08a3c"/>
    <path d="M-12.6 -3.6Q0 -0.6 12.6 -3.6M-11.6 5.8Q0 8.6 11.6 5.8" fill="none" stroke="#ffb46a" stroke-width="2.6"/>
    <circle r="13" fill="none" stroke="#8a3f12" stroke-width="2"/>
    <circle r="9.6" fill="none" stroke="rgba(255,255,255,0.8)" stroke-width="1" stroke-dasharray="2.2 1.7"/>
    <g transform="rotate(-16)"><path d="M-23 0A23 7 0 0 0 23 0" fill="none" stroke="#8a5a2a" stroke-width="5.2"/>
      <path d="M-23 0A23 7 0 0 0 23 0" fill="none" stroke="#f6deb0" stroke-width="3.2"/>
      <path d="M-20.5 0.8A20.5 5.6 0 0 0 20.5 0.8" fill="none" stroke="rgba(0,0,0,0.3)" stroke-width="0.7" stroke-dasharray="2 1.6"/></g>
  </svg>`,
  azul: `<svg viewBox="-16 -16 32 32" aria-hidden="true">
    <circle r="13" fill="#3f9ee8"/>
    <path d="M-9 -7.5C-5 -10 -1 -9 -1.5 -5.5C-2 -2.5 -6.5 -2 -7.5 1C-8.5 3.5 -11.5 2 -12 -1.5Z" fill="#6fcf7f" stroke="#2f7a3e" stroke-width="1"/>
    <path d="M3.5 1C7 -1 11 0.5 10.5 4.5C10 8 6 10.5 3 9C1 7.5 1 2.5 3.5 1Z" fill="#6fcf7f" stroke="#2f7a3e" stroke-width="1"/>
    <path d="M2 -11C5 -11.5 7.5 -9.5 6 -7.5C4.5 -6 1.5 -7.5 2 -11Z" fill="#ffffff" stroke="#9ab8d0" stroke-width="0.8"/>
    <circle r="13" fill="none" stroke="#1f5a8a" stroke-width="2"/>
    <circle r="9.6" fill="none" stroke="rgba(255,255,255,0.8)" stroke-width="1" stroke-dasharray="2.2 1.7"/>
  </svg>`,
  luna: `<svg viewBox="-16 -16 32 32" aria-hidden="true">
    <circle r="13" fill="#d8d0e6"/>
    <circle cx="-4" cy="-4" r="3.4" fill="#b8aed0" stroke="#7a7094" stroke-width="0.9"/>
    <circle cx="5" cy="2" r="2.4" fill="#b8aed0" stroke="#7a7094" stroke-width="0.9"/>
    <circle cx="-1.5" cy="6" r="1.8" fill="#b8aed0" stroke="#7a7094" stroke-width="0.9"/>
    <circle r="13" fill="none" stroke="#6a6084" stroke-width="2"/>
    <circle r="9.6" fill="none" stroke="rgba(0,0,0,0.3)" stroke-width="1" stroke-dasharray="2.2 1.7"/>
  </svg>`,
  roja: `<svg viewBox="-16 -16 32 32" aria-hidden="true">
    <circle r="13" fill="#e8504a"/>
    <path d="M-12.4 -3.8Q0 -1.2 12.4 -3.8M-12 4.6Q0 7.2 12 4.6" fill="none" stroke="#b8302e" stroke-width="2.4"/>
    <circle r="13" fill="none" stroke="#8a2420" stroke-width="2"/>
    <circle r="9.6" fill="none" stroke="rgba(255,255,255,0.8)" stroke-width="1" stroke-dasharray="2.2 1.7"/>
  </svg>`
};
// Una abeja de tela, mirando a la derecha (en la órbita se da la vuelta: .ruleta-abeja-mira)
const ABEJA = `<svg viewBox="-13 -13 26 26" aria-hidden="true">
    <g class="ruleta-abeja-alas">
      <ellipse cx="-2" cy="-6.4" rx="3.6" ry="5" transform="rotate(-20 -2 -6.4)" fill="#ffffff" stroke="#8a9aaa" stroke-width="1.1"/>
      <ellipse cx="2.5" cy="-6" rx="3.2" ry="4.6" transform="rotate(16 2.5 -6)" fill="#eef6ff" stroke="#8a9aaa" stroke-width="1.1"/>
    </g>
    <path d="M-8 -0.4L-11.4 0.9L-8 2.2Z" fill="#2a1a0a"/>
    <ellipse rx="8.6" ry="6" fill="#ffd23f"/>
    <path d="M-2.4 -5.8V5.8M2.1 -5.8V5.8" stroke="#2a1a0a" stroke-width="2.6"/>
    <ellipse rx="6.3" ry="3.9" fill="none" stroke="rgba(0,0,0,0.3)" stroke-width="0.6" stroke-dasharray="1.4 1.1"/>
    <ellipse rx="8.6" ry="6" fill="none" stroke="#9a6a00" stroke-width="1.3"/>
    <path d="M9.4 -4.2Q10 -8 12.2 -8.8M7.6 -4.4Q7.2 -8.2 8.8 -9.8" fill="none" stroke="#2a1a0a" stroke-width="0.9" stroke-linecap="round"/>
    <circle cx="8.6" cy="-0.8" r="4" fill="#2a1a0a"/><circle cx="10" cy="-2" r="1.1" fill="#ffffff"/>
  </svg>`;
// Un dragón de tela volando, mirando a la derecha (Dragón: en la órbita se da la vuelta, como las abejas)
const DRAGONES = {
  jade: { cuerpo: "#34b88e", sombra: "#1f8f70", borde: "#073028", panza: "#ffe29a", ala: "#ff9a4a", ala2: "#e0702a", cuerno: "#fff2cf" },
  oro: { cuerpo: "#ffc23a", sombra: "#e0962a", borde: "#5a3206", panza: "#fff4d0", ala: "#e8504a", ala2: "#b8302e", cuerno: "#ffffff" }
};
function dragon(cual) {
  const { cuerpo, sombra, borde, panza, ala, ala2, cuerno } = DRAGONES[cual];
  const trazo = `stroke="${borde}" stroke-width="1.5" stroke-linejoin="round"`;
  const unAla = (color) => `<path d="M3 1C1 -7 -4 -14 -13 -17.5C-12.4 -14.4 -13.4 -12.4 -16 -11C-13.2 -9.4 -12.6 -7.4 -13.6 -4.6C-10.6 -4.8 -8.6 -3.6 -7.6 -0.6C-5 -1.8 -1 -1.4 3 1Z" fill="${color}" ${trazo}/>
    <path d="M1 -1C-3 -7 -7.6 -11 -11.6 -14.4M-0.6 -1.2C-5 -5.6 -9.6 -8.8 -13.4 -10.4M-2.4 -1.2C-5.6 -3 -8.6 -4 -11.6 -4.4" fill="none" stroke="${borde}" stroke-width="0.8" stroke-linecap="round"/>`;
  return `
    <g transform="translate(4 -1) rotate(16) scale(1.1)"><g class="ruleta-dragon-ala otra">${unAla(ala2)}</g></g>
    <path d="M-8 5C-14 10 -18 8 -20.4 3.4C-21.8 0.8 -24 0.4 -25.6 1.6L-27.4 -2.6L-21.6 -3.4C-18.6 -2.6 -17.6 0.4 -16.2 2.2C-14 5 -11 3.4 -8.6 0Z" fill="${sombra}" ${trazo}/>
    <path d="M-25 2.4L-29.6 3.6L-27.6 -3.6L-22.4 -5.4Z" fill="${ala}" ${trazo}/>
    <path d="M-5 10.4C-7 13 -6.4 15 -4 15H0.6C1.6 13.4 0.8 11.8 -0.4 10.6Z" fill="${sombra}" ${trazo}/>
    <path d="M5 9.6C4 12.4 4.8 14.4 7 14.4H11C11.6 12.8 10.8 11.4 9.4 10Z" fill="${cuerpo}" ${trazo}/>
    <path d="M-11 3.6C-10 -2.4 -4 -4 2 -3.2C6 -3 8 -6 10 -9.6L18.4 -4C17 2 14.6 11 3 12C-5 12.6 -12 10 -11 3.6Z" fill="${cuerpo}" ${trazo}/>
    <path d="M-5.6 9.8C0 12.4 8 11.4 12 6C14 3.2 15 0.4 15.6 -2.4L12.4 -3.6C11.4 1.4 8.4 5.6 3.4 7C0 8 -3.4 7.8 -5.6 9.8Z" fill="${panza}" stroke="${borde}" stroke-width="0.8"/>
    <path d="M-7.6 -1.8L-7 -5.4L-3.6 -3.4L-1.6 -6.6L1.2 -3.2" fill="${ala}" ${trazo}/>
    <path d="M9.6 -14.6C8 -18 5.6 -19.4 2.6 -19.4C4.6 -17 5 -14.6 7.6 -11.6Z" fill="${cuerno}" ${trazo}/>
    <path d="M8.6 -9C8 -14.4 12 -17.6 16.8 -16.8C19.6 -16.4 21 -14.6 23.4 -13.8C26.6 -12.8 27.6 -10 26 -7.6C24.4 -5.2 20.6 -4.4 16.8 -4.6C12 -4.8 9 -6 8.6 -9Z" fill="${cuerpo}" ${trazo}/>
    <path d="M14.4 -16.4C13.8 -19.6 12.2 -21.6 9.4 -22.6C10.6 -20 10.2 -17.8 11.4 -15.4Z" fill="${cuerno}" ${trazo}/>
    <path d="M18 -7.4C20.6 -6.8 23.4 -7.2 25.6 -8.8" fill="none" stroke="${borde}" stroke-width="1" stroke-linecap="round"/>
    <circle cx="16.8" cy="-11.8" r="2.4" fill="#ffffff" stroke="${borde}" stroke-width="0.9"/><circle cx="17.6" cy="-11.6" r="1.2" fill="#1a1410"/>
    <circle cx="24.6" cy="-11.4" r="0.7" fill="${borde}"/>
    <path d="M-7.6 4.4C-6.4 0.4 -1.6 -0.8 3.4 -0.2C7.6 0 10 -2.4 11.4 -5" fill="none" stroke="rgba(255,255,255,0.8)" stroke-width="0.8" stroke-dasharray="1.7 1.3"/>
    <g transform="translate(-1 1) scale(1.2)"><g class="ruleta-dragon-ala">${unAla(ala)}</g></g>`;
}
// Un murciélago de tela volando, de frente (Halloween): las alas baten (.ruleta-murci-ala)
const ALA_MURCI = `<path d="M1 -1.4Q6 -7.4 11.4 -6.2Q16.4 -3.6 17.4 3.4Q14 0 11.2 4.2Q8.6 0.2 5.6 5Q4 1.8 0.8 3.6Z" fill="#8a63d2" stroke="#2a1650" stroke-width="1.2" stroke-linejoin="round"/>
    <path d="M2 -0.6Q7 -4 11.4 -6.2M2.4 0.6Q7.4 0.2 11.2 4.2M2 1.2Q4.4 2 5.6 5" fill="none" stroke="#2a1650" stroke-width="0.6"/>`;
const MURCIELAGO_DIBUJO = `<g><g class="ruleta-murci-ala">${ALA_MURCI}</g></g><g transform="scale(-1 1)"><g class="ruleta-murci-ala">${ALA_MURCI}</g></g>
    <path d="M-3.4 -2L-3.6 -8L-0.9 -4.9H0.9L3.6 -8L3.4 -2C4.2 3.4 2 6.4 0 6.8C-2 6.4 -4.2 3.4 -3.4 -2Z" fill="#a77dff" stroke="#2a1650" stroke-width="1.2" stroke-linejoin="round"/>
    <path d="M-2 -0.4C-2.4 3 -1 4.8 0 5C1 4.8 2.4 3 2 -0.4" fill="none" stroke="rgba(255,255,255,0.8)" stroke-width="0.5" stroke-dasharray="1 0.8"/>
    <circle cx="-1.4" cy="-1.8" r="1" fill="#ffe14d" stroke="#2a1650" stroke-width="0.4"/><circle cx="1.4" cy="-1.8" r="1" fill="#ffe14d" stroke="#2a1650" stroke-width="0.4"/>
    <path d="M-1.1 0.8L-0.7 2L-0.2 0.8ZM0.2 0.8L0.7 2L1.1 0.8Z" fill="#ffffff"/>`;
const MURCIELAGO = `<svg viewBox="-19 -13 38 26" aria-hidden="true">${MURCIELAGO_DIBUJO}</svg>`;
// Los que van a su aire por la órbita (revolotean y se dan la vuelta): abejas, murciélagos y dragones
const VOLADORES = { abeja: () => ABEJA, murcielago: () => MURCIELAGO };
const DRAGON = (cual) => `<svg viewBox="-30 -26 60 52" aria-hidden="true">${dragon(cual)}</svg>`;

// lo que va, segundos por vuelta, cuánto va adelantado, inclinación, ancho y alto de la elipse y tamaño (lo
// ancho, en % del marco: la punta de la elipse menos medio planeta, siempre más que 49,5 %, fuera de la rueda)
const ORBITAS = {
  galaxia: [
    ["anillos", 19, 0, -12, 61, 15, 17, false],
    ["azul", 13, 4.5, 20, 57, 23, 9, true],
    ["luna", 9, 2, -34, 54, 10, 6, false],
    ["roja", 24, 15, 6, 59, 30, 7, true]
  ],
  colmena: [
    ["abeja", 9, 0, -10, 58, 26, 9, false],
    ["abeja", 7, 3, 24, 56, 17, 8, true],
    ["abeja", 11.5, 6.5, -30, 61, 33, 8.5, false]
  ],
  dragon: [
    ["jade", 13, 0, -14, 61, 20, 19, false],
    ["oro", 17, 7, 18, 59, 31, 14, true]
  ],
  halloween: [
    ["murcielago", 10, 0, -14, 59, 22, 15, false],
    ["murcielago", 7.5, 3, 22, 57, 30, 11, true],
    ["murcielago", 13, 6.5, -32, 61, 17, 12, false]
  ]
};

const enOrbita = (que) => (VOLADORES[que] || DRAGONES[que]
  ? `<div class="ruleta-planeta ruleta-abeja${DRAGONES[que] ? " ruleta-dragon" : ""}"><div class="ruleta-abeja-mira"><div class="ruleta-abeja-deriva"><div class="ruleta-abeja-zumba">${DRAGONES[que] ? DRAGON(que) : VOLADORES[que]()}</div></div></div></div>`
  : `<div class="ruleta-planeta">${PLANETAS[que]}</div>`);

export function extrasDeDiseno(diseno) {
  const lista = diseno && diseno.forma && ORBITAS[diseno.forma.aro];
  if (!lista) return "";
  return `<div class="ruleta-orbitas" aria-hidden="true">${lista.map(([que, vuelta, fase, inclina, ancho, alto, tam, alReves], k) =>
    `<div class="ruleta-orbita${alReves ? " al-reves" : ""}" style="--vuelta: ${vuelta}s; --fase: ${fase}s; --inclina: ${inclina}deg; --ancho: ${ancho}%; --alto: ${alto}%; --tam: ${tam}%; --k: ${k}">
      <div class="ruleta-orbita-x"><div class="ruleta-orbita-y">${enOrbita(que)}</div></div>
    </div>`).join("")}</div>`;
}
