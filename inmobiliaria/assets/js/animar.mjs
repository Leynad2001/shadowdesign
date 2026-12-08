// Aparición suave al bajar y cifras que cuentan.
// Si el navegador pide menos movimiento, todo aparece de golpe y sin transición.
const menosMovimiento = () => {
  try {
    return globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches === true;
  } catch {
    return false;
  }
};

// Los elementos de un mismo grupo entran escalonados: 55 ms entre uno y otro,
// y a partir del sexto todos a la vez para no hacer esperar al visitante.
const PASO_CASCADA = 55;
const TOPE_CASCADA = 6;

/** Retardo, en milisegundos, de un elemento según su posición en el grupo. */
export function retardoCascada(indice) {
  const posicion = Number.isFinite(indice) ? Math.max(0, Math.floor(indice)) : 0;
  return Math.min(posicion, TOPE_CASCADA - 1) * PASO_CASCADA;
}

/** Posición del elemento entre sus hermanos que también aparecen. */
function posicionEnGrupo(elemento) {
  const padre = elemento.parentElement;
  if (!padre) return 0;
  let posicion = 0;
  for (const hermano of padre.children) {
    if (hermano === elemento) return posicion;
    if (hermano.hasAttribute('data-reveal')) posicion += 1;
  }
  return 0;
}

let observador = null;

function observar(elementos) {
  if (menosMovimiento() || typeof IntersectionObserver !== 'function') {
    for (const elemento of elementos) {
      elemento.classList.remove('pendiente');
      elemento.classList.add('es-visible');
    }
    return;
  }

  if (!observador) {
    observador = new IntersectionObserver((entradas) => {
      for (const entrada of entradas) {
        if (!entrada.isIntersecting) continue;
        entrada.target.classList.remove('pendiente');
        entrada.target.classList.add('es-visible');
        observador.unobserve(entrada.target);
      }
    }, { rootMargin: '0px 0px -6% 0px', threshold: 0.05 });
  }

  for (const elemento of elementos) observador.observe(elemento);
}

/**
 * Prepara los `[data-reveal]`. Solo se ocultan los que están por debajo de la
 * pantalla, así que lo que ya se ve no parpadea y sin JavaScript no se pierde nada.
 */
export function revelar(raiz = document) {
  const pendientes = [...raiz.querySelectorAll('[data-reveal]:not(.es-visible):not(.pendiente)')];
  if (pendientes.length === 0) return;

  const abajo = [];
  for (const elemento of pendientes) {
    elemento.style.transitionDelay = `${retardoCascada(posicionEnGrupo(elemento))}ms`;
    const caja = elemento.getBoundingClientRect();
    if (caja.top > globalThis.innerHeight * 0.9) {
      elemento.classList.add('pendiente');
      abajo.push(elemento);
    } else {
      elemento.classList.add('es-visible');
    }
  }

  if (abajo.length > 0) observar(abajo);
}

/** Cuenta de 0 al valor en un elemento, una sola vez. */
export function contar(elemento, valor, { duracion = 900 } = {}) {
  if (!elemento) return;
  const destino = Number(valor) || 0;
  if (menosMovimiento() || typeof requestAnimationFrame !== 'function') {
    elemento.textContent = String(destino);
    return;
  }
  const inicio = performance.now();
  const paso = (ahora) => {
    const avance = Math.min(1, (ahora - inicio) / duracion);
    const suavizado = 1 - Math.pow(1 - avance, 3);
    elemento.textContent = String(Math.round(destino * suavizado));
    if (avance < 1) requestAnimationFrame(paso);
  };
  requestAnimationFrame(paso);
}
