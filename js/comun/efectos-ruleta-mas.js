// ---------- Efectos de la ruleta: los nueve de 2026-12-23 ----------
//
// Como los de js/comun/efectos-ruleta.js (donde está la lista, con sus nombres y precios) y con las mismas piezas de
// tela (js/comun/efectos-tela.js). Cada uno: «lanza», lo que hace al caer la ruleta, y «mini», lo que se ve alrededor
// de la rueda en su miniatura (dibujado con sus mismas piezas).

import {
  COLORES, al, lienzoSobre, animar, caer, desdeDetras, haciaArriba, frenarHacia, frena, muelle, llegar,
  oscuro, tono, ponerCanto, quitarCanto, saten, pespunte, parche, hilo, abultado, circulo, poligono, hojaCosida, estampar
} from "./efectos-tela.js";

const VUELTA = Math.PI * 2;
// Pinta algo en su sitio y deja el lienzo como estaba
const en = (ctx, x, y, giro, pinta) => {
  ctx.save();
  ctx.translate(x, y);
  if (giro) ctx.rotate(giro);
  pinta();
  ctx.restore();
};

// ---------- Caramelos raros ----------

// El de los juegos: una bola azul y las dos puntas del envoltorio, retorcidas
const punta = (lado) => (ctx, r) => {
  const y = (t) => t * r;
  ctx.beginPath();
  ctx.moveTo(lado * r * 0.62, y(-0.22));
  ctx.lineTo(lado * r * 1.5, y(-0.78));
  ctx.lineTo(lado * r * 1.42, y(-0.3));
  ctx.lineTo(lado * r * 1.72, y(0));
  ctx.lineTo(lado * r * 1.42, y(0.3));
  ctx.lineTo(lado * r * 1.5, y(0.78));
  ctx.lineTo(lado * r * 0.62, y(0.22));
  ctx.closePath();
};
function caramelo(ctx, r) {
  for (const lado of [-1, 1]) {
    parche(ctx, punta(lado), r, "#8fa8ff", { borde: "#2c3f9e", coser: false });
    ctx.beginPath();
    ctx.moveTo(lado * r * 0.9, 0);
    ctx.lineTo(lado * r * 1.46, 0);
    ctx.moveTo(lado * r * 0.94, -r * 0.16);
    ctx.lineTo(lado * r * 1.34, -r * 0.44);
    ctx.moveTo(lado * r * 0.94, r * 0.16);
    ctx.lineTo(lado * r * 1.34, r * 0.44);
    pespunte(ctx, "#8fa8ff", r * 0.8, "#ffffff");
  }
  parche(ctx, circulo, r * 0.86, "#5a78ee", { borde: "#2c3f9e", dentro: 0.7 });
  ctx.beginPath();
  ctx.ellipse(-r * 0.24, -r * 0.3, r * 0.2, r * 0.13, -0.6, 0, VUELTA);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
}
// La flecha de subir de nivel
const flechaArriba = poligono([[0, -1], [0.86, -0.08], [0.4, -0.08], [0.4, 0.9], [-0.4, 0.9], [-0.4, -0.08], [-0.86, -0.08]]);

function caramelos(zona, { rueda = null } = {}) {
  const l = lienzoSobre(zona, rueda);
  const particulas = Array.from({ length: 36 }, (_, i) => ({
    ...desdeDetras(l, haciaArriba(Math.PI * 1.1), 330 + Math.random() * 250),
    giro: Math.random() * 6, vgiro: (Math.random() - 0.5) * 9, r: 12 + Math.random() * 5, tam: 20, vida: 2.4 + Math.random() * 0.5,
    sale: i * 0.045, sube: i % 3 === 0 ? 0.42 + Math.random() * 0.3 : 0
  }));
  const cae = caer(560, 0.985);
  animar(l, particulas, (p, dt) => {
    if (p.sale > 0) { p.sale -= dt; return true; }
    if (p.flecha !== undefined) {
      p.flecha += dt;
      p.y -= 78 * dt;
      return p.flecha < 1.1;
    }
    if (p.sube > 0) {
      p.sube -= dt;
      if (p.sube <= 0 && !p.detras) p.flecha = 0;
    }
    return cae(p, dt);
  }, (ctx, p) => {
    if (p.sale > 0) return;
    if (p.flecha !== undefined) {
      // Se lo come alguien: sube de nivel
      ctx.globalAlpha = Math.min(1, (1.1 - p.flecha) * 3);
      const k = muelle(p.flecha / 0.3);
      if (k > 0.02) en(ctx, p.x, p.y, 0, () => { ctx.scale(k, k); parche(ctx, flechaArriba, p.r * 1.25, "#ffd84d", { borde: "#a8660a", dentro: 0.6 }); });
      return;
    }
    ctx.globalAlpha = Math.min(1, p.vida * 1.5);
    en(ctx, p.x, p.y, p.giro, () => caramelo(ctx, p.r));
  }, 4200);
}

// ---------- Botones ----------

const ondulado = (ctx, r) => {
  ctx.beginPath();
  for (let i = 0; i <= 48; i++) {
    const a = (i / 48) * VUELTA;
    const d = r * (0.93 + 0.07 * Math.cos(a * 8));
    ctx.lineTo(Math.cos(a) * d, Math.sin(a) * d);
  }
  ctx.closePath();
};
// Un botón de cuatro agujeros. cosido: de 0 a 1, cuánto del aspa de hilo lleva puesto
function boton(ctx, r, color, deHilo, cosido = 1, forma = circulo) {
  parche(ctx, forma, r, color, { dentro: 0.8 });
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.6, 0, VUELTA);
  ctx.lineWidth = Math.max(1, r * 0.1);
  ctx.strokeStyle = oscuro(color);
  ctx.stroke();
  const h = r * 0.24;
  for (const [x, y] of [[-h, -h], [h, -h], [-h, h], [h, h]]) {
    ctx.beginPath();
    ctx.arc(x, y, r * 0.12, 0, VUELTA);
    ctx.fillStyle = "#2a1c18";
    ctx.fill();
  }
  [[-h, -h, h, h], [h, -h, -h, h]].forEach(([x0, y0, x1, y1], i) => {
    const k = Math.min(1, cosido * 2 - i);
    if (k <= 0) return;
    hilo(ctx, () => {
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x0 + (x1 - x0) * k, y0 + (y1 - y0) * k);
    }, deHilo, Math.max(1.4, r * 0.13), { canto: false });
  });
}

