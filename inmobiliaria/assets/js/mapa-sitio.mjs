// Lista de fichas para el mapa del sitio.
import { formatearPrecio, slugDe } from './formato.mjs';
import { escaparAtributo, escaparHtml } from './html.mjs';
import { disponibles } from './filtros.mjs';

const lista = document.getElementById('lista-inmuebles');
const inmuebles = disponibles(window.INMUEBLES || []);

if (lista) {
  if (inmuebles.length === 0) {
    lista.innerHTML = '<li class="arbol-sitio__cargando">Todavía no hay propiedades publicadas.</li>';
  } else {
    lista.innerHTML = inmuebles
      .map((inmueble) => {
        const id = String(inmueble.ref || '').replace(/^ref[-_ ]?/i, '');
        const precio = formatearPrecio(inmueble.precio);
        const zona = [inmueble.zona, inmueble.municipio].filter(Boolean).join(', ');
        return `<li><a href="./inmueble/${escaparAtributo(slugDe(inmueble))}.html">ID ${escaparHtml(id)} · ${escaparHtml(inmueble.titulo)}</a> <span class="arbol-sitio__dato">${escaparHtml(zona)} · ${escaparHtml(precio)}</span></li>`;
      })
      .join('');
  }
}
