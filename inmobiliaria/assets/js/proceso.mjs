// Proceso en cuatro pasos: un panel abierto a la vez.
// Con ratón se abre al pasar por encima y se cierra al salir de la lista;
// con el dedo solo responde al toque (no hay hover que valga).

const pasos = [...document.querySelectorAll('.paso')];
const lista = document.querySelector('.pasos');

if (pasos.length > 0 && lista) {
  const abrir = (paso) => {
    for (const otro of pasos) {
      otro.removeAttribute('data-abierto');
      otro.querySelector('.paso__boton')?.setAttribute('aria-expanded', 'false');
    }
    paso.setAttribute('data-abierto', '');
    paso.querySelector('.paso__boton')?.setAttribute('aria-expanded', 'true');
    lista.setAttribute('data-hay-abierto', '');
  };

  const cerrar = (paso) => {
    paso.removeAttribute('data-abierto');
    paso.querySelector('.paso__boton')?.setAttribute('aria-expanded', 'false');
    if (!pasos.some((otro) => otro.hasAttribute('data-abierto'))) {
      lista.removeAttribute('data-hay-abierto');
    }
  };

  const cerrarTodos = () => {
    for (const paso of pasos) {
      paso.removeAttribute('data-abierto');
      paso.querySelector('.paso__boton')?.setAttribute('aria-expanded', 'false');
    }
    lista.removeAttribute('data-hay-abierto');
  };

  const hoverCapaz = window.matchMedia('(hover: hover)').matches;
  let recien = { paso: null, cuando: 0 };

  for (const paso of pasos) {
    const boton = paso.querySelector('.paso__boton');
    if (!boton) continue;

    boton.addEventListener('click', () => {
      // El toque que acaba de abrir la tarjeta no debe cerrarla en el acto.
      if (recien.paso === paso && performance.now() - recien.cuando < 700) return;
      if (!hoverCapaz && paso.hasAttribute('data-abierto')) cerrar(paso);
      else abrir(paso);
    });

    // Teclado: al enfocar un paso se abre.
    boton.addEventListener('focusin', () => abrir(paso));

    if (hoverCapaz) {
      // Ratón: se abre al pasar por encima y se cierra al salir de la lista.
      paso.addEventListener('pointerenter', () => abrir(paso));
    }
  }

  if (hoverCapaz) {
    lista.addEventListener('pointerleave', cerrarTodos);
    lista.addEventListener('focusout', (evento) => {
      if (!lista.contains(evento.relatedTarget)) cerrarTodos();
    });
  } else {
    // En pantallas táctiles, tocar cualquier parte de la tarjeta la abre.
    for (const paso of pasos) {
      paso.addEventListener('pointerdown', () => {
        if (paso.hasAttribute('data-abierto')) return;
        abrir(paso);
        recien = { paso, cuando: performance.now() };
      }, { passive: true });
    }
  }
}
