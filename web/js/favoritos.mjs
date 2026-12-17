// Favoritos y lista de comparación, guardados en el navegador.
// Funciones puras para poder probarlas sin DOM. La sincronización con la
// cuenta de Appwrite vive en cuenta.mjs y usa estas funciones.

export const CLAVE_FAVORITOS = 'sd_favoritos';
export const CLAVE_COMPARAR = 'sd_comparar';
export const MAX_FAVORITOS = 50;
export const MAX_COMPARAR = 3;

/** Deja una lista de IDs limpia, sin repetidos y con el máximo indicado. */
export function sanearLista(lista = [], maximo = MAX_FAVORITOS) {
  const salida = [];
  for (const valor of Array.isArray(lista) ? lista : []) {
    const id = String(valor ?? '').trim();
    if (!id || salida.includes(id)) continue;
    salida.push(id);
    if (maximo > 0 && salida.length >= maximo) break;
  }
  return salida;
}

/** Une varias listas de favoritos sin duplicados y respetando el máximo. */
export function unirListas(...listas) {
  return sanearLista(listas.flat(), MAX_FAVORITOS);
}

export function alternarEnLista(lista = [], id = '', maximo = 0) {
  const limpia = sanearLista(lista, maximo || 0);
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
    return sanearLista(datos, clave === CLAVE_COMPARAR ? MAX_COMPARAR : MAX_FAVORITOS);
  } catch {
    return [];
  }
}

export function guardarLista(clave, lista, almacen = globalThis.localStorage) {
  try {
    const maximo = clave === CLAVE_COMPARAR ? MAX_COMPARAR : MAX_FAVORITOS;
    if (almacen) almacen.setItem(clave, JSON.stringify(sanearLista(lista, maximo)));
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
  const { lista, dentro } = alternarEnLista(leerLista(CLAVE_FAVORITOS, almacen), id, MAX_FAVORITOS);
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

export function vaciarFavoritos(almacen = globalThis.localStorage) {
  guardarLista(CLAVE_FAVORITOS, [], almacen);
}
