// Portada: buscador, cifras, más buscadas, recién añadidos y mapa de municipios.
// Los datos llegan embebidos por el generador en `window.INMUEBLES`.
import { disponibles, municipiosDisponibles, zonasDisponibles } from './filtros.mjs';
import { barriosDe } from './lugares.mjs';
import { tarjetaHTML, iniciarCarruseles } from './tarjeta.mjs';
import { escaparAtributo, escaparHtml } from './html.mjs';
import { contar, revelar } from './animar.mjs';
import { CAJA, MUNICIPIOS } from './mapa-datos.mjs';
import { montarReel } from './reel3d.mjs';
import { esNuevo, slugBarrio } from './formato.mjs';
import { REPRESENTATIVOS, fotoMunicipio } from './barrios-representativos.mjs';

const MAX_NUEVOS = 8;
const MAX_ULTIMAS = 3;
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

function porAlta(a, b) {
  const fa = Date.parse(String(a.alta || '')) || 0;
  const fb = Date.parse(String(b.alta || '')) || 0;
  return fb - fa;
}

function pintarUltimas() {
  const contenedor = document.getElementById('ultimas-propiedades');
  const seccion = document.getElementById('seccion-ultimas');
  if (!contenedor) return [];

  const lista = disponibles(inmuebles).sort(porAlta).slice(0, MAX_ULTIMAS);
  if (seccion) seccion.hidden = lista.length === 0;

  contenedor.innerHTML = lista
    .map((inmueble) => tarjetaHTML(inmueble, { nuevo: esNuevo(inmueble), carrusel: true }))
    .join('');
  iniciarCarruseles(contenedor);
  return lista;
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
    .map((inmueble) => tarjetaHTML(inmueble, { carrusel: true }))
    .join('');
  iniciarCarruseles(contenedor);

  const seccion = document.getElementById('seccion-nuevos');
  if (seccion) seccion.hidden = lista.length === 0;
}

function textoCuenta(cuantos) {
  return cuantos === 1 ? '1 inmueble' : `${cuantos} inmuebles`;
}

function visiblesAlInicio() {
  return window.matchMedia?.('(max-width: 620px)').matches ? 4 : 6;
}

function prepararVerMas({ contenedor, boton, selector, tipo }) {
  const lista = document.getElementById(contenedor);
  const control = document.getElementById(boton);
  if (!lista || !control) return;

  const elementos = [...lista.querySelectorAll(selector)];
  const limite = Math.min(visiblesAlInicio(), elementos.length);
  elementos.forEach((elemento, indice) => {
    elemento.classList.toggle('esta-oculto', indice >= limite);
  });

  const restantes = elementos.length - limite;
  if (restantes <= 0) {
    control.hidden = true;
    return;
  }

  const textoVerMas = restantes === 1
    ? `Ver el ${tipo.slice(0, -1)} restante`
    : `Ver los ${restantes} ${tipo} restantes`;

  let abierto = false;

  control.hidden = false;
  control.setAttribute('aria-expanded', 'false');
  control.textContent = textoVerMas;

  control.onclick = () => {
    abierto = !abierto;
    elementos.forEach((elemento, indice) => {
      elemento.classList.toggle('esta-oculto', !abierto && indice >= limite);
    });
    control.setAttribute('aria-expanded', String(abierto));
    control.textContent = abierto ? 'Ver menos' : textoVerMas;
    if (!abierto) {
      const suave = !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      lista.scrollIntoView({ block: 'start', behavior: suave ? 'smooth' : 'auto' });
    }
  };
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
    const porZona = new Map();
    for (const inmueble of lista) {
      const municipio = String(inmueble.municipio || '').trim();
      const zona = String(inmueble.zona || '').trim();
      if (!municipio || !zona) continue;
      const clave = `${municipio}|${zona}`;
      porZona.set(clave, (porZona.get(clave) || 0) + 1);
    }

    contenedor.innerHTML = conStock.map(([nombre]) => {
      const url = `./catalogo.html?municipio=${escaparAtributo(encodeURIComponent(nombre))}`;
      const foto = `./assets/img/municipios/${escaparAtributo(fotoMunicipio(nombre))}`;
      const barrios = barriosDe(nombre);
      const conStockBarrio = barrios
        .filter((barrio) => (porZona.get(`${nombre}|${barrio.nombre}`) || 0) > 0)
        .sort((a, b) => (porZona.get(`${nombre}|${b.nombre}`) || 0) - (porZona.get(`${nombre}|${a.nombre}`) || 0)
          || a.nombre.localeCompare(b.nombre, 'es'));
      const resto = barrios.filter((barrio) => !conStockBarrio.includes(barrio));
      const tres = [...conStockBarrio, ...resto].slice(0, 3).map((barrio) => barrio.nombre);
      if (!tres.length) {
        const respaldo = REPRESENTATIVOS.find((barrio) => barrio.municipio === nombre);
        if (respaldo) tres.push(respaldo.nombre);
      }
      const resumen = tres.length > 1
        ? `${tres.slice(0, -1).join(', ')} y ${tres[tres.length - 1]}`
        : (tres[0] || '');
      return `<a class="municipio-tarjeta" href="${url}">`
        + `<img src="${foto}" alt="Vista de ${escaparAtributo(nombre)}, La Habana" loading="lazy" width="800" height="600">`
        + '<span class="municipio-tarjeta__velo" aria-hidden="true"></span>'
        + '<span class="municipio-tarjeta__texto">'
        + '<span class="municipio-tarjeta__etiqueta">Municipio</span>'
        + `<span class="municipio-tarjeta__nombre">${escaparHtml(nombre)}</span>`
        + `<span class="municipio-tarjeta__desc">${escaparHtml(resumen)}</span>`
        + '<span class="municipio-tarjeta__cuenta">Ver propiedades</span>'
        + '</span></a>';
    }).join('');
    prepararVerMas({ contenedor: 'zonas-lista', boton: 'zonas-ver-mas', selector: '.municipio-tarjeta', tipo: 'municipios' });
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
  const ultimas = pintarUltimas();
  pintarNuevos(ultimas);
  pintarListados();
  pintarBarrios();
  pintarMunicipios();
  prepararFiltros();
  revelar();
}

