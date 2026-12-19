// Modelo y validación del catálogo de inmuebles.

export const ESTADOS = ['disponible', 'reservado', 'vendido'];
export const TIPOS = ['casa', 'apartamento', 'solar', 'local', 'oficina'];
export const OPERACIONES = ['venta', 'alquiler'];
export const ELECTRICIDAD = ['estable', 'frecuentes', 'constantes', 'priorizado'];

// Características que se marcan con una casilla en el panel. Cualquier otra se
// escribe a mano en «Otras características».
export const CARACTERISTICAS_COMUNES = [
  'patio',
  'terraza',
  'balcón',
  'jardín',
  'parqueo',
  'garaje',
  'piscina',
  'amueblado',
  'cocina equipada',
  'cuarto de servicio',
  'dos plantas',
  'agua las 24 h',
  'vista al mar',
  'cerca del mar'
];

const REFERENCIA = /^REF-\d{3}$/;

function etiqueta(inmueble) {
  if (inmueble && typeof inmueble.ref === 'string' && inmueble.ref.trim()) {
    return ` la referencia ${inmueble.ref}`;
  }
  return ' el inmueble';
}

export function validarInmueble(inmueble, { refs = new Set(), demo = false } = {}) {
  const errores = [];
  const dato = inmueble && typeof inmueble === 'object' ? inmueble : {};
  const ref = dato.ref;
  const prefijo = `En${etiqueta(dato)}:`;

  if (typeof ref !== 'string' || !REFERENCIA.test(ref)) {
    errores.push(`${prefijo} la ref debe tener el formato REF-001.`);
  } else if (refs.has(ref)) {
    errores.push(`${prefijo} la referencia está duplicada en el catálogo.`);
  }

  if (typeof dato.titulo !== 'string' || !dato.titulo.trim()) {
    errores.push(`${prefijo} falta el título.`);
  }
  if (!TIPOS.includes(dato.tipo)) {
    errores.push(`${prefijo} el tipo debe ser uno de: ${TIPOS.join(', ')}.`);
  }
  if (!OPERACIONES.includes(dato.operacion)) {
    errores.push(`${prefijo} la operación debe ser venta o alquiler.`);
  }
  if (!Number.isInteger(dato.precio) || dato.precio <= 0) {
    errores.push(`${prefijo} el precio debe ser un número entero mayor que cero, en USD.`);
  }
  if (typeof dato.zona !== 'string' || !dato.zona.trim()) {
    errores.push(`${prefijo} falta la zona.`);
  }
  if (typeof dato.municipio !== 'string' || !dato.municipio.trim()) {
    errores.push(`${prefijo} falta el municipio.`);
  }
  for (const campo of ['habitaciones', 'banos', 'metros', 'plantas']) {
    if (!Number.isInteger(dato[campo]) || dato[campo] < 0) {
      errores.push(`${prefijo} ${campo} debe ser un número entero.`);
    }
  }
  if (!Array.isArray(dato.caracteristicas)) {
    errores.push(`${prefijo} características debe ser una lista.`);
  }
  for (const campo of ['gasCalle', 'telefonoFijo', 'cisterna']) {
    if (dato[campo] !== undefined && typeof dato[campo] !== 'boolean') {
      errores.push(`${prefijo} ${campo} debe ser verdadero o falso.`);
    }
  }
  if (dato.electricidad !== undefined && !ELECTRICIDAD.includes(dato.electricidad)) {
    errores.push(`${prefijo} electricidad debe ser uno de: ${ELECTRICIDAD.join(', ')}.`);
  }
  if (typeof dato.descripcion !== 'string' || !dato.descripcion.trim()) {
    errores.push(`${prefijo} falta la descripción.`);
  }
  if (!demo && (!Array.isArray(dato.fotos) || dato.fotos.length === 0)) {
    errores.push(`${prefijo} debe tener al menos una foto.`);
  }
  if (dato.destacado !== undefined && typeof dato.destacado !== 'boolean') {
    errores.push(`${prefijo} destacado debe ser verdadero o falso.`);
  }
  if (dato.masBuscada !== undefined && typeof dato.masBuscada !== 'boolean') {
    errores.push(`${prefijo} masBuscada debe ser verdadero o falso.`);
  }
  if (dato.anioConstruccion !== undefined && dato.anioConstruccion !== null) {
    if (!Number.isInteger(dato.anioConstruccion) || dato.anioConstruccion < 1500 || dato.anioConstruccion > 2100) {
      errores.push(`${prefijo} el año de construcción debe ser un número entero entre 1500 y 2100.`);
    }
  }
  for (const campo of ['documentos', 'formaPago']) {
    if (dato[campo] !== undefined && dato[campo] !== null && typeof dato[campo] !== 'string') {
      errores.push(`${prefijo} ${campo} debe ser texto.`);
    }
  }
  if (dato.negociable !== undefined && dato.negociable !== null && typeof dato.negociable !== 'boolean') {
    errores.push(`${prefijo} negociable debe ser verdadero o falso.`);
  }
  for (const campo of ['video', 'plano']) {
    if (dato[campo] !== undefined && dato[campo] !== null) {
      const url = typeof dato[campo] === 'string' ? dato[campo].trim() : '';
      if (typeof dato[campo] !== 'string' || (url && !/^https?:\/\//i.test(url))) {
        errores.push(`${prefijo} ${campo} debe ser una dirección que empiece por http:// o https://.`);
      }
    }
  }
  if (dato.alta !== undefined && !/^\d{4}-\d{2}-\d{2}$/.test(String(dato.alta))) {
    errores.push(`${prefijo} la fecha de alta debe tener el formato AAAA-MM-DD.`);
  }
  if (!ESTADOS.includes(dato.estado)) {
    errores.push(`${prefijo} el estado debe ser uno de: ${ESTADOS.join(', ')}.`);
  }
  if (typeof dato.asesor !== 'string' || !dato.asesor.trim()) {
    errores.push(`${prefijo} falta el asesor.`);
  }
  if (dato.whatsapp !== undefined && dato.whatsapp !== null && String(dato.whatsapp).trim() !== '') {
    if (typeof dato.whatsapp !== 'string' || !/^\d{7,15}$/.test(dato.whatsapp.trim())) {
      errores.push(`${prefijo} el WhatsApp debe ser un número de 7 a 15 dígitos.`);
    }
  }
  if (demo && dato.demo !== true) {
    errores.push(`${prefijo} debe estar marcado como demo en un catálogo de demostración.`);
  }

  return errores;
}

export function validarCatalogo(lista, { demo = false } = {}) {
  if (!Array.isArray(lista)) {
    return ['El catálogo debe ser una lista de inmuebles.'];
  }
  const errores = [];
  const refs = new Set();
  for (const inmueble of lista) {
    errores.push(...validarInmueble(inmueble, { refs, demo }));
    const ref = inmueble && inmueble.ref;
    if (typeof ref === 'string' && REFERENCIA.test(ref)) {
      refs.add(ref);
    }
  }
  return errores;
}
