// Catálogo: pinta las tarjetas, lee y escribe los filtros en la URL.
// Solo DOM; la lógica pura vive en `filtros.mjs`.
import {
  aplicar,
  caracteristicasDisponibles,
  disponibles,
  escribirFiltros,
  leerFiltros
} from './filtros.mjs';
import { tarjetaHTML, iniciarCarruseles } from './tarjeta.mjs';
import { escaparAtributo, escaparHtml, textoTipo } from './html.mjs';
import { esNuevo, idPublico } from './formato.mjs';
import { MUNICIPIOS, BARRIOS, barriosDe } from './lugares.mjs';
import {
  CLAVE_FAVORITOS,
  alternarComparado,
  alternarFavorito,
  esComparado,
  esFavorito,
  leerLista
} from './favoritos.mjs';
import { actualizarBarraComparar } from './comparar-barra.mjs';
import { avisarFavoritos, EVENTO_FAVORITOS, sincronizarFavoritos } from './cuenta.mjs';
import { conRepeticion, valorConPaso } from './numero-pasos.mjs';
import { cargarInmuebles } from './datos-vivos.mjs';

let inmuebles = Array.isArray(globalThis.INMUEBLES) ? globalThis.INMUEBLES : [];

const porId = (id) => document.getElementById(id);

const SUFIJO_TITULO = ` | ${(document.title.split('|').pop() || '').trim()}`;

function leerFormulario() {
  const marcadas = [...document.querySelectorAll('input[name="c"]:checked')].map((i) => i.value);
  return {
    municipio: porId('f-municipio')?.value || '',
    zona: porId('f-zona')?.value || '',
    tipo: porId('f-tipo')?.value || '',
    operacion: porId('f-operacion')?.value || '',
    precioMin: porId('f-min')?.value || '',
    precioMax: porId('f-max')?.value || '',
    caracteristicas: marcadas,
    gas: porId('f-gas')?.checked === true,
    telefono: porId('f-telefono')?.checked === true,
    cisterna: porId('f-cisterna')?.checked === true,
    electricidad: porId('f-electricidad')?.value || '',
    favoritos: porId('f-favoritos')?.checked === true,
    q: porId('f-q')?.value || ''
  };
}

function escribirFormulario(filtros) {
  const f = filtros || {};
  const asignar = (id, valor) => {
    const campo = porId(id);
    if (campo) campo.value = valor == null ? '' : String(valor);
  };
  asignar('f-municipio', f.municipio);
  asignar('f-zona', f.zona);
  asignar('f-tipo', f.tipo);
  asignar('f-operacion', f.operacion);
  asignar('f-min', f.precioMin);
  asignar('f-max', f.precioMax);
  asignar('f-q', f.q);
  asignar('f-electricidad', f.electricidad);
  const casillasServicio = {
    'f-gas': 'gas',
    'f-telefono': 'telefono',
    'f-cisterna': 'cisterna'
  };
  for (const [id, clave] of Object.entries(casillasServicio)) {
    const casilla = porId(id);
    if (casilla) casilla.checked = f[clave] === true;
  }
  const casillaFavoritos = porId('f-favoritos');
  if (casillaFavoritos) casillaFavoritos.checked = f.favoritos === true;
  const marcadas = new Set((f.caracteristicas || []).map((c) => String(c)));
  for (const casilla of document.querySelectorAll('input[name="c"]')) {
    casilla.checked = marcadas.has(casilla.value);
  }
}

function opcionesBarrios(municipio, actual = '') {
  const lista = municipio ? [...barriosDe(municipio)] : [...BARRIOS];
  for (const inmueble of disponibles(inmuebles)) {
    const nombre = String(inmueble.zona || '').trim();
    const mun = String(inmueble.municipio || '').trim();
    if (!nombre || !mun || (municipio && mun !== municipio)) continue;
    if (!lista.some((b) => b.municipio === mun && b.nombre === nombre)) lista.push({ municipio: mun, nombre });
  }
  const grupos = new Map();
  for (const barrio of lista) {
    if (!grupos.has(barrio.municipio)) grupos.set(barrio.municipio, []);
    grupos.get(barrio.municipio).push(barrio.nombre);
  }
  const html = [...grupos.entries()]
    .sort((a, b) => a[0].localeCompare(b[0], 'es'))
    .map(([nombre, barrios]) => `<optgroup label="${escaparAtributo(nombre)}">${barrios
      .sort((a, b) => a.localeCompare(b, 'es'))
      .map((n) => `<option value="${escaparAtributo(n)}">${escaparHtml(n)}</option>`)
      .join('')}</optgroup>`)
    .join('');
  const sigue = lista.some((b) => b.nombre === actual);
  return { html, valor: sigue ? actual : '' };
}

