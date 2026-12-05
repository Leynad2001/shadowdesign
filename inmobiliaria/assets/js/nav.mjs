// Árbol de navegación de la cabecera: abrir, cerrar y teclado.
function iniciar() {
  for (const rama of document.querySelectorAll('[data-nav-rama]')) {
    const boton = rama.querySelector('.nav-rama__boton');
    const menu = rama.querySelector('.nav-arbol');
    if (!boton || !menu) continue;

    const cerrar = () => {
      menu.hidden = true;
      boton.setAttribute('aria-expanded', 'false');
    };

    boton.addEventListener('click', (evento) => {
      evento.stopPropagation();
      const abierto = boton.getAttribute('aria-expanded') === 'true';
      if (abierto) {
        cerrar();
      } else {
        menu.hidden = false;
        boton.setAttribute('aria-expanded', 'true');
      }
    });

    document.addEventListener('click', (evento) => {
      if (!rama.contains(evento.target)) cerrar();
    });

    document.addEventListener('keydown', (evento) => {
      if (evento.key === 'Escape' && !menu.hidden) {
        cerrar();
        boton.focus();
      }
    });

    menu.addEventListener('click', (evento) => {
      if (evento.target.closest('a')) cerrar();
    });
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', iniciar);
} else {
  iniciar();
}