// En el móvil el buscador del héroe vive detrás del botón «Filtros».
function prepararFiltros() {
  const boton = document.querySelector('.buscador-boton');
  const form = document.getElementById('buscador-principal');
  if (!boton || !form) return;

  const alternar = (abrir) => {
    const visible = abrir === undefined ? !form.hasAttribute('data-abierto') : abrir;
    form.toggleAttribute('data-abierto', visible);
    boton.setAttribute('aria-expanded', String(visible));
  };

  boton.addEventListener('click', () => alternar());

  window.matchMedia?.('(min-width: 621px)').addEventListener?.('change', (evento) => {
    if (evento.matches) alternar(false);
  });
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
  const conPagina = new Set();
  const conteos = new Map();
  for (const inmueble of vivas) {
    const municipio = String(inmueble.municipio || '').trim();
    const nombre = String(inmueble.zona || municipio || '').trim();
    if (!nombre) continue;
    if (municipio) {
      conteos.set(`${municipio}|${nombre}`, (conteos.get(`${municipio}|${nombre}`) || 0) + 1);
    }
    conPagina.add(slugBarrio(nombre));
  }

  const vistos = new Set();
  const seleccion = REPRESENTATIVOS.filter((barrio) => {
    if (vistos.has(barrio.municipio)) return false;
    vistos.add(barrio.municipio);
    return true;
  });

  contenedor.innerHTML = seleccion.map((barrio) => {
    const cuantos = conteos.get(`${barrio.municipio}|${barrio.nombre}`) || 0;
    const slug = slugBarrio(barrio.nombre);
    const href = conPagina.has(slug)
      ? `./barrio/${escaparAtributo(slug)}.html`
      : `./catalogo.html?municipio=${escaparAtributo(encodeURIComponent(barrio.municipio))}&zona=${escaparAtributo(encodeURIComponent(barrio.nombre))}`;
    const foto = `./assets/img/municipios/${escaparAtributo(fotoMunicipio(barrio.municipio))}`;
    const cuenta = cuantos > 0
      ? `<span class="barrio-tarjeta__cuenta">${cuantos === 1 ? '1 inmueble' : `${cuantos} inmuebles`}</span>`
      : '<span class="barrio-tarjeta__cuenta barrio-tarjeta__cuenta--vacia">Ver en el catálogo</span>';
    return `<a class="barrio-tarjeta" href="${href}">
      <span class="barrio-tarjeta__foto"><img src="${foto}" alt="Vista de ${escaparAtributo(barrio.municipio)}, La Habana" loading="lazy" width="800" height="600"></span>
      <span class="barrio-tarjeta__cuerpo">
        <span class="barrio-tarjeta__municipio">${escaparHtml(barrio.municipio)}</span>
        <span class="barrio-tarjeta__nombre">${escaparHtml(barrio.nombre)}</span>
        <span class="barrio-tarjeta__desc">${escaparHtml(barrio.descripcion)}</span>
        ${cuenta}
      </span>
    </a>`;
  }).join('');

  prepararVerMas({ contenedor: 'barrios-chips', boton: 'barrios-ver-mas', selector: '.barrio-tarjeta', tipo: 'barrios' });
}
