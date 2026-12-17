// Filtros del catálogo: funciones puras, sin DOM y sin imports de Node.
// Las comparten el navegador (`catalogo.mjs`) y las pruebas (`filtros.test.mjs`).
import { coincide } from './formato.mjs';

export const CLAVES_URL = ['municipio', 'zona', 'tipo', 'operacion', 'min', 'max', 'c', 'gas', 'tel', 'cis', 'cp', 'elec', 'q', 'favoritos'];

function si(valor) {
  return valor === true || valor === 1 || valor === '1' || valor === 'true' || valor === 'si';
}

function numero(valor) {
  if (valor == null || String(valor).trim() === '') return null;
  const limpio = Number(String(valor).replace(/[^\d.-]/g, ''));
  return Number.isFinite(limpio) ? limpio : null;
}

export function normalizarFiltros(filtros = {}) {
  const f = filtros || {};
  const caracteristicas = Array.isArray(f.caracteristicas)
    ? f.caracteristicas.map((c) => String(c).trim()).filter(Boolean)
    : [];
  return {
    municipio: f.municipio ? String(f.municipio).trim() : '',
    zona: f.zona ? String(f.zona).trim() : '',
    tipo: f.tipo ? String(f.tipo).trim() : '',
    operacion: f.operacion ? String(f.operacion).trim() : '',
    precioMin: numero(f.precioMin),
    precioMax: numero(f.precioMax),
    caracteristicas,
    gas: si(f.gas),
    telefono: si(f.telefono),
    cisterna: si(f.cisterna),
    electricidad: ['estable', 'frecuentes', 'constantes', 'priorizado'].includes(String(f.electricidad || '').trim())
      ? String(f.electricidad).trim()
      : '',
    favoritos: si(f.favoritos),
    q: f.q ? String(f.q).trim() : ''
  };
}

/** Un inmueble vendido no se muestra nunca, ni en el catálogo ni en los filtros. */
export function disponibles(inmuebles) {
  if (!Array.isArray(inmuebles)) return [];
  return inmuebles.filter((inmueble) => inmueble && inmueble.estado !== 'vendido');
}

export function aplicar(inmuebles, filtros = {}) {
  const f = normalizarFiltros(filtros);
  return disponibles(inmuebles).filter((inmueble) => coincide(inmueble, f));
}

export function leerFiltros(search = '') {
  const params = new URLSearchParams(String(search).replace(/^[?#]/, ''));
  return normalizarFiltros({
    municipio: params.get('municipio') || '',
    zona: params.get('zona') || '',
    tipo: params.get('tipo') || '',
    operacion: params.get('operacion') || '',
    precioMin: params.get('min'),
    precioMax: params.get('max'),
    caracteristicas: params.getAll('c').flatMap((valor) => String(valor).split(',')).filter(Boolean),
    gas: params.get('gas'),
    telefono: params.get('tel'),
    cisterna: params.get('cis'),
    electricidad: params.get('elec'),
    favoritos: params.get('favoritos'),
    q: params.get('q') || ''
  });
}

export function escribirFiltros(filtros = {}) {
  const f = normalizarFiltros(filtros);
  const params = new URLSearchParams();
  if (f.municipio) params.set('municipio', f.municipio);
  if (f.zona) params.set('zona', f.zona);
  if (f.tipo) params.set('tipo', f.tipo);
  if (f.operacion) params.set('operacion', f.operacion);
  if (f.precioMin != null) params.set('min', String(f.precioMin));
  if (f.precioMax != null) params.set('max', String(f.precioMax));
  if (f.caracteristicas.length > 0) params.set('c', f.caracteristicas.join(','));
  if (f.gas) params.set('gas', '1');
  if (f.telefono) params.set('tel', '1');
  if (f.cisterna) params.set('cis', '1');
  if (f.electricidad) params.set('elec', f.electricidad);
  if (f.favoritos) params.set('favoritos', '1');
  if (f.q) params.set('q', f.q);
  return params.toString();
}

export function zonasDisponibles(inmuebles) {
  const zonas = new Set();
  for (const inmueble of disponibles(inmuebles)) {
    if (inmueble.zona) zonas.add(String(inmueble.zona).trim());
  }
  return [...zonas].sort((a, b) => a.localeCompare(b, 'es'));
}

export function municipiosDisponibles(inmuebles) {
  const municipios = new Set();
  for (const inmueble of disponibles(inmuebles)) {
    if (inmueble.municipio) municipios.add(String(inmueble.municipio).trim());
  }
  return [...municipios].sort((a, b) => a.localeCompare(b, 'es'));
}

export function caracteristicasDisponibles(inmuebles) {
  const todas = new Set();
  for (const inmueble of disponibles(inmuebles)) {
    for (const caracteristica of inmueble.caracteristicas || []) {
      const limpia = String(caracteristica).trim();
      if (limpia) todas.add(limpia);
    }
  }
  return [...todas].sort((a, b) => a.localeCompare(b, 'es'));
}