// Salen rodando de detrás de la rueda, cada uno a su sitio, se cosen allí con su aspa de hilo y, al rato, se sueltan
function botones(zona, { rueda = null } = {}) {
  const l = lienzoSobre(zona, rueda);
  const particulas = Array.from({ length: 22 }, (_, i) => {
    const a = (i / 22) * VUELTA + (Math.random() - 0.5) * 0.16;
    const r = 12 + Math.random() * 9;
    const d = l.radio * (i % 2 ? 1.17 : 1.42) + r * 0.4;
    const p = desdeDetras(l, a, 0, 0.55);
    return {
      ...p, desde: { x: p.x, y: p.y }, hasta: { x: l.centro.x + Math.cos(a) * d, y: l.centro.y + Math.sin(a) * d }, r, t: -((i * 5) % 22) * 0.035,
      giro: (Math.random() - 0.5) * 0.9, color: COLORES[(i * 3) % COLORES.length], deHilo: i % 2 ? "#ffffff" : "#ffe9a8", forma: i % 3 ? circulo : ondulado,
      suelta: 2 + Math.random() * 0.4, vx: (Math.random() - 0.5) * 60, vy: -150
    };
  });
  animar(l, particulas, (p, dt) => {
    p.t += dt;
    if (p.t < p.suelta) [p.x, p.y] = llegar(p.desde, p.hasta, p.t / 0.45);
    else {
      p.vy += 900 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.giro += p.vx * 0.08 * dt;
    }
    return p.t < p.suelta + 0.9;
  }, (ctx, p) => {
    if (p.t <= 0) return;
    ctx.globalAlpha = Math.min(1, (p.suelta + 0.9 - p.t) * 2.5);
    en(ctx, p.x, p.y, p.giro + (1 - frena(p.t / 0.55)) * 7, () => boton(ctx, p.r, p.color, p.deHilo, p.t < p.suelta ? (p.t - 0.6) / 0.4 : 0, p.forma));
  }, 4400);
}

// ---------- Ovillos de lana ----------

// La madeja: vueltas de hilo en tres direcciones, con sus puntadas
function ovillo(ctx, r, color) {
  parche(ctx, circulo, r, color, { coser: false });
  const c = tono(color);
  for (const [giro, sitios] of [[0.5, [-0.55, -0.2, 0.15, 0.5]], [-0.75, [0.1, 0.42, 0.72]]]) {
    ctx.save();
    ctx.rotate(giro);
    ctx.beginPath();
    for (const y of sitios) {
      const x = Math.sqrt(1 - y * y) * 0.9;
      ctx.moveTo(-x * r, y * r);
      ctx.quadraticCurveTo(0, (y - 0.34) * r, x * r, y * r);
    }
    ctx.lineCap = "round";
    ctx.lineWidth = Math.max(1, r * 0.09);
    ctx.strokeStyle = c.oscuro;
    ctx.stroke();
    ctx.restore();
  }
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.78, Math.PI * 1.05, Math.PI * 1.75);
  pespunte(ctx, color, r);
}

// Ovillos que saltan de detrás de la rueda, botan abajo y se van desenrollando: dejan toda su lana por el camino
function ovillos(zona, { rueda = null } = {}) {
  const l = lienzoSobre(zona, rueda);
  const suelo = l.alto - 26;
  const particulas = Array.from({ length: 10 }, (_, i) => {
    const a = -Math.PI / 2 + ((i + 0.5) / 10 - 0.5) * Math.PI * 1.15;
    const p = desdeDetras(l, a, 250 + Math.random() * 170, 0.72);
    const r = 17 + Math.random() * 7;
    return { ...p, r, r0: r, tam: r, giro: 0, color: COLORES[(i * 2) % COLORES.length], lana: [[p.x, p.y]], fase: Math.random() * 6, vida: 3.4 + Math.random() * 0.4, sale: ((i * 3) % 10) * 0.05 };
  });
  animar(l, particulas, (p, dt) => {
    if (p.sale > 0) { p.sale -= dt; return true; }
    p.vy += 520 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.giro += (p.vx / p.r) * dt;
    if (p.y > suelo - p.r && p.vy > 0) {
      p.y = suelo - p.r;
      p.vy *= -0.62;
      p.vx *= 0.9;
    }
    // Suelta lana (algo rizada) y se va quedando más pequeño
    const [ux, uy] = p.lana[p.lana.length - 1];
    const d = Math.hypot(p.x - ux, p.y - uy);
    if (d > 6) {
      p.lana.push([p.x, p.y]);
      p.r = Math.max(p.r0 * 0.5, p.r - d * 0.011);
    }
    if (p.lana.length > 120) p.lana.shift();
    p.vida -= dt;
    return p.vida > 0;
  }, (ctx, p) => {
    if (p.sale > 0) return;
    ctx.globalAlpha = Math.min(1, p.vida * 1.6);
    if (p.lana.length > 3) {
      const rizada = p.lana.map(([x, y], i) => [x + Math.sin(i * 0.55 + p.fase) * 6.5, y + Math.cos(i * 0.55 + p.fase) * 6.5]);
      // (la punta de la lana se queda detrás de la rueda)
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, l.ancho, l.alto);
      ctx.arc(l.centro.x, l.centro.y, l.radio, 0, VUELTA);
      ctx.clip("evenodd");
      const trazar = () => {
        ctx.beginPath();
        ctx.moveTo(...rizada[0]);
        for (let i = 1; i < rizada.length - 1; i++) ctx.quadraticCurveTo(...rizada[i], (rizada[i][0] + rizada[i + 1][0]) / 2, (rizada[i][1] + rizada[i + 1][1]) / 2);
        ctx.lineTo(p.x, p.y);
      };
      hilo(ctx, trazar, p.color, 3.4);
      trazar();
      pespunte(ctx, p.color, 10);
      ctx.restore();
    }
    en(ctx, p.x, p.y, p.giro, () => ovillo(ctx, p.r, p.color));
  }, 4600);
}

// ---------- Cometas ----------

const ROMBO = [[0, -1], [0.74, -0.22], [0, 1.15], [-0.74, -0.22]];
// De cuatro retales, con sus varillas cosidas y su cola de lazos (onda: cómo se mueve)
function cometa(ctx, r, [uno, otro], onda) {
  const cola = (q) => [Math.sin(onda + q * 5) * r * 0.32 * q, r * (1.15 + q * 1.9)];
  hilo(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(0, r * 1.1);
    for (let i = 1; i <= 8; i++) ctx.lineTo(...cola(i / 8));
  }, "#fff4d6", Math.max(1.3, r * 0.09), { borde: "#7a5a3a", canto: false });
  [0.36, 0.66, 0.96].forEach((q, i) => {
    const [x, y] = cola(q);
    en(ctx, x, y, Math.cos(onda + q * 5) * 0.5, () => parche(ctx, poligono([[-1, -0.6], [0, -0.12], [1, -0.6], [1, 0.6], [0, 0.12], [-1, 0.6]]), r * 0.3, i % 2 ? otro : uno, { canto: false, coser: false }));
  });
  parche(ctx, poligono(ROMBO), r, uno, { coser: false });
  // Los retales de arriba a la derecha y de abajo a la izquierda, del otro color
  for (const [a, b] of [[0, 1], [2, 3]]) {
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.22);
    ctx.lineTo(ROMBO[a][0] * r, ROMBO[a][1] * r);
    ctx.lineTo(ROMBO[b][0] * r, ROMBO[b][1] * r);
    ctx.closePath();
    ctx.fillStyle = otro;
    ctx.fill();
    saten(ctx, otro);
  }
  ctx.beginPath();
  ctx.moveTo(0, -r * 0.94);
  ctx.lineTo(0, r * 1.06);
  ctx.moveTo(-r * 0.68, -r * 0.22);
  ctx.lineTo(r * 0.68, -r * 0.22);
  ctx.lineWidth = Math.max(1.4, r * 0.13);
  ctx.strokeStyle = oscuro(uno);
  ctx.stroke();
  pespunte(ctx, uno, r * 0.8, "#ffffff");
  poligono(ROMBO)(ctx, r);
  ctx.lineWidth = Math.max(1.2, r * 0.14);
  ctx.strokeStyle = oscuro(uno);
  ctx.stroke();
}

