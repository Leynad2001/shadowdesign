// Aritmética pura de los botones que suben o bajan un campo numérico.
export function valorConPaso(valorActual, direccion, { paso = 1, minimo = 0 } = {}) {
  const dir = Math.sign(Number(direccion) || 0);
  if (!dir) return null;
  const salto = Number(paso);
  const pasoValido = Number.isFinite(salto) && salto > 0 ? salto : 1;
  const piso = Number.isFinite(Number(minimo)) ? Number(minimo) : 0;
  const texto = String(valorActual ?? '').trim();
  if (texto === '') {
    if (dir < 0) return null;
    return Math.max(piso, pasoValido);
  }
  const actual = Number(texto);
  if (!Number.isFinite(actual)) return null;
  return Math.max(piso, actual + dir * pasoValido);
}

/** Ejecuta la acción al pulsar y la repite mientras se mantiene presionado el botón. */
export function conRepeticion(control, accion, { retraso = 420, intervalo = 75 } = {}) {
  let espera = null;
  let repeticion = null;
  const parar = () => {
    clearTimeout(espera);
    clearInterval(repeticion);
    espera = null;
    repeticion = null;
  };
  const pulsar = () => {
    parar();
    accion();
    espera = setTimeout(() => {
      repeticion = setInterval(accion, intervalo);
    }, retraso);
  };
  control.addEventListener('pointerdown', (evento) => {
    if (evento.button !== undefined && evento.button !== 0) return;
    pulsar();
  });
  control.addEventListener('pointerup', parar);
  control.addEventListener('pointercancel', parar);
  control.addEventListener('pointerleave', parar);
  control.addEventListener('click', (evento) => {
    if (evento.detail === 0) accion();
  });
  control.addEventListener('contextmenu', (evento) => evento.preventDefault());
  return parar;
}
