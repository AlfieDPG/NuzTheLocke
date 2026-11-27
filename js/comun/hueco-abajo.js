// Lo que queda entre el final del contenido y el borde de abajo de la ventana: el relleno de <main>
// (el hueco de la costura, css/layout.css: --hueco-contenido) y el margen de fuera de la tarjeta
// (--margen-tarjeta). Para lo que se estira hasta abajo (Amigos, Foro, la pantalla de Jugar).
export function huecoAbajo() {
  const main = document.querySelector(".contenido > main");
  if (!main) return 16;
  const suyo = getComputedStyle(main);
  const tarjeta = getComputedStyle(main.parentElement);
  return (parseFloat(suyo.paddingBottom) || 0) + (parseFloat(suyo.marginBottom) || 0) + (parseFloat(tarjeta.marginBottom) || 0);
}
