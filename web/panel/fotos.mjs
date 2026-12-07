// Fotos del panel: calcula el tamaño reducido y reencodea a JPEG con canvas.
// Al reencodear se pierden todos los metadatos, EXIF y GPS incluidos.

const LADO_GRANDE = 1600;
const LADO_MINI = 640;
const CALIDAD = 0.82;

/** Escala sin deformar y sin ampliar: el lado mayor queda en `max` como mucho. */
export function dimensiones(ancho, alto, max) {
  const w = Number(ancho);
  const h = Number(alto);
  const m = Number(max);
  if (!Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h <= 0) {
    return { ancho: 0, alto: 0 };
  }
  const escala = Math.min(1, m / Math.max(w, h));
  return {
    ancho: Math.max(1, Math.round(w * escala)),
    alto: Math.max(1, Math.round(h * escala))
  };
}

async function aJpeg(imagen, max) {
  const { ancho, alto } = dimensiones(imagen.width, imagen.height, max);
  if (ancho === 0 || alto === 0) throw new Error('La foto no tiene un tamaño válido.');
  const lienzo = document.createElement('canvas');
  lienzo.width = ancho;
  lienzo.height = alto;
  const contexto = lienzo.getContext('2d');
  if (!contexto) throw new Error('El navegador no pudo preparar la foto.');
  contexto.drawImage(imagen, 0, 0, ancho, alto);
  return new Promise((resolver, rechazar) => {
    lienzo.toBlob((blob) => {
      if (blob) resolver(blob);
      else rechazar(new Error('No se pudo convertir la foto a JPEG.'));
    }, 'image/jpeg', CALIDAD);
  });
}

/**
 * Prepara una foto para el sitio: aplica la orientación EXIF, la reduce a
 * 1600 px y devuelve también la miniatura de 640 px.
 */
export async function procesarArchivo(file) {
  const imagen = await createImageBitmap(file, { imageOrientation: 'from-image' });
  try {
    const principal = await aJpeg(imagen, LADO_GRANDE);
    const mini = await aJpeg(imagen, LADO_MINI);
    return { principal, mini };
  } finally {
    if (typeof imagen.close === 'function') imagen.close();
  }
}
