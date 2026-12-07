// Portada: buscador, cifras, más buscadas, recién añadidos y mapa de municipios.
// Los datos llegan embebidos por el generador en `window.INMUEBLES`.
import { disponibles, municipiosDisponibles, zonasDisponibles } from './filtros.mjs';
import { tarjetaHTML } from './tarjeta.mjs';
import { escaparAtributo, escaparHtml, variante640 } from './html.mjs';
import { contar, revelar } from './animar.mjs';
import { CAJA, MUNICIPIOS } from './mapa-datos.mjs';
import { montarReel } from './reel3d.mjs';
import { slugBarrio } from './formato.mjs';

const MAX_NUEVOS = 8;
const DIAS_NUEVO = 30;

const inmuebles = Array.isArray(globalThis.INMUEBLES) ? globalThis.INMUEBLES : [];

function mostrarAvisoDemo() {
  const aviso = document.getElementById('aviso-demo');
  if (aviso && inmuebles.some((inmueble) => inmueble.demo === true)) {
    aviso.hidden = false;
  }
}

function rellenarZonas() {
  const select = document.getElementById('b-zona');
  if (!select) return;
  select.innerHTML = '<option value="">Todas las zonas</option>' + zonasDisponibles(inmuebles)
    .map((zona) => `<option value="${escaparAtributo(zona)}">${escaparHtml(zona)}</option>`)
    .join('');
}

function cifras() {
  const lista = disponibles(inmuebles);
  const venta = lista.filter((inmueble) => inmueble.operacion === 'venta').length;
  const alquiler = lista.filter((inmueble) => inmueble.operacion === 'alquiler').length;
  contar(document.getElementById('cifra-inmuebles'), lista.length);
  contar(document.getElementById('cifra-zonas'), zonasDisponibles(lista).length);
  contar(document.getElementById('cifra-venta'), venta);
  contar(document.getElementById('cifra-alquiler'), alquiler);

  const total = document.getElementById('hero-total');
  if (total) total.textContent = String(lista.length);
}

function esNuevo(inmueble) {
  const alta = Date.parse(String(inmueble.alta || ''));
  if (!Number.isFinite(alta)) return false;
  return Date.now() - alta < DIAS_NUEVO * 24 * 60 * 60 * 1000;
}

function porAlta(a, b) {
  const fa = Date.parse(String(a.alta || '')) || 0;
  const fb = Date.parse(String(b.alta || '')) || 0;
  return fb - fa;
}

function pintarNuevos(evitar = []) {
  const contenedor = document.getElementById('recien-llegados');
  if (!contenedor) return;

  const vistas = new Set(evitar.map((inmueble) => inmueble.ref));
  let lista = disponibles(inmuebles)
    .filter((inmueble) => !vistas.has(inmueble.ref))
    .sort(porAlta)
    .slice(0, MAX_NUEVOS);

  if (lista.length === 0) {
    lista = disponibles(inmuebles).sort(porAlta).slice(0, MAX_NUEVOS);
  }

  contenedor.innerHTML = lista
    .map((inmueble) => tarjetaHTML(inmueble, { nuevo: esNuevo(inmueble) }))
    .join('');

  const seccion = document.getElementById('seccion-nuevos');
  if (seccion) seccion.hidden = lista.length === 0;
}

function textoCuenta(cuantos) {
  return cuantos === 1 ? '1 inmueble' : `${cuantos} inmuebles`;
}