// Salen con su cuerda desde detrás de la rueda, se quedan bailando al viento y, al soltarse, se las lleva
function cometas(zona, { rueda = null } = {}) {
  const l = lienzoSobre(zona, rueda);
  const pares = [["#ff5a5a", "#ffd84d"], ["#4db8ff", "#ffffff"], ["#5fd068", "#ffe14d"], ["#a77dff", "#ff9fd6"], ["#ff8a2b", "#4db8ff"], ["#ff7ad9", "#fff4d6"], ["#2fb8a8", "#ffb84d"], ["#e8432a", "#ffffff"]];
  const particulas = pares.map((colores, i) => {
    const a = -Math.PI / 2 + ((i + 0.5) / 8 - 0.5) * Math.PI * 1.36;
    const p = desdeDetras(l, a, 0, 0.7);
    const d = l.radio * (i % 2 ? 1.62 : 1.36) + 14;
    return {
      ...p, a, colores, ancla: { x: l.centro.x + Math.cos(a) * l.radio * 0.9, y: l.centro.y + Math.sin(a) * l.radio * 0.9 },
      desde: { x: p.x, y: p.y }, hasta: { x: l.centro.x + Math.cos(a) * d, y: l.centro.y + Math.sin(a) * d },
      r: 18 + Math.random() * 6, tam: 34, t: -((i * 3) % 8) * 0.07, fase: Math.random() * 6, suelta: 2.2 + Math.random() * 0.35, vx: 0, vy: 0
    };
  });
  animar(l, particulas, (p, dt) => {
    p.t += dt;
    p.fase += dt * 3.2;
    if (p.t < p.suelta) {
      const [x, y] = llegar(p.desde, p.hasta, p.t / 0.8);
      const mece = frena(p.t / 0.8) * 11;
      p.x = x + Math.sin(p.fase) * mece;
      p.y = y + Math.sin(p.fase * 2) * mece * 0.45;
    } else frenarHacia(p, dt, Math.cos(p.a) * 130 + 60, -330, 2);
    return p.t < p.suelta + 1.1;
  }, (ctx, p) => {
    if (p.t <= 0) return;
    ctx.globalAlpha = Math.min(1, (p.suelta + 1.1 - p.t) * 2.2);
    if (p.t < p.suelta) {
      // La cuerda, hilvanada, desde detrás de la rueda
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, l.ancho, l.alto);
      ctx.arc(l.centro.x, l.centro.y, l.radio, 0, VUELTA);
      ctx.clip("evenodd");
      hilo(ctx, () => {
        ctx.beginPath();
        ctx.moveTo(p.ancla.x, p.ancla.y);
        ctx.quadraticCurveTo((p.ancla.x + p.x) / 2 + Math.sin(p.fase) * 12, (p.ancla.y + p.y) / 2 + 14, p.x, p.y);
      }, "#ffffff", 1.6, { borde: "#5a5a66", canto: false, raya: [5, 3] });
      ctx.restore();
    }
    en(ctx, p.x, p.y, Math.sin(p.fase) * 0.22 + Math.cos(p.a) * 0.3, () => cometa(ctx, p.r, p.colores, p.fase * 1.7));
  }, 4400);
}

// ---------- Diglett ----------

const DIGLETT = "#b08a6c";
const cuerpoDiglett = (ctx, r) => {
  ctx.beginPath();
  ctx.moveTo(-r * 0.78, r * 1.7);
  ctx.lineTo(-r * 0.78, -r * 0.2);
  ctx.bezierCurveTo(-r * 0.76, -r * 1.26, r * 0.76, -r * 1.26, r * 0.78, -r * 0.2);
  ctx.lineTo(r * 0.78, r * 1.7);
  ctx.closePath();
};
const PIEDRAS = [[-1.02, 0.62, 0.34], [-0.52, 0.82, 0.38], [0.04, 0.88, 0.36], [0.56, 0.8, 0.4], [1.04, 0.64, 0.32]];
const pedrusco = poligono([[0.95, -0.1], [0.5, -0.78], [-0.42, -0.72], [-0.98, 0.02], [-0.5, 0.76], [0.6, 0.7]]);
// asoma: de 0 (escondido) a 1; mira: hacia dónde (-1 a 1); guino: con los ojos cerrados
function diglett(ctx, r, asoma = 1, mira = 0, guino = false) {
  en(ctx, 0, (1 - asoma) * r * 2.1, 0, () => {
    estampar(ctx, `diglett ${Math.round(r)}`, r * 1.9, r, (c) => parche(c, cuerpoDiglett, r, DIGLETT, { borde: "#4c3526", dentro: 0.78 }));
    const x = mira * r * 0.14;
    for (const lado of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(x + lado * r * 0.27, -r * 0.42, r * 0.095, guino ? r * 0.03 : r * 0.2, 0, 0, VUELTA);
      ctx.fillStyle = "#1d1712";
      ctx.fill();
      if (guino) continue;
      ctx.beginPath();
      ctx.arc(x + lado * r * 0.27 + r * 0.02, -r * 0.52, r * 0.045, 0, VUELTA);
      ctx.fillStyle = "#ffffff";
      ctx.fill();
    }
    en(ctx, x * 1.5, r * 0.02, 0, () => {
      parche(ctx, (c, t) => { c.beginPath(); c.ellipse(0, 0, t * 1.42, t, 0, 0, VUELTA); }, r * 0.25, "#e58fb6", { borde: "#7c3a5a", coser: false, canto: false });
      ctx.beginPath();
      ctx.ellipse(-r * 0.12, -r * 0.09, r * 0.1, r * 0.05, -0.3, 0, VUELTA);
      ctx.fillStyle = "rgba(255, 255, 255, 0.8)";
      ctx.fill();
    });
  });
  // La tierra que levanta, delante de él
  const sale = Math.min(1, asoma * 1.8);
  PIEDRAS.forEach(([x, y, k], i) => en(ctx, x * r, (y + (1 - sale) * 0.7) * r, i * 1.3, () => {
    const t = Math.round(r * k);
    estampar(ctx, `piedra ${i % 2} ${t}`, t * 1.4, t, (c) => parche(c, pedrusco, t, i % 2 ? "#9a9aa6" : "#83838f", { borde: "#3f3f4a", dentro: 0.6 }));
  }));
}