function pintarBarrios() {
  const selectZona = porId('f-zona');
  if (!selectZona) return;
  const municipio = porId('f-municipio')?.value || '';
  const { html, valor } = opcionesBarrios(municipio, selectZona.value);
  selectZona.innerHTML = '<option value="">Todos los barrios</option>' + html;
  selectZona.value = valor;
}

function pintarOpciones() {
  const selectMunicipio = porId('f-municipio');
  if (selectMunicipio) {
    const actual = selectMunicipio.value;
    const municipios = [...new Set([
      ...MUNICIPIOS.map((m) => m.nombre),
      ...disponibles(inmuebles).map((i) => String(i.municipio || '').trim()).filter(Boolean)
    ])].sort((a, b) => a.localeCompare(b, 'es'));
    selectMunicipio.innerHTML = '<option value="">Todos los municipios</option>' + municipios
      .map((municipio) => `<option value="${escaparAtributo(municipio)}">${escaparHtml(municipio)}</option>`)
      .join('');
    selectMunicipio.value = actual;
  }

  pintarBarrios();

  const selectTipo = porId('f-tipo');
  if (selectTipo) {
    const actualTipo = selectTipo.value;
    const tipos = [...new Set(disponibles(inmuebles).map((i) => i.tipo))].filter(Boolean)
      .sort((a, b) => textoTipo(a).localeCompare(textoTipo(b), 'es'));
    selectTipo.innerHTML = '<option value="">Todos los tipos</option>' + tipos
      .map((tipo) => `<option value="${escaparAtributo(tipo)}">${escaparHtml(textoTipo(tipo))}</option>`)
      .join('');
    selectTipo.value = tipos.includes(actualTipo) ? actualTipo : '';
  }

  const caja = porId('f-caracteristicas');
  if (caja) {
    const marcadas = new Set([...caja.querySelectorAll('input[name="c"]:checked')].map((i) => i.value));
    caja.innerHTML = caracteristicasDisponibles(inmuebles)
      .map((c) => `<label class="casilla"><input type="checkbox" name="c" value="${escaparAtributo(c)}"${marcadas.has(c) ? ' checked' : ''}> ${escaparHtml(c)}</label>`)
      .join('');
  }
}

function ordenar(lista) {
  const orden = porId('orden')?.value || '';
  const copia = [...lista];
  if (orden === 'precio-asc') {
    copia.sort((a, b) => (Number(a.precio) || 0) - (Number(b.precio) || 0));
  } else if (orden === 'precio-desc') {
    copia.sort((a, b) => (Number(b.precio) || 0) - (Number(a.precio) || 0));
  } else if (orden === 'recientes') {
    copia.sort((a, b) => (Date.parse(String(b.alta || '')) || 0) - (Date.parse(String(a.alta || '')) || 0));
  }
  return copia;
}

function pintar(filtros) {
  let lista = ordenar(aplicar(inmuebles, filtros));
  if (filtros.favoritos === true) {
    const guardados = leerLista(CLAVE_FAVORITOS);
    lista = lista.filter((inmueble) => guardados.includes(idPublico(inmueble.ref)));
  }
  const contenedor = porId('resultados');
  if (!contenedor) return;

  contenedor.innerHTML = lista.map((inmueble) => tarjetaHTML(inmueble, { acciones: true, carrusel: true, nuevo: esNuevo(inmueble) })).join('');
  iniciarCarruseles(contenedor);
  marcarAcciones();

  const vacio = porId('vacio');
  if (vacio) vacio.hidden = lista.length > 0;

  const cuenta = porId('cuenta');
  if (cuenta) cuenta.textContent = lista.length === 1 ? '1 propiedad' : `${lista.length} propiedades`;

  const limpiar = porId('limpiar');
  const consulta = escribirFiltros(filtros);
  if (limpiar) limpiar.hidden = consulta === '' && filtros.favoritos !== true;

  const url = consulta ? `?${consulta}` : location.pathname;
  history.replaceState(null, '', url);

  const tituloResultados = porId('titulo-resultados');
  const lugar = String(filtros.zona || '').trim() || String(filtros.municipio || '').trim();
  const titulo = lugar ? `Propiedades en ${lugar}` : 'Propiedades en La Habana';
  if (tituloResultados) tituloResultados.textContent = titulo;
  document.title = titulo + SUFIJO_TITULO;
}

/** Animación breve de latido al pulsar el corazón, reiniciable en clics rápidos. */
const temporizadoresLatido = new WeakMap();