function pintarMunicipios() {
  const lista = disponibles(inmuebles);
  const cuentas = new Map(municipiosDisponibles(lista).map((nombre) => [
    nombre,
    lista.filter((inmueble) => String(inmueble.municipio || '').trim() === nombre).length
  ]));

  // Solo se numeran los municipios con inmuebles; el resto queda como referencia.
  const conStock = [...cuentas.entries()]
    .filter(([, cuantos]) => cuantos > 0)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'es'));
  const numero = new Map(conStock.map(([nombre], indice) => [nombre, indice + 1]));

  const svg = document.getElementById('mapa-habana');
  if (svg) {
    const capas = MUNICIPIOS.map((municipio) => {
      const cuantos = cuentas.get(municipio.nombre) || 0;
      const indice = numero.get(municipio.nombre);
      const titulo = `${municipio.nombre}: ${cuantos === 0 ? 'sin inmuebles por ahora' : textoCuenta(cuantos)}`;
      if (!indice) {
        return `<path class="mapa__mun" d="${municipio.d}"><title>${escaparHtml(titulo)}</title></path>`;
      }
      const url = `./catalogo.html?municipio=${escaparAtributo(encodeURIComponent(municipio.nombre))}`;
      return `<a class="mapa__enlace" href="${url}" aria-label="${escaparAtributo(titulo)}">`
        + `<path class="mapa__mun mapa__mun--con" d="${municipio.d}"></path>`
        + `<title>${escaparHtml(titulo)}</title>`
        + `<circle class="mapa__punto" cx="${municipio.cx}" cy="${municipio.cy}" r="12"></circle>`
        + `<text class="mapa__num" x="${municipio.cx}" y="${municipio.cy}" text-anchor="middle" dominant-baseline="central">${indice}</text>`
        + '</a>';
    }).join('');

    svg.setAttribute('viewBox', `0 0 ${CAJA.ancho} ${CAJA.alto}`);
    svg.innerHTML = '<title>Municipios de La Habana con inmuebles disponibles</title>'
      + `<rect class="mapa__fondo" width="${CAJA.ancho}" height="${CAJA.alto}"></rect>`
      + capas;
  }

  const contenedor = document.getElementById('zonas-lista');
  if (contenedor) {
    contenedor.innerHTML = conStock.map(([nombre, cuantos]) => {
      const url = `./catalogo.html?municipio=${escaparAtributo(encodeURIComponent(nombre))}`;
      return `<a class="zona-fila" href="${url}">`
        + `<span class="zona-fila__num">${numero.get(nombre)}</span>`
        + `<span class="zona-fila__nombre">${escaparHtml(nombre)}</span>`
        + `<span class="zona-fila__conteo">${textoCuenta(cuantos)}</span></a>`;
    }).join('');
  }

  const conteo = document.getElementById('conteo-zonas');
  if (conteo) {
    conteo.textContent = conStock.length === 1
      ? '1 municipio con inmuebles disponibles'
      : `${conStock.length} municipios con inmuebles disponibles`;
  }
}

function iniciar() {
  mostrarAvisoDemo();
  rellenarZonas();
  cifras();
  montarReel({ datos: inmuebles });
  pintarNuevos();
  pintarListados();
  pintarBarrios();
  pintarMunicipios();
  revelar();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', iniciar);
} else {
  iniciar();
}

function pintarListados() {
  const contenedor = document.getElementById('listados-lista');
  if (!contenedor) return;

  const vivas = disponibles(inmuebles);
  const grupos = [
    { nombre: 'Casas', tipos: ['casa'], enlace: 'casa' },
    { nombre: 'Apartamentos', tipos: ['apartamento'], enlace: 'apartamento' },
    { nombre: 'Solares', tipos: ['solar'], enlace: 'solar' },
    { nombre: 'Locales y oficinas', tipos: ['local', 'oficina'], enlace: 'local' }
  ];

  contenedor.innerHTML = grupos.map((grupo) => {
    const total = vivas.filter((i) => grupo.tipos.includes(String(i.tipo || '').toLowerCase())).length;
    if (total === 0) return '';
    const nota = total === 1 ? '1 inmueble publicado' : `${total} inmuebles publicados`;
    return `<a class="listado" href="./catalogo.html?tipo=${escaparAtributo(grupo.enlace)}">
      <span class="listado__num">${total}</span>
      <span class="listado__tipo">${escaparHtml(grupo.nombre)}</span>
      <span class="listado__nota">${escaparHtml(nota)}</span>
    </a>`;
  }).join('');
}

function pintarBarrios() {
  const contenedor = document.getElementById('barrios-chips');
  if (!contenedor) return;

  const vivas = disponibles(inmuebles);
  const mapa = new Map();
  for (const inmueble of vivas) {
    const nombre = String(inmueble.zona || inmueble.municipio || '').trim();
    if (!nombre) continue;
    const clave = slugBarrio(nombre);
    const actual = mapa.get(clave) || { nombre, slug: clave, total: 0, ref: '', foto: '' };
    actual.total += 1;
    const fotos = Array.isArray(inmueble.fotos) ? inmueble.fotos.filter(Boolean) : [];
    if (!actual.foto && inmueble.ref && fotos.length > 0) {
      actual.ref = inmueble.ref;
      actual.foto = variante640(fotos[0]);
    }
    mapa.set(clave, actual);
  }

  contenedor.innerHTML = [...mapa.values()]
    .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
    .map((b) => {
      const cuenta = b.total === 1 ? '1 inmueble' : `${b.total} inmuebles`;
      const imagen = b.foto
        ? `<img src="./fotos/${escaparAtributo(b.ref)}/${escaparAtributo(b.foto)}" alt="${escaparAtributo(b.nombre)}, La Habana" loading="lazy" width="640" height="480">`
        : '';
      return `<a class="barrio-tarjeta${b.foto ? '' : ' barrio-tarjeta--sin-foto'}" href="./barrio/${escaparAtributo(b.slug)}.html">
        ${imagen}
        <span class="barrio-tarjeta__velo"></span>
        <span class="barrio-tarjeta__texto"><strong>${escaparHtml(b.nombre)}</strong><em>${escaparHtml(cuenta)}</em></span>
      </a>`;
    })
    .join('');
}
