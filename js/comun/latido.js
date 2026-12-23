// ---------- Un temporizador que no se frena en segundo plano ----------
//
// Con la pestaña escondida más de cinco minutos, Chrome solo deja correr los setInterval una vez por minuto.
// Los de un worker no los frena. Para lo que tiene que ir al momento aunque la web esté detrás del juego:
// vigilar la partida (js/partida/vinculo.js).
//
//   const parar = cadaTanto(ms, hacer)

export function cadaTanto(ms, hacer) {
  let parar = () => {};
  const sinWorker = () => {
    const id = setInterval(hacer, ms);
    parar = () => clearInterval(id);
  };
  try {
    const url = URL.createObjectURL(new Blob([`setInterval(() => postMessage(0), ${Number(ms)});`], { type: "text/javascript" }));
    const trabajador = new Worker(url);
    trabajador.onmessage = () => hacer();
    trabajador.onerror = () => {
      trabajador.terminate();
      sinWorker();
    };
    parar = () => {
      trabajador.terminate();
      URL.revokeObjectURL(url);
    };
  } catch (error) {
    sinWorker();
  }
  return () => parar();
}
