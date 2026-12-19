// Orden de «Recién publicadas»: la fecha de alta manda y, si dos propiedades
// comparten día, va primero la que se añadió después (el catálogo las guarda
// al final). No modifica la lista original.
export function fechaDeAlta(inmueble) {
  const texto = String(inmueble?.alta || '').trim();
  const tiempo = Date.parse(texto);
  return Number.isFinite(tiempo) ? tiempo : 0;
}

export function ordenarPorAlta(lista = [], referencia = lista) {
  const posicion = new Map();
  (Array.isArray(referencia) ? referencia : []).forEach((inmueble, indice) => {
    posicion.set(inmueble, indice);
  });

  return [...(Array.isArray(lista) ? lista : [])].sort((a, b) => {
    const diferencia = fechaDeAlta(b) - fechaDeAlta(a);
    if (diferencia !== 0) return diferencia;

    const indiceA = posicion.has(a) ? posicion.get(a) : -1;
    const indiceB = posicion.has(b) ? posicion.get(b) : -1;
    if (indiceA !== indiceB) return indiceB - indiceA;

    return String(b?.ref || '').localeCompare(String(a?.ref || ''), 'es', { numeric: true });
  });
}