// Se asoman por todo el borde de la rueda, miran a los lados, y se esconden para salir por otro sitio
function digletts(zona, { rueda = null } = {}) {
  const l = lienzoSobre(zona, rueda);
  const r = Math.max(18, Math.min(36, l.radio * 0.2));
  const particulas = [];
  for (let tanda = 0; tanda < 3; tanda++) {
    const gira = tanda * 0.42 + Math.random() * 0.3;
    for (let i = 0; i < 6; i++) {
      const a = gira + (i / 6) * VUELTA;
      particulas.push({ detras: true, siempreDetras: true, a, x: l.centro.x, y: l.centro.y, r: r * (0.85 + Math.random() * 0.3), t: -tanda * 0.95 - Math.random() * 0.3, dura: 1.35, lado: Math.random() < 0.5 ? -1 : 1, trio: tanda === 1 && i % 3 === 0 });
    }
  }
  // Los terrones que saltan al salir cada uno
  const cae = caer(700, 0.98);
  animar(l, particulas, (p, dt) => {
    if (p.terron) return cae(p, dt);
    const antes = p.t;
    p.t += dt;
    if (antes <= 0 && p.t > 0) {
      for (let k = 0; k < 5; k++) {
        const b = p.a + (Math.random() - 0.5) * 1.5;
        const v = 130 + Math.random() * 170;
        particulas.push({ terron: true, x: l.centro.x + Math.cos(p.a) * l.radio, y: l.centro.y + Math.sin(p.a) * l.radio, vx: Math.cos(b) * v, vy: Math.sin(b) * v - 60, giro: 0, vgiro: (Math.random() - 0.5) * 14, r: 5 + Math.random() * 4, vida: 0.9, color: k % 2 ? "#9a9aa6" : "#8a6248", detras: true });
      }
    }
    return p.t < p.dura;
  }, (ctx, p) => {
    if (p.terron) {
      ctx.globalAlpha = Math.min(1, p.vida * 3);
      en(ctx, p.x, p.y, p.giro, () => parche(ctx, pedrusco, p.r, p.color));
      return;
    }
    if (p.t <= 0) return;
    ctx.globalAlpha = 1;
    const asoma = p.t < p.dura - 0.22 ? muelle(p.t / 0.26) : 1 - frena((p.t - p.dura + 0.22) / 0.22);
    const mira = p.lado * Math.sin(Math.min(1, Math.max(0, (p.t - 0.35) / 0.7)) * VUELTA);
    const uno = (dx, dy, k) => en(ctx, p.x, p.y, p.a + Math.PI / 2, () => {
      ctx.translate(dx * p.r, -l.radio - p.r * (0.62 + dy));
      diglett(ctx, p.r * k, asoma, mira, Math.abs(p.t - 0.72) < 0.06);
    });
    if (p.trio) { uno(-0.95, 0, 0.82); uno(0.95, 0, 0.82); uno(0, 0.3, 0.95); } else uno(0, 0, 1);
  }, 4200);
}

// ---------- Wooloo ----------

const LANA = [[0, 0, 0.8], ...Array.from({ length: 11 }, (_, i) => [Math.cos((i / 11) * VUELTA) * 0.7, Math.sin((i / 11) * VUELTA) * 0.7, 0.33])];
const CARA_LANA = [[-0.3, -0.06, 0.24], [-0.06, -0.24, 0.27], [0.24, -0.2, 0.26]];
function wooloo(ctx, r) {
  for (const [x, y, giro] of [[-0.62, 0.78, 0.5], [-0.12, 1, 0.08], [0.44, 0.92, -0.35]]) {
    en(ctx, x * r, y * r, giro, () => parche(ctx, poligono([[-0.5, -1], [0.5, -1], [0.42, 1], [-0.42, 1]]), r * 0.22, "#6a4a3e", { borde: "#2f1e18", coser: false, canto: false }));
  }
  abultado(ctx, LANA, r, "#fbf9ff", { borde: "#8f93ac", de: "#a9b2d2", tela: false });
  // Los rizos de la lana, a puntadas
  ctx.beginPath();
  for (const [x, y, a] of [[-0.42, -0.3, 0], [-0.08, -0.52, 1], [-0.5, 0.24, 2.4], [-0.1, 0.34, 0.6], [0.3, 0.56, 3], [-0.2, -0.06, 4]]) {
    ctx.moveTo((x + 0.15 * Math.cos(a)) * r, (y + 0.15 * Math.sin(a)) * r);
    ctx.arc(x * r, y * r, r * 0.15, a, a + 3.6);
  }
  pespunte(ctx, "#fbf9ff", r * 0.75, "#a9b2d2");
  // La cara, con su flequillo de lana, y las trenzas
  en(ctx, r * 0.52, -r * 0.12, 0.08, () => {
    en(ctx, -r * 0.42, -r * 0.05, 0.5, () => parche(ctx, (c, t) => { c.beginPath(); c.ellipse(0, 0, t * 1.5, t, 0, 0, VUELTA); }, r * 0.14, "#6a4a3e", { borde: "#2f1e18", coser: false, canto: false }));
    parche(ctx, (c, t) => {
      c.beginPath();
      c.moveTo(-t * 0.72, -t * 0.7);
      c.bezierCurveTo(t * 0.2, -t * 1.3, t * 1.2, -t * 0.6, t * 1.12, t * 0.1);
      c.bezierCurveTo(t * 1.1, t * 0.8, t * 0.2, t * 1.1, -t * 0.3, t * 0.8);
      c.bezierCurveTo(-t * 0.8, t * 0.4, -t, -t * 0.3, -t * 0.72, -t * 0.7);
      c.closePath();
    }, r * 0.42, "#6a4a3e", { borde: "#2f1e18", dentro: 0.74, canto: false });
    for (const x of [0.06, 0.36]) {
      ctx.beginPath();
      ctx.ellipse(x * r, r * 0.02, r * 0.075, r * 0.09, 0, 0, VUELTA);
      ctx.fillStyle = "#f2d95c";
      ctx.fill();
      ctx.beginPath();
      ctx.rect((x - 0.055) * r, 0, r * 0.11, r * 0.055);
      ctx.fillStyle = "#1d1712";
      ctx.fill();
    }
    en(ctx, 0, -r * 0.26, 0, () => abultado(ctx, CARA_LANA, r, "#fbf9ff", { borde: "#8f93ac", de: "#a9b2d2", filo: Math.max(1.6, r * 0.12), tela: false }));
    for (const [x, y] of [[-0.2, 0.26], [-0.14, 0.46], [-0.04, 0.64]]) en(ctx, x * r, y * r, 0.3, () => parche(ctx, circulo, r * 0.15, "#c3c4cf", { borde: "#5d5f70", coser: false, canto: false }));
  });
}

