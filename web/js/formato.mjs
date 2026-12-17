// Utilidades puras de formato, slug y coincidencia (sin imports de Node).
export function formatearPrecio(n) {
  const numero = Number(n);
  if (!Number.isFinite(numero)) return 'USD 0';
  const entero = Math.trunc(numero);
  const partes = String(Math.abs(entero)).split('');
  const grupos = [];
  for (let i = partes.length; i > 0; i -= 3) {
    const inicio = Math.max(0, i - 3);
    grupos.unshift(partes.slice(inicio, i).join(''));
  }
  const formateado = grupos.join(' ');
  return `USD ${entero < 0 ? '-' : ''}${formateado}`;
}

export function plural(n, singular, plural_) {
  const numero = Number(n);
  return `${numero} ${numero === 1 ? singular : plural_}`;
}

export function normalizar(texto) {
  if (texto == null) return '';
  return String(texto)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/** El identificador público de un inmueble: REF-001 se muestra como 001. */
export function idPublico(ref) {
  return String(ref || '').trim().replace(/^ref[-_ ]?/i, '');
}

/** Slug de una zona o barrio: «Centro Habana» → «centro-habana». */
export function slugBarrio(nombre) {
  return normalizar(nombre).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

export function slugDe(inmueble) {  const titulo = inmueble && typeof inmueble.titulo === 'string' ? inmueble.titulo : '';
  const ref = inmueble && typeof inmueble.ref === 'string' ? inmueble.ref : '';
  const base = normalizar(titulo)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  const refParte = normalizar(ref).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  return [base, refParte].filter(Boolean).join('-');
}

function sinFiltro(valor) {
  if (valor == null) return true;
  if (Array.isArray(valor)) return valor.length === 0;
  return String(valor).trim() === '';
}

/** Un inmueble es «nuevo» si se dio de alta en los últimos 30 días. */
export function esNuevo(inmueble, dias = 30) {
  const alta = Date.parse(String((inmueble && inmueble.alta) || ''));
  if (!Number.isFinite(alta)) return false;
  return Date.now() - alta < dias * 24 * 60 * 60 * 1000;
}

/** Tiempo transcurrido desde la publicación: «Hoy», «Hace 3 días», «Hace 2 meses». */
export function haceCuanto(fecha, ahora = Date.now()) {
  const alta = Date.parse(String(fecha || ''));
  const hoy = Number(ahora);
  if (!Number.isFinite(alta) || !Number.isFinite(hoy)) return '';
  const dias = Math.floor((hoy - alta) / (24 * 60 * 60 * 1000));
  if (dias < 0) return '';
  if (dias === 0) return 'Hoy';
  if (dias === 1) return 'Hace 1 día';
  if (dias < 30) return `Hace ${dias} días`;
  const meses = Math.floor(dias / 30);
  if (meses < 12) return meses === 1 ? 'Hace 1 mes' : `Hace ${meses} meses`;
  const anios = Math.floor(meses / 12);
  return anios === 1 ? 'Hace 1 año' : `Hace ${anios} años`;
}

export function coincide(inmueble, filtros = {}) {
  const dato = inmueble || {};
  const f = filtros || {};

  if (!sinFiltro(f.operacion) && normalizar(dato.operacion) !== normalizar(f.operacion)) return false;
  if (!sinFiltro(f.tipo) && normalizar(dato.tipo) !== normalizar(f.tipo)) return false;
  if (!sinFiltro(f.municipio) && normalizar(dato.municipio) !== normalizar(f.municipio)) return false;
  if (!sinFiltro(f.zona) && normalizar(dato.zona) !== normalizar(f.zona)) return false;

  if (!sinFiltro(f.precioMin) || !sinFiltro(f.precioMax)) {
    const precio = typeof dato.precio === 'number' ? dato.precio : NaN;
    if (!Number.isFinite(precio)) return false;
    if (!sinFiltro(f.precioMin) && precio < Number(f.precioMin)) return false;
    if (!sinFiltro(f.precioMax) && precio > Number(f.precioMax)) return false;
  }

  if (Array.isArray(f.caracteristicas) && f.caracteristicas.length > 0) {
    const caracteristicasInmueble = Array.isArray(dato.caracteristicas) ? dato.caracteristicas.map(normalizar) : [];
    for (const buscada of f.caracteristicas) {
      const buscadaNorm = normalizar(buscada);
      if (!caracteristicasInmueble.includes(buscadaNorm)) return false;
    }
  }

  if (f.gas === true && dato.gasCalle !== true) return false;
  if (f.telefono === true && dato.telefonoFijo !== true) return false;
  if (f.cisterna === true && dato.cisterna !== true) return false;
  if (f.electricidad && normalizar(dato.electricidad) !== normalizar(f.electricidad)) return false;

  if (f.q && String(f.q).trim() !== '') {
    const qNorm = normalizar(f.q);
    const texto = `${dato.titulo || ''} ${dato.zona || ''} ${dato.descripcion || ''}`;
    if (!normalizar(texto).includes(qNorm)) return false;
  }

  return true;
}
