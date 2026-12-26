// ---------- Muchos avisos seguidos, una sola vez ----------
//
// Al entrar llegan los perfiles y las conexiones de tus amigos de uno en uno: si cada uno repinta la
// pantalla, con veinte amigos se repinta cuarenta veces en un momento y la web se queda parada. Con esto,
// los que llegan juntos se atienden de una vez, en el siguiente fotograma (y, si siguen llegando, como mucho
// uno cada CADA). Los datos ya están guardados cuando se avisa: solo se junta el aviso.
//
//   const avisar = agrupar(() => { for (const funcion of oyentes) funcion(); });

const CADA = 100; // ms entre una vez y la siguiente

export function agrupar(funcion) {
  let pedido = false;
  let ultima = -CADA;
  const hacer = () => {
    if (!pedido) return;
    pedido = false;
    ultima = performance.now();
    funcion();
  };
  return () => {
    if (pedido) return;
    pedido = true;
    const falta = ultima + CADA - performance.now();
    // Con la pestaña escondida no hay fotogramas: ahí, con un temporizador
    if (falta > 0 || document.visibilityState !== "visible") setTimeout(hacer, Math.max(0, falta));
    else {
      requestAnimationFrame(hacer);
      setTimeout(hacer, CADA); // por si se esconde justo antes del fotograma
    }
  };
}
