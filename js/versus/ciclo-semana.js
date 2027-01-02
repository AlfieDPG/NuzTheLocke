// ---------- Un locke de la semana distinto cada semana, solo ----------
//
// La web no tiene servidor que haga nada a una hora. Por eso, cada vez que el administrador entra, aquí se deja preparado lo de
// los dos próximos viernes: el locke, su registro y su mensaje de inicio. Nadie lo ve hasta las 18:00 de su día
// (js/comun/semana-horas.js): a esa hora, la web de cada uno deja de ofrecer el de antes y su anuncio, y ofrece el nuevo.
//
// Así basta con que el administrador entre una vez cada dos semanas. Si no entra, no se rompe nada: sigue abierto el último.
//
// Van saliendo en el orden de ./semanas-preparadas.js y, al acabarse, vuelven a empezar. Los que ya han pasado se cierran del
// todo y su mensaje se borra.

import { crearLocke, lockesDelServidor, misLockesDeMasAdelante } from "../comun/lockes.js";
import { crearHilos } from "../comun/foro.js";
import { usuarioActual } from "../comun/nube.js";
import { miPerfil, guardarMiPerfil } from "../comun/perfiles.js";
import { editarMensaje } from "../comun/regalos.js";
import { PLAZAS, TIPO_SEMANA, claveDe, dejarDeOfrecer, hiloDelRegistro, idDeAnuncio, olvidarRegistros, registrosMios } from "../comun/semana.js";
import { proximosCambios } from "../comun/semana-horas.js";
import { PREPARADAS } from "./semanas-preparadas.js";
import { textosDelAnuncio } from "./anuncio-semana.js";

const CUANTOS = 2;

export async function ponerAlDiaElCiclo() {
  if (!miPerfil() || !lockesDelServidor()) return;
  // (con la web abierta en dos pestañas, solo una)
  if (!navigator.locks) return hacer();
  return navigator.locks.request("ciclo-semana", { ifAvailable: true }, (mio) => (mio ? hacer() : undefined));
}

async function hacer() {
  olvidarRegistros();
  const registros = await registrosMios();
  const faltan = proximosCambios(CUANTOS).filter((dia) => !registros.some((suyo) => suyo.clave.startsWith(`${dia}_`)));
  const hilos = [];
  for (const dia of faltan) {
    // (si la otra vez se quedó a medias, su locke ya está creado)
    const locke = misLockesDeMasAdelante().find((cada) => cada.semana === dia) || await crear(dia);
    await editarMensaje({ id: idDeAnuncio(locke.id) }, { ...await textosDelAnuncio(locke, false), estilo: "semana" });
    hilos.push(hiloDelRegistro(locke));
  }
  // Lo último, el registro: sin él no se ofrece
  if (hilos.length) await crearHilos(hilos);

  const empezados = registros.filter((suyo) => suyo.empezado && !suyo.cerrado);
  for (const suyo of empezados.slice(0, -1)) await dejarDeOfrecer(suyo.clave);
  olvidarRegistros();
}

// El siguiente de la lista que no se haya usado; si ya han salido todos, otra vez desde el principio
async function crear(semana) {
  const { uid } = usuarioActual();
  const perfil = miPerfil();
  const hechas = (perfil.semanasHechas || []).filter((id) => PREPARADAS.some((cada) => cada.id === id));
  const suyas = hechas.length >= PREPARADAS.length ? [] : hechas;
  const { id, nombre, descripcion, juego, vidas, premio, normas, randomizer, arbitro } = PREPARADAS.find((cada) => !suyas.includes(cada.id));
  const datos = {
    nombre, descripcion, tipo: TIPO_SEMANA, juego, juegoOtro: "", vidas, vidasIlimitadas: false, normas, rutasPropias: null, capsPropios: null,
    randomizer, arbitro, publico: true, combates: [], invitados: [], nombres: { [uid]: perfil.nombre }, fotos: { [uid]: perfil.foto || "" },
    semana, plazas: PLAZAS, premio
  };
  const nuevo = await crearLocke(datos);
  await guardarMiPerfil({ semanasHechas: [...suyas, id] });
  return { ...datos, id: nuevo, vidasIniciales: vidas };
}