function latirCorazon(boton) {
  if (!boton || !boton.classList) return;
  const previo = temporizadoresLatido.get(boton);
  if (previo) {
    clearTimeout(previo.timer);
    previo.svg?.removeEventListener('animationend', previo.limpiar);
  }
  boton.classList.remove('es-latido');
  // Fuerza reflujo para reiniciar la animación CSS en clics seguidos.
  void boton.offsetWidth;
  boton.classList.add('es-latido');
  const svg = boton.querySelector('.icono');
  const limpiar = () => {
    boton.classList.remove('es-latido');
    const actual = temporizadoresLatido.get(boton);
    if (actual) {
      clearTimeout(actual.timer);
      temporizadoresLatido.delete(boton);
    }
    svg?.removeEventListener('animationend', limpiar);
  };
  svg?.addEventListener('animationend', limpiar);
  const timer = setTimeout(limpiar, 450);
  temporizadoresLatido.set(boton, { timer, limpiar, svg });
}

/** Pinta el estado guardado de cada botón de tarjeta y la barra de comparación. */
function marcarAcciones() {
  for (const boton of document.querySelectorAll('[data-favorito]')) {
    const id = boton.dataset.favorito;
    const dentro = esFavorito(id);
    boton.setAttribute('aria-pressed', String(dentro));
    boton.classList.toggle('es-activo', dentro);
    const etiqueta = boton.querySelector('.btn__texto');
    if (etiqueta) etiqueta.textContent = dentro ? 'Guardado' : 'Guardar';
    else boton.textContent = dentro ? 'Guardado' : 'Guardar';
  }
  for (const boton of document.querySelectorAll('[data-comparar]')) {
    const id = boton.dataset.comparar;
    const dentro = esComparado(id);
    boton.setAttribute('aria-pressed', String(dentro));
    boton.classList.toggle('es-activo', dentro);
    const etiqueta = boton.querySelector('.btn__texto');
    if (etiqueta) etiqueta.textContent = dentro ? 'En comparación' : 'Comparar';
    else boton.textContent = dentro ? 'En comparación' : 'Comparar';
  }
  actualizarBarraComparar();
  document.dispatchEvent(new CustomEvent('sd:comparar'));
}

function actualizar() {
  const filtros = leerFormulario();
  pintar(filtros);
}

async function iniciar() {
  inmuebles = await cargarInmuebles(inmuebles);
  pintarOpciones();

  const formulario = porId('filtros');
  if (formulario) {
    formulario.addEventListener('input', actualizar);
    formulario.addEventListener('submit', (evento) => {
      evento.preventDefault();
      actualizar();
    });
    for (const control of formulario.querySelectorAll('.campo-numero .paso-numero')) {
      conRepeticion(control, () => {
        const input = control.closest('.campo-numero')?.querySelector('input');
        if (!input) return;
        const nuevo = valorConPaso(input.value, control.dataset.paso, {
          paso: Number(input.step) || 50,
          minimo: Number(input.min) || 0
        });
        if (nuevo === null) {
          input.focus();
          return;
        }
        input.value = String(nuevo);
        input.dispatchEvent(new Event('input', { bubbles: true }));
        input.focus();
      });
    }
  }

  const municipioCampo = porId('f-municipio');
  if (municipioCampo) {
    municipioCampo.addEventListener('change', () => {
      pintarBarrios();
      actualizar();
    });
  }

  const limpiar = porId('limpiar');
  if (limpiar && limpiar.addEventListener) {
    limpiar.addEventListener('click', () => {
      escribirFormulario({});
      pintarBarrios();
      actualizar();
    });
  }

  const orden = porId('orden');
  if (orden) orden.addEventListener('change', actualizar);

  const resultados = porId('resultados');
  if (resultados) {
    resultados.addEventListener('click', (evento) => {
      const favorito = evento.target.closest('[data-favorito]');
      if (favorito) {
        evento.preventDefault();
        const idFavorito = favorito.dataset.favorito;
        alternarFavorito(idFavorito);
        sincronizarFavoritos();
        avisarFavoritos();
        // avisarFavoritos() ya repinta o remarca sincrónicamente.
        const vigente = [...resultados.querySelectorAll('[data-favorito]')]
          .find((b) => b.dataset.favorito === idFavorito);
        if (vigente) latirCorazon(vigente);
        return;
      }
      const comparar = evento.target.closest('[data-comparar]');
      if (comparar) {
        evento.preventDefault();
        alternarComparado(comparar.dataset.comparar);
        marcarAcciones();
      }
    });
  }

  const refrescarFavoritos = () => {
    const filtros = leerFormulario();
    if (filtros.favoritos === true) pintar(filtros);
    else marcarAcciones();
  };
  document.addEventListener(EVENTO_FAVORITOS, refrescarFavoritos);
  window.addEventListener('storage', (evento) => {
    if (!evento.key || evento.key === CLAVE_FAVORITOS) refrescarFavoritos();
  });

  escribirFormulario(leerFiltros(location.search));
  pintarBarrios();
  pintar(leerFiltros(location.search));
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', iniciar);
} else {
  iniciar();
}
