// Formulario de contacto: arma el mensaje y abre WhatsApp con el texto listo.
// No hay servidor ni envío de datos: todo pasa en el navegador de quien escribe.

const LIMITES = { nombre: 60, motivo: 40, contacto: 80, inmueble: 80, mensaje: 800 };

function limpiar(valor, maximo) {
  return String(valor ?? '')
    .replace(/\r\n?/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{2,}/g, '\n')
    .trim()
    .slice(0, maximo);
}

/** Devuelve solo los dígitos del número de WhatsApp (con código de país). */
export function digitosWhatsApp(numero) {
  return String(numero ?? '').replace(/\D/g, '');
}

/** Texto del mensaje que se abre en WhatsApp, con los campos del formulario. */
export function mensajeContacto(datos = {}) {
  const nombre = limpiar(datos.nombre, LIMITES.nombre);
  const motivo = limpiar(datos.motivo, LIMITES.motivo) || 'Consulta general';
  const contacto = limpiar(datos.contacto, LIMITES.contacto);
  const inmueble = limpiar(datos.inmueble, LIMITES.inmueble);
  const mensaje = limpiar(datos.mensaje, LIMITES.mensaje);

  const lineas = [`Hola, soy ${nombre || 'un visitante de la web'}.`];
  lineas.push(`Motivo: ${motivo}.`);
  if (inmueble) lineas.push(`Propiedad: ${inmueble}.`);
  if (contacto) lineas.push(`Puede responderme en: ${contacto}.`);
  if (mensaje) {
    lineas.push('');
    lineas.push(mensaje);
  }
  return lineas.join('\n');
}

/** Enlace wa.me con el número del sitio y el mensaje codificado. */
export function enlaceWhatsApp(whatsapp, texto) {
  const digitos = digitosWhatsApp(whatsapp);
  if (!digitos) throw new Error('Falta el número de WhatsApp del sitio.');
  return `https://wa.me/${digitos}?text=${encodeURIComponent(texto)}`;
}

/** Prepara el envío del formulario: valida, arma el enlace y abre WhatsApp. */
export function iniciarContacto(doc = document) {
  const form = doc.getElementById('form-contacto');
  if (!form) return null;

  form.addEventListener('submit', (evento) => {
    evento.preventDefault();
    if (typeof form.reportValidity === 'function' && !form.reportValidity()) return;

    const campos = new FormData(form);
    const datos = {};
    for (const [clave, valor] of campos.entries()) datos[clave] = String(valor ?? '');

    const estado = doc.getElementById('contacto-estado');
    let enlace;
    try {
      const texto = mensajeContacto(datos);
      enlace = enlaceWhatsApp(doc.body?.dataset?.whatsapp || '', texto);
    } catch (error) {
      if (estado) {
        estado.textContent = '';
        const aviso = doc.createElement('span');
        aviso.textContent = error.message || 'No se pudo preparar el mensaje. Escríbanos por WhatsApp directamente.';
        estado.append(aviso);
      }
      return;
    }

    globalThis.open?.(enlace, '_blank', 'noopener');

    if (estado) {
      estado.textContent = '';
      const aviso = doc.createElement('span');
      aviso.textContent = 'Se abrió WhatsApp con su mensaje. Si no se ha abierto, ';
      const reintento = doc.createElement('a');
      reintento.href = enlace;
      reintento.target = '_blank';
      reintento.rel = 'noopener noreferrer';
      reintento.textContent = 'pulse aquí para intentar de nuevo.';
      estado.append(aviso, reintento);
    }
  });

  return form;
}

if (typeof document !== 'undefined') {
  const arrancar = () => iniciarContacto(document);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', arrancar);
  else arrancar();
}