// Se asoman, echan a rodar por el borde de la rueda dando botes y salen despedidos
function woloos(zona, { rueda = null } = {}) {
  const l = lienzoSobre(zona, rueda);
  const r = Math.max(17, Math.min(34, l.radio * 0.19));
  const particulas = Array.from({ length: 9 }, (_, i) => {
    const lado = i % 3 === 2 ? -1 : 1;
    const mio = r * (0.8 + Math.random() * 0.42);
    return {
      x: l.centro.x, y: l.centro.y, detras: true, siempreDetras: true, a: (i / 9) * VUELTA + Math.random() * 0.25, lado, r: mio, t: -((i * 4) % 9) * 0.09,
      va: 1.9 + Math.random() * 0.7, bota: 0.35 + Math.random() * 0.5, suelta: 2.2 + Math.random() * 0.5, giro: Math.random() * 6, vx: 0, vy: 0
    };
  });
  animar(l, particulas, (p, dt) => {
    p.t += dt;
    if (p.t < 0) return true;
    if (p.t < p.suelta) {
      const corre = Math.min(1, Math.max(0, (p.t - 0.3) / 0.3));
      p.a += p.lado * p.va * corre * dt;
      p.giro += p.lado * p.va * corre * (l.radio / p.r) * dt * 0.8;
      const d = l.radio + p.r * (-1.1 + 2.02 * muelle(p.t / 0.3)) + Math.abs(Math.sin((p.t - 0.3) * 5.2)) * p.r * p.bota * corre;
      const [x, y] = [l.centro.x + Math.cos(p.a) * d, l.centro.y + Math.sin(p.a) * d];
      if (p.t > 0.3) [p.vx, p.vy] = [(x - p.x) / dt, (y - p.y) / dt];
      [p.x, p.y] = [x, y];
    } else {
      if (p.siempreDetras) {
        p.siempreDetras = p.detras = false;
        [p.vx, p.vy] = [-Math.sin(p.a) * p.lado * 330 + Math.cos(p.a) * 120, Math.cos(p.a) * p.lado * 330 + Math.sin(p.a) * 120 - 120];
      }
      p.vy += 760 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.giro += p.lado * 9 * dt;
    }
    return p.t < p.suelta + 1;
  }, (ctx, p) => {
    if (p.t <= 0) return;
    ctx.globalAlpha = Math.min(1, (p.suelta + 1 - p.t) * 2.5);
    en(ctx, p.x, p.y, p.giro, () => estampar(ctx, `wooloo ${Math.round(p.r)}`, p.r * 1.45, p.r * 0.6, (c) => wooloo(c, p.r)));
  }, 4600);
}

// ---------- Enredadera en flor ----------

const petaloRedondo = (ctx, r) => {
  ctx.beginPath();
  ctx.moveTo(0, r);
  ctx.bezierCurveTo(-r * 1.05, r * 0.2, -r * 0.8, -r, 0, -r);
  ctx.bezierCurveTo(r * 0.8, -r, r * 1.05, r * 0.2, 0, r);
  ctx.closePath();
};
function florecita(ctx, r, color, petalos = 6) {
  for (let i = 0; i < petalos; i++) en(ctx, 0, 0, (i / petalos) * VUELTA, () => {
    ctx.translate(0, -r * 0.62);
    parche(ctx, petaloRedondo, r * 0.44, color, { dentro: 0.56 });
  });
  parche(ctx, circulo, r * 0.32, "#ffd84d", { borde: "#a8660a", canto: false, dentro: 0.56 });
}
// Un tramo de tallo por el borde de la rueda (de 0 a k), con sus hojas y sus flores
function tallo(ctx, { x, y }, radio, p, k) {
  const en1 = (q) => {
    const a = p.a + p.lado * p.abre * q;
    const d = radio * (0.96 + (p.sale + Math.sin(q * 7 + p.fase) * 0.055) * frena(q * 3));
    return [x + Math.cos(a) * d, y + Math.sin(a) * d, a];
  };
  const pasos = Math.max(2, Math.ceil(28 * k));
  const trazar = () => {
    ctx.beginPath();
    for (let i = 0; i <= pasos; i++) ctx.lineTo(...en1((i / pasos) * k).slice(0, 2));
  };
  const ancho = Math.max(3.4, radio * 0.03);
  hilo(ctx, trazar, "#4faf4a", ancho, { borde: "#1f5c2a" });
  trazar();
  pespunte(ctx, "#4faf4a", ancho * 2.8);
  for (let i = 1; i <= p.hojas; i++) {
    const q = i / (p.hojas + 0.6);
    const crece = muelle((k - q) / 0.12);
    if (crece < 0.03) continue;
    const [hx, hy, a] = en1(q);
    const fuera = i % 2 ? 1 : -1;
    en(ctx, hx, hy, a + Math.PI / 2 + p.lado * 0.5 + (fuera > 0 ? 0 : p.lado * 1.7), () => {
      ctx.scale(crece, crece);
      ctx.translate(0, -p.r * 0.95);
      const r = Math.round(p.r * 2) / 2;
      if (i % 3 === 0) estampar(ctx, `flor ${p.color} ${r}`, r * 1.6, r * 0.5, (c) => florecita(c, r * 1.12, p.color));
      else {
        const verde = i % 2 ? "#7ccf5a" : "#5fbf52";
        estampar(ctx, `hoja ${verde} ${r}`, r * 1.2, r * 0.8, (c) => hojaCosida(c, r * 0.86, verde, false));
      }
    });
  }
}
const unTallo = (i, cuantos) => ({
  a: Math.PI / 2 + ((i % 2 ? 1 : -1) * 0.1), lado: i % 2 ? -1 : 1, abre: 1.5 + Math.floor(i / 2) * 0.8, sale: 0.12 + Math.floor(i / 2) * 0.14, fase: i * 1.7,
  hojas: 9 + Math.floor(i / 2) * 2, color: ["#ff8fb8", "#ffffff", "#ffb84d", "#c79bff", "#7fd0ff", "#ff6b6b"][i % 6], cuantos
});

