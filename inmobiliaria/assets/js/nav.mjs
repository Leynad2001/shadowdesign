// Árbol de navegación de la cabecera: abrir, cerrar y teclado.
function iniciar() {
  for (const rama of document.querySelectorAll('[data-nav-rama]')) {
    const boton = rama.querySelector('.nav-rama__boton');
    const menu = rama.querySelector('.nav-arbol');
    if (!boton || !menu) continue;

    const cerrar = () => {
      menu.hidden = true;
      boton.setAttribute('aria-expanded', 'false');
      menu.style.removeProperty('top');
      menu.style.removeProperty('height');
      document.body.classList.remove('nav-abierto');
    };

    boton.addEventListener('click', (evento) => {
      evento.stopPropagation();
      const abierto = boton.getAttribute('aria-expanded') === 'true';
      if (abierto) {
        cerrar();
      } else {
        menu.hidden = false;
        boton.setAttribute('aria-expanded', 'true');
        if (window.matchMedia('(max-width: 979px)').matches) {
          const cabecera = rama.closest('.sitio-cabecera');
          const alto = cabecera ? Math.round(cabecera.getBoundingClientRect().bottom) : 0;
          menu.style.top = `${Math.max(0, alto)}px`;
          menu.style.height = `${Math.max(240, window.innerHeight - alto)}px`;
          document.body.classList.add('nav-abierto');
        }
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

    const puntero = window.matchMedia('(min-width: 980px)');

    const acomodar = (grupo) => {
      const ul = grupo.querySelector(':scope > ul');
      if (!ul) return;
      grupo.classList.remove('nav-grupo--izquierda');
      ul.style.removeProperty('width');
      if (!puntero.matches) return;
      // Abre siempre hacia la derecha, con el ancho que quepa en pantalla.
      const cajaMenu = menu.getBoundingClientRect();
      const disponible = Math.floor(window.innerWidth - cajaMenu.right - 12);
      const ancho = Math.max(210, Math.min(440, disponible));
      ul.style.width = ancho + 'px';
      grupo.classList.toggle('nav-grupo--angosto', ancho < 300);
    };

    const conHover = window.matchMedia('(hover: hover)');

    for (const grupo of menu.querySelectorAll('details.nav-grupo')) {
      grupo.addEventListener('mouseenter', () => {
        if (!puntero.matches || !conHover.matches) return;
        grupo.open = true;
        acomodar(grupo);
      });
      grupo.addEventListener('mouseleave', () => {
        if (puntero.matches && conHover.matches) grupo.open = false;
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

// Si se entra directo a un ancla, el contenido se pinta después y el navegador
// se queda a mitad de camino. Se recoloca al terminar de cargar.
function recolocarAncla() {
  const id = location.hash;
  if (!id || id === '#') return;
  const destino = document.querySelector(id);
  if (destino) destino.scrollIntoView({ block: 'start' });
}

window.addEventListener('load', () => {
  recolocarAncla();
  setTimeout(recolocarAncla, 400);
});
