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

    const puntero = window.matchMedia('(min-width: 1200px) and (hover: hover)');

    const acomodar = (grupo) => {
      if (!puntero.matches) {
        grupo.classList.remove('nav-grupo--izquierda');
        return;
      }
      const panel = grupo.querySelector(':scope > ul');
      if (!panel) return;
      grupo.classList.remove('nav-grupo--izquierda');
      const caja = panel.getBoundingClientRect();
      if (caja.right > window.innerWidth - 8) {
        grupo.classList.add('nav-grupo--izquierda');
      }
    };

    for (const grupo of menu.querySelectorAll('details.nav-grupo')) {
      grupo.addEventListener('mouseenter', () => {
        if (!puntero.matches) return;
        grupo.open = true;
        acomodar(grupo);
      });
      grupo.addEventListener('mouseleave', () => {
        if (puntero.matches) grupo.open = false;
      });
    }

    document.addEventListener('click', (evento) => {
      const resumen = evento.target.closest('.nav-grupo > summary');
      if (resumen) acomodar(resumen.parentElement);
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