// Crece desde abajo por los dos lados, echa hojas, florece y, al final, se le caen las flores
function enredadera(zona, { rueda = null } = {}) {
  const l = lienzoSobre(zona, rueda);
  const r = Math.max(9, l.radio * 0.085);
  const particulas = Array.from({ length: 6 }, (_, i) => ({ ...unTallo(i, 6), tallo: true, r, detras: true, siempreDetras: true, t: -Math.floor(i / 2) * 0.16, dura: 3.1, x: l.centro.x, y: l.centro.y }));
  let caen = false;
  animar(l, particulas, (p, dt) => {
    if (!p.tallo) {
      p.fase += dt * 3;
      frenarHacia(p, dt, Math.sin(p.fase) * 50, 90, 1.6);
      p.giro += p.vgiro * dt;
      p.vida -= dt;
      return p.vida > 0;
    }
    p.t += dt;
    if (!caen && p.t > 2.2) {
      caen = true;
      for (let i = 0; i < 34; i++) {
        const a = Math.PI / 2 + (Math.random() - 0.5) * 5.4;
        const d = l.radio * (1.06 + Math.random() * 0.35);
        particulas.push({ x: l.centro.x + Math.cos(a) * d, y: l.centro.y + Math.sin(a) * d, vx: Math.cos(a) * 60, vy: -50 - Math.random() * 60, fase: Math.random() * 6, giro: Math.random() * 6, vgiro: (Math.random() - 0.5) * 4, r: r * 0.5, vida: 1.5 + Math.random() * 0.5, color: al(["#ff8fb8", "#ffffff", "#ffb84d", "#c79bff", "#7fd0ff", "#ff6b6b"]) });
      }
    }
    return p.t < p.dura;
  }, (ctx, p) => {
    if (!p.tallo) {
      ctx.globalAlpha = Math.min(1, p.vida * 2);
      en(ctx, p.x, p.y, p.giro, () => { ctx.scale(0.4 + 0.6 * Math.abs(Math.cos(p.fase)), 1); parche(ctx, petaloRedondo, p.r, p.color, { dentro: 0.56 }); });
      return;
    }
    if (p.t <= 0) return;
    ctx.globalAlpha = Math.min(1, (p.dura - p.t) * 2.2);
    tallo(ctx, l.centro, l.radio, p, Math.min(1.12, (p.t / 1.35) * 1.12));
  }, 4600);
}

// ---------- Cremallera ----------

const diente = poligono([[-0.5, -1], [0.5, -1], [0.62, 0.3], [0.3, 1], [-0.3, 1], [-0.62, 0.3]]);
function tirador(ctx, r) {
  en(ctx, 0, 0, 0, () => {
    // La lengüeta, que cuelga hacia atrás
    hilo(ctx, () => { ctx.beginPath(); ctx.ellipse(-r * 1.25, 0, r * 0.42, r * 0.3, 0, 0, VUELTA); }, "#e8b93a", r * 0.18, { borde: "#7a5208" });
    parche(ctx, (c, t) => { c.beginPath(); c.moveTo(-t * 1.5, -t * 0.34); c.lineTo(-t * 3, -t * 0.5); c.quadraticCurveTo(-t * 3.4, 0, -t * 3, t * 0.5); c.lineTo(-t * 1.5, t * 0.34); c.closePath(); }, r, "#e3350d", { borde: "#6e1405", coser: false });
    ctx.beginPath();
    ctx.moveTo(-r * 1.8, 0);
    ctx.lineTo(-r * 2.95, 0);
    pespunte(ctx, "#e3350d", r);
    parche(ctx, (c, t) => { c.beginPath(); c.moveTo(-t, -t * 0.62); c.lineTo(t * 0.7, -t * 1.05); c.quadraticCurveTo(t * 1.15, 0, t * 0.7, t * 1.05); c.lineTo(-t, t * 0.62); c.closePath(); }, r, "#f5c84a", { borde: "#7a5208", dentro: 0.62 });
  });
}
// La cremallera alrededor de la rueda: abierta entre 0 y «hasta» (en radianes, desde arriba), y el forro que se ve
function cremallera(ctx, { x, y }, radio, hasta, abre = 0.36) {
  const alto = (q) => abre * frena(Math.min(Math.max(0, hasta - q) / 1.15, 1)) * frena(Math.min(q / 0.7, 1)) * frena(Math.min(Math.max(0, VUELTA - q) / 0.7, 1));
  const punto = (q, d) => [x + Math.sin(q) * d, y - Math.cos(q) * d];
  const n = 90;
  const fuera = (mas) => { for (let i = 0; i <= n; i++) ctx.lineTo(...punto((i / n) * VUELTA, radio * (1.045 + alto((i / n) * VUELTA)) + mas)); };
  const cinta = Math.max(9, radio * 0.085);
  // La tela de fuera, el forro y su bordado
  ctx.beginPath();
  fuera(cinta);
  ctx.closePath();
  ponerCanto(ctx, cinta);
  ctx.fillStyle = "#2f5fc4";
  ctx.fill();
  quitarCanto(ctx);
  saten(ctx, "#2f5fc4");
  ctx.lineWidth = 2;
  ctx.strokeStyle = "#173270";
  ctx.lineJoin = "round";
  ctx.stroke();
  ctx.beginPath();
  fuera(cinta * 0.62);
  ctx.closePath();
  pespunte(ctx, "#2f5fc4", 15);
  ctx.beginPath();
  fuera(0);
  ctx.closePath();
  ctx.fillStyle = "#6a3fc4";
  ctx.fill();
  saten(ctx, "#6a3fc4");
  ctx.save();
  ctx.clip();
  for (let i = 0; i < 16; i++) {
    const q = ((i + 0.5) / 16) * VUELTA;
    const a = alto(q);
    if (a < abre * 0.5) continue;
    const color = COLORES[i % COLORES.length];
    en(ctx, ...punto(q, radio * (1.05 + abre * 0.48)), q, () => parche(ctx, i % 2 ? circulo : poligono([[0, -1], [0.75, 0], [0, 1], [-0.75, 0]]), radio * 0.062, color, { dentro: 0.6 }));
  }
  ctx.restore();
  // Los dientes: los de fuera van con la tela; los de dentro, pegados a la rueda
  const tam = Math.max(3.4, radio * 0.034);
  const cuantos = Math.round((VUELTA * radio * 1.05) / (tam * 2.5));
  for (let i = 0; i < cuantos; i++) {
    const q = (i / cuantos) * VUELTA;
    const deFuera = i % 2;
    const d = deFuera ? radio * (1.045 + alto(q)) + tam * 0.25 : radio * 1.03;
    en(ctx, ...punto(q, d), q + (deFuera ? Math.PI : 0), () => estampar(ctx, `diente ${i % 2} ${tam.toFixed(1)}`, tam * 1.6, 0, (c) => parche(c, diente, tam, deFuera ? "#f5c84a" : "#e8b93a", { borde: "#7a5208", coser: false, canto: false, tela: false })));
  }
}

