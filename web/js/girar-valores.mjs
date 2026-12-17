// Tarjetas de «Cómo trabajamos»: se giran al pasar el cursor (CSS) y, en
// pantallas táctiles o con teclado, al pulsarlas. Mantiene aria-expanded.
const tarjetas = document.querySelectorAll('.valor-tarjeta[data-girar]');

for (const tarjeta of tarjetas) {
  const boton = tarjeta.querySelector('.valor-tarjeta__toggle');
  if (!boton) continue;
  const titulo = tarjeta.querySelector('h3')?.textContent.trim() || 'la tarjeta';

  const aplicar = (girada) => {
    tarjeta.classList.toggle('es-girada', girada);
    boton.setAttribute('aria-expanded', girada ? 'true' : 'false');
    boton.setAttribute('aria-label', `${girada ? 'Ocultar' : 'Mostrar'} explicación: ${titulo}`);
  };

  boton.addEventListener('click', () => {
    aplicar(!tarjeta.classList.contains('es-girada'));
  });

  tarjeta.addEventListener('keydown', (evento) => {
    if (evento.key === 'Escape' && tarjeta.classList.contains('es-girada')) {
      aplicar(false);
      boton.focus();
    }
  });
}
