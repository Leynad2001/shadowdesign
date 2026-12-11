// Iconos en línea del sitio. Sin SVG externos ni fuentes de iconos.
// Todos comparten la misma rejilla de 24×24 y heredan el color del texto.

const TRAZOS = {
  metros: '<path d="M4 20V4h16"/><path d="M4 20h16"/><path d="M8 16h.01M12 16h.01M16 12h.01M16 8h.01"/>',
  cama: '<path d="M3 18v-7h18v7"/><path d="M3 18v2M21 18v2"/><path d="M6 11V7h12v4"/><path d="M9 7v4"/>',
  bano: '<path d="M6 10V7a3 3 0 0 1 6 0v1"/><path d="M4 11h16v3a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4z"/><path d="M7 18v2M17 18v2"/>',
  plantas: '<path d="M4 20h4v-4h4v-4h4V8h4"/><path d="M4 20h16"/>',
  parqueo: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M10 16V8h3a3 3 0 0 1 0 6h-3"/>',
  patio: '<path d="M12 21v-6"/><path d="M12 15a4 4 0 0 0 4-4 4 4 0 0 0-4-4 4 4 0 0 0-4 4 4 4 0 0 0 4 4z"/><path d="M5 21h14"/>',
  jardin: '<path d="M12 21v-5"/><path d="M12 16c-4 0-6-2-6-5 3 0 6 1 6 5z"/><path d="M12 16c4 0 6-2 6-5-3 0-6 1-6 5z"/><path d="M6 21h12"/>',
  terraza: '<path d="M12 3v18"/><path d="M3 10a9 9 0 0 1 18 0z"/><path d="M7 21h10"/>',
  piscina: '<path d="M3 16c2 0 2 1.5 4.5 1.5S10 16 12 16s2 1.5 4.5 1.5S19 16 21 16"/><path d="M3 20c2 0 2 1.5 4.5 1.5S10 20 12 20s2 1.5 4.5 1.5S19 20 21 20"/><path d="M8 12V5h8v7"/>',
  amueblado: '<path d="M4 12V8a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v4"/><path d="M3 12a2 2 0 0 1 2 2v2h14v-2a2 2 0 0 1 4 0v4H3v-4a2 2 0 0 1 0-2z"/>',
  corazon: '<path d="M12 20s-7-4.4-7-9a3.9 3.9 0 0 1 7-2.5A3.9 3.9 0 0 1 19 11c0 4.6-7 9-7 9z"/>',
  comparar: '<path d="M4 8h13"/><path d="M14 5l3 3-3 3"/><path d="M20 16H7"/><path d="M10 13l-3 3 3 3"/>',
  compartir: '<circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="6" r="2.5"/><circle cx="18" cy="18" r="2.5"/><path d="M8.2 10.8l7.6-3.6"/><path d="M8.2 13.2l7.6 3.6"/>',
  gas: '<path d="M12 3c3.2 4 6 6.6 6 10a6 6 0 0 1-12 0c0-2 .8-3.6 2.3-5.6.5 1.3 1.3 2.2 2.2 2.7C11.6 7.6 11.6 5 12 3z"/>',
  telefono: '<path d="M5 4h4l2 5-2.4 1.6a11 11 0 0 0 4.8 4.8L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/>',
  cisterna: '<path d="M12 3s6 6.3 6 10a6 6 0 0 1-12 0c0-3.7 6-10 6-10z"/><path d="M9.5 14a2.5 2.5 0 0 0 2.5 2.5"/>',
  electricidad: '<path d="M13 2 4 14h7l-1 8 9-12h-7l1-8z"/>',
  pin: '<path d="M12 21s6-5.6 6-11a6 6 0 0 0-12 0c0 5.4 6 11 6 11z"/><circle cx="12" cy="10" r="2.2"/>',
  si: '<path d="M4 12.5l5 5L20 6.5"/>',
  no: '<path d="M6 6l12 12"/><path d="M18 6 6 18"/>',
  generico: '<circle cx="12" cy="12" r="8"/><path d="M8.5 12.5l2.5 2.5 4.5-5"/>'
};

export function icono(nombre = 'generico', clase = '') {
  const trazos = TRAZOS[nombre] || TRAZOS.generico;
  const clases = clase ? `icono ${clase}` : 'icono';
  return `<svg class="${clases}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${trazos}</svg>`;
}

/** Elige el icono de una característica escribiendo su nombre. */
export function iconoCaracteristica(texto) {
  const t = String(texto || '').toLowerCase();
  if (/parque|garaje|garage|estacion/.test(t)) return 'parqueo';
  if (/piscina/.test(t)) return 'piscina';
  if (/terraza|balc[oó]n/.test(t)) return 'terraza';
  if (/patio|solar/.test(t)) return 'patio';
  if (/jard[ií]n|huerto/.test(t)) return 'jardin';
  if (/amuebl|mueble/.test(t)) return 'amueblado';
  if (/ba[ñn]o/.test(t)) return 'bano';
  if (/planta|escalera|dos nivel/.test(t)) return 'plantas';
  return 'generico';
}