// El tirador da la vuelta entera a la rueda y la cremallera se va abriendo detrás de él: se ve el forro, saltan retales
// y vuelve por donde vino, cerrándola
function cremalleras(zona, { rueda = null } = {}) {
  const l = lienzoSobre(zona, rueda);
  const IDA = 1.25;
  const PARA = 0.75;
  const VUELVE = 0.95;
  const total = IDA + PARA + VUELVE;
  const suave = (k) => (k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2);
  const particulas = [{ cierre: true, detras: true, siempreDetras: true, t: 0, x: l.centro.x, y: l.centro.y }];
  const cae = caer(520, 0.98);
  let saltaron = 0;
  const hasta = (t) => (VUELTA + 0.05) * (t < IDA ? suave(t / IDA) : t < IDA + PARA ? 1 : 1 - suave(Math.min(1, (t - IDA - PARA) / VUELVE)));
  animar(l, particulas, (p, dt) => {
    if (!p.cierre) return cae(p, dt);
    p.t += dt;
    // Por donde se abre van saltando retales
    while (p.t < IDA + PARA * 0.5 && saltaron < p.t * 34) {
      saltaron++;
      const q = Math.random() * Math.min(VUELTA, hasta(p.t));
      const [sx, sy] = [Math.sin(q), -Math.cos(q)];
      const v = 170 + Math.random() * 260;
      particulas.push({ x: l.centro.x + sx * l.radio * 1.14, y: l.centro.y + sy * l.radio * 1.14, vx: sx * v, vy: sy * v - 90, giro: Math.random() * 6, vgiro: (Math.random() - 0.5) * 12, r: 7 + Math.random() * 5, forma: saltaron % 3, color: al(COLORES), vida: 1.5 + Math.random() * 0.5 });
    }
    return p.t < total + 0.3;
  }, (ctx, p) => {
    if (!p.cierre) {
      ctx.globalAlpha = Math.min(1, p.vida * 2);
      en(ctx, p.x, p.y, p.giro, () => (p.forma === 2 ? boton(ctx, p.r, p.color, "#ffffff") : parche(ctx, p.forma ? poligono([[-1, -0.7], [1, -0.7], [1, 0.7], [-1, 0.7]]) : poligono([[0, -1], [0.8, 0], [0, 1], [-0.8, 0]]), p.r, p.color, { dentro: 0.62 })));
      return;
    }
    const [entra, sale] = [muelle(p.t / 0.25), Math.min(1, (total + 0.3 - p.t) / 0.28)];
    ctx.globalAlpha = Math.max(0, Math.min(1, sale));
    ctx.save();
    ctx.translate(l.centro.x, l.centro.y);
    ctx.scale(0.86 + 0.14 * entra, 0.86 + 0.14 * entra);
    const q = hasta(p.t);
    cremallera(ctx, { x: 0, y: 0 }, l.radio, q);
    const vuelve = p.t > IDA + PARA * 0.6;
    en(ctx, Math.sin(q) * l.radio * 1.045, -Math.cos(q) * l.radio * 1.045, q + (vuelve ? Math.PI : 0), () => tirador(ctx, Math.max(9, l.radio * 0.085)));
    ctx.restore();
  }, 4400);
}

// ---------- Aguja e hilo ----------

function aguja(ctx, r) {
  parche(ctx, (c, t) => {
    c.beginPath();
    c.moveTo(t * 1.9, 0);
    c.quadraticCurveTo(t * 0.2, -t * 0.16, -t * 1.2, -t * 0.2);
    c.quadraticCurveTo(-t * 1.75, -t * 0.2, -t * 1.75, 0);
    c.quadraticCurveTo(-t * 1.75, t * 0.2, -t * 1.2, t * 0.2);
    c.quadraticCurveTo(t * 0.2, t * 0.16, t * 1.9, 0);
    c.closePath();
  }, r, "#dfe6f0", { borde: "#55617a", coser: false });
  ctx.beginPath();
  ctx.ellipse(-r * 1.36, 0, r * 0.22, r * 0.075, 0, 0, VUELTA);
  ctx.fillStyle = "#3a4258";
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-r * 0.9, -r * 0.05);
  ctx.lineTo(r * 1, -r * 0.03);
  ctx.lineWidth = Math.max(1, r * 0.06);
  ctx.strokeStyle = "#ffffff";
  ctx.stroke();
}
const LOBULOS = 10;
// El bordado: una greca de ondas alrededor de la rueda. fase: 0 o media onda (las dos se cruzan)
const greca = (radio, q, fase, sentido) => {
  const a = -Math.PI / 2 + sentido * q * VUELTA;
  const d = radio * (1.2 + 0.12 * Math.cos(q * VUELTA * LOBULOS + fase * Math.PI));
  return [Math.cos(a) * d, Math.sin(a) * d];
};
function bordado(ctx, radio, desde, k, fase, sentido, color) {
  if (k - desde < 0.004) return;
  const pasos = Math.ceil(220 * (k - desde));
  const ancho = Math.max(3, radio * 0.03);
  const largo = radio * 0.075;
  hilo(ctx, () => {
    ctx.beginPath();
    for (let i = 0; i <= pasos; i++) ctx.lineTo(...greca(radio, desde + ((k - desde) * i) / pasos, fase, sentido));
  }, color, ancho, { raya: [largo, largo * 0.55], desde: desde * radio * 9.2 });
}
const corazoncito = (ctx, r) => {
  ctx.beginPath();
  ctx.moveTo(0, r * 0.95);
  ctx.bezierCurveTo(-r * 1.6, -r * 0.1, -r * 0.7, -r * 1.3, 0, -r * 0.45);
  ctx.bezierCurveTo(r * 0.7, -r * 1.3, r * 1.6, -r * 0.1, 0, r * 0.95);
  ctx.closePath();
};
// Los parches que quedan en los huecos de la greca, uno a uno
function retalDeGreca(ctx, radio, i, crece) {
  const a = -Math.PI / 2 + ((i + 0.5) / LOBULOS) * VUELTA;
  const color = COLORES[(i * 3) % COLORES.length];
  en(ctx, Math.cos(a) * radio * 1.2, Math.sin(a) * radio * 1.2, a + Math.PI / 2, () => {
    ctx.scale(crece, crece);
    if (i % 2) boton(ctx, radio * 0.075, color, "#ffffff");
    else parche(ctx, corazoncito, radio * 0.09, color, { dentro: 0.6 });
  });
}

