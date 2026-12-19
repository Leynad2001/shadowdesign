// Ficha instantánea: si GitHub Pages aún no ha generado la página estática de
// una propiedad recién creada, la 404 la pinta con el catálogo vivo.
import { cargarInmuebles, urlFotoPublica } from './datos-vivos.mjs';
import { slugDe } from './formato.mjs';
import { fichaHTML } from './ficha-render.mjs';
import { SITIO } from './sitio-config.mjs';

function slugDeLaRuta() {
  const coincidencia = /\/inmueble\/([^/]+)\.html$/i.exec(location.pathname);
  if (!coincidencia) return '';
  try {
    return decodeURIComponent(coincidencia[1]);
  } catch {
    return coincidencia[1];
  }
}

export async function iniciarFichaViva() {
  const slug = slugDeLaRuta();
  if (!slug) return false;
  let lista = [];
  try {
    lista = await cargarInmuebles([]);
  } catch {
    lista = [];
  }
  const inmueble = lista.find((item) => item && slugDe(item) === slug);
  if (!inmueble) {
    document.dispatchEvent(new CustomEvent('ficha-viva:no-encontrada'));
    return false;
  }
  const estado = String(inmueble.estado || '').toLowerCase();
  if (estado !== 'disponible' && estado !== 'reservado') {
    document.dispatchEvent(new CustomEvent('ficha-viva:no-encontrada'));
    return false;
  }
  const html = fichaHTML(inmueble, SITIO, lista, {
    fotoUrl: (archivo) => urlFotoPublica(inmueble.ref, archivo)
  });
  document.open();
  document.write(html);
  document.close();
  return true;
}

iniciarFichaViva().catch(() => {
  document.dispatchEvent(new CustomEvent('ficha-viva:no-encontrada'));
});
