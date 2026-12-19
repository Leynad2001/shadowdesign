// Catálogo en vivo: el panel publica datos/inmuebles.json en el sitio y las
// páginas lo releen al cargar, sin esperar a que se regenere el HTML.
export async function cargarInmuebles(respaldo = [], ruta = 'datos/inmuebles.json') {
  if (typeof fetch !== 'function' || typeof document === 'undefined') return respaldo;
  try {
    const respuesta = await fetch(new URL(ruta, document.baseURI), { cache: 'no-store' });
    if (!respuesta.ok) return respaldo;
    const datos = await respuesta.json();
    return Array.isArray(datos?.inmuebles) ? datos.inmuebles : respaldo;
  } catch {
    return respaldo;
  }
}