// Dos agujas salen de detrás de la rueda y bordan a la vez, cada una hacia un lado, una greca a su alrededor; en cada
// hueco aparece un parche y, al final, se tira del hilo
function agujas(zona, { rueda = null } = {}) {
  const l = lienzoSobre(zona, rueda);
  const COSE = 1.75;
  const particulas = [{ t: 0 }];
  animar(l, particulas, (p, dt) => {
    p.t += dt;
    return p.t < 3.7;
  }, (ctx, p) => {
    const suave = (k) => (k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2);
    const k = suave(Math.max(0, Math.min(1, (p.t - 0.25) / COSE)));
    const tira = frena(Math.max(0, p.t - 2.85) / 0.7);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, l.ancho, l.alto);
    ctx.arc(l.centro.x, l.centro.y, l.radio, 0, VUELTA);
    ctx.clip("evenodd");
    ctx.translate(l.centro.x, l.centro.y);
    ctx.globalAlpha = Math.min(1, (3.7 - p.t) * 5);
    [[0, 1, "#ff4d7a"], [1, -1, "#ffd84d"]].forEach(([fase, sentido, color]) => bordado(ctx, l.radio, tira, k, fase, sentido, color));
    for (let i = 0; i < LOBULOS; i++) {
      // (cuando ya han pasado las dos agujas por allí)
      const cuando = Math.max((i + 0.5) / LOBULOS, 1 - (i + 0.5) / LOBULOS);
      const crece = muelle((k - cuando) / 0.1) * (1 - frena(Math.max(0, p.t - 2.9 - i * 0.03) / 0.3));
      if (k > cuando && crece > 0.02) retalDeGreca(ctx, l.radio, i, crece);
    }
    // Las agujas, por la punta del hilo, entrando y saliendo de la tela
    const r = Math.max(13, l.radio * 0.13);
    const entra = 1 - frena(p.t / 0.25);
    const seVa = Math.max(0, p.t - 0.25 - COSE);
    if (seVa < 0.5) [[0, 1], [1, -1]].forEach(([fase, sentido]) => {
      const q = Math.min(1, k + 0.0001);
      const [x0, y0] = greca(l.radio, q - 0.004, fase, sentido);
      const [x1, y1] = greca(l.radio, q + 0.004, fase, sentido);
      const a = Math.atan2(y1 - y0, x1 - x0);
      const lejos = r * 1.5 - entra * r * 5 + seVa * 900;
      en(ctx, x1 + Math.cos(a) * lejos, y1 + Math.sin(a) * lejos + Math.sin(p.t * 26) * 1.6, a, () => aguja(ctx, r));
    });
    ctx.restore();
  }, 4200);
}

// ---------- Lo que exporta: cada efecto y su miniatura ----------
//
// mini(c, pon, centro, radio): c, el lápiz; pon(x, y, escala, giro, pinta) dibuja algo en la miniatura (120 × 100)

const CENTRO = 60;
const SITIOS = [[16, 19], [104, 18], [12, 54], [108, 56], [19, 87], [101, 86], [42, 9], [80, 8]];

export const MAS = {
  "efecto-caramelos": {
    lanza: caramelos,
    mini: (c, pon) => {
      SITIOS.forEach(([x, y], i) => (i === 1 || i === 4 ? pon(x, y, 0.5, 0, () => parche(c, flechaArriba, 17, "#ffd84d", { borde: "#a8660a", dentro: 0.6 }))
        : pon(x, y, 0.5, [0.5, 0, -0.6, 0.7, 0, -0.4, -0.3, 0.5][i], () => caramelo(c, i > 5 ? 9 : 12))));
    }
  },
  "efecto-botones": {
    lanza: botones,
    mini: (c, pon) => SITIOS.forEach(([x, y], i) => pon(x, y, 0.5, i * 0.7, () => boton(c, i > 5 ? 12 : 17, COLORES[(i * 3) % 7], i % 2 ? "#ffffff" : "#ffe9a8", 1, i % 3 ? circulo : ondulado)))
  },
  "efecto-ovillos": {
    lanza: ovillos,
    mini: (c, pon) => {
      [[16, 22], [104, 24], [17, 84], [103, 84], [78, 10]].forEach(([x, y], i) => {
        const color = ["#ff5a5a", "#4db8ff", "#ffb84d", "#a77dff", "#5fd068"][i];
        const lado = x < CENTRO ? 1 : -1;
        pon(x, y, 0.5, 0, () => {
          hilo(c, () => { c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(lado * 26, 26, -lado * 6, 34, lado * 14, 44); c.bezierCurveTo(lado * 26, 50, lado * 30, 34, lado * 40, 30); }, color, 3);
          ovillo(c, i > 3 ? 13 : 17, color);
        });
      });
    }
  },
  "efecto-cometas": {
    lanza: cometas,
    detras: true,
    mini: (c, pon) => [[17, 17, -0.35, ["#ff5a5a", "#ffd84d"]], [103, 16, 0.35, ["#4db8ff", "#ffffff"]], [13, 62, -0.25, ["#5fd068", "#ffe14d"]], [107, 62, 0.25, ["#a77dff", "#ff9fd6"]]]
      .forEach(([x, y, giro, colores], i) => pon(x, y, 0.5, giro, () => cometa(c, 19, colores, i * 1.4)))
  },
  "efecto-digletts": {
    lanza: digletts,
    detras: true,
    mini: (c, pon) => [-52, 0, 52, 112, 180, 248].forEach((grados, i) => pon(CENTRO, 54, 1, (grados * Math.PI) / 180, () => {
      c.translate(0, -42.5);
      c.scale(0.5, 0.5);
      diglett(c, 15.5, 1, [1, 0, -1, 1, 0, -1][i]);
    }))
  },
  "efecto-wooloos": {
    lanza: woloos,
    mini: (c, pon) => [[-58, 0.1], [-8, -0.2], [48, 0.5], [118, 2], [238, 4]].forEach(([grados, giro], i) => pon(CENTRO + Math.sin((grados * Math.PI) / 180) * 45.5, 54 - Math.cos((grados * Math.PI) / 180) * 45.5, 0.5, giro, () => wooloo(c, i % 2 ? 16 : 18)))
  },
  "efecto-enredadera": {
    lanza: enredadera,
    detras: true,
    mini: (c, pon) => pon(CENTRO, 54, 0.4, 0, () => { for (let i = 0; i < 4; i++) tallo(c, { x: 0, y: 0 }, 88, { ...unTallo(i, 4), r: 13, abre: 2.5 + (i > 1 ? 0.2 : 0), hojas: 9 }, 1.1); })
  },
  "efecto-cremallera": {
    lanza: cremalleras,
    detras: true,
    mini: (c, pon) => pon(CENTRO, 54, 0.4, 0, () => {
      cremallera(c, { x: 0, y: 0 }, 88, 4.3, 0.3);
      pon.dentro(Math.sin(4.3) * 92, -Math.cos(4.3) * 92, 4.3, () => tirador(c, 11));
    })
  },
  "efecto-agujas": {
    lanza: agujas,
    detras: true,
    mini: (c, pon) => pon(CENTRO, 54, 0.4, 0, () => {
      bordado(c, 92, 0, 0.82, 0, 1, "#ff4d7a");
      bordado(c, 92, 0, 0.82, 1, -1, "#ffd84d");
      for (const i of [1, 2, 3, 4, 5, 6, 7, 8]) retalDeGreca(c, 92, i, 1);
      [[0, 1], [1, -1]].forEach(([fase, sentido]) => {
        const [x0, y0] = greca(92, 0.816, fase, sentido);
        const [x1, y1] = greca(92, 0.824, fase, sentido);
        const a = Math.atan2(y1 - y0, x1 - x0);
        pon.dentro(x1 + Math.cos(a) * 26, y1 + Math.sin(a) * 26, a, () => aguja(c, 17));
      });
    })
  }
};
