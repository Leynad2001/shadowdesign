// Favoritos y lista de comparación, guardados en el navegador.
// Funciones puras para poder probarlas sin DOM.

export const CLAVE_FAVORITOS = 'sd_favoritos';
export const CLAVE_COMPARAR = 'sd_comparar';
export const MAX_COMPARAR = 3;

export function alternarEnLista(lista = [], id = '', maximo = 0) {
  const limpia = (Array.isArray(lista) ? lista : []).map(String).filter(Boolean);
  const valor = String(id || '');
  if (!valor) return { lista: limpia, dentro: false };
  if (limpia.includes(valor)) {
    return { lista: limpia.filter((x) => x !== valor), dentro: false };
  }
  const siguiente = [...limpia, valor];
  return {
    lista: maximo > 0 ? siguiente.slice(-maximo) : siguiente,
    dentro: true
  };
}

export function leerLista(clave, almacen = globalThis.localStorage) {
  try {
    const crudo = almacen ? almacen.getItem(clave) : null;
    if (!crudo) return [];
    const datos = JSON.parse(crudo);
    if (!Array.isArray(datos)) return [];
    return datos.map(String).filter(Boolean);
  } catch {
    return [];
  }
}

export function guardarLista(clave, lista, almacen = globalThis.localStorage) {
  try {
    if (almacen) almacen.setItem(clave, JSON.stringify(lista.slice(0, 50)));
  } catch {
    // sin almacenamiento: solo dura la sesión
  }
}

export function esFavorito(id, almacen = globalThis.localStorage) {
  return leerLista(CLAVE_FAVORITOS, almacen).includes(String(id));
}

export function esComparado(id, almacen = globalThis.localStorage) {
  return leerLista(CLAVE_COMPARAR, almacen).includes(String(id));
}

export function alternarFavorito(id, almacen = globalThis.localStorage) {
  const { lista, dentro } = alternarEnLista(leerLista(CLAVE_FAVORITOS, almacen), id);
  guardarLista(CLAVE_FAVORITOS, lista, almacen);
  return { lista, dentro };
}

export function alternarComparado(id, almacen = globalThis.localStorage) {
  const { lista, dentro } = alternarEnLista(leerLista(CLAVE_COMPARAR, almacen), id, MAX_COMPARAR);
  guardarLista(CLAVE_COMPARAR, lista, almacen);
  return { lista, dentro };
}

export function vaciarComparar(almacen = globalThis.localStorage) {
  guardarLista(CLAVE_COMPARAR, [], almacen);
}
